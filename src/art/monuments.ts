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
  stem,
  type DetailContext,
} from './detail-kit';
import { flat, leafy } from './garden';
import { noise } from './noise';
import type { ColorName, MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import { box, column, ellipsoid, hip, taper, type Vec } from './solids';

const TURN = 2 * Math.PI;

/** Bacia redonda com água dentro. */
const basin = (
  a: number,
  b: number,
  radius: number,
  z0: number,
  z1: number,
  material: MaterialName,
  phase = 0,
): Part => ({
  solid: column([a, b], radius * 0.94, radius, z0, z1),
  material,
  paint: (p, normal, tone) => {
    const reach = Math.hypot(p[0] - a, p[1] - b);
    if (normal[2] < 0.5 || reach > radius - 2) return { tone };
    return { color: (reach + 8 - phase) % 4 < 1 ? 'white' : 'skyLight' };
  },
});

/** Pedra com manchas e fendas. */
const rocky: Painter = (p, _, tone) => {
  const [x, y] = onScreen(p, [0, 0, 0]);
  return noise(x / 4, y / 2.5, 13) > 0.8 ? { tone: tone === 2 ? 1 : darker(tone) } : { tone };
};

/** Enfeites grandes: monumentos, fontes e atrações para olhar. */
export const MONUMENTS = {
  /** Piscina de pedra com água quente e uma capivara de molho. */
  hot_spring: {
    ...ground(({ a, b, z, size, color }) => {
      const s = size;
      const r = 12 * s;
      const at = facing([a - 1, b - 1, z], s);
      const head = at(4, 2.4, 6.4);
      return [
        flat({
          solid: column([a, b], r, r, z - 1, z + 0.8),
          material: 'teal',
          paint: (p) => {
            const reach = Math.hypot(p[0] - a, p[1] - b);
            if (noise(p[0] / 4, p[1] / 2, 17) > 0.88) return { color: 'white' };
            return { color: reach > r * 0.62 ? 'tealLight' : 'teal' };
          },
        }),
        ...Array.from({ length: 13 }, (_, i) => {
          const angle = (i / 13) * TURN;
          const stone = (2.6 + noise(i, 8) * 1.4) * s;
          // As pedras do fundo são mais altas.
          const lift = Math.cos(angle) + Math.sin(angle) < -0.6 ? 1.7 : 1;
          return oval(
            [a + Math.cos(angle) * r, b + Math.sin(angle) * r, z + 0.6],
            [stone, stone, stone * lift],
            'gray',
            rocky,
          );
        }),
        // Capivara com uma laranja na cabeça.
        oval(at(-1, 0, 1.4), [5 * s, 4.4 * s, 4 * s], 'wood'),
        oval(head, [2.9 * s, 2.9 * s, 2.9 * s], 'wood', eyes(head, 2.6, 1.6)),
        oval(at(5, 4.6, 6.4), [2 * s, 2 * s, 1.8 * s], 'wood', (p, _, tone) => {
          const [x, y] = onScreen(p, at(5, 4.6, 6.4));
          return Math.abs(y - 0.8) < 0.6 && Math.abs(Math.abs(x) - 1.4) < 0.6
            ? { color: 'ink' }
            : { tone: tone === 2 ? 1 : tone };
        }),
        ball(at(1, 1.6, 9), 0.9 * s, 'wood'),
        ball(at(6.4, 1.6, 9), 0.9 * s, 'wood'),
        ball(at(3.8, 2, 10.6), 1.7 * s, color ?? 'orange'),
        ball(at(4.2, 2, 12.2), 0.7 * s, 'leaf'),
        // Baldinho de madeira.
        { solid: column([a - 10 * s, b + 10 * s], 1.8, 2.4, z, z + 4.6), material: 'wood' },
      ];
    }),
    vent: ({ a, b, z, size }: DetailContext): Vec => [a - 6 * size, b - 2 * size, z + 5],
  },
  /** Labirinto de cercas-vivas, com um chafariz no meio. */
  hedge_maze: ground(({ a, b, z, size, color }) => {
    const plan = [
      '#############',
      '#.....#.....#',
      '#.###.#.###.#',
      '#.#.......#.#',
      '#.#.#####.#.#',
      '#...#...#...#',
      '###.#...#.###',
      '#...#...#...#',
      '#.#.#...#.#.#',
      '#.#.......#.#',
      '#.###.#.###.#',
      '#.....#.....#',
      '#####.#######',
    ];
    // Linhas pares são cercas, finas; as ímpares são caminhos, largos.
    const [thin, wide] = [2.8 * size, 6.6 * size];
    const place = (index: number): number =>
      Math.ceil(index / 2) * thin + Math.floor(index / 2) * wide;
    const start = -place(plan.length) / 2;
    const isWall = (row: number, col: number): boolean => plan[row]?.[col] === '#';
    const hedge = (row: number, col: number, rows: number, cols: number): Part =>
      block(
        [a + start + place(col), b + start + place(row), z],
        [a + start + place(col + cols), b + start + place(row + rows), z + 5.6 * size],
        color ?? 'leaf',
        leafy,
      );
    const parts: Part[] = [
      flat(
        block(
          [a + start, b + start, z - 1],
          [a - start, b - start, z + 0.2],
          'sand',
          (p, _, tone) => ({
            tone: noise(p[0] / 2, p[1] / 2, 6) > 0.86 ? darker(tone) : tone,
          }),
        ),
      ),
    ];
    // Junta quadrados vizinhos em cercas compridas: primeiro deitadas, depois em pé.
    plan.forEach((line, row) => {
      for (const run of line.matchAll(/##+/g)) parts.push(hedge(row, run.index, 1, run[0].length));
      for (let col = 0; col < line.length; col++) {
        if (!isWall(row, col) || isWall(row - 1, col)) continue;
        let rows = 1;
        while (isWall(row + rows, col)) rows++;
        if (rows > 1) parts.push(hedge(row, col, rows, 1));
      }
    });
    const corner = -start - thin / 2;
    return [
      ...parts,
      basin(a, b, 5.6 * size, z, z + 3 * size, 'white'),
      stem(a, b, z, z + 9 * size, 1.4 * size, 'white'),
      basin(a, b, 3 * size, z + 8 * size, z + 10 * size, 'white'),
      ball([a, b, z + 12 * size], 1.8 * size, 'blue'),
      // Bolas podadas nos cantos.
      ...[
        [-corner, -corner],
        [corner, -corner],
        [-corner, corner],
        [corner, corner],
      ].map(([da = 0, db = 0]) =>
        ball([a + da, b + db, z + 7.4 * size], 3 * size, color ?? 'leaf', leafy),
      ),
    ];
  }),
  /** Rochedo com uma queda-d'água que cai em um laguinho. */
  waterfall: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const [w, back] = [21 * s, b - 21 * s];
      const front = b - 3 * s;
      const top = z + 34 * s;
      const cliff = (min: Vec, max: Vec): Part[] => [
        { solid: taper(min, max, 1.6 * s), material: 'gray', paint: rocky },
        {
          solid: box(
            [min[0] + 1, min[1] + 1, max[2] - 1.4 * s],
            [max[0] - 1, max[1] - 1, max[2] + 1],
          ),
          material: 'leaf',
          paint: leafy,
        },
      ];
      const fall: Painter = (p, normal, tone) => {
        if (normal[2] > 0.5) return { color: 'skyLight' };
        const lane = Math.floor(p[0]);
        const flow = (p[2] + phase * 2.5 + noise(lane, 3) * 10) % 10;
        return { color: flow < 3 ? 'white' : flow < 7 || tone === 0 ? 'skyLight' : 'blue' };
      };
      return [
        flat({
          solid: ellipsoid([a, b + 9 * s, z - 1], [w * 0.94, 11.4 * s, 1.8], z - 1),
          material: 'blue',
          paint: (p) => {
            const near = Math.hypot(p[0] - a, (p[1] - front) * 1.3);
            const isFoam = (near + 12 - phase * 1.5) % 6 < 1.2 && near < 17 * s;
            return { color: isFoam ? 'white' : near < 13 * s ? 'skyLight' : 'blue' };
          },
        }),
        ...cliff([a - w, back, z], [a - 6 * s, front - 2, z + 26 * s]),
        ...cliff([a + 5 * s, back, z], [a + w, front - 4, z + 21 * s]),
        ...cliff([a - 9 * s, back, z], [a + 8 * s, front - 5, top]),
        block([a - 5 * s, back + 6, top - 1], [a + 4 * s, front - 3, top + 1.4], 'blue', fall),
        block([a - 5 * s, front - 6, z], [a + 4 * s, front - 1, top + 1], 'blue', fall),
        ...[-5, -2, 1, 4].map((da, i) =>
          ball(
            [a + da * s, front, z + 1 + ((i + phase) % 2) * 0.8],
            (2 + ((i + phase) % 3) * 0.4) * s,
            'white',
          ),
        ),
        // Pedras na beira, pinheiros e uma moita.
        oval([a - 17 * s, b + 14 * s, z], [3.4 * s, 3.4 * s, 3.6 * s], 'gray', rocky),
        oval([a + 17 * s, b + 5 * s, z], [3 * s, 3 * s, 3.4 * s], 'gray', rocky),
        oval([a + 10 * s, b + 18 * s, z], [2.8 * s, 2.8 * s, 2.4 * s], 'gray', rocky),
        ...[
          [-15, -13, 26, 1],
          [14, -13, 21, 1.15],
        ].flatMap(([da = 0, db = 0, up = 0, scale = 1]) => [
          stem(a + da * s, b + db * s, z + up * s, z + (up + 4) * s, 1.1, 'wood'),
          ...[0, 1, 2].map((i): Part => ({
            solid: column(
              [a + da * s, b + db * s],
              (5 - i * 1.1) * scale * s,
              (1.5 - i * 0.6) * scale * s,
              z + (up + 3 + i * 4 * scale) * s,
              z + (up + 3 + (i * 4 + 6) * scale) * s,
            ),
            material: color ?? 'leaf',
          })),
        ]),
      ];
    }),
  ),
  /** Pedaço de terra que flutua, com árvore, casinha e uma queda-d'água. */
  floating_island: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      // Sobe e desce uma vez por volta: 0, 1, 2, 1.
      const lift = (2 - Math.abs(phase - 2)) * 0.8;
      const land = z + 32 * s + lift;
      const r = 17 * s;
      const fall: Painter = (p) => ({
        color:
          (p[2] - p[1] + phase * 2.5 + 200 + Math.floor(p[0]) * 3) % 10 < 4 ? 'white' : 'skyLight',
      });
      return [
        {
          solid: column([a, b], 1.5 * s, 9 * s, land - 24 * s, land - 13 * s),
          material: 'gray',
          paint: rocky,
        },
        {
          solid: column([a, b], 9 * s, r - 1, land - 13 * s, land - 3 * s),
          material: 'wood',
          paint: rocky,
        },
        {
          solid: column([a - 7 * s, b + 5 * s], 0.6, 4 * s, land - 19 * s, land - 8 * s),
          material: 'gray',
        },
        {
          solid: column([a + 8 * s, b - 4 * s], 0.6, 4 * s, land - 18 * s, land - 8 * s),
          material: 'gray',
        },
        {
          solid: column([a, b], r - 1, r, land - 3 * s, land),
          material: 'leaf',
          paint: leafy,
        },
        // Riacho que nasce no meio e cai pela beira.
        flat(
          block(
            [a - 1.6 * s, b - 2 * s, land - 1],
            [a + 1.6 * s, b + r - 1, land + 0.4],
            'blue',
            fall,
          ),
        ),
        block(
          [a - 1.6 * s, b + r - 2, land - 22 * s],
          [a + 1.6 * s, b + r + 0.6, land + 0.4],
          'blue',
          fall,
        ),
        flat(
          oval([a, b - 3 * s, land], [4 * s, 3 * s, 0.6], 'blue', () => ({ color: 'skyLight' })),
        ),
        // Casinha.
        block(
          [a + 5 * s, b - 6 * s, land],
          [a + 12 * s, b + 1 * s, land + 6 * s],
          'white',
          (p, normal, tone) =>
            normal[1] > 0.5 && Math.abs(p[0] - a - 8.5 * s) < 1.5 && p[2] < land + 4
              ? { color: 'woodDark' }
              : normal[0] > 0.5 && Math.hypot(p[1] - b + 2.5 * s, p[2] - land - 3 * s) < 1.6
                ? { color: 'blue', glow: 'yellowLight' }
                : { tone },
        ),
        {
          solid: hip([a + 4 * s, b - 7 * s, land + 6 * s], [a + 13 * s, b + 2 * s, land + 12 * s]),
          material: color ?? 'red',
        },
        // Árvore grande e pinheirinho.
        stem(a - 7 * s, b - 5 * s, land, land + 8 * s, 1.6 * s, 'wood'),
        ball([a - 7 * s, b - 5 * s, land + 12 * s], 6 * s, 'leaf', leafy),
        ball([a - 5 * s, b - 6 * s, land + 17 * s], 4.4 * s, 'leaf', leafy),
        ball([a - 9 * s, b + 7 * s, land + 0.6], 2 * s, 'pink'),
        ball([a - 5 * s, b + 10 * s, land + 0.6], 1.7 * s, 'yellow'),
        // Cristais no chão, que seguram a ilha no ar.
        ...[
          [-9, 6, 1],
          [8, 10, 0.8],
          [11, -8, 0.9],
        ].map(([da = 0, db = 0, scale = 1]): Part => ({
          solid: column([a + da * s, b + db * s], 2.4 * scale * s, 0.3, z, z + 10 * scale * s),
          material: 'teal',
          paint: (_, __, tone) => ({ tone, glow: 'tealLight' }),
        })),
      ];
    }),
  ),
  /** Bateria de foguetes, com três estouros coloridos no céu. */
  fireworks: animated(
    ground(({ a, b, z, size, phase }) => {
      const s = size;
      const at = facing([a, b, z], s);
      const burst = (
        x: number,
        up: number,
        reach: number,
        material: MaterialName,
        glow: ColorName,
        shift: number,
      ): Part[] => {
        const step = (phase + shift) % PHASES;
        const shine: Painter = (_, __, tone) => ({ tone: tone === 2 ? 1 : 0, glow });
        const spark = (center: Vec, radius: number): Part =>
          ball(center, radius * s, material, shine);
        if (step === 0) {
          // Ainda subindo, com um rastro.
          return [
            ...rod(at(x * 0.7, 0, up * 0.45), at(x * 0.85, 0, up * 0.75), 0.6, 'orange', 1.1),
            ball(at(x * 0.86, 0, up * 0.78), 1.7 * s, 'white', shine),
          ];
        }
        const open = [0, 0.5, 1, 1.12][step] ?? 1;
        const rays = 12;
        return [
          ...(step < 3 ? [ball(at(x, 0, up), 1.8 * s, 'white', shine)] : []),
          ...Array.from({ length: rays }, (_, i) => {
            const angle = (i / rays) * TURN;
            const drop = step === 3 ? 3 : 0;
            const spot = (far: number): Vec =>
              at(
                x + Math.cos(angle) * reach * far,
                0,
                up + Math.sin(angle) * reach * far - drop * far,
              );
            const [tip, tail] = [spot(open), spot(open * 0.62)];
            return step === 3
              ? [spark(tip, 0.9)]
              : [
                  spark(tip, i % 2 === 0 ? 1.6 : 1.2),
                  ...rod(tail, tip, 0.5, material).map((part): Part => ({ ...part, paint: shine })),
                ];
          }).flat(),
        ];
      };
      return [
        block(
          [a - 13 * s, b - 8 * s, z],
          [a + 13 * s, b + 8 * s, z + 3 * s],
          'wood',
          (p, _, tone) => (p[0] % 5 < 1 ? { tone: darker(tone) } : { tone }),
        ),
        ...[-9, -3, 3, 9].flatMap((da, i) =>
          [-4, 4].map((db): Part => ({
            solid: column(
              [a + da * s, b + db * s],
              2.3 * s,
              2.3 * s,
              z + 3 * s,
              z + (10 + (i % 2) * 3) * s,
            ),
            material:
              (['red', 'blue', 'yellow', 'purple'] as const)[(i + (db > 0 ? 1 : 0)) % 4] ?? 'red',
            paint: (p, normal, tone) =>
              normal[2] > 0.5
                ? { color: 'ink' }
                : (p[2] - z) % 5 < 1.6
                  ? { material: 'white', tone }
                  : { tone },
          })),
        ),
        // Foguete esperando a vez, no suporte.
        ...rod([a + 17 * s, b - 6 * s, z], [a + 17 * s, b - 6 * s, z + 16 * s], 0.5, 'wood'),
        stem(a + 17 * s, b - 5 * s, z + 8 * s, z + 17 * s, 1.9 * s, 'red'),
        {
          solid: column([a + 17 * s, b - 5 * s], 2.6 * s, 0.3, z + 17 * s, z + 22 * s),
          material: 'yellow',
        },
        ...burst(-20, 46, 17, 'pink', 'pinkLight', 0),
        ...burst(21, 52, 16, 'teal', 'tealLight', 2),
        ...burst(0, 76, 21, 'yellow', 'yellowLight', 1),
      ];
    }),
  ),
};
