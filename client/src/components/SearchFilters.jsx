import { Button, Divider, Group, MultiSelect, NumberInput, Stack, TextInput } from '@mantine/core';
import { Search } from 'lucide-react';
import { EMPTY_FILTERS, TEXT_FILTER_FIELDS, hasActiveFilters } from '../search/searchFilters';

export default function SearchFilters({ filters, facets, onChange }) {
  function updateFilter(key, value) {
    onChange({ ...filters, [key]: value });
  }

  const yearMin = facets.years.min ?? undefined;
  const yearMax = facets.years.max ?? undefined;

  return (
    <Stack gap="sm">
      <TextInput
        label="Contains word"
        placeholder="e.g. love"
        leftSection={<Search size={16} />}
        value={filters.word}
        onChange={(event) => updateFilter('word', event.currentTarget.value)}
      />

      <Divider label="Metadata" labelPosition="left" />

      {TEXT_FILTER_FIELDS.map(({ key, label }) => (
        <TextInput
          key={key}
          label={label}
          value={filters[key]}
          onChange={(event) => updateFilter(key, event.currentTarget.value)}
        />
      ))}

      <MultiSelect
        label="Genre"
        placeholder={filters.genre.length === 0 ? 'Any genre' : undefined}
        data={facets.genres}
        value={filters.genre}
        onChange={(value) => updateFilter('genre', value)}
        searchable
        clearable
        nothingFoundMessage="No such genre"
      />

      <Group grow gap="xs">
        <NumberInput
          label="From year"
          placeholder={yearMin?.toString()}
          min={yearMin}
          max={yearMax}
          allowDecimal={false}
          value={filters.yearFrom}
          onChange={(value) => updateFilter('yearFrom', value)}
        />
        <NumberInput
          label="To year"
          placeholder={yearMax?.toString()}
          min={yearMin}
          max={yearMax}
          allowDecimal={false}
          value={filters.yearTo}
          onChange={(value) => updateFilter('yearTo', value)}
        />
      </Group>

      <Button
        variant="light"
        onClick={() => onChange(EMPTY_FILTERS)}
        disabled={!hasActiveFilters(filters)}
      >
        Clear filters
      </Button>
    </Stack>
  );
}
