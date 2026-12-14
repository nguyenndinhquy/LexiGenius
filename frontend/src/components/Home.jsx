import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { vocabularyApi } from '../api';
import { useAuth } from '../context/AuthContext';

const Stat = ({ label, value }) => (
  <div>
    <div className="text-lg font-semibold tabular-nums">{value}</div>
    <div className="text-xs text-muted">{label}</div>
  </div>
);

const Landing = () => (
  <section className="mx-auto max-w-xl py-24">
    <h1 className="text-3xl font-semibold tracking-tight">Learn words that stay.</h1>
    <p className="mt-4 text-base text-muted">
      Build your own vocabulary lists and review them with spaced repetition. Add a word, and let
      AI draft the definition and example.
    </p>
    <div className="mt-8 flex gap-3">
      <Link to="/register" className="btn-primary">
        Get started
      </Link>
      <Link to="/login" className="btn-ghost">
        Log in
      </Link>
    </div>
  </section>
);

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    vocabularyApi
      .getStats()
      .then((data) => {
        if (!cancelled) setStats(data?.stats || null);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load stats.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const due = stats?.due_cards ?? 0;
  const empty = stats && stats.total_words === 0;

  return (
    <section className="mx-auto max-w-xl py-16">
      {error && <p className="mb-6 text-danger">{error}</p>}

      <div className="text-xs uppercase tracking-wide text-muted">Today</div>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">
        {stats ? due : '—'}
        <span className="ml-3 text-base font-normal text-muted">
          {due === 1 ? 'card due' : 'cards due'}
        </span>
      </h1>

      <div className="mt-6">
        {empty ? (
          <Link to="/vocabulary" className="btn-primary">
            Add your first words
          </Link>
        ) : (
          <Link to="/flashcards" className={due > 0 ? 'btn-primary' : 'btn-ghost'}>
            {due > 0 ? 'Start review' : 'Open review'}
          </Link>
        )}
      </div>

      {stats && (
        <div className="mt-14 grid grid-cols-4 gap-4 border-t border-line pt-6">
          <Stat label="Reviewed today" value={stats.reviewed_today} />
          <Stat label="Streak (days)" value={stats.streak_days} />
          <Stat label="Accuracy" value={`${stats.accuracy_rate}%`} />
          <Stat label="Learned" value={`${stats.learned_words}/${stats.total_words}`} />
        </div>
      )}
    </section>
  );
};

const Home = () => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="py-24 text-center text-muted">Loading…</div>;
  return isAuthenticated ? <Dashboard /> : <Landing />;
};

export default Home;
