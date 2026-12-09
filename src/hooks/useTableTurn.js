import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../api/client.js';
import { BRANCH } from '../data/restaurant.js';

export const queryKeys = {
  settings: ['settings'],
  floor: (section = '', state = '') => ['floor', BRANCH.code, section, state],
  table: (no) => ['table', BRANCH.code, no],
  parties: (filters = {}) => ['parties', filters],
  party: (id) => ['party', id],
};

const POLL_MS = 20_000;

async function fetchOrThrow(path) {
  return unwrap(await api.get(path));
}

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => fetchOrThrow('/settings'),
    staleTime: 60_000,
  });
}

export function useFloor({ section = '', state = '' } = {}) {
  const query = new URLSearchParams();
  if (section) query.set('section', section);
  if (state) query.set('state', state);
  const qs = query.toString();
  const path = `/branches/${BRANCH.code}/tables${qs ? `?${qs}` : ''}`;

  return useQuery({
    queryKey: queryKeys.floor(section, state),
    queryFn: () => fetchOrThrow(path),
    refetchInterval: POLL_MS,
  });
}

export function useTable(no) {
  return useQuery({
    queryKey: queryKeys.table(no),
    queryFn: () => fetchOrThrow(`/branches/${BRANCH.code}/tables/${encodeURIComponent(no)}`),
    enabled: Boolean(no),
    refetchInterval: POLL_MS,
  });
}

export function useParties({ state, search, limit, offset } = {}) {
  const query = new URLSearchParams();
  if (state) query.set('state', state);
  if (search) query.set('search', search);
  if (limit !== undefined) query.set('limit', String(limit));
  if (offset !== undefined) query.set('offset', String(offset));
  const qs = query.toString();
  const path = `/parties${qs ? `?${qs}` : ''}`;

  return useQuery({
    queryKey: queryKeys.parties({ state: state ?? '', search: search ?? '', limit, offset }),
    queryFn: () => fetchOrThrow(path),
    refetchInterval: POLL_MS,
  });
}

export function useParty(id) {
  return useQuery({
    queryKey: queryKeys.party(id),
    queryFn: () => fetchOrThrow(`/parties/${encodeURIComponent(id)}`),
    enabled: Boolean(id),
    refetchInterval: POLL_MS,
  });
}

export function useInvalidateTableTurn() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['floor'] });
    qc.invalidateQueries({ queryKey: ['table'] });
    qc.invalidateQueries({ queryKey: ['parties'] });
    qc.invalidateQueries({ queryKey: ['party'] });
  };
}

export function usePostAction() {
  const invalidate = useInvalidateTableTurn();
  return useMutation({
    mutationFn: async ({ path, body }) => api.post(path, body),
    onSuccess: (answer) => {
      if (answer?.ok) invalidate();
    },
  });
}
