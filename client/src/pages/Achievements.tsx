import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Award } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Card, cx, ErrorBox, PageHeader, ProgressBar, Spinner } from '../components/ui';
import { BadgeIcon } from '../components/BadgeIcon';

export default function Achievements() {
  const { data, error, loading } = useApi<any>('/achievements');
  useEffect(() => { void api('/achievements/seen', { body: {} }).catch(() => {}); }, []);
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  const list = data.achievements as any[];
  const unlocked = list.filter((a) => a.unlocked).length;
  return (
    <div>
      <PageHeader icon={<Award className="h-7 w-7" />} title="Achievements & Badges" subtitle={`${unlocked} of ${list.length} unlocked`} />
      <ProgressBar value={unlocked / list.length} className="mb-6" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((a, i) => (
          <motion.div key={a.code} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}>
            <Card className={cx('flex h-full flex-col items-center text-center', a.unlocked ? 'border-gold-400/20' : 'opacity-80')}>
              <div className="relative">
                <BadgeIcon icon={a.icon} tier={a.tier} size={76} unlocked={a.unlocked} />
                {a.unlocked && !a.seen && <span className="absolute -right-1 -top-1 rounded-full bg-red-500 px-1.5 text-[9px] font-bold text-white">NEW</span>}
              </div>
              <div className={cx('mt-2 font-semibold', a.unlocked ? 'text-white' : 'text-ink-300')}>{a.title}</div>
              <div className="mt-0.5 flex-1 text-xs text-ink-400">{a.description}</div>
              <div className="mt-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: { bronze: '#e0a370', silver: '#c7d0e4', gold: '#f2c94c', platinum: '#9fe3ff' }[a.tier as string] }}>{a.tier}</div>
              {a.unlocked ? <div className="mt-1 text-[11px] text-emerald-300">Unlocked {new Date(a.unlockedAt).toLocaleDateString()}</div> : a.progress && (
                <div className="mt-2 w-full"><ProgressBar value={a.progress.value / a.progress.target} className="h-1.5" /><div className="mt-1 text-[10px] text-ink-500">{a.progress.value}/{a.progress.target}</div></div>
              )}
            </Card>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
