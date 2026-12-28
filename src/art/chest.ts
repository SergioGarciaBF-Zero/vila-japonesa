import { colorIndex, rasterize, type Painter, type Part, type PixelImage } from './raster';
import { box, column, ellipsoid, vault, type Vec } from './solids';

/** O baú raro, em volume, dentro de um tile (16 x 16 pixels lógicos). */

/** Cantos do corpo: comprido ao longo de `a`, com a fechadura na face da frente (`b`). */
const MIN: Vec = [1.5, 3.5, 0];
const MAX: Vec = [14, 12, 7];
const LID_TOP = 12.5;
const MIDDLE = (MIN[0] + MAX[0]) / 2;
const CENTER_B = (MIN[1] + MAX[1]) / 2;

/** Se o ponto cai em uma das duas cintas de ouro que dão a volta no baú. */
const isBand = (a: number): boolean =>
  (a > MIN[0] + 1.6 && a < MIN[0] + 2.8) || (a > MAX[0] - 2.8 && a < MAX[0] - 1.6);

const body: Painter = (p, normal, tone) => {
  const [a, b, z] = p;
  if (isBand(a)) return { material: 'straw', tone };
  // Argola no lado.
  if (normal[0] > 0.5) {
    const ring = Math.hypot(b - CENTER_B, z - 3.6);
    if (ring > 0.9 && ring < 2 && z < 4) return { color: 'mist' };
    if (Math.abs(b - CENTER_B) < 0.7 && z >= 4 && z < 5.4) return { color: 'yellow' };
  }
  // Pé escuro e tábuas deitadas.
  return z < 1 || z % 2.4 < 0.7 ? { color: 'woodDark' } : { tone };
};

const lid: Painter = (p, normal, tone) => {
  const [a, b, z] = p;
  // Friso de ouro na abertura.
  if (z < MAX[2] + 1) return { material: 'straw', tone };
  if (isBand(a)) return { material: 'straw', tone };
  // Nas pontas, a moldura em arco.
  if (normal[0] > 0.9) {
    const reach = Math.hypot(
      (b - CENTER_B) / ((MAX[1] - MIN[1]) / 2),
      (z - MAX[2]) / (LID_TOP - MAX[2]),
    );
    return reach > 0.76 ? { color: 'yellow' } : { tone };
  }
  return { tone };
};

const coin = (a: number, b: number, z: number): Part => ({
  solid: column([a, b], 1.1, 1.1, z, z + 0.8),
  material: 'straw',
});

const parts: readonly Part[] = [
  { solid: box(MIN, MAX), material: 'wood', paint: body },
  {
    solid: vault([MIN[0], MIN[1], MAX[2]], [MAX[0], MAX[1], LID_TOP], 'a'),
    material: 'vermilion',
    paint: lid,
  },
  // Fechadura com o buraco da chave.
  {
    solid: box([MIDDLE - 1.4, MAX[1], 4.6], [MIDDLE + 1.4, MAX[1] + 0.8, 8.4]),
    material: 'straw',
    paint: (p) => {
      const u = Math.abs(p[0] - MIDDLE);
      if (u < 0.6 && p[2] > 5.2 && p[2] < 6.8) return { color: 'ink' };
      return u > 0.9 || p[2] < 5.4 || p[2] > 7.6 ? { color: 'woodDark' } : { color: 'yellowLight' };
    },
  },
  // Pedra no alto da tampa.
  { solid: ellipsoid([MIDDLE, CENTER_B, LID_TOP], [1.2, 1.2, 1]), material: 'teal' },
  // Moedas que escaparam.
  coin(3, 14.2, 0),
  coin(5.2, 14.6, 0),
  coin(3.2, 14, 0.8),
];

/** Onde o brilho aparece em cada quadro, em fração da largura e da altura. */
const GLINTS = [
  [0.3, 0.28],
  [0.74, 0.2],
  [0.6, 0.55],
  [0.14, 0.6],
] as const;
/** Folga acima do desenho para o brilho. */
const SKY = 3;

/** Um quadro por brilho: a base da imagem é o vértice da frente do tile. */
export function chestFrames(): PixelImage[] {
  const { width, height, data } = rasterize(parts, 16, 16);
  return GLINTS.map(([u, v]) => {
    const frame = new Uint8Array(width * (height + SKY));
    frame.set(data, width * SKY);
    const x = Math.round(u * width);
    const y = Math.round(v * height);
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ] as const) {
      const isTip = Math.abs(dx) + Math.abs(dy) > 1;
      frame[(y + dy + SKY) * width + x + dx] = colorIndex(isTip ? 'yellowLight' : 'white');
    }
    return { width, height: height + SKY, data: frame };
  });
}
