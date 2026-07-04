/**
 * profile.js — User profile page logic
 */

import { requireAuth, setupNav } from './auth.js';
import { api } from './api.js';
import { showToast, escapeHtml, avatarHtml, relativeTime } from './utils.js';
import { renderPostCard, renderSkeletonPosts, renderUserListItem } from './components.js';

let currentUser = null;
let profileUser = null;

async function init() {
  currentUser = await requireAuth();
  if (!currentUser) return;

  const params = new URLSearchParams(window.location.search);
  const username = params.get('username') || currentUser.username;

  setupNav(currentUser);
  await loadProfile(username);
}

// ─── Load Profile ─────────────────────────────────────────────────────────────
async function loadProfile(username) {
  const errorEl = document.getElementById('profile-error');
  const mainEl = document.getElementById('profile-main');

  try {
    const { user } = await api.users.get(username);
    profileUser = user;

    if (mainEl) mainEl.classList.remove('hidden');
    if (errorEl) errorEl.classList.add('hidden');

    renderProfileHeader(user);
    await loadProfilePosts(username);
  } catch (err) {
    if (errorEl) {
      errorEl.classList.remove('hidden');
      errorEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">😕</span>
          <h3>User not found</h3>
          <p>The profile @${escapeHtml(username)} doesn't exist.</p>
          <a href="/index.html" class="btn btn-primary">Go Home</a>
        </div>`;
    }
    if (mainEl) mainEl.classList.add('hidden');
  }
}

// ─── Render Profile Header ────────────────────────────────────────────────────
function renderProfileHeader(user) {
  // Avatar
  const avatarEl = document.getElementById('profile-avatar');
  if (avatarEl) {
    avatarEl.innerHTML = user.avatarUrl
      ? `<img class="avatar avatar-xl" src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(user.name)}" onerror="this.replaceWith(createInitialsAvatar(user.name))">`
      : `<div class="avatar avatar-xl avatar-initials" style="font-size:2rem;font-weight:800">${user.name.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</div>`;
  }

  // Basic info
  const nameEl = document.getElementById('profile-name');
  const usernameEl = document.getElementById('profile-username');
  const bioEl = document.getElementById('profile-bio');
  if (nameEl) nameEl.textContent = user.name;
  if (usernameEl) usernameEl.textContent = `@${user.username}`;
  if (bioEl) {
    bioEl.textContent = user.bio || '';
    bioEl.style.display = user.bio ? '' : 'none';
  }

  // Stats
  document.getElementById('stat-posts').textContent = user.postCount;
  document.getElementById('stat-followers').textContent = user.followerCount;
  document.getElementById('stat-following').textContent = user.followingCount;

  // Page title
  document.title = `${user.name} (@${user.username}) — Lumina Social`;

  // Buttons
  const actionsEl = document.getElementById('profile-actions');
  if (!actionsEl) return;

  actionsEl.innerHTML = '';

  if (user.isOwnProfile) {
    // Edit profile button
    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-secondary';
    editBtn.textContent = '✏️ Edit Profile';
    editBtn.id = 'edit-profile-btn';
    editBtn.addEventListener('click', openEditModal);
    actionsEl.appendChild(editBtn);
  } else if (currentUser) {
    // Follow/unfollow button
    const followBtn = document.createElement('button');
    followBtn.className = `btn ${user.isFollowing ? 'btn-unfollow' : 'btn-follow'}`;
    followBtn.textContent = user.isFollowing ? 'Following' : 'Follow';
    followBtn.id = 'follow-btn';
    followBtn.dataset.following = String(user.isFollowing);

    followBtn.addEventListener('click', async () => {
      const isFollowing = followBtn.dataset.following === 'true';
      const newFollowing = !isFollowing;

      // Optimistic UI
      followBtn.dataset.following = String(newFollowing);
      followBtn.textContent = newFollowing ? 'Following' : 'Follow';
      followBtn.className = `btn ${newFollowing ? 'btn-unfollow' : 'btn-follow'}`;
      followBtn.disabled = true;

      try {
        const res = newFollowing
          ? await api.users.follow(user.username)
          : await api.users.unfollow(user.username);

        // Update follower count
        const followerStatEl = document.getElementById('stat-followers');
        if (followerStatEl) followerStatEl.textContent = res.followerCount;

        showToast(newFollowing ? `Following @${user.username}` : `Unfollowed @${user.username}`, 'success');
      } catch (err) {
        // Rollback
        followBtn.dataset.following = String(isFollowing);
        followBtn.textContent = isFollowing ? 'Following' : 'Follow';
        followBtn.className = `btn ${isFollowing ? 'btn-unfollow' : 'btn-follow'}`;
        showToast(err.message || 'Action failed', 'error');
      } finally {
        followBtn.disabled = false;
      }
    });

    actionsEl.appendChild(followBtn);
  }

  // Stat click handlers for modals
  document.getElementById('stat-followers-btn')?.addEventListener('click', () => openFollowModal('followers', user.username));
  document.getElementById('stat-following-btn')?.addEventListener('click', () => openFollowModal('following', user.username));
}

