import { describe, expect, it } from 'vitest';
import { highlightParts, wordFacets } from './vocab';

const hits = (parts) => parts.filter((p) => p.hit).map((p) => p.text);

describe('highlightParts', () => {
  it('marks whole words and common inflections, case-insensitively', () => {
    const parts = highlightParts('Budgets were budgeted; the budgetary review.', ['budget']);
    expect(hits(parts)).toEqual(['Budgets', 'budgeted']);
    expect(parts.map((p) => p.text).join('')).toBe('Budgets were budgeted; the budgetary review.');
  });

  it('prefers the longest phrase and escapes regex characters', () => {
    expect(hits(highlightParts('We take off at noon.', ['take', 'take off']))).toEqual([
      'take off',
    ]);
    expect(hits(highlightParts('Cost (a+b) is fine', ['(a+b)', '']))).toEqual([]);
  });

  it('returns the text unchanged when there are no words', () => {
    expect(highlightParts('Hello', [])).toEqual([{ text: 'Hello', hit: false }]);
  });
});

describe('wordFacets', () => {
  it('counts levels and merges topics case-insensitively', () => {
    const facets = wordFacets([
      { level: 'B1', topic: 'Travel' },
      { level: 'B1', topic: 'travel ' },
      { level: '', topic: 'Work & business' },
      { level: 'Z9', topic: '' },
    ]);
    expect(facets.levels).toMatchObject({ B1: 2, none: 2, A1: 0 });
    expect(facets.topics).toEqual([
      { topic: 'Travel', count: 2 },
      { topic: 'Work & business', count: 1 },
    ]);
  });
});
