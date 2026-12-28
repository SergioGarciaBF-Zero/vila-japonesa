import type { Lot } from './generator';
import {
  ball,
  block,
  ground,
  roof,
  stem,
  stripes,
  wall,
  type DetailContext,
  type DetailType,
} from './detail-kit';
import { CREATURES } from './creatures';
import { FLORA } from './flora';
import { GARDEN } from './garden';
import { GOODS } from './goods';
import { LAMPS } from './lamps';
import { LANDMARKS } from './landmarks';
import { FUJI } from './fuji';
import { MODERN } from './modern';
import { MONUMENTS } from './monuments';
import { PROPS } from './props';
import { RELICS } from './relics';
import { SAKURA } from './sakura';
import { SCENERY } from './scenery';
import { SHRINE } from './shrine';
import { SIGNS } from './signs';
import { WARES } from './wares';
import { darker, type Part } from './raster';
import type { DetailArt, VolumeArt } from './recipe';
import { awning, column, ellipsoid, panel, type Vec } from './solids';

/**
 * Enfeites que as receitas podem usar. Cada um é genérico: qualquer construção pode ter um
 * toldo ou uma palmeira. `at` é o centro da base e `size` multiplica o tamanho.
 */
const DETAILS = {
  /** Quatro postes nos cantos do corpo principal, até a altura `z`. */
  posts: ground(({ main, size, color }) => {
    if (!main) return [];
    const [a, b] = main.at;
    const [width, depth] = main.size;
    return [
      [a + 1, b + 1],
      [a + width - 1, b + 1],
      [a + 1, b + depth - 1],
      [a + width - 1, b + depth - 1],
    ].map(([pa = 0, pb = 0]) => stem(pa, pb, 1, size, 1, color ?? 'wood'));
  }),
  /** Andaime de obra: postes e travessas em volta do corpo principal. */
  scaffold: ground(({ main, size }) => {
    if (!main) return [];
    const [a0, b0] = main.at;
    const [a1, b1] = [a0 + main.size[0], b0 + main.size[1]];
    const beam = (min: Vec, max: Vec): Part => block(min, max, 'wood');
    return [
      ...[a0, a1].flatMap((a) => [b0, b1].map((b) => stem(a, b, 1, size, 1, 'wood'))),
      ...[size * 0.55, size - 1].flatMap((z) => [
        beam([a0, b1, z], [a1, b1 + 1, z + 1.5]),
        beam([a1, b0, z], [a1 + 1, b1, z + 1.5]),
        beam([a0, b0 - 1, z], [a1, b0, z + 1.5]),
        beam([a0 - 1, b0, z], [a0, b1, z + 1.5]),
      ]),
    ];
  }),
  chimney: {
    ...roof(({ a, b, z, color }) => [
      block([a - 2, b - 2, z - 10], [a + 2, b + 2, z + 2], color ?? 'red'),
      block([a - 3, b - 3, z + 2], [a + 3, b + 3, z + 4], 'gray'),
    ]),
    vent: ({ a, b, z }) => [a, b, z + 5],
  },
  awning: wall(({ main, z, color }) => {
    if (!main) return [];
    const [a, b] = main.at;
    const front = b + main.size[1];
    const height = z || Math.min(main.z + main.height - 1, 15);
    return [
      {
        solid: awning(
          [a + 1, front, height - 5],
          [a + main.size[0] - 1, front + 6, height],
          'b',
          2,
        ),
        material: color ?? 'red',
        paint: stripes(0),
      },
    ];
  }),
  awning_side: wall(({ main, z, color }) => {
    if (!main) return [];
    const [a, b] = main.at;
    const side = a + main.size[0];
    const height = z || Math.min(main.z + main.height - 1, 15);
    return [
      {
        solid: awning([side, b + 1, height - 5], [side + 6, b + main.size[1] - 1, height], 'a', 2),
        material: color ?? 'red',
        paint: stripes(1),
      },
    ];
  }),
  palm: ground(({ a, b, z, size }) => {
    const top = z + 20 * size;
    const fronds = 8;
    return [
      stem(a, b, z, top, 1.3, 'wood'),
      // Cada folha é uma fileira de bolinhas que se abre e cai na ponta.
      ...Array.from({ length: fronds }, (_, i) => {
        const angle = (i * 2 * Math.PI) / fronds + 0.2;
        return [1, 2, 3, 4, 5].map((step) =>
          ball(
            [
              a + Math.cos(angle) * step * 2 * size,
              b + Math.sin(angle) * step * 2 * size,
              top + 2 + (step * 0.9 - step ** 2 * 0.32) * size,
            ],
            1.7 - step * 0.12,
            'leaf',
          ),
        );
      }).flat(),
      ball([a + 1.2, b + 1.2, top - 0.5], 1.4, 'wood'),
    ];
  }),
  tree: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 8 * size, 1.5, 'wood'),
    ball([a, b, z + 12 * size], 6 * size, color ?? 'leaf'),
    ball([a + 2, b - 1, z + 17 * size], 4 * size, color ?? 'leaf'),
  ]),
  bush: ground(({ a, b, z, size, color }) => [
    {
      solid: ellipsoid([a, b, z + 1], [3 * size, 3 * size, 4 * size], z),
      material: color ?? 'leaf',
    },
  ]),
  flowers: ground(({ a, b, z, color }) => [
    { solid: ellipsoid([a, b, z], [3, 3, 3], z), material: 'leaf' },
    ball([a + 1, b + 1, z + 3], 1.2, color ?? 'pink'),
    ball([a - 1.5, b + 1, z + 3], 1.2, 'yellow'),
    ball([a + 1, b - 1.5, z + 3.5], 1.2, color ?? 'pink'),
  ]),
  umbrella: ground(({ a, b, z, color }) => [
    stem(a, b, z, z + 12, 0.8, 'white'),
    {
      solid: column([a, b], 6.5, 0.5, z + 10, z + 15),
      material: color ?? 'red',
      paint: (p, _, tone) =>
        Math.floor((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 4) % 2 === 0
          ? { tone }
          : { material: 'white', tone },
    },
  ]),
  surfboard: ground(({ a, b, z, color, size }) => [
    {
      solid: ellipsoid([a, b, z + 9 * size], [3 * size, 1, 10 * size]),
      material: color ?? 'orange',
      paint: (p, _, tone) => (Math.abs(p[0] - a) < 0.8 * size ? { color: 'white' } : { tone }),
    },
  ]),
  crate: ground(({ a, b, z, color }) => [
    block([a - 3, b - 3, z], [a + 3, b + 3, z + 4], 'wood', (p, normal, tone) =>
      normal[2] < 0.5 && p[2] % 2 < 1 ? { tone: darker(tone) } : { tone },
    ),
    ...(
      [
        [-1.3, -1.3],
        [1.3, -1.3],
        [-1.3, 1.3],
        [1.3, 1.3],
      ] as const
    ).map(([da, db]) => ball([a + da, b + db, z + 4.5], 1.8, color ?? 'orange')),
  ]),
  sign: wall(({ main, z, color }) => {
    if (!main) return [];
    const [a, b] = main.at;
    const front = b + main.size[1] + 1;
    const middle = a + main.size[0] / 2;
    const height = z || main.z + main.height - 6;
    return [
      {
        solid: panel([middle - 9, b, height], [middle + 9, front, height + 6], 'b'),
        material: color ?? 'wood',
        // Riscos claros sugerem um letreiro, sem escrever nada.
        paint: (p, _, tone) => {
          const u = p[0] - middle + 9;
          const v = p[2] - height;
          return v > 2 && v < 4 && u > 2 && u < 16 && Math.floor(u) % 4 !== 1
            ? { color: 'white' }
            : { tone };
        },
      },
    ];
  }),
  ...PROPS,
  ...GOODS,
  ...SIGNS,
  ...SCENERY,
  ...FLORA,
  ...LANDMARKS,
  ...GARDEN,
  ...MONUMENTS,
  ...SAKURA,
  ...SHRINE,
  ...RELICS,
  ...WARES,
  ...CREATURES,
  ...MODERN,
  ...FUJI,
  ...LAMPS,
} satisfies Record<string, DetailType>;

