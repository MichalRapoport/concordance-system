import { useState } from 'react';
import axios from 'axios';
import { documentLoaderStyles as sx } from './DocumentLoader.styles';

const METADATA_FIELDS = [
  { key: 'title', label: 'Title' },
  { key: 'author', label: 'Artist / Author' },
  { key: 'composer', label: 'Composer' },
  { key: 'performer', label: 'Performer' },
  { key: 'album', label: 'Album' },
  { key: 'publication_year', label: 'Year', type: 'number' },
  { key: 'genre', label: 'Genre' },
  { key: 'source', label: 'Source' },
];

const emptyMetadata = Object.fromEntries(METADATA_FIELDS.map((field) => [field.key, '']));

export default function DocumentLoader({ onLoaded }) {
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [metadataForm, setMetadataForm] = useState(emptyMetadata);
  const [status, setStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleFileChange(event) {
    const selectedFile = event.target.files?.[0];
    setFileName('');
    setFileContent('');
    if (!selectedFile) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (event.target.files?.[0] !== selectedFile) return;
      setFileName(selectedFile.name);
      setFileContent(String(reader.result ?? ''));
    };
    reader.onerror = () => setStatus({ type: 'error', message: 'Could not read the file.' });
    reader.readAsText(selectedFile);
  }

  function updateMetadataField(fieldKey, value) {
    setMetadataForm((current) => ({ ...current, [fieldKey]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus(null);

    if (!fileName || !fileContent.trim()) {
      setStatus({ type: 'error', message: 'Choose a non-empty .txt file first.' });
      return;
    }

    const metadata = {};
    for (const { key, type } of METADATA_FIELDS) {
      const value = metadataForm[key]?.trim();
      if (!value) continue;
      metadata[key] = type === 'number' ? Number(value) : value;
    }

    setIsSubmitting(true);
    try {
      const response = await axios.post('/api/documents', {
        fileName,
        content: fileContent,
        metadata,
      });
      setStatus({
        type: 'success',
        message: `Loaded "${fileName}".`,
        summary: response.data.document,
      });
      onLoaded?.(response.data.document);
    } catch (error) {
      const message = error.response?.data?.error || error.message || 'Upload failed.';
      setStatus({ type: 'error', message });
    } finally {
      setIsSubmitting(false);
    }
  }

  const isSuccess = status?.type === 'success';

  return (
    <section style={sx.card}>
      <h2 style={sx.cardHeading}>Load a document</h2>
      <form onSubmit={handleSubmit}>
        <div style={sx.fileRow}>
          <label style={sx.fieldLabel}>.txt file</label>
          <input type="file" accept=".txt,text/plain" onChange={handleFileChange} />
        </div>
        {fileName && (
          <p style={sx.fileHint}>
            {fileName} — {fileContent.length.toLocaleString()} characters
          </p>
        )}

        <div style={sx.metadataGrid}>
          {METADATA_FIELDS.map(({ key, label, type }) => (
            <div key={key} style={sx.field}>
              <label style={sx.fieldLabel}>{label}</label>
              <input
                type={type || 'text'}
                value={metadataForm[key]}
                onChange={(event) => updateMetadataField(key, event.target.value)}
                style={sx.fieldInput}
              />
            </div>
          ))}
        </div>

        <button type="submit" disabled={isSubmitting} style={sx.submitButton}>
          {isSubmitting ? 'Loading…' : 'Load document'}
        </button>
      </form>

      {status && (
        <div style={{ ...sx.statusBox, ...(isSuccess ? sx.statusSuccess : sx.statusError) }}>
          <strong>{isSuccess ? 'Success' : 'Error'}:</strong> {status.message}
          {status.summary && (
            <ul style={sx.summaryList}>
              <li>Lines: {status.summary.lines}</li>
              <li>Tokens: {status.summary.tokens}</li>
              <li>Distinct words: {status.summary.distinct_words}</li>
              <li>Pages: {status.summary.pages}</li>
              <li>Paragraphs: {status.summary.paragraphs}</li>
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
