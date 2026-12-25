import {
  animated,
  ball,
  block,
  facing,
  ground,
  onScreen,
  oval,
  rod,
  stem,
  wall,
  type DetailType,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import type { Painter, Part } from './raster';
import { box, column, disc, ellipsoid, heightfield, taper, type Vec } from './solids';

const NEON: readonly MaterialName[] = ['pink', 'teal', 'yellow', 'purple', 'red', 'blue'];
const neon = (i: number): MaterialName => NEON[i % NEON.length] ?? 'pink';

/** Janelas em fileiras em um corpo redondo ou quadrado, acesas à noite. */
const glazed =
  (z: number, row: number, base: MaterialName): Painter =>
  (p, normal, tone) => {
    if (normal[2] > 0.5) return { material: base, tone };
    const v = (p[2] - z) % row;
    const u = Math.floor(p[0] - p[1] + 200) % 4;
    if (v < 1.4 || u === 0) return { material: base, tone };
    return {
      color: tone === 2 ? 'blueDark' : 'skyLight',
      glow: noise(u, Math.floor((p[2] - z) / row), 5) > 0.3 ? 'yellowLight' : 'yellow',
    };
  };

/** Vela de junco com ripas, das embarcações antigas. */
function junkSail([a, b, z]: Vec, s: number, material: MaterialName): Part[] {
  return [
    stem(a, b, z, z + 24 * s, 0.8 * s, 'wood'),
    ...[0, 1, 2, 3, 4].map((i) =>
      block(
        [a - (6 - i * 0.5) * s, b - 0.6 + i * 0.1, z + (4 + i * 3.8) * s],
        [a + (5.4 - i * 0.7) * s, b + 0.6 + i * 0.1, z + (7.5 + i * 3.8) * s],
        material,
        (p, _, tone) => ({ tone: Math.floor((p[2] - z) / s) % 4 === 3 ? 2 : tone }),
      ),
    ),
  ];
}

/** Casco comprido ao longo de `a`, com a proa levantada. */
function longHull(
  [a, b, z]: Vec,
  s: number,
  half: number,
  wide: number,
  material: MaterialName,
  trim: MaterialName,
): Part {
  return {
    solid: heightfield(
      [a - half * s, b - wide * s, z],
      [a + half * s, b + wide * s, z + 11 * s],
      (pa, pb) => {
        const u = (pa - a) / (half * s);
        const v = Math.abs(pb - b) / (wide * s);
        const beam = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3));
        return v > beam ? z - 1 : z + (5.4 + Math.abs(u) ** 3 * 4.6) * s;
      },
    ),
    material,
    paint: (p, normal, tone) => {
      if (Math.abs(normal[2]) > Math.hypot(...normal) * 0.5)
        return { material: 'wood', tone: Math.floor(p[1]) % 3 === 0 ? 1 : 0 };
      const u = (p[0] - a) / (half * s);
      const top = z + (5.4 + Math.abs(u) ** 3 * 4.6) * s;
      return p[2] > top - 1.6 * s
        ? { material: trim, tone }
        : { tone: Math.floor(p[2]) % 3 === 0 ? 2 : tone };
    },
  };
}

/** Torre de treliça de quatro pernas que se fecham no alto. */
function latticeLegs(
  [a, b, z]: Vec,
  from: number,
  to: number,
  height: number,
  material: MaterialName,
): Part {
  return {
    solid: heightfield([a - from, b - from, z], [a + from, b + from, z + height], (pa, pb) => {
      const far = Math.max(Math.abs(pa - a), Math.abs(pb - b));
      if (far <= to) return z + height;
      return z + height * ((from - far) / (from - to)) ** 1.7;
    }),
    material,
    paint: (p, normal, tone) => {
      const isA = Math.abs(normal[0]) > Math.abs(normal[1]);
      const u = isA ? p[1] - b : p[0] - a;
      const v = p[2] - z;
      const half = Math.max(Math.abs(p[0] - a), Math.abs(p[1] - b));
      const leg = half - Math.abs(u);
      const arch = v < height * 0.16 && Math.abs(u) < half - 2.4 - v * 0.16;
      if (arch) return null;
      const isBar =
        leg < 1.6 ||
        Math.floor(v) % 6 === 0 ||
        Math.floor(v + u + 60) % 6 === 0 ||
        Math.floor(v - u + 60) % 6 === 0;
      const band: MaterialName = Math.floor(v / (height / 4)) % 2 === 1 ? 'white' : material;
      return isBar ? { material: band, tone } : { material: band, tone: 2 };
    },
  };
}

