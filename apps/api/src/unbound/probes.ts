import type { ServerRecord } from '../types/server.js';
import { withExec } from '../ssh/exec.js';
import { ensureRemoteProbeTools, probeResultsNeedTraceRetry } from './probeTooling.js';

const MAX_EXTRA_PROBE_HOSTS = 24;

/** 20 hosts populares para painel de teste de resolução no próprio servidor. */
export const POPULAR_PROBE_HOSTS = [
  'google.com',
  'youtube.com',
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'twitter.com',
  'whatsapp.com',
  'netflix.com',
  'amazon.com',
  'microsoft.com',
  'apple.com',
  'linkedin.com',
  'reddit.com',
  'pinterest.com',
  'snapchat.com',
  'openai.com',
  'spotify.com',
  'zoom.us',
  'telegram.org',
  'baidu.com',
] as const;

/** Lista popular + extras do cadastro do servidor (sem duplicar). */
export function mergeProbeHostList(extra: string[] | undefined | null): string[] {
  const base: string[] = [...POPULAR_PROBE_HOSTS];
  const seen = new Set<string>(base);
  const out: string[] = [...base];
  for (const raw of extra ?? []) {
    if (typeof raw !== 'string') continue;
    const h = raw.trim().toLowerCase();
    if (!h || seen.has(h)) continue;
    if (!isValidProbeHostname(h)) continue;
    if (out.length - base.length >= MAX_EXTRA_PROBE_HOSTS) break;
    seen.add(h);
    out.push(h);
  }
  return out;
}

export type DnsProbeResult = {
  host: string;
  answerPreview: string;
  ok: boolean;
  latencyMs: number | null;
  hopCount: number | null;
  traceSummary: string | null;
  /** Saída completa de traceroute / tracepath (quando includeTrace). */
  traceFull: string | null;
};

/** Hosts mínimos para status de “resolução DNS” na lista de servidores (maioria deve responder). */
export const DNS_RESOLUTION_HEALTH_HOSTS = ['google.com', 'one.one.one.one', 'cloudflare.com'] as const;

export function dnsResolutionProbesHealthy(probes: DnsProbeResult[]): boolean {
  if (probes.length === 0) return false;
  const okn = probes.filter((p) => p.ok).length;
  return okn * 2 > probes.length;
}

function parseDigProbeOutput(raw: string, expectedHosts: readonly string[]): DnsProbeResult[] {
  const results: DnsProbeResult[] = [];
  const lines = raw.split(/\r?\n/);
  let current: string | null = null;
  let buf: string[] = [];

  const flush = (): void => {
    if (!current) return;
    let latencyMs: number | null = null;
    let hopCount: number | null = null;
    let traceSummary: string | null = null;
    const traceFullLines: string[] = [];
    let inTraceFull = false;
    const answerParts: string[] = [];
    for (const line of buf) {
      if (line === 'DNS_PROBE_TRACE_FULL_BEGIN') {
        inTraceFull = true;
        continue;
      }
      if (line === 'DNS_PROBE_TRACE_FULL_END') {
        inTraceFull = false;
        continue;
      }
      if (inTraceFull) {
        const tl = line.match(/^DNS_PROBE_TL:(.*)$/);
        if (tl) traceFullLines.push(tl[1]);
        continue;
      }
      const m = line.match(/^DNS_PROBE_MS:(\d+)$/);
      if (m) {
        latencyMs = parseInt(m[1], 10);
        continue;
      }
      const h = line.match(/^DNS_PROBE_HOPS:(\d+)$/);
      if (h) {
        hopCount = parseInt(h[1], 10);
        continue;
      }
      const t = line.match(/^DNS_PROBE_TRACE:(.*)$/);
      if (t) {
        traceSummary = t[1].trim() || null;
        continue;
      }
      if (line.trim()) answerParts.push(line.trim());
    }
    const traceFull = traceFullLines.length > 0 ? traceFullLines.join('\n') : null;
    const answerPreview = answerParts.join(' · ');
    const joined = buf.join('\n');
    const hasIp = /\d{1,3}(\.\d{1,3}){3}/.test(answerPreview);
    const bad = /connection timed out|no servers could be reached|communications error|;; connection timed out|couldn't get address for/i.test(
      joined,
    );
    const ok = !bad && (latencyMs != null || hasIp || answerPreview.length > 0);
    results.push({ host: current, answerPreview, ok, latencyMs, hopCount, traceSummary, traceFull });
    current = null;
    buf = [];
  };

  for (const line of lines) {
    const begin = line.match(/^DNS_PROBE_BEGIN:(.+)$/);
    if (begin) {
      flush();
      current = begin[1].trim();
      continue;
    }
    if (/^DNS_PROBE_END:/.test(line)) {
      flush();
      continue;
    }
    if (current) buf.push(line);
  }
  flush();

  const byHost = new Map(results.map((p) => [p.host, p]));
  return expectedHosts.map((host) => {
    const p = byHost.get(host);
    if (p) return p;
    return {
      host,
      answerPreview: '',
      ok: false,
      latencyMs: null,
      hopCount: null,
      traceSummary: null,
      traceFull: null,
    };
  });
}

export type RunDnsProbesOptions = {
  includeTrace?: boolean;
  /**
   * Quando true (padrão), antes dos testes verifica dig/curl e, com trace, traceroute/tracepath; tenta instalar via sudo/su se faltar.
   * Use false se já chamou ensureRemoteProbeTools no mesmo fluxo (ex.: antes de egress).
   * Se com trace ainda aparecer “nem traceroute nem tracepath”, uma segunda tentativa de instalação roda na mesma requisição.
   */
  autoInstallProbeTools?: boolean;
};

const HOSTNAME_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*)?)+$/i;

