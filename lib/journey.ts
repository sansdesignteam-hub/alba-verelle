import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { PHONE } from "@/components/Picture";
import { AT, golds, mailto } from "./content";
import { handStage, onFinger, poseHand } from "./hand";
import { ringPlayer } from "./ring";

gsap.registerPlugin(ScrollTrigger);

const MIST = "#E4E7EA";
const INK = "#1D2126";
const SNOW = "#F7F8F9";

/** Where the page changes color: a shadow crosses the room after the hero, and morning bursts from the stone. */
const DUSK = { from: 0.1, to: 0.74, nav: 0.45 };
const DAWN = { from: 5.5, to: 6.2 };

/** The ring pictures are squares of 28 mm. These frames of the turn are the views where the page rests. */
const MM = 28;
const FRAME = { stone: 22, setting: 50, band: 84, worn: 108 };

/** The ring finger in the hand photo (1600 px wide): 8.7 px is 1 mm, and the ring rests at `base`. */
const PHOTO = { width: 1600, mm: 8.8, tip: [548, 1675], bend: [680, 1328], base: [812, 1008], turn: [18.5, 23] };

const clamp = gsap.utils.clamp(0, 1);
/** 0 before a, 1 after b, eased in between. */
const ease = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Gradients as [place, strength]. */
type Stops = readonly (readonly [number, number])[];
const SHADE: Stops = [[0, 1], [0.18, 0.86], [0.5, 0.5], [0.82, 0.14], [1, 0]];
const POOL: Stops = [[0.28, 0], [0.47, 0.3], [0.72, 0.8], [1, 1]];
const HALO: Stops = [[0, 1], [0.02, 1], [0.09, 0.4], [0.38, 0.1], [1, 0]];
const RAY: Stops = [[0, 1], [0.22, 0.55], [1, 0]];

