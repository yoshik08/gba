// The picked cover, drawn in cells as coarse as a handheld's screen seen from far too close.
// A change of game swaps the cells one by one, in random order. The canvas is 56×32 pixels.
import { reducedMotion } from './color.js';

const CW = 56; const CH = 32;

export function createBackdrop(canvas) {
  canvas.width = CW; canvas.height = CH;
  const g = canvas.getContext('2d', { alpha: false });
  const work = document.createElement('canvas');
  work.width = CW; work.height = CH;
  const wg = work.getContext('2d', { willReadFrequently: true });
  const shown = g.createImageData(CW, CH);
  for (let i = 3; i < shown.data.length; i += 4) shown.data[i] = 255;
  const order = new Uint16Array(CW * CH).map((_, i) => i);
  let raf = 0;

  function dissolve(next) {
    cancelAnimationFrame(raf);
    for (let i = order.length - 1; i > 0; i -= 1) {
      const j = (Math.random() * (i + 1)) | 0;
      [order[i], order[j]] = [order[j], order[i]];
    }
    let done = 0;
    const t0 = performance.now();
    const step = (t) => {
      const p = reducedMotion() ? 1 : Math.min(1, (t - t0) / 520);
      const upTo = Math.floor(order.length * (1 - (1 - p) ** 2));
      for (; done < upTo; done += 1) {
        const k = order[done] * 4;
        shown.data[k] = next[k]; shown.data[k + 1] = next[k + 1]; shown.data[k + 2] = next[k + 2];
      }
      g.putImageData(shown, 0, 0);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  return {
    image(img) {
      const s = Math.max(CW / img.naturalWidth, CH / img.naturalHeight);
      const w = img.naturalWidth * s; const h = img.naturalHeight * s;
      wg.imageSmoothingQuality = 'high';
      wg.drawImage(img, (CW - w) / 2, (CH - h) / 2, w, h);
      try { dissolve(wg.getImageData(0, 0, CW, CH).data); } catch { /* cover from another origin */ }
    },
    color([r, gg, b]) {
      const px = new Uint8ClampedArray(CW * CH * 4);
      for (let i = 0; i < CW * CH; i += 1) {
        const k = 0.35 + 0.5 * (1 - Math.floor(i / CW) / CH) + (Math.random() - 0.5) * 0.12;
        px[i * 4] = r * k; px[i * 4 + 1] = gg * k; px[i * 4 + 2] = b * k; px[i * 4 + 3] = 255;
      }
      dissolve(px);
    },
  };
}
