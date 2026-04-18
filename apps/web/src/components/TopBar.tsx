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
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-surface/80 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={toggleRail}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-surface-card text-white/70 transition-colors hover:bg-white/[0.05] hover:text-white"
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
        {subtitle ? <p className="truncate text-sm text-white/45">{subtitle}</p> : null}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-surface-card text-white/70 transition-colors hover:bg-white/[0.05] hover:text-white"
          aria-label="Notificações"
        >
          <Bell className="h-5 w-5" strokeWidth={1.75} />
        </button>
        <div className="relative flex items-center gap-2 rounded-xl border border-white/[0.08] bg-surface-card py-1.5 pl-2 pr-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent/35 to-white/10 text-sm font-semibold text-white">
            {(user?.username ?? '?').slice(0, 1).toUpperCase()}
          </div>
          <div className="hidden min-w-0 sm:block">
            <p className="truncate text-sm font-medium text-white/85">{user?.username}</p>
            <p className="truncate text-[11px] text-white/40">Administrador</p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-white/55 hover:bg-white/[0.06] hover:text-white"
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
