import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

const MINE_OPTIONS = [1, 3, 5, 7, 10, 24];
const PAYOUTS = {
  1: [1.03, 1.08, 1.13, 1.19, 1.26, 1.34, 1.44, 1.56, 1.7, 1.88, 2.1, 2.39, 2.78, 3.32, 4.12, 5.39, 7.55, 11.7, 22.1, 64.2, 400],
  3: [1.08, 1.18, 1.3, 1.44, 1.62, 1.83, 2.1, 2.44, 2.88, 3.46, 4.23, 5.31, 6.85, 9.17, 12.85, 19.17, 31.2, 57.4, 130.5, 400],
  5: [1.14, 1.3, 1.51, 1.77, 2.11, 2.55, 3.14, 3.95, 5.07, 6.7, 9.12, 12.87, 19.1, 30.3, 52.7, 103.4, 240],
  7: [1.22, 1.48, 1.83, 2.32, 3.01, 4.02, 5.53, 7.86, 11.66, 18.18, 30.4, 55.8, 117.4, 295],
  10: [1.39, 1.87, 2.63, 3.85, 5.9, 9.6, 16.9, 33.3, 74.8, 210],
  24: [5.9, 6.4, 7.1, 8.1, 9.4, 11.1, 13.6, 17.3, 23.2, 33.6, 53.7, 100],
};

export default function Mines() {
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const [bet, setBet] = useState(100);
  const [mines, setMines] = useState(3);
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [revealed, setRevealed] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | playing | lost | cashed
  const [minePositions, setMinePositions] = useState([]);
  const [multiplier, setMultiplier] = useState(0);
  const [payout, setPayout] = useState(0);
  const [gems, setGems] = useState(0);
  const [animCell, setAnimCell] = useState(null);

  const currentMult = revealed.length > 0 ? (PAYOUTS[mines]?.[revealed.length - 1] ?? 0) : 0;

  const startGame = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await api.minesCreate(bet, mines);
      setSessionId(data.sessionId);
      setRevealed([]);
      setMinePositions([]);
      setStatus('playing');
      setMultiplier(0);
      setPayout(0);
      setGems(0);
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const reveal = async (cell) => {
    if (busy || status !== 'playing' || revealed.includes(cell)) return;
    setBusy(true);
    try {
      const data = await api.minesReveal(sessionId, cell);
      setRevealed(data.state.revealed);
      setGems(data.gems || 0);
      if (data.mineHit !== undefined) {
        setStatus('lost');
        setMinePositions(data.minePositions);
        setAnimCell(data.mineHit);
        push('Boom! You hit a mine.', 'loss');
        refreshUser();
      } else {
        setMultiplier(data.multiplier);
      }
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const cashOut = async () => {
    if (busy || status !== 'playing' || revealed.length === 0) return;
    setBusy(true);
    try {
      const data = await api.minesCashout(sessionId);
      setStatus('cashed');
      setMinePositions(data.state.minePositions);
      setMultiplier(data.multiplier);
      setPayout(data.payout);
      push(`Mines cashed out at ${data.multiplier.toFixed(2)}× — won ${data.payout.toLocaleString()}`, 'win');
      refreshUser();
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const tileContent = (i) => {
    if (revealed.includes(i)) return '💎';
    if (status === 'lost' && minePositions.includes(i)) return '💣';
    if (status === 'cashed' && minePositions.includes(i)) return '💣';
    if (status === 'playing') return revealed.includes(i) ? '💎' : '';
    return '';
  };

  const tileClass = (i) => {
    if (status === 'lost') {
      if (i === animCell) return 'mine-tile bomb';
      if (minePositions.includes(i)) return 'mine-tile hidden-bomb';
    }
    if (status === 'cashed' && minePositions.includes(i)) return 'mine-tile hidden-bomb';
    if (revealed.includes(i)) return 'mine-tile revealed gem';
    return 'mine-tile';
  };

  return (
    <div className="game-layout">
      <div className="panel">
        <div className="stat-row" style={{ marginBottom: 18 }}>
          <div className="stat-box"><div className="k">Current multiplier</div><div className="v" style={{ color: 'var(--green)' }}>{currentMult ? `${currentMult.toFixed(2)}×` : '—'}</div></div>
          <div className="stat-box"><div className="k">Gems found</div><div className="v">{gems}</div></div>
          <div className="stat-box"><div className="k">Potential win</div><div className="v" style={{ color: 'var(--yellow)' }}>{currentMult ? Math.floor(bet * currentMult).toLocaleString() : '—'}</div></div>
        </div>

        <div className="mines-grid">
          {Array.from({ length: 25 }, (_, i) => (
            <div
              key={i}
              className={tileClass(i)}
              onClick={() => (status === 'playing' ? reveal(i) : null)}
              style={{ opacity: status === 'playing' ? 1 : 0.85 }}
            >
              {tileContent(i)}
            </div>
          ))}
        </div>
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy || status === 'playing'} />

          <div style={{ marginTop: 14 }}>
            <label className="label">Mines</label>
            <div className="seg">
              {MINE_OPTIONS.map((m) => (
                <button key={m} className={mines === m ? 'active' : ''} onClick={() => setMines(m)}>{m}</button>
              ))}
            </div>
          </div>

          {status === 'playing' ? (
            <>
              <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={cashOut} disabled={busy || revealed.length === 0}>
                Cash Out {currentMult ? `${currentMult.toFixed(2)}×` : ''}
              </button>
              <div style={{ color: 'var(--text-2)', textAlign: 'center', marginTop: 8, fontSize: 12 }}>
                Click tiles to reveal gems. Avoid the mines!
              </div>
            </>
          ) : (
            <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={startGame} disabled={busy}>
              {status === 'lost' ? 'Play Again' : status === 'cashed' ? 'Play Again' : 'Start Game'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
