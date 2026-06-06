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
    <aside
      className="flex w-56 shrink-0 flex-col px-3 py-4"
      style={{
        background: 'rgba(5, 12, 28, 0.7)',
        backdropFilter: 'blur(24px) saturate(1.5)',
        WebkitBackdropFilter: 'blur(24px) saturate(1.5)',
        borderRight: '1px solid rgba(56, 189, 248, 0.1)',
      }}
    >
      <div className="px-2 pb-4">
        <div className="flex items-center gap-2">
          <div
            className="flex h-7 w-7 items-center justify-center rounded-lg"
            style={{ background: 'linear-gradient(135deg, #38bdf8, #0ea5e9)', boxShadow: '0 0 16px rgba(56,189,248,0.4)' }}
          >
            <Server className="h-3.5 w-3.5 text-white" strokeWidth={2} />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-sky-300/80">DNS Manager</p>
        </div>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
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
          <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(56,189,248,0.1)' }}>
            <p
              className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: 'rgba(56,189,248,0.5)' }}
            >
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
    'group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200',
    isActive
      ? 'nav-active'
      : 'text-white/50 hover:text-white/90',
  ].join(' ');

function navInner(Icon: LucideIcon, label: string, isActive: boolean): ReactElement {
  return (
    <>
      <span
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all duration-200"
        style={
          isActive
            ? {
                background: 'rgba(56,189,248,0.2)',
                boxShadow: '0 0 12px rgba(56,189,248,0.2)',
                color: '#38bdf8',
              }
            : {
                background: 'rgba(255,255,255,0.04)',
                color: 'rgba(255,255,255,0.5)',
              }
        }
      >
        <Icon className="h-[16px] w-[16px]" strokeWidth={1.75} />
      </span>
      <span
        className="min-w-0 text-[13px] font-semibold leading-tight"
        style={isActive ? { color: '#38bdf8' } : {}}
      >
        {label}
      </span>
    </>
  );
}
