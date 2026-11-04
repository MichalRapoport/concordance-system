import { useMemo, useState } from 'react';
import { Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { Check, Plus, Search } from 'lucide-react';
import { useWords } from '../../hooks/useWords';
import { styles } from './SelectFromList.styles';

const MAX_RESULTS = 30;
const SEARCH_DEBOUNCE_MS = 200;

export default function SelectFromList({ groupWords, onAdd, onRemove }) {
  const [query, setQuery] = useState('');
  const [debouncedQuery] = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);
  const prefix = debouncedQuery.trim().toLowerCase();

  // The server matches the prefix with an index and returns at most MAX_RESULTS words.
  const { data, loading, error } = useWords({ prefix, limit: MAX_RESULTS, enabled: prefix !== '' });
  const results = data?.words ?? [];

  const addedIds = useMemo(() => new Set(groupWords.map((word) => word.word_id)), [groupWords]);
  const isTyping = query.trim().toLowerCase() !== prefix;

  return (
    <div>
      <div className="eyebrow" style={styles.selectFromListLabel}>Select from list</div>
      <TextInput
        placeholder="Type to search words…"
        size="sm"
        leftSection={<Search size={14} />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        mb={8}
      />
      {query.trim() && (
        <div className="sheet" style={styles.selectFromListResults}>
          {(loading || isTyping) && <div style={styles.selectWordMessage}>Searching…</div>}
          {!loading && !isTyping && error && <div style={styles.selectWordMessage}>{error}</div>}
          {!loading && !isTyping && !error && results.length === 0 && (
            <div style={styles.selectWordMessage}>No words starting with &ldquo;{query.trim()}&rdquo;</div>
          )}
          {!loading && !isTyping && results.map((word) => {
            const isAdded = addedIds.has(word.word_id);
            const toggle = () => (isAdded ? onRemove(word.word_id) : onAdd(word.word_text));

            return (
              <div
                key={word.word_id}
                className="pick-row pick-row--word"
                style={styles.selectWordRow(isAdded)}
                onClick={toggle}
              >
                <Text size="sm" style={styles.selectWordText(isAdded)}>
                  {word.word_text}
                </Text>
                {isAdded ? (
                  <Check size={14} color="var(--vermilion)" />
                ) : (
                  <Plus size={13} color="var(--ink-soft)" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
