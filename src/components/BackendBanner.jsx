import Icon from './Icon.jsx';

export default function BackendBanner({ error, onRetry }) {
  if (!error?.networkError) return null;
  return (
    <div className="problem backend-banner" role="alert">
      <span className="problem-icon"><Icon name="alert" size={20} /></span>
      <div className="problem-body">
        <p className="problem-title">{error.body?.title || 'Backend unreachable'}</p>
        <p className="problem-text">
          {error.body?.detail || 'Cannot reach the TableTurn API server. Check that the backend is running.'}
        </p>
        {onRetry && (
          <button type="button" className="btn btn-soft problem-action" onClick={onRetry}>
            Retry connection
          </button>
        )}
      </div>
    </div>
  );
}
