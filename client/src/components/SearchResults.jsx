import { useState } from 'react';
import { ActionIcon, Alert, Button, Loader, Tooltip } from '@mantine/core';
import { AlertCircle, FileUp, Trash2 } from 'lucide-react';
import { styles as iconStyles } from './common/actionIconStyles';
import { deleteDocument } from '../api/documents';
import { getErrorMessage } from '../api/errors';
import NoResults from './NoResults';
import { hasActiveFilters } from '../search/searchFilters';
import { pluralize } from '../utils/format';

const SKELETON_ROWS = 6;
// Rows past this index appear together, so long lists don't trickle in.
const MAX_STAGGER = 12;

const entryNumber = (index) => `№ ${String(index + 1).padStart(2, '0')}`;

function Empty() {
  return <span className="entry-empty">—</span>;
}

function EmptyLibrary({ onAddDocument }) {
  return (
    <div className="sheet reveal" style={{ '--i': 3, padding: '56px 24px', textAlign: 'center' }}>
      <div className="eyebrow">The index is blank</div>
      <p className="display" style={{ fontSize: '2rem', margin: '10px 0 8px' }}>
        No texts have been set yet.
      </p>
      <p style={{ color: 'var(--ink-soft)', margin: '0 auto 20px', maxWidth: 380 }}>
        Add your first song or text and every word in it becomes searchable.
      </p>
      <Button leftSection={<FileUp size={16} />} onClick={onAddDocument}>
        Add a text
      </Button>
    </div>
  );
}

function LedgerHead({ ranked }) {
  return (
    <div className="ledger-head eyebrow">
      <span>№</span>
      <span>Title</span>
      <span>Artist / Author</span>
      <span>Album</span>
      <span>Year</span>
      <span>Genre</span>
      {ranked && <span style={{ textAlign: 'right' }}>Matches</span>}
      <span />
    </div>
  );
}

function SkeletonRows() {
  return Array.from({ length: SKELETON_ROWS }, (_, row) => (
    <div key={row} className="ledger-row" aria-hidden>
      {['60%', '85%', '70%', '75%', '80%', '70%'].map((width, column) => (
        <div key={column} className="skeleton-line" style={{ width }} />
      ))}
    </div>
  ));
}

// One index entry. The match bar is relative to the best-matching song, so
// the ranking reads at a glance.
function LedgerRow({ doc, index, ranked, maxMatches, onDelete }) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const stagger = { '--i': Math.min(index, MAX_STAGGER) };

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteDocument(doc.id);
      onDelete?.();
    } catch (error) {
      setDeleteError(getErrorMessage(error, 'Failed to delete document'));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="ledger-row reveal" style={stagger}>
      <span className="entry-num">{entryNumber(index)}</span>
      <div className="cell-title" style={{ minWidth: 0 }}>
        <div className="entry-title">{doc.title || doc.file_name}</div>
        {doc.title && <div className="entry-file">{doc.file_name}</div>}
      </div>
      <span className="entry-artist">{doc.author || <Empty />}</span>
      <span className="cell-album">{doc.album || <Empty />}</span>
      <span className="cell-year entry-meta">{doc.publication_year ?? <Empty />}</span>
      <span className="cell-genre">
        {doc.genre ? <span className="genre-tag">{doc.genre}</span> : <Empty />}
      </span>
      {ranked && (
        <div className="cell-match match" style={stagger}>
          <div className="match-bar">
            <span style={{ width: `${((doc.match_count ?? 0) / maxMatches) * 100}%` }} />
          </div>
          <span className="match-count">{doc.match_count ?? 0}</span>
        </div>
      )}
      <Tooltip label={deleteError} opened={Boolean(deleteError)} color="red" withArrow>
        <ActionIcon
          {...iconStyles.deleteAction}
          loading={deleting}
          onClick={handleDelete}
          aria-label="Delete document"
        >
          <Trash2 size={13} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

export default function SearchResults({
  documents,
  searchedFilters,
  isLoading,
  error,
  onFiltersChange,
  onAddDocument,
  onDocumentDeleted,
}) {
  const word = searchedFilters.word.trim();
  const ranked = Boolean(word);
  const isFirstLoad = isLoading && documents.length === 0;
  const maxMatches = Math.max(1, ...documents.map((doc) => doc.match_count ?? 0));

  if (error) {
    return (
      <Alert
        mt="xl"
        color="vermilion"
        variant="outline"
        title="The search could not be run"
        icon={<AlertCircle size={18} />}
      >
        {error}
      </Alert>
    );
  }

  if (!isLoading && documents.length === 0) {
    return hasActiveFilters(searchedFilters) ? (
      <div className="reveal" style={{ '--i': 3, marginTop: 36 }}>
        <NoResults filters={searchedFilters} onApplyFilters={onFiltersChange} />
      </div>
    ) : (
      <div style={{ marginTop: 36 }}>
        <EmptyLibrary onAddDocument={onAddDocument} />
      </div>
    );
  }

  return (
    <section aria-label="Results">
      <div className="ledger-caption reveal" style={{ '--i': 3 }}>
        <div className="ledger-count" aria-live="polite">
          {isFirstLoad ? (
            'Reading the index…'
          ) : (
            <>
              {pluralize(documents.length, 'song')}
              {ranked && (
                <>
                  {' '}
                  with <span className="term">“{word}”</span>
                </>
              )}
            </>
          )}
        </div>
        <span className="eyebrow">
          {isLoading && !isFirstLoad && <Loader size={10} color="dark" mr={8} />}
          {ranked ? 'Ranked by occurrences' : 'Sorted by title'}
        </span>
      </div>

      <div
        className="ledger sheet reveal"
        style={{ '--i': 4 }}
        data-ranked={ranked || undefined}
        data-busy={(isLoading && !isFirstLoad) || undefined}
      >
        <LedgerHead ranked={ranked} />
        <div className="ledger-body">
          {isFirstLoad ? (
            <SkeletonRows />
          ) : (
            documents.map((doc, index) => (
              <LedgerRow
                key={doc.id}
                doc={doc}
                index={index}
                ranked={ranked}
                maxMatches={maxMatches}
                onDelete={onDocumentDeleted}
              />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
