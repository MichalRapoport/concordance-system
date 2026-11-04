export const styles = {
  groupManager: (hasSelection) => ({
    display: 'grid',
    gap: 20,
    alignItems: 'start',
    gridTemplateColumns: hasSelection ? '260px 1fr' : undefined,
  }),
  groupListPanel: {
    padding: 0,
  },
  groupPanelHeader: {
    padding: '12px 16px',
    borderBottom: '1px dashed var(--rule)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  groupCreateForm: {
    padding: '10px 14px',
    borderBottom: '1px dashed var(--rule)',
  },
  groupRow: (isSelected, isHovered) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 14px',
    borderBottom: '1px dashed var(--rule)',
    borderLeft: `3px solid ${isSelected ? 'var(--vermilion)' : 'transparent'}`,
    background: isSelected ? 'var(--vermilion-wash)' : isHovered ? 'rgba(249, 220, 211, 0.45)' : 'transparent',
    cursor: 'pointer',
    transition: 'background 150ms',
  }),
  groupRowName: {
    minWidth: 0,
  },
  groupRowTitle: (isSelected) => ({
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: isSelected ? 600 : 400,
  }),
  groupRowCount: {
    fontFamily: 'var(--font-mono)',
  },
  groupDetail: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  groupDetailPanel: {
    padding: '20px 24px',
  },
  groupDetailLabel: {
    marginBottom: 4,
  },
  groupDetailTitle: {
    fontSize: 22,
    marginBottom: 16,
  },
  groupDetailEmpty: {
    marginBottom: 16,
  },
  groupWordList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  groupWordBadge: {
    fontFamily: 'var(--font-mono)',
    color: 'var(--vermilion)',
    borderColor: 'var(--vermilion)',
  },
  groupSelectPanel: {
    padding: '20px 24px',
  },
};
