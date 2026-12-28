import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { parseSave } from '../src/core/save';
import { advanceState, sellBuilding, upgradeBuilding } from '../src/game/actions';
import { areaDistance, decorationBonus, incomeOf, sellValue, upgradeCost } from '../src/game/bonus';
import { getBuildingDef } from '../src/game/catalog';
import { MAX_CHESTS_PER_DAY, spawnChest } from '../src/game/chest';
import { buildingArea } from '../src/game/city';
import { expansionCost, expansionOptions, islandCost } from '../src/game/expansion';
import { createGameState, currentCity } from '../src/game/state';
import { getTerrain } from '../src/game/terrains';
import { testData, testItem, withOldGround } from './helpers';

const HOUR = 3_600_000;
const NOON = Date.UTC(2026, 0, 10, 15);
const decoration = (id: string, percent: number, radius: number) =>
  testItem(id, 1, 1, { type: 'decoration', cost: { coins: 10 }, bonus: { percent, radius } });
const data = testData([
  testItem('house', 2, 2, { cost: { coins: 100 }, buildSeconds: 1, cycleSeconds: 10, income: 100 }),
  decoration('tree', 5, 2),
  decoration('statue', 20, 1),
]);

function newGame(coins = 1e9) {
  const clock = { now: NOON };
  const game = new Game(data, () => clock.now);
  game.grant({ coins, gems: 1000 });
  return { game, clock };
}

const area = (col: number, row: number, side = 1) => ({ col, row, cols: side, rows: side });

describe('decorações', () => {
  it('mede a distância entre as bordas', () => {
    expect(areaDistance(area(0, 0, 2), area(2, 0))).toBe(1);
    expect(areaDistance(area(0, 0, 2), area(2, 2))).toBe(1);
    expect(areaDistance(area(0, 0, 2), area(5, 1))).toBe(4);
    expect(areaDistance(area(5, 1), area(0, 0, 2))).toBe(4);
  });

  it('somam bônus só no alcance e param em 25%', () => {
    const { game } = newGame();
    game.buy('house', { col: 4, row: 4 });
    const bonus = () => decorationBonus(game.city, data.catalog, area(4, 4, 2));
    game.buy('tree', { col: 7, row: 4 });
    expect(bonus()).toBeCloseTo(0.05);
    game.buy('tree', { col: 8, row: 4 });
    expect(bonus()).toBeCloseTo(0.05);
    game.buy('statue', { col: 6, row: 5 });
    expect(bonus()).toBeCloseTo(0.25);
    game.buy('tree', { col: 3, row: 3 });
    expect(bonus()).toBe(0.25);
  });

  it('ficam prontas na hora, sem rua e sem balão', () => {
    const { game } = newGame();
    game.buy('tree', { col: 1, row: 1 });
    expect(game.city.buildings[0]).toMatchObject({ buildEndsAt: null, runningSince: null });
    expect(game.collect(1)).toBe(false);
    expect(game.upgrade(1)).toBe(false);
  });
});

describe('melhorias', () => {
  const def = getBuildingDef(data.catalog, 'house');

  it('custam cada vez mais e somam 20% por estrela', () => {
    const { game, clock } = newGame();
    game.addRoads([{ col: 4, row: 3 }]);
    game.buy('house', { col: 4, row: 4 });
    expect(game.upgrade(1)).toBe(false);
    clock.now += 2000;
    game.tick();
    const { coins } = game.state;
    expect(game.upgrade(1)).toBe(true);
    expect(game.state.coins).toBe(coins - 100);
    expect(upgradeCost(def, 1).coins).toBe(150);
    for (let i = 0; i < 9; i++) game.upgrade(1);
    const [building] = game.city.buildings;
    expect(building?.stars).toBe(5);
    if (building) expect(incomeOf(game.city, 0, data.catalog, building)).toBe(200);
    clock.now += 20_000;
    const before = game.state.coins;
    expect(game.collect(1)).toBe(true);
    expect(game.state.coins).toBe(before + 200);
  });

  it('devolvem metade do que foi gasto ao vender', () => {
    expect(sellValue(def, 0)).toEqual({ coins: 50, gems: 0 });
    expect(sellValue(def, 2)).toEqual({ coins: 175, gems: 0 });
  });

  it('exigem dinheiro', () => {
    const { game, clock } = newGame();
    game.buy('house', { col: 4, row: 4 });
    clock.now += 2000;
    game.tick();
    expect(upgradeBuilding({ ...game.state, coins: 99 }, data, 1)).toBeNull();
    expect(sellBuilding(game.state, data.catalog, 1, clock.now)?.cities[0]?.buildings).toEqual([]);
  });

  it('a cor muda de graça e dá a volta', () => {
    const { game } = newGame();
    game.buy('house', { col: 4, row: 4 });
    const colors = Array.from({ length: 4 }, () => {
      game.repaint(1);
      return game.city.buildings[0]?.variant;
    });
    expect(colors).toEqual([1, 2, 3, 0]);
  });
});

