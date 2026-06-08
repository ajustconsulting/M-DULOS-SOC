import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import {
  closePair,
  connectServerPair,
  sftpReadFileText,
  sftpReaddir,
  sftpWriteFileText,
  withSftp,
} from '../ssh/client.js';
import { withExecElevated } from '../ssh/exec.js';
import { collectBindConfigSnapshot } from '../bind9/configBackupSnapshot.js';
import { fetchBind9ServiceReport } from '../bind9/serviceStatus.js';
import { collectBindZoneOverview } from '../bind9/zones.js';
import {
  browseCandidates,
  defaultBrowsePath,
  defaultMainConfig,
  guidedFilePresets,
  mainConfigCandidates,
  readGuidedConfig,
  UNBOUND_DEFAULT_POLICY_FILE,
} from '../ssh/configRead.js';
import { assertDnsConfigPathAllowed, dnsConfigPathPrefixes } from '../ssh/dnsConfigAllowlist.js';
import { collectHostMetricsLive } from '../ssh/hostMetrics.js';
import { collectRemoteMetricSample } from '../ssh/collectRemoteMetricSample.js';
import {
  appendServerMetricSample,
  deleteServerMetricsHistory,
  getServerMetricSamplesSince,
} from '../storage/serverMetricsHistoryStore.js';
import { readUnboundProvisionJob, startUnboundProvisionJob } from '../provision/unboundInstaller.js';
import {
  appendBlocksToContent,
  domainsFromTextFile,
  listBlockedDomainsFromUnboundConfig,
  normalizeBlockDomain,
  removeBlockedDomainFromContent,
  unboundBlockStoragePath,
} from '../unbound/blocklist.js';
import {
  DNS_RESOLUTION_HEALTH_HOSTS,
  dnsResolutionProbesHealthy,
  normalizeExplicitProbeHosts,
  POPULAR_PROBE_HOSTS,
  runDnsProbesForHosts,
  runDnsProbesOnServer,
  type DnsProbeResult,
} from '../unbound/probes.js';
import { ensureRemoteProbeTools } from '../unbound/probeTooling.js';
import { fetchHostEgressFromServer } from '../ssh/hostEgress.js';
import { buildCompareDetails } from '../unbound/configBackupDiff.js';
import { collectUnboundConfigSnapshot } from '../unbound/configBackupSnapshot.js';
import { fetchUnboundServiceReport } from '../unbound/serviceStatus.js';
import {
  deleteConfigBackup,
  getConfigBackup,
  listConfigBackups,
  saveConfigBackup,
  type ConfigBackupRecord,
} from '../storage/configBackupsStore.js';
import { deleteServerById, getServerById, loadServers, putServer } from '../storage/serversStore.js';
import type { DnsEngine, DnsRole, ServerRecord, SshAuth, SshJumpConfig } from '../types/server.js';
import { toPublic } from '../types/server.js';

export const serversRouter = Router();

const MAX_COMPARE_SERVERS = 6;
const MAX_COMPARE_HOSTS = 12;
const DEFAULT_COMPARE_HOST_COUNT = 6;

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const UNBOUND_CONTROL_BIN =
  'UC="$(command -v unbound-control 2>/dev/null || true)"; ' +
  'if [ -z "$UC" ]; then ' +
  'for p in /usr/sbin/unbound-control /usr/local/sbin/unbound-control /sbin/unbound-control /usr/bin/unbound-control; do ' +
  '[ -x "$p" ] && UC="$p" && break; ' +
  'done; ' +
  'fi';
const UNBOUND_STATS_CMD = `${UNBOUND_CONTROL_BIN}; if [ -n "$UC" ]; then "$UC" stats_noreset 2>/dev/null || "$UC" stats 2>/dev/null || true; else echo "__UNBOUND_CONTROL_NOT_FOUND__"; fi`;
const UNBOUND_RELOAD_CMD = `${UNBOUND_CONTROL_BIN}; if [ -n "$UC" ]; then "$UC" reload 2>&1; else echo "__UNBOUND_CONTROL_NOT_FOUND__"; fi`;
const UNBOUND_FLUSH_CMD = `${UNBOUND_CONTROL_BIN}; if [ -n "$UC" ]; then "$UC" flush 2>&1; else echo "__UNBOUND_CONTROL_NOT_FOUND__"; fi`;
const BIND_RELOAD_CMD =
  'rndc reload 2>&1 || rndc reconfig 2>&1 || systemctl reload named 2>&1 || systemctl reload named.service 2>&1 || systemctl reload bind9 2>&1 || systemctl reload bind9.service 2>&1';
const PASS_PROMPT_RE = /^\s*(senha|password)\s*:?\s*$/i;

function cleanExecOutput(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((ln) => !PASS_PROMPT_RE.test(ln))
    .join('\n')
    .trim();
}

function shSingleQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

function configReloadCommand(engine: DnsEngine): string {
  return engine === 'unbound' ? UNBOUND_RELOAD_CMD : BIND_RELOAD_CMD;
}

function configBackupLabel(engine: DnsEngine): string {
  return engine === 'unbound' ? 'Unbound' : 'bind9';
}

async function readTextFileElevated(record: ServerRecord, path: string): Promise<string> {
  const cmd = `if [ -f ${shSingleQuote(path)} ]; then cat ${shSingleQuote(path)}; fi`;
  const r = await withExecElevated(record, cmd, 20_000);
  const err = cleanExecOutput(r.stderr);
  if (r.code !== 0 && err) {
    throw new Error(err);
  }
  return r.stdout.replace(/\r\n/g, '\n');
}

async function writeTextFileElevated(record: ServerRecord, path: string, content: string): Promise<void> {
  const marker = `__DNSM_EOF_${randomUUID().replace(/-/g, '')}__`;
  const cmd = `cat > ${shSingleQuote(path)} <<'${marker}'
${content}
${marker}`;
  const r = await withExecElevated(record, cmd, 25_000);
  const out = cleanExecOutput(`${r.stdout}\n${r.stderr}`);
  if (r.code !== 0 || /permission denied/i.test(out)) {
    throw new Error(out || 'Falha ao gravar arquivo com privilégios administrativos');
  }
}

function assertSafeAbsolutePath(p: unknown): string {
  if (typeof p !== 'string' || !p.trim()) throw new Error('Caminho inválido');
  const trimmed = p.trim();
  if (!trimmed.startsWith('/')) throw new Error('Caminho deve ser absoluto');
  const norm = trimmed.replace(/\/{2,}/g, '/');
  const parts = norm.split('/').filter(Boolean);
  if (parts.some((x) => x === '..')) throw new Error('Caminho não pode conter ..');
  return norm.length === 0 ? '/' : norm;
}

