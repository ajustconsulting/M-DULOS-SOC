import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ban,
  ChevronRight,
  Database,
  FileUp,
  Globe2,
  Loader2,
  RefreshCw,
  RotateCcw,
  ServerCog,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';
import { parseUnboundStatsRows } from '../lib/unboundRecursion';

type DnsProbe = {
  host: string;
  answerPreview: string;
  ok: boolean;
  latencyMs: number | null;
  hopCount: number | null;
  traceSummary: string | null;
  traceFull?: string | null;
};

type ProfilePaths = {
  unboundBlocklistPath?: string;
  unboundDefaultPolicyFile?: string;
  dnsProbeBaseHosts?: string[];
};

export function RecursionPage(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);
  const [paths, setPaths] = useState<ProfilePaths | null>(null);
  const [statsText, setStatsText] = useState<string | null>(null);
  const [statsErr, setStatsErr] = useState<string | null>(null);
  const [traceModal, setTraceModal] = useState<{ title: string; text: string } | null>(null);

  const [blockedDomains, setBlockedDomains] = useState<string[]>([]);
  const [blocklistPath, setBlocklistPath] = useState<string | null>(null);
  const [blocklistLoading, setBlocklistLoading] = useState(false);
  const [blocklistErr, setBlocklistErr] = useState<string | null>(null);
  const [blockDomInput, setBlockDomInput] = useState('');
  const [blockDomBusy, setBlockDomBusy] = useState(false);
  const [blockBatchBusy, setBlockBatchBusy] = useState(false);
  const [unblockBusy, setUnblockBusy] = useState<string | null>(null);
  const [blockFeedback, setBlockFeedback] = useState<string | null>(null);
  const batchFileRef = useRef<HTMLInputElement>(null);

  const [probes, setProbes] = useState<DnsProbe[] | null>(null);
  const [probesErr, setProbesErr] = useState<string | null>(null);
  const [probesLoading, setProbesLoading] = useState(false);
  const [extraProbeInput, setExtraProbeInput] = useState('');
  const [probeHostsBusy, setProbeHostsBusy] = useState(false);

  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const loadServer = useCallback(async () => {
    if (!serverId) return;
    const r = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token });
    setServer(r.server);
  }, [serverId, token]);

  const loadPaths = useCallback(async () => {
    if (!serverId) return;
    try {
      const p = await apiFetch<ProfilePaths>(`/api/servers/${serverId}/profile-paths`, { token });
      setPaths(p);
    } catch {
      setPaths(null);
    }
  }, [serverId, token]);

  const loadStats = useCallback(async () => {
    if (!serverId) return;
    setStatsErr(null);
    try {
      const r = await apiFetch<{ text: string }>(`/api/servers/${serverId}/unbound/stats`, { token });
      setStatsText(r.text);
    } catch (e) {
      setStatsText(null);
      setStatsErr(e instanceof Error ? e.message : 'Falha ao ler stats');
    }
  }, [serverId, token]);

  const loadBlocklist = useCallback(async () => {
    if (!serverId) return;
    setBlocklistLoading(true);
    setBlocklistErr(null);
    try {
      const r = await apiFetch<{ path: string; domains: string[] }>(
        `/api/servers/${serverId}/unbound/blocklist`,
        { token },
      );
      setBlocklistPath(r.path);
      setBlockedDomains(r.domains);
    } catch (e) {
      setBlocklistPath(null);
      setBlockedDomains([]);
      setBlocklistErr(e instanceof Error ? e.message : 'Falha ao ler bloqueios');
    } finally {
      setBlocklistLoading(false);
    }
  }, [serverId, token]);

  const loadProbes = useCallback(async () => {
    if (!serverId) return;
    setProbesLoading(true);
    setProbesErr(null);
    try {
      const r = await apiFetch<{ probes: DnsProbe[] }>(
        `/api/servers/${serverId}/dns-probes?trace=1`,
        { token },
      );
      setProbes(r.probes);
    } catch (e) {
      setProbes(null);
      setProbesErr(e instanceof Error ? e.message : 'Falha nos testes');
    } finally {
      setProbesLoading(false);
    }
  }, [serverId, token]);

  useEffect(() => {
    void loadServer().catch(() => setServer(null));
  }, [loadServer]);

  useEffect(() => {
    if (server?.engine !== 'unbound') return;
    void loadPaths();
  }, [server?.engine, loadPaths]);

  useEffect(() => {
    if (server?.engine !== 'unbound') return;
    void loadStats();
    void loadProbes();
    void loadBlocklist();
  }, [server?.engine, loadStats, loadProbes, loadBlocklist]);

  const baseProbeSet = new Set((paths?.dnsProbeBaseHosts ?? []).map((h) => h.toLowerCase()));
  const probeBaseReady = (paths?.dnsProbeBaseHosts?.length ?? 0) > 0;

  async function addExtraProbeHost(): Promise<void> {
    if (!serverId || !server) return;
    const h = extraProbeInput.trim().toLowerCase();
    if (!h) return;
    const prev = server.dnsProbeExtraHosts ?? [];
    if (prev.includes(h)) {
      setExtraProbeInput('');
      return;
    }
    setProbeHostsBusy(true);
    setProbesErr(null);
    try {
      const next = [...prev, h];
      const r = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dnsProbeExtraHosts: next }),
        token,
      });
      setServer(r.server);
      setExtraProbeInput('');
      await loadProbes();
    } catch (e) {
      setProbesErr(e instanceof Error ? e.message : 'Erro ao guardar hosts');
    } finally {
      setProbeHostsBusy(false);
    }
  }

  async function removeExtraProbeHost(host: string): Promise<void> {
    if (!serverId || !server) return;
    const prev = server.dnsProbeExtraHosts ?? [];
    const next = prev.filter((x) => x.toLowerCase() !== host.toLowerCase());
    setProbeHostsBusy(true);
    setProbesErr(null);
    try {
      const r = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dnsProbeExtraHosts: next.length > 0 ? next : null }),
        token,
      });
      setServer(r.server);
      await loadProbes();
    } catch (e) {
      setProbesErr(e instanceof Error ? e.message : 'Erro ao remover host');
    } finally {
      setProbeHostsBusy(false);
    }
  }

  async function submitBlockDomain(): Promise<void> {
    if (!serverId || !blockDomInput.trim()) return;
    setBlockDomBusy(true);
    setBlockFeedback(null);
    try {
      const data = await apiFetch<{ reloadMessage?: string; domains: string[] }>(
        `/api/servers/${serverId}/unbound/block`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain: blockDomInput.trim() }),
          token,
        },
      );
      setBlockedDomains(data.domains);
      setBlockDomInput('');
      setBlockFeedback(
        `Bloqueio gravado.${data.reloadMessage ? ` Reload: ${data.reloadMessage}` : ''}`,
      );
    } catch (e) {
      setBlockFeedback(e instanceof Error ? e.message : 'Falha ao bloquear');
    } finally {
      setBlockDomBusy(false);
    }
  }

  async function submitBlockBatch(files: FileList | null): Promise<void> {
    const file = files?.[0];
    if (!file || !serverId) return;
    setBlockBatchBusy(true);
    setBlockFeedback(null);
    try {
      const text = await file.text();
      const data = await apiFetch<{
        added: number;
        skipped: number;
        invalidLines: number;
        reloadMessage?: string;
      }>(`/api/servers/${serverId}/unbound/block-batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        token,
      });
      await loadBlocklist();
      setBlockFeedback(
        `Importação: ${data.added} novo(s), ${data.skipped} ignorados, ${data.invalidLines} linha(s) inválida(s).${data.reloadMessage ? ` Reload: ${data.reloadMessage}` : ''}`,
      );
    } catch (e) {
      setBlockFeedback(e instanceof Error ? e.message : 'Falha na importação');
    } finally {
      setBlockBatchBusy(false);
      if (batchFileRef.current) batchFileRef.current.value = '';
    }
  }

  async function removeBlockedDomain(domain: string): Promise<void> {
    if (!serverId) return;
    setUnblockBusy(domain);
    setBlockFeedback(null);
    try {
      const data = await apiFetch<{ domains: string[]; reloadMessage?: string }>(
        `/api/servers/${serverId}/unbound/block?domain=${encodeURIComponent(domain)}`,
        { method: 'DELETE', token },
      );
      setBlockedDomains(data.domains);
      setBlockFeedback(
        `Domínio removido.${data.reloadMessage ? ` Reload: ${data.reloadMessage}` : ''}`,
      );
    } catch (e) {
      setBlockFeedback(e instanceof Error ? e.message : 'Falha ao desbloquear');
    } finally {
      setUnblockBusy(null);
    }
  }

  async function runAction(action: 'flush' | 'reload' | 'restart'): Promise<void> {
    if (!serverId) return;
    if (action === 'restart' && !window.confirm('Reiniciar o serviço Unbound neste servidor?')) return;
    setActionBusy(action);
    setActionMsg(null);
    try {
      const r = await apiFetch<{ ok: boolean; output: string }>(`/api/servers/${serverId}/unbound/actions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
        token,
      });
      setActionMsg(r.output || (r.ok ? 'OK' : 'Falha'));
      void loadStats();
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'Falha na ação');
    } finally {
      setActionBusy(null);
    }
  }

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

  if (server.engine !== 'unbound') {
    return (
      <div className="space-y-4">
        <Link
          to={`/servidores/${serverId}`}
          className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
        >
          ← Visão geral do servidor
        </Link>
        <p className="rounded-xl border border-white/[0.08] bg-surface-card px-4 py-3 text-sm text-white/60">
          A área <strong className="text-white/80">Gerenciar servidor</strong> aplica-se a cadastros com motor{' '}
          <span className="text-accent">Unbound</span>. Este servidor usa{' '}
          <span className="font-mono text-white/80">{server.engine}</span>.
        </p>
      </div>
    );
  }

  const statRows = statsText ? parseUnboundStatsRows(statsText) : [];
  const statHighlight = statRows
    .filter((r) => /num\.|cache|query|thread|request|recurs/i.test(r.key))
    .slice(0, 28);

  const blockPathDisplay = blocklistPath ?? paths?.unboundBlocklistPath ?? '—';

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
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] text-accent">
            <ServerCog className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Gerenciar servidor</h2>
            <p className="text-sm text-white/45">{server.name} · Unbound, bloqueios e testes DNS</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={actionBusy !== null}
            onClick={() => void runAction('flush')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] px-3 py-2 text-xs font-medium text-white/80 hover:bg-white/[0.05] disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            {actionBusy === 'flush' ? '…' : 'Limpar cache'}
          </button>
          <button
            type="button"
            disabled={actionBusy !== null}
            onClick={() => void runAction('reload')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] px-3 py-2 text-xs font-medium text-white/80 hover:bg-white/[0.05] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            {actionBusy === 'reload' ? '…' : 'Recarregar config'}
          </button>
          <button
            type="button"
            disabled={actionBusy !== null}
            onClick={() => void runAction('restart')}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-100 hover:bg-amber-500/15 disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
            {actionBusy === 'restart' ? '…' : 'Reiniciar serviço'}
          </button>
        </div>
      </div>

      {actionMsg ? (
        <p className="rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2 font-mono text-[11px] text-white/70">
          {actionMsg}
        </p>
      ) : null}

      <div className="space-y-4">
        <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-accent" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-white">Estatísticas (unbound-control)</p>
            </div>
            <button
              type="button"
              onClick={() => void loadStats()}
              className="rounded-lg border border-white/[0.08] px-2 py-1 text-[11px] text-white/55 hover:bg-white/[0.05]"
            >
              Atualizar
            </button>
          </div>
          {statsErr ? <p className="mt-2 text-sm text-amber-200">{statsErr}</p> : null}
          {statHighlight.length > 0 ? (
            <ul className="mt-3 max-h-52 space-y-1 overflow-y-auto text-[11px]">
              {statHighlight.map((r) => (
                <li
                  key={r.key}
                  className="flex justify-between gap-2 border-b border-white/[0.05] py-1 font-mono"
                >
                  <span className="min-w-0 truncate text-white/45">{r.key}</span>
                  <span className="shrink-0 text-white/80">{r.value}</span>
                </li>
              ))}
            </ul>
          ) : statsText && !statsErr ? (
            <p className="mt-2 text-[11px] text-white/40">Formato de stats não reconhecido; veja texto bruto.</p>
          ) : null}
          {statsText ? (
            <pre className="mt-3 max-h-40 overflow-auto rounded-lg border border-white/[0.06] bg-black/40 p-2 font-mono text-[10px] text-white/55">
              {statsText.slice(0, 6000)}
              {statsText.length > 6000 ? '\n…' : ''}
            </pre>
          ) : !statsErr ? (
            <p className="mt-2 text-sm text-white/45">Sem dados.</p>
          ) : null}
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
          <div className="flex items-center gap-2">
            <Ban className="h-4 w-4 text-amber-200/90" strokeWidth={1.75} />
            <p className="text-sm font-semibold text-white">Domínios bloqueados</p>
          </div>
          <p className="mt-1 text-[11px] text-white/40">
            Bloqueios em <code className="text-accent/80">{blockPathDisplay}</code> (refletem na Visão geral).
          </p>
          {blocklistErr ? <p className="mt-2 text-sm text-amber-200">{blocklistErr}</p> : null}
          {blockFeedback ? <p className="mt-2 text-xs text-white/55">{blockFeedback}</p> : null}

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3 transition-colors hover:border-accent/25 hover:bg-black/35">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">
                Domínio específico
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={blockDomInput}
                  onChange={(e) => setBlockDomInput(e.target.value)}
                  placeholder="ex.: exemplo.com"
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 text-xs text-white outline-none placeholder:text-white/30 focus:border-accent/40"
                />
                <button
                  type="button"
                  disabled={blockDomBusy || !blockDomInput.trim()}
                  onClick={() => void submitBlockDomain()}
                  className="rounded-lg bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-surface disabled:opacity-40"
                >
                  {blockDomBusy ? '…' : 'Bloquear'}
                </button>
              </div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-black/25 p-3 transition-colors hover:border-purple-400/30 hover:bg-black/35">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-white/45">
                Ficheiro .txt (um domínio por linha)
              </p>
              <input
                ref={batchFileRef}
                type="file"
                accept=".txt,text/plain"
                className="hidden"
                onChange={(e) => void submitBlockBatch(e.target.files)}
              />
              <button
                type="button"
                disabled={blockBatchBusy}
                onClick={() => batchFileRef.current?.click()}
                className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/[0.12] py-2 text-[11px] text-white/70 hover:bg-white/[0.06] disabled:opacity-40"
              >
                <FileUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                {blockBatchBusy ? 'A importar…' : 'Escolher ficheiro'}
              </button>
            </div>
          </div>

          {blocklistLoading ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-white/45">
              <Loader2 className="h-4 w-4 animate-spin" />
              A carregar lista…
            </p>
          ) : blockedDomains.length > 0 ? (
            <ul className="mt-3 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-white/[0.06] bg-black/20 p-2">
              {blockedDomains.map((d) => (
                <li
                  key={d}
                  className="group flex items-center justify-between gap-2 rounded-md px-2 py-1 text-[11px] transition-colors hover:bg-white/[0.08]"
                >
                  <span className="min-w-0 truncate font-mono text-white/85">{d}</span>
                  <button
                    type="button"
                    title={`Remover ${d} do bloqueio`}
                    disabled={unblockBusy !== null}
                    onClick={() => void removeBlockedDomain(d)}
                    className="shrink-0 rounded p-1 text-red-300/80 opacity-70 hover:bg-red-500/15 hover:opacity-100 disabled:opacity-30"
                  >
                    {unblockBusy === d ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <X className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-[11px] text-white/40">Nenhum domínio bloqueado listado.</p>
          )}
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-purple-300" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-white">
                Testes DNS detalhados ({paths?.dnsProbeBaseHosts?.length ?? '—'} base
                {server.dnsProbeExtraHosts?.length
                  ? ` + ${server.dnsProbeExtraHosts.length} extra`
                  : ''}
                )
              </p>
            </div>
            <button
              type="button"
              disabled={probesLoading}
              onClick={() => void loadProbes()}
              className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-xs text-white/65 hover:bg-white/[0.05] disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${probesLoading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
              Atualizar testes
            </button>
          </div>
          <p className="mt-1 text-[11px] text-white/40">
            Os mesmos hosts são testados na <span className="text-white/55">Resolução DNS</span> da Visão geral.
            Inclui <code className="text-white/55">dig</code> (latência) e{' '}
            <code className="text-white/55">traceroute</code> resumido. Pode demorar mais de um minuto.
          </p>

          <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-white/[0.08] bg-black/25 p-3">
            <div className="min-w-[200px] flex-1">
              <label className="text-[10px] font-semibold uppercase tracking-wide text-white/45">
                Adicionar host ao painel de testes
              </label>
              <input
                type="text"
                value={extraProbeInput}
                onChange={(e) => setExtraProbeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void addExtraProbeHost();
                }}
                placeholder="ex.: meudominio.com"
                className="mt-1 w-full rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 font-mono text-xs text-white outline-none placeholder:text-white/30 focus:border-accent/40"
              />
            </div>
            <button
              type="button"
              disabled={probeHostsBusy || !extraProbeInput.trim()}
              onClick={() => void addExtraProbeHost()}
              className="rounded-lg bg-accent px-3 py-2 text-[11px] font-semibold text-surface disabled:opacity-40"
            >
              {probeHostsBusy ? '…' : 'Adicionar'}
            </button>
          </div>
          {server.dnsProbeExtraHosts && server.dnsProbeExtraHosts.length > 0 ? (
            <p className="mt-2 text-[10px] text-white/40">
              Extras:{' '}
              {server.dnsProbeExtraHosts.map((h) => (
                <span key={h} className="mr-1 inline-flex items-center gap-0.5">
                  <code className="text-accent/90">{h}</code>
                  <button
                    type="button"
                    title="Remover dos testes"
                    disabled={probeHostsBusy}
                    onClick={() => void removeExtraProbeHost(h)}
                    className="rounded p-0.5 text-white/40 hover:bg-white/10 hover:text-red-200"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                  </button>
                </span>
              ))}
            </p>
          ) : null}

          {probesErr ? <p className="mt-2 text-sm text-amber-200">{probesErr}</p> : null}
          {probes ? (
            <div className="mt-3 max-h-[min(480px,55vh)] overflow-y-auto">
              <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                {probes.map((p) => {
                  const isExtra = probeBaseReady && !baseProbeSet.has(p.host.toLowerCase());
                  return (
                    <li
                      key={p.host}
                      className={`rounded-xl border px-3 py-2 text-xs transition-colors hover:brightness-110 ${
                        p.ok ? 'border-accent/20 bg-accent/5' : 'border-red-500/20 bg-red-500/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono font-medium text-white/90">{p.host}</span>
                        <div className="flex shrink-0 flex-col items-end gap-0.5">
                          {isExtra ? (
                            <span className="rounded bg-purple-500/20 px-1 py-0.5 text-[9px] font-semibold text-purple-200">
                              extra
                            </span>
                          ) : null}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              p.ok ? 'bg-accent/20 text-accent' : 'bg-red-500/20 text-red-200'
                            }`}
                          >
                            {p.ok ? 'OK' : 'Falha'}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-white/55">
                        Latência: {p.latencyMs != null ? `${p.latencyMs} ms` : '—'} · Saltos (traceroute):{' '}
                        {p.hopCount != null ? p.hopCount : '—'}
                      </p>
                      <p className="mt-1 break-all font-mono text-[10px] text-white/45">
                        Resposta: {p.answerPreview || '—'}
                      </p>
                      {p.traceSummary || p.traceFull ? (
                        <div className="mt-1 flex items-start gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setTraceModal({
                                title: p.host,
                                text:
                                  p.traceFull?.trim() ||
                                  p.traceSummary?.trim() ||
                                  'Sem saída de rota.',
                              })
                            }
                            className="mt-0.5 shrink-0 rounded p-0.5 text-accent/90 hover:bg-white/[0.08]"
                            title="Ver saltos completos"
                            aria-label="Ver rota completa"
                          >
                            <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                          <p className="min-w-0 font-mono text-[10px] text-white/35">
                            Rota: {p.traceSummary || '—'}
                          </p>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : probesLoading ? (
            <p className="mt-4 text-sm text-white/45">A executar testes…</p>
          ) : null}
        </div>
      </div>

      {traceModal ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.target === e.currentTarget && setTraceModal(null)}
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-white/[0.1] bg-surface shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
              <h3 className="min-w-0 truncate text-sm font-semibold text-white">Rota — {traceModal.title}</h3>
              <button
                type="button"
                onClick={() => setTraceModal(null)}
                className="rounded-lg p-2 text-white/55 hover:bg-white/[0.08] hover:text-white"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <pre className="min-h-0 flex-1 overflow-auto p-4 font-mono text-[11px] leading-relaxed text-white/75">
              {traceModal.text}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
