import frames from "./frames.json";

/** Sharp pictures kept ready around the current one: enough to stay ahead of the scroll, not the whole turn. */
const AHEAD = 9;
const BEHIND = 4;
const PREVIEW = 320;

/** Order that fills in the turn from coarse to fine, so an early scroll already moves. */
const order = [...new Set([8, 4, 2, 1].flatMap((step) => [...Array(frames.count).keys()].filter((i) => i % step === 0)))];

/** The turning ring as a sequence of pictures, drawn on one canvas. */
export function ringPlayer(canvas: HTMLCanvasElement, onReady: () => void, signal: AbortSignal) {
  const large = canvas.clientWidth * devicePixelRatio > 1250 && innerWidth > 760;
  const size = large ? 1800 : 1200;
  const context = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;

  const files: (Blob | undefined)[] = Array(frames.count);
  const previews: (ImageBitmap | undefined)[] = Array(frames.count);
  const sharp = new Map<number, ImageBitmap | null>(); // null while it is being decoded
  let current = 0;
  let direction = 1;
  let drawn = "";
  let shown = Infinity; // the picture on the canvas
  let started = false;
  let hurry = false; // once the visitor scrolls

  async function load() {
    const queue = [...order];
    addEventListener("scroll", () => (hurry = true), { once: true, signal, passive: true });
    hurry ||= scrollY > 0;
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        try {
          const answer = await fetch(`${frames.base}/${size}-${String(i).padStart(3, "0")}.webp`, { signal });
          if (!answer.ok) continue;
          if (!hurry) await new Promise((next) => setTimeout(next, 60)); // no rush while the page is at rest
          files[i] = await answer.blob();
          previews[i] = await createImageBitmap(files[i]!, { resizeWidth: PREVIEW, resizeHeight: PREVIEW, resizeQuality: "medium" });
          prepare();
          if (!drawn || Math.abs(i - current) < Math.abs(shown - current)) onReady(); // only when it is a better match
        } catch {
          // A missing picture is fine: the nearest one stands in for it.
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  function prepare() {
    const [from, to] = direction > 0 ? [current - BEHIND, current + AHEAD] : [current - AHEAD, current + BEHIND];
    for (const [i, bitmap] of sharp)
      if (bitmap && (i < from || i > to)) {
        bitmap.close();
        sharp.delete(i);
      }
    const wanted = Array.from({ length: to - from + 1 }, (_, k) => from + k)
      .filter((i) => files[i] && !sharp.has(i))
      .sort((a, b) => Math.abs(a - current) - Math.abs(b - current));
    const busy = [...sharp.values()].filter((bitmap) => !bitmap).length;
    for (const i of wanted.slice(0, 3 - busy)) {
      sharp.set(i, null);
      createImageBitmap(files[i]!).then(
        (bitmap) => {
          if (signal.aborted) return bitmap.close();
          sharp.set(i, bitmap);
          prepare();
          if (Math.abs(i - current) < 2) onReady();
        },
        () => sharp.delete(i),
      );
    }
  }

  function nearest(list: (i: number) => ImageBitmap | null | undefined, reach: number) {
    for (let d = 0; d <= reach; d++)
      for (const i of [current - d, current + d]) {
        const bitmap = list(i);
        if (bitmap) return { i, bitmap };
      }
  }

  signal.addEventListener("abort", () => {
    for (const bitmap of [...sharp.values(), ...previews]) bitmap?.close();
  });

  return {
    start() {
      if (!started) void load();
      started = true;
    },
    /** Draws the picture closest to `frame`. False while nothing has loaded yet. */
    draw(frame: number) {
      const wanted = Math.round(frame);
      if (wanted !== current) {
        direction = Math.sign(wanted - current);
        current = wanted;
        prepare();
      }
      const best = nearest((i) => sharp.get(i), 1);
      const pick = best ?? nearest((i) => previews[i], frames.count);
      if (!pick) return false;
      const key = `${pick.i}${best ? "" : "p"}`;
      if (key !== drawn) {
        context.clearRect(0, 0, size, size);
        context.drawImage(pick.bitmap, 0, 0, size, size);
        drawn = key;
        shown = pick.i;
      }
      return true;
    },
  };
}
