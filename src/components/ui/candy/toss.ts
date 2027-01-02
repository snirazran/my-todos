export function tossHeight(from: number, to: number, top: number) {
  const peak = Math.min(top, from, to);
  const pull = peak - Math.sqrt((from - peak) * (to - peak));
  return (t: number) => (1 - t) ** 2 * from + 2 * (1 - t) * t * pull + t * t * to;
}
