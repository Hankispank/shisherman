#!/usr/bin/env node
"use strict";
/**
 * download-photos.mjs — Phase 2C: photo bytes → photos/ + photos-manifest.json
 *
 * Standalone + resumable + offline-capable (Part C):
 *   RESEARCH_RUN_DIR=... node download-photos.mjs                 # download raw/photo-urls.json
 *   ... --limit 12 --size 1600                                    # cap + sized fetch (defaults)
 *   ... --from-dropin                                             # copy photos-dropin/ (zero network, source=owner)
 *   ... --manifest-only                                           # (re)build manifest from photos/ already present
 *
 * Decoupled from harvest: any source writes raw/photo-urls.json; this gets the bytes.
 * Never fails the run on individual 404s; skips files already downloaded (resumable).
 */
import fs from "fs";
import path from "path";
import { readJsonStrict, writeJson } from "./lib/io.mjs";
import { fullResPhotoUrl, photoIdFromUrl, dedupePhotos } from "./lib/url.mjs";

const RETRIES = 3;
const TIMEOUT_MS = 30000;
const IMG_EXT = /\.(jpe?g|png|webp)$/i;

function arg(name, def) {
  const i = process.argv.indexOf(name);
  return i !== -1 ? process.argv[i + 1] : def;
}
const has = (name) => process.argv.includes(name);

function sizedUrl(url, size) {
  const u = fullResPhotoUrl(url);
  return size ? u.replace(/=s0\b/, `=s${size}`) : u;
}
function safeCategory(tab) {
  return String(tab || "all").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "all";
}

async function downloadOne(url, dest) {
  for (let attempt = 1; attempt <= RETRIES; attempt++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
      const res = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; VietbuilderResearcher/1.0)" } });
      clearTimeout(t);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(dest, buf);
      return buf.length;
    } catch (e) {
      if (attempt === RETRIES) throw e;
      await new Promise((r) => setTimeout(r, 500 * attempt));
    }
  }
}

function coverageFor(manifest, runDir, urlCount) {
  let place = {};
  try { place = readJsonStrict(path.join(runDir, "raw", "place.json")); } catch (_) { /* optional */ }
  const ok = manifest.filter((m) => m.localPath);
  return {
    downloaded: ok.length,
    failed: manifest.length - ok.length,
    uniqueUrls: urlCount,
    statedPhotoCount: place.photoCount ?? null,
    ownerCount: ok.filter((m) => m.source === "owner").length,
    userCount: ok.filter((m) => m.source === "user").length,
    complete: place.photoCount != null ? ok.length >= place.photoCount * 0.9 : urlCount != null ? ok.length === urlCount : null,
  };
}

async function main() {
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR");
  const limit = Number(arg("--limit", 12));
  const size = Number(arg("--size", 1600));
  const photosDir = path.join(runDir, "photos");
  fs.mkdirSync(photosDir, { recursive: true });

  // ── C2: owner drop-in (zero network, cleanest licensing) ──
  if (has("--from-dropin")) {
    const dropin = path.join(runDir, "photos-dropin");
    if (!fs.existsSync(dropin)) throw new Error(`No photos-dropin/ in ${runDir} — add owner images there first.`);
    const files = fs.readdirSync(dropin).filter((f) => IMG_EXT.test(f)).slice(0, limit);
    const manifest = files.map((f, i) => {
      const ext = (f.match(IMG_EXT) || [".jpg"])[0].toLowerCase();
      const local = path.join("photos", `dropin-${String(i + 1).padStart(3, "0")}${ext}`);
      fs.copyFileSync(path.join(dropin, f), path.join(runDir, local));
      return { id: `dropin-${i + 1}`, category: "Owner drop-in", source: "owner", localPath: local, originalUrl: null, bytes: fs.statSync(path.join(runDir, local)).size };
    });
    writeJson(path.join(runDir, "photos-manifest.json"), { photos: manifest, coverage: coverageFor(manifest, runDir, files.length) });
    console.log(`Drop-in: copied ${manifest.length} owner photos from photos-dropin/`);
    return;
  }

  // ── --manifest-only: rebuild manifest from whatever is already in photos/ ──
  if (has("--manifest-only")) {
    const files = fs.existsSync(photosDir) ? fs.readdirSync(photosDir).filter((f) => IMG_EXT.test(f)) : [];
    const manifest = files.map((f) => ({
      id: f.replace(IMG_EXT, ""),
      category: f.split("-")[0] || "all",
      source: /owner|dropin/i.test(f) ? "owner" : "user",
      localPath: path.join("photos", f),
      originalUrl: null,
      bytes: fs.statSync(path.join(photosDir, f)).size,
    }));
    writeJson(path.join(runDir, "photos-manifest.json"), { photos: manifest, coverage: coverageFor(manifest, runDir, files.length) });
    console.log(`Manifest-only: indexed ${manifest.length} existing photos.`);
    return;
  }

  // ── default: download from raw/photo-urls.json (resumable) ──
  const urlsPath = path.join(runDir, "raw", "photo-urls.json");
  if (!fs.existsSync(urlsPath)) {
    console.warn("No raw/photo-urls.json — nothing to download (use --from-dropin for offline).");
    writeJson(path.join(runDir, "photos-manifest.json"), { photos: [], coverage: { downloaded: 0, failed: 0 } });
    return;
  }
  const photos = dedupePhotos(readJsonStrict(urlsPath)).slice(0, limit);

  const manifest = [];
  for (const p of photos) {
    const id = p.id || photoIdFromUrl(p.url) || `photo-${manifest.length}`;
    const cat = safeCategory(p.tab);
    const local = path.join("photos", `${cat}-${id.slice(0, 24)}.jpg`); // id-based → stable/resumable
    const dest = path.join(runDir, local);
    const base = { id, category: p.tab || "All", source: p.source || "user", localPath: local, originalUrl: p.url };
    if (fs.existsSync(dest)) { // resumable: skip already-downloaded
      manifest.push({ ...base, bytes: fs.statSync(dest).size, skipped: true });
      process.stdout.write(`  • ${local} (exists, skipped)\n`);
      continue;
    }
    try {
      const bytes = await downloadOne(sizedUrl(p.url, size), dest);
      manifest.push({ ...base, bytes });
      process.stdout.write(`  ✓ ${local} (${bytes} bytes)\n`);
    } catch (e) {
      manifest.push({ ...base, localPath: null, error: e.message }); // never throws the run
      process.stdout.write(`  ✗ ${id}: ${e.message}\n`);
    }
  }

  const coverage = coverageFor(manifest, runDir, photos.length);
  writeJson(path.join(runDir, "photos-manifest.json"), { photos: manifest, coverage });
  console.log(`Downloaded ${coverage.downloaded}/${photos.length} (owner=${coverage.ownerCount}, user=${coverage.userCount}, failed=${coverage.failed})`);
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
