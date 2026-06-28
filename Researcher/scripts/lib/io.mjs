"use strict";
import fs from "fs";
import path from "path";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { readTextStrict } = require("../../../scripts/lib/safe-read.cjs");

export { readTextStrict };

export function readJsonStrict(file) {
  const txt = readTextStrict(file);
  try {
    return JSON.parse(txt);
  } catch (e) {
    throw new Error(`Invalid JSON in ${file}: ${e.message}`);
  }
}

export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

export function runDirFromSlug(slug, date) {
  const root = path.resolve(import.meta.dirname, "..");
  return path.join(root, "runs", `${slug}-${date}`);
}

export function todayStamp() {
  return new Date().toISOString().slice(0, 10).replace(/-/g, "");
}

export function loadEnv(envPath = path.resolve(import.meta.dirname, "../../.env")) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8").replace(/^﻿/, ""); // strip BOM
  for (const line of raw.split(/\r?\n/)) {                              // CRLF-safe split
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); // non-greedy + trim
    if (!m || line.trimStart().startsWith("#")) continue;
    const val = m[2].replace(/^["']|["']$/g, "");
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}
