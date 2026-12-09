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
  http.patch(`${BASE}/settings`, async ({ request }) => respond(backend.patchSettings(await request.json()))),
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
  http.patch(`${BASE}/parties/:partyId`, async ({ params, request }) => respond(backend.editParty(params.partyId, await request.json()))),
  http.post(`${BASE}/parties/:partyId/cancel`, ({ params }) => respond(backend.removeParty(params.partyId, 'cancel'))),
  http.post(`${BASE}/parties/:partyId/no-show`, ({ params }) => respond(backend.removeParty(params.partyId, 'no_show'))),
  http.get(`${BASE}/guest/:code`, ({ params }) => respond(backend.getPartyByCode(params.code))),
  http.post(`${BASE}/seatings`, async ({ request }) => respond(backend.seatParty(await request.json()))),
  http.post(`${BASE}/seatings/assign`, async ({ request }) => respond(backend.assignParty(await request.json()))),
  http.post(`${BASE}/seatings/:seatingId/seat`, ({ params }) => respond(backend.confirmSeat(params.seatingId))),
  http.post(`${BASE}/seatings/:seatingId/leave`, ({ params }) => respond(backend.leaveSeating(params.seatingId))),
  http.post(`${BASE}/seatings/:seatingId/clear`, ({ params }) => respond(backend.clearSeating(params.seatingId))),
  http.get(`${BASE}/events`, ({ request }) => respond(backend.listEvents(new URL(request.url).searchParams))),
  http.get(`${BASE}/analytics/summary`, () => respond(backend.analyticsSummary())),
];

export const server = setupServer(...handlers);
