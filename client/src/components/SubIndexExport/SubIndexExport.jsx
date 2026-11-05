import { useEffect, useMemo, useState } from 'react';
import { Button, Select, TextInput } from '@mantine/core';
import { Download } from 'lucide-react';
import { fetchGroupIndex, fetchGroups } from '../../api/groups';
import { getErrorMessage } from '../../api/documents';
import { useRequest } from '../../hooks/useRequest';
import { pluralize } from '../../utils/format';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import { defaultFileName, downloadText, formatSubIndex, toFileName } from './subIndexFile';
import './SubIndexExport.css';

const GLYPH = <span className="empty-glyph">↧</span>;

export default function SubIndexExport({ onManageGroups }) {
  const [groups, setGroups] = useState(null); // null = still loading
  const [groupsError, setGroupsError] = useState(null);
  const [groupId, setGroupId] = useState(null);
  const [fileName, setFileName] = useState('');
  const [nameEdited, setNameEdited] = useState(false);

  useEffect(() => {
    let active = true;
    fetchGroups()
      .then((loaded) => active && setGroups(loaded))
      .catch((error) => {
        if (!active) return;
        setGroups([]);
        setGroupsError(getErrorMessage(error, 'Failed to load word groups.'));
      });
    return () => {
      active = false;
    };
  }, []);

  const request = useMemo(() => (groupId ? { groupId: Number(groupId) } : null), [groupId]);
  const { result, error, isLoading } = useRequest(
    fetchGroupIndex,
    request,
    'Failed to build the group index.'
  );

  const groupOptions = useMemo(
    () =>
      (groups ?? []).map((group) => ({
        value: String(group.id),
        label: `${group.group_name} (${pluralize(group.words.length, 'word')})`,
      })),
    [groups]
  );

  // The file is built from what the server sent for the selected group only,
  // so a result still showing from the previous group is never exported.
  const index = result && String(result.group.id) === groupId ? result : null;
  const text = useMemo(() => (index ? formatSubIndex(index) : ''), [index]);
  const total = index ? index.words.reduce((sum, word) => sum + word.occurrences.length, 0) : 0;
  const finalName = toFileName(fileName);

  const changeGroup = (value) => {
    setGroupId(value);
    // Suggest a name from the group until the user types their own.
    if (!nameEdited) {
      const group = groups.find((g) => String(g.id) === value);
      setFileName(group ? defaultFileName(group.group_name) : '');
    }
  };

  const canExport = Boolean(index && index.words.length > 0 && finalName && !isLoading);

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
              placeholder={groups === null ? 'Loading…' : 'Choose a group'}
              data={groupOptions}
              value={groupId}
              onChange={changeGroup}
              searchable
              nothingFoundMessage="No matching group"
              disabled={!groups || groups.length === 0}
            />
          </div>
          <div className="filter-cell">
            <TextInput
              label="File name"
              variant="unstyled"
              placeholder="e.g. colors-index"
              value={fileName}
              onChange={(event) => {
                setFileName(event.currentTarget.value);
                setNameEdited(true);
              }}
              rightSection={<span className="sx-ext">.txt</span>}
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

      {groupsError && <ErrorBanner error={groupsError} />}
      {error && <ErrorBanner error={error.message} />}
      {fileName.trim() !== '' && !finalName && (
        <ErrorBanner error="That file name has no usable characters. Use letters or numbers." />
      )}

      {!index && !groupsError && !error && (
        <div className="empty-panel reveal" style={{ '--i': 3 }}>
          {groups?.length === 0 ? (
            <EmptyState
              icon={GLYPH}
              title="No word groups yet"
              description="Make a word group first, then come back to export its index."
            >
              {onManageGroups && (
                <Button variant="outline" color="dark" radius={0} onClick={onManageGroups}>
                  Go to word groups
                </Button>
              )}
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
        <section className="sheet sx-result" data-busy={isLoading || undefined}>
          <div className="sx-head">
            <div style={{ minWidth: 0 }}>
              <div className="sx-title display">{index.group.group_name}</div>
              <div className="eyebrow" style={{ marginTop: 2 }}>
                {pluralize(index.words.length, 'word')} · {pluralize(total, 'occurrence')}
              </div>
            </div>
            {finalName && <div className="sx-filename">{finalName}</div>}
          </div>

          {index.words.length === 0 ? (
            <EmptyState
              icon={GLYPH}
              title="This group has no words"
              description="Add words to it in Word groups, then export it."
            >
              {onManageGroups && (
                <Button variant="outline" color="dark" radius={0} onClick={onManageGroups}>
                  Go to word groups
                </Button>
              )}
            </EmptyState>
          ) : (
            <pre className="sx-preview">{text}</pre>
          )}
        </section>
      )}
    </div>
  );
}
