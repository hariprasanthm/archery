import { Router } from 'express';
import { z } from 'zod';
import {
  Achievement, DailyActivity, PracticeSession, QuizAttempt, RuleUpdate, StreakHistory, User, UserAchievement, UserStats, XpTransaction,
} from '../models/index.js';
import { ah } from '../lib/errors.js';
import { type AuthedRequest } from '../lib/auth.js';
import { addDays, isValidTimezone, monthStartKey, nextLocalMidnight, weekStartKey } from '../lib/dates.js';
import { levelFor, LEVELS, XP } from '../lib/levels.js';
import { STREAK_RULES, canRepair } from '../lib/streak.js';
import { ensureStats, getCtx, reconcileStreak, WEEKLY_TARGET_DAYS } from '../services/progress.js';
import { roadmapFor } from '../services/learning.js';
import { todayChallenge } from '../services/challenges.js';
import { vapidPublicKey } from '../services/push.js';

const r = Router();
const uid = (req: unknown) => (req as AuthedRequest).userId;

async function xpSums(userId: AuthedRequest['userId'], today: string) {
  const agg = await XpTransaction.aggregate([
    { $match: { userId, date: { $gte: addDays(today, -400) } } },
    {
      $group: {
        _id: null,
        week: { $sum: { $cond: [{ $gte: ['$date', weekStartKey(today)] }, '$amount', 0] } },
        month: { $sum: { $cond: [{ $gte: ['$date', monthStartKey(today)] }, '$amount', 0] } },
        today: { $sum: { $cond: [{ $eq: ['$date', today] }, '$amount', 0] } },
      },
    },
  ]);
  return { week: agg[0]?.week ?? 0, month: agg[0]?.month ?? 0, today: agg[0]?.today ?? 0 };
}

async function streakSummary(userId: AuthedRequest['userId']) {
  const ctx = await getCtx(userId);
  const state = await reconcileStreak(ctx);
  const stats = await UserStats.findOne({ userId }).lean();
  const day = await DailyActivity.findOne({ userId, date: ctx.today }).lean();
  const repairable = canRepair(state, ctx.today);
  return {
    ctx,
    streak: {
      current: state.currentStreak,
      longest: state.longestStreak,
      totalLearningDays: stats?.totalLearningDays ?? 0,
      freezes: state.streakFreezes,
      maxFreezes: STREAK_RULES.maxFreezes,
      freezesUsedLast30: state.recentFreezeDates.length,
      todayComplete: !!day?.goalMet,
      atRisk: state.currentStreak > 0 && !day?.goalMet,
      broken: state.broken,
      repair: repairable ? { targetXp: ctx.goalXp * STREAK_RULES.repairGoalMultiplier, restoresTo: (state.broken?.length ?? 0) + 1 } : null,
      rules: STREAK_RULES,
    },
    today: {
      date: ctx.today,
      xp: day?.xp ?? 0,
      goalXp: day?.goalXp ?? ctx.goalXp,
      goalMet: !!day?.goalMet,
      lessons: day?.lessons ?? 0,
      quizQuestions: day?.quizQuestions ?? 0,
      challenges: day?.challenges ?? 0,
      revisions: day?.revisions ?? 0,
      resetsAt: nextLocalMidnight(ctx.tz),
      timezone: ctx.tz,
    },
  };
}

