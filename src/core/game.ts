import {
  advanceState,
  buildRoads,
  buyBuilding,
  collectIncome,
  purchaseProblem,
  relocateBuilding,
  sellBuilding,
  sellRoad,
  shiftStateTime,
  speedUpBuilding,
  type PurchaseProblem,
} from '../game/actions';
import { getBuildingDef, type BuildingDef, type Catalog } from '../game/catalog';
import type { City } from '../game/city';
import {
  claimDaily,
  dailyGems,
  dayNumber,
  gainXp,
  levelReward,
  xpForNextLevel,
  type Reward,
} from '../game/progression';
import { createGameState, currentCity, type GameState } from '../game/state';
import type { Tile } from '../iso/coords';
import type { GameData } from './data';
import { parseSave, serializeState, type LoadedSave } from './save';

/** Acontecimentos que a tela e o som mostram ao jogador. */
export type GameEvent =
  | {
      readonly type: 'collected';
      readonly buildingId: number;
      readonly coins: number;
      readonly xp: number;
    }
  | {
      readonly type: 'level-up';
      readonly level: number;
      readonly reward: Reward;
      readonly unlocked: readonly BuildingDef[];
    }
  | { readonly type: 'daily'; readonly gems: number }
  | { readonly type: 'placed'; readonly buildingId: number }
  | { readonly type: 'finished'; readonly buildingId: number }
  | { readonly type: 'road' }
  | { readonly type: 'sold' }
  | { readonly type: 'denied' };

type Listener = (event: GameEvent | null) => void;

/** Guarda o estado, aplica as ações no horário atual e avisa quem estiver ouvindo. */
export class Game {
  readonly catalog: Catalog;
  private readonly listeners: Listener[] = [];
  private current: GameState;
  private lastSeen: number;

  constructor(
    readonly data: GameData,
    private readonly clock: () => number,
    save: LoadedSave | null = null,
  ) {
    this.catalog = data.catalog;
    this.current = save?.state ?? createGameState();
    this.lastSeen = save?.savedAt ?? clock();
    this.act(null, (state, now) => advanceState(state, this.catalog, now));
  }

  get state(): GameState {
    return this.current;
  }

  get city(): City {
    return currentCity(this.current);
  }

  /** Ouve mudanças de estado. `event` é `null` quando a mudança não tem nada especial. */
  subscribe(listener: Listener): void {
    this.listeners.push(listener);
  }

  /**
   * Horário atual. Se o relógio do aparelho voltou, desloca tudo o que estava em andamento,
   * de modo que o tempo decorrido conte como zero e nada fique preso no futuro.
   */
  now(): number {
    const now = this.clock();
    if (now < this.lastSeen) this.current = shiftStateTime(this.current, now - this.lastSeen);
    this.lastSeen = now;
    return now;
  }

  /** Conclui obras vencidas. Chamado de tempos em tempos. */
  tick(): void {
    const before = this.city;
    if (!this.act(null, (state, now) => advanceState(state, this.catalog, now))) return;
    for (const { id, buildEndsAt } of before.buildings) {
      if (buildEndsAt === null) continue;
      const isDone = this.city.buildings.some(
        (after) => after.id === id && after.buildEndsAt === null,
      );
      if (isDone) this.emit({ type: 'finished', buildingId: id });
    }
  }

  problemWith(defId: string): PurchaseProblem | null {
    return purchaseProblem(this.current, this.catalog, getBuildingDef(this.catalog, defId));
  }

  buy(defId: string, tile: Tile): boolean {
    return this.act({ type: 'placed', buildingId: this.city.nextId }, (state, now) =>
      buyBuilding(state, this.data, defId, tile, now),
    );
  }

  move(id: number, tile: Tile): boolean {
    return this.act({ type: 'placed', buildingId: id }, (state, now) =>
      relocateBuilding(state, this.catalog, id, tile, now),
    );
  }

  sell(id: number): boolean {
    return this.act({ type: 'sold' }, (state, now) => sellBuilding(state, this.catalog, id, now));
  }

