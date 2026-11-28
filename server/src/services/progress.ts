import type { Types } from 'mongoose';
import { DailyActivity, StreakHistory, User, UserStats, XpTransaction } from '../models/index.js';
import { isDupKey } from '../lib/errors.js';
import { dateKey, isoWeekKey, safeZone, weekStartKey } from '../lib/dates.js';
import { levelFor, XP } from '../lib/levels.js';
import { applyGoalMet, applyRepair, canRepair, reconcile, STREAK_RULES, type StreakEvent, type StreakState } from '../lib/streak.js';
import { evaluateAchievements } from './achievements.js';
import { notify } from './notifications.js';

export interface Ctx {
  userId: Types.ObjectId;
  tz: string;
  today: string;
  goalXp: number;
}

export async function getCtx(userId: Types.ObjectId, at = new Date()): Promise<Ctx> {
  const u = await User.findById(userId, { timezone: 1, settings: 1 }).lean();
  if (!u) throw new Error('User not found');
  const tz = safeZone(u.timezone);
  return { userId, tz, today: dateKey(tz, at), goalXp: u.settings?.dailyGoalXp ?? 20 };
}

export async function ensureStats(userId: Types.ObjectId) {
  return UserStats.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true });
}

type Counters = Partial<Record<'lessons' | 'quizQuestions' | 'challenges' | 'revisions', number>>;
type StatInc = Partial<Record<
  'lessonsCompleted' | 'modulesCompleted' | 'quizzesTaken' | 'quizzesPassed' | 'perfectQuizzes' | 'questionsAnswered' |
  'questionsCorrect' | 'challengesCompleted' | 'activitiesCompleted' | 'simulatorSessions' | 'practiceSessions', number>>;

export interface XpGrant { amount: number; reason: string; sourceKey: string; meta?: unknown }

export interface ProgressResult {
  xpAwarded: number;
  grants: { reason: string; amount: number }[];
  goalJustMet: boolean;
  streak: { current: number; longest: number; freezes: number; increased: boolean };
  streakEvents: StreakEvent[];
  achievements: { code: string; title: string; description: string; icon: string; tier: string }[];
  levelUp: null | { level: number; title: string };
  today: { xp: number; goalXp: number; goalMet: boolean };
}

/**
 * Insert an XP transaction. The unique (userId, sourceKey) index guarantees the
 * same source (lesson, quiz slot, challenge day…) can never pay out twice, even
 * under concurrent requests. Returns the awarded amount (0 on duplicate).
 */
export async function grantXp(ctx: Ctx, g: XpGrant): Promise<number> {
  if (!Number.isInteger(g.amount) || g.amount <= 0) return 0;
  try {
    await XpTransaction.create({ userId: ctx.userId, amount: g.amount, reason: g.reason, sourceKey: g.sourceKey, date: ctx.today, meta: g.meta });
    return g.amount;
  } catch (e) {
    if (isDupKey(e)) return 0;
    throw e;
  }
}

/** Grant XP into the first free slot `${prefix}:${n}` for n < max (per-day caps). */
export async function grantSlotted(ctx: Ctx, prefix: string, max: number, g: Omit<XpGrant, 'sourceKey'>) {
  const used = await XpTransaction.countDocuments({ userId: ctx.userId, sourceKey: { $regex: `^${escapeRe(prefix)}:` } });
  for (let n = used; n < max; n++) {
    const amt = await grantXp(ctx, { ...g, sourceKey: `${prefix}:${n}` });
    if (amt > 0) return amt;
  }
  return 0;
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toState = (s: Record<string, unknown>): StreakState => ({
  currentStreak: (s.currentStreak as number) ?? 0,
  longestStreak: (s.longestStreak as number) ?? 0,
  lastGoalDate: (s.lastGoalDate as string) ?? null,
  streakFreezes: (s.streakFreezes as number) ?? 0,
  recentFreezeDates: (s.recentFreezeDates as string[]) ?? [],
  recentRepairDates: (s.recentRepairDates as string[]) ?? [],
  broken: (s.broken as StreakState['broken']) ?? null,
});

/**
 * Read-modify-write of the streak state guarded by an optimistic revision
 * counter, so concurrent requests cannot double-count a day.
 */
async function mutateStreak(ctx: Ctx, fn: (s: StreakState) => { state: StreakState; events: StreakEvent[] }, extraInc: Record<string, number> = {}) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const cur = await ensureStats(ctx.userId);
    const before = toState(cur.toObject());
    const { state, events } = fn(before);
    const changed = JSON.stringify(state) !== JSON.stringify(before);
    if (!changed && Object.keys(extraInc).length === 0) {
      if (cur.lastReconciledDate !== ctx.today) await UserStats.updateOne({ _id: cur._id }, { $set: { lastReconciledDate: ctx.today } });
      return { state, events };
    }
    const res = await UserStats.updateOne(
      { _id: cur._id, streakRev: cur.streakRev },
      { $set: { ...state, lastReconciledDate: ctx.today }, $inc: { streakRev: 1, ...extraInc } },
    );
    if (res.modifiedCount === 1) {
      await recordStreakEvents(ctx, events);
      return { state, events };
    }
  }
  throw new Error('Streak update contention — please retry');
}

