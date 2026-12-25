import { noise } from './noise';
import { darker, lighter, type Paint, type Tone } from './raster';
import type { Texture } from './recipe';

/**
 * Paredes japonesas. O material da parede pinta a madeira; o reboco e o papel são claros.
 *
 * - `shoji`: portas de correr de papel, que acendem à noite.
 * - `lattice`: treliça de madeira das casas de cidade.
 * - `timber`: reboco branco entre colunas e vigas.
 * - `namako`: azulejos escuros com juntas brancas em diagonal, dos armazéns.
 * - `rampart`: muralha de pedras irregulares.
 * - `keep`: torre de castelo, com tábuas embaixo e janelinhas gradeadas.
 */
type JapaneseTexture = 'shoji' | 'lattice' | 'timber' | 'namako' | 'rampart' | 'keep';

export function isJapaneseTexture(texture: Texture): texture is JapaneseTexture {
  return ['shoji', 'lattice', 'timber', 'namako', 'rampart', 'keep'].includes(texture);
}

const plaster = (tone: Tone): Paint => ({ color: tone === 2 ? 'mist' : 'white' });
const paper = (tone: Tone): Paint => ({
  color: tone === 2 ? 'cream' : 'creamLight',
  glow: 'yellowLight',
});

/** Porta de correr no meio da fachada: duas folhas de papel com moldura. */
function slidingDoor(u: number, v: number, length: number, tone: Tone): Paint | null {
  const du = Math.abs(u - length / 2);
  if (du >= 6 || v >= 11) return null;
  const isFrame = du > 5 || du < 0.6 || v > 10 || v < 1.5;
  return isFrame || (v > 5 && v < 6) ? { material: 'wood', tone: darker(tone) } : paper(tone);
}

export function japaneseWall(
  texture: JapaneseTexture,
  u: number,
  v: number,
  length: number,
  height: number,
  hasDoor: boolean,
  tone: Tone,
): Paint {
  if (hasDoor) {
    const door = slidingDoor(u, v, length, tone);
    if (door) return door;
  }
  // As colunas se ajustam ao comprimento: sempre há uma em cada ponta.
  const bays = Math.max(1, Math.round(length / 9));
  const bay = length / bays;
  const inBay = u % bay;
  const isPost = inBay < 1.2 || u > length - 1.2;
  switch (texture) {
    case 'shoji': {
      if (isPost || v < 1.5 || v > height - 1.5) return { tone };
      // Acima das portas, uma faixa de reboco.
      if (height > 13 && v > 11) return v < 12.2 ? { tone } : plaster(tone);
      if (v < 4) return { tone: darker(tone) };
      const isGrid = Math.abs(inBay - bay / 2) < 0.6 || Math.floor(v) % 4 === 0;
      return isGrid ? { material: 'wood', tone: lighter(tone) } : paper(tone);
    }
    case 'lattice': {
      const level = v % 13;
      if (isPost || level < 2 || level > 11.5) return { tone };
      return Math.floor(u) % 3 === 0
        ? { tone: tone === 2 ? 2 : darker(tone) }
        : { color: tone === 2 ? 'wood' : 'amber', glow: 'yellow' };
    }
    case 'timber': {
      const level = v % 11;
      return isPost || v < 1.5 || level > 9.8 || v > height - 1.2 ? { tone } : plaster(tone);
    }
    case 'namako': {
      const isJoint = Math.floor(u + v + 64) % 8 === 0 || Math.floor(u - v + 64) % 8 === 0;
      if (v > height * 0.62) return plaster(tone);
      return isJoint ? plaster(tone) : { material: 'dark', tone: tone === 2 ? 1 : 0 };
    }
    case 'rampart': {
      const row = Math.floor(v / 4.5);
      const shift = noise(row, 3, 11) * 7;
      const width = 6 + noise(row, 9, 2) * 3;
      const stone = Math.floor((u + shift) / width);
      const isGap = v % 4.5 < 0.9 || (u + shift) % width < 0.9;
      if (isGap) return { color: tone === 2 ? 'purpleDark' : 'slate' };
      const shade = noise(stone, row, 17);
      return { tone: shade > 0.7 ? darker(tone) : shade < 0.25 ? lighter(tone) : tone };
    }
    case 'keep': {
      const from = height * 0.34;
      if (v < from) return { tone: Math.floor(v) % 3 === 0 ? darker(tone) : tone };
      const middle = from + (height - from) / 2;
      const isWindow = Math.abs(inBay - bay / 2) < 2 && Math.abs(v - middle) < 2.4;
      if (!isWindow) return plaster(tone);
      return Math.floor(inBay - bay / 2 + 8) % 2 === 0
        ? { color: 'ink' }
        : { color: 'woodDark', glow: 'yellowLight' };
    }
  }
}
