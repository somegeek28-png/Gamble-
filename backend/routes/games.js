import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth, adjustBalance, recordBet, publicUser } from '../middleware/auth.js';
import {
  rollDice,
  rollPlinko,
  plinkoPayouts,
  generateMines,
  minesPayoutFor,
  spinRoulette,
  dealBlackjack,
  spinSlots,
  slotsPayouts,
} from '../games/games.js';
import { getNextClientSeed, crashPointFromHash } from '../games/provablyfair.js';

const router = Router();

function validateBet(amount) {
  return Number.isFinite(amount) && amount > 0 && amount <= 1000000;
}

router.post('/crash/join', requireAuth, (req, res) => {
  const { amount } = req.body || {};
  if (!validateBet(amount)) return res.status(400).json({ error: 'Invalid bet' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { serverSeed, clientSeed, nonce, hash } = getNextClientSeed(req.user.id);
  const crashPoint = crashPointFromHash(hash);
  adjustBalance(req.user.id, -amount);
  const sessionId = `crash-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare('INSERT INTO game_sessions (session_id, user_id, game, state, created_at) VALUES (?, ?, ?, ?, ?)').run(
    sessionId,
    user.id,
    'crash',
    JSON.stringify({ amount, crashPoint, nonce, clientSeed, serverSeed, status: 'running' }),
    Date.now()
  );
  res.json({ sessionId, amount, crashPoint, nonce, hash });
});

router.post('/crash/cashout', requireAuth, (req, res) => {
  const { sessionId, multiplier } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'crash') return res.status(400).json({ error: 'Invalid session' });
  const state = JSON.parse(session.state);
  if (state.status !== 'running') return res.status(400).json({ error: 'Already settled' });
  if (typeof multiplier !== 'number' || multiplier < 1 || multiplier >= state.crashPoint) {
    return res.status(400).json({ error: 'Cannot cash out at this multiplier' });
  }

  const payout = Math.floor(state.amount * multiplier);
  state.status = 'cashed_out';
  state.cashedAt = multiplier;
  db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
  adjustBalance(req.user.id, payout);
  recordBet(req.user.id, 'crash', state.amount, multiplier, payout, JSON.stringify({ ...state, cashout: true }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), payout, multiplier, crashPoint: state.crashPoint });
});

router.post('/crash/end', requireAuth, (req, res) => {
  const { sessionId } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'crash') return res.status(400).json({ error: 'Invalid session' });
  const state = JSON.parse(session.state);
  if (state.status === 'running') {
    state.status = 'lost';
    state.crashedAt = state.crashPoint;
    db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
    recordBet(req.user.id, 'crash', state.amount, 0, 0, JSON.stringify({ ...state, crashed: true }));
  }
  res.json({ sessionId, state });
});

router.post('/dice', requireAuth, (req, res) => {
  const { amount, over, target } = req.body || {};
  if (!validateBet(amount) || !Number.isInteger(target) || target < 1 || target > 98) {
    return res.status(400).json({ error: 'Invalid bet' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { roll, multiplier, won } = rollDice(req.user.id, over, target);
  const payout = won ? Math.floor(amount * multiplier) : 0;
  adjustBalance(req.user.id, -amount + payout);
  recordBet(req.user.id, 'dice', amount, won ? multiplier : 0, payout, JSON.stringify({ roll, over, target, won }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), roll, multiplier, won, payout, over, target });
});

router.post('/plinko', requireAuth, (req, res) => {
  const { amount, rows } = req.body || {};
  if (!validateBet(amount) || ![8, 10, 12, 16].includes(rows)) {
    return res.status(400).json({ error: 'Invalid bet' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { position, bits } = rollPlinko(req.user.id, rows);
  const multipliers = plinkoPayouts[rows];
  const multiplier = multipliers[Math.round(position)];
  const payout = Math.floor(amount * multiplier);
  adjustBalance(req.user.id, -amount + payout);
  recordBet(req.user.id, 'plinko', amount, multiplier, payout, JSON.stringify({ rows, position, won: payout > amount }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), position, multiplier, payout, rows, bits });
});

router.post('/mines/create', requireAuth, (req, res) => {
  const { amount, mines } = req.body || {};
  if (!validateBet(amount) || ![1, 3, 5, 7, 10, 24].includes(mines)) {
    return res.status(400).json({ error: 'Invalid bet' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { mines: minePositions, hash } = generateMines(req.user.id, mines);
  adjustBalance(req.user.id, -amount);
  const sessionId = `mines-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare(
    'INSERT INTO game_sessions (session_id, user_id, game, state, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(sessionId, user.id, 'mines', JSON.stringify({ amount, mines, minePositions, hash, revealed: [], status: 'playing' }), Date.now());
  res.json({ sessionId, amount, mines, hash });
});

router.post('/mines/reveal', requireAuth, (req, res) => {
  const { sessionId, cell } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'mines') return res.status(400).json({ error: 'Invalid session' });

  const state = JSON.parse(session.state);
  if (state.status !== 'playing') return res.status(400).json({ error: 'Game over' });
  if (!Number.isInteger(cell) || cell < 0 || cell > 24 || state.revealed.includes(cell)) {
    return res.status(400).json({ error: 'Invalid cell' });
  }

  if (state.minePositions.includes(cell)) {
    state.status = 'lost';
    state.revealed.push(cell);
    db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
    recordBet(req.user.id, 'mines', state.amount, 0, 0, JSON.stringify({ ...state, mineHit: cell }));
    return res.json({ sessionId, state, mineHit: cell, minePositions: state.minePositions });
  }

  state.revealed.push(cell);
  const gems = state.revealed.length;
  const multiplier = minesPayoutFor(state.mines, gems);
  const payout = Math.floor(state.amount * multiplier);
  db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
  res.json({ sessionId, state, gems, multiplier, payout });
});

router.post('/mines/cashout', requireAuth, (req, res) => {
  const { sessionId } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'mines') return res.status(400).json({ error: 'Invalid session' });

  const state = JSON.parse(session.state);
  if (state.status !== 'playing') return res.status(400).json({ error: 'Game over' });
  if (state.revealed.length === 0) return res.status(400).json({ error: 'Reveal at least one tile' });

  const gems = state.revealed.length;
  const multiplier = minesPayoutFor(state.mines, gems);
  const payout = Math.floor(state.amount * multiplier);
  state.status = 'cashed_out';
  db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
  adjustBalance(req.user.id, payout);
  recordBet(req.user.id, 'mines', state.amount, multiplier, payout, JSON.stringify({ ...state, cashout: true }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), sessionId, state, payout, multiplier });
});

