import type { Area } from '../iso/coords';
import { getBuildingDef, type BuildingDef, type Catalog } from './catalog';
import { buildingArea, type City, type PlacedBuilding } from './city';

export const MAX_STARS = 5;
const BONUS_PER_STAR = 0.2;
/** O bônus somado das decorações nunca passa disto. */
export const MAX_DECORATION_BONUS = 0.25;
/** Rendimento extra de cada ilha em relação à anterior. */
const BONUS_PER_ISLAND = 0.25;

/** Tiles entre duas áreas; encostadas, até na diagonal, contam 1. */
export function areaDistance(a: Area, b: Area): number {
  const cols = Math.max(a.col - (b.col + b.cols - 1), b.col - (a.col + a.cols - 1), 0);
  const rows = Math.max(a.row - (b.row + b.rows - 1), b.row - (a.row + a.rows - 1), 0);
  return Math.max(cols, rows);
}

/** Bônus das decorações por perto, de 0 a 0,25. */
export function decorationBonus(city: City, catalog: Catalog, area: Area): number {
  let percent = 0;
  for (const other of city.buildings) {
    const { bonus } = getBuildingDef(catalog, other.defId);
    if (bonus && areaDistance(area, buildingArea(catalog, other)) <= bonus.radius) {
      percent += bonus.percent;
    }
  }
  return Math.min(MAX_DECORATION_BONUS, percent / 100);
}

export function islandBonus(index: number): number {
  return index * BONUS_PER_ISLAND;
}

/** Quanto o rendimento é multiplicado: estrelas, decorações e ilha se multiplicam. */
export function incomeMultiplier(
  city: City,
  islandIndex: number,
  catalog: Catalog,
  building: PlacedBuilding,
): number {
  return (
    (1 + building.stars * BONUS_PER_STAR) *
    (1 + decorationBonus(city, catalog, buildingArea(catalog, building))) *
    (1 + islandBonus(islandIndex))
  );
}

/** Rendimento de um ciclo, já com todos os bônus. */
export function incomeOf(
  city: City,
  islandIndex: number,
  catalog: Catalog,
  building: PlacedBuilding,
): number {
  const { income } = getBuildingDef(catalog, building.defId);
  // A folga evita que 1,2 x 100 vire 119 por arredondamento binário.
  return Math.floor(income * incomeMultiplier(city, islandIndex, catalog, building) + 1e-6);
}

export interface Price {
  readonly coins: number;
  readonly gems: number;
}

/** Cada estrela custa 50% mais que a anterior; a primeira custa o preço da construção. */
const STAR_COST_GROWTH = 1.5;

export function upgradeCost(def: BuildingDef, stars: number): Price {
  const factor = STAR_COST_GROWTH ** stars;
  return {
    coins: Math.round(def.cost.coins * factor),
    // Construções de gemas: metade do preço, para as 5 estrelas não ficarem fora de alcance.
    gems: Math.ceil((def.cost.gems * factor) / 2),
  };
}

/** Parte do que foi gasto, com melhorias, devolvida ao vender. */
export const SELL_REFUND = 0.5;

export function sellValue(def: BuildingDef, stars: number): Price {
  let { coins, gems } = def.cost;
  for (let star = 0; star < stars; star++) {
    const cost = upgradeCost(def, star);
    coins += cost.coins;
    gems += cost.gems;
  }
  return { coins: Math.floor(coins * SELL_REFUND), gems: Math.floor(gems * SELL_REFUND) };
}
