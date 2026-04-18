import { sftpReadFileText, withSftp } from '../ssh/client.js';
import { browseCandidates, mainConfigCandidates } from '../ssh/configRead.js';
import { assertDnsConfigPathAllowed } from '../ssh/dnsConfigAllowlist.js';
import type { ConfigBackupFile } from '../storage/configBackupsStore.js';
import type { ServerRecord } from '../types/server.js';
import { collectBindZoneOverview } from './zones.js';

const MAX_BYTES = 2 * 1024 * 1024;

export async function collectBindConfigSnapshot(record: ServerRecord): Promise<ConfigBackupFile[]> {
  if (record.engine !== 'bind9') {
    throw new Error('Backup de configuração suportado apenas para motor bind9');
  }

  const pathSet = new Set<string>();
  const addPath = (raw: string): void => {
    try {
      pathSet.add(assertDnsConfigPathAllowed(record.engine, raw));
    } catch {
      /* fora da allowlist */
    }
  };

  for (const p of mainConfigCandidates(record.engine)) addPath(p);
  for (const dir of browseCandidates(record.engine)) {
    addPath(`${dir}/named.conf`);
    addPath(`${dir}/named.conf.local`);
    addPath(`${dir}/named.conf.options`);
    addPath(`${dir}/named.conf.default-zones`);
  }

  try {
    const zones = await collectBindZoneOverview(record);
    for (const z of zones) {
      if (z.file?.startsWith('/')) addPath(z.file);
    }
  } catch {
    /* zonas podem não estar legíveis */
  }

  const files: ConfigBackupFile[] = [];
  for (const p of pathSet) {
    try {
      const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, p, MAX_BYTES));
      files.push({ path: p, content });
    } catch {
      /* ficheiro inexistente ou ilegível */
    }
  }

  if (files.length === 0) {
    throw new Error('Não foi possível ler nenhum ficheiro de configuração bind9 no servidor');
  }
  return files.sort((a, b) => a.path.localeCompare(b.path));
}

