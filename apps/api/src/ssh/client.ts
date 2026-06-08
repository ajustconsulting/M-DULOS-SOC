import { Client, type ConnectConfig } from 'ssh2';
import type { ServerRecord, SshJumpConfig } from '../types/server.js';
import { Duplex, Readable, Writable } from 'stream';

/** Credenciais do servidor DNS (destino), sem host/porta — usado com túnel. */
export function buildTargetConnectConfig(record: ServerRecord): ConnectConfig {
  const cfg: ConnectConfig = {
    username: record.sshUsername,
    readyTimeout: 12_000,
  };
  if (record.sshAuth === 'password') {
    cfg.password = record.sshPassword;
  } else {
    if (!record.sshPrivateKey) throw new Error('Chave privada não cadastrada');
    cfg.privateKey = record.sshPrivateKey;
    if (record.sshKeyPassphrase) cfg.passphrase = record.sshKeyPassphrase;
  }
  return cfg;
}

export function buildJumpConnectConfig(jump: SshJumpConfig): ConnectConfig {
  const cfg: ConnectConfig = {
    host: jump.host,
    port: jump.port,
    username: jump.username,
    readyTimeout: 12_000,
  };
  if (jump.auth === 'password') {
    cfg.password = jump.password;
  } else {
    if (!jump.privateKey) throw new Error('Proxy SSH: chave privada não cadastrada');
    cfg.privateKey = jump.privateKey;
    if (jump.keyPassphrase) cfg.passphrase = jump.keyPassphrase;
  }
  return cfg;
}

/** Conexão direta (sem jump) ao host:porta do cadastro. */
function connectDirect(record: ServerRecord): Promise<Client> {
  const cfg: ConnectConfig = {
    ...buildTargetConnectConfig(record),
    host: record.host,
    port: record.sshPort,
  };
  const conn = new Client();
  return new Promise((resolve, reject) => {
    const onErr = (err: Error) => {
      conn.removeListener('ready', onReady);
      reject(err);
    };
    const onReady = () => {
      conn.removeListener('error', onErr);
      // Swallow subsequent errors on this connection to avoid unhandled event crashes
      conn.on('error', (err: Error) => {
        console.warn('[ssh-client] connection error after ready:', err.message);
      });
      resolve(conn);
    };
    conn.once('ready', onReady);
    conn.once('error', onErr);
    try {
      conn.connect(cfg);
    } catch (e) {
      conn.removeListener('ready', onReady);
      reject(e);
    }
  });
}

function hasJump(record: ServerRecord): boolean {
  return Boolean(record.sshJump?.host?.trim());
}

/**
 * Abre SSH ao servidor DNS. Se houver `sshJump`, conecta ao bastion e abre canal direto ao destino.
 * O caller deve encerrar `target` e, se existir, `jump`.
 */
export async function connectServerPair(
  record: ServerRecord,
): Promise<{ target: Client; jump: Client | null }> {
  if (!hasJump(record)) {
    const target = await connectDirect(record);
    return { target, jump: null };
  }

  const jumpCfg = buildJumpConnectConfig(record.sshJump!);
  const jump = new Client();

  await new Promise<void>((resolve, reject) => {
    const onErr = (err: Error) => {
      jump.removeListener('ready', onReady);
      reject(err);
    };
    const onReady = () => {
      jump.removeListener('error', onErr);
      resolve();
    };
    jump.once('error', onErr);
    jump.once('ready', onReady);
    try {
      jump.connect(jumpCfg);
    } catch (e) {
      jump.removeListener('ready', onReady);
      reject(e);
    }
  });

  let stream: Duplex;
  try {
    stream = await new Promise<Duplex>((resolve, reject) => {
      jump.forwardOut('127.0.0.1', 0, record.host, record.sshPort, (err: any, s: any) => {
        if (err) reject(err);
        else resolve(s as Duplex);
      });
    });
  } catch (e) {
    try {
      jump.end();
    } catch {
      /* ignore */
    }
    throw e;
  }

  const target = new Client();
  try {
    await new Promise<void>((resolve, reject) => {
      const onStreamErr = (err: Error) => {
        target.removeListener('ready', onTReady);
        reject(err);
      };
      const onTErr = (err: Error) => {
        stream.removeListener('error', onStreamErr);
        reject(err);
      };
      const onTReady = () => {
        stream.removeListener('error', onStreamErr);
        target.removeListener('error', onTErr);
        resolve();
      };
      stream.once('error', onStreamErr);
      target.once('error', onTErr);
      target.once('ready', onTReady);
      try {
        target.connect({
          ...buildTargetConnectConfig(record),
          sock: stream,
        });
      } catch (e) {
        stream.removeListener('error', onStreamErr);
        target.removeListener('ready', onTReady);
        target.removeListener('error', onTErr);
        reject(e);
      }
    });
  } catch (e) {
    try {
      jump.end();
    } catch {
      /* ignore */
    }
    throw e;
  }

  return { target, jump };
}

