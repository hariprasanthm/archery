import { useEffect, useState, type FormEvent } from 'react';
import { BellRing, KeyRound, LogOut, Save, Settings, Shield, Target, Zap } from 'lucide-react';
import { api, tokenStore } from '../lib/api';
import { useAuth, browserTimezone } from '../lib/auth';
import { useApi } from '../lib/hooks';
import { disablePush, enablePush, pushSupported } from '../lib/push';
import { Card, cx, ErrorBox, PageHeader, ProgressBar, Stat } from '../components/ui';
import { useCelebrate } from '../components/Celebrate';

const NOTIFY: [string, string][] = [
  ['dailyReminder', 'Daily learning reminder'], ['streakWarning', 'Streak warnings (21:00)'], ['challengeReminder', 'Daily challenge reminder (12:00)'],
  ['achievements', 'Achievements & level-ups'], ['ruleUpdates', 'New official rule announcements'], ['weeklyReport', 'Weekly progress report (Mon 08:00)'],
];
const zones = (() => { try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); } catch { return [browserTimezone()]; } })();

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const { toast } = useCelebrate();
  const xp = useApi<any>('/me/xp');
  const stats = useApi<any>('/me/stats');
  const [s, setS] = useState(() => ({ displayName: user!.displayName, timezone: user!.timezone, ...user!.settings, notify: { ...user!.settings.notify } }));
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pushState, setPushState] = useState<string>(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported');
  useEffect(() => { if (location.hash === '#notifications') document.getElementById('notifications')?.scrollIntoView(); }, []);

  const save = async (e?: FormEvent) => {
    e?.preventDefault();
    setSaving(true); setErr(null);
    try {
      const { displayName, timezone, dailyGoalXp, reminderHour, showOnLeaderboard, bowType, notify } = s;
      const { push: _p, ...notifyRest } = notify;
      const r = await api('/me/settings', { method: 'PATCH', body: { displayName, timezone, dailyGoalXp, reminderHour, showOnLeaderboard, bowType, notify: notifyRest } });
      setUser({ ...user!, ...r.user });
      toast('Settings saved');
    } catch (e2) { setErr((e2 as Error).message); } finally { setSaving(false); }
  };
  const togglePush = async () => {
    if (s.notify.push) { await disablePush(); setS((x) => ({ ...x, notify: { ...x.notify, push: false } })); toast('Browser notifications off'); return; }
    const r = await enablePush();
    setPushState(r);
    if (r === 'granted') { setS((x) => ({ ...x, notify: { ...x.notify, push: true } })); toast('Browser notifications on'); }
  };
  const changePw = async (e: FormEvent) => {
    e.preventDefault(); setPwMsg(null);
    try { const r = await api('/auth/change-password', { body: pw }); tokenStore.set(r.token); setPw({ currentPassword: '', newPassword: '' }); setPwMsg('Password changed. Other devices have been signed out.'); }
    catch (e2) { setPwMsg((e2 as Error).message); }
  };
  const logoutAll = async () => { if (!confirm('Sign out on every device?')) return; await api('/auth/logout-all', { body: {} }).catch(() => {}); logout(); };
  const st = stats.data;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader icon={<Settings className="h-7 w-7" />} title="Profile & Settings" subtitle={user?.email} />
      {xp.data && (
        <Card className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><div className="text-xs text-ink-400">Level {xp.data.level.level}</div><div className="font-display text-2xl font-bold text-gold-300">{xp.data.level.title}</div></div>
            <div className="text-right"><div className="font-display text-2xl font-bold text-white">{xp.data.totals.total} XP</div><div className="text-xs text-ink-400">{xp.data.level.nextLevelXp ? `${xp.data.level.xpToNext} XP to level ${xp.data.level.level + 1}` : 'Max level'}</div></div>
          </div>
          <ProgressBar value={xp.data.level.progress} className="mt-3" />
          <div className="mt-4 grid grid-cols-7 gap-1">{xp.data.levels.map((l: any) => <div key={l.level} className={cx('rounded-lg p-1.5 text-center text-[10px]', xp.data.level.level >= l.level ? 'bg-gold-400/15 text-gold-200' : 'bg-white/[0.03] text-ink-500')}><div className="font-bold">L{l.level}</div><div className="hidden sm:block">{l.minXp}</div></div>)}</div>
          {st && (
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Lessons" value={st.lessonsCompleted} /><Stat label="Quizzes passed" value={`${st.quizzesPassed}/${st.quizzesTaken}`} /><Stat label="Challenges" value={st.challengesCompleted} /><Stat label="Activities" value={st.activitiesCompleted} />
            </div>
          )}
          <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-ink-300"><Zap className="mr-1 inline h-4 w-4 text-gold-400" />How XP is earned & recent XP</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <ul className="space-y-1 text-sm text-ink-300">{[['Complete a lesson', xp.data.table.lesson], ['Pass a quiz', xp.data.table.quizPass], ['Perfect quiz bonus', xp.data.table.perfectBonus], ['Daily challenge', xp.data.table.dailyChallenge], ['Complete a module', xp.data.table.module], ['Weekly challenge (5 goal days)', xp.data.table.weeklyChallenge], ['Revision session', xp.data.table.revision], ['Virtual scoring session (max 3/day)', xp.data.table.simulatorSession], ['Log a practice session (1/day)', xp.data.table.practiceLog]].map(([k, v]) => <li key={k as string} className="flex justify-between"><span>{k}</span><span className="text-gold-300">+{v}</span></li>)}</ul>
              <ul className="max-h-60 space-y-1 overflow-y-auto text-xs">{xp.data.recent.map((t: any, i: number) => <li key={i} className="flex justify-between text-ink-400"><span>{t.reason} · {t.date}</span><span className="text-gold-300">+{t.amount}</span></li>)}</ul>
            </div>
          </details>
        </Card>
      )}

      <form onSubmit={save} className="grid gap-4">
        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-white"><Target className="h-4 w-4 text-gold-400" />Profile & learning</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Display name</label><input className="input" value={s.displayName} minLength={2} maxLength={40} onChange={(e) => setS({ ...s, displayName: e.target.value })} /></div>
            <div><label className="label">Bow type</label><select className="input" value={s.bowType} onChange={(e) => setS({ ...s, bowType: e.target.value })}>{['undecided', 'recurve', 'compound', 'barebow', 'indian', 'longbow'].map((b) => <option key={b} value={b} className="capitalize">{b}</option>)}</select></div>
            <div>
              <label className="label">Timezone (your streak day resets at local midnight)</label>
              <select className="input" value={s.timezone} onChange={(e) => setS({ ...s, timezone: e.target.value })}>{zones.map((z) => <option key={z}>{z}</option>)}</select>
              {s.timezone !== browserTimezone() && <button type="button" className="tap-link mt-1 text-xs text-gold-300" onClick={() => setS({ ...s, timezone: browserTimezone() })}>Use this device’s timezone ({browserTimezone()})</button>}
            </div>
            <div>
              <label className="label">Daily XP goal</label>
              <div className="grid grid-cols-4 gap-1.5">{[10, 20, 30, 50].map((g) => <button type="button" key={g} onClick={() => setS({ ...s, dailyGoalXp: g })} className={cx('rounded-xl border py-2 text-sm font-semibold', s.dailyGoalXp === g ? 'border-gold-400 bg-gold-400/15 text-gold-200' : 'border-white/10 text-ink-300')}>{g}</button>)}</div>
              <p className="mt-1 text-xs text-ink-500">{({ 10: 'Casual', 20: 'Regular — one lesson', 30: 'Serious', 50: 'Intense' } as Record<number, string>)[s.dailyGoalXp]}</p>
            </div>
          </div>
        </Card>

        <Card>
          <h2 id="notifications" className="mb-3 flex items-center gap-2 font-semibold text-white"><BellRing className="h-4 w-4 text-gold-400" />Notifications & reminders</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {NOTIFY.map(([k, label]) => (
              <label key={k} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2.5 text-sm text-ink-200">
                {label}<input type="checkbox" className="h-4 w-4 accent-[#f2c94c]" checked={s.notify[k] !== false} onChange={(e) => setS({ ...s, notify: { ...s.notify, [k]: e.target.checked } })} />
              </label>
            ))}
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div><label className="label">Daily reminder time (your local time)</label><select className="input" value={s.reminderHour} onChange={(e) => setS({ ...s, reminderHour: Number(e.target.value) })}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}</select></div>
            <div>
              <label className="label">Browser push notifications</label>
              {pushSupported() ? <button type="button" onClick={togglePush} className={cx('btn w-full', s.notify.push ? 'btn-ghost' : 'btn-gold')}>{s.notify.push ? 'Turn off push notifications' : 'Enable push notifications'}</button> : <p className="text-xs text-ink-500">Not supported in this browser. In-app notifications still work.</p>}
              {pushState === 'denied' && <p className="mt-1 text-xs text-orange-300">Permission was blocked. Allow notifications for this site in your browser settings.</p>}
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="mb-3 flex items-center gap-2 font-semibold text-white"><Shield className="h-4 w-4 text-gold-400" />Privacy</h2>
          <label className="flex cursor-pointer items-center justify-between gap-3 text-sm text-ink-200">Show me on leaderboards (display name, level and XP only)<input type="checkbox" className="h-4 w-4 accent-[#f2c94c]" checked={s.showOnLeaderboard} onChange={(e) => setS({ ...s, showOnLeaderboard: e.target.checked })} /></label>
        </Card>
        {err && <ErrorBox error={err} />}
        <div className="sticky bottom-20 z-10 lg:bottom-4"><button className="btn-gold w-full py-3" disabled={saving}><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save settings'}</button></div>
      </form>

      <Card className="mt-4">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-white"><KeyRound className="h-4 w-4 text-gold-400" />Security</h2>
        <form onSubmit={changePw} className="grid gap-3 sm:grid-cols-3">
          <input className="input" type="password" placeholder="Current password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required />
          <input className="input" type="password" placeholder="New password" autoComplete="new-password" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required />
          <button className="btn-ghost">Change password</button>
        </form>
        {pwMsg && <p className="mt-2 text-sm text-ink-300">{pwMsg}</p>}
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn-ghost" onClick={logout}><LogOut className="h-4 w-4" />Log out</button><button className="btn-ghost text-red-300" onClick={logoutAll}>Sign out everywhere</button></div>
      </Card>
    </div>
  );
}
