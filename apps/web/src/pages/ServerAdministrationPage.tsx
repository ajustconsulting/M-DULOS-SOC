import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { Loader2, UserPlus, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type AdminUser = {
  id: string;
  username: string;
  isAdmin: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
};

type AuditRow = {
  id: string;
  at: string;
  username: string;
  action: string;
  description?: string;
  success: boolean;
  detail?: string;
  method?: string;
  path?: string;
  ip?: string;
};


export function ServerAdministrationPage(): ReactElement {
  const { token, user } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditOffset, setAuditOffset] = useState(0);
  const [auditLimit, setAuditLimit] = useState(50);
  const [auditUsername, setAuditUsername] = useState('');
  const [auditAction, setAuditAction] = useState('');
  const [auditFrom, setAuditFrom] = useState('');
  const [auditTo, setAuditTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newIsAdmin, setNewIsAdmin] = useState(false);

  const buildAuditQuery = useCallback((): string => {
    const q = new URLSearchParams();
    q.set('limit', String(auditLimit));
    q.set('offset', String(auditOffset));
    if (auditUsername.trim()) q.set('username', auditUsername.trim());
    if (auditAction.trim()) q.set('action', auditAction.trim());
    if (auditFrom) q.set('from', new Date(`${auditFrom}T00:00:00`).toISOString());
    if (auditTo) q.set('to', new Date(`${auditTo}T23:59:59`).toISOString());
    return q.toString();
  }, [auditLimit, auditOffset, auditUsername, auditAction, auditFrom, auditTo]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, a] = await Promise.all([
        apiFetch<{ items: AdminUser[] }>('/api/admin/users', { token }),
        apiFetch<{ items: AuditRow[]; total: number }>(`/api/admin/audit?${buildAuditQuery()}`, { token }),
      ]);
      setUsers(u.items);
      setAudits(a.items);
      setAuditTotal(a.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar administração');
    } finally {
      setLoading(false);
    }
  }, [token, buildAuditQuery]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    setAuditOffset(0);
  }, [auditUsername, auditAction, auditFrom, auditTo, auditLimit]);

  async function createUser(): Promise<void> {
    setMsg(null);
    setError(null);
    try {
      await apiFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: newUsername,
          password: newPassword,
          isAdmin: newIsAdmin,
        }),
        token,
      });
      setMsg('Usuário criado.');
      setNewUsername('');
      setNewPassword('');
      setNewIsAdmin(false);
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao criar usuário');
    }
  }

  async function toggleAdmin(u: AdminUser): Promise<void> {
    setMsg(null);
    setError(null);
    try {
      await apiFetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isAdmin: !u.isAdmin }),
        token,
      });
      setMsg('Permissão atualizada.');
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao atualizar usuário');
    }
  }

  const isAdmin = Boolean(user?.isAdmin);

  if (loading) {
    return (
      <p className="flex items-center gap-2 text-sm text-white/45">
        <Loader2 className="h-4 w-4 animate-spin" />
        Carregando administração…
      </p>
    );
  }

  if (!isAdmin) {
    return (
      <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
        Apenas usuários administrativos podem acessar esta área.
      </p>
    );
  }

  return (
    <div className="p-6 h-full w-full space-y-6">
      {error ? (
        <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {msg ? (
        <p className="rounded-xl border px-3 py-2 text-sm" style={{ borderColor:'rgba(167,139,250,0.3)', background:'rgba(124,58,237,0.1)', color:'#A78BFA' }}>{msg}</p>
      ) : null}

      <section className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="mb-3 flex items-center gap-2">
          <Users className="h-4 w-4 text-purple-300" strokeWidth={1.75} />
          <h3 className="text-sm font-semibold text-white">Usuários do sistema</h3>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          <input
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            placeholder="novo.usuario"
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-accent/25"
          />
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Senha"
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-accent/25"
          />
          <label className="inline-flex items-center gap-2 text-sm text-white/70">
            <input
              type="checkbox"
              checked={newIsAdmin}
              onChange={(e) => setNewIsAdmin(e.target.checked)}
              className="accent-accent"
            />
            Administrativo
          </label>
          <button
            type="button"
            onClick={() => void createUser()}
            className="inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-white"
            style={{
              background: 'linear-gradient(135deg,#7C3AED,#2563EB)',
              border: '1px solid rgba(167,139,250,0.35)',
              boxShadow: '0 4px 14px rgba(124,58,237,0.35)',
            }}
          >
            <UserPlus className="h-4 w-4" />
            Adicionar
          </button>
        </div>
        <ul className="mt-3 space-y-1.5">
          {users.map((u) => (
            <li
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-black/20 px-3 py-2 text-sm"
            >
              <span className="font-mono text-white/85">{u.username}</span>
              <div className="flex items-center gap-2">
                <span className={`rounded px-2 py-0.5 text-xs ${u.isAdmin ? 'bg-purple-500/20 text-purple-200' : 'bg-white/10 text-white/70'}`}>
                  {u.isAdmin ? 'Administrativo' : 'Padrão'}
                </span>
                <button
                  type="button"
                  onClick={() => void toggleAdmin(u)}
                  className="rounded border border-white/[0.1] px-2 py-1 text-xs text-white/70 hover:bg-white/[0.05]"
                >
                  Alternar perfil
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <h3 className="mb-2 text-sm font-semibold text-white">Auditoria de acesso e ações</h3>
        <div className="mb-3 grid gap-2 sm:grid-cols-5">
          <input
            value={auditUsername}
            onChange={(e) => setAuditUsername(e.target.value)}
            placeholder="Filtrar por usuário"
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-accent/25"
          />
          <input
            value={auditAction}
            onChange={(e) => setAuditAction(e.target.value)}
            placeholder="Filtrar por ação"
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-accent/25"
          />
          <input
            type="date"
            value={auditFrom}
            onChange={(e) => setAuditFrom(e.target.value)}
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-accent/25"
          />
          <input
            type="date"
            value={auditTo}
            onChange={(e) => setAuditTo(e.target.value)}
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-accent/25"
          />
          <select
            value={auditLimit}
            onChange={(e) => setAuditLimit(Number(e.target.value))}
            className="rounded-lg border border-white/[0.08] bg-surface-rail px-2.5 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-accent/25"
          >
            <option value={25}>25 por página</option>
            <option value={50}>50 por página</option>
            <option value={100}>100 por página</option>
          </select>
        </div>
        <ul className="max-h-[min(46vh,480px)] space-y-1.5 overflow-auto">
          {audits.map((a) => (
            <li key={a.id} className="rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-2 text-xs text-white/75">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-white/40">{new Date(a.at).toLocaleString('pt-BR')}</span>
                <span
                  className="rounded px-1.5 py-0.5 font-semibold font-mono"
                  style={{ background: 'rgba(124,58,237,0.12)', color: '#A78BFA', fontSize: '10px' }}
                >
                  {a.username}
                </span>
                <span className={`rounded px-1.5 py-0.5 font-semibold ${a.success ? 'bg-emerald-500/20 text-emerald-200' : 'bg-red-500/20 text-red-200'}`}>
                  {a.success ? '✓' : '✗'}
                </span>
                {/* Human-readable description as primary label */}
                <span className="font-medium text-white/85">
                  {a.description ?? a.action}
                </span>
              </div>
              {/* Action code + IP as secondary info */}
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] text-white/30">{a.action}</span>
                {a.ip && <span className="font-mono text-[10px] text-white/25">IP: {a.ip}</span>}
                {a.detail && <span className="text-[10px] text-white/30">{a.detail}</span>}
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-white/55">
          <span>
            Mostrando {audits.length} de {auditTotal} registros
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={auditOffset <= 0}
              onClick={() => setAuditOffset((prev) => Math.max(0, prev - auditLimit))}
              className="rounded border border-white/[0.1] px-2 py-1 text-xs text-white/70 hover:bg-white/[0.05] disabled:opacity-40"
            >
              Anterior
            </button>
            <button
              type="button"
              disabled={auditOffset + audits.length >= auditTotal}
              onClick={() => setAuditOffset((prev) => prev + auditLimit)}
              className="rounded border border-white/[0.1] px-2 py-1 text-xs text-white/70 hover:bg-white/[0.05] disabled:opacity-40"
            >
              Próxima
            </button>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="rounded border px-2 py-1 text-xs"
              style={{ borderColor:'rgba(167,139,250,0.35)', color:'#A78BFA', background:'rgba(124,58,237,0.08)' }}
            >
              Atualizar
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
