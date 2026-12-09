/**
 * Test-only in-memory state matching the Python FastAPI wire contract (`snake_case`, RFC 9457 + code/field_errors).
 * Used exclusively by MSW handlers in Vitest; never imported by `src/`.
 */

const SEED_TABLES = [
  ['T01', 2, 'Window'], ['T02', 2, 'Window'], ['T03', 2, 'Window'], ['T04', 2, 'Window'],
  ['T05', 2, 'Garden'], ['T06', 2, 'Garden'], ['T07', 2, 'Garden'],
  ['T08', 2, 'Indoor'], ['T09', 2, 'Indoor'], ['T10', 2, 'Indoor'],
  ['T11', 4, 'Garden'], ['T12', 4, 'Garden'], ['T13', 4, 'Garden'],
  ['T14', 4, 'Window'], ['T15', 4, 'Window'], ['T16', 4, 'Window'],
  ['T17', 4, 'Indoor'], ['T18', 4, 'Indoor'],
  ['T19', 6, 'Garden'], ['T20', 6, 'Garden'], ['T21', 6, 'Indoor'], ['T22', 6, 'Indoor'],
];

const isoZ = (d) => new Date(Math.floor(d.getTime() / 1000) * 1000).toISOString().replace('.000Z', 'Z');
const minutesBetween = (a, b) => Math.floor((b.getTime() - a.getTime()) / 60000);

