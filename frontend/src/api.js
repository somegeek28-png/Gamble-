const TOKEN_KEY = 'stellar_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...options, headers, body: options.body ? JSON.stringify(options.body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

export const api = {
  register: (body) => request('/auth/register', { method: 'POST', body }),
  login: (body) => request('/auth/login', { method: 'POST', body }),
  me: () => request('/auth/me'),
  resetBalance: () => request('/auth/reset-balance', { method: 'POST' }),
  changeClientSeed: (clientSeed) => request('/auth/change-client-seed', { method: 'POST', body: { clientSeed } }),
  history: () => request('/auth/history'),

  crashJoin: (amount) => request('/games/crash/join', { method: 'POST', body: { amount } }),
  crashCashout: (sessionId, multiplier) => request('/games/crash/cashout', { method: 'POST', body: { sessionId, multiplier } }),
  crashEnd: (sessionId) => request('/games/crash/end', { method: 'POST', body: { sessionId } }),

  dice: (amount, over, target) => request('/games/dice', { method: 'POST', body: { amount, over, target } }),
  plinko: (amount, rows) => request('/games/plinko', { method: 'POST', body: { amount, rows } }),
  minesCreate: (amount, mines) => request('/games/mines/create', { method: 'POST', body: { amount, mines } }),
  minesReveal: (sessionId, cell) => request('/games/mines/reveal', { method: 'POST', body: { sessionId, cell } }),
  minesCashout: (sessionId) => request('/games/mines/cashout', { method: 'POST', body: { sessionId } }),
  roulette: (amount, betType, betValue) => request('/games/roulette', { method: 'POST', body: { amount, betType, betValue } }),
  blackjackCreate: (amount) => request('/games/blackjack/create', { method: 'POST', body: { amount } }),
  blackjackHit: (sessionId) => request('/games/blackjack/hit', { method: 'POST', body: { sessionId } }),
  blackjackStand: (sessionId) => request('/games/blackjack/stand', { method: 'POST', body: { sessionId } }),
  blackjackDouble: (sessionId) => request('/games/blackjack/double', { method: 'POST', body: { sessionId } }),
  slots: (amount) => request('/games/slots', { method: 'POST', body: { amount } }),
};