function parseOptionalJump(body: Record<string, unknown>): SshJumpConfig | undefined {
  const jHost = typeof body.sshJumpHost === 'string' ? body.sshJumpHost.trim() : '';
  if (!jHost) return undefined;

  const jPort = Number(body.sshJumpPort ?? 22);
  const jUser = String(body.sshJumpUsername ?? '').trim();
  const jAuth = body.sshJumpAuth as SshAuth;

  if (!Number.isFinite(jPort) || jPort < 1 || jPort > 65535) {
    throw new Error('Proxy SSH: porta inválida');
  }
  if (!jUser) throw new Error('Proxy SSH: usuário obrigatório');
  if (jAuth !== 'key' && jAuth !== 'password') {
    throw new Error('Proxy SSH: sshJumpAuth deve ser key ou password');
  }

  const jKey =
    typeof body.sshJumpPrivateKey === 'string' && body.sshJumpPrivateKey.trim()
      ? body.sshJumpPrivateKey
      : undefined;
  const jPassphrase =
    typeof body.sshJumpKeyPassphrase === 'string' && body.sshJumpKeyPassphrase
      ? body.sshJumpKeyPassphrase
      : undefined;
  const jPassword =
    typeof body.sshJumpPassword === 'string' && body.sshJumpPassword ? body.sshJumpPassword : undefined;

  if (jAuth === 'key' && !jKey) throw new Error('Proxy SSH: chave privada obrigatória');
  if (jAuth === 'password' && !jPassword) throw new Error('Proxy SSH: senha obrigatória');

  return {
    host: jHost,
    port: jPort,
    username: jUser,
    auth: jAuth,
    privateKey: jAuth === 'key' ? jKey : undefined,
    keyPassphrase: jAuth === 'key' ? jPassphrase : undefined,
    password: jAuth === 'password' ? jPassword : undefined,
  };
}

function parseCreateBody(body: Record<string, unknown>): ServerRecord {
  const name = String(body.name ?? '').trim();
  const host = String(body.host ?? '').trim();
  const sshUsername = String(body.sshUsername ?? '').trim();
  const sshAuth = body.sshAuth as SshAuth;
  const role = body.role as DnsRole;
  const engine = body.engine as DnsEngine;
  const sshPort = Number(body.sshPort ?? 22);
  const clientId =
    body.clientId === null || body.clientId === undefined || body.clientId === ''
      ? null
      : String(body.clientId);

  if (!name || !host || !sshUsername) throw new Error('Nome, host e usuário SSH são obrigatórios');
  if (!Number.isFinite(sshPort) || sshPort < 1 || sshPort > 65535) throw new Error('Porta SSH inválida');
  if (sshAuth !== 'key' && sshAuth !== 'password') throw new Error('sshAuth deve ser key ou password');
  if (role !== 'authoritative' && role !== 'recursive' && role !== 'both') {
    throw new Error('Papel DNS inválido');
  }
  if (engine !== 'bind9' && engine !== 'unbound') throw new Error('Motor DNS inválido');

  const sshPrivateKey =
    typeof body.sshPrivateKey === 'string' && body.sshPrivateKey.trim() ? body.sshPrivateKey : undefined;
  const sshKeyPassphrase =
    typeof body.sshKeyPassphrase === 'string' && body.sshKeyPassphrase
      ? body.sshKeyPassphrase
      : undefined;
  const sshPassword =
    typeof body.sshPassword === 'string' && body.sshPassword ? body.sshPassword : undefined;
  const sshIsSudoUser = body.sshIsSudoUser === undefined ? true : Boolean(body.sshIsSudoUser);
  const sshRootPassword =
    typeof body.sshRootPassword === 'string' && body.sshRootPassword ? body.sshRootPassword : undefined;

  if (sshAuth === 'key' && !sshPrivateKey) throw new Error('Chave privada obrigatória para autenticação por chave');
  if (sshAuth === 'password' && !sshPassword) throw new Error('Senha SSH obrigatória');
  if (!sshIsSudoUser && !sshRootPassword) {
    throw new Error('Senha de root obrigatória quando o usuário SSH não possui sudo');
  }

  const sshJump = parseOptionalJump(body);

  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    name,
    host,
    sshPort,
    sshUsername,
    sshAuth,
    sshPrivateKey: sshAuth === 'key' ? sshPrivateKey : undefined,
    sshKeyPassphrase: sshAuth === 'key' ? sshKeyPassphrase : undefined,
    sshPassword: sshAuth === 'password' ? sshPassword : undefined,
    sshIsSudoUser,
    sshRootPassword: sshIsSudoUser ? undefined : sshRootPassword,
    sshJump,
    role,
    engine,
    clientId,
    createdAt: now,
    updatedAt: now,
    backupAutoDailyEnabled: false,
    backupRetentionDays: 30,
  };
}

function parseRecursionBlocks(raw: unknown): string[] {
  if (typeof raw !== 'string') throw new Error('Blocos de recursão devem ser texto');
  const lines = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    throw new Error('Informe ao menos um bloco/liberação de recursão (ex.: 10.0.0.0/8)');
  }
  return lines;
}

serversRouter.get('/', (_req, res) => {
  const items = loadServers().map(toPublic);
  res.json({ items });
});

function summarizeDnsProbeFailure(probes: DnsProbeResult[]): string {
  const bad = probes.filter((p) => !p.ok);
  if (bad.length === 0) return 'Resolução falhou';
  const p = bad[0];
  const hint = (p.answerPreview || '').trim() || 'sem resposta útil';
  return `${p.host}: ${hint}`.slice(0, 220);
}

async function runAndStoreDnsResolutionCheck(record: ServerRecord): Promise<{ ok: boolean; error?: string }> {
  const now = new Date().toISOString();
  try {
    const probes = await runDnsProbesForHosts(record, [...DNS_RESOLUTION_HEALTH_HOSTS], {
      includeTrace: false,
      autoInstallProbeTools: false, // Disabled: installation can hang the process for minutes
    });
    const ok = dnsResolutionProbesHealthy(probes);
    record.lastDnsResolutionCheckAt = now;
    record.lastDnsResolutionStatus = ok ? 'ok' : 'error';
    record.lastDnsResolutionError = ok ? undefined : summarizeDnsProbeFailure(probes);
    putServer(record);
    return { ok, error: record.lastDnsResolutionError };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha nos testes DNS remotos';
    record.lastDnsResolutionCheckAt = now;
    record.lastDnsResolutionStatus = 'error';
    record.lastDnsResolutionError = msg;
    putServer(record);
    return { ok: false, error: msg };
  }
}

