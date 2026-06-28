#!/usr/bin/env node
"use strict";
/**
 * resolve-link.mjs — Phase 0: normalise a Google Maps URL → resolved.json + run folder.
 * Usage: node resolve-link.mjs "<maps url>" [--out runs/slug-date]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { writeJson, ensureDir, todayStamp } from "./lib/io.mjs";
import { coordsFromUrl, slugify } from "./lib/url.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESEARCHER_ROOT = path.resolve(__dirname, "..");

async function followRedirects(inputUrl, max = 8) {
  let url = inputUrl.trim();
  // Only short/share links need a network round-trip to expand; a full
  // /maps/place/ URL is used as-is (no network, no avoidable failure point).
  let isShort = false;
  try {
    const host = new URL(url).hostname;
    isShort = /(^|\.)(goo\.gl|maps\.app\.goo\.gl|g\.co)$/i.test(host);
    if (!isShort) return url;
  } catch (_) {
    return url;
  }
  try {
    for (let i = 0; i < max; i++) {
      const res = await fetch(url, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 (compatible; VietbuilderResearcher/1.0)" } });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        url = new URL(res.headers.get("location"), url).href;
        continue;
      }
      return url;
    }
    return url;
  } catch (_) {
    // Offline / blocked. A short link can't be expanded and has no coords.
    throw new Error(
      "Could not expand short link (offline?). Pass --place-url with the full /maps/place URL."
    );
  }
}

function nameFromUrl(url) {
  try {
    const u = new URL(url);
    const pathPart = decodeURIComponent(u.pathname);
    const m = pathPart.match(/\/place\/([^/@]+)/);
    if (m) return m[1].replace(/\+/g, " ");
  } catch (_) { /* ignore */ }
  return "restaurant";
}

async function main() {
  const args = process.argv.slice(2);
  const urlArg = args.find((a) => !a.startsWith("--"));
  if (!urlArg) {
    console.error("Usage: node resolve-link.mjs \"<google maps url>\" [--out runs/slug-date]");
    process.exit(1);
  }

  const outIdx = args.indexOf("--out");
  const force = args.includes("--force");
  // --place-url "<expanded>" skips network expansion entirely (A3).
  const placeIdx = args.indexOf("--place-url");
  const placeUrl = placeIdx !== -1 ? args[placeIdx + 1] : await followRedirects(urlArg);

  const name = nameFromUrl(placeUrl);
  const slug = slugify(name);
  const date = todayStamp();
  let runDir =
    outIdx !== -1
      ? path.resolve(process.cwd(), args[outIdx + 1])
      : path.join(RESEARCHER_ROOT, "runs", `${slug}-${date}`);

  // D2 — don't silently clobber an existing curated bundle. Auto-suffix unless --force.
  const curated = ["research.json", "content.json"].some((f) => fs.existsSync(path.join(runDir, f)));
  if (curated && !force) {
    let v = 2;
    let alt;
    do { alt = `${runDir}-v${v++}`; } while (fs.existsSync(alt));
    console.error(`Existing curated bundle found in ${runDir} — not overwriting. Using ${path.basename(alt)} (pass --force to discard).`);
    runDir = alt;
  }

  ensureDir(path.join(runDir, "raw"));
  ensureDir(path.join(runDir, "photos"));

  const resolved = {
    inputUrl: urlArg,
    placeUrl,
    slug,
    nameHint: name,
    coords: coordsFromUrl(placeUrl),
    retrievedAt: new Date().toISOString(),
  };

  writeJson(path.join(runDir, "raw", "resolved.json"), resolved);
  // Single-line JSON on the last stdout line so the orchestrator can parse it.
  console.log(JSON.stringify({ runDir, ...resolved }));
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
