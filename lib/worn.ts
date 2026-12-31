import { CLEAR_AT, cut, panes } from "./dive";
import type { View } from "./hand";
import { COARSE, clamp, ease, get, show, showCopy, veil } from "./stage";

const TITLE = { from: 15.8, to: 16.35 };
const TEXT = { from: 16.2, to: 16.5 };
/** The room around the window light: a warm dusk that keeps the folds of the silk. */
const DUSK = "45 34 26";

/** "Made to be yours": the hand rests on silk in the light of the window that came out of the stone. */
export function worn(still: boolean) {
  const scene = get("#worn");
  const nav = get("#nav");
  const silk = get<HTMLImageElement>("#worn .silk img");
  const water = get<HTMLCanvasElement>(".silk-motion");
  const frame = get(".worn-frame");
  const shade = get<HTMLCanvasElement>(".worn-shade");
  const title = get(".worn-title");
  const text = get(".worn-text");
  const copy = get("#worn .copy");
  const host = get(".worn-hand");
  let W = 1;
  let H = 1;
  let place = { left: 0, top: 0, width: 1, turn: 0 };
  let cloth: ReturnType<typeof silkStage>;
  let made = still;
  let fetched = false;

  return {
    host,
    turn: () => place.turn,
    measure(width: number, height: number) {
      [W, H] = [width, height];
      const { offsetLeft: left, offsetTop: top, offsetWidth } = frame;
      place = { left, top, width: offsetWidth, turn: parseFloat(getComputedStyle(frame).getPropertyValue("--turn")) };
    },
    /** 0 before the scene, 1 when the camera has come to rest. */
    progress: (v: number) => clamp((v - 15.4) / 1.4),
    zoom: (v: number) => (still ? 1 : 1.09 - 0.09 * ease(v, 15.3, 16.6) + 0.035 * clamp((v - 16.6) / 0.4)),
    /** The hand photo on the screen: `ring` is where the ring rests in it. */
    view(v: number, ring: readonly [number, number], px: number, py: number): View {
      const base = place.width / 1600;
      const scale = base * this.zoom(v);
      return {
        scale,
        x: place.left + ring[0] * (base - scale) + px * 7,
        y: place.top + ring[1] * (base - scale) + py * 4,
        width: W,
        height: H,
      };
    },
    render(v: number, time: number, pointer: { x: number; y: number }, moving: boolean) {
      if (!fetched && v > 9) {
        fetched = true;
        document.querySelectorAll<HTMLImageElement>("#worn img, .dive-room img").forEach((img) => (img.loading = "eager"));
        document.documentElement.classList.add("near-silk"); // until now the pictures were left out, so they don't slow the first screen
      }
      const seen = still ? ease(v, 14.9, 15.3) : v > 15.05 ? 1 : 0;
      show(scene, seen);
      nav.classList.toggle("on-silk", v > (still ? 15.1 : 15.8)); // on phones the links lie on the light silk
      if (!seen) {
        showCopy(copy, 0);
        shade.style.visibility = "hidden";
        return;
      }
      if (!made && silk.complete && silk.naturalWidth) {
        made = true;
        cloth = silkStage(water, silk);
      }
      if (cloth?.draw(W, water.clientHeight, time, v)) water.style.visibility = "inherit";
      frame.style.opacity = moving ? "0" : "1";
      if (!moving) {
        const { x, y } = still ? { x: 0, y: 0 } : { x: pointer.x * 7, y: pointer.y * 4 };
        frame.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${place.turn}deg) scale(${this.zoom(v).toFixed(4)})`;
      }

      showCopy(copy, still ? seen : ease(v, TITLE.from - 0.05, TITLE.from + 0.1));
      // The words slide out from behind the hand.
      const out = still ? 1 : ease(v, TITLE.from, TITLE.to);
      title.style.transform = `translate3d(0, ${((1 - out) * -0.95).toFixed(4)}em, 0)`;
      const told = still ? 1 : ease(v, TEXT.from, TEXT.to);
      text.style.opacity = told.toFixed(3);
      text.style.transform = `translate3d(0, ${((1 - told) * 16).toFixed(1)}px, 0)`;

      const context = veil(shade, true);
      if (!context) return;
      const open = still ? 1 : ease(v, 15.5, CLEAR_AT);
      const full = shade.clientHeight + COARSE;
      context.fillStyle = `rgb(${DUSK})`;
      context.globalAlpha = 0.95 - 0.66 * open;
      context.fillRect(0, 0, W + COARSE, full);
      context.globalAlpha = 1;
      const soft = 5 + 0.024 * W * open;
      for (const pane of panes(v, W, H, still)) cut(context, pane, 1, soft);
      // The top of the window frame keeps the navigation readable on the skin.
      const top = context.createLinearGradient(0, 0, 0, 0.24 * H);
      [0.6, 0.5, 0.2, 0].forEach((strength, i) => top.addColorStop(i / 3, `rgb(${DUSK} / ${strength * open})`));
      context.fillStyle = top;
      context.fillRect(0, 0, W + COARSE, 0.24 * H);
    },
  };
}

const VERTEX = `#version 300 es
in vec2 corner; out vec2 at;
void main() { at = corner * vec2(0.5, -0.5) + 0.5; gl_Position = vec4(corner, 0, 1); }`;
/** Silk that breathes: the folds swell a little, as if air moved under them. */
const SILK = `#version 300 es
precision highp float;
uniform sampler2D silk; uniform vec2 fit; uniform float time, rise;
in vec2 at; out vec4 color;
void main() {
  vec2 p = (at - 0.5) * fit * 0.94 + 0.5;
  p.y += rise;
  float a = p.x * 5.0 + p.y * 7.0;
  p += 0.0055 * vec2(sin(a + time * 0.42 + sin(p.y * 6.0)), cos(a * 0.8 - time * 0.36));
  color = vec4(texture(silk, p).rgb * (1.0 + 0.035 * sin(a * 1.3 - time * 0.5)), 1);
}`;

function silkStage(canvas: HTMLCanvasElement, picture: HTMLImageElement) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, SILK]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, "corner"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const [fit, time, rise] = ["fit", "time", "rise"].map((name) => gl.getUniformLocation(program, name));
  const shape = picture.naturalWidth / picture.naturalHeight;
  return {
    draw(W: number, H: number, now: number, v: number) {
      if (gl.isContextLost()) return false;
      const ratio = Math.min(devicePixelRatio, 1.5);
      const [width, height] = [Math.round(W * ratio), Math.round(H * ratio)];
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      gl.viewport(0, 0, width, height);
      const screen = W / H;
      gl.uniform2f(fit, Math.min(1, screen / shape), Math.min(1, shape / screen));
      gl.uniform1f(time, now % 1000);
      gl.uniform1f(rise, clamp((v - 15) / 2) * 0.02 - 0.01);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return true;
    },
  };
}
