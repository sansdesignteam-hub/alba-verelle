/** Small helpers that every scene of the journey uses. */
export const clamp = (t: number) => Math.min(1, Math.max(0, t));
/** 0 before a, 1 after b, eased in between. */
export const ease = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Rises from a to the middle and falls back at b. */
export const swell = (v: number, a: number, b: number) => Math.sin(Math.PI * clamp((v - a) / (b - a))) ** 2;
/** Comes in over a..b and leaves over c..d. */
export const visit = (v: number, a: number, b: number, c: number, d: number) => ease(v, a, b) * (1 - ease(v, c, d));

export const get = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
export const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

export function show(el: HTMLElement, opacity: number, transform?: string) {
  el.style.opacity = opacity.toFixed(3);
  el.style.visibility = opacity < 0.005 ? "hidden" : "visible";
  if (transform !== undefined) el.style.transform = transform;
}

/** Copy holds links and buttons, so it stays in the Tab order while it is out of view. */
export function showCopy(el: HTMLElement, opacity: number, transform = "none") {
  el.style.opacity = opacity.toFixed(3);
  el.style.transform = transform;
  el.classList.toggle("live", opacity > 0.6);
}

export function press(buttons: HTMLElement[], active: number) {
  buttons.forEach((button, i) => {
    const value = String(i === active);
    if (button.getAttribute("aria-pressed") !== value) button.setAttribute("aria-pressed", value);
  });
}

/** A quarter of the screen's pixels is enough for a soft shadow. */
export const COARSE = 4;
/** Shows or hides a full-screen canvas, and hands it over empty, measured in CSS pixels. */
export function veil(canvas: HTMLCanvasElement, on: boolean) {
  canvas.style.visibility = on ? "visible" : "hidden";
  if (!on) return null;
  const width = Math.ceil(canvas.clientWidth / COARSE);
  const height = Math.ceil(canvas.clientHeight / COARSE);
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
  const context = canvas.getContext("2d");
  context?.setTransform(1 / COARSE, 0, 0, 1 / COARSE, 0, 0);
  context?.clearRect(0, 0, width * COARSE, height * COARSE);
  return context;
}
