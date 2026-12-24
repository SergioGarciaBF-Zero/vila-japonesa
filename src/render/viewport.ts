import type { ViewSize } from '../iso/camera';

/**
 * Mantém o canvas com um pixel interno para cada pixel do dispositivo.
 *
 * Com escalas quebradas (125%, 150%), só o navegador sabe para que lado arredondou;
 * essa medida exata vem de `device-pixel-content-box`. Ela é usada apenas quando
 * concorda com a estimativa por `devicePixelRatio`: na emulação de celular do Chrome,
 * a medida "exata" ignora a escala e deixaria a imagem borrada.
 */
export function watchViewport(canvas: HTMLCanvasElement, onResize: (view: ViewSize) => void): void {
  const update = (exact?: ResizeObserverSize): void => {
    const rect = canvas.getBoundingClientRect();
    const pick = (cssSize: number, exactSize: number | undefined): number => {
      const estimate = cssSize * window.devicePixelRatio;
      const isReliable = exactSize !== undefined && Math.abs(exactSize - estimate) <= 1;
      return Math.max(1, isReliable ? exactSize : Math.round(estimate));
    };
    const view = {
      width: pick(rect.width, exact?.inlineSize),
      height: pick(rect.height, exact?.blockSize),
    };
    if (canvas.width !== view.width) canvas.width = view.width;
    if (canvas.height !== view.height) canvas.height = view.height;
    onResize(view);
  };

  const observer = new ResizeObserver((entries) => {
    update(entries.at(-1)?.devicePixelContentBoxSize?.[0]);
  });

  try {
    observer.observe(canvas, { box: 'device-pixel-content-box' });
  } catch {
    // Navegadores sem essa medida: resta a estimativa.
    observer.observe(canvas);
    window.addEventListener('resize', () => {
      update();
    });
  }
}
