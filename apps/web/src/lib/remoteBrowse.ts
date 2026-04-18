export type BrowseEntry = { filename: string; longname: string; isDirectory: boolean; size: number };

export function parentDir(p: string): string {
  const n = p.replace(/\/$/, '') || '/';
  if (n === '/') return '/';
  const i = n.lastIndexOf('/');
  return i <= 0 ? '/' : n.slice(0, i);
}

export function joinRemote(base: string, name: string): string {
  if (base.endsWith('/')) return `${base}${name}`;
  return `${base}/${name}`;
}

export function normalizeRemotePath(p: string): string {
  const t = p.trim().replace(/\/{2,}/g, '/');
  return t.length > 1 && t.endsWith('/') ? t.slice(0, -1) : t;
}

export function isUnderAllowedRoots(path: string, roots: string[]): boolean {
  const norm = normalizeRemotePath(path);
  for (const r of roots) {
    const rr = normalizeRemotePath(r);
    if (norm === rr || norm.startsWith(`${rr}/`)) return true;
  }
  return false;
}

export function safeParentDir(current: string, roots: string[]): string {
  if (roots.length === 0) return parentDir(current);
  const norm = normalizeRemotePath(current);
  const par = parentDir(norm);
  if (par === norm) return norm;
  return isUnderAllowedRoots(par, roots) ? par : norm;
}
