import { http } from './http';

export async function fetchGroups() {
  const { data } = await http.get('/groups');
  return data.groups;
}

export async function createGroup(groupName, description) {
  const { data } = await http.post('/groups', { group_name: groupName, description });
  return data.group;
}

export async function deleteGroup(groupId) {
  await http.delete(`/groups/${groupId}`);
}

export async function addWordToGroup(groupId, wordText) {
  const { data } = await http.post('/groups/members', { group_id: groupId, word_text: wordText });
  return data.word;
}

export async function removeWordFromGroup(groupId, wordId) {
  await http.delete(`/groups/members/${groupId}/${wordId}`);
}
