import type { Theme } from "./theme.ts";
import { calm, clamp } from "./motion.ts";
import { play } from "./sound.ts";

/**
 * One bead per word, drawn with WebGL behind the start page. The beads begin as a globe and rebuild themselves
 * into the next picture as the page is scrolled: the globe rolls there first and then opens. The pictures are ordinary elements on the page:
 *
 *   data-beads="globe"                  the globe: one bead per word in the goal, coloured when the visitor knows it
 *   data-beads="text" data-text="108"   a word or a number
 *   data-beads="line"                   a rope from one side to the other, which can be pulled
 *
 * With data-dim a text is grey until `spread` colours it from the place that was pressed.
 */
type Vec = [number, number, number];
interface Box { x: number; y: number; w: number; h: number }
interface Picture { points: Float32Array; sizes: Float32Array }
interface Shape { kind: string; element: HTMLElement; picture: Picture }

const COLOURS: Record<Theme, { hot: string; cold: string; own: string; ground: string }> = {
  dark: { hot: "#ff5a1f", cold: "#5d6da3", own: "#dce9ff", ground: "#0b1437" },
  light: { hot: "#f4470f", cold: "#86a8dc", own: "#0b1437", ground: "#cfe3ff" },
};
const rgb = (hex: string): Vec => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec;

/** Where on its way the globe hits the edge. */
const WALL = 0.45;
/** How far away the eye is. */
const EYE = 2600;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** A prime number, so that every bead gets a place of its own when they are mixed. */
const MIX = 4049;
const FONT = "'Familjen Grotesk', Arial";

const VERTEX = `#version 300 es
precision highp float;
in vec4 from, to;      // place, and whether it is coloured
in vec2 look;          // size before and after
uniform vec2 view;
uniform vec3 pointer, centreFrom, centreTo, waveFrom, waveTo;
uniform vec3 bendFrom, bendTo; // place, distance and half the length of a pulled line
uniform vec4 source;   // the tile that the beads fly out of on the first visit
uniform mat3 turnFrom, turnTo;
uniform float swell, lit, globe, morph, grow, raw, burst, dpr;
out float hotness, own, depth;

float rand(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

/** How far a pulled line is from its place: most where it is held, nothing at the ends. */
float bent(float x, vec3 bend) {
  if (bend.z < 1.) return 0.;
  float part = x < bend.x ? (x + bend.z) / (bend.x + bend.z) : (bend.z - x) / (bend.z - bend.x);
  return bend.y * sin(clamp(part, 0., 1.) * 1.5708);
}

void main() {
  float id = float(gl_VertexID);
  float step_ = smoothstep(0., 1., clamp(morph * 1.7 - rand(id) * .7, 0., 1.));
  float known = clamp(lit - id, 0., 1.);
  vec3 a = centreFrom + turnFrom * (from.xyz * swell * (1. + .02 * known * globe));
  vec3 b = centreTo + turnTo * to.xyz;
  a.y += bent(from.x, bendFrom);
  b.y += bent(to.x, bendTo);

  // Colour spreads as a ring from what was pressed.
  float farFrom = length((centreFrom + from.xyz).xy - waveFrom.xy);
  float farTo = length((centreTo + to.xyz).xy - waveTo.xy);
  hotness = mix(
    mix(from.w * smoothstep(0., 50., waveFrom.z - farFrom), known, globe),
    to.w * smoothstep(0., 50., waveTo.z - farTo),
    step_);
  own = (1. - known) * globe * (1. - step_);
  float ring = mix(exp(-pow((waveFrom.z - farFrom - 25.) / 30., 2.)) * (1. - globe), exp(-pow((waveTo.z - farTo - 25.) / 30., 2.)), step_);

  vec3 loose = vec3(rand(id + 1.), rand(id + 2.), rand(id + 3.)) - .5;
  vec3 p = mix(a, b, step_) + loose * sin(step_ * 3.1416) * vec3(260., 200., 300.) * (view.x < 900. ? .4 : 1.);
  p.z += ring * 46.;
  float size = mix(look.x * swell, look.y, step_);

  if (burst > .5) {
    float wait = rand(id + 7.) * .42, there = smoothstep(wait, wait + .58, raw);
    vec3 start = vec3(source.xy + (vec2(rand(id + 8.), rand(id + 9.)) - .5) * source.zw, rand(id + 11.) * 14.);
    p = mix(start, p, there) + loose * sin(there * 3.1416) * vec3(460., 420., 520.);
    hotness = mix(1., hotness, there);
    own *= there;
    size = mix(8., size, there);
  } else {
    p += loose * (1. - grow) * (1. - grow) * vec3(1500., 1100., 900.);
  }

  vec2 away = p.xy - pointer.xy;
  float near = exp(-dot(away, away) / 9000.) * pointer.z;
  p.xy += normalize(away + .01) * near * 10.;
  p.z += near * 70.;

  float scale = 1. / (1. - p.z / ${EYE}.);
  vec2 at = (p.xy - view * .5) * scale;
  depth = p.z;
  gl_Position = size < .6 ? vec4(3., 3., 3., 1.) : vec4(at.x / view.x * 2., -at.y / view.y * 2., -p.z / ${EYE}., 1.);
  gl_PointSize = max(1., size * dpr * (1. + p.z / ${EYE}.));
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in float hotness, own, depth;
uniform vec3 hot, cold, mine, ground;
uniform float far, fog, dark, veil;
out vec4 colour;

void main() {
  vec2 c = gl_PointCoord * 2. - 1.;
  float d = dot(c, c);
  if (d > 1.) discard;
  vec3 normal = vec3(c.x, -c.y, sqrt(1. - d)), light = normalize(vec3(-.45, .75, .62));
  float front = max(dot(normal, light), 0.), shine = pow(max(reflect(-light, normal).z, 0.), 28.);
  float lamp = max(hotness, own);
  vec3 paint = mix(mix(cold, hot, hotness), mine, own);
  vec3 k = paint * (mix(.56, .34, dark * (1. - lamp)) + .62 * front) + shine * mix(.25, .6, lamp) + dark * hotness * (1. - own) * hot * .22;
  k = mix(ground, k, mix(1., mix(.12, 1., smoothstep(-far, far * .5, depth)), fog));
  float alpha = smoothstep(1., .75, d) * veil;
  colour = vec4(k * alpha, alpha);
}`;

