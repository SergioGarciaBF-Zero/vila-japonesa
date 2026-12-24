import type { BuildingDef } from '../game/catalog';
import { TILE_HEIGHT, TILE_WIDTH, worldToGridExact } from '../iso/coords';

/** Sprite de construção. A base central encosta no vértice inferior da área ocupada. */
export interface BuildingSprite {
  readonly image: HTMLCanvasElement;
  /** Contorno claro, desenhado por cima quando a construção está selecionada. */
  readonly outline: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  /** Coluna do sprite que fica sobre o vértice inferior da área. */
  readonly anchorX: number;
  isOpaque(x: number, y: number): boolean;
}

interface BlockColors {
  readonly light: string;
  readonly base: string;
  readonly shade: string;
}

/** Cores provisórias da F2; a arte definitiva entra na F3. */
const BLOCK_COLORS: readonly BlockColors[] = [
  { light: '#ffd27a', base: '#f0a848', shade: '#c97b34' },
  { light: '#ff9d8a', base: '#e8695c', shade: '#b84848' },
  { light: '#c9a4f0', base: '#9d74cf', shade: '#7350a3' },
  { light: '#8fdcf0', base: '#58b0d6', shade: '#3b82ab' },
  { light: '#fff0cf', base: '#e3c899', shade: '#b8976b' },
];
const OUTLINE_COLOR = '#3d2f4a';
const SELECTED_COLOR = '#fff6dc';

type Face = 'roof' | 'left' | 'right';

/** Desenha um bloco liso com o tamanho e a altura da construção, pixel a pixel. */
export function createBlockSprite(def: BuildingDef, colorIndex: number): BuildingSprite {
  const [cols, rows] = def.footprint;
  const blockHeight = def.art.height;
  const width = ((cols + rows) * TILE_WIDTH) / 2;
  const height = ((cols + rows) * TILE_HEIGHT) / 2 + blockHeight;
  const anchorX = (cols * TILE_WIDTH) / 2;
  const topVertexX = (rows * TILE_WIDTH) / 2;

  const isGround = (x: number, y: number): boolean => {
    const { col, row } = worldToGridExact(x + 0.5 - topVertexX, y + 0.5);
    return col >= 0 && row >= 0 && col < cols && row < rows;
  };
  // Um ponto na altura z aparece z pixels acima do seu lugar no chão.
  const faceAt = (x: number, y: number): Face | null => {
    if (isGround(x, y)) return 'roof';
    for (let z = 1; z <= blockHeight; z++) {
      if (isGround(x, y - z)) return x < anchorX ? 'left' : 'right';
    }
    return null;
  };

  const faces: (Face | null)[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) faces.push(faceAt(x, y));
  }
  const at = (x: number, y: number): Face | null =>
    x >= 0 && y >= 0 && x < width && y < height ? (faces[y * width + x] ?? null) : null;
  const isEdge = (x: number, y: number): boolean =>
    at(x, y) !== null && !(at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1));

  const colors = BLOCK_COLORS[colorIndex % BLOCK_COLORS.length] ?? {
    light: SELECTED_COLOR,
    base: SELECTED_COLOR,
    shade: SELECTED_COLOR,
  };
  // Luz do alto à esquerda: telhado claro, face esquerda média, face direita na sombra.
  const faceColors: Record<Face, string> = {
    roof: colors.light,
    left: colors.base,
    right: colors.shade,
  };

  return {
    width,
    height,
    anchorX,
    isOpaque: (x, y) => at(x, y) !== null,
    image: paintPixels(width, height, (x, y) => {
      const face = at(x, y);
      if (!face) return null;
      return isEdge(x, y) ? OUTLINE_COLOR : faceColors[face];
    }),
    outline: paintPixels(width, height, (x, y) => (isEdge(x, y) ? SELECTED_COLOR : null)),
  };
}

/** Cria uma imagem pixel a pixel: caminhos do Canvas teriam bordas suavizadas. */
export function paintPixels(
  width: number,
  height: number,
  colorAt: (x: number, y: number) => string | null,
): HTMLCanvasElement {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  const context = image.getContext('2d');
  if (!context) throw new Error('Não foi possível criar um sprite.');
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = colorAt(x, y);
      if (color === null) continue;
      context.fillStyle = color;
      context.fillRect(x, y, 1, 1);
    }
  }
  return image;
}
