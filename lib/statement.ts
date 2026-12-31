import type { divePlayer } from "./dive";
import { COARSE, all, clamp, ease, get, show, showCopy, veil } from "./stage";

/** Night falls over the golds, the words stand in the light, the ring is made behind them, then it stands finished beside them. */
const NIGHT = { from: 9.75, to: 10.5 };
const WORDS = { from: 10.3, to: 10.7 };
/** The ring being made, behind the words: the band, then the stone on its way down. */
const MAKING = [
  { from: 10.5, to: 10.95 },
  { from: 11.35, to: 11.75 },
];
const OPEN = { from: 12.3, to: 13.3 };
const MORNING = { from: 12.6, to: 13.15 };
const NOTES = { from: 13.15, to: 13.75 };

const INK = [29, 33, 38];
const MIST = [228, 231, 234];
const rgb = (color: number[], alpha = 1) => `rgb(${color.join(" ")} / ${alpha})`;

/** How far the light leans, and how wide the edge of the morning is. */
const LEAN = 0.38;
const SWEEP = 0.36;

/** Beams of light, as places across the diagonal of the screen: middle, half width, strength. */
const BEAMS = [
  [0.1, 0.17, 0.42],
  [0.25, 0.16, 0.14],
  [0.98, 0.2, 0.52],
  [0.78, 0.17, 0.14],
];

