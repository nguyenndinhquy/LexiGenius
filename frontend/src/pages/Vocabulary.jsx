import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n';
import { useDeleteWord, useLists, useUpdateWord, useWords } from '../hooks/queries';
import { errorText, useApiErrorToast } from '../hooks/useApiError';
import { useToast } from '../components/ui/Toast';
import Icon from '../components/Icon';
import ListSidebar from '../components/vocabulary/ListSidebar';
import WordTable from '../components/vocabulary/WordTable';
import WordForm from '../components/vocabulary/WordForm';
import TopicGenerator from '../components/vocabulary/TopicGenerator';

const FILTERS = ['all', 'favorites', 'learned', 'learning'];

function matches(item, query, filter) {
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
  const [panel, setPanel] = useState(null); // 'word' | 'topic' | null
  const [hiddenIds, setHiddenIds] = useState(() => new Set());

  const listsQuery = useLists();
  const wordsQuery = useWords(selectedListId);
  const updateWord = useUpdateWord();
  const deleteWord = useDeleteWord();
  const toast = useToast();
  const showError = useApiErrorToast();

  const lists = useMemo(() => listsQuery.data || [], [listsQuery.data]);
  const words = useMemo(() => wordsQuery.data?.words || [], [wordsQuery.data]);
  const totalWords = wordsQuery.data?.total ?? 0;
  const selectedList = lists.find((l) => String(l.id) === String(selectedListId));

  const visible = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return words.filter((w) => !hiddenIds.has(w.id) && matches(w, query, filter));
  }, [words, hiddenIds, searchTerm, filter]);

  const selectList = (id) => {
    setSearchParams(id ? { list: String(id) } : {});
    setPanel(null);
  };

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
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPanel((p) => (p === 'topic' ? null : 'topic'))}
              aria-expanded={panel === 'topic'}
              className="btn-ghost"
            >
              <Icon name="sparkle" /> {t('topic.button')}
            </button>
            <button
              type="button"
              disabled={lists.length === 0}
              onClick={() => setPanel((p) => (p === 'word' ? null : 'word'))}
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
        </div>

        {loadError ? (
          <div role="alert" className="py-16 text-center text-danger">
            {errorText(t, loadError)}
            <button type="button" onClick={() => wordsQuery.refetch()} className="ml-3 underline">
              {t('common.retry')}
            </button>
          </div>
        ) : loading ? (
          <div className="py-16 text-center text-muted">{t('common.loading')}</div>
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
