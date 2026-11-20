import { createTheme } from '@mantine/core';

// "Clean studio": a cool grey page, white cards with soft shadows, and one
// indigo accent. Inter for text, Space Grotesk for headings and numbers.
const brand = [
  '#eef2ff',
  '#e0e7ff',
  '#c7d2fe',
  '#a5b4fc',
  '#818cf8',
  '#6366f1',
  '#4f46e5',
  '#4338ca',
  '#3730a3',
  '#312e81',
];

const gray = [
  '#f9fafb',
  '#f3f4f6',
  '#e5e7eb',
  '#d1d5db',
  '#9ca3af',
  '#6b7280',
  '#4b5563',
  '#374151',
  '#1f2937',
  '#111827',
];

export const theme = createTheme({
  primaryColor: 'brand',
  primaryShade: 6,
  colors: { brand, gray },
  black: '#111827',
  white: '#ffffff',
  fontFamily: 'Inter, sans-serif',
  fontFamilyMonospace: '"JetBrains Mono", monospace',
  headings: { fontFamily: '"Space Grotesk", sans-serif', fontWeight: '700' },
  defaultRadius: 'md',
  cursorType: 'pointer',
  components: {
    // Every alert in the app reports an error or a risk, so red is the default.
    Alert: { defaultProps: { color: 'red' } },
    Badge: { styles: { root: { textTransform: 'none' } } },
    Tooltip: { defaultProps: { withArrow: true, color: 'dark' } },
  },
});

export function cssVariablesResolver() {
  return {
    variables: {},
    light: {
      '--mantine-color-body': '#ffffff',
      '--mantine-color-text': '#111827',
      '--mantine-color-dimmed': '#6b7280',
      '--mantine-color-default-border': '#d1d5db',
    },
    dark: {},
  };
}
