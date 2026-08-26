import crypto from 'node:crypto';
import { db } from '../db.js';

export function generateSeed() {
  return crypto.randomBytes(32).toString('hex');
}

export function getActiveServerSeed() {
  const row = db.prepare('SELECT * FROM server_seeds WHERE active = 1 ORDER BY id DESC LIMIT 1').get();
  if (row) return row;
  const seed = generateSeed();
  db.prepare('INSERT INTO server_seeds (seed, created_at) VALUES (?, ?)').run(seed, Date.now());
  return db.prepare('SELECT * FROM server_seeds WHERE active = 1 ORDER BY id DESC LIMIT 1').get();
}

export function rotateServerSeed() {
  const seed = generateSeed();
  db.prepare('UPDATE server_seeds SET active = 0 WHERE active = 1').run();
  db.prepare('INSERT INTO server_seeds (seed, created_at) VALUES (?, ?)').run(seed, Date.now());
  return seed;
}

export function getClientSeed(userId) {
  const row = db.prepare('SELECT client_seed, nonce FROM users WHERE id = ?').get(userId);
  return row;
}

export function hmacHash(serverSeed, clientSeed, nonce) {
  return crypto
    .createHmac('sha256', serverSeed)
    .update(`${clientSeed}:${nonce}`)
    .digest('hex');
}

export function floatFromHash(hash) {
  const bits = parseInt(hash.slice(0, 13), 16);
  return bits / 2 ** 52;
}

export function crashPointFromHash(hash) {
  const bits = parseInt(hash.slice(0, 13), 16);
  const p = bits / 2 ** 52;
  const effective = (1 - 0.01) / p; // house edge
  const floor = Math.max(1, Math.floor(effective * 100) / 100);
  return Number(floor.toFixed(2));
}

export function intFromHash(hash, max) {
  return (parseInt(hash.slice(0, 8), 16) % max) + 1;
}

export function getNextHash(userId) {
  const seedRow = getActiveServerSeed();
  const { client_seed, nonce } = getClientSeed(userId);
  const hash = hmacHash(seedRow.seed, client_seed, nonce);
  db.prepare('UPDATE users SET nonce = nonce + 1 WHERE id = ?').run(userId);
  return { hash, serverSeed: seedRow.seed, clientSeed: client_seed, nonce };
}

export function getNextClientSeed(userId) {
  const seedRow = getActiveServerSeed();
  const { client_seed, nonce } = getClientSeed(userId);
  db.prepare('UPDATE users SET nonce = nonce + 1 WHERE id = ?').run(userId);
  return {
    serverSeed: seedRow.seed,
    clientSeed: client_seed,
    nonce,
    hash: hmacHash(seedRow.seed, client_seed, nonce),
  };
}
