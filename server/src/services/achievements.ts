import type { Types } from 'mongoose';
import { Achievement, UserAchievement, UserStats } from '../models/index.js';
import { isDupKey } from '../lib/errors.js';
import { notify } from './notifications.js';

export interface AchievementDef {
  code: string;
  title: string;
  description: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  /** stat-based unlock condition; event-based achievements omit this and are unlocked explicitly */
  check?: (s: StatsLike) => boolean;
}
type StatsLike = Record<string, number>;

export const ACHIEVEMENTS: AchievementDef[] = [
  { code: 'first-arrow', title: 'First Arrow', description: 'Complete your first lesson.', icon: 'arrow', tier: 'bronze', check: (s) => s.lessonsCompleted >= 1 },
  { code: 'safety-first', title: 'Safety First', description: 'Complete every lesson in the safety track.', icon: 'shield', tier: 'bronze' },
  { code: 'knowledge-seeker', title: 'Knowledge Seeker', description: 'Complete 10 lessons.', icon: 'book', tier: 'silver', check: (s) => s.lessonsCompleted >= 10 },
  { code: 'module-master', title: 'Module Master', description: 'Complete a full learning module.', icon: 'layers', tier: 'silver', check: (s) => s.modulesCompleted >= 1 },
  { code: 'seven-day-flame', title: 'Seven-Day Flame', description: 'Maintain a 7-day learning streak.', icon: 'flame', tier: 'silver', check: (s) => s.longestStreak >= 7 },
  { code: 'monthly-master', title: 'Monthly Master', description: 'Maintain a 30-day learning streak.', icon: 'calendar', tier: 'gold', check: (s) => s.longestStreak >= 30 },
  { code: 'rule-expert', title: 'Rule Expert', description: 'Pass the rules mock examination (80%+).', icon: 'scale', tier: 'gold' },
  { code: 'scoring-champion', title: 'Scoring Champion', description: 'Score 90% or more in a scoring quiz.', icon: 'target', tier: 'silver' },
  { code: 'perfect-aim', title: 'Perfect Aim', description: 'Complete a quiz with a perfect score.', icon: 'crosshair', tier: 'bronze', check: (s) => s.perfectQuizzes >= 1 },
  { code: 'challenger', title: 'Challenger', description: 'Complete 5 daily challenges.', icon: 'swords', tier: 'silver', check: (s) => s.challengesCompleted >= 5 },
  { code: 'dedicated-archer', title: 'Dedicated Archer', description: 'Complete 100 learning activities.', icon: 'medal', tier: 'gold', check: (s) => s.activitiesCompleted >= 100 },
  { code: 'logbook', title: 'Logbook Opened', description: 'Record your first real practice session.', icon: 'notebook', tier: 'bronze', check: (s) => s.practiceSessions >= 1 },
  { code: 'virtual-marksman', title: 'Virtual Marksman', description: 'Score 3 or more Xs in one simulator session.', icon: 'sparkles', tier: 'bronze' },
  { code: 'streak-saver', title: 'Streak Saver', description: 'Have a streak freeze protect your streak.', icon: 'snowflake', tier: 'bronze' },
  { code: 'advanced-archer', title: 'Advanced Archer', description: 'Reach level 5.', icon: 'crown', tier: 'gold', check: (s) => s.totalXp >= 1400 },
  { code: 'elite-knowledge', title: 'Elite Knowledge', description: 'Reach level 7.', icon: 'trophy', tier: 'platinum', check: (s) => s.totalXp >= 3200 },
];
const byCode = new Map(ACHIEVEMENTS.map((a) => [a.code, a]));

export async function seedAchievements() {
  await Achievement.bulkWrite(
    ACHIEVEMENTS.map((a, i) => ({
      updateOne: {
        filter: { code: a.code },
        update: { $set: { title: a.title, description: a.description, icon: a.icon, tier: a.tier, order: i } },
        upsert: true,
      },
    })),
  );
}

/** Unlock one achievement. Idempotent through the unique (userId, code) index. */
export async function unlock(userId: Types.ObjectId, code: string) {
  const def = byCode.get(code);
  if (!def) return null;
  try {
    await UserAchievement.create({ userId, code });
  } catch (e) {
    if (isDupKey(e)) return null;
    throw e;
  }
  await notify(userId, {
    type: 'achievement',
    title: `Achievement unlocked: ${def.title}`,
    body: def.description,
    link: '/achievements',
    dedupeKey: `ach:${code}`,
  });
  return { code: def.code, title: def.title, description: def.description, icon: def.icon, tier: def.tier };
}

/** Evaluate stat-based achievements plus any explicitly triggered ones. */
export async function evaluateAchievements(userId: Types.ObjectId, extra: string[] = []) {
  const stats = await UserStats.findOne({ userId }).lean();
  if (!stats) return [];
  const have = new Set((await UserAchievement.find({ userId }, { code: 1 }).lean()).map((a) => a.code));
  const candidates = new Set(extra);
  for (const a of ACHIEVEMENTS) if (a.check && a.check(stats as unknown as StatsLike)) candidates.add(a.code);
  const unlocked = [];
  for (const code of candidates) {
    if (have.has(code)) continue;
    const u = await unlock(userId, code);
    if (u) unlocked.push(u);
  }
  return unlocked;
}
