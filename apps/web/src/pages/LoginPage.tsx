import { useState, type FormEvent, type ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Server, Lock, User, ArrowRight, Loader2 } from 'lucide-react';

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
    <div
      className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10"
      style={{
        background: 'radial-gradient(ellipse at 20% 50%, #0a1e3d 0%, transparent 55%), radial-gradient(ellipse at 80% 20%, #0c2040 0%, transparent 55%), #03080f',
      }}
    >
      {/* Animated background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute rounded-full"
          style={{
            top: '-10%',
            left: '-5%',
            width: '50%',
            height: '50%',
            background: 'radial-gradient(circle, rgba(56,189,248,0.07) 0%, transparent 70%)',
            animation: 'blob 14s ease-in-out infinite',
            filter: 'blur(40px)',
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            bottom: '-15%',
            right: '-10%',
            width: '55%',
            height: '55%',
            background: 'radial-gradient(circle, rgba(14,165,233,0.06) 0%, transparent 70%)',
            animation: 'blob 18s ease-in-out infinite reverse',
            filter: 'blur(50px)',
          }}
        />
        <div
          className="absolute rounded-full"
          style={{
            top: '40%',
            right: '20%',
            width: '30%',
            height: '30%',
            background: 'radial-gradient(circle, rgba(56,189,248,0.04) 0%, transparent 70%)',
            animation: 'blob 10s ease-in-out infinite 3s',
            filter: 'blur(30px)',
          }}
        />
        {/* Grid lines */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: 'linear-gradient(rgba(56,189,248,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(56,189,248,0.03) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      {/* Card */}
      <div
        className="relative w-full max-w-md"
        style={{
          background: 'rgba(5, 13, 30, 0.75)',
          backdropFilter: 'blur(30px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(30px) saturate(1.5)',
          border: '1px solid rgba(56,189,248,0.15)',
          borderRadius: '24px',
          boxShadow: '0 20px 80px rgba(0,0,0,0.6), 0 0 60px rgba(56,189,248,0.06), inset 0 1px 0 rgba(255,255,255,0.07)',
        }}
      >
        {/* Top accent line */}
        <div
          className="absolute top-0 left-8 right-8 h-px"
          style={{
            background: 'linear-gradient(90deg, transparent, rgba(56,189,248,0.5), transparent)',
          }}
        />

        <div className="px-8 pt-10 pb-8">
          {/* Logo & Brand */}
          <div className="mb-8 flex flex-col items-center">
            {/* Stylized title */}
            <div className="mb-4 text-center">
              <div className="flex items-center justify-center gap-3 mb-1">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-2xl"
                  style={{
                    background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 100%)',
                    boxShadow: '0 0 24px rgba(56,189,248,0.5)',
                  }}
                >
                  <Server className="h-5 w-5 text-white" strokeWidth={2.5} />
                </div>
                <div className="text-left">
                  <h1
                    className="text-3xl font-black leading-none tracking-tight"
                    style={{
                      background: 'linear-gradient(135deg, #ffffff 0%, #38bdf8 50%, #0ea5e9 100%)',
                      WebkitBackgroundClip: 'text',
                      WebkitTextFillColor: 'transparent',
                      backgroundClip: 'text',
                    }}
                  >
                    DNS Manager
                  </h1>
                  <p
                    className="text-[11px] font-semibold uppercase tracking-[0.2em] mt-0.5"
                    style={{ color: 'rgba(56,189,248,0.6)' }}
                  >
                    AJUST Consulting
                  </p>
                </div>
              </div>
            </div>

            <div
              className="inline-flex items-center gap-2 rounded-full px-4 py-1.5"
              style={{
                background: 'rgba(56,189,248,0.08)',
                border: '1px solid rgba(56,189,248,0.2)',
              }}
            >
              <div
                className="h-2 w-2 rounded-full"
                style={{
                  background: '#38bdf8',
                  boxShadow: '0 0 6px #38bdf8',
                  animation: 'pulse 2s ease-in-out infinite',
                }}
              />
              <span className="text-[11px] font-semibold tracking-wider" style={{ color: '#38bdf8' }}>
                SISTEMA ONLINE
              </span>
            </div>
          </div>


          {/* Title */}
          <div className="mb-7 text-center">
            <h1 className="text-2xl font-bold text-white">Bem-vindo de volta</h1>
            <p className="mt-1.5 text-sm" style={{ color: 'rgba(56,189,248,0.6)' }}>
              Plataforma de gestão DNS centralizada
            </p>
          </div>

          {/* Form */}
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
            {/* Username */}
            <div>
              <label
                htmlFor="user"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'rgba(56,189,248,0.7)' }}
              >
                Usuário
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <User className="h-4 w-4" style={{ color: 'rgba(56,189,248,0.5)' }} strokeWidth={2} />
                </div>
                <input
                  id="user"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl py-3 pl-10 pr-4 text-sm text-white outline-none transition-all duration-200"
                  style={{
                    background: 'rgba(56,189,248,0.05)',
                    border: '1px solid rgba(56,189,248,0.15)',
                  }}
                  placeholder="ajustconsulting"
                  onFocus={(e) => {
                    e.target.style.borderColor = 'rgba(56,189,248,0.5)';
                    e.target.style.background = 'rgba(56,189,248,0.08)';
                    e.target.style.boxShadow = '0 0 0 3px rgba(56,189,248,0.1)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = 'rgba(56,189,248,0.15)';
                    e.target.style.background = 'rgba(56,189,248,0.05)';
                    e.target.style.boxShadow = 'none';
                  }}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="pass"
                className="mb-2 block text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'rgba(56,189,248,0.7)' }}
              >
                Senha
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <Lock className="h-4 w-4" style={{ color: 'rgba(56,189,248,0.5)' }} strokeWidth={2} />
                </div>
                <input
                  id="pass"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl py-3 pl-10 pr-4 text-sm text-white outline-none transition-all duration-200"
                  style={{
                    background: 'rgba(56,189,248,0.05)',
                    border: '1px solid rgba(56,189,248,0.15)',
                  }}
                  placeholder="••••••••••"
                  onFocus={(e) => {
                    e.target.style.borderColor = 'rgba(56,189,248,0.5)';
                    e.target.style.background = 'rgba(56,189,248,0.08)';
                    e.target.style.boxShadow = '0 0 0 3px rgba(56,189,248,0.1)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = 'rgba(56,189,248,0.15)';
                    e.target.style.background = 'rgba(56,189,248,0.05)';
                    e.target.style.boxShadow = 'none';
                  }}
                />
              </div>
            </div>

            {/* Error */}
            {error ? (
              <div
                className="rounded-xl px-4 py-3 text-sm"
                style={{
                  background: 'rgba(239,68,68,0.1)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: '#fca5a5',
                }}
              >
                {error}
              </div>
            ) : null}

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading}
              className="group relative mt-2 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl py-3.5 text-sm font-bold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60"
              style={{
                background: 'linear-gradient(135deg, #38bdf8 0%, #0ea5e9 60%, #0284c7 100%)',
                border: '1px solid rgba(56,189,248,0.4)',
                boxShadow: '0 4px 20px rgba(56,189,248,0.3), inset 0 1px 0 rgba(255,255,255,0.2)',
                color: '#03080f',
              }}
            >
              {/* Shine effect */}
              <div
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100"
                style={{
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.15) 50%, transparent 100%)',
                }}
              />
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Server className="h-4 w-4" strokeWidth={2} />
              )}
              {loading ? 'Autenticando…' : 'Acessar o sistema'}
              {!loading && (
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
              )}
            </button>
          </form>

          {/* Footer */}
          <p className="mt-6 text-center text-[11px]" style={{ color: 'rgba(255,255,255,0.2)' }}>
            AJUST Consulting · DNS Manager v1.0
          </p>
        </div>
      </div>
    </div>
  );
}
