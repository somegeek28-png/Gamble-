import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [serverSeed, setServerSeed] = useState('');

  const refreshUser = useCallback(async () => {
    const data = await api.me();
    setUser(data.user);
    setServerSeed(data.serverSeed);
    return data.user;
  }, []);

  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    api
      .me()
      .then((d) => {
        setUser(d.user);
        setServerSeed(d.serverSeed);
      })
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (username, password) => {
    const data = await api.login({ username, password });
    setToken(data.token);
    setUser(data.user);
    setServerSeed(data.serverSeed);
    return data.user;
  };

  const register = async (username, email, password) => {
    const data = await api.register({ username, email, password });
    setToken(data.token);
    setUser(data.user);
    setServerSeed(data.serverSeed);
    return data.user;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  const setBalance = (bal) => setUser((u) => (u ? { ...u, balance: bal } : u));

  const resetBalance = async () => {
    const data = await api.resetBalance();
    setUser(data.user);
    return data.user;
  };

  const changeClientSeed = async (seed) => {
    const data = await api.changeClientSeed(seed);
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, serverSeed, login, register, logout, refreshUser, setBalance, resetBalance, changeClientSeed }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
