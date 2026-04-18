import { withSftp, sftpReadFileText } from '../ssh/client.js';
import { mainConfigCandidates } from '../ssh/configRead.js';
import { assertDnsConfigPathAllowed } from '../ssh/dnsConfigAllowlist.js';
import type { ServerRecord } from '../types/server.js';
import { unboundBlockStoragePath } from './blocklist.js';
import type { ConfigBackupFile } from '../storage/configBackupsStore.js';

const MAX_BYTES = 2 * 1024 * 1024;

/** Lê ficheiros Unbound relevantes para backup (include de política/bloqueios + unbound.conf candidatos legíveis). */
export async function collectUnboundConfigSnapshot(record: ServerRecord): Promise<ConfigBackupFile[]> {
  if (record.engine !== 'unbound') {
    throw new Error('Backup de configuração suportado apenas para motor unbound');
  }
  const seen = new Set<string>();
  const paths: string[] = [];

  const blockPath = assertDnsConfigPathAllowed(record.engine, unboundBlockStoragePath(record));
  seen.add(blockPath);
  paths.push(blockPath);

  for (const p of mainConfigCandidates(record.engine)) {
    try {
      const norm = assertDnsConfigPathAllowed(record.engine, p);
      if (!seen.has(norm)) {
        seen.add(norm);
        paths.push(norm);
      }
    } catch {
      /* fora da allowlist */
    }
  }

  const files: ConfigBackupFile[] = [];
  for (const p of paths) {
    try {
      const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, p, MAX_BYTES));
      files.push({ path: p, content });
    } catch {
      /* ficheiro inexistente ou ilegível — ignora */
    }
  }

  if (files.length === 0) {
    throw new Error('Não foi possível ler nenhum ficheiro de configuração no servidor');
  }
  return files;
}
