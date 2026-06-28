#!/usr/bin/env node
"use strict";
/** apply-only-gallery.test.mjs — D3: `apply --only gallery` touches ONLY data.js's GALLERY. */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { REPO, makeTemplateRoot, makeRunWithPhotos, loadGlobals } from "./_fixture.mjs";

const APPLY = path.join(REPO, "Researcher", "scripts", "apply-to-template.mjs");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "only-gallery-"));
const ROOT = path.join(tmp, "template");
const RUN = path.join(tmp, "run");

try {
  makeTemplateRoot(ROOT);
  makeRunWithPhotos(RUN);

  // Snapshot the existing (curated) menu/reviews + the files --only gallery must NOT touch.
  const before = loadGlobals(ROOT, ["data.js"]);
  const menuBefore = JSON.stringify(before.MENU_ITEMS);
  const reviewsBefore = JSON.stringify(before.REVIEWS);
  const configBefore = fs.readFileSync(path.join(ROOT, "js", "config.js"), "utf8");
  const i18nBefore = fs.readFileSync(path.join(ROOT, "js", "i18n.js"), "utf8");

  const r = spawnSync(process.execPath, [APPLY, "--photos", "owner", "--only", "gallery"], { encoding: "utf8", env: { ...process.env, TEMPLATE_ROOT: ROOT, RESEARCH_RUN_DIR: RUN } });
  if (r.status !== 0) throw new Error("apply --only gallery failed:\n" + r.stderr);

  const g = loadGlobals(ROOT, ["data.js"]);
  assert.strictEqual(JSON.stringify(g.MENU_ITEMS), menuBefore, "D3: --only gallery must NOT touch MENU_ITEMS");
  assert.strictEqual(JSON.stringify(g.REVIEWS), reviewsBefore, "D3: --only gallery must NOT touch REVIEWS");
  assert.ok(g.GALLERY.length === 2 && g.GALLERY.every((t) => t.type === "image" && String(t.url).startsWith("assets/research/")), "D3: GALLERY replaced with the 2 owner image tiles");
  assert.strictEqual(fs.readFileSync(path.join(ROOT, "js", "config.js"), "utf8"), configBefore, "D3: config.js must be byte-identical (untouched)");
  assert.strictEqual(fs.readFileSync(path.join(ROOT, "js", "i18n.js"), "utf8"), i18nBefore, "D3: i18n.js must be byte-identical (untouched)");

  console.log("✓ apply-only-gallery.test.mjs passed (D3 selective apply)");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
