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
    <div className="rounded-xl border border-white/[0.06] bg-surface-card p-3.5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-white/55">{label}</p>
          <p
            className={[
              'mt-1.5 text-[21px] font-semibold leading-tight tracking-tight text-white',
              valueClassName ?? '',
            ].join(' ')}
          >
            {value}
          </p>
          {hint ? <p className="mt-0.5 text-[11px] text-white/40">{hint}</p> : null}
          {trend ? (
            <p className="mt-1.5 text-[11px] font-medium text-accent/90">{trend}</p>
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
