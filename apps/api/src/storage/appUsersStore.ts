import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export type AppUserRecord = {
  id: string;
  username: string;
  passwordHash: string;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
};

export type AppUserPublic = Omit<AppUserRecord, 'passwordHash'>;

const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), 'data');
const STORE_FILE = join(DATA_DIR, 'app-users.json');

const DEFAULT_USER = {
  username: 'ajustconsulting',
  passwordHash:
    '646e732d6d67722d73616c742d3031:528b8b537f193a9c47f74d48cea326efa602e31dcdf057e599ec971384bcaf2e68557c782d53b83a01a4f1a3df73af37c05d671521c5f3495789dfc7231a7869',
  isAdmin: true,
};

function ensureDir(): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
}

function saveRaw(rows: AppUserRecord[]): void {
  ensureDir();
  const tmp = `${STORE_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(rows, null, 2)}\n`, 'utf8');
  renameSync(tmp, STORE_FILE);
}

function normalizeRows(parsed: unknown): AppUserRecord[] {
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((x) => x && typeof x === 'object')
    .map((x) => x as AppUserRecord)
    .filter((x) => Boolean(x.id && x.username && x.passwordHash));
}

function bootstrap(): AppUserRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: '1',
      username: DEFAULT_USER.username,
      passwordHash: DEFAULT_USER.passwordHash,
      isAdmin: DEFAULT_USER.isAdmin,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function loadAppUsers(): AppUserRecord[] {
  ensureDir();
  if (!existsSync(STORE_FILE)) {
    const rows = bootstrap();
    saveRaw(rows);
    return rows;
  }
  try {
    const parsed = JSON.parse(readFileSync(STORE_FILE, 'utf8')) as unknown;
    const rows = normalizeRows(parsed);
    if (rows.length === 0) {
      const boot = bootstrap();
      saveRaw(boot);
      return boot;
    }
    return rows;
  } catch {
    const rows = bootstrap();
    saveRaw(rows);
    return rows;
  }
}

export function saveAppUsers(rows: AppUserRecord[]): void {
  saveRaw(rows);
}

export function toPublicUser(u: AppUserRecord): AppUserPublic {
  const { passwordHash: _ph, ...rest } = u;
  return rest;
}

export function listAppUsersPublic(): AppUserPublic[] {
  return loadAppUsers()
    .map(toPublicUser)
    .sort((a, b) => a.username.localeCompare(b.username));
}

export function makePasswordHash(plain: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(plain, salt, 64);
  return `${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function verifyPasswordHash(plain: string, encoded: string): boolean {
  const [saltHex, hashHex] = encoded.split(':');
  if (!saltHex || !hashHex) return false;
  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const test = scryptSync(plain, salt, 64);
  return expected.length === test.length && timingSafeEqual(expected, test);
}

export function findUserByUsername(username: string): AppUserRecord | null {
  const u = loadAppUsers().find((x) => x.username.toLowerCase() === username.trim().toLowerCase());
  return u ?? null;
}

export function addUser(username: string, password: string, isAdmin: boolean): AppUserPublic {
  const clean = username.trim();
  if (!clean) throw new Error('Nome de usuário obrigatório');
  if (clean.length < 3) throw new Error('Usuário deve ter ao menos 3 caracteres');
  if (password.length < 6) throw new Error('Senha deve ter ao menos 6 caracteres');
  const all = loadAppUsers();
  if (all.some((x) => x.username.toLowerCase() === clean.toLowerCase())) {
    throw new Error('Usuário já existe');
  }
  const now = new Date().toISOString();
  const next: AppUserRecord = {
    id: randomUUID(),
    username: clean,
    passwordHash: makePasswordHash(password),
    isAdmin,
    createdAt: now,
    updatedAt: now,
  };
  all.push(next);
  saveRaw(all);
  return toPublicUser(next);
}

export function updateUser(userId: string, patch: { isAdmin?: boolean; password?: string }): AppUserPublic {
  const all = loadAppUsers();
  const idx = all.findIndex((x) => x.id === userId);
  if (idx < 0) throw new Error('Usuário não encontrado');
  const u = all[idx];
  if (patch.isAdmin !== undefined) u.isAdmin = Boolean(patch.isAdmin);
  if (patch.password !== undefined) {
    if (patch.password.length < 6) throw new Error('Senha deve ter ao menos 6 caracteres');
    u.passwordHash = makePasswordHash(patch.password);
  }
  u.updatedAt = new Date().toISOString();
  all[idx] = u;
  if (!all.some((x) => x.isAdmin)) {
    throw new Error('Ao menos um usuário deve permanecer como administrativo');
  }
  saveRaw(all);
  return toPublicUser(u);
}

export function markUserLogin(userId: string): void {
  const all = loadAppUsers();
  const idx = all.findIndex((x) => x.id === userId);
  if (idx < 0) return;
  all[idx] = { ...all[idx], lastLoginAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  saveRaw(all);
}

