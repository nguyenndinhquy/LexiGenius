import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { aiApi, vocabularyApi } from '../api';
import Icon from './Icon';

const FILTERS = [
  { key: 'all', label: 'All words' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'learned', label: 'Learned' },
  { key: 'learning', label: 'Learning' },
];

const hoverReveal = 'sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100';
const iconBtn =
  'flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-line/50 hover:text-fg';

const Vocabulary = () => {
  const [lists, setLists] = useState([]);
  const [selectedListId, setSelectedListId] = useState('all');
  const [words, setWords] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showListForm, setShowListForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');

  const [showWordForm, setShowWordForm] = useState(false);
  const [wordListId, setWordListId] = useState('');
  const [newWord, setNewWord] = useState('');
  const [newDefinition, setNewDefinition] = useState('');
  const [newExample, setNewExample] = useState('');
  const [aiQuestions, setAiQuestions] = useState([]);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [pendingDelete, setPendingDelete] = useState(null);
  const deleteTimer = useRef(null);

  const loadData = useCallback(async (listId) => {
    setLoading(true);
    setError('');
    try {
      const [listsRes, wordsRes] = await Promise.all([
        vocabularyApi.getLists(),
        listId === 'all' ? vocabularyApi.getAllWords() : vocabularyApi.getListWords(listId),
      ]);
      const loadedLists = listsRes?.lists || [];
      setLists(loadedLists);
      setWords(wordsRes?.words || []);
      setWordListId((current) =>
        current || loadedLists.length === 0 ? current : String(loadedLists[0].id)
      );
    } catch (err) {
      setError(err.message || 'Failed to load vocabulary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(selectedListId);
  }, [selectedListId, loadData]);

  const filteredVocabulary = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return words.filter((item) => {
      if (statusFilter === 'favorites' && !item.is_favorite) return false;
      if (statusFilter === 'learned' && !item.is_learned) return false;
      if (statusFilter === 'learning' && item.is_learned) return false;
      if (!query) return true;
      return (
        item.word.toLowerCase().includes(query) ||
        (item.definition || '').toLowerCase().includes(query) ||
        (item.example || '').toLowerCase().includes(query)
      );
    });
  }, [words, searchTerm, statusFilter]);

  const handleCreateList = async (e) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await vocabularyApi.createList({
        name: newListName.trim(),
        description: newListDesc.trim(),
      });
      const created = res.list;
      setLists((prev) => [created, ...prev]);
      setWordListId(String(created.id));
      setSelectedListId(String(created.id));
      setNewListName('');
      setNewListDesc('');
      setShowListForm(false);
    } catch (err) {
      setError(err.message || 'Failed to create list.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateWord = async (e) => {
    e.preventDefault();
    const targetListId = selectedListId !== 'all' ? selectedListId : wordListId;
    if (!targetListId || !newWord.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await vocabularyApi.createWord(targetListId, {
        word: newWord.trim(),
        definition: newDefinition.trim(),
        example: newExample.trim(),
      });
      setWords((prev) => [res.word, ...prev]);
      setLists((prev) =>
        prev.map((l) =>
          String(l.id) === String(targetListId) ? { ...l, word_count: l.word_count + 1 } : l
        )
      );
      setNewWord('');
      setNewDefinition('');
      setNewExample('');
      setAiQuestions([]);
      setShowWordForm(false);
    } catch (err) {
      setError(err.message || 'Failed to add word.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateAi = async () => {
    if (!newWord.trim() || generating) return;
    setGenerating(true);
    setError('');
    try {
      const pack = await aiApi.generate(newWord.trim());
      if (pack?.definition) setNewDefinition(pack.definition);
      if (pack?.example) setNewExample(pack.example);
      setAiQuestions(Array.isArray(pack?.questions) ? pack.questions : []);
    } catch (err) {
      setError(err.message || 'Failed to generate with AI.');
    } finally {
      setGenerating(false);
    }
  };

  const patchWord = async (item, patch, failMessage) => {
    const revert = Object.fromEntries(Object.keys(patch).map((k) => [k, item[k]]));
    setWords((prev) => prev.map((w) => (w.id === item.id ? { ...w, ...patch } : w)));
    try {
      const res = await vocabularyApi.updateWord(item.id, patch);
      setWords((prev) => prev.map((w) => (w.id === item.id ? res.word : w)));
    } catch (err) {
      setWords((prev) => prev.map((w) => (w.id === item.id ? { ...w, ...revert } : w)));
      setError(err.message || failMessage);
    }
  };

  const handleToggleFavorite = (item) =>
    patchWord(item, { is_favorite: !item.is_favorite }, 'Failed to update favorite.');
  const handleToggleLearned = (item) =>
    patchWord(item, { is_learned: !item.is_learned }, 'Failed to update learned status.');

  // Deferred delete: hide immediately, commit after a short window so the user can undo.
  const commitDelete = useCallback(async (item) => {
    try {
      await vocabularyApi.deleteWord(item.id);
      setLists((prev) =>
        prev.map((l) =>
          l.id === item.list_id ? { ...l, word_count: Math.max(0, l.word_count - 1) } : l
        )
      );
    } catch (err) {
      setWords((prev) => [item, ...prev]);
      setError(err.message || 'Failed to delete word.');
    }
  }, []);

  const handleDeleteWord = (item) => {
    if (pendingDelete) {
      clearTimeout(deleteTimer.current);
      commitDelete(pendingDelete);
    }
    setWords((prev) => prev.filter((w) => w.id !== item.id));
    setPendingDelete(item);
    deleteTimer.current = setTimeout(() => {
      setPendingDelete(null);
      commitDelete(item);
    }, 5000);
  };

  const undoDelete = () => {
    clearTimeout(deleteTimer.current);
    setWords((prev) => [pendingDelete, ...prev]);
    setPendingDelete(null);
  };

  useEffect(() => () => clearTimeout(deleteTimer.current), []);

  const learnedCount = filteredVocabulary.filter((w) => w.is_learned).length;

  return (
    <section className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Vocabulary</h1>
          <p className="mt-1 text-muted">
            {filteredVocabulary.length} {filteredVocabulary.length === 1 ? 'word' : 'words'}
            {filteredVocabulary.length > 0 && ` · ${learnedCount} learned`}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setShowListForm((prev) => !prev);
              setShowWordForm(false);
            }}
            className="btn-ghost"
          >
            New list
          </button>
          <button
            type="button"
            disabled={lists.length === 0}
            onClick={() => {
              setShowWordForm((prev) => !prev);
              setShowListForm(false);
            }}
            className="btn-primary"
          >
            <Icon name="plus" /> Add word
          </button>
        </div>
      </div>

      {error && <p className="mb-4 text-danger">{error}</p>}

      {showListForm && (
        <form
          onSubmit={handleCreateList}
          className="mb-6 space-y-3 rounded-lg border border-line bg-surface p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              autoFocus
              placeholder="List name"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              className="input"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newListDesc}
              onChange={(e) => setNewListDesc(e.target.value)}
              className="input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowListForm(false)}
              className="btn text-muted hover:text-fg"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              Create
            </button>
          </div>
        </form>
      )}

      {showWordForm && lists.length > 0 && (
        <form
          onSubmit={handleCreateWord}
          className="mb-6 space-y-3 rounded-lg border border-line bg-surface p-4"
        >
          {selectedListId === 'all' && (
            <select
              value={wordListId}
              onChange={(e) => setWordListId(e.target.value)}
              className="input"
              aria-label="List"
            >
              {lists.map((list) => (
                <option key={list.id} value={String(list.id)}>
                  {list.name}
                </option>
              ))}
            </select>
          )}
          <div>
            <input
              type="text"
              required
              autoFocus
              placeholder="Word"
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              className="input"
            />
            <button
              type="button"
              disabled={!newWord.trim() || generating}
              onClick={handleGenerateAi}
              className="mt-2 inline-flex items-center gap-1.5 text-xs text-accent hover:underline disabled:opacity-40 disabled:no-underline"
            >
              <Icon name="sparkle" className="h-3.5 w-3.5" />
              {generating ? 'Generating…' : 'Fill with AI'}
            </button>
          </div>
          <input
            type="text"
            placeholder="Definition"
            value={newDefinition}
            onChange={(e) => setNewDefinition(e.target.value)}
            className="input"
          />
          <input
            type="text"
            placeholder="Example sentence (optional)"
            value={newExample}
            onChange={(e) => setNewExample(e.target.value)}
            className="input"
          />
          {aiQuestions.length > 0 && (
            <ul className="space-y-1 border-l-2 border-line pl-3 text-muted">
              {aiQuestions.map((q, idx) => (
                <li key={idx}>
                  {q.question} <span className="text-fg">— {q.answer}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowWordForm(false)}
              className="btn text-muted hover:text-fg"
            >
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              Save
            </button>
          </div>
        </form>
      )}

      <div className="mb-2 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            placeholder="Search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input pl-9"
          />
        </div>
        <select
          value={selectedListId}
          onChange={(e) => setSelectedListId(e.target.value)}
          className="input w-auto"
          aria-label="List"
        >
          <option value="all">All lists</option>
          {lists.map((list) => (
            <option key={list.id} value={String(list.id)}>
              {list.name} ({list.word_count})
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input w-auto"
          aria-label="Filter"
        >
          {FILTERS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-16 text-center text-muted">Loading…</div>
      ) : filteredVocabulary.length === 0 ? (
        <div className="py-16 text-center text-muted">
          {lists.length === 0
            ? 'No lists yet. Create one to start adding words.'
            : 'No words match. Add a word or adjust the filters.'}
        </div>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {filteredVocabulary.map((item) => (
            <li key={item.id} className="group flex items-start justify-between gap-4 py-4">
              <div className="min-w-0">
                <div className="font-medium">{item.word}</div>
                <p className="mt-0.5 text-muted">{item.definition || 'No definition yet.'}</p>
                {item.example && (
                  <p className="mt-1 text-xs italic text-muted">“{item.example}”</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(item)}
                  aria-label={item.is_favorite ? 'Remove from favorites' : 'Add to favorites'}
                  className={`${iconBtn} ${item.is_favorite ? 'text-danger' : hoverReveal}`}
                >
                  <Icon name="heart" filled={item.is_favorite} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteWord(item)}
                  aria-label="Delete word"
                  className={`${iconBtn} hover:text-danger ${hoverReveal}`}
                >
                  <Icon name="x" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleLearned(item)}
                  aria-label={item.is_learned ? 'Mark as learning' : 'Mark as learned'}
                  title={item.is_learned ? 'Learned' : 'Learning'}
                  className={`${iconBtn} ${item.is_learned ? 'text-success' : ''}`}
                >
                  <Icon name="check" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pendingDelete && (
        <div className="fixed bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-4 rounded-lg border border-line bg-surface px-4 py-2.5">
          <span>
            Deleted <span className="font-medium">{pendingDelete.word}</span>
          </span>
          <button
            type="button"
            onClick={undoDelete}
            className="font-medium text-accent hover:underline"
          >
            Undo
          </button>
        </div>
      )}
    </section>
  );
};

export default Vocabulary;
