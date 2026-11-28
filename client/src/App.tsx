import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { AuthPage } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';

const Roadmap = lazy(() => import('./pages/Roadmap'));
const LessonPage = lazy(() => import('./pages/Lesson'));
const Library = lazy(() => import('./pages/Library'));
const QuizHub = lazy(() => import('./pages/Quiz'));
const ExamGuide = lazy(() => import('./pages/ExamGuide'));
const Challenges = lazy(() => import('./pages/Challenges'));
const Simulator = lazy(() => import('./pages/Simulator'));
const Practice = lazy(() => import('./pages/Practice'));
const Achievements = lazy(() => import('./pages/Achievements'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const Streak = lazy(() => import('./pages/Streak'));
const Rules = lazy(() => import('./pages/Rules'));
const Updates = lazy(() => import('./pages/Updates'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const Mentor = lazy(() => import('./pages/Mentor'));
const Profile = lazy(() => import('./pages/Profile'));

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="min-h-screen"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <>{children}</>;
}

export function App() {
  const { user } = useAuth();
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage mode="login" />} />
        <Route path="/register" element={user ? <Navigate to="/" replace /> : <AuthPage mode="register" />} />
        <Route element={<Protected><Layout /></Protected>}>
          <Route index element={<Dashboard />} />
          <Route path="learn" element={<Roadmap />} />
          <Route path="learn/:slug" element={<LessonPage />} />
          <Route path="library" element={<Library />} />
          <Route path="library/:category" element={<Library />} />
          <Route path="quiz" element={<QuizHub />} />
          <Route path="exam-guide" element={<ExamGuide />} />
          <Route path="challenges" element={<Challenges />} />
          <Route path="simulator" element={<Simulator />} />
          <Route path="practice" element={<Practice />} />
          <Route path="achievements" element={<Achievements />} />
          <Route path="leaderboard" element={<Leaderboard />} />
          <Route path="streak" element={<Streak />} />
          <Route path="progress" element={<Streak />} />
          <Route path="rules" element={<Rules />} />
          <Route path="rules/india" element={<Rules india />} />
          <Route path="updates" element={<Updates />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="mentor" element={<Mentor />} />
          <Route path="profile" element={<Profile />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
