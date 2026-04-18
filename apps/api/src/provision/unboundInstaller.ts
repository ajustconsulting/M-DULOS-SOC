import { randomUUID } from 'node:crypto';
import { withExecElevated } from '../ssh/exec.js';
import type { ServerRecord } from '../types/server.js';

type ProvisionStatus = 'running' | 'success' | 'error';

type ProvisionJob = {
  id: string;
  status: ProvisionStatus;
  lines: string[];
  serverId: string;
  serverName: string;
  error: string | null;
  createdAt: string;
  updatedAt: string;
  finishedAt?: string;
};

type StartInput = {
  server: ServerRecord;
  linuxVersion: string;
  recursionBlocks: string[];
  onSuccess: (server: ServerRecord) => void;
};

type ReadChunk = {
  id: string;
  status: ProvisionStatus;
  lines: string[];
  nextCursor: number;
  done: boolean;
  error: string | null;
  serverId: string;
  serverName: string;
  finishedAt?: string;
};

const jobs = new Map<string, ProvisionJob>();
const MAX_LINES_PER_JOB = 4000;
const MAX_JOBS = 40;

function shSingleQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

function appendLine(job: ProvisionJob, line: string): void {
  job.lines.push(line);
  if (job.lines.length > MAX_LINES_PER_JOB) {
    job.lines.splice(0, job.lines.length - MAX_LINES_PER_JOB);
  }
  job.updatedAt = new Date().toISOString();
}

function appendBlock(job: ProvisionJob, text: string): void {
  for (const ln of text.replace(/\r\n/g, '\n').split('\n')) {
    const trimmed = ln.trimEnd();
    if (trimmed.length > 0) appendLine(job, trimmed);
  }
}

function pruneJobs(): void {
  if (jobs.size <= MAX_JOBS) return;
  const ordered = [...jobs.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  const removeCount = Math.max(0, ordered.length - MAX_JOBS);
  for (let i = 0; i < removeCount; i++) {
    jobs.delete(ordered[i].id);
  }
}

function normalizeRecursionBlocks(raw: string[]): string[] {
  const out = new Set<string>();
  for (const x of raw) {
    const line = x.trim();
    if (!line) continue;
    if (/\s+(allow|deny|refuse|allow_snoop|deny_non_local)\s*$/i.test(line)) {
      out.add(line);
    } else {
      out.add(`${line} allow`);
    }
  }
  return [...out];
}

function installCmdByLinuxVersion(linuxVersion: string): string {
  const v = linuxVersion.toLowerCase();
  if (v.includes('ubuntu') || v.includes('debian')) {
    return 'export DEBIAN_FRONTEND=noninteractive; apt-get update -y && apt-get install -y unbound';
  }
  if (
    v.includes('rhel') ||
    v.includes('red hat') ||
    v.includes('centos') ||
    v.includes('rocky') ||
    v.includes('alma') ||
    v.includes('fedora')
  ) {
    return 'dnf install -y unbound || yum install -y unbound';
  }
  if (v.includes('suse') || v.includes('opensuse')) {
    return 'zypper --non-interactive install unbound';
  }
  return 'export DEBIAN_FRONTEND=noninteractive; (apt-get update -y && apt-get install -y unbound) || (dnf install -y unbound) || (yum install -y unbound)';
}

async function runStep(job: ProvisionJob, server: ServerRecord, label: string, cmd: string): Promise<void> {
  appendLine(job, '');
  appendLine(job, `>>> ${label}`);
  appendLine(job, `$ ${cmd}`);
  const r = await withExecElevated(server, cmd, 120_000);
  appendBlock(job, `${r.stdout}\n${r.stderr}`);
  if (r.code !== 0) {
    throw new Error(`Falha na etapa "${label}" (exit ${r.code ?? 'n/a'})`);
  }
}

function buildRecursionPolicy(blocks: string[]): string {
  const acl = normalizeRecursionBlocks(blocks)
    .map((x) => `    access-control: ${x}`)
    .join('\n');
  return `# Gerado automaticamente pelo DNS Manager\nserver:\n    access-control: 127.0.0.0/8 allow\n    access-control: ::1 allow\n${acl}\n`;
}

async function runProvision(input: StartInput, job: ProvisionJob): Promise<void> {
  const { server, linuxVersion, recursionBlocks, onSuccess } = input;
  appendLine(job, `Iniciando provisionamento do host ${server.host} (${linuxVersion})...`);
  try {
    await runStep(job, server, 'Identificar sistema', 'cat /etc/os-release 2>/dev/null || uname -a');
    await runStep(job, server, 'Instalar pacote unbound', installCmdByLinuxVersion(linuxVersion));
    await runStep(
      job,
      server,
      'Garantir diretório de configuração',
      'mkdir -p /etc/unbound/unbound.conf.d || true',
    );
    const marker = `__DNSM_UNBOUND_${randomUUID().replace(/-/g, '')}__`;
    const policy = buildRecursionPolicy(recursionBlocks);
    await runStep(
      job,
      server,
      'Aplicar política de recursão',
      `cat > /etc/unbound/unbound.conf.d/dns-manager-recursion.conf <<'${marker}'\n${policy}\n${marker}`,
    );
    await runStep(
      job,
      server,
      'Validar configuração',
      'unbound-checkconf 2>/dev/null || unbound-checkconf /etc/unbound/unbound.conf',
    );
    await runStep(
      job,
      server,
      'Ativar e iniciar serviço',
      'systemctl enable unbound 2>/dev/null || true; systemctl restart unbound || systemctl restart unbound.service',
    );
    await runStep(
      job,
      server,
      'Verificar estado do serviço',
      'systemctl is-active unbound 2>/dev/null || systemctl is-active unbound.service 2>/dev/null',
    );
    onSuccess(server);
    job.status = 'success';
    job.error = null;
    job.finishedAt = new Date().toISOString();
    appendLine(job, '');
    appendLine(job, 'Provisionamento concluído com sucesso.');
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha no provisionamento do Unbound';
    job.status = 'error';
    job.error = msg;
    job.finishedAt = new Date().toISOString();
    appendLine(job, '');
    appendLine(job, `ERRO: ${msg}`);
  } finally {
    job.updatedAt = new Date().toISOString();
  }
}

export function startUnboundProvisionJob(input: StartInput): { jobId: string } {
  const id = randomUUID();
  const now = new Date().toISOString();
  const job: ProvisionJob = {
    id,
    status: 'running',
    lines: [],
    serverId: input.server.id,
    serverName: input.server.name,
    error: null,
    createdAt: now,
    updatedAt: now,
  };
  jobs.set(id, job);
  pruneJobs();
  setTimeout(() => {
    void runProvision(input, job);
  }, 0);
  return { jobId: id };
}

export function readUnboundProvisionJob(jobId: string, cursor = 0): ReadChunk | null {
  const job = jobs.get(jobId);
  if (!job) return null;
  const safeCursor = Number.isFinite(cursor) ? Math.max(0, Math.floor(cursor)) : 0;
  const lines = safeCursor < job.lines.length ? job.lines.slice(safeCursor) : [];
  return {
    id: job.id,
    status: job.status,
    lines,
    nextCursor: safeCursor + lines.length,
    done: job.status !== 'running',
    error: job.error,
    serverId: job.serverId,
    serverName: job.serverName,
    finishedAt: job.finishedAt,
  };
}

