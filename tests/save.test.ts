import { describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../src/core/config';
import { Game } from '../src/core/game';
import { parseSave, SaveError } from '../src/core/save';
import { loadFrom, saveTo } from '../src/core/storage';
import { dayTime } from '../src/game/daytime';
import { testCatalog, testData, testItem, withOldGround } from './helpers';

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
      return withOldGround(save);
    });
    const { state, savedAt } = parseSave(old, catalog);
    expect(dayTime(state.midnight, savedAt)).toMatchObject({ day: 1, phase: { id: 'morning' } });
  });

  it('ruas de antes dos tipos viram asfalto', () => {
    const old = edit((save) => ({ ...withOldGround(save), version: 5 }));
    const { state } = parseSave(old, catalog);
    expect(Object.fromEntries(state.cities[0]?.roads ?? [])).toEqual({
      '3,3': 'asphalt',
      '4,3': 'asphalt',
    });
  });

  it('a rua de grama, que saiu do jogo, vira rua de terra em todas as ilhas', () => {
    const withRoads = (roads: Record<string, string[]>) =>
      edit((save) => {
        const [city] = save['cities'] as object[];
        return {
          ...save,
          version: 9,
          cities: [
            { ...city, roads },
            { ...city, buildings: [], roads: { grass: ['0,0'] } },
          ],
        };
      });
    const old = withRoads({ dirt: ['1,1'], grass: ['3,3', '4,3'], stone: ['5,3'] });
    const [first, second] = parseSave(old, catalog).state.cities;
    expect(Object.fromEntries(first?.roads ?? [])).toEqual({
      '1,1': 'dirt',
      '3,3': 'dirt',
      '4,3': 'dirt',
      '5,3': 'stone',
    });
    expect(Object.fromEntries(second?.roads ?? [])).toEqual({ '0,0': 'dirt' });
    const [same] = parseSave(withRoads({ asphalt: ['3,3'] }), catalog).state.cities;
    expect(Object.fromEntries(same?.roads ?? [])).toEqual({ '3,3': 'asphalt' });
  });

  it('terra de antes dos terrenos vira campo', () => {
    const old = edit((save) => ({ ...withOldGround(save), version: 5 }));
    const { chunks } = parseSave(old, catalog).state.cities[0] ?? {};
    expect(chunks?.size).toBe(9);
    expect(new Set(chunks?.values())).toEqual(new Set(['meadow']));
  });

  it('guarda o terreno de cada bloco', () => {
    const game = sampleGame();
    game.grant({ coins: 100_000 });
    game.expand({ col: 3, row: 0 }, 'snow');
    game.expand({ col: 3, row: 1 }, 'water');
    const { chunks } = parseSave(game.serialize(), catalog).state.cities[0] ?? {};
    expect(chunks).toEqual(game.city.chunks);
    expect(chunks?.get('3,1')).toBe('water');
  });

  it.each([
    ['texto qualquer', 'oi'],
    ['vazio', ''],
    ['lista', '[]'],
    ['sem versão', edit((save) => delete save['version'])],
    ['versão futura', edit((save) => (save['version'] = 999))],
    ['dinheiro negativo', edit((save) => (save['coins'] = -5))],
    ['dinheiro em texto', edit((save) => (save['coins'] = '100'))],
    ['sem ilhas', edit((save) => (save['cities'] = []))],
    ['ilha inexistente', edit((save) => (save['activeCity'] = 3))],
    ['ilha sem terra', edit((save) => (save['cities'] = [{ chunks: {}, roads: {} }]))],
    [
      'ruas inválidas',
      edit(
        (save) => (save['cities'] = [{ chunks: { meadow: ['0,0'] }, roads: { asphalt: ['a'] } }]),
      ),
    ],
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
