// Loaded as a script inside QuickJS. Only drawing commands leave the guest.
declare const seed: number, Properties: any;
type Point = [number, number];
const W = 250,
  H = 122,
  ink = "black",
  paper = "white",
  PI = Math.PI,
  TAU = 2 * PI;
let state = seed;
function rand(a = 0, b = 1) {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return a + ((b - a) * state) / 4294967296;
}
Math.random = () => rand();
function noise(x: number, y = 0) {
  const i = Math.floor(x),
    j = Math.floor(y),
    u = x - i,
    v = y - j;
  const n = (a: number, b: number) => {
    let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ seed;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (
    (1 - v) * ((1 - u) * n(i, j) + u * n(i + 1, j)) +
    v * ((1 - u) * n(i, j + 1) + u * n(i + 1, j + 1))
  );
}
const ops: any[] = [];
function path(d: string, fill = ink, stroke = "none", width = 1) {
  ops.push(["p", d, fill, stroke, width]);
}
function draw(d: string, w = 1, c = ink) {
  path(d, "none", c, w);
}
function rect(x: number, y: number, w: number, h: number, c = ink) {
  path("M" + x + " " + y + "h" + w + "v" + h + "h" + -w + "Z", c);
}
function pixel(x: number, y: number, c = ink) {
  rect(x, y, 1, 1, c);
}
function line(x: number, y: number, a: number, b: number, w = 1, c = ink) {
  draw("M" + x + " " + y + "L" + a + " " + b, w, c);
}
function ellipse(x: number, y: number, a: number, b: number, c = ink) {
  path(
    "M" +
      (x - a) +
      " " +
      y +
      "a" +
      [a, b, 0, 1, 0, 2 * a, 0] +
      "a" +
      [a, b, 0, 1, 0, -2 * a, 0] +
      "Z",
    c,
  );
}
function circle(x: number, y: number, r: number, c = ink) {
  ellipse(x, y, r, r, c);
}
function arc(
  x: number,
  y: number,
  r: number,
  a: number,
  b: number,
  w = 1,
  c = ink,
) {
  draw(
    "M" +
      [x + r * Math.cos(a), y + r * Math.sin(a)] +
      "A" +
      [
        r,
        r,
        0,
        +(Math.abs(b - a) > PI),
        +(b > a),
        x + r * Math.cos(b),
        y + r * Math.sin(b),
      ],
    w,
    c,
  );
}
function polygon(p: Point[], c = ink) {
  path("M" + p.join("L") + "Z", c);
}
function polyline(p: Point[], w = 1, c = ink) {
  draw("M" + p.join("L"), w, c);
}
function sample(d: string, n: number): Point[] {
  const p = new Properties(d);
  return Array.from({ length: n }, (_, i) => {
    const { x, y } = p.getPointAtLength((p.getTotalLength() * i) / (n - 1));
    return [x, y];
  });
}
function group(t: string, fn: () => void) {
  ops.push(["g", t]);
  fn();
  ops.push(["end"]);
}
function layer(fn: () => void) {
  group("", fn);
}
function translate(x: number, y: number, f: () => void) {
  group("translate(" + x + " " + y + ")", f);
}
function rotate(deg: number, x: number, y: number, f: () => void) {
  group("rotate(" + [deg, x, y] + ")", f);
}
function scale(k: number, f: () => void) {
  group("scale(" + k + ")", f);
}
function clip(d: string, f: () => void) {
  ops.push(["clip", d]);
  f();
  ops.push(["end"]);
}
function mask(d: string, f: () => void) {
  ops.push(["cut", d]);
  f();
  ops.push(["end"]);
}
function repeat(n: number, f: (i: number) => void) {
  for (let i = 0; i < n; i++) f(i);
}
function grid(step: number, f: (x: number, y: number) => void) {
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) f(x, y);
}
function hatch(step = 4, deg = 30, w = 1, c = ink) {
  rotate(deg, W / 2, H / 2, () => {
    for (let y = -100; y < 230; y += step) line(-100, y, 350, y, w, c);
  });
}
function crosshatch(step = 5, deg = 35, w = 1, c = ink) {
  hatch(step, deg, w, c);
  hatch(step, -deg, w, c);
}
function stipple(n = 500, r = 0.6, c = ink) {
  repeat(n, () => circle(rand(0, W), rand(0, H), rand(0.45, 1.25) * r, c));
}
function halftone(
  step: number,
  tone: (x: number, y: number) => number,
  c = ink,
) {
  grid(step, (x, y) => circle(x, y, step * 0.55 * Math.sqrt(tone(x, y)), c));
}
function dither(tone: (x: number, y: number) => number, step = 2, c = ink) {
  grid(step, (x, y) => {
    if (
      tone(x, y) * 16 >
      [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][
        ((x / step) % 4) + 4 * ((y / step) % 4)
      ] +
        0.5
    )
      rect(x, y, step, step, c);
  });
}
function rough(d: string, n = 80, j = 0.5): Point[] {
  return sample(d, n).map(([x, y]) => [x + rand(-j, j), y + rand(-j, j)]);
}
function bleed(d: string, r = 0.6, c = ink) {
  path(d, c, c, r);
  for (const [x, y] of sample(d, 120)) circle(x, y, rand(0.1, r), c);
}
function brush(d: string, w = 4, c = ink) {
  const p = rough(d, 80, 0.22);
  for (let i = 1; i < p.length; i++)
    polyline([p[i - 1], p[i]], w * Math.sin((PI * i) / 80) ** 0.65, c);
}
function flow(
  x: number,
  y: number,
  n: number,
  s: number,
  angle: (x: number, y: number) => number,
): Point[] {
  const p: Point[] = [[x, y]];
  repeat(n, () => {
    const a = angle(x, y);
    x += s * Math.cos(a);
    y += s * Math.sin(a);
    p.push([x, y]);
  });
  return p;
}
function contours(n: number, f: (i: number) => Point[], w = 1, c = ink) {
  repeat(n, (i) => polyline(f(i), w, c));
}
function woodgrain(step = 4, c = ink) {
  contours(
    Math.ceil(140 / step),
    (i) =>
      Array.from({ length: 65 }, (_, j) => [
        j * 4,
        i * step - 8 + 10 * noise(j / 8, i / 5),
      ]),
    0.8,
    c,
  );
}
const carve = (d: string) => path(d, paper),
  engrave = (d: string, w = 1) => draw(d, w, paper);
