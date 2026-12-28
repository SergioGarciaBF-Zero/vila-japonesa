import { MATERIALS, PALETTE, type ColorName, type MaterialName } from './palette';
import { turnSolid, unturnPoint, unturnVector, type Solid, type Vec } from './solids';

const COLOR_NAMES = Object.keys(PALETTE) as ColorName[];
const COLOR_INDEX = new Map(COLOR_NAMES.map((name, index) => [name, index + 1] as const));

/** Imagem com cores da paleta: 0 é transparente e n é a cor n - 1. */
export interface PixelImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

export function colorIndex(name: ColorName): number {
  return COLOR_INDEX.get(name) ?? 0;
}

export function colorHex(index: number): string | null {
  const name = COLOR_NAMES[index - 1];
  return name ? PALETTE[name] : null;
}

/** Tom: 0 luz, 1 base, 2 sombra. */
export type Tone = 0 | 1 | 2;

export interface Paint {
  readonly material?: MaterialName;
  readonly tone?: Tone;
  /** Cor exata; ignora material e tom. */
  readonly color?: ColorName;
  /** Ponto transparente: aparece o chão do mapa, sem contorno em volta. */
  readonly isClear?: boolean;
  /** Cor deste ponto quando a luz está acesa. */
  readonly glow?: ColorName;
}

/** Decide a cor de um ponto da superfície. `null` deixa um furo. */
export type Painter = (point: Vec, normal: Vec, tone: Tone) => Paint | null;

export interface Part {
  readonly solid: Solid;
  readonly material: MaterialName;
  readonly paint?: Painter;
  /** Chão do terreno: recebe sombras e não ganha contorno escuro. */
  readonly isGround?: boolean;
  /** Letreiro: o que brilha nele fica aceso a noite toda, não só no horário das janelas. */
  readonly isSign?: boolean;
}

/** A peça girada 90 graus para a direita: a luz e a visão continuam onde estavam. */
export function turnPart(part: Part, depth: number): Part {
  const { paint } = part;
  return {
    ...part,
    solid: turnSolid(part.solid, depth),
    ...(paint && {
      paint: (point: Vec, normal: Vec, tone: Tone) =>
        paint(unturnPoint(point, depth), unturnVector(normal), tone),
    }),
  };
}

const VIEW: Vec = [1, 1, 1];
/** Luz do alto à esquerda da tela. */
const LIGHT: Vec = [-0.5, 0.5, 1];
const LIGHT_LENGTH = Math.hypot(...LIGHT);
/** Diferença de profundidade que merece uma linha escura entre duas peças. */
const EDGE_DEPTH = 5;

function toneFor(normal: Vec): Tone {
  const length = Math.sqrt(normal[0] ** 2 + normal[1] ** 2 + normal[2] ** 2) * LIGHT_LENGTH;
  const light = (normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]) / length;
  return light > 0.6 ? 0 : light > 0 ? 1 : 2;
}

export function darker(tone: Tone): Tone {
  return tone === 0 ? 1 : 2;
}

export function lighter(tone: Tone): Tone {
  return tone === 2 ? 1 : 0;
}

export interface Raster extends PixelImage {
  /** Linha do sprite que corresponde a y = 0, o vértice de trás da área. */
  readonly originY: number;
  /** Só os pontos que brilham com a luz acesa, do mesmo tamanho da imagem. */
  readonly lights: Uint8Array;
  /** Dos pontos que brilham, só os dos letreiros. */
  readonly signs: Uint8Array;
}

/**
 * Desenha as peças em uma imagem com a largura exata da área ocupada.
 * O que passar das laterais é cortado, para não atrapalhar a ordem de desenho.
 */