async function recordStreakEvents(ctx: Ctx, events: StreakEvent[]) {
  for (const ev of events) {
    try {
      await StreakHistory.create({ userId: ctx.userId, date: ev.date, event: ev.type, streakAfter: 'streak' in ev ? ev.streak : undefined, meta: ev });
    } catch (e) {
      if (!isDupKey(e)) throw e;
    }
    if (ev.type === 'freeze_used') {
      await DailyActivity.updateOne(
        { userId: ctx.userId, date: ev.date },
        { $set: { frozen: true }, $setOnInsert: { goalXp: ctx.goalXp } },
        { upsert: true },
      );
    }
  }
  if (events.some((e) => e.type === 'freeze_used')) await evaluateAchievements(ctx.userId, ['streak-saver']);
  const broken = events.find((e) => e.type === 'broken');
  if (broken && broken.type === 'broken' && broken.lost > 1) {
    await notify(ctx.userId, {
      type: 'streak_warning',
      title: `Your ${broken.lost}-day streak ended`,
      body: 'Missed a day? Earn double your daily XP goal today to repair it (once every 30 days).',
      link: '/streak',
      dedupeKey: `broken:${broken.date}`,
    });
  }
}

/** Apply freezes / breaks for missed days. Safe to call on every request; cheap when already reconciled today. */
export async function reconcileStreak(ctx: Ctx) {
  const stats = await ensureStats(ctx.userId);
  if (stats.lastReconciledDate === ctx.today) return toState(stats.toObject());
  const { state } = await mutateStreak(ctx, (s) => reconcile(s, ctx.today));
  return state;
}

const QUALIFYING = (d: { lessons?: number; quizQuestions?: number; challenges?: number; revisions?: number }) =>
  (d.lessons ?? 0) >= 1 || (d.quizQuestions ?? 0) >= 5 || (d.challenges ?? 0) >= 1 || (d.revisions ?? 0) >= 1;

/**
 * The single entry point for learning progress. Grants XP (idempotently),
 * increments daily counters, marks the daily goal, updates the streak and
 * evaluates achievements.
 *
 * A day counts toward the streak when BOTH: daily XP ≥ the user's goal AND at
 * least one qualifying activity was completed (a lesson, ≥5 quiz questions, a
 * daily challenge, or a revision session).
 */
export async function recordProgress(
  ctx: Ctx,
  opts: { grants?: XpGrant[]; counters?: Counters; stats?: StatInc; achievements?: string[] },
): Promise<ProgressResult> {
  const grants: { reason: string; amount: number }[] = [];
  let xp = 0;
  for (const g of opts.grants ?? []) {
    const amt = await grantXp(ctx, g);
    if (amt > 0) { xp += amt; grants.push({ reason: g.reason, amount: amt }); }
  }
  return applyProgress(ctx, { xp, grants, counters: opts.counters, stats: opts.stats, achievements: opts.achievements });
}

