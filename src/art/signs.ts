import { block, roof, stem, type DetailType } from './detail-kit';

/** Desenhos dos letreiros: "#" é o símbolo. Não há letras, então valem em qualquer idioma. */
const SYMBOLS = {
  sign_paw: [
    '..#.#.#..',
    '..#.#.#..',
    '.........',
    '#..###..#',
    '#.#####.#',
    '..#####..',
    '...###...',
  ],
  sign_cross: [
    '...###...',
    '...###...',
    '#########',
    '#########',
    '#########',
    '...###...',
    '...###...',
  ],
  sign_heart: [
    '.##...##.',
    '####.####',
    '#########',
    '.#######.',
    '..#####..',
    '...###...',
    '....#....',
  ],
  sign_play: [
    '..##.....',
    '..####...',
    '..######.',
    '..#######',
    '..######.',
    '..####...',
    '..##.....',
  ],
  sign_gear: [
    '....#....',
    '.#.###.#.',
    '..#####..',
    '.###.###.',
    '..#####..',
    '.#.###.#.',
    '....#....',
  ],
  sign_mask: [
    '##.....##',
    '#########',
    '#..###..#',
    '#########',
    '##.###.##',
    '.##...##.',
    '..#####..',
  ],
  sign_bolt: [
    '....###..',
    '...###...',
    '..###....',
    '..######.',
    '....###..',
    '...###...',
    '..##.....',
  ],
  sign_note: [
    '...#####.',
    '...#...#.',
    '...#...#.',
    '...#...#.',
    '.###.###.',
    '.###.###.',
    '.........',
  ],
  sign_flake: [
    '.#..#..#.',
    '..#.#.#..',
    '...###...',
    '#########',
    '...###...',
    '..#.#.#..',
    '.#..#..#.',
  ],
  sign_drop: [
    '....#....',
    '...###...',
    '..#####..',
    '.#######.',
    '.##.####.',
    '.###.###.',
    '..#####..',
  ],
  sign_leaf: [
    '.....####',
    '...######',
    '..#####.#',
    '.####.##.',
    '.##.####.',
    '.#.####..',
    '#........',
  ],
} as const satisfies Record<string, readonly string[]>;

const WIDTH = 9;
const HEIGHT = 7;

function billboard(symbol: readonly string[]): DetailType {
  return roof(({ a, b, z, size, color }) => {
    const half = (WIDTH / 2 + 2) * size;
    const base = z + 3;
    const tall = (HEIGHT + 7) * size;
    return [
      stem(a - half * 0.6, b - 1, z - 2, base, 0.9, 'gray'),
      stem(a + half * 0.6, b - 1, z - 2, base, 0.9, 'gray'),
      block([a - half, b - 2, base], [a + half, b, base + tall], color ?? 'red', (p, n, tone) => {
        if (n[1] < 0.5) return { tone };
        const across = (p[0] - a) / size;
        // Compensa a inclinação da fachada: na tela, o símbolo aparece em pé, sem entortar.
        const up = (p[2] - base - tall / 2) / size - across / 2;
        const u = Math.floor(across + WIDTH / 2);
        const v = Math.floor(HEIGHT / 2 - up);
        return symbol[v]?.[u] === '#' ? { color: 'white', glow: 'yellowLight' } : { tone: 1 };
      }),
    ];
  });
}

/** Letreiros de telhado com um símbolo que acende à noite. */
export const SIGNS = Object.fromEntries(
  Object.entries(SYMBOLS).map(([name, symbol]) => [name, billboard(symbol)]),
) as { readonly [Name in keyof typeof SYMBOLS]: DetailType };
