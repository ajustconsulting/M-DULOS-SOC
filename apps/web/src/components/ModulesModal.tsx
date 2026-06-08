import { useEffect, useCallback, type ReactElement } from 'react';
import { X, Shield, Globe, Zap, Server, Lock, Database, type LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// ── Module data ───────────────────────────────────────────────────────────────

type ModuleStatus = 'online' | 'dev';

interface Module {
  id: string;
  name: string;
  icon: LucideIcon;
  description: string;
  detail: string;
  status: ModuleStatus;
  statusLabel: string;
  available: boolean;
  actionLabel: string;
  actionHref: string | null;
  accentColor: string;
  glowColor: string;
  borderColor: string;
  bgColor: string;
}

const MODULES: Module[] = [
  {
    id: 'dns', name: 'Módulo DNS', icon: Globe,
    description: 'Gerenciamento e validação de serviços DNS em ambiente SOC.',
    detail: 'Cadastre servidores, monitore latência SSH, valide resolução DNS e gerencie zonas e configurações remotamente.',
    status: 'online', statusLabel: 'Online', available: true,
    actionLabel: 'Acessar módulo', actionHref: '/servidores',
    accentColor: '#22C55E', glowColor: 'rgba(34,197,94,0.25)',
    borderColor: 'rgba(34,197,94,0.35)', bgColor: 'rgba(34,197,94,0.06)',
  },
  {
    id: 'speedtest', name: 'Módulo Speedtest', icon: Zap,
    description: 'Monitoramento e testes de desempenho de rede.',
    detail: 'Realize testes de velocidade programados, compare enlaces e gere relatórios de desempenho por período.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: false,
    actionLabel: 'Em breve', actionHref: null,
    accentColor: '#FACC15', glowColor: 'rgba(250,204,21,0.15)',
    borderColor: 'rgba(250,204,21,0.2)', bgColor: 'rgba(250,204,21,0.04)',
  },
  {
    id: 'siem', name: 'Módulo SIEM', icon: Shield,
    description: 'Centralização e análise de eventos de segurança.',
    detail: 'Correlacione eventos, configure alertas em tempo real e mantenha trilha de auditoria completa do ambiente.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: false,
    actionLabel: 'Em breve', actionHref: null,
    accentColor: '#F97316', glowColor: 'rgba(249,115,22,0.15)',
    borderColor: 'rgba(249,115,22,0.2)', bgColor: 'rgba(249,115,22,0.04)',
  },
  {
    id: 'proxmox', name: 'Módulo Proxmox', icon: Server,
    description: 'Gerenciamento e monitoramento de ambiente virtualizado.',
    detail: 'Controle VMs e containers, acompanhe recursos do cluster e automatize snapshots e backups.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: false,
    actionLabel: 'Em breve', actionHref: null,
    accentColor: '#A78BFA', glowColor: 'rgba(167,139,250,0.15)',
    borderColor: 'rgba(167,139,250,0.2)', bgColor: 'rgba(167,139,250,0.04)',
  },
  {
    id: 'datacenter', name: 'Módulo Datacenter', icon: Database,
    description: 'Gerenciamento físico e lógico de infraestrutura de datacenter.',
    detail: 'Gerencie racks, PDUs, patchings, temperatura, energia e inventário de hardware do datacenter.',
    status: 'online', statusLabel: 'Online', available: true,
    actionLabel: 'Acessar módulo', actionHref: '/datacenter',
    accentColor: '#22D3EE', glowColor: 'rgba(34,211,238,0.15)',
    borderColor: 'rgba(34,211,238,0.2)', bgColor: 'rgba(34,211,238,0.04)',
  },
];

// ── Module Card ───────────────────────────────────────────────────────────────

function ModuleCard({ mod, onClose }: { mod: Module; onClose: () => void }): ReactElement {
  const navigate = useNavigate();
  const Icon = mod.icon;

  const handleAction = () => {
    if (!mod.actionHref) return;
    onClose();
    void navigate(mod.actionHref);
  };

  return (
    <div
      style={{
        background: mod.bgColor,
        border: `1px solid ${mod.borderColor}`,
        borderRadius: 20,
        padding: '1.5rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        transition: 'all 0.25s ease',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={e => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = `0 8px 32px ${mod.glowColor}, inset 0 1px 0 rgba(255,255,255,0.06)`;
        (e.currentTarget as HTMLDivElement).style.transform = 'translateY(-2px)';
      }}
      onMouseLeave={e => {
        (e.currentTarget as HTMLDivElement).style.boxShadow = 'none';
        (e.currentTarget as HTMLDivElement).style.transform = 'translateY(0)';
      }}
    >
      {/* Top glow accent */}
      <div style={{ position: 'absolute', top: 0, left: 24, right: 24, height: 1, background: `linear-gradient(90deg, transparent, ${mod.accentColor}60, transparent)` }} />

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 48, height: 48, borderRadius: 14, flexShrink: 0,
          background: `${mod.accentColor}18`,
          border: `1px solid ${mod.accentColor}35`,
          boxShadow: `0 0 20px ${mod.glowColor}`,
        }}>
          <Icon style={{ color: mod.accentColor, width: 22, height: 22 }} strokeWidth={1.75} />
        </div>

        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          borderRadius: 99, padding: '3px 10px',
          background: mod.status === 'online' ? 'rgba(34,197,94,0.1)' : 'rgba(250,204,21,0.08)',
          border: `1px solid ${mod.status === 'online' ? 'rgba(34,197,94,0.3)' : 'rgba(250,204,21,0.2)'}`,
        }}>
          <div style={{
            width: 6, height: 6, borderRadius: '50%',
            background: mod.accentColor,
            boxShadow: `0 0 6px ${mod.accentColor}`,
            animation: mod.status === 'online' ? 'neon-pulse 2s ease-in-out infinite' : 'none',
          }} />
          <span style={{ fontSize: 10, fontWeight: 700, color: mod.accentColor, letterSpacing: '0.05em' }}>
            {mod.statusLabel}
          </span>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>
        <h3 style={{ margin: '0 0 6px', fontSize: '1.05rem', fontWeight: 800, color: '#fff' }}>
          {mod.name}
        </h3>
        <p style={{ margin: '0 0 8px', fontSize: 13, color: 'rgba(255,255,255,0.5)', lineHeight: 1.55 }}>
          {mod.description}
        </p>
        <p style={{ margin: 0, fontSize: 12, color: 'rgba(255,255,255,0.35)', lineHeight: 1.55 }}>
          {mod.detail}
        </p>
      </div>

      {/* Action */}
      {mod.available ? (
        <button
          type="button"
          onClick={handleAction}
          style={{
            width: '100%', padding: '10px 16px', borderRadius: 12,
            background: 'linear-gradient(135deg,#7C3AED,#2563EB)',
            border: '1px solid rgba(167,139,250,0.35)',
            boxShadow: '0 4px 16px rgba(124,58,237,0.35)',
            color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 6px 24px rgba(124,58,237,0.6)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-1px)'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 16px rgba(124,58,237,0.35)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)'; }}
        >
          <Globe style={{ width: 14, height: 14 }} strokeWidth={2} />
          {mod.actionLabel}
        </button>
      ) : (
        <div style={{
          width: '100%', padding: '10px 16px', borderRadius: 12,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.07)',
          color: 'rgba(255,255,255,0.25)', fontSize: 13, fontWeight: 600,
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
          cursor: 'not-allowed',
        }}>
          <Lock style={{ width: 13, height: 13 }} strokeWidth={2} />
          {mod.actionLabel}
        </div>
      )}
    </div>
  );
}

