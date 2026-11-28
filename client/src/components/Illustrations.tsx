import type { ReactNode } from 'react';
import { Bandage, Snowflake, Brain, ClipboardList, Dumbbell, HeartPulse, Moon, ShieldCheck, Siren, Target as TargetIcon, Users, Wind, Wrench, Droplets, type LucideIcon } from 'lucide-react';
import { FACES, zoneColour, type FaceId } from '../lib/scoring';

/* ───────────────────────── Target face ───────────────────────── */
export function TargetRings({ face = 'wa122' as FaceId, highlightValues }: { face?: FaceId; highlightValues?: number[] }) {
  const def = FACES[face];
  const rings = def.values.map((v, i) => ({ v, r: def.radii[i] })).reverse(); // outermost first
  const dim = !!highlightValues?.length;
  return (
    <g>
      {rings.map(({ v, r }) => {
        const c = zoneColour(v);
        const hl = highlightValues?.includes(v);
        return <circle key={v} cx={0} cy={0} r={r} fill={c.fill} stroke={c.line} strokeWidth={0.004} opacity={dim && !hl ? 0.25 : 1} />;
      })}
      <circle cx={0} cy={0} r={def.xRadius} fill="none" stroke={zoneColour(10).line} strokeWidth={0.003} opacity={dim && !highlightValues?.includes(10) ? 0.25 : 1} />
      <path d="M-0.012 0 H0.012 M0 -0.012 V0.012" stroke="#5a4300" strokeWidth={0.003} />
      {dim && highlightValues!.length && (() => {
        const idx = def.values.indexOf(Math.min(...highlightValues!));
        const r = def.radii[idx];
        return <circle cx={0} cy={0} r={r} fill="none" stroke="#f2c94c" strokeWidth={0.02} strokeDasharray="0.05 0.03" />;
      })()}
    </g>
  );
}

export function TargetDiagram({ highlight, face = 'wa122', size = 220 }: { highlight?: string; face?: FaceId; size?: number }) {
  const zones: Record<string, number[]> = { gold: [9, 10], red: [7, 8], blue: [5, 6], black: [3, 4], white: [1, 2] };
  return (
    <svg viewBox="-1.08 -1.08 2.16 2.16" width={size} height={size} role="img" aria-label="Target face">
      <TargetRings face={face} highlightValues={highlight ? zones[highlight] : undefined} />
    </svg>
  );
}

/* ───────────────────────── Bow anatomy ───────────────────────── */
type Part = { id: string; label: string; node: (on: boolean) => ReactNode; lx: number; ly: number; ax: number; ay: number };
const stroke = (on: boolean, base = '#8d9bbb') => (on ? '#f2c94c' : base);
const glow = (on: boolean) => (on ? { filter: 'drop-shadow(0 0 6px rgba(242,201,76,.8))' } : undefined);