serversRouter.post('/:id/verify', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const now = new Date().toISOString();
  try {
    const { target, jump } = await connectServerPair(record);
    closePair(target, jump);
    record.lastSSHCheckAt = now;
    record.lastSSHStatus = 'ok';
    record.lastSSHError = undefined;
    putServer(record);
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha SSH';
    record.lastSSHCheckAt = now;
    record.lastSSHStatus = 'error';
    record.lastSSHError = msg;
    record.lastDnsResolutionCheckAt = now;
    record.lastDnsResolutionStatus = 'error';
    record.lastDnsResolutionError = 'Não verificado (falha SSH)';
    putServer(record);
    res.json({ server: toPublic(record) });
    return;
  }

  await runAndStoreDnsResolutionCheck(record);
  res.json({ server: toPublic(record) });
});

serversRouter.post('/compare', async (req, res) => {
  const body = req.body as { serverIds?: unknown; hosts?: unknown };
  const idsRaw = body.serverIds;
  if (!Array.isArray(idsRaw) || idsRaw.length === 0) {
    res.status(400).json({ error: 'Informe serverIds (array com pelo menos um id)' });
    return;
  }
  const serverIds = idsRaw
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, MAX_COMPARE_SERVERS);

  let hostList: string[] = [];
  if (Array.isArray(body.hosts) && body.hosts.length > 0) {
    hostList = normalizeExplicitProbeHosts(
      body.hosts.filter((x): x is string => typeof x === 'string'),
      MAX_COMPARE_HOSTS,
    );
  } else {
    hostList = [...POPULAR_PROBE_HOSTS].slice(0, DEFAULT_COMPARE_HOST_COUNT);
  }
  if (hostList.length === 0) {
    res.status(400).json({ error: 'Nenhum hostname válido para testar' });
    return;
  }

  const missingIds: string[] = [];
  const servers: Array<{
    id: string;
    name: string;
    sshHost: string;
    engine: DnsEngine;
    egress: Awaited<ReturnType<typeof fetchHostEgressFromServer>>;
    probes: Awaited<ReturnType<typeof runDnsProbesForHosts>>;
  }> = [];

  for (const id of serverIds) {
    const record = getServerById(id);
    if (!record) {
      missingIds.push(id);
      continue;
    }
    try {
      await ensureRemoteProbeTools(record, { needTrace: true });
      const egress = await fetchHostEgressFromServer(record);
      const probes = await runDnsProbesForHosts(record, hostList, {
        includeTrace: true,
        autoInstallProbeTools: false,
      });
      servers.push({
        id: record.id,
        name: record.name,
        sshHost: record.host,
        engine: record.engine,
        egress,
        probes,
      });
    } catch (e) {
      servers.push({
        id: record.id,
        name: record.name,
        sshHost: record.host,
        engine: record.engine,
        egress: {
          publicIp: null,
          country: null,
          region: null,
          city: null,
          lat: null,
          lon: null,
          isp: null,
          asn: null,
          asName: null,
          error: e instanceof Error ? e.message : 'Falha nos testes remotos',
        },
        probes: hostList.map((host) => ({
          host,
          answerPreview: '',
          ok: false,
          latencyMs: null,
          hopCount: null,
          traceSummary: null,
          traceFull: null,
        })),
      });
    }
  }

  if (servers.length === 0) {
    res.status(400).json({
      error: 'Nenhum servidor válido. Verifique os ids.',
      missingIds: missingIds.length > 0 ? missingIds : undefined,
    });
    return;
  }

  res.json({
    hosts: hostList,
    missingIds: missingIds.length > 0 ? missingIds : undefined,
    servers,
  });
});

serversRouter.post('/', (req, res) => {
  try {
    const record = parseCreateBody(req.body as Record<string, unknown>);
    putServer(record);
    res.status(201).json({ server: toPublic(record) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Erro ao criar' });
  }
});

serversRouter.post('/provision/unbound/start', (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const linuxVersion = String(body.linuxVersion ?? '').trim();
    if (!linuxVersion) {
      res.status(400).json({ error: 'Versão/distribuição Linux é obrigatória' });
      return;
    }
    const recursionBlocks = parseRecursionBlocks(body.recursionBlocks);
    const createBody: Record<string, unknown> = {
      ...body,
      engine: 'unbound',
      role: body.role === 'both' || body.role === 'authoritative' || body.role === 'recursive' ? body.role : 'recursive',
      clientId: null,
    };
    const record = parseCreateBody(createBody);
    const { jobId } = startUnboundProvisionJob({
      server: record,
      linuxVersion,
      recursionBlocks,
      onSuccess: (server) => {
        putServer(server);
      },
    });
    res.status(202).json({ jobId, serverId: record.id });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao iniciar provisionamento' });
  }
});

serversRouter.get('/provision/unbound/:jobId', (req, res) => {
  const cursorRaw = Number(req.query.cursor ?? 0);
  const chunk = readUnboundProvisionJob(req.params.jobId, Number.isFinite(cursorRaw) ? cursorRaw : 0);
  if (!chunk) {
    res.status(404).json({ error: 'Job de provisionamento não encontrado' });
    return;
  }
  res.json(chunk);
});

serversRouter.get('/:id/config/guided', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const q = req.query.path;
  const explicit = typeof q === 'string' && q.trim() ? q.trim() : undefined;
  try {
    const { path, content, attemptedPaths } = await readGuidedConfig(
      record,
      MAX_FILE_BYTES,
      explicit,
    );
    res.json({ path, content, attemptedPaths });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao ler configuração' });
  }
});

