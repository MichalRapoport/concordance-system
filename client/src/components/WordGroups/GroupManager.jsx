import { useReducer, useEffect, useCallback } from 'react';
import { ActionIcon, Badge, Button, Group, Text, TextInput, Tooltip } from '@mantine/core';
import { FolderOpen, Plus, Trash2, X } from 'lucide-react';
import { fetchGroups, createGroup, deleteGroup, addWordToGroup, removeWordFromGroup } from '../../api/groups';
import SelectFromList from './SelectFromList';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import LoadingState from '../WordIndex/LoadingState';
import './GroupManager.css';

const initialState = {
  groups: [],
  loading: false,
  error: null,
  selectedId: null,
  creating: false,
  newName: '',
  createError: null,
  saving: false,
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
      return { ...state, selectedId: action.id };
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
    default:
      return state;
  }
}

export default function GroupManager() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { groups, loading, error, selectedId, creating, newName, createError, saving } = state;

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START' });
    try {
      const loadedGroups = await fetchGroups();
      dispatch({ type: 'FETCH_SUCCESS', groups: loadedGroups });
    } catch (fetchError) {
      dispatch({ type: 'FETCH_ERROR', error: fetchError.response?.data?.error || fetchError.message });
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
          : saveError.response?.data?.error || saveError.message,
      });
    }
  }

  async function handleDelete(groupId) {
    await deleteGroup(groupId);
    if (selectedId === groupId) dispatch({ type: 'SELECT_GROUP', id: null });
    await load();
  }

  async function handleAddWord(wordText) {
    await addWordToGroup(selectedId, wordText);
    await load();
  }

  async function handleRemoveWord(wordId) {
    await removeWordFromGroup(selectedId, wordId);
    await load();
  }

  if (loading && groups.length === 0) return <LoadingState label="Loading word groups…" />;
  if (error) return <ErrorBanner error={error} onRetry={load} />;

  return (
    <div className="group-manager" data-has-selection={selected ? '' : undefined}>
      {/* Left: group list */}
      <div className="sheet" style={{ padding: 0 }}>
        <div className="group-panel-header">
          <span className="eyebrow">Groups</span>
          <Tooltip label="New group">
            <ActionIcon
              size="sm"
              variant="subtle"
              color="dark"
              onClick={() => dispatch({ type: 'OPEN_CREATE_FORM' })}
            >
              <Plus size={14} />
            </ActionIcon>
          </Tooltip>
        </div>

        {creating && (
          <div className="group-create-form">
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
          <div
            key={group.id}
            className="group-row"
            data-selected={group.id === selectedId ? '' : undefined}
            onClick={() => dispatch({ type: 'SELECT_GROUP', id: group.id })}
          >
            <div className="group-row-name">
              <Text size="sm" className="group-row-title" data-selected={group.id === selectedId ? '' : undefined}>
                {group.group_name}
              </Text>
              <Text size="xs" c="dimmed" className="group-row-count">
                {group.words.length} {group.words.length === 1 ? 'word' : 'words'}
              </Text>
            </div>
            <Tooltip label="Delete group">
              <ActionIcon
                size="xs"
                variant="subtle"
                color="red"
                onClick={(event) => { event.stopPropagation(); handleDelete(group.id); }}
              >
                <Trash2 size={13} />
              </ActionIcon>
            </Tooltip>
          </div>
        ))}
      </div>

      {/* Right: selected group detail */}
      {selected && (
        <div className="group-detail">
          <div className="sheet reveal group-detail-panel" style={{ '--i': 1 }}>
            <div className="eyebrow group-detail-label">Selected group</div>
            <div className="display group-detail-title">{selected.group_name}</div>

            {selected.words.length === 0 ? (
              <Text size="sm" c="dimmed" className="group-detail-empty">
                No words yet — add some below.
              </Text>
            ) : (
              <div className="group-word-list">
                {selected.words.map((word) => (
                  <Badge
                    key={word.word_id}
                    variant="outline"
                    color="dark"
                    size="md"
                    className="group-word-badge"
                    rightSection={
                      <ActionIcon size="xs" variant="transparent" onClick={() => handleRemoveWord(word.word_id)}>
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

          <div className="sheet reveal group-select-panel" style={{ '--i': 2 }}>
            <SelectFromList groupWords={selected.words} onAdd={handleAddWord} onRemove={handleRemoveWord} />
          </div>
        </div>
      )}
    </div>
  );
}
