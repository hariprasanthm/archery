import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { ArcheryRule, Competition, Rulebook, RuleUpdate, SyncStatus } from '../models/index.js';
import { ah } from '../lib/errors.js';
import { requireAdmin, type AuthedRequest } from '../lib/auth.js';
import { dateKey } from '../lib/dates.js';
import { config } from '../config.js';
import { runAllSyncs } from '../services/sync.js';
import { analyse, chat, mentorMode } from '../services/mentor.js';
import { startQuiz } from '../services/quiz.js';
import { search } from '../services/retrieval.js';

export const rules = Router();
export const mentor = Router();
const uid = (req: unknown) => (req as AuthedRequest).userId;
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

rules.get('/', ah(async (req, res) => {
  const q: Record<string, unknown> = {};
  if (typeof req.query.organisation === 'string') q.organisation = req.query.organisation;
  if (typeof req.query.topic === 'string') q.topic = req.query.topic;
  if (typeof req.query.q === 'string' && req.query.q.trim()) {
    const re = new RegExp(escapeRe(req.query.q.trim().slice(0, 80)), 'i');
    q.$or = [{ title: re }, { summary: re }, { details: re }, { tags: re }];
  }
  const list = await ArcheryRule.find(q).sort({ organisation: 1, topic: 1, code: 1 }).lean();
  res.json({ rules: list });
}));

rules.get('/rulebooks', ah(async (_req, res) => { res.json({ rulebooks: await Rulebook.find().sort({ organisation: 1, code: 1 }).lean() }); }));
rules.get('/updates', ah(async (req, res) => {
  const kind = typeof req.query.kind === 'string' ? { kind: req.query.kind } : {};
  res.json({ updates: await RuleUpdate.find(kind).sort({ detectedAt: -1 }).limit(60).lean() });
}));

rules.get('/competitions', ah(async (req, res) => {
  const today = dateKey('UTC');
  const q: Record<string, unknown> = {};
  const from = typeof req.query.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : today;
  const to = typeof req.query.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.to) ? req.query.to : undefined;
  q.endDate = { $gte: from };
  if (to) q.startDate = { $lte: to };
  if (typeof req.query.country === 'string' && /^[A-Z]{3}$/.test(req.query.country)) q.country = req.query.country;
  if (req.query.major === '1') q.levelCode = { $in: ['1', '2', '3', '4', '5', '6', '7'] };
  if (typeof req.query.q === 'string' && req.query.q.trim()) q.name = new RegExp(escapeRe(req.query.q.trim().slice(0, 80)), 'i');
  const limit = Math.min(Number(req.query.limit ?? 100), 300);
  const [list, total] = await Promise.all([Competition.find(q).sort({ startDate: 1 }).limit(limit).lean(), Competition.countDocuments(q)]);
  res.json({ competitions: list, total, status: await SyncStatus.findOne({ source: 'waCompetitions' }).lean() });
}));

rules.get('/sync/status', ah(async (_req, res) => {
  res.json({ enabled: config.sync.enabled, schedule: `${config.sync.cron} (UTC)`, sources: await SyncStatus.find().sort({ source: 1 }).lean() });
}));
rules.post('/sync/run', requireAdmin, ah(async (_req, res) => { res.json(await runAllSyncs()); }));

/* ───────── AI mentor ───────── */
const mentorLimiter = rateLimit({ windowMs: 60 * 60_000, limit: config.isTest ? 1000 : 60, keyGenerator: (req) => String((req as AuthedRequest).userId), standardHeaders: 'draft-7', legacyHeaders: false });

const TOPIC_WORDS: [RegExp, string][] = [
  [/fitness|warm.?up|injur|nutrition|first aid|strength/, 'fitness'], [/anxiety|nerv|mental|focus|confiden|psycholog|goal/, 'psychology'], [/coach|doping|ethic|fair play|wada|nada/, 'coaching'],
  [/safety|whistle|range/, 'safety'], [/equip|bow|arrow|sight|riser|limb|stabili|clicker/, 'equipment'], [/score|scoring|line cutter|x ring|set point/, 'scoring'],
  [/india|aai|khelo|national/, 'rules-india'], [/rule|regulation|judge|appeal|olympic|competition|match/, 'rules-international'],
  [/stance|grip|anchor|release|draw|aim|follow|form|technique/, 'technique'], [/term|word|vocab|glossary/, 'terminology'], [/history|origin/, 'history'],
];

mentor.get('/status', (_req, res) => { res.json({ mode: mentorMode(), model: mentorMode() === 'anthropic' ? config.ai.model : null }); });

mentor.post('/chat', mentorLimiter, ah(async (req, res) => {
  const body = z.object({
    message: z.string().trim().min(1).max(2000),
    history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(8000) })).max(20).default([]),
  }).parse(req.body);
  const m = body.message.toLowerCase();
  // "quiz me on …" → generate a quiz from the verified question bank
  if (/\b(quiz|test|examine) me\b|\bgive me (a )?quiz\b/.test(m)) {
    const topic = TOPIC_WORDS.find(([re]) => re.test(m))?.[1] ?? 'all';
    const quiz = await startQuiz(uid(req), { kind: 'practice', topic: topic as never, count: 5 });
    return res.json({ mode: mentorMode(), reply: `Here’s a 5-question quiz on **${topic === 'all' ? 'mixed topics' : topic}** from the verified question bank. Good luck!`, citations: [], quiz });
  }
  res.json(await chat(uid(req), body.message, body.history));
}));

mentor.get('/analysis', ah(async (req, res) => { res.json(await analyse(uid(req))); }));
mentor.get('/search', ah(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 200) : '';
  res.json({ results: q ? await search(q, 8) : [] });
}));
