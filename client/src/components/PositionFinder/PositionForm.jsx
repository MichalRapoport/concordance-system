import { Button, NumberInput, SegmentedControl, Select } from '@mantine/core';
import { Search } from 'lucide-react';

export const MODE_LABELS = {
  page: ['Page', 'Line'],
  paragraph: ['Paragraph', 'Sentence'],
};

const MODE_OPTIONS = [
  { value: 'page', label: 'Page · Line' },
  { value: 'paragraph', label: 'Paragraph · Sentence' },
];

// Upper bounds for the two coordinate fields, from /api/position/bounds.
function fieldMaxima(bounds, mode, a) {
  if (!bounds) return [undefined, undefined];
  if (mode === 'page') {
    return [bounds.pages.length, bounds.pages.find((entry) => entry.page === a)?.lines];
  }
  return [
    bounds.paragraphs.length,
    bounds.paragraphs.find((entry) => entry.paragraph === a)?.sentences,
  ];
}

function OutOf({ max }) {
  return max ? <span className="pf-of">/ {max}</span> : null;
}

export default function PositionForm({
  documents,
  docId,
  onDocChange,
  mode,
  onModeChange,
  fields,
  onFieldChange,
  bounds,
  wordMax,
  isLoading,
  onSubmit,
  cellRefs,
}) {
  const [aLabel, bLabel] = MODE_LABELS[mode];
  const [aMax, bMax] = fieldMaxima(bounds, mode, fields.a);

  const numberField = (key, label, max, extra = {}) => (
    <div className="filter-cell" ref={(el) => (cellRefs.current[key] = el)}>
      <NumberInput
        label={label}
        variant="unstyled"
        min={1}
        max={max}
        clampBehavior="none"
        allowDecimal={false}
        allowNegative={false}
        hideControls
        value={fields[key]}
        onChange={(value) => onFieldChange(key, value)}
        rightSection={<OutOf max={max} />}
        rightSectionWidth={56}
        {...extra}
      />
    </div>
  );

  return (
    <form
      className="sheet reveal"
      style={{ '--i': 2 }}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="pf-form-top">
        <div ref={(el) => (cellRefs.current.doc = el)} style={{ flex: '1 1 260px', minWidth: 0 }}>
          <Select
            label="Text"
            placeholder={documents.length ? 'Choose a text' : 'No texts loaded yet'}
            data={documents.map((doc) => ({
              value: String(doc.id),
              label: doc.title || doc.file_name,
            }))}
            value={docId}
            onChange={onDocChange}
            searchable
            nothingFoundMessage="No matching text"
            allowDeselect={false}
            classNames={{ label: 'pf-label' }}
          />
        </div>
        <div>
          <div className="pf-label" style={{ marginBottom: 4 }}>
            Count by
          </div>
          <SegmentedControl data={MODE_OPTIONS} value={mode} onChange={onModeChange} />
        </div>
      </div>

      <div className="filter-strip">
        {numberField('a', aLabel, aMax)}
        {numberField('b', bLabel, bMax)}
        {numberField('word', 'Word (optional)', wordMax, { placeholder: 'any' })}
        <div className="filter-actions">
          <Button
            type="submit"
            color="dark"
            radius={0}
            loading={isLoading}
            disabled={!docId}
            leftSection={<Search size={15} />}
          >
            Find
          </Button>
        </div>
      </div>
    </form>
  );
}
