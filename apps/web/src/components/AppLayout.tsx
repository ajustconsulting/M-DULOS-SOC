import type { ReactElement } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { InnerSidebar } from './InnerSidebar';
import { TopBar } from './TopBar';

const titles: Record<string, { title: string; subtitle?: string }> = {
  '/': { title: 'Painel', subtitle: 'Resumo da operação DNS' },
  '/servidores': { title: 'Servidores', subtitle: 'Cadastro e monitoramento' },
};

function metaForPath(pathname: string): { title: string; subtitle?: string } {
  if (titles[pathname]) return titles[pathname];
  const overview = /^\/servidores\/([^/]+)$/.exec(pathname);
  if (overview && overview[1] !== 'novo-dns') {
    return { title: 'Gerenciar servidor DNS', subtitle: 'SSH · painéis operacionais' };
  }
  if (/^\/servidores\/[^/]+\/zonas$/.test(pathname)) {
    return { title: 'Zonas', subtitle: 'bind9 no servidor selecionado' };
  }
  if (/^\/servidores\/[^/]+\/gerenciar$/.test(pathname)) {
    return { title: 'Gerenciar servidor', subtitle: 'Unbound, bloqueios e testes DNS' };
  }
  if (/^\/servidores\/[^/]+\/backups-config$/.test(pathname)) {
    return { title: 'Backup de configurações', subtitle: 'Snapshots e comparação (Unbound / bind9)' };
  }
  if (/^\/servidores\/[^/]+\/logs$/.test(pathname)) {
    return { title: 'Auditoria', subtitle: 'Logs e eventos do servidor' };
  }
  if (/^\/servidores\/[^/]+\/arquivos$/.test(pathname)) {
    return { title: 'Editor de arquivos', subtitle: 'Navegação e edição no servidor' };
  }
  if (pathname === '/servidores/novo-dns') {
    return {
      title: 'Instalação Automatizada',
      subtitle: 'Instalação automatizada do Unbound',
    };
  }
  if (pathname === '/administracao-servidor') {
    return {
      title: 'Administração do Servidor',
      subtitle: 'Usuários e auditoria',
    };
  }
  if (pathname === '/comparar-servidores') {
    return {
      title: 'Comparar Servidores',
      subtitle: 'Latência DNS, rotas e rede (IP, ASN, geo)',
    };
  }
  return { title: 'DNS Manager' };
}

export function AppLayout(): ReactElement {
  const loc = useLocation();
  const meta = metaForPath(loc.pathname);

  return (
    <div className="flex h-screen overflow-hidden bg-surface text-white">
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
