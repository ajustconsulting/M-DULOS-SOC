import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Download,
  GitCompare,
  Loader2,
  ServerCog,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';

type BackupItem = { id: string; createdAt: string; paths: string[] };

type CompareFileRow = {
  path: string;
  status: 'unchanged' | 'modified' | 'onlyA' | 'onlyB';
  linesA: number;
  linesB: number;
  hint?: string;
};

type SideBySideRow = {
  leftLineNum: number | null;
  rightLineNum: number | null;
  left: string | null;
  right: string | null;
};

type CompareFileDetail = {
  path: string;
  status: CompareFileRow['status'];
  rows: SideBySideRow[];
  truncated?: boolean;
};

const LIVE = 'live';

function fmtBackupDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-PT', {
      dateStyle: 'short',
      timeStyle: 'medium',
    });
  } catch {
    return iso;
  }
}

function filenameFromContentDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8) {
    try {
      return decodeURIComponent(utf8[1].trim().replace(/^"(.*)"$/, '$1'));
    } catch {
      /* */
    }
  }
  const q = /filename="([^"]+)"/i.exec(header);
  if (q) return q[1];
  const plain = /filename=([^;\s]+)/i.exec(header);
  if (plain) return plain[1].replace(/^"(.*)"$/, '$1');
  return fallback;
}

function statusLabel(s: CompareFileRow['status']): string {
  switch (s) {
    case 'unchanged':
      return 'Igual';
    case 'modified':
      return 'Alterado';
    case 'onlyA':
      return 'Só em A';
    case 'onlyB':
      return 'Só em B';
    default:
      return s;
  }
}

type DiffRowKind = 'equal' | 'delete' | 'insert' | 'change';

function classifyDiffRow(row: SideBySideRow): DiffRowKind {
  const { left, right } = row;
  if (left !== null && right !== null) return left === right ? 'equal' : 'change';
  if (left !== null && right === null) return 'delete';
  return 'insert';
}

/** Fundo de toda a metade da linha (gutter + texto), com cores bem visíveis tipo GitHub. */
function diffRowSideClass(kind: DiffRowKind, side: 'left' | 'right'): string {
  const base = 'flex min-h-[24px] transition-colors';
  switch (kind) {
    case 'equal':
      return `${base} border-b border-[#21262d] bg-[#0d1117]`;
    case 'delete':
      return side === 'left'
        ? `${base} border-b border-[#21262d] border-l-[3px] border-l-[#f85149] bg-[#5c1a1f]/55`
        : `${base} border-b border-[#21262d] bg-[#0d1117]/92`;
    case 'insert':
      return side === 'left'
        ? `${base} border-b border-[#21262d] bg-[#0d1117]/92`
        : `${base} border-b border-[#21262d] border-l-[3px] border-l-[#3fb950] bg-[#033a16]/55`;
    case 'change':
      return side === 'left'
        ? `${base} border-b border-[#21262d] border-l-[3px] border-l-[#f85149] bg-[#5c1a1f]/45`
        : `${base} border-b border-[#21262d] border-l-[3px] border-l-[#3fb950] bg-[#033a16]/45`;
  }
}

/** Números de linha: sem fundo opaco que “apague” o vermelho/verde da linha. */
function diffGutterClass(kind: DiffRowKind, side: 'left' | 'right'): string {
  const base =
    'w-11 shrink-0 select-none border-r px-1.5 py-0.5 text-right text-[11px] tabular-nums';
  switch (kind) {
    case 'equal':
      return `${base} border-[#30363d] bg-[#161b22] text-[#6e7681]`;
    case 'delete':
      return side === 'left'
        ? `${base} border-[#f85149]/35 bg-black/25 text-[#ff9b94]`
        : `${base} border-[#30363d] bg-black/20 text-[#5c6570]`;
    case 'insert':
      return side === 'left'
        ? `${base} border-[#30363d] bg-black/20 text-[#5c6570]`
        : `${base} border-[#3fb950]/35 bg-black/25 text-[#7ee787]`;
    case 'change':
      return side === 'left'
        ? `${base} border-[#f85149]/35 bg-black/25 text-[#ff9b94]`
        : `${base} border-[#3fb950]/35 bg-black/25 text-[#7ee787]`;
  }
}

