import { closePair, connectServerPair } from './client.js';
import type { ServerRecord } from '../types/server.js';

export type ExecResult = { stdout: string; stderr: string; code: number | null };

function shSingleQuote(s: string): string {
  return `'${s.replace(/'/g, `'\\''`)}'`;
}

function buildElevatedCommand(record: ServerRecord, command: string): string {
  if (record.sshUsername === 'root') return command;
  const wrapped = `sh -lc ${shSingleQuote(command)}`;
  
  if (record.sshIsSudoUser !== false) {
    const fallbackPass = shSingleQuote(record.sshRootPassword || record.sshPassword || '');
    if (record.sshPassword) {
      return `if command -v sudo >/dev/null 2>&1; then printf '%s\\n' ${shSingleQuote(record.sshPassword)} | sudo -S -p '' ${wrapped}; else printf '%s\\n' ${fallbackPass} | su root -c ${shSingleQuote(wrapped)}; fi`;
    }
    return `if command -v sudo >/dev/null 2>&1; then sudo -n ${wrapped}; else su root -c ${shSingleQuote(wrapped)}; fi`;
  }
  
  if (!record.sshRootPassword) {
    throw new Error('Senha de root não cadastrada para execução sem sudo');
  }
  const suWrapped = `sh -lc ${shSingleQuote(command)}`;
  return `printf '%s\\n' ${shSingleQuote(record.sshRootPassword)} | su root -c ${shSingleQuote(suWrapped)}`;
}

export async function withExec(
  record: ServerRecord,
  command: string,
  timeoutMs = 15_000,
): Promise<ExecResult> {
  const { target, jump } = await connectServerPair(record);
  try {
    return await new Promise<ExecResult>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Timeout ao executar comando no servidor'));
      }, timeoutMs);

      target.exec(
        command,
        (
          err: Error | undefined,
          stream: {
            on: (ev: string, cb: (...args: unknown[]) => void) => void;
            stderr?: { on: (ev: string, cb: (...args: unknown[]) => void) => void };
          },
        ) => {
        if (err) {
          clearTimeout(timer);
          reject(err);
          return;
        }
        let stdout = '';
        let stderr = '';
        let settled = false;
        const settle = (fn: () => void) => { if (!settled) { settled = true; clearTimeout(timer); fn(); } };
        stream.on('data', (...args) => {
          const d = args[0];
          if (Buffer.isBuffer(d)) stdout += d.toString('utf8');
        });
        stream.stderr?.on('data', (...args) => {
          const d = args[0];
          if (Buffer.isBuffer(d)) stderr += d.toString('utf8');
        });
        // Guard against SSH connection drops mid-execution (avoids uncaughtException / 502)
        (stream as unknown as { on: (ev: string, cb: (err: Error) => void) => void }).on('error', (err: Error) => {
          settle(() => reject(err));
        });
        stream.on('close', (...args) => {
          const codeRaw = args[0];
          const code = typeof codeRaw === 'number' || codeRaw === null ? codeRaw : null;
          settle(() => resolve({ stdout, stderr, code: code ?? null }));
        });
      },
      );
    });
  } finally {
    closePair(target, jump);
  }
}

export async function withExecElevated(
  record: ServerRecord,
  command: string,
  timeoutMs = 15_000,
): Promise<ExecResult> {
  const cmd = buildElevatedCommand(record, command);
  return withExec(record, cmd, timeoutMs);
}
