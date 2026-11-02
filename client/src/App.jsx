import { useState } from 'react';
import {
  Box, Container, Heading, HStack, Badge, VStack, Text,
} from '@chakra-ui/react';
import DocumentLoader from './components/DocumentLoader';
import WordIndex from './components/WordIndex';

export default function App() {
  const [loadedDocuments, setLoadedDocuments] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  function handleDocumentLoaded(doc) {
    setLoadedDocuments((prev) => [...prev, doc]);
    setRefreshKey((k) => k + 1);
  }

  return (
    <Box minH="100vh" bg="gray.50">
      {/* Header */}
      <Box bg="white" borderBottomWidth="1px" borderColor="gray.200" px={{ base: 4, md: 6 }} py={4}>
        <Container maxW="1040px" px={0}>
          <HStack justify="space-between" align="center" flexWrap="wrap" gap={3}>
            <VStack align="flex-start" gap={0}>
              <Heading size="md" color="gray.900" fontWeight="bold" letterSpacing="tight">
                Concordance System
              </Heading>
              <Text fontSize="xs" color="gray.400" mt={0.5}>
                Song Lyrics · Text Retrieval &amp; Positional Index
              </Text>
            </VStack>

            <HStack gap={2} flexWrap="wrap">
              {loadedDocuments.length > 0 && (
                <Badge
                  colorPalette="blue"
                  variant="subtle"
                  px={2.5}
                  py={1}
                  borderRadius="full"
                  fontSize="xs"
                >
                  {loadedDocuments.length} document{loadedDocuments.length !== 1 ? 's' : ''} in corpus
                </Badge>
              )}
            </HStack>
          </HStack>
        </Container>
      </Box>

      {/* Main content */}
      <Container maxW="1040px" py={{ base: 5, md: 8 }} px={{ base: 4, md: 6 }}>
        <VStack gap={5} align="stretch">
          <DocumentLoader onLoaded={handleDocumentLoaded} />
          <WordIndex documents={loadedDocuments} refreshKey={refreshKey} />
        </VStack>
      </Container>
    </Box>
  );
}
