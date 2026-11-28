import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import { connectDb, disconnectDb } from '../db.js';
import { createApp } from '../app.js';
import { seedAll } from '../seed/seed.js';
import { DailyActivity, LessonProgress, QuizQuestion, StreakHistory, User, UserAchievement, UserStats, XpTransaction } from '../models/index.js';
import { recordProgress, reconcileStreak, type Ctx } from '../services/progress.js';
import { addDays } from '../lib/dates.js';
import { LESSONS } from '../seed/content/lessons.js';

let app: Express;
const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

async function register(email: string, timezone = 'Asia/Kolkata') {
  const res = await request(app).post('/api/auth/register').send({ email, password: 'arrow1234', displayName: 'Test Archer', timezone });
  expect(res.status).toBe(201);
  return res.body.token as string;
}

/** Build the correct answer map for a started quiz by reading the bank directly (test-only). */
async function correctAnswers(quiz: { questions: { qid: string; type: string; right?: string[] }[] }) {
  const answers: Record<string, unknown> = {};
  for (const q of quiz.questions) {
    const doc = await QuizQuestion.findOne({ qid: q.qid }).lean();
    if (!doc) continue;
    if (doc.type === 'match') answers[q.qid] = doc.pairs!.map((p) => q.right!.indexOf(p.right!));
    else answers[q.qid] = doc.answer;
  }
  return answers;
}

async function passLesson(token: string, slug: string) {
  const start = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'lesson', lessonSlug: slug });
  expect(start.status).toBe(201);
  const answers = await correctAnswers(start.body);
  return request(app).post(`/api/quiz/${start.body.attemptId}/submit`).set(auth(token)).send({ answers });
}

beforeAll(async () => {
  await connectDb('', { ephemeral: true });
  await seedAll();
  app = createApp();
});
afterAll(async () => { await disconnectDb(); });

describe('seed content', () => {
  it('seeds every lesson with at least 5 valid questions', async () => {
    expect(LESSONS.length).toBeGreaterThanOrEqual(37);
    for (const l of LESSONS) expect(await QuizQuestion.countDocuments({ lessonSlug: l.slug })).toBeGreaterThanOrEqual(5);
  });
  it('is idempotent', async () => {
    const before = await QuizQuestion.countDocuments();
    await seedAll();
    expect(await QuizQuestion.countDocuments()).toBe(before);
  });
});

