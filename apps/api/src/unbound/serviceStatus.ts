import type { ServerRecord } from '../types/server.js';
import { withExecElevated } from '../ssh/exec.js';

const PASS_PROMPT_RE = /^\s*(senha|password)\s*:?\s*$/i;

function cleanExecOutput(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((ln) => !PASS_PROMPT_RE.test(ln))
    .join('\n')
    .trim();
}

export type UnboundHealth = 'ok' | 'warning' | 'error';

export type UnboundServiceReport = {
  unitActive: boolean;
  activeState: string;
  health: UnboundHealth;
  summary: string;
  logTail: string;
};

function classifyHealth(log: string, unitActive: boolean): UnboundHealth {
  if (!unitActive) return 'error';
  const lower = log.toLowerCase();
  if (/\berror\b|\bfatal\b|\bfailed\b|\bcritical\b/.test(lower)) return 'error';
  if (/\bwarn/.test(lower)) return 'warning';
  return 'ok';
}

export async function fetchUnboundServiceReport(record: ServerRecord): Promise<UnboundServiceReport> {
  const activeRes = await withExecElevated(
    record,
    '(systemctl is-active unbound 2>/dev/null || systemctl is-active unbound.service 2>/dev/null || true)',
    12_000,
  );
  const activeText = cleanExecOutput(`${activeRes.stdout}\n${activeRes.stderr}`);
  const activeLine = activeText.split(/\r?\n/)[0]?.trim() ?? '';
  const unitActive = activeLine === 'active';

  const logCmd =
    'journalctl -u unbound -u unbound.service -n 120 --no-pager -o short-iso 2>&1 | tail -n 120';
  const logRes = await withExecElevated(record, logCmd, 15_000);
  const logTail = cleanExecOutput(`${logRes.stdout}\n${logRes.stderr}`);

  const health = classifyHealth(logTail, unitActive);
  let summary: string;
  if (!unitActive) {
    summary = 'Serviço Unbound não está ativo (systemctl).';
  } else if (health === 'error') {
    summary = 'Unbound ativo, mas há indícios de erro nas últimas linhas do journal.';
  } else if (health === 'warning') {
    summary = 'Unbound ativo com avisos recentes no log.';
  } else {
    summary = 'Unbound ativo; sem alertas óbvios nas últimas linhas do journal.';
  }

  return {
    unitActive,
    activeState: activeLine || 'unknown',
    health,
    summary,
    logTail,
  };
}
