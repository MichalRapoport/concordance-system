import { useEffect, useMemo, useRef, useState } from 'react';
import { Group, Modal, Text } from '@mantine/core';
import { fetchDocumentText } from '../api/documents';
import { isCancel, getErrorMessage } from '../services/api';
import PaginationControls from './PaginationControls';
import ErrorBanner from './WordIndex/ErrorBanner';
import LoadingState from './WordIndex/LoadingState';

// Must match LINES_PER_PAGE in server/utils/textTokenizer.js.
const LINES_PER_PAGE = 40;

// Splits a word into [leading punctuation, the word, trailing punctuation],
// the same way the server's tokenizer strips punctuation from a word.
const WORD_PARTS = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su;

function highlightWord(rawLine, word) {
  return rawLine.split(/(\s+)/).map((part, i) => {
    const [, before, core, after] = part.match(WORD_PARTS);
    if (core.toLowerCase() !== word) return part;
    return (
      <span key={i}>
        {before}
        <mark className="fulltext-hit">{core}</mark>
        {after}
      </span>
    );
  });
}

// The file's lines, numbered like the index numbers them: blank lines are
// skipped, so the Nth non-blank line is line N, and every 40 lines is a page.
function numberLines(text) {
  let lineNum = 0;
  return text.split(/\r\n|\r|\n/).map((raw) => {
    if (raw.trim() === '') return { raw, lineNum: null };
    lineNum += 1;
    return { raw, lineNum };
  });
}

// A window with the whole original text of one document, scrolled to the line
// where the word occurs. The buttons move between the word's occurrences in
// this text.
export default function FullTextViewer({ opened, onClose, word, occurrences, startIndex }) {
  const start = occurrences[startIndex];
  const inThisText = useMemo(
    () => (start ? occurrences.filter((occ) => occ.doc_id === start.doc_id) : []),
    [occurrences, start]
  );
  const [position, setPosition] = useState(0);
  const [state, setState] = useState({ loading: false, error: null, text: null, document: null });
  const targetRef = useRef(null);

  // Start on the occurrence the user opened the window from.
  useEffect(() => {
    if (!opened || !start) return;
    setPosition(Math.max(0, inThisText.indexOf(start)));
  }, [opened, start, inThisText]);

  useEffect(() => {
    if (!opened || !start) return undefined;
    const controller = new AbortController();
    setState({ loading: true, error: null, text: null, document: null });
    fetchDocumentText(start.doc_id, { signal: controller.signal })
      .then(({ document, text }) => setState({ loading: false, error: null, text, document }))
      .catch((error) => {
        if (isCancel(error)) return;
        setState({
          loading: false,
          error: getErrorMessage(error, "The full text couldn't be loaded."),
          text: null,
          document: null,
        });
      });
    return () => controller.abort();
  }, [opened, start]);

  const lines = useMemo(() => (state.text ? numberLines(state.text) : []), [state.text]);
  const current = inThisText[position] ?? start;

  useEffect(() => {
    targetRef.current?.scrollIntoView({ block: 'center' });
  }, [lines, position]);

  if (!start) return null;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="xl"
      title={
        <div>
          <div style={{ fontWeight: 600 }}>{start.title || start.file_name}</div>
          {state.document?.file_path && <div className="entry-file">{state.document.file_path}</div>}
        </div>
      }
    >
      <Group justify="space-between" mb="sm" wrap="wrap">
        <Text size="sm">
          “<strong style={{ color: 'var(--accent)' }}>{word}</strong>” is on page {current.page_num}, line{' '}
          {current.line_num}
        </Text>
        {inThisText.length > 1 && (
          <PaginationControls
            index={position}
            total={inThisText.length}
            onChange={setPosition}
            label="occurrence in this text"
          />
        )}
      </Group>

      {state.error && <ErrorBanner compact title="Couldn't open the full text" error={state.error} />}
      {state.loading && <LoadingState label="Loading the text…" />}

      {state.text !== null && (
        <div
          className="fulltext"
          style={{
            maxHeight: '65vh',
            overflowY: 'auto',
            fontFamily: 'var(--font-mono)',
            fontSize: 14,
            border: '1px solid var(--rule)',
            borderRadius: 6,
            padding: '8px 0',
          }}
        >
          {lines.map(({ raw, lineNum }, i) => {
            const isTarget = lineNum === current.line_num;
            const pageStarts = lineNum !== null && lineNum > 1 && (lineNum - 1) % LINES_PER_PAGE === 0;
            return (
              <div key={i}>
                {pageStarts && (
                  <div className="eyebrow" style={{ textAlign: 'center', padding: '6px 0' }}>
                    — page {(lineNum - 1) / LINES_PER_PAGE + 1} —
                  </div>
                )}
                <div
                  ref={isTarget ? targetRef : undefined}
                  data-fulltext-target={isTarget || undefined}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '3.5rem minmax(0, 1fr)',
                    padding: '1px 16px',
                    minHeight: '1.4em',
                    whiteSpace: 'pre-wrap',
                    background: isTarget ? 'var(--accent-wash)' : 'transparent',
                  }}
                >
                  <span style={{ textAlign: 'right', paddingRight: 14, color: 'var(--ink-soft)', fontSize: 12 }}>
                    {lineNum ?? ''}
                  </span>
                  <span style={{ overflowWrap: 'anywhere' }}>{highlightWord(raw, word)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