// ─── Load Posts ───────────────────────────────────────────────────────────────
async function loadProfilePosts(username) {
  const container = document.getElementById('profile-posts');
  if (!container) return;

  container.innerHTML = renderSkeletonPosts(3);

  try {
    const { user } = await api.users.get(username);
    // Get all explore posts and filter by this user
    const { posts } = await api.posts.explore();
    const userPosts = posts.filter(p => p.author?.username === username);

    container.innerHTML = '';

    if (!userPosts.length) {
      container.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">📝</span>
          <h3>No posts yet</h3>
          <p>${user.isOwnProfile ? "You haven't posted anything yet." : `@${escapeHtml(username)} hasn't posted yet.`}</p>
          ${user.isOwnProfile ? `<a href="/index.html" class="btn btn-primary">Create your first post</a>` : ''}
        </div>`;
      return;
    }

    userPosts.forEach(post => container.appendChild(renderPostCard(post, currentUser)));
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><span class="empty-icon">😕</span><h3>Couldn't load posts</h3><p>${err.message}</p></div>`;
  }
}

// ─── Edit Profile Modal ───────────────────────────────────────────────────────
function openEditModal() {
  const modal = document.getElementById('edit-modal');
  if (!modal) return;

  // Pre-fill form
  document.getElementById('edit-name').value = profileUser?.name || '';
  document.getElementById('edit-bio').value = profileUser?.bio || '';
  document.getElementById('edit-avatar').value = profileUser?.avatarUrl || '';

  modal.classList.add('open');
}

function closeEditModal() {
  document.getElementById('edit-modal')?.classList.remove('open');
}

async function submitEditProfile() {
  const name = document.getElementById('edit-name')?.value.trim();
  const bio = document.getElementById('edit-bio')?.value.trim();
  const avatarUrl = document.getElementById('edit-avatar')?.value.trim();
  const errorEl = document.getElementById('edit-error');
  const saveBtn = document.getElementById('edit-save');

  if (!name) {
    if (errorEl) { errorEl.textContent = 'Name cannot be empty.'; errorEl.style.display = 'block'; }
    return;
  }

  if (errorEl) errorEl.style.display = 'none';
  if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving…'; }

  try {
    const { user } = await api.users.updateMe({ name, bio, avatarUrl });
    profileUser = user;

    // Update UI live
    const nameEl = document.getElementById('profile-name');
    const bioEl = document.getElementById('profile-bio');
    const avatarEl = document.getElementById('profile-avatar');

    if (nameEl) nameEl.textContent = user.name;
    if (bioEl) {
      bioEl.textContent = user.bio || '';
      bioEl.style.display = user.bio ? '' : 'none';
    }
    if (avatarEl) {
      avatarEl.innerHTML = user.avatarUrl
        ? `<img class="avatar avatar-xl" src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(user.name)}">`
        : `<div class="avatar avatar-xl avatar-initials" style="font-size:2rem;font-weight:800">${user.name.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase()}</div>`;
    }

    // Also update nav avatar
    const navAvatar = document.querySelector('.nav-avatar-btn');
    if (navAvatar && user.avatarUrl) {
      navAvatar.innerHTML = `<img src="${escapeHtml(user.avatarUrl)}" alt="${escapeHtml(user.name)}">`;
    }

    closeEditModal();
    showToast('Profile updated! 🎉', 'success');
  } catch (err) {
    if (errorEl) { errorEl.textContent = err.message || 'Update failed.'; errorEl.style.display = 'block'; }
  } finally {
    if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save Changes'; }
  }
}

// ─── Followers / Following Modal ──────────────────────────────────────────────
async function openFollowModal(type, username) {
  const modal = document.getElementById('follow-modal');
  const title = document.getElementById('follow-modal-title');
  const list = document.getElementById('follow-modal-list');
  if (!modal || !list) return;

  title.textContent = type === 'followers' ? 'Followers' : 'Following';
  list.innerHTML = `<div class="page-spinner"><div class="spinner"></div></div>`;
  modal.classList.add('open');

  try {
    const data = type === 'followers'
      ? await api.users.followers(username)
      : await api.users.following(username);

    const users = data.followers || data.following || [];
    list.innerHTML = '';

    if (!users.length) {
      list.innerHTML = `<div class="empty-state" style="padding:32px"><span class="empty-icon">👥</span><h3>${type === 'followers' ? 'No followers yet' : 'Not following anyone'}</h3></div>`;
      return;
    }

    const userList = document.createElement('div');
    userList.className = 'user-list';
    users.forEach(u => userList.appendChild(renderUserListItem(u, currentUser)));
    list.appendChild(userList);
  } catch (err) {
    list.innerHTML = `<div class="empty-state" style="padding:24px"><p style="color:#DC2626">${err.message || 'Failed to load'}</p></div>`;
  }
}

// ─── Init modal buttons ───────────────────────────────────────────────────────
function initModals() {
  // Edit modal
  document.getElementById('edit-modal-close')?.addEventListener('click', closeEditModal);
  document.getElementById('edit-modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeEditModal();
  });
  document.getElementById('edit-save')?.addEventListener('click', submitEditProfile);

  // Follow modal
  document.getElementById('follow-modal-close')?.addEventListener('click', () => {
    document.getElementById('follow-modal')?.classList.remove('open');
  });
  document.getElementById('follow-modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) document.getElementById('follow-modal')?.classList.remove('open');
  });
}

document.addEventListener('DOMContentLoaded', initModals);
init();
