import { forEachVisibleTile, worldOrigin, type Camera, type ViewSize } from '../iso/camera';
import {
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  worldToGrid,
  type GridSize,
  type Tile,
} from '../iso/coords';

/** Cores provisórias da F1; a paleta definitiva entra na F3. */
const COLORS = {
  water: '#2f9fc4',
  grassLight: '#8fd14f',
  grassDark: '#7fc344',
  highlight: '#fff6dc',
};

export interface WorldScene {
  readonly camera: Camera;
  readonly view: ViewSize;
  readonly grid: GridSize;
  readonly highlight: Tile | null;
}

export type WorldRenderer = (context: CanvasRenderingContext2D, scene: WorldScene) => void;

/** Diz se o pixel pertence ao losango, com a mesma conta usada na seleção por toque. */
function isTilePixel(x: number, y: number): boolean {
  const tile = worldToGrid(x + 0.5 - TILE_WIDTH / 2, y + 0.5);
  return tile.col === 0 && tile.row === 0;
}

function isOutlinePixel(x: number, y: number): boolean {
  return (
    isTilePixel(x, y) &&
    !(
      isTilePixel(x - 1, y) &&
      isTilePixel(x + 1, y) &&
      isTilePixel(x, y - 1) &&
      isTilePixel(x, y + 1)
    )
  );
}

/** Desenha pixel a pixel: caminhos do Canvas teriam bordas suavizadas. */
function createTileSprite(
  color: string,
  includes: (x: number, y: number) => boolean,
): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = TILE_WIDTH;
  sprite.height = TILE_HEIGHT;
  const context = sprite.getContext('2d');
  if (!context) throw new Error('Não foi possível criar o sprite do tile.');
  context.fillStyle = color;
  for (let y = 0; y < TILE_HEIGHT; y++) {
    for (let x = 0; x < TILE_WIDTH; x++) {
      if (includes(x, y)) context.fillRect(x, y, 1, 1);
    }
  }
  return sprite;
}

export function createWorldRenderer(): WorldRenderer {
  const grassLight = createTileSprite(COLORS.grassLight, isTilePixel);
  const grassDark = createTileSprite(COLORS.grassDark, isTilePixel);
  const highlightSprite = createTileSprite(COLORS.highlight, isOutlinePixel);

  return (context, { camera, view, grid, highlight }) => {
    const { zoom } = camera;
    const origin = worldOrigin(camera, view);

    const drawTile = (sprite: HTMLCanvasElement, col: number, row: number): void => {
      const world = gridToWorld(col, row);
      context.drawImage(
        sprite,
        origin.x + (world.x - TILE_WIDTH / 2) * zoom,
        origin.y + world.y * zoom,
        TILE_WIDTH * zoom,
        TILE_HEIGHT * zoom,
      );
    };

    // Redimensionar o canvas restaura o padrão, então isto é definido a cada quadro.
    context.imageSmoothingEnabled = false;
    context.fillStyle = COLORS.water;
    context.fillRect(0, 0, view.width, view.height);

    forEachVisibleTile(camera, view, grid, (col, row) => {
      drawTile((col + row) % 2 === 0 ? grassLight : grassDark, col, row);
    });

    if (highlight) drawTile(highlightSprite, highlight.col, highlight.row);
  };
}
