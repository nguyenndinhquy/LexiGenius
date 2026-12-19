import React from 'react';
import { useI18n } from '../i18n';
import { Link } from 'react-router-dom';
import { useLeeches, useProgress } from '../hooks/queries';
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

/** Cards forgotten again and again: rewrite them or add a memory hook. */
const Leeches = () => {
  const { t } = useI18n();
  const { data } = useLeeches();
  const leeches = data?.reviews || [];
  return (
    <>
      <p className="mb-3 text-xs text-muted">
        {t('progress.leechesHint', { threshold: data?.threshold ?? 8 })}
      </p>
      {leeches.length === 0 ? (
        <p className="text-sm text-muted">{t('progress.noLeeches')}</p>
      ) : (
        <ul className="stagger divide-y divide-line border-y border-line">
          {leeches.map((card, i) => (
            <li
              key={card.id}
              style={{ '--i': i }}
              className="flex items-baseline justify-between gap-4 py-2 text-sm"
            >
              <Link
                to={`/vocabulary?list=${card.word.list_id}`}
                className="font-medium hover:underline"
              >
                {card.word.word}
              </Link>
              <span className="text-xs text-muted">
                {t(`review.type.${card.card_type}`)} ·{' '}
                {t('progress.lapses', { count: card.lapses })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
};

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

      <Section title={t('progress.leeches')}>
        <Leeches />
      </Section>
    </div>
  );
};

export default Progress;
