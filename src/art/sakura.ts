import {
  animated,
  ball,
  block,
  facing,
  ground,
  oval,
  PHASES,
  rod,
  stem,
  type DetailType,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import type { Painter, Part } from './raster';
import { box, column, ellipsoid, type Vec } from './solids';

/** Peça rente ao chão ou miúda: sem contorno escuro, que seria maior que ela. */
const soft = (part: Part): Part => ({ ...part, isGround: true });

/** Florada: tufos com pontos mais claros e mais escuros. */
const bloom: Painter = (p, _, tone) => {
  const speck = noise(p[0] * 0.9, p[1] * 0.9, p[2] * 0.7);
  return { tone: speck > 0.8 ? 0 : speck < 0.16 ? 2 : tone === 0 ? (speck > 0.5 ? 0 : 1) : tone };
};

const tuft = (center: Vec, radius: number, material: MaterialName, flat = 0.8): Part =>
  oval(center, [radius, radius, radius * flat], material, bloom);

/** Pétalas soltas, em colunas que descem sem parar. `reach` é o raio em volta do centro. */
function fallingPetals(
  [a, b, z]: Vec,
  reach: number,
  top: number,
  phase: number,
  count: number,
  material: MaterialName,
): Part[] {
  const gap = 12;
  return Array.from({ length: count }, (_, i) => {
    const angle = i * 2.4;
    const far = reach * Math.sqrt((i + 0.5) / count);
    const start = noise(i, 4, 8) * gap - (phase * gap) / PHASES;
    const heights: number[] = [];
    for (let up = ((start % gap) + gap) % gap; up < top; up += gap) heights.push(up);
    return heights.map((up) =>
      soft(
        ball(
          [
            a + Math.cos(angle) * far + Math.sin(up / 3 + i) * 1.4,
            b + Math.sin(angle) * far - Math.sin(up / 3 + i) * 1.4,
            z + up,
          ],
          0.75,
          material,
          () => ({ tone: i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2 }),
        ),
      ),
    );
  }).flat();
}

/** Tapete de pétalas em volta do tronco. */
function carpet([a, b, z]: Vec, reach: number, count: number, material: MaterialName): Part[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * 2.4;
    const far = reach * Math.sqrt((i + 0.6) / count);
    return soft(
      oval(
        [a + Math.cos(angle) * far, b + Math.sin(angle) * far, z],
        [1, 1, 0.5],
        material,
        () => ({ tone: i % 4 === 0 ? 0 : i % 4 === 1 ? 2 : 1 }),
      ),
    );
  });
}

/** Quanto escurece ou clareia cada ponto de um cacho: a luz vem do alto à esquerda. */
function clusterTone([a, b, z]: Vec, radius: number, p: Vec): number {
  const across = (p[0] - a - (p[1] - b)) / radius;
  return (p[2] - z) / radius - across * 0.3 + (noise(p[0] * 0.7, p[1] * 0.7, p[2] * 0.7) - 0.5) / 2;
}

/**
 * Cacho de flores de cerejeira: claro em cima, escuro embaixo e, por cima, flores de cinco
 * pixels, com o miolo mais escuro. As flores são medidas na tela, então têm sempre o mesmo formato.
 */
function blossom(center: Vec, radius: number, material: MaterialName, flat = 0.8): Part {
  return oval(center, [radius, radius, radius * flat], material, (p) => {
    const light = clusterTone(center, radius, p);
    const tone = light > 0.85 ? 0 : light > -0.05 ? 1 : 2;
    const x = Math.floor(p[0] - p[1] + 60);
    const y = Math.floor((p[0] + p[1]) / 2 - p[2] + 90);
    const row = Math.floor(y / 4);
    const col = Math.floor((x + (row % 2) * 2) / 5);
    const dx = ((x + (row % 2) * 2) % 5) - 2;
    const dy = (y % 4) - 1;
    const reach = Math.abs(dx) + Math.abs(dy);
    // Nem todo lugar tem flor, para o desenho não virar um xadrez.
    if (reach > 1 || noise(col, row, 17) < 0.22) return { tone };
    // O miolo é sempre escuro: é ele que faz cada flor aparecer.
    if (reach === 0) return { tone: 2 };
    return { tone: tone === 2 ? 1 : 0 };
  });
}

