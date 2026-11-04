import axios from 'axios';

export async function fetchGroups() {
  const { data } = await axios.get('/api/groups');

  return data.groups;
}

export async function createGroup(groupName, description) {
  const { data } = await axios.post('/api/groups', { group_name: groupName, description });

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
