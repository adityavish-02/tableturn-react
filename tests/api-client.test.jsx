import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { api, setAuthTokenProvider } from '../src/api/client.js';
import { openApp } from './app.jsx';
import { person } from './given.js';
import { server } from './mocks/server.js';

describe('Centralized API client & resilience states', () => {
  test('injects Bearer token header when auth token provider is set', async () => {
    let seenAuth = null;
    server.use(
      http.get('http://localhost:8080/settings', ({ request }) => {
        seenAuth = request.headers.get('authorization');
        return HttpResponse.json({ default_quote_minutes: 40, small_party_upgrade: 'when_nobody_larger_waits', max_covers: 6 });
      }),
    );
    setAuthTokenProvider(() => 'tok-123');
    try {
      const res = await api.get('/settings');
      expect(res.ok).toBe(true);
      expect(res.body.maxCovers).toBe(6);
      expect(seenAuth).toBe('Bearer tok-123');
    } finally {
      setAuthTokenProvider(null);
    }
  });

  test('normalizes network failure into Backend unreachable and recovers on Retry', async () => {
    let fail = true;
    server.use(
      http.get('http://localhost:8080/branches/Baner/tables', () => {
        if (fail) return HttpResponse.error();
        return HttpResponse.json({ branch: 'Baner', free: 1, tables: [{ no: 'T01', seats: 2, section: 'Window', state: 'free' }] });
      }),
    );

    await openApp('/host/floor');
    expect(await screen.findByText('Backend unreachable')).toBeInTheDocument();
    const retry = screen.getByRole('button', { name: 'Retry connection' });
    fail = false;
    await person().click(retry);
    expect(await screen.findByRole('button', { name: 'Table T01, 2 seats, free' })).toBeInTheDocument();
  });

  test('normalizes validation error field names from snake_case to camelCase', async () => {
    server.use(
      http.post('http://localhost:8080/seatings', () =>
        HttpResponse.json(
          {
            type: '/errors/validation',
            code: 'validation',
            title: 'The request body is not valid',
            status: 422,
            detail: '1 field(s) failed validation',
            message: '1 field(s) failed validation',
            field_errors: [{ field: 'party_id', message: 'Field required' }],
            request_id: 'abc123',
          },
          { status: 422 },
        ),
      ),
    );
    const res = await api.post('/seatings', { partyId: '', table: 'T01' });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(422);
    expect(res.body.fieldErrors[0].field).toBe('partyId');
    expect(res.body.requestId).toBe('abc123');
  });
});
