import type { Types } from 'mongoose';
import { ChallengeAttempt, DailyChallenge, LessonProgress, QuizQuestion } from '../models/index.js';
import { badRequest, conflict, isDupKey, notFound } from '../lib/errors.js';
import { XP } from '../lib/levels.js';
import { nextLocalMidnight } from '../lib/dates.js';
import { getCtx, recordProgress } from './progress.js';
import { gradeQuestion, publicQuestion } from './quiz.js';
import { roadmapOrder } from './learning.js';

export const MAX_CHALLENGE_ATTEMPTS = 3;

/** Deterministic PRNG (mulberry32) so a date always yields the same challenge. */
export function seeded(seedStr: string) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) {
    h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Template {
  code: string;
  title: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  kind: 'quiz' | 'scoring' | 'lesson';
  topics?: string[];
  count?: number;
  passPct?: number;
  preferTypes?: string[];
  lessonCategory?: string;
}

export const TEMPLATES: Template[] = [
  { code: 'equipment-id', title: 'Equipment Spotter', description: 'Identify five archery equipment components.', difficulty: 'easy', kind: 'quiz', topics: ['equipment'], count: 5, passPct: 80, preferTypes: ['image'] },
  { code: 'rules-10', title: 'Rulebook Rapid-Fire', description: 'Answer 10 competition rule questions.', difficulty: 'medium', kind: 'quiz', topics: ['rules-international', 'competition'], count: 10, passPct: 70 },
  { code: 'score-calc', title: 'Score Keeper', description: 'Calculate end totals, the running total and set points from a real-looking score sheet.', difficulty: 'medium', kind: 'scoring', passPct: 100 },
  { code: 'safety-spot', title: 'Safety Officer', description: 'Identify safety violations on the range.', difficulty: 'easy', kind: 'quiz', topics: ['safety'], count: 5, passPct: 80 },
  { code: 'terms-5', title: 'Word of the Range', description: 'Learn and recall five archery terms.', difficulty: 'easy', kind: 'quiz', topics: ['terminology', 'general'], count: 5, passPct: 80 },
  { code: 'technique-lesson', title: 'Form Focus', description: 'Complete or revise one shooting-technique lesson today.', difficulty: 'medium', kind: 'lesson', lessonCategory: 'technique' },
  { code: 'india-rules', title: 'Indian Circuit', description: 'Answer five questions on archery in India.', difficulty: 'medium', kind: 'quiz', topics: ['rules-india'], count: 5, passPct: 80 },
  { code: 'athlete-ready', title: 'Complete Athlete', description: 'Answer five questions on fitness, sports psychology and coaching ethics.', difficulty: 'medium', kind: 'quiz', topics: ['fitness', 'psychology', 'coaching'], count: 5, passPct: 80 },
  { code: 'scoring-quiz', title: 'Line Judge', description: 'Answer six scoring-rule questions, including line cutters.', difficulty: 'hard', kind: 'quiz', topics: ['scoring'], count: 6, passPct: 83 },
];

const ARROW_VALUES = ['X', '10', '10', '9', '9', '9', '8', '8', '8', '7', '7', '6', '5', '4', 'M'];
const val = (l: string) => (l === 'X' ? 10 : l === 'M' ? 0 : Number(l));

/** Score-sheet task: two archers, three 3-arrow sets (recurve set system) — compute totals and set points. */
export function buildScoringTask(rand: () => number) {
  const pick = () => ARROW_VALUES[Math.floor(rand() * ARROW_VALUES.length)];
  const sortDesc = (a: string[]) => a.sort((x, y) => val(y) - val(x) || (x === 'X' ? -1 : 1));
  const ends = (n: number) => Array.from({ length: n }, () => sortDesc([pick(), pick(), pick()]));
  const a = ends(3);
  const b = ends(3);
  const aTotals = a.map((e) => e.reduce((s, l) => s + val(l), 0));
  const bTotals = b.map((e) => e.reduce((s, l) => s + val(l), 0));
  let pa = 0, pb = 0;
  aTotals.forEach((t, i) => { if (t > bTotals[i]) pa += 2; else if (t < bTotals[i]) pb += 2; else { pa++; pb++; } });
  return {
    archerA: a,
    archerB: b,
    questions: [
      { id: 'a-end1', label: 'Archer A — total of set 1', answer: aTotals[0] },
      { id: 'a-running', label: 'Archer A — running total after 3 sets', answer: aTotals.reduce((s, t) => s + t, 0) },
      { id: 'b-running', label: 'Archer B — running total after 3 sets', answer: bTotals.reduce((s, t) => s + t, 0) },
      { id: 'a-setpts', label: 'Archer A — set points after 3 sets', answer: pa },
      { id: 'b-setpts', label: 'Archer B — set points after 3 sets', answer: pb },
    ],
  };
}

/** Get (creating if needed) the challenge for a date key. Unique index on `date` guarantees one per day. */
export async function challengeForDate(date: string) {
  const existing = await DailyChallenge.findOne({ date }).lean();
  if (existing) return existing;
  const rand = seeded(`archeryverse:${date}`);
  const t = TEMPLATES[Math.floor(rand() * TEMPLATES.length)];
  const doc: Record<string, unknown> = {
    date, templateCode: t.code, title: t.title, description: t.description, difficulty: t.difficulty, kind: t.kind,
    xpReward: XP.dailyChallenge, passPct: t.passPct ?? 100, lessonCategory: t.lessonCategory,
  };
  if (t.kind === 'quiz') {
    const pool = await QuizQuestion.find({ topic: { $in: t.topics }, type: { $ne: 'match' } }, { qid: 1, type: 1 }).sort({ qid: 1 }).lean();
    const preferred = pool.filter((q) => t.preferTypes?.includes(q.type));
    const rest = pool.filter((q) => !t.preferTypes?.includes(q.type));
    const shuffled = (arr: typeof pool) => arr.map((q) => ({ q, r: rand() })).sort((x, y) => x.r - y.r).map((x) => x.q.qid);
    doc.questionIds = [...shuffled(preferred), ...shuffled(rest)].slice(0, t.count);
  }
  if (t.kind === 'scoring') doc.scoringTask = buildScoringTask(rand);
  try {
    return (await DailyChallenge.findOneAndUpdate({ date }, { $setOnInsert: doc }, { upsert: true, new: true }).lean())!;
  } catch (e) {
    if (isDupKey(e)) return (await DailyChallenge.findOne({ date }).lean())!;
    throw e;
  }
}

export async function todayChallenge(userId: Types.ObjectId) {
  const ctx = await getCtx(userId);
  const ch = await challengeForDate(ctx.today);
  const attempts = await ChallengeAttempt.find({ userId, challengeDate: ctx.today }).sort({ createdAt: 1 }).lean();
  const completed = attempts.some((a) => a.passed);
  let questions: unknown[] | undefined;
  if (ch.kind === 'quiz') {
    const qs = await QuizQuestion.find({ qid: { $in: ch.questionIds } }).lean();
    const order = new Map((ch.questionIds ?? []).map((id, i) => [id, i]));
    questions = qs.sort((a, b) => order.get(a.qid)! - order.get(b.qid)!).map((q) => publicQuestion(q as never));
  }
  const task = ch.scoringTask as ReturnType<typeof buildScoringTask> | undefined;
  return {
    date: ch.date,
    title: ch.title,
    description: ch.description,
    difficulty: ch.difficulty,
    xpReward: ch.xpReward,
    kind: ch.kind,
    passPct: ch.passPct,
    lessonCategory: ch.lessonCategory,
    questions,
    scoringTask: task ? { archerA: task.archerA, archerB: task.archerB, questions: task.questions.map(({ id, label }) => ({ id, label })) } : undefined,
    completed,
    attemptsUsed: attempts.length,
    attemptsLeft: completed ? 0 : Math.max(0, MAX_CHALLENGE_ATTEMPTS - attempts.length),
    resetsAt: nextLocalMidnight(ctx.tz),
    timezone: ctx.tz,
  };
}

export async function submitChallenge(userId: Types.ObjectId, answers: Record<string, unknown>) {
  const ctx = await getCtx(userId);
  const ch = await challengeForDate(ctx.today);
  const prior = await ChallengeAttempt.find({ userId, challengeDate: ctx.today }).lean();
  if (prior.some((a) => a.passed)) throw conflict('Today’s challenge is already complete');
  if (prior.length >= MAX_CHALLENGE_ATTEMPTS) throw badRequest('No attempts left today — a new challenge arrives at midnight');

  let correct = 0;
  let total = 0;
  let feedback: unknown[] = [];
  if (ch.kind === 'quiz') {
    const qs = await QuizQuestion.find({ qid: { $in: ch.questionIds } }).lean();
    total = qs.length;
    feedback = qs.map((q) => {
      const ok = gradeQuestion(q as never, answers?.[q.qid]);
      if (ok) correct++;
      return { qid: q.qid, correct: ok, explanation: q.explanation };
    });
  } else if (ch.kind === 'scoring') {
    const task = ch.scoringTask as ReturnType<typeof buildScoringTask>;
    total = task.questions.length;
    feedback = task.questions.map((q) => {
      const ok = Number(answers?.[q.id]) === q.answer;
      if (ok) correct++;
      return { id: q.id, correct: ok, answer: q.answer };
    });
  } else if (ch.kind === 'lesson') {
    const { lessons } = await roadmapOrder();
    const slugs = lessons.filter((l) => l.category === ch.lessonCategory).map((l) => l.slug);
    const did = await LessonProgress.exists({
      userId, lessonSlug: { $in: slugs }, $or: [{ completedDate: ctx.today }, { lastRevisedDate: ctx.today }],
    });
    total = 1;
    correct = did ? 1 : 0;
    if (!did) throw badRequest('Complete or revise (pass the quiz of) a technique lesson today, then check again.');
  } else {
    throw notFound('Unknown challenge');
  }
  const scorePct = total ? Math.round((correct / total) * 100) : 0;
  const passed = scorePct >= (ch.passPct ?? 100);
  try {
    await ChallengeAttempt.create({ userId, challengeDate: ctx.today, correct, total, passed, answers });
  } catch (e) {
    if (isDupKey(e)) throw conflict('Today’s challenge is already complete');
    throw e;
  }
  let progress = null;
  if (passed) {
    progress = await recordProgress(ctx, {
      grants: [{ amount: XP.dailyChallenge, reason: 'Daily challenge complete', sourceKey: `challenge:${ctx.today}` }],
      counters: { challenges: 1 },
      stats: { challengesCompleted: 1 },
    });
  }
  return { passed, correct, total, scorePct, feedback, attemptsLeft: passed ? 0 : MAX_CHALLENGE_ATTEMPTS - prior.length - 1, progress };
}
