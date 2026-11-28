import { describe, expect, it } from 'vitest';
import { applyGoalMet, applyRepair, canRepair, emptyStreak, reconcile, STREAK_RULES } from '../lib/streak.js';
import { addDays, dateKey, diffDays, isoWeekKey } from '../lib/dates.js';
import { scoreArrow, setPoints } from '../lib/scoring.js';
import { levelFor } from '../lib/levels.js';
import { gradeQuestion, publicQuestion } from '../services/quiz.js';
import { buildScoringTask, seeded } from '../services/challenges.js';
import { decodeEntities, filterCompetitionWindow, pageFingerprint, parseWaNews } from '../services/sync.js';
import { tokenize } from '../services/retrieval.js';
import { computeUnlocks } from '../services/learning.js';

const run = (days: string[]) => days.reduce((s, d) => applyGoalMet(s, d).state, emptyStreak());

describe('dates (timezone aware)', () => {
  it('computes local date keys per timezone', () => {
    const at = new Date('2026-03-01T20:30:00Z');
    expect(dateKey('UTC', at)).toBe('2026-03-01');
    expect(dateKey('Asia/Kolkata', at)).toBe('2026-03-02'); // UTC+5:30 → 02:00 next day
    expect(dateKey('America/Los_Angeles', at)).toBe('2026-03-01');
    expect(dateKey('Not/AZone', at)).toBe('2026-03-01'); // invalid → UTC
  });
  it('day arithmetic is DST-safe', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(diffDays('2026-12-31', '2027-01-02')).toBe(2);
    expect(isoWeekKey('2027-01-01')).toBe('2026-W53');
  });
});

describe('streak rules', () => {
  it('starts and extends on consecutive days', () => {
    const s = run(['2026-01-01', '2026-01-02', '2026-01-03']);
    expect(s.currentStreak).toBe(3);
    expect(s.longestStreak).toBe(3);
  });
  it('is idempotent within a day', () => {
    const s1 = run(['2026-01-01']);
    const { state, events } = applyGoalMet(s1, '2026-01-01');
    expect(state.currentStreak).toBe(1);
    expect(events).toHaveLength(0);
  });
  it('breaks after a missed day with no freezes', () => {
    const s = run(['2026-01-01', '2026-01-02']);
    const r = reconcile(s, '2026-01-04');
    expect(r.state.currentStreak).toBe(0);
    expect(r.events[0]).toMatchObject({ type: 'broken', lost: 2 });
    expect(r.state.longestStreak).toBe(2);
    expect(applyGoalMet(r.state, '2026-01-04').state.currentStreak).toBe(1);
  });
  it('earns a freeze every 7 days, capped', () => {
    const days = Array.from({ length: 21 }, (_, i) => addDays('2026-01-01', i));
    const s = run(days);
    expect(s.currentStreak).toBe(21);
    expect(s.streakFreezes).toBe(STREAK_RULES.maxFreezes);
  });
  it('uses freezes to cover missed days', () => {
    const days = Array.from({ length: 7 }, (_, i) => addDays('2026-01-01', i)); // → 1 freeze
    const s = run(days);
    expect(s.streakFreezes).toBe(1);
    const r = reconcile(s, '2026-01-09'); // missed 01-08
    expect(r.events).toEqual([{ type: 'freeze_used', date: '2026-01-08' }]);
    expect(r.state.streakFreezes).toBe(0);
    expect(r.state.currentStreak).toBe(7);
    expect(applyGoalMet(r.state, '2026-01-09').state.currentStreak).toBe(8);
  });
  it('breaks if the gap is larger than the freezes held (all or nothing)', () => {
    const days = Array.from({ length: 7 }, (_, i) => addDays('2026-01-01', i));
    const r = reconcile(run(days), '2026-01-10'); // missed 2 days, only 1 freeze
    expect(r.state.currentStreak).toBe(0);
    expect(r.state.streakFreezes).toBe(1);
  });
  it('respects the 30-day freeze usage limit', () => {
    const s = { ...emptyStreak(), currentStreak: 40, longestStreak: 40, lastGoalDate: '2026-02-01', streakFreezes: 2, recentFreezeDates: ['2026-01-20', '2026-01-22', '2026-01-25', '2026-01-28'] };
    const r = reconcile(s, '2026-02-03'); // missed 02-02; 4 freezes already used in window
    expect(r.state.currentStreak).toBe(0);
  });
  it('allows a one-time repair of a single missed day', () => {
    const s = run(['2026-01-01', '2026-01-02', '2026-01-03']);
    const broken = reconcile(s, '2026-01-05').state; // missed 01-04
    expect(canRepair(broken, '2026-01-05')).toBe(true);
    const met = applyGoalMet(broken, '2026-01-05').state;
    const repaired = applyRepair(met, '2026-01-05');
    expect(repaired.state.currentStreak).toBe(4);
    expect(repaired.state.broken).toBeNull();
    // cannot repair again within 30 days
    const again = reconcile({ ...repaired.state, lastGoalDate: '2026-01-06', currentStreak: 5 }, '2026-01-08');
    expect(canRepair(again.state, '2026-01-08')).toBe(false);
  });
  it('cannot repair a two-day gap or after the break day', () => {
    const s = run(['2026-01-01', '2026-01-02']);
    expect(canRepair(reconcile(s, '2026-01-05').state, '2026-01-05')).toBe(false);
    const b = reconcile(s, '2026-01-04').state;
    expect(canRepair(reconcile(b, '2026-01-05').state, '2026-01-05')).toBe(false);
  });
});

