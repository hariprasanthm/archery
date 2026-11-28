import type { Types } from 'mongoose';
import { Notification, User } from '../models/index.js';
import { isDupKey } from '../lib/errors.js';
import { sendPush } from './push.js';

type NType =
  | 'daily_reminder' | 'streak_warning' | 'challenge_reminder' | 'achievement'
  | 'rule_update' | 'weekly_report' | 'streak' | 'level_up' | 'system';

/** Which user setting gates each notification type. */
const GATE: Partial<Record<NType, string>> = {
  daily_reminder: 'dailyReminder',
  streak_warning: 'streakWarning',
  challenge_reminder: 'challengeReminder',
  achievement: 'achievements',
  level_up: 'achievements',
  rule_update: 'ruleUpdates',
  weekly_report: 'weeklyReport',
};

/**
 * Creates an in-app notification (respecting the user's preferences) and, if the
 * user opted in, a browser push. `dedupeKey` makes reminders idempotent.
 */
export async function notify(
  userId: Types.ObjectId,
  n: { type: NType; title: string; body?: string; link?: string; dedupeKey?: string },
) {
  const gate = GATE[n.type];
  if (gate) {
    const u = await User.findById(userId, { settings: 1 }).lean();
    const prefs = (u?.settings?.notify ?? {}) as Record<string, boolean | undefined>;
    if (prefs[gate] === false) return null;
  }
  try {
    const doc = await Notification.create({ userId, ...n });
    void sendPush(userId, { title: n.title, body: n.body, link: n.link }).catch(() => {});
    return doc;
  } catch (e) {
    if (isDupKey(e)) return null;
    throw e;
  }
}
