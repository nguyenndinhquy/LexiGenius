import { describe, expect, it } from 'vitest';
import { DICTIONARIES, translate } from './index';

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionaries', () => {
  const en = DICTIONARIES.en;
  const vi = DICTIONARIES.vi;
  const baseKeys = Object.keys(en).filter((key) => !key.endsWith('_one'));

  it('Vietnamese has every English key', () => {
    expect(baseKeys.filter((key) => !(key in vi))).toEqual([]);
  });

  it('Vietnamese has no stray keys', () => {
    expect(Object.keys(vi).filter((key) => !(key in en))).toEqual([]);
  });

  it('translations keep the same placeholders', () => {
    const mismatched = baseKeys.filter(
      (key) => key in vi && placeholders(en[key]).join() !== placeholders(vi[key]).join()
    );
    expect(mismatched).toEqual([]);
  });
});

describe('translate', () => {
  it('fills placeholders and picks the singular form', () => {
    expect(translate('en', 'vocab.count', { count: 3 })).toBe('3 words');
    expect(translate('en', 'vocab.count', { count: 1 })).toBe('1 word');
  });

  it('does not borrow the English singular for Vietnamese', () => {
    expect(translate('vi', 'vocab.count', { count: 1 })).toBe('1 từ');
  });

  it('falls back to English, then to the key itself', () => {
    expect(translate('xx', 'common.save')).toBe('Save');
    expect(translate('en', 'missing.key')).toBe('missing.key');
  });
});
