import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, BookOpen, CalendarClock, CheckCircle2, ClipboardList, ExternalLink, Snowflake, Swords, Target, Trophy, Zap } from 'lucide-react';
import { useApi, formatCountdown, useNow, relTime } from '../lib/hooks';
import { Card, DataBadge, Difficulty, ErrorBox, ProgressBar, Ring, Spinner } from '../components/ui';
import { Flame } from '../components/Flame';
import { Heatmap, WeekStrip, type DayCell } from '../components/Heatmap';
import { BadgeIcon } from '../components/BadgeIcon';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };
const fade = (i: number) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { delay: i * 0.04 } });

export function Dashboard() {
  const { data: d, error, loading, reload } = useApi<any>('/me/dashboard');
  const now = useNow(1000);
  useEffect(() => { const f = () => reload(); window.addEventListener('av:progress', f); return () => window.removeEventListener('av:progress', f); }, [reload]);
  if (loading && !d) return <Spinner />;
  if (error && !d) return <ErrorBox error={error} onRetry={reload} />;
  if (!d) return null;
  const s = d.streak;
  const t = d.today;
  const goalPct = Math.min(1, t.xp / t.goalXp);

  return (
    <div className="space-y-4">
      {/* 1 · Welcome */}
      <motion.div {...fade(0)} className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-ink-400">{greeting()},</p>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">{d.displayName} <span className="text-gold-400">🏹</span></h1>
          <p className="mt-1 text-sm text-ink-400">{t.goalMet ? 'Daily goal complete — great work. Extra practice still earns XP.' : s.atRisk ? `Your ${s.current}-day streak is waiting for today’s lesson.` : 'One lesson a day builds an archer. Let’s go.'}</p>
        </div>
        {d.continueLearning && <Link to={`/learn/${d.continueLearning.slug}`} className="btn-gold">Continue learning <ArrowRight className="h-4 w-4" /></Link>}
      </motion.div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 [&>*]:min-w-0">
        {/* 2 · Streak */}
        <motion.div {...fade(1)}><Card className="h-full">
          <div className="flex items-center gap-4">
            <Flame size={72} lit={s.current > 0 && (t.goalMet || !s.atRisk)} />
            <div>
              <div className="font-display text-4xl font-extrabold text-white">{s.current}<span className="ml-1 text-base font-semibold text-ink-400">day streak</span></div>
              <div className="text-xs text-ink-400">Longest {s.longest} · {s.totalLearningDays} learning days</div>
              <div className="mt-1 flex items-center gap-1 text-xs text-sky-300"><Snowflake className="h-3.5 w-3.5" /> {s.freezes}/{s.maxFreezes} streak freezes</div>
            </div>
          </div>
          <div className="mt-4"><WeekStrip days={d.heatmap as DayCell[]} today={t.date} /></div>
          {s.repair && <div className="mt-3 rounded-lg border border-orange-400/30 bg-orange-400/10 p-2 text-xs text-orange-200">Streak broken — earn {s.repair.targetXp} XP today to repair it to {s.repair.restoresTo} days.</div>}
          <Link to="/streak" className="tap-link mt-2 text-xs font-semibold text-gold-300">Streak calendar <ArrowRight className="h-3 w-3" /></Link>
        </Card></motion.div>

        {/* 3 · Daily goal */}
        <motion.div {...fade(2)}><Card className="h-full">
          <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold text-white">Daily goal</h2><span className="text-xs text-ink-400">resets in {formatCountdown(new Date(t.resetsAt).getTime() - now)}</span></div>
          <div className="flex items-center gap-4">
            <Ring value={goalPct} size={96}>
              {t.goalMet ? <CheckCircle2 className="h-9 w-9 text-emerald-300" /> : <div><div className="font-display text-xl font-bold text-white">{t.xp}</div><div className="text-[10px] text-ink-400">/ {t.goalXp} XP</div></div>}
            </Ring>
            <ul className="space-y-1 text-xs text-ink-300">
              <li className={t.lessons ? 'text-emerald-300' : ''}>{t.lessons ? '✓' : '○'} Complete a lesson</li>
              <li className={t.quizQuestions >= 5 ? 'text-emerald-300' : ''}>{t.quizQuestions >= 5 ? '✓' : '○'} Answer 5 quiz questions ({Math.min(t.quizQuestions, 5)}/5)</li>
              <li className={t.challenges ? 'text-emerald-300' : ''}>{t.challenges ? '✓' : '○'} Daily challenge</li>
              <li className={t.revisions ? 'text-emerald-300' : ''}>{t.revisions ? '✓' : '○'} Revision session</li>
            </ul>
          </div>
          <p className="mt-3 text-[11px] text-ink-500">A day counts when you reach {t.goalXp} XP <em>and</em> complete at least one activity above.</p>
        </Card></motion.div>

        {/* 4 · XP & level */}
        <motion.div {...fade(3)}><Card className="h-full">
          <div className="flex items-center justify-between"><h2 className="font-semibold text-white">Level {d.level.level}</h2><span className="chip bg-gold-400/15 text-gold-300"><Zap className="h-3 w-3" />{d.xp.total} XP</span></div>
          <div className="mt-1 font-display text-lg font-bold text-gold-300">{d.level.title}</div>
          <ProgressBar value={d.level.progress} className="mt-3" />
          <div className="mt-1 text-xs text-ink-400">{d.level.nextLevelXp ? `${d.level.xpToNext} XP to ${d.level.nextTitle}` : 'Maximum level reached'}</div>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {[['Today', d.xp.today], ['This week', d.xp.week], ['This month', d.xp.month]].map(([l, v]) => (
              <div key={l as string} className="rounded-lg bg-white/[0.04] py-2"><div className="font-display text-lg font-bold text-white">{v}</div><div className="text-[10px] text-ink-400">{l}</div></div>
            ))}
          </div>
          <div className="mt-3 text-xs text-ink-400">Weekly challenge: {d.weekly.goalDays}/{d.weekly.target} goal days {d.weekly.claimed ? <span className="text-emerald-300">· +{d.weekly.xpReward} XP earned</span> : <span>→ +{d.weekly.xpReward} XP</span>}</div>
          <ProgressBar value={d.weekly.goalDays / d.weekly.target} color="green" className="mt-1 h-1.5" />
        </Card></motion.div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 [&>*]:min-w-0">
        {/* 5 · Continue learning */}
        <motion.div {...fade(4)} className="md:col-span-2"><Card className="h-full">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-white">Continue learning</h2><Link to="/learn" className="tap-link text-xs font-semibold text-gold-300">Roadmap →</Link></div>
          {d.continueLearning ? (
            <Link to={`/learn/${d.continueLearning.slug}`} className="group flex items-center gap-4 rounded-xl border border-white/10 bg-gradient-to-r from-navy-700/60 to-transparent p-4 hover:border-gold-400/40">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-gold-400/15 text-gold-300"><BookOpen className="h-6 w-6" /></div>
              <div className="min-w-0 flex-1">
                <div className="text-xs text-ink-400">{d.continueLearning.moduleTitle}</div>
                <div className="font-semibold text-white">{d.continueLearning.title}</div>
                <div className="truncate text-xs text-ink-400">{d.continueLearning.summary} · {d.continueLearning.minutes} min · +20 XP</div>
              </div>
              <ArrowRight className="h-5 w-5 text-gold-300 transition group-hover:translate-x-1" />
            </Link>
          ) : <div className="rounded-xl bg-emerald-400/10 p-4 text-sm text-emerald-200">You have completed every lesson! Revise with quizzes and mock exams.</div>}
          {/* 6 · Roadmap */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {d.roadmap.modules.map((m: any) => (
              <div key={m.slug} className="rounded-xl bg-white/[0.03] p-3">
                <div className="text-[10px] font-bold uppercase tracking-widest text-ink-500">{m.level}</div>
                <div className="mt-0.5 text-sm font-semibold text-white">{m.completed}/{m.total}</div>
                <ProgressBar value={m.total ? m.completed / m.total : 0} className="mt-2 h-1.5" />
              </div>
            ))}
          </div>
        </Card></motion.div>

        {/* 7 · Daily challenge */}
        <motion.div {...fade(5)}><Card className="h-full">
          <div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold text-white"><Swords className="h-4 w-4 text-gold-400" />Daily challenge</h2><Difficulty level={d.challenge.difficulty} /></div>
          <div className="font-display text-lg font-bold text-white">{d.challenge.title}</div>
          <p className="text-sm text-ink-400">{d.challenge.description}</p>
          <div className="mt-3 flex items-center justify-between text-xs text-ink-400"><span className="text-gold-300">+{d.challenge.xpReward} XP</span><span className="flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> {formatCountdown(new Date(d.challenge.resetsAt).getTime() - now)}</span></div>
          {d.challenge.completed ? <div className="mt-3 flex items-center gap-2 rounded-lg bg-emerald-400/10 p-2 text-sm text-emerald-300"><CheckCircle2 className="h-4 w-4" /> Completed today</div> : <Link to="/challenges" className="btn-gold mt-3 w-full">Start challenge</Link>}
        </Card></motion.div>
      </div>

      {/* 8 · Heatmap */}
      <motion.div {...fade(6)}><Card>
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-white">Learning activity</h2><span className="text-xs text-ink-400">last 12 weeks</span></div>
        <Heatmap days={d.heatmap} to={t.date} weeks={12} />
      </Card></motion.div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 [&>*]:min-w-0">
        {/* 9 · Achievements */}
        <motion.div {...fade(7)}><Card className="h-full">
          <div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold text-white"><Trophy className="h-4 w-4 text-gold-400" />Recent achievements</h2><Link to="/achievements" className="tap-link text-xs font-semibold text-gold-300">All →</Link></div>
          {d.recentAchievements.length === 0 ? <p className="text-sm text-ink-400">Complete your first lesson to earn <strong className="text-white">First Arrow</strong>.</p> : (
            <div className="grid grid-cols-2 gap-3">
              {d.recentAchievements.map((a: any) => <div key={a.code} className="flex flex-col items-center text-center"><BadgeIcon icon={a.icon} tier={a.tier} size={54} unlocked /><div className="mt-1 text-xs font-semibold text-white">{a.title}</div><div className="text-[10px] text-ink-500">{relTime(a.unlockedAt)}</div></div>)}
            </div>
          )}
        </Card></motion.div>

        {/* 10 · Quiz performance */}
        <motion.div {...fade(8)}><Card className="h-full">
          <div className="mb-1 flex items-center justify-between"><h2 className="font-semibold text-white">Quiz performance</h2><Link to="/quiz" className="tap-link text-xs font-semibold text-gold-300">Quizzes →</Link></div>
          <div className="text-xs text-ink-400">Overall accuracy: <span className="font-semibold text-white">{d.quizAccuracy ?? '—'}{d.quizAccuracy !== null && '%'}</span></div>
          {d.quizPerformance.length > 1 ? (
            <div className="mt-2 h-32"><ResponsiveContainer width="100%" height="100%"><AreaChart data={d.quizPerformance.map((q: any, i: number) => ({ i: i + 1, score: q.scorePct }))}>
              <defs><linearGradient id="qp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2c94c" stopOpacity={0.5} /><stop offset="1" stopColor="#f2c94c" stopOpacity={0} /></linearGradient></defs>
              <XAxis dataKey="i" hide /><YAxis domain={[0, 100]} hide /><Tooltip contentStyle={{ background: '#0e1a33', border: '1px solid #26406f', borderRadius: 12 }} formatter={(v: number) => [`${v}%`, 'Score']} labelFormatter={(l) => `Quiz ${l}`} />
              <Area type="monotone" dataKey="score" stroke="#f2c94c" strokeWidth={2} fill="url(#qp)" />
            </AreaChart></ResponsiveContainer></div>
          ) : <p className="mt-3 text-sm text-ink-400">Take a couple of quizzes to see your trend.</p>}
        </Card></motion.div>

        {/* 11 · Practice stats */}
        <motion.div {...fade(9)}><Card className="h-full">
          <div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold text-white"><ClipboardList className="h-4 w-4 text-gold-400" />Practice</h2><DataBadge type="physical" /></div>
          {d.practice ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div><div className="font-display text-xl font-bold text-white">{d.practice.sessions}</div><div className="text-[10px] text-ink-400">sessions</div></div>
              <div><div className="font-display text-xl font-bold text-white">{d.practice.arrows}</div><div className="text-[10px] text-ink-400">arrows</div></div>
              <div><div className="font-display text-xl font-bold text-white">{d.practice.avgArrow}</div><div className="text-[10px] text-ink-400">avg / arrow</div></div>
            </div>
          ) : <p className="text-sm text-ink-400">Log your real range sessions to track scores and consistency.</p>}
          <div className="mt-3 flex gap-2"><Link to="/practice" className="btn-ghost btn-sm flex-1">Log session</Link><Link to="/simulator" className="btn-ghost btn-sm flex-1"><Target className="h-3.5 w-3.5" />Simulator</Link></div>
        </Card></motion.div>
      </div>

      {/* 12 · Latest updates */}
      <motion.div {...fade(10)}><Card>
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-white">Latest archery updates</h2><Link to="/updates" className="tap-link text-xs font-semibold text-gold-300">All updates →</Link></div>
        {d.updates.length === 0 ? <p className="text-sm text-ink-400">No synchronised updates yet. The server checks official sources daily.</p> : (
          <ul className="divide-y divide-white/5">
            {d.updates.map((u: any, i: number) => (
              <li key={i} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1"><a href={u.url} target="_blank" rel="noopener noreferrer" className="line-clamp-1 block py-1.5 text-sm font-medium text-white hover:text-gold-300">{u.title}</a><div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-500"><DataBadge type={u.dataType} /><span>World Archery · fetched {relTime(u.detectedAt)}</span></div></div>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-500" />
              </li>
            ))}
          </ul>
        )}
      </Card></motion.div>
    </div>
  );
}
