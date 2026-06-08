import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BookMarked, Loader2, RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';

type BindZoneRow = {
  name: string;
  type: string;
  file: string | null;
  sourcePath: string;
};

export function ZonesPage(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);
  const [zones, setZones] = useState<BindZoneRow[]>([]);
  const [zonesLoading, setZonesLoading] = useState(false);
  const [zonesErr, setZonesErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!serverId) return;
    const r = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token });
    setServer(r.server);
  }, [serverId, token]);

  useEffect(() => {
    void load().catch(() => setServer(null));
  }, [load]);

  const loadZones = useCallback(async () => {
    if (!serverId || !server || server.engine !== 'bind9') return;
    setZonesLoading(true);
    setZonesErr(null);
    try {
      const r = await apiFetch<{ zones: BindZoneRow[] }>(`/api/servers/${serverId}/bind9/zones`, { token });
      setZones(r.zones);
    } catch (e) {
      setZones([]);
      setZonesErr(e instanceof Error ? e.message : 'Falha ao listar zonas bind9');
    } finally {
      setZonesLoading(false);
    }
  }, [serverId, server, token]);

  useEffect(() => {
    if (!server || server.engine !== 'bind9') return;
    void loadZones();
  }, [server, loadZones]);

  const typeCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const z of zones) map.set(z.type, (map.get(z.type) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [zones]);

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

  if (server.engine !== 'bind9') {
    return (
      <div className="space-y-4">
        <Link
          to={`/servidores/${serverId}`}
          className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
        >
          ← Visão geral do servidor
        </Link>
        <p className="rounded-xl border border-white/[0.08] bg-surface-card px-4 py-3 text-sm text-white/60">
          <strong className="text-white/85">Zonas</strong> aplica-se apenas a servidores com motor{' '}
          <span className="text-accent">bind9</span>. Este host usa{' '}
          <span className="font-mono text-white/80">{server.engine}</span>
          {server.engine === 'unbound' ? (
            <>
              {' '}
              — use <Link to={`/servidores/${serverId}/gerenciar`} className="text-accent hover:underline">Gerenciar servidor</Link> para Unbound.
            </>
          ) : null}
          .
        </p>
      </div>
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
      <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-purple-300" strokeWidth={1.75} />
            <p className="text-sm font-semibold text-white">Zonas bind9</p>
          </div>
          <button
            type="button"
            disabled={zonesLoading}
            onClick={() => void loadZones()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-[11px] text-white/70 hover:bg-white/[0.05] disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${zonesLoading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            Atualizar
          </button>
        </div>

        <p className="mt-1 text-[11px] text-white/40">
          Servidor <span className="font-mono text-white/70">{server.name}</span>. Visualização das zonas
          encontradas nos ficheiros de configuração do bind9.
        </p>

        {typeCounts.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {typeCounts.map(([type, count]) => (
              <span
                key={type}
                className="rounded-full border border-white/[0.1] bg-black/20 px-2 py-1 text-[10px] text-white/70"
              >
                {type}: {count}
              </span>
            ))}
          </div>
        ) : null}

        {zonesErr ? <p className="mt-3 text-sm text-amber-200">{zonesErr}</p> : null}

        {zonesLoading ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/45">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando zonas…
          </p>
        ) : zones.length === 0 ? (
          <p className="mt-3 text-sm text-white/45">Nenhuma zona encontrada nos ficheiros analisados.</p>
        ) : (
          <ul className="mt-3 max-h-[min(58vh,640px)] space-y-1.5 overflow-auto rounded-lg border border-white/[0.06] bg-black/20 p-2">
            {zones.map((z) => (
              <li
                key={`${z.name}-${z.type}-${z.file ?? 'nofile'}-${z.sourcePath}`}
                className="rounded-md border border-white/[0.06] bg-black/20 px-2.5 py-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[12px] text-white/90">{z.name}</span>
                  <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[10px] uppercase text-purple-200">
                    {z.type}
                  </span>
                </div>
                <p className="mt-1 break-all font-mono text-[10px] text-white/45">
                  ficheiro de zona: {z.file ?? 'não informado'}
                </p>
                <p className="mt-0.5 break-all font-mono text-[10px] text-white/35">
                  origem: {z.sourcePath}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
