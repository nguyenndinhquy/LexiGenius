import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import { parseTermList } from '../../lib/format';
import { useCreateWord } from '../../hooks/queries';
import { useApiErrorToast } from '../../hooks/useApiError';
import { useToast } from '../ui/Toast';
import AiPanel from './AiPanel';

const EMPTY = {
  word: '',
  ipa: '',
  definition: '',
  meaning_vi: '',
  example: '',
  mnemonic: '',
  synonyms: '',
  antonyms: '',
};

const Field = ({ id, label, ...props }) => (
  <div>
    <label htmlFor={id} className="mb-1 block text-xs text-muted">
      {label}
    </label>
    <input id={id} className="input" {...props} />
  </div>
);

const WordForm = ({ lists, defaultListId, onClose }) => {
  const { t } = useI18n();
  const [fields, setFields] = useState(EMPTY);
  const [listId, setListId] = useState(String(defaultListId || lists[0]?.id || ''));
  const [questions, setQuestions] = useState([]);
  const [saveQuestions, setSaveQuestions] = useState(true);
  const createWord = useCreateWord();
  const toast = useToast();
  const showError = useApiErrorToast();

  const set = (key) => (e) => setFields((prev) => ({ ...prev, [key]: e.target.value }));

  const applyAi = (pack) => {
    setFields((prev) => ({
      ...prev,
      ipa: pack.ipa || prev.ipa,
      definition: pack.definition || prev.definition,
      meaning_vi: pack.meaning_vi || prev.meaning_vi,
      example: pack.example || prev.example,
      mnemonic: pack.mnemonic || prev.mnemonic,
      synonyms: pack.synonyms?.length ? pack.synonyms.join(', ') : prev.synonyms,
      antonyms: pack.antonyms?.length ? pack.antonyms.join(', ') : prev.antonyms,
    }));
    setQuestions(Array.isArray(pack.questions) ? pack.questions : []);
    setSaveQuestions(true);
  };

  const submit = (e) => {
    e.preventDefault();
    if (!listId || !fields.word.trim()) return;
    const payload = {
      word: fields.word.trim(),
      ipa: fields.ipa.trim(),
      definition: fields.definition.trim(),
      meaning_vi: fields.meaning_vi.trim(),
      example: fields.example.trim(),
      mnemonic: fields.mnemonic.trim(),
      synonyms: parseTermList(fields.synonyms),
      antonyms: parseTermList(fields.antonyms),
    };
    if (saveQuestions && questions.length) {
      payload.questions = questions.map(({ question, options, answer_index, explanation }) => ({
        question,
        options,
        answer_index,
        explanation: explanation || '',
      }));
    }
    createWord.mutate(
      { listId, payload },
      {
        onSuccess: (word) => {
          toast.success(t('word.added', { word: word.word }));
          setFields(EMPTY);
          setQuestions([]);
          onClose();
        },
        onError: (err) => showError(err),
      }
    );
  };

  return (
    <form
      onSubmit={submit}
      aria-label={t('word.add')}
      className="mb-6 space-y-3 rounded-lg border border-line bg-surface p-4"
    >
      {!defaultListId && (
        <div>
          <label htmlFor="word-list" className="mb-1 block text-xs text-muted">
            {t('word.list')}
          </label>
          <select
            id="word-list"
            value={listId}
            onChange={(e) => setListId(e.target.value)}
            className="input"
          >
            {lists.map((list) => (
              <option key={list.id} value={String(list.id)}>
                {list.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <Field
          id="word-word"
          label={t('word.word')}
          required
          autoFocus
          value={fields.word}
          onChange={set('word')}
        />
        <Field
          id="word-ipa"
          label={t('word.ipa')}
          value={fields.ipa}
          onChange={set('ipa')}
          placeholder="/…/"
        />
      </div>
      <AiPanel
        word={fields.word}
        questions={questions}
        saveQuestions={saveQuestions}
        onSaveQuestionsChange={setSaveQuestions}
        onApply={applyAi}
      />
      <Field
        id="word-definition"
        label={t('word.definition')}
        value={fields.definition}
        onChange={set('definition')}
      />
      <Field
        id="word-vi"
        label={t('word.vietnamese')}
        value={fields.meaning_vi}
        onChange={set('meaning_vi')}
      />
      <Field
        id="word-example"
        label={t('word.example')}
        value={fields.example}
        onChange={set('example')}
      />
      <Field
        id="word-mnemonic"
        label={t('word.mnemonic')}
        value={fields.mnemonic}
        onChange={set('mnemonic')}
        placeholder={t('word.mnemonicHint')}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          id="word-synonyms"
          label={t('word.synonyms')}
          value={fields.synonyms}
          onChange={set('synonyms')}
          placeholder={t('word.commaSeparated')}
        />
        <Field
          id="word-antonyms"
          label={t('word.antonyms')}
          value={fields.antonyms}
          onChange={set('antonyms')}
          placeholder={t('word.commaSeparated')}
        />
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="btn text-muted hover:text-fg">
          {t('common.cancel')}
        </button>
        <button type="submit" disabled={createWord.isPending} className="btn-primary">
          {createWord.isPending ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </form>
  );
};

export default WordForm;
