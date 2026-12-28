import { ball, block, ground, rod, stem, type DetailType } from './detail-kit';
import type { ColorName, MaterialName } from './palette';
import type { Painter, Part } from './raster';
import { column, ellipsoid, hip, type Vec } from './solids';

/** Luminárias, uma para cada época. O que tem `glow` acende à noite. */

const shine =
  (color: ColorName, glow: ColorName = color): Painter =>
  () => ({ color, glow });

/** Labareda em três bolas: larga e laranja embaixo, fina e clara na ponta. */
function flame(a: number, b: number, z: number, s: number): Part[] {
  return [
    {
      solid: ellipsoid([a, b, z + 2.6 * s], [2.8 * s, 2.8 * s, 3 * s]),
      material: 'orange',
      paint: shine('orange', 'orangeLight'),
    },
    {
      solid: ellipsoid([a + 0.4 * s, b, z + 5 * s], [1.9 * s, 1.9 * s, 2.8 * s]),
      material: 'yellow',
      paint: shine('yellow', 'yellowLight'),
    },
    {
      solid: ellipsoid([a, b, z + 7.6 * s], [0.9 * s, 0.9 * s, 2.2 * s]),
      material: 'yellow',
      paint: shine('yellowLight'),
    },
  ];
}

/** Caixa de luz com uma armação escura nos cantos e no meio de cada face. */
function glassBox(
  [a, b, z]: Vec,
  half: number,
  height: number,
  frame: MaterialName,
  color: ColorName,
  glow: ColorName,
): Part {
  return block(
    [a - half, b - half, z],
    [a + half, b + half, z + height],
    frame,
    (p, normal, tone) => {
      if (normal[2] > 0.5) return { tone };
      const u = Math.abs(normal[0]) > Math.abs(normal[1]) ? p[1] - b : p[0] - a;
      const v = p[2] - z;
      const isFrame = Math.abs(u) > half - 0.9 || Math.abs(u) < 0.5 || v < 0.9 || v > height - 0.9;
      return isFrame ? { tone } : { color, glow };
    },
  );
}

const roofCap = ([a, b, z]: Vec, half: number, height: number, material: MaterialName): Part => ({
  solid: hip([a - half, b - half, z], [a + half, b + half, z + height]),
  material,
});

