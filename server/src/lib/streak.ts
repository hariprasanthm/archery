import { addDays, diffDays } from './dates.js';

/** Streak rules. Pure functions, unit tested in tests/streak.test.ts. */
export const STREAK_RULES = {
  maxFreezes: 2, // freezes that can be held at once
  freezeEarnEvery: 7, // earn 1 freeze each time the streak reaches a multiple of 7
  maxFreezesPer30Days: 4, // usage limit in any rolling 30-day window
  repairWindowDays: 1, // only a single missed day can be repaired…
  repairGoalMultiplier: 2, // …by earning double the daily XP goal on the day the break is detected
  maxRepairsPer30Days: 1,
};

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  /** last day counted toward the streak (goal met, or covered by a freeze) */
  lastGoalDate: string | null;
  streakFreezes: number;
  recentFreezeDates: string[];
  recentRepairDates: string[];
  broken: { length: number; missedFrom: string; brokenOn: string } | null;
}

export type StreakEvent =
  | { type: 'freeze_used'; date: string }
  | { type: 'broken'; date: string; lost: number }
  | { type: 'extended'; date: string; streak: number }
  | { type: 'started'; date: string }
  | { type: 'freeze_earned'; date: string }
  | { type: 'repaired'; date: string; streak: number };

export const emptyStreak = (): StreakState => ({
  currentStreak: 0,
  longestStreak: 0,
  lastGoalDate: null,
  streakFreezes: 0,
  recentFreezeDates: [],
  recentRepairDates: [],
  broken: null,
});

const within30 = (dates: string[], today: string) => dates.filter((d) => diffDays(d, today) < 30);

/**
 * Reconcile missed days up to (not including) `today`.
 * Missed days are covered by freezes if enough are held and the 30-day usage
 * limit allows; otherwise the streak breaks (all-or-nothing, like a real gap).
 */
export function reconcile(state: StreakState, today: string): { state: StreakState; events: StreakEvent[] } {
  const s: StreakState = structuredClone(state);
  const events: StreakEvent[] = [];
  s.recentFreezeDates = within30(s.recentFreezeDates, today);
  s.recentRepairDates = within30(s.recentRepairDates, today);
  if (s.broken && s.broken.brokenOn !== today) s.broken = null; // repair window passed
  if (!s.lastGoalDate || s.currentStreak === 0) return { state: s, events };
  const yesterday = addDays(today, -1);
  if (s.lastGoalDate >= yesterday) return { state: s, events };

  const missed: string[] = [];
  for (let d = addDays(s.lastGoalDate, 1); d <= yesterday; d = addDays(d, 1)) missed.push(d);

  const allowance = Math.min(s.streakFreezes, STREAK_RULES.maxFreezesPer30Days - s.recentFreezeDates.length);
  if (missed.length <= allowance) {
    for (const d of missed) {
      events.push({ type: 'freeze_used', date: d });
      s.recentFreezeDates.push(d);
    }
    s.streakFreezes -= missed.length;
    s.lastGoalDate = yesterday;
    return { state: s, events };
  }
  events.push({ type: 'broken', date: today, lost: s.currentStreak });
  s.broken = { length: s.currentStreak, missedFrom: missed[0], brokenOn: today };
  s.currentStreak = 0;
  return { state: s, events };
}

/** Apply a day whose goal has just been met. Idempotent per date. */
export function applyGoalMet(state: StreakState, today: string): { state: StreakState; events: StreakEvent[] } {
  const { state: s, events } = reconcile(state, today);
  if (s.lastGoalDate === today) return { state: s, events };
  if (s.lastGoalDate === addDays(today, -1) && s.currentStreak > 0) {
    s.currentStreak += 1;
    events.push({ type: 'extended', date: today, streak: s.currentStreak });
  } else {
    s.currentStreak = 1;
    events.push({ type: 'started', date: today });
  }
  s.lastGoalDate = today;
  s.longestStreak = Math.max(s.longestStreak, s.currentStreak);
  if (s.currentStreak % STREAK_RULES.freezeEarnEvery === 0 && s.streakFreezes < STREAK_RULES.maxFreezes) {
    s.streakFreezes += 1;
    events.push({ type: 'freeze_earned', date: today });
  }
  return { state: s, events };
}

/** A broken streak can be repaired only on the day the break was detected, after missing exactly one day. */
export function canRepair(state: StreakState, today: string) {
  if (!state.broken || state.broken.brokenOn !== today) return false;
  if (diffDays(state.broken.missedFrom, today) > STREAK_RULES.repairWindowDays) return false;
  return within30(state.recentRepairDates, today).length < STREAK_RULES.maxRepairsPer30Days;
}

/** Restore a broken streak once today's XP reaches the repair target. */
export function applyRepair(state: StreakState, today: string): { state: StreakState; events: StreakEvent[] } {
  const s = structuredClone(state);
  if (!canRepair(s, today) || !s.broken) return { state: s, events: [] };
  s.currentStreak = s.broken.length + (s.lastGoalDate === today ? 1 : 0);
  s.longestStreak = Math.max(s.longestStreak, s.currentStreak);
  s.recentRepairDates.push(today);
  s.broken = null;
  return { state: s, events: [{ type: 'repaired', date: today, streak: s.currentStreak }] };
}
