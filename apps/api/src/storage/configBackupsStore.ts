import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DnsEngine } from '../types/server.js';
import { getServerById } from './serversStore.js';

export type ConfigBackupFile = { path: string; content: string };

export type ConfigBackupRecord = {
  id: string;
  serverId: string;
  createdAt: string;
  engine: DnsEngine;
  files: ConfigBackupFile[];
};

const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data');
export const MAX_CONFIG_BACKUPS_PER_SERVER = 30;

function serverDir(serverId: string): string {
  return join(DATA_DIR, 'config-backups', serverId);
}

export type ConfigBackupListItem = {
  id: string;
  createdAt: string;
  paths: string[];
};

export function listConfigBackups(serverId: string): ConfigBackupListItem[] {
  const dir = serverDir(serverId);
  if (!existsSync(dir)) return [];
  const items = readdirSync(dir).filter((f) => f.endsWith('.json'));
  const rows: ConfigBackupListItem[] = [];
  for (const f of items) {
    try {
      const raw = readFileSync(join(dir, f), 'utf8');
      const b = JSON.parse(raw) as ConfigBackupRecord;
      if (b.id && b.createdAt && Array.isArray(b.files)) {
        rows.push({
          id: b.id,
          createdAt: b.createdAt,
          paths: b.files.map((x) => x.path),
        });
      }
    } catch {
      /* ignora ficheiro inválido */
    }
  }
  return rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function getConfigBackup(serverId: string, backupId: string): ConfigBackupRecord | null {
  const p = join(serverDir(serverId), `${backupId}.json`);
  if (!existsSync(p)) return null;
  try {
    return JSON.parse(readFileSync(p, 'utf8')) as ConfigBackupRecord;
  } catch {
    return null;
  }
}

function pruneOldBackups(serverId: string): void {
  const dir = serverDir(serverId);
  const rows = listConfigBackups(serverId);
  const retentionDays = (() => {
    const server = getServerById(serverId);
    if (!server) return 30;
    const d = Number(server.backupRetentionDays ?? 30);
    return Number.isFinite(d) && d > 0 ? Math.floor(d) : 30;
  })();
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  const expired = rows.filter((r) => {
    const ms = Date.parse(r.createdAt);
    return Number.isFinite(ms) && ms < cutoffMs;
  });
  const byCount = rows.length > MAX_CONFIG_BACKUPS_PER_SERVER ? rows.slice(MAX_CONFIG_BACKUPS_PER_SERVER) : [];
  const ids = new Set([...expired, ...byCount].map((x) => x.id));
  const toRemove = [...ids].map((id) => ({ id }));
  for (const r of toRemove) {
    try {
      unlinkSync(join(dir, `${r.id}.json`));
    } catch {
      /* */
    }
  }
}

export function saveConfigBackup(record: ConfigBackupRecord): void {
  const dir = serverDir(record.serverId);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${record.id}.json`);
  writeFileSync(path, JSON.stringify(record), 'utf8');
  pruneOldBackups(record.serverId);
}

export function deleteConfigBackup(serverId: string, backupId: string): boolean {
  const p = join(serverDir(serverId), `${backupId}.json`);
  if (!existsSync(p)) return false;
  unlinkSync(p);
  return true;
}
