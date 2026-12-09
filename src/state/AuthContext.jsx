import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setAuthTokenProvider } from '../api/client.js';

const STORAGE_KEY = 'tableturn_auth';
const AuthContext = createContext(null);

function readStoredAuth() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredAuth(value) {
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage quota / private-mode restrictions
  }
}

export function homeForRole(role) {
  switch (role) {
    case 'host':
      return '/host/floor';
    case 'staff':
      return '/staff';
    case 'manager':
      return '/manager/board';
    default:
      return '/guest';
  }
}

export function AuthProvider({ children, initialAuth = undefined }) {
  const [auth, setAuth] = useState(() => (initialAuth !== undefined ? initialAuth : readStoredAuth()));

  // Keep the centralized HTTP client synchronously wired to the active JWT.
  setAuthTokenProvider(() => auth?.accessToken ?? null);

  useEffect(() => {
    setAuthTokenProvider(() => auth?.accessToken ?? null);
    writeStoredAuth(auth);
  }, [auth]);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) setAuth(readStoredAuth());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = useCallback(async (username, password) => {
    const res = await api.post('/auth/login', { username, password });
    if (res.ok) {
      const next = {
        accessToken: res.body.accessToken,
        refreshToken: res.body.refreshToken,
        user: res.body.user,
      };
      setAuthTokenProvider(() => next.accessToken);
      setAuth(next);
    }
    return res;
  }, []);

  const logout = useCallback(() => {
    setAuthTokenProvider(() => null);
    setAuth(null);
  }, []);

  const user = auth?.user ?? null;
  const isAuthenticated = Boolean(auth?.accessToken && user);
  const hasRole = useCallback((...roles) => Boolean(user && roles.includes(user.role)), [user]);

  const value = {
    auth,
    user,
    isAuthenticated,
    hasRole,
    login,
    logout,
    setAuth,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
