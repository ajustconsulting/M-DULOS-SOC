import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2, RefreshCw, ScrollText } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';

export function LogsPage(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);
  const [logText, setLogText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadServer = useCallback(async () => {
    if (!serverId) return;
    const data = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token });
    setServer(data.server);
  }, [serverId, token]);

  const loadLogs = useCallback(async () => {
    if (!serverId || !server) return;
    setLoading(true);
    setErr(null);
    try {
      if (server.engine === 'unbound') {
        const data = await apiFetch<{ lines: string }>(
          `/api/servers/${serverId}/unbound/logs?lines=250`,
          { token },
        );
        setLogText(data.lines);
      } else if (server.engine === 'bind9') {
        const data = await apiFetch<{ lines: string }>(`/api/servers/${serverId}/bind9/logs?lines=250`, {
          token,
        });
        setLogText(data.lines);
      } else {
        setLogText(null);
        setErr('Auditoria via journal disponível apenas para servidores Unbound ou bind9.');
      }
    } catch (e) {
      setLogText(null);
      setErr(e instanceof Error ? e.message : 'Falha ao carregar logs');
    } finally {
      setLoading(false);
    }
  }, [serverId, server, token]);

  useEffect(() => {
    void loadServer().catch(() => setServer(null));
  }, [loadServer]);

  useEffect(() => {
    if (!server) return;
    void loadLogs();
  }, [server, loadLogs]);

  if (!serverId) {
    return (
      <p className="text-sm text-white/45">
        Abra esta página a partir de um servidor na lista.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <Link
        to={`/servidores/${serverId}`}
        className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
      >
        ← Visão geral do servidor
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/[0.06] text-white/60">
            <ScrollText className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Auditoria</h2>
            <p className="text-sm text-white/45">
              Servidor <span className="font-mono text-white/55">{server?.name ?? serverId}</span>
              {server ? ` · ${server.engine}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!server || loading}
          onClick={() => void loadLogs()}
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] px-3 py-2 text-sm text-white/75 hover:bg-white/[0.05] disabled:opacity-40"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          Atualizar
        </button>
      </div>
      {server?.engine === 'unbound' ? (
        <p className="text-xs text-white/40">
          Fonte: <code className="text-white/55">journalctl</code> das unidades{' '}
          <code className="text-white/55">unbound</code> /{' '}
          <code className="text-white/55">unbound.service</code>.
        </p>
      ) : server?.engine === 'bind9' ? (
        <p className="text-xs text-white/40">
          Fonte: <code className="text-white/55">journalctl</code> das unidades{' '}
          <code className="text-white/55">named</code> / <code className="text-white/55">bind9</code>.
        </p>
      ) : null}
      {err ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          {err}
        </p>
      ) : null}
      {loading && !logText ? (
        <p className="flex items-center gap-2 text-sm text-white/45">
          <Loader2 className="h-4 w-4 animate-spin" />
          Carregando journal…
        </p>
      ) : null}
      {logText ? (
        <pre className="max-h-[min(70vh,720px)] overflow-auto rounded-2xl border border-white/[0.08] bg-black/40 p-4 font-mono text-[11px] leading-relaxed text-white/80">
          {logText}
        </pre>
      ) : null}
    </div>
  );
}
