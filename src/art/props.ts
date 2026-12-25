import { ball, block, ground, oval, roof, stem, wall, type DetailType } from './detail-kit';
import { type Part } from './raster';
import { column, disc, panel } from './solids';

/** Enfeites de chão, de fachada e de telhado, para compor o cenário das construções. */
export const PROPS = {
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
  bench: ground(({ a, b, z, color }) => {
    const wood = color ?? 'wood';
    return [
      block([a - 6, b - 2, z], [a - 5, b + 2, z + 3], 'dark'),
      block([a + 5, b - 2, z], [a + 6, b + 2, z + 3], 'dark'),
      block([a - 7, b - 2.5, z + 3], [a + 7, b + 2.5, z + 4.2], wood),
      block([a - 7, b - 3.5, z + 4.5], [a + 7, b - 2.5, z + 8], wood),
    ];
  }),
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
} satisfies Record<string, DetailType>;
