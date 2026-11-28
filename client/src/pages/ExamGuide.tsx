import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpenCheck, ChevronDown, ClipboardCheck, Printer, RotateCcw } from 'lucide-react';
import { Card, cx, DataBadge, PageHeader } from '../components/ui';
import { Illustration } from '../components/Illustrations';

/* ───────────────────────── content (consistent with the seeded lessons & rule summaries) ───────────────────────── */
const SHOT_CYCLE = [
  { step: 'Stance', cue: 'Feet shoulder-width, straddling the shooting line; toe line points at the target (square) or front foot back 10–30° (open).', fault: 'Feet move between ends → mark foot positions.', ill: 'stance' },
  { step: 'Nock', cue: 'Arrow on the rest, nock under the nocking point, index vane away from the bow, clipped fully.', fault: 'Nocking before the shooting signal — safety violation.' },
  { step: 'Grip', cue: 'Push, don’t squeeze: pressure on the thenar pad (base of thumb), fingers relaxed, sling catches the bow.', fault: 'Tight grip → torque → left/right spread.', ill: 'grip' },
  { step: 'Hook', cue: 'Mediterranean hook: one finger above, two below; string in the first joints; back of hand flat.', fault: 'Tension in the back of the hand → poor release.', ill: 'hook' },
  { step: 'Set-up & draw', cue: 'Bow shoulder low; draw with the back (rhomboids/lower trapezius); draw forearm ends in line with the arrow.', fault: 'Raised bow shoulder, pulling with the biceps.' },
  { step: 'Anchor', cue: 'Recurve: under the chin, string on chin and nose. Barebow: corner of the mouth. Compound: jaw contact + peep aligned.', fault: 'Inconsistent anchor → vertical (high/low) spread.', ill: 'anchor' },
  { step: 'Aim & expand', cue: 'Focus on the target, let the pin float in the gold, same string alignment every shot, keep expanding through the clicker.', fault: 'Freezing the pin; changing string alignment → horizontal spread.', ill: 'aim' },
  { step: 'Release', cue: 'A relaxation, not an action: fingers stop holding while the back keeps working; hand travels back along the neck.', fault: 'Plucking (hand flies out → arrows left for a right-hander), collapsing (arrows low).', ill: 'release' },
  { step: 'Follow-through', cue: 'Bow arm stays up, bow rolls into the sling, head still; hold 1–2 seconds after the arrow lands.', fault: 'Dropping the bow arm to watch the arrow.' },
];

const DIVISIONS = [
  { name: 'Recurve', yes: 'Sight (one aiming point, no magnification), stabilisers, clicker, arrow rest & pressure button, finger tab, sling', no: 'Release aid, magnifying lens, levelling bubble in sight, any electronics' },
  { name: 'Compound', yes: 'Cams & let-off, magnifying scope with level, peep sight, hand-held mechanical release aid', no: 'Peak draw weight over 60 lb, electronics' },
  { name: 'Barebow', yes: 'Riser weights (bow must pass a 12.2 cm ring unstrung), string-walking, face-walking', no: 'Sight, stabilisers, clicker, aiming marks' },
];

const NUMBERS: [string, string][] = [
  ['Recurve outdoor', '70 m · 122 cm 10-zone face'], ['Compound outdoor', '50 m · 80 cm 6-ring (5–10) face'], ['Barebow outdoor', '50 m · 122 cm face'],
  ['Indoor', '18 m · 40 cm face (often triple-spot)'], ['Outdoor qualification', '72 arrows (12 ends of 6)'], ['Indoor qualification', '60 arrows'],
  ['End of 3 arrows', '2 minutes'], ['End of 6 arrows', '4 minutes'], ['Alternate individual match', '20 seconds per arrow'], ['Yellow light', '30 seconds remaining'],
  ['Compound max draw weight', '60 lb'], ['Barebow ring test', '12.2 cm inside diameter'], ['3 m line', 'dropped arrow inside it & reachable = not shot'],
  ['Max 72-arrow score', '720'], ['WA age classes', 'Under 18, Under 21, open, 50+'],
];

const SIGNALS: [string, string][] = [['2 blasts', 'Go to the shooting line'], ['1 blast', 'Start shooting'], ['3 blasts', 'Stop — go to score'], ['5+ blasts', 'EMERGENCY — stop immediately']];

