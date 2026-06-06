import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  Server,
  Wifi,
  WifiOff,
  Globe,
  GlobeLock,
  Cpu,
  CheckCircle2,
  XCircle,
  HardDrive,
  Activity,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

// ─── Types ──────────────────────────────────────────────────────────────────

type ServerSnapshot = {
  id: string;
  name: string;
  host: string;
  engine: string;
  load1: number | null;
  memUsedPct: number | null;
  diskUsedPct: number | null;
  uptimeSec: number | null;
  unboundQueries: number | null;
  unboundQps: number | null;
  load1_24h_peak: number | null;
  mem_24h_peak: number | null;
  queries_24h_total: number | null;
  lastSshOk: boolean | null;
  lastDnsResolutionOk: boolean | null;
  lastDnsResolutionError: string | null;
  lastSSHError: string | null;
  collectedAt: string | null;
};

type AppResources = {
  load1: number;
  memUsedPct: number;
  rssMb: number;
  cpuCount: number;
  uptimeSec: number;
};

type DashboardData = {
  ready: boolean;
  builtAt: string | null;
  appResources: AppResources;
  servers: ServerSnapshot[];
  hostsWithSshError: ServerSnapshot[];
  hostsWithDnsError: ServerSnapshot[];
  topResourceServers: ServerSnapshot[];
  topQueriesServers: ServerSnapshot[];
  serverCount: number;
};

// ─── Shared card wrapper ─────────────────────────────────────────────────────

function GlassCard({ children, className = '' }: { children: React.ReactNode; className?: string }): ReactElement {
  return (
    <div
      className={`rounded-2xl p-5 ${className}`}
      style={{
        background: 'rgba(5, 13, 30, 0.6)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(56,189,248,0.1)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
      }}
    >
      {children}
    </div>
  );
}

function SectionTitle({ icon: Icon, label }: { icon: typeof Server; label: string }): ReactElement {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: 'rgba(56,189,248,0.12)', color: '#38bdf8' }}>
        <Icon className="h-3.5 w-3.5" strokeWidth={2} />
      </div>
      <p className="text-sm font-semibold text-white/80">{label}</p>
    </div>
  );
}

// ─── Circular gauge ──────────────────────────────────────────────────────────

function CircleGauge({ pct, size = 88, color, label, value }: {
  pct: number;
  size?: number;
  color: string;
  label: string;
  value: string;
}): ReactElement {
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" style={{ display: 'block' }}>
          {/* Track */}
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke="rgba(56,189,248,0.08)"
            strokeWidth={8}
          />
          {/* Progress */}
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke={color}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={`${circ}`}
            strokeDashoffset={offset}
            style={{ transition: 'stroke-dashoffset 0.8s ease, stroke 0.3s ease', filter: `drop-shadow(0 0 6px ${color}60)` }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-bold" style={{ color }}>{value}</span>
        </div>
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'rgba(56,189,248,0.5)' }}>
        {label}
      </span>
    </div>
  );
}

// ─── Full-width sparkline ────────────────────────────────────────────────────

