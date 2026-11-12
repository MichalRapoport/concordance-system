import { useState } from 'react';
import { Button, Container } from '@mantine/core';
import { Crosshair, Download, FilePlus, Layers, ListOrdered, Quote, Search } from 'lucide-react';
import { useAuthContext } from './auth/AuthContext';
import DocumentLoader from './components/DocumentLoader';
import SearchFilters from './components/SearchFilters';
import SearchResults from './components/SearchResults';
import WordIndex from './components/WordIndex';
import GroupManager from './components/WordGroups/GroupManager';
import PositionFinder from './components/PositionFinder/PositionFinder';
import PhraseSearch from './components/PhraseSearch/PhraseSearch';
import SubIndexExport from './components/SubIndexExport/SubIndexExport';
import { useDocumentSearch } from './hooks/useDocumentSearch';
import { useSearchFacets } from './hooks/useSearchFacets';
import { EMPTY_FILTERS } from './search/searchFilters';
import { apiScopes, isAuthEnabled } from './auth/msalConfig';

// Short, plain labels with an icon each, so a tab says what it does at a glance.
const SECTIONS = [
  { id: 'search',     icon: Search,      label: 'Search' },
  { id: 'load',       icon: FilePlus,    label: 'Add text' },
  { id: 'wordindex',  icon: ListOrdered, label: 'Word index' },
  { id: 'wordgroups', icon: Layers,      label: 'Word groups' },
  { id: 'position',   icon: Crosshair,   label: 'By position' },
  { id: 'phrases',    icon: Quote,       label: 'Phrases' },
  { id: 'export',     icon: Download,    label: 'Export' },
];

function AuthControls() {
  const { isAuthenticated, instance, accounts } = useAuthContext();

  if (!isAuthEnabled) return null;

  if (isAuthenticated) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="eyebrow" style={{ color: 'var(--ink-soft)' }}>
          {accounts[0]?.name ?? accounts[0]?.username}
        </span>
        <Button
          size="xs"
          variant="default"
          onClick={() => instance.logoutPopup()}
        >
          Sign out
        </Button>
      </div>
    );
  }

  return (
    <Button
      size="xs"
      onClick={() => instance.loginPopup({ scopes: apiScopes })}
    >
      Sign in
    </Button>
  );
}

function Masthead() {
  return (
    <header className="masthead reveal">
      <div>
        <div className="eyebrow">A word index for songs &amp; texts</div>
        <h1 className="masthead-title display">
          Concordance<em>.</em>
        </h1>
      </div>
      <div className="masthead-meta" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <span className="eyebrow">Text retrieval system</span>
        <AuthControls />
      </div>
    </header>
  );
}

function SectionNav({ section, onChange }) {
  return (
    <nav className="section-nav reveal" style={{ '--i': 1 }} aria-label="Sections">
      {SECTIONS.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          type="button"
          className="section-link"
          aria-current={section === id ? 'page' : undefined}
          onClick={() => onChange(id)}
        >
          <Icon size={16} aria-hidden="true" />
          {label}
        </button>
      ))}
    </nav>
  );
}

export default function App() {
  const [section, setSection] = useState('search');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);

  const facets = useSearchFacets(reloadKey);
  const search = useDocumentSearch(filters, reloadKey);

  return (
    <Container
      size="lg"
      px={{ base: 'md', sm: 72 }}
      pb={40}
      className={section === 'wordindex' ? 'fill-viewport' : undefined}
    >
      <Masthead />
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

        {section === 'position' && (
          <PositionFinder reloadKey={reloadKey} onAddDocument={() => setSection('load')} />
        )}

        {section === 'phrases' && (
          <PhraseSearch reloadKey={reloadKey} onAddDocument={() => setSection('load')} />
        )}

        {section === 'export' && (
          <SubIndexExport onManageGroups={() => setSection('wordgroups')} />
        )}
      </main>
    </Container>
  );
}
