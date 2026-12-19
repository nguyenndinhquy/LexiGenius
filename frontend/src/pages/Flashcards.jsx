import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { reviewApi } from '../api';
import { useI18n } from '../i18n';
import { queryKeys } from '../lib/queryClient';
import { formatInterval, isCorrectAnswer } from '../lib/format';
import { TYPED_CARD_TYPES, effectiveCardType } from '../lib/cloze';
import { speak } from '../lib/speech';
import { CEFR_LEVELS } from '../lib/vocab';
import { useFacets, useLists } from '../hooks/queries';
import { errorText, useApiErrorToast } from '../hooks/useApiError';
import Skeleton from '../components/ui/Skeleton';
import SpeakButton from '../components/vocabulary/SpeakButton';
import Icon from '../components/Icon';
import { CardBack, CardBadges, LeechNotice, TypedPrompt } from '../components/review/CardParts';

export const RATINGS = [
  { rating: 1, key: '1', label: 'review.again' },
  { rating: 2, key: '2', label: 'review.hard' },
  { rating: 3, key: '3', label: 'review.good' },
  { rating: 4, key: '4', label: 'review.easy' },
];

// Cards that come back within this window (FSRS learning steps) are re-shown this session.
const REQUEUE_WINDOW_MS = 20 * 60 * 1000;

