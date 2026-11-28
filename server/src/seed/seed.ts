import { ArcheryRule, LearningModule, Lesson, QuizQuestion, Rulebook } from '../models/index.js';
import { seedAchievements } from '../services/achievements.js';
import { invalidateRoadmapCache } from '../services/learning.js';
import { MODULES, LESSONS } from './content/lessons.js';
import { EXTRA_QUESTIONS } from './content/questions.js';
import { RULES, RULEBOOKS } from './content/rules.js';

export interface SeedQuestion {
  id: string;
  type: 'mcq' | 'truefalse' | 'image' | 'match' | 'scenario' | 'rule';
  prompt: string;
  options?: string[];
  answer: number | boolean | 'pairs';
  pairs?: { left: string; right: string }[];
  imageKey?: string;
  explanation: string;
  difficulty?: 1 | 2 | 3;
  topic?: string;
  source?: { name: string; ref?: string; url?: string };
}

/** Validates content integrity so bad seed data fails loudly instead of producing broken quizzes. */
function validateQuestion(q: SeedQuestion, where: string) {
  const fail = (m: string) => { throw new Error(`Seed question ${q.id} (${where}): ${m}`); };
  if (q.type === 'truefalse') { if (typeof q.answer !== 'boolean') fail('truefalse needs boolean answer'); }
  else if (q.type === 'match') { if (!q.pairs || q.pairs.length < 3) fail('match needs ≥3 pairs'); }
  else {
    if (!q.options || q.options.length < 2) fail('needs options');
    if (typeof q.answer !== 'number' || q.answer < 0 || q.answer >= q.options!.length) fail('answer index out of range');
  }
}

export async function seedAll() {
  const ids = new Set<string>();
  await LearningModule.bulkWrite(MODULES.map((m) => ({ updateOne: { filter: { slug: m.slug }, update: { $set: m }, upsert: true } })));
  const qOps = [];
  for (const l of LESSONS) {
    const { questions, ...doc } = l;
    await Lesson.updateOne({ slug: l.slug }, { $set: { ...doc, contentType: 'educational', updatedAt: new Date() } }, { upsert: true });
    for (const q of questions) {
      validateQuestion(q, l.slug);
      if (ids.has(q.id)) throw new Error(`Duplicate question id ${q.id}`);
      ids.add(q.id);
      qOps.push({ q, lessonSlug: l.slug, topic: q.topic ?? l.questionTopic ?? l.category });
    }
  }
  for (const q of EXTRA_QUESTIONS) {
    validateQuestion(q, 'extra');
    if (ids.has(q.id)) throw new Error(`Duplicate question id ${q.id}`);
    ids.add(q.id);
    qOps.push({ q, lessonSlug: undefined, topic: q.topic! });
  }
  await QuizQuestion.bulkWrite(
    qOps.map(({ q, lessonSlug, topic }) => ({
      updateOne: {
        filter: { qid: q.id },
        update: {
          $set: {
            qid: q.id, type: q.type, topic, lessonSlug, difficulty: q.difficulty ?? 1, prompt: q.prompt, options: q.options ?? [],
            answer: q.type === 'match' ? 'pairs' : q.answer, pairs: q.pairs ?? [], imageKey: q.imageKey, explanation: q.explanation,
            source: q.source ?? { name: 'ArcheryVerse educational content' },
          },
        },
        upsert: true,
      },
    })) as never,
  );
  // remove questions/lessons that no longer exist in the content files
  await QuizQuestion.deleteMany({ qid: { $nin: [...ids] } });
  await Lesson.deleteMany({ slug: { $nin: LESSONS.map((l) => l.slug) } });
  await ArcheryRule.bulkWrite(RULES.map((r) => ({ updateOne: { filter: { code: r.code }, update: { $set: { ...r, dataType: 'educational' } }, upsert: true } })));
  await Rulebook.bulkWrite(RULEBOOKS.map((b) => ({ updateOne: { filter: { code: b.code }, update: { $set: b }, upsert: true } })));
  await seedAchievements();
  invalidateRoadmapCache();
  return { modules: MODULES.length, lessons: LESSONS.length, questions: ids.size, rules: RULES.length };
}
