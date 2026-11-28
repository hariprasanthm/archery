import { Router } from 'express';
import { z } from 'zod';
import { PracticeSession, SimulatorSession } from '../models/index.js';
import { ah, badRequest, notFound } from '../lib/errors.js';
import { type AuthedRequest } from '../lib/auth.js';
import { addDays, dateKey, weekStartKey } from '../lib/dates.js';
import { XP } from '../lib/levels.js';
import { FACES, scoreArrow, type FaceId } from '../lib/scoring.js';
import { submitChallenge, todayChallenge } from '../services/challenges.js';
import { applyProgress, getCtx, grantSlotted, grantXp } from '../services/progress.js';

export const challenges = Router();
export const simulator = Router();
export const practice = Router();
const uid = (req: unknown) => (req as AuthedRequest).userId;

/* ───────── daily challenge ───────── */
challenges.get('/today', ah(async (req, res) => { res.json(await todayChallenge(uid(req))); }));
challenges.post('/today/submit', ah(async (req, res) => {
  const { answers } = z.object({ answers: z.record(z.string().max(80), z.union([z.number(), z.boolean(), z.null()])).default({}) }).parse(req.body ?? {});
  res.json(await submitChallenge(uid(req), answers));
}));

/* ───────── scoring simulator (virtual practice only) ───────── */
export const SIM_MODES = {
  beginner: { label: 'Beginner', ends: [1, 12], perEnd: [3, 6], timePerEndSec: null },
  timed: { label: 'Timed', ends: [4, 4], perEnd: [3, 3], timePerEndSec: 40 },
  competition: { label: 'Competition simulation', ends: [6, 6], perEnd: [6, 6], timePerEndSec: 240 },
  accuracy: { label: 'Accuracy challenge', ends: [5, 5], perEnd: [3, 3], timePerEndSec: 60 },
} as const;

simulator.get('/config', (_req, res) => { res.json({ faces: Object.values(FACES), modes: SIM_MODES }); });

const arrowSchema = z.object({ x: z.number().min(-2).max(2), y: z.number().min(-2).max(2) });
const simSchema = z.object({
  mode: z.enum(['beginner', 'timed', 'competition', 'accuracy']),
  face: z.enum(['wa122', 'wa80', 'wa40', 'wa80-6ring', 'wa40-3spot']),
  ends: z.array(z.array(z.union([arrowSchema, z.null()])).min(1).max(6)).min(1).max(12),
  durationSec: z.number().min(0).max(4 * 3600),
});

simulator.post('/sessions', ah(async (req, res) => {
  const body = simSchema.parse(req.body);
  const m = SIM_MODES[body.mode];
  if (body.ends.length < m.ends[0] || body.ends.length > m.ends[1]) throw badRequest(`${m.label} uses ${m.ends.join('–')} ends`);
  if (body.ends.some((e) => e.length < m.perEnd[0] || e.length > m.perEnd[1])) throw badRequest(`${m.label} uses ${m.perEnd.join('–')} arrows per end`);
  // the server recomputes every score from coordinates; client-side scores are never trusted. null = arrow not shot in time (miss)
  const ends = body.ends.map((e) => e.map((a) => (a ? scoreArrow(body.face as FaceId, a.x, a.y) : { x: 9, y: 9, score: 0, label: 'M', isX: false })));
  const endTotals = ends.map((e) => e.reduce((s, a) => s + a.score, 0));
  const arrowCount = ends.reduce((s, e) => s + e.length, 0);
  const total = endTotals.reduce((s, t) => s + t, 0);
  const top = FACES[body.face as FaceId].values[0];
  const ctx = await getCtx(uid(req));
  const session = await SimulatorSession.create({
    userId: uid(req), mode: body.mode, face: body.face,
    ends: ends.map((e) => e.map(({ x, y, score, label }) => ({ x, y, score, label }))),
    endTotals, total, maxPossible: arrowCount * top, arrowCount,
    xCount: ends.flat().filter((a) => a.isX).length, tensCount: ends.flat().filter((a) => a.score === 10).length,
    durationSec: Math.round(body.durationSec), date: ctx.today,
  });
  const prev = await SimulatorSession.findOne({ userId: uid(req), mode: body.mode, face: body.face, _id: { $ne: session._id } }).sort({ createdAt: -1 }).lean();
  const best = await SimulatorSession.findOne({ userId: uid(req), mode: body.mode, face: body.face, _id: { $ne: session._id } }).sort({ total: -1 }).lean();
  const amt = arrowCount >= 9 ? await grantSlotted(ctx, `sim:${ctx.today}`, 3, { amount: XP.simulatorSession, reason: 'Virtual scoring practice' }) : 0;
  const progress = await applyProgress(ctx, {
    xp: amt, grants: amt ? [{ reason: 'Virtual scoring practice', amount: amt }] : [], stats: { simulatorSessions: 1 },
    achievements: session.xCount! >= 3 ? ['virtual-marksman'] : [],
  });
  res.status(201).json({
    session: { id: String(session._id), ends: session.ends, endTotals, total, maxPossible: session.maxPossible, xCount: session.xCount, tensCount: session.tensCount, virtual: true },
    comparison: {
      previous: prev ? { total: prev.total, maxPossible: prev.maxPossible, at: prev.createdAt } : null,
      best: best ? { total: best.total, at: best.createdAt } : null,
      isPersonalBest: !best || total > (best.total ?? 0),
    },
    progress,
  });
}));

