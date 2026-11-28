import { type SeedLesson, IN_NOTE, WA_NOTE, WA_SRC } from './types.js';

const IN_SRC = { name: 'Archery in India — educational overview', url: 'https://www.indianarchery.info/' };

export const EXPERT: SeedLesson[] = [
  {
    slug: 'olympic-formats', moduleSlug: 'expert', order: 1, category: 'competition', minutes: 7, illustration: 'bracket',
    title: 'Olympic Competition Formats', summary: 'How Olympic recurve archery is structured from ranking round to medals.',
    sections: [
      { heading: 'The five events', body: 'The recent Olympic archery programme has five recurve events: **men’s individual, women’s individual, men’s team, women’s team and mixed team**. Quotas limit the number of archers per country, and qualification places are earned at designated qualification tournaments.' },
      { heading: 'Ranking round', body: 'Every archer shoots a **72-arrow ranking round at 70 m**. The result seeds the individual bracket (e.g. 1 vs 64, 2 vs 63…) and the combined scores of team members seed the team and mixed team brackets. A strong ranking round earns an easier path and the later shooting position.' },
      { heading: 'Individual and team matches', body: '- **Individual**: set system, 5 sets of 3 arrows, first to 6 set points; single-arrow shoot-off at 5–5.\n- **Team** (3 archers): up to **4 sets of 6 arrows** (2 per archer), first to **5 set points**; tie at 4–4 goes to a shoot-off of one arrow per archer.\n- **Mixed team** (1 man + 1 woman): up to **4 sets of 4 arrows** (2 per archer), first to 5 set points.' },
      { heading: 'Finals stage', body: 'Finals are shot on a dedicated field with spectators, often in alternating format with shot clocks, live scoring and broadcasts. Archers must handle walk-ins, introductions and changing wind — reasons why elite athletes rehearse finals procedures in training.' },
    ],
    keyPoints: ['Five recurve events.', '72-arrow ranking round at 70 m seeds the brackets.', 'Individual: first to 6 set points.', 'Team: 4 sets of 6 arrows, first to 5.', 'Mixed team: 4 sets of 4 arrows, first to 5.'],
    practicalExample: { title: 'Seeding matters', body: 'Ranking 1st means facing the 64th seed in the first round and avoiding other top seeds until late rounds. Ranking 33rd means facing the 32nd seed — a much tougher opening match.' },
    sourceNote: `${WA_NOTE} Olympic formats are set per Games and can change between editions.`,
    questions: [
      { id: 'olym-1', type: 'mcq', prompt: 'Which bow type is used in Olympic archery?', options: ['Compound', 'Recurve', 'Barebow', 'Longbow'], answer: 1, explanation: 'The Olympic archery programme is recurve.' },
      { id: 'olym-2', type: 'rule', prompt: 'How many arrows are shot in the Olympic ranking round?', options: ['36', '60', '72', '90'], answer: 2, explanation: 'The ranking round is 72 arrows at 70 m.', source: WA_SRC },
      { id: 'olym-3', type: 'rule', prompt: 'In a recurve team match, how many set points are needed to win?', options: ['4', '5', '6', '7'], answer: 1, explanation: 'Team and mixed team matches are first to 5 set points.', source: WA_SRC },
      { id: 'olym-4', type: 'rule', prompt: 'How many arrows does a mixed team shoot per set?', options: ['3', '4', '6', '8'], answer: 1, explanation: 'Mixed teams shoot 4 arrows per set — 2 per archer.', source: WA_SRC },
      { id: 'olym-5', type: 'mcq', prompt: 'What does the ranking round primarily determine?', options: ['Medals directly', 'Seeding in the elimination brackets', 'Equipment checks', 'Time limits'], answer: 1, explanation: 'Ranking-round scores seed the individual and team brackets.' },
    ],
  },
  {
    slug: 'international-rules', moduleSlug: 'expert', order: 2, category: 'rules-international', minutes: 8, illustration: 'range',
    title: 'International Rules in Depth', summary: 'Structure of the World Archery rulebook and the rules most often tested.',
    sections: [
      { heading: 'How the rulebook is organised', body: 'World Archery publishes its rules as a series of **books**: constitution and by-laws; event organisation; **target archery**; field and 3D; para archery; and others. Target archery rules cover athlete equipment, shooting, order of shooting and time control, scoring, control of shooting and safety, and team events. Rules are amended by **Congress** and the councils; always check the **current edition and its effective date**.' },
      { heading: 'Rules most often tested', body: '- **Line cutter**: shaft touching a line scores the higher value.\n- **Arrow values may not be touched** before scoring is complete; a doubtful value is decided by a judge.\n- **Extra arrows / after time**: lose the highest-scoring arrow(s).\n- **Equipment failure**: an athlete may be given extra time to repair or replace equipment in qualification, within strict limits set by the rulebook; in matches time allowances are far more limited.\n- **Shooting line**: straddle the line or both feet on it.' },
      { heading: 'Athlete conduct', body: 'Dress code, anti-doping (World Anti-Doping Code), use of electronic devices on the field, coaching from the coach box, and sportsmanship are all regulated. Unsportsmanlike behaviour can lead to disqualification.' },
      { heading: 'Reading a rule well', body: 'When studying a rule, ask: *Who* does it apply to (division/age class)? *When* does it apply (qualification vs match)? *What* is the penalty? Many exam questions differ only in these details — for example, time allowances in qualification compared with matches.' },
    ],
    keyPoints: ['Rules are organised into books; target archery has its own book.', 'Check current edition and effective date.', 'Know line cutters, untouched arrows, extra-arrow penalties.', 'Ask who/when/what penalty when reading a rule.'],
    practicalExample: { title: 'Exam-style question', body: '“During qualification an athlete’s string breaks mid-end.” The answer depends on the phase: in qualification the rulebook provides a procedure and limited extra time to make up arrows; in a match the allowance is very different. Read the phase carefully.' },
    sourceNote: WA_NOTE,
    questions: [
      { id: 'intl-1', type: 'rule', prompt: 'Who decides a disputed arrow value at the target?', options: ['The athlete with the higher score', 'A judge', 'The coach', 'The Director of Shooting'], answer: 1, explanation: 'Doubtful arrow values are decided by a judge before arrows are touched.', source: WA_SRC },
      { id: 'intl-2', type: 'truefalse', prompt: 'Rulebook amendments can change between seasons, so you should check the current edition’s effective date.', answer: true, explanation: 'World Archery rules are periodically amended; effective dates matter.', source: WA_SRC },
      { id: 'intl-3', type: 'rule', prompt: 'What is the penalty for an arrow shot after the time limit in an end?', options: ['Warning only', 'The highest-scoring arrow(s) of that end are lost', 'Disqualification', 'Two-point deduction from total'], answer: 1, explanation: 'Arrows shot outside time cost the highest-value arrow(s) of the end.', source: WA_SRC },
      { id: 'intl-4', type: 'mcq', prompt: 'Which global code governs anti-doping in archery?', options: ['The FIFA code', 'The World Anti-Doping Code', 'No code applies', 'Each club’s own code'], answer: 1, explanation: 'Archery follows the World Anti-Doping Code.' },
      { id: 'intl-5', type: 'scenario', prompt: 'A question asks about time allowance for equipment failure. What must you check first?', options: ['The athlete’s age', 'Whether it happened in qualification or in a match', 'The target colour', 'The weather'], answer: 1, explanation: 'Equipment-failure allowances differ between qualification and matches.' },
    ],
  },
  {
    slug: 'indian-competition-system', moduleSlug: 'expert', order: 3, category: 'rules-india', minutes: 8, illustration: 'podium',
    title: 'The Indian Competition System', summary: 'How archery is organised in India — federation, pathway, divisions and major events.',
    sections: [
      { heading: 'Governance', body: 'Archery in India is governed by the **Archery Association of India (AAI)**, the national federation affiliated to World Archery and to World Archery Asia. State archery associations run competitions within each state. Government bodies such as the **Sports Authority of India (SAI)** support training centres, coaching and athlete programmes. National competitions apply World Archery rules with national technical regulations where needed.' },
      { heading: 'The competition pathway', body: 'A typical pathway: **club/academy → district → state championship → national championship → national ranking & selection trials → national team**. National championships are held for different age groups (commonly sub-junior/cadet, junior and senior), each with its own eligibility rules announced in the federation’s circulars. Multi-sport events such as the **National Games**, **Khelo India Youth Games** and **Khelo India University Games** offer further competition and talent identification.' },
      { heading: 'Divisions in India', body: 'Indian competitions feature the international **recurve** and **compound** divisions and also the **Indian round**, shot with a traditional **Indian bow** (a simple bow without sights or stabilisers). The Indian round preserves the country’s traditional archery heritage and is a major entry point for young archers in many states.' },
      { heading: 'Indian archery on the world stage', body: 'Indian archers have won major international medals, especially at the **World Cups**, **World Championships** and **Asian Games**, in both recurve and compound. Well-known names include recurve archers **Deepika Kumari** and **Atanu Das**, compound archers **Jyothi Surekha Vennam** and **Abhishek Verma**, and pioneer **Limba Ram**.' },
    ],
    keyPoints: ['AAI is the national federation, affiliated to World Archery.', 'Pathway: district → state → national → selection trials.', 'Divisions: recurve, compound and the Indian round.', 'Check AAI circulars for formats, age groups and selection criteria.'],
    practicalExample: { title: 'Planning a season', body: 'A junior recurve archer in a state academy plans: state championship (selection to the state team) → junior nationals → national ranking events. The athlete checks the federation circular for each event’s age cut-off, round, and entry deadlines before registering.' },
    sourceNote: IN_NOTE,
    questions: [
      { id: 'india-1', type: 'mcq', prompt: 'What is the national federation for archery in India?', options: ['Sports Authority of India', 'Archery Association of India', 'Indian Olympic Association only', 'Khelo India'], answer: 1, explanation: 'The Archery Association of India (AAI) is the national federation.', source: IN_SRC },
      { id: 'india-2', type: 'mcq', prompt: 'Which division is a distinctive part of Indian national competitions?', options: ['Ski archery', 'The Indian round with a traditional Indian bow', 'Crossbow', 'Flight archery'], answer: 1, explanation: 'The Indian round, using a traditional Indian bow, is part of Indian national competitions.', source: IN_SRC },
      { id: 'india-3', type: 'mcq', prompt: 'What is the usual order of the Indian competition pathway?', options: ['National → state → district', 'District → state → national → selection trials', 'Olympics → national → state', 'Selection trials → district'], answer: 1, explanation: 'Athletes progress from district to state to national level and then selection trials.', source: IN_SRC },
      { id: 'india-4', type: 'truefalse', prompt: 'National age-group eligibility and formats should be checked in the federation’s official circulars for each season.', answer: true, explanation: 'Formats and cut-offs are announced per event/season.', source: IN_SRC },
      { id: 'india-5', type: 'match', prompt: 'Match the Indian archer to their division.', answer: 'pairs', pairs: [{ left: 'Deepika Kumari', right: 'Recurve' }, { left: 'Jyothi Surekha Vennam', right: 'Compound' }, { left: 'Atanu Das', right: 'Recurve' }, { left: 'Abhishek Verma', right: 'Compound' }], explanation: 'Deepika Kumari and Atanu Das are recurve archers; Jyothi Surekha Vennam and Abhishek Verma shoot compound.' },
    ],
  },
  {
    slug: 'judge-responsibilities', moduleSlug: 'expert', order: 4, category: 'competition', questionTopic: 'rules-international', minutes: 6, illustration: 'range',
    title: 'Judge Responsibilities', summary: 'What judges and the Director of Shooting do — and why their decisions matter.',
    sections: [
      { heading: 'The officials', body: '- **Judges** (led by a Chairperson of Judges) ensure the rules are applied: equipment inspection, field layout checks, monitoring the shooting line, and deciding arrow values and rule questions.\n- The **Director of Shooting (DOS)** controls the timing, signals and order of shooting, and is responsible for safety on the field.\n- A **Technical Delegate** oversees preparations at major events, and a **Jury of Appeal** hears appeals.' },
      { heading: 'Before the competition', body: 'Judges check distances and target alignment, the height of target centres, face sizes, shooting and waiting lines, and the safety zones around the field. They conduct **equipment inspection** of every athlete’s bow and arrows.' },
      { heading: 'During shooting', body: 'Judges watch for foot faults, arrows shot outside time, unsafe behaviour and equipment problems. They are called to the target for **doubtful arrow values** and they verify scores. A judge’s decision on an arrow value is **final**.' },
      { heading: 'Becoming a judge', body: 'National federations train and certify judges at national level; World Archery certifies international and continental judges through courses and examinations. Many archers become judges to stay involved in the sport — studying for a judge exam is also the best way to master the rules.' },
    ],
    keyPoints: ['Judges apply the rules and decide arrow values.', 'The DOS controls time, signals and range safety.', 'Arrow-value decisions by a judge are final.', 'Jury of Appeal hears appeals against other decisions.'],
    practicalExample: { title: 'A call to the target', body: 'At the target, archers disagree about an arrow on the 9/10 line. The athlete raises a hand; a judge arrives, inspects with a magnifier if needed, and declares “10”. The scorer records it, and the decision is final — no appeal is possible on arrow values.' },
    sourceNote: WA_NOTE,
    questions: [
      { id: 'judge-1', type: 'mcq', prompt: 'Who controls time signals and range safety during shooting?', options: ['Chairperson of Judges', 'Director of Shooting', 'Team managers', 'Jury of Appeal'], answer: 1, explanation: 'The Director of Shooting controls timing, signals and safety on the field.', source: WA_SRC },
      { id: 'judge-2', type: 'truefalse', prompt: 'A judge’s decision on the value of an arrow can be appealed to the Jury of Appeal.', answer: false, explanation: 'Judges’ decisions on arrow values are final.', source: WA_SRC },
      { id: 'judge-3', type: 'mcq', prompt: 'Which task is performed by judges before competition?', options: ['Selecting teams', 'Equipment inspection and field checks', 'Selling tickets', 'Coaching athletes'], answer: 1, explanation: 'Judges inspect equipment and check the field layout.', source: WA_SRC },
      { id: 'judge-4', type: 'mcq', prompt: 'Which body hears appeals against judges’ decisions (other than arrow values)?', options: ['The DOS', 'The Jury of Appeal', 'The scorers', 'The athletes’ committee'], answer: 1, explanation: 'Appeals go to the Jury of Appeal.', source: WA_SRC },
      { id: 'judge-5', type: 'scenario', prompt: 'You see an athlete step forward over the shooting line while shooting. Who acts on this?', options: ['Nobody', 'A judge', 'The opponent', 'A spectator'], answer: 1, explanation: 'Judges monitor the shooting line and apply the rules.' },
    ],
  },
  {
    slug: 'appeals-and-penalties', moduleSlug: 'expert', order: 5, category: 'rules-international', minutes: 6, illustration: 'scale',
    title: 'Appeals & Penalties', summary: 'Warnings, arrow penalties, disqualification and the appeal process.',
    sections: [
      { heading: 'Types of penalty', body: '- **Loss of arrow value(s)** — e.g. the highest-scoring arrow(s) for shooting extra arrows, shooting before/after the time signal, or shooting out of turn in alternate matches.\n- **Warnings** — for minor infringements; repeated infringements can lead to further sanctions under the rulebook.\n- **Disqualification** — for serious breaches such as using non-compliant equipment knowingly, anti-doping violations, or unsportsmanlike conduct.' },
      { heading: 'Questions and appeals', body: '1. Questions about scores (other than arrow values) must be raised **before arrows are withdrawn** or within the deadlines in the rulebook.\n2. Appeals against a judge’s decision go to the **Jury of Appeal**, usually **in writing** and within a **set time limit** after the incident.\n3. Arrow-value decisions by a judge are **final**.\nThe exact deadlines and procedures are defined in the current rulebook and the event’s technical handbook.' },
      { heading: 'Protecting yourself', body: 'Check and **sign your score sheet** carefully: once signed, totals are generally accepted as recorded. Keep your equipment compliant and carry spares inspected at equipment check. Know the timing rules so you never lose an arrow to a clock penalty.' },
    ],
    keyPoints: ['Common penalty: loss of the highest-scoring arrow(s).', 'Serious breaches can mean disqualification.', 'Appeals go to the Jury of Appeal, in writing and on time.', 'Arrow values decided by a judge are final.', 'Check your score sheet before signing.'],
    practicalExample: { title: 'A scoring error', body: 'After the round an athlete notices the running total on the sheet is wrong by 10 points, but the individual arrow values are correct. Raise it immediately with the officials — addition errors can be corrected per the rulebook, but the timing matters. Prevention: verify every end total at the target.' },
    sourceNote: WA_NOTE,
    questions: [
      { id: 'appeal-1', type: 'rule', prompt: 'Where are appeals against judges’ decisions (other than arrow values) heard?', options: ['By the Director of Shooting', 'By the Jury of Appeal', 'By the opposing coach', 'By a public vote'], answer: 1, explanation: 'The Jury of Appeal hears appeals.', source: WA_SRC },
      { id: 'appeal-2', type: 'rule', prompt: 'What is the usual penalty for shooting out of turn in an alternate-shooting match?', options: ['A warning only', 'Loss of the highest-scoring arrow of the end', 'Immediate disqualification', 'No penalty'], answer: 1, explanation: 'Shooting out of turn typically costs the highest-value arrow.', source: WA_SRC },
      { id: 'appeal-3', type: 'truefalse', prompt: 'Appeals are typically required to be made in writing within a set time limit.', answer: true, explanation: 'Appeals are made in writing within deadlines set by the rules.', source: WA_SRC },
      { id: 'appeal-4', type: 'mcq', prompt: 'Which offence is most likely to lead to disqualification?', options: ['Calling arrows in descending order', 'An anti-doping rule violation', 'Using a bow sling', 'Asking a judge to check a line cutter'], answer: 1, explanation: 'Anti-doping violations are serious breaches leading to disqualification and sanctions.' },
      { id: 'appeal-5', type: 'scenario', prompt: 'Before signing your score sheet, what should you do?', options: ['Sign quickly', 'Check arrow values, end totals and running totals', 'Let your coach sign', 'Leave it blank'], answer: 1, explanation: 'Verify your sheet carefully — signed totals are generally accepted as recorded.' },
    ],
  },
  {
    slug: 'competition-preparation', moduleSlug: 'expert', order: 6, category: 'competition', minutes: 7, illustration: 'podium',
    title: 'Competition Preparation', summary: 'Planning, routines, equipment checklists and mental skills for tournament day.',
    sections: [
      { heading: 'Plan the season', body: 'Build training in phases: a **general preparation** phase (volume, strength, technique), a **specific** phase (competition rounds, timing, matches) and a **taper** before key events (reduced volume, maintained intensity). Pick a few target competitions and plan backwards from them.' },
      { heading: 'Simulate competition', body: 'Practise under real conditions: full rounds with official time limits, shot clocks for matches, set-system and shoot-off practice, and shooting in wind and rain. The **ArcheryVerse simulator** helps you rehearse scoring and timing, but real-range simulation is essential.' },
      { heading: 'Equipment checklist', body: 'Spare string (shot-in and marked), spare arrows (inspected), spare tab or release, sight marks written down, tools (Allen keys), nocks, a rain cover, sunscreen, water, food, and your shot-routine card. Arrive in time for equipment inspection and practice.' },
      { heading: 'Mental skills', body: '- **Routine**: the same process on every arrow.\n- **Breathing**: slow exhale before set-up lowers heart rate.\n- **Focus cue**: one word (e.g. “expand”) that triggers your best shot.\n- **Reset**: after a bad arrow, step back, breathe, and restart the routine — the next arrow is the only one that matters.' },
    ],
    keyPoints: ['Periodise: general → specific → taper.', 'Simulate real time limits and match formats.', 'Pack spares — especially a shot-in string.', 'Use routines, breathing and reset strategies.'],
    practicalExample: { title: 'Match-day timeline', body: '-2h arrive and check in · -1h45 equipment check · -1h15 warm-up exercises · -1h practice ends · -15 min hydrate and review routine · Start: focus on process goals, one arrow at a time.' },
    questions: [
      { id: 'prep-1', type: 'mcq', prompt: 'What is a taper?', options: ['A type of arrow', 'Reduced training volume before a key competition', 'A scoring rule', 'A stance'], answer: 1, explanation: 'Tapering reduces volume while maintaining intensity so you peak at competition.' },
      { id: 'prep-2', type: 'mcq', prompt: 'Which spare item is the most important to bring?', options: ['A second quiver colour', 'A shot-in, marked spare string', 'Extra target faces', 'A new bow you have never shot'], answer: 1, explanation: 'A pre-stretched spare string lets you recover quickly from a breakage.' },
      { id: 'prep-3', type: 'truefalse', prompt: 'After a poor arrow, the best approach is to restart your routine and focus on the next arrow.', answer: true, explanation: 'A reset routine stops one bad arrow becoming a bad end.' },
      { id: 'prep-4', type: 'mcq', prompt: 'Why practise with official time limits?', options: ['To shoot faster than needed', 'To be comfortable with the competition rhythm', 'It is required by law', 'To tire yourself out'], answer: 1, explanation: 'Familiarity with time limits reduces stress on competition day.' },
      { id: 'prep-5', type: 'mcq', prompt: 'Which is a useful mental technique before set-up?', options: ['Holding your breath for 30 s', 'A slow exhale to calm the heart rate', 'Shouting', 'Looking at the scoreboard'], answer: 1, explanation: 'Controlled breathing lowers arousal and supports a consistent routine.' },
    ],
  },
];
