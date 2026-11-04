import { useCallback, useEffect, useReducer } from 'react';
import { addWordToGroup, createGroup, deleteGroup, fetchGroups, removeWordFromGroup } from '../api/groups';
import { getErrorMessage } from '../api/errors';

export const initialGroupsState = {
  groups: [],
  loading: false,
  error: null,
  selectedId: null,
  creating: false,
  newName: '',
  createError: null,
  saving: false,
  mutationError: null,
};

export function groupsReducer(state, action) {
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
    case 'MUTATION_ERROR':
      return { ...state, mutationError: action.error };
    case 'CLEAR_MUTATION_ERROR':
      return { ...state, mutationError: null };
    default:
      return state;
  }
}

// Word groups: the list, the selection, the create form and every server change.
// After each change the list is reloaded, so the UI always shows the server's state.
export function useGroups() {
  const [state, dispatch] = useReducer(groupsReducer, initialGroupsState);
  const { groups, selectedId, newName, saving } = state;

  const load = useCallback(async () => {
    dispatch({ type: 'FETCH_START' });
    try {
      dispatch({ type: 'FETCH_SUCCESS', groups: await fetchGroups() });
    } catch (fetchError) {
      dispatch({ type: 'FETCH_ERROR', error: getErrorMessage(fetchError, 'Failed to load word groups') });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function mutate(action, fallbackMessage) {
    dispatch({ type: 'CLEAR_MUTATION_ERROR' });
    try {
      await action();
      await load();
    } catch (mutationFailure) {
      dispatch({ type: 'MUTATION_ERROR', error: getErrorMessage(mutationFailure, fallbackMessage) });
    }
  }

  async function create() {
    const name = newName.trim();
    if (!name || saving) return;
    dispatch({ type: 'SAVE_START' });
    try {
      const group = await createGroup(name);
      await load();
      dispatch({ type: 'SAVE_SUCCESS', selectedId: group.id });
    } catch (saveError) {
      dispatch({ type: 'SAVE_ERROR', error: getErrorMessage(saveError, 'Failed to create group') });
    }
  }

  const actions = {
    reload: load,
    create,
    select: (id) => dispatch({ type: 'SELECT_GROUP', id }),
    openCreateForm: () => dispatch({ type: 'OPEN_CREATE_FORM' }),
    closeCreateForm: () => dispatch({ type: 'CLOSE_CREATE_FORM' }),
    setNewName: (name) => dispatch({ type: 'SET_NEW_NAME', name }),
    clearMutationError: () => dispatch({ type: 'CLEAR_MUTATION_ERROR' }),
    remove: (groupId) =>
      mutate(async () => {
        await deleteGroup(groupId);
        if (selectedId === groupId) dispatch({ type: 'SELECT_GROUP', id: null });
      }, 'Failed to delete group'),
    addWord: (wordText) => mutate(() => addWordToGroup(selectedId, wordText), 'Failed to add word'),
    removeWord: (wordId) => mutate(() => removeWordFromGroup(selectedId, wordId), 'Failed to remove word'),
  };

  const selected = groups.find((group) => group.id === selectedId) ?? null;
  return { ...state, selected, actions };
}
