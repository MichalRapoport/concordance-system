import { isCancel, getErrorMessage } from '../../services/api';
import { fetchWordIndex } from '../../api/words';
import { useState, useEffect } from 'react';
import { Button, Group, SegmentedControl, Table, Text } from '@mantine/core';
import { ArrowLeft, BookOpen } from 'lucide-react';
import EmptyState from './EmptyState';
import ErrorBanner from './ErrorBanner';
import LoadingState from './LoadingState';
import KWICViewer from './KWICViewer';
import FullTextViewer from '../FullTextViewer';

const COL_GROUPS = [
  { label: 'Page / Line',          color: '#3b82f6' },
  { label: 'Paragraph / Sentence', color: '#8b5cf6' },
  { label: 'Stanza (lyric)',        color: '#0d9488' },
];

export default function OccurrenceIndex({ word, docId, onBack }) {
  const [occurrences, setOccurrences] = useState([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [view, setView]               = useState('table');
  const [kwicIndex, setKwicIndex]     = useState(0);
  const [fullTextIndex, setFullTextIndex] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetchWordIndex(word, { docId }, { signal: controller.signal })
      .then(setOccurrences)
      .catch((err) => {
        if (!isCancel(err)) setError(getErrorMessage(err, "The positions couldn't be loaded."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [word, docId]);

  const hasResults = !loading && !error && occurrences.length > 0;

  const openInContext = (i) => {
    setKwicIndex(i);
    setView('context');
  };

  return (
    <div className="sheet reveal fill-column" style={{ '--i': 2, padding: 0 }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px dashed var(--rule)' }}>
        <Group gap="md" align="center">
          <Button
            size="xs"
            variant="subtle"
            color="dark"
            leftSection={<ArrowLeft size={14} />}
            onClick={onBack}
          >
            Word list
          </Button>
          <div>
            <Group gap="xs" align="baseline">
              <span style={{ color: 'var(--ink-soft)', fontSize: 13 }}>Positional index for</span>
              <code className="display" style={{ fontSize: '1.1rem', color: 'var(--accent)' }}>
                {word}
              </code>
            </Group>
            {!loading && (
              <div className="eyebrow" style={{ marginTop: 2 }}>
                {occurrences.length} occurrence{occurrences.length !== 1 ? 's' : ''}
                {docId ? ' in selected document' : ' across all documents'}
              </div>
            )}
          </div>
          {hasResults && (
            <SegmentedControl
              size="xs"
              ml="auto"
              value={view}
              onChange={setView}
              data={[
                { label: 'Table', value: 'table' },
                { label: 'In context', value: 'context' },
              ]}
            />
          )}
        </Group>
      </div>

      {error && <ErrorBanner compact title="Couldn't load the positions" error={error} />}

      {loading && <LoadingState label="Loading index…" />}

      {!loading && !error && occurrences.length === 0 && (
        <EmptyState
          icon="🔍"
          title={`No occurrences of "${word}"`}
          description="This word was not found in the selected scope"
        />
      )}

      {hasResults && view === 'context' && (
        <KWICViewer word={word} occurrences={occurrences} index={kwicIndex} onIndexChange={setKwicIndex} />
      )}

      {hasResults && view === 'table' && (
        <>
          <div className="scroll-region">
            <Table fz="sm" withRowBorders={false} striped stickyHeader>
              <Table.Thead style={{ background: 'var(--surface)' }}>
                <Table.Tr>
                  <Table.Th style={{ color: 'var(--ink-soft)' }}>Document</Table.Th>
                  <Table.Th ta="right" style={{ color: '#3b82f6' }}>Page</Table.Th>
                  <Table.Th ta="right" style={{ color: '#3b82f6' }}>Line</Table.Th>
                  <Table.Th ta="right" style={{ color: '#8b5cf6' }}>Paragraph</Table.Th>
                  <Table.Th ta="right" style={{ color: '#8b5cf6' }}>Sentence</Table.Th>
                  <Table.Th ta="right" style={{ color: '#0d9488' }}>Stanza</Table.Th>
                  <Table.Th ta="right" style={{ color: '#0d9488' }}>Line in stanza</Table.Th>
                  <Table.Th ta="right" style={{ color: 'var(--ink-soft)' }}>Token #</Table.Th>
                  <Table.Th />
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {occurrences.map((occ, i) => (
                  <Table.Tr
                    key={`${occ.doc_id}-${occ.token_order}`}
                    onClick={() => openInContext(i)}
                    title="Show in context"
                    style={{ cursor: 'pointer' }}
                  >
                    <Table.Td style={{ fontWeight: 500 }}>{occ.title || occ.file_name}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: '#3b82f6' }}>{occ.page_num}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: '#3b82f6' }}>{occ.line_num}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: '#8b5cf6' }}>{occ.paragraph_num}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: '#8b5cf6' }}>{occ.sentence_num}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: '#0d9488' }}>{occ.stanza_num ?? '—'}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: '#0d9488' }}>{occ.line_in_stanza ?? '—'}</Table.Td>
                    <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-soft)' }}>{occ.token_order}</Table.Td>
                    <Table.Td ta="right">
                      <Button
                        size="compact-xs"
                        variant="subtle"
                        leftSection={<BookOpen size={12} />}
                        onClick={(event) => {
                          event.stopPropagation();
                          setFullTextIndex(i);
                        }}
                      >
                        Full text
                      </Button>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </div>

          <FullTextViewer
            opened={fullTextIndex !== null}
            onClose={() => setFullTextIndex(null)}
            word={word}
            occurrences={occurrences}
            startIndex={fullTextIndex ?? 0}
          />

          <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)' }}>
            <Group gap="lg">
              <Text size="xs" c="dimmed">Column groups:</Text>
              {COL_GROUPS.map(({ label, color }) => (
                <Group key={label} gap={6}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
                  <Text size="xs" c="dimmed">{label}</Text>
                </Group>
              ))}
            </Group>
          </div>
        </>
      )}
    </div>
  );
}
