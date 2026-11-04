import { useState, useEffect, useCallback } from 'react';
import { ActionIcon, Badge, Button, Group, Text, TextInput, Tooltip } from '@mantine/core';
import { FolderOpen, Plus, Trash2, X } from 'lucide-react';
import { fetchGroups, createGroup, deleteGroup, addWordToGroup, removeWordFromGroup } from '../../api/groupsApi';
import SelectFromList from './SelectFromList';
import EmptyState from '../WordIndex/EmptyState';
import ErrorBanner from '../WordIndex/ErrorBanner';
import LoadingState from '../WordIndex/LoadingState';

export default function GroupManager() {
  const [groups, setGroups]           = useState([]);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [selectedId, setSelectedId]   = useState(null);
  const [creating, setCreating]       = useState(false);
  const [newName, setNewName]         = useState('');
  const [createError, setCreateError] = useState(null);
  const [saving, setSaving]           = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchGroups();
      setGroups(data);
    } catch (err) {
      setError(err.response?.data?.error || err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const selected = groups.find((g) => g.id === selectedId) ?? null;

  async function handleCreate() {
    const name = newName.trim();
    if (!name) return;

    setSaving(true);
    setCreateError(null);
    try {
      const group = await createGroup(name);
      await load();
      setSelectedId(group.id);
      setCreating(false);
      setNewName('');
    } catch (err) {
      setCreateError(
        err.response?.status === 409
          ? 'A group with that name already exists'
          : err.response?.data?.error || err.message
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(groupId) {
    await deleteGroup(groupId);
    if (selectedId === groupId) setSelectedId(null);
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
    <div style={{ display: 'grid', gridTemplateColumns: selected ? '260px 1fr' : '1fr', gap: 20, alignItems: 'start' }}>
      {/* Left: group list */}
      <div className="sheet" style={{ padding: 0 }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px dashed var(--rule)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="eyebrow">Groups</span>
          <Tooltip label="New group">
            <ActionIcon size="sm" variant="subtle" color="dark" onClick={() => { setCreating(true); setNewName(''); setCreateError(null); }}>
              <Plus size={14} />
            </ActionIcon>
          </Tooltip>
        </div>

        {creating && (
          <div style={{ padding: '10px 14px', borderBottom: '1px dashed var(--rule)' }}>
            <TextInput
              placeholder="Group name…"
              size="xs"
              value={newName}
              autoFocus
              error={createError}
              onChange={(e) => { setNewName(e.currentTarget.value); setCreateError(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') handleCreate(); if (e.key === 'Escape') setCreating(false); }}
              mb={createError ? 4 : 6}
            />
            <Group gap="xs">
              <Button size="xs" loading={saving} disabled={!newName.trim()} onClick={handleCreate}>Save</Button>
              <Button size="xs" variant="subtle" color="dark" onClick={() => setCreating(false)}>Cancel</Button>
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

        {groups.map((g) => (
          <div
            key={g.id}
            onClick={() => setSelectedId(g.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              borderBottom: '1px dashed var(--rule)',
              cursor: 'pointer',
              background: g.id === selectedId ? 'var(--vermilion-wash)' : undefined,
              borderLeft: g.id === selectedId ? '3px solid var(--vermilion)' : '3px solid transparent',
              transition: 'background 150ms',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <Text size="sm" style={{ fontWeight: g.id === selectedId ? 600 : 400, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {g.group_name}
              </Text>
              <Text size="xs" c="dimmed" style={{ fontFamily: 'var(--font-mono)' }}>
                {g.words.length} {g.words.length === 1 ? 'word' : 'words'}
              </Text>
            </div>
            <Tooltip label="Delete group">
              <ActionIcon
                size="xs"
                variant="subtle"
                color="red"
                onClick={(e) => { e.stopPropagation(); handleDelete(g.id); }}
              >
                <Trash2 size={13} />
              </ActionIcon>
            </Tooltip>
          </div>
        ))}
      </div>

      {/* Right: selected group detail */}
      {selected && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="sheet reveal" style={{ '--i': 1, padding: '20px 24px' }}>
            <div className="eyebrow" style={{ marginBottom: 4 }}>Selected group</div>
            <div className="display" style={{ fontSize: '1.4rem', marginBottom: 16 }}>{selected.group_name}</div>

            {selected.words.length === 0 ? (
              <Text size="sm" c="dimmed" style={{ marginBottom: 16 }}>
                No words yet — add some below.
              </Text>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                {selected.words.map((w) => (
                  <Badge
                    key={w.word_id}
                    variant="outline"
                    color="dark"
                    size="md"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--vermilion)', borderColor: 'var(--vermilion)' }}
                    rightSection={
                      <ActionIcon size="xs" variant="transparent" onClick={() => handleRemoveWord(w.word_id)}>
                        <X size={10} />
                      </ActionIcon>
                    }
                  >
                    {w.word_text}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="sheet reveal" style={{ '--i': 2, padding: '20px 24px' }}>
            <SelectFromList groupWords={selected.words} onAdd={handleAddWord} onRemove={handleRemoveWord} />
          </div>
        </div>
      )}
    </div>
  );
}
