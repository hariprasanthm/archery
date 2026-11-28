import Anthropic from '@anthropic-ai/sdk';
import type { Types } from 'mongoose';
import { config } from '../config.js';
import { LessonProgress, UserStats } from '../models/index.js';
import { levelFor } from '../lib/levels.js';
import { search, type Chunk } from './retrieval.js';
import { weakTopics } from './quiz.js';
import { roadmapFor } from './learning.js';

export interface ChatTurn { role: 'user' | 'assistant'; content: string }

const TOPIC_LABEL: Record<string, string> = {
  general: 'Archery foundations', history: 'History', equipment: 'Equipment', terminology: 'Terminology', safety: 'Safety',
  technique: 'Shooting technique', scoring: 'Scoring', 'rules-international': 'International rules', 'rules-india': 'Archery in India', competition: 'Competition',
  fitness: 'Fitness & sports science', psychology: 'Sports psychology', coaching: 'Coaching, ethics & anti-doping',
};

/** Learning-performance analysis used by the mentor and the dashboard. Pure data, no AI. */
export async function analyse(userId: Types.ObjectId) {
  const [stats, weak, road] = await Promise.all([UserStats.findOne({ userId }).lean(), weakTopics(userId), roadmapFor(userId)]);
  const level = levelFor(stats?.totalXp ?? 0);
  const accuracy = stats?.questionsAnswered ? Math.round((stats.questionsCorrect / stats.questionsAnswered) * 100) : null;
  const weakList = weak.filter((w) => w.total >= 3 && w.accuracy < 0.75).slice(0, 3);
  const recommendations: { title: string; reason: string; link: string }[] = [];
  if (road.nextLesson) {
    const l = road.modules.flatMap((m) => m.lessons).find((x) => x.slug === road.nextLesson);
    if (l) recommendations.push({ title: `Continue: ${l.title}`, reason: 'Next lesson on your roadmap', link: `/learn/${l.slug}` });
  }
  for (const w of weakList) {
    recommendations.push({
      title: `Revise ${TOPIC_LABEL[w.topic] ?? w.topic}`,
      reason: `${Math.round(w.accuracy * 100)}% accuracy over ${w.total} answers`,
      link: `/quiz?mode=weak`,
    });
  }
  const lowScore = await LessonProgress.find({ userId, status: 'completed', bestScorePct: { $lt: 80 } }).limit(3).lean();
  for (const p of lowScore) recommendations.push({ title: `Re-take quiz: ${p.lessonSlug.replace(/-/g, ' ')}`, reason: `Best score ${p.bestScorePct}%`, link: `/learn/${p.lessonSlug}` });
  if (!recommendations.length) recommendations.push({ title: 'Take a mock examination', reason: 'You are up to date — test yourself under exam conditions', link: '/quiz?mode=mock' });
  return {
    level,
    accuracy,
    lessonsCompleted: road.completed,
    lessonsTotal: road.total,
    streak: stats?.currentStreak ?? 0,
    topics: weak.map((w) => ({ topic: w.topic, label: TOPIC_LABEL[w.topic] ?? w.topic, accuracy: Math.round(w.accuracy * 100), answered: w.total })),
    weakTopics: weakList.map((w) => w.topic),
    recommendations,
  };
}

const SYSTEM = `You are "Coach Arrow", the ArcheryVerse archery mentor. You teach archery from beginner to competition level: technique, equipment, safety, scoring and the rules of World Archery and archery in India.

Ground rules:
- Answer using the numbered CONTEXT passages supplied with each question. Cite them inline like [1] or [2].
- For any rules question, name the source and the clause/chapter reference exactly as it appears in the context. Never invent clause numbers, dates, records, results or "latest" news. If the context does not cover it, say so plainly and point the learner to the official rulebook (https://www.worldarchery.sport/rulebook).
- The context is educational and may lag the current rulebook edition; remind the learner to verify competition-critical rules in the current official edition.
- Safety first: never encourage unsafe practice (dry-firing, shooting without a backstop, shooting upward, etc.).
- Be encouraging and practical. Keep answers focused, use short paragraphs or bullet points, and suggest a next step in ArcheryVerse when useful.
- You cannot see the learner shoot; for form problems recommend a qualified coach.`;

function formatContext(chunks: Chunk[]) {
  return chunks
    .map((c, i) => `[${i + 1}] ${c.title}\nSource: ${c.source}${c.clauseRef ? ` — ${c.clauseRef}` : ''}${c.url ? ` (${c.url})` : ''} [${c.dataType}]\n${c.text.slice(0, 1400)}`)
    .join('\n\n');
}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

export function mentorMode() {
  return config.ai.provider === 'anthropic' && config.ai.hasKey ? 'anthropic' : 'local';
}

