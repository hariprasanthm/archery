import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookMarked, ExternalLink, Landmark, Scale, Search } from 'lucide-react';
import { useApi, relTime } from '../lib/hooks';
import { Card, cx, DataBadge, Empty, ErrorBox, PageHeader, Spinner } from '../components/ui';

const TOPICS: Record<string, string> = { scoring: 'Scoring', timing: 'Timing & signals', shooting: 'Shooting', equipment: 'Equipment', matches: 'Matches', officials: 'Officials & appeals', rounds: 'Rounds', classes: 'Classes', governance: 'Governance', divisions: 'Divisions', pathway: 'Pathway & selection' };

export default function Rules({ india = false }: { india?: boolean }) {
  const org = india ? 'Archery Association of India' : 'World Archery';
  const [sp] = useSearchParams();
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('all');
  const { data, error, loading } = useApi<any>(`/rules?organisation=${encodeURIComponent(org)}`, [org]);
  const books = useApi<any>('/rules/rulebooks');
  const sync = useApi<any>('/rules/sync/status');
  const focus = sp.get('code');
  useEffect(() => { if (focus) setTimeout(() => document.getElementById(focus)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 300); }, [focus, data]);

  const rules = useMemo(() => (data?.rules ?? []).filter((r: any) => (topic === 'all' || r.topic === topic) && (!q || `${r.title} ${r.summary} ${r.details} ${r.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [data, topic, q]);
  const topics = useMemo(() => [...new Set((data?.rules ?? []).map((r: any) => r.topic as string))], [data]);
  const officialSources = india
    ? [{ label: 'Indian archery information portal', url: 'https://www.indianarchery.info/', key: 'indianArchery' }]
    : [{ label: 'World Archery rulebook', url: 'https://www.worldarchery.sport/rulebook', key: 'waRulebook' }, { label: 'World Archery extranet (rulebook downloads)', url: 'https://extranet.worldarchery.sport/', key: 'waExtranet' }];

  return (
    <div>
      <PageHeader icon={india ? <Landmark className="h-7 w-7" /> : <Scale className="h-7 w-7" />} title={india ? 'Indian Archery Rules & System' : 'International Rules'}
        subtitle={india ? 'Governance, divisions and the competition pathway in India.' : 'Key World Archery target-archery rules, explained with references.'}
        actions={<Link to={india ? '/rules' : '/rules/india'} className="btn-ghost btn-sm">{india ? 'International rules →' : 'Indian archery →'}</Link>} />

      <div className="mb-4 rounded-xl border border-sky-400/20 bg-sky-400/[0.06] p-3 text-xs text-sky-100/90">
        <strong>Educational summaries.</strong> These entries are manually maintained and reference the relevant book and section. Clause numbers change between editions, so ArcheryVerse does not invent them — always verify competition-critical rules in the current official edition.
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-2">
        {officialSources.map((s) => {
          const st = sync.data?.sources?.find((x: any) => x.source === s.key);
          return (
            <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" className="card flex items-center gap-3 p-4 hover:border-gold-400/30">
              <BookMarked className="h-5 w-5 shrink-0 text-gold-400" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-white">{s.label}</div>
                <div className="text-xs text-ink-400">{st ? (st.status === 'ok' ? `Checked ${relTime(st.lastSuccessAt)} · ${books.data?.rulebooks?.find((b: any) => b.url === s.url)?.lastChangedAt ? `content last changed ${relTime(books.data.rulebooks.find((b: any) => b.url === s.url).lastChangedAt)}` : 'monitoring for changes'}` : `Last check failed (${st.error}) ${st.lastSuccessAt ? `· last success ${relTime(st.lastSuccessAt)}` : ''}`) : 'Not yet checked'}</div>
              </div>
              <ExternalLink className="h-4 w-4 text-ink-500" />
            </a>
          );
        })}
      </div>

      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" /><input className="input pl-9" placeholder="Search rules (e.g. line cutter, time, shoot-off)…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="input sm:w-56" value={topic} onChange={(e) => setTopic(e.target.value)}><option value="all">All topics</option>{(topics as string[]).map((t) => <option key={t} value={t}>{TOPICS[t] ?? t}</option>)}</select>
      </div>

      {loading ? <Spinner /> : error ? <ErrorBox error={error} /> : rules.length === 0 ? <Empty title="No matching rules" /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {rules.map((r: any) => (
            <Card key={r.code} className={cx(focus === r.code && 'border-gold-400/60 shadow-glow')}>
              <div id={r.code} className="mb-1 flex flex-wrap items-center gap-2"><span className="chip bg-white/10 text-ink-300">{TOPICS[r.topic] ?? r.topic}</span><DataBadge type={r.dataType} /></div>
              <h3 className="font-semibold text-white">{r.title}</h3>
              <p className="mt-1 text-sm text-ink-300">{r.summary}</p>
              {r.details && <p className="mt-2 text-sm text-ink-400">{r.details}</p>}
              <div className="mt-3 border-t border-white/5 pt-2 text-xs text-ink-500">
                <div><span className="text-ink-400">Reference:</span> {r.organisation} — {r.clauseRef}</div>
                <div className="mt-0.5 flex items-center justify-between gap-2"><span>Reviewed {r.lastReviewed}</span><a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="tap-link text-gold-300 hover:underline">Official source <ExternalLink className="h-3 w-3" /></a></div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 text-center text-xs text-ink-500">Want to test yourself? <Link to="/quiz?mode=mock" className="tap-link text-gold-300">Take the rules examination</Link>.</p>
    </div>
  );
}