const SCORING: [string, string][] = [
  ['Line cutter', 'Shaft touching a line → higher value.'],
  ['Colours', 'Gold 9–10 · red 7–8 · blue 5–6 · black 3–4 · white 1–2 · X = inner 10 (counts 10).'],
  ['Calling', 'Call values highest to lowest. Don’t touch arrows or face until all are recorded.'],
  ['Doubtful arrow', 'Call a judge before touching anything. The judge’s arrow-value decision is final.'],
  ['Robin Hood', 'Arrow embedded in another arrow’s nock scores the same as that arrow.'],
  ['Deflected arrow', 'Scores where it lies in the face.'],
  ['Bounce-out / pass-through', 'Scored by its identified mark on the face, following the rulebook procedure.'],
  ['Wrong target', 'Arrow in another athlete’s target = miss.'],
  ['Extra arrow / after time', 'Lose the highest-scoring arrow(s) of that end.'],
  ['Triple-spot face', 'One arrow per spot; two in one spot → only the lower counts, the other is a miss. Compound indoor 10 = small inner 10.'],
  ['6-ring face', 'Only rings 5–10 printed; outside the 5 = miss.'],
  ['Qualification ties', 'Most 10s (incl. X) → then most Xs.'],
];

const MATCHES: [string, string][] = [
  ['Recurve & barebow individual', 'Set system: up to 5 sets of 3 arrows. Win a set = 2 points, tie = 1 each. First to 6. At 5–5 → one-arrow shoot-off.'],
  ['Compound individual', 'Cumulative: 5 ends of 3 arrows (15). Higher total wins. Tie → one-arrow shoot-off.'],
  ['Recurve team (3)', 'Up to 4 sets of 6 arrows (2 each). First to 5 set points.'],
  ['Mixed team (2)', 'Up to 4 sets of 4 arrows (2 each). First to 5 set points.'],
  ['Compound team / mixed', 'Cumulative scoring.'],
  ['Shoot-off', 'Higher score wins; if equal, the arrow closest to the centre wins.'],
  ['Shooting order', 'Higher seed chooses for set 1; then the archer with the lower set score shoots first next.'],
];

const OFFICIALS: [string, string][] = [
  ['Judges', 'Apply rules, inspect equipment & field, decide arrow values (final).'],
  ['Director of Shooting (DOS)', 'Controls time, signals, order of shooting and range safety.'],
  ['Jury of Appeal', 'Hears appeals against judges’ decisions (not arrow values) — in writing, within time limits.'],
  ['Penalties', 'Loss of highest arrow(s) for extra/late/out-of-turn arrows; warnings; disqualification for serious breaches (e.g. anti-doping, non-compliant equipment).'],
  ['Score sheet', 'Check every arrow, end and running total before signing.'],
];

const SAFETY = [
  'Nock only on the shooting line, after the signal.', 'Arrow always points at the target — never up, never at people.', 'Never dry-fire.',
  'Never draw above shoulder height.', 'Walk to targets; pull arrows one at a time with nobody behind you.', 'Discard cracked arrows; replace frayed strings.',
  'Nobody shoots while someone is behind the targets.', 'Anyone may call an emergency stop.',
];

const INDIA: [string, string][] = [
  ['Federation', 'Archery Association of India (AAI), affiliated to World Archery.'],
  ['Support', 'Sports Authority of India (SAI) training centres & programmes; Khelo India Youth/University Games; National Games.'],
  ['Pathway', 'Club/academy → district → state → national championships → ranking events & selection trials → national team.'],
  ['Divisions', 'Recurve, compound and the Indian round (traditional Indian bow, no sight or stabilisers).'],
  ['Always check', 'Age cut-offs, rounds and entry rules in the official circular for each event.'],
  ['Names to know', 'Deepika Kumari & Atanu Das (recurve), Jyothi Surekha Vennam & Abhishek Verma (compound), pioneer Limba Ram.'],
];