router.post('/roulette', requireAuth, (req, res) => {
  const { amount, betType, betValue } = req.body || {};
  if (!validateBet(amount)) return res.status(400).json({ error: 'Invalid bet' });

  const validTypes = ['single', 'red', 'black', 'even', 'odd', 'low', 'high', 'dozen'];
  if (!validTypes.includes(betType)) return res.status(400).json({ error: 'Invalid bet type' });
  if (betType === 'single' && (!Number.isInteger(betValue) || betValue < 0 || betValue > 36)) {
    return res.status(400).json({ error: 'Invalid number' });
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { result } = spinRoulette(req.user.id);
  const redNumbers = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
  const isRed = redNumbers.has(result);
  const isBlack = result !== 0 && !isRed;

  let won = false;
  let multiplier = 0;
  switch (betType) {
    case 'single': won = result === betValue; multiplier = won ? 36 : 0; break;
    case 'red': won = isRed; multiplier = won ? 2 : 0; break;
    case 'black': won = isBlack; multiplier = won ? 2 : 0; break;
    case 'even': won = result !== 0 && result % 2 === 0; multiplier = won ? 2 : 0; break;
    case 'odd': won = result !== 0 && result % 2 === 1; multiplier = won ? 2 : 0; break;
    case 'low': won = result >= 1 && result <= 18; multiplier = won ? 2 : 0; break;
    case 'high': won = result >= 19 && result <= 36; multiplier = won ? 2 : 0; break;
    case 'dozen':
      won = (betValue === 1 && result >= 1 && result <= 12) ||
            (betValue === 2 && result >= 13 && result <= 24) ||
            (betValue === 3 && result >= 25 && result <= 36);
      multiplier = won ? 3 : 0;
      break;
  }

  const payout = won ? Math.floor(amount * multiplier) : 0;
  adjustBalance(req.user.id, -amount + payout);
  recordBet(req.user.id, 'roulette', amount, won ? multiplier : 0, payout, JSON.stringify({ result, betType, betValue, won }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), result, won, multiplier, payout });
});

function cardValue(card) {
  const v = card % 13 + 1;
  return v > 10 ? 10 : v;
}

router.post('/blackjack/hit', requireAuth, (req, res) => {
  const { sessionId } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'blackjack') return res.status(400).json({ error: 'Invalid session' });

  const state = JSON.parse(session.state);
  if (state.status !== 'playing') return res.status(400).json({ error: 'Game over' });

  const { hash } = getNextClientSeed(req.user.id);
  const card = (parseInt(hash.slice(0, 8), 16) % 52);
  state.player.push(card % 13 + 1);
  const score = state.player.reduce((s, c) => s + cardValue(c), 0);

  if (score > 21) {
    state.status = 'lost';
    db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
    recordBet(req.user.id, 'blackjack', state.amount, 0, 0, JSON.stringify({ ...state, playerScore: score }));
    return res.json({ sessionId, state, playerScore: score, status: 'lost' });
  }

  db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
  res.json({ sessionId, state, playerScore: score });
});

