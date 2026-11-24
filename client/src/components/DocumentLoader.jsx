import { useRef, useState } from 'react';
import { getErrorMessage } from '../services/api';
import { createDocument } from '../api/documents';
import ErrorBanner from './WordIndex/ErrorBanner';
import {
  ActionIcon,
  Autocomplete,
  Button,
  FileButton,
  Group,
  NumberInput,
  SimpleGrid,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { FileText, Search, UploadCloud, X } from 'lucide-react';

const MIN_YEAR = 0;
const MAX_YEAR = new Date().getFullYear();

// `facet` fields suggest values already in the library, so the same artist
// or album is spelled the same way across uploads.
const METADATA_FIELDS = [
  { key: 'title', label: 'Title' },
  { key: 'author', label: 'Artist / Author', facet: 'author' },
  { key: 'composer', label: 'Composer', facet: 'composer' },
  { key: 'performer', label: 'Performer', facet: 'performer' },
  { key: 'album', label: 'Album', facet: 'album' },
  { key: 'genre', label: 'Genre', facet: 'genres' },
];

const EMPTY_METADATA = {
  ...Object.fromEntries(METADATA_FIELDS.map(({ key }) => [key, ''])),
  publication_year: '',
  source: '',
};

// The tokenizer starts a paragraph at every stanza, so they count the same.
const SUMMARY_STATS = [
  { key: 'lines', label: 'Lines' },
  { key: 'tokens', label: 'Tokens' },
  { key: 'distinct_words', label: 'Distinct words' },
  { key: 'pages', label: 'Pages' },
  { key: 'paragraphs', label: 'Stanzas' },
];

const titleFromFileName = (name) =>
  name
    .replace(/\.txt$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
const countLines = (text) => (text === '' ? 0 : text.split(/\r\n|\r|\n/).length);

function FileDropArea({ file, onFile, onClear }) {
  const [isDragging, setIsDragging] = useState(false);

  if (file) {
    return (
      <Group
        justify="space-between"
        wrap="nowrap"
        p="md"
        style={{ border: '1px solid var(--rule)', borderRadius: 12, background: 'var(--paper)' }}
      >
        <Group gap="md" wrap="nowrap" miw={0}>
          <FileText size={28} strokeWidth={1.5} color="var(--accent)" />
          <div style={{ minWidth: 0 }}>
            <div className="display" style={{ fontSize: '1.2rem', overflowWrap: 'anywhere' }}>
              {file.name}
            </div>
            <div className="eyebrow">
              {countLines(file.content).toLocaleString()} lines ·{' '}
              {file.content.length.toLocaleString()} characters
            </div>
          </div>
        </Group>
        <Tooltip label="Remove file">
          <ActionIcon variant="subtle" color="dark" onClick={onClear} aria-label="Remove file">
            <X size={18} />
          </ActionIcon>
        </Tooltip>
      </Group>
    );
  }

  return (
    <FileButton onChange={(selected) => selected && onFile(selected)} accept=".txt,text/plain">
      {({ onClick }) => (
        <button
          type="button"
          className="dropzone"
          data-dragging={isDragging || undefined}
          onClick={onClick}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsDragging(false);
            const dropped = event.dataTransfer.files?.[0];
            if (dropped) onFile(dropped);
          }}
        >
          <UploadCloud size={32} strokeWidth={1.5} color="var(--accent)" />
          <div className="dropzone-title">Drop a .txt file, or click to browse</div>
          <div style={{ color: 'var(--ink-soft)', fontSize: 14 }}>
            One lyric line per line. A blank line starts a new stanza.
          </div>
        </button>
      )}
    </FileButton>
  );
}

function UploadSuccess({ fileName, summary, onAddAnother, onViewSearch }) {
  return (
    <div className="sheet reveal" style={{ '--i': 2, padding: '40px 32px', maxWidth: 820 }}>
      <div className="eyebrow" style={{ color: 'var(--accent)' }}>
        Entered into the index
      </div>
      <h2 className="display" style={{ fontSize: '2.25rem', margin: '8px 0 4px', lineHeight: 1.1 }}>
        {fileName}
      </h2>
      <p style={{ color: 'var(--ink-soft)', margin: '0 0 6px' }}>Every word is now searchable.</p>
      {summary.file_path && (
        <p className="entry-file" style={{ margin: '0 0 28px' }}>
          Saved at: {summary.file_path}
        </p>
      )}

      <SimpleGrid cols={{ base: 2, sm: 5 }} spacing="md" mb={32}>
        {SUMMARY_STATS.map(({ key, label }, index) => (
          <div key={key} className="stat reveal" style={{ '--i': index + 3 }}>
            <div className="stat-value">{(summary[key] ?? 0).toLocaleString()}</div>
            <div className="eyebrow">{label}</div>
          </div>
        ))}
      </SimpleGrid>

      <Group>
        <Button leftSection={<Search size={16} />} onClick={onViewSearch}>
          Browse the index
        </Button>
        <Button variant="default" onClick={onAddAnother}>
          Add another text
        </Button>
      </Group>
    </div>
  );
}

