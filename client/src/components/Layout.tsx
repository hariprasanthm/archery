import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award, Bell, BookOpen, BookOpenCheck, Bot, CalendarDays, ClipboardList, Crosshair, Flame as FlameIcon, Gauge, Grid2x2, HardHat, Landmark, LibraryBig,
  ListChecks, LogOut, Map, Newspaper, Scale, Settings, Swords, Target, Trophy, Wrench,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { relTime } from '../lib/hooks';
import { cx } from './ui';

type Item = { to: string; label: string; icon: ReactNode };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: 'Home', items: [{ to: '/', label: 'Dashboard', icon: <Gauge /> }, { to: '/streak', label: 'Daily Streak', icon: <FlameIcon /> }] },
  {
    title: 'Learn', items: [
      { to: '/learn', label: 'Learning Roadmap', icon: <Map /> },
      { to: '/library', label: 'Knowledge Library', icon: <LibraryBig /> },
      { to: '/library/equipment', label: 'Equipment', icon: <Wrench /> },
      { to: '/library/safety', label: 'Safety Training', icon: <HardHat /> },
      { to: '/library/technique', label: 'Shooting Techniques', icon: <Crosshair /> },
    ],
  },
  { title: 'Rules', items: [{ to: '/rules', label: 'International Rules', icon: <Scale /> }, { to: '/rules/india', label: 'Indian Archery', icon: <Landmark /> }] },
  {
    title: 'Practise', items: [
      { to: '/challenges', label: 'Daily Challenges', icon: <Swords /> },
      { to: '/quiz', label: 'Quizzes & Exams', icon: <ListChecks /> },
      { to: '/exam-guide', label: 'Exam Guide', icon: <BookOpenCheck /> },
      { to: '/simulator', label: 'Scoring Simulator', icon: <Target /> },
      { to: '/practice', label: 'Practice Tracker', icon: <ClipboardList /> },
    ],
  },
  { title: 'Community', items: [{ to: '/achievements', label: 'Achievements', icon: <Award /> }, { to: '/leaderboard', label: 'Leaderboard', icon: <Trophy /> }] },
  { title: 'Stay updated', items: [{ to: '/updates', label: 'Live Updates', icon: <Newspaper /> }, { to: '/calendar', label: 'Competition Calendar', icon: <CalendarDays /> }] },
  { title: 'Coach', items: [{ to: '/mentor', label: 'AI Archery Mentor', icon: <Bot /> }, { to: '/profile', label: 'Profile & Settings', icon: <Settings /> }] },
];
const MOBILE: Item[] = [
  { to: '/', label: 'Home', icon: <Gauge /> }, { to: '/learn', label: 'Learn', icon: <BookOpen /> }, { to: '/challenges', label: 'Challenge', icon: <Swords /> }, { to: '/mentor', label: 'Mentor', icon: <Bot /> },
];

function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <img src="/icon.svg" alt="" className="h-8 w-8" />
      <span className="font-display text-lg font-extrabold tracking-tight text-white">Archery<span className="text-gold-400">Verse</span></span>
    </Link>
  );
}

function NavItem({ item, onClick }: { item: Item; onClick?: () => void }) {
  return (
    <NavLink to={item.to} end={item.to === '/' || item.to === '/library' || item.to === '/rules'} onClick={onClick}
      className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition [&>svg]:h-4 [&>svg]:w-4',
        isActive ? 'bg-gold-400/10 text-gold-300' : 'text-ink-300 hover:bg-white/5 hover:text-white')}>
      {item.icon}{item.label}
    </NavLink>
  );
}

interface Notif { id: string; type: string; title: string; body?: string; link?: string; read: boolean; createdAt: string }

