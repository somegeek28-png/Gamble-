import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

const ROWS_OPTIONS = [8, 10, 12, 16];

const PAYOUTS = {
  8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
  10: [8.9, 3.4, 1.7, 1.1, 1, 0.5, 0.3, 0.5, 1, 1.1, 1.7, 3.4, 8.9],
  12: [22, 7.7, 3.3, 1.6, 1.1, 1, 0.5, 0.3, 0.5, 1, 1.1, 1.6, 3.3, 7.7, 22],
  16: [120, 25, 8, 2.5, 1.2, 0.6, 0.3, 0.15, 0.15, 0.3, 0.6, 1.2, 2.5, 8, 25, 120],
};

export default function Plinko() {
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const canvasRef = useRef(null);
  const [bet, setBet] = useState(100);
  const [rows, setRows] = useState(12);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState(null);
  const [lastWin, setLastWin] = useState(null);
  const ballAnimRef = useRef(null);

  const payoutTable = PAYOUTS[rows];

  const dropBall = async () => {
    if (busy) return;
    setBusy(true);
    setLastWin(null);
    try {
      const data = await api.plinko(bet, rows);
      animateBall(data);
      push(
        data.payout > 0 && data.multiplier >= 1
          ? `Plinko landed on ${data.multiplier.toFixed(2)}× — won ${data.payout.toLocaleString()}`
          : 'Plinko landed — no win this drop',
        data.payout > data.bet ? 'win' : 'loss'
      );
      refreshUser();
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  // Draw pegs & board
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const pegR = 4;
      const startY = 70;
      const spacingX = (w - 40) / rows;
      const spacingY = (h - startY - 90) / rows;

      // pegs
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let r = 0; r < rows; r++) {
        const y = startY + r * spacingY + spacingY / 2;
        const count = r + 1;
        const offset = (w - (count - 1) * spacingX) / 2;
        for (let c = 0; c < count; c++) {
          ctx.beginPath();
          ctx.arc(offset + c * spacingX, y, pegR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // bottom slots
      const slotH = 70;
      const slotW = w / (rows + 1);
      for (let i = 0; i <= rows; i++) {
        const x = (i + 0.5) * slotW;
        const mult = payoutTable[i];
        const green = mult >= 1;
        ctx.fillStyle = green ? 'rgba(0,231,1,0.18)' : 'rgba(241,78,99,0.16)';
        ctx.fillRect(x - slotW / 2 + 2, h - slotH, slotW - 4, slotH);
        ctx.fillStyle = green ? 'var(--green)' : 'var(--red)';
        ctx.font = '800 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${mult}×`, x, h - slotH / 2 + 4);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const animateBall = (data) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ballAnimRef.current) cancelAnimationFrame(ballAnimRef.current);

    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const startY = 70;
    const spacingX = (w - 40) / rows;
    const spacingY = (h - startY - 90) / rows;

    // derive path from server bits, guaranteeing the ball lands on server result
    const dirs = [];
    let sum = 0;
    for (let i = 0; i < rows; i++) {
      let d = (parseInt(data.bits[i], 16) & 1) ? 1 : -1;
      const remaining = rows - i - 1;
      if (Math.abs(2 * data.position - rows - (sum + d)) > remaining) d = -d;
      sum += d;
      dirs.push(d);
    }
    const finalPos = data.position;

    // waypoints: start at top center, bounce through rows
    const points = [{ x: w / 2, y: 10 }];
    let col = 0;
    for (let r = 0; r < rows; r++) {
      col += dirs[r];
      const rowPegs = r + 2;
      const pegIdx = (col + (r + 1)) / 2;
      const offset = (w - (rowPegs - 1) * spacingX) / 2;
      const x = offset + pegIdx * spacingX;
      const y = startY + (r + 1) * spacingY;
      points.push({ x, y });
    }
    const slotX = (finalPos + 0.5) * (w / (rows + 1));
    points.push({ x: slotX, y: h - 45 });

    const ball = { x: w / 2, y: 10, vx: 0, vy: 0 };
    const gravity = 0.35;

    const t0 = performance.now();
    let pi = 1;
    const speed = 2.4;

    const step = (t) => {
      const target = points[pi];
      if (!target) {
        ballAnimRef.current = requestAnimationFrame(step);
        return;
      }
      const dx = target.x - ball.x;
      const dy = target.y - ball.y;
      const dist = Math.hypot(dx, dy);
      if (dist < speed) {
        ball.x = target.x;
        ball.y = target.y;
        pi++;
      } else {
        ball.x += (dx / dist) * speed;
        ball.y += (dy / dist) * speed;
        // add slight bounce wiggle
        ball.vx = (dx / dist) * speed;
      }
      // draw
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.font = '800 12px Inter, sans-serif';
      // redraw slots quickly (pegs already static? we redraw board without peg layer)
      const slotH = 70;
      const slotW = w / (rows + 1);
      for (let i = 0; i <= rows; i++) {
        const x = (i + 0.5) * slotW;
        const mult = payoutTable[i];
        ctx.fillStyle = mult >= 1 ? 'rgba(0,231,1,0.18)' : 'rgba(241,78,99,0.16)';
        ctx.fillRect(x - slotW / 2 + 2, h - slotH, slotW - 4, slotH);
        ctx.fillStyle = mult >= 1 ? 'var(--green)' : 'var(--red)';
        ctx.textAlign = 'center';
        ctx.fillText(`${mult}×`, x, h - slotH / 2 + 4);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let r = 0; r < rows; r++) {
        const y = startY + r * spacingY + spacingY / 2;
        const count = r + 1;
        const offset = (w - (count - 1) * spacingX) / 2;
        for (let c = 0; c < count; c++) {
          ctx.beginPath();
          ctx.arc(offset + c * spacingX, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // ball
      ctx.fillStyle = '#00e701';
      ctx.shadowColor = '#00e701';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (pi >= points.length) {
        setLastResult(data);
        setLastWin({ mult: data.multiplier, payout: data.payout });
        return;
      }
      ballAnimRef.current = requestAnimationFrame(step);
    };
    ballAnimRef.current = requestAnimationFrame(step);
  };

  return (
    <div className="game-layout">
      <div className="game-stage plinko-stage">
        <canvas ref={canvasRef} className="plinko-canvas" />
        {lastWin && (
          <div style={{
            position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)',
            background: 'rgba(0,231,1,.15)', border: '1px solid var(--green)',
            borderRadius: 8, padding: '8px 18px', fontWeight: 800, color: 'var(--green)',
          }}>
            {lastWin.mult.toFixed(2)}× → +{lastWin.payout.toLocaleString()}
          </div>
        )}
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy} />

          <div style={{ marginTop: 14 }}>
            <label className="label">Rows</label>
            <div className="seg">
              {ROWS_OPTIONS.map((r) => (
                <button key={r} className={rows === r ? 'active' : ''} onClick={() => setRows(r)}>{r}</button>
              ))}
            </div>
          </div>

          <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={dropBall} disabled={busy}>
            {busy ? 'Dropping ball…' : 'Drop Ball'}
          </button>
        </div>
      </div>
    </div>
  );
}
