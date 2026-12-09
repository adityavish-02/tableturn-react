import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { getApiBaseUrl } from '../api/client.js';

const STAFF_INVALIDATE_KEYS = [
  ['publicSummary'],
  ['floor'],
  ['table'],
  ['parties'],
  ['party'],
  ['events'],
  ['analytics'],
  ['settings'],
  ['users'],
];

const GUEST_EVENT_TYPES = [
  'message',
  'joined',
  'assigned',
  'seated',
  'left',
  'cleared',
  'edited',
  'cancelled',
  'no_show',
  'queue_updated',
  'settings_changed',
];

/**
 * Subscribe to a Server-Sent Events endpoint with exponential backoff reconnect and
 * full query invalidation on reconnect or event arrival.
 *
 * Returns `'live' | 'reconnecting' | 'offline' | null`.
 */
export function useRealtimeSync({ path, enabled = true, queryKeysToInvalidate = STAFF_INVALIDATE_KEYS }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState(null);
  const hadDroppedRef = useRef(false);
  const keysRef = useRef(queryKeysToInvalidate);
  useEffect(() => {
    keysRef.current = queryKeysToInvalidate;
  }, [queryKeysToInvalidate]);

  const canConnect = enabled && Boolean(path) && typeof EventSource !== 'undefined';

  useEffect(() => {
    if (!canConnect) return undefined;

    let stopped = false;
    let source = null;
    let retryTimer = null;
    let attempt = 0;

    function invalidateAll() {
      for (const key of keysRef.current) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    }

    function connect() {
      if (stopped) return;
      const fullUrl = `${getApiBaseUrl()}${path}`;
      source = new EventSource(fullUrl);

      source.onopen = () => {
        if (stopped) return;
        const reconnected = hadDroppedRef.current;
        hadDroppedRef.current = false;
        attempt = 0;
        setStatus('live');
        if (reconnected) {
          invalidateAll();
        }
      };

      const onEvent = () => {
        if (!stopped) invalidateAll();
      };

      source.addEventListener('floor_changed', onEvent);
      for (const evt of GUEST_EVENT_TYPES) {
        source.addEventListener(evt, onEvent);
      }

      source.onerror = () => {
        if (stopped) return;
        source?.close();
        source = null;
        hadDroppedRef.current = true;
        attempt += 1;
        setStatus(
          attempt >= 3 || (typeof navigator !== 'undefined' && navigator.onLine === false)
            ? 'offline'
            : 'reconnecting',
        );
        const delayMs = Math.min(15_000, 1000 * 2 ** (attempt - 1));
        retryTimer = setTimeout(connect, delayMs);
      };
    }

    connect();

    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (source) source.close();
      hadDroppedRef.current = false;
      setStatus(null);
    };
  }, [canConnect, path, queryClient]);

  if (!canConnect) return null;
  return status ?? 'reconnecting';
}
