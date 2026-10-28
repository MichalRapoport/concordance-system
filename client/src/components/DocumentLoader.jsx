import { useState } from 'react';
import axios from 'axios';

const METADATA = [
  { key: 'title', label: 'Title' },
  { key: 'author', label: 'Artist / Author' },
  { key: 'composer', label: 'Composer' },
  { key: 'performer', label: 'Performer' },
  { key: 'album', label: 'Album' },
  { key: 'publication_year', label: 'Year', type: 'number' },
  { key: 'genre', label: 'Genre' },
  { key: 'source', label: 'Source' },
];

const emptyMeta = Object.fromEntries(METADATA.map((f) => [f.key, '']));

export default function DocumentLoader({ onLoaded }) {
  const [fileName, setFileName] = useState('');
  const [content, setContent] = useState('');
  const [meta, setMeta] = useState(emptyMeta);
  const [status, setStatus] = useState(null); // {type:'ok'|'err', message, summary?}
  const [busy, setBusy] = useState(false);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => setContent(String(reader.result ?? ''));
    reader.onerror = () => setStatus({ type: 'err', message: 'Could not read the file.' });
    reader.readAsText(file);
  }

  function setField(key, value) {
    setMeta((m) => ({ ...m, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus(null);

    if (!fileName || !content.trim()) {
      setStatus({ type: 'err', message: 'Choose a non-empty .txt file first.' });
      return;
    }

    // Build metadata, dropping empty fields and coercing the year to a number.
    const metadata = {};
    for (const { key, type } of METADATA) {
      const v = meta[key]?.trim();
      if (!v) continue;
      metadata[key] = type === 'number' ? Number(v) : v;
    }

    setBusy(true);
    try {
      const { data } = await axios.post('/api/documents', { fileName, content, metadata });
      setStatus({ type: 'ok', message: `Loaded "${fileName}".`, summary: data.document });
      onLoaded?.(data.document);
    } catch (err) {
      const message = err.response?.data?.error || err.message || 'Upload failed.';
      setStatus({ type: 'err', message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={styles.card}>
      <h2 style={{ marginTop: 0 }}>Load a document</h2>
      <form onSubmit={handleSubmit}>
        <div style={styles.row}>
          <label style={styles.label}>.txt file</label>
          <input type="file" accept=".txt,text/plain" onChange={handleFile} />
        </div>
        {fileName && (
          <p style={styles.hint}>
            {fileName} — {content.length.toLocaleString()} characters
          </p>
        )}

        <div style={styles.grid}>
          {METADATA.map(({ key, label, type }) => (
            <div key={key} style={styles.field}>
              <label style={styles.label}>{label}</label>
              <input
                type={type || 'text'}
                value={meta[key]}
                onChange={(e) => setField(key, e.target.value)}
                style={styles.input}
              />
            </div>
          ))}
        </div>

        <button type="submit" disabled={busy} style={styles.button}>
          {busy ? 'Loading…' : 'Load document'}
        </button>
      </form>

      {status && (
        <div style={{ ...styles.status, ...(status.type === 'ok' ? styles.ok : styles.err) }}>
          <strong>{status.type === 'ok' ? 'Success' : 'Error'}:</strong> {status.message}
          {status.summary && (
            <ul style={styles.summary}>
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

const styles = {
  card: { border: '1px solid #ddd', borderRadius: 8, padding: '1.25rem', maxWidth: 640, marginTop: '1.5rem' },
  row: { marginBottom: '0.75rem' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', margin: '1rem 0' },
  field: { display: 'flex', flexDirection: 'column' },
  label: { fontSize: '0.8rem', color: '#555', marginBottom: 2 },
  input: { padding: '0.4rem', border: '1px solid #ccc', borderRadius: 4 },
  hint: { fontSize: '0.8rem', color: '#777' },
  button: { padding: '0.5rem 1rem', border: 'none', borderRadius: 4, background: '#2563eb', color: '#fff', cursor: 'pointer' },
  status: { marginTop: '1rem', padding: '0.75rem', borderRadius: 4 },
  ok: { background: '#ecfdf5', color: '#065f46' },
  err: { background: '#fef2f2', color: '#991b1b' },
  summary: { margin: '0.5rem 0 0', paddingLeft: '1.2rem' },
};
