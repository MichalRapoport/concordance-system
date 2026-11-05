import { useMemo, useState } from 'react';
import { Button, Select, TextInput } from '@mantine/core';
import { Search } from 'lucide-react';
import { useDocumentList } from '../../hooks/useDocumentList';
import { usePhraseSearch } from '../../hooks/usePhraseSearch';
import { pluralize } from '../../utils/format';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import PaginationControls from '../PaginationControls';
import PhraseMatch from './PhraseMatch';
import './PhraseSearch.css';

const PAGE_SIZE = 25;
// The text picker's value for "every text"; a request carries null instead.
const ALL_TEXTS = 'all';
const requestDocId = (value) => (value === ALL_TEXTS ? null : value);

const matchKey = (match) => `${match.doc_id}:${match.start_token}`;

// Why a search found nothing, in the user's terms.
function emptyReason(result, docId) {
  if (result.unknown_words.length > 0) {
    const quoted = result.unknown_words.map((word) => `“${word}”`).join(', ');
    return result.unknown_words.length === 1
      ? `${quoted} is not in any text yet, so the phrase cannot occur.`
      : `${quoted} are not in any text yet, so the phrase cannot occur.`;
  }
  if (docId !== null) return 'Not in this text. Try searching all texts.';
  return 'These words never stand next to each other in this order.';
}

export default function PhraseSearch({ reloadKey, onAddDocument }) {
  const { documents, error: documentsError } = useDocumentList(reloadKey);
  const [text, setText] = useState('');
  const [docId, setDocId] = useState(ALL_TEXTS);
  const [request, setRequest] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [openKey, setOpenKey] = useState(null);

  const { result, error: requestError, isLoading } = usePhraseSearch(request);
  const error = localError ?? requestError;

  const documentOptions = useMemo(
    () => [
      { value: ALL_TEXTS, label: 'All texts' },
      ...documents.map((doc) => ({ value: String(doc.id), label: doc.title || doc.file_name })),
    ],
    [documents]
  );

  // Fall back to all texts when the chosen text was deleted. Adjusting state
  // while rendering (not in an effect) avoids a frame with a stale choice.
  if (
    docId !== ALL_TEXTS &&
    documents.length > 0 &&
    !documents.some((d) => String(d.id) === docId)
  ) {
    setDocId(ALL_TEXTS);
  }

  const search = (changes) => {
    setOpenKey(null);
    setRequest((current) => ({ ...current, offset: 0, ...changes }));
  };

  const submit = () => {
    if (text.trim().split(/\s+/).length < 2) {
      return setLocalError('Type at least two words.');
    }
    setLocalError(null);
    search({ q: text.trim(), docId: requestDocId(docId), limit: PAGE_SIZE });
  };

  // A new text filter re-runs the phrase already searched for.
  const changeDocument = (value) => {
    setDocId(value);
    if (request) search({ docId: requestDocId(value) });
  };

  const pages = result ? Math.ceil(result.total / PAGE_SIZE) : 0;
  const page = result ? Math.floor(result.offset / PAGE_SIZE) : 0;

  return (
    <div>
      <div className="eyebrow reveal" style={{ '--i': 1, marginBottom: 16 }}>
        Find words that stand next to each other, in order, even across a line break
      </div>

      <form
        className="sheet reveal"
        style={{ '--i': 2 }}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="filter-strip ps-strip">
          <div className="filter-cell">
            <TextInput
              label="Phrase"
              variant="unstyled"
              placeholder="e.g. love you"
              value={text}
              onChange={(event) => {
                setLocalError(null);
                setText(event.currentTarget.value);
              }}
            />
          </div>
          <div className="filter-cell">
            <Select
              label="In"
              variant="unstyled"
              data={documentOptions}
              value={docId}
              onChange={changeDocument}
              searchable
              nothingFoundMessage="No matching text"
              allowDeselect={false}
            />
          </div>
          <div className="filter-actions">
            <Button
              type="submit"
              color="dark"
              radius={0}
              loading={isLoading}
              disabled={documents.length === 0}
              leftSection={<Search size={15} />}
            >
              Find
            </Button>
          </div>
        </div>
      </form>

      {error && <ErrorBanner error={error} />}
      {documentsError && <ErrorBanner error={documentsError} />}

      {!result && !documentsError && documents.length === 0 && (
        <div className="ps-empty reveal" style={{ '--i': 3 }}>
          <EmptyState
            icon={<span className="ps-empty-glyph">“ ”</span>}
            title="No texts to search yet"
            description="Load a text first, then come back to find phrases in it."
          >
            {onAddDocument && (
              <Button variant="outline" color="dark" radius={0} onClick={onAddDocument}>
                Add a text
              </Button>
            )}
          </EmptyState>
        </div>
      )}

      {!result && documents.length > 0 && (
        <div className="ps-empty reveal" style={{ '--i': 3 }}>
          <EmptyState
            icon={<span className="ps-empty-glyph">“ ”</span>}
            title="Type a phrase, press Find"
            description="Case and punctuation are ignored, but word order matters: “love you” is not “you love”."
          />
        </div>
      )}

      {result && (
        <section className="sheet ps-result" data-busy={isLoading || undefined}>
          <div className="ps-head">
            <div style={{ minWidth: 0 }}>
              <div className="ps-phrase display">“{result.phrase}”</div>
              <div className="eyebrow" style={{ marginTop: 2 }}>
                {result.total.toLocaleString()} {result.total === 1 ? 'match' : 'matches'}
                {result.documents.length > 1 && ` in ${pluralize(result.documents.length, 'text')}`}
              </div>
            </div>
            {pages > 1 && (
              <PaginationControls
                index={page}
                total={pages}
                onChange={(index) => search({ offset: index * PAGE_SIZE })}
                label="page"
              />
            )}
          </div>

          {result.documents.length > 1 && (
            <div className="filter-chips">
              {result.documents.map((doc) => (
                <button
                  key={doc.doc_id}
                  type="button"
                  className="ps-doc-chip"
                  title="Show only this text"
                  onClick={() => changeDocument(String(doc.doc_id))}
                >
                  {doc.title || doc.file_name}
                  <span className="ps-doc-count">{doc.matches}</span>
                </button>
              ))}
            </div>
          )}

          {result.total === 0 ? (
            <EmptyState
              icon={<span className="ps-empty-glyph">∅</span>}
              title="No matches"
              description={emptyReason(result, request.docId)}
            />
          ) : (
            <div className="ps-list">
              {result.matches.map((match) => (
                <PhraseMatch
                  key={matchKey(match)}
                  match={match}
                  showTitle={result.documents.length > 1}
                  isOpen={openKey === matchKey(match)}
                  onToggle={() =>
                    setOpenKey((key) => (key === matchKey(match) ? null : matchKey(match)))
                  }
                />
              ))}
            </div>
          )}

          <div className="ps-foot">
            Click a match to see the lines around it. <span className="ps-break">/</span> marks a
            line break; text is rebuilt from the word index (lowercase, no punctuation).
          </div>
        </section>
      )}
    </div>
  );
}
