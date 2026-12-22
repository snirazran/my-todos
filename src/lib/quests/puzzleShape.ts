export const PIECE_MARGIN = 28;
export const PIECE_VIEW = 100 + PIECE_MARGIN * 2;
export const PIECE_VIEWBOX = `${-PIECE_MARGIN} ${-PIECE_MARGIN} ${PIECE_VIEW} ${PIECE_VIEW}`;

const CORNER = 13;
const KNOB = [
  [36, 0], [42, 0], [43, 4.5], [40, 8.5], [34, 16], [39, 24], [50, 24],
  [61, 24], [66, 16], [60, 8.5], [57, 4.5], [58, 0], [64, 0],
];
const SIDES = [
  { from: [0, 0], along: [1, 0], step: [-1, 0] },
  { from: [100, 0], along: [0, 1], step: [0, 1] },
  { from: [100, 100], along: [-1, 0], step: [1, 0] },
  { from: [0, 100], along: [0, -1], step: [0, -1] },
];

const inside = (row: number, col: number) => row >= 0 && row < 3 && col >= 0 && col < 3;

function piecePath(tile: number) {
  const row = Math.floor(tile / 3);
  const col = tile % 3;
  const edges = SIDES.map(({ step }) => !inside(row + step[0], col + step[1]));
  let path = '';
  SIDES.forEach(({ from, along }, side) => {
    const point = (x: number, out: number) =>
      `${+(from[0] + along[0] * x + along[1] * out).toFixed(2)} ${+(from[1] + along[1] * x - along[0] * out).toFixed(2)}`;
    const start = edges[side] && edges[(side + 3) % 4] ? CORNER : 0;
    const end = edges[side] && edges[(side + 1) % 4] ? CORNER : 0;
    path += side ? `L${point(start, 0)}` : `M${point(start, 0)}`;
    if (!edges[side]) {
      const out = (row + col + side) % 2 ? 1 : -1;
      const [first, ...curve] = KNOB.map(([x, y]) => point(x, y * out));
      path += `L${first}C${curve.join(' ')}`;
    }
    path += `L${point(100 - end, 0)}`;
    if (end) path += `Q${point(100, 0)} ${point(100, -CORNER)}`;
  });
  return `${path}Z`;
}

export const PIECE_PATHS = Array.from({ length: 9 }, (_, tile) => piecePath(tile));
