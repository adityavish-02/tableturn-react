// Roles & navigation definitions for TableTurn staff and managers.
export const PERSONAS = [
  {
    id: 'host', name: 'Meera', username: 'meera', role: 'Host', color: '#0f766e',
    blurb: 'Runs the host stand. Sees every table, keeps the waitlist and seats each party.',
    nav: [
      { to: '/host/floor', label: 'The floor', icon: 'grid' },
      { to: '/host/waitlist', label: 'Waitlist', icon: 'list' },
    ],
  },
  {
    id: 'staff', name: 'Joseph', username: 'joseph', role: 'Floor staff', color: '#b45309',
    blurb: 'Works the floor. Marks a table when the party leaves, and again once it is wiped.',
    nav: [{ to: '/staff', label: 'Tables', icon: 'grid' }],
  },
  {
    id: 'manager', name: 'Ravi', username: 'ravi', role: 'Manager', color: '#be123c',
    blurb: 'Owns the restaurant. Reads every party’s record, analytics, audit log, and settings.',
    nav: [
      { to: '/manager/board', label: 'The board', icon: 'book' },
      { to: '/manager/events', label: 'Event history', icon: 'list' },
      { to: '/manager/settings', label: 'Settings', icon: 'sliders' },
      { to: '/manager/users', label: 'Team', icon: 'users' },
    ],
  },
];

export function personaForPath(pathname) {
  const first = pathname.split('/')[1];
  const byRoute = { host: 'host', staff: 'staff', manager: 'manager' };
  return PERSONAS.find((p) => p.id === byRoute[first]) ?? null;
}
