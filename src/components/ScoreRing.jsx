export default function ScoreRing({ value, label, sublabel, invert = false, size = 132 }) {
  const r = size / 2 - 11;
  const circumference = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  const offset = circumference - (pct / 100) * circumference;

  // invert=true → low numbers are good (robotic score)
  const good = invert ? pct <= 25 : pct >= 70;
  const mid = invert ? pct <= 55 : pct >= 45;
  const tone = good ? 'good' : mid ? 'mid' : 'bad';

  return (
    <div className={`score-ring tone-${tone}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ring-track"
          strokeWidth="9"
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ring-value"
          strokeWidth="9"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">
        <span className="ring-number">{Math.round(pct)}</span>
        <span className="ring-label">{label}</span>
      </div>
      {sublabel && <p className="ring-sub">{sublabel}</p>}
    </div>
  );
}
