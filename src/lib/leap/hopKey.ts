export const HOP_KEY_SEPARATOR = '|';

export function hopKey(groupKey: string, date: string) {
  return `${groupKey}${HOP_KEY_SEPARATOR}${date}`;
}

export function hopKeyDate(key: string) {
  const index = key.lastIndexOf(HOP_KEY_SEPARATOR);
  return index < 0 ? '' : key.slice(index + 1);
}
