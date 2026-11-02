import { colors } from '../theme/colors';
import { borderRadius, spacing } from '../theme/tokens';

export const documentLoaderStyles = {
  card: {
    border: `1px solid ${colors.border}`,
    borderRadius: borderRadius.card,
    padding: spacing.cardPadding,
    maxWidth: spacing.cardMaxWidth,
  },
  cardHeading: { margin: '0 0 0.75rem', fontSize: '1.25rem' },
  fileRow: { marginBottom: '0.75rem' },
  metadataGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '0.75rem',
    margin: '1rem 0',
  },
  field: { display: 'flex', flexDirection: 'column' },
  fieldLabel: { fontSize: '0.8rem', color: colors.labelText, marginBottom: 2 },
  fieldInput: {
    padding: '0.4rem',
    border: `1px solid ${colors.inputBorder}`,
    borderRadius: borderRadius.control,
  },
  fileHint: { fontSize: '0.8rem', color: colors.hintText },
  submitButton: {
    padding: '0.5rem 1rem',
    border: 'none',
    borderRadius: borderRadius.control,
    background: colors.primary,
    color: colors.textOnPrimary,
    cursor: 'pointer',
  },
  statusBox: { marginTop: '1rem', padding: '0.75rem', borderRadius: borderRadius.control },
  statusSuccess: { background: colors.successBackground, color: colors.successText },
  statusError: { background: colors.errorBackground, color: colors.errorText },
  summaryList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.25rem 1.25rem',
    listStyle: 'none',
    margin: '0.5rem 0 0',
    padding: 0,
  },
};