// Test SSH with raw credentials — does NOT persist anything
serversRouter.post('/ssh/test-credentials', async (req, res) => {
  const b = req.body as Record<string, unknown>;
  const host = typeof b.host === 'string' ? b.host.trim() : '';
  const sshPort = typeof b.sshPort === 'number' ? b.sshPort : Number(b.sshPort ?? 22);
  const sshUsername = typeof b.sshUsername === 'string' ? b.sshUsername.trim() : '';
  if (!host || !sshUsername) {
    res.status(400).json({ ok: false, error: 'host e sshUsername são obrigatórios' });
    return;
  }
  // Build a temporary in-memory record (never persisted)
  const sshAuth: SshAuth = b.sshAuth === 'password' ? 'password' : 'key';
  const tempRecord: ServerRecord = {
    id: 'temp-test',
    name: 'Teste temporário',
    host,
    sshPort: Number.isFinite(sshPort) ? sshPort : 22,
    sshUsername,
    sshAuth,
    sshPrivateKey: typeof b.sshPrivateKey === 'string' ? b.sshPrivateKey : undefined,
    sshKeyPassphrase: typeof b.sshKeyPassphrase === 'string' ? b.sshKeyPassphrase : undefined,
    sshPassword: typeof b.sshPassword === 'string' ? b.sshPassword : undefined,
    sshIsSudoUser: b.sshIsSudoUser !== false,
    sshRootPassword: typeof b.sshRootPassword === 'string' ? b.sshRootPassword : undefined,
    role: 'recursive' as DnsRole,
    engine: 'unbound' as DnsEngine,
    clientId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  // Optional jump host
  if (b.sshJumpHost && typeof b.sshJumpHost === 'string') {
    const jumpAuth: SshAuth = b.sshJumpAuth === 'password' ? 'password' : 'key';
    const jumpConfig: SshJumpConfig = {
      host: String(b.sshJumpHost).trim(),
      port: Number(b.sshJumpPort ?? 22),
      username: String(b.sshJumpUsername ?? '').trim(),
      auth: jumpAuth,
      privateKey: typeof b.sshJumpPrivateKey === 'string' ? b.sshJumpPrivateKey : undefined,
      keyPassphrase: typeof b.sshJumpKeyPassphrase === 'string' ? b.sshJumpKeyPassphrase : undefined,
      password: typeof b.sshJumpPassword === 'string' ? b.sshJumpPassword : undefined,
    };
    tempRecord.sshJump = jumpConfig;
  }
  try {
    const { target, jump } = await connectServerPair(tempRecord);
    closePair(target, jump);
    res.json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha SSH';
    res.status(400).json({ ok: false, error: msg });
  }
});

serversRouter.post('/:id/ssh/test', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const now = new Date().toISOString();
  try {
    const { target, jump } = await connectServerPair(record);
    closePair(target, jump);
    record.lastSSHCheckAt = now;
    record.lastSSHStatus = 'ok';
    record.lastSSHError = undefined;
    putServer(record);
    res.json({ ok: true, checkedAt: now });
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha SSH';
    record.lastSSHCheckAt = now;
    record.lastSSHStatus = 'error';
    record.lastSSHError = msg;
    putServer(record);
    res.status(400).json({ ok: false, error: msg, checkedAt: now });
  }
});


serversRouter.post('/:id/dns-health-check', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const r = await runAndStoreDnsResolutionCheck(record);
  res.json({
    ok: r.ok,
    error: r.error ?? null,
    checkedAt: record.lastDnsResolutionCheckAt,
    server: toPublic(record),
  });
});

serversRouter.get('/:id/browse', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  let remotePath: string;
  try {
    const q = req.query.path;
    remotePath =
      typeof q === 'string' && q.trim() ? assertSafeAbsolutePath(q) : defaultBrowsePath(record.engine);
    remotePath = assertDnsConfigPathAllowed(record.engine, remotePath);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Caminho inválido' });
    return;
  }
  try {
    const entries = await withSftp(record, (sftp) => sftpReaddir(sftp, remotePath));
    const sorted = [...entries].sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.filename.localeCompare(b.filename);
    });
    res.json({ path: remotePath, entries: sorted });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao listar via SFTP' });
  }
});

serversRouter.get('/:id/file', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  let remotePath: string;
  try {
    remotePath = assertDnsConfigPathAllowed(record.engine, assertSafeAbsolutePath(req.query.path));
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Caminho inválido' });
    return;
  }
  try {
    const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, remotePath, MAX_FILE_BYTES));
    res.json({ path: remotePath, content });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao ler arquivo' });
  }
});

serversRouter.put('/:id/file', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const body = req.body as { path?: unknown; content?: unknown };
  let remotePath: string;
  try {
    remotePath = assertDnsConfigPathAllowed(record.engine, assertSafeAbsolutePath(body.path));
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Caminho inválido' });
    return;
  }
  if (typeof body.content !== 'string') {
    res.status(400).json({ error: 'Campo content (string) obrigatório' });
    return;
  }
  if (Buffer.byteLength(body.content, 'utf8') > MAX_FILE_BYTES) {
    res.status(413).json({ error: 'Conteúdo excede o limite permitido' });
    return;
  }
  try {
    await withSftp(record, (sftp) => sftpWriteFileText(sftp, remotePath, body.content as string));
    res.json({ ok: true, path: remotePath });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao gravar arquivo' });
  }
});

serversRouter.get('/:id/profile-paths', (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  res.json({
    browseDefault: defaultBrowsePath(record.engine),
    browseCandidates: browseCandidates(record.engine),
    mainConfig: defaultMainConfig(record.engine),
    mainConfigCandidates: mainConfigCandidates(record.engine),
    allowedRoots: dnsConfigPathPrefixes(record.engine),
    guidedFilePresets: guidedFilePresets(record.engine),
    dnsProbeBaseHosts: [...POPULAR_PROBE_HOSTS],
    ...(record.engine === 'unbound'
      ? {
          unboundBlocklistPath: unboundBlockStoragePath(record),
          unboundDefaultPolicyFile: UNBOUND_DEFAULT_POLICY_FILE,
        }
      : {}),
  });
});

serversRouter.get('/:id/unbound/logs', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Logs Unbound só para servidores com motor unbound' });
    return;
  }
  const rawN = Number(req.query.lines);
  const n = Number.isFinite(rawN) ? Math.min(500, Math.max(20, Math.floor(rawN))) : 200;
  try {
    const cmd = `journalctl -u unbound -u unbound.service -n ${n} --no-pager -o short-iso 2>&1`;
    const { stdout, stderr } = await withExecElevated(record, cmd, 20_000);
    res.json({ lines: cleanExecOutput(`${stdout}${stderr}`) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao ler journal' });
  }
});

serversRouter.get('/:id/unbound/service', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  try {
    const report = await fetchUnboundServiceReport(record);
    res.json(report);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao consultar serviço' });
  }
});

serversRouter.get('/:id/bind9/logs', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'bind9') {
    res.status(400).json({ error: 'Logs bind9 só para servidores com motor bind9' });
    return;
  }
  const rawN = Number(req.query.lines);
  const n = Number.isFinite(rawN) ? Math.min(500, Math.max(20, Math.floor(rawN))) : 200;
  try {
    const cmd = `journalctl -u named -u named.service -u bind9 -u bind9.service -n ${n} --no-pager -o short-iso 2>&1`;
    const { stdout, stderr } = await withExecElevated(record, cmd, 20_000);
    res.json({ lines: cleanExecOutput(`${stdout}${stderr}`) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao ler journal do bind9' });
  }
});

serversRouter.get('/:id/bind9/service', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'bind9') {
    res.status(400).json({ error: 'Disponível apenas para motor bind9' });
    return;
  }
  try {
    const report = await fetchBind9ServiceReport(record);
    res.json(report);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao consultar serviço bind9' });
  }
});