/** Casca de cerejeira, com riscos deitados. */
const bark = (parts: Part[]): Part[] =>
  parts.map((part) => ({
    ...part,
    paint: (p, _, tone) => (Math.floor(p[2] + 30) % 3 === 0 ? { tone: 2 } : { tone }),
  }));

/** Cachos da copa: para a direita, para a frente, para cima e o raio. */
const CROWN: readonly (readonly [number, number, number, number])[] = [
  [-10.6, 0.6, 13.4, 2.6],
  [10.6, -0.6, 14.4, 2.6],
  [-6.8, 2.6, 16.4, 3.4],
  [6.6, 2.2, 17, 3.4],
  [-7.2, -2.6, 20.4, 3.4],
  [7.2, -2.6, 20.8, 3.4],
  [0, -3, 19.4, 4.4],
  [-2.8, 1.2, 22.4, 3.4],
  [3.6, 0.2, 23, 3.6],
  [-0.4, -1, 26, 3.2],
];

/** Tronco retorcido, com raízes e galhos à mostra, e a copa larga em muitos cachos. */
function cherry([a, b, z]: Vec, s: number, material: MaterialName): Part[] {
  const at = facing([a, b, z], s);
  const fork = at(0.8, 0, 9);
  const roots = [at(-4, 1, 0), at(3.6, 1.6, 0), at(0.4, -2.6, 0)];
  return [
    ...bark([
      ...roots.flatMap((tip) => rod(at(0, 0, 2.4), tip, 1.2 * s, 'wood', 0.5 * s)),
      ...rod(at(0, 0, 0), at(-1.4, 0, 5), 2.1 * s, 'wood', 1.6 * s),
      ...rod(at(-1.4, 0, 5), fork, 1.6 * s, 'wood', 1.4 * s),
      ...rod(fork, at(-8.4, 1, 14), 1.1 * s, 'wood', 0.5 * s),
      ...rod(fork, at(8.6, 0, 14.6), 1.1 * s, 'wood', 0.5 * s),
      ...rod(fork, at(-2.6, 1, 18), 1.2 * s, 'wood', 0.6 * s),
      ...rod(fork, at(3.6, 0.6, 18), 1 * s, 'wood', 0.5 * s),
      // Galhinhos da frente, que passam por cima dos cachos de trás.
      ...rod(at(-1.2, 0.4, 13), at(-5, 5, 17.4), 0.7 * s, 'wood', 0.4 * s),
      ...rod(at(1, 0.4, 12), at(4.6, 4.6, 16), 0.7 * s, 'wood', 0.4 * s),
    ]),
    ...CROWN.map(([x, front, up, radius]) => blossom(at(x, front, up), radius * s, material)),
  ];
}

/** Pinheiro japonês: tronco sinuoso e copa em nuvens achatadas. */
function pineClouds([a, b, z]: Vec, s: number, material: MaterialName): Part[] {
  const points: readonly Vec[] = [
    [a, b, z],
    [a + 2 * s, b - 2 * s, z + 6 * s],
    [a - 1.4 * s, b + 1.4 * s, z + 12 * s],
    [a + 0.6 * s, b - 0.6 * s, z + 17 * s],
  ];
  const clouds: readonly (readonly [number, number, number, number])[] = [
    [4.4, -4.4, 8.5, 4],
    [-4.4, 4.4, 11.5, 4.2],
    [3.4, -2.6, 14, 3.8],
    [0.4, -0.4, 18.5, 4.6],
  ];
  return [
    ...points.slice(1).flatMap((to, i) => {
      const from = points[i] ?? to;
      return rod(from, to, (1.6 - i * 0.3) * s, 'wood', (1.3 - i * 0.3) * s);
    }),
    ...clouds.map(([da, db, up, radius]) =>
      oval(
        [a + da * s, b + db * s, z + up * s],
        [radius * s, radius * s, 2.1 * s],
        material,
        (p, normal, tone) => ({
          tone: normal[2] > 0 && noise(p[0], p[1], p[2]) > 0.7 ? 0 : tone,
        }),
      ),
    ),
  ];
}

