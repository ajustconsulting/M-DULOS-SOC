import type { DnsEngine } from '../types/server.js';

/** Prefixos permitidos para listar/ler/gravar configs DNS (sem ..). */
export function dnsConfigPathPrefixes(engine: DnsEngine): string[] {
  if (engine === 'unbound') {
    return [
      '/etc/unbound',
      '/etc/unbound/unbound.conf.d',
      '/usr/local/etc/unbound',
      '/usr/local/etc/unbound/unbound.conf.d',
      '/var/unbound',
    ];
  }
  return ['/etc/bind', '/var/named', '/etc/named', '/usr/local/etc/named'];
}

function normalizePath(p: string): string {
  const t = p.trim().replace(/\/{2,}/g, '/');
  return t.length > 1 && t.endsWith('/') ? t.slice(0, -1) : t;
}

export function isPathUnderDnsConfigAllowlist(engine: DnsEngine, rawPath: string): boolean {
  const path = normalizePath(rawPath);
  if (!path.startsWith('/')) return false;
  const parts = path.split('/').filter(Boolean);
  if (parts.some((x) => x === '..')) return false;

  for (const root of dnsConfigPathPrefixes(engine)) {
    const r = normalizePath(root);
    if (path === r) return true;
    if (path.startsWith(`${r}/`)) return true;
  }
  return false;
}

/** Valida e retorna caminho normalizado ou lança. */
export function assertDnsConfigPathAllowed(engine: DnsEngine, rawPath: string): string {
  const path = normalizePath(rawPath);
  if (!path.startsWith('/')) throw new Error('Caminho deve ser absoluto');
  const parts = path.split('/').filter(Boolean);
  if (parts.some((x) => x === '..')) throw new Error('Caminho inválido');
  if (!isPathUnderDnsConfigAllowlist(engine, path)) {
    throw new Error(
      'Acesso permitido apenas às pastas de configuração do motor DNS cadastrado (Unbound ou bind9).',
    );
  }
  return path;
}
