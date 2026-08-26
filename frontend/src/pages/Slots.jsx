import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

const SYMBOLS = ['🍒', '🍋', '🔔', '💎', '⭐', '7️⃣'];

const SYM_PAYOUTS = {
  '🍒': { three: 20, two: 1 },
  '🍋': { three: 15, two: 1 },
  '🔔': { three: 30, two: 2 },
  '💎': { three: 50, two: 3 },
  '⭐': { three: 100, two: 5 },
  '7️⃣': { three: 200, two: 10 },
};

export default function Slots() {
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const [bet, setBet] = useState(100);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [winning, setWinning] = useState(false);
  const [displaySymbols, setDisplaySymbols] = useState([0, 1, 2]);
  const stripRefs = [useRef(null), useRef(null), useRef(null)];
  const [lastWin, setLastWin] = useState(null);

  const spin = async () => {
    if (busy) return;
    setBusy(true);
    setSpinning(true);
    setWinning(false);
    setLastWin(null);
    setResult(null);
    try {
      const data = await api.slots(bet);
      // quick random spins during animation
      const spinInterval = setInterval(() => {
        setDisplaySymbols([Math.floor(Math.random() * 6), Math.floor(Math.random() * 6), Math.floor(Math.random() * 6)]);
      }, 90);
      setTimeout(async () => {
        clearInterval(spinInterval);
        setDisplaySymbols(data.symbols);
        setSpinning(false);
        setResult(data);
        if (data.payout > 0) {
          setWinning(true);
          setLastWin({ mult: data.multiplier, payout: data.payout });
          push(`Slots ${data.multiplier}× — won ${data.payout.toLocaleString()}`, 'win');
        } else {
          push('Slots — no win this spin', 'loss');
        }
        refreshUser();
      }, 2400);
    } catch (e) {
      setSpinning(false);
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="game-layout">
      <div className="game-stage slots-stage">
        <div className="slots-machine">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`slot-reel ${spinning ? 'spinning' : ''}`} ref={stripRefs[i]}>
              <div className="strip">
                {Array.from({ length: 12 }, (_, j) => (
                  <div key={j} className="sym">
                    {SYMBOLS[(displaySymbols[i] + j) % 6]}
                  </div>
                ))}
              </div>
              {winning && result?.payout > 0 && result.symbols[0] === result.symbols[1] && result.symbols[1] === result.symbols[2] && i === 1 && (
                <div className="slot-win-flash" />
              )}
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', minHeight: 40 }}>
          {result ? (
            <>
              <div style={{ fontSize: 22, fontWeight: 800, color: result.payout > 0 ? 'var(--green)' : 'var(--text-2)' }}>
                {result.payout > 0
                  ? `WIN ${result.multiplier}× → +${result.payout.toLocaleString()}`
                  : 'No win — spin again'}
              </div>
              <div style={{ fontSize: 20, marginTop: 4 }}>
                {result.symbols.map((s, i) => (
                  <span key={i} style={{ margin: '0 10px' }}>{SYMBOLS[s]}</span>
                ))}
              </div>
            </>
          ) : (
            <div style={{ color: 'var(--text-2)' }}>{spinning ? 'Spinning…' : 'Line up 3 matching symbols to win'}</div>
          )}
        </div>
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy} />

          <div style={{ marginTop: 14 }}>
            <label className="label">Payouts</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {SYMBOLS.map((s, i) => (
                <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <span style={{ fontSize: 18 }}>{s}</span>
                  <span style={{ color: 'var(--text-2)' }}>{SYM_PAYOUTS[s].three}× (3x)</span>
                  <span style={{ color: 'var(--text-3)', marginLeft: 'auto' }}>{SYM_PAYOUTS[s].two}× (2x)</span>
                </div>
              ))}
            </div>
          </div>

          <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={spin} disabled={busy}>
            {spinning ? 'Spinning…' : 'Spin'}
          </button>
        </div>
      </div>
    </div>
  );
}
