import { motion } from 'framer-motion';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import { AlertTriangle, Database, Loader2, RefreshCw, Radio, BookOpen, PencilLine, Gamepad2 } from 'lucide-react';

export const cx = clsx;

export function Card({ children, className, pad = true, as: As = 'div' }: { children: ReactNode; className?: string; pad?: boolean; as?: 'div' | 'section' }) {
  return <As className={cx('card', pad && 'card-pad', className)}>{children}</As>;
}

export function PageHeader({ title, subtitle, icon, actions }: { title: string; subtitle?: ReactNode; icon?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          {icon && <span className="text-gold-400">{icon}</span>}
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ProgressBar({ value, className, color = 'gold' }: { value: number; className?: string; color?: 'gold' | 'blue' | 'green' }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  const bg = { gold: 'from-gold-500 to-gold-300', blue: 'from-sky-500 to-sky-300', green: 'from-emerald-500 to-emerald-300' }[color];
  return (
    <div className={cx('h-2.5 w-full overflow-hidden rounded-full bg-white/[0.07]', className)} role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className={cx('h-full rounded-full bg-gradient-to-r', bg)} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.8, ease: 'easeOut' }} />
    </div>
  );
}

export function Ring({ value, size = 88, stroke = 9, children, color = '#f2c94c' }: { value: number; size?: number; stroke?: number; children?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v) }} transition={{ duration: 1, ease: 'easeOut' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-ink-400"><Loader2 className="h-5 w-5 animate-spin" /> {label}</div>;
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1">{error}</div>
      {onRetry && <button className="btn-ghost btn-sm" onClick={onRetry}><RefreshCw className="h-3.5 w-3.5" /> Retry</button>}
    </div>
  );
}

export function Empty({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-6 py-10 text-center">
      {icon && <div className="mb-3 text-gold-400">{icon}</div>}
      <div className="font-semibold text-white">{title}</div>
      {body && <div className="mt-1 max-w-md text-sm text-ink-400">{body}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Distinguishes the provenance of information, as required for rules & live data. */
export function DataBadge({ type }: { type: 'educational' | 'synced' | 'live' | 'manual' | 'virtual' | 'physical' | string }) {
  const map: Record<string, { label: string; cls: string; icon: ReactNode; title: string }> = {
    educational: { label: 'Educational', cls: 'bg-sky-400/10 text-sky-300 border-sky-400/20', icon: <BookOpen className="h-3 w-3" />, title: 'Manually maintained educational content — verify competition-critical rules in the official rulebook' },
    manual: { label: 'Manually maintained', cls: 'bg-sky-400/10 text-sky-300 border-sky-400/20', icon: <PencilLine className="h-3 w-3" />, title: 'Manually maintained reference' },
    synced: { label: 'Synced from official source', cls: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/20', icon: <Database className="h-3 w-3" />, title: 'Periodically synchronised from an official public source' },
    live: { label: 'Live', cls: 'bg-red-400/10 text-red-300 border-red-400/20', icon: <Radio className="h-3 w-3" />, title: 'Live data' },
    virtual: { label: 'Virtual practice', cls: 'bg-violet-400/10 text-violet-300 border-violet-400/20', icon: <Gamepad2 className="h-3 w-3" />, title: 'Simulated score — not a physical shooting result' },
    physical: { label: 'Real shooting', cls: 'bg-gold-400/10 text-gold-300 border-gold-400/20', icon: <PencilLine className="h-3 w-3" />, title: 'Recorded physical training session' },
  };
  const m = map[type] ?? map.educational;
  return <span title={m.title} className={cx('chip border normal-case tracking-normal', m.cls)}>{m.icon}{m.label}</span>;
}

export function Difficulty({ level }: { level: string }) {
  const cls = level === 'easy' ? 'bg-emerald-400/15 text-emerald-300' : level === 'medium' ? 'bg-gold-400/15 text-gold-300' : 'bg-red-400/15 text-red-300';
  return <span className={cx('chip', cls)}>{level}</span>;
}

export function Stat({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-ink-400">{icon}{label}</div>
      <div className="mt-1 font-display text-xl font-bold text-white">{value}</div>
      {sub && <div className="text-xs text-ink-400">{sub}</div>}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode }[] }) {
  return (
    <div className="no-scrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto px-1" role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx('whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition', value === t.value ? 'bg-gold-400 text-navy-950' : 'bg-white/5 text-ink-300 hover:bg-white/10')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}
