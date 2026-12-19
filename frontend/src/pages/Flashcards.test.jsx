import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../test/render';
import { reviewApi, vocabularyApi } from '../api';
import Flashcards from './Flashcards';

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    reviewApi: { getDue: vi.fn(), grade: vi.fn() },
    vocabularyApi: { getLists: vi.fn() },
  };
});

const card = {
  id: 7,
  word_id: 1,
  is_new: true,
  word: { id: 1, word: 'apple', definition: 'A round fruit.', meaning_vi: 'quả táo' },
  intervals: { 1: 60, 2: 360, 3: 600, 4: 4 * 86400 },
};

const SHOW = 'Show answer for “apple”';

describe('Flashcards', () => {
  beforeEach(() => {
    vocabularyApi.getLists.mockResolvedValue({ lists: [] });
    reviewApi.getDue.mockResolvedValue({
      reviews: [card],
      counts: { due: 0, new: 1, new_available: 1, new_limit: 20, new_remaining_today: 20 },
    });
    reviewApi.grade.mockResolvedValue({
      review: { ...card, due_date: new Date(Date.now() + 5 * 86400000).toISOString() },
    });
  });

  it('flips with Enter and grades Good with the 3 key', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Flashcards />, { route: '/flashcards' });

    const cardButton = await screen.findByRole('button', { name: SHOW });
    expect(cardButton).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByText('A round fruit.')).not.toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(screen.getByText('A round fruit.')).toBeInTheDocument();
    expect(screen.getByText('quả táo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Good/ })).toHaveTextContent('10m');

    await user.keyboard('3');
    await waitFor(() => expect(reviewApi.grade).toHaveBeenCalledWith(7, 3));
    expect(await screen.findByText('Session complete')).toBeInTheDocument();
    expect(screen.getByText('You reviewed 1 card.')).toBeInTheDocument();
  });

  it('loads the next batch when the current one runs out and keeps the count', async () => {
    const second = { ...card, id: 8, word_id: 2, word: { ...card.word, id: 2, word: 'pear' } };
    reviewApi.getDue
      .mockResolvedValueOnce({
        reviews: [card],
        counts: { due: 2, new: 0 },
        pagination: { total: 2, limit: 1, offset: 0, has_more: true },
      })
      .mockResolvedValueOnce({
        reviews: [second],
        counts: { due: 1, new: 0 },
        pagination: { total: 1, limit: 1, offset: 0, has_more: false },
      });
    const user = userEvent.setup();
    renderWithProviders(<Flashcards />, { route: '/flashcards' });

    await user.click(await screen.findByRole('button', { name: SHOW }));
    await user.keyboard('3');

    const next = await screen.findByRole('button', { name: 'Show answer for “pear”' });
    expect(reviewApi.getDue).toHaveBeenCalledTimes(2);
    await user.click(next);
    await user.keyboard('3');
    expect(await screen.findByText('Session complete')).toBeInTheDocument();
    expect(screen.getByText('You reviewed 2 cards.')).toBeInTheDocument();
  });

  it('accepts rating keys while the card itself has focus', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Flashcards />, { route: '/flashcards' });

    await user.click(await screen.findByRole('button', { name: SHOW }));
    expect(screen.getByRole('button', { name: 'Hide answer' })).toHaveFocus();

    await user.keyboard('1');
    await waitFor(() => expect(reviewApi.grade).toHaveBeenCalledWith(7, 1));
  });

  it('flips once when Enter is pressed on the focused card', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Flashcards />, { route: '/flashcards' });

    const cardButton = await screen.findByRole('button', { name: SHOW });
    cardButton.focus();
    await user.keyboard('{Enter}');
    expect(cardButton).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not grade before the answer is shown', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Flashcards />, { route: '/flashcards' });
    await screen.findByRole('button', { name: SHOW });

    await user.keyboard('3');
    expect(reviewApi.grade).not.toHaveBeenCalled();
  });
});
