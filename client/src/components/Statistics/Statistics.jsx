import { useEffect, useState } from 'react';
import { Button, Select, Text } from '@mantine/core';
import { fetchStatistics } from '@/api/statistics';
import { searchDocuments } from '@/api/documents';
import { styles, mantine } from './Statistics.styles';
import { getErrorMessage } from '@/services/api';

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
          <Button {...mantine.retryButton} onClick={onRetry}>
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
    <div className="sheet" style={styles.card(isAvg)}>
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
      <Text {...mantine.hbarWordText} style={styles.hbarLabel(rank <= 3)} title={label}>
        {label}
      </Text>
      <div style={styles.hbarTrack}>
        <div style={styles.hbarFill(pct, rank === 1)} />
      </div>
      <Text {...mantine.hbarCount} style={styles.hbarCount}>
        {value.toLocaleString()}
      </Text>
    </div>
  );
}

function VBar({ label, value, max }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div style={styles.vbarCol}>
      <Text {...mantine.vbarValue} style={styles.vbarLabel}>
        {value > 999 ? `${(value / 1000).toFixed(1)}k` : value}
      </Text>
      <div style={styles.vbarTrack}>
        <div style={styles.vbarFill(pct)} />
      </div>
      <Text {...mantine.vbarAxisLabel} style={styles.vbarAxisLabel}>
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
    { value: '', label: 'All songs' },
    ...documents.map((doc) => ({ value: String(doc.id), label: doc.title || doc.file_name })),
  ];

  const { summary, topWords = [], lengthDistribution: lengthDist = [] } = stats ?? {};
  const maxFreq = topWords[0]?.frequencyCount ?? 1;
  const maxOcc = Math.max(...lengthDist.map((item) => item.totalOccurrences), 1);

  return (
    <div>
      <div style={styles.header}>
        <span className="eyebrow">Word counts, top words and word lengths</span>
        <div className="sheet" style={styles.scopeSheet}>
          <div className="filter-cell" style={styles.scopeCell}>
            <Select
              {...mantine.scopeSelect}
              data={docOptions}
              value={docId !== undefined ? String(docId) : ''}
              onChange={(value) => setDocId(value ? Number(value) : undefined)}
              error={docsError ? 'Could not load document list' : undefined}
              rightSection={
                <svg width="11" height="11" viewBox="0 0 12 12" fill="none" style={styles.scopeChevron}>
                  <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
              styles={{ input: styles.scopeInput(docId !== undefined) }}
            />
          </div>
        </div>
      </div>

      {loading && (
        <div style={styles.loadingState}>
          <div className="eyebrow">Loading statistics…</div>
        </div>
      )}

      {error && <ErrorBanner error={error} onRetry={() => setFetchKey((key) => key + 1)} />}

      {!loading && !error && summary && (
        <>
          <div style={styles.cardRow}>
            {docId === undefined && <StatCard label="Total songs" value={summary.documentCount} />}
            <StatCard label="Total words" value={summary.totalWords} />
            <StatCard label="Total unique words" value={summary.uniqueWords} />
            <StatCard label="Total chars" value={summary.totalChars} />
            <StatCard label="Total stanzas" value={summary.totalStanzas} />
          </div>

          <div style={styles.cardRow}>
            <StatCard variant="avg" label="Avg word length (chars)" value={summary.avgWordLength} />
            {docId === undefined && <StatCard variant="avg" label="Avg words per song" value={summary.avgWordsPerSong} />}
            <StatCard variant="avg" label="Avg words per stanza" value={summary.avgStanzaLength} />
          </div>

          {topWords.length > 0 && (
            <div className="sheet" style={styles.chartSheet}>
              <div className="eyebrow" style={styles.chartEyebrow}>Top {topWords.length} words by frequency</div>
              <div style={styles.hbarGrid}>
                {topWords.map((word, index) => (
                  <HBar
                    key={word.wordText}
                    label={word.wordText}
                    value={word.frequencyCount}
                    max={maxFreq}
                    rank={index + 1}
                  />
                ))}
              </div>
            </div>
          )}

          {lengthDist.length > 0 && (
            <div className="sheet" style={styles.chartSheetLast}>
              <div className="eyebrow" style={styles.chartEyebrow}>Word length frequency</div>
              <div style={styles.vbarChartArea}>
                <div style={styles.vbarAxisLabels}>
                  <span style={styles.vbarAxisTitle}>Occurrences</span>
                  <span style={styles.vbarAxisTitle}>Character length</span>
                </div>
                <div style={styles.vbarRow}>
                  {lengthDist.map((item) => (
                    <VBar
                      key={item.charLength}
                      label={item.charLength}
                      value={item.totalOccurrences}
                      max={maxOcc}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
