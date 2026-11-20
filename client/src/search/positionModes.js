// The two ways to address a word. `params` are the /api/position query
// parameter names, and also the keys on the response's `unit` and `target`.
export const POSITION_MODES = {
  page: {
    params: ['page', 'line'],
    labels: ['Page', 'Line'],
    unit: 'line',
    wordKey: 'word_in_line',
  },
  paragraph: {
    params: ['paragraph', 'sentence'],
    labels: ['Paragraph', 'Sentence'],
    unit: 'sentence',
    wordKey: 'word_in_sentence',
  },
};

export const modeTitle = (mode) => POSITION_MODES[mode].labels.join(' · ');

// [a, b] coordinates of a unit or target in `mode`, e.g. [page, line].
export const coordsOf = (mode, position) =>
  POSITION_MODES[mode].params.map((param) => position[param]);

// [[label, value], …] pairs of a unit or target in `mode`, e.g. [['Page', 2], ['Line', 5]].
export const labelledCoords = (mode, position) =>
  coordsOf(mode, position).map((value, i) => [POSITION_MODES[mode].labels[i], value]);
