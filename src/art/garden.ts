import {
  animated,
  ball,
  block,
  eyes,
  facing,
  ground,
  oval,
  PHASES,
  rod,
  stem,
  stripes,
} from './detail-kit';
import { noise } from './noise';
import type { MaterialName } from './palette';
import { darker, type Painter, type Part } from './raster';
import { awning, column, disc, ellipsoid, gable, hip, type Vec } from './solids';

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