function program(gl: WebGL2RenderingContext) {
  const made = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(made, shader);
  }
  ["from", "to", "look"].forEach((name, i) => gl.bindAttribLocation(made, i, name));
  gl.linkProgram(made);
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
    return places.get(name)!;
  };
  return { made, place };
}

/** A turn around x, y and z, column by column. */
function turn(x: number, y: number, z: number): number[] {
  const [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [c * e, a * f + b * d * e, b * f - a * d * e, -c * f, a * e - b * d * f, b * e + a * d * f, d, -b * c, a * c];
}
const times = (a: number[], b: number[]) => {
  const product: number[] = [];
  for (let column = 0; column < 3; column++) {
    for (let row = 0; row < 3; row++) product.push(a[row]! * b[column * 3]! + a[row + 3]! * b[column * 3 + 1]! + a[row + 6]! * b[column * 3 + 2]!);
  }
  return product;
};
const smooth = (from: number, to: number, value: number) => {
  const part = clamp((value - from) / (to - from));
  return part * part * (3 - 2 * part);
};
const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, w: width, h: height };
};

export interface Beads {
  /** How many words the goal has, one bead each, and how many of them the visitor knows. */
  show(goal: number, known: number): void;
  /** Turns the globe as far as the pointer has moved. */
  spin(x: number, y: number): void;
  theme(theme: Theme): void;
  /** Colours a dimmed picture, starting from what was pressed. Null takes the colour away. */
  spread(picture: Element, from: Element | null): void;
  /** Pulls the line at a place counted from its middle, so far down. Null lets go of it. */
  pull(x: number, down: number | null): void;
  /** Call when the pictures on the page have changed. */
  refresh(): void;
  /** The bead of the globe at a point in the window, or -1. */
  at(x: number, y: number): number;
  stop(): void;
}

