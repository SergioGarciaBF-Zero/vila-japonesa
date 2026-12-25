import {
  animated,
  ball,
  block,
  oval,
  PHASES,
  porthole,
  rod,
  roof,
  segments,
  stem,
  type DetailType,
} from './detail-kit';
import type { MaterialName } from './palette';
import { darker, type Part } from './raster';
import { column, disc, ellipsoid, type Vec } from './solids';

const TOYS: readonly MaterialName[] = ['red', 'yellow', 'blue', 'green', 'pink', 'purple'];
const toy = (i: number): MaterialName => TOYS[i % TOYS.length] ?? 'red';

/** Mais produtos gigantes de telhado: cada loja se reconhece de longe pelo seu. */
export const GOODS = {
  giant_coconut: roof(({ a, b, z, size, color }) => {
    const r = 8 * size;
    const top = z + r * 1.5;
    return [
      {
        solid: ellipsoid([a, b, z + r * 0.8], [r, r, r], z - 2),
        material: color ?? 'green',
        paint: (p, _, tone) => (p[2] > top ? null : { tone }),
      },
      { solid: column([a, b], r * 0.7, r * 0.62, top - 2, top), material: 'white' },
      ...rod([a, b, top], [a + 4 * size, b - 4 * size, top + 9 * size], 0.8, 'red'),
      { solid: column([a - 4 * size, b + 1], 4 * size, 0.5, top + 5, top + 8), material: 'yellow' },
      stem(a - 4 * size, b + 1, top - 1, top + 6, 0.5, 'wood'),
    ];
  }),
  giant_flower: roof(({ a, b, z, size, color }) => {
    const top = z + 15 * size;
    const petals = 7;
    return [
      stem(a, b, z - 2, top, 1.3, 'leaf'),
      oval([a - 4 * size, b, z + 6 * size], [4 * size, 1.5, 2 * size], 'leaf'),
      ...Array.from({ length: petals }, (_, i) => {
        const angle = (i * 2 * Math.PI) / petals + 0.3;
        return ball(
          [a + Math.cos(angle) * 6 * size, b + 1, top + Math.sin(angle) * 6 * size],
          3.6 * size,
          color ?? 'pink',
        );
      }),
      ball([a, b + 3, top], 4 * size, 'yellow'),
    ];
  }),
  /** Poste listrado de barbearia; as faixas sobem. */
  barber_pole: animated(
    roof(({ a, b, z, size, phase }) => {
      const r = 3.6 * size;
      const top = z + 20 * size;
      return [
        { solid: column([a, b], r + 1.5, r + 1, z - 1, z + 3), material: 'gray' },
        {
          solid: column([a, b], r, r, z + 3, top),
          material: 'white',
          paint: (p, _, tone) => {
            const angle = Math.atan2(p[1] - b, p[0] - a) / Math.PI;
            const wave = (p[2] / 6 + angle * 1.5 - (phase / PHASES) * 3 + 30) % 3;
            return wave < 1
              ? { material: 'red', tone }
              : wave < 1.5
                ? { tone }
                : wave < 2.3
                  ? { material: 'blue', tone }
                  : { tone };
          },
        },
        { solid: column([a, b], r + 1, r + 1, top, top + 2), material: 'gray' },
        ball([a, b, top + 2 + r * 0.7], r * 0.9, 'white', (_, __, tone) => ({
          tone,
          glow: 'yellowLight',
        })),
      ];
    }),
  ),
  giant_burger: roof(({ a, b, z, size }) => {
    const r = 10 * size;
    const layer = (radius: number, z0: number, z1: number, material: MaterialName): Part => ({
      solid: column([a, b], radius, radius, z + z0 * size, z + z1 * size),
      material,
    });
    return [
      layer(r * 0.9, -1, 3, 'straw'),
      layer(r + 1, 3, 4.6, 'leaf'),
      layer(r, 4.6, 7.6, 'wood'),
      layer(r + 0.6, 7.6, 8.8, 'yellow'),
      layer(r * 0.95, 8.8, 10.4, 'red'),
      {
        solid: ellipsoid([a, b, z + 10.4 * size], [r, r, 8 * size], z + 10.4 * size),
        material: 'orange',
        paint: (p, normal, tone) =>
          normal[2] > 0 && Math.sin(p[0] * 1.7) * Math.sin(p[1] * 1.7) > 0.72
            ? { color: 'creamLight' }
            : { material: tone === 2 ? 'orange' : 'straw', tone: tone === 0 ? 1 : 2 },
      },
    ];
  }),
  /** Máquina de lavar com a porta redonda e bolhas de sabão. */
  washer: roof(({ a, b, z, size, color }) => {
    const [w, h] = [8 * size, 17 * size];
    return [
      block([a - w, b - w, z - 1], [a + w, b + w, z + h], 'white', (p, normal, tone) => {
        if (normal[1] < 0.5) return { tone };
        const u = p[0] - a;
        const v = p[2] - z;
        if (v > h * 0.82)
          return u > w * 0.3 && u < w * 0.6 ? { color: 'red' } : { material: 'gray', tone };
        const reach = Math.hypot(u, v - h * 0.42) / size;
        if (reach < 4)
          return { color: (u + v * 2) % 6 < 2 ? 'white' : 'skyLight', glow: 'yellowLight' };
        return reach < 5.6 ? { material: color ?? 'blue', tone: 1 } : { tone };
      }),
      ...[
        [-3, 0, 3, 3.2],
        [3, -2, 4, 2.6],
        [0, 3, 8, 2.2],
        [5, 3, 9, 1.6],
      ].map(([da = 0, db = 0, dz = 0, r = 1]) =>
        ball([a + da, b + db, z + h + dz], r, 'white', (_, n, tone) => ({
          color: tone === 0 ? 'white' : n[2] > 0 ? 'skyLight' : 'blue',
        })),
      ),
    ];
  }),
  /** Livro em pé, com a capa virada para a frente. */
  giant_book: roof(({ a, b, z, size, color }) => {
    const [w, d, h] = [8 * size, 3 * size, 20 * size];
    return [
      block([a - w + 1, b - d + 1, z], [a + w - 1, b + d - 1, z + h - 1], 'white', (p, n, tone) =>
        n[2] < 0.5 && Math.floor(p[1]) % 2 === 0 ? { tone: 2 } : { tone },
      ),
      block([a - w, b - d, z - 1], [a + w, b - d + 1, z + h], color ?? 'red'),
      block([a - w, b + d - 1, z - 1], [a + w, b + d, z + h], color ?? 'red', (p, n, tone) => {
        const u = Math.abs(p[0] - a) / size;
        const v = (p[2] - z) / size;
        if (n[1] > 0.5 && ((v > 12 && v < 14 && u < 5) || (v > 15 && v < 17 && u < 3.5)))
          return { color: 'yellowLight' };
        return n[1] > 0.5 && Math.hypot(u, v - 6) < 2.6 ? { color: 'yellow' } : { tone };
      }),
      block([a - w - 1, b - d, z - 1], [a - w + 1, b + d, z + h], color ?? 'red'),
    ];
  }),
  giant_cupcake: roof(({ a, b, z, size, color }) => {
    const r = 7 * size;
    const cream = z + 9 * size;
    return [
      {
        solid: column([a, b], r * 0.72, r, z - 1, cream),
        material: 'wood',
        paint: segments(a, b, 18),
      },
      oval([a, b, cream + 1], [r + 1.5, r + 1.5, 4 * size], color ?? 'pink'),
      oval([a, b, cream + 5 * size], [r * 0.8, r * 0.8, 3.5 * size], color ?? 'pink'),
      oval([a, b, cream + 8.5 * size], [r * 0.48, r * 0.48, 3 * size], color ?? 'pink'),
      ball([a, b, cream + 12 * size], 2.2 * size, 'red'),
    ];
  }),
  lollipop: roof(({ a, b, z, size, color }) => {
    const r = 5.5 * size;
    const middle = z + 14 * size;
    return [
      stem(a, b, z - 1, middle, 0.8, 'white'),
      {
        solid: disc([a, b, middle], r, 2.5, 'b'),
        material: color ?? 'red',
        paint: (p, _, tone) => {
          const angle = Math.atan2(p[2] - middle, p[0] - a) / Math.PI;
          const reach = Math.hypot(p[0] - a, p[2] - middle) / r;
          return (reach * 2 + angle + 4) % 1 < 0.5 ? { tone } : { material: 'white', tone };
        },
      },
    ];
  }),
  /** Bicicleta enorme: duas rodas com raios e o quadro. */
  giant_bicycle: roof(({ a, b, z, size, color }) => {
    const r = 6.5 * size;
    const y = z + r;
    const wheel = (da: number): Part => ({
      solid: disc([a + da, b, y], r, 1.4, 'b'),
      material: 'dark',
      paint: (p, _, tone) => {
        const [u, v] = [p[0] - a - da, p[2] - y];
        const reach = Math.hypot(u, v);
        if (reach > r - 1.7) return { tone };
        const spoke = ((Math.atan2(v, u) / Math.PI) * 4 + 8) % 1;
        return reach < 1.5 || spoke < 0.13 ? { material: 'gray', tone } : null;
      },
    });
    const half = 8.5 * size;
    const seat: Vec = [a - 3 * size, b + 1, y + 9 * size];
    const crank: Vec = [a - size, b + 1, y];
    const front: Vec = [a + 5.5 * size, b + 1, y + 8 * size];
    const tube = color ?? 'red';
    return [
      wheel(-half),
      wheel(half),
      ...rod([a - half, b + 1, y], seat, 0.9, tube),
      ...rod([a - half, b + 1, y], crank, 0.9, tube),
      ...rod(crank, seat, 0.9, tube),
      ...rod(crank, front, 0.9, tube),
      ...rod(seat, front, 0.9, tube),
      ...rod([a + half, b + 1, y], [front[0], b + 1, y + 12 * size], 0.9, tube),
      oval([seat[0], b + 1, seat[2] + 1.5], [3 * size, 1.5, 1.2], 'dark'),
      ...rod([front[0], b - 2, y + 12.5 * size], [front[0], b + 4, y + 12.5 * size], 0.8, 'dark'),
    ];
  }),
  giant_bottle: roof(({ a, b, z, size, color }) => {
    const r = 5 * size;
    return [
      {
        solid: column([a, b], r, r, z - 1, z + 11 * size),
        material: color ?? 'orange',
        paint: (p, _, tone) =>
          p[2] > z + 3 * size && p[2] < z + 8.5 * size ? { material: 'white', tone } : { tone },
      },
      {
        solid: column([a, b], r, r * 0.5, z + 11 * size, z + 14 * size),
        material: color ?? 'orange',
      },
      {
        solid: column([a, b], r * 0.7, r * 0.7, z + 14 * size, z + 17.5 * size),
        material: 'white',
      },
    ];
  }),
  /** Pato de borracha. */
  giant_duck: roof(({ a, b, z, size, color }) => {
    const body = color ?? 'yellow';
    const head: Vec = [a - 3 * size, b + 3 * size, z + 13 * size];
    return [
      oval([a, b, z + 5 * size], [9.5 * size, 7 * size, 6 * size], body),
      ...rod(
        [a + 7 * size, b, z + 7 * size],
        [a + 11 * size, b, z + 11 * size],
        2.6 * size,
        body,
        1,
      ),
      oval([a + 2 * size, b + 5.5 * size, z + 6 * size], [5 * size, 2.5 * size, 3.5 * size], body),
      ball(head, 5.6 * size, body, (p, n, tone) => {
        const u = p[0] - head[0];
        const v = p[2] - head[2];
        return n[1] > 0 && Math.hypot(u - 0.5 * size, v - 1.6 * size) < 1.3 * size
          ? { color: 'ink' }
          : { tone };
      }),
      oval(
        [head[0] - 4 * size, head[1] + 4 * size, head[2] - 1 * size],
        [3 * size, 2.6 * size, 1.5 * size],
        'orange',
      ),
    ];
  }),
  /** Pilha de cubos de brinquedo. */
  toy_blocks: roof(({ a, b, z, size }) => {
    const s = 6 * size;
    return [
      [-1, 0, 0],
      [0, 0, 0],
      [-0.4, 0, 1],
      [0.2, 1, 0],
    ].map(([da = 0, db = 0, dz = 0], i) => {
      const [a0, b0, z0] = [a + da * s, b + db * s, z + dz * s];
      return block([a0, b0, z0], [a0 + s, b0 + s, z0 + s], toy(i + 1), (p, n, tone) => {
        const u = Math.abs((n[0] > 0.5 ? p[1] - b0 : p[0] - a0) / s - 0.5);
        const v = Math.abs((n[2] > 0.5 ? p[1] - b0 : p[2] - z0) / s - 0.5);
        return u < 0.22 && v < 0.22 ? { color: 'white' } : { tone };
      });
    });
  }),
  giant_dumbbell: roof(({ a, b, z, size, color }) => {
    const y = z + 8 * size;
    const plate = (da: number, r: number, w: number, material: MaterialName): Part => ({
      solid: disc([a + da * size, b, y], r * size, w * size, 'a'),
      material,
      paint: (p, n, tone) =>
        n[0] > 0.5 && Math.hypot(p[1] - b, p[2] - y) < 2.4 * size
          ? { material: 'gray', tone }
          : { tone },
    });
    return [
      ...rod([a - 15 * size, b, y], [a + 15 * size, b, y], 1.6 * size, 'gray'),
      plate(-11.5, 6, 2.5, color ?? 'red'),
      plate(-8.5, 8, 3, 'dark'),
      plate(8.5, 8, 3, 'dark'),
      plate(11.5, 6, 2.5, color ?? 'red'),
    ];
  }),
  giant_sushi: roof(({ a, b, z, size, color }) => [
    block([a - 11 * size, b - 7 * size, z - 1], [a + 11 * size, b + 7 * size, z + 1.5], 'wood'),
    oval([a, b, z + 5 * size], [10 * size, 5.5 * size, 4.5 * size], 'white', (p, _, tone) =>
      Math.sin(p[0] * 2.3 + p[2]) * Math.sin(p[1] * 2.1 + p[2] * 2) > 0.7
        ? { tone: darker(tone) }
        : { tone },
    ),
    {
      solid: ellipsoid([a, b, z + 6 * size], [11.5 * size, 6 * size, 6.5 * size], z + 7.5 * size),
      material: color ?? 'orange',
      paint: (p, _, tone) =>
        (p[0] - a + p[1] * 0.4 + 90) % (4.5 * size) < 1.2 ? { color: 'creamLight' } : { tone },
    },
    {
      solid: ellipsoid([a, b, z + 5.6 * size], [12 * size, 6.4 * size, 7.2 * size], z + 1),
      material: 'dark',
      paint: (p, _, tone) => (Math.abs(p[0] - a) < 2.2 * size ? { tone } : null),
    },
  ]),
  giant_guitar: roof(({ a, b, z, size, color }) => {
    const wood = color ?? 'orange';
    const low: Vec = [a, b, z + 7 * size];
    const drum = (dz: number, r: number, y: number): Part => ({
      solid: disc([a, b, low[2] + dz * size], r * size, 4, 'b'),
      material: wood,
      paint: (p, n, tone) => {
        if (n[1] < 0.5) return { tone: 2 };
        const reach = Math.hypot(p[0] - a, p[2] - low[2] - y * size) / size;
        if (reach < 2.4) return { color: 'ink' };
        if (reach < 3.2) return { color: 'creamLight' };
        return Math.abs(p[0] - a) < 2.5 * size && Math.abs(p[2] - low[2] + 3.5 * size) < 1
          ? { color: 'woodDark' }
          : { tone };
      },
    });
    return [
      drum(0, 8, 3),
      drum(9.5, 6, 3),
      block(
        [a - 1.3 * size, b - 1, low[2] + 6 * size],
        [a + 1.3 * size, b + 3, low[2] + 28 * size],
        'wood',
        (p, _, tone) => (p[2] % 3 < 1 ? { color: 'cream' } : { tone }),
      ),
      block(
        [a - 2.4 * size, b - 1, low[2] + 27 * size],
        [a + 2.4 * size, b + 3, low[2] + 33 * size],
        'wood',
        (p, n, tone) =>
          n[1] > 0.5 && Math.abs(p[0] - a) > 1.4 * size && p[2] % 2.5 < 1.2
            ? { color: 'yellowLight' }
            : { tone },
      ),
    ];
  }),
  /** Pino de boliche com a bola ao lado. */
  bowling_pin: roof(({ a, b, z, size, color }) => {
    const band = (p: Vec, _: Vec, tone: 0 | 1 | 2) =>
      Math.abs(p[2] - z - 15.5 * size) < 1.6 * size ? { material: color ?? 'red', tone } : { tone };
    const center: Vec = [a + 8.5 * size, b + 6 * size, z + 5 * size];
    return [
      oval([a, b, z + 7 * size], [4.8 * size, 4.8 * size, 8 * size], 'white', band),
      {
        solid: column([a, b], 3.4 * size, 2.2 * size, z + 11 * size, z + 18 * size),
        material: 'white',
        paint: band,
      },
      ball([a, b, z + 20 * size], 3.4 * size, 'white'),
      ball(center, 5.4 * size, 'blue', (p, n, tone) => {
        const [u, v] = [p[0] - center[0], p[2] - center[2]];
        const isHole = [
          [-1, 2.6],
          [1.2, 2.8],
          [0, 0.8],
        ].some(([hu = 0, hv = 0]) => Math.hypot(u - hu * size, v - hv * size) < 0.8);
        return n[1] > 0 && isHole ? { color: 'ink' } : { tone };
      }),
    ];
  }),
  giant_camera: roof(({ a, b, z, size, color }) => {
    const lens: Vec = [a, b + 5 * size, z + 7 * size];
    return [
      block(
        [a - 11 * size, b - 4 * size, z - 1],
        [a + 11 * size, b + 4 * size, z + 14 * size],
        color ?? 'dark',
        (p, n, tone) =>
          n[1] > 0.5 && p[2] > z + 10.5 * size ? { material: 'gray', tone } : { tone },
      ),
      block(
        [a - 4 * size, b - 3 * size, z + 14 * size],
        [a + 4 * size, b + 3 * size, z + 17 * size],
        'gray',
        (_, n, tone) => (n[1] > 0.5 ? { color: 'yellowLight', glow: 'white' } : { tone }),
      ),
      {
        solid: column([a + 8 * size, b], 1.7 * size, 1.7 * size, z + 14 * size, z + 16 * size),
        material: 'red',
      },
      {
        solid: disc(lens, 6 * size, 5 * size, 'b'),
        material: 'gray',
        paint: (p, n, tone) => {
          if (n[1] < 0.5) return { material: 'dark', tone };
          const reach = Math.hypot(p[0] - a, p[2] - lens[2]) / size;
          if (reach > 4.6) return { tone: 1 };
          if (Math.hypot(p[0] - a + 1.6 * size, p[2] - lens[2] - 1.6 * size) < 1.3 * size)
            return { color: 'white' };
          return { color: reach > 2.8 ? 'blueDark' : 'blue' };
        },
      },
    ];
  }),
  giant_coin: roof(({ a, b, z, size, color }) => {
    const r = 9 * size;
    const middle = z + r + 1;
    return [
      stem(a, b, z - 1, z + 4, 2, 'gray'),
      {
        solid: disc([a, b, middle], r, 4, 'b'),
        material: color ?? 'yellow',
        paint: (p, n) => {
          if (n[1] < 0.5) return { tone: 2 };
          const [u, v] = [Math.abs(p[0] - a) / size, Math.abs(p[2] - middle) / size];
          const reach = Math.hypot(u, v);
          if (reach > 7.4) return { tone: 0 };
          return u + v < 4.5 ? { color: 'white' } : { tone: reach > 6.4 ? 2 : 1 };
        },
      },
    ];
  }),
  /** Barra de chocolate com a embalagem rasgada. */
  giant_chocolate: roof(({ a, b, z, size, color }) => {
    const [w, h] = [7 * size, 24 * size];
    return [
      block([a - w, b - 2, z - 1], [a + w, b + 2, z + h], 'wood', (p, n, tone) => {
        if (n[1] < 0.5) return { tone };
        const cell = 4.67 * size;
        const [u, v] = [(p[0] - a + w) % cell, (p[2] - z) % cell];
        return u < 1 || v < 1 ? { tone: 2 } : { tone: u < 2 || v > cell - 1 ? 0 : 1 };
      }),
      block(
        [a - w - 1, b - 3, z - 1],
        [a + w + 1, b + 3, z + h * 0.5],
        color ?? 'purple',
        (p, _, tone) => {
          const edge = z + h * 0.5 - Math.abs(((p[0] - a + 40) % 5) - 2.5);
          if (p[2] > edge) return null;
          return Math.abs(p[2] - z - h * 0.22) < 2 * size ? { color: 'yellowLight' } : { tone };
        },
      ),
    ];
  }),
  giant_gamepad: roof(({ a, b, z, size, color }) => {
    const y = z + 9 * size;
    const paint = (p: Vec, n: Vec, tone: 0 | 1 | 2) => {
      if (n[1] <= 0) return { tone };
      const [u, v] = [(p[0] - a) / size, (p[2] - y) / size];
      const isPad =
        (Math.abs(u + 8) < 1.2 && Math.abs(v - 1) < 3.4) ||
        (Math.abs(u + 8) < 3.4 && Math.abs(v - 1) < 1.2);
      if (isPad) return { color: 'ink' as const };
      const buttons = [
        [8, 4, 'red'],
        [8, -2, 'yellow'],
        [5, 1, 'blue'],
        [11, 1, 'greenLight'],
      ] as const;
      for (const [bu, bv, hue] of buttons)
        if (Math.hypot(u - bu, v - bv) < 1.5) return { color: hue, glow: hue };
      return Math.abs(v - 1) < 0.9 && Math.abs(u) < 2 ? { color: 'steel' as const } : { tone };
    };
    const shell = color ?? 'white';
    return [
      stem(a, b, z - 1, y, 2, 'gray'),
      block(
        [a - 8 * size, b - 2, y - 4 * size],
        [a + 8 * size, b + 2.4, y + 6 * size],
        shell,
        paint,
      ),
      { solid: disc([a - 9 * size, b, y], 7 * size, 5, 'b'), material: shell, paint },
      { solid: disc([a + 9 * size, b, y], 7 * size, 5, 'b'), material: shell, paint },
    ];
  }),
  giant_golf_ball: roof(({ a, b, z, size, color }) => {
    const r = 8 * size;
    return [
      { solid: column([a, b], 1.2, 4 * size, z - 1, z + 6 * size), material: color ?? 'red' },
      ball([a, b, z + 5 * size + r], r, 'white', (p, _, tone) =>
        Math.sin((p[0] * 2) / size) *
          Math.sin((p[1] * 2) / size) *
          Math.sin((p[2] * 2) / size + 1) >
        0.45
          ? { tone: darker(tone) }
          : { tone },
      ),
    ];
  }),
  /** Globo do mundo com anel. */
  globe: roof(({ a, b, z, size, color }) => {
    const r = 9 * size;
    const center: Vec = [a, b, z + r + 2];
    return [
      stem(a, b, z - 1, z + 4, 2, 'gray'),
      ball(center, r, color ?? 'blue', (p, _, tone) => {
        const [u, v, w] = [(p[0] - a) / size, (p[1] - b) / size, (p[2] - center[2]) / size];
        const isLand =
          Math.sin(u * 0.55 + 1) + Math.sin(w * 0.6 + v * 0.4) + Math.sin(v * 0.5 - 0.6) > 0.95;
        return isLand ? { material: 'leaf', tone } : { tone };
      }),
      { solid: column([a, b], r + 3, r + 3, center[2] - 0.8, center[2] + 0.8), material: 'yellow' },
    ];
  }),
  /** Cristal de seis lados, pontudo em cima e embaixo. */
  crystal: roof(({ a, b, z, size, color }) => [
    {
      solid: column([a, b], 1.5 * size, 5 * size, z - 1, z + 7 * size),
      material: color ?? 'teal',
      paint: (p, _, tone) => ({ tone: p[0] - a > p[1] - b ? 2 : tone }),
    },
    {
      solid: column([a, b], 5 * size, 0.4, z + 7 * size, z + 21 * size),
      material: color ?? 'teal',
      paint: (p, _, tone) =>
        p[0] - a > p[1] - b
          ? { tone: 1 }
          : p[0] - a > p[1] - b - 3 * size
            ? { color: 'white' }
            : { tone },
    },
  ]),
  /** Cúpula em forma de gota, com ponta dourada. */
  onion_dome: roof(({ a, b, z, size, color }) => {
    const r = 8 * size;
    const middle = z + r * 0.75;
    const twist = (p: Vec, _: Vec, tone: 0 | 1 | 2) => {
      const angle = (Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 5 + (p[2] - z) / (3.4 * size);
      return (angle + 40) % 2 < 1 ? { tone } : { material: 'white' as const, tone };
    };
    return [
      { solid: column([a, b], r * 0.75, r * 0.75, z - 1, z + 2), material: 'yellow' },
      {
        solid: ellipsoid([a, b, middle], [r, r, r * 0.9], z + 1),
        material: color ?? 'blue',
        paint: twist,
      },
      {
        solid: column([a, b], r * 0.72, 0.5, middle + r * 0.58, middle + r * 1.7),
        material: color ?? 'blue',
        paint: twist,
      },
      stem(a, b, middle + r * 1.6, middle + r * 2, 0.6, 'yellow'),
      ball([a, b, middle + r * 2], 1.4 * size, 'yellow'),
    ];
  }),
  /** Prato de antena parabólica virado para a frente. */
  dish: roof(({ a, b, z, size, color }) => {
    const r = 7 * size;
    const middle = z + r + 3;
    return [
      ...rod([a, b - 2, z - 1], [a, b, middle], 1.3, 'gray'),
      {
        solid: ellipsoid([a, b, middle], [r, 2.5, r]),
        material: color ?? 'white',
        paint: (p, n, tone) => {
          const reach = Math.hypot(p[0] - a, p[2] - middle) / r;
          return n[1] > 0 ? { tone: reach > 0.85 ? 0 : reach > 0.4 ? 1 : 2 } : { tone };
        },
      },
      ...rod([a, b + 2, middle], [a, b + 7 * size, middle], 0.7, 'gray'),
      ball([a, b + 7 * size, middle], 1.5 * size, 'red'),
    ];
  }),
  /** Bolhas de vidro do laboratório ou da estufa: uma cúpula transparente com plantas. */
  glass_dome: roof(({ a, b, z, size, color }) => {
    const r = 14 * size;
    return [
      { solid: column([a, b], r + 1, r + 1, z - 1, z + 2), material: color ?? 'white' },
      {
        solid: ellipsoid([a, b, z + 2], [r, r, r * 1.05], z + 2),
        material: 'blue',
        paint: (p, n, tone) => {
          const angle = (Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 8;
          const rise = (p[2] - z - 2) / size;
          if (Math.abs(angle - Math.round(angle)) < 0.09 || rise % 5 < 0.9)
            return { color: tone === 2 ? 'steel' : 'white' };
          if (n[1] - n[0] + n[2] * 1.4 > 1.75 / r) return { color: 'white' };
          const isPlant = rise < 7 + 3 * Math.sin(angle * 2.3);
          if (isPlant) return { material: 'leaf', tone, glow: 'greenLight' };
          return { color: tone === 2 ? 'blue' : 'skyLight', glow: 'yellowLight' };
        },
      },
      ball([a, b, z + 3 + r * 1.05], 1.6 * size, color ?? 'white'),
    ];
  }),
  /** Cúpula de observatório com a fenda aberta e o telescópio. */
  telescope_dome: roof(({ a, b, z, size, color }) => {
    const r = 13 * size;
    return [
      { solid: column([a, b], r + 1, r + 1, z - 1, z + 2), material: 'gray' },
      {
        solid: ellipsoid([a, b, z + 2], [r, r, r], z + 2),
        material: color ?? 'white',
        paint: (p, _, tone) => {
          const isSlit = Math.abs(p[0] - a) < 3.2 * size && p[1] > b - 3 && p[2] > z + 5;
          return isSlit ? { color: 'ink' } : p[2] % 6 < 1 ? { tone: darker(tone) } : { tone };
        },
      },
      ...rod([a, b + 6 * size, z + 9 * size], [a, b + 13 * size, z + 21 * size], 2.6 * size, 'red'),
      ...rod(
        [a, b + 13 * size, z + 21 * size],
        [a, b + 14.5 * size, z + 23.5 * size],
        3.2 * size,
        'yellow',
      ),
    ];
  }),
  /** Tela enorme, com um pôr do sol passando. */
  big_screen: roof(({ a, b, z, size, color }) => {
    const [w, h] = [22 * size, 24 * size];
    const base = z + 6;
    return [
      ...[-0.7, 0, 0.7].map((side) =>
        block([a + side * w - 1.5, b - 3, z - 1], [a + side * w + 1.5, b, base], 'dark'),
      ),
      block([a - w, b - 3, base], [a + w, b, base + h], color ?? 'dark', (p, n, tone) => {
        if (n[1] < 0.5) return { tone };
        const [u, v] = [(p[0] - a) / size, (p[2] - base) / size];
        if (Math.abs(u) > 20.5 || v < 1.5 || v > 22.5) return { tone: 1 };
        const isSun = Math.hypot(u, v - 9) < 6;
        if (v < 9)
          return (v + Math.floor(u / 3)) % 3 < 1 && Math.abs(u) < 7
            ? { color: 'yellowLight', glow: 'yellowLight' }
            : { color: 'blue', glow: 'blue' };
        if (isSun) return { color: 'yellowLight', glow: 'white' };
        const hill = 9 + 5 * Math.max(0, Math.sin(u / 4 + 2)) * (Math.abs(u) > 8 ? 1 : 0);
        return v < hill
          ? { color: 'purple', glow: 'purple' }
          : v < 16
            ? { color: 'orangeLight', glow: 'orangeLight' }
            : { color: 'pink', glow: 'pink' };
      }),
    ];
  }),
  /** Vigia redonda solta, para fachadas lisas. */
  round_window: roof(({ a, b, z, size, color }) => [
    {
      solid: disc([a, b, z], 4 * size, 2, 'b'),
      material: color ?? 'white',
      paint: (p, n, tone) =>
        n[1] > 0.5
          ? (porthole(Math.hypot(p[0] - a, p[2] - z) / (4 * size), tone) ?? { tone })
          : { tone },
    },
  ]),
} satisfies Record<string, DetailType>;
