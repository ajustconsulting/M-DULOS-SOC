import os from 'node:os';
import { Router } from 'express';
import { assertDnsConfigPathAllowed } from '../ssh/dnsConfigAllowlist.js';
import { sftpReadFileText, withSftp } from '../ssh/client.js';
import { withExecElevated } from '../ssh/exec.js';
import { loadServers } from '../storage/serversStore.js';
import { listBlockedDomainsFromUnboundConfig, unboundBlockStoragePath } from '../unbound/blocklist.js';
import { parseUnboundTotalQueries } from '../unbound/parseStats.js';
import type { ServerRecord } from '../types/server.js';

export const dashboardRouter = Router();
const UNBOUND_CONTROL_BIN =
  'UC="$(command -v unbound-control 2>/dev/null || true)"; ' +
  'if [ -z "$UC" ]; then ' +
  'for p in /usr/sbin/unbound-control /usr/local/sbin/unbound-control /sbin/unbound-control /usr/bin/unbound-control; do ' +
  '[ -x "$p" ] && UC="$p" && break; ' +
  'done; ' +
  'fi';
const UNBOUND_STATS_CMD = `${UNBOUND_CONTROL_BIN}; if [ -n "$UC" ]; then "$UC" stats_noreset 2>/dev/null || "$UC" stats 2>/dev/null || true; else echo "__UNBOUND_CONTROL_NOT_FOUND__"; fi`;
const PASS_PROMPT_RE = /^\s*(senha|password)\s*:?\s*$/i;

function cleanExecOutput(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((ln) => !PASS_PROMPT_RE.test(ln))
    .join('\n')
    .trim();
}

export type ServerMetricsRow = {
  id: string;
  name: string;
  host: string;
  engine: ServerRecord['engine'];
  load1: number | null;
  memUsedPct: number | null;
  uptimeSec: number | null;
  unboundQueries: number | null;
  unboundFailed: boolean | null;
  error: string | null;
};

async function collectMetrics(record: ServerRecord): Promise<ServerMetricsRow> {
  const base: ServerMetricsRow = {
    id: record.id,
    name: record.name,
    host: record.host,
    engine: record.engine,
    load1: null,
    memUsedPct: null,
    uptimeSec: null,
    unboundQueries: null,
    unboundFailed: null,
    error: null,
  };

  try {
    const load = await withExecElevated(record, "awk '{print $1}' /proc/loadavg 2>/dev/null", 10_000);
    const l = parseFloat(load.stdout.trim());
    if (!Number.isNaN(l)) base.load1 = l;
  } catch (e) {
    base.error = e instanceof Error ? e.message : 'SSH';
  }

  try {
    const mem = await withExecElevated(
      record,
      "awk '/MemTotal:/{t=$2} /MemAvailable:/{a=$2} END{if(t+0>0) print int((t-a)*100/t)}' /proc/meminfo 2>/dev/null",
      10_000,
    );
    const p = parseInt(mem.stdout.trim(), 10);
    if (!Number.isNaN(p)) base.memUsedPct = Math.max(0, Math.min(100, p));
  } catch {
    /* opcional */
  }

  try {
    const up = await withExecElevated(record, "awk '{print int($1)}' /proc/uptime 2>/dev/null", 10_000);
    const u = parseInt(up.stdout.trim(), 10);
    if (!Number.isNaN(u)) base.uptimeSec = u;
  } catch {
    /* opcional */
  }

  if (record.engine === 'unbound') {
    try {
      const cmd = UNBOUND_STATS_CMD;
      const st = await withExecElevated(record, cmd, 12_000);
      const out = cleanExecOutput(`${st.stdout}${st.stderr}`);
      const q = parseUnboundTotalQueries(out);
      if (q != null) base.unboundQueries = q;
    } catch {
      /* unbound pode não estar no PATH */
    }
    try {
      const svc = await withExecElevated(record, 'systemctl is-failed unbound 2>/dev/null || true', 8_000);
      const status = svc.stdout.trim().toLowerCase();
      if (status === 'failed') base.unboundFailed = true;
      else if (status) base.unboundFailed = false;
    } catch {
      /* opcional */
    }
  }

  return base;
}

