import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, CheckCircle2, Crosshair, HardHat, LibraryBig, Lock, Search, Wrench } from 'lucide-react';
import { useApi } from '../lib/hooks';
import { Card, cx, DataBadge, ErrorBox, PageHeader, Spinner, Tabs } from '../components/ui';
import { ArrowDiagram, CompoundDiagram, Illustration, RecurveDiagram, RECURVE_PARTS } from '../components/Illustrations';

const CATS = [
  { value: 'all', label: 'All lessons' }, { value: 'general', label: 'Foundations' }, { value: 'equipment', label: 'Equipment' }, { value: 'safety', label: 'Safety' },
  { value: 'technique', label: 'Technique' }, { value: 'scoring', label: 'Scoring' }, { value: 'rules-international', label: 'International rules' },
  { value: 'rules-india', label: 'India' }, { value: 'competition', label: 'Competition' }, { value: 'fitness', label: 'Fitness' }, { value: 'psychology', label: 'Psychology' },
  { value: 'coaching', label: 'Coaching & ethics' }, { value: 'glossary', label: 'Glossary' },
] as const;

const PART_INFO: Record<string, string> = {
  riser: 'The central handle — usually machined aluminium or carbon. Limbs bolt into the limb pockets; the sight, rest, button, clicker and stabilisers mount on it.',
  limb: 'Upper and lower limbs store the energy of the draw. They are rated in pounds at a 28-inch draw. Swap limbs to increase draw weight as you get stronger.',
  string: 'Usually made of high-modulus fibres with a served centre. It carries the nocking point. Replace when strands fray.',
  rest: 'The arrow rest supports the arrow; the pressure button (plunger) just behind it gives adjustable sideways support and is a key tuning tool.',
  clicker: 'A thin blade that the arrow point slides under. When you reach full draw length it clicks against the riser — the signal for a clean release.',
  sight: 'Holds the aperture (pin or ring) used to aim. Adjusted vertically for distance and horizontally for windage. Recurve sights may not magnify.',
  stabiliser: 'The long rod and side rods add mass away from the grip, reducing torque and steadying the bow through the release.',
};
const SHOT_CYCLE = [
  ['Stance', 'stance'], ['Nock', 'drawing'], ['Hook & grip', 'grip'], ['Set-up & draw', 'drawing'], ['Anchor', 'anchoring'], ['Aim & expand', 'aiming'], ['Release', 'release'], ['Follow-through', 'follow-through'],
];

