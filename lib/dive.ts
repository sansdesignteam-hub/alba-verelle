import dive from "./dive.json";
import { sequence } from "./ring";
import { clamp, ease } from "./stage";

/**
 * From the statement to the hand. The picture of the ring opens to the whole screen, the camera flies to the stone,
 * and the window that shines in its table grows into the light on the silk.
 */
/** The moving picture takes the place of the photo before anything moves. */
const TAKE = { from: 14, to: 14.12 };
const WIDEN = { from: 14.12, to: 14.7 };
const FLY = { from: 14.4, to: 15.45 };
export const GLOW = { from: 15.1, to: 15.4 };
const GROW = { from: 15.3, to: 16.05 };
const CLEAR = { from: 15.55, to: 16 };
/** From here on only the hand is left. */
export const CLEAR_AT = CLEAR.to;

/** The ring in art/making-ring.png: pixels per mm, and its middle. */
const PHOTO = { width: 1920, height: 2160, mm: 75.2, x: 0.5, y: 0.57 };
type Point = [number, number];
type Quad = [Point, Point, Point, Point]; // from the upper left, clockwise

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The two panes of the window: first as they shine in the table of the stone, at the end across the whole screen. */
export function panes(v: number, W: number, H: number, still: boolean): Quad[] {
  const grow = still ? 1 : ease(v, GROW.from, GROW.to) ** 1.6;
  const camera = view(v, W, H);
  const table = dive.table.map(([x, y]) => camera.place(x, y)) as Quad;
  const inside = (u: number, w: number): Point => {
    const [a, b, c, d] = table;
    return [0, 1].map((k) => mix(mix(a[k], b[k], u), mix(d[k], c[k], u), w)) as Point;
  };
  const lean = 0.404 * H * 1.3; // how far the light moves to the side on its way down
  const drift = still ? 0 : (v - 16.6) * 0.05 * W;
  const tall = H > W;
  return (tall ? [[0.02, 0.62], [0.74, 1.32]] : [[0.13, 0.42], [0.5, 0.76]]).map(([from, to], i) => {
    const [u0, u1] = i ? [0.64, 0.95] : [0.05, 0.58];
    const start: Quad = [inside(u0, 0.05), inside(u1, 0.05), inside(u1, 0.95), inside(u0, 0.95)];
    const [left, right] = [from * W + drift, to * W + drift];
    const goal: Quad = [[left + lean / 2, -0.15 * H], [right + lean / 2, -0.15 * H], [right - lean / 2, 1.15 * H], [left - lean / 2, 1.15 * H]];
    return start.map((corner, k) => [mix(corner[0], goal[k][0], grow), mix(corner[1], goal[k][1], grow)]) as Quad;
  });
}

/** Where the camera is: pixels per mm, and a function that puts a point of the ring (mm) on the screen. */
function view(v: number, W: number, H: number) {
  const cut = H > W ? "tall" : "wide";
  const [width, height] = dive[cut].size;
  const steps = dive[cut].path;
  const frame = clamp((v - FLY.from) / (FLY.to - FLY.from)) ** 1.5 * (dive.count - 1);
  const i = Math.min(Math.floor(frame), dive.count - 2);
  const [cx, cy, span] = steps[i].map((from, k) => mix(from, steps[i + 1][k], frame - i));
  const nearer = 1.004 + 0.55 * ease(v, 15.25, 16.1); // still going in while the light takes over
  const scale = (Math.max(W / width, H / height) * width * nearer) / span;
  return { cut, frame, scale, place: (x: number, y: number): Point => [W / 2 + (x - cx) * scale, H / 2 - (y - cy) * scale] } as const;
}

/** Cuts a shape out of what is drawn, with an edge as soft as `soft` pixels. */
export function cut(context: CanvasRenderingContext2D, shape: Quad, strength: number, soft: number) {
  const passes = soft > 1 ? 14 : 1;
  context.globalCompositeOperation = "destination-out";
  context.fillStyle = "#000";
  // Each pass is a little smaller, and together they make an even slope.
  for (let i = 0; i < passes; i++) {
    const move = passes === 1 ? 0 : soft * (0.5 - i / (passes - 1));
    context.globalAlpha = strength / (passes === 1 ? 1 : 1 + (passes - 1 - i) * strength);
    context.beginPath();
    shape.forEach(([x, y], k) => context.lineTo(x + (k % 3 ? move : -move), y + (k > 1 ? move : -move)));
    context.fill();
  }
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 1;
}

