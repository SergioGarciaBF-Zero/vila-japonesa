import { ICONS, type IconName } from '../art/icons';
import { shortcutHint, type PadHint } from '../core/gamepad';
import { SHORTCUTS, type ShortcutId } from '../core/shortcuts';
import { toCanvas, type BuildingSprite } from '../art/sprites';
import { fitScale } from './skin';

type Child = Node | string | null | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children.filter((child) => child !== null && child !== false));
  return element;
}

/** Marca de um botão do controle que fica ao lado do que ele percorre; só aparece jogando nele. */
export function padKey(name: 'LB' | 'RB'): HTMLSpanElement {
  const key = el('span', 'pad-key', name);
  key.setAttribute('aria-hidden', 'true');
  return key;
}

export type ButtonStyle = 'primary' | 'danger' | 'plain';

export interface Action {
  readonly label: string;
  readonly style?: ButtonStyle;
  readonly icon?: IconName;
  readonly isDisabled?: boolean;
  readonly run: () => void;
  /** Número em destaque no botão; 0 esconde. Só na barra de ferramentas. */
  readonly badge?: () => number;
  /** Tecla que faz o mesmo que o botão; o número aparece nele. */
  readonly shortcut?: ShortcutId;
  /** Botão do controle que faz o mesmo; sem ele, vale o do atalho. */
  readonly pad?: PadHint;
  /** Explicação que aparece ao parar o mouse em cima. */
  readonly hint?: string;
}

export function button({
  label,
  style = 'plain',
  icon,
  isDisabled,
  shortcut,
  pad,
  hint,
  run,
}: Action): HTMLButtonElement {
  const element = el('button', `button ${style}`, icon ? iconImage(icon) : null, label);
  element.type = 'button';
  element.disabled = isDisabled ?? false;
  element.addEventListener('click', run);
  if (hint) element.title = hint;
  const padHint = pad ?? (shortcut && shortcutHint(shortcut));
  if (padHint) element.dataset['pad'] = padHint;
  if (shortcut) {
    const { letter, digit } = SHORTCUTS[shortcut];
    const keys = [digit, letter];
    element.dataset['key'] = String(digit);
    element.title = `${hint ?? label} (${keys.join(' ou ')})`;
    element.setAttribute('aria-keyshortcuts', keys.join(' '));
  }
  return element;
}

const iconUrls = new Map<IconName, string>();

/** Ícone do jogo como imagem. `scale` é inteiro, em pixels da interface, para não borrar. */
export function iconImage(name: IconName, scale = 1): HTMLImageElement {
  const source = ICONS[name];
  const url = iconUrls.get(name) ?? toCanvas(source).toDataURL();
  iconUrls.set(name, url);
  const image = el('img', 'icon');
  image.src = url;
  image.alt = '';
  image.style.width = `calc(${source.width * scale} * var(--px))`;
  image.style.height = `calc(${source.height * scale} * var(--px))`;
  return image;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

/** Maior espaço para o desenho de uma construção, fora da loja. */
const SPACE: Size = { width: 86, height: 100 };

/** Desenho em ampliação inteira, para caber em um espaço em pixels da interface. */
export function cardPicture({ width, height }: Size, url: string, space = SPACE): HTMLImageElement {
  const picture = el('img', 'card-picture');
  picture.alt = '';
  const scale = fitScale({ width, height }, space.width, space.height);
  picture.style.width = `${(width * scale) / window.devicePixelRatio}px`;
  picture.style.aspectRatio = `${width} / ${height}`;
  picture.src = url;
  return picture;
}

export function buildingPicture({ image, url }: BuildingSprite): HTMLImageElement {
  return cardPicture(image, url);
}

/** Ícone seguido de texto, como em "cédulas 120". */
export function amount(icon: IconName, text: string, label: string): HTMLSpanElement {
  const element = el('span', 'amount', iconImage(icon), text);
  element.title = label;
  return element;
}
