import { ICONS } from '../art/icons';
import { PALETTE } from '../art/palette';
import { toCanvas, type BuildingSprite, type SpriteStore } from '../art/sprites';
import type { Look } from '../art/looks';
import { checkerTile, outlineTile, plotDiamond } from '../art/terrain';
import { CHUNK_SIZE } from '../core/config';
import type { City } from '../game/city';
import type { BuildingStatus } from '../game/production';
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

export interface SceneBuilding {
  readonly id: number;
  readonly defId: string;
  readonly area: Area;
  readonly hasRoad: boolean;
  readonly look: Look;
  /** Muda com o tempo; atualizado sem reordenar a lista. */
  status: BuildingStatus;
  /** Andamento da obra, de 0 a 1. */
  buildProgress: number;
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
    readonly look: Look;
    readonly area: Area;
    readonly isValid: boolean;
  } | null;
  /** Tile com um baú para abrir. */
  readonly chest: Tile | null;
  /** Blocos de terra à venda, visíveis só durante a escolha. */
  readonly landOptions: readonly Tile[];
  readonly selectedChunk: Tile | null;
}

export interface WorldRenderer {
  draw(context: CanvasRenderingContext2D, scene: WorldScene): void;
  /** Construção cujo desenho cobre o ponto do mundo; a da frente tem prioridade. */
  pickBuilding(buildings: readonly SceneBuilding[], world: Point): number | null;
  /** Construção cujo balão de moeda está a até `margin` pixels lógicos do ponto. */
  pickBubble(buildings: readonly SceneBuilding[], world: Point, margin: number): number | null;
  isOverChest(chest: Tile, world: Point, margin: number): boolean;
  /** Diz se o ponto do mundo cai sobre o desenho de uma construção na área dada. */
  isOverBuilding(defId: string, area: Area, world: Point): boolean;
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
  const noRoadIcon = toCanvas(ICONS.noRoad);
  const noPeopleIcon = toCanvas(ICONS.noPeople);
  const bubble = toCanvas(ICONS.coinBubble);
  const chestImage = toCanvas(ICONS.chest);
  const plusIcon = toCanvas(ICONS.plus);
  // Imagens grandes e pouco usadas: criadas só na primeira compra de terreno.
  let landImages: { option: HTMLCanvasElement; selected: HTMLCanvasElement } | null = null;

  const spriteOf = ({ defId, area, status, look }: SceneBuilding): BuildingSprite =>
    status === 'building' ? sprites.construction(area.cols, area.rows) : sprites.get(defId, look);

  const chestPosition = ({ col, row }: Tile): Point => {
    const center = gridToWorld(col + 0.5, row + 0.5);
    return { x: center.x - Math.ceil(chestImage.width / 2), y: center.y - chestImage.height + 4 };
  };

  const bubblePosition = (building: SceneBuilding): Point => {
    const { area } = building;
    const center = gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2);
    const top = spritePosition(spriteOf(building), area).y;
    return { x: center.x - Math.ceil(bubble.width / 2), y: top - bubble.height + 4 };
  };

  const isOverSprite = (sprite: BuildingSprite, area: Area, world: Point): boolean => {
    const { x, y } = spritePosition(sprite, area);
    return sprite.isOpaque(Math.floor(world.x - x), Math.floor(world.y - y));
  };

  const pickBuilding = (buildings: readonly SceneBuilding[], world: Point): number | null => {
    for (let i = buildings.length - 1; i >= 0; i--) {
      const building = buildings[i];
      if (building && isOverSprite(spriteOf(building), building.area, world)) return building.id;
    }
    return null;
  };

  return {
    pickBuilding,
    isOverBuilding: (defId, area, world) => isOverSprite(sprites.get(defId), area, world),

    isOverChest(chest, world, margin) {
      const { x, y } = chestPosition(chest);
      return (
        world.x >= x - margin &&
        world.y >= y - margin &&
        world.x < x + chestImage.width + margin &&
        world.y < y + chestImage.height + margin
      );
    },

    pickBubble(buildings, world, margin) {
      for (let i = buildings.length - 1; i >= 0; i--) {
        const building = buildings[i];
        if (building?.status !== 'ready') continue;
        const { x, y } = bubblePosition(building);
        const isInside =
          world.x >= x - margin &&
          world.y >= y - margin &&
          world.x < x + bubble.width + margin &&
          world.y < y + bubble.height + margin;
        if (isInside) return building.id;
      }
      return null;
    },

    draw(context, scene) {
      const { camera, view, city, buildings, hoverTile, selectedId, preview } = scene;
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

      const fillWorld = (x: number, y: number, width: number, height: number): void => {
        context.fillRect(origin.x + x * zoom, origin.y + y * zoom, width * zoom, height * zoom);
      };
      const drawProgress = (centerX: number, y: number, progress: number): void => {
        context.fillStyle = PALETTE.ink;
        fillWorld(centerX - 12, y - 3, 24, 6);
        context.fillStyle = PALETTE.slate;
        fillWorld(centerX - 11, y - 2, 22, 4);
        context.fillStyle = PALETTE.yellow;
        fillWorld(centerX - 11, y - 2, Math.round(22 * progress), 4);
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

      if (scene.landOptions.length > 0) {
        landImages ??= {
          option: toCanvas(plotDiamond(CHUNK_SIZE, 'creamLight', false)),
          selected: toCanvas(plotDiamond(CHUNK_SIZE, 'yellowLight', true)),
        };
        for (const option of scene.landOptions) {
          const { selectedChunk } = scene;
          const isSelected = selectedChunk?.col === option.col && selectedChunk.row === option.row;
          const image = isSelected ? landImages.selected : landImages.option;
          const top = gridToWorld(option.col * CHUNK_SIZE, option.row * CHUNK_SIZE);
          drawImage(image, top.x - image.width / 2, top.y);
          drawImage(plusIcon, top.x - 6, top.y + image.height / 2 - 6);
        }
      }
      if (hoverTile) drawTile(hoverSprite, hoverTile.col, hoverTile.row);

      for (const building of buildings) {
        const { id, area } = building;
        const sprite = spriteOf(building);
        const { x, y } = spritePosition(sprite, area);
        drawImage(sprite.image, x, y);
        if (id === selectedId) drawImage(sprite.outline, x, y);
      }

      for (const building of buildings) {
        const { id, area, status } = building;
        if (status === 'ready') {
          const { x, y } = bubblePosition(building);
          drawImage(bubble, x, y);
          continue;
        }
        if (status !== 'no-road' && status !== 'no-people' && status !== 'building') continue;
        const center = gridToWorld(area.col + area.cols / 2, area.row + area.rows / 2);
        const iconY = center.y - TILE_HEIGHT / 2;
        // Escondido atrás de outro prédio, o aviso pareceria ser do prédio da frente.
        if (pickBuilding(buildings, { x: center.x, y: iconY }) !== id) continue;
        if (status === 'building') {
          drawProgress(center.x, iconY, building.buildProgress);
        } else {
          const icon = status === 'no-road' ? noRoadIcon : noPeopleIcon;
          drawImage(icon, center.x - Math.ceil(icon.width / 2), iconY - Math.ceil(icon.height / 2));
        }
      }

      if (scene.chest) {
        const { x, y } = chestPosition(scene.chest);
        drawImage(chestImage, x, y);
      }

      if (preview) {
        const { area, isValid } = preview;
        for (let row = area.row; row < area.row + area.rows; row++) {
          for (let col = area.col; col < area.col + area.cols; col++) {
            drawTile(isValid ? validTile : invalidTile, col, row);
          }
        }
        const sprite = sprites.get(preview.defId, preview.look);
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
