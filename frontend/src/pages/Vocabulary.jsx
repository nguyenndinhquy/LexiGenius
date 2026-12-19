import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { aiApi } from '../api';
import { useI18n } from '../i18n';
import {
  useDeleteWord,
  useInvalidateVocabulary,
  useLists,
  useUpdateWord,
  useWords,
} from '../hooks/queries';
import { errorText, useApiErrorToast } from '../hooks/useApiError';
import { CEFR_LEVELS, wordFacets } from '../lib/vocab';
import { useToast } from '../components/ui/Toast';
import Icon from '../components/Icon';
import Skeleton from '../components/ui/Skeleton';
import ListSidebar from '../components/vocabulary/ListSidebar';
import WordTable from '../components/vocabulary/WordTable';
import WordForm from '../components/vocabulary/WordForm';
import TopicGenerator from '../components/vocabulary/TopicGenerator';
import ReadingPanel from '../components/reading/ReadingPanel';

const FILTERS = ['all', 'favorites', 'learned', 'learning'];
// One AI call levels up to 40 words; stop after a few rounds to respect the rate limit.
const MAX_CLASSIFY_ROUNDS = 3;

function matches(item, query, filter, levels, topic) {
  if (levels.size && !levels.has(CEFR_LEVELS.includes(item.level) ? item.level : 'none')) {
    return false;
  }
  if (topic && (item.topic || '').trim().toLowerCase() !== topic) return false;
  if (filter === 'favorites' && !item.is_favorite) return false;
  if (filter === 'learned' && !item.is_learned) return false;
  if (filter === 'learning' && item.is_learned) return false;
  if (!query) return true;
  return [item.word, item.definition, item.example, item.meaning_vi].some((field) =>
    (field || '').toLowerCase().includes(query)
  );
}

