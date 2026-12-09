import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Avatar } from '../components/Header.jsx';
import Icon from '../components/Icon.jsx';
import Problem from '../components/Problem.jsx';
import { useToast } from '../components/Toast.jsx';
import { PERSONAS } from '../data/personas.js';
import { BRANCH } from '../data/restaurant.js';
import { homeForRole, useAuth } from '../state/AuthContext.jsx';

const DEMO_PASSWORDS = {
  host: import.meta.env?.VITE_DEMO_HOST_PASSWORD || 'meera-demo-pass',
  staff: import.meta.env?.VITE_DEMO_STAFF_PASSWORD || 'joseph-demo-pass',
  manager: import.meta.env?.VITE_DEMO_MANAGER_PASSWORD || 'ravi-demo-pass',
};

const DEMO_ENABLED = import.meta.env?.VITE_ENABLE_DEMO_LOGIN !== 'false';

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();
  const toast = useToast();

  const [username, setUsername] = useState(params.get('username') ?? '');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorAnswer, setErrorAnswer] = useState(null);

  const nextPath = params.get('next');

  async function doLogin(u, p) {
    setSubmitting(true);
    setErrorAnswer(null);
    try {
      const res = await login(u, p);
      if (res.ok) {
        toast.push(`Signed in as ${res.body.user.displayName} (${res.body.user.role})`);
        const dest = nextPath && nextPath.startsWith('/') ? nextPath : homeForRole(res.body.user.role);
        navigate(dest, { replace: true });
      } else {
        setErrorAnswer(res);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    await doLogin(username, password);
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{BRANCH.name} · team access</p>
          <h1 className="page-title">Staff sign in</h1>
        </div>
        <Link to="/guest" className="btn btn-soft">
          Guest wait lookup <Icon name="arrow" size={16} />
        </Link>
      </div>

      <div className="split">
        <form className="card form" onSubmit={onSubmit} noValidate>
          <fieldset className="form-fields" disabled={submitting}>
            <div className="field">
              <label className="field-label" htmlFor="login-username">
                Username
              </label>
              <div className="input-wrap">
                <input
                  id="login-username"
                  className="input"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="meera, joseph, or ravi"
                />
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="login-password">
                Password
              </label>
              <div className="input-wrap">
                <input
                  id="login-password"
                  className="input"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
              </div>
            </div>
            {errorAnswer && <Problem answer={errorAnswer} compact />}
            <button type="submit" className="btn btn-primary btn-lg btn-block">
              {submitting ? 'Signing in…' : 'Sign in'} <Icon name="lock" size={16} />
            </button>
          </fieldset>
        </form>

        {DEMO_ENABLED && (
          <div className="card" style={{ padding: 24 }}>
            <h2 className="section-title">Demo accounts</h2>
            <p className="section-sub" style={{ marginBottom: 16 }}>
              One-click sign-in with seeded environment credentials for evaluating each role.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="pick-party"
                  disabled={submitting}
                  onClick={() => doLogin(p.username, DEMO_PASSWORDS[p.id])}
                >
                  <Avatar persona={p} size={32} />
                  <div style={{ textAlign: 'left' }}>
                    <strong>{p.name}</strong>
                    <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                      {p.role} · @{p.username}
                    </span>
                  </div>
                  <span className="mono muted" style={{ fontSize: 12 }}>
                    Sign in →
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
