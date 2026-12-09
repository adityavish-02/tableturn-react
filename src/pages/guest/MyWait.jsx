import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Problem from '../../components/Problem.jsx';
import { SkeletonLines } from '../../components/Skeleton.jsx';
import { formatTime } from '../../data/format.js';
import { BRANCH } from '../../data/restaurant.js';
import { useRealtimeSync } from '../../hooks/useRealtimeSync.js';
import { useGuestByCode } from '../../hooks/useTableTurn.js';
import { useApp } from '../../state/AppContext.jsx';

/** The party card: the wait quoted at the stand, live place in line, and actual wait once seated. */
function WaitCard({ party, now }) {
  const waitedSoFar = Math.max(0, Math.floor((now - Date.parse(party.joinedAt)) / 60000));
  const over = waitedSoFar - party.quotedMinutes;
  const share = Math.min(100, Math.round((waitedSoFar / Math.max(1, party.quotedMinutes)) * 100));
  const place = party.queuePosition ?? party.position;
  return (
    <article className={`wait-card is-${party.state}`}>
      <header className="wait-card-head">
        <div>
          <p className="eyebrow">Party {party.partyId}</p>
          <p className="wait-card-name">
            {party.name} · {party.covers} {party.covers === 1 ? 'cover' : 'covers'}
          </p>
        </div>
        <span className="wait-place">
          <span className="wait-place-label">Place</span>
          <strong className="mono">{place}</strong>
        </span>
      </header>

      {party.state === 'waiting' ? (
        <div className="wait-now">
          <p className="wait-big">
            <strong className="mono">{party.quotedMinutes}</strong> min quoted
          </p>
          {party.estimatedWaitMinutes != null && (
            <p className="muted" style={{ marginBottom: 8 }}>
              Estimated remaining wait: <strong className="mono">{party.estimatedWaitMinutes} min</strong>
            </p>
          )}
          <div className="validity">
            <div className="validity-bar">
              <span style={{ width: `${share}%` }} className={over > 0 ? 'is-low' : undefined} />
            </div>
            <p className="validity-text">
              Waiting <strong>{waitedSoFar} min</strong> so far · joined at{' '}
              {formatTime(Date.parse(party.joinedAt))}
              {over > 0 && (
                <>
                  {' '}
                  · <span className="is-over">{over} min past the quote</span>
                </>
              )}
            </p>
          </div>
        </div>
      ) : party.state === 'assigned' ? (
        <div className="wait-now">
          <p className="wait-big">
            Table <strong className="mono">{party.table}</strong> is ready
          </p>
          <p className="validity-text">Please check in with the host stand to be seated.</p>
        </div>
      ) : party.state === 'cancelled' || party.state === 'no_show' ? (
        <div className="wait-now">
          <p className="wait-big">{party.state === 'no_show' ? 'Marked as no-show' : 'Left the queue'}</p>
        </div>
      ) : (
        <div className="wait-compare">
          <div>
            <span className="wait-compare-label">Quoted</span>
            <strong className="mono">{party.quotedMinutes} min</strong>
          </div>
          <span className="wait-compare-dot" aria-hidden="true">
            ·
          </span>
          <div>
            <span className="wait-compare-label">Waited</span>
            <strong className="mono">{party.waitedMinutes} min</strong>
          </div>
          <span className="wait-compare-dot" aria-hidden="true">
            ·
          </span>
          <div>
            <span className="wait-compare-label">Table</span>
            <strong className="mono">{party.table}</strong>
          </div>
        </div>
      )}

      <footer className="wait-card-foot">
        {party.state === 'waiting' && (
          <span className="muted">Meera will call {party.name} when a table is ready.</span>
        )}
        {party.state === 'assigned' && <span className="muted">Your table is held for your party.</span>}
        {party.state === 'seated' && (
          <span className="muted">
            Enjoy your meal. The wait was stamped when you sat down and never changes after.
          </span>
        )}
        {(party.state === 'left' || party.state === 'cleared') && (
          <span className="muted">Thanks for coming to {BRANCH.name}.</span>
        )}
        {(party.state === 'cancelled' || party.state === 'no_show') && (
          <span className="muted">Speak to the host if you would like to rejoin.</span>
        )}
      </footer>
    </article>
  );
}

/** A guest's view of their own party: exclusively via ?code=GUESTCODE or code input (no account needed). */
export default function MyWait() {
  const { now } = useApp();
  const [params, setParams] = useSearchParams();
  const urlCode = params.get('code') ?? '';
  const [codeInput, setCodeInput] = useState(urlCode);

  function submitCode(e) {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (cleaned) setParams({ code: cleaned });
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{BRANCH.name} · your table</p>
          <h1 className="page-title">My wait</h1>
        </div>
        {urlCode && (
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => {
              setCodeInput('');
              setParams({});
            }}
          >
            Enter another code
          </button>
        )}
      </div>

      {urlCode ? (
        <PartyByCode code={urlCode} now={now} />
      ) : (
        <form className="card" onSubmit={submitCode} style={{ padding: 24, maxWidth: 520 }}>
          <label className="field-label" htmlFor="guest-code-input">
            Enter your party code
          </label>
          <p className="field-help" style={{ marginTop: 4, marginBottom: 12 }}>
            Use the 8-character code printed on your waitlist ticket or scan its QR code.
          </p>
          <div className="drawer-form-row">
            <input
              id="guest-code-input"
              className="input mono"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="e.g. 7K9M2PQR"
              required
            />
            <button type="submit" className="btn btn-primary">
              Check status
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function PartyByCode({ code, now }) {
  const guestQuery = useGuestByCode(code);
  const guestSync = useRealtimeSync({
    path: `/stream/guest/${encodeURIComponent(code)}`,
    enabled: Boolean(guestQuery.data),
    queryKeysToInvalidate: [['guest', code]],
  });
  if (guestQuery.isLoading) return <SkeletonLines rows={4} label="Checking your party status" />;
  if (guestQuery.isError) {
    return (
      <Problem answer={guestQuery.error} facts={{ guestCode: code }}>
        {guestQuery.error?.networkError && (
          <button type="button" className="btn btn-soft problem-action" onClick={() => guestQuery.refetch()}>
            Retry
          </button>
        )}
      </Problem>
    );
  }
  return (
    <>
      {guestSync && (
        <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
          <span
            className={`live-pill is-${guestSync}`}
            role="status"
            aria-label={`Guest live sync ${guestSync}`}
          >
            <span className="live-dot" aria-hidden="true" />
            <span>
              {guestSync === 'live'
                ? 'Live updates'
                : guestSync === 'reconnecting'
                  ? 'Reconnecting…'
                  : 'Offline'}
            </span>
          </span>
        </div>
      )}
      <WaitCard party={guestQuery.data} now={now} />
    </>
  );
}
