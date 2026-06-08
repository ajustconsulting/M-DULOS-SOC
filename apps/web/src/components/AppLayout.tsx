import type { ReactElement } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { InnerSidebar } from './InnerSidebar';
import { TopBar } from './TopBar';

const titles: Record<string, { title: string; subtitle?: string }> = {
  '/':                       { title: 'Painel de Controle',          subtitle: 'Visão geral dos módulos SOC'            },
  '/servidores':             { title: 'Servidores DNS',               subtitle: 'Cadastro e monitoramento'              },
  '/servidores/novo-dns':    { title: 'Instalação Automatizada',      subtitle: 'Instalação automatizada do Unbound'    },
  '/administracao-servidor': { title: 'Administração do Servidor',    subtitle: 'Usuários e auditoria'                  },
  '/comparar-servidores':    { title: 'Comparar Servidores',          subtitle: 'Latência DNS, rotas e rede (IP, ASN)'  },
};

function metaForPath(pathname: string): { title: string; subtitle?: string } {
  if (titles[pathname]) return titles[pathname];
  if (/^\/servidores\/([^/]+)$/.exec(pathname)?.[1] && !/^\/servidores\/novo-dns/.test(pathname))
    return { title: 'Gerenciar Servidor DNS', subtitle: 'SSH · painéis operacionais' };
  if (/^\/servidores\/[^/]+\/zonas$/.test(pathname))
    return { title: 'Zonas DNS', subtitle: 'bind9 no servidor selecionado' };
  if (/^\/servidores\/[^/]+\/gerenciar$/.test(pathname))
    return { title: 'Gerenciar Servidor', subtitle: 'Unbound, bloqueios e testes DNS' };
  if (/^\/servidores\/[^/]+\/backups-config$/.test(pathname))
    return { title: 'Backup de Configurações', subtitle: 'Snapshots e comparação (Unbound / bind9)' };
  if (/^\/servidores\/[^/]+\/logs$/.test(pathname))
    return { title: 'Auditoria', subtitle: 'Logs e eventos do servidor' };
  if (/^\/servidores\/[^/]+\/arquivos$/.test(pathname))
    return { title: 'Editor de Arquivos', subtitle: 'Navegação e edição no servidor' };
  return { title: 'MÓDULOS SOC' };
}

export function AppLayout(): ReactElement {
  const loc = useLocation();
  const meta = metaForPath(loc.pathname);

  return (
    <div className="flex h-screen overflow-hidden text-white grid-bg">
      <InnerSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={meta.title} subtitle={meta.subtitle} />
        <main className="min-h-0 flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
