/**
 * components.js — Shared renderers: post card, comment, user chips
 */

import { relativeTime, escapeHtml, avatarHtml } from './utils.js';
import { api } from './api.js';
import { showToast } from './utils.js';

// ─── Post Card ───────────────────────────────────────────────────────────────
export function renderPostCard(post, currentUser) {
  const card = document.createElement('article');
  card.className = 'card post-card fade-in';
  card.dataset.postId = post.id;

  const isOwner = currentUser && post.author && post.author.id === currentUser.id;
  const isLiked = post.liked;

  card.innerHTML = `
    <div class="post-header">
      <a href="/profile.html?username=${encodeURIComponent(post.author?.username || '')}" class="flex items-center gap-2" style="text-decoration:none">
        ${avatarHtml(post.author)}
      </a>
      <div class="post-author-info">
        <a href="/profile.html?username=${encodeURIComponent(post.author?.username || '')}" class="post-author-name">${escapeHtml(post.author?.name || 'Unknown')}</a>
        <div class="post-author-username">@${escapeHtml(post.author?.username || '')}</div>
      </div>
      <span class="post-time">${relativeTime(post.createdAt)}</span>
      ${isOwner ? `
      <div class="post-menu">
        <button class="post-menu-btn" aria-label="Post options" id="menu-btn-${post.id}">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/></svg>
        </button>
        <div class="post-menu-dropdown" id="menu-${post.id}">
          <button class="post-menu-item danger" data-action="delete-post" data-post-id="${post.id}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg>
            Delete post
          </button>
        </div>
      </div>` : ''}
    </div>

    <div class="post-content">${escapeHtml(post.content)}</div>

    ${post.imageUrl ? `<img class="post-image" src="${escapeHtml(post.imageUrl)}" alt="Post image" loading="lazy" onerror="this.style.display='none'">` : ''}

    <div class="post-actions">
      <button class="post-action-btn like-btn ${isLiked ? 'liked' : ''}" data-post-id="${post.id}" data-liked="${isLiked}">
        <svg class="like-icon" width="18" height="18" viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
        <span class="like-count">${post.likeCount}</span>
      </button>

      <button class="post-action-btn comment-toggle-btn" data-post-id="${post.id}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        <span class="comment-count">${post.commentCount}</span>
      </button>
    </div>

    <div class="comments-section" id="comments-${post.id}">
      ${currentUser ? `
      <div class="comment-input-row">
        ${avatarHtml(currentUser, 'avatar-sm')}
        <input type="text" placeholder="Add a comment…" class="comment-input" maxlength="300" aria-label="Write a comment">
        <button class="comment-submit-btn">Post</button>
      </div>` : ''}
      <div class="comments-list" id="comments-list-${post.id}">
        <div class="page-spinner"><div class="spinner"></div></div>
      </div>
    </div>
  `;

  // Attach event handlers
  attachPostEvents(card, post, currentUser);

  return card;
}

