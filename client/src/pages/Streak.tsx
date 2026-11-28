import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, Flame as FlameIcon, Snowflake, Wrench } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { Card, cx, ErrorBox, PageHeader, Spinner, Stat } from '../components/ui';
import { Flame } from '../components/Flame';
import { Heatmap, WeekStrip } from '../components/Heatmap';

const EVENT_LABEL: Record<string, string> = { started: 'Streak started', extended: 'Streak extended', freeze_used: 'Streak freeze used', freeze_earned: 'Streak freeze earned', broken: 'Streak ended', repaired: 'Streak repaired' };

export default function Streak() {
  const { data, error, loading } = useApi<any>('/me/streak?days=371');
  const xp = useApi<any>('/me/xp');
  const [monthOffset, setMonthOffset] = useState(0);
  const byDate = useMemo(() => new Map<string, any>((data?.days ?? []).map((d: any) => [d.date, d])), [data]);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const s = data.streak;
  const t = data.today;

  const [ty, tm] = t.date.split('-').map(Number);
  const first = new Date(Date.UTC(ty, tm - 1 + monthOffset, 1));
  const monthLabel = first.toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = Array.from({ length: lead + daysInMonth }, (_, i) => (i < lead ? null : new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i - lead + 1)).toISOString().slice(0, 10)));
  const monthGoalDays = cells.filter((k) => k && byDate.get(k)?.goalMet).length;

  return (
    <div>
      <PageHeader icon={<FlameIcon className="h-7 w-7" />} title="Daily Streak" subtitle={`Days are counted in your timezone (${t.timezone}), calculated on the server.`} />
      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card className="flex items-center gap-5 lg:col-span-2">
          <Flame size={110} lit={s.current > 0} />
          <div className="flex-1">
            <div className="font-display text-5xl font-extrabold text-white">{s.current}<span className="ml-2 text-lg font-semibold text-ink-400">day streak</span></div>
            <div className={cx('mt-1 text-sm', s.todayComplete ? 'text-emerald-300' : 'text-orange-300')}>{s.todayComplete ? 'Today is complete ✓' : `Today: ${t.xp}/${t.goalXp} XP — complete a qualifying activity to count the day.`}</div>
            <div className="mt-3"><WeekStrip days={data.days} today={t.date} /></div>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Stat label="Current" value={s.current} sub="days" />
          <Stat label="Longest" value={s.longest} sub="days" />
          <Stat label="Learning days" value={s.totalLearningDays} sub="total" />
          <Stat label="Freezes" icon={<Snowflake className="h-3 w-3" />} value={`${s.freezes}/${s.maxFreezes}`} sub={`${s.freezesUsedLast30} used in 30 days`} />
        </div>
      </div>

      {s.repair && (
        <Card className="mb-4 border-orange-400/30 bg-orange-400/[0.06]">
          <div className="flex items-center gap-2 font-semibold text-orange-200"><Wrench className="h-4 w-4" />Streak repair available today</div>
          <p className="mt-1 text-sm text-orange-100/80">You missed one day and lost a {s.broken.length}-day streak. Earn <strong>{s.repair.targetXp} XP</strong> today (double your goal) to restore it to {s.repair.restoresTo} days. Repairs are limited to once every 30 days.</p>
        </Card>
      )}

      <Card className="mb-4">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-white">Yearly activity</h2><span className="text-xs text-ink-400">{data.days.filter((d: any) => d.goalMet).length} goal days in the last year</span></div>
        <Heatmap days={data.days} to={t.date} weeks={53} />
      </Card>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <button className="rounded-lg p-2.5 hover:bg-white/10" onClick={() => setMonthOffset(monthOffset - 1)} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
            <div className="text-center"><div className="font-semibold text-white">{monthLabel}</div><div className="text-xs text-ink-400">{monthGoalDays} goal days</div></div>
            <button className="rounded-lg p-2.5 hover:bg-white/10 disabled:opacity-30" disabled={monthOffset >= 0} onClick={() => setMonthOffset(monthOffset + 1)} aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-ink-500">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <div key={i}>{d}</div>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((k, i) => {
              if (!k) return <div key={i} />;
              const d = byDate.get(k);
              return (
                <div key={k} title={`${k}: ${d?.xp ?? 0} XP`} className={cx('grid aspect-square place-items-center rounded-lg text-xs font-semibold',
                  d?.goalMet ? 'bg-gradient-to-b from-orange-400 to-red-500 text-white' : d?.frozen ? 'bg-sky-400/30 text-sky-100' : d?.xp ? 'bg-gold-400/15 text-gold-200' : k > t.date ? 'text-ink-500/40' : 'bg-white/[0.03] text-ink-400',
                  k === t.date && 'ring-2 ring-gold-400')}>
                  {d?.frozen && !d?.goalMet ? '❄' : Number(k.slice(8))}
                </div>
              );
            })}
          </div>
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold text-white">XP — last 30 days</h2>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-lg bg-white/[0.04] py-2"><div className="font-display text-lg font-bold text-white">{xp.data?.totals.week ?? '—'}</div>this week</div>
            <div className="rounded-lg bg-white/[0.04] py-2"><div className="font-display text-lg font-bold text-white">{xp.data?.totals.month ?? '—'}</div>this month</div>
            <div className="rounded-lg bg-white/[0.04] py-2"><div className="font-display text-lg font-bold text-white">{xp.data?.totals.total ?? '—'}</div>all time</div>
          </div>
          <div className="h-44"><ResponsiveContainer><BarChart data={xp.data?.daily ?? []}>
            <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="date" stroke="#66769a" fontSize={9} tickFormatter={(d) => d.slice(5)} /><YAxis stroke="#66769a" fontSize={10} width={30} />
            <Tooltip contentStyle={{ background: '#0e1a33', border: '1px solid #26406f', borderRadius: 12 }} />
            <Bar dataKey="xp" fill="#f2c94c" radius={[4, 4, 0, 0]} />
          </BarChart></ResponsiveContainer></div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-2 font-semibold text-white">How streaks work</h2>
          <ul className="prose-av text-sm">
            <li>A day counts when you earn your daily goal ({t.goalXp} XP) <strong>and</strong> complete a lesson, answer 5 quiz questions, finish the daily challenge or a revision session.</li>
            <li>Days roll over at midnight in your timezone. XP is awarded by the server only.</li>
            <li>Earn a <strong>streak freeze</strong> every {s.rules.freezeEarnEvery} days (hold up to {s.rules.maxFreezes}). Freezes cover missed days automatically — at most {s.rules.maxFreezesPer30Days} in any 30 days, and only if they cover the whole gap.</li>
            <li>Missed a single day without a freeze? On the next day, earn {s.rules.repairGoalMultiplier}× your goal to <strong>repair</strong> the streak (once per 30 days).</li>
          </ul>
        </Card>
        <Card>
          <h2 className="mb-2 font-semibold text-white">Streak history</h2>
          {data.history.length === 0 ? <p className="text-sm text-ink-400">Your streak events will appear here.</p> : (
            <ul className="divide-y divide-white/5 text-sm">
              {data.history.map((h: any, i: number) => <li key={i} className="flex justify-between py-2"><span className="text-ink-300">{EVENT_LABEL[h.event]}{h.streakAfter ? ` · ${h.streakAfter} days` : ''}</span><span className="text-ink-500">{h.date}</span></li>)}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
