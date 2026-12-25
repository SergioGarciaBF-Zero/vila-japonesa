import {
  animated,
  ball,
  block,
  cottage,
  ground,
  oval,
  PHASES,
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
import {
  bowl,
  box,
  column,
  disc,
  ellipsoid,
  gable,
  panel,
  shell,
  taper,
  vault,
  type Vec,
} from './solids';

type Tone = 0 | 1 | 2;

/** Casas de formas inesperadas e marcos que ocupam boa parte do terreno. */
export const LANDMARKS = {
  /** Barraca de acampamento com a entrada aberta. */
  camp_tent: ground(({ a, b, z, size, color }) => {
    const [w, d, h] = [9 * size, 10 * size, 17 * size];
    return [
      {
        solid: gable([a - w, b - d, z], [a + w, b + d, z + h], 'b'),
        material: color ?? 'orange',
        paint: (p, n, tone) => {
          const v = (p[2] - z) / h;
          const u = Math.abs(p[0] - a) / w;
          if (n[1] === 1) {
            if (u < 0.42 * (1 - v * 1.25)) return { color: 'ink', glow: 'amber' };
            return u < 0.52 * (1 - v * 1.1) ? { material: 'white', tone } : { tone };
          }
          return Math.abs(p[1] - b) < 1.6 || v < 0.12 ? { material: 'white', tone } : { tone };
        },
      },
      ...rod([a, b + d, z + h - 1], [a, b + d + 4, z], 0.4, 'white'),
    ];
  }),
  /** Trailer arredondado com porta, janela e engate. */
  caravan: ground(({ a, b, z, size, color }) => {
    const [w, d] = [15 * size, 8 * size];
    const base = z + 3;
    const top = base + 11 * size;
    const paint: Painter = (p, n, tone) => {
      if (n[2] > 0.5) return { tone };
      const v = (p[2] - base) / size;
      const u = n[1] > 0.5 ? (p[0] - a) / size : (p[1] - b) / size;
      if (n[1] > 0.5 && Math.abs(u - 8) < 3 && v < 9.5) {
        return Math.abs(u - 8) > 2 || v > 8.5 ? { color: 'white' } : { material: 'wood', tone: 1 };
      }
      const [middle, half] = n[1] > 0.5 ? [-4, 6] : [0, 4];
      if (Math.abs(u - middle) < half && v > 4 && v < 9) {
        return Math.abs(u - middle) > half - 1 || v < 5 || v > 8
          ? { color: 'white' }
          : { color: 'blue', glow: 'yellowLight' };
      }
      return v < 3 ? { material: color ?? 'teal', tone } : { tone };
    };
    return [
      block([a - w, b - d, base], [a + w, b + d, top], 'white', paint),
      { solid: vault([a - w, b - d, top], [a + w, b + d, top + 5 * size], 'a'), material: 'white' },
      ...[-5, 1].map((da): Part => ({
        solid: disc([a + da * size, b + d, z + 2.6], 2.6, 1.6, 'b'),
        material: 'dark',
        paint: (p, _, tone) =>
          Math.hypot(p[0] - a - da * size, p[2] - z - 2.6) < 1.1
            ? { material: 'gray', tone }
            : { tone },
      })),
      block([a + w, b - 1, z + 2], [a + w + 4, b + 1, z + 3.2], 'dark'),
    ];
  }),
  /** Ônibus antigo; as janelas acendem à noite. */
  old_bus: ground(({ a, b, z, size, color }) => {
    const [w, d] = [20 * size, 7 * size];
    const base = z + 3;
    const top = base + 13 * size;
    return [
      block([a - w, b - d, base], [a + w, b + d, top], color ?? 'yellow', (p, n, tone) => {
        if (n[2] > 0.5) return { tone };
        const v = (p[2] - base) / size;
        if (v > 1.5 && v < 3) return { color: 'ink' };
        const u = n[1] > 0.5 ? p[0] - a + w : p[1] - b + d;
        if (n[0] > 0.5) {
          if (v > 6 && v < 11.5 && u > 1.5 && u < 2 * d - 1.5)
            return { color: 'skyLight', glow: 'yellowLight' };
          return v > 3.5 && v < 5.5 && (u < 3.5 || u > 2 * d - 3.5)
            ? { color: 'white', glow: 'white' }
            : { tone };
        }
        if (v < 11 && u > 2 * w - 7 * size && u < 2 * w - 2 * size)
          return u % 2.5 < 0.8 ? { color: 'white' } : { color: 'blue' };
        return v > 6 && v < 11 && u % (5 * size) > 1.2
          ? { color: 'blue', glow: 'yellowLight' }
          : { tone };
      }),
      { solid: vault([a - w, b - d, top], [a + w, b + d, top + 3 * size], 'a'), material: 'white' },
      ...[-12, 11].map((da): Part => ({
        solid: disc([a + da * size, b + d, z + 3], 3, 1.8, 'b'),
        material: 'dark',
        paint: (p, _, tone) =>
          Math.hypot(p[0] - a - da * size, p[2] - z - 3) < 1.3
            ? { material: 'gray', tone }
            : { tone },
      })),
    ];
  }),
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
  /** Casco de barco, para casas flutuantes. `size` 1 mede 44x18. */
  hull: ground(({ a, b, z, size, color }) => {
    const top = z + 6 * size;
    return [
      {
        solid: ellipsoid([a, b, top], [24 * size, 10 * size, 10 * size], z - 1),
        material: color ?? 'red',
        paint: (p, n, tone) => {
          if (p[2] > top) return null;
          if (n[2] >= 0) return { material: 'wood', tone };
          return p[2] > top - 1.8 ? { material: 'white', tone } : { tone };
        },
      },
      block(
        [a - 18 * size, b - 7 * size, top - 2],
        [a + 18 * size, b + 7 * size, top],
        'wood',
        (p, _, tone) => ({ tone: p[1] % 3 < 1 ? darker(tone) : tone }),
      ),
    ];
  }),
  /** Mastro com velas infladas. `size` 1 tem 36 de altura. */
  sails: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 38 * size, 1, 'wood'),
    ...[
      [12, 11, 8],
      [25.5, 8.5, 5],
      [34, 5.5, 3],
    ].flatMap(([v = 0, half = 0, tall = 0], i): Part[] => {
      const middle = z + v * size;
      return [
        block(
          [a - (half + 1) * size, b, middle + tall * size],
          [a + (half + 1) * size, b + 1.6, middle + tall * size + 1.4],
          'wood',
        ),
        {
          solid: box(
            [a - half * size, b + 1, middle - tall * size],
            [a + half * size, b + 3, middle + tall * size],
          ),
          material: 'white',
          paint: (p, n, tone) => {
            const [u, w] = [(p[0] - a) / (half * size), (p[2] - middle) / (tall * size)];
            // O vento puxa a barra para cima no meio e estreita o pano em cima.
            if (Math.abs(u) > 0.86 - w * 0.1 + 0.04 || w < -0.72 - u * u * 0.28) return null;
            const isEmblem = i === 0 && Math.hypot(u * half, w * tall) < 4;
            const isBand = i === 1 && Math.abs(w) < 0.3;
            if (isEmblem || isBand) return { material: color ?? 'red', tone: 1 };
            return n[1] > 0.5 ? { tone: u > 0.55 ? 1 : 0 } : { tone };
          },
        },
      ];
    }),
    block([a, b - 0.4, z + 36 * size], [a + 7 * size, b + 0.4, z + 40 * size], color ?? 'red'),
  ]),
  /** As quatro pás de um moinho de vento antigo, na fachada. */
  mill_blades: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const r = 17 * size;
      const turn = (phase / PHASES) * (Math.PI / 2);
      return [
        ball([a, b, z], 2.4 * size, 'yellow'),
        {
          solid: disc([a, b, z], r, 1.2, 'b'),
          material: 'wood',
          paint: (p, _, tone) => {
            const [u, v] = [p[0] - a, p[2] - z];
            for (let i = 0; i < 4; i++) {
              const angle = (i * Math.PI) / 2 + turn + 0.5;
              const along = u * Math.sin(angle) + v * Math.cos(angle);
              const across = u * Math.cos(angle) - v * Math.sin(angle);
              if (along < 0 || Math.abs(across) > 3.6 * size) continue;
              if (Math.abs(across) < 0.9) return { tone };
              if (along < 4 * size || across < 0) continue;
              return along % 4 < 1.1 || across > 2.8 * size
                ? { tone }
                : { material: color ?? 'white', tone };
            }
            return null;
          },
        },
      ];
    }),
  ),
  /** Concha de caracol gigante, com a porta na boca. */
  giant_shell: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'pink';
    const stripe: Painter = (p, _, tone) =>
      (Math.atan2(p[1] - b, p[0] - a) * 2 + p[2] / 2.6 + 40) % 3 < 1.1
        ? { material: 'cream', tone }
        : { tone };
    return Array.from({ length: 6 }, (_, i): Part => {
      const r = 12.5 * size * 0.76 ** i;
      const up = z + (6 + i * 6.2) * size;
      const angle = i * 1.1;
      const center: Vec = [a + Math.cos(angle) * i * 0.8, b + Math.sin(angle) * i * 0.8, up];
      return {
        solid: ellipsoid(center, [r, r, r * 0.72], z),
        material: hue,
        paint: i === 0 ? cottage([a, b, z], size, stripe) : stripe,
      };
    });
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
  /** Abóbora com gomos, porta e janelas. */
  pumpkin: ground(({ a, b, z, size, color }) => [
    {
      solid: ellipsoid([a, b, z + 10 * size], [14 * size, 14 * size, 12 * size], z),
      material: color ?? 'orange',
      paint: cottage([a, b, z + 3], size, (p, _, tone) => {
        const gore = ((Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 6 + 12) % 1;
        return gore < 0.13 ? { tone: 2 } : { tone: gore > 0.75 ? darker(tone) : tone };
      }),
    },
    ...rod(
      [a, b, z + 21 * size],
      [a + 3 * size, b - 2 * size, z + 28 * size],
      2.2 * size,
      'leaf',
      1.3 * size,
    ),
    oval([a - 5 * size, b + 3 * size, z + 22 * size], [5 * size, 3 * size, 1.4], 'leaf'),
  ]),
  /** Cacto do tamanho de uma casa. */
  cactus_home: ground(({ a, b, z, size, color }) => {
    const green = color ?? 'leaf';
    const ribs: Painter = (p, _, tone) =>
      ((Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 8 + 16) % 1 < 0.16
        ? { tone: darker(tone) }
        : { tone };
    const arm = (side: 1 | -1, low: number, tall: number): Part[] => [
      ...rod(
        [a + side * 8 * size, b, z + low * size],
        [a + side * 16 * size, b, z + (low + 2) * size],
        3.4 * size,
        green,
      ),
      ...rod(
        [a + side * 16 * size, b, z + (low + 2) * size],
        [a + side * 16 * size, b, z + (low + tall) * size],
        3.4 * size,
        green,
      ),
      ball([a + side * 16 * size, b, z + (low + tall + 3.5) * size], 1.8 * size, 'pink'),
    ];
    return [
      {
        solid: column([a, b], 10 * size, 10 * size, z, z + 30 * size),
        material: green,
        paint: cottage([a, b, z], size * 0.95, (p, n, tone) => {
          const upper =
            n[1] > 0
              ? porthole(Math.hypot(p[0] - a, p[2] - z - 23 * size) / (3 * size), tone)
              : null;
          return upper ?? ribs(p, n, tone);
        }),
      },
      {
        solid: ellipsoid([a, b, z + 30 * size], [10 * size, 10 * size, 9 * size], z + 30 * size),
        material: green,
        paint: ribs,
      },
      ...arm(-1, 14, 13),
      ...arm(1, 19, 10),
      ball([a, b, z + 40 * size], 3 * size, 'pink'),
      ball([a, b + 1, z + 41.5 * size], 1.4 * size, 'yellow'),
    ];
  }),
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
  /** Piano de cauda com a tampa erguida e as teclas na frente. */
  piano: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'dark';
    const [w, d] = [20 * size, 13 * size];
    const [low, top] = [z + 9 * size, z + 19 * size];
    return [
      ...[
        [-0.85, 0.8],
        [0.85, 0.8],
        [0, -0.8],
      ].map(([u = 0, v = 0]) => stem(a + u * w, b + v * d, z, low, 1.8 * size, 'yellow')),
      block([a - w, b - d * 0.4, low], [a + w, b + d, top], hue),
      {
        solid: ellipsoid(
          [a - w * 0.35, b - d * 0.4, (low + top) / 2],
          [w * 0.65, d * 0.8, 100],
          low,
        ),
        material: hue,
        paint: (p, _, tone) => (p[2] > top ? null : { tone }),
      },
      block([a - w, b + d, low], [a + w, b + d + 5 * size, low + 4 * size], hue),
      block(
        [a - w + 2, b + d, low + 4 * size],
        [a + w - 2, b + d + 4.5 * size, low + 5.5 * size],
        'white',
        (p, n, tone) => {
          const u = (p[0] - a + w) % 4;
          if (n[2] > 0.5 && p[1] < b + d + 2.8 * size && u > 2.6) return { color: 'ink' };
          return u < 0.7 ? { tone: 2 } : { tone };
        },
      ),
      // A tampa: tiras que sobem para o fundo.
      ...Array.from({ length: 12 }, (_, i) =>
        block(
          [a - w, b - d * 0.4 + i * 1.2 * size, top + (13 - i) * 1.5 * size],
          [a + w * 0.7, b - d * 0.4 + (i + 1.2) * 1.2 * size, top + (14.2 - i) * 1.5 * size],
          hue,
        ),
      ),
      stem(a + w * 0.6, b + d * 0.5, top, top + 9 * size, 0.6, 'yellow'),
      block(
        [a - 5 * size, b + d * 0.8, top],
        [a + 5 * size, b + d * 0.8 + 1, top + 6 * size],
        'white',
        (p, n, tone) => (n[1] > 0.5 && p[2] % 2 < 0.8 ? { color: 'steel' } : { tone }),
      ),
    ];
  }),
  /** Bota velha com cadarço, porta no bico e janelas no cano. */
  boot: ground(({ a, b, z, size, color }) => {
    const hue = color ?? 'wood';
    const base = z + 3 * size;
    return [
      {
        solid: ellipsoid([a - 9 * size, b, base], [15 * size, 9.5 * size, 13 * size], base),
        material: hue,
        paint: cottage([a - 11 * size, b, base], size * 0.85),
      },
      block([a - 24 * size, b - 9 * size, z], [a + 12 * size, b + 9.5 * size, base], 'dark'),
      {
        solid: column([a + 3 * size, b], 9.5 * size, 11 * size, base, z + 32 * size),
        material: hue,
        paint: (p, n, tone) => {
          const v = (p[2] - z) / size;
          const u = (p[0] - a - 3 * size) / size;
          if (n[1] > n[0]) {
            const glass = porthole(Math.hypot(u - 1, v - 25) / 3.2, tone);
            if (glass) return glass;
            // Cadarço trançado na frente do cano.
            if (Math.abs(u + 1) < 4.5 && v > 9 && v < 20) {
              const cross = Math.abs((((v - 9) / 3.7) % 1) - Math.abs(u + 1) / 4.5) < 0.24;
              if (cross) return { color: 'yellowLight' };
            }
            return { tone };
          }
          return n[0] > 0
            ? (porthole(Math.hypot((p[1] - b) / size, v - 18) / 3.2, tone) ?? { tone })
            : { tone };
        },
      },
      // Punho dobrado e o telhadinho enfiado na boca da bota.
      {
        solid: column([a + 3 * size, b], 12.4 * size, 13 * size, z + 31 * size, z + 36 * size),
        material: 'cream',
      },
      {
        solid: column([a + 3 * size, b], 10 * size, 1, z + 36 * size, z + 45 * size),
        material: 'red',
        paint: (p, _, tone) => (p[2] % 4 < 1 ? { tone: darker(tone) } : { tone }),
      },
    ];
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
  /** Lápis gigante: prédio com ponta de madeira e borracha na base. */
  pencil: ground(({ a, b, z, size, color }) => {
    const r = 9 * size;
    const [band, tip] = [z + 12 * size, z + 58 * size];
    return [
      {
        solid: column([a, b], r, r, z, band),
        material: 'pink',
        paint: cottage([a, b, z], size * 0.8),
      },
      {
        solid: column([a, b], r + 0.8, r + 0.8, band, band + 4 * size),
        material: 'gray',
        paint: (p, _, tone) => ({ tone: p[2] % 2 < 1 ? darker(tone) : tone }),
      },
      {
        solid: column([a, b], r, r, band + 4 * size, tip),
        material: color ?? 'yellow',
        paint: (p, n, tone) => {
          const angle = (Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 4;
          const facet = Math.floor(angle + 8) % 2 === 0 ? tone : darker(tone);
          const v = (p[2] - band - 4 * size) % (10 * size);
          const u = n[1] > n[0] ? p[0] - a : p[1] - b;
          return porthole(Math.hypot(u, v - 5 * size) / (2.8 * size), tone) ?? { tone: facet };
        },
      },
      { solid: column([a, b], r, r * 0.32, tip, tip + 14 * size), material: 'cream' },
      { solid: column([a, b], r * 0.34, 0.3, tip + 14 * size, tip + 20 * size), material: 'dark' },
    ];
  }),
  /** Prédio em forma de rosca em pé, com janelas em volta do furo. */
  ring_building: ground(({ a, b, z, size, color }) => {
    const r = 21 * size;
    const y = z + r - 1;
    return [
      {
        solid: disc([a, b, y], r, 15 * size, 'b'),
        material: color ?? 'pink',
        paint: (p, n, tone) => {
          const [u, v] = [p[0] - a, p[2] - y];
          const reach = Math.hypot(u, v) / size;
          if (n[1] < 0.5)
            return Math.abs(p[1] - b) < 5 * size && (Math.atan2(v, u) * 9 + 60) % 2 > 0.7
              ? { color: 'blue', glow: 'yellowLight' }
              : { tone };
          if (reach < 7) return reach > 6 ? { tone: 2 } : null;
          if (v < -13 * size && Math.abs(u) < 3.4 * size)
            return Math.abs(u) > 2.4 * size || v > -14 * size
              ? { color: 'white' }
              : { material: 'wood', tone: 1 };
          const spoke = ((Math.atan2(v, u) / Math.PI) * 9 + 18.25) % 1;
          if (reach > 15.5 && reach < 18.5 && spoke > 0.3)
            return { color: 'blue', glow: 'yellowLight' };
          if (reach > 9.5 && reach < 12 && spoke > 0.35)
            return { color: 'blue', glow: 'yellowLight' };
          return { tone };
        },
      },
      ...Array.from({ length: 14 }, (_, i): Part => {
        const angle = (i / 14) * Math.PI * 2;
        const hues: readonly MaterialName[] = ['yellow', 'teal', 'red', 'white'];
        return ball(
          [a + Math.cos(angle) * 13.7 * size, b + 7.5 * size, y + Math.sin(angle) * 13.7 * size],
          1.3 * size,
          hues[i % 4] ?? 'white',
        );
      }),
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
  /** Estádio redondo: arquibancada cheia e o campo no meio. */
  stadium: ground(({ a, b, z, size, color }) => {
    const [outer, field] = [29 * size, 15 * size];
    const top = z + 19 * size;
    return [
      {
        solid: bowl([a, b], outer, outer - 2.5, field, z, top),
        material: color ?? 'blue',
        paint: (p, n, tone) => {
          const [u, v] = [(p[0] - a) / size, (p[1] - b) / size];
          const reach = Math.hypot(u, v);
          if (n[2] === 1 && p[2] < z + 2) {
            const isLine =
              Math.abs(u) < 0.5 ||
              Math.abs(Math.hypot(u, v) - 4) < 0.5 ||
              Math.abs(Math.max(Math.abs(u) / 13, Math.abs(v) / 9) - 0.96) < 0.05;
            if (Math.max(Math.abs(u) / 13, Math.abs(v) / 9) > 1) return { color: 'orange' };
            return {
              color: isLine ? 'white' : Math.floor((u + 40) / 3) % 2 === 0 ? 'greenLight' : 'green',
            };
          }
          if (n[2] === 1) return { material: 'white', tone };
          if (n[2] === 0.7) {
            const row = Math.floor((p[2] - z) / 2.4);
            if ((p[2] - z) % 2.4 < 0.7) return { color: 'mist' };
            const seat = noise(Math.floor(Math.atan2(v, u) * 16), row, 61);
            return {
              color: seat > 0.8 ? 'yellow' : seat > 0.6 ? 'white' : seat > 0.45 ? 'red' : 'blue',
            };
          }
          const rib = ((Math.atan2(v, u) / Math.PI) * 14 + 28) % 1;
          return rib < 0.22
            ? { material: 'white', tone }
            : p[2] < z + 8 * size && rib > 0.4 && rib < 0.85
              ? { color: 'ink', glow: 'yellow' }
              : reach > 0
                ? { tone }
                : null;
        },
      },
      ...[
        [-0.72, 0.72],
        [0.72, -0.72],
        [-0.72, -0.72],
      ].flatMap(([u = 0, v = 0]) => [
        stem(a + u * outer, b + v * outer, z, top + 13 * size, 0.9, 'gray'),
        block(
          [a + u * outer - 3, b + v * outer - 1, top + 12 * size],
          [a + u * outer + 3, b + v * outer + 1, top + 17 * size],
          'white',
          (_, __, tone) => ({ tone, glow: 'white' }),
        ),
      ]),
    ];
  }),
  /** Concha acústica: meia cúpula com arcos, palco e luzes. */
  band_shell: ground(({ a, b, z, size, color }) => {
    const r = 23 * size;
    return [
      {
        solid: shell([a, b, z + 3], r, 1.45),
        material: 'white',
        paint: (p, n, tone) => {
          const isInside = n[0] + n[1] > 0;
          const depth = (a - p[0] + b - p[1]) / (r * Math.SQRT2);
          if (!isInside) return { tone };
          if (depth < 0.07) return { material: color ?? 'red', tone: 1 };
          return Math.floor(depth * 7) % 2 === 0
            ? { material: color ?? 'red', tone }
            : { material: 'cream', tone };
        },
      },
      {
        solid: column([a, b], r, r, z, z + 3),
        material: 'wood',
        paint: (p, n, tone) => ({ tone: n[2] > 0.5 && p[0] % 4 < 1 ? darker(tone) : tone }),
      },
      ...[-9, 0, 9].map((da) =>
        ball(
          [a + r * 0.6 + da * size, b + r * 0.6 - da * size, z + 4],
          1.4,
          'yellow',
          (_, __, tone) => ({
            tone,
            glow: 'yellowLight',
          }),
        ),
      ),
    ];
  }),
  /** Pista de corrida em curva, com zebras e linha de chegada. */
  racetrack: ground(({ a, b, z, size, color }) => {
    const [w, d] = [29 * size, 25 * size];
    return [
      {
        solid: box([a - w, b - d, z - 1], [a + w, b + d, z + 0.5]),
        material: 'leaf',
        isGround: true,
        paint: (p, n, tone) => {
          if (n[2] < 0.5) return { tone };
          const [u, v] = [(p[0] - a) / size, (p[1] - b) / size];
          // Distância até o traçado: um laço arredondado com um "S" no lado de trás.
          const bend = v < 0 ? 4.5 * Math.sin(u / 5) * Math.max(0, 1 - Math.abs(u) / 20) : 0;
          const du = Math.max(0, Math.abs(u) - 9);
          const track = Math.abs(Math.hypot(du, v - bend) - 15);
          if (track < 4.4) {
            if (v > 0 && Math.abs(u - 3) < 1.6)
              return { color: (Math.floor(u) + Math.floor(v)) % 2 === 0 ? 'white' : 'ink' };
            return { color: 'slate' };
          }
          if (track < 5.8)
            return Math.floor((u + v + 80) / 2.5) % 2 === 0
              ? { material: color ?? 'red', tone: 1 }
              : { color: 'white' };
          return { tone };
        },
      },
    ];
  }),
  /** Campo de golfe: gramado claro, areia, lago e bandeira. */
  golf_green: ground(({ a, b, z, size, color }) => {
    const [w, d] = [29 * size, 29 * size];
    return [
      {
        solid: box([a - w, b - d, z - 1], [a + w, b + d, z + 0.5]),
        material: 'leaf',
        isGround: true,
        paint: (p, n, tone) => {
          if (n[2] < 0.5) return { tone };
          const [u, v] = [(p[0] - a) / size, (p[1] - b) / size];
          const blob = (cu: number, cv: number, ru: number, rv: number): number =>
            Math.hypot((u - cu) / ru, (v - cv) / rv);
          if (blob(13, 10, 9, 6) < 1) return { color: 'creamLight' };
          if (blob(-15, 12, 10, 8) < 1)
            return { color: noise(u / 4, v, 71) > 0.8 ? 'white' : 'skyLight' };
          if (blob(-15, 12, 11.5, 9.5) < 1) return { color: 'cream' };
          const fairway = Math.min(blob(-2, -12, 24, 9), blob(2, 6, 9, 20), blob(4, 20, 14, 7));
          if (fairway > 1) return { tone: noise(u, v, 72) > 0.9 ? 2 : 1 };
          return { color: Math.floor((u + v + 80) / 5) % 2 === 0 ? 'greenLight' : 'green' };
        },
      },
      stem(a + 5 * size, b + 20 * size, z, z + 17, 0.6, 'white'),
      block(
        [a + 5 * size, b + 19.6 * size, z + 12],
        [a + 12 * size, b + 20.4 * size, z + 17],
        color ?? 'red',
      ),
      stem(a - 16 * size, b - 12 * size, z, z + 15, 0.6, 'white'),
      block(
        [a - 16 * size, b - 12.4 * size, z + 10],
        [a - 9 * size, b - 11.6 * size, z + 15],
        'yellow',
      ),
    ];
  }),
  /** Meia-lua de skate: duas rampas curvas, uma de frente para a outra. */
  halfpipe: ground(({ a, b, z, size, color }) => {
    const [w, d] = [18 * size, 13 * size];
    const steps = 15;
    const slab = (side: 1 | -1): Part[] =>
      Array.from({ length: steps }, (_, i) => {
        const t = i / steps;
        const tall = (1 - Math.sqrt(1 - t * t)) * 17 * size + 1.5;
        const [x0, x1] = [a + side * w * t, a + side * w * ((i + 1.05) / steps)];
        return block(
          [Math.min(x0, x1), b - d, z],
          [Math.max(x0, x1), b + d, z + tall],
          color ?? 'orange',
          (p, n, tone) => {
            if (n[2] > 0.5)
              return {
                color: Math.abs(p[1] - b) > d - 1.5 ? 'white' : side > 0 ? 'mist' : 'steel',
              };
            return n[1] > 0.5 && noise(p[0] / 5, p[2] / 4, 81) > 0.6
              ? { material: noise(p[0] / 9, p[2] / 9, 82) > 0.5 ? 'pink' : 'teal', tone: 1 }
              : { tone };
          },
        );
      });
    return [
      ...slab(-1),
      ...slab(1),
      block([a - w - 6 * size, b - d, z], [a - w, b + d, z + 17 * size], color ?? 'orange'),
      block([a + w, b - d, z], [a + w + 6 * size, b + d, z + 17 * size], color ?? 'orange'),
    ];
  }),
  /** Tobogã de água em espiral, com a escada no meio. */
  water_slide: ground(({ a, b, z, size, color }) => {
    const turns = 34;
    const r = 9 * size;
    return [
      stem(a, b, z, z + 38 * size, 2, 'gray'),
      { solid: column([a, b], 5 * size, 5 * size, z + 36 * size, z + 38 * size), material: 'wood' },
      { solid: column([a, b], 7 * size, 0.5, z + 45 * size, z + 52 * size), material: 'yellow' },
      ...[-4, 4].map((da) => stem(a + da * size, b, z + 38 * size, z + 45 * size, 0.6, 'white')),
      ...Array.from({ length: turns }, (_, i): Part => {
        const angle = i * 0.36 + 0.5;
        const up = z + (36 - (i / turns) * 33) * size;
        const [pa, pb] = [a + Math.cos(angle) * r, b + Math.sin(angle) * r];
        return {
          solid: column([pa, pb], 2.6 * size, 3 * size, up, up + 3.2 * size),
          material: color ?? 'pink',
          paint: (p, n, tone) =>
            n[2] > 0.5 && Math.hypot(p[0] - pa, p[1] - pb) < 2.2 * size
              ? { color: 'skyLight' }
              : { tone },
        };
      }),
    ];
  }),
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
  /** Vulcão com lava e fumaça. */
  volcano: {
    ...ground(({ a, b, z, size, color }) => {
      const top = z + 27 * size;
      return [
        {
          solid: column([a, b], 17 * size, 6 * size, z, top),
          material: color ?? 'wood',
          paint: (p, n, tone) => {
            const v = (top - p[2]) / size;
            if (n[2] > 0.5 && v < 0.5)
              return {
                color: Math.hypot(p[0] - a, p[1] - b) < 4.6 * size ? 'orange' : 'woodDark',
                glow: 'orange',
              };
            const angle = Math.atan2(p[1] - b, p[0] - a);
            const drip = 7 + 7 * Math.sin(angle * 5 + 1) + 3 * Math.sin(angle * 11);
            if (v < drip) return { color: v < drip - 3 ? 'orange' : 'red', glow: 'orange' };
            return { tone: noise(angle * 6, p[2] / 3, 95) > 0.75 ? darker(tone) : tone };
          },
        },
      ];
    }),
    vent: ({ a, b, z, size }) => [a, b, z + 29 * size],
  },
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
  /** Frente de caverna ou túnel: arco escuro sob um muro de pedra. */
  gate: wall(({ main, size, color }) => {
    if (!main) return [];
    const front = main.at[1] + main.size[1];
    const middle = main.at[0] + main.size[0] / 2;
    const half = 7 * size;
    const top = main.z + 14 * size;
    return [
      {
        solid: panel(
          [middle - half, front - 2, main.z],
          [middle + half, front + 1.5, top + 3],
          'b',
        ),
        material: color ?? 'yellow',
        paint: (p, _, tone) => {
          const reach =
            p[2] < top - half
              ? Math.abs(p[0] - middle)
              : Math.hypot(p[0] - middle, p[2] - top + half);
          if (reach > half - 0.5) return null;
          return reach < half - 2.4 ? { color: 'ink', glow: 'amber' } : { tone };
        },
      },
    ];
  }),
} satisfies Record<string, DetailType>;
