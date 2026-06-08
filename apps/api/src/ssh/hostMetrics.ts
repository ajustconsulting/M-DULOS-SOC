import type { ServerRecord } from '../types/server.js';
import { withExec, withExecElevated } from './exec.js';

export type HostMetricsLive = {
  load1: number | null;
  memUsedPct: number | null;
  memTotalKb: number | null;
  memUsedKb: number | null;
  diskMount: string;
  diskUsedPct: number | null;
  diskAvailKb: number | null;
  diskTotalKb: number | null;
};

export async function collectHostMetricsLive(record: ServerRecord): Promise<HostMetricsLive> {
  const out: HostMetricsLive = {
    load1: null,
    memUsedPct: null,
    memTotalKb: null,
    memUsedKb: null,
    diskMount: '/',
    diskUsedPct: null,
    diskAvailKb: null,
    diskTotalKb: null,
  };

  // POSIX-compatible single-exec (works on dash/sh/bash)
  const script =
    "l=$(awk '{print $1}' /proc/loadavg 2>/dev/null); " +
    "t=$(awk '/MemTotal:/{print $2}' /proc/meminfo 2>/dev/null); " +
    "a=$(awk '/MemAvailable:/{print $2}' /proc/meminfo 2>/dev/null); " +
    "set -- $(df -Pk / 2>/dev/null | tail -1); " +
    "printf '%s\\n%s %s\\n%s %s %s %s\\n' \"$l\" \"$t\" \"$a\" \"$2\" \"$3\" \"$4\" \"${5%%%}\";";

  let output: string;
  try {
    output = (await withExec(record, script, 10_000)).stdout;
  } catch {
    try {
      output = (await withExecElevated(record, script, 10_000)).stdout;
    } catch {
      return out;
    }
  }

  const lines = output.trim().split('\n');
  
  const l = parseFloat(lines[0]?.trim() ?? '');
  if (!Number.isNaN(l)) out.load1 = l;

  const memParts = (lines[1] ?? '').trim().split(/\s+/);
  const t = parseInt(memParts[0], 10);
  const a = parseInt(memParts[1], 10);
  if (!Number.isNaN(t) && t > 0) {
    out.memTotalKb = t;
    if (!Number.isNaN(a)) {
      out.memUsedKb = Math.max(0, t - a);
      out.memUsedPct = Math.round(((t - a) * 100) / t);
    }
  }

  const dfParts = (lines[2] ?? '').trim().split(/\s+/);
  const size = parseInt(dfParts[0], 10);
  const used = parseInt(dfParts[1], 10);
  const avail = parseInt(dfParts[2], 10);
  const usePct = parseInt(dfParts[3], 10);
  if (!Number.isNaN(size) && size > 0) {
    out.diskTotalKb = size;
    if (!Number.isNaN(avail)) out.diskAvailKb = avail;
    if (!Number.isNaN(usePct)) out.diskUsedPct = Math.max(0, Math.min(100, usePct));
    else if (!Number.isNaN(used)) out.diskUsedPct = Math.round((used * 100) / size);
  }

  return out;
}
