const TOKEN_KEY = 'lexigenius_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const { method = 'GET', body, headers = {} } = options;
  const url = path.startsWith('/api') ? path : `/api${path.startsWith('/') ? path : `/${path}`}`;
  const token = getToken();

  const finalHeaders = { ...headers };
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const response = await fetch(url, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (response.status === 204) {
    return null;
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearToken();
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
