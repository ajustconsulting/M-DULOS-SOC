import { useCallback, useEffect, useState, type ReactElement } from 'react';
import {
  AlertTriangle,
  Server,
  Wifi,
  WifiOff,
  Globe,
  GlobeLock,
  CheckCircle2,
  XCircle,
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


type DashboardData = {
  ready: boolean;
  builtAt: string | null;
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

// ─── Page ────────────────────────────────────────────────────────────────────

export function DnsDashboardPage(): ReactElement {
  const { token } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);

  const fetchData = useCallback(async () => {
    const d = await apiFetch<DashboardData>('/api/dashboard/summary', { token });
    setData(d);
  }, [token]);

  useEffect(() => {
    (async () => {
      try { await fetchData(); } catch { /* silent */ }
    })();
    const timer = setInterval(() => { void fetchData().catch(() => {}); }, 60_000);
    return () => { clearInterval(timer); };
  }, [fetchData]);

  return (
    <div className="space-y-4" style={{ paddingBottom: '1.5rem' }}>
      <h2 style={{ margin:'0 0 12px', fontSize:'1.65rem', fontWeight:800, color:'#fff', lineHeight:1.25 }}>
        Visão Geral do{' '}
        <span style={{ background:'linear-gradient(135deg,#A78BFA,#22D3EE)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', backgroundClip:'text' }}>
          Módulo DNS
        </span>
      </h2>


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