function WideSpark({ history, color }: { history: number[]; color: string }): ReactElement {
  const H = 48;
  const gradId = `ws-${color.replace('#', '')}`;
  if (history.length < 2) {
    return (
      <div
        className="w-full rounded-lg"
        style={{ height: H, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.04)' }}
      />
    );
  }
  const max = Math.max(...history, 0.01);
  const W = 1000; // viewBox units — scales to 100% width
  const pad = 4;
  const pts = history.map((v, i) => {
    const x = pad + (i / (history.length - 1)) * (W - pad * 2);
    const y = pad + ((1 - v / max) * (H - pad * 2));
    return `${x},${y}`;
  });
  const linePath = `M${pts.join(' L')}`;
  const areaPath = `${linePath} L${W - pad},${H} L${pad},${H} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      style={{ width: '100%', height: H, display: 'block', borderRadius: 8, overflow: 'hidden' }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <rect width={W} height={H} fill="rgba(0,0,0,0.15)" />
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
        style={{ filter: `drop-shadow(0 0 4px ${color}80)` }}
      />
      {/* Last value dot */}
      <circle cx={W - pad} cy={pts[pts.length - 1].split(',')[1]} r="4"
        fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }}
      />
    </svg>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h`;
  return `${h}h`;
}

function gaugeColor(pct: number): string {
  if (pct > 85) return '#f87171';
  if (pct > 65) return '#fbbf24';
  return '#38bdf8';
}

const MAX_HISTORY = 30;

// ─── Page ────────────────────────────────────────────────────────────────────

export function DashboardPage(): ReactElement {
  const { token } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // Rolling history for sparklines (accumulated from polls)
  const loadHistory = useRef<number[]>([]);
  const memHistory = useRef<number[]>([]);
  const [, forceRender] = useState(0);

  const fetchData = useCallback(async () => {
    const d = await apiFetch<DashboardData>('/api/dashboard/summary', { token });
    setData(d);
    // Append to history for sparklines
    const r = d.appResources;
    if (r) {
      loadHistory.current = [...loadHistory.current, r.load1].slice(-MAX_HISTORY);
      memHistory.current = [...memHistory.current, r.memUsedPct].slice(-MAX_HISTORY);
      forceRender((n) => n + 1);
    }
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try { await fetchData(); } catch { /* silent */ }
      finally { if (!cancelled) setLoading(false); }
    })();
    const timer = setInterval(() => { void fetchData().catch(() => {}); }, 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [fetchData]);

  const app = data?.appResources;
  const memPct = app?.memUsedPct ?? 0;
  const loadPct = app ? Math.min(100, (app.load1 / (app.cpuCount || 1)) * 100) : 0;

  return (
    <div className="space-y-4" style={{ paddingBottom: '1.5rem' }}>

      {/* ── 1. App Resources ─── */}
      <GlassCard>
        <SectionTitle icon={Cpu} label="Recursos do servidor da aplicação" />

        {loading && !app ? (
          <p className="text-sm" style={{ color: 'rgba(255,255,255,0.35)' }}>Carregando métricas…</p>
        ) : (
          <div className="space-y-5">
            {/* ── 4 metric tiles ── */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {/* RAM */}
              <div
                className="flex flex-col items-center gap-3 rounded-2xl p-4"
                style={{ background: 'rgba(56,189,248,0.05)', border: '1px solid rgba(56,189,248,0.1)' }}
              >
                <CircleGauge
                  pct={memPct}
                  size={96}
                  color={gaugeColor(memPct)}
                  label=""
                  value={app ? `${app.memUsedPct}%` : '—'}
                />
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(56,189,248,0.55)' }}>Memória RAM</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Uso atual</p>
                </div>
              </div>

              {/* CPU / Load */}
              <div
                className="flex flex-col items-center gap-3 rounded-2xl p-4"
                style={{ background: 'rgba(56,189,248,0.05)', border: '1px solid rgba(56,189,248,0.1)' }}
              >
                <CircleGauge
                  pct={loadPct}
                  size={96}
                  color={gaugeColor(loadPct)}
                  label=""
                  value={app ? String(app.load1) : '—'}
                />
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(56,189,248,0.55)' }}>CPU</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>
                    {app ? `${app.cpuCount} núcleos` : '—'}
                  </p>
                </div>
              </div>

              {/* CPU count */}
              <div
                className="flex flex-col items-center justify-center gap-2 rounded-2xl p-4"
                style={{ background: 'rgba(56,189,248,0.05)', border: '1px solid rgba(56,189,248,0.1)', minHeight: 160 }}
              >
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl"
                  style={{ background: 'rgba(56,189,248,0.12)', boxShadow: '0 0 20px rgba(56,189,248,0.15)' }}
                >
                  <span className="text-2xl font-black" style={{ color: '#38bdf8' }}>
                    {app?.cpuCount ?? '—'}
                  </span>
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(56,189,248,0.55)' }}>Núcleos CPU</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Processadores</p>
                </div>
              </div>

              {/* Uptime */}
              <div
                className="flex flex-col items-center justify-center gap-2 rounded-2xl p-4"
                style={{ background: 'rgba(167,139,250,0.05)', border: '1px solid rgba(167,139,250,0.12)', minHeight: 160 }}
              >
                <div
                  className="flex h-16 w-16 items-center justify-center rounded-2xl"
                  style={{ background: 'rgba(167,139,250,0.12)', boxShadow: '0 0 20px rgba(167,139,250,0.15)' }}
                >
                  <span className="text-lg font-black leading-tight text-center" style={{ color: '#a78bfa' }}>
                    {app ? formatUptime(app.uptimeSec) : '—'}
                  </span>
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(167,139,250,0.55)' }}>Uptime</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Tempo online</p>
                </div>
              </div>
            </div>

            {/* ── 2 wide sparklines ── */}
            <div className="grid gap-3 sm:grid-cols-2">
              {/* RAM chart */}
              <div className="rounded-2xl px-4 py-3" style={{ background: 'rgba(5,13,30,0.5)', border: '1px solid rgba(56,189,248,0.08)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <HardDrive className="h-3.5 w-3.5" style={{ color: gaugeColor(memPct) }} strokeWidth={2} />
                    <span className="text-[11px] font-semibold text-white/70">RAM — histórico da sessão</span>
                  </div>
                  <span className="text-xs font-bold" style={{ color: gaugeColor(memPct) }}>
                    {app?.memUsedPct ?? '—'}%
                  </span>
                </div>
                <WideSpark history={memHistory.current} color={gaugeColor(memPct)} />
              </div>

              {/* Load chart */}
              <div className="rounded-2xl px-4 py-3" style={{ background: 'rgba(5,13,30,0.5)', border: '1px solid rgba(56,189,248,0.08)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5" style={{ color: gaugeColor(loadPct) }} strokeWidth={2} />
                    <span className="text-[11px] font-semibold text-white/70">CPU — histórico da sessão</span>
                  </div>
                  <span className="text-xs font-bold" style={{ color: gaugeColor(loadPct) }}>
                    {app?.load1 ?? '—'}
                  </span>
                </div>
                <WideSpark history={loadHistory.current} color={gaugeColor(loadPct)} />
              </div>
            </div>
          </div>
        )}
      </GlassCard>


      {/* ── 2. Servers overview ─── */}
      <GlassCard>
        <SectionTitle icon={Server} label={`Visão geral de todos os servidores (${data?.serverCount ?? 0})`} />
        {!data || data.servers.length === 0 ? (
          <p className="text-sm" style={{ color: 'rgba(255,255,255,0.35)' }}>Nenhum servidor cadastrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(56,189,248,0.08)' }}>
                  {['Nome', 'Host', 'Motor', 'CPU', 'RAM', 'SSH', 'DNS', 'Coleta'].map((h) => (
                    <th key={h} className="pb-2.5 pr-4 text-left text-[10px] font-bold uppercase tracking-wider" style={{ color: 'rgba(56,189,248,0.5)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.servers.map((s) => (
                  <tr key={s.id} style={{ borderBottom: '1px solid rgba(56,189,248,0.04)' }}>
                    <td className="py-2.5 pr-4 font-semibold text-white/90">{s.name}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px]" style={{ color: 'rgba(255,255,255,0.45)' }}>{s.host}</td>
                    <td className="py-2.5 pr-4 text-[11px]" style={{ color: 'rgba(56,189,248,0.7)' }}>{s.engine}</td>
                    <td className="py-2.5 pr-4">
                      {s.load1 != null ? (
                        <span className="text-[11px] font-semibold" style={{ color: s.load1 > 2 ? '#f87171' : 'rgba(255,255,255,0.7)' }}>
                          {s.load1.toFixed(2)}
                        </span>
                      ) : <span style={{ color: 'rgba(255,255,255,0.2)' }}>—</span>}
                    </td>
                    <td className="py-2.5 pr-4">
                      {s.memUsedPct != null ? (
                        <span className="text-[11px] font-semibold" style={{ color: s.memUsedPct > 85 ? '#f87171' : 'rgba(255,255,255,0.7)' }}>
                          {s.memUsedPct}%
                        </span>
                      ) : <span style={{ color: 'rgba(255,255,255,0.2)' }}>—</span>}
                    </td>
                    <td className="py-2.5 pr-4">
                      {s.lastSshOk === true
                        ? <span className="flex items-center gap-1 text-[11px]" style={{ color: '#38bdf8' }}><Wifi className="h-3 w-3" />OK</span>
                        : s.lastSshOk === false
                          ? <span className="flex items-center gap-1 text-[11px]" style={{ color: '#f87171' }}><WifiOff className="h-3 w-3" />Erro</span>
                          : <span style={{ color: 'rgba(255,255,255,0.2)' }}>—</span>}
                    </td>
                    <td className="py-2.5 pr-4">
                      {s.lastDnsResolutionOk === true
                        ? <span className="flex items-center gap-1 text-[11px]" style={{ color: '#86efac' }}><Globe className="h-3 w-3" />OK</span>
                        : s.lastDnsResolutionOk === false
                          ? <span className="flex items-center gap-1 text-[11px]" style={{ color: '#fbbf24' }}><GlobeLock className="h-3 w-3" />Falhou</span>
                          : <span style={{ color: 'rgba(255,255,255,0.2)' }}>—</span>}
                    </td>
                    <td className="py-2.5 text-[10px]" style={{ color: 'rgba(255,255,255,0.3)' }}>
                      {s.collectedAt ? new Date(s.collectedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* ── 3. Error rows ─── */}
      <div className="grid gap-4 lg:grid-cols-2">
        <GlassCard>
          <SectionTitle icon={WifiOff} label={`Hosts com erro SSH (${data?.hostsWithSshError.length ?? 0})`} />
          {!data || data.hostsWithSshError.length === 0 ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(34,197,94,0.8)' }}>
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
              Todos os hosts acessíveis via SSH
            </div>
          ) : (
            <div className="space-y-2">
              {data.hostsWithSshError.map((s) => (
                <div key={s.id} className="rounded-xl px-3 py-2.5" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
                  <div className="flex items-center gap-2">
                    <XCircle className="h-4 w-4 shrink-0" style={{ color: '#f87171' }} strokeWidth={2} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white/90">{s.name}</p>
                      <p className="font-mono text-[11px]" style={{ color: 'rgba(255,255,255,0.45)' }}>{s.host}</p>
                    </div>
                  </div>
                  {s.lastSSHError && (
                    <p className="mt-1.5 rounded-lg px-2 py-1 font-mono text-[10px] leading-relaxed" style={{ background: 'rgba(239,68,68,0.1)', color: '#fca5a5' }}>
                      {s.lastSSHError}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </GlassCard>

        <GlassCard>
          <SectionTitle icon={GlobeLock} label={`Hosts com erro DNS (${data?.hostsWithDnsError.length ?? 0})`} />
          {!data || data.hostsWithDnsError.length === 0 ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: 'rgba(34,197,94,0.8)' }}>
              <CheckCircle2 className="h-4 w-4" strokeWidth={2} />
              Resolução DNS OK em todos os hosts
            </div>
          ) : (
            <div className="space-y-2">
              {data.hostsWithDnsError.map((s) => (
                <div key={s.id} className="rounded-xl px-3 py-2.5" style={{ background: 'rgba(251,191,36,0.07)', border: '1px solid rgba(251,191,36,0.2)' }}>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0" style={{ color: '#fbbf24' }} strokeWidth={2} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white/90">{s.name}</p>
                      <p className="font-mono text-[11px]" style={{ color: 'rgba(255,255,255,0.45)' }}>{s.host} · {s.engine}</p>
                    </div>
                  </div>
                  {s.lastDnsResolutionError && (
                    <p className="mt-1.5 rounded-lg px-2 py-1 font-mono text-[10px] leading-relaxed" style={{ background: 'rgba(251,191,36,0.08)', color: '#fde68a' }}>
                      {s.lastDnsResolutionError}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
