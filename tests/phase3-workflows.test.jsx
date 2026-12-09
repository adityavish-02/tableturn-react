import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { openApp } from './app.jsx';
import { join, person } from './given.js';

describe('Phase 3 · Complete Workflows', () => {
  test('waitlist supports notes, editing a waiting party, and cancelling from the queue', async () => {
    const { user } = await (async () => {
      const app = await openApp('/host/waitlist');
      return { ...app, user: person() };
    })();

    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Deshmukh');
    await user.type(screen.getByRole('textbox', { name: /Notes/ }), 'High chair');
    await user.click(screen.getByRole('button', { name: 'Add to the list' }));

    await user.click(await screen.findByRole('button', { name: /W001.*Deshmukh party/ }));
    expect(await screen.findByText(/Guest code:/, {}, { timeout: 2500 })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'OK, next party' }));

    const list = await screen.findByRole('region', { name: /^On the list now/ });
    expect(within(list).getByText('High chair')).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: 'Edit' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit W001' });
    const notesInput = within(dialog).getByLabelText('Notes');
    await user.clear(notesInput);
    await user.type(notesInput, 'Window table');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await within(list).findByText('Window table')).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Nobody is waiting')).toBeInTheDocument();
  });

  test('guest can look up status by unguessable guest code without logging in', async () => {
    let created;
    await openApp('/guest', {
      as: 'guest',
      before: async (api) => {
        created = await join(api, 'Apte', 2);
      },
    });
    const user = person();
    await user.type(screen.getByLabelText('Enter your party code'), created.guestCode);
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    expect(await screen.findByText('Party W001')).toBeInTheDocument();
    expect(screen.getByText(/Estimated remaining wait:/)).toBeInTheDocument();
  });

  test('host can assign a table then confirm seated, and manager can inspect event history & settings', async () => {
    await openApp('/host/floor', {
      before: (api) => join(api, 'Joshi', 2),
    });
    const user = person();
    await user.click(await screen.findByRole('button', { name: /^Table T01,/ }));
    const drawer = screen.getByRole('dialog');
    await user.click(await within(drawer).findByRole('button', { name: 'Assign' }));
    expect(await within(drawer).findByText(/W001 assigned to T01/)).toBeInTheDocument();
    await user.click(await within(drawer).findByRole('button', { name: 'Confirm seated' }));
    expect(await within(drawer).findByText(/W001 seated at T01/)).toBeInTheDocument();
    await user.keyboard('{Escape}');

    // Navigate to Manager -> Event history & Settings
    await openApp('/manager/events');
    expect(await screen.findByRole('heading', { level: 1, name: 'Event history' })).toBeInTheDocument();
    await openApp('/manager/settings');
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    const quoteInput = await screen.findByLabelText('Default quoted wait (minutes)');
    await user.clear(quoteInput);
    await user.type(quoteInput, '30');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Settings updated in database.')).toBeInTheDocument();
  });
});
