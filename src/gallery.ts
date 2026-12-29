import type { View } from "effect/ui";
import fs from "node:fs";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";
import {
  type Entry,
  checkPublic,
  editions,
  file,
  read,
  save,
  root,
  hash,
  log,
} from "./store.ts";

const esc = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const collection = (s: string) =>
  "collection-" + hash(s).slice(0, 12) + ".html";
const num = (e: Entry) => String(e.number).padStart(4, "0");
const date = (e: Entry) =>
  new Date(e.day + "T12:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export async function publish() {
  const all: Entry[] = editions(),
    site = "sites/" + randomUUID(),
    collections = [
      ...new Set<string>(all.map((e) => e.collection).filter(Boolean)),
    ];
  fs.mkdirSync(file(site));
  save(site + "/style.css", fs.readFileSync(root + "/src/style.css"));
  async function page(
    name: string,
    title: string,
    content: (h: Html.H<never>) => View.Content<never>,
  ) {
    const App = Html.component({
      name: "Catalogue",
      model: Schema.Struct({}),
      message: Schema.Never,
    }).make({
      init: () => ({}),
      update: ($) => $.model,
      view: (h) =>
        h.div(
          h.header(
            h.a
              .class("brand")
              .attr("href", "index.html")
              .children("Small Press"),
            h.nav(
              h.a.attr("href", "archive.html").children("Archive"),
              h.a.attr("href", "about.html").children("About"),
            ),
          ),
          h.main(content(h)),
          h.footer(
            h.span("Small Press"),
            h.span("Monochrome editions  /  250 × 122"),
          ),
        ),
    });
    const { html } = await Effect.runPromise(HtmlServer.renderToHtml(App, {}));
    if (!html.includes("</main>")) throw Error("Gallery render failed");
    save(
      site + "/" + name,
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
        esc(title) +
        ' · Small Press</title><link rel="stylesheet" href="style.css"><body>' +
        html +
        "</body></html>",
    );
  }
  function layouts(h: Html.H<never>) {
    const link = (href: string, label: string) =>
      h.a.attr("href", href).children(label);
    const image = (e: Entry, detail = false) =>
      h.a
        .class("print")
        .attr("href", e.id + (detail ? "/artwork.png" : ".html"))
        .children(
          h.img.attr("src", e.id + "/artwork.png").attr("alt", e.title),
        );
    const grid = (items: Entry[]) =>
      h.section
        .class("grid")
        .children(
          ...items.map((e) =>
            h.article(
              image(e),
              h.div
                .class("legend")
                .children(h.small(num(e)), link(e.id + ".html", e.title)),
            ),
          ),
        );
    const feature = (e: Entry, detail = false) =>
      h.section
        .class("feature")
        .children(
          image(e, detail),
          h.article(
            h.small("Nº " + num(e) + "   /   " + date(e)),
            h.h1(e.title),
            h.p(e.commentary),
            detail
              ? h.em(e.inspiration)
              : link(e.id + ".html", "View edition ↗"),
          ),
        );
    return { grid, feature, link };
  }
  await page("index.html", "Today", (h) => {
    const { feature, grid, link } = layouts(h);
    return h.div(
      h.p
        .class("intro")
        .children(
          "A daily print in black and white, drawn in code for a pocket-sized sheet of electronic paper.",
        ),
      ...(all.length ? [feature(all[0])] : []),
      h.h2("Previous editions"),
      grid(all.slice(1, 7)),
      link("archive.html", "Full archive →"),
    );
  });
  for (const c of ["", ...collections])
    await page(c ? collection(c) : "archive.html", c || "Archive", (h) => {
      const { grid, link } = layouts(h);
      return h.div(
        h.h1(c || "Archive"),
        h.nav(
          link("archive.html", "All editions"),
          ...collections.map((s) => link(collection(s), s)),
        ),
        grid(all.filter((e) => !c || e.collection === c)),
      );
    });
  for (const [i, e] of all.entries()) {
    const dir = site + "/" + e.id;
    fs.mkdirSync(file(dir));
    for (const n of [
      "artwork.png",
      "artwork.svg",
      "display.png",
      "artwork.ts",
    ] as const) {
      const bytes = fs.readFileSync(file("editions/" + e.id + "/" + n));
      if (hash(bytes) !== e.checksums[n])
        throw Error("Checksum failed " + e.id + "/" + n);
      fs.copyFileSync(file("editions/" + e.id + "/" + n), file(dir + "/" + n));
    }
    const { daily, ...publicMeta } = e;
    checkPublic(JSON.stringify(publicMeta));
    checkPublic(read(dir + "/artwork.ts"));
    save(dir + "/metadata.json", publicMeta);
    await page(e.id + ".html", e.title, (h) => {
      const { feature, link } = layouts(h);
      return h.div(
        feature(e, true),
        h.section.class("notes").children(
          h.div(
            h.small("Device proof  /  1:1"),
            h.img
              .class("native")
              .attr("src", e.id + "/display.png")
              .attr("alt", e.title + " at native resolution"),
          ),
          h.div(
            h.small("Process"),
            h.p(e.techniques.join(" · ")),
            ...(e.collection
              ? [link(collection(e.collection), e.collection)]
              : []),
          ),
          h.div(
            h.small("Download"),
            h.nav(
              ...["png", "svg"].map((t) =>
                h.a
                  .attr("download", "")
                  .attr("href", e.id + "/artwork." + t)
                  .children(t.toUpperCase()),
              ),
              link(e.id + "/metadata.json", "Metadata"),
            ),
          ),
        ),
        h.details(
          h.summary("Drawing program"),
          h.pre(h.code(read(dir + "/artwork.ts"))),
        ),
        h.nav(
          ...(all[i + 1] ? [link(all[i + 1].id + ".html", "← Previous")] : []),
          ...(all[i - 1] ? [link(all[i - 1].id + ".html", "Next →")] : []),
        ),
      );
    });
  }
  await page("about.html", "About", (h) =>
    h.article.class("essay").children(
      h.h1("About the press"),
      h.p(
        "At five each morning a coding agent opens the journal, studies recent editions and writes a TypeScript drawing program. It inspects a large print and a tiny proof, then revises or rejects the sheet. Each accepted edition travels over USB to a Heltec Wireless Paper display. The ink stays visible without power.",
      ),
      h.h2("Manifesto"),
      ...fs
        .readFileSync(root + "/artist/MANIFESTO.md", "utf8")
        .trim()
        .split("\n\n")
        .map((s) => h.p(s.replace(/^# /, ""))),
    ),
  );
  const previous = fs.existsSync(file("gallery"))
    ? fs.readlinkSync(file("gallery"))
    : null;
  const next = "gallery-" + site.slice(6);
  fs.symlinkSync(site, file(next));
  fs.renameSync(file(next), file("gallery"));
  save("state/gallery.json", { id: all[0]?.id, count: all.length });
  log("Gallery updated", all.length);
  // Only retire snapshots marked by our own exporter.
  save("state/site-" + site.slice(6), {});
  for (const marker of fs
    .readdirSync(file("state"))
    .filter((n) => /^site-[a-f0-9-]{36}$/.test(n))) {
    const stale = "sites/" + marker.slice(5);
    if (stale !== previous && stale !== site) {
      fs.rmSync(file(stale), { recursive: true, force: true });
      fs.unlinkSync(file("state/" + marker));
    }
  }
}
export function serve() {
  const types: Record<string, string> = {
    html: "text/html",
    css: "text/css",
    svg: "image/svg+xml",
    png: "image/png",
    json: "application/json",
    ts: "text/plain",
  };
  createServer((req, res) => {
    try {
      const name = (req.url || "/").split("?")[0].slice(1) || "index.html";
      if (
        !/^(?:[0-9a-z-]+\/)?[a-z0-9-]+\.(html|css|svg|png|json|ts)$/.test(name)
      )
        throw Error();
      const data = fs.readFileSync(file("gallery/" + name));
      res.writeHead(200, {
        "Content-Type": types[name.split(".").pop()!],
        "Cache-Control": "no-cache",
        "Content-Security-Policy":
          "default-src 'self'; script-src 'none'; object-src 'none'; frame-ancestors 'none'",
      });
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  }).listen(5178, "127.0.0.1", () => log("http://127.0.0.1:5178"));
}
