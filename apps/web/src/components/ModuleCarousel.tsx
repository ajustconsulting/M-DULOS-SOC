import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, Zap, Shield, Server, Database, ChevronLeft, ChevronRight, Lock } from 'lucide-react';

type ModuleStatus = 'online' | 'dev';

interface Module {
  id: string;
  name: string;
  icon: typeof Globe;
  description: string;
  status: ModuleStatus;
  statusLabel: string;
  available: boolean;
  actionLabel: string;
  actionHref: string | null;
  accentColor: string;
  glowColor: string;
  borderColor: string;
}

const MODULES: Module[] = [
  {
    id: 'dns', name: 'Módulo DNS', icon: Globe,
    description: 'Gerenciamento e validação de serviços DNS em ambiente SOC.',
    status: 'online', statusLabel: 'Online', available: true,
    actionLabel: 'Acessar módulo', actionHref: '/servidores/visao-geral',
    accentColor: '#22C55E', glowColor: 'rgba(34,197,94,0.3)',
    borderColor: 'rgba(34,197,94,0.35)',
  },
  {
    id: 'datacenter', name: 'Módulo Datacenter', icon: Database,
    description: 'Gerenciamento físico e lógico de infraestrutura de datacenter.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: true,
    actionLabel: 'Acessar módulo', actionHref: '/datacenter',
    accentColor: '#22D3EE', glowColor: 'rgba(34,211,238,0.35)',
    borderColor: 'rgba(34,211,238,0.4)',
  },
  {
    id: 'speedtest', name: 'Módulo Speedtest', icon: Zap,
    description: 'Monitoramento e testes de desempenho de rede.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: false,
    actionLabel: 'Em breve', actionHref: null,
    accentColor: '#FACC15', glowColor: 'rgba(250,204,21,0.2)',
    borderColor: 'rgba(250,204,21,0.2)',
  },
  {
    id: 'siem', name: 'Módulo SIEM', icon: Shield,
    description: 'Centralização e análise de eventos de segurança.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: false,
    actionLabel: 'Em breve', actionHref: null,
    accentColor: '#F97316', glowColor: 'rgba(249,115,22,0.2)',
    borderColor: 'rgba(249,115,22,0.2)',
  },
  {
    id: 'proxmox', name: 'Módulo Proxmox', icon: Server,
    description: 'Gerenciamento e monitoramento de ambiente virtualizado.',
    status: 'dev', statusLabel: 'Em desenvolvimento', available: false,
    actionLabel: 'Em breve', actionHref: null,
    accentColor: '#A78BFA', glowColor: 'rgba(167,139,250,0.2)',
    borderColor: 'rgba(167,139,250,0.2)',
  },
];

