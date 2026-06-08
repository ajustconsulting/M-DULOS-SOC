import type { ReactElement } from 'react';
import { Navigate, Outlet, Route, Routes, useParams } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppLayout } from './components/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { DnsDashboardPage } from './pages/DnsDashboardPage';
import { ServersPage } from './pages/ServersPage';
import { ServerManagePage } from './pages/ServerManagePage';
import { ZonesPage } from './pages/ZonesPage';
import { RecursionPage } from './pages/RecursionPage';
import { ConfigBackupsPage } from './pages/ConfigBackupsPage';
import { LogsPage } from './pages/LogsPage';
import { ServerFilesPage } from './pages/ServerFilesPage';
import { NewDnsServerPage } from './pages/NewDnsServerPage';
import { ServerAdministrationPage } from './pages/ServerAdministrationPage';
import { CompareServersPage } from './pages/CompareServersPage';
import { DatacenterPage } from './pages/datacenter/DcLayout';
import { DnsLayout } from './pages/DnsLayout';

function Protected({ children }: { children: ReactElement }): ReactElement {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div
        className="flex min-h-screen items-center justify-center text-sm"
        style={{
          background: 'radial-gradient(ellipse at 30% 50%, #0a1e3d 0%, transparent 60%), #03080f',
          color: 'rgba(56,189,248,0.7)',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: '#38bdf8', boxShadow: '0 0 10px #38bdf8', animation: 'pulse 1.5s ease-in-out infinite' }}
          />
          Carregando…
        </div>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: window.location.pathname }} />;
  }
  return children;
}

function ServerSection(): ReactElement {
  return <Outlet />;
}

function RedirectRecursaoToGerenciar(): ReactElement {
  const { serverId } = useParams<{ serverId: string }>();
  return <Navigate to={`/servidores/${serverId}/gerenciar`} replace />;
}

export function App(): ReactElement {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <Protected>
            <AppLayout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="administracao-servidor" element={<ServerAdministrationPage />} />
        <Route element={<DnsLayout />}>
          <Route path="servidores" element={<ServersPage />} />
          <Route path="servidores/visao-geral" element={<DnsDashboardPage />} />
          <Route path="servidores/novo-dns" element={<NewDnsServerPage />} />
          <Route path="comparar-servidores" element={<CompareServersPage />} />
          <Route path="servidores/:serverId" element={<ServerSection />}>
            <Route index element={<ServerManagePage />} />
            <Route path="zonas" element={<ZonesPage />} />
            <Route path="gerenciar" element={<RecursionPage />} />
            <Route path="backups-config" element={<ConfigBackupsPage />} />
            <Route path="recursao" element={<RedirectRecursaoToGerenciar />} />
            <Route path="logs" element={<LogsPage />} />
            <Route path="arquivos" element={<ServerFilesPage />} />
          </Route>
        </Route>
        <Route
          path="datacenter"
          element={
            <Protected>
              <DatacenterPage />
            </Protected>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
