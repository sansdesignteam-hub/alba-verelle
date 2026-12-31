/**
 * The hand in Story is one photo on a skeleton: an arm, a hand and three bones per finger.
 * `poseHand` says how the bones are turned at a point of the journey; `handStage` draws the photo that way.
 * All positions are in pixels of the photo, 1600 x 2000. The weights in public/hand.bin tie the photo to the bones.
 */

type Point = readonly [number, number];
/** Moves (x, y) to (a x + c y + e, b x + d y + f). */
export type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number];

const ELBOW: Point = [2150, -520];
const WRIST: Point = [1130, 450];
const FINGERS: Point[][] = [
  [[600, 690], [375, 1050], [290, 1290], [205, 1550]],
  [[740, 740], [545, 1165], [435, 1450], [350, 1735]],
  [[890, 790], [735, 1165], [620, 1450], [535, 1710]],
  [[1050, 850], [955, 1155], [870, 1345], [770, 1565]],
];
const RING_FINGER = 2;
/** Where the ring rests on it. */
export const RING_AT: Point = [812, 1008];
const BONES = 14;
const CELL = 25;
const COLUMNS = 65;
/** The part of the photo that the mask of the ring finger covers: x, y, width, height. */
const MASK = [400, 800, 800, 1000];

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (v: number, a: number, b: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Rises from a to the middle and falls back at b. */
const swell = (v: number, a: number, b: number) => Math.sin(Math.PI * clamp((v - a) / (b - a))) ** 2;

const times = (m: Matrix, [x, y]: Point): Point => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** A bone turned by `angle` and shortened along `axis`, with its joint carried by its parent. */
function bone(parent: Matrix, joint: Point, angle: number, axis: Point = [1, 0], length = 1): Matrix {
  const [x, y] = times(parent, joint);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const k = length - 1;
  const [xx, xy, yy] = [1 + k * axis[0] ** 2, k * axis[0] * axis[1], 1 + k * axis[1] ** 2];
  const [a, b, c, d] = [cos * xx - sin * xy, sin * xx + cos * xy, cos * xy - sin * yy, sin * xy + cos * yy];
  return [a, b, c, d, x - a * joint[0] - c * joint[1], y - b * joint[0] - d * joint[1]];
}

const DEG = Math.PI / 180;

export type Pose = { bones: Matrix[]; ringAngles: number[] };

/** `v` is the place in the journey, `time` in seconds, `px` and `py` the pointer from -1 to 1. */
export function poseHand(v: number, time: number, px: number, py: number): Pose {
  // The arm swings in from above; the wrist trails behind it and settles a moment later.
  const away = 1 - ease(v, 3.32, 3.98);
  const leave = ease(v, 6.55, 7.2);
  const breath = (speed: number, shift: number) => Math.sin(time * speed + shift);
  const armTurn = -19 * away - 13 * leave + 0.35 * breath(0.7, 0) + px * 0.5;
  const reach = 1080 * away ** 1.2 + 1500 * leave ** 1.4;

  const wristTurn =
    30 * (1 - ease(v, 3.5, 4.0)) - // hangs back while the arm comes in
    3.5 * swell(v, 3.85, 4.2) +
    2.5 * swell(v, 4.7, 5.25) + // a small turn to show the ring
    3 * swell(v, 5.45, 6.25) +
    16 * ease(v, 6.55, 7) +
    0.55 * breath(0.7, -0.9) +
    px * 0.7;
  const receiving = ease(v, 3.8, 4.05) * (1 - ease(v, 4.72, 5.05)); // the ring slides on
  return skeleton([1, 0, 0, 1, reach * 0.66, -reach * 0.75 + py * 5], 0, armTurn, wristTurn, (i) => {
    // Fingers open one after the other, from the little finger to the index finger.
    const late = (3 - i) * 0.055;
    const curl =
      1.0 * (1 - ease(v, 3.52 + late, 3.94 + late * 0.8)) +
      0.2 * swell(v, 5.45 + late, 6.05 + late) +
      0.9 * ease(v, 6.55 + late * 0.6, 6.95 + late * 0.6) +
      (i === RING_FINGER ? -0.03 : 0.16) * receiving +
      0.035 * breath(0.9, -i * 0.55);
    const together = [-9, -3, 3.5, 10][i] * curl * 0.75;
    const apart = [4, 2.6, 0, -4.5][i] * receiving;
    return { curl, spread: together + apart + 0.5 * breath(0.8, -i * 0.5) };
  });
}

/** The hand at rest in the last close-up, turned by `turn` degrees around the ring. `t` runs from 0 to 1 while it is in view. */
export function restHand(t: number, time: number, turn: number, px: number, py: number): Pose {
  const [cos, sin] = [Math.cos(turn * DEG), Math.sin(turn * DEG)];
  const [x, y] = RING_AT;
  const root: Matrix = [cos, sin, -sin, cos, x - cos * x + sin * y, y - sin * x - cos * y];
  const breath = (speed: number, shift: number) => Math.sin(time * speed + shift);
  const wrist = 1.6 * (1 - ease(t, 0, 0.8)) + 0.12 * breath(0.6, 0.4) + px * 0.25;
  return skeleton(root, turn, 0.06 * breath(0.6, 0) + py * 0.12, wrist, (i) => {
    // The fingers settle on the silk one after the other, then keep a little life.
    const late = (3 - i) * 0.09;
    const curl = 0.3 * (1 - ease(t, 0.05 + late, 0.6 + late)) + 0.022 * breath(0.75, -i * 0.7);
    return { curl, spread: [-4, -1.4, 1.2, 4][i] * curl + 0.35 * breath(0.65, -i * 0.6) };
  });
}

/** Hangs every bone on the one before it. `turned` is how far `root` already turns the whole arm, in degrees. */
function skeleton(root: Matrix, turned: number, armTurn: number, wristTurn: number, bend: (finger: number) => { curl: number; spread: number }): Pose {
  const arm = bone(root, ELBOW, (turned + armTurn) * DEG);
  const hand = bone(arm, WRIST, (turned + armTurn + wristTurn) * DEG);
  const bones = [arm, hand];
  let ringAngles: number[] = [];
  FINGERS.forEach((joints, i) => {
    const { curl, spread } = bend(i);
    const turns = [spread, curl * 6, curl * 7];
    let parent = hand;
    let angle = turned + armTurn + wristTurn;
    const angles: number[] = [];
    turns.forEach((turn, k) => {
      const [from, to] = [joints[k], joints[k + 1]];
      const size = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const axis: Point = [(to[0] - from[0]) / size, (to[1] - from[1]) / size];
      angle += turn;
      // Seen from above, a bent finger looks shorter, and more so towards the tip.
      parent = bone(parent, from, angle * DEG, axis, 1 - curl * [0.1, 0.24, 0.3][k]);
      bones.push(parent);
      angles.push(angle);
    });
    if (i === RING_FINGER) ringAngles = angles;
  });
  return { bones, ringAngles };
}

/** Where a point on the ring finger is in this pose, and how far the finger is turned there (degrees). */
export function onFinger({ bones, ringAngles }: Pose, point: Point) {
  const first = 2 + RING_FINGER * 3;
  const joints = FINGERS[RING_FINGER];
  const beyond = (k: number) => {
    const [a, b] = [joints[k], joints[k + 1]];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return ease(((point[0] - a[0]) * (b[0] - a[0]) + (point[1] - a[1]) * (b[1] - a[1])) / size, -45, 45);
  };
  const middle = beyond(1);
  const tip = beyond(2);
  const weights = [1 - middle, middle * (1 - tip), middle * tip];
  let [x, y, angle] = [0, 0, 0];
  weights.forEach((weight, k) => {
    const at = times(bones[first + k], point);
    x += at[0] * weight;
    y += at[1] * weight;
    angle += ringAngles[k] * weight;
  });
  return { x, y, angle };
}

const VERTEX = `#version 300 es
uniform vec4 bones[${BONES}];
uniform vec2 shifts[${BONES}];
uniform vec4 view; // scale, offset
in vec2 cell; in vec4 which; in vec4 weight; in vec2 room;
out vec2 at; out vec2 inside;
void main() {
  vec2 p = cell * ${CELL}.0, moved = vec2(0);
  for (int i = 0; i < 4; i++) {
    int b = int(which[i]);
    moved += weight[i] * (mat2(bones[b]) * p + shifts[b]);
  }
  at = p / vec2(1600, 2000);
  inside = room;
  gl_Position = vec4(moved * view.xy + view.zw, 0, 1);
}`;

const SKIN = `#version 300 es
precision highp float;
uniform sampler2D night, day; uniform float light, cover;
in vec2 at; in vec2 inside; out vec4 color;
void main() {
  if (min(inside.x, inside.y) < 0.0) discard; // belongs to the finger next to it
  if (cover > 0.0) { // only the soft shadow of the hand
    color = vec4(0.17, 0.12, 0.09, 1) * smoothstep(0.3, 1.0, textureLod(night, at, 4.0).a) * cover;
    return;
  }
  // Morning runs over the hand from the fingertips to the sleeve.
  float t = smoothstep(0.0, 0.45, light * 1.45 - clamp(0.5 + (at.x - at.y) * 0.55, 0.0, 1.0));
  color = mix(texture(night, at), texture(day, at), t);
}`;

const RING_VERTEX = `#version 300 es
uniform vec4 view; uniform vec4 turn; uniform vec2 to; uniform vec2 from; uniform vec4 spin; uniform float size;
in vec2 corner; out vec2 at; out vec2 skin;
void main() {
  at = corner + 0.5;
  vec2 p = mat2(spin) * corner * size;
  skin = from + p;
  gl_Position = vec4((mat2(turn) * p + to) * view.xy + view.zw, 0, 1);
}`;

const RING = `#version 300 es
precision highp float;
uniform sampler2D picture, finger; uniform float side, opacity;
in vec2 at; in vec2 skin; out vec4 color;
void main() {
  vec2 m = (skin - vec2(${MASK[0]}, ${MASK[1]})) / vec2(${MASK[2]}, ${MASK[3]});
  float on = m == clamp(m, 0.0, 1.0) ? texture(finger, m).a : 0.0;
  // 0: the whole ring, 1: only on the finger, 2: only beside it
  color = texture(picture, at) * opacity * (side == 0.0 ? 1.0 : side == 1.0 ? on : 1.0 - on);
}`;

type RingState = { from: Point; to: Point; angle: number; roll: number; shadow: number; size: number };
export type View = { scale: number; x: number; y: number; width: number; height: number };

type Sources = { night: HTMLImageElement; day: HTMLImageElement; ring: HTMLImageElement[]; finger: string };

/** Draws the posed hand with the ring on it. Undefined when the browser can't, and the photo stays as it is. */
export function handStage(canvas: HTMLCanvasElement, sources: Sources, onReady: () => void, signal: AbortSignal) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return;
  let ready = false;
  let started = false;
  let count = 0;

  function program(vertex: string, fragment: string) {
    const made = gl!.createProgram();
    for (const [type, source] of [[gl!.VERTEX_SHADER, vertex], [gl!.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      gl!.attachShader(made, shader);
    }
    gl!.linkProgram(made);
    const places = new Map<string, WebGLUniformLocation | null>();
    const place = (name: string) => {
      if (!places.has(name)) places.set(name, gl!.getUniformLocation(made, name));
      return places.get(name)!;
    };
    return { made, place };
  }

  function texture(unit: number, source: TexImageSource) {
    gl!.activeTexture(gl!.TEXTURE0 + unit);
    gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture());
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, source);
    gl!.generateMipmap(gl!.TEXTURE_2D);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
  }

  let skin: ReturnType<typeof program>;
  let ring: ReturnType<typeof program>;
  const shapes: WebGLVertexArrayObject[] = [];

  function buildMesh(data: Uint8Array) {
    // One vertex: sheet (the hand, or one of the fingers), column, row, four bones, their weights,
    // and the distance to the neighboring finger on either side.
    const SIZE = 13;
    const index = new Map<number, number>();
    for (let i = 0; i < data.length / SIZE; i++) {
      const [sheet, column, row] = data.subarray(i * SIZE);
      index.set(column + (row + sheet * 100) * COLUMNS, i);
    }
    const triangles: number[] = [];
    for (const [key, a] of index) {
      const [b, c, d] = [index.get(key + 1), index.get(key + COLUMNS), index.get(key + COLUMNS + 1)];
      if (key % COLUMNS === COLUMNS - 1 || b === undefined || c === undefined || d === undefined) continue;
      triangles.push(a, b, c, b, d, c);
    }
    count = triangles.length;
    shapes[0] = gl!.createVertexArray();
    gl!.bindVertexArray(shapes[0]);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, data, gl!.STATIC_DRAW);
    for (const [name, size, offset, type] of [
      ["cell", 2, 1, gl!.UNSIGNED_BYTE],
      ["which", 4, 3, gl!.UNSIGNED_BYTE],
      ["weight", 4, 7, gl!.UNSIGNED_BYTE],
      ["room", 2, 11, gl!.BYTE],
    ] as const) {
      const at = gl!.getAttribLocation(skin.made, name);
      gl!.enableVertexAttribArray(at);
      gl!.vertexAttribPointer(at, size, type, name === "weight", SIZE, offset);
    }
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl!.STATIC_DRAW);

    shapes[1] = gl!.createVertexArray();
    gl!.bindVertexArray(shapes[1]);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]), gl!.STATIC_DRAW);
    const corner = gl!.getAttribLocation(ring.made, "corner");
    gl!.enableVertexAttribArray(corner);
    gl!.vertexAttribPointer(corner, 2, gl!.FLOAT, false, 0, 0);
    gl!.bindVertexArray(null);
  }

  async function load() {
    const picture = async (image: HTMLImageElement) => {
      image.loading = "eager";
      await image.decode();
      return createImageBitmap(image);
    };
    const finger = new Image();
    finger.src = sources.finger;
    const [mesh, ...pictures] = await Promise.all([
      fetch("/hand.bin", { signal }).then(async (answer) => {
        if (!answer.ok) throw new Error("no mesh");
        return new Uint8Array(await answer.arrayBuffer());
      }),
      ...[sources.night, sources.day, ...sources.ring, finger].map(picture),
    ]);
    if (signal.aborted || gl!.isContextLost()) return;
    skin = program(VERTEX, SKIN);
    ring = program(RING_VERTEX, RING);
    buildMesh(mesh);
    for (const [unit, bitmap] of pictures.entries()) {
      texture(unit, bitmap);
      bitmap.close();
      await new Promise((next) => setTimeout(next, 30)); // one upload at a time, so the scroll stays smooth
    }
    if (signal.aborted || gl!.isContextLost()) return;
    gl!.useProgram(skin.made);
    gl!.uniform1i(skin.place("day"), 1);
    gl!.useProgram(ring.made);
    gl!.uniform1i(ring.place("finger"), 5);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    ready = true;
    onReady();
  }

  canvas.addEventListener("webglcontextlost", () => {
    ready = false;
    onReady();
  }, { signal });
  signal.addEventListener("abort", () => gl.getExtension("WEBGL_lose_context")?.loseContext());

  return {
    get ready() {
      return ready;
    },
    start() {
      if (started) return;
      started = true;
      load().catch(() => {}); // the still photo stays
    },
    /** `cast` lays the shadow of the hand on what lies behind it: one layer for each offset in pixels. */
    draw(pose: Pose, view: View, light: number, worn?: RingState, cast: { x: number; y: number; strength: number }[] = []) {
      const ratio = Math.min(devicePixelRatio, 2);
      const [width, height] = [Math.round(view.width * ratio), Math.round(view.height * ratio)];
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const camera = [
        (2 * view.scale) / view.width,
        (-2 * view.scale) / view.height,
        (2 * view.x) / view.width - 1,
        1 - (2 * view.y) / view.height,
      ] as const;
      gl.useProgram(skin.made);
      gl.uniform4f(skin.place("view"), ...camera);
      gl.uniform4fv(skin.place("bones"), pose.bones.flatMap((m) => m.slice(0, 4)));
      gl.uniform2fv(skin.place("shifts"), pose.bones.flatMap((m) => m.slice(4)));
      gl.uniform1f(skin.place("light"), light);
      gl.bindVertexArray(shapes[0]);
      for (const { x, y, strength } of cast) {
        gl.uniform4f(skin.place("view"), camera[0], camera[1], camera[2] + (2 * x) / view.width, camera[3] - (2 * y) / view.height);
        gl.uniform1f(skin.place("cover"), strength);
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
      gl.uniform4f(skin.place("view"), ...camera);
      gl.uniform1f(skin.place("cover"), 0);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      if (!worn) return;
      const turn = (degrees: number) => {
        const [cos, sin] = [Math.cos(degrees * DEG), Math.sin(degrees * DEG)];
        return [cos, sin, -sin, cos] as const;
      };
      gl.useProgram(ring.made);
      gl.uniform4f(ring.place("view"), ...camera);
      gl.uniform4f(ring.place("turn"), ...turn(worn.angle));
      gl.uniform4f(ring.place("spin"), ...turn(worn.roll));
      gl.uniform2f(ring.place("from"), ...worn.from);
      gl.uniform2f(ring.place("to"), ...worn.to);
      gl.uniform1f(ring.place("size"), worn.size);
      gl.bindVertexArray(shapes[1]);
      // The band beside the finger, its shadow on the skin, then the part that lies on the finger.
      for (const [unit, side, opacity] of [[2, 2, 1], [3, 1, worn.shadow], [4, 0, 1]] as const) {
        gl.uniform1i(ring.place("picture"), unit);
        gl.uniform1f(ring.place("side"), side);
        gl.uniform1f(ring.place("opacity"), opacity);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    },
  };
}
