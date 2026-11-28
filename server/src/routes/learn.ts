import { Router } from 'express';
import { z } from 'zod';
import { Lesson, LessonProgress, QuizAttempt, QuizQuestion } from '../models/index.js';
import { ah, notFound } from '../lib/errors.js';
import { type AuthedRequest } from '../lib/auth.js';
import { isLessonUnlocked, roadmapFor } from '../services/learning.js';
import { checkAnswer, startQuiz, submitQuiz, weakTopics } from '../services/quiz.js';
import { GLOSSARY } from '../seed/content/glossary.js';

export const learn = Router();
export const quiz = Router();
const uid = (req: unknown) => (req as AuthedRequest).userId;

learn.get('/roadmap', ah(async (req, res) => { res.json(await roadmapFor(uid(req))); }));

/** Library: browse all lessons by category (reading is always allowed; XP comes only from the roadmap quizzes). */
learn.get('/library', ah(async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const road = await roadmapFor(uid(req));
  const lessons = road.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title, level: m.level })));
  res.json({ lessons: category ? lessons.filter((l) => l.category === category) : lessons });
}));

learn.get('/glossary', (_req, res) => { res.json({ terms: [...GLOSSARY].sort((a, b) => a.term.localeCompare(b.term)) }); });

learn.get('/lessons/:slug', ah(async (req, res) => {
  const lesson = await Lesson.findOne({ slug: req.params.slug }).lean();
  if (!lesson) throw notFound('Lesson not found');
  const [progress, unlocked, qCount] = await Promise.all([
    LessonProgress.findOne({ userId: uid(req), lessonSlug: lesson.slug }).lean(),
    isLessonUnlocked(uid(req), lesson.slug),
    QuizQuestion.countDocuments({ lessonSlug: lesson.slug }),
  ]);
  res.json({
    lesson,
    unlocked,
    questionCount: qCount,
    progress: progress ? { status: progress.status, bestScorePct: progress.bestScorePct, completedAt: progress.completedAt, quizAttempts: progress.quizAttempts, revisions: progress.revisions } : null,
  });
}));

learn.post('/lessons/:slug/start', ah(async (req, res) => {
  const lesson = await Lesson.exists({ slug: req.params.slug });
  if (!lesson) throw notFound('Lesson not found');
  if (await isLessonUnlocked(uid(req), req.params.slug)) {
    await LessonProgress.updateOne({ userId: uid(req), lessonSlug: req.params.slug }, { $setOnInsert: { status: 'in_progress' } }, { upsert: true });
  }
  res.json({ ok: true });
}));

/* ───────── quizzes ───────── */
const startSchema = z.object({
  kind: z.enum(['lesson', 'practice', 'mock', 'weak']),
  lessonSlug: z.string().max(100).optional(),
  topic: z.enum(['all', 'rules', 'general', 'history', 'equipment', 'terminology', 'safety', 'technique', 'scoring', 'rules-international', 'rules-india', 'competition', 'fitness', 'psychology', 'coaching']).optional(),
  count: z.number().int().min(5).max(30).optional(),
  difficulty: z.number().int().min(1).max(3).optional(),
  timed: z.boolean().optional(),
});
quiz.post('/start', ah(async (req, res) => { res.status(201).json(await startQuiz(uid(req), startSchema.parse(req.body))); }));

const submitSchema = z.object({ answers: z.record(z.string().max(80), z.union([z.number().int(), z.boolean(), z.array(z.number().int()).max(12), z.null()])) });
quiz.post('/:id/submit', ah(async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw notFound('Quiz attempt not found');
  const { answers } = submitSchema.parse(req.body);
  res.json(await submitQuiz(uid(req), req.params.id, answers));
}));

const answerValue = z.union([z.number().int(), z.boolean(), z.array(z.number().int()).max(12), z.null()]);
quiz.post('/:id/answer', ah(async (req, res) => {
  if (!/^[a-f0-9]{24}$/.test(req.params.id)) throw notFound('Quiz attempt not found');
  const { qid, answer } = z.object({ qid: z.string().max(80), answer: answerValue }).parse(req.body);
  res.json(await checkAnswer(uid(req), req.params.id, qid, answer));
}));

quiz.get('/history', ah(async (req, res) => {
  const attempts = await QuizAttempt.find({ userId: uid(req), status: { $in: ['submitted', 'expired'] } }, { answers: 0, matchOrders: 0 })
    .sort({ submittedAt: -1 }).limit(50).lean();
  res.json({ attempts: attempts.map((a) => ({ id: String(a._id), kind: a.kind, topic: a.topic, lessonSlug: a.lessonSlug, scorePct: a.scorePct, correct: a.correct, total: a.total, passed: a.passed, xpAwarded: a.xpAwarded, submittedAt: a.submittedAt, status: a.status })) });
}));

quiz.get('/analytics', ah(async (req, res) => {
  const userId = uid(req);
  const [topics, trend] = await Promise.all([
    weakTopics(userId),
    QuizAttempt.find({ userId, status: 'submitted' }, { scorePct: 1, submittedAt: 1, kind: 1 }).sort({ submittedAt: 1 }).limit(100).lean(),
  ]);
  res.json({
    topics: topics.map((t) => ({ ...t, accuracy: Math.round(t.accuracy * 100) })),
    trend: trend.map((t) => ({ at: t.submittedAt, scorePct: t.scorePct, kind: t.kind })),
  });
}));

/** Wrong-answer review: the most recent wrong answers with explanations. */
quiz.get('/mistakes', ah(async (req, res) => {
  const rows = await QuizAttempt.aggregate([
    { $match: { userId: uid(req), status: 'submitted' } },
    { $sort: { submittedAt: -1 } },
    { $limit: 40 },
    { $unwind: '$results' },
    { $match: { 'results.correct': false } },
    { $group: { _id: '$results.qid', lastWrong: { $first: '$submittedAt' }, times: { $sum: 1 } } },
    { $sort: { lastWrong: -1 } },
    { $limit: 30 },
  ]);
  const qs = await QuizQuestion.find({ qid: { $in: rows.map((r) => r._id) } }).lean();
  const byId = new Map(qs.map((q) => [q.qid, q]));
  res.json({
    mistakes: rows.filter((r) => byId.has(r._id)).map((r) => {
      const q = byId.get(r._id)!;
      return {
        qid: q.qid, prompt: q.prompt, topic: q.topic, type: q.type, options: q.type === 'truefalse' ? ['True', 'False'] : q.options, pairs: q.pairs,
        answer: q.answer, explanation: q.explanation, source: q.source, imageKey: q.imageKey, times: r.times, lastWrong: r.lastWrong,
      };
    }),
  });
}));

quiz.get('/topics', ah(async (_req, res) => {
  const rows = await QuizQuestion.aggregate([{ $group: { _id: '$topic', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]);
  res.json({ topics: rows.map((r) => ({ topic: r._id, count: r.count })) });
}));
