/**
 * explore.js — Explore / search page logic
 */

import { requireAuth, setupNav } from './auth.js';
import { api } from './api.js';
import { debounce, showToast, avatarHtml, escapeHtml } from './utils.js';
import { renderPostCard, renderSkeletonPosts } from './components.js';

let currentUser = null;
let activeTab = 'posts'; // 'posts' | 'people'

async function init() {
  currentUser = await requireAuth();
  if (!currentUser) return;

  setupNav(currentUser);
  setupTabs();
  setupPeopleSearch();
  await loadExplorePosts();
}

// ─── Tabs ─────────────────────────────────────────────────────────────────────
function setupTabs() {
  const postsTab = document.getElementById('tab-posts');
  const peopleTab = document.getElementById('tab-people');
  const postsPanel = document.getElementById('panel-posts');
  const peoplePanel = document.getElementById('panel-people');

  postsTab?.addEventListener('click', () => {
    activeTab = 'posts';
    postsTab.classList.add('active');
    peopleTab?.classList.remove('active');
    postsPanel?.classList.remove('hidden');
    peoplePanel?.classList.add('hidden');
  });

  peopleTab?.addEventListener('click', () => {
    activeTab = 'people';
    peopleTab.classList.add('active');
    postsTab?.classList.remove('active');
    peoplePanel?.classList.remove('hidden');
    postsPanel?.classList.add('hidden');
    loadAllUsers();
  });
}

// ─── Explore Posts ────────────────────────────────────────────────────────────
async function loadExplorePosts() {
  const container = document.getElementById('explore-posts');
  if (!container) return;

  container.innerHTML = renderSkeletonPosts(5);

  try {
    const { posts } = await api.posts.explore();
    container.innerHTML = '';

    if (!posts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">📭</span>
          <h3>No posts yet</h3>
          <p>Be the first to share something!</p>
        </div>`;
      return;
    }

    posts.forEach(post => container.appendChild(renderPostCard(post, currentUser)));
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><span class="empty-icon">😕</span><h3>Couldn't load posts</h3><p>${err.message}</p></div>`;
  }
}

// ─── People Search ────────────────────────────────────────────────────────────
function setupPeopleSearch() {
  const input = document.getElementById('people-search-input');
  if (!input) return;

  const debouncedSearch = debounce(async (q) => {
    const container = document.getElementById('people-results');
    if (!container) return;

    if (!q) {
      await loadAllUsers();
      return;
    }

    container.innerHTML = `<div class="page-spinner"><div class="spinner"></div></div>`;

    try {
      const { users } = await api.users.search(q);
      renderPeopleList(users, container);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><span class="empty-icon">😕</span><p>${err.message}</p></div>`;
    }
  }, 300);

  input.addEventListener('input', () => debouncedSearch(input.value.trim()));
}

async function loadAllUsers() {
  const container = document.getElementById('people-results');
  if (!container) return;

  container.innerHTML = `<div class="page-spinner"><div class="spinner"></div></div>`;

  try {
    const { users } = await api.users.search('');
    // Get all users by searching empty — show everyone
    const { posts } = await api.posts.explore();
    const allUsernames = [...new Set(posts.map(p => p.author?.username).filter(Boolean))];

    // Fetch full user data
    const userResults = [];
    for (const username of allUsernames.slice(0, 12)) {
      try {
        const { user } = await api.users.get(username);
        userResults.push(user);
      } catch {}
    }

    renderPeopleList(userResults, container);
  } catch {
    container.innerHTML = `<div class="empty-state"><span class="empty-icon">👥</span><h3>No users found</h3></div>`;
  }
}

function renderPeopleList(users, container) {
  container.innerHTML = '';

  if (!users.length) {
    container.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">🔍</span>
        <h3>No users found</h3>
        <p>Try a different search term.</p>
      </div>`;
    return;
  }

  const grid = document.createElement('div');
  grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;';

  users.forEach(user => {
    const isOwn = user.id === currentUser?.id;
    const card = document.createElement('div');
    card.className = 'card';
    card.style.cssText = 'padding:24px;text-align:center;transition:box-shadow 0.2s;cursor:pointer;';
    card.addEventListener('mouseenter', () => card.style.boxShadow = 'var(--shadow-md)');
    card.addEventListener('mouseleave', () => card.style.boxShadow = '');

    card.innerHTML = `
      <a href="/profile.html?username=${encodeURIComponent(user.username)}" style="display:block;margin-bottom:12px">
        <div style="display:flex;justify-content:center;margin-bottom:12px">
          ${user.avatarUrl
            ? `<img src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(user.name)}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid white;box-shadow:var(--shadow-md)" onerror="this.style.display='none'">`
            : `<div style="width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,var(--indigo-100),var(--amber-100));display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.4rem;color:var(--indigo-600)">${user.name.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</div>`
          }
        </div>
        <div style="font-weight:700;font-size:0.9375rem">${escapeHtml(user.name)}</div>
        <div style="color:var(--text-muted);font-size:0.8rem;margin-top:2px">@${escapeHtml(user.username)}</div>
        ${user.bio ? `<div style="color:var(--text-secondary);font-size:0.8rem;margin-top:8px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${escapeHtml(user.bio)}</div>` : ''}
      </a>
      <div style="display:flex;justify-content:center;gap:20px;margin:12px 0;padding:12px 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border)">
        <div style="text-align:center"><div style="font-weight:800;font-size:1rem">${user.postCount || 0}</div><div style="font-size:0.75rem;color:var(--text-muted)">Posts</div></div>
        <div style="text-align:center"><div style="font-weight:800;font-size:1rem">${user.followerCount || 0}</div><div style="font-size:0.75rem;color:var(--text-muted)">Followers</div></div>
      </div>
      ${!isOwn ? `<button class="btn btn-sm btn-full ${user.isFollowing ? 'btn-unfollow' : 'btn-follow'}" data-username="${escapeHtml(user.username)}" data-following="${user.isFollowing}">
        ${user.isFollowing ? 'Following' : 'Follow'}
      </button>` : `<a href="/profile.html?username=${encodeURIComponent(user.username)}" class="btn btn-sm btn-secondary btn-full">View Profile</a>`}
    `;

    // Follow button
    const followBtn = card.querySelector('button[data-username]');
    if (followBtn) {
      followBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const username = followBtn.dataset.username;
        const isFollowing = followBtn.dataset.following === 'true';

        const newFollowing = !isFollowing;
        followBtn.dataset.following = String(newFollowing);
        followBtn.textContent = newFollowing ? 'Following' : 'Follow';
        followBtn.className = `btn btn-sm btn-full ${newFollowing ? 'btn-unfollow' : 'btn-follow'}`;

        try {
          if (newFollowing) await api.users.follow(username);
          else await api.users.unfollow(username);
        } catch (err) {
          followBtn.dataset.following = String(isFollowing);
          followBtn.textContent = isFollowing ? 'Following' : 'Follow';
          followBtn.className = `btn btn-sm btn-full ${isFollowing ? 'btn-unfollow' : 'btn-follow'}`;
          showToast(err.message || 'Action failed', 'error');
        }
      });
    }

    grid.appendChild(card);
  });

  container.appendChild(grid);
}

init();
