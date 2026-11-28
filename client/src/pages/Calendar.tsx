import { useMemo, useState } from 'react';
import { CalendarDays, ExternalLink, MapPin, Search } from 'lucide-react';
import { relTime, useApi } from '../lib/hooks';
import { cx, DataBadge, Empty, ErrorBox, PageHeader, Spinner } from '../components/ui';

const DISC: Record<string, string> = { '1': 'Outdoor target', '2': 'Indoor' };
/** Level codes as observed in World Archery's public calendar data (1 = Olympic/Paralympic Games, 2 = World Championships, 3–7 = other international & continental events, 9 = national championships). */
const level = (c: string) => (c === '1' ? 'Olympic / Paralympic Games' : c === '2' ? 'World Championships' : ['3', '4', '5', '6', '7'].includes(c) ? 'International' : c === '9' ? 'National championship' : 'Regional / club');
const fmt = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function CalendarPage() {
  const [country, setCountry] = useState('');
  const [major, setMajor] = useState(false);
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const params = new URLSearchParams({ limit: '200' });
  if (country) params.set('country', country);
  if (major) params.set('major', '1');
  if (query) params.set('q', query);
  const { data, error, loading } = useApi<any>(`/rules/competitions?${params}`, [country, major, query]);
  const groups = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const c of data?.competitions ?? []) {
      const k = new Date(`${c.startDate}T00:00:00Z`).toLocaleString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    return [...m.entries()];
  }, [data]);
  const st = data?.status;

  return (
    <div>
      <PageHeader icon={<CalendarDays className="h-7 w-7" />} title="Competition Calendar" subtitle="Upcoming events from the World Archery public competition calendar." actions={<DataBadge type="synced" />} />
      <div className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-3 text-xs text-emerald-100/90">
        Synchronised from World Archery’s public calendar {st?.lastSuccessAt ? <>— last verified <strong>{relTime(st.lastSuccessAt)}</strong> ({new Date(st.lastSuccessAt).toLocaleString()})</> : '— awaiting first synchronisation'}.
        {st?.status === 'error' && <> Latest attempt failed: {st.error}.</>} Dates and venues can change; confirm on the event page before travelling.
      </div>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); }}>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" /><input className="input pl-9" placeholder="Search events (press Enter)…" value={q} onChange={(e) => setQ(e.target.value)} />
        </form>
        <select className="input sm:w-48" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option><option value="IND">India (IND)</option><option value="USA">USA</option><option value="GBR">Great Britain</option><option value="KOR">Korea</option><option value="FRA">France</option><option value="TUR">Türkiye</option><option value="CHN">China</option><option value="JPN">Japan</option><option value="GER">Germany</option><option value="ITA">Italy</option><option value="ESP">Spain</option><option value="AUS">Australia</option>
        </select>
        <button onClick={() => setMajor(!major)} className={cx('btn-ghost', major && 'border-gold-400/60 text-gold-300')}>International-level only</button>
      </div>

      {loading ? <Spinner /> : error ? <ErrorBox error={error} /> : !data.competitions.length ? (
        <Empty icon={<CalendarDays className="h-8 w-8" />} title="No events found" body={st ? 'Try clearing the filters.' : 'The calendar fills after the first successful sync with World Archery.'} />
      ) : (
        <div className="space-y-5">
          <p className="text-xs text-ink-500">Showing {data.competitions.length} of {data.total} events.</p>
          {groups.map(([month, list]) => (
            <div key={month}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-widest text-ink-400">{month}</h2>
              <div className="grid gap-2 md:grid-cols-2">
                {list.map((c: any) => (
                  <a key={c._id} href={c.url} target="_blank" rel="noopener noreferrer" className="card flex gap-3 p-3 hover:border-gold-400/30">
                    <div className="grid w-14 shrink-0 place-items-center rounded-xl bg-white/[0.05] py-1.5 text-center"><div className="font-display text-xl font-bold leading-none text-white">{Number(c.startDate.slice(8))}</div><div className="text-[10px] uppercase text-ink-400">{new Date(`${c.startDate}T00:00:00Z`).toLocaleString(undefined, { month: 'short', timeZone: 'UTC' })}</div></div>
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-sm font-semibold text-white">{c.name}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-400"><MapPin className="h-3 w-3" />{[c.venue, c.place, c.country].filter(Boolean).join(', ')}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-500">
                        <span>{fmt(c.startDate)}{c.endDate && c.endDate !== c.startDate ? ` – ${fmt(c.endDate)}` : ''}</span>
                        <span className={cx('chip normal-case', Number(c.levelCode) <= 2 ? 'bg-gold-400/20 text-gold-300' : Number(c.levelCode) <= 7 ? 'bg-sky-400/15 text-sky-300' : 'bg-white/10 text-ink-400')}>{level(c.levelCode)}</span>
                        {DISC[c.disciplineCode] && <span className="chip bg-white/10 normal-case text-ink-300">{DISC[c.disciplineCode]}</span>}
                        {c.isLive && <DataBadge type="live" />}{c.hasResults && <span className="chip bg-emerald-400/15 text-emerald-300">results</span>}
                      </div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-500" />
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
