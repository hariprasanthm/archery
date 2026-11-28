import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Flame, Target, Trophy, BookOpen } from 'lucide-react';
import { browserTimezone, useAuth } from '../lib/auth';
import { ErrorBox } from '../components/ui';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password, name);
      nav(loc.state?.from ?? '/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-navy-900 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(242,201,76,.18),transparent_55%)]" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3"><img src="/icon.svg" alt="" className="h-10 w-10" /><span className="font-display text-2xl font-extrabold text-white">Archery<span className="text-gold-400">Verse</span></span></div>
          <div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-md font-display text-5xl font-extrabold leading-tight text-white">Your daily path from first arrow to <span className="text-gold-400">competition archer</span>.</motion.h1>
            <div className="mt-10 grid max-w-md grid-cols-2 gap-4">
              {[[<BookOpen key="b" />, '27 structured lessons'], [<Flame key="f" />, 'Daily streaks & XP'], [<Target key="t" />, 'Interactive scoring target'], [<Trophy key="tr" />, 'Badges & leaderboards']].map(([icon, text], i) => (
                <div key={i} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm text-ink-300"><span className="text-gold-400 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>{text}</div>
              ))}
            </div>
          </div>
          <p className="text-xs text-ink-500">Rules content is educational. Always confirm competition rules in the current official rulebook.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <motion.form onSubmit={submit} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden"><img src="/icon.svg" alt="" className="h-10 w-10" /><span className="font-display text-2xl font-extrabold text-white">Archery<span className="text-gold-400">Verse</span></span></div>
          <h2 className="text-3xl font-bold text-white">{mode === 'login' ? 'Welcome back' : 'Start your journey'}</h2>
          <p className="mt-1 text-sm text-ink-400">{mode === 'login' ? 'Log in to keep your streak alive.' : 'Create a free account — it takes 30 seconds.'}</p>
          <div className="mt-6 space-y-4">
            {mode === 'register' && (
              <div><label className="label" htmlFor="name">Display name</label><input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={40} autoComplete="nickname" placeholder="e.g. Arjun" /></div>
            )}
            <div><label className="label" htmlFor="email">Email</label><input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></div>
            <div>
              <label className="label" htmlFor="pw">Password</label>
              <input id="pw" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
              {mode === 'register' && <p className="mt-1 text-xs text-ink-500">At least 8 characters with a letter and a number.</p>}
            </div>
            {mode === 'register' && <p className="text-xs text-ink-500">Your streak day resets at midnight in <span className="text-ink-300">{browserTimezone()}</span> (change any time in settings).</p>}
            {error && <ErrorBox error={error} />}
            <button className="btn-gold w-full py-3" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
          </div>
          <p className="mt-6 text-center text-sm text-ink-400">
            {mode === 'login' ? <>New to ArcheryVerse? <Link to="/register" className="font-semibold text-gold-300">Create an account</Link></> : <>Already have an account? <Link to="/login" className="font-semibold text-gold-300">Log in</Link></>}
          </p>
        </motion.form>
      </div>
    </div>
  );
}