export const RECURVE_PARTS: Part[] = [
  { id: 'limb', label: 'Limbs', lx: 20, ly: 40, ax: 92, ay: 70, node: (on) => <g style={glow(on)} fill="none" stroke={stroke(on, '#c7d0e4')} strokeWidth={7} strokeLinecap="round"><path d="M150 122 C 120 90, 100 60, 86 28 C 84 22, 90 18, 96 22" /><path d="M150 278 C 120 310, 100 340, 86 372 C 84 378, 90 382, 96 378" /></g> },
  { id: 'riser', label: 'Riser', lx: 186, ly: 34, ax: 160, ay: 150, node: (on) => <path style={glow(on)} d="M146 118 L162 118 C 170 150, 170 165, 160 185 L 170 200 L 160 215 C 170 235, 170 250, 162 282 L146 282 C 150 240, 152 160, 146 118 Z" fill={on ? '#f2c94c' : '#3a5a92'} stroke={stroke(on, '#6b86b8')} strokeWidth={2} /> },
  { id: 'string', label: 'String', lx: 20, ly: 200, ax: 92, ay: 200, node: (on) => <path style={glow(on)} d="M94 22 L 70 200 L 94 378" fill="none" stroke={stroke(on, '#e8ecf5')} strokeWidth={on ? 3 : 1.6} /> },
  { id: 'rest', label: 'Arrow rest & button', lx: 186, ly: 228, ax: 160, ay: 196, node: (on) => <g style={glow(on)}><rect x={155} y={193} width={10} height={5} rx={1} fill={stroke(on, '#d6dbe8')} /><circle cx={166} cy={190} r={3.4} fill={stroke(on, '#d6dbe8')} /></g> },
  { id: 'clicker', label: 'Clicker', lx: 300, ly: 162, ax: 236, ay: 184, node: (on) => <path style={glow(on)} d="M214 172 L 240 192" stroke={stroke(on, '#d6dbe8')} strokeWidth={on ? 3.5 : 2} /> },
  { id: 'sight', label: 'Sight', lx: 300, ly: 92, ax: 262, ay: 118, node: (on) => <g style={glow(on)} stroke={stroke(on, '#c7d0e4')} strokeWidth={3} fill="none"><path d="M162 150 L 230 150 L 262 120" /><circle cx={268} cy={114} r={7} strokeWidth={2.5} /><path d="M262 112 L 262 100" strokeWidth={2} /></g> },
  { id: 'stabiliser', label: 'Stabiliser (long rod)', lx: 300, ly: 262, ax: 330, ay: 230, node: (on) => <g style={glow(on)}><path d="M168 228 L 370 228" stroke={stroke(on, '#9aa9c8')} strokeWidth={5} strokeLinecap="round" /><rect x={362} y={221} width={16} height={14} rx={3} fill={stroke(on, '#9aa9c8')} /></g> },
];

