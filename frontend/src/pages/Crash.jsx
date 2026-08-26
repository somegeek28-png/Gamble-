import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

const PHASE = { WAITING: 'waiting', STARTING: 'starting', RUNNING: 'running', CRASHED: 'crashed' };

function CrashCanvas({ phaseRef, progressRef }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;
    let last = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (t) => {
      raf = requestAnimationFrame(draw);
      if (!last) last = t;
      const dt = Math.min(t - last, 64);
      last = t;
      const { phase, startTime, crashPoint, elapsed } = phaseRef.current;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0f212e';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      const gridX = 8, gridY = 6;
      for (let i = 1; i < gridX; i++) {
        ctx.beginPath(); ctx.moveTo((w / gridX) * i, 0); ctx.lineTo((w / gridX) * i, h); ctx.stroke();
      }
      for (let i = 1; i < gridY; i++) {
        ctx.beginPath(); ctx.moveTo(0, (h / gridY) * i); ctx.lineTo(w, (h / gridY) * i); ctx.stroke();
      }

      const active = phase === PHASE.RUNNING || phase === PHASE.CRASHED;
      if (!active) return;

      const target = crashPoint || 2;
      const duration = Math.min(3 + target * 0.45, 40);
      const e = phase === PHASE.RUNNING
        ? Math.min((t - startTime) / 1000, duration)
        : Math.min((elapsed.current + (t - startTime)) / 1000, duration);
      const mult = Math.pow(target, Math.min(1, e / duration));
      progressRef.current = phase === PHASE.RUNNING ? mult : progressRef.current;

      const pad = 30;
      const plotW = w - pad * 2;
      const plotH = h - pad * 2;
      const maxLog = Math.log(Math.max(target, 2));
      const m = (lv) => pad + (lv / maxLog) * plotH;

      const grad = ctx.createLinearGradient(0, pad, 0, h - pad);
      grad.addColorStop(0, 'rgba(0,231,1,0.25)');
      grad.addColorStop(1, 'rgba(0,231,1,0)');
      ctx.beginPath();
      ctx.moveTo(pad, h - pad);
      const steps = 80;
      for (let i = 0; i <= steps; i++) {
        const px = pad + (i / steps) * plotW;
        const lv = Math.log(Math.pow(target, (i / steps)));
        ctx.lineTo(px, m(lv));
      }
      ctx.lineTo(pad + plotW, h - pad);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.strokeStyle = '#00e701';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#00e701';
      ctx.shadowBlur = 12;
      for (let i = 0; i <= steps; i++) {
        const px = pad + (i / steps) * plotW;
        const lv = Math.log(Math.pow(target, (i / steps)));
        if (i === 0) ctx.moveTo(px, m(lv));
        else ctx.lineTo(px, m(lv));
      }
      ctx.stroke();

      // progress dot + label
      ctx.shadowBlur = 0;
      const px = pad + (e / duration) * plotW;
      const py = m(Math.log(mult));
      ctx.fillStyle = '#00e701';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '700 22px Inter, sans-serif';
      ctx.fillText(`${mult.toFixed(2)}×`, Math.min(px + 14, w - 90), Math.max(py - 12, 20));
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [phaseRef, progressRef]);

  return <canvas ref={canvasRef} className="crash-canvas" />;
}

