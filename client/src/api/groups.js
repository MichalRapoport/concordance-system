import { api } from '../services/api';

export async function fetchGroups() {
  const { data } = await api.get('/groups');

  return data.groups;
}

export async function createGroup(groupName, description) {
  const { data } = await api.post('/groups', { group_name: groupName, description });

  return data.group;
}

export async function renameGroup(groupId, groupName) {
  const { data } = await axios.patch(`/api/groups/${groupId}`, { group_name: groupName });

  return data.group;
}

export async function deleteGroup(groupId) {
  await api.delete(`/groups/${groupId}`);
}

export async function addWordToGroup(groupId, wordText) {
  const { data } = await api.post('/groups/members', { group_id: groupId, word_text: wordText });

  return data.word;
}

export async function removeWordFromGroup(groupId, wordId) {
  await api.delete(`/groups/members/${groupId}/${wordId}`);
}

// One group's sub-index: the group, and each of its words with every place it occurs.
export async function fetchGroupIndex({ groupId }, { signal } = {}) {
  const { data } = await api.get(`/groups/${groupId}/index`, { signal });

  return data;
}
