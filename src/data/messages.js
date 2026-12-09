import { BRANCH, SECTIONS, STATES } from './restaurant.js';

const orList = (names) => `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;

function coversWord(n) {
  const words = { 2: 'two', 4: 'four', 6: 'six', 8: 'eight', 10: 'ten' };
  return words[n] ?? String(n);
}

function fieldText(field, facts, maxCovers = 6) {
  const value = facts[field];
  switch (field) {
    case 'name':
      if (typeof value !== 'string' || value.trim() === '') return 'Type the party’s name first.';
      return 'Keep the name to 60 letters or fewer.';
    case 'covers':
      if (typeof value === 'number' && value > 20) {
        return `That is too many for one party. The largest table seats ${coversWord(maxCovers)}.`;
      }
      if (typeof value === 'number' && value >= 1 && !Number.isInteger(value)) return 'Type a whole number of people.';
      return 'Type how many people: at least one.';
    case 'phone':
      return 'Type the phone with its country code, like +919876543210.';
    case 'notes':
      return 'Keep notes to 200 characters or fewer.';
    case 'defaultQuoteMinutes':
      return 'Enter a quote between 1 and 240 minutes.';
    case 'smallPartyUpgrade':
      return 'Pick never, when_nobody_larger_waits, or always.';
    case 'section':
      return `Pick a section: ${orList(SECTIONS)}.`;
    case 'state':
      return `Pick a state: ${orList(STATES.map((s) => s.name))}.`;
    case 'partyId':
      return 'Pick a party to seat.';
    case 'table':
      return 'Pick a table first.';
    default:
      return 'Check what you typed and try again.';
  }
}

export function fieldWords(answer, facts, maxCovers = 6) {
  const list = answer?.body?.fieldErrors ?? answer?.body?.errors ?? [];
  const fields = list.map((e) => e.field).filter(Boolean);
  return Object.fromEntries(fields.map((field) => [field, fieldText(field, facts ?? {}, maxCovers)]));
}

export function explain(answer, known, maxCovers = 6) {
  const body = answer?.body ?? {};
  const facts = known ?? {};
  switch (body.type) {
    case '/errors/network':
      return {
        title: body.title || 'Backend unreachable',
        text: body.detail || 'Cannot reach the TableTurn server. Check that the backend is running and try again.',
      };
    case '/errors/validation': {
      const text = [...new Set(Object.values(fieldWords(answer, facts, maxCovers)))].join(' ');
      return { title: 'Something in the form is not right', text: text || 'Check what you typed and try again.' };
    }
    case '/errors/party-too-big':
      return { title: 'No table here seats that many', text: `The largest table seats ${body.maxCovers}. Suggest splitting the party.` };
    case '/errors/table-too-small':
      return { title: 'That table is too small', text: `Table ${facts.table} seats ${facts.seats}; the party has ${facts.covers}. Pick a table with more seats.` };
    case '/errors/already-seated':
      return { title: 'That party is already at a table', text: `Party ${facts.partyId} is already at a table.` };
    case '/errors/table-not-cleared':
      return { title: 'That table is not ready', text: `Table ${facts.table} has not been cleared since its last party. It needs clearing first.` };
    case '/errors/overtaking':
      return body.mustSeatFirst
        ? { title: 'A larger party must be seated first', text: `A smaller party cannot take a larger table here: party ${body.mustSeatFirst} is waiting and fits table ${facts.table}.` }
        : { title: 'Not at a larger table', text: `A smaller party cannot take a larger table here: table ${facts.table} is kept for its size. Under this setting a smaller party never takes a larger table.` };
    case '/errors/already-left':
      return { title: 'The party has already left', text: `The party of seating ${facts.seatingId} has already left. Nothing changed.` };
    case '/errors/not-seated-yet':
      return { title: 'The party has not sat down yet', text: 'Mark them seated before marking that they left.' };
    case '/errors/not-left-yet':
      return { title: 'The party is still at the table', text: 'Press Leave when they go; clear the table after that.' };
    case '/errors/already-cleared':
      return { title: 'The table was already cleared', text: `Seating ${facts.seatingId} has already been cleared. Nothing changed.` };
    case '/errors/invalid-transition':
      return { title: 'Action not allowed in this state', text: body.detail || 'That change is not valid for the party’s current state.' };
    case '/errors/concurrent-modification':
      return { title: 'Updated by someone else', text: body.detail || 'Another staff member just updated this table or party. Please retry.' };
    case '/errors/no-such-party':
      return { title: 'No such party', text: `Party ${facts.partyId ?? facts.guestCode ?? ''} is not on the list of this branch.` };
    case '/errors/no-such-table':
      return { title: 'No such table', text: `Branch ${BRANCH.code} has no table ${facts.table}. Tables run from T01 to T22.` };
    case '/errors/no-such-seating':
      return { title: 'No such seating', text: `There is no seating ${facts.seatingId}.` };
    case '/errors/no-such-branch':
      return { title: 'That branch is not here', text: `This floor is ${BRANCH.code} only.` };
    default:
      return { title: body.title || 'That did not work', text: body.detail || 'Nothing changed. Try again.' };
  }
}
