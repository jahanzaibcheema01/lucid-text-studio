import { fleschLabel } from '../engine/humanize.js';

function Metric({ label, value, hint }) {
  return (
    <div className="metric">
      <span className="metric-value">{value}</span>
      <span className="metric-label">{label}</span>
      {hint && <span className="metric-hint">{hint}</span>}
    </div>
  );
}

function IssueList({ title, icon, items, empty, render }) {
  return (
    <div className="issue-block">
      <h4>
        <span aria-hidden="true">{icon}</span> {title}
        <span className="issue-count">{items.length}</span>
      </h4>
      {items.length === 0 ? (
        <p className="issue-clear">{empty}</p>
      ) : (
        <ul>{items.slice(0, 12).map(render)}</ul>
      )}
      {items.length > 12 && <p className="issue-more">+{items.length - 12} more</p>}
    </div>
  );
}

export default function Insights({ analysis }) {
  const { readability: read, rhythm, robotic } = analysis;

  return (
    <div className="insights">
      <div className="metric-grid">
        <Metric label="Words" value={analysis.words} />
        <Metric label="Sentences" value={analysis.sentences} />
        <Metric label="Read time" value={`${analysis.readTimeMin}m`} />
        <Metric label="Reading ease" value={read.flesch} hint={fleschLabel(read.flesch)} />
        <Metric label="Grade level" value={read.grade} hint="US school grade" />
        <Metric
          label="Sentence rhythm"
          value={`${rhythm.score}`}
          hint={rhythm.score < 40 ? 'Too uniform' : 'Good variation'}
        />
      </div>

      {robotic.factors.length > 0 && (
        <div className="factor-block">
          <h4>What drives the machine-like score</h4>
          {robotic.factors.map((f) => (
            <div key={f.label} className="factor-row">
              <div className="factor-head">
                <span>{f.label}</span>
                <span className="factor-detail">{f.detail}</span>
              </div>
              <div className="factor-track">
                <div className="factor-fill" style={{ width: `${Math.min(100, f.weight * 2.8)}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}

      <IssueList
        title="AI clichés"
        icon="🚩"
        items={analysis.cliches}
        empty="None left — nice."
        render={(c, i) => (
          <li key={i}>
            <code>{c.text}</code>
            <span className="issue-reason">{c.reason}</span>
          </li>
        )}
      />

      <IssueList
        title="Passive voice"
        icon="🌀"
        items={analysis.passive}
        empty="All active. Good."
        render={(p, i) => (
          <li key={i}>
            <code>{p.text}</code>
            <span className="issue-reason">Try naming who does it</span>
          </li>
        )}
      />

      <IssueList
        title="Hedging"
        icon="🤏"
        items={analysis.hedges}
        empty="Confident throughout."
        render={(h, i) => (
          <li key={i}>
            <code>{h.text}</code>
            <span className="issue-reason">Weakens the claim</span>
          </li>
        )}
      />

      <IssueList
        title="Repeated words"
        icon="🔁"
        items={analysis.repetition}
        empty="Good variety."
        render={(r) => (
          <li key={r.word}>
            <code>{r.word}</code>
            <span className="issue-reason">used {r.count}×</span>
          </li>
        )}
      />

      <IssueList
        title="Overlong sentences"
        icon="📏"
        items={analysis.longSentences}
        empty="All a comfortable length."
        render={(s) => (
          <li key={s.index}>
            <code>{s.text.slice(0, 60)}…</code>
            <span className="issue-reason">{s.words} words</span>
          </li>
        )}
      />
    </div>
  );
}
