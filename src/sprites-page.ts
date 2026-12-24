import { PALETTE } from './art/palette';
import { createSpriteStore, readArt, toCanvas } from './art/sprites';
import { grassTile, roadTile, sandTile, TERRAIN_VARIANTS, waterTile } from './art/terrain';
import rawBuildings from './data/buildings.json';
import { parseCatalog } from './game/catalog';

const zoom = Number(new URLSearchParams(location.search).get('zoom')) || 4;
const main = document.querySelector('main') ?? document.body;

function addSection(title: string): HTMLElement {
  const heading = document.createElement('h2');
  heading.textContent = title;
  const section = document.createElement('section');
  main.append(heading, section);
  return section;
}

function addFigure(section: HTMLElement, content: HTMLElement, caption: string): void {
  const figure = document.createElement('figure');
  const text = document.createElement('figcaption');
  text.textContent = caption;
  figure.append(content, text);
  section.append(figure);
}

function enlarge(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d')?.drawImage(source, 0, 0);
  copy.style.width = `${source.width * zoom}px`;
  return copy;
}

function render(): void {
  main.replaceChildren();
  const catalog = parseCatalog(rawBuildings, readArt);
  const buildings = addSection('Construções');
  for (const def of catalog.items) {
    const { image } = sprites.get(def.id);
    addFigure(buildings, enlarge(image), `${def.name} (${image.width}x${image.height})`);
  }

  const terrain = addSection('Terreno');
  for (let i = 0; i < TERRAIN_VARIANTS; i++) {
    addFigure(terrain, enlarge(toCanvas(grassTile(i))), `grama ${i}`);
    addFigure(terrain, enlarge(toCanvas(waterTile(i))), `água ${i}`);
  }
  for (const mask of [0, 3, 5, 12, 15]) {
    addFigure(terrain, enlarge(toCanvas(sandTile(mask))), `areia ${mask}`);
    addFigure(terrain, enlarge(toCanvas(roadTile(mask))), `rua ${mask}`);
  }

  const palette = addSection(`Paleta (${Object.keys(PALETTE).length} cores)`);
  for (const [name, hex] of Object.entries(PALETTE)) {
    const swatch = document.createElement('div');
    swatch.style.background = hex;
    const box = document.createElement('div');
    box.className = 'color';
    box.append(swatch, `${name} ${hex}`);
    palette.append(box);
  }
}

const sprites = createSpriteStore(parseCatalog(rawBuildings, readArt), () => {
  render();
});
render();
