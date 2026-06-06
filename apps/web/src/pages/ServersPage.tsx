import { useCallback, useEffect, useRef, useState, useMemo, type ReactElement } from 'react';
import { Plus, RefreshCw, Search, Server, ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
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
  const [refreshing, setRefreshing] = useState(false);
  const [checkingServers, setCheckingServers] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [search, setSearch] = useState('');
  const [sortCol, setSortCol] = useState<'name' | 'ip' | 'type' | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const cancelledRef = useRef(false);

  // Filtered list derived from search
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let result = items;
    if (q) {
      result = items.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.host.toLowerCase().includes(q) ||
          s.engine.toLowerCase().includes(q) ||
          s.sshUsername.toLowerCase().includes(q),
      );
    }
    if (sortCol) {
      result = [...result].sort((a, b) => {
        let valA = '';
        let valB = '';
        if (sortCol === 'name') { valA = a.name.toLowerCase(); valB = b.name.toLowerCase(); }
        else if (sortCol === 'ip') { valA = a.host.toLowerCase(); valB = b.host.toLowerCase(); }
        else if (sortCol === 'type') { valA = a.engine.toLowerCase(); valB = b.engine.toLowerCase(); }
        
        if (valA < valB) return sortDir === 'asc' ? -1 : 1;
        if (valA > valB) return sortDir === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return result;
  }, [items, search, sortCol, sortDir]);

  const toggleSort = (col: 'name' | 'ip' | 'type') => {
    if (sortCol === col) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  // Fast: just load the stored list (no SSH calls)
  const fetchList = useCallback(async (): Promise<ServerPublic[]> => {
    const data = await apiFetch<{ items: ServerPublic[] }>('/api/servers', { token });
    return Array.isArray(data.items) ? data.items : [];
  }, [token]);



  const verifyServer = useCallback(async (id: string) => {
    if (cancelledRef.current) return;
    setCheckingServers((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    try {
      const res = await apiFetch<{ server: ServerPublic }>(`/api/servers/${id}/verify`, {
        method: 'POST',
        token,
      });
      if (res.server && !cancelledRef.current) {
        setItems((prev) => prev.map((s) => (s.id === id ? res.server : s)));
        setLastUpdate(new Date());
      }
    } catch (e) {
      // ignore individual fail
    } finally {
      if (!cancelledRef.current) {
        setCheckingServers((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }
    }
  }, [token]);

  // Manual refresh: reload list then run SSH + DNS health checks individually
  const refresh = useCallback(async (): Promise<void> => {
    if (loading || refreshing) return;
    setRefreshing(true);
    try {
      // Load base list fast first
      const list = await fetchList();
      if (cancelledRef.current) return;
      setItems(list);
      setLastUpdate(new Date());

      const ids = list.map((s) => s.id);
      // We don't pre-fill checkingServers here anymore, verifyServer handles it.

      const concurrency = 3;
      let i = 0;
      const workers = Array.from({ length: concurrency }, async () => {
        while (i < ids.length) {
          const id = ids[i++];
          if (cancelledRef.current) break;
          await verifyServer(id);
        }
      });
      await Promise.all(workers);
    } catch (e) {
      if (!cancelledRef.current) setError(e instanceof Error ? e.message : 'Erro ao atualizar');
    } finally {
      if (!cancelledRef.current) {
        setRefreshing(false);
      }
    }
  }, [fetchList, token, loading, refreshing]);

  // Initial load: only fetch the stored list — instant, no SSH
  useEffect(() => {
    cancelledRef.current = false;
    (async () => {
      try {
        const list = await fetchList();
        if (!cancelledRef.current) {
          setItems(list);
          setLastUpdate(new Date());
        }
      } catch (e) {
        if (!cancelledRef.current) setError(e instanceof Error ? e.message : 'Erro ao carregar');
      } finally {
        if (!cancelledRef.current) setLoading(false);
      }
    })();
    return () => { cancelledRef.current = true; };
  }, [fetchList]);

  return (
    <div className="flex flex-col gap-4" style={{ paddingBottom: '1.5rem' }}>
      <div className="sticky top-0 z-30 -mx-2 px-2 py-3 mb-2" style={{ background: 'rgba(5, 13, 30, 0.85)', backdropFilter: 'blur(16px)', borderBottom: '1px solid rgba(56,189,248,0.2)', borderRadius: '0 0 16px 16px' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="max-w-2xl text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>
            Cadastre o acesso SSH de cada máquina. Use o menu{' '}
            <strong style={{ color: 'rgba(56,189,248,0.7)' }}>⋯</strong> para{' '}
            <span style={{ color: 'rgba(56,189,248,0.8)' }}>Gerenciar servidor DNS</span>{' '}
            (edição remota de arquivos e painel guiado).
          </p>
          {lastUpdate && (
            <p className="mt-1 text-[11px]" style={{ color: 'rgba(56,189,248,0.45)' }}>
              Atualizado às {lastUpdate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              {checkingServers.size > 0 && (
                <span className="ml-2" style={{ color: 'rgba(56,189,248,0.7)' }}>
                  · Verificando SSH e DNS…
                </span>
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {/* Search */}
          <div
            className="relative flex items-center"
            style={{ minWidth: 200 }}
          >
            <Search
              className="pointer-events-none absolute left-3 h-3.5 w-3.5"
              style={{ color: 'rgba(56,189,248,0.5)' }}
              strokeWidth={2}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Pesquisar servidor…"
              className="rounded-xl py-2 pl-8 pr-3 text-sm outline-none"
              style={{
                background: 'rgba(56,189,248,0.06)',
                border: '1px solid rgba(56,189,248,0.18)',
                color: 'rgba(255,255,255,0.85)',
                width: '100%',
              }}
            />
          </div>
          {/* Refresh: lista + verifica SSH/DNS */}
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 disabled:opacity-50"
            style={{
              background: 'rgba(56,189,248,0.08)',
              border: '1px solid rgba(56,189,248,0.2)',
              color: '#38bdf8',
            }}
            title="Recarregar lista e verificar SSH + DNS"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing || checkingServers.size > 0 ? 'animate-spin' : ''}`}
              strokeWidth={1.75}
            />
            {refreshing ? 'Verificando…' : 'Atualizar'}
          </button>

          <Link
            to="/servidores/novo-dns"
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200"
            style={{
              background: 'rgba(56,189,248,0.06)',
              border: '1px solid rgba(56,189,248,0.25)',
              color: '#38bdf8',
            }}
          >
            Instalação Automatizada
          </Link>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all duration-200"
            style={{
              background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 100%)',
              border: '1px solid rgba(56,189,248,0.4)',
              boxShadow: '0 4px 16px rgba(56,189,248,0.25)',
              color: '#03080f',
            }}
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Novo servidor
          </button>
        </div>
      </div>
      </div>

      <AddServerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={(s) => {
          setItems((prev) => [s, ...prev]);
          void verifyServer(s.id);
        }}
      />

      {/* Table */}
      <div
        className="overflow-x-auto overflow-y-auto rounded-2xl custom-scrollbar"
        style={{
          maxHeight: 'calc(100vh - 180px)',
          background: 'rgba(5, 13, 30, 0.6)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(56,189,248,0.1)',
          boxShadow: '0 8px 40px rgba(0,0,0,0.4)',
        }}
      >
        {/* Header */}
        <div
          className="grid min-w-[1128px] grid-cols-[1fr_1fr_76px_72px_88px_88px_88px_88px_128px_52px] gap-3 px-5 py-3 text-[11px] font-bold uppercase tracking-wide sticky top-0 z-20"
          style={{
            background: 'rgba(5, 13, 30, 0.95)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid rgba(56,189,248,0.15)',
            color: 'rgba(56,189,248,0.5)',
          }}
        >
          <span className="cursor-pointer flex items-center gap-1 hover:text-[#38bdf8] transition-colors" onClick={() => toggleSort('name')}>
            Nome {sortCol === 'name' ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
          </span>
          <span className="cursor-pointer flex items-center gap-1 hover:text-[#38bdf8] transition-colors" onClick={() => toggleSort('ip')}>
            Host · SSH {sortCol === 'ip' ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
          </span>
          <span>Acesso</span>
          <span>Papel</span>
          <span className="cursor-pointer flex items-center gap-1 hover:text-[#38bdf8] transition-colors" onClick={() => toggleSort('type')}>
            Motor {sortCol === 'type' ? (sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-30" />}
          </span>
          <span>Auth</span>
          <span>SSH</span>
          <span>Resolução DNS</span>
          <span>Backup auto</span>
          <span />
        </div>

        {loading ? (
          <div className="flex items-center gap-3 px-5 py-10">
            <RefreshCw className="h-4 w-4 animate-spin" style={{ color: '#38bdf8' }} strokeWidth={1.75} />
            <span className="text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>Carregando servidores…</span>
          </div>
        ) : error ? (
          <div
            className="mx-5 my-4 rounded-xl px-4 py-3 text-sm"
            style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', color: '#fca5a5' }}
          >
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-5 py-14 text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl"
              style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.15)' }}
            >
              <Server className="h-7 w-7" style={{ color: 'rgba(56,189,248,0.6)' }} strokeWidth={1.75} />
            </div>
            <div>
              {items.length === 0 ? (
                <>
                  <p className="text-sm font-semibold text-white/80">Nenhum servidor ainda</p>
                  <p className="mt-1 text-sm text-white/45">
                    Adicione o host, usuário e chave ou senha SSH. Depois abra o gerenciador para editar{' '}
                    <code className="text-white/55">unbound.conf</code>, zonas bind9, etc.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-white/80">Nenhum servidor encontrado</p>
                  <p className="mt-1 text-sm text-white/45">Nenhum resultado para "{search}"</p>
                </>
              )}
            </div>
          </div>
        ) : (
          <div>
            {filtered.map((s, idx) => (
              <div
                key={s.id}
                className="grid min-w-[1128px] grid-cols-[1fr_1fr_76px_72px_88px_88px_88px_88px_128px_52px] gap-3 px-5 py-4 text-sm transition-colors duration-150"
                style={{
                  borderBottom: idx < filtered.length - 1 ? '1px solid rgba(56,189,248,0.05)' : 'none',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(56,189,248,0.03)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
              >
                <span className="truncate font-semibold text-white/90">{s.name}</span>
                <span className="truncate" style={{ color: 'rgba(255,255,255,0.5)' }}>
                  {s.host}:{s.sshPort} · {s.sshUsername}
                </span>
                <span>
                  {s.sshJump ? (
                    <span className="rounded-md px-1.5 py-0.5 text-[11px] font-medium" style={{ background: 'rgba(56,189,248,0.12)', color: '#38bdf8' }}>
                      Proxy
                    </span>
                  ) : (
                    <span style={{ color: 'rgba(255,255,255,0.3)' }}>Direto</span>
                  )}
                </span>
                <span style={{ color: 'rgba(255,255,255,0.65)' }}>{roleLabel(s.role)}</span>
                <span style={{ color: 'rgba(255,255,255,0.65)' }}>{s.engine}</span>
                <span style={{ color: 'rgba(255,255,255,0.45)' }}>{s.sshAuth === 'key' ? 'Chave' : 'Senha'}</span>
                <span>
                  {checkingServers.has(s.id) ? (
                    <span className="text-[11px]" style={{ color: 'rgba(56,189,248,0.5)' }}>…</span>
                  ) : s.lastSSHStatus === 'ok' ? (
                    <span className="rounded-lg px-2 py-0.5 text-xs font-semibold" style={{ background: 'rgba(56,189,248,0.15)', color: '#38bdf8' }}>
                      OK
                    </span>
                  ) : s.lastSSHStatus === 'error' ? (
                    <span className="rounded-lg px-2 py-0.5 text-xs font-semibold" style={{ background: 'rgba(239,68,68,0.15)', color: '#fca5a5' }}>
                      Erro
                    </span>
                  ) : (
                    <span style={{ color: 'rgba(255,255,255,0.25)' }}>—</span>
                  )}
                </span>
                <span title={checkingServers.has(s.id) ? 'Verificando…' : (s.lastDnsResolutionError ?? undefined)}>
                  {checkingServers.has(s.id) ? (
                    <span className="text-[11px]" style={{ color: 'rgba(56,189,248,0.5)' }}>…</span>
                  ) : s.lastDnsResolutionStatus === 'ok' ? (
                    <span className="rounded-lg px-2 py-0.5 text-xs font-semibold" style={{ background: 'rgba(34,197,94,0.15)', color: '#86efac' }}>
                      OK
                    </span>
                  ) : s.lastDnsResolutionStatus === 'error' ? (
                    <span className="rounded-lg px-2 py-0.5 text-xs font-semibold" style={{ background: 'rgba(239,68,68,0.15)', color: '#fca5a5' }}>
                      Falhou
                    </span>
                  ) : (
                    <span style={{ color: 'rgba(255,255,255,0.25)' }}>—</span>
                  )}
                </span>
                <span className="text-xs">
                  {s.backupAutoDailyEnabled ? (
                    <span className="inline-flex items-center rounded-md px-2 py-0.5" style={{ background: 'rgba(34,197,94,0.12)', color: '#86efac' }}>
                      Ativo · {s.backupRetentionDays ?? 30}d
                    </span>
                  ) : (
                    <span className="inline-flex items-center rounded-md px-2 py-0.5" style={{ background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.45)' }}>
                      Inativo · {s.backupRetentionDays ?? 30}d
                    </span>
                  )}
                </span>
                <div className="flex items-center justify-end">
                  <ServerActionsMenu
                    server={s}
                    onChanged={() => void fetchList().then(setItems).catch(() => {})}
                    onDeleted={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
