import frames from "./frames.json";

type Reach = { ahead: number; behind: number };

/** Order that fills in a sequence from coarse to fine, so an early scroll already moves. */
const fillIn = (count: number) => [...new Set([8, 4, 2, 1].flatMap((step) => [...Array(count).keys()].filter((i) => i % step === 0)))];

/**
 * A sequence of pictures that follows the scroll. Small previews of all of them stay ready,
 * and sharp ones only around the current place (`reach`), so the memory stays small.
 */
export function sequence(
  count: number,
  url: (i: number) => string,
  preview: { resizeWidth: number; resizeHeight: number },
  reach: Reach,
  onReady: () => void,
  signal: AbortSignal,
) {
  const files: (Blob | undefined)[] = Array(count);
  const previews: (ImageBitmap | undefined)[] = Array(count);
  const sharp = new Map<number, ImageBitmap | null>(); // null while it is being decoded
  let current = 0;
  let direction = 1;
  let shown = Infinity; // the last picture that was handed out
  let started = false;
  let hurry = false; // once the visitor scrolls

  async function load() {
    const queue = fillIn(count);
    addEventListener("scroll", () => (hurry = true), { once: true, signal, passive: true });
    hurry ||= scrollY > 0;
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        try {
          const answer = await fetch(url(i), { signal });
          if (!answer.ok) continue;
          if (!hurry) await new Promise((next) => setTimeout(next, 60)); // no rush while the page is at rest
          files[i] = await answer.blob();
          previews[i] = await createImageBitmap(files[i]!, { ...preview, resizeQuality: "medium" });
          prepare();
          if (Math.abs(i - current) < Math.abs(shown - current)) onReady(); // only when it is a better match
        } catch {
          // A missing picture is fine: the nearest one stands in for it.
        }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }

  function prepare() {
    const [from, to] =
      direction > 0 ? [current - reach.behind, current + reach.ahead] : [current - reach.ahead, current + reach.behind];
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

  function nearest(list: (i: number) => ImageBitmap | null | undefined, within: number) {
    for (let d = 0; d <= within; d++)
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
    /** The picture closest to `frame`. Undefined while nothing has loaded yet. */
    pick(frame: number) {
      const wanted = Math.round(frame);
      if (wanted !== current) {
        direction = Math.sign(wanted - current);
        current = wanted;
        prepare();
      }
      const best = nearest((i) => sharp.get(i), 1);
      const found = best ?? nearest((i) => previews[i], count);
      if (!found) return;
      shown = found.i;
      return { ...found, sharp: !!best };
    },
  };
}

/** The turning ring, drawn on one square canvas. */
export function ringPlayer(canvas: HTMLCanvasElement, onReady: () => void, signal: AbortSignal) {
  const large = canvas.clientWidth * devicePixelRatio > 1250 && innerWidth > 760;
  const size = large ? 1800 : 1200;
  const context = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;
  let drawn = "";
  const turn = sequence(
    frames.count,
    (i) => `${frames.base}/${size}-${String(i).padStart(3, "0")}.webp`,
    { resizeWidth: 320, resizeHeight: 320 },
    { ahead: 9, behind: 4 }, // enough to stay ahead of the scroll, not the whole turn
    onReady,
    signal,
  );
  return {
    start: turn.start,
    /** Draws the picture closest to `frame`. False while nothing has loaded yet. */
    draw(frame: number) {
      const found = turn.pick(frame);
      if (!found) return false;
      const key = `${found.i}${found.sharp ? "" : "p"}`;
      if (key !== drawn) {
        context.clearRect(0, 0, size, size);
        context.drawImage(found.bitmap, 0, 0, size, size);
        drawn = key;
      }
      return true;
    },
  };
}
