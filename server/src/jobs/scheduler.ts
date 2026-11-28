import cron from 'node-cron';
import { config } from '../config.js';
import { ChallengeAttempt, DailyActivity, User, UserStats, XpTransaction } from '../models/index.js';
import { addDays, dateKey, isoWeekKey, localHour, localWeekday, safeZone } from '../lib/dates.js';
import { notify } from '../services/notifications.js';
import { reconcileStreak } from '../services/progress.js';
import { runAllSyncs } from '../services/sync.js';

/**
 * Hourly per-user pass (timezone aware):
 *  - reconcile streaks at the start of the user's local day (apply freezes / breaks)
 *  - daily learning reminder at the user's chosen hour if today's goal isn't met
 *  - streak warning at 21:00 local when a live streak is at risk
 *  - daily challenge reminder at 12:00 local
 *  - weekly progress report on Monday 08:00 local
 * Every notification has a dedupe key, so re-running an hour never duplicates.
 */
export async function hourlyUserPass(at = new Date()) {
  const cursor = User.find({}, { timezone: 1, settings: 1 }).lean().cursor();
  let n = 0;
  for await (const u of cursor) {
    n++;
    try {
      const tz = safeZone(u.timezone);
      const today = dateKey(tz, at);
      const hour = localHour(tz, at);
      const ctx = { userId: u._id, tz, today, goalXp: u.settings?.dailyGoalXp ?? 20 };
      const state = await reconcileStreak(ctx);
      const day = await DailyActivity.findOne({ userId: u._id, date: today }).lean();
      const goalMet = !!day?.goalMet;
      const reminderHour = u.settings?.reminderHour ?? 19;

      if (hour === reminderHour && !goalMet) {
        await notify(u._id, {
          type: 'daily_reminder', title: 'Time for today’s archery lesson',
          body: `${day?.xp ?? 0}/${ctx.goalXp} XP so far today. A 5-minute lesson keeps you on target.`, link: '/learn', dedupeKey: `daily:${today}`,
        });
      }
      if (hour === 21 && !goalMet && state.currentStreak > 0) {
        await notify(u._id, {
          type: 'streak_warning', title: `Your ${state.currentStreak}-day streak ends at midnight`,
          body: state.streakFreezes > 0 ? `You have ${state.streakFreezes} streak freeze(s) — but why not keep it alive for real?` : 'Complete one lesson or a daily challenge to keep the flame burning.',
          link: '/', dedupeKey: `streakwarn:${today}`,
        });
      }
      if (hour === 12) {
        const done = await ChallengeAttempt.exists({ userId: u._id, challengeDate: today, passed: true });
        if (!done) await notify(u._id, { type: 'challenge_reminder', title: 'Today’s daily challenge is waiting', body: 'Earn 25 XP before the daily reset.', link: '/challenges', dedupeKey: `challenge:${today}` });
      }
      if (localWeekday(tz, at) === 1 && hour === 8) await weeklyReport(u._id, today);
    } catch (e) {
      console.error('[jobs] user pass failed', String(u._id), (e as Error).message);
    }
  }
  return n;
}

async function weeklyReport(userId: import('mongoose').Types.ObjectId, today: string) {
  const from = addDays(today, -7);
  const to = addDays(today, -1);
  const [xpAgg, days, stats] = await Promise.all([
    XpTransaction.aggregate([{ $match: { userId, date: { $gte: from, $lte: to } } }, { $group: { _id: null, xp: { $sum: '$amount' } } }]),
    DailyActivity.find({ userId, date: { $gte: from, $lte: to } }).lean(),
    UserStats.findOne({ userId }).lean(),
  ]);
  const xp = xpAgg[0]?.xp ?? 0;
  const goalDays = days.filter((d) => d.goalMet).length;
  const lessons = days.reduce((s, d) => s + (d.lessons ?? 0), 0);
  await notify(userId, {
    type: 'weekly_report', title: `Weekly report: ${xp} XP, ${goalDays}/7 goal days`,
    body: `${lessons} lesson(s) completed. Current streak: ${stats?.currentStreak ?? 0} days. Longest: ${stats?.longestStreak ?? 0}.`,
    link: '/progress', dedupeKey: `weekly:${isoWeekKey(from)}`,
  });
}

export function startScheduler() {
  cron.schedule('5 * * * *', () => { hourlyUserPass().catch((e) => console.error('[jobs] hourly pass', e)); });
  if (config.sync.enabled) {
    cron.schedule(config.sync.cron, () => { runAllSyncs().catch((e) => console.error('[jobs] sync', e)); }, { timezone: 'UTC' });
  }
  console.log(`[jobs] scheduler started (sync ${config.sync.enabled ? `"${config.sync.cron}" UTC` : 'disabled'})`);
}
