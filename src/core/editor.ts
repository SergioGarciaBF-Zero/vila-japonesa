import type { Catalog } from '../game/catalog';
import {
  addRoads,
  areaFor,
  checkPlacement,
  findBuilding,
  moveBuilding,
  placeBuilding,
  removeBuilding,
  removeRoad,
  type City,
  type PlacementCheck,
} from '../game/city';
import { tileLine, type Area, type Tile } from '../iso/coords';

export type Tool = 'build' | 'road' | 'move' | 'remove';

/** O que o jogador está fazendo agora. */
export type Mode =
  | { readonly kind: 'idle'; readonly selectedId: number | null }
  | { readonly kind: 'catalog' }
  | { readonly kind: 'placing'; readonly defId: string; readonly tile: Tile }
  | { readonly kind: 'pick-move' }
  | {
      readonly kind: 'moving';
      readonly buildingId: number;
      readonly defId: string;
      readonly tile: Tile;
    }
  | { readonly kind: 'road' }
  | { readonly kind: 'remove'; readonly pendingId: number | null };

export interface Preview {
  readonly defId: string;
  readonly area: Area;
  readonly check: PlacementCheck;
}

/** Traço com até este número de tiles é desfeito se virar um gesto de dois dedos. */
const ACCIDENTAL_STROKE_TILES = 3;

const IDLE: Mode = { kind: 'idle', selectedId: null };

/** Controla as ferramentas de construção. Não conhece a tela nem o DOM. */
export class Editor {
  mode: Mode = IDLE;
  private stroke: { last: Tile; before: City; tiles: number } | null = null;

  constructor(
    private readonly catalog: Catalog,
    public city: City,
    private readonly onChange: () => void,
  ) {}

  /** Construção em prévia, ao colocar ou mover. */
  get preview(): Preview | null {
    const { mode } = this;
    if (mode.kind !== 'placing' && mode.kind !== 'moving') return null;
    const area = areaFor(this.catalog, mode.defId, mode.tile);
    const ignoreId = mode.kind === 'moving' ? mode.buildingId : null;
    return {
      defId: mode.defId,
      area,
      check: checkPlacement(this.city, this.catalog, area, ignoreId),
    };
  }

  /** Ativa a ferramenta; se já estiver ativa, desliga. */
  chooseTool(tool: Tool): void {
    if (this.activeTool === tool) {
      this.setMode(IDLE);
      return;
    }
    const modes: Record<Tool, Mode> = {
      build: { kind: 'catalog' },
      road: { kind: 'road' },
      move: { kind: 'pick-move' },
      remove: { kind: 'remove', pendingId: null },
    };
    this.setMode(modes[tool]);
  }

  get activeTool(): Tool | null {
    switch (this.mode.kind) {
      case 'idle':
        return null;
      case 'catalog':
      case 'placing':
        return 'build';
      case 'pick-move':
      case 'moving':
        return 'move';
      case 'road':
      case 'remove':
        return this.mode.kind;
    }
  }

  /** Começa a colocar uma construção, com a prévia centralizada em `center`. */
  startPlacing(defId: string, center: Tile): void {
    this.setMode({ kind: 'placing', defId, tile: this.centered(defId, center) });
  }

  startMoving(id: number): void {
    const building = findBuilding(this.city, id);
    if (!building) return;
    this.setMode({
      kind: 'moving',
      buildingId: id,
      defId: building.defId,
      tile: building.tile,
    });
  }

  askRemoval(id: number): void {
    if (findBuilding(this.city, id)) this.setMode({ kind: 'remove', pendingId: id });
  }

  movePreviewTo(tile: Tile): void {
    const { mode } = this;
    if (mode.kind !== 'placing' && mode.kind !== 'moving') return;
    if (mode.tile.col === tile.col && mode.tile.row === tile.row) return;
    this.setMode({ ...mode, tile });
  }

  /** Toque no mapa: o tile tocado e a construção sob o dedo, se houver. */
  tap(tile: Tile, buildingId: number | null): void {
    const { mode } = this;
    switch (mode.kind) {
      case 'idle':
      case 'catalog':
        this.setMode({ kind: 'idle', selectedId: buildingId });
        break;
      case 'placing':
      case 'moving':
        this.movePreviewTo(this.centered(mode.defId, tile));
        break;
      case 'pick-move':
        if (buildingId !== null) this.startMoving(buildingId);
        break;
      case 'road':
        this.setCity(addRoads(this.city, this.catalog, [tile]));
        break;
      case 'remove':
        if (buildingId !== null) this.askRemoval(buildingId);
        else if (mode.pendingId !== null) this.setMode({ kind: 'remove', pendingId: null });
        else this.setCity(removeRoad(this.city, tile));
        break;
    }
  }

  /** Confirma a prévia ou a remoção pendente. */
  confirm(): void {
    const { mode } = this;
    if (mode.kind === 'placing' || mode.kind === 'moving') {
      if (this.preview?.check !== 'ok') return;
      this.city =
        mode.kind === 'placing'
          ? placeBuilding(this.city, this.catalog, mode.defId, mode.tile)
          : moveBuilding(this.city, this.catalog, mode.buildingId, mode.tile);
      this.setMode(IDLE);
    } else if (mode.kind === 'remove' && mode.pendingId !== null) {
      this.city = removeBuilding(this.city, mode.pendingId);
      this.setMode({ kind: 'remove', pendingId: null });
    }
  }

  /** Volta um passo: da confirmação para a ferramenta, ou da ferramenta para o mapa. */
  cancel(): void {
    const isPending = this.mode.kind === 'remove' && this.mode.pendingId !== null;
    this.setMode(isPending ? { kind: 'remove', pendingId: null } : IDLE);
  }

  beginRoadStroke(tile: Tile): void {
    this.stroke = { last: tile, before: this.city, tiles: 1 };
    this.setCity(addRoads(this.city, this.catalog, [tile]));
  }

  extendRoadStroke(tile: Tile): void {
    const { stroke } = this;
    if (!stroke || (stroke.last.col === tile.col && stroke.last.row === tile.row)) return;
    const line = tileLine(stroke.last, tile);
    this.stroke = { ...stroke, last: tile, tiles: stroke.tiles + line.length - 1 };
    this.setCity(addRoads(this.city, this.catalog, line));
  }

  /** `interrupted` indica que o gesto virou pinça: um traço curto foi sem querer. */
  endRoadStroke(interrupted: boolean): void {
    const { stroke } = this;
    this.stroke = null;
    if (stroke && interrupted && stroke.tiles <= ACCIDENTAL_STROKE_TILES) {
      this.setCity(stroke.before);
    }
  }

  private centered(defId: string, center: Tile): Tile {
    const { cols, rows } = areaFor(this.catalog, defId, center);
    return {
      col: center.col - Math.floor((cols - 1) / 2),
      row: center.row - Math.floor((rows - 1) / 2),
    };
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    this.onChange();
  }

  private setCity(city: City): void {
    if (city === this.city) return;
    this.city = city;
    this.onChange();
  }
}
