import { useEffect, useRef, useState } from 'react';
import { ActionIcon, Button, Collapse, Group, Switch } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useDocumentList } from '../../hooks/useDocumentList';
import { usePosition, usePositionBounds } from '../../hooks/usePosition';
import PositionForm from './PositionForm';
import { POSITION_MODES, coordsOf, labelledCoords } from '../../search/positionModes';
import { pluralize } from '../../utils/format';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import WordStrip from './WordStrip';
import WordCard from './WordCard';
import ContextLines from './ContextLines';
import './PositionFinder.css';

const EMPTY_FIELDS = { a: 1, b: 1, word: '' };

// Server error fields → the form cell to shake.
const ERROR_CELLS = {
  doc_id: 'doc',
  page: 'a',
  paragraph: 'a',
  line: 'b',
  sentence: 'b',
  word: 'word',
};

function shake(el) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-6px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(-3px)' },
      { transform: 'translateX(0)' },
    ],
    { duration: 380, easing: 'cubic-bezier(0.3, 0.7, 0.4, 1)' }
  );
}

function unitTitle(result) {
  return labelledCoords(result.mode, result.unit)
    .map(([label, value]) => `${label} ${value}`)
    .join(' · ');
}

// The inputs that lead back to `target`, or to the unit when no word is picked.
function fieldsFor(mode, unit, target) {
  const [a, b] = coordsOf(mode, target ?? unit);
  return { a, b, word: target ? target[POSITION_MODES[mode].wordKey] : '' };
}

function unitKey(result) {
  return [result.doc_id, result.mode, ...coordsOf(result.mode, result.unit)].join(':');
}

function Kbd({ children }) {
  return <kbd className="pf-kbd">{children}</kbd>;
}

