import type { Catalog } from '../game/catalog';
import { forEachVisibleTile, worldOrigin, type Camera, type ViewSize } from '../iso/camera';
import {
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  tileKey,
  worldToGrid,
  type Area,
  type GridSize,
  type Point,
  type Tile,
} from '../iso/coords';
import { createBlockSprite, paintPixels, type BuildingSprite } from './placeholders';

/** Cores provisórias; a paleta definitiva entra na F3. */
const COLORS = {
  water: '#2f9fc4',
  grassLight: '#8fd14f',
  grassDark: '#7fc344',
  road: '#b9b0a6',
  roadEdge: '#978d86',
  highlight: '#fff6dc',
  valid: '#4fe07a',
  invalid: '#f0453f',
  warningText: '#fff6dc',
  warningFill: '#d8433b',
  warningEdge: '#3d2f4a',
};

const PREVIEW_OPACITY = 0.7;

const WARNING_ICON = [
  '..eeeee..',
  '.efffffe.',
  'effftfffe',
  'effftfffe',
  'effftfffe',
  'efffffffe',
  'effftfffe',
  '.efffffe.',
  '..eeeee..',
];
const WARNING_COLORS: Readonly<Record<string, string>> = {
  e: COLORS.warningEdge,
  f: COLORS.warningFill,
  t: COLORS.warningText,
};

export interface SceneBuilding {
  readonly id: number;
  readonly defId: string;
  readonly area: Area;
  readonly hasRoad: boolean;
}

export interface WorldScene {
  readonly camera: Camera;
  readonly view: ViewSize;
  readonly grid: GridSize;
  readonly roads: ReadonlySet<string>;
  /** Já em ordem de desenho, de trás para frente. */
  readonly buildings: readonly SceneBuilding[];
  readonly hoverTile: Tile | null;
  readonly selectedId: number | null;
  readonly preview: {
    readonly defId: string;
    readonly area: Area;
    readonly isValid: boolean;
  } | null;
}

export interface WorldRenderer {
  draw(context: CanvasRenderingContext2D, scene: WorldScene): void;
  /** Construção cujo desenho cobre o ponto do mundo; a da frente tem prioridade. */
  pickBuilding(buildings: readonly SceneBuilding[], world: Point): number | null;
  /** Diz se o ponto do mundo cai sobre o desenho de uma construção na área dada. */
  isOverBuilding(defId: string, area: Area, world: Point): boolean;
}

/** Diz se o pixel pertence ao losango, com a mesma conta usada na seleção por toque. */
function isTilePixel(x: number, y: number): boolean {
  const tile = worldToGrid(x + 0.5 - TILE_WIDTH / 2, y + 0.5);
  return tile.col === 0 && tile.row === 0;
}

function isTileEdge(x: number, y: number): boolean {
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

function createTileSprite(fill: string | null, edge = fill): HTMLCanvasElement {
  return paintPixels(TILE_WIDTH, TILE_HEIGHT, (x, y) => {
    if (!isTilePixel(x, y)) return null;
    return isTileEdge(x, y) ? edge : fill;
  });
}

/** Canto superior esquerdo do sprite, em pixels do mundo. */
function spritePosition(sprite: BuildingSprite, area: Area): Point {
  const bottom = gridToWorld(area.col + area.cols, area.row + area.rows);
  return { x: bottom.x - sprite.anchorX, y: bottom.y - sprite.height };
}

export function createWorldRenderer(catalog: Catalog): WorldRenderer {
  const grassLight = createTileSprite(COLORS.grassLight);
  const grassDark = createTileSprite(COLORS.grassDark);
  const road = createTileSprite(COLORS.road, COLORS.roadEdge);
  const hoverSprite = createTileSprite(null, COLORS.highlight);
  const validTile = createTileSprite(COLORS.valid);
  const invalidTile = createTileSprite(COLORS.invalid);
  const warning = paintPixels(
    WARNING_ICON[0]?.length ?? 0,
    WARNING_ICON.length,
    (x, y) => WARNING_COLORS[WARNING_ICON[y]?.[x] ?? ''] ?? null,
  );
  const sprites = new Map(
    catalog.items.map((def, index) => [def.id, createBlockSprite(def, index)] as const),
  );
  const spriteFor = (defId: string): BuildingSprite => {
    const sprite = sprites.get(defId);
    if (!sprite) throw new Error(`Sprite não encontrado: "${defId}".`);
    return sprite;
  };

  const isOverBuilding = (defId: string, area: Area, world: Point): boolean => {
    const sprite = spriteFor(defId);
    const { x, y } = spritePosition(sprite, area);
    return sprite.isOpaque(Math.floor(world.x - x), Math.floor(world.y - y));
  };

  return {
    isOverBuilding,

    pickBuilding(buildings, world) {
      for (let i = buildings.length - 1; i >= 0; i--) {
        const building = buildings[i];
        if (building && isOverBuilding(building.defId, building.area, world)) return building.id;
      }
      return null;
    },

    draw(context, { camera, view, grid, roads, buildings, hoverTile, selectedId, preview }) {
      const { zoom } = camera;
      const origin = worldOrigin(camera, view);

      const drawImage = (image: HTMLCanvasElement, worldX: number, worldY: number): void => {
        const x = origin.x + worldX * zoom;
        const y = origin.y + worldY * zoom;
        const width = image.width * zoom;
        const height = image.height * zoom;
        if (x >= view.width || y >= view.height || x + width <= 0 || y + height <= 0) return;
        context.drawImage(image, x, y, width, height);
      };
      const drawTile = (image: HTMLCanvasElement, col: number, row: number): void => {
        const top = gridToWorld(col, row);
        drawImage(image, top.x - TILE_WIDTH / 2, top.y);
      };

      // Redimensionar o canvas restaura o padrão, então isto é definido a cada quadro.
      context.imageSmoothingEnabled = false;
      context.fillStyle = COLORS.water;
      context.fillRect(0, 0, view.width, view.height);

      forEachVisibleTile(camera, view, grid, (col, row) => {
        const grass = (col + row) % 2 === 0 ? grassLight : grassDark;
        drawTile(roads.has(tileKey(col, row)) ? road : grass, col, row);
      });
      if (hoverTile) drawTile(hoverSprite, hoverTile.col, hoverTile.row);

      for (const { id, defId, area } of buildings) {
        const sprite = spriteFor(defId);
        const { x, y } = spritePosition(sprite, area);
        drawImage(sprite.image, x, y);
        if (id === selectedId) drawImage(sprite.outline, x, y);
      }

      // Avisos por cima de tudo, para não sumirem atrás de prédios altos.
      for (const { defId, area, hasRoad } of buildings) {
        if (hasRoad) continue;
        const sprite = spriteFor(defId);
        const { y } = spritePosition(sprite, area);
        const center = gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2);
        const roofCenterY = y + ((area.cols + area.rows) * TILE_HEIGHT) / 4;
        drawImage(
          warning,
          center.x - Math.ceil(warning.width / 2),
          roofCenterY - Math.ceil(warning.height / 2),
        );
      }

      if (preview) {
        const { area, isValid } = preview;
        const sprite = spriteFor(preview.defId);
        const { x, y } = spritePosition(sprite, area);
        context.globalAlpha = PREVIEW_OPACITY;
        drawImage(sprite.image, x, y);
        // O chão colorido vai por cima do bloco, para o verde ou vermelho ficar sempre visível.
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            drawTile(isValid ? validTile : invalidTile, col, row);
          }
        }
        context.globalAlpha = 1;
      }
    },
  };
}
