import type { ringPlayer } from "./ring";
import { all, clamp, ease, get, press, show, showCopy, visit } from "./stage";

/** When each of the last three scenes covers the one before it. */
const STRIPS = { from: 9.75, to: 10.6 };
const BANDS = { from: 13.55, to: 14.4 };
const SLICES = { from: 15, to: 15.9 };

/** The strips of Behind the design: where they end across the screen, how far each piece of the ring has slipped
    (hundredths of the height), and how light the ink is. */
const EDGES = [0, 0.361, 0.444, 0.549, 0.618, 0.757, 0.84, 1];
const EDGES_PHONE = [0, 0.13, 0.29, 0.43, 0.56, 0.71, 0.86, 1];
const SLIP = [0, 3.7, -2.5, 2.5, -5.7, 1.7, 0];
const TONE = [0, 0.045, 0, 0.075, 0.025, 0.06, 0];
const COUNT = SLIP.length;

/** The turn: the picture on the first strip, and how many pictures each next strip is ahead. */
const TURN = { from: 22, to: 62, ahead: 3, hover: 5 };
const LAST = 100;

const ink = [29, 33, 38];
const mist = [228, 231, 234];
const mix = (t: number) => `rgb(${ink.map((c, i) => Math.round(c + (mist[i] - c) * t)).join(" ")})`;
const near = (distance: number, reach: number) => Math.exp(-((distance / reach) ** 2));

