import { render, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { resetMockBackend } from './mocks/server.js';
import { api } from '../src/api.js';
import App from '../src/App.jsx';
import { AppProvider } from '../src/state/AppContext.jsx';

function AddressBar({ onChange }) {
  const location = useLocation();
  onChange(location.pathname + location.search);
  return null;
}

export async function openApp(path = '/', { before } = {}) {
  resetMockBackend();
  if (before) await before(api);
  let current = path;
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AddressBar onChange={(where) => { current = where; }} />
      <AppProvider>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
  return { ...view, on: within(view.container), api, address: () => current };
}

export async function openAnotherScreen(path) {
  let current = path;
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <AddressBar onChange={(where) => { current = where; }} />
      <AppProvider>
        <App />
      </AppProvider>
    </MemoryRouter>,
  );
  return { ...within(view.container), address: () => current };
}
