import { useState } from 'react';
import {
  Card, Heading, HStack, NativeSelect, Text, VStack,
} from '@chakra-ui/react';
import LexiconTable from './LexiconTable';
import OccurrenceIndex from './OccurrenceIndex';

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