export default function DocumentLoader({ facets, onLoaded, onViewSearch }) {
  const [file, setFile] = useState(null);
  const [metadata, setMetadata] = useState(EMPTY_METADATA);
  const [error, setError] = useState(null);
  const [uploaded, setUploaded] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Ignores a slow read of a file that has since been replaced.
  const latestFile = useRef(null);

  function readFile(selected) {
    latestFile.current = selected;
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (latestFile.current !== selected) return;
      setFile({ name: selected.name, content: String(reader.result ?? '') });
      setMetadata((current) =>
        current.title ? current : { ...current, title: titleFromFileName(selected.name) }
      );
    };
    reader.onerror = () => setError('Could not read the file.');
    reader.readAsText(selected);
  }

  function clearFile() {
    latestFile.current = null;
    setFile(null);
  }

  function updateField(key, value) {
    setMetadata((current) => ({ ...current, [key]: value }));
  }

  function resetForm() {
    clearFile();
    setMetadata(EMPTY_METADATA);
    setError(null);
    setUploaded(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError(null);

    if (!file || !file.content.trim()) {
      setError('Choose a non-empty .txt file first.');
      return;
    }

    const payload = {};
    for (const [key, value] of Object.entries(metadata)) {
      if (typeof value === 'number') payload[key] = value;
      else if (value.trim()) payload[key] = value.trim();
    }

    setIsSubmitting(true);
    try {
      const summary = await createDocument({
        fileName: file.name,
        content: file.content,
        metadata: payload,
      });
      setUploaded({ fileName: file.name, summary });
      onLoaded?.(summary);
    } catch (requestError) {
      setError(
        requestError.response?.status === 409
          ? 'A text from this file is already in the index. Rename the file, or delete the old text first.'
          : getErrorMessage(requestError, "The text wasn't added. Try again.")
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (uploaded) {
    return <UploadSuccess {...uploaded} onAddAnother={resetForm} onViewSearch={onViewSearch} />;
  }

  return (
    <form className="sheet reveal" style={{ '--i': 2, padding: 28 }} onSubmit={handleSubmit}>
      {/* Side by side on wide screens, so the whole form fits without scrolling. */}
      <div className="loader-grid">
        <div className="loader-column">
          <div className="eyebrow">
            <span style={{ color: 'var(--accent)' }}>01</span> · The text
          </div>
          <FileDropArea file={file} onFile={readFile} onClear={clearFile} />
        </div>

        <div className="loader-column">
          <div className="eyebrow">
            <span style={{ color: 'var(--accent)' }}>02</span> · Details — optional, but they
            make it findable
          </div>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md" verticalSpacing="sm">
            {METADATA_FIELDS.map(({ key, label, facet }) =>
              facet ? (
                <Autocomplete
                  key={key}
                  label={label}
                  data={facets[facet]}
                  value={metadata[key]}
                  onChange={(value) => updateField(key, value)}
                  limit={8}
                />
              ) : (
                <TextInput
                  key={key}
                  label={label}
                  value={metadata[key]}
                  onChange={(event) => updateField(key, event.currentTarget.value)}
                />
              )
            )}
            <NumberInput
              label="Year"
              placeholder={`${MIN_YEAR}–${MAX_YEAR}`}
              min={MIN_YEAR}
              max={MAX_YEAR}
              allowDecimal={false}
              allowNegative={false}
              value={metadata.publication_year}
              onChange={(value) => updateField('publication_year', value)}
            />
            <TextInput
              label="Source"
              placeholder="e.g. URL or book"
              value={metadata.source}
              onChange={(event) => updateField('source', event.currentTarget.value)}
            />
          </SimpleGrid>
        </div>
      </div>

      {error && <ErrorBanner compact title="The text wasn't added" error={error} />}

      <Group justify="flex-end" mt="lg" pt="md" style={{ borderTop: '1px dashed var(--rule)' }}>
        <Button variant="subtle" color="dark" onClick={resetForm} disabled={isSubmitting}>
          Reset
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={!file}>
          Enter into the index
        </Button>
      </Group>
    </form>
  );
}
