import { Link } from 'react-router-dom';
import BackendBanner from '../components/BackendBanner.jsx';
import { Avatar } from '../components/Header.jsx';
import Icon from '../components/Icon.jsx';
import { PERSONAS } from '../data/personas.js';
import { BRANCH } from '../data/restaurant.js';
import { usePublicSummary } from '../hooks/useTableTurn.js';
import { homeForRole, useAuth } from '../state/AuthContext.jsx';

/** The landing page: public availability summary, guest code link, and role-gated team sign-in. */
export default function Welcome() {
  const summaryQuery = usePublicSummary();
  const { isAuthenticated, user } = useAuth();
  const total = summaryQuery.data?.totalTables ?? 0;
  const free = summaryQuery.data?.freeTables ?? 0;
  const inUse = summaryQuery.data?.inUseTables ?? 0;

  return (
    <div className="welcome">
      {summaryQuery.isError && summaryQuery.error?.networkError && (
        <div style={{ maxWidth: 1248, margin: '16px auto 0', padding: '0 24px' }}>
          <BackendBanner error={summaryQuery.error} onRetry={() => summaryQuery.refetch()} />
        </div>
      )}
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{BRANCH.name} · {BRANCH.place}</p>
          <h1 className="hero-title">
            Twenty-two tables.<br />
            <span>No wipe-clean board.</span>
          </h1>
          <p className="hero-lede">
            Every party gets a place in the queue and an honest wait, every table knows whether it is free,
            seated or waiting to be cleared, and the manager can read every party’s evening at a glance.
          </p>
          <div className="hero-facts">
            <div><strong>{total}</strong><span>tables</span></div>
            <div><strong className="is-free">{free}</strong><span>free right now</span></div>
            <div><strong>{inUse}</strong><span>in use</span></div>
          </div>
        </div>

        <div className="card" style={{ padding: 28, alignSelf: 'center' }}>
          <p className="eyebrow">Joining us tonight?</p>
          <h2 className="section-title" style={{ marginTop: 6 }}>Check your wait with your party code</h2>
          <p className="section-sub" style={{ marginBottom: 16 }}>
            No account required. Enter the 8-character code from the host stand or scan your ticket QR code.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link to="/guest" className="btn btn-primary btn-lg">Check my wait <Icon name="arrow" size={16} /></Link>
            {isAuthenticated ? (
              <Link to={homeForRole(user.role)} className="btn btn-soft btn-lg">
                Open {user.displayName}’s workspace
              </Link>
            ) : (
              <Link to="/login" className="btn btn-soft btn-lg">
                Staff sign in <Icon name="lock" size={16} />
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="pick" aria-labelledby="pick-title">
        <div className="pick-head">
          <h2 id="pick-title" className="section-title">Restaurant team access</h2>
          <p className="section-sub">Role-protected workspaces backed by JWT authentication.</p>
        </div>
        <div className="pick-grid">
          {PERSONAS.map((p, i) => {
            const target = isAuthenticated && user?.role === p.id ? p.nav[0].to : `/login?username=${p.username}`;
            return (
              <Link key={p.id} to={target} className="pick-card" style={{ '--persona': p.color, '--i': i }}>
                <Avatar persona={p} size={44} />
                <span className="pick-name">{p.name}</span>
                <span className="pick-role">{p.role}</span>
                <span className="pick-blurb">{p.blurb}</span>
                <span className="pick-go">
                  {isAuthenticated && user?.role === p.id ? `Open ${p.role}` : `Sign in as ${p.name}`}{' '}
                  <Icon name="arrow" size={16} />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