function ModuleCard({ mod, isActive }: { mod: Module; isActive: boolean }): ReactElement {
  const navigate = useNavigate();
  const Icon = mod.icon;

  return (
    <div
      style={{
        background: isActive
          ? 'rgba(9,11,26,0.92)'
          : 'rgba(9,11,26,0.65)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: `1px solid ${mod.borderColor}`,
        borderRadius: 24,
        boxShadow: isActive
          ? `0 20px 60px rgba(0,0,0,0.7), 0 0 40px ${mod.glowColor}, inset 0 1px 0 rgba(255,255,255,0.07)`
          : '0 8px 24px rgba(0,0,0,0.5)',
        padding: '2rem',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        gap: '1.25rem',
        transition: 'all 0.4s cubic-bezier(0.25,1,0.5,1)',
        transform: isActive ? 'scale(1)' : 'scale(0.93)',
        opacity: isActive ? 1 : 0.55,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Top glow strip */}
      {isActive && (
        <div style={{
          position: 'absolute', top: 0, left: 32, right: 32, height: 1,
          background: `linear-gradient(90deg, transparent, ${mod.accentColor}80, transparent)`,
        }} />
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '1rem' }}>
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: 56, height: 56, borderRadius: 16, flexShrink: 0,
          background: `linear-gradient(135deg, ${mod.accentColor}22, ${mod.accentColor}0a)`,
          border: `1px solid ${mod.accentColor}40`,
          boxShadow: isActive ? `0 0 24px ${mod.glowColor}` : 'none',
        }}>
          <Icon style={{ color: mod.accentColor, width: 26, height: 26 }} strokeWidth={1.75} />
        </div>

        {/* Status badge */}
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 6,
          borderRadius: 99, padding: '4px 12px',
          background: mod.status === 'online' ? 'rgba(34,197,94,0.1)' : 'rgba(250,204,21,0.08)',
          border: `1px solid ${mod.status === 'online' ? 'rgba(34,197,94,0.3)' : 'rgba(250,204,21,0.2)'}`,
        }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: mod.accentColor,
            boxShadow: `0 0 6px ${mod.accentColor}`,
            animation: mod.status === 'online' ? 'neon-pulse 2s ease-in-out infinite' : 'none',
          }} />
          <span style={{ fontSize: 10, fontWeight: 700, color: mod.accentColor, letterSpacing: '0.06em' }}>
            {mod.statusLabel}
          </span>
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1 }}>
        <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', margin: '0 0 8px' }}>
          {mod.name}
        </h3>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.5)', lineHeight: 1.6, margin: 0 }}>
          {mod.description}
        </p>
      </div>

      {/* Action button */}
      <div>
        {mod.available ? (
          <button
            type="button"
            onClick={() => mod.actionHref && navigate(mod.actionHref)}
            style={{
              width: '100%', padding: '12px 20px', borderRadius: 12,
              background: 'linear-gradient(135deg, #7C3AED, #2563EB)',
              border: '1px solid rgba(167,139,250,0.35)',
              boxShadow: '0 4px 20px rgba(124,58,237,0.4)',
              color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              transition: 'all 0.25s ease',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 6px 30px rgba(124,58,237,0.65)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 20px rgba(124,58,237,0.4)'; (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)'; }}
          >
            <Globe style={{ width: 15, height: 15 }} strokeWidth={2} />
            {mod.actionLabel}
          </button>
        ) : (
          <div style={{
            width: '100%', padding: '12px 20px', borderRadius: 12,
            background: 'rgba(255,255,255,0.04)',
            border: '1px solid rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.3)', fontSize: 14, fontWeight: 600,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            cursor: 'not-allowed',
          }}>
            <Lock style={{ width: 13, height: 13 }} strokeWidth={2} />
            {mod.actionLabel}
          </div>
        )}
      </div>
    </div>
  );
}

export function ModuleCarousel(): ReactElement {
  const [active, setActive] = useState(0);
  const total = MODULES.length;

  const prev = () => setActive((a) => (a - 1 + total) % total);
  const next = () => setActive((a) => (a + 1) % total);

  return (
    <div>
      {/* Section header */}
      <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#fff' }}>
            Módulos disponíveis
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'rgba(167,139,250,0.55)' }}>
            Selecione um módulo para acessar
          </p>
        </div>
        {/* Arrow controls */}
        <div style={{ display: 'flex', gap: 8 }}>
          {[{ fn: prev, icon: ChevronLeft, label: 'Anterior' }, { fn: next, icon: ChevronRight, label: 'Próximo' }].map(({ fn, icon: Ic, label }) => (
            <button
              key={label}
              type="button"
              onClick={fn}
              aria-label={label}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 38, height: 38, borderRadius: 12, cursor: 'pointer',
                background: 'rgba(124,58,237,0.08)',
                border: '1px solid rgba(124,58,237,0.25)',
                color: '#A78BFA', transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(124,58,237,0.18)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(124,58,237,0.08)'; }}
            >
              <Ic style={{ width: 18, height: 18 }} strokeWidth={2} />
            </button>
          ))}
        </div>
      </div>

      {/* Cards track */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, minHeight: 320 }}>
        {MODULES.map((mod, idx) => (
          <div
            key={mod.id}
            onClick={() => setActive(idx)}
            style={{ cursor: 'pointer' }}
          >
            <ModuleCard mod={mod} isActive={idx === active} />
          </div>
        ))}
      </div>

      {/* Dot indicators */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 20 }}>
        {MODULES.map((mod, idx) => (
          <button
            key={mod.id}
            type="button"
            onClick={() => setActive(idx)}
            aria-label={`Módulo ${mod.name}`}
            style={{
              width: idx === active ? 24 : 8, height: 8,
              borderRadius: 99, border: 'none', cursor: 'pointer',
              background: idx === active ? MODULES[active].accentColor : 'rgba(255,255,255,0.15)',
              boxShadow: idx === active ? `0 0 10px ${MODULES[active].glowColor}` : 'none',
              transition: 'all 0.3s ease',
            }}
          />
        ))}
      </div>
    </div>
  );
}
