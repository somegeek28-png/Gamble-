import jwt from 'jsonwebtoken';
import { db } from '../db.js';

export const JWT_SECRET = process.env.JWT_SECRET || 'stellar-casino-demo-secret-change-me';

export function signToken(user) {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Not authenticated' });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.id);
    if (!user) return res.status(401).json({ error: 'User not found' });
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    balance: user.balance,
    total_wagered: user.total_wagered,
    total_profit: user.total_profit,
    client_seed: user.client_seed,
    nonce: user.nonce,
    avatar: user.avatar,
    created_at: user.created_at,
  };
}

export function adjustBalance(userId, delta) {
  return db
    .prepare('UPDATE users SET balance = balance + ? WHERE id = ?')
    .run(delta, userId);
}

export function recordBet(userId, game, amount, multiplier, payout, outcome) {
  db.prepare(
    'INSERT INTO bets (user_id, game, amount, multiplier, payout, outcome, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(userId, game, amount, multiplier, payout, outcome, Date.now());
  db.prepare('UPDATE users SET total_wagered = total_wagered + ?, total_profit = total_profit + ? WHERE id = ?').run(
    amount,
    payout - amount,
    userId
  );
}
