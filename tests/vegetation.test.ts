import { describe, expect, it } from 'vitest';
import { SURFACES } from '../src/art/ground-art';
import { loadGameData } from '../src/core/data';
import { buyBuilding, relocateBuilding } from '../src/game/actions';
import { createGameState, currentCity, withCity } from '../src/game/state';
import { fitsBiome } from '../src/game/terrains';

const data = loadGameData();
const plants = data.catalog.items.filter(({ onlyOn }) => onlyOn !== null);
const NOW = 1_000_000;

/** Cidade nova, de campo, com um bloco de floresta à direita. */
function start() {
  const state = createGameState(NOW);
  const city = currentCity(state);
  const chunks = new Map(city.chunks).set('3,0', 'forest');
  return withCity(state, { ...city, chunks });
}
const meadow = { col: 10, row: 10 };
const forest = { col: 25, row: 2 };

describe('vegetação', () => {
  it('tem plantas para todos os biomas, e só chãos que existem', () => {
    expect(new Set(plants.map(({ onlyOn }) => onlyOn))).toEqual(new Set(SURFACES));
  });

  it('só pode ser plantada no próprio bioma', () => {
    const state = start();
    expect(buyBuilding(state, data, 'plant_oak', meadow, NOW)).toBeNull();
    expect(buyBuilding(state, data, 'plant_oak', forest, NOW)).not.toBeNull();
    expect(buyBuilding(state, data, 'plant_sakura', forest, NOW)).toBeNull();
    expect(buyBuilding(state, data, 'plant_sakura', meadow, NOW)).not.toBeNull();
  });

  it('não pode ser movida para outro bioma', () => {
    const planted = buyBuilding(start(), data, 'plant_oak', forest, NOW);
    if (!planted) throw new Error('A compra falhou.');
    const id = currentCity(planted).buildings[0]?.id ?? 0;
    expect(relocateBuilding(planted, data, id, meadow, NOW)).toBeNull();
    expect(relocateBuilding(planted, data, id, { col: 26, row: 2 }, NOW)).not.toBeNull();
  });

  it('não muda onde as outras decorações podem ficar', () => {
    const def = data.catalog.byId.get('cherry_tree');
    if (!def) throw new Error('Falta a cerejeira.');
    const area = { ...forest, cols: 1, rows: 1 };
    expect(fitsBiome(currentCity(start()), data.terrains, def, area)).toBe(true);
  });
});
