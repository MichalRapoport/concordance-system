import { usePositionBounds } from '../../hooks/usePosition';
import ContextLines from '../PositionFinder/ContextLines';

// Whether a token is one of the match's phrase words.
const inPhrase = (match) => (token) =>
  token.token_order >= match.start_token && token.token_order <= match.end_token;

// The words of one part of the line (before, phrase or after). A slash marks
// where the text moves to the next line, as lyrics are usually quoted.
function Words({ tokens, previous }) {
  return tokens.map((token, i) => {
    const before = i === 0 ? previous : tokens[i - 1];
    const lineBreak = before && before.line_num !== token.line_num;
    return (
      <span key={token.token_order}>
        {i > 0 && ' '}
        {lineBreak && <span className="ps-break">/ </span>}
        {token.text}
      </span>
    );
  });
}

function MatchContext({ match }) {
  const bounds = usePositionBounds(match.doc_id);
  return (
    <div className="ps-context">
      <ContextLines
        docId={match.doc_id}
        target={{ line_num: match.line_num, token_order: match.start_token }}
        pages={bounds?.pages}
        isTarget={inPhrase(match)}
      />
    </div>
  );
}

// One row of the concordance: where the match is, then the words before it,
// the phrase itself and the words after it, lined up in columns. Clicking the
// row opens the surrounding lines.
export default function PhraseMatch({ match, showTitle, isOpen, onToggle }) {
  const before = match.tokens.filter((t) => t.token_order < match.start_token);
  const phrase = match.tokens.filter(inPhrase(match));
  const after = match.tokens.filter((t) => t.token_order > match.end_token);

  return (
    <>
      <button type="button" className="ps-row" aria-expanded={isOpen} onClick={onToggle}>
        <span className="ps-where">
          {showTitle && <span className="ps-title">{match.title || match.file_name}</span>}
          <span>
            Page {match.page} · Line {match.line}
          </span>
          <span>
            Paragraph {match.paragraph} · Sentence {match.sentence}
          </span>
        </span>
        <span className="ps-left">
          <span>
            <Words tokens={before} />
          </span>
        </span>
        <span className="ps-hit">
          <Words tokens={phrase} previous={before.at(-1)} />
        </span>
        <span className="ps-right">
          <Words tokens={after} previous={phrase.at(-1)} />
        </span>
      </button>
      {isOpen && <MatchContext match={match} />}
    </>
  );
}
