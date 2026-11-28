import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, Clock, Lightbulb, Lock, PlayCircle, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { Card, DataBadge, ErrorBox, ProgressBar, Spinner } from '../components/ui';
import { Markdown } from '../components/Markdown';
import { Illustration } from '../components/Illustrations';
import { QuizRunner, type StartedQuiz } from '../components/QuizRunner';

export default function LessonPage() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { data, error, loading, reload } = useApi<any>(`/learn/lessons/${slug}`, [slug]);
  const [quiz, setQuiz] = useState<StartedQuiz | null>(null);
  const [startErr, setStartErr] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [nextSlug, setNextSlug] = useState<string | null>(null);

  useEffect(() => { setQuiz(null); setStep(0); if (slug) void api(`/learn/lessons/${slug}/start`, { body: {} }).catch(() => {}); }, [slug]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  const { lesson, unlocked, progress } = data;
  const sections = lesson.sections as { heading: string; body: string; illustration?: string }[];
  const done = progress?.status === 'completed';

  const startQuiz = async () => {
    setStartErr(null);
    try { setQuiz(await api<StartedQuiz>('/quiz/start', { body: { kind: 'lesson', lessonSlug: lesson.slug } })); window.scrollTo({ top: 0 }); }
    catch (e) { setStartErr((e as Error).message); }
  };
  const afterQuiz = async () => {
    const road = await api<any>('/learn/roadmap').catch(() => null);
    setNextSlug(road?.nextLesson ?? null);
  };

  if (quiz) {
    return (
      <div>
        <QuizRunner quiz={quiz} onDone={afterQuiz} onExit={() => { setQuiz(null); reload(); }} />
        {nextSlug && nextSlug !== lesson.slug && (
          <div className="mx-auto mt-4 max-w-2xl"><button className="btn-ghost w-full" onClick={() => { setQuiz(null); setNextSlug(null); nav(`/learn/${nextSlug}`); }}>Next lesson →</button></div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/learn" className="tap-link mb-2 text-sm text-ink-400 hover:text-white"><ArrowLeft className="h-4 w-4" /> Roadmap</Link>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-ink-400">
          <span className="chip bg-white/10 text-ink-300">{lesson.moduleSlug}</span>
          <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{lesson.minutes} min</span>
          <DataBadge type="educational" />
          {done && <span className="chip bg-emerald-400/15 text-emerald-300"><CheckCircle2 className="h-3 w-3" />completed · best {progress.bestScorePct}%</span>}
        </div>
        <h1 className="text-3xl font-bold text-white">{lesson.title}</h1>
        <p className="mt-1 text-ink-300">{lesson.summary}</p>
      </motion.div>

      {!unlocked && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-ink-300">
          <Lock className="mt-0.5 h-4 w-4 text-ink-400" />
          <div>This lesson is locked on your roadmap. You can read it in the library, but the quiz and XP unlock after you complete {lesson.moduleSlug === 'development' && lesson.order === 1 ? 'the Beginner module' : 'the previous lesson'}.</div>
        </div>
      )}

      <div className="mt-5 flex items-center gap-3"><ProgressBar value={(step + 1) / (sections.length + 1)} /><span className="text-xs text-ink-400">{Math.min(step + 1, sections.length + 1)}/{sections.length + 1}</span></div>

      <div className="mt-5 space-y-4">
        {sections.slice(0, step + 1).map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <Card>
              <h2 className="mb-3 text-xl font-semibold text-white">{s.heading}</h2>
              {(s.illustration || (i === 0 && lesson.illustration)) && <div className="mb-4 rounded-xl bg-navy-900 p-3"><Illustration k={s.illustration ?? lesson.illustration} /></div>}
              <Markdown text={s.body} />
            </Card>
          </motion.div>
        ))}
        {step >= sections.length && (
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <Card>
              <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-white"><Sparkles className="h-5 w-5 text-gold-400" />Key points</h2>
              <ul className="prose-av">{lesson.keyPoints.map((k: string, i: number) => <li key={i}>{k}</li>)}</ul>
            </Card>
            {lesson.practicalExample?.title && (
              <Card className="border-gold-400/20 bg-gradient-to-br from-gold-400/[0.07] to-transparent">
                <h2 className="mb-2 flex items-center gap-2 text-lg font-semibold text-white"><Lightbulb className="h-5 w-5 text-gold-400" />Practical example: {lesson.practicalExample.title}</h2>
                <Markdown text={lesson.practicalExample.body} />
              </Card>
            )}
            {lesson.sourceNote && <p className="text-xs text-ink-500">{lesson.sourceNote}</p>}
          </motion.div>
        )}
      </div>

      <div className="sticky bottom-20 z-10 mt-6 lg:bottom-4">
        <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
          {step < sections.length ? (
            <>
              <span className="text-sm text-ink-400">Read each section, then take the quiz.</span>
              <button className="btn-gold" onClick={() => setStep(step + 1)}>Continue</button>
            </>
          ) : (
            <>
              <span className="text-sm text-ink-400">{done ? 'Re-take the quiz as a revision session (+5 XP once a day).' : `Pass the ${data.questionCount >= 5 ? 5 : data.questionCount}-question quiz (70%) to complete the lesson: +20 XP, +15 XP quiz, +20 perfect bonus.`}</span>
              <button className="btn-gold" disabled={!unlocked} onClick={startQuiz}>{done ? <><RotateCcw className="h-4 w-4" />Revise</> : <><PlayCircle className="h-4 w-4" />Take the quiz</>}</button>
            </>
          )}
          {startErr && <div className="w-full"><ErrorBox error={startErr} /></div>}
        </div>
      </div>
    </div>
  );
}
