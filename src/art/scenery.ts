import {
  animated,
  ball,
  block,
  ground,
  oval,
  PHASES,
  porthole,
  rod,
  stem,
  type DetailType,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import { darker, type Part } from './raster';
import { box, column, disc, ellipsoid, gable, panel, vault, type Vec } from './solids';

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
  /** Cipreste: árvore fina e alta. */
  cypress: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 3, 1.2, 'wood'),
    oval([a, b, z + 12 * size], [2.8 * size, 2.8 * size, 10.5 * size], color ?? 'leaf'),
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
  bamboo: ground(({ a, b, z, size, color }) =>
    [
      [0, 0, 24],
      [3, -2, 19],
      [-3, 1, 21],
      [1, 3, 15],
    ].flatMap(([da = 0, db = 0, tall = 0], i): Part[] => {
      const top = z + tall * size;
      return [
        {
          solid: column([a + da, b + db], 1.1, 1, z, top),
          material: color ?? 'leaf',
          paint: (p, _, tone) => (p[2] % 5 < 1 ? { color: 'yellowLight' } : { tone }),
        },
        ...[0, 1, 2].map((k) =>
          oval(
            [a + da + (k % 2 === 0 ? 2.4 : -2.4), b + db + (i % 2), top - k * 3],
            [2.8, 1.2, 1.2],
            color ?? 'leaf',
          ),
        ),
      ];
    }),
  ),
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
  well: ground(({ a, b, z, size, color }) => [
    {
      solid: column([a, b], 4 * size, 4 * size, z, z + 4.5 * size),
      material: 'gray',
      paint: (p, n, tone) =>
        n[2] > 0.5 && Math.hypot(p[0] - a, p[1] - b) < 2.7 * size
          ? { color: 'blueDark' }
          : p[2] % 2.5 < 0.8
            ? { tone: darker(tone) }
            : { tone },
    },
    stem(a - 3.4 * size, b, z, z + 11 * size, 0.7, 'wood'),
    stem(a + 3.4 * size, b, z, z + 11 * size, 0.7, 'wood'),
    {
      solid: gable(
        [a - 5 * size, b - 4 * size, z + 10 * size],
        [a + 5 * size, b + 4 * size, z + 14 * size],
        'a',
      ),
      material: color ?? 'red',
    },
  ]),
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
  /** Parreiras em fileiras, com cachos. */
  vines: ground(({ a, b, z, size, color }) =>
    [-1.5, -0.5, 0.5, 1.5].flatMap((row): Part[] => {
      const line = b + row * 6.5 * size;
      const half = 11 * size;
      return [
        ...[-half, 0, half].map((da) => stem(a + da, line, z, z + 6, 0.7, 'wood')),
        {
          solid: box([a - half, line - 1.4, z + 3], [a + half, line + 1.4, z + 7]),
          material: 'leaf',
          paint: (p, _, tone) => ({ tone: noise(p[0], p[2], 41) > 0.8 ? darker(tone) : tone }),
        },
        ...Array.from({ length: 5 }, (_, i) =>
          ball([a - half + ((i + 0.5) * half) / 2.5, line + 1.6, z + 4], 1.4, color ?? 'purple'),
        ),
      ];
    }),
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
  fuel_pump: ground(({ a, b, z, color }) => [
    block([a - 2, b - 1.5, z], [a + 2, b + 1.5, z + 8], color ?? 'red', (p, n, tone) =>
      n[1] > 0.5 && p[2] > z + 4.5 && p[2] < z + 7 && Math.abs(p[0] - a) < 1.3
        ? { color: 'white', glow: 'yellowLight' }
        : { tone },
    ),
    ...rod([a + 2, b, z + 6], [a + 3.5, b, z + 2], 0.5, 'dark'),
  ]),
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
  /** Guindaste de porto, com o braço sobre a água. */
  crane: ground(({ a, b, z, size, color }) => {
    const top = z + 34 * size;
    const steel = color ?? 'orange';
    const leg = (da: number, db: number): Part =>
      stem(a + da * size, b + db * size, z, top, 1.3, steel);
    return [
      leg(-6, -5),
      leg(6, -5),
      leg(-6, 5),
      leg(6, 5),
      block(
        [a - 7 * size, b + 4 * size, z + 14 * size],
        [a + 7 * size, b + 6 * size, z + 16 * size],
        steel,
      ),
      block(
        [a + 5 * size, b - 6 * size, z + 14 * size],
        [a + 7 * size, b + 6 * size, z + 16 * size],
        steel,
      ),
      block([a - 7 * size, b - 6 * size, top], [a + 7 * size, b + 6 * size, top + 2], steel),
      block(
        [a - 1.6, b - 14 * size, top + 2],
        [a + 1.6, b + 24 * size, top + 4.5],
        steel,
        (p, n, tone) => (n[0] > 0.5 && p[1] % 4 < 1.4 ? { color: 'white' } : { tone }),
      ),
      block(
        [a - 3 * size, b + 1, top + 2],
        [a + 3 * size, b + 7 * size, top + 8 * size],
        'white',
        cabin(top + 4, top + 7, 5),
      ),
      stem(a, b + 19 * size, top - 12 * size, top + 2, 0.4, 'dark'),
      block(
        [a - 3, b + 17 * size, top - 16 * size],
        [a + 3, b + 21 * size, top - 12 * size],
        'blue',
      ),
    ];
  }),
  giraffe: ground(({ a, b, z, size }) => {
    const spots = (p: Vec, _: Vec, tone: 0 | 1 | 2) =>
      Math.sin(p[0] * 1.3 + p[2]) * Math.sin(p[2] * 1.1 - p[1]) > 0.35
        ? { color: 'wood' as const }
        : { tone };
    const neck: Vec = [a - 5 * size, b, z + 12 * size];
    return [
      ...[-3.4, 3.4].flatMap((da) =>
        [-1.3, 1.3].map((db) => stem(a + da * size, b + db, z, z + 9 * size, 0.9, 'yellow')),
      ),
      oval([a, b, z + 10.5 * size], [5.5 * size, 2.8 * size, 3.2 * size], 'yellow', spots),
      ...rod(
        [a - 4 * size, b, z + 12 * size],
        [neck[0] - 2 * size, b, z + 24 * size],
        1.5 * size,
        'yellow',
      ).map((part) => ({ ...part, paint: spots })),
      oval(
        [neck[0] - 3.6 * size, b + 0.4, z + 25 * size],
        [3 * size, 1.6 * size, 1.7 * size],
        'yellow',
      ),
      stem(neck[0] - 2 * size, b, z + 26 * size, z + 29 * size, 0.5, 'wood'),
    ];
  }),
  elephant: ground(({ a, b, z, size, color }) => {
    const gray = color ?? 'gray';
    const head: Vec = [a - 7 * size, b + 1, z + 9 * size];
    return [
      ...[-3.4, 3.4].flatMap((da) =>
        [-1.8, 1.8].map((db) =>
          stem(a + da * size, b + db * size, z, z + 6 * size, 1.7 * size, gray),
        ),
      ),
      oval([a, b, z + 8 * size], [7 * size, 4.6 * size, 5 * size], gray),
      ball(head, 3.8 * size, gray, (p, n, tone) =>
        n[1] > 0 && Math.hypot(p[0] - head[0] + 1, p[2] - head[2] - 1) < 0.9
          ? { color: 'ink' }
          : { tone },
      ),
      oval(
        [head[0] + 2.4 * size, b + 4 * size, head[2]],
        [2.6 * size, 1, 3.2 * size],
        gray,
        (_, __, tone) => ({ material: 'pink', tone }),
      ),
      ...rod(
        [head[0] - 3 * size, head[1], head[2] - 1],
        [head[0] - 6 * size, head[1], z + 2],
        1.4 * size,
        gray,
        0.9,
      ),
      ...rod([head[0] - 6 * size, head[1], z + 2], [head[0] - 8 * size, head[1], z + 4], 0.9, gray),
    ];
  }),
  /** Dinossauro pescoçudo. Branco, parece um esqueleto de museu. */
  dino: ground(({ a, b, z, size, color }) => {
    const skin = color ?? 'green';
    const isBone = skin === 'white';
    const paint = (p: Vec, _: Vec, tone: 0 | 1 | 2) =>
      isBone && p[0] % 3 < 1.1 ? { color: 'slate' as const } : { tone };
    const head: Vec = [a - 13 * size, b, z + 24 * size];
    return [
      ...[-4, 4].flatMap((da) =>
        [-2, 2].map((db) =>
          stem(a + da * size, b + db * size, z, z + 7 * size, (isBone ? 0.9 : 1.9) * size, skin),
        ),
      ),
      oval([a, b, z + 9.5 * size], [8.5 * size, 4.6 * size, 5 * size], skin, paint),
      ...rod(
        [a - 6 * size, b, z + 11 * size],
        [a - 11 * size, b, z + 22 * size],
        2 * size,
        skin,
        1.5 * size,
      ),
      oval(head, [3.8 * size, 2 * size, 2.2 * size], skin, (p, n, tone) =>
        n[1] > 0 && Math.hypot(p[0] - head[0], p[2] - head[2] - 0.8) < 0.9
          ? { color: 'ink' }
          : { tone },
      ),
      ...rod(
        [a + 7 * size, b, z + 9 * size],
        [a + 19 * size, b, z + 4 * size],
        2.4 * size,
        skin,
        0.6,
      ),
    ];
  }),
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
  /** Navio de cruzeiro cheio de andares, sobre a água. */
  cruise: ground(({ a, b, z, size, color }) => {
    const hull = (z1: number): Part => ({
      solid: ellipsoid([a, b, z + 9 * size], [29 * size, 8 * size, 14 * size], z),
      material: color ?? 'blue',
      paint: (p, n, tone) => {
        if (p[2] > z1) return null;
        if (n[2] > 0) return { material: 'wood', tone };
        return p[2] > z1 - 2 * size
          ? { material: 'white', tone }
          : (p[2] - z) / size > 4.5 && (p[2] - z) / size < 6.5 && p[0] % 4 < 1.8
            ? { color: 'skyLight', glow: 'yellowLight' }
            : { tone };
      },
    });
    const deck = (i: number, a0: number, a1: number): Part =>
      block(
        [a + a0 * size, b - (6 - i * 0.8) * size, z + (9 + i * 4) * size],
        [a + a1 * size, b + (6 - i * 0.8) * size, z + (13 + i * 4) * size],
        'white',
        cabin(z + (10 + i * 4) * size, z + (12.2 + i * 4) * size, 3.4),
      );
    return [
      hull(z + 9 * size),
      block(
        [a - 22 * size, b - 5.5 * size, z + 7 * size],
        [a + 20 * size, b + 5.5 * size, z + 9 * size],
        'wood',
      ),
      deck(0, -20, 15),
      deck(1, -18, 12),
      deck(2, -15, 9),
      deck(3, -4, 7),
      ...[-11, -5].map((da): Part => ({
        solid: column([a + da * size, b], 2.6 * size, 2.2 * size, z + 21 * size, z + 30 * size),
        material: color ?? 'blue',
        paint: (p, _, tone) =>
          p[2] > z + 27 * size
            ? { material: 'dark', tone }
            : p[2] > z + 24.5 * size
              ? { material: 'white', tone }
              : { tone },
      })),
      stem(a + 4 * size, b, z + 25 * size, z + 34 * size, 0.6, 'gray'),
    ];
  }),
  /** Submarino de passeio, meio para fora da água. */
  submarine: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'orange';
    const y = z + 5 * size;
    return [
      {
        solid: ellipsoid([a, b, y], [21 * size, 7.5 * size, 8.5 * size], z),
        material: hue,
        paint: (p, n, tone) => {
          if (n[1] > 0 && Math.abs(p[0] - a) < 15 * size) {
            const du = ((p[0] - a + 60 * size) % (7.5 * size)) - 3.75 * size;
            const glass = porthole(Math.hypot(du, p[2] - y - 2 * size) / (2.4 * size), tone);
            if (glass) return glass;
          }
          return Math.abs(p[2] - y + 1.5 * size) < 1 ? { material: 'white', tone } : { tone };
        },
      },
      block(
        [a - 5 * size, b - 3 * size, y + 6 * size],
        [a + 6 * size, b + 3 * size, y + 14 * size],
        hue,
        cabin(y + 9.5 * size, y + 12 * size, 5),
      ),
      ...rod([a + 2 * size, b, y + 14 * size], [a + 2 * size, b, y + 21 * size], 0.9, 'gray'),
      ...rod([a + 2 * size, b, y + 21 * size], [a + 5 * size, b, y + 21 * size], 1.1, 'gray'),
      block(
        [a - 23 * size, b - 0.8, y - 3 * size],
        [a - 17 * size, b + 0.8, y + 8 * size],
        'yellow',
      ),
      block([a - 22 * size, b - 7 * size, y], [a - 17 * size, b + 7 * size, y + 1.5], 'yellow'),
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
