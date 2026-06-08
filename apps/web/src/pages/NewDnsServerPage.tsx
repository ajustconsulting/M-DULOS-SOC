import { useEffect, useMemo, useState, type FormEvent, type ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, TerminalSquare, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type JobState = {
  id: string;
  status: 'running' | 'success' | 'error';
  lines: string[];
  nextCursor: number;
  done: boolean;
  error: string | null;
  serverId: string;
  serverName: string;
  finishedAt?: string;
};

export function NewDnsServerPage(): ReactElement {
  const { token } = useAuth();
  const linuxVersion = 'Debian 13 - Trixie';
  const role: 'recursive' = 'recursive';
  const [name, setName] = useState('');
  const [host, setHost] = useState('');
  const [sshPort, setSshPort] = useState('22');
  const [sshUsername, setSshUsername] = useState('');
  const [sshAuth, setSshAuth] = useState<'key' | 'password'>('key');
  const [sshPrivateKey, setSshPrivateKey] = useState('');
  const [sshKeyPassphrase, setSshKeyPassphrase] = useState('');
  const [sshPassword, setSshPassword] = useState('');
  const [sshIsSudoUser, setSshIsSudoUser] = useState(true);
  const [sshRootPassword, setSshRootPassword] = useState('');
  const [useJumpHost, setUseJumpHost] = useState(false);
  const [sshJumpHost, setSshJumpHost] = useState('');
  const [sshJumpPort, setSshJumpPort] = useState('22');
  const [sshJumpUsername, setSshJumpUsername] = useState('');
  const [sshJumpAuth, setSshJumpAuth] = useState<'key' | 'password'>('key');
  const [sshJumpPrivateKey, setSshJumpPrivateKey] = useState('');
  const [sshJumpKeyPassphrase, setSshJumpKeyPassphrase] = useState('');
  const [sshJumpPassword, setSshJumpPassword] = useState('');
  const [recursionBlocks, setRecursionBlocks] = useState('10.0.0.0/8\n192.168.0.0/16');
  const [jobId, setJobId] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const [terminalLines, setTerminalLines] = useState<string[]>([]);
  const [job, setJob] = useState<JobState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  async function startProvision(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setStarting(true);
    setTerminalLines([]);
    setCursor(0);
    setJob(null);
    setJobId(null);
    try {
      const body: Record<string, unknown> = {
        name,
        host,
        sshPort: Number(sshPort) || 22,
        sshUsername,
        sshAuth,
        sshIsSudoUser,
        role,
        linuxVersion,
        recursionBlocks,
      };
      if (sshAuth === 'key') {
        body.sshPrivateKey = sshPrivateKey;
        if (sshKeyPassphrase) body.sshKeyPassphrase = sshKeyPassphrase;
      } else {
        body.sshPassword = sshPassword;
      }
      if (!sshIsSudoUser) body.sshRootPassword = sshRootPassword;
      if (useJumpHost) {
        body.sshJumpHost = sshJumpHost.trim();
        body.sshJumpPort = Number(sshJumpPort) || 22;
        body.sshJumpUsername = sshJumpUsername.trim();
        body.sshJumpAuth = sshJumpAuth;
        if (sshJumpAuth === 'key') {
          body.sshJumpPrivateKey = sshJumpPrivateKey;
          if (sshJumpKeyPassphrase) body.sshJumpKeyPassphrase = sshJumpKeyPassphrase;
        } else {
          body.sshJumpPassword = sshJumpPassword;
        }
      }
      const res = await apiFetch<{ jobId: string }>('/api/servers/provision/unbound/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        token,
      });
      setJobId(res.jobId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao iniciar provisionamento');
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => {
    if (!jobId) return;
    let alive = true;
    const poll = async (): Promise<void> => {
      try {
        const r = await apiFetch<JobState>(
          `/api/servers/provision/unbound/${encodeURIComponent(jobId)}?cursor=${cursor}`,
          { token },
        );
        if (!alive) return;
        setJob(r);
        if (r.lines.length > 0) {
          setTerminalLines((prev) => [...prev, ...r.lines]);
          setCursor(r.nextCursor);
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Erro ao acompanhar instalação');
      }
    };
    void poll();
    const id = window.setInterval(() => {
      void poll();
    }, 1000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [jobId, cursor, token]);

  const statusBadge = useMemo(() => {
    if (!job) return null;
    if (job.status === 'running') return 'text-purple-200 bg-purple-500/20';
    if (job.status === 'success') return 'text-emerald-200 bg-emerald-500/20';
    return 'text-red-200 bg-red-500/20';
  }, [job]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/servidores" className="text-xs font-medium hover:underline" style={{ color: 'rgba(167,139,250,0.85)' }}>
            ← Servidores
          </Link>
          <h2 className="mt-2 text-lg font-semibold text-white">
            Instalação Automatizada
          </h2>
          <p className="mt-1 text-sm text-white/45">
            Cadastro + provisionamento automatizado com logs em tempo real.
          </p>
        </div>
      </div>

      <form onSubmit={(e) => void startProvision(e)} className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-white/55">Nome do servidor</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
              placeholder="DNS Cliente X"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-white/55">Host / IP</span>
            <input
              required
              value={host}
              onChange={(e) => setHost(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-white/55">Porta SSH</span>
            <input
              required
              value={sshPort}
              onChange={(e) => setSshPort(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-white/55">Usuário SSH</span>
            <input
              required
              value={sshUsername}
              onChange={(e) => setSshUsername(e.target.value)}
              className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-white/55">Versão Linux</span>
            <input
              required
              value={linuxVersion}
              readOnly
              className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-white/55">Papel DNS</span>
            <input
              readOnly
              value="Unbound - Recursivo"
              className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
            />
          </label>

          <fieldset className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-rail/40 p-3 sm:col-span-2">
            <legend className="px-1 text-xs font-medium text-white/55">Autenticação SSH</legend>
            <div className="flex gap-4 text-sm">
              <label className="flex cursor-pointer items-center gap-2 text-white/75">
                <input
                  type="radio"
                  name="sshAuth"
                  checked={sshAuth === 'key'}
                  onChange={() => setSshAuth('key')}
                  className="accent-accent"
                />
                Chave privada
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-white/75">
                <input
                  type="radio"
                  name="sshAuth"
                  checked={sshAuth === 'password'}
                  onChange={() => setSshAuth('password')}
                  className="accent-accent"
                />
                Senha
              </label>
            </div>
            {sshAuth === 'key' ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[11px] text-white/45">Chave privada</span>
                  <textarea
                    required
                    value={sshPrivateKey}
                    onChange={(e) => setSshPrivateKey(e.target.value)}
                    rows={5}
                    className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 font-mono text-xs text-white/90 outline-none ring-accent/25 focus:ring-2"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-[11px] text-white/45">Passphrase (opcional)</span>
                  <input
                    type="password"
                    value={sshKeyPassphrase}
                    onChange={(e) => setSshKeyPassphrase(e.target.value)}
                    className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                  />
                </label>
              </div>
            ) : (
              <label className="block">
                <span className="mb-1 block text-[11px] text-white/45">Senha SSH</span>
                <input
                  required
                  type="password"
                  value={sshPassword}
                  onChange={(e) => setSshPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                />
              </label>
            )}
          </fieldset>

          <fieldset className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-rail/40 p-3 sm:col-span-2">
            <legend className="px-1 text-xs font-medium text-white/55">Privilégio administrativo</legend>
            <div className="flex gap-4 text-sm">
              <label className="flex cursor-pointer items-center gap-2 text-white/75">
                <input
                  type="radio"
                  name="sshPrivilege"
                  checked={sshIsSudoUser}
                  onChange={() => setSshIsSudoUser(true)}
                  className="accent-accent"
                />
                Usuário possui sudo
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-white/75">
                <input
                  type="radio"
                  name="sshPrivilege"
                  checked={!sshIsSudoUser}
                  onChange={() => setSshIsSudoUser(false)}
                  className="accent-accent"
                />
                Sem sudo (senha root)
              </label>
            </div>
            {!sshIsSudoUser ? (
              <label className="block">
                <span className="mb-1 block text-[11px] text-white/45">Senha de root</span>
                <input
                  required
                  type="password"
                  value={sshRootPassword}
                  onChange={(e) => setSshRootPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                />
              </label>
            ) : null}
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-white/[0.06] bg-surface-rail/30 p-3 sm:col-span-2">
            <legend className="px-1 text-xs font-medium text-white/55">Servidor de Salto (Jump host)</legend>
            <p className="text-[11px] leading-relaxed text-white/40">
              Opcional. Use quando o DNS estiver em rede privada e o acesso ocorrer primeiro por um bastion.
            </p>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-white/75">
              <input
                type="checkbox"
                checked={useJumpHost}
                onChange={(e) => setUseJumpHost(e.target.checked)}
                className="rounded border-white/20 bg-surface-rail accent-accent"
              />
              Usar Servidor de Salto
            </label>
            {useJumpHost ? (
              <div className="space-y-3 border-t border-white/[0.06] pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-[11px] text-white/45">Host / IP do salto</span>
                    <input
                      required={useJumpHost}
                      value={sshJumpHost}
                      onChange={(e) => setSshJumpHost(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                      placeholder="bastion.exemplo.com"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-white/45">Porta SSH do salto</span>
                    <input
                      required={useJumpHost}
                      value={sshJumpPort}
                      onChange={(e) => setSshJumpPort(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-[11px] text-white/45">Usuário SSH no salto</span>
                    <input
                      required={useJumpHost}
                      value={sshJumpUsername}
                      onChange={(e) => setSshJumpUsername(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                    />
                  </label>
                </div>
                <div className="flex gap-4 text-sm">
                  <label className="flex cursor-pointer items-center gap-2 text-white/75">
                    <input
                      type="radio"
                      name="sshJumpAuth"
                      checked={sshJumpAuth === 'key'}
                      onChange={() => setSshJumpAuth('key')}
                      className="accent-accent"
                    />
                    Chave no salto
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-white/75">
                    <input
                      type="radio"
                      name="sshJumpAuth"
                      checked={sshJumpAuth === 'password'}
                      onChange={() => setSshJumpAuth('password')}
                      className="accent-accent"
                    />
                    Senha no salto
                  </label>
                </div>
                {sshJumpAuth === 'key' ? (
                  <div className="space-y-2">
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-white/45">Chave privada (salto)</span>
                      <textarea
                        required={useJumpHost}
                        value={sshJumpPrivateKey}
                        onChange={(e) => setSshJumpPrivateKey(e.target.value)}
                        rows={4}
                        className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 font-mono text-xs text-white/90 outline-none ring-accent/25 focus:ring-2"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-white/45">Passphrase (opcional)</span>
                      <input
                        type="password"
                        value={sshJumpKeyPassphrase}
                        onChange={(e) => setSshJumpKeyPassphrase(e.target.value)}
                        className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                      />
                    </label>
                  </div>
                ) : (
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-white/45">Senha SSH do salto</span>
                    <input
                      required={useJumpHost}
                      type="password"
                      value={sshJumpPassword}
                      onChange={(e) => setSshJumpPassword(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                    />
                  </label>
                )}
              </div>
            ) : null}
          </fieldset>

          <label className="block sm:col-span-2">
            <span className="mb-1 block text-xs font-medium text-white/55">Blocos liberados para recursão</span>
            <textarea
              required
              value={recursionBlocks}
              onChange={(e) => setRecursionBlocks(e.target.value)}
              rows={4}
              className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 font-mono text-xs text-white/90 outline-none ring-accent/25 focus:ring-2"
              placeholder={'10.0.0.0/8\n172.16.0.0/12 allow\n192.168.0.0/16'}
            />
          </label>
        </div>

        {error ? (
          <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={starting || (job?.status === 'running')}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            style={{
              background: 'linear-gradient(135deg,#7C3AED,#2563EB)',
              border: '1px solid rgba(167,139,250,0.35)',
              boxShadow: '0 4px 16px rgba(124,58,237,0.35)',
            }}
          >
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" strokeWidth={1.75} />}
            {starting ? 'Iniciando...' : 'Provisionar e cadastrar'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-white/[0.06] bg-surface-card p-4 shadow-card">
        <div className="mb-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TerminalSquare className="h-4 w-4 text-emerald-300" strokeWidth={1.75} />
            <p className="text-sm font-semibold text-white">Instalação em tempo real</p>
          </div>
          {job ? (
            <span className={`rounded px-2 py-1 text-[10px] font-semibold uppercase ${statusBadge ?? ''}`}>
              {job.status}
            </span>
          ) : null}
        </div>
        {job?.status === 'success' ? (
          <p className="mb-2 text-xs text-emerald-200">
            Servidor criado com sucesso.{' '}
            <Link to={`/servidores/${job.serverId}`} className="underline hover:text-emerald-100">
              Abrir {job.serverName}
            </Link>
          </p>
        ) : null}
        <pre className="max-h-[min(48vh,460px)] overflow-auto rounded-xl border border-white/[0.08] bg-black/45 p-3 font-mono text-[11px] leading-relaxed text-emerald-100">
          {terminalLines.length > 0
            ? terminalLines.join('\n')
            : 'Aguardando início do provisionamento...'}
        </pre>
      </div>
    </div>
  );
}

