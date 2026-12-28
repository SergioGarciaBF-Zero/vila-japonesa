import { describe, expect, it } from 'vitest';
import { parseRoadArt } from '../src/art/road-art';
import rawRoads from '../src/data/roads.json';
import { fitsGround, getRoadType, parseRoadTypes } from '../src/game/road-types';

const parse = (raw: unknown) => parseRoadTypes(raw, parseRoadArt);
const [first] = rawRoads;

describe('tipos de rua', () => {
  it('aceita o roads.json do jogo, com nomes diferentes e todos no nível 1', () => {
    const types = parse(rawRoads);
    expect(new Set(types.map(({ name }) => name)).size).toBe(types.length);
    expect(types.every(({ level }) => level === 1)).toBe(true);
  });

  it('cobra o mesmo por tile em todos os tipos', () => {
    expect(new Set(parse(rawRoads).map(({ cost }) => cost)).size).toBe(1);
  });

  it.each([
    ['lista vazia', [], 'vazia'],
    ['formato errado', {}, 'vazia'],
    ['id repetido', [first, first], 'repetido'],
    ['chão vazio', [{ ...first, onlyOn: '' }], '"onlyOn"'],
    ['walkOnly errado', [{ ...first, walkOnly: 'sim' }], '"walkOnly"'],
    ['preço zero', [{ ...first, cost: 0 }], '"cost"'],
    ['sem nome', [{ ...first, name: '' }], '"name"'],
    ['sem arte', [{ ...first, art: undefined }], '"art.surface"'],
    ['borda errada', [{ ...first, art: { ...first?.art, border: 'neon' } }], '"art.border"'],
    ['cor fora da paleta', [{ ...first, art: { ...first?.art, base: 'neon' } }], '"art.base"'],
  ])('explica o problema: %s', (_, raw, text) => {
    expect(() => parse(raw)).toThrow(text);
  });

  it('só restringe o chão e o trânsito de quem pede', () => {
    const special = parse(rawRoads).filter(
      (type) => type.onlyOn !== null || type.notOn !== null || type.isWalkOnly,
    );
    expect(
      special.map(({ id, onlyOn, notOn, isWalkOnly }) => [id, onlyOn, notOn, isWalkOnly]),
    ).toEqual([
      ['lily', 'water', null, true],
      ['pebbles', null, 'water', true],
    ]);
  });

  it('não faz o caminho de pedregulhos na água', () => {
    const pebbles = getRoadType(parse(rawRoads), 'pebbles');
    expect(fitsGround(pebbles, 'water')).toBe(false);
    expect(fitsGround(pebbles, 'meadow')).toBe(true);
  });

  it('usa o primeiro tipo no lugar de um que saiu do jogo', () => {
    const types = parse(rawRoads);
    expect(getRoadType(types, 'stone').name).toBe('Caminho de pedra');
    expect(getRoadType(types, 'gone')).toBe(types[0]);
    expect(getRoadType(types, undefined)).toBe(types[0]);
  });
});
