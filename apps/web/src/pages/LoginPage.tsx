import { useState, type FormEvent, type ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock, User, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';

/* ── Gear SVG helper ─────────────────────────────────────────────────── */
function makeGearPath(
  cx: number, cy: number,
  outerR: number, innerR: number,
  teeth: number,
): string {
  const step = (2 * Math.PI) / teeth;
  const toothFrac = 0.52;
  const slopeFrac = 0.08;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const c = i * step - Math.PI / 2;
    const a0 = c - step * 0.5 + step * slopeFrac;
    const a1 = c - step * toothFrac * 0.5;
    const a2 = c + step * toothFrac * 0.5;
    const a3 = c + step * 0.5 - step * slopeFrac;
    const p = (a: number, r: number) =>
      `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    pts.push(p(a0, innerR), p(a1, outerR), p(a2, outerR), p(a3, innerR));
  }
  return `M ${pts.join(' L ')} Z`;
}

interface GearProps {
  size: number;
  teeth: number;
  color: string;
  glowColor: string;
  duration: string;
  direction?: 'cw' | 'ccw';
  style?: React.CSSProperties;
}

function AnimatedGear({ size, teeth, color, glowColor, duration, direction = 'cw', style }: GearProps): ReactElement {
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.445;
  const innerR = size * 0.335;
  const holeR  = size * 0.13;
  const path   = makeGearPath(cx, cy, outerR, innerR, teeth);
  const filterId = `gear-glow-${size}-${teeth}`;

  return (
    <div
      style={{
        position: 'absolute',
        animation: `${direction === 'cw' ? 'gear-cw' : 'gear-ccw'} ${duration} linear infinite`,
        ...style,
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <path
          d={path}
          fill={color}
          fillOpacity={0.18}
          stroke={glowColor}
          strokeOpacity={0.55}
          strokeWidth={1.2}
          filter={`url(#${filterId})`}
        />
        {/* Inner spoke lines */}
        {[0, 60, 120].map((deg) => (
          <line
            key={deg}
            x1={cx + holeR * Math.cos((deg * Math.PI) / 180)}
            y1={cy + holeR * Math.sin((deg * Math.PI) / 180)}
            x2={cx + innerR * 0.7 * Math.cos((deg * Math.PI) / 180)}
            y2={cy + innerR * 0.7 * Math.sin((deg * Math.PI) / 180)}
            stroke={glowColor}
            strokeOpacity={0.3}
            strokeWidth={1}
          />
        ))}
        {[0, 60, 120].map((deg) => (
          <line
            key={`r${deg}`}
            x1={cx + holeR * Math.cos(((deg + 180) * Math.PI) / 180)}
            y1={cy + holeR * Math.sin(((deg + 180) * Math.PI) / 180)}
            x2={cx + innerR * 0.7 * Math.cos(((deg + 180) * Math.PI) / 180)}
            y2={cy + innerR * 0.7 * Math.sin(((deg + 180) * Math.PI) / 180)}
            stroke={glowColor}
            strokeOpacity={0.3}
            strokeWidth={1}
          />
        ))}
        {/* Hub circles */}
        <circle cx={cx} cy={cy} r={holeR} fill="none" stroke={glowColor} strokeOpacity={0.5} strokeWidth={1.5} />
        <circle cx={cx} cy={cy} r={holeR * 0.4} fill={glowColor} fillOpacity={0.35} />
      </svg>
    </div>
  );
}

/* ── Login Page ──────────────────────────────────────────────────────── */
export function LoginPage(): ReactElement {
  const { login, user, ready } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [username, setUsername] = useState('ajustconsulting');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (ready && user) return <Navigate to={from} replace />;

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
      style={{ background: 'radial-gradient(ellipse at 20% 50%, #0d0620 0%, transparent 55%), radial-gradient(ellipse at 80% 20%, #060820 0%, transparent 55%), #050510' }}
    >
      {/* ── Animated background blobs ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute rounded-full" style={{ top:'-10%', left:'-5%', width:'50%', height:'50%', background:'radial-gradient(circle, rgba(124,58,237,0.09) 0%, transparent 70%)', animation:'blob 14s ease-in-out infinite', filter:'blur(40px)' }} />
        <div className="absolute rounded-full" style={{ bottom:'-15%', right:'-10%', width:'55%', height:'55%', background:'radial-gradient(circle, rgba(37,99,235,0.07) 0%, transparent 70%)', animation:'blob 18s ease-in-out infinite reverse', filter:'blur(50px)' }} />
        <div className="absolute rounded-full" style={{ top:'40%', right:'20%', width:'30%', height:'30%', background:'radial-gradient(circle, rgba(34,211,238,0.04) 0%, transparent 70%)', animation:'blob 11s ease-in-out infinite 3s', filter:'blur(30px)' }} />
        {/* Grid */}
        <div className="absolute inset-0 grid-bg" />
      </div>

      {/* ── 3 Animated Gears ── */}
      <AnimatedGear
        size={240} teeth={18} color="#7C3AED" glowColor="#A78BFA"
        duration="28s" direction="cw"
        style={{ top: '-60px', left: '-60px', opacity: 0.6 }}
      />
      <AnimatedGear
        size={160} teeth={12} color="#2563EB" glowColor="#60A5FA"
        duration="18s" direction="ccw"
        style={{ bottom: '-40px', right: '-40px', opacity: 0.55 }}
      />
      <AnimatedGear
        size={100} teeth={8} color="#22D3EE" glowColor="#67E8F9"
        duration="11s" direction="cw"
        style={{ top: '18%', right: '8%', opacity: 0.5 }}
      />

      {/* ── Login Card ── */}
      <div
        className="animate-fade-in-up relative w-full max-w-md"
        style={{
          background: 'rgba(9, 11, 26, 0.82)',
          backdropFilter: 'blur(32px) saturate(1.6)',
          WebkitBackdropFilter: 'blur(32px) saturate(1.6)',
          border: '1px solid rgba(124,58,237,0.25)',
          borderRadius: '24px',
          boxShadow: '0 24px 80px rgba(0,0,0,0.7), 0 0 60px rgba(124,58,237,0.08), inset 0 1px 0 rgba(167,139,250,0.12)',
        }}
      >
        {/* Top accent line */}
        <div className="absolute top-0 left-8 right-8 h-px" style={{ background: 'linear-gradient(90deg, transparent, rgba(167,139,250,0.6), transparent)' }} />

        <div className="px-8 pt-10 pb-8">
          {/* Logo + Brand */}
          <div className="mb-8 flex flex-col items-center">
            <div
              className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl"
              style={{
                background: 'linear-gradient(135deg, rgba(124,58,237,0.3) 0%, rgba(37,99,235,0.2) 100%)',
                border: '1px solid rgba(124,58,237,0.5)',
                boxShadow: '0 0 30px rgba(124,58,237,0.35)',
              }}
            >
              <ShieldCheck className="h-8 w-8" style={{ color: '#A78BFA' }} strokeWidth={1.75} />
            </div>

            <h1
              className="text-3xl font-black tracking-tight text-center leading-none"
              style={{
                background: 'linear-gradient(135deg, #ffffff 0%, #A78BFA 45%, #22D3EE 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              MÓDULOS SOC
            </h1>
            <p className="mt-2 text-sm font-medium text-center" style={{ color: 'rgba(167,139,250,0.65)' }}>
              Central de gerenciamento de infraestrutura
            </p>

            {/* Status badge */}
            <div className="mt-4 inline-flex items-center gap-2 rounded-full px-4 py-1.5" style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)' }}>
              <div className="h-2 w-2 rounded-full" style={{ background: '#22C55E', boxShadow: '0 0 6px #22C55E', animation: 'neon-pulse 2s ease-in-out infinite' }} />
              <span className="text-[11px] font-semibold tracking-wider" style={{ color: '#4ADE80' }}>SISTEMA ONLINE</span>
            </div>
          </div>

          {/* Subtitle */}
          <div className="mb-6 text-center">
            <h2 className="text-xl font-bold text-white">Bem-vindo de volta</h2>
            <p className="mt-1 text-sm" style={{ color: 'rgba(167,139,250,0.5)' }}>Acesse com suas credenciais</p>
          </div>

          {/* Form */}
          <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
            {/* Username */}
            <div>
              <label htmlFor="user" className="mb-2 block text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgba(167,139,250,0.7)' }}>
                Usuário
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <User className="h-4 w-4" style={{ color: 'rgba(124,58,237,0.6)' }} strokeWidth={2} />
                </div>
                <input
                  id="user"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="input-soc w-full rounded-xl py-3 pl-10 pr-4 text-sm text-white"
                  placeholder="ajustconsulting"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="pass" className="mb-2 block text-xs font-semibold uppercase tracking-wider" style={{ color: 'rgba(167,139,250,0.7)' }}>
                Senha
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center">
                  <Lock className="h-4 w-4" style={{ color: 'rgba(124,58,237,0.6)' }} strokeWidth={2} />
                </div>
                <input
                  id="pass"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-soc w-full rounded-xl py-3 pl-10 pr-4 text-sm text-white"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="rounded-xl px-4 py-3 text-sm" style={{ background: 'rgba(239,68,68,0.09)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' }}>
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="btn-soc-primary group relative mt-2 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl py-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100" style={{ background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.12) 50%, transparent 100%)' }} />
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" strokeWidth={2} />}
              {loading ? 'Autenticando…' : 'Entrar'}
              {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />}
            </button>
          </form>

          <p className="mt-6 text-center text-[11px]" style={{ color: 'rgba(255,255,255,0.18)' }}>
            AJUST Consulting · MÓDULOS SOC v2.0
          </p>
        </div>
      </div>
    </div>
  );
}
