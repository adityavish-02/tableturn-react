import { useState } from 'react';
import BackendBanner from '../../components/BackendBanner.jsx';
import Icon from '../../components/Icon.jsx';
import PartyNotebook from '../../components/PartyNotebook.jsx';
import Problem from '../../components/Problem.jsx';
import SectionTabs from '../../components/SectionTabs.jsx';
import { SkeletonLines } from '../../components/Skeleton.jsx';
import { formatWhen } from '../../data/format.js';
import { BRANCH } from '../../data/restaurant.js';
import { useEvents } from '../../hooks/useTableTurn.js';

const EVENT_KINDS = ['joined', 'quoted', 'assigned', 'seated', 'left', 'cleared', 'edited', 'cancelled', 'no_show'];
const PAGE_SIZE = 20;

export default function Events() {
  const [kind, setKind] = useState('');
  const [partyId, setPartyId] = useState('');
  const [actor, setActor] = useState('');
  const [page, setPage] = useState(0);
  const [openParty, setOpenParty] = useState(null);

  const eventsQuery = useEvents({
    kind: kind || undefined,
    partyId: partyId.trim() || undefined,
    actor: actor.trim() || undefined,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
  });

  const data = eventsQuery.data;
  const rows = data?.events ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{BRANCH.name} · append-only audit log</p>
          <h1 className="page-title">Event history</h1>
        </div>
        <SectionTabs personaId="manager" />
      </div>

      {eventsQuery.isError && eventsQuery.error?.networkError && (
        <BackendBanner error={eventsQuery.error} onRetry={() => eventsQuery.refetch()} />
      )}

      <div className="toolbar" style={{ marginBottom: 16 }}>
        <select className="input" style={{ width: 'auto', minHeight: 38 }} aria-label="Filter by event kind"
          value={kind} onChange={(e) => { setKind(e.target.value); setPage(0); }}>
          <option value="">All event kinds</option>
          {EVENT_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
        </select>
        <input className="input mono" style={{ width: 150, minHeight: 38 }} placeholder="Party ID (W001)"
          aria-label="Filter by party ID" value={partyId} onChange={(e) => { setPartyId(e.target.value.toUpperCase()); setPage(0); }} />
        <input className="input" style={{ width: 150, minHeight: 38 }} placeholder="Actor (host, staff)"
          aria-label="Filter by actor" value={actor} onChange={(e) => { setActor(e.target.value); setPage(0); }} />
        <span className="muted" style={{ marginLeft: 'auto' }}>{total} total events</span>
      </div>

      {eventsQuery.isLoading ? (
        <SkeletonLines rows={6} label="Loading audit log" />
      ) : eventsQuery.isError ? (
        !eventsQuery.error?.networkError && (
          <Problem answer={eventsQuery.error}>
            <button type="button" className="btn btn-soft problem-action" onClick={() => eventsQuery.refetch()}>Retry</button>
          </Problem>
        )
      ) : rows.length === 0 ? (
        <div className="empty">
          <Icon name="list" size={28} />
          <p className="empty-title">No events match these filters</p>
          <p className="empty-text">Clear the filters or add a party to start recording immutable events.</p>
        </div>
      ) : (
        <>
          <div className="table-card">
            <table className="table">
              <thead><tr><th>When</th><th>Who</th><th>What</th><th>Party</th><th>Table</th><th>Details</th></tr></thead>
              <tbody>
                {rows.map((ev) => (
                  <tr key={ev.id} className="is-openable" onClick={() => setOpenParty(ev.partyId)}>
                    <td className="mono">{formatWhen(Date.parse(ev.at))}</td>
                    <td className="mono">{ev.actor}</td>
                    <td><span className="pill pill-muted">{ev.kind}</span></td>
                    <td className="mono strong">{ev.partyId} · {ev.partyName}</td>
                    <td className="mono">{ev.table ?? '—'}</td>
                    <td className="mono" style={{ fontSize: 12 }}>{Object.keys(ev.details || {}).length ? JSON.stringify(ev.details) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <button type="button" className="btn btn-soft" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              Previous
            </button>
            <span className="mono muted">Page {page + 1} of {totalPages}</span>
            <button type="button" className="btn btn-soft" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        </>
      )}

      {openParty && <PartyNotebook key={openParty} id={openParty} onClose={() => setOpenParty(null)} />}
    </div>
  );
}
