import frames from "./frames.json";

/** Order that fills in the turn from coarse to fine, so an early scroll already moves smoothly. */
const steps = [8, 4, 2, 1];
const order = [...new Set([frames.count - 1, ...steps.flatMap((step) => [...Array(frames.count).keys()].filter((i) => i % step === 0))])];
const coarse = order.findIndex((i) => i % 4 !== 0 && i !== frames.count - 1);

/** The ring as a sequence of pictures, drawn on one canvas. */
export function ringPlayer(canvas: HTMLCanvasElement, onLoad: () => void, signal: AbortSignal) {
  const size = canvas.clientWidth * devicePixelRatio > 1100 ? 1080 : 720;
  const loaded: (HTMLImageElement | undefined)[] = Array(frames.count);
  const context = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;
  let drawn = -1;

  async function load(from: number, to: number) {
    const queue = order.slice(from, to);
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined && !signal.aborted; i = queue.shift()) {
        const image = new Image();
        image.src = `${frames.base}/${size}-${String(i).padStart(3, "0")}.webp`;
        try {
          await image.decode();
          loaded[i] = image;
          onLoad();
        } catch {
          // A missing frame is fine: the nearest one stands in for it.
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  let started = false;
  const start = async () => {
    if (started) return;
    started = true;
    await load(0, coarse);
    await load(coarse, order.length);
  };

  return {
    start,
    last: frames.count - 1,
    /** Draws the loaded frame closest to `frame`. False while nothing has loaded yet. */
    draw(frame: number) {
      const wanted = Math.round(frame);
      let best = -1;
      for (let d = 0; d < frames.count && best < 0; d++) {
        if (loaded[wanted - d]) best = wanted - d;
        else if (loaded[wanted + d]) best = wanted + d;
      }
      if (best < 0) return false;
      if (best !== drawn) {
        context.clearRect(0, 0, size, size);
        context.drawImage(loaded[best]!, 0, 0);
        drawn = best;
      }
      return true;
    },
  };
}