describe('auth & authorization', () => {
  it('rejects weak passwords, duplicate emails and bad timezones', async () => {
    expect((await request(app).post('/api/auth/register').send({ email: 'w@x.io', password: 'short', displayName: 'Al', timezone: 'UTC' })).status).toBe(400);
    expect((await request(app).post('/api/auth/register').send({ email: 'w@x.io', password: 'arrow1234', displayName: 'Al', timezone: 'Mars/Base' })).status).toBe(400);
    await register('dup@x.io');
    expect((await request(app).post('/api/auth/register').send({ email: 'DUP@x.io', password: 'arrow1234', displayName: 'Al', timezone: 'UTC' })).status).toBe(409);
  });
  it('logs in and protects routes', async () => {
    expect((await request(app).get('/api/me/dashboard')).status).toBe(401);
    const bad = await request(app).post('/api/auth/login').send({ email: 'dup@x.io', password: 'wrong1234' });
    expect(bad.status).toBe(401);
    const ok = await request(app).post('/api/auth/login').send({ email: 'dup@x.io', password: 'arrow1234' });
    expect(ok.status).toBe(200);
    expect((await request(app).get('/api/me/dashboard').set(auth(ok.body.token))).status).toBe(200);
  });
  it('revokes tokens on logout-all', async () => {
    const t = await register('revoke@x.io');
    expect((await request(app).post('/api/auth/logout-all').set(auth(t))).status).toBe(200);
    expect((await request(app).get('/api/me/stats').set(auth(t))).status).toBe(401);
  });
  it('never exposes password hashes', async () => {
    const t = await register('hash@x.io');
    const me = await request(app).get('/api/auth/me').set(auth(t));
    expect(JSON.stringify(me.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });
});

describe('learning, quiz & XP integrity', () => {
  let token: string;
  beforeAll(async () => { token = await register('learner@x.io'); });

  it('locks lessons until the previous one is completed', async () => {
    const road = await request(app).get('/api/learn/roadmap').set(auth(token));
    expect(road.body.modules[0].lessons[0].status).toBe('available');
    expect(road.body.modules[0].lessons[1].status).toBe('locked');
    const res = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'lesson', lessonSlug: LESSONS[1].slug });
    expect(res.status).toBe(403);
  });

  it('never sends answers to the client', async () => {
    const start = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', topic: 'all', count: 10 });
    expect(start.status).toBe(201);
    for (const q of start.body.questions) {
      expect(q).not.toHaveProperty('answer');
      expect(q).not.toHaveProperty('explanation');
      expect(q).not.toHaveProperty('pairs');
    }
  });

  it('awards lesson XP exactly once, server-side, and meets the daily goal', async () => {
    const first = await passLesson(token, LESSONS[0].slug);
    expect(first.status).toBe(200);
    expect(first.body.passed).toBe(true);
    expect(first.body.perfect).toBe(true);
    expect(first.body.lessonCompleted).toBe(true);
    const reasons = first.body.progress.grants.map((g: { reason: string }) => g.reason);
    expect(reasons).toEqual(expect.arrayContaining(['Lesson completed', 'Lesson quiz passed', 'Perfect quiz bonus']));
    expect(first.body.progress.xpAwarded).toBe(20 + 15 + 20);
    expect(first.body.progress.goalJustMet).toBe(true);
    expect(first.body.progress.streak.current).toBe(1);
    expect(first.body.progress.achievements.map((a: { code: string }) => a.code)).toEqual(expect.arrayContaining(['first-arrow', 'perfect-aim']));

    // repeating the same lesson: revision XP only (5), no second lesson payout
    const again = await passLesson(token, LESSONS[0].slug);
    expect(again.body.lessonCompleted).toBe(false);
    expect(again.body.progress.grants).toEqual([{ reason: 'Revision session', amount: 5 }]);
    const third = await passLesson(token, LESSONS[0].slug);
    expect(third.body.progress.xpAwarded).toBe(0); // revision XP capped once per lesson per day

    const user = await User.findOne({ email: 'learner@x.io' });
    const stats = await UserStats.findOne({ userId: user!._id });
    expect(stats!.totalXp).toBe(60);
    expect(stats!.lessonsCompleted).toBe(1);
    expect(await UserAchievement.countDocuments({ userId: user!._id, code: 'first-arrow' })).toBe(1);
    const tx = await XpTransaction.aggregate([{ $match: { userId: user!._id } }, { $group: { _id: null, s: { $sum: '$amount' } } }]);
    expect(tx[0].s).toBe(stats!.totalXp); // ledger and balance agree
  });

  it('rejects resubmission and ignores client-supplied XP', async () => {
    const start = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', count: 5 });
    const answers = await correctAnswers(start.body);
    const ok = await request(app).post(`/api/quiz/${start.body.attemptId}/submit`).set(auth(token)).send({ answers, xp: 99999 });
    expect(ok.status).toBe(200);
    const dup = await request(app).post(`/api/quiz/${start.body.attemptId}/submit`).set(auth(token)).send({ answers });
    expect(dup.status).toBe(409);
    expect(ok.body.progress.xpAwarded).toBeLessThanOrEqual(35);
  });

  it('handles concurrent duplicate submissions safely', async () => {
    const start = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', count: 5 });
    const answers = await correctAnswers(start.body);
    const results = await Promise.all([1, 2, 3].map(() => request(app).post(`/api/quiz/${start.body.attemptId}/submit`).set(auth(token)).send({ answers })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  });

  it('caps daily practice-quiz XP', async () => {
    for (let i = 0; i < 3; i++) {
      const s = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', count: 5 });
      await request(app).post(`/api/quiz/${s.body.attemptId}/submit`).set(auth(token)).send({ answers: await correctAnswers(s.body) });
    }
    const user = await User.findOne({ email: 'learner@x.io' });
    const passXp = await XpTransaction.countDocuments({ userId: user!._id, sourceKey: /^quizpass:/ });
    expect(passXp).toBe(3);
  });

  it('gives instant feedback, locks answers and refuses it in mock exams', async () => {
    const s = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', count: 5 });
    const answers = await correctAnswers(s.body);
    const q0 = s.body.questions[0].qid;
    const fb = await request(app).post(`/api/quiz/${s.body.attemptId}/answer`).set(auth(token)).send({ qid: q0, answer: answers[q0] });
    expect(fb.status).toBe(200);
    expect(fb.body.correct).toBe(true);
    expect(fb.body.explanation).toBeTruthy();
    const change = await request(app).post(`/api/quiz/${s.body.attemptId}/answer`).set(auth(token)).send({ qid: q0, answer: null });
    expect(change.status).toBe(409);
    // the locked answer counts even if the final payload omits it
    const sub = await request(app).post(`/api/quiz/${s.body.attemptId}/submit`).set(auth(token)).send({ answers: { ...answers, [q0]: null } });
    expect(sub.body.review.find((r: { qid: string }) => r.qid === q0).correct).toBe(true);
    const mock = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'mock', topic: 'rules' });
    expect(mock.body.questions).toHaveLength(20);
    expect(mock.body.timeLimitSec).toBe(900);
    const nope = await request(app).post(`/api/quiz/${mock.body.attemptId}/answer`).set(auth(token)).send({ qid: mock.body.questions[0].qid, answer: 0 });
    expect(nope.status).toBe(400);
  });

  it('rejects implausibly fast submissions', async () => {
    process.env.QUIZ_MIN_MS_PER_QUESTION = '60000';
    const s = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', count: 5 });
    const r = await request(app).post(`/api/quiz/${s.body.attemptId}/submit`).set(auth(token)).send({ answers: {} });
    process.env.QUIZ_MIN_MS_PER_QUESTION = '0';
    expect(r.status).toBe(400);
  });

  it('cannot submit another user’s quiz', async () => {
    const other = await register('other@x.io');
    const s = await request(app).post('/api/quiz/start').set(auth(token)).send({ kind: 'practice', count: 5 });
    expect((await request(app).post(`/api/quiz/${s.body.attemptId}/submit`).set(auth(other)).send({ answers: {} })).status).toBe(404);
  });

  it('awards the module bonus once when a module is finished', async () => {
    const t = await register('module@x.io');
    const beginner = LESSONS.filter((l) => l.moduleSlug === 'beginner');
    let last;
    for (const l of beginner) last = await passLesson(t, l.slug);
    expect(last!.body.progress.grants.map((g: { reason: string }) => g.reason)).toContain('Module completed');
    const codes = last!.body.progress.achievements.map((a: { code: string }) => a.code);
    expect(codes).toEqual(expect.arrayContaining(['module-master', 'safety-first']));
    const u = await User.findOne({ email: 'module@x.io' });
    expect(await XpTransaction.countDocuments({ userId: u!._id, sourceKey: 'module:beginner' })).toBe(1);
    expect((await UserStats.findOne({ userId: u!._id }))!.modulesCompleted).toBe(1);
    const road = await request(app).get('/api/learn/roadmap').set(auth(t));
    expect(road.body.modules[1].lessons[0].status).toBe('available');
    const dev = road.body.modules.find((m: { slug: string }) => m.slug === 'development');
    expect(dev.lessons[0].status).toBe('available'); // Module 5 opens after Beginner
    expect(dev.lessons[1].status).toBe('locked');
    expect(road.body.modules[2].lessons[0].status).toBe('locked'); // Advanced still needs Intermediate
  });

  it('keeps Module 5 locked before Beginner is complete', async () => {
    const t = await register('dev-locked@x.io');
    const res = await request(app).post('/api/quiz/start').set(auth(t)).send({ kind: 'lesson', lessonSlug: 'fitness-and-conditioning' });
    expect(res.status).toBe(403);
  });
});

