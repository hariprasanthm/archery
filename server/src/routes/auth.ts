import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { ah, conflict, HttpError } from '../lib/errors.js';
import { isValidTimezone } from '../lib/dates.js';
import { requireAuth, signToken, type AuthedRequest } from '../lib/auth.js';
import { ensureStats } from '../services/progress.js';
import { notify } from '../services/notifications.js';

const r = Router();
/** used so unknown emails take as long as wrong passwords */
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: config.isTest ? 1000 : 30, standardHeaders: 'draft-7', legacyHeaders: false });

const password = z.string().min(8, 'Password must be at least 8 characters').max(128).regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
const registerSchema = z.object({
  email: z.string().email().max(254),
  password,
  displayName: z.string().trim().min(2).max(40),
  timezone: z.string().refine(isValidTimezone, 'Unknown timezone').default('UTC'),
});

const publicUser = (u: { _id: unknown; email: string; displayName: string; role?: string | null; timezone: string; settings?: unknown; createdAt?: Date }) => ({
  id: String(u._id), email: u.email, displayName: u.displayName, role: u.role, timezone: u.timezone, settings: u.settings, createdAt: u.createdAt,
});

r.post('/register', limiter, ah(async (req, res) => {
  const body = registerSchema.parse(req.body);
  const email = body.email.toLowerCase();
  if (await User.exists({ email })) throw conflict('An account with this email already exists');
  const user = await User.create({
    email,
    passwordHash: await bcrypt.hash(body.password, 12),
    displayName: body.displayName,
    timezone: body.timezone,
    role: config.adminEmails.includes(email) ? 'admin' : 'user',
  });
  await ensureStats(user._id);
  await notify(user._id, { type: 'system', title: 'Welcome to ArcheryVerse!', body: 'Start with “Introduction to Archery” on your roadmap. Every lesson takes about 5 minutes.', link: '/learn', dedupeKey: 'welcome' });
  res.status(201).json({ token: signToken(String(user._id), user.tokenVersion ?? 0), user: publicUser(user.toObject()) });
}));

r.post('/login', limiter, ah(async (req, res) => {
  const { email, password: pw } = z.object({ email: z.string().email(), password: z.string().min(1).max(128) }).parse(req.body);
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  // constant-ish time: always run a bcrypt compare
  const ok = await bcrypt.compare(pw, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Incorrect email or password');
  res.json({ token: signToken(String(user._id), user.tokenVersion ?? 0), user: publicUser(user.toObject()) });
}));

r.get('/me', requireAuth, ah(async (req, res) => {
  const user = await User.findById((req as AuthedRequest).userId).lean();
  res.json({ user: publicUser(user!) });
}));

r.post('/change-password', requireAuth, limiter, ah(async (req, res) => {
  const { currentPassword, newPassword } = z.object({ currentPassword: z.string().min(1), newPassword: password }).parse(req.body);
  const user = await User.findById((req as AuthedRequest).userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  res.json({ token: signToken(String(user._id), user.tokenVersion) });
}));

/** Revokes every issued token for this user. */
r.post('/logout-all', requireAuth, ah(async (req, res) => {
  await User.updateOne({ _id: (req as AuthedRequest).userId }, { $inc: { tokenVersion: 1 } });
  res.json({ ok: true });
}));

export default r;