/** Like recordProgress, but for XP already granted via grantXp/grantSlotted. */
export async function applyProgress(
  ctx: Ctx,
  opts: { xp: number; grants: { reason: string; amount: number }[]; counters?: Counters; stats?: StatInc; achievements?: string[] },
): Promise<ProgressResult> {
  const { xp, grants } = opts;
  await reconcileStreak(ctx);

  const counters = opts.counters ?? {};
  const hasActivity = Object.values(counters).some((v) => (v ?? 0) > 0);
  const day = await DailyActivity.findOneAndUpdate(
    { userId: ctx.userId, date: ctx.today },
    { $inc: { xp, ...counters }, $setOnInsert: { goalXp: ctx.goalXp } },
    { upsert: true, new: true },
  );

  const statInc: Record<string, number> = { totalXp: xp, ...(opts.stats ?? {}) };
  if (hasActivity) statInc.activitiesCompleted = (statInc.activitiesCompleted ?? 0) + 1;
  const after = await UserStats.findOneAndUpdate({ userId: ctx.userId }, { $inc: statInc }, { new: true, upsert: true });
  const prevLevel = levelFor(after.totalXp - xp);
  const newLevel = levelFor(after.totalXp);

  let goalJustMet = false;
  let events: StreakEvent[] = [];
  let state = toState(after.toObject());
  if (!day.goalMet && day.xp >= day.goalXp && QUALIFYING(day)) {
    // atomic flip: only one request can claim "goal met" for this day
    const flip = await DailyActivity.updateOne({ _id: day._id, goalMet: false }, { $set: { goalMet: true, goalMetAt: new Date() } });
    if (flip.modifiedCount === 1) {
      goalJustMet = true;
      const r = await mutateStreak(ctx, (s) => applyGoalMet(s, ctx.today), { totalLearningDays: 1 });
      state = r.state;
      events = events.concat(r.events);
      await notify(ctx.userId, {
        type: 'streak',
        title: `Daily goal complete — ${state.currentStreak}-day streak!`,
        body: `You earned ${day.xp} XP today. Come back tomorrow to keep the flame alive.`,
        link: '/streak',
        dedupeKey: `goal:${ctx.today}`,
      });
      await maybeWeeklyChallenge(ctx, grants);
    }
  }
  // streak repair: double the goal on the day a 1-day gap was detected
  const fresh = toState((await UserStats.findOne({ userId: ctx.userId }).lean()) as unknown as Record<string, unknown>);
  const dayNow = await DailyActivity.findById(day._id).lean();
  if (fresh.broken && canRepair(fresh, ctx.today) && dayNow && dayNow.xp >= dayNow.goalXp * STREAK_RULES.repairGoalMultiplier && dayNow.goalMet) {
    const r = await mutateStreak(ctx, (s) => applyRepair(s, ctx.today));
    if (r.events.length) {
      state = r.state;
      events = events.concat(r.events);
      await DailyActivity.updateOne({ _id: day._id }, { $set: { repaired: true } });
    }
  } else {
    state = fresh;
  }

  const unlocked = await evaluateAchievements(ctx.userId, opts.achievements ?? []);
  let levelUp = null;
  if (newLevel.level > prevLevel.level) {
    levelUp = { level: newLevel.level, title: newLevel.title };
    await notify(ctx.userId, {
      type: 'level_up', title: `Level ${newLevel.level}: ${newLevel.title}`, body: 'Your archery knowledge is growing. Keep going!', link: '/profile',
      dedupeKey: `level:${newLevel.level}`,
    });
  }
  const finalDay = await DailyActivity.findById(day._id).lean();
  const totalXpGranted = grants.reduce((s, g) => s + g.amount, 0);
  return {
    xpAwarded: totalXpGranted,
    grants,
    goalJustMet,
    streak: {
      current: state.currentStreak,
      longest: state.longestStreak,
      freezes: state.streakFreezes,
      increased: events.some((e) => e.type === 'extended' || e.type === 'started' || e.type === 'repaired'),
    },
    streakEvents: events,
    achievements: unlocked,
    levelUp,
    today: { xp: finalDay?.xp ?? 0, goalXp: finalDay?.goalXp ?? ctx.goalXp, goalMet: !!finalDay?.goalMet },
  };
}

/** Weekly challenge: meet the daily goal on 5 days in one (Mon–Sun) week → 150 XP, once per ISO week. */
export const WEEKLY_TARGET_DAYS = 5;
async function maybeWeeklyChallenge(ctx: Ctx, grants: { reason: string; amount: number }[]) {
  const start = weekStartKey(ctx.today);
  const days = await DailyActivity.countDocuments({ userId: ctx.userId, date: { $gte: start, $lte: ctx.today }, goalMet: true });
  if (days < WEEKLY_TARGET_DAYS) return;
  const amt = await grantXp(ctx, { amount: XP.weeklyChallenge, reason: 'Weekly challenge: 5 goal days', sourceKey: `weekly:${isoWeekKey(ctx.today)}` });
  if (amt) {
    grants.push({ reason: 'Weekly challenge complete', amount: amt });
    await DailyActivity.updateOne({ userId: ctx.userId, date: ctx.today }, { $inc: { xp: amt } });
    await UserStats.updateOne({ userId: ctx.userId }, { $inc: { totalXp: amt } });
  }
}
