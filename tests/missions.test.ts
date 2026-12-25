import { describe, expect, it } from 'vitest';
import rawMissions from '../src/data/missions.json';
import { loadGameData } from '../src/core/data';
import { Game } from '../src/core/game';
import {
  ACTIVE_MISSIONS,
  claimMission,
  fillMissions,
  parseMissions,
  swapMission,
} from '../src/game/missions';
import { createGameState } from '../src/game/state';
import { goalText } from '../src/ui/missions';

const data = loadGameData();
const start = () => fillMissions(createGameState(), data);

describe('missões', () => {
  it('começam três, na ordem do arquivo', () => {
    const { active, taken } = start().missions;
    expect(active).toHaveLength(ACTIVE_MISSIONS);
    expect(taken).toEqual(rawMissions.slice(0, 3).map(({ id }) => id));
  });

  it('contam o progresso, pagam o prêmio uma vez e dão lugar à próxima', () => {
    const game = new Game(data, () => 1000);
    const events: string[] = [];
    game.subscribe((event) => event && events.push(event.type));
    expect(game.claimMission(1)).toBe(false);
    game.addRoads(Array.from({ length: 6 }, (_, col) => ({ col, row: 12 })));
    expect(events).toContain('mission-ready');
    expect(game.readyMissions).toBe(1);
    const { coins } = game.state;
    const reward = game.state.missions.active[1]?.reward;
    expect(game.claimMission(1)).toBe(true);
    expect(game.state.coins).toBe(coins + (reward?.coins ?? 0));
    expect(game.state.missions.active).toHaveLength(ACTIVE_MISSIONS);
    expect(game.readyMissions).toBe(0);
  });

  it('só contam o que foi feito depois de começar', () => {
    const state = { ...createGameState(), stats: { collect: 500 } };
    const { active } = fillMissions(state, data).missions;
    expect(active.find(({ goal }) => goal.kind === 'collect')?.baseline).toBe(500);
  });

  it('nunca acabam, não se repetem ao mesmo tempo e são possíveis no nível', () => {
    for (const level of [1, 9, 25, 80]) {
      const taken = data.missions.map(({ id }) => id);
      let state = {
        ...createGameState(),
        level,
        gems: 1000,
        missions: { active: [], taken, generated: 0 },
      } as ReturnType<typeof createGameState>;
      for (let i = 0; i < 60; i++) {
        state = swapMission(fillMissions(state, data), data, i % 3) ?? state;
        const keys = state.missions.active.map(({ goal }) => `${goal.kind}:${goal.target}`);
        expect(new Set(keys).size).toBe(keys.length);
        for (const { goal, reward } of state.missions.active) {
          expect(goal.amount).toBeGreaterThan(0);
          expect(Number.isSafeInteger(goal.amount)).toBe(true);
          expect(reward.coins).toBeGreaterThan(0);
          if (level < data.levels.features.upgrades) expect(goal.kind).not.toBe('upgrade');
          expect(goalText(goal, data.catalog)).toMatch(/^[A-Z].+/);
        }
      }
      expect(state.missions.generated).toBeGreaterThan(50);
    }
  });

  it('trocar custa gema e exige saldo', () => {
    const state = start();
    expect(swapMission(state, data, 0)?.gems).toBe(state.gems - 1);
    expect(swapMission({ ...state, gems: 0 }, data, 0)).toBeNull();
    expect(claimMission(state, data, 9)).toBeNull();
  });

  it('explica erros do arquivo', () => {
    const valid = { id: 'a', level: 1, goal: 'build', target: 'house', amount: 1, reward: {} };
    const parse = (change: object) => () => parseMissions([{ ...valid, ...change }], data.catalog);
    expect(parse({})).not.toThrow();
    expect(parse({ goal: 'dance' })).toThrow('"goal"');
    expect(parse({ target: 'castelo_x' })).toThrow('"target"');
    expect(parse({ amount: 0 })).toThrow('"amount"');
    expect(() => parseMissions([valid, valid], data.catalog)).toThrow('item 2: "id"');
  });
});
