import { Router } from 'express';
import { Achievement, Notification, User, UserAchievement, UserStats, XpTransaction } from '../models/index.js';
import { ah } from '../lib/errors.js';
import { type AuthedRequest } from '../lib/auth.js';
import { DateTime } from 'luxon';
import { levelFor } from '../lib/levels.js';

export const achievements = Router();
export const leaderboard = Router();
export const notifications = Router();
const uid = (req: unknown) => (req as AuthedRequest).userId;

achievements.get('/', ah(async (req, res) => {
  const [defs, mine, stats] = await Promise.all([
    Achievement.find().sort({ order: 1 }).lean(),
    UserAchievement.find({ userId: uid(req) }).lean(),
    UserStats.findOne({ userId: uid(req) }).lean(),
  ]);
  const got = new Map(mine.map((m) => [m.code, m]));
  const s = (stats ?? {}) as Record<string, number>;
  const progressFor: Record<string, [number, number]> = {
    'first-arrow': [s.lessonsCompleted ?? 0, 1], 'knowledge-seeker': [s.lessonsCompleted ?? 0, 10], 'module-master': [s.modulesCompleted ?? 0, 1],
    'seven-day-flame': [s.longestStreak ?? 0, 7], 'monthly-master': [s.longestStreak ?? 0, 30], 'perfect-aim': [s.perfectQuizzes ?? 0, 1],
    challenger: [s.challengesCompleted ?? 0, 5], 'dedicated-archer': [s.activitiesCompleted ?? 0, 100], logbook: [s.practiceSessions ?? 0, 1],
    'advanced-archer': [s.totalXp ?? 0, 1400], 'elite-knowledge': [s.totalXp ?? 0, 3200],
  };
  res.json({
    achievements: defs.map((d) => {
      const u = got.get(d.code);
      const p = progressFor[d.code];
      return { code: d.code, title: d.title, description: d.description, icon: d.icon, tier: d.tier, unlocked: !!u, unlockedAt: u?.unlockedAt, seen: u?.seen ?? false, progress: p ? { value: Math.min(p[0], p[1]), target: p[1] } : null };
    }),
  });
}));
achievements.post('/seen', ah(async (req, res) => {
  await UserAchievement.updateMany({ userId: uid(req), seen: false }, { $set: { seen: true } });
  res.json({ ok: true });
}));

/** Leaderboards include only users who opted in (settings.showOnLeaderboard). */
leaderboard.get('/', ah(async (req, res) => {
  const scope = req.query.scope === 'all' ? 'all' : req.query.scope === 'streak' ? 'streak' : 'week';
  const visible = await User.find({ 'settings.showOnLeaderboard': { $ne: false } }, { _id: 1, displayName: 1 }).lean();
  const names = new Map(visible.map((u) => [String(u._id), u.displayName]));
  const ids = visible.map((u) => u._id);
  let rows: { userId: string; value: number }[];
  if (scope === 'week') {
    const start = DateTime.utc().startOf('week').toJSDate();
    const agg = await XpTransaction.aggregate([
      { $match: { userId: { $in: ids }, createdAt: { $gte: start } } },
      { $group: { _id: '$userId', value: { $sum: '$amount' } } },
      { $sort: { value: -1 } }, { $limit: 50 },
    ]);
    rows = agg.map((a) => ({ userId: String(a._id), value: a.value }));
  } else {
    const field = scope === 'all' ? 'totalXp' : 'currentStreak';
    const stats = await UserStats.find({ userId: { $in: ids }, [field]: { $gt: 0 } }, { userId: 1, totalXp: 1, currentStreak: 1 }).sort({ [field]: -1 }).limit(50).lean();
    rows = stats.map((s) => ({ userId: String(s.userId), value: (s as Record<string, unknown>)[field] as number }));
  }
  const levels = new Map((await UserStats.find({ userId: { $in: rows.map((r) => r.userId) } }, { userId: 1, totalXp: 1 }).lean()).map((s) => [String(s.userId), levelFor(s.totalXp).level]));
  const me = String(uid(req));
  res.json({
    scope,
    weekStarts: scope === 'week' ? DateTime.utc().startOf('week').toISODate() : undefined,
    rows: rows.map((r, i) => ({ rank: i + 1, displayName: names.get(r.userId) ?? 'Archer', value: r.value, level: levels.get(r.userId) ?? 1, isMe: r.userId === me })),
    meVisible: names.has(me),
  });
}));

notifications.get('/', ah(async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ userId: uid(req) }).sort({ createdAt: -1 }).limit(50).lean(),
    Notification.countDocuments({ userId: uid(req), read: false }),
  ]);
  res.json({ unread, items: items.map((n) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt })) });
}));
notifications.post('/read', ah(async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => typeof x === 'string' && /^[a-f0-9]{24}$/.test(x)) : null;
  await Notification.updateMany({ userId: uid(req), read: false, ...(ids ? { _id: { $in: ids } } : {}) }, { $set: { read: true } });
  res.json({ ok: true });
}));
