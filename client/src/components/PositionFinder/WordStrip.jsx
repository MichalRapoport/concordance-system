import { useLayoutEffect, useRef, useState } from 'react';

// The found line or sentence, one button per word. An accent-coloured marker sits
// behind the target word and glides to the next one as the user steps, so the
// eye follows the movement instead of re-reading the line. The parent remounts
// this component (via `key`) for each new line or sentence: the words then
// re-typeset, sliding in from the side the user is moving towards.
export default function WordStrip({ tokens, target, direction, onSelect }) {
  const lineRef = useRef(null);
  const [marker, setMarker] = useState(null);
  const targetOrder = target?.token_order ?? null;

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line || targetOrder === null) {
      setMarker(null);
      return undefined;
    }
    const measure = () => {
      const el = line.querySelector(`[data-token="${targetOrder}"]`);
      if (!el) return;
      setMarker({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
    };
    measure();
    // Re-measure when the line re-wraps (window resize, fonts loading).
    const observer = new ResizeObserver(measure);
    observer.observe(line);
    return () => observer.disconnect();
  }, [targetOrder, tokens]);

  if (tokens.length === 0) {
    return (
      <div className="pf-line pf-line-empty">
        <span>¶</span> This line holds only punctuation, so it has no words.
      </div>
    );
  }

  return (
    <div className="pf-line" ref={lineRef} data-direction={direction}>
      {marker && (
        <span
          className="pf-marker"
          aria-hidden="true"
          style={{
            '--x': `${marker.x}px`,
            '--y': `${marker.y}px`,
            width: marker.w,
            height: marker.h,
          }}
        />
      )}
      {tokens.map((token, i) => {
        const isTarget = token.token_order === targetOrder;
        return (
          <button
            key={token.token_order}
            type="button"
            className="pf-token"
            data-token={token.token_order}
            data-target={isTarget || undefined}
            aria-pressed={isTarget}
            aria-label={`Word ${i + 1}: ${token.text}`}
            style={{ '--i': i }}
            onClick={() => onSelect(token.token_order)}
          >
            <sup>{i + 1}</sup>
            <span className="pf-token-text">{token.text}</span>
          </button>
        );
      })}
    </div>
  );
}
