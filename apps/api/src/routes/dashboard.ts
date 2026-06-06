import os from 'node:os';
import { Router } from 'express';
import { loadServers } from '../storage/serversStore.js';
import { getServerMetricSamplesSince } from '../storage/serverMetricsHistoryStore.js';
import type { ServerRecord } from '../types/server.js';

export const dashboardRouter = Router();

// ============================================================
// In-memory dashboard cache — fed by the background metrics
// loop (serverMetricsCollectionLoop.ts every 1 min).
// The HTTP endpoint returns this cache instantly (no SSH calls).
// ============================================================

export type DashboardServerSnapshot = {
  id: string;
  name: string;
  host: string;
  engine: ServerRecord['engine'];
  // latest metrics
  load1: number | null;
  memUsedPct: number | null;
  diskUsedPct: number | null;
  uptimeSec: number | null;
  unboundQueries: number | null;
  unboundQps: number | null;
  // 24-h peak
  load1_24h_peak: number | null;
  mem_24h_peak: number | null;
  queries_24h_total: number | null;
  // status
  lastSshOk: boolean | null;
  lastDnsResolutionOk: boolean | null;
  lastDnsResolutionError: string | null;
  lastSSHError: string | null;
  collectedAt: string | null;
};

export type DashboardCache = {
  builtAt: string;
  appResources: {
    load1: number;
    memUsedPct: number;
    rssMb: number;
    cpuCount: number;
    uptimeSec: number;
  };
  servers: DashboardServerSnapshot[];
  // Derived aggregates
  hostsWithSshError: DashboardServerSnapshot[];
  hostsWithDnsError: DashboardServerSnapshot[];
  topResourceServers: DashboardServerSnapshot[];   // top 10 by load1
  topQueriesServers: DashboardServerSnapshot[];    // top 10 by queries_24h_total
  serverCount: number;
};

let _cache: DashboardCache | null = null;

function appHostResources(): DashboardCache['appResources'] {
  const [load1] = os.loadavg();
  const total = os.totalmem();
  const free = os.freemem();
  return {
    load1: Math.round(load1 * 100) / 100,
    memUsedPct: total > 0 ? Math.round(((total - free) / total) * 100) : 0,
    rssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    cpuCount: os.cpus().length,
    uptimeSec: Math.floor(os.uptime()),
  };
}

/** Called by the background metrics loop after each collection cycle. */
export function rebuildDashboardCache(): void {
  const servers = loadServers();
  const since24h = Date.now() - 24 * 60 * 60 * 1000;

  const snapshots: DashboardServerSnapshot[] = servers.map((srv) => {
    // Read last 24h samples from disk store
    const samples = getServerMetricSamplesSince(srv.id, since24h);
    const last = samples.length > 0 ? samples[samples.length - 1] : null;

    const load1_24h_peak = samples.reduce<number | null>((max, s) => {
      if (s.load1 == null) return max;
      return max == null || s.load1 > max ? s.load1 : max;
    }, null);

    const mem_24h_peak = samples.reduce<number | null>((max, s) => {
      if (s.memUsedPct == null) return max;
      return max == null || s.memUsedPct > max ? s.memUsedPct : max;
    }, null);

    // queries_24h_total: difference between first and last 24h sample
    let queries_24h_total: number | null = null;
    const withQ = samples.filter((s) => s.unboundQueries != null);
    if (withQ.length >= 2) {
      const diff = (withQ[withQ.length - 1].unboundQueries ?? 0) - (withQ[0].unboundQueries ?? 0);
      if (diff >= 0) queries_24h_total = diff;
    }

    return {
      id: srv.id,
      name: srv.name,
      host: srv.host,
      engine: srv.engine,
      load1: last?.load1 ?? null,
      memUsedPct: last?.memUsedPct ?? null,
      diskUsedPct: last?.diskUsedPct ?? null,
      uptimeSec: null,
      unboundQueries: last?.unboundQueries ?? null,
      unboundQps: last?.unboundQps ?? null,
      load1_24h_peak,
      mem_24h_peak,
      queries_24h_total,
      lastSshOk: srv.lastSSHStatus === 'ok' ? true : srv.lastSSHStatus === 'error' ? false : null,
      lastDnsResolutionOk: srv.lastDnsResolutionStatus === 'ok' ? true : srv.lastDnsResolutionStatus === 'error' ? false : null,
      lastDnsResolutionError: srv.lastDnsResolutionError ?? null,
      lastSSHError: srv.lastSSHError ?? null,
      collectedAt: last?.at ?? null,
    };
  });

  const hostsWithSshError = snapshots.filter((s) => s.lastSshOk === false);
  const hostsWithDnsError = snapshots.filter((s) => s.lastDnsResolutionOk === false);

  const topResourceServers = [...snapshots]
    .filter((s) => s.load1_24h_peak != null)
    .sort((a, b) => (b.load1_24h_peak ?? 0) - (a.load1_24h_peak ?? 0))
    .slice(0, 10);

  const topQueriesServers = [...snapshots]
    .filter((s) => s.queries_24h_total != null)
    .sort((a, b) => (b.queries_24h_total ?? 0) - (a.queries_24h_total ?? 0))
    .slice(0, 10);

  _cache = {
    builtAt: new Date().toISOString(),
    appResources: appHostResources(),
    servers: snapshots,
    hostsWithSshError,
    hostsWithDnsError,
    topResourceServers,
    topQueriesServers,
    serverCount: servers.length,
  };
}

export function getDashboardCache(): DashboardCache | null {
  return _cache;
}

// ============================================================
// HTTP endpoint — returns cache instantly (no SSH)
// ============================================================
dashboardRouter.get('/summary', (_req, res) => {
  // If no cache yet, build a lightweight version from stored data only
  if (!_cache) {
    rebuildDashboardCache();
  }

  const cache = _cache;
  if (!cache) {
    res.json({
      ready: false,
      builtAt: null,
      appResources: appHostResources(),
      servers: [],
      hostsWithSshError: [],
      hostsWithDnsError: [],
      topResourceServers: [],
      topQueriesServers: [],
      serverCount: loadServers().length,
    });
    return;
  }

  res.json({ ready: true, ...cache });
});
