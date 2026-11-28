import type { Types } from 'mongoose';
import { Lesson, LessonProgress, QuizAttempt, QuizQuestion, UserStats } from '../models/index.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { XP } from '../lib/levels.js';
import { applyProgress, getCtx, grantSlotted, grantXp, type ProgressResult } from './progress.js';
import { isLessonUnlocked, maybeCompleteModule } from './learning.js';

export type QuizKind = 'lesson' | 'practice' | 'mock' | 'weak';
export const LESSON_PASS_PCT = 70;
export const PASS_PCT = 70;
export const MOCK_PASS_PCT = 80;
/** anti-bot floor on genuine answering time; overridable for tests */
export const minMsPerQuestion = () => Number(process.env.QUIZ_MIN_MS_PER_QUESTION ?? 1500);
const DAILY_PASS_XP_SLOTS = 3;

type Q = {
  qid: string; type: string; topic: string; difficulty?: number | null; prompt: string; options?: string[];
  answer: unknown; pairs?: { left?: string | null; right?: string | null }[]; imageKey?: string | null; explanation?: string | null;
  source?: { name?: string | null; ref?: string | null; url?: string | null } | null; lessonSlug?: string | null;
};

function shuffle<T>(arr: T[], rand = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Strip answers before sending a question to the client. */
export function publicQuestion(q: Q, matchOrder?: number[]) {
  const base = { qid: q.qid, type: q.type, topic: q.topic, difficulty: q.difficulty, prompt: q.prompt, imageKey: q.imageKey ?? undefined };
  if (q.type === 'match') {
    const pairs = q.pairs ?? [];
    return { ...base, left: pairs.map((p) => p.left), right: (matchOrder ?? pairs.map((_, i) => i)).map((i) => pairs[i].right) };
  }
  if (q.type === 'truefalse') return { ...base, options: ['True', 'False'] };
  return { ...base, options: q.options };
}

/** Grade one response. Pure; exported for unit tests. */
export function gradeQuestion(q: Q, response: unknown, matchOrder?: number[]): boolean {
  switch (q.type) {
    case 'truefalse':
      return typeof response === 'boolean' && response === q.answer;
    case 'match': {
      const pairs = q.pairs ?? [];
      if (!Array.isArray(response) || response.length !== pairs.length) return false;
      const order = matchOrder ?? pairs.map((_, i) => i);
      // response[i] = index (in the shuffled right list) chosen for left item i
      return response.every((choice, i) => Number.isInteger(choice) && order[choice as number] === i);
    }
    default:
      return Number.isInteger(response) && response === q.answer;
  }
}

async function pickQuestions(userId: Types.ObjectId, kind: QuizKind, opts: { lessonSlug?: string; topic?: string; count: number; difficulty?: number }) {
  if (kind === 'lesson') {
    const qs = await QuizQuestion.find({ lessonSlug: opts.lessonSlug }).lean();
    return shuffle(qs).slice(0, Math.max(opts.count, 5));
  }
  if (kind === 'weak') return pickWeak(userId, opts.count);
  const match: Record<string, unknown> = {};
  if (opts.topic && opts.topic !== 'all') {
    match.topic = opts.topic === 'rules' ? { $in: ['rules-international', 'rules-india', 'competition', 'scoring'] } : opts.topic;
  }
  if (opts.difficulty) match.difficulty = opts.difficulty;
  return QuizQuestion.aggregate([{ $match: match }, { $sample: { size: opts.count } }]);
}

/** Per-question history: questions whose most recent answer was wrong, then weakest topics. */
export async function weakTopics(userId: Types.ObjectId) {
  const rows = await QuizAttempt.aggregate([
    { $match: { userId, status: 'submitted' } },
    { $unwind: '$results' },
    { $group: { _id: '$results.topic', total: { $sum: 1 }, correct: { $sum: { $cond: ['$results.correct', 1, 0] } } } },
    { $project: { topic: '$_id', _id: 0, total: 1, correct: 1, accuracy: { $divide: ['$correct', '$total'] } } },
    { $sort: { accuracy: 1, total: -1 } },
  ]);
  return rows as { topic: string; total: number; correct: number; accuracy: number }[];
}

async function pickWeak(userId: Types.ObjectId, count: number) {
  const last = await QuizAttempt.aggregate([
    { $match: { userId, status: 'submitted' } },
    { $sort: { submittedAt: 1 } },
    { $unwind: '$results' },
    { $group: { _id: '$results.qid', lastCorrect: { $last: '$results.correct' } } },
    { $match: { lastCorrect: false } },
  ]);
  const wrongIds = last.map((r) => r._id as string);
  let qs = shuffle(await QuizQuestion.find({ qid: { $in: wrongIds }, type: { $ne: 'match' } }).lean()).slice(0, count);
  if (qs.length < count) {
    const topics = (await weakTopics(userId)).filter((t) => t.accuracy < 0.85).map((t) => t.topic);
    if (topics.length) {
      const extra = await QuizQuestion.aggregate([
        { $match: { topic: { $in: topics }, qid: { $nin: qs.map((q) => q.qid) } } },
        { $sample: { size: count - qs.length } },
      ]);
      qs = qs.concat(extra);
    }
  }
  return qs;
}

export async function startQuiz(
  userId: Types.ObjectId,
  input: { kind: QuizKind; lessonSlug?: string; topic?: string; count?: number; difficulty?: number; timed?: boolean },
) {
  const kind = input.kind;
  let count = Math.min(Math.max(input.count ?? 10, 5), 30);
  let timeLimitSec: number | undefined;
  if (kind === 'lesson') {
    if (!input.lessonSlug) throw badRequest('lessonSlug required');
    const lesson = await Lesson.findOne({ slug: input.lessonSlug }).lean();
    if (!lesson) throw notFound('Lesson not found');
    if (!(await isLessonUnlocked(userId, lesson.slug))) throw forbidden('Complete the previous lesson first');
    count = 5;
  }
  if (kind === 'mock') {
    count = 20;
    timeLimitSec = 20 * 45;
  } else if (input.timed) {
    timeLimitSec = count * 30;
  }
  const questions = (await pickQuestions(userId, kind, { lessonSlug: input.lessonSlug, topic: input.topic, count, difficulty: input.difficulty })) as Q[];
  if (questions.length === 0) {
    throw badRequest(kind === 'weak' ? 'No weak areas yet — take a few quizzes first.' : 'No questions available for this selection');
  }
  const matchOrders: Record<string, number[]> = {};
  for (const q of questions) if (q.type === 'match') matchOrders[q.qid] = shuffle((q.pairs ?? []).map((_, i) => i));
  const now = new Date();
  const attempt = await QuizAttempt.create({
    userId,
    kind,
    lessonSlug: input.lessonSlug,
    topic: input.topic,
    questionIds: questions.map((q) => q.qid),
    matchOrders,
    startedAt: now,
    timeLimitSec,
    expiresAt: timeLimitSec ? new Date(now.getTime() + timeLimitSec * 1000) : undefined,
  });
  return {
    attemptId: String(attempt._id),
    kind,
    timeLimitSec,
    expiresAt: attempt.expiresAt,
    passPct: kind === 'mock' ? MOCK_PASS_PCT : kind === 'lesson' ? LESSON_PASS_PCT : PASS_PCT,
    questions: questions.map((q) => publicQuestion(q, matchOrders[q.qid])),
  };
}

/**
 * Instant feedback: grade a single question and lock the answer so it can't be changed.
 * Not available in mock examinations (exam conditions).
 */
export async function checkAnswer(userId: Types.ObjectId, attemptId: string, qid: string, answer: unknown) {
  const attempt = await QuizAttempt.findOne({ _id: attemptId, userId }, { kind: 1, status: 1, questionIds: 1, matchOrders: 1, expiresAt: 1 }).lean();
  if (!attempt) throw notFound('Quiz attempt not found');
  if (attempt.status !== 'started') throw conflict('This quiz has already been submitted');
  if (attempt.kind === 'mock') throw badRequest('Feedback is shown at the end of a mock examination');
  if (!attempt.questionIds.includes(qid)) throw badRequest('Question is not part of this quiz');
  if (attempt.expiresAt && Date.now() > attempt.expiresAt.getTime() + 5_000) throw badRequest('Time is up');
  // lock atomically: only the first answer for a question is accepted
  const res = await QuizAttempt.updateOne(
    { _id: attempt._id, status: 'started', [`locked.${qid}`]: { $exists: false } },
    { $set: { [`locked.${qid}`]: answer ?? null } },
  );
  if (res.modifiedCount !== 1) throw conflict('This question has already been answered');
  const q = (await QuizQuestion.findOne({ qid }).lean()) as Q | null;
  if (!q) throw notFound('Question not found');
  const order = ((attempt.matchOrders ?? {}) as Record<string, number[]>)[qid];
  return {
    qid,
    correct: gradeQuestion(q, answer, order),
    correctAnswer: q.type === 'match' ? (q.pairs ?? []).map((_, i) => (order ?? []).indexOf(i)) : q.answer,
    explanation: q.explanation,
    source: q.source,
  };
}

export async function submitQuiz(userId: Types.ObjectId, attemptId: string, answers: Record<string, unknown>) {
  const attempt = await QuizAttempt.findOne({ _id: attemptId, userId });
  if (!attempt) throw notFound('Quiz attempt not found');
  if (attempt.status !== 'started') throw conflict('This quiz has already been submitted');
  const now = Date.now();
  const elapsed = now - attempt.startedAt.getTime();
  if (elapsed < attempt.questionIds.length * minMsPerQuestion()) throw badRequest('Submission too fast to be genuine');
  const expired = attempt.expiresAt && now > attempt.expiresAt.getTime() + 15_000;

  // atomically claim the attempt so it can only ever be graded once
  const claimed = await QuizAttempt.updateOne({ _id: attempt._id, status: 'started' }, { $set: { status: expired ? 'expired' : 'submitted', submittedAt: new Date() } });
  if (claimed.modifiedCount !== 1) throw conflict('This quiz has already been submitted');

  const questions = (await QuizQuestion.find({ qid: { $in: attempt.questionIds } }).lean()) as Q[];
  const byId = new Map(questions.map((q) => [q.qid, q]));
  const orders = (attempt.matchOrders ?? {}) as Record<string, number[]>;
  const review = attempt.questionIds.map((qid) => {
    const q = byId.get(qid)!;
    const locked = (attempt.locked ?? {}) as Record<string, unknown>;
    // answers locked in via instant feedback always count; others only if submitted in time
    const given = qid in locked ? locked[qid] : expired ? undefined : answers?.[qid];
    const correct = q ? gradeQuestion(q, given, orders[qid]) : false;
    return {
      qid,
      topic: q?.topic,
      correct,
      given,
      correctAnswer: q?.type === 'match' ? (q.pairs ?? []).map((_, i) => (orders[qid] ?? []).indexOf(i)) : q?.answer,
      explanation: q?.explanation,
      source: q?.source,
      prompt: q?.prompt,
    };
  });
  const total = review.length;
  const correct = review.filter((r) => r.correct).length;
  const scorePct = Math.round((correct / total) * 100);
  const passPct = attempt.kind === 'mock' ? MOCK_PASS_PCT : attempt.kind === 'lesson' ? LESSON_PASS_PCT : PASS_PCT;
  const passed = !expired && scorePct >= passPct;
  const perfect = passed && correct === total;

  const ctx = await getCtx(userId);
  const grants: { reason: string; amount: number }[] = [];
  const counters: Record<string, number> = { quizQuestions: total };
  const stats: Record<string, number> = { quizzesTaken: 1, questionsAnswered: total, questionsCorrect: correct };
  const extraAch: string[] = [];
  let lessonCompleted = false;
  const add = (reason: string, amount: number) => amount > 0 && grants.push({ reason, amount });

  if (passed) stats.quizzesPassed = 1;
  if (perfect) stats.perfectQuizzes = 1;

  if (attempt.kind === 'lesson' && attempt.lessonSlug) {
    const slug = attempt.lessonSlug;
    const prog = await LessonProgress.findOneAndUpdate(
      { userId, lessonSlug: slug },
      { $inc: { quizAttempts: 1 }, $max: { bestScorePct: scorePct }, $setOnInsert: { status: 'in_progress' } },
      { upsert: true, new: false },
    );
    const wasCompleted = prog?.status === 'completed';
    if (passed && !wasCompleted) {
      // one-time completion: conditional update prevents double completion
      const done = await LessonProgress.updateOne(
        { userId, lessonSlug: slug, status: { $ne: 'completed' } },
        { $set: { status: 'completed', completedAt: new Date(), completedDate: ctx.today } },
      );
      if (done.modifiedCount === 1) {
        lessonCompleted = true;
        counters.lessons = 1;
        stats.lessonsCompleted = 1;
        add('Lesson completed', await grantXp(ctx, { amount: XP.lesson, reason: 'Lesson completed', sourceKey: `lesson:${slug}` }));
        add('Lesson quiz passed', await grantXp(ctx, { amount: XP.quizPass, reason: 'Lesson quiz passed', sourceKey: `lessonquiz:${slug}` }));
      }
    } else if (passed && wasCompleted) {
      counters.revisions = 1;
      await LessonProgress.updateOne({ userId, lessonSlug: slug }, { $set: { lastRevisedDate: ctx.today }, $inc: { revisions: 1 } });
      add('Revision session', await grantXp(ctx, { amount: XP.revision, reason: 'Revision session', sourceKey: `revision:${slug}:${ctx.today}` }));
    }
    if (perfect) add('Perfect quiz bonus', await grantXp(ctx, { amount: XP.perfectBonus, reason: 'Perfect quiz bonus', sourceKey: `perfect:lesson:${slug}` }));
  } else {
    if (attempt.kind === 'weak' && passed) counters.revisions = 1;
    if (passed) add('Quiz passed', await grantSlotted(ctx, `quizpass:${ctx.today}`, DAILY_PASS_XP_SLOTS, { amount: XP.quizPass, reason: 'Quiz passed' }));
    if (perfect) add('Perfect quiz bonus', await grantSlotted(ctx, `perfect:${ctx.today}`, DAILY_PASS_XP_SLOTS, { amount: XP.perfectBonus, reason: 'Perfect quiz bonus' }));
    if (attempt.kind === 'mock' && passed && (attempt.topic === 'rules' || attempt.topic === 'rules-international')) extraAch.push('rule-expert');
  }
  const scoringQs = review.filter((r) => r.topic === 'scoring');
  if ((attempt.topic === 'scoring' || (attempt.kind === 'lesson' && scoringQs.length === total)) && scorePct >= 90 && total >= 5) extraAch.push('scoring-champion');

  const xp = grants.reduce((s, g) => s + g.amount, 0);
  await QuizAttempt.updateOne(
    { _id: attempt._id },
    { $set: { answers, results: review.map((r) => ({ qid: r.qid, correct: r.correct, topic: r.topic })), correct, total, scorePct, passed, xpAwarded: xp, date: ctx.today } },
  );

  let progress: ProgressResult = await applyProgress(ctx, { xp, grants, counters, stats, achievements: extraAch });
  if (lessonCompleted && attempt.lessonSlug) {
    const mod = await maybeCompleteModule(ctx, attempt.lessonSlug);
    if (mod) progress = { ...progress, ...mod, grants: [...progress.grants, ...mod.grants], xpAwarded: progress.xpAwarded + mod.xpAwarded };
  }
  await UserStats.updateOne({ userId }, { $set: { updatedAt: new Date() } });
  return { attemptId, expired: !!expired, correct, total, scorePct, passed, perfect, passPct, lessonCompleted, review, progress };
}
