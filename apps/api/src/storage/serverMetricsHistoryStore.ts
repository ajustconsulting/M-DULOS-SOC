import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RemoteMetricSampleInput } from '../ssh/collectRemoteMetricSample.js';

const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data');
const METRICS_SUBDIR = 'server-metrics';

export type MetricHistorySample = RemoteMetricSampleInput & {
  at: string;
  unboundQps: number | null;
};

type FileShape = { samples: MetricHistorySample[] };

const MAX_SAMPLES = 50_000;                         // ~30d at 1-min intervals = 43200 samples per server
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;     // 30 days


function metricsDir(): string {
  return join(DATA_DIR, METRICS_SUBDIR);
}

function filePath(serverId: string): string {
  return join(metricsDir(), `${serverId}.json`);
}

function ensureMetricsDir(): void {
  const d = metricsDir();
  if (!existsSync(d)) mkdirSync(d, { recursive: true });
}

function loadFile(serverId: string): FileShape {
  ensureMetricsDir();
  const p = filePath(serverId);
  if (!existsSync(p)) return { samples: [] };
  try {
    const raw = readFileSync(p, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray((parsed as FileShape).samples)) {
      return { samples: [] };
    }
    return parsed as FileShape;
  } catch {
    return { samples: [] };
  }
}

function saveFile(serverId: string, data: FileShape): void {
  ensureMetricsDir();
  const p = filePath(serverId);
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  renameSync(tmp, p);
}

function trimSamples(samples: MetricHistorySample[]): MetricHistorySample[] {
  const cutoff = Date.now() - RETENTION_MS;
  let next = samples.filter((s) => {
    const t = Date.parse(s.at);
    return Number.isFinite(t) && t >= cutoff;
  });
  if (next.length > MAX_SAMPLES) {
    next = next.slice(-MAX_SAMPLES);
  }
  return next;
}

function computeQps(prev: MetricHistorySample | undefined, next: RemoteMetricSampleInput, atIso: string): number | null {
  if (prev == null || prev.unboundQueries == null || next.unboundQueries == null) return null;
  const t0 = Date.parse(prev.at);
  const t1 = Date.parse(atIso);
  if (!Number.isFinite(t0) || !Number.isFinite(t1) || t1 <= t0) return null;
  const dtSec = (t1 - t0) / 1000;
  if (dtSec < 0.5) return null;
  const dq = next.unboundQueries - prev.unboundQueries;
  if (dq < 0) return null;
  return Math.round((dq / dtSec) * 100) / 100;
}

export function appendServerMetricSample(serverId: string, input: RemoteMetricSampleInput): MetricHistorySample {
  const at = new Date().toISOString();
  const data = loadFile(serverId);
  const prev = data.samples.length > 0 ? data.samples[data.samples.length - 1] : undefined;
  const row: MetricHistorySample = {
    at,
    load1: input.load1,
    memUsedPct: input.memUsedPct,
    diskUsedPct: input.diskUsedPct,
    unboundQueries: input.unboundQueries,
    unboundQps: computeQps(prev, input, at),
  };
  data.samples.push(row);
  data.samples = trimSamples(data.samples);
  saveFile(serverId, data);
  return row;
}

export function getServerMetricSamplesSince(serverId: string, sinceMs: number): MetricHistorySample[] {
  const data = loadFile(serverId);
  return data.samples.filter((s) => {
    const t = Date.parse(s.at);
    return Number.isFinite(t) && t >= sinceMs;
  });
}

export function getLastSampleAtMs(serverId: string): number | null {
  const data = loadFile(serverId);
  if (data.samples.length === 0) return null;
  const t = Date.parse(data.samples[data.samples.length - 1].at);
  return Number.isFinite(t) ? t : null;
}

export function deleteServerMetricsHistory(serverId: string): void {
  const p = filePath(serverId);
  try {
    if (existsSync(p)) unlinkSync(p);
  } catch {
    /* */
  }
}
