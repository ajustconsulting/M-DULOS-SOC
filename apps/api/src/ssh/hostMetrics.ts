import type { ServerRecord } from '../types/server.js';
import { withExecElevated } from './exec.js';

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

  try {
    const load = await withExecElevated(record, "awk '{print $1}' /proc/loadavg 2>/dev/null", 10_000);
    const l = parseFloat(load.stdout.trim());
    if (!Number.isNaN(l)) out.load1 = l;
  } catch {
    /* */
  }

  try {
    const mem = await withExecElevated(
      record,
      "awk '/MemTotal:/{t=$2} /MemAvailable:/{a=$2} END{if(t+0>0){print t,a,int((t-a)*100/t)}}' /proc/meminfo 2>/dev/null",
      10_000,
    );
    const parts = mem.stdout.trim().split(/\s+/);
    const t = parseInt(parts[0], 10);
    const a = parseInt(parts[1], 10);
    const p = parseInt(parts[2], 10);
    if (!Number.isNaN(t) && t > 0) {
      out.memTotalKb = t;
      if (!Number.isNaN(a)) {
        out.memUsedKb = Math.max(0, t - a);
      }
      if (!Number.isNaN(p)) out.memUsedPct = Math.max(0, Math.min(100, p));
    }
  } catch {
    /* */
  }

  try {
    const df = await withExecElevated(
      record,
      "df -Pk / 2>/dev/null | tail -1 | awk '{print $2,$3,$4,$5}'",
      10_000,
    );
    const parts = df.stdout.trim().split(/\s+/);
    const size = parseInt(parts[0], 10);
    const used = parseInt(parts[1], 10);
    const avail = parseInt(parts[2], 10);
    const pctStr = parts[3]?.replace('%', '') ?? '';
    const usePct = parseInt(pctStr, 10);
    if (!Number.isNaN(size) && size > 0) {
      out.diskTotalKb = size;
      if (!Number.isNaN(avail)) out.diskAvailKb = avail;
      if (!Number.isNaN(usePct)) out.diskUsedPct = Math.max(0, Math.min(100, usePct));
      else if (!Number.isNaN(used)) out.diskUsedPct = Math.round((used * 100) / size);
    }
  } catch {
    /* */
  }

  return out;
}
