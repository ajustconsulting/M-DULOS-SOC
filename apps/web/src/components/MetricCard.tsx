import type { ReactElement } from 'react';
import type { LucideIcon } from 'lucide-react';

type Props = {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  trend?: string;
  iconClass?: string;
  valueClassName?: string;
};

export function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  trend,
  iconClass = 'bg-accent/15 text-accent',
  valueClassName,
}: Props): ReactElement {
  return (
    <div
      className="rounded-xl p-3.5 transition-all duration-200"
      style={{
        background: 'rgba(5, 13, 30, 0.6)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        border: '1px solid rgba(124,58,237,0.1)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(124,58,237,0.2)';
        (e.currentTarget as HTMLDivElement).style.boxShadow = '0 4px 30px rgba(0,0,0,0.5), 0 0 20px rgba(124,58,237,0.05)';
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = 'rgba(124,58,237,0.1)';
        (e.currentTarget as HTMLDivElement).style.boxShadow = '0 4px 20px rgba(0,0,0,0.4)';
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.5)' }}>{label}</p>
          <p
            className={[
              'mt-1.5 text-[21px] font-semibold leading-tight tracking-tight text-white',
              valueClassName ?? '',
            ].join(' ')}
          >
            {value}
          </p>
          {hint ? <p className="mt-0.5 text-[11px]" style={{ color: 'rgba(255,255,255,0.35)' }}>{hint}</p> : null}
          {trend ? (
            <p className="mt-1.5 text-[11px] font-medium" style={{ color: '#A78BFA' }}>{trend}</p>
          ) : null}
        </div>
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClass}`}
        >
          <Icon className="h-4 w-4" strokeWidth={1.75} />
        </div>
      </div>
    </div>
  );
}
