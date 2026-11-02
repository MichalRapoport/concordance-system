import axios from 'axios';
import { useState, useEffect } from 'react';
import {
  Badge, Box, Button, Heading, HStack, Spinner,
  Table, Text, VStack,
} from '@chakra-ui/react';
import EmptyState from './EmptyState';

export default function OccurrenceIndex({ word, docId, onBack }) {
  const [occurrences, setOccurrences] = useState([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params = docId ? { doc_id: docId } : {};
    axios
      .get(`/api/words/${encodeURIComponent(word)}/index`, { params })
      .then(({ data }) => setOccurrences(data.occurrences ?? []))
      .catch((err) => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false));
  }, [word, docId]);

  return (
    <VStack gap={4} align="stretch">
      <HStack gap={3} flexWrap="wrap" align="flex-start">
        <Button variant="outline" size="sm" onClick={onBack} colorPalette="gray" flexShrink={0}>
          ← Word list
        </Button>
        <VStack align="flex-start" gap={0.5} flex={1} minW="0">
          <HStack gap={2} flexWrap="wrap">
            <Heading size="sm" color="gray.700">Positional index for</Heading>
            <Badge colorPalette="blue" fontFamily="mono" fontSize="sm" px={2} py={0.5}>
              {word}
            </Badge>
          </HStack>
          {!loading && (
            <Text fontSize="xs" color="gray.400">
              {occurrences.length} occurrence{occurrences.length !== 1 ? 's' : ''} found
              {docId ? ' in selected document' : ' across all documents'}
            </Text>
          )}
        </VStack>
        {loading && <Spinner size="sm" color="blue.500" />}
      </HStack>

      {error && (
        <Box p={3} bg="red.50" borderRadius="xl" borderWidth="1px" borderColor="red.200">
          <Text color="red.700" fontSize="sm">Error: {error}</Text>
        </Box>
      )}

      {loading && (
        <Box textAlign="center" py={8}>
          <Spinner size="md" color="blue.500" />
          <Text fontSize="sm" color="gray.400" mt={2}>Loading index…</Text>
        </Box>
      )}

      {!loading && !error && occurrences.length === 0 && (
        <EmptyState
          icon="🔍"
          title={`No occurrences of "${word}"`}
          description="This word was not found in the selected scope"
        />
      )}

      {!loading && !error && occurrences.length > 0 && (
        <>
          <Box overflowX="auto">
            <Table.Root size="sm" variant="outline">
              <Table.Header>
                <Table.Row bg="gray.50">
                  <Table.ColumnHeader color="gray.500" fontWeight="semibold">Document</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="blue.500" fontWeight="semibold">Page</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="blue.500" fontWeight="semibold">Line</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="purple.500" fontWeight="semibold">Paragraph</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="purple.500" fontWeight="semibold">Sentence</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="teal.500" fontWeight="semibold">Stanza</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="teal.500" fontWeight="semibold">Line in stanza</Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="gray.400" fontWeight="semibold">Token #</Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {occurrences.map((occ) => (
                  <Table.Row key={`${occ.doc_id}-${occ.token_order}`} _hover={{ bg: 'gray.50' }}>
                    <Table.Cell fontSize="sm" fontWeight="medium" color="gray.700">
                      {occ.title || occ.file_name}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="blue.600">{occ.page_num}</Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="blue.600">{occ.line_num}</Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="purple.600">{occ.paragraph_num}</Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="purple.600">{occ.sentence_num}</Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="teal.600">{occ.stanza_num ?? '—'}</Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="teal.600">{occ.line_in_stanza ?? '—'}</Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="gray.400">{occ.token_order}</Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          <HStack gap={4} flexWrap="wrap" pt={1}>
            <Text fontSize="xs" color="gray.400">Column groups:</Text>
            <HStack gap={1.5}>
              <Box w={2.5} h={2.5} borderRadius="full" bg="blue.400" flexShrink={0} />
              <Text fontSize="xs" color="gray.500">Page / Line</Text>
            </HStack>
            <HStack gap={1.5}>
              <Box w={2.5} h={2.5} borderRadius="full" bg="purple.400" flexShrink={0} />
              <Text fontSize="xs" color="gray.500">Paragraph / Sentence</Text>
            </HStack>
            <HStack gap={1.5}>
              <Box w={2.5} h={2.5} borderRadius="full" bg="teal.400" flexShrink={0} />
              <Text fontSize="xs" color="gray.500">Stanza (lyric-specific)</Text>
            </HStack>
          </HStack>
        </>
      )}
    </VStack>
  );
}
