import { describe, expect, it } from 'vitest';
import {
  addRoads,
  areaFor,
  buildingAt,
  checkPlacement,
  createCity,
  moveBuilding,
  placeBuilding,
  removeBuilding,
  removeRoad,
  touchesRoad,
} from '../src/game/city';
import { testCatalog, testItem } from './helpers';

const catalog = testCatalog([testItem('small', 2, 2), testItem('wide', 3, 2)]);
const empty = createCity(2);

describe('colocar', () => {
  it('ocupa toda a área e só ela', () => {
    const city = placeBuilding(empty, catalog, 'wide', { col: 4, row: 5 });
    const occupied: string[] = [];
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 10; col++) {
        if (buildingAt(city, catalog, { col, row })) occupied.push(`${col},${row}`);
      }
    }
    expect(occupied).toEqual(['4,5', '5,5', '6,5', '4,6', '5,6', '6,6']);
  });

  it.each([
    [0, 0, 'ok'],
    [14, 14, 'ok'],
    [-1, 0, 'outside'],
    [0, -1, 'outside'],
    [15, 0, 'outside'],
    [0, 15, 'outside'],
  ])('na posição (%i, %i) do mapa: %s', (col, row, expected) => {
    expect(checkPlacement(empty, catalog, areaFor(catalog, 'small', { col, row }))).toBe(expected);
  });

  it('recusa sobreposição, mas aceita vizinhos encostados', () => {
    const city = placeBuilding(empty, catalog, 'small', { col: 4, row: 4 });
    const check = (col: number, row: number) =>
      checkPlacement(city, catalog, areaFor(catalog, 'small', { col, row }));
    expect(check(5, 5)).toBe('occupied');
    expect(check(3, 3)).toBe('occupied');
    expect(check(6, 4)).toBe('ok');
    expect(check(4, 2)).toBe('ok');
    expect(placeBuilding(city, catalog, 'small', { col: 5, row: 5 })).toBe(city);
  });

  it('recusa construir sobre rua', () => {
    const city = addRoads(empty, catalog, [{ col: 5, row: 5 }], 'dirt');
    expect(checkPlacement(city, catalog, areaFor(catalog, 'small', { col: 4, row: 4 }))).toBe(
      'occupied',
    );
  });

  it('nunca reaproveita ids', () => {
    let city = placeBuilding(empty, catalog, 'small', { col: 0, row: 0 });
    city = removeBuilding(city, 1);
    city = placeBuilding(city, catalog, 'small', { col: 0, row: 0 });
    expect(city.buildings.map((building) => building.id)).toEqual([2]);
  });
});

describe('mover e remover', () => {
  const city = placeBuilding(
    placeBuilding(empty, catalog, 'small', { col: 2, row: 2 }),
    catalog,
    'small',
    { col: 6, row: 2 },
  );

  it('aceita destino que inclui a posição atual', () => {
    const moved = moveBuilding(city, catalog, 1, { col: 3, row: 3 });
    expect(moved.buildings[0]).toMatchObject({ id: 1, tile: { col: 3, row: 3 } });
  });

  it('recusa destino ocupado ou fora do mapa', () => {
    expect(moveBuilding(city, catalog, 1, { col: 5, row: 2 })).toBe(city);
    expect(moveBuilding(city, catalog, 1, { col: 15, row: 15 })).toBe(city);
  });

  it('libera a área ao remover', () => {
    const removed = removeBuilding(city, 1);
    expect(buildingAt(removed, catalog, { col: 2, row: 2 })).toBeNull();
    expect(removeBuilding(removed, 1)).toBe(removed);
  });

  it('não altera a cidade original', () => {
    expect(city.buildings).toHaveLength(2);
    expect(empty.buildings).toHaveLength(0);
  });
});

describe('ruas', () => {
  const city = placeBuilding(empty, catalog, 'wide', { col: 4, row: 4 });
  const area = { col: 4, row: 4, cols: 3, rows: 2 };

  it('ignora tiles ocupados e fora do mapa', () => {
    const tiles = [
      { col: 3, row: 4 },
      { col: 4, row: 4 },
      { col: -1, row: 0 },
    ];
    const paved = addRoads(city, catalog, tiles, 'dirt');
    expect([...paved.roads]).toEqual([['3,4', 'dirt']]);
    // Um caminho não passa por cima de outro, nem do mesmo tipo.
    expect(addRoads(paved, catalog, tiles, 'stone')).toBe(paved);
    expect(addRoads(paved, catalog, tiles, 'dirt')).toBe(paved);
    expect(removeRoad(paved, { col: 3, row: 4 }).roads.size).toBe(0);
  });

  it('só considera encostada a rua que toca um dos quatro lados', () => {
    const sides = new Set(['4,3', '5,3', '6,3', '4,6', '5,6', '6,6', '3,4', '3,5', '7,4', '7,5']);
    for (let row = 2; row <= 7; row++) {
      for (let col = 2; col <= 8; col++) {
        const paved = addRoads(city, catalog, [{ col, row }], 'dirt');
        expect(touchesRoad(paved, area)).toBe(sides.has(`${col},${row}`));
      }
    }
  });
});