const FITNESS: [string, string][] = [
  ['Warm-up', 'General movement (3–5 min) → dynamic mobility (arm circles, band pull-aparts) → archery-specific (band draws, close-range arrows). Long static stretches after training.'],
  ['Strength', 'Rotator cuff (shoulder stability), back (rows), core (planks). SPT = timed holds at full draw in sets.'],
  ['Endurance & volume', 'Increase arrows gradually — about 10% per week. Plan rest days.'],
  ['Balance & coordination', 'Single-leg stands, eyes-closed stance holds, aiming holds, steady breathing.'],
  ['Nutrition', 'Balanced meals; familiar food 2–3 h before competing; small snacks between ends; never try anything new on competition day.'],
  ['Hydration & caffeine', 'Sip water regularly (dehydration hurts focus). Caffeine can increase tremor — test it in training.'],
  ['Sleep & recovery', '7–9 hours for most adults (more for teens); cool down and keep rest days.'],
];
const INJURY: [string, string][] = [
  ['Common injuries', 'Shoulder strain/impingement, forearm string slap, finger blisters/numbness, elbow & wrist tendon pain, back/neck strain.'],
  ['Main causes', 'Too heavy draw weight, too much volume too soon, poor technique, missing protective gear.'],
  ['Prevention', 'Controllable draw weight, warm-up, gradual volume, rest days, arm guard + tab + chest guard, coach-corrected form. Never shoot through sharp pain.'],
  ['PRICE', 'Protect · Rest · Ice (wrapped, short periods) · Compression · Elevation — for sprains and strains.'],
  ['Arrow penetration', 'Do NOT remove the arrow. Keep it still, control bleeding, call emergency services, stop shooting.'],
  ['Heat illness', 'Shade, cool down, sip fluids; get help if symptoms persist.'],
];
const PSYCH: [string, string][] = [
  ['Concentration', 'One arrow at a time; internal focus on the feel of the shot, external focus on the aiming point; quickly bring attention back.'],
  ['Mental preparation', 'Pre-shot routine, imagery (rehearse perfect shots), positive self-talk cue words, slow breathing.'],
  ['Self-confidence', 'Built on evidence: preparation, training diary progress, successful simulation.'],
  ['Goal setting', 'Outcome (result) · performance (personal standard) · process (controllable action). Make them SMART: Specific, Measurable, Achievable, Relevant, Time-bound.'],
  ['Anxiety signs', 'Somatic: racing heart, shaky hands, sweaty palms. Cognitive: worry, doubt.'],
  ['Managing stress', 'Box breathing (4-4-4-4), progressive muscle relaxation, reframing nerves as excitement, control the controllables, simulation training, reset routine after a bad arrow.'],
  ['Optimal arousal', 'Moderate activation (inverted-U); archery usually needs a calm, controlled state.'],
  ['Sportsmanship', 'Respect opponents and officials, accept judges’ decisions, congratulate others.'],
];
const COACHING: [string, string][] = [
  ['Coach responsibilities', 'Safety; athlete welfare & safeguarding; technique; equipment fitting & tuning; training plans; competition support; ethics; own continuing education.'],
  ['At competitions', 'Coaches work from the designated coaches’ area and follow the event rules on communication and devices.'],
  ['Competition management', 'Organising committee (venue, schedule, entries, medical cover, results), Technical Delegate, DOS, judges, results team; field with correct distances & safety zones.'],
  ['Anti-doping', 'WADA Code & annual Prohibited List; NADA India. Strict liability. Beta-blockers prohibited in archery in and out of competition. TUE for genuine medical need. Supplements carry contamination risk.'],
  ['Ethics & fair play', 'Honest scoring, respect, proper appeals, no match-fixing or betting, safeguarding of young athletes.'],
];
const MAINT: [string, string][] = [
  ['String', 'Wax strands (not the centre serving); check serving & nocking point; replace when frayed; twist to adjust brace height; keep a shot-in spare.'],
  ['Bow & limbs', 'Always use a bow stringer; avoid heat & damp; tighten limb bolts, sight, clicker, button; inspect limbs for cracks or twist.'],
  ['Arrows', 'Flex-check carbon; check nocks, points, vanes; spin-test; store in a tube or quiver.'],
  ['Traditional bows', 'Longbow (long, simple, instinctive) · flatbow · horse bow (short, reflexed) · Indian bow (Indian round, traditionally bamboo). Protect wood from moisture; don’t overdraw.'],
];
const DISCIPLINES: [string, string][] = [
  ['Target & indoor', 'Known distances on flat fields or halls — see sections 2–4.'],
  ['Field', 'Course in natural terrain, patrols of archers, marked + unmarked distances, uphill/downhill shots.'],
  ['3D', 'Life-size animal targets, unmarked distances, WA scoring zones 11 · 10 · 8 · 5 (miss 0). Divisions: compound, barebow, traditional, longbow — only compound may use a sight.'],
  ['Para', 'Classes: Open (recurve 70 m / compound 50 m), W1 (impairment in ≥3 limbs, 50 m), VI (tactile sight + assistant). Approved assistive devices by classification. Paralympic sport.'],
  ['Event types', 'Individual, team (3 athletes), mixed team (1 man + 1 woman).'],
];
const ORGS: [string, string][] = [
  ['International', 'IOC (Olympics), IPC (Paralympics), World Archery (rules; Lausanne), continental associations (Europe, Asia, Americas, Africa, Oceania), WADA.'],
  ['India', 'AAI (federation), state associations, IOA (National Olympic Committee), SAI (training centres, under the Ministry of Youth Affairs & Sports), NADA India, Khelo India.'],
  ['Age classes', 'Under 18, Under 21, open, 50+.'],
  ['Youth distances', 'Recurve: U21 & open 70 m, U18 & 50+ 60 m. Compound: 50 m. Local youth events may use shorter distances.'],
];