serversRouter.get('/:id/bind9/zones', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'bind9') {
    res.status(400).json({ error: 'Disponível apenas para motor bind9' });
    return;
  }
  try {
    const zones = await collectBindZoneOverview(record);
    res.json({ zones });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao listar zonas bind9' });
  }
});

serversRouter.get('/:id/unbound/blocklist', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  const path = assertDnsConfigPathAllowed(record.engine, unboundBlockStoragePath(record));
  try {
    const content = await readTextFileElevated(record, path);
    res.json({
      path,
      content,
      domains: listBlockedDomainsFromUnboundConfig(content),
    });
  } catch {
    res.json({ path, content: '', domains: [] as string[] });
  }
});

serversRouter.post('/:id/unbound/block', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  const domainRaw = (req.body as { domain?: unknown }).domain;
  if (typeof domainRaw !== 'string' || !domainRaw.trim()) {
    res.status(400).json({ error: 'Campo domain (string) obrigatório' });
    return;
  }
  let fqdn: string;
  try {
    fqdn = normalizeBlockDomain(domainRaw);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Domínio inválido' });
    return;
  }
  const path = assertDnsConfigPathAllowed(record.engine, unboundBlockStoragePath(record));
  let prev = '';
  try {
    prev = await readTextFileElevated(record, path);
  } catch {
    prev = '';
  }
  const { content: next, added, skipped } = appendBlocksToContent(prev, [fqdn]);
  if (added === 0) {
    res.status(409).json({
      error:
        skipped > 0
          ? 'Este domínio já está bloqueado no arquivo de bloqueios.'
          : 'Nada a gravar.',
    });
    return;
  }
  if (Buffer.byteLength(next, 'utf8') > MAX_FILE_BYTES) {
    res.status(413).json({ error: 'Arquivo de bloqueios excederia o limite' });
    return;
  }
  try {
    await writeTextFileElevated(record, path, next);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao gravar bloqueio' });
    return;
  }
  let reloadMsg: string | null = null;
  try {
    const r = await withExecElevated(record, UNBOUND_RELOAD_CMD, 15_000);
    reloadMsg = cleanExecOutput(`${r.stdout}${r.stderr}`) || (r.code === 0 ? 'reload ok' : `exit ${r.code}`);
  } catch (e) {
    reloadMsg = e instanceof Error ? e.message : 'Falha ao executar unbound-control reload';
  }
  res.json({
    ok: true,
    path,
    domain: fqdn.replace(/\.$/, ''),
    domains: listBlockedDomainsFromUnboundConfig(next),
    reloadMessage: reloadMsg,
  });
});

serversRouter.delete('/:id/unbound/block', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  const domainRaw = typeof req.query.domain === 'string' ? req.query.domain : '';
  if (!domainRaw.trim()) {
    res.status(400).json({ error: 'Query domain (string) obrigatório' });
    return;
  }
  const path = assertDnsConfigPathAllowed(record.engine, unboundBlockStoragePath(record));
  let prev = '';
  try {
    prev = await readTextFileElevated(record, path);
  } catch {
    prev = '';
  }
  let next: string;
  try {
    const r = removeBlockedDomainFromContent(prev, domainRaw);
    if (!r.removed) {
      res.status(404).json({ error: 'Domínio não encontrado na lista de bloqueios' });
      return;
    }
    next = r.content;
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Domínio inválido' });
    return;
  }
  if (Buffer.byteLength(next, 'utf8') > MAX_FILE_BYTES) {
    res.status(413).json({ error: 'Arquivo de bloqueios excederia o limite' });
    return;
  }
  try {
    await writeTextFileElevated(record, path, next);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao gravar' });
    return;
  }
  let reloadMsg: string | null = null;
  try {
    const r = await withExecElevated(record, UNBOUND_RELOAD_CMD, 15_000);
    reloadMsg = cleanExecOutput(`${r.stdout}${r.stderr}`) || (r.code === 0 ? 'reload ok' : `exit ${r.code}`);
  } catch (e) {
    reloadMsg = e instanceof Error ? e.message : 'Falha ao executar unbound-control reload';
  }
  res.json({
    ok: true,
    path,
    domains: listBlockedDomainsFromUnboundConfig(next),
    reloadMessage: reloadMsg,
  });
});

const MAX_BATCH_DOMAINS = 2000;

serversRouter.post('/:id/unbound/block-batch', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  const text = (req.body as { text?: unknown }).text;
  if (typeof text !== 'string') {
    res.status(400).json({ error: 'Campo text (string) obrigatório com o conteúdo do .txt' });
    return;
  }
  const { domains, invalidLines } = domainsFromTextFile(text);
  if (domains.length === 0) {
    res.status(400).json({
      error: 'Nenhum domínio válido encontrado no arquivo.',
      invalidLines,
    });
    return;
  }
  if (domains.length > MAX_BATCH_DOMAINS) {
    res.status(413).json({ error: `Limite de ${MAX_BATCH_DOMAINS} domínios por envio.` });
    return;
  }
  const path = assertDnsConfigPathAllowed(record.engine, unboundBlockStoragePath(record));
  let prev = '';
  try {
    prev = await readTextFileElevated(record, path);
  } catch {
    prev = '';
  }
  const { content: next, added, skipped } = appendBlocksToContent(prev, domains);
  if (added === 0) {
    res.status(409).json({
      error: 'Todos os domínios do arquivo já estão bloqueados.',
      invalidLines,
      skipped,
    });
    return;
  }
  if (Buffer.byteLength(next, 'utf8') > MAX_FILE_BYTES) {
    res.status(413).json({ error: 'Arquivo de bloqueios excederia o limite' });
    return;
  }
  try {
    await writeTextFileElevated(record, path, next);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao gravar bloqueios' });
    return;
  }
  let reloadMsg: string | null = null;
  try {
    const r = await withExecElevated(record, UNBOUND_RELOAD_CMD, 15_000);
    reloadMsg = cleanExecOutput(`${r.stdout}${r.stderr}`) || (r.code === 0 ? 'reload ok' : `exit ${r.code}`);
  } catch (e) {
    reloadMsg = e instanceof Error ? e.message : 'Falha ao executar unbound-control reload';
  }
  res.json({
    ok: true,
    path,
    added,
    skipped,
    invalidLines,
    totalInFile: listBlockedDomainsFromUnboundConfig(next).length,
    reloadMessage: reloadMsg,
  });
});

function parseMetricsRange(raw: unknown): { key: string; windowMs: number } {
  const rangeMap: Record<string, number> = {
    '15m': 15 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '24h': 24 * 60 * 60 * 1000,
    '7d': 7 * 24 * 60 * 60 * 1000,
  };
  const key = typeof raw === 'string' && raw in rangeMap ? raw : '1h';
  return { key, windowMs: rangeMap[key] };
}