describe('streaks over multiple days (server-side dates)', () => {
  it('extends, freezes and breaks correctly from verified activity', async () => {
    const t = await register('streak@x.io', 'UTC');
    void t;
    const u = await User.findOne({ email: 'streak@x.io' });
    const base = '2026-01-01';
    const ctxFor = (d: string): Ctx => ({ userId: u!._id, tz: 'UTC', today: d, goalXp: 20 });
    // 7 consecutive days of a lesson-worth of XP + activity
    for (let i = 0; i < 7; i++) {
      const r = await recordProgress(ctxFor(addDays(base, i)), { grants: [{ amount: 20, reason: 'test', sourceKey: `t:${i}` }], counters: { lessons: 1 } });
      expect(r.goalJustMet).toBe(true);
    }
    let stats = await UserStats.findOne({ userId: u!._id });
    expect(stats!.currentStreak).toBe(7);
    expect(stats!.streakFreezes).toBe(1);
    // XP alone without a qualifying activity does not count
    const noAct = await recordProgress(ctxFor(addDays(base, 7)), { grants: [{ amount: 50, reason: 'sim', sourceKey: 'sim:x' }] });
    expect(noAct.goalJustMet).toBe(false);
    // day 8 (index 7) missed for streak purposes → day 9 reconcile uses the freeze
    await reconcileStreak(ctxFor(addDays(base, 8)));
    stats = await UserStats.findOne({ userId: u!._id });
    expect(stats!.currentStreak).toBe(7);
    expect(stats!.streakFreezes).toBe(0);
    expect(await StreakHistory.countDocuments({ userId: u!._id, event: 'freeze_used' })).toBe(1);
    expect((await DailyActivity.findOne({ userId: u!._id, date: addDays(base, 7) }))!.frozen).toBe(true);
    await recordProgress(ctxFor(addDays(base, 8)), { grants: [{ amount: 20, reason: 'test', sourceKey: 't:8' }], counters: { lessons: 1 } });
    stats = await UserStats.findOne({ userId: u!._id });
    expect(stats!.currentStreak).toBe(8);
    // now miss two days → broken
    await reconcileStreak(ctxFor(addDays(base, 11)));
    stats = await UserStats.findOne({ userId: u!._id });
    expect(stats!.currentStreak).toBe(0);
    expect(stats!.longestStreak).toBe(8);
    expect(stats!.totalLearningDays).toBe(8);
  });

  it('repairs a single missed day with double XP', async () => {
    await register('repair@x.io', 'UTC');
    const u = await User.findOne({ email: 'repair@x.io' });
    const c = (d: string): Ctx => ({ userId: u!._id, tz: 'UTC', today: d, goalXp: 20 });
    for (const [i, d] of ['2026-03-01', '2026-03-02', '2026-03-03'].entries()) {
      await recordProgress(c(d), { grants: [{ amount: 20, reason: 't', sourceKey: `r:${i}` }], counters: { lessons: 1 } });
    }
    // 03-04 missed; on 03-05 earn 40 XP (2× goal)
    await recordProgress(c('2026-03-05'), { grants: [{ amount: 20, reason: 't', sourceKey: 'r:a' }], counters: { lessons: 1 } });
    let s = await UserStats.findOne({ userId: u!._id });
    expect(s!.currentStreak).toBe(1);
    const r = await recordProgress(c('2026-03-05'), { grants: [{ amount: 20, reason: 't', sourceKey: 'r:b' }], counters: { lessons: 1 } });
    expect(r.streakEvents.some((e) => e.type === 'repaired')).toBe(true);
    s = await UserStats.findOne({ userId: u!._id });
    expect(s!.currentStreak).toBe(4);
  });

  it('counts concurrent goal completions only once', async () => {
    await register('race@x.io', 'UTC');
    const u = await User.findOne({ email: 'race@x.io' });
    const c: Ctx = { userId: u!._id, tz: 'UTC', today: '2026-06-01', goalXp: 20 };
    await Promise.all([0, 1, 2, 3].map((i) => recordProgress(c, { grants: [{ amount: 20, reason: 't', sourceKey: `race:${i}` }], counters: { lessons: 1 } })));
    const s = await UserStats.findOne({ userId: u!._id });
    expect(s!.currentStreak).toBe(1);
    expect(s!.totalLearningDays).toBe(1);
    expect(s!.totalXp).toBe(80);
  });
});

