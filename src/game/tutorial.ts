import { getBuildingDef, type Catalog } from './catalog';
import { buildingArea, touchesRoad } from './city';
import { currentCity, type GameState } from './state';

/** Passos do tutorial, na ordem em que aparecem. */
export type TutorialStep = 'house' | 'road' | 'collect' | 'business';

/**
 * Próximo passo para quem está começando, ou `null` se já terminou. Sai do estado da cidade,
 * então recarregar a página ou fazer algo antes da hora não atrapalha.
 */
export function tutorialStep(state: GameState, catalog: Catalog): TutorialStep | null {
  if (state.settings.isTutorialDone) return null;
  const city = currentCity(state);
  const earning = city.buildings.filter(({ defId }) => getBuildingDef(catalog, defId).income > 0);
  if (earning.length === 0) return 'house';
  const hasCollected = (state.stats.collect ?? 0) > 0;
  if (!hasCollected && !earning.some((item) => touchesRoad(city, buildingArea(catalog, item)))) {
    return 'road';
  }
  if (!hasCollected) return 'collect';
  const hasBusiness = earning.some(
    ({ defId }) => getBuildingDef(catalog, defId).type === 'business',
  );
  return hasBusiness ? null : 'business';
}
