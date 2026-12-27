import { describe, expect, it } from 'vitest';
import { generateBuilding, isAnimated } from '../src/art/generator';
import rawBuildings from '../src/data/buildings.json';
import type { BuildingDef, BuildingType } from '../src/game/catalog';
import { testCatalog } from './helpers';

function draw({ art, footprint }: BuildingDef, stars: number, variant: number, phase = 0) {
  return generateBuilding(art, footprint, { stars, variant, turn: 0 }, phase);
}

/**
 * Confere as aparências de todas as construções de um tipo. São muitas imagens: cada tipo fica
 * em um arquivo de teste, para rodarem ao mesmo tempo.
 */
export function checkLooks(type: BuildingType): void {
  const items = testCatalog(rawBuildings).items.filter((def) => def.type === type);

  describe(`aparências (${type})`, () => {
    // Decorações não têm melhorias nem troca de cor.
    const painted = type === 'decoration' ? [] : items;
    it.each(painted)('$id: estrelas e cores mudam a imagem sem mudar a largura', (def) => {
      const looks = [
        draw(def, 0, 0),
        ...[2, 3].map((stars) => draw(def, stars, 0)),
        ...[1, 2, 3].map((variant) => draw(def, 0, variant)),
      ];
      expect(new Set(looks.map(({ width }) => width)).size).toBe(1);
      expect(new Set(looks.map(({ data }) => data.join())).size).toBe(looks.length);
      // A 1ª estrela não muda o desenho: o chão continua o original.
      expect(draw(def, 1, 0).data.join()).toBe(looks[0]?.data.join());
      // A 4ª e a 5ª estrelas aumentam o rendimento, mas não mudam o desenho.
      const third = draw(def, 3, 0).data.join();
      for (const stars of [4, 5]) expect(draw(def, stars, 0).data.join()).toBe(third);
    });

    it.each(items.filter(({ art }) => isAnimated(art)))('$id: a animação se mexe', (def) => {
      const frames = [0, 1, 2, 3].map((phase) => draw(def, 0, 0, phase).data.join());
      expect(new Set(frames).size).toBeGreaterThan(2);
    });
  });
}
