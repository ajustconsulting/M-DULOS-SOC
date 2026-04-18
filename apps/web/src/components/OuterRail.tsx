import type { ReactElement } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useServerMeta } from '../hooks/useServerMeta';
import { useSidebar } from '../context/SidebarContext';
import {
  LayoutDashboard,
  LayoutGrid,
  Server,
  BookMarked,
  ServerCog,
  ScrollText,
  FolderOpen,
  Archive,
  type LucideIcon,
} from 'lucide-react';

type Item = { to: string; icon: LucideIcon; title: string };

export function OuterRail(): ReactElement {
  const { railOpen } = useSidebar();
  const { pathname } = useLocation();
  const staticServerRoutes = new Set(['novo-dns']);
  const rawServerId = /^\/servidores\/([^/]+)(?:\/|$)/.exec(pathname)?.[1];
  const serverId = rawServerId && !staticServerRoutes.has(rawServerId) ? rawServerId : undefined;
  const { server } = useServerMeta(serverId);

  const base: Item[] = [
    { to: '/', icon: LayoutDashboard, title: 'Painel' },
    { to: '/servidores', icon: Server, title: 'Servidores' },
  ];

  const serverOnly: Item[] = serverId
    ? [
        { to: `/servidores/${serverId}`, icon: LayoutGrid, title: 'Visão geral' },
        ...(server && server.engine === 'bind9'
          ? [{ to: `/servidores/${serverId}/zonas`, icon: BookMarked, title: 'Zonas' }]
          : []),
        ...(server && server.engine === 'unbound'
          ? [{ to: `/servidores/${serverId}/gerenciar`, icon: ServerCog, title: 'Gerenciar servidor' }]
          : []),
        { to: `/servidores/${serverId}/logs`, icon: ScrollText, title: 'Auditoria' },
        {
          to: `/servidores/${serverId}/arquivos`,
          icon: FolderOpen,
          title: 'Editor de arquivos',
        },
        ...(server && server.engine === 'unbound'
          ? [
              {
                to: `/servidores/${serverId}/backups-config`,
                icon: Archive,
                title: 'Backup de configurações',
              },
            ]
          : []),
      ]
    : [];

  const items = [...base, ...serverOnly];

  if (!railOpen) {
    return <aside className="w-0 shrink-0" />;
  }

  return (
    <aside className="flex w-16 shrink-0 flex-col items-center gap-1 border-r border-white/[0.06] bg-surface-rail py-4">
      <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl bg-accent/20 text-sm font-bold text-accent">
        D
      </div>
      {items.map(({ to, icon: Icon, title }) => (
        <NavLink
          key={to}
          to={to}
          end={
            to === '/' ||
            to === '/servidores' ||
            (serverId != null && to === `/servidores/${serverId}`)
          }
          title={title}
          className={({ isActive }) =>
            [
              'flex h-11 w-11 items-center justify-center rounded-xl transition-colors',
              isActive
                ? 'bg-accent text-surface shadow-[0_0_0_1px_rgba(160,243,224,0.35)]'
                : 'text-white/45 hover:bg-white/[0.06] hover:text-white/80',
            ].join(' ')
          }
        >
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </NavLink>
      ))}
    </aside>
  );
}
