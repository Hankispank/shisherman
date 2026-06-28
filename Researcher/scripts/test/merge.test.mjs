#!/usr/bin/env node
"use strict";
/** merge.test.mjs — D1/D2: re-running assemble preserves a hand-edited content.json. */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSEMBLE = path.join(__dirname, "..", "assemble-research.mjs");
const RUN = fs.mkdtempSync(path.join(os.tmpdir(), "merge-test-"));

function assemble() {
  const r = spawnSync(process.execPath, [ASSEMBLE], { encoding: "utf8", env: { ...process.env, RESEARCH_RUN_DIR: RUN } });
  if (r.status !== 0) throw new Error("assemble failed:\n" + r.stderr);
}
const read = (f) => JSON.parse(fs.readFileSync(path.join(RUN, f), "utf8"));

try {
  fs.mkdirSync(path.join(RUN, "raw"), { recursive: true });
  fs.writeFileSync(path.join(RUN, "raw", "resolved.json"), JSON.stringify({ placeUrl: "https://maps/x", nameHint: "Pho Test", coords: { lat: 21, lng: 105 } }));
  fs.writeFileSync(path.join(RUN, "raw", "place.json"), JSON.stringify({
    name: "Pho Test", address: "1 Test Rd, Hanoi, Vietnam", geo: { lat: 21, lng: 105 },
    phone: "+1 555 0100", categories: ["Vietnamese"], priceLevel: 2, website: "",
    hours: [{ days: ["Mon", "Sun"], opens: "09:00", closes: "21:00" }],
  }));
  fs.writeFileSync(path.join(RUN, "photos-manifest.json"), JSON.stringify({ photos: [], coverage: {} }));

  // First assemble seeds facts.json + content.json + research.json
  assemble();
  assert.ok(fs.existsSync(path.join(RUN, "facts.json")), "facts.json written");
  assert.ok(fs.existsSync(path.join(RUN, "content.json")), "content.json seeded");

  // Human curates content.json (a real menu item + real VI)
  const content = read("content.json");
  content.menu.items = [{ id: "curated", cat: "popular", price: 99000, tags: ["popular"], name: { en: "Curated Dish", vi: "Món Tuyển Chọn" }, desc: { en: "Real.", vi: "Thật." } }];
  content.i18n.vi["meta.title"] = "Phở Thật — Hà Nội";
  fs.writeFileSync(path.join(RUN, "content.json"), JSON.stringify(content, null, 2));

  // Re-run assemble — must NOT clobber curation (D2), and research.json must reflect it (D1)
  assemble();
  const content2 = read("content.json");
  assert.strictEqual(content2.menu.items[0].id, "curated", "D2: curated content.json menu must survive re-run");
  assert.strictEqual(content2.i18n.vi["meta.title"], "Phở Thật — Hà Nội", "D2: curated VI must survive re-run");

  const research = read("research.json");
  assert.strictEqual(research.menu.items[0].id, "curated", "D1: research.json must merge curated content");
  assert.ok(research.config && research.config.name, "D1: research.json carries facts (config)");

  console.log("✓ merge.test.mjs passed (D1 split + D2 non-clobbering re-run)");
} finally {
  fs.rmSync(RUN, { recursive: true, force: true });
}
