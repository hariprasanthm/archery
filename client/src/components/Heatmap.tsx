import { useMemo } from 'react';
import { Snowflake } from 'lucide-react';
import { cx } from './ui';

export interface DayCell { date: string; xp: number; goalMet: boolean; frozen?: boolean; repaired?: boolean }

const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const weekday = (key: string) => (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = Monday

function cellClass(c: DayCell | undefined) {
  if (!c) return 'bg-white/[0.04]';
  if (c.frozen && !c.goalMet) return 'bg-sky-400/40';
  if (!c.goalMet) return c.xp > 0 ? 'bg-gold-400/20' : 'bg-white/[0.04]';
  if (c.xp >= 80) return 'bg-gold-300';
  if (c.xp >= 40) return 'bg-gold-400';
  return 'bg-gold-500/80';
}

/** GitHub-style calendar heatmap (weeks as columns, Monday first). */
export function Heatmap({ days, to, weeks = 18 }: { days: DayCell[]; to: string; weeks?: number }) {
  const byDate = useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const end = addDays(to, 6 - weekday(to));
  const start = addDays(end, -(weeks * 7 - 1));
  const cols: string[][] = [];
  for (let w = 0; w < weeks; w++) cols.push(Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const months = cols.map((c, i) => {
    const m = new Date(`${c[0]}T00:00:00Z`).toLocaleString(undefined, { month: 'short', timeZone: 'UTC' });
    const prev = i > 0 ? new Date(`${cols[i - 1][0]}T00:00:00Z`).toLocaleString(undefined, { month: 'short', timeZone: 'UTC' }) : '';
    return m !== prev ? m : '';
  });
  return (
    <div className="no-scrollbar overflow-x-auto">
      <div className="inline-flex flex-col gap-1">
        <div className="ml-6 flex gap-[3px] text-[10px] text-ink-500">{months.map((m, i) => <div key={i} className="w-3 sm:w-3.5">{m}</div>)}</div>
        <div className="flex gap-1">
          <div className="flex w-5 flex-col gap-[3px] text-[10px] leading-3 text-ink-500 sm:leading-[14px]">{['M', '', 'W', '', 'F', '', 'S'].map((d, i) => <div key={i} className="h-3 sm:h-3.5">{d}</div>)}</div>
          <div className="flex gap-[3px]">
            {cols.map((col, ci) => (
              <div key={ci} className="flex flex-col gap-[3px]">
                {col.map((k) => {
                  const c = byDate.get(k);
                  const future = k > to;
                  return (
                    <div key={k} title={`${k}: ${c?.xp ?? 0} XP${c?.goalMet ? ' · goal met' : ''}${c?.frozen ? ' · streak freeze' : ''}`}
                      className={cx('h-3 w-3 rounded-[3px] sm:h-3.5 sm:w-3.5', future ? 'bg-transparent' : cellClass(c), k === to && 'ring-1 ring-white/70')} />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="ml-6 mt-1 flex items-center gap-1.5 text-[10px] text-ink-500">
          Less <span className="h-2.5 w-2.5 rounded-sm bg-white/[0.04]" /><span className="h-2.5 w-2.5 rounded-sm bg-gold-400/20" /><span className="h-2.5 w-2.5 rounded-sm bg-gold-500/80" /><span className="h-2.5 w-2.5 rounded-sm bg-gold-400" /><span className="h-2.5 w-2.5 rounded-sm bg-gold-300" /> More
          <span className="ml-2 inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-sky-400/40" /> <Snowflake className="h-2.5 w-2.5" /> Freeze</span>
        </div>
      </div>
    </div>
  );
}

/** Seven-day strip for the current week (Mon–Sun). */
export function WeekStrip({ days, today }: { days: DayCell[]; today: string }) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const monday = addDays(today, -weekday(today));
  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: 7 }, (_, i) => {
        const k = addDays(monday, i);
        const c = byDate.get(k);
        const label = new Date(`${k}T00:00:00Z`).toLocaleString(undefined, { weekday: 'narrow', timeZone: 'UTC' });
        return (
          <div key={k} className="flex flex-col items-center gap-1">
            <span className={cx('text-[10px] font-semibold', k === today ? 'text-gold-300' : 'text-ink-500')}>{label}</span>
            <div className={cx('grid h-8 w-8 place-items-center rounded-full text-[11px] font-bold',
              c?.goalMet ? 'bg-gradient-to-b from-orange-400 to-red-500 text-white shadow-[0_0_12px_rgba(255,120,40,.45)]' : c?.frozen ? 'bg-sky-400/30 text-sky-100' : k > today ? 'border border-dashed border-white/10 text-ink-500' : 'bg-white/[0.05] text-ink-400',
              k === today && !c?.goalMet && 'ring-2 ring-gold-400/60')}>
              {c?.goalMet ? '✓' : c?.frozen ? '❄' : new Date(`${k}T00:00:00Z`).getUTCDate()}
            </div>
          </div>
        );
      })}
    </div>
  );
}
