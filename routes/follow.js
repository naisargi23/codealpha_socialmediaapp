/**
 * routes/follow.js — Follow / Unfollow routes
 */

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router({ mergeParams: true });

// POST /api/users/:username/follow
router.post('/', requireAuth, (req, res) => {
  const target = db.getUserByUsername(req.params.username);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  if (target.id === req.session.userId) {
    return res.status(400).json({ error: 'You cannot follow yourself.' });
  }

  const added = db.addFollow(req.session.userId, target.id);
  const followerCount = db.getFollowers(target.id).length;

  res.json({ following: true, followerCount, alreadyFollowing: !added });
});

// DELETE /api/users/:username/follow
router.delete('/', requireAuth, (req, res) => {
  const target = db.getUserByUsername(req.params.username);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  db.removeFollow(req.session.userId, target.id);
  const followerCount = db.getFollowers(target.id).length;

  res.json({ following: false, followerCount });
});

module.exports = router;
