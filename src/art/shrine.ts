import {
  animated,
  ball,
  block,
  facing,
  ground,
  oval,
  rod,
  roof,
  stem,
  wall,
  type DetailType,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import type { Painter, Part } from './raster';
import { japaneseRoof, roofPainter } from './roofs';
import { box, column, disc, ellipsoid, type Vec } from './solids';

const flat = (part: Part): Part => ({ ...part, isGround: true });

/** Telhadinho de quatro águas para lanternas, poços e altares. */
function cap(
  [a, b, z]: Vec,
  halfA: number,
  halfB: number,
  height: number,
  material: MaterialName,
): Part {
  const shape = {
    type: 'hogyo' as const,
    min: [a - halfA, b - halfB, z] as Vec,
    max: [a + halfA, b + halfB, z + height] as Vec,
    isThatch: material === 'thatch',
  };
  return { solid: japaneseRoof(shape), material, paint: roofPainter(shape, 'white') };
}

/** Portal: duas colunas, a trave de cima com as pontas levantadas e a de baixo reta. */
export function toriiParts(
  [a, b, z]: Vec,
  s: number,
  material: MaterialName,
  along: 0 | 1 = 0,
): Part[] {
  const at = (across: number, up: number): Vec =>
    along === 0 ? [a + across * s, b, z + up * s] : [a, b + across * s, z + up * s];
  const beam = (from: number, to: number, up: number, tall: number, thick: number): Part => {
    const [a0, b0, z0] = at(from, up);
    const [a1, b1] = at(to, up);
    return block(
      along === 0 ? [a0, b0 - thick * s, z0] : [a0 - thick * s, b0, z0],
      along === 0 ? [a1, b1 + thick * s, z0 + tall * s] : [a1 + thick * s, b1, z0 + tall * s],
      material,
    );
  };
  return [
    ...[-6, 6].flatMap((side) => {
      const [pa, pb] = at(side, 0);
      return [
        stem(pa, pb, z, z + 16 * s, 1.15 * s, material),
        { solid: column([pa, pb], 1.7 * s, 1.5 * s, z, z + 2 * s), material: 'dark' as const },
      ];
    }),
    beam(-8, 8, 11.4, 1.6, 0.7),
    beam(-0.8, 0.8, 13, 3, 0.6),
    // A trave de cima, em pedaços que sobem nas pontas.
    ...[-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => {
      const up = 16 + Math.abs(i / 4) ** 2.4 * 1.8;
      return [
        beam(i * 2.2 - 1.15, i * 2.2 + 1.15, up, 1.5, 1),
        { ...beam(i * 2.2 - 1.15, i * 2.2 + 1.15, up + 1.5, 0.9, 1.4), material: 'dark' as const },
      ];
    }),
  ];
}

/** Lanterna de papel vermelha, com aros escuros. */
export function paperLantern([a, b, z]: Vec, s: number, material: MaterialName): Part[] {
  return [
    {
      solid: ellipsoid([a, b, z], [2.3 * s, 2.3 * s, 3 * s]),
      material,
      paint: (p, _, tone) => ({
        tone: Math.floor((p[2] - z) / s + 60) % 2 === 0 ? tone : 1,
        glow: material === 'white' ? 'yellowLight' : 'orangeLight',
      }),
    },
    { solid: column([a, b], 1.4 * s, 1.4 * s, z + 2.5 * s, z + 3.3 * s), material: 'dark' },
    { solid: column([a, b], 1.4 * s, 1.4 * s, z - 3.3 * s, z - 2.5 * s), material: 'dark' },
  ];
}

/** Letras de mentira: riscos em pé, como uma escrita vista de longe. */
const brushed =
  (axis: 0 | 1, center: number, z: number, height: number, color: 'white' | 'ink'): Painter =>
  (p, _, tone) => {
    const u = Math.abs(p[axis] - center);
    const v = p[2] - z;
    const isStroke = v > 1 && v < height - 1 && (u < 0.7 || (u < 1.8 && Math.floor(v) % 4 === 1));
    return isStroke ? { color } : { tone };
  };

/** Bacia, lanternas, portais, cercas e panos: o que cerca santuários, casas e lojas. */
export const SHRINE = {
  /** Portal vermelho de santuário. `size` 1 tem 17 de vão. */
  torii: ground(({ a, b, z, size, color }) => toriiParts([a, b, z], size, color ?? 'vermilion')),
  /** Túnel de portais ao longo de `a`, do comprimento do terreno. */
  torii_tunnel: ground(({ b, z, size, color, lot }) => {
    const step = 5.4 * size;
    const count = Math.floor((lot.width - 6) / step);
    return Array.from({ length: count }, (_, i) =>
      toriiParts([4 + i * step, b, z], size, color ?? 'vermilion', 1),
    ).flat();
  }),
  /** Lanterna de pedra, acesa à noite. */
  stone_lantern: ground(({ a, b, z, size }) => {
    const s = size;
    return [
      { solid: column([a, b], 3.4 * s, 2.8 * s, z, z + 1.6 * s), material: 'gray' },
      stem(a, b, z, z + 8 * s, 1.3 * s, 'gray'),
      { solid: column([a, b], 1.6 * s, 3 * s, z + 7 * s, z + 9 * s), material: 'gray' },
      block(
        [a - 2 * s, b - 2 * s, z + 9 * s],
        [a + 2 * s, b + 2 * s, z + 12.6 * s],
        'gray',
        (p, normal, tone) => {
          const u = normal[0] > 0 ? p[1] - b : p[0] - a;
          const isHole =
            normal[2] < 0.5 && Math.abs(u) < 1.2 * s && Math.abs(p[2] - z - 10.8 * s) < 1.2 * s;
          return isHole ? { color: 'yellow', glow: 'yellowLight' } : { tone };
        },
      ),
      cap([a, b, z + 12.6 * s], 4 * s, 4 * s, 3.6 * s, 'gray'),
      ball([a, b, z + 16.8 * s], 1.1 * s, 'gray'),
    ];
  }),
  /** Lanterna de papel em um poste. */
  lantern_post: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      stem(a, b, z, z + 17 * s, 0.8 * s, 'dark'),
      ...rod([a, b, z + 16 * s], [a + 3 * s, b - 3 * s, z + 16.6 * s], 0.7 * s, 'dark'),
      ...paperLantern([a + 3 * s, b - 3 * s, z + 12 * s], s, color ?? 'red'),
    ];
  }),
  /** Varal de lanternas na frente do terreno, na altura `size` x 18. */
  lantern_line: ground(({ b, z, size, color, lot }) => {
    const top = z + 18 * size;
    const count = Math.max(3, Math.round((lot.width - 8) / 7));
    const at = (i: number): Vec => {
      const t = (i + 0.5) / count;
      return [4 + t * (lot.width - 8), b, top - 3.6 * Math.sin(t * Math.PI)];
    };
    return [
      stem(4, b, z, top + 1, 0.9, 'dark'),
      stem(lot.width - 4, b, z, top + 1, 0.9, 'dark'),
      ...rod([4, b, top], at(Math.floor(count / 2)), 0.45, 'dark'),
      ...rod(at(Math.floor(count / 2)), [lot.width - 4, b, top], 0.45, 'dark'),
      ...Array.from({ length: count }, (_, i) => {
        const [pa, pb, pz] = at(i);
        const lantern = i % 2 === 0 ? (color ?? 'red') : 'white';
        return paperLantern([pa, pb, pz - 3.4], 0.95, lantern);
      }).flat(),
    ];
  }),
  /** Uma lanterna pendurada na fachada ou no beiral. */
  hanging_lantern: ground(({ a, b, z, size, color }) =>
    paperLantern([a, b, z], size, color ?? 'red'),
  ),
  /** Cortina curta de pano na porta da loja. */
  noren: wall(({ main, z, color, size }) => {
    if (!main) return [];
    const front = main.at[1] + main.size[1];
    const middle = main.at[0] + main.size[0] / 2;
    const top = z || main.z + 13;
    const half = Math.min(8 * size, main.size[0] / 2 - 1);
    return [
      block([middle - half - 1, front, top], [middle + half + 1, front + 1.4, top + 1], 'wood'),
      block(
        [middle - half, front + 0.2, top - 6],
        [middle + half, front + 1.2, top],
        color ?? 'indigo',
        (p, _, tone) => {
          const u = p[0] - middle + half;
          const fold = u % (half / 2);
          if (fold < 0.8 && p[2] < top - 1) return null;
          const inFold = Math.abs(fold - half / 4);
          return Math.hypot(inFold, p[2] - top + 3) < 1.4 ? { color: 'white' } : { tone };
        },
      ),
    ];
  }),
  /** Bandeira comprida em um mastro, com escrita de pincel. */
  nobori: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const sway = [0, 0.7, 0, -0.7][phase] ?? 0;
      return [
        stem(a, b, z, z + 24 * s, 0.6, 'wood'),
        stem(a, b, z + 24 * s, z + 25 * s, 1, 'yellow'),
        ...[0, 1, 2, 3].map((i) =>
          block(
            [a + 0.5, b - 0.5 + (i < 2 ? sway * (2 - i) * 0.5 : 0), z + (6 + i * 4.4) * s],
            [a + 5.4 * s, b + 0.5 + (i < 2 ? sway * (2 - i) * 0.5 : 0), z + (10.4 + i * 4.4) * s],
            color ?? 'red',
            brushed(0, a + 2.9 * s, z + 6 * s, 17.6 * s, 'white'),
          ),
        ),
      ];
    }),
  ),
  /** Placa de madeira em pé, com escrita. */
  kanban: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 5 * size, 0.8, 'wood'),
    block(
      [a - 2.6 * size, b - 0.6, z + 3 * size],
      [a + 2.6 * size, b + 0.6, z + 13 * size],
      color ?? 'cream',
      brushed(0, a, z + 3 * size, 10 * size, 'ink'),
    ),
  ]),
  /** Letreiro de madeira sobre a porta. `z` é a altura da base. */
  signboard: wall(({ main, z, color, size }) => {
    if (!main) return [];
    const front = main.at[1] + main.size[1];
    const middle = main.at[0] + main.size[0] / 2;
    const base = z || main.z + main.height - 6;
    return [
      block(
        [middle - 8 * size, front, base],
        [middle + 8 * size, front + 1.6, base + 5.4 * size],
        color ?? 'wood',
        (p, normal, tone) => {
          if (normal[1] < 0.5) return { tone };
          const u = (p[0] - middle) / size + 8;
          const v = (p[2] - base) / size;
          if (v < 0.9 || v > 4.5 || u < 0.9 || u > 15.1) return { color: 'yellow' };
          return u % 4.7 > 1.2 &&
            u % 4.7 < 3.9 &&
            (Math.floor(v) % 2 === 1 || Math.floor(u) % 2 === 0)
            ? { color: 'creamLight' }
            : { tone };
        },
      ),
    ];
  }),
  /** Muro branco com telhas nas duas frentes, com um vão no meio da frente. */
  garden_wall: ground(({ lot, z, size, color }) => {
    const { width, depth } = lot;
    const h = 6 * size;
    const gap = 6;
    const segment = (min: readonly [number, number], max: readonly [number, number]): Part[] => {
      const isLong = max[0] - min[0] > max[1] - min[1];
      return [
        block([min[0], min[1], z], [max[0], max[1], z + h], 'white', (p, _, tone) =>
          p[2] - z < 1.6 ? { material: 'gray', tone: 2 } : { tone },
        ),
        block(
          [min[0] - (isLong ? 0 : 0.9), min[1] - (isLong ? 0.9 : 0), z + h],
          [max[0] + (isLong ? 0 : 0.9), max[1] + (isLong ? 0.9 : 0), z + h + 1.8],
          color ?? 'tile',
          (p, _, tone) => ({ tone: Math.floor(p[isLong ? 0 : 1]) % 3 === 0 ? 2 : tone }),
        ),
      ];
    };
    const middle = width / 2;
    return [
      ...segment([2, depth - 4], [middle - gap, depth - 2]),
      ...segment([middle + gap, depth - 4], [width - 2, depth - 2]),
      ...segment([width - 4, 2], [width - 2, depth - 4]),
    ];
  }),
  /** Cerca baixa de bambu nas duas frentes, com vão no meio. */
  bamboo_fence: ground(({ lot, z, size }) => {
    const h = 6 * size;
    const { width, depth } = lot;
    const canes =
      (axis: 0 | 1, middle: number): Painter =>
      (p, normal, tone) => {
        if (axis === 0 && Math.abs(p[0] - middle) < 5) return null;
        const up = p[2] - z;
        if ((up > 1.6 && up < 2.6) || (up > 4 && up < 5)) return { material: 'wood', tone };
        return normal[2] > 0.5 || Math.floor(p[axis]) % 3 < 2 ? { tone } : null;
      };
    return [
      block([2, depth - 3, z], [width - 2, depth - 2, z + h], 'green', canes(0, width / 2)),
      block([width - 3, 2, z], [width - 2, depth - 3, z + h], 'green', canes(1, 0)),
    ];
  }),
  /** Paliçada de troncos apontados, nas quatro beiradas. */
  palisade: ground(({ lot, z, size }) => {
    const { width, depth } = lot;
    const h = 9 * size;
    const post = (a: number, b: number): Part[] => [
      stem(a, b, z, z + h, 1.4, 'wood'),
      { solid: column([a, b], 1.4, 0.1, z + h, z + h + 2.4), material: 'wood' },
    ];
    const along = (length: number): number[] =>
      Array.from({ length: Math.floor((length - 6) / 3.4) + 1 }, (_, i) => 3 + i * 3.4);
    return [
      ...along(width).flatMap((a) => post(a, 3)),
      ...along(depth).flatMap((b) => post(3, b)),
      ...along(width)
        .filter((a) => Math.abs(a - width / 2) > 6)
        .flatMap((a) => post(a, depth - 3)),
      ...along(depth).flatMap((b) => post(width - 3, b)),
    ];
  }),
  /** Corda sagrada com tiras de papel, presa na fachada. */
  sacred_rope: wall(({ main, z, size }) => {
    if (!main) return [];
    const front = main.at[1] + main.size[1] + 1.4;
    const middle = main.at[0] + main.size[0] / 2;
    const top = z || main.z + 12;
    return [
      ...Array.from({ length: 9 }, (_, i) => {
        const u = i / 4 - 1;
        return ball(
          [middle + u * 8 * size, front, top - (1 - u * u) * 2.4 * size],
          (1.9 - Math.abs(u) * 0.9) * size,
          'straw',
        );
      }),
      ...[-0.5, 0, 0.5].map((u) =>
        block(
          [middle + u * 8 * size - 0.9, front, top - 7.6 * size],
          [middle + u * 8 * size + 0.9, front + 0.7, top - 2.6 * size],
          'white',
        ),
      ),
    ];
  }),
  /** Pontas cruzadas nas duas extremidades da cumeeira, como nos santuários antigos. */
  crossed_finials: roof(({ main, z, color }) => {
    if (!main) return [];
    const middle = main.at[1] + main.size[1] / 2;
    const ends = [main.at[0] - main.overhang + 1, main.at[0] + main.size[0] + main.overhang - 1];
    const material = color ?? 'wood';
    return [
      ...ends.flatMap((a) => [
        ...rod([a, middle - 1.6, z - 2], [a, middle + 4.4, z + 6], 0.8, material),
        ...rod([a, middle + 1.6, z - 2], [a, middle - 4.4, z + 6], 0.8, material),
      ]),
      ...[0.2, 0.4, 0.6, 0.8].map((t) => {
        const a = (ends[0] ?? 0) + ((ends[1] ?? 0) - (ends[0] ?? 0)) * t;
        return oval([a, middle, z + 0.8], [1.1, 2.6, 1.1], material);
      }),
    ];
  }),
  /** Peixes dourados nas pontas da cumeeira de um castelo. */
  golden_fish: roof(({ main, a, b, z, size, color }) => {
    const reach = main ? main.size[0] / 2 - 1 : 6;
    return [-1, 1].flatMap((side) => {
      const pa = a + side * reach * Math.min(1, size);
      return [
        oval([pa, b, z + 1], [1.7, 1.4, 1.9], color ?? 'yellow'),
        ...rod([pa, b, z + 1.6], [pa - side * 0.6, b, z + 5], 1.2, color ?? 'yellow', 0.6),
        oval([pa + side * 0.8, b, z + 5.8], [1.7, 0.8, 1.3], color ?? 'yellow'),
      ];
    });
  }),
  /** Ponteira de pagode: haste dourada com anéis. */
  pagoda_spire: roof(({ a, b, z, size, color }) => [
    { solid: column([a, b], 2.2 * size, 1.4 * size, z - 1, z + 1.5 * size), material: 'copper' },
    stem(a, b, z, z + 15 * size, 0.6 * size, color ?? 'yellow'),
    ...[3, 5, 7, 9, 11].map((up, i) => ({
      solid: column(
        [a, b],
        (1.9 - i * 0.2) * size,
        (1.9 - i * 0.2) * size,
        z + up * size,
        z + (up + 0.9) * size,
      ),
      material: color ?? ('yellow' as const),
    })),
    ball([a, b, z + 15 * size], 1.1 * size, color ?? 'yellow'),
  ]),
  /** Pilha de barris de saquê embrulhados em palha. `size` 1 tem três. */
  sake_barrels: ground(({ a, b, z, size, color }) => {
    const s = size;
    const barrel = (da: number, db: number, up: number, i: number): Part => {
      const center: Vec = [a + da * s, b + db * s, z + up * s];
      return {
        solid: column([center[0], center[1]], 3.3 * s, 3.5 * s, center[2], center[2] + 5.6 * s),
        material: 'white',
        paint: (p, normal, tone) => {
          if (normal[2] > 0.5) return { material: 'thatch', tone: 1 };
          const v = (p[2] - center[2]) / s;
          if (v < 0.9 || v > 4.7) return { material: 'straw', tone };
          const u = (p[0] - p[1] - center[0] + center[1]) / s;
          if (Math.hypot(u, v - 2.8) < 1.7)
            return { material: i % 2 ? 'indigo' : (color ?? 'red') };
          return { tone };
        },
      };
    };
    return [barrel(-3.5, 0.5, 0, 0), barrel(3.5, 0.5, 0, 1), barrel(0, 0, 5.6, 2)];
  }),
  /** Guarda-sol de papel e bambu, aberto. */
  wagasa: ground(({ a, b, z, size, color }) => [
    stem(a, b, z, z + 15 * size, 0.7, 'wood'),
    {
      solid: column([a, b], 8.4 * size, 0.6, z + 12 * size, z + 16.4 * size),
      material: color ?? 'red',
      paint: (p, _, tone) => {
        const far = Math.hypot(p[0] - a, p[1] - b) / size;
        if (far > 4.6 && far < 5.8) return { color: tone === 2 ? 'mist' : 'white' };
        const rib = ((Math.atan2(p[1] - b, p[0] - a) / Math.PI + 1) * 8) % 1;
        return { tone: rib < 0.16 ? 2 : tone };
      },
    },
    ball([a, b, z + 16.8 * size], 0.9, 'dark'),
  ]),
  /** Banco baixo coberto por um pano vermelho, com chá em cima. */
  tea_bench: ground(({ a, b, z, size, color }) => [
    ...[-4.6, 4.6].flatMap((da) =>
      [-1.8, 1.8].map((db) => stem(a + da * size, b + db * size, z, z + 3 * size, 0.7, 'wood')),
    ),
    block(
      [a - 5.6 * size, b - 2.8 * size, z + 2.4 * size],
      [a + 5.6 * size, b + 2.8 * size, z + 4 * size],
      color ?? 'red',
    ),
    { solid: column([a - 1.6 * size, b], 1, 1.4, z + 4 * size, z + 6 * size), material: 'green' },
    ball([a + 2 * size, b + 0.6, z + 4.6 * size], 1.1, 'white'),
  ]),
  /** Ponte curva de madeira laqueada, ao longo de `a`. */
  arched_bridge: ground(({ a, b, z, size, color }) => {
    const s = size;
    const half = 13 * s;
    const lift = (u: number): number => (1 - u * u) * 7 * s;
    const count = Math.round(22 * s);
    const material = color ?? 'vermilion';
    return Array.from({ length: count }, (_, i) => {
      const u0 = (i / count) * 2 - 1;
      const u1 = ((i + 1) / count) * 2 - 1;
      const up = z + lift((u0 + u1) / 2);
      const slab = (b0: number, b1: number, z0: number, z1: number, m: MaterialName): Part =>
        block(
          [a + u0 * half, b + b0 * s, up + z0 * s],
          [a + u1 * half, b + b1 * s, up + z1 * s],
          m,
        );
      const isPost = i % 4 === 1;
      return [
        slab(-4.4, 4.4, -0.8, 0.8, 'wood'),
        slab(-5, -4.2, 3.6, 4.6, material),
        slab(4.2, 5, 3.6, 4.6, material),
        slab(4.2, 5, -1, 1, material),
        ...(isPost ? [slab(-5, -4.2, 0, 4.6, material), slab(4.2, 5, 0, 5.8, material)] : []),
      ];
    }).flat();
  }),
  /** Bacia de pedra para lavar as mãos, com concha e bica de bambu. */
  water_basin: ground(({ a, b, z, size }) => {
    const s = size;
    return [
      {
        solid: column([a, b], 4.4 * s, 4 * s, z, z + 5 * s),
        material: 'gray',
        paint: (p, normal, tone) =>
          normal[2] > 0.5 && Math.hypot(p[0] - a, p[1] - b) < 2.8 * s
            ? { color: p[0] > p[1] - b + a ? 'blue' : 'skyLight' }
            : { tone },
      },
      ...rod([a - 6 * s, b, z], [a - 6 * s, b, z + 9 * s], 0.9 * s, 'green'),
      ...rod([a - 6 * s, b, z + 9 * s], [a - 1 * s, b, z + 7.4 * s], 0.9 * s, 'green'),
      ...rod(
        [a - 2 * s, b + 4 * s, z + 5.6 * s],
        [a + 4 * s, b + 1 * s, z + 5.6 * s],
        0.5 * s,
        'wood',
      ),
      ball([a + 5 * s, b - 4 * s, z + 1], 2 * s, 'pine'),
    ];
  }),
  /** Fonte de bambu que enche, tomba e volta batendo na pedra. */
  bamboo_knocker: animated(
    ground(({ a, b, z, size, phase }) => {
      const s = size;
      const tilt = [2.6, 1.2, -2.6, 0][phase] ?? 0;
      const pivot: Vec = [a, b, z + 7 * s];
      return [
        flat({
          solid: ellipsoid([a + 6 * s, b, z], [6 * s, 5 * s, 0.8], z - 0.2),
          material: 'blue',
          paint: (p) => ({
            color: Math.hypot(p[0] - a - 6 * s, p[1] - b) % 3 < 0.9 ? 'white' : 'skyLight',
          }),
        }),
        ...[-5, 0, 5].map((db, i) =>
          oval([a + (12 - i) * s, b + db * s, z + 0.6], [2.2 * s, 2 * s, 1.8 * s], 'gray'),
        ),
        stem(a, b - 2.4 * s, z, z + 8 * s, 0.8 * s, 'wood'),
        stem(a, b + 2.4 * s, z, z + 8 * s, 0.8 * s, 'wood'),
        ...rod(
          [pivot[0] - 6 * s, b, pivot[2] - tilt * s],
          [pivot[0] + 7 * s, b, pivot[2] + tilt * s],
          1.5 * s,
          'green',
        ),
        oval([a - 7 * s, b, z + 1.4 * s], [2.6 * s, 2.4 * s, 2.2 * s], 'gray'),
        ...rod([a + 1 * s, b - 5 * s, z], [a + 1 * s, b - 5 * s, z + 15 * s], 0.9 * s, 'green'),
        ...rod([a + 1 * s, b - 5 * s, z + 15 * s], [a + 6 * s, b, z + 13 * s], 0.9 * s, 'green'),
        ...(phase === 2
          ? rod([a + 7 * s, b, z + 4 * s], [a + 8 * s, b, z + 1], 0.6 * s, 'blue')
          : []),
      ];
    }),
  ),
  /** Pagodinha de pedra. `size` 1 tem uns 22 de altura. */
  stone_pagoda: ground(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'gray';
    return [
      block([a - 4.4 * s, b - 4.4 * s, z], [a + 4.4 * s, b + 4.4 * s, z + 2 * s], material),
      ...[0, 1, 2].flatMap((i) => {
        const half = (3 - i * 0.55) * s;
        const base = z + (2 + i * 6) * s;
        return [
          block([a - half, b - half, base], [a + half, b + half, base + 3.4 * s], material),
          cap([a, b, base + 3.4 * s], half + 2.2 * s, half + 2.2 * s, 3 * s, material),
        ];
      }),
      stem(a, b, z + 20 * s, z + 25 * s, 0.7 * s, material),
      ball([a, b, z + 25 * s], 1.1 * s, material),
    ];
  }),
  /** Altarzinho de madeira sobre pedra, com telhado. */
  roadside_altar: ground(({ a, b, z, size, color }) => {
    const s = size;
    const at = facing([a, b, z], s);
    return [
      block([a - 3.6 * s, b - 3.6 * s, z], [a + 3.6 * s, b + 3.6 * s, z + 3 * s], 'gray'),
      block(
        [a - 2.8 * s, b - 2.8 * s, z + 3 * s],
        [a + 2.8 * s, b + 2.8 * s, z + 10 * s],
        'wood',
        (p, normal, tone) => {
          const u = normal[1] > 0.5 ? p[0] - a : p[1] - b;
          const v = (p[2] - z) / s;
          if (normal[2] < 0.5 && Math.abs(u) < 1.7 * s && v > 4 && v < 8.6) {
            return Math.abs(u) < 0.4
              ? { color: 'wood' }
              : { color: 'creamLight', glow: 'yellowLight' };
          }
          return { tone };
        },
      ),
      cap([a, b, z + 10 * s], 5 * s, 5 * s, 5 * s, color ?? 'copper'),
      {
        solid: column([at(-3, 4.6, 0)[0], at(-3, 4.6, 0)[1]], 0.8 * s, s, z, z + 2.4 * s),
        material: 'white',
      },
      ball(at(3, 4.6, 1), s, 'orange'),
    ];
  }),
  /** Sino de templo em uma armação com telhado. */
  temple_bell: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      ...[-4.4, 4.4].flatMap((da) =>
        [-4.4, 4.4].map((db) => stem(a + da * s, b + db * s, z, z + 13 * s, 0.9 * s, 'vermilion')),
      ),
      {
        solid: column([a, b], 3 * s, 2.5 * s, z + 4 * s, z + 10 * s),
        material: color ?? 'copper',
        paint: (p, _, tone) => ({ tone: Math.floor((p[2] - z) / s) === 6 ? 2 : tone }),
      },
      {
        solid: ellipsoid([a, b, z + 10 * s], [2.5 * s, 2.5 * s, 1.8 * s], z + 10 * s),
        material: color ?? 'copper',
      },
      cap([a, b, z + 13 * s], 6.8 * s, 6.8 * s, 6 * s, 'tile'),
    ];
  }),
  /** Poço de madeira com telhadinho e roldana. */
  old_well: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      block(
        [a - 4 * s, b - 4 * s, z],
        [a + 4 * s, b + 4 * s, z + 5 * s],
        'wood',
        (p, normal, tone) => {
          if (normal[2] < 0.5) return { tone: Math.floor(p[2] - z) % 2 === 0 ? 2 : tone };
          return Math.max(Math.abs(p[0] - a), Math.abs(p[1] - b)) < 3 * s
            ? { color: 'blueDark' }
            : { tone };
        },
      ),
      stem(a - 4 * s, b, z, z + 13 * s, 0.8 * s, 'wood'),
      stem(a + 4 * s, b, z, z + 13 * s, 0.8 * s, 'wood'),
      stem(a, b, z + 7 * s, z + 13 * s, 0.4, 'straw'),
      { solid: column([a, b], 1.3 * s, 1.7 * s, z + 5.6 * s, z + 8 * s), material: 'wood' },
      cap([a, b, z + 12.6 * s], 6.8 * s, 5 * s, 4.6 * s, color ?? 'thatch'),
    ];
  }),
  /** Roda d'água na lateral, girando. */
  water_wheel: animated(
    ground(({ a, b, z, size, phase }) => {
      const s = size;
      const center: Vec = [a, b, z + 9 * s];
      return [
        {
          solid: disc(center, 9.4 * s, 3.4 * s, 'b'),
          material: 'wood',
          paint: (p, normal, tone) => {
            const [u, v] = [p[0] - a, p[2] - center[2]];
            const far = Math.hypot(u, v) / s;
            const turn = ((Math.atan2(v, u) / Math.PI + 1) * 5 + phase / PHASE_STEPS + 10) % 1;
            if (Math.abs(normal[1]) < 0.5) return { tone: turn < 0.3 ? 2 : tone };
            if (far > 7.4 || far < 1.8) return { tone: far > 7.4 && turn < 0.2 ? 2 : tone };
            return turn < 0.2 || (far > 4.6 && far < 5.4) ? { tone } : null;
          },
        },
        flat({
          solid: box([a - 11 * s, b - 3 * s, z - 1], [a + 11 * s, b + 3 * s, z + 0.4]),
          material: 'blue',
          paint: (p) => ({ color: (Math.floor(p[0]) + phase * 2) % 8 < 2 ? 'white' : 'skyLight' }),
        }),
      ];
    }),
  ),
  /** Bola de galhos de cedro pendurada na porta das fábricas de saquê. */
  cedar_ball: ground(({ a, b, z, size }) => [
    ball([a, b, z], 3.6 * size, 'wood', (p, _, tone) => ({
      material: noise(p[0], p[1], p[2]) > 0.6 ? 'pine' : 'clay',
      tone,
    })),
  ]),
  /** Tenda de festa, com pano listrado. */
  festival_stall: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [w, d] = [7 * s, 5 * s];
    return [
      ...[-1, 1].flatMap((i) =>
        [-1, 1].map((j) => stem(a + i * w, b + j * d, z, z + 12 * s, 0.7, 'wood')),
      ),
      block([a - w, b - d + 1, z], [a + w, b + d - 1, z + 5 * s], 'cream', (p, normal, tone) =>
        normal[2] > 0.5
          ? { color: Math.floor(p[0] + p[1]) % 4 < 2 ? 'orange' : 'cream' }
          : { material: color ?? 'red', tone: Math.floor(p[0] - p[1] + 60) % 6 < 3 ? tone : 0 },
      ),
      cap([a, b, z + 12 * s], w + 2, d + 2, 5 * s, color ?? 'red'),
      ...paperLantern([a - w + 1, b + d + 1.6, z + 9.6 * s], 0.7 * s, 'white'),
      ...paperLantern([a + w - 1, b + d + 1.6, z + 9.6 * s], 0.7 * s, 'white'),
    ];
  }),
  /** Telhado curvo sobre postes, sem paredes: palcos, ringues e portões. `size` 1 mede 20. */
  pavilion: ground(({ a, b, z, size, color }) => {
    const s = size;
    const half = 10 * s;
    return [
      ...[-1, 1].flatMap((i) =>
        [-1, 1].map((j) =>
          stem(a + i * (half - 2), b + j * (half - 2), z, z + 17 * s, 1.1 * s, 'vermilion'),
        ),
      ),
      cap([a, b, z + 16 * s], half, half, 11 * s, color ?? 'tile'),
    ];
  }),
  /** Tambor grande em pé sobre um cavalete. */
  taiko: ground(({ a, b, z, size, color }) => {
    const s = size;
    const center: Vec = [a, b, z + 9 * s];
    return [
      block([a - 5 * s, b - 3 * s, z], [a - 3.6 * s, b + 3 * s, z + 7 * s], 'wood'),
      block([a + 3.6 * s, b - 3 * s, z], [a + 5 * s, b + 3 * s, z + 7 * s], 'wood'),
      {
        solid: disc(center, 6.4 * s, 8 * s, 'b'),
        material: color ?? 'vermilion',
        paint: (p, normal, tone) => {
          const [u, v] = [(p[0] - a) / s, (p[2] - center[2]) / s];
          if (normal[1] < 0.5) {
            const d = Math.abs(p[1] - b) / s;
            return d > 2.6 && d < 3.4 ? { color: 'yellow' } : { tone };
          }
          const far = Math.hypot(u, v);
          if (far > 5.6) return { color: 'woodDark' };
          // Três vírgulas girando, um desenho antigo de tambores.
          const swirl = ((Math.atan2(v, u) / Math.PI + 1) * 1.5 + far * 0.18) % 1;
          return { color: far < 3.4 && swirl < 0.5 ? 'ink' : 'creamLight' };
        },
      },
    ];
  }),
  /** Tecidos tingidos secando em varais altos. */
  dyed_cloths: animated(
    ground(({ a, b, z, size, phase }) => {
      const s = size;
      const cloths: readonly MaterialName[] = ['indigo', 'white', 'blue', 'indigo'];
      return [
        stem(a - 10 * s, b, z, z + 20 * s, 0.8, 'wood'),
        stem(a + 10 * s, b, z, z + 20 * s, 0.8, 'wood'),
        block([a - 10 * s, b - 0.5, z + 19 * s], [a + 10 * s, b + 0.5, z + 20 * s], 'wood'),
        ...cloths.map((material, i) => {
          const left = a - 9 * s + i * 4.7 * s;
          const sway = Math.sin(((phase + i) * Math.PI) / 2) * 0.8;
          return block(
            [left, b + sway - 0.4, z + (4 + (i % 2) * 2) * s],
            [left + 3.8 * s, b + sway + 0.4, z + 19 * s],
            material,
            (p, _, tone) => ({
              tone: Math.floor(p[2] + i * 2) % 6 === 0 ? (material === 'white' ? 2 : 0) : tone,
            }),
          );
        }),
      ];
    }),
  ),
  /** Cata-ventos de papel girando em uma armação. */
  paper_pinwheels: animated(
    ground(({ a, b, z, size, phase }) => {
      const colors: readonly MaterialName[] = ['red', 'yellow', 'blue', 'pink'];
      const spots: readonly (readonly [number, number])[] = [
        [-4, 13],
        [4, 14],
        [-1, 8],
        [6, 6.4],
      ];
      return spots.flatMap(([x, up], i) => {
        const [pa, pb] = facing([a, b, z], size)(x, 0, 0);
        const center: Vec = [pa, pb, z + up * size];
        return [
          stem(pa, pb, z, center[2], 0.5, 'wood'),
          {
            solid: disc(center, 3.4 * size, 1, i % 2 ? 'a' : 'b'),
            material: colors[i] ?? 'red',
            paint: ((p, _, tone) => {
              const u = i % 2 ? p[1] - center[1] : p[0] - center[0];
              const turn =
                ((Math.atan2(p[2] - center[2], u) / Math.PI + 1) * 2 + phase / 4 + 4) % 1;
              return turn < 0.55 ? { tone } : { color: 'white' };
            }) satisfies Painter,
          },
        ];
      });
    }),
  ),
  /** Bandeirolas triangulares e coloridas presas a um mastro central. */
  festival_tower: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const hop = [0, 1.2, 2.2, 1.2][phase] ?? 0;
      return [
        ...[-6, 6].flatMap((i) =>
          [-6, 6].map((j) => stem(a + i * s, b + j * s, z, z + 22 * s, 0.9 * s, 'wood')),
        ),
        block(
          [a - 7 * s, b - 7 * s, z],
          [a + 7 * s, b + 7 * s, z + 7 * s],
          'white',
          (p, normal, tone) =>
            normal[2] > 0.5
              ? { material: 'wood', tone: 0 }
              : {
                  material:
                    Math.floor((normal[0] > 0 ? p[1] : p[0]) / 3 / s) % 2
                      ? 'white'
                      : (color ?? 'red'),
                  tone,
                },
        ),
        block([a - 7 * s, b - 7 * s, z + 13 * s], [a + 7 * s, b + 7 * s, z + 14 * s], 'wood'),
        {
          solid: disc([a, b, z + (18 + hop * 0.4) * s], 3.2 * s, 5 * s, 'b'),
          material: 'vermilion',
          paint: (_, normal, tone) => (normal[1] > 0.5 ? { color: 'creamLight' } : { tone }),
        },
        cap([a, b, z + 22 * s], 9 * s, 9 * s, 7 * s, 'tile'),
        ...[
          [8, 8],
          [-8, 8],
          [8, -8],
        ].flatMap(([i = 0, j = 0]) =>
          paperLantern([a + i * s, b + j * s, z + (18 - hop) * s], 0.9 * s, 'red'),
        ),
      ];
    }),
  ),
  /** Balão em forma de lanterna, com cesto. Flutua na altura `z`. */
  lantern_balloon: ground(({ a, b, z, size, color }) => {
    const s = size;
    return [
      block(
        [a - 3 * s, b - 3 * s, z],
        [a + 3 * s, b + 3 * s, z + 4.4 * s],
        'wood',
        (p, normal, tone) =>
          normal[2] < 0.5 && Math.floor(p[2]) % 2 === 0 ? { tone: 2 } : { tone },
      ),
      ...[-2.6, 2.6].flatMap((i) =>
        [-2.6, 2.6].map((j) => stem(a + i * s, b + j * s, z + 4 * s, z + 12 * s, 0.4, 'dark')),
      ),
      { solid: column([a, b], 5 * s, 5 * s, z + 11 * s, z + 13 * s), material: 'dark' },
      {
        solid: ellipsoid([a, b, z + 25 * s], [12 * s, 12 * s, 13.4 * s]),
        material: color ?? 'red',
        paint: (p, _, tone) => {
          const v = p[2] - z - 25 * s;
          if (Math.floor(v / 2.2 / s + 40) % 2 === 0)
            return { tone: tone === 2 ? 2 : 1, glow: 'orangeLight' };
          return { tone, glow: 'yellow' };
        },
      },
      { solid: column([a, b], 5 * s, 5 * s, z + 37 * s, z + 39 * s), material: 'dark' },
    ];
  }),
} satisfies Record<string, DetailType>;

const PHASE_STEPS = 4;
