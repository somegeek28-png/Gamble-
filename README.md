# Stellar Casino — Demo Gambling Website

A full-stack demo gambling website inspired by Stake, built for testing and learning purposes. Uses **virtual credits only** — no real money, no payment processing.

## Features

- **7 games with animations**: Crash (animated graph), Dice (3D cube), Plinko (physics ball), Mines, Roulette (spinning wheel), Blackjack (card dealing), Slots (spinning reels)
- **Accounts**: register/login with hashed passwords (bcrypt) + JWT auth
- **Database**: SQLite (via Node's built-in `node:sqlite`) storing users, bets, and game sessions
- **Provably fair**: every outcome generated with HMAC-SHA256 from server seed + client seed + nonce
- **Balance system**: signup bonus of 100,000 virtual credits, reset button, bet history
- **Dark Stake-style UI** with responsive layout

## Tech Stack

| Layer     | Tech                                |
|-----------|-------------------------------------|
| Frontend  | React 18 + Vite + React Router      |
| Backend   | Node.js + Express                   |
| Database  | SQLite (`node:sqlite`, no installs) |
| Auth      | JWT + bcryptjs                      |

## Running

```bash
# Start both services (backend on :3001, frontend on :5173)
./start.sh

# Or separately:
cd backend && npm install && npm start
cd frontend && npm install && npm run dev
```

The Vite dev server proxies `/api` to the backend on port 3001, so the frontend at `http://localhost:5173` is the single entry point.

## API Overview

- `POST /api/auth/register`, `POST /api/auth/login` — accounts
- `GET /api/auth/me`, `GET /api/auth/history` — profile + bets
- `POST /api/auth/reset-balance`, `POST /api/auth/change-client-seed`
- `POST /api/games/crash/join|cashout|end`
- `POST /api/games/dice`
- `POST /api/games/plinko`
- `POST /api/games/mines/create|reveal|cashout`
- `POST /api/games/roulette`
- `POST /api/games/blackjack/create|hit|stand|double`
- `POST /api/games/slots`

## Project Structure

```
backend/   Express API, SQLite schema, provably-fair RNG, game logic
frontend/  React app, pages for each game, auth, history, provably fair
start.sh   Runs both services
```

> **Disclaimer**: This is a demo/educational project. It uses virtual credits and includes no real-money wagering, KYC, or payment systems. Do not use it for real gambling.
