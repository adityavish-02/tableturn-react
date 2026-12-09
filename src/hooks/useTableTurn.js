import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../api/client.js';
import { BRANCH } from '../data/restaurant.js';

export const queryKeys = {
  publicSummary: ['publicSummary'],
  settings: ['settings'],
  users: ['users'],
  floor: (section = '', state = '') => ['floor', BRANCH.code, section, state],
  table: (no) => ['table', BRANCH.code, no],
  parties: (filters = {}) => ['parties', filters],
  party: (id) => ['party', id],
  guest: (code) => ['guest', code],
  events: (filters = {}) => ['events', filters],
  analytics: (filters = {}) => ['analytics', filters],
};

const POLL_MS = 20_000;

async function fetchOrThrow(path) {
  return unwrap(await api.get(path));
}

export function usePublicSummary() {
  return useQuery({
    queryKey: queryKeys.publicSummary,
    queryFn: () => fetchOrThrow('/public/summary'),
    refetchInterval: POLL_MS,
  });
}

export function useUsers() {
  return useQuery({
    queryKey: queryKeys.users,
    queryFn: () => fetchOrThrow('/users'),
  });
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

export function useGuestByCode(code) {
  const clean = (code || '').trim().toUpperCase();
  return useQuery({
    queryKey: queryKeys.guest(clean),
    queryFn: () => fetchOrThrow(`/guest/${encodeURIComponent(clean)}`),
    enabled: Boolean(clean),
    refetchInterval: POLL_MS,
  });
}

export function useEvents({ kind, partyId, actor, from, to, limit = 25, offset = 0 } = {}) {
  const query = new URLSearchParams();
  if (kind) query.set('kind', kind);
  if (partyId) query.set('party_id', partyId);
  if (actor) query.set('actor', actor);
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  query.set('limit', String(limit));
  query.set('offset', String(offset));

  return useQuery({
    queryKey: queryKeys.events({ kind: kind ?? '', partyId: partyId ?? '', actor: actor ?? '', from: from ?? '', to: to ?? '', limit, offset }),
    queryFn: () => fetchOrThrow(`/events?${query.toString()}`),
    refetchInterval: POLL_MS,
  });
}

export function useAnalytics({ from, to } = {}) {
  const query = new URLSearchParams();
  if (from) query.set('from', from);
  if (to) query.set('to', to);
  const qs = query.toString();

  return useQuery({
    queryKey: queryKeys.analytics({ from: from ?? '', to: to ?? '' }),
    queryFn: () => fetchOrThrow(`/analytics/summary${qs ? `?${qs}` : ''}`),
    refetchInterval: POLL_MS,
  });
}

export function useInvalidateTableTurn() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['publicSummary'] });
    qc.invalidateQueries({ queryKey: ['floor'] });
    qc.invalidateQueries({ queryKey: ['table'] });
    qc.invalidateQueries({ queryKey: ['parties'] });
    qc.invalidateQueries({ queryKey: ['party'] });
    qc.invalidateQueries({ queryKey: ['guest'] });
    qc.invalidateQueries({ queryKey: ['events'] });
    qc.invalidateQueries({ queryKey: ['analytics'] });
    qc.invalidateQueries({ queryKey: ['settings'] });
    qc.invalidateQueries({ queryKey: ['users'] });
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
