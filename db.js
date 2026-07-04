/**
 * db.js — Abstracted data layer using a flat JSON file.
 * To swap to SQLite/Postgres, re-implement the exported functions
 * with the same signatures — route logic stays untouched.
 */

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// ─── Internal helpers ────────────────────────────────────────────────────────

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readDB() {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    const initial = { users: [], posts: [], comments: [], likes: [], follows: [] };
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
    return initial;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return { users: [], posts: [], comments: [], likes: [], follows: [] };
  }
}

function writeDB(data) {
  ensureDataDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

// ─── Check if DB is empty (for seeding) ─────────────────────────────────────

function isEmpty() {
  const db = readDB();
  return db.users.length === 0;
}

// ─── Users ───────────────────────────────────────────────────────────────────

function getUsers() {
  return readDB().users;
}

function getUserById(id) {
  return readDB().users.find(u => u.id === id) || null;
}

function getUserByUsername(username) {
  return readDB().users.find(u => u.username.toLowerCase() === username.toLowerCase()) || null;
}

function getUserByEmail(email) {
  return readDB().users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

function searchUsers(query) {
  const q = query.toLowerCase();
  return readDB().users.filter(u =>
    u.username.toLowerCase().includes(q) || u.name.toLowerCase().includes(q)
  );
}

function createUser({ name, username, email, passwordHash, bio, avatarUrl }) {
  const db = readDB();
  const user = {
    id: uuidv4(),
    name,
    username,
    email,
    passwordHash,
    bio: bio || '',
    avatarUrl: avatarUrl || '',
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  writeDB(db);
  return user;
}

function updateUser(id, { name, bio, avatarUrl }) {
  const db = readDB();
  const idx = db.users.findIndex(u => u.id === id);
  if (idx === -1) return null;
  if (name !== undefined) db.users[idx].name = name;
  if (bio !== undefined) db.users[idx].bio = bio;
  if (avatarUrl !== undefined) db.users[idx].avatarUrl = avatarUrl;
  writeDB(db);
  return db.users[idx];
}

// ─── Posts ───────────────────────────────────────────────────────────────────

function getPosts() {
  return readDB().posts;
}

function getPostById(id) {
  return readDB().posts.find(p => p.id === id) || null;
}

function getPostsByUserId(userId) {
  return readDB().posts.filter(p => p.userId === userId);
}

function createPost({ userId, content, imageUrl }) {
  const db = readDB();
  const post = {
    id: uuidv4(),
    userId,
    content,
    imageUrl: imageUrl || '',
    createdAt: new Date().toISOString()
  };
  db.posts.push(post);
  writeDB(db);
  return post;
}

function deletePost(id) {
  const db = readDB();
  const idx = db.posts.findIndex(p => p.id === id);
  if (idx === -1) return false;
  db.posts.splice(idx, 1);
  // Cascade delete comments and likes for this post
  db.comments = db.comments.filter(c => c.postId !== id);
  db.likes = db.likes.filter(l => l.postId !== id);
  writeDB(db);
  return true;
}

// ─── Comments ────────────────────────────────────────────────────────────────

function getCommentsByPostId(postId) {
  return readDB().comments.filter(c => c.postId === postId);
}

function createComment({ postId, userId, content }) {
  const db = readDB();
  const comment = {
    id: uuidv4(),
    postId,
    userId,
    content,
    createdAt: new Date().toISOString()
  };
  db.comments.push(comment);
  writeDB(db);
  return comment;
}

function deleteComment(id) {
  const db = readDB();
  const idx = db.comments.findIndex(c => c.id === id);
  if (idx === -1) return false;
  db.comments.splice(idx, 1);
  writeDB(db);
  return true;
}

function getCommentById(id) {
  return readDB().comments.find(c => c.id === id) || null;
}

// ─── Likes ───────────────────────────────────────────────────────────────────

function getLikesByPostId(postId) {
  return readDB().likes.filter(l => l.postId === postId);
}

function hasLiked(postId, userId) {
  return readDB().likes.some(l => l.postId === postId && l.userId === userId);
}

function addLike(postId, userId) {
  if (hasLiked(postId, userId)) return false;
  const db = readDB();
  db.likes.push({ id: uuidv4(), postId, userId, createdAt: new Date().toISOString() });
  writeDB(db);
  return true;
}

function removeLike(postId, userId) {
  const db = readDB();
  const idx = db.likes.findIndex(l => l.postId === postId && l.userId === userId);
  if (idx === -1) return false;
  db.likes.splice(idx, 1);
  writeDB(db);
  return true;
}

// ─── Follows ─────────────────────────────────────────────────────────────────

function getFollowers(userId) {
  const db = readDB();
  const followerIds = db.follows.filter(f => f.followingId === userId).map(f => f.followerId);
  return db.users.filter(u => followerIds.includes(u.id));
}

function getFollowing(userId) {
  const db = readDB();
  const followingIds = db.follows.filter(f => f.followerId === userId).map(f => f.followingId);
  return db.users.filter(u => followingIds.includes(u.id));
}

function isFollowing(followerId, followingId) {
  return readDB().follows.some(f => f.followerId === followerId && f.followingId === followingId);
}

function addFollow(followerId, followingId) {
  if (isFollowing(followerId, followingId)) return false;
  const db = readDB();
  db.follows.push({ id: uuidv4(), followerId, followingId, createdAt: new Date().toISOString() });
  writeDB(db);
  return true;
}

function removeFollow(followerId, followingId) {
  const db = readDB();
  const idx = db.follows.findIndex(f => f.followerId === followerId && f.followingId === followingId);
  if (idx === -1) return false;
  db.follows.splice(idx, 1);
  writeDB(db);
  return true;
}

function getFollowingIds(userId) {
  return readDB().follows.filter(f => f.followerId === userId).map(f => f.followingId);
}

// ─── Seed data helper ────────────────────────────────────────────────────────

function seedDatabase(users, posts, follows) {
  const db = readDB();
  db.users.push(...users);
  db.posts.push(...posts);
  db.follows.push(...follows);
  writeDB(db);
}

module.exports = {
  isEmpty,
  // users
  getUsers, getUserById, getUserByUsername, getUserByEmail, searchUsers,
  createUser, updateUser,
  // posts
  getPosts, getPostById, getPostsByUserId, createPost, deletePost,
  // comments
  getCommentsByPostId, createComment, deleteComment, getCommentById,
  // likes
  getLikesByPostId, hasLiked, addLike, removeLike,
  // follows
  getFollowers, getFollowing, isFollowing, addFollow, removeFollow, getFollowingIds,
  // seed
  seedDatabase
};
