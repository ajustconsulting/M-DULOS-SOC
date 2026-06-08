import type { ReactElement } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useServerMeta } from '../hooks/useServerMeta';
import { useSidebar } from '../context/SidebarContext';
import { LayoutDashboard, LayoutGrid, Server, BookMarked, ServerCog, ScrollText, FolderOpen, Archive, Shield, type LucideIcon } from 'lucide-react';

type Item = { to: string; icon: LucideIcon; title: string };

export function OuterRail(): ReactElement {
  const { railOpen } = useSidebar();
  const { pathname } = useLocation();
  const staticServerRoutes = new Set(['novo-dns']);
  const rawServerId = /^\/servidores\/([^/]+)(?:\/|$)/.exec(pathname)?.[1];
  const serverId = rawServerId && !staticServerRoutes.has(rawServerId) ? rawServerId : undefined;
  const { server } = useServerMeta(serverId);

  const base: Item[] = [
    { to: '/',          icon: LayoutDashboard, title: 'Painel'     },
    { to: '/servidores', icon: Server,          title: 'Servidores' },
  ];

  const serverOnly: Item[] = serverId ? [
    { to: `/servidores/${serverId}`,              icon: LayoutGrid, title: 'Visão geral'       },
    ...(server?.engine === 'bind9'
      ? [{ to: `/servidores/${serverId}/zonas`,   icon: BookMarked, title: 'Zonas'             }] : []),
    ...(server?.engine === 'unbound'
      ? [{ to: `/servidores/${serverId}/gerenciar`, icon: ServerCog, title: 'Gerenciar servidor'}] : []),
    { to: `/servidores/${serverId}/logs`,     icon: ScrollText, title: 'Auditoria'          },
    { to: `/servidores/${serverId}/arquivos`, icon: FolderOpen, title: 'Editor de arquivos' },
    ...((server?.engine === 'unbound' || server?.engine === 'bind9')
      ? [{ to: `/servidores/${serverId}/backups-config`, icon: Archive, title: 'Backup de config.' }]
      : []),
  ] : [];

  const items = [...base, ...serverOnly];

  if (!railOpen) return <aside className="w-0 shrink-0" />;

  return (
    <aside
      className="flex w-16 shrink-0 flex-col items-center gap-1 py-4"
      style={{ background: 'rgba(7,8,20,0.88)', borderRight: '1px solid rgba(124,58,237,0.15)' }}
    >
      {/* Logo icon */}
      <div
        className="mb-4 flex h-9 w-9 items-center justify-center rounded-xl"
        style={{
          background: 'linear-gradient(135deg, rgba(124,58,237,0.3), rgba(37,99,235,0.2))',
          border: '1px solid rgba(124,58,237,0.45)',
          boxShadow: '0 0 14px rgba(124,58,237,0.25)',
        }}
      >
        <Shield className="h-4 w-4" style={{ color: '#A78BFA' }} strokeWidth={1.75} />
      </div>

      {items.map(({ to, icon: Icon, title }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/' || to === '/servidores' || (serverId != null && to === `/servidores/${serverId}`)}
          title={title}
          className={({ isActive }) =>
            ['flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-200',
              isActive ? '' : 'text-white/40 hover:bg-white/[0.05] hover:text-white/75'].join(' ')
          }
          style={({ isActive }) =>
            isActive
              ? { background: 'linear-gradient(135deg,rgba(124,58,237,0.22),rgba(37,99,235,0.12))', border: '1px solid rgba(124,58,237,0.4)', color: '#A78BFA', boxShadow: '0 0 14px rgba(124,58,237,0.2)' }
              : {}
          }
        >
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </NavLink>
      ))}
    </aside>
  );
}
