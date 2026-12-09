export function SkeletonLines({ rows = 4, label = 'Loading' }) {
  return (
    <div className="skeleton-box" role="status" aria-live="polite" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton-line" style={{ width: `${92 - (i % 3) * 14}%` }} />
      ))}
    </div>
  );
}

export function SkeletonFloor({ label = 'Loading floor' }) {
  return (
    <div className="skeleton-floor" role="status" aria-live="polite" aria-label={label}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="skeleton-tile" />
      ))}
    </div>
  );
}
