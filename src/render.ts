import { spawnSync } from "node:child_process";
import { PNG } from "pngjs";
export function pack(p: PNG) {
  if (p.width !== 250 || p.height !== 122)
    throw Error("Wrong frame dimensions");
  const b = Buffer.alloc(3904);
  for (let y = 0; y < 122; y++)
    for (let x = 0; x < 250; x++) {
      const i = (y * 250 + x) * 4,
        k = p.data[i] < 128;
      if (k) b[32 * y + (x >> 3)] |= 128 >> (x % 8);
      p.data.fill(k ? 0 : 255, i, i + 3);
    }
  return b;
}
export function render(source: string, seed: number) {
  if (!Number.isSafeInteger(seed) || source.length > 40000)
    throw Error("Invalid seed or source size");
  const r = spawnSync(
    process.execPath,
    [
      "--disable-warning=ExperimentalWarning",
      "--max-old-space-size=192",
      import.meta.dirname + "/worker.ts",
    ],
    {
      input: JSON.stringify({ source, seed }),
      timeout: 18000,
      maxBuffer: 12e6,
      env: { LANG: "C" },
    },
  );
  if (r.status !== 0)
    throw Error(
      String(r.error || r.stderr.toString().slice(-1000) || r.signal),
    );
  const a = JSON.parse(r.stdout.toString());
  return Object.fromEntries(
    Object.entries(a).map(([name, data]) => [
      name,
      Buffer.from(String(data), "base64"),
    ]),
  );
}