export function closePair(target: Client, jump: Client | null): void {
  try {
    target.end();
  } catch {
    /* ignore */
  }
  if (jump) {
    try {
      jump.end();
    } catch {
      /* ignore */
    }
  }
}

export type SftpDirEntry = {
  filename: string;
  longname: string;
  isDirectory: boolean;
  size: number;
};

export async function withSftp<T>(record: ServerRecord, fn: (sftp: SFTPWrapper) => Promise<T>): Promise<T> {
  const { target, jump } = await connectServerPair(record);
  let sftp: SFTPWrapper | null = null;
  try {
    sftp = await new Promise<SFTPWrapper>((resolve, reject) => {
      target.sftp((err: any, channel: any) => {
        if (err) reject(err);
        else resolve(channel as SFTPWrapper);
      });
    });
    return await fn(sftp);
  } finally {
    try {
      sftp?.end();
    } catch {
      /* ignore */
    }
    closePair(target, jump);
  }
}

/** Tipagem mínima do canal SFTP do ssh2 */
export type SFTPWrapper = {
  readdir: (
    path: string,
    cb: (err: Error | undefined, list: Array<{ filename: string; longname: string; attrs: { size: number; isDirectory: () => boolean } }>) => void,
  ) => void;
  stat: (path: string, cb: (err: Error | undefined, stats: { size: number }) => void) => void;
  createReadStream: (path: string, opts?: { highWaterMark?: number }) => Readable;
  createWriteStream: (path: string) => Writable;
  end: () => void;
};

export async function sftpReaddir(sftp: SFTPWrapper, remotePath: string): Promise<SftpDirEntry[]> {
  return new Promise((resolve, reject) => {
    sftp.readdir(remotePath, (err, list) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(
        list.map((e) => ({
          filename: e.filename,
          longname: e.longname,
          isDirectory: e.attrs.isDirectory(),
          size: e.attrs.size,
        })),
      );
    });
  });
}

export async function sftpReadFileText(sftp: SFTPWrapper, remotePath: string, maxBytes: number): Promise<string> {
  const size = await new Promise<number>((resolve, reject) => {
    sftp.stat(remotePath, (err, st) => {
      if (err) reject(err);
      else resolve(st.size);
    });
  });
  if (size > maxBytes) {
    throw new Error(`Arquivo excede o limite de ${Math.round(maxBytes / 1024)} KiB`);
  }
  return new Promise((resolve, reject) => {
    const stream = sftp.createReadStream(remotePath, { highWaterMark: 64 * 1024 });
    const chunks: Buffer[] = [];
    let read = 0;
    stream.on('data', (chunk: Buffer) => {
      read += chunk.length;
      if (read > maxBytes) {
        stream.destroy();
        reject(new Error('Arquivo muito grande'));
        return;
      }
      chunks.push(chunk);
    });
    stream.on('error', reject);
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

export async function sftpWriteFileText(sftp: SFTPWrapper, remotePath: string, content: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const stream = sftp.createWriteStream(remotePath);
    stream.on('error', reject);
    stream.on('close', () => resolve());
    stream.end(content, 'utf8');
  });
}
