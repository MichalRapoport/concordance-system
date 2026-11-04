import { useEffect, useRef } from 'react';

// A number that rolls in from below when it grows and from above when it
// shrinks, like an odometer. Keying the inner span by value restarts the
// animation on every change.
function Tick({ value }) {
  const previous = useRef(value);
  const direction = value < previous.current ? 'down' : 'up';
  useEffect(() => {
    previous.current = value;
  }, [value]);
  return (
    <span className="pf-tick-box">
      <span key={value} className="pf-tick" data-dir={direction}>
        {value}
      </span>
    </span>
  );
}

function Coordinates({ title, active, items }) {
  return (
    <div className="pf-coord" data-active={active || undefined}>
      <div className="pf-label">{title}</div>
      <div className="pf-coord-values">
        {items.map(([label, value]) => (
          <div key={label}>
            <div className="pf-coord-num">
              <Tick value={value} />
            </div>
            <div className="pf-coord-name">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// The selected word, large, with its place in the whole text and its position
// in both coordinate systems; the system the user searched in is raised.
export default function WordCard({ target, mode, totalWords }) {
  const progress = totalWords ? (target.token_order / totalWords) * 100 : 0;

  return (
    <div className="pf-card">
      <div>
        <div className="pf-label">Word</div>
        <div className="pf-word" key={target.token_order} aria-live="polite">
          {[...target.text].map((letter, i) => (
            <span key={i} style={{ '--i': i }}>
              {letter}
            </span>
          ))}
        </div>
        <div className="pf-progress" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="pf-progress-label">
          Word <Tick value={target.token_order} /> of {totalWords} in the text
        </div>
      </div>

      <div className="pf-coords">
        <Coordinates
          title="Page · Line"
          active={mode === 'page'}
          items={[
            ['Page', target.page],
            ['Line', target.line],
            ['Word', target.word_in_line],
          ]}
        />
        <Coordinates
          title="Paragraph · Sentence"
          active={mode === 'paragraph'}
          items={[
            ['Paragraph', target.paragraph],
            ['Sentence', target.sentence],
            ['Word', target.word_in_sentence],
          ]}
        />
      </div>
    </div>
  );
}
