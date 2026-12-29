import { buildSync } from "esbuild";
import { getQuickJS } from "quickjs-emscripten";
import { Resvg } from "@resvg/resvg-js";
import { PNG } from "pngjs";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { pack } from "./render.ts";
const { source, seed } = JSON.parse(readFileSync(0, "utf8"));
const q = (await getQuickJS()).newContext();
q.runtime.setMemoryLimit(32 * 1024 * 1024);
q.runtime.setMaxStackSize(512 * 1024);
const end = Date.now() + 3000;
q.runtime.setInterruptHandler(() => Date.now() > end);
const sdk = readFileSync(import.meta.dirname + "/sdk.ts", "utf8");
const props = readFileSync(
  new URL("./main.cjs", import.meta.resolve("svg-path-properties")),
  "utf8",
);
const bundle = buildSync({
  entryPoints: [import.meta.dirname + "/effects.ts"],
  bundle: true,
  minify: true,
  write: false,
  globalName: "Effect",
  platform: "browser",
}).outputFiles[0].text;
const code =
  bundle +
  ";const module={exports:{}};\n" +
  props +
  "\n;const Properties=module.exports.svgPathProperties;const seed=" +
  seed +
  ";globalThis.Date=undefined;\n" +
  stripTypeScriptTypes(sdk) +
  "\n;(()=>{\n" +
  stripTypeScriptTypes(source) +
  "\n})();JSON.stringify(ops)";
const result = q.evalCode(code);
if (result.error) throw Error(q.dump(result.error)?.message || "Guest failed");
const raw = q.getString(result.value);
result.value.dispose();
q.dispose();
if (raw.length > 1800000) throw Error("Too much ink");
const ops = JSON.parse(raw);
if (!Array.isArray(ops) || ops.length > 32000)
  throw Error("Invalid command count");
let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="3000" height="1464" viewBox="0 0 250 122" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd"><rect width="250" height="122" fill="white"/>',
  depth = 0,
  id = 0;
const colors = ["black", "white", "none"];
for (const [op, d, f, s, w] of ops) {
  if (op === "end") {
    if (--depth < 0) throw Error("Unbalanced");
    svg += "</g>";
    continue;
  }
  if (typeof d !== "string" || d.length > 100000)
    throw Error("Invalid geometry");
  if (op === "g") {
    if (
      !/^(?:(?:rotate|scale|translate|matrix|skewX|skewY)\([0-9eE+., \-]+\)\s*)*$/.test(
        d,
      )
    )
      throw Error("Bad transform");
    svg += '<g transform="' + (d || "scale(1)") + '">';
  } else {
    if (!/^[MmLlHhVvCcSsQqTtAaZz0-9Ee+.,\s-]+$/.test(d))
      throw Error("Bad path " + d.slice(0, 80));
    if (
      op === "p" &&
      colors.includes(f) &&
      colors.includes(s) &&
      Number.isFinite(w) &&
      w >= 0 &&
      w <= 500
    ) {
      svg +=
        '<path d="' +
        d +
        '" fill="' +
        f +
        '" stroke="' +
        s +
        '" stroke-width="' +
        w +
        '"/>';
      continue;
    }
    if (op !== "cut" && op !== "clip") throw Error("Invalid operation");
    const tag = "m" + ++id;
    svg +=
      '<mask maskUnits="userSpaceOnUse" x="-500" y="-500" width="1250" height="1122" id="' +
      tag +
      '">' +
      (op === "cut"
        ? '<rect x="-500" y="-500" width="1250" height="1122" fill="white"/>'
        : "") +
      '<path fill="' +
      (op === "cut" ? "black" : "white") +
      '" d="' +
      d +
      '"/></mask><g mask="url(#' +
      tag +
      ')">';
  }
  if (++depth > 16 || id > 120) throw Error("Layer limit");
}
if (depth) throw Error("Unbalanced");
svg += "</svg>";
const raster = (width: number) =>
  new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng();
const p = PNG.sync.read(raster(250)),
  bin = pack(p);
const black = Array.from(p.data).filter((v, i) => i % 4 === 0 && !v).length;
if (black < 20 || black > 30480) throw Error("Empty proof");
const files = {
  "artwork.svg": Buffer.from(svg),
  "artwork.png": raster(3000),
  "display.png": PNG.sync.write(p, { colorType: 0 }),
  "display.bin": bin,
};
process.stdout.write(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(files).map(([k, v]) => [k, v.toString("base64")]),
    ),
  ),
);
