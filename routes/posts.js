/**
 * routes/posts.js — Post CRUD + like routes
 */

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// ─── Helper: enrich a post with author, counts, and like state ───────────────
function enrichPost(post, requesterId) {
  const author = db.getUserById(post.userId);
  const likes = db.getLikesByPostId(post.id);
  const comments = db.getCommentsByPostId(post.id);
  const liked = requesterId ? db.hasLiked(post.id, requesterId) : false;
  const isOwner = requesterId === post.userId;

  return {
    ...post,
    author: author
      ? { id: author.id, name: author.name, username: author.username, avatarUrl: author.avatarUrl }
      : null,
    likeCount: likes.length,
    commentCount: comments.length,
    liked,
    isOwner
  };
}

// GET /api/posts/feed — posts from followed users + self (reverse chron.)
router.get('/feed', requireAuth, (req, res) => {
  const followingIds = db.getFollowingIds(req.session.userId);
  const relevantIds = [...followingIds, req.session.userId];

  const posts = db.getPosts()
    .filter(p => relevantIds.includes(p.userId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(p => enrichPost(p, req.session.userId));

  res.json({ posts });
});

// GET /api/posts/explore — all posts reverse chron.
router.get('/explore', (req, res) => {
  const requesterId = req.session && req.session.userId ? req.session.userId : null;
  const posts = db.getPosts()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(p => enrichPost(p, requesterId));

  res.json({ posts });
});

// GET /api/posts/:id
router.get('/:id', (req, res) => {
  const post = db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const requesterId = req.session && req.session.userId ? req.session.userId : null;
  res.json({ post: enrichPost(post, requesterId) });
});

// POST /api/posts — create post
router.post('/', requireAuth, (req, res) => {
  const { content, imageUrl } = req.body;

  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: 'Post content cannot be empty.' });
  }

  if (content.trim().length > 500) {
    return res.status(400).json({ error: 'Post content cannot exceed 500 characters.' });
  }

  const post = db.createPost({
    userId: req.session.userId,
    content: content.trim(),
    imageUrl: imageUrl ? imageUrl.trim() : ''
  });

  res.status(201).json({ post: enrichPost(post, req.session.userId) });
});

// DELETE /api/posts/:id
router.delete('/:id', requireAuth, (req, res) => {
  const post = db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  if (post.userId !== req.session.userId) {
    return res.status(403).json({ error: 'You can only delete your own posts.' });
  }

  db.deletePost(req.params.id);
  res.json({ message: 'Post deleted.' });
});

// POST /api/posts/:id/like
router.post('/:id/like', requireAuth, (req, res) => {
  const post = db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  db.addLike(req.params.id, req.session.userId);
  const likeCount = db.getLikesByPostId(req.params.id).length;
  res.json({ liked: true, likeCount });
});

// DELETE /api/posts/:id/like
router.delete('/:id/like', requireAuth, (req, res) => {
  const post = db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  db.removeLike(req.params.id, req.session.userId);
  const likeCount = db.getLikesByPostId(req.params.id).length;
  res.json({ liked: false, likeCount });
});

// GET /api/posts/:id/comments
router.get('/:id/comments', (req, res) => {
  const post = db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const requesterId = req.session && req.session.userId ? req.session.userId : null;
  const comments = db.getCommentsByPostId(req.params.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(c => {
      const author = db.getUserById(c.userId);
      return {
        ...c,
        author: author
          ? { id: author.id, name: author.name, username: author.username, avatarUrl: author.avatarUrl }
          : null,
        isOwner: requesterId === c.userId
      };
    });

  res.json({ comments });
});

// POST /api/posts/:id/comments
router.post('/:id/comments', requireAuth, (req, res) => {
  const post = db.getPostById(req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const { content } = req.body;
  if (!content || content.trim().length === 0) {
    return res.status(400).json({ error: 'Comment cannot be empty.' });
  }

  const comment = db.createComment({
    postId: req.params.id,
    userId: req.session.userId,
    content: content.trim()
  });

  const author = db.getUserById(req.session.userId);
  const commentCount = db.getCommentsByPostId(req.params.id).length;

  res.status(201).json({
    comment: {
      ...comment,
      author: author
        ? { id: author.id, name: author.name, username: author.username, avatarUrl: author.avatarUrl }
        : null,
      isOwner: true
    },
    commentCount
  });
});

module.exports = router;
