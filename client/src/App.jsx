import { useState } from 'react';
import { AppShell } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import Navbar from './components/Layout/Navbar';
import Sidebar from './components/Layout/Sidebar';
import PageHeader from './components/Layout/PageHeader';
import SummaryCards from './components/SummaryCards';
import DocumentLoader from './components/DocumentLoader';
import SearchFilters from './components/SearchFilters';
import SearchResults from './components/SearchResults';
import WordIndex from './components/WordIndex';
import GroupManager from './components/WordGroups/GroupManager';
import PositionFinder from './components/PositionFinder/PositionFinder';
import PhraseSearch from './components/PhraseSearch/PhraseSearch';
import SubIndexExport from './components/SubIndexExport/SubIndexExport';
import Statistics from './components/Statistics/Statistics';
import XmlBackup from './components/XmlBackup/XmlBackup';
import LoginPage from './components/LoginPage';
import { useAuth } from './hooks/useAuth';
import { useDocumentSearch } from './hooks/useDocumentSearch';
import { useSearchFacets } from './hooks/useSearchFacets';
import { EMPTY_FILTERS } from './search/searchFilters';

export default function App() {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) return null;
  if (!user) return <LoginPage />;

  return <Workspace user={user} onLogout={logout} />;
}

// The signed-in app. Kept separate so its data hooks only run with a session.
function Workspace({ user, onLogout }) {
  const [section, setSection] = useState('search');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [reloadKey, setReloadKey] = useState(0);
  const [navOpened, { toggle: toggleNav, close: closeNav }] = useDisclosure(false);

  const facets = useSearchFacets(reloadKey);
  const search = useDocumentSearch(filters, reloadKey);

  const reload = () => setReloadKey((key) => key + 1);
  const goTo = (id) => {
    setSection(id);
    closeNav();
  };
  const goToLoad = () => goTo('load');

  // The word index fills exactly one viewport and scrolls inside itself.
  const fillsViewport = section === 'wordindex';

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !navOpened } }}
    >
      <AppShell.Header className="app-shell-header">
        <Navbar opened={navOpened} onToggle={toggleNav} user={user} onLogout={onLogout} />
      </AppShell.Header>

      <AppShell.Navbar className="app-shell-navbar">
        <Sidebar section={section} onChange={goTo} />
      </AppShell.Navbar>

      <AppShell.Main className={fillsViewport ? 'fill-viewport' : undefined}>
        <div key={section} className={`app-content${fillsViewport ? ' fill-column' : ''}`}>
          <PageHeader section={section} />

          {section === 'search' && (
            <>
              <SummaryCards facets={facets} />
              <SearchFilters filters={filters} facets={facets} onChange={setFilters} />
              <SearchResults
                {...search}
                onFiltersChange={setFilters}
                onAddDocument={goToLoad}
                onDocumentDeleted={reload}
                onRetry={reload}
              />
            </>
          )}

          {section === 'load' && (
            <DocumentLoader
              facets={facets}
              onLoaded={reload}
              onViewSearch={() => {
                setFilters(EMPTY_FILTERS);
                goTo('search');
              }}
            />
          )}

          {section === 'wordindex' && <WordIndex reloadKey={reloadKey} />}

          {section === 'position' && (
            <PositionFinder reloadKey={reloadKey} onAddDocument={goToLoad} />
          )}

          {section === 'phrases' && <PhraseSearch reloadKey={reloadKey} onAddDocument={goToLoad} />}

          {section === 'wordgroups' && <GroupManager />}

          {section === 'subindex' && <SubIndexExport onManageGroups={() => goTo('wordgroups')} />}

          {section === 'statistics' && <Statistics />}

          {section === 'backup' && <XmlBackup onImported={reload} />}
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
