import crypto from 'node:crypto';
import { Competition, Notification, Rulebook, RuleUpdate, SyncStatus, User } from '../models/index.js';
import { addDays, dateKey } from '../lib/dates.js';
import { isDupKey } from '../lib/errors.js';
import { notify } from './notifications.js';

/**
 * Synchronisation with official public sources. Nothing here is invented:
 * every record stores where it came from and when it was fetched. Failures are
 * recorded in `syncStatus` so the UI can show the true freshness of the data.
 */
const UA = 'ArcheryVerse-sync/1.0 (educational app; low-frequency scheduled fetch)';
export const SOURCES = {
  waCompetitions: { label: 'World Archery — competition calendar (public API)', url: 'https://api.worldarchery.sport/?content=COMPETITIONS' },
  waNews: { label: 'World Archery — news', url: 'https://www.worldarchery.sport/news' },
  waRulebook: { label: 'World Archery — rulebook page', url: 'https://www.worldarchery.sport/rulebook' },
  waExtranet: { label: 'World Archery — extranet documents', url: 'https://extranet.worldarchery.sport/' },
  indianArchery: { label: 'Indian archery information portal', url: 'https://www.indianarchery.info/' },
} as const;
type SourceKey = keyof typeof SOURCES;

async function fetchText(url: string, timeoutMs = 60_000) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function track<T>(key: SourceKey, fn: () => Promise<{ count: number; result?: T }>) {
  const src = SOURCES[key];
  const now = new Date();
  try {
    const r = await fn();
    await SyncStatus.updateOne(
      { source: key },
      { $set: { label: src.label, url: src.url, lastAttemptAt: now, lastSuccessAt: now, status: 'ok', error: null, itemCount: r.count } },
      { upsert: true },
    );
    return r;
  } catch (e) {
    const msg = (e as Error).message?.slice(0, 300) ?? 'unknown error';
    await SyncStatus.updateOne({ source: key }, { $set: { label: src.label, url: src.url, lastAttemptAt: now, status: 'error', error: msg } }, { upsert: true });
    return { count: 0, error: msg };
  }
}

/* ───────── parsers (pure, unit tested) ───────── */
export interface WaCompetitionRaw {
  ID: string; Name: string; Venue?: string; Place?: string; Country?: string; DFrom: string; DTo?: string;
  WithRes?: string; ComLevel?: string; ComDis?: string; IsLive?: string;
}
export function filterCompetitionWindow(rows: WaCompetitionRaw[], today: string, pastDays = 60, futureDays = 400) {
  const from = addDays(today, -pastDays);
  const to = addDays(today, futureDays);
  return rows.filter((c) => c && c.ID && c.Name && /^\d{4}-\d{2}-\d{2}$/.test(c.DFrom) && (c.DTo ?? c.DFrom) >= from && c.DFrom <= to);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decodeEntities(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .trim();
}
export function parseWaNews(html: string) {
  const out = new Map<string, { id: string; url: string; title: string }>();
  const re = /href="(\/news\/(\d+)\/[^"#?]+)"[^>]*hreflang="en"[^>]*>([^<]{4,300})<\/a>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const [, path, id, title] = m;
    if (!out.has(id)) out.set(id, { id, url: `https://www.worldarchery.sport${path}`, title: decodeEntities(title) });
  }
  return [...out.values()];
}
/** Stable content fingerprint of a page's visible text (scripts/styles/tokens removed). */
export function pageFingerprint(html: string) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\b(?:form_build_id|form_token|nonce|csrf)[^\s]*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return crypto.createHash('sha256').update(text).digest('hex');
}
const RULE_WORDS = /\b(rule|rules|rulebook|regulation|regulations|amendment|bylaw|by-law|equipment|congress|technical)\b/i;

