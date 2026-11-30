import { useState, useEffect, useRef } from 'react';
import { Button, Group, SegmentedControl, Text } from '@mantine/core';
import { BookOpen } from 'lucide-react';
import { useHotkeys } from '@mantine/hooks';
import { useKwic } from '../../hooks/useKwic';
import PaginationControls from '../PaginationControls';
import ErrorBanner from './ErrorBanner';
import LoadingState from './LoadingState';
import KwicLines from './KwicLines';
import FullTextViewer from '../FullTextViewer';

const CONTEXT_OPTIONS = ['1', '2', '3', '5'];

// Shows one occurrence at a time with its surrounding lines. The text is
// rebuilt server-side from stored tokens, so it is lowercase without punctuation.
export default function KWICViewer({ word, occurrences, index, onIndexChange }) {
  const [context, setContext] = useState('2');
  const [fullTextOpen, setFullTextOpen] = useState(false);
  const linesRef = useRef(null);

  const occurrence = occurrences[index];
  const { kwic, isLoading, error } = useKwic(occurrence, Number(context));

  // When the lines overflow the scroll region, centre the target line in it.
  useEffect(() => {
    const container = linesRef.current;
    const targetLine = container?.querySelector('[data-target-line]');
    if (!targetLine) return;
    container.scrollTop =
      targetLine.offsetTop - (container.clientHeight - targetLine.offsetHeight) / 2;
  }, [kwic]);

  // ← → step through occurrences. useHotkeys skips form fields and requires
  // no modifiers, so shortcuts such as Alt+← (browser Back) are left alone.
  // They are off while the full-text window is open, which has its own buttons.
  useHotkeys([
    ['ArrowLeft', () => !fullTextOpen && index > 0 && onIndexChange(index - 1), { preventDefault: false }],
    [
      'ArrowRight',
      () => !fullTextOpen && index < occurrences.length - 1 && onIndexChange(index + 1),
      { preventDefault: false },
    ],
  ]);

  if (!occurrence) return null;

  return (
    <div className="fill-column">
      <div
        style={{
          padding: '12px 20px',
          borderBottom: '1px dashed var(--rule)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontWeight: 500 }}>{occurrence.title || occurrence.file_name}</div>
          <div className="eyebrow" style={{ marginTop: 2 }}>
            Page {occurrence.page_num} · Line {occurrence.line_num} · Paragraph{' '}
            {occurrence.paragraph_num} · Sentence {occurrence.sentence_num}
            {occurrence.stanza_num != null && ` · Stanza ${occurrence.stanza_num}`}
          </div>
        </div>
        <Group gap="md" wrap="wrap">
          <Button
            size="xs"
            variant="light"
            leftSection={<BookOpen size={14} />}
            onClick={() => setFullTextOpen(true)}
          >
            Open full text
          </Button>
          <Group gap={6} wrap="nowrap">
            <Text size="xs" c="dimmed">
              Lines around
            </Text>
            <SegmentedControl
              size="xs"
              data={CONTEXT_OPTIONS}
              value={context}
              onChange={setContext}
            />
          </Group>
          <PaginationControls
            index={index}
            total={occurrences.length}
            onChange={onIndexChange}
            label="occurrence"
          />
        </Group>
      </div>

      {error && <ErrorBanner compact title="Couldn't load the context" error={error} />}

      {!error && kwic && (
        <div
          ref={linesRef}
          className="scroll-region"
          style={{
            position: 'relative',
            padding: '12px 0',
            fontFamily: 'var(--font-mono)',
            fontSize: 14,
            opacity: isLoading ? 0.5 : 1,
            transition: 'opacity 120ms',
          }}
        >
          <KwicLines lines={kwic.lines} currentLine={kwic.line_num} />
        </div>
      )}

      {!error && !kwic && <LoadingState label="Loading context…" />}

      <FullTextViewer
        opened={fullTextOpen}
        onClose={() => setFullTextOpen(false)}
        word={word}
        occurrences={occurrences}
        startIndex={index}
      />

      <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)' }}>
        <Text size="xs" c="dimmed">
          Use ← → to move between occurrences. Text is rebuilt from the word index (lowercase, no
          punctuation). Open the full text to read the original file.
        </Text>
      </div>
    </div>
  );
}
