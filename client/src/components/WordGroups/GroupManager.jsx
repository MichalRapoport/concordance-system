import { ActionIcon, Alert, Badge, Button, Group, Text, TextInput, Tooltip } from '@mantine/core';
import { AlertCircle, FolderOpen, Plus, Trash2, X } from 'lucide-react';
import { useGroups } from '../../hooks/useGroups';
import { pluralize } from '../../utils/format';
import SelectFromList from './SelectFromList';
import EmptyState from '../common/EmptyState';
import ErrorBanner from '../common/ErrorBanner';
import LoadingState from '../common/LoadingState';
import { styles } from './GroupManager.styles';
import { styles as iconStyles } from '../common/actionIconStyles';

export default function GroupManager() {
  const { groups, loading, error, selectedId, selected, creating, newName, createError, saving, mutationError, actions } =
    useGroups();

  if (loading && groups.length === 0) return <LoadingState label="Loading word groups…" />;
  if (error) return <ErrorBanner error={error} onRetry={actions.reload} />;

  return (
    <div style={styles.groupManager(!!selected)}>
      {mutationError && (
        <Alert
          color="vermilion"
          variant="outline"
          icon={<AlertCircle size={16} />}
          withCloseButton
          onClose={actions.clearMutationError}
          style={{ gridColumn: '1 / -1', marginBottom: 8 }}
        >
          {mutationError}
        </Alert>
      )}
      <div className="sheet" style={styles.groupListPanel}>
        <div style={styles.groupPanelHeader}>
          <span className="eyebrow">Groups</span>
          <Tooltip label="New group">
            <ActionIcon
              {...iconStyles.addAction}
              onClick={actions.openCreateForm}
            >
              <Plus size={14} />
            </ActionIcon>
          </Tooltip>
        </div>

        {creating && (
          <div style={styles.groupCreateForm}>
            <TextInput
              placeholder="Group name…"
              size="xs"
              value={newName}
              autoFocus
              error={createError}
              onChange={(event) => actions.setNewName(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') actions.create();
                if (event.key === 'Escape') actions.closeCreateForm();
              }}
              mb={createError ? 4 : 6}
            />
            <Group gap="xs">
              <Button size="xs" loading={saving} disabled={!newName.trim()} onClick={actions.create}>
                Save
              </Button>
              <Button size="xs" variant="subtle" color="dark" onClick={actions.closeCreateForm}>
                Cancel
              </Button>
            </Group>
          </div>
        )}

        {groups.length === 0 && !creating && (
          <EmptyState
            icon={<FolderOpen size={28} strokeWidth={1.5} />}
            title="No groups yet"
            description="Create a group to start collecting words"
          />
        )}

        {groups.map((group) => (
          <div
            key={group.id}
            className="pick-row"
            style={styles.groupRow(group.id === selectedId)}
            onClick={() => actions.select(group.id)}
          >
            <div style={styles.groupRowName}>
              <Text size="sm" style={styles.groupRowTitle(group.id === selectedId)}>
                {group.group_name}
              </Text>
              <Text size="xs" c="dimmed" style={styles.groupRowCount}>
                {pluralize(group.words.length, 'word')}
              </Text>
            </div>
            <Tooltip label="Delete group">
              <ActionIcon
                {...iconStyles.deleteAction}
                onClick={(event) => { event.stopPropagation(); actions.remove(group.id); }}
              >
                <Trash2 size={13} />
              </ActionIcon>
            </Tooltip>
          </div>
        ))}
      </div>

      {selected && (
        <div style={styles.groupDetail}>
          <div className="sheet reveal" style={{ ...styles.detailPanel, '--i': 1 }}>
            <div className="eyebrow" style={styles.groupDetailLabel}>Selected group</div>
            <div className="display" style={styles.groupDetailTitle}>{selected.group_name}</div>

            {selected.words.length === 0 ? (
              <Text size="sm" c="dimmed" style={styles.groupDetailEmpty}>
                No words yet — add some below.
              </Text>
            ) : (
              <div style={styles.groupWordList}>
                {selected.words.map((word) => (
                  <Badge
                    key={word.word_id}
                    variant="outline"
                    color="dark"
                    size="md"
                    style={styles.groupWordBadge}
                    rightSection={
                      <ActionIcon {...iconStyles.removeWord} onClick={() => actions.removeWord(word.word_id)}>
                        <X size={10} />
                      </ActionIcon>
                    }
                  >
                    {word.word_text}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="sheet reveal" style={{ ...styles.detailPanel, '--i': 2 }}>
            <SelectFromList groupWords={selected.words} onAdd={actions.addWord} onRemove={actions.removeWord} />
          </div>
        </div>
      )}
    </div>
  );
}