export default function Library() {
  const { category = 'all' } = useParams();
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const tab = (sp.get('tab') === 'glossary' ? 'glossary' : category) as string;
  const { data, error, loading } = useApi<any>('/learn/library');
  const gl = useApi<any>(tab === 'glossary' ? '/learn/glossary' : null, [tab]);
  const [q, setQ] = useState('');
  const [part, setPart] = useState('riser');

  const lessons = useMemo(() => (data?.lessons ?? []).filter((l: any) => tab === 'all' || l.category === tab), [data, tab]);
  const icon = tab === 'equipment' ? <Wrench className="h-7 w-7" /> : tab === 'safety' ? <HardHat className="h-7 w-7" /> : tab === 'technique' ? <Crosshair className="h-7 w-7" /> : <LibraryBig className="h-7 w-7" />;
  const title = tab === 'equipment' ? 'Equipment Learning' : tab === 'safety' ? 'Safety Training' : tab === 'technique' ? 'Shooting Techniques' : 'Knowledge Library';

  return (
    <div>
      <PageHeader icon={icon} title={title} subtitle="Read any lesson here. XP and completion come from your roadmap quizzes." />
      <Tabs value={tab} onChange={(v) => nav(v === 'all' ? '/library' : v === 'glossary' ? '/library?tab=glossary' : `/library/${v}`)} tabs={CATS.map((c) => ({ value: c.value, label: c.label }))} />

      {tab === 'equipment' && (
        <div className="mb-5 grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="mb-1 font-semibold text-white">Interactive recurve explorer</h2>
            <p className="mb-3 text-xs text-ink-400">Tap a part of the bow or a label below.</p>
            <div className="grid place-items-center rounded-xl bg-navy-900 p-2"><RecurveDiagram highlight={part} onPick={setPart} labels /></div>
            <div className="mt-3 flex flex-wrap gap-1.5">{RECURVE_PARTS.map((p) => <button key={p.id} onClick={() => setPart(p.id)} className={cx('chip-btn', part === p.id ? 'bg-gold-400 text-navy-950' : 'bg-white/10 text-ink-300')}>{p.label}</button>)}</div>
            <p className="mt-3 text-sm text-ink-300">{PART_INFO[part]}</p>
          </Card>
          <div className="grid gap-4">
            <Card><h2 className="mb-2 font-semibold text-white">Arrow anatomy</h2><div className="rounded-xl bg-navy-900 p-3"><ArrowDiagram /></div><p className="mt-2 text-sm text-ink-400">Point · shaft (spine = stiffness) · fletching · nock. Match spine to your draw weight and length.</p></Card>
            <Card><h2 className="mb-2 font-semibold text-white">Compound bow</h2><div className="grid place-items-center rounded-xl bg-navy-900 p-3"><CompoundDiagram size={240} /></div><p className="mt-2 text-sm text-ink-400">Cams give let-off at full draw; a peep sight and magnifying scope are allowed; released with a mechanical release aid.</p></Card>
          </div>
        </div>
      )}
      {tab === 'safety' && (
        <div className="mb-5 grid gap-4 lg:grid-cols-2">
          <Card><h2 className="mb-2 font-semibold text-white">Whistle signals</h2><Illustration k="whistle" /></Card>
          <Card>
            <h2 className="mb-2 font-semibold text-white">The golden rules</h2>
            <ul className="prose-av">
              <li>Nock only on the shooting line, after the signal.</li><li>Arrows always point at the target — never up, never at people.</li>
              <li>Never dry-fire a bow.</li><li>Never draw above shoulder height.</li><li>Walk to the targets; pull arrows one at a time with nobody behind you.</li>
              <li>Inspect strings, limbs and arrows before every session.</li><li>Anyone may call an emergency stop.</li>
            </ul>
            <Link to="/quiz?topic=safety" className="btn-ghost btn-sm mt-2">Practise safety scenarios</Link>
          </Card>
          <Card className="lg:col-span-2"><h2 className="mb-2 font-semibold text-white">Range layout</h2><Illustration k="range" /></Card>
        </div>
      )}
      {tab === 'technique' && (
        <Card className="mb-5">
          <h2 className="mb-3 font-semibold text-white">The shot cycle</h2>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SHOT_CYCLE.map(([name, slug], i) => (
              <li key={name}><Link to={`/learn/${slug}`} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm hover:border-gold-400/40"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-400/15 text-xs font-bold text-gold-300">{i + 1}</span><span className="font-medium text-white">{name}</span></Link></li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-ink-500">Learn physical form with a qualified coach — use these lessons to understand what you are practising and why.</p>
        </Card>
      )}

      {tab === 'glossary' ? (
        gl.loading ? <Spinner /> : gl.error ? <ErrorBox error={gl.error} /> : (
          <div>
            <div className="relative mb-4"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" /><input className="input pl-9" placeholder="Search terms…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            <div className="grid gap-2 sm:grid-cols-2">
              {gl.data.terms.filter((t: any) => !q || `${t.term} ${t.definition}`.toLowerCase().includes(q.toLowerCase())).map((t: any) => (
                <Card key={t.term} className="p-4"><div className="font-semibold text-gold-300">{t.term}</div><div className="mt-0.5 text-sm text-ink-300">{t.definition}</div></Card>
              ))}
            </div>
          </div>
        )
      ) : loading ? <Spinner /> : error ? <ErrorBox error={error} /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lessons.map((l: any) => (
            <Link key={l.slug} to={`/learn/${l.slug}`} className="card group flex flex-col p-4 transition hover:border-gold-400/30">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-widest text-ink-500">{l.level}</span>
                {l.status === 'completed' ? <CheckCircle2 className="h-4 w-4 text-emerald-300" /> : l.status === 'locked' ? <Lock className="h-4 w-4 text-ink-500" /> : <BookOpen className="h-4 w-4 text-gold-300" />}
              </div>
              <div className="font-semibold text-white group-hover:text-gold-200">{l.title}</div>
              <div className="mt-1 line-clamp-2 flex-1 text-sm text-ink-400">{l.summary}</div>
              <div className="mt-3 flex items-center justify-between text-xs text-ink-500"><span>{l.minutes} min</span><DataBadge type="educational" /></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
