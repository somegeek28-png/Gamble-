import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

const RED_NUMS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];

function colorOf(n) {
  if (n === 0) return '#00e701';
  return RED_NUMS.has(n) ? '#f14e63' : '#1a1a2e';
}

export default function Roulette() {
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const canvasRef = useRef(null);
  const [bet, setBet] = useState(100);
  const [betType, setBetType] = useState('red');
  const [betValue, setBetValue] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [lastWin, setLastWin] = useState(null);

  // Draw wheel
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const size = rect.width;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const R = size / 2 - 4;
      const seg = (2 * Math.PI) / 37;

      // background ring
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = '#1a1a2e';
      ctx.fill();

      // segments
      for (let i = 0; i < 37; i++) {
        const num = WHEEL_ORDER[i];
        const start = i * seg - Math.PI / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, R * 0.96, start, start + seg);
        ctx.closePath();
        ctx.fillStyle = colorOf(num);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // number
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(start + seg / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = num === 0 ? '#04211a' : '#fff';
        ctx.font = '700 9px Inter, sans-serif';
        ctx.fillText(String(num), R * 0.88, 3);
        ctx.restore();
      }

      // center hub
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = '#213743';
      ctx.fill();
      ctx.strokeStyle = '#3a5c6b';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#00e701';
      ctx.fill();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const spin = async () => {
    if (busy) return;
    setBusy(true);
    setSpinning(true);
    setResult(null);
    setLastWin(null);
    try {
      const data = await api.roulette(bet, betType, betValue);
      setResult(data);
      // animate ball landing
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const t0 = performance.now();
      const duration = 4000;
      const targetIdx = WHEEL_ORDER.indexOf(data.result);
      const totalRevs = 6;
      const anim = (t) => {
        const elapsed = (t - t0) / duration;
        const eased = 1 - Math.pow(1 - Math.min(1, elapsed), 3);
        const angle = eased * (totalRevs * 2 * Math.PI + ((37 - targetIdx) / 37) * 2 * Math.PI);
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const size = rect.width;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.save();
        ctx.translate(size / 2, size / 2);
        ctx.rotate(angle);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, size / 2 - 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = colorOf(data.result);
        ctx.beginPath();
        ctx.arc(0, 0, size / 2 - 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (elapsed < 1) {
          requestAnimationFrame(anim);
        } else {
          setSpinning(false);
          setLastWin({
            won: data.won,
            result: data.result,
            payout: data.payout,
            multiplier: data.multiplier,
            betType: data.betType,
          });
          push(
            data.won
              ? `Roulette landed on ${data.result} — won ${data.payout.toLocaleString()} (${data.multiplier}×)`
              : `Roulette landed on ${data.result} — lost`,
            data.won ? 'win' : 'loss'
          );
          refreshUser();
        }
      };
      requestAnimationFrame(anim);
    } catch (e) {
      setSpinning(false);
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const nums = [];
  for (let col = 1; col <= 3; col++) {
    for (let row = 3; row >= 1; row--) {
      nums.push(row * 3 + (col - 3));
    }
  }

  const selectType = (t, v) => {
    setBetType(t);
    setBetValue(v);
  };

  const betLabel = {
    single: `Number ${betValue}`,
    red: 'Red',
    black: 'Black',
    even: 'Even',
    odd: 'Odd',
    low: '1-18',
    high: '19-36',
    dozen: `Dozen ${betValue}`,
  }[betType];

  return (
    <div className="game-layout">
      <div className="game-stage" style={{ padding: 20, overflowY: 'auto' }}>
        <div className="roulette-wrap">
          <div className="roulette-wheel" style={{ width: 340, height: 340 }}>
            <canvas ref={canvasRef} className="wheel-canvas" style={{ width: '100%', height: '100%' }} />
            <div
              className="roulette-ball"
              style={{
                width: 10, height: 10, background: '#fff', boxShadow: '0 0 12px rgba(255,255,255,.8)',
                top: 0, left: '50%', transform: 'translateX(-50%)', zIndex: 5,
              }}
            />
          </div>

          {result && (
            <div style={{ textAlign: 'center', marginTop: -10 }}>
              <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--yellow)' }}>
                Result: {result.result} {result.result === 0 ? '🟢' : RED_NUMS.has(result.result) ? '🔴' : '⚫'}
              </div>
              <div style={{ fontWeight: 700, color: result.won ? 'var(--green)' : 'var(--red)' }}>
                {result.won ? `WIN +${result.payout.toLocaleString()} (${result.multiplier}×)` : 'LOSS'}
              </div>
            </div>
          )}

          <div className="roulette-nums">
            <div className="num-cell zero selected" style={{ gridColumn: '1 / -1' }} onClick={() => selectType('single', 0)}>
              0
            </div>
            {nums.map((n) => (
              <div
                key={n}
                className={`num-cell ${colorOf(n) === '#00e701' ? 'zero' : RED_NUMS.has(n) ? 'red' : 'black'} ${betType === 'single' && betValue === n ? 'selected' : ''}`}
                onClick={() => selectType('single', n)}
              >
                {n}
              </div>
            ))}
          </div>

          <div className="roulette-bets">
            <button className="btn btn-sm" style={{ background: '#f14e63' }} onClick={() => selectType('red', 0)}>Red</button>
            <button className="btn btn-sm" style={{ background: '#1a1a2e', color: '#fff', border: '1px solid var(--border-2)' }} onClick={() => selectType('black', 0)}>Black</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('even', 0)}>Even</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('odd', 0)}>Odd</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('low', 0)}>1-18</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('high', 0)}>19-36</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('dozen', 1)}>1st 12</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('dozen', 2)}>2nd 12</button>
            <button className="btn btn-sm btn-ghost" onClick={() => selectType('dozen', 3)}>3rd 12</button>
          </div>
        </div>
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy} />

          <div style={{ marginTop: 14 }}>
            <label className="label">Current bet</label>
            <div className="input" style={{ fontWeight: 700 }}>{betLabel}</div>
          </div>

          <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={spin} disabled={busy}>
            {spinning ? 'Spinning…' : 'Spin'}
          </button>
        </div>
      </div>
    </div>
  );
}
