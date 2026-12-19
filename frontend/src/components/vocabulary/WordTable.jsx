import React, { useState } from 'react';
import { useI18n } from '../../i18n';
import Icon from '../Icon';
import SpeakButton from './SpeakButton';

const hoverReveal = 'sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100';
const iconBtn =
  'flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-line/50 hover:text-fg';

const TermChips = ({ label, items }) =>
  items?.length ? (
    <p className="mt-1 text-xs text-muted">
      <span className="mr-1">{label}:</span>
      {items.join(', ')}
    </p>
  ) : null;

/** Inline editor for a word's memory hook (keyword method, image, word root). */
const MnemonicEditor = ({ item, onUpdate }) => {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(item.mnemonic || '');
  const inputId = `word-mnemonic-${item.id}`;

  if (!editing) {
    return (
      <p className="mt-1 text-xs">
        <span className="mr-1 text-muted">{t('word.mnemonic')}:</span>
        {item.mnemonic}
        {onUpdate && (
          <button
            type="button"
            onClick={() => {
              setValue(item.mnemonic || '');
              setEditing(true);
            }}
            className="ml-2 text-accent hover:underline"
          >
            {item.mnemonic ? t('word.editMnemonic') : t('word.addMnemonic')}
          </button>
        )}
      </p>
    );
  }

  const save = (e) => {
    e.preventDefault();
    onUpdate(item, { mnemonic: value.trim() });
    setEditing(false);
  };

  return (
    <form onSubmit={save} className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      <label htmlFor={inputId} className="text-muted">
        {t('word.mnemonic')}
      </label>
      <input
        id={inputId}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t('word.mnemonicHint')}
        className="input min-w-56 flex-1 py-1 text-xs"
      />
      <button type="submit" className="btn-primary py-1 text-xs">
        {t('common.save')}
      </button>
      <button
        type="button"
        onClick={() => setEditing(false)}
        className="btn py-1 text-xs text-muted hover:text-fg"
      >
        {t('common.cancel')}
      </button>
    </form>
  );
};

const WordRow = ({ item, onToggleFavorite, onToggleLearned, onDelete, onUpdate }) => {
  const { t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const detailsId = `word-details-${item.id}`;

  return (
    <li className="group flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2">
          <span className="font-medium">{item.word}</span>
          {item.ipa && <span className="text-xs text-muted">{item.ipa}</span>}
          <SpeakButton text={item.word} className="-my-1 h-6 w-6" />
        </div>
        <p className="mt-0.5 text-muted">{item.definition || t('word.noDefinition')}</p>
        {item.example && <p className="mt-1 text-xs italic text-muted">“{item.example}”</p>}
        {/* Details are always offered: a memory hook can be added to any word. */}
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 text-xs text-accent hover:underline"
        >
          {expanded ? t('word.less') : t('word.more')}
        </button>
        {expanded && (
          <div id={detailsId} className="mt-1">
            {item.meaning_vi && (
              <p className="text-xs">
                <span className="mr-1 text-muted">{t('word.vietnamese')}:</span>
                {item.meaning_vi}
              </p>
            )}
            <TermChips label={t('word.synonyms')} items={item.synonyms} />
            <TermChips label={t('word.antonyms')} items={item.antonyms} />
            <MnemonicEditor item={item} onUpdate={onUpdate} />
            {item.questions?.length > 0 && (
              <p className="mt-1 text-xs text-muted">
                {t('word.savedQuestions', { count: item.questions.length })}
              </p>
            )}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => onToggleFavorite(item)}
          aria-label={item.is_favorite ? t('word.unfavorite') : t('word.favorite')}
          aria-pressed={item.is_favorite}
          className={`${iconBtn} ${item.is_favorite ? 'text-danger' : hoverReveal}`}
        >
          <Icon name="heart" filled={item.is_favorite} />
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          aria-label={t('word.delete', { word: item.word })}
          className={`${iconBtn} hover:text-danger ${hoverReveal}`}
        >
          <Icon name="x" />
        </button>
        <button
          type="button"
          onClick={() => onToggleLearned(item)}
          aria-label={item.is_learned ? t('word.markLearning') : t('word.markLearned')}
          aria-pressed={item.is_learned}
          title={item.is_learned ? t('filter.learned') : t('filter.learning')}
          className={`${iconBtn} ${item.is_learned ? 'text-success' : ''}`}
        >
          <Icon name="check" />
        </button>
      </div>
    </li>
  );
};

const WordTable = ({ words, emptyMessage, ...handlers }) => {
  if (words.length === 0) {
    return <div className="py-16 text-center text-muted">{emptyMessage}</div>;
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {words.map((item) => (
        <WordRow key={item.id} item={item} {...handlers} />
      ))}
    </ul>
  );
};

export default WordTable;
