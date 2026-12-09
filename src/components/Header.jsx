import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PERSONAS } from '../data/personas.js';
import { BRANCH } from '../data/restaurant.js';
import { homeForRole, useAuth } from '../state/AuthContext.jsx';
import Icon from './Icon.jsx';

export function Avatar({ persona, size = 34 }) {
  return (
    <span className="avatar" style={{ '--avatar': persona.color, width: size, height: size, fontSize: size * 0.42 }}>
      {persona.name[0].toUpperCase()}
    </span>
  );
}

function readInitialTheme() {
  try {
    const saved = window.localStorage.getItem('tableturn_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

export default function Header({ connectionStatus = null }) {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(readInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('tableturn_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const persona = user ? PERSONAS.find((p) => p.id === user.role) ?? { name: user.displayName, role: user.role, color: '#0f766e' } : null;

  function onSignOut() {
    logout();
    navigate('/login');
  }

  return (
    <header className="header">
      <div className="header-inner">
        <div className="header-start">
          <Link to="/" className="brand" aria-label="TableTurn home">
            <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>
            <span className="brand-text">
              <span className="brand-name">TableTurn</span>
              <span className="brand-place">{BRANCH.name} · {BRANCH.code}</span>
            </span>
          </Link>
        </div>

        <div className="header-tools">
          {connectionStatus && (
            <span className={`live-pill is-${connectionStatus}`} role="status" aria-label={`Live sync ${connectionStatus}`}>
              <span className="live-dot" aria-hidden="true" />
              <span>{connectionStatus === 'live' ? 'Live' : connectionStatus === 'reconnecting' ? 'Reconnecting…' : 'Offline'}</span>
            </span>
          )}

          <button
            type="button"
            className="btn btn-soft"
            style={{ minHeight: 36, padding: '0 10px' }}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>

          {isAuthenticated && persona ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Link to={homeForRole(user.role)} className="persona-current" style={{ textDecoration: 'none' }}>
                <Avatar persona={{ ...persona, name: user.displayName }} size={28} />
                <span className="persona-current-text">
                  <span className="persona-current-name">{user.displayName}</span>
                  <span className="persona-current-role">{user.role}</span>
                </span>
              </Link>
              <button type="button" className="btn btn-soft" style={{ minHeight: 36 }} onClick={onSignOut}>
                Sign out
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Link to="/guest" className="btn btn-soft" style={{ minHeight: 36 }}>Guest lookup</Link>
              <Link to="/login" className="btn btn-primary" style={{ minHeight: 36 }}>
                Sign in <Icon name="lock" size={14} />
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
