import type { ReactElement } from 'react';
import { Bell, LogOut, PanelLeftClose, PanelLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSidebar } from '../context/SidebarContext';

type Props = {
  title: string;
  subtitle?: string;
};

export function TopBar({ title, subtitle }: Props): ReactElement {
  const { user, logout } = useAuth();
  const { railOpen, toggleRail } = useSidebar();

  return (
    <header
      className="flex h-16 shrink-0 items-center gap-3 px-4 sm:px-6"
      style={{
        background: 'rgba(3, 8, 15, 0.6)',
        backdropFilter: 'blur(20px) saturate(1.5)',
        WebkitBackdropFilter: 'blur(20px) saturate(1.5)',
        borderBottom: '1px solid rgba(56, 189, 248, 0.08)',
      }}
    >
      <button
        type="button"
        onClick={toggleRail}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white/60 transition-all duration-200 hover:text-white"
        style={{
          background: 'rgba(56,189,248,0.06)',
          border: '1px solid rgba(56,189,248,0.12)',
        }}
        title={railOpen ? 'Recolher painel lateral' : 'Expandir painel lateral'}
        aria-expanded={railOpen}
        aria-label={railOpen ? 'Recolher menu lateral' : 'Expandir menu lateral'}
      >
        {railOpen ? (
          <PanelLeftClose className="h-5 w-5" strokeWidth={1.75} />
        ) : (
          <PanelLeft className="h-5 w-5" strokeWidth={1.75} />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg font-semibold text-white">{title}</h1>
        {subtitle ? (
          <p className="truncate text-sm" style={{ color: 'rgba(56,189,248,0.6)' }}>
            {subtitle}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-white/60 transition-all duration-200 hover:text-white"
          style={{
            background: 'rgba(56,189,248,0.06)',
            border: '1px solid rgba(56,189,248,0.12)',
          }}
          aria-label="Notificações"
        >
          <Bell className="h-5 w-5" strokeWidth={1.75} />
        </button>

        <div
          className="relative flex items-center gap-2 py-1.5 pl-2 pr-2 rounded-xl"
          style={{
            background: 'rgba(56,189,248,0.06)',
            border: '1px solid rgba(56,189,248,0.12)',
          }}
        >
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white"
            style={{
              background: 'linear-gradient(135deg, rgba(56,189,248,0.4) 0%, rgba(14,165,233,0.2) 100%)',
              boxShadow: '0 0 16px rgba(56,189,248,0.3)',
              border: '1px solid rgba(56,189,248,0.3)',
            }}
          >
            {(user?.username ?? '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm font-medium text-white/85">{user?.username}</p>
            <p className="truncate text-[11px]" style={{ color: 'rgba(56,189,248,0.6)' }}>
              Administrador
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-white/40 transition-all hover:text-red-300"
            title="Sair"
            aria-label="Sair"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}
