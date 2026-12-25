import {
  ball,
  block,
  cottage,
  ground,
  oval,
  porthole,
  rod,
  roof,
  stem,
  wall,
  type DetailType,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import { column, disc, ellipsoid, taper, vault, type Vec } from './solids';

type Tone = 0 | 1 | 2;

/** Casas de formas inesperadas e marcos que ocupam boa parte do terreno. */
export const LANDMARKS = {
  /** Colina com uma casinha dentro. */
  mound: ground(({ a, b, z, size, color }) => [
    {
      solid: ellipsoid([a, b, z], [14 * size, 13 * size, 15 * size], z),
      material: color ?? 'leaf',
      paint: cottage([a, b, z], size, (p, _, tone) => ({
        tone: noise(p[0] / 2, p[1] / 2 + p[2], 51) > 0.86 ? darker(tone) : tone,
      })),
    },
  ]),
  igloo: ground(({ a, b, z, size, color }) => {
    const r = 12 * size;
    const bricks: Painter = (p, _, tone) => {
      const v = (p[2] - z) % 4;
      const row = Math.floor((p[2] - z) / 4);
      const angle = (Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 8 + row * 0.5 + 20;
      return v < 0.8 || angle % 1 < 0.12 ? { color: tone === 2 ? 'steel' : 'mist' } : { tone };
    };
    const door = b + r + 3 * size;
    return [
      {
        solid: ellipsoid([a, b, z], [r, r, r * 1.05], z),
        material: color ?? 'white',
        paint: bricks,
      },
      {
        solid: vault([a - 6 * size, b, z], [a + 6 * size, door, z + 9.5 * size], 'b'),
        material: color ?? 'white',
        paint: (p, n, tone) => {
          if (n[1] !== 1) return { color: p[1] % 4 < 1 ? 'mist' : tone === 2 ? 'steel' : 'white' };
          return Math.hypot(p[0] - a, (p[2] - z) * 0.7) < 4 * size
            ? { color: 'ink', glow: 'amber' }
            : { tone };
        },
      },
    ];
  }),
  /** Barril deitado, com porta e janelas na tampa. */
  giant_barrel: ground(({ a, b, z, size, color }) => {
    const r = 12 * size;
    const middle: Vec = [a, b, z + r - 1.5];
    const half = 11 * size;
    return [
      ...[-0.7, 0.7].map((k) =>
        block(
          [a - 8 * size, b + k * half - 1.5, z],
          [a + 8 * size, b + k * half + 1.5, z + 4],
          'gray',
        ),
      ),
      {
        solid: disc(middle, r, half * 2, 'b'),
        material: color ?? 'wood',
        paint: (p, n, tone) => {
          if (n[1] > 0.5) {
            const reach = Math.hypot(p[0] - a, p[2] - middle[2]);
            if (reach > r - 1.6) return { material: 'gray', tone };
            return cottage([a, b, z + 1], size, (q, _, t) => ({
              tone: Math.abs(q[0] - a + 40) % 4 < 1 ? 2 : t,
            }))(p, n, tone);
          }
          const along = Math.abs(p[1] - b) / half;
          return along > 0.86 || (along > 0.38 && along < 0.52)
            ? { material: 'gray', tone }
            : {
                tone:
                  Math.floor(((Math.atan2(p[2] - middle[2], p[0] - a) + 4) * r) / 4) % 2 === 0
                    ? tone
                    : darker(tone),
              };
        },
      },
    ];
  }),
  /** Bule que virou casa; a fumaça sai do bico. */
  teapot: {
    ...ground(({ a, b, z, size, color }) => {
      const hue = color ?? 'blue';
      const y = z + 11 * size;
      return [
        { solid: column([a, b], 8 * size, 9 * size, z, z + 2), material: 'white' },
        {
          solid: ellipsoid([a, b, y], [13 * size, 13 * size, 11 * size], z),
          material: hue,
          paint: cottage([a, b, z + 3.5], size, (p, _, tone) =>
            Math.abs(p[2] - y - 5 * size) < 1.3 ? { material: 'white', tone } : { tone },
          ),
        },
        ...rod(
          [a + 10 * size, b, y - 2 * size],
          [a + 19 * size, b, y + 9 * size],
          3 * size,
          hue,
          1.8 * size,
        ),
        {
          solid: disc([a - 13 * size, b, y + size], 7 * size, 2.6, 'b'),
          material: hue,
          paint: (p, _, tone) =>
            Math.hypot(p[0] - a + 13 * size, p[2] - y - size) < 4.6 * size ? null : { tone },
        },
        {
          solid: ellipsoid(
            [a, b, y + 9.5 * size],
            [8 * size, 8 * size, 4.5 * size],
            y + 9.5 * size,
          ),
          material: 'white',
        },
        ball([a, b, y + 15 * size], 2.2 * size, 'yellow'),
      ];
    }),
    vent: ({ a, b, z, size }) => [a + 20 * size, b, z + 22 * size],
  },
  /** Relógio nas duas fachadas do corpo principal, na altura `z`. */
  clock: wall(({ main, z, size, color }) => {
    if (!main) return [];
    const r = 6 * size;
    const height = z || main.z + main.height - r - 2;
    const face = (center: Vec, facing: 'a' | 'b'): Part => ({
      solid: disc(center, r, 2, facing),
      material: color ?? 'yellow',
      paint: (p, n, tone) => {
        const u = facing === 'b' ? p[0] - center[0] : center[1] - p[1];
        const v = p[2] - height;
        if (Math.max(n[0], n[1]) < 0.5) return { tone };
        const reach = Math.hypot(u, v);
        if (reach > r - 1.4) return { tone: 1 };
        const isHand =
          (Math.abs(u) < 0.8 && v > -0.6 && v < r * 0.62) ||
          (Math.abs(v - u * 0.4) < 0.8 && u > 0 && u < r * 0.5);
        return isHand ? { color: 'ink' } : { color: 'white', glow: 'yellowLight' };
      },
    });
    const [a0, b0] = main.at;
    const [w, d] = main.size;
    return [face([a0 + w / 2, b0 + d, height], 'b'), face([a0 + w, b0 + d / 2, height], 'a')];
  }),
  /** Foguete em pé, com porta, escotilhas e aletas. */
  rocket: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'red';
    const r = 8 * size;
    const [low, top] = [z + 6 * size, z + 44 * size];
    const fin = (da: number, db: number): Part[] =>
      Array.from({ length: 5 }, (_, i) => {
        const reach = r * 0.8 + i * 1.7 * size;
        const [pa, pb] = [a + da * reach, b + db * reach];
        return block(
          [pa - 1.2, pb - 1.2, z + Math.max(0, 1 - i * 0.2)],
          [pa + 1.2, pb + 1.2, z + (17 - i * 2.6) * size],
          hue,
        );
      });
    return [
      { solid: column([a, b], r * 0.75, r * 0.5, z, low), material: 'dark' },
      {
        solid: column([a, b], r, r, low, top),
        material: 'white',
        paint: cottage([a, b, low], size * 0.8, (p, n, tone) => {
          const v = (p[2] - low) / size;
          if (n[1] > 0) {
            for (const height of [17, 27]) {
              const glass = porthole(
                Math.hypot(p[0] - a, p[2] - low - height * size) / (3 * size),
                tone,
              );
              if (glass) return glass;
            }
          }
          return v > 33 && v < 36 ? { material: hue, tone } : { tone };
        }),
      },
      { solid: ellipsoid([a, b, top], [r, r, 17 * size], top), material: hue },
      stem(a, b, top + 16 * size, top + 22 * size, 0.7, 'yellow'),
      ...fin(-1, 0),
      ...fin(1, 0),
      ...fin(0, 1),
    ];
  }),
  /** Rampa que sobe em espiral em volta do corpo principal, que deve ser redondo. */
  spiral_ramp: ground(({ main, size, color }) => {
    if (!main) return [];
    const r = main.size[0] / 2;
    const [ca, cb] = [main.at[0] + r, main.at[1] + r];
    const steps = Math.round(main.height * 1.3 * size);
    return Array.from({ length: steps }, (_, i): Part => {
      const angle = i * 0.34;
      const [pa, pb] = [ca + Math.cos(angle) * (r + 1), cb + Math.sin(angle) * (r + 1)];
      const up = main.z + 6 + (i / steps) * (main.height - 8);
      return {
        solid: column([pa, pb], 3.2, 3.2, up, up + 4),
        material: color ?? 'orange',
        paint: (_, n, tone) => (n[2] > 0.5 ? { color: 'creamLight' } : { tone }),
      };
    });
  }),
  /** Robô simpático. Com `size` a partir de 1,2 cabe gente dentro. */
  robot: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'teal';
    const [hip, neck, crown] = [z + 7 * size, z + 25 * size, z + 40 * size];
    return [
      ...[-5, 5].map((da) =>
        block(
          [a + (da - 2.6) * size, b - 3 * size, z],
          [a + (da + 2.6) * size, b + 4 * size, hip],
          'gray',
        ),
      ),
      block(
        [a - 9 * size, b - 6 * size, hip],
        [a + 9 * size, b + 6 * size, neck - 1],
        hue,
        (p, n, tone) => {
          const [u, v] = [(p[0] - a) / size, (p[2] - hip) / size];
          if (n[1] > 0.5) {
            if (Math.abs(u) < 3.6 && v < 10)
              return Math.abs(u) > 2.7 || v > 9
                ? { color: 'white' }
                : { material: 'wood', tone: 1 };
            for (const [i, du] of [-5, 0, 5].entries())
              if (Math.hypot(u - du, v - 13.5) < 1.5)
                return {
                  color: (['redLight', 'yellowLight', 'greenLight'] as const)[i] ?? 'white',
                  glow: 'yellowLight',
                };
          }
          if (n[0] > 0.5)
            return porthole(Math.hypot((p[1] - b) / size, v - 9) / 3.2, tone) ?? { tone };
          return { tone };
        },
      ),
      ...[-1, 1].flatMap((side) => [
        ball([a + side * 10.5 * size, b, neck - 4 * size], 2.8 * size, 'gray'),
        ...rod(
          [a + side * 11.5 * size, b, neck - 5 * size],
          [a + side * 13 * size, b + 3 * size, hip + 3 * size],
          1.7 * size,
          'gray',
        ),
        ball([a + side * 13 * size, b + 3 * size, hip + 2 * size], 2.6 * size, 'yellow'),
      ]),
      stem(a, b, neck - 2, neck + 2 * size, 2.4 * size, 'gray'),
      block(
        [a - 8 * size, b - 6 * size, neck + 2 * size],
        [a + 8 * size, b + 6 * size, crown],
        hue,
        (p, n, tone) => {
          if (n[1] < 0.5) return { tone };
          const [u, v] = [Math.abs(p[0] - a) / size, (p[2] - neck) / size];
          const eye = Math.hypot(u - 3.8, v - 9.5);
          if (eye < 1.1) return { color: 'ink', glow: 'white' };
          if (eye < 2.7) return { color: 'white', glow: 'yellowLight' };
          return u < 4.5 && v > 4 && v < 6
            ? { color: Math.floor(u) % 2 === 0 ? 'white' : 'slate' }
            : { tone };
        },
      ),
      stem(a, b, crown, crown + 5 * size, 0.7, 'gray'),
      ball([a, b, crown + 6 * size], 2 * size, 'red', (_, __, tone) => ({
        tone,
        glow: 'redLight',
      })),
    ];
  }),
  /** Nuvem fofa que segura o que estiver em cima. */
  cloud: ground(({ a, b, z, size, color }) =>
    [
      [0, 0, 0, 11],
      [-13, 4, -1, 8],
      [13, -4, -1, 8],
      [6, 10, -2, 8],
      [-7, -10, -1, 8],
      [15, 9, -3, 6.5],
      [-5, 15, -3, 6.5],
      [-17, -6, -2, 6],
      [8, -15, -2, 6],
    ].map(([da = 0, db = 0, dz = 0, r = 1]) =>
      oval(
        [a + da * size, b + db * size, z + dz * size],
        [r * size, r * size, r * size * 0.72],
        color ?? 'white',
        (_, n, tone) => ({ color: n[2] < 0 ? 'mist' : tone === 2 ? 'skyLight' : 'white' }),
      ),
    ),
  ),
  /** Painel solar inclinado. `size` 1 mede 14x9. */
  solar_panel: ground(({ a, b, z, size, color }) => {
    const [w, d] = [7 * size, 4.5 * size];
    const rows = 9;
    return [
      stem(a - w * 0.6, b - d * 0.4, z, z + 7 * size, 0.8, 'gray'),
      stem(a + w * 0.6, b - d * 0.4, z, z + 7 * size, 0.8, 'gray'),
      ...Array.from({ length: rows }, (_, i) =>
        block(
          [a - w, b - d + (i * 2 * d) / rows, z + (9 - i * 0.8) * size],
          [a + w, b - d + ((i + 1.1) * 2 * d) / rows, z + (10 - i * 0.8) * size],
          color ?? 'blue',
          (p, n, tone) => {
            const isFrame = Math.abs(p[0] - a) > w - 1 || i === 0 || i === rows - 1;
            if (isFrame) return { color: 'white' };
            return (p[0] - a + w) % (3.5 * size) < 0.8 || i % 3 === 0
              ? { color: 'skyLight' }
              : n[2] > 0.5
                ? { color: 'blueDark' }
                : { tone };
          },
        ),
      ),
    ];
  }),
  /** Morro de neve com pistas de esqui. */
  snow_hill: ground(({ a, b, z, size, color }) => {
    const steps = 22;
    const [w, d] = [18 * size, 19 * size];
    return [
      ...Array.from({ length: steps }, (_, i) => {
        const t = i / steps;
        const tall = 3 + 35 * size * (0.5 + 0.5 * Math.cos(t * Math.PI));
        return block(
          [a - w, b - d + t * 2 * d, z],
          [a + w, b - d + ((i + 1.05) / steps) * 2 * d, z + tall],
          color ?? 'white',
          (p, n) => {
            if (n[0] > 0.5)
              return p[2] < z + tall * 0.7
                ? { material: 'gray', tone: noise(p[1] / 3, p[2] / 3, 91) > 0.75 ? 2 : 1 }
                : { tone: 2 };
            const track = (p[0] - a + Math.sin(p[1] / 5) * 5 + 90) % 13;
            return track < 1 || (track > 2.4 && track < 3.4)
              ? { color: 'steel' }
              : { color: n[2] > 0.5 ? 'white' : 'mist' };
          },
        );
      }),
    ];
  }),
  /** Chaminé alta de fábrica, com faixas. */
  smokestack: {
    ...ground(({ a, b, z, size, color }) => [
      {
        solid: column([a, b], 4 * size, 2.8 * size, z, z + 40 * size),
        material: 'white',
        paint: (p, n, tone) => {
          if (n[2] > 0.5) return { color: 'ink' };
          return Math.floor((p[2] - z) / (6 * size)) % 2 === 0
            ? { tone }
            : { material: color ?? 'red', tone };
        },
      },
    ]),
    vent: ({ a, b, z, size }) => [a, b, z + 41 * size],
  },
  /** Torre treliçada de transmissão. */
  lattice_tower: ground(({ a, b, z, size, color }) => {
    const tall = 62 * size;
    const base = 9 * size;
    return [
      {
        solid: taper([a - base, b - base, z], [a + base, b + base, z + tall], base * 0.86),
        material: color ?? 'red',
        paint: (p, n, tone) => {
          const v = p[2] - z;
          const half = base * (1 - (v / tall) * 0.86);
          const u = n[1] > Math.abs(n[0]) ? p[0] - a : b - p[1];
          const hue: { material?: MaterialName; tone: Tone } =
            Math.floor(v / (tall / 5)) % 2 === 0 ? { tone } : { material: 'white', tone };
          if (half - Math.abs(u) < 1.3 || v % (tall / 10) < 1.2) return hue;
          const cell = (v % (tall / 10)) / (tall / 10);
          return Math.abs(Math.abs(u) / half - Math.abs(cell * 2 - 1)) < 0.17 ? hue : null;
        },
      },
      stem(a, b, z + tall, z + tall + 10 * size, 0.7, 'white'),
      ball([a, b, z + tall + 11 * size], 1.8 * size, 'red', (_, __, tone) => ({
        tone,
        glow: 'redLight',
      })),
      ...[0.45, 0.68].map((k): Part => ({
        solid: column([a, b], base * 0.95, base * 0.95, z + tall * k, z + tall * k + 2),
        material: 'gray',
      })),
    ];
  }),
  /** Ponte entre duas torres, na altura `z`. `size` 1 mede 16. */
  sky_bridge: roof(({ a, b, z, size, color }) => [
    block(
      [a - 8 * size, b - 4, z],
      [a + 8 * size, b + 4, z + 8],
      color ?? 'white',
      (p, n, tone) => {
        if (n[2] > 0.5) return { tone };
        const v = p[2] - z;
        return v > 2.5 && v < 6.5 && p[0] % 4 > 1
          ? { color: 'blue', glow: 'yellowLight' }
          : { tone };
      },
    ),
  ]),
} satisfies Record<string, DetailType>;