function attachPostEvents(card, post, currentUser) {
  // ── Like button ──────────────────────────────────────────────────────────
  const likeBtn = card.querySelector('.like-btn');
  if (likeBtn && currentUser) {
    likeBtn.addEventListener('click', async () => {
      const wasLiked = likeBtn.dataset.liked === 'true';
      const countEl = likeBtn.querySelector('.like-count');
      const iconEl = likeBtn.querySelector('.like-icon');

      // Optimistic update
      const newLiked = !wasLiked;
      const newCount = parseInt(countEl.textContent) + (newLiked ? 1 : -1);
      likeBtn.dataset.liked = String(newLiked);
      likeBtn.classList.toggle('liked', newLiked);
      countEl.textContent = newCount;
      iconEl.setAttribute('fill', newLiked ? 'currentColor' : 'none');

      try {
        const res = newLiked
          ? await api.posts.like(post.id)
          : await api.posts.unlike(post.id);
        countEl.textContent = res.likeCount;
      } catch {
        // Rollback
        likeBtn.dataset.liked = String(wasLiked);
        likeBtn.classList.toggle('liked', wasLiked);
        countEl.textContent = parseInt(countEl.textContent) + (wasLiked ? 1 : -1);
        iconEl.setAttribute('fill', wasLiked ? 'currentColor' : 'none');
        showToast('Failed to update like', 'error');
      }
    });
  } else if (likeBtn && !currentUser) {
    likeBtn.addEventListener('click', () => {
      window.location.href = '/login.html';
    });
  }

  // ── Comment toggle ───────────────────────────────────────────────────────
  const commentToggle = card.querySelector('.comment-toggle-btn');
  const commentsSection = card.querySelector(`#comments-${post.id}`);
  let commentsLoaded = false;

  if (commentToggle && commentsSection) {
    commentToggle.addEventListener('click', async () => {
      const isOpen = commentsSection.classList.toggle('open');
      commentToggle.classList.toggle('active', isOpen);

      if (isOpen && !commentsLoaded) {
        commentsLoaded = true;
        await loadComments(post.id, card, currentUser);
      }
    });
  }

  // ── Comment submit ───────────────────────────────────────────────────────
  const commentInput = card.querySelector('.comment-input');
  const commentSubmit = card.querySelector('.comment-submit-btn');

  if (commentInput && commentSubmit) {
    const submit = async () => {
      const text = commentInput.value.trim();
      if (!text) return;

      commentSubmit.disabled = true;
      try {
        const res = await api.comments.create(post.id, { content: text });
        commentInput.value = '';

        const listEl = card.querySelector(`#comments-list-${post.id}`);
        if (listEl) {
          const commentEl = renderComment(res.comment, currentUser);
          listEl.appendChild(commentEl);
        }

        const countEl = card.querySelector('.comment-count');
        if (countEl) countEl.textContent = res.commentCount;
      } catch (err) {
        showToast(err.message || 'Failed to post comment', 'error');
      } finally {
        commentSubmit.disabled = false;
      }
    };

    commentSubmit.addEventListener('click', submit);
    commentInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submit();
      }
    });
  }

  // ── Post menu (delete) ───────────────────────────────────────────────────
  const menuBtn = card.querySelector(`#menu-btn-${post.id}`);
  const menuDrop = card.querySelector(`#menu-${post.id}`);

  if (menuBtn && menuDrop) {
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      menuDrop.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (!menuDrop.contains(e.target) && e.target !== menuBtn) {
        menuDrop.classList.remove('open');
      }
    });
  }

  const deleteBtn = card.querySelector('[data-action="delete-post"]');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (!confirm('Delete this post? This cannot be undone.')) return;
      try {
        await api.posts.delete(post.id);
        card.style.transition = 'opacity 0.3s, transform 0.3s';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.97)';
        setTimeout(() => card.remove(), 300);
        showToast('Post deleted', 'success');
      } catch (err) {
        showToast(err.message || 'Failed to delete post', 'error');
      }
    });
  }
}

async function loadComments(postId, card, currentUser) {
  const listEl = card.querySelector(`#comments-list-${postId}`);
  if (!listEl) return;

  try {
    const { comments } = await api.comments.list(postId);
    listEl.innerHTML = '';

    if (!comments.length) {
      listEl.innerHTML = `<p style="color:var(--text-muted);font-size:0.85rem;text-align:center;padding:12px 0">No comments yet. Be the first!</p>`;
      return;
    }

    comments.forEach(c => listEl.appendChild(renderComment(c, currentUser)));
  } catch {
    listEl.innerHTML = `<p style="color:#DC2626;font-size:0.85rem;padding:8px 0">Failed to load comments.</p>`;
  }
}

