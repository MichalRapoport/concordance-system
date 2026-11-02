import { useEffect, useState } from 'react';
import { AppShell, Badge, Group, Tabs, Title } from '@mantine/core';
import DocumentLoader from './components/DocumentLoader';
import SearchFilters from './components/SearchFilters';
import SearchResults from './components/SearchResults';
import { useDocumentSearch } from './hooks/useDocumentSearch';
import { useSearchFacets } from './hooks/useSearchFacets';
import { EMPTY_FILTERS } from './search/searchFilters';

export default function App() {
  const [backendStatus, setBackendStatus] = useState('checking...');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  // Bumped after each upload so results and facets include the new document.
  const [reloadKey, setReloadKey] = useState(0);

  const facets = useSearchFacets(reloadKey);
  const { documents, searchedFilters, isLoading, error } = useDocumentSearch(filters, reloadKey);

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => setBackendStatus(data.status))
      .catch(() => setBackendStatus('offline'));
  }, []);

  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Title order={1} size="h4">
            Concordance &amp; Text Retrieval System
          </Title>
          <Badge color={backendStatus === 'ok' ? 'green' : 'red'} variant="light">
            Backend: {backendStatus}
          </Badge>
        </Group>
      </AppShell.Header>

      <AppShell.Main>
        <Tabs defaultValue="search">
          <Tabs.List mb="md">
            <Tabs.Tab value="search">Search</Tabs.Tab>
            <Tabs.Tab value="load">Load document</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel value="search">
            <SearchFilters filters={filters} facets={facets} onChange={setFilters} />
            <SearchResults
              documents={documents}
              searchedFilters={searchedFilters}
              isLoading={isLoading}
              error={error}
              onFiltersChange={setFilters}
            />
          </Tabs.Panel>

          <Tabs.Panel value="load">
            <DocumentLoader onLoaded={() => setReloadKey((key) => key + 1)} />
          </Tabs.Panel>
        </Tabs>
      </AppShell.Main>
    </AppShell>
  );
}
