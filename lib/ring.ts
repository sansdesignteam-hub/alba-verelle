import frames from "./frames.json";

/** Sharp pictures kept ready around the current one: enough to stay ahead of the scroll, not the whole turn. */
const AHEAD = 9;
const BEHIND = 4;
const PREVIEW = 320;
/** The ring never reaches the edges of its picture, so only this part is kept: left, top, width, height. */
const CROP = [0.14, 0.05, 0.73, 0.88] as const;

/** Order that fills in the turn from coarse to fine, so an early scroll already moves. */
const order = [...new Set([8, 4, 2, 1].flatMap((step) => [...Array(frames.count).keys()].filter((i) => i % step === 0)))];

/** The turning ring as a sequence of pictures, drawn on one canvas. */
export function ringPlayer(canvas: HTMLCanvasElement, onReady: () => void, signal: AbortSignal) {
  const large = canvas.clientWidth * devicePixelRatio > 1250 && innerWidth > 760;
  const size = large ? 1800 : 1200;
  const context = canvas.getContext("2d")!;
  canvas.width = canvas.height = size;

  const files: (Blob | undefined)[] = Array(frames.count);
  const asked = new Set<number>(); // pictures fetched ahead of the queue
  const previews: (ImageBitmap | undefined)[] = Array(frames.count);
  const sharp = new Map<number, ImageBitmap | null>(); // null while it is being decoded
  let held: number[] | null = null; // the pictures the strips show, in place of the ones around `current`
  let changed: (() => void) | undefined;
  let current = 0;
  let direction = 1;
  let drawn = "";
  let shown = Infinity; // the picture on the canvas
  let started = false;
  let hurry = false; // once the visitor scrolls

  async function get(i: number) {
    const answer = await fetch(`${frames.base}/${size}-${String(i).padStart(3, "0")}.webp`, { signal });
    if (answer.ok) files[i] = await answer.blob();
    return answer.ok;
  }

  async function load() {
    const queue = [...order];
    addEventListener("scroll", () => (hurry = true), { once: true, signal, passive: true });
    hurry ||= scrollY > 0;
    const worker = async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
        try {
          if (files[i] || !(await get(i))) continue;
          if (!hurry) await new Promise((next) => setTimeout(next, 60)); // no rush while the page is at rest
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
    const [from, to] = held
      ? [held[0], held.at(-1)!]
      : direction > 0
        ? [current - BEHIND, current + AHEAD]
        : [current - AHEAD, current + BEHIND];
    const center = held ? (from + to) / 2 : current;
    const near = held ?? Array.from({ length: to - from + 1 }, (_, k) => from + k);
    for (const [i, bitmap] of sharp)
      if (bitmap && (i < from || i > to)) {
        bitmap.close();
        sharp.delete(i);
      }
    const wanted = near
      .filter((i) => files[i] && !sharp.has(i))
      .sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
    const busy = [...sharp.values()].filter((bitmap) => !bitmap).length;
    for (const i of wanted.slice(0, 3 - busy)) {
      sharp.set(i, null);
      crop(files[i]!).then(
        (bitmap) => {
          if (signal.aborted) return bitmap.close();
          sharp.set(i, bitmap);
          prepare();
          if (held) changed?.();
          else if (Math.abs(i - current) < 2) onReady();
        },
        () => sharp.delete(i),
      );
    }
  }

  async function crop(file: Blob) {
    const whole = await createImageBitmap(file); // its size: a few pictures are smaller
    const [x, y, w, h] = CROP.map((part) => Math.round(part * whole.width));
    const part = await createImageBitmap(whole, x, y, w, h);
    whole.close();
    return part;
  }

  function nearest(list: (i: number) => ImageBitmap | null | undefined, reach: number) {
    for (let d = 0; d <= reach; d++)
      for (const i of [current - d, current + d]) {
        const bitmap = list(i);
        if (bitmap) return { i, bitmap };
      }
  }

  /** Draws a picture as a square of `side`, wherever it was cropped. */
  function paint(on: CanvasRenderingContext2D, bitmap: ImageBitmap, cropped: boolean, x: number, y: number, side: number) {
    if (cropped) on.drawImage(bitmap, x + CROP[0] * side, y + CROP[1] * side, CROP[2] * side, CROP[3] * side);
    else on.drawImage(bitmap, x, y, side, side);
  }

  signal.addEventListener("abort", () => {
    for (const bitmap of [...sharp.values(), ...previews]) bitmap?.close();
  });

  return {
    start() {
      if (!started) void load();
      started = true;
    },
    /** Keeps this row of pictures sharp for the strips, and fetches the ones that are missing. `null` lets go of them. */
    hold(list: number[] | null, onChange?: () => void) {
      if (!list && !held) return;
      if (list && held && list[0] === held[0] && list.length === held.length) return;
      held = list;
      changed = onChange;
      prepare();
      for (const i of list ?? [])
        if (!files[i] && !asked.has(i)) {
          asked.add(i);
          get(i).then(prepare, () => asked.delete(i));
        }
    },
    /** Draws the picture closest to `frame` on another canvas. */
    stamp(on: CanvasRenderingContext2D, frame: number, x: number, y: number, side: number) {
      const at = Math.round(frame);
      let best: ImageBitmap | undefined;
      let distance = Infinity;
      for (const [i, bitmap] of sharp)
        if (bitmap && Math.abs(i - at) < distance) {
          best = bitmap;
          distance = Math.abs(i - at);
        }
      const rough = distance > 6 ? previews[at] : undefined;
      if (rough) paint(on, rough, false, x, y, side);
      else if (best) paint(on, best, true, x, y, side);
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
        paint(context, pick.bitmap, !!best, 0, 0, size);
        drawn = key;
        shown = pick.i;
      }
      return true;
    },
  };
}
