import axios from 'axios';
import { useState, useEffect, useRef } from 'react';
import { Text, TextInput } from '@mantine/core';
import { Check, Plus, Search } from 'lucide-react';

export default function SelectFromList({ groupWords, onAdd, onRemove }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef(null);

  const addedIds = new Set(groupWords.map((w) => w.word_id));

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);

      return;
    }

    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await axios.get('/api/words');
        const matched = (data.words ?? []).filter((w) =>
          w.word_text.startsWith(query.trim().toLowerCase())
        );
        setResults(matched.slice(0, 30));
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(debounceRef.current);
  }, [query]);

  return (
    <div>
      <div className="eyebrow" style={{ marginBottom: 8 }}>Select from list</div>
      <TextInput
        placeholder="Type to search words…"
        size="sm"
        leftSection={<Search size={14} />}
        value={query}
        onChange={(e) => setQuery(e.currentTarget.value)}
        mb={8}
      />
      {query.trim() && (
        <div
          className="sheet"
          style={{ padding: 0, maxHeight: 220, overflowY: 'auto' }}
        >
          {loading && (
            <div style={{ padding: '10px 16px', color: 'var(--ink-soft)', fontSize: 13 }}>
              Searching…
            </div>
          )}
          {!loading && results.length === 0 && (
            <div style={{ padding: '10px 16px', color: 'var(--ink-soft)', fontSize: 13 }}>
              No words starting with "{query.trim()}"
            </div>
          )}
          {!loading && results.map((w) => {
            const already = addedIds.has(w.word_id);

            const toggle = () => already
              ? onRemove(w.word_id)
              : onAdd(w.word_text);

            return (
              <div
                key={w.word_id}
                onClick={toggle}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 14px',
                  borderBottom: '1px dashed var(--rule)',
                  cursor: 'pointer',
                  background: already ? 'rgba(195,57,26,0.06)' : undefined,
                  transition: 'background 150ms',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--vermilion-wash)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = already ? 'rgba(195,57,26,0.06)' : ''; }}
              >
                <Text
                  size="sm"
                  style={{ fontFamily: 'var(--font-mono)', color: already ? 'var(--ink-soft)' : 'var(--vermilion)', fontWeight: already ? 400 : 600 }}
                >
                  {w.word_text}
                </Text>
                {already ? (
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
