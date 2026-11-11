import { useEffect, useState } from 'react';
import { Select, Text } from '@mantine/core';
import { fetchStatistics } from '../../api/statistics';
import { searchDocuments } from '../../api/documents';
import { getErrorMessage } from '../../api/errors';
import ErrorBanner from '../common/ErrorBanner';
import LoadingState from '../common/LoadingState';

function StatCard({ label, value }) {
  return (
    <div className="sheet" style={{ padding: '16px 20px', minWidth: 120 }}>
      <div className="eyebrow" style={{ marginBottom: 4, fontSize: 11 }}>{label}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 400, lineHeight: 1 }}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </div>
    </div>
  );
}

function HBar({ label, value, max, rank }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr 52px', alignItems: 'center', gap: 8, padding: '3px 0' }}>
      <Text
        size="sm"
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 12,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          color: rank <= 3 ? 'var(--ink)' : 'var(--ink-soft)',
        }}
        title={label}
      >
        {label}
      </Text>
      <div style={{ background: 'var(--rule)', borderRadius: 2, height: 10, overflow: 'hidden' }}>
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            background: rank === 1 ? 'var(--vermilion)' : 'var(--ink-soft)',
            transition: 'width 0.3s ease',
          }}
        />
      </div>
      <Text size="xs" style={{ fontFamily: 'var(--font-mono)', textAlign: 'right', color: 'var(--ink-soft)' }}>
        {value.toLocaleString()}
      </Text>
    </div>
  );
}

function VBar({ label, value, max }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, minWidth: 32 }}>
      <Text size="xs" style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-soft)' }}>
        {value > 999 ? `${(value / 1000).toFixed(1)}k` : value}
      </Text>
      <div style={{ width: 20, height: 100, background: 'var(--rule)', borderRadius: 2, display: 'flex', alignItems: 'flex-end', overflow: 'hidden' }}>
        <div style={{ width: '100%', height: `${pct}%`, background: 'var(--ink-soft)', transition: 'height 0.3s ease' }} />
      </div>
      <Text size="xs" style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--ink-soft)' }}>
        {label}
      </Text>
    </div>
  );
}

export default function Statistics() {
  const [docId, setDocId] = useState(undefined);
  const [stats, setStats] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [docsError, setDocsError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    searchDocuments({})
      .then((docs) => setDocuments(docs ?? []))
      .catch(() => setDocsError(true));
  }, []);

  const [fetchKey, setFetchKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchStatistics({ docId, freqLimit: 25 })
      .then((data) => { if (!cancelled) setStats(data); })
      .catch((fetchError) => { if (!cancelled) setError(getErrorMessage(fetchError, 'Failed to load statistics')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [docId, fetchKey]);

  const docOptions = [
    { value: '', label: 'All documents' },
    ...documents.map((doc) => ({ value: String(doc.id), label: doc.title || doc.file_name })),
  ];

  const { summary, top_words: topWords = [], length_distribution: lengthDist = [] } = stats ?? {};
  const maxFreq = topWords[0]?.frequency_count ?? 1;
  const maxOcc  = Math.max(...lengthDist.map((item) => item.total_occurrences), 1);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <h2 className="display" style={{ fontSize: 20, margin: 0 }}>Statistics</h2>
        <Select
          size="xs"
          placeholder="All documents"
          data={docOptions}
          value={docId !== undefined ? String(docId) : ''}
          onChange={(value) => setDocId(value ? Number(value) : undefined)}
          style={{ width: 220 }}
          clearable={false}
          error={docsError ? 'Could not load document list' : undefined}
        />
      </div>

      {loading && <LoadingState label="Loading statistics…" />}
      {error && <ErrorBanner error={error} onRetry={() => setFetchKey((key) => key + 1)} />}

      {!loading && !error && summary && (
        <>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
            {docId === undefined && <StatCard label="Documents" value={summary.document_count} />}
            <StatCard label="Total tokens" value={summary.total_tokens} />
            <StatCard label="Unique words" value={summary.unique_words} />
            <StatCard label="Total chars" value={summary.total_chars} />
            <StatCard label="Sentences" value={summary.total_sentences} />
            <StatCard label="Pages" value={summary.total_pages} />
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 28 }}>
            <StatCard label="Avg word length" value={summary.avg_word_length} />
            <StatCard label="Avg sentence length" value={summary.avg_sentence_length} />
            <StatCard label="Avg words / page" value={summary.avg_page_length} />
          </div>

          {topWords.length > 0 && (
            <div className="sheet" style={{ padding: '20px 24px', marginBottom: 20 }}>
              <div className="eyebrow" style={{ marginBottom: 14 }}>Top {topWords.length} words by frequency</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {topWords.map((word, index) => (
                  <HBar
                    key={word.word_text}
                    label={word.word_text}
                    value={word.frequency_count}
                    max={maxFreq}
                    rank={index + 1}
                  />
                ))}
              </div>
            </div>
          )}

          {lengthDist.length > 0 && (
            <div className="sheet" style={{ padding: '20px 24px' }}>
              <div className="eyebrow" style={{ marginBottom: 14 }}>Word-length distribution (occurrences)</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end', overflowX: 'auto', paddingBottom: 4 }}>
                {lengthDist.map((item) => (
                  <VBar
                    key={item.char_length}
                    label={item.char_length}
                    value={item.total_occurrences}
                    max={maxOcc}
                  />
                ))}
              </div>
              <Text size="xs" c="dimmed" mt={8} style={{ fontFamily: 'var(--font-mono)' }}>
                x-axis: character length · y-axis: total occurrences
              </Text>
            </div>
          )}
        </>
      )}
    </div>
  );
}