export const DETAIL_TYPES: ReadonlySet<string> = new Set(Object.keys(DETAILS));

/** Enfeites que são letreiros iluminados. */
const SIGN_TYPES: ReadonlySet<string> = new Set([
  'neon_signs',
  'neon_banner',
  'neon_gate',
  'big_screen',
  ...Object.keys(SIGNS),
]);

/** Junta a receita com os valores que faltam: posição no topo do telhado, altura e tamanho. */
function resolve(
  detail: DetailArt,
  roofTop: Vec,
  main: VolumeArt | null,
  lot: Lot,
  phase: number,
): { readonly type: DetailType; readonly context: DetailContext } {
  const types: Readonly<Record<string, DetailType>> = DETAILS;
  const type = types[detail.type];
  if (!type) throw new Error(`Enfeite desconhecido: "${detail.type}".`);
  const defaultZ = { ground: 1, wall: 0, roof: roofTop[2] }[type.place];
  const context = {
    a: detail.at?.[0] ?? roofTop[0],
    b: detail.at?.[1] ?? roofTop[1],
    z: detail.z ?? defaultZ,
    color: detail.color,
    size: detail.size,
    main,
    lot,
    phase,
  };
  return { type, context };
}

export function createDetail(
  detail: DetailArt,
  roofTop: Vec,
  main: VolumeArt | null,
  lot: Lot,
  phase = 0,
): Part[] {
  const { type, context } = resolve(detail, roofTop, main, lot, phase);
  const parts = type.create(context);
  return SIGN_TYPES.has(detail.type) ? parts.map((part) => ({ ...part, isSign: true })) : parts;
}

export function detailVent(detail: DetailArt, roofTop: Vec, lot: Lot): Vec | null {
  const { type, context } = resolve(detail, roofTop, null, lot, 0);
  return type.vent?.(context) ?? null;
}

export function detailLauncher(detail: DetailArt, roofTop: Vec, lot: Lot): Vec | null {
  const { type, context } = resolve(detail, roofTop, null, lot, 0);
  return type.launcher?.(context) ?? null;
}

export function isAnimatedDetail({ type }: DetailArt): boolean {
  const types: Readonly<Record<string, DetailType>> = DETAILS;
  return types[type]?.isAnimated ?? false;
}
