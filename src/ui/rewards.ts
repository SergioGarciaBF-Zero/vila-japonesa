import type { SpriteStore } from '../art/sprites';
import type { Game, GameEvent } from '../core/game';
import { MAX_DAILY_GEMS } from '../game/progression';
import { openDialog } from './dialogs';
import { amount, el, iconImage } from './dom';
import { formatNumber, plural } from './format';

type LevelUp = Extract<GameEvent, { type: 'level-up' }>;

/** Comemoração de nível: prêmio e o que foi liberado. */
export function showLevelUp(
  root: HTMLElement,
  sprites: SpriteStore,
  { level, reward, unlocked }: LevelUp,
): void {
  const pictures = unlocked.map((def) => {
    const picture = el('img', 'card-picture');
    picture.src = sprites.get(def.id).image.toDataURL();
    picture.alt = '';
    return el('figure', 'unlocked', picture, el('figcaption', '', def.name));
  });
  openDialog(root, {
    title: `Nível ${level}!`,
    className: 'celebration',
    body: [
      el('div', 'big-icon', iconImage('star', 8)),
      el(
        'p',
        'reward',
        'Você ganhou ',
        amount('gem', formatNumber(reward.gems), 'Gemas'),
        reward.coins > 0 && ' e ',
        reward.coins > 0 && amount('coin', formatNumber(reward.coins), 'Moedas'),
      ),
      ...(pictures.length > 0
        ? [el('p', '', 'Novidades na loja:'), el('div', 'unlocked-list', ...pictures)]
        : []),
    ],
    actions: [{ label: 'Continuar', style: 'primary', run: () => undefined }],
  });
}

export function openDailyReward(root: HTMLElement, game: Game): void {
  const today = game.dailyGems;
  if (today === 0) return;
  const days = Array.from({ length: MAX_DAILY_GEMS }, (_, i) => {
    const gems = i + 1;
    const day = el(
      'div',
      'day',
      el('small', '', `Dia ${gems}`),
      amount('gem', String(gems), 'Gemas'),
    );
    day.classList.toggle('is-today', gems === today);
    day.classList.toggle('is-past', gems < today);
    return day;
  });
  openDialog(root, {
    title: 'Presente do dia',
    body: [el('p', '', 'Volte todos os dias para o presente crescer.'), el('div', 'days', ...days)],
    actions: [
      {
        label: `Receber ${plural(today, 'gema', 'gemas')}`,
        style: 'primary',
        run: () => {
          game.claimDaily();
        },
      },
    ],
  });
}
