import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type AuditEvent = {
  id: string;
  at: string;
  username: string;
  action: string;
  description?: string;      // human-readable PT-BR message
  success: boolean;
  method?: string;
  path?: string;
  detail?: string;
  ip?: string;
};


const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data');
const STORE_FILE = join(DATA_DIR, 'audit-log.json');
const MAX_EVENTS = 5000;

function ensureDir(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function loadRaw(): AuditEvent[] {
  ensureDir();
  if (!existsSync(STORE_FILE)) return [];
  try {
    const parsed = JSON.parse(readFileSync(STORE_FILE, 'utf8')) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as AuditEvent[];
  } catch {
    return [];
  }
}

function saveRaw(rows: AuditEvent[]): void {
  ensureDir();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
  renameSync(tmp, STORE_FILE);
}

export function appendAuditEvent(input: Omit<AuditEvent, 'id' | 'at'>): AuditEvent {
  const rows = loadRaw();
  const event: AuditEvent = {
    id: randomUUID(),
    at: new Date().toISOString(),
    username: input.username,
    action: input.action,
    description: input.description,
    success: input.success,
    method: input.method,
    path: input.path,
    detail: input.detail,
    ip: input.ip,
  };
  rows.push(event);
  const next = rows.length > MAX_EVENTS ? rows.slice(rows.length - MAX_EVENTS) : rows;
  saveRaw(next);
  return event;
}


export function listAuditEvents(limit = 200, offset = 0): AuditEvent[] {
  const rows = loadRaw().sort((a, b) => (a.at < b.at ? 1 : -1));
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  return rows.slice(safeOffset, safeOffset + safeLimit);
}

export function queryAuditEvents(params: {
  limit?: number;
  offset?: number;
  username?: string;
  action?: string;
  from?: string;
  to?: string;
}): { items: AuditEvent[]; total: number } {
  const safeLimit = Math.max(1, Math.min(1000, Math.floor(params.limit ?? 200)));
  const safeOffset = Math.max(0, Math.floor(params.offset ?? 0));
  const username = (params.username ?? '').trim().toLowerCase();
  const action = (params.action ?? '').trim().toLowerCase();
  const fromMs = params.from ? Date.parse(params.from) : NaN;
  const toMs = params.to ? Date.parse(params.to) : NaN;

  const filtered = loadRaw()
    .filter((x) => {
      if (username && !x.username.toLowerCase().includes(username)) return false;
      if (action && !x.action.toLowerCase().includes(action)) return false;
      const atMs = Date.parse(x.at);
      if (Number.isFinite(fromMs) && Number.isFinite(atMs) && atMs < fromMs) return false;
      if (Number.isFinite(toMs) && Number.isFinite(atMs) && atMs > toMs) return false;
      return true;
    })
    .sort((a, b) => (a.at < b.at ? 1 : -1));

  return {
    items: filtered.slice(safeOffset, safeOffset + safeLimit),
    total: filtered.length,
  };
}

