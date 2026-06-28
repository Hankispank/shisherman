#!/usr/bin/env node
"use strict";
/**
 * run-research.mjs — orchestrate the full research pipeline.
 *
 * Usage:
 *   node Researcher/scripts/run-research.mjs "<google maps url>"
 *   ... --source=apify|browser            (default apify; auto-fallback to browser)
 *   ... --place-url "<full /maps/place url>"   (skip network expansion)
 *   ... --strict                          (fail loud instead of silent fallback)
 *   ... --apply [--photos owner|all|none] [--only facts|menu|gallery|reviews|copy|all]
 *
 * Env: APIFY_TOKEN in Researcher/.env (default path). Browser fallback needs no key.
 */
import { spawnSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { loadEnv } from "./lib/io.mjs";
import { preflight, printChecks, netOk, environmentRow } from "./lib/preflight.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPTS = __dirname;
const REPO = path.resolve(__dirname, "..", "..");

function die(code, msg) { console.error("\n✗ " + msg); process.exit(code); }
function log(runDir, msg) {
  try { fs.appendFileSync(path.join(runDir, "run.log"), `[${new Date().toISOString()}] ${msg}\n`); } catch (_) {}
}
function writeStatus(runDir, obj) {
  try { fs.writeFileSync(path.join(runDir, "status.json"), JSON.stringify({ ...obj, ts: new Date().toISOString() }, null, 2)); } catch (_) {}
}
function readJsonSafe(p, def) { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch { return def; } }

function run(script, env = {}, extraArgs = []) {
  const r = spawnSync(process.execPath, [path.join(SCRIPTS, script), ...extraArgs], { stdio: "inherit", env: { ...process.env, ...env }, cwd: REPO });
  return r.status === 0;
}

function parseArgs(argv) {
  const url = argv.find((a) => !a.startsWith("--"));
  const sourceArg = argv.find((a) => a.startsWith("--source="));
  const placeIdx = argv.indexOf("--place-url");
  const photoIdx = argv.indexOf("--photos");
  const onlyIdx = argv.indexOf("--only");
  return {
    url,
    source: sourceArg ? sourceArg.split("=")[1] : "apify",
    placeUrl: placeIdx !== -1 ? argv[placeIdx + 1] : null,
    apply: argv.includes("--apply"),
    strict: argv.includes("--strict"),
    photos: photoIdx !== -1 ? argv[photoIdx + 1] : "owner",
    only: onlyIdx !== -1 ? argv[onlyIdx + 1] : "all",
  };
}

async function main() {
  loadEnv();
  const args = parseArgs(process.argv.slice(2));
  if (!args.url) {
    die(1, `Usage: node run-research.mjs "<maps url>" [--source=apify|browser] [--place-url <url>] [--strict] [--apply --photos owner|all|none --only facts|menu|gallery|reviews|copy|all]`);
  }

  // ── Phase 0: resolve ──
  console.log("\n=== Phase 0: Resolve link ===");
  const resolveArgs = [path.join(SCRIPTS, "resolve-link.mjs"), args.url];
  if (args.placeUrl) resolveArgs.push("--place-url", args.placeUrl);
  const resolveOut = spawnSync(process.execPath, resolveArgs, { encoding: "utf8", cwd: REPO });
  if (resolveOut.stdout) process.stdout.write(resolveOut.stdout);
  if (resolveOut.stderr) process.stderr.write(resolveOut.stderr);
  if (resolveOut.status !== 0) die(1, "resolve-link failed (see message above).");
  const { runDir } = JSON.parse(resolveOut.stdout.trim().split("\n").pop());
  const env = { RESEARCH_RUN_DIR: runDir };
  log(runDir, `resolve ok → ${args.url}`);

  // ── Preflight: name the problem before any work (A2) ──
  const pre = await preflight({ needApify: args.source === "apify" });
  printChecks(pre);
  console.log("  environment: " + environmentRow(pre, !!process.env.APIFY_TOKEN));

  // ── Classify the photo/facts source — fall back ON PURPOSE (B1) ──
  let usedSource = args.source;
  const apifyUsable = args.source === "apify" && !!process.env.APIFY_TOKEN && netOk(pre);
  if (args.source === "apify" && !apifyUsable) {
    const why = !process.env.APIFY_TOKEN ? "APIFY_TOKEN not loaded (Part A1: check Researcher/.env is LF)" : "no network egress";
    if (args.strict) { writeStatus(runDir, { phase: "preflight", source: "apify", ok: false, error: why }); die(2, `Apify path unavailable: ${why}. Re-run with --source=browser, fix the cause, or use --strict off.`); }
    console.warn(`\nApify unavailable (${why}). Falling back to --source=browser.`);
    log(runDir, `apify unavailable: ${why} → browser fallback`);
    usedSource = "browser";
  }

  if (usedSource === "apify") {
    console.log("\n=== Phase 1+2A: Apify place + photos + reviews ===");
    if (!run("apify-place.mjs", env)) {
      if (args.strict) { writeStatus(runDir, { phase: "apify", source: "apify", ok: false, error: "apify call failed" }); die(2, "Apify call failed (see above). Re-run with --source=browser or --strict off."); }
      console.warn("Apify call failed — falling back to browser path.");
      log(runDir, "apify call failed → browser fallback");
      usedSource = "browser";
    } else {
      log(runDir, "apify ok");
    }
  }

  if (usedSource === "browser") {
    console.log("\n=== Browser fallback (agent step) ===");
    const placePath = path.join(runDir, "raw", "place.json");
    const photoPath = path.join(runDir, "raw", "photo-urls.json");
    const missing = [];
    if (!fs.existsSync(placePath)) missing.push(`raw/place.json — produce via: open the place URL in Chrome, run Researcher/scripts/extract-place.js (javascript_tool), save JSON there`);
    if (!fs.existsSync(photoPath)) missing.push(`raw/photo-urls.json — produce via: open Photos tabs, run Researcher/scripts/harvest-photos.js per tab, merge results there`);
    if (missing.length) {
      writeStatus(runDir, { phase: "browser", source: "browser", ok: false, error: "missing browser artifacts", missing });
      die(2, "Browser fallback needs these first:\n  - " + missing.join("\n  - ") + `\nRun folder: ${runDir}`);
    }
    log(runDir, "browser artifacts present");
  }

  // ── Phase 2C–5 ──
  console.log("\n=== Phase 2C: Download photos ===");
  if (!run("download-photos.mjs", env)) console.warn("download-photos reported issues (continuing — see coverage in CHECKLIST).");
  console.log("\n=== Phase 3: Website extraction ===");
  run("extract-website.mjs", env);
  console.log("\n=== Phase 4: Assemble (facts.json + content.json + research.json) ===");
  if (!run("assemble-research.mjs", env)) { writeStatus(runDir, { phase: "assemble", source: usedSource, ok: false }); die(1, "assemble failed."); }
  console.log("\n=== Phase 5: Verify → CHECKLIST.md + MISSING.md ===");
  run("verify-research.mjs", env);

  // ── status + counts ──
  const research = readJsonSafe(path.join(runDir, "research.json"), {});
  const manifest = readJsonSafe(path.join(runDir, "photos-manifest.json"), { coverage: {} });
  writeStatus(runDir, {
    phase: "done", source: usedSource, ok: true,
    counts: {
      photos: manifest.coverage?.downloaded ?? 0,
      reviews: (research.reviews || []).length,
      menuItems: (research.menu?.items || []).length,
    },
  });

  console.log(`\n✓ Research bundle ready: ${runDir}`);
  console.log("  Review CHECKLIST.md + MISSING.md; curate content.json before apply.");

  if (args.apply) {
    console.log(`\n=== Phase 6: Apply to template (--only ${args.only}) ===`);
    run("apply-to-template.mjs", env, ["--photos", args.photos, "--only", args.only]);
  } else {
    console.log("\nTo apply after review:");
    console.log(`  RESEARCH_RUN_DIR="${runDir}" node Researcher/scripts/apply-to-template.mjs --photos owner --only all`);
  }
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
