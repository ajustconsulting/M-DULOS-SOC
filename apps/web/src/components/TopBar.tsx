import type { ReactElement } from 'react';
import { Bell, LogOut, Wifi, Layers, Clock, LayoutDashboard, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { NavLink } from 'react-router-dom';

type Props = { title: string; subtitle?: string };

export function TopBar({ title, subtitle }: Props): ReactElement {
  const { user, logout } = useAuth();

  return (
    <header
      className="flex h-16 shrink-0 items-center gap-3 px-4 sm:px-6"
      style={{
        background: 'rgba(5, 6, 18, 0.75)',
        backdropFilter: 'blur(20px) saturate(1.5)',
        WebkitBackdropFilter: 'blur(20px) saturate(1.5)',
        borderBottom: '1px solid rgba(124, 58, 237, 0.12)',
      }}
    >

      {/* Title + Subtitle */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="truncate text-base font-bold text-white">{title}</h1>
        </div>
        {subtitle && (
          <p className="truncate text-xs" style={{ color: 'rgba(167,139,250,0.5)' }}>{subtitle}</p>
        )}
      </div>

      {/* Global Navigation */}
      <nav className="hidden md:flex items-center gap-2 mr-auto ml-8">
        <NavLink
          to="/"
          className={({ isActive }) =>
            [
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all',
              isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white/90',
            ].join(' ')
          }
        >
          <LayoutDashboard className="h-4 w-4" />
          Dashboard
        </NavLink>
        <NavLink
          to="/administracao-servidor"
          className={({ isActive }) =>
            [
              'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all',
              isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white/90',
            ].join(' ')
          }
        >
          <Shield className="h-4 w-4" />
          Administração
        </NavLink>
      </nav>

      {/* Status indicators (desktop) */}
      <div className="hidden lg:flex items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-full px-3 py-1" style={{ background: 'rgba(34,197,94,0.07)', border: '1px solid rgba(34,197,94,0.18)' }}>
          <div className="h-1.5 w-1.5 rounded-full" style={{ background: '#22C55E', boxShadow: '0 0 6px #22C55E' }} />
          <span className="text-[10px] font-semibold" style={{ color: '#4ADE80' }}>Online</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full px-3 py-1" style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.18)' }}>
          <Layers className="h-2.5 w-2.5" style={{ color: '#A78BFA' }} strokeWidth={2} />
          <span className="text-[10px] font-semibold" style={{ color: '#A78BFA' }}>Módulos</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full px-3 py-1" style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.15)' }}>
          <Wifi className="h-2.5 w-2.5" style={{ color: '#22D3EE' }} strokeWidth={2} />
          <span className="text-[10px] font-semibold" style={{ color: '#67E8F9' }}>Ativo</span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full px-3 py-1" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
          <Clock className="h-2.5 w-2.5" style={{ color: 'rgba(255,255,255,0.35)' }} strokeWidth={2} />
          <span className="text-[10px] font-semibold" style={{ color: 'rgba(255,255,255,0.35)' }}>
            {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-200"
          style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.15)', color: 'rgba(167,139,250,0.55)' }}
          aria-label="Notificações"
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(124,58,237,0.14)'; (e.currentTarget as HTMLButtonElement).style.color = '#A78BFA'; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = 'rgba(124,58,237,0.07)'; (e.currentTarget as HTMLButtonElement).style.color = 'rgba(167,139,250,0.55)'; }}
        >
          <Bell className="h-4 w-4" strokeWidth={1.75} />
        </button>

        {/* User info */}
        <div className="flex items-center gap-2 rounded-xl py-1 pl-1.5 pr-2" style={{ background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.15)' }}>
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white"
            style={{
              background: 'linear-gradient(135deg, rgba(124,58,237,0.5) 0%, rgba(37,99,235,0.3) 100%)',
              boxShadow: '0 0 14px rgba(124,58,237,0.3)',
              border: '1px solid rgba(124,58,237,0.35)',
            }}
          >
            {(user?.username ?? '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-xs font-semibold text-white/85">{user?.username}</p>
            <p className="truncate text-[10px]" style={{ color: 'rgba(167,139,250,0.55)' }}>Administrador</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="ml-0.5 flex h-7 w-7 items-center justify-center rounded-lg transition-all"
            style={{ color: 'rgba(255,255,255,0.3)' }}
            title="Sair"
            aria-label="Sair"
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#fca5a5'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = 'rgba(255,255,255,0.3)'; }}
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}