export const LAMPS = {
  /** Fogueira no chão, com roda de pedras. */
  fire_pit: ground(({ a, b, z, size: s }) => [
    ...Array.from({ length: 8 }, (_, i) => {
      const angle = (i * Math.PI) / 4;
      return ball(
        [a + Math.cos(angle) * 5 * s, b + Math.sin(angle) * 5 * s, z + s],
        1.7 * s,
        'gray',
      );
    }),
    ...rod([a - 3.4 * s, b, z + s], [a + 3.4 * s, b, z + 2.4 * s], s, 'wood'),
    ...rod([a, b - 3.4 * s, z + s], [a, b + 3.4 * s, z + 2.4 * s], s, 'wood'),
    ...flame(a, b, z + s, s),
  ]),
  /** Braseiro de vigia no alto de três pernas de madeira. */
  watch_brazier: ground(({ a, b, z, size: s }) => [
    ...(
      [
        [-4.5, 3],
        [4.5, 2],
        [0, -5],
      ] as const
    ).flatMap(([da, db]) => rod([a + da * s, b + db * s, z], [a, b, z + 14 * s], 0.8 * s, 'wood')),
    { solid: column([a, b], 2 * s, 4.4 * s, z + 13 * s, z + 17 * s), material: 'wood' },
    ...flame(a, b, z + 16 * s, s),
  ]),
  /** Cilindro de barro do tipo haniwa com fogo na boca. */
  haniwa_torch: ground(({ a, b, z, size: s }) => [
    { solid: column([a, b], 4 * s, 3.2 * s, z, z + 13 * s), material: 'clay' },
    ...[2, 8, 13].map((h): Part => ({
      solid: column([a, b], 4.4 * s, 4.4 * s, z + h * s, z + (h + 1.4) * s),
      material: 'clay',
    })),
    ...flame(a, b, z + 13.4 * s, 0.9 * s),
  ]),
  /** Lamparina de óleo: prato de bronze com chama, em uma haste laqueada. */
  oil_lamp: ground(({ a, b, z, size: s }) => [
    { solid: column([a, b], 4 * s, 2 * s, z, z + 2.4 * s), material: 'vermilion' },
    stem(a, b, z + 2 * s, z + 15 * s, 0.9 * s, 'vermilion'),
    { solid: column([a, b], 1.4 * s, 4 * s, z + 14 * s, z + 16.4 * s), material: 'copper' },
    ...flame(a, b, z + 16 * s, 0.75 * s),
    ...rod(
      [a - 4 * s, b + 4 * s, z + 16 * s],
      [a - 4 * s, b + 4 * s, z + 24 * s],
      0.5 * s,
      'copper',
    ),
    ball([a - 4 * s, b + 4 * s, z + 24.6 * s], 1.4 * s, 'copper'),
  ]),
  /** Lanterna grande de bronze, de oito faces, sobre um pedestal de pedra. */
  bronze_lantern: ground(({ a, b, z, size: s }) => [
    { solid: column([a, b], 5.4 * s, 4.6 * s, z, z + 3 * s), material: 'gray' },
    stem(a, b, z + 3 * s, z + 9 * s, 1.6 * s, 'copper'),
    { solid: column([a, b], 4.6 * s, 4.6 * s, z + 9 * s, z + 10.4 * s), material: 'copper' },
    {
      solid: column([a, b], 3.8 * s, 3.8 * s, z + 10.4 * s, z + 17 * s),
      material: 'copper',
      paint: (p, normal, tone) =>
        normal[2] > 0.5 || Math.floor(p[0] - p[1] + 60) % 3 === 0
          ? { tone }
          : { color: 'yellow', glow: 'yellowLight' },
    },
    { solid: column([a, b], 6 * s, 1.4 * s, z + 17 * s, z + 20.4 * s), material: 'copper' },
    ball([a, b, z + 21.6 * s], 1.6 * s, 'yellow'),
  ]),
  /** Cesto de ferro com fogo, pendurado em uma vara curvada. */
  kagaribi: ground(({ a, b, z, size: s }) => [
    stem(a - 4 * s, b + 2 * s, z, z + 20 * s, s, 'dark'),
    ...rod([a - 4 * s, b + 2 * s, z + 20 * s], [a + 3 * s, b - 2 * s, z + 20 * s], 0.7 * s, 'dark'),
    stem(a + 3 * s, b - 2 * s, z + 15 * s, z + 20 * s, 0.35 * s, 'dark'),
    {
      solid: column([a + 3 * s, b - 2 * s], 2 * s, 3.6 * s, z + 7 * s, z + 11 * s),
      material: 'dark',
    },
    ...flame(a + 3 * s, b - 2 * s, z + 9.6 * s, 0.85 * s),
    ball([a + 3 * s, b - 2 * s, z + 3 * s], 1.2 * s, 'dark'),
  ]),
  /** Duas tochas de guarda cruzadas, ao longo de `a`. */
  guard_torches: ground(({ a, b, z, size: s }) =>
    [-1, 1].flatMap((side) => [
      ...rod([a - side * 3 * s, b, z], [a + side * 9 * s, b, z + 17 * s], 0.9 * s, 'wood'),
      ball([a + side * 9 * s, b, z + 17 * s], 2 * s, 'dark'),
      ...flame(a + side * 9 * s, b, z + 17.6 * s, 0.85 * s),
    ]),
  ),
  /** Lanterna de ver a neve: baixa, de três pernas e chapéu muito largo. */
  yukimi_lantern: ground(({ a, b, z, size: s }) => [
    ...(
      [
        [-4, 3],
        [4, 3],
        [0, -4.5],
      ] as const
    ).flatMap(([da, db]) =>
      rod(
        [a + da * s, b + db * s, z],
        [a + da * 0.4 * s, b + db * 0.4 * s, z + 6 * s],
        1.2 * s,
        'gray',
      ),
    ),
    glassBox([a, b, z + 6 * s], 3 * s, 5 * s, 'gray', 'yellow', 'yellowLight'),
    { solid: column([a, b], 8 * s, 1.2 * s, z + 11 * s, z + 15 * s), material: 'gray' },
    ball([a, b, z + 16 * s], 1.4 * s, 'gray'),
  ]),
  /** Lanternas douradas penduradas em um pórtico laqueado. */
  gold_lantern: ground(({ a, b, z, size: s }) => [
    stem(a - 9 * s, b, z, z + 23 * s, s, 'dark'),
    stem(a + 9 * s, b, z, z + 23 * s, s, 'dark'),
    block([a - 12 * s, b - s, z + 22 * s], [a + 12 * s, b + s, z + 24.4 * s], 'vermilion'),
    ...[-4.5, 4.5].flatMap((da) => [
      stem(a + da * s, b, z + 17 * s, z + 22 * s, 0.35 * s, 'dark'),
      roofCap([a + da * s, b, z + 16 * s], 3.4 * s, 2.4 * s, 'straw'),
      glassBox([a + da * s, b, z + 10 * s], 2.4 * s, 6 * s, 'straw', 'orangeLight', 'orangeLight'),
    ]),
  ]),
  /** Lampião andon: caixa de papel com telhadinho, sobre pés de madeira. */
  andon_post: ground(({ a, b, z, size: s }) => [
    block([a - 3.4 * s, b - 3.4 * s, z], [a + 3.4 * s, b + 3.4 * s, z + 2 * s], 'wood'),
    stem(a, b, z + 2 * s, z + 8 * s, 1.1 * s, 'wood'),
    glassBox([a, b, z + 8 * s], 3.6 * s, 10 * s, 'wood', 'creamLight', 'yellowLight'),
    roofCap([a, b, z + 18 * s], 5.4 * s, 3.4 * s, 'dark'),
  ]),
  /** Poste de ferro de dois braços, com base de tijolos. */
  twin_lamp: ground(({ a, b, z, size: s }) => [
    block([a - 3 * s, b - 3 * s, z], [a + 3 * s, b + 3 * s, z + 4 * s], 'vermilion'),
    stem(a, b, z + 4 * s, z + 26 * s, 0.9 * s, 'dark'),
    ...rod([a - 7 * s, b, z + 22 * s], [a + 7 * s, b, z + 22 * s], 0.6 * s, 'dark'),
    ...[-7, 7].flatMap((da) => [
      glassBox([a + da * s, b, z + 22.4 * s], 2.2 * s, 5 * s, 'dark', 'yellowLight', 'yellowLight'),
      roofCap([a + da * s, b, z + 27.4 * s], 3.2 * s, 2.4 * s, 'dark'),
    ]),
    ball([a, b, z + 27 * s], 1.4 * s, 'dark'),
  ]),
  /** Poste lírio: globos pendentes em hastes curvas. */
  lily_lamp: ground(({ a, b, z, size: s }) => [
    stem(a, b, z, z + 25 * s, 0.9 * s, 'copper'),
    ...(
      [
        [-6, 0, 21],
        [6, 0, 18],
        [0, 6, 14],
      ] as const
    ).flatMap(([da, db, h]) => [
      ...rod([a, b, z + (h + 5) * s], [a + da * s, b + db * s, z + (h + 3) * s], 0.5 * s, 'copper'),
      ball(
        [a + da * s, b + db * s, z + h * s],
        2.6 * s,
        'white',
        shine('creamLight', 'yellowLight'),
      ),
    ]),
    ball([a, b, z + 27 * s], 2.2 * s, 'white', shine('creamLight', 'yellowLight')),
  ]),
  /** Poste de madeira com cruzeta, chapéu de metal e lâmpada. */
  showa_pole: ground(({ a, b, z, size: s }) => [
    stem(a - 3 * s, b, z, z + 32 * s, 1.2 * s, 'wood'),
    block([a - 8 * s, b - s, z + 28 * s], [a + 2 * s, b + s, z + 29.4 * s], 'wood'),
    ...[-7, -5, 1].map((da) => ball([a + da * s, b, z + 30.4 * s], s, 'white')),
    ...rod([a - 3 * s, b, z + 23 * s], [a + 6 * s, b, z + 24 * s], 0.5 * s, 'dark'),
    {
      solid: column([a + 6 * s, b], 4.6 * s, 1.2 * s, z + 21.6 * s, z + 24.6 * s),
      material: 'teal',
    },
    ball([a + 6 * s, b, z + 20.4 * s], 2 * s, 'yellow', shine('yellowLight')),
  ]),
  /** Máquina de bebidas, com a vitrine acesa. */
  vending_machine: ground(({ a, b, z, size: s, color }) => {
    const material = color ?? 'red';
    const front = b + 3.6 * s;
    return [
      block(
        [a - 6 * s, b - 3.6 * s, z],
        [a + 6 * s, front, z + 21 * s],
        material,
        (p, normal, tone) => {
          const u = (p[0] - a) / s;
          const v = (p[2] - z) / s;
          if (normal[1] < 0.5 || Math.abs(u) > 4.8) return { tone };
          if (v > 10 && v < 19) {
            const isCan = v % 4.4 < 2.6 && Math.floor(u + 8) % 3 !== 0;
            if (!isCan) return { color: 'white', glow: 'skyLight' };
            const can: ColorName = Math.floor(u + 8) % 2 === 0 ? 'blue' : 'orange';
            return { color: can, glow: can };
          }
          return v > 2 && v < 5 && Math.abs(u) < 3.6 ? { color: 'ink' } : { tone };
        },
      ),
      block([a - 6.6 * s, b - 4 * s, z + 21 * s], [a + 6.6 * s, front + 0.6, z + 23 * s], 'white'),
    ];
  }),
  /** Aro de luz flutuando sobre um pedestal com placa solar. */
  halo_lamp: ground(({ a, b, z, size: s }) => [
    { solid: column([a, b], 4.4 * s, 3 * s, z, z + 3 * s), material: 'white' },
    stem(a, b, z + 3 * s, z + 13 * s, s, 'white'),
    block([a - 4 * s, b - 4 * s, z + 13 * s], [a + 4 * s, b + 4 * s, z + 14.4 * s], 'indigo'),
    ...Array.from({ length: 36 }, (_, i) => {
      const angle = (i * Math.PI) / 18;
      const x = Math.cos(angle) * 7 * s;
      const hue: ColorName = Math.sin(angle) > 0 ? 'tealLight' : 'pinkLight';
      return ball(
        [a + x / 2, b - x / 2, z + (23 + Math.sin(angle) * 7) * s],
        1.1 * s,
        'white',
        shine(hue),
      );
    }),
    ball([a, b, z + 23 * s], 2.2 * s, 'white', shine('white', 'skyLight')),
  ]),
} satisfies Record<string, DetailType>;
