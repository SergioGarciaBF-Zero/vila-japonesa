import { tintAt } from '../art/daylight';
import { ICONS } from '../art/icons';
import { PALETTE, type ColorName } from '../art/palette';
import { toCanvas, type BuildingSprite, type SpriteStore } from '../art/sprites';
import type { Look } from '../art/looks';
import { areaOutline, checkerTile, OUTLINE_MARGIN, outlineTile, plotDiamond } from '../art/terrain';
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
import type { RoadTypes } from '../game/road-types';
import type { Terrains } from '../game/terrains';
import { puff } from './effects';
import { createGroundLayer, shoreOffset } from './ground';
import { createNightLights } from './night';
import type { WalkerSprite } from './walkers';
import { createWilds, depthOf } from './wilds';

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

type DrawImage = (image: HTMLCanvasElement, worldX: number, worldY: number) => void;

/** Camada extra que sabe se desenhar no mundo. */
export type Layer = (drawImage: DrawImage) => void;

/** Diz se a construção fica na frente de quem está em um tile de rua, e não ao lado. */
function isInFront({ col, row, cols, rows }: Area, tile: Tile): boolean {
  if (col <= tile.col && row <= tile.row) return false;
  // Faixa vertical da tela que a construção ocupa, com folga para a largura de um carro.
  const across = tile.col - tile.row;
  return across > col - row - rows - 1 && across < col + cols - row + 1;
}

export interface WorldScene {
  readonly camera: Camera;
  readonly view: ViewSize;
  readonly city: City;
  /** Já em ordem de desenho, de trás para frente. */
  readonly buildings: readonly SceneBuilding[];
  readonly hoverTile: Tile | null;
  /** Construção debaixo do mouse: a base dela ganha um contorno. */
  readonly hoverId: number | null;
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
  /** Quadro da animação ambiente; parado, nada se mexe. */
  readonly frame: number;
  /** Moradores e carros, de trás para frente. */
  readonly walkers: readonly WalkerSprite[];
  /** Construções apagadas, para ver as ruas. */
  readonly isRoadView: boolean;
  /** Hora na cidade, de 0 a 24: dá a cor da luz. */
  readonly hour: number;
  /** Efeitos por cima de tudo. */
  readonly effects: Layer;
}

export interface WorldRenderer {
  draw(context: CanvasRenderingContext2D, scene: WorldScene): void;
  /** Construção cujo desenho cobre o ponto do mundo; a da frente tem prioridade. */
  pickBuilding(buildings: readonly SceneBuilding[], world: Point): number | null;
  /** Construção cujo balão de coleta está a até `margin` pixels lógicos do ponto. */
  pickBubble(buildings: readonly SceneBuilding[], world: Point, margin: number): number | null;
  /** Ponto do mundo no alto do desenho de uma construção. */
  topOf(building: SceneBuilding): Point;
  isOverChest(chest: Tile, world: Point, margin: number): boolean;
  /** Diz se o ponto do mundo cai sobre o desenho de uma construção na área dada. */
  isOverBuilding(defId: string, area: Area, world: Point): boolean;
}

/** Canto superior esquerdo do sprite, em pixels do mundo. */
function spritePosition(sprite: BuildingSprite, area: Area): Point {
  const bottom = gridToWorld(area.col + area.cols, area.row + area.rows);
  return { x: bottom.x - sprite.anchorX, y: bottom.y - sprite.height };
}

/** Fumaça que sobe em pequenas nuvens. `frame` parado em 0 desenha uma só. */
function drawSmoke(
  drawImage: DrawImage,
  x: number,
  y: number,
  frame: number,
  color: ColorName = 'mist',
): void {
  const cycle = 24;
  for (const offset of [0, cycle / 2]) {
    const age = (frame + offset) % cycle;
    const size = Math.floor((age / cycle) * 4);
    const image = puff(size, color);
    const sway = Math.round(Math.sin(age / 4) * 1.5);
    drawImage(image, x - (image.width >> 1) + sway, y - Math.floor(age / 2) - image.height);
  }
}

/** Folga acima da construção mais alta: serve só para saber se ela pode estar na tela. */
const MAX_SPRITE_HEIGHT = 200;

