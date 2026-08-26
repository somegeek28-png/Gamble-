import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function BetControls({ value, onChange, disabled }) {
  const { user } = useAuth();
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const setPct = (pct) => {
    const v = Math.floor((user?.balance || 0) * pct);
    onChange(Math.max(1, v));
  };

  const handleChange = (e) => {
    const t = e.target.value;
    setText(t);
    const n = parseFloat(t);
    if (!Number.isNaN(n)) onChange(Math.max(0, Math.floor(n)));
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          className="input"
          type="number"
          min="1"
          value={text}
          disabled={disabled}
          onChange={handleChange}
          style={{ fontWeight: 800 }}
        />
        <div className="seg" style={{ flex: 1 }}>
          {[0.25, 0.5, 1].map((p) => (
            <button key={p} type="button" disabled={disabled} onClick={() => setPct(p)}>
              {p * 100}%
            </button>
          ))}
        </div>
      </div>
      <div className="bet-split" style={{ marginTop: 10 }}>
        {[0.5, 2, 5, 10].map((m) => (
          <button
            key={m}
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={disabled}
            onClick={() => onChange(Math.max(1, Math.floor(value * m) || 1))}
          >
            ×{m}
          </button>
        ))}
      </div>
    </div>
  );
}
