import { SerialPort } from "serialport";
import { crc32 } from "node:zlib";
import { setTimeout as sleep } from "node:timers/promises";
import fs from "node:fs";
import { config, file, editions, save, log, hash } from "./store.ts";
export const tag = (b: Buffer) => crc32(b).toString(16).padStart(8, "0");
export async function discover() {
  if (config.port) return config.port;
  const ports = (await SerialPort.list()).filter(
    (p) => p.vendorId === "10c4" && p.productId === "ea60",
  );
  if (ports.length !== 1) throw Error("Need one CP210x or config.port");
  return ports[0].path;
}
export async function exchange(frame?: Buffer) {
  if (frame && frame.length !== 3904) throw Error("Invalid frame");
  const path = await discover();
  const port = new SerialPort({ path, baudRate: 115200, autoOpen: false });
  let data = "",
    err: Error | undefined;
  port.on("error", (e) => (err = e));
  port.on("data", (b) => {
    data = (data + b.toString()).slice(-4096);
  });
  async function waitFor(re: RegExp, ms: number) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (err || !port.isOpen) throw err || Error("Disconnected");
      const m = data.match(re);
      if (m) return m;
      if (data.includes("ERR ")) throw Error(data.slice(-100));
      await sleep(40);
    }
    throw Error("Timeout waiting for " + re + " " + data.slice(-150));
  }
  try {
    await new Promise<void>((ok, no) => port.open((e) => (e ? no(e) : ok())));
    await new Promise<void>((ok, no) =>
      port.set({ dtr: false, rts: false }, (e) => (e ? no(e) : ok())),
    );
    const [, driver, current] = await waitFor(
      /^PRESS\/1 250 122 MSB1 (LCMEN2R13EFC1|E0213A367) (-|[0-9a-f]{8})\r?$/m,
      4500,
    );
    if (frame && current !== tag(frame)) {
      data = "";
      port.write(
        Buffer.concat([
          Buffer.from("PRINT 250 122 3904 " + tag(frame) + "\n"),
          frame,
        ]),
      );
      await waitFor(new RegExp("^OK " + tag(frame) + "\\r?$", "m"), 18000);
    }
    return {
      path,
      driver,
      version: 1,
      width: 250,
      height: 122,
      crc: frame ? tag(frame) : current,
      refreshed: !!frame && current !== tag(frame),
    };
  } finally {
    if (port.isOpen)
      await new Promise<void>((done) => port.close(() => done()));
  }
}
export async function display(id = "latest", test?: Buffer) {
  const all = editions(),
    e = id === "latest" ? all[0] : all.find((a) => a.id === id);
  if (!test && !e) throw Error("No such edition");
  const frame =
    test || fs.readFileSync(file("editions/" + e!.id + "/display.bin"));
  if (!test && hash(frame) !== e!.checksums["display.bin"])
    throw Error("Damaged bitmap");
  for (let i = 0; ; i++) {
    try {
      const info = await exchange(frame);
      const ack = {
        ...info,
        id: test ? "test" : e!.id,
        at: new Date().toISOString(),
      };
      save("state/display.json", ack);
      if (info.refreshed || i === 1)
        log("Display acknowledged", ack.id, info.crc);
      return ack;
    } catch (error) {
      if (i === 1) throw error;
      await sleep(1400);
    }
  }
}
