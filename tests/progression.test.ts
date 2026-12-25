import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/core/data';
import { Game, type GameEvent } from '../src/core/game';
import { parseSave } from '../src/core/save';
import { getBuildingDef } from '../src/game/catalog';
import {
  buildXp,
  claimDaily,
  collectXp,
  dailyGems,
  dayNumber,
  gainXp,
  levelReward,
  parseLevels,
  xpForNextLevel,
} from '../src/game/progression';
import { createGameState } from '../src/game/state';
import { testData, testItem, withOldGround } from './helpers';

const data = testData([
  testItem('small', 2, 2, { xp: 16, cost: { coins: 10 }, buildSeconds: 0, cycleSeconds: 10 }),
  testItem('late', 2, 2, { xp: 100, level: 3, cost: { coins: 10 } }),
]);
const levels = data.levels;

describe('níveis', () => {
  it('segue a fórmula do CLAUDE.md, sem nível máximo', () => {
    expect([1, 2, 10, 30].map(xpForNextLevel)).toEqual([50, 152, 1991, 11544]);
    expect(xpForNextLevel(500)).toBeGreaterThan(xpForNextLevel(499));
  });

  it('sobe vários níveis de uma vez e guarda o que sobra', () => {
    const state = gainXp(createGameState(), levels, 50 + 152 + 7);
    expect(state).toMatchObject({ level: 3, xp: 7, gems: 10 + 6 });
  });

  it('dá prêmio especial nos níveis que não liberam construção', () => {
    const real = loadGameData();
    expect(levelReward(17, real.levels)).toEqual({ coins: 10_000, gems: 8 });
    expect(levelReward(18, real.levels)).toEqual({ coins: 0, gems: 3 });
    expect(levelReward(40, real.levels).gems).toBe(8);
    expect(levelReward(41, real.levels).gems).toBe(3);
  });

  it('explica erro em levels.json', () => {
    expect(() => parseLevels({ special: [{ level: 'x' }], endless: {}, features: {} })).toThrow(
      'special[0].level',
    );
    expect(() => parseLevels({})).toThrow('levels.json');
  });
});

describe('XP', () => {
  const def = getBuildingDef(data.catalog, 'small');

  it('cai pela metade a cada 5 construções iguais, com mínimo de 1', () => {
    expect([0, 4, 5, 9, 10, 500].map((count) => buildXp(def, count))).toEqual([16, 16, 8, 8, 4, 1]);
  });

  it('coletar dá 10%, com mínimo de 1', () => {
    expect(collectXp(def)).toBe(2);
    expect(collectXp({ ...def, xp: 3 })).toBe(1);
  });

  it('conta as construções vendidas, então revender não gera XP', () => {
    const game = new Game(data, () => 0);
    for (let i = 0; i < 6; i++) {
      game.buy('small', { col: 0, row: 0 });
      game.sell(i + 1);
    }
    // 5 x 16 + 8 = 88: passou do nível 1 (50 XP) com 38 de sobra.
    expect(game.state).toMatchObject({ level: 2, xp: 38, built: { small: 6 } });
  });
});

describe('bloqueio por nível', () => {
  it('impede a compra e avisa o que foi liberado', () => {
    const game = new Game(data, () => 0);
    const events: GameEvent[] = [];
    game.subscribe((event) => {
      if (event) events.push(event);
    });
    expect(game.problemWith('late')).toEqual({ kind: 'level', level: 3 });
    expect(game.buy('late', { col: 0, row: 0 })).toBe(false);
    game.skipLevel();
    game.skipLevel();
    expect(events.map((event) => event.type)).toEqual(['level-up', 'level-up']);
    expect(events[1]).toMatchObject({ level: 3, unlocked: [{ id: 'late' }] });
    expect(game.buy('late', { col: 0, row: 0 })).toBe(true);
  });
});

describe('recompensa diária', () => {
  it('cresce de 1 a 5 em dias seguidos e fica em 5', () => {
    let state = createGameState();
    const received: number[] = [];
    for (let day = 100; day < 107; day++) {
      received.push(dailyGems(state, day));
      state = claimDaily(state, day) ?? state;
    }
    expect(received).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });

  it('recomeça ao pular um dia e não repete no mesmo dia nem com relógio atrasado', () => {
    const first = claimDaily(createGameState(), 100) ?? createGameState();
    const second = claimDaily(first, 101) ?? first;
    expect(dailyGems(second, 101)).toBe(0);
    expect(claimDaily(second, 90)).toBeNull();
    expect(dailyGems(second, 103)).toBe(1);
  });

  it('usa o dia do calendário local', () => {
    const night = dayNumber(new Date(2026, 0, 31, 23, 59));
    expect(dayNumber(new Date(2026, 1, 1, 0, 1))).toBe(night + 1);
  });
});

it('atualiza um save da versão 1', () => {
  const game = new Game(data, () => 0);
  const save = JSON.parse(game.serialize()) as Record<string, unknown>;
  for (const key of ['level', 'xp', 'built', 'daily']) Reflect.deleteProperty(save, key);
  const { state } = parseSave(JSON.stringify({ ...withOldGround(save), version: 1 }), data.catalog);
  // Quem já jogava não vê o tutorial.
  const fresh = createGameState();
  expect(state).toEqual({ ...fresh, settings: { ...fresh.settings, isTutorialDone: true } });
});
