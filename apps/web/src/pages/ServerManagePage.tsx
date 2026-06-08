import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Ban,
  BookMarked,
  Cpu,
  Globe2,
  HardDrive,
  Loader2,
  MemoryStick,
  RefreshCw,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { ServerPublic } from '../components/AddServerModal';

function fmtMiBFromKb(kb: number | null): string {
  if (kb == null || Number.isNaN(kb)) return '—';
  return `${Math.round(kb / 1024)} MiB`;
}

function fmtGiBFromKb(kb: number | null): string {
  if (kb == null || Number.isNaN(kb)) return '—';
  return `${(kb / 1024 / 1024).toFixed(1)} GiB`;
}

const METRIC_CHART_RANGES = [
  { value: '15m', label: '15 min' },
  { value: '1h', label: '1 h' },
  { value: '6h', label: '6 h' },
  { value: '24h', label: '24 h' },
  { value: '7d', label: '7 dias' },
] as const;

type MetricChartRange = (typeof METRIC_CHART_RANGES)[number]['value'];

type MetricTimeseriesSample = {
  at: string;
  load1: number | null;
  memUsedPct: number | null;
  diskUsedPct: number | null;
  unboundQueries: number | null;
  unboundQps: number | null;
};

function chartTickFormatter(range: MetricChartRange, iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (range === '7d' || range === '24h') {
    return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function buildChartRows(samples: MetricTimeseriesSample[], range: MetricChartRange) {
  return samples.map((s) => ({
    at: s.at,
    tick: chartTickFormatter(range, s.at),
    load1: s.load1,
    memUsedPct: s.memUsedPct,
    diskUsedPct: s.diskUsedPct,
    unboundQueries: s.unboundQueries,
    unboundQps: s.unboundQps,
  }));
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: 'rgba(15,15,20,0.94)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 6,
  fontSize: 10,
};

const CHART_M_TIGHT = { top: 0, right: 4, left: -6, bottom: 0 };
const CHART_M_LEGEND = { top: 0, right: 4, left: -6, bottom: 12 };

export function ServerManagePage(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { token } = useAuth();
  const [server, setServer] = useState<ServerPublic | null>(null);
  const [profilePaths, setProfilePaths] = useState<{
    browseDefault: string;
    mainConfig: string;
    browseCandidates?: string[];
    mainConfigCandidates?: string[];
    allowedRoots?: string[];
    unboundBlocklistPath?: string;
    unboundDefaultPolicyFile?: string;
    dnsProbeBaseHosts?: string[];
  } | null>(null);

  const [sshMsg, setSshMsg] = useState<string | null>(null);

  type UnboundServiceReport = {
    unitActive: boolean;
    activeState: string;
    health: 'ok' | 'warning' | 'error';
    summary: string;
    logTail: string;
  };

  const [overviewLoading, setOverviewLoading] = useState(false);
  const [unboundSvc, setUnboundSvc] = useState<UnboundServiceReport | null>(null);
  const [unboundSvcErr, setUnboundSvcErr] = useState<string | null>(null);
  type Bind9ServiceReport = {
    unitActive: boolean;
    activeState: string;
    health: 'ok' | 'warning' | 'error';
    summary: string;
    logTail: string;
  };
  const [bindSvc, setBindSvc] = useState<Bind9ServiceReport | null>(null);
  const [bindSvcErr, setBindSvcErr] = useState<string | null>(null);
  const [bindZoneCount, setBindZoneCount] = useState<number | null>(null);
  const [dnsProbes, setDnsProbes] = useState<
    Array<{
      host: string;
      answerPreview: string;
      ok: boolean;
      latencyMs: number | null;
      hopCount: number | null;
      traceSummary: string | null;
      traceFull?: string | null;
    }> | null
  >(null);
  const [dnsProbesErr, setDnsProbesErr] = useState<string | null>(null);

  const [blockedDomains, setBlockedDomains] = useState<string[]>([]);
  const [blocklistErr, setBlocklistErr] = useState<string | null>(null);
  const [blocklistLoading, setBlocklistLoading] = useState(false);

  type HostMetricsLive = {
    load1: number | null;
    memUsedPct: number | null;
    memTotalKb: number | null;
    memUsedKb: number | null;
    diskMount: string;
    diskUsedPct: number | null;
    diskAvailKb: number | null;
    diskTotalKb: number | null;
  };

  const [hostMetrics, setHostMetrics] = useState<HostMetricsLive | null>(null);
  const [hostMetricsErr, setHostMetricsErr] = useState<string | null>(null);
  const [metricsIntervalSec, setMetricsIntervalSec] = useState(0);

  const [metricChartRange, setMetricChartRange] = useState<MetricChartRange>('1h');
  const [tsSamples, setTsSamples] = useState<MetricTimeseriesSample[]>([]);
  const [tsErr, setTsErr] = useState<string | null>(null);
  const [tsLoading, setTsLoading] = useState(false);

  const metricChartRows = useMemo(
    () => buildChartRows(tsSamples, metricChartRange),
    [tsSamples, metricChartRange],
  );

  const loadServer = useCallback(async () => {
    if (!serverId) return;
    const [s, paths] = await Promise.all([
      apiFetch<{ server: ServerPublic }>(`/api/servers/${serverId}`, { token }),
      apiFetch<{
        browseDefault: string;
        mainConfig: string;
        browseCandidates?: string[];
        mainConfigCandidates?: string[];
        allowedRoots?: string[];
        unboundBlocklistPath?: string;
        unboundDefaultPolicyFile?: string;
        dnsProbeBaseHosts?: string[];
      }>(`/api/servers/${serverId}/profile-paths`, {
        token,
      }),
    ]);
    setServer(s.server);
    setProfilePaths(paths);
  }, [serverId, token]);

  useEffect(() => {
    void loadServer().catch(() => setServer(null));
  }, [loadServer]);

  const loadOverview = useCallback(async () => {
    if (!serverId || !server) return;
    setOverviewLoading(true);
    setUnboundSvcErr(null);
    setBindSvcErr(null);
    setDnsProbesErr(null);
    setBlocklistErr(null);
    try {
      const pr = await apiFetch<{
        probes: Array<{
          host: string;
          answerPreview: string;
          ok: boolean;
          latencyMs: number | null;
          hopCount: number | null;
          traceSummary: string | null;
          traceFull?: string | null;
        }>;
      }>(`/api/servers/${serverId}/dns-probes`, { token });
      setDnsProbes(pr.probes);
    } catch (e) {
      setDnsProbes(null);
      setDnsProbesErr(e instanceof Error ? e.message : 'Falha nos testes DNS');
    }
    if (server.engine === 'unbound') {
      setBlocklistLoading(true);
      try {
        const bl = await apiFetch<{ domains: string[] }>(`/api/servers/${serverId}/unbound/blocklist`, {
          token,
        });
        setBlockedDomains(bl.domains);
      } catch (e) {
        setBlockedDomains([]);
        setBlocklistErr(e instanceof Error ? e.message : 'Falha ao ler sites bloqueados');
      } finally {
        setBlocklistLoading(false);
      }
      try {
        const svc = await apiFetch<UnboundServiceReport>(`/api/servers/${serverId}/unbound/service`, {
          token,
        });
        setUnboundSvc(svc);
      } catch (e) {
        setUnboundSvc(null);
        setUnboundSvcErr(e instanceof Error ? e.message : 'Falha ao ler status Unbound');
      }
      setBindSvc(null);
      setBindZoneCount(null);
    } else {
      setUnboundSvc(null);
      setBlockedDomains([]);
      setBlocklistLoading(false);
      setBlocklistErr(null);
      if (server.engine === 'bind9') {
        try {
          const svc = await apiFetch<Bind9ServiceReport>(`/api/servers/${serverId}/bind9/service`, {
            token,
          });
          setBindSvc(svc);
        } catch (e) {
          setBindSvc(null);
          setBindSvcErr(e instanceof Error ? e.message : 'Falha ao ler status bind9');
        }
        try {
          const z = await apiFetch<{ zones: Array<unknown> }>(`/api/servers/${serverId}/bind9/zones`, {
            token,
          });
          setBindZoneCount(Array.isArray(z.zones) ? z.zones.length : 0);
        } catch {
          setBindZoneCount(null);
        }
      } else {
        setBindSvc(null);
        setBindZoneCount(null);
      }
    }
    setOverviewLoading(false);
  }, [serverId, server, token]);

  useEffect(() => {
    if (!server) return;
    void loadOverview();
  }, [server, loadOverview]);

  const loadHostMetrics = useCallback(async () => {
    if (!serverId) return;
    setHostMetricsErr(null);
    try {
      const m = await apiFetch<HostMetricsLive>(`/api/servers/${serverId}/metrics/live`, { token });
      setHostMetrics(m);
    } catch (e) {
      setHostMetrics(null);
      setHostMetricsErr(e instanceof Error ? e.message : 'Falha nas métricas do host');
    }
  }, [serverId, token]);

  const loadMetricTimeseries = useCallback(async (refresh?: boolean) => {
    if (!serverId) return;
    setTsErr(null);
    setTsLoading(true);
    try {
      const qs = new URLSearchParams({ range: metricChartRange });
      if (refresh) qs.set('refresh', '1');
      const r = await apiFetch<{
        range: string;
        samples: MetricTimeseriesSample[];
        engine: string;
      }>(`/api/servers/${serverId}/metrics/timeseries?${qs.toString()}`, {
        token,
      });
      setTsSamples(Array.isArray(r.samples) ? r.samples : []);
    } catch (e) {
      setTsSamples([]);
      setTsErr(e instanceof Error ? e.message : 'Falha ao carregar gráficos');
    } finally {
      setTsLoading(false);
    }
  }, [serverId, token, metricChartRange]);

  useEffect(() => {
    if (!server) return;
    void loadHostMetrics();
  }, [server, loadHostMetrics]);

  useEffect(() => {
    if (!serverId || metricsIntervalSec <= 0) return;
    const id = window.setInterval(() => void loadHostMetrics(), metricsIntervalSec * 1000);
    return () => window.clearInterval(id);
  }, [serverId, metricsIntervalSec, loadHostMetrics]);

  useEffect(() => {
    if (!server) return;
    void loadMetricTimeseries();
  }, [server, loadMetricTimeseries]);

  useEffect(() => {
    if (!serverId) return;
    const id = window.setInterval(() => void loadMetricTimeseries(), 60_000);
    return () => window.clearInterval(id);
  }, [serverId, loadMetricTimeseries]);

  async function runSshTest(): Promise<void> {
    if (!serverId) return;
    setSshMsg(null);
    try {
      await apiFetch<{ ok: boolean }>(`/api/servers/${serverId}/ssh/test`, { method: 'POST', token });
      setSshMsg('SSH OK.');
      void loadServer();
    } catch (e) {
      setSshMsg(e instanceof Error ? e.message : 'Falha SSH');
      void loadServer();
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
        Carregando servidor…
      </div>
    );
  }

  const blockPath = profilePaths?.unboundBlocklistPath ?? '';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/servidores"
            className="text-xs font-medium text-accent/90 hover:text-accent hover:underline"
          >
            ← Servidores
          </Link>
          <h2 className="mt-2 text-xl font-semibold text-white">{server.name}</h2>
          <p className="mt-1 text-sm text-white/45">
            {server.host}:{server.sshPort} · {server.sshUsername} · {server.engine} ·{' '}
            {server.role === 'authoritative'
              ? 'Autoritativo'
              : server.role === 'recursive'
                ? 'Recursivo'
                : 'Autoritativo e recursivo'}
          </p>
          {server.sshJump ? (
            <p className="mt-1.5 text-xs text-white/40">
              Ponte SSH:{' '}
              <span className="font-mono text-accent/90">
                {server.sshJump.username}@{server.sshJump.host}:{server.sshJump.port}
              </span>{' '}
              <span className="text-white/30">({server.sshJump.auth === 'key' ? 'chave' : 'senha'})</span>
            </p>
          ) : null}
          {server.lastSSHStatus ? (
            <p className="mt-2 text-xs text-white/40">
              Último teste SSH:{' '}
              <span className={server.lastSSHStatus === 'ok' ? 'text-accent' : 'text-red-300'}>
                {server.lastSSHStatus === 'ok' ? 'sucesso' : 'falha'}
              </span>
              {server.lastSSHError ? ` — ${server.lastSSHError}` : null}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void runSshTest()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/[0.1] bg-surface-card px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/[0.05]"
          >
            <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
            Testar SSH
          </button>
        </div>
      </div>
      {sshMsg ? (
        <p
          className={`rounded-xl border px-3 py-2 text-sm ${
            sshMsg.includes('OK')
              ? 'border-accent/30 bg-accent/10 text-accent'
              : 'border-red-500/30 bg-red-500/10 text-red-200'
          }`}
        >
          {sshMsg}
        </p>
      ) : null}

      <div className="space-y-4">
        <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-violet-300" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-white">Recursos do servidor</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-white/45">
                Período dos gráficos
                <select
                  value={metricChartRange}
                  onChange={(e) => setMetricChartRange(e.target.value as MetricChartRange)}
                  className="rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 text-xs text-white outline-none"
                >
                  {METRIC_CHART_RANGES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 text-xs text-white/45">
                Atualizar a cada
                <select
                  value={metricsIntervalSec}
                  onChange={(e) => setMetricsIntervalSec(Number(e.target.value))}
                  className="rounded-lg border border-white/[0.1] bg-surface px-2 py-1.5 text-xs text-white outline-none"
                >
                  <option value={0}>Só manual</option>
                  <option value={5}>5 s</option>
                  <option value={15}>15 s</option>
                  <option value={30}>30 s</option>
                  <option value={60}>60 s</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  void loadHostMetrics();
                  void loadMetricTimeseries(true);
                }}
                className="rounded-lg border border-white/[0.1] px-2.5 py-1.5 text-xs text-white/70 hover:bg-white/[0.05]"
              >
                Atualizar agora
              </button>
            </div>
          </div>
          {hostMetricsErr ? (
            <p className="mt-2 text-sm text-amber-200">{hostMetricsErr}</p>
          ) : null}
          {hostMetrics ? (
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/35">
                  <Cpu className="h-3 w-3" strokeWidth={1.75} />
                  CPU (carga 1 min)
                </p>
                <p className="mt-2 text-lg font-semibold text-white">
                  {hostMetrics.load1 != null ? hostMetrics.load1.toFixed(2) : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/35">
                  <MemoryStick className="h-3 w-3" strokeWidth={1.75} />
                  Memória RAM
                </p>
                <p className="mt-2 text-sm font-medium text-white">
                  {hostMetrics.memUsedKb != null && hostMetrics.memTotalKb != null
                    ? `${fmtMiBFromKb(hostMetrics.memUsedKb)} / ${fmtMiBFromKb(hostMetrics.memTotalKb)}`
                    : '—'}
                </p>
                <p className="mt-1 text-xs text-white/45">
                  Uso: {hostMetrics.memUsedPct != null ? `${hostMetrics.memUsedPct}%` : '—'}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-3">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-white/35">
                  <HardDrive className="h-3 w-3" strokeWidth={1.75} />
                  Disco {hostMetrics.diskMount}
                </p>
                <p className="mt-2 text-sm font-medium text-white">
                  Livre: {fmtGiBFromKb(hostMetrics.diskAvailKb)}
                </p>
                <p className="mt-1 text-xs text-white/45">
                  Uso: {hostMetrics.diskUsedPct != null ? `${hostMetrics.diskUsedPct}%` : '—'}
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-white/45">Carregando métricas…</p>
          )}

          {tsErr ? <p className="mt-2 text-sm text-amber-200">{tsErr}</p> : null}
          <p className="mt-2 text-[10px] leading-snug text-white/40">
            Amostra automática a cada 1 min (SSH); retenção ~10 dias. &quot;Atualizar agora&quot; força uma amostra
            deste host.
          </p>
          {tsLoading && tsSamples.length === 0 ? (
            <p className="mt-2 flex items-center gap-2 text-xs text-white/45">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              A carregar série temporal…
            </p>
          ) : tsSamples.length === 0 ? (
            <p className="mt-2 rounded-lg border border-white/[0.06] bg-black/15 px-2.5 py-1.5 text-xs text-white/45">
              Sem pontos neste período — aguarde o job de 1 min ou &quot;Atualizar agora&quot;.
            </p>
          ) : (
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-x-3 md:gap-y-2">
              <div className="min-w-0">
                <p className="mb-0.5 text-[10px] font-medium text-white/50">CPU (load 1m)</p>
                <div className="h-[7.5rem] w-full min-w-0 rounded-lg border border-white/[0.06] bg-black/25 px-0.5 py-0.5">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={metricChartRows} margin={CHART_M_TIGHT}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="tick"
                        tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }}
                        interval="preserveStartEnd"
                        minTickGap={20}
                      />
                      <YAxis tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }} width={30} />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 10 }} />
                      <Line
                        type="monotone"
                        dataKey="load1"
                        name="Load 1m"
                        stroke="#a78bfa"
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="min-w-0">
                <p className="mb-0.5 text-[10px] font-medium text-white/50">RAM e disco (%)</p>
                <div className="h-[7.5rem] w-full min-w-0 rounded-lg border border-white/[0.06] bg-black/25 px-0.5 py-0.5">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={metricChartRows} margin={CHART_M_LEGEND}>
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
                      <XAxis
                        dataKey="tick"
                        tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }}
                        interval="preserveStartEnd"
                        minTickGap={20}
                      />
                      <YAxis
                        tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }}
                        width={28}
                        domain={[0, 100]}
                      />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 10 }} />
                      <Legend
                        wrapperStyle={{ fontSize: 9, paddingTop: 0, lineHeight: 1.1 }}
                        formatter={(v) => <span className="text-white/65">{v}</span>}
                      />
                      <Line
                        type="monotone"
                        dataKey="memUsedPct"
                        name="RAM %"
                        stroke="#A78BFA"
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls
                      />
                      <Line
                        type="monotone"
                        dataKey="diskUsedPct"
                        name="Disco %"
                        stroke="#fbbf24"
                        strokeWidth={1.5}
                        dot={false}
                        connectNulls
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              {server.engine === 'unbound' ? (
                <>
                  <div className="min-w-0">
                    <p className="mb-0.5 text-[10px] font-medium text-white/50">
                      Unbound — consultas (<code className="text-white/45">stats_noreset</code>)
                    </p>
                    <div className="h-[7.5rem] w-full min-w-0 rounded-lg border border-white/[0.06] bg-black/25 px-0.5 py-0.5">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={metricChartRows} margin={CHART_M_TIGHT}>
                          <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
                          <XAxis
                            dataKey="tick"
                            tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }}
                            interval="preserveStartEnd"
                            minTickGap={20}
                          />
                          <YAxis tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }} width={34} />
                          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 10 }} />
                          <Line
                            type="monotone"
                            dataKey="unboundQueries"
                            name="Consultas"
                            stroke="#34d399"
                            strokeWidth={1.5}
                            dot={false}
                            connectNulls
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="mb-0.5 text-[10px] font-medium text-white/50">Consultas/s (entre amostras)</p>
                    <div className="h-[7.5rem] w-full min-w-0 rounded-lg border border-white/[0.06] bg-black/25 px-0.5 py-0.5">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={metricChartRows} margin={CHART_M_TIGHT}>
                          <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 3" />
                          <XAxis
                            dataKey="tick"
                            tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }}
                            interval="preserveStartEnd"
                            minTickGap={20}
                          />
                          <YAxis tick={{ fill: 'rgba(255,255,255,0.32)', fontSize: 9 }} width={30} />
                          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} labelStyle={{ color: 'rgba(255,255,255,0.6)', fontSize: 10 }} />
                          <Line
                            type="monotone"
                            dataKey="unboundQps"
                            name="q/s"
                            stroke="#fb7185"
                            strokeWidth={1.5}
                            dot={false}
                            connectNulls
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </>
              ) : (
                <p className="rounded-lg border border-white/[0.06] bg-black/15 px-2 py-1.5 text-[10px] leading-snug text-white/45 md:col-span-2">
                  Gráficos de consultas Unbound só com motor Unbound.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-white/35">Visão operacional</p>
          <button
            type="button"
            disabled={overviewLoading || !server}
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.08] px-2.5 py-1.5 text-xs text-white/60 hover:bg-white/[0.05] disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${overviewLoading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            Atualizar painéis
          </button>
        </div>
        <div className="mt-3 flex min-w-0 flex-col gap-4">
          {server.engine === 'unbound' ? (
            <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" strokeWidth={1.75} />
                <p className="text-sm font-semibold text-white">Unbound — status do serviço</p>
              </div>
              {unboundSvcErr ? (
                <p className="mt-2 text-sm text-amber-200">{unboundSvcErr}</p>
              ) : unboundSvc ? (
                <p
                  className={`mt-3 text-sm font-medium ${
                    unboundSvc.unitActive ? 'text-accent' : 'text-red-300'
                  }`}
                >
                  {unboundSvc.unitActive
                    ? `Ativo (${unboundSvc.activeState})`
                    : `Inativo (${unboundSvc.activeState})`}
                </p>
              ) : (
                <p className="mt-2 text-sm text-white/45">Carregando…</p>
              )}
              <p className="mt-2 text-[11px] text-white/40">
                Detalhes do journal e histórico: aba{' '}
                <Link
                  to={`/servidores/${serverId}/logs`}
                  className="text-accent/90 underline-offset-2 hover:underline"
                >
                  Auditoria
                </Link>
                .
              </p>
            </div>
          ) : server.engine === 'bind9' ? (
            <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" strokeWidth={1.75} />
                <p className="text-sm font-semibold text-white">bind9 — status do serviço</p>
              </div>
              {bindSvcErr ? (
                <p className="mt-2 text-sm text-amber-200">{bindSvcErr}</p>
              ) : bindSvc ? (
                <>
                  <p
                    className={`mt-3 text-sm font-medium ${
                      bindSvc.unitActive ? 'text-accent' : 'text-red-300'
                    }`}
                  >
                    {bindSvc.unitActive
                      ? `Ativo (${bindSvc.activeState})`
                      : `Inativo (${bindSvc.activeState})`}
                  </p>
                  <p className="mt-1 text-[11px] text-white/40">{bindSvc.summary}</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-white/45">Carregando…</p>
              )}
              <p className="mt-2 text-[11px] text-white/40">
                Detalhes do journal: aba{' '}
                <Link
                  to={`/servidores/${serverId}/logs`}
                  className="text-accent/90 underline-offset-2 hover:underline"
                >
                  Auditoria
                </Link>
                . Zonas detectadas: <span className="text-white/70">{bindZoneCount ?? '—'}</span> (
                <Link
                  to={`/servidores/${serverId}/zonas`}
                  className="text-accent/90 underline-offset-2 hover:underline"
                >
                  abrir zonas
                </Link>
                ).
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
              <p className="text-sm text-white/45">
                O estado do serviço DNS é mostrado quando o motor do servidor é Unbound ou bind9.
              </p>
            </div>
          )}

          {server.engine === 'unbound' ? (
            <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ban className="h-4 w-4 text-amber-200/90" strokeWidth={1.75} />
                  <p className="text-sm font-semibold text-white">Sites bloqueados</p>
                </div>
                <Link
                  to={`/servidores/${serverId}/gerenciar`}
                  className="text-[11px] font-medium text-accent/90 hover:text-accent hover:underline"
                >
                  Gerenciar servidor →
                </Link>
              </div>
              <p className="mt-1 text-[11px] text-white/40">
                Entradas <code className="text-white/55">local-zone</code> /{' '}
                <code className="text-white/55">local-data</code> no ficheiro{' '}
                <code className="text-accent/80">{blockPath || '—'}</code> (só leitura aqui; edição em
                Gerenciar servidor).
              </p>
              {blocklistErr ? (
                <p className="mt-2 text-sm text-amber-200">{blocklistErr}</p>
              ) : blocklistLoading ? (
                <p className="mt-3 flex items-center gap-2 text-sm text-white/45">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  A carregar…
                </p>
              ) : blockedDomains.length > 0 ? (
                <ul className="mt-3 max-h-[min(240px,32vh)] space-y-1 overflow-y-auto rounded-lg border border-white/[0.06] bg-black/20 p-2">
                  {blockedDomains.map((d) => (
                    <li
                      key={d}
                      className="truncate rounded-md px-2 py-1 font-mono text-[11px] text-white/80 transition-colors hover:bg-white/[0.06]"
                      title={d}
                    >
                      {d}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-[11px] text-white/40">Nenhum site bloqueado nesta lista.</p>
              )}
            </div>
          ) : null}

          {server.engine === 'bind9' ? (
            <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookMarked className="h-4 w-4 text-purple-300" strokeWidth={1.75} />
                  <p className="text-sm font-semibold text-white">Zonas bind9</p>
                </div>
                <Link
                  to={`/servidores/${serverId}/zonas`}
                  className="text-[11px] font-medium text-accent/90 hover:text-accent hover:underline"
                >
                  Ver zonas →
                </Link>
              </div>
              <p className="mt-1 text-[11px] text-white/40">
                Visualização operacional das zonas definidas em <code className="text-white/55">named.conf</code>{' '}
                e ficheiros auxiliares.
              </p>
              <p className="mt-2 text-sm text-white/70">
                Zonas detectadas agora: <span className="font-semibold text-white">{bindZoneCount ?? '—'}</span>
              </p>
            </div>
          ) : null}

          <div className="min-w-0 rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-purple-300" strokeWidth={1.75} />
              <p className="text-sm font-semibold text-white">Resolução DNS</p>
            </div>
            <p className="mt-1 text-[11px] leading-snug text-white/40">
              Lista base ({profilePaths?.dnsProbeBaseHosts?.length ?? 20} hosts)
              {server.dnsProbeExtraHosts?.length
                ? ` + ${server.dnsProbeExtraHosts.length} extra(s) em Gerenciar servidor`
                : ''}
              . Detalhes e <code className="text-white/55">traceroute</code> em{' '}
              <span className="text-white/55">Gerenciar servidor</span>.
            </p>
            {dnsProbesErr ? (
              <p className="mt-2 text-sm text-amber-200">{dnsProbesErr}</p>
            ) : dnsProbes ? (
              <ul className="mt-3 grid max-h-[min(420px,50vh)] gap-2 overflow-y-auto overscroll-contain pr-0.5 sm:grid-cols-2 xl:grid-cols-3">
                {dnsProbes.map((p) => (
                  <li
                    key={p.host}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] transition-colors hover:bg-white/[0.06] ${
                      p.ok ? 'border-accent/20 bg-accent/5' : 'border-red-500/20 bg-red-500/5'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <p className="min-w-0 truncate font-mono text-white/90">{p.host}</p>
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold ${
                          p.ok ? 'bg-accent/20 text-accent' : 'bg-red-500/20 text-red-200'
                        }`}
                      >
                        {p.ok ? 'OK' : '—'}
                      </span>
                    </div>
                    <p className="mt-0.5 break-all font-mono text-[10px] text-white/45">
                      {p.latencyMs != null ? `${p.latencyMs} ms` : '—'} · {p.answerPreview || '—'}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-white/45">Carregando…</p>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
