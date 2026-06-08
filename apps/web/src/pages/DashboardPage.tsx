import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { ModuleCarousel } from '../components/ModuleCarousel';
import {
  Server,
  Cpu,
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
        background: 'rgba(7, 8, 20, 0.72)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(124,58,237,0.18)',
        boxShadow: '0 8px 32px rgba(0,0,0,0.45)',
      }}
    >
      {children}
    </div>
  );
}

function SectionTitle({ icon: Icon, label }: { icon: typeof Server; label: string }): ReactElement {
  return (
    <div className="mb-4 flex items-center gap-2.5">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: 'rgba(124,58,237,0.15)', color: '#A78BFA' }}>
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
            stroke="rgba(124,58,237,0.12)"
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
      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'rgba(167,139,250,0.5)' }}>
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
  return '#22D3EE';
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
    <div className="p-6 overflow-y-auto h-full w-full">
      <div className="space-y-6" style={{ paddingBottom: '1.5rem' }}>

      {/* ── HERO ── */}
      <div
        className="relative overflow-hidden"
        style={{
          background: 'rgba(9,11,26,0.75)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(124,58,237,0.2)',
          borderTop: '1px solid rgba(167,139,250,0.3)',
          borderRadius: 24,
          padding: '2.5rem 2rem',
          boxShadow: '0 12px 40px rgba(0,0,0,0.5), inset 0 1px 0 rgba(167,139,250,0.08)',
        }}
      >
        {/* Decorative glow blobs */}
        <div style={{ position:'absolute', top:'-40%', right:'-5%', width:'35%', height:'200%', background:'radial-gradient(circle, rgba(124,58,237,0.12) 0%, transparent 70%)', pointerEvents:'none' }} />
        <div style={{ position:'absolute', bottom:'-30%', left:'30%', width:'25%', height:'150%', background:'radial-gradient(circle, rgba(34,211,238,0.07) 0%, transparent 70%)', pointerEvents:'none' }} />
        {/* Top accent line */}
        <div style={{ position:'absolute', top:0, left:32, right:32, height:1, background:'linear-gradient(90deg, transparent, rgba(167,139,250,0.5), transparent)' }} />

        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:'2rem', flexWrap:'wrap', position:'relative' }}>
          <div style={{ maxWidth: 520 }}>
            <div style={{ display:'inline-flex', alignItems:'center', gap:8, borderRadius:99, padding:'4px 14px', marginBottom:16, background:'rgba(124,58,237,0.1)', border:'1px solid rgba(124,58,237,0.3)' }}>
              <div style={{ width:7, height:7, borderRadius:'50%', background:'#22C55E', boxShadow:'0 0 6px #22C55E' }} />
              <span style={{ fontSize:10, fontWeight:700, color:'#4ADE80', letterSpacing:'0.08em' }}>MÓDULO DNS OPERACIONAL</span>
            </div>
            <h2 style={{ margin:'0 0 12px', fontSize:'1.65rem', fontWeight:800, color:'#fff', lineHeight:1.25 }}>
              Gerencie seus módulos de{' '}
              <span style={{ background:'linear-gradient(135deg,#A78BFA,#22D3EE)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>
                infraestrutura
              </span>{' '}em um só lugar
            </h2>
            <p style={{ margin:'0 0 24px', fontSize:14, color:'rgba(255,255,255,0.5)', lineHeight:1.65 }}>
              Acompanhe o status, disponibilidade e acesso aos módulos operacionais do SOC.
            </p>

          </div>

          {/* Decorative abstract SVG */}
          <div className="animate-float" style={{ flexShrink:0, opacity:0.65 }}>
            <svg width="160" height="160" viewBox="0 0 160 160" fill="none">
              <circle cx="80" cy="80" r="60" stroke="rgba(124,58,237,0.25)" strokeWidth="1"/>
              <circle cx="80" cy="80" r="44" stroke="rgba(37,99,235,0.2)" strokeWidth="1" strokeDasharray="4 4"/>
              <circle cx="80" cy="80" r="28" stroke="rgba(34,211,238,0.3)" strokeWidth="1.5"/>
              <circle cx="80" cy="80" r="8" fill="rgba(124,58,237,0.5)"/>
              {[0,60,120,180,240,300].map(deg=>(
                <g key={deg} transform={`rotate(${deg} 80 80)`}>
                  <line x1="80" y1="36" x2="80" y2="52" stroke="rgba(167,139,250,0.4)" strokeWidth="1.5" strokeLinecap="round"/>
                  <circle cx="80" cy="34" r="3" fill="rgba(124,58,237,0.7)"/>
                </g>
              ))}
              {[30,90,150,210,270,330].map(deg=>(
                <line key={deg} x1={80+44*Math.cos(deg*Math.PI/180)} y1={80+44*Math.sin(deg*Math.PI/180)} x2={80+60*Math.cos(deg*Math.PI/180)} y2={80+60*Math.sin(deg*Math.PI/180)} stroke="rgba(34,211,238,0.25)" strokeWidth="1" strokeLinecap="round"/>
              ))}
            </svg>
          </div>
        </div>
      </div>

      {/* ── MODULE CAROUSEL ── */}
      <div
        style={{
          background: 'rgba(9,11,26,0.65)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(124,58,237,0.15)',
          borderRadius: 24,
          padding: '1.75rem',
          boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
        }}
      >
        <ModuleCarousel />
      </div>

      {/* ── App Resources ── */}
      <GlassCard>
        <SectionTitle icon={Cpu} label="Recursos do servidor da aplicação" />
        {loading && !app ? (
          <p className="text-sm" style={{ color: 'rgba(255,255,255,0.35)' }}>Carregando métricas…</p>
        ) : (
          <div className="space-y-5">
            {/* 4 metric tiles */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {/* RAM */}
              <div className="flex flex-col items-center gap-3 rounded-2xl p-4" style={{ background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.14)' }}>
                <CircleGauge pct={memPct} size={96} color={gaugeColor(memPct)} label="" value={app ? `${app.memUsedPct}%` : '—'} />
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(167,139,250,0.65)' }}>Memória RAM</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Uso atual</p>
                </div>
              </div>

              {/* CPU Load */}
              <div className="flex flex-col items-center gap-3 rounded-2xl p-4" style={{ background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.14)' }}>
                <CircleGauge pct={loadPct} size={96} color={gaugeColor(loadPct)} label="" value={app ? String(app.load1) : '—'} />
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(167,139,250,0.65)' }}>CPU</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>{app ? `${app.cpuCount} núcleos` : '—'}</p>
                </div>
              </div>

              {/* CPU count */}
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl p-4" style={{ background: 'rgba(124,58,237,0.05)', border: '1px solid rgba(124,58,237,0.14)', minHeight: 160 }}>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: 'rgba(124,58,237,0.15)', boxShadow: '0 0 20px rgba(124,58,237,0.18)' }}>
                  <span className="text-2xl font-black" style={{ color: '#A78BFA' }}>{app?.cpuCount ?? '—'}</span>
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(167,139,250,0.65)' }}>Núcleos CPU</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Processadores</p>
                </div>
              </div>

              {/* Uptime */}
              <div className="flex flex-col items-center justify-center gap-2 rounded-2xl p-4" style={{ background: 'rgba(34,211,238,0.04)', border: '1px solid rgba(34,211,238,0.12)', minHeight: 160 }}>
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl" style={{ background: 'rgba(34,211,238,0.1)', boxShadow: '0 0 20px rgba(34,211,238,0.12)' }}>
                  <span className="text-lg font-black leading-tight text-center" style={{ color: '#22D3EE' }}>{app ? formatUptime(app.uptimeSec) : '—'}</span>
                </div>
                <div className="text-center">
                  <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'rgba(34,211,238,0.65)' }}>Uptime</p>
                  <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.4)' }}>Tempo online</p>
                </div>
              </div>
            </div>


            {/* ── Sparklines ── */}
            <div className="grid gap-3 sm:grid-cols-2">
              {/* RAM chart */}
              <div className="rounded-2xl px-4 py-3" style={{ background: 'rgba(7,8,20,0.6)', border: '1px solid rgba(124,58,237,0.12)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <HardDrive className="h-3.5 w-3.5" style={{ color: gaugeColor(memPct) }} strokeWidth={2} />
                    <span className="text-[11px] font-semibold text-white/60">RAM — histórico da sessão</span>
                  </div>
                  <span className="text-xs font-bold" style={{ color: gaugeColor(memPct) }}>
                    {app?.memUsedPct ?? '—'}%
                  </span>
                </div>
                <WideSpark history={memHistory.current} color={gaugeColor(memPct)} />
              </div>

              {/* Load chart */}
              <div className="rounded-2xl px-4 py-3" style={{ background: 'rgba(7,8,20,0.6)', border: '1px solid rgba(124,58,237,0.12)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="h-3.5 w-3.5" style={{ color: gaugeColor(loadPct) }} strokeWidth={2} />
                    <span className="text-[11px] font-semibold text-white/60">CPU — histórico da sessão</span>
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
      </div>
    </div>
  );
}
