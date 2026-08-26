import { getNextHash, crashPointFromHash, floatFromHash, intFromHash } from './provablyfair.js';

export function rollDice(userId, over, target) {
  const { hash } = getNextHash(userId);
  const roll = floatFromHash(hash) * 10000;
  const won = over ? roll > target : roll < target;

  let multiplier;
  if (over) {
    multiplier = (10000 / (10000 - target)) * 0.99;
  } else {
    multiplier = (10000 / target) * 0.99;
  }
  multiplier = Math.floor(multiplier * 100) / 100;

  return { roll: Math.floor(roll), multiplier, won };
}

export function rollPlinko(userId, rows) {
  const { hash } = getNextHash(userId);
  const bits = hash.split('').slice(0, rows);
  let index = 0;
  for (const bit of bits) {
    const dir = (parseInt(bit, 16) & 1) === 0 ? -1 : 1;
    index += dir;
  }
  const position = index / 2 + rows / 2; // 0 .. rows
  const won = position;
  return { position, hash, bits };
}

export const plinkoPayouts = {
  8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
  10: [8.9, 3.4, 1.7, 1.1, 1, 0.5, 0.3, 0.5, 1, 1.1, 1.7, 3.4, 8.9],
  12: [22, 7.7, 3.3, 1.6, 1.1, 1, 0.5, 0.3, 0.5, 1, 1.1, 1.6, 3.3, 7.7, 22],
  16: [120, 25, 8, 2.5, 1.2, 0.6, 0.3, 0.15, 0.15, 0.3, 0.6, 1.2, 2.5, 8, 25, 120],
};

export function generateMines(userId, mineCount) {
  const { hash } = getNextHash(userId);
  const cells = Array.from({ length: 25 }, (_, i) => i);
  const mines = new Set();
  let h = hash;
  while (mines.size < mineCount) {
    const idx = intFromHash(h, cells.length);
    const cell = cells[idx - 1];
    if (!mines.has(cell)) mines.add(cell);
    h = h.slice(8) + h.slice(0, 8);
  }
  return { mines: [...mines], hash };
}

export const minesPayouts = {
  1: [1.03, 1.08, 1.13, 1.19, 1.26, 1.34, 1.44, 1.56, 1.7, 1.88, 2.1, 2.39, 2.78, 3.32, 4.12, 5.39, 7.55, 11.7, 22.1, 64.2, 400],
  3: [1.08, 1.18, 1.3, 1.44, 1.62, 1.83, 2.1, 2.44, 2.88, 3.46, 4.23, 5.31, 6.85, 9.17, 12.85, 19.17, 31.2, 57.4, 130.5, 400],
  5: [1.14, 1.3, 1.51, 1.77, 2.11, 2.55, 3.14, 3.95, 5.07, 6.7, 9.12, 12.87, 19.1, 30.3, 52.7, 103.4, 240],
  7: [1.22, 1.48, 1.83, 2.32, 3.01, 4.02, 5.53, 7.86, 11.66, 18.18, 30.4, 55.8, 117.4, 295],
  10: [1.39, 1.87, 2.63, 3.85, 5.9, 9.6, 16.9, 33.3, 74.8, 210],
  24: [5.9, 6.4, 7.1, 8.1, 9.4, 11.1, 13.6, 17.3, 23.2, 33.6, 53.7, 100],
};

export function minesPayoutFor(mineCount, gems) {
  const table = minesPayouts[mineCount];
  if (!table) return 0;
  return table[gems - 1] ?? 0;
}

export function spinRoulette(userId) {
  const wheel = Array.from({ length: 37 }, (_, i) => i);
  const { hash } = getNextHash(userId);
  const result = intFromHash(hash, 37) - 1;
  return { result, hash };
}

export function dealBlackjack(userId) {
  const { hash } = getNextHash(userId);
  const hands = [];
  let h = hash;
  for (let i = 0; i < 4; i++) {
    const card = (intFromHash(h, 52) - 1) % 13;
    hands.push(card + 1);
    h = h.slice(8) + h.slice(0, 8);
  }
  return { player: [hands[0], hands[2]], dealer: [hands[1], hands[3]], hash };
}

export function spinSlots(userId, reels) {
  const { hash } = getNextHash(userId);
  const symbols = [];
  let h = hash;
  for (let i = 0; i < 3; i++) {
    symbols.push(intFromHash(h, reels) - 1);
    h = h.slice(8) + h.slice(0, 8);
  }
  return { symbols, hash };
}

export const slotsPayouts = [
  { symbol: '🍒', mult: 3, three: 20, two: 1 },
  { symbol: '🍋', mult: 3, three: 15, two: 1 },
  { symbol: '🔔', mult: 3, three: 30, two: 2 },
  { symbol: '💎', mult: 3, three: 50, two: 3 },
  { symbol: '⭐', mult: 3, three: 100, two: 5 },
  { symbol: '7️⃣', mult: 3, three: 200, two: 10 },
];
