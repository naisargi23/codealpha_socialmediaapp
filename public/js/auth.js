/**
 * auth.js — Login and Register page logic + global session check
 */

import { api } from './api.js';
import { showToast } from './utils.js';

// ─── Check session (call on every page that needs auth guard) ────────────────
export async function requireAuth() {
  try {
    const { user } = await api.auth.me();
    return user;
  } catch {
    window.location.href = '/login.html';
    return null;
  }
}

// ─── Check session without redirect ──────────────────────────────────────────
export async function getMe() {
  try {
    const { user } = await api.auth.me();
    return user;
  } catch {
    return null;
  }
}

// ─── Setup nav (call on all authenticated pages) ──────────────────────────────
export function setupNav(user) {
  const nav = document.getElementById('main-nav');
  if (!nav) return;

  const avatarHtml = user?.avatarUrl
    ? `<img src="${user.avatarUrl}" alt="${user.name}" onerror="this.style.display='none'">`
    : `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,var(--indigo-100),var(--amber-100));font-weight:700;font-size:14px;color:var(--indigo-600)">${(user?.name || '?').split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</div>`;

  const profileLink = nav.querySelector('#nav-profile-link');
  if (profileLink) {
    profileLink.href = `/profile.html?username=${encodeURIComponent(user.username)}`;
    const avatarWrap = profileLink.querySelector('.nav-avatar-btn');
    if (avatarWrap) avatarWrap.innerHTML = avatarHtml;
  }

  // Search
  setupNavSearch(nav);

  // Logout
  const logoutBtn = nav.querySelector('#nav-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        await api.auth.logout();
      } catch {}
      window.location.href = '/login.html';
    });
  }

  // Active link
  const path = window.location.pathname;
  nav.querySelectorAll('.nav-link').forEach(link => {
    link.classList.toggle('active',
      link.getAttribute('href') === path ||
      (path === '/' && link.getAttribute('href') === '/index.html')
    );
  });
}

function setupNavSearch(nav) {
  const input = nav.querySelector('#nav-search-input');
  const results = nav.querySelector('#nav-search-results');
  if (!input || !results) return;

  let searchTimer;

  input.addEventListener('input', () => {
    clearTimeout(searchTimer);
    const q = input.value.trim();
    if (!q) { results.innerHTML = ''; results.style.display = 'none'; return; }

    searchTimer = setTimeout(async () => {
      try {
        const { users } = await api.users.search(q);
        results.innerHTML = '';

        if (!users.length) {
          results.innerHTML = `<div class="search-result-item"><span style="color:var(--text-muted);font-size:0.875rem">No users found</span></div>`;
        } else {
          users.slice(0, 6).forEach(u => {
            const item = document.createElement('a');
            item.className = 'search-result-item';
            item.href = `/profile.html?username=${encodeURIComponent(u.username)}`;
            item.innerHTML = `
              <img src="${u.avatarUrl || ''}" alt="${u.name}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;background:var(--indigo-100)" onerror="this.style.display='none'">
              <div>
                <div class="result-name">${u.name}</div>
                <div class="result-username">@${u.username}</div>
              </div>
            `;
            results.appendChild(item);
          });
        }

        results.style.display = 'block';
      } catch {
        results.innerHTML = '';
        results.style.display = 'none';
      }
    }, 300);
  });

  document.addEventListener('click', (e) => {
    if (!nav.querySelector('.nav-search').contains(e.target)) {
      results.style.display = 'none';
      input.value = '';
    }
  });
}

// ─── Login Page ───────────────────────────────────────────────────────────────
export function initLoginPage() {
  // If already logged in, redirect
  api.auth.me().then(() => {
    window.location.href = '/index.html';
  }).catch(() => {});

  const form = document.getElementById('login-form');
  const errorEl = document.getElementById('login-error');
  const submitBtn = document.getElementById('login-submit');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.classList.remove('visible');

    const email = form.querySelector('#email').value.trim();
    const password = form.querySelector('#password').value;

    if (!email || !password) {
      errorEl.textContent = 'Please fill in all fields.';
      errorEl.classList.add('visible');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';

    try {
      await api.auth.login({ email, password });
      window.location.href = '/index.html';
    } catch (err) {
      errorEl.textContent = err.message || 'Login failed. Please try again.';
      errorEl.classList.add('visible');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
}

// ─── Register Page ────────────────────────────────────────────────────────────
export function initRegisterPage() {
  api.auth.me().then(() => {
    window.location.href = '/index.html';
  }).catch(() => {});

  const form = document.getElementById('register-form');
  const errorEl = document.getElementById('register-error');
  const submitBtn = document.getElementById('register-submit');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.classList.remove('visible');

    const name = form.querySelector('#name').value.trim();
    const username = form.querySelector('#username').value.trim();
    const email = form.querySelector('#email').value.trim();
    const password = form.querySelector('#password').value;
    const bio = form.querySelector('#bio')?.value.trim() || '';
    const avatarUrl = form.querySelector('#avatarUrl')?.value.trim() || '';

    if (!name || !username || !email || !password) {
      errorEl.textContent = 'Please fill in all required fields.';
      errorEl.classList.add('visible');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account…';

    try {
      await api.auth.register({ name, username, email, password, bio, avatarUrl });
      window.location.href = '/index.html';
    } catch (err) {
      errorEl.textContent = err.message || 'Registration failed. Please try again.';
      errorEl.classList.add('visible');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });
}
