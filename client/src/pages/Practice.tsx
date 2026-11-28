import { useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ClipboardList, Medal, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Card, DataBadge, Empty, ErrorBox, PageHeader, Spinner, Stat, Tabs } from '../components/ui';
import { useCelebrate } from '../components/Celebrate';

const DISCIPLINES = [['target-outdoor', 'Target (outdoor)'], ['target-indoor', 'Target (indoor)'], ['field', 'Field'], ['3d', '3D'], ['clout', 'Clout'], ['flight', 'Flight'], ['other', 'Other']];
const BOWS = [['recurve', 'Recurve'], ['compound', 'Compound'], ['barebow', 'Barebow'], ['indian', 'Indian bow'], ['longbow', 'Longbow'], ['other', 'Other']];
const tip = { contentStyle: { background: '#0e1a33', border: '1px solid #26406f', borderRadius: 12 } };
const today = () => new Date().toISOString().slice(0, 10);
const empty = { date: today(), discipline: 'target-outdoor', bowType: 'recurve', distanceM: 18, targetFace: '', arrows: 30, totalScore: 0, maxPerArrow: 10, durationMin: 60, notes: '' };

export default function Practice() {
  const sessions = useApi<any>('/practice/sessions');
  const stats = useApi<any>('/practice/stats');
  const { celebrate } = useCelebrate();
  const [form, setForm] = useState<typeof empty | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setBusy(true); setErr(null);
    const body = { ...form, date: new Date(`${form.date}T12:00:00`).toISOString(), distanceM: Number(form.distanceM), arrows: Number(form.arrows), totalScore: Number(form.totalScore), maxPerArrow: Number(form.maxPerArrow), durationMin: Number(form.durationMin) || undefined, targetFace: form.targetFace || undefined, notes: form.notes || undefined };
    try {
      if (editId) await api(`/practice/sessions/${editId}`, { method: 'PUT', body });
      else { const r = await api('/practice/sessions', { body }); celebrate(r.progress); }
      setForm(null); setEditId(null); sessions.reload(); stats.reload();
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  };
  const remove = async (id: string) => {
    if (!confirm('Delete this practice session? This cannot be undone.')) return;
    await api(`/practice/sessions/${id}`, { method: 'DELETE' }).catch((e) => alert((e as Error).message));
    sessions.reload(); stats.reload();
  };
  const set = (k: keyof typeof empty, v: string | number) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const s = stats.data;

  return (
    <div>
      <PageHeader icon={<ClipboardList className="h-7 w-7" />} title="Practice Tracker" subtitle="Record your real range sessions. Simulator scores are kept separately." actions={<><DataBadge type="physical" /><button className="btn-gold" onClick={() => { setForm({ ...empty, date: today() }); setEditId(null); }}><Plus className="h-4 w-4" />Log session</button></>} />

      {form && (
        <Card className="mb-4 border-gold-400/30">
          <form onSubmit={save}>
            <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold text-white">{editId ? 'Edit session' : 'New practice session'}</h2><button type="button" onClick={() => setForm(null)} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Close"><X className="h-4 w-4" /></button></div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div><label className="label">Date</label><input className="input" type="date" max={today()} value={form.date} onChange={(e) => set('date', e.target.value)} required /></div>
              <div><label className="label">Discipline</label><select className="input" value={form.discipline} onChange={(e) => set('discipline', e.target.value)}>{DISCIPLINES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              <div><label className="label">Bow type</label><select className="input" value={form.bowType} onChange={(e) => set('bowType', e.target.value)}>{BOWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
              <div><label className="label">Distance (m)</label><input className="input" type="number" min={1} max={200} value={form.distanceM} onChange={(e) => set('distanceM', e.target.value)} required /></div>
              <div><label className="label">Arrows shot</label><input className="input" type="number" min={1} max={1000} value={form.arrows} onChange={(e) => set('arrows', e.target.value)} required /></div>
              <div><label className="label">Total score</label><input className="input" type="number" min={0} value={form.totalScore} onChange={(e) => set('totalScore', e.target.value)} required /></div>
              <div><label className="label">Max per arrow</label><select className="input" value={form.maxPerArrow} onChange={(e) => set('maxPerArrow', e.target.value)}><option value={10}>10 (WA faces)</option><option value={5}>5 (field/imperial)</option><option value={11}>11 (some 3D)</option></select></div>
              <div><label className="label">Duration (min)</label><input className="input" type="number" min={0} max={1440} value={form.durationMin} onChange={(e) => set('durationMin', e.target.value)} /></div>
              <div className="sm:col-span-2"><label className="label">Target face (optional)</label><input className="input" value={form.targetFace} maxLength={40} placeholder="e.g. 40 cm triple spot" onChange={(e) => set('targetFace', e.target.value)} /></div>
              <div className="sm:col-span-2"><label className="label">Notes</label><input className="input" value={form.notes} maxLength={2000} placeholder="Wind, focus, equipment changes…" onChange={(e) => set('notes', e.target.value)} /></div>
            </div>
            <div className="mt-3 text-sm text-ink-400">Average per arrow: <strong className="text-white">{Number(form.arrows) ? (Number(form.totalScore) / Number(form.arrows)).toFixed(2) : '—'}</strong></div>
            {err && <div className="mt-3"><ErrorBox error={err} /></div>}
            <div className="mt-4 flex gap-2"><button className="btn-gold" disabled={busy}>{busy ? 'Saving…' : 'Save session'}</button><button type="button" className="btn-ghost" onClick={() => setForm(null)}>Cancel</button></div>
          </form>
        </Card>
      )}

      {stats.loading && !s ? <Spinner /> : stats.error ? <ErrorBox error={stats.error} /> : s && s.totals.sessions === 0 ? (
        <Empty icon={<ClipboardList className="h-8 w-8" />} title="No sessions logged yet" body="After your next range session, log the arrows and score here to see weekly trends, personal bests and consistency." action={<button className="btn-gold" onClick={() => setForm({ ...empty })}><Plus className="h-4 w-4" />Log your first session</button>} />
      ) : s && (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Sessions" value={s.totals.sessions} sub={`${s.last30.sessions} in last 30 days`} />
            <Stat label="Arrows" value={s.totals.arrows.toLocaleString()} sub={`${s.last30.arrows} in last 30 days`} />
            <Stat label="Avg per arrow" value={s.totals.avgArrow} />
            <Stat label="Consistency (σ)" value={s.consistency.stdDevAvgArrow} sub="lower is steadier" />
          </div>
          <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <div className="mb-2 flex items-center justify-between"><h2 className="font-semibold text-white">Performance</h2><Tabs value={period} onChange={setPeriod} tabs={[{ value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }]} /></div>
              <div className="h-56"><ResponsiveContainer><BarChart data={s[period]}>
                <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="period" stroke="#66769a" fontSize={10} /><YAxis stroke="#66769a" fontSize={10} /><Tooltip {...tip} />
                <Bar dataKey="arrows" name="Arrows" fill="#3a5a92" radius={[6, 6, 0, 0]} />
              </BarChart></ResponsiveContainer></div>
            </Card>
            <Card>
              <h2 className="mb-2 font-semibold text-white">Consistency — average per arrow</h2>
              <div className="h-56"><ResponsiveContainer><LineChart data={s.consistency.series}>
                <CartesianGrid stroke="#ffffff10" /><XAxis dataKey="date" stroke="#66769a" fontSize={10} /><YAxis domain={['auto', 'auto']} stroke="#66769a" fontSize={10} /><Tooltip {...tip} />
                <Line type="monotone" dataKey="avgArrow" name="Avg/arrow" stroke="#f2c94c" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart></ResponsiveContainer></div>
            </Card>
          </div>
          <Card className="mb-4">
            <h2 className="mb-2 flex items-center gap-2 font-semibold text-white"><Medal className="h-4 w-4 text-gold-400" />Personal bests</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {s.personalBests.slice(0, 9).map((p: any) => (
                <div key={p.id} className="rounded-xl bg-white/[0.04] p-3"><div className="text-xs capitalize text-ink-400">{p.bowType} · {p.distanceM} m · {p.arrows} arrows</div><div className="font-display text-xl font-bold text-gold-300">{p.totalScore}</div><div className="text-[11px] text-ink-500">{p.averageScore}/arrow · {new Date(p.date).toLocaleDateString()}</div></div>
              ))}
            </div>
          </Card>
        </>
      )}

      {sessions.data?.sessions?.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold text-white">Training history</h2>
          <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-ink-500"><tr><th className="py-2">Date</th><th>Bow</th><th>Discipline</th><th>Dist.</th><th>Arrows</th><th>Score</th><th>Avg</th><th>Min</th><th /></tr></thead>
            <tbody className="divide-y divide-white/5">
              {sessions.data.sessions.map((x: any) => (
                <tr key={x._id} className="align-top">
                  <td className="py-2 text-ink-300">{new Date(x.date).toLocaleDateString()}</td><td className="capitalize text-ink-300">{x.bowType}</td><td className="text-ink-400">{DISCIPLINES.find(([v]) => v === x.discipline)?.[1]}</td>
                  <td>{x.distanceM} m</td><td>{x.arrows}</td><td className="font-semibold text-white">{x.totalScore}</td><td className="text-gold-300">{x.averageScore}</td><td className="text-ink-400">{x.durationMin ?? '—'}</td>
                  <td className="whitespace-nowrap text-right">
                    <button className="rounded-lg p-2.5 text-ink-400 hover:bg-white/10" aria-label="Edit" onClick={() => { setEditId(x._id); setForm({ date: x.date.slice(0, 10), discipline: x.discipline, bowType: x.bowType, distanceM: x.distanceM, targetFace: x.targetFace ?? '', arrows: x.arrows, totalScore: x.totalScore, maxPerArrow: x.maxPerArrow ?? 10, durationMin: x.durationMin ?? 0, notes: x.notes ?? '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Pencil className="h-3.5 w-3.5" /></button>
                    <button className="rounded-lg p-2.5 text-ink-400 hover:bg-red-500/20 hover:text-red-300" aria-label="Delete" onClick={() => remove(x._id)}><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </Card>
      )}
    </div>
  );
}
