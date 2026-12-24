import { createCity, type City } from './city';

export interface Settings {
  readonly isMuted: boolean;
}

export interface DailyReward {
  /** Dia da última recompensa recebida, ou `null` se nunca recebeu. */
  readonly lastDay: number | null;
  /** Dias seguidos, até o máximo. */
  readonly streak: number;
}

/** Tudo o que é salvo. Imutável: cada ação devolve um estado novo. */
export interface GameState {
  readonly coins: number;
  readonly gems: number;
  readonly level: number;
  /** XP acumulado dentro do nível atual. */
  readonly xp: number;
  /** Quantas vezes cada construção já foi comprada, contando as vendidas. */
  readonly built: Readonly<Record<string, number>>;
  readonly daily: DailyReward;
  /** Uma cidade por ilha. */
  readonly cities: readonly City[];
  readonly activeCity: number;
  readonly settings: Settings;
}

export const START_COINS = 1000;
export const START_GEMS = 10;

export function createGameState(): GameState {
  return {
    coins: START_COINS,
    gems: START_GEMS,
    level: 1,
    xp: 0,
    built: {},
    daily: { lastDay: null, streak: 0 },
    cities: [createCity()],
    activeCity: 0,
    settings: { isMuted: false },
  };
}

export function currentCity(state: GameState): City {
  const city = state.cities[state.activeCity];
  if (!city) throw new Error(`Ilha ${state.activeCity} não existe.`);
  return city;
}

export function withCity(state: GameState, city: City): GameState {
  if (city === currentCity(state)) return state;
  return {
    ...state,
    cities: state.cities.map((other, index) => (index === state.activeCity ? city : other)),
  };
}
