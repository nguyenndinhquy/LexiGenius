// Auth tokens live in httpOnly cookies set by the server; JS never touches them.
let refreshPromise = null;

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const NO_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function browserTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

function withQuery(path, params) {
  if (!params) return path;
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `${path}${path.includes('?') ? '&' : '?'}${qs}` : path;
}

/**
 * options: method, body (JSON), formData (multipart), params (query), raw (return Response)
 */
async function request(path, options = {}, retried = false) {
  const { method = 'GET', body, formData, params, raw = false, headers = {} } = options;
  const apiPath = path.startsWith('/') ? path : `/${path}`;
  const url = withQuery(path.startsWith('/api') ? path : `/api${apiPath}`, params);

  const finalHeaders = { ...headers };
  let payload;
  if (formData !== undefined) {
    payload = formData;
  } else if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: finalHeaders,
      body: payload,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError('network', 0);
  }

  if (response.status === 401 && !retried && !NO_REFRESH_PATHS.includes(apiPath)) {
    if (await refreshSession()) {
      return request(path, options, true);
    }
  }

  if (response.ok && raw) return response;
  if (response.status === 204) return null;

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && !NO_REFRESH_PATHS.includes(apiPath)) {
      window.dispatchEvent(new CustomEvent('lexi:unauthorized'));
    }
    const message = data?.error || data?.msg || `Request failed (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return data;
}

export const authApi = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (credentials) => request('/auth/register', { method: 'POST', body: credentials }),
  me: () => request('/auth/me'),
  updateMe: (payload) => request('/auth/me', { method: 'PATCH', body: payload }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  demoInfo: () => request('/auth/demo'),
  demo: () => request('/auth/demo', { method: 'POST' }),
  changePassword: (payload) => request('/auth/change-password', { method: 'POST', body: payload }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (payload) => request('/auth/reset-password', { method: 'POST', body: payload }),
  verifyEmail: (token) => request('/auth/verify-email', { method: 'POST', body: { token } }),
  resendVerification: (email) =>
    request('/auth/resend-verification', { method: 'POST', body: { email } }),
};

const PAGE_SIZE = 200; // the API's maximum page size

/**
 * Walk a paginated list endpoint and merge every page into one response,
 * so lists longer than one page are shown (and searchable) in full.
 */
export async function fetchAllPages(path, key, params) {
  const items = [];
  let offset = 0;
  let total = 0;
  for (;;) {
    const data = await request(path, { params: { ...params, limit: PAGE_SIZE, offset } });
    const page = data?.[key] || [];
    items.push(...page);
    total = data?.pagination?.total ?? items.length;
    if (!data?.pagination?.has_more || page.length === 0) break;
    offset += page.length;
  }
  return { [key]: items, pagination: { total, limit: items.length, offset: 0, has_more: false } };
}

export const vocabularyApi = {
  getLists: () => request('/vocabulary/lists'),
  createList: (payload) => request('/vocabulary/lists', { method: 'POST', body: payload }),
  deleteList: (listId) => request(`/vocabulary/lists/${listId}`, { method: 'DELETE' }),
  getAllWords: (params) => fetchAllPages('/vocabulary/words', 'words', params),
  getListWords: (listId, params) =>
    fetchAllPages(`/vocabulary/lists/${listId}/words`, 'words', params),
  createWord: (listId, payload) =>
    request(`/vocabulary/lists/${listId}/words`, { method: 'POST', body: payload }),
  bulkCreateWords: (listId, words) =>
    request(`/vocabulary/lists/${listId}/words/bulk`, { method: 'POST', body: { words } }),
  updateWord: (wordId, payload) =>
    request(`/vocabulary/words/${wordId}`, { method: 'PUT', body: payload }),
  deleteWord: (wordId) => request(`/vocabulary/words/${wordId}`, { method: 'DELETE' }),
  getStats: () => request('/vocabulary/stats', { params: { tz: browserTimezone() } }),
  getQuiz: (params) => request('/vocabulary/quiz', { params }),
  exportList: (listId, format) =>
    request(`/vocabulary/lists/${listId}/export`, { params: { format }, raw: true }),
  importFile: (listId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request(`/vocabulary/lists/${listId}/import`, { method: 'POST', formData });
  },
  getDecks: () => request('/vocabulary/decks'),
  importDeck: (slug) => request(`/vocabulary/decks/${slug}/import`, { method: 'POST' }),
  getFacets: (params) => request('/vocabulary/facets', { params }),
  getRelated: (wordId) => request(`/vocabulary/words/${wordId}/related`),
};

export const reviewApi = {
  getDue: (params) =>
    request('/review/due', { params: { limit: 100, tz: browserTimezone(), ...params } }),
  grade: (reviewId, rating) => request(`/review/${reviewId}`, { method: 'POST', body: { rating } }),
  getProgress: (params) =>
    request('/review/stats', { params: { tz: browserTimezone(), ...params } }),
  getLeeches: () => request('/review/leeches'),
};

export const aiApi = {
  generate: (word) => request('/ai/generate', { method: 'POST', body: { word } }),
  topicList: (payload) => request('/ai/topic-list', { method: 'POST', body: payload }),
  classify: (listId) => request('/ai/classify', { method: 'POST', body: { list_id: listId } }),
};

export const readingApi = {
  /** Real articles using one word (`word_id`) or a list's words (`list_id`, `level`, `topic`). */
  articles: (params) => request('/reading/articles', { params }),
  generate: (payload) => request('/reading/generate', { method: 'POST', body: payload }),
};

export default request;
