import { noise } from './noise';
import type { MaterialName } from './palette';
import { darker, lighter, type Painter } from './raster';
import { heightfield, type Solid, type Vec } from './solids';

/**
 * Telhados japoneses, com a subida em curva e os cantos do beiral levantados.
 *
 * - `hogyo`: quatro águas até uma ponta ou cumeeira, como em pagodes e pavilhões.
 * - `irimoya`: quatro águas embaixo e duas em cima, com o triângulo da empena aparecendo.
 * - `kirizuma`: duas águas, de casas e armazéns.
 *
 * Em `irimoya` e `kirizuma` a cumeeira segue `a`; com `_b`, segue `b`.
 */
export const JAPANESE_ROOFS = ['hogyo', 'irimoya', 'irimoya_b', 'kirizuma', 'kirizuma_b'] as const;
export type JapaneseRoof = (typeof JAPANESE_ROOFS)[number];

export function isJapaneseRoof(type: string): type is JapaneseRoof {
  return (JAPANESE_ROOFS as readonly string[]).includes(type);
}

/** Palhas: douradas, escuras, com musgo ou secas. As outras cores são telhas. */
export function isThatch(material: MaterialName): boolean {
  return ['straw', 'thatch', 'leaf', 'sand'].includes(material);
}

/** Espessura da beirada do telhado. */
const EAVE = 1.6;
/** Parte da água que fica abaixo da empena, no `irimoya`. */
const SKIRT = 0.55;

export interface RoofShape {
  readonly type: JapaneseRoof;
  readonly min: Vec;
  readonly max: Vec;
  /** Palha é reta e grossa; telha é curva e fina. */
  readonly isThatch: boolean;
}

interface Slopes {
  /** Distância até a beirada mais próxima em cada eixo. */
  readonly along: number;
  readonly across: number;
  readonly run: number;
}

function slopesAt({ type, min, max }: RoofShape, a: number, b: number): Slopes {
  const da = Math.min(a - min[0], max[0] - a);
  const db = Math.min(b - min[1], max[1] - b);
  const halfA = (max[0] - min[0]) / 2;
  const halfB = (max[1] - min[1]) / 2;
  if (type === 'hogyo') return { along: da, across: db, run: Math.min(halfA, halfB) };
  return type.endsWith('_b')
    ? { along: db, across: da, run: halfA }
    : { along: da, across: db, run: halfB };
}

function roofHeight(shape: RoofShape, a: number, b: number): number {
  const { type, min, max, isThatch } = shape;
  const { along, across, run } = slopesAt(shape, a, b);
  const eave = isThatch ? EAVE * 1.6 : EAVE;
  const rise = max[2] - min[2] - eave;
  const curve = (t: number): number => (isThatch ? Math.min(1, t * 1.08) : 0.42 * t + 0.58 * t * t);
  let t = Math.min(1, across / run);
  if (type === 'hogyo' || (type.startsWith('irimoya') && along < run * SKIRT)) {
    t = Math.min(t, along / run);
  }
  const ua = Math.abs(a - (min[0] + max[0]) / 2) / ((max[0] - min[0]) / 2);
  const ub = Math.abs(b - (min[1] + max[1]) / 2) / ((max[1] - min[1]) / 2);
  const corner = Math.min(ua, ub, 1) ** 5;
  const lift = isThatch ? 0 : (1.6 + run * 0.09) * corner * (1 - t) ** 2;
  return min[2] + eave + rise * curve(t) + lift;
}

export function japaneseRoof(shape: RoofShape): Solid {
  const { min, max } = shape;
  return heightfield(min, max, (a, b) => roofHeight(shape, a, b));
}

/** Pinta telhas, palha, cumeeira e empena. `gable` é o material da parede da empena. */
export function roofPainter(shape: RoofShape, gable: MaterialName): Painter {
  const { type, min, isThatch } = shape;
  return (p, normal, tone) => {
    const length = Math.hypot(...normal);
    const isSide = normal[2] === 0;
    const isSteep = Math.abs(normal[2]) < length * 0.28;
    const { along, across, run } = slopesAt(shape, p[0], p[1]);
    if (isSide || (isSteep && !isThatch) || (isSteep && type !== 'hogyo' && normal[2] < 0.05)) {
      const top = roofHeight(shape, p[0], p[1]);
      // Beirada: pontas das telhas, uma clara e uma escura.
      if (isSide && p[2] > top - (isThatch ? 3.4 : 2.2)) {
        if (isThatch) return { tone: Math.floor(p[0] * 1.3 - p[1] * 1.3) % 3 === 0 ? 2 : 1 };
        return { tone: Math.floor(p[0] + p[1]) % 3 === 0 ? lighter(tone) : tone };
      }
      if (p[2] < min[2] + 0.4) return { tone: 2 };
      // Empena: madeira em volta de um reboco claro, com uma viga no meio.
      const beam = Math.abs(across - run) < 0.9 || Math.floor(p[2] - min[2]) % 6 === 0;
      return beam ? { material: 'wood', tone } : { material: gable, tone };
    }
    if (isThatch) {
      if (across > run - 1.6 && type !== 'hogyo') return { material: 'wood', tone };
      return noise((p[0] - p[1]) / 1.4, p[2] / 4) > 0.72 ? { tone: darker(tone) } : { tone };
    }
    // Cumeeira clara e fileiras de telhas que descem até a beirada.
    if (across > run - 1.1 && along > (type === 'hogyo' ? run - 1.1 : 0)) return { tone: 0 };
    const line = Math.abs(normal[0]) > Math.abs(normal[1]) ? p[1] : p[0];
    if (Math.min(along, across) < 1.2 && type !== 'kirizuma' && type !== 'kirizuma_b') {
      return { tone: tone === 2 ? 1 : 0 };
    }
    return Math.floor(line + 64) % 3 === 0 ? { tone: tone === 2 ? 1 : darker(tone) } : { tone };
  };
}
