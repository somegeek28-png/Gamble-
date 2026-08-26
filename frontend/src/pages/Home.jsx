import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const GAMES = [
  { path: '/crash', icon: '📈', name: 'Crash', desc: 'Watch the multiplier rise and cash out before it crashes' },
  { path: '/dice', icon: '🎲', name: 'Dice', desc: 'Predict over or under with a provably fair roll' },
  { path: '/plinko', icon: '🔽', name: 'Plinko', desc: 'Drop the ball and watch it bounce to a multiplier' },
  { path: '/mines', icon: '💣', name: 'Mines', desc: 'Reveal gems and cash out before you hit a mine' },
  { path: '/roulette', icon: '🎡', name: 'Roulette', desc: 'European roulette with live wheel animation' },
  { path: '/blackjack', icon: '🃏', name: 'Blackjack', desc: 'Beat the dealer with hit, stand and double down' },
  { path: '/slots', icon: '🎰', name: 'Slots', desc: 'Spin the reels and line up matching symbols' },
];

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div>
      <div className="welcome-hero">
        <h2>Welcome back, {user?.username}!</h2>
        <p>
          This is a fully functional demo casino running on <b>100,000 virtual credits</b>. Play every game, test every
          feature, and reset your balance anytime — no real money involved. All game outcomes are provably fair using
          SHA-256.
        </p>
        <div className="stat-row" style={{ marginTop: 18 }}>
          <div className="stat-box">
            <div className="k">Balance</div>
            <div className="v" style={{ color: 'var(--yellow)' }}>⬡ {Number(user?.balance || 0).toLocaleString()}</div>
          </div>
          <div className="stat-box">
            <div className="k">Total wagered</div>
            <div className="v">{Number(user?.total_wagered || 0).toLocaleString()}</div>
          </div>
          <div className="stat-box">
            <div className="k">Net profit</div>
            <div className="v" style={{ color: (user?.total_profit || 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
              {Number(user?.total_profit || 0).toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      <h3 style={{ marginBottom: 14 }}>Casino Games</h3>
      <div className="game-grid">
        {GAMES.map((g) => (
          <div key={g.path} className="game-card" onClick={() => navigate(g.path)}>
            <div className="gico">{g.icon}</div>
            <h3>{g.name}</h3>
            <p>{g.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
