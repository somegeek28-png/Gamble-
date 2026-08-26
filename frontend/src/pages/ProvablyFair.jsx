import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function ProvablyFair() {
  const { user, serverSeed, changeClientSeed, refreshUser } = useAuth();
  const { push } = useToast();
  const [seedInput, setSeedInput] = useState('');

  const submit = async () => {
    if (!seedInput.trim()) return;
    try {
      await changeClientSeed(seedInput.trim());
      setSeedInput('');
      push('Client seed changed. Nonce reset to 1.', 'info');
      await refreshUser();
    } catch (e) {
      push(e.message, 'loss');
    }
  };

  return (
    <div>
      <h1 className="page-title">Provably Fair</h1>
      <p className="page-sub">
        Every game outcome is generated using HMAC-SHA256 of your client seed, the server seed, and a nonce. You can
        verify fairness by changing your client seed at any time.
      </p>

      <div className="game-layout">
        <div className="panel">
          <h3 style={{ marginBottom: 16 }}>Your Fairness Details</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="label">Client Seed</label>
              <div className="pf-verif">{user?.client_seed || '—'}</div>
            </div>
            <div>
              <label className="label">Active Server Seed</label>
              <div className="pf-verif">{serverSeed || '—'}</div>
            </div>
            <div className="stat-row">
              <div className="stat-box"><div className="k">Nonce</div><div className="v">{user?.nonce || 1}</div></div>
              <div className="stat-box"><div className="k">Used seeds</div><div className="v">1</div></div>
            </div>
          </div>
        </div>

        <div className="right-panel">
          <div className="panel">
            <h3 style={{ marginBottom: 16 }}>Change Client Seed</h3>
            <label className="label">New Client Seed</label>
            <input
              className="input"
              value={seedInput}
              onChange={(e) => setSeedInput(e.target.value)}
              placeholder="Enter a random string"
              maxLength={64}
            />
            <button className="btn btn-blue btn-block" style={{ marginTop: 12 }} onClick={submit} disabled={!seedInput.trim()}>
              Change Seed
            </button>
          </div>

          <div className="panel">
            <h3 style={{ marginBottom: 10 }}>How it works</h3>
            <ol style={{ color: 'var(--text-2)', fontSize: 13, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <li>Your client seed and the server seed are combined with a counter (nonce).</li>
              <li>HMAC-SHA256 produces a 64-character hex hash.</li>
              <li>The hash is converted to a float between 0 and 1.</li>
              <li>That float determines the game outcome (crash point, dice roll, plinko path, mines, etc.).</li>
              <li>After you bet, the nonce increases so every result is unique.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
