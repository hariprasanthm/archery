import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, Swords, XCircle } from 'lucide-react';
import { api } from '../lib/api';
import { formatCountdown, useApi, useNow } from '../lib/hooks';
import { Card, cx, Difficulty, ErrorBox, PageHeader, Spinner } from '../components/ui';
import { Illustration } from '../components/Illustrations';
import { useCelebrate } from '../components/Celebrate';
import { zoneColour } from '../lib/scoring';

const v = (l: string) => (l === 'X' ? 10 : l === 'M' ? 0 : Number(l));

export default function Challenges() {
  const { data: ch, error, loading, reload } = useApi<any>('/challenges/today');
  const now = useNow();
  const { celebrate } = useCelebrate();
  const [answers, setAnswers] = useState<Record<string, number | boolean | null>>({});
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading && !ch) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  const submit = async () => {
    setBusy(true); setErr(null);
    try {
      const r = await api('/challenges/today/submit', { body: { answers } });
      setResult(r);
      if (r.passed) celebrate(r.progress);
      reload();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const fbFor = (id: string) => result?.feedback?.find((f: any) => f.qid === id || f.id === id);
  const left = new Date(ch.resetsAt).getTime() - now;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader icon={<Swords className="h-7 w-7" />} title="Daily Challenge" subtitle="A new challenge every day, validated on the server." />
      <Card className="mb-4 overflow-hidden border-gold-400/20 bg-gradient-to-br from-gold-400/[0.08] to-transparent">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-1 flex items-center gap-2"><Difficulty level={ch.difficulty} /><span className="chip bg-gold-400/15 text-gold-300">+{ch.xpReward} XP</span></div>
            <h2 className="text-2xl font-bold text-white">{ch.title}</h2>
            <p className="text-ink-300">{ch.description}</p>
          </div>
          <div className="text-right">
            <div className="flex items-center justify-end gap-1 text-xs text-ink-400"><CalendarClock className="h-3.5 w-3.5" />New challenge in</div>
            <div className="font-display text-2xl font-bold text-white">{formatCountdown(left)}</div>
            <div className="text-[10px] text-ink-500">{ch.timezone}</div>
          </div>
        </div>
        <div className="mt-3 text-xs text-ink-400">{ch.completed ? <span className="flex items-center gap-1 font-semibold text-emerald-300"><CheckCircle2 className="h-4 w-4" />Completed — see you tomorrow!</span> : `Attempts left today: ${ch.attemptsLeft} · pass mark ${ch.passPct}%`}</div>
      </Card>

      {!ch.completed && ch.attemptsLeft > 0 && (
        <>
          {ch.kind === 'quiz' && (
            <div className="space-y-3">
              {ch.questions.map((q: any, i: number) => {
                const fb = fbFor(q.qid);
                return (
                  <Card key={q.qid} className={cx(fb && (fb.correct ? 'border-emerald-400/40' : 'border-red-400/40'))}>
                    <div className="mb-2 text-xs font-semibold text-ink-500">Question {i + 1}</div>
                    <div className="mb-3 font-medium text-white">{q.prompt}</div>
                    {q.imageKey && <div className="mb-3 grid place-items-center rounded-xl bg-navy-900 p-2"><Illustration k={q.imageKey} /></div>}
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((o: string, oi: number) => {
                        const val = q.type === 'truefalse' ? oi === 0 : oi;
                        const sel = answers[q.qid] === val;
                        return <button key={oi} onClick={() => setAnswers((a) => ({ ...a, [q.qid]: val }))} className={cx('rounded-xl border px-3 py-2.5 text-left text-sm', sel ? 'border-gold-400 bg-gold-400/10 text-white' : 'border-white/10 bg-white/[0.03] text-ink-300 hover:bg-white/[0.06]')}>{o}</button>;
                      })}
                    </div>
                    {fb && !fb.correct && fb.explanation && <p className="mt-2 text-xs text-red-200">{fb.explanation}</p>}
                  </Card>
                );
              })}
            </div>
          )}
          {ch.kind === 'scoring' && (
            <Card>
              <p className="mb-3 text-sm text-ink-400">Recurve set-system match. Each set is 3 arrows. X counts as 10, M as 0. A set win earns 2 set points, a tie 1 each.</p>
              {(['archerA', 'archerB'] as const).map((who) => (
                <div key={who} className="mb-3">
                  <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-400">{who === 'archerA' ? 'Archer A' : 'Archer B'}</div>
                  <div className="flex flex-wrap gap-3">
                    {ch.scoringTask[who].map((end: string[], ei: number) => (
                      <div key={ei} className="rounded-xl bg-white/[0.04] p-2">
                        <div className="mb-1 text-[10px] text-ink-500">Set {ei + 1}</div>
                        <div className="flex gap-1">{end.map((l, ai) => { const c = zoneColour(v(l)); return <span key={ai} className="grid h-8 w-8 place-items-center rounded-full text-xs font-bold" style={{ background: c.fill, color: c.text, border: `1px solid ${c.line}` }}>{l}</span>; })}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {ch.scoringTask.questions.map((q: any) => {
                  const fb = fbFor(q.id);
                  return (
                    <div key={q.id}>
                      <label className="label">{q.label}</label>
                      <input type="number" inputMode="numeric" className={cx('input', fb && (fb.correct ? 'border-emerald-400' : 'border-red-400'))} value={(answers[q.id] as number | undefined) ?? ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value === '' ? null : Number(e.target.value) }))} />
                      {fb && !fb.correct && <p className="mt-1 text-xs text-red-200">Correct answer: {fb.answer}</p>}
                    </div>
                  );
                })}
              </div>
            </Card>
          )}
          {ch.kind === 'lesson' && (
            <Card>
              <p className="text-ink-300">Pass the quiz of any <strong className="text-white">shooting-technique</strong> lesson today — a new lesson or a revision of one you have completed. Then come back and check.</p>
              <Link to="/library/technique" className="btn-ghost mt-3">Open technique lessons</Link>
            </Card>
          )}
          {err && <div className="mt-3"><ErrorBox error={err} /></div>}
          {result && !result.passed && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">
              <XCircle className="h-4 w-4" /> {result.correct}/{result.total} correct ({result.scorePct}%). {result.attemptsLeft > 0 ? `Try again — ${result.attemptsLeft} attempt(s) left.` : 'No attempts left today.'}
            </motion.div>
          )}
          <button className="btn-gold mt-4 w-full py-3" disabled={busy} onClick={submit}>{busy ? 'Checking…' : ch.kind === 'lesson' ? 'Check completion' : 'Submit challenge'}</button>
        </>
      )}
    </div>
  );
}
