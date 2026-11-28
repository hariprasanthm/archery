import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Lock, Map, Play, Star } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { Card, cx, ErrorBox, PageHeader, ProgressBar, Spinner } from '../components/ui';

const LEVEL_STYLE: Record<string, string> = {
  beginner: 'from-emerald-500/25', intermediate: 'from-sky-500/25', advanced: 'from-violet-500/25', expert: 'from-gold-500/30', development: 'from-rose-500/25',
};

export default function Roadmap() {
  const { data, error, loading, reload } = useApi<any>('/learn/roadmap');
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  return (
    <div>
      <PageHeader icon={<Map className="h-7 w-7" />} title="Learning Roadmap" subtitle={`${data.completed} of ${data.total} lessons complete · each lesson unlocks the next`} />
      <ProgressBar value={data.completed / data.total} className="mb-6" />
      <div className="space-y-6">
        {data.modules.map((m: any, mi: number) => (
          <Card key={m.slug} pad={false} className="overflow-hidden">
            <div className={cx('bg-gradient-to-r to-transparent p-5', LEVEL_STYLE[m.level])}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-widest text-ink-300">Module {mi + 1} · {m.level === 'development' ? 'athlete development' : m.level}</div>
                  <h2 className="text-xl font-bold text-white">{m.title}</h2>
                  <p className="mt-1 max-w-2xl text-sm text-ink-300">{m.description}</p>
                </div>
                <div className="text-right"><div className="font-display text-2xl font-bold text-white">{m.completed}/{m.total}</div>{m.isComplete && <div className="text-xs font-semibold text-emerald-300">Module complete · +100 XP</div>}</div>
              </div>
            </div>
            <div className="relative px-4 py-6">
              <div className="mx-auto flex max-w-md flex-col items-center gap-3">
                {m.lessons.map((l: any, i: number) => {
                  const offset = [0, 40, 60, 40, 0, -40, -60, -40][i % 8];
                  const locked = l.status === 'locked';
                  const done = l.status === 'completed';
                  const current = !locked && !done;
                  const node = (
                    <motion.div whileHover={!locked ? { scale: 1.06 } : {}} whileTap={!locked ? { scale: 0.95 } : {}}
                      className={cx('relative grid h-16 w-16 place-items-center rounded-full border-b-4 shadow-lg transition',
                        done && 'border-gold-600 bg-gradient-to-b from-gold-300 to-gold-500 text-navy-950',
                        current && 'border-sky-700 bg-gradient-to-b from-sky-300 to-sky-500 text-navy-950 ring-4 ring-sky-400/30',
                        locked && 'border-navy-800 bg-navy-700 text-ink-500')}>
                      {done ? <Check className="h-7 w-7" strokeWidth={3} /> : locked ? <Lock className="h-6 w-6" /> : <Play className="h-7 w-7 translate-x-0.5" fill="currentColor" />}
                      {done && l.bestScorePct === 100 && <Star className="absolute -right-1 -top-1 h-5 w-5 fill-gold-300 text-gold-600" />}
                      {current && <motion.span className="absolute inset-0 rounded-full ring-2 ring-sky-300" animate={{ scale: [1, 1.25], opacity: [0.8, 0] }} transition={{ duration: 1.6, repeat: Infinity }} />}
                    </motion.div>
                  );
                  return (
                    <div key={l.slug} className="flex flex-col items-center" style={{ transform: `translateX(${offset}px)` }}>
                      {locked ? <div title="Complete the previous lesson to unlock">{node}</div> : <Link to={`/learn/${l.slug}`} aria-label={l.title}>{node}</Link>}
                      <div className={cx('mt-1.5 max-w-[8rem] text-center text-xs font-semibold', locked ? 'text-ink-500' : 'text-white')}>{l.title}</div>
                      {current && <div className="text-[10px] font-semibold uppercase tracking-wide text-sky-300">{l.status === 'in_progress' ? 'continue' : 'start'} · {l.minutes} min</div>}
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
