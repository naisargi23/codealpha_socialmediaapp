/**
 * server.js — Lumina Social main entry point
 */

const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('./db');

// ─── Route imports ────────────────────────────────────────────────────────────
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const postRoutes = require('./routes/posts');
const commentRoutes = require('./routes/comments');
const followRoutes = require('./routes/follow');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  name: 'lumina.sid',
  secret: process.env.SESSION_SECRET || 'lumina-super-secret-key-change-in-prod',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: false, // set true in production with HTTPS
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  }
}));

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/users/:username/follow', followRoutes);

// ─── SPA Fallback — serve index.html for all non-API routes ──────────────────
app.get('*', (req, res) => {
  // Don't intercept API routes
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API endpoint not found.' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Seed database ────────────────────────────────────────────────────────────
async function seedDatabase() {
  if (!db.isEmpty()) return;

  console.log('🌱 Seeding database with sample data...');

  const avatars = [
    'https://api.dicebear.com/7.x/avataaars/svg?seed=alice',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=bob',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=carol',
    'https://api.dicebear.com/7.x/avataaars/svg?seed=dave'
  ];

  const usersData = [
    {
      id: uuidv4(),
      name: 'Alice Chen',
      username: 'alicechen',
      email: 'alice@lumina.social',
      passwordHash: await bcrypt.hash('password123', 10),
      bio: '✨ Photographer & coffee enthusiast. Capturing moments, one frame at a time.',
      avatarUrl: avatars[0],
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      name: 'Bob Rivera',
      username: 'bobrivera',
      email: 'bob@lumina.social',
      passwordHash: await bcrypt.hash('password123', 10),
      bio: '🌍 Traveler. Full-stack dev. Making things on the internet.',
      avatarUrl: avatars[1],
      createdAt: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      name: 'Carol Kim',
      username: 'carolkim',
      email: 'carol@lumina.social',
      passwordHash: await bcrypt.hash('password123', 10),
      bio: '🎨 Designer & illustrator. Turning ideas into visual stories.',
      avatarUrl: avatars[2],
      createdAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      name: 'Dave Park',
      username: 'davepark',
      email: 'dave@lumina.social',
      passwordHash: await bcrypt.hash('password123', 10),
      bio: '🎸 Musician & tech lover. Building the future one commit at a time.',
      avatarUrl: avatars[3],
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];

  const postsData = [
    {
      id: uuidv4(),
      userId: usersData[0].id,
      content: 'Golden hour hits different when you\'re up in the mountains. 🏔️ Sometimes you just have to unplug and breathe.',
      imageUrl: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&q=80',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      userId: usersData[1].id,
      content: 'Just shipped a new feature at work. Refactored the entire auth flow using JWT — cleaner, faster, and finally no more session headaches. Dev life 🚀',
      imageUrl: '',
      createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      userId: usersData[2].id,
      content: 'New illustration series dropping next week! Here\'s a sneak peek of the color palette I\'ve been obsessing over. Warm terracotta + deep indigo = 🔥',
      imageUrl: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&q=80',
      createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      userId: usersData[3].id,
      content: 'Morning coffee + coding session. Working on a side project that I\'m genuinely excited about for the first time in a while ☕',
      imageUrl: 'https://images.unsplash.com/photo-1498804103079-a6351b050096?w=800&q=80',
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      userId: usersData[0].id,
      content: 'Reminder: your creative output doesn\'t define your worth. Rest is productive. Take the walk. Make the tea. Come back fresh. 💛',
      imageUrl: '',
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: uuidv4(),
      userId: usersData[1].id,
      content: 'Hot take: the best software is the software nobody notices. Good UX means no friction. No friction means no friction. Users shouldn\'t have to think.',
      imageUrl: '',
      createdAt: new Date(Date.now() - 36 * 60 * 60 * 1000).toISOString()
    }
  ];

  // Follow relationships: alice follows bob and carol, bob follows alice and dave, carol follows alice
  const followsData = [
    { id: uuidv4(), followerId: usersData[0].id, followingId: usersData[1].id, createdAt: new Date().toISOString() },
    { id: uuidv4(), followerId: usersData[0].id, followingId: usersData[2].id, createdAt: new Date().toISOString() },
    { id: uuidv4(), followerId: usersData[1].id, followingId: usersData[0].id, createdAt: new Date().toISOString() },
    { id: uuidv4(), followerId: usersData[1].id, followingId: usersData[3].id, createdAt: new Date().toISOString() },
    { id: uuidv4(), followerId: usersData[2].id, followingId: usersData[0].id, createdAt: new Date().toISOString() },
    { id: uuidv4(), followerId: usersData[3].id, followingId: usersData[1].id, createdAt: new Date().toISOString() },
    { id: uuidv4(), followerId: usersData[3].id, followingId: usersData[2].id, createdAt: new Date().toISOString() },
  ];

  db.seedDatabase(usersData, postsData, followsData);
  console.log(`✅ Seeded ${usersData.length} users and ${postsData.length} posts.`);
  console.log('🔑 Demo credentials: alice@lumina.social / password123');
}

// ─── Start ────────────────────────────────────────────────────────────────────
seedDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`\n🌟 Lumina Social is running at http://localhost:${PORT}`);
    console.log(`   Demo login: alice@lumina.social / password123\n`);
  });
}).catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
