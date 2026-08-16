const STYLES = {
  low: 'bg-signal-low/15 text-signal-low border-signal-low/30',
  medium: 'bg-signal-medium/15 text-signal-medium border-signal-medium/30',
  high: 'bg-signal-high/15 text-signal-high border-signal-high/30',
  critical: 'bg-signal-critical/15 text-signal-critical border-signal-critical/30',
};

export default function SeverityBadge({ severity }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-display font-semibold uppercase tracking-wide border ${STYLES[severity] || STYLES.low}`}>
      {severity}
    </span>
  );
}
