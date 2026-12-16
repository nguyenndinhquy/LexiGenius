import React, { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';

/** One multiple-choice question. Calls ``onAnswered(correct)`` once, ``onNext()`` to advance. */
const MultipleChoice = ({ item, onAnswered, onNext }) => {
  const { t } = useI18n();
  const [picked, setPicked] = useState(null);
  const answered = picked !== null;

  useEffect(() => {
    const onKey = (event) => {
      if (
        event.target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)
      )
        return;
      const index = Number(event.key) - 1;
      if (!answered && index >= 0 && index < item.options.length) {
        choose(index);
      } else if (
        answered &&
        event.key === 'Enter' &&
        !(event.target instanceof HTMLButtonElement)
      ) {
        onNext();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  function choose(index) {
    if (answered) return;
    setPicked(index);
    onAnswered(index === item.answer_index);
  }

  const optionClass = (index) => {
    if (!answered) return 'border-line hover:bg-line/40';
    if (index === item.answer_index) return 'border-success bg-success/10';
    if (index === picked) return 'border-danger bg-danger/10';
    return 'border-line opacity-60';
  };

  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted">
        {item.kind === 'definition' ? t('quiz.pickDefinition') : t('quiz.question')}
      </p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">{item.question}</h2>
      <ul className="mt-6 space-y-2">
        {item.options.map((option, index) => (
          <li key={index}>
            <button
              type="button"
              disabled={answered}
              onClick={() => choose(index)}
              aria-keyshortcuts={String(index + 1)}
              className={`flex w-full items-start gap-3 rounded-md border px-3 py-2.5 text-left disabled:cursor-default ${optionClass(index)}`}
            >
              <span className="text-xs text-muted">{index + 1}</span>
              <span>{option}</span>
            </button>
          </li>
        ))}
      </ul>
      {answered && (
        <div className="mt-4 animate-[fade_150ms_ease-out]" aria-live="polite">
          <p className={picked === item.answer_index ? 'text-success' : 'text-danger'}>
            {picked === item.answer_index ? t('quiz.correct') : t('quiz.incorrect')}
          </p>
          {item.explanation && <p className="mt-1 text-muted">{item.explanation}</p>}
          <button type="button" autoFocus onClick={onNext} className="btn-primary mt-4">
            {t('quiz.next')}
          </button>
        </div>
      )}
    </div>
  );
};

export default MultipleChoice;