/** A quarter of the screen's pixels is enough for a soft shadow. */
const COARSE = 4;
/** Shows or hides a full-screen canvas, and hands it over empty, measured in CSS pixels. */
function veil(canvas: HTMLCanvasElement, on: boolean) {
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
/** Fills the canvas with ink, as strong as the gradient says. */
function pour(context: CanvasRenderingContext2D, gradient: CanvasGradient, stops: Stops) {
  stops.forEach(([place, strength]) => gradient.addColorStop(place, `rgb(29 33 38 / ${strength})`));
  context.fillStyle = gradient;
  context.fillRect(0, 0, context.canvas.width * COARSE, context.canvas.height * COARSE);
  context.globalAlpha = 1;
}
/** Draws one soft white spot that fills the canvas. */
function glow(canvas: HTMLCanvasElement, stops: Stops) {
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(canvas.width / 2, 0, 0, canvas.height / 2, canvas.width / 2, canvas.height / 2);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  stops.forEach(([place, strength]) => gradient.addColorStop(place, `rgb(255 255 255 / ${strength})`));
  context.fillStyle = gradient;
  context.fillRect(-1, -1, 2, 2);
}

/** Rises from a to the middle and falls back at b. */
const swell = (v: number, a: number, b: number) => Math.sin(Math.PI * clamp((v - a) / (b - a))) ** 2;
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
    clothNight: get(".cloth-night"),
    clothDay: get(".cloth-day"),
    plate: get(".hero-plate"),
    mirror: get(".hero-mirror"),
    fog: get(".hero-fog"),
    ring: get(".hero-ring"),
    hero: get("#top .copy"),
    title: all("#top .hero-title > span"),
    shade: get<HTMLCanvasElement>(".shade"),
    spotlight: get<HTMLCanvasElement>(".spotlight"),
    glint: get(".glint"),
    light: get(".details-plate"),
    traveller: get("#ring"),
    canvas: get<HTMLCanvasElement>(".ring-motion"),
    details: get("#details .copy"),
    hand: get(".hand"),
    handFrame: get(".hand-frame"),
    handMotion: get<HTMLCanvasElement>(".hand-motion"),
    glow: get(".hand-glow"),
    day: get(".hand-day"),
    night: get(".hand-night"),
    story: get("#story .copy"),
    colors: get("#colors .copy"),
    ask: get<HTMLAnchorElement>("#ask"),
  };
  const stills = all(".ring-still");
  const worn = all(".hand-ring");
  const fingers = all(".finger");
  const steps = all(".step");
  const stepTabs = all(".step-tabs button");
  const lights = all(".switch button");
  const rings = all(".gold");
  const names = all(".gold-name");
  const goldTabs = all(".gold-tab");
  const links = all(".nav-links a");

  const state = { v: 0 };
  const pointer = { x: 0, y: 0 };
  let W = 1;
  let H = 1;
  let side = 1;
  let isPhone = false;
  let dark: boolean | undefined;
  let gold = -1;
  let here = -1;
  // Where the ring stands (center, px per mm) in each view, and the size of its box.
  let box = 1;
  let spots = { hero: [0, 0, 1], dive: [0, 0, 1], stone: [0, 0, 1], setting: [0, 0, 1], band: [0, 0, 1] };
  let photo = { left: 0, top: 0, scale: 1 };
  const player = ringPlayer(el.canvas, () => render(), signal);
  // Made on the way to the hand, so it costs nothing while the page opens.
  let stage: ReturnType<typeof handStage>;
  let staged = still;
  const setStage = () => {
    if (staged) return;
    staged = true;
    stage = handStage(
      el.handMotion,
      { night: el.night as HTMLImageElement, day: el.day as HTMLImageElement, ring: worn as HTMLImageElement[], finger: "/masks/finger.webp" },
      () => {
        el.hand.classList.toggle("moving", stage!.ready);
        render();
      },
      signal,
    );
    stage?.start();
  };

  /** `from` is the place on the screen where the morning starts. */
  function paintWash(v: number, from: number[]) {
    const shadow = still ? ease(v, DUSK.from, DUSK.to) : ease(v, DUSK.from, DUSK.to) < 1 ? 0 : 1;
    const morning = ease(v, DAWN.from, DAWN.to);
    if (morning > 0 && morning < 1)
      el.wash.style.background = still
        ? `color-mix(in oklab, ${MIST} ${morning * 100}%, ${INK})`
        : `radial-gradient(circle farthest-corner at ${from[0].toFixed(0)}px ${from[1].toFixed(0)}px in oklab, ${MIST} ${morning * 160 - 60}%, ${INK} ${morning * 160}%)`;
    else el.wash.style.background = morning === 1 ? MIST : `color-mix(in oklab, ${INK} ${shadow * 100}%, ${MIST})`;
    const isDark = v >= DUSK.nav && morning < 0.5;
    if (dark !== isDark) {
      dark = isDark;
      root.style.setProperty("--bg", dark ? INK : MIST);
      root.style.setProperty("--fg", dark ? SNOW : INK);
    }
  }

  /** The shadow crosses the room towards the window, so the beam of light is the last thing left. */
  function castShadow(v: number) {
    const t = ease(v, DUSK.from, DUSK.to);
    const ink = veil(el.shade, !still && t > 0 && t < 1);
    if (!ink) return;
    const front = -1.16 + 1.66 * t;
    const at = (d: number) => [W * (0.5 - d), H * (0.5 - d)] as const;
    pour(ink, ink.createLinearGradient(...at(front), ...at(front + 0.66)), SHADE);
  }

  /** Everything is dark but a pool of light around `at`. */
  function closeIn(v: number, at: number[]) {
    const ink = veil(el.spotlight, !still && v > 3.2 && v < 5);
    if (!ink) return;
    const open = ease(v, 4.3, 5);
    const radius = 0.225 * Math.hypot(W, H) * (1 + 11 * open * open);
    ink.globalAlpha = ease(v, 3.2, 3.45) * (1 - ease(v, 4.8, 5));
    pour(ink, ink.createRadialGradient(at[0], at[1], 0, at[0], at[1], radius), POOL);
  }

  /** A flash on the stone: one long line of light and a soft halo. */
  let glintDrawn = false;
  function flash(at: number[], strength: number, size: number, turn: number) {
    if (!glintDrawn && !still && strength > 0) {
      glintDrawn = true;
      el.glint.querySelectorAll("canvas").forEach((canvas) => glow(canvas, canvas.className === "halo" ? HALO : RAY));
    }
    show(
      el.glint,
      still ? 0 : strength,
      `translate3d(${at[0].toFixed(1)}px, ${at[1].toFixed(1)}px, 0) rotate(${turn.toFixed(2)}deg) scale(${(size * (0.35 + 0.65 * strength)).toFixed(3)})`,
    );
  }

  function render() {
    const { v } = state;
    const px = pointer.x;
    const py = pointer.y;
    const move = (x: number, y: number, scale = 1) =>
      `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    castShadow(v);
    const section = v < 0.6 ? -1 : v < 3.6 ? 0 : v < 6.85 ? 1 : 2;
    if (section !== here) {
      here = section;
      links.forEach((link, i) => {
        if (i === section) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    }

    // Hero, then a push-in on the stone
    const heroOut = 1 - ease(v, 0.04, 0.28);
    const valley = still ? 1 - ease(v, 0.08, 0.5) : v < DUSK.to ? 1 : 0;
    show(el.plate, valley);
    show(el.fog, valley);
    show(el.mirror, valley * (1 - ease(v, 0.05, 0.22)));
    showCopy(el.hero, heroOut);
    if (!still) {
      // The ring comes through the headline and pushes the two halves apart.
      const part = ease(v, 0.02, 0.34) * 0.3 * W;
      el.title.forEach((half, i) => (half.style.transform = `translate3d(${((i ? 1 : -1) * part).toFixed(1)}px, 0, 0)`));
    }

    // Hand: it comes in close, and the camera steps back once the ring is on
    const moving = !!stage?.ready;
    const pose = moving ? poseHand(v, gsap.ticker.time, px, py) : undefined;
    const close = still ? 0 : 1 - ease(v, 4.6, 5.15);
    const enter = 1 - ease(v, 3.35, 4) + ease(v, 6.6, 7.2); // without the canvas the photo only slides
    const handX = still || moving ? 0 : enter * 0.26 * W + px * 8;
    const handY = still || moving ? 0 : py * 5;
    const panX = close * (isPhone ? 0.03 * W : 0); // keeps the fingertip in view
    const panY = close * (isPhone ? -0.09 : -0.23) * H;
    const zoom = 1 + close * (isPhone ? 0.55 : 0.35);
    show(el.hand, moving ? visit(v, 3.32, 3.33, 7.1, 7.2) : visit(v, 3.4, 3.8, 6.75, 7.15), still ? "none" : move(handX, handY));
    el.handFrame.style.transform = move(panX, panY, zoom);
    el.hand.style.setProperty("--close", close.toFixed(3));

    // The ring: one object from the hero to the finger
    const slide = ease(v, 4.02, 4.76);
    const along = (axis: 0 | 1, t: number) => {
      const { tip, bend, base } = PHOTO;
      return (1 - t) ** 2 * tip[axis] + 2 * t * (1 - t) * bend[axis] + t ** 2 * base[axis] - base[axis];
    };
    const spotOn = (t: number): [number, number] => [PHOTO.base[0] + along(0, t), PHOTO.base[1] + along(1, t)];
    const tip = pose ? onFinger(pose, spotOn(0)) : { x: PHOTO.tip[0], y: PHOTO.tip[1], angle: 0 };
    const onScreen = (axis: 0 | 1) => {
      const corner = axis ? photo.top + handY + panY : photo.left + handX + panX;
      return corner + (PHOTO.base[axis] + ((axis ? tip.y : tip.x) - PHOTO.base[axis]) * zoom) * photo.scale;
    };
    const ready = [onScreen(0), onScreen(1), PHOTO.mm * photo.scale * zoom];
    const legs: [number[], number[], number, number, number, number][] = [
      [spots.hero, spots.dive, 0, FRAME.stone, 0.1, 0.78], // the camera dives to the stone,
      [spots.dive, spots.stone, FRAME.stone, FRAME.stone, 0.84, 1.24], // and makes room for the words
      [spots.stone, spots.setting, FRAME.stone, FRAME.setting, 1.6, 2.15],
      [spots.setting, spots.band, FRAME.setting, FRAME.band, 2.45, 3.02],
      [spots.band, ready, FRAME.band, FRAME.worn, 3.4, 4.02],
    ];
    const [from, to, first, last, a, b] = legs.findLast((leg) => v >= leg[4]) ?? legs[0];
    const step = v < 1.85 ? 0 : v < 2.7 ? 1 : 2;
    const t = still ? 1 : ease(v, a, b);
    const spot = still
      ? [spots.stone, spots.setting, spots.band][step]
      : [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] * (to[2] / from[2]) ** t];
    // Between the close-ups the camera draws back and swings in again.
    const swoop = !still && v > 1.6 && v < 3.02 ? 1 - 0.24 * Math.sin(Math.PI * t) : 1;
    const frame = still ? [FRAME.stone, FRAME.setting, FRAME.band][step] : first + (last - first) * t;
    // At the fingertip the hand takes the ring over: from there it moves inside the photo, around the finger.
    const onHand = still || v >= 4.02;
    fingers.forEach((part) => (part.style.visibility = onHand ? "inherit" : "hidden"));
    const turned = still ? PHOTO.turn[1] : PHOTO.turn[0] + (PHOTO.turn[1] - PHOTO.turn[0]) * slide;
    worn.forEach((part, i) => {
      if (!onHand || moving) return;
      const [x, y] = still ? [0, 0] : [along(0, slide) * photo.scale, along(1, slide) * photo.scale];
      part.style.transform = `translate(-50%, -50%) ${move(x, y)} rotate(${turned.toFixed(2)}deg)`;
      if (i === 1) part.style.opacity = still ? "1" : ease(slide, 0.05, 0.3).toFixed(3); // its shadow on the skin
    });
    const sunrise = ease(v, 5.55, 6.15);
    if (pose && v > 3.3 && v < 7.2) {
      const at = spotOn(slide);
      const { x, y, angle } = onFinger(pose, at);
      const scale = photo.scale * zoom;
      stage!.draw(
        pose,
        {
          scale,
          x: photo.left + panX + PHOTO.base[0] * (photo.scale - scale),
          y: photo.top + panY + PHOTO.base[1] * (photo.scale - scale),
          width: W,
          height: H,
        },
        sunrise,
        onHand
          ? { from: at, to: [x, y], angle, roll: turned, shadow: ease(slide, 0.05, 0.3), size: PHOTO.mm * MM }
          : undefined,
      );
    }
    const drawn = !still && player.draw(frame);
    const rest = [FRAME.stone, FRAME.setting, FRAME.band].findIndex((at) => Math.abs(at - frame) < 0.05);
    stills.forEach((image, i) => image.classList.toggle("on", drawn || still ? i === rest : i === step));
    // Until the first frames are in, the hero picture and the close-ups stand in for the turn.
    const heroRing = drawn ? (v < 0.1 ? 1 : 0) : 1 - ease(v, 0.2, 0.6);
    show(el.ring, heroRing, still ? "none" : move(px * 5, py * 3));
    const lag = still ? 0 : (5 + 3 * ease(v, 0.1, 0.78)) * (1 - ease(v, 3.4, 4.02));
    const roll = still ? 0 : (PHOTO.turn[0] + tip.angle) * ease(v, 3.4, 4.02);
    show(
      el.traveller,
      still || !drawn ? visit(v, 0.7, 1, 3.4, 3.75) : v < 0.1 || onHand ? 0 : 1,
      `${move(
        spot[0] - box / 2 + px * lag,
        spot[1] - box / 2 + py * lag * 0.6,
        (spot[2] * swoop * MM) / box,
      )} rotate(${roll.toFixed(2)}deg)`,
    );
    show(el.light, visit(v, 0.5, 0.95, 3.3, 3.6), still ? "none" : move((1 - (v - 0.5) / 1.5) * 0.045 * W, 0, 1.12));
    showCopy(el.details, visit(v, 1.1, 1.28, 3.4, 3.65));
    const shown = [1 - ease(v, 1.7, 1.88), visit(v, 1.88, 2.08, 2.55, 2.72), ease(v, 2.72, 2.92)];
    steps.forEach((step, i) => show(step, shown[i], still ? "none" : move(0, (1 - shown[i]) * 24)));
    press(stepTabs, step);

    // Where the stone is on the screen
    let gem = [photo.left + handX + PHOTO.base[0] * photo.scale, photo.top + handY + PHOTO.base[1] * photo.scale];
    if (pose && onHand) {
      const { x, y } = onFinger(pose, spotOn(slide));
      const scale = photo.scale * zoom;
      gem = [
        photo.left + panX + PHOTO.base[0] * (photo.scale - scale) + x * scale,
        photo.top + panY + PHOTO.base[1] * (photo.scale - scale) + y * scale,
      ];
    } else if (!onHand) gem = [spot[0], spot[1] - (v < 1.6 ? 4.27 : 3) * spot[2] * swoop];
    paintWash(v, gem);

    // The silk follows the scroll a little slower than everything in front of it
    const drape = still ? "none" : move(0, (5 - v) * 0.0075 * H);
    show(
      el.clothNight,
      ease(v, 3.3, 3.9) * (1 - ease(v, DAWN.from, DAWN.to - 0.3)),
      drape,
    );
    show(el.clothDay, ease(v, DAWN.from + 0.2, DAWN.to + 0.1), drape);

    // The room goes dark around the ring, and the light opens again from it once it sits on the finger.
    closeIn(v, gem);

    // Three flashes: at the end of the dive, when the ring sits, and when the stone lets the morning in
    if (v < 2) flash([gem[0] - 2.6 * spot[2], gem[1] - 3.2 * spot[2]], swell(v, 0.62, 1.06), 1, -8 + v * 14);
    else if (v < 5.2) flash(gem, 0.85 * swell(v, 4.6, 4.98), 0.55, -14 + (v - 4.6) * 30);
    else flash(gem, swell(v, 5.3, 5.95), 1.5, -6 + (v - 5.3) * 14);

    // Story: night first, then the light comes up
    el.night.style.opacity = (1 - sunrise).toFixed(3);
    el.glow.style.opacity = ((1 - sunrise) * (still ? 1 : ease(v, 3.35, 3.8))).toFixed(3);
    el.day.style.opacity = ease(v, 5.4, 5.55).toFixed(3);
    const storyIn = ease(v, 4.85, 5.12);
    const storyOut = ease(v, 6.6, 6.85);
    showCopy(
      el.story,
      storyIn * (1 - storyOut) * (1 - visit(v, 5.66, 5.82, 5.9, 6.1)),
      still ? "none" : move(0, (1 - storyIn) * 50 - storyOut * 50),
    );
    press(lights, v < 5.85 ? 1 : 0);

    // Golds: three rings on a turntable
    const colorsIn = ease(v, 6.85, 7.15);
    showCopy(el.colors, colorsIn);
    const fan = still ? 1 : ease(v, 6.85, 7.58); // they swing out of one point
    const turn = ease(v, 7.78, 8.28) + ease(v, 8.73, 9.2);
    const active = Math.round(turn);
    rings.forEach((ring, i) => {
      const angle = ((i - (still ? active : turn)) * 2 * Math.PI) / 3 + (1 - fan) * 3.6;
      const x = (fan * Math.sin(angle)) / Math.sin((2 * Math.PI) / 3);
      const depth = Math.cos(angle); // 1 in front, -0.5 at rest on either side, -1 at the back
      const away = (1 - depth) / 1.5;
      let opacity = depth < -0.5 ? 1 - ease(-depth, 0.5, 0.95) : 1;
      if (isPhone && x < 0) opacity *= clamp(1 + x * 1.5);
      opacity = 1 - (1 - opacity) * ease(v, 7.45, 7.6); // solid while they swing out
      ring.style.zIndex = depth > 0.3 ? "1" : "0";
      show(
        ring,
        opacity,
        `translate(-50%, -50%) ${move(x * side + px * (4 + 5 * depth), away * (isPhone ? 0.022 : -0.0196) * H + (1 - fan) * 0.2 * H, (1 - away * (isPhone ? 0.314 : 0.372)) * (0.1 + 0.9 * fan))}`,
      );
      const label = goldTabs[i];
      label.style.transform = isPhone || i === active ? "none" : `translate3d(${(x * side).toFixed(1)}px, 0, 0)`;
      label.style.opacity = isPhone || i === active ? "1" : clamp((Math.abs(x) - 0.75) * 4 * ease(v, 7.3, 7.58)).toFixed(3);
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
    box = el.traveller.offsetWidth;
    const css = getComputedStyle(root);
    const bar = parseFloat(css.getPropertyValue("--bar")); // the navigation, at the top and on phones at the bottom
    const dock = parseFloat(css.getPropertyValue("--dock"));
    const room = (isPhone ? 0.585 * H - dock : H) - bar; // below the navigation, and above the words on phones
    // The first view of the stone. The band is 20.6 mm wide and stays clear of the words on its left.
    const words = parseFloat(getComputedStyle(get(".step-tabs")).left) + 376;
    const close = Math.min(0.0642 * H, 0.0361 * W, (0.76 * W - words) / 10.3);
    const beside = Math.max(0.67 * W, words + 10.3 * close);
    const near = Math.min(room / 12.4, W / 13);
    const plate = el.ring.offsetParent as HTMLElement; // centered with a transform, which offsets leave out
    const size = el.ring.offsetWidth;
    spots = {
      hero: [
        W / 2 - plate.offsetWidth / 2 + el.ring.offsetLeft + size / 2,
        plate.offsetTop - (isPhone ? 0 : plate.offsetHeight / 2) + el.ring.offsetTop + size / 2,
        size / MM,
      ],
      ...(isPhone
        ? {
            dive: [0.5 * W, bar + 0.27 * H + 4.27 * near, near],
            stone: [0.5 * W, bar + 5 + room / 2 + 0.1 * room, room / 16.5],
            setting: [0.5 * W, 0.53 * H - dock, room / 14.7],
            band: [0.5 * W, bar + 5 + room / 2, room / 23],
          }
        : {
            dive: [0.5 * W, 0.51 * H + 4.27 * 1.3 * close, 1.3 * close],
            stone: [beside, 0.5 * H + 4.27 * close, close], // the middle of the stone stands at half the height
            setting: [0.7 * W, bar + 0.9 * room, Math.min(0.0635 * room, 0.0345 * W)],
            band: [0.7 * W, bar + 0.491 * room, Math.min(0.0424 * room, 0.023 * W)],
          }),
    };
    photo = {
      left: el.handFrame.offsetLeft,
      top: el.handFrame.offsetTop,
      scale: el.handFrame.offsetWidth / PHOTO.width,
    };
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
      scrub: still ? true : 0.8,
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
  if (!still) {
    // The frames wait until the first picture is on screen, so they never slow it down.
    const load = () => player.start();
    // The hand is loaded on the way to it, and it keeps breathing while it is in view.
    const live = () => {
      if (state.v > 0.7 && state.v < 8.5) setStage();
      if (stage?.ready && state.v > 3.32 && state.v < 7.2) render();
    };
    gsap.ticker.add(live);
    signal.addEventListener("abort", () => gsap.ticker.remove(live));
    if (document.readyState === "complete") setTimeout(load, 300);
    else addEventListener("load", () => setTimeout(load, 300), { once: true, signal });
    addEventListener("scroll", load, { once: true, signal, passive: true });
  }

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
