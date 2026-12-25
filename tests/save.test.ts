import { describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../src/core/config';
import { Game } from '../src/core/game';
import { parseSave, SaveError } from '../src/core/save';
import { loadFrom, saveTo } from '../src/core/storage';
import { dayTime } from '../src/game/daytime';
import { testCatalog, testData, testItem, withOldRoads } from './helpers';

const data = testData([testItem('house', 2, 2, { cost: { coins: 100 }, buildSeconds: 9 })]);
const { catalog } = data;

function sampleGame(): Game {
  const game = new Game(data, () => 5000);
  game.addRoads([
    { col: 3, row: 3 },
    { col: 4, row: 3 },
  ]);
  game.addRoads([{ col: 4, row: 3 }], 'stone');
  game.buy('house', { col: 3, row: 4 });
  return game;
}

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

describe('save', () => {
  it('ida e volta preserva tudo', () => {
    const game = sampleGame();
    const save = parseSave(game.serialize(), catalog);
    expect(save.state).toEqual(game.state);
    expect(save.savedAt).toBe(5000);
  });

  const edit = (change: (save: Record<string, unknown>) => unknown): string => {
    const save = JSON.parse(sampleGame().serialize()) as Record<string, unknown>;
    return JSON.stringify(change(save) ?? save);
  };

  it('cidades de antes das fases do dia continuam de manhã', () => {
    const old = edit((save) => {
      save['version'] = 4;
      delete save['midnight'];
      return withOldRoads(save);
    });
    const { state, savedAt } = parseSave(old, catalog);
    expect(dayTime(state.midnight, savedAt)).toMatchObject({ day: 1, phase: { id: 'morning' } });
  });

  it('ruas de antes dos tipos viram asfalto', () => {
    const old = edit((save) => ({ ...withOldRoads(save), version: 5 }));
    const { state } = parseSave(old, catalog);
    expect(Object.fromEntries(state.cities[0]?.roads ?? [])).toEqual({
      '3,3': 'asphalt',
      '4,3': 'asphalt',
    });
  });

  it.each([
    ['texto qualquer', 'oi'],
    ['vazio', ''],
    ['lista', '[]'],
    ['sem versão', edit((save) => delete save['version'])],
    ['versão futura', edit((save) => (save['version'] = 999))],
    ['moedas negativas', edit((save) => (save['coins'] = -5))],
    ['moedas em texto', edit((save) => (save['coins'] = '100'))],
    ['sem ilhas', edit((save) => (save['cities'] = []))],
    ['ilha inexistente', edit((save) => (save['activeCity'] = 3))],
    ['ruas inválidas', edit((save) => (save['cities'] = [{ chunks: ['0,0'], roads: ['a'] }]))],
  ])('recusa com explicação: %s', (_, text) => {
    expect(() => parseSave(text, catalog)).toThrow(SaveError);
  });

  it('ignora construções que saíram do catálogo', () => {
    const smaller = testCatalog([testItem('other', 1, 1)]);
    const { state } = parseSave(sampleGame().serialize(), smaller);
    expect(state.cities[0]?.buildings).toEqual([]);
    expect(state.cities[0]?.roads.size).toBe(2);
  });
});

describe('armazenamento', () => {
  it('começa vazio e devolve o que salvou', () => {
    const store = memoryStore();
    expect(loadFrom(store, catalog, 1).kind).toBe('empty');
    expect(saveTo(store, sampleGame().serialize())).toBe(true);
    expect(loadFrom(store, catalog, 1).kind).toBe('loaded');
  });

  it('guarda cópia de um save corrompido e não apaga o original', () => {
    const store = memoryStore({ [SAVE_KEY]: '{"version":1' });
    const result = loadFrom(store, catalog, 42);
    expect(result).toMatchObject({ kind: 'corrupt', text: '{"version":1' });
    expect(store.data.get(`${SAVE_KEY}:copia-42`)).toBe('{"version":1');
    expect(store.data.get(SAVE_KEY)).toBe('{"version":1');
  });

  it('avisa quando o navegador não deixa salvar', () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('cheio');
      },
    };
    expect(saveTo(full, 'x')).toBe(false);
  });
});