  addRoads(tiles: readonly Tile[]): boolean {
    return this.act({ type: 'road' }, (state, now) => buildRoads(state, this.catalog, tiles, now));
  }

  removeRoad(tile: Tile): boolean {
    return this.act({ type: 'sold' }, (state, now) => sellRoad(state, this.catalog, tile, now));
  }

  collect(id: number): boolean {
    const now = this.now();
    const result = collectIncome(this.current, this.data, id, now);
    if (!result) return false;
    const { state, coins, xp } = result;
    return this.act({ type: 'collected', buildingId: id, coins, xp }, () => state);
  }

  /** Gemas da recompensa diária ainda não recebida; 0 se já foi. */
  get dailyGems(): number {
    return dailyGems(this.current, dayNumber(new Date(this.now())));
  }

  claimDaily(): boolean {
    return this.act({ type: 'daily', gems: this.dailyGems }, (state, now) =>
      claimDaily(state, dayNumber(new Date(now))),
    );
  }

  /** Sobe um nível de graça. Só para depuração. */
  skipLevel(): void {
    this.act(null, (state) =>
      gainXp(state, this.data.levels, xpForNextLevel(state.level) - state.xp),
    );
  }

  speedUp(id: number): boolean {
    const isDone = this.act({ type: 'finished', buildingId: id }, (state, now) =>
      speedUpBuilding(state, this.catalog, id, now),
    );
    if (!isDone) this.emit({ type: 'denied' });
    return isDone;
  }

  /** Dá moedas ou gemas de graça. Só para depuração. */
  grant({ coins = 0, gems = 0 }: { coins?: number; gems?: number }): void {
    this.act(null, (state) => ({
      ...state,
      coins: state.coins + coins,
      gems: state.gems + gems,
    }));
  }

  setMuted(isMuted: boolean): void {
    this.act(null, (state) => ({ ...state, settings: { ...state.settings, isMuted } }));
  }

  /** Volta a um estado anterior, para desfazer um gesto acidental. */
  restore(previous: GameState): void {
    this.act(null, (_, now) => advanceState(previous, this.catalog, now));
  }

  /** Adianta obras e ciclos, sem mexer no relógio. Só para depuração. */
  skipTime(ms: number): void {
    this.act(null, (state, now) => advanceState(shiftStateTime(state, -ms), this.catalog, now));
  }

  serialize(): string {
    const now = this.now();
    return serializeState(this.current, now);
  }

  /** Troca a partida atual pela de um arquivo. Lança `SaveError` se ele for inválido. */
  importSave(text: string): void {
    const save = parseSave(text, this.catalog);
    this.current = save.state;
    this.lastSeen = save.savedAt;
    this.act(null, (state, now) => advanceState(state, this.catalog, now));
    this.emit(null);
  }

  reset(): void {
    this.act(null, () => createGameState());
  }

  /**
   * Único caminho para mudar o estado. Acerta o relógio antes de ler o estado, pois a correção
   * também o altera. Devolve `false` se a ação não mudou nada.
   */
  private act(
    event: GameEvent | null,
    action: (state: GameState, now: number) => GameState | null,
  ): boolean {
    const now = this.now();
    const next = action(this.current, now);
    if (!next || next === this.current) return false;
    const { level } = this.current;
    this.current = next;
    this.emit(event);
    if (next.level > level) this.emitLevelUp(level, next.level);
    return true;
  }

  /** Junta em um aviso só os níveis ganhos de uma vez. */
  private emitLevelUp(from: number, to: number): void {
    let coins = 0;
    let gems = 0;
    for (let level = from + 1; level <= to; level++) {
      const reward = levelReward(level, this.data.levels);
      coins += reward.coins;
      gems += reward.gems;
    }
    this.emit({
      type: 'level-up',
      level: to,
      reward: { coins, gems },
      unlocked: this.catalog.items.filter((def) => def.level > from && def.level <= to),
    });
  }

  private emit(event: GameEvent | null): void {
    for (const listener of this.listeners) listener(event);
  }
}
