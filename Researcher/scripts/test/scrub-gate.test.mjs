#!/usr/bin/env node
"use strict";
/** scrub-gate.test.mjs — E1: scrub blocks placeholder dish / price:0 / [VI — review]. */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..", "..", "..");
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "scrub-gate-"));

const CLEAN = {
  "js/config.js": 'window.SITE_CONFIG = { name: "Pho X", whatsapp: "", zalo: "", email: "a@b.co", web3formsKey: "k", currency: { code: "VND" } };\n',
  "js/seo.js": 'window.SEO_CONFIG = { baseUrl: "https://x.app" };\n',
  "js/data.js": 'window.MENU_ITEMS = [{ name: { en: "Pho" }, price: 50000 }];\n',
  "js/i18n.js": 'window.TRANSLATIONS = { en: { "meta.title": "Pho X" }, vi: { "meta.title": "Phở X" } };\n',
};

function writeFiles(map) {
  for (const [rel, content] of Object.entries(map)) {
    const p = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
}
function scrub() {
  return spawnSync(process.execPath, [path.join(ROOT, "scripts", "verify-no-template-data.js")], { cwd: ROOT, encoding: "utf8" }).status;
}

try {
  // Copy the real scrub + its safe-read dep into the temp root.
  fs.mkdirSync(path.join(ROOT, "scripts", "lib"), { recursive: true });
  fs.copyFileSync(path.join(REPO, "scripts", "verify-no-template-data.js"), path.join(ROOT, "scripts", "verify-no-template-data.js"));
  fs.copyFileSync(path.join(REPO, "scripts", "lib", "safe-read.cjs"), path.join(ROOT, "scripts", "lib", "safe-read.cjs"));

  writeFiles(CLEAN);
  assert.strictEqual(scrub(), 0, "E1: a clean curated site must pass the scrub");

  // Placeholder + unpriced dish → must fail.
  writeFiles({ "js/data.js": 'window.MENU_ITEMS = [{ name: { en: "Signature dish at Pho X" }, price: 0 }];\n' });
  assert.strictEqual(scrub(), 1, "E1: placeholder/price:0 dish must fail the scrub");

  // Restore data, plant untranslated VI → must fail.
  writeFiles({ "js/data.js": CLEAN["js/data.js"], "js/i18n.js": 'window.TRANSLATIONS = { en: { "meta.title": "Pho X" }, vi: { "meta.title": "[VI — review] Pho X" } };\n' });
  assert.strictEqual(scrub(), 1, "E1: [VI — review] must fail the scrub");

  // Fully clean again → passes.
  writeFiles(CLEAN);
  assert.strictEqual(scrub(), 0, "E1: passes once curated");

  console.log("✓ scrub-gate.test.mjs passed (E1 placeholder/price:0/VI gates)");
} finally {
  fs.rmSync(ROOT, { recursive: true, force: true });
}