const Vocabulary = () => {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedListId = searchParams.get('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [levels, setLevels] = useState(() => new Set());
  const [topic, setTopic] = useState('');
  const [panel, setPanel] = useState(null); // 'word' | 'topic' | 'reading' | null
  const [hiddenIds, setHiddenIds] = useState(() => new Set());

  const listsQuery = useLists();
  const wordsQuery = useWords(selectedListId);
  const updateWord = useUpdateWord();
  const deleteWord = useDeleteWord();
  const toast = useToast();
  const showError = useApiErrorToast();
  const invalidate = useInvalidateVocabulary();

  const lists = useMemo(() => listsQuery.data || [], [listsQuery.data]);
  const words = useMemo(() => wordsQuery.data?.words || [], [wordsQuery.data]);
  const totalWords = wordsQuery.data?.total ?? 0;
  const selectedList = lists.find((l) => String(l.id) === String(selectedListId));

  const facets = useMemo(() => wordFacets(words), [words]);
  const visible = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return words.filter(
      (w) => !hiddenIds.has(w.id) && matches(w, query, filter, levels, topic.toLowerCase())
    );
  }, [words, hiddenIds, searchTerm, filter, levels, topic]);

  const selectList = (id) => {
    setSearchParams(id ? { list: String(id) } : {});
    setPanel(null);
    setLevels(new Set());
    setTopic('');
  };

  const togglePanel = (name) => setPanel((current) => (current === name ? null : name));

  const toggleLevel = (level) =>
    setLevels((prev) => {
      const next = new Set(prev);
      if (!next.delete(level)) next.add(level);
      return next;
    });

  const classify = useMutation({
    mutationFn: async () => {
      let updated = 0;
      let remaining = 0;
      for (let round = 0; round < MAX_CLASSIFY_ROUNDS; round += 1) {
        const result = await aiApi.classify(Number(selectedListId));
        updated += result.updated;
        remaining = result.remaining;
        if (!remaining || !result.updated) break;
      }
      return { updated, remaining };
    },
    onSuccess: ({ updated, remaining }) => {
      invalidate();
      toast.success(
        remaining
          ? t('classify.partial', { count: updated, remaining })
          : t('classify.done', { count: updated })
      );
    },
    onError: (err) => showError(err, 'ai.failed'),
  });

  const patch = (item, change) =>
    updateWord.mutate({ word: item, patch: change }, { onError: (err) => showError(err) });

  // Deferred delete: hide now, commit when the undo toast closes.
  const handleDelete = (item) => {
    setHiddenIds((prev) => new Set(prev).add(item.id));
    let undone = false;
    const unhide = () =>
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    toast.show(t('word.deleted', { word: item.word }), {
      duration: 5000,
      action: {
        label: t('common.undo'),
        onClick: () => {
          undone = true;
          unhide();
        },
      },
      onClose: () => {
        if (undone) return;
        deleteWord.mutate(item.id, {
          onSuccess: unhide,
          onError: (err) => {
            unhide();
            showError(err);
          },
        });
      },
    });
  };

  const learnedCount = visible.filter((w) => w.is_learned).length;
  const loading = listsQuery.isLoading || wordsQuery.isLoading;
  const loadError = listsQuery.error || wordsQuery.error;

  return (
    <div className="grid gap-8 md:grid-cols-[14rem_1fr]">
      <ListSidebar lists={lists} selectedId={selectedListId} onSelect={selectList} />

      <section className="min-w-0">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {selectedList?.name || t('nav.vocabulary')}
            </h1>
            <p className="mt-1 text-muted">
              {t('vocab.count', { count: visible.length })}
              {visible.length > 0 && ` · ${t('vocab.learnedCount', { count: learnedCount })}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={words.length === 0}
              onClick={() => togglePanel('reading')}
              aria-expanded={panel === 'reading'}
              className="btn-ghost"
            >
              <Icon name="book" /> {t('reading.button')}
            </button>
            <button
              type="button"
              onClick={() => togglePanel('topic')}
              aria-expanded={panel === 'topic'}
              className="btn-ghost"
            >
              <Icon name="sparkle" /> {t('topic.button')}
            </button>
            <button
              type="button"
              disabled={lists.length === 0}
              onClick={() => togglePanel('word')}
              aria-expanded={panel === 'word'}
              className="btn-primary"
            >
              <Icon name="plus" /> {t('word.add')}
            </button>
          </div>
        </div>

        {panel === 'word' && lists.length > 0 && (
          <WordForm lists={lists} defaultListId={selectedListId} onClose={() => setPanel(null)} />
        )}
        {panel === 'topic' && (
          <TopicGenerator
            lists={lists}
            defaultListId={selectedListId}
            onClose={() => setPanel(null)}
            onSaved={(listId) => selectList(listId)}
          />
        )}
        {panel === 'reading' && (
          <ReadingPanel
            listId={selectedListId}
            level={[...levels].join(',')}
            topic={topic}
            onClose={() => setPanel(null)}
          />
        )}

        <div className="mb-2 flex flex-wrap gap-2">
          <div className="relative min-w-48 flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <label htmlFor="word-search" className="sr-only">
              {t('vocab.search')}
            </label>
            <input
              id="word-search"
              type="search"
              placeholder={t('vocab.search')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input pl-9"
            />
          </div>
          <label htmlFor="word-filter" className="sr-only">
            {t('vocab.filter')}
          </label>
          <select
            id="word-filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="input w-auto"
          >
            {FILTERS.map((key) => (
              <option key={key} value={key}>
                {t(`filter.${key}`)}
              </option>
            ))}
          </select>
          {facets.topics.length > 0 && (
            <>
              <label htmlFor="word-topic" className="sr-only">
                {t('vocab.topic')}
              </label>
              <select
                id="word-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="input w-auto max-w-48"
              >
                <option value="">{t('vocab.allTopics')}</option>
                {facets.topics.map((entry) => (
                  <option key={entry.topic} value={entry.topic}>
                    {entry.topic} ({entry.count})
                  </option>
                ))}
              </select>
            </>
          )}
        </div>

        {words.length > 0 && (
          <div
            role="group"
            aria-label={t('vocab.level')}
            className="mb-3 flex flex-wrap items-center gap-1.5"
          >
            {[...CEFR_LEVELS, 'none'].map(
              (level) =>
                facets.levels[level] > 0 && (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={levels.has(level)}
                    onClick={() => toggleLevel(level)}
                    className={levels.has(level) ? 'chip-on' : 'chip'}
                  >
                    {level === 'none' ? t('vocab.noLevel') : level}
                    <span className="tabular-nums opacity-70">{facets.levels[level]}</span>
                  </button>
                )
            )}
            {selectedListId && facets.levels.none > 0 && (
              <button
                type="button"
                onClick={() => classify.mutate()}
                disabled={classify.isPending}
                className="ml-auto inline-flex items-center gap-1 text-xs text-accent hover:underline disabled:opacity-50"
              >
                <Icon
                  name="sparkle"
                  className={`h-3.5 w-3.5 ${classify.isPending ? 'animate-spin' : ''}`}
                />
                {classify.isPending ? t('classify.working') : t('classify.button')}
              </button>
            )}
          </div>
        )}

        {loadError ? (
          <div role="alert" className="py-16 text-center text-danger">
            {errorText(t, loadError)}
            <button type="button" onClick={() => wordsQuery.refetch()} className="ml-3 underline">
              {t('common.retry')}
            </button>
          </div>
        ) : loading ? (
          <Skeleton lines={6} label={t('common.loading')} />
        ) : (
          <>
            <WordTable
              words={visible}
              emptyMessage={lists.length === 0 ? t('vocab.noLists') : t('vocab.noMatches')}
              onToggleFavorite={(item) => patch(item, { is_favorite: !item.is_favorite })}
              onToggleLearned={(item) => patch(item, { is_learned: !item.is_learned })}
              onDelete={handleDelete}
              onUpdate={patch}
            />
            {totalWords > words.length && (
              <p className="mt-3 text-center text-xs text-muted">
                {t('vocab.truncated', { shown: words.length, total: totalWords })}
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
};

export default Vocabulary;
