import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Gamepad2, Info, Play, RotateCcw, Target, Timer, Trophy } from 'lucide-react';
import { api } from '../lib/api';
import { formatCountdown, useApi } from '../lib/hooks';
import { FACES, scoreArrow, zoneColour, type FaceId } from '../lib/scoring';
import { Card, cx, DataBadge, ErrorBox, PageHeader, Stat, Tabs } from '../components/ui';
import { TargetRings } from '../components/Illustrations';
import { useCelebrate } from '../components/Celebrate';

type Mode = 'beginner' | 'timed' | 'competition' | 'accuracy';
const MODES: Record<Mode, { label: string; desc: string; ends: number; perEnd: number; time: number | null; sway: number; spread: number; face: FaceId }> = {
  beginner: { label: 'Beginner', desc: 'Click exactly where the arrow lands. Learn ring values and line cutters.', ends: 3, perEnd: 6, time: null, sway: 0, spread: 0, face: 'wa122' },
  timed: { label: 'Timed', desc: '4 ends of 3 arrows, 40 seconds per end. Release while the aim drifts.', ends: 4, perEnd: 3, time: 40, sway: 0.12, spread: 0.03, face: 'wa80' },
  competition: { label: 'Competition', desc: '6 ends of 6 arrows with a 4-minute clock, like a half qualification round.', ends: 6, perEnd: 6, time: 240, sway: 0.15, spread: 0.04, face: 'wa122' },
  accuracy: { label: 'Accuracy challenge', desc: 'Small 40 cm face, stronger sway and wind. 5 ends of 3.', ends: 5, perEnd: 3, time: 60, sway: 0.22, spread: 0.05, face: 'wa40' },
};
type Arrow = { x: number; y: number; score: number; label: string; isX: boolean } | null;

