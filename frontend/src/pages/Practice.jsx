import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { vocabularyApi } from '../api';
import { useI18n } from '../i18n';
import { shuffle } from '../lib/format';
import { isSpeechSupported } from '../lib/speech';
import { useLists } from '../hooks/queries';
import { errorText } from '../hooks/useApiError';
import MultipleChoice from '../components/practice/MultipleChoice';
import TypeAnswer from '../components/practice/TypeAnswer';

const ROUND_SIZE = 10;
const MODES = [
  { key: 'choice', label: 'practice.mode.choice', hint: 'practice.mode.choiceHint' },
  { key: 'typing', label: 'practice.mode.typing', hint: 'practice.mode.typingHint' },
  {
    key: 'listen',
    label: 'practice.mode.listen',
    hint: 'practice.mode.listenHint',
    needsSpeech: true,
  },
];

async function loadRound(mode, listId) {
  const params = listId ? { list_id: listId } : undefined;
  if (mode === 'choice') {
    const res = await vocabularyApi.getQuiz({ ...params, limit: ROUND_SIZE });
    return res?.questions || [];
  }
  const res = listId ? await vocabularyApi.getListWords(listId) : await vocabularyApi.getAllWords();
  const words = (res?.words || []).filter((w) =>
    mode === 'typing' ? w.definition || w.meaning_vi : true
  );
  return shuffle(words).slice(0, ROUND_SIZE);
}

const Practice = () => {
  const { t } = useI18n();
  const { data: lists = [] } = useLists();
  const [mode, setMode] = useState('choice');
  const [listId, setListId] = useState('');
  const [items, setItems] = useState(null);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const speechOk = isSpeechSupported();

  const start = async () => {
    setLoading(true);
    setError('');
    try {
      const round = await loadRound(mode, listId);
      setItems(round);
      setIndex(0);
      setScore(0);
    } catch (err) {
      setError(errorText(t, err));
    } finally {
      setLoading(false);
    }
  };

  const onAnswered = (correct) => {
    if (correct) setScore((s) => s + 1);
  };
  const onNext = () => setIndex((i) => i + 1);

  if (items && index < items.length) {
    const item = items[index];
    return (
      <section className="mx-auto max-w-xl">
        <div className="mb-8 flex items-center justify-between text-xs text-muted">
          <span>
            {index + 1} / {items.length}
          </span>
          <span>{t('practice.score', { score })}</span>
          <button type="button" onClick={() => setItems(null)} className="hover:text-fg">
            {t('practice.quit')}
          </button>
        </div>
        {mode === 'choice' ? (
          <MultipleChoice key={index} item={item} onAnswered={onAnswered} onNext={onNext} />
        ) : (
          <TypeAnswer key={index} word={item} mode={mode} onAnswered={onAnswered} onNext={onNext} />
        )}
      </section>
    );
  }

  const finished = items && items.length > 0 && index >= items.length;

  return (
    <section className="mx-auto max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">{t('nav.practice')}</h1>
      <p className="mt-1 text-muted">{t('practice.subtitle')}</p>

      {finished && (
        <div className="mt-6 rounded-lg border border-line bg-surface p-4" aria-live="polite">
          <div className="font-medium">{t('practice.finished')}</div>
          <p className="mt-1 text-muted">{t('practice.result', { score, total: items.length })}</p>
        </div>
      )}
      {items && items.length === 0 && (
        <p className="mt-6 text-muted">
          {mode === 'choice' ? t('practice.notEnoughQuiz') : t('practice.noWords')}{' '}
          <Link to="/vocabulary" className="text-accent hover:underline">
            {t('nav.vocabulary')}
          </Link>
        </p>
      )}

      <fieldset className="mt-8">
        <legend className="mb-2 text-xs uppercase tracking-wide text-muted">
          {t('practice.mode')}
        </legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {MODES.map((m) => {
            const disabled = m.needsSpeech && !speechOk;
            return (
              <label
                key={m.key}
                className={`cursor-pointer rounded-md border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                  mode === m.key ? 'border-accent' : 'border-line hover:bg-line/30'
                } ${disabled ? 'cursor-not-allowed opacity-40' : ''}`}
              >
                <input
                  type="radio"
                  name="practice-mode"
                  value={m.key}
                  checked={mode === m.key}
                  disabled={disabled}
                  onChange={() => setMode(m.key)}
                  className="sr-only"
                />
                <span className="block font-medium">{t(m.label)}</span>
                <span className="mt-0.5 block text-xs text-muted">
                  {disabled ? t('practice.noSpeech') : t(m.hint)}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="practice-list" className="mb-1 block text-xs text-muted">
            {t('review.deck')}
          </label>
          <select
            id="practice-list"
            value={listId}
            onChange={(e) => setListId(e.target.value)}
            className="input w-auto"
          >
            <option value="">{t('lists.all')}</option>
            {lists.map((list) => (
              <option key={list.id} value={String(list.id)}>
                {list.name}
              </option>
            ))}
          </select>
        </div>
        <button type="button" disabled={loading} onClick={start} className="btn-primary">
          {loading ? t('common.loading') : finished ? t('practice.again') : t('practice.start')}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-danger">
          {error}
        </p>
      )}
    </section>
  );
};

export default Practice;
