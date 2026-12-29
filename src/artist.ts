import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { z } from "zod";
import {
  root,
  file,
  save,
  read,
  editions,
  config,
  archive,
  description,
  proof,
  log,
} from "./store.ts";
import { render } from "./render.ts";

const reply = description.extend({
  source: z.string().max(40000),
  journal: z.string().max(1600),
  technique: z.string().max(3000),
  decision: z.enum(["draft", "revise", "accept", "reject"]),
  critique: z.string().max(1800),
});
type Reply = z.infer<typeof reply>;
export type Agent = (
  prompt: string,
  images: string[],
  deadline: number,
) => { result: Reply; model: string };
export const codex: Agent = (prompt, images, deadline) => {
  const key = "tmp/" + randomUUID(),
    schema = file(key + ".schema"),
    out = file(key + ".json");
  const spec = z.toJSONSchema(reply) as any;
  delete spec.$schema;
  save(key + ".schema", spec);
  const remaining = deadline - Date.now();
  if (remaining < 1000) throw Error("Session expired");
  const args = [
    "exec",
    "--ephemeral",
    "--ignore-user-config",
    "--skip-git-repo-check",
    "--sandbox",
    "read-only",
    "--disable",
    "shell_tool",
    "--disable",
    "apps",
    "--disable",
    "multi_agent",
    "-c",
    'approval_policy="never"',
    "-c",
    'model_reasoning_effort="medium"',
    "--output-schema",
    schema,
    "-o",
    out,
    ...(config.model ? ["-m", config.model] : []),
    ...images.flatMap((i) => ["-i", file(i)]),
    "-",
  ];
  const r = spawnSync(config.codex, args, {
    cwd: file("artist"),
    input: prompt,
    encoding: "utf8",
    maxBuffer: 1000000,
    timeout: remaining,
    killSignal: "SIGKILL",
    env: {
      HOME: process.env.HOME,
      PATH: process.env.PATH,
      LANG: "C.UTF-8",
      CODEX_HOME: process.env.CODEX_HOME,
    },
  });
  save(key + ".log", String(r.stderr));
  if (r.status !== 0)
    throw Error(
      "Artist failed " + key + " " + (r.error || r.stderr?.slice(-450)),
    );
  return {
    result: reply.parse(JSON.parse(fs.readFileSync(out, "utf8"))),
    model: r.stderr.match(/^model: (.+)$/m)?.[1] || config.model || "default",
  };
};
export function generate(preview = false, daily = "", ask: Agent = codex) {
  const deadline = Date.now() + config.minutes * 60000;
  const past = editions().slice(0, 5);
  const docs = ["MANIFESTO.md", "AGENT.md", "SDK_GUIDE.md"]
    .map((n) => fs.readFileSync(root + "/artist/" + n, "utf8"))
    .join("\n");
  const memory = ["journal.md", "techniques", "collections", "experiments"]
    .map((n) => {
      if (n === "journal.md")
        return fs.existsSync(file("artist/" + n))
          ? read("artist/" + n).slice(-4500)
          : "";
      return fs
        .readdirSync(file("artist/" + n), { withFileTypes: true })
        .filter((e) => e.isFile() && /\.(ts|md)$/.test(e.name))
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(-4)
        .map((e) => read("artist/" + n + "/" + e.name).slice(-1800))
        .join("\n");
    })
    .join("\n");
  const context =
    docs +
    "\nMemory:\n" +
    memory +
    "\nRecent: " +
    past.map((e) => e.title + " " + e.tags).join(" / ");
  log("Starting artist", daily || "manual");
  let { result, model } = ask(
    context +
      "\nRecent device proofs attached if available. Create one new work. decision=draft. Return full source. Use empty strings where inapplicable.",
    past.slice(0, 3).map((e) => "editions/" + e.id + "/display.png"),
    deadline,
  );
  for (let i = 0; i < config.iterations; i++) {
    if (Date.now() > deadline || result.decision === "reject")
      throw Error("Artist stopped");
    let dir: string;
    try {
      if (!result.source.includes("Effect.runSync"))
        throw Error("Compose with Effect.runSync");
      dir = proof(render(result.source, result.seed), result.source);
    } catch (e) {
      if (i + 1 === config.iterations) throw e;
      log("Repairing sketch", String(e).slice(-250));
      result = ask(
        context +
          "\nRepair draft and return full source. " +
          String(e).slice(-850) +
          "\n" +
          JSON.stringify(result),
        [],
        deadline,
      ).result;
      continue;
    }
    save(dir + "/draft.json", result);
    const review = ask(
      context +
        "\nCritique BOTH attached images of this draft, first print then native. Describe specific visible features and any losses, balance, originality, negative space and texture. Reject if images unavailable. Accept only if resolved at both sizes. If revising, return decision revise and complete replacement source. If accepting, return decision accept, final editorial fields, critique and journal, source empty (the exact proof is retained).\n" +
        JSON.stringify(result),
      [dir + "/artwork.png", dir + "/display.png"],
      deadline,
    ).result;
    save(dir + "/review.json", review);
    log("Review", review.decision, review.critique.slice(0, 260));
    if (Date.now() > deadline) throw Error("Session expired");
    if (review.decision === "accept" && review.critique.length > 40) {
      if (preview) return file(dir);
      const meta = archive(
        dir,
        description.parse({ ...review, seed: result.seed }),
        "Codex CLI",
        model,
        daily,
        review.journal + "\n" + review.critique,
      );
      if (review.technique)
        save("artist/techniques/" + meta.id + ".md", review.technique);
      return meta.id;
    }
    result = review;
  }
  throw Error("No approved print within proof budget");
}
