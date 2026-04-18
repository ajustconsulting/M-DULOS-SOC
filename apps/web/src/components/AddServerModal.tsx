import { useState, type FormEvent, type ReactElement } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export type ServerPublic = {
  id: string;
  name: string;
  host: string;
  sshPort: number;
  sshUsername: string;
  sshAuth: 'key' | 'password';
  sshIsSudoUser: boolean;
  hasPrivateKey: boolean;
  hasPassword: boolean;
  hasRootPassword: boolean;
  role: 'authoritative' | 'recursive' | 'both';
  engine: 'bind9' | 'unbound';
  clientId: string | null;
  createdAt: string;
  updatedAt: string;
  lastSSHCheckAt?: string;
  lastSSHStatus?: 'ok' | 'error';
  /** Mensagem da última falha SSH (somente após teste ou erro) */
  lastSSHError?: string;
  lastDnsResolutionCheckAt?: string;
  lastDnsResolutionStatus?: 'ok' | 'error';
  lastDnsResolutionError?: string;
  /** Unbound: ficheiro allowlist para política/cache em Gerenciar servidor (vazio = padrão). */
  unboundPolicyConfigPath?: string;
  /** Hostnames extra para os mesmos testes DNS da Visão geral. */
  dnsProbeExtraHosts?: string[];
  backupAutoDailyEnabled?: boolean;
  backupRetentionDays?: number;
  backupAutoLastRunAt?: string;
  sshJump: {
    host: string;
    port: number;
    username: string;
    auth: 'key' | 'password';
    hasPrivateKey: boolean;
    hasPassword: boolean;
  } | null;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: (s: ServerPublic) => void;
};

