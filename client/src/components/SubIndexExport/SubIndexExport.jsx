import { useMemo, useState } from 'react';
import { Button, Select, TextInput } from '@mantine/core';
import { Download } from 'lucide-react';
import { fetchGroupIndex, fetchGroups } from '../../api/groups';
import { useRequest } from '../../hooks/useRequest';
import { pluralize } from '../../utils/format';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import { downloadText } from '../../utils/download';
import { countOccurrences, defaultFileName, formatSubIndex, toFileName } from './subIndexFile';
import './SubIndexExport.css';

const GLYPH = <span className="empty-glyph">↧</span>;
const LOAD_ONCE = {};

export default function SubIndexExport({ onManageGroups }) {
  const { result: groups, error: groupsError, retry: retryGroups } = useRequest(
    fetchGroups,
    LOAD_ONCE,
    "The word groups couldn't be loaded."
  );
  const [groupId, setGroupId] = useState(null);
  const [fileName, setFileName] = useState(''); // what the user typed

  const request = useMemo(() => (groupId ? { groupId: Number(groupId) } : null), [groupId]);
  const { result, error, isLoading } = useRequest(
    fetchGroupIndex,
    request,
    'Failed to build the group index.'
  );

  const groupOptions = (groups ?? []).map((group) => ({
    value: String(group.id),
    label: `${group.group_name} (${pluralize(group.words.length, 'word')})`,
  }));

  // Until the user types a name, the file is named after the group.
  const group = groups?.find((g) => String(g.id) === groupId);
  const suggestedName = group ? defaultFileName(group.group_name) : '';
  const finalName = toFileName(fileName || suggestedName);

  // Only the selected group's index, never one still showing from the previous group.
  const index = result && String(result.group.id) === groupId ? result : null;
  const text = useMemo(() => (index ? formatSubIndex(index) : ''), [index]);
  const canExport = Boolean(index?.words.length && finalName);

  const goToGroups = (
    <Button variant="outline" color="dark" radius={0} onClick={onManageGroups}>
      Go to word groups
    </Button>
  );

  return (
    <div>
      <div className="eyebrow reveal" style={{ '--i': 1, marginBottom: 16 }}>
        Build an index of only one group’s words, and save it as a text file
      </div>

      <form
        className="sheet reveal"
        style={{ '--i': 2 }}
        onSubmit={(event) => {
          event.preventDefault();
          if (canExport) downloadText(text, finalName);
        }}
      >
        <div className="filter-strip sx-strip">
          <div className="filter-cell">
            <Select
              label="Word group"
              variant="unstyled"
              placeholder={groupsError ? "Couldn't load the groups" : groups ? 'Choose a group' : 'Loading…'}
              data={groupOptions}
              value={groupId}
              onChange={setGroupId}
              searchable
              nothingFoundMessage="No matching group"
              disabled={groupOptions.length === 0}
            />
          </div>
          <div className="filter-cell">
            <TextInput
              label="File name"
              variant="unstyled"
              placeholder={suggestedName || 'e.g. colors-index'}
              value={fileName}
              onChange={(event) => setFileName(event.currentTarget.value)}
              rightSection={<span className="sx-mono">.txt</span>}
              rightSectionWidth={40}
            />
          </div>
          <div className="filter-actions">
            <Button
              type="submit"
              color="dark"
              radius={0}
              disabled={!canExport}
              leftSection={<Download size={15} />}
            >
              Export
            </Button>
          </div>
        </div>
      </form>

      {groupsError && (
        <ErrorBanner title="Couldn't load your word groups" error={groupsError.message} onRetry={retryGroups} />
      )}
      {error && <ErrorBanner title="The sub-index couldn't be built" error={error.message} />}
      {fileName.trim() !== '' && !toFileName(fileName) && (
        <ErrorBanner compact title="Choose another file name" error="That name has no usable characters. Use letters or numbers." />
      )}

      {!index && !groupsError && !error && (
        <div className="empty-panel reveal" style={{ '--i': 3 }}>
          {groups?.length === 0 ? (
            <EmptyState
              icon={GLYPH}
              title="No word groups yet"
              description="Make a word group first, then come back to export its index."
            >
              {goToGroups}
            </EmptyState>
          ) : (
            <EmptyState
              icon={GLYPH}
              title={isLoading ? 'Building the index…' : 'Choose a group'}
              description="You will see the index here before you save it."
            />
          )}
        </div>
      )}

      {index && (
        <section className="sheet sx-result">
          <div className="sx-head">
            <div style={{ minWidth: 0 }}>
              <div className="sx-title display">{index.group.group_name}</div>
              <div className="eyebrow" style={{ marginTop: 2 }}>
                {pluralize(index.words.length, 'word')} ·{' '}
                {pluralize(countOccurrences(index.words), 'occurrence')}
              </div>
            </div>
            {finalName && <div className="sx-mono">{finalName}</div>}
          </div>

          {index.words.length === 0 ? (
            <EmptyState
              icon={GLYPH}
              title="This group has no words"
              description="Add words to it in Word groups, then export it."
            >
              {goToGroups}
            </EmptyState>
          ) : (
            <pre className="sx-preview">{text}</pre>
          )}
        </section>
      )}
    </div>
  );
}
