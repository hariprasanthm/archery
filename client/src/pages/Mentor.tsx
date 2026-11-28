import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bot, ExternalLink, Send, Sparkles, User as UserIcon } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Card, cx, DataBadge, PageHeader, ProgressBar } from '../components/ui';
import { Markdown } from '../components/Markdown';
import { QuizRunner, type StartedQuiz } from '../components/QuizRunner';

interface Citation { n: number; title: string; source: string; clauseRef?: string; url?: string; link?: string; dataType: string }
interface Msg { role: 'user' | 'assistant'; content: string; citations?: Citation[]; quiz?: StartedQuiz }

const STARTERS = ['What happens if my arrow touches a line?', 'Explain the recurve set system', 'How should I anchor as a recurve archer?', 'What equipment is allowed in barebow?', 'How does archery work in India?', 'Quiz me on safety', 'How am I doing?', 'What should I study next?'];
const STORE = 'av.mentor.history';

export default function Mentor() {
  const status = useApi<any>('/mentor/status');
  const analysis = useApi<any>('/mentor/analysis');
  const [msgs, setMsgs] = useState<Msg[]>(() => { try { return JSON.parse(sessionStorage.getItem(STORE) ?? '[]'); } catch { return []; } });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [quiz, setQuiz] = useState<StartedQuiz | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-30).map(({ quiz: _q, ...m }) => m))); } catch { /* ignore */ } end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs]);

  const send = async (text: string, e?: FormEvent) => {
    e?.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setInput('');
    const history = msgs.slice(-10).map(({ role, content }) => ({ role, content }));
    setMsgs((m) => [...m, { role: 'user', content: message }]);
    setBusy(true);
    try {
      const r = await api<{ reply: string; citations: Citation[]; quiz?: StartedQuiz }>('/mentor/chat', { body: { message, history } });
      setMsgs((m) => [...m, { role: 'assistant', content: r.reply, citations: r.citations, quiz: r.quiz }]);
    } catch (err) {
      setMsgs((m) => [...m, { role: 'assistant', content: `Sorry — ${(err as Error).message}` }]);
    } finally { setBusy(false); }
  };

  if (quiz) return <QuizRunner quiz={quiz} onExit={() => { setQuiz(null); analysis.reload(); }} />;
  const a = analysis.data;

  return (
    <div>
      <PageHeader icon={<Bot className="h-7 w-7" />} title="AI Archery Mentor" subtitle="Ask about technique, equipment, safety, scoring and rules. Answers cite the verified ArcheryVerse library."
        actions={status.data && <span className={cx('chip normal-case', status.data.mode === 'anthropic' ? 'bg-gold-400/15 text-gold-300' : 'bg-sky-400/15 text-sky-300')}>{status.data.mode === 'anthropic' ? `AI mode · ${status.data.model}` : 'Offline library mode'}</span>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex min-h-[60vh] flex-col lg:col-span-2" pad={false}>
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {msgs.length === 0 && (
              <div className="py-6 text-center">
                <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-gold-400/15 text-gold-300"><Sparkles className="h-7 w-7" /></div>
                <div className="font-semibold text-white">Hi! I’m Coach Arrow.</div>
                <p className="mx-auto mt-1 max-w-md text-sm text-ink-400">I answer from verified rule summaries and lessons and show my sources. For competition-critical rules, always confirm in the current official rulebook.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">{STARTERS.map((s) => <button key={s} onClick={() => send(s)} className="min-h-[36px] rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-ink-300 hover:border-gold-400/40 hover:text-white">{s}</button>)}</div>
              </div>
            )}
            {msgs.map((m, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cx('flex gap-3', m.role === 'user' && 'flex-row-reverse')}>
                <div className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full', m.role === 'user' ? 'bg-navy-600' : 'bg-gold-400/20 text-gold-300')}>{m.role === 'user' ? <UserIcon className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</div>
                <div className={cx('max-w-[85%] rounded-2xl px-4 py-3 text-sm', m.role === 'user' ? 'bg-navy-600 text-white' : 'bg-white/[0.04]')}>
                  {m.role === 'user' ? m.content : <Markdown text={m.content} className="[&_p:last-child]:mb-0" />}
                  {m.quiz && <button className="btn-gold btn-sm mt-2" onClick={() => setQuiz(m.quiz!)}>Start the quiz</button>}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3 border-t border-white/10 pt-2">
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-ink-500">Sources</div>
                      <ol className="space-y-1">
                        {m.citations.slice(0, 5).map((c) => (
                          <li key={c.n} className="flex items-start gap-1.5 text-xs text-ink-400">
                            <span className="text-gold-300">[{c.n}]</span>
                            <span className="flex-1">{c.link ? <Link to={c.link} className="hover:text-white">{c.title}</Link> : c.title}<span className="text-ink-500"> — {c.source}{c.clauseRef ? `, ${c.clauseRef}` : ''}</span></span>
                            {c.url && <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label="Official source"><ExternalLink className="mt-0.5 h-3 w-3" /></a>}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
            {busy && <div className="flex items-center gap-2 text-sm text-ink-400"><Bot className="h-4 w-4 animate-pulse" /> Thinking…</div>}
            <div ref={end} />
          </div>
          <form onSubmit={(e) => send(input, e)} className="flex gap-2 border-t border-white/5 p-3">
            <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask anything about archery…" maxLength={2000} aria-label="Message" />
            <button className="btn-gold" disabled={busy || !input.trim()} aria-label="Send"><Send className="h-4 w-4" /></button>
          </form>
        </Card>
        <div className="space-y-4">
          <Card>
            <h2 className="mb-2 font-semibold text-white">Your learning analysis</h2>
            {a ? (
              <>
                <div className="text-sm text-ink-300">Level {a.level.level} · {a.level.title}</div>
                <div className="mt-1 text-xs text-ink-400">{a.lessonsCompleted}/{a.lessonsTotal} lessons · accuracy {a.accuracy ?? '—'}{a.accuracy !== null && '%'} · streak {a.streak}</div>
                <div className="mt-3 space-y-2">{a.topics.slice(0, 6).map((t: any) => <div key={t.topic}><div className="flex justify-between text-xs"><span className="text-ink-300">{t.label}</span><span className="text-ink-400">{t.accuracy}%</span></div><ProgressBar value={t.accuracy / 100} className="h-1.5" color={t.accuracy < 70 ? 'blue' : 'gold'} /></div>)}</div>
              </>
            ) : <p className="text-sm text-ink-400">Loading…</p>}
          </Card>
          <Card>
            <h2 className="mb-2 font-semibold text-white">Recommended for you</h2>
            <ul className="space-y-2">{(a?.recommendations ?? []).map((r: any, i: number) => <li key={i}><Link to={r.link} className="block rounded-xl border border-white/5 bg-white/[0.03] p-3 hover:border-gold-400/30"><div className="text-sm font-medium text-white">{r.title}</div><div className="text-xs text-ink-400">{r.reason}</div></Link></li>)}</ul>
          </Card>
          <div className="flex flex-wrap gap-1.5 text-[11px] text-ink-500"><DataBadge type="educational" /> Mentor answers are educational, not official rulings.</div>
        </div>
      </div>
    </div>
  );
}
