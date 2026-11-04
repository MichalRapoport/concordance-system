import { describe, expect, test } from 'vitest';
import { groupsReducer, initialGroupsState } from './useGroups';

const reduce = (actions, state = initialGroupsState) => actions.reduce(groupsReducer, state);

describe('groupsReducer', () => {
  test('a fetch stores the groups and clears loading', () => {
    const groups = [{ id: 1, group_name: 'a', words: [] }];
    const state = reduce([{ type: 'FETCH_START' }, { type: 'FETCH_SUCCESS', groups }]);
    expect(state.loading).toBe(false);
    expect(state.groups).toBe(groups);
  });

  test('a failed fetch keeps the error until the next fetch starts', () => {
    const failed = reduce([{ type: 'FETCH_START' }, { type: 'FETCH_ERROR', error: 'down' }]);
    expect(failed).toMatchObject({ loading: false, error: 'down' });
    expect(groupsReducer(failed, { type: 'FETCH_START' }).error).toBeNull();
  });

  test('opening the create form resets the name and its error', () => {
    const dirty = { ...initialGroupsState, newName: 'old', createError: 'taken' };
    expect(groupsReducer(dirty, { type: 'OPEN_CREATE_FORM' })).toMatchObject({
      creating: true,
      newName: '',
      createError: null,
    });
  });

  test('typing a name clears the previous create error', () => {
    const state = reduce([{ type: 'SAVE_ERROR', error: 'taken' }, { type: 'SET_NEW_NAME', name: 'b' }]);
    expect(state).toMatchObject({ newName: 'b', createError: null });
  });

  test('a successful save closes the form and selects the new group', () => {
    const state = reduce([
      { type: 'OPEN_CREATE_FORM' },
      { type: 'SET_NEW_NAME', name: 'g' },
      { type: 'SAVE_START' },
      { type: 'SAVE_SUCCESS', selectedId: 9 },
    ]);
    expect(state).toMatchObject({ saving: false, creating: false, newName: '', selectedId: 9 });
  });

  test('mutation errors are set and cleared independently of fetch errors', () => {
    const state = reduce([{ type: 'MUTATION_ERROR', error: 'nope' }]);
    expect(state.mutationError).toBe('nope');
    expect(state.error).toBeNull();
    expect(groupsReducer(state, { type: 'CLEAR_MUTATION_ERROR' }).mutationError).toBeNull();
  });

  test('unknown actions return the same state object', () => {
    expect(groupsReducer(initialGroupsState, { type: 'NOPE' })).toBe(initialGroupsState);
  });
});
