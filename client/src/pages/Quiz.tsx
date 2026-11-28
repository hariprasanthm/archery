import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertCircle, ClipboardCheck, GraduationCap, ListChecks, RefreshCw, Timer, Zap } from 'lucide-react';
import { api } from '../lib/api';
import { TOPIC_LABELS, useApi } from '../lib/hooks';
import { Card, cx, Empty, ErrorBox, PageHeader, Spinner, Tabs } from '../components/ui';
import { QuizRunner, type StartedQuiz } from '../components/QuizRunner';

const TOPICS = ['all', 'equipment', 'safety', 'technique', 'scoring', 'terminology', 'rules-international', 'rules-india', 'competition', 'fitness', 'psychology', 'coaching', 'history', 'general'];
const tip = { contentStyle: { background: '#0e1a33', border: '1px solid #26406f', borderRadius: 12 } };

export default function QuizHub() {
  const [sp, setSp] = useSearchParams();
  const [tab, setTab] = useState<'practice' | 'analytics' | 'mistakes'>('practice');
  const [topic, setTopic] = useState(sp.get('topic') ?? 'all');
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState(0);
  const [timed, setTimed] = useState(false);
  const [quiz, setQuiz] = useState<StartedQuiz | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async (body: Record<string, unknown>) => {
    setBusy(true); setErr(null);
    try { setQuiz(await api<StartedQuiz>('/quiz/start', { body })); window.scrollTo({ top: 0 }); }
    catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };
  useEffect(() => {
    const mode = sp.get('mode');
    if (mode === 'weak') void start({ kind: 'weak', count: 10 });
    if (mode === 'mock') void start({ kind: 'mock', topic: 'rules' });
    if (mode) { sp.delete('mode'); setSp(sp, { replace: true }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (quiz) return <QuizRunner quiz={quiz} onExit={() => setQuiz(null)} />;

  return (
    <div>
      <PageHeader icon={<ListChecks className="h-7 w-7" />} title="Quizzes & Examinations" subtitle="Server-graded quizzes with instant feedback, explanations and sources." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'practice', label: 'Take a quiz' }, { value: 'analytics', label: 'Accuracy & trends' }, { value: 'mistakes', label: 'Wrong-answer review' }]} />
      {err && <div className="mb-4"><ErrorBox error={err} /></div>}
      {tab === 'practice' && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <h2 className="mb-3 flex items-center gap-2 font-semibold text-white"><Zap className="h-4 w-4 text-gold-400" />Custom practice quiz</h2>
            <label className="label">Topic</label>
            <div className="mb-4 flex flex-wrap gap-1.5">{TOPICS.map((t) => <button key={t} onClick={() => setTopic(t)} className={cx('chip-btn', topic === t ? 'bg-gold-400 text-navy-950' : 'bg-white/10 text-ink-300 hover:bg-white/15')}>{TOPIC_LABELS[t]}</button>)}</div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div><label className="label">Questions</label><select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>{[5, 10, 15, 20].map((n) => <option key={n}>{n}</option>)}</select></div>
              <div><label className="label">Difficulty</label><select className="input" value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}><option value={0}>Any</option><option value={1}>Easy</option><option value={2}>Medium</option><option value={3}>Hard</option></select></div>
              <div><label className="label">Timer</label><button onClick={() => setTimed(!timed)} className={cx('input flex items-center gap-2', timed && 'border-gold-400/60 text-gold-300')}><Timer className="h-4 w-4" />{timed ? '30 s per question' : 'Untimed'}</button></div>
            </div>
            <button className="btn-gold mt-5" disabled={busy} onClick={() => start({ kind: 'practice', topic, count, difficulty: difficulty || undefined, timed })}>Start quiz</button>
            <p className="mt-2 text-xs text-ink-500">Pass (70%) for +15 XP, perfect for +20 bonus — up to 3 rewarded quizzes per day. Five answered questions count toward your daily streak.</p>
          </Card>
          <div className="grid gap-4">
            <Card>
              <h2 className="flex items-center gap-2 font-semibold text-white"><RefreshCw className="h-4 w-4 text-gold-400" />Repeat weak topics</h2>
              <p className="mt-1 text-sm text-ink-400">Questions you last got wrong plus your lowest-accuracy topics. Counts as a revision session.</p>
              <button className="btn-ghost mt-3 w-full" disabled={busy} onClick={() => start({ kind: 'weak', count: 10 })}>Revise weak areas</button>
            </Card>
            <Card className="border-gold-400/20">
              <h2 className="flex items-center gap-2 font-semibold text-white"><GraduationCap className="h-4 w-4 text-gold-400" />Mock examinations</h2>
              <p className="mt-1 text-sm text-ink-400">20 questions · 15 minutes · 80% to pass · feedback at the end.</p>
              <div className="mt-3 grid gap-2">
                <button className="btn-gold" disabled={busy} onClick={() => start({ kind: 'mock', topic: 'rules' })}><ClipboardCheck className="h-4 w-4" />Rules examination</button>
                <button className="btn-ghost" disabled={busy} onClick={() => start({ kind: 'mock', topic: 'all' })}>General knowledge exam</button>
              </div>
              <a href="/exam-guide" className="tap-link mt-1 text-xs font-semibold text-gold-300">Study the Exam Guide first →</a>
              <p className="mt-2 text-xs text-ink-500">Pass the rules exam to earn <strong className="text-ink-300">Rule Expert</strong>.</p>
            </Card>
          </div>
        </div>
      )}
      {tab === 'analytics' && <Analytics />}
      {tab === 'mistakes' && <Mistakes />}
    </div>
  );
}

