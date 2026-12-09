import { screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { describe, expect, test } from 'vitest';
import { openApp } from './app.jsx';
import { person } from './given.js';

describe('Accessibility & Theme tokens', () => {
  test.each([
    ['Welcome', '/', 'guest'],
    ['Login', '/login', 'guest'],
    ['Guest lookup', '/guest', 'guest'],
    ['Host floor', '/host/floor', 'host'],
    ['Host waitlist', '/host/waitlist', 'host'],
    ['Manager settings', '/manager/settings', 'manager'],
  ])('%s page passes axe accessibility checks', async (_label, path, as) => {
    const { container } = await openApp(path, { as });
    await screen.findAllByRole('heading');
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  test('dark mode button toggles document data-theme between light and dark', async () => {
    await openApp('/', { as: 'guest' });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    const toggle = screen.getByRole('button', { name: 'Switch to dark theme' });
    await person().click(toggle);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();
  });
});
