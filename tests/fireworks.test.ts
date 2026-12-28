import { describe, expect, it } from 'vitest';
import { fireworkSparks } from '../src/art/fireworks';
import { buildingLaunchers } from '../src/art/generator';
import { PALETTE } from '../src/art/palette';
import rawBuildings from '../src/data/buildings.json';
import { getBuildingDef } from '../src/game/catalog';
import { testCatalog } from './helpers';

const sky = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) * 10) }, (_, i) => fireworkSparks(from + i / 10, 3));

describe('fogos de artifício', () => {
  it('saem do lançador da receita', () => {
    const def = getBuildingDef(testCatalog(rawBuildings), 'hanabi');
    expect(buildingLaunchers(def.art, def.footprint)).toHaveLength(1);
  });

  it('usam só a paleta, sobem e caem perto do lançador', () => {
    const sparks = sky(0, 30).flat();
    for (const { color, alpha, x, up } of sparks) {
      expect(PALETTE[color]).toBeDefined();
      expect(alpha).toBeGreaterThanOrEqual(0);
      expect(alpha).toBeLessThanOrEqual(1);
      expect(Math.abs(x)).toBeLessThan(70);
      expect(up).toBeLessThan(125);
    }
    expect(Math.max(...sparks.map(({ up }) => up))).toBeGreaterThan(80);
  });

  it('variam com o tempo e repetem no mesmo instante', () => {
    expect(fireworkSparks(12.3, 3)).toEqual(fireworkSparks(12.3, 3));
    const frames = sky(0, 30).map((sparks) => JSON.stringify(sparks));
    expect(new Set(frames).size).toBeGreaterThan(250);
  });
});
