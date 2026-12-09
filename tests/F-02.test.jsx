import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { openApp } from './app.jsx';
import { FRI_1940, clockAt, join, person, seat, twentySecondsPass } from './given.js';

const twoParties = async (api) => {
  await join(api, 'Kulkarni', 6);
  await join(api, 'Shah', 2);
};

afterEach(() => vi.useRealTimers());

describe('F-02 · Navigation, session header & tabs', () => {
  test("every page has the TableTurn mark with 'Kothari's · Baner', and clicking it opens the welcome page", async () => {
    const { address } = await openApp('/staff', { as: 'staff' });
    const home = screen.getByRole('link', { name: 'TableTurn home' });
    expect(within(home).getByText('TableTurn')).toBeInTheDocument();
    expect(within(home).getByText("Kothari's · Baner")).toBeInTheDocument();
    await person().click(home);
    expect(address()).toBe('/');
  });

  test('when unauthenticated on the welcome page, header shows Guest lookup and Sign in without Sign out', async () => {
    await openApp('/', { as: 'guest' });
    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'TableTurn home' })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Guest lookup' })).toBeInTheDocument();
    expect(within(header).getByRole('link', { name: 'Sign in' })).toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
  });

  test('when signed in as Joseph on /staff, the header shows Joseph, staff, dark mode toggle, and Sign out', async () => {
    const { address } = await openApp('/staff', { as: 'staff' });
    expect(screen.getByText('Joseph')).toBeInTheDocument();
    expect(screen.getByText('staff')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch to dark theme' })).toBeInTheDocument();
    await person().click(screen.getByRole('button', { name: 'Sign out' }));
    expect(address()).toMatch(/^\/login/);
  });

  test("on Meera's floor the tabs 'The floor' and 'Waitlist' sit beside the title, and Waitlist opens", async () => {
    const { address } = await openApp('/host/floor', { as: 'host' });
    expect(screen.getByRole('link', { name: /^The floor/, current: 'page' })).toBeInTheDocument();
    const waitlist = screen.getByRole('link', { name: /^Waitlist/, current: false });
    await person().click(waitlist);
    expect(address()).toBe('/host/waitlist');
    expect(screen.getByRole('link', { name: /^Waitlist/, current: 'page' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^The floor/, current: false })).toBeInTheDocument();
  });

  test("on the Waitlist page the tab 'The floor' opens the floor", async () => {
    const { address } = await openApp('/host/waitlist', { as: 'host' });
    await person().click(screen.getByRole('link', { name: /^The floor/ }));
    expect(address()).toBe('/host/floor');
  });

  test('with three parties waiting the Waitlist tab carries a badge with 3', async () => {
    await openApp('/host/floor', {
      as: 'host',
      before: async (api) => {
        await twoParties(api);
        await join(api, 'Mehta', 4);
      },
    });
    const tab = screen.getByRole('link', { name: /^Waitlist/ });
    expect(await within(tab).findByText('3')).toBeInTheDocument();
  });

  test('with nobody waiting the Waitlist tab has no badge', async () => {
    await openApp('/host/waitlist', {
      as: 'host',
      before: async (api) => {
        await join(api, 'Kulkarni', 6);
        await seat(api, 'W001', 'T19');
      },
    });
    await screen.findByRole('link', { name: /^The floor/ });
    expect(screen.getByRole('link', { name: /^Waitlist/ })).toHaveAccessibleName('Waitlist');
  });

  test('the Waitlist badge changes as parties join or are seated, with no reload', async () => {
    clockAt(FRI_1940);
    const { api } = await openApp('/host/floor', { as: 'host', before: twoParties });
    const tab = screen.getByRole('link', { name: /^Waitlist/ });
    expect(await within(tab).findByText('2')).toBeInTheDocument();
    await join(api, 'Mehta', 4);
    await twentySecondsPass();
    expect(within(tab).getByText('3')).toBeInTheDocument();
    await seat(api, 'W001', 'T19');
    await seat(api, 'W002', 'T01');
    await twentySecondsPass();
    expect(within(tab).getByText('1')).toBeInTheDocument();
  });

  test('/host leads to /host/floor', async () => {
    const { address } = await openApp('/host', { as: 'host' });
    expect(address()).toBe('/host/floor');
    expect(screen.getByText('Meera')).toBeInTheDocument();
  });

  test('/manager leads to /manager/board', async () => {
    const { address } = await openApp('/manager', { as: 'manager' });
    expect(address()).toBe('/manager/board');
    expect(screen.getByText('Ravi')).toBeInTheDocument();
  });

  test('an unknown path such as /kitchen opens the welcome page at /', async () => {
    const { address } = await openApp('/kitchen', { as: 'guest' });
    expect(address()).toBe('/');
    expect(screen.getByRole('link', { name: 'TableTurn home' })).toBeInTheDocument();
  });
});
