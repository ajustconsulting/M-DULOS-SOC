import type { ReactElement, ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Server,
  LayoutGrid,
  BookMarked,
  ServerCog,
  ScrollText,
  FolderOpen,
  Archive,
  UserPlus,
  Shield,
  GitCompareArrows,
  type LucideIcon,
} from 'lucide-react';
import { useSidebar } from '../context/SidebarContext';
import { useServerMeta } from '../hooks/useServerMeta';

type Entry = {
  to: string;
  icon: LucideIcon;
  label: string;
};

export function InnerSidebar(): ReactNode {
  const { railOpen } = useSidebar();
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  const staticServerRoutes = new Set(['novo-dns']);
  const maybeServerId = parts[0] === 'servidores' ? parts[1] : undefined;
  const serverId = maybeServerId && !staticServerRoutes.has(maybeServerId) ? maybeServerId : undefined;
  const { server } = useServerMeta(serverId);

  const base: Entry[] = [
    { to: '/', icon: LayoutDashboard, label: 'Painel' },
    { to: '/servidores', icon: Server, label: 'Servidores' },
    {
      to: '/servidores/novo-dns',
      icon: UserPlus,
      label: 'Instalação Automatizada',
    },
    { to: '/administracao-servidor', icon: Shield, label: 'Administração do Servidor' },
    { to: '/comparar-servidores', icon: GitCompareArrows, label: 'Comparar Servidores' },
  ];

  const serverSection: Entry[] = serverId
    ? [
        { to: `/servidores/${serverId}`, icon: LayoutGrid, label: 'Visão geral' },
        ...(server && server.engine === 'bind9'
          ? [{ to: `/servidores/${serverId}/zonas`, icon: BookMarked, label: 'Zonas' }]
          : []),
        ...(server && server.engine === 'unbound'
          ? [{ to: `/servidores/${serverId}/gerenciar`, icon: ServerCog, label: 'Gerenciar servidor' }]
          : []),
        { to: `/servidores/${serverId}/logs`, icon: ScrollText, label: 'Auditoria' },
        {
          to: `/servidores/${serverId}/arquivos`,
          icon: FolderOpen,
          label: 'Editor de arquivos',
        },
        ...(server && (server.engine === 'unbound' || server.engine === 'bind9')
          ? [
              {
                to: `/servidores/${serverId}/backups-config`,
                icon: Archive,
                label: 'Backup de configurações',
              },
            ]
          : []),
      ]
    : [];

  if (!railOpen) {
    return null;
  }

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-white/[0.06] bg-surface-rail/90 px-3 py-4 backdrop-blur">
      <div className="px-2 pb-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">DNS Manager</p>
      </div>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {base.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/' || to === '/servidores'}
            className={navClass}
          >
            {({ isActive }) => navInner(Icon, label, isActive)}
          </NavLink>
        ))}

        {serverSection.length > 0 ? (
          <div className="mt-2 border-t border-white/[0.06] pt-2">
            <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/30">
              Servidor atual
            </p>
            {serverSection.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === `/servidores/${serverId}`}
                className={navClass}
              >
                {({ isActive }) => navInner(Icon, label, isActive)}
              </NavLink>
            ))}
          </div>
        ) : null}
      </nav>
    </aside>
  );
}

const navClass = ({ isActive }: { isActive: boolean }): string =>
  [
    'group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
    isActive
      ? 'bg-accent text-surface shadow-[inset_0_0_0_1px_rgba(21,23,28,0.08)]'
      : 'text-white/55 hover:bg-white/[0.05] hover:text-white/85',
  ].join(' ');

function navInner(Icon: LucideIcon, label: string, isActive: boolean): ReactElement {
  return (
    <>
      <span
        className={[
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
          isActive ? 'bg-surface/10 text-surface' : 'bg-white/[0.06] text-white/70',
        ].join(' ')}
      >
        <Icon className="h-[16px] w-[16px]" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 text-[13px] font-semibold leading-tight">{label}</span>
    </>
  );
}
