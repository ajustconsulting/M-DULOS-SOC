import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Folder,
  Loader2,
  Save,
  Search,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';
import {
  joinRemote,
  parentDir,
  safeParentDir,
  type BrowseEntry,
} from '../lib/remoteBrowse';

function findAllMatchStarts(haystack: string, needle: string, caseInsensitive: boolean): number[] {
  if (!needle) return [];
  const h = caseInsensitive ? haystack.toLowerCase() : haystack;
  const n = caseInsensitive ? needle.toLowerCase() : needle;
  const out: number[] = [];
  let i = 0;
  while (i <= h.length - n.length) {
    const j = h.indexOf(n, i);
    if (j < 0) break;
    out.push(j);
    i = j + 1;
  }
  return out;
}

function scrollTextareaToMatch(
  ta: HTMLTextAreaElement,
  start: number,
  len: number,
  opts?: { focusEditor?: boolean },
): void {
  if (opts?.focusEditor) ta.focus();
  try {
    ta.setSelectionRange(start, start + len);
  } catch {
    /* selection pode falhar se textarea não focável em alguns browsers */
  }
  const before = ta.value.slice(0, start);
  const line = before.split('\n').length - 1;
  const lh = parseFloat(getComputedStyle(ta).lineHeight || '18') || 18;
  const target = line * lh - ta.clientHeight / 2 + lh;
  ta.scrollTop = Math.max(0, target);
}

