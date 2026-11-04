import axios from 'axios';
import { useState, useEffect, useMemo } from 'react';
import { Text, TextInput } from '@mantine/core';
import { Check, Plus, Search } from 'lucide-react';
import { styles } from './SelectFromList.styles';

const MAX_RESULTS = 30;

export default function SelectFromList({ groupWords, onAdd, onRemove }) {
  const [query, setQuery] = useState('');
  const [allWords, setAllWords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hoveredWordId, setHoveredWordId] = useState(null);

  const addedIds = new Set(groupWords.map((word) => word.word_id));

  // The corpus word list is fetched once; each keystroke only filters it locally.
  useEffect(() => {
    const controller = new AbortController();
    axios
      .get('/api/words', { signal: controller.signal })
      .then(({ data }) => setAllWords(data.words ?? []))
      .catch((err) => {
        if (!axios.isCancel(err)) setAllWords([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const prefix = query.trim().toLowerCase();
  const results = useMemo(
    () => (prefix ? allWords.filter((word) => word.word_text.startsWith(prefix)).slice(0, MAX_RESULTS) : []),
    [allWords, prefix]
  );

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
          {loading && (
            <div style={styles.selectWordMessage}>Searching…</div>
          )}
          {!loading && results.length === 0 && (
            <div style={styles.selectWordMessage}>No words starting with &ldquo;{query.trim()}&rdquo;</div>
          )}
          {!loading && results.map((word) => {
            const isAdded = addedIds.has(word.word_id);
            const toggle = () => isAdded ? onRemove(word.word_id) : onAdd(word.word_text);

            return (
              <div
                key={word.word_id}
                style={styles.selectWordRow(isAdded, hoveredWordId === word.word_id)}
                onMouseEnter={() => setHoveredWordId(word.word_id)}
                onMouseLeave={() => setHoveredWordId(null)}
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
