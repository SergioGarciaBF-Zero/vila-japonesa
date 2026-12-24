import { CAR_LENGTH, CAR_WIDTH, signOf, type Step } from '../game/roads';
import { gridToWorld } from '../iso/coords';
import { block } from './detail-kit';
import type { ColorName, MaterialName } from './palette';
import { colorIndex, rasterize, type Part, type PixelImage, type Raster } from './raster';
import type { Vec } from './solids';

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

/** Direção na tela de quem anda para o tile vizinho `step`. */
export function headingOf({ col, row }: Step): Heading {
  const { x, y } = gridToWorld(col, row);
  return { isLeft: x < 0, isBack: y < 0 };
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

const CAR_COLORS: readonly MaterialName[] = ['red', 'blue', 'yellow', 'green', 'purple'];
export const CAR_KINDS = CAR_COLORS.length;

/** Carro no centro de um tile, virado para `heading`: faróis na frente e lanternas atrás. */
export function carImage(kind: number, heading: Step): Raster {
  const color = CAR_COLORS[kind % CAR_COLORS.length] ?? 'red';
  const isAlongA = heading.col !== 0;
  const sign = signOf(heading);
  const half = { length: CAR_LENGTH * 8, width: CAR_WIDTH * 8 };
  /** Ponto do tile: `u` cresce para a frente do carro e `v` para o lado. */
  const at = (u: number, v: number, z: number): Vec =>
    isAlongA ? [8 + u * sign, 8 + v, z] : [8 + v, 8 + u * sign, z];
  const part = (
    [u0, u1]: readonly [number, number],
    v: number,
    [z0, z1]: readonly [number, number],
  ): readonly [Vec, Vec] => {
    const [p, q] = [at(u0, -v, z0), at(u1, v, z1)];
    return [
      [Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0],
      [Math.max(p[0], q[0]), Math.max(p[1], q[1]), z1],
    ];
  };
  const [bodyMin, bodyMax] = part([-half.length, half.length], half.width, [0.8, 2.8]);
  const [cabMin, cabMax] = part(
    [-half.length + 0.8, half.length - 2.4],
    half.width - 0.3,
    [2.8, 4.6],
  );
  const along = isAlongA ? 0 : 1;
  const parts: Part[] = [
    block(bodyMin, bodyMax, color, (p, normal, tone) => {
      if (p[2] < 1.6) return { material: 'dark', tone: 1 };
      if (Math.abs(normal[along]) < 0.5 || p[2] > 2.5) return { tone };
      return { color: normal[along] * sign > 0 ? 'yellowLight' : 'red' };
    }),
    block(cabMin, cabMax, color, (p, normal, tone) =>
      normal[2] < 0.5 && p[2] < 4.3 ? { color: tone < 2 ? 'skyLight' : 'blue' } : { tone },
    ),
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
