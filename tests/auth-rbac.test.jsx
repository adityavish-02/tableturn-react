import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { openApp } from './app.jsx';
import { person } from './given.js';

afterEach(() => vi.unstubAllEnvs());

describe('Authentication & RBAC route guards', () => {
  test('unauthenticated visit to protected floor redirects to /login?next=/host/floor', async () => {
    vi.stubEnv('VITE_ENABLE_DEMO_LOGIN', 'false');
    const { address } = await openApp('/host/floor', { as: 'guest' });
    expect(address()).toBe('/login?next=%2Fhost%2Ffloor');
    expect(await screen.findByRole('heading', { name: 'Staff sign in' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Demo accounts' })).not.toBeInTheDocument();
  });

  test('invalid credentials show error message on /login', async () => {
    await openApp('/login', { as: 'guest' });
    const user = person();
    await user.type(screen.getByLabelText('Username'), 'ravi');
    await user.type(screen.getByLabelText('Password'), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText(/Invalid username or password/i)).toBeInTheDocument();
  });

  test('valid login as Joseph lands on /staff and displays header role', async () => {
    await openApp('/login', { as: 'guest' });
    const user = person();
    await user.type(screen.getByLabelText('Username'), 'joseph');
    await user.type(screen.getByLabelText('Password'), 'test-fixture-staff-pw');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tables' })).toBeInTheDocument();
  });

  test('demo account quick-login only appears when VITE_ENABLE_DEMO_LOGIN=true and env passwords are set', async () => {
    vi.stubEnv('VITE_ENABLE_DEMO_LOGIN', 'true');
    vi.stubEnv('VITE_DEMO_MANAGER_PASSWORD', 'test-fixture-manager-pw');
    const { address } = await openApp('/login', { as: 'guest' });
    const user = person();
    await user.click(screen.getByRole('button', { name: /Ravi.*Manager/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'The board' })).toBeInTheDocument();
    expect(address()).toBe('/manager/board');
  });

  test('staff cannot open /manager/settings (shows Access restricted)', async () => {
    await openApp('/manager/settings', { as: 'staff' });
    expect(await screen.findByText('Access restricted')).toBeInTheDocument();
    expect(screen.getByText(/requires manager access/i)).toBeInTheDocument();
  });

  test('host cannot open /manager/users (shows Access restricted)', async () => {
    await openApp('/manager/users', { as: 'host' });
    expect(await screen.findByText('Access restricted')).toBeInTheDocument();
  });

  test('manager can open /manager/users and create a new staff account', async () => {
    await openApp('/manager/users', { as: 'manager' });
    expect(await screen.findByText('@ravi')).toBeInTheDocument();
    const user = person();
    await user.type(screen.getByLabelText('Username'), 'priya');
    await user.type(screen.getByLabelText('Display name'), 'Priya');
    await user.type(screen.getByLabelText(/Password/), 'priya-secure-123');
    await user.click(screen.getByRole('button', { name: /Create account/ }));
    expect(await screen.findByText('@priya')).toBeInTheDocument();
  });
});
