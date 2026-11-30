import { useReducer, useEffect, useCallback } from 'react';
import { ActionIcon, Badge, Button, Group, Text, TextInput, Tooltip } from '@mantine/core';
import { FolderOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { fetchGroups, createGroup, renameGroup, deleteGroup, addWordToGroup, removeWordFromGroup } from '../../api/groups';
import SelectFromList from './SelectFromList';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import LoadingState from '../WordIndex/LoadingState';
import { styles } from './GroupManager.styles';
import { styles as iconStyles } from '../actionIconStyles';
import { getErrorMessage } from '../../services/api';
import { confirmDanger, notifyError, notifySuccess } from '../../services/feedback';

const initialState = {
  groups: [],
  loading: false,
  error: null,
  selectedId: null,
  creating: false,
  newName: '',
  createError: null,
  saving: false,
  renamingId: null,
  renameName: '',
  renameError: null,
  renameSaving: false,
};

function reducer(state, action) {
  switch (action.type) {
    case 'FETCH_START':
      return { ...state, loading: true, error: null };
    case 'FETCH_SUCCESS':
      return { ...state, loading: false, groups: action.groups };
    case 'FETCH_ERROR':
      return { ...state, loading: false, error: action.error };
    case 'SELECT_GROUP':
      return { ...state, selectedId: action.id, renamingId: null, renameName: '', renameError: null };
    case 'OPEN_CREATE_FORM':
      return { ...state, creating: true, newName: '', createError: null };
    case 'CLOSE_CREATE_FORM':
      return { ...state, creating: false };
    case 'SET_NEW_NAME':
      return { ...state, newName: action.name, createError: null };
    case 'SAVE_START':
      return { ...state, saving: true, createError: null };
    case 'SAVE_SUCCESS':
      return { ...state, saving: false, creating: false, newName: '', selectedId: action.selectedId };
    case 'SAVE_ERROR':
      return { ...state, saving: false, createError: action.error };
    case 'OPEN_RENAME_FORM':
      return { ...state, renamingId: action.id, selectedId: action.id, renameName: action.name, renameError: null };
    case 'CLOSE_RENAME_FORM':
      return { ...state, renamingId: null, renameName: '', renameError: null };
    case 'SET_RENAME_NAME':
      return { ...state, renameName: action.name, renameError: null };
    case 'RENAME_START':
      return { ...state, renameSaving: true, renameError: null };
    case 'RENAME_SUCCESS':
      return { ...state, renameSaving: false, renamingId: null, renameName: '' };
    case 'RENAME_ERROR':
      return { ...state, renameSaving: false, renameError: action.error };
    default:
      return state;
  }
}

export default function GroupManager() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { groups, loading, error, selectedId, creating, newName, createError, saving, renamingId, renameName, renameError, renameSaving } = state;

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START' });
    try {
      const loadedGroups = await fetchGroups();
      dispatch({ type: 'FETCH_SUCCESS', groups: loadedGroups });
    } catch (fetchError) {
      dispatch({ type: 'FETCH_ERROR', error: getErrorMessage(fetchError, "The word groups couldn't be loaded.") });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const selected = groups.find((group) => group.id === selectedId) ?? null;

  async function handleCreate() {
    const name = newName.trim();
    if (!name) return;
    dispatch({ type: 'SAVE_START' });
    try {
      const group = await createGroup(name);
      await load();
      dispatch({ type: 'SAVE_SUCCESS', selectedId: group.id });
    } catch (saveError) {
      dispatch({
        type: 'SAVE_ERROR',
        error: saveError.response?.status === 409
          ? 'A group with that name already exists'
          : getErrorMessage(saveError, "The group wasn't created. Try again."),
      });
    }
  }

  async function handleDelete(group) {
    const confirmed = await confirmDanger({
      title: `Delete "${group.group_name}"?`,
      message: 'The group and its word list are removed. The words stay in the index.',
      confirmLabel: 'Delete group',
    });
    if (!confirmed) return;
    try {
      await deleteGroup(group.id);
      if (selectedId === group.id) dispatch({ type: 'SELECT_GROUP', id: null });
      await load();
      notifySuccess('Group deleted', `"${group.group_name}" was removed.`);
    } catch (deleteError) {
      notifyError("Couldn't delete the group", deleteError, 'The group was not deleted. Try again.');
    }
  }

  async function handleAddWord(wordText) {
    try {
      await addWordToGroup(selectedId, wordText);
      await load();
    } catch (addError) {
      notifyError(`Couldn't add "${wordText}"`, addError, 'The word was not added. Try again.');
    }
  }

  async function handleRename() {
    const name = renameName.trim();
    if (!name) return;
    dispatch({ type: 'RENAME_START' });
    try {
      await renameGroup(renamingId, name);
      await load();
      dispatch({ type: 'RENAME_SUCCESS' });
    } catch (renameErr) {
      dispatch({
        type: 'RENAME_ERROR',
        error: renameErr.response?.status === 409
          ? 'A group with that name already exists'
          : getErrorMessage(renameErr, "The group wasn't renamed. Try again."),
      });
    }
  }

  async function handleRemoveWord(wordId) {
    try {
      await removeWordFromGroup(selectedId, wordId);
      await load();
    } catch (removeError) {
      notifyError("Couldn't remove the word", removeError, 'The word is still in the group. Try again.');
    }
  }

  if (loading && groups.length === 0) return <LoadingState label="Loading word groups…" />;
  if (error) return <ErrorBanner title="Couldn't load your word groups" error={error} onRetry={load} />;

  return (
    <div style={styles.groupManager(!!selected)}>
      <div className="sheet" style={styles.groupListPanel}>
        <div style={styles.groupPanelHeader}>
          <span className="eyebrow">Groups</span>
          <Tooltip label="New group">
            <ActionIcon
              {...iconStyles.addAction}
              aria-label="New group"
              onClick={() => dispatch({ type: 'OPEN_CREATE_FORM' })}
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
              onChange={(event) => dispatch({ type: 'SET_NEW_NAME', name: event.currentTarget.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter') handleCreate();
                if (event.key === 'Escape') dispatch({ type: 'CLOSE_CREATE_FORM' });
              }}
              mb={createError ? 4 : 6}
            />
            <Group gap="xs">
              <Button size="xs" loading={saving} disabled={!newName.trim()} onClick={handleCreate}>
                Save
              </Button>
              <Button size="xs" variant="subtle" color="dark" onClick={() => dispatch({ type: 'CLOSE_CREATE_FORM' })}>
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
          renamingId === group.id ? (
            <div key={group.id} style={styles.groupCreateForm}>
              <TextInput
                placeholder="Group name…"
                size="xs"
                value={renameName}
                autoFocus
                error={renameError}
                onChange={(event) => dispatch({ type: 'SET_RENAME_NAME', name: event.currentTarget.value })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleRename();
                  if (event.key === 'Escape') dispatch({ type: 'CLOSE_RENAME_FORM' });
                }}
                mb={renameError ? 4 : 6}
              />
              <Group gap="xs">
                <Button size="xs" loading={renameSaving} disabled={!renameName.trim()} onClick={handleRename}>
                  Save
                </Button>
                <Button size="xs" variant="subtle" color="dark" onClick={() => dispatch({ type: 'CLOSE_RENAME_FORM' })}>
                  Cancel
                </Button>
              </Group>
            </div>
          ) : (
            <div
              key={group.id}
              className="pick-row"
              style={styles.groupRow(group.id === selectedId)}
              onClick={() => dispatch({ type: 'SELECT_GROUP', id: group.id })}
            >
              <div style={styles.groupRowName}>
                <Text size="sm" style={styles.groupRowTitle(group.id === selectedId)}>
                  {group.group_name}
                </Text>
                <Text size="xs" c="dimmed" style={styles.groupRowCount}>
                  {group.words.length} {group.words.length === 1 ? 'word' : 'words'}
                </Text>
              </div>
              <Group gap={4} wrap="nowrap">
                <Tooltip label="Rename group">
                  <ActionIcon
                    {...iconStyles.editAction}
                    aria-label="Rename group"
                    onClick={(event) => { event.stopPropagation(); dispatch({ type: 'OPEN_RENAME_FORM', id: group.id, name: group.group_name }); }}
                  >
                    <Pencil size={13} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Delete group">
                  <ActionIcon
                    {...iconStyles.deleteAction}
                    aria-label="Delete group"
                    onClick={(event) => { event.stopPropagation(); handleDelete(group); }}
                  >
                    <Trash2 size={13} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            </div>
          )
        ))}
      </div>

      {selected && (
        <div style={styles.groupDetail}>
          <div className="sheet reveal" style={{ ...styles.groupDetailPanel, '--i': 1 }}>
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
                      <ActionIcon
                        {...iconStyles.removeWord}
                        aria-label={`Remove ${word.word_text}`}
                        onClick={() => handleRemoveWord(word.word_id)}
                      >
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

          <div className="sheet reveal" style={{ ...styles.groupSelectPanel, '--i': 2 }}>
            <SelectFromList groupWords={selected.words} onAdd={handleAddWord} onRemove={handleRemoveWord} />
          </div>
        </div>
      )}
    </div>
  );
}
