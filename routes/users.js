/**
 * routes/users.js — User profile and search routes
 */

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

function safeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

function enrichUser(user, requesterId) {
  if (!user) return null;
  const followers = db.getFollowers(user.id);
  const following = db.getFollowing(user.id);
  const posts = db.getPostsByUserId(user.id);
  const isFollowing = requesterId ? db.isFollowing(requesterId, user.id) : false;
  const isOwnProfile = requesterId === user.id;

  return {
    ...safeUser(user),
    followerCount: followers.length,
    followingCount: following.length,
    postCount: posts.length,
    isFollowing,
    isOwnProfile
  };
}

// GET /api/users/search?q=...
router.get('/search', requireAuth, (req, res) => {
  const { q } = req.query;
  if (!q || q.trim().length === 0) {
    return res.json({ users: [] });
  }
  const results = db.searchUsers(q.trim()).map(u => enrichUser(u, req.session.userId));
  res.json({ users: results });
});

// GET /api/users/me — must be before :username to avoid conflict
router.get('/me', requireAuth, (req, res) => {
  const user = db.getUserById(req.session.userId);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: enrichUser(user, req.session.userId) });
});

// PUT /api/users/me
router.put('/me', requireAuth, (req, res) => {
  const { name, bio, avatarUrl } = req.body;

  if (name !== undefined && name.trim().length === 0) {
    return res.status(400).json({ error: 'Name cannot be empty.' });
  }

  const updated = db.updateUser(req.session.userId, {
    name: name ? name.trim() : undefined,
    bio: bio !== undefined ? bio.trim() : undefined,
    avatarUrl: avatarUrl !== undefined ? avatarUrl.trim() : undefined
  });

  if (!updated) return res.status(404).json({ error: 'User not found.' });
  res.json({ user: enrichUser(updated, req.session.userId) });
});

// GET /api/users/:username
router.get('/:username', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const requesterId = req.session && req.session.userId ? req.session.userId : null;
  res.json({ user: enrichUser(user, requesterId) });
});

// GET /api/users/:username/followers
router.get('/:username/followers', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const requesterId = req.session && req.session.userId ? req.session.userId : null;
  const followers = db.getFollowers(user.id).map(u => enrichUser(u, requesterId));
  res.json({ followers });
});

// GET /api/users/:username/following
router.get('/:username/following', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const requesterId = req.session && req.session.userId ? req.session.userId : null;
  const following = db.getFollowing(user.id).map(u => enrichUser(u, requesterId));
  res.json({ following });
});

module.exports = router;