function isValidProbeHostname(h: string): boolean {
  const t = h.trim().toLowerCase();
  return Boolean(t && HOSTNAME_RE.test(t));
}

/** Lista explícita de destinos (validados, sem duplicar, limite máximo). */
export function normalizeExplicitProbeHosts(hosts: string[], maxHosts: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of hosts) {
    if (typeof raw !== 'string') continue;
    const h = raw.trim().toLowerCase();
    if (!isValidProbeHostname(h) || seen.has(h)) continue;
    seen.add(h);
    out.push(h);
    if (out.length >= maxHosts) break;
  }
  return out;
}

/** traceroute nem sempre está no PATH; usa tracepath como alternativa comum em servidores mínimos. */
function traceCommandsSh(h: string): string {
  return [
    'TR_OUT=""',
    `if command -v traceroute >/dev/null 2>&1; then TR_OUT=$(timeout 18 traceroute -n -m 12 -q 1 -w 2 ${h} 2>&1)`,
    `elif [ -x /usr/sbin/traceroute ]; then TR_OUT=$(timeout 18 /usr/sbin/traceroute -n -m 12 -q 1 -w 2 ${h} 2>&1)`,
    `elif [ -x /usr/bin/traceroute ]; then TR_OUT=$(timeout 18 /usr/bin/traceroute -n -m 12 -q 1 -w 2 ${h} 2>&1)`,
    `elif [ -x /bin/traceroute ]; then TR_OUT=$(timeout 18 /bin/traceroute -n -m 12 -q 1 -w 2 ${h} 2>&1)`,
    `elif command -v tracepath >/dev/null 2>&1; then TR_OUT=$(timeout 18 tracepath -n -m 15 ${h} 2>&1)`,
    `elif [ -x /usr/bin/tracepath ]; then TR_OUT=$(timeout 18 /usr/bin/tracepath -n -m 15 ${h} 2>&1)`,
    `else TR_OUT="ERRO: nem traceroute nem tracepath encontrados. Instale um deles (ex.: apt install traceroute ou iputils-tracepath)."`,
    `fi`,
    `echo DNS_PROBE_TRACE_FULL_BEGIN`,
    `printf '%s\\n' "$TR_OUT" | head -n 120 | sed 's/^/DNS_PROBE_TL:/'`,
    `echo DNS_PROBE_TRACE_FULL_END`,
    `TH=$(printf '%s\\n' "$TR_OUT" | grep -cE '^[[:space:]]+[0-9]' || true)`,
    'echo DNS_PROBE_HOPS:$TH',
    `TL=$(printf '%s\\n' "$TR_OUT" | tail -n 1 | tr -d '\\r' | cut -c1-140)`,
    `echo DNS_PROBE_TRACE:$TL`,
  ].join('; ');
}

function probeScriptForHost(h: string, includeTrace: boolean): string {
  const digPart = [
    `echo DNS_PROBE_BEGIN:${h}`,
    `O=$(dig A ${h} +time=2 +tries=1 2>&1)`,
    `echo "$O" | awk '!/^;/ && NF {print}' | head -6`,
    `MS=$(echo "$O" | grep -oE 'Query time: [0-9]+ msec' | grep -oE '[0-9]+' | head -1); [ -n "$MS" ] && echo DNS_PROBE_MS:$MS`,
  ];
  if (includeTrace) {
    digPart.push(traceCommandsSh(h));
  }
  digPart.push(`echo DNS_PROBE_END:${h}`);
  return digPart.join('; ');
}

async function runProbeScript(
  record: ServerRecord,
  hosts: string[],
  includeTrace: boolean,
): Promise<DnsProbeResult[]> {
  const script = hosts.map((h) => probeScriptForHost(h, includeTrace)).join('; ');
  const perHost = includeTrace ? 35_000 : 8_000;
  const timeout =
    hosts.length > 1
      ? Math.min(300_000, 25_000 + hosts.length * perHost)
      : includeTrace
        ? 240_000
        : 120_000;
  const { stdout, stderr } = await withExec(record, script, timeout);
  const raw = `${stdout}\n${stderr}`;
  return parseDigProbeOutput(raw, hosts);
}

export async function runDnsProbesOnServer(
  record: ServerRecord,
  options?: RunDnsProbesOptions,
): Promise<DnsProbeResult[]> {
  const hosts = mergeProbeHostList(record.dnsProbeExtraHosts);
  const includeTrace = options?.includeTrace === true;
  const autoTools = options?.autoInstallProbeTools !== false;
  if (autoTools) {
    await ensureRemoteProbeTools(record, { needTrace: includeTrace });
  }
  let results = await runProbeScript(record, hosts, includeTrace);
  if (includeTrace && probeResultsNeedTraceRetry(results)) {
    await ensureRemoteProbeTools(record, { needTrace: true });
    results = await runProbeScript(record, hosts, includeTrace);
  }
  return results;
}

/** Executa dig (+ traceroute opcional) só para os hostnames indicados. */
export async function runDnsProbesForHosts(
  record: ServerRecord,
  hosts: string[],
  options?: RunDnsProbesOptions,
): Promise<DnsProbeResult[]> {
  if (hosts.length === 0) return [];
  const includeTrace = options?.includeTrace === true;
  const autoTools = options?.autoInstallProbeTools !== false;
  if (autoTools) {
    await ensureRemoteProbeTools(record, { needTrace: includeTrace });
  }
  let results = await runProbeScript(record, hosts, includeTrace);
  if (includeTrace && probeResultsNeedTraceRetry(results)) {
    await ensureRemoteProbeTools(record, { needTrace: true });
    results = await runProbeScript(record, hosts, includeTrace);
  }
  return results;
}
