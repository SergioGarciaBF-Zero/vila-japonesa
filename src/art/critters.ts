import { gridToWorld, type Tile } from '../iso/coords';
import { block } from './detail-kit';
import type { ColorName, MaterialName } from './palette';
import { colorIndex, rasterize, type Part, type PixelImage, type Raster } from './raster';
import { disc } from './solids';

/** Cores de roupa e de cabelo dos moradores. */
const OUTFITS: readonly (readonly [hair: ColorName, shirt: ColorName, legs: ColorName])[] = [
  ['woodDark', 'red', 'blueDark'],
  ['ink', 'yellow', 'slate'],
  ['amber', 'blue', 'woodDark'],
  ['woodDark', 'pink', 'purpleDark'],
  ['ink', 'green', 'blueDark'],
  ['wood', 'purple', 'slate'],
];
export const RESIDENT_KINDS = OUTFITS.length;

/** Cabeças viradas para a direita; para a esquerda, o desenho todo é espelhado. */
const FRONT_HEAD = ['.hhh.', '.hss.', '.kkk.'];
const BACK_HEAD = ['.hhh.', '.hhs.', '.hhk.'];
const STEPS = [
  ['kcccs', '.ccc.', '.l.l.', '.l.l.'],
  ['scccs', '.ccc.', '.lll.', '..l..'],
] as const;

/** Para onde alguém está virado na tela. */
export interface Heading {
  readonly isLeft: boolean;
  /** Indo para o fundo do mapa, de costas para quem joga. */
  readonly isBack: boolean;
}

/** Direção na tela de quem vai do tile `from` para o vizinho `to`. */
export function headingOf(from: Tile, to: Tile): Heading {
  const start = gridToWorld(from.col, from.row);
  const end = gridToWorld(to.col, to.row);
  return { isLeft: end.x < start.x, isBack: end.y < start.y };
}

/** Morador visto de longe, em dois passos e quatro direções. */
export function residentImage(
  kind: number,
  step: 0 | 1,
  { isLeft, isBack }: Heading = { isLeft: false, isBack: false },
): PixelImage {
  const [hair, shirt, legs] = OUTFITS[kind % OUTFITS.length] ?? ['ink', 'red', 'slate'];
  const colors: Record<string, ColorName> = {
    h: hair,
    s: 'creamLight',
    k: 'cream',
    c: shirt,
    l: legs,
  };
  const rows = [...(isBack ? BACK_HEAD : FRONT_HEAD), ...STEPS[step]].map((row) =>
    isLeft ? [...row].reverse().join('') : row,
  );
  // Uma margem de um pixel, para o contorno escuro.
  const width = STEPS[0][0].length + 2;
  const height = rows.length + 1;
  const data = new Uint8Array(width * height);
  const ink = colorIndex('ink');
  const visit = (paint: (i: number, color: ColorName) => void): void => {
    rows.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        const color = colors[symbol];
        if (color) paint((y + 1) * width + x + 1, color);
      });
    });
  };
  visit((i) => {
    for (const next of [i - 1, i + 1, i - width]) data[next] = ink;
  });
  visit((i, color) => {
    data[i] = colorIndex(color);
  });
  return { width, height, data };
}

const CART_COLORS: readonly MaterialName[] = ['red', 'blue', 'yellow', 'green', 'purple'];
export const CART_KINDS = CART_COLORS.length;

/** Carrinho no centro de um tile, andando ao longo de `axis`. */
export function cartImage(kind: number, axis: 'a' | 'b'): Raster {
  const color = CART_COLORS[kind % CART_COLORS.length] ?? 'red';
  const place = (u0: number, v0: number, u1: number, v1: number, z0: number, z1: number) =>
    axis === 'a'
      ? ([
          [8 + u0, 8 + v0, z0],
          [8 + u1, 8 + v1, z1],
        ] as const)
      : ([
          [8 + v0, 8 + u0, z0],
          [8 + v1, 8 + u1, z1],
        ] as const);
  const [bodyMin, bodyMax] = place(-5, -2.5, 5, 2.5, 1.2, 4);
  const [topMin, topMax] = place(-3, -2, 3, 2, 4, 6.5);
  const parts: Part[] = [
    block(bodyMin, bodyMax, color),
    block(topMin, topMax, 'white', (p, normal, tone) =>
      normal[2] < 0.5 && p[2] < 5.8 ? { color: tone < 2 ? 'skyLight' : 'blue' } : { tone },
    ),
    ...[-3, 3].map((u): Part => ({
      solid:
        axis === 'a'
          ? disc([8 + u, 10.5, 1.6], 1.6, 1.2, 'b')
          : disc([10.5, 8 + u, 1.6], 1.6, 1.2, 'a'),
      material: 'dark',
    })),
  ];
  return rasterize(parts, 16, 16);
}

/** Nuvenzinha de fumaça ou poeira, em quatro tamanhos. */
export function puffImage(size: 0 | 1 | 2 | 3, color: ColorName): PixelImage {
  const shapes = [
    ['.##.', '####', '####', '.##.'],
    ['.###.', '#####', '#####', '#####', '.###.'],
    ['.##.', '####', '.##.'],
    ['#.#', '...', '.#.'],
  ] as const;
  const rows = shapes[size];
  const width = rows[0].length;
  const data = new Uint8Array(width * rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      if (symbol === '#') data[y * width + x] = colorIndex(color);
    });
  });
  return { width, height: rows.length, data };
}
