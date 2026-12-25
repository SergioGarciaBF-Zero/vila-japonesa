import { ball, block, ground, oval, rod, stem, type DetailType } from './detail-kit';
import type { MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import { column, ellipsoid, type Vec } from './solids';

/** Neve pousada: cobre o que está virado para cima e escorre um pouco pelas beiradas. */
const snowy =
  (from: number): Painter =>
  (p, normal, tone) =>
    normal[2] > 0.35 && p[2] > from + Math.sin(p[0] * 1.7 + p[1] * 2.3)
      ? { material: 'white', tone: tone === 0 ? 0 : 1 }
      : { tone };

/** Plantas miúdas, em que o contorno escuro seria maior que o desenho. */
const soft = (type: DetailType): DetailType => ({
  ...type,
  create: (context) => type.create(context).map((part) => ({ ...part, isGround: true })),
});

const dome = (center: Vec, radii: Vec, material: MaterialName, paint?: Painter): Part => ({
  solid: ellipsoid(center, radii, center[2]),
  material,
  ...(paint && { paint }),
});

/** Plantas, pedras e outras coisas que nascem sozinhas nos terrenos. */
export const FLORA = {
  /** Árvore de copa cheia, em gomos. */
  oak: ground(({ a, b, z, size, color }) => {
    const leaf = color ?? 'leaf';
    return [
      stem(a, b, z, z + 8 * size, 1.7 * size, 'wood'),
      ...rod([a, b, z + 5 * size], [a + 3 * size, b - 3 * size, z + 9 * size], 0.9, 'wood'),
      ball([a - 2.6 * size, b + 2 * size, z + 11 * size], 4.2 * size, leaf),
      ball([a + 2.8 * size, b - 2 * size, z + 11.5 * size], 4 * size, leaf),
      ball([a + 1.5 * size, b + 1.5 * size, z + 13 * size], 4 * size, leaf),
      ball([a - 0.5 * size, b - 0.5 * size, z + 16 * size], 4.4 * size, leaf),
    ];
  }),
  /** Tronco branco com manchas e copa alta. */
  birch: ground(({ a, b, z, size, color }) => [
    {
      solid: column([a, b], 1.4 * size, 1.1 * size, z, z + 15 * size),
      material: 'white',
      paint: (p, _, tone) =>
        (p[2] * 1.3 + p[0]) % 4.4 < 1 ? { color: 'slate' } : { tone: tone === 0 ? 0 : 1 },
    },
    oval([a, b, z + 15 * size], [4.2 * size, 4.2 * size, 6 * size], color ?? 'yellow'),
    ball([a + 2.6 * size, b + 1, z + 11 * size], 2.4 * size, color ?? 'yellow'),
  ]),
  stump: ground(({ a, b, z, size }) => [
    {
      solid: column([a, b], 3.6 * size, 3 * size, z, z + 4 * size),
      material: 'wood',
      paint: (p, normal, tone) => {
        if (normal[2] < 0.5) return { tone: Math.floor(p[0] - p[1]) % 3 === 0 ? 2 : tone };
        const ring = Math.hypot(p[0] - a, p[1] - b) / size;
        return { color: ring > 2.4 ? 'wood' : ring > 1.3 && ring < 1.9 ? 'tan' : 'cream' };
      },
    },
    ...rod([a + 2.4 * size, b, z + 0.6], [a + 5.4 * size, b + 1, z], 1.1 * size, 'wood', 0.5),
    ...rod([a, b + 2.4 * size, z + 0.6], [a - 1, b + 5.2 * size, z], 1.1 * size, 'wood', 0.5),
    dome([a - 3 * size, b + 3 * size, z], [1.6, 1.6, 2], 'leaf'),
  ]),
  /** Moita com frutinhas. */
  berry_bush: ground(({ a, b, z, size, color }) => [
    dome([a - 1, b, z], [5 * size, 5 * size, 7 * size], 'leaf'),
    dome([a + 4 * size, b - 1, z], [3.6 * size, 3.6 * size, 5 * size], 'leaf'),
    ...[
      [-2, 5, 2.4],
      [1.6, 4, 4.4],
      [5, 3, 2.4],
      [-3, 2, 6],
      [5.6, 0, 5],
    ].map(([da = 0, db = 0, dz = 0]) => ({
      ...ball([a + da * size, b + db * size, z + dz * size], 1, color ?? 'red'),
      isGround: true,
    })),
  ]),
  /** Flores do campo, de alturas diferentes. */
  wildflowers: soft(
    ground(({ a, b, z, size, color }) =>
      [
        [-3, 1, 5, 0],
        [0, -2, 7, 1],
        [2.5, 2.5, 4.5, 2],
        [3.5, -2, 6, 0],
        [-1, 4, 4, 1],
      ].flatMap(([da = 0, db = 0, tall = 0, hue = 0]): Part[] => {
        const [pa, pb, top] = [a + da * size, b + db * size, z + tall * size];
        const petals = [color ?? 'pink', 'white', 'yellow'][hue] as MaterialName;
        return [
          stem(pa, pb, z, top, 0.5, 'leaf'),
          dome([pa, pb, z], [1.6, 1.6, 1.8], 'leaf'),
          ball([pa, pb, top], 1.5, petals, (p, _, tone) =>
            Math.hypot(p[0] - pa - 1, p[1] - pb - 1) < 0.8 ? { color: 'yellow' } : { tone },
          ),
        ];
      }),
    ),
  ),
  /** Pinheiro com neve nos galhos. */
  snow_pine: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 4 * size, 1.3, 'wood'),
    ...[0, 1, 2].map((i): Part => ({
      solid: column(
        [a, b],
        (6 - i * 1.3) * size,
        (1.6 - i * 0.7) * size,
        z + (3 + i * 5) * size,
        z + (10 + i * 5) * size,
      ),
      material: color ?? 'leaf',
      paint: (p, _, tone) => {
        const rise = (p[2] - z) / size - 3 - i * 5;
        const line = 2.6 + Math.sin((p[0] - p[1]) * 1.1) * 1.1;
        return rise > line ? { material: 'white', tone: tone === 0 ? 0 : 1 } : { tone };
      },
    })),
    dome([a, b, z], [4 * size, 4 * size, 1.4], 'white'),
  ]),
  /** Boneco de neve com cachecol, cenoura e chapéu. */
  snowman: ground(({ a, b, z, size, color }) => {
    const head: Vec = [a, b, z + 9.6 * size];
    return [
      ball([a, b, z + 3 * size], 4 * size, 'white'),
      ball(head, 2.9 * size, 'white', (p, normal, tone) => {
        const across = p[0] - p[1] - (a - b);
        if (normal[2] > 0.2 && Math.abs(Math.abs(across) - 2) < 0.7 && normal[2] < 0.75) {
          return { color: 'ink' };
        }
        return { tone };
      }),
      {
        solid: column([a, b], 3 * size, 3 * size, z + 6.4 * size, z + 7.8 * size),
        material: 'red',
      },
      ...rod([a + 2, b + 2, head[2]], [a + 4, b + 4, head[2] - 0.6], 0.8, 'orange', 0.4),
      ...rod([a + 3 * size, b - 2, z + 5 * size], [a + 7 * size, b - 4, z + 8 * size], 0.5, 'wood'),
      ...rod([a - 2, b + 3 * size, z + 5 * size], [a - 4, b + 7 * size, z + 8 * size], 0.5, 'wood'),
      {
        solid: column([a, b], 3.2 * size, 3.2 * size, z + 11.6 * size, z + 12.4 * size),
        material: color ?? 'dark',
      },
      {
        solid: column([a, b], 2 * size, 2 * size, z + 12.4 * size, z + 15.4 * size),
        material: color ?? 'dark',
      },
    ];
  }),
  /** Pontas de gelo saindo do chão. */
  ice_spikes: ground(({ a, b, z, size, color }) => [
    dome([a, b, z], [6 * size, 6 * size, 1.6], 'white'),
    ...[
      [0, 0, 13, 2.6],
      [3.6, -0.6, 8, 2],
      [-1.4, 3.6, 9, 2.1],
      [2.4, 3.2, 5, 1.6],
    ].map(([da = 0, db = 0, tall = 0, wide = 0]): Part => ({
      solid: column([a + da * size, b + db * size], wide * size, 0.2, z, z + tall * size),
      material: color ?? 'blue',
      paint: (p, normal, tone) =>
        normal[1] > normal[0] + 0.3 && p[2] % 5 < 3.6 ? { color: 'white' } : { tone },
    })),
  ]),
  /** Pedra grande coberta de neve. */
  snow_rock: ground(({ a, b, z, size, color }) => [
    dome([a, b, z], [5 * size, 4.6 * size, 6 * size], color ?? 'gray', snowy(z + 3.4 * size)),
    dome([a + 4.6 * size, b + 1, z], [3 * size, 3 * size, 3 * size], color ?? 'gray', snowy(z + 2)),
  ]),
  /** Árvore seca, só com galhos. */
  dead_tree: ground(({ a, b, z, size, color }) => {
    const bark = color ?? 'wood';
    const fork: Vec = [a, b, z + 9 * size];
    const tip = (da: number, db: number, dz: number): Vec => [
      a + da * size,
      b + db * size,
      z + dz * size,
    ];
    return [
      ...rod([a, b, z], fork, 1.9 * size, bark, 1.3 * size),
      ...rod(fork, tip(-3, 3, 15), 1.2 * size, bark, 0.5),
      ...rod(fork, tip(4, -3, 16), 1.2 * size, bark, 0.5),
      ...rod(tip(-1.6, 1.6, 12), tip(-1, 1, 18), 0.8, bark, 0.4),
      ...rod(tip(2.4, -1.8, 13), tip(6, -2, 13), 0.7, bark, 0.4),
      ...rod([a, b, z + 5 * size], tip(4, 3, 9), 0.9, bark, 0.4),
      ...rod([a, b, z + 1], tip(3, 2, 0), 1.2, bark, 0.5),
      ...rod([a, b, z + 1], tip(-2, 3, 0), 1.2, bark, 0.5),
    ];
  }),
  /** Árvore de raízes altas, com barba de musgo. */
  mangrove: ground(({ a, b, z, size, color }) => {
    const leaf = color ?? 'leaf';
    const crown = z + 13 * size;
    return [
      ...[
        [4, 0],
        [0, 4],
        [-3, -3],
        [3, 3],
      ].flatMap(([da = 0, db = 0]) =>
        rod([a, b, z + 5 * size], [a + da * size, b + db * size, z], 1 * size, 'wood', 0.6),
      ),
      stem(a, b, z + 4 * size, crown, 1.4 * size, 'wood'),
      oval([a - 2 * size, b + 2 * size, crown], [5 * size, 5 * size, 3.4 * size], leaf),
      oval([a + 2.4 * size, b - 2 * size, crown + 1.5], [4.6 * size, 4.6 * size, 3.4 * size], leaf),
      oval([a, b, crown + 3 * size], [4 * size, 4 * size, 2.8 * size], leaf),
      ...[
        [-4, 5, 5],
        [1, 5, 4],
        [5, 1, 5],
      ].map(([da = 0, db = 0, drop = 0]) =>
        stem(a + da * size, b + db * size, crown - drop * size, crown, 0.7, leaf),
      ),
    ];
  }),
  /** Taboas: hastes com a espiga marrom na ponta. */
  cattails: soft(
    ground(({ a, b, z, size, color }) =>
      [
        [-3, 1, 11],
        [0, 0, 14],
        [2.6, 2.6, 10],
        [3, -2, 12],
        [-1, 4, 8],
      ].flatMap(([da = 0, db = 0, tall = 0], i): Part[] => {
        const [pa, pb, top] = [a + da * size, b + db * size, z + tall * size];
        return [
          stem(pa, pb, z, top, 0.5, 'leaf'),
          ...rod(
            [pa, pb, z],
            [pa + (i % 2 ? 2.4 : -1.4), pb + 1, z + tall * 0.6],
            0.6,
            'leaf',
            0.3,
          ),
          {
            solid: column([pa, pb], 1.1, 1.1, top - 4 * size, top - 0.5),
            material: color ?? 'wood',
          },
        ];
      }),
    ),
  ),
  /** Vitórias-régias, uma delas em flor. */
  lily_pads: soft(
    ground(({ a, b, z, size, color }) => {
      const pad = (da: number, db: number, radius: number, turn: number): Part => {
        const [pa, pb] = [a + da * size, b + db * size];
        return {
          solid: column([pa, pb], radius * size, radius * size, z, z + 0.9),
          material: 'leaf',
          paint: (p, normal) => {
            if (normal[2] < 0.5) return { tone: 2 };
            const reach = Math.hypot(p[0] - pa, p[1] - pb) / (radius * size);
            const angle = mod2(Math.atan2(p[1] - pb, p[0] - pa) - turn);
            if (angle < 0.5 && reach > 0.15) return null;
            return reach > 0.78 ? { tone: 0 } : { tone: Math.floor(angle * 2) % 3 === 0 ? 0 : 1 };
          },
        };
      };
      const flower: Vec = [a - 3 * size, b + 1 * size, z + 2.2 * size];
      return [
        pad(-3, 1, 4.4, 0.4),
        pad(4, -2.6, 3.2, 2),
        pad(3.2, 4.4, 2.6, 4),
        ...[0, 1, 2, 3, 4].map((i) => {
          const angle = (i * 2 * Math.PI) / 5;
          return oval(
            [flower[0] + Math.cos(angle) * 1.5, flower[1] + Math.sin(angle) * 1.5, flower[2]],
            [1.1, 1.1, 1.7],
            color ?? 'pink',
          );
        }),
        ball([flower[0], flower[1], flower[2] + 1.2], 1, 'yellow'),
      ];
    }),
  ),
  /** Barquinho a remo parado na água. */
  rowboat: ground(({ a, b, z, size, color }) => {
    const [low, high] = [z + 0.5, z + 4 * size];
    return [
      // Casco: uma caixa que afina na proa e na popa, com a borda branca e o fundo de tábuas.
      ...[-3, -2, -1, 0, 1, 2, 3].map((step): Part => {
        const half = (3.7 - Math.abs(step) ** 1.6 * 0.42) * size;
        const from = a + (step - 0.5) * 2.1 * size;
        return block(
          [from, b - half, low],
          [from + 2.1 * size, b + half, high],
          color ?? 'red',
          (p, normal, tone) => {
            if (normal[2] < 0.5) return p[2] > high - 1.2 ? { material: 'white', tone } : { tone };
            const isRim = Math.abs(p[1] - b) > half - 1 || Math.abs(step) === 3;
            if (isRim) return { color: 'white' };
            // Banco no meio; no resto, o fundo escuro do barco.
            return { color: Math.abs(p[0] - a) < 1.4 * size ? 'cream' : 'wood' };
          },
        );
      }),
    ];
  }),
  /** Pedra lisa fora da água, com limo na linha d'água. */
  water_rock: ground(({ a, b, z, size, color }) => {
    const wet: Painter = (p, _, tone) =>
      p[2] < z + 1.2 ? { color: 'white' } : p[2] < z + 2.6 ? { material: 'leaf', tone } : { tone };
    return [
      dome([a, b, z], [4.6 * size, 4 * size, 5 * size], color ?? 'gray', wet),
      dome([a + 5 * size, b + 1.4, z], [2.6 * size, 2.6 * size, 2.8 * size], color ?? 'gray', wet),
    ];
  }),
  /** Cacto de palmas achatadas, com frutos. */
  prickly_pear: ground(({ a, b, z, size, color }) => {
    const pad = (da: number, db: number, dz: number, r: number): Part =>
      oval(
        [a + da * size, b + db * size, z + dz * size],
        [r * size, r * 0.75 * size, r * 1.25 * size],
        color ?? 'leaf',
        (p, _, tone) =>
          (Math.floor(p[0] - p[1]) + Math.floor(p[2])) % 4 === 0 && Math.floor(p[2]) % 2 === 0
            ? { color: 'creamLight' }
            : { tone },
      );
    return [
      pad(0, 0, 3.4, 3),
      pad(-2.4, 1.6, 8, 2.3),
      pad(2.8, -1.8, 7.4, 2.2),
      pad(3, 1.6, 4, 1.9),
      ball([a - 2.8 * size, b + 1.6 * size, z + 11.4 * size], 1.1, 'red'),
      ball([a + 3 * size, b - 1.8 * size, z + 10.6 * size], 1.1, 'pink'),
      ball([a + 4 * size, b + 2 * size, z + 6.4 * size], 1, 'red'),
    ];
  }),
  /** Rocha do deserto em camadas, mais larga em cima. */
  mesa: ground(({ a, b, z, size, color }) => {
    const layers: Painter = (p, _, tone) => {
      const band = Math.floor((p[2] - z) / (1.7 * size) + Math.sin(p[0] * 0.7) * 0.3) % 3;
      return band === 0
        ? { tone: darker(tone) }
        : band === 1
          ? { material: 'sand', tone }
          : { tone };
    };
    const rock = color ?? 'orange';
    return [
      {
        solid: column([a, b], 5.4 * size, 3.4 * size, z, z + 7 * size),
        material: rock,
        paint: layers,
      },
      {
        solid: column([a, b], 3.4 * size, 4.4 * size, z + 7 * size, z + 13 * size),
        material: rock,
        paint: layers,
      },
      dome([a + 5 * size, b + 3 * size, z], [2.4 * size, 2.2 * size, 2.4 * size], rock),
    ];
  }),
  /** Planta de folhas pontudas em roseta. */
  agave: ground(({ a, b, z, size, color }) => [
    ...Array.from({ length: 9 }, (_, i) => {
      const angle = (i * 2 * Math.PI) / 9;
      const reach = (i % 2 === 0 ? 5.4 : 4) * size;
      return rod(
        [a, b, z + 1],
        [
          a + Math.cos(angle) * reach,
          b + Math.sin(angle) * reach,
          z + (i % 2 === 0 ? 4 : 6) * size,
        ],
        1.3 * size,
        color ?? 'teal',
        0.4,
      );
    }).flat(),
    ...rod([a, b, z + 1], [a, b, z + 8 * size], 1.2 * size, color ?? 'teal', 0.4),
  ]),
} satisfies Record<string, DetailType>;

function mod2(angle: number): number {
  const turn = 2 * Math.PI;
  return ((angle % turn) + turn) % turn;
}
