import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Plus, Server } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AddServerModal, type ServerPublic } from '../components/AddServerModal';
import { ServerActionsMenu } from '../components/ServerActionsMenu';

function roleLabel(role: ServerPublic['role']): string {
  if (role === 'authoritative') return 'Autorit.';
  if (role === 'recursive') return 'Recurs.';
  return 'Ambos';
}

export function ServersPage(): ReactElement {
  const { token } = useAuth();
  const [items, setItems] = useState<ServerPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [dnsHealthRunning, setDnsHealthRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const refresh = useCallback(async () => {
    const data = await apiFetch<{ items: ServerPublic[] }>('/api/servers', { token });
    setItems(Array.isArray(data.items) ? data.items : []);
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refresh();
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erro ao carregar');
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (cancelled) return;
      setDnsHealthRunning(true);
      try {
        const bulk = await apiFetch<{ items: ServerPublic[] }>('/api/servers/dns-health-check-all', {
          method: 'POST',
          token,
        });
        if (!cancelled && Array.isArray(bulk.items)) setItems(bulk.items);
      } catch {
        /* mantém lista; coluna DNS fica — ou valor já salvo */
      } finally {
        if (!cancelled) setDnsHealthRunning(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-white/45">
          Cadastre o acesso SSH de cada máquina. Use o menu <strong className="text-white/55">⋯</strong> para{' '}
          <span className="text-white/65">Gerenciar servidor DNS</span> (edição remota de arquivos e painel
          guiado).
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/servidores/novo-dns"
            className="inline-flex items-center gap-2 rounded-xl border border-accent/50 px-4 py-2 text-sm font-semibold text-accent hover:bg-accent/10"
          >
            Instalação Automatizada
          </Link>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-surface hover:bg-accent/90"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Novo servidor
          </button>
        </div>
      </div>

      <AddServerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(s) => setItems((prev) => [s, ...prev])}
      />

      <div className="overflow-x-auto rounded-2xl border border-white/[0.06] bg-surface-card shadow-card">
        <div className="grid min-w-[1128px] grid-cols-[1fr_1fr_76px_72px_88px_88px_88px_88px_128px_120px_52px] gap-3 border-b border-white/[0.06] px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-white/40">
          <span>Nome</span>
          <span>Host · SSH</span>
          <span>Acesso</span>
          <span>Papel</span>
          <span>Motor</span>
          <span>Auth</span>
          <span>SSH</span>
          <span>Resolução DNS</span>
          <span>Backup auto</span>
          <span className="text-right" />
        </div>
        {loading ? (
          <div className="px-5 py-10 text-sm text-white/45">Carregando…</div>
        ) : error ? (
          <div className="px-5 py-10 text-sm text-red-200">{error}</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-white/55">
              <Server className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-sm font-medium text-white/80">Nenhum servidor ainda</p>
              <p className="mt-1 text-sm text-white/45">
                Adicione o host, usuário e chave ou senha SSH. Depois abra o gerenciador para editar{' '}
                <code className="text-white/55">unbound.conf</code>, zonas bind9, etc.
              </p>
            </div>
          </div>
        ) : (
          items.map((s) => (
            <div
              key={s.id}
              className="grid min-w-[1128px] grid-cols-[1fr_1fr_76px_72px_88px_88px_88px_88px_128px_120px_52px] gap-3 border-b border-white/[0.04] px-5 py-4 text-sm last:border-b-0"
            >
              <span className="truncate font-medium text-white/85">{s.name}</span>
              <span className="truncate text-white/55">
                {s.host}:{s.sshPort} · {s.sshUsername}
              </span>
              <span className="text-white/55">
                {s.sshJump ? (
                  <span className="rounded-md bg-accent/10 px-1.5 py-0.5 text-[11px] font-medium text-accent">
                    Proxy
                  </span>
                ) : (
                  <span className="text-white/35">Direto</span>
                )}
              </span>
              <span className="text-white/65">{roleLabel(s.role)}</span>
              <span className="text-white/65">{s.engine}</span>
              <span className="text-white/50">{s.sshAuth === 'key' ? 'Chave' : 'Senha'}</span>
              <span>
                {s.lastSSHStatus === 'ok' ? (
                  <span className="rounded-lg bg-accent/15 px-2 py-0.5 text-xs font-medium text-accent">
                    OK
                  </span>
                ) : s.lastSSHStatus === 'error' ? (
                  <span className="rounded-lg bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-200">
                    Erro
                  </span>
                ) : (
                  <span className="text-white/35">—</span>
                )}
              </span>
              <span title={dnsHealthRunning ? 'Verificando resolução DNS…' : (s.lastDnsResolutionError ?? undefined)}>
                {dnsHealthRunning ? (
                  <span className="text-[11px] text-white/40">…</span>
                ) : s.lastDnsResolutionStatus === 'ok' ? (
                  <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-xs font-medium text-emerald-200">
                    OK
                  </span>
                ) : s.lastDnsResolutionStatus === 'error' ? (
                  <span className="rounded-lg bg-red-500/15 px-2 py-0.5 text-xs font-medium text-red-200">
                    Falhou
                  </span>
                ) : (
                  <span className="text-white/35">—</span>
                )}
              </span>
              <span className="text-xs text-white/70">
                {s.backupAutoDailyEnabled ? (
                  <span className="inline-flex items-center rounded-md bg-emerald-500/20 px-2 py-0.5 text-emerald-200">
                    Ativo · {s.backupRetentionDays ?? 30}d
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-md bg-white/10 px-2 py-0.5 text-white/55">
                    Inativo · {s.backupRetentionDays ?? 30}d
                  </span>
                )}
              </span>
              <ServerActionsMenu
                server={s}
                onChanged={() => void refresh().catch(() => {})}
                onDeleted={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
              />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
