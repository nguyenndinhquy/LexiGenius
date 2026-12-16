import React, { useState } from 'react';
import { aiApi } from '../../api';
import { useI18n } from '../../i18n';
import { errorText } from '../../hooks/useApiError';
import Icon from '../Icon';

/**
 * "Fill with AI" for a single word. Calls ``onApply(pack)`` with the study pack
 * (ipa, definition, meaning_vi, example, synonyms, antonyms, questions) and previews
 * the generated quiz questions so the user can decide whether to keep them.
 */
const AiPanel = ({ word, questions, saveQuestions, onSaveQuestionsChange, onApply }) => {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cached, setCached] = useState(false);

  const generate = async () => {
    const term = word.trim();
    if (!term || loading) return;
    setLoading(true);
    setError('');
    try {
      const pack = await aiApi.generate(term);
      setCached(Boolean(pack?.cached));
      onApply(pack || {});
    } catch (err) {
      setError(errorText(t, err, 'ai.failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={!word.trim() || loading}
        onClick={generate}
        className="inline-flex items-center gap-1.5 text-xs text-accent hover:underline disabled:opacity-40 disabled:no-underline"
      >
        <Icon name="sparkle" className="h-3.5 w-3.5" />
        {loading ? t('ai.generating') : t('ai.fill')}
      </button>
      {cached && !loading && <span className="ml-2 text-[11px] text-muted">{t('ai.cached')}</span>}
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}

      {questions.length > 0 && (
        <div className="rounded-md border border-line p-3">
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={saveQuestions}
              onChange={(e) => onSaveQuestionsChange(e.target.checked)}
            />
            {t('ai.saveQuestions', { count: questions.length })}
          </label>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-xs">
            {questions.map((q, idx) => (
              <li key={idx}>
                <div>{q.question}</div>
                <ul className="mt-0.5 text-muted">
                  {q.options.map((opt, i) => (
                    <li key={i} className={i === q.answer_index ? 'font-medium text-success' : ''}>
                      {String.fromCharCode(65 + i)}. {opt}
                      {i === q.answer_index && (
                        <span className="sr-only"> ({t('quiz.correct')})</span>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};

export default AiPanel;
