import { readArt } from '../art/sprites';
import rawBuildings from '../data/buildings.json';
import rawLevels from '../data/levels.json';
import rawMissions from '../data/missions.json';
import type { Rules } from '../game/actions';
import { parseCatalog } from '../game/catalog';
import { parseMissions } from '../game/missions';
import { parseLevels } from '../game/progression';

/** Conteúdo do jogo, lido dos arquivos em src/data e já validado. */
export type GameData = Rules;

export function loadGameData(): GameData {
  const catalog = parseCatalog(rawBuildings, readArt);
  return { catalog, levels: parseLevels(rawLevels), missions: parseMissions(rawMissions, catalog) };
}
