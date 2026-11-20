const isServerTarget = (token) => token.is_target;
const lineNumber = (line) => line.line_num;

// The rows of a keyword-in-context window: a gutter label, then the line's
// words. The current line is washed and the target word set in uppercase
// in the accent colour. `isTarget` and `gutter` let callers choose what to highlight
// and how to number the lines.
export default function KwicLines({
  lines,
  currentLine,
  isTarget = isServerTarget,
  gutter = lineNumber,
}) {
  return lines.map((line) => {
    const isCurrent = line.line_num === currentLine;
    return (
      <div
        key={line.line_num}
        data-target-line={isCurrent || undefined}
        style={{
          display: 'grid',
          gridTemplateColumns: '4.5rem minmax(0, 1fr)',
          padding: '3px 20px',
          background: isCurrent ? 'var(--accent-wash)' : 'transparent',
          color: isCurrent ? 'var(--ink)' : 'var(--ink-soft)',
        }}
      >
        <span
          style={{ textAlign: 'right', paddingRight: 16, color: 'var(--ink-soft)', fontSize: 12 }}
        >
          {gutter(line)}
        </span>
        <span style={{ overflowWrap: 'anywhere' }}>
          {line.tokens.length === 0 && <span style={{ opacity: 0.4 }}>¶</span>}
          {line.tokens.map((token, i) => (
            <span key={token.token_order}>
              {i > 0 && ' '}
              {isTarget(token) ? (
                <strong style={{ color: 'var(--accent)', textTransform: 'uppercase' }}>
                  {token.text}
                </strong>
              ) : (
                token.text
              )}
            </span>
          ))}
        </span>
      </div>
    );
  });
}
