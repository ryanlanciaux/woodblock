import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { PNG } from "pngjs";
import { pack, render } from "../src/render.ts";
process.env.WOODBLOCK_HOME = fs.mkdtempSync(os.tmpdir() + "/press test ");
const { file, archive, editions, proof, read, load } =
  await import("../src/store.ts");
const { generate } = await import("../src/artist.ts");
const { publish } = await import("../src/gallery.ts");
const { tag } = await import("../src/device.ts");
const source =
  'Effect.runSync(Effect.sync(()=>{rect(10,10,60,60);stipple(12);engrave("M10 10L60 60",3)}))';
const data = {
  source,
  title: "Test <print>",
  commentary: "An exercise",
  seed: 8,
  collection: "Trials",
  inspiration: "Paper",
  tags: ["test"],
  techniques: ["line"],
  journal: "test lesson",
  technique: "",
  critique: "Visible thin diagonal cut through the dark square on both proofs.",
  decision: "draft" as const,
};
test("row order, padding, black bit, IEEE CRC", () => {
  const p = new PNG({ width: 250, height: 122 });
  p.data.fill(255);
  for (const x of [0, 7, 8, 249, 250, 30499]) p.data[x * 4] = 0;
  const b = pack(p);
  assert.equal(b.length, 3904);
  assert.deepEqual(
    [b[0], b[1], b[31], b[32], b[3903]],
    [129, 128, 64, 128, 64],
  );
  assert.equal(tag(Buffer.from("123456789")), "cbf43926");
  assert.throws(() => pack(new PNG({ width: 212, height: 104 })));
});
test("determinism and distinct vector and device exports", () => {
  const a = render(source, 8);
  assert.deepEqual(a, render(source, 8));
  assert.notDeepEqual(a["display.bin"], render(source, 9)["display.bin"]);
  assert.equal(PNG.sync.read(a["artwork.png"]).width, 3000);
  assert.deepEqual(pack(PNG.sync.read(a["display.png"])), a["display.bin"]);
});
test("reject host access, malformed SVG and runaway guest", () => {
  for (const s of [
    "process.exit()",
    'require("fs")',
    'path("<image/>")',
    "while(true){}",
    "rect(0,0,W,H)",
  ])
    assert.throws(() => render(s, 0));
});
test("refuse data under repository even before creation", () => {
  const r = spawnSync(process.execPath, ["src/cli.ts", "archive", "list"], {
    env: { ...process.env, WOODBLOCK_HOME: "./misplaced" },
  });
  assert.match(r.stderr.toString(), /outside Git/);
  assert.equal(fs.existsSync("misplaced"), false);
});
test("critique receives both proofs, rejection cannot publish, archive survives failed replacement", async () => {
  let i = 0;
  const id = generate(false, "2020-05-01", (_, images) => {
    if (i++)
      assert.deepEqual(
        images.map((n) => n.split("/").pop()),
        ["artwork.png", "display.png"],
      );
    return {
      result: { ...data, decision: i === 1 ? "draft" : "accept" },
      model: "fixture",
    };
  });
  assert.equal(i, 2);
  assert.equal(editions().length, 1);
  assert.throws(() =>
    generate(false, "", () => ({
      result: { ...data, decision: "reject" },
      model: "test",
    })),
  );
  assert.throws(
    () => archive(proof(render(source, 8), source), data, "test", "fixture"),
    /Duplicate/,
  );
  await publish();
  const page = read("gallery/" + id + ".html");
  for (const html of [read("gallery/index.html"), page]) {
    const feature = html.match(
      /<section class="feature">(.*?)<\/section>/s,
    )?.[1];
    assert.ok(feature);
    assert.match(feature, /<img /);
    assert.equal(feature.replace(/<[^>]+>/g, ""), "Test &lt;print&gt;");
  }
  assert.equal(load("state/gallery.json").count, 1);
  assert.equal(read("gallery/index.html").includes(file("")), false);
  assert.equal(fs.existsSync(file("gallery/artist")), false);
  fs.writeFileSync(file("editions/" + id + "/artwork.ts"), "damage");
  await assert.rejects(publish(), /Checksum/);
  assert.equal(read("gallery/" + id + ".html"), page);
  assert.equal(editions().length, 1);
});
test.after(() =>
  fs.rmSync(process.env.WOODBLOCK_HOME!, { recursive: true, force: true }),
);
