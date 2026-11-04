export const styles = {
  selectFromListLabel: {
    marginBottom: 8,
  },
  selectFromListResults: {
    padding: 0,
    maxHeight: 220,
    overflowY: 'auto',
  },
  selectWordMessage: {
    padding: '10px 16px',
    color: 'var(--ink-soft)',
    fontSize: 13,
  },
  selectWordRow: (isAdded, isHovered) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '7px 14px',
    borderBottom: '1px dashed var(--rule)',
    cursor: 'pointer',
    transition: 'background 150ms',
    background: isAdded ? 'rgba(195, 57, 26, 0.06)' : isHovered ? 'var(--vermilion-wash)' : 'transparent',
  }),
  selectWordText: (isAdded) => ({
    fontFamily: 'var(--font-mono)',
    color: isAdded ? 'var(--ink-soft)' : 'var(--vermilion)',
    fontWeight: isAdded ? 400 : 600,
  }),
};
