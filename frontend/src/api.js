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

async function request(path, options = {}, retried = false) {
  const { method = 'GET', body, headers = {} } = options;
  const apiPath = path.startsWith('/') ? path : `/${path}`;
  const url = path.startsWith('/api') ? path : `/api${apiPath}`;

  const finalHeaders = { ...headers };
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });

  if (response.status === 204) {
    return null;
  }

  if (response.status === 401 && !retried && !NO_REFRESH_PATHS.includes(apiPath)) {
    if (await refreshSession()) {
      return request(path, options, true);
    }
  }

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
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  return data;
}

export const authApi = {
  login: (credentials) => request('/auth/login', { method: 'POST', body: credentials }),
  register: (credentials) => request('/auth/register', { method: 'POST', body: credentials }),
  me: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  changePassword: (payload) => request('/auth/change-password', { method: 'POST', body: payload }),
  forgotPassword: (email) => request('/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (payload) => request('/auth/reset-password', { method: 'POST', body: payload }),
  verifyEmail: (token) => request('/auth/verify-email', { method: 'POST', body: { token } }),
  resendVerification: (email) =>
    request('/auth/resend-verification', { method: 'POST', body: { email } }),
};

export const vocabularyApi = {
  getLists: () => request('/vocabulary/lists'),
  createList: (payload) => request('/vocabulary/lists', { method: 'POST', body: payload }),
  deleteList: (listId) => request(`/vocabulary/lists/${listId}`, { method: 'DELETE' }),
  getAllWords: () => request('/vocabulary/words'),
  getListWords: (listId) => request(`/vocabulary/lists/${listId}/words`),
  createWord: (listId, payload) =>
    request(`/vocabulary/lists/${listId}/words`, { method: 'POST', body: payload }),
  updateWord: (wordId, payload) =>
    request(`/vocabulary/words/${wordId}`, { method: 'PUT', body: payload }),
  deleteWord: (wordId) => request(`/vocabulary/words/${wordId}`, { method: 'DELETE' }),
  getStats: () => request('/vocabulary/stats'),
};

export const reviewApi = {
  getDue: () => request('/review/due'),
  grade: (reviewId, quality) =>
    request(`/review/${reviewId}`, { method: 'POST', body: { quality } }),
};

export const aiApi = {
  generate: (word) => request('/ai/generate', { method: 'POST', body: { word } }),
};

export default request;
