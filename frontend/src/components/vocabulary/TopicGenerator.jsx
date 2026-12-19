import React, { useState } from 'react';
import { aiApi, vocabularyApi } from '../../api';
import { useI18n } from '../../i18n';
import { errorText } from '../../hooks/useApiError';
import { useBulkCreateWords } from '../../hooks/queries';
import { useToast } from '../ui/Toast';
import Icon from '../Icon';
import LevelBadge from '../ui/LevelBadge';

const LEVELS = ['beginner', 'intermediate', 'advanced'];

/** Generate a themed word list with AI, pick the words to keep, save to a new or existing list. */
const TopicGenerator = ({ lists, defaultListId, onClose, onSaved }) => {
  const { t } = useI18n();
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const [level, setLevel] = useState('intermediate');
  const [result, setResult] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [target, setTarget] = useState(defaultListId ? String(defaultListId) : 'new');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const bulkCreate = useBulkCreateWords();
  const toast = useToast();

  const generate = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await aiApi.topicList({ topic: topic.trim(), count: Number(count), level });
      setResult(data);
      setSelected(new Set(data.words.map((_, i) => i)));
    } catch (err) {
      setError(errorText(t, err, 'ai.failed'));
    } finally {
      setLoading(false);
    }
  };

  const toggle = (index) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });

  const save = async () => {
    const words = result.words.filter((_, i) => selected.has(i));
    if (!words.length) return;
    setSaving(true);
    setError('');
    try {
      let listId = target;
      if (target === 'new') {
        const res = await vocabularyApi.createList({
          name: result.name,
          description: result.description || '',
        });
        listId = res.list.id;
      }
      const res = await bulkCreate.mutateAsync({ listId, words });
      toast.success(t('topic.saved', { created: res.created, skipped: res.skipped?.length ?? 0 }));
      onSaved(listId);
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-label={t('topic.title')}
      className="mb-6 animate-enter space-y-3 rounded-lg border border-line bg-surface p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 font-medium">
          <Icon name="sparkle" className="h-4 w-4 text-accent" /> {t('topic.title')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="text-muted hover:text-fg"
        >
          <Icon name="x" />
        </button>
      </div>

      <form onSubmit={generate} className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <label htmlFor="topic-input" className="sr-only">
          {t('topic.topic')}
        </label>
        <input
          id="topic-input"
          required
          autoFocus
          placeholder={t('topic.placeholder')}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="input"
        />
        <label htmlFor="topic-count" className="sr-only">
          {t('topic.count')}
        </label>
        <select
          id="topic-count"
          value={count}
          onChange={(e) => setCount(e.target.value)}
          className="input w-auto"
        >
          {[5, 10, 15, 20, 30].map((n) => (
            <option key={n} value={n}>
              {t('topic.words', { count: n })}
            </option>
          ))}
        </select>
        <label htmlFor="topic-level" className="sr-only">
          {t('topic.level')}
        </label>
        <select
          id="topic-level"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="input w-auto"
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>
              {t(`topic.level.${l}`)}
            </option>
          ))}
        </select>
        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? t('ai.generating') : t('topic.generate')}
        </button>
      </form>

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      {result && (
        <>
          <div>
            <div className="font-medium">{result.name}</div>
            {result.description && <p className="text-xs text-muted">{result.description}</p>}
          </div>
          <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-md border border-line">
            {result.words.map((w, i) => (
              <li key={`${w.word}-${i}`}>
                <label className="flex cursor-pointer items-start gap-3 px-3 py-2 hover:bg-line/30">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={selected.has(i)}
                    onChange={() => toggle(i)}
                  />
                  <span className="min-w-0">
                    <span className="font-medium">{w.word}</span>
                    <LevelBadge level={w.level} className="ml-2 align-middle" />
                    {w.ipa && <span className="ml-2 text-xs text-muted">{w.ipa}</span>}
                    <span className="block text-xs text-muted">
                      {w.definition}
                      {w.meaning_vi && ` · ${w.meaning_vi}`}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <label htmlFor="topic-target" className="text-xs text-muted">
              {t('topic.saveTo')}
            </label>
            <select
              id="topic-target"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="input w-auto"
            >
              <option value="new">{t('topic.newList', { name: result.name })}</option>
              {lists.map((list) => (
                <option key={list.id} value={String(list.id)}>
                  {list.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || selected.size === 0}
              onClick={save}
              className="btn-primary"
            >
              {saving ? t('common.saving') : t('topic.save', { count: selected.size })}
            </button>
          </div>
        </>
      )}
    </section>
  );
};

export default TopicGenerator;