const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export default function Simulator() {
  const [mode, setMode] = useState<Mode>('beginner');
  const [face, setFace] = useState<FaceId>('wa122');
  const [ends, setEnds] = useState<Arrow[][]>([[]]);
  const [running, setRunning] = useState(false);
  const [endStart, setEndStart] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [tick, setTick] = useState(0);
  const [aim, setAim] = useState({ x: 0, y: 0 });
  const [result, setResult] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const cfg = MODES[mode];
  const history = useApi<any>(`/simulator/sessions?mode=${mode}&face=${face}`, [mode, face, result]);
  const { celebrate } = useCelebrate();
  const svgRef = useRef<SVGSVGElement>(null);
  const wind = useRef({ x: 0, y: 0 });

  useEffect(() => { setFace(cfg.face); reset(); /* eslint-disable-next-line */ }, [mode]);
  const reset = () => { setEnds([[]]); setRunning(false); setResult(null); setErr(null); };
  const start = () => { reset(); setRunning(true); setEndStart(Date.now()); setStartedAt(Date.now()); wind.current = { x: (Math.random() - 0.5) * cfg.spread * 2, y: (Math.random() - 0.5) * cfg.spread }; };

  // animated aiming sway (skipped in beginner mode)
  useEffect(() => {
    if (!running || cfg.sway === 0) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (t: number) => {
      const s = (t - t0) / 1000;
      setAim({ x: cfg.sway * (0.6 * Math.sin(s * 1.3) + 0.4 * Math.sin(s * 3.1 + 1)), y: cfg.sway * (0.6 * Math.cos(s * 1.7) + 0.4 * Math.sin(s * 2.3 + 2)) });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, cfg.sway]);
  useEffect(() => { if (!running || !cfg.time) return; const id = setInterval(() => setTick((x) => x + 1), 250); return () => clearInterval(id); }, [running, cfg.time]);

  const cur = ends[ends.length - 1];
  const done = ends.length === cfg.ends && cur.length === cfg.perEnd;
  const timeLeft = cfg.time ? cfg.time * 1000 - (Date.now() - endStart) : null;
  void tick;

  const place = useCallback((x: number, y: number) => {
    if (!running || done) return;
    setEnds((prev) => {
      const copy = prev.map((e) => [...e]);
      const last = copy[copy.length - 1];
      if (last.length >= cfg.perEnd) return prev;
      last.push(scoreArrow(face, x, y));
      if (last.length === cfg.perEnd && copy.length < cfg.ends) { copy.push([]); setEndStart(Date.now()); }
      return copy;
    });
  }, [running, done, cfg, face]);

  // time out → remaining arrows in the end are misses (not shot in time)
  useEffect(() => {
    if (timeLeft === null || timeLeft > 0 || !running || done) return;
    setEnds((prev) => {
      const copy = prev.map((e) => [...e]);
      const last = copy[copy.length - 1];
      while (last.length < cfg.perEnd) last.push(null);
      if (copy.length < cfg.ends) copy.push([]);
      return copy;
    });
    setEndStart(Date.now());
  }, [timeLeft !== null && timeLeft <= 0]);

  const shoot = () => {
    // release: arrow lands at the aim point + execution noise + wind
    const x = aim.x + gauss() * cfg.spread + wind.current.x;
    const y = aim.y + gauss() * cfg.spread + wind.current.y;
    place(x, y);
  };
  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (cfg.sway > 0) return shoot();
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    place(p.x, p.y);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === 'Space' && running && cfg.sway > 0) { e.preventDefault(); shoot(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const endTotals = ends.map((e) => e.reduce((s, a) => s + (a?.score ?? 0), 0));
  const total = endTotals.reduce((a, b) => a + b, 0);
  const arrowsShot = ends.reduce((s, e) => s + e.length, 0);

  useEffect(() => {
    if (!done || !running || result) return;
    setRunning(false);
    api('/simulator/sessions', { body: { mode, face, durationSec: (Date.now() - startedAt) / 1000, ends: ends.map((e) => e.map((a) => (a ? { x: a.x, y: a.y } : null))) } })
      .then((r) => { setResult(r); celebrate(r.progress); })
      .catch((e) => setErr((e as Error).message));
  }, [done]);

  const visibleArrows = useMemo(() => cur.filter(Boolean) as NonNullable<Arrow>[], [cur]);
  const prevEndArrows = ends.length > 1 && cur.length === 0 ? (ends[ends.length - 2].filter(Boolean) as NonNullable<Arrow>[]) : [];

  return (
    <div>
      <PageHeader icon={<Target className="h-7 w-7" />} title="Scoring Simulator" subtitle="Virtual scoring practice — learn ring values, line cutters and end totals." actions={<DataBadge type="virtual" />} />
      <div className="mb-4 flex items-start gap-2 rounded-xl border border-violet-400/20 bg-violet-400/[0.06] p-3 text-xs text-violet-200">
        <Info className="mt-0.5 h-4 w-4 shrink-0" /> Simulated scores are virtual scoring practice only. They are not physical shooting results and are stored separately from your Practice Tracker.
      </div>
      <Tabs value={mode} onChange={(m) => !running && setMode(m)} tabs={(Object.keys(MODES) as Mode[]).map((m) => ({ value: m, label: MODES[m].label }))} />

      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-400">{cfg.desc}</p>
            <select className="input w-auto py-1.5 text-xs" value={face} disabled={running} onChange={(e) => setFace(e.target.value as FaceId)}>{Object.values(FACES).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
          </div>
          <div className="relative mx-auto aspect-square w-full max-w-[480px] select-none">
            <svg ref={svgRef} viewBox="-1.15 -1.15 2.3 2.3" className={cx('h-full w-full touch-manipulation', running ? 'cursor-crosshair' : 'cursor-default')} onClick={onClick} role="application" aria-label="Target face — click to shoot">
              <rect x={-1.15} y={-1.15} width={2.3} height={2.3} rx={0.08} fill="#1a2440" />
              <TargetRings face={face} />
              {prevEndArrows.map((a, i) => <circle key={`p${i}`} cx={a.x} cy={a.y} r={0.022} fill="#0a1428" stroke="#ffffff55" strokeWidth={0.006} opacity={0.4} />)}
              {visibleArrows.map((a, i) => (
                <motion.g key={i} initial={{ scale: 2.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.18 }}>
                  <circle cx={a.x} cy={a.y} r={0.024} fill="#0a1428" stroke="#fff" strokeWidth={0.008} />
                  <text x={a.x + 0.035} y={a.y - 0.03} fontSize={0.07} fill="#fff" fontWeight={700} style={{ paintOrder: 'stroke', stroke: '#000', strokeWidth: 0.015 }}>{a.label}</text>
                </motion.g>
              ))}
              {running && cfg.sway > 0 && (
                <g transform={`translate(${aim.x} ${aim.y})`} pointerEvents="none">
                  <circle r={0.07} fill="none" stroke="#7CFC9A" strokeWidth={0.012} /><path d="M-0.11 0 H-0.04 M0.04 0 H0.11 M0 -0.11 V-0.04 M0 0.04 V0.11" stroke="#7CFC9A" strokeWidth={0.01} />
                </g>
              )}
            </svg>
            {!running && !result && (
              <div className="absolute inset-0 grid place-items-center">
                <button className="btn-gold px-6 py-3 text-base" onClick={start}><Play className="h-5 w-5" />Start {cfg.label.toLowerCase()}</button>
              </div>
            )}
          </div>
          {running && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm text-ink-300">End <strong className="text-white">{ends.length}</strong>/{cfg.ends} · arrow <strong className="text-white">{Math.min(cur.length + 1, cfg.perEnd)}</strong>/{cfg.perEnd}</div>
              {timeLeft !== null && <span className={cx('chip text-sm', timeLeft < 10_000 ? 'bg-red-500/20 text-red-300' : timeLeft < 30_000 ? 'bg-gold-400/20 text-gold-300' : 'bg-white/10 text-ink-200')}><Timer className="h-3.5 w-3.5" />{formatCountdown(timeLeft)}</span>}
              {cfg.sway > 0 ? <button className="btn-gold" onClick={shoot}>Release (Space)</button> : <span className="text-xs text-ink-500">Click the target to place each arrow</span>}
            </div>
          )}
          {err && <div className="mt-3"><ErrorBox error={err} /></div>}
        </Card>

        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold text-white">Score sheet</h2><span className="font-display text-2xl font-bold text-gold-300">{total}</span></div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[10px] uppercase tracking-wide text-ink-500"><th className="py-1">End</th><th>Arrows</th><th className="text-right">End</th><th className="text-right">R/T</th></tr></thead>
                <tbody>
                  {ends.map((e, i) => {
                    const sorted = [...e].sort((a, b) => (b?.score ?? -1) - (a?.score ?? -1) || (b?.isX ? 1 : 0) - (a?.isX ? 1 : 0));
                    const rt = endTotals.slice(0, i + 1).reduce((a, b) => a + b, 0);
                    return (
                      <tr key={i} className="border-t border-white/5">
                        <td className="py-1.5 text-ink-400">{i + 1}</td>
                        <td><div className="flex flex-wrap gap-0.5">{sorted.map((a, ai) => { const c = zoneColour(a?.score ?? 0); return <span key={ai} className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold" style={{ background: c.fill, color: c.text, border: `1px solid ${c.line}` }}>{a?.label ?? 'M'}</span>; })}</div></td>
                        <td className="text-right font-semibold text-white">{e.length ? endTotals[i] : ''}</td>
                        <td className="text-right text-ink-300">{e.length ? rt : ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <Stat label="Arrows" value={arrowsShot} />
              <Stat label="10s + X" value={ends.flat().filter((a) => a?.score === 10).length} />
              <Stat label="Avg" value={arrowsShot ? (total / arrowsShot).toFixed(2) : '—'} />
            </div>
          </Card>
          {result && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-gold-400/30">
                <div className="flex items-center gap-2"><Trophy className="h-5 w-5 text-gold-400" /><h2 className="font-semibold text-white">{result.comparison.isPersonalBest ? 'New virtual personal best!' : 'Session saved'}</h2></div>
                <p className="mt-1 text-sm text-ink-300">{result.session.total}/{result.session.maxPossible} ({Math.round((result.session.total / result.session.maxPossible) * 100)}%) · {result.session.xCount} X</p>
                {result.comparison.previous && <p className="text-xs text-ink-400">Previous attempt: {result.comparison.previous.total} ({result.session.total - result.comparison.previous.total >= 0 ? '+' : ''}{result.session.total - result.comparison.previous.total})</p>}
                {result.comparison.best && <p className="text-xs text-ink-400">Best before this: {result.comparison.best.total}</p>}
                <button className="btn-gold mt-3 w-full" onClick={start}><RotateCcw className="h-4 w-4" />Shoot again</button>
              </Card>
            </motion.div>
          )}
          <Card>
            <h2 className="mb-2 flex items-center gap-2 font-semibold text-white"><Gamepad2 className="h-4 w-4 text-violet-300" />Previous attempts</h2>
            {history.data?.sessions?.length ? (
              <>
                <div className="h-36"><ResponsiveContainer><LineChart data={[...history.data.sessions].reverse().map((s: any, i: number) => ({ n: i + 1, pct: s.pct }))}>
                  <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="n" hide /><YAxis domain={[0, 100]} stroke="#66769a" fontSize={10} width={28} />
                  <Tooltip contentStyle={{ background: '#0e1a33', border: '1px solid #26406f', borderRadius: 12 }} formatter={(v: number) => [`${v}%`, 'Score']} />
                  <Line type="monotone" dataKey="pct" stroke="#a78bfa" strokeWidth={2} dot={{ r: 2 }} />
                </LineChart></ResponsiveContainer></div>
                <p className="text-xs text-ink-500">{history.data.sessions.length} session(s) in this mode & face · best {Math.max(...history.data.sessions.map((s: any) => s.total))}</p>
              </>
            ) : <p className="text-sm text-ink-400">No attempts yet in this mode and face.</p>}
          </Card>
        </div>
      </div>
    </div>
  );
}
