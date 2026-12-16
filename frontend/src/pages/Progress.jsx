import React from 'react';
import { useI18n } from '../i18n';
import { useProgress } from '../hooks/queries';
import { errorText } from '../hooks/useApiError';
import Heatmap from '../components/progress/Heatmap';
import Forecast from '../components/progress/Forecast';

const Tile = ({ label, value, note }) => (
  <div>
    <div className="text-2xl font-semibold tabular-nums">{value}</div>
    <div className="text-xs text-muted">{label}</div>
    {note && <div className="mt-0.5 text-[11px] text-muted">{note}</div>}
  </div>
);

const Section = ({ title, children }) => (
  <section className="border-t border-line pt-6">
    <h2 className="mb-4 text-xs uppercase tracking-wide text-muted">{title}</h2>
    {children}
  </section>
);

const pct = (value) => (value === null || value === undefined ? '—' : `${value}%`);

const Progress = () => {
  const { t } = useI18n();
  const { data: stats, isLoading, error, refetch } = useProgress();

  if (isLoading) return <div className="py-24 text-center text-muted">{t('common.loading')}</div>;
  if (error) {
    return (
      <div role="alert" className="py-24 text-center text-danger">
        {errorText(t, error)}
        <button type="button" onClick={() => refetch()} className="ml-3 underline">
          {t('common.retry')}
        </button>
      </div>
    );
  }
  if (!stats) return null;

  const { retention, card_states: states } = stats;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight">{t('nav.progress')}</h1>

      <Section title={t('progress.activity')}>
        <Heatmap entries={stats.heatmap} />
      </Section>

      <Section title={t('progress.retention')}>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Tile
            label={t('progress.matureRetention')}
            value={pct(retention.mature_retention)}
            note={t('progress.target', {
              target: retention.target,
              count: retention.mature_reviews,
            })}
          />
          <Tile
            label={t('progress.passRate')}
            value={pct(retention.pass_rate)}
            note={t('progress.reviewsWindow', {
              count: retention.all_reviews,
              days: retention.window_days,
            })}
          />
        </div>
      </Section>

      <Section title={t('progress.forecast')}>
        <Forecast days={stats.forecast} />
      </Section>

      <Section title={t('progress.cardStates')}>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {['new', 'learning', 'review', 'relearning'].map((key) => (
            <Tile key={key} label={t(`progress.state.${key}`)} value={states[key] ?? 0} />
          ))}
        </div>
      </Section>
    </div>
  );
};

export default Progress;