export default function Crash() {
  const { user, refreshUser } = useAuth();
  const { push } = useToast();
  const [bet, setBet] = useState(100);
  const [autoBet, setAutoBet] = useState(false);
  const [phase, setPhase] = useState(PHASE.WAITING);
  const [displayMult, setDisplayMult] = useState('1.00×');
  const [crashPoint, setCrashPoint] = useState(0);
  const [sessionId, setSessionId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [betPlaced, setBetPlaced] = useState(false);
  const [lastWin, setLastWin] = useState(null);
  const [roundNum, setRoundNum] = useState(0);

  const phaseRef = useRef({ phase: PHASE.WAITING, startTime: 0, crashPoint: 2, elapsed: { current: 0 } });
  const progressRef = useRef(0);
  const timersRef = useRef([]);
  const betPlacedRef = useRef(false);
  const sessionRef = useRef(null);

  const clearTimers = () => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  };

  const placeBet = useCallback(async () => {
    if (busy || betPlacedRef.current) return;
    setBusy(true);
    try {
      const data = await api.crashJoin(bet);
      sessionRef.current = data.sessionId;
      betPlacedRef.current = true;
      setSessionId(data.sessionId);
      setCrashPoint(data.crashPoint);
      setBetPlaced(true);
      phaseRef.current.crashPoint = data.crashPoint;
      return data;
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  }, [bet, busy, push]);

  const cashOut = useCallback(async () => {
    if (!sessionRef.current || !betPlacedRef.current || phase !== PHASE.RUNNING) return;
    const current = progressRef.current;
    if (current < 1.01) return;
    setBusy(true);
    try {
      const data = await api.crashCashout(sessionRef.current, Number(current.toFixed(2)));
      setLastWin({ mult: data.multiplier, payout: data.payout });
      push(`Cashed out at ${data.multiplier.toFixed(2)}× — won ${data.payout.toLocaleString()}`, 'win');
      await refreshUser();
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  }, [phase, push, refreshUser]);

  const endRound = useCallback(async () => {
    if (sessionRef.current && betPlacedRef.current) {
      try { await api.crashEnd(sessionRef.current); } catch { /* already settled */ }
    }
  }, []);

  // ---- Round state machine (continuous) ----
  useEffect(() => {
    let cancelled = false;
    const addTimer = (fn, ms) => {
      if (cancelled) return;
      const id = setTimeout(() => {
        if (!cancelled) fn();
      }, ms);
      timersRef.current.push(id);
    };

    if (phase === PHASE.WAITING) {
      // betting window: 4.5s then start round
      addTimer(() => {
        if (!betPlacedRef.current && autoBet) {
          placeBet().then(() => {
            if (!cancelled && betPlacedRef.current) {
              phaseRef.current.elapsed.current = 0;
              setPhase(PHASE.STARTING);
            }
          });
        } else {
          phaseRef.current.elapsed.current = 0;
          setPhase(PHASE.STARTING);
        }
      }, 4500);
    }

    if (phase === PHASE.STARTING) {
      addTimer(() => {
        if (betPlacedRef.current && !phaseRef.current.crashPoint) {
          phaseRef.current.crashPoint = 2;
        }
        setPhase(PHASE.RUNNING);
        phaseRef.current.phase = PHASE.RUNNING;
        phaseRef.current.startTime = performance.now();
      }, 2800);
    }

    if (phase === PHASE.RUNNING) {
      // crash detection loop
      let raf;
      const check = () => {
        raf = requestAnimationFrame(check);
        const cp = phaseRef.current.crashPoint;
        if (progressRef.current >= cp) {
          cancelAnimationFrame(raf);
          setDisplayMult(`${cp.toFixed(2)}×`);
          setPhase(PHASE.CRASHED);
          phaseRef.current.phase = PHASE.CRASHED;
          phaseRef.current.elapsed.current = (performance.now() - phaseRef.current.startTime) / 1000;
          if (betPlacedRef.current && !lastWin) {
            push(`Crashed at ${cp.toFixed(2)}× — bet lost`, 'loss');
            refreshUser();
          }
          endRound();
        } else {
          setDisplayMult(`${progressRef.current.toFixed(2)}×`);
        }
      };
      raf = requestAnimationFrame(check);
      timersRef.current.push({ cancel: () => cancelAnimationFrame(raf) });
    }

    if (phase === PHASE.CRASHED) {
      setRoundNum((r) => r + 1);
      addTimer(() => {
        if (!cancelled) {
          setLastWin(null);
          setSessionId(null);
          setBetPlaced(false);
          setCrashPoint(0);
          betPlacedRef.current = false;
          sessionRef.current = null;
          phaseRef.current.crashPoint = 2;
          phaseRef.current.elapsed.current = 0;
          setPhase(PHASE.WAITING);
          setDisplayMult('1.00×');
        }
      }, 3000);
    }

    return () => {
      cancelled = true;
      clearTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundNum]);

  // sync phaseRef with state phase (for canvas)
  useEffect(() => {
    phaseRef.current.phase = phase;
  }, [phase]);

  const color = phase === PHASE.RUNNING ? 'live' : phase === PHASE.CRASHED ? 'crashed' : phase === PHASE.STARTING ? 'bet' : '';

  return (
    <div className="game-layout">
      <div className="game-stage crash-stage">
        <CrashCanvas phaseRef={phaseRef} progressRef={progressRef} />
        <div className={`crash-mult ${color}`}>
          {phase === PHASE.WAITING && <div className="val" style={{ fontSize: 44 }}>Waiting for round…</div>}
          {phase === PHASE.STARTING && <div className="val" style={{ color: 'var(--yellow)' }}>Round starting…</div>}
          {(phase === PHASE.RUNNING || phase === PHASE.CRASHED) && (
            <>
              <div className="val">{displayMult}</div>
              <div className="label">{phase === PHASE.CRASHED ? 'Crashed' : 'Multiplier'}</div>
            </>
          )}
          {lastWin && (
            <div style={{ marginTop: 16, background: 'rgba(0,231,1,.15)', border: '1px solid var(--green)', borderRadius: 8, padding: '8px 16px', fontWeight: 800, color: 'var(--green)' }}>
              Cashed out {lastWin.mult.toFixed(2)}× → +{lastWin.payout.toLocaleString()}
            </div>
          )}
        </div>
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy || betPlaced} />

          <div className="stat-row" style={{ marginTop: 14 }}>
            <div className="stat-box"><div className="k">Round crash</div><div className="v">{crashPoint ? crashPoint.toFixed(2) : '—'}×</div></div>
            <div className="stat-box"><div className="k">Bet placed</div><div className="v">{betPlaced ? 'Yes' : 'No'}</div></div>
          </div>

          {!betPlaced && (
            <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={() => placeBet()} disabled={busy || phase === PHASE.CRASHED}>
              Place Bet
            </button>
          )}
          {betPlaced && phase === PHASE.RUNNING && (
            <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={cashOut} disabled={busy || progressRef.current < 1.01}>
              Cash Out {progressRef.current > 1 ? `${progressRef.current.toFixed(2)}×` : ''}
            </button>
          )}
          {betPlaced && phase !== PHASE.RUNNING && (
            <button className="btn btn-ghost btn-lg" style={{ marginTop: 14 }} disabled>
              Bet placed — waiting…
            </button>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, cursor: 'pointer' }}>
            <input type="checkbox" checked={autoBet} onChange={(e) => setAutoBet(e.target.checked)} />
            <span style={{ fontWeight: 600 }}>Auto bet next round</span>
          </label>
        </div>
      </div>
    </div>
  );
}
