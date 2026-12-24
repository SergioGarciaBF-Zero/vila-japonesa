import type { Editor, Mode, Tool } from '../core/editor';
import type { Game } from '../core/game';
import { incomeOf, ROAD_COST, sellValue, speedUpCost } from '../game/actions';
import { getBuildingDef } from '../game/catalog';
import {
  buildingArea,
  findBuilding,
  touchesRoad,
  type PlacedBuilding,
  type PlacementCheck,
} from '../game/city';
import { buildingStatus, cycleMs, cycleProgressMs } from '../game/production';
import { button, el, type Action } from './dom';
import { formatDuration, formatNumber, plural } from './format';
import { problemText } from './shop';

interface Panel {
  readonly title?: string;
  readonly text: string;
  readonly actions: readonly Action[];
}

const TOOLS: readonly { readonly tool: Tool; readonly label: string }[] = [
  { tool: 'build', label: 'Construir' },
  { tool: 'move', label: 'Mover' },
  { tool: 'sell', label: 'Vender' },
];

const PLACEMENT_TEXT: Readonly<Record<PlacementCheck, string>> = {
  ok: 'lugar livre',
  outside: 'fora do mapa',
  occupied: 'espaço ocupado',
};

/** Barra de ferramentas e o painel que muda conforme o que o jogador está fazendo. */
export function createToolbar(
  root: HTMLElement,
  game: Game,
  editor: Editor,
  extraTools: readonly Action[],
): { update(): void } {
  const title = el('strong', 'panel-title');
  const message = el('p', 'panel-text');
  message.setAttribute('role', 'status');
  const actions = el('div', 'panel-actions');
  const panel = el('div', 'panel', el('div', 'panel-info', title, message), actions);

  const tools = el('div', 'tools');
  tools.setAttribute('role', 'toolbar');
  tools.setAttribute('aria-label', 'Ferramentas');
  const toolButtons = TOOLS.map(({ tool, label }) => {
    const element = button({
      label,
      run: () => {
        editor.chooseTool(tool);
      },
    });
    return { tool, element };
  });
  tools.append(...toolButtons.map(({ element }) => element), ...extraTools.map(button));
  root.append(panel, tools);

  const cancel = (label = 'Cancelar'): Action => ({
    label,
    run: () => {
      editor.cancel();
    },
  });

  const describeBuilding = (building: PlacedBuilding): Panel => {
    const { catalog, city } = game;
    const def = getBuildingDef(catalog, building.defId);
    const now = game.now();
    const hasRoad = touchesRoad(city, buildingArea(catalog, building));
    const status = buildingStatus(building, def, hasRoad, now);
    const income = `${formatNumber(incomeOf(building, def))} a cada ${formatDuration(cycleMs(def))}`;
    const remaining = formatDuration(cycleMs(def) - cycleProgressMs(building, def, now));
    const text = {
      building: `Em obra: faltam ${formatDuration((building.buildEndsAt ?? now) - now)}`,
      'no-road': 'Parada: precisa de uma rua ao lado',
      'no-people': `Parada: faltam habitantes (exige ${def.populationRequired})`,
      running: `Rende ${income}. Próxima coleta em ${remaining}`,
      ready: `${formatNumber(incomeOf(building, def))} moedas para coletar`,
      idle: 'Enfeita a cidade',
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
    list.push(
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
    return { title: def.name, text, actions: list };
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
        const isBlocked = preview.check !== 'ok' || preview.problem !== null;
        return {
          title: getBuildingDef(game.catalog, mode.defId).name,
          text: preview.problem ? problemText(preview.problem) : PLACEMENT_TEXT[preview.check],
          actions: [
            cancel(),
            {
              label: 'Confirmar',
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
        return { text: 'Toque na construção que quer mover.', actions: [cancel()] };
      case 'road':
        return {
          title: `Rua: ${ROAD_COST} moedas por tile`,
          text:
            game.state.coins < ROAD_COST
              ? 'Moedas insuficientes.'
              : 'Arraste para traçar. Dois dedos ou o botão direito movem o mapa.',
          actions: [cancel('Concluir')],
        };
      case 'sell': {
        const building = mode.pendingId === null ? null : findBuilding(game.city, mode.pendingId);
        if (!building) {
          return {
            text: 'Toque na construção ou rua que quer vender.',
            actions: [cancel('Concluir')],
          };
        }
        const def = getBuildingDef(game.catalog, building.defId);
        const refund = sellValue(def);
        const parts = [
          refund.coins > 0 && plural(refund.coins, 'moeda', 'moedas'),
          refund.gems > 0 && plural(refund.gems, 'gema', 'gemas'),
        ].filter(Boolean);
        return {
          title: `Vender ${def.name}?`,
          text: `Você recebe ${parts.join(' e ') || 'nada'} de volta.`,
          actions: [
            cancel(),
            {
              label: 'Vender',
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
    for (const { tool, element } of toolButtons) {
      element.setAttribute('aria-pressed', String(editor.activeTool === tool));
    }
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
  return { update };
}