export function statement(still: boolean, dive: ReturnType<typeof divePlayer> | undefined) {
  const canvas = get<HTMLCanvasElement>(".beams");
  const copy = get("#statement .copy");
  const title = get(".idea-title");
  const lines = all(".idea-title > span");
  const text = get(".idea-text");
  const notes = all(".idea-note");
  const making = all(".making");
  const view = get(".view");
  const photo = get(".view-photo");
  const nav = get("#nav");
  const name = get(".nav-name");

  let W = 1;
  let H = 1;
  let phone = false;
  // The words in the middle of the screen, measured from where they end up.
  let first = { x: 0, y: 0, scale: 1, textX: 0, textY: 0 };
  let apart: [number, number][] = [];
  let nameLeft = 0;
  let fetched = false;

  /** Everything soft is drawn here: the night, the beams, and the morning that floods the page. */
  function paint(v: number, time: number) {
    const context = veil(canvas, v > NIGHT.from);
    if (!context) return;
    const height = canvas.clientHeight;
    const span = W + height * LEAN;
    // `at` runs from 0, off the upper left, to 1, off the lower right
    const across = (a: number, b: number) => {
      const k = 1 / (1 + LEAN * LEAN);
      const [from, to] = [a * span, b * span];
      return context.createLinearGradient(from * k, from * LEAN * k, to * k, to * LEAN * k);
    };
    const flood = (color: number[], t: number, width: number) => {
      if (t <= 0) return;
      if (t >= 1 || still) {
        context.fillStyle = rgb(color, clamp(t));
      } else {
        const front = -width + (1 + width) * t;
        const gradient = across(front, front + width);
        [0, 0.25, 0.5, 0.75, 1].forEach((place) => gradient.addColorStop(place, rgb(color, 1 - ease(place, 0, 1))));
        context.fillStyle = gradient;
      }
      context.fillRect(0, 0, W + COARSE, height + COARSE);
    };

    const shown = ease(v, MAKING[0].from, MAKING[0].to);
    if (shown < 1) {
      context.globalAlpha = 1 - shown;
      flood(INK, ease(v, NIGHT.from, NIGHT.to), 0.6);
      context.globalAlpha = 1;
    }
    if (shown > 0) {
      // A shade over the pictures, deepest behind the words, so that they stay easy to read.
      const shade = context.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.hypot(W, H) * 0.5);
      shade.addColorStop(0, rgb(INK, (phone ? 0.7 : 0.6) * shown));
      shade.addColorStop(0.45, rgb(INK, (phone ? 0.6 : 0.42) * shown));
      shade.addColorStop(1, rgb(INK, 0.1 * shown));
      context.fillStyle = shade;
      context.fillRect(0, 0, W + COARSE, height + COARSE);
      const top = context.createLinearGradient(0, 0, 0, H * 0.2); // and behind the navigation
      top.addColorStop(0, rgb(INK, 0.8 * shown));
      top.addColorStop(0.35, rgb(INK, 0.6 * shown));
      top.addColorStop(1, rgb(INK, 0));
      context.fillStyle = top;
      context.fillRect(0, 0, W + COARSE, H * 0.2);
    }
    const morning = ease(v, MORNING.from, MORNING.to);
    if (shown < 1) {
      context.globalCompositeOperation = "source-atop"; // light only shows where it is night
      BEAMS.forEach(([middle, half, strength], i) => {
        const drift = still ? 0 : 0.018 * Math.sin(time * 0.35 + i * 1.9) + (v - 11) * 0.05 * (i < 2 ? 1 : -1);
        const gradient = across(middle + drift - half, middle + drift + half);
        const breath = still ? 1 : 0.9 + 0.1 * Math.sin(time * 0.5 + i * 2.4);
        for (let k = 0; k <= 8; k++) gradient.addColorStop(k / 8, rgb(MIST, (1 - shown) * strength * breath * Math.sin((Math.PI * k) / 8) ** 2));
        context.fillStyle = gradient;
        context.fillRect(0, 0, W + COARSE, height + COARSE);
      });
      context.globalCompositeOperation = "source-over";
    }
    flood(MIST, morning, SWEEP);
  }

  /** As the morning sweeps over the words, each letter turns dark where the page turns light. */
  function turn(middle: number) {
    const span = W + canvas.clientHeight * LEAN;
    const words = [...lines, text];
    const boxes = words.map((word) => word.getBoundingClientRect());
    words.forEach((word, i) => {
      const { left, top, width, height } = boxes[i];
      const x = ((middle * span - (top + height / 2) * LEAN - left) / width) * word.offsetWidth;
      word.style.setProperty("--turn", `${x.toFixed(1)}px`);
    });
  }

  return {
    /** While the light drifts, the scene is drawn without scrolling too. */
    drifting: (v: number) => !still && v > NIGHT.from && v < MAKING[0].to,
    dark: (v: number) => (v > 10.12 && v < 12.85) || v > (still ? 15.1 : 14.5),
    /** The ring in the photo beside the words: its middle on the screen, and the scale of the photo. */
    panel() {
      const [w, h] = [photo.offsetWidth, photo.offsetHeight];
      const scale = Math.max(w / 1920, h / 2160);
      const [left, top] = [view.offsetLeft, view.offsetTop];
      // The CSS shows the photo from 12% of its height, and the journey enlarges it around its middle.
      const y = (h - 2160 * scale) * 0.12 + 2160 * scale * 0.57;
      return { x: left + w / 2, y: top + h / 2 + (y - h / 2) * 1.06, scale: scale * 1.06 };
    },

    measure(width: number, height: number, isPhone: boolean) {
      [W, H, phone] = [width, height, isPhone];
      const widths = lines.map((line) => line.offsetWidth);
      const row = lines[0].offsetHeight;
      const space = row * 0.22;
      const wide = widths[0] + space + widths[1];
      const scale = Math.min(1.13, (W - 2 * copyGutter()) / wide);
      const y = H * (phone ? 0.44 : 0.455);
      first = {
        scale,
        x: W / 2 - (title.offsetLeft + title.offsetWidth / 2),
        y: y - (title.offsetTop + title.offsetHeight / 2),
        textX: W / 2 - (text.offsetLeft + text.offsetWidth / 2),
        textY: y + row * scale + (phone ? 22 : 40) - text.offsetTop,
      };
      // In the middle the first two pieces share one line.
      apart = [
        [-(widths[1] + space) / 2, row / 2],
        [(widths[0] + space) / 2, -row / 2],
        [0, -row / 2],
      ];
      nameLeft = name.getBoundingClientRect().left;
    },

    render(v: number, time: number, pointer: { x: number; y: number }) {
      if (!fetched && v > 6.5) {
        // The pictures wait off screen, where the browser would load them too late.
        fetched = true;
        document.querySelectorAll<HTMLImageElement>("#statement img").forEach((img) => (img.loading = "eager"));
      }
      const over = !still && v > 16.02; // the hand covers it all
      paint(over ? 0 : v, time);
      const seen = v > NIGHT.from && !over;
      making.forEach((picture, i) => {
        const { from, to } = MAKING[i];
        const next = MAKING[i + 1]?.to ?? MORNING.to;
        const opacity = v > next ? 0 : i ? ease(v, from, to) : v < from ? 0 : 1; // the first waits under the ink
        const near = still ? 1.04 : 1.12 - 0.1 * clamp((v - from) / (next + 0.4 - from));
        const [x, y] = still ? [0, 0] : [pointer.x * -10, pointer.y * -6];
        show(picture, opacity, `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${near.toFixed(4)})`);
      });
      const step = (from: number, to: number) => (still ? (v < 12.8 ? 0 : 1) : ease(v, from, to));
      const open = step(OPEN.from, OPEN.to);
      const words = ease(v, WORDS.from, WORDS.to);
      showCopy(copy, over ? 0 : words);
      copy.style.setProperty("--open", String(open));

      const down = step(OPEN.from, OPEN.from + 0.6); // first each piece takes its own line,
      const aside = step(OPEN.from + 0.3, OPEN.to - 0.05); // then they close up
      const rise = still ? 0 : (1 - words) * 50;
      const scale = first.scale + (1 - first.scale) * open;
      title.style.transform = `translate3d(${(first.x * (1 - open)).toFixed(1)}px, ${(first.y * (1 - open) + rise).toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
      lines.forEach((line, i) => {
        const [x, y] = apart[i] ?? [0, 0];
        line.style.transform = `translate3d(${(x * (1 - aside)).toFixed(1)}px, ${(y * (1 - down)).toFixed(1)}px, 0)`;
      });
      text.style.transform = `translate3d(${(first.textX * (1 - open)).toFixed(1)}px, ${(first.textY * (1 - open) + rise * 1.3).toFixed(1)}px, 0)`;
      const morning = ease(v, MORNING.from, MORNING.to);
      copy.style.color = morning < 0.5 ? "" : rgb(INK);
      const turning = !still && morning > 0 && morning < 1;
      copy.classList.toggle("turning", turning);
      if (turning) turn(-SWEEP / 2 + (1 + SWEEP) * morning);

      // The picture slides open while the ring inside it stays almost where it is.
      view.style.visibility = seen && open > 0 ? "visible" : "hidden";
      const away = (1 - open) * 100;
      const [vx, vy] = phone ? [0, away] : [away, 0];
      view.style.transform = `translate3d(${vx.toFixed(2)}%, ${vy.toFixed(2)}%, 0)`;
      photo.style.transform = `translate3d(calc(${(-vx * 0.72).toFixed(2)}% + ${(still ? 0 : pointer.x * 8).toFixed(1)}px), calc(${(-vy * 0.72).toFixed(2)}% + ${(still ? 0 : pointer.y * 5).toFixed(1)}px), 0) scale(${(1.14 - 0.08 * open).toFixed(4)})`;

      notes.forEach((note) => note.style.setProperty("--drawn", step(NOTES.from, NOTES.to).toFixed(3)));

      // The navigation stands on both sides of the edge.
      const wide = dive && !still ? dive.wide(v) : 0; // the picture opens to the whole screen
      const split = seen && open > 0.02 && wide < 0.98 && !(still && v > 15.1);
      nav.classList.toggle("split", split);
      if (split) nav.style.setProperty("--edge", `${(phone ? 2 * W : W * (1 - open / 2) * (1 - wide) - nameLeft).toFixed(1)}px`);
    },
  };
}

const copyGutter = () => parseFloat(getComputedStyle(get(".idea-title")).getPropertyValue("--room")) || 24;
