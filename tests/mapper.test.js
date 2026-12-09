import { describe, expect, test } from 'vitest';
import { camelToSnake, snakeToCamel, toCamelKey, toSnakeKey } from '../src/api/mapper.js';

describe('API wire-format mapper (snake_case <-> camelCase)', () => {
  test('toCamelKey converts snake_case keys to camelCase', () => {
    expect(toCamelKey('party_id')).toBe('partyId');
    expect(toCamelKey('quoted_minutes')).toBe('quotedMinutes');
    expect(toCamelKey('must_seat_first')).toBe('mustSeatFirst');
    expect(toCamelKey('no')).toBe('no');
  });

  test('toSnakeKey converts camelCase keys to snake_case', () => {
    expect(toSnakeKey('partyId')).toBe('party_id');
    expect(toSnakeKey('quotedMinutes')).toBe('quoted_minutes');
    expect(toSnakeKey('mustSeatFirst')).toBe('must_seat_first');
    expect(toSnakeKey('no')).toBe('no');
  });

  test('snakeToCamel recursively converts nested objects and arrays while preserving primitives', () => {
    const backendPayload = {
      party_id: 'W001',
      quoted_minutes: 40,
      waited_minutes: null,
      events: [
        { at: '2026-11-06T14:10:00Z', kind: 'quoted', quoted_minutes: 40 },
        { at: '2026-11-06T14:24:00Z', kind: 'seated', table: 'T19', waited_minutes: 14 },
      ],
    };
    expect(snakeToCamel(backendPayload)).toEqual({
      partyId: 'W001',
      quotedMinutes: 40,
      waitedMinutes: null,
      events: [
        { at: '2026-11-06T14:10:00Z', kind: 'quoted', quotedMinutes: 40 },
        { at: '2026-11-06T14:24:00Z', kind: 'seated', table: 'T19', waitedMinutes: 14 },
      ],
    });
    expect(snakeToCamel(null)).toBeNull();
    expect(snakeToCamel(42)).toBe(42);
  });

  test('camelToSnake recursively converts outgoing request bodies', () => {
    const frontendPayload = {
      partyId: 'W001',
      table: 'T19',
      nestedMeta: { maxCovers: 6, smallPartyUpgrade: 'when_nobody_larger_waits' },
    };
    expect(camelToSnake(frontendPayload)).toEqual({
      party_id: 'W001',
      table: 'T19',
      nested_meta: { max_covers: 6, small_party_upgrade: 'when_nobody_larger_waits' },
    });
  });
});
