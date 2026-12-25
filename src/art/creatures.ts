import {
  animated,
  ball,
  block,
  eyes,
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
import { column, ellipsoid, type Vec } from './solids';

/** Bicho de quatro patas de perfil, virado para a direita da tela. */
function quadruped(
  at: ReturnType<typeof facing>,
  s: number,
  coat: MaterialName,
  leg: number,
  paint?: Painter,
): Part[] {
  return [
    ...[-4, 4].flatMap((x) =>
      [-1.2, 1.2].flatMap((front) => rod(at(x, front, 0.8), at(x, front, leg + 1), 0.9 * s, coat)),
    ),
    ...[-3, -1, 1, 3].map((x) =>
      oval(at(x, 0, leg + 2.6), [2.6 * s, 2.6 * s, 2.5 * s], coat, paint),
    ),
  ];
}

/** Carpa de pano presa a um mastro, com a boca aberta para o vento. */
function carpStreamer(
  [a, b, z]: Vec,
  s: number,
  material: MaterialName,
  phase: number,
  turn: number,
): Part[] {
  const count = 9;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const wave = Math.sin(t * 5 - ((phase + turn) * Math.PI) / 2) * 1.5 * t;
    const radius = (1.9 - Math.abs(t - 0.25) * 1.5) * s;
    return oval(
      [a + (1.5 + t * 13) * s, b - (0.4 + t * 2) * s, z + wave * s],
      [1.6 * s, Math.max(0.7, radius), Math.max(0.9, radius) * (i === count - 1 ? 1.9 : 1)],
      i === 0 ? 'white' : material,
      (p, _n, tone) => {
        if (i === 1) return { color: Math.abs(p[2] - z - wave * s - 0.4) < 0.7 ? 'ink' : 'white' };
        return i % 2 === 0 && i < count - 1 ? { tone: 0 } : { tone: tone === 0 ? 1 : tone };
      },
    );
  });
}

function craneBird([a, b, z]: Vec, s: number): Part[] {
  const at = facing([a, b, z], s);
  return [
    ...rod(at(-0.6, 0, 0.6), at(-0.6, 0, 7), 0.5 * s, 'dark'),
    ...rod(at(1, 0, 0.6), at(0.6, 0, 7), 0.5 * s, 'dark'),
    oval(at(0, 0, 8.6), [2.8 * s, 2.8 * s, 2.3 * s], 'white'),
    oval(at(-3.4, 0, 7.6), [1.7 * s, 1.7 * s, 1.5 * s], 'dark'),
    ...rod(at(2, 0.6, 9.6), at(3.6, 0.6, 14.4), 0.9 * s, 'white', 0.7 * s),
    ball(at(3.8, 0.8, 15), 1.2 * s, 'white'),
    ball(at(3.8, 0.8, 16), 0.8 * s, 'red'),
    ...rod(at(4.8, 1, 14.8), at(7.4, 1.2, 14.2), 0.45 * s, 'dark'),
  ];
}

