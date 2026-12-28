import { NO_CHEST, type ChestState } from './chest';
import { createCity, type City } from './city';
import { firstMidnight } from './daytime';
import { NO_MISSIONS, type MissionState } from './missions';

export interface Settings {
  readonly isMuted: boolean;
  readonly isTutorialDone: boolean;
  /** Passar o mouse por cima de uma construção já coleta, sem clicar. */
  readonly isHoverCollect: boolean;
  /** Esconde os botões fixos da tela; as teclas continuam valendo. */
  readonly areButtonsHidden: boolean;
  /** A hora da cidade é a do aparelho, e não o dia de 15 minutos. Só muda o visual. */
  readonly isClockSynced: boolean;
  /** Sem a música de cada fase do dia; os efeitos são do `isMuted`. */
  readonly isMusicOff: boolean;
}

export interface DailyReward {
  /** Dia da última recompensa recebida, ou `null` se nunca recebeu. */
  readonly lastDay: number | null;
  /** Dias seguidos, até o máximo. */
  readonly streak: number;
}

/** Contadores que só crescem, usados pelas missões. */
export type StatName = 'collect' | 'earn' | 'road' | 'upgrade' | 'expand';

/** Tudo o que é salvo. Imutável: cada ação devolve um estado novo. */
export interface GameState {
  readonly coins: number;
  readonly gems: number;
  readonly level: number;
  /** XP acumulado dentro do nível atual. */
  readonly xp: number;
  /** Quantas vezes cada construção já foi comprada, contando as vendidas. */
  readonly built: Readonly<Record<string, number>>;
  readonly stats: Readonly<Partial<Record<StatName, number>>>;
  readonly missions: MissionState;
  readonly daily: DailyReward;
  readonly chest: ChestState;
  /** Uma cidade por ilha. */
  readonly cities: readonly City[];
  readonly activeCity: number;
  readonly settings: Settings;
  /** Meia-noite do primeiro dia da cidade; a hora do jogo é contada a partir daqui. */
  readonly midnight: number;
}

export const START_COINS = 1000;
export const START_GEMS = 10;

export function createGameState(now = 0): GameState {
  return {
    coins: START_COINS,
    gems: START_GEMS,
    level: 1,
    xp: 0,
    built: {},
    stats: {},
    missions: NO_MISSIONS,
    daily: { lastDay: null, streak: 0 },
    chest: NO_CHEST,
    cities: [createCity()],
    activeCity: 0,
    settings: {
      isMuted: false,
      isTutorialDone: false,
      isHoverCollect: false,
      areButtonsHidden: false,
      isClockSynced: false,
      isMusicOff: false,
    },
    midnight: firstMidnight(now),
  };
}

export function currentCity(state: GameState): City {
  const city = state.cities[state.activeCity];
  if (!city) throw new Error(`Ilha ${state.activeCity} não existe.`);
  return city;
}

export function withStat(state: GameState, name: StatName, amount: number): GameState {
  return { ...state, stats: { ...state.stats, [name]: (state.stats[name] ?? 0) + amount } };
}

export function withCity(state: GameState, city: City): GameState {
  if (city === currentCity(state)) return state;
  return {
    ...state,
    cities: state.cities.map((other, index) => (index === state.activeCity ? city : other)),
  };
}
