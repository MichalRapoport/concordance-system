import { api, getErrorMessage } from '../../services/api';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { ActionIcon, Badge, Group, Table, Text, TextInput, Tooltip } from '@mantine/core';
import { Search, X } from 'lucide-react';
import EmptyState from './EmptyState';
import ErrorBanner from './ErrorBanner';
import LoadingState from './LoadingState';
import PaginationControls from '../PaginationControls';

const PAGE_SIZE = 50;

export default function LexiconTable({ docId, reloadKey, onSelectWord }) {
  const [words, setWords]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [filter, setFilter]   = useState('');
  const [page, setPage]       = useState(0);
  const scrollRef             = useRef(null);

  const fetchWords = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = docId ? { doc_id: docId } : {};
      const { data } = await api.get('/words', { params });
      setWords(data.words ?? []);
      setPage(0);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load the words.'));
    } finally {
      setLoading(false);
    }
  }, [docId, reloadKey]); // re-fetches when a doc is uploaded

  useEffect(() => { fetchWords(); }, [fetchWords]);

  const visible = useMemo(
    () => (filter ? words.filter((w) => w.word_text.startsWith(filter.toLowerCase())) : words),
    [words, filter]
  );

  const pageCount = Math.ceil(visible.length / PAGE_SIZE);
  const pageStart = page * PAGE_SIZE;
  const pageWords = useMemo(
    () => visible.slice(pageStart, pageStart + PAGE_SIZE),
    [visible, pageStart]
  );

  // A new filter starts again from the first page (as does a reload, above).
  const changeFilter = (value) => {
    setFilter(value);
    setPage(0);
  };

  // Each new page or filter result starts at the top of the scroll region.
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [pageWords]);

  if (loading) return <LoadingState label="Loading word list…" />;

  if (error) return <ErrorBanner error={error} onRetry={fetchWords} />;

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
    <div className="sheet reveal fill-column" style={{ '--i': 2, padding: 0 }}>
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
                    <ActionIcon size="xs" variant="subtle" color="dark" onClick={() => changeFilter('')}>
                      <X size={12} />
                    </ActionIcon>
                  </Tooltip>
                )
                : null
            }
            value={filter}
            onChange={(e) => changeFilter(e.currentTarget.value)}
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
        <div ref={scrollRef} className="scroll-region" style={{ '--scroll-min': '220px' }}>
          <Table striped highlightOnHover withRowBorders={false} fz="sm" verticalSpacing={6} stickyHeader>
            <Table.Thead style={{ background: 'var(--surface)' }}>
              <Table.Tr>
                <Table.Th style={{ color: 'var(--ink-soft)' }}>Word</Table.Th>
                <Table.Th ta="right" style={{ color: 'var(--ink-soft)' }}>Length</Table.Th>
                <Table.Th ta="right" style={{ color: 'var(--ink-soft)' }}>Frequency</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {pageWords.map((w) => (
                <Table.Tr
                  key={w.word_id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectWord(w.word_text)}
                >
                  <Table.Td style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {w.word_text}
                  </Table.Td>
                  <Table.Td ta="right" style={{ fontFamily: 'var(--font-mono)', color: 'var(--ink-soft)' }}>
                    {w.char_length}
                  </Table.Td>
                  <Table.Td ta="right">
                    <Badge variant="light" color="gray" size="sm" style={{ fontFamily: 'var(--font-mono)' }}>
                      {w.frequency_count}
                    </Badge>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </div>
      )}

      <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)' }}>
        <Group justify="space-between" gap="sm">
          <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Click any word to view its positional index</span>
          {pageCount > 1 && (
            <Group gap="sm" wrap="nowrap">
              <Text size="xs" c="dimmed" style={{ fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                {(pageStart + 1).toLocaleString()}–{(pageStart + pageWords.length).toLocaleString()} of{' '}
                {visible.length.toLocaleString()}
              </Text>
              <PaginationControls index={page} total={pageCount} onChange={setPage} label="page" />
            </Group>
          )}
        </Group>
      </div>
    </div>
  );
}
