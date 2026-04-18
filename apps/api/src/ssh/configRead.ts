import type { DnsEngine } from '../types/server.js';
import type { ServerRecord } from '../types/server.js';
import { assertDnsConfigPathAllowed } from './dnsConfigAllowlist.js';
import { sftpReadFileText, withSftp } from './client.js';

/** Padrão solicitado para visão guiada Unbound. */
export const UNBOUND_GUIDED_DEFAULT = '/etc/unbound/unbound.conf.d/root-auto-trust-anchor-file.conf';

/** Ficheiro padrão para política/cache na aba Recursão (editável por servidor). */
export const UNBOUND_DEFAULT_POLICY_FILE = UNBOUND_GUIDED_DEFAULT;

const UNBOUND_MAIN_FALLBACK = [
  '/etc/unbound/unbound.conf',
  '/usr/local/etc/unbound/unbound.conf',
  '/var/unbound/unbound.conf',
];
const BIND_MAIN = ['/etc/bind/named.conf', '/etc/named.conf', '/usr/local/etc/named.conf'];

const UNBOUND_BROWSE = ['/etc/unbound', '/usr/local/etc/unbound', '/var/unbound'];
const BIND_BROWSE = ['/etc/bind', '/var/named', '/etc/named'];

export type GuidedPreset = { path: string; label: string };

export function guidedFilePresets(engine: DnsEngine): GuidedPreset[] {
  if (engine === 'unbound') {
    return [
      {
        path: UNBOUND_GUIDED_DEFAULT,
        label: 'Trust anchor (padrão)',
      },
      { path: '/etc/unbound/unbound.conf', label: 'unbound.conf (principal)' },
      { path: '/usr/local/etc/unbound/unbound.conf', label: 'unbound.conf (usr/local)' },
      { path: '/var/unbound/unbound.conf', label: 'unbound.conf (/var/unbound)' },
    ];
  }
  return [
    { path: '/etc/bind/named.conf', label: 'named.conf (/etc/bind)' },
    { path: '/etc/named.conf', label: 'named.conf (/etc)' },
    { path: '/usr/local/etc/named.conf', label: 'named.conf (usr/local)' },
  ];
}

export function mainConfigCandidates(engine: DnsEngine): string[] {
  return engine === 'unbound' ? [UNBOUND_GUIDED_DEFAULT, ...UNBOUND_MAIN_FALLBACK] : [...BIND_MAIN];
}

/** Apenas ficheiros unbound.conf (sem trust anchor) para política de cache / recursão. */
export function unboundRecursionConfCandidates(): string[] {
  return [...UNBOUND_MAIN_FALLBACK];
}

export function browseCandidates(engine: DnsEngine): string[] {
  return engine === 'unbound' ? [...UNBOUND_BROWSE] : [...BIND_BROWSE];
}

export function defaultBrowsePath(engine: DnsEngine): string {
  return browseCandidates(engine)[0] ?? (engine === 'unbound' ? '/etc/unbound' : '/etc/bind');
}

/** Caminho sugerido no perfil (primeiro preset / principal). */
export function defaultMainConfig(engine: DnsEngine): string {
  return engine === 'unbound' ? UNBOUND_GUIDED_DEFAULT : (BIND_MAIN[0] ?? '');
}

export function stripBom(text: string): string {
  if (text.charCodeAt(0) === 0xfeff) return text.slice(1);
  return text;
}

/** Visão guiada: `explicitPath` opcional (já validado pelo caller). */
export async function readGuidedConfig(
  record: ServerRecord,
  maxBytes: number,
  explicitPath?: string,
): Promise<{ path: string; content: string; attemptedPaths: string[] }> {
  if (explicitPath) {
    const p = assertDnsConfigPathAllowed(record.engine, explicitPath);
    const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, p, maxBytes));
    return { path: p, content: stripBom(content), attemptedPaths: [p] };
  }

  const candidates =
    record.engine === 'unbound'
      ? [UNBOUND_GUIDED_DEFAULT, ...UNBOUND_MAIN_FALLBACK]
      : [...BIND_MAIN];

  const attemptedPaths: string[] = [];
  for (const p of candidates) {
    attemptedPaths.push(p);
    try {
      assertDnsConfigPathAllowed(record.engine, p);
      const content = await withSftp(record, (sftp) => sftpReadFileText(sftp, p, maxBytes));
      return { path: p, content: stripBom(content), attemptedPaths };
    } catch {
      /* próximo */
    }
  }
  throw new Error(
    `Não foi possível ler a configuração (${record.engine}). Tentados: ${attemptedPaths.join(', ')}`,
  );
}
