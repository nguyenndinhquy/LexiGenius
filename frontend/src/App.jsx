import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import { useAuth } from './context/AuthContext';
import { useI18n } from './i18n';

const Home = lazy(() => import('./pages/Home'));
const LogIn = lazy(() => import('./pages/auth/LogIn'));
const Register = lazy(() => import('./pages/auth/Register'));
const ForgotPassword = lazy(() =>
  import('./pages/auth/AccountRecovery').then((m) => ({ default: m.ForgotPassword }))
);
const ResetPassword = lazy(() =>
  import('./pages/auth/AccountRecovery').then((m) => ({ default: m.ResetPassword }))
);
const VerifyEmail = lazy(() =>
  import('./pages/auth/AccountRecovery').then((m) => ({ default: m.VerifyEmail }))
);
const Flashcards = lazy(() => import('./pages/Flashcards'));
const Vocabulary = lazy(() => import('./pages/Vocabulary'));
const Practice = lazy(() => import('./pages/Practice'));
const Progress = lazy(() => import('./pages/Progress'));
const Settings = lazy(() => import('./pages/Settings'));

const PageLoader = () => {
  const { t } = useI18n();
  return (
    <div role="status" aria-label={t('common.loading')} className="flex justify-center py-24">
      <span className="h-2 w-2 animate-ping rounded-full bg-accent" />
    </div>
  );
};

/** Each page fades in when the path changes (query-string changes keep the page). */
const PageTransition = ({ children }) => {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="animate-enter">
      {children}
    </div>
  );
};

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
};

const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (isAuthenticated) return <Navigate to="/" replace />;
  return children;
};

const protectedRoutes = [
  ['/flashcards', Flashcards],
  ['/vocabulary', Vocabulary],
  ['/practice', Practice],
  ['/progress', Progress],
  ['/settings', Settings],
];

const publicOnlyRoutes = [
  ['/login', LogIn],
  ['/register', Register],
  ['/forgot-password', ForgotPassword],
  ['/reset-password', ResetPassword],
];

function App({ toggleTheme, currentTheme }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col bg-bg text-fg">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
      >
        {t('nav.skip')}
      </a>
      <Header toggleTheme={toggleTheme} currentTheme={currentTheme} />
      <main id="main" className="mx-auto w-full max-w-5xl flex-grow px-4 py-8">
        <ErrorBoundary>
          <PageTransition>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {publicOnlyRoutes.map(([path, Page]) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <PublicOnlyRoute>
                        <Page />
                      </PublicOnlyRoute>
                    }
                  />
                ))}
                {protectedRoutes.map(([path, Page]) => (
                  <Route
                    key={path}
                    path={path}
                    element={
                      <ProtectedRoute>
                        <Page />
                      </ProtectedRoute>
                    }
                  />
                ))}
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/" element={<Home />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </PageTransition>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
}

export default App;