simulator.get('/sessions', ah(async (req, res) => {
  const q: Record<string, unknown> = { userId: uid(req) };
  if (typeof req.query.mode === 'string') q.mode = req.query.mode;
  if (typeof req.query.face === 'string') q.face = req.query.face;
  const sessions = await SimulatorSession.find(q, { ends: 0 }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ sessions: sessions.map((s) => ({ ...s, id: String(s._id), pct: s.maxPossible ? Math.round((s.total! / s.maxPossible) * 1000) / 10 : 0 })) });
}));

/* ───────── practice tracker (real, physical shooting) ───────── */
const practiceSchema = z.object({
  date: z.coerce.date().refine((d) => d.getTime() <= Date.now() + 864e5, 'Date cannot be in the future'),
  discipline: z.enum(['target-outdoor', 'target-indoor', 'field', '3d', 'clout', 'flight', 'other']),
  bowType: z.enum(['recurve', 'compound', 'barebow', 'indian', 'longbow', 'other']),
  distanceM: z.number().min(1).max(200),
  targetFace: z.string().max(40).optional(),
  arrows: z.number().int().min(1).max(1000),
  totalScore: z.number().int().min(0),
  maxPerArrow: z.number().int().min(1).max(20).default(10),
  durationMin: z.number().int().min(0).max(1440).optional(),
  notes: z.string().max(2000).optional(),
});

practice.post('/sessions', ah(async (req, res) => {
  const body = practiceSchema.parse(req.body);
  const doc = await PracticeSession.create({ ...body, userId: uid(req) });
  const ctx = await getCtx(uid(req));
  const amt = await grantXp(ctx, { amount: XP.practiceLog, reason: 'Practice session logged', sourceKey: `practice:${ctx.today}` });
  const progress = await applyProgress(ctx, { xp: amt, grants: amt ? [{ reason: 'Practice session logged', amount: amt }] : [], stats: { practiceSessions: 1 } });
  res.status(201).json({ session: doc, progress });
}));

practice.put('/sessions/:id', ah(async (req, res) => {
  const body = practiceSchema.parse(req.body);
  const doc = await PracticeSession.findOne({ _id: req.params.id, userId: uid(req) });
  if (!doc) throw notFound('Session not found');
  doc.set(body);
  await doc.save();
  res.json({ session: doc });
}));

practice.delete('/sessions/:id', ah(async (req, res) => {
  const r = await PracticeSession.deleteOne({ _id: req.params.id, userId: uid(req) });
  if (!r.deletedCount) throw notFound('Session not found');
  res.json({ ok: true });
}));

practice.get('/sessions', ah(async (req, res) => {
  const sessions = await PracticeSession.find({ userId: uid(req) }).sort({ date: -1 }).limit(Math.min(Number(req.query.limit ?? 100), 500)).lean();
  res.json({ sessions });
}));

practice.get('/stats', ah(async (req, res) => {
  const userId = uid(req);
  const ctx = await getCtx(userId);
  const all = await PracticeSession.find({ userId }).sort({ date: 1 }).lean();
  const key = (d: Date) => dateKey(ctx.tz, d);
  const bucket = (fn: (k: string) => string) => {
    const m = new Map<string, { period: string; sessions: number; arrows: number; score: number; minutes: number }>();
    for (const s of all) {
      const p = fn(key(s.date));
      const row = m.get(p) ?? { period: p, sessions: 0, arrows: 0, score: 0, minutes: 0 };
      row.sessions++; row.arrows += s.arrows; row.score += s.totalScore; row.minutes += s.durationMin ?? 0;
      m.set(p, row);
    }
    return [...m.values()].map((r) => ({ ...r, avgArrow: r.arrows ? Math.round((r.score / r.arrows) * 100) / 100 : 0 }));
  };
  const weekly = bucket(weekStartKey).slice(-12);
  const monthly = bucket((k) => k.slice(0, 7)).slice(-12);
  const pbs = new Map<string, (typeof all)[number]>();
  for (const s of all) {
    const k = `${s.bowType}|${s.distanceM}|${s.arrows}`;
    const cur = pbs.get(k);
    if (!cur || s.totalScore > cur.totalScore) pbs.set(k, s);
  }
  const avgs = all.map((s) => s.averageScore ?? 0);
  const mean = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : 0;
  const sd = avgs.length > 1 ? Math.sqrt(avgs.reduce((a, b) => a + (b - mean) ** 2, 0) / (avgs.length - 1)) : 0;
  const last30 = all.filter((s) => key(s.date) >= addDays(ctx.today, -29));
  res.json({
    totals: { sessions: all.length, arrows: all.reduce((s, x) => s + x.arrows, 0), minutes: all.reduce((s, x) => s + (x.durationMin ?? 0), 0), avgArrow: Math.round(mean * 100) / 100 },
    last30: { sessions: last30.length, arrows: last30.reduce((s, x) => s + x.arrows, 0) },
    weekly, monthly,
    personalBests: [...pbs.values()].sort((a, b) => b.totalScore - a.totalScore).map((s) => ({ id: String(s._id), bowType: s.bowType, distanceM: s.distanceM, arrows: s.arrows, totalScore: s.totalScore, averageScore: s.averageScore, date: s.date })),
    consistency: { stdDevAvgArrow: Math.round(sd * 100) / 100, series: all.slice(-40).map((s) => ({ date: key(s.date), avgArrow: s.averageScore, distanceM: s.distanceM, bowType: s.bowType })) },
    note: 'These are your recorded physical shooting sessions. Virtual simulator scores are kept separately.',
  });
}));
