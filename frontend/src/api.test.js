import { afterEach, describe, expect, it, vi } from 'vitest';
import { vocabularyApi } from './api';

function jsonResponse(body) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function makeWords(from, count) {
  return Array.from({ length: count }, (_, i) => ({ id: from + i, word: `w${from + i}` }));
}

describe('vocabularyApi word lists', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('follows pagination until every word is loaded', async () => {
    const total = 450;
    const fetchMock = vi.fn(async (url) => {
      const params = new URL(url, 'http://localhost').searchParams;
      const limit = Number(params.get('limit'));
      const offset = Number(params.get('offset'));
      const count = Math.max(0, Math.min(limit, total - offset));
      return jsonResponse({
        words: makeWords(offset, count),
        pagination: { total, limit, offset, has_more: offset + limit < total },
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await vocabularyApi.getListWords(3);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][0]).toContain('/api/vocabulary/lists/3/words?');
    expect(res.words).toHaveLength(total);
    expect(new Set(res.words.map((w) => w.id)).size).toBe(total);
    expect(res.pagination.total).toBe(total);
  });

  it('stops after one request when there is a single page', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        words: makeWords(0, 5),
        pagination: { total: 5, limit: 200, offset: 0, has_more: false },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await vocabularyApi.getAllWords();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.words).toHaveLength(5);
  });
});