/** Bichos, estátuas e personagens de lendas. Olham para quem joga. */
export const CREATURES = {
  /** Guaxinim das lendas, de pé, com chapéu de palha e barriga redonda. */
  tanuki: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 1.4, 15);
    const belly = at(0, 0.6, 6.4);
    return [
      oval(at(-3, 2.4, 1.2), [2 * s, 2 * s, 1.4 * s], 'wood'),
      oval(at(3, 2.4, 1.2), [2 * s, 2 * s, 1.4 * s], 'wood'),
      oval(belly, [5.6 * s, 5.6 * s, 5.8 * s], 'wood', (p, _, tone) => {
        const [x, y] = onScreen(p, belly).map((n) => n / s) as [number, number];
        const isFront = p[0] - belly[0] + p[1] - belly[1] > 0;
        return isFront && Math.hypot(x / 1.3, y + 0.8) < 4.4
          ? { color: Math.hypot(x, y + 1) < 0.7 ? 'tan' : 'creamLight' }
          : { tone };
      }),
      ...rod(at(-5, 0, 9), at(-7.4, 2, 5.4), 1.5 * s, 'wood'),
      ...rod(at(5, 0, 9), at(7.4, 2, 6), 1.5 * s, 'wood'),
      { solid: ellipsoid(at(8, 2.6, 4), [2 * s, 2 * s, 2.6 * s]), material: 'white' },
      ball(at(-3.8, 0, 18.4), 1.6 * s, 'wood'),
      ball(at(3.8, 0, 18.4), 1.6 * s, 'wood'),
      oval(head, [4.8 * s, 4.8 * s, 4.2 * s], 'wood', (p, _, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        const eye = Math.hypot(Math.abs(x) - 2.6, y - 0.6);
        if (eye < 0.8) return { color: 'white' };
        if (eye < 2) return { color: 'ink' };
        if (Math.hypot(x, y + 1.8) < 1) return { color: 'ink' };
        return Math.hypot(x, y + 2) < 2.6 ? { color: 'creamLight' } : { tone };
      }),
      {
        solid: column([a, b], 7.4 * s, 0.8 * s, z + 18 * s, z + 22 * s),
        material: color ?? 'straw',
        paint: (p, _, tone) => ({ tone: Math.floor(p[2] * 1.3) % 2 ? tone : 2 }),
      },
    ];
  }),
  /** Raposa sentada de um santuário, com lenço no pescoço. */
  kitsune: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 2, 10.4);
    return [
      block([a - 3.4 * s, b - 3.4 * s, z], [a + 3.4 * s, b + 3.4 * s, z + 2.4 * s], 'gray'),
      ...rod(at(0, -2, 4), at(-3.6, -2.4, 11), 1.9 * s, 'white', 1.3 * s),
      oval(at(0, 0, 5.4), [2.8 * s, 2.8 * s, 3.8 * s], 'white'),
      ...[-1.4, 1.4].flatMap((x) => rod(at(x, 2.2, 3), at(x, 1.4, 7), 0.9 * s, 'white')),
      {
        solid: column([at(0, 1, 0)[0], at(0, 1, 0)[1]], 2.9 * s, 2.2 * s, z + 7 * s, z + 8.8 * s),
        material: color ?? 'red',
      },
      oval(head, [2.5 * s, 2.5 * s, 2.3 * s], 'white', eyes(head, 1.4 * s, 0.3)),
      ...rod(at(0, 3.4, 9.8), at(0, 5.6, 9.2), 1.1 * s, 'white', 0.6 * s),
      ...[-1.8, 1.8].map((x) => ({
        solid: column([at(x, 1.6, 0)[0], at(x, 1.6, 0)[1]], 1.1 * s, 0.1, z + 12 * s, z + 15.4 * s),
        material: 'white' as const,
      })),
    ];
  }),
  /** Leão-cachorro de pedra que guarda a entrada. */
  komainu: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const material = color ?? 'gray';
    const head = at(0, 2, 11);
    return [
      block([a - 4 * s, b - 4 * s, z], [a + 4 * s, b + 4 * s, z + 3 * s], 'gray'),
      ball(at(-2.6, -2, 9), 2.4 * s, material),
      oval(at(0, 0, 6), [3.2 * s, 3.2 * s, 3.8 * s], material),
      ...[-1.9, 1.9].flatMap((x) => rod(at(x, 2.6, 3.6), at(x, 1.4, 8), 1.2 * s, material)),
      ...Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * 2 * Math.PI;
        return ball(at(Math.cos(angle) * 3, 1, 11 + Math.sin(angle) * 2.8), 1.5 * s, material);
      }),
      ball(head, 2.8 * s, material, (p, normal, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        if (Math.abs(x) < 1.7 && Math.abs(y + 1.5) < 0.6) return { color: 'redDark' };
        return eyes(head, 1.5 * s, 0.6)(p, normal, tone);
      }),
    ];
  }),
  /** Cervo malhado. */
  deer: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const coat = color ?? 'clay';
    const head = at(7.4, 1, 13);
    return [
      ...quadruped(at, s, coat, 4, (p, _, tone) =>
        noise(p[0] * 0.9, p[1] * 0.9, p[2] * 0.9) > 0.84 ? { color: 'creamLight' } : { tone },
      ),
      ball(at(-5.6, 0, 7.6), 1.2 * s, 'white'),
      ...rod(at(4, 0, 7.4), at(6.4, 0.6, 11.4), 1.5 * s, coat, 1.2 * s),
      oval(head, [2 * s, 2 * s, 1.8 * s], coat, eyes(head, 0.9 * s, 0.3)),
      ...rod(at(8.4, 1, 12.6), at(10, 1.2, 12), 1 * s, coat),
      ...[-1, 1].flatMap((side) => [
        ...rod(at(7 + side * 0.8, 0.4, 14.4), at(6.4 + side * 3, 0, 18.4), 0.5 * s, 'wood'),
        ...rod(at(6.6 + side * 1.8, 0.2, 16.4), at(7.6 + side * 3, 0.6, 16.8), 0.45 * s, 'wood'),
      ]),
    ];
  }),
  /** Cavalo selado, com ou sem `color` na manta. */
  horse: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(8.6, 1, 15);
    return [
      ...quadruped(at, s * 1.05, 'wood', 5),
      oval(at(0, 0, 8.4), [2.9 * s, 2.9 * s, 2.6 * s], color ?? 'red'),
      ...rod(at(-5, 0, 9), at(-7.4, 0, 4), 1 * s, 'dark'),
      ...rod(at(4, 0, 9), at(7.4, 0.6, 14), 2 * s, 'wood', 1.6 * s),
      ...rod(at(3.4, -0.6, 11), at(7, 0, 16.6), 0.9 * s, 'dark'),
      oval(head, [2 * s, 2 * s, 1.8 * s], 'wood', eyes(head, 0.9 * s, 0.4)),
      ...rod(at(9.6, 1.4, 14.4), at(11.4, 2, 12.6), 1.3 * s, 'wood'),
    ];
  }),
  /** Guerreiro a cavalo, com arco e bandeira nas costas. */
  mounted_samurai: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const plate = color ?? 'red';
    const head = at(0, 0.6, 18);
    return [
      ...quadruped(at, s * 1.05, 'dark', 5),
      ...rod(at(4, 0, 9), at(7.4, 0.6, 14), 2 * s, 'dark', 1.6 * s),
      oval(at(8.6, 1, 15), [2 * s, 2 * s, 1.8 * s], 'dark'),
      ...rod(at(9.6, 1.4, 14.4), at(11.4, 2, 12.6), 1.3 * s, 'dark'),
      ...rod(at(-5, 0, 9), at(-7.4, 0, 4), 1 * s, 'gray'),
      ...rod(at(1, 2.4, 11), at(1.4, 3, 6), 1.3 * s, plate),
      oval(at(0, 0, 13), [3 * s, 3 * s, 3.2 * s], plate, (p, _, tone) => ({
        tone: Math.floor(p[2] / s) % 2 ? tone : 2,
      })),
      ...rod(at(2.4, 1, 14), at(5.4, 1.6, 13), 1.1 * s, plate),
      ball(head, 2.2 * s, 'cream', eyes(head, 1 * s)),
      {
        solid: column([head[0], head[1]], 3.4 * s, 2.4 * s, head[2] + 0.6 * s, head[2] + 1.8 * s),
        material: plate,
      },
      {
        solid: ellipsoid(
          [head[0], head[1], head[2] + 1.8 * s],
          [2.4 * s, 2.4 * s, 2.2 * s],
          head[2] + 1.8 * s,
        ),
        material: 'dark',
      },
      ...[-1, 1].flatMap((side) =>
        rod(at(side * 0.8, 2.4, 20.4), at(side * 3.4, 2.4, 23.4), 0.6 * s, 'yellow'),
      ),
      ...rod(at(-2.4, -1.6, 12), at(-3, -1.6, 32), 0.5 * s, 'wood'),
      block(
        [at(-3, -1.6, 0)[0], at(-3, -1.6, 0)[1] - 0.4, z + 21 * s],
        [at(-3, -1.6, 0)[0] + 5 * s, at(-3, -1.6, 0)[1] + 0.4, z + 32 * s],
        plate,
        (p, _, tone) =>
          Math.hypot(p[0] - at(-3, -1.6, 0)[0] - 2.5 * s, p[2] - z - 28 * s) < 1.7 * s
            ? { color: 'white' }
            : { tone },
      ),
      ...rod(at(5.6, 2, 6.6), at(5.6, 2, 21), 0.5 * s, 'wood'),
    ];
  }),
  /** Macaco de neve de molho até o peito. */
  snow_monkey: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 1, 6.4);
    return [
      oval(at(0, 0, 1.6), [3.2 * s, 3.2 * s, 3.4 * s], 'thatch'),
      ball(head, 3 * s, 'thatch', (p, _, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        if (Math.hypot(x / 1.1, y + 0.4) > 2 || p[0] - head[0] + p[1] - head[1] < 0)
          return { tone };
        if (Math.abs(Math.abs(x) - 0.9) < 0.5 && Math.abs(y - 0.2) < 0.6) return { color: 'ink' };
        return { color: 'redLight' };
      }),
      oval(at(0, 0.6, 9.4), [1.7 * s, 1.7 * s, 0.9 * s], color ?? 'white'),
    ];
  }),
  /** Três macacos sábios lado a lado: um tapa os olhos, outro os ouvidos, outro a boca. */
  wise_monkeys: ground(({ a, b, z, size }) => {
    const s = size;
    const base = facing([a, b, z], s);
    return [
      ...rod(base(-6.4, 0, 1.6), base(6.4, 0, 1.6), 1.9 * s, 'wood'),
      ...[-4.6, 0, 4.6].flatMap((x, i) => {
        const [ca, cb] = base(x, 0, 0);
        const at = facing([ca, cb, z + 3 * s], s);
        const head = at(0, 0.6, 6);
        const hands: readonly (readonly [number, number, number])[] =
          i === 0
            ? [
                [-0.9, 2.7, 6.4],
                [0.9, 2.7, 6.4],
              ]
            : i === 1
              ? [
                  [-2.4, 1, 6],
                  [2.4, 1, 6],
                ]
              : [
                  [-0.6, 2.8, 4.8],
                  [0.6, 2.8, 4.8],
                ];
        return [
          oval(at(0, 0, 2.4), [2 * s, 2 * s, 2.7 * s], 'clay'),
          ball(head, 2.3 * s, 'clay', (p, normal, tone) => {
            const [u, v] = onScreen(p, head).map((n) => n / s) as [number, number];
            if (Math.hypot(u, v + 0.2) > 1.8) return { tone };
            return eyes(head, 0.8 * s, 0.3, () => ({ color: 'cream' }))(p, normal, tone);
          }),
          ...hands.map(([hx, hf, hz]) => ball(at(hx, hf, hz), 0.95 * s, 'wood')),
        ];
      }),
    ];
  }),
  /** Grou de pé, branco, de cauda preta e topete vermelho. */
  crane_bird: ground(({ a, b, z, size }) => craneBird([a, b, z], size)),
  /** Mastro com carpas de pano ao vento. */
  carp_streamers: animated(
    ground(({ a, b, z, size, phase, color }) => {
      const s = size;
      const top = z + 34 * s;
      return [
        stem(a, b, z, top, 0.9 * s, 'wood'),
        { solid: ellipsoid([a, b, top + 1.4 * s], [2 * s, 2 * s, 2 * s]), material: 'yellow' },
        ...carpStreamer([a, b, top - 4 * s], 1.05 * s, 'dark', phase, 0),
        ...carpStreamer([a, b, top - 11 * s], 0.95 * s, color ?? 'red', phase, 1),
        ...carpStreamer([a, b, top - 17.6 * s], 0.8 * s, 'blue', phase, 2),
        ...carpStreamer([a, b, top - 23 * s], 0.65 * s, 'green', phase, 3),
      ];
    }),
  ),
  /** Carpas nadando rente à água. */
  koi_fish: animated(
    ground(({ a, b, z, size, phase }) =>
      Array.from({ length: Math.round(5 * size) }, (_, i) => {
        const count = Math.round(5 * size);
        const angle = (i / count) * 2 * Math.PI + (phase / 4) * ((2 * Math.PI) / count);
        const far = (5 + (i % 2) * 3) * size;
        const point = (offset: number): Vec => [
          a + Math.cos(angle + offset) * far,
          b + Math.sin(angle + offset) * far * 0.7,
          z,
        ];
        const skin: MaterialName = i % 2 === 0 ? 'orange' : 'white';
        return [
          {
            ...oval(point(0), [1.9, 1.6, 0.8], skin, (p, __, tone) =>
              noise(p[0], p[1], i) > 0.7 ? { color: 'red' } : { tone },
            ),
            isGround: true,
          },
          { ...oval(point(-0.32), [1.2, 1.1, 0.6], skin), isGround: true },
        ];
      }).flat(),
    ),
  ),
  /** Dragão comprido e sem asas, que serpenteia no ar. `size` 1 cabe em 3x3. */
  ryu: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const at = facing([a, b, z], s);
      const skin = color ?? 'green';
      const count = 44;
      const wave = (phase * Math.PI) / 2;
      const spine = (t: number): Vec =>
        at(
          Math.sin(t * 7.6 + 0.4) * (15 - t * 4),
          Math.cos(t * 7.6 + 0.4) * 7,
          4 + t * 38 + Math.sin(t * 12 + wave) * 1.3,
        );
      const head = spine(1);
      const face = facing(head, s);
      return [
        ...Array.from({ length: count }, (_, i) => {
          const t = i / (count - 1);
          const radius = (1.2 + Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.62) * 2.5) * s;
          const center = spine(t);
          return [
            ball(center, radius, skin, (p, normal, tone) => {
              if (normal[2] < -0.1) return { color: 'yellowLight' };
              return { tone: i % 3 === 0 && noise(p[0], p[1], p[2]) > 0.4 ? 2 : tone };
            }),
            ...(i % 3 === 0
              ? [ball([center[0], center[1], center[2] + radius], 1.1 * s, 'orange')]
              : []),
          ];
        }).flat(),
        ...[0.32, 0.62].flatMap((t) => {
          const hip = facing(spine(t), s);
          return [-1, 1].flatMap((side) => [
            ...rod(hip(side, 2, 0), hip(side * 3.4, 4, -3.4), 1.1 * s, skin),
            ball(hip(side * 3.6, 4.4, -4), 1.2 * s, 'yellow'),
          ]);
        }),
        oval(face(0, 0.6, 1.4), [4.4 * s, 4.4 * s, 3.6 * s], skin, (p, _, tone) => {
          const [x, y] = onScreen(p, face(0, 0.6, 1.4)).map((n) => n / s) as [number, number];
          const eye = Math.hypot(Math.abs(x) - 2.2, y - 1);
          if (eye < 0.7) return { color: 'ink' };
          return eye < 1.6 ? { color: 'yellowLight' } : { tone };
        }),
        oval(face(0, 3.8, 0), [3 * s, 3 * s, 1.9 * s], skin, (p, _, tone) => {
          const [x, y] = onScreen(p, face(0, 3.8, 0)).map((n) => n / s) as [number, number];
          return Math.abs(y + 0.8) < 0.6 && Math.abs(x) < 3 ? { color: 'white' } : { tone };
        }),
        ...[-1, 1].flatMap((side) => [
          ...rod(face(side * 2, -0.6, 4), face(side * 5, -2, 9.4), 0.9 * s, 'yellow', 0.4 * s),
          ...rod(
            face(side * 3, 4.6, 0),
            face(side * 9, 4, 3 + Math.sin(wave) * 1),
            0.5 * s,
            'yellow',
            0.3 * s,
          ),
          ball(face(side * 4.4, -0.4, 1.6), 1.7 * s, 'orange'),
        ]),
        ball(at(-9, 9, 24 + Math.cos(wave)), 2.6 * s, 'yellow', () => ({
          color: 'yellowLight',
          glow: 'yellowLight',
        })),
      ];
    }),
  ),
  /** Buda sentado, de bronze, em uma flor de lótus. `size` 1 tem 26 de altura. */
  great_buddha: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const material = color ?? 'copper';
    const head = at(0, 0.8, 21);
    return [
      { solid: column([a, b], 10.4 * s, 9 * s, z, z + 3 * s), material: 'gray' },
      ...Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * 2 * Math.PI;
        return oval(
          [a + Math.cos(angle) * 8 * s, b + Math.sin(angle) * 8 * s, z + 4 * s],
          [2.3 * s, 2.3 * s, 2 * s],
          material,
        );
      }),
      oval(at(0, 0.6, 6.4), [7.4 * s, 7.4 * s, 2.8 * s], material),
      oval(at(-6, 2.4, 6), [3.6 * s, 3.6 * s, 2.2 * s], material),
      oval(at(6, 2.4, 6), [3.6 * s, 3.6 * s, 2.2 * s], material),
      {
        solid: column([a, b], 5.6 * s, 4.2 * s, z + 6 * s, z + 16 * s),
        material,
        paint: (p, _, tone) => {
          const [x, y] = onScreen(p, at(0, 0, 13)).map((n) => n / s) as [number, number];
          return Math.abs(x + y * 0.8) < 0.7 && y < 3 ? { tone: 2 } : { tone };
        },
      },
      ...rod(at(-5.6, 0, 14), at(-6, 2.6, 8.6), 2 * s, material, 1.5 * s),
      ...rod(at(5.6, 0, 14), at(6, 2.6, 8.6), 2 * s, material, 1.5 * s),
      oval(at(0, 5.6, 8), [2.4 * s, 2.4 * s, 1.2 * s], material),
      oval(head, [4 * s, 4 * s, 4.6 * s], material, (p, _, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        if (y > 2) return { tone: (Math.floor(x) + Math.floor(y)) % 2 ? 2 : tone };
        if (Math.abs(Math.abs(x) - 1.9) < 1.1 && Math.abs(y - 0.2) < 0.45)
          return { color: 'greenDark' };
        if (Math.abs(x) < 1 && Math.abs(y + 2.2) < 0.5) return { color: 'greenDark' };
        return Math.hypot(x, y - 1.6) < 0.6 ? { color: 'yellow' } : { tone };
      }),
      ball(at(0, 0, 26), 1.9 * s, material),
    ];
  }),
  /** Lutador de sumô agachado. `color` pinta a faixa. */
  sumo_wrestler: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 1, 11.6);
    return [
      ...[-3, 3].flatMap((x) => rod(at(x * 1.2, 1, 1), at(x, 0, 4.4), 1.7 * s, 'cream')),
      oval(at(0, 0, 6.4), [4 * s, 4 * s, 3.6 * s], 'cream'),
      {
        solid: column([a, b], 3.8 * s, 4 * s, z + 3.4 * s, z + 5.2 * s),
        material: color ?? 'indigo',
      },
      ...[-1, 1].flatMap((side) =>
        rod(at(side * 3.8, 0, 8.4), at(side * 5.4, 2.6, 5.4), 1.4 * s, 'cream'),
      ),
      ball(head, 2.5 * s, 'cream', eyes(head, 1.1 * s, -0.9 * s)),
      {
        solid: ellipsoid(
          [head[0], head[1], head[2] + 0.8 * s],
          [2 * s, 2 * s, 1.6 * s],
          head[2] + 1.5 * s,
        ),
        material: 'dark',
      },
      ball([head[0], head[1], head[2] + 2.8 * s], 0.9 * s, 'dark'),
    ];
  }),
  /** Boneco de neve em forma de daruma, com balde. */
  snow_daruma: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 0.4, 11);
    return [
      ball(at(0, 0, 4.6), 5 * s, 'white'),
      ball(head, 3.6 * s, 'white', eyes(head, 1.6 * s, 0.6)),
      ball(at(0, 4, 10.4), 0.8 * s, 'orange'),
      { solid: column([a, b], 3.7 * s, 3.4 * s, z + 7.6 * s, z + 9 * s), material: color ?? 'red' },
      ...rod(at(4, 3, 8), at(4.6, 3.6, 4.4), 1 * s, color ?? 'red'),
      { solid: column([a, b], 2.4 * s, 2.9 * s, z + 13.6 * s, z + 17 * s), material: 'blue' },
      ...[-1, 1].flatMap((side) => rod(at(side * 4.4, 0, 6), at(side * 8, 0, 9), 0.6 * s, 'wood')),
    ];
  }),
  /** Espantalho com chapéu de palha e quimono. */
  rice_scarecrow: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 0, 14.4);
    return [
      stem(a, b, z, z + 12 * s, 0.8 * s, 'wood'),
      ...rod(at(-7, 0, 9.6), at(7, 0, 9.6), 0.7 * s, 'wood'),
      ...rod(at(-5, 0, 9.4), at(5, 0, 9.4), 1.9 * s, color ?? 'indigo'),
      {
        solid: column([a, b], 3.4 * s, 2.4 * s, z + 4 * s, z + 11 * s),
        material: color ?? 'indigo',
        paint: (p, _, tone) => {
          const [x, y] = onScreen(p, at(0, 0, 8));
          return Math.abs(x - y * 0.6) < 0.8 ? { color: 'white' } : { tone };
        },
      },
      ball(head, 3 * s, 'cream', eyes(head, 1.3 * s, -1.6 * s)),
      { solid: column([a, b], 4.4 * s, 0.4, z + 16.6 * s, z + 20 * s), material: 'straw' },
    ];
  }),
  /** Monstro gigante de placas nas costas. `size` 1 tem 44 de altura. */
  kaiju: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const skin = color ?? 'dark';
    const head = at(3, 3, 37);
    const scaly: Painter = (p, _, tone) => ({
      tone: noise(p[0] * 0.7, p[1] * 0.7, p[2] * 0.7) > 0.78 ? 0 : tone,
    });
    return [
      ...Array.from({ length: 12 }, (_, i) => {
        const t = i / 11;
        return ball(at(-4 - t * 15, -2 - t * 1.5, 7 - t * 4.6), (5 - t * 4) * s, skin, scaly);
      }),
      ...[-4.4, 4.4].flatMap((x) => [
        ...rod(at(x, 1, 2), at(x * 0.9, 0, 11), 3.6 * s, skin, 4.2 * s),
        oval(at(x, 4, 1.6), [3.4 * s, 3.4 * s, 1.9 * s], skin),
      ]),
      ...[0, 1, 2, 3, 4, 5].map((i) =>
        oval(
          at(i * 0.4, i * 0.3, 13 + i * 3.6),
          [(7.4 - i * 0.8) * s, (7.4 - i * 0.8) * s, 5 * s],
          skin,
          (p, normal, tone) => {
            const [x] = onScreen(p, at(i * 0.4, i * 0.3, 13 + i * 3.6));
            const isBelly =
              Math.abs(x) < (4 - i * 0.4) * s && normal[0] + normal[1] > 0.3 && normal[2] < 0.6;
            return isBelly
              ? { material: 'cream', tone: Math.floor(p[2]) % 3 === 0 ? 2 : 1 }
              : scaly(p, normal, tone);
          },
        ),
      ),
      ...[-1, 1].flatMap((side) => [
        ...rod(at(side * 5.4, 2, 27), at(side * 7.4, 7, 22), 1.8 * s, skin, 1.4 * s),
        ball(at(side * 7.4, 8, 21.4), 1.6 * s, 'cream'),
      ]),
      oval(head, [5 * s, 5 * s, 4.2 * s], skin, (p, _, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        const eye = Math.hypot(Math.abs(x) - 2.4, y - 1.4);
        return eye < 1.2 ? { color: 'yellow', glow: 'orange' } : { tone };
      }),
      oval(at(4, 8, 35), [3.6 * s, 3.6 * s, 2.2 * s], skin, (p, _, tone) => {
        const [x, y] = onScreen(p, at(4, 8, 35)).map((n) => n / s) as [number, number];
        if (Math.abs(y + 0.4) < 0.9 && Math.abs(x) < 3.4)
          return { color: Math.floor(x + 20) % 2 ? 'white' : 'redDark' };
        return { tone };
      }),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({
        solid: ellipsoid(at(-8.6 + i * 1.5, -2 + i * 0.2, 13 + i * 4.6), [
          1.4 * s,
          1.4 * s,
          (2.4 + Math.sin(i / 2) * 1.8) * s,
        ]),
        material: 'orange' as const,
        paint: ((_p, __, tone) => ({ tone, glow: 'yellowLight' })) satisfies Painter,
      })),
    ];
  }),
  /** Ogro vermelho de chifres, com um porrete. */
  oni: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const skin = color ?? 'red';
    const head = at(0, 1, 15.4);
    return [
      ...[-2, 2].flatMap((x) => rod(at(x, 0, 1), at(x, 0, 5), 1.7 * s, skin)),
      oval(at(0, 0, 9), [4 * s, 4 * s, 4 * s], skin),
      {
        solid: column([a, b], 3.8 * s, 4 * s, z + 4.4 * s, z + 7.4 * s),
        material: 'yellow',
        paint: (p, _, tone) =>
          Math.floor(p[0] - p[1] + p[2] + 90) % 5 < 2 ? { color: 'ink' } : { tone },
      },
      ...rod(at(-4, 0, 11), at(-6.6, 2, 7), 1.5 * s, skin),
      ...rod(at(4, 0, 11), at(6.6, 2, 9), 1.5 * s, skin),
      ...rod(at(7, 2.6, 7), at(9, 2.6, 18), 1.2 * s, 'dark', 1.9 * s),
      ball(head, 3.6 * s, skin, (p, normal, tone) => {
        const [x, y] = onScreen(p, head).map((n) => n / s) as [number, number];
        if (Math.abs(y + 1.6) < 0.7 && Math.abs(x) < 1.8)
          return { color: Math.abs(x) > 1 ? 'white' : 'redDark' };
        return eyes(head, 1.6 * s, 0.6)(p, normal, tone);
      }),
      {
        solid: ellipsoid(
          [head[0], head[1], head[2] + 1.4 * s],
          [3.7 * s, 3.7 * s, 2.6 * s],
          head[2] + 1.6 * s,
        ),
        material: 'dark',
      },
      ...[-2, 2].map((x) => ({
        solid: column([at(x, 1, 0)[0], at(x, 1, 0)[1]], 0.9 * s, 0.1, z + 18 * s, z + 21.6 * s),
        material: 'yellow' as const,
      })),
    ];
  }),
  /** Fantasminha de lanterna: um papel rasgado com um olho e a língua de fora. */
  lantern_ghost: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const at = facing([a, b, z + ([0, 1, 2, 1][phase] ?? 0)], s);
      const center = at(0, 0, 9);
      return [
        {
          solid: ellipsoid(center, [3.8 * s, 3.8 * s, 5.4 * s]),
          material: color ?? 'orange',
          paint: (p, _, tone) => {
            const [x, y] = onScreen(p, center).map((n) => n / s) as [number, number];
            const eye = Math.hypot(x, y - 2);
            if (eye < 0.9) return { color: 'ink' };
            if (eye < 2) return { color: 'white' };
            if (Math.abs(y + 1.4) < 0.9 && Math.abs(x) < 2.8) return { color: 'ink' };
            return { tone: Math.floor(p[2]) % 2 ? tone : 1, glow: 'yellowLight' };
          },
        },
        ...rod(at(0, 3.4, 6.6), at(0.6, 4.4, 2.6), 1.1 * s, 'pink'),
        {
          solid: column([a, b], 2.4 * s, 2.4 * s, center[2] + 4.6 * s, center[2] + 6 * s),
          material: 'dark',
        },
      ];
    }),
  ),
  /** Um par de grous. */
  crane_pair: ground(({ a, b, z, size }) => [
    ...craneBird([a - 4 * size, b + 3 * size, z], size),
    ...craneBird([a + 4 * size, b - 4 * size, z], size * 0.85),
  ]),
} satisfies Record<string, DetailType>;
