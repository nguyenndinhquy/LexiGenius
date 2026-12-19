import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/render';
import { ApiError, aiApi, vocabularyApi } from '../../api';
import WordForm from './WordForm';

vi.mock('../../api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    aiApi: { generate: vi.fn() },
    vocabularyApi: { createWord: vi.fn() },
  };
});

const pack = {
  word: 'resilient',
  ipa: '/rɪˈzɪl.i.ənt/',
  definition: 'Able to recover quickly.',
  meaning_vi: 'kiên cường',
  example: 'Children are often resilient.',
  synonyms: ['tough', 'hardy'],
  antonyms: ['fragile'],
  level: 'B2',
  topic: 'Feelings & personality',
  word_family: ['resilience (n)', 'resiliently (adv)'],
  questions: [
    {
      question: 'Which word means able to recover quickly?',
      options: ['resilient', 'fragile', 'brittle', 'weak'],
      answer_index: 0,
      explanation: '',
    },
  ],
  cached: true,
};

const lists = [{ id: 3, name: 'IELTS' }];

describe('WordForm', () => {
  it('fills fields with AI and saves the word with its quiz question', async () => {
    aiApi.generate.mockResolvedValue(pack);
    vocabularyApi.createWord.mockResolvedValue({ word: { id: 9, word: 'resilient' } });
    const user = userEvent.setup();
    renderWithProviders(<WordForm lists={lists} onClose={() => {}} />);

    const fill = screen.getByRole('button', { name: /Fill with AI/ });
    expect(fill).toBeDisabled();

    await user.type(screen.getByLabelText('Word'), 'resilient');
    await user.click(fill);

    expect(aiApi.generate).toHaveBeenCalledWith('resilient');
    await waitFor(() => expect(screen.getByLabelText('IPA')).toHaveValue('/rɪˈzɪl.i.ənt/'));
    expect(screen.getByLabelText('Vietnamese meaning')).toHaveValue('kiên cường');
    expect(screen.getByLabelText(/Synonyms/)).toHaveValue('tough, hardy');
    expect(screen.getByLabelText('Level')).toHaveValue('B2');
    expect(screen.getByLabelText('Topic')).toHaveValue('Feelings & personality');
    expect(screen.getByText('From cache')).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Save 1 quiz question with this word' })
    ).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(vocabularyApi.createWord).toHaveBeenCalled());
    const [listId, payload] = vocabularyApi.createWord.mock.calls[0];
    expect(String(listId)).toBe('3');
    expect(payload).toMatchObject({
      word: 'resilient',
      meaning_vi: 'kiên cường',
      synonyms: ['tough', 'hardy'],
      antonyms: ['fragile'],
      level: 'B2',
      topic: 'Feelings & personality',
      word_family: ['resilience (n)', 'resiliently (adv)'],
    });
    expect(payload.questions).toHaveLength(1);
  });

  it('shows a friendly error when AI is unreachable', async () => {
    aiApi.generate.mockRejectedValue(new ApiError('network', 0));
    const user = userEvent.setup();
    renderWithProviders(<WordForm lists={lists} onClose={() => {}} />);

    await user.type(screen.getByLabelText('Word'), 'apple');
    await user.click(screen.getByRole('button', { name: /Fill with AI/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });
});