serversRouter.get('/:id/metrics/live', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  try {
    const metrics = await collectHostMetricsLive(record);
    res.json(metrics);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao coletar métricas' });
  }
});

serversRouter.get('/:id/metrics/timeseries', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const { key: rangeKey, windowMs } = parseMetricsRange(req.query.range);
  const now = Date.now();
  const since = now - windowMs;

  const forceSample =
    req.query.refresh === '1' ||
    req.query.refresh === 'true' ||
    req.query.sample === '1' ||
    req.query.force === '1';

  if (forceSample) {
    try {
      const sample = await collectRemoteMetricSample(record);
      appendServerMetricSample(record.id, sample);
    } catch {
      /* mantém série existente */
    }
  }

  try {
    const samples = getServerMetricSamplesSince(record.id, since);
    res.json({
      range: rangeKey,
      windowMs,
      engine: record.engine,
      samples,
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao ler série temporal' });
  }
});

serversRouter.get('/:id/unbound/stats', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  try {
    const cmd = UNBOUND_STATS_CMD;
    const elev = await withExecElevated(record, cmd, 18_000);
    const text = cleanExecOutput(`${elev.stdout}${elev.stderr}`);
    if (text.includes('__UNBOUND_CONTROL_NOT_FOUND__')) {
      res.status(400).json({
        error:
          'Não encontrei o binário unbound-control no servidor (testado via PATH, /usr/sbin, /usr/local/sbin, /sbin e /usr/bin).',
      });
      return;
    }

    res.json({ text });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao ler stats' });
  }
});

serversRouter.get('/:id/unbound/recursion-config', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  const rawPath = record.unboundPolicyConfigPath?.trim() || UNBOUND_DEFAULT_POLICY_FILE;
  let path: string;
  try {
    path = assertDnsConfigPathAllowed(record.engine, rawPath);
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Caminho inválido' });
    return;
  }
  try {
    const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, path, MAX_FILE_BYTES));
    res.json({ path, content });
  } catch (e) {
    res.status(404).json({
      error: e instanceof Error ? e.message : 'Falha ao ler ficheiro',
      path,
    });
  }
});

serversRouter.post('/:id/unbound/actions', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  if (record.engine !== 'unbound') {
    res.status(400).json({ error: 'Disponível apenas para motor unbound' });
    return;
  }
  const action = (req.body as { action?: unknown }).action;
  if (action !== 'flush' && action !== 'reload' && action !== 'restart') {
    res.status(400).json({ error: 'action deve ser flush, reload ou restart' });
    return;
  }
  const cmd =
    action === 'flush'
      ? UNBOUND_FLUSH_CMD
      : action === 'reload'
        ? UNBOUND_RELOAD_CMD
        : 'systemctl restart unbound 2>&1 || systemctl restart unbound.service 2>&1';
  try {
    const r = await withExecElevated(record, cmd, action === 'restart' ? 60_000 : 20_000);
    const out = cleanExecOutput(`${r.stdout}${r.stderr}`);
    res.json({ ok: r.code === 0, action, output: out || '(sem saída)', code: r.code });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha na ação' });
  }
});

serversRouter.get('/:id/dns-probes', async (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const trace = req.query.trace === '1' || req.query.trace === 'true';
  try {
    const probes = await runDnsProbesOnServer(record, { includeTrace: trace });
    res.json({ probes });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha nos testes DNS' });
  }
});

function assertConfigBackupRecord(id: string) {
  const record = getServerById(id);
  if (!record) {
    return { error: 'Servidor não encontrado' as const, record: null };
  }
  if (record.engine !== 'unbound' && record.engine !== 'bind9') {
    return {
      error: 'Backups de configuração disponíveis apenas para motores unbound e bind9' as const,
      record: null,
    };
  }
  return { error: null, record };
}

serversRouter.get('/:id/config-backups', (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  const items = listConfigBackups(record.id).filter((item) => {
    const b = getConfigBackup(record.id, item.id);
    return b?.engine === record.engine;
  });
  res.json({ items });
});

serversRouter.post('/:id/config-backups', async (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  try {
    const files =
      record.engine === 'unbound'
        ? await collectUnboundConfigSnapshot(record)
        : await collectBindConfigSnapshot(record);
    const backup: ConfigBackupRecord = {
      id: randomUUID(),
      serverId: record.id,
      createdAt: new Date().toISOString(),
      engine: record.engine,
      files,
    };
    saveConfigBackup(backup);
    res.json({
      backup: {
        id: backup.id,
        createdAt: backup.createdAt,
        paths: backup.files.map((f) => f.path),
      },
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao criar backup' });
  }
});

serversRouter.get('/:id/config-backups/compare', async (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  const sideA = typeof req.query.a === 'string' ? req.query.a.trim() : '';
  const sideB = typeof req.query.b === 'string' ? req.query.b.trim() : '';
  if (!sideA || !sideB) {
    res.status(400).json({ error: 'Query a e b obrigatórias (use "live" para estado atual no servidor)' });
    return;
  }
  const backupRecord = record;
  async function loadFiles(side: string): Promise<{ path: string; content: string }[]> {
    if (side === 'live') {
      return backupRecord.engine === 'unbound'
        ? collectUnboundConfigSnapshot(backupRecord)
        : collectBindConfigSnapshot(backupRecord);
    }
    const b = getConfigBackup(backupRecord.id, side);
    if (!b) throw new Error(`Backup não encontrado: ${side}`);
    if (b.engine !== backupRecord.engine) {
      throw new Error(`Backup ${side} pertence ao motor ${b.engine}, diferente do servidor atual.`);
    }
    return b.files;
  }
  try {
    const [filesA, filesB] = await Promise.all([loadFiles(sideA), loadFiles(sideB)]);
    const { summary, details } = buildCompareDetails(filesA, filesB);
    res.json({
      labelA: sideA === 'live' ? 'Servidor (atual)' : `Backup ${sideA.slice(0, 8)}…`,
      labelB: sideB === 'live' ? 'Servidor (atual)' : `Backup ${sideB.slice(0, 8)}…`,
      files: summary,
      details,
    });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha na comparação' });
  }
});

function configBackupDownloadFilename(
  engine: DnsEngine,
  createdAtIso: string,
  backupId: string,
): string {
  const datePart = createdAtIso.slice(0, 10).replace(/-/g, '');
  const idPart = backupId.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 12) || 'backup';
  return `${engine}-config-backup-${datePart}-${idPart}.tar`;
}

function sanitizeTarEntryPath(inputPath: string, idx: number): string {
  const raw = inputPath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/{2,}/g, '/')
    .trim();
  const parts = raw.split('/').filter((x) => x && x !== '.' && x !== '..');
  const fallback = `backup-file-${idx + 1}.conf`;
  const safe = parts.join('/');
  if (!safe) return fallback;
  return Buffer.byteLength(safe, 'utf8') <= 100 ? safe : safe.slice(-100);
}

