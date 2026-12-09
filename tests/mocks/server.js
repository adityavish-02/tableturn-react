import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createMockBackend } from './backend.js';

let backend = createMockBackend();

export function resetMockBackend() {
  backend = createMockBackend();
  return backend;
}

const BASE = 'http://localhost:8080';

function respond(res) {
  return HttpResponse.json(res.body, { status: res.status, headers: res.headers });
}

export const handlers = [
  http.get(`${BASE}/settings`, () => respond(backend.getSettings())),
  http.get(`${BASE}/branches/:branch/tables`, ({ params, request }) => {
    const url = new URL(request.url);
    return respond(backend.listTables(params.branch, url.searchParams));
  }),
  http.get(`${BASE}/branches/:branch/tables/:no`, ({ params }) => respond(backend.getTable(params.branch, params.no))),
  http.post(`${BASE}/waitlist`, async ({ request }) => respond(backend.joinWaitlist(await request.json()))),
  http.get(`${BASE}/parties`, ({ request }) => {
    const url = new URL(request.url);
    return respond(backend.listParties(url.searchParams));
  }),
  http.get(`${BASE}/parties/:partyId`, ({ params }) => respond(backend.getParty(params.partyId))),
  http.post(`${BASE}/seatings`, async ({ request }) => respond(backend.seatParty(await request.json()))),
  http.post(`${BASE}/seatings/:seatingId/leave`, ({ params }) => respond(backend.leaveSeating(params.seatingId))),
  http.post(`${BASE}/seatings/:seatingId/clear`, ({ params }) => respond(backend.clearSeating(params.seatingId))),
];

export const server = setupServer(...handlers);
