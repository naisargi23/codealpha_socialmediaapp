/**
 * api.js — Fetch wrapper for all API calls with consistent error handling
 */

export async function apiFetch(method, url, body = null) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin'
  };

  if (body && method !== 'GET') {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export const api = {
  auth: {
    register: (body) => apiFetch('POST', '/api/auth/register', body),
    login: (body) => apiFetch('POST', '/api/auth/login', body),
    logout: () => apiFetch('POST', '/api/auth/logout'),
    me: () => apiFetch('GET', '/api/auth/me')
  },

  users: {
    get: (username) => apiFetch('GET', `/api/users/${encodeURIComponent(username)}`),
    updateMe: (body) => apiFetch('PUT', '/api/users/me', body),
    search: (q) => apiFetch('GET', `/api/users/search?q=${encodeURIComponent(q)}`),
    followers: (username) => apiFetch('GET', `/api/users/${encodeURIComponent(username)}/followers`),
    following: (username) => apiFetch('GET', `/api/users/${encodeURIComponent(username)}/following`),
    follow: (username) => apiFetch('POST', `/api/users/${encodeURIComponent(username)}/follow`),
    unfollow: (username) => apiFetch('DELETE', `/api/users/${encodeURIComponent(username)}/follow`)
  },

  posts: {
    feed: () => apiFetch('GET', '/api/posts/feed'),
    explore: () => apiFetch('GET', '/api/posts/explore'),
    get: (id) => apiFetch('GET', `/api/posts/${id}`),
    create: (body) => apiFetch('POST', '/api/posts', body),
    delete: (id) => apiFetch('DELETE', `/api/posts/${id}`),
    like: (id) => apiFetch('POST', `/api/posts/${id}/like`),
    unlike: (id) => apiFetch('DELETE', `/api/posts/${id}/like`)
  },

  comments: {
    list: (postId) => apiFetch('GET', `/api/posts/${postId}/comments`),
    create: (postId, body) => apiFetch('POST', `/api/posts/${postId}/comments`, body),
    delete: (commentId) => apiFetch('DELETE', `/api/comments/${commentId}`)
  }
};