r.get('/dashboard', ah(async (req, res) => {
  const userId = uid(req);
  await ensureStats(userId);
  const { ctx, streak, today } = await streakSummary(userId);
  const [user, stats, sums, road, challenge, week, recentAch, quizzes, practice, updates] = await Promise.all([
    User.findById(userId, { displayName: 1, settings: 1 }).lean(),
    UserStats.findOne({ userId }).lean(),
    xpSums(userId, ctx.today),
    roadmapFor(userId),
    todayChallenge(userId),
    DailyActivity.find({ userId, date: { $gte: addDays(ctx.today, -83), $lte: ctx.today } }, { date: 1, xp: 1, goalMet: 1, frozen: 1 }).lean(),
    UserAchievement.find({ userId }).sort({ unlockedAt: -1 }).limit(4).lean(),
    QuizAttempt.find({ userId, status: { $in: ['submitted', 'expired'] } }, { scorePct: 1, kind: 1, submittedAt: 1, topic: 1, lessonSlug: 1 }).sort({ submittedAt: -1 }).limit(10).lean(),
    PracticeSession.aggregate([
      { $match: { userId } },
      { $group: { _id: null, sessions: { $sum: 1 }, arrows: { $sum: '$arrows' }, avg: { $avg: '$averageScore' }, last: { $max: '$date' } } },
    ]),
    RuleUpdate.find({}).sort({ detectedAt: -1 }).limit(4).lean(),
  ]);
  const achDefs = await Achievement.find({ code: { $in: recentAch.map((a) => a.code) } }).lean();
  const nextLesson = road.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleTitle: m.title }))).find((l) => l.slug === road.nextLesson) ?? null;
  const goalDaysThisWeek = week.filter((d) => d.goalMet && d.date >= weekStartKey(ctx.today)).length;
  res.json({
    displayName: user?.displayName,
    level: levelFor(stats?.totalXp ?? 0),
    xp: { total: stats?.totalXp ?? 0, ...sums },
    streak,
    today,
    weekly: { goalDays: goalDaysThisWeek, target: WEEKLY_TARGET_DAYS, xpReward: XP.weeklyChallenge, claimed: goalDaysThisWeek >= WEEKLY_TARGET_DAYS },
    continueLearning: nextLesson,
    roadmap: { completed: road.completed, total: road.total, modules: road.modules.map((m) => ({ slug: m.slug, title: m.title, level: m.level, completed: m.completed, total: m.total })) },
    challenge: { title: challenge.title, description: challenge.description, difficulty: challenge.difficulty, xpReward: challenge.xpReward, completed: challenge.completed, resetsAt: challenge.resetsAt },
    heatmap: week.map((d) => ({ date: d.date, xp: d.xp, goalMet: d.goalMet, frozen: d.frozen })),
    recentAchievements: recentAch.map((a) => ({ ...achDefs.find((d) => d.code === a.code), unlockedAt: a.unlockedAt })),
    quizPerformance: quizzes.reverse().map((q) => ({ scorePct: q.scorePct ?? 0, kind: q.kind, at: q.submittedAt, label: q.lessonSlug ?? q.topic ?? q.kind })),
    quizAccuracy: stats?.questionsAnswered ? Math.round((stats.questionsCorrect / stats.questionsAnswered) * 100) : null,
    practice: practice[0] ? { sessions: practice[0].sessions, arrows: practice[0].arrows, avgArrow: Math.round(practice[0].avg * 100) / 100, last: practice[0].last } : null,
    updates: updates.map((u) => ({ title: u.title, url: u.url, kind: u.kind, detectedAt: u.detectedAt, dataType: u.dataType, source: u.source })),
  });
}));

r.get('/streak', ah(async (req, res) => {
  const userId = uid(req);
  const { ctx, streak, today } = await streakSummary(userId);
  const days = Math.min(Number(req.query.days ?? 371), 731);
  const from = addDays(ctx.today, -days + 1);
  const [activity, history] = await Promise.all([
    DailyActivity.find({ userId, date: { $gte: from, $lte: ctx.today } }).sort({ date: 1 }).lean(),
    StreakHistory.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
  ]);
  res.json({
    streak, today, from, to: ctx.today,
    days: activity.map((d) => ({ date: d.date, xp: d.xp, goalMet: d.goalMet, frozen: d.frozen, repaired: d.repaired, lessons: d.lessons, quizQuestions: d.quizQuestions, challenges: d.challenges, revisions: d.revisions })),
    history: history.map((h) => ({ date: h.date, event: h.event, streakAfter: h.streakAfter })),
  });
}));

