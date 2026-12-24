import {
  animated,
  ball,
  block,
  ground,
  oval,
  roof,
  PHASES,
  segments,
  stem,
  wall,
  type DetailType,
} from './detail-kit';
import type { MaterialName } from './palette';
import { darker, type Part } from './raster';
import { box, column, disc, ellipsoid, gable, hip, panel, type Vec } from './solids';

const CHEERFUL: readonly MaterialName[] = [
  'red',
  'yellow',
  'blue',
  'pink',
  'green',
  'orange',
  'purple',
  'teal',
];

const cheerful = (index: number): MaterialName => CHEERFUL[index % CHEERFUL.length] ?? 'red';

/** Enfeites de chão, de fachada e de telhado, para compor o cenário das construções. */
export const PROPS = {
  /** Piscina com borda clara. `size` 1 mede 20x12. */
  pool: ground(({ a, b, z, size }) => {
    const [w, d] = [10 * size, 6 * size];
    return [
      {
        solid: box([a - w, b - d, z - 1], [a + w, b + d, z + 0.6]),
        material: 'white',
        isGround: true,
        paint: (p, normal, tone) => {
          const border = Math.min(w - Math.abs(p[0] - a), d - Math.abs(p[1] - b));
          if (normal[2] < 0.5 || border < 1.6) return { tone };
          if (border < 3) return { color: 'blue' };
          return { color: (p[0] + p[1] * 2) % 11 < 1.5 ? 'white' : 'skyLight' };
        },
      },
    ];
  }),
  /** Cerquinha nas duas frentes do terreno, com passagem no meio. */
  fence: ground(({ lot, color, z, size }) => {
    const height = 6 * size;
    const { width, depth } = lot;
    const picket =
      (axis: 0 | 1, middle: number) =>
      (p: Vec, normal: Vec, tone: 0 | 1 | 2): { tone: 0 | 1 | 2 } | null => {
        if (axis === 0 && Math.abs(p[0] - middle) < 5) return null;
        const rail = p[2] - z;
        const isRail = (rail > 1 && rail < 2.2) || (rail > 3.4 && rail < 4.6);
        return isRail || p[axis] % 4 < 2 || normal[2] > 0.5 ? { tone } : null;
      };
    return [
      {
        solid: panel([2, 0, z], [width - 2, depth - 2, z + height], 'b'),
        material: color ?? 'white',
        paint: picket(0, width / 2),
      },
      {
        solid: panel([0, 2, z], [width - 2, depth - 2, z + height], 'a'),
        material: color ?? 'white',
        paint: picket(1, depth / 2),
      },
    ];
  }),
  flag: animated(
    roof(({ a, b, z, size, color, phase }) => {
      const top = z + 14 * size;
      const cloth = 9 * size;
      return [
        stem(a, b, z - 3, top, 0.7, 'white'),
        // O pano em três pedaços; a onda corre do mastro para a ponta.
        ...[0, 1, 2].map((i) => {
          const wave = i === 0 ? 0 : Math.sin(((phase - i) / PHASES) * 2 * Math.PI) * i * 0.7;
          return block(
            [a + (cloth * i) / 3, b - 0.5, top - 6 * size + wave],
            [a + (cloth * (i + 1)) / 3, b + 0.5, top - 0.5 + wave],
            color ?? 'red',
          );
        }),
        ball([a, b, top + 0.8], 1.2, 'yellow'),
      ];
    }),
  ),
  /** Poste liso de madeira; `size` é a altura. */
  pole: ground(({ a, b, z, size, color }) => [stem(a, b, z, z + size, 1, color ?? 'white')]),
  helipad: roof(({ a, b, z, size }) => [
    {
      solid: column([a, b], 10 * size, 10 * size, z - 0.5, z + 1),
      material: 'gray',
      paint: (p, normal, tone) => {
        const u = Math.abs(p[0] - a) / size;
        const v = Math.abs(p[1] - b) / size;
        const isLetter = (u > 2.6 && u < 4.4 && v < 5) || (u < 3 && v < 1);
        const isRing = Math.hypot(u, v) > 8;
        return normal[2] > 0.5 && (isLetter || isRing) ? { color: 'white' } : { tone };
      },
    },
  ]),
  antenna: roof(({ a, b, z, size }) => [
    stem(a, b, z - 1, z + 16 * size, 0.8, 'gray'),
    stem(a, b, z + 5 * size, z + 6 * size, 2.6, 'white'),
    ball([a, b, z + 16 * size], 1.6, 'red'),
  ]),
  water_tank: roof(({ a, b, z, size, color }) => [
    { solid: column([a, b], 5 * size, 5 * size, z, z + 8 * size), material: color ?? 'blue' },
    { solid: column([a, b], 5.5 * size, 1, z + 8 * size, z + 11 * size), material: 'gray' },
  ]),
  /** Sacadas na frente, uma por andar. `size` é a quantidade de andares. */
  balconies: wall(({ main, size, color }) => {
    if (!main) return [];
    const [a, b] = main.at;
    const front = b + main.size[1];
    const floor = main.height / size;
    const middle = a + main.size[0] / 2;
    const half = main.size[0] * 0.3;
    return Array.from({ length: Math.max(0, Math.round(size) - 1) }, (_, i): Part => {
      const z = main.z + floor * (i + 1) - 1;
      return block(
        [middle - half, front, z],
        [middle + half, front + 4, z + 5],
        color ?? 'white',
        (p, normal, tone) => {
          if (normal[2] > 0.5 || p[2] - z < 1.5 || p[2] - z > 4) return { tone };
          const along = normal[1] > 0.5 ? p[0] - middle + 40 : p[1];
          return along % 3 < 1.2 ? { tone } : { tone: 2 };
        },
      );
    });
  }),
  /** Varanda com colunas e telhadinho triangular. */
  portico: wall(({ main, size, color }) => {
    if (!main) return [];
    const front = main.at[1] + main.size[1];
    const middle = main.at[0] + main.size[0] / 2;
    const half = 9 * size;
    const top = main.z + main.height - 3;
    return [
      ...[-1, -0.38, 0.38, 1].map((side) =>
        stem(middle + side * (half - 1.5), front + 5, 1, top, 1.2, 'white'),
      ),
      {
        solid: gable([middle - half, front - 2, top], [middle + half, front + 7, top + 7], 'b'),
        material: color ?? 'red',
        paint: (_, normal, tone) => (normal[2] === 0 ? { material: 'white', tone } : { tone }),
      },
    ];
  }),
  ladder: ground(({ a, b, z, size }) => {
    const top = z + 10 * size;
    return [
      {
        solid: panel([a - 2.5, b - 1, z], [a + 2.5, b, top], 'b'),
        material: 'wood',
        paint: (p, _, tone) =>
          Math.abs(p[0] - a) > 1.4 || (p[2] - z) % 3 < 1.1
            ? { tone: Math.min(1, tone) as 0 | 1 }
            : null,
      },
    ];
  }),
  lamp: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 2, 1.7, 'dark'),
    stem(a, b, z, z + 13 * size, 0.8, 'dark'),
    ball([a, b, z + 14.5 * size], 2.4, color ?? 'yellow', (_, __, tone) => ({
      tone: tone === 0 ? 0 : 1,
      glow: tone === 0 ? 'white' : 'yellowLight',
    })),
    stem(a, b, z + 16.5 * size, z + 17.5 * size, 1.4, 'dark'),
  ]),
  bench: ground(({ a, b, z, color }) => {
    const wood = color ?? 'wood';
    return [
      block([a - 6, b - 2, z], [a - 5, b + 2, z + 3], 'dark'),
      block([a + 5, b - 2, z], [a + 6, b + 2, z + 3], 'dark'),
      block([a - 7, b - 2.5, z + 3], [a + 7, b + 2.5, z + 4.2], wood),
      block([a - 7, b - 3.5, z + 4.5], [a + 7, b - 2.5, z + 8], wood),
    ];
  }),
  table: ground(({ a, b, z, color }) => [
    stem(a, b, z, z + 4, 0.8, 'dark'),
    { solid: column([a, b], 3.4, 3.4, z + 4, z + 5), material: color ?? 'white' },
    stem(a - 5, b, z, z + 3, 1.3, 'wood'),
    stem(a + 5, b, z, z + 3, 1.3, 'wood'),
  ]),
  fountain: ground(({ a, b, z, size, color }) => {
    const r = 9 * size;
    const basin = (radius: number, z0: number, z1: number): Part => ({
      solid: column([a, b], radius * 0.85, radius, z0, z1),
      material: color ?? 'white',
      paint: (p, normal, tone) => {
        const reach = Math.hypot(p[0] - a, p[1] - b);
        if (normal[2] < 0.5 || reach > radius - 1.5) return { tone };
        return { color: reach % 4 < 1.2 ? 'white' : 'skyLight' };
      },
    });
    return [
      basin(r, z, z + 4 * size),
      stem(a, b, z, z + 10 * size, 1.6 * size, color ?? 'white'),
      basin(r * 0.5, z + 9 * size, z + 11.5 * size),
      oval([a, b, z + 13 * size], [2 * size, 2 * size, 4 * size], 'blue'),
    ];
  }),
  hedge: ground(({ a, b, z, size, color }) => [
    block([a - 7 * size, b - 2, z], [a + 7 * size, b + 2, z + 5], color ?? 'leaf'),
  ]),
  /** Canteiro comprido com flores de várias cores. */
  flower_bed: ground(({ a, b, z, size, color }) => {
    const half = 7 * size;
    return [
      block([a - half, b - 4, z], [a + half, b + 4, z + 2], 'cream'),
      block([a - half + 1, b - 3, z + 2], [a + half - 1, b + 3, z + 3.2], 'leaf'),
      ...Array.from({ length: Math.round(8 * size) }, (_, i) =>
        ball(
          [a - half + 2.5 + (i >> 1) * 3.4, b + (i % 2 === 0 ? -1.6 : 1.6), z + 4.5],
          1.5,
          color ?? cheerful(i * 3),
        ),
      ),
    ];
  }),
  /** Fileiras de plantação. */
  crops: ground(({ a, b, z, size, color }) => {
    const half = 11 * size;
    return Array.from({ length: 4 }, (_, row) => row).flatMap((row) => {
      const line = b + (row - 1.5) * 5.5 * size;
      return [
        {
          solid: ellipsoid([a, line, z - 0.5], [half, 2.4, 2], z - 1),
          material: 'wood' as const,
        },
        ...Array.from({ length: 5 }, (_, i) =>
          oval(
            [a + (i - 2) * 4.2 * size, line, z + 2.5],
            [1.7, 1.7, 2.6],
            row % 2 === 0 ? 'leaf' : (color ?? 'orange'),
          ),
        ),
      ];
    });
  }),
  hay: ground(({ a, b, z, size }) => [
    {
      solid: disc([a, b, z + 4 * size], 4 * size, 8 * size, 'b'),
      material: 'straw',
      paint: (p, normal, tone) =>
        normal[1] > 0.9 && Math.hypot(p[0] - a, p[2] - z - 4 * size) % 2 < 0.8
          ? { color: 'amber' }
          : { tone },
    },
  ]),
  cow: ground(({ a, b, z }) => [
    ...[-3, 3].flatMap((da) =>
      [-1.3, 1.3].map((db) => stem(a + da, b + db, z, z + 4, 0.8, 'white')),
    ),
    oval([a, b, z + 6], [5.5, 3, 3.2], 'white', (p, _, tone) =>
      Math.sin(p[0] * 1.1 + 1) + Math.sin(p[2] * 1.3 + p[1]) > 0.75 ? { color: 'ink' } : { tone },
    ),
    oval([a - 6, b + 0.5, z + 8], [2.4, 2, 2.2], 'white', (p, _, tone) =>
      p[0] < a - 7 ? { material: 'pink', tone } : { tone },
    ),
  ]),
  silo: ground(({ a, b, z, size, color }) => [
    {
      solid: column([a, b], 7 * size, 7 * size, z, z + 30 * size),
      material: color ?? 'gray',
      paint: (p, _, tone) => ((p[2] - z) % 6 < 1 ? { tone: darker(tone) } : { tone }),
    },
    {
      solid: ellipsoid([a, b, z + 30 * size], [7.5 * size, 7.5 * size, 7 * size], z + 30 * size),
      material: 'red',
    },
  ]),
  /** Barquinho a vela. */
  boat: animated(
    ground(({ a, b, z: water, size, color, phase }) => {
      const hull = color ?? 'red';
      // Sobe e desce uma vez por volta: 0, 1, 2, 1.
      const z = water + (2 - Math.abs(phase - 2)) * 0.8;
      return [
        {
          solid: ellipsoid([a, b, z + 3.5], [9 * size, 4 * size, 5], z),
          material: hull,
          paint: (p, normal, tone) => {
            if (p[2] > z + 3.5) return null;
            return normal[2] < 0 && p[2] > z + 2.4 ? { material: 'white', tone } : { tone };
          },
        },
        block([a - 6 * size, b - 2 * size, z + 2], [a + 6 * size, b + 2 * size, z + 3.2], 'wood'),
        stem(a, b, z + 2, z + 22 * size, 0.8, 'wood'),
        {
          solid: panel([a + 1, b - 1, z + 6], [a + 9 * size, b, z + 21 * size], 'b'),
          material: 'white',
          paint: (p, _, tone) =>
            (p[0] - a) / (9 * size) + (p[2] - z - 6) / (15 * size) < 1
              ? (p[2] - z) % 7 < 2
                ? { material: hull, tone }
                : { tone }
              : null,
        },
      ];
    }),
  ),
  lighthouse: ground(({ a, b, z, size, color }) => {
    const top = z + 40 * size;
    return [
      {
        solid: column([a, b], 6 * size, 4 * size, z, top),
        material: color ?? 'red',
        paint: (p, _, tone) =>
          Math.floor((p[2] - z) / (8 * size)) % 2 === 0 ? { tone } : { material: 'white', tone },
      },
      { solid: column([a, b], 6 * size, 6 * size, top, top + 2), material: 'white' },
      {
        solid: column([a, b], 3.4 * size, 3.4 * size, top + 2, top + 8 * size),
        material: 'yellow',
        paint: (_, __, tone) => ({ tone: tone === 2 ? 1 : 0 }),
      },
      {
        solid: column([a, b], 5 * size, 0.5, top + 8 * size, top + 14 * size),
        material: color ?? 'red',
      },
    ];
  }),
  /** Píer de madeira sobre estacas, indo em direção à frente. `size` 1 mede 8x24. */
  pier: ground(({ a, b, z, size }) => [
    ...[-10, 0, 10].flatMap((db) =>
      [-3.5, 3.5].map((da) => stem(a + da, b + db * size, z, z + 6, 0.9, 'wood')),
    ),
    block([a - 4, b - 12 * size, z + 3], [a + 4, b + 12 * size, z + 4.5], 'wood', (p, _, tone) => ({
      tone: p[1] % 3 < 1 ? darker(tone) : tone,
    })),
  ]),
  /** Letreiro de cinema com lâmpadas em volta. */
  marquee: wall(({ main, z, color, size }) => {
    if (!main) return [];
    const front = main.at[1] + main.size[1];
    const middle = main.at[0] + main.size[0] / 2;
    const half = 15 * size;
    const height = z || main.z + main.height * 0.42;
    return [
      block(
        [middle - half, front, height],
        [middle + half, front + 5, height + 9],
        color ?? 'red',
        (p, normal, tone) => {
          if (normal[2] > 0.5) return { tone };
          const u = normal[1] > 0.5 ? p[0] - middle + half : p[1] - front + 0.5;
          const v = p[2] - height;
          if (v < 2 || v > 7) return Math.floor(u) % 3 === 0 ? { color: 'yellowLight' } : { tone };
          if (normal[1] < 0.5) return { material: 'white', tone };
          const isText = v > 3 && v < 6 && u > 3 && u < half * 2 - 3 && Math.floor(u) % 5 !== 0;
          return isText ? { color: 'slate' } : { color: 'white' };
        },
      ),
    ];
  }),
  /** Letreiro vertical preso na quina. */
  blade_sign: wall(({ main, z, color, size }) => {
    if (!main) return [];
    const a = main.at[0] + main.size[0] - 3;
    const front = main.at[1] + main.size[1];
    const base = z || main.z + main.height * 0.4;
    const tall = 22 * size;
    return [
      block(
        [a - 1.5, front, base],
        [a + 1.5, front + 6, base + tall],
        color ?? 'red',
        (p, normal, tone) => {
          const v = p[2] - base;
          const isLetter = normal[0] > 0.5 && v > 2 && v < tall - 2 && Math.floor(v) % 5 < 3;
          return isLetter && Math.abs(p[1] - front - 3) < 1.6 ? { color: 'yellowLight' } : { tone };
        },
      ),
    ];
  }),
  carousel: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const r = 11 * size;
      const turn = phase / PHASES;
      return [
        { solid: column([a, b], r, r, z, z + 2), material: color ?? 'red' },
        stem(a, b, z, z + 14 * size, 2.5, 'yellow'),
        ...Array.from({ length: 6 }, (_, i) => {
          const angle = ((i + turn * 2) * Math.PI) / 3 + 0.4;
          const [pa, pb] = [a + Math.cos(angle) * (r - 2.5), b + Math.sin(angle) * (r - 2.5)];
          return [
            stem(pa, pb, z + 2, z + 14 * size, 0.6, 'yellow'),
            oval([pa, pb, z + 6], [2.2, 1.6, 2], i % 2 === 0 ? 'blue' : 'pink'),
          ];
        }).flat(),
        { solid: column([a, b], r + 1, r + 1, z + 13 * size, z + 15 * size), material: 'yellow' },
        {
          solid: column([a, b], r + 1.5, 1, z + 15 * size, z + 24 * size),
          material: color ?? 'red',
          paint: segments(a, b, 14, turn),
        },
        ball([a, b, z + 25 * size], 1.8, 'yellow'),
      ];
    }),
  ),
  tent: ground(({ a, b, z, size, color }) => {
    const r = 9 * size;
    return [
      {
        solid: column([a, b], r, r, z, z + 9 * size),
        material: color ?? 'blue',
        paint: segments(a, b, 14),
      },
      {
        solid: column([a, b], r + 1.5, 0.8, z + 9 * size, z + 21 * size),
        material: color ?? 'blue',
        paint: segments(a, b, 14),
      },
      stem(a, b, z + 20 * size, z + 26 * size, 0.6, 'white'),
      block([a, b - 0.4, z + 23 * size], [a + 5, b + 0.4, z + 26 * size], 'yellow'),
    ];
  }),
  ferris_wheel: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const r = 22 * size;
      const hub: Vec = [a, b, z + r + 6];
      const cabins = 8;
      // Um ciclo leva cada cabine ao lugar da próxima de mesma cor.
      const turn = ((phase / PHASES) * 2 * (2 * Math.PI)) / cabins;
      const colorOf = (i: number): MaterialName => (i % 2 === 0 ? 'red' : 'yellow');
      const wheel = (db: number): Part => ({
        solid: disc([a, b + db, hub[2]], r, 1.4, 'b'),
        material: color ?? 'white',
        paint: (p, _, tone) => {
          const da = p[0] - a;
          const dz = p[2] - hub[2];
          const reach = Math.hypot(da, dz);
          if (reach < 3.5 || reach > r - 2) return { tone };
          if (Math.abs(reach - r * 0.6) < 0.8) return { material: 'gray', tone };
          for (let i = 0; i < cabins / 2; i++) {
            const angle = (i * Math.PI) / (cabins / 2) - turn;
            if (Math.abs(da * Math.sin(angle) - dz * Math.cos(angle)) < 0.8) return { tone };
          }
          return null;
        },
      });
      const legs = [-1, 1].flatMap((side) =>
        Array.from({ length: 9 }, (_, i) =>
          ball([a + side * (12 - i * 1.4) * size, b + 4, z + (i * (r + 6)) / 8], 1.6, 'blue'),
        ),
      );
      return [
        ...legs,
        wheel(-3),
        wheel(2),
        ball([a, b + 3, hub[2]], 3, 'yellow'),
        ...Array.from({ length: cabins }, (_, i) => {
          const angle = (i * 2 * Math.PI) / cabins - turn;
          const ca = a + Math.cos(angle) * r;
          const cz = hub[2] + Math.sin(angle) * r;
          return [
            block([ca - 3, b - 3, cz - 5], [ca + 3, b + 3, cz], colorOf(i), (p, normal, tone) =>
              normal[2] < 0.5 && p[2] > cz - 3 ? { color: tone < 2 ? 'white' : 'mist' } : { tone },
            ),
            {
              solid: hip([ca - 3.5, b - 3.5, cz], [ca + 3.5, b + 3.5, cz + 2]),
              material: colorOf(i),
            },
          ];
        }).flat(),
      ];
    }),
  ),
  /** Montanha-russa: uma onda de trilhos sobre postes. `size` 1 mede 44 de comprimento. */
  coaster: ground(({ a, b, z, size, color }) => {
    const length = 44 * size;
    const steps = Math.round(length);
    const heightAt = (t: number): number =>
      8 + 15 * Math.sin(t * Math.PI * 2 - 0.7) ** 2 * (1 - t * 0.45);
    return Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const pa = a - length / 2 + t * length;
      const top = z + heightAt(t) * size;
      const track = block(
        [pa - 0.8, b - 1.5, top - 1],
        [pa + 0.8, b + 1.5, top + 0.8],
        color ?? 'red',
      );
      return i % 7 === 0 ? [track, stem(pa, b, z, top - 1, 0.7, 'white')] : [track];
    }).flat();
  }),
  /** Bondinho ou carrinho da montanha-russa e de estacionamento. */
  cart: ground(({ a, b, z, color }) => [
    block([a - 5, b - 2.5, z + 1], [a + 5, b + 2.5, z + 4], color ?? 'red'),
    block([a - 3, b - 2, z + 4], [a + 3, b + 2, z + 7], 'white', (p, normal, tone) =>
      normal[2] < 0.5 && p[2] < z + 6 ? { color: tone < 2 ? 'skyLight' : 'blue' } : { tone },
    ),
    ...[-3, 3].map((da): Part => ({
      solid: disc([a + da, b + 2.5, z + 1.5], 1.6, 1.4, 'b'),
      material: 'dark',
    })),
  ]),
  /** Copa grande para casas na árvore. */
  canopy: ground(({ a, b, z, size, color }) => {
    const leaf = color ?? 'leaf';
    return [
      oval([a, b, z], [9 * size, 9 * size, 7 * size], leaf),
      oval([a + 6 * size, b - 5 * size, z - 3 * size], [6 * size, 6 * size, 5 * size], leaf),
      oval([a - 6 * size, b + 3 * size, z - 2 * size], [6 * size, 5 * size, 5 * size], leaf),
      oval([a + 1 * size, b - 2 * size, z + 5 * size], [5 * size, 5 * size, 5 * size], leaf),
    ];
  }),
  /** Balão de ar quente com cesto. */
  balloon: ground(({ a, b, z, size, color }) => {
    const r = 13 * size;
    const center: Vec = [a, b, z + 32 * size];
    return [
      block([a - 3.5, b - 3.5, z + 3], [a + 3.5, b + 3.5, z + 9], 'wood', (p, normal, tone) => ({
        tone: normal[2] < 0.5 && p[2] % 2 < 1 ? darker(tone) : tone,
      })),
      ...[-3, 3].flatMap((da) =>
        [-3, 3].map((db) => stem(a + da, b + db, z + 9, z + 19 * size, 0.5, 'dark')),
      ),
      {
        solid: column([a, b], 3.5, r * 0.82, z + 15 * size, z + 25 * size),
        material: color ?? 'red',
        paint: segments(a, b, 12),
      },
      oval(center, [r, r, r * 1.05], color ?? 'red', (p, normal, tone) => {
        if (Math.abs(p[2] - center[2]) < 2) return { material: 'yellow', tone };
        return segments(a, b, 12)(p, normal, tone);
      }),
    ];
  }),
  /** Chapéu de cogumelo, com pintas. */
  mushroom_cap: roof(({ a, b, z, size, color }) => {
    const r = 15 * size;
    return [
      {
        solid: ellipsoid([a, b, z], [r, r, r * 0.95], z),
        material: color ?? 'red',
        paint: (p, normal, tone) => {
          if (normal[2] <= 0) return { material: 'cream', tone };
          const spots = [
            [0.1, 0.62, 0.62],
            [0.7, 0.05, 0.6],
            [0.62, 0.62, 0.3],
            [-0.2, 0.05, 0.95],
            [-0.62, 0.6, 0.35],
            [0.6, -0.62, 0.35],
          ] as const;
          const isSpot = spots.some(
            ([sa, sb, sz]) =>
              Math.hypot((p[0] - a) / r - sa, (p[1] - b) / r - sb, (p[2] - z) / (r * 0.95) - sz) <
              0.24,
          );
          return isSpot ? { material: 'white', tone } : { tone };
        },
      },
    ];
  }),
} satisfies Record<string, DetailType>;
