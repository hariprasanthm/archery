import { ArcheryRule, Lesson } from '../models/index.js';
import { GLOSSARY } from '../seed/content/glossary.js';

/** A small BM25 index over the verified rule summaries, lesson sections and glossary. */
export interface Chunk {
  id: string;
  kind: 'rule' | 'lesson' | 'glossary';
  title: string;
  text: string;
  source: string;
  clauseRef?: string;
  url?: string;
  dataType: string;
  link?: string;
}

const STOP = new Set('a an the of to in on for and or is are was be by with at as it this that what how why when which who do does can i you my me your from into than then there their about should would could will'.split(' '));
export const tokenize = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter((t) => t.length > 1 && !STOP.has(t)).map(stem);
function stem(t: string) {
  if (t.length > 4 && t.endsWith('ing')) return t.slice(0, -3);
  if (t.length > 4 && /(ches|shes|sses|xes)$/.test(t)) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

let index: { at: number; chunks: Chunk[]; tf: Map<string, number>[]; len: number[]; df: Map<string, number>; avg: number } | null = null;

export async function buildIndex(force = false) {
  if (index && !force && Date.now() - index.at < 10 * 60_000) return index;
  const chunks: Chunk[] = [];
  for (const r of await ArcheryRule.find().lean()) {
    chunks.push({
      id: `rule:${r.code}`, kind: 'rule', title: r.title, text: `${r.summary}\n${r.details ?? ''}`, source: r.organisation,
      clauseRef: r.clauseRef ?? undefined, url: r.sourceUrl ?? undefined, dataType: r.dataType, link: `/rules?code=${r.code}`,
    });
  }
  for (const l of await Lesson.find().lean()) {
    for (const [i, s] of (l.sections ?? []).entries()) {
      chunks.push({
        id: `lesson:${l.slug}:${i}`, kind: 'lesson', title: `${l.title} — ${s.heading}`, text: s.body ?? '', source: 'ArcheryVerse lesson',
        dataType: 'educational', link: `/learn/${l.slug}`,
      });
    }
  }
  for (const g of GLOSSARY) {
    chunks.push({ id: `term:${g.term}`, kind: 'glossary', title: `Glossary: ${g.term}`, text: g.definition, source: 'ArcheryVerse glossary', dataType: 'educational', link: '/library?tab=glossary' });
  }
  const tf: Map<string, number>[] = [];
  const len: number[] = [];
  const df = new Map<string, number>();
  for (const c of chunks) {
    const toks = tokenize(`${c.title} ${c.title} ${c.text}`);
    const m = new Map<string, number>();
    for (const t of toks) m.set(t, (m.get(t) ?? 0) + 1);
    for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    tf.push(m);
    len.push(toks.length);
  }
  index = { at: Date.now(), chunks, tf, len, df, avg: len.reduce((s, n) => s + n, 0) / Math.max(1, len.length) };
  return index;
}

export async function search(query: string, k = 6) {
  const idx = await buildIndex();
  const q = [...new Set(tokenize(query))];
  const N = idx.chunks.length;
  const k1 = 1.4, b = 0.75;
  const scored = idx.chunks.map((c, i) => {
    let s = 0;
    for (const t of q) {
      const f = idx.tf[i].get(t);
      if (!f) continue;
      const n = idx.df.get(t) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * idx.len[i]) / idx.avg)));
    }
    if (c.kind === 'rule') s *= 1.15;
    return { c, s };
  });
  return scored.filter((x) => x.s > 0.5).sort((a, b2) => b2.s - a.s).slice(0, k).map((x) => ({ ...x.c, score: Math.round(x.s * 100) / 100 }));
}
