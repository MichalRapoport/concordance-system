import { useState, useEffect, useRef } from 'react';
import { Group, SegmentedControl, Text } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { useKwic } from '../../hooks/useKwic';
import PaginationControls from '../PaginationControls';
import ErrorBanner from '../common/ErrorBanner';
import LoadingState from '../common/LoadingState';

const CONTEXT_OPTIONS = ['1', '2', '3', '5'];

// Shows one occurrence at a time with its surrounding lines. The text is
// rebuilt server-side from stored tokens, so it is lowercase without punctuation.
export default function KWICViewer({ occurrences, index, onIndexChange }) {
  const [context, setContext] = useState('2');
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
  useHotkeys([
    ['ArrowLeft', () => index > 0 && onIndexChange(index - 1), { preventDefault: false }],
    [
      'ArrowRight',
      () => index < occurrences.length - 1 && onIndexChange(index + 1),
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

      {error && <ErrorBanner error={error} />}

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
          {kwic.lines.map((line) => {
            const isTargetLine = line.line_num === kwic.line_num;
            return (
              <div
                key={line.line_num}
                data-target-line={isTargetLine || undefined}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '4.5rem minmax(0, 1fr)',
                  padding: '3px 20px',
                  background: isTargetLine ? 'var(--vermilion-wash)' : 'transparent',
                  color: isTargetLine ? 'var(--ink)' : 'var(--ink-soft)',
                }}
              >
                <span
                  style={{
                    textAlign: 'right',
                    paddingRight: 16,
                    color: 'var(--ink-soft)',
                    fontSize: 12,
                  }}
                >
                  {line.line_num}
                </span>
                <span style={{ overflowWrap: 'anywhere' }}>
                  {line.tokens.length === 0 && <span style={{ opacity: 0.4 }}>¶</span>}
                  {line.tokens.map((token, i) => (
                    <span key={token.token_order}>
                      {i > 0 && ' '}
                      {token.is_target ? (
                        <strong style={{ color: 'var(--vermilion)', textTransform: 'uppercase' }}>
                          {token.text}
                        </strong>
                      ) : (
                        token.text
                      )}
                    </span>
                  ))}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {!error && !kwic && <LoadingState label="Loading context…" />}

      <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)' }}>
        <Text size="xs" c="dimmed">
          Use ← → to move between occurrences. Text is rebuilt from the word index (lowercase, no
          punctuation).
        </Text>
      </div>
    </div>
  );
}
