import type { IconName } from '../art/icons';
import type { Editor, Mode, Tool } from '../core/editor';
import type { Game } from '../core/game';
import { ROTATE_KEY } from '../core/shortcuts';
import { surfaceLabel } from '../game/terrains';
import { canUpgrade, speedUpCost } from '../game/actions';
import {
  areaDistance,
  incomeMultiplier,
  incomeOf,
  sellValue,
  upgradeCost,
  type Price,
} from '../game/bonus';
import { getBuildingDef, type BuildingDef } from '../game/catalog';
import {
  buildingArea,
  findBuilding,
  touchesRoad,
  type PlacedBuilding,
  type PlacementCheck,
} from '../game/city';
import { canPay, expansionCost } from '../game/expansion';
import { getTerrain } from '../game/terrains';
import { getRoadType } from '../game/road-types';
import { buildingStatus, cycleMs, cycleProgressMs } from '../game/production';
import { button, el, iconImage, padKey, type Action } from './dom';
import { formatDuration, formatNumber, money, plural } from './format';
import { problemText } from './shop';

interface Panel {
  readonly title?: string;
  readonly text: string;
  readonly actions: readonly Action[];
}

/** Na ordem dos números do teclado; as Missões vêm depois. */
const TOOLS: readonly { readonly tool: Tool; readonly label: string; readonly icon: IconName }[] = [
  { tool: 'build', label: 'Construir', icon: 'build' },
  { tool: 'sell', label: 'Vender', icon: 'sell' },
  { tool: 'move', label: 'Mover', icon: 'move' },
];

const PLACEMENT_TEXT: Readonly<Record<PlacementCheck, string>> = {
  ok: 'lugar livre',
  outside: 'fora do mapa',
  occupied: 'espaço ocupado',
  biome: 'bioma errado',
};

