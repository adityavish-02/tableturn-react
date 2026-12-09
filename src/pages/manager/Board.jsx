import { useState } from 'react';
import BackendBanner from '../../components/BackendBanner.jsx';
import Icon from '../../components/Icon.jsx';
import PartyNotebook from '../../components/PartyNotebook.jsx';
import Problem from '../../components/Problem.jsx';
import SectionTabs from '../../components/SectionTabs.jsx';
import { SkeletonLines } from '../../components/Skeleton.jsx';
import { formatTime } from '../../data/format.js';
import { BRANCH } from '../../data/restaurant.js';
import { useAnalytics, useParties } from '../../hooks/useTableTurn.js';

const average = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

export default function Board() {
  const [openParty, setOpenParty] = useState(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const partiesQuery = useParties();
  const analyticsQuery = useAnalytics({ from: fromDate || undefined, to: toDate || undefined });

  const records = partiesQuery.data?.parties ?? null;
  const parties = records ?? [];

  const seatedOnce = parties.filter((p) => p.waitedMinutes != null);
  const gap = average(seatedOnce.map((p) => p.waitedMinutes - p.quotedMinutes));
  const turns = parties.flatMap((p) => (p.events ?? []).filter((e) => e.kind === 'cleared').map((e) => e.turnMinutes));
  const meanTurn = average(turns);

  const summary = analyticsQuery.data ?? null;
  const maxHourParties = summary?.busiestHours?.reduce((m, b) => Math.max(m, b.parties), 0) || 1;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{BRANCH.name} · tonight</p>
          <h1 className="page-title">The board</h1>
        </div>
        <SectionTabs personaId="manager" />
      </div>

      {partiesQuery.isError && partiesQuery.error?.networkError && (
        <BackendBanner error={partiesQuery.error} onRetry={() => partiesQuery.refetch()} />
      )}

      <div className="stats" style={{ '--stat-cols': 4 }}>
        <div className="stat"><span className="stat-label">Parties tonight</span><strong className="stat-value">{parties.length}</strong><span className="stat-note">{parties.filter((p) => p.state === 'waiting').length} still waiting</span></div>
        <div className="stat"><span className="stat-label">Seated now</span><strong className="stat-value">{parties.filter((p) => p.state === 'seated').length}</strong><span className="stat-note">at a table</span></div>
        <div className="stat"><span className="stat-label">Quote accuracy</span>
          <strong className="stat-value mono">{gap == null ? '—' : `${gap > 0 ? '+' : ''}${gap} min`}</strong>
          <span className="stat-note">{gap == null ? 'once a party is seated' : gap > 0 ? 'waited longer than quoted' : gap < 0 ? 'seated sooner than quoted' : 'exactly as quoted'}</span></div>
        <div className="stat"><span className="stat-label">Mean turn</span><strong className="stat-value mono">{meanTurn == null ? '—' : `${meanTurn} min`}</strong><span className="stat-note">{turns.length ? `over ${turns.length} cleared ${turns.length === 1 ? 'table' : 'tables'}` : 'once a table is cleared'}</span></div>
      </div>

      {summary && (
        <section style={{ marginTop: 28, marginBottom: 28 }} aria-labelledby="ops-metrics-title">
          <div className="page-head" style={{ marginBottom: 12 }}>
            <h2 id="ops-metrics-title" className="section-title" style={{ margin: 0 }}>Operations insights</h2>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <label className="field-label" htmlFor="filter-from" style={{ fontSize: 12 }}>From</label>
              <input id="filter-from" type="date" className="input" style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              <label className="field-label" htmlFor="filter-to" style={{ fontSize: 12 }}>To</label>
              <input id="filter-to" type="date" className="input" style={{ width: 'auto', minHeight: 34, padding: '4px 8px' }}
                value={toDate} onChange={(e) => setToDate(e.target.value)} />
              {(fromDate || toDate) && (
                <button type="button" className="btn btn-soft" style={{ minHeight: 34 }} onClick={() => { setFromDate(''); setToDate(''); }}>
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="stats" style={{ '--stat-cols': 5 }}>
            <div className="stat"><span className="stat-label">Avg actual wait</span><strong className="stat-value mono">{summary.avgWaitMinutes != null ? `${summary.avgWaitMinutes} min` : '—'}</strong><span className="stat-note">seated parties</span></div>
            <div className="stat"><span className="stat-label">Occupancy</span><strong className="stat-value mono">{summary.occupancyPct}%</strong><span className="stat-note">{summary.occupiedTables}/{summary.totalTables} tables · {summary.seatedCovers} covers</span></div>
            <div className="stat"><span className="stat-label">Served</span><strong className="stat-value">{summary.partiesServed}</strong><span className="stat-note">{summary.clearedCount} cleared</span></div>
            <div className="stat"><span className="stat-label">Longest wait now</span><strong className="stat-value mono">{summary.longestCurrentWaitMinutes != null ? `${summary.longestCurrentWaitMinutes} min` : '—'}</strong><span className="stat-note">{summary.waitingCount} waiting</span></div>
            <div className="stat"><span className="stat-label">No-show rate</span><strong className="stat-value mono">{summary.noShowRatePct}%</strong><span className="stat-note">{summary.noShowCount} no-show · {summary.cancelledCount} cancelled</span></div>
          </div>

          {summary.busiestHours.length > 0 && (
            <div className="card" style={{ padding: 20, marginTop: 16 }}>
              <h3 className="section-title" style={{ fontSize: 16, marginBottom: 12 }}>Busiest hours (UTC)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {summary.busiestHours.map((b) => (
                  <div key={b.hour} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 120px', alignItems: 'center', gap: 12 }}>
                    <span className="mono" style={{ fontSize: 13 }}>{b.label}</span>
                    <div style={{ height: 14, borderRadius: 6, background: 'var(--paper-2)', overflow: 'hidden' }}>
                      <div style={{ width: `${Math.round((b.parties / maxHourParties) * 100)}%`, height: '100%', background: 'var(--signal)' }} />
                    </div>
                    <span className="mono" style={{ fontSize: 13, textAlign: 'right' }}>{b.parties} parties · {b.covers} covers</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <h2 className="section-title">Every party</h2>
      {partiesQuery.isLoading ? (
        <SkeletonLines rows={4} label="Loading parties" />
      ) : partiesQuery.isError ? (
        !partiesQuery.error?.networkError && (
          <Problem answer={partiesQuery.error}>
            <button type="button" className="btn btn-soft problem-action" onClick={() => partiesQuery.refetch()}>Retry</button>
          </Problem>
        )
      ) : parties.length === 0 ? (
        <div className="empty">
          <Icon name="book" size={28} />
          <p className="empty-title">Nobody has joined the list yet</p>
          <p className="empty-text">When Meera adds a party, it appears here with its whole evening.</p>
        </div>
      ) : (
        <div className="table-card">
          <table className="table">
            <thead><tr><th>Party</th><th>Name</th><th>Covers</th><th>Joined</th><th>Quoted</th><th>Waited</th><th>Table</th><th>Now</th><th aria-label="Open" /></tr></thead>
            <tbody>
              {parties.map((p, i) => (
                <tr key={p.partyId} className="is-openable" style={{ '--i': i }} onClick={() => setOpenParty(p.partyId)}>
                  <td className="mono strong">{p.partyId}</td>
                  <td>{p.name}</td>
                  <td className="mono">{p.covers}</td>
                  <td className="mono">{formatTime(Date.parse(p.joinedAt))}</td>
                  <td className="mono">{p.quotedMinutes} min</td>
                  <td className="mono">{p.waitedMinutes != null ? `${p.waitedMinutes} min` : '—'}</td>
                  <td className="mono">{p.table ?? '—'}</td>
                  <td><span className={`pill pill-${p.state === 'seated' ? 'holding' : p.state === 'cleared' ? 'ok' : 'muted'}`}>{p.state}</span></td>
                  <td>
                    <button type="button" className="row-link" aria-label={`Open ${p.partyId}'s record`}
                      onClick={(e) => { e.stopPropagation(); setOpenParty(p.partyId); }}>
                      <Icon name="arrow" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {openParty && <PartyNotebook key={openParty} id={openParty} onClose={() => setOpenParty(null)} />}
    </div>
  );
}
