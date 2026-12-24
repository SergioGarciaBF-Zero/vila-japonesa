import { PALETTE, type ColorName } from '../art/palette';
import { colorIndex } from '../art/raster';
import { toCanvas, type BuildingSprite, type SpriteStore } from '../art/sprites';
import { checkerTile, outlineTile } from '../art/terrain';
import type { City } from '../game/city';
import { visibleWorld, worldOrigin, type Camera, type ViewSize } from '../iso/camera';
import {
  gridToWorld,
  TILE_HEIGHT,
  TILE_WIDTH,
  type Area,
  type Point,
  type Tile,
} from '../iso/coords';
import { createGroundLayer } from './ground';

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
const WARNING_COLORS: Readonly<Record<string, ColorName>> = { e: 'ink', f: 'red', t: 'white' };

export interface SceneBuilding {
  readonly id: number;
  readonly defId: string;
  readonly area: Area;
  readonly hasRoad: boolean;
}

export interface WorldScene {
  readonly camera: Camera;
  readonly view: ViewSize;
  readonly city: City;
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

/** Converte um desenho em texto para imagem; pontos são transparentes. */
function iconFromRows(
  rows: readonly string[],
  colors: Readonly<Record<string, ColorName>>,
): HTMLCanvasElement {
  const width = rows[0]?.length ?? 0;
  const data = new Uint8Array(width * rows.length);
  rows.forEach((row, y) => {
    [...row].forEach((symbol, x) => {
      const color = colors[symbol];
      if (color) data[y * width + x] = colorIndex(color);
    });
  });
  return toCanvas({ width, height: rows.length, data });
}

/** Canto superior esquerdo do sprite, em pixels do mundo. */
function spritePosition(sprite: BuildingSprite, area: Area): Point {
  const bottom = gridToWorld(area.col + area.cols, area.row + area.rows);
  return { x: bottom.x - sprite.anchorX, y: bottom.y - sprite.height };
}

export function createWorldRenderer(sprites: SpriteStore): WorldRenderer {
  const ground = createGroundLayer();
  const hoverSprite = toCanvas(outlineTile('white'));
  const validTile = toCanvas(checkerTile('greenDark'));
  const invalidTile = toCanvas(checkerTile('red'));
  const warning = iconFromRows(WARNING_ICON, WARNING_COLORS);

  const isOverBuilding = (defId: string, area: Area, world: Point): boolean => {
    const sprite = sprites.get(defId);
    const { x, y } = spritePosition(sprite, area);
    return sprite.isOpaque(Math.floor(world.x - x), Math.floor(world.y - y));
  };

  const pickBuilding = (buildings: readonly SceneBuilding[], world: Point): number | null => {
    for (let i = buildings.length - 1; i >= 0; i--) {
      const building = buildings[i];
      if (building && isOverBuilding(building.defId, building.area, world)) return building.id;
    }
    return null;
  };

  return {
    isOverBuilding,
    pickBuilding,

    draw(context, { camera, view, city, buildings, hoverTile, selectedId, preview }) {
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
      context.fillStyle = PALETTE.teal;
      context.fillRect(0, 0, view.width, view.height);

      const { water } = ground;
      const { min, max } = visibleWorld(camera, view);
      for (let y = Math.floor(min.y / water.height) * water.height; y < max.y; y += water.height) {
        for (let x = Math.floor(min.x / water.width) * water.width; x < max.x; x += water.width) {
          drawImage(water, x, y);
        }
      }
      for (const { image, position } of ground.chunks(city))
        drawImage(image, position.x, position.y);
      if (hoverTile) drawTile(hoverSprite, hoverTile.col, hoverTile.row);

      for (const { id, defId, area } of buildings) {
        const sprite = sprites.get(defId);
        const { x, y } = spritePosition(sprite, area);
        drawImage(sprite.image, x, y);
        if (id === selectedId) drawImage(sprite.outline, x, y);
      }

      for (const { id, area, hasRoad } of buildings) {
        if (hasRoad) continue;
        const center = gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2);
        const iconY = center.y - TILE_HEIGHT / 2;
        // Escondido atrás de outro prédio, o aviso pareceria ser do prédio da frente.
        if (pickBuilding(buildings, { x: center.x, y: iconY }) !== id) continue;
        drawImage(
          warning,
          center.x - Math.ceil(warning.width / 2),
          iconY - Math.ceil(warning.height / 2),
        );
      }

      if (preview) {
        const { area, isValid } = preview;
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            drawTile(isValid ? validTile : invalidTile, col, row);
          }
        }
        const sprite = sprites.get(preview.defId);
        const { x, y } = spritePosition(sprite, area);
        drawImage(sprite.ghost, x, y);
        // O chão colorido também aparece nos pixels vazios da prévia quadriculada.
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            const isBorder = row === area.row + area.rows - 1 || col === area.col + area.cols - 1;
            if (isBorder) drawTile(isValid ? validTile : invalidTile, col, row);
          }
        }
      }
    },
  };
}
