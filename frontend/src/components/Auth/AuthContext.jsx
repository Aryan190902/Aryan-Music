import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import api from '@/lib/api';

const AuthContext = createContext(null);

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const res = await api.get('/api/auth/user');
      setUser(res.data.user);
    } catch (err) {
      // Keep the token if the server was only unreachable.
      if ([400, 401].includes(err.response?.status)) logout();
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (localStorage.getItem('token')) loadUser();
  }, [loadUser]);

  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, [logout]);

  const startSession = useCallback(
    async (path, body) => {
      const res = await api.post(path, body);
      localStorage.setItem('token', res.data.token);
      await loadUser();
    },
    [loadUser]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login: (username, password) => startSession('/api/auth/login', { username, password }),
      register: (name, mobileNo, username, password) =>
        startSession('/api/auth/register', { name, mobileNo, username, password }),
      logout,
    }),
    [user, loading, startSession, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const useAuth = () => useContext(AuthContext);

export { AuthProvider, useAuth };
