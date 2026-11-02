import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { colors } from '../theme/colors';
import { borderRadius, spacing } from '../theme/tokens';

const sx = {
  card: {
    border: `1px solid ${colors.border}`,
    borderRadius: borderRadius.card,
    padding: spacing.cardPadding,
    marginTop: '1.5rem',
  },
  cardHeading: { marginTop: 0 },
  toolbar: { display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap' },
  select: {
    padding: '0.4rem',
    border: `1px solid ${colors.inputBorder}`,
    borderRadius: borderRadius.control,
  },
  searchInput: {
    padding: '0.4rem',
    border: `1px solid ${colors.inputBorder}`,
    borderRadius: borderRadius.control,
    width: 180,
  },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  th: {
    textAlign: 'left',
    padding: '0.4rem 0.6rem',
    borderBottom: `2px solid ${colors.border}`,
    fontSize: '0.8rem',
    color: colors.labelText,
    whiteSpace: 'nowrap',
  },
  td: { padding: '0.35rem 0.6rem', borderBottom: `1px solid ${colors.border}` },
  wordBtn: {
    background: 'none',
    border: 'none',
    color: colors.primary,
    cursor: 'pointer',
    textDecoration: 'underline',
    padding: 0,
    fontSize: '0.9rem',
  },
  backBtn: {
    background: 'none',
    border: `1px solid ${colors.border}`,
    borderRadius: borderRadius.control,
    padding: '0.3rem 0.75rem',
    cursor: 'pointer',
    fontSize: '0.85rem',
    marginBottom: '1rem',
  },
  occurrenceTable: { width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' },
  occTh: {
    textAlign: 'left',
    padding: '0.35rem 0.5rem',
    borderBottom: `2px solid ${colors.border}`,
    fontSize: '0.75rem',
    color: colors.labelText,
    whiteSpace: 'nowrap',
  },
  occTd: { padding: '0.3rem 0.5rem', borderBottom: `1px solid ${colors.border}` },
  hint: { fontSize: '0.8rem', color: colors.hintText, marginTop: '0.5rem' },
  badge: {
    display: 'inline-block',
    background: '#eff6ff',
    color: '#1d4ed8',
    borderRadius: 3,
    padding: '1px 6px',
    fontSize: '0.75rem',
    fontFamily: 'monospace',
  },
};

// ---------- Lexicon table ----------

function LexiconTable({ docId, onSelectWord }) {
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('');

  const fetchWords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = docId ? { doc_id: docId } : {};
      const { data } = await axios.get('/api/words', { params });
      setWords(data.words ?? []);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, [docId]);

  useEffect(() => { fetchWords(); }, [fetchWords]);

  const visible = filter
    ? words.filter((w) => w.word_text.startsWith(filter.toLowerCase()))
    : words;

  if (loading) return <p style={sx.hint}>Loading word list…</p>;
  if (error) return <p style={{ color: colors.errorText }}>Error: {error}</p>;

  return (
    <>
      <div style={sx.toolbar}>
        <input
          style={sx.searchInput}
          placeholder="Filter words…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <span style={sx.hint}>{visible.length} word{visible.length !== 1 ? 's' : ''}</span>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={sx.table}>
          <thead>
            <tr>
              <th style={sx.th}>Word</th>
              <th style={{ ...sx.th, textAlign: 'right' }}>Length</th>
              <th style={{ ...sx.th, textAlign: 'right' }}>Frequency</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((w) => (
              <tr key={w.word_id}>
                <td style={sx.td}>
                  <button style={sx.wordBtn} onClick={() => onSelectWord(w.word_text)}>
                    {w.word_text}
                  </button>
                </td>
                <td style={{ ...sx.td, textAlign: 'right', fontFamily: 'monospace' }}>
                  {w.char_length}
                </td>
                <td style={{ ...sx.td, textAlign: 'right', fontFamily: 'monospace' }}>
                  {w.frequency_count}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

// ---------- Occurrence / positional index table ----------

function OccurrenceIndex({ word, docId, onBack }) {
  const [occurrences, setOccurrences] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params = docId ? { doc_id: docId } : {};
    axios
      .get(`/api/words/${encodeURIComponent(word)}/index`, { params })
      .then(({ data }) => setOccurrences(data.occurrences ?? []))
      .catch((err) => setError(err.response?.data?.error || err.message))
      .finally(() => setLoading(false));
  }, [word, docId]);

  return (
    <>
      <button style={sx.backBtn} onClick={onBack}>← Back to word list</button>
      <h3 style={{ marginTop: 0 }}>
        Index for <span style={sx.badge}>{word}</span>
        {' '}— {loading ? '…' : `${occurrences.length} occurrence${occurrences.length !== 1 ? 's' : ''}`}
      </h3>

      {error && <p style={{ color: colors.errorText }}>Error: {error}</p>}

      {!loading && !error && (
        <div style={{ overflowX: 'auto' }}>
          <table style={sx.occurrenceTable}>
            <thead>
              <tr>
                <th style={sx.occTh}>Document</th>
                <th style={sx.occTh} title="Position type 1">Page</th>
                <th style={sx.occTh} title="Position type 1">Line</th>
                <th style={sx.occTh} title="Position type 2">Paragraph</th>
                <th style={sx.occTh} title="Position type 2">Sentence</th>
                <th style={sx.occTh}>Stanza</th>
                <th style={sx.occTh}>Line in stanza</th>
                <th style={sx.occTh}>Token #</th>
              </tr>
            </thead>
            <tbody>
              {occurrences.map((o, i) => (
                <tr key={i}>
                  <td style={sx.occTd}>{o.title || o.file_name}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.page_num}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.line_num}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.paragraph_num}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.sentence_num}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.stanza_num ?? '—'}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.line_in_stanza ?? '—'}</td>
                  <td style={{ ...sx.occTd, fontFamily: 'monospace' }}>{o.token_order}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p style={sx.hint}>
        Position type 1: Page + Line &nbsp;·&nbsp; Position type 2: Paragraph + Sentence
      </p>
    </>
  );
}

// ---------- Top-level component ----------

export default function WordIndex({ documents = [] }) {
  const [selectedDocId, setSelectedDocId] = useState('');
  const [selectedWord, setSelectedWord] = useState(null);

  function handleDocChange(e) {
    setSelectedDocId(e.target.value);
    setSelectedWord(null);
  }

  return (
    <section style={sx.card}>
      <h2 style={sx.cardHeading}>Word list &amp; index</h2>

      <div style={sx.toolbar}>
        <label style={{ fontSize: '0.85rem', color: colors.labelText }}>Filter by document:</label>
        <select style={sx.select} value={selectedDocId} onChange={handleDocChange}>
          <option value="">All documents</option>
          {documents.map((doc) => (
            <option key={doc.doc_id} value={doc.doc_id}>
              {doc.file_name}
            </option>
          ))}
        </select>
      </div>

      {selectedWord ? (
        <OccurrenceIndex
          word={selectedWord}
          docId={selectedDocId || undefined}
          onBack={() => setSelectedWord(null)}
        />
      ) : (
        <LexiconTable
          docId={selectedDocId || undefined}
          onSelectWord={setSelectedWord}
        />
      )}
    </section>
  );
}
