import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n';
import { useDemoInfo, useStats } from '../hooks/queries';
import { errorText } from '../hooks/useApiError';
import LevelBadge from '../components/ui/LevelBadge';
import Skeleton from '../components/ui/Skeleton';
import DemoButton from '../components/DemoButton';

const Stat = ({ label, value, index }) => (
  <div style={{ '--i': index }}>
    <div className="text-lg font-semibold tabular-nums">{value}</div>
    <div className="text-xs text-muted">{label}</div>
  </div>
);

/** A sample flashcard drifting beside the pitch: shows what the app does at a glance. */
const SampleCard = () => (
  <div aria-hidden="true" className="relative hidden h-44 w-60 shrink-0 sm:block">
    <div className="absolute inset-0 translate-x-3 translate-y-3 rotate-3 rounded-lg border border-line bg-surface/60" />
    <div className="absolute inset-0 flex animate-float flex-col items-center justify-center rounded-lg border border-line bg-surface shadow-sm">
      <LevelBadge level="B2" className="absolute left-3 top-3" />
      <span className="text-2xl font-semibold tracking-tight">resilient</span>
      <span className="mt-1 text-xs text-muted">/rɪˈzɪl.i.ənt/</span>
      <span className="mt-3 text-sm text-accent">kiên cường</span>
    </div>
  </div>
);

const Landing = () => {
  const { t } = useI18n();
  const demo = useDemoInfo().data?.enabled;
  return (
    <section className="mx-auto flex max-w-3xl items-center justify-between gap-10 py-20">
      <div className="stagger max-w-md">
        <h1 className="text-3xl font-semibold tracking-tight">{t('home.headline')}</h1>
        <p className="mt-4 text-base text-muted" style={{ '--i': 1 }}>
          {t('home.pitch')}
        </p>
        <div className="mt-8 flex flex-wrap gap-3" style={{ '--i': 2 }}>
          <DemoButton className="btn-primary animate-breathe" />
          <Link to="/register" className={demo ? 'btn-ghost' : 'btn-primary'}>
            {t('home.getStarted')}
          </Link>
          <Link to="/login" className="btn-ghost">
            {t('auth.login')}
          </Link>
        </div>
        {demo && (
          <p className="mt-3 text-xs text-muted" style={{ '--i': 3 }}>
            {t('demo.hint')}
          </p>
        )}
      </div>
      <SampleCard />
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
    <section className="mx-auto max-w-xl py-12">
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
          <Link to="/flashcards" className={hasWork ? 'btn-primary animate-breathe' : 'btn-ghost'}>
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
        <div className="stagger mt-12 grid grid-cols-2 gap-6 border-t border-line pt-6 sm:grid-cols-4">
          <Stat index={0} label={t('home.reviewedToday')} value={stats.reviewed_today} />
          <Stat index={1} label={t('home.streak')} value={stats.streak_days} />
          <Stat index={2} label={t('home.accuracy')} value={`${stats.accuracy_rate}%`} />
          <Stat
            index={3}
            label={t('home.learned')}
            value={`${stats.learned_words}/${stats.total_words}`}
          />
        </div>
      )}
    </section>
  );
};

const Home = () => {
  const { t } = useI18n();
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <Skeleton lines={3} label={t('common.loading')} />;
  return isAuthenticated ? <Dashboard /> : <Landing />;
};

export default Home;
