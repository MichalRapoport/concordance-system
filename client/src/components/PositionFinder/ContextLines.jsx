import { useState } from 'react';
import { useKwic } from '../../hooks/useKwic';
import KwicLines from '../WordIndex/KwicLines';
import ErrorBanner from '../WordIndex/ErrorBanner';
import LoadingState from '../WordIndex/LoadingState';
import './PositionFinder.css';

// Converts a document-wide line number to "page · line on that page".
function pageLineLabel(lineNum, pages) {
  let before = 0;
  for (const { page, lines } of pages ?? []) {
    if (lineNum <= before + lines) return `p${page} · ${lineNum - before}`;
    before += lines;
  }
  return String(lineNum);
}

// The two lines before and after the target's line, from the KWIC endpoint.
// The request is anchored to the line, not the word: stepping along a line
// keeps the loaded lines and only moves the highlight. `isTarget` overrides
// which words are highlighted (by default only the target word).
export default function ContextLines({ docId, target, pages, isTarget }) {
  const anchorFor = () => ({
    doc_id: docId,
    line_num: target.line_num,
    token_order: target.token_order,
  });
  const [anchor, setAnchor] = useState(anchorFor);
  if (anchor.doc_id !== docId || anchor.line_num !== target.line_num) setAnchor(anchorFor());

  const { kwic, error } = useKwic(anchor, 2);

  if (error) return <ErrorBanner compact title="Couldn't load the surrounding lines" error={error} />;
  if (!kwic) return <LoadingState label="Loading surrounding lines…" />;

  return (
    <div className="pf-context">
      <KwicLines
        lines={kwic.lines}
        currentLine={kwic.line_num}
        isTarget={isTarget ?? ((token) => token.token_order === target.token_order)}
        gutter={(line) => pageLineLabel(line.line_num, pages)}
      />
    </div>
  );
}
