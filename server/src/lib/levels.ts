export const LEVELS = [
  { level: 1, title: 'Beginner Archer', minXp: 0 },
  { level: 2, title: 'Apprentice Archer', minXp: 150 },
  { level: 3, title: 'Developing Archer', minXp: 400 },
  { level: 4, title: 'Skilled Archer', minXp: 800 },
  { level: 5, title: 'Advanced Archer', minXp: 1400 },
  { level: 6, title: 'Competition Archer', minXp: 2200 },
  { level: 7, title: 'Elite Knowledge Level', minXp: 3200 },
] as const;

export function levelFor(totalXp: number) {
  let idx = 0;
  for (let i = 0; i < LEVELS.length; i++) if (totalXp >= LEVELS[i].minXp) idx = i;
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const span = next ? next.minXp - cur.minXp : 1;
  const into = totalXp - cur.minXp;
  return {
    level: cur.level,
    title: cur.title,
    totalXp,
    currentLevelXp: cur.minXp,
    nextLevelXp: next ? next.minXp : null,
    nextTitle: next ? next.title : null,
    xpIntoLevel: into,
    xpToNext: next ? next.minXp - totalXp : 0,
    progress: next ? Math.min(1, into / span) : 1,
  };
}

/** Canonical XP table. The backend is the only place XP amounts are defined. */
export const XP = {
  lesson: 20,
  quizPass: 15,
  perfectBonus: 20,
  dailyChallenge: 25,
  module: 100,
  weeklyChallenge: 150,
  revision: 5,
  practiceQuizPerQuestion: 1,
  practiceQuizMaxPerDay: 60,
  simulatorSession: 5,
  practiceLog: 5,
} as const;
