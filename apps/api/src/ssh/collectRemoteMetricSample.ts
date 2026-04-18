import type { ServerRecord } from '../types/server.js';
import { parseUnboundTotalQueries } from '../unbound/parseStats.js';
import { collectHostMetricsLive } from './hostMetrics.js';
import { withExecElevated } from './exec.js';

const PASS_PROMPT_RE = /^\s*(senha|password)\s*:?\s*$/i;

function cleanExecOutput(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((ln) => !PASS_PROMPT_RE.test(ln))
    .join('\n')
    .trim();
}

const UNBOUND_CONTROL_BIN =
  'UC="$(command -v unbound-control 2>/dev/null || true)"; ' +
  'if [ -z "$UC" ]; then ' +
  'for p in /usr/sbin/unbound-control /usr/local/sbin/unbound-control /sbin/unbound-control /usr/bin/unbound-control; do ' +
  '[ -x "$p" ] && UC="$p" && break; ' +
  'done; ' +
  'fi';
const UNBOUND_STATS_CMD = `${UNBOUND_CONTROL_BIN}; if [ -n "$UC" ]; then "$UC" stats_noreset 2>/dev/null || "$UC" stats 2>/dev/null || true; else echo ""; fi`;

export type RemoteMetricSampleInput = {
  load1: number | null;
  memUsedPct: number | null;
  diskUsedPct: number | null;
  unboundQueries: number | null;
};

export async function collectRemoteMetricSample(record: ServerRecord): Promise<RemoteMetricSampleInput> {
  const host = await collectHostMetricsLive(record);
  const base: RemoteMetricSampleInput = {
    load1: host.load1,
    memUsedPct: host.memUsedPct,
    diskUsedPct: host.diskUsedPct,
    unboundQueries: null,
  };

  if (record.engine !== 'unbound') {
    return base;
  }

  try {
    const st = await withExecElevated(record, UNBOUND_STATS_CMD, 18_000);
    const out = cleanExecOutput(`${st.stdout}${st.stderr}`);
    base.unboundQueries = parseUnboundTotalQueries(out);
  } catch {
    /* */
  }

  return base;
}
