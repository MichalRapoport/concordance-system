import axios from 'axios';
import { useState } from 'react';
import {
  Box, Button, Card, Field, Heading, HStack, Input, Separator,
  SimpleGrid, Text, VStack,
} from '@chakra-ui/react';

const PRIMARY_FIELDS = [
  { key: 'title',            label: 'Title' },
  { key: 'author',           label: 'Artist / Author' },
  { key: 'album',            label: 'Album' },
  { key: 'publication_year', label: 'Year', type: 'number' },
];

const ADVANCED_FIELDS = [
  { key: 'composer',  label: 'Composer' },
  { key: 'performer', label: 'Performer' },
  { key: 'genre',     label: 'Genre' },
  { key: 'source',    label: 'Source' },
];

const ALL_FIELDS = [...PRIMARY_FIELDS, ...ADVANCED_FIELDS];
const emptyMetadata = Object.fromEntries(ALL_FIELDS.map((f) => [f.key, '']));

export default function DocumentLoader({ onLoaded }) {
  const [fileName, setFileName]         = useState('');
  const [fileContent, setFileContent]   = useState('');
  const [metadataForm, setMetadataForm] = useState(emptyMetadata);
  const [status, setStatus]             = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload  = () => setFileContent(String(reader.result ?? ''));
    reader.onerror = () => setStatus({ type: 'error', message: 'Could not read the file.' });
    reader.readAsText(file);
  }

  function updateField(key, value) {
    setMetadataForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);
    if (!fileName || !fileContent.trim()) {
      setStatus({ type: 'error', message: 'Choose a non-empty .txt file first.' });

      return;
    }
    const metadata = {};
    for (const { key, type } of ALL_FIELDS) {
      const value = metadataForm[key]?.trim();
      if (!value) continue;
      metadata[key] = type === 'number' ? Number(value) : value;
    }
    setIsSubmitting(true);
    try {
      const { data } = await axios.post('/api/documents', { fileName, content: fileContent, metadata });
      setStatus({ type: 'success', message: `"${metadataForm.title || fileName}" added to corpus.`, summary: data.document });
      onLoaded?.(data.document);
    } catch (err) {
      setStatus({ type: 'error', message: err.response?.data?.error || err.message || 'Upload failed.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  const isSuccess = status?.type === 'success';

  return (
    <Card.Root>
      <Card.Header pb={3}>
        <VStack align="flex-start" gap={0.5}>
          <Heading size="sm" color="gray.800">Upload a Lyric Document</Heading>
          <Text fontSize="xs" color="gray.400">
            Select a plain .txt file and fill in the song metadata
          </Text>
        </VStack>
      </Card.Header>

      <Card.Body pt={0}>
        <form onSubmit={handleSubmit}>
          <VStack gap={5} align="stretch">
            <Box
              as="label"
              htmlFor="file-upload"
              display="block"
              border="2px dashed"
              borderColor={fileName ? 'blue.300' : 'gray.200'}
              borderRadius="xl"
              p={6}
              textAlign="center"
              cursor="pointer"
              bg={fileName ? 'blue.50' : 'gray.50'}
              transition="border-color 0.15s, background-color 0.15s"
              _hover={{ borderColor: 'blue.400', bg: 'blue.50' }}
            >
              <Input
                id="file-upload"
                type="file"
                accept=".txt,text/plain"
                onChange={handleFileChange}
                display="none"
              />
              {fileName ? (
                <VStack gap={1}>
                  <Text fontSize="2xl" lineHeight="1">📄</Text>
                  <Text fontSize="sm" fontWeight="semibold" color="blue.700" mt={1}>
                    {fileName}
                  </Text>
                  <Text fontSize="xs" color="gray.500">
                    {fileContent.length.toLocaleString()} characters · Click to change file
                  </Text>
                </VStack>
              ) : (
                <VStack gap={1}>
                  <Text fontSize="2xl" lineHeight="1">📂</Text>
                  <Text fontSize="sm" fontWeight="medium" color="gray.600" mt={1}>
                    Click to select a .txt file
                  </Text>
                  <Text fontSize="xs" color="gray.400">Plain text only</Text>
                </VStack>
              )}
            </Box>

            <VStack align="stretch" gap={2}>
              <Text
                fontSize="xs"
                fontWeight="semibold"
                color="gray.400"
                textTransform="uppercase"
                letterSpacing="wider"
              >
                Song information
              </Text>
              <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3}>
                {PRIMARY_FIELDS.map(({ key, label, type }) => (
                  <Field.Root key={key}>
                    <Field.Label fontSize="xs" color="gray.600" mb={1}>{label}</Field.Label>
                    <Input
                      type={type || 'text'}
                      size="sm"
                      value={metadataForm[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      placeholder={label}
                    />
                  </Field.Root>
                ))}
              </SimpleGrid>
            </VStack>

            <Box>
              <Button
                variant="ghost"
                size="xs"
                color="gray.400"
                onClick={() => setShowAdvanced((v) => !v)}
                type="button"
                px={0}
                _hover={{ color: 'gray.600' }}
              >
                {showAdvanced ? '▲ Hide additional fields' : '▼ Add composer, performer, genre, source'}
              </Button>
              {showAdvanced && (
                <SimpleGrid columns={{ base: 1, sm: 2 }} gap={3} mt={3}>
                  {ADVANCED_FIELDS.map(({ key, label }) => (
                    <Field.Root key={key}>
                      <Field.Label fontSize="xs" color="gray.600" mb={1}>{label}</Field.Label>
                      <Input
                        size="sm"
                        value={metadataForm[key]}
                        onChange={(e) => updateField(key, e.target.value)}
                        placeholder={label}
                      />
                    </Field.Root>
                  ))}
                </SimpleGrid>
              )}
            </Box>

            <Separator />

            <HStack justify="space-between" align="center">
              <Button
                type="submit"
                loading={isSubmitting}
                loadingText="Processing…"
                colorPalette="blue"
                size="md"
                disabled={!fileName}
                minW="160px"
              >
                Add to Corpus
              </Button>
              {fileName && !isSubmitting && (
                <Text
                  fontSize="xs"
                  color="gray.400"
                  maxW="300px"
                  overflow="hidden"
                  textOverflow="ellipsis"
                  whiteSpace="nowrap"
                >
                  {fileName}
                </Text>
              )}
            </HStack>
          </VStack>
        </form>

        {status && (
          <Box
            mt={5}
            p={4}
            borderRadius="xl"
            bg={isSuccess ? 'green.50' : 'red.50'}
            borderWidth="1px"
            borderColor={isSuccess ? 'green.200' : 'red.200'}
          >
            <Text
              fontSize="sm"
              fontWeight="semibold"
              color={isSuccess ? 'green.700' : 'red.700'}
              mb={status.summary ? 3 : 0}
            >
              {isSuccess ? '✓' : '✗'} {status.message}
            </Text>

            {status.summary && (
              <SimpleGrid columns={{ base: 2, sm: 5 }} gap={2}>
                {[
                  ['Lines', status.summary.lines],
                  ['Tokens', status.summary.tokens],
                  ['Distinct words', status.summary.distinct_words],
                  ['Pages', status.summary.pages],
                  ['Paragraphs', status.summary.paragraphs],
                ].map(([label, value]) => (
                  <Box
                    key={label}
                    bg="white"
                    borderRadius="lg"
                    p={2.5}
                    textAlign="center"
                    borderWidth="1px"
                    borderColor="green.100"
                  >
                    <Text fontSize="xl" fontWeight="bold" color="green.700" lineHeight="1">
                      {value ?? '—'}
                    </Text>
                    <Text fontSize="xs" color="gray.500" mt={1} lineHeight="1.2">
                      {label}
                    </Text>
                  </Box>
                ))}
              </SimpleGrid>
            )}
          </Box>
        )}
      </Card.Body>
    </Card.Root>
  );
}
