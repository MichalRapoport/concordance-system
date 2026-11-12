export const styles = {
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
    flexWrap: 'wrap',
    gap: 12,
  },

  headerTitle: {
    fontSize: 20,
    margin: 0,
  },

  scopeSheet: {
    width: 180,
  },

  scopeCell: {
    borderRight: 'none',
  },

  scopeInput: (isSelected) => ({
    fontFamily: 'var(--font-display)',
    fontSize: 15,
    color: 'var(--ink)',
    paddingRight: 24,
    cursor: 'pointer',
    fontWeight: isSelected ? 600 : 400,
  }),

  cardRow: {
    display: 'flex',
    gap: 12,
    flexWrap: 'wrap',
    marginBottom: 28,
  },

  card: (isAvg) => ({
    padding: '14px 20px',
    minWidth: 120,
    background: 'var(--surface)',
    border: `1px ${isAvg ? 'dashed' : 'solid'} var(--ink)`,
    boxShadow: 'var(--hard-shadow)',
  }),

  cardLabel: {
    marginBottom: 4,
    fontSize: 11,
  },

  cardValue: (isAvg) => ({
    fontFamily: 'var(--font-display)',
    fontSize: 26,
    fontWeight: 400,
    lineHeight: 1,
    fontStyle: isAvg ? 'italic' : 'normal',
    color: 'var(--ink)',
  }),

  chartSheet: {
    padding: '20px 24px',
    marginBottom: 20,
  },

  chartSheetLast: {
    padding: '20px 24px',
  },

  chartEyebrow: {
    marginBottom: 14,
  },

  hbarGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },

  hbarRow: {
    display: 'grid',
    gridTemplateColumns: '140px 1fr 52px',
    alignItems: 'center',
    gap: 8,
    padding: '3px 0',
  },

  hbarLabel: (isTop) => ({
    fontFamily: 'var(--font-mono)',
    fontSize: 12,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    color: isTop ? 'var(--ink)' : 'var(--ink-soft)',
  }),

  hbarTrack: {
    background: 'var(--rule)',
    borderRadius: 2,
    height: 10,
    overflow: 'hidden',
  },

  hbarFill: (pct, isFirst) => ({
    width: `${pct}%`,
    height: '100%',
    background: isFirst ? 'var(--vermilion)' : 'var(--ink-soft)',
    transition: 'width 0.3s ease',
  }),

  hbarCount: {
    fontFamily: 'var(--font-mono)',
    textAlign: 'right',
    color: 'var(--ink-soft)',
  },

  vbarChartArea: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  vbarYLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--ink-soft)',
    writingMode: 'vertical-rl',
    transform: 'rotate(180deg)',
    whiteSpace: 'nowrap',
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
  },

  vbarXLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--ink-soft)',
    textAlign: 'center',
    marginTop: 6,
    letterSpacing: '0.05em',
    textTransform: 'uppercase',
  },

  vbarRow: {
    display: 'flex',
    gap: 6,
    alignItems: 'flex-end',
    overflowX: 'auto',
    paddingBottom: 4,
  },

  vbarCol: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    minWidth: 32,
  },

  vbarLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--ink-soft)',
  },

  vbarTrack: {
    width: 20,
    height: 100,
    background: 'var(--rule)',
    borderRadius: 2,
    display: 'flex',
    alignItems: 'flex-end',
    overflow: 'hidden',
  },

  vbarFill: (pct) => ({
    width: '100%',
    height: `${pct}%`,
    background: 'var(--ink-soft)',
    transition: 'height 0.3s ease',
  }),

  vbarAxisLabel: {
    fontFamily: 'var(--font-mono)',
    fontSize: 10,
    color: 'var(--ink-soft)',
  },

  errorBanner: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    padding: '14px 18px',
    background: 'var(--vermilion-wash)',
    border: '1px solid var(--vermilion)',
    marginBottom: 20,
  },

  errorIcon: {
    flexShrink: 0,
    color: 'var(--vermilion)',
    marginTop: 2,
  },

  errorTitle: {
    fontFamily: 'var(--font-mono)',
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: 'var(--vermilion)',
    marginBottom: 4,
  },

  errorMessage: {
    fontSize: 14,
    color: 'var(--ink)',
    marginBottom: 10,
  },

  loadingState: {
    textAlign: 'center',
    padding: '40px 16px',
  },

  scopeChevron: {
    color: 'var(--ink)',
    flexShrink: 0,
  },
};

export const mantine = {
  retryButton: {
    size: 'xs',
    variant: 'outline',
    color: 'red',
  },

  scopeSelect: {
    variant: 'unstyled',
    rightSectionWidth: 24,
    clearable: false,
    label: 'Scope',
    placeholder: 'All songs',
  },

  hbarWordText: {
    size: 'sm',
  },

  hbarCount: {
    size: 'xs',
  },

  vbarValue: {
    size: 'xs',
  },

  vbarAxisLabel: {
    size: 'xs',
  },

};