function writeTarOctal(buf: Buffer, value: number, offset: number, length: number): void {
  const maxDigits = length - 1;
  const oct = Math.max(0, Math.floor(value)).toString(8);
  const padded = oct.length >= maxDigits ? oct.slice(-maxDigits) : oct.padStart(maxDigits, '0');
  buf.write(`${padded}\0`, offset, length, 'ascii');
}

function createTarEntryHeader(path: string, size: number, mtime: number): Buffer {
  const h = Buffer.alloc(512, 0);
  h.write(path, 0, 100, 'utf8');
  writeTarOctal(h, 0o644, 100, 8);
  writeTarOctal(h, 0, 108, 8);
  writeTarOctal(h, 0, 116, 8);
  writeTarOctal(h, size, 124, 12);
  writeTarOctal(h, mtime, 136, 12);
  h.fill(0x20, 148, 156);
  h[156] = '0'.charCodeAt(0);
  h.write('ustar', 257, 6, 'ascii');
  h.write('00', 263, 2, 'ascii');
  let sum = 0;
  for (const byte of h) sum += byte;
  const checksum = sum.toString(8).padStart(6, '0');
  h.write(`${checksum}\0 `, 148, 8, 'ascii');
  return h;
}

function createConfigBackupTar(backup: ConfigBackupRecord): Buffer {
  const mtime = Number.isFinite(Date.parse(backup.createdAt))
    ? Math.floor(Date.parse(backup.createdAt) / 1000)
    : Math.floor(Date.now() / 1000);
  const parts: Buffer[] = [];
  backup.files.forEach((f, idx) => {
    const entryPath = sanitizeTarEntryPath(f.path, idx);
    const content = Buffer.from(f.content, 'utf8');
    parts.push(createTarEntryHeader(entryPath, content.length, mtime));
    parts.push(content);
    const rem = content.length % 512;
    if (rem !== 0) parts.push(Buffer.alloc(512 - rem, 0));
  });
  parts.push(Buffer.alloc(1024, 0));
  return Buffer.concat(parts);
}

serversRouter.get('/:id/config-backups/:backupId/download', (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  const b = getConfigBackup(record.id, req.params.backupId);
  if (!b) {
    res.status(404).json({ error: 'Backup não encontrado' });
    return;
  }
  const filename = configBackupDownloadFilename(b.engine, b.createdAt, b.id);
  const tar = createConfigBackupTar(b);
  res.setHeader('Content-Type', 'application/x-tar');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', String(tar.length));
  res.send(tar);
});

serversRouter.get('/:id/config-backups/:backupId', (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  const b = getConfigBackup(record.id, req.params.backupId);
  if (!b) {
    res.status(404).json({ error: 'Backup não encontrado' });
    return;
  }
  res.json({ backup: b });
});

serversRouter.delete('/:id/config-backups/:backupId', (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  const ok = deleteConfigBackup(record.id, req.params.backupId);
  if (!ok) {
    res.status(404).json({ error: 'Backup não encontrado' });
    return;
  }
  res.status(204).send();
});

serversRouter.post('/:id/config-backups/:backupId/restore', async (req, res) => {
  const { error, record } = assertConfigBackupRecord(req.params.id);
  if (error || !record) {
    res.status(error === 'Servidor não encontrado' ? 404 : 400).json({ error: error ?? 'Erro' });
    return;
  }
  const b = getConfigBackup(record.id, req.params.backupId);
  if (!b) {
    res.status(404).json({ error: 'Backup não encontrado' });
    return;
  }
  if (b.engine !== record.engine) {
    res.status(400).json({
      error: `Este backup foi criado para ${configBackupLabel(b.engine)} e o servidor atual está com ${configBackupLabel(record.engine)}.`,
    });
    return;
  }
  try {
    for (const f of b.files) {
      const remotePath = assertDnsConfigPathAllowed(record.engine, f.path);
      if (Buffer.byteLength(f.content, 'utf8') > MAX_FILE_BYTES) {
        res.status(413).json({ error: `Ficheiro ${f.path} excede o limite` });
        return;
      }
      await writeTextFileElevated(record, remotePath, f.content);
    }
    let reloadMsg: string | null = null;
    try {
      const r = await withExecElevated(record, configReloadCommand(record.engine), 15_000);
      reloadMsg =
        cleanExecOutput(`${r.stdout}${r.stderr}`) || (r.code === 0 ? 'reload ok' : `exit ${r.code}`);
    } catch (e) {
      reloadMsg =
        e instanceof Error ? e.message : `Falha ao executar reload do serviço ${configBackupLabel(record.engine)}`;
    }
    res.json({ ok: true, paths: b.files.map((x) => x.path), reloadMessage: reloadMsg });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao restaurar' });
  }
});

serversRouter.get('/:id', (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  res.json({ server: toPublic(record) });
});

