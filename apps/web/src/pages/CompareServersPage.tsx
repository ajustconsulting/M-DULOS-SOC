import { Fragment, useCallback, useEffect, useState, type ReactElement } from 'react';
import {
  ChevronRight,
  GitCompareArrows,
  Loader2,
  MapPin,
  Network,
  RadioTower,
  RefreshCw,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';

/** Primeiros destinos do painel (alinhado à API — `POPULAR_PROBE_HOSTS`). */
const POPULAR_COMPARE_HOSTS = [
  'google.com',
  'youtube.com',
  'facebook.com',
  'instagram.com',
  'tiktok.com',
  'twitter.com',
  'whatsapp.com',
  'netflix.com',
  'amazon.com',
  'microsoft.com',
  'apple.com',
  'linkedin.com',
] as const;

type Egress = {
  publicIp: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  lat: number | null;
  lon: number | null;
  isp: string | null;
  asn: string | null;
  asName: string | null;
  error: string | null;
};

type ProbeRow = {
  host: string;
  answerPreview: string;
  ok: boolean;
  latencyMs: number | null;
  hopCount: number | null;
  traceSummary: string | null;
  traceFull?: string | null;
};

type CompareServerRow = {
  id: string;
  name: string;
  sshHost: string;
  engine: string;
  egress: Egress;
  probes: ProbeRow[];
};

type CompareResponse = {
  hosts: string[];
  missingIds?: string[];
  servers: CompareServerRow[];
};

export function CompareServersPage(): ReactElement {
  const { token } = useAuth();
  const [serverList, setServerList] = useState<ServerPublic[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [hostChecks, setHostChecks] = useState<Record<string, boolean>>(() => {
    const o: Record<string, boolean> = {};
    for (const h of POPULAR_COMPARE_HOSTS) o[h] = POPULAR_COMPARE_HOSTS.indexOf(h) < 6;
    return o;
  });
  const [customHosts, setCustomHosts] = useState('');
  const [running, setRunning] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [traceModal, setTraceModal] = useState<{ title: string; text: string } | null>(null);

  const loadServers = useCallback(async () => {
    setListLoading(true);
    try {
      const r = await apiFetch<{ items: ServerPublic[] }>('/api/servers', { token });
      setServerList(Array.isArray(r.items) ? r.items : []);
    } catch {
      setServerList([]);
    } finally {
      setListLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadServers();
  }, [loadServers]);

  function toggleServer(id: string): void {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleHost(h: string): void {
    setHostChecks((prev) => ({ ...prev, [h]: !prev[h] }));
  }

  function selectAllServers(): void {
    setSelected(new Set(serverList.map((s) => s.id)));
  }

  function clearServers(): void {
    setSelected(new Set());
  }

  async function runCompare(): Promise<void> {
    setErr(null);
    setResult(null);
    const ids = [...selected];
    if (ids.length === 0) {
      setErr('Selecione pelo menos um servidor.');
      return;
    }
    const fromPopular = POPULAR_COMPARE_HOSTS.filter((h) => hostChecks[h]);
    const customParsed = customHosts
      .split(/[\s,;]+/)
      .map((x) => x.trim().toLowerCase())
      .filter(Boolean);
    const hosts = [...fromPopular, ...customParsed];
    if (hosts.length === 0) {
      setErr('Marque destinos populares ou informe destinos personalizados.');
      return;
    }
    setRunning(true);
    try {
      const data = await apiFetch<CompareResponse>('/api/servers/compare', {
        method: 'POST',
        token,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serverIds: ids, hosts }),
      });
      setResult(data);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Falha na comparação');
    } finally {
      setRunning(false);
    }
  }

  function probeByHost(srv: CompareServerRow, host: string): ProbeRow | undefined {
    return srv.probes.find((p) => p.host === host);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
          style={{ background: 'rgba(124,58,237,0.15)', color: '#A78BFA', border: '1px solid rgba(124,58,237,0.25)' }}
        >
          <GitCompareArrows className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-white/45">
            Testes executados <span className="text-white/60">no próprio servidor DNS</span> via SSH (
            <code className="text-white/55">dig</code> + <code className="text-white/55">traceroute</code> ou{' '}
            <code className="text-white/55">tracepath</code> se o primeiro não existir). IP, ASN e geo vêm de{' '}
            <code className="text-white/55">ip-api.com</code>.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-white">Servidores</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => selectAllServers()}
              className="rounded-lg border border-white/[0.1] px-2.5 py-1 text-xs text-white/65 hover:bg-white/[0.05]"
            >
              Marcar todos
            </button>
            <button
              type="button"
              onClick={() => clearServers()}
              className="rounded-lg border border-white/[0.1] px-2.5 py-1 text-xs text-white/65 hover:bg-white/[0.05]"
            >
              Limpar
            </button>
            <button
              type="button"
              onClick={() => void loadServers()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] px-2.5 py-1 text-xs text-white/65 hover:bg-white/[0.05]"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
              Atualizar lista
            </button>
          </div>
        </div>
        {listLoading ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-white/45">
            <Loader2 className="h-4 w-4 animate-spin" />
            A carregar…
          </p>
        ) : serverList.length === 0 ? (
          <p className="mt-3 text-sm text-white/45">Cadastre servidores em Servidores.</p>
        ) : (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {serverList.map((s) => (
              <li key={s.id}>
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5 transition-colors hover:bg-white/[0.04]">
                  <input
                    type="checkbox"
                    checked={selected.has(s.id)}
                    onChange={() => toggleServer(s.id)}
                    className="mt-1 rounded border-white/20 bg-surface"
                  />
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-white/90">{s.name}</span>
                    <span className="block truncate font-mono text-[11px] text-white/45">
                      {s.host}:{s.sshPort} · {s.engine}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <p className="text-sm font-semibold text-white">Destinos DNS</p>
        <p className="mt-1 text-[11px] text-white/40">Até 12 nomes no total (populares + personalizados).</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {POPULAR_COMPARE_HOSTS.map((h) => (
            <label
              key={h}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1 text-xs text-white/75 hover:bg-white/[0.05]"
            >
              <input
                type="checkbox"
                checked={Boolean(hostChecks[h])}
                onChange={() => toggleHost(h)}
                className="rounded border-white/20 bg-surface"
              />
              <span className="font-mono">{h}</span>
            </label>
          ))}
        </div>
        <label className="mt-4 block">
          <span className="text-xs font-medium text-white/50">Personalizados (um por linha ou separados por vírgula)</span>
          <textarea
            value={customHosts}
            onChange={(e) => setCustomHosts(e.target.value)}
            rows={3}
            placeholder="ex.: cloudflare.com, example.org"
            className="mt-1.5 w-full resize-y rounded-xl border border-white/[0.1] bg-surface px-3 py-2 font-mono text-sm text-white outline-none placeholder:text-white/30"
          />
        </label>
      </div>

      {err ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{err}</p>
      ) : null}

      <button
        type="button"
        disabled={running || selected.size === 0}
        onClick={() => void runCompare()}
        className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
        style={{
          background: 'linear-gradient(135deg,#7C3AED,#2563EB)',
          border: '1px solid rgba(167,139,250,0.35)',
          boxShadow: '0 4px 16px rgba(124,58,237,0.35)',
        }}
      >
        {running ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} /> : <RadioTower className="h-4 w-4" strokeWidth={1.75} />}
        {running ? 'A executar testes (pode demorar vários minutos)…' : 'Comparar servidores'}
      </button>

      {result?.missingIds?.length ? (
        <p className="text-xs text-amber-200">
          Ids ignorados (não encontrados): {result.missingIds.join(', ')}
        </p>
      ) : null}

      {result && result.servers.length > 0 ? (
        <div className="space-y-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white/35">Rede e geolocalização (saída)</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {result.servers.map((srv) => (
              <div
                key={srv.id}
                className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card"
              >
                <p className="font-semibold text-white">{srv.name}</p>
                <p className="mt-0.5 font-mono text-[11px] text-white/45">{srv.sshHost}</p>
                {srv.egress.error ? (
                  <p className="mt-2 text-sm text-amber-200">{srv.egress.error}</p>
                ) : (
                  <ul className="mt-3 space-y-1.5 text-xs text-white/70">
                    <li className="flex items-start gap-2">
                      <Network className="mt-0.5 h-3.5 w-3.5 shrink-0 text-purple-300" strokeWidth={1.75} />
                      <span>
                        <span className="text-white/40">IP público</span>{' '}
                        <span className="font-mono text-white/90">{srv.egress.publicIp ?? '—'}</span>
                      </span>
                    </li>
                    <li>
                      <span className="text-white/40">ASN</span>{' '}
                      <span className="text-white/85">{srv.egress.asn ?? '—'}</span>
                      {srv.egress.asName ? (
                        <span className="text-white/55"> — {srv.egress.asName}</span>
                      ) : null}
                    </li>
                    <li>
                      <span className="text-white/40">ISP</span> {srv.egress.isp ?? '—'}
                    </li>
                    <li className="flex items-start gap-2">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" strokeWidth={1.75} />
                      <span>
                        {[srv.egress.city, srv.egress.region, srv.egress.country].filter(Boolean).join(', ') || '—'}
                        {srv.egress.lat != null && srv.egress.lon != null ? (
                          <>
                            {' '}
                            <a
                              href={`https://www.openstreetmap.org/?mlat=${srv.egress.lat}&mlon=${srv.egress.lon}&zoom=6`}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: 'rgba(167,139,250,0.85)' }}
                            >
                              Mapa
                            </a>
                          </>
                        ) : null}
                      </span>
                    </li>
                  </ul>
                )}
              </div>
            ))}
          </div>

          <h2 className="text-sm font-semibold uppercase tracking-wide text-white/35">Latência e rota até destinos</h2>
          <div className="overflow-x-auto rounded-2xl border border-white/[0.06] bg-surface-card shadow-card">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] text-[10px] font-semibold uppercase tracking-wide text-white/40">
                  <th rowSpan={2} className="sticky left-0 z-10 bg-surface-card px-3 py-2.5 align-bottom">
                    Destino
                  </th>
                  {result.servers.map((s) => (
                    <th
                      key={s.id}
                      colSpan={3}
                      className="border-l border-white/[0.06] px-2 py-2.5 text-center text-white/55"
                    >
                      {s.name}
                    </th>
                  ))}
                </tr>
                <tr className="border-b border-white/[0.06] text-[10px] text-white/35">
                  {result.servers.flatMap((s) => [
                    <th
                      key={`${s.id}-ms`}
                      className="border-l border-white/[0.06] px-2 py-1.5 text-center font-normal"
                    >
                      ms
                    </th>,
                    <th
                      key={`${s.id}-hop`}
                      className="border-l border-white/[0.04] px-2 py-1.5 text-center font-normal"
                    >
                      saltos
                    </th>,
                    <th
                      key={`${s.id}-tr`}
                      className="border-l border-white/[0.04] px-2 py-1.5 text-center font-normal"
                    >
                      rota
                    </th>,
                  ])}
                </tr>
              </thead>
              <tbody>
                {result.hosts.map((host) => (
                  <tr key={host} className="border-b border-white/[0.04] last:border-b-0">
                    <td className="sticky left-0 z-10 bg-surface-card px-3 py-2 font-mono text-white/80">{host}</td>
                    {result.servers.map((srv) => {
                      const p = probeByHost(srv, host);
                      const tr = p?.traceSummary?.trim() || '—';
                      return (
                        <Fragment key={srv.id}>
                          <td
                            className={`border-l border-white/[0.06] px-2 py-2 text-center ${
                              p?.ok === false ? 'text-red-300/90' : 'text-white/85'
                            }`}
                            title={p?.answerPreview || undefined}
                          >
                            {p?.latencyMs != null ? p.latencyMs : p?.ok === false ? 'falha' : '—'}
                          </td>
                          <td className="border-l border-white/[0.04] px-2 py-2 text-center text-white/65">
                            {p?.hopCount != null ? p.hopCount : '—'}
                          </td>
                          <td className="max-w-[220px] border-l border-white/[0.04] px-1 py-1.5 align-top text-[10px] text-white/50">
                            <div className="flex items-start gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setTraceModal({
                                    title: `${srv.name} → ${host}`,
                                    text:
                                      p?.traceFull?.trim() ||
                                      p?.traceSummary?.trim() ||
                                      'Sem saída de rota capturada. Verifique se traceroute ou tracepath está instalado no servidor.',
                                  })
                                }
                                className="mt-0.5 shrink-0 rounded p-0.5 hover:bg-white/[0.08]"
                                style={{ color: 'rgba(167,139,250,0.85)' }}
                                title="Ver saltos completos"
                                aria-label="Ver rota completa"
                              >
                                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
                              </button>
                              <span className="line-clamp-2 min-w-0 pt-0.5" title={tr}>
                                {tr}
                              </span>
                            </div>
                          </td>
                        </Fragment>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-white/35">
            Use a seta na coluna rota para ver a saída completa (até 120 linhas). Saltos = linhas numeradas na rota.
            Consultas DNS: <code className="text-white/45">dig</code>.
          </p>
        </div>
      ) : null}

      {traceModal ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trace-modal-title"
          onClick={(e) => e.target === e.currentTarget && setTraceModal(null)}
        >
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-white/[0.1] bg-surface shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] px-4 py-3">
              <h3 id="trace-modal-title" className="min-w-0 truncate text-sm font-semibold text-white">
                Rota — {traceModal.title}
              </h3>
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
