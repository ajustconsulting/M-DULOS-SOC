import type { ReactNode } from 'react';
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
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import { useSidebar } from '../context/SidebarContext';
import { useServerMeta } from '../hooks/useServerMeta';
import { useAuth } from '../context/AuthContext';

type Entry = { to: string; icon: LucideIcon; label: string };

export function InnerSidebar(): ReactNode {
  const { railOpen } = useSidebar();
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const parts = pathname.split('/').filter(Boolean);
  const staticServerRoutes = new Set(['novo-dns', 'visao-geral']);
  const maybeServerId = parts[0] === 'servidores' ? parts[1] : undefined;
  const serverId = maybeServerId && !staticServerRoutes.has(maybeServerId) ? maybeServerId : undefined;
  const { server } = useServerMeta(serverId);

  // ── Is the user inside the DNS module? ───────────────────────────────────
  const isDnsRoute =
    pathname.startsWith('/servidores') || pathname.startsWith('/comparar-servidores');

  // Always visible — top-level navigation
  const globalItems: Entry[] = [
    { to: '/',                       icon: LayoutDashboard, label: 'Dashboard'  },
    { to: '/administracao-servidor', icon: Shield,          label: 'Administração' },
  ];

  // DNS module items — only visible while inside the DNS module
  const dnsItems: Entry[] = [
    { to: '/servidores/visao-geral', icon: LayoutDashboard, label: 'Visão geral'          },
    { to: '/servidores',         icon: Server,          label: 'Servidores'              },
    { to: '/servidores/novo-dns', icon: UserPlus,        label: 'Instalação Automatizada' },
    { to: '/comparar-servidores', icon: GitCompareArrows, label: 'Comparar Servidores'   },
  ];

  const serverSection: Entry[] = serverId
    ? [
        { to: `/servidores/${serverId}`,             icon: LayoutGrid, label: 'Visão geral'       },
        ...(server?.engine === 'bind9'   ? [{ to: `/servidores/${serverId}/zonas`,          icon: BookMarked, label: 'Zonas'                  }] : []),
        ...(server?.engine === 'unbound' ? [{ to: `/servidores/${serverId}/gerenciar`,      icon: ServerCog,  label: 'Gerenciar servidor'     }] : []),
        { to: `/servidores/${serverId}/logs`,         icon: ScrollText, label: 'Auditoria'         },
        { to: `/servidores/${serverId}/arquivos`,     icon: FolderOpen, label: 'Editor de arquivos'},
        ...((server?.engine === 'unbound' || server?.engine === 'bind9')
          ? [{ to: `/servidores/${serverId}/backups-config`, icon: Archive, label: 'Backup de config.' }]
          : []),
      ]
    : [];

  if (!railOpen) return null;

  return (
    <aside
      className="flex w-60 shrink-0 flex-col"
      style={{
        background: 'rgba(7, 8, 20, 0.88)',
        backdropFilter: 'blur(24px) saturate(1.6)',
        WebkitBackdropFilter: 'blur(24px) saturate(1.6)',
        borderRight: '1px solid rgba(124, 58, 237, 0.18)',
      }}
    >
      {/* ── Logo ── */}
      <div className="px-4 py-5" style={{ borderBottom: '1px solid rgba(124,58,237,0.12)' }}>
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
            style={{
              background: 'linear-gradient(135deg, rgba(124,58,237,0.35) 0%, rgba(37,99,235,0.25) 100%)',
              border: '1px solid rgba(124,58,237,0.5)',
              boxShadow: '0 0 18px rgba(124,58,237,0.3)',
            }}
          >
            <Shield className="h-4.5 w-4.5" style={{ color: '#A78BFA' }} strokeWidth={1.75} />
          </div>
          <div>
            <p
              className="text-sm font-black tracking-tight leading-none"
              style={{
                background: 'linear-gradient(135deg, #ffffff 0%, #A78BFA 55%, #22D3EE 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              MÓDULOS SOC
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] mt-0.5" style={{ color: 'rgba(124,58,237,0.6)' }}>
              Infraestrutura
            </p>
          </div>
        </div>
      </div>

      {/* ── Navigation ── */}
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3">
        {/* Global nav — always visible */}
        <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'rgba(124,58,237,0.45)' }}>
          Navegação
        </p>
        {globalItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              [
                'group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200',
                isActive ? 'nav-active-soc' : 'text-white/45 hover:bg-white/[0.04] hover:text-white/80',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all duration-200"
                  style={
                    isActive
                      ? { background: 'rgba(124,58,237,0.22)', boxShadow: '0 0 10px rgba(124,58,237,0.3)', color: '#A78BFA' }
                      : { background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' }
                  }
                >
                  <Icon className="h-[15px] w-[15px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 text-[13px] font-semibold leading-tight">{label}</span>
              </>
            )}
          </NavLink>
        ))}

        {/* DNS module section — only visible inside DNS routes */}
        {isDnsRoute && (
          <div className="mt-3 pt-3" style={{ borderTop: '1px solid rgba(124,58,237,0.12)' }}>
            <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-[0.14em]" style={{ color: 'rgba(124,58,237,0.45)' }}>
              Módulo DNS
            </p>
            {dnsItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/servidores' || to === '/servidores/visao-geral'}
                className={({ isActive }) =>
                  [
                    'group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200',
                    isActive ? 'nav-active-soc' : 'text-white/45 hover:bg-white/[0.04] hover:text-white/80',
                  ].join(' ')
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all"
                      style={
                        isActive
                          ? { background: 'rgba(124,58,237,0.22)', boxShadow: '0 0 10px rgba(124,58,237,0.25)', color: '#A78BFA' }
                          : { background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' }
                      }
                    >
                      <Icon className="h-[15px] w-[15px]" strokeWidth={1.75} />
                    </span>
                    <span className="min-w-0 text-[13px] font-semibold leading-tight">{label}</span>
                  </>
                )}
              </NavLink>
            ))}
            {/* Server-specific items */}
            {serverSection.length > 0 && (
              <div className="mt-2 pt-2" style={{ borderTop: '1px solid rgba(124,58,237,0.08)' }}>
                <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: 'rgba(124,58,237,0.3)' }}>
                  Servidor atual
                </p>
                {serverSection.map(({ to, icon: Icon, label }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={to === `/servidores/${serverId}`}
                    className={({ isActive }) =>
                      [
                        'group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200',
                        isActive ? 'nav-active-soc' : 'text-white/45 hover:bg-white/[0.04] hover:text-white/80',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all"
                          style={
                            isActive
                              ? { background: 'rgba(124,58,237,0.22)', boxShadow: '0 0 10px rgba(124,58,237,0.25)', color: '#A78BFA' }
                              : { background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.4)' }
                          }
                        >
                          <Icon className="h-[15px] w-[15px]" strokeWidth={1.75} />
                        </span>
                        <span className="min-w-0 text-[13px] font-semibold leading-tight">{label}</span>
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* ── Bottom actions ── */}
      <div className="px-3 pb-4" style={{ borderTop: '1px solid rgba(124,58,237,0.1)' }}>
        <div className="pt-3 space-y-0.5">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-white/40 transition-all hover:bg-red-500/[0.07] hover:text-red-300"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg" style={{ background: 'rgba(255,255,255,0.04)' }}>
              <LogOut className="h-[15px] w-[15px]" strokeWidth={1.75} />
            </span>
            <span className="text-[13px] font-semibold">Sair</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
