import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { setAuthTokenProvider } from '../src/api/client.js';
import { openApp } from './app.jsx';
import { join } from './given.js';
import { reading } from './look.js';

class MockEventSource {
  static instances = [];

  constructor(url) {
    this.url = url;
    this.listeners = new Map();
    this.onopen = null;
    this.onerror = null;
    this.closed = false;
    MockEventSource.instances.push(this);
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }

  emitOpen() {
    this.onopen?.({});
  }

  emitEvent(type, data = {}) {
    const payload = { data: JSON.stringify(data) };
    for (const fn of this.listeners.get(type) ?? []) {
      fn(payload);
    }
  }

  emitError() {
    this.onerror?.(new Event('error'));
  }

  close() {
    this.closed = true;
  }
}

describe('Phase 5 · Real-time SSE sync & reconnect indicator', () => {
  const OriginalEventSource = globalThis.EventSource;

  afterEach(() => {
    MockEventSource.instances = [];
    globalThis.EventSource = OriginalEventSource;
    vi.useRealTimers();
    setAuthTokenProvider(null);
  });

  test('authenticated floor subscribes to /stream/staff, updates live on floor_changed, and tracks connection status', async () => {
    globalThis.EventSource = MockEventSource;
    vi.useFakeTimers({ shouldAdvanceTime: true });

    const { api } = await openApp('/host/floor', { as: 'host' });
    expect(await screen.findByText(reading('Free tables', '22'))).toBeInTheDocument();

    expect(MockEventSource.instances).toHaveLength(1);
    const es = MockEventSource.instances[0];
    expect(es.url).toContain('http://localhost:8001/stream/staff?token=mock-token-meera');

    // Initial state before open: Reconnecting…
    expect(screen.getByRole('status', { name: /Live sync reconnecting/i })).toBeInTheDocument();

    act(() => es.emitOpen());
    expect(screen.getByRole('status', { name: /Live sync live/i })).toHaveTextContent('Live');

    // Simulate another staff member joining out-of-band, then restore Meera's token provider before SSE invalidation refetches
    setAuthTokenProvider(() => 'mock-token-ravi');
    try {
      await join(api, 'Kulkarni', 6);
    } finally {
      setAuthTokenProvider(() => 'mock-token-meera');
    }

    act(() => es.emitEvent('floor_changed', { event: 'joined', party_id: 'W001' }));
    // Expect Waitlist tab badge updates immediately without reloading
    expect(await screen.findByRole('link', { name: /Waitlist 1/ })).toBeInTheDocument();

    // Simulate stream drop -> reconnecting, then backoff retry reconnects -> full resync
    act(() => es.emitError());
    expect(screen.getByRole('status', { name: /Live sync reconnecting/i })).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(MockEventSource.instances).toHaveLength(2);
    const es2 = MockEventSource.instances[1];
    act(() => es2.emitOpen());
    expect(screen.getByRole('status', { name: /Live sync live/i })).toHaveTextContent('Live');
  });

  test('guest page subscribes to scoped /stream/guest/<code> only after loading a valid party', async () => {
    globalThis.EventSource = MockEventSource;
    let created;
    await openApp('/guest', {
      as: 'guest',
      before: async (api) => {
        created = await join(api, 'Deshmukh', 4);
      },
    });
    // No stream opened before code lookup
    expect(MockEventSource.instances).toHaveLength(0);

    // Navigate directly with code
    MockEventSource.instances = [];
    await openApp(`/guest?code=${created.guestCode}`, {
      as: 'guest',
      before: async (api) => {
        created = await join(api, 'Deshmukh', 4);
      },
    });
    expect(await screen.findByText('Party W001')).toBeInTheDocument();
    expect(MockEventSource.instances).toHaveLength(1);
    expect(MockEventSource.instances[0].url).toBe(`http://localhost:8001/stream/guest/${created.guestCode}`);
  });
});
