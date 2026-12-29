import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { base, home, file, root } from "./store.ts";
const units = home + "/.config/systemd/user/";
const control = (...args: string[]) =>
  execFileSync("systemctl", ["--user", ...args], { stdio: "inherit" });
const timer = (desc: string, when: string) => `[Unit]
Description=Small Press ${desc}
[Timer]
${when}
AccuracySec=1s
[Install]
WantedBy=timers.target
`;
const quote = (s: string) => JSON.stringify(s.replaceAll("%", "%%"));
function unit(action: string, server = false) {
  return `[Unit]
Description=Small Press ${action}
[Service]
Type=${server ? "simple" : "oneshot"}
WorkingDirectory=${file("artist")}
Environment=${quote("SMALLPRESS_HOME=" + base)}
Environment=${quote("PATH=" + [path.dirname(process.execPath), home + "/.local/bin", "/usr/local/bin", "/usr/bin", "/bin"].join(":"))}
ExecStart=${quote(process.execPath)} ${quote(root + "/src/cli.ts")} ${action}
UMask=0077
NoNewPrivileges=yes
MemoryMax=1400M
TasksMax=160
${server ? "Restart=on-failure\nRestartSec=15\n[Install]\nWantedBy=default.target" : "TimeoutStartSec=28min"}
`;
}
const files: Record<string, string> = {
  "smallpress.service": unit("daily"),
  "smallpress.timer": timer(
    "morning edition",
    "OnCalendar=*-*-* 05:00:00\nPersistent=true",
  ),
  "smallpress-sync.service": unit("reconcile"),
  "smallpress-sync.timer": timer(
    "reconnect",
    "OnStartupSec=2min\nOnUnitInactiveSec=3min",
  ),
  "smallpress-gallery.service": unit("gallery serve", true),
};
const enabled = Object.keys(files).filter(
  (n) => n.endsWith("timer") || n.includes("gallery"),
);
export function schedule(action: string) {
  switch (action) {
    case "install":
      fs.mkdirSync(units, { recursive: true });
      for (const [name, content] of Object.entries(files)) {
        if (
          fs.existsSync(units + name) &&
          !fs
            .readFileSync(units + name, "utf8")
            .includes("Description=Small Press ")
        )
          throw Error("Unit conflict " + name);
        fs.writeFileSync(units + name, content);
      }
      control("daemon-reload");
      control("enable", "--now", ...enabled);
      control("restart", "smallpress-gallery.service");
      break;
    case "uninstall":
      control("disable", "--now", ...enabled);
      for (const n of Object.keys(files))
        if (
          fs.existsSync(units + n) &&
          fs
            .readFileSync(units + n, "utf8")
            .includes("Description=Small Press ")
        )
          fs.unlinkSync(units + n);
      control("daemon-reload");
      break;
    case "run":
      control("start", "smallpress.service");
      break;
    case "status":
      control("list-timers", "--all", "smallpress*");
      control(
        "show",
        "smallpress.service",
        "-p",
        "Result",
        "-p",
        "ExecMainStatus",
      );
      break;
    default:
      throw Error("schedule install | status | run | uninstall");
  }
}
