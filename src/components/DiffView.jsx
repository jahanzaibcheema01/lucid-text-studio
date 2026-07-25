import { useMemo } from 'react';
import { diffWords } from '../engine/humanize.js';

export default function DiffView({ before, after }) {
  const parts = useMemo(() => diffWords(before, after), [before, after]);

  if (!before.trim() || !after.trim()) {
    return <p className="empty-note">Rewrite something first and the changes will show up here.</p>;
  }

  return (
    <div className="diff-view">
      <div className="diff-legend">
        <span className="chip chip-removed">removed</span>
        <span className="chip chip-added">added</span>
      </div>
      <p className="diff-body">
        {parts.map((p, i) => (
          <span key={i} className={`diff-${p.type}`}>
            {p.text}
          </span>
        ))}
      </p>
    </div>
  );
}