const isTextEntry = (el) =>
  el instanceof HTMLElement &&
  (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

// Buttons and links already activate on Enter/Space; don't flip twice.
const handlesActivation = (el) => el instanceof HTMLElement && ['BUTTON', 'A'].includes(el.tagName);

const Flashcards = () => {
  const { t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const listId = searchParams.get('list');
  const level = searchParams.get('level') || '';
  const topic = searchParams.get('topic') || '';
  const queryClient = useQueryClient();
  const showError = useApiErrorToast();
  const { data: lists = [] } = useLists();
  const { data: facets } = useFacets(listId);

  const dueQuery = useQuery({
    queryKey: queryKeys.due(listId, { level, topic }),
    queryFn: () => reviewApi.getDue({ list_id: listId, level, topic }),
    staleTime: 0,
  });

  // Changing the deck clears level and topic, which may not exist in the new deck.
  const setFilter = (key, value) =>
    setSearchParams((prev) => {
      const next = key === 'list' ? new URLSearchParams() : new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  const [queue, setQueue] = useState([]);
  const [done, setDone] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [grading, setGrading] = useState(false);
  // Typed cards: what the learner typed and whether it matched ({ correct, answer }).
  const [answer, setAnswer] = useState('');
  const [result, setResult] = useState(null);
  const cardRef = useRef(null);
  // Cards reviewed so far, carried over when the next batch is fetched mid-session.
  const carriedDone = useRef(null);

  // Start a new queue whenever a batch arrives from the server. A batch fetched to
  // continue the session keeps the progress count; any other refetch resets it.
  useEffect(() => {
    if (!dueQuery.data) return;
    setQueue((dueQuery.data.reviews || []).filter((item) => item.word));
    setDone(carriedDone.current ?? 0);
    carriedDone.current = null;
    setIsFlipped(false);
  }, [dueQuery.data]);

  const card = queue[0];
  const total = done + queue.length;
  const cardType = effectiveCardType(card);
  const typed = TYPED_CARD_TYPES.includes(cardType);
  // A typed answer suggests a grade (wrong: Again, right: Good); the learner can still pick another.
  const suggested = result ? (result.correct ? 3 : 1) : null;

  // Every new card starts with an empty answer; listening cards play their word.
  useEffect(() => {
    setAnswer('');
    setResult(null);
    if (card && cardType === 'listening') speak(card.word.word);
  }, [card, cardType]);

  // The API returns due cards one page at a time; fetch the next page when this one runs out.
  const hasMoreDue =
    Boolean(dueQuery.data?.pagination?.has_more) && (dueQuery.data?.reviews?.length ?? 0) > 0;
  const { isFetching, refetch } = dueQuery;
  useEffect(() => {
    if (card || done === 0 || !hasMoreDue || isFetching) return;
    carriedDone.current = done;
    refetch();
  }, [card, done, hasMoreDue, isFetching, refetch]);

  const flip = useCallback(() => setIsFlipped((prev) => !prev), []);

  const checkAnswer = (event) => {
    event.preventDefault();
    if (!card || !answer.trim()) return;
    setResult({ correct: isCorrectAnswer(answer, card.word.word), answer: answer.trim() });
    setIsFlipped(true);
  };

  // "Show answer" without typing counts as not remembered: Again is suggested.
  const revealAnswer = () => {
    setResult({ correct: false, answer: '', skipped: true });
    setIsFlipped(true);
  };

  // Keep keyboard flow on the card once the answer form disappears.
  useEffect(() => {
    if (typed && isFlipped) cardRef.current?.focus();
  }, [typed, isFlipped]);

  const grade = useCallback(
    async (rating) => {
      if (!card || grading || !isFlipped) return;
      setGrading(true);
      try {
        const { review } = await reviewApi.grade(card.id, rating);
        const dueSoon =
          review?.due_date && new Date(review.due_date).getTime() - Date.now() < REQUEUE_WINDOW_MS;
        setQueue((prev) => {
          const rest = prev.filter((item) => item.id !== card.id);
          return dueSoon ? [...rest, { ...card, ...review, word: review.word || card.word }] : rest;
        });
        setDone((count) => count + 1);
        setIsFlipped(false);
        cardRef.current?.focus();
        ['stats', 'progress', 'leeches', 'words'].forEach((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        );
      } catch (err) {
        showError(err);
      } finally {
        setGrading(false);
      }
    },
    [card, grading, isFlipped, queryClient, showError]
  );

  useEffect(() => {
    const onKey = (event) => {
      if (!card || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTextEntry(event.target)) return;
      if (event.key === ' ' || event.key === 'Enter') {
        if (handlesActivation(event.target)) return;
        event.preventDefault();
        if (typed && isFlipped) {
          // Enter accepts the suggested grade; a typed card does not flip back.
          if (event.key === 'Enter' && suggested) grade(suggested);
          return;
        }
        if (typed) revealAnswer();
        else flip();
        return;
      }
      const match = RATINGS.find((r) => r.key === event.key);
      if (match) grade(match.rating);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, flip, grade, typed, isFlipped, suggested]);

  const levelOptions = CEFR_LEVELS.filter((l) => facets?.levels?.[l] > 0);
  const listPicker = lists.length > 0 && (
    <div className="flex flex-wrap items-center gap-2">
      <label htmlFor="review-list" className="text-xs text-muted">
        {t('review.deck')}
      </label>
      <select
        id="review-list"
        value={listId || ''}
        onChange={(e) => setFilter('list', e.target.value)}
        className="input w-auto py-1"
      >
        <option value="">{t('lists.all')}</option>
        {lists.map((list) => (
          <option key={list.id} value={String(list.id)}>
            {list.name}
          </option>
        ))}
      </select>
      {(levelOptions.length > 0 || level) && (
        <select
          aria-label={t('vocab.level')}
          value={level}
          onChange={(e) => setFilter('level', e.target.value)}
          className="input w-auto py-1"
        >
          <option value="">{t('vocab.allLevels')}</option>
          {levelOptions.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      )}
      {(facets?.topics?.length > 0 || topic) && (
        <select
          aria-label={t('vocab.topic')}
          value={topic}
          onChange={(e) => setFilter('topic', e.target.value)}
          className="input w-auto max-w-40 py-1"
        >
          <option value="">{t('vocab.allTopics')}</option>
          {facets?.topics?.map((entry) => (
            <option key={entry.topic} value={entry.topic}>
              {entry.topic}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  if (dueQuery.isLoading) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <Skeleton lines={5} label={t('common.loading')} />
      </div>
    );
  }

  if (dueQuery.error) {
    return (
      <div role="alert" className="py-24 text-center text-danger">
        {errorText(t, dueQuery.error)}
        <button type="button" onClick={() => dueQuery.refetch()} className="ml-3 underline">
          {t('common.retry')}
        </button>
      </div>
    );
  }

  const counts = dueQuery.data?.counts;

  if (!card && hasMoreDue) {
    return (
      <div className="mx-auto max-w-xl py-16">
        <Skeleton lines={5} label={t('common.loading')} />
      </div>
    );
  }

  if (!card) {
    const limitReached = counts && counts.new_available > 0 && counts.new_remaining_today === 0;
    return (
      <section className="mx-auto max-w-md animate-enter py-16 text-center">
        <div className="mb-10 flex justify-center">{listPicker}</div>
        <div
          aria-hidden="true"
          className="mx-auto mb-5 flex h-12 w-12 animate-float items-center justify-center rounded-full bg-accent/10 text-accent"
        >
          <Icon name="check" className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold">
          {done > 0 ? t('review.complete') : t('review.nothingDue')}
        </h1>
        <p className="mt-2 text-muted">
          {done > 0 ? t('review.reviewedCount', { count: done }) : t('review.comeBack')}
        </p>
        {limitReached && (
          <p className="mt-2 text-xs text-muted">
            {t('review.newLimitReached', { limit: counts.new_limit })}
          </p>
        )}
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/practice" className="btn-primary">
            {t('nav.practice')}
          </Link>
          <button type="button" onClick={() => dueQuery.refetch()} className="btn-ghost">
            {t('common.refresh')}
          </button>
        </div>
      </section>
    );
  }

  const word = card.word;

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        {listPicker}
        {counts && (
          <div className="flex gap-3 text-xs text-muted">
            <span>{t('review.dueCount', { count: counts.due })}</span>
            <span>{t('review.newCount', { count: counts.new })}</span>
          </div>
        )}
      </div>

      <div className="mb-8">
        <div className="mb-2 flex justify-between text-xs text-muted">
          <span>
            {Math.min(done + 1, total)} / {total}
          </span>
          <span>{t('review.left', { count: queue.length })}</span>
        </div>
        <div
          className="h-0.5 w-full bg-line"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          aria-label={t('review.progress')}
        >
          <div
            className="h-0.5 bg-accent transition-all duration-300"
            style={{ width: `${total ? (done / total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {typed ? (
        <div className="relative">
          <div
            ref={cardRef}
            tabIndex={-1}
            className="flex min-h-72 w-full flex-col items-center justify-center rounded-lg border border-line bg-surface p-10 text-center outline-none"
          >
            <CardBadges card={card} cardType={cardType} />
            <div key={card.id} className="flex animate-pop flex-col items-center">
              {isFlipped ? (
                <>
                  <span className="text-4xl font-semibold tracking-tight">{word.word}</span>
                  {word.ipa && <span className="mt-2 text-muted">{word.ipa}</span>}
                  <CardBack card={card} result={result} />
                </>
              ) : (
                <TypedPrompt word={word} cardType={cardType} />
              )}
            </div>
          </div>
          {isFlipped && <SpeakButton text={word.word} className="absolute right-3 top-3" />}
        </div>
      ) : (
        <div className="relative">
          <button
            ref={cardRef}
            type="button"
            onClick={flip}
            aria-pressed={isFlipped}
            aria-label={
              isFlipped ? t('review.hideAnswer') : t('review.showAnswer', { word: word.word })
            }
            className="flex min-h-72 w-full flex-col items-center justify-center rounded-lg border border-line bg-surface p-10 text-center hover:-translate-y-0.5 hover:border-muted/50 hover:shadow-sm active:translate-y-0"
          >
            <CardBadges card={card} cardType={cardType} />
            <span key={card.id} className="flex animate-pop flex-col items-center">
              <span className="text-4xl font-semibold tracking-tight">{word.word}</span>
              {word.ipa && <span className="mt-2 text-muted">{word.ipa}</span>}
              {isFlipped ? (
                <CardBack card={card} result={null} />
              ) : (
                <span className="mt-6 text-xs text-muted">{t('review.revealHint')}</span>
              )}
            </span>
          </button>
          <SpeakButton text={word.word} className="absolute right-3 top-3" />
        </div>
      )}

      {isFlipped && <LeechNotice card={card} />}

      {typed && !isFlipped && (
        <form onSubmit={checkAnswer} className="mt-6 flex gap-2">
          <label htmlFor="review-answer" className="sr-only">
            {t('practice.answer')}
          </label>
          <input
            id="review-answer"
            key={card.id}
            autoFocus
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            className="input"
          />
          <button type="submit" className="btn-primary" disabled={!answer.trim()}>
            {t('practice.check')}
          </button>
          <button type="button" onClick={revealAnswer} className="btn-ghost whitespace-nowrap">
            {t('review.dontKnow')}
          </button>
        </form>
      )}

      <div className="mt-6 min-h-12">
        {isFlipped && (
          <div className="grid grid-cols-4 gap-2" role="group" aria-label={t('review.rate')}>
            {suggested && (
              <span id="suggested-rating" className="sr-only">
                {t('review.suggested')}
              </span>
            )}
            {RATINGS.map((r) => (
              <button
                key={r.rating}
                type="button"
                disabled={grading}
                onClick={() => grade(r.rating)}
                aria-keyshortcuts={r.key}
                aria-describedby={suggested === r.rating ? 'suggested-rating' : undefined}
                className={`btn-ghost flex-col gap-0 py-1.5 ${suggested === r.rating ? 'border-accent ring-1 ring-accent' : ''}`}
              >
                <span>{t(r.label)}</span>
                <span className="text-[10px] text-muted">
                  {formatInterval(card.intervals?.[String(r.rating)])} · {r.key}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Flashcards;
