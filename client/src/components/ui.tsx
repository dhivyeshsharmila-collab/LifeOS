import type { ReactNode } from 'react';
import { useT } from '../lib/i18n';

export function Page({ title, subtitle, actions, children }: { title: string; subtitle?: string; actions?: ReactNode; children: ReactNode }) {
  const t = useT();
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="headline text-2xl font-semibold tracking-tight sm:text-4xl">{t(title)}</h1>
          {subtitle && <p className="mt-1 text-sm text-mute">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  );
}

export function Card({ title, extra, className = '', children }: { title?: string; extra?: ReactNode; className?: string; children: ReactNode }) {
  const t = useT();
  return (
    <section className={`glass min-w-0 p-4 sm:p-5 ${className}`}>
      {(title || extra) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-sm font-medium text-silver">{t(title)}</h2>}
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  const t = useT();
  return <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-mute">{typeof children === 'string' ? t(children) : children}</p>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  const t = useT();
  return (
  <Card>
    <p className="text-xs text-mute">{t(label)}</p>
    <p className="mt-1 break-words text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
    {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
  </Card>
  );
}

export const Bar = ({ value, label }: { value: number; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-white/10">
    <div className={`h-full rounded-full transition-all ${value > 100 ? 'bg-bad' : 'bg-silver'}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);