const HISTORY: [string, string][] = [['1900', 'Olympic debut (also 1904, 1908, 1920)'], ['1931', 'FITA founded in Lwów, Poland'], ['1972', 'Return to the Olympics (Munich)'], ['1988', 'Olympic team events (Seoul)'], ['2011', 'FITA renamed World Archery'], ['Tokyo 2020', 'Mixed team debut']];

const FLASHCARDS: [string, string][] = [
  ['Arrow touches the 8/9 line?', '9 — the higher value'], ['Win a recurve set?', '2 set points (tie = 1 each)'], ['Points to win a recurve individual match?', '6'],
  ['Points to win a team or mixed-team match?', '5'], ['Compound match format?', '15 arrows cumulative'], ['Time for a 6-arrow end?', '4 minutes'],
  ['Time per arrow in alternate shooting?', '20 seconds'], ['Yellow light means?', '30 seconds left'], ['Five whistle blasts?', 'Emergency stop'],
  ['Robin Hood arrow scores?', 'Same as the arrow it is in'], ['Penalty for an extra arrow?', 'Lose the highest-scoring arrow(s)'], ['Qualification tie-break?', 'Most 10s, then most Xs'],
  ['Compound max draw weight?', '60 lb'], ['Barebow ring?', '12.2 cm'], ['Recurve outdoor distance?', '70 m on 122 cm'],
  ['Can arrow-value decisions be appealed?', 'No — the judge’s decision is final'], ['Group high → move sight?', 'Up (follow the group)'], ['Inconsistent anchor causes?', 'Vertical spread'],
  ['PRICE stands for?', 'Protect, Rest, Ice, Compression, Elevation'], ['Embedded arrow injury?', 'Don’t remove it — call emergency services'], ['SMART goals?', 'Specific, Measurable, Achievable, Relevant, Time-bound'],
  ['Box breathing?', 'Inhale 4 · hold 4 · exhale 4 · hold 4'], ['Banned in archery at all times?', 'Beta-blockers'], ['Strict liability means?', 'You are responsible for anything in your sample'],
  ['Need a prohibited medicine?', 'Apply for a TUE'], ['WA 3D scoring zones?', '11, 10, 8, 5'], ['Para class W1?', 'Impairment in at least three limbs'],
  ['U18 recurve distance?', '60 m'], ['Safe way to string a recurve?', 'With a bow stringer'], ['Safe volume increase?', 'About 10% per week'],
];

const EXAM_TIPS = [
  'Read who / when / what penalty: many questions differ only in division (recurve vs compound) or phase (qualification vs match).',
  '“Higher value” for line cutters, “highest arrow lost” for penalties — don’t mix them up.',
  'Recurve = set points; compound = cumulative. Individual first to 6; team & mixed first to 5.',
  'If a question names a magnifier or release aid, think compound; no sight at all, think barebow.',
  'Scenario questions on safety: the safest action is almost always to stop shooting and call it.',
  'Mock exam pass mark is 80% in 15 minutes — about 45 seconds per question.',
  'Sports-science questions: the answer that protects the athlete (rest, gradual load, stop on pain, get medical help) is usually right.',
  'Anti-doping: remember strict liability, beta-blockers (archery-specific) and TUEs — and that the Prohibited List changes every year.',
];

