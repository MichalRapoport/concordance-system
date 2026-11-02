import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Badge, Box, Button, Card, Heading, HStack, Input, NativeSelect, Spinner,
  Table, Text, VStack,
} from '@chakra-ui/react';

function EmptyState({ icon, title, description }) {
  return (
    <Box textAlign="center" py={14} px={4}>
      <Text fontSize="3xl" lineHeight="1" mb={3}>{icon}</Text>
      <Text fontWeight="semibold" color="gray.600" mb={1}>{title}</Text>
      <Text fontSize="sm" color="gray.400">{description}</Text>
    </Box>
  );
}

function LexiconTable({ docId, refreshKey, onSelectWord }) {
  const [words, setWords]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [filter, setFilter]   = useState('');

  const fetchWords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = docId ? { doc_id: docId } : {};
      const { data } = await axios.get('/api/words', { params });
      setWords(data.words ?? []);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, [docId, refreshKey]); // refreshKey triggers re-fetch when a new doc is loaded

  useEffect(() => { fetchWords(); }, [fetchWords]);

  const visible = filter
    ? words.filter((w) => w.word_text.startsWith(filter.toLowerCase()))
    : words;

  // Loading
  if (loading) {
    return (
      <Box textAlign="center" py={14}>
        <Spinner size="lg" color="blue.500" />
        <Text fontSize="sm" color="gray.400" mt={3}>Loading word list…</Text>
      </Box>
    );
  }

  // Error
  if (error) {
    return (
      <Box p={4} bg="red.50" borderRadius="xl" borderWidth="1px" borderColor="red.200">
        <Text color="red.700" fontSize="sm" mb={2}>Failed to load words: {error}</Text>
        <Button size="xs" variant="outline" colorPalette="red" onClick={fetchWords}>
          Retry
        </Button>
      </Box>
    );
  }

  // Empty corpus
  if (words.length === 0) {
    return (
      <EmptyState
        icon="📚"
        title="No words in corpus yet"
        description="Upload a lyric document above to start exploring its vocabulary"
      />
    );
  }

  return (
    <VStack gap={3} align="stretch">
      {/* Filter bar */}
      <HStack gap={2} flexWrap="wrap">
        <Input
          placeholder="Filter by prefix…"
          size="sm"
          maxW="220px"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {filter && (
          <Button
            size="xs"
            variant="ghost"
            color="gray.400"
            onClick={() => setFilter('')}
            _hover={{ color: 'gray.600' }}
          >
            ✕ Clear
          </Button>
        )}
        <Text fontSize="xs" color="gray.400" ml="auto">
          {visible.length.toLocaleString()} {visible.length !== 1 ? 'words' : 'word'}
          {filter ? ` starting with "${filter}"` : ' total'}
        </Text>
      </HStack>

      {/* No filter matches */}
      {visible.length === 0 && (
        <EmptyState
          icon="🔍"
          title={`No words starting with "${filter}"`}
          description="Try a shorter prefix or clear the filter"
        />
      )}

      {/* Word table — whole row is clickable */}
      {visible.length > 0 && (
        <Box overflowX="auto">
          <Table.Root size="sm" variant="outline">
            <Table.Header>
              <Table.Row bg="gray.50">
                <Table.ColumnHeader color="gray.500" fontWeight="semibold">Word</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right" color="gray.500" fontWeight="semibold">Length</Table.ColumnHeader>
                <Table.ColumnHeader textAlign="right" color="gray.500" fontWeight="semibold">Frequency</Table.ColumnHeader>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {visible.map((w) => (
                <Table.Row
                  key={w.word_id}
                  cursor="pointer"
                  _hover={{ bg: 'blue.50' }}
                  onClick={() => onSelectWord(w.word_text)}
                >
                  <Table.Cell>
                    <Text fontSize="sm" color="blue.600" fontWeight="medium">
                      {w.word_text}
                    </Text>
                  </Table.Cell>
                  <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="gray.400">
                    {w.char_length}
                  </Table.Cell>
                  <Table.Cell textAlign="right">
                    <Badge
                      colorPalette="gray"
                      variant="subtle"
                      fontSize="xs"
                      fontFamily="mono"
                      px={1.5}
                    >
                      {w.frequency_count}
                    </Badge>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Root>
        </Box>
      )}

      <Text fontSize="xs" color="gray.300" textAlign="right">
        Click any word to view its positional index
      </Text>
    </VStack>
  );
}

function OccurrenceIndex({ word, docId, onBack }) {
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
      {/* Header */}
      <HStack gap={3} flexWrap="wrap" align="flex-start">
        <Button
          variant="outline"
          size="sm"
          onClick={onBack}
          colorPalette="gray"
          flexShrink={0}
        >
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

      {/* Error */}
      {error && (
        <Box p={3} bg="red.50" borderRadius="xl" borderWidth="1px" borderColor="red.200">
          <Text color="red.700" fontSize="sm">Error: {error}</Text>
        </Box>
      )}

      {/* Loading */}
      {loading && (
        <Box textAlign="center" py={8}>
          <Spinner size="md" color="blue.500" />
          <Text fontSize="sm" color="gray.400" mt={2}>Loading index…</Text>
        </Box>
      )}

      {/* No occurrences */}
      {!loading && !error && occurrences.length === 0 && (
        <EmptyState
          icon="🔍"
          title={`No occurrences of "${word}"`}
          description="This word was not found in the selected scope"
        />
      )}

      {/* Occurrence table */}
      {!loading && !error && occurrences.length > 0 && (
        <>
          <Box overflowX="auto">
            <Table.Root size="sm" variant="outline">
              <Table.Header>
                <Table.Row bg="gray.50">
                  <Table.ColumnHeader color="gray.500" fontWeight="semibold">Document</Table.ColumnHeader>
                  {/* Page+Line group */}
                  <Table.ColumnHeader textAlign="right" color="blue.500" fontWeight="semibold" title="Position type 1">
                    Page
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="blue.500" fontWeight="semibold" title="Position type 1">
                    Line
                  </Table.ColumnHeader>
                  {/* Paragraph+Sentence group */}
                  <Table.ColumnHeader textAlign="right" color="purple.500" fontWeight="semibold" title="Position type 2">
                    Paragraph
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="purple.500" fontWeight="semibold" title="Position type 2">
                    Sentence
                  </Table.ColumnHeader>
                  {/* Stanza group */}
                  <Table.ColumnHeader textAlign="right" color="teal.500" fontWeight="semibold">
                    Stanza
                  </Table.ColumnHeader>
                  <Table.ColumnHeader textAlign="right" color="teal.500" fontWeight="semibold">
                    Line in stanza
                  </Table.ColumnHeader>
                  {/* Token */}
                  <Table.ColumnHeader textAlign="right" color="gray.400" fontWeight="semibold">
                    Token #
                  </Table.ColumnHeader>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {occurrences.map((occ, i) => (
                  <Table.Row key={i} _hover={{ bg: 'gray.50' }}>
                    <Table.Cell fontSize="sm" fontWeight="medium" color="gray.700">
                      {occ.title || occ.file_name}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="blue.600">
                      {occ.page_num}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="blue.600">
                      {occ.line_num}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="purple.600">
                      {occ.paragraph_num}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="purple.600">
                      {occ.sentence_num}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="teal.600">
                      {occ.stanza_num ?? '—'}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="teal.600">
                      {occ.line_in_stanza ?? '—'}
                    </Table.Cell>
                    <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="gray.400">
                      {occ.token_order}
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Root>
          </Box>

          {/* Color-coded legend */}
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

export default function WordIndex({ documents = [], refreshKey }) {
  const [selectedDocId, setSelectedDocId] = useState('');
  const [selectedWord, setSelectedWord]   = useState(null);

  function handleDocChange(e) {
    setSelectedDocId(e.target.value);
    setSelectedWord(null);
  }

  return (
    <Card.Root>
      <Card.Header pb={3}>
        <HStack justify="space-between" flexWrap="wrap" gap={3}>
          <VStack align="flex-start" gap={0.5}>
            <Heading size="sm" color="gray.800">Word List &amp; Index</Heading>
            <Text fontSize="xs" color="gray.400">
              Browse vocabulary · click a word to see its full positional index
            </Text>
          </VStack>

          {documents.length > 0 && !selectedWord && (
            <HStack gap={2} flexShrink={0}>
              <Text fontSize="xs" color="gray.400" whiteSpace="nowrap">Scope:</Text>
              <NativeSelect.Root size="sm" width="200px">
                <NativeSelect.Field value={selectedDocId} onChange={handleDocChange}>
                  <option value="">All documents</option>
                  {documents.map((doc) => (
                    <option key={doc.doc_id} value={doc.doc_id}>
                      {doc.title || doc.file_name}
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </HStack>
          )}
        </HStack>
      </Card.Header>

      <Card.Body pt={0}>
        {selectedWord ? (
          <OccurrenceIndex
            word={selectedWord}
            docId={selectedDocId || undefined}
            onBack={() => setSelectedWord(null)}
          />
        ) : (
          <LexiconTable
            docId={selectedDocId || undefined}
            refreshKey={refreshKey}
            onSelectWord={setSelectedWord}
          />
        )}
      </Card.Body>
    </Card.Root>
  );
}
