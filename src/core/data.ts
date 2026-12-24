import { readArt } from '../art/sprites';
import rawBuildings from '../data/buildings.json';
import rawLevels from '../data/levels.json';
import { parseCatalog, type Catalog } from '../game/catalog';
import { parseLevels, type LevelRewards } from '../game/progression';

/** Conteúdo do jogo, lido dos arquivos em src/data e já validado. */
export interface GameData {
  readonly catalog: Catalog;
  readonly levels: LevelRewards;
}

export function loadGameData(): GameData {
  return { catalog: parseCatalog(rawBuildings, readArt), levels: parseLevels(rawLevels) };
}