/* ───────────────────────── UI ───────────────────────── */
function Section({ id, title, children, open, onToggle }: { id: string; title: string; children: ReactNode; open: boolean; onToggle: (id: string) => void }) {
  return (
    <Card pad={false} className="overflow-hidden print:border-0 print:shadow-none">
      <button onClick={() => onToggle(id)} aria-expanded={open} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left print:hidden">
        <h2 className="text-base font-semibold text-white sm:text-lg">{title}</h2>
        <ChevronDown className={cx('h-5 w-5 shrink-0 text-ink-400 transition', open && 'rotate-180')} />
      </button>
      <h2 className="hidden px-4 pt-3 text-lg font-semibold print:block">{title}</h2>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="border-t border-white/5 px-4 pb-4 pt-3">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

/** Two-column facts that stack on phones (no wide tables). */
function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="divide-y divide-white/5">
      {rows.map(([k, v]) => (
        <div key={k} className="grid gap-0.5 py-2 sm:grid-cols-[minmax(0,13rem)_1fr] sm:gap-4">
          <dt className="text-sm font-semibold text-gold-300">{k}</dt>
          <dd className="text-sm text-ink-200">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Flashcards() {
  const [flipped, setFlipped] = useState<Set<number>>(new Set());
  const toggle = (i: number) => setFlipped((s) => { const n = new Set(s); n.has(i) ? n.delete(i) : n.add(i); return n; });
  return (
    <>
      <div className="mb-2 flex items-center justify-between text-xs text-ink-400"><span>Tap a card to reveal the answer.</span><button className="inline-flex items-center gap-1 text-gold-300 print:hidden" onClick={() => setFlipped(new Set())}><RotateCcw className="h-3 w-3" />Reset</button></div>
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-3">
        {FLASHCARDS.map(([q, a], i) => (
          <button key={q} onClick={() => toggle(i)} className={cx('min-h-[4.5rem] rounded-xl border p-3 text-left text-sm transition', flipped.has(i) ? 'border-emerald-400/40 bg-emerald-400/10' : 'border-white/10 bg-white/[0.03] hover:border-gold-400/40')}>
            <div className="text-ink-300">{q}</div>
            <div className={cx('mt-1 font-semibold text-emerald-300 print:block', flipped.has(i) ? 'block' : 'hidden')}>{a}</div>
          </button>
        ))}
      </div>
    </>
  );
}

const SECTIONS = ['technique', 'numbers', 'scoring', 'matches', 'equipment', 'signals', 'officials', 'safety', 'india', 'history',
  'fitness', 'injury', 'psych', 'coaching', 'maint', 'disciplines', 'orgs', 'flashcards', 'strategy'] as const;

export default function ExamGuide() {
  const [open, setOpen] = useState<Set<string>>(new Set(['technique']));
  const toggle = (id: string) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const all = open.size === SECTIONS.length;
  const print = () => { setOpen(new Set(SECTIONS)); setTimeout(() => window.print(), 350); };
  const p = (id: (typeof SECTIONS)[number]) => ({ id, open: open.has(id), onToggle: toggle });

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader icon={<BookOpenCheck className="h-7 w-7" />} title="Exam Guide" subtitle="The essential techniques and every must-know rule, on one page."
        actions={<>
          <button className="btn-ghost btn-sm print:hidden" onClick={() => setOpen(all ? new Set() : new Set(SECTIONS))}>{all ? 'Collapse all' : 'Expand all'}</button>
          <button className="btn-ghost btn-sm print:hidden" onClick={print}><Printer className="h-3.5 w-3.5" />Print / PDF</button>
        </>} />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink-400"><DataBadge type="educational" /> Summarised from the ArcheryVerse lessons. Confirm competition-critical rules in the current official rulebook.</div>

      <div className="space-y-3">
        <Section title="1 · The shot cycle — key techniques" {...p('technique')}>
          <ol className="space-y-3">
            {SHOT_CYCLE.map((s, i) => (
              <li key={s.step} className="rounded-xl bg-white/[0.03] p-3">
                <div className="flex items-start gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gold-400 text-xs font-bold text-navy-950">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{s.step}</div>
                    <p className="mt-0.5 text-sm text-ink-200">{s.cue}</p>
                    <p className="mt-1 text-xs text-orange-200/90"><span className="font-semibold">Common fault:</span> {s.fault}</p>
                  </div>
                </div>
                {s.ill && <details className="mt-2 print:hidden"><summary className="cursor-pointer text-xs font-semibold text-gold-300">Show diagram</summary><div className="mt-2 rounded-lg bg-navy-900 p-2"><Illustration k={s.ill} /></div></details>}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-ink-400"><strong className="text-ink-200">Diagnosing groups:</strong> tight group off-centre → move the sight <em>toward</em> the group. Vertical spread → anchor, bow-arm height, release. Horizontal spread → grip torque, string alignment, wind.</p>
        </Section>

        <Section title="2 · Numbers to memorise" {...p('numbers')}><Facts rows={NUMBERS} /></Section>
        <Section title="3 · Scoring rules" {...p('scoring')}><Facts rows={SCORING} /></Section>
        <Section title="4 · Match formats" {...p('matches')}><Facts rows={MATCHES} /></Section>

        <Section title="5 · Equipment by division" {...p('equipment')}>
          <div className="grid gap-2 md:grid-cols-3">
            {DIVISIONS.map((d) => (
              <div key={d.name} className="rounded-xl bg-white/[0.03] p-3 text-sm">
                <div className="mb-1 font-semibold text-white">{d.name}</div>
                <div className="text-emerald-300">✓ <span className="text-ink-200">{d.yes}</span></div>
                <div className="mt-1 text-red-300">✗ <span className="text-ink-200">{d.no}</span></div>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-400">All divisions: no electronic devices on the bow; arrows identical in specification and marked with the athlete’s name/initials; equipment is inspected by judges.</p>
        </Section>

        <Section title="6 · Whistle & light signals" {...p('signals')}>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
            {SIGNALS.map(([b, m], i) => <div key={b} className={cx('rounded-xl p-3', i === 3 ? 'bg-red-500/15' : 'bg-white/[0.03]')}><div className={cx('font-display text-lg font-bold', i === 3 ? 'text-red-300' : 'text-gold-300')}>{b}</div><div className="text-sm text-ink-200">{m}</div></div>)}
          </div>
          <p className="mt-2 text-sm text-ink-300">Lights: <strong className="text-red-300">red</strong> = stop/to the line · <strong className="text-emerald-300">green</strong> = shoot · <strong className="text-gold-300">yellow</strong> = 30 seconds left.</p>
        </Section>

        <Section title="7 · Officials, appeals & penalties" {...p('officials')}><Facts rows={OFFICIALS} /></Section>
        <Section title="8 · Safety rules" {...p('safety')}><ul className="prose-av text-sm">{SAFETY.map((s) => <li key={s}>{s}</li>)}</ul></Section>
        <Section title="9 · Archery in India" {...p('india')}><Facts rows={INDIA} /></Section>
        <Section title="10 · History timeline" {...p('history')}><Facts rows={HISTORY} /></Section>
        <Section title="11 · Fitness, nutrition & recovery" {...p('fitness')}><Facts rows={FITNESS} /></Section>
        <Section title="12 · Injury prevention & first aid" {...p('injury')}><Facts rows={INJURY} /><p className="mt-2 text-xs text-ink-500">General information, not medical advice.</p></Section>
        <Section title="13 · Sports psychology" {...p('psych')}><Facts rows={PSYCH} /></Section>
        <Section title="14 · Coaching, anti-doping & ethics" {...p('coaching')}><Facts rows={COACHING} /><p className="mt-2 text-xs text-ink-500">The Prohibited List changes every year — check wada-ama.org and NADA India.</p></Section>
        <Section title="15 · Equipment maintenance & traditional bows" {...p('maint')}><Facts rows={MAINT} /></Section>
        <Section title="16 · Competition types: field, 3D & para" {...p('disciplines')}><Facts rows={DISCIPLINES} /></Section>
        <Section title="17 · Organisations & age groups" {...p('orgs')}><Facts rows={ORGS} /></Section>
        <Section title="18 · Quick-recall flashcards" {...p('flashcards')}><Flashcards /></Section>
        <Section title="19 · Exam strategy" {...p('strategy')}><ul className="prose-av text-sm">{EXAM_TIPS.map((t) => <li key={t}>{t}</li>)}</ul></Section>
      </div>

      <Card className="mt-4 border-gold-400/30 print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="font-semibold text-white">Ready to test yourself?</div><div className="text-sm text-ink-400">20 questions · 15 minutes · 80% to pass — earns the Rule Expert badge.</div></div>
          <div className="flex flex-col gap-2 min-[420px]:flex-row">
            <Link to="/quiz?mode=mock" className="btn-gold"><ClipboardCheck className="h-4 w-4" />Rules mock exam</Link>
            <Link to="/quiz?mode=weak" className="btn-ghost">Revise weak areas</Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