r.get('/xp', ah(async (req, res) => {
  const userId = uid(req);
  const ctx = await getCtx(userId);
  const stats = await UserStats.findOne({ userId }).lean();
  const [sums, recent, daily] = await Promise.all([
    xpSums(userId, ctx.today),
    XpTransaction.find({ userId }).sort({ createdAt: -1 }).limit(30).lean(),
    XpTransaction.aggregate([
      { $match: { userId, date: { $gte: addDays(ctx.today, -29) } } },
      { $group: { _id: '$date', xp: { $sum: '$amount' } } },
      { $sort: { _id: 1 } },
    ]),
  ]);
  res.json({
    level: levelFor(stats?.totalXp ?? 0),
    levels: LEVELS,
    table: XP,
    totals: { total: stats?.totalXp ?? 0, ...sums },
    recent: recent.map((t) => ({ amount: t.amount, reason: t.reason, date: t.date, at: t.createdAt })),
    daily: daily.map((d) => ({ date: d._id, xp: d.xp })),
  });
}));

r.get('/stats', ah(async (req, res) => {
  const stats = await ensureStats(uid(req));
  const o = stats.toObject() as Record<string, unknown>;
  delete o.streakRev;
  res.json({ ...o, level: levelFor(stats.totalXp) });
}));

const settingsSchema = z.object({
  displayName: z.string().trim().min(2).max(40).optional(),
  timezone: z.string().refine(isValidTimezone, 'Unknown timezone').optional(),
  dailyGoalXp: z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(50)]).optional(),
  reminderHour: z.number().int().min(0).max(23).optional(),
  showOnLeaderboard: z.boolean().optional(),
  bowType: z.enum(['recurve', 'compound', 'barebow', 'indian', 'longbow', 'undecided']).optional(),
  notify: z.object({
    dailyReminder: z.boolean(), streakWarning: z.boolean(), challengeReminder: z.boolean(),
    achievements: z.boolean(), ruleUpdates: z.boolean(), weeklyReport: z.boolean(), push: z.boolean(),
  }).partial().optional(),
}).strict();

r.patch('/settings', ah(async (req, res) => {
  const body = settingsSchema.parse(req.body);
  const set: Record<string, unknown> = {};
  if (body.displayName) set.displayName = body.displayName;
  if (body.timezone) set.timezone = body.timezone;
  for (const k of ['dailyGoalXp', 'reminderHour', 'showOnLeaderboard', 'bowType'] as const) if (body[k] !== undefined) set[`settings.${k}`] = body[k];
  for (const [k, v] of Object.entries(body.notify ?? {})) set[`settings.notify.${k}`] = v;
  const user = await User.findByIdAndUpdate(uid(req), { $set: set }, { new: true, runValidators: true }).lean();
  // a changed goal applies to today only if today's goal has not been met yet
  if (body.dailyGoalXp) {
    const ctx = await getCtx(uid(req));
    await DailyActivity.updateOne({ userId: uid(req), date: ctx.today, goalMet: false }, { $set: { goalXp: body.dailyGoalXp } });
  }
  res.json({ user: { id: String(user!._id), email: user!.email, displayName: user!.displayName, role: user!.role, timezone: user!.timezone, settings: user!.settings } });
}));

/* web push subscription management */
r.get('/push/key', (_req, res) => { res.json({ publicKey: vapidPublicKey() }); });
const subSchema = z.object({ endpoint: z.string().url().max(2048), keys: z.object({ p256dh: z.string().max(512), auth: z.string().max(512) }) });
r.post('/push/subscribe', ah(async (req, res) => {
  const sub = subSchema.parse(req.body);
  await User.updateOne({ _id: uid(req) }, { $pull: { pushSubscriptions: { endpoint: sub.endpoint } } });
  await User.updateOne({ _id: uid(req) }, { $push: { pushSubscriptions: { $each: [sub], $slice: -5 } }, $set: { 'settings.notify.push': true } });
  res.json({ ok: true });
}));
r.post('/push/unsubscribe', ah(async (req, res) => {
  const { endpoint } = z.object({ endpoint: z.string().max(2048).optional() }).parse(req.body ?? {});
  await User.updateOne({ _id: uid(req) }, endpoint ? { $pull: { pushSubscriptions: { endpoint } } } : { $set: { pushSubscriptions: [], 'settings.notify.push': false } });
  res.json({ ok: true });
}));

export default r;
