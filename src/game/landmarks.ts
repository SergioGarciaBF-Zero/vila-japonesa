import { getBuildingDef, type Catalog } from './catalog';
import { findBuilding, placeBuilding, type City } from './city';
import type { GameState } from './state';

/** Diz se a construção é um marco da ilha, que não se vende, não se move e não muda. */
export function isLandmark(city: City, catalog: Catalog, id: number): boolean {
  const building = findBuilding(city, id);
  return building !== null && getBuildingDef(catalog, building.defId).type === 'landmark';
}

/** Diz se a ilha só tem os marcos com que nasceu, como o Monte Fuji. */
export function isUntouched(city: City, catalog: Catalog): boolean {
  return city.buildings.every(({ defId }) => getBuildingDef(catalog, defId).type === 'landmark');
}

/** A partida com os marcos do catálogo no lugar deles, na primeira ilha. */
export function withLandmarks(state: GameState, catalog: Catalog): GameState {
  const [home, ...others] = state.cities;
  if (!home) return state;
  const city = catalog.items.reduce((current, def) => {
    const isThere = current.buildings.some(({ defId }) => defId === def.id);
    return def.at && !isThere ? placeBuilding(current, catalog, def.id, def.at) : current;
  }, home);
  return city === home ? state : { ...state, cities: [city, ...others] };
}
