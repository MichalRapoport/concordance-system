import axios from 'axios';
import { useState, useEffect, useCallback } from 'react';
import {
  Badge, Box, Button, HStack, Input, Spinner,
  Table, Text, VStack,
} from '@chakra-ui/react';
import EmptyState from './EmptyState';

export default function LexiconTable({ docId, refreshKey, onSelectWord }) {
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
  }, [docId, refreshKey]); // re-fetches when a doc is uploaded

  useEffect(() => { fetchWords(); }, [fetchWords]);

  const visible = filter
    ? words.filter((w) => w.word_text.startsWith(filter.toLowerCase()))
    : words;

  if (loading) {
    return (
      <Box textAlign="center" py={14}>
        <Spinner size="lg" color="blue.500" />
        <Text fontSize="sm" color="gray.400" mt={3}>Loading word list…</Text>
      </Box>
    );
  }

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

      {visible.length === 0 && (
        <EmptyState
          icon="🔍"
          title={`No words starting with "${filter}"`}
          description="Try a shorter prefix or clear the filter"
        />
      )}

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
                    <Text fontSize="sm" color="blue.600" fontWeight="medium">{w.word_text}</Text>
                  </Table.Cell>
                  <Table.Cell textAlign="right" fontFamily="mono" fontSize="sm" color="gray.400">
                    {w.char_length}
                  </Table.Cell>
                  <Table.Cell textAlign="right">
                    <Badge colorPalette="gray" variant="subtle" fontSize="xs" fontFamily="mono" px={1.5}>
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