/** Barra de ferramentas e o painel que muda conforme o que o jogador está fazendo. */
export function createToolbar(
  root: HTMLElement,
  game: Game,
  editor: Editor,
  isPad: () => boolean,
  extraTools: readonly Action[],
): {
  update(): void;
  /** Onde o painel está na página, ou `null` quando está fechado. */
  panelBox(): DOMRect | null;
} {
  const title = el('strong', 'panel-title');
  const message = el('p', 'panel-text');
  message.setAttribute('role', 'status');
  const actions = el('div', 'panel-actions');
  const panel = el('div', 'panel', el('div', 'panel-info', title, message), actions);

  const tools = el('div', 'tools');
  tools.setAttribute('role', 'toolbar');
  tools.setAttribute('aria-label', 'Ferramentas');
  const toolButtons = TOOLS.map(({ tool, label, icon }) => {
    const element = button({
      label,
      icon,
      shortcut: tool,
      run: () => {
        editor.chooseTool(tool);
      },
    });
    return { tool, element };
  });
  const extraButtons = extraTools.map((action) => ({ action, element: button(action) }));
  const barButtons = [...toolButtons, ...extraButtons].map(({ element }) => element);
  tools.append(padKey('LB'), ...barButtons, padKey('RB'));
  const roadView = button({
    label: 'Ver caminhos',
    icon: 'roads',
    shortcut: 'roads',
    run: () => {
      editor.toggleRoadView();
    },
  });
  const hoverCollect = button({
    label: 'Coletar',
    icon: 'magnet',
    shortcut: 'hover-collect',
    hint: 'Coletar só de passar o mouse',
    run: () => {
      game.setHoverCollect(!game.state.settings.isHoverCollect);
    },
  });
  hoverCollect.classList.add('hover-collect');
  const buttonsSwitch = button({
    label: '',
    shortcut: 'buttons',
    hint: 'Ver ou ocultar os botões',
    run: () => {
      game.setButtonsHidden(!game.state.settings.areButtonsHidden);
    },
  });
  // Este fica sempre à vista: sem teclado, é o único jeito de trazer os outros de volta.
  buttonsSwitch.classList.add('buttons-switch');
  let shownHidden: boolean | null = null;
  const updateButtonsSwitch = (): void => {
    const { areButtonsHidden } = game.state.settings;
    if (areButtonsHidden === shownHidden) return;
    shownHidden = areButtonsHidden;
    document.body.classList.toggle('hide-buttons', areButtonsHidden);
    buttonsSwitch.replaceChildren(
      iconImage(areButtonsHidden ? 'eye' : 'eyeClosed'),
      areButtonsHidden ? 'Mostrar' : 'Ocultar',
    );
  };
  root.append(el('div', 'switches', hoverCollect, roadView, buttonsSwitch), panel, tools);

  const cancel = (label = 'Cancelar'): Action => ({
    label,
    pad: 'B',
    run: () => {
      editor.cancel();
    },
  });

  const rotate: Action = {
    label: 'Girar',
    pad: 'X',
    hint: `Girar um quarto de volta para a direita (${ROTATE_KEY})`,
    run: () => {
      editor.rotate();
    },
  };

  const priceText = ({ coins, gems }: Price): string =>
    [coins > 0 && money(coins), gems > 0 && plural(gems, 'gema', 'gemas')]
      .filter(Boolean)
      .join(' e ');

  /** Quantas construções que rendem ficariam no alcance da decoração em prévia. */
  const reachText = (def: BuildingDef): string => {
    const { bonus } = def;
    const { preview } = editor;
    if (!bonus || !preview) return '';
    const count = game.city.buildings.filter(
      (other) =>
        getBuildingDef(game.catalog, other.defId).income > 0 &&
        areaDistance(preview.area, buildingArea(game.catalog, other)) <= bonus.radius,
    ).length;
    return `, +${bonus.percent}% para ${plural(count, 'construção', 'construções')}`;
  };

  const describeBuilding = (building: PlacedBuilding): Panel => {
    const { catalog, city } = game;
    const def = getBuildingDef(catalog, building.defId);
    const now = game.now();
    const hasRoad = touchesRoad(city, buildingArea(catalog, building));
    const status = buildingStatus(building, def, hasRoad, now);
    const { activeCity } = game.state;
    const value = formatNumber(incomeOf(city, activeCity, catalog, building));
    const extra = Math.round((incomeMultiplier(city, activeCity, catalog, building) - 1) * 100);
    const income =
      `${value} a cada ${formatDuration(cycleMs(def))}` + (extra > 0 ? ` (+${extra}%)` : '');
    const remaining = formatDuration(cycleMs(def) - cycleProgressMs(building, def, now));
    const text = {
      building: `Em obra: faltam ${formatDuration((building.buildEndsAt ?? now) - now)}`,
      'no-road': 'Parada: precisa de um caminho ao lado',
      'no-people': `Parada: faltam habitantes (exige ${def.populationRequired})`,
      running: `Rende ${income}. Próxima coleta em ${remaining}`,
      ready: `${value} de dinheiro para coletar`,
      idle: def.bonus
        ? `Dá +${def.bonus.percent}% de rendimento a até ${plural(def.bonus.radius, 'tile', 'tiles')} daqui`
        : 'Enfeita a cidade',
    }[status];

    const list: Action[] = [];
    if (status === 'building') {
      const cost = speedUpCost(building, now);
      list.push({
        label: `Acelerar (${cost})`,
        icon: 'gem',
        style: 'primary',
        isDisabled: game.state.gems < cost,
        run: () => {
          game.speedUp(building.id);
        },
      });
    }
    if (def.income > 0 && canUpgrade(game.state, game.data, building)) {
      const cost = upgradeCost(def, building.stars);
      list.push({
        label: `Melhorar (${formatNumber(cost.coins || cost.gems)})`,
        icon: cost.coins > 0 ? 'cash' : 'gem',
        style: 'primary',
        isDisabled: !canPay(game.state, cost),
        run: () => {
          game.upgrade(building.id);
        },
      });
    }
    if (def.income > 0 && game.state.level >= game.data.levels.features.variants) {
      list.push({
        label: 'Cor',
        run: () => {
          game.repaint(building.id);
        },
      });
    }
    list.push(
      rotate,
      {
        label: 'Mover',
        run: () => {
          editor.startMoving(building.id);
        },
      },
      {
        label: 'Vender',
        style: 'danger',
        run: () => {
          editor.askSale(building.id);
        },
      },
    );
    const stars = '★'.repeat(building.stars);
    const era = def.era && `(${def.era.name})`;
    return { title: [def.name, stars, era].filter(Boolean).join(' '), text, actions: list };
  };

  const describe = (mode: Mode): Panel | null => {
    switch (mode.kind) {
      case 'idle': {
        const building = mode.selectedId === null ? null : findBuilding(game.city, mode.selectedId);
        return building && describeBuilding(building);
      }
      case 'shop':
        return null;
      case 'placing':
      case 'moving': {
        const { preview } = editor;
        if (!preview) return null;
        const def = getBuildingDef(game.catalog, mode.defId);
        const isBlocked = preview.check !== 'ok' || preview.problem !== null;
        return {
          title: def.name,
          text: preview.problem
            ? problemText(preview.problem)
            : preview.check === 'biome' && def.onlyOn
              ? `só pode em ${surfaceLabel(game.data.terrains, def.onlyOn)}`
              : PLACEMENT_TEXT[preview.check] + (preview.check === 'ok' ? reachText(def) : ''),
          actions: [
            // Decorações continuam em prévia depois de colocadas.
            cancel(def.type === 'decoration' && mode.kind === 'placing' ? 'Concluir' : 'Cancelar'),
            rotate,
            {
              label: 'Confirmar',
              pad: 'A',
              style: 'primary',
              isDisabled: isBlocked,
              run: () => {
                editor.confirm();
              },
            },
          ],
        };
      }
      case 'pick-move':
        return {
          text: isPad()
            ? 'Leve o cursor até a construção que quer mover e aperte A.'
            : 'Toque na construção que quer mover.',
          actions: [cancel()],
        };
      case 'road': {
        const type = getRoadType(game.data.roads, mode.typeId);
        const ground = game.data.terrains
          .find((terrain) => terrain.art.surface === type.onlyOn)
          ?.name.toLowerCase();
        return {
          title: `${type.name}: ${money(type.cost)} por tile`,
          text:
            game.state.coins < type.cost
              ? 'Dinheiro insuficiente.'
              : ground
                ? `Só sobre ${ground}, e só para pessoas. ${isPad() ? 'Segure A para traçar.' : 'Arraste para traçar.'}`
                : type.isWalkOnly
                  ? `Só em terra firme, e só para pessoas. ${isPad() ? 'Segure A para traçar.' : 'Arraste para traçar.'}`
                  : isPad()
                    ? 'Segure A e mova o analógico direito para traçar. B conclui.'
                    : 'Arraste para traçar. Para trocar o piso, venda o caminho antes.',
          actions: [cancel('Concluir')],
        };
      }
      case 'expand': {
        const terrain = getTerrain(game.data.terrains, mode.terrainId);
        const cost = expansionCost(game.city, terrain.priceFactor);
        const title = `${terrain.name}: ${priceText(cost)}`;
        if (!mode.chunk) {
          return {
            title,
            text: isPad()
              ? 'Leve o cursor a um bloco marcado no mar e aperte A para ver como fica.'
              : 'Toque em um dos blocos marcados no mar para ver como fica.',
            actions: [cancel('Concluir')],
          };
        }
        const isAffordable = canPay(game.state, cost);
        return {
          title,
          text: isAffordable ? 'Comprar este bloco?' : 'Ainda não dá para pagar este bloco.',
          actions: [
            cancel(),
            {
              label: 'Comprar',
              pad: 'A',
              style: 'primary',
              isDisabled: !isAffordable,
              run: () => {
                editor.confirm();
              },
            },
          ],
        };
      }
      case 'sell': {
        const building = mode.pendingId === null ? null : findBuilding(game.city, mode.pendingId);
        if (!building) {
          const target = editor.isRoadView ? 'caminho' : 'construção ou caminho';
          return {
            text: isPad()
              ? `Leve o cursor até a ${target} que quer vender e aperte A.`
              : `Toque na ${target} que quer vender.`,
            actions: [cancel('Concluir')],
          };
        }
        const def = getBuildingDef(game.catalog, building.defId);
        const refund = priceText(sellValue(def, building.stars));
        return {
          title: `Vender ${def.name}?`,
          text: `Você recebe ${refund || 'nada'} de volta.`,
          actions: [
            cancel(),
            {
              label: 'Vender',
              pad: 'A',
              style: 'danger',
              run: () => {
                editor.confirm();
              },
            },
          ],
        };
      }
    }
  };

  let shownActions = '';
  const update = (): void => {
    updateButtonsSwitch();
    roadView.setAttribute('aria-pressed', String(editor.isRoadView));
    hoverCollect.setAttribute('aria-pressed', String(game.state.settings.isHoverCollect));
    for (const { tool, element } of toolButtons) {
      element.setAttribute('aria-pressed', String(editor.activeTool === tool));
    }
    for (const { action, element } of extraButtons) {
      const count = action.badge?.() ?? 0;
      if (count > 0) element.dataset['badge'] = String(count);
      else delete element.dataset['badge'];
    }
    // No controle, o X passa a girar: a marca dele sai do botão Coletar.
    document.body.classList.toggle('can-rotate', editor.canRotate);
    const next = describe(editor.mode);
    panel.hidden = next === null;
    if (title.textContent !== (next?.title ?? '')) title.textContent = next?.title ?? '';
    if (message.textContent !== (next?.text ?? '')) message.textContent = next?.text ?? '';
    // O texto muda a cada segundo; recriar os botões junto cancelaria um clique em andamento.
    const mode = editor.mode;
    const target =
      mode.kind === 'idle' ? mode.selectedId : mode.kind === 'sell' ? mode.pendingId : null;
    const signature = JSON.stringify([mode.kind, target, next?.actions]);
    if (signature === shownActions) return;
    shownActions = signature;
    actions.replaceChildren(...(next?.actions ?? []).map(button));
  };
  update();
  return { update, panelBox: () => (panel.hidden ? null : panel.getBoundingClientRect()) };
}
