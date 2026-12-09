import { useState } from 'react';
import BackendBanner from '../../components/BackendBanner.jsx';
import Icon from '../../components/Icon.jsx';
import Problem from '../../components/Problem.jsx';
import SectionTabs from '../../components/SectionTabs.jsx';
import { SkeletonLines } from '../../components/Skeleton.jsx';
import { useToast } from '../../components/Toast.jsx';
import { BRANCH } from '../../data/restaurant.js';
import { useUsers } from '../../hooks/useTableTurn.js';
import { useApp } from '../../state/AppContext.jsx';

export default function Users() {
  const { post, patch } = useApp();
  const toast = useToast();
  const usersQuery = useUsers();

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState('staff');
  const [password, setPassword] = useState('');
  const [answer, setAnswer] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function createUser(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await post('/users', { username, displayName, role, password });
      setAnswer(res);
      if (res.ok) {
        toast.push(`Created account @${res.body.username} (${res.body.role})`);
        setUsername('');
        setDisplayName('');
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleActive(u) {
    const res = await patch(`/users/${u.id}`, { isActive: !u.isActive });
    if (res.ok) toast.push(`${u.displayName} is now ${res.body.isActive ? 'active' : 'disabled'}`);
  }

  const users = usersQuery.data?.users ?? [];

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">{BRANCH.name} · team accounts</p>
          <h1 className="page-title">Team</h1>
        </div>
        <SectionTabs personaId="manager" />
      </div>

      {usersQuery.isError && usersQuery.error?.networkError && (
        <BackendBanner error={usersQuery.error} onRetry={() => usersQuery.refetch()} />
      )}

      <div className="split">
        <form className="card form" onSubmit={createUser} noValidate>
          <fieldset className="form-fields" disabled={submitting}>
            <h2 className="section-title">Add team member</h2>
            <div className="field">
              <label className="field-label" htmlFor="new-username">
                Username
              </label>
              <input
                id="new-username"
                className="input mono"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="priya"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="new-display">
                Display name
              </label>
              <input
                id="new-display"
                className="input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Priya"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="new-role">
                Role
              </label>
              <select id="new-role" className="input" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="host">Host</option>
                <option value="staff">Floor staff</option>
                <option value="manager">Manager</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="new-password">
                Password (min 8 chars)
              </label>
              <input
                id="new-password"
                className="input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {answer && !answer.ok && <Problem answer={answer} compact />}
            <button type="submit" className="btn btn-primary btn-lg btn-block">
              Create account <Icon name="plus" size={18} />
            </button>
          </fieldset>
        </form>

        <div>
          <h2 className="section-title">Active accounts</h2>
          {usersQuery.isLoading ? (
            <SkeletonLines rows={4} label="Loading team accounts" />
          ) : (
            <div className="table-card">
              <table className="table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Name</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th aria-label="Toggle" />
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="mono strong">@{u.username}</td>
                      <td>{u.displayName}</td>
                      <td>
                        <span className="pill pill-muted">{u.role}</span>
                      </td>
                      <td>
                        <span className={`pill ${u.isActive ? 'pill-ok' : 'pill-muted'}`}>
                          {u.isActive ? 'active' : 'disabled'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-soft"
                          style={{ minHeight: 30, fontSize: 12 }}
                          onClick={() => toggleActive(u)}
                        >
                          {u.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
