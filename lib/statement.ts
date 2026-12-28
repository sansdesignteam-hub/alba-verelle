import { COARSE, all, clamp, ease, get, showCopy, veil } from "./stage";

/** Night falls over the golds, the words stand in the light, then the picture opens beside them. */
const NIGHT = { from: 9.75, to: 10.5 };
const WORDS = { from: 10.3, to: 10.7 };
const OPEN = { from: 11.45, to: 12.45 };
const MORNING = { from: 11.75, to: 12.3 };
const CARD = { from: 12.3, to: 12.8 };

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

export function statement(still: boolean) {
  const canvas = get<HTMLCanvasElement>(".beams");
  const copy = get("#statement .copy");
  const title = get(".idea-title");
  const lines = all(".idea-title > span");
  const text = get(".idea-text");
  const notes = all(".idea-note");
  const card = get(".card");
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

    flood(INK, ease(v, NIGHT.from, NIGHT.to), 0.6);
    const morning = ease(v, MORNING.from, MORNING.to);
    if (morning < 1) {
      context.globalCompositeOperation = "source-atop"; // light only shows where it is night
      BEAMS.forEach(([middle, half, strength], i) => {
        const drift = still ? 0 : 0.018 * Math.sin(time * 0.35 + i * 1.9) + (v - 11) * 0.05 * (i < 2 ? 1 : -1);
        const gradient = across(middle + drift - half, middle + drift + half);
        const breath = still ? 1 : 0.9 + 0.1 * Math.sin(time * 0.5 + i * 2.4);
        for (let k = 0; k <= 8; k++) gradient.addColorStop(k / 8, rgb(MIST, strength * breath * Math.sin((Math.PI * k) / 8) ** 2));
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
    drifting: (v: number) => !still && v > NIGHT.from && v < MORNING.to,
    dark: (v: number) => v > 10.12 && v < 12,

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
      paint(v, time);
      const seen = v > NIGHT.from;
      const step = (from: number, to: number) => (still ? (v < 12 ? 0 : 1) : ease(v, from, to));
      const open = step(OPEN.from, OPEN.to);
      const words = ease(v, WORDS.from, WORDS.to);
      showCopy(copy, words);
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

      // The picture slides open while the mountains inside it stay almost where they are.
      view.style.visibility = seen && open > 0 ? "visible" : "hidden";
      const away = (1 - open) * 100;
      const [vx, vy] = phone ? [0, away] : [away, 0];
      view.style.transform = `translate3d(${vx.toFixed(2)}%, ${vy.toFixed(2)}%, 0)`;
      photo.style.transform = `translate3d(calc(${(-vx * 0.72).toFixed(2)}% + ${(still ? 0 : pointer.x * 8).toFixed(1)}px), calc(${(-vy * 0.72).toFixed(2)}% + ${(still ? 0 : pointer.y * 5).toFixed(1)}px), 0) scale(${(1.14 - 0.08 * open).toFixed(4)})`;

      const come = step(CARD.from, CARD.to);
      card.style.opacity = come.toFixed(3);
      card.style.transform = `translate3d(0, ${((1 - come) * 70).toFixed(1)}px, 0)`;
      notes.forEach((note) => note.style.setProperty("--drawn", step(CARD.from, CARD.to + 0.1).toFixed(3)));

      // The navigation stands on both sides of the edge.
      const split = seen && open > 0.02;
      nav.classList.toggle("split", split);
      if (split) nav.style.setProperty("--edge", `${(phone ? 2 * W : W * (1 - open / 2) - nameLeft).toFixed(1)}px`);
    },
  };
}

const copyGutter = () => parseFloat(getComputedStyle(get(".idea-title")).getPropertyValue("--room")) || 24;
