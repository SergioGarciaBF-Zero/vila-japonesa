import type { MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import type { DetailArt, VolumeArt } from './recipe';
import { awning, box, column, ellipsoid, panel, type Vec } from './solids';

interface DetailContext {
  readonly a: number;
  readonly b: number;
  readonly z: number;
  readonly color: MaterialName | null;
  readonly size: number;
  readonly main: VolumeArt | null;
}

interface DetailType {
  /**
   * Altura quando a receita não diz: no chão, no topo do telhado ou na fachada.
   * Na fachada, `z` chega como 0 e o próprio enfeite escolhe a altura.
   */
  readonly place: 'ground' | 'roof' | 'wall';
  create(context: DetailContext): Part[];
}

const stripes =
  (axis: 0 | 1, width = 4): Painter =>
  (p, _, tone) =>
    Math.floor(p[axis] / width) % 2 === 0 ? { tone } : { material: 'white', tone };

const stem = (
  a: number,
  b: number,
  z0: number,
  z1: number,
  radius: number,
  material: MaterialName,
): Part => ({ solid: column([a, b], radius, radius, z0, z1), material });

const ball = (center: Vec, radius: number, material: MaterialName, paint?: Painter): Part => ({
  solid: ellipsoid(center, [radius, radius, radius]),
  material,
  ...(paint && { paint }),
});

const block = (min: Vec, max: Vec, material: MaterialName, paint?: Painter): Part => ({
  solid: box(min, max),
  material,
  ...(paint && { paint }),
});

const ground = (create: DetailType['create']): DetailType => ({ place: 'ground', create });
const wall = (create: DetailType['create']): DetailType => ({ place: 'wall', create });
const roof = (create: DetailType['create']): DetailType => ({ place: 'roof', create });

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
  chimney: roof(({ a, b, z, color }) => [
    block([a - 2, b - 2, z - 10], [a + 2, b + 2, z + 2], color ?? 'red'),
    block([a - 3, b - 3, z + 2], [a + 3, b + 3, z + 4], 'gray'),
  ]),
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
    const leaves: [number, number][] = [
      [5, 0],
      [-5, 0],
      [0, 5],
      [0, -5],
      [3.5, 3.5],
      [-3.5, 3.5],
      [3.5, -3.5],
    ];
    return [
      stem(a, b, z, top, 1.4, 'wood'),
      ...leaves.map(([da, db]): Part => ({
        solid: ellipsoid(
          [a + da * size, b + db * size, top + 1 - Math.abs(da + db) * 0.1],
          [2 + Math.abs(da) * 0.7 * size, 2 + Math.abs(db) * 0.7 * size, 1.8],
        ),
        material: 'leaf',
      })),
      ball([a + 1, b + 1, top - 1], 1.5, 'wood'),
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
  surfboard: ground(({ a, b, z, color }) => [
    {
      solid: ellipsoid([a, b, z + 9], [3, 1, 10]),
      material: color ?? 'orange',
      paint: (p, _, tone) => (Math.abs(p[0] - a) < 0.8 ? { color: 'white' } : { tone }),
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
  giant_fruit: roof(({ a, b, z, size, color }) => {
    const radius = 8 * size;
    const center: Vec = [a, b, z + radius - 2];
    return [
      ball(center, radius, color ?? 'orange', (_, normal, tone) => {
        const length = Math.hypot(...normal);
        const shine = (normal[1] - normal[0] + normal[2] * 1.6) / length;
        return shine > 2.02 ? { color: 'white' } : { tone };
      }),
      stem(a, b, center[2] + radius - 1, center[2] + radius + 3, 0.9, 'wood'),
      {
        solid: ellipsoid([a - 1, b + 4, center[2] + radius + 1], [2, 4, 1.5]),
        material: 'leaf',
      },
    ];
  }),
  giant_cone: roof(({ a, b, z, size, color }) => {
    const r = 6.5 * size;
    const rim = z + 14 * size;
    return [
      {
        solid: column([a, b], 1, r, z - 2, rim),
        material: 'straw',
        paint: (p, _, tone) => {
          const waffle = Math.floor(p[0] - p[1] + 40 + p[2]) % 5 === 0;
          const cross = Math.floor(p[0] - p[1] + 200 - p[2]) % 5 === 0;
          return waffle || cross ? { color: 'amber' } : { tone: Math.min(1, tone) as 0 | 1 };
        },
      },
      { solid: ellipsoid([a, b, rim + 2], [r + 1.5, r + 1.5, r]), material: color ?? 'pink' },
      { solid: ellipsoid([a, b, rim + 2 + r], [r - 0.5, r - 0.5, r - 1]), material: 'cream' },
      ball([a, b, rim + 2 + r * 2], 2.2 * size, 'red'),
    ];
  }),
} satisfies Record<string, DetailType>;

export const DETAIL_TYPES: ReadonlySet<string> = new Set(Object.keys(DETAILS));

export function createDetail(detail: DetailArt, roofTop: Vec, main: VolumeArt | null): Part[] {
  const types: Readonly<Record<string, DetailType>> = DETAILS;
  const type = types[detail.type];
  if (!type) throw new Error(`Enfeite desconhecido: "${detail.type}".`);
  const defaultZ = { ground: 1, wall: 0, roof: roofTop[2] }[type.place];
  return type.create({
    a: detail.at?.[0] ?? roofTop[0],
    b: detail.at?.[1] ?? roofTop[1],
    z: detail.z ?? defaultZ,
    color: detail.color,
    size: detail.size,
    main,
  });
}