async function collectTopBlockedDomains(servers: ServerRecord[]): Promise<Array<{ domain: string; hits: number }>> {
  const counts = new Map<string, number>();
  await Promise.all(
    servers
      .filter((s) => s.engine === 'unbound')
      .map(async (s) => {
        try {
          const path = assertDnsConfigPathAllowed(s.engine, unboundBlockStoragePath(s));
          const text = await withSftp(s, (sftp) => sftpReadFileText(sftp, path, 3 * 1024 * 1024));
          const domains = listBlockedDomainsFromUnboundConfig(text);
          for (const d of domains) counts.set(d, (counts.get(d) ?? 0) + 1);
        } catch {
          /* ignora host sem acesso */
        }
      }),
  );

  return [...counts.entries()]
    .map(([domain, hits]) => ({ domain, hits }))
    .sort((a, b) => (a.hits === b.hits ? a.domain.localeCompare(b.domain) : b.hits - a.hits))
    .slice(0, 20);
}

function appHostResources(): {
  load1: number;
  memUsedPct: number;
  rssMb: number;
  cpuCount: number;
  uptimeSec: number;
} {
  const [load1] = os.loadavg();
  const total = os.totalmem();
  const free = os.freemem();
  const memUsedPct = total > 0 ? Math.round(((total - free) / total) * 100) : 0;
  const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
  return {
    load1: Math.round(load1 * 100) / 100,
    memUsedPct,
    rssMb,
    cpuCount: os.cpus().length,
    uptimeSec: Math.floor(os.uptime()),
  };
}

dashboardRouter.get('/summary', async (_req, res) => {
  const servers = loadServers();
  const [metrics, topBlockedSites] = await Promise.all([
    Promise.all(servers.map((s) => collectMetrics(s))),
    collectTopBlockedDomains(servers),
  ]);

  const totalQueries = metrics.reduce((a, m) => a + (m.unboundQueries ?? 0), 0);
  const avgLoad =
    metrics.filter((m) => m.load1 != null).length > 0
      ? metrics.reduce((a, m) => a + (m.load1 ?? 0), 0) / metrics.filter((m) => m.load1 != null).length
      : null;
  const avgMem =
    metrics.filter((m) => m.memUsedPct != null).length > 0
      ? metrics.reduce((a, m) => a + (m.memUsedPct ?? 0), 0) /
        metrics.filter((m) => m.memUsedPct != null).length
      : null;

  const chart = metrics.map((m) => ({
    name: m.name.length > 14 ? `${m.name.slice(0, 12)}…` : m.name,
    queries: m.unboundQueries ?? 0,
    load: m.load1 ?? 0,
  }));

  const topUnboundServers = metrics
    .filter((m) => m.unboundQueries != null)
    .sort((a, b) => (b.unboundQueries ?? 0) - (a.unboundQueries ?? 0))
    .slice(0, 10)
    .map((m) => ({
      id: m.id,
      name: m.name,
      host: m.host,
      queries: m.unboundQueries ?? 0,
    }));

  const failedUnboundServers = metrics
    .filter((m) => m.engine === 'unbound' && m.unboundFailed === true)
    .map((m) => ({ id: m.id, name: m.name, host: m.host }));

  const hostsWithSshError = metrics.filter((m) => Boolean(m.error)).length;

  res.json({
    serverCount: servers.length,
    aggregates: {
      totalUnboundQueries: totalQueries,
      avgLoad1: avgLoad != null ? Math.round(avgLoad * 100) / 100 : null,
      avgMemUsedPct: avgMem != null ? Math.round(avgMem) : null,
      hostsWithSshError,
    },
    appResources: appHostResources(),
    servers: metrics,
    chart,
    topUnboundServers,
    topBlockedSites,
    failedUnboundServers,
  });
});
