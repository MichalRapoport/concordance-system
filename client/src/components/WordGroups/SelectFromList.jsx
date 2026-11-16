import { api, isCancel } from '../../services/api';
import { useState, useEffect, useRef } from 'react';
import { Text, TextInput } from '@mantine/core';
import { Check, Plus, Search } from 'lucide-react';
import { styles } from './SelectFromList.styles';

export default function SelectFromList({ groupWords, onAdd, onRemove }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hoveredWordId, setHoveredWordId] = useState(null);
  const debounceRef = useRef(null);

  const addedIds = new Set(groupWords.map((word) => word.word_id));

  const abortRef = useRef(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      api
        .get('/words', { signal: controller.signal })
        .then(({ data }) => {
          const matched = (data.words ?? []).filter((word) =>
            word.word_text.startsWith(query.trim().toLowerCase())
          );
          setResults(matched.slice(0, 30));
        })
        .catch((err) => {
          if (!isCancel(err)) setResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 200);

    return () => {
      clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, [query]);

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
            <div style={styles.selectWordMessage}>No words starting with "{query.trim()}"</div>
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