export function RecurveDiagram({ highlight, labels = false, onPick, size = 360 }: { highlight?: string; labels?: boolean; onPick?: (id: string) => void; size?: number }) {
  return (
    <svg viewBox="0 0 400 400" width="100%" style={{ maxWidth: size }} role="img" aria-label="Recurve bow anatomy">
      <path d="M70 200 L 236 200" stroke="#f2c94c55" strokeWidth={2} strokeDasharray="4 3" />
      <path d="M236 200 l-8 -4 v8 z" fill="#f2c94c88" />
      {RECURVE_PARTS.map((p) => (
        <g key={p.id} onClick={onPick ? () => onPick(p.id) : undefined} style={{ cursor: onPick ? 'pointer' : undefined }}>
          {p.node(highlight === p.id)}
          {labels && (
            <g>
              <line x1={p.ax} y1={p.ay} x2={p.lx + (p.lx > 200 ? 0 : 60)} y2={p.ly - 4} stroke={highlight === p.id ? '#f2c94c' : '#56637f'} strokeWidth={1} />
              <text x={p.lx} y={p.ly} fill={highlight === p.id ? '#f2c94c' : '#b9c4dc'} fontSize={13} fontWeight={600}>{p.label}</text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

export function CompoundDiagram({ highlight, size = 340 }: { highlight?: string; size?: number }) {
  const on = (id: string) => highlight === id;
  return (
    <svg viewBox="0 0 400 400" width="100%" style={{ maxWidth: size }} role="img" aria-label="Compound bow">
      <path d="M150 120 C 140 90, 130 60, 120 40" stroke="#c7d0e4" strokeWidth={9} strokeLinecap="round" fill="none" />
      <path d="M150 280 C 140 310, 130 340, 120 360" stroke="#c7d0e4" strokeWidth={9} strokeLinecap="round" fill="none" />
      <path d="M144 112 L164 112 C 172 160, 172 240, 164 288 L144 288 C 150 240, 150 160, 144 112Z" fill="#3a5a92" stroke="#6b86b8" strokeWidth={2} />
      <g style={glow(on('cam'))}>
        <circle cx={116} cy={36} r={20} fill="none" stroke={stroke(on('cam'), '#d6dbe8')} strokeWidth={5} />
        <circle cx={116} cy={364} r={20} fill="none" stroke={stroke(on('cam'), '#d6dbe8')} strokeWidth={5} />
        <circle cx={110} cy={40} r={4} fill={stroke(on('cam'), '#d6dbe8')} /><circle cx={110} cy={360} r={4} fill={stroke(on('cam'), '#d6dbe8')} />
      </g>
      <path d="M100 30 L 100 370" stroke="#e8ecf5" strokeWidth={1.6} />
      <path d="M130 50 L 126 350 M134 52 L 130 348" stroke={stroke(on('cables'), '#6b7a99')} strokeWidth={1.4} />
      <g style={glow(on('peep'))}><circle cx={100} cy={176} r={6} fill="#0a1428" stroke={stroke(on('peep'), '#e8ecf5')} strokeWidth={3} /></g>
      <path d="M160 150 L 240 150 L 268 130" stroke="#c7d0e4" strokeWidth={3} fill="none" />
      <circle cx={276} cy={126} r={12} fill="#1b2d52" stroke={stroke(on('scope'), '#c7d0e4')} strokeWidth={3} style={glow(on('scope'))} />
      <path d="M168 228 L 350 228" stroke="#9aa9c8" strokeWidth={5} strokeLinecap="round" />
      <text x={30} y={20} fill="#8d9bbb" fontSize={12}>cams</text><text x={110} y={200} fill="#8d9bbb" fontSize={12}>peep</text><text x={290} y={118} fill="#8d9bbb" fontSize={12}>scope</text>
    </svg>
  );
}

export function ArrowDiagram({ highlight, size = 400 }: { highlight?: string; size?: number }) {
  const on = (id: string) => highlight === id;
  return (
    <svg viewBox="0 0 420 110" width="100%" style={{ maxWidth: size }} role="img" aria-label="Arrow anatomy">
      <g style={glow(on('point'))}><path d="M360 55 L 405 55 L 395 49 M405 55 L 395 61" stroke={stroke(on('point'), '#d6dbe8')} strokeWidth={4} fill="none" /><path d="M360 50 L 392 50 Q 410 55 392 60 L 360 60Z" fill={stroke(on('point'), '#b8c0d2')} /></g>
      <rect x={70} y={51} width={292} height={8} rx={4} fill={on('shaft') ? '#f2c94c' : '#26406f'} stroke="#3a5a92" style={glow(on('shaft'))} />
      <g style={glow(on('fletching'))} fill={on('fletching') ? '#f2c94c' : '#e0403a'}><path d="M80 51 L 120 51 L 96 24 L 80 24Z" /><path d="M80 59 L 120 59 L 96 86 L 80 86Z" /><path d="M82 53 L 118 53 L 98 42Z" opacity={0.7} /></g>
      <g style={glow(on('nock'))}><path d="M50 50 L 72 50 L 72 60 L 50 60 L 56 55Z" fill={stroke(on('nock'), '#f6f6f6')} /></g>
      <g fill="#8d9bbb" fontSize={12} fontWeight={600}><text x={40} y={100}>nock</text><text x={86} y={18}>fletching</text><text x={210} y={86}>shaft</text><text x={364} y={86}>point</text></g>
    </svg>
  );
}

/* ───────────────────────── Concept illustrations ───────────────────────── */
const Frame = ({ children, label, h = 200 }: { children: ReactNode; label: string; h?: number }) => (
  <svg viewBox={`0 0 400 ${h}`} width="100%" role="img" aria-label={label} className="max-h-64">{children}</svg>
);
const T = ({ x, y, children, c = '#b9c4dc', s = 12, a = 'start' }: { x: number; y: number; children: ReactNode; c?: string; s?: number; a?: 'start' | 'middle' | 'end' }) => <text x={x} y={y} fill={c} fontSize={s} fontWeight={600} textAnchor={a}>{children}</text>;

function Stance() {
  return (
    <Frame label="Square and open stance, top view">
      <line x1={20} y1={100} x2={380} y2={100} stroke="#f2c94c" strokeWidth={2} strokeDasharray="6 4" /><T x={22} y={92} c="#f2c94c">shooting line</T>
      <T x={200} y={24} a="middle" c="#8d9bbb">target ↑</T>
      {[{ cx: 110, label: 'Square', rot: 0 }, { cx: 290, label: 'Open', rot: 18 }].map((s) => (
        <g key={s.label}>
          <g transform={`rotate(${-s.rot} ${s.cx} 100)`}>
            <ellipse cx={s.cx} cy={70} rx={12} ry={24} fill="#3a5a92" stroke="#8fb0ea" />
          </g>
          <ellipse cx={s.cx} cy={130} rx={12} ry={24} fill="#3a5a92" stroke="#8fb0ea" />
          <line x1={s.cx - 40} y1={100} x2={s.cx + 40} y2={100} stroke="#e0403a" strokeWidth={0} />
          <T x={s.cx} y={186} a="middle">{s.label}</T>
        </g>
      ))}
    </Frame>
  );
}
function Grip() {
  return (
    <Frame label="Bow grip pressure point">
      <path d="M170 30 C 200 70, 205 130, 175 175 L 215 175 C 240 130, 235 70, 210 30Z" fill="#3a5a92" stroke="#6b86b8" strokeWidth={2} />
      <path d="M150 90 C 175 75, 215 80, 236 96 C 250 120, 236 150, 210 160 C 185 165, 160 150, 152 125Z" fill="#e7c3a1" opacity={0.85} />
      <circle cx={196} cy={120} r={10} fill="#f2c94c" /><circle cx={196} cy={120} r={20} fill="none" stroke="#f2c94c" strokeDasharray="3 3" />
      <T x={250} y={118} c="#f2c94c">pressure on thenar pad</T><T x={250} y={136} c="#8d9bbb">fingers relaxed</T>
      <path d="M196 120 L 110 150" stroke="#8d9bbb" strokeDasharray="4 3" /><T x={20} y={168} c="#8d9bbb">force down the forearm</T>
    </Frame>
  );
}
function Hook() {
  return (
    <Frame label="Mediterranean hook">
      <line x1={200} y1={10} x2={200} y2={190} stroke="#e8ecf5" strokeWidth={2} />
      <rect x={200} y={96} width={170} height={8} rx={4} fill="#26406f" /><path d="M192 96 h10 v8 h-10z" fill="#fff" />
      {[70, 120, 145].map((y, i) => <rect key={i} x={150} y={y - 9} width={62} height={18} rx={9} fill="#e7c3a1" stroke="#b58d6b" />)}
      <T x={20} y={74}>index (above)</T><T x={20} y={124}>middle (below)</T><T x={20} y={150}>ring (below)</T>
      <T x={240} y={130} c="#f2c94c">string in the first joints</T>
    </Frame>
  );
}
function Anchor() {
  return (
    <Frame label="Under-chin anchor">
      <path d="M140 30 C 210 20, 250 60, 250 95 L 268 110 L 252 118 C 256 130, 255 140, 245 145 C 250 160, 230 175, 200 172 L 160 180 C 130 150, 120 80, 140 30Z" fill="#1b2d52" stroke="#6b86b8" strokeWidth={2} />
      <line x1={262} y1={10} x2={226} y2={195} stroke="#e8ecf5" strokeWidth={2} />
      <circle cx={256} cy={112} r={5} fill="#f2c94c" /><circle cx={232} cy={172} r={5} fill="#f2c94c" />
      <rect x={190} y={176} width={70} height={14} rx={7} fill="#e7c3a1" />
      <T x={280} y={116} c="#f2c94c">string on nose</T><T x={280} y={176} c="#f2c94c">string on chin</T><T x={60} y={196} c="#8d9bbb">index finger under jaw</T>
    </Frame>
  );
}
function Aim() {
  return (
    <Frame label="Sight picture">
      <g transform="translate(200 100) scale(80)"><TargetRings face="wa122" /></g>
      <circle cx={200} cy={100} r={12} fill="none" stroke="#7CFC9A" strokeWidth={3} /><line x1={200} y1={112} x2={200} y2={160} stroke="#7CFC9A" strokeWidth={2} />
      <line x1={228} y1={0} x2={214} y2={200} stroke="#ffffff55" strokeWidth={6} />
      <T x={300} y={40} c="#7CFC9A">aperture on gold</T><T x={300} y={60} c="#b9c4dc">blurred string</T><T x={300} y={78} c="#b9c4dc">aligned the same</T>
    </Frame>
  );
}
function Release() {
  return (
    <Frame label="Release and follow-through">
      <line x1={50} y1={100} x2={330} y2={100} stroke="#26406f" strokeWidth={6} />
      <path d="M330 100 l-14 -7 v14z" fill="#d6dbe8" />
      <path d="M130 70 C 110 60, 80 62, 60 72" stroke="#f2c94c" strokeWidth={3} fill="none" markerEnd="url(#ah)" />
      <defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#f2c94c" /></marker></defs>
      <T x={40} y={56} c="#f2c94c">hand travels back along the neck</T>
      <T x={170} y={140} c="#b9c4dc">fingers relax · back keeps working · bow arm stays up</T>
    </Frame>
  );
}
function Range() {
  return (
    <Frame label="Range layout" h={220}>
      {[60, 140, 220, 300].map((x) => <g key={x} transform={`translate(${x + 20} 34) scale(18)`}><TargetRings face="wa122" /></g>)}
      <line x1={20} y1={70} x2={380} y2={70} stroke="#ffffff22" /><T x={20} y={84} c="#8d9bbb" s={10}>targets</T>
      <line x1={20} y1={150} x2={380} y2={150} stroke="#e0403a" strokeDasharray="5 4" /><T x={384} y={146} c="#e0403a" s={10} a="end">3 m line</T>
      <line x1={20} y1={170} x2={380} y2={170} stroke="#f2c94c" strokeWidth={3} /><T x={384} y={166} c="#f2c94c" s={10} a="end">shooting line</T>
      <line x1={20} y1={192} x2={380} y2={192} stroke="#8d9bbb" strokeDasharray="2 3" /><T x={384} y={188} c="#8d9bbb" s={10} a="end">waiting line</T>
      <line x1={20} y1={212} x2={380} y2={212} stroke="#56637f" strokeDasharray="8 6" /><T x={384} y={208} c="#56637f" s={10} a="end">equipment line</T>
    </Frame>
  );
}
function Whistle() {
  const rows = [['● ●', 'Go to the shooting line'], ['●', 'Start shooting'], ['● ● ●', 'Go to score'], ['● ● ● ● ●', 'EMERGENCY — stop']];
  return (
    <Frame label="Whistle signals">
      {rows.map(([b, t], i) => (
        <g key={i}><rect x={20} y={14 + i * 46} width={360} height={36} rx={10} fill={i === 3 ? '#e0403a22' : '#ffffff08'} stroke={i === 3 ? '#e0403a66' : '#ffffff14'} />
          <T x={36} y={38 + i * 46} c={i === 3 ? '#ff8a84' : '#f2c94c'} s={16}>{b}</T><T x={170} y={37 + i * 46}>{t}</T></g>
      ))}
    </Frame>
  );
}
function Timeline() {
  const ev = [['1900', 'Olympic debut'], ['1931', 'FITA founded'], ['1972', 'Olympic return'], ['1988', 'Team events'], ['2011', 'World Archery'], ['2021', 'Mixed team']];
  return (
    <Frame label="Archery timeline" h={140}>
      <line x1={20} y1={60} x2={380} y2={60} stroke="#3a5a92" strokeWidth={3} />
      {ev.map(([y, t], i) => { const x = 30 + i * 68; return <g key={y}><circle cx={x} cy={60} r={7} fill="#f2c94c" /><T x={x} y={44} a="middle" c="#f2c94c">{y}</T><T x={x} y={86} a="middle" s={10}>{t}</T></g>; })}
    </Frame>
  );
}
function Disciplines() {
  const items = [['🎯', 'Target'], ['🌲', 'Field'], ['🦌', '3D'], ['♿', 'Para'], ['🏹', 'Traditional']];
  return <Frame label="Archery disciplines" h={110}>{items.map(([e, t], i) => <g key={t}><text x={44 + i * 78} y={52} fontSize={34} textAnchor="middle">{e}</text><T x={44 + i * 78} y={86} a="middle">{t}</T></g>)}</Frame>;
}
function Bracket() {
  const col = (x: number, n: number, labels?: string[]) => Array.from({ length: n }, (_, i) => { const gap = 180 / n; const y = 14 + gap * i + gap / 2; return <g key={`${x}-${i}`}><rect x={x} y={y - 10} width={70} height={20} rx={6} fill="#13213f" stroke="#26406f" />{labels && <T x={x + 35} y={y + 4} a="middle" s={10}>{labels[i]}</T>}</g>; });
  return <Frame label="Elimination bracket">{col(10, 8, ['1', '8', '4', '5', '2', '7', '3', '6'])}{col(115, 4)}{col(220, 2)}<rect x={318} y={90} width={70} height={22} rx={6} fill="#f2c94c" /><T x={353} y={105} a="middle" c="#0a1428" s={11}>Gold</T></Frame>;
}
function SetSystem() {
  const sets = [[28, 27], [27, 27], [26, 29], [29, 28], [28, 28]];
  let a = 0, b = 0;
  return (
    <Frame label="Set system example">
      <T x={20} y={24} c="#8d9bbb">Set</T><T x={20} y={60}>Archer A</T><T x={20} y={96}>Archer B</T><T x={20} y={140} c="#f2c94c">Set pts</T>
      {sets.map(([x, y], i) => { if (x > y) a += 2; else if (y > x) b += 2; else { a++; b++; } return <g key={i}><T x={120 + i * 52} y={24} a="middle" c="#8d9bbb">{i + 1}</T><T x={120 + i * 52} y={60} a="middle" c={x > y ? '#f2c94c' : '#b9c4dc'}>{x}</T><T x={120 + i * 52} y={96} a="middle" c={y > x ? '#f2c94c' : '#b9c4dc'}>{y}</T><T x={120 + i * 52} y={140} a="middle" c="#f2c94c">{a}–{b}</T></g>; })}
      <T x={20} y={180} c="#7CFC9A">A wins 6–4 (first to 6 set points)</T>
    </Frame>
  );
}
function Groups() {
  const pts = [[0.05, -0.1], [0.12, -0.05], [0.08, -0.16], [0.15, -0.12], [0.02, -0.08], [0.1, -0.2]];
  return (
    <Frame label="Group analysis">
      <g transform="translate(120 100) scale(85)"><TargetRings face="wa122" />{pts.map(([x, y], i) => <circle key={i} cx={x + 0.25} cy={y - 0.25} r={0.025} fill="#0a1428" stroke="#fff" strokeWidth={0.008} />)}<circle cx={0.33} cy={-0.37} r={0.14} fill="none" stroke="#7CFC9A" strokeWidth={0.01} strokeDasharray="0.03 0.02" /></g>
      <T x={230} y={70} c="#7CFC9A">tight group = consistent</T><T x={230} y={92}>position = sight setting</T><T x={230} y={114} c="#f2c94c">move sight toward the group</T>
    </Frame>
  );
}
function Tuning() {
  return (
    <Frame label="Bare-shaft tuning">
      <g transform="translate(110 100) scale(80)"><TargetRings face="wa80" />
        {[[0, -0.05], [0.05, 0.02], [-0.03, 0.04]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.03} fill="#e0403a" stroke="#fff" strokeWidth={0.01} />)}
        {[[-0.3, 0.25], [-0.26, 0.3]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={0.03} fill="#fff" stroke="#000" strokeWidth={0.01} />)}
      </g>
      <T x={210} y={70} c="#e0403a">● fletched group</T><T x={210} y={92}>○ bare shafts low-left</T><T x={210} y={114} c="#8d9bbb">→ adjust nocking point / spine</T><T x={210} y={136} c="#8d9bbb">one change at a time</T>
    </Frame>
  );
}
function Podium() {
  return (
    <Frame label="Podium">
      <rect x={150} y={70} width={100} height={110} rx={6} fill="#f2c94c" /><rect x={40} y={110} width={100} height={70} rx={6} fill="#c7d0e4" /><rect x={260} y={130} width={100} height={50} rx={6} fill="#c98a4b" />
      <T x={200} y={130} a="middle" c="#0a1428" s={28}>1</T><T x={90} y={152} a="middle" c="#0a1428" s={24}>2</T><T x={310} y={164} a="middle" c="#0a1428" s={22}>3</T>
    </Frame>
  );
}
function Scale() {
  return (
    <Frame label="Appeals and penalties">
      <line x1={200} y1={30} x2={200} y2={170} stroke="#c7d0e4" strokeWidth={4} /><line x1={110} y1={60} x2={290} y2={60} stroke="#c7d0e4" strokeWidth={4} />
      <path d="M90 120 L 110 60 L 130 120Z M270 120 L 290 60 L 310 120Z" fill="none" stroke="#8d9bbb" /><ellipse cx={110} cy={122} rx={30} ry={6} fill="#f2c94c" /><ellipse cx={290} cy={122} rx={30} ry={6} fill="#f2c94c" />
      <rect x={160} y={170} width={80} height={12} rx={4} fill="#c7d0e4" />
    </Frame>
  );
}

/** Simple icon panels for the Athlete Development lessons. */
function Panel({ items, label }: { items: [LucideIcon, string, string][]; label: string }) {
  return (
    <div role="img" aria-label={label} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(([Icon, title, sub]) => (
        <div key={title} className="flex flex-col items-center rounded-xl bg-white/[0.04] p-3 text-center">
          <Icon className="h-7 w-7 text-gold-400" />
          <div className="mt-1.5 text-xs font-semibold text-white">{title}</div>
          <div className="text-[10px] text-ink-400">{sub}</div>
        </div>
      ))}
    </div>
  );
}

const MAP: Record<string, () => ReactNode> = {
  fitness: () => <Panel label="Fitness" items={[[HeartPulse, 'Warm-up', '10–15 min'], [Dumbbell, 'Strength', 'cuff · back · core'], [Droplets, 'Hydrate', 'sip often'], [Moon, 'Recover', '7–9 h sleep']]} />,
  firstaid: () => <Panel label="First aid" items={[[Bandage, 'Clean & cover', 'cuts, blisters'], [Snowflake, 'PRICE', 'sprains & strains'], [Siren, 'Emergency', 'never pull an embedded arrow'], [ShieldCheck, 'Prevent', 'right draw weight']]} />,
  mind: () => <Panel label="Mental skills" items={[[TargetIcon, 'Focus', 'one arrow at a time'], [Wind, 'Breathe', 'box breathing'], [Brain, 'Imagery', 'rehearse perfect shots'], [ClipboardList, 'Goals', 'SMART · process']]} />,
  coach: () => <Panel label="Coaching" items={[[ShieldCheck, 'Safety', 'first priority'], [Users, 'Welfare', 'safeguarding'], [TargetIcon, 'Technique', 'form & routine'], [ClipboardList, 'Planning', 'training & competition']]} />,
  maintenance: () => <Panel label="Equipment maintenance" items={[[Wrench, 'String', 'wax · serving · spare'], [ShieldCheck, 'Limbs', 'use a stringer'], [TargetIcon, 'Arrows', 'flex · nocks · vanes'], [Droplets, 'Storage', 'no heat or damp']]} />,
  stance: Stance, grip: Grip, hook: Hook, anchor: Anchor, aim: Aim, release: Release, range: Range, whistle: Whistle, timeline: Timeline,
  disciplines: Disciplines, bracket: Bracket, setSystem: SetSystem, groups: Groups, tuning: Tuning, podium: Podium, scale: Scale,
  target: () => <div className="grid place-items-center"><TargetDiagram /></div>,
  recurve: () => <div className="grid place-items-center"><RecurveDiagram labels /></div>,
  compound: () => <div className="grid place-items-center"><CompoundDiagram /></div>,
  arrow: () => <div className="grid place-items-center"><ArrowDiagram /></div>,
};

/** Render an illustration by key, or an image-question key like "recurve:sight". */
export function Illustration({ k }: { k?: string | null }) {
  if (!k) return null;
  const [kind, part] = k.split(':');
  if (part) {
    if (kind === 'recurve') return <RecurveDiagram highlight={part} />;
    if (kind === 'compound') return <CompoundDiagram highlight={part} />;
    if (kind === 'arrow') return <ArrowDiagram highlight={part} />;
    if (kind === 'target') return <TargetDiagram highlight={part} />;
  }
  const C = MAP[k];
  return C ? <>{C()}</> : null;
}
