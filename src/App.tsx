import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import Navbar from './components/Navbar';
import HomePage from './components/home/HomePage';
import CustomCursor from './components/cursor/CustomCursor';
import { SoundProvider } from './components/sound/SoundManager';
import { HelmetProvider, Helmet } from 'react-helmet-async';
import { AuthProvider } from './contexts/AuthContext';
import { useIsMobile } from './hooks/useIsMobile';

// Only the home page ships up front; each tool loads when it is opened.
const QuizPage = lazy(() => import('./components/mental-health/QuizPage'));
const AssessmentHistoryPage = lazy(() => import('./components/mental-health/AssessmentHistoryPage'));
const MoodTracker = lazy(() => import('./components/mental-health/mood/MoodTracker'));
const MeditationPage = lazy(() => import('./components/mental-health/meditation/MeditationPage'));
const BrainTrainingPage = lazy(() => import('./components/brain-training/BrainTrainingPage'));
const BrainTrainingGameRouter = lazy(() => import('./components/brain-training/BrainTrainingGameRouter'));
const BrainTrainingProgress = lazy(() => import('./components/brain-training/BrainTrainingProgress'));
const PostList = lazy(() => import('./components/community/PostList'));
const PostComposer = lazy(() => import('./components/community/PostComposer'));
const PostDetail = lazy(() => import('./components/community/PostDetail'));
const AuthPage = lazy(() => import('./components/auth/AuthPage'));

const page = (content: React.ReactNode) => (
  <div className="bg-[#F5F5F0]">
    <Navbar />
    {content}
  </div>
);

/** New pages open at the top. Back and forward keep the browser's own position. */
const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  const action = useNavigationType();
  useEffect(() => {
    if (action === 'POP') return;
    // A frame later: the closing menu restores its old scroll position first.
    const id = requestAnimationFrame(() => window.scrollTo(0, 0));
    return () => cancelAnimationFrame(id);
  }, [pathname, action]);
  return null;
};

const App: React.FC = () => {
  const isMobile = useIsMobile();

  return (
    <Router future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <HelmetProvider>
        <AuthProvider>
          <SoundProvider>
            {!isMobile && <CustomCursor />}
            <Helmet>
              <meta name="mobile-web-app-capable" content="yes" />
              <meta name="theme-color" content="#F5F5F0" />
            </Helmet>
            <ScrollToTop />
            <Suspense fallback={<div className="min-h-screen bg-[#F5F5F0]" />}>
              <Routes>
                <Route path="/" element={<HomePage />} />

                {/* Canonical assessment route */}
                <Route path="/assessment" element={page(<QuizPage />)} />
                {/* Legacy alias — redirect to canonical URL */}
                <Route path="/quizpage" element={<Navigate to="/assessment" replace />} />

                <Route path="/assessment-history" element={page(<AssessmentHistoryPage />)} />
                <Route path="/mood-tracker" element={page(<MoodTracker />)} />
                <Route path="/meditation" element={page(<MeditationPage />)} />
                <Route path="/brain-training" element={page(<BrainTrainingPage />)} />
                <Route path="/brain-training/game/:gameId" element={page(<BrainTrainingGameRouter />)} />
                <Route path="/brain-training/progress" element={page(<BrainTrainingProgress />)} />
                <Route path="/community" element={page(<PostList />)} />
                <Route path="/community/new" element={page(<PostComposer />)} />
                <Route path="/community/:postId" element={page(<PostDetail />)} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="/login" element={<AuthPage defaultTab="login" />} />
                <Route path="/register" element={<AuthPage defaultTab="register" />} />
              </Routes>
            </Suspense>
          </SoundProvider>
        </AuthProvider>
      </HelmetProvider>
    </Router>
  );
};

export default App;