/** Behind the design, the closing and the footer: one ring, then one name, cut into strips. */
export function ending(player: ReturnType<typeof ringPlayer>, refresh: () => void, still: boolean) {
  const canvas = get<HTMLCanvasElement>(".strips");
  const context = canvas.getContext("2d")!;
  const behind = get("#behind .copy");
  const chapters = all(".chapter");
  const tabs = all(".chapter-tabs button");
  const bands = get(".bands");
  const rows = all(".band");
  const pieces = all(".band picture");
  const closing = get("#closing .copy");
  const slices = get(".slices");
  const columns = all(".slice");
  const words = all(".slice-word");
  const slips = words.map((word) => Number(word.style.getPropertyValue("--off")));
  const footer = get("#footer .copy");

  let W = 1;
  let H = 1;
  let phone = false;
  let bar = 76;
  let covered = [0, 0]; // the part of the row that the name in the navigation takes
  let drawn = "";

  function strips(v: number, mouse: number, on: number) {
    const visible = v > STRIPS.from && v < BANDS.to + 0.05;
    canvas.style.visibility = visible ? "visible" : "hidden";
    const step = v < 11.45 ? 0 : v < 12.55 ? 1 : 2;
    const travel = still ? [0.2, 0.52, 0.84][step] : clamp((v - STRIPS.from) / (BANDS.from + 0.3 - STRIPS.from));
    const base = TURN.from + (TURN.to - TURN.from) * travel;
    const reach = TURN.ahead * (COUNT - 1);
    if (v > 9 && v < 14.6) {
      const first = Math.floor(base) - 1;
      player.hold(Array.from({ length: Math.min(reach + TURN.hover + 4, LAST - first) }, (_, i) => first + i), () => {
        drawn = "";
        refresh();
      });
    } else player.hold(null);
    if (!visible) return;

    const key = [v, mouse, on, W, H].map((n) => n.toFixed(3)).join();
    if (key === drawn) return;
    drawn = key;
    const scale = Math.min(devicePixelRatio, 2);
    const width = Math.round(W * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, W, height);
    context.globalAlpha = still ? ease(v, STRIPS.from, STRIPS.to) : 1;

    const side = phone ? Math.min(1.14 * W, 0.6 * H) : Math.min(1.21 * H, 0.68 * W);
    const left = (phone ? 0.52 : 0.632) * W - side / 2;
    const top = phone ? bar + 0.24 * H - side * 0.49 : 0.605 * H - side / 2;
    // A beam of light crosses the ring from strip to strip.
    const beam = still ? [2, 4, 5][step] : 2 + 2 * ease(v, 11.1, 11.8) + ease(v, 12.1, 12.9);
    // The pieces come in far apart and settle, then part again in the last chapter.
    const apart = still ? 1 : 1 + 2.5 * (1 - ease(v, STRIPS.from, 10.8)) - 0.45 * visit(v, 11.1, 11.8, 12.2, 12.9);
    const edges = phone ? EDGES_PHONE : EDGES;
    for (let k = 0; k < COUNT; k++) {
      const x = Math.round(edges[k] * W * scale) / scale;
      const w = Math.round(edges[k + 1] * W * scale) / scale - x;
      const late = 0.045 * ((k * 3) % COUNT);
      const come = still ? 1 : ease(v, STRIPS.from + late, STRIPS.to - 0.27 + late);
      if (come === 0) continue;
      const y = (1 - come) * (k % 2 ? -1 : 1) * canvas.clientHeight;
      context.save();
      context.beginPath();
      context.rect(x, y, w, canvas.clientHeight);
      context.clip();
      const light = k === 0 && !phone ? 0 : clamp(1 - Math.abs(k - beam));
      const tone = mix(TONE[k] + (1 - TONE[k]) * light);
      context.fillStyle = tone;
      if (light > 0 && x < covered[1] && x + w > covered[0]) {
        const fade = context.createLinearGradient(0, bar * 0.75, 0, bar * 2.2);
        fade.addColorStop(0, mix(TONE[k]));
        fade.addColorStop(1, tone);
        context.fillStyle = fade;
      }
      context.fillRect(x, y, w, canvas.clientHeight);
      const turn = base + TURN.ahead * k + on * TURN.hover * near(mouse - x - w / 2, 0.09 * W);
      player.stamp(context, Math.min(turn, LAST), left, y + top + (SLIP[k] / 100) * apart * H * (phone ? 0.6 : 1), side);
      context.restore();
    }
  }

  return {
    /** Whether the navigation stands on ink. */
    dark: (v: number) => (v > 10.2 && v < 13.86) || v > 15.55,

    measure(width: number, height: number, isPhone: boolean, navigation: number) {
      [W, H, phone, bar] = [width, height, isPhone, navigation];
      const name = get(".nav-name").getBoundingClientRect();
      covered = [name.left - 12, name.right + 4];
      drawn = "";
    },

    render(v: number, pointer: { x: number; y: number; on: number }) {
      const mouse = W * (0.5 - pointer.x / 2);
      strips(v, mouse, still ? 0 : pointer.on);
      const inside = visit(v, 10.35, 10.65, 13.6, 13.85);
      showCopy(behind, inside);
      const shown = [1 - ease(v, 11.2, 11.42), visit(v, 11.42, 11.64, 12.3, 12.52), ease(v, 12.52, 12.74)];
      chapters.forEach((chapter, i) => show(chapter, shown[i], still ? "none" : `translate3d(0, ${((1 - shown[i]) * 24).toFixed(1)}px, 0)`));
      press(tabs, v < 11.42 ? 0 : v < 12.52 ? 1 : 2);

      // Closing: the bands shut from both sides, and the pieces of the ring glide on for a moment.
      show(bands, v <= BANDS.from || v >= SLICES.to + 0.05 ? 0 : still ? ease(v, BANDS.from, BANDS.to) : 1);
      if (!still)
        rows.forEach((row, i) => {
          const way = i % 2 ? 1 : -1;
          const come = ease(v, BANDS.from + i * 0.07, BANDS.to - 0.21 + i * 0.07);
          row.style.transform = `translate3d(${((1 - come) * way * 101).toFixed(3)}%, 0, 0)`;
          const glide = (1 - ease(v, BANDS.from + 0.2, 14.6)) * 0.5 - ease(v, 14.7, 15.8) * 0.12;
          pieces[i].style.transform = `translate3d(${(-way * glide * W + pointer.x * way * 10).toFixed(1)}px, 0, 0)`;
        });
      showCopy(closing, visit(v, 14.25, 14.5, 15, 15.25));

      // Footer: eight strips rise, and the name inside them slips into place.
      show(slices, v <= SLICES.from ? 0 : still ? ease(v, SLICES.from, SLICES.to) : 1);
      if (!still)
        columns.forEach((column, k) => {
          const late = 0.045 * ((k * 5) % 8);
          const come = ease(v, SLICES.from + late, SLICES.to - 0.315 + late);
          column.style.transform = `translate3d(0, ${((1 - come) * 101).toFixed(3)}%, 0)`;
          // Under the mouse the name comes back into line.
          const settle = 1 + 3 * (1 - ease(v, SLICES.from + 0.2, 16)) - pointer.on * near(mouse - ((k + 0.5) * W) / 8, 0.16 * W);
          words[k].style.transform = `translate3d(0, ${((slips[k] * settle * (phone ? 0.35 : 1) * H) / 100).toFixed(1)}px, 0)`;
        });
      showCopy(footer, ease(v, 15.65, 15.95));
    },
  };
}
