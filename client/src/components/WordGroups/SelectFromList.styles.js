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
  // Layout, divider and hover come from the .pick-row class.
  selectWordRow: (isAdded) => ({
    padding: '7px 14px',
    background: isAdded ? 'var(--accent-hover)' : undefined,
  }),
  selectWordText: (isAdded) => ({
    fontFamily: 'var(--font-mono)',
    color: isAdded ? 'var(--ink-soft)' : 'var(--accent)',
    fontWeight: isAdded ? 400 : 600,
  }),
};
