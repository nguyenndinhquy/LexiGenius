import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { useStats } from '../hooks/queries';
import { errorText } from '../hooks/useApiError';

const Stat = ({ label, value }) => (
  <div>
    <div className="text-lg font-semibold tabular-nums">{value}</div>
    <div className="text-xs text-muted">{label}</div>
  </div>
);

const Landing = () => {
  const { t } = useI18n();
  return (
    <section className="mx-auto max-w-xl py-24">
      <h1 className="text-3xl font-semibold tracking-tight">{t('home.headline')}</h1>
      <p className="mt-4 text-base text-muted">{t('home.pitch')}</p>
      <div className="mt-8 flex gap-3">
        <Link to="/register" className="btn-primary">
          {t('home.getStarted')}
        </Link>
        <Link to="/login" className="btn-ghost">
          {t('auth.login')}
        </Link>
      </div>
    </section>
  );
};

const Dashboard = () => {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data: stats, error, isPending } = useStats();

  const due = stats?.due_cards ?? 0;
  const newToday = Math.min(stats?.new_cards ?? 0, user?.daily_new_limit ?? 20);
  const empty = stats && stats.total_words === 0;
  const hasWork = due + newToday > 0;

  return (
    <section className="mx-auto max-w-xl py-16">
      {error && (
        <p role="alert" className="mb-6 text-danger">
          {errorText(t, error)}
        </p>
      )}

      <div className="text-xs uppercase tracking-wide text-muted">{t('home.today')}</div>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">
        {isPending ? '—' : due}
        <span className="ml-3 text-base font-normal text-muted">
          {t('home.cardsDue', { count: due })}
        </span>
      </h1>
      {stats && newToday > 0 && (
        <p className="mt-2 text-muted">{t('home.newToday', { count: newToday })}</p>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {empty ? (
          <Link to="/vocabulary" className="btn-primary">
            {t('home.addFirst')}
          </Link>
        ) : (
          <Link to="/flashcards" className={hasWork ? 'btn-primary' : 'btn-ghost'}>
            {hasWork ? t('home.startReview') : t('home.openReview')}
          </Link>
        )}
        {!empty && stats && (
          <Link to="/practice" className="btn-ghost">
            {t('nav.practice')}
          </Link>
        )}
      </div>

      {stats && (
        <div className="mt-14 grid grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-4">
          <Stat label={t('home.reviewedToday')} value={stats.reviewed_today} />
          <Stat label={t('home.streak')} value={stats.streak_days} />
          <Stat label={t('home.accuracy')} value={`${stats.accuracy_rate}%`} />
          <Stat label={t('home.learned')} value={`${stats.learned_words}/${stats.total_words}`} />
        </div>
      )}
    </section>
  );
};

const Home = () => {
  const { t } = useI18n();
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <div className="py-24 text-center text-muted">{t('common.loading')}</div>;
  return isAuthenticated ? <Dashboard /> : <Landing />;
};

export default Home;
