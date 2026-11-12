import { useEffect, useState } from 'react';
import { Button, Select, Text } from '@mantine/core';
import { fetchStatistics } from '@/api/statistics';
import { searchDocuments, getErrorMessage } from '@/api/documents';
import { styles } from './Statistics.styles';

function ErrorBanner({ error, onRetry }) {
  return (
    <div style={styles.errorBanner}>
      <svg style={styles.errorIcon} width="16" height="16" viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="7" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <div>
        <div style={styles.errorTitle}>Could not load statistics</div>
        <div style={styles.errorMessage}>{error}</div>
        {onRetry && (
          <Button size="xs" variant="outline" color="red" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, variant = 'total' }) {
  const isAvg = variant === 'avg';
  return (
    <div style={styles.card(isAvg)}>
      <div className="eyebrow" style={styles.cardLabel}>{label}</div>
      <div style={styles.cardValue(isAvg)}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </div>
    </div>
  );
}

function HBar({ label, value, max, rank }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div style={styles.hbarRow}>
      <Text size="sm" style={styles.hbarLabel(rank <= 3)} title={label}>
        {label}
      </Text>
      <div style={styles.hbarTrack}>
        <div style={styles.hbarFill(pct, rank === 1)} />
      </div>
      <Text size="xs" style={styles.hbarCount}>
        {value.toLocaleString()}
      </Text>
    </div>
  );
}

function VBar({ label, value, max }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div style={styles.vbarCol}>
      <Text size="xs" style={styles.vbarLabel}>
        {value > 999 ? `${(value / 1000).toFixed(1)}k` : value}
      </Text>
      <div style={styles.vbarTrack}>
        <div style={styles.vbarFill(pct)} />
      </div>
      <Text size="xs" style={styles.vbarAxisLabel}>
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
  const [fetchKey, setFetchKey] = useState(0);

  useEffect(() => {
    searchDocuments({})
      .then((docs) => setDocuments(docs ?? []))
      .catch(() => setDocsError(true));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchStatistics({ docId, freqLimit: 25 })
      .then((data) => { if (!cancelled) setStats(data); })
      .catch((fetchError) => { if (!cancelled) setError(getErrorMessage(fetchError, 'Something went wrong. Please try again.')); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [docId, fetchKey]);

  const docOptions = [
    { value: '', label: 'All documents' },
    ...documents.map((doc) => ({ value: String(doc.id), label: doc.title || doc.file_name })),
  ];

  const { summary, top_words: topWords = [], length_distribution: lengthDist = [] } = stats ?? {};
  const maxFreq = topWords[0]?.frequency_count ?? 1;
  const maxOcc = Math.max(...lengthDist.map((item) => item.total_occurrences), 1);

  return (
    <div>
      <div style={styles.header}>
        <h2 className="display" style={styles.headerTitle}>Statistics</h2>
        <div className="sheet" style={styles.scopeSheet}>
          <div className="filter-cell" style={styles.scopeCell}>
            <Select
              label="Scope"
              variant="unstyled"
              placeholder="All documents"
              data={docOptions}
              value={docId !== undefined ? String(docId) : ''}
              onChange={(value) => setDocId(value ? Number(value) : undefined)}
              clearable={false}
              error={docsError ? 'Could not load document list' : undefined}
              rightSection={
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none" style={{ color: 'var(--ink)', flexShrink: 0 }}>
                  <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
              rightSectionWidth={24}
              styles={{ input: styles.scopeInput(docId !== undefined) }}
            />
          </div>
        </div>
      </div>

      {loading && (
        <div style={{ textAlign: 'center', padding: '40px 16px' }}>
          <div className="eyebrow">Loading statistics…</div>
        </div>
      )}

      {error && <ErrorBanner error={error} onRetry={() => setFetchKey((key) => key + 1)} />}

      {!loading && !error && summary && (
        <>
          <div style={styles.cardRow}>
            {docId === undefined && <StatCard label="Total documents" value={summary.document_count} />}
            <StatCard label="Total words" value={summary.total_words} />
            <StatCard label="Total unique words" value={summary.unique_words} />
            <StatCard label="Total chars" value={summary.total_chars} />
            <StatCard label="Total sentences" value={summary.total_sentences} />
            <StatCard label="Total stanzas" value={summary.total_stanzas} />
          </div>

          <div style={styles.cardRow}>
            <StatCard variant="avg" label="Avg word length (chars)" value={summary.avg_word_length} />
            <StatCard variant="avg" label="Avg words per sentence" value={summary.avg_sentence_length} />
            <StatCard variant="avg" label="Avg words per stanza" value={summary.avg_stanza_length} />
          </div>

          {topWords.length > 0 && (
            <div className="sheet" style={styles.chartSheet}>
              <div className="eyebrow" style={styles.chartEyebrow}>Top {topWords.length} words by frequency</div>
              <div style={styles.hbarGrid}>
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
            <div className="sheet" style={styles.chartSheetLast}>
              <div className="eyebrow" style={styles.chartEyebrow}>Word-length distribution (occurrences)</div>
              <div style={styles.vbarRow}>
                {lengthDist.map((item) => (
                  <VBar
                    key={item.char_length}
                    label={item.char_length}
                    value={item.total_occurrences}
                    max={maxOcc}
                  />
                ))}
              </div>
              <Text size="xs" c="dimmed" mt={8} style={styles.chartCaption}>
                x-axis: character length · y-axis: total occurrences
              </Text>
            </div>
          )}
        </>
      )}
    </div>
  );
}
