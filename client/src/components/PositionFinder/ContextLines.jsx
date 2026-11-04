import { useMemo } from 'react';
import { useKwic } from '../../hooks/useKwic';

// Converts a document-wide line number to "page · line on that page".
function pageLineLabel(lineNum, pages) {
  let before = 0;
  for (const { page, lines } of pages ?? []) {
    if (lineNum <= before + lines) return `p${page} · ${lineNum - before}`;
    before += lines;
  }
  return String(lineNum);
}

// The two lines before and after the target word, reusing the KWIC endpoint.
export default function ContextLines({ docId, tokenOrder, pages }) {
  const occurrence = useMemo(
    () => ({ doc_id: docId, token_order: tokenOrder }),
    [docId, tokenOrder]
  );
  const { kwic, error } = useKwic(occurrence, 2);

  if (error) return <div className="pf-context pf-context-note">{error}</div>;
  if (!kwic) return <div className="pf-context pf-context-note">Loading surrounding lines…</div>;

  return (
    <div className="pf-context">
      {kwic.lines.map((line) => (
        <div
          key={line.line_num}
          className="pf-context-line"
          data-current={line.line_num === kwic.line_num || undefined}
        >
          <span className="pf-context-gutter">{pageLineLabel(line.line_num, pages)}</span>
          <span>
            {line.tokens.length === 0 && <span style={{ opacity: 0.4 }}>¶</span>}
            {line.tokens.map((token, i) => (
              <span key={token.token_order}>
                {i > 0 && ' '}
                {token.is_target ? <mark>{token.text}</mark> : token.text}
              </span>
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}