describe('terrenos', () => {
  it('só vendem blocos encostados, 35% mais caros a cada compra', () => {
    const { game } = newGame();
    expect(expansionOptions(game.city)).toHaveLength(12);
    const first = expansionCost(game.city).coins;
    expect(game.expand({ col: 5, row: 5 })).toBe(false);
    expect(game.expand({ col: 1, row: 1 })).toBe(false);
    expect(game.expand({ col: -1, row: 0 })).toBe(true);
    expect(expansionCost(game.city).coins / first).toBeCloseTo(1.35, 1);
    expect(game.buy('house', { col: -4, row: 2 })).toBe(true);
    expect(game.state.stats.expand).toBe(1);
  });

  it('o primeiro custa 5.000 de dinheiro e a segunda ilha, 2 milhões', () => {
    const { game } = newGame();
    expect(expansionCost(game.city)).toEqual({ coins: 5000, gems: 0 });
    expect(islandCost(game.state)).toEqual({ coins: 2_000_000, gems: 0 });
  });

  it('têm temas com preços próprios', () => {
    const { game } = newGame();
    const [plain, ...themed] = data.terrains;
    const base = expansionCost(game.city, plain.priceFactor).coins;
    expect(base).toBe(expansionCost(game.city).coins);
    for (const { priceFactor } of themed) {
      expect(expansionCost(game.city, priceFactor).coins).toBeGreaterThan(base);
    }
    const snow = getTerrain(data.terrains, 'snow');
    const { coins } = game.state;
    expect(game.expand({ col: 3, row: 0 }, 'snow')).toBe(true);
    expect(coins - game.state.coins).toBe(Math.round(base * snow.priceFactor));
    expect(game.city.chunks.get('3,0')).toBe('snow');
    expect(game.city.chunks.get('0,0')).toBe(plain.id);
  });

  it('a cada cinco, uma também custa gemas', () => {
    const { game } = newGame();
    const gems = Array.from({ length: 10 }, (_, i) => {
      const cost = expansionCost(game.city).gems;
      expect(game.expand({ col: 3 + i, row: 0 })).toBe(true);
      return cost;
    });
    expect(gems).toEqual([0, 0, 0, 0, 5, 0, 0, 0, 0, 10]);
  });
});

describe('ilhas', () => {
  it('têm cidade própria, dinheiro comum e rendimento maior', () => {
    const { game, clock } = newGame();
    game.addRoads([{ col: 4, row: 3 }]);
    game.buy('house', { col: 4, row: 4 });
    const { coins } = islandCost(game.state);
    const before = game.state.coins;
    expect(game.buyIsland()).toBe(true);
    expect(game.state.coins).toBe(before - coins);
    expect(game.state.activeCity).toBe(1);
    expect(game.city.buildings).toEqual([]);
    expect(islandCost(game.state).coins).toBe(coins * 4);
    game.addRoads([{ col: 4, row: 3 }]);
    game.buy('house', { col: 4, row: 4 });
    clock.now += 60_000;
    game.tick();
    const saved = game.state.coins;
    game.collect(1);
    expect(game.state.coins).toBe(saved + 125);
    // A outra ilha continuou rendendo enquanto o jogador estava fora.
    expect(game.visitIsland(0)).toBe(true);
    expect(game.collect(1)).toBe(true);
    expect(game.visitIsland(7)).toBe(false);
  });
});

describe('baús', () => {
  it('aparecem com calma, no máximo três por dia', () => {
    const { game, clock } = newGame();
    game.tick();
    expect(game.state.chest.day).toBeNull();
    game.buy('house', { col: 4, row: 4 });
    game.tick();
    expect(game.state.chest.spot).toBeNull();
    let opened = 0;
    for (let i = 0; i < 10; i++) {
      clock.now += HOUR / 2;
      game.tick();
      const { gems } = game.state;
      if (!game.openChest()) continue;
      opened++;
      expect(game.state.gems).toBeGreaterThan(gems);
    }
    expect(opened).toBe(MAX_CHESTS_PER_DAY);
    clock.now += 24 * HOUR;
    game.tick();
    clock.now += HOUR;
    game.tick();
    expect(game.openChest()).toBe(true);
  });

  it('mudam de lugar se alguém construir em cima', () => {
    const { game, clock } = newGame();
    game.buy('house', { col: 4, row: 4 });
    game.tick();
    clock.now += HOUR;
    game.tick();
    const tile = game.state.chest.spot?.tile;
    if (!tile) throw new Error('sem baú');
    expect(game.buy('tree', tile)).toBe(true);
    game.tick();
    expect(game.state.chest.spot?.tile).not.toEqual(tile);
  });
});

describe('save da versão 2', () => {
  it('ganha os campos novos', () => {
    const { game } = newGame();
    game.buy('house', { col: 4, row: 4 });
    const old = JSON.parse(game.serialize()) as Record<string, unknown>;
    old['version'] = 2;
    delete old['missions'];
    delete old['chest'];
    delete old['stats'];
    const [city] = old['cities'] as { buildings: Record<string, unknown>[] }[];
    delete city?.buildings[0]?.['stars'];
    delete city?.buildings[0]?.['variant'];
    const { state } = parseSave(JSON.stringify(withOldGround(old)), data.catalog);
    expect(currentCity(state).buildings[0]).toMatchObject({ stars: 0, variant: 0 });
    expect(new Game(data, () => NOON, { state, savedAt: NOON }).state.missions.active).toHaveLength(
      3,
    );
    expect(advanceState(state, data.catalog, NOON).coins).toBe(state.coins);
    const [building] = currentCity(state).buildings;
    if (building) expect(buildingArea(data.catalog, building)).toEqual(area(4, 4, 2));
  });
});

it('a depuração põe um baú na vila na hora', () => {
  const state = spawnChest(createGameState(0), data.catalog, 1);
  expect(state.chest.spot?.island).toBe(0);
});
