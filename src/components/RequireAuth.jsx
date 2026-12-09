import { Link, Navigate, useLocation } from 'react-router-dom';
import { homeForRole, useAuth } from '../state/AuthContext.jsx';
import Icon from './Icon.jsx';

/**
 * Mirrors backend RBAC on frontend routes.
 * - Unauthenticated users are redirected to /login?next=...
 * - Authenticated users without a matching role see an explicit 403 Forbidden screen.
 */
export default function RequireAuth({ roles, children }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="page">
        <div className="problem" role="alert">
          <span className="problem-icon">
            <Icon name="lock" size={20} />
          </span>
          <div className="problem-body">
            <p className="problem-title">Access restricted</p>
            <p className="problem-text">
              Signed in as <strong>{user.displayName}</strong> ({user.role}). This screen requires{' '}
              {roles.join(' or ')} access.
            </p>
            <Link to={homeForRole(user.role)} className="btn btn-primary problem-action">
              Go to your workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
