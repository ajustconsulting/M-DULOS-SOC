import { findUserByUsername, verifyPasswordHash, type AppUserRecord } from '../storage/appUsersStore.js';

export function getDefaultUsername(): string {
  return 'ajustconsulting';
}

export function verifyPassword(username: string, plain: string): AppUserRecord | null {
  const u = findUserByUsername(username);
  if (!u) return null;
  if (!verifyPasswordHash(plain, u.passwordHash)) return null;
  return u;
}
