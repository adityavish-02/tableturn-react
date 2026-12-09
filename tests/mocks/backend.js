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
    users: [
      { id: 1, username: 'meera', display_name: 'Meera', role: 'host', password: 'test-fixture-host-pw', is_active: true },
      { id: 2, username: 'joseph', display_name: 'Joseph', role: 'staff', password: 'test-fixture-staff-pw', is_active: true },
      { id: 3, username: 'ravi', display_name: 'Ravi', role: 'manager', password: 'test-fixture-manager-pw', is_active: true },
    ],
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
    const base = {
      no: t.no,
      seats: t.seats,
      section: t.section,
      party_id: partyPublic(s.partyId),
      seating_id: seatingPublic(s.id),
    };
    if (s.seatedAt === null) {
      return { ...base, state: 'assigned' };
    }
    if (s.leftAt === null) {
      return { ...base, state: 'seated', seated_minutes: minutesBetween(s.seatedAt, new Date()) };
    }
    return { ...base, state: 'uncleared' };
  }

  function buildPartyOut(p) {
    const latestSeating = [...state.seatings].reverse().find((s) => s.partyId === p.id);
    const events = state.events
      .filter((e) => e.partyId === p.id)
      .map((e) => ({ at: isoZ(e.at), kind: e.kind, actor: e.actor, ...e.data }));
    const waiting = state.parties.filter((x) => x.state === 'waiting');
    const qPos = p.state === 'waiting' ? waiting.findIndex((x) => x.id === p.id) + 1 : undefined;
    const out = {
      party_id: partyPublic(p.id),
      guest_code: p.guestCode,
      name: p.name,
      covers: p.covers,
      state: p.state,
      position: p.position,
      joined_at: isoZ(p.joinedAt),
      quoted_minutes: p.quotedMinutes,
      quoted_at: isoZ(p.quotedAt),
      events,
    };
    if (p.notes) out.notes = p.notes;
    if (qPos !== undefined) {
      out.queue_position = qPos;
      out.estimated_wait_minutes = qPos <= 1 ? Math.min(p.quotedMinutes, 15) : p.quotedMinutes;
    }
    if (p.waitedMinutes !== null) out.waited_minutes = p.waitedMinutes;
    if (latestSeating) {
      out.table = latestSeating.tableNo;
      out.seating_id = seatingPublic(latestSeating.id);
    }
    return out;
  }

  return {
    authenticate(authHeader) {
      if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
      const token = authHeader.slice(7).trim();
      const match = /^mock-token-([a-z0-9_.-]+)$/.exec(token);
      if (!match) return null;
      return state.users.find((u) => u.username === match[1] && u.is_active) || null;
    },

    login(body) {
      const uname = (body?.username || '').trim().toLowerCase();
      const pwd = body?.password || '';
      const user = state.users.find((u) => u.username === uname && u.is_active && u.password === pwd);
      if (!user) {
        return problem(401, '/errors/unauthorized', 'Invalid credentials', 'Invalid username or password.');
      }
      const { password: _, ...safeUser } = user;
      return {
        status: 200,
        body: {
          access_token: `mock-token-${user.username}`,
          refresh_token: `mock-refresh-${user.username}`,
          token_type: 'bearer',
          expires_in: 900,
          user: safeUser,
        },
      };
    },

    refresh(body) {
      const match = /^mock-refresh-([a-z0-9_.-]+)$/.exec(body?.refresh_token || '');
      const user = match ? state.users.find((u) => u.username === match[1] && u.is_active) : null;
      if (!user) return problem(401, '/errors/unauthorized', 'Invalid token', 'Invalid refresh token.');
      const { password: _, ...safeUser } = user;
      return {
        status: 200,
        body: {
          access_token: `mock-token-${user.username}`,
          refresh_token: `mock-refresh-${user.username}`,
          token_type: 'bearer',
          expires_in: 900,
          user: safeUser,
        },
      };
    },

    listUsers() {
      return {
        status: 200,
        body: { users: state.users.map(({ password: _, ...u }) => u) },
      };
    },

    createUser(body) {
      const uname = (body?.username || '').trim().toLowerCase();
      if (!uname || state.users.some((u) => u.username === uname)) {
        return problem(409, '/errors/conflict', 'Username exists', `User '${uname}' already exists`);
      }
      const id = state.users.length + 1;
      const user = {
        id,
        username: uname,
        display_name: body.display_name || uname,
        role: body.role || 'staff',
        password: body.password || 'password123',
        is_active: true,
      };
      state.users.push(user);
      const { password: _, ...safeUser } = user;
      return { status: 201, body: safeUser };
    },

    patchUser(userId, body) {
      const user = state.users.find((u) => u.id === Number(userId));
      if (!user) return problem(404, '/errors/no-such-user', 'No such user', `User ${userId} not found`);
      if (body?.display_name !== undefined) user.display_name = body.display_name;
      if (body?.role !== undefined) user.role = body.role;
      if (body?.is_active !== undefined) user.is_active = body.is_active;
      const { password: _, ...safeUser } = user;
      return { status: 200, body: safeUser };
    },

    publicSummary() {
      const free = state.tables.filter((t) => t.currentSeatingId === null).length;
      return {
        status: 200,
        body: {
          branch: state.branch,
          total_tables: state.tables.length,
          free_tables: free,
          in_use_tables: state.tables.length - free,
        },
      };
    },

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

    patchSettings(body) {
      const fieldErrors = [];
      if (body?.default_quote_minutes !== undefined) {
        if (!Number.isInteger(body.default_quote_minutes) || body.default_quote_minutes < 1 || body.default_quote_minutes > 240) {
          fieldErrors.push({ field: 'default_quote_minutes', message: 'Must be between 1 and 240' });
        }
      }
      if (body?.small_party_upgrade !== undefined && !['never', 'when_nobody_larger_waits', 'always'].includes(body.small_party_upgrade)) {
        fieldErrors.push({ field: 'small_party_upgrade', message: 'Invalid policy' });
      }
      if (fieldErrors.length) {
        return problem(422, '/errors/validation', 'The request body is not valid', `${fieldErrors.length} field(s) failed validation`, { field_errors: fieldErrors });
      }
      if (body?.default_quote_minutes !== undefined) state.defaultQuoteMinutes = body.default_quote_minutes;
      if (body?.small_party_upgrade !== undefined) state.smallPartyUpgrade = body.small_party_upgrade;
      return this.getSettings();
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
      if (tableState && !['free', 'assigned', 'seated', 'uncleared'].includes(tableState)) {
        fieldErrors.push({ field: 'state', message: "Input should be 'free', 'assigned', 'seated' or 'uncleared'" });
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
      const notes = body?.notes;
      if (typeof name !== 'string' || name.trim().length === 0 || name.length > 60) {
        fieldErrors.push({ field: 'name', message: 'Invalid party name' });
      }
      if (typeof covers !== 'number' || !Number.isInteger(covers) || covers < 1 || covers > 20) {
        fieldErrors.push({ field: 'covers', message: 'Covers must be between 1 and 20' });
      }
      if (phone !== undefined && phone !== null && (typeof phone !== 'string' || !/^\+[1-9]\d{7,14}$/.test(phone))) {
        fieldErrors.push({ field: 'phone', message: 'Invalid E.164 phone number' });
      }
      if (notes !== undefined && notes !== null && (typeof notes !== 'string' || notes.length > 200)) {
        fieldErrors.push({ field: 'notes', message: 'Notes must be 200 chars or fewer' });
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
      const waitingCount = state.parties.filter((p) => p.state === 'waiting' || p.state === 'assigned').length;
      const guestCode = `GC${String(id).padStart(6, '0')}`;
      const cleanNotes = typeof notes === 'string' && notes.trim() ? notes.trim() : null;
      const party = {
        id,
        guestCode,
        name: name.trim(),
        covers,
        phone: phone ?? null,
        notes: cleanNotes,
        state: 'waiting',
        joinedAt: now,
        position: waitingCount + 1,
        quotedMinutes: state.defaultQuoteMinutes,
        quotedAt: now,
        waitedMinutes: null,
      };
      state.parties.push(party);
      state.events.push(
        { id: state.events.length + 1, partyId: id, seatingId: null, kind: 'joined', actor: 'host', at: now, data: { covers } },
        { id: state.events.length + 2, partyId: id, seatingId: null, kind: 'quoted', actor: 'host', at: now, data: { quoted_minutes: party.quotedMinutes } },
      );
      const out = {
        party_id: partyPublic(id),
        guest_code: guestCode,
        name: party.name,
        covers: party.covers,
        position: party.position,
        joined_at: isoZ(party.joinedAt),
        quoted_minutes: party.quotedMinutes,
        quoted_at: isoZ(party.quotedAt),
      };
      if (cleanNotes) out.notes = cleanNotes;
      return {
        status: 201,
        headers: { Location: `/parties/${partyPublic(id)}` },
        body: out,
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

    getPartyByCode(code) {
      const clean = (code || '').trim().toUpperCase();
      const p = state.parties.find((x) => x.guestCode === clean);
      if (!p) {
        return problem(404, '/errors/no-such-party', 'No such party', `No party found for code '${clean}'`);
      }
      return { status: 200, body: buildPartyOut(p) };
    },

    editParty(publicId, body) {
      const id = parseId('W', publicId);
      const p = id ? state.parties.find((x) => x.id === id) : null;
      if (!p) return problem(404, '/errors/no-such-party', 'No such party', `There is no party '${publicId}'`);
      if (p.state !== 'waiting') return problem(409, '/errors/invalid-transition', 'Cannot edit', `Cannot edit ${publicId} in state ${p.state}`);
      const fields = [];
      if (body?.name !== undefined && body.name.trim() !== p.name) {
        if (!body.name.trim()) return problem(422, '/errors/validation', 'Invalid', 'Name required', { field_errors: [{ field: 'name', message: 'Blank' }] });
        p.name = body.name.trim();
        fields.push('name');
      }
      if (body?.covers !== undefined && body.covers !== p.covers) {
        if (body.covers > 6) return problem(400, '/errors/party-too-big', 'Party too big', 'Too big', { max_covers: 6 });
        p.covers = body.covers;
        fields.push('covers');
      }
      if (body?.notes !== undefined && body.notes !== p.notes) {
        p.notes = body.notes.trim() || null;
        fields.push('notes');
      }
      if (fields.length) {
        state.events.push({ id: state.events.length + 1, partyId: p.id, seatingId: null, kind: 'edited', actor: 'host', at: new Date(), data: { fields } });
      }
      return { status: 200, body: buildPartyOut(p) };
    },

    removeParty(publicId, kind) {
      const id = parseId('W', publicId);
      const p = id ? state.parties.find((x) => x.id === id) : null;
      if (!p) return problem(404, '/errors/no-such-party', 'No such party', `There is no party '${publicId}'`);
      if (p.state !== 'waiting' && p.state !== 'assigned') {
        return problem(409, '/errors/invalid-transition', 'Invalid transition', `Cannot mark ${publicId} ${kind} in state ${p.state}`);
      }
      const now = new Date();
      if (p.state === 'assigned') {
        const s = state.seatings.find((x) => x.partyId === p.id && x.seatedAt === null && x.clearedAt === null);
        if (s) {
          s.clearedAt = now;
          const t = state.tables.find((x) => x.no === s.tableNo);
          if (t && t.currentSeatingId === s.id) t.currentSeatingId = null;
        }
      }
      p.state = kind === 'cancel' ? 'cancelled' : 'no_show';
      state.events.push({ id: state.events.length + 1, partyId: p.id, seatingId: null, kind: p.state, actor: 'host', at: now, data: {} });
      return { status: 200, body: buildPartyOut(p) };
    },

    _checkCanTakeTable(body) {
      const partyIdStr = body?.party_id;
      const tableNo = body?.table;
      const pid = parseId('W', partyIdStr);
      const party = pid ? state.parties.find((x) => x.id === pid) : null;
      if (!party) {
        return { error: problem(404, '/errors/no-such-party', 'No such party', `There is no party '${partyIdStr}' on the ${state.branch} list`) };
      }
      const table = state.tables.find((t) => t.no === tableNo);
      if (!table) {
        return { error: problem(404, '/errors/no-such-table', 'No such table', `There is no table '${tableNo}' in branch ${state.branch}`) };
      }
      if (party.state !== 'waiting') {
        return { error: problem(409, '/errors/already-seated', 'The party is already at a table', `${partyIdStr} is already seated`) };
      }
      if (table.currentSeatingId !== null) {
        return { error: problem(409, '/errors/table-not-cleared', 'The table has not been cleared', `${table.no} has not been cleared`) };
      }
      if (table.seats < party.covers) {
        return { error: problem(409, '/errors/table-too-small', 'The table is too small for the party', `${table.no} seats ${table.seats}`) };
      }
      if (table.seats > party.covers && state.smallPartyUpgrade !== 'always') {
        if (state.smallPartyUpgrade === 'never') {
          return { error: problem(409, '/errors/overtaking', 'A larger party waiting must be seated first', 'Never upgrades') };
        }
        const larger = state.parties.find(
          (p) => p.state === 'waiting' && p.id !== party.id && p.covers > party.covers && p.covers <= table.seats,
        );
        if (larger) {
          return {
            error: problem(409, '/errors/overtaking', 'A larger party waiting must be seated first', `${partyPublic(larger.id)} fits ${table.no}`, {
              must_seat_first: partyPublic(larger.id),
            }),
          };
        }
      }
      return { party, table };
    },

    assignParty(body) {
      const check = this._checkCanTakeTable(body);
      if (check.error) return check.error;
      const { party, table } = check;
      const now = new Date();
      const sid = state.seatings.length + 1;
      state.seatings.push({ id: sid, partyId: party.id, tableNo: table.no, assignedAt: now, seatedAt: null, leftAt: null, clearedAt: null, turnMinutes: null });
      table.currentSeatingId = sid;
      party.state = 'assigned';
      state.events.push({ id: state.events.length + 1, partyId: party.id, seatingId: sid, kind: 'assigned', actor: 'host', at: now, data: { table: table.no } });
      return { status: 201, body: { seating_id: seatingPublic(sid), party_id: partyPublic(party.id), table: table.no, assigned_at: isoZ(now) } };
    },

    confirmSeat(seatingIdStr) {
      const sid = parseId('S', seatingIdStr);
      const seating = sid ? state.seatings.find((x) => x.id === sid) : null;
      if (!seating) return problem(404, '/errors/no-such-seating', 'No such seating', `There is no seating '${seatingIdStr}'`);
      if (seating.seatedAt !== null) return problem(409, '/errors/already-seated', 'Already seated', `${seatingIdStr} already seated`);
      const party = state.parties.find((p) => p.id === seating.partyId);
      const now = new Date();
      const waited = minutesBetween(party.joinedAt, now);
      seating.seatedAt = now;
      party.state = 'seated';
      party.waitedMinutes = waited;
      state.events.push({ id: state.events.length + 1, partyId: party.id, seatingId: sid, kind: 'seated', actor: 'staff', at: now, data: { table: seating.tableNo, waited_minutes: waited } });
      return { status: 200, body: { seating_id: seatingPublic(sid), party_id: partyPublic(party.id), table: seating.tableNo, seated_at: isoZ(now), waited_minutes: waited } };
    },

    seatParty(body) {
      const check = this._checkCanTakeTable(body);
      if (check.error) return check.error;
      const { party, table } = check;
      const now = new Date();
      const sid = state.seatings.length + 1;
      const waited = minutesBetween(party.joinedAt, now);
      const seating = { id: sid, partyId: party.id, tableNo: table.no, assignedAt: now, seatedAt: now, leftAt: null, clearedAt: null, turnMinutes: null };
      state.seatings.push(seating);
      table.currentSeatingId = sid;
      party.state = 'seated';
      party.waitedMinutes = waited;
      state.events.push({
        id: state.events.length + 1,
        partyId: party.id,
        seatingId: sid,
        kind: 'seated',
        actor: 'host',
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
      if (seating.seatedAt === null) {
        return problem(409, '/errors/not-seated-yet', 'The party has not been seated yet', `${seatingIdStr} has not been seated yet`);
      }
      if (seating.leftAt !== null) {
        return problem(409, '/errors/already-left', 'The party has already left', `${seatingIdStr} already left`);
      }
      const now = new Date();
      seating.leftAt = now;
      state.parties.find((p) => p.id === seating.partyId).state = 'left';
      state.events.push({ id: state.events.length + 1, partyId: seating.partyId, seatingId: sid, kind: 'left', actor: 'staff', at: now, data: {} });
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
      state.events.push({ id: state.events.length + 1, partyId: seating.partyId, seatingId: sid, kind: 'cleared', actor: 'staff', at: now, data: { turn_minutes: turn } });
      return { status: 200, body: { seating_id: seatingPublic(sid), table: table.no, turn_minutes: turn, cleared_at: isoZ(now) } };
    },

    listEvents(query) {
      const kind = query.get('kind');
      const limit = Number(query.get('limit') || 50);
      const offset = Number(query.get('offset') || 0);
      let list = [...state.events].reverse();
      if (kind) list = list.filter((e) => e.kind === kind);
      const page = list.slice(offset, offset + limit).map((e) => {
        const p = state.parties.find((x) => x.id === e.partyId);
        return {
          id: e.id,
          at: isoZ(e.at),
          kind: e.kind,
          actor: e.actor,
          party_id: partyPublic(e.partyId),
          party_name: p?.name || '',
          seating_id: e.seatingId ? seatingPublic(e.seatingId) : undefined,
          table: e.data?.table,
          details: e.data || {},
        };
      });
      return { status: 200, body: { events: page, total: list.length, limit, offset } };
    },

    analyticsSummary() {
      const waits = state.parties.filter((p) => p.waitedMinutes !== null).map((p) => p.waitedMinutes);
      const turns = state.seatings.filter((s) => s.turnMinutes !== null).map((s) => s.turnMinutes);
      const occupied = state.tables.filter((t) => t.currentSeatingId !== null).length;
      return {
        status: 200,
        body: {
          parties_total: state.parties.length,
          waiting_count: state.parties.filter((p) => p.state === 'waiting').length,
          assigned_count: state.parties.filter((p) => p.state === 'assigned').length,
          seated_count: state.parties.filter((p) => p.state === 'seated').length,
          parties_served: state.parties.filter((p) => ['seated', 'left', 'cleared'].includes(p.state)).length,
          cleared_count: state.parties.filter((p) => p.state === 'cleared').length,
          no_show_count: state.parties.filter((p) => p.state === 'no_show').length,
          cancelled_count: state.parties.filter((p) => p.state === 'cancelled').length,
          no_show_rate_pct: 0,
          avg_wait_minutes: waits.length ? Math.round(waits.reduce((a, b) => a + b, 0) / waits.length) : null,
          avg_quote_delta_minutes: null,
          longest_current_wait_minutes: null,
          avg_turn_minutes: turns.length ? Math.round(turns.reduce((a, b) => a + b, 0) / turns.length) : null,
          occupied_tables: occupied,
          total_tables: state.tables.length,
          occupancy_pct: Math.round((occupied / state.tables.length) * 1000) / 10,
          seated_covers: state.parties.filter((p) => p.state === 'seated').reduce((a, b) => a + b.covers, 0),
          total_seats: state.tables.reduce((a, b) => a + b.seats, 0),
          busiest_hours: [],
        },
      };
    },
  };
}
