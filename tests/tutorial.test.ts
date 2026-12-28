import { describe, expect, it } from 'vitest';
import { loadGameData } from '../src/core/data';
import { Game } from '../src/core/game';
import { withOldGround } from './helpers';
import { parseSave } from '../src/core/save';
import { tutorialStep } from '../src/game/tutorial';

const data = loadGameData();

function newGame() {
  const clock = { now: 1_000_000 };
  return { game: new Game(data, () => clock.now), clock };
}

describe('tutorial', () => {
  it('segue a cidade: casa, rua, coleta e comércio', () => {
    const { game, clock } = newGame();
    const step = () => tutorialStep(game.state, data.catalog);
    expect(step()).toBe('house');
    game.buy('pit_house', { col: 12, row: 12 });
    expect(step()).toBe('road');
    game.addRoads([{ col: 9, row: 9 }]);
    expect(step()).toBe('road');
    game.addRoads([{ col: 12, row: 11 }]);
    expect(step()).toBe('collect');
    clock.now += 60_000;
    game.tick();
    clock.now += 60_000;
    expect(game.collect(2)).toBe(true);
    expect(step()).toBe('business');
    expect(game.buy('chestnut_stand', { col: 14, row: 12 })).toBe(true);
    expect(step()).toBeNull();
  });

  it('aceita outra ordem e pode ser pulado', () => {
    const { game } = newGame();
    game.addRoads([{ col: 12, row: 11 }]);
    game.buy('pit_house', { col: 12, row: 12 });
    expect(tutorialStep(game.state, data.catalog)).toBe('collect');
    game.finishTutorial();
    expect(tutorialStep(game.state, data.catalog)).toBeNull();
  });

  it('não aparece para quem já tinha uma cidade antes dele existir', () => {
    const { game } = newGame();
    const old = JSON.parse(game.serialize()) as Record<string, unknown>;
    old['version'] = 3;
    old['settings'] = { isMuted: true };
    const { state } = parseSave(JSON.stringify(withOldGround(old)), data.catalog);
    expect(state.settings).toEqual({
      isMuted: true,
      isTutorialDone: true,
      isHoverCollect: false,
      areButtonsHidden: false,
      isClockSynced: false,
      isMusicOff: false,
    });
  });
});