function Bell_() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<{ unread: number; items: Notif[] }>({ unread: 0, items: [] });
  const nav = useNavigate();
  const load = () => api('/notifications').then(setData).catch(() => {});
  useEffect(() => {
    void load();
    const id = setInterval(load, 60_000);
    const onProg = () => setTimeout(load, 400);
    window.addEventListener('av:progress', onProg);
    return () => { clearInterval(id); window.removeEventListener('av:progress', onProg); };
  }, []);
  const openPanel = async () => {
    setOpen((o) => !o);
    if (!open && data.unread) { await api('/notifications/read', { body: {} }).catch(() => {}); setTimeout(load, 1500); }
  };
  const go = (n: Notif) => {
    setOpen(false);
    if (!n.link) return;
    if (/^https?:/.test(n.link)) window.open(n.link, '_blank', 'noopener');
    else nav(n.link);
  };
  return (
    <div className="relative">
      <button onClick={openPanel} className="relative rounded-full p-2 text-ink-300 hover:bg-white/10" aria-label={`Notifications (${data.unread} unread)`}>
        <Bell className="h-5 w-5" />
        {data.unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
            className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-white/10 bg-navy-850 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3"><span className="font-semibold text-white">Notifications</span><Link to="/profile#notifications" onClick={() => setOpen(false)} className="text-xs text-ink-400 hover:text-gold-300">Settings</Link></div>
            <div className="max-h-[60vh] overflow-y-auto">
              {data.items.length === 0 && <div className="p-6 text-center text-sm text-ink-400">You’re all caught up.</div>}
              {data.items.map((n) => (
                <button key={n.id} onClick={() => go(n)} className={cx('block w-full border-b border-white/5 px-4 py-3 text-left hover:bg-white/5', !n.read && 'bg-gold-400/[0.04]')}>
                  <div className="flex items-start gap-2">
                    {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-gold-400" />}
                    <div className="min-w-0"><div className="text-sm font-medium text-white">{n.title}</div>{n.body && <div className="text-xs text-ink-400">{n.body}</div>}<div className="mt-0.5 text-[10px] text-ink-500">{relTime(n.createdAt)}</div></div>
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Layout() {
  const { user, logout } = useAuth();
  const [more, setMore] = useState(false);
  const loc = useLocation();
  useEffect(() => { setMore(false); window.scrollTo({ top: 0 }); }, [loc.pathname]);
  return (
    <div className="min-h-screen lg:pl-64 print:pl-0">
      <aside className="print:hidden fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/5 bg-navy-900/80 backdrop-blur lg:flex">
        <div className="px-5 py-5"><Logo /></div>
        <nav className="no-scrollbar flex-1 space-y-4 overflow-y-auto px-3 pb-6">
          {GROUPS.map((g) => (
            <div key={g.title}><div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-ink-500">{g.title}</div>{g.items.map((i) => <NavItem key={i.to} item={i} />)}</div>
          ))}
        </nav>
        <div className="border-t border-white/5 p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-b from-gold-300 to-gold-600 font-bold text-navy-950">{user?.displayName.slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold text-white">{user?.displayName}</div><div className="truncate text-xs text-ink-500">{user?.timezone}</div></div>
            <button onClick={logout} className="rounded-lg p-2 text-ink-400 hover:bg-white/10 hover:text-white" aria-label="Log out"><LogOut className="h-4 w-4" /></button>
          </div>
        </div>
      </aside>

      <header className="print:hidden sticky top-0 z-20 flex items-center justify-between border-b border-white/5 bg-navy-950/80 px-4 py-2.5 backdrop-blur lg:justify-end lg:px-8">
        <div className="lg:hidden"><Logo /></div>
        <div className="flex items-center gap-1">
          <Link to="/mentor" className="hidden items-center gap-1.5 rounded-full border border-gold-400/30 px-3 py-1.5 text-xs font-semibold text-gold-300 hover:bg-gold-400/10 sm:flex"><Bot className="h-4 w-4" /> Ask the mentor</Link>
          <Bell_ />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-12"><Outlet /></main>

      <nav className="print:hidden safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-navy-900/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {MOBILE.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold [&>svg]:h-5 [&>svg]:w-5', isActive ? 'text-gold-300' : 'text-ink-400')}>{i.icon}{i.label}</NavLink>
          ))}
          <button onClick={() => setMore(true)} className="flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold text-ink-400"><Grid2x2 className="h-5 w-5" />More</button>
        </div>
      </nav>
      <AnimatePresence>
        {more && (
          <motion.div className="fixed inset-0 z-40 bg-navy-950/70 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMore(false)}>
            <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 300 }} onClick={(e) => e.stopPropagation()}
              className="safe-bottom absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-navy-900 p-4">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
              {GROUPS.map((g) => (
                <div key={g.title} className="mb-3"><div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-ink-500">{g.title}</div><div className="grid grid-cols-2 gap-1">{g.items.map((i) => <NavItem key={i.to} item={i} onClick={() => setMore(false)} />)}</div></div>
              ))}
              <button onClick={logout} className="btn-ghost mt-2 w-full"><LogOut className="h-4 w-4" /> Log out</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

