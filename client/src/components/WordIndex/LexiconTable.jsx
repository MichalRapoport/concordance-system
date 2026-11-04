import { useState, useEffect, useRef } from 'react';
import { ActionIcon, Badge, Group, Table, Text, TextInput, Tooltip } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { Search, X } from 'lucide-react';
import EmptyState from '../common/EmptyState';
import ErrorBanner from '../common/ErrorBanner';
import LoadingState from '../common/LoadingState';
import PaginationControls from '../PaginationControls';
import { useWords } from '../../hooks/useWords';
import { pluralize } from '../../utils/format';

const PAGE_SIZE = 50;
const FILTER_DEBOUNCE_MS = 250;

// The server pages and prefix-filters the list, so only PAGE_SIZE rows ever load.
export default function LexiconTable({ docId, reloadKey, onSelectWord }) {
  const [filter, setFilter] = useState('');
  const [debouncedFilter] = useDebouncedValue(filter, FILTER_DEBOUNCE_MS);
  const scrollRef = useRef(null);
  const prefix = debouncedFilter.trim().toLowerCase();

  // The page belongs to one (document, reload, prefix) view; any change of view
  // starts again from page 0 without an extra request for the stale page.
  const view = `${docId ?? ''}|${reloadKey}|${prefix}`;
  const [pageState, setPageState] = useState({ view, page: 0 });
  const page = pageState.view === view ? pageState.page : 0;
  const setPage = (nextPage) => setPageState({ view, page: nextPage });

  const { data, error, retry } = useWords({
    docId,
    prefix,
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    reloadKey,
  });

  const pageWords = data?.words ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.ceil(total / PAGE_SIZE);
  const pageStart = page * PAGE_SIZE;

  // Each new page or filter result starts at the top of the scroll region.
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); }, [data]);

  if (error) return <ErrorBanner error={error} onRetry={retry} />;

  // Only the first load replaces the table; later loads keep it (and the input's focus).
  if (!data) return <LoadingState label="Loading word list…" />;

  if (total === 0 && !prefix && !filter) {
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
            {pluralize(total, 'word')}
            {prefix ? ` starting with "${prefix}"` : ' total'}
          </Text>
        </Group>
      </div>

      {total === 0 ? (
        <EmptyState
          icon="🔍"
          title={`No words starting with "${prefix}"`}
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
        </div>
      )}

      <div style={{ padding: '8px 20px', borderTop: '1px dashed var(--rule)' }}>
        <Group justify="space-between" gap="sm">
          <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Click any word to view its positional index</span>
          {pageCount > 1 && (
            <Group gap="sm" wrap="nowrap">
              <Text size="xs" c="dimmed" style={{ fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                {(pageStart + 1).toLocaleString()}–{(pageStart + pageWords.length).toLocaleString()} of{' '}
                {total.toLocaleString()}
              </Text>
              <PaginationControls index={page} total={pageCount} onChange={setPage} label="page" />
            </Group>
          )}
        </Group>
      </div>
    </div>
  );
}
