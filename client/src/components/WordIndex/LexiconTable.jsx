import axios from 'axios';
import { useState, useEffect, useCallback } from 'react';
import { ActionIcon, Badge, Button, Group, Table, Text, TextInput, Tooltip } from '@mantine/core';
import { Search, X } from 'lucide-react';
import EmptyState from './EmptyState';

export default function LexiconTable({ docId, reloadKey, onSelectWord }) {
  const [words, setWords]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [filter, setFilter]   = useState('');

  const fetchWords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = docId ? { doc_id: docId } : {};
      const { data } = await axios.get('/api/words', { params });
      setWords(data.words ?? []);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, [docId, reloadKey]); // re-fetches when a doc is uploaded

  useEffect(() => { fetchWords(); }, [fetchWords]);

  const visible = filter
    ? words.filter((w) => w.word_text.startsWith(filter.toLowerCase()))
    : words;

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '56px 16px', color: 'var(--ink-soft)' }}>
        <div className="eyebrow">Loading word list…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: 16, border: '1px solid var(--vermilion)', background: 'var(--vermilion-wash)' }}>
        <div style={{ fontSize: 14, color: 'var(--vermilion)', marginBottom: 8 }}>
          Failed to load words: {error}
        </div>
        <Button size="xs" variant="outline" color="red" onClick={fetchWords}>Retry</Button>
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <EmptyState
        icon="📚"
        title="No words in corpus yet"
        description="Add a text in section II to start exploring its vocabulary"
      />
    );
  }

  return (
    <div className="sheet reveal" style={{ '--i': 2, padding: 0 }}>
      <div style={{ padding: '16px 20px', borderBottom: '1px dashed var(--rule)' }}>
        <Group gap="sm" wrap="nowrap">
          <TextInput
            placeholder="Filter by prefix…"
            size="sm"
            leftSection={<Search size={14} />}
            rightSection={
              filter
                ? (
                  <Tooltip label="Clear">
                    <ActionIcon size="xs" variant="subtle" color="dark" onClick={() => setFilter('')}>
                      <X size={12} />
                    </ActionIcon>
                  </Tooltip>
                )
                : null
            }
            value={filter}
            onChange={(e) => setFilter(e.currentTarget.value)}
            style={{ maxWidth: 240 }}
          />
          <Text size="sm" c="dimmed" style={{ marginLeft: 'auto', whiteSpace: 'nowrap' }}>
            {visible.length.toLocaleString()} {visible.length !== 1 ? 'words' : 'word'}
            {filter ? ` starting with "${filter}"` : ' total'}
          </Text>
        </Group>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon="🔍"
          title={`No words starting with "${filter}"`}
          description="Try a shorter prefix or clear the filter"
        />
      ) : (
        <Table striped highlightOnHover withRowBorders={false} fz="sm">
          <Table.Thead style={{ background: 'var(--surface)' }}>
            <Table.Tr>
              <Table.Th style={{ color: 'var(--ink-soft)' }}>Word</Table.Th>
              <Table.Th ta="right" style={{ color: 'var(--ink-soft)' }}>Length</Table.Th>
              <Table.Th ta="right" style={{ color: 'var(--ink-soft)' }}>Frequency</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {visible.map((w) => (
              <Table.Tr
                key={w.word_id}
                style={{ cursor: 'pointer' }}
                onClick={() => onSelectWord(w.word_text)}
              >
                <Table.Td style={{ color: 'var(--vermilion)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                  {w.word_text}
                </Table.Td>
                <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-soft)' }}>
                  {w.char_length}
                </Table.Td>
                <Table.Td ta="right">
                  <Badge variant="outline" color="dark" size="sm" style={{ fontFamily: 'var(--font-mono)' }}>
                    {w.frequency_count}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)', textAlign: 'right' }}>
        <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Click any word to view its positional index</span>
      </div>
    </div>
  );
}
