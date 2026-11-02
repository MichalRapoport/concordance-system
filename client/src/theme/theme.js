import { createTheme } from '@mantine/core';

// "Letterpress index": warm paper, ink-black type, one vermilion accent —
// the rubric red of old printed concordances. The gray scale is warmed so
// every Mantine border, placeholder and muted text matches the paper.
const vermilion = [
  '#fdf0ec',
  '#f9dcd3',
  '#f2b5a5',
  '#ea8b74',
  '#e3684b',
  '#de5333',
  '#dc4826',
  '#c3391a',
  '#ae3115',
  '#98260e',
];

const gray = [
  '#faf7f0',
  '#f3eee3',
  '#e7e0d0',
  '#d6ccb7',
  '#b9ad94',
  '#8f846c',
  '#6f6552',
  '#544c3e',
  '#3a342a',
  '#1d1912',
];

export const theme = createTheme({
  primaryColor: 'vermilion',
  primaryShade: 7,
  colors: { vermilion, gray },
  black: '#1d1912',
  white: '#fbf8f1',
  fontFamily: '"Schibsted Grotesk", sans-serif',
  fontFamilyMonospace: '"IBM Plex Mono", monospace',
  headings: { fontFamily: 'Gloock, serif', fontWeight: '400' },
  defaultRadius: 'xs',
  cursorType: 'pointer',
  components: {
    Badge: { styles: { root: { textTransform: 'none' } } },
    Tooltip: { defaultProps: { withArrow: true, color: 'dark' } },
  },
});

export function cssVariablesResolver() {
  return {
    variables: {},
    light: {
      '--mantine-color-body': '#fbf8f1',
      '--mantine-color-text': '#1d1912',
      '--mantine-color-dimmed': '#6f6552',
      '--mantine-color-default-border': '#b9ad94',
    },
    dark: {},
  };
}
