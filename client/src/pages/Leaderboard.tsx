import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Flame, Trophy, Zap } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { Card, cx, Empty, ErrorBox, PageHeader, Spinner, Tabs } from '../components/ui';

export default function Leaderboard() {
  const [scope, setScope] = useState<'week' | 'all' | 'streak'>('week');
  const { data, error, loading } = useApi<any>(`/leaderboard?scope=${scope}`, [scope]);
  const unit = scope === 'streak' ? 'days' : 'XP';
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader icon={<Trophy className="h-7 w-7" />} title="Leaderboard" subtitle="Learning XP only — virtual and real shooting scores are never ranked here." />
      <Tabs value={scope} onChange={setScope} tabs={[{ value: 'week', label: <span className="flex items-center gap-1"><Zap className="h-3.5 w-3.5" />This week</span> }, { value: 'all', label: 'All time' }, { value: 'streak', label: <span className="flex items-center gap-1"><Flame className="h-3.5 w-3.5" />Streaks</span> }]} />
      {loading ? <Spinner /> : error ? <ErrorBox error={error} /> : data.rows.length === 0 ? <Empty icon={<Trophy className="h-8 w-8" />} title="No entries yet" body="Earn XP this week to appear on the board." /> : (
        <Card pad={false}>
          <ol>
            {data.rows.map((r: any) => (
              <li key={r.rank} className={cx('flex items-center gap-3 border-b border-white/5 px-4 py-3 last:border-0', r.isMe && 'bg-gold-400/[0.07]')}>
                <span className={cx('grid h-8 w-8 place-items-center rounded-full text-sm font-bold', r.rank === 1 ? 'bg-gold-400 text-navy-950' : r.rank === 2 ? 'bg-slate-300 text-navy-950' : r.rank === 3 ? 'bg-amber-700 text-white' : 'bg-white/5 text-ink-400')}>{r.rank === 1 ? <Crown className="h-4 w-4" /> : r.rank}</span>
                <div className="grid h-9 w-9 place-items-center rounded-full bg-navy-700 font-bold text-white">{r.displayName.slice(0, 1).toUpperCase()}</div>
                <div className="min-w-0 flex-1"><div className="truncate font-semibold text-white">{r.displayName}{r.isMe && <span className="ml-2 text-xs text-gold-300">(you)</span>}</div><div className="text-xs text-ink-500">Level {r.level}</div></div>
                <div className="font-display text-lg font-bold text-gold-300">{r.value.toLocaleString()} <span className="text-xs font-medium text-ink-400">{unit}</span></div>
              </li>
            ))}
          </ol>
        </Card>
      )}
      {data && !data.meVisible && <p className="mt-3 text-center text-xs text-ink-500">You are hidden from leaderboards. <Link to="/profile" className="text-gold-300">Change in settings</Link>.</p>}
      {scope === 'week' && data?.weekStarts && <p className="mt-2 text-center text-xs text-ink-500">Week started {data.weekStarts} (UTC, Monday).</p>}
    </div>
  );
}