/** Null where the browser cannot draw it. Then the page shows its words as ordinary text. */
export function startBeads(canvas: HTMLCanvasElement, page: HTMLElement, count: number, source: DOMRect | null): Beads | null {
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return null;
  const gl = context;
  let shader: ReturnType<typeof program>;
  try {
    shader = program(gl);
  } catch {
    return null;
  }
  const { made, place } = shader;
  const still = calm();
  const [from, to, look] = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
  gl.useProgram(made);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);

  let [width, height, time, last, frame] = [0, 0, 0, 0, 0];
  let grow = still ? 1 : 0;
  let goal = 0;
  let lit = 0;
  /** The beads in the globe. The others stay hidden until the next picture. */
  let whole = count;
  /** How the visitor has turned the globe, and the speed it still has. */
  let turnedBy = turn(0, 0, 0);
  let [speedX, speedY, held] = [0, 0, 0];
  /** Where the line is pulled, how far it is from its place, its speed, and whether somebody holds it. */
  const bend = { x: 0, y: 0, speed: 0, held: false };
  let shapes: Shape[] = [];
  /** The picture the beads are leaving, whose points are in the buffers. */
  let loaded = -1;
  let colours = COLOURS.dark;
  let isDark = true;
  let [pointerX, pointerY, press, pressing] = [0, 0, 0, 0];
  /** The number of pixels goes down where the drawing is slow. */
  let [detail, pause] = [1, 0];
  let [rolling, rolled] = [false, 0];
  /** How far the globe had rolled in the last picture. Below the globe it counts as having rolled all the way, so that scrolling up and down there does not jolt the page. */
  let before = 1;
  const waves = new Map<Element, Vec>();

  const fibonacci = (i: number): Vec => {
    const z = 1 - (2 * (i + 0.5)) / whole;
    const r = Math.sqrt(1 - z * z);
    return [r * Math.cos(i * GOLDEN), r * Math.sin(i * GOLDEN), z];
  };
  const radius = ({ w, h }: Box) => Math.min(w, h) * 0.485;
  const globeTurn = () => times(turnedBy, times(turn(-0.5, 0.42, 0), turn(0, 0, still ? 0 : time * 0.05)));
  const roll = (x: number, y: number) => { turnedBy = times(turn(-y, x, 0), turnedBy); };

  /** Collects places for the beads. Those left over are hidden. The order is mixed, so that the beads travel in a crowd. */
  function draft() {
    const points = new Float32Array(count * 4);
    const sizes = new Float32Array(count);
    let used = 0;
    return {
      add(x: number, y: number, z: number, on: number, size: number) {
        if (used >= count) return;
        points.set([x, y, z, on], used * 4);
        sizes[used++] = size;
      },
      done(mix = true): Picture {
        if (!mix) return { points, sizes };
        const mixed = { points: new Float32Array(count * 4), sizes: new Float32Array(count) };
        for (let i = 0; i < count; i++) {
          const j = (i * MIX) % count;
          mixed.points.set(points.subarray(j * 4, j * 4 + 4), i * 4);
          mixed.sizes[i] = sizes[j]!;
        }
        return mixed;
      },
    };
  }

  function globe(box: Box): Picture {
    const beads = draft();
    const r = radius(box);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = fibonacci(i % whole);
      beads.add(x * r, y * r, z * r, 1, i < whole ? r * Math.min(0.15, 0.9 * Math.sqrt((4 * Math.PI) / whole)) : 0);
    }
    return beads.done(false);
  }

  /** Fills the letters with three layers of beads. */
  function text(words: string, { w, h }: Box): Picture {
    const beads = draft();
    const sheet = document.createElement("canvas");
    const pen = sheet.getContext("2d", { willReadFrequently: true })!;
    sheet.width = Math.max(1, Math.ceil(w));
    sheet.height = Math.max(1, Math.ceil(h));
    pen.font = `700 ${h}px ${FONT}`;
    pen.font = `700 ${h * Math.min(1, (w * 0.97) / pen.measureText(words).width)}px ${FONT}`;
    pen.textAlign = "center";
    const { actualBoundingBoxAscent: above, actualBoundingBoxDescent: below } = pen.measureText(words);
    pen.fillText(words, w / 2, h / 2 + (above - below) / 2);
    const { data } = pen.getImageData(0, 0, sheet.width, sheet.height);
    let area = 0;
    for (let i = 3; i < data.length; i += 16) area += data[i]! > 127 ? 4 : 0;
    const gap = Math.max(4, Math.sqrt((area * 3) / (count * 0.8)));
    for (let y = gap / 2, row = 0; y < h; y += gap * 0.88, row++) {
      for (let x = gap / 2 + (row % 2 ? gap / 2 : 0); x < w; x += gap) {
        if (data[(Math.floor(y) * sheet.width + Math.floor(x)) * 4 + 3]! <= 127) continue;
        for (let layer = -1; layer <= 1; layer++) beads.add(x - w / 2, y - h / 2, layer * gap, 1, gap * 1.16);
      }
    }
    return beads.done();
  }

  function line({ w, h }: Box): Picture {
    const beads = draft();
    const [size, r] = [h * 0.24, h * 0.36];
    const around = 11;
    for (let x = size / 2, column = 0; x < w - size / 2; x += size * 0.82, column++) {
      for (let k = 0; k < around; k++) {
        const angle = (k / around) * 2 * Math.PI + column * 0.3;
        beads.add(x - w / 2, r * Math.sin(angle), r * Math.cos(angle), 1, size);
      }
    }
    return beads.done();
  }

  const pictureOf = (element: HTMLElement, box: Box): Picture => {
    const { beads: kind, text: words } = element.dataset;
    return kind === "globe" ? globe(box) : kind === "line" ? line(box) : text(words!, box);
  };

  const send = (buffer: WebGLBuffer, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  };

  function layOut() {
    shapes = [...page.querySelectorAll<HTMLElement>("[data-beads]")].flatMap((element) => {
      const box = boxOf(element);
      if (!box.w || !box.h) return [];
      return [{ kind: element.dataset.beads!, element, picture: pictureOf(element, box) }];
    });
    loaded = -1;
  }

  function wave(shape: Shape): Vec {
    if (!("dim" in shape.element.dataset)) return [0, 0, 1e5];
    const kept = waves.get(shape.element);
    return kept ? [kept[0], kept[1] - scrollY, kept[2]] : [0, 0, 0];
  }

  /** The page jolts when the globe hits the edge. The beads follow by themselves, since they keep to the elements. */
  function shake() {
    play("thud");
    const steps = [0, 9, -6, 4, -2, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 2 : 0}px)` }));
    for (const part of page.querySelectorAll(":scope > section")) part.animate(steps, { duration: 340, easing: "ease-out" });
  }

  function draw() {
    if (!width || shapes.length < 2) return;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const boxes = shapes.map(({ element }) => boxOf(element));
    const narrow = width < 900;
    // On a phone the picture stands above its text, so the beads wait longer before they leave.
    const middle = height * (narrow ? 0.36 : 0.5);
    let at = 0;
    for (let i = 0; i < shapes.length - 1; i++) if (boxes[i]!.y <= middle) at = i;
    const [here, there] = [boxes[at]!, boxes[at + 1]!];
    const way = scrollY > 0 && scrollY > document.documentElement.scrollHeight - innerHeight - 60 ? 1 : clamp((middle - here.y) / Math.max(1, there.y - here.y));
    const [a, b] = [shapes[at]!, shapes[at + 1]!];
    const isGlobe = a.kind === "globe";
    const [leave, arrive] = narrow ? [isGlobe ? 0.3 : 0.62, 0.96] : [isGlobe ? 0.08 : 0.26, isGlobe ? 0.9 : 0.74];
    // The question stands above the line, so the beads have to be there earlier.
    const early = narrow && b.kind === "line" ? 0.76 : arrive;
    const part = clamp((way - leave) / (early - leave));
    // The globe uses the first part of the way to roll, whole, and the rest to become the next picture.
    const travel = isGlobe && !still ? smooth(0, 0.62, part) : 0;
    const morph = still ? Number(way > 0.5) : isGlobe ? smooth(0.56, 1, part) : smooth(0, 1, part);
    const small = isGlobe ? Math.min(1, (0.36 * Math.min(there.w, there.h)) / radius(here)) : 1;
    const swell = 1 + (small - 1) * travel;
    // It rolls faster and faster into the right edge of the window, is pressed together there and bounces back.
    const size = radius(here) * swell;
    const dent = travel > 0 && travel < 1 ? 0.2 * Math.exp(-(((travel - WALL) / 0.07) ** 2)) : 0;
    const wall = Math.max(here.x, width - size * (1 - dent));
    const x = travel < WALL ? here.x + (wall - here.x) * (travel / WALL) ** 2 : there.x + (wall - there.x) * (1 - (travel - WALL) / (1 - WALL)) ** 2;
    const centre: Vec = [x, here.y + (there.y - here.y) * travel, 0];
    const rollBy = (x - here.x) / (size || 1);
    if (isGlobe && !still && before < WALL && travel >= WALL && grow === 1) shake();
    before = isGlobe ? travel : 1;
    const tumble = narrow && isGlobe ? travel * 5 : 0;
    rolling = travel > 0;
    if (Math.abs(rollBy + tumble - rolled) > 0.16) {
      rolled = rollBy + tumble;
      if (travel > 0 && travel < 1) play("bead", swell);
    }
    if (loaded !== at) {
      loaded = at;
      send(from, a.picture.points);
      send(to, b.picture.points);
      const looks = new Float32Array(count * 2);
      for (let i = 0; i < count; i++) looks.set([a.picture.sizes[i]!, b.picture.sizes[i]!], i * 2);
      send(look, looks);
    }
    [from, to, look].forEach((buffer, i) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, i === 2 ? 2 : 4, gl.FLOAT, false, 0, 0);
    });
    const number = (name: string, value: number) => gl.uniform1f(place(name), value);
    const vector = (name: string, value: Vec) => gl.uniform3fv(place(name), value);
    const [leanX, leanY] = [press * (pointerX / width - 0.5) * 0.35, press * (pointerY / height - 0.5) * 0.25];
    const turned = ({ kind }: Shape) => (kind === "globe" ? times([1 - dent, 0, 0, 0, 1 + dent * 0.6, 0, 0, 0, 1], times(turn(-tumble, 0, rollBy), globeTurn())) : kind === "line" ? turn(0, 0, 0) : turn(-leanY * 0.7, still ? 0 : Math.sin(time * 0.5) * 0.1 + leanX, 0));
    gl.uniform2f(place("view"), width, height);
    // A held line stays whole under the pointer.
    vector("pointer", [pointerX, pointerY, bend.held ? 0 : press]);
    vector("centreFrom", centre);
    number("swell", swell);
    vector("centreTo", [there.x, there.y, 0]);
    const bendOf = ({ kind }: Shape, { w }: Box): Vec => (kind === "line" ? [bend.x, bend.y, w / 2] : [0, 0, 0]);
    vector("bendFrom", bendOf(a, here));
    vector("bendTo", bendOf(b, there));
    vector("waveFrom", wave(a));
    vector("waveTo", wave(b));
    gl.uniformMatrix3fv(place("turnFrom"), false, turned(a));
    gl.uniformMatrix3fv(place("turnTo"), false, turned(b));
    vector("hot", rgb(colours.hot));
    vector("cold", rgb(colours.cold));
    vector("mine", rgb(colours.own));
    vector("ground", rgb(colours.ground));
    number("dark", Number(isDark));
    number("lit", lit);
    number("globe", Number(isGlobe));
    number("morph", morph);
    // On a phone the beads pass behind the text, so they are faint on the way.
    number("veil", narrow && !still ? 1 - (isGlobe ? 0.72 : 0.82) * smooth(0, isGlobe ? 0.12 : 0.3, part) * (1 - smooth(0.7, 1, part)) : 1);
    number("grow", 1 - (1 - grow) ** 3);
    number("raw", grow);
    number("burst", Number(source !== null));
    if (source) gl.uniform4f(place("source"), source.left + source.width / 2, source.top + source.height / 2, source.width, source.height);
    number("dpr", canvas.width / width);
    number("fog", (isGlobe ? 1 - morph : 0) * (source ? smooth(0.4, 1, grow) : 1));
    number("far", Math.min(260, here.h * 0.5) * swell);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function size() {
    const ratio = Math.min(width < 900 ? 1.75 : 1.5, devicePixelRatio || 1) * detail;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  function fit() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    size();
    layOut();
    if (still) draw();
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const passed = now - last;
    const step = Math.min(60, passed);
    last = now;
    time += step / 1000;
    if (passed < 400) pause = pause * 0.95 + passed * 0.05;
    if (pause > 27 && detail > 0.55 && time > 1.5) {
      detail *= 0.8;
      pause = 16;
      size();
    }
    grow = Math.min(1, grow + step / (source ? 2300 : 1500));
    lit += (goal - lit) * (1 - Math.exp(-step / 130));
    if (now - held > 40 && Math.abs(speedX) + Math.abs(speedY) > 0.0002) {
      roll(speedX, speedY);
      speedX *= 0.95;
      speedY *= 0.95;
    }
    if (!bend.held && (bend.y || bend.speed)) {
      // A spring, in short steps so that it stays steady on a slow screen.
      for (let left = step; left > 0; left -= 4) {
        bend.speed += (-bend.y * 900 - bend.speed * 5.5) * 0.004;
        bend.y += bend.speed * 0.004;
      }
      if (Math.abs(bend.y) < 0.2 && Math.abs(bend.speed) < 5) bend.y = bend.speed = 0;
    }
    press += (pressing - press) * 0.08;
    for (const kept of waves.values()) kept[2] = Math.min(4000, kept[2] + Math.max(9, kept[2] * 0.045));
    draw();
  }

  const onMove = ({ pointerType, clientX, clientY }: PointerEvent) => {
    if (pointerType === "touch") return;
    [pointerX, pointerY, pressing] = [clientX, clientY, 1];
  };
  const onLeave = () => { pressing = 0; };
  addEventListener("pointermove", onMove);
  document.documentElement.addEventListener("pointerleave", onLeave);
  if (still) addEventListener("scroll", draw, { passive: true });
  const resized = new ResizeObserver(fit);
  resized.observe(page);
  resized.observe(canvas);
  // The letters are measured again once their typeface is here.
  let here = true;
  void document.fonts.load(`700 40px ${FONT}`).then(() => here && fit());
  if (!still) frame = requestAnimationFrame((now) => { last = now; tick(now); });

  return {
    show(next, known) {
      goal = known;
      if (next !== whole) {
        whole = next;
        layOut();
      }
      if (still) {
        lit = goal;
        draw();
      }
    },
    spin(x, y) {
      const r = radius(boxOf(shapes[0]?.element ?? canvas)) || 1;
      [speedX, speedY, held] = [x / r, y / r, performance.now()];
      roll(speedX, speedY);
      if (still) draw();
    },
    theme(next) {
      colours = COLOURS[next];
      isDark = next === "dark";
      if (still) draw();
    },
    spread(picture, pressed) {
      if (!pressed) return void waves.delete(picture);
      const { x, y } = boxOf(pressed);
      waves.set(picture, [x, y + scrollY, still ? 4000 : 1]);
      if (still) draw();
    },
    pull(x, down) {
      bend.held = down !== null;
      if (down !== null) Object.assign(bend, { x, y: down, speed: 0 });
      else if (still) bend.y = 0;
      if (still) draw();
    },
    refresh: fit,
    at(x, y) {
      const first = shapes[0];
      if (first?.kind !== "globe" || rolling) return -1;
      const box = boxOf(first.element);
      const m = globeTurn();
      const r = radius(box);
      let [best, nearest] = [-1, 400];
      for (let i = 0; i < whole; i++) {
        const [a, b, c] = fibonacci(i);
        const depth = (m[2]! * a + m[5]! * b + m[8]! * c) * r;
        if (depth < 0) continue;
        const scale = 1 / (1 - depth / EYE);
        const dx = ((m[0]! * a + m[3]! * b + m[6]! * c) * r + box.x - width / 2) * scale + width / 2 - x;
        const dy = ((m[1]! * a + m[4]! * b + m[7]! * c) * r + box.y - height / 2) * scale + height / 2 - y;
        const away = dx * dx + dy * dy;
        if (away < nearest) [best, nearest] = [i, away];
      }
      return best;
    },
    stop() {
      here = false;
      cancelAnimationFrame(frame);
      resized.disconnect();
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", draw);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      for (const buffer of [from, to, look]) gl.deleteBuffer(buffer);
      gl.deleteProgram(made);
    },
  };
}
