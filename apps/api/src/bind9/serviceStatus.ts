import type { ServerRecord } from '../types/server.js';
import { withExecElevated } from '../ssh/exec.js';

export type Bind9Health = 'ok' | 'warning' | 'error';

export type Bind9ServiceReport = {
  unitActive: boolean;
  activeState: string;
  health: Bind9Health;
  summary: string;
  logTail: string;
};

const PASS_PROMPT_RE = /^\s*(senha|password)\s*:?\s*$/i;

function cleanExecOutput(text: string): string {
  return text
    .split(/\r?\n/)
    .filter((ln) => !PASS_PROMPT_RE.test(ln))
    .join('\n')
    .trim();
}

function classifyHealth(log: string, unitActive: boolean): Bind9Health {
  if (!unitActive) return 'error';
  const lower = log.toLowerCase();
  if (/\berror\b|\bfatal\b|\bfailed\b|\bcritical\b/.test(lower)) return 'error';
  if (/\bwarn/.test(lower)) return 'warning';
  return 'ok';
}

export async function fetchBind9ServiceReport(record: ServerRecord): Promise<Bind9ServiceReport> {
  if (record.engine !== 'bind9') {
    throw new Error('Serviço bind9 disponível apenas para servidores bind9');
  }
  const activeRes = await withExecElevated(
    record,
    '(systemctl is-active named 2>/dev/null || systemctl is-active named.service 2>/dev/null || systemctl is-active bind9 2>/dev/null || systemctl is-active bind9.service 2>/dev/null || true)',
    12_000,
  );
  const activeText = cleanExecOutput(`${activeRes.stdout}\n${activeRes.stderr}`);
  const activeLine = activeText.split(/\r?\n/)[0]?.trim() ?? '';
  const unitActive = activeLine === 'active';

  const logCmd =
    'journalctl -u named -u named.service -u bind9 -u bind9.service -n 120 --no-pager -o short-iso 2>&1 | tail -n 120';
  const logRes = await withExecElevated(record, logCmd, 15_000);
  const logTail = cleanExecOutput(`${logRes.stdout}\n${logRes.stderr}`);

  const health = classifyHealth(logTail, unitActive);
  let summary: string;
  if (!unitActive) {
    summary = 'Serviço bind9/named não está ativo (systemctl).';
  } else if (health === 'error') {
    summary = 'bind9 ativo, mas há indícios de erro nas últimas linhas do journal.';
  } else if (health === 'warning') {
    summary = 'bind9 ativo com avisos recentes no log.';
  } else {
    summary = 'bind9 ativo; sem alertas óbvios nas últimas linhas do journal.';
  }

  return {
    unitActive,
    activeState: activeLine || 'unknown',
    health,
    summary,
    logTail,
  };
}

