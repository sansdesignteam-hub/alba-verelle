import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PHONE } from "@/components/Picture";
import { AT, golds, mailto } from "./content";

gsap.registerPlugin(ScrollTrigger);

const MIST = "#E4E7EA";
const INK = "#1D2126";
const SNOW = "#F7F8F9";

/**
 * The page changes color twice into ink and twice back. The new color travels in like light:
 * a bloom from the ring, or a soft sweep. Positions are in screens.
 */
const washes = [
  { from: 0.3, to: 1.05, shape: "stone", color: INK },
  { from: 4.7, to: 5.4, shape: "hand", color: MIST },
] as const;

const clamp = gsap.utils.clamp(0, 1);
/** 0 before a, 1 after b, eased in between. */
const ease = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Comes in over a..b and leaves over c..d. */
const visit = (v: number, a: number, b: number, c: number, d: number) => ease(v, a, b) * (1 - ease(v, c, d));

const get = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const all = <T extends HTMLElement>(selector: string) => [...document.querySelectorAll<T>(selector)];

function show(el: HTMLElement, opacity: number, transform?: string) {
  el.style.opacity = opacity.toFixed(3);
  el.style.visibility = opacity < 0.005 ? "hidden" : "visible";
  if (transform !== undefined) el.style.transform = transform;
}

/** Copy holds links and buttons, so it stays in the Tab order while it is out of view. */
function showCopy(el: HTMLElement, opacity: number, transform = "none") {
  el.style.opacity = opacity.toFixed(3);
  el.style.transform = transform;
  el.classList.toggle("live", opacity > 0.6);
}

function press(buttons: HTMLElement[], active: number) {
  buttons.forEach((button, i) => {
    const value = String(i === active);
    if (button.getAttribute("aria-pressed") !== value) button.setAttribute("aria-pressed", value);
  });
}

