import {
  animated,
  ball,
  block,
  facing,
  ground,
  onScreen,
  oval,
  rod,
  roof,
  stem,
  type DetailType,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import type { Painter, Part } from './raster';
import { box, column, disc, ellipsoid, type Vec } from './solids';

/** Leque aberto em pé, virado para a frente (`b`). `paint` recebe o ângulo e a distância. */
function fanPart(
  [a, b, z]: Vec,
  radius: number,
  material: MaterialName,
  paint: (turn: number, far: number, tone: 0 | 1 | 2) => ReturnType<Painter>,
): Part {
  return {
    solid: disc([a, b, z], radius, 1.8, 'b'),
    material,
    paint: (p, _, tone) => {
      const [u, v] = [p[0] - a, p[2] - z];
      const turn = Math.atan2(v, u) / Math.PI;
      if (turn < 0.1 || turn > 0.9) return null;
      return paint(turn, Math.hypot(u, v) / radius, tone);
    },
  };
}

/** Objetos enormes que servem de letreiro, no telhado ou no chão. */
export const WARES = {
  /** Boneco redondo da sorte, com um olho pintado e outro por pintar. */
  daruma: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const center = at(0, 0, 7);
    return [
      {
        solid: ellipsoid(center, [7 * s, 7 * s, 7.6 * s], z),
        material: color ?? 'red',
        paint: (p, _, tone) => {
          const [x, y] = onScreen(p, center).map((n) => n / s) as [number, number];
          const face = Math.hypot(x / 7.6, (y - 1.2) / 4.4);
          const isFront = p[0] - a + p[1] - b > 0;
          if (isFront && face < 1) {
            const eye = Math.hypot(Math.abs(x) - 3, y - 1);
            if (eye < 1.9) return { color: eye < 1.1 && x < 0 ? 'ink' : 'white' };
            if (Math.abs(y - 3.6) < 0.7 && Math.abs(Math.abs(x) - 3.2) < 2.2)
              return { color: 'ink' };
            if (Math.abs(x) < 1.4 && Math.abs(y + 1.9) < 0.6) return { color: 'redDark' };
            return { color: tone === 2 ? 'cream' : 'creamLight' };
          }
          if (isFront && y < -5 && y > -9 && Math.abs(Math.abs(x) - 2.6 + (y + 5) * 0.4) < 0.7)
            return { color: 'yellow' };
          return { tone };
        },
      },
    ];
  }),
  /** Gato da sorte que acena com a pata. */
  lucky_cat: animated(
    roof(({ a, b, z, size, color, phase }) => {
      const s = size;
      const at = facing([a, b, z], s);
      const head = at(0, 1, 13);
      const wave = [0, 1.6, 0, -1][phase] ?? 0;
      const fur = color ?? 'white';
      return [
        oval(at(0, 0, 4.4), [5 * s, 5 * s, 5 * s], fur),
        oval(at(-2.8, 3.2, 1.2), [1.6 * s, 1.6 * s, 1.4 * s], fur),
        oval(at(2.8, 3.2, 1.2), [1.6 * s, 1.6 * s, 1.4 * s], fur),
        oval(at(0, 4, 5), [1.4 * s, 1.4 * s, 3 * s], 'yellow', (p, _, tone) => {
          const [x] = onScreen(p, at(0, 4, 5));
          return Math.abs(x) < 0.6 ? { color: 'amber' } : { tone };
        }),
        ...[-3.6, 3.6].flatMap((x) => [
          {
            solid: column([at(x, 1, 0)[0], at(x, 1, 0)[1]], 2 * s, 0.2, z + 15.6 * s, z + 20 * s),
            material: fur,
            paint: ((p, _, tone) =>
              p[0] + p[1] - 2 * at(x, 1, 0)[0] > 0.8 * s && p[2] < z + 18 * s && tone < 2
                ? { color: 'pink' }
                : { tone }) satisfies Painter,
          },
        ]),
        oval(head, [5 * s, 5 * s, 4.4 * s], fur, (p, _, tone) => {
          const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
          if (Math.abs(Math.abs(x) - 2.6) < 0.7 && Math.abs(y - 0.4) < 1.1) return { color: 'ink' };
          if (Math.abs(x) < 0.8 && Math.abs(y + 1.4) < 0.7) return { color: 'pink' };
          if (Math.abs(x) > 4 && Math.abs(x) < 6 && Math.abs(y + 1.4) < 0.5)
            return { color: 'slate' };
          return { tone };
        }),
        { solid: column([a, b], 4.2 * s, 4 * s, z + 8.4 * s, z + 9.8 * s), material: 'red' },
        ball(at(0, 4.2, 8.6), 1.3 * s, 'yellow'),
        // A pata que chama a sorte.
        ...rod(at(4.4, 1, 7), at(6.4, 1, 13 + wave * 0.5), 1.6 * s, fur),
        ball(at(6.2, 1.6, 15 + wave), 2.1 * s, fur),
      ];
    }),
  ),
  /** Boneca de madeira torneada. */
  kokeshi: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 0.2, 17);
    return [
      {
        solid: column([a, b], 4.4 * s, 3.4 * s, z, z + 12 * s),
        material: color ?? 'red',
        paint: (p, _, tone) => {
          const [x] = onScreen(p, [a, b, z]);
          const v = (p[2] - z) / s;
          if (v < 1.2 || v > 11) return { material: 'cream', tone };
          const flower = Math.hypot(
            (x / s) % 5 < 0 ? ((x / s) % 5) + 5 - 2.5 : ((x / s) % 5) - 2.5,
            (v % 5) - 2.5,
          );
          return flower < 1.5 ? { color: flower < 0.7 ? 'yellow' : 'white' } : { tone };
        },
      },
      ball(head, 5 * s, 'cream', (p, normal, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        if (y > 2.6 || Math.abs(x) > 5.6 || p[0] - head[0] + p[1] - head[1] < 0) {
          return normal[2] > 0.92 ? { color: 'red' } : { color: tone === 0 ? 'slate' : 'ink' };
        }
        if (Math.abs(Math.abs(x) - 2.4) < 1.2 && Math.abs(y - 0.4) < 0.5) return { color: 'ink' };
        if (Math.abs(x) < 0.8 && Math.abs(y + 2.4) < 0.6) return { color: 'red' };
        return { tone: tone === 2 ? 1 : 0 };
      }),
    ];
  }),
  /** Bola bordada com losangos coloridos. */
  temari: roof(({ a, b, z, size, color }) => {
    const center: Vec = [a, b, z + 7 * size];
    return [
      ball(center, 7 * size, color ?? 'red', (p, _, tone) => {
        const angle = Math.atan2(p[1] - b, p[0] - a);
        const lift = Math.asin(Math.max(-1, Math.min(1, (p[2] - center[2]) / (7 * size))));
        const u = (((angle / Math.PI + 1) * 4) % 1) - 0.5;
        const v = Math.abs(lift) / 1.2;
        const petal = Math.abs(u) * 2 + v;
        if (Math.abs(lift) < 0.12) return { color: 'yellow' };
        if (petal < 0.42) return { color: 'white' };
        if (petal < 0.62) return { color: 'yellowLight' };
        if (petal > 0.8 && petal < 0.95) return { color: 'white' };
        return { tone };
      }),
    ];
  }),
  /** Chaleira de ferro com alça e bico. */
  iron_kettle: roof(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'dark';
    const at = facing([a, b, z], s);
    return [
      oval([a, b, z + 6 * s], [8 * s, 8 * s, 6 * s], material, (p, _, tone) => ({
        tone:
          p[2] < z + 7 * s &&
          Math.floor(p[2] - z) % 2 === 0 &&
          Math.floor(p[0] - p[1] + 60) % 2 === 0
            ? 0
            : tone,
      })),
      { solid: column([a, b], 4.4 * s, 3.4 * s, z + 11 * s, z + 12.6 * s), material },
      ball([a, b, z + 13.4 * s], 1.4 * s, 'yellow'),
      ...rod(at(6, 0, 6), at(11, 0, 10.4), 1.8 * s, material, 1.2 * s),
      ...Array.from({ length: 11 }, (_, i) => {
        const angle = (i / 10) * Math.PI;
        return ball(at(Math.cos(angle) * 6, 0, 11 + Math.sin(angle) * 8), 0.9 * s, 'wood');
      }),
    ];
  }),
  /** Sandália de madeira com duas travessas e tira de pano. */
  geta: ground(({ a, b, z, size, color }) => {
    const s = size;
    const top = z + 7 * s;
    return [
      block([a - 9 * s, b - 5 * s, z], [a - 5.6 * s, b + 5 * s, top], 'wood'),
      block([a + 4 * s, b - 5 * s, z], [a + 7.4 * s, b + 5 * s, top], 'wood'),
      {
        solid: box([a - 13 * s, b - 6 * s, top], [a + 13 * s, b + 6 * s, top + 3 * s]),
        material: 'wood',
        paint: (p, normal, tone) => ({
          tone: normal[2] > 0.5 && noise(p[0] / 6, p[1], 3) > 0.7 ? 1 : tone,
        }),
      },
      ...[-1, 1].flatMap((side) =>
        Array.from({ length: 12 }, (_, i) => {
          const t = i / 11;
          return ball(
            [
              a + (8 - t * 15) * s,
              b + side * t * 5 * s,
              top + (3 + Math.sin(t * Math.PI * 0.85) * 5) * s,
            ],
            1.5 * s,
            color ?? 'red',
          );
        }),
      ),
    ];
  }),
  /** Leque aberto com o desenho de um sol. */
  folding_fan: roof(({ a, b, z, size, color }) => [
    fanPart([a, b, z + 1], 13 * size, color ?? 'red', (turn, far, tone) => {
      if (far < 0.36) return Math.floor(turn * 24) % 2 === 0 ? { material: 'wood', tone } : null;
      const fold = Math.floor(turn * 20) % 2;
      if (far > 0.93) return { color: 'yellow' };
      const sun = Math.hypot((turn - 0.5) * 2.4, far - 0.68);
      return sun < 0.2 ? { color: 'yellowLight' } : { tone: fold ? 1 : 0 };
    }),
    ball([a, b + 0.6, z + 1.4], 1.4 * size, 'yellow'),
  ]),
  /** Instrumento de três cordas, encostado em pé. */
  shamisen: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    return [
      {
        solid: box([a - 4 * s, b - 1.6 * s, z], [a + 4 * s, b + 1.6 * s, z + 8 * s]),
        material: color ?? 'wood',
        paint: (p, normal, tone) => {
          if (normal[1] < 0.5) return { tone };
          const edge = Math.min(4 * s - Math.abs(p[0] - a), p[2] - z, z + 8 * s - p[2]);
          if (Math.abs(p[0] - a) < 1 && p[2] > z + 1.6 * s) return { color: 'slate' };
          return edge < 0.9 ? { tone } : { color: 'creamLight' };
        },
      },
      block([a - 0.8 * s, b - 0.6 * s, z + 8 * s], [a + 0.8 * s, b + s, z + 22 * s], 'dark'),
      block([a - 1.4 * s, b - s, z + 22 * s], [a + 1.4 * s, b + s, z + 25 * s], 'dark'),
      ...[-2.6, 0, 2.6].map((_, i) =>
        ball([a + (i % 2 ? 2.4 : -2.4) * s, b, z + (22.4 + i * 0.9) * s], 0.9 * s, 'cream'),
      ),
      ball(at(5, 1.5, 2), 1.6 * s, 'yellow'),
    ];
  }),
  /** Bilboquê japonês: martelo de madeira com uma bola na ponta. */
  kendama: roof(({ a, b, z, size, color }) => {
    const s = size;
    return [
      { solid: column([a, b], 2.6 * s, 1.4 * s, z, z + 5 * s), material: 'wood' },
      stem(a, b, z + 4 * s, z + 14 * s, 1.3 * s, 'wood'),
      { solid: column([a, b], 1 * s, 0.6 * s, z + 14 * s, z + 17 * s), material: 'wood' },
      { solid: disc([a, b, z + 10 * s], 2.4 * s, 10 * s, 'a'), material: 'wood' },
      { solid: disc([a + 5 * s, b, z + 10 * s], 3.4 * s, 2 * s, 'a'), material: 'cream' },
      { solid: disc([a - 5 * s, b, z + 10 * s], 3 * s, 2 * s, 'a'), material: 'cream' },
      ball([a, b, z + 19 * s], 4.4 * s, color ?? 'red', (_, normal, tone) =>
        normal[2] > 0.9 ? { color: 'white' } : { tone },
      ),
    ];
  }),
  /** Moeda oval de ouro, em pé. */
  koban: roof(({ a, b, z, size, color }) => {
    const s = size;
    const center: Vec = [a, b, z + 8 * s];
    return [
      {
        solid: ellipsoid(center, [5.4 * s, 1.5 * s, 8.4 * s]),
        material: color ?? 'yellow',
        paint: (p, _, tone) => {
          const [u, v] = [(p[0] - a) / s, (p[2] - center[2]) / s];
          const far = Math.hypot(u / 5.4, v / 8.4);
          if (far > 0.8) return { tone };
          if (Math.hypot(u, Math.abs(v) - 4.6) < 1.3) return { color: 'amber' };
          return Math.abs(u) < 0.8 && Math.abs(v) < 2.6
            ? { color: 'amber' }
            : { tone: Math.floor(v + 40) % 2 ? 0 : 1 };
        },
      },
    ];
  }),
  /** Baú cheio de moedas ovais. */
  koban_chest: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      block(
        [a - 6 * s, b - 4 * s, z],
        [a + 6 * s, b + 4 * s, z + 6 * s],
        'wood',
        (p, normal, tone) =>
          normal[2] < 0.5 && Math.abs(Math.abs(p[0] - a) - 4 * s) < 0.8
            ? { color: 'ink' }
            : { tone },
      ),
      ...Array.from({ length: 11 }, (_, i) =>
        oval(
          [
            a + ((i % 4) - 1.5) * 2.7 * s,
            b + (Math.floor(i / 4) - 1) * 2.2 * s,
            z + (6.6 + (i % 3) * 0.7) * s,
          ],
          [1.9 * s, 1.3 * s, 0.9 * s],
          color ?? 'yellow',
        ),
      ),
    ];
  }),
  /** Elmo de samurai com chifres dourados. */
  kabuto: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    return [
      {
        solid: column([a, b], 7.6 * s, 5.6 * s, z, z + 4.4 * s),
        material: color ?? 'red',
        paint: (p, _, tone) => ({ tone: Math.floor((p[2] - z) / s) % 2 ? tone : 2 }),
      },
      {
        solid: ellipsoid([a, b, z + 4 * s], [5.8 * s, 5.8 * s, 7 * s], z + 4 * s),
        material: 'dark',
        paint: (p, _, tone) => ({
          tone: ((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 6) % 1 < 0.2 ? 0 : tone,
        }),
      },
      ball([a, b, z + 11 * s], 1 * s, 'yellow'),
      ...[-1, 1].flatMap((side) =>
        Array.from({ length: 8 }, (_, i) => {
          const t = i / 7;
          return ball(
            at(side * (1 + Math.sin(t * 2) * 5), 5, 6 + t * 10),
            (1.3 - t * 0.7) * s,
            'yellow',
          );
        }),
      ),
      ball(at(0, 5.4, 6), 1.6 * s, 'yellow'),
    ];
  }),
  /** Armadura completa sentada em um baú. */
  armor: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const plate = color ?? 'red';
    const lace: Painter = (p, _, tone) => ({
      ...(Math.floor((p[2] - z) / s) % 2 === 0 ? { material: 'dark' as const } : {}),
      tone,
    });
    const head = at(0, 0.4, 17);
    return [
      block([a - 4.4 * s, b - 4.4 * s, z], [a + 4.4 * s, b + 4.4 * s, z + 5 * s], 'wood'),
      { solid: column([a, b], 4.8 * s, 3 * s, z + 5 * s, z + 9 * s), material: plate, paint: lace },
      {
        solid: column([a, b], 3.4 * s, 4 * s, z + 8 * s, z + 14 * s),
        material: 'dark',
        paint: (p, _, tone) =>
          Math.abs(p[2] - z - 11 * s) < 0.7 * s ? { material: plate } : { tone },
      },
      oval(at(-5.6, 0, 11.6), [2 * s, 2 * s, 2.8 * s], plate, lace),
      oval(at(5.6, 0, 11.6), [2 * s, 2 * s, 2.8 * s], plate, lace),
      ball(head, 2.6 * s, 'dark', (p, _, tone) => {
        const [x, y] = onScreen(p, head);
        return Math.abs(Math.abs(x) - 1.6 * s) < 0.7 * s && Math.abs(y - 0.2) < 0.7
          ? { color: 'yellow' }
          : { tone };
      }),
      { solid: column([a, b], 4.4 * s, 3 * s, z + 17 * s, z + 18.6 * s), material: plate },
      {
        solid: ellipsoid([a, b, z + 18.6 * s], [3 * s, 3 * s, 3 * s], z + 18.6 * s),
        material: 'dark',
      },
      ...[-1, 1].flatMap((side) =>
        rod(at(side, 2.6, 19), at(side * 5, 2.6, 24), 0.8 * s, 'yellow', 0.4 * s),
      ),
    ];
  }),
  /** Três bolinhos doces em um espeto. */
  dango: roof(({ a, b, z, size }) => [
    stem(a, b, z, z + 23 * size, 0.7 * size, 'cream'),
    ball([a, b, z + 7 * size], 3.6 * size, 'green'),
    ball([a, b, z + 13 * size], 3.6 * size, 'white'),
    ball([a, b, z + 19 * size], 3.6 * size, 'pink'),
  ]),
  /** Bolinho de arroz com alga. */
  onigiri: roof(({ a, b, z, size }) => {
    const s = size;
    return Array.from({ length: 6 }, (_, i) => {
      const half = (6.4 - i * 1.1) * s;
      const up = z + i * 1.9 * s;
      return {
        solid: box([a - half, b - 2.4 * s, up], [a + half, b + 2.4 * s, up + 1.9 * s]),
        material: 'white' as const,
        paint: ((p, normal, tone) => {
          if (Math.abs(p[0] - a) < 2.4 * s && p[2] < z + 5.4 * s)
            return { color: tone === 0 ? 'slate' : 'ink' };
          return { tone: normal[2] > 0.5 || noise(p[0], p[1], p[2]) < 0.8 ? tone : 1 };
        }) satisfies Painter,
      };
    });
  }),
  /** Tigela fumegante de macarrão, com ovo, alga e hashi. */
  ramen: {
    ...roof(({ a, b, z, size, color }) => {
      const s = size;
      const top = z + 7 * s;
      return [
        {
          solid: column([a, b], 4 * s, 8.4 * s, z, top),
          material: color ?? 'red',
          paint: (p, normal, tone) => {
            const far = Math.hypot(p[0] - a, p[1] - b) / s;
            if (normal[2] < 0.5) {
              return p[2] > z + 4.8 * s && Math.floor(p[0] - p[1] + 60) % 4 < 2
                ? { color: 'white' }
                : { tone };
            }
            if (far > 7.2) return { color: 'white' };
            return { color: Math.sin(p[0] * 1.4 + Math.sin(p[1])) > 0.2 ? 'yellowLight' : 'amber' };
          },
        },
        oval(
          [a - 3 * s, b + 1.4 * s, top + 0.6],
          [2.4 * s, 2.4 * s, 1.2 * s],
          'white',
          (p, _, tone) =>
            Math.hypot(p[0] - a + 3 * s, p[1] - b - 1.4 * s) < 1.2 * s
              ? { color: 'yellow' }
              : { tone },
        ),
        block([a + 1 * s, b - 5 * s, top - 1], [a + 5 * s, b - 4 * s, top + 5 * s], 'dark'),
        oval([a + 2.6 * s, b + 2.6 * s, top + 0.6], [2.4 * s, 2.4 * s, 0.9 * s], 'pink'),
        ...rod(
          [a - 7 * s, b - 5 * s, top + 1],
          [a + 9 * s, b + 1 * s, top + 4 * s],
          0.7 * s,
          'wood',
        ),
        ...rod(
          [a - 7 * s, b - 3.4 * s, top + 1],
          [a + 9 * s, b + 3 * s, top + 4 * s],
          0.7 * s,
          'wood',
        ),
      ];
    }),
    vent: ({ a, b, z, size }) => [a, b, z + 9 * size],
  },
  /** Doce em forma de flor de cerejeira, em um pratinho. */
  blossom_sweet: roof(({ a, b, z, size, color }) => {
    const s = size;
    return [
      { solid: column([a, b], 6 * s, 8.6 * s, z, z + 2 * s), material: 'dark' },
      ...[0, 1, 2, 3, 4].map((i) => {
        const angle = (i / 5) * 2 * Math.PI + 0.5;
        return oval(
          [a + Math.cos(angle) * 3.9 * s, b + Math.sin(angle) * 3.9 * s, z + 4 * s],
          [3.1 * s, 3.1 * s, 2.8 * s],
          color ?? 'pink',
          (_, __, tone) => ({ tone: tone === 2 ? 1 : 0 }),
        );
      }),
      ball([a, b, z + 6 * s], 2 * s, 'yellow'),
    ];
  }),
  /** Garrafa de saquê e copinho. */
  sake_bottle: roof(({ a, b, z, size, color }) => {
    const s = size;
    return [
      oval([a, b, z + 5 * s], [5 * s, 5 * s, 5.4 * s], color ?? 'white', (p, _, tone) =>
        Math.abs(p[2] - z - 5 * s) < 1.6 * s && (p[0] - p[1] + 90) % 5 < 2
          ? { material: 'indigo' }
          : { tone },
      ),
      { solid: column([a, b], 3 * s, 1.5 * s, z + 9 * s, z + 13 * s), material: color ?? 'white' },
      {
        solid: column([a, b], 1.5 * s, 2.6 * s, z + 13 * s, z + 15 * s),
        material: color ?? 'white',
      },
    ];
  }),
  /** Pincel de caligrafia em pé. `size` 1 tem 60 de altura. */
  writing_brush: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      {
        solid: column([a, b], 1, 8 * s, z, z + 12 * s),
        material: 'dark',
        paint: (p, _, tone) => ({ tone: Math.floor(p[0] - p[1] + 60) % 3 === 0 ? 1 : tone }),
      },
      { solid: column([a, b], 8 * s, 6.4 * s, z + 12 * s, z + 18 * s), material: 'white' },
      { solid: column([a, b], 6.6 * s, 6.6 * s, z + 18 * s, z + 21 * s), material: 'yellow' },
      {
        solid: column([a, b], 6.2 * s, 6.2 * s, z + 21 * s, z + 72 * s),
        material: color ?? 'vermilion',
        paint: (p, _, tone) => {
          const v = (p[2] - z - 21 * s) / s;
          const turn = ((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 6) % 1;
          const isGlass = v % 9 > 3.4 && v % 9 < 7 && turn > 0.25 && turn < 0.75;
          return isGlass
            ? { color: tone === 2 ? 'blueDark' : 'blue', glow: 'yellowLight' }
            : { tone };
        },
      },
      { solid: column([a, b], 6.4 * s, 4 * s, z + 72 * s, z + 76 * s), material: 'yellow' },
      ...rod([a, b, z + 76 * s], [a, b, z + 80 * s], 1 * s, 'red'),
    ];
  }),
  /** Máscara de teatro branca com maquiagem vermelha, em um painel. */
  kabuki_mask: roof(({ a, b, z, size, color }) => {
    const s = size;
    const center: Vec = [a, b, z + 9 * s];
    return [
      {
        solid: ellipsoid(center, [7.4 * s, 2.4 * s, 9 * s]),
        material: 'white',
        paint: (p, _, tone) => {
          const [u, v] = [(p[0] - a) / s, (p[2] - center[2]) / s];
          const m = Math.abs(u);
          if (v > 5.4) return { color: 'ink' };
          if (m > 1.2 && m < 4.6 && Math.abs(v - 1.6 - (m - 3) * 0.4) < 0.9)
            return { color: 'ink' };
          if (Math.abs(v - 3.6 - m * 0.45) < 0.9 && m > 0.8)
            return { material: color ?? 'red', tone: 1 };
          if (Math.abs(m - 4.4 - v * 0.2) < 0.8 && v < 0)
            return { material: color ?? 'red', tone: 1 };
          if (m < 2.4 && Math.abs(v + 4.6 + m * 0.4) < 0.8) return { color: 'redDark' };
          return { tone };
        },
      },
    ];
  }),
  /** Rolo de papel aberto, em pé, com a pintura de uma montanha e um sol. */
  painted_scroll: roof(({ a, b, z, size, color }) => {
    const s = size;
    return [
      block(
        [a - 8 * s, b - 0.6, z + 1.4 * s],
        [a + 8 * s, b + 0.6, z + 15 * s],
        'cream',
        (p, normal, tone) => {
          if (normal[1] < 0.5) return { tone };
          const [u, v] = [(p[0] - a) / s, (p[2] - z) / s];
          if (Math.abs(u) > 6.8) return { material: color ?? 'indigo', tone: 1 };
          const peak = 11 - Math.abs(u + 1) * 1.5;
          if (v < peak) return { color: v > 8 ? 'white' : v > 3.4 ? 'blueDark' : 'blue' };
          if (Math.hypot(u - 4, v - 11.6) < 1.7) return { color: 'red' };
          return { color: 'creamLight' };
        },
      ),
      { solid: disc([a, b, z + 1.4 * s], 1.4 * s, 18 * s, 'a'), material: 'wood' },
      { solid: disc([a, b, z + 15.4 * s], 1.4 * s, 18 * s, 'a'), material: 'wood' },
    ];
  }),
  /** Tabuleiro de shōgi com peças em pé. `size` 1 mede 26. */
  shogi_board: ground(({ a, b, z, size, color }) => {
    const s = size;
    const half = 13 * s;
    const top = z + 5 * s;
    const pieces: readonly (readonly [number, number, 0 | 1])[] = [
      [-3, 3, 0],
      [-1, 3, 0],
      [1, 3, 0],
      [3, 3, 0],
      [0, 2, 0],
      [-2, 1, 0],
      [2, 0, 1],
      [-3, -3, 1],
      [-1, -3, 1],
      [1, -3, 1],
      [3, -3, 1],
      [0, -2, 1],
    ];
    return [
      ...[-1, 1].flatMap((i) =>
        [-1, 1].map((j) =>
          stem(a + i * (half - 3), b + j * (half - 3), z, z + 3 * s, 2 * s, 'wood'),
        ),
      ),
      block(
        [a - half, b - half, z + 2 * s],
        [a + half, b + half, top],
        color ?? 'cream',
        (p, normal, tone) => {
          if (normal[2] < 0.5) return { material: 'thatch', tone };
          const cell = (half * 2 - 2) / 9;
          const isLine = (p[0] - a + half - 1) % cell < 0.8 || (p[1] - b + half - 1) % cell < 0.8;
          return isLine ? { color: 'wood' } : { color: 'creamLight' };
        },
      ),
      ...pieces.flatMap(([i, j, side]) => {
        const [ca, cb] = [a + i * 2.75 * s, b + j * 2.75 * s];
        return [
          block(
            [ca - 1.3 * s, cb - 0.7 * s, top],
            [ca + 1.3 * s, cb + 0.7 * s, top + 3.4 * s],
            'yellow',
            (p, normal, tone) =>
              normal[1] > 0.5 && Math.abs(p[0] - ca) < 0.6
                ? { color: side ? 'red' : 'ink' }
                : { tone },
          ),
          block(
            [ca - 0.7 * s, cb - 0.7 * s, top + 3.4 * s],
            [ca + 0.7 * s, cb + 0.7 * s, top + 4.6 * s],
            'yellow',
          ),
        ];
      }),
    ];
  }),
  /** Cabaça de remédio ou de saquê, com cordão. */
  gourd: roof(({ a, b, z, size, color }) => [
    ball([a, b, z + 4.4 * size], 4.6 * size, color ?? 'orange'),
    ball([a, b, z + 10.6 * size], 3 * size, color ?? 'orange'),
    {
      solid: column([a, b], 2.4 * size, 2.4 * size, z + 7.6 * size, z + 8.8 * size),
      material: 'red',
    },
    stem(a, b, z + 13 * size, z + 15.4 * size, 0.9 * size, 'wood'),
  ]),
  /** Grou de papel dobrado, com asas abertas. */
  paper_crane: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const paper = color ?? 'white';
    const wing = (side: 1 | -1): Part[] =>
      Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return oval(
          at(side * (1.4 + t * 9), -t * 2, 7 + t * 8),
          [(2.6 - t * 2) * s, (2.6 - t * 2) * s, (2.4 - t * 1.4) * s],
          paper,
          (_p, __, tone) => ({ tone: i % 3 === 2 ? 2 : tone }),
        );
      });
    return [
      ...[0, 1, 2, 3, 4].map((i) =>
        oval(at(0, 0, 3 + i * 1.4), [(3.6 - i * 0.6) * s, (3.6 - i * 0.6) * s, 1.4 * s], paper),
      ),
      ...wing(-1),
      ...wing(1),
      ...rod(at(0, 2, 6), at(0, 7, 13), 1.2 * s, paper, 0.8 * s),
      ...rod(at(0, 7, 13), at(0, 9.4, 11), 0.9 * s, 'red', 0.4 * s),
      ...rod(at(0, -2, 6), at(0, -7, 14), 1.4 * s, paper, 0.5 * s),
    ];
  }),
  /** Tigela de cerâmica com flores altas arranjadas. */
  flower_arrangement: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    return [
      { solid: column([a, b], 3 * s, 6 * s, z, z + 3.4 * s), material: 'dark' },
      ...rod(at(0, 0, 3), at(-4, 0, 17), 0.7 * s, 'wood', 0.4 * s),
      ...rod(at(0, 0, 3), at(6, 0, 11), 0.7 * s, 'wood', 0.4 * s),
      ball(at(-4, 0, 17.4), 2 * s, color ?? 'pink'),
      ball(at(-2.4, 0, 13), 1.6 * s, color ?? 'pink'),
      ball(at(-4.6, 0, 11), 1.4 * s, 'white'),
      ball(at(6, 0, 11.4), 1.9 * s, 'yellow'),
      oval(at(2, 1, 5), [3 * s, 3 * s, 2 * s], 'leaf'),
    ];
  }),
  /** Alvo redondo de arco e flecha, com flechas fincadas. */
  archery_target: ground(({ a, b, z, size }) => {
    const s = size;
    const center: Vec = [a, b, z + 7 * s];
    return [
      ...rod([a - 3 * s, b - 3 * s, z], [a, b, z + 9 * s], 0.7, 'wood'),
      ...rod([a + 3 * s, b - 3 * s, z], [a, b, z + 9 * s], 0.7, 'wood'),
      {
        solid: disc(center, 5.4 * s, 2 * s, 'b'),
        material: 'straw',
        paint: (p, normal, tone) => {
          if (normal[1] < 0.5) return { tone };
          const far = Math.hypot(p[0] - a, p[2] - center[2]) / s;
          return { color: far < 1.4 || (far > 2.6 && far < 3.7) || far > 4.7 ? 'ink' : 'white' };
        },
      },
      ...rod(
        [a + s, b + s, center[2] + s],
        [a + 2 * s, b + 6 * s, center[2] + 2.4 * s],
        0.5,
        'red',
      ),
      ...rod(
        [a - 1.4 * s, b + s, center[2] - s],
        [a - 1 * s, b + 6 * s, center[2] + 0.4 * s],
        0.5,
        'red',
      ),
    ];
  }),
  /** Globo de vidro com uma montanha nevada dentro. */
  mountain_globe: ground(({ a, b, z, size }) => {
    const s = size;
    const center: Vec = [a, b, z + 13 * s];
    return [
      {
        solid: column([a, b], 9 * s, 7.4 * s, z, z + 4.4 * s),
        material: 'vermilion',
        paint: (p, _, tone) =>
          Math.abs(p[2] - z - 2.2 * s) < 0.7 ? { color: 'yellow' } : { tone },
      },
      ball(center, 10 * s, 'blue', (p, _, tone) => {
        const [x, y] = onScreen(p, center).map((n) => n / s) as [number, number];
        const peak = 5 - Math.abs(x) * 0.75;
        if (y < -7.4) return { color: 'pinkLight' };
        if (y < peak)
          return { color: y > peak - 3 - Math.sin(x * 2) || y > 2.4 ? 'white' : 'blueDark' };
        if (Math.hypot(x + 5.6, y - 7) < 2.4) return { color: 'white' };
        if (noise(p[0], p[1], p[2]) > 0.9) return { color: 'pinkLight' };
        return { color: tone === 2 ? 'blue' : 'skyLight' };
      }),
    ];
  }),
} satisfies Record<string, DetailType>;
