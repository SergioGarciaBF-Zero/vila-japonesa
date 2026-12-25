import { ICONS, type IconName } from '../art/icons';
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

export type ButtonStyle = 'primary' | 'danger' | 'plain';

export interface Action {
  readonly label: string;
  readonly style?: ButtonStyle;
  readonly icon?: IconName;
  readonly isDisabled?: boolean;
  readonly run: () => void;
  /** Número em destaque no botão; 0 esconde. Só na barra de ferramentas. */
  readonly badge?: () => number;
  /** Tecla que faz o mesmo que o botão; a letra aparece nele. */
  readonly shortcut?: ShortcutId;
  /** Explicação que aparece ao parar o mouse em cima. */
  readonly hint?: string;
}

export function button({
  label,
  style = 'plain',
  icon,
  isDisabled,
  shortcut,
  hint,
  run,
}: Action): HTMLButtonElement {
  const element = el('button', `button ${style}`, icon ? iconImage(icon) : null, label);
  element.type = 'button';
  element.disabled = isDisabled ?? false;
  element.addEventListener('click', run);
  if (hint) element.title = hint;
  if (shortcut) {
    const { letter, digit } = SHORTCUTS[shortcut];
    const keys = [digit, letter].filter((key) => key !== undefined);
    element.dataset['key'] = letter;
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

/** Maior espaço para o desenho de uma construção, em pixels da interface. */
const PICTURE_WIDTH = 86;
const PICTURE_HEIGHT = 100;

interface Size {
  readonly width: number;
  readonly height: number;
}

/** Desenho em um cartão, sempre em ampliação inteira. Sem `url`, só guarda o lugar. */
export function cardPicture({ width, height }: Size, url?: string): HTMLImageElement {
  const picture = el('img', 'card-picture');
  picture.alt = '';
  const scale = fitScale({ width, height }, PICTURE_WIDTH, PICTURE_HEIGHT);
  picture.style.width = `${(width * scale) / window.devicePixelRatio}px`;
  picture.style.aspectRatio = `${width} / ${height}`;
  if (url) picture.src = url;
  return picture;
}

export function buildingPicture({ image, url }: BuildingSprite): HTMLImageElement {
  return cardPicture(image, url);
}

/** Ícone seguido de texto, como em "moeda 120". */
export function amount(icon: IconName, text: string, label: string): HTMLSpanElement {
  const element = el('span', 'amount', iconImage(icon), text);
  element.title = label;
  return element;
}
