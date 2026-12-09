import { render, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { resetMockBackend } from './mocks/server.js';
import { api } from '../src/api.js';
import { setAuthTokenProvider } from '../src/api/client.js';
import App from '../src/App.jsx';
import { ToastProvider } from '../src/components/Toast.jsx';
import { AppProvider } from '../src/state/AppContext.jsx';
import { AuthProvider } from '../src/state/AuthContext.jsx';

const ROLE_USERS = {
  host: { id: 1, username: 'meera', displayName: 'Meera', role: 'host', isActive: true },
  staff: { id: 2, username: 'joseph', displayName: 'Joseph', role: 'staff', isActive: true },
  manager: { id: 3, username: 'ravi', displayName: 'Ravi', role: 'manager', isActive: true },
};

export function authForRole(role) {
  if (!role || role === 'guest') return null;
  const user = ROLE_USERS[role];
  if (!user) return null;
  return {
    accessToken: `mock-token-${user.username}`,
    refreshToken: `mock-refresh-${user.username}`,
    user,
  };
}

function AddressBar({ onChange }) {
  const location = useLocation();
  onChange(location.pathname + location.search);
  return null;
}

export async function openApp(path = '/', { before, as = 'manager' } = {}) {
  resetMockBackend();
  window.localStorage.clear();
  if (before) {
    setAuthTokenProvider(() => 'mock-token-ravi');
    try {
      await before(api);
    } finally {
      setAuthTokenProvider(null);
    }
  }
  const initialAuth = authForRole(as);
  let current = path;
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AddressBar onChange={(where) => { current = where; }} />
      <AuthProvider initialAuth={initialAuth}>
        <ToastProvider>
          <AppProvider>
            <App />
          </AppProvider>
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
  return { ...view, on: within(view.container), api, address: () => current };
}

export async function openAnotherScreen(path, { as = 'manager' } = {}) {
  let current = path;
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AddressBar onChange={(where) => { current = where; }} />
      <AuthProvider initialAuth={authForRole(as)}>
        <ToastProvider>
          <AppProvider>
            <App />
          </AppProvider>
        </ToastProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
  return { ...within(view.container), address: () => current };
}
