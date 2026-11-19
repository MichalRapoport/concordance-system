import { useState } from 'react';
import { Button, Container } from '@mantine/core';
import DocumentLoader from './components/DocumentLoader';
import LoginPage from './components/LoginPage';
import SearchFilters from './components/SearchFilters';
import SearchResults from './components/SearchResults';
import WordIndex from './components/WordIndex';
import GroupManager from './components/WordGroups/GroupManager';
import Statistics from './components/Statistics/Statistics';
import XmlBackup from './components/XmlBackup/XmlBackup';
import { useAuth } from './hooks/useAuth';
import { useDocumentSearch } from './hooks/useDocumentSearch';
import { useSearchFacets } from './hooks/useSearchFacets';
import { EMPTY_FILTERS } from './search/searchFilters';

const SECTIONS = [
  { id: 'search',     numeral: 'I',   label: 'Search the index' },
  { id: 'load',       numeral: 'II',  label: 'Add a text' },
  { id: 'wordindex',  numeral: 'III', label: 'Word list & index' },
  { id: 'wordgroups', numeral: 'IV',  label: 'Word groups' },
  { id: 'statistics', numeral: 'V',   label: 'Statistics' },
  { id: 'backup',     numeral: 'VI',  label: 'Backup' },
];

function Masthead({ user, onLogout }) {
  return (
    <header className="masthead reveal">
      <h1 className="masthead-title display">
        Concordance<em>.</em>
      </h1>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="eyebrow" style={{ color: 'var(--ink-soft)' }}>{user.name}</span>
        <Button size="xs" variant="default" onClick={onLogout}>Sign out</Button>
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
  const { user, isLoading, logout } = useAuth();
  const [section, setSection] = useState('search');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);

  const facets = useSearchFacets(reloadKey);
  const search = useDocumentSearch(filters, reloadKey);

  if (isLoading) return null;
  if (!user) return <LoginPage />;

  return (
    <Container
      size="lg"
      px={{ base: 'md', sm: 72 }}
      pb={40}
      className={section === 'wordindex' ? 'fill-viewport' : undefined}
    >
      <Masthead user={user} onLogout={logout} />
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

        {section === 'wordindex' && <WordIndex reloadKey={reloadKey} />}

        {section === 'wordgroups' && <GroupManager />}

        {section === 'statistics' && <Statistics />}

        {section === 'backup' && (
          <XmlBackup onImported={() => setReloadKey((key) => key + 1)} />
        )}
      </main>
    </Container>
  );
}
