import { getBuildingDef, type BuildingDef, type Catalog } from './catalog';
import { buildingArea, touchesRoad, type City, type PlacedBuilding } from './city';

/**
 * Situação de uma construção:
 * - `building`: em obra;
 * - `no-road` e `no-people`: pronta, mas parada por falta de rua ou de habitantes;
 * - `running`: ciclo correndo;
 * - `ready`: ciclo completo, esperando a coleta;
 * - `idle`: não rende nada (decorações).
 */
export type BuildingStatus = 'building' | 'no-road' | 'no-people' | 'running' | 'ready' | 'idle';

export interface Population {
  readonly total: number;
  /** Habitantes reservados pelos empreendimentos, inclusive os em obra. */
  readonly used: number;
}

export function cityPopulation(city: City, catalog: Catalog): Population {
  let total = 0;
  let used = 0;
  for (const building of city.buildings) {
    const def = getBuildingDef(catalog, building.defId);
    if (building.buildEndsAt === null) total += def.population;
    used += def.populationRequired;
  }
  return { total, used };
}

/**
 * Empreendimentos que têm habitantes suficientes. Quando faltam (por exemplo, depois de
 * vender uma casa), os mais antigos têm prioridade.
 */
function staffedIds(city: City, catalog: Catalog): ReadonlySet<number> {
  let free = cityPopulation(city, catalog).total;
  const staffed = new Set<number>();
  for (const { id, defId } of [...city.buildings].sort((a, b) => a.id - b.id)) {
    const { populationRequired } = getBuildingDef(catalog, defId);
    if (populationRequired > free) continue;
    free -= populationRequired;
    staffed.add(id);
  }
  return staffed;
}

export function cycleMs(def: BuildingDef): number {
  return def.cycleSeconds * 1000;
}

/** Tempo já cumprido do ciclo atual. Relógio que volta no tempo conta como zero. */
export function cycleProgressMs(building: PlacedBuilding, def: BuildingDef, now: number): number {
  const running = building.runningSince === null ? 0 : Math.max(0, now - building.runningSince);
  return Math.min(cycleMs(def), building.progressMs + running);
}

export function buildingStatus(
  building: PlacedBuilding,
  def: BuildingDef,
  hasRoad: boolean,
  now: number,
): BuildingStatus {
  if (building.buildEndsAt !== null) return 'building';
  if (def.income === 0) return 'idle';
  if (cycleProgressMs(building, def, now) >= cycleMs(def)) return 'ready';
  if (building.runningSince !== null) return 'running';
  return hasRoad ? 'no-people' : 'no-road';
}

/** Liga ou pausa os ciclos conforme rua e habitantes. Pausar guarda o tempo já cumprido. */
function syncCycles(city: City, catalog: Catalog, now: number): City {
  const staffed = staffedIds(city, catalog);
  let hasChanged = false;
  const buildings = city.buildings.map((building) => {
    const def = getBuildingDef(catalog, building.defId);
    if (building.buildEndsAt !== null || def.income === 0) return building;
    const isActive = staffed.has(building.id) && touchesRoad(city, buildingArea(catalog, building));
    if (isActive === (building.runningSince !== null)) return building;
    hasChanged = true;
    return isActive
      ? { ...building, runningSince: now }
      : { ...building, progressMs: cycleProgressMs(building, def, now), runningSince: null };
  });
  return hasChanged ? { ...city, buildings } : city;
}

/**
 * Leva a cidade até `now`: conclui as obras vencidas, na ordem em que terminaram, e ajusta os
 * ciclos. A ordem importa: uma casa pronta com o jogo fechado libera o comércio daquele momento
 * em diante, não só quando o jogador volta.
 */
export function advanceCity(city: City, catalog: Catalog, now: number): City {
  let current = city;
  for (;;) {
    const next = current.buildings.reduce<number | null>((earliest, { buildEndsAt }) => {
      if (buildEndsAt === null || buildEndsAt > now) return earliest;
      return earliest === null ? buildEndsAt : Math.min(earliest, buildEndsAt);
    }, null);
    if (next === null) return syncCycles(current, catalog, now);
    // Antes de mudar a população, fecha as contas com a situação anterior.
    current = {
      ...current,
      buildings: current.buildings.map((building) =>
        building.buildEndsAt === next ? { ...building, buildEndsAt: null } : building,
      ),
    };
    current = syncCycles(current, catalog, next);
  }
}

/** Move todos os horários guardados. Usado quando o relógio do aparelho volta no tempo. */
export function shiftCityTime(city: City, deltaMs: number): City {
  return {
    ...city,
    buildings: city.buildings.map((building) => ({
      ...building,
      buildEndsAt: building.buildEndsAt === null ? null : building.buildEndsAt + deltaMs,
      runningSince: building.runningSince === null ? null : building.runningSince + deltaMs,
    })),
  };
}