// ── Modal ─────────────────────────────────────────────────────────────────────

interface ModulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function ModulesModal({ open, onClose }: ModulesModalProps): ReactElement | null {
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, handleKey]);

  if (!open) return null;

  return (
    <>
      {/* ── Styles injected ── */}
      <style>{`
        @keyframes modal-backdrop-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes modal-panel-in {
          from { opacity: 0; transform: scale(0.93) translateY(24px); }
          to   { opacity: 1; transform: scale(1)    translateY(0);    }
        }
        .modal-backdrop { animation: modal-backdrop-in 0.22s ease both; }
        .modal-panel    { animation: modal-panel-in 0.28s cubic-bezier(0.25,1,0.5,1) both; }
      `}</style>

      {/* ── Overlay ── */}
      <div
        className="modal-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, zIndex: 9000,
          background: 'rgba(3,4,12,0.82)',
          backdropFilter: 'blur(14px) saturate(1.4)',
          WebkitBackdropFilter: 'blur(14px) saturate(1.4)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '1rem',
        }}
      >
        {/* ── Panel ── */}
        <div
          className="modal-panel"
          onClick={e => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="Módulos SOC"
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 900,
            maxHeight: '90vh',
            overflowY: 'auto',
            background: 'rgba(7,8,20,0.96)',
            backdropFilter: 'blur(32px) saturate(1.8)',
            WebkitBackdropFilter: 'blur(32px) saturate(1.8)',
            border: '1px solid rgba(124,58,237,0.28)',
            borderTop: '1px solid rgba(167,139,250,0.45)',
            borderRadius: 28,
            boxShadow: '0 32px 100px rgba(0,0,0,0.9), 0 0 80px rgba(124,58,237,0.1), inset 0 1px 0 rgba(167,139,250,0.12)',
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(124,58,237,0.4) transparent',
          }}
        >
          {/* Top glow strip */}
          <div style={{ position: 'absolute', top: 0, left: 40, right: 40, height: 1, background: 'linear-gradient(90deg, transparent, rgba(167,139,250,0.7), transparent)' }} />

          {/* ── Header ── */}
          <div style={{ padding: '1.75rem 1.75rem 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              {/* Icon */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 48, height: 48, borderRadius: 14, flexShrink: 0,
                background: 'linear-gradient(135deg,rgba(124,58,237,0.3),rgba(37,99,235,0.2))',
                border: '1px solid rgba(124,58,237,0.5)',
                boxShadow: '0 0 24px rgba(124,58,237,0.3)',
              }}>
                <Shield style={{ color: '#A78BFA', width: 22, height: 22 }} strokeWidth={1.75} />
              </div>

              <div>
                <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#fff', lineHeight: 1.2,
                  background: 'linear-gradient(135deg,#fff 0%,#A78BFA 50%,#22D3EE 100%)',
                  WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                }}>
                  Módulos SOC
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 13, color: 'rgba(167,139,250,0.55)' }}>
                  Central de gerenciamento de infraestrutura
                </p>
              </div>
            </div>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 36, height: 36, borderRadius: 10, flexShrink: 0,
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.45)',
                cursor: 'pointer', transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(239,68,68,0.12)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(239,68,68,0.3)';
                (e.currentTarget as HTMLButtonElement).style.color = '#fca5a5';
              }}
              onMouseLeave={e => {
                (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.05)';
                (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,255,255,0.1)';
                (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.45)';
              }}
            >
              <X style={{ width: 16, height: 16 }} strokeWidth={2.5} />
            </button>
          </div>

          {/* ── Divider ── */}
          <div style={{ margin: '1.25rem 1.75rem', height: 1, background: 'linear-gradient(90deg, transparent, rgba(124,58,237,0.3), transparent)' }} />

          {/* ── Stats bar ── */}
          <div style={{ padding: '0 1.75rem', display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, borderRadius: 99, padding: '4px 12px', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.25)' }}>
              <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" /> <span className="font-medium text-emerald-500">2</span> <span className="text-emerald-500/80 text-[11px] font-bold">Online</span></div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, borderRadius: 99, padding: '4px 12px', background: 'rgba(250,204,21,0.07)', border: '1px solid rgba(250,204,21,0.2)' }}>
              <div className="flex items-center gap-1.5"><div className="h-2 w-2 rounded-full bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.6)]" /> <span className="font-medium text-yellow-400">3</span> <span className="text-yellow-400/80 text-[11px] font-bold">Em desenvolvimento</span></div>
            </div>
          </div>

          {/* ── Module Cards Grid ── */}
          <div style={{
            padding: '1.25rem 1.75rem 1.75rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))',
            gap: 16,
          }}>
            {MODULES.map(mod => (
              <ModuleCard key={mod.id} mod={mod} onClose={onClose} />
            ))}
          </div>

          {/* ── Footer ── */}
          <div style={{ padding: '1rem 1.75rem 1.5rem', borderTop: '1px solid rgba(124,58,237,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>
              AJUST Consulting · MÓDULOS SOC v2.0
            </p>
            <p style={{ margin: 0, fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>
              Pressione <kbd style={{ padding: '1px 6px', borderRadius: 5, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', fontSize: 10 }}>ESC</kbd> para fechar
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
