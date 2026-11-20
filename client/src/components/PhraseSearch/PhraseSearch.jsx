import { useMemo, useState } from 'react';
import { Button, Select, TextInput } from '@mantine/core';
import { Search } from 'lucide-react';
import { searchPhrase } from '../../api/phrases';
import { useDocumentList } from '../../hooks/useDocumentList';
import { useRequest } from '../../hooks/useRequest';
import { pluralize } from '../../utils/format';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import PaginationControls from '../PaginationControls';
import PhraseMatch from './PhraseMatch';
import './PhraseSearch.css';

const PAGE_SIZE = 25;
const GLYPH = <span className="empty-glyph">“ ”</span>;

// Why a search found nothing, in the user's terms.
function emptyReason(result) {
  const unknown = result.unknown_words;
  if (unknown.length > 0) {
    const quoted = unknown.map((word) => `“${word}”`).join(', ');
    return `${quoted} ${unknown.length === 1 ? 'is' : 'are'} not in any text yet, so the phrase cannot occur.`;
  }
  if (result.doc_id !== null) return 'Not in this text. Try searching all texts.';
  return 'These words never stand next to each other in this order.';
}

export default function PhraseSearch({ reloadKey, onAddDocument }) {
  const { documents, error: documentsError, retry: retryDocuments } = useDocumentList(reloadKey);
  const [text, setText] = useState('');
  const [docId, setDocId] = useState(null); // null = all texts
  const [request, setRequest] = useState(null);
  const [openKey, setOpenKey] = useState(null);
  const { result, error, isLoading } = useRequest(
    searchPhrase,
    request,
    'Failed to search for the phrase.'
  );

  const documentOptions = useMemo(
    () => documents.map((doc) => ({ value: String(doc.id), label: doc.title || doc.file_name })),
    [documents]
  );
  // A deleted text is no longer an option, so the picker falls back to all texts.
  const selectedDocId = documentOptions.some((option) => option.value === docId) ? docId : null;

  const search = (changes) => {
    setOpenKey(null);
    setRequest((current) => ({ ...current, offset: 0, ...changes }));
  };

  // Picking a text re-runs the phrase already searched for.
  const changeDocument = (value) => {
    setDocId(value);
    if (request) search({ docId: value });
  };

  const pages = result ? Math.ceil(result.total / PAGE_SIZE) : 0;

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
          search({ q: text.trim(), docId: selectedDocId, limit: PAGE_SIZE });
        }}
      >
        <div className="filter-strip ps-strip">
          <div className="filter-cell">
            <TextInput
              label="Phrase"
              variant="unstyled"
              placeholder="e.g. love you"
              value={text}
              onChange={(event) => setText(event.currentTarget.value)}
            />
          </div>
          <div className="filter-cell">
            <Select
              label="In"
              variant="unstyled"
              placeholder="All texts"
              data={documentOptions}
              value={selectedDocId}
              onChange={changeDocument}
              searchable
              clearable
              nothingFoundMessage="No matching text"
            />
          </div>
          <div className="filter-actions">
            <Button
              type="submit"
              color="dark"
              radius={0}
              loading={isLoading}
              disabled={documents.length === 0 || text.trim() === ''}
              leftSection={<Search size={15} />}
            >
              Find
            </Button>
          </div>
        </div>
      </form>

      {error && <ErrorBanner title="The search couldn't be run" error={error.message} />}
      {documentsError && (
        <ErrorBanner title="Couldn't load your texts" error={documentsError} onRetry={retryDocuments} />
      )}

      {!result && !documentsError && (
        <div className="empty-panel reveal" style={{ '--i': 3 }}>
          {documents.length === 0 ? (
            <EmptyState
              icon={GLYPH}
              title="No texts to search yet"
              description="Load a text first, then come back to find phrases in it."
            >
              {onAddDocument && (
                <Button variant="outline" color="dark" radius={0} onClick={onAddDocument}>
                  Add a text
                </Button>
              )}
            </EmptyState>
          ) : (
            <EmptyState
              icon={GLYPH}
              title="Type a phrase, press Find"
              description="Case and punctuation are ignored, but word order matters: “love you” is not “you love”."
            />
          )}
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
                index={Math.floor(result.offset / PAGE_SIZE)}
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
                  className="chip ps-doc-chip"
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
            <EmptyState icon={GLYPH} title="No matches" description={emptyReason(result)} />
          ) : (
            <div className="ps-list">
              {result.matches.map((match) => {
                const key = `${match.doc_id}:${match.start_token}`;
                return (
                  <PhraseMatch
                    key={key}
                    match={match}
                    showTitle={result.documents.length > 1}
                    isOpen={openKey === key}
                    onToggle={() => setOpenKey(openKey === key ? null : key)}
                  />
                );
              })}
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