function Analytics() {
  const { data, loading, error } = useApi<any>('/quiz/analytics');
  const hist = useApi<any>('/quiz/history');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!data.trend.length) return <Empty icon={<ListChecks className="h-8 w-8" />} title="No quiz data yet" body="Your accuracy graphs appear after your first quiz." />;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 className="mb-3 font-semibold text-white">Score trend</h2>
        <div className="h-56"><ResponsiveContainer><LineChart data={data.trend.map((t: any, i: number) => ({ n: i + 1, score: t.scorePct }))}>
          <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="n" stroke="#66769a" fontSize={11} /><YAxis domain={[0, 100]} stroke="#66769a" fontSize={11} /><Tooltip {...tip} />
          <Line type="monotone" dataKey="score" stroke="#f2c94c" strokeWidth={2} dot={{ r: 3 }} />
        </LineChart></ResponsiveContainer></div>
      </Card>
      <Card>
        <h2 className="mb-3 font-semibold text-white">Accuracy by topic</h2>
        <div className="h-56"><ResponsiveContainer><BarChart data={data.topics.map((t: any) => ({ topic: TOPIC_LABELS[t.topic] ?? t.topic, accuracy: t.accuracy }))} layout="vertical" margin={{ left: 30 }}>
          <CartesianGrid stroke="#ffffff10" /><XAxis type="number" domain={[0, 100]} stroke="#66769a" fontSize={11} /><YAxis type="category" dataKey="topic" stroke="#8d9bbb" fontSize={11} width={110} /><Tooltip {...tip} formatter={(v: number) => `${v}%`} />
          <Bar dataKey="accuracy" fill="#f2c94c" radius={[0, 6, 6, 0]} />
        </BarChart></ResponsiveContainer></div>
      </Card>
      <Card className="lg:col-span-2">
        <h2 className="mb-3 font-semibold text-white">Attempt history</h2>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="text-left text-xs text-ink-500"><tr><th className="py-2">When</th><th>Type</th><th>Topic</th><th>Score</th><th>XP</th></tr></thead>
          <tbody className="divide-y divide-white/5">{(hist.data?.attempts ?? []).map((a: any) => (
            <tr key={a.id}><td className="py-2 text-ink-400">{new Date(a.submittedAt).toLocaleString()}</td><td className="capitalize text-ink-300">{a.kind}</td><td className="text-ink-300">{a.lessonSlug ?? TOPIC_LABELS[a.topic] ?? '—'}</td><td className={a.passed ? 'text-emerald-300' : 'text-red-300'}>{a.scorePct}%</td><td className="text-gold-300">{a.xpAwarded || '—'}</td></tr>
          ))}</tbody></table></div>
      </Card>
    </div>
  );
}

function Mistakes() {
  const { data, loading, error } = useApi<any>('/quiz/mistakes');
  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  if (!data.mistakes.length) return <Empty icon={<AlertCircle className="h-8 w-8" />} title="No mistakes to review" body="Questions you answer incorrectly will appear here with explanations." />;
  const answerText = (m: any) => m.type === 'match' ? m.pairs.map((p: any) => `${p.left} → ${p.right}`).join('; ') : m.type === 'truefalse' ? (m.answer ? 'True' : 'False') : m.options[m.answer];
  return (
    <div className="grid gap-3">
      {data.mistakes.map((m: any) => (
        <Card key={m.qid}>
          <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500">{TOPIC_LABELS[m.topic] ?? m.topic} · missed {m.times}×</div>
          <div className="font-medium text-white">{m.prompt}</div>
          <div className="mt-2 text-sm"><span className="text-emerald-300">Answer:</span> <span className="text-ink-200">{answerText(m)}</span></div>
          <div className="mt-1 text-sm text-ink-400">{m.explanation}</div>
        </Card>
      ))}
    </div>
  );
}
