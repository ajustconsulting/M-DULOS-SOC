/** Extração heurística (sem parser completo) para painel guiado. */

function stripComments(line: string): string {
  const hash = line.indexOf('#');
  if (hash >= 0) return line.slice(0, hash);
  return line;
}

export type UnboundHints = {
  interfaces: string[];
  ports: string[];
  accessControl: string[];
  verbosity: string | null;
  numThreads: string | null;
  includes: string[];
};

/** Domínios com local-zone static no trecho (ex.: arquivo em exibição). */
export function parseUnboundBlockedZones(text: string): string[] {
  const zones = new Set<string>();
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = stripComments(raw).trim();
    const m = line.match(/^local-zone:\s*"([^"]+)"\s+static\s*$/i);
    if (m) {
      const d = m[1].replace(/\.$/, '').toLowerCase();
      if (d) zones.add(d);
    }
  }
  return [...zones].sort();
}

/** Verifica se o texto parece incluir o arquivo de bloqueios (heurística sobre include:). */
export function unboundConfigReferencesBlockFile(configText: string, blockPath: string): boolean {
  const base = blockPath.split('/').pop() ?? blockPath;
  const hints = parseUnboundHints(configText);
  return hints.includes.some(
    (inc) =>
      inc === blockPath ||
      inc.endsWith(`/${base}`) ||
      inc === base ||
      (base.length > 0 && inc.includes(base)),
  );
}

export function parseUnboundHints(text: string): UnboundHints {
  const interfaces: string[] = [];
  const ports: string[] = [];
  const accessControl: string[] = [];
  const includes: string[] = [];
  let verbosity: string | null = null;
  let numThreads: string | null = null;

  const norm = text.replace(/^\uFEFF/, '');

  for (const raw of norm.split(/\r?\n/)) {
    const line = stripComments(raw).trim();
    if (!line) continue;

    let m = line.match(/^interface:\s*(.+)$/i);
    if (m) {
      interfaces.push(m[1].trim());
      continue;
    }
    m = line.match(/^port:\s*(\d+)/i);
    if (m) {
      ports.push(m[1]);
      continue;
    }
    m = line.match(/^access-control:\s*(.+)$/i);
    if (m) {
      accessControl.push(m[1].trim());
      continue;
    }
    m = line.match(/^verbosity:\s*(\d+)/i);
    if (m) {
      verbosity = m[1];
      continue;
    }
    m = line.match(/^num-threads:\s*(\d+)/i);
    if (m) {
      numThreads = m[1];
      continue;
    }
    m = line.match(/^include:\s*["']?([^"'\s]+)["']?/i);
    if (m) {
      includes.push(m[1].trim());
      continue;
    }
  }

  return { interfaces, ports, accessControl, verbosity, numThreads, includes };
}

export type BindHints = {
  listenOn: string[];
  allowQuery: string[];
  allowRecursion: string[];
  directories: string[];
  includes: string[];
};

export function parseBindHints(text: string): BindHints {
  const listenOn: string[] = [];
  const allowQuery: string[] = [];
  const allowRecursion: string[] = [];
  const directories: string[] = [];
  const includes: string[] = [];
  const seen = new Set<string>();

  const norm = text.replace(/^\uFEFF/, '');

  for (const raw of norm.split(/\r?\n/)) {
    const line = raw.split(/\/\//)[0]?.split('#')[0]?.trim() ?? '';
    if (!line) continue;
    if (/^listen-on\s+/i.test(line)) {
      const compact = line.replace(/\s+/g, ' ');
      if (!seen.has(compact)) {
        seen.add(compact);
        listenOn.push(compact);
      }
    }
    if (/^allow-query\s+/i.test(line)) {
      const compact = line.replace(/\s+/g, ' ');
      if (!seen.has(`q:${compact}`)) {
        seen.add(`q:${compact}`);
        allowQuery.push(compact);
      }
    }
    if (/^allow-recursion\s+/i.test(line)) {
      const compact = line.replace(/\s+/g, ' ');
      if (!seen.has(`r:${compact}`)) {
        seen.add(`r:${compact}`);
        allowRecursion.push(compact);
      }
    }
    const dm = line.match(/^directory\s+"([^"]+)"\s*;/i);
    if (dm) directories.push(dm[1]);
    const inc = line.match(/^include\s+"([^"]+)"\s*;/i);
    if (inc) includes.push(inc[1]);
  }

  const multilineListen = norm.match(/listen-on\s+[^{;]*\{[^}]*\}\s*;/gi);
  if (multilineListen) {
    for (const block of multilineListen) {
      const compact = block.replace(/\s+/g, ' ');
      if (!seen.has(compact)) {
        seen.add(compact);
        listenOn.push(compact);
      }
    }
  }

  return { listenOn, allowQuery, allowRecursion, directories, includes };
}
