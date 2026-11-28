import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight, Clock, ExternalLink, RotateCcw, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatCountdown, TOPIC_LABELS, useNow } from '../lib/hooks';
import { Illustration } from './Illustrations';
import { useCelebrate, type ProgressResult } from './Celebrate';
import { cx, ErrorBox, ProgressBar } from './ui';

export interface PublicQuestion {
  qid: string; type: 'mcq' | 'truefalse' | 'image' | 'match' | 'scenario' | 'rule'; topic: string; prompt: string;
  options?: string[]; left?: string[]; right?: string[]; imageKey?: string; difficulty?: number;
}
export interface StartedQuiz {
  attemptId: string; kind: 'lesson' | 'practice' | 'mock' | 'weak'; timeLimitSec?: number; expiresAt?: string; passPct: number; questions: PublicQuestion[];
}
interface Feedback { correct: boolean; correctAnswer: unknown; explanation?: string; source?: { name?: string; ref?: string; url?: string } }
interface Result {
  correct: number; total: number; scorePct: number; passed: boolean; perfect: boolean; passPct: number; expired: boolean; lessonCompleted: boolean;
  review: { qid: string; correct: boolean; given: unknown; correctAnswer: unknown; explanation?: string; prompt?: string; source?: Feedback['source'] }[];
  progress: ProgressResult;
}

const TYPE_LABEL: Record<string, string> = { mcq: 'Multiple choice', truefalse: 'True or false', image: 'Identify', match: 'Match the following', scenario: 'Scenario', rule: 'Rule interpretation' };

/** Convert UI choice to the API value for the question type. */
const toApiAnswer = (q: PublicQuestion, choice: number | number[] | null) => (q.type === 'truefalse' ? choice === 0 : choice);

