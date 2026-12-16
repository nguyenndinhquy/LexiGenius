import { describe, expect, it } from 'vitest';
import { formatInterval, isCorrectAnswer, normalizeAnswer, parseTermList, shuffle } from './format';

describe('formatInterval', () => {
  it.each([
    [30, '<1m'],
    [600, '10m'],
    [3 * 3600, '3h'],
    [3 * 86400, '3d'],
    [45 * 86400, '1.5mo'],
    [60 * 86400, '2mo'],
    [730 * 86400, '2y'],
  ])('%i seconds -> %s', (seconds, label) => {
    expect(formatInterval(seconds)).toBe(label);
  });

  it('returns an empty string for missing values', () => {
    expect(formatInterval(undefined)).toBe('');
    expect(formatInterval(Number.NaN)).toBe('');
  });
});

describe('answers', () => {
  it('normalizes case, whitespace, curly quotes and trailing punctuation', () => {
    expect(normalizeAnswer('  Don’t   Stop! ')).toBe("don't stop");
  });

  it('never accepts an empty answer', () => {
    expect(isCorrectAnswer('', '')).toBe(false);
    expect(isCorrectAnswer(' Apple.', 'apple')).toBe(true);
    expect(isCorrectAnswer('apples', 'apple')).toBe(false);
  });
});

describe('parseTermList', () => {
  it('splits on commas and semicolons and removes duplicates', () => {
    expect(parseTermList('big, Large; big ,, huge')).toEqual(['big', 'Large', 'huge']);
    expect(parseTermList('')).toEqual([]);
  });
});

describe('shuffle', () => {
  it('keeps every item and does not mutate the input', () => {
    const input = [1, 2, 3, 4];
    const out = shuffle(input, () => 0);
    expect(out).toHaveLength(4);
    expect([...out].sort()).toEqual(input);
    expect(input).toEqual([1, 2, 3, 4]);
  });
});
