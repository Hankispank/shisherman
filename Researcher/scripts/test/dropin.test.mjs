#!/usr/bin/env node
"use strict";
/** dropin.test.mjs — C2: offline owner photo drop-in builds a manifest with no network. */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DL = path.join(__dirname, "..", "download-photos.mjs");
const RUN = fs.mkdtempSync(path.join(os.tmpdir(), "dropin-test-"));

try {
  const dropin = path.join(RUN, "photos-dropin");
  fs.mkdirSync(dropin, { recursive: true });
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  for (const n of ["a.jpg", "b.png", "c.jpeg"]) fs.writeFileSync(path.join(dropin, n), jpg);

  const r = spawnSync(process.execPath, [DL, "--from-dropin"], { encoding: "utf8", env: { ...process.env, RESEARCH_RUN_DIR: RUN } });
  if (r.status !== 0) throw new Error("download --from-dropin failed:\n" + r.stderr);

  const manifest = JSON.parse(fs.readFileSync(path.join(RUN, "photos-manifest.json"), "utf8"));
  assert.strictEqual(manifest.photos.length, 3, "C2: 3 drop-in photos in manifest");
  assert.ok(manifest.photos.every((p) => p.source === "owner"), "C2: drop-in photos tagged owner");
  assert.ok(manifest.photos.every((p) => fs.existsSync(path.join(RUN, p.localPath))), "C2: files copied into photos/");
  assert.strictEqual(manifest.coverage.downloaded, 3, "C2: coverage.downloaded === 3");

  console.log("✓ dropin.test.mjs passed (C2 offline drop-in)");
} finally {
  fs.rmSync(RUN, { recursive: true, force: true });
}
