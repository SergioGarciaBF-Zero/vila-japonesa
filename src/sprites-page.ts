import { CAR_KINDS, carImage, RESIDENT_KINDS, residentImage } from './art/critters';
import { FRAMES } from './art/frames';
import { ICONS } from './art/icons';
import { PALETTE } from './art/palette';
import { createSpriteStore, toCanvas } from './art/sprites';
import { chunkImage, SURFACES } from './art/ground-art';
import { AROUND, SEA_FRAMES, seaImage, SHORE_FRAMES, shoreTile } from './art/sea';
import { STEPS } from './game/roads';
import { roadPicture, roadTile } from './art/terrain';
import { terrainPicture, wildImage } from './art/wilds';
import { loadGameData } from './core/data';

const zoom = Number(new URLSearchParams(location.search).get('zoom')) || 4;
const { catalog, roads, terrains } = loadGameData();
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
  const buildings = addSection('Construções');
  for (const def of catalog.items) {
    const { image } = sprites.get(def.id);
    addFigure(buildings, enlarge(image), `${def.name} (${image.width}x${image.height})`);
  }

  const looks = addSection('Estrelas e cores');
  const sample = catalog.items.filter((def) => def.income > 0).filter((_, i) => i % 6 === 0);
  for (const def of sample) {
    for (const stars of [1, 2, 3, 4, 5]) {
      const { image } = sprites.get(def.id, { stars, variant: 0, turn: 0 });
      addFigure(looks, enlarge(image), `${def.name}, ${stars}★`);
    }
    for (const variant of [1, 2, 3]) {
      const { image } = sprites.get(def.id, { stars: 0, variant, turn: 0 });
      addFigure(looks, enlarge(image), `${def.name}, cor ${variant}`);
    }
  }

  const turns = addSection('Giros para a direita (um, dois e três quartos de volta)');
  for (const def of catalog.items) {
    for (const turn of [1, 2, 3]) {
      const { image } = sprites.get(def.id, { stars: 0, variant: 0, turn });
      addFigure(turns, enlarge(image), `${def.name}, giro ${turn}`);
    }
  }

  const nights = addSection('Luzes da noite');
  for (const def of catalog.items) {
    const { lights } = sprites.get(def.id);
    if (lights) addFigure(nights, enlarge(lights), def.name);
  }

  const icons = addSection('Ícones');
  for (const [name, icon] of Object.entries(ICONS)) addFigure(icons, enlarge(toCanvas(icon)), name);

  const residents = addSection('Moradores');
  for (let kind = 0; kind < RESIDENT_KINDS; kind++) {
    for (const isBack of [false, true]) {
      for (const isLeft of [false, true]) {
        const image = toCanvas(residentImage(kind, 0, { isLeft, isBack }));
        const caption = `${isBack ? 'costas' : 'frente'}, ${isLeft ? 'esquerda' : 'direita'}`;
        addFigure(residents, enlarge(image), caption);
      }
    }
  }

  const cars = addSection('Carros');
  const directions = ['direita', 'esquerda', 'esquerda, de costas', 'direita, de costas'];
  for (let kind = 0; kind < CAR_KINDS; kind++) {
    STEPS.forEach((step, i) => {
      addFigure(cars, enlarge(toCanvas(carImage(kind, step))), directions[i] ?? '');
    });
  }

  const frames = addSection('Molduras da interface');
  for (const [name, frame] of Object.entries(FRAMES)) {
    addFigure(frames, enlarge(toCanvas(frame)), name);
  }

  const lands = addSection('Terrenos');
  for (const { name, art } of terrains) {
    addFigure(lands, enlarge(toCanvas(terrainPicture(art))), `${name}, na loja`);
    for (const object of art.objects) {
      addFigure(lands, enlarge(toCanvas(wildImage(object, art.surface))), object.detail.type);
    }
  }

  // Um bloco de cada chão, com outro chão atrás e a praia nos lados que sobram.
  const borders = addSection('Divisas entre terrenos');
  SURFACES.forEach((surface, i) => {
    const other = SURFACES[(i + 1) % SURFACES.length] ?? surface;
    const image = chunkImage((_, row) => (row === 0 ? surface : row < 0 ? other : null), 0, 0);
    addFigure(borders, enlarge(toCanvas(image)), `${surface} e ${other}`);
  });

  const terrain = addSection('Ruas');
  for (const mask of [0, 3, 5, 12, 15]) {
    addFigure(terrain, enlarge(toCanvas(roadTile({ sides: mask }))), `rua ${mask}`);
  }
  const lanes = { 'mão dupla': [0, 2, 0, 0], 'duas faixas': [0, 1, 0, 0] } as const;
  for (const [name, lines] of Object.entries(lanes)) {
    addFigure(terrain, enlarge(toCanvas(roadTile({ sides: 11, lines }))), name);
  }
  addFigure(terrain, enlarge(toCanvas(roadTile({ sides: 15, corners: 15 }))), 'cruzamento');

  const sea = addSection('Mar');
  for (let frame = 0; frame < SEA_FRAMES; frame += SEA_FRAMES / 2) {
    addFigure(sea, enlarge(toCanvas(seaImage(frame))), `mar aberto ${frame}`);
  }
  // Mar e areia encostados: a areia fica atrás do mar, na direção das linhas.
  const behind = AROUND.reduce((bits, { row }, i) => (row < 0 ? bits | (1 << i) : bits), 0);
  for (let frame = 0; frame < SHORE_FRAMES; frame += SHORE_FRAMES / 7) {
    const water = shoreTile({ isSand: false, ground: behind, isOdd: false }, frame);
    addFigure(sea, enlarge(toCanvas(water)), `onda na praia ${frame}`);
  }

  const samples = addSection('Ruas na loja');
  for (const { name, art } of roads) {
    addFigure(samples, enlarge(toCanvas(roadPicture(art))), name);
    addFigure(samples, enlarge(toCanvas(roadTile({ sides: 10 }, art))), `${name}, curva`);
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

const sprites = createSpriteStore(catalog, () => {
  render();
});
render();
