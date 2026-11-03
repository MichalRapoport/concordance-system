import axios from 'axios';
import { useState, useEffect, useRef } from 'react';
import { Group, SegmentedControl, Text } from '@mantine/core';
import { fetchKwic } from '../../api/kwicApi';
import { getErrorMessage } from '../../api/documentsApi';
import PaginationControls from '../PaginationControls';
import ErrorBanner from './ErrorBanner';
import LoadingState from './LoadingState';

const CONTEXT_OPTIONS = ['1', '2', '3', '5'];
// Viewport height minus the masthead, tabs, both headers and the footer, so a
// wide context scrolls inside the viewer instead of growing the page.
const LINES_MAX_HEIGHT = 'max(160px, calc(100vh - 540px))';

// Shows one occurrence at a time with its surrounding lines. The text is
// rebuilt server-side from stored tokens, so it is lowercase without punctuation.
export default function KWICViewer({ occurrences, index, onIndexChange }) {
  const [context, setContext] = useState('2');
  const [kwic, setKwic] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const linesRef = useRef(null);

  const occurrence = occurrences[index];
  // Hide the previous occurrence's lines while the next one is loading; a
  // context-size change for the same occurrence keeps them (dimmed) instead.
  const shownKwic =
    kwic &&
    occurrence &&
    kwic.doc_id === occurrence.doc_id &&
    kwic.token_order === occurrence.token_order
      ? kwic
      : null;

  useEffect(() => {
    if (!occurrence) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchKwic(
      { docId: occurrence.doc_id, tokenOrder: occurrence.token_order, context: Number(context) },
      { signal: controller.signal }
    )
      .then(setKwic)
      .catch((err) => {
        if (axios.isCancel(err)) return;
        setKwic(null);
        setError(getErrorMessage(err, 'Failed to load context.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [occurrence, context]);

  // Keep the target line centred when the window is taller than the viewer.
  useEffect(() => {
    const container = linesRef.current;
    const targetLine = container?.querySelector('[data-target-line]');
    if (!targetLine) return;
    container.scrollTop =
      targetLine.offsetTop - (container.clientHeight - targetLine.offsetHeight) / 2;
  }, [shownKwic]);

  // Arrow keys step through occurrences, unless the user is typing in a field
  // or the key is part of a shortcut (e.g. Alt+← for browser Back).
  useEffect(() => {
    const onKeyDown = (event) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1);
      if (event.key === 'ArrowRight' && index < occurrences.length - 1) onIndexChange(index + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [index, occurrences.length, onIndexChange]);

  if (!occurrence) return null;

  return (
    <div>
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
          <PaginationControls index={index} total={occurrences.length} onChange={onIndexChange} />
        </Group>
      </div>

      {error && <ErrorBanner error={error} />}

      {!error && shownKwic && (
        <div
          ref={linesRef}
          style={{
            position: 'relative',
            maxHeight: LINES_MAX_HEIGHT,
            overflowY: 'auto',
            padding: '12px 0',
            fontFamily: 'var(--font-mono)',
            fontSize: 14,
            opacity: loading ? 0.5 : 1,
            transition: 'opacity 120ms',
          }}
        >
          {shownKwic.lines.map((line) => {
            const isTargetLine = line.line_num === shownKwic.line_num;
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

      {!error && !shownKwic && <LoadingState label="Loading context…" />}

      <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)' }}>
        <Text size="xs" c="dimmed">
          Use ← → to move between occurrences. Text is rebuilt from the word index (lowercase, no
          punctuation).
        </Text>
      </div>
    </div>
  );
}
