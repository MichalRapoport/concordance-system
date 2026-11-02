import {
  Badge,
  Button,
  Group,
  MultiSelect,
  NumberInput,
  Paper,
  Popover,
  Select,
  Stack,
  TextInput,
} from '@mantine/core';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import {
  EMPTY_FILTERS,
  TEXT_FILTER_FIELDS,
  countActiveFilters,
  hasActiveFilters,
} from '../search/searchFilters';

const PRIMARY_FIELDS = TEXT_FILTER_FIELDS.filter((field) => field.primary);
const MORE_FIELDS = TEXT_FILTER_FIELDS.filter((field) => !field.primary);
const MORE_FILTER_KEYS = [...MORE_FIELDS.map(({ key }) => key), 'genre', 'yearFrom', 'yearTo'];

// Inputs inside the popover keep their dropdowns in place, so picking an
// option does not count as a click outside and close the popover.
const IN_POPOVER = { comboboxProps: { withinPortal: false } };

// Searchable dropdown whose options are the values already in the database.
function FacetSelect({ field, options, value, onChange, ...props }) {
  return (
    <Select
      label={field.label}
      placeholder={`Any ${field.label.toLowerCase()}`}
      data={options}
      value={value || null}
      onChange={(selected) => onChange(selected ?? '')}
      searchable
      clearable
      nothingFoundMessage="No matches"
      {...props}
    />
  );
}

// One-line filter bar: the most used filters inline, the rest in a popover.
export default function SearchFilters({ filters, facets, onChange }) {
  function updateFilter(key, value) {
    onChange({ ...filters, [key]: value });
  }

  const yearMin = facets.years.min ?? undefined;
  const yearMax = facets.years.max ?? undefined;
  const moreCount = countActiveFilters(filters, MORE_FILTER_KEYS);

  return (
    <Paper withBorder radius="md" p="sm" mb="md">
      <Group align="flex-end" gap="sm">
        {PRIMARY_FIELDS.map((field) => (
          <FacetSelect
            key={field.key}
            field={field}
            options={facets[field.key]}
            value={filters[field.key]}
            onChange={(value) => updateFilter(field.key, value)}
            flex="1 1 180px"
          />
        ))}

        <TextInput
          label="Contains word"
          placeholder="e.g. love"
          leftSection={<Search size={16} />}
          value={filters.word}
          onChange={(event) => updateFilter('word', event.currentTarget.value)}
          flex="1 1 180px"
        />

        <Popover width={320} position="bottom-end" shadow="md" withArrow>
          <Popover.Target>
            <Button
              variant="default"
              leftSection={<SlidersHorizontal size={16} />}
              rightSection={
                moreCount > 0 && (
                  <Badge size="sm" circle>
                    {moreCount}
                  </Badge>
                )
              }
            >
              More filters
            </Button>
          </Popover.Target>
          <Popover.Dropdown>
            <Stack gap="sm">
              {MORE_FIELDS.map((field) => (
                <FacetSelect
                  key={field.key}
                  field={field}
                  options={facets[field.key]}
                  value={filters[field.key]}
                  onChange={(value) => updateFilter(field.key, value)}
                  {...IN_POPOVER}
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
                {...IN_POPOVER}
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
            </Stack>
          </Popover.Dropdown>
        </Popover>

        <Button
          variant="subtle"
          leftSection={<X size={16} />}
          onClick={() => onChange(EMPTY_FILTERS)}
          disabled={!hasActiveFilters(filters)}
        >
          Clear
        </Button>
      </Group>
    </Paper>
  );
}