export async function chat(userId: Types.ObjectId, message: string, history: ChatTurn[]) {
  const sources = await search(message, 6);
  const analysis = await analyse(userId);
  const citations = sources.map((s, i) => ({ n: i + 1, title: s.title, source: s.source, clauseRef: s.clauseRef, url: s.url, link: s.link, dataType: s.dataType }));

  if (mentorMode() === 'local') return { mode: 'local' as const, reply: localAnswer(message, sources, analysis), citations };

  const learner = `Learner snapshot: level ${analysis.level.level} (${analysis.level.title}), ${analysis.lessonsCompleted}/${analysis.lessonsTotal} lessons, quiz accuracy ${analysis.accuracy ?? 'n/a'}%, streak ${analysis.streak} days, weak topics: ${analysis.weakTopics.join(', ') || 'none yet'}.`;
  const msgs: Anthropic.MessageParam[] = [
    ...history.slice(-10).map((h) => ({ role: h.role, content: h.content.slice(0, 4000) })),
    { role: 'user', content: `CONTEXT:\n${formatContext(sources) || '(no matching passages)'}\n\n${learner}\n\nQUESTION: ${message}` },
  ];
  try {
    const params = {
      model: config.ai.model,
      max_tokens: 4000,
      system: SYSTEM,
      messages: msgs,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    };
    const res = (await getClient().beta.messages.create(params as never)) as Anthropic.Beta.BetaMessage;
    if (res.stop_reason === 'refusal') {
      return { mode: 'anthropic' as const, reply: 'I can’t help with that one. Try asking about technique, equipment, safety, scoring or the rules.', citations: [] };
    }
    const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('').trim();
    return { mode: 'anthropic' as const, reply: text || 'Sorry — I could not produce an answer. Please rephrase.', citations };
  } catch (e) {
    let reason = 'the AI provider is unavailable';
    if (e instanceof Anthropic.RateLimitError) reason = 'the AI provider is rate limiting requests';
    else if (e instanceof Anthropic.AuthenticationError) reason = 'the AI provider key is invalid';
    else if (e instanceof Anthropic.APIError) reason = `the AI provider returned an error (${e.status})`;
    console.error('[mentor]', (e as Error).message);
    return { mode: 'local' as const, reply: `_(${reason}; answering from the verified library instead.)_\n\n${localAnswer(message, sources, analysis)}`, citations };
  }
}

/** Retrieval-only answer used when no AI provider is configured. Quotes library passages verbatim with citations. */
function localAnswer(message: string, sources: Awaited<ReturnType<typeof search>>, analysis: Awaited<ReturnType<typeof analyse>>) {
  const m = message.toLowerCase();
  if (/\b(how am i doing|my progress|analy[sz]e|performance|weak)\b/.test(m)) {
    const lines = [
      `You're **Level ${analysis.level.level} — ${analysis.level.title}** with ${analysis.level.totalXp} XP, ${analysis.lessonsCompleted}/${analysis.lessonsTotal} lessons complete and a ${analysis.streak}-day streak.`,
      analysis.accuracy !== null ? `Overall quiz accuracy: **${analysis.accuracy}%**.` : 'Take a few quizzes so I can measure your accuracy.',
    ];
    if (analysis.topics.length) lines.push('', 'Accuracy by topic:', ...analysis.topics.map((t) => `- ${t.label}: ${t.accuracy}% (${t.answered} answers)`));
    lines.push('', 'Recommended next steps:', ...analysis.recommendations.map((r) => `- **${r.title}** — ${r.reason}`));
    return lines.join('\n');
  }
  if (/\b(recommend|what should i (study|learn|do)|next lesson)\b/.test(m)) {
    return ['Here is what I recommend next:', ...analysis.recommendations.map((r) => `- **${r.title}** — ${r.reason}`)].join('\n');
  }
  if (!sources.length) {
    return 'I could not find that in the ArcheryVerse library. For competition rules, check the current official World Archery rulebook (https://www.worldarchery.sport/rulebook). Try rephrasing with key words like "set system", "line cutter", "anchor" or "clicker".';
  }
  const top = sources.slice(0, 3);
  const parts = ['Here’s what the verified ArcheryVerse library says:', ''];
  top.forEach((s, i) => {
    const excerpt = s.text.length > 600 ? `${s.text.slice(0, 600).replace(/\s+\S*$/, '')}…` : s.text;
    parts.push(`**${s.title}** [${i + 1}]${s.clauseRef ? ` — _${s.source}, ${s.clauseRef}_` : ''}`, excerpt.trim(), '');
  });
  if (top.some((s) => s.kind === 'rule')) parts.push('_Educational summary — verify competition-critical rules in the current official rulebook._');
  parts.push('', '_Running in offline library mode. An administrator can enable full AI answers by setting AI_PROVIDER=anthropic and ANTHROPIC_API_KEY._');
  return parts.join('\n');
}
