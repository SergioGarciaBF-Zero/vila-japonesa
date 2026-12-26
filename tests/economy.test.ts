import { beforeEach, describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import { buildRoads, speedUpCost } from '../src/game/actions';
import { getBuildingDef } from '../src/game/catalog';
import { findBuilding, touchesRoad, buildingArea } from '../src/game/city';
import { getRoadType } from '../src/game/road-types';
import { buildingStatus, cityPopulation, type BuildingStatus } from '../src/game/production';
import { testData, testItem } from './helpers';

const data = testData([
  testItem('house', 2, 2, {
    cost: { coins: 100 },
    buildSeconds: 10,
    cycleSeconds: 60,
    income: 20,
    population: 5,
  }),
  testItem('shop', 2, 2, {
    type: 'business',
    cost: { coins: 200 },
    buildSeconds: 0,
    cycleSeconds: 100,
    income: 50,
    populationRequired: 4,
  }),
  testItem('slow', 2, 2, { cost: { coins: 1 }, buildSeconds: 3600 }),
  testItem('rare', 1, 1, { cost: { gems: 11 } }),
]);
const { catalog } = data;

const SECOND = 1000;
let time = 0;
let game: Game;

beforeEach(() => {
  time = 1_000_000;
  game = new Game(data, () => time);
  // Rua ao longo da linha 2; construções nas linhas 0-1 ficam encostadas nela.
  game.addRoads(Array.from({ length: 12 }, (_, col) => ({ col, row: 2 })));
});

function wait(seconds: number): void {
  time += seconds * SECOND;
  game.tick();
}

function status(id: number): BuildingStatus {
  const building = findBuilding(game.city, id);
  if (!building) throw new Error(`Construção ${id} não existe.`);
  const hasRoad = touchesRoad(game.city, buildingArea(catalog, building));
  return buildingStatus(building, getBuildingDef(catalog, building.defId), hasRoad, game.now());
}

describe('compra e obra', () => {
  it('desconta o custo e só rende depois da obra', () => {
    const before = game.state.coins;
    expect(game.buy('house', { col: 0, row: 0 })).toBe(true);
    expect(game.state.coins).toBe(before - 100);
    expect(status(1)).toBe('building');
    wait(9);
    expect(status(1)).toBe('building');
    wait(1);
    expect(status(1)).toBe('running');
    wait(59);
    expect(status(1)).toBe('running');
    wait(1);
    expect(status(1)).toBe('ready');
  });

  it('recusa compra sem dinheiro, sem gemas ou sem habitantes', () => {
    expect(game.problemWith('shop')).toEqual({ kind: 'people', missing: 4 });
    expect(game.buy('shop', { col: 0, row: 0 })).toBe(false);
    expect(game.problemWith('rare')).toEqual({ kind: 'gems', missing: 1 });
    for (let col = 0; col < 16; col += 2) game.buy('house', { col, row: 4 });
    expect(game.problemWith('house')).toEqual({ kind: 'coins', missing: 20 });
    expect(game.buy('house', { col: 0, row: 8 })).toBe(false);
  });

  it('casa em obra ainda não fornece habitantes', () => {
    game.buy('house', { col: 0, row: 0 });
    expect(cityPopulation(game.city, catalog)).toEqual({ total: 0, used: 0 });
    wait(10);
    expect(cityPopulation(game.city, catalog)).toEqual({ total: 5, used: 0 });
    game.buy('shop', { col: 2, row: 0 });
    expect(cityPopulation(game.city, catalog)).toEqual({ total: 5, used: 4 });
    expect(game.problemWith('shop')).toEqual({ kind: 'people', missing: 3 });
  });
});

describe('ciclos', () => {
  it('guarda um só ciclo pendente e recomeça na coleta', () => {
    game.buy('house', { col: 0, row: 0 });
    wait(10 + 60 * 50);
    const before = game.state.coins;
    expect(game.collect(1)).toBe(true);
    expect(game.state.coins).toBe(before + 20);
    expect(game.collect(1)).toBe(false);
    expect(status(1)).toBe('running');
    wait(60);
    expect(status(1)).toBe('ready');
  });

  it('não rende sem rua e continua de onde parou quando ela volta', () => {
    game.buy('house', { col: 0, row: 0 });
    wait(10 + 40);
    game.removeRoad({ col: 0, row: 2 });
    game.removeRoad({ col: 1, row: 2 });
    expect(status(1)).toBe('no-road');
    wait(1000);
    expect(status(1)).toBe('no-road');
    game.addRoads([{ col: 0, row: 2 }]);
    wait(19);
    expect(status(1)).toBe('running');
    wait(1);
    expect(status(1)).toBe('ready');
  });

  it('para o comércio quando os habitantes vão embora, e o mais antigo tem prioridade', () => {
    game.buy('house', { col: 0, row: 0 });
    game.buy('house', { col: 2, row: 0 });
    wait(10);
    game.buy('shop', { col: 4, row: 0 });
    game.buy('shop', { col: 6, row: 0 });
    expect([status(3), status(4)]).toEqual(['running', 'running']);
    game.sell(1);
    expect([status(3), status(4)]).toEqual(['running', 'no-people']);
  });

  it('mover não perde o progresso', () => {
    game.buy('house', { col: 0, row: 0 });
    wait(10 + 30);
    game.move(1, { col: 4, row: 0 });
    wait(30);
    expect(status(1)).toBe('ready');
  });
});

describe('tempo com o jogo fechado', () => {
  it('calcula na ordem certa: a obra termina e o ciclo já corre', () => {
    game.buy('house', { col: 0, row: 0 });
    const text = game.serialize();
    time += 69 * SECOND;
    game.importSave(text);
    expect(status(1)).toBe('running');
    time += SECOND;
    game.importSave(text);
    expect(status(1)).toBe('ready');
  });

  it('trata relógio que voltou como tempo zero, sem prender a obra', () => {
    game.buy('house', { col: 0, row: 0 });
    wait(4);
    time -= 86_400 * SECOND;
    game.tick();
    expect(status(1)).toBe('building');
    wait(5);
    expect(status(1)).toBe('building');
    wait(1);
    expect(status(1)).toBe('running');
  });

  it('também protege um save aberto com o relógio atrasado', () => {
    game.buy('house', { col: 0, row: 0 });
    wait(10);
    const text = game.serialize();
    time -= 86_400 * SECOND;
    game.importSave(text);
    expect(status(1)).toBe('running');
    wait(60);
    expect(status(1)).toBe('ready');
  });
});

describe('ruas, venda e aceleração', () => {
  it('cobra 10 por tile novo e devolve metade', () => {
    const before = game.state.coins;
    game.addRoads([
      { col: 0, row: 2 },
      { col: 0, row: 3 },
      { col: 0, row: 4 },
    ]);
    expect(game.state.coins).toBe(before - 20);
    game.removeRoad({ col: 0, row: 4 });
    expect(game.state.coins).toBe(before - 15);
  });

  it('trocar o piso cobra a diferença, vale metade na venda e não conta como rua nova', () => {
    const tile = { col: 0, row: 4 };
    const start = game.state.coins;
    game.addRoads([tile], 'dirt');
    expect(game.state.coins).toBe(start - 10);
    const opened = game.state.stats.road;
    game.addRoads([tile], 'stone');
    expect(game.state.coins).toBe(start - 10 - 10 + 5);
    expect(game.city.roads.get('0,4')).toBe('stone');
    expect(game.state.stats.road).toBe(opened);
    // Repetir o mesmo piso não custa nada.
    game.addRoads([tile, tile], 'stone');
    expect(game.state.coins).toBe(start - 15);
    game.removeRoad(tile);
    expect(game.state.coins).toBe(start - 10);
  });

  it('abre rua só até onde o dinheiro alcança', () => {
    const tiles = Array.from({ length: 24 * 21 }, (_, i) => ({
      col: i % 24,
      row: 3 + Math.floor(i / 24),
    }));
    game.addRoads(tiles);
    expect(game.state.coins).toBe(0);
    expect(game.city.roads.size).toBe(100);
  });

  it('devolve metade do custo ao vender', () => {
    game.buy('house', { col: 0, row: 0 });
    const before = game.state.coins;
    game.sell(1);
    expect(game.state.coins).toBe(before + 50);
  });

  it('cobra 1 gema a cada 5 minutos restantes, para cima', () => {
    game.buy('slow', { col: 0, row: 0 });
    const cost = () => {
      const building = findBuilding(game.city, 1);
      return building ? speedUpCost(building, game.now()) : -1;
    };
    expect(cost()).toBe(12);
    wait(1);
    expect(cost()).toBe(12);
    expect(game.speedUp(1)).toBe(false);
    wait(600);
    expect(cost()).toBe(10);
    expect(game.speedUp(1)).toBe(true);
    expect(game.state.gems).toBe(0);
    expect(status(1)).toBe('running');
  });
});

describe('caminho de vitória-régia', () => {
  it('só é feito sobre blocos de água', () => {
    const { state } = game;
    // O bloco de tiles 8 a 15, nas colunas, vira uma lagoa.
    const cities = state.cities.map((city) => ({
      ...city,
      chunks: new Map([...city.chunks, ['1,0', 'water']]),
    }));
    const tiles = [
      { col: 6, row: 5 },
      { col: 7, row: 5 },
      { col: 8, row: 5 },
      { col: 9, row: 5 },
    ];
    const lily = getRoadType(data.roads, 'lily');
    const next = buildRoads({ ...state, cities }, data, lily, tiles, game.now());
    const made = [...(next.cities[0]?.roads ?? [])].filter(([, type]) => type === 'lily');
    expect(made.map(([key]) => key)).toEqual(['8,5', '9,5']);
    expect(next.coins).toBe(state.coins - 2 * lily.cost);
  });
});