function diffTextClass(kind: DiffRowKind, side: 'left' | 'right'): string {
  const base = 'min-w-0 flex-1 whitespace-pre-wrap break-all px-2 py-0.5';
  if (kind === 'equal') return `${base} text-[#e6edf3]`;
  if (kind === 'delete' && side === 'left') return `${base} text-[#ffebe9]`;
  if (kind === 'insert' && side === 'right') return `${base} text-[#e6ffec]`;
  if (kind === 'change') return side === 'left' ? `${base} text-[#ffebe9]` : `${base} text-[#e6ffec]`;
  return `${base} text-[#8b949e]`;
}

export function ConfigBackupsPage(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);

  const [backups, setBackups] = useState<BackupItem[]>([]);
  const [backupsLoading, setBackupsLoading] = useState(false);
  const [backupsErr, setBackupsErr] = useState<string | null>(null);
  const [backupCreateBusy, setBackupCreateBusy] = useState(false);
  const [restoreBusyId, setRestoreBusyId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [downloadBusyId, setDownloadBusyId] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [compareA, setCompareA] = useState<string>(LIVE);
  const [compareB, setCompareB] = useState<string>('');
  const [compareBusy, setCompareBusy] = useState(false);
  const [compareResult, setCompareResult] = useState<{
    labelA: string;
    labelB: string;
    files: CompareFileRow[];
    details: CompareFileDetail[];
  } | null>(null);
  const [compareFileTab, setCompareFileTab] = useState<string | null>(null);
  const diffRowRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const lastDiffPathRef = useRef<string | undefined>(undefined);
  const [hunkNavIndex, setHunkNavIndex] = useState(0);

  const loadServer = useCallback(async () => {
    if (!serverId) return;
    const r = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token });
    setServer(r.server);
  }, [serverId, token]);

  const loadBackups = useCallback(async () => {
    if (!serverId) return;
    setBackupsLoading(true);
    setBackupsErr(null);
    try {
      const r = await apiFetch<{ items: BackupItem[] }>(`/api/servers/${serverId}/config-backups`, {
        token,
      });
      setBackups(r.items);
      setCompareB((prev) => (prev === '' && r.items.length > 0 ? r.items[0].id : prev));
    } catch (e) {
      setBackups([]);
      setBackupsErr(e instanceof Error ? e.message : 'Falha ao listar backups');
    } finally {
      setBackupsLoading(false);
    }
  }, [serverId, token]);

  useEffect(() => {
    void loadServer().catch(() => setServer(null));
  }, [loadServer]);

  useEffect(() => {
    if (!server || (server.engine !== 'unbound' && server.engine !== 'bind9')) return;
    void loadBackups();
  }, [server, loadBackups]);

  async function createBackup(): Promise<void> {
    if (!serverId) return;
    setBackupCreateBusy(true);
    setBackupMsg(null);
    try {
      await apiFetch(`/api/servers/${serverId}/config-backups`, { method: 'POST', token });
      setBackupMsg('Backup criado com sucesso.');
      await loadBackups();
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Erro ao criar backup');
    } finally {
      setBackupCreateBusy(false);
    }
  }

  async function restoreBackup(id: string): Promise<void> {
    if (!serverId) return;
    if (
      !window.confirm(
        `Restaurar este backup irá sobrescrever os ficheiros no servidor e executar reload do ${server?.engine === 'bind9' ? 'bind9' : 'Unbound'}. Continuar?`,
      )
    ) {
      return;
    }
    setRestoreBusyId(id);
    setBackupMsg(null);
    try {
      const r = await apiFetch<{ reloadMessage?: string }>(
        `/api/servers/${serverId}/config-backups/${id}/restore`,
        { method: 'POST', token },
      );
      setBackupMsg(
        `Restauração concluída.${r.reloadMessage ? ` Reload: ${r.reloadMessage}` : ''}`,
      );
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Erro ao restaurar');
    } finally {
      setRestoreBusyId(null);
    }
  }

  async function downloadBackup(id: string, createdAt: string): Promise<void> {
    if (!serverId || !token) return;
    setDownloadBusyId(id);
    setBackupMsg(null);
    try {
      const res = await fetch(
        `/api/servers/${serverId}/config-backups/${encodeURIComponent(id)}/download`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (!res.ok) {
        const text = await res.text();
        let msg = `Erro HTTP ${res.status}`;
        try {
          const j = JSON.parse(text) as { error?: string };
          if (typeof j?.error === 'string') msg = j.error;
        } catch {
          /* */
        }
        throw new Error(msg);
      }
      const blob = await res.blob();
      const engine = server?.engine === 'bind9' ? 'bind9' : 'unbound';
      const fallback = `${engine}-backup-${createdAt.slice(0, 19).replace(/[:.]/g, '-')}-${id.slice(0, 8)}.tar`;
      const name = filenameFromContentDisposition(res.headers.get('Content-Disposition'), fallback);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      setBackupMsg('Backup transferido em .tar com os ficheiros de configuração.');
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Erro ao baixar backup');
    } finally {
      setDownloadBusyId(null);
    }
  }

  async function removeBackup(id: string): Promise<void> {
    if (!serverId) return;
    if (!window.confirm('Eliminar este backup da lista?')) return;
    setDeleteBusyId(id);
    setBackupMsg(null);
    try {
      await apiFetch(`/api/servers/${serverId}/config-backups/${id}`, { method: 'DELETE', token });
      setBackupMsg('Backup eliminado.');
      await loadBackups();
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Erro ao eliminar');
    } finally {
      setDeleteBusyId(null);
    }
  }

  async function runCompare(): Promise<void> {
    if (!serverId || !compareA || !compareB) return;
    if (compareA === compareB) {
      setBackupMsg('Escolha dois lados diferentes para comparar.');
      return;
    }
    setCompareBusy(true);
    setBackupMsg(null);
    setCompareResult(null);
    setCompareFileTab(null);
    try {
      const r = await apiFetch<{
        labelA: string;
        labelB: string;
        files: CompareFileRow[];
        details: CompareFileDetail[];
      }>(
        `/api/servers/${serverId}/config-backups/compare?a=${encodeURIComponent(compareA)}&b=${encodeURIComponent(compareB)}`,
        { token },
      );
      setCompareResult(r);
      const firstDiff = r.details.find((d) => d.status !== 'unchanged' && d.rows.length > 0);
      setCompareFileTab(firstDiff?.path ?? r.details[0]?.path ?? null);
    } catch (e) {
      setBackupMsg(e instanceof Error ? e.message : 'Erro na comparação');
    } finally {
      setCompareBusy(false);
    }
  }

  const backupOptions = backups.map((b) => (
    <option key={b.id} value={b.id}>
      {fmtBackupDate(b.createdAt)} · {b.paths.length} ficheiro(s)
    </option>
  ));

  const diffFiles =
    compareResult?.details.filter((d) => d.status !== 'unchanged' && d.rows.length > 0) ?? [];
  const activeDetail =
    compareResult?.details.find((d) => d.path === compareFileTab) ??
    diffFiles[0] ??
    compareResult?.details[0];

  const changeRowIndices = useMemo(() => {
    if (!activeDetail) return [];
    const idx: number[] = [];
    activeDetail.rows.forEach((row, i) => {
      if (classifyDiffRow(row) !== 'equal') idx.push(i);
    });
    return idx;
  }, [activeDetail]);

  useEffect(() => {
    if (changeRowIndices.length === 0) return;
    const path = activeDetail?.path;
    const pathChanged = lastDiffPathRef.current !== path;
    if (pathChanged) {
      lastDiffPathRef.current = path;
      diffRowRefs.current.clear();
      setHunkNavIndex(0);
    }
    const effectiveNav = pathChanged ? 0 : hunkNavIndex;
    const safe = Math.min(effectiveNav, changeRowIndices.length - 1);
    const rowIdx = changeRowIndices[safe];
    requestAnimationFrame(() => {
      diffRowRefs.current.get(rowIdx)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  }, [hunkNavIndex, changeRowIndices, activeDetail?.path]);

  if (!serverId) {
    return (
      <p className="text-sm text-white/45">
        Abra esta página a partir de um servidor na lista.
      </p>
    );
  }

  if (!server) {
    return (
      <div className="flex items-center gap-2 text-sm text-white/45">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando…
      </div>
    );
  }

  if (server.engine !== 'unbound' && server.engine !== 'bind9') {
    return (
      <div className="space-y-4">
        <Link
          to={`/servidores/${serverId}`}
          className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
        >
          ← Visão geral do servidor
        </Link>
        <p className="rounded-xl border border-white/[0.08] bg-surface-card px-4 py-3 text-sm text-white/60">
          Os backups de configuração aplicam-se a servidores com motor{' '}
          <span className="text-accent">Unbound</span> ou <span className="text-accent">bind9</span>. Este
          servidor usa{' '}
          <span className="font-mono text-white/80">{server.engine}</span>.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link
        to={`/servidores/${serverId}`}
        className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
      >
        ← Visão geral do servidor
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] text-violet-300">
            <Archive className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Backup de configurações</h2>
            <p className="text-sm text-white/45">
              {server.name} · cópias locais da configuração {server.engine === 'bind9' ? 'bind9' : 'Unbound'}
            </p>
          </div>
        </div>
        <Link
          to={server.engine === 'bind9' ? `/servidores/${serverId}/zonas` : `/servidores/${serverId}/gerenciar`}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] px-3 py-2 text-xs font-medium text-white/70 hover:bg-white/[0.05]"
        >
          <ServerCog className="h-3.5 w-3.5" strokeWidth={1.75} />
          {server.engine === 'bind9' ? 'Zonas bind9' : 'Gerenciar servidor'}
        </Link>
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Archive className="h-4 w-4 text-violet-300" strokeWidth={1.75} />
            <p className="text-sm font-semibold text-white">Backups guardados</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={backupCreateBusy}
              onClick={() => void createBackup()}
              className="rounded-lg bg-accent px-3 py-1.5 text-[11px] font-semibold text-surface disabled:opacity-40"
            >
              {backupCreateBusy ? '…' : 'Novo backup'}
            </button>
            <button
              type="button"
              disabled={backupsLoading}
              onClick={() => void loadBackups()}
              className="rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-[11px] text-white/65 hover:bg-white/[0.05]"
            >
              Atualizar lista
            </button>
          </div>
        </div>
        <p className="mt-1 text-[11px] text-white/40">
          Cópias dos ficheiros de configuração {server.engine === 'bind9' ? 'bind9' : 'Unbound'} nesta
          aplicação. «Baixar» exporta os ficheiros do backup em pacote{' '}
          <code className="text-white/60">.tar</code>. Restaurar sobrescreve no servidor e faz reload do
          serviço DNS.
        </p>
        {backupsErr ? <p className="mt-2 text-sm text-amber-200">{backupsErr}</p> : null}
        {backupMsg ? <p className="mt-2 text-xs text-white/60">{backupMsg}</p> : null}

        {backupsLoading ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/45">
            <Loader2 className="h-4 w-4 animate-spin" />
            A carregar backups…
          </p>
        ) : backups.length === 0 ? (
          <p className="mt-3 text-[11px] text-white/40">Nenhum backup ainda. Use «Novo backup».</p>
        ) : (
          <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto rounded-lg border border-white/[0.06] bg-black/20 p-2">
            {backups.map((b) => (
              <li
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/[0.05] bg-black/30 px-2 py-2 text-[11px]"
              >
                <div className="min-w-0">
                  <p className="font-medium text-white/90">{fmtBackupDate(b.createdAt)}</p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-white/45" title={b.paths.join(', ')}>
                    {b.paths.length} ficheiro(s)
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1">
                  <button
                    type="button"
                    disabled={
                      restoreBusyId !== null || deleteBusyId !== null || downloadBusyId !== null
                    }
                    onClick={() => void downloadBackup(b.id, b.createdAt)}
                    className="inline-flex items-center gap-1 rounded border border-white/[0.12] px-2 py-1 text-[10px] text-purple-200/95 hover:bg-purple-500/10 disabled:opacity-40"
                    title="Descarregar ficheiros do backup em pacote .tar"
                  >
                    {downloadBusyId === b.id ? (
                      <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2} />
                    ) : (
                      <Download className="h-3 w-3" strokeWidth={2} />
                    )}
                    Baixar
                  </button>
                  <button
                    type="button"
                    disabled={
                      restoreBusyId !== null || deleteBusyId !== null || downloadBusyId !== null
                    }
                    onClick={() => void restoreBackup(b.id)}
                    className="rounded border border-white/[0.1] px-2 py-1 text-[10px] text-accent hover:bg-white/[0.06] disabled:opacity-40"
                  >
                    {restoreBusyId === b.id ? '…' : 'Restaurar'}
                  </button>
                  <button
                    type="button"
                    disabled={
                      restoreBusyId !== null || deleteBusyId !== null || downloadBusyId !== null
                    }
                    onClick={() => void removeBackup(b.id)}
                    className="rounded border border-red-500/25 px-2 py-1 text-[10px] text-red-300/90 hover:bg-red-500/10 disabled:opacity-40"
                  >
                    {deleteBusyId === b.id ? '…' : 'Eliminar'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 rounded-xl border border-white/[0.08] bg-black/25 p-3">
          <div className="flex items-center gap-2">
            <GitCompare className="h-3.5 w-3.5 text-purple-300" strokeWidth={1.75} />
            <p className="text-[11px] font-semibold text-white/80">Comparar configurações</p>
          </div>
          <p className="mt-1 text-[10px] text-white/40">
            Compare dois backups ou um backup com o estado atual no servidor. As linhas são alinhadas lado
            a lado.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="min-w-[140px] flex-1 text-[10px] text-white/45">
              Lado A
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 text-[11px] text-white outline-none"
              >
                <option value={LIVE}>Servidor (atual)</option>
                {backupOptions}
              </select>
            </label>
            <label className="min-w-[140px] flex-1 text-[10px] text-white/45">
              Lado B
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 text-[11px] text-white outline-none"
              >
                <option value="">— escolher —</option>
                <option value={LIVE}>Servidor (atual)</option>
                {backupOptions}
              </select>
            </label>
            <button
              type="button"
              disabled={compareBusy || !compareB}
              onClick={() => void runCompare()}
              className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-3 py-2 text-[11px] font-medium text-purple-100 hover:bg-purple-500/15 disabled:opacity-40"
            >
              {compareBusy ? '…' : 'Comparar'}
            </button>
          </div>

          {compareResult ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[10px] text-white/50">
                <span className="font-medium text-white/70">{compareResult.labelA}</span>
                <span>vs</span>
                <span className="font-medium text-white/70">{compareResult.labelB}</span>
              </div>

              <div className="max-h-36 overflow-auto rounded-lg border border-[#30363d] bg-[#0d1117]/60">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 z-[1] border-b border-[#30363d] bg-[#161b22] text-[#8b949e]">
                    <tr>
                      <th className="px-3 py-2 font-medium">Ficheiro</th>
                      <th className="px-3 py-2 font-medium">Estado</th>
                      <th className="px-3 py-2 font-medium tabular-nums">Linhas A/B</th>
                    </tr>
                  </thead>
                  <tbody className="text-[#c9d1d9]">
                    {compareResult.files.map((row) => (
                      <tr key={row.path} className="border-t border-[#21262d] hover:bg-white/[0.03]">
                        <td className="max-w-[220px] truncate px-3 py-1.5 font-mono text-[10px]" title={row.path}>
                          {row.path}
                        </td>
                        <td className="px-3 py-1.5">{statusLabel(row.status)}</td>
                        <td className="px-3 py-1.5 font-mono tabular-nums text-[#8b949e]">
                          {row.linesA} / {row.linesB}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {diffFiles.length > 0 && activeDetail ? (
                <div className="space-y-3">
                  <p className="text-[11px] font-medium text-white/55">Diff linha a linha</p>
                  <div className="flex max-h-10 flex-wrap gap-1.5 overflow-x-auto pb-0.5">
                    {diffFiles.map((d) => (
                      <button
                        key={d.path}
                        type="button"
                        onClick={() => setCompareFileTab(d.path)}
                        className={[
                          'max-w-[240px] truncate rounded-md border px-2.5 py-1 text-[11px] font-mono transition-colors',
                          compareFileTab === d.path
                            ? 'border-[#388bfd] bg-[#388bfd]/15 text-[#58a6ff]'
                            : 'border-[#30363d] bg-[#161b22]/80 text-[#8b949e] hover:border-[#484f58] hover:text-[#c9d1d9]',
                        ].join(' ')}
                        title={d.path}
                      >
                        {d.path.split('/').pop() ?? d.path}
                      </button>
                    ))}
                  </div>

                  <div className="overflow-hidden rounded-lg ring-1 ring-[#30363d]">
                    <div className="flex flex-wrap items-center gap-2 border-b border-[#30363d] bg-[#161b22] px-3 py-2">
                      <span className="text-[11px] text-[#8b949e]">Alterações</span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={changeRowIndices.length === 0}
                          onClick={() =>
                            setHunkNavIndex((i) =>
                              changeRowIndices.length === 0
                                ? 0
                                : (i - 1 + changeRowIndices.length) % changeRowIndices.length,
                            )
                          }
                          className="rounded-md border border-[#30363d] p-1 text-[#c9d1d9] hover:bg-[#21262d] disabled:cursor-not-allowed disabled:opacity-35"
                          title="Linha anterior destacada (remoção vermelho, adição verde)"
                        >
                          <ChevronUp className="h-4 w-4" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          disabled={changeRowIndices.length === 0}
                          onClick={() =>
                            setHunkNavIndex((i) =>
                              changeRowIndices.length === 0 ? 0 : (i + 1) % changeRowIndices.length,
                            )
                          }
                          className="rounded-md border border-[#30363d] p-1 text-[#c9d1d9] hover:bg-[#21262d] disabled:cursor-not-allowed disabled:opacity-35"
                          title="Próxima linha destacada"
                        >
                          <ChevronDown className="h-4 w-4" strokeWidth={2} />
                        </button>
                      </div>
                      <span className="text-[11px] tabular-nums text-[#8b949e]">
                        {changeRowIndices.length > 0
                          ? `${Math.min(hunkNavIndex + 1, changeRowIndices.length)}/${changeRowIndices.length}`
                          : '0'}
                      </span>
                      <div className="ml-auto flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="inline-flex items-center gap-1 rounded border border-[#f85149]/35 bg-[#f85149]/12 px-2 py-0.5 text-[#ff7b72]">
                          <span className="h-2 w-2 rounded-sm bg-[#f85149]" aria-hidden />
                          Removido / lado A
                        </span>
                        <span className="inline-flex items-center gap-1 rounded border border-[#3fb950]/35 bg-[#3fb950]/12 px-2 py-0.5 text-[#56d364]">
                          <span className="h-2 w-2 rounded-sm bg-[#3fb950]" aria-hidden />
                          Adicionado / lado B
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 border-b border-[#30363d] bg-[#161b22] text-center text-[11px] font-medium text-[#8b949e]">
                      <div className="border-r border-[#30363d] px-2 py-2">{compareResult.labelA}</div>
                      <div className="px-2 py-2">{compareResult.labelB}</div>
                    </div>
                    {activeDetail.truncated ? (
                      <p className="border-b border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-100/95">
                        Vista truncada (primeiras {activeDetail.rows.length} linhas). Ficheiro muito grande.
                      </p>
                    ) : null}
                    <div className="max-h-[min(520px,60vh)] overflow-auto bg-[#010409] font-mono text-[12px] leading-[1.5]">
                      {activeDetail.rows.map((row, idx) => {
                        const kind = classifyDiffRow(row);
                        const isNavTarget =
                          changeRowIndices.length > 0 &&
                          changeRowIndices[Math.min(hunkNavIndex, changeRowIndices.length - 1)] === idx;
                        return (
                          <div
                            key={`${activeDetail.path}-${idx}`}
                            ref={(el) => {
                              if (el) diffRowRefs.current.set(idx, el);
                              else diffRowRefs.current.delete(idx);
                            }}
                            className={[
                              'grid grid-cols-2 divide-x divide-[#30363d]',
                              isNavTarget
                                ? 'relative z-[1] shadow-[inset_0_0_0_2px_rgba(88,166,255,0.85)]'
                                : '',
                            ].join(' ')}
                          >
                            <div className={diffRowSideClass(kind, 'left')}>
                              <span className={diffGutterClass(kind, 'left')}>{row.leftLineNum ?? ''}</span>
                              <pre className={diffTextClass(kind, 'left')}>{row.left ?? ''}</pre>
                            </div>
                            <div className={diffRowSideClass(kind, 'right')}>
                              <span className={diffGutterClass(kind, 'right')}>{row.rightLineNum ?? ''}</span>
                              <pre className={diffTextClass(kind, 'right')}>{row.right ?? ''}</pre>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <p className="text-[10px] text-[#6e7681]" title={activeDetail.path}>
                    <span className="font-mono text-[#8b949e]">{activeDetail.path}</span>
                  </p>
                </div>
              ) : compareResult ? (
                <p className="text-[11px] text-white/45">Nenhuma diferença de conteúdo entre os lados.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
