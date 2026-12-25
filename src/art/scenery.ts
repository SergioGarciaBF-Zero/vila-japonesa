import {
  animated,
  ball,
  block,
  ground,
  oval,
  PHASES,
  rod,
  stem,
  type DetailType,
} from './detail-kit';
import type { MaterialName } from './palette';
import { darker, type Part } from './raster';
import { box, column, disc, ellipsoid, panel, vault, type Vec } from './solids';

const wheel = (a: number, b: number, z: number, r: number): Part => ({
  solid: disc([a, b, z + r], r, 1.6, 'b'),
  material: 'dark',
  paint: (p, _, tone) =>
    Math.hypot(p[0] - a, p[2] - z - r) < r * 0.45 ? { material: 'gray', tone } : { tone },
});

/** Faixa de janelas em um veículo, nas duas faces visíveis. */
const cabin =
  (z0: number, z1: number, step: number, stripe: MaterialName | null = null) =>
  (p: Vec, n: Vec, tone: 0 | 1 | 2) => {
    if (n[2] > 0.5) return { tone };
    const u = n[1] > 0.5 ? p[0] : p[1];
    if (p[2] > z0 && p[2] < z1 && ((u % step) + step) % step > 1.4) {
      return {
        color: tone < 2 ? ('skyLight' as const) : ('blue' as const),
        glow: 'yellowLight' as const,
      };
    }
    return stripe && p[2] < z0 - 1.5 && p[2] > z0 - 4 ? { material: stripe, tone } : { tone };
  };