/** Do fim do século 19 até hoje: navios, trens, torres, letreiros e máquinas. */
export const MODERN = {
  /** Torre de treliça vermelha e branca, com mirante. `size` 1 tem 90 de altura. */
  red_tower: ground(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'vermilion';
    const deck = z + 44 * s;
    return [
      latticeLegs([a, b, z], 17 * s, 4 * s, 46 * s, material),
      block(
        [a - 6 * s, b - 6 * s, deck],
        [a + 6 * s, b + 6 * s, deck + 6 * s],
        'white',
        glazed(deck, 6 * s, 'white'),
      ),
      {
        solid: taper(
          [a - 4 * s, b - 4 * s, deck + 6 * s],
          [a + 4 * s, b + 4 * s, deck + 28 * s],
          2.4 * s,
        ),
        material,
        paint: (p, _, tone) => {
          const v = Math.floor((p[2] - deck) / s);
          return v > 16
            ? { material: 'white', tone: Math.floor(v + p[0]) % 3 === 0 ? 2 : tone }
            : { tone: Math.floor(v + p[0] - p[1] + 90) % 3 === 0 ? 2 : tone };
        },
      },
      block(
        [a - 2.4 * s, b - 2.4 * s, deck + 27 * s],
        [a + 2.4 * s, b + 2.4 * s, deck + 30 * s],
        'white',
      ),
      stem(a, b, deck + 30 * s, deck + 46 * s, 0.9 * s, material),
      ball([a, b, deck + 46 * s], 1.1 * s, 'red', () => ({ color: 'red', glow: 'redLight' })),
    ];
  }),
  /** Torre altíssima e clara, com dois mirantes. `size` 1 tem 130 de altura. */
  sky_tower: ground(({ a, b, z, size, color }) => {
    const s = size;
    const lace: Painter = (p, _, tone) => {
      const v = p[2] - z;
      const turn = Math.floor((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 9 + v / 5) % 2;
      const other = Math.floor((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 9 - v / 5 + 90) % 2;
      return {
        tone: turn === other ? tone : tone === 0 ? 1 : 2,
        ...(Math.floor(v) % 11 === 0 && { glow: 'skyLight' as const }),
      };
    };
    const deck = (at: number, radius: number): Part[] => [
      {
        solid: column([a, b], radius * 0.6 * s, radius * s, z + at * s, z + (at + 4) * s),
        material: 'gray',
      },
      {
        solid: column([a, b], radius * s, radius * 0.92 * s, z + (at + 4) * s, z + (at + 9) * s),
        material: 'white',
        paint: glazed(z + (at + 4) * s, 5 * s, 'white'),
      },
    ];
    return [
      { solid: column([a, b], 13 * s, 6.4 * s, z, z + 40 * s), material: 'white', paint: lace },
      {
        solid: column([a, b], 6.4 * s, 4.6 * s, z + 40 * s, z + 76 * s),
        material: 'white',
        paint: lace,
      },
      ...deck(74, 9.6),
      {
        solid: column([a, b], 4.4 * s, 3.6 * s, z + 82 * s, z + 96 * s),
        material: 'white',
        paint: lace,
      },
      ...deck(94, 6.8),
      stem(a, b, z + 102 * s, z + 118 * s, 1.8 * s, 'gray'),
      stem(a, b, z + 118 * s, z + 134 * s, 0.9 * s, color ?? 'blue'),
      ball([a, b, z + 134 * s], 1.1 * s, 'white', () => ({ color: 'white', glow: 'skyLight' })),
    ];
  }),
  /** Trem-bala branco de nariz comprido, sobre trilhos, ao longo de `a`. */
  bullet_train: ground(({ a, b, z, size, color }) => {
    const s = size;
    const half = 24 * s;
    return [
      block(
        [a - half - 2, b - 5 * s, z],
        [a + half + 2, b + 5 * s, z + 2 * s],
        'gray',
        (p, normal, tone) =>
          normal[2] > 0.5 ? { tone: Math.floor(p[0]) % 4 === 0 ? 2 : 1 } : { tone },
      ),
      {
        solid: heightfield(
          [a - half, b - 4 * s, z + 2 * s],
          [a + half, b + 4 * s, z + 13 * s],
          (pa, pb) => {
            const nose = Math.max(0, (pa - a - half + 15 * s) / (15 * s));
            const side = Math.abs(pb - b) / (4 * s);
            if (side > 1 - nose ** 3 * 0.6) return z;
            return (
              z +
              (2 + (10.6 - side ** 4 * 2.4) * Math.sqrt(Math.max(0, 1 - nose ** 1.6 * 0.94))) * s
            );
          },
        ),
        material: 'white',
        paint: (p, normal, tone) => {
          const v = (p[2] - z) / s;
          const isSide = Math.abs(normal[2]) < Math.hypot(...normal) * 0.6;
          if (isSide && v > 6.4 && v < 9 && p[0] < a + half - 13 * s) {
            return Math.floor(p[0] + 90) % 4 < 3
              ? { color: 'blueDark', glow: 'yellowLight' }
              : { tone };
          }
          if (isSide && v > 4 && v < 5.6) return { material: color ?? 'blue', tone: 1 };
          const cab = p[0] - a - half + 11 * s;
          return cab > 0 && cab < 3.4 * s && v > 9 ? { color: 'ink' } : { tone };
        },
      },
    ];
  }),
  /** Letreiros de néon empilhados na quina da fachada. `z` é a base; cada um com uma cor. */
  neon_signs: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      return [0, 1, 2].flatMap((i) => {
        const base = z + i * 10 * s;
        const material = i === 0 ? (color ?? 'pink') : neon(i);
        const isBright = (phase + i) % 4 !== 0;
        return [
          block(
            [a - 0.8, b, base],
            [a + 0.8, b + 5.4 * s, base + 9 * s],
            material,
            (p, normal, tone) => {
              const [u, v] = [(p[1] - b) / s, (p[2] - base) / s];
              const isFrame = u < 0.8 || u > 4.6 || v < 0.8 || v > 8.2;
              const isStroke =
                Math.abs(u - 2.7) < 0.6 || (Math.floor(v) % 3 === 1 && u > 1.4 && u < 4);
              if (normal[0] < 0.5 && normal[1] < 0.5) return { tone };
              if (isFrame || isStroke)
                return {
                  color: isBright ? 'white' : 'pinkLight',
                  glow: isBright ? 'white' : 'pink',
                };
              return { tone: isBright ? 0 : 1, glow: isBright ? 'pinkLight' : 'purple' };
            },
          ),
        ];
      });
    }),
  ),
  /** Letreiro de néon na horizontal, na fachada. */
  neon_banner: animated(
    wall(({ main, z, size, color, phase }) => {
      if (!main) return [];
      const front = main.at[1] + main.size[1];
      const middle = main.at[0] + main.size[0] / 2;
      const base = z || main.z + main.height - 8;
      const half = Math.min(main.size[0] / 2 - 1, 12 * size);
      return [
        block(
          [middle - half, front, base],
          [middle + half, front + 1.8, base + 7 * size],
          color ?? 'purple',
          (p, normal, tone) => {
            if (normal[1] < 0.5) return { tone };
            const [u, v] = [p[0] - middle + half, (p[2] - base) / size];
            if (v < 1 || v > 6 || u < 1 || u > half * 2 - 1) {
              return Math.floor(u + v + phase) % 4 < 2
                ? { color: 'yellowLight', glow: 'yellowLight' }
                : { color: 'pink', glow: 'pink' };
            }
            const cell = u % 6;
            const isStroke =
              cell > 1.2 && cell < 5 && (Math.floor(v) % 2 === 1 || Math.floor(cell) === 2);
            return isStroke ? { color: 'white', glow: 'skyLight' } : { tone: 1, glow: 'purple' };
          },
        ),
      ];
    }),
  ),
  /** Máquina de bebidas, acesa à noite. */
  vending_machine: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      block(
        [a - 3 * s, b - 2.4 * s, z],
        [a + 3 * s, b + 2.4 * s, z + 12 * s],
        color ?? 'red',
        (p, normal, tone) => {
          if (normal[1] < 0.5) return { tone };
          const [u, v] = [(p[0] - a) / s + 3, (p[2] - z) / s];
          if (v > 5 && v < 11.2 && u > 0.6 && u < 5.4) {
            const can = Math.floor(u / 1.4) + Math.floor(v / 2) * 3;
            return v % 2 < 0.7
              ? { color: 'white', glow: 'white' }
              : { material: neon(can), tone: 1, glow: 'skyLight' };
          }
          return v > 1.4 && v < 3 && u > 1 && u < 5 ? { color: 'ink' } : { tone };
        },
      ),
    ];
  }),
  /** Prédio de cápsulas com janelas redondas, encaixadas em volta de um eixo. */
  capsules: ground(({ a, b, z, size, color }) => {
    const s = size;
    const cube = 9 * s;
    const parts: Part[] = [
      block([a - 5 * s, b - 5 * s, z], [a + 5 * s, b + 5 * s, z + 84 * s], 'gray'),
    ];
    for (let level = 0; level < 8; level++) {
      const base = z + (5 + level * 9.4) * s;
      const spots: readonly (readonly [number, number])[] =
        level % 2 === 0
          ? [
              [-10, 2],
              [0, 5],
              [5, -4],
              [5, -13],
            ]
          : [
              [-6, 5],
              [3, 5],
              [5, -8],
              [-14, 4],
            ];
      spots.forEach(([da, db], i) => {
        const [a0, b0] = [a + da * s, b + db * s];
        parts.push(
          block(
            [a0, b0, base],
            [a0 + cube, b0 + cube, base + 8.6 * s],
            (level + i) % 5 === 0 ? (color ?? 'orange') : 'white',
            (p, normal, tone) => {
              if (normal[2] > 0.5) return { tone };
              const u = normal[1] > 0.5 ? p[0] - a0 - cube / 2 : p[1] - b0 - cube / 2;
              const far = Math.hypot(u, p[2] - base - 4.3 * s) / s;
              if (far > 3) return { tone };
              return far > 2.2
                ? { color: 'slate' }
                : {
                    color: tone === 2 ? 'blueDark' : 'blue',
                    glow: noise(level, i, 2) > 0.3 ? 'yellowLight' : 'amber',
                  };
            },
          ),
        );
      });
    }
    return parts;
  }),
  /** Poste a gás com lampião de vidro. */
  gas_lamp: ground(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'dark';
    return [
      { solid: column([a, b], 2.4 * s, 1.4 * s, z, z + 3 * s), material },
      stem(a, b, z, z + 16 * s, 0.8 * s, material),
      ...rod(
        [a - 2.6 * s, b + 2.6 * s, z + 13 * s],
        [a + 2.6 * s, b - 2.6 * s, z + 13 * s],
        0.5 * s,
        material,
      ),
      {
        solid: column([a, b], 1.5 * s, 2.5 * s, z + 16 * s, z + 21 * s),
        material: 'yellow',
        paint: (p, _, tone) => ({
          color: tone === 2 ? 'yellow' : 'yellowLight',
          glow: 'yellowLight',
          ...(Math.floor(p[0] - p[1] + 60) % 4 === 0 && { color: 'ink' as const }),
        }),
      },
      { solid: column([a, b], 3 * s, 0.4, z + 21 * s, z + 23.6 * s), material },
    ];
  }),
  /** Navio a vapor preto, com rodas de pás e três mastros. Ao longo de `a`. */
  black_ship: {
    ...ground(({ a, b, z, size, color }) => {
      const s = size;
      return [
        longHull([a, b, z], s, 23, 6.4, 'dark', color ?? 'red'),
        ...[-13, 1, 13].flatMap((da, i) => [
          stem(a + da * s, b, z + 5 * s, z + (27 - i) * s, 0.8 * s, 'wood'),
          ...[0, 1].map((k) =>
            block(
              [a + (da - 0.5) * s, b - (5 - k) * s, z + (12 + k * 7) * s],
              [a + (da + 0.5) * s, b + (5 - k) * s, z + (18 + k * 6.6) * s],
              'white',
            ),
          ),
        ]),
        {
          solid: column([a - 6 * s, b], 2 * s, 2 * s, z + 5 * s, z + 19 * s),
          material: 'dark',
          paint: (p, _, tone) =>
            p[2] > z + 15 * s && p[2] < z + 17 * s ? { material: 'red' } : { tone },
        },
        {
          solid: disc([a - 6 * s, b + 7 * s, z + 5 * s], 6 * s, 2.6 * s, 'b'),
          material: 'red',
          paint: (p, normal, tone) => {
            const turn = ((Math.atan2(p[2] - z - 5 * s, p[0] - a + 6 * s) / Math.PI + 1) * 5) % 1;
            return normal[1] > 0.5 && turn < 0.3 ? { color: 'ink' } : { tone };
          },
        },
      ];
    }),
    vent: ({ a, b, z, size }) => [a - 6 * size, b, z + 20 * size],
  },
  /** Navio mercante antigo, de velas de junco. Ao longo de `a`. */
  junk_ship: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      longHull([a, b, z], s, 22, 7, 'wood', color ?? 'red'),
      block(
        [a - 19 * s, b - 5 * s, z + 5 * s],
        [a - 9 * s, b + 5 * s, z + 12 * s],
        'cream',
        (p, normal, tone) =>
          normal[2] < 0.5 &&
          p[2] > z + 8 * s &&
          p[2] < z + 10.6 * s &&
          Math.floor(p[0] + p[1]) % 4 < 2
            ? { color: 'woodDark', glow: 'yellowLight' }
            : { tone },
      ),
      block(
        [a - 20 * s, b - 6 * s, z + 12 * s],
        [a - 8 * s, b + 6 * s, z + 13.6 * s],
        color ?? 'red',
      ),
      ...junkSail([a + 1 * s, b, z + 5 * s], s * 1.1, 'cream'),
      ...junkSail([a + 13 * s, b, z + 5 * s], s * 0.8, 'cream'),
    ];
  }),
  /** Barco comprido de passeio, com telhado e lanternas. Ao longo de `a`. */
  pleasure_boat: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      longHull([a, b, z], s, 20, 6, 'wood', color ?? 'vermilion'),
      block(
        [a - 13 * s, b - 4 * s, z + 5 * s],
        [a + 12 * s, b + 4 * s, z + 12 * s],
        'wood',
        (p, normal, tone) => {
          if (normal[2] > 0.5) return { tone };
          const u = normal[1] > 0.5 ? p[0] - a + 60 : p[1] - b + 60;
          return Math.floor(u) % 5 === 0 || p[2] < z + 6.4 * s
            ? { tone }
            : { color: tone === 2 ? 'cream' : 'creamLight', glow: 'yellowLight' };
        },
      ),
      {
        solid: taper(
          [a - 15 * s, b - 5.6 * s, z + 12 * s],
          [a + 14 * s, b + 5.6 * s, z + 15.4 * s],
          3 * s,
        ),
        material: 'tile',
        paint: (p, _, tone) => ({ tone: Math.floor(p[0] + 60) % 3 === 0 ? 2 : tone }),
      },
      ...[-12, -6, 0, 6, 12].map((da) =>
        ball([a + da * s, b + 6 * s, z + 10 * s], 1.3 * s, color ?? 'red', (_p, __, tone) => ({
          tone,
          glow: 'orangeLight',
        })),
      ),
    ];
  }),
  /** Carrinho de duas rodas para um passageiro, puxado a pé. */
  rickshaw: ground(({ a, b, z, size, color }) => {
    const s = size;
    const wheel = (db: number): Part => ({
      solid: disc([a, b + db * s, z + 4.4 * s], 4.4 * s, 1, 'b'),
      material: 'dark',
      paint: (p, _, tone) => {
        const far = Math.hypot(p[0] - a, p[2] - z - 4.4 * s) / s;
        const spoke = ((Math.atan2(p[2] - z - 4.4 * s, p[0] - a) / Math.PI + 1) * 4) % 1;
        return far > 3.2 || far < 0.9 ? { tone } : spoke < 0.24 ? { color: 'tan' } : null;
      },
    });
    return [
      wheel(-3),
      block(
        [a - 2.6 * s, b - 2.4 * s, z + 4 * s],
        [a + 2.6 * s, b + 2.4 * s, z + 7 * s],
        color ?? 'red',
      ),
      block(
        [a - 3.4 * s, b - 2.4 * s, z + 7 * s],
        [a - 2 * s, b + 2.4 * s, z + 12 * s],
        color ?? 'red',
      ),
      {
        solid: ellipsoid([a - 1.6 * s, b, z + 11 * s], [4 * s, 3 * s, 4 * s], z + 11 * s),
        material: 'dark',
      },
      wheel(3),
      ...rod([a + 2 * s, b - 2 * s, z + 5 * s], [a + 9 * s, b - 2 * s, z + 6 * s], 0.5, 'wood'),
      ...rod([a + 2 * s, b + 2 * s, z + 5 * s], [a + 9 * s, b + 2 * s, z + 6 * s], 0.5, 'wood'),
    ];
  }),
  /** Bondinho verde e creme. Ao longo de `a`. */
  tram: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      block([a - 11 * s, b - 4.4 * s, z], [a + 11 * s, b + 4.4 * s, z + 2 * s], 'dark'),
      block(
        [a - 10 * s, b - 4 * s, z + 2 * s],
        [a + 10 * s, b + 4 * s, z + 12 * s],
        color ?? 'green',
        (p, normal, tone) => {
          if (normal[2] > 0.5) return { tone };
          const v = (p[2] - z) / s;
          const u = normal[1] > 0.5 ? p[0] - a + 60 : p[1] - b + 60;
          if (v > 6 && v < 10)
            return Math.floor(u / s) % 4 === 0
              ? { material: 'cream', tone }
              : { color: tone === 2 ? 'blueDark' : 'skyLight', glow: 'yellowLight' };
          return v > 5 ? { material: 'cream', tone } : { tone };
        },
      ),
      {
        solid: taper(
          [a - 11 * s, b - 4.6 * s, z + 12 * s],
          [a + 11 * s, b + 4.6 * s, z + 14 * s],
          1.6 * s,
        ),
        material: 'gray',
      },
      ...rod([a - 2 * s, b, z + 14 * s], [a - 6 * s, b, z + 20 * s], 0.5, 'dark'),
    ];
  }),
  /** Torre de exposição: discos que sobem em leque até um sol dourado. `size` 1 tem 70 de altura. */
  sun_tower: ground(({ a, b, z, size, color }) => {
    const s = size;
    const face: Vec = [a, b, z + 60 * s];
    const at = facing(face, s);
    return [
      { solid: column([a, b], 4 * s, 3 * s, z, z + 52 * s), material: 'white' },
      ...[0, 1, 2, 3, 4].flatMap((i): Part[] => {
        const base = z + (4 + i * 9) * s;
        const radius = (15 - i * 2.2) * s;
        return [
          {
            solid: column([a, b], radius * 0.7, radius, base, base + 3 * s),
            material: i % 2 === 0 ? (color ?? 'red') : 'white',
          },
          {
            solid: column([a, b], radius * 0.62, radius * 0.62, base + 3 * s, base + 9 * s),
            material: 'white',
            paint: glazed(base + 3 * s, 6 * s, 'white'),
          },
        ];
      }),
      ...Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * 2 * Math.PI;
        const length = i % 2 === 0 ? 12 : 9.4;
        return rod(
          face,
          at(Math.cos(angle) * length, 0, Math.sin(angle) * length),
          1.5 * s,
          i % 2 === 0 ? 'yellow' : 'orange',
          0.5 * s,
        );
      }).flat(),
      ball(face, 6.4 * s, 'yellow', (p, _, tone) => {
        const [x, y] = onScreen(p, face).map((n) => n / s) as [number, number];
        const isSmile = Math.abs(Math.hypot(x, y - 1) - 3) < 0.5 && y < -0.6;
        const isEye = Math.abs(Math.abs(x) - 2) < 0.8 && Math.abs(y - 1) < 1;
        return isSmile || isEye ? { color: 'ink' } : { tone, glow: 'yellow' };
      }),
    ];
  }),
  /** Robô gigante com armadura de samurai e lua crescente no elmo. `size` 1 tem 46 de altura. */
  giant_mecha: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const armor = color ?? 'teal';
    const cube = (
      x: number,
      front: number,
      up: number,
      wide: number,
      tall: number,
      m: MaterialName,
      paint?: Painter,
    ): Part => {
      const [ca, cb, cz] = at(x, front, up);
      return block(
        [ca - wide * s, cb - wide * s, cz],
        [ca + wide * s, cb + wide * s, cz + tall * s],
        m,
        paint,
      );
    };
    const head = at(0, 0.6, 40);
    return [
      ...[-5, 5].flatMap((x) => [
        cube(x, 1, 0, 3.4, 3.4, 'dark'),
        cube(x, 0, 3.4, 2.6, 8, 'gray'),
        cube(x, 1, 10.4, 2.4, 2.4, armor),
        cube(x, 0, 12.4, 2.3, 6.6, 'dark'),
      ]),
      cube(0, 0, 18.4, 5.2, 4, 'orange', (p, normal, tone) =>
        normal[2] < 0.5 && Math.floor(p[2]) % 3 === 0 ? { color: 'yellow' } : { tone },
      ),
      cube(0, 0, 22.4, 5.4, 11.6, armor, (p, normal, tone) => {
        const v = (p[2] - z) / s;
        const u = normal[1] > 0.5 ? p[0] - a : p[1] - b;
        if (normal[2] < 0.5 && v > 28 && v < 31.6 && Math.abs(u) > 1.2 * s && Math.abs(u) < 4 * s)
          return { color: 'skyLight', glow: 'skyLight' };
        return Math.floor(v) % 4 === 0 ? { material: 'yellow', tone } : { tone };
      }),
      ...[-1, 1].flatMap((side) => [
        cube(side * 11.4, 0, 27, 3.8, 7.4, armor, (p, _, tone) =>
          Math.floor(p[2]) % 3 === 0 ? { material: 'orange', tone } : { tone },
        ),
        cube(side * 12, 1, 20, 2, 8.4, 'gray'),
        cube(side * 12, 2, 15, 2.6, 5.4, 'dark'),
      ]),
      cube(0, 0.6, 34.4, 2.9, 6, 'gray', (p, normal, tone) => {
        const v = (p[2] - z) / s;
        if (normal[2] < 0.5 && v > 36.6 && v < 38.2) return { color: 'yellow', glow: 'greenLight' };
        return { tone };
      }),
      {
        solid: column([head[0], head[1]], 5 * s, 2.4 * s, head[2] - 0.6 * s, head[2] + 3 * s),
        material: armor,
      },
      ...Array.from({ length: 9 }, (_, i) => {
        const angle = Math.PI * (1.12 + (i / 8) * 0.76);
        return ball(
          at(Math.cos(angle) * 7, 2, 50 + Math.sin(angle) * 6),
          (1.4 - Math.abs(i - 4) * 0.2) * s,
          'yellow',
        );
      }),
    ];
  }),
  /** Braço de robô industrial em uma base. */
  robot_arm: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const turn = [0, 1.6, 3, 1.6][phase] ?? 0;
      const at = facing([a, b, z], s);
      const elbow = at(-3 + turn, 0, 14);
      const hand = at(6 + turn, 1, 12 - turn);
      return [
        { solid: column([a, b], 4 * s, 3.4 * s, z, z + 3 * s), material: 'dark' },
        ...rod(at(0, 0, 3), elbow, 2 * s, color ?? 'orange', 1.6 * s),
        ball(elbow, 2.2 * s, 'gray'),
        ...rod(elbow, hand, 1.5 * s, color ?? 'orange', 1.1 * s),
        ...rod(hand, [hand[0] + 0.6, hand[1] + 0.6, hand[2] - 3 * s], 0.9 * s, 'dark'),
      ];
    }),
  ),
  /** Quatro pirâmides de cabeça para baixo sobre pilares: um centro de convenções. */
  inverted_pyramids: ground(({ a, b, z, size, color }) => {
    const s = size;
    const lift = 14 * s;
    const pod = (da: number, db: number): Part[] => {
      const [ca, cb] = [a + da * s, b + db * s];
      return [
        block([ca - 2.4 * s, cb - 2.4 * s, z], [ca + 2.4 * s, cb + 2.4 * s, z + lift], 'gray'),
        ...[0, 1, 2, 3, 4, 5].map((i) => {
          const half = (3 + i * 1.8) * s;
          return block(
            [ca - half, cb - half, z + lift + i * 3 * s],
            [ca + half, cb + half, z + lift + (i + 1) * 3 * s],
            'gray',
            (p, normal, tone) => {
              if (normal[2] > 0.5) return { tone };
              const u = normal[1] > 0.5 ? p[0] - ca : p[1] - cb;
              return Math.floor(u + 60) % 4 === 0
                ? { tone }
                : {
                    color: tone === 2 ? 'blueDark' : 'blue',
                    glow: noise(i, Math.floor(u / 4), 3) > 0.35 ? 'yellowLight' : 'skyLight',
                  };
            },
          );
        }),
        block(
          [ca - 12.4 * s, cb - 12.4 * s, z + lift + 18 * s],
          [ca + 12.4 * s, cb + 12.4 * s, z + lift + 20.4 * s],
          color ?? 'red',
        ),
      ];
    };
    return [...pod(-13, -13), ...pod(13, -13), ...pod(-13, 13), ...pod(13, 13)];
  }),
  /** Onda enorme com garras de espuma, curvada para a direita. `size` 1 tem 34 de altura. */
  great_wave: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const water = color ?? 'indigo';
    const count = 26;
    const spine = (t: number): readonly [number, number] => {
      const angle = Math.PI * (1.02 - t * 1.32);
      const reach = 15 - t * 6;
      return [-3 + Math.cos(angle) * reach, 13 + Math.sin(angle) * (18 - t * 4)];
    };
    return [
      {
        solid: heightfield(
          [a - 16 * s, b - 14 * s, z],
          [a + 16 * s, b + 14 * s, z + 12 * s],
          (pa, pb) => {
            const x = (pa - a - pb + b) / s;
            const front = (pa - a + pb - b) / s;
            return (
              z + (3 + 6 * Math.exp(-((x + 13) ** 2) / 90) + Math.sin(x / 3 + front / 7) * 1.4) * s
            );
          },
        ),
        material: water,
        paint: (p, _, tone) => {
          const x = p[0] - a - p[1] + b;
          const ripple = Math.sin(x / 2.2 + (p[0] + p[1]) / 9);
          return ripple > 0.82 ? { color: 'white' } : ripple > 0.4 ? { color: 'blue' } : { tone };
        },
      },
      ...Array.from({ length: count }, (_, i) => {
        const t = i / (count - 1);
        const [x, up] = spine(t);
        const radius = (7.4 - t * 5) * s;
        return [-1, 0, 1].map((k) =>
          oval(
            at(x + k * 1.2, k * 5, Math.max(1, up)),
            [radius, radius, radius * 0.9],
            water,
            (p, normal, tone) => {
              const [sx, sy] = onScreen(p, at(x, 0, up));
              if (normal[2] > 0.72 || (t > 0.5 && noise(p[0], p[1], p[2]) > 0.6))
                return { color: 'white' };
              return Math.floor((sx + sy) / 2 / s + 40) % 3 === 0
                ? { color: 'skyLight' }
                : { tone };
            },
          ),
        );
      }).flat(),
      ...Array.from({ length: 18 }, (_, i) => {
        const t = 0.42 + (i / 17) * 0.58;
        const [x, up] = spine(t);
        const claw = noise(i, 3, 3);
        return ball(
          at(x + 2 + claw * 3, 3 - (i % 3) * 3, up - 3 - claw * 3),
          (1.2 + claw * 1.3) * s,
          'white',
        );
      }),
      ...Array.from({ length: 9 }, (_, i) =>
        ball(
          at(2 + i * 1.6 + noise(i, 1, 1) * 4, 2, 27 - i * 2.2 + noise(i, 2, 2) * 6),
          0.8 * s,
          'white',
        ),
      ),
    ];
  }),
  /** Tubarão-baleia pintadinho em um tanque de vidro. `size` 1 mede 40x18. */
  whale_shark_tank: animated(
    ground(({ a, b, z, size, phase }) => {
      const s = size;
      const [w, d, h] = [20 * s, 9 * s, 20 * s];
      const swim = [0, 1, 2, 1][phase] ?? 0;
      return [
        block([a - w, b - d, z], [a + w, b + d, z + 2 * s], 'dark'),
        block(
          [a - w + 1, b - d + 1, z + 2 * s],
          [a + w - 1, b + d - 1, z + h],
          'blue',
          (p, normal, tone) => {
            if (normal[2] > 0.5)
              return {
                color: noise(p[0] / 4, p[1] / 2, 2) > 0.7 ? 'white' : 'skyLight',
                glow: 'skyLight',
              };
            if (normal[1] > 0.5) {
              const [u, v] = [(p[0] - a) / s - swim, (p[2] - z) / s - 11.6];
              const tail = u < -8 && u > -14 && Math.abs(v - Math.sign(v) * (-8 - u) * 0.8) < 1.1;
              const body = Math.hypot(u / 10.6, v / 4.2) < 1;
              const fin = u > -2 && u < 2 && v > 3 && v < 6.6 - Math.abs(u);
              if (body || tail || fin) {
                if (Math.hypot(u - 8, v - 0.6) < 0.8) return { color: 'ink' };
                if (v < -2) return { color: 'white', glow: 'white' };
                return (Math.floor(u) + Math.floor(v)) % 3 === 0
                  ? { color: 'white', glow: 'skyLight' }
                  : { color: 'blueDark', glow: 'blueDark' };
              }
            }
            const fish = noise(Math.floor(p[0] / 3 + p[1] / 3), Math.floor(p[2] / 3), 9);
            if (fish > 0.93) return { color: 'yellow', glow: 'yellow' };
            return { color: tone === 2 ? 'blue' : 'skyLight', glow: 'blue' };
          },
        ),
        ...[-1, 1].flatMap((i) =>
          [-1, 1].map((j) => stem(a + i * (w - 1), b + j * (d - 1), z, z + h + 1, 1, 'gray')),
        ),
        block([a - w, b - d, z + h], [a + w, b - d + 1.6, z + h + 1.6], 'gray'),
        block([a - w, b - d, z + h], [a - w + 1.6, b + d, z + h + 1.6], 'gray'),
      ];
    }),
  ),
  /** Arquibancada curva de beisebol, com o campo em leque. `size` 1 mede 58. */
  baseball_park: ground(({ a, b, z, size, color }) => {
    const s = size;
    const home: Vec = [a - 20 * s, b - 20 * s, z];
    return [
      {
        solid: heightfield(
          [a - 29 * s, b - 29 * s, z],
          [a + 29 * s, b + 29 * s, z + 18 * s],
          (pa, pb) => {
            const far = Math.hypot(pa - home[0], pb - home[1]) / s;
            const inField = pa > home[0] - 2 * s && pb > home[1] - 2 * s;
            if (inField) return z + (far < 42 ? 0.6 : far < 47 ? 6 : 0.6) * s;
            const back = Math.max(home[0] - pa, home[1] - pb) / s;
            return z + Math.min(17, 3 + Math.floor(back) * 1.9) * s;
          },
        ),
        material: color ?? 'green',
        paint: (p, normal, tone) => {
          const [u, v] = [(p[0] - home[0]) / s, (p[1] - home[1]) / s];
          const far = Math.hypot(u, v);
          if (u > -2 && v > -2) {
            if (far > 47) return { material: 'gray', tone: 0 };
            if (far > 41.6) return { material: 'pine', tone };
            const isBase = [
              [1, 1],
              [14, 1],
              [1, 14],
              [14, 14],
            ].some(([x = 0, y = 0]) => Math.hypot(u - x, v - y) < 1.2);
            if (isBase || Math.min(Math.abs(u), Math.abs(v)) < 0.6) return { color: 'white' };
            if (Math.hypot(u - 7, v - 7) < 1.8) return { color: 'tan' };
            if (Math.max(u, v) < 19 && far < 21 && (u > 14 || v > 14 || u < 2 || v < 2))
              return { color: 'tan' };
            return { tone: Math.floor(far / 5) % 2 ? 0 : 1 };
          }
          if (normal[2] < Math.hypot(...normal) * 0.5) return { material: 'gray', tone };
          const crowd = noise(p[0] * 1.3, p[1] * 1.3, 6);
          return crowd > 0.75
            ? { color: 'red' }
            : crowd > 0.5
              ? { color: 'white' }
              : crowd > 0.3
                ? { color: 'blue' }
                : { color: 'slate' };
        },
      },
      ...[
        [-27, 14],
        [14, -27],
        [-27, -27],
      ].flatMap(([da = 0, db = 0]) => [
        stem(a + da * s, b + db * s, z, z + 32 * s, 1 * s, 'gray'),
        block(
          [a + (da - 3) * s, b + (db - 1) * s, z + 30 * s],
          [a + (da + 3) * s, b + (db + 2) * s, z + 35 * s],
          'white',
          (p, _, tone) =>
            Math.floor(p[2]) % 2 === 0 ? { color: 'yellowLight', glow: 'yellowLight' } : { tone },
        ),
      ]),
    ];
  }),
  /** Portal de luz: um torii de néon com um redemoinho de cor no vão. */
  neon_gate: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const glow: Painter = (p, _, tone) => ({
        tone: (Math.floor(p[2] + p[0]) + phase) % 4 === 0 ? 0 : tone,
        glow: color === 'teal' ? 'tealLight' : 'pinkLight',
      });
      const material = color ?? 'pink';
      return [
        block([a - 11 * s, b - 4 * s, z], [a + 11 * s, b + 4 * s, z + 2 * s], 'dark'),
        {
          solid: box([a - 7.4 * s, b - 0.4, z + 2 * s], [a + 7.4 * s, b + 0.4, z + 18 * s]),
          material: 'purple',
          paint: (p) => {
            const [u, v] = [(p[0] - a) / s, (p[2] - z) / s - 10];
            const swirl =
              (Math.atan2(v, u) / Math.PI + 1) * 2 + Math.hypot(u, v) / 4 - phase / 2 + 8;
            const step = Math.floor(swirl * 2) % 4;
            const hue =
              (['purple', 'purpleLight', 'skyLight', 'pinkLight'] as const)[step] ?? 'purple';
            return { color: hue, glow: hue };
          },
        },
        ...[-8.4, 8.4].map((da) => ({
          solid: column([a + da * s, b], 1.7 * s, 1.5 * s, z + 2 * s, z + 24 * s),
          material,
          paint: glow,
        })),
        block([a - 11 * s, b - s, z + 18 * s], [a + 11 * s, b + s, z + 20.4 * s], material, glow),
        block(
          [a - 13 * s, b - 1.6 * s, z + 24 * s],
          [a + 13 * s, b + 1.6 * s, z + 27 * s],
          material,
          glow,
        ),
        ...[-1, 1].map((side) =>
          block(
            [a + (side > 0 ? 12 : -15) * s, b - 1.6 * s, z + 25.4 * s],
            [a + (side > 0 ? 15 : -12) * s, b + 1.6 * s, z + 28.4 * s],
            material,
            glow,
          ),
        ),
      ];
    }),
  ),
  /** Pavilhão octogonal de artes marciais, com telhado verde e uma cebola dourada. */
  martial_hall: ground(({ a, b, z, size, color }) => {
    const s = size;
    const eight = (pa: number, pb: number): number => {
      const [x, y] = [Math.abs(pa - a), Math.abs(pb - b)];
      return Math.max(x, y, (x + y) * 0.7071) / s;
    };
    return [
      {
        solid: heightfield(
          [a - 25 * s, b - 25 * s, z],
          [a + 25 * s, b + 25 * s, z + 19 * s],
          (pa, pb) => (eight(pa, pb) < 24 ? z + 18 * s : z - 1),
        ),
        material: 'white',
        paint: (p, normal, tone) => {
          const v = (p[2] - z) / s;
          const u = Math.floor(p[0] - p[1] + 200) % 6;
          if (v < 2 || v > 16 || u === 0)
            return { tone: tone === 0 ? 0 : normal[2] > 0.9 ? 0 : tone };
          return v > 4 && v < 14
            ? { color: tone === 2 ? 'blueDark' : 'blue', glow: 'yellowLight' }
            : { tone };
        },
      },
      {
        solid: heightfield(
          [a - 30 * s, b - 30 * s, z + 18 * s],
          [a + 30 * s, b + 30 * s, z + 46 * s],
          (pa, pb) => {
            const t = 1 - eight(pa, pb) / 29;
            return t < 0 ? z : z + (19.6 + 6 * t + 19 * t ** 2.2) * s;
          },
        ),
        material: color ?? 'copper',
        paint: (p, _, tone) => {
          const turn = ((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 20) % 1;
          return { tone: turn < 0.24 ? 2 : tone };
        },
      },
      { solid: column([a, b], 3 * s, 2 * s, z + 43 * s, z + 47 * s), material: 'yellow' },
      ball([a, b, z + 49 * s], 3.2 * s, 'yellow'),
      { solid: column([a, b], 1.6 * s, 0.1, z + 51 * s, z + 55 * s), material: 'yellow' },
    ];
  }),
  /** Telhado de vidro e aço em ondas, sobre pilares. `size` 1 mede 56x40. */
  wave_canopy: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      ...[-24, 0, 24].flatMap((da) =>
        [-16, 16].map((db) => stem(a + da * s, b + db * s, z, z + 20 * s, 1.2 * s, 'gray')),
      ),
      {
        solid: heightfield(
          [a - 28 * s, b - 20 * s, z + 18 * s],
          [a + 28 * s, b + 20 * s, z + 32 * s],
          (_pa, pb) => {
            const v = (pb - b) / (20 * s);
            return (
              z +
              (21 +
                7 * Math.sqrt(Math.max(0, 1 - (v + 0.2) ** 2 / 1.5)) +
                (v > 0.7 ? (v - 0.7) * 9 : 0)) *
                s
            );
          },
        ),
        material: color ?? 'white',
        paint: (p, normal, tone) => {
          if (Math.abs(normal[2]) < 0.3) return { tone };
          const isRib = Math.floor(p[0] - a + 80) % 8 === 0 || Math.floor(p[1] - b + 80) % 8 === 0;
          return isRib
            ? { tone: 2 }
            : Math.floor((p[0] - a + 80) / 8) % 2
              ? { color: tone === 0 ? 'skyLight' : 'blue', glow: 'yellowLight' }
              : { tone };
        },
      },
    ];
  }),
} satisfies Record<string, DetailType>;
