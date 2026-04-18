import type { ConfigBackupFile } from '../storage/configBackupsStore.js';

const MAX_SIDE_BY_SIDE_ROWS_PER_FILE = 4000;

export type SideBySideRow = {
  leftLineNum: number | null;
  rightLineNum: number | null;
  left: string | null;
  right: string | null;
};

/** Alinha linhas com LCS para visualização lado a lado. */
export function computeSideBySideLineDiff(leftText: string, rightText: string): SideBySideRow[] {
  const a = leftText.replace(/\r\n/g, '\n').split('\n');
  const b = rightText.replace(/\r\n/g, '\n').split('\n');
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  const raw: SideBySideRow[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      raw.push({ leftLineNum: null, rightLineNum: null, left: a[i - 1], right: b[j - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      raw.push({ leftLineNum: null, rightLineNum: null, left: null, right: b[j - 1] });
      j--;
    } else if (i > 0) {
      raw.push({ leftLineNum: null, rightLineNum: null, left: a[i - 1], right: null });
      i--;
    } else {
      break;
    }
  }
  raw.reverse();
  let lnL = 0;
  let lnR = 0;
  return raw.map((row) => ({
    leftLineNum: row.left !== null ? ++lnL : null,
    rightLineNum: row.right !== null ? ++lnR : null,
    left: row.left,
    right: row.right,
  }));
}

export type FileDiffRow = {
  path: string;
  status: 'unchanged' | 'modified' | 'onlyA' | 'onlyB';
  linesA: number;
  linesB: number;
  /** Primeiras linhas onde difere (se modified). */
  hint?: string;
};

function lineCount(s: string): number {
  if (!s) return 0;
  return s.split(/\r?\n/).length;
}

function diffHint(a: string, b: string): string {
  const la = a.split(/\r?\n/);
  const lb = b.split(/\r?\n/);
  const max = Math.min(la.length, lb.length);
  for (let i = 0; i < max; i++) {
    if (la[i] !== lb[i]) {
      const pa = la[i]?.slice(0, 120) ?? '';
      const pb = lb[i]?.slice(0, 120) ?? '';
      return `Linha ${i + 1}: «${pa}» ≠ «${pb}»`;
    }
  }
  if (la.length !== lb.length) {
    return `Diferente número de linhas (${la.length} vs ${lb.length})`;
  }
  return 'Conteúdo diferente';
}

export function compareConfigFileSets(a: ConfigBackupFile[], b: ConfigBackupFile[]): FileDiffRow[] {
  const mapA = new Map(a.map((f) => [f.path, f.content]));
  const mapB = new Map(b.map((f) => [f.path, f.content]));
  const paths = [...new Set([...mapA.keys(), ...mapB.keys()])].sort((x, y) => x.localeCompare(y));
  const out: FileDiffRow[] = [];
  for (const p of paths) {
    const ca = mapA.get(p);
    const cb = mapB.get(p);
    if (ca === undefined) {
      out.push({ path: p, status: 'onlyB', linesA: 0, linesB: lineCount(cb ?? '') });
    } else if (cb === undefined) {
      out.push({ path: p, status: 'onlyA', linesA: lineCount(ca), linesB: 0 });
    } else if (ca === cb) {
      out.push({ path: p, status: 'unchanged', linesA: lineCount(ca), linesB: lineCount(cb) });
    } else {
      out.push({
        path: p,
        status: 'modified',
        linesA: lineCount(ca),
        linesB: lineCount(cb),
        hint: diffHint(ca, cb),
      });
    }
  }
  return out;
}

export type CompareFileDetail = {
  path: string;
  status: FileDiffRow['status'];
  rows: SideBySideRow[];
  truncated?: boolean;
};

export function buildCompareDetails(
  filesA: ConfigBackupFile[],
  filesB: ConfigBackupFile[],
): { summary: FileDiffRow[]; details: CompareFileDetail[] } {
  const summary = compareConfigFileSets(filesA, filesB);
  const mapA = new Map(filesA.map((f) => [f.path, f.content]));
  const mapB = new Map(filesB.map((f) => [f.path, f.content]));
  const details: CompareFileDetail[] = [];

  for (const row of summary) {
    const ca = mapA.get(row.path) ?? '';
    const cb = mapB.get(row.path) ?? '';
    let rows: SideBySideRow[];
    let truncated = false;

    if (row.status === 'unchanged') {
      rows = [];
    } else if (row.status === 'onlyA') {
      let ln = 0;
      const linesA = ca.replace(/\r\n/g, '\n').split('\n');
      rows = linesA.map((line) => ({
        leftLineNum: ++ln,
        rightLineNum: null,
        left: line,
        right: null,
      }));
    } else if (row.status === 'onlyB') {
      let rn = 0;
      const linesB = cb.replace(/\r\n/g, '\n').split('\n');
      rows = linesB.map((line) => ({
        leftLineNum: null,
        rightLineNum: ++rn,
        left: null,
        right: line,
      }));
    } else {
      rows = computeSideBySideLineDiff(ca, cb);
    }

    if (rows.length > MAX_SIDE_BY_SIDE_ROWS_PER_FILE) {
      rows = rows.slice(0, MAX_SIDE_BY_SIDE_ROWS_PER_FILE);
      truncated = true;
    }

    details.push({ path: row.path, status: row.status, rows, truncated });
  }

  return { summary, details };
}
