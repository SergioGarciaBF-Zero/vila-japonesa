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
  type DetailContext,
} from './detail-kit';
import { flat, leafy } from './garden';
import { noise } from './noise';
import type { ColorName, MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import { box, column, disc, ellipsoid, hip, taper, type Vec } from './solids';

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
  /** Coreto redondo com telhado listrado e luzinhas. */
  bandstand: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [r, floor, eave] = [16 * s, z + 5 * s, z + 24 * s];
    const around = (count: number, radius: number, shift = 0): [number, number][] =>
      Array.from({ length: count }, (_, i) => {
        const angle = ((i + shift) / count) * TURN;
        return [a + Math.cos(angle) * radius, b + Math.sin(angle) * radius];
      });
    return [
      {
        solid: column([a, b], r + 1, r + 1, z, floor),
        material: 'white',
        paint: (p, normal, tone) =>
          normal[2] > 0.5
            ? { color: p[0] % 4 < 1 ? 'tan' : 'cream' }
            : (p[2] - z) % 2.4 < 0.8
              ? { tone: darker(tone) }
              : { tone },
      },
      // Degraus na frente.
      block([a - 5 * s, b + r - 1, z], [a + 5 * s, b + r + 5 * s, z + 1.7 * s], 'white'),
      block([a - 5 * s, b + r - 1, z], [a + 5 * s, b + r + 2.6 * s, z + 3.4 * s], 'white'),
      ...around(8, r - 1, 0.5).flatMap(([pa, pb], i) => [
        stem(pa, pb, floor, eave, 1.1 * s, 'white'),
        ball([pa, pb, eave - 1.6 * s], 1.4 * s, i % 2 === 0 ? 'yellow' : 'red', (_, __, tone) => ({
          tone,
          glow: 'yellowLight',
        })),
      ]),
      // Guarda-corpo, menos na entrada.
      {
        solid: column([a, b], r - 0.6, r - 0.6, floor + 3 * s, floor + 6.4 * s),
        material: 'white',
        paint: (p, normal, tone) => {
          if (normal[2] > 0.5) return null;
          if (Math.abs(p[0] - a) < 6 * s && p[1] > b) return null;
          const v = p[2] - floor - 3 * s;
          const u = Math.atan2(p[1] - b, p[0] - a) * r;
          return v > 2.4 * s || v < 0.9 || ((u % 3) + 3) % 3 < 1.2 ? { tone } : null;
        },
      },
      stem(a, b, floor, floor + 6 * s, 0.6, 'dark'),
      block([a - 3 * s, b - 1, floor + 6 * s], [a + 3 * s, b + 1, floor + 9 * s], 'wood'),
      { solid: column([a, b], r + 2.4, r + 2.4, eave, eave + 2.4 * s), material: 'yellow' },
      {
        solid: column([a, b], r + 2, 2.4 * s, eave + 2.4 * s, eave + 13 * s),
        material: color ?? 'red',
        paint: segments(a, b, 16),
      },
      stem(a, b, eave + 12 * s, eave + 16 * s, 2.6 * s, 'white'),
      {
        solid: column([a, b], 3.4 * s, 0.4, eave + 16 * s, eave + 20 * s),
        material: color ?? 'red',
      },
      ball([a, b, eave + 21 * s], 1.4 * s, 'yellow'),
    ];
  }),
  anchor: ground(({ a, b, z, size, color }) => {
    const s = size;
    const metal = color ?? 'yellow';
    const base = z + 4 * s;
    const at = facing([a, b, base], s);
    return [
      { solid: column([a, b], 6.6 * s, 5.4 * s, z, base), material: 'gray', paint: rocky },
      ...rod(at(0, 0, 1), at(0, 0, 19), 1.2 * s, metal),
      ...rod(at(-6, 0, 16), at(6, 0, 16), 1 * s, metal),
      ball(at(-6.6, 0, 16), 1.5 * s, metal),
      ball(at(6.6, 0, 16), 1.5 * s, metal),
      // Argola no alto.
      ...Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * TURN;
        return ball(at(Math.cos(angle) * 3, 0, 22 + Math.sin(angle) * 2.4), 0.8 * s, metal);
      }),
      // Braços curvos com pontas.
      ...Array.from({ length: 17 }, (_, i) => {
        const angle = Math.PI * (1.06 + (i / 16) * 0.88);
        return ball(
          at(Math.cos(angle) * 10.5, 0, 10 + Math.sin(angle) * 8.6),
          (1.3 + (Math.abs(i - 8) < 3 ? 0.4 : 0)) * s,
          metal,
        );
      }),
      ...[-1, 1].flatMap((side) => [
        ...rod(at(side * 10.4, 0, 8), at(side * 9.4, 0, 12.6), 1.9 * s, metal, 0.6),
        ...rod(at(side * 10.4, 0, 8.4), at(side * 6.4, 0, 9.6), 1.1 * s, metal, 0.5),
      ]),
      // Corda enrolada no cabo.
      ...Array.from({ length: 14 }, (_, i) =>
        ball(
          at(Math.sin(i * 0.9) * 2.4, 0.4 + Math.cos(i * 0.9), 5 + i * 0.7),
          0.8 * s,
          'white',
          (_, __, tone) => ({ color: tone === 2 ? 'tan' : 'creamLight' }),
        ),
      ),
    ];
  }),
  /** Dois golfinhos saltando de uma bacia, com jatos de água. */
  dolphin_fountain: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const water = z + 5 * s;
      const at = facing([a, b, water], s);
      const skin = color ?? 'blue';
      const dolphin = (side: 1 | -1, front: number, lift: number): Part[] => {
        // O corpo é um arco: sai da água perto do meio e mergulha para fora.
        const spot = (t: number): Vec => {
          const angle = Math.PI * (0.08 + t * 0.84);
          return at(side * (10.6 - Math.cos(angle) * 8), front, lift + Math.sin(angle) * 14);
        };
        const fat = (t: number): number =>
          0.7 + 2.7 * Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.7;
        const eye = spot(0.84);
        const fin = 'teal';
        return [
          ...Array.from({ length: 19 }, (_, i) => {
            const t = i / 18;
            const center = spot(t);
            return ball(center, fat(t * 0.86) * s, skin, (p, _, tone) => {
              const [x, y] = onScreen(p, at(side * 10.6, front, lift));
              return Math.hypot(x, y * 0.6) < 6.6 * s && t > 0.25 && t < 0.95
                ? { color: tone === 2 ? 'mist' : 'white' }
                : { tone };
            });
          }),
          ball([eye[0] + 2.2 * s, eye[1] + 2.2 * s, eye[2] + 2.4 * s], 0.7 * s, 'dark', () => ({
            color: 'ink',
          })),
          ...rod(spot(0.94), spot(1.12), 1.1 * s, skin, 0.7),
          ...rod(spot(0.5), at(side * 7.4, front, lift + 20), 1.6 * s, fin, 0.5),
          ...rod(
            at(side * 13, front + 2.6, lift + 11),
            at(side * 10, front + 3.6, lift + 7),
            1.4 * s,
            fin,
            0.6,
          ),
        ];
      };
      const jet = 13 + ([0, 2, 3, 1][phase % PHASES] ?? 0);
      return [
        basin(a, b, 14.6 * s, z, water, 'white', phase),
        stem(a, b, z, water + 2 * s, 3 * s, 'white'),
        { solid: column([a, b], 1.8 * s, 0.6, water, water + jet * s), material: 'blue' },
        ...[0, 1, 2, 3, 4, 5].map((i) => {
          const angle = ((i + phase / PHASES) / 6) * TURN;
          return ball(
            [a + Math.cos(angle) * 2.4 * s, b + Math.sin(angle) * 2.4 * s, water + (jet - 1) * s],
            1.1 * s,
            'white',
          );
        }),
        ...dolphin(-1, -1, 0),
        ...dolphin(1, 2, 0),
        ...[-17, 17].map((x) => ball(at(x * 0.98, x < 0 ? -1 : 2, 0.6), 1.7 * s, 'white')),
      ];
    }),
  ),
  /** Tabuleiro gigante, com peças claras e escuras. */
  chess_board: ground(({ a, b, z, size, color }) => {
    const s = size;
    const cell = 5.2 * s;
    const half = cell * 4;
    const top = z + 2.4;
    const crown = (
      kind: string,
      pa: number,
      pb: number,
      up: number,
      tint: MaterialName,
    ): Part[] => {
      switch (kind) {
        case 'rook':
          return [
            stem(pa, pb, up, up + 2.6 * s, 2.3 * s, tint),
            ...[-1, 1].flatMap((da) =>
              [-1, 1].map((db) =>
                block(
                  [pa + da * 1.3 * s - 0.7, pb + db * 1.3 * s - 0.7, up + 2.6 * s],
                  [pa + da * 1.3 * s + 0.7, pb + db * 1.3 * s + 0.7, up + 4 * s],
                  tint,
                ),
              ),
            ),
          ];
        case 'knight':
          return [
            ...rod([pa, pb, up], [pa, pb - 0.6, up + 3.4 * s], 1.8 * s, tint, 1.6 * s),
            ...rod(
              [pa, pb, up + 3.6 * s],
              [pa, pb + 3.4 * s, up + 2.4 * s],
              1.5 * s,
              tint,
              1.1 * s,
            ),
            ...rod([pa, pb - 1, up + 4 * s], [pa, pb - 1, up + 6 * s], 0.8 * s, tint, 0.4),
          ];
        case 'king':
          return [
            { solid: column([pa, pb], 1.6 * s, 2.6 * s, up, up + 4 * s), material: tint },
            stem(pa, pb, up + 4 * s, up + 8 * s, 0.7, 'yellow'),
            block([pa - 1.6, pb - 0.6, up + 5.4 * s], [pa + 1.6, pb + 0.6, up + 6.6 * s], 'yellow'),
          ];
        case 'queen':
          return [
            { solid: column([pa, pb], 1.4 * s, 2.7 * s, up, up + 3.6 * s), material: tint },
            ball([pa, pb, up + 4.4 * s], 1.4 * s, 'yellow'),
          ];
        default:
          return [ball([pa, pb, up + 1.4 * s], 2 * s, tint)];
      }
    };
    const piece = (kind: string, col: number, row: number, tint: MaterialName): Part[] => {
      const [pa, pb] = [a - half + (col + 0.5) * cell, b - half + (row + 0.5) * cell];
      const tall = kind === 'pawn' ? 4 : kind === 'king' || kind === 'queen' ? 9 : 6;
      return [
        stem(pa, pb, top, top + 1.4 * s, 2.5 * s, tint),
        {
          solid: column([pa, pb], 2 * s, 1.1 * s, top + 1.4 * s, top + tall * s),
          material: tint,
        },
        ...crown(kind, pa, pb, top + tall * s, tint),
      ];
    };
    const dark = color ?? 'purple';
    return [
      block(
        [a - half - 1.6, b - half - 1.6, z - 1],
        [a + half + 1.6, b + half + 1.6, top],
        'wood',
        (p, normal, tone) => {
          const [col, row] = [
            Math.floor((p[0] - a + half) / cell),
            Math.floor((p[1] - b + half) / cell),
          ];
          const isInside = Math.min(col, row) >= 0 && Math.max(col, row) < 8;
          if (normal[2] < 0.5 || !isInside) return { tone };
          return (col + row) % 2 === 0
            ? { material: 'cream', tone: tone === 0 ? 0 : 1 }
            : { color: tone === 0 ? 'steel' : 'slate' };
        },
      ),
      ...piece('rook', 0, 0, dark),
      ...piece('king', 3, 0, dark),
      ...piece('queen', 5, 1, dark),
      ...piece('pawn', 1, 2, dark),
      ...piece('pawn', 6, 2, dark),
      ...piece('knight', 0, 4, dark),
      ...piece('pawn', 4, 4, 'white'),
      ...piece('knight', 7, 4, 'white'),
      ...piece('pawn', 2, 5, 'white'),
      ...piece('queen', 2, 7, 'white'),
      ...piece('king', 5, 7, 'white'),
      ...piece('rook', 7, 7, 'white'),
    ];
  }),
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
  /** Rosto comprido de pedra, com musgo. */
  stone_face: ground(({ a, b, z, size, color }) => {
    const s = size;
    const stone = color ?? 'gray';
    const at = facing([a, b, z], s);
    const face = at(0, 4, 15);
    // Olhos fundos e boca reta, sempre virados para quem olha.
    const features: Painter = (p, normal, tone) => {
      const [x, y] = onScreen(p, face);
      if (Math.abs(Math.abs(x) - 4 * s) < 1.7 * s && Math.abs(y - 1.6 * s) < 1.3 * s) {
        return { color: 'ink' };
      }
      if (Math.abs(x) < 3.6 * s && Math.abs(y + 9.4 * s) < 0.7) return { color: 'ink' };
      return rocky(p, normal, tone);
    };
    return [
      {
        solid: column([a, b], 6 * s, 5 * s, z, z + 8 * s),
        material: stone,
        paint: features,
      },
      oval([a, b, z + 15 * s], [5.8 * s, 5.8 * s, 13 * s], stone, features),
      // Testa, nariz comprido, lábios e orelhas.
      ...rod(at(-6.4, 3, 19), at(6.4, 3, 19), 1.7 * s, stone),
      ...rod(at(0, 4, 18.4), at(0, 5.4, 12), 1.3 * s, stone, 1.9 * s),
      ...rod(at(-3, 4.4, 8.8), at(3, 4.4, 8.8), 1 * s, stone),
      ...rod(at(-3, 4.4, 6.2), at(3, 4.4, 6.2), 1 * s, stone),
      ...[-1, 1].flatMap((side) => rod(at(side * 8, 0, 12), at(side * 8, 0, 18.4), 1.1 * s, stone)),
      // Musgo e mato.
      oval([a - 1, b - 1, z + 26.4 * s], [3.8 * s, 3.8 * s, 2 * s], 'leaf', leafy),
      oval(at(-7, 4, 0.6), [2.2, 2.2, 2.6], 'leaf'),
      oval(at(8, 2, 0.6), [2, 2, 2.4], 'leaf'),
    ];
  }),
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
  /** Caixa de música aberta, com a bailarina rodando. */
  music_box: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const wood = color ?? 'purple';
      const [r, top] = [11 * s, z + 10 * s];
      const at = facing([a, b, top], s);
      const angle = (phase / PHASES) * TURN;
      const head = at(0, 0, 17.6);
      const arm = (turn: number): Part[] => {
        const [x, front] = [Math.cos(angle + turn) * 5, Math.sin(angle + turn) * 1.6];
        return [
          ...rod(at(0, 0, 13.6), at(x, front, 15), 0.7, 'cream'),
          ...rod(at(x, front, 15), at(x * 0.4, front * 0.4, 21.4), 0.7, 'cream'),
        ];
      };
      return [
        block([a - r, b - r, z], [a + r, b + r, top], wood, (p, normal, tone) => {
          const u = Math.abs(normal[1] > 0.5 ? p[0] - a : p[1] - b) / s;
          const v = (p[2] - z) / s;
          if (normal[2] > 0.5) {
            const border = r - Math.max(Math.abs(p[0] - a), Math.abs(p[1] - b));
            return border < 1.6 ? { color: 'yellow' } : { color: 'pinkLight' };
          }
          if (v < 1.4 || v > 8.6 || u > 9.8) return { material: 'yellow', tone };
          // Losango dourado no meio de cada face.
          return u / 1.4 + Math.abs(v - 5) < 3 ? { material: 'yellow', tone } : { tone };
        }),
        // Tampa aberta para trás, com espelho.
        block(
          [a - r, b - r - 1, top],
          [a + r, b - r + 1, top + 15 * s],
          wood,
          (p, normal, tone) => {
            const border = Math.min(r - Math.abs(p[0] - a), top + 15 * s - p[2]);
            if (normal[1] < 0.5 || border < 1.8) return { tone };
            return { color: (p[0] + p[2]) % 11 < 3 ? 'white' : 'skyLight' };
          },
        ),
        // Manivela.
        ...rod([a + r, b + 2, z + 5 * s], [a + r + 2.6, b + 2, z + 5 * s], 0.8, 'yellow'),
        ...rod([a + r + 2.6, b + 2, z + 5 * s], [a + r + 2.6, b + 2, z + 9 * s], 0.8, 'yellow'),
        stem(a, b, top, top + 1.4, 4 * s, 'yellow'),
        ...rod(at(0, 0, 1), at(0, 0, 8.4), 0.9, 'cream'),
        ...rod(at(Math.cos(angle) * 1, 0, 8), at(Math.cos(angle) * 4.4, 0.6, 4.6), 0.8, 'cream'),
        {
          solid: column([a, b], 6 * s, 2 * s, top + 8 * s, top + 10.6 * s),
          material: 'pink',
          paint: segments(a, b, 12, phase / PHASES / 3),
        },
        { solid: column([a, b], 1.6 * s, 2 * s, top + 10 * s, top + 14.4 * s), material: 'pink' },
        ...arm(0),
        ...arm(Math.PI),
        ball(head, 2.4 * s, 'cream', eyes(head, 1.4, 0)),
        oval(at(0, -0.8, 18.6), [2.4 * s, 2.4 * s, 2 * s], 'wood'),
        ball(at(0, -0.6, 21), 1.3 * s, 'wood'),
      ];
    }),
  ),
  /** Esqueleto de baleia na areia. */
  whale_bones: ground(({ a, b, z, size }) => {
    const s = size;
    const ribs = [-20, -14.5, -9, -3.5, 2];
    const spine = (da: number): number => z + (16 - ((da + 4) / 9) ** 2 * 1.2) * s;
    const skull: Vec = [a + 17 * s, b, z + 8 * s];
    return [
      ...rod([a - 29 * s, b, z + 6 * s], [a - 20 * s, b, spine(-20)], 1 * s, 'white', 1.7 * s),
      ...rod([a - 20 * s, b, spine(-20)], [a - 4 * s, b, spine(-4)], 1.8 * s, 'white'),
      ...rod([a - 4 * s, b, spine(-4)], [a + 10 * s, b, spine(10)], 1.8 * s, 'white'),
      // Nadadeira da cauda.
      ...rod([a - 28 * s, b, z + 6 * s], [a - 30 * s, b - 6 * s, z + 9 * s], 1.7 * s, 'white', 0.8),
      ...rod([a - 28 * s, b, z + 6 * s], [a - 30 * s, b + 6 * s, z + 9 * s], 1.7 * s, 'white', 0.8),
      ...ribs.flatMap((da, i) => {
        const wide = ([6, 8.6, 10, 10, 8.6][i] ?? 8) * s;
        const top = spine(da);
        return [-1, 1].flatMap((side) =>
          Array.from({ length: 9 }, (_, k) => {
            const angle = (k / 8) * Math.PI * 0.62;
            return ball(
              [
                a + da * s,
                b + side * Math.sin(angle) * wide,
                z + (top - z) * (1 - (k / 8) ** 1.5) + 0.4,
              ],
              (1.3 - k * 0.06) * s,
              'white',
            );
          }),
        );
      }),
      // Crânio, mandíbula e dentes.
      ...rod(
        [skull[0] + 4 * s, b, z + 7.4 * s],
        [skull[0] + 13 * s, b, z + 5.4 * s],
        4 * s,
        'white',
        2 * s,
      ),
      oval(skull, [8.4 * s, 7 * s, 6.6 * s], 'white', (p, normal, tone) => {
        const eye = Math.hypot(p[0] - skull[0] - 1 * s, p[2] - skull[2] - 1.4 * s);
        if (normal[1] > 0 && eye < 2.2 * s) return { color: eye < 1.7 * s ? 'ink' : 'slate' };
        return { tone };
      }),
      ...rod(
        [skull[0] - 4 * s, b + 5 * s, z + 2 * s],
        [skull[0] + 10 * s, b + 3 * s, z + 2 * s],
        1.5 * s,
        'white',
      ),
      ...[0, 1, 2, 3].map((i): Part => ({
        solid: column(
          [skull[0] + (i * 2.6 - 0.6) * s, b + (5 - i * 0.4) * s],
          0.3,
          0.9 * s,
          z + 2.4 * s,
          z + 5 * s,
        ),
        material: 'white',
      })),
      // Areia acumulada e uma estrela-do-mar.
      flat(oval([a - 9 * s, b, z], [15 * s, 7 * s, 1.6], 'sand')),
      ...[0, 1, 2, 3, 4].map((i) => {
        const angle = (i / 5) * TURN;
        return ball(
          [a + 2 * s + Math.cos(angle) * 1.8, b + 12 * s + Math.sin(angle) * 1.8, z + 0.6],
          1,
          'red',
        );
      }),
    ];
  }),
  /** Estátua dourada de capa ao vento, erguendo uma estrela. */
  hero_statue: ground(({ a, b, z, size, color }) => {
    const s = size;
    const metal = color ?? 'yellow';
    const top = z + 14 * s;
    const at = facing([a, b, top], s);
    const head = at(0, 0, 19.4);
    const star = at(10.4, 0.6, 30);
    return [
      block([a - 10 * s, b - 10 * s, z], [a + 10 * s, b + 10 * s, z + 3 * s], 'white'),
      block(
        [a - 7.6 * s, b - 7.6 * s, z + 3 * s],
        [a + 7.6 * s, b + 7.6 * s, top],
        'white',
        (p, normal, tone) => {
          const u = Math.abs(normal[1] > 0.5 ? p[0] - a : p[1] - b);
          const v = p[2] - z - 8 * s;
          if (normal[2] > 0.5 || u > 4.6 * s || Math.abs(v) > 2.4 * s) return { tone };
          return Math.abs(v) < 0.7 && u < 3.4 * s
            ? { color: 'woodDark' }
            : { material: 'yellow', tone };
        },
      ),
      ...rod(at(-2.6, 0.6, 0.8), at(-1.4, 0, 8), 1.7 * s, metal),
      ...rod(at(2.8, 0.6, 0.8), at(1.4, 0, 8), 1.7 * s, metal),
      { solid: column([a, b], 2.3 * s, 3.5 * s, top + 7.4 * s, top + 15.6 * s), material: metal },
      stem(a, b, top + 7.6 * s, top + 9 * s, 2.7 * s, 'white'),
      // Capa soprada para o lado.
      ...Array.from({ length: 6 }, (_, i) =>
        oval(
          at(-2.4 - i * 1.5, -2.2, 14.4 - i * 2),
          [(2 + i * 0.32) * s, (2 + i * 0.32) * s, 2.6 * s],
          'red',
        ),
      ),
      ...rod(at(4, 0, 14.4), at(9.6, 0.4, 25), 1.4 * s, metal),
      ...rod(at(-4, 0, 14.4), at(-6.6, 1, 9.6), 1.4 * s, metal),
      ...rod(at(-6.6, 1, 9.6), at(-3, 1.6, 8.6), 1.3 * s, metal),
      ball(head, 2.9 * s, metal, eyes(head, 1.7, 0.2)),
      oval(at(0, -0.8, 21), [2.7 * s, 2.7 * s, 1.8 * s], metal),
      // Estrela de cinco pontas.
      ball(star, 1.9 * s, 'white', (_, __, tone) => ({ tone, glow: 'yellowLight' })),
      ...[0, 1, 2, 3, 4].flatMap((i) => {
        const angle = Math.PI / 2 + (i / 5) * TURN;
        const tip = at(10.4 + Math.cos(angle) * 5, 0.6, 30 + Math.sin(angle) * 4.4);
        return rod(star, tip, 1.5 * s, 'white', 0.4).map((part): Part => ({
          ...part,
          paint: (_, __, tone) => ({ tone, glow: 'yellowLight' }),
        }));
      }),
    ];
  }),
  /** Canteiro redondo que é um relógio, com ponteiros de madeira. */
  flower_clock: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [r, top] = [20 * s, z + 5 * s];
    const petals: readonly MaterialName[] = [color ?? 'red', 'yellow', 'pink', 'white'];
    // O 12 fica no alto da tela: ao longo da diagonal, para trás.
    const spot = (hour: number, reach: number): [number, number] => {
      const angle = (hour / 12) * TURN;
      const [right, back] = [Math.sin(angle) * reach, Math.cos(angle) * reach];
      return [a + (right - back) * Math.SQRT1_2, b + (-right - back) * Math.SQRT1_2];
    };
    const hand = (hour: number, reach: number, width: number): Part[] => {
      const [ha, hb] = spot(hour, reach);
      return rod([a, b, top + 1.4], [ha, hb, top + 1.4], width, 'white', width * 0.7).map(
        (part): Part => ({ ...part, paint: () => ({ color: 'white' }) }),
      );
    };
    return [
      {
        solid: column([a, b], r + 2, r, z, top),
        material: 'white',
        paint: (p, normal, tone) => {
          if (normal[2] < 0.9) return { tone };
          const reach = Math.hypot(p[0] - a, p[1] - b) / s;
          if (reach > 18.6) return { tone: 0 };
          const seed = noise(p[0] / 1.5, p[1] / 1.5, 21);
          if (reach > 11.6) return { color: seed > 0.75 ? 'greenDark' : 'green' };
          if (reach > 10.4) return { color: 'cream' };
          // Miolo de violetas, escuro para os ponteiros aparecerem.
          return { color: seed > 0.86 ? 'purpleLight' : 'purple' };
        },
      },
      ...Array.from({ length: 12 }, (_, hour) => {
        const [pa, pb] = spot(hour, 15 * s);
        const isMain = hour % 3 === 0;
        return [
          ball([pa, pb, top], (isMain ? 3 : 2) * s, petals[isMain ? 0 : 1] ?? 'red'),
          ball([pa, pb, top + (isMain ? 2.6 : 1.8) * s], 1.1 * s, isMain ? 'yellow' : 'white'),
        ];
      }).flat(),
      ...hand(10.15, 7.6 * s, 1.5 * s),
      ...hand(2, 11.4 * s, 1.3 * s),
      ball([a, b, top + 3], 2 * s, 'yellow'),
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
  /** Arco de entrada com colunas, bandeiras e uma estrela no alto. */
  city_arch: ground(({ a, b, z, size, color }) => {
    const s = size;
    const [w, d, hole] = [21 * s, 6 * s, 9.4 * s];
    const [spring, top] = [z + 17 * s, z + 33 * s];
    const steps = 9;
    const stone: Painter = (p, normal, tone) => {
      if (normal[2] > 0.5) return { tone };
      const v = p[2] - z;
      return v % 5 < 0.9 ? { tone: darker(tone) } : { tone };
    };
    return [
      flat(
        block([a - hole, 1, z - 0.6], [a + hole, b * 2 - 1, z + 0.2], 'cream', (p) => ({
          color: p[1] % 5 < 1 || p[0] % 5 < 1 ? 'tan' : 'cream',
        })),
      ),
      block([a - w, b - d, z], [a - hole, b + d, top - 6 * s], 'cream', stone),
      block([a + hole, b - d, z], [a + w, b + d, top - 6 * s], 'cream', stone),
      // A curva do arco, em fatias.
      ...Array.from({ length: steps }, (_, i) => {
        const from = -hole + (i * 2 * hole) / steps;
        const middle = from + hole / steps;
        const rise = Math.sqrt(Math.max(0, hole ** 2 - middle ** 2));
        return block(
          [a + from, b - d, spring + rise],
          [a + from + (2 * hole) / steps, b + d, top - 6 * s],
          'cream',
          stone,
        );
      }),
      block([a - w - 1.4, b - d - 1.4, z], [a - hole + 1, b + d + 1.4, z + 3 * s], 'white'),
      block([a + hole - 1, b - d - 1.4, z], [a + w + 1.4, b + d + 1.4, z + 3 * s], 'white'),
      block(
        [a - w - 1.4, b - d - 1.4, top - 6 * s],
        [a + w + 1.4, b + d + 1.4, top - 3.6 * s],
        'white',
      ),
      block(
        [a - w, b - d, top - 3.6 * s],
        [a + w, b + d, top + 2 * s],
        'cream',
        (p, normal, tone) =>
          normal[1] > 0.5 &&
          Math.abs(p[2] - top + 0.8 * s) < 1.4 &&
          Math.floor(p[0]) % 3 !== 0 &&
          Math.abs(p[0] - a) < 15 * s
            ? { color: 'woodDark' }
            : { tone },
      ),
      block([a - w - 1, b - d - 1, top + 2 * s], [a + w + 1, b + d + 1, top + 4 * s], 'white'),
      // Estandartes nas duas colunas.
      ...[-1, 1].map((side) =>
        block(
          [a + side * 15.2 * s - 3 * s, b + d, z + 8 * s],
          [a + side * 15.2 * s + 3 * s, b + d + 1, z + 24 * s],
          color ?? 'red',
          (p, _, tone) => {
            const u = Math.abs(p[0] - a - side * 15.2 * s) / s;
            const v = (p[2] - z) / s;
            if (v < 11 && v - 8 < 3 - u) return null;
            return Math.hypot(u, v - 18) < 1.8 || u > 2.3 ? { material: 'yellow', tone } : { tone };
          },
        ),
      ),
      stem(a, b, top + 4 * s, top + 7 * s, 3 * s, 'white'),
      ball([a, b, top + 11 * s], 4 * s, 'yellow'),
      ...[0, 1, 2, 3, 4].flatMap((i) => {
        const angle = Math.PI / 2 + (i / 5) * TURN;
        const at = facing([a, b, top + 11 * s], s);
        return rod(
          at(0, 0, 0),
          at(Math.cos(angle) * 9, 0, Math.sin(angle) * 8),
          2.4 * s,
          'yellow',
          0.6,
        );
      }),
    ];
  }),
  /** Globo de vidro com uma casinha e neve caindo. */
  snow_globe: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const r = 13 * s;
      const center: Vec = [a, b, z + 9 * s + r * 0.86];
      const scene: Painter = (p, _, tone) => {
        const [sx, sy] = onScreen(p, center);
        const [x, y] = [sx / s, sy / s];
        const edge = Math.hypot(x / 18.4, y / 15.9);
        // Brilho do vidro no alto, à esquerda.
        if (edge > 0.76 && edge < 0.86 && x < -4 && y > 3) return { color: 'white' };
        if (edge > 0.93) return { color: tone === 2 ? 'blue' : 'skyLight' };
        const flake = noise(Math.floor(x / 2), Math.floor((y + phase * 2) / 2), 31) > 0.9;
        if (flake) return { color: 'white' };
        const snowLine = -7 + Math.sin(x / 4) * 1.4;
        if (y < snowLine) return { color: y < snowLine - 4 ? 'mist' : 'white' };
        const [hx, hy] = [x + 3, y + 7];
        if (Math.abs(hx) < 5 && hy < 7) {
          if (Math.abs(hx) < 1.4 && hy < 5) return { color: 'woodDark' };
          return Math.abs(Math.abs(hx) - 3.2) < 1 && hy > 2.4 && hy < 5
            ? { color: 'yellowLight', glow: 'yellowLight' }
            : { color: 'cream' };
        }
        if (hy >= 7 && hy < 14 && Math.abs(hx) < 14 - hy) {
          return { color: hy > 11.4 ? 'white' : 'red' };
        }
        const [tx, ty] = [Math.abs(x - 8), y + 7];
        if (ty < 13 && tx < 4.6 - (ty % 5) * 0.8 - ty * 0.16) {
          return { color: ty % 5 > 3.6 ? 'white' : 'greenDark' };
        }
        return { color: y > 8 ? 'blue' : 'skyLight' };
      };
      return [
        {
          solid: column([a, b], 12 * s, 9 * s, z, z + 8 * s),
          material: color ?? 'red',
          paint: (p, normal, tone) =>
            normal[2] < 0.9 && Math.abs(p[2] - z - 3.6 * s) < 1.2 ? { color: 'yellow' } : { tone },
        },
        stem(a, b, z + 8 * s, z + 10 * s, 9.8 * s, 'yellow'),
        ball(center, r, 'white', scene),
      ];
    }),
  ),
  /** Arco-íris entre duas nuvens. */
  rainbow: ground(({ a, b, z, size }) => {
    const s = size;
    const [r, band] = [25 * s, 2.4 * s];
    const colors: readonly ColorName[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];
    const lights: readonly ColorName[] = [
      'redLight',
      'orangeLight',
      'yellowLight',
      'greenLight',
      'skyLight',
      'purpleLight',
    ];
    const base = z + 5 * s;
    const cloud = (da: number): Part[] =>
      [
        [0, 0, 0, 5.4],
        [-4.6, 1.6, -1, 4],
        [4.4, 0.4, -1.2, 4],
        [0.6, 3.6, -2, 3.8],
      ].map(([ca = 0, cb = 0, up = 0, radius = 1]) =>
        ball(
          [a + (da + ca) * s, b + cb * s, base + up * s],
          radius * s,
          'white',
          (_, normal, tone) => ({
            color: normal[2] < 0 ? 'mist' : tone === 2 ? 'skyLight' : 'white',
          }),
        ),
      );
    return [
      {
        solid: disc([a, b, base], r, 3.4 * s, 'b'),
        material: 'red',
        paint: (p, normal, tone) => {
          if (p[2] < base) return null;
          const reach = Math.hypot(p[0] - a, p[2] - base);
          const index = normal[1] > 0.9 ? Math.floor((r - reach) / band) : 0;
          const hue = colors[index];
          if (!hue) return null;
          return {
            color: normal[1] > 0.9 ? hue : tone === 0 ? 'redLight' : hue,
            glow: lights[index] ?? 'white',
          };
        },
      },
      ...cloud(-19),
      ...cloud(19),
    ];
  }),
  /** Árvore enorme de raízes grossas, com rosto sonolento e vaga-lumes. */
  ancient_tree: ground(({ a, b, z, size, color }) => {
    const s = size;
    const leaf = color ?? 'leaf';
    const at = facing([a, b, z], s);
    const face = at(0, 6, 13);
    const bark: Painter = (p, _, tone) => {
      const [x, y] = onScreen(p, face);
      // Olhos fechados e um sorriso.
      const lid = Math.abs(Math.abs(x) - 3.6 * s);
      if (lid < 1.9 && Math.abs(y - 2 + (1.9 - lid) * 0.5) < 0.7) return { color: 'ink' };
      if (Math.abs(x) < 2.6 && Math.abs(y + 3 - x * x * 0.2) < 0.7) return { color: 'ink' };
      return Math.floor((p[0] - p[1]) / 2 + Math.sin(p[2] / 4)) % 4 === 0
        ? { tone: darker(tone) }
        : { tone };
    };
    const crown: readonly (readonly [number, number, number, number])[] = [
      [-19, 0, 33, 9],
      [19, 0, 33, 9],
      [0, -8, 36, 11],
      [-10, 5, 32, 8],
      [10, 5, 32, 8],
      [-9, -2, 43, 9.4],
      [9, -2, 43, 9.4],
      [0, 0, 49, 9],
    ];
    return [
      ...Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 7) * TURN + 0.3;
        const far = (14 + (i % 3) * 2) * s;
        return rod(
          [a + Math.cos(angle) * 4 * s, b + Math.sin(angle) * 4 * s, z + 4 * s],
          [a + Math.cos(angle) * far, b + Math.sin(angle) * far, z],
          2.7 * s,
          'wood',
          1,
        );
      }).flat(),
      { solid: column([a, b], 8.6 * s, 6 * s, z, z + 26 * s), material: 'wood', paint: bark },
      ...rod(at(-4, 0, 20), at(-17, 0, 30), 2.4 * s, 'wood', 1.4),
      ...rod(at(4, 0, 20), at(17, 0, 30), 2.4 * s, 'wood', 1.4),
      ...crown.map(([x, front, up, r]) => ball(at(x, front, up), r * s, leaf, leafy)),
      // Lanternas penduradas e cogumelos que brilham.
      ...[-17, 17, 25, -25].flatMap((x, i) => {
        const up = i < 2 ? 17 : 21;
        return [
          ...rod(at(x, 1, up), at(x, 1, up + 8), 0.4, 'dark'),
          ball(at(x, 1, up), 1.8 * s, 'yellow', (_, __, tone) => ({ tone, glow: 'yellowLight' })),
        ];
      }),
      ...[
        [-13, 12],
        [15, 11],
        [4, 16],
      ].flatMap(([x = 0, front = 0]) => {
        const [ma, mb] = at(x, front, 0);
        return [
          stem(ma, mb, z, z + 3 * s, 0.9, 'white'),
          {
            solid: ellipsoid([ma, mb, z + 2.6 * s], [2.6 * s, 2.6 * s, 2.4 * s], z + 2.6 * s),
            material: 'teal' as const,
            paint: (_: Vec, __: Vec, tone: 0 | 1 | 2) => ({ tone, glow: 'tealLight' as const }),
          },
        ];
      }),
    ];
  }),
  /** Fonte larga com jatos coloridos que sobem e descem em ondas. */
  dancing_fountain: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const water = z + 5 * s;
      const hues: readonly (readonly [MaterialName, ColorName])[] = [
        ['pink', 'pinkLight'],
        ['yellow', 'yellowLight'],
        ['teal', 'tealLight'],
        ['purple', 'purpleLight'],
        ['orange', 'orangeLight'],
        ['blue', 'skyLight'],
      ];
      // Um fio de água em arco, de um ponto a outro.
      const stream = (from: Vec, to: Vec, tall: number, index: number, width: number): Part[] => {
        const [material, glow] = hues[index % hues.length] ?? ['blue', 'skyLight'];
        const steps = 15;
        return Array.from({ length: steps + 1 }, (_, i) => {
          const t = i / steps;
          const at = (k: 0 | 1 | 2): number => from[k] + (to[k] - from[k]) * t;
          return ball(
            [at(0), at(1), at(2) + Math.sin(t * Math.PI) * tall * s],
            (width + t * 0.3) * s,
            material,
            (_, __, tone) => (tone === 2 ? { tone: 1, glow } : { color: glow, glow }),
          );
        });
      };
      const around = (index: number, count: number, radius: number, up: number): Vec => {
        const angle = ((index + 0.5) / count) * TURN;
        return [a + Math.cos(angle) * radius * s, b + Math.sin(angle) * radius * s, water + up * s];
      };
      const wave = (index: number): number =>
        (Math.sin((index / 4 + phase / PHASES) * TURN) + 1) / 2;
      const spout = water + (30 + ([0, 3, 5, 2][phase % PHASES] ?? 0)) * s;
      return [
        { solid: column([a, b], 30 * s, 30 * s, z, z + 2 * s), material: 'gray' },
        basin(a, b, 28 * s, z, water, color ?? 'white', phase),
        // Oito arcos coloridos da borda para o meio.
        ...Array.from({ length: 8 }, (_, i) =>
          stream(around(i, 8, 23, 0), around(i, 8, 9, 0), 9 + wave(i) * 9, i, 1),
        ).flat(),
        basin(a, b, 7 * s, water, water + 4 * s, color ?? 'white', phase),
        // Jato alto do centro, que se abre em leque.
        {
          solid: column([a, b], 2 * s, 1.2 * s, water, spout),
          material: 'blue',
          paint: (p, _, tone) => ({
            color: (p[2] + phase * 2.5) % 7 < 2.5 ? 'white' : tone === 2 ? 'blue' : 'skyLight',
            glow: 'skyLight',
          }),
        },
        ...Array.from({ length: 6 }, (_, i) =>
          stream([a, b, spout - 1], around(i, 6, 7, 16), 6, 5, 0.9),
        ).flat(),
        ball([a, b, spout + 1.4 * s], 1.9 * s, 'white'),
      ];
    }),
  ),
  /** Dragão verde que mergulha e volta do gramado, soltando fumaça. */
  garden_dragon: {
    ...ground(({ a, b, z, size, color }) => {
      const s = size;
      const skin = color ?? 'green';
      const at = facing([a, b, z], s);
      const scales: Painter = (p, _, tone) => {
        const [x, y] = [Math.floor(p[0] - p[1] + 200), Math.floor(p[2] * 1.2)];
        return (x + (y % 4 < 2 ? 0 : 2)) % 4 === 0 && y % 2 === 0
          ? { tone: darker(tone) }
          : { tone };
      };
      const hump = (x: number, front: number, radius: number, tall: number, fat: number): Part[] =>
        Array.from({ length: 17 }, (_, i) => {
          const angle = (i / 16) * Math.PI;
          const [px, up] = [x + Math.cos(angle) * radius, Math.sin(angle) * tall];
          const spike = at(
            x + Math.cos(angle) * (radius + fat * 1.7),
            front,
            Math.sin(angle) * (tall + fat * 1.4),
          );
          return [
            ball(at(px, front, up), fat * s, skin, scales),
            ...(i % 2 === 0 && i > 1 && i < 15 ? [ball(spike, 1.4 * s, 'yellow')] : []),
          ];
        }).flat();
      const head = at(26, 7, 25);
      return [
        // Cauda, duas voltas e o pescoço.
        ...rod(at(-38, -1, 0), at(-41, -1, 9), 2.4 * s, skin, 1.2),
        ...rod(at(-41, -1, 9), at(-37, -1, 13), 2 * s, 'yellow', 0.5),
        ...hump(-25, 0, 8, 11, 3.4),
        ...hump(-1, 2, 9.4, 15, 4),
        ...rod(at(16, 5, 0), at(18, 5, 12), 4.2 * s, skin, 4 * s),
        ...rod(at(18, 5, 12), at(25, 6, 22), 4 * s, skin, 3.8 * s),
        ...[4, 9, 14, 19].map((up, i) =>
          ball(at(12.6 + i * 1.7 + (i > 2 ? 1.6 : 0), 4, up), 1.4 * s, 'yellow'),
        ),
        ball(head, 5 * s, skin, eyes(head, 3.6, 2.4)),
        oval(at(26, 11, 24), [4 * s, 4 * s, 2.8 * s], skin, (p, _, tone) => {
          const [x, y] = onScreen(p, at(26, 11, 24));
          if (Math.abs(Math.abs(x) - 2) < 0.8 && Math.abs(y - 1.6) < 0.8) return { color: 'ink' };
          return Math.abs(y + 2) < 0.6 && Math.abs(x) < 4.4 ? { color: 'ink' } : { tone };
        }),
        ...[-1, 1].flatMap((side) => [
          ...rod(at(26 + side * 3.4, 5, 29), at(26 + side * 7, 3, 35), 1.4 * s, 'yellow', 0.5),
          ...rod(at(26 + side * 6, 6, 25), at(26 + side * 10, 5, 27), 1.7 * s, 'red', 0.5),
        ]),
        // Asinhas na volta maior.
        ...[-1, 1].flatMap((side) =>
          [0, 1, 2].flatMap((i) =>
            rod(
              at(-1 + side * 2, 4, 16),
              at(-1 + side * (8 + i * 2.4), 4 + i, 27 - i * 5),
              1.5 * s,
              'red',
              0.7,
            ),
          ),
        ),
        // Terra revirada onde ele entra e sai do chão.
        ...[-38, -33, -17, -10.4, 8.4, 16].map((x, i) =>
          flat(oval(at(x, i < 3 ? 0 : i < 5 ? 2 : 5, 0), [5 * s, 5 * s, 1.4], 'wood')),
        ),
      ];
    }),
    vent: ({ a, b, z, size }: DetailContext): Vec => facing([a, b, z], size)(36, 9, 27),
  },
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
  /** Anel de pedra com um redemoinho de luz dentro. */
  star_portal: animated(
    ground(({ a, b, z, size, color, phase }) => {
      const s = size;
      const [r, inner] = [14 * s, 10 * s];
      const middle = z + 3 * s + r;
      const swirl: Painter = (p, normal) => {
        const [u, v] = [p[0] - a, p[2] - middle];
        const reach = Math.hypot(u, v) / inner;
        if (reach > 1.12 || normal[1] < 0.5) return null;
        const turn = (Math.atan2(v, u) / TURN) * 3 + reach * 2.2 + 6 - phase / PHASES;
        const band = turn % 1;
        const hue: ColorName =
          reach < 0.2
            ? 'white'
            : noise(p[0] * 1.3, p[2] * 1.3, 40 + phase) > 0.95
              ? 'white'
              : band < 0.3
                ? 'purpleLight'
                : band < 0.6
                  ? 'purple'
                  : 'purpleDark';
        return { color: hue, glow: band < 0.6 || reach < 0.2 ? 'purpleLight' : 'purple' };
      };
      return [
        block([a - 13 * s, b - 7 * s, z], [a + 13 * s, b + 9 * s, z + 2 * s], 'gray', rocky),
        block(
          [a - 10 * s, b - 5 * s, z + 2 * s],
          [a + 10 * s, b + 6 * s, z + 4 * s],
          'gray',
          rocky,
        ),
        {
          solid: disc([a, b, middle], r, 6 * s, 'b'),
          material: color ?? 'gray',
          paint: (p, normal, tone) => {
            const [u, v] = [p[0] - a, p[2] - middle];
            const reach = Math.hypot(u, v);
            if (reach < inner) return null;
            const part = (Math.atan2(v, u) / TURN) * 12 + 12;
            if (part % 1 < 0.1) return { tone: 2 };
            // Uma runa acesa em cada pedra.
            return normal[1] > 0.9 &&
              Math.abs((part % 1) - 0.55) < 0.17 &&
              Math.abs(reach - (r + inner) / 2) < 1.1
              ? { color: 'tealLight', glow: 'tealLight' }
              : { tone };
          },
        },
        { solid: disc([a, b, middle], inner * 1.1, 2, 'b'), material: 'purple', paint: swirl },
        ...[0, 1, 2, 3].map((i) => {
          const angle = ((i + phase / PHASES) / 4) * TURN;
          return ball(
            [a + Math.cos(angle) * 6 * s, b + 6 * s, middle + Math.sin(angle) * 6 * s],
            0.9 * s,
            'yellow',
            () => ({ color: 'yellowLight', glow: 'yellowLight' }),
          );
        }),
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
