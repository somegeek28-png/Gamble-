import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { signToken, requireAuth, publicUser } from '../middleware/auth.js';
import { generateSeed, getActiveServerSeed } from '../games/provablyfair.js';

const router = Router();

router.post('/register', (req, res) => {
  const { username, email, password } = req.body || {};
  if (!username || !email || !password) {
    return res.status(400).json({ error: 'Username, email and password are required' });
  }
  if (username.length < 3 || username.length > 24) {
    return res.status(400).json({ error: 'Username must be 3-24 characters' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
  if (existing) {
    return res.status(409).json({ error: 'Username or email already taken' });
  }
  const passwordHash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (username, email, password_hash, client_seed, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(username, email, passwordHash, generateSeed(), Date.now());
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
  const seed = getActiveServerSeed();
  res.status(201).json({ token: signToken(user), user: publicUser(user), serverSeed: seed.seed });
});

router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  const seed = getActiveServerSeed();
  res.json({ token: signToken(user), user: publicUser(user), serverSeed: seed.seed });
});

router.get('/me', requireAuth, (req, res) => {
  const seed = getActiveServerSeed();
  res.json({ user: publicUser(req.user), serverSeed: seed.seed });
});

router.post('/reset-balance', requireAuth, (req, res) => {
  db.prepare('UPDATE users SET balance = 100000, nonce = 1 WHERE id = ?').run(req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

router.post('/change-client-seed', requireAuth, (req, res) => {
  const { clientSeed } = req.body || {};
  if (!clientSeed || clientSeed.length < 1 || clientSeed.length > 64) {
    return res.status(400).json({ error: 'Client seed must be 1-64 characters' });
  }
  db.prepare('UPDATE users SET client_seed = ?, nonce = 1 WHERE id = ?').run(clientSeed, req.user.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(user) });
});

router.get('/history', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM bets WHERE user_id = ? ORDER BY created_at DESC LIMIT 100')
    .all(req.user.id);
  res.json({ bets: rows });
});

export default router;
