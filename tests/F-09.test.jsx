import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAuthTokenProvider } from '../src/api/client.js';
import { openApp } from './app.jsx';
import { FRI_1940, MINUTE, clear, clockAt, jump, join, leave, person, seat, twentySecondsPass } from './given.js';
import { reading } from './look.js';

async function asStaffAction(fn) {
  setAuthTokenProvider(() => 'mock-token-ravi');
  try {
    return await fn();
  } finally {
    setAuthTokenProvider(null);
  }
}

/** The Kulkarnis (6) join at 19:40 and the clock moves on by `minutes`; the guest opens My wait by their guest code. */
async function kulkarniWaiting(minutes, more) {
  clockAt(FRI_1940);
  let guestCode = '';
  const app = await openApp('/guest', {
    as: 'guest',
    before: async (api) => {
      const joined = await join(api, 'Kulkarni', 6);
      guestCode = joined.guestCode;
      if (more) await more(api);
      jump(minutes * MINUTE);
    },
  });
  const user = person();
  await user.type(screen.getByLabelText('Enter your party code'), guestCode);
  await user.click(screen.getByRole('button', { name: 'Check status' }));
  await screen.findByText('Party W001');
  return { ...app, user, guestCode };
}

afterEach(() => vi.useRealTimers());

describe("F-09 · The guest's own screen", () => {
  test('without a code, /guest asks for a party code without listing other guests', async () => {
    await openApp('/guest', {
      as: 'guest',
      before: async (api) => {
        await join(api, 'Kulkarni', 6);
        await join(api, 'Shah', 2);
      },
    });
    expect(screen.getByText("Kothari's · your table")).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'My wait' })).toBeInTheDocument();
    expect(screen.getByLabelText('Enter your party code')).toBeInTheDocument();
    expect(screen.queryByText('Kulkarni')).not.toBeInTheDocument();
    expect(screen.queryByText('Shah')).not.toBeInTheDocument();
  });

  test('direct link /guest?code=<code> loads that party immediately without logging in', async () => {
    let created;
    await openApp('/guest', {
      as: 'guest',
      before: async (api) => {
        created = await join(api, 'Iyer', 1);
      },
    });
    const user = person();
    await user.type(screen.getByLabelText('Enter your party code'), created.guestCode);
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    expect(await screen.findByText('Party W001')).toBeInTheDocument();
    expect(screen.getByText('Iyer · 1 cover')).toBeInTheDocument();
  });

  test('unknown guest code shows an error instead of leaking party state', async () => {
    await openApp('/guest?code=BADCODE1', { as: 'guest' });
    expect(await screen.findByText('No such party')).toBeInTheDocument();
  });

  test('while waiting the card reads "40 min quoted", "Waiting 12 min so far · joined at 19:40" and estimated wait', async () => {
    await kulkarniWaiting(12);
    expect(screen.getByText(reading('Place', '1'))).toBeInTheDocument();
    expect(screen.getByText(reading('40', 'min quoted'))).toBeInTheDocument();
    expect(screen.getByText(/Estimated remaining wait:/)).toBeInTheDocument();
    expect(screen.getByText(reading('Waiting', '12 min', 'so far · joined at 19:40'))).toBeInTheDocument();
    expect(screen.getByText('Meera will call Kulkarni when a table is ready.')).toBeInTheDocument();
    expect(screen.queryByText(/past the quote/)).not.toBeInTheDocument();
  });

  test('past the quote the line adds "5 min past the quote"', async () => {
    await kulkarniWaiting(45);
    expect(screen.getByText(reading('Waiting', '45 min', 'so far · joined at 19:40', '·', '5 min past the quote'))).toBeInTheDocument();
  });

  test('as minutes pass, the waiting minutes grow on their own every 20 seconds', async () => {
    clockAt(FRI_1940);
    let created;
    await openApp('/guest', {
      as: 'guest',
      before: async (api) => {
        created = await join(api, 'Kulkarni', 6);
        jump(12 * MINUTE + 50 * 1000);
      },
    });
    const user = person();
    await user.type(screen.getByLabelText('Enter your party code'), created.guestCode);
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    expect(await screen.findByText(reading('Waiting', '12 min', 'so far · joined at 19:40'))).toBeInTheDocument();
    await twentySecondsPass();
    expect(screen.getByText(reading('Waiting', '13 min', 'so far · joined at 19:40'))).toBeInTheDocument();
  });

  test('once Meera seats the party, the card shows "Quoted" 40 min, "Waited" 14 min and "Table" T19, and the minutes stop', async () => {
    const { api } = await kulkarniWaiting(14);
    await asStaffAction(() => seat(api, 'W001', 'T19'));
    await twentySecondsPass();
    expect(screen.getByText(reading('Quoted', '40 min'))).toBeInTheDocument();
    expect(screen.getByText(reading('Waited', '14 min'))).toBeInTheDocument();
    expect(screen.getByText(reading('Table', 'T19'))).toBeInTheDocument();
    expect(screen.getByText('Enjoy your meal. The wait was stamped when you sat down and never changes after.')).toBeInTheDocument();
    expect(screen.queryByText(/so far/)).not.toBeInTheDocument();
    jump(10 * MINUTE);
    await twentySecondsPass();
    expect(screen.getByText(reading('Waited', '14 min'))).toBeInTheDocument();
  });

  test('once the party has left, and once its table is cleared, the foot says "Thanks for coming to Kothari\'s."', async () => {
    const { api } = await kulkarniWaiting(14, async (a) => {
      await seat(a, 'W001', 'T19');
      await leave(a, 'T19');
    });
    expect(screen.getByText("Thanks for coming to Kothari's.")).toBeInTheDocument();
    await asStaffAction(() => clear(api, 'T19'));
    await twentySecondsPass();
    expect(screen.getByText("Thanks for coming to Kothari's.")).toBeInTheDocument();
    expect(screen.getByText(reading('Table', 'T19'))).toBeInTheDocument();
  });
});
