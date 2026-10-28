import { colors } from '../theme/colors';
import { borderRadius, spacing } from '../theme/tokens';

export const documentLoaderStyles = {
  card: {
    border: `1px solid ${colors.border}`,
    borderRadius: borderRadius.card,
    padding: spacing.cardPadding,
    maxWidth: spacing.cardMaxWidth,
    marginTop: '1.5rem',
  },
  cardHeading: { marginTop: 0 },
  fileRow: { marginBottom: '0.75rem' },
  metadataGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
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
  summaryList: { margin: '0.5rem 0 0', paddingLeft: '1.2rem' },
};
