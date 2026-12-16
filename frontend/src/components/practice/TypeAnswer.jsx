import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { isCorrectAnswer } from '../../lib/format';
import { speak } from '../../lib/speech';
import Icon from '../Icon';

/**
 * Typing practice. ``mode`` = 'typing' (prompt shows meaning, type the word) or
 * 'listen' (the word is spoken, type what you hear).
 */
const TypeAnswer = ({ word, mode, onAnswered, onNext }) => {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const [result, setResult] = useState(null); // null | 'correct' | 'incorrect'
  const inputRef = useRef(null);
  const nextRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    if (mode === 'listen') speak(word.word);
  }, [word, mode]);

  useEffect(() => {
    if (result) nextRef.current?.focus();
  }, [result]);

  const submit = (e) => {
    e.preventDefault();
    if (result || !value.trim()) return;
    const correct = isCorrectAnswer(value, word.word);
    setResult(correct ? 'correct' : 'incorrect');
    onAnswered(correct);
  };

  return (
    <div>
      {mode === 'listen' ? (
        <>
          <p className="text-xs uppercase tracking-wide text-muted">{t('practice.listenPrompt')}</p>
          <button type="button" onClick={() => speak(word.word)} className="btn-ghost mt-3">
            <Icon name="volume" /> {t('practice.playAgain')}
          </button>
          <button
            type="button"
            onClick={() => speak(word.word, { rate: 0.6 })}
            className="btn ml-2 text-muted hover:text-fg"
          >
            {t('practice.slower')}
          </button>
        </>
      ) : (
        <>
          <p className="text-xs uppercase tracking-wide text-muted">{t('practice.typingPrompt')}</p>
          <p className="mt-2 text-xl leading-relaxed">{word.definition || word.meaning_vi}</p>
          {word.definition && word.meaning_vi && (
            <p className="mt-1 text-accent">{word.meaning_vi}</p>
          )}
          {word.ipa && <p className="mt-1 text-xs text-muted">{word.ipa}</p>}
        </>
      )}

      <form onSubmit={submit} className="mt-6 flex gap-2">
        <label htmlFor="practice-answer" className="sr-only">
          {t('practice.answer')}
        </label>
        <input
          id="practice-answer"
          ref={inputRef}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          readOnly={result !== null}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className={`input ${result === 'correct' ? 'border-success' : result === 'incorrect' ? 'border-danger' : ''}`}
        />
        {!result && (
          <button type="submit" className="btn-primary" disabled={!value.trim()}>
            {t('practice.check')}
          </button>
        )}
      </form>

      {result && (
        <div className="mt-4 animate-[fade_150ms_ease-out]" aria-live="polite">
          <p className={result === 'correct' ? 'text-success' : 'text-danger'}>
            {result === 'correct'
              ? t('quiz.correct')
              : t('practice.answerWas', { word: word.word })}
          </p>
          {word.example && <p className="mt-1 italic text-muted">“{word.example}”</p>}
          <button ref={nextRef} type="button" onClick={onNext} className="btn-primary mt-4">
            {t('quiz.next')}
          </button>
        </div>
      )}
    </div>
  );
};

export default TypeAnswer;
