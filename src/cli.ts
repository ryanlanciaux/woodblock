import fs from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import {
  base,
  home,
  root,
  config,
  file,
  load,
  read,
  save,
  log,
  today,
  editions,
  proof,
} from "./store.ts";
import { display, exchange, discover } from "./device.ts";
import { generate } from "./artist.ts";
import { schedule } from "./schedule.ts";
import { render } from "./render.ts";
import { diagnostic } from "./testframe.ts";
import { serve, publish } from "./gallery.ts";
const [command = "status", action = "", value = ""] = process.argv.slice(2);
const pio = home + "/.local/share/smallpress-pio/bin/pio";
const run = (cmd: string, args: string[]) =>
  execFileSync(cmd, args, { stdio: "inherit" });
function lock() {
  const fd = fs.openSync(file("state/lock"), "a");
  if (
    spawnSync(
      "/usr/bin/flock",
      command === "daily" ? ["-w", "65", "3"] : ["-n", "3"],
      { stdio: ["ignore", "ignore", "ignore", fd] },
    ).status !== 0
  ) {
    if (command === "reconcile") process.exit(0);
    throw Error("Press occupied");
  }
}
async function reconcile() {
  const latest = editions()[0];
  if (!latest) return;
  let galleryError;
  try {
    if (
      load("state/gallery.json")?.id !== latest.id ||
      !fs.existsSync(file("gallery/index.html"))
    )
      await publish();
  } catch (error) {
    galleryError = error;
    log("Gallery pending", error);
  }
  if (load("state/latest.json")?.id !== latest.id)
    save("state/latest.json", { id: latest.id });
  const chosen = load("state/selection.json");
  const id = chosen?.when === latest.id ? chosen.id : latest.id;
  try {
    await display(id);
  } catch (e) {
    log("Display pending", id, e);
  }
  if (galleryError) throw galleryError;
}
async function main() {
  if (command === "schedule") return schedule(action);
  if (command === "gallery" && action === "serve") return serve();
  if (command === "logs") return run("tail", ["-60", file("logs/studio.log")]);
  if (command === "status" || command === "doctor") {
    console.log({
      base,
      latest: editions()[0]?.id,
      gallery: load("state/gallery.json"),
      display: load("state/display.json"),
    });
    schedule("status");
    if (command === "doctor") {
      const checks: Record<string, () => unknown> = {
        node: () => process.version,
        pnpm: () => execFileSync("pnpm", ["-v"], { encoding: "utf8" }).trim(),
        codex: () => run(config.codex, ["--version"]),
        auth: () => run(config.codex, ["login", "status"]),
        storage: () => fs.accessSync(base, fs.constants.W_OK),
        renderer: () => render(diagnostic, 0)["display.bin"].length,
        firmware: exchange,
        gallery: async () => {
          if (!(await fetch("http://127.0.0.1:5178/")).ok)
            throw Error("Unavailable");
        },
      };
      for (const [key, check] of Object.entries(checks))
        try {
          console.log(key, (await check()) ?? "OK");
        } catch (e) {
          console.error(key, String(e));
          process.exitCode = 1;
        }
    }
    return;
  }
  if (command === "archive" && action === "list")
    return editions().forEach((e) => console.log(e.day, e.id));
  lock();
  switch (command) {
    case "reconcile":
      return reconcile();
    case "daily":
      if (editions().some((e) => e.daily === today()))
        log("Already printed", today());
      else generate(false, today());
      return reconcile();
    case "generate":
      if (action && action !== "--preview") throw Error("generate [--preview]");
      console.log(generate(!!action));
      if (!action) await reconcile();
      return;
    case "render": {
      const source = fs.readFileSync(action, "utf8");
      console.log(file(proof(render(source, Number(value || 1)), source)));
      return;
    }
    case "device":
      if (action === "info") return console.log(await exchange());
      if (action === "test")
        return console.log(
          await display("", render(diagnostic, 0)["display.bin"]),
        );
      if (action === "sync") {
        save("state/selection.json", {});
        return console.log(await display());
      }
      if (action === "flash" && ["paper", "newer"].includes(value))
        return run(pio, [
          "run",
          "-d",
          root + "/firmware",
          "-e",
          value,
          "-t",
          "upload",
          "--upload-port",
          await discover(),
        ]);
      throw Error("device info | test | sync | flash newer | flash paper");
    case "display": {
      const latest = editions()[0]?.id,
        id = action === "latest" ? latest : action;
      if (!editions().some((e) => e.id === id)) throw Error("Unknown edition");
      save("state/selection.json", { id, when: latest });
      return console.log(await display(id));
    }
    case "gallery":
      if (action === "export") {
        await publish();
        return console.log(file("gallery"));
      }
      break;
    case "archive":
      if (action === "backup") {
        const name = file("backups/collection-" + Date.now() + ".tar.gz");
        run("tar", [
          "-czf",
          name + ".partial",
          "-C",
          base,
          "editions",
          "artist",
          "state",
          "config",
        ]);
        fs.renameSync(name + ".partial", name);
        return console.log(name);
      }
  }
  throw Error(
    "Use doctor, status, generate, render, archive, device, display, gallery, schedule or logs",
  );
}
main().catch((e) => {
  log("Failed", e);
  process.exitCode = 1;
});
