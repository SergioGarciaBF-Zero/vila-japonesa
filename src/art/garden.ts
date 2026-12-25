import {
  animated,
  ball,
  block,
  eyes,
  facing,
  ground,
  onScreen,
  oval,
  PHASES,
  rod,
  segments,
  stem,
  stripes,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import { awning, column, disc, ellipsoid, gable, hip, taper, vault, type Vec } from './solids';

const BRIGHT: readonly MaterialName[] = ['red', 'yellow', 'blue', 'pink', 'orange', 'purple'];
const bright = (index: number): MaterialName => BRIGHT[index % BRIGHT.length] ?? 'red';

/** Folhagem aparada: pontos mais escuros espalhados. */
export const leafy: Painter = (p, _, tone) =>
  noise(p[0] + 31 * Math.floor(p[2]), p[1] + 17 * Math.floor(p[2]), 7) > 0.84
    ? { tone: darker(tone) }
    : { tone };

/** Coisa miúda pousada no chão: recebe sombra e não ganha contorno escuro. */
export const flat = (part: Part): Part => ({ ...part, isGround: true });

/** Passarinho de frente, com bico amarelo. */
export function bird(at: Vec, size: number, material: MaterialName): Part[] {
  const place = facing(at, size);
  const head = place(1.2, 0, 4);
  return [
    oval(place(0, 0, 1.8), [2 * size, 2 * size, 1.8 * size], material),
    ball(head, 1.5 * size, material, eyes(head, 0, 0.4)),
    ball(place(3.6, 0, 3.8), 0.7 * size, 'yellow'),
    oval(place(-3, -0.4, 2.4), [1.3 * size, 1.3 * size, 0.6 * size], material),
  ];
}

/** Enfeites pequenos de jardim, de praça e de praia. */
export const GARDEN = {
  hydrant: ground(({ a, b, z, size, color }) => {
    const body = color ?? 'red';
    const s = size;
    return [
      stem(a, b, z, z + 2 * s, 4.2 * s, body),
      stem(a, b, z + 2 * s, z + 12 * s, 2.8 * s, body),
      stem(a, b, z + 11.4 * s, z + 13 * s, 4 * s, body),
      {
        solid: ellipsoid([a, b, z + 13 * s], [3.2 * s, 3.2 * s, 4.4 * s], z + 13 * s),
        material: body,
      },
      stem(a, b, z + 17 * s, z + 19 * s, 1.1 * s, 'white'),
      // Bocas dos lados, com tampa clara.
      ...[-1, 1].flatMap((side) => {
        const at = facing([a, b, z], s);
        return [
          ...rod(at(side * 3, 0, 7.4), at(side * 6, 0, 7.4), 1.6 * s, body),
          ball(at(side * 6.8, 0, 7.4), 1.5 * s, 'white'),
        ];
      }),
      ball(facing([a, b, z], s)(0, 3, 7.4), 1.7 * s, 'white'),
    ];
  }),
  /** Caixa de correio de tampa redonda, com a bandeirinha levantada. */
  mailbox: ground(({ a, b, z, size, color }) => {
    const s = size;
    const base = z + 9 * s;
    return [
      stem(a, b, z, base, 1.3 * s, 'wood'),
      {
        solid: vault([a - 3.6 * s, b - 5 * s, base], [a + 3.6 * s, b + 5 * s, base + 7.5 * s], 'b'),
        material: color ?? 'blue',
        paint: (p, normal, tone) => {
          if (normal[1] < 0.9) return { tone };
          const [u, v] = [Math.abs(p[0] - a) / s, (p[2] - base) / s];
          if (u < 2 && v > 3.4 && v < 4.6) return { color: 'ink' };
          return u < 1 && v > 1 && v < 2.2 ? { color: 'white' } : { tone };
        },
      },
      block(
        [a + 3.6 * s, b - 1 * s, base + 3 * s],
        [a + 4.6 * s, b + 0.4 * s, base + 11 * s],
        'red',
      ),
      block(
        [a + 3.6 * s, b - 1 * s, base + 8 * s],
        [a + 4.6 * s, b + 3.4 * s, base + 11 * s],
        'red',
      ),
    ];
  }),
  gnome: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 0, 9.4);
    return [
      oval(at(-2.4, 1.4, 1), [1.7 * s, 1.7 * s, 1.4 * s], 'dark'),
      oval(at(2.4, 1.4, 1), [1.7 * s, 1.7 * s, 1.4 * s], 'dark'),
      { solid: column([a, b], 3.8 * s, 2.6 * s, z + 1 * s, z + 8 * s), material: 'blue' },
      stem(a, b, z + 3 * s, z + 4.2 * s, 3.7 * s, 'yellow'),
      ball(at(-5.4, 0.6, 5), 1.5 * s, 'blue'),
      ball(at(5.4, 0.6, 5), 1.5 * s, 'blue'),
      ball(head, 3 * s, 'cream', eyes(head, 2, -0.6)),
      oval(at(0, 2, 5.8), [2.2 * s, 2.2 * s, 3 * s], 'white'),
      ball(at(0, 2.6, 9), 0.9 * s, 'pink'),
      {
        solid: column([a, b], 3.3 * s, 0.3, z + 12.2 * s, z + 23 * s),
        material: color ?? 'red',
      },
      // Cogumelinho ao lado.
      ...[at(8, 0, 0)].flatMap(([ma, mb]) => [
        stem(ma, mb, z, z + 2.6 * s, 0.9 * s, 'white'),
        {
          solid: ellipsoid([ma, mb, z + 2.4 * s], [2.2 * s, 2.2 * s, 2 * s], z + 2.4 * s),
          material: 'red' as const,
        },
      ]),
    ];
  }),
  /** Espantalho de braços abertos, com um corvo que não se assustou. */
  scarecrow: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const shirt = color ?? 'red';
    const head = at(0, 0, 17.5);
    return [
      stem(a, b, z, z + 16 * s, 0.9, 'wood'),
      ...rod(at(-11, 0, 13), at(11, 0, 13), 0.8, 'wood'),
      ...rod(at(-8, 0, 13), at(8, 0, 13), 1.7 * s, shirt),
      {
        solid: column([a, b], 3.2 * s, 2.5 * s, z + 6 * s, z + 14 * s),
        material: shirt,
        paint: (p, _, tone) => {
          const [x, y] = onScreen(p, at(0, 2, 10));
          return Math.abs(x - 1.5) < 1.4 && Math.abs(y) < 1.4 ? { material: 'yellow' } : { tone };
        },
      },
      { solid: column([a, b], 3.6 * s, 2.8 * s, z + 3 * s, z + 7 * s), material: 'blue' },
      ball(at(-10.5, 0, 13), 1.4 * s, 'straw'),
      ball(at(10.5, 0, 13), 1.4 * s, 'straw'),
      ball(head, 3.2 * s, 'cream', eyes(head, 1.8, -0.4)),
      ball(at(0, 3, 17), 0.7 * s, 'orange'),
      stem(a, b, z + 20.8 * s, z + 21.6 * s, 4.4 * s, 'straw'),
      { solid: column([a, b], 2.8 * s, 1 * s, z + 21.6 * s, z + 26 * s), material: 'straw' },
      ...bird(at(-8, 0, 14.6), 0.8 * s, 'dark'),
      ...[-5, 5].flatMap((x) => {
        const [pa, pb] = at(x, 2.4, 0);
        return [
          oval([pa, pb, z + 2.4], [1.3, 1.3, 2.8], 'leaf'),
          ball([pa, pb, z + 4.8], 1.1, 'yellow'),
        ];
      }),
    ];
  }),
  /** Placas em forma de seta, cada uma para um lado. */
  signpost: ground(({ a, b, z, size }) => {
    const s = size;
    const arrow = (up: number, isLeft: boolean, material: MaterialName): Part => {
      const [from, to] = isLeft ? [-7.5, 3] : [-3, 7.5];
      const middle = z + (up + 2.2) * s;
      return block(
        [a + from * s, b + 1 * s, z + up * s],
        [a + to * s, b + 2.4 * s, middle + 2.2 * s],
        material,
        (p, normal, tone) => {
          const u = (p[0] - a) / s;
          const v = Math.abs(p[2] - middle) / s;
          const point = isLeft ? u - from : to - u;
          if (point < v * 1.3) return null;
          return normal[1] > 0.5 && v < 0.6 && point > 3 && point < 9 && Math.floor(u) % 4 !== 0
            ? { color: 'white' }
            : { tone };
        },
      );
    };
    return [
      stem(a, b, z, z + 30 * s, 1.2 * s, 'wood'),
      ball([a, b, z + 30.4 * s], 1.7 * s, 'yellow'),
      arrow(22, false, 'red'),
      arrow(15, true, 'blue'),
      arrow(8, false, 'yellow'),
      ball([a - 3 * s, b + 1, z], 2.4 * s, 'leaf'),
      ball([a + 3 * s, b + 3 * s, z], 2 * s, 'leaf'),
    ];
  }),
  /** Espreguiçadeira listrada. */
  lounger: ground(({ a, b, z, size, color }) => {
    const [w, d] = [3.2 * size, 6.5 * size];
    return [
      ...[-w + 0.6, w - 0.6].flatMap((da) =>
        [-d + 1, d - 1].map((db) => stem(a + da, b + db, z, z + 3, 0.7, 'white')),
      ),
      block([a - w, b - 2, z + 3], [a + w, b + d, z + 4.4], color ?? 'blue', stripes(1, 2)),
      {
        solid: awning([a - w, b - d, z + 3], [a + w, b - 1.6, z + 10], 'b', 1.6),
        material: color ?? 'blue',
        paint: stripes(1, 2),
      },
    ];
  }),
  beach_ball: ground(({ a, b, z, size, color }) => [
    ball([a, b, z + 2.6 * size], 2.6 * size, color ?? 'red', segments(a, b, 6)),
  ]),
  bird_house: ground(({ a, b, z, size, color }) => {
    const s = size;
    const base = z + 12 * s;
    return [
      stem(a, b, z, base, 1.1 * s, 'wood'),
      block(
        [a - 3.6 * s, b - 3.6 * s, base],
        [a + 3.6 * s, b + 3.6 * s, base + 7 * s],
        color ?? 'yellow',
        (p, normal, tone) =>
          normal[1] > 0.5 && Math.hypot(p[0] - a, p[2] - base - 3.8 * s) < 2 * s
            ? { color: 'ink' }
            : { tone },
      ),
      ...rod([a, b + 3.6 * s, base + 1.4 * s], [a, b + 6 * s, base + 1.4 * s], 0.6, 'wood'),
      {
        solid: gable(
          [a - 5 * s, b - 4.4 * s, base + 7 * s],
          [a + 5 * s, b + 4.4 * s, base + 12.6 * s],
          'b',
        ),
        material: 'red',
        paint: (p, normal, tone) =>
          normal[1] > 0.9 && p[2] - base - 7 * s < (5 * s - Math.abs(p[0] - a)) * 1.1 - 2
            ? { material: color ?? 'yellow', tone }
            : { tone },
      },
      ...bird([a, b, base + 12 * s], 0.9 * s, 'blue'),
      ball([a - 1, b + 2, z], 2.2 * s, 'leaf'),
      ball([a + 2.4, b + 1, z + 0.4], 1.6 * s, 'pink'),
    ];
  }),
  /** Pétalas caídas no chão. */
  petals: ground(({ a, b, z, size, color }) =>
    Array.from({ length: 12 }, (_, i) => {
      const angle = i * 2.4;
      const reach = (2 + (i % 5) * 1.2) * size;
      return flat(
        oval(
          [a + Math.cos(angle) * reach, b + Math.sin(angle) * reach, z],
          [0.9, 0.9, 0.5],
          color ?? 'pink',
          () => ({ color: i % 3 === 0 ? 'white' : 'pinkLight' }),
        ),
      );
    }),
  ),
  /** Montinho de neve no chão. */
  snow_patch: ground(({ a, b, z, size }) => [
    flat({
      solid: ellipsoid([a, b, z], [7 * size, 7 * size, 1.4], z - 0.2),
      material: 'white',
      paint: (p, _, tone) => ({
        color: tone === 2 || noise(p[0], p[1], 4) > 0.9 ? 'mist' : 'white',
      }),
    }),
    ball([a - 4.5 * size, b + 3 * size, z + 0.8], 1.6 * size, 'white'),
    ball([a + 4.4 * size, b - 3.4 * size, z + 0.8], 1.9 * size, 'white'),
  ]),
  /** Toalha xadrez com cesta, melancia e suco. */
  picnic: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [w, d] = [12 * s, 10 * s];
    const cloth = color ?? 'red';
    return [
      flat(
        block([a - w, b - d, z - 0.5], [a + w, b + d, z + 0.6], cloth, (p) => {
          const isA = Math.floor((p[0] - a + 40) / 3) % 2 === 0;
          const isB = Math.floor((p[1] - b + 40) / 3) % 2 === 0;
          return isA && isB
            ? { material: cloth, tone: 1 }
            : isA || isB
              ? { material: cloth, tone: 0 }
              : { color: 'white' };
        }),
      ),
      // Cesta de vime com alça.
      block([a - 9 * s, b - 6 * s, z], [a - 1 * s, b - 0.5 * s, z + 5 * s], 'wood', (p, _, tone) =>
        (Math.floor(p[0] + p[1]) + Math.floor(p[2] / 1.5)) % 2 === 0 ? { color: 'tan' } : { tone },
      ),
      ...Array.from({ length: 11 }, (_, i) => {
        const angle = (i / 10) * Math.PI;
        return ball(
          [a - 5 * s + Math.cos(angle) * 3.6 * s, b - 3.2 * s, z + (5 + Math.sin(angle) * 5) * s],
          0.7,
          'wood',
        );
      }),
      // Meia melancia e uma fatia.
      {
        solid: ellipsoid([a + 6 * s, b - 3 * s, z + 0.4], [4 * s, 4 * s, 4.6 * s], z),
        material: 'leaf',
        paint: (p, _, tone) =>
          Math.floor(((Math.atan2(p[1] - b + 3 * s, p[0] - a - 6 * s) / Math.PI + 1) * 12) / 2) %
            2 ===
          0
            ? { color: 'greenDark' }
            : { tone },
      },
      {
        solid: gable([a + 1 * s, b + 3 * s, z + 0.5], [a + 9 * s, b + 5.4 * s, z + 6.5 * s], 'b'),
        material: 'red',
        paint: (p, _, tone) => {
          const v = (p[2] - z - 0.5) / s;
          if (v < 1) return { color: 'greenDark' };
          if (v < 1.9) return { color: 'white' };
          return v < 3.4 && Math.floor(p[0] - a) % 3 === 0 ? { color: 'ink' } : { tone };
        },
      },
      stem(a - 7 * s, b + 4 * s, z, z + 4 * s, 1.5 * s, 'orange'),
      stem(a - 7 * s, b + 4 * s, z + 4 * s, z + 7 * s, 0.4, 'white'),
      stem(a - 2.6 * s, b + 6 * s, z, z + 4 * s, 1.5 * s, 'orange'),
      stem(a - 2.6 * s, b + 6 * s, z + 4 * s, z + 7 * s, 0.4, 'white'),
    ];
  }),
  /** Três cata-ventos girando. */
  pinwheels: animated(
    ground(({ a, b, z, size, phase }) => {
      const spots: readonly (readonly [number, number, number, MaterialName])[] = [
        [-8, -1, 13, 'pink'],
        [8, -1, 16, 'blue'],
        [0, 2, 21, 'yellow'],
      ];
      const at = facing([a, b, z], size);
      return spots.flatMap(([x, front, up, material], index) => {
        const [ca, cb, cz] = at(x, front, up);
        const r = 5 * size;
        return [
          stem(ca, cb, z, cz, 0.7, 'white'),
          {
            solid: disc([ca, cb + 1, cz], r, 1, 'b'),
            material,
            paint: (p: Vec, normal: Vec, tone: 0 | 1 | 2) => {
              const [u, v] = [p[0] - ca, p[2] - cz];
              const reach = Math.hypot(u, v) / r;
              if (reach < 0.2) return { color: 'white' as const };
              const turn =
                (Math.atan2(v, u) / Math.PI) * 2 + reach * 0.8 + 8 + (phase + index) / PHASES;
              if (turn % 1 > 0.62) return null;
              if (normal[1] < 0.5) return { tone };
              return turn % 1 < 0.28 ? { material: 'white' as const, tone: 0 as const } : { tone };
            },
          },
          ball([ca + 1, cb + 1, z], 1.7 * size, 'leaf'),
        ];
      });
    }),
  ),
  bird_bath: ground(({ a, b, z, size, color }) => {
    const s = size;
    const stone = color ?? 'white';
    const top = z + 11 * s;
    return [
      { solid: column([a, b], 4 * s, 3 * s, z, z + 2 * s), material: stone },
      { solid: column([a, b], 2 * s, 1.6 * s, z + 2 * s, z + 8 * s), material: stone },
      {
        solid: column([a, b], 2.4 * s, 7 * s, z + 7.4 * s, top),
        material: stone,
        paint: (p, normal, tone) => {
          const reach = Math.hypot(p[0] - a, p[1] - b) / s;
          if (normal[2] < 0.5 || reach > 5.7) return { tone };
          return { color: reach % 3 < 0.7 ? 'white' : 'skyLight' };
        },
      },
      ...bird(facing([a, b, top], s)(-4, 0.6, -0.4), 1.1 * s, 'blue'),
      ...bird(facing([a, b, top], s)(5.4, -2, 0), 0.9 * s, 'orange'),
    ];
  }),
  /** Carrinho de duas rodas cheio de flores, com toldo. */
  flower_cart: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [w, d] = [10 * s, 4.4 * s];
    const bed = z + 9 * s;
    return [
      ...[-6 * s, 6 * s].map((da): Part => ({
        solid: disc([a + da, b + d + 0.6, z + 3.6 * s], 3.6 * s, 1.4, 'b'),
        material: 'dark',
        paint: (p, _, tone) => {
          const [u, v] = [p[0] - a - da, p[2] - z - 3.6 * s];
          const reach = Math.hypot(u, v) / s;
          if (reach > 2.7 || reach < 0.9) return { tone };
          return Math.min(Math.abs(u), Math.abs(v)) < 0.6
            ? { color: 'yellow' }
            : { color: 'cream' };
        },
      })),
      block([a - w, b - d, z + 4 * s], [a + w, b + d, bed], 'green', (p, _, tone) =>
        (p[2] - z) % 3 < 0.8 ? { tone: darker(tone) } : { tone },
      ),
      block([a - w + 1, b - d + 1, bed], [a + w - 1, b + d - 1, bed + 1], 'leaf'),
      ...Array.from({ length: 14 }, (_, i) =>
        ball(
          [
            a + (-8.4 + (i % 7) * 2.8) * s,
            b + (i < 7 ? 2.4 : -1.6) * s,
            bed + (i < 7 ? 1.8 : 3.8) * s + (i % 2) * 0.8,
          ],
          1.7 * s,
          bright(i * 3 + (i > 6 ? 1 : 0)),
        ),
      ),
      ...[-w + 1, w - 1].flatMap((da) => [
        stem(a + da, b - d + 1, bed, bed + 12 * s, 0.6, 'white'),
        stem(a + da, b + d - 1, bed, bed + 10 * s, 0.6, 'white'),
      ]),
      {
        solid: awning([a - w, b - d - 1, bed + 9 * s], [a + w, b + d + 2, bed + 15 * s], 'b', 2),
        material: color ?? 'pink',
        paint: stripes(0, 3),
      },
    ];
  }),
  /** Dois balanços, um indo e outro voltando. */
  swing_set: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const top = z + 20 * s;
      const frame = color ?? 'red';
      return [
        ...[-12 * s, 12 * s].flatMap((da) =>
          [-7 * s, 7 * s].flatMap((db) => rod([a + da, b + db, z], [a + da, b, top], 0.9, frame)),
        ),
        ...rod([a - 12 * s, b, top], [a + 12 * s, b, top], 1.1, frame),
        ...[-5.5 * s, 5.5 * s].flatMap((da, i) => {
          const sway = Math.sin(((phase + i * 2) / PHASES) * 2 * Math.PI) * 4.5 * s;
          const seat = z + 5 * s + Math.abs(sway) * 0.3;
          return [
            ...[-2.2 * s, 2.2 * s].flatMap((shift) =>
              rod([a + da + shift, b, top], [a + da + shift, b + sway, seat], 0.45, 'white'),
            ),
            block(
              [a + da - 3 * s, b + sway - 1.6, seat - 1],
              [a + da + 3 * s, b + sway + 1.6, seat + 0.6],
              i === 0 ? 'yellow' : 'blue',
            ),
          ];
        }),
      ];
    }),
  ),
  sundial: ground(({ a, b, z, size, color }) => {
    const s = size;
    const stone = color ?? 'cream';
    const top = z + 10 * s;
    return [
      { solid: column([a, b], 5 * s, 4 * s, z, z + 2 * s), material: stone },
      { solid: column([a, b], 2.4 * s, 2.4 * s, z + 2 * s, z + 8 * s), material: stone },
      {
        solid: column([a, b], 5.4 * s, 7 * s, z + 7.6 * s, top),
        material: stone,
        paint: (p, normal, tone) => {
          if (normal[2] < 0.5) return { tone };
          const reach = Math.hypot(p[0] - a, p[1] - b) / s;
          const hour = (Math.atan2(p[1] - b, p[0] - a) / Math.PI) * 6 + 12;
          if (reach > 4 && reach < 5.8 && Math.abs(hour - Math.round(hour)) < 0.2) {
            return { color: 'woodDark' };
          }
          // A sombra do ponteiro.
          return Math.abs(p[0] - a + (p[1] - b) * 0.2) < 0.8 && p[1] < b
            ? { color: 'tan' }
            : { tone: 0 };
        },
      },
      // Ponteiro triangular dourado.
      block(
        [a - 4.4 * s, b - 0.7, top],
        [a + 3 * s, b + 0.7, top + 7 * s],
        'yellow',
        (p, _, tone) => (p[2] - top > (a + 3 * s - p[0]) * 0.95 ? null : { tone }),
      ),
    ];
  }),
  phone_booth: ground(({ a, b, z, size, color }) => {
    const s = size;
    const r = 5 * s;
    const top = z + 22 * s;
    const paintGlass: Painter = (p, normal, tone) => {
      if (normal[2] > 0.5) return { tone };
      const u = (normal[1] > 0.5 ? p[0] - a : p[1] - b) + r;
      const v = p[2] - z;
      if (v > 18.4 * s) {
        return u > 1.4 && u < r * 2 - 1.4 && v < 21 * s
          ? { color: tone === 2 ? 'cream' : 'creamLight', glow: 'yellowLight' }
          : { tone };
      }
      if (v < 3 * s || u < 1.4 || u > r * 2 - 1.4 || v % 4.6 < 1) return { tone };
      if (Math.abs(u - r) < 0.5) return { tone };
      return { color: tone === 2 ? 'blue' : 'skyLight', glow: 'yellowLight' };
    };
    return [
      block([a - r - 0.8, b - r - 0.8, z], [a + r + 0.8, b + r + 0.8, z + 1.4], 'gray'),
      block([a - r, b - r, z + 1.4], [a + r, b + r, top], color ?? 'red', paintGlass),
      {
        solid: taper([a - r - 1, b - r - 1, top], [a + r + 1, b + r + 1, top + 4 * s], 3.4 * s),
        material: color ?? 'red',
      },
    ];
  }),
  /** Rede listrada; as pontas ficam a 18 pixels do centro, uma de cada lado da tela. */
  hammock: ground(({ a, b, z, size, color }) => {
    const at = facing([a, b, z], size);
    const count = 26;
    return [
      ...rod(at(-19, 0, 15), at(-13, 1, 9), 0.5, 'white'),
      ...rod(at(19, 0, 15), at(13, 1, 9), 0.5, 'white'),
      ...Array.from({ length: count + 1 }, (_, i): Part => {
        const t = i / count;
        const fat = Math.sin(t * Math.PI) ** 0.6;
        return {
          solid: ellipsoid(at(-13 + t * 26, 1, 9 - Math.sin(t * Math.PI) * 4.6), [
            (1 + fat * 2.6) * size,
            (1 + fat * 2.6) * size,
            (0.8 + fat * 1.5) * size,
          ]),
          material: Math.floor(i / 3) % 2 === 0 ? (color ?? 'red') : 'yellow',
        };
      }),
      // Travesseiro e livro.
      oval(at(-7, 1, 9.4), [2.4 * size, 2.4 * size, 1.8 * size], 'white'),
    ];
  }),
  /** Quatro troncos deitados em roda, com marshmallows no espeto. */
  log_circle: ground(({ a, b, z, size }) => {
    const far = 11.5 * size;
    const long = 11 * size;
    const r = 2.3 * size;
    const log = (center: Vec, axis: 'a' | 'b'): Part => ({
      solid: disc(center, r, long, axis),
      material: 'wood',
      paint: (p, normal, tone) => {
        const isEnd = normal[axis === 'a' ? 0 : 1] > 0.9;
        const across = p[axis === 'a' ? 1 : 0] - center[axis === 'a' ? 1 : 0];
        if (!isEnd) return { tone };
        return { color: Math.hypot(across, p[2] - center[2]) > r * 0.55 ? 'cream' : 'tan' };
      },
    });
    const skewer = (from: Vec, to: Vec): Part[] => [
      ...rod(from, to, 0.4, 'wood'),
      ball(to, 1.2, 'white'),
    ];
    return [
      log([a - far, b, z + r], 'b'),
      log([a, b - far, z + r], 'a'),
      log([a + far, b, z + r], 'b'),
      log([a, b + far, z + r], 'a'),
      ...skewer([a - far + 2, b + 3, z + 4], [a - 4, b + 2, z + 8]),
      ...skewer([a + 3, b - far + 2, z + 4], [a + 2, b - 4, z + 8]),
    ];
  }),
  sand_castle: ground(({ a, b, z, size, color }) => {
    const s = size;
    const grain: Painter = (p, _, tone) =>
      noise(Math.floor(p[0] - p[1]), Math.floor(p[2]), 9) > 0.85
        ? { tone: darker(tone) }
        : { tone };
    const tower = (da: number, db: number, r: number, tall: number): Part[] => [
      {
        solid: column([a + da * s, b + db * s], r * 1.15 * s, r * s, z, z + tall * s),
        material: 'sand',
        paint: grain,
      },
      ...Array.from({ length: 6 }, (_, i) => {
        const angle = (i * Math.PI) / 3 + 0.3;
        return block(
          [
            a + (da + Math.cos(angle) * r * 0.8) * s - 0.8,
            b + (db + Math.sin(angle) * r * 0.8) * s - 0.8,
            z + tall * s,
          ],
          [
            a + (da + Math.cos(angle) * r * 0.8) * s + 0.8,
            b + (db + Math.sin(angle) * r * 0.8) * s + 0.8,
            z + (tall + 2) * s,
          ],
          'sand',
        );
      }),
    ];
    return [
      {
        solid: taper([a - 10 * s, b - 10 * s, z], [a + 10 * s, b + 10 * s, z + 7 * s], 1.4 * s),
        material: 'sand',
        paint: (p, normal, tone) => {
          const u = Math.abs(p[0] - a) / s;
          const v = (p[2] - z) / s;
          const arch = v < 3 ? u : Math.hypot(u, v - 3);
          if (normal[1] > 0.5 && arch < 2.4) return { color: 'woodDark' };
          return grain(p, normal, tone);
        },
      },
      ...tower(-8.4, -8.4, 3, 11),
      ...tower(8.4, -8.4, 3, 11),
      ...tower(-8.4, 8.4, 3, 11),
      ...tower(8.4, 8.4, 3, 11),
      ...tower(0, 0, 4.6, 16),
      stem(a, b, z + 16 * s, z + 26 * s, 0.5, 'wood'),
      block([a, b - 0.4, z + 21 * s], [a + 6 * s, b + 0.4, z + 25.6 * s], color ?? 'red'),
      // Conchas na muralha.
      ball([a - 5 * s, b + 10 * s, z + 4 * s], 1.1, 'pink'),
      ball([a + 5 * s, b + 10 * s, z + 4 * s], 1.1, 'pink'),
      ball([a + 10 * s, b, z + 4 * s], 1.1, 'pink'),
    ];
  }),
  /** Arco coberto de folhas e flores, com um caminho por baixo. */
  flower_arch: ground(({ a, b, z, size, color }) => {
    const s = size;
    const petals: readonly MaterialName[] = [color ?? 'pink', 'white', 'red'];
    const curve = (t: number): Vec => {
      // Sobe reto, faz a volta e desce.
      const angle = Math.PI * Math.min(1, Math.max(0, (t - 0.25) / 0.5));
      const leg = t < 0.25 ? t / 0.25 : t > 0.75 ? (1 - t) / 0.25 : 1;
      return [a - Math.cos(angle) * 11 * s, b, z + (leg * 13 + Math.sin(angle) * 10) * s];
    };
    const count = 26;
    return [
      flat(
        block([a - 5 * s, 1, z - 0.6], [a + 5 * s, b * 2 - 1, z + 0.2], 'cream', (p) => ({
          color: p[1] % 4 < 1 ? 'tan' : 'cream',
        })),
      ),
      ...Array.from({ length: count + 1 }, (_, i) =>
        ball(curve(i / count), (2.3 + (i % 3) * 0.4) * s, 'leaf', leafy),
      ),
      ...Array.from({ length: count }, (_, i) => {
        const [pa, pb, pz] = curve((i + 0.5) / count);
        return ball(
          [pa + (i % 2 === 0 ? 1.4 : -0.6), pb + 2, pz + (i % 2 === 0 ? 1.6 : 0)],
          1.3 * s,
          petals[i % petals.length] ?? 'pink',
        );
      }),
    ];
  }),
  /** Arbusto podado em forma de coelho, em um vaso. */
  topiary_rabbit: ground(({ a, b, z, size, color }) => {
    const s = size;
    const base = z + 5 * s;
    const at = facing([a, b, base], s);
    const head = at(0, 0.6, 12);
    return [
      {
        solid: column([a, b], 3.8 * s, 5 * s, z, base),
        material: color ?? 'orange',
        paint: (p, _, tone) => (p[2] > base - 1.4 * s ? { tone: 0 } : { tone }),
      },
      oval(at(0, 0, 4.4), [4.4 * s, 4.4 * s, 5 * s], 'leaf', leafy),
      ball(at(-4.4, 2, 1.6), 1.9 * s, 'leaf'),
      ball(at(4.4, 2, 1.6), 1.9 * s, 'leaf'),
      ball(head, 3.5 * s, 'leaf', eyes(head, 2.2, 0.4, leafy)),
      oval(at(-3, 0, 18), [1.3 * s, 1.3 * s, 4.6 * s], 'leaf'),
      oval(at(3, 0, 18), [1.3 * s, 1.3 * s, 4.6 * s], 'leaf'),
      ball(at(0, 4, 12), 0.8 * s, 'pink'),
      ball(at(-1.8, 3, 8), 1.3 * s, 'red'),
      ball(at(1.8, 3, 8), 1.3 * s, 'red'),
    ];
  }),
  /** Dois varais com lanternas de papel, que acendem à noite. */
  lantern_string: ground(({ a, b, z, size }) => {
    const s = size;
    const w = 13 * s;
    const top = z + 21 * s;
    return [-12 * s, 12 * s].flatMap((db, line) => {
      const height = (t: number): number => top - Math.sin(t * Math.PI) * 5 * s;
      return [
        stem(a - w, b + db, z, top + 1, 1, 'wood'),
        stem(a + w, b + db, z, top + 1, 1, 'wood'),
        ball([a - w, b + db, top + 1.6], 1.4, 'yellow'),
        ball([a + w, b + db, top + 1.6], 1.4, 'yellow'),
        ...Array.from({ length: 4 }, (_, i) =>
          rod(
            [a - w + (w * i) / 2, b + db, height(i / 4)],
            [a - w + (w * (i + 1)) / 2, b + db, height((i + 1) / 4)],
            0.4,
            'dark',
          ),
        ).flat(),
        ...Array.from({ length: 4 }, (_, i) => {
          const t = (i + 0.5) / 4;
          const center: Vec = [a - w + t * 2 * w, b + db, height(t) - 3.4 * s];
          return oval(center, [2.5 * s, 2.5 * s, 2.8 * s], bright(i + line * 3), (p, _, tone) =>
            Math.abs(p[2] - center[2]) > 2.1 * s
              ? { color: 'woodDark' }
              : { tone, glow: tone === 2 ? 'yellow' : 'yellowLight' },
          );
        }),
      ];
    });
  }),
  /** Laguinho com carpas nadando em roda e uma ponte vermelha. */
  koi_pond: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const [w, d] = [20 * s, 12 * s];
      const reach = (p: Vec): number => Math.hypot((p[0] - a) / w, (p[1] - b) / d);
      const fish = (index: number): Part[] => {
        const angle = ((index + phase / PHASES) / 5) * 2 * Math.PI;
        const spot = (turn: number): Vec => [
          a + Math.cos(angle + turn) * w * 0.68,
          b + Math.sin(angle + turn) * d * 0.62,
          z + 0.6,
        ];
        const tint: MaterialName = index % 2 === 0 ? 'orange' : 'white';
        return [
          flat(ball(spot(0), 1.7 * s, tint, () => ({ material: tint, tone: 0 }))),
          flat(ball(spot(-0.13), 1.3 * s, 'orange', () => ({ color: 'orange' }))),
          flat(ball(spot(-0.24), 0.9 * s, tint, () => ({ material: tint, tone: 0 }))),
        ];
      };
      const stones = 20;
      const bridge = 11;
      const [middle, half] = [a - 7 * s, 2.6 * s];
      return [
        flat({
          solid: ellipsoid([a, b, z - 1], [w, d, 1.6], z - 1),
          material: 'blue',
          paint: (p) => {
            const far = reach(p);
            const ripple = noise(p[0] / 5, p[1] / 2, 11 + phase) > 0.87;
            return { color: ripple ? 'white' : far > 0.74 ? 'skyLight' : 'blue' };
          },
        }),
        ...Array.from({ length: stones }, (_, i) => {
          const angle = (i / stones) * 2 * Math.PI;
          const r = (1.7 + noise(i, 3) * 1.1) * s;
          return oval(
            [a + Math.cos(angle) * w, b + Math.sin(angle) * d, z + 0.4],
            [r, r, r * 0.8],
            'gray',
          );
        }),
        ...[0, 1, 2, 3, 4].flatMap(fish),
        // Ponte em arco, atravessando o lago.
        ...Array.from({ length: bridge }, (_, i) => {
          const t = i / (bridge - 1);
          const [pb, up] = [b + (t - 0.5) * 2.3 * d, z + 1 + Math.sin(t * Math.PI) * 6 * s];
          return [
            block(
              [middle - half, pb - 1.4 * s, up],
              [middle + half, pb + 1.4 * s, up + 1.2],
              'wood',
            ),
            ...[-half, half].map((da) => ball([middle + da, pb, up + 4 * s], 0.7, color ?? 'red')),
            ...(i % 2 === 0
              ? [-half, half].map((da) =>
                  stem(middle + da, pb, up, up + 4 * s, 0.6, color ?? 'red'),
                )
              : []),
          ];
        }).flat(),
        flat(oval([a + 5 * s, b - 6 * s, z + 0.6], [2.6, 2.6, 0.5], 'leaf')),
        ball([a + 5 * s, b - 6 * s, z + 1.6], 1.2, 'pink'),
        flat(oval([a + 13 * s, b - 1 * s, z + 0.6], [2.4, 2.4, 0.5], 'leaf')),
      ];
    }),
  ),
  /** Relógio de quatro faces no alto de um poste. */
  street_clock: ground(({ a, b, z, size, color }) => {
    const s = size;
    const iron = color ?? 'teal';
    const [base, r] = [z + 17 * s, 5 * s];
    const middle = base + r;
    return [
      { solid: column([a, b], 4.4 * s, 3 * s, z, z + 3 * s), material: iron },
      stem(a, b, z + 3 * s, base, 1.3 * s, iron),
      stem(a, b, z + 9 * s, z + 10.4 * s, 2.2 * s, 'yellow'),
      block([a - r, b - r, base], [a + r, b + r, base + 2 * r], iron, (p, normal, tone) => {
        if (normal[2] > 0.5) return { tone };
        const u = normal[1] > 0.5 ? p[0] - a : b - p[1];
        const v = p[2] - middle;
        const reach = Math.hypot(u, v) / s;
        if (reach > 4.4) return { tone };
        if (reach > 3.6) return { color: 'yellow' };
        const isHand =
          (Math.abs(u) < 0.6 && v > -0.6 && reach < 3) ||
          (Math.abs(v) < 0.6 && u > -0.6 && reach < 2.4);
        return isHand
          ? { color: 'ink', glow: 'ink' }
          : { color: tone === 2 ? 'creamLight' : 'white', glow: 'yellowLight' };
      }),
      {
        solid: hip(
          [a - r - 1, b - r - 1, base + 2 * r],
          [a + r + 1, b + r + 1, base + 2 * r + 5 * s],
        ),
        material: iron,
      },
      ball([a, b, base + 2 * r + 5.4 * s], 1.3 * s, 'yellow'),
    ];
  }),
  /** Escorregador com casinha no alto; desce para a frente. */
  slide: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [r, deck] = [5 * s, z + 13 * s];
    const back = b - 9 * s;
    return [
      ...[-r, r].flatMap((da) =>
        [-r, r].map((db) => stem(a + da, back + db, z, deck + 11 * s, 0.9, 'white')),
      ),
      block([a - r, back - r, deck - 1.4], [a + r, back + r, deck], 'wood'),
      block([a + r, back - r, deck], [a + r + 0.8, back + r, deck + 4 * s], 'green'),
      {
        solid: hip(
          [a - r - 2, back - r - 2, deck + 10 * s],
          [a + r + 2, back + r + 2, deck + 18 * s],
        ),
        material: color ?? 'red',
      },
      {
        solid: awning([a - 3 * s, back + r, z], [a + 3 * s, b + 14 * s, deck + 1], 'b', 1.6),
        material: 'yellow',
        paint: (p, _, tone) =>
          Math.abs(p[0] - a) > 2 * s ? { color: 'amber' } : { tone: tone === 2 ? 1 : 0 },
      },
      ...rod([a + r + 6 * s, back, z], [a + r, back, deck], 0.7, 'blue'),
      ...rod([a + r + 6 * s, back + 4 * s, z], [a + r, back + 4 * s, deck], 0.7, 'blue'),
      ...[0.25, 0.5, 0.75].flatMap((t) =>
        rod(
          [a + r + 6 * s * (1 - t), back, z + 13 * s * t],
          [a + r + 6 * s * (1 - t), back + 4 * s, z + 13 * s * t],
          0.5,
          'white',
        ),
      ),
    ];
  }),
  /** Gangorra subindo e descendo. */
  seesaw: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const tilt = Math.sin((phase / PHASES) * 2 * Math.PI) * 3.6 * s;
      const middle = z + 4.6 * s;
      return [
        { solid: gable([a - 2, b - 2, z], [a + 2, b + 2, middle], 'a'), material: 'gray' },
        ...rod(
          [a - 10 * s, b, middle + tilt],
          [a + 10 * s, b, middle - tilt],
          1.1,
          color ?? 'purple',
        ),
        ...[-1, 1].flatMap((side) => [
          ball([a + side * 9 * s, b, middle - side * tilt + 1.4], 1.6 * s, 'yellow'),
          stem(
            a + side * 6.6 * s,
            b,
            middle - side * tilt * 0.7,
            middle - side * tilt * 0.7 + 3.4 * s,
            0.6,
            'white',
          ),
        ]),
      ];
    }),
  ),
  /** Caixa de areia com balde e pazinha. */
  sandbox: ground(({ a, b, z, size, color }) => {
    const r = 8 * size;
    return [
      block([a - r, b - r, z], [a + r, b + r, z + 2.4], color ?? 'blue', (p, normal, tone) => {
        const border = Math.min(r - Math.abs(p[0] - a), r - Math.abs(p[1] - b));
        if (normal[2] < 0.5 || border < 1.6) return { tone };
        return { color: noise(p[0], p[1], 5) > 0.88 ? 'cream' : 'creamLight' };
      }),
      { solid: column([a - 3, b + 1], 1.6, 2.4, z + 2.4, z + 6), material: 'red' },
      { solid: column([a + 3, b - 2], 3, 0.6, z + 2.4, z + 6), material: 'sand' },
      ...rod([a + 2, b + 4, z + 3], [a + 5.6, b + 4, z + 5.4], 0.5, 'green'),
    ];
  }),
  /** Sapo, gato e passarinho empilhados. */
  animal_stack: ground(({ a, b, z, size }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const [frog, cat] = [at(0, 0, 5), at(0, 0, 13.4)];
    const smile =
      (center: Vec, belly: MaterialName, half: number): Painter =>
      (p, _, tone) => {
        const [x, y] = onScreen(p, center);
        const curve = -1.8 * s + (x * x) / (half * 3);
        if (Math.abs(x) < half && Math.abs(y - curve) < 0.6) return { color: 'ink' };
        return y < -3 * s && Math.abs(x) < half * 1.4 ? { material: belly, tone } : { tone };
      };
    return [
      { solid: column([a, b], 6.6 * s, 6 * s, z, z + 1.6 * s), material: 'gray' },
      oval(frog, [5.4 * s, 5.4 * s, 4.4 * s], 'green', smile(frog, 'yellow', 3.4 * s)),
      ...[-4.4, 4.4].flatMap((x) => {
        const eye = at(x, 1, 9);
        return [ball(eye, 1.6 * s, 'white', eyes(eye, 0))];
      }),
      ball(at(-6, 3, 1.8), 1.6 * s, 'green'),
      ball(at(6, 3, 1.8), 1.6 * s, 'green'),
      ball(
        cat,
        4.3 * s,
        'orange',
        eyes(cat, 2.8 * s, 0.8, (p, normal, tone) => {
          const [x, y] = onScreen(p, cat);
          if (Math.abs(x) < 0.9 && Math.abs(y + 0.8) < 0.8) return { color: 'pink' };
          if (y > 2.4 * s && Math.abs(x) < 2.4 && Math.floor(x + 20) % 2 === 0) {
            return { color: 'amber' };
          }
          return y < -1.4 * s && Math.abs(x) < 2.4 * s
            ? { material: 'white', tone: tone === 2 ? 1 : 0 }
            : smile(cat, 'white', 0)(p, normal, tone);
        }),
      ),
      ...[-3.6, 3.6].map((x): Part => {
        const [ea, eb, ez] = at(x, 0, 16);
        return {
          solid: column([ea, eb], 1.8 * s, 0.3, ez, ez + 4 * s),
          material: 'orange',
        };
      }),
      ...bird(at(-0.6, 0, 17.4), 1.35 * s, 'blue'),
    ];
  }),
  /** Mina de jardim zen: areia riscada, pedras, bonsai e lanterna. */
  zen_garden: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [w, d] = [21 * s, 13 * s];
    const rocks: readonly (readonly [number, number, number])[] = [
      [-11, 2, 4.2],
      [4, 5, 3],
      [9, 3.4, 2],
    ];
    const lamp: Vec = [a - 6 * s, b - 8 * s, z + 1];
    return [
      block([a - w, b - d, z - 1], [a + w, b + d, z + 1.4], 'wood', (p, normal, tone) => {
        const border = Math.min(w - Math.abs(p[0] - a), d - Math.abs(p[1] - b));
        if (normal[2] < 0.5 || border < 1.4) return { tone };
        const near = Math.min(
          ...rocks.map(([da, db, r]) => Math.hypot(p[0] - a - da * s, p[1] - b - db * s) - r * s),
        );
        // Círculos em volta das pedras; no resto, riscos retos.
        const line = near < 5 * s ? near : p[1] + 100;
        return { color: line % 2.5 < 0.9 ? 'cream' : 'creamLight' };
      }),
      ...rocks.map(([da, db, r]) =>
        oval([a + da * s, b + db * s, z + 1], [r * s, r * s, r * 1.25 * s], 'gray'),
      ),
      flat(oval([a - 12 * s, b + 6 * s, z + 1.4], [2.4, 1.6, 0.8], 'leaf')),
      // Bonsai de tronco torto.
      ...[[a + 14 * s, b - 6 * s] as const].flatMap(([ta, tb]) => [
        oval([ta, tb, z + 1], [5.6 * s, 5 * s, 2.4], 'leaf'),
        ...rod([ta, tb, z + 2], [ta - 2.4 * s, tb + 1, z + 8 * s], 1.4 * s, 'wood'),
        ...rod([ta - 2.4 * s, tb + 1, z + 8 * s], [ta + 2 * s, tb, z + 13 * s], 1.1 * s, 'wood'),
        oval([ta - 4 * s, tb + 2 * s, z + 10 * s], [4 * s, 4 * s, 2.2 * s], color ?? 'leaf', leafy),
        oval([ta + 3 * s, tb - 1 * s, z + 14 * s], [5 * s, 5 * s, 2.8 * s], color ?? 'leaf', leafy),
      ]),
      // Lanterna de pedra.
      stem(lamp[0], lamp[1], z + 1, z + 6 * s, 1.4 * s, 'gray'),
      block(
        [lamp[0] - 2.4 * s, lamp[1] - 2.4 * s, z + 6 * s],
        [lamp[0] + 2.4 * s, lamp[1] + 2.4 * s, z + 10 * s],
        'gray',
        (p, normal, tone) => {
          const u = normal[1] > 0.5 ? p[0] - lamp[0] : p[1] - lamp[1];
          return normal[2] < 0.5 && Math.abs(u) < 1.4 * s && Math.abs(p[2] - z - 8 * s) < 1.3 * s
            ? { color: 'yellow', glow: 'yellowLight' }
            : { tone };
        },
      ),
      {
        solid: hip(
          [lamp[0] - 4 * s, lamp[1] - 4 * s, z + 10 * s],
          [lamp[0] + 4 * s, lamp[1] + 4 * s, z + 13.4 * s],
        ),
        material: 'gray',
      },
    ];
  }),
};
