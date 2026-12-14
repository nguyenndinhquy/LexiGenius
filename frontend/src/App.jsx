import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Home from './components/Home';
import Flashcards from './components/Flashcards';
import Vocabulary from './components/Vocabulary';
import LogIn from './components/LogIn';
import LogUp from './components/LogUp';
import { useAuth } from './context/AuthContext';

const AuthLoader = () => (
  <div className="flex items-center justify-center py-24 text-muted">Loading…</div>
);

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthLoader />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
};

const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <AuthLoader />;
  }
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return children;
};

function App({ toggleTheme, currentTheme }) {
  return (
    <div className="flex min-h-screen flex-col bg-bg text-fg">
      <Header toggleTheme={toggleTheme} currentTheme={currentTheme} />
      <main className="mx-auto w-full max-w-5xl flex-grow px-4 py-10">
        <Routes>
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <LogIn />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <LogUp />
              </PublicOnlyRoute>
            }
          />
          <Route path="/" element={<Home />} />
          <Route
            path="/flashcards"
            element={
              <ProtectedRoute>
                <Flashcards />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vocabulary"
            element={
              <ProtectedRoute>
                <Vocabulary />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default App;
