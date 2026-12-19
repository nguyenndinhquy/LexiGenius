import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/render';
import { readingApi } from '../../api';
import ReadingPanel from './ReadingPanel';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, readingApi: { articles: vi.fn(), generate: vi.fn() } };
});

describe('ReadingPanel', () => {
  it('lists real articles with the learner words marked', async () => {
    readingApi.articles.mockResolvedValue({
      source: 'guardian',
      articles: [
        {
          title: 'Councils cut budgets',
          url: 'https://example.com/a',
          source: 'The Guardian',
          section: 'Society',
          published: '2026-11-02',
          snippet: 'Most councils will cut their budgets next year.',
          matched: ['budget'],
        },
      ],
    });
    renderWithProviders(<ReadingPanel listId="3" level="B1" topic="" onClose={() => {}} />);

    const link = await screen.findByRole('link', { name: /Councils cut budgets/ });
    expect(link).toHaveAttribute('href', 'https://example.com/a');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.getByText('budgets', { selector: 'mark' })).toBeInTheDocument();
    expect(readingApi.articles).toHaveBeenCalledWith({ list_id: '3', level: 'B1', topic: '' });
  });

  it('writes an AI reading at the chosen level', async () => {
    readingApi.articles.mockResolvedValue({ source: null, articles: [] });
    readingApi.generate.mockResolvedValue({
      title: 'A trip',
      text: 'We booked a flight.\nThe flight was late.',
      words: ['flight', 'book'],
      used_words: ['flight', 'book'],
    });
    const user = userEvent.setup();
    renderWithProviders(<ReadingPanel listId="3" level="" topic="Travel" onClose={() => {}} />);

    await user.click(screen.getByRole('tab', { name: 'AI reading' }));
    await user.selectOptions(screen.getByLabelText('Level'), 'A2');
    await user.click(screen.getByRole('button', { name: /Write a text/ }));

    await waitFor(() =>
      expect(readingApi.generate).toHaveBeenCalledWith({ list_id: 3, level: 'A2', topic: 'Travel' })
    );
    expect(await screen.findByRole('heading', { name: 'A trip' })).toBeInTheDocument();
    expect(screen.getAllByText('flight', { selector: 'mark' })).toHaveLength(2);
    expect(screen.getByText('booked', { selector: 'mark' })).toBeInTheDocument();
  });
});