export default function PositionFinder({ reloadKey, onAddDocument }) {
  const { documents, error: documentsError, retry: retryDocuments } = useDocumentList(reloadKey);
  const [docId, setDocId] = useState(null);
  const bounds = usePositionBounds(docId);
  const [mode, setMode] = useState('page');
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [request, setRequest] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [showContext, setShowContext] = useState(false);
  // A word picked inside the shown line or sentence. Its tokens already carry
  // full positions, so moving within the unit needs no request. Tagged with
  // the result it belongs to, so a new result drops it without an effect.
  const [selection, setSelection] = useState({ result: null, order: null });
  const cellRefs = useRef({});

  const { result, error: requestError, isLoading } = usePosition(request);
  const error = localError ?? requestError;
  const tokens = result?.tokens ?? [];
  const target =
    (selection.result === result && tokens.find((t) => t.token_order === selection.order)) ||
    result?.target ||
    null;

  // Keep the inputs in step with a new result, so they always show what the
  // user would type to get back here. Local steps update them in selectToken.
  useEffect(() => {
    if (result) setFields(fieldsFor(result.mode, result.unit, result.target));
  }, [result]);

  // Point at the field that is out of range.
  useEffect(() => {
    if (error?.field) shake(cellRefs.current[ERROR_CELLS[error.field] ?? error.field]);
  }, [error]);

  const submit = () => {
    const [aLabel, bLabel] = POSITION_MODES[mode].labels;
    if (!docId) return setLocalError({ message: 'Choose a text first.', field: 'doc' });
    if (fields.a === '')
      return setLocalError({ message: `Enter a ${aLabel.toLowerCase()} number.`, field: 'a' });
    if (fields.b === '')
      return setLocalError({ message: `Enter a ${bLabel.toLowerCase()} number.`, field: 'b' });
    setLocalError(null);
    setRequest({
      docId: Number(docId),
      mode,
      a: fields.a,
      b: fields.b,
      word: fields.word === '' ? null : fields.word,
    });
  };

  // Selects a word: locally when it is in the shown unit, otherwise by
  // fetching its unit. While that fetch is in flight further steps are
  // ignored, so a held arrow key cannot keep aborting it; it pauses at the
  // unit boundary for one round trip and then carries on. `direction` slides
  // a newly fetched unit in from that side.
  const selectToken = (tokenOrder, direction) => {
    if (isLoading) return;
    setLocalError(null);
    const token = tokens.find((t) => t.token_order === tokenOrder);
    if (token) {
      setSelection({ result, order: tokenOrder });
      setFields(fieldsFor(result.mode, result.unit, token));
    } else {
      setRequest({ docId: result.doc_id, mode: result.mode, tokenOrder, direction });
    }
  };

  const first = tokens[0]?.token_order;
  const last = tokens[tokens.length - 1]?.token_order;
  const canPrevWord = target ? target.token_order > 1 : tokens.length > 0;
  const canNextWord = target ? target.token_order < result.total_words : tokens.length > 0;
  const canPrevUnit = first > 1;
  const canNextUnit = last < result?.total_words;

  const stepWord = (delta) => {
    if (delta < 0 && !canPrevWord) return false;
    if (delta > 0 && !canNextWord) return false;
    if (!target) selectToken(delta > 0 ? first : last);
    else selectToken(target.token_order + delta, delta > 0 ? 'forward' : 'back');
    return true;
  };

  const stepUnit = (delta) => {
    if (delta < 0 && !canPrevUnit) return false;
    if (delta > 0 && !canNextUnit) return false;
    selectToken(delta > 0 ? last + 1 : first - 1, delta > 0 ? 'forward' : 'back');
    return true;
  };

  // Arrow keys only claim the key press (no page scroll) when they move.
  const arrow = (move) => (event) => {
    if (result && move()) event.preventDefault();
  };
  useHotkeys([
    ['ArrowLeft', arrow(() => stepWord(-1)), { preventDefault: false }],
    ['ArrowRight', arrow(() => stepWord(1)), { preventDefault: false }],
    ['ArrowUp', arrow(() => stepUnit(-1)), { preventDefault: false }],
    ['ArrowDown', arrow(() => stepUnit(1)), { preventDefault: false }],
  ]);

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setLocalError(null);
    if (target) {
      // Same word, other coordinate system: the line becomes its sentence.
      setRequest({ docId: result.doc_id, mode: nextMode, tokenOrder: target.token_order });
    } else {
      setRequest(null);
      setFields(EMPTY_FIELDS);
    }
  };

  const changeDocument = (nextDocId) => {
    setDocId(nextDocId);
    setRequest(null);
    setLocalError(null);
    setFields(EMPTY_FIELDS);
  };

  // Pick the first text by default, and move off a text that was deleted.
  // Adjusting state while rendering (not in an effect) avoids a frame that
  // shows the old text's inputs.
  if (documents.length > 0 && !documents.some((doc) => String(doc.id) === docId)) {
    changeDocument(String(documents[0].id));
  }

  const fieldsMatchResult =
    result &&
    result.mode === mode &&
    coordsOf(mode, result.unit).join() === [fields.a, fields.b].join();
  const unitName = POSITION_MODES[result?.mode ?? mode].unit;
  const navigation = [
    [ChevronsLeft, `Previous ${unitName}`, '↑', canPrevUnit, () => stepUnit(-1)],
    [ChevronLeft, 'Previous word', '←', canPrevWord, () => stepWord(-1)],
    [ChevronRight, 'Next word', '→', canNextWord, () => stepWord(1)],
    [ChevronsRight, `Next ${unitName}`, '↓', canNextUnit, () => stepUnit(1)],
  ];

  return (
    <div>
      <div className="eyebrow reveal" style={{ '--i': 1, marginBottom: 16 }}>
        Look up a word by where it stands: page and line, or paragraph and sentence
      </div>

      <PositionForm
        documents={documents}
        documentsUnavailable={Boolean(documentsError)}
        docId={docId}
        onDocChange={changeDocument}
        mode={mode}
        onModeChange={changeMode}
        fields={fields}
        onFieldChange={(key, value) => {
          setLocalError(null);
          setFields((current) => ({ ...current, [key]: value }));
        }}
        bounds={bounds}
        wordMax={fieldsMatchResult ? tokens.length || undefined : undefined}
        isLoading={isLoading}
        onSubmit={submit}
        cellRefs={cellRefs}
      />

      {error && <ErrorBanner title="The search couldn't be run" error={error.message} />}
      {documentsError && (
        <ErrorBanner title="Couldn't load your texts" error={documentsError} onRetry={retryDocuments} />
      )}

      {!result && !documentsError && documents.length === 0 && (
        <div className="empty-panel reveal" style={{ '--i': 3 }}>
          <EmptyState
            icon={<span className="empty-glyph">¶</span>}
            title="No texts to search yet"
            description="Load a text first, then come back to look up its words by position."
          >
            {onAddDocument && (
              <Button variant="outline" color="dark" radius={0} onClick={onAddDocument}>
                Add a text
              </Button>
            )}
          </EmptyState>
        </div>
      )}

      {!result && documents.length > 0 && (
        <div className="empty-panel reveal" style={{ '--i': 3 }}>
          <EmptyState
            icon={<span className="empty-glyph">¶</span>}
            title="Pick a position, press Find"
            description={
              <>
                Leave <em>Word</em> empty to see the whole {POSITION_MODES[mode].unit}, then click
                any word, or step through the text with <Kbd>←</Kbd> <Kbd>→</Kbd>.
              </>
            }
          />
        </div>
      )}

      {result && (
        <section className="sheet pf-result" data-busy={isLoading || undefined}>
          <div className="pf-busy-bar" aria-hidden="true" />
          <div className="pf-result-head">
            <div>
              <div className="pf-unit-title display">{unitTitle(result)}</div>
              <div className="eyebrow" style={{ marginTop: 2 }}>
                {pluralize(tokens.length, 'word')}
                {!target && tokens.length > 0 && ' · click a word to select it'}
              </div>
            </div>
            <Group gap={4} wrap="nowrap">
              {navigation.map(([Icon, label, key, enabled, onClick]) => (
                <ActionIcon
                  key={label}
                  variant="subtle"
                  color="dark"
                  title={`${label} (${key})`}
                  aria-label={label}
                  disabled={!enabled}
                  onClick={onClick}
                >
                  <Icon size={17} />
                </ActionIcon>
              ))}
            </Group>
          </div>

          <WordStrip
            key={unitKey(result)}
            tokens={tokens}
            target={target}
            direction={request?.direction ?? 'none'}
            onSelect={selectToken}
          />

          {target && (
            <WordCard target={target} mode={result.mode} totalWords={result.total_words} />
          )}

          <div className="pf-result-foot">
            <span className="pf-hint">
              <Kbd>←</Kbd> <Kbd>→</Kbd> word · <Kbd>↑</Kbd> <Kbd>↓</Kbd> {unitName} · text is
              rebuilt from the word index (lowercase, no punctuation)
            </span>
            <Switch
              size="xs"
              color="dark"
              label="Surrounding lines"
              checked={showContext}
              disabled={!target}
              onChange={(event) => setShowContext(event.currentTarget.checked)}
            />
          </div>

          <Collapse in={showContext && Boolean(target)} transitionDuration={250}>
            {showContext && target && (
              <ContextLines docId={result.doc_id} target={target} pages={bounds?.pages} />
            )}
          </Collapse>
        </section>
      )}
    </div>
  );
}
