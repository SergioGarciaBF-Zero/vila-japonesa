import {
  advanceState,
  buildRoads,
  buyBuilding,
  collectIncome,
  purchaseProblem,
  relocateBuilding,
  rotateBuilding,
  repaintBuilding,
  sellBuilding,
  sellRoad,
  shiftStateTime,
  speedUpBuilding,
  upgradeBuilding,
  type PurchaseProblem,
} from '../game/actions';
import { getBuildingDef, type BuildingDef, type Catalog } from '../game/catalog';
import { openChest, spawnChest, updateChest } from '../game/chest';
import type { City } from '../game/city';
import { dayTime, deviceDayTime, type DayTime } from '../game/daytime';
import { buyIsland, expandCity, visitIsland } from '../game/expansion';
import { withLandmarks } from '../game/landmarks';
import { claimMission, fillMissions, isMissionDone, swapMission } from '../game/missions';
import { getRoadType } from '../game/road-types';
import { getTerrain } from '../game/terrains';
import {
  claimDaily,
  dailyGems,
  dayNumber,
  gainXp,
  levelReward,
  xpForNextLevel,
  type FeatureLevels,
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
      readonly features: readonly (keyof FeatureLevels)[];
    }
  | { readonly type: 'daily'; readonly gems: number }
  | { readonly type: 'chest-found' }
  | { readonly type: 'chest'; readonly gems: number }
  | { readonly type: 'upgraded'; readonly buildingId: number }
  | { readonly type: 'painted'; readonly buildingId: number }
  | { readonly type: 'expanded' }
  | { readonly type: 'island' }
  /** Uma missão acabou de ser cumprida e espera o jogador receber o prêmio. */
  | { readonly type: 'mission-ready' }
  | { readonly type: 'mission-claimed' }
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
    this.current = this.prepare(save?.state ?? createGameState(clock()));
    this.lastSeen = save?.savedAt ?? clock();
    this.act(null, (state, now) => this.advance(state, now));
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
    if (!this.act(null, (state, now) => this.advance(state, now))) return;
    for (const { id, buildEndsAt } of before.buildings) {
      if (buildEndsAt === null) continue;
      const isDone = this.city.buildings.some(
        (after) => after.id === id && after.buildEndsAt === null,
      );
      if (isDone) this.emit({ type: 'finished', buildingId: id });
    }
  }

  /** Dia, hora e fase do dia na cidade. */
  get dayTime(): DayTime {
    const now = this.now();
    const { midnight, settings } = this.current;
    return (settings.isClockSynced ? deviceDayTime : dayTime)(midnight, now);
  }

  problemWith(defId: string): PurchaseProblem | null {
    return purchaseProblem(this.current, this.catalog, getBuildingDef(this.catalog, defId));
  }

  buy(defId: string, tile: Tile, turn = 0): boolean {
    return this.act({ type: 'placed', buildingId: this.city.nextId }, (state, now) =>
      buyBuilding(state, this.data, defId, tile, now, turn),
    );
  }

  move(id: number, tile: Tile, turn?: number): boolean {
    return this.act({ type: 'placed', buildingId: id }, (state, now) =>
      relocateBuilding(state, this.data, id, tile, now, turn),
    );
  }

  rotate(id: number): boolean {
    return this.act({ type: 'placed', buildingId: id }, (state, now) =>
      rotateBuilding(state, this.data, id, now),
    );
  }

  sell(id: number): boolean {
    return this.act({ type: 'sold' }, (state, now) => sellBuilding(state, this.catalog, id, now));
  }

  /** Abre ruas nos tiles livres. Sem `typeId`, usa o tipo padrão. */
  addRoads(tiles: readonly Tile[], typeId?: string): boolean {
    const type = getRoadType(this.data.roads, typeId);
    return this.act({ type: 'road' }, (state, now) =>
      buildRoads(state, this.data, type, tiles, now),
    );
  }

  removeRoad(tile: Tile): boolean {
    return this.act({ type: 'sold' }, (state, now) => sellRoad(state, this.data, tile, now));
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

  upgrade(id: number): boolean {
    return this.act({ type: 'upgraded', buildingId: id }, (state) =>
      upgradeBuilding(state, this.data, id),
    );
  }

  repaint(id: number): boolean {
    return this.act({ type: 'painted', buildingId: id }, (state) =>
      repaintBuilding(state, this.data, id),
    );
  }

  /** Compra um bloco de terra vizinho. `chunk` está em blocos, não em tiles. */
  expand(chunk: Tile, terrainId?: string): boolean {
    const terrain = getTerrain(this.data.terrains, terrainId);
    return this.act({ type: 'expanded' }, (state) => expandCity(state, chunk, terrain));
  }

  buyIsland(): boolean {
    return this.act({ type: 'island' }, (state) =>
      buyIsland(state, this.data.levels.features.islands),
    );
  }

  visitIsland(index: number): boolean {
    return this.act({ type: 'island' }, (state) => visitIsland(state, index));
  }

  /** Missões cumpridas esperando o jogador receber o prêmio. */
  get readyMissions(): number {
    return this.countReady(this.current);
  }

  claimMission(index: number): boolean {
    return this.act({ type: 'mission-claimed' }, (state) => claimMission(state, this.data, index));
  }

  swapMission(index: number): boolean {
    return this.act(null, (state) => swapMission(state, this.data, index));
  }

  /** Só para a depuração. */
  spawnChest(): void {
    this.act(null, (state, now) => spawnChest(state, this.catalog, now));
  }

  openChest(): boolean {
    const result = openChest(this.current, this.now());
    return result !== null && this.act({ type: 'chest', gems: result.gems }, () => result.state);
  }

  speedUp(id: number): boolean {
    const isDone = this.act({ type: 'finished', buildingId: id }, (state, now) =>
      speedUpBuilding(state, this.catalog, id, now),
    );
    if (!isDone) this.emit({ type: 'denied' });
    return isDone;
  }

  /** Dá dinheiro ou gemas de graça. Só para depuração. */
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

  setHoverCollect(isHoverCollect: boolean): void {
    this.act(null, (state) => ({ ...state, settings: { ...state.settings, isHoverCollect } }));
  }

  setButtonsHidden(areButtonsHidden: boolean): void {
    this.act(null, (state) => ({ ...state, settings: { ...state.settings, areButtonsHidden } }));
  }

  setClockSynced(isClockSynced: boolean): void {
    this.act(null, (state) => ({ ...state, settings: { ...state.settings, isClockSynced } }));
  }

  setMusicOff(isMusicOff: boolean): void {
    this.act(null, (state) => ({ ...state, settings: { ...state.settings, isMusicOff } }));
  }

  finishTutorial(): void {
    this.act(null, (state) => ({
      ...state,
      settings: { ...state.settings, isTutorialDone: true },
    }));
  }

  /** Volta a um estado anterior, para desfazer um gesto acidental. */
  restore(previous: GameState): void {
    this.act(null, (_, now) => this.advance(previous, now));
  }

  /** Adianta obras e ciclos, sem mexer no relógio. Só para depuração. */
  skipTime(ms: number): void {
    this.act(null, (state, now) => this.advance(shiftStateTime(state, -ms), now));
  }

  serialize(): string {
    const now = this.now();
    return serializeState(this.current, now);
  }

  /** Troca a partida atual pela de um arquivo. Lança `SaveError` se ele for inválido. */
  importSave(text: string): void {
    const save = parseSave(text, this.catalog);
    this.current = this.prepare(save.state);
    this.lastSeen = save.savedAt;
    this.act(null, (state, now) => this.advance(state, now));
    // Outra cidade inteira: a tela precisa voltar para o centro.
    this.emit({ type: 'island' });
  }

  reset(): void {
    this.act({ type: 'island' }, (_, now) => withLandmarks(createGameState(now), this.catalog));
  }

  /** Completa uma partida nova ou salva com os marcos da ilha e as missões. */
  private prepare(state: GameState): GameState {
    return fillMissions(withLandmarks(state, this.catalog), this.data);
  }

  private advance(state: GameState, now: number): GameState {
    const today = dayNumber(new Date(now));
    return updateChest(advanceState(state, this.catalog, now), this.catalog, now, today);
  }

  private countReady(state: GameState): number {
    return state.missions.active.filter((mission) => isMissionDone(state, this.catalog, mission))
      .length;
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
    const { level, chest } = this.current;
    const readyBefore = this.countReady(this.current);
    this.current = fillMissions(next, this.data);
    this.emit(event);
    if (next.level > level) this.emitLevelUp(level, next.level);
    if (this.countReady(this.current) > readyBefore) this.emit({ type: 'mission-ready' });
    if (!chest.spot && next.chest.spot) this.emit({ type: 'chest-found' });
    return true;
  }

  /** Junta em um aviso só os níveis ganhos de uma vez. */
  private emitLevelUp(from: number, to: number): void {
    const { features } = this.data.levels;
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
      features: (Object.keys(features) as (keyof FeatureLevels)[]).filter(
        (name) => features[name] > from && features[name] <= to,
      ),
    });
  }

  private emit(event: GameEvent | null): void {
    for (const listener of this.listeners) listener(event);
  }
}
