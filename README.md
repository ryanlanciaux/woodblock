# Small Press

A morning print for a sheet of electronic paper. The artist writes TypeScript with Effect, pulls two proofs and critiques both before the studio editions the work. The [manifesto](artist/MANIFESTO.md) and [drawing guide](artist/SDK_GUIDE.md) are part of every session.

## Use the installed studio

Open [the catalogue](http://127.0.0.1:5178/) on the host. The most recent print leads the gallery. Click through for a 1:1 proof, source, downloads and collection links.

```sh
smallpress doctor
smallpress status
smallpress generate --preview
smallpress generate
smallpress archive list
smallpress display <edition-id>
smallpress display latest
smallpress device info
smallpress device test
smallpress device sync
smallpress gallery export
smallpress archive backup
smallpress logs
```

Use an actual ID from the list in place of the angle brackets. Generate makes an additional edition even on days with a morning print. Preview runs the creative process and saves a sketch privately. Displaying an earlier print holds that choice until a new edition arrives or you run device sync. The diagnostic replaces the image temporarily. To replay source without publishing, run `smallpress render /path/to/artwork.ts 1234` with the seed from metadata.

## Installation on Arch Linux

Use Node 24, pnpm 12, Git, Python with venv, systemd user services, util-linux flock, tar and the Codex CLI. Run from a local checkout with a commit. The installer writes a launcher into ~/.local/bin and a private PlatformIO Python environment into ~/.local/share/smallpress-pio. Put ~/.local/bin on PATH. Run `codex login status` or sign in interactively with `codex login`. The ChatGPT account needs available Codex usage and image support. The artist passes no API key.

```sh
./scripts/install.sh
smallpress device info
smallpress schedule install
smallpress schedule status
smallpress schedule run
```

Only flash on first setup or to change firmware. Read [the hardware notes](docs/HARDWARE.md) first. Without a board the archive and website still work. The test trigger above can make a real edition. Use `smallpress gallery serve` for a foreground preview only when the installed gallery service is stopped. Reinstall the launcher and schedule after moving the repository or replacing the pinned Node installation.

## Clock and recovery

This host runs Linux on Mac hardware. The user timer uses local calendar time at 05:00 including DST. Persistent catch-up runs once on return after missed days, using the current date. An early catch-up occupies that date's morning slot. Sleep delays printing until wake. Leave the machine powered and awake for exact timing. User lingering allows the user manager to run after logout and boot. An encrypted boot volume still needs unlocking after a cold boot. No wake alarms or power settings are changed.

```sh
smallpress schedule status
systemctl --user list-timers 'smallpress*'
journalctl --user -u smallpress.service -n 40
smallpress schedule run
systemctl --user disable --now smallpress.timer
systemctl --user enable --now smallpress.timer
smallpress schedule uninstall
```

Uninstall removes the three services and both timers, including gallery and reconnect. Disabling just the daily timer keeps the other two functions. The service times out after 28 minutes, uses a 1400M memory ceiling, and takes an exclusive file lock. The scheduled day key lives in each completed edition. An interrupted process releases the lock. A new trigger skips a completed day. After a failure inspect logs, fix authentication or connectivity, and trigger again or wait for tomorrow. A separate three-minute timer checks the gallery and USB. It does not invoke the artist.

## Studio records

The default root is `~/Library/Application Support/SmallPress/`. Set SMALLPRESS_HOME to a dedicated absolute directory outside Git before installation to change it. Move existing data while services are stopped, retain the gallery symlink, then reinstall. The studio refuses paths under Git and linked runtime subdirectories. Never point it at an existing personal folder. Local configuration lives in config/studio.json. All keys are optional.

```json
{
  "codex": "codex",
  "minutes": 18,
  "iterations": 3
}
```

Set model to a supported vision-capable Codex model ID, codex to the absolute executable if needed and port to a serial path to override discovery. Minutes accepts 1–25 and iterations 1–5. No project settings are loaded by Codex. Keep credentials in the normal login store. The adapter in src/artist.ts takes the prompt, image paths and deadline and returns a validated answer. Replace it for another provider and adjust the attribution.

Each editions/ directory contains a standalone script, SVG, 3000 × 1464 PNG, binary-tone display PNG, packed frame and metadata. Recreate the recorded Git revision with pnpm install --frozen-lockfile and the recorded Node version. Compare SHA-256 values after replay. Private sketches hold the draft, review and any rejected candidates. The artist receives recent journal text, technique notes, experiments, collections, three previews and five recent titles. Add short Markdown notes in artist/collections or artist/techniques. Drafts should inline any reused logic.

The static site is the **contents** of gallery/ (a symlink that switches to a completed snapshot). Copy with `cp -RL "$HOME/Library/Application Support/SmallPress/gallery/." /path/to/empty-directory/`. All links are relative. Open index.html directly or serve at any prefix. No JavaScript, API, external fonts or deployment is required. Review public source and metadata before sharing. Do not publish the data root. Current and previous managed snapshots are retained. logs/ and tmp/ can contain prompts and private replies. Inspect disk use periodically. Clear obsolete temporary files only while stopped.

Backup writes an atomic compressed tarball into backups/ with editions, artist, config and state. Copy it off the host for disaster recovery. Restore into an empty dedicated root with services stopped, review config, rebuild the gallery and run device sync. Firmware dumps may contain private device data. They stay separate from the collection.

## Execution boundary

Codex exec uses ephemeral read-only sessions, user configuration ignored, shell tool, apps and multi-agent features disabled, no approvals, and structured replies. The CLI itself needs network and its existing account. The artist receives private artistic context through Codex. It has no direct publishing command. The orchestrator alone validates, archives, updates the site and transfers frames. A review call receives both PNGs as image inputs. A revision must receive its own review. An explicit acceptance with a critique is required. Image inputs and responses are observable. No automated check can certify aesthetic judgment.

Generated source never runs in host Node. Node strips erasable TypeScript syntax, then a disposable QuickJS WebAssembly context with no file, process, import loader or network bindings runs the drawing script and a synchronous Effect subset. Limits include 32 MiB guest heap, a three-second interrupt deadline, bounded drawing records, an 18-second worker timeout and bounded output. The host allows only path geometry, transforms, two ink values, clipping and subtraction. resvg rasterizes the same geometry twice. The worker uses a minimal environment. The OS user still owns the studio, CLI and files. These measures cannot defend against a compromised account, native renderer or runtime vulnerability. The worker heap setting alone does not limit native allocations. Public-content pattern checks are safeguards, not a general secret scanner.

Run `pnpm test` and `pnpm exec tsc` from the checkout. Tests use temporary external storage. They do not flash hardware or consume account usage.