function problem(status, type, title, detail, extra = {}) {
  return {
    status,
    body: {
      type,
      code: type.replace(/^\/errors\//, ''),
      title,
      status,
      detail,
      message: detail,
      field_errors: [],
      request_id: 'test-req-0001',
      ...extra,
    },
  };
}

export function createMockBackend() {
  const state = {
    branch: 'Baner',
    defaultQuoteMinutes: 40,
    smallPartyUpgrade: 'when_nobody_larger_waits',
    tables: SEED_TABLES.map(([no, seats, section]) => ({
      no, seats, section, currentSeatingId: null, clearedAt: null,
    })),
    parties: [],
    seatings: [],
    events: [],
  };

  const partyPublic = (id) => `W${String(id).padStart(3, '0')}`;
  const seatingPublic = (id) => `S${String(id).padStart(3, '0')}`;
  const parseId = (prefix, str) => {
    const m = new RegExp(`^${prefix}(\\d{3,})$`).exec(str || '');
    return m ? Number(m[1]) : null;
  };

  function describeTable(t) {
    if (t.currentSeatingId == null) {
      return { no: t.no, seats: t.seats, section: t.section, state: 'free' };
    }
    const s = state.seatings.find((x) => x.id === t.currentSeatingId);
    const out = {
      no: t.no,
      seats: t.seats,
      section: t.section,
      state: s.leftAt === null ? 'seated' : 'uncleared',
      party_id: partyPublic(s.partyId),
      seating_id: seatingPublic(s.id),
    };
    if (s.leftAt === null) {
      out.seated_minutes = minutesBetween(s.seatedAt, new Date());
    }
    return out;
  }

  function buildPartyOut(p) {
    const latestSeating = [...state.seatings].reverse().find((s) => s.partyId === p.id);
    const events = state.events
      .filter((e) => e.partyId === p.id)
      .map((e) => ({ at: isoZ(e.at), kind: e.kind, ...e.data }));
    const waiting = state.parties.filter((x) => x.state === 'waiting');
    const qPos = p.state === 'waiting' ? waiting.findIndex((x) => x.id === p.id) + 1 : undefined;
    const out = {
      party_id: partyPublic(p.id),
      name: p.name,
      covers: p.covers,
      state: p.state,
      position: p.position,
      joined_at: isoZ(p.joinedAt),
      quoted_minutes: p.quotedMinutes,
      quoted_at: isoZ(p.quotedAt),
      events,
    };
    if (qPos !== undefined) out.queue_position = qPos;
    if (p.waitedMinutes !== null) out.waited_minutes = p.waitedMinutes;
    if (latestSeating) out.table = latestSeating.tableNo;
    return out;
  }

  return {
    getSettings() {
      const maxCovers = Math.max(...state.tables.map((t) => t.seats));
      return {
        status: 200,
        body: {
          default_quote_minutes: state.defaultQuoteMinutes,
          small_party_upgrade: state.smallPartyUpgrade,
          max_covers: maxCovers,
        },
      };
    },

    listTables(branch, query) {
      if (branch !== state.branch) {
        return problem(404, '/errors/no-such-branch', 'No such branch', `There is no branch '${branch}'`);
      }
      const fieldErrors = [];
      const section = query.get('section');
      const tableState = query.get('state');
      if (section && !['Window', 'Garden', 'Indoor'].includes(section)) {
        fieldErrors.push({ field: 'section', message: "Input should be 'Window', 'Garden' or 'Indoor'" });
      }
      if (tableState && !['free', 'seated', 'uncleared'].includes(tableState)) {
        fieldErrors.push({ field: 'state', message: "Input should be 'free', 'seated' or 'uncleared'" });
      }
      if (fieldErrors.length) {
        return problem(400, '/errors/validation', 'Invalid filter value', `${fieldErrors.length} field(s) failed validation`, { field_errors: fieldErrors });
      }
      let tables = state.tables.map(describeTable);
      if (section) tables = tables.filter((t) => t.section === section);
      if (tableState) tables = tables.filter((t) => t.state === tableState);
      return { status: 200, body: { branch, free: tables.filter((t) => t.state === 'free').length, tables } };
    },

    getTable(branch, no) {
      if (branch !== state.branch) {
        return problem(404, '/errors/no-such-branch', 'No such branch', `There is no branch '${branch}'`);
      }
      const t = state.tables.find((x) => x.no === no);
      if (!t) {
        return problem(404, '/errors/no-such-table', 'No such table', `There is no table '${no}' in branch ${branch}`);
      }
      return { status: 200, body: describeTable(t) };
    },

    joinWaitlist(body) {
      const fieldErrors = [];
      const name = body?.name;
      const covers = body?.covers;
      const phone = body?.phone;
      if (typeof name !== 'string' || name.trim().length === 0 || name.length > 60) {
        fieldErrors.push({ field: 'name', message: 'Invalid party name' });
      }
      if (typeof covers !== 'number' || !Number.isInteger(covers) || covers < 1 || covers > 20) {
        fieldErrors.push({ field: 'covers', message: 'Covers must be between 1 and 20' });
      }
      if (phone !== undefined && phone !== null && (typeof phone !== 'string' || !/^\+[1-9]\d{7,14}$/.test(phone))) {
        fieldErrors.push({ field: 'phone', message: 'Invalid E.164 phone number' });
      }
      if (fieldErrors.length) {
        return problem(422, '/errors/validation', 'The request body is not valid', `${fieldErrors.length} field(s) failed validation`, { field_errors: fieldErrors });
      }
      const maxCovers = Math.max(...state.tables.map((t) => t.seats));
      if (covers > maxCovers) {
        return problem(400, '/errors/party-too-big', 'No table here could seat that many', `No table in ${state.branch} seats ${covers}`, { max_covers: maxCovers });
      }
      const now = new Date();
      const id = state.parties.length + 1;
      const waitingCount = state.parties.filter((p) => p.state === 'waiting').length;
      const party = {
        id,
        name: name.trim(),
        covers,
        phone: phone ?? null,
        state: 'waiting',
        joinedAt: now,
        position: waitingCount + 1,
        quotedMinutes: state.defaultQuoteMinutes,
        quotedAt: now,
        waitedMinutes: null,
      };
      state.parties.push(party);
      state.events.push(
        { partyId: id, seatingId: null, kind: 'joined', at: now, data: { covers } },
        { partyId: id, seatingId: null, kind: 'quoted', at: now, data: { quoted_minutes: party.quotedMinutes } },
      );
      return {
        status: 201,
        headers: { Location: `/parties/${partyPublic(id)}` },
        body: {
          party_id: partyPublic(id),
          name: party.name,
          covers: party.covers,
          position: party.position,
          joined_at: isoZ(party.joinedAt),
          quoted_minutes: party.quotedMinutes,
          quoted_at: isoZ(party.quotedAt),
        },
      };
    },

    listParties(query) {
      const filterState = query.get('state');
      const search = query.get('search');
      let list = [...state.parties].reverse();
      if (filterState) list = list.filter((p) => p.state === filterState);
      if (search) list = list.filter((p) => p.name.toLowerCase().includes(search.toLowerCase()));
      return { status: 200, body: { parties: list.map(buildPartyOut), total: list.length } };
    },

    getParty(publicId) {
      const id = parseId('W', publicId);
      const p = id ? state.parties.find((x) => x.id === id) : null;
      if (!p) {
        return problem(404, '/errors/no-such-party', 'No such party', `There is no party '${publicId}' on the ${state.branch} list`);
      }
      return { status: 200, body: buildPartyOut(p) };
    },

    seatParty(body) {
      const partyIdStr = body?.party_id;
      const tableNo = body?.table;
      const pid = parseId('W', partyIdStr);
      const party = pid ? state.parties.find((x) => x.id === pid) : null;
      if (!party) {
        return problem(404, '/errors/no-such-party', 'No such party', `There is no party '${partyIdStr}' on the ${state.branch} list`);
      }
      const table = state.tables.find((t) => t.no === tableNo);
      if (!table) {
        return problem(404, '/errors/no-such-table', 'No such table', `There is no table '${tableNo}' in branch ${state.branch}`);
      }
      if (party.state !== 'waiting') {
        return problem(409, '/errors/already-seated', 'The party is already at a table', `${partyIdStr} is already seated`);
      }
      if (table.currentSeatingId !== null) {
        return problem(409, '/errors/table-not-cleared', 'The table has not been cleared', `${table.no} has not been cleared`);
      }
      if (table.seats < party.covers) {
        return problem(409, '/errors/table-too-small', 'The table is too small for the party', `${table.no} seats ${table.seats}`);
      }
      if (table.seats > party.covers && state.smallPartyUpgrade !== 'always') {
        if (state.smallPartyUpgrade === 'never') {
          return problem(409, '/errors/overtaking', 'A larger party waiting must be seated first', 'Never upgrades');
        }
        const larger = state.parties.find(
          (p) => p.state === 'waiting' && p.id !== party.id && p.covers > party.covers && p.covers <= table.seats,
        );
        if (larger) {
          return problem(409, '/errors/overtaking', 'A larger party waiting must be seated first', `${partyPublic(larger.id)} fits ${table.no}`, {
            must_seat_first: partyPublic(larger.id),
          });
        }
      }

      const now = new Date();
      const sid = state.seatings.length + 1;
      const waited = minutesBetween(party.joinedAt, now);
      const seating = { id: sid, partyId: party.id, tableNo: table.no, seatedAt: now, leftAt: null, clearedAt: null, turnMinutes: null };
      state.seatings.push(seating);
      table.currentSeatingId = sid;
      party.state = 'seated';
      party.waitedMinutes = waited;
      state.events.push({
        partyId: party.id,
        seatingId: sid,
        kind: 'seated',
        at: now,
        data: { table: table.no, waited_minutes: waited },
      });
      return {
        status: 201,
        body: {
          seating_id: seatingPublic(sid),
          party_id: partyPublic(party.id),
          table: table.no,
          seated_at: isoZ(now),
          waited_minutes: waited,
        },
      };
    },

    leaveSeating(seatingIdStr) {
      const sid = parseId('S', seatingIdStr);
      const seating = sid ? state.seatings.find((x) => x.id === sid) : null;
      if (!seating) {
        return problem(404, '/errors/no-such-seating', 'No such seating', `There is no seating '${seatingIdStr}'`);
      }
      if (seating.leftAt !== null) {
        return problem(409, '/errors/already-left', 'The party has already left', `${seatingIdStr} already left`);
      }
      const now = new Date();
      seating.leftAt = now;
      state.parties.find((p) => p.id === seating.partyId).state = 'left';
      state.events.push({ partyId: seating.partyId, seatingId: sid, kind: 'left', at: now, data: {} });
      return { status: 200, body: { seating_id: seatingPublic(sid), left_at: isoZ(now) } };
    },

    clearSeating(seatingIdStr) {
      const sid = parseId('S', seatingIdStr);
      const seating = sid ? state.seatings.find((x) => x.id === sid) : null;
      if (!seating) {
        return problem(404, '/errors/no-such-seating', 'No such seating', `There is no seating '${seatingIdStr}'`);
      }
      if (seating.leftAt === null) {
        return problem(409, '/errors/not-left-yet', 'The party has not left yet', `${seatingIdStr} has not left`);
      }
      if (seating.clearedAt !== null) {
        return problem(409, '/errors/already-cleared', 'The table has already been cleared', `${seatingIdStr} already cleared`);
      }
      const now = new Date();
      const turn = minutesBetween(seating.seatedAt, seating.leftAt);
      seating.clearedAt = now;
      seating.turnMinutes = turn;
      const table = state.tables.find((t) => t.no === seating.tableNo);
      table.currentSeatingId = null;
      table.clearedAt = now;
      state.parties.find((p) => p.id === seating.partyId).state = 'cleared';
      state.events.push({ partyId: seating.partyId, seatingId: sid, kind: 'cleared', at: now, data: { turn_minutes: turn } });
      return { status: 200, body: { seating_id: seatingPublic(sid), table: table.no, turn_minutes: turn, cleared_at: isoZ(now) } };
    },
  };
}