export function divePlayer(canvas: HTMLCanvasElement, room: HTMLImageElement, onReady: () => void, signal: AbortSignal) {
  const context = canvas.getContext("2d")!;
  const players = new Map<string, ReturnType<typeof sequence>>();
  const player = (name: "wide" | "tall") => {
    if (!players.has(name)) {
      const [width, height] = dive[name].size;
      const k = 360 / Math.max(width, height);
      players.set(
        name,
        sequence(
          dive.count,
          (i) => `${dive.base}/${name}-${String(i).padStart(3, "0")}.webp`,
          { resizeWidth: Math.round(width * k), resizeHeight: Math.round(height * k) },
          { ahead: 5, behind: 3 },
          onReady,
          signal,
        ),
      );
    }
    return players.get(name)!;
  };

  return {
    start: (W: number, H: number) => player(H > W ? "tall" : "wide").start(),
    /** How far the picture of the ring has opened from its half of the screen to all of it. */
    wide: (v: number) => ease(v, WIDEN.from, WIDEN.to),
    /** Draws the flight. `panel` is the picture in the statement. False while there is nothing to draw. */
    draw(v: number, W: number, H: number, panel: { x: number; y: number; scale: number }, phone: boolean, pointer: { x: number; y: number }) {
      const on = v > TAKE.from && v < CLEAR.to;
      const camera = view(v, W, H);
      const found = on ? player(camera.cut).pick(camera.frame) : undefined;
      const ready = !!found && room.complete && room.naturalWidth > 0;
      canvas.style.visibility = ready ? "visible" : "hidden";
      if (!ready) return !on;
      const ratio = Math.min(devicePixelRatio, 2, 2200 / Math.max(W, H));
      const full = canvas.clientHeight; // reaches behind the browser's own bar
      const [width, height] = [Math.round(W * ratio), Math.round(full * ratio)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, W, full);
      canvas.style.opacity = (ease(v, TAKE.from, TAKE.to) * (1 - ease(v, CLEAR.from, CLEAR.to))).toFixed(3);

      const wide = ease(v, WIDEN.from, WIDEN.to);
      context.save();
      context.beginPath();
      if (phone) context.rect(0, 0.49 * H * (1 - wide), W, full);
      else context.rect((W / 2) * (1 - wide), 0, W, full);
      context.clip();

      // From where the ring stands in the photo to the path of the camera
      const near = ease(v, WIDEN.from, 14.85);
      const [sx, sy] = [pointer.x * mix(8, 4, near), pointer.y * mix(5, 3, near)];
      const cover = Math.max(W / PHOTO.width, full / PHOTO.height) * 1.1;
      const wall = panel.scale * (cover / panel.scale) ** near;
      const goal = [W / 2, 0.52 * full];
      const at = [mix(panel.x, goal[0], near), mix(panel.y, goal[1], near)];
      context.drawImage(room, at[0] - PHOTO.width * wall * PHOTO.x, at[1] - PHOTO.height * wall * PHOTO.y, PHOTO.width * wall, PHOTO.height * wall);

      const [cx, cy, span] = dive[camera.cut].path[found.i];
      const scale = PHOTO.mm * panel.scale * (camera.scale / (PHOTO.mm * panel.scale)) ** near;
      const origin = camera.place(0, 0);
      const zero = [mix(panel.x, origin[0], near) + sx, mix(panel.y, origin[1], near) + sy];
      const size = dive[camera.cut].size;
      const [w, h] = [span * scale, (span * scale * size[1]) / size[0]];
      context.imageSmoothingQuality = "high";
      context.drawImage(found.bitmap, zero[0] + cx * scale - w / 2, zero[1] - cy * scale - h / 2, w, h);
      context.restore();

      const strength = ease(v, GLOW.from, GLOW.to);
      if (strength > 0) for (const pane of panes(v, W, H, false)) cut(context, pane, strength, 1 + 70 * ease(v, GROW.from, GROW.to));
      const top = context.createLinearGradient(0, 0, 0, 0.17 * H); // keeps the navigation readable on the stone
      const dim = 0.72 * ease(v, 14.7, 15.1) * (1 - ease(v, 15.55, 15.8));
      [1, 0.75, 0].forEach((strength, i) => top.addColorStop(i / 2, `rgb(29 33 38 / ${strength * dim})`));
      context.fillStyle = top;
      context.fillRect(0, 0, W, 0.17 * H);
      if (phone) {
        const bottom = context.createLinearGradient(0, H, 0, 0.85 * H);
        [1, 0.8, 0].forEach((strength, i) => bottom.addColorStop(i / 2, `rgb(29 33 38 / ${strength * dim})`));
        context.fillStyle = bottom;
        context.fillRect(0, 0.85 * H, W, full);
      }
      return true;
    },
  };
}
