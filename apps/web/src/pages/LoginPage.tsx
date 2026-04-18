import { useState, type FormEvent, type ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function LoginPage(): ReactElement {
  const { login, user, ready } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [username, setUsername] = useState('ajustconsulting');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (ready && user) {
    return <Navigate to={from} replace />;
  }

  async function onSubmit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha no login');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface px-4 py-10">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(160,243,224,0.08),transparent_40%),radial-gradient(circle_at_85%_85%,rgba(96,165,250,0.08),transparent_45%)]" />
      </div>

      <div className="relative w-full max-w-5xl overflow-hidden rounded-3xl border border-white/[0.08] bg-surface-card/95 shadow-[0_30px_80px_rgba(0,0,0,0.55)] backdrop-blur">
        <div className="grid lg:grid-cols-[1.15fr_0.95fr]">
          <section className="relative border-b border-white/[0.06] p-6 lg:border-b-0 lg:border-r lg:p-8">
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="absolute -left-12 -top-16 h-56 w-56 rounded-full bg-accent/10 blur-3xl" />
              <div className="absolute -bottom-24 right-8 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
              <div className="absolute left-8 top-8 h-20 w-20 rounded-full bg-indigo-400/10" />
              <div className="absolute bottom-10 left-20 h-12 w-12 rounded-full bg-accent/20" />
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131929] p-3">
              <div className="rounded-xl bg-white/[0.03] p-2">
                <img
                  src="/ajust-dns-manager-logo.png"
                  alt="AJUST DNS Manager"
                  className="h-auto w-full rounded-lg object-cover"
                  loading="eager"
                />
              </div>
            </div>
            <div className="relative mt-4 space-y-1">
              <h1 className="text-xl font-semibold text-white">Welcome</h1>
              <p className="text-sm text-white/50">
                Plataforma moderna para gestão centralizada de Unbound e Bind9 com foco em operação segura.
              </p>
            </div>
          </section>

          <section className="p-6 lg:p-8">
            <p className="mb-1 text-sm text-white/45">Hello!</p>
            <p className="mb-5 text-lg font-semibold text-white/85">Login your account</p>
            <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
              <div>
                <label htmlFor="user" className="mb-1.5 block text-xs font-medium text-white/55">
                  Usuário
                </label>
                <input
                  id="user"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-4 py-3 text-sm text-white outline-none ring-accent/25 placeholder:text-white/30 focus:ring-2"
                  placeholder="ajustconsulting"
                />
              </div>
              <div>
                <label htmlFor="pass" className="mb-1.5 block text-xs font-medium text-white/55">
                  Senha
                </label>
                <input
                  id="pass"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.08] bg-surface-rail px-4 py-3 text-sm text-white outline-none ring-accent/25 placeholder:text-white/30 focus:ring-2"
                  placeholder="••••••••"
                />
              </div>

              {error ? (
                <p className="rounded-xl border border-red-500/25 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-accent py-3 text-sm font-semibold text-surface shadow-[0_10px_30px_rgba(160,243,224,0.18)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? 'Entrando…' : 'Entrar'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
