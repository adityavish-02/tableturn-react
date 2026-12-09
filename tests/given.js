import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;

/** Friday 6 November 2026, 19:40 at Kothari's (India time). */
export const FRI_1940 = new Date('2026-11-06T19:40:00+05:30');

export function clockAt(when) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(when);
}

export async function wait(ms) {
  for (let left = ms; left > 0; left -= 100) await vi.advanceTimersByTimeAsync(Math.min(100, left));
}

export async function twentySecondsPass() {
  await wait(21_000);
}

export function jump(ms) {
  vi.setSystemTime(new Date(Date.now() + ms));
}

export function person() {
  return userEvent.setup({ advanceTimers: (ms) => (vi.isFakeTimers() ? vi.advanceTimersByTime(ms) : undefined) });
}

export async function join(api, name, covers, phone) {
  const { status, body } = await api.post('/waitlist', phone === undefined ? { name, covers } : { name, covers, phone });
  if (status !== 201) throw new Error(`the party was refused: ${JSON.stringify(body)}`);
  return body;
}

export async function seat(api, partyId, table) {
  const { status, body } = await api.post('/seatings', { partyId, table });
  if (status !== 201) throw new Error(`the seating was refused: ${JSON.stringify(body)}`);
  return body;
}

/** The seating now at a table (null when the table is free). */
async function seatingAt(api, table) {
  const { body } = await api.get(`/branches/Baner/tables/${table}`);
  return body.seatingId;
}

export async function leave(api, table) {
  const { status, body } = await api.post(`/seatings/${await seatingAt(api, table)}/leave`);
  if (status !== 200) throw new Error(`the leave was refused: ${JSON.stringify(body)}`);
  return body;
}

export async function clear(api, table) {
  const { status, body } = await api.post(`/seatings/${await seatingAt(api, table)}/clear`);
  if (status !== 200) throw new Error(`the clear was refused: ${JSON.stringify(body)}`);
  return body;
}

export function tablesFrom(first, last) {
  const a = Number(first.slice(1));
  const b = Number(last.slice(1));
  return Array.from({ length: b - a + 1 }, (_, i) => `T${String(a + i).padStart(2, '0')}`);
}