/** Natureza, bichos e veículos: enfeites de chão que contam o que acontece no terreno. */
export const SCENERY = {
  pine: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 4 * size, 1.3, 'wood'),
    ...[0, 1, 2].map((i): Part => ({
      solid: column(
        [a, b],
        (6 - i * 1.3) * size,
        (1.8 - i * 0.7) * size,
        z + (3 + i * 5) * size,
        z + (10 + i * 5) * size,
      ),
      material: color ?? 'leaf',
    })),
  ]),
  cactus: ground(({ a, b, z, size, color }) => {
    const green = color ?? 'leaf';
    return [
      { solid: column([a, b], 1.8 * size, 1.8 * size, z, z + 11 * size), material: green },
      ball([a, b, z + 11 * size], 1.8 * size, green),
      ...rod([a, b, z + 5 * size], [a + 4 * size, b - 2, z + 6 * size], 1.1 * size, green),
      ...rod(
        [a + 4 * size, b - 2, z + 6 * size],
        [a + 4 * size, b - 2, z + 10 * size],
        1.1 * size,
        green,
      ),
      ball([a, b, z + 13 * size], 1.2, 'pink'),
    ];
  }),
  rocks: ground(({ a, b, z, size, color }) => [
    { solid: ellipsoid([a, b, z], [5 * size, 4.5 * size, 5 * size], z), material: color ?? 'gray' },
    {
      solid: ellipsoid([a + 5 * size, b + 1, z], [3 * size, 3 * size, 3 * size], z),
      material: color ?? 'gray',
    },
    {
      solid: ellipsoid([a - 1, b + 5 * size, z], [3.5 * size, 3 * size, 2.5 * size], z),
      material: color ?? 'gray',
    },
  ]),
  campfire: {
    ...ground(({ a, b, z, size }) => [
      { solid: column([a, b], 4 * size, 4 * size, z, z + 1), material: 'gray' },
      block([a - 3 * size, b - 0.8, z + 1], [a + 3 * size, b + 0.8, z + 2.6], 'wood'),
      block([a - 0.8, b - 3 * size, z + 1], [a + 0.8, b + 3 * size, z + 2.6], 'wood'),
      {
        solid: column([a, b], 2.2 * size, 0.3, z + 2, z + 8 * size),
        material: 'orange',
        paint: (p) => {
          const hue = p[2] < z + 4.5 ? 'yellowLight' : 'orange';
          return { color: hue, glow: 'yellowLight' };
        },
      },
    ]),
    vent: ({ a, b, z, size }) => [a, b, z + 9 * size],
  },
  /** Fogueira de troncos cortados, empilhados. */
  log_pile: ground(({ a, b, z, size }) =>
    [
      [-3, 0],
      [0, 0],
      [3, 0],
      [-1.5, 1],
      [1.5, 1],
      [0, 2],
    ].map(([u = 0, row = 0]): Part => ({
      solid: disc([a + u * size, b, z + (1.6 + row * 2.6) * size], 1.6 * size, 9 * size, 'b'),
      material: 'wood',
      paint: (_, n, tone) => (n[1] > 0.9 ? { color: 'cream' } : { tone }),
    })),
  ),
  /** Barris em pé. */
  barrels: ground(({ a, b, z, size, color }) =>
    [
      [-3, 0],
      [3, -1],
      [0, 4],
    ].map(([da = 0, db = 0]): Part => ({
      solid: ellipsoid(
        [a + da * size, b + db * size, z + 3.5 * size],
        [3 * size, 3 * size, 6 * size],
        z,
      ),
      material: color ?? 'wood',
      paint: (p, _, tone) => {
        const v = (p[2] - z) / size;
        if (v > 7) return null;
        return (v > 1.5 && v < 2.5) || (v > 5 && v < 6) ? { material: 'gray', tone } : { tone };
      },
    })),
  ),
  /** Roupas no varal. */
  clothesline: ground(({ a, b, z, size }) => {
    const half = 9 * size;
    const clothes: readonly MaterialName[] = ['red', 'white', 'blue', 'yellow'];
    return [
      stem(a - half, b, z, z + 11, 0.8, 'wood'),
      stem(a + half, b, z, z + 11, 0.8, 'wood'),
      block([a - half, b - 0.3, z + 10], [a + half, b + 0.3, z + 10.7], 'white'),
      ...clothes.map((hue, i) =>
        block(
          [a - half + 1.5 + (i * half) / 2, b, z + 4.5 + (i % 2)],
          [a - half + 1.5 + (i * half) / 2 + 3, b + 0.6, z + 10],
          hue,
        ),
      ),
    ];
  }),
  /** Contêiner de carga. `size` 1 mede 14x6. */
  container: ground(({ a, b, z, size, color }) => [
    block(
      [a - 7 * size, b - 3 * size, z],
      [a + 7 * size, b + 3 * size, z + 6 * size],
      color ?? 'red',
      (p, n, tone) =>
        n[2] < 0.5 && (n[1] > 0.5 ? p[0] : p[1]) % 2 < 0.8 ? { tone: darker(tone) } : { tone },
    ),
  ]),
  /** Trem parado na estação, ao longo do terreno. */
  train: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'red';
    const car = (da: number, half: number, material: MaterialName): Part[] => [
      block(
        [a + (da - half) * size, b - 4 * size, z + 2],
        [a + (da + half) * size, b + 4 * size, z + 10 * size],
        material,
        cabin(z + 5.5 * size, z + 8.5 * size, 5, 'white'),
      ),
      {
        solid: vault(
          [a + (da - half) * size, b - 4.5 * size, z + 10 * size],
          [a + (da + half) * size, b + 4.5 * size, z + 12.5 * size],
          'a',
        ),
        material: 'gray',
      },
      ...[-0.6, 0.6].map((k) => wheel(a + (da + k * half) * size, b + 4 * size, z, 1.8)),
    ];
    return [
      {
        solid: box([a - 29 * size, b - 5 * size, z - 1], [a + 29 * size, b + 6 * size, z + 0.4]),
        material: 'gray',
        isGround: true,
        paint: (p, _, tone) =>
          Math.abs(Math.abs(p[1] - b) - 3.4) < 0.8
            ? { color: 'slate' }
            : p[0] % 4 < 1.6
              ? { material: 'wood', tone: 1 }
              : { tone },
      },
      ...car(-18, 8, 'yellow'),
      ...car(0, 8, hue),
      ...car(16.5, 6, hue),
      {
        solid: disc([a + 24 * size, b, z + 6 * size], 4 * size, 6 * size, 'a'),
        material: hue,
        paint: (p, n, tone) =>
          n[0] > 0.5
            ? {
                color: Math.hypot(p[1] - b, p[2] - z - 6 * size) < 1.6 ? 'yellowLight' : 'steel',
                glow: 'yellowLight',
              }
            : { tone },
      },
      {
        solid: column([a + 24 * size, b], 1.3 * size, 2 * size, z + 9 * size, z + 15 * size),
        material: 'dark',
      },
      wheel(a + 24 * size, b + 4 * size, z, 2),
    ];
  }),
  /** Avião de passageiros com o nariz para a direita. */
  plane: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'blue';
    const y = z + 6 * size;
    return [
      ...[-6, 10].map((da) => wheel(a + da * size, b + 2, z, 1.6)),
      oval([a, b, y], [22 * size, 4 * size, 4 * size], 'white', (p, n, tone) => {
        const u = p[0] - a;
        if (n[1] > 0 && Math.abs(p[2] - y - 0.6) < 1 && Math.abs(u) < 15 * size)
          return u % 3 < 1.5 ? { color: 'blue', glow: 'yellowLight' } : { tone };
        if (u > 17 * size && p[2] > y) return { color: 'blueDark' };
        return p[2] < y - 1.2 * size ? { material: hue, tone } : { tone };
      }),
      // Asas em flecha: tiras que recuam conforme se afastam do corpo.
      ...Array.from({ length: 9 }, (_, i): Part[] => {
        const reach = 2 + i * 2;
        const back = i * 1.1;
        return [-1, 1].map((side) => {
          const b0 = b + side * reach * size;
          return block(
            [a - (3 + back) * size, Math.min(b0, b0 + side * 2.1 * size), y - 1.5],
            [a + (5 - back * 1.3) * size, Math.max(b0, b0 + side * 2.1 * size), y - 0.4],
            i > 6 ? hue : 'white',
          );
        });
      }).flat(),
      oval([a + 2 * size, b + 9 * size, y - 3], [3.4 * size, 1.6 * size, 1.6 * size], hue),
      {
        solid: panel([a - 21 * size, b - 0.5, y + 1], [a - 13 * size, b + 0.6, y + 12 * size], 'b'),
        material: hue,
        paint: (p, _, tone) =>
          (p[2] - y) / 12 + (p[0] - a + 21 * size) / 9 < 1.25 * size + 0.35 ? { tone } : null,
      },
      block([a - 21 * size, b - 6 * size, y + 1], [a - 17 * size, b + 6 * size, y + 2], hue),
    ];
  }),
  /** Moinho de geração de energia; as pás giram. */
  wind_turbine: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const top = z + 40 * size;
      const r = 17 * size;
      // Um ciclo leva cada pá ao lugar da próxima.
      const turn = ((phase / PHASES) * 2 * Math.PI) / 3;
      return [
        { solid: column([a, b], 2.4 * size, 1.2 * size, z, top), material: 'white' },
        block([a - 1.5, b - 3, top - 1.5], [a + 1.5, b + 2, top + 2], 'white'),
        {
          solid: disc([a, b + 3, top], r, 1.4, 'b'),
          material: 'white',
          paint: (p, _, tone) => {
            const [u, v] = [p[0] - a, p[2] - top];
            const reach = Math.hypot(u, v);
            for (let i = 0; i < 3; i++) {
              const angle = (i * 2 * Math.PI) / 3 + turn + 0.4;
              const along = u * Math.sin(angle) + v * Math.cos(angle);
              const across = Math.abs(u * Math.cos(angle) - v * Math.sin(angle));
              if (along > 0 && across < 1.9 * size * (1 - along / (r * 1.35)))
                return along > r * 0.78
                  ? { material: color ?? 'red', tone }
                  : { tone: tone === 2 ? 1 : tone };
            }
            return reach < 2 * size ? { material: 'gray', tone } : null;
          },
        },
      ];
    }),
  ),
} satisfies Record<string, DetailType>;
