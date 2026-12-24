import { describe, expect, it } from 'vitest';
import rawBuildings from '../src/data/buildings.json';
import { CatalogError, getBuildingDef } from '../src/game/catalog';
import { testCatalog } from './helpers';

const valid = {
  id: 'bakery',
  type: 'business',
  name: 'Padaria',
  level: 2,
  footprint: [2, 2],
  cost: { coins: 390 },
  buildSeconds: 10,
  cycleSeconds: 120,
  income: 100,
  populationRequired: 4,
  xp: 36,
  art: { wall: 'cream', roof: 'orange' },
};

function problemsOf(raw: unknown): string {
  try {
    testCatalog(raw);
  } catch (error) {
    if (error instanceof CatalogError) return error.problems.join('\n');
    throw error;
  }
  return '';
}

describe('parseCatalog', () => {
  it('aceita o buildings.json do jogo', () => {
    expect(problemsOf(rawBuildings)).toBe('');
  });

  it('completa os campos que não se aplicam', () => {
    const def = getBuildingDef(testCatalog([valid]), 'bakery');
    expect(def.cost).toEqual({ coins: 390, gems: 0 });
    expect(def.population).toBe(0);
    expect(def.footprint).toEqual([2, 2]);
  });

  it.each([
    ['campo ausente', { ...valid, income: undefined }, '"income"'],
    ['número negativo', { ...valid, xp: -1 }, '"xp"'],
    ['número quebrado', { ...valid, level: 1.5 }, '"level"'],
    ['texto no lugar de número', { ...valid, cycleSeconds: '120' }, '"cycleSeconds"'],
    ['área com um lado só', { ...valid, footprint: [2] }, '"footprint"'],
    ['área com lado zero', { ...valid, footprint: [2, 0] }, '"footprint"'],
    ['área grande demais', { ...valid, footprint: [2, 9] }, '"footprint"'],
    ['tipo desconhecido', { ...valid, type: 'shop' }, '"type"'],
    ['custo vazio', { ...valid, cost: {} }, '"cost"'],
    ['id com espaço', { ...valid, id: 'minha casa' }, '"id"'],
    ['nome vazio', { ...valid, name: ' ' }, '"name"'],
    ['casa sem habitantes', { ...valid, type: 'house' }, '"population"'],
    ['arte ausente', { ...valid, art: undefined }, '"art"'],
    ['cor fora da paleta', { ...valid, art: { wall: 'neon' } }, '"art.wall"'],
    ['telhado desconhecido', { ...valid, art: { roofType: 'round' } }, '"art.roofType"'],
    ['enfeite desconhecido', { ...valid, art: { details: ['dragon'] } }, '"art.details[0]"'],
    ['campo de arte com erro de digitação', { ...valid, art: { rof: 'red' } }, '"art.rof"'],
    [
      'volume com cor errada',
      { ...valid, art: { volumes: [{ roof: 1 }] } },
      '"art.volumes[0].roof"',
    ],
  ])('explica o problema: %s', (_, item, field) => {
    const problems = problemsOf([item]);
    expect(problems).toContain('item 1');
    expect(problems).toContain(field);
  });

  it('acusa id repetido, lista vazia e formato errado', () => {
    expect(problemsOf([valid, valid])).toContain('item 2 ("bakery"): "id" repetido');
    expect(problemsOf([])).toContain('vazia');
    expect(problemsOf({})).toContain('lista');
    expect(problemsOf([null])).toContain('item 1: deve ser um objeto');
  });

  it('lista todos os problemas de uma vez', () => {
    const problems = problemsOf([
      { ...valid, xp: 0 },
      { ...valid, id: 'cafe', level: 0 },
    ]);
    expect(problems.split('\n')).toHaveLength(2);
  });
});
