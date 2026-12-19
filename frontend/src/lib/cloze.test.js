import { describe, expect, it } from 'vitest';
import { clozeParts, effectiveCardType } from './cloze';

describe('clozeParts', () => {
  it('blanks every occurrence, ignoring case', () => {
    expect(clozeParts('Apple pie with an apple.', 'apple')).toEqual(['', ' pie with an ', '.']);
  });

  it('treats regex characters literally', () => {
    expect(clozeParts('Use C++ daily', 'c++')).toEqual(['Use ', ' daily']);
  });

  it('returns null when the word is missing', () => {
    expect(clozeParts('Fruit is good.', 'kiwi')).toBeNull();
    expect(clozeParts('', 'kiwi')).toBeNull();
  });
});

describe('effectiveCardType', () => {
  it('falls back to production when the example lost the word', () => {
    const word = { word: 'kiwi', example: 'Fruit is good.' };
    expect(effectiveCardType({ card_type: 'cloze', word })).toBe('production');
    expect(effectiveCardType({ card_type: 'listening', word })).toBe('listening');
    expect(effectiveCardType({ word })).toBe('recognition');
  });
});
