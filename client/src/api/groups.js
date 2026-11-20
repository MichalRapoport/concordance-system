import axios from 'axios';

export async function fetchGroups() {
  const { data } = await axios.get('/api/groups');

  return data.groups;
}

export async function createGroup(groupName, description) {
  const { data } = await axios.post('/api/groups', { group_name: groupName, description });

  return data.group;
}

export async function renameGroup(groupId, groupName) {
  const { data } = await axios.patch(`/api/groups/${groupId}`, { group_name: groupName });

  return data.group;
}

export async function deleteGroup(groupId) {
  await axios.delete(`/api/groups/${groupId}`);
}

export async function addWordToGroup(groupId, wordText) {
  const { data } = await axios.post('/api/groups/members', { group_id: groupId, word_text: wordText });

  return data.word;
}

export async function removeWordFromGroup(groupId, wordId) {
  await axios.delete(`/api/groups/members/${groupId}/${wordId}`);
}

// One group's sub-index: the group, and each of its words with every place it occurs.
export async function fetchGroupIndex({ groupId }, { signal } = {}) {
  const { data } = await axios.get(`/api/groups/${groupId}/index`, { signal });

  return data;
}
