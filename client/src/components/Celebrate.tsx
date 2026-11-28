import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Crown, Sparkles, X } from 'lucide-react';
import { Flame } from './Flame';
import { BadgeIcon } from './BadgeIcon';

export interface ProgressResult {
  xpAwarded: number;
  grants: { reason: string; amount: number }[];
  goalJustMet: boolean;
  streak: { current: number; longest: number; freezes: number; increased: boolean };
  achievements: { code: string; title: string; description: string; icon: string; tier: string }[];
  levelUp: null | { level: number; title: string };
  today: { xp: number; goalXp: number; goalMet: boolean };
}

type Toast = { id: number; text: string; sub?: string };
type Overlay =
  | { kind: 'streak'; streak: number; xp: number }
  | { kind: 'achievement'; a: ProgressResult['achievements'][number] }
  | { kind: 'level'; level: number; title: string };

const Ctx = createContext<{ celebrate: (p: ProgressResult | null | undefined) => void; toast: (text: string, sub?: string) => void }>(null as never);
export const useCelebrate = () => useContext(Ctx);

export function CelebrateProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [queue, setQueue] = useState<Overlay[]>([]);

  const toast = useCallback((text: string, sub?: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, sub }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const celebrate = useCallback((p: ProgressResult | null | undefined) => {
    if (!p) return;
    if (p.xpAwarded > 0) toast(`+${p.xpAwarded} XP`, p.grants.map((g) => g.reason).join(' · '));
    const next: Overlay[] = [];
    if (p.goalJustMet || (p.streak.increased && p.streak.current > 0)) next.push({ kind: 'streak', streak: p.streak.current, xp: p.today.xp });
    if (p.levelUp) next.push({ kind: 'level', ...p.levelUp });
    for (const a of p.achievements) next.push({ kind: 'achievement', a });
    if (next.length) setQueue((q) => [...q, ...next]);
    for (const a of p.achievements) {
      try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(`Achievement: ${a.title}`, { body: a.description, icon: '/icon-192.png' }); } catch { /* ignore */ }
    }
    window.dispatchEvent(new Event('av:progress'));
  }, [toast]);

  const current = queue[0];
  const dismiss = () => setQueue((q) => q.slice(1));
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') dismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current]);

  return (
    <Ctx.Provider value={{ celebrate, toast }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: -20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}
              className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-gold-400/40 bg-navy-850/95 px-4 py-2.5 shadow-glow">
              <Sparkles className="h-5 w-5 text-gold-400" />
              <div><div className="font-display text-lg font-bold text-gold-300">{t.text}</div>{t.sub && <div className="text-xs text-ink-400">{t.sub}</div>}</div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {current && (
          <motion.div key={JSON.stringify(current)} className="fixed inset-0 z-[70] grid place-items-center bg-navy-950/80 p-6 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={dismiss} role="dialog" aria-modal>
            <motion.div initial={{ scale: 0.6, y: 30 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              className="relative w-full max-w-sm rounded-3xl border border-white/10 bg-navy-850 p-8 text-center shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <button className="absolute right-3 top-3 rounded-full p-1.5 text-ink-400 hover:bg-white/10" onClick={dismiss} aria-label="Close"><X className="h-4 w-4" /></button>
              {current.kind === 'streak' && (
                <>
                  <div className="mx-auto -mt-2 mb-2 w-fit"><Flame size={120} /></div>
                  <motion.div initial={{ scale: 0.5 }} animate={{ scale: [0.5, 1.25, 1] }} transition={{ duration: 0.6 }} className="font-display text-6xl font-extrabold text-transparent bg-clip-text bg-gradient-to-b from-gold-300 to-orange-500">{current.streak}</motion.div>
                  <div className="mt-1 font-display text-xl font-bold text-white">day streak!</div>
                  <p className="mt-2 text-sm text-ink-400">Daily goal complete with {current.xp} XP. Come back tomorrow to keep the flame alive.</p>
                </>
              )}
              {current.kind === 'level' && (
                <>
                  <motion.div animate={{ rotate: [0, -8, 8, 0] }} transition={{ duration: 0.8 }} className="mx-auto mb-3 grid h-24 w-24 place-items-center rounded-full bg-gradient-to-b from-gold-300 to-gold-600 shadow-glow"><Crown className="h-12 w-12 text-navy-950" /></motion.div>
                  <div className="text-sm font-semibold uppercase tracking-widest text-gold-400">Level up</div>
                  <div className="mt-1 font-display text-3xl font-bold text-white">Level {current.level}</div>
                  <div className="text-ink-300">{current.title}</div>
                </>
              )}
              {current.kind === 'achievement' && (
                <>
                  <motion.div initial={{ rotateY: 180 }} animate={{ rotateY: 0 }} transition={{ duration: 0.8 }} className="mx-auto mb-3 w-fit"><BadgeIcon icon={current.a.icon} tier={current.a.tier} size={104} unlocked /></motion.div>
                  <div className="flex items-center justify-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-gold-400"><Award className="h-4 w-4" /> Achievement unlocked</div>
                  <div className="mt-1 font-display text-2xl font-bold text-white">{current.a.title}</div>
                  <p className="mt-1 text-sm text-ink-400">{current.a.description}</p>
                </>
              )}
              <button className="btn-gold mt-6 w-full" onClick={dismiss} autoFocus>Continue</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
