import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../api.js';
import BetControls from '../components/BetControls.jsx';

const SUITS = ['♠', '♥', '♦', '♣'];

function cardLabel(card) {
  const val = card % 13 + 1;
  const suit = SUITS[Math.floor((card - 1) % 52 / 13)];
  const rank = val === 1 ? 'A' : val === 11 ? 'J' : val === 12 ? 'Q' : val === 13 ? 'K' : String(val);
  return { rank, suit };
}

function CardView({ card, faceDown }) {
  if (faceDown) {
    return <div className="card3d face-down"><span style={{ fontSize: 24 }}>?</span></div>;
  }
  const { rank, suit } = cardLabel(card);
  const red = suit === '♥' || suit === '♦';
  return (
    <div className={`card3d ${red ? 'red' : 'black'}`}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span>{rank}</span>
        <span style={{ fontSize: 18 }}>{suit}</span>
      </div>
    </div>
  );
}

function handScore(cards) {
  let score = 0;
  let aces = 0;
  for (const c of cards) {
    const v = c % 13 + 1;
    if (v === 1) { aces++; score += 11; }
    else score += v > 10 ? 10 : v;
  }
  while (score > 21 && aces > 0) {
    score -= 10;
    aces--;
  }
  return score;
}

export default function Blackjack() {
  const { refreshUser } = useAuth();
  const { push } = useToast();
  const [bet, setBet] = useState(100);
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState(null);
  const [player, setPlayer] = useState([]);
  const [dealer, setDealer] = useState([]);
  const [dealerHidden, setDealerHidden] = useState(false);
  const [status, setStatus] = useState('idle');
  const [resultMsg, setResultMsg] = useState(null);

  const startGame = async () => {
    if (busy) return;
    setBusy(true);
    setResultMsg(null);
    try {
      const data = await api.blackjackCreate(bet);
      setSessionId(data.sessionId);
      setPlayer(data.state.player);
      setDealer(data.state.dealer);
      setDealerHidden(true);
      setStatus('playing');
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const hit = async () => {
    if (busy || status !== 'playing') return;
    setBusy(true);
    try {
      const data = await api.blackjackHit(sessionId);
      setPlayer(data.state.player);
      if (data.status === 'lost') {
        setStatus('lost');
        setDealerHidden(false);
        setResultMsg({ text: 'Bust — you lose', win: false });
        push('Bust! You lose.', 'loss');
        refreshUser();
      }
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const stand = async () => {
    if (busy || status !== 'playing') return;
    setBusy(true);
    try {
      const data = await api.blackjackStand(sessionId);
      setPlayer(data.state.player);
      setDealer(data.state.dealer);
      setDealerHidden(false);
      setStatus(data.status);
      const msg =
        data.status === 'push' ? { text: 'Push', win: null } :
        data.won ? { text: `You win +${data.payout.toLocaleString()}`, win: true } :
        { text: 'Dealer wins', win: false };
      setResultMsg(msg);
      push(msg.text, data.won ? 'win' : data.status === 'push' ? 'info' : 'loss');
      refreshUser();
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const double = async () => {
    if (busy || status !== 'playing' || player.length !== 2) return;
    setBusy(true);
    try {
      const data = await api.blackjackDouble(sessionId);
      setPlayer(data.state.player);
      setDealer(data.state.dealer);
      setDealerHidden(false);
      setStatus(data.status);
      const msg =
        data.status === 'push' ? { text: 'Push', win: null } :
        data.won ? { text: `You win +${data.payout.toLocaleString()}`, win: true } :
        { text: 'Dealer wins', win: false };
      setResultMsg(msg);
      push(msg.text, data.won ? 'win' : data.status === 'push' ? 'info' : 'loss');
      refreshUser();
    } catch (e) {
      push(e.message, 'loss');
    } finally {
      setBusy(false);
    }
  };

  const playerScore = player.length ? handScore(player) : 0;
  const dealerScore = dealer.length ? handScore(dealer) : 0;

  return (
    <div className="game-layout">
      <div className="game-stage bj-table">
        <div style={{ textAlign: 'center' }}>
          <div className="hand-label">Dealer {dealer.length ? `— ${dealerScore}` : ''}</div>
          <div className="bj-hand">
            {dealer.length === 0 && <div className="card3d face-down"><span style={{ fontSize: 24 }}>?</span></div>}
            {dealer.map((c, i) => (
              <CardView key={i} card={c} faceDown={dealerHidden && i === 1} />
            ))}
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <div className="hand-label">You — {playerScore}</div>
          <div className="bj-hand">
            {player.length === 0 && <div className="card3d face-down"><span style={{ fontSize: 24 }}>?</span></div>}
            {player.map((c, i) => (
              <CardView key={i} card={c} />
            ))}
          </div>
        </div>

        {resultMsg && (
          <div className={`bj-result ${resultMsg.win === false ? 'lost' : resultMsg.win === null ? 'push' : ''}`}>
            {resultMsg.text}
          </div>
        )}
      </div>

      <div className="right-panel">
        <div className="panel">
          <label className="label">Bet Amount</label>
          <BetControls value={bet} onChange={setBet} disabled={busy || status === 'playing'} />

          {status === 'playing' ? (
            <div className="bj-actions" style={{ marginTop: 14 }}>
              <button className="btn btn-green" style={{ flex: 1 }} onClick={hit} disabled={busy}>Hit</button>
              <button className="btn btn-blue" style={{ flex: 1 }} onClick={stand} disabled={busy}>Stand</button>
              {player.length === 2 && (
                <button className="btn btn-ghost" onClick={double} disabled={busy}>Double</button>
              )}
            </div>
          ) : (
            <button className="btn btn-green btn-lg" style={{ marginTop: 14 }} onClick={startGame} disabled={busy}>
              {status === 'idle' ? 'Start Hand' : 'Play Again'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
