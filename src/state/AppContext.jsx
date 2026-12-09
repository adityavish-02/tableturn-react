import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/client.js';
import { useParties } from '../hooks/useTableTurn.js';

const AppContext = createContext(null);

export function createAppQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) =>
          import.meta.env?.MODE === 'test' ? false : Boolean(error?.networkError) && failureCount < 1,
        refetchOnWindowFocus: false,
        staleTime: 2_000,
      },
    },
  });
}

function AppStateInner({ children }) {
  const [tick, setTick] = useState(0);
  const [guestParty, setGuestParty] = useState(null);
  const queryClient = useQueryClient();

  // Keep live minutes ("seated for", "waiting so far") ticking every 20s.
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 20_000);
    return () => clearInterval(timer);
  }, []);

  const now = Date.now();

  /** Execute a mutating POST and invalidate affected queries on 2xx. */
  async function post(path, body) {
    const answer = await api.post(path, body);
    if (answer.ok) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['floor'] }),
        queryClient.invalidateQueries({ queryKey: ['table'] }),
        queryClient.invalidateQueries({ queryKey: ['parties'] }),
        queryClient.invalidateQueries({ queryKey: ['party'] }),
      ]);
    }
    return answer;
  }

  /** Execute a mutating PATCH and invalidate affected queries on 2xx. */
  async function patch(path, body) {
    const answer = await api.patch(path, body);
    if (answer.ok) {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['floor'] }),
        queryClient.invalidateQueries({ queryKey: ['table'] }),
        queryClient.invalidateQueries({ queryKey: ['parties'] }),
        queryClient.invalidateQueries({ queryKey: ['party'] }),
        queryClient.invalidateQueries({ queryKey: ['settings'] }),
      ]);
    }
    return answer;
  }

  const value = { now, tick, guestParty, setGuestParty, post, patch };
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function AppProvider({ children }) {
  const queryClient = useMemo(() => createAppQueryClient(), []);
  return (
    <QueryClientProvider client={queryClient}>
      <AppStateInner>{children}</AppStateInner>
    </QueryClientProvider>
  );
}

export function useApp() {
  return useContext(AppContext);
}

/** Tonight's parties, newest first. Null until loaded or on error. */
export function usePartyList() {
  const q = useParties();
  return q.data?.parties ?? null;
}

/** Full party records (events included), newest first. Null until loaded. */
export function usePartyRecords() {
  const q = useParties();
  return q.data?.parties ?? null;
}