/** Opacidade das construções na visão das ruas. */
const FADED = 0.45;

export function createWorldRenderer(
  sprites: SpriteStore,
  /** Construções que ficam acesas a noite toda. */
  isLamp: (defId: string) => boolean,
  roadTypes: RoadTypes,
  terrains: Terrains,
  /** Pede outro quadro, para terminar o que ainda está sendo desenhado. */
  onPending: () => void,
): WorldRenderer {
  const ground = createGroundLayer(roadTypes, terrains);
  const wilds = createWilds(terrains);
  const hoverSprite = toCanvas(outlineTile('white'));
  const validTile = toCanvas(checkerTile('greenDark'));
  const invalidTile = toCanvas(checkerTile('red'));
  const noRoadIcon = toCanvas(ICONS.noRoad);
  const noPeopleIcon = toCanvas(ICONS.noPeople);
  const bubble = toCanvas(ICONS.cashBubble);
  const chestImage = toCanvas(ICONS.chest);
  const plusIcon = toCanvas(ICONS.plus);
  // Imagens grandes e pouco usadas: criadas só na primeira compra de terreno.
  let landImages: { option: HTMLCanvasElement; selected: HTMLCanvasElement } | null = null;

  const outlines = new Map<string, HTMLCanvasElement>();
  /** Contorno da base, um por tamanho, feito na primeira vez que aparece. */
  const outlineOf = ({ cols, rows }: Area, isDotted: boolean): HTMLCanvasElement => {
    const key = `${cols}x${rows}:${isDotted}`;
    const image = outlines.get(key) ?? toCanvas(areaOutline(cols, rows, isDotted));
    outlines.set(key, image);
    return image;
  };

  /** Trecho do mundo na tela no último quadro. */
  let shown: { min: Point; max: Point } = { min: { x: 0, y: 0 }, max: { x: 0, y: 0 } };
  const isInView = ({ col, row, cols, rows }: Area): boolean => {
    const { x, y } = gridToWorld(col + cols, row + rows);
    return (
      x + (rows * TILE_WIDTH) / 2 > shown.min.x &&
      x - (cols * TILE_WIDTH) / 2 < shown.max.x &&
      y > shown.min.y &&
      y - MAX_SPRITE_HEIGHT < shown.max.y
    );
  };

  const spriteOf = ({ defId, area, status, look }: SceneBuilding): BuildingSprite =>
    status === 'building'
      ? sprites.construction(area.cols, area.rows)
      : sprites.forMap(defId, look, isInView(area));

  /**
   * Quem é desenhado entre as construções: em cada posição da lista delas, o que fica logo atrás
   * daquela construção; -1 é depois de todas.
   */
  type Between = ReadonlyMap<number, readonly WalkerSprite[]>;
  let passersBy: Between = new Map();
  /** O mesmo, só com árvores, pedras e plantas, que quase nunca mudam. */
  let wildsBetween: Between = new Map();
  let lastWilds: readonly WalkerSprite[] | null = null;
  const placeBetween = (
    sprites: readonly WalkerSprite[],
    buildings: readonly SceneBuilding[],
  ): Map<number, WalkerSprite[]> => {
    const result = new Map<number, WalkerSprite[]>();
    for (const sprite of sprites) {
      const next = buildings.findIndex(({ area }) => isInFront(area, sprite.tile));
      const list = result.get(next);
      if (list) list.push(sprite);
      else result.set(next, [sprite]);
    }
    return result;
  };
  let lastWalkers: readonly WalkerSprite[] | null = null;
  let lastBuildings: readonly SceneBuilding[] | null = null;

  /** Construções da visão das ruas, em um pixel por pixel do mundo. */
  let fadedLayer: HTMLCanvasElement | null = null;
  /**
   * Todas as construções juntas em uma imagem: apagar uma por uma deixaria as sobrepostas mais
   * fortes, escondendo a rua.
   */
  const paintFaded = (
    buildings: readonly SceneBuilding[],
    left: number,
    top: number,
    width: number,
    height: number,
  ): HTMLCanvasElement => {
    fadedLayer ??= document.createElement('canvas');
    // Mudar o tamanho também limpa a imagem.
    fadedLayer.width = width;
    fadedLayer.height = height;
    const context = fadedLayer.getContext('2d');
    if (!context) throw new Error('Não foi possível criar a visão das ruas.');
    for (const building of buildings) {
      const sprite = spriteOf(building);
      const position = spritePosition(sprite, building.area);
      const x = position.x - left;
      const y = position.y - top;
      if (x < width && y < height && x + sprite.width > 0 && y + sprite.height > 0) {
        context.drawImage(sprite.image, x, y);
      }
    }
    return fadedLayer;
  };

  const nightLights = createNightLights(
    spriteOf,
    (sprite, { area }) => spritePosition(sprite, area),
    isLamp,
  );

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

    topOf(building) {
      const { x, y } = bubblePosition(building);
      return { x: x + (bubble.width >> 1), y };
    },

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
      const { camera, view, city, buildings, hoverTile, hoverId, selectedId, preview } = scene;
      const { zoom } = camera;
      const origin = worldOrigin(camera, view);
      shown = visibleWorld(camera, view);
      sprites.beginFrame();

      const drawImage: DrawImage = (image, worldX, worldY) => {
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

      const water = ground.sea(scene.frame);
      const { min, max } = shown;
      // O mar inteiro desliza devagar para o lado; a textura se repete, então não há emenda.
      const drift = Math.floor(scene.frame / 6) % water.width;
      const firstX = Math.floor((min.x - drift) / water.width) * water.width + drift;
      for (let y = Math.floor(min.y / water.height) * water.height; y < max.y; y += water.height) {
        for (let x = firstX; x < max.x; x += water.width) {
          drawImage(water, x, y);
        }
      }
      const isChunkInView = ({ x, y }: Point): boolean =>
        x < max.x &&
        y < max.y &&
        x + CHUNK_SIZE * TILE_WIDTH > min.x &&
        y + CHUNK_SIZE * TILE_HEIGHT > min.y;
      for (const { image, position } of ground.chunks(city, isChunkInView, onPending)) {
        if (image) drawImage(image, position.x, position.y);
      }
      const shoreY = shoreOffset(scene.frame);
      const tileWidth = TILE_WIDTH * zoom;
      const tileHeight = TILE_HEIGHT * zoom;
      for (const { position, strip } of ground.shores(city)) {
        const x = origin.x + position.x * zoom;
        const y = origin.y + position.y * zoom;
        if (x >= view.width || y >= view.height || x + tileWidth <= 0 || y + tileHeight <= 0)
          continue;
        context.drawImage(strip, 0, shoreY, TILE_WIDTH, TILE_HEIGHT, x, y, tileWidth, tileHeight);
      }

      const { objects, piers, ripples } = wilds.of(city, buildings);
      for (const { x, y, phase } of ripples) {
        const image = wilds.ripple(scene.frame, phase);
        if (image) drawImage(image, x, y);
      }
      for (const { image, x, y } of piers) drawImage(image, x, y);

      if (scene.landOptions.length > 0) {
        landImages ??= {
          option: toCanvas(plotDiamond(CHUNK_SIZE, 'creamLight', true)),
          selected: toCanvas(plotDiamond(CHUNK_SIZE, 'yellowLight', false)),
        };
        for (const option of scene.landOptions) {
          const { selectedChunk } = scene;
          const isSelected = selectedChunk?.col === option.col && selectedChunk.row === option.row;
          const image = isSelected ? landImages.selected : landImages.option;
          const top = gridToWorld(option.col * CHUNK_SIZE, option.row * CHUNK_SIZE);
          drawImage(image, top.x - image.width / 2, top.y);
          if (!isSelected) drawImage(plusIcon, top.x - 6, top.y + image.height / 2 - 6);
        }
      }
      if (hoverTile) drawTile(hoverSprite, hoverTile.col, hoverTile.row);

      // Cada um é desenhado logo antes da primeira construção que está na frente dele.
      const isNewLayout = buildings !== lastBuildings || objects !== lastWilds;
      if (isNewLayout) wildsBetween = placeBetween(objects, buildings);
      if (isNewLayout || scene.walkers !== lastWalkers) {
        const merged = placeBetween(scene.walkers, buildings);
        for (const [next, plants] of wildsBetween) {
          const others = merged.get(next) ?? [];
          // Só mistura de novo quando há dos dois.
          const list = [...plants, ...others];
          if (others.length > 0) list.sort((one, other) => depthOf(one) - depthOf(other));
          merged.set(next, list);
        }
        passersBy = merged;
        lastWalkers = scene.walkers;
        lastBuildings = buildings;
        lastWilds = objects;
      }
      const drawPassersBy = (next: number): void => {
        for (const { image, x, y } of passersBy.get(next) ?? []) drawImage(image, x, y);
      };

      if (scene.isRoadView) {
        for (const { image, x, y } of scene.walkers) drawImage(image, x, y);
        const left = Math.floor(min.x);
        const top = Math.floor(min.y);
        const width = Math.ceil(max.x) - left;
        const height = Math.ceil(max.y) - top;
        context.globalAlpha = FADED;
        drawImage(paintFaded(buildings, left, top, width, height), left, top);
        context.globalAlpha = 1;
      }
      const drawOutline = (area: Area, isDotted: boolean): void => {
        const { x, y } = gridToWorld(area.col, area.row);
        const left = x - area.rows * (TILE_WIDTH / 2) - OUTLINE_MARGIN * 2;
        drawImage(outlineOf(area, isDotted), left, y - OUTLINE_MARGIN);
      };
      const solidBuildings = scene.isRoadView ? [] : buildings;
      solidBuildings.forEach((building, index) => {
        drawPassersBy(index);
        const { id, area } = building;
        const sprite = spriteOf(building);
        const { x, y } = spritePosition(sprite, area);
        const isSelected = id === selectedId;
        if (id === hoverId) drawOutline(area, false);
        // O contorno da seleção foi feito para o primeiro quadro.
        const phase = isSelected ? 0 : (Math.floor(scene.frame / 3) + id) % sprite.frames.length;
        const image = sprite.frames[phase] ?? sprite.image;
        const bottom = y + sprite.height;
        drawImage(image, x, bottom - image.height);
        if (isSelected) drawImage(sprite.outline, x, y);
        sprite.vents.forEach((vent, i) => {
          drawSmoke(drawImage, x + vent.x, bottom - vent.up, scene.frame + id * 5 + i * 7);
        });
        if (building.status === 'building') {
          const left = gridToWorld(area.col, area.row + area.rows);
          const right = gridToWorld(area.col + area.cols, area.row);
          drawSmoke(drawImage, left.x + 10, left.y, scene.frame + id * 5, 'cream');
          drawSmoke(drawImage, right.x - 10, right.y, scene.frame + id * 5 + 9, 'cream');
        }
      });
      if (!scene.isRoadView) drawPassersBy(-1);
      // O que o prédio e os vizinhos escondem aparece pontilhado: dá para ver a base inteira.
      const hovered = solidBuildings.find(({ id }) => id === hoverId);
      if (hovered) drawOutline(hovered.area, true);

      // A luz do dia tinge só o mapa: balões, avisos e a prévia continuam bem visíveis.
      const tint = tintAt(scene.hour);
      if (tint.some((part) => part < 255)) {
        context.globalCompositeOperation = 'multiply';
        context.fillStyle = `rgb(${tint.join(' ')})`;
        context.fillRect(0, 0, view.width, view.height);
        context.globalCompositeOperation = 'source-over';
        if (scene.isRoadView) context.globalAlpha = FADED;
        nightLights.draw(drawImage, buildings, scene.hour, { min, max });
        context.globalAlpha = 1;
      }

      for (const building of buildings) {
        const { id, area, status } = building;
        // Na visão das ruas, só interessa saber a quem falta rua.
        if (scene.isRoadView && status !== 'no-road') continue;
        if (status === 'ready') {
          const { x, y } = bubblePosition(building);
          // Pula de leve, cada balão em um momento.
          const hop = [0, 0, 1, 2, 2, 1][Math.floor(scene.frame / 2 + id * 1.7) % 6] ?? 0;
          drawImage(bubble, x, y - hop);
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

      scene.effects(drawImage);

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
