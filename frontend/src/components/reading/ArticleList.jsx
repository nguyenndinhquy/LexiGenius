import React from 'react';
import { useI18n } from '../../i18n';
import { useArticles } from '../../hooks/queries';
import { errorText } from '../../hooks/useApiError';
import Highlight from '../ui/Highlight';
import Skeleton from '../ui/Skeleton';

const SOURCE_NAMES = { guardian: 'The Guardian', wikipedia: 'Wikipedia' };

const ArticleCard = ({ article, index }) => (
  <li style={{ '--i': index }}>
    <a
      href={article.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-lg border border-line bg-surface p-3 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-sm"
    >
      <span className="flex items-start justify-between gap-3">
        <span className="font-medium leading-snug group-hover:text-accent">{article.title}</span>
        <span
          aria-hidden="true"
          className="text-muted transition-transform group-hover:translate-x-0.5"
        >
          ↗
        </span>
      </span>
      {article.snippet && (
        <span className="mt-1.5 block text-xs leading-relaxed text-muted">
          <Highlight text={article.snippet} words={article.matched} />
        </span>
      )}
      <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
        <span>
          {[article.source, article.section, article.published].filter(Boolean).join(' · ')}
        </span>
        {article.matched.map((word) => (
          <span key={word} className="rounded-full bg-accent/10 px-1.5 text-accent">
            {word}
          </span>
        ))}
      </span>
    </a>
  </li>
);

/** Real articles that use the learner's words: one word (``wordId``) or a list with filters. */
const ArticleList = ({ wordId, listId, level, topic }) => {
  const { t } = useI18n();
  const params = wordId ? { word_id: wordId } : { list_id: listId, level, topic };
  const { data, error, isPending, refetch } = useArticles(params);

  if (isPending) return <Skeleton lines={4} label={t('reading.searching')} />;
  if (error) {
    return (
      <p role="alert" className="py-3 text-xs text-danger">
        {errorText(t, error)}
        <button type="button" onClick={() => refetch()} className="ml-2 underline">
          {t('common.retry')}
        </button>
      </p>
    );
  }
  if (!data.articles.length) {
    return <p className="py-3 text-xs text-muted">{t('reading.noArticles')}</p>;
  }
  return (
    <div>
      <ul className="stagger grid gap-2">
        {data.articles.map((article, i) => (
          <ArticleCard key={article.url} article={article} index={i} />
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted">
        {t('reading.via', { source: SOURCE_NAMES[data.source] || data.source })}
      </p>
    </div>
  );
};

export default ArticleList;