describe('target scoring geometry', () => {
  it('scores 10-zone rings and line cutters (higher value)', () => {
    expect(scoreArrow('wa122', 0, 0).label).toBe('X');
    expect(scoreArrow('wa122', 0.15, 0).score).toBe(9);
    expect(scoreArrow('wa122', 0.205, 0, 0.012).score).toBe(9); // shaft touches 9/8 line → 9
    expect(scoreArrow('wa122', 0.22, 0, 0.012).score).toBe(8);
    expect(scoreArrow('wa122', 0.95, 0).score).toBe(1);
    expect(scoreArrow('wa122', 1.05, 0).label).toBe('M');
  });
  it('handles the 6-ring reduced face', () => {
    expect(scoreArrow('wa80-6ring', 0, 0).score).toBe(10);
    expect(scoreArrow('wa80-6ring', 0.9, 0).score).toBe(5);
    expect(scoreArrow('wa80-6ring', 1.1, 0).label).toBe('M');
  });
  it('computes recurve set points', () => {
    expect(setPoints([28, 27, 26], [27, 27, 29])).toEqual({ a: 3, b: 3 });
  });
  it('levels progress correctly', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, title: 'Beginner Archer' });
    expect(levelFor(150).level).toBe(2);
    expect(levelFor(5000)).toMatchObject({ level: 7, xpToNext: 0, progress: 1 });
  });
});

describe('quiz grading', () => {
  const mcq = { qid: 'a', type: 'mcq', topic: 't', prompt: 'p', options: ['x', 'y'], answer: 1 };
  const tf = { qid: 'b', type: 'truefalse', topic: 't', prompt: 'p', answer: false };
  const match = { qid: 'c', type: 'match', topic: 't', prompt: 'p', answer: 'pairs', pairs: [{ left: 'A', right: '1' }, { left: 'B', right: '2' }, { left: 'C', right: '3' }] };
  it('grades mcq & true/false strictly', () => {
    expect(gradeQuestion(mcq, 1)).toBe(true);
    expect(gradeQuestion(mcq, '1')).toBe(false);
    expect(gradeQuestion(tf, false)).toBe(true);
    expect(gradeQuestion(tf, 0)).toBe(false);
  });
  it('grades shuffled match questions', () => {
    const order = [2, 0, 1]; // shuffled right list = ['3','1','2']
    expect(publicQuestion(match, order)).toMatchObject({ left: ['A', 'B', 'C'], right: ['3', '1', '2'] });
    expect(gradeQuestion(match, [1, 2, 0], order)).toBe(true);
    expect(gradeQuestion(match, [0, 1, 2], order)).toBe(false);
    expect(gradeQuestion(match, [1, 2], order)).toBe(false);
  });
  it('never leaks answers', () => {
    expect(JSON.stringify(publicQuestion(mcq))).not.toContain('answer');
    expect(JSON.stringify(publicQuestion(match, [0, 1, 2]))).not.toContain('pairs');
  });
});

