import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Crash from './pages/Crash.jsx';
import Dice from './pages/Dice.jsx';
import Plinko from './pages/Plinko.jsx';
import Mines from './pages/Mines.jsx';
import Roulette from './pages/Roulette.jsx';
import Blackjack from './pages/Blackjack.jsx';
import Slots from './pages/Slots.jsx';
import Auth from './pages/Auth.jsx';
import History from './pages/History.jsx';
import ProvablyFair from './pages/ProvablyFair.jsx';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="content"><h3 style={{ color: 'var(--text-2)' }}>Loading…</h3></div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const { user } = useAuth();

  return (
    <ToastProvider>
      <Routes>
        <Route
          path="/login"
          element={user ? <Navigate to="/" replace /> : <Auth mode="login" />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/" replace /> : <Auth mode="register" />}
        />
        <Route
          path="/"
          element={
            <Protected>
              <Layout />
            </Protected>
          }
        >
          <Route index element={<Home />} />
          <Route path="crash" element={<Crash />} />
          <Route path="dice" element={<Dice />} />
          <Route path="plinko" element={<Plinko />} />
          <Route path="mines" element={<Mines />} />
          <Route path="roulette" element={<Roulette />} />
          <Route path="blackjack" element={<Blackjack />} />
          <Route path="slots" element={<Slots />} />
          <Route path="history" element={<History />} />
          <Route path="provably-fair" element={<ProvablyFair />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