export function AddServerModal({ open, onClose, onCreated }: Props): ReactElement | null {
  const { token } = useAuth();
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
  const [role, setRole] = useState<'authoritative' | 'recursive' | 'both'>('authoritative');
  const [engine, setEngine] = useState<'bind9' | 'unbound'>('bind9');
  const [useJumpHost, setUseJumpHost] = useState(false);
  const [sshJumpHost, setSshJumpHost] = useState('');
  const [sshJumpPort, setSshJumpPort] = useState('22');
  const [sshJumpUsername, setSshJumpUsername] = useState('');
  const [sshJumpAuth, setSshJumpAuth] = useState<'key' | 'password'>('key');
  const [sshJumpPrivateKey, setSshJumpPrivateKey] = useState('');
  const [sshJumpKeyPassphrase, setSshJumpKeyPassphrase] = useState('');
  const [sshJumpPassword, setSshJumpPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function reset(): void {
    setName('');
    setHost('');
    setSshPort('22');
    setSshUsername('');
    setSshAuth('key');
    setSshPrivateKey('');
    setSshKeyPassphrase('');
    setSshPassword('');
    setSshIsSudoUser(true);
    setSshRootPassword('');
    setRole('authoritative');
    setEngine('bind9');
    setUseJumpHost(false);
    setSshJumpHost('');
    setSshJumpPort('22');
    setSshJumpUsername('');
    setSshJumpAuth('key');
    setSshJumpPrivateKey('');
    setSshJumpKeyPassphrase('');
    setSshJumpPassword('');
    setError(null);
  }

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const body: Record<string, unknown> = {
        name,
        host,
        sshPort: Number(sshPort) || 22,
        sshUsername,
        sshAuth,
        sshIsSudoUser,
        role,
        engine,
        clientId: null,
      };
      if (sshAuth === 'key') {
        body.sshPrivateKey = sshPrivateKey;
        if (sshKeyPassphrase) body.sshKeyPassphrase = sshKeyPassphrase;
      } else {
        body.sshPassword = sshPassword;
      }
      if (!sshIsSudoUser) {
        body.sshRootPassword = sshRootPassword;
      }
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
      const data = await apiFetch<{ server: ServerPublic }>('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        token,
      });
      onCreated(data.server);
      reset();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao cadastrar');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/[0.08] bg-surface-card shadow-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-server-title"
      >
        <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <h2 id="add-server-title" className="text-lg font-semibold text-white">
            Novo servidor DNS
          </h2>
          <button
            type="button"
            onClick={() => {
              reset();
              onClose();
            }}
            className="rounded-lg p-2 text-white/50 hover:bg-white/[0.06] hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4 px-5 py-5">
          <p className="text-sm text-white/45">
            Credenciais SSH ficam armazenadas no volume da API — proteja o host e use chaves dedicadas.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-white/55">Nome</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                placeholder="Cliente A — autoritativo"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/55">Host / IP do DNS</span>
              <input
                required
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                placeholder="10.0.0.5 (alcançável a partir do proxy, se usar)"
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
            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-medium text-white/55">Usuário SSH</span>
              <input
                required
                value={sshUsername}
                onChange={(e) => setSshUsername(e.target.value)}
                className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                placeholder="root ou deploy"
              />
            </label>
          </div>

          <fieldset className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-rail/40 p-3">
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
              <div className="space-y-2">
                <label className="block">
                  <span className="mb-1 block text-[11px] text-white/45">PEM (OpenSSH)</span>
                  <textarea
                    required
                    value={sshPrivateKey}
                    onChange={(e) => setSshPrivateKey(e.target.value)}
                    rows={6}
                    className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 font-mono text-xs text-white/90 outline-none ring-accent/25 focus:ring-2"
                    placeholder="-----BEGIN OPENSSH PRIVATE KEY-----"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-white/45">Passphrase da chave (opcional)</span>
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

          <fieldset className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-rail/40 p-3">
            <legend className="px-1 text-xs font-medium text-white/55">Privilégio no host remoto</legend>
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
                Sem sudo (usar root)
              </label>
            </div>
            {!sshIsSudoUser ? (
              <label className="block">
                <span className="mb-1 block text-[11px] text-white/45">Senha de root</span>
                <input
                  required={!sshIsSudoUser}
                  type="password"
                  value={sshRootPassword}
                  onChange={(e) => setSshRootPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                />
              </label>
            ) : (
              <p className="text-[11px] text-white/40">
                Use esta opção quando o usuário SSH consegue executar comandos administrativos via sudo.
              </p>
            )}
          </fieldset>

          <fieldset className="space-y-3 rounded-xl border border-white/[0.06] bg-surface-rail/30 p-3">
            <legend className="px-1 text-xs font-medium text-white/55">Proxy SSH (Jump host)</legend>
            <p className="text-[11px] leading-relaxed text-white/40">
              Opcional. Use quando o DNS estiver em rede privada: primeiro conectamos ao servidor ponte
              (IP público ou acessível), depois ao host acima pela porta SSH.
            </p>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-white/75">
              <input
                type="checkbox"
                checked={useJumpHost}
                onChange={(e) => setUseJumpHost(e.target.checked)}
                className="rounded border-white/20 bg-surface-rail accent-accent"
              />
              Usar servidor proxy / bastion
            </label>
            {useJumpHost ? (
              <div className="space-y-3 border-t border-white/[0.06] pt-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-[11px] text-white/45">Host / IP do proxy</span>
                    <input
                      required={useJumpHost}
                      value={sshJumpHost}
                      onChange={(e) => setSshJumpHost(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                      placeholder="bastion.exemplo.com"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-white/45">Porta SSH do proxy</span>
                    <input
                      required={useJumpHost}
                      value={sshJumpPort}
                      onChange={(e) => setSshJumpPort(e.target.value)}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
                    />
                  </label>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-[11px] text-white/45">Usuário SSH no proxy</span>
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
                    Chave no proxy
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-white/75">
                    <input
                      type="radio"
                      name="sshJumpAuth"
                      checked={sshJumpAuth === 'password'}
                      onChange={() => setSshJumpAuth('password')}
                      className="accent-accent"
                    />
                    Senha no proxy
                  </label>
                </div>
                {sshJumpAuth === 'key' ? (
                  <div className="space-y-2">
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-white/45">Chave privada (proxy)</span>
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
                    <span className="mb-1 block text-[11px] text-white/45">Senha SSH do proxy</span>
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

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/55">Papel DNS</span>
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as 'authoritative' | 'recursive' | 'both')
                }
                className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
              >
                <option value="authoritative">Autoritativo</option>
                <option value="recursive">Recursivo</option>
                <option value="both">Ambos</option>
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-white/55">Motor</span>
              <select
                value={engine}
                onChange={(e) => setEngine(e.target.value as 'bind9' | 'unbound')}
                className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2"
              >
                <option value="bind9">bind9</option>
                <option value="unbound">Unbound</option>
              </select>
            </label>
          </div>

          {error ? (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                reset();
                onClose();
              }}
              className="rounded-xl border border-white/[0.1] px-4 py-2.5 text-sm font-medium text-white/70 hover:bg-white/[0.05]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-surface hover:bg-accent/90 disabled:opacity-50"
            >
              {loading ? 'Salvando…' : 'Cadastrar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
