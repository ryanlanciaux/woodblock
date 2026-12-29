import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { z } from "zod";
process.umask(0o077);
export const root = path.dirname(import.meta.dirname),
  home = os.homedir();
const wanted = path.resolve(
  process.env.SMALLPRESS_HOME ||
    home + "/Library/Application Support/SmallPress",
);
let parent = wanted;
while (!fs.existsSync(parent)) parent = path.dirname(parent);
export const base = path.resolve(
  fs.realpathSync(parent),
  path.relative(parent, wanted),
);
for (let d = base; d != "/"; d = path.dirname(d))
  if (d === root || fs.existsSync(d + "/.git"))
    throw Error("Use a dedicated data directory outside Git");
export const file = (name: string) => path.join(base, name);
export const read = (name: string) => fs.readFileSync(file(name), "utf8");
export const load = (name: string) =>
  fs.existsSync(file(name)) ? JSON.parse(read(name)) : null;
export function save(name: string, value: string | Buffer | object) {
  const tmp = file(name + "." + randomUUID());
  fs.writeFileSync(
    tmp,
    typeof value === "string" || Buffer.isBuffer(value)
      ? value
      : JSON.stringify(value, null, 2),
  );
  fs.renameSync(tmp, file(name));
}
for (const name of [
  "config",
  "editions",
  "state",
  "tmp",
  "logs",
  "backups",
  "artist",
  "artist/techniques",
  "artist/collections",
  "artist/experiments",
  "artist/sketches",
  "sites",
]) {
  fs.mkdirSync(file(name), { recursive: true });
  if (fs.realpathSync(file(name)) !== file(name))
    throw Error("Unexpected storage link");
}
export const config = z
  .object({
    model: z.string().optional(),
    codex: z.string().default("codex"),
    port: z.string().optional(),
    minutes: z.number().int().min(1).max(25).default(18),
    iterations: z.number().int().min(1).max(5).default(3),
  })
  .parse(load("config/studio.json") || {});
export const hash = (v: string | Buffer) =>
  createHash("sha256").update(v).digest("hex");
export function log(...args: unknown[]) {
  const line = new Date().toISOString() + " " + args.join(" ");
  console.log(line);
  fs.appendFileSync(file("logs/studio.log"), line + "\n");
}
export const today = () => new Date().toLocaleDateString("sv-SE");
const text = z.string().trim().min(1).max(1200);
export function checkPublic(value: string) {
  if (
    /(?:\/(?:home|Users|private|tmp|var)\/|[A-Za-z]:\\Users\\|sk-[a-zA-Z0-9_-]{20}|PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{20}|file:\/\/)/i.test(
      value,
    )
  )
    throw Error("Possible private data in public edition");
}
export const description = z.object({
  title: text.max(85),
  commentary: text,
  inspiration: text,
  tags: z.array(text.max(50)).min(1).max(10),
  collection: z.string().max(80),
  techniques: z.array(text.max(80)).min(1).max(12),
  seed: z.number().int().nonnegative().max(4294967295),
});
export type Info = z.infer<typeof description>;
const digest = z.string().regex(/^[0-9a-f]{64}$/);
export const metadata = description.extend({
  id: z.string().regex(/^\d{4,}-[a-z0-9-]+$/),
  number: z.number().int().positive(),
  created: z.iso.datetime(),
  day: z.iso.date(),
  daily: z.union([z.literal(""), z.iso.date()]),
  agent: text,
  model: text,
  checksums: z.record(
    z.enum([
      "artwork.ts",
      "artwork.svg",
      "artwork.png",
      "display.png",
      "display.bin",
    ]),
    digest,
  ),
  display: z.tuple([z.literal(250), z.literal(122)]),
  print: z.tuple([z.literal(3000), z.literal(1464)]),
  sdk: text,
  commit: z.string().regex(/^[a-f0-9]{40,64}$/),
  node: text,
  lock: digest,
});
export type Entry = z.infer<typeof metadata>;
export function editions() {
  return fs
    .readdirSync(file("editions"))
    .filter((n) => /^\d{4,}-[a-z0-9-]+$/.test(n))
    .map((id) =>
      metadata.parse({ ...load("editions/" + id + "/metadata.json"), id }),
    )
    .sort((a, b) => b.number - a.number);
}
export function proof(files: Record<string, Buffer>, source: string) {
  const dir = "artist/sketches/" + randomUUID();
  fs.mkdirSync(file(dir));
  save(dir + "/artwork.ts", source);
  for (const [k, v] of Object.entries(files)) save(dir + "/" + k, v);
  log("Rendered", dir);
  return dir;
}
export function archive(
  dir: string,
  info: Info,
  agent: string,
  model: string,
  daily = "",
  lesson = "",
) {
  checkPublic(read(dir + "/artwork.ts"));
  checkPublic(JSON.stringify(info));
  const all = editions(),
    number = (all[0]?.number || 0) + 1;
  const id =
    String(number).padStart(4, "0") +
    "-" +
    (info.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "print");
  const checksums = Object.fromEntries(
    [
      "artwork.ts",
      "artwork.svg",
      "artwork.png",
      "display.png",
      "display.bin",
    ].map((n) => [n, hash(fs.readFileSync(file(dir + "/" + n)))]),
  );
  if (all.some((e) => e.checksums["display.bin"] === checksums["display.bin"]))
    throw Error("Duplicate impression");
  const meta = metadata.parse({
    ...info,
    number,
    id,
    created: new Date().toISOString(),
    day: today(),
    daily,
    agent,
    model,
    checksums,
    display: [250, 122],
    print: [3000, 1464],
    sdk: "1.0",
    commit: execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: root,
      encoding: "utf8",
    }).trim(),
    node: process.version,
    lock: hash(fs.readFileSync(root + "/pnpm-lock.yaml")),
  });
  const stage = "tmp/" + randomUUID();
  fs.mkdirSync(file(stage));
  for (const n of Object.keys(checksums))
    fs.copyFileSync(file(dir + "/" + n), file(stage + "/" + n));
  save(stage + "/metadata.json", meta);
  fs.renameSync(file(stage), file("editions/" + id));
  log("Archived", id);
  save("state/latest.json", { id });
  fs.appendFileSync(
    file("artist/journal.md"),
    "\n## " +
      meta.day +
      " · " +
      id +
      "\n" +
      info.commentary +
      "\n" +
      lesson +
      "\n",
  );
  return meta;
}
