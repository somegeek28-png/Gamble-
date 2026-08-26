import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

function PipFace({ num }) {
  const config = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const cells = config[num] || [];
  return (
    <div className="face" data-num={num}>
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className="pips">{cells.includes(i) ? '●' : ' '}</span>
      ))}
    </div>
  );
}

export default function Dice() {
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const [bet, setBet] = useState(100);
  const [over, setOver] = useState(true);
  const [target, setTarget] = useState(50);
  const [busy, setBusy] = useState(false);
  const [roll, setRoll] = useState(null);
  const [result, setResult] = useState(null);
  const [rolling, setRolling] = useState(false);
  const [cubeRot, setCubeRot] = useState('rotateX(0deg) rotateY(0deg)');
  const rollRef = useRef(null);

  const targetPct = over ? 100 - target : target;
  const winChance = over ? 100 - target : target;
  const multiplier = ((1 / winChance) * 100 * 0.99).toFixed(2);

  const faceRotations = {
    1: 'rotateX(0deg) rotateY(0deg)',
    2: 'rotateY(-90deg)',
    3: 'rotateY(180deg)',
    4: 'rotateY(90deg)',
    5: 'rotateX(-90deg)',
    6: 'rotateX(90deg)',
  };

  const spin = async () => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    setRolling(true);
    try {
      const data = await api.dice(bet, over, target);
      rollRef.current = data;
      // animated spins then land on final value
      let spins = 0;
      const interval = setInterval(() => {
        setCubeRot(faceRotations[Math.floor(Math.random() * 6) + 1]);
        spins++;
        if (spins >= 5) {
          clearInterval(interval);
          const finalNum = data.roll % 6 || 6;
          setCubeRot(faceRotations[finalNum]);
          setTimeout(() => {
            setRolling(false);
            setRoll(data);
            setResult({
              won: data.won,
              roll: data.roll,
              payout: data.payout,
              multiplier: data.multiplier,
            });
            push(
              data.won
                ? `Rolled ${data.roll} — won ${data.payout.toLocaleString()} (${data.multiplier}×)`
                : `Rolled ${data.roll} — lost`,
              data.won ? 'win' : 'loss'
            );
            refreshUser();
          }, 400);
        }
      }, 250);
    } catch (e) {
      setRolling(false);
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const won = result?.won;

  return (
    <div className="game-layout">
      <div className="game-stage dice-stage">
        <div className="dice-3d">
          <div className={`dice-cube ${rolling ? 'rolling' : ''}`} style={{ transform: cubeRot }}>
            <PipFace num={1} />
            <PipFace num={6} />
            <PipFace num={3} />
            <PipFace num={4} />
            <PipFace num={5} />
            <PipFace num={2} />
          </div>
        </div>

        {result ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 46, fontWeight: 800, color: won ? 'var(--green)' : 'var(--red)' }}>
              {won ? `WIN +${result.payout.toLocaleString()}` : 'LOSS'}
            </div>
            <div style={{ color: 'var(--text-2)', marginTop: 4 }}>
              Rolled <b style={{ color: 'var(--text)' }}>{result.roll}</b> against{' '}
              <b style={{ color: 'var(--text)' }}>{over ? '>' : '<'} {target}</b>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', color: 'var(--text-2)', fontSize: 16 }}>
            {rolling ? 'Rolling…' : 'Press Roll to spin the dice'}
          </div>
        )}
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy} />

          <div style={{ marginTop: 14 }}>
            <label className="label">Roll Over / Under</label>
            <div className="seg">
              <button className={over ? 'active' : ''} onClick={() => setOver(true)}>Over {target}</button>
              <button className={!over ? 'active' : ''} onClick={() => setOver(false)}>Under {target}</button>
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label className="label">Target — {targetPct}%</label>
            <input
              type="range" min="1" max="98" value={target}
              onChange={(e) => setTarget(Number(e.target.value))}
              disabled={busy}
              style={{ width: '100%' }}
            />
          </div>

          <div className="stat-row" style={{ marginTop: 14 }}>
            <div className="stat-box"><div className="k">Win chance</div><div className="v">{winChance}%</div></div>
            <div className="stat-box"><div className="k">Payout</div><div className="v" style={{ color: 'var(--green)' }}>{multiplier}×</div></div>
          </div>

          <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={spin} disabled={busy}>
            {busy ? 'Rolling…' : 'Roll'}
          </button>
        </div>
      </div>
    </div>
  );
}
