import { UNBOUND_DEFAULT_POLICY_FILE } from '../ssh/configRead.js';
import type { ServerRecord } from '../types/server.js';

/** Ficheiro onde gravamos bloqueios: o mesmo da política/cache (trust anchor .conf por defeito). */
export function unboundBlockStoragePath(record: ServerRecord): string {
  return record.unboundPolicyConfigPath?.trim() || UNBOUND_DEFAULT_POLICY_FILE;
}

export function normalizeBlockDomain(input: string): string {
  let s = input.trim().toLowerCase();
  s = s.replace(/^https?:\/\//i, '');
  const slash = s.indexOf('/');
  if (slash >= 0) s = s.slice(0, slash);
  s = s.replace(/^www\./, '');
  if (!s) throw new Error('Domínio vazio');
  if (!/^[a-z0-9.-]+$/.test(s)) throw new Error('Use apenas letras, números, pontos e hífens');
  if (!s.includes('.')) throw new Error('Informe um domínio completo (ex.: exemplo.com)');
  if (s.startsWith('.') || s.endsWith('.') || s.includes('..')) throw new Error('Domínio inválido');
  return s.endsWith('.') ? s : `${s}.`;
}

/** Indentação por defeito se o ficheiro ainda não tiver local-zone. */
const DEFAULT_BLOCK_INDENT = '    ';

/** Usa o mesmo número de espaços que a maioria das linhas `local-zone:` existentes. */
export function detectLocalZoneLineIndent(text: string): string {
  const counts = new Map<string, number>();
  for (const raw of text.replace(/^\uFEFF/u, '').split(/\r?\n/)) {
    const m = raw.match(/^(\s*)local-zone:\s*"/i);
    if (m) {
      const ind = m[1];
      counts.set(ind, (counts.get(ind) ?? 0) + 1);
    }
  }
  let best = DEFAULT_BLOCK_INDENT;
  let max = 0;
  for (const [ind, c] of counts) {
    if (c > max || (c === max && ind.length < best.length)) {
      max = c;
      best = ind;
    }
  }
  return best.length > 0 ? best : DEFAULT_BLOCK_INDENT;
}

export function formatBlockLines(fqdnDot: string, indent: string = DEFAULT_BLOCK_INDENT): string {
  const z = fqdnDot.endsWith('.') ? fqdnDot : `${fqdnDot}.`;
  const inner = z.endsWith('.') ? z.slice(0, -1) : z;
  return [
    `${indent}local-zone: "${z}" static`,
    `${indent}local-data: "${inner}. IN A 0.0.0.0"`,
  ].join('\n');
}

/** Domínios (sem ponto final) já bloqueados por local-zone static. */
export function listBlockedDomainsFromUnboundConfig(text: string): string[] {
  const zones = new Set<string>();
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const hash = raw.indexOf('#');
    const line = (hash >= 0 ? raw.slice(0, hash) : raw).trim();
    const m = line.match(/^local-zone:\s*"([^"]+)"\s+static\s*$/i);
    if (m) {
      const d = m[1].replace(/\.$/, '').toLowerCase();
      if (d) zones.add(d);
    }
  }
  return [...zones].sort();
}

export function blockAlreadyPresent(text: string, fqdnDot: string): boolean {
  const want = fqdnDot.replace(/\.$/, '').toLowerCase();
  const existing = listBlockedDomainsFromUnboundConfig(text);
  return existing.some((d) => d === want);
}

/** Uma linha não vazia por domínio; comentários (#) ignorados. */
export function domainsFromTextFile(raw: string): { domains: string[]; invalidLines: number } {
  const seen = new Set<string>();
  const domains: string[] = [];
  let invalidLines = 0;
  for (const rawLine of raw.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;
    try {
      const fq = normalizeBlockDomain(line);
      const k = fq.replace(/\.$/, '').toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      domains.push(fq);
    } catch {
      invalidLines++;
    }
  }
  return { domains, invalidLines };
}

