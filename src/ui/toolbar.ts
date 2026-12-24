import type { Editor, Mode, Tool } from '../core/editor';
import { getBuildingDef, type Catalog } from '../game/catalog';
import { buildingArea, findBuilding, touchesRoad, type PlacementCheck } from '../game/city';

export interface ToolbarHandlers {
  onPickItem(defId: string): void;
}

interface Action {
  readonly label: string;
  readonly style: 'primary' | 'danger' | 'plain';
  readonly isDisabled?: boolean;
  readonly run: () => void;
}

interface Panel {
  readonly text: string;
  readonly actions: readonly Action[];
  readonly showsCatalog?: boolean;
}

const TOOLS: readonly { readonly tool: Tool; readonly label: string }[] = [
  { tool: 'build', label: 'Construir' },
  { tool: 'road', label: 'Rua' },
  { tool: 'move', label: 'Mover' },
  { tool: 'remove', label: 'Remover' },
];

const PLACEMENT_TEXT: Readonly<Record<PlacementCheck, string>> = {
  ok: 'Lugar livre',
  outside: 'Fora do mapa',
  occupied: 'Espaço ocupado',
};

function createButton(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = label;
  button.addEventListener('click', onClick);
  return button;
}

/** Barra inferior com as ferramentas e um painel que muda conforme a ação em andamento. */
export function createToolbar(
  root: HTMLElement,
  editor: Editor,
  catalog: Catalog,
  handlers: ToolbarHandlers,
): { update(): void } {
  const panel = document.createElement('div');
  panel.className = 'panel';
  const message = document.createElement('p');
  message.className = 'panel-text';
  message.setAttribute('role', 'status');
  const catalogList = document.createElement('div');
  catalogList.className = 'catalog';
  const actions = document.createElement('div');
  actions.className = 'panel-actions';
  panel.append(message, catalogList, actions);

  const tools = document.createElement('div');
  tools.className = 'tools';
  tools.setAttribute('role', 'toolbar');
  tools.setAttribute('aria-label', 'Ferramentas');
  const toolButtons = TOOLS.map(({ tool, label }) => {
    const button = createButton(label, 'button', () => {
      editor.chooseTool(tool);
    });
    tools.append(button);
    return { tool, button };
  });
  root.append(panel, tools);

  for (const def of catalog.items) {
    const button = createButton(def.name, 'button catalog-item', () => {
      handlers.onPickItem(def.id);
    });
    const size = document.createElement('small');
    size.textContent = `${def.footprint[0]}x${def.footprint[1]}`;
    button.append(size);
    catalogList.append(button);
  }

  const cancel = (label = 'Cancelar'): Action => ({
    label,
    style: 'plain',
    run: () => {
      editor.cancel();
    },
  });

  const describe = (mode: Mode): Panel | null => {
    switch (mode.kind) {
      case 'idle': {
        const building =
          mode.selectedId === null ? null : findBuilding(editor.city, mode.selectedId);
        if (!building) return null;
        const { name } = getBuildingDef(catalog, building.defId);
        const hasRoad = touchesRoad(editor.city, buildingArea(catalog, building));
        return {
          text: hasRoad ? name : `${name}: sem rua ao lado`,
          actions: [
            {
              label: 'Mover',
              style: 'plain',
              run: () => {
                editor.startMoving(building.id);
              },
            },
            {
              label: 'Remover',
              style: 'danger',
              run: () => {
                editor.askRemoval(building.id);
              },
            },
          ],
        };
      }
      case 'catalog':
        return { text: 'O que vamos construir?', actions: [cancel('Fechar')], showsCatalog: true };
      case 'placing':
      case 'moving': {
        const check = editor.preview?.check ?? 'outside';
        const { name } = getBuildingDef(catalog, mode.defId);
        return {
          text: `${name}: ${PLACEMENT_TEXT[check].toLowerCase()}`,
          actions: [
            cancel(),
            {
              label: 'Confirmar',
              style: 'primary',
              isDisabled: check !== 'ok',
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
          text: 'Arraste para traçar a rua. Dois dedos ou o botão direito movem o mapa.',
          actions: [cancel('Concluir')],
        };
      case 'remove': {
        const building = mode.pendingId === null ? null : findBuilding(editor.city, mode.pendingId);
        if (!building) {
          return {
            text: 'Toque na construção ou rua que quer remover.',
            actions: [cancel('Concluir')],
          };
        }
        return {
          text: `Remover ${getBuildingDef(catalog, building.defId).name}?`,
          actions: [
            cancel(),
            {
              label: 'Remover',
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

  let shown = '';
  const update = (): void => {
    for (const { tool, button } of toolButtons) {
      button.setAttribute('aria-pressed', String(editor.activeTool === tool));
    }
    const next = describe(editor.mode);
    // Recriar os botões só quando algo muda preserva o foco e o clique em andamento.
    const signature = JSON.stringify([editor.mode.kind, next]);
    if (signature === shown) return;
    shown = signature;
    panel.hidden = next === null;
    catalogList.hidden = !next?.showsCatalog;
    message.textContent = next?.text ?? '';
    actions.replaceChildren(
      ...(next?.actions ?? []).map((action) => {
        const button = createButton(action.label, `button ${action.style}`, action.run);
        button.disabled = action.isDisabled ?? false;
        return button;
      }),
    );
  };
  update();
  return { update };
}

/** Mostra um erro que impede o jogo de abrir. */
export function showFatalError(root: HTMLElement, error: unknown): void {
  const box = document.createElement('pre');
  box.className = 'fatal';
  box.setAttribute('role', 'alert');
  box.textContent = `O jogo não pôde abrir.\n\n${error instanceof Error ? error.message : String(error)}`;
  root.replaceChildren(box);
}
