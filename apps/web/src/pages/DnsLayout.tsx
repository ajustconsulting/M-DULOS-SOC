import { type ReactElement } from 'react';
import { Outlet, NavLink, useParams, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Server,
  UserPlus,
  GitCompareArrows,
  ChevronLeft,
  LayoutGrid,
  BookMarked,
  ServerCog,
  Archive,
  ScrollText,
  FolderOpen
} from 'lucide-react';
import { useServerMeta } from '../hooks/useServerMeta';

export function DnsLayout(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  const { server } = useServerMeta(serverId);
  const { pathname } = useLocation();

  // Basic module navigation
  const dnsItems = [
    { to: '/servidores/visao-geral', icon: LayoutDashboard, label: 'Visão Geral' },
    { to: '/servidores', icon: Server, label: 'Servidores' },
    { to: '/servidores/novo-dns', icon: UserPlus, label: 'Instalação Automatizada' },
    { to: '/comparar-servidores', icon: GitCompareArrows, label: 'Comparar Servidores' },
  ];

  // Specific server navigation (if inside a server)
  // We don't want to show these if the user is on static pages
  const isStaticPage = ['/servidores/visao-geral', '/servidores/novo-dns'].includes(pathname) || pathname === '/servidores' || pathname === '/comparar-servidores';
  
  const serverSection = (serverId && !isStaticPage) ? [
    { to: `/servidores/${serverId}`, icon: LayoutGrid, label: 'Visão geral' },
    { to: `/servidores/${serverId}/zonas`, icon: BookMarked, label: 'Zonas DNS' },
    { to: `/servidores/${serverId}/gerenciar`, icon: ServerCog, label: 'Gerenciar' },
    { to: `/servidores/${serverId}/backups-config`, icon: Archive, label: 'Backups de config.' },
    { to: `/servidores/${serverId}/logs`, icon: ScrollText, label: 'Auditoria' },
    { to: `/servidores/${serverId}/arquivos`, icon: FolderOpen, label: 'Editor de Arquivos' },
  ] : [];

  return (
    <div style={{ display: 'flex', height: '100%', background: '#050510', color: '#fff', overflow: 'hidden', fontFamily: 'Inter, sans-serif' }}>
      
      {/* Sidebar */}
      <aside style={{ width: 260, display: 'flex', flexDirection: 'column', background: 'rgba(9,11,26,0.85)', borderRight: '1px solid rgba(124,58,237,0.15)', backdropFilter: 'blur(20px)', zIndex: 10 }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid rgba(124,58,237,0.1)' }}>
          <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, background: 'linear-gradient(to right, #A78BFA, #22D3EE)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Módulo DNS
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: 11, color: 'rgba(167,139,250,0.6)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Módulos SOC</p>
        </div>

        <nav style={{ flex: 1, padding: '1.5rem 1rem', display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto' }}>
          {dnsItems.map(({ to, icon: Icon, label }) => {
            const isActive = pathname === to;
            return (
              <NavLink key={to} to={to} end={to === '/servidores' || to === '/servidores/visao-geral'}
                className={isActive ? 'nav-active-soc' : ''}
                style={{ 
                  display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, border: 'none', textDecoration: 'none',
                  background: isActive ? 'rgba(124,58,237,0.15)' : 'transparent', 
                  color: isActive ? '#A78BFA' : 'rgba(255,255,255,0.6)', 
                  fontWeight: 600, fontSize: 13, transition: 'all 0.2s', position: 'relative' 
                }}
              >
                {isActive && <div style={{ position: 'absolute', left: 0, top: 8, bottom: 8, width: 3, borderRadius: '0 4px 4px 0', background: '#A78BFA', boxShadow: '0 0 8px #A78BFA' }} />}
                <span style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon style={{ width: 16, height: 16 }} />
                </span>
                {label}
              </NavLink>
            );
          })}

          {serverSection.length > 0 && (
            <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(124,58,237,0.1)' }}>
              <p style={{ margin: '0 0 8px 10px', fontSize: 10, color: 'rgba(124,58,237,0.5)', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.1em' }}>
                Servidor Atual
              </p>
              {server?.name && (
                <p style={{ margin: '0 0 12px 10px', fontSize: 12, color: '#fff', fontWeight: 600 }}>
                  {server.name}
                </p>
              )}
              {serverSection.map(({ to, icon: Icon, label }) => {
                const isActive = pathname === to;
                return (
                  <NavLink key={to} to={to} end={to === `/servidores/${serverId}`}
                    className={isActive ? 'nav-active-soc' : ''}
                    style={{ 
                      display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, border: 'none', textDecoration: 'none',
                      background: isActive ? 'rgba(124,58,237,0.15)' : 'transparent', 
                      color: isActive ? '#A78BFA' : 'rgba(255,255,255,0.6)', 
                      fontWeight: 600, fontSize: 13, transition: 'all 0.2s', position: 'relative', marginTop: 4
                    }}
                  >
                    {isActive && <div style={{ position: 'absolute', left: 0, top: 8, bottom: 8, width: 3, borderRadius: '0 4px 4px 0', background: '#A78BFA', boxShadow: '0 0 8px #A78BFA' }} />}
                    <span style={{ width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon style={{ width: 16, height: 16 }} />
                    </span>
                    {label}
                  </NavLink>
                );
              })}
            </div>
          )}
        </nav>

        <div style={{ padding: '1rem', borderTop: '1px solid rgba(124,58,237,0.1)' }}>
          <NavLink to="/"
            style={{ textDecoration: 'none', width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.02)', color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: 600, transition: 'all 0.2s' }}>
            <ChevronLeft style={{ width: 16, height: 16 }} /> Voltar ao Dashboard
          </NavLink>
        </div>
      </aside>

      {/* Main Content Area */}
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflowY: 'auto' }}>
        <Outlet />
      </main>
    </div>
  );
}