/* ───────── jobs ───────── */
export async function syncCompetitions() {
  return track('waCompetitions', async () => {
    const raw = JSON.parse(await fetchText(SOURCES.waCompetitions.url, 120_000)) as WaCompetitionRaw[];
    if (!Array.isArray(raw)) throw new Error('Unexpected response shape');
    const rows = filterCompetitionWindow(raw, dateKey('UTC'));
    const now = new Date();
    for (let i = 0; i < rows.length; i += 500) {
      await Competition.bulkWrite(
        rows.slice(i, i + 500).map((c) => ({
          updateOne: {
            filter: { source: 'worldarchery', externalId: c.ID },
            update: {
              $set: {
                name: decodeEntities(c.Name), venue: c.Venue || undefined, place: c.Place || undefined, country: c.Country || undefined,
                startDate: c.DFrom, endDate: c.DTo || c.DFrom, levelCode: c.ComLevel, disciplineCode: c.ComDis,
                hasResults: c.WithRes === '1', isLive: c.IsLive === '1',
                url: `https://www.worldarchery.sport/competition/${encodeURIComponent(c.ID)}`, dataType: 'synced', syncedAt: now,
              },
            },
            upsert: true,
          },
        })),
        { ordered: false },
      );
    }
    return { count: rows.length };
  });
}

export async function syncNews() {
  return track('waNews', async () => {
    const items = parseWaNews(await fetchText(SOURCES.waNews.url));
    if (items.length === 0) throw new Error('No news items found — page layout may have changed');
    const fresh: typeof items = [];
    for (const it of items) {
      try {
        await RuleUpdate.create({ source: 'worldarchery-news', kind: RULE_WORDS.test(it.title) ? 'announcement' : 'news', title: it.title, url: it.url, externalId: it.id, dataType: 'synced' });
        fresh.push(it);
      } catch (e) {
        if (!isDupKey(e)) throw e;
      }
    }
    const firstRun = (await RuleUpdate.countDocuments({ source: 'worldarchery-news' })) === fresh.length;
    if (!firstRun) for (const it of fresh.filter((x) => RULE_WORDS.test(x.title))) await broadcastRuleUpdate(it.title, it.url, `news:${it.id}`);
    return { count: items.length };
  });
}

async function monitorPage(key: 'waRulebook' | 'waExtranet' | 'indianArchery', rulebookCode: string, title: string, organisation: string) {
  return track(key, async () => {
    const src = SOURCES[key];
    const hash = pageFingerprint(await fetchText(src.url));
    const prev = await Rulebook.findOne({ code: rulebookCode }).lean();
    const now = new Date();
    const changed = !!prev?.contentHash && prev.contentHash !== hash;
    await Rulebook.updateOne(
      { code: rulebookCode },
      {
        $set: { title, organisation, url: src.url, dataType: 'synced', lastVerifiedAt: now, contentHash: hash, ...(changed || !prev?.contentHash ? { lastChangedAt: now } : {}) },
      },
      { upsert: true },
    );
    if (changed) {
      const ext = `${rulebookCode}:${hash.slice(0, 16)}`;
      try {
        await RuleUpdate.create({
          source: key, kind: 'rulebook-change', externalId: ext, dataType: 'synced', url: src.url,
          title: `${title}: official page content changed`,
          summary: 'The official page changed since the last check. Open it to review new versions, amendments or announcements.',
        });
        await broadcastRuleUpdate(`${title} changed`, src.url, `page:${ext}`);
      } catch (e) {
        if (!isDupKey(e)) throw e;
      }
    }
    return { count: 1 };
  });
}

async function broadcastRuleUpdate(title: string, url: string, key: string) {
  const users = await User.find({ 'settings.notify.ruleUpdates': { $ne: false } }, { _id: 1 }).lean();
  for (const u of users) {
    await notify(u._id, { type: 'rule_update', title: `Official update: ${title}`, body: 'From an official source — tap to read the original.', link: url, dedupeKey: `rule:${key}` });
  }
}

export async function runAllSyncs() {
  const results = {
    competitions: await syncCompetitions(),
    news: await syncNews(),
    rulebook: await monitorPage('waRulebook', 'wa-rulebook-page', 'World Archery Rulebook', 'World Archery'),
    extranet: await monitorPage('waExtranet', 'wa-extranet', 'World Archery Extranet (rulebook downloads)', 'World Archery'),
    india: await monitorPage('indianArchery', 'indian-archery-portal', 'Indian archery information portal', 'Indian archery community'),
  };
  // keep notifications collection tidy: drop read notifications older than 90 days
  await Notification.deleteMany({ read: true, createdAt: { $lt: new Date(Date.now() - 90 * 864e5) } });
  return results;
}