/** Árvores, flores e plantações do Japão. */
export const SAKURA = {
  /** Cerejeira em flor. */
  sakura: ground(({ a, b, z, size, color }) => cherry([a, b, z], size, color ?? 'sakura')),
  /** Cerejeira que solta pétalas. */
  sakura_falling: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const material = color ?? 'sakura';
      return [
        ...carpet([a, b, z], 9 * size, Math.round(22 * size), material),
        ...cherry([a, b, z], size, material),
        ...fallingPetals([a, b, z], 11 * size, 13 * size, phase, Math.round(9 * size), material),
      ];
    }),
  ),
  /** Cerejeira-chorona: os galhos caem em cortina. */
  sakura_weeping: ground(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'sakura';
    const strands = 15;
    return [
      ...bark([
        ...rod([a, b, z], [a - s, b + s, z + 17 * s], 2.2 * s, 'wood', 1.2 * s),
        ...rod([a, b, z + 2], [a + 4 * s, b - s, z], 1.3 * s, 'wood', 0.5 * s),
        ...rod([a, b, z + 2], [a - s, b + 4 * s, z], 1.3 * s, 'wood', 0.5 * s),
      ]),
      ...Array.from({ length: strands }, (_, i) => {
        const angle = (i / strands) * 2 * Math.PI + 0.2;
        const drop = 8 + noise(i, 2, 5) * 6;
        return [0, 1, 2, 3, 4, 5, 6, 7].map((step) => {
          const out = (4 + step * 0.82 + Math.min(step, 2) * 0.9) * s;
          const up = 20 - Math.max(0, step - 0.5) ** 1.25 * (drop / 8.4);
          return blossom(
            [a + Math.cos(angle) * out, b + Math.sin(angle) * out, z + up * s],
            (1.75 - step * 0.12) * s,
            material,
            1,
          );
        });
      }).flat(),
      blossom([a, b, z + 21 * s], 6 * s, material, 0.65),
      blossom([a - s, b - s, z + 24 * s], 3.6 * s, material, 0.7),
    ];
  }),
  /** Bonsai de cerejeira em um vaso raso. `color` pinta o vaso. */
  sakura_bonsai: ground(({ a, b, z, size, color }) => {
    const s = size;
    const top = z + 5 * s;
    return [
      block([a - 5.4 * s, b - 4 * s, z + s], [a + 5.4 * s, b + 4 * s, top], color ?? 'indigo'),
      block([a - 4.4 * s, b - 3 * s, z], [a + 4.4 * s, b + 3 * s, z + s], 'wood'),
      soft(oval([a, b, top], [4.6 * s, 3.4 * s, 1.2], 'pine')),
      ...rod([a - 2 * s, b, top], [a + 1.4 * s, b, top + 5 * s], 1.3 * s, 'wood', s),
      ...rod([a + 1.4 * s, b, top + 5 * s], [a - 1.6 * s, b, top + 9 * s], s, 'wood', 0.7 * s),
      blossom([a + 4 * s, b - 1.6 * s, top + 7 * s], 3 * s, 'sakura', 0.7),
      blossom([a - 3.4 * s, b + 2 * s, top + 8.4 * s], 3 * s, 'sakura', 0.7),
      blossom([a - 0.4 * s, b, top + 11.6 * s], 3.8 * s, 'sakura', 0.75),
    ];
  }),
  /** Muda de cerejeira, com estaca de bambu e poucas flores. */
  sakura_young: ground(({ a, b, z, size, color }) => {
    const s = size;
    const material = color ?? 'sakura';
    return [
      soft(oval([a, b, z], [4 * s, 4 * s, 1.2], 'wood')),
      stem(a + 2.2 * s, b + 2.2 * s, z, z + 9 * s, 0.7, 'green'),
      ...rod([a, b, z], [a, b, z + 11 * s], 0.9 * s, 'wood', 0.6 * s),
      blossom([a - 2.4 * s, b + 1.6 * s, z + 10 * s], 2.4 * s, material),
      blossom([a + 2.2 * s, b - 1.8 * s, z + 11.4 * s], 2.5 * s, material),
      blossom([a, b, z + 14 * s], 2.8 * s, material),
    ];
  }),
  /** Morrinho de grama. `size` 1 mede 32 de lado e 10 de altura. */
  grass_hill: ground(({ a, b, z, size, color }) => [
    {
      solid: ellipsoid([a, b, z], [16 * size, 16 * size, 10 * size], z),
      material: color ?? 'green',
    },
  ]),
  /** Tapete de pétalas no chão. */
  petal_carpet: ground(({ a, b, z, size, color }) =>
    carpet([a, b, z], 8 * size, Math.round(26 * size * size), color ?? 'sakura'),
  ),
  /** Só as pétalas no ar. `size` 1 cobre um tile. */
  petal_fall: animated(
    ground(({ a, b, z, size, color, phase }) =>
      fallingPetals(
        [a, b, z],
        8 * size,
        16 + 6 * size,
        phase,
        Math.round(7 * size * size),
        color ?? 'sakura',
      ),
    ),
  ),
  /** Redemoinho de pétalas que sobe girando. */
  petal_storm: animated(
    ground(({ a, b, z, size, color, phase }) =>
      Array.from({ length: Math.round(64 * size) }, (_, i) => {
        const t = i / Math.round(64 * size);
        const angle = i * 0.42 + (phase / PHASES) * 0.42 * 6;
        const far = (3 + t * 13 + noise(i, 1, 3) * 3) * size;
        return soft(
          ball(
            [
              a + Math.cos(angle) * far,
              b + Math.sin(angle) * far,
              z + 1 + t * 40 * size + Math.sin(angle) * 1.5,
            ],
            0.7 + noise(i, 7, 7) * 0.7,
            color ?? 'sakura',
            () => ({ tone: i % 5 === 0 ? 0 : i % 3 === 0 ? 2 : 1 }),
          ),
        );
      }),
    ),
  ),
  /** Pinheiro japonês podado em nuvens. */
  matsu: ground(({ a, b, z, size, color }) => pineClouds([a, b, z], size, color ?? 'pine')),
  /** Bordo de outono. */
  maple: ground(({ a, b, z, size, color }) => {
    const s = size;
    const leaf = color ?? 'vermilion';
    return [
      ...rod([a, b, z], [a, b, z + 9 * s], 1.4 * s, 'wood', s),
      ...[
        [-4, 3, 10.5, 3.8],
        [4, -3, 11, 3.8],
        [2.6, 2.6, 11, 3.4],
        [0, 0, 15, 4.4],
      ].map(([da = 0, db = 0, up = 0, radius = 1]) =>
        tuft([a + da * s, b + db * s, z + up * s], radius * s, leaf, 0.75),
      ),
    ];
  }),
  /** Moita de bambus altos. `size` muda a altura e a quantidade. */
  bamboo_grove: ground(({ a, b, z, size }) => {
    const count = Math.round(6 * size);
    return Array.from({ length: count }, (_, i) => {
      const angle = i * 2.4;
      const far = 5.4 * size * Math.sqrt((i + 0.3) / count);
      const pa = a + Math.cos(angle) * far;
      const pb = b + Math.sin(angle) * far;
      const top = z + (17 + noise(i, 3, 9) * 9) * Math.min(1.4, size);
      return [
        {
          solid: column([pa, pb], 1.1, 0.8, z, top),
          material: 'green' as const,
          paint: ((p, _, tone) =>
            Math.floor(p[2]) % 5 === 0 ? { color: 'greenDark' } : { tone }) satisfies Painter,
        },
        ...[0, 1, 2].map((k) =>
          oval(
            [pa + (k - 1) * 1.8, pb - (k - 1) * 1.8, top - 2 - k * 2.4 + (k === 1 ? 4 : 0)],
            [2.5, 2.5, 1.5],
            i % 2 === 0 ? 'leaf' : 'pine',
          ),
        ),
      ];
    }).flat();
  }),
  /** Caramanchão de glicínias: cachos pendurados em um telhadinho de ripas. */
  wisteria: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [w, d] = [10 * s, 7 * s];
    const top = z + 15 * s;
    const clusters: Part[] = [];
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 4; j++) {
        const pa = a - w + 1.5 + (i / 5) * (2 * w - 3);
        const pb = b - d + 1.5 + (j / 3) * (2 * d - 3);
        const drop = (4.5 + noise(i, j, 6) * 4) * s;
        clusters.push({
          solid: column([pa, pb], 0.3, 1.7 * s, top - drop, top),
          material: color ?? 'purple',
          paint: bloom,
        });
      }
    }
    return [
      ...[-1, 1].flatMap((i) =>
        [-1, 1].map((j) => stem(a + i * (w - 1), b + j * (d - 1), z, top, 0.9, 'wood')),
      ),
      ...clusters,
      {
        solid: box([a - w, b - d, top], [a + w, b + d, top + 1.6]),
        material: 'leaf',
        paint: (p, normal, tone) =>
          normal[2] > 0.5 && noise(p[0] / 1.6, p[1] / 1.6, 2) > 0.62
            ? { material: color ?? 'purple', tone: 0 }
            : { tone },
      },
    ];
  }),
  /** Arrozal alagado, com mudas em fileiras. `size` 1 mede 28x20; `color` pinta as plantas. */
  rice_paddy: ground(({ a, b, z, size, color }) => {
    const [w, d] = [14 * size, 10 * size];
    return [
      {
        solid: box([a - w, b - d, z - 1], [a + w, b + d, z + 1.4]),
        material: 'wood',
        isGround: true,
        paint: (p, normal, tone) => {
          const border = Math.min(w - Math.abs(p[0] - a), d - Math.abs(p[1] - b));
          if (normal[2] < 0.5) return { tone };
          if (border < 1.6) return { color: 'greenDark' };
          const inRow = Math.floor(p[1] - b + 60) % 4;
          const inCol = Math.floor(p[0] - a + 60) % 3;
          if (inRow < 2 && inCol < 2) {
            return { material: color ?? 'leaf', tone: inRow === 0 ? 0 : inCol === 0 ? 1 : 2 };
          }
          return { color: noise(p[0] / 3, p[1], 4) > 0.85 ? 'white' : 'skyLight' };
        },
      },
    ];
  }),
  /** Canteiro de fileiras floridas, do tamanho de `size` x 16 pixels de lado. */
  flower_rows: ground(({ a, b, z, size, color }) => {
    const half = 8 * size;
    return [
      {
        solid: box([a - half, b - half, z - 1], [a + half, b + half, z + 1.2]),
        material: color ?? 'purple',
        isGround: true,
        paint: (p, normal, tone) => {
          if (normal[2] < 0.5) return { color: 'greenDark' };
          const row = Math.floor(p[1] - b + 60) % 5;
          if (row > 2) return { color: row === 3 ? 'greenDark' : 'green' };
          const speck = noise(p[0], p[1], 8);
          return speck > 0.86
            ? { color: 'green' }
            : { tone: speck > 0.45 ? 0 : tone === 2 ? 2 : 1 };
        },
      },
    ];
  }),
  /** Crisântemos: três flores redondas de pétalas finas. */
  chrysanthemums: ground(({ a, b, z, size, color }) => {
    const heads: readonly (readonly [number, number, number, MaterialName])[] = [
      [-3, 2.6, 6, color ?? 'yellow'],
      [3, -2.6, 7, 'white'],
      [1.6, 2.4, 4.4, color ?? 'orange'],
    ];
    return [
      oval([a, b, z], [5.4 * size, 5.4 * size, 3 * size], 'pine'),
      ...heads.flatMap(([da, db, up, material]) => {
        const center: Vec = [a + da * size, b + db * size, z + up * size];
        return [
          stem(center[0], center[1], z, center[2], 0.6, 'green'),
          {
            solid: ellipsoid(center, [3 * size, 3 * size, 2.3 * size]),
            material,
            paint: ((p, _, tone) => {
              const angle = Math.atan2(p[1] - center[1], p[0] - center[0]);
              const far = Math.hypot(p[0] - center[0], p[1] - center[1]);
              if (far < 0.9 * size) return { color: 'amber' };
              return { tone: Math.floor(((angle + Math.PI) * 9) / Math.PI) % 2 ? tone : 0 };
            }) satisfies Painter,
          },
        ];
      }),
    ];
  }),
  /** Lótus em flor sobre folhas redondas. */
  lotus: ground(({ a, b, z, size, color }) => [
    ...[
      [-4, 2, 3],
      [3.5, 3.5, 2.6],
      [2.6, -4, 3],
    ].map(([da = 0, db = 0, radius = 1]) =>
      soft({
        solid: column([a + da * size, b + db * size], radius * size, radius * size, z, z + 0.6),
        material: 'green',
      }),
    ),
    ...[0, 1, 2, 3, 4, 5].map((i) => {
      const angle = (i * Math.PI) / 3;
      return oval(
        [a + Math.cos(angle) * 1.6 * size, b + Math.sin(angle) * 1.6 * size, z + 2 * size],
        [1.1 * size, 1.1 * size, 2 * size],
        color ?? 'pink',
      );
    }),
    ball([a, b, z + 2.6 * size], 1.1 * size, 'yellow'),
  ]),
} satisfies Record<string, DetailType>;
