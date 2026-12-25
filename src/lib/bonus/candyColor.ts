export const CANDY_COLORS = ['red', 'yellow', 'blue', 'purple', 'orange', 'teal'] as const;

export const candyColor = (key: string) =>
  Array.from(key).reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % CANDY_COLORS.length;
