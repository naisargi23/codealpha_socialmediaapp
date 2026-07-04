/**
 * feed.js — Home feed page logic
 */

import { requireAuth, setupNav } from './auth.js';
import { api } from './api.js';
import { showToast, avatarHtml } from './utils.js';
import { renderPostCard, renderSkeletonPosts } from './components.js';

let currentUser = null;

async function init() {
  currentUser = await requireAuth();
  if (!currentUser) return;

  setupNav(currentUser);
  setupCreatePost();
  await loadFeed();
}

// ─── Create post box ──────────────────────────────────────────────────────────
function setupCreatePost() {
  const box = document.getElementById('create-post-box');
  if (!box) return;

  // Render user avatar
  const avatarSlot = box.querySelector('#cp-avatar');
  if (avatarSlot) avatarSlot.innerHTML = avatarHtml(currentUser);

  const textarea = box.querySelector('#cp-content');
  const charCount = box.querySelector('#cp-char-count');
  const imageToggle = box.querySelector('#cp-image-toggle');
  const imageInput = box.querySelector('#cp-image-url');
  const imageRow = box.querySelector('#cp-image-row');
  const submitBtn = box.querySelector('#cp-submit');

  // Character counter
  textarea?.addEventListener('input', () => {
    const len = textarea.value.length;
    const remaining = 500 - len;
    if (charCount) {
      charCount.textContent = remaining;
      charCount.className = `char-count ${remaining < 50 ? (remaining < 20 ? 'danger' : 'warning') : ''}`;
    }
    // Auto-grow
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
  });

  // Image URL toggle
  imageToggle?.addEventListener('click', () => {
    imageRow?.classList.toggle('open');
    imageToggle.textContent = imageRow?.classList.contains('open') ? '🖼️ Remove image' : '🖼️ Add image URL';
  });

  // Submit
  submitBtn?.addEventListener('click', async () => {
    const content = textarea?.value.trim();
    if (!content) {
      showToast('Write something first!', 'info');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Posting…';

    try {
      const { post } = await api.posts.create({
        content,
        imageUrl: imageInput?.value.trim() || ''
      });

      // Prepend post to feed
      const feedEl = document.getElementById('feed-posts');
      if (feedEl) {
        const card = renderPostCard(post, currentUser);
        feedEl.prepend(card);

        // Remove empty state if present
        feedEl.querySelector('.empty-state')?.remove();
      }

      // Reset form
      if (textarea) { textarea.value = ''; textarea.style.height = 'auto'; }
      if (imageInput) imageInput.value = '';
      if (imageRow) imageRow.classList.remove('open');
      if (imageToggle) imageToggle.textContent = '🖼️ Add image URL';
      if (charCount) { charCount.textContent = '500'; charCount.className = 'char-count'; }

      showToast('Post shared! ✨', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to post', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Post';
    }
  });

  // Enter key shortcut (Ctrl+Enter)
  textarea?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      submitBtn?.click();
    }
  });
}

// ─── Load feed ────────────────────────────────────────────────────────────────
async function loadFeed() {
  const feedEl = document.getElementById('feed-posts');
  const feedTitle = document.getElementById('feed-title');
  if (!feedEl) return;

  feedEl.innerHTML = renderSkeletonPosts(4);

  try {
    let { posts } = await api.posts.feed();
    let isExplore = false;

    if (!posts.length) {
      // Fallback to explore for new users
      const res = await api.posts.explore();
      posts = res.posts;
      isExplore = true;
    }

    feedEl.innerHTML = '';

    if (feedTitle && isExplore && posts.length) {
      feedTitle.textContent = 'Explore — Discover posts';
      feedTitle.insertAdjacentHTML('afterend', `<p class="text-sm text-muted" style="margin-bottom:20px">Follow people to build your personalized feed!</p>`);
    }

    if (!posts.length) {
      feedEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">🌟</span>
          <h3>Nothing here yet</h3>
          <p>Follow some people or create your first post to get started!</p>
          <a href="/explore.html" class="btn btn-primary">Explore People</a>
        </div>
      `;
      return;
    }

    posts.forEach(post => {
      feedEl.appendChild(renderPostCard(post, currentUser));
    });

  } catch (err) {
    feedEl.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">😕</span>
        <h3>Couldn't load feed</h3>
        <p>${err.message || 'Something went wrong. Please refresh.'}</p>
        <button class="btn btn-primary" onclick="location.reload()">Refresh</button>
      </div>
    `;
  }
}

init();
