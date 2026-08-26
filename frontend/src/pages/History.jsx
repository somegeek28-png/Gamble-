import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function History() {
  const [bets, setBets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .history()
      .then((d) => setBets(d.bets))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const formatTime = (ts) => new Date(ts).toLocaleString();

  return (
    <div>
      <h1 className="page-title">Bet History</h1>
      <p className="page-sub">Your last 100 bets across all games.</p>

      {loading ? (
        <div style={{ color: 'var(--text-2)' }}>Loading…</div>
      ) : bets.length === 0 ? (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--text-2)' }}>
          No bets yet. Go play a game!
        </div>
      ) : (
        <div className="panel" style={{ padding: 0, overflow: 'auto' }}>
          <table className="history-table">
            <thead>
              <tr>
                <th>Game</th>
                <th>Time</th>
                <th>Bet</th>
                <th>Multiplier</th>
                <th>Payout</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {bets.map((b) => {
                const won = b.payout > b.amount;
                return (
                  <tr key={b.id}>
                    <td style={{ textTransform: 'capitalize', fontWeight: 700 }}>{b.game}</td>
                    <td style={{ color: 'var(--text-2)' }}>{formatTime(b.created_at)}</td>
                    <td>{Number(b.amount).toLocaleString()}</td>
                    <td style={{ color: 'var(--yellow)', fontWeight: 700 }}>{b.multiplier > 0 ? `${b.multiplier.toFixed(2)}×` : '—'}</td>
                    <td style={{ fontWeight: 700 }}>{b.payout > 0 ? Number(b.payout).toLocaleString() : '—'}</td>
                    <td>
                      <span className={`pill ${won ? 'win' : 'loss'}`}>
                        {b.payout > b.amount ? 'WIN' : b.payout === b.amount ? 'PUSH' : 'LOSS'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