/** Remove par local-zone/local-data para o domínio. */
export function removeBlockedDomainFromContent(
  text: string,
  domainInput: string,
): { content: string; removed: boolean } {
  let fq: string;
  try {
    fq = normalizeBlockDomain(domainInput);
  } catch {
    throw new Error('Domínio inválido');
  }
  const z = fq.replace(/\.$/, '').toLowerCase();
  const lines = text.split(/\r?\n/);
  const out: string[] = [];
  let removed = false;
  for (const raw of lines) {
    const t = raw.split('#')[0].trim();
    if (t) {
      const lz = t.match(/^local-zone:\s*"([^"]+)"\s+static\s*$/i);
      if (lz && lz[1].replace(/\.$/, '').toLowerCase() === z) {
        removed = true;
        continue;
      }
      const ld = t.match(/^local-data:\s*"([^"]+)"\s*$/i);
      if (ld) {
        const inner = ld[1].trim();
        const first = inner.split(/\s+/)[0]?.replace(/\.$/, '').toLowerCase() ?? '';
        if (first === z) {
          removed = true;
          continue;
        }
      }
    }
    out.push(raw);
  }
  return { content: out.join('\n'), removed };
}

/**
 * Cláusulas de topo no unbound.conf (irmãs de server:). O que vier depois do bloco server:
 * com indentação de 4 espaços no fim do ficheiro seria interpretado como filho do último
 * forward-zone — daí o erro de sintaxe ao anexar local-zone ao EOF.
 */
const TOP_LEVEL_AFTER_SERVER_BODY =
  /^(remote-control|forward-zone|stub-zone|auth-zone|cachedb|python|view|dnstap|ipset|ede):/i;

function fileHasServerBlock(lines: string[]): boolean {
  return lines.some((l) => {
    const t = l.trimEnd();
    return t.length > 0 && !/^\s/.test(l) && /^server:/i.test(t);
  });
}

function findInsertBeforeTopLevelClause(lines: string[]): number {
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trimEnd();
    if (!t || t.startsWith('#')) continue;
    if (!/^\s/.test(lines[i]) && TOP_LEVEL_AFTER_SERVER_BODY.test(t)) {
      return i;
    }
  }
  return -1;
}

export function appendBlocksToContent(
  prev: string,
  fqdns: string[],
): { content: string; added: number; skipped: number } {
  const text = prev.replace(/^\uFEFF/u, '');
  const existing = new Set(listBlockedDomainsFromUnboundConfig(text));
  const toAdd: string[] = [];
  let skipped = 0;
  for (const fq of fqdns) {
    const key = fq.replace(/\.$/, '').toLowerCase();
    if (existing.has(key)) {
      skipped++;
      continue;
    }
    existing.add(key);
    toAdd.push(fq);
  }
  if (toAdd.length === 0) {
    return { content: prev, added: 0, skipped };
  }
  const indent = detectLocalZoneLineIndent(text);
  const toWrite = toAdd.map((fq) => formatBlockLines(fq, indent));
  const chunk = `${toWrite.join('\n\n')}\n`;
  const trimmed = text.replace(/\s+$/u, '');
  const lines = trimmed.length === 0 ? [] : trimmed.split(/\r?\n/);

  const hasServer = fileHasServerBlock(lines);
  const splitIdx = findInsertBeforeTopLevelClause(lines);
  if (hasServer && splitIdx >= 0) {
    const before = lines.slice(0, splitIdx).join('\n').replace(/\s+$/, '');
    const after = lines.slice(splitIdx).join('\n');
    const next = after.length > 0 ? `${before}\n\n${chunk}${after}` : `${before}\n\n${chunk}`;
    return { content: next, added: toWrite.length, skipped };
  }

  const next = trimmed.length === 0 ? chunk : `${trimmed}\n\n${chunk}`;
  return { content: next, added: toWrite.length, skipped };
}
