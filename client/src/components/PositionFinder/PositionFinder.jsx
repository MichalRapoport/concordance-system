import { useEffect, useRef, useState } from 'react';
import { ActionIcon, Button, Collapse, Group, Switch } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { AlertCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { useDocumentList } from '../../hooks/useDocumentList';
import { usePosition, usePositionBounds } from '../../hooks/usePosition';
import PositionForm from './PositionForm';
import { POSITION_MODES, coordsOf } from '../../search/positionModes';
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
  const coords = coordsOf(result.mode, result.unit);
  return POSITION_MODES[result.mode].labels.map((label, i) => `${label} ${coords[i]}`).join(' · ');
}

function unitKey(result) {
  return [result.doc_id, result.mode, ...coordsOf(result.mode, result.unit)].join(':');
}

function Kbd({ children }) {
  return <kbd className="pf-kbd">{children}</kbd>;
}

export default function PositionFinder({ reloadKey, onAddDocument }) {
  const { documents, error: documentsError } = useDocumentList(reloadKey);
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

  // Pick the first text by default, and drop a text that has been deleted.
  useEffect(() => {
    if (documents.length === 0) return;
    if (!docId || !documents.some((doc) => String(doc.id) === docId)) {
      setDocId(String(documents[0].id));
      setRequest(null);
      setLocalError(null);
      setFields(EMPTY_FIELDS);
    }
  }, [documents, docId]);

  // Keep the inputs in step with what is shown, so stepping word by word
  // updates the coordinates the user would type to get back here.
  useEffect(() => {
    if (!result) return;
    const [a, b] = coordsOf(result.mode, target ?? result.unit);
    setFields({ a, b, word: target ? target[POSITION_MODES[result.mode].wordKey] : '' });
  }, [result, target]);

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
      direction: 'none',
    });
  };

  // Selects a word: locally when it is in the shown unit, otherwise by
  // fetching its unit. While that fetch is in flight further steps are
  // ignored, so a held arrow key cannot keep aborting it; it pauses at the
  // unit boundary for one round trip and then carries on.
  const selectToken = (tokenOrder, direction = 'none') => {
    if (isLoading) return;
    setLocalError(null);
    if (tokens.some((t) => t.token_order === tokenOrder)) {
      setSelection({ result, order: tokenOrder });
    } else {
      setRequest({ docId: result.doc_id, mode: result.mode, tokenOrder, direction });
    }
  };

  const first = tokens[0]?.token_order;
  const last = tokens[tokens.length - 1]?.token_order;
  const canPrevWord = target ? target.token_order > 1 : tokens.length > 0;
  const canNextWord = target ? target.token_order < result.total_words : tokens.length > 0;
  const canPrevUnit = tokens.length > 0 && first > 1;
  const canNextUnit = tokens.length > 0 && last < (result?.total_words ?? 0);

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
      setRequest({
        docId: result.doc_id,
        mode: nextMode,
        tokenOrder: target.token_order,
        direction: 'none',
      });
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

  const fieldsMatchResult =
    result &&
    result.mode === mode &&
    coordsOf(mode, result.unit).join() === [fields.a, fields.b].join();
  const unitName = POSITION_MODES[result?.mode ?? mode].unit;

  return (
    <div>
      <div className="eyebrow reveal" style={{ '--i': 1, marginBottom: 16 }}>
        Look up a word by where it stands: page and line, or paragraph and sentence
      </div>

      <PositionForm
        documents={documents}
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

      {error && (
        <div className="pf-error" role="alert" key={`${error.field}:${error.message}`}>
          <AlertCircle size={15} />
          {error.message}
        </div>
      )}

      {documentsError && (
        <div className="pf-error" role="alert">
          <AlertCircle size={15} />
          {documentsError}
        </div>
      )}

      {!result && !documentsError && documents.length === 0 && (
        <div className="pf-empty reveal" style={{ '--i': 3 }}>
          <div className="pf-empty-glyph">¶</div>
          <div className="display" style={{ fontSize: '1.4rem' }}>
            No texts to search yet
          </div>
          <p>Load a text first, then come back to look up its words by position.</p>
          {onAddDocument && (
            <Button variant="outline" color="dark" radius={0} onClick={onAddDocument}>
              Add a text
            </Button>
          )}
        </div>
      )}

      {!result && documents.length > 0 && (
        <div className="pf-empty reveal" style={{ '--i': 3 }}>
          <div className="pf-empty-glyph">¶</div>
          <div className="display" style={{ fontSize: '1.4rem' }}>
            Pick a position, press Find
          </div>
          <p>
            Leave <em>Word</em> empty to see the whole {POSITION_MODES[mode].unit}, then click any
            word, or step through the text with <Kbd>←</Kbd> <Kbd>→</Kbd>.
          </p>
        </div>
      )}

      {result && (
        <section className="sheet pf-result" data-busy={isLoading || undefined}>
          <div className="pf-busy-bar" aria-hidden="true" />
          <div className="pf-result-head">
            <div>
              <div className="pf-unit-title display">{unitTitle(result)}</div>
              <div className="eyebrow" style={{ marginTop: 2 }}>
                {tokens.length} {tokens.length === 1 ? 'word' : 'words'}
                {!target && tokens.length > 0 && ' · click a word to select it'}
              </div>
            </div>
            <Group gap={4} wrap="nowrap">
              <ActionIcon
                variant="subtle"
                color="dark"
                title={`Previous ${unitName} (↑)`}
                aria-label={`Previous ${unitName}`}
                disabled={!canPrevUnit}
                onClick={() => stepUnit(-1)}
              >
                <ChevronsLeft size={17} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="dark"
                title="Previous word (←)"
                aria-label="Previous word"
                disabled={!canPrevWord}
                onClick={() => stepWord(-1)}
              >
                <ChevronLeft size={17} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="dark"
                title="Next word (→)"
                aria-label="Next word"
                disabled={!canNextWord}
                onClick={() => stepWord(1)}
              >
                <ChevronRight size={17} />
              </ActionIcon>
              <ActionIcon
                variant="subtle"
                color="dark"
                title={`Next ${unitName} (↓)`}
                aria-label={`Next ${unitName}`}
                disabled={!canNextUnit}
                onClick={() => stepUnit(1)}
              >
                <ChevronsRight size={17} />
              </ActionIcon>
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
              <ContextLines
                docId={result.doc_id}
                tokenOrder={target.token_order}
                pages={bounds?.pages}
              />
            )}
          </Collapse>
        </section>
      )}
    </div>
  );
}
