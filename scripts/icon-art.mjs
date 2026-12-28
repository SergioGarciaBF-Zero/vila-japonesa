// O desenho do ícone: o Monte Fuji, o sol, um torii e um galho de cerejeira.
// A cena tem 64x64 pontos, com o que importa no miolo (os celulares recortam as bordas), e
// continua para fora deles: o ícone adaptável do Android precisa da margem.

/** Nomes das cores da paleta do ponto (x, y) da cena. */
export function iconColor(x, y) {
  return branch(x, y) ?? torii(x, y) ?? ground(x, y) ?? fuji(x, y) ?? sun(x, y) ?? sky(y);
}

// Céu em faixas, com a passagem de uma para a outra em xadrez, sem degradê.
function sky(y) {
  const bands = [
    [12, 'blue'],
    [27, 'skyLight'],
    [39, 'creamLight'],
  ];
  for (const [end, color] of bands) if (y < end) return color;
  return 'pinkLight';
}

function sun(x, y) {
  const far = Math.hypot(x - 45, y - 16);
  if (far > 9.5) return null;
  return x + y < 56 ? 'orange' : far > 8 ? 'redDark' : 'red';
}

/** Meia largura do monte na altura y: as encostas abrem cada vez mais, como as do Fuji. */
const slope = (y) => 5 + (y - 18) * 0.6 + Math.max(0, y - 34) ** 2 * 0.045;

function fuji(x, y) {
  if (y < 18 || y > 52) return null;
  const off = x - 31.5;
  const half = slope(y);
  if (Math.abs(off) > half) return null;
  if (Math.abs(off) > half - 1 || y === 18) return 'ink';
  // A neve desce em pontas.
  const snow = 28 + [4, 3, 1, 0, 2, 4, 2, 0, 1, 3][Math.floor((x + 80) / 2) % 10];
  const isShade = off > half * 0.25;
  if (y < snow) return isShade ? 'mist' : 'white';
  if (y < snow + 1) return 'blueDark';
  return isShade ? 'blueDark' : off < -half * 0.45 ? 'steel' : 'slate';
}

function ground(x, y) {
  // Lago e, na frente, a margem de grama.
  const shore = 55 + Math.round(Math.sin(x / 7) * 1.4);
  if (y > shore) return (x * 5 + y * 11) % 23 < 3 ? 'green' : 'greenLight';
  if (y === shore) return 'greenDark';
  if (y < 48) return null;
  if (y === 48) return 'white';
  return (x + y * 7) % 13 < 4 && y % 2 === 0 ? 'skyLight' : 'tealLight';
}

// O torii, da frente. Cada peça é um retângulo; o contorno sai da vizinhança.
function toriiPart(x, y) {
  // Viga de cima, com as pontas levantadas.
  const lift = Math.max(0, Math.round((Math.abs(x - 31.5) - 7) / 3.5));
  if (x >= 17 && x <= 46) {
    if (y >= 40 - lift && y <= 41 - lift) return 'ink';
    if (y >= 42 - lift && y <= 44 - lift) return y === 42 - lift ? 'orange' : 'red';
  }
  if (y >= 48 && y <= 49 && x >= 21 && x <= 42) return y === 48 ? 'orange' : 'red';
  if (y >= 44 && y <= 47 && x >= 30 && x <= 33) return x < 32 ? 'yellow' : 'amber';
  for (const left of [23, 37]) {
    if (x >= left && x <= left + 3 && y >= 44 && y <= 58) {
      if (y >= 56) return 'ink';
      return x === left ? 'orange' : x === left + 3 ? 'redDark' : 'red';
    }
  }
  return null;
}

function torii(x, y) {
  const color = toriiPart(x, y);
  if (color) return color;
  const near = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([dx, dy]) => toriiPart(x + dx, y + dy));
  return near ? 'ink' : null;
}

// Galho no alto à esquerda, com flores de cinco pétalas.
const BLOSSOMS = [
  [11, 13, 4.2],
  [19, 8, 3.4],
  [8, 22, 3],
  [20, 17, 2.6],
  [3, 8, 3.6],
];
const WOOD = [
  [-18, 2, 6, 11],
  [6, 11, 18, 9],
  [6, 11, 9, 21],
  [11, 12, 20, 17],
];

function petal(x, y) {
  for (const [cx, cy, size] of BLOSSOMS) {
    const dx = x - cx;
    const dy = y - cy;
    const far = Math.hypot(dx, dy);
    const turn = Math.atan2(dy, dx) + Math.PI / 2;
    if (far > size * (0.78 + 0.22 * Math.cos(turn * 5))) continue;
    if (far < 1.1) return 'yellow';
    if (far < 2) return 'red';
    return dx + dy < -1 ? 'pinkLight' : 'pink';
  }
  return null;
}

function twig(x, y) {
  return WOOD.some(([x0, y0, x1, y1]) => {
    const [ax, ay] = [x1 - x0, y1 - y0];
    const t = Math.min(1, Math.max(0, ((x - x0) * ax + (y - y0) * ay) / (ax * ax + ay * ay)));
    return Math.hypot(x - x0 - ax * t, y - y0 - ay * t) < 1.3;
  });
}

function branch(x, y) {
  const color = petal(x, y);
  if (color) return color;
  const isEdge = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([dx, dy]) => petal(x + dx, y + dy));
  if (isEdge) return 'redDark';
  return twig(x, y) ? 'woodDark' : null;
}
