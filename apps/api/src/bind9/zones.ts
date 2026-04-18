import { sftpReadFileText, withSftp } from '../ssh/client.js';
import { browseCandidates, mainConfigCandidates } from '../ssh/configRead.js';
import { assertDnsConfigPathAllowed } from '../ssh/dnsConfigAllowlist.js';
import type { ServerRecord } from '../types/server.js';

const MAX_BYTES = 2 * 1024 * 1024;

export type BindZoneRow = {
  name: string;
  type: string;
  file: string | null;
  sourcePath: string;
};

function stripComments(text: string): string {
  return text
    .split(/\r?\n/)
    .map((ln) => ln.replace(/\/\/.*$/g, '').replace(/#.*/g, ''))
    .join('\n');
}

function parseZonesFromConfig(content: string, sourcePath: string): BindZoneRow[] {
  const out: BindZoneRow[] = [];
  const cleaned = stripComments(content);
  const re = /zone\s+"([^"]+)"(?:\s+\w+)?\s*\{([\s\S]*?)\};/gi;
  for (const m of cleaned.matchAll(re)) {
    const name = (m[1] ?? '').trim();
    const body = m[2] ?? '';
    if (!name) continue;
    const type = /(?:^|\s)type\s+([a-z_]+)\s*;/i.exec(body)?.[1]?.toLowerCase() ?? 'unknown';
    const file = /(?:^|\s)file\s+"([^"]+)"\s*;/i.exec(body)?.[1]?.trim() ?? null;
    out.push({ name, type, file, sourcePath });
  }
  return out;
}

export async function collectBindZoneOverview(record: ServerRecord): Promise<BindZoneRow[]> {
  if (record.engine !== 'bind9') {
    throw new Error('Visualização de zonas disponível apenas para motor bind9');
  }

  const fileSet = new Set<string>();
  for (const p of mainConfigCandidates(record.engine)) {
    try {
      fileSet.add(assertDnsConfigPathAllowed(record.engine, p));
    } catch {
      /* ignore */
    }
  }
  for (const dir of browseCandidates(record.engine)) {
    try {
      const norm = assertDnsConfigPathAllowed(record.engine, dir);
      fileSet.add(`${norm}/named.conf.local`);
      fileSet.add(`${norm}/named.conf.options`);
      fileSet.add(`${norm}/named.conf.default-zones`);
      fileSet.add(`${norm}/named.conf`);
    } catch {
      /* ignore */
    }
  }

  const zones: BindZoneRow[] = [];
  for (const path of fileSet) {
    try {
      const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, path, MAX_BYTES));
      zones.push(...parseZonesFromConfig(content, path));
    } catch {
      /* arquivo pode não existir neste host */
    }
  }

  const unique = new Map<string, BindZoneRow>();
  for (const row of zones) {
    const key = `${row.name}|${row.type}|${row.file ?? ''}`;
    if (!unique.has(key)) unique.set(key, row);
  }
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
}

