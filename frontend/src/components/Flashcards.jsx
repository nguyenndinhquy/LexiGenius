import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reviewApi } from '../api';

const RATINGS = [
  { label: 'Again', quality: 1, key: '1' },
  { label: 'Hard', quality: 3, key: '2' },
  { label: 'Good', quality: 4, key: '3' },
  { label: 'Easy', quality: 5, key: '4' },
];

const Flashcards = () => {
  const [queue, setQueue] = useState([]);
  const [total, setTotal] = useState(0);
  const [done, setDone] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [loading, setLoading] = useState(true);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState('');

  const loadDueCards = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await reviewApi.getDue();
      const cards = (data?.reviews || []).filter((item) => item.word);
      setQueue(cards);
      setTotal(cards.length);
      setDone(0);
      setIsFlipped(false);
    } catch (err) {
      setError(err.message || 'Failed to load cards.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDueCards();
  }, [loadDueCards]);

  const card = queue[0];

  const flip = useCallback(() => setIsFlipped((prev) => !prev), []);

  const grade = useCallback(
    async (quality) => {
      if (!card || grading || !isFlipped) return;
      setGrading(true);
      setError('');
      try {
        await reviewApi.grade(card.id, quality);
        setQueue((prev) => prev.filter((item) => item.id !== card.id));
        setDone((count) => count + 1);
        setIsFlipped(false);
      } catch (err) {
        setError(err.message || 'Failed to save review.');
      } finally {
        setGrading(false);
      }
    },
    [card, grading, isFlipped]
  );

  useEffect(() => {
    const onKey = (event) => {
      if (!card) return;
      if (event.key === ' ') {
        event.preventDefault();
        flip();
        return;
      }
      const rating = RATINGS.find((r) => r.key === event.key);
      if (rating) grade(rating.quality);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, flip, grade]);

  if (loading) {
    return <div className="py-24 text-center text-muted">Loading…</div>;
  }

  if (!card) {
    return (
      <section className="mx-auto max-w-md py-20 text-center">
        <h1 className="text-xl font-semibold">{done > 0 ? 'Session complete' : 'Nothing due'}</h1>
        <p className="mt-2 text-muted">
          {done > 0
            ? `You reviewed ${done} ${done === 1 ? 'card' : 'cards'}.`
            : 'Come back later, or add more words to your lists.'}
        </p>
        {error && <p className="mt-4 text-danger">{error}</p>}
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/vocabulary" className="btn-primary">
            Vocabulary
          </Link>
          <button type="button" onClick={loadDueCards} className="btn-ghost">
            Refresh
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-8">
        <div className="mb-2 flex justify-between text-xs text-muted">
          <span>
            {done + 1} / {total}
          </span>
          <span>{queue.length} left</span>
        </div>
        <div className="h-0.5 w-full bg-line">
          <div
            className="h-0.5 bg-accent transition-all duration-300"
            style={{ width: `${(done / total) * 100}%` }}
          />
        </div>
      </div>

      {error && <p className="mb-4 text-center text-danger">{error}</p>}

      <div
        role="button"
        tabIndex={0}
        aria-label="Flip card"
        onClick={flip}
        className="flex min-h-72 w-full cursor-pointer flex-col items-center justify-center rounded-lg border border-line bg-surface p-10 text-center hover:border-muted/50"
      >
        <span className="text-4xl font-semibold tracking-tight">{card.word.word}</span>
        {isFlipped ? (
          <span key="back" className="mt-6 block max-w-md animate-[fade_150ms_ease-out]">
            <span className="block text-lg leading-relaxed">
              {card.word.definition || 'No definition provided.'}
            </span>
            {card.word.example && (
              <span className="mt-4 block text-muted italic">“{card.word.example}”</span>
            )}
          </span>
        ) : (
          <span className="mt-6 text-xs text-muted">Press space to reveal</span>
        )}
      </div>

      <div className="mt-6 h-12">
        {isFlipped && (
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map((rating) => (
              <button
                key={rating.label}
                type="button"
                disabled={grading}
                onClick={() => grade(rating.quality)}
                className="btn-ghost flex-col gap-0 py-1.5"
              >
                <span>{rating.label}</span>
                <span className="text-[10px] text-muted">{rating.key}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default Flashcards;
