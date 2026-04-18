import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MetricCard } from '../components/MetricCard';
import { Activity, AlertTriangle, Cpu, Globe2, ShieldBan, Siren } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type Summary = {
  serverCount: number;
  aggregates: {
    totalUnboundQueries: number;
    avgLoad1: number | null;
    avgMemUsedPct: number | null;
    hostsWithSshError: number;
  };
  appResources: {
    load1: number;
    memUsedPct: number;
    rssMb: number;
    cpuCount: number;
    uptimeSec: number;
  };
  servers: Array<{
    id: string;
    name: string;
    host: string;
    engine: string;
    load1: number | null;
    memUsedPct: number | null;
    uptimeSec: number | null;
    unboundQueries: number | null;
    unboundFailed: boolean | null;
    error: string | null;
  }>;
  chart: Array<{ name: string; queries: number; load: number }>;
  topUnboundServers: Array<{ id: string; name: string; host: string; queries: number }>;
  topBlockedSites: Array<{ domain: string; hits: number }>;
  failedUnboundServers: Array<{ id: string; name: string; host: string }>;
};

export function DashboardPage(): ReactElement {
  const { token } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await apiFetch<Summary>('/api/dashboard/summary', { token });
        if (!cancelled) setData(s);
      } catch (e) {
        if (!cancelled) setErr(e instanceof Error ? e.message : 'Falha ao carregar métricas');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const topUnboundChart = useMemo(
    () =>
      (data?.topUnboundServers ?? []).map((s) => ({
        name: s.name.length > 16 ? `${s.name.slice(0, 14)}…` : s.name,
        queries: s.queries,
      })),
    [data?.topUnboundServers],
  );
  const topUnbound = data?.topUnboundServers[0];

  return (
    <div className="space-y-4">
      {err ? (
        <p className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
          {err} — verifique SSH e permissões nos servidores.
        </p>
      ) : null}
      {loading ? (
        <p className="text-sm text-white/45">Coletando métricas via SSH…</p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
        <MetricCard
          icon={Cpu}
          label="Recursos da aplicação"
          value={data ? `${data.appResources.memUsedPct}% RAM` : '—'}
          hint={data ? `Load ${data.appResources.load1} · RSS ${data.appResources.rssMb} MB` : 'Host da app'}
          iconClass="bg-fuchsia-500/15 text-fuchsia-200"
        />
        <MetricCard
          icon={Activity}
          label="Top consultas Unbound"
          value={topUnbound ? String(topUnbound.queries) : '—'}
          hint={topUnbound ? topUnbound.name : 'Sem dados de consultas'}
          trend={topUnbound ? topUnbound.host : undefined}
          valueClassName="text-[22px]"
        />
        <MetricCard
          icon={Globe2}
          label="Servidores cadastrados"
          value={data ? String(data.serverCount) : '—'}
          hint="Cadastro local"
          iconClass="bg-violet-500/15 text-violet-200"
        />
        <MetricCard
          icon={Activity}
          label="Carga média (1 min)"
          value={data?.aggregates.avgLoad1 != null ? String(data.aggregates.avgLoad1) : '—'}
          hint="/proc/loadavg"
          iconClass="bg-sky-500/15 text-sky-200"
        />
        <MetricCard
          icon={AlertTriangle}
          label="Hosts com erro SSH"
          value={data ? String(data.aggregates.hostsWithSshError) : '—'}
          hint="Falha na última coleta deste painel"
          iconClass="bg-amber-500/15 text-amber-200"
        />
        <MetricCard
          icon={Siren}
          label="Unbound com status failed"
          value={data ? String(data.failedUnboundServers.length) : '—'}
          hint="Hosts unbound com systemd is-failed=failed"
          iconClass="bg-red-500/15 text-red-200"
        />
      </div>

      <div className="grid gap-3 xl:grid-cols-3">
        <div className="rounded-xl border border-white/[0.06] bg-surface-card p-4 shadow-card xl:col-span-2">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-white/55">Top servidores com mais consultas Unbound</p>
              <p className="mt-1 text-lg font-semibold text-white">Ranking (Top 10)</p>
              <p className="mt-1 text-xs text-white/40">Ordenado por total de consultas no Unbound.</p>
            </div>
          </div>
          <div className="mt-3 h-52 w-full">
            {topUnboundChart.some((c) => c.queries > 0) ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topUnboundChart} margin={{ top: 10, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'rgba(255,255,255,0.35)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#1F2128',
                      border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 12,
                      color: '#fff',
                    }}
                  />
                  <Bar dataKey="queries" fill="#A0F3E0" radius={[6, 6, 0, 0]} name="Consultas" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-white/40">
                Nenhum dado de consultas disponível nesta coleta.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
          <div className="flex items-center gap-2">
            <ShieldBan className="h-4 w-4 text-amber-100" />
            <p className="text-sm font-medium text-white/60">Top sites bloqueados</p>
          </div>
          <p className="mt-1 text-xs text-white/40">Top 20 por quantidade de servidores com o domínio bloqueado.</p>
          <ul className="mt-2.5 max-h-[320px] space-y-1 overflow-y-auto text-xs">
            {(data?.topBlockedSites ?? []).length === 0 ? (
              <li className="rounded-lg bg-white/[0.03] px-3 py-2 text-white/45">Sem bloqueios agregados.</li>
            ) : (
              (data?.topBlockedSites ?? []).map((row, idx) => (
                <li
                  key={row.domain}
                  className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-1.5 text-white/80"
                >
                  <span className="truncate font-mono text-[11px]">
                    {idx + 1}. {row.domain}
                  </span>
                  <span className="shrink-0 text-[11px] text-accent">{row.hits} srv</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-white/60">Servidores com Unbound failed</p>
          <span className="rounded-md border border-red-400/25 bg-red-500/10 px-2 py-0.5 text-xs text-red-200">
            {data?.failedUnboundServers.length ?? 0}
          </span>
        </div>
        {(data?.failedUnboundServers ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-white/45">Nenhum servidor com status failed nesta coleta.</p>
        ) : (
          <ul className="mt-2.5 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {data?.failedUnboundServers.map((s) => (
              <li
                key={s.id}
                className="rounded-lg border border-red-400/20 bg-red-500/10 px-3 py-2 text-xs text-red-100"
              >
                <p className="font-medium">{s.name}</p>
                <p className="mt-0.5 font-mono text-[11px] text-red-100/80">{s.host}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <p className="text-sm font-medium text-white/60">Recursos detalhados do servidor da aplicação</p>
        {data ? (
          <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-lg bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] text-white/40">Load 1m</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{data.appResources.load1}</p>
            </div>
            <div className="rounded-lg bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] text-white/40">RAM usada</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{data.appResources.memUsedPct}%</p>
            </div>
            <div className="rounded-lg bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] text-white/40">RSS Node</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{data.appResources.rssMb} MB</p>
            </div>
            <div className="rounded-lg bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] text-white/40">CPUs</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{data.appResources.cpuCount}</p>
            </div>
            <div className="rounded-lg bg-white/[0.04] px-3 py-2">
              <p className="text-[10px] text-white/40">Uptime host app</p>
              <p className="mt-0.5 text-sm font-semibold text-white">
                {Math.floor(data.appResources.uptimeSec / 3600)}h
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-white/45">Sem dados de recursos.</p>
        )}
      </div>
    </div>
  );
}
