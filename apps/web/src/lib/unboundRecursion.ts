/** Extrai chaves numéricas relevantes de `unbound-control stats`. */
export function parseUnboundStatsRows(text: string): Array<{ key: string; value: string }> {
  const rows: Array<{ key: string; value: string }> = [];
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[a-z0-9._-]+$/i.test(key)) continue;
    const value = line.slice(eq + 1).trim();
    rows.push({ key, value });
  }
  return rows;
}

const CACHE_POLICY_KEYS = [
  'msg-cache-size',
  'rrset-cache-size',
  'key-cache-size',
  'neg-cache-size',
  'cache-max-ttl',
  'cache-min-ttl',
  'infra-host-ttl',
  'target-fetch-policy',
  'prefetch',
  'prefetch-key',
  'harden-glue',
  'harden-dnssec-stripped',
  'use-caps-for-id',
  'qname-minimisation',
  'aggressive-nsec',
] as const;

export type UnboundCachePolicy = Record<(typeof CACHE_POLICY_KEYS)[number], string | null>;

export function parseUnboundCachePolicy(text: string): UnboundCachePolicy {
  const out = {} as UnboundCachePolicy;
  const norm = text.replace(/^\uFEFF/, '');
  for (const k of CACHE_POLICY_KEYS) {
    const esc = k.replace(/-/g, '\\-');
    const m = norm.match(new RegExp(`^${esc}:\\s*(.+)$`, 'im'));
    if (!m) {
      out[k] = null;
      continue;
    }
    out[k] = m[1].split('#')[0].trim() || null;
  }
  return out;
}