describe('daily challenge, simulator, practice', () => {
  let token: string;
  beforeAll(async () => { token = await register('activity@x.io'); });

  it('serves one challenge per day without answers and validates on the server', async () => {
    const a = await request(app).get('/api/challenges/today').set(auth(token));
    const b = await request(app).get('/api/challenges/today').set(auth(token));
    expect(a.status).toBe(200);
    expect(a.body.title).toBe(b.body.title);
    expect(JSON.stringify(a.body)).not.toMatch(/"answer"/);
    const wrong = await request(app).post('/api/challenges/today/submit').set(auth(token)).send({ answers: {} });
    if (a.body.kind !== 'lesson') {
      expect(wrong.status).toBe(200);
      expect(wrong.body.passed).toBe(false);
      expect(wrong.body.attemptsLeft).toBe(2);
    }
  });

  it('recomputes simulator scores on the server and labels them virtual', async () => {
    const res = await request(app).post('/api/simulator/sessions').set(auth(token)).send({
      mode: 'beginner', face: 'wa122', durationSec: 60,
      ends: [[{ x: 0, y: 0 }, { x: 0.15, y: 0 }, { x: 0.5, y: 0.5 }], [{ x: 2, y: 2 }, null, { x: 0.05, y: 0.02 }]],
    });
    expect(res.status).toBe(201);
    expect(res.body.session.virtual).toBe(true);
    expect(res.body.session.endTotals).toEqual([10 + 9 + 4, 0 + 0 + 10]) // (0.5,0.5) is r≈0.707 − shaft → 4 ring;
    const bad = await request(app).post('/api/simulator/sessions').set(auth(token)).send({ mode: 'competition', face: 'wa122', durationSec: 5, ends: [[{ x: 0, y: 0 }]] });
    expect(bad.status).toBe(400);
  });

  it('validates practice sessions and keeps them per-user', async () => {
    const impossible = await request(app).post('/api/practice/sessions').set(auth(token)).send({ date: new Date().toISOString(), discipline: 'target-outdoor', bowType: 'recurve', distanceM: 70, arrows: 36, totalScore: 400 });
    expect(impossible.status).toBe(400);
    const ok = await request(app).post('/api/practice/sessions').set(auth(token)).send({ date: new Date().toISOString(), discipline: 'target-outdoor', bowType: 'recurve', distanceM: 70, arrows: 36, totalScore: 288, durationMin: 90, notes: 'Windy' });
    expect(ok.status).toBe(201);
    expect(ok.body.session.averageScore).toBe(8);
    const stats = await request(app).get('/api/practice/stats').set(auth(token));
    expect(stats.body.totals.sessions).toBe(1);
    const intruder = await register('intruder@x.io');
    expect((await request(app).delete(`/api/practice/sessions/${ok.body.session._id}`).set(auth(intruder))).status).toBe(404);
    expect((await request(app).get('/api/practice/sessions').set(auth(intruder))).body.sessions).toHaveLength(0);
  });
});