export function ServerFilesPage(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);
  const [profilePaths, setProfilePaths] = useState<{
    browseDefault: string;
    allowedRoots?: string[];
  } | null>(null);
  const [browsePath, setBrowsePath] = useState<string | null>(null);
  const [entries, setEntries] = useState<BrowseEntry[]>([]);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);

  const [openFile, setOpenFile] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState('');
  const [fileLoading, setFileLoading] = useState(false);
  const [fileDirty, setFileDirty] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findCaseSensitive, setFindCaseSensitive] = useState(false);
  const [findMatchIndex, setFindMatchIndex] = useState(0);

  const loadServer = useCallback(async () => {
    if (!serverId) return;
    const [s, paths] = await Promise.all([
      apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token }),
      apiFetch<{ browseDefault: string; allowedRoots?: string[] }>(
        `/api/servers/${serverId}/profile-paths`,
        { token },
      ),
    ]);
    setServer(s.server);
    setProfilePaths(paths);
    setBrowsePath(paths.browseDefault);
  }, [serverId, token]);

  useEffect(() => {
    void loadServer().catch(() => setServer(null));
  }, [loadServer]);

  const loadBrowse = useCallback(
    async (path: string) => {
      if (!serverId) return;
      setBrowseLoading(true);
      setBrowseError(null);
      try {
        const data = await apiFetch<{ path: string; entries: BrowseEntry[] }>(
          `/api/servers/${serverId}/browse?path=${encodeURIComponent(path)}`,
          { token },
        );
        setBrowsePath(data.path);
        setEntries(data.entries);
      } catch (e) {
        setBrowseError(e instanceof Error ? e.message : 'Erro ao listar');
        setEntries([]);
      } finally {
        setBrowseLoading(false);
      }
    },
    [serverId, token],
  );

  useEffect(() => {
    if (!browsePath || !serverId) return;
    void loadBrowse(browsePath);
  }, [browsePath, serverId, loadBrowse]);

  const loadFile = useCallback(
    async (path: string) => {
      if (!serverId) return;
      setFileLoading(true);
      setSaveMsg(null);
      try {
        const data = await apiFetch<{ path: string; content: string }>(
          `/api/servers/${serverId}/file?path=${encodeURIComponent(path)}`,
          { token },
        );
        setOpenFile(data.path);
        setFileContent(data.content);
        setFileDirty(false);
      } catch (e) {
        setSaveMsg(e instanceof Error ? e.message : 'Erro ao abrir arquivo');
      } finally {
        setFileLoading(false);
      }
    },
    [serverId, token],
  );

  const findMatches = useMemo(
    () => findAllMatchStarts(fileContent, findQuery.trim(), !findCaseSensitive),
    [fileContent, findQuery, findCaseSensitive],
  );

  useEffect(() => {
    setFindMatchIndex(0);
  }, [findQuery, findCaseSensitive, fileContent, openFile]);

  useEffect(() => {
    if (!findOpen || !findQuery.trim() || findMatches.length === 0) return;
    const ta = editorRef.current;
    if (!ta) return;
    const i = Math.min(findMatchIndex, findMatches.length - 1);
    const start = findMatches[i];
    scrollTextareaToMatch(ta, start, findQuery.trim().length, { focusEditor: false });
  }, [findOpen, findMatchIndex, findMatches, findQuery]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!(e.ctrlKey || e.metaKey) || e.key !== 'f') return;
      if (!openFile || fileLoading) return;
      e.preventDefault();
      setFindOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openFile, fileLoading]);

  function goFindNext(): void {
    if (findMatches.length === 0) return;
    setFindMatchIndex((i) => (i + 1) % findMatches.length);
  }

  function goFindPrev(): void {
    if (findMatches.length === 0) return;
    setFindMatchIndex((i) => (i - 1 + findMatches.length) % findMatches.length);
  }

  async function saveFile(): Promise<void> {
    if (!serverId || !openFile) return;
    setSaveMsg(null);
    try {
      await apiFetch(`/api/servers/${serverId}/file`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: openFile, content: fileContent }),
        token,
      });
      setFileDirty(false);
      setSaveMsg('Arquivo salvo no servidor.');
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : 'Erro ao salvar');
    }
  }

  if (!serverId) {
    return (
      <div className="text-sm text-white/45">
        Servidor inválido. <Link to="/servidores" className="text-accent hover:underline">Voltar</Link>
      </div>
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

  const allowedRoots = profilePaths?.allowedRoots ?? [];
  const canBrowseUp =
    browsePath != null &&
    (allowedRoots.length === 0 || safeParentDir(browsePath, allowedRoots) !== browsePath);

  return (
    <div className="space-y-5">
      <div>
        <Link
          to={`/servidores/${serverId}`}
          className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
        >
          ← Visão geral do servidor
        </Link>
        <h2 className="mt-2 text-xl font-semibold text-white">Editor de arquivos</h2>
        <p className="mt-1 text-sm text-white/45">
          {server.name} · listagem e edição nas pastas permitidas do motor{' '}
          <span className="text-white/70">{server.engine}</span>
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,280px)_1fr]">
        <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
          <p className="mb-2 text-[11px] leading-snug text-white/35">
            Navegação limitada às raízes de configuração DNS definidas para este servidor.
          </p>
          <div className="flex items-center gap-1 text-xs text-white/45">
            <button
              type="button"
              disabled={!browsePath || !canBrowseUp}
              onClick={() => {
                if (!browsePath) return;
                const next =
                  allowedRoots.length > 0
                    ? safeParentDir(browsePath, allowedRoots)
                    : parentDir(browsePath);
                if (next !== browsePath) void loadBrowse(next);
              }}
              className="rounded-lg px-2 py-1 hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              title={canBrowseUp ? 'Pasta acima (dentro da área permitida)' : 'Já no limite permitido'}
            >
              ↑
            </button>
            <span className="truncate font-mono text-[11px] text-white/55">{browsePath}</span>
          </div>
          <div className="mt-3 max-h-[min(520px,60vh)] space-y-0.5 overflow-y-auto">
            {browseLoading ? (
              <p className="flex items-center gap-2 py-6 text-sm text-white/45">
                <Loader2 className="h-4 w-4 animate-spin" />
                Listando…
              </p>
            ) : browseError ? (
              <p className="py-4 text-sm text-red-200">{browseError}</p>
            ) : (
              entries.map((e) => (
                <button
                  key={e.filename}
                  type="button"
                  onClick={() => {
                    if (!browsePath) return;
                    const full = joinRemote(browsePath, e.filename);
                    if (e.isDirectory) void loadBrowse(full);
                    else void loadFile(full);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-white/80 hover:bg-white/[0.06]"
                >
                  {e.isDirectory ? (
                    <Folder className="h-4 w-4 shrink-0 text-amber-200/80" strokeWidth={1.75} />
                  ) : (
                    <FileText className="h-4 w-4 shrink-0 text-accent/80" strokeWidth={1.75} />
                  )}
                  <span className="min-w-0 flex-1 truncate">{e.filename}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/25" strokeWidth={1.75} />
                </button>
              ))
            )}
          </div>
        </div>
        <div className="flex min-h-[min(420px,50vh)] flex-col rounded-2xl border border-white/[0.06] bg-surface-card shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs text-white/40">Arquivo remoto</p>
              <p className="truncate font-mono text-sm text-white/80">{openFile ?? '—'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!openFile || fileLoading}
                onClick={() => setFindOpen((v) => !v)}
                title="Procurar no arquivo (Ctrl+F)"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] px-3 py-2 text-sm font-medium text-white/75 hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Search className="h-4 w-4" strokeWidth={1.75} />
                Procurar
              </button>
              <button
                type="button"
                disabled={!openFile || fileLoading || !fileDirty}
                onClick={() => void saveFile()}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-3 py-2 text-sm font-semibold text-surface hover:bg-accent/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Save className="h-4 w-4" strokeWidth={1.75} />
                Salvar
              </button>
            </div>
          </div>
          {findOpen && openFile && !fileLoading ? (
            <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] bg-black/25 px-4 py-2">
              <Search className="h-3.5 w-3.5 shrink-0 text-white/40" strokeWidth={1.75} />
              <input
                type="search"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (e.shiftKey) goFindPrev();
                    else goFindNext();
                  }
                }}
                placeholder="Texto a localizar…"
                className="min-w-[160px] flex-1 rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 font-mono text-xs text-white outline-none placeholder:text-white/35 focus:border-accent/40"
                autoFocus
              />
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-white/50">
                <input
                  type="checkbox"
                  checked={findCaseSensitive}
                  onChange={(e) => setFindCaseSensitive(e.target.checked)}
                  className="rounded border-white/20"
                />
                Maiúsculas
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={findMatches.length === 0}
                  onClick={goFindPrev}
                  className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 hover:bg-white/[0.06] disabled:opacity-30"
                  title="Anterior (Shift+Enter)"
                >
                  <ChevronUp className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  disabled={findMatches.length === 0}
                  onClick={goFindNext}
                  className="rounded-lg border border-white/[0.08] p-1.5 text-white/60 hover:bg-white/[0.06] disabled:opacity-30"
                  title="Seguinte (Enter)"
                >
                  <ChevronDown className="h-4 w-4" strokeWidth={1.75} />
                </button>
              </div>
              <span className="text-[11px] text-white/45">
                {findQuery.trim()
                  ? findMatches.length > 0
                    ? `${Math.min(findMatchIndex + 1, findMatches.length)}/${findMatches.length}`
                    : '0 resultados'
                  : '—'}
              </span>
              <button
                type="button"
                onClick={() => setFindOpen(false)}
                className="ml-auto rounded p-1 text-white/45 hover:bg-white/[0.08] hover:text-white/80"
                title="Fechar"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
          ) : null}
          {fileLoading ? (
            <div className="flex flex-1 items-center justify-center text-sm text-white/45">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Carregando…
            </div>
          ) : (
            <textarea
              ref={editorRef}
              value={fileContent}
              onChange={(e) => {
                setFileContent(e.target.value);
                setFileDirty(true);
              }}
              disabled={!openFile}
              className="min-h-[360px] flex-1 resize-none bg-transparent px-4 py-3 font-mono text-xs leading-relaxed text-white/90 outline-none disabled:opacity-40"
              placeholder={openFile ? '' : 'Selecione um arquivo na árvore ao lado.'}
              spellCheck={false}
            />
          )}
          {saveMsg ? (
            <p className="border-t border-white/[0.06] px-4 py-2 text-xs text-white/55">{saveMsg}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