export function QuizRunner({ quiz, onDone, onExit }: { quiz: StartedQuiz; onDone?: (r: Result) => void; onExit?: () => void }) {
  const { celebrate } = useCelebrate();
  const instant = quiz.kind !== 'mock';
  const [idx, setIdx] = useState(0);
  const [choices, setChoices] = useState<Record<string, number | number[] | null>>({});
  const [feedback, setFeedback] = useState<Record<string, Feedback>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const now = useNow(500);
  const submitted = useRef(false);
  const q = quiz.questions[idx];
  const remaining = quiz.expiresAt ? new Date(quiz.expiresAt).getTime() - now : null;

  const submit = async () => {
    if (submitted.current) return;
    submitted.current = true;
    setBusy(true);
    setError(null);
    try {
      const answers: Record<string, unknown> = {};
      for (const qq of quiz.questions) {
        const c = choices[qq.qid];
        if (c !== undefined && c !== null && !(qq.qid in feedback)) answers[qq.qid] = toApiAnswer(qq, c);
      }
      const r = await api<Result>(`/quiz/${quiz.attemptId}/submit`, { body: { answers } });
      setResult(r);
      celebrate(r.progress);
      onDone?.(r);
    } catch (e) {
      submitted.current = false;
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { if (remaining !== null && remaining <= 0 && !result) void submit(); /* auto-submit on time out */ }, [remaining !== null && remaining <= 0]);

  const check = async () => {
    const c = choices[q.qid];
    if (c === undefined || c === null) return;
    if (!instant) return next();
    setBusy(true);
    setError(null);
    try {
      const fb = await api<Feedback>(`/quiz/${quiz.attemptId}/answer`, { body: { qid: q.qid, answer: toApiAnswer(q, c) } });
      setFeedback((f) => ({ ...f, [q.qid]: fb }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const next = () => { if (idx < quiz.questions.length - 1) setIdx(idx + 1); else void submit(); };

  if (result) return <QuizResult result={result} quiz={quiz} onExit={onExit} />;
  const fb = feedback[q.qid];
  const choice = choices[q.qid];
  const ready = q.type === 'match' ? Array.isArray(choice) && choice.length === (q.left?.length ?? 0) && choice.every((v) => v >= 0) : choice !== undefined && choice !== null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center gap-3">
        {onExit && <button onClick={onExit} className="rounded-full p-2 text-ink-400 hover:bg-white/10" aria-label="Exit quiz"><X className="h-5 w-5" /></button>}
        <ProgressBar value={(idx + (fb ? 1 : 0)) / quiz.questions.length} />
        <span className="whitespace-nowrap text-xs font-semibold text-ink-400">{idx + 1}/{quiz.questions.length}</span>
        {remaining !== null && <span className={cx('chip', remaining < 60_000 ? 'bg-red-500/20 text-red-300' : 'bg-white/10 text-ink-300')}><Clock className="h-3 w-3" />{formatCountdown(remaining)}</span>}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={q.qid} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.2 }} className="card card-pad">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-ink-400">
            <span className="text-gold-400">{TYPE_LABEL[q.type]}</span> · {TOPIC_LABELS[q.topic] ?? q.topic}
            {q.difficulty && <span className="ml-auto">{'●'.repeat(q.difficulty)}<span className="opacity-30">{'●'.repeat(3 - q.difficulty)}</span></span>}
          </div>
          <h2 className="mb-4 text-lg font-semibold leading-snug text-white sm:text-xl">{q.prompt}</h2>
          {q.imageKey && <div className="mb-4 grid place-items-center rounded-xl bg-navy-900 p-3"><Illustration k={q.imageKey} /></div>}
          {q.type === 'match' ? (
            <MatchInput q={q} value={(choice as number[]) ?? []} disabled={!!fb} onChange={(v) => setChoices((c) => ({ ...c, [q.qid]: v }))} feedback={fb} />
          ) : (
            <div className="grid gap-2">
              {(q.options ?? []).map((opt, i) => {
                const correctIdx = fb ? (q.type === 'truefalse' ? (fb.correctAnswer ? 0 : 1) : (fb.correctAnswer as number)) : -1;
                const state = fb ? (i === correctIdx ? 'correct' : i === choice ? 'wrong' : 'idle') : i === choice ? 'selected' : 'idle';
                return (
                  <button key={i} disabled={!!fb} onClick={() => setChoices((c) => ({ ...c, [q.qid]: i }))}
                    className={cx('flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition sm:text-base',
                      state === 'idle' && 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]',
                      state === 'selected' && 'border-gold-400 bg-gold-400/10 text-white',
                      state === 'correct' && 'border-emerald-400 bg-emerald-400/15 text-white',
                      state === 'wrong' && 'border-red-400 bg-red-400/15 text-white')}>
                    <span className={cx('grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-xs font-bold', state === 'selected' ? 'border-gold-400 text-gold-300' : 'border-white/15 text-ink-400')}>
                      {state === 'correct' ? <Check className="h-4 w-4 text-emerald-300" /> : state === 'wrong' ? <X className="h-4 w-4 text-red-300" /> : String.fromCharCode(65 + i)}
                    </span>
                    {opt}
                  </button>
                );
              })}
            </div>
          )}
          {fb && <FeedbackBox fb={fb} />}
          {error && <div className="mt-3"><ErrorBox error={error} /></div>}
          <div className="mt-5 flex justify-end gap-2">
            {!instant && idx > 0 && <button className="btn-ghost" onClick={() => setIdx(idx - 1)}>Back</button>}
            {fb || !instant ? (
              <button className="btn-gold" disabled={busy} onClick={next}>
                {idx < quiz.questions.length - 1 ? <>Next <ChevronRight className="h-4 w-4" /></> : busy ? 'Submitting…' : 'Finish'}
              </button>
            ) : (
              <button className="btn-gold" disabled={!ready || busy} onClick={check}>{busy ? 'Checking…' : 'Check answer'}</button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      {!instant && <p className="mt-3 text-center text-xs text-ink-500">Mock examination — answers and explanations are revealed at the end. Pass mark {quiz.passPct}%.</p>}
    </div>
  );
}

function MatchInput({ q, value, onChange, disabled, feedback }: { q: PublicQuestion; value: number[]; onChange: (v: number[]) => void; disabled: boolean; feedback?: Feedback }) {
  const left = q.left ?? [];
  const right = q.right ?? [];
  const vals = left.map((_, i) => (value[i] ?? -1));
  const correct = feedback?.correctAnswer as number[] | undefined;
  return (
    <div className="grid gap-2">
      {left.map((l, i) => (
        <div key={i} className={cx('grid items-center gap-2 rounded-xl border p-2.5 sm:grid-cols-2', correct ? (vals[i] === correct[i] ? 'border-emerald-400/60 bg-emerald-400/10' : 'border-red-400/60 bg-red-400/10') : 'border-white/10 bg-white/[0.03]')}>
          <div className="px-1 text-sm font-medium text-white">{l}</div>
          <select className="input py-2" disabled={disabled} value={vals[i]} aria-label={`Match for ${l}`}
            onChange={(e) => { const nv = [...vals]; nv[i] = Number(e.target.value); onChange(nv); }}>
            <option value={-1}>Choose…</option>
            {right.map((r, j) => <option key={j} value={j}>{r}</option>)}
          </select>
          {correct && vals[i] !== correct[i] && <div className="text-xs text-emerald-300 sm:col-span-2">Correct: {right[correct[i]]}</div>}
        </div>
      ))}
    </div>
  );
}

function FeedbackBox({ fb }: { fb: Feedback }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cx('mt-4 rounded-xl border p-4 text-sm', fb.correct ? 'border-emerald-400/40 bg-emerald-400/10' : 'border-red-400/40 bg-red-400/10')}>
      <div className={cx('mb-1 font-semibold', fb.correct ? 'text-emerald-300' : 'text-red-300')}>{fb.correct ? 'Correct!' : 'Not quite.'}</div>
      {fb.explanation && <div className="text-ink-300">{fb.explanation}</div>}
      {fb.source?.url && <a href={fb.source.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-ink-400 hover:text-gold-300">{fb.source.name}{fb.source.ref ? ` · ${fb.source.ref}` : ''} <ExternalLink className="h-3 w-3" /></a>}
    </motion.div>
  );
}

function QuizResult({ result, quiz, onExit }: { result: Result; quiz: StartedQuiz; onExit?: () => void }) {
  const byId = useMemo(() => new Map(quiz.questions.map((q) => [q.qid, q])), [quiz]);
  const wrong = result.review.filter((r) => !r.correct);
  const answerText = (qid: string, a: unknown) => {
    const q = byId.get(qid);
    if (!q) return String(a);
    if (q.type === 'truefalse') return a === true ? 'True' : a === false ? 'False' : '—';
    if (q.type === 'match') return Array.isArray(a) ? (q.left ?? []).map((l, i) => `${l} → ${q.right?.[a[i] as number] ?? '—'}`).join('; ') : '—';
    return typeof a === 'number' ? q.options?.[a] ?? '—' : '—';
  };
  return (
    <div className="mx-auto max-w-2xl">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card card-pad text-center">
        <div className={cx('mx-auto mb-3 grid h-24 w-24 place-items-center rounded-full font-display text-3xl font-extrabold', result.passed ? 'bg-emerald-400/15 text-emerald-300' : 'bg-red-400/15 text-red-300')}>{result.scorePct}%</div>
        <h2 className="text-2xl font-bold text-white">{result.expired ? 'Time is up' : result.perfect ? 'Perfect score!' : result.passed ? 'Passed!' : 'Keep practising'}</h2>
        <p className="mt-1 text-ink-400">{result.correct} of {result.total} correct · pass mark {result.passPct}%</p>
        {result.lessonCompleted && <p className="mt-2 font-semibold text-gold-300">Lesson complete — the next lesson is unlocked.</p>}
        {result.progress.xpAwarded > 0 ? <p className="mt-2 text-gold-300">+{result.progress.xpAwarded} XP</p> : <p className="mt-2 text-xs text-ink-500">No XP this time (already earned or daily cap reached).</p>}
        <div className="mt-5 flex flex-wrap justify-center gap-2">{onExit && <button className="btn-gold" onClick={onExit}><RotateCcw className="h-4 w-4" /> Done</button>}</div>
      </motion.div>
      {wrong.length > 0 && (
        <div className="mt-5">
          <h3 className="section-title mb-3">Review your mistakes</h3>
          <div className="grid gap-3">
            {wrong.map((r) => (
              <div key={r.qid} className="card card-pad">
                <div className="font-medium text-white">{r.prompt}</div>
                <div className="mt-2 text-sm"><span className="text-red-300">Your answer:</span> <span className="text-ink-300">{answerText(r.qid, r.given)}</span></div>
                <div className="text-sm"><span className="text-emerald-300">Correct:</span> <span className="text-ink-300">{answerText(r.qid, r.correctAnswer)}</span></div>
                {r.explanation && <div className="mt-2 text-sm text-ink-400">{r.explanation}</div>}
                {r.source?.url && <a href={r.source.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-ink-500 hover:text-gold-300">{r.source.name} <ExternalLink className="h-3 w-3" /></a>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