describe('daily challenge generation', () => {
  it('is deterministic per date', () => {
    expect(buildScoringTask(seeded('2026-05-01'))).toEqual(buildScoringTask(seeded('2026-05-01')));
    expect(buildScoringTask(seeded('2026-05-01'))).not.toEqual(buildScoringTask(seeded('2026-05-02')));
  });
  it('produces internally consistent scoring answers', () => {
    const t = buildScoringTask(seeded('x'));
    const v = (l: string) => (l === 'X' ? 10 : l === 'M' ? 0 : Number(l));
    const a = t.archerA.map((e) => e.reduce((s, l) => s + v(l), 0));
    const b = t.archerB.map((e) => e.reduce((s, l) => s + v(l), 0));
    expect(t.questions.find((q) => q.id === 'a-running')!.answer).toBe(a.reduce((x, y) => x + y));
    const sp = setPoints(a, b);
    expect(t.questions.find((q) => q.id === 'a-setpts')!.answer).toBe(sp.a);
    expect(t.questions.find((q) => q.id === 'b-setpts')!.answer).toBe(sp.b);
  });
});

describe('official-source parsers', () => {
  it('parses World Archery news links', () => {
    const html = '<a href="/news/202732/some-slug">x</a><a href="/news/202732/some-slug" hreflang="en">Erdener re-elected &amp; honoured</a><a href="/news/202731/other" hreflang="en">Fullerton&#039;s award</a>';
    expect(parseWaNews(html)).toEqual([
      { id: '202732', url: 'https://www.worldarchery.sport/news/202732/some-slug', title: 'Erdener re-elected & honoured' },
      { id: '202731', url: 'https://www.worldarchery.sport/news/202731/other', title: 'Fullerton\'s award' },
    ]);
    expect(decodeEntities('A &lt;b&gt; &#x41;')).toBe('A <b> A');
  });
  it('filters competitions to a rolling window', () => {
    const rows = [
      { ID: '1', Name: 'Old', DFrom: '1900-08-13', DTo: '1900-08-14' },
      { ID: '2', Name: 'Soon', DFrom: '2026-12-05', DTo: '2026-12-06' },
      { ID: '3', Name: 'Far', DFrom: '2029-01-01' },
      { ID: '4', Name: 'Bad', DFrom: 'n/a' },
    ];
    expect(filterCompetitionWindow(rows, '2026-11-28').map((r) => r.ID)).toEqual(['2']);
  });
  it('fingerprints visible text only', () => {
    expect(pageFingerprint('<p>Hi</p><script>var t=1</script>')).toBe(pageFingerprint('<div>Hi</div><script>var t=2</script>'));
    expect(pageFingerprint('<p>Hi</p>')).not.toBe(pageFingerprint('<p>Hello</p>'));
  });
  it('tokenizes for retrieval', () => {
    expect(tokenize('What are the Scoring rules for line cutters?')).toEqual(['scor', 'rule', 'line', 'cutter']);
  });
});

describe('roadmap unlock rules', () => {
  const modules = [
    { slug: 'a', title: 'A', level: 'beginner', order: 1, requires: null },
    { slug: 'b', title: 'B', level: 'intermediate', order: 2, requires: 'a' },
    { slug: 'dev', title: 'Dev', level: 'development', order: 5, requires: 'a' },
  ];
  const lessons = [['a1', 'a'], ['a2', 'a'], ['b1', 'b'], ['b2', 'b'], ['d1', 'dev'], ['d2', 'dev']].map(([slug, moduleSlug], i) => ({ slug, moduleSlug, order: i, title: slug, category: 'general' }));
  it('unlocks linearly inside a module and gates modules on their prerequisite', () => {
    const none = computeUnlocks(modules, lessons, new Set());
    expect([...none.entries()].filter(([, v]) => v).map(([k]) => k)).toEqual(['a1']);
    const afterA = computeUnlocks(modules, lessons, new Set(['a1', 'a2']));
    expect(afterA.get('b1')).toBe(true);
    expect(afterA.get('d1')).toBe(true); // parallel track opens after the prerequisite
    expect(afterA.get('b2')).toBe(false);
    expect(afterA.get('d2')).toBe(false);
  });
});
