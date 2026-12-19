import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { readingApi } from '../../api';
import { useI18n } from '../../i18n';
import { errorText } from '../../hooks/useApiError';
import { CEFR_LEVELS } from '../../lib/vocab';
import Icon from '../Icon';
import Highlight from '../ui/Highlight';
import Skeleton from '../ui/Skeleton';
import ArticleList from './ArticleList';

const TABS = ['articles', 'story'];

/** An AI-written graded text built around the learner's words. */
const AiReading = ({ listId, level: filterLevel, topic }) => {
  const { t } = useI18n();
  const [level, setLevel] = useState(CEFR_LEVELS.includes(filterLevel) ? filterLevel : 'B1');
  const story = useMutation({
    mutationFn: () =>
      readingApi.generate({ list_id: listId ? Number(listId) : null, level, topic }),
  });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="reading-level" className="text-xs text-muted">
          {t('topic.level')}
        </label>
        <select
          id="reading-level"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="input w-auto py-1"
        >
          {CEFR_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => story.mutate()}
          disabled={story.isPending}
          className="btn-primary py-1.5"
        >
          <Icon name="sparkle" className={`h-4 w-4 ${story.isPending ? 'animate-spin' : ''}`} />
          {story.isPending ? t('ai.generating') : t('reading.write')}
        </button>
      </div>

      {story.isPending && <Skeleton lines={6} label={t('ai.generating')} />}
      {story.error && (
        <p role="alert" className="mt-3 text-xs text-danger">
          {errorText(t, story.error, 'ai.failed')}
        </p>
      )}
      {story.data && !story.isPending && (
        <article className="mt-4 animate-enter">
          <h3 className="font-semibold">{story.data.title}</h3>
          <div className="mt-2 space-y-2 leading-relaxed">
            {story.data.text.split(/\n+/).map((paragraph, i) => (
              <p key={i}>
                <Highlight text={paragraph} words={story.data.words} />
              </p>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-muted">
            {t('reading.used', {
              used: story.data.used_words.length,
              total: story.data.words.length,
            })}
          </p>
        </article>
      )}
    </div>
  );
};

/** Reading practice for the current list and filters: real articles or an AI story. */
const ReadingPanel = ({ listId, level, topic, onClose }) => {
  const { t } = useI18n();
  const [tab, setTab] = useState('articles');

  return (
    <section
      aria-label={t('reading.title')}
      className="mb-6 animate-enter rounded-lg border border-line bg-surface p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div role="tablist" aria-label={t('reading.title')} className="flex gap-1">
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={tab === key ? 'chip-on' : 'chip'}
            >
              {t(`reading.tab.${key}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="rounded-md p-1 text-muted hover:bg-line/50 hover:text-fg"
        >
          <Icon name="x" />
        </button>
      </div>
      <div role="tabpanel">
        {tab === 'articles' ? (
          <ArticleList listId={listId} level={level} topic={topic} />
        ) : (
          <AiReading listId={listId} level={level} topic={topic} />
        )}
      </div>
    </section>
  );
};

export default ReadingPanel;
