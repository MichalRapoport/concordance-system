import {
  ActionIcon,
  Badge,
  Button,
  Group,
  MultiSelect,
  NumberInput,
  Popover,
  Select,
  Stack,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import {
  EMPTY_FILTERS,
  TEXT_FILTER_FIELDS,
  countActiveFilters,
  getActiveFilterGroups,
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

// Every active filter as a removable chip, so filters tucked under "More"
// are never forgotten.
function ActiveFilterChips({ filters, onChange }) {
  const groups = getActiveFilterGroups(filters);
  if (groups.length === 0) return null;
  return (
    <div className="filter-chips">
      <span className="eyebrow">Filtering by</span>
      {groups.map((group) => (
        <span key={group.id} className="chip">
          {group.label}
          <button
            type="button"
            aria-label={`Remove ${group.label}`}
            onClick={() => onChange(group.remove(filters))}
          >
            <X size={12} />
          </button>
        </span>
      ))}
    </div>
  );
}

// One-line filter strip: the most used filters inline, the rest in a popover.
export default function SearchFilters({ filters, facets, onChange }) {
  function updateFilter(key, value) {
    onChange({ ...filters, [key]: value });
  }

  const yearMin = facets.years.min ?? undefined;
  const yearMax = facets.years.max ?? undefined;
  const moreCount = countActiveFilters(filters, MORE_FILTER_KEYS);

  return (
    <section className="sheet reveal" style={{ '--i': 2 }} aria-label="Search filters">
      <div className="filter-strip">
        {PRIMARY_FIELDS.map((field) => (
          <div
            key={field.key}
            className="filter-cell"
            data-active={filters[field.key] || undefined}
          >
            <FacetSelect
              field={field}
              options={facets[field.key]}
              value={filters[field.key]}
              onChange={(value) => updateFilter(field.key, value)}
              variant="unstyled"
            />
          </div>
        ))}

        <div className="filter-cell" data-active={filters.word.trim() || undefined}>
          <TextInput
            label="Contains word"
            placeholder="e.g. love"
            variant="unstyled"
            leftSection={<Search size={16} />}
            leftSectionWidth={24}
            styles={{ input: { paddingLeft: 24 } }}
            value={filters.word}
            onChange={(event) => updateFilter('word', event.currentTarget.value)}
          />
        </div>

        <div className="filter-actions">
          <Popover width={320} position="bottom-end" offset={12}>
            <Popover.Target>
              <Button
                variant="subtle"
                color="dark"
                leftSection={<SlidersHorizontal size={16} />}
                rightSection={
                  moreCount > 0 && (
                    <Badge size="sm" circle>
                      {moreCount}
                    </Badge>
                  )
                }
              >
                More
              </Button>
            </Popover.Target>
            <Popover.Dropdown p="md">
              <Stack gap="sm">
                <span className="eyebrow">More filters</span>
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

          <Tooltip label="Clear all filters">
            <ActionIcon
              variant="subtle"
              color="dark"
              size="lg"
              aria-label="Clear all filters"
              onClick={() => onChange(EMPTY_FILTERS)}
              disabled={!hasActiveFilters(filters)}
            >
              <X size={18} />
            </ActionIcon>
          </Tooltip>
        </div>
      </div>
      <ActiveFilterChips filters={filters} onChange={onChange} />
    </section>
  );
}