export function startJourney() {
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = matchMedia(PHONE);
  const listeners = new AbortController();
  const { signal } = listeners;

  const el = {
    wash: get("#wash"),
    nav: get("#nav"),
    plate: get(".hero-plate"),
    ring: get(".hero-ring"),
    hero: get("#top .copy"),
    stone: get(".stone"),
    stonePhoto: get(".stone-photo"),
    details: get("#details .copy"),
    hand: get(".hand"),
    glow: get(".hand-glow"),
    day: get(".hand-day"),
    night: get(".hand-night"),
    story: get("#story .copy"),
    colors: get("#colors .copy"),
    ask: get<HTMLAnchorElement>("#ask"),
  };
  const steps = all(".step");
  const stepTabs = all(".step-tabs button");
  const lights = all(".switch button");
  const rings = all(".gold");
  const names = all(".gold-name");
  const goldTabs = all(".gold-tab");

  const state = { v: 0 };
  const pointer = { x: 0, y: 0 };
  let W = 1;
  let H = 1;
  let side = 1;
  let isPhone = false;
  let dark: boolean | undefined;
  let gold = -1;

  function paintWash(v: number) {
    let base: string = MIST;
    let layer = "";
    let now = base;
    for (const wash of washes) {
      const t = ease(v, wash.from, wash.to);
      if (t >= 1) base = now = wash.color;
      else if (t > 0) {
        if (t >= 0.5) now = wash.color;
        if (still) layer = `color-mix(in oklab, ${wash.color} ${t * 100}%, ${base})`;
        else {
          const zoom = ease(v, 0.2, 1.05);
          const at =
            wash.shape === "stone"
              ? `${50 + zoom * (isPhone ? 0 : 17)}% ${34 + zoom * (isPhone ? -4 : 16)}%`
              : isPhone
                ? "50% 34%"
                : "52% 54%";
          layer = `radial-gradient(circle farthest-corner at ${at} in oklab, ${wash.color} ${t * 160 - 60}%, ${base} ${t * 160}%)`;
        }
      }
    }
    el.wash.style.background = layer || base;
    if (dark !== (now === INK)) {
      dark = now === INK;
      root.style.setProperty("--bg", now);
      root.style.setProperty("--fg", dark ? SNOW : INK);
    }
  }

  function render() {
    const { v } = state;
    const px = pointer.x;
    const py = pointer.y;
    const move = (x: number, y: number, scale = 1) =>
      `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    paintWash(v);
    el.nav.classList.toggle("small", v > 0.12);

    // Hero, then a push-in on the stone
    const heroOut = 1 - ease(v, 0.1, 0.45);
    show(el.plate, 1 - ease(v, 0.1, 0.55));
    showCopy(el.hero, heroOut, still ? "none" : move(0, -v * 70));
    const push = ease(v, 0.2, 1.05);
    // The ring ends exactly where the stone sits in the close-up, so one becomes the other.
    const [toX, toY, grow] = isPhone ? [0, -0.02 * H, 2.75] : [0.171 * W, 0.167 * Math.max(H, W / 1.7917) + Math.max(0, W / 1.7778 - H) / 2, 3.3];
    const ringScale = 1 + push * (grow - 1);
    el.ring.style.transformOrigin = "50% 21%";
    show(
      el.ring,
      1 - ease(v, 0.8, 1),
      still ? "none" : move(push * toX + px * 5 * (1 - push), push * toY + py * 3 * (1 - push), ringScale),
    );

    // Details: the camera moves over one photo and rests exactly on the three designed views
    const a = still ? Math.round(ease(v, 1.7, 2.05)) : ease(v, 1.7, 2.05);
    const b = still ? Math.round(ease(v, 2.55, 2.9)) : ease(v, 2.55, 2.9);
    const [w, h] = isPhone ? [0.564 * H, 0.564 * H] : [W, H];
    const views = isPhone
      ? [[0, 0, 1], [-0.536, -0.068, 1.4505], [-0.236, -0.06, 1.2]]
      : [[0, 0, 1], [-0.2111, -0.0605, 1.4505], [-0.084, -0.1198, 1.2]];
    const view = (k: number) => views[0][k] + (views[1][k] - views[0][k]) * a + (views[2][k] - views[1][k]) * b;
    el.stonePhoto.style.transform = move(view(0) * w, view(1) * h, view(2));
    const leave = ease(v, 3.4, 3.9);
    const lean = 1 + 0.012 * Math.max(Math.abs(px), Math.abs(py)); // keeps the edges covered while it follows the pointer
    show(
      el.stone,
      visit(v, 0.72, 0.95, 3.4, 3.85),
      still
        ? "none"
        : move(
            (push - 1) * toX + px * 8 * push,
            (push - 1) * toY + py * 5 * push - leave * 0.08 * H,
            (ringScale / grow) * lean,
          ),
    );
    // While it is smaller than the screen, the edges of the photo melt into the page.
    const edge = still ? 0 : Math.max(1 - push, leave * 0.4);
    el.stone.classList.toggle("soft", edge > 0);
    el.stone.style.setProperty("--edge", `${(edge * 60).toFixed(1)}%`);
    showCopy(el.details, visit(v, 0.85, 1.15, 3.4, 3.7));
    const shown = [1 - ease(v, 1.7, 1.88), visit(v, 1.88, 2.08, 2.55, 2.72), ease(v, 2.72, 2.92)];
    steps.forEach((step, i) => show(step, shown[i], still ? "none" : move(0, (1 - shown[i]) * 24)));
    press(stepTabs, v < 1.85 ? 0 : v < 2.7 ? 1 : 2);

    // Story: night first, then the light comes up
    show(
      el.hand,
      visit(v, 3.5, 3.95, 5.95, 6.35),
      still ? "none" : move((1 - ease(v, 3.45, 4.25) + ease(v, 5.8, 6.4)) * 0.26 * W + px * 8, py * 5),
    );
    const sunrise = ease(v, 4.75, 5.35);
    el.night.style.opacity = el.glow.style.opacity = (1 - sunrise).toFixed(3);
    el.day.style.opacity = ease(v, 4.6, 4.75).toFixed(3);
    const storyIn = ease(v, 3.85, 4.15);
    const storyOut = ease(v, 5.8, 6.05);
    showCopy(
      el.story,
      storyIn * (1 - storyOut) * (1 - visit(v, 4.86, 5.02, 5.1, 5.3)),
      still ? "none" : move(0, (1 - storyIn) * 50 - storyOut * 50),
    );
    press(lights, v < 5.05 ? 1 : 0);

    // Golds: three rings on a turntable
    const colorsIn = ease(v, 6.1, 6.5);
    showCopy(el.colors, colorsIn, still ? "none" : move(0, (1 - ease(v, 6.1, 6.65)) * 0.16 * H));
    const turn = ease(v, 6.98, 7.48) + ease(v, 7.93, 8.4);
    const active = Math.round(turn);
    rings.forEach((ring, i) => {
      const angle = ((i - (still ? active : turn)) * 2 * Math.PI) / 3;
      const x = Math.sin(angle) / Math.sin((2 * Math.PI) / 3);
      const depth = Math.cos(angle); // 1 in front, -0.5 at rest on either side, -1 at the back
      const away = (1 - depth) / 1.5;
      let opacity = depth < -0.5 ? 1 - ease(-depth, 0.5, 0.95) : 1;
      if (isPhone && x < 0) opacity *= clamp(1 + x * 1.5);
      ring.style.zIndex = depth > 0.3 ? "1" : "0";
      show(
        ring,
        opacity,
        `translate(-50%, -50%) ${move(x * side + px * (4 + 5 * depth), away * (isPhone ? 0.022 : -0.0196) * H, 1 - away * (isPhone ? 0.314 : 0.372))}`,
      );
      const label = goldTabs[i];
      label.style.transform = isPhone || i === active ? "none" : `translate3d(${(x * side).toFixed(1)}px, 0, 0)`;
      label.style.opacity = isPhone || i === active ? "1" : clamp((Math.abs(x) - 0.75) * 4).toFixed(3);
      const named = 1 - ease(Math.abs(i - turn), 0.15, 0.45);
      names[i].style.opacity = named.toFixed(3);
    });
    if (active !== gold) {
      gold = active;
      press(goldTabs, active);
      el.ask.href = mailto(`Ask about this gold (${golds[active].name})`);
    }
  }

  function measure() {
    W = root.clientWidth;
    H = get("#top").offsetHeight;
    isPhone = phone.matches;
    side = W * (isPhone ? 0.66 : 0.3194);
  }

  measure();
  root.classList.add("ready");

  const travel = gsap.to(state, {
    v: AT.end,
    ease: "none",
    onUpdate: render,
    scrollTrigger: {
      start: 0,
      end: "max",
      scrub: still ? true : 0.6,
      onRefresh: () => {
        measure();
        render();
      },
    },
  });
  const trigger = travel.scrollTrigger!;

  // Arriving in the middle of the page (reload, or a link to a section) starts there, not at the top.
  const place = (at: number) => (at / AT.end) * trigger.end;
  const target = location.hash && get(location.hash)?.dataset.at;
  if (target) scrollTo({ top: place(Number(target)), behavior: "instant" });
  trigger.update();
  travel.progress(trigger.progress);
  render();

  const go = (at: number) => scrollTo({ top: place(at), behavior: still ? "instant" : "smooth" });

  document.addEventListener(
    "click",
    (event) => {
      const link = (event.target as Element).closest<HTMLElement>("[data-to]");
      if (!link || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      go(Number(link.dataset.to));
    },
    { signal },
  );

  // Tabbing to something that is still out of view brings its scene in.
  document.addEventListener(
    "focusin",
    (event) => {
      const focused = event.target as HTMLElement;
      const scene = focused.closest<HTMLElement>(".scene");
      if (!scene || focused.closest(".live") || !focused.matches(":focus-visible")) return;
      go(Number(scene.dataset.at));
    },
    { signal },
  );

  if (!still && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const settle = { duration: 0.9, ease: "power3", onUpdate: render };
    const toX = gsap.quickTo(pointer, "x", settle);
    const toY = gsap.quickTo(pointer, "y", { duration: 0.9, ease: "power3" });
    window.addEventListener(
      "pointermove",
      (event) => {
        toX(-(event.clientX / W - 0.5) * 2);
        toY(-(event.clientY / H - 0.5) * 2);
      },
      { signal, passive: true },
    );
    root.addEventListener(
      "pointerleave",
      () => {
        toX(0);
        toY(0);
      },
      { signal },
    );
  }

  return () => {
    listeners.abort();
    trigger.kill();
    travel.kill();
    root.classList.remove("ready");
  };
}
