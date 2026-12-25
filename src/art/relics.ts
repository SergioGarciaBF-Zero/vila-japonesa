import {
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
import { column, disc, ellipsoid, heightfield, type Vec } from './solids';

/** Riscos de corda apertada no barro, a marca da cerâmica Jōmon. */
const corded: Painter = (p, _, tone) => ({
  tone: Math.floor(p[2] * 1.2 + Math.sin(p[0] + p[1]) * 1.2 + 40) % 3 === 0 ? 2 : tone,
});

/** Objetos das épocas mais antigas, de Jōmon a Kofun. Servem no chão e no telhado. */
export const RELICS = {
  /** Vaso de barro com a boca em labaredas. */
  flame_pot: roof(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'clay';
    return [
      { solid: column([a, b], 2.4 * s, 4.4 * s, z, z + 8 * s), material, paint: corded },
      { solid: column([a, b], 4.4 * s, 5.2 * s, z + 8 * s, z + 10.6 * s), material, paint: corded },
      ...Array.from({ length: 6 }, (_, i) => {
        const angle = (i * Math.PI) / 3 + 0.3;
        const [ca, cb] = [a + Math.cos(angle) * 4.6 * s, b + Math.sin(angle) * 4.6 * s];
        return [
          ...rod([ca, cb, z + 10 * s], [ca, cb, z + 14 * s], 1.3 * s, material, 0.6 * s),
          ball([ca + Math.sin(angle) * s, cb - Math.cos(angle) * s, z + 14 * s], 0.9 * s, material),
        ];
      }).flat(),
    ];
  }),
  /** Potes de barro de vários tamanhos no chão. */
  clay_pots: ground(({ a, b, z, size, color }) =>
    (
      [
        [-3, 2, 2.6, 5],
        [3, 3, 2, 4],
        [2, -3, 3, 6],
      ] as const
    ).flatMap(([da, db, radius, up]) => {
      const center: [number, number] = [a + da * size, b + db * size];
      return [
        {
          solid: ellipsoid(
            [center[0], center[1], z + up * 0.45 * size],
            [radius * size, radius * size, up * 0.55 * size],
            z,
          ),
          material: color ?? ('clay' as const),
          paint: corded,
        },
        {
          solid: column(
            center,
            radius * 0.6 * size,
            radius * 0.8 * size,
            z + up * 0.9 * size,
            z + (up + 1) * size,
          ),
          material: color ?? ('clay' as const),
        },
      ];
    }),
  ),
  /** Boneco de barro de olhos enormes, dos rituais antigos. */
  dogu: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const material = color ?? 'clay';
    const head = at(0, 0.4, 14);
    return [
      ...[-2.4, 2.4].flatMap((x) => [
        ...rod(at(x, 0, 1.6), at(x * 0.9, 0, 5.6), 1.8 * s, material),
      ]),
      oval(at(0, 0, 8), [3.4 * s, 3.4 * s, 3.6 * s], material, corded),
      ...rod(at(-3.6, 0, 10), at(-6.4, 0, 7.4), 1.7 * s, material, 1.2 * s),
      ...rod(at(3.6, 0, 10), at(6.4, 0, 7.4), 1.7 * s, material, 1.2 * s),
      oval(head, [4 * s, 4 * s, 3.4 * s], material, (p, _, tone) => {
        const [x, y] = onScreen(p, head);
        const eye = Math.hypot((Math.abs(x) / s - 2.4) / 1.9, (y / s + 0.1) / 1.5);
        if (eye < 1) return { color: Math.abs(y / s + 0.1) < 0.45 ? 'woodDark' : 'creamLight' };
        return { tone };
      }),
      oval(at(0, 0, 17.6), [2.2 * s, 2.2 * s, 1.4 * s], material, corded),
    ];
  }),
  /** Guerreiro oco de barro, guardião dos túmulos. */
  haniwa: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const material = color ?? 'clay';
    const head = at(0, 0, 13.4);
    return [
      { solid: column([a, b], 2.8 * s, 2.4 * s, z, z + 7 * s), material, paint: corded },
      { solid: column([a, b], 3.8 * s, 2.4 * s, z + 5 * s, z + 10 * s), material },
      ...rod(at(-3, 0, 9), at(-5.4, 1, 12.4), 1.1 * s, material),
      ...rod(at(3, 0, 9), at(5, 1, 6.4), 1.1 * s, material),
      {
        solid: ellipsoid(head, [2.8 * s, 2.8 * s, 3.4 * s]),
        material,
        paint: (p, _, tone) => {
          const [x, y] = onScreen(p, head);
          const isEye =
            Math.abs(Math.abs(x) - 1.6 * s) < 0.9 * s && Math.abs(y + 0.3 * s) < 0.8 * s;
          const isMouth = Math.abs(x) < 0.9 * s && Math.abs(y + 2.3 * s) < 0.7 * s;
          return isEye || isMouth ? { color: 'woodDark' } : { tone };
        },
      },
      { solid: column([a, b], 2.2 * s, 1.2 * s, z + 16.4 * s, z + 18.6 * s), material },
    ];
  }),
  /** Sino de bronze Yayoi, com aletas e faixas gravadas. */
  bronze_bell: roof(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'copper';
    return [
      {
        solid: column([a, b], 5 * s, 3.4 * s, z, z + 13 * s),
        material,
        paint: (p, _, tone) => {
          const v = Math.floor((p[2] - z) / s);
          const u = Math.floor((p[0] - p[1]) / s + 40);
          return { tone: v % 4 === 0 || (v % 8 < 4 && u % 4 === 0) ? 2 : tone };
        },
      },
      { solid: column([a, b], 3.4 * s, 2.6 * s, z + 13 * s, z + 14 * s), material },
      {
        solid: disc([a, b, z + 13 * s], 5.4 * s, 1.4 * s, 'b'),
        material,
        paint: (p, _, tone) => {
          const far = Math.hypot(p[0] - a, p[2] - z - 13 * s) / s;
          return p[2] < z + 13 * s || far < 2.6 ? null : { tone: far > 4 && far < 4.6 ? 2 : tone };
        },
      },
    ];
  }),
  /** Conta em forma de vírgula, de jade. Em pé, virada para quem olha. */
  magatama: roof(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const material = color ?? 'teal';
    const head = at(-1.6, 0, 12);
    return [
      // Cauda que sai da cabeça, faz a barriga para a direita e termina em ponta embaixo.
      ...Array.from({ length: 12 }, (_, i) => {
        const t = i / 11;
        const angle = 1.3 - t * 2.7;
        return ball(
          at(-3 + Math.cos(angle) * 6.4, 0, 8.4 + Math.sin(angle) * 6.6),
          (4 - t * 2.9) * s,
          material,
        );
      }),
      ball(head, 4.6 * s, material, (p, _, tone) => {
        const [x, y] = onScreen(p, head);
        return Math.hypot(x, y) < 1.5 * s ? { color: 'blueDark' } : { tone };
      }),
    ];
  }),
  /** Espelho redondo de bronze em um suporte. */
  bronze_mirror: ground(({ a, b, z, size, color }) => {
    const s = size;
    const center: Vec = [a, b, z + 9 * s];
    return [
      block([a - 5 * s, b - 1.6 * s, z], [a + 5 * s, b + 1.6 * s, z + 2 * s], 'wood'),
      stem(a - 3.4 * s, b, z, z + 5 * s, 0.8 * s, 'wood'),
      stem(a + 3.4 * s, b, z, z + 5 * s, 0.8 * s, 'wood'),
      {
        solid: disc(center, 6 * s, 1.4 * s, 'b'),
        material: color ?? 'copper',
        paint: (p, normal, tone) => {
          if (normal[1] < 0.5) return { tone };
          const far = Math.hypot(p[0] - a, p[2] - center[2]) / s;
          return far > 4.8
            ? { color: 'yellow' }
            : (p[0] - p[2] + 90) % 7 < 2
              ? { color: 'white' }
              : { color: 'skyLight' };
        },
      },
    ];
  }),
  /** Túmulo antigo em forma de fechadura: um morro redondo e outro alongado, com fosso. */
  keyhole_mound: ground(({ a, b, z, size }) => {
    const s = size;
    const height = (pa: number, pb: number): number => {
      const [x, y] = [(pa - a) / s, (pb - b) / s];
      const terrace = (up: number): number =>
        Math.floor(up / 4.4) * 4.4 + Math.min(4.4, (up % 4.4) * 2.2);
      const round = 17 - Math.max(0, Math.hypot(x + 7, y) - 5) * 1.25;
      const width = 7 + Math.max(0, x) * 0.42;
      const tail =
        x > -7 && x < 21
          ? 11.5 - Math.max(0, Math.abs(y) - width + 4) * 1.25 - Math.max(0, x - 16) * 2
          : 0;
      return z + terrace(Math.max(0, round, tail)) * s;
    };
    return [
      {
        solid: heightfield(
          [a - 26 * s, b - 20 * s, z],
          [a + 22 * s, b + 20 * s, z + 18 * s],
          (pa, pb) => height(pa, pb) - 0.6,
        ),
        material: 'green',
        paint: (p, normal, tone) => {
          if (p[2] < z + 0.4) return null;
          if (Math.abs(normal[2]) < Math.hypot(...normal) * 0.55)
            return { material: 'thatch', tone };
          return { tone: noise(p[0] / 1.5, p[1] / 1.5, 4) > 0.82 ? 2 : tone === 0 ? 1 : tone };
        },
      },
    ];
  }),
  /** Monte de conchas ao lado das casas da beira do mar. */
  shell_heap: ground(({ a, b, z, size }) => [
    {
      solid: ellipsoid([a, b, z], [5 * size, 5 * size, 4 * size], z),
      material: 'cream',
      paint: (p, _, tone) => {
        const speck = noise(p[0] * 0.8, p[1] * 0.8, p[2]);
        return speck > 0.75 ? { color: 'white' } : speck < 0.18 ? { color: 'pinkLight' } : { tone };
      },
    },
  ]),
  /** Peixes abertos secando em um varal. */
  drying_fish: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      stem(a - 7 * s, b, z, z + 11 * s, 0.8, 'wood'),
      stem(a + 7 * s, b, z, z + 11 * s, 0.8, 'wood'),
      block([a - 7 * s, b - 0.4, z + 10 * s], [a + 7 * s, b + 0.4, z + 11 * s], 'wood'),
      ...[-4.6, -1.6, 1.6, 4.6].flatMap((da, i) => [
        oval(
          [a + da * s, b, z + 6.4 * s],
          [1.3 * s, 0.7, 2.8 * s],
          i % 2 ? 'gray' : (color ?? 'orange'),
        ),
        oval(
          [a + da * s, b, z + 3.2 * s],
          [1.3 * s, 0.5, 0.8 * s],
          i % 2 ? 'gray' : (color ?? 'orange'),
        ),
      ]),
    ];
  }),
  /** Forno de barro, de onde sai fumaça. */
  kiln: {
    ...ground(({ a, b, z, size, color }) => [
      {
        solid: ellipsoid([a, b, z], [6 * size, 6 * size, 8 * size], z),
        material: color ?? 'clay',
        paint: (p, normal, tone) => {
          const u = (p[0] - a) / size;
          const v = (p[2] - z) / size;
          const mouth = normal[1] > normal[0] && Math.hypot(u, v < 2.4 ? 0 : v - 2.4) < 2.2;
          return mouth ? { color: v < 2 ? 'yellow' : 'orange', glow: 'yellowLight' } : { tone };
        },
      },
      {
        solid: column([a, b], 2 * size, 1.6 * size, z + 7 * size, z + 11 * size),
        material: color ?? 'clay',
      },
    ]),
    vent: ({ a, b, z, size }) => [a, b, z + 12 * size],
  },
  /** Esfera armilar: anéis de bronze em volta de um globo, para estudar o céu. */
  armillary: roof(({ a, b, z, size, color }) => {
    const s = size;
    const center: Vec = [a, b, z + 9 * s];
    const ring = (facingAxis: 'a' | 'b', radius: number): Part => ({
      solid: disc(center, radius * s, 1.2 * s, facingAxis),
      material: color ?? 'yellow',
      paint: (p, _, tone) => {
        const u = facingAxis === 'a' ? p[1] - b : p[0] - a;
        return Math.hypot(u, p[2] - center[2]) < (radius - 1.3) * s ? null : { tone };
      },
    });
    return [
      stem(a, b, z, z + 3 * s, 1.4 * s, 'dark'),
      ring('a', 7),
      ring('b', 7),
      {
        solid: column([a, b], 7 * s, 7 * s, center[2] - 0.6 * s, center[2] + 0.6 * s),
        material: color ?? 'yellow',
        paint: (p, _, tone) => (Math.hypot(p[0] - a, p[1] - b) < 5.8 * s ? null : { tone }),
      },
      ball(center, 2.6 * s, 'blue'),
    ];
  }),
  /** Morador antigo de pedra, simples e risonho: serve de estátua de estrada. */
  jizo: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    const head = at(0, 0.6, 9.6);
    const material: MaterialName = 'gray';
    return [
      { solid: column([a, b], 4 * s, 3.6 * s, z, z + 1.8 * s), material },
      { solid: column([a, b], 3.2 * s, 2 * s, z + 1.8 * s, z + 8 * s), material },
      { solid: column([a, b], 3.1 * s, 2.2 * s, z + 5 * s, z + 7.8 * s), material: color ?? 'red' },
      ball(head, 3 * s, material, (p, normal, tone) => {
        const [x, y] = onScreen(p, head);
        if (Math.abs(Math.abs(x) - 1.4 * s) < 0.9 * s && Math.abs(y + 1.2 * s) < 0.5)
          return { color: 'ink' };
        return eyes(head, 99)(p, normal, tone);
      }),
      {
        solid: ellipsoid(
          [head[0], head[1], head[2] + 0.8 * s],
          [2.6 * s, 2.6 * s, 2.6 * s],
          head[2] + 1.7 * s,
        ),
        material: color ?? 'red',
      },
    ];
  }),
} satisfies Record<string, DetailType>;