describe('dashboard, leaderboard, notifications, rules, mentor', () => {
  let token: string;
  beforeAll(async () => { token = await register('dash@x.io'); await passLesson(token, LESSONS[0].slug); });

  it('returns a complete dashboard', async () => {
    const d = await request(app).get('/api/me/dashboard').set(auth(token));
    expect(d.status).toBe(200);
    expect(d.body.level.level).toBe(1);
    expect(d.body.streak.current).toBe(1);
    expect(d.body.today.goalMet).toBe(true);
    expect(d.body.continueLearning.slug).toBe(LESSONS[1].slug);
    expect(d.body.heatmap.length).toBeGreaterThan(0);
  });
  it('lists leaderboard rows and honours opt-out', async () => {
    const lb = await request(app).get('/api/leaderboard?scope=week').set(auth(token));
    expect(lb.body.rows.some((r: { isMe: boolean }) => r.isMe)).toBe(true);
    await request(app).patch('/api/me/settings').set(auth(token)).send({ showOnLeaderboard: false });
    const lb2 = await request(app).get('/api/leaderboard?scope=week').set(auth(token));
    expect(lb2.body.rows.some((r: { isMe: boolean }) => r.isMe)).toBe(false);
  });
  it('creates achievement and goal notifications, deduplicated', async () => {
    const n = await request(app).get('/api/notifications').set(auth(token));
    const types = n.body.items.map((i: { type: string }) => i.type);
    expect(types).toEqual(expect.arrayContaining(['achievement', 'streak', 'system']));
    expect(types.filter((t: string) => t === 'streak')).toHaveLength(1);
    await request(app).post('/api/notifications/read').set(auth(token)).send({});
    expect((await request(app).get('/api/notifications').set(auth(token))).body.unread).toBe(0);
  });
  it('rejects unknown settings fields', async () => {
    expect((await request(app).patch('/api/me/settings').set(auth(token)).send({ role: 'admin' })).status).toBe(400);
    expect((await request(app).patch('/api/me/settings').set(auth(token)).send({ dailyGoalXp: 999 })).status).toBe(400);
  });
  it('serves rules with sources and restricts sync to admins', async () => {
    const r = await request(app).get('/api/rules?q=line').set(auth(token));
    expect(r.body.rules[0]).toMatchObject({ dataType: 'educational', sourceUrl: expect.stringContaining('worldarchery') });
    expect((await request(app).post('/api/rules/sync/run').set(auth(token))).status).toBe(403);
  });
  it('mentor answers from the verified library with citations (offline mode)', async () => {
    const r = await request(app).post('/api/mentor/chat').set(auth(token)).send({ message: 'What happens if my arrow touches the line?' });
    expect(r.status).toBe(200);
    expect(r.body.mode).toBe('local');
    expect(r.body.citations.length).toBeGreaterThan(0);
    expect(r.body.citations.some((c: { title: string }) => /line/i.test(c.title))).toBe(true);
    const q = await request(app).post('/api/mentor/chat').set(auth(token)).send({ message: 'quiz me on safety' });
    expect(q.body.quiz.questions.length).toBe(5);
    const a = await request(app).get('/api/mentor/analysis').set(auth(token));
    expect(a.body.recommendations.length).toBeGreaterThan(0);
  });
  it('lesson progress is user-scoped', async () => {
    const u = await User.findOne({ email: 'dash@x.io' });
    expect(await LessonProgress.countDocuments({ userId: u!._id, status: 'completed' })).toBe(1);
  });
});
