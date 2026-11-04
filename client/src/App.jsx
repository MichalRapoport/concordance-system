import { useEffect, useState } from 'react';
import { Container } from '@mantine/core';
import DocumentLoader from './components/DocumentLoader';
import SearchFilters from './components/SearchFilters';
import SearchResults from './components/SearchResults';
import WordIndex from './components/WordIndex';
import GroupManager from './components/WordGroups/GroupManager';
import { useDocumentSearch } from './hooks/useDocumentSearch';
import { useSearchFacets } from './hooks/useSearchFacets';
import { EMPTY_FILTERS } from './search/searchFilters';

const BACKEND_LABELS = { checking: 'Connecting…', ok: '', offline: 'Index offline' };

const SECTIONS = [
  { id: 'search',     numeral: 'I',   label: 'Search the index' },
  { id: 'load',       numeral: 'II',  label: 'Add a text' },
  { id: 'wordindex',  numeral: 'III', label: 'Word list & index' },
  { id: 'wordgroups', numeral: 'IV',  label: 'Word groups' },
];

function Masthead({ backendStatus }) {
  return (
    <header className="masthead reveal">
      <div>
        <div className="eyebrow">A word index for songs &amp; texts</div>
        <h1 className="masthead-title display">
          Concordance<em>.</em>
        </h1>
      </div>
      <div className="masthead-meta">
        <span className="eyebrow">
          <span className="status-dot" data-status={backendStatus} />
          {BACKEND_LABELS[backendStatus]}
        </span>
        <span className="eyebrow">Text retrieval system</span>
      </div>
    </header>
  );
}

function SectionNav({ section, onChange }) {
  return (
    <nav className="section-nav reveal" style={{ '--i': 1 }} aria-label="Sections">
      {SECTIONS.map(({ id, numeral, label }) => (
        <button
          key={id}
          type="button"
          className="section-link"
          aria-current={section === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          <span className="numeral">{numeral}.</span>
          {label}
        </button>
      ))}
    </nav>
  );
}

export default function App() {
  const [backendStatus, setBackendStatus] = useState('checking');
  const [section, setSection] = useState('search');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);

  const facets = useSearchFacets(reloadKey);
  const search = useDocumentSearch(filters, reloadKey);

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => setBackendStatus(data.status === 'ok' ? 'ok' : 'offline'))
      .catch(() => setBackendStatus('offline'));
  }, []);

  return (
    <Container
      size="lg"
      px={{ base: 'md', sm: 72 }}
      pb={40}
      className={section === 'wordindex' ? 'fill-viewport' : undefined}
    >
      <Masthead backendStatus={backendStatus} />
      <SectionNav section={section} onChange={setSection} />

      <main
        key={section}
        className={section === 'wordindex' ? 'fill-column' : undefined}
        style={{ paddingTop: 28 }}
      >
        {section === 'search' && (
          <>
            <SearchFilters filters={filters} facets={facets} onChange={setFilters} />
            <SearchResults
              {...search}
              onFiltersChange={setFilters}
              onAddDocument={() => setSection('load')}
              onDocumentDeleted={() => setReloadKey((key) => key + 1)}
            />
          </>
        )}

        {section === 'load' && (
          <DocumentLoader
            facets={facets}
            onLoaded={() => setReloadKey((key) => key + 1)}
            onViewSearch={() => {
              setFilters(EMPTY_FILTERS);
              setSection('search');
            }}
          />
        )}

        {section === 'wordindex' && (
          <WordIndex reloadKey={reloadKey} />
        )}

        {section === 'wordgroups' && (
          <GroupManager />
        )}
      </main>
    </Container>
  );
}
