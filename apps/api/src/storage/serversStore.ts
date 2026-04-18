import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ServerRecord } from '../types/server.js';

const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data');
const STORE_FILE = join(DATA_DIR, 'servers.json');

function ensureDir(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

export function loadServers(): ServerRecord[] {
  ensureDir();
  if (!existsSync(STORE_FILE)) return [];
  const raw = readFileSync(STORE_FILE, 'utf8');
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as ServerRecord[];
  } catch {
    return [];
  }
}

export function saveServers(servers: ServerRecord[]): void {
  ensureDir();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(servers, null, 2)}\n`, 'utf8');
  renameSync(tmp, STORE_FILE);
}

export function getServerById(id: string): ServerRecord | undefined {
  return loadServers().find((s) => s.id === id);
}

export function putServer(record: ServerRecord): void {
  const all = loadServers();
  const i = all.findIndex((s) => s.id === record.id);
  if (i >= 0) all[i] = record;
  else all.push(record);
  saveServers(all);
}

export function deleteServerById(id: string): boolean {
  const all = loadServers();
  const next = all.filter((s) => s.id !== id);
  if (next.length === all.length) return false;
  saveServers(next);
  return true;
}
