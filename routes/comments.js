/**
 * routes/comments.js — Comment delete route
 */

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// DELETE /api/comments/:id
router.delete('/:id', requireAuth, (req, res) => {
  const comment = db.getCommentById(req.params.id);
  if (!comment) return res.status(404).json({ error: 'Comment not found.' });

  if (comment.userId !== req.session.userId) {
    return res.status(403).json({ error: 'You can only delete your own comments.' });
  }

  db.deleteComment(req.params.id);
  const commentCount = db.getCommentsByPostId(comment.postId).length;

  res.json({ message: 'Comment deleted.', commentCount });
});

module.exports = router;
