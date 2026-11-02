import { Badge, Button, Group, Loader, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { ArrowRight, SearchX } from 'lucide-react';
import { useFilterSuggestions } from '../hooks/useFilterSuggestions';
import { EMPTY_FILTERS } from '../search/searchFilters';

const pluralizeSongs = (count) => `${count} ${count === 1 ? 'song' : 'songs'}`;

function describeOutlook(isLoading, hasSuggestions) {
  if (isLoading) return 'Looking for close matches…';
  if (hasSuggestions) return "But you're close — loosen one filter and results come back:";
  return 'Loosening any single filter still finds nothing. Try starting fresh.';
}

// Empty-result state: instead of a dead end, show which single filter to drop
// to get results back, and say plainly when the searched word is not in any song.
export default function NoResults({ filters, onApplyFilters }) {
  const { isLoading, suggestions, isWordUnknown } = useFilterSuggestions(filters);
  const hasSuggestions = suggestions.length > 0;

  return (
    <Paper withBorder radius="md" p="xl">
      <Stack align="center" gap="xs" mb="lg" ta="center">
        <ThemeIcon size={48} radius="xl" variant="light">
          <SearchX size={26} />
        </ThemeIcon>
        <Title order={3}>No songs match all your filters</Title>
        <Text c="dimmed">{describeOutlook(isLoading, hasSuggestions)}</Text>
      </Stack>

      {isLoading && (
        <Group justify="center" mb="lg">
          <Loader size="sm" />
        </Group>
      )}

      {hasSuggestions && (
        <Stack gap="xs" maw={560} mx="auto" mb="lg">
          {suggestions.map((suggestion) => (
            <Paper key={suggestion.id} withBorder radius="md" px="md" py="xs">
              <Group justify="space-between" wrap="nowrap">
                <Group gap="xs" wrap="nowrap" miw={0}>
                  <Text size="sm">Remove</Text>
                  <Badge variant="light" maw={240} style={{ textTransform: 'none' }}>
                    {suggestion.label}
                  </Badge>
                  <ArrowRight size={14} />
                  <Text size="sm" fw={600}>
                    {pluralizeSongs(suggestion.count)}
                  </Text>
                </Group>
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => onApplyFilters(suggestion.filters)}
                >
                  Show
                </Button>
              </Group>
            </Paper>
          ))}
        </Stack>
      )}

      {isWordUnknown && (
        <Text c="dimmed" size="sm" ta="center" mb="lg">
          <Text span fw={600} c="var(--mantine-color-text)">
            “{filters.word.trim()}”
          </Text>{' '}
          doesn&apos;t appear in any song yet, so no other filter will find it.
        </Text>
      )}

      <Group justify="center">
        <Button variant="subtle" onClick={() => onApplyFilters(EMPTY_FILTERS)}>
          Clear all filters
        </Button>
      </Group>
    </Paper>
  );
}
