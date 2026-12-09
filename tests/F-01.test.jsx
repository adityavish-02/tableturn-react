import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { openApp } from './app.jsx';
import { join, leave, person, seat } from './given.js';
import { reading } from './look.js';

const teamCard = (name) => screen.getByRole('link', { name: new RegExp(`Sign in as ${name}`) });

describe('F-01 · The front door', () => {
  test("the welcome page names Kothari's and says what TableTurn is", async () => {
    await openApp('/', { as: 'guest' });
    expect(screen.getByText("Kothari's · Baner, Pune")).toBeInTheDocument();
    const heading = screen.getByRole('heading', { level: 1 });
    expect(within(heading).getByText('Twenty-two tables.')).toBeInTheDocument();
    expect(within(heading).getByText('No wipe-clean board.')).toBeInTheDocument();
    expect(screen.getByText(/^Every party gets a place in the queue and an honest wait/)).toBeInTheDocument();
  });

  test('on a fresh evening the public summary reads 22 tables, 22 free right now and 0 in use', async () => {
    await openApp('/', { as: 'guest' });
    expect(await screen.findByText(reading('22', 'free right now'))).toBeInTheDocument();
    expect(screen.getByText(reading('22', 'tables'))).toBeInTheDocument();
    expect(screen.getByText(reading('0', 'in use'))).toBeInTheDocument();
  });

  test('with one table seated and another waiting to be cleared, free right now shows 20 and in use shows 2', async () => {
    await openApp('/', {
      as: 'guest',
      before: async (api) => {
        await join(api, 'Kulkarni', 6);
        await join(api, 'Shah', 2);
        await seat(api, 'W001', 'T19');
        await seat(api, 'W002', 'T01');
        await leave(api, 'T01');
      },
    });
    expect(await screen.findByText(reading('20', 'free right now'))).toBeInTheDocument();
    expect(screen.getByText(reading('2', 'in use'))).toBeInTheDocument();
    expect(screen.getByText(reading('22', 'tables'))).toBeInTheDocument();
  });

  test('provides direct guest code lookup without revealing other parties on the list', async () => {
    const { address } = await openApp('/', { as: 'guest' });
    expect(screen.getByRole('heading', { name: 'Check your wait with your party code' })).toBeInTheDocument();
    await person().click(screen.getByRole('link', { name: /Check my wait/ }));
    expect(address()).toBe('/guest');
  });

  test('lists role-protected login cards for Meera, Joseph, and Ravi', async () => {
    await openApp('/', { as: 'guest' });
    expect(screen.getByRole('heading', { name: 'Restaurant team access' })).toBeInTheDocument();
    for (const [who, role] of [
      ['Meera', 'Host'],
      ['Joseph', 'Floor staff'],
      ['Ravi', 'Manager'],
    ]) {
      const link = teamCard(who);
      expect(within(link).getByText(who)).toBeInTheDocument();
      expect(within(link).getByText(role)).toBeInTheDocument();
    }
  });

  test('clicking "Sign in as Meera" opens /login with username=meera preselected', async () => {
    const { address } = await openApp('/', { as: 'guest' });
    await person().click(teamCard('Meera'));
    expect(address()).toBe('/login?username=meera');
  });

  test('clicking "Sign in as Joseph" opens /login?username=joseph', async () => {
    const { address } = await openApp('/', { as: 'guest' });
    await person().click(teamCard('Joseph'));
    expect(address()).toBe('/login?username=joseph');
  });

  test('clicking "Sign in as Ravi" opens /login?username=ravi', async () => {
    const { address } = await openApp('/', { as: 'guest' });
    await person().click(teamCard('Ravi'));
    expect(address()).toBe('/login?username=ravi');
  });
});
