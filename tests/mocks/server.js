import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMockBackend } from './backend.js';

let backend = createMockBackend();

export function resetMockBackend() {
  backend = createMockBackend();
  return backend;
}

const BASE = 'http://localhost:8001';

function respond(res) {
  return HttpResponse.json(res.body, { status: res.status, headers: res.headers });
}

function authError(status, title, detail) {
  return respond({
    status,
    body: {
      type: status === 401 ? '/errors/unauthorized' : '/errors/forbidden',
      code: status === 401 ? 'unauthorized' : 'forbidden',
      title,
      status,
      detail,
      message: detail,
      field_errors: [],
      request_id: 'test-req-auth',
    },
  });
}

function requireRole(request, roles) {
  const user = backend.authenticate(request.headers.get('authorization'));
  if (!user) return { error: authError(401, 'Authentication required', 'Valid bearer token is required.') };
  if (!roles.includes(user.role)) return { error: authError(403, 'Insufficient permissions', `Role '${user.role}' cannot access this resource.`) };
  return { user };
}

const OPS_ROLES = ['host', 'staff', 'manager'];
const MANAGER_ROLES = ['manager'];

export const handlers = [
  http.get(`${BASE}/public/summary`, () => respond(backend.publicSummary())),
  http.post(`${BASE}/auth/login`, async ({ request }) => respond(backend.login(await request.json()))),
  http.post(`${BASE}/auth/refresh`, async ({ request }) => respond(backend.refresh(await request.json()))),
  http.get(`${BASE}/auth/me`, ({ request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    const { password: _, ...safeUser } = auth.user;
    return respond({ status: 200, body: safeUser });
  }),
  http.get(`${BASE}/users`, ({ request }) => {
    const auth = requireRole(request, MANAGER_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.listUsers());
  }),
  http.post(`${BASE}/users`, async ({ request }) => {
    const auth = requireRole(request, MANAGER_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.createUser(await request.json()));
  }),
  http.patch(`${BASE}/users/:userId`, async ({ params, request }) => {
    const auth = requireRole(request, MANAGER_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.patchUser(params.userId, await request.json()));
  }),
  http.get(`${BASE}/settings`, ({ request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.getSettings());
  }),
  http.patch(`${BASE}/settings`, async ({ request }) => {
    const auth = requireRole(request, MANAGER_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.patchSettings(await request.json()));
  }),
  http.get(`${BASE}/branches/:branch/tables`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    const url = new URL(request.url);
    return respond(backend.listTables(params.branch, url.searchParams));
  }),
  http.get(`${BASE}/branches/:branch/tables/:no`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.getTable(params.branch, params.no));
  }),
  http.post(`${BASE}/waitlist`, async ({ request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.joinWaitlist(await request.json()));
  }),
  http.get(`${BASE}/parties`, ({ request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    const url = new URL(request.url);
    return respond(backend.listParties(url.searchParams));
  }),
  http.get(`${BASE}/parties/:partyId`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.getParty(params.partyId));
  }),
  http.patch(`${BASE}/parties/:partyId`, async ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.editParty(params.partyId, await request.json()));
  }),
  http.post(`${BASE}/parties/:partyId/cancel`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.removeParty(params.partyId, 'cancel'));
  }),
  http.post(`${BASE}/parties/:partyId/no-show`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.removeParty(params.partyId, 'no_show'));
  }),
  http.get(`${BASE}/guest/:code`, ({ params }) => respond(backend.getPartyByCode(params.code))),
  http.post(`${BASE}/seatings`, async ({ request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.seatParty(await request.json()));
  }),
  http.post(`${BASE}/seatings/assign`, async ({ request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.assignParty(await request.json()));
  }),
  http.post(`${BASE}/seatings/:seatingId/seat`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.confirmSeat(params.seatingId));
  }),
  http.post(`${BASE}/seatings/:seatingId/leave`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.leaveSeating(params.seatingId));
  }),
  http.post(`${BASE}/seatings/:seatingId/clear`, ({ params, request }) => {
    const auth = requireRole(request, OPS_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.clearSeating(params.seatingId));
  }),
  http.get(`${BASE}/events`, ({ request }) => {
    const auth = requireRole(request, MANAGER_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.listEvents(new URL(request.url).searchParams));
  }),
  http.get(`${BASE}/analytics/summary`, ({ request }) => {
    const auth = requireRole(request, MANAGER_ROLES);
    if (auth.error) return auth.error;
    return respond(backend.analyticsSummary());
  }),
];

export const server = setupServer(...handlers);
