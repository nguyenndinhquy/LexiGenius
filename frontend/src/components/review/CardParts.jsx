import React from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../i18n';
import LevelBadge from '../ui/LevelBadge';
import { clozeParts } from '../../lib/cloze';
import { speak } from '../../lib/speech';
import Icon from '../Icon';

/** Badges in the card's corner: new card, card type. */
export const CardBadges = ({ card, cardType }) => {
  const { t } = useI18n();
  return (
    <span className="absolute left-4 top-4 flex gap-1.5">
      {card.is_new && (
        <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium uppercase text-accent">
          {t('review.newBadge')}
        </span>
      )}
      <span className="rounded bg-line/60 px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted">
        {t(`review.type.${cardType}`)}
      </span>
      <LevelBadge level={card.word?.level} />
    </span>
  );
};

/** Front of a typed card: what the learner sees before typing the word. */
export const TypedPrompt = ({ word, cardType }) => {
  const { t } = useI18n();
  const letters = word.word.length;

  if (cardType === 'listening') {
    return (
      <span className="flex flex-col items-center">
        <span className="text-xs uppercase tracking-wide text-muted">
          {t('review.prompt.listening')}
        </span>
        <span className="mt-4 flex gap-2">
          <button type="button" onClick={() => speak(word.word)} className="btn-ghost">
            <Icon name="volume" /> {t('practice.playAgain')}
          </button>
          <button
            type="button"
            onClick={() => speak(word.word, { rate: 0.6 })}
            className="btn text-muted hover:text-fg"
          >
            {t('practice.slower')}
          </button>
        </span>
      </span>
    );
  }

  if (cardType === 'cloze') {
    const parts = clozeParts(word.example, word.word) || [];
    return (
      <span className="flex flex-col items-center">
        <span className="text-xs uppercase tracking-wide text-muted">
          {t('review.prompt.cloze')}
        </span>
        <span className="mt-4 text-xl leading-relaxed">
          {parts.map((part, i) => (
            <React.Fragment key={i}>
              {i > 0 && (
                <span className="mx-1 inline-block min-w-16 border-b-2 border-accent align-baseline">
                  <span className="sr-only">___</span>
                </span>
              )}
              {part}
            </React.Fragment>
          ))}
        </span>
        {word.meaning_vi && <span className="mt-3 text-accent">{word.meaning_vi}</span>}
      </span>
    );
  }

  // Production: from the meaning to the English word.
  return (
    <span className="flex flex-col items-center">
      <span className="text-xs uppercase tracking-wide text-muted">
        {t('review.prompt.production')}
      </span>
      {word.meaning_vi && <span className="mt-4 text-2xl text-accent">{word.meaning_vi}</span>}
      {word.definition && (
        <span className={word.meaning_vi ? 'mt-2 text-muted' : 'mt-4 text-xl'}>
          {word.definition}
        </span>
      )}
      <span className="mt-3 text-xs text-muted">{t('review.letters', { count: letters })}</span>
    </span>
  );
};

/** Back of any card: meaning, example and memory hook. */
export const CardBack = ({ card, result }) => {
  const { t } = useI18n();
  const word = card.word;
  return (
    <span className="mt-6 block max-w-md animate-enter" aria-live="polite">
      {result && !result.skipped && (
        <span className={`mb-4 block ${result.correct ? 'text-success' : 'text-danger'}`}>
          {result.correct ? t('review.correct') : t('review.incorrect')}
          {result.answer && !result.correct && (
            <span className="ml-1 text-muted">
              · {t('review.youTyped', { answer: result.answer })}
            </span>
          )}
        </span>
      )}
      <span className="block text-lg leading-relaxed">
        {word.definition || t('word.noDefinition')}
      </span>
      {word.meaning_vi && <span className="mt-2 block text-accent">{word.meaning_vi}</span>}
      {word.example && <span className="mt-4 block italic text-muted">“{word.example}”</span>}
      {word.mnemonic && (
        <span className="mt-4 block rounded-md bg-accent/5 px-3 py-2 text-left text-sm">
          <span className="font-medium">{t('review.mnemonic')}: </span>
          {word.mnemonic}
        </span>
      )}
    </span>
  );
};

/** Shown under a hard card (it sits outside the card, which may itself be a button). */
export const LeechNotice = ({ card }) => {
  const { t } = useI18n();
  if (!card.is_leech) return null;
  return (
    <p className="mt-3 text-center text-xs text-danger">
      {t('review.leech', { count: card.lapses })}{' '}
      <Link to={`/vocabulary?list=${card.word.list_id}`} className="underline">
        {t('review.editWord')}
      </Link>
    </p>
  );
};