serversRouter.patch('/:id/backup-policy', (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const body = req.body as { autoDailyEnabled?: unknown; retentionDays?: unknown };
  try {
    if (body.autoDailyEnabled !== undefined) {
      record.backupAutoDailyEnabled = Boolean(body.autoDailyEnabled);
    }
    if (body.retentionDays !== undefined) {
      const d = Number(body.retentionDays);
      if (!Number.isFinite(d) || d < 1 || d > 3650) {
        throw new Error('Retenção deve ser entre 1 e 3650 dias');
      }
      record.backupRetentionDays = Math.floor(d);
    }
    record.updatedAt = new Date().toISOString();
    putServer(record);
    res.json({ server: toPublic(record) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Falha ao atualizar política de backup' });
  }
});

serversRouter.patch('/:id', (req, res) => {
  const record = getServerById(req.params.id);
  if (!record) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  try {
    if (typeof body.name === 'string' && body.name.trim()) record.name = body.name.trim();
    if (typeof body.host === 'string' && body.host.trim()) record.host = body.host.trim();
    if (body.sshPort !== undefined) {
      const p = Number(body.sshPort);
      if (!Number.isFinite(p) || p < 1 || p > 65535) throw new Error('Porta SSH inválida');
      record.sshPort = p;
    }
    if (typeof body.sshUsername === 'string' && body.sshUsername.trim()) {
      record.sshUsername = body.sshUsername.trim();
    }
    // Apply new credential values first, then reconcile based on auth type
    if (typeof body.sshPrivateKey === 'string' && body.sshPrivateKey.trim()) {
      record.sshPrivateKey = body.sshPrivateKey;
    }
    if (typeof body.sshKeyPassphrase === 'string') {
      record.sshKeyPassphrase = body.sshKeyPassphrase || undefined;
    }
    if (typeof body.sshPassword === 'string' && body.sshPassword) {
      record.sshPassword = body.sshPassword;
    }
    // Now switch auth type and clear the unused credential type
    if (body.sshAuth === 'key' || body.sshAuth === 'password') {
      record.sshAuth = body.sshAuth;
      if (record.sshAuth === 'key') {
        record.sshPassword = undefined;
      } else {
        record.sshPrivateKey = undefined;
        record.sshKeyPassphrase = undefined;
      }
    }
    if (typeof body.sshIsSudoUser === 'boolean') {
      record.sshIsSudoUser = body.sshIsSudoUser;
      if (record.sshIsSudoUser) {
        record.sshRootPassword = undefined;
      }
    }
    if (typeof body.sshRootPassword === 'string') {
      if (body.sshRootPassword) record.sshRootPassword = body.sshRootPassword;
    }
    if (body.role === 'authoritative' || body.role === 'recursive' || body.role === 'both') {
      record.role = body.role;
    }
    if (body.engine === 'bind9' || body.engine === 'unbound') record.engine = body.engine;
    if (typeof body.backupAutoDailyEnabled === 'boolean') {
      record.backupAutoDailyEnabled = body.backupAutoDailyEnabled;
    }
    if (body.backupRetentionDays !== undefined) {
      const d = Number(body.backupRetentionDays);
      if (!Number.isFinite(d) || d < 1 || d > 3650) throw new Error('Retenção deve ser entre 1 e 3650 dias');
      record.backupRetentionDays = Math.floor(d);
    }
    if (body.clientId === null || body.clientId === '') record.clientId = null;
    else if (typeof body.clientId === 'string') record.clientId = body.clientId;

    if ('sshJumpHost' in body) {
      const h = typeof body.sshJumpHost === 'string' ? body.sshJumpHost.trim() : '';
      if (!h) {
        record.sshJump = undefined;
      } else {
        const port =
          body.sshJumpPort !== undefined
            ? Number(body.sshJumpPort)
            : record.sshJump?.port ?? 22;
        if (!Number.isFinite(port) || port < 1 || port > 65535) {
          throw new Error('Proxy SSH: porta inválida');
        }
        const username =
          typeof body.sshJumpUsername === 'string' && body.sshJumpUsername.trim()
            ? body.sshJumpUsername.trim()
            : record.sshJump?.username;
        if (!username) throw new Error('Proxy SSH: usuário obrigatório');

        let auth: SshAuth = record.sshJump?.auth ?? 'key';
        if (body.sshJumpAuth === 'key' || body.sshJumpAuth === 'password') {
          auth = body.sshJumpAuth;
        }

        let privateKey = record.sshJump?.privateKey;
        let keyPassphrase = record.sshJump?.keyPassphrase;
        let password = record.sshJump?.password;

        if (body.sshJumpAuth === 'key' || body.sshJumpAuth === 'password') {
          if (auth === 'key') {
            password = undefined;
          } else {
            privateKey = undefined;
            keyPassphrase = undefined;
          }
        }

        if (typeof body.sshJumpPrivateKey === 'string' && body.sshJumpPrivateKey.trim()) {
          privateKey = body.sshJumpPrivateKey;
        }
        if (typeof body.sshJumpKeyPassphrase === 'string') {
          keyPassphrase = body.sshJumpKeyPassphrase || undefined;
        }
        if (typeof body.sshJumpPassword === 'string' && body.sshJumpPassword) {
          password = body.sshJumpPassword;
        }

        record.sshJump = {
          host: h,
          port,
          username,
          auth,
          privateKey: auth === 'key' ? privateKey : undefined,
          keyPassphrase: auth === 'key' ? keyPassphrase : undefined,
          password: auth === 'password' ? password : undefined,
        };

        if (record.sshJump.auth === 'key' && !record.sshJump.privateKey) {
          throw new Error('Proxy SSH: chave privada cadastrada é obrigatória');
        }
        if (record.sshJump.auth === 'password' && !record.sshJump.password) {
          throw new Error('Proxy SSH: senha cadastrada é obrigatória');
        }
      }
    }

    if (record.sshAuth === 'key' && !record.sshPrivateKey) {
      throw new Error('Autenticação por chave exige chave privada cadastrada');
    }
    if (record.sshAuth === 'password' && !record.sshPassword) {
      throw new Error('Autenticação por senha exige senha cadastrada');
    }
    if (record.sshIsSudoUser === false && !record.sshRootPassword) {
      throw new Error('Senha de root obrigatória quando o usuário SSH não possui sudo');
    }

    if (record.engine === 'unbound') {
      if ('unboundPolicyConfigPath' in body) {
        const v = body.unboundPolicyConfigPath;
        if (v === null || v === '') {
          record.unboundPolicyConfigPath = undefined;
        } else if (typeof v === 'string' && v.trim()) {
          const p = v.trim();
          assertDnsConfigPathAllowed(record.engine, p);
          record.unboundPolicyConfigPath = p;
        } else {
          throw new Error('unboundPolicyConfigPath inválido');
        }
      }
    }
    if ('dnsProbeExtraHosts' in body) {
      const arr = body.dnsProbeExtraHosts;
      if (arr === null) {
        record.dnsProbeExtraHosts = undefined;
      } else if (!Array.isArray(arr)) {
        throw new Error('dnsProbeExtraHosts deve ser um array de strings');
      } else {
        const cleaned: string[] = [];
        const seen = new Set<string>();
        for (const x of arr) {
          if (typeof x !== 'string') continue;
          const h = x.trim().toLowerCase();
          if (!h) continue;
          if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*)?)+$/i.test(h)) {
            throw new Error(`Host inválido para teste DNS: ${h}`);
          }
          if (seen.has(h)) continue;
          seen.add(h);
          cleaned.push(h);
          if (cleaned.length > 24) throw new Error('Máximo 24 hosts extra para testes DNS');
        }
        record.dnsProbeExtraHosts = cleaned.length > 0 ? cleaned : undefined;
      }
    }

    record.updatedAt = new Date().toISOString();
    putServer(record);
    res.json({ server: toPublic(record) });
  } catch (e) {
    res.status(400).json({ error: e instanceof Error ? e.message : 'Erro ao atualizar' });
  }
});

serversRouter.delete('/:id', (req, res) => {
  const id = req.params.id;
  const ok = deleteServerById(id);
  if (!ok) {
    res.status(404).json({ error: 'Servidor não encontrado' });
    return;
  }
  deleteServerMetricsHistory(id);
  res.status(204).send();
});