router.post('/blackjack/stand', requireAuth, (req, res) => {
  const { sessionId } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'blackjack') return res.status(400).json({ error: 'Invalid session' });

  const state = JSON.parse(session.state);
  if (state.status !== 'playing') return res.status(400).json({ error: 'Game over' });

  let dealerScore = state.dealer.reduce((s, c) => s + cardValue(c), 0);
  while (dealerScore < 17) {
    const { hash } = getNextClientSeed(req.user.id);
    const card = (parseInt(hash.slice(0, 8), 16) % 52) % 13 + 1;
    state.dealer.push(card);
    dealerScore += cardValue(card);
  }

  const playerScore = state.player.reduce((s, c) => s + cardValue(c), 0);
  let won = false;
  let status = 'lost';
  if (dealerScore > 21) { won = true; status = 'won'; }
  else if (playerScore > dealerScore) { won = true; status = 'won'; }
  else if (playerScore === dealerScore) { status = 'push'; }

  const multiplier = won ? 2 : 0;
  const payout = won ? state.amount * 2 : 0;
  state.status = status;
  db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
  adjustBalance(req.user.id, payout);
  recordBet(req.user.id, 'blackjack', state.amount, won ? 2 : 0, payout, JSON.stringify({ ...state, playerScore, dealerScore }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), state, playerScore, dealerScore, won, status, payout });
});

router.post('/blackjack/double', requireAuth, (req, res) => {
  const { sessionId } = req.body || {};
  const session = db.prepare('SELECT * FROM game_sessions WHERE session_id = ? AND user_id = ?').get(sessionId, req.user.id);
  if (!session || session.game !== 'blackjack') return res.status(400).json({ error: 'Invalid session' });
  const state = JSON.parse(session.state);
  if (state.status !== 'playing') return res.status(400).json({ error: 'Game over' });
  if (state.player.length !== 2) return res.status(400).json({ error: 'Can only double on first two cards' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < state.amount) return res.status(400).json({ error: 'Insufficient balance' });
  adjustBalance(req.user.id, -state.amount);
  state.amount = state.amount * 2;

  const { hash } = getNextClientSeed(req.user.id);
  const card = (parseInt(hash.slice(0, 8), 16) % 52) % 13 + 1;
  state.player.push(card);
  const playerScore = state.player.reduce((s, c) => s + cardValue(c), 0);

  let dealerScore = state.dealer.reduce((s, c) => s + cardValue(c), 0);
  while (dealerScore < 17) {
    const h2 = getNextClientSeed(req.user.id).hash;
    const c2 = (parseInt(h2.slice(0, 8), 16) % 52) % 13 + 1;
    state.dealer.push(c2);
    dealerScore += cardValue(c2);
  }

  let won = false;
  let status = 'lost';
  if (playerScore > 21) { status = 'lost'; }
  else if (dealerScore > 21) { won = true; status = 'won'; }
  else if (playerScore > dealerScore) { won = true; status = 'won'; }
  else if (playerScore === dealerScore) { status = 'push'; }

  const payout = won ? state.amount * 2 : 0;
  state.status = status;
  db.prepare('UPDATE game_sessions SET state = ? WHERE session_id = ?').run(JSON.stringify(state), sessionId);
  adjustBalance(req.user.id, payout);
  recordBet(req.user.id, 'blackjack', state.amount, won ? 2 : 0, payout, JSON.stringify({ ...state, playerScore, dealerScore }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), state, playerScore, dealerScore, won, status, payout });
});

router.post('/blackjack/create', requireAuth, (req, res) => {
  const { amount } = req.body || {};
  if (!validateBet(amount)) return res.status(400).json({ error: 'Invalid bet' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { player, dealer, hash } = dealBlackjack(req.user.id);
  adjustBalance(req.user.id, -amount);
  const sessionId = `bj-${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  db.prepare('INSERT INTO game_sessions (session_id, user_id, game, state, created_at) VALUES (?, ?, ?, ?, ?)').run(
    sessionId,
    user.id,
    'blackjack',
    JSON.stringify({ amount, player, dealer, status: 'playing', hash }),
    Date.now()
  );
  res.json({ sessionId, state: { amount, player, dealer, status: 'playing', hash } });
});

router.post('/slots', requireAuth, (req, res) => {
  const { amount } = req.body || {};
  if (!validateBet(amount)) return res.status(400).json({ error: 'Invalid bet' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const { symbols } = spinSlots(req.user.id, slotsPayouts.length);
  let multiplier = 0;
  if (symbols[0] === symbols[1] && symbols[1] === symbols[2]) {
    multiplier = slotsPayouts[symbols[0]].three;
  } else if (symbols[0] === symbols[1]) {
    multiplier = slotsPayouts[symbols[0]].two;
  } else if (symbols[0] === symbols[2]) {
    multiplier = slotsPayouts[symbols[0]].two;
  } else if (symbols[1] === symbols[2]) {
    multiplier = slotsPayouts[symbols[1]].two;
  }

  const payout = multiplier ? Math.floor(amount * multiplier) : 0;
  adjustBalance(req.user.id, -amount + payout);
  recordBet(req.user.id, 'slots', amount, multiplier, payout, JSON.stringify({ symbols, won: payout > amount }));
  const finalUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ user: publicUser(finalUser), symbols, multiplier, payout });
});

export default router;
