import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const GAMES = [
  { path: '/crash', icon: '📈', name: 'Crash' },
  { path: '/dice', icon: '🎲', name: 'Dice' },
  { path: '/plinko', icon: '🔽', name: 'Plinko' },
  { path: '/mines', icon: '💣', name: 'Mines' },
  { path: '/roulette', icon: '🎡', name: 'Roulette' },
  { path: '/blackjack', icon: '🃏', name: 'Blackjack' },
  { path: '/slots', icon: '🎰', name: 'Slots' },
];

function formatBalance(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export default function Layout() {
  const { user, logout, resetBalance } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="app-shell">
      <div className="topbar">
        <div className="logo" onClick={() => navigate('/')}>
          <div className="logo-icon">S</div>
          <div className="logo-name">
            Stellar<span>Casino</span>
          </div>
          <div className="logo-badge">DEMO · VIRTUAL CREDITS ONLY</div>
        </div>

        <nav className="topbar-nav">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/history">History</NavLink>
          <NavLink to="/provably-fair">Provably Fair</NavLink>
        </nav>

        <div className="topbar-right">
          <div className="balance-box">
            <span className="label">Balance</span>
            <span className="coin">⬡</span>
            <span>{formatBalance(user?.balance)}</span>
          </div>
          <button className="icon-btn" title="Reset balance to 100,000" onClick={async () => { await resetBalance(); }}>
            ↺
          </button>
          <div className="user-chip" onClick={() => navigate('/provably-fair')}>
            <div className="user-avatar">{user?.username?.[0] || 'U'}</div>
            <span className="uname">{user?.username}</span>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => { logout(); navigate('/login'); }}>
            Logout
          </button>
        </div>
      </div>

      <div className="main-row">
        <nav className="sidebar">
          <div className="sidebar-section-title">Casino Games</div>
          {GAMES.map((g) => (
            <NavLink key={g.path} to={g.path}>
              <span className="gico">{g.icon}</span>
              {g.name}
            </NavLink>
          ))}
          <div className="sidebar-section-title">Account</div>
          <NavLink to="/history"><span className="gico">🕘</span>History</NavLink>
          <NavLink to="/provably-fair"><span className="gico">🔐</span>Provably Fair</NavLink>
        </nav>

        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
