export const pluralize = (count, word) =>
  `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;
