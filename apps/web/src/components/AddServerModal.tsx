import { useState, useEffect, type FormEvent, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Eye, EyeOff, Loader2, Wifi, X, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export type ServerPublic = {
  id: string; name: string; host: string; sshPort: number;
  sshUsername: string; sshAuth: 'key' | 'password'; sshIsSudoUser: boolean;
  hasPrivateKey: boolean; hasPassword: boolean; hasRootPassword: boolean;
  role: 'authoritative' | 'recursive' | 'both'; engine: 'bind9' | 'unbound';
  clientId: string | null; createdAt: string; updatedAt: string;
  lastSSHCheckAt?: string; lastSSHStatus?: 'ok' | 'error'; lastSSHError?: string;
  lastDnsResolutionCheckAt?: string; lastDnsResolutionStatus?: 'ok' | 'error';
  lastDnsResolutionError?: string; unboundPolicyConfigPath?: string;
  dnsProbeExtraHosts?: string[]; backupAutoDailyEnabled?: boolean;
  backupRetentionDays?: number; backupAutoLastRunAt?: string;
  sshJump: { host: string; port: number; username: string; auth: 'key' | 'password'; hasPrivateKey: boolean; hasPassword: boolean; } | null;
};

type Props = { open: boolean; onClose: () => void; onCreated: (s: ServerPublic) => void; onUpdated?: (s: ServerPublic) => void; serverToEdit?: ServerPublic; };

// ── Password input with show/hide toggle ─────────────────────────────────────
function PasswordInput({ value, onChange, placeholder, required, className }: {
  value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean; className?: string;
}): ReactElement {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className={`w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 pr-9 text-sm text-white outline-none ring-accent/25 focus:ring-2 ${className ?? ''}`}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShow((v) => !v)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/35 hover:text-white/70"
        aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
      >
        {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

// ── SSH test result banner ───────────────────────────────────────────────────
type SshTestState = { status: 'idle' | 'testing' | 'ok' | 'error'; message: string };

export function AddServerModal({ open, onClose, onCreated, onUpdated, serverToEdit }: Props): ReactElement | null {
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
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [sshTest, setSshTest] = useState<SshTestState>({ status: 'idle', message: '' });

  useEffect(() => {
    if (open && serverToEdit) {
      setName(serverToEdit.name); setHost(serverToEdit.host);
      setSshPort(String(serverToEdit.sshPort)); setSshUsername(serverToEdit.sshUsername);
      setSshAuth(serverToEdit.sshAuth); setSshIsSudoUser(serverToEdit.sshIsSudoUser);
      setRole(serverToEdit.role); setEngine(serverToEdit.engine);
      // Clear credential fields — user must re-enter only if they want to change them
      setSshPrivateKey('');
      setSshKeyPassphrase('');
      setSshPassword('');
      setSshRootPassword('');
      if (serverToEdit.sshJump) {
        setUseJumpHost(true); setSshJumpHost(serverToEdit.sshJump.host);
        setSshJumpPort(String(serverToEdit.sshJump.port)); setSshJumpUsername(serverToEdit.sshJump.username);
        setSshJumpAuth(serverToEdit.sshJump.auth);
        setSshJumpPrivateKey('');
        setSshJumpKeyPassphrase('');
        setSshJumpPassword('');
      } else { setUseJumpHost(false); }
      setSshTest({ status: 'idle', message: '' });
      setSaveSuccess(false);
      setError(null);
    } else if (open) { reset(); }
  }, [open, serverToEdit]);

  if (!open) return null;

  function reset(): void {
    setName(''); setHost(''); setSshPort('22'); setSshUsername('');
    setSshAuth('key'); setSshPrivateKey(''); setSshKeyPassphrase('');
    setSshPassword(''); setSshIsSudoUser(true); setSshRootPassword('');
    setRole('authoritative'); setEngine('bind9'); setUseJumpHost(false);
    setSshJumpHost(''); setSshJumpPort('22'); setSshJumpUsername('');
    setSshJumpAuth('key'); setSshJumpPrivateKey(''); setSshJumpKeyPassphrase('');
    setSshJumpPassword(''); setError(null); setSaveSuccess(false);
    setSshTest({ status: 'idle', message: '' });
  }

  function buildBody(): Record<string, unknown> {
    const body: Record<string, unknown> = {
      name, host, sshPort: Number(sshPort) || 22, sshUsername,
      sshAuth, sshIsSudoUser, role, engine, clientId: null,
    };
    if (sshAuth === 'key') { body.sshPrivateKey = sshPrivateKey; if (sshKeyPassphrase) body.sshKeyPassphrase = sshKeyPassphrase; }
    else { body.sshPassword = sshPassword; }
    if (!sshIsSudoUser) body.sshRootPassword = sshRootPassword;
    if (useJumpHost) {
      body.sshJumpHost = sshJumpHost.trim(); body.sshJumpPort = Number(sshJumpPort) || 22;
      body.sshJumpUsername = sshJumpUsername.trim(); body.sshJumpAuth = sshJumpAuth;
      if (sshJumpAuth === 'key') { body.sshJumpPrivateKey = sshJumpPrivateKey; if (sshJumpKeyPassphrase) body.sshJumpKeyPassphrase = sshJumpKeyPassphrase; }
      else { body.sshJumpPassword = sshJumpPassword; }
    } else {
      // Explicitly signal backend to remove the jump host
      body.sshJumpHost = '';
    }
    return body;
  }

  async function testSsh(): Promise<void> {
    setSshTest({ status: 'testing', message: 'Testando conexão SSH…' });
    try {
      // Build credentials payload from current form state (no server is saved)
      const payload: Record<string, unknown> = {
        host,
        sshPort: Number(sshPort) || 22,
        sshUsername,
        sshAuth,
        sshIsSudoUser,
      };
      if (sshAuth === 'key') {
        // For edit: if no new key typed, we can't test key-auth without persisting
        // So we require at least the existing saved record — fall back to per-id test
        if (!sshPrivateKey && serverToEdit?.hasPrivateKey) {
          // Use the saved record's credentials
          const res = await apiFetch<{ ok: boolean; error?: string }>(
            `/api/servers/${serverToEdit.id}/ssh/test`, { method: 'POST', token }
          );
          setSshTest({ status: res.ok ? 'ok' : 'error', message: res.ok ? `✓ SSH OK — ${host}:${sshPort}` : (res.error ?? 'Conexão SSH falhou') });
          return;
        }
        payload.sshPrivateKey = sshPrivateKey;
        if (sshKeyPassphrase) payload.sshKeyPassphrase = sshKeyPassphrase;
      } else {
        if (!sshPassword && serverToEdit?.hasPassword) {
          // Use the saved record's credentials
          const res = await apiFetch<{ ok: boolean; error?: string }>(
            `/api/servers/${serverToEdit.id}/ssh/test`, { method: 'POST', token }
          );
          setSshTest({ status: res.ok ? 'ok' : 'error', message: res.ok ? `✓ SSH OK — ${host}:${sshPort}` : (res.error ?? 'Conexão SSH falhou') });
          return;
        }
        payload.sshPassword = sshPassword;
      }
      if (!sshIsSudoUser && sshRootPassword) payload.sshRootPassword = sshRootPassword;
      if (useJumpHost && sshJumpHost) {
        payload.sshJumpHost = sshJumpHost.trim();
        payload.sshJumpPort = Number(sshJumpPort) || 22;
        payload.sshJumpUsername = sshJumpUsername.trim();
        payload.sshJumpAuth = sshJumpAuth;
        if (sshJumpAuth === 'key') {
          payload.sshJumpPrivateKey = sshJumpPrivateKey;
          if (sshJumpKeyPassphrase) payload.sshJumpKeyPassphrase = sshJumpKeyPassphrase;
        } else {
          payload.sshJumpPassword = sshJumpPassword;
        }
      }
      const res = await apiFetch<{ ok: boolean; error?: string }>('/api/servers/ssh/test-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        token,
      });
      setSshTest({ status: res.ok ? 'ok' : 'error', message: res.ok ? `✓ SSH OK — ${host}:${sshPort}` : (res.error ?? 'Conexão SSH falhou') });
    } catch (e) {
      setSshTest({ status: 'error', message: e instanceof Error ? e.message : 'Erro ao testar SSH' });
    }
  }


  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault(); setError(null); setSaveSuccess(false); setLoading(true);
    try {
      let data: { server: ServerPublic };
      if (serverToEdit) {
        data = await apiFetch<{ server: ServerPublic }>(`/api/servers/${serverToEdit.id}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildBody()), token,
        });
        // On edit: stay open, show success banner, notify parent to refresh list
        setSaveSuccess(true);
        if (onUpdated) onUpdated(data.server);
      } else {
        data = await apiFetch<{ server: ServerPublic }>('/api/servers', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildBody()), token,
        });
        onCreated(data.server); reset(); onClose();
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha ao salvar'); }
    finally { setLoading(false); }
  }

  const inputCls = 'w-full rounded-xl border border-white/[0.08] bg-surface-rail px-3 py-2.5 text-sm text-white outline-none ring-accent/25 focus:ring-2';
  const labelCls = 'mb-1 block text-xs font-medium text-white/55';

  const modal = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) { reset(); onClose(); } }}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/[0.08]"
        style={{ background: 'rgba(5,13,30,0.97)', boxShadow: '0 30px 80px rgba(0,0,0,0.7)' }}
        role="dialog" aria-modal="true"
      >
        {/* Header */}
        <div className="flex flex-shrink-0 items-center justify-between border-b border-white/[0.06] px-5 py-4">
          <h2 className="text-lg font-semibold text-white">
            {serverToEdit ? 'Editar servidor DNS' : 'Novo servidor DNS'}
          </h2>
          <button type="button" onClick={() => { reset(); onClose(); }}
            className="rounded-lg p-2 text-white/50 hover:bg-white/[0.06] hover:text-white">
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-4 px-5 py-5" id="server-form">
            <p className="text-sm text-white/40">
              Credenciais SSH ficam armazenadas no volume da API — proteja o host e use chaves dedicadas.
            </p>

            {/* Name + Host + Port + User */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className={labelCls}>Nome</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Cliente A — autoritativo" />
              </label>
              <label className="block">
                <span className={labelCls}>Host / IP do DNS</span>
                <input required value={host} onChange={(e) => setHost(e.target.value)} className={inputCls} placeholder="10.0.0.5" />
              </label>
              <label className="block">
                <span className={labelCls}>Porta SSH</span>
                <input required value={sshPort} onChange={(e) => setSshPort(e.target.value)} className={inputCls} />
              </label>
              <label className="block sm:col-span-2">
                <span className={labelCls}>Usuário SSH</span>
                <input required value={sshUsername} onChange={(e) => setSshUsername(e.target.value)} className={inputCls} placeholder="root ou deploy" />
              </label>
            </div>

            {/* Auth */}
            <fieldset className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-rail/40 p-3">
              <legend className="px-1 text-xs font-medium text-white/55">Autenticação SSH</legend>
              <div className="flex gap-4 text-sm">
                {(['key', 'password'] as const).map((v) => (
                  <label key={v} className="flex cursor-pointer items-center gap-2 text-white/75">
                    <input type="radio" name="sshAuth" checked={sshAuth === v} onChange={() => setSshAuth(v)} className="accent-accent" />
                    {v === 'key' ? 'Chave privada' : 'Senha'}
                  </label>
                ))}
              </div>
              {sshAuth === 'key' ? (
                <div className="space-y-2">
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-white/45">PEM (OpenSSH)</span>
                    <textarea required={!serverToEdit?.hasPrivateKey} value={sshPrivateKey} onChange={(e) => setSshPrivateKey(e.target.value)} rows={5}
                      className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 font-mono text-xs text-white/90 outline-none ring-accent/25 focus:ring-2"
                      placeholder={serverToEdit?.hasPrivateKey ? '(Chave salva — deixe em branco para manter)' : '-----BEGIN OPENSSH PRIVATE KEY-----'} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] text-white/45">Passphrase da chave (opcional)</span>
                    <PasswordInput value={sshKeyPassphrase} onChange={setSshKeyPassphrase} />
                  </label>
                </div>
              ) : (
                <label className="block">
                  <span className="mb-1 block text-[11px] text-white/45">Senha SSH</span>
                  <PasswordInput
                    required={!serverToEdit?.hasPassword}
                    value={sshPassword} onChange={setSshPassword}
                    placeholder={serverToEdit?.hasPassword ? '(Salva — deixe em branco para manter)' : ''}
                  />
                </label>
              )}
            </fieldset>

            {/* Privilege */}
            <fieldset className="space-y-2 rounded-xl border border-white/[0.06] bg-surface-rail/40 p-3">
              <legend className="px-1 text-xs font-medium text-white/55">Privilégio no host remoto</legend>
              <div className="flex gap-4 text-sm">
                <label className="flex cursor-pointer items-center gap-2 text-white/75">
                  <input type="radio" name="sshPrivilege" checked={sshIsSudoUser} onChange={() => setSshIsSudoUser(true)} className="accent-accent" />
                  Usuário possui sudo
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-white/75">
                  <input type="radio" name="sshPrivilege" checked={!sshIsSudoUser} onChange={() => setSshIsSudoUser(false)} className="accent-accent" />
                  Sem sudo (usar root)
                </label>
              </div>
              {!sshIsSudoUser ? (
                <label className="block">
                  <span className="mb-1 block text-[11px] text-white/45">Senha de root</span>
                  <PasswordInput
                    required={!sshIsSudoUser && !serverToEdit?.hasRootPassword}
                    value={sshRootPassword} onChange={setSshRootPassword}
                    placeholder={serverToEdit?.hasRootPassword ? '(Salva — deixe em branco para manter)' : ''}
                  />
                </label>
              ) : (
                <p className="text-[11px] text-white/35">Usuário SSH com permissão sudo para comandos administrativos.</p>
              )}
            </fieldset>

            {/* Jump host */}
            <fieldset className="space-y-3 rounded-xl border border-white/[0.06] bg-surface-rail/30 p-3">
              <legend className="px-1 text-xs font-medium text-white/55">Proxy SSH (Jump host)</legend>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-white/75">
                <input type="checkbox" checked={useJumpHost} onChange={(e) => setUseJumpHost(e.target.checked)} className="accent-accent" />
                Usar servidor proxy / bastion
              </label>
              {useJumpHost && (
                <div className="space-y-3 border-t border-white/[0.06] pt-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block sm:col-span-2">
                      <span className="mb-1 block text-[11px] text-white/45">Host / IP do proxy</span>
                      <input required={useJumpHost} value={sshJumpHost} onChange={(e) => setSshJumpHost(e.target.value)} className={inputCls} placeholder="bastion.exemplo.com" />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-white/45">Porta SSH do proxy</span>
                      <input required={useJumpHost} value={sshJumpPort} onChange={(e) => setSshJumpPort(e.target.value)} className={inputCls} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-white/45">Usuário SSH no proxy</span>
                      <input required={useJumpHost} value={sshJumpUsername} onChange={(e) => setSshJumpUsername(e.target.value)} className={inputCls} />
                    </label>
                  </div>
                  <div className="flex gap-4 text-sm">
                    {(['key', 'password'] as const).map((v) => (
                      <label key={v} className="flex cursor-pointer items-center gap-2 text-white/75">
                        <input type="radio" name="sshJumpAuth" checked={sshJumpAuth === v} onChange={() => setSshJumpAuth(v)} className="accent-accent" />
                        {v === 'key' ? 'Chave no proxy' : 'Senha no proxy'}
                      </label>
                    ))}
                  </div>
                  {sshJumpAuth === 'key' ? (
                    <div className="space-y-2">
                      <label className="block">
                        <span className="mb-1 block text-[11px] text-white/45">Chave privada (proxy)</span>
                        <textarea required={useJumpHost && !serverToEdit?.sshJump?.hasPrivateKey} value={sshJumpPrivateKey}
                          onChange={(e) => setSshJumpPrivateKey(e.target.value)} rows={3}
                          className="w-full rounded-xl border border-white/[0.08] bg-surface px-3 py-2 font-mono text-xs text-white/90 outline-none ring-accent/25 focus:ring-2"
                          placeholder={serverToEdit?.sshJump?.hasPrivateKey ? '(Chave salva — deixe em branco para manter)' : ''} />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11px] text-white/45">Passphrase (opcional)</span>
                        <PasswordInput value={sshJumpKeyPassphrase} onChange={setSshJumpKeyPassphrase} />
                      </label>
                    </div>
                  ) : (
                    <label className="block">
                      <span className="mb-1 block text-[11px] text-white/45">Senha SSH do proxy</span>
                      <PasswordInput
                        required={useJumpHost && !serverToEdit?.sshJump?.hasPassword}
                        value={sshJumpPassword} onChange={setSshJumpPassword}
                        placeholder={serverToEdit?.sshJump?.hasPassword ? '(Salva — deixe em branco para manter)' : ''}
                      />
                    </label>
                  )}
                </div>
              )}
            </fieldset>

            {/* Role + Engine */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Papel DNS</span>
                <select value={role} onChange={(e) => setRole(e.target.value as typeof role)} className={inputCls}>
                  <option value="authoritative">Autoritativo</option>
                  <option value="recursive">Recursivo</option>
                  <option value="both">Ambos</option>
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Motor</span>
                <select value={engine} onChange={(e) => setEngine(e.target.value as typeof engine)} className={inputCls}>
                  <option value="bind9">bind9</option>
                  <option value="unbound">Unbound</option>
                </select>
              </label>
            </div>

            {/* SSH test result banner */}
            {sshTest.status !== 'idle' && (
              <div className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm"
                style={{
                  background: sshTest.status === 'ok' ? 'rgba(52,211,153,0.1)' : sshTest.status === 'error' ? 'rgba(248,113,113,0.1)' : 'rgba(124,58,237,0.08)',
                  border: `1px solid ${sshTest.status === 'ok' ? 'rgba(52,211,153,0.3)' : sshTest.status === 'error' ? 'rgba(248,113,113,0.3)' : 'rgba(124,58,237,0.2)'}`,
                }}>
                {sshTest.status === 'testing' && <Loader2 className="h-4 w-4 animate-spin text-purple-300" />}
                {sshTest.status === 'ok' && <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-300" />}
                {sshTest.status === 'error' && <XCircle className="h-4 w-4 flex-shrink-0 text-red-300" />}
                <span style={{ color: sshTest.status === 'ok' ? '#6ee7b7' : sshTest.status === 'error' ? '#fca5a5' : '#7dd3fc' }}>
                  {sshTest.message}
                </span>
              </div>
            )}

            {/* Save success banner (edit mode only) */}
            {saveSuccess && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-300" />
                <span className="text-emerald-200">Alterações salvas com sucesso!</span>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">{error}</p>
            )}
          </form>
        </div>

        {/* Footer — always visible */}
        <div className="flex flex-shrink-0 items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-4">
          {/* Test SSH */}
          <button
            type="button"
            onClick={() => void testSsh()}
            disabled={sshTest.status === 'testing' || loading || !host || !sshUsername}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] px-3 py-2 text-sm text-white/70 hover:bg-white/[0.06] disabled:opacity-40"
          >
            {sshTest.status === 'testing'
              ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
              : <Wifi className="h-3.5 w-3.5 text-purple-300" />
            }
            Testar acesso SSH
          </button>

          <div className="flex gap-2">
            <button type="button" onClick={() => { reset(); onClose(); }}
              className="rounded-xl border border-white/[0.1] px-4 py-2 text-sm font-medium text-white/70 hover:bg-white/[0.05]">
              Cancelar
            </button>
            <button type="submit" form="server-form" disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-surface hover:bg-accent/90 disabled:opacity-50">
              {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {loading ? 'Salvando…' : serverToEdit ? 'Salvar alterações' : 'Cadastrar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
