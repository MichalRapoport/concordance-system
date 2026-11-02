import { Alert, Badge, Group, Loader, Table, Text, Title } from '@mantine/core';

const EMPTY_CELL = '—';

export default function SearchResults({ documents, isLoading, error, searchedWord }) {
  const showMatches = Boolean(searchedWord.trim());

  return (
    <section>
      <Group justify="space-between" mb="sm">
        <Title order={2} size="h3">
          Documents
        </Title>
        <Group gap="xs">
          {isLoading && <Loader size="xs" />}
          <Text c="dimmed" size="sm">
            {documents.length} {documents.length === 1 ? 'result' : 'results'}
          </Text>
        </Group>
      </Group>

      {error && (
        <Alert color="red" title="Search failed" mb="sm">
          {error}
        </Alert>
      )}

      {!error && !isLoading && documents.length === 0 ? (
        <Text c="dimmed">No documents match these filters.</Text>
      ) : (
        <Table.ScrollContainer minWidth={600}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Title</Table.Th>
                <Table.Th>Artist / Author</Table.Th>
                <Table.Th>Album</Table.Th>
                <Table.Th>Year</Table.Th>
                <Table.Th>Genre</Table.Th>
                {showMatches && <Table.Th ta="right">Matches</Table.Th>}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {documents.map((doc) => (
                <Table.Tr key={doc.id}>
                  <Table.Td>
                    <Text fw={500}>{doc.title || doc.file_name}</Text>
                    {doc.title && (
                      <Text size="xs" c="dimmed">
                        {doc.file_name}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>{doc.author || EMPTY_CELL}</Table.Td>
                  <Table.Td>{doc.album || EMPTY_CELL}</Table.Td>
                  <Table.Td>{doc.publication_year ?? EMPTY_CELL}</Table.Td>
                  <Table.Td>
                    {doc.genre ? <Badge variant="light">{doc.genre}</Badge> : EMPTY_CELL}
                  </Table.Td>
                  {showMatches && <Table.Td ta="right">{doc.match_count ?? EMPTY_CELL}</Table.Td>}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      )}
    </section>
  );
}