export function rasterize(parts: readonly Part[], widthA: number, widthB: number): Raster {
  const width = widthA + widthB;
  let top = 0;
  for (const { solid } of parts) {
    top = Math.min(top, Math.floor((solid.min[0] + solid.min[1]) / 2 - solid.max[2]) - 1);
  }
  const originY = -top;
  const height = originY + (widthA + widthB) / 2;
  const data = new Uint8Array(width * height);
  const lights = new Uint8Array(width * height);
  const signs = new Uint8Array(width * height);
  const depth = new Float32Array(width * height).fill(-Infinity);
  const owner = new Int16Array(width * height).fill(-1);
  const casters = parts.filter((part) => !part.isGround).map(({ solid }) => solid);

  const draw = (part: Part, partIndex: number): void => {
    const { min, max } = part.solid;
    const x0 = Math.max(0, Math.floor(min[0] - max[1] + widthB));
    const x1 = Math.min(width - 1, Math.ceil(max[0] - min[1] + widthB));
    const y0 = Math.max(0, Math.floor((min[0] + min[1]) / 2 - max[2] + originY));
    const y1 = Math.min(height - 1, Math.ceil((max[0] + max[1]) / 2 - min[2] + originY));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const sx = x + 0.5 - widthB;
        const sy = y + 0.5 - originY;
        const a = sx / 2 + sy;
        const b = sy - sx / 2;
        const i = y * width + x;
        // A linha de visão anda igual nos três eixos: dá para saber, sem a conta da forma, se
        // ela erra a caixa em volta da peça ou se a peça está escondida.
        const exit = Math.min(max[0] - a, max[1] - b, max[2]);
        if (exit < Math.max(min[0] - a, min[1] - b, min[2]) || exit <= (depth[i] ?? 0)) continue;
        const origin: Vec = [a, b, 0];
        const span = part.solid.span(origin, VIEW);
        if (!span || span.exit <= (depth[i] ?? 0)) continue;
        const point: Vec = [origin[0] + span.exit, origin[1] + span.exit, span.exit];
        let tone = toneFor(span.normal);
        if (part.isGround && isShaded(point, casters)) tone = darker(tone);
        const paint = part.paint ? part.paint(point, span.normal, tone) : {};
        if (!paint) continue;
        const ramp = MATERIALS[paint.material ?? part.material];
        data[i] = paint.isClear ? 0 : colorIndex(paint.color ?? ramp[paint.tone ?? tone]);
        lights[i] = paint.glow ? colorIndex(paint.glow) : 0;
        signs[i] = part.isSign ? (lights[i] ?? 0) : 0;
        depth[i] = span.exit;
        owner[i] = partIndex;
      }
    }
  };
  // O chão vai por último: não se calcula a sombra do que vai ficar escondido.
  for (const isGround of [false, true]) {
    parts.forEach((part, i) => {
      if (Boolean(part.isGround) === isGround) draw(part, i);
    });
  }

  addOutline(data, lights, depth, owner, parts, width, height);
  // O contorno apaga a luz; o letreiro acompanha.
  signs.forEach((_, i) => {
    if (!lights[i]) signs[i] = 0;
  });
  return cropTop({ width, height, data, lights, signs, originY });
}

function isShaded(point: Vec, casters: readonly Solid[]): boolean {
  const [a, b, z] = point;
  return casters.some((solid) => {
    const { min, max } = solid;
    // A luz sobe 1 a cada meio passo para trás em `a` e para a frente em `b`: a sombra não
    // passa deste retângulo no chão.
    const reach = (max[2] - z) / 2;
    if (reach < 0 || a < min[0] || a > max[0] + reach || b > max[1] || b < min[1] - reach) {
      return false;
    }
    const span = solid.span(point, LIGHT);
    return span !== null && span.exit > 1;
  });
}

function addOutline(
  data: Uint8Array,
  lights: Uint8Array,
  depth: Float32Array,
  owner: Int16Array,
  parts: readonly Part[],
  width: number,
  height: number,
): void {
  const ink = colorIndex('ink');
  const marks: number[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const own = owner[i] ?? -1;
      const isEdge = (n: number, isInside: boolean): boolean => {
        // Borda da imagem: a própria peça escurece, senão ficaria sem contorno.
        if (!isInside) return Boolean(data[i]) && !parts[own]?.isGround;
        const other = data[n] ? (owner[n] ?? -1) : -1;
        if (other < 0 || other === own || parts[other]?.isGround) return false;
        return own < 0 || (depth[n] ?? 0) - (depth[i] ?? 0) > EDGE_DEPTH;
      };
      if (
        isEdge(i - 1, x > 0) ||
        isEdge(i + 1, x < width - 1) ||
        isEdge(i - width, y > 0) ||
        isEdge(i + width, y < height - 1)
      ) {
        marks.push(i);
      }
    }
  }
  for (const i of marks) {
    data[i] = ink;
    lights[i] = 0;
  }
}

function cropTop(raster: Raster): Raster {
  const { width, height, data, lights, signs, originY } = raster;
  let firstRow = 0;
  while (
    firstRow < height - 1 &&
    !data.subarray(firstRow * width, (firstRow + 1) * width).some(Boolean)
  ) {
    firstRow++;
  }
  return {
    width,
    height: height - firstRow,
    data: data.slice(firstRow * width),
    lights: lights.slice(firstRow * width),
    signs: signs.slice(firstRow * width),
    originY: originY - firstRow,
  };
}