// ─── Comment ──────────────────────────────────────────────────────────────────
export function renderComment(comment, currentUser) {
  const el = document.createElement('div');
  el.className = 'comment-item fade-in';
  el.dataset.commentId = comment.id;

  el.innerHTML = `
    ${avatarHtml(comment.author, 'avatar-sm')}
    <div class="comment-bubble">
      <a href="/profile.html?username=${encodeURIComponent(comment.author?.username || '')}" class="comment-author">${escapeHtml(comment.author?.name || 'Unknown')}</a>
      <div class="comment-text">${escapeHtml(comment.content)}</div>
      <div class="comment-meta">
        <span class="comment-time">${relativeTime(comment.createdAt)}</span>
        ${comment.isOwner ? `<button class="comment-delete" data-comment-id="${comment.id}">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
          Delete
        </button>` : ''}
      </div>
    </div>
  `;

  const deleteBtn = el.querySelector('.comment-delete');
  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      try {
        const res = await api.comments.delete(comment.id);
        el.style.transition = 'opacity 0.2s';
        el.style.opacity = '0';
        setTimeout(() => {
          const card = el.closest('.post-card');
          el.remove();
          if (card && res.commentCount !== undefined) {
            const countEl = card.querySelector('.comment-count');
            if (countEl) countEl.textContent = res.commentCount;
          }
        }, 200);
      } catch (err) {
        showToast(err.message || 'Failed to delete comment', 'error');
      }
    });
  }

  return el;
}

// ─── Skeleton loaders ─────────────────────────────────────────────────────────
export function renderSkeletonPosts(count = 3) {
  return Array.from({ length: count }, () => `
    <div class="card skeleton-post">
      <div class="skeleton-row">
        <div class="skeleton skeleton-avatar"></div>
        <div style="flex:1">
          <div class="skeleton skeleton-line w-40" style="margin-bottom:8px"></div>
          <div class="skeleton skeleton-line w-30"></div>
        </div>
      </div>
      <div class="skeleton skeleton-text w-80"></div>
      <div class="skeleton skeleton-text w-60"></div>
      <div class="skeleton skeleton-image"></div>
    </div>
  `).join('');
}

// ─── User list item ───────────────────────────────────────────────────────────
export function renderUserListItem(user, currentUser) {
  const el = document.createElement('div');
  el.className = 'user-list-item';

  const isOwn = currentUser && user.id === currentUser.id;

  el.innerHTML = `
    ${avatarHtml(user)}
    <div class="user-list-item-info">
      <a href="/profile.html?username=${encodeURIComponent(user.username)}" class="user-list-item-name">${escapeHtml(user.name)}</a>
      <div class="user-list-item-username">@${escapeHtml(user.username)}</div>
    </div>
    ${!isOwn && currentUser ? `
    <button class="btn btn-sm ${user.isFollowing ? 'btn-unfollow' : 'btn-follow'}" data-username="${escapeHtml(user.username)}" data-following="${user.isFollowing}">
      ${user.isFollowing ? 'Following' : 'Follow'}
    </button>` : ''}
  `;

  const followBtn = el.querySelector('button[data-username]');
  if (followBtn) {
    followBtn.addEventListener('click', async () => {
      const username = followBtn.dataset.username;
      const isFollowing = followBtn.dataset.following === 'true';

      // Optimistic
      const newFollowing = !isFollowing;
      followBtn.dataset.following = String(newFollowing);
      followBtn.textContent = newFollowing ? 'Following' : 'Follow';
      followBtn.className = `btn btn-sm ${newFollowing ? 'btn-unfollow' : 'btn-follow'}`;

      try {
        if (newFollowing) {
          await api.users.follow(username);
        } else {
          await api.users.unfollow(username);
        }
      } catch (err) {
        // Rollback
        followBtn.dataset.following = String(isFollowing);
        followBtn.textContent = isFollowing ? 'Following' : 'Follow';
        followBtn.className = `btn btn-sm ${isFollowing ? 'btn-unfollow' : 'btn-follow'}`;
        showToast(err.message || 'Action failed', 'error');
      }
    });
  }

  return el;
}
