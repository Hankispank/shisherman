#!/usr/bin/env node
"use strict";
/**
 * apply-to-template.mjs — Phase 6: research.json → template SSOT (js/config.js, seo.js, data.js, i18n.js)
 * Leaves owner-supplied blanks (email, web3formsKey, whatsapp, zalo, baseUrl) empty intentionally.
 *
 * Usage: RESEARCH_RUN_DIR=... node apply-to-template.mjs [--photos owner|all|none]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { readJsonStrict, readTextStrict } from "./lib/io.mjs";
import { validateResearch } from "./lib/schema.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// TEMPLATE_ROOT lets the test target a throwaway copy; defaults to the real template.
const ROOT = process.env.TEMPLATE_ROOT || path.resolve(__dirname, "..", "..");
const ASSETS = path.join(ROOT, "assets", "research");

function escJs(s) {
  return String(s ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "");
}

// Scalar fields only (string/number). Object/array literals use replaceBalanced.
function setField(src, field, value) {
  const rx = new RegExp(`(\\b${field}\\s*:\\s*)("(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*'|-?[\\d.]+)`, "m");
  const repl = typeof value === "number" ? `$1${value}` : `$1"${escJs(value)}"`;
  return rx.test(src) ? src.replace(rx, repl) : src;
}

// Replace a `key: [...]` or `key: {...}` value using a balanced-bracket walk that
// respects nesting and brackets inside strings (the inner-`]` regex bug, Fix 1).
function replaceBalanced(src, key, valueStr) {
  const m = new RegExp(`(^|[\\s{,])(${key}\\s*:\\s*)([\\[{])`, "m").exec(src);
  if (!m) return src; // key absent → leave file unchanged
  const open = m[3];
  const close = open === "[" ? "]" : "}";
  const valStart = m.index + m[1].length + m[2].length; // index of the opening bracket
  let depth = 0, i = valStart, inStr = false, q = "";
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === q && src[i - 1] !== "\\") inStr = false; continue; }
    if (c === '"' || c === "'") { inStr = true; q = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) { i++; break; }
  }
  return src.slice(0, valStart) + valueStr + src.slice(i);
}

// Patch i18n VALUES scoped to one language object block (en/vi), so EN and VI
// of a shared key don't cross-contaminate (Fix 3).
function patchI18nLang(src, lang, pairs) {
  const m = new RegExp(`(^|[{,]\\s*)(${lang}\\s*:\\s*)\\{`, "m").exec(src);
  if (!m) return src;
  const open = m.index + m[1].length + m[2].length; // index of '{'
  let depth = 0, i = open, inStr = false, q = "";
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === q && src[i - 1] !== "\\") inStr = false; continue; }
    if (c === '"' || c === "'") { inStr = true; q = c; continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) { i++; break; }
  }
  let block = src.slice(open, i);
  for (const [key, val] of Object.entries(pairs)) {
    const rx = new RegExp(`("${key.replace(/\./g, "\\.")}"\\s*:\\s*)"(?:\\\\.|[^"\\\\])*"`);
    block = block.replace(rx, `$1"${escJs(val)}"`);
  }
  return src.slice(0, open) + block + src.slice(i);
}

function formatJsObject(obj, indent = 2) {
  return JSON.stringify(obj, null, indent); // quoted keys are valid JS
}

// Replace a single `window.NAME = [...]` / `{...}` assignment in place (for
// selective apply, so --only gallery touches GALLERY and nothing else, D3).
function replaceWindowAssign(src, name, valueStr) {
  const m = new RegExp(`(window\\.${name}\\s*=\\s*)([\\[{])`, "m").exec(src);
  if (!m) return src;
  const open = m[2];
  const close = open === "[" ? "]" : "}";
  const valStart = m.index + m[1].length;
  let depth = 0, i = valStart, inStr = false, q = "";
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === q && src[i - 1] !== "\\") inStr = false; continue; }
    if (c === '"' || c === "'" || c === "`") { inStr = true; q = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) { i++; break; }
  }
  return src.slice(0, valStart) + valueStr + src.slice(i);
}

async function main() {
  const runDir = process.env.RESEARCH_RUN_DIR;
  if (!runDir) throw new Error("Set RESEARCH_RUN_DIR");

  const photoMode = process.argv.includes("--photos")
    ? process.argv[process.argv.indexOf("--photos") + 1]
    : "owner";

  // D3 — selective apply. --only facts|menu|gallery|reviews|copy|all (default all).
  const only = process.argv.includes("--only")
    ? process.argv[process.argv.indexOf("--only") + 1]
    : "all";
  const VALID_ONLY = ["facts", "menu", "gallery", "reviews", "copy", "all"];
  if (!VALID_ONLY.includes(only)) throw new Error(`--only must be one of: ${VALID_ONLY.join(", ")}`);
  const want = (s) => only === "all" || only === s;

  const research = readJsonStrict(path.join(runDir, "research.json"));
  const errors = validateResearch(research);
  if (errors.length) throw new Error("Invalid research.json:\n - " + errors.join("\n - "));

  const cfg = research.config;
  const seo = research.seo;
  const touched = [];

  // ── config.js + seo.js (facts) ──
  if (want("facts")) {
  let configJs = readTextStrict(path.join(ROOT, "js", "config.js"));
  configJs = setField(configJs, "name", cfg.name);
  configJs = setField(configJs, "shortName", cfg.shortName || cfg.name);
  configJs = setField(configJs, "telephoneDisplay", cfg.telephoneDisplay || "");
  configJs = setField(configJs, "telephoneHref", cfg.telephoneHref || "");
  configJs = setField(configJs, "email_public", cfg.email_public || ""); // Fix 6: always write (blank if absent)
  configJs = setField(configJs, "address", cfg.address);
  configJs = setField(configJs, "mapEmbedSrc", cfg.mapEmbedSrc);
  configJs = setField(configJs, "directionsHref", cfg.directionsHref);
  configJs = setField(configJs, "logo", cfg.logo || "🍽️");
  configJs = replaceBalanced(configJs, "geo", JSON.stringify(cfg.geo));
  configJs = replaceBalanced(configJs, "hours", JSON.stringify(cfg.hours));
  configJs = replaceBalanced(configJs, "currency", JSON.stringify(cfg.currency));
  // Owner-supplied — blank them so no template demo values (e.g. the demo phone) survive.
  configJs = setField(configJs, "whatsapp", "");
  configJs = setField(configJs, "zalo", "");
  configJs = setField(configJs, "email", "");
  configJs = setField(configJs, "web3formsKey", "");
  fs.writeFileSync(path.join(ROOT, "js", "config.js"), configJs, "utf8");

  let seoJs = readTextStrict(path.join(ROOT, "js", "seo.js"));
  seoJs = setField(seoJs, "priceRange", seo.priceRange || "$$");
  seoJs = replaceBalanced(seoJs, "servesCuisine", JSON.stringify(seo.servesCuisine || []));
  seoJs = replaceBalanced(seoJs, "sameAs", JSON.stringify(seo.sameAs || []));
  // baseUrl stays "" until owner sets — scrub gate enforces
  fs.writeFileSync(path.join(ROOT, "js", "seo.js"), seoJs, "utf8");
  touched.push("config.js", "seo.js");
  }

  // ── gallery photos (needed for gallery/all) ──
  let gallery = [];
  if (want("gallery")) {
    const manifest = readJsonStrict(path.join(runDir, research.photos?.manifest || "photos-manifest.json"));
    const selectedPhotos = (manifest.photos || []).filter((p) => {
      if (!p.localPath) return false;
      if (photoMode === "none") return false;
      if (photoMode === "owner") return p.source === "owner";
      return true;
    });
    fs.mkdirSync(ASSETS, { recursive: true });
    for (const p of selectedPhotos.slice(0, 12)) {
      const srcName = path.basename(p.localPath);
      fs.copyFileSync(path.join(runDir, p.localPath), path.join(ASSETS, srcName));
      gallery.push({
        type: "image",
        url: `assets/research/${srcName}`,
        alt: { en: p.category || "Restaurant photo", vi: p.category || "Ảnh nhà hàng" },
      });
    }
    // No emoji fallback — galleryItemHTML no longer renders emoji tiles.
  }

  const reviewsArr = (research.reviews || []).map((r) => ({
    stars: r.stars || 5,
    name: r.name,
    text: r.text?.en ? r.text : { en: r.text || "", vi: r.text || "" },
    url: r.url || "",
    source: r.source || "",
  }));

  // ── data.js (menu / gallery / reviews) ──
  if (want("menu") || want("gallery") || want("reviews")) {
    if (only === "all") {
      // Initial fill — regenerate the whole file from research.
      const dataJs = `/*
 * ============================================================
 *  EDITABLE FILE — menu, gallery & review content
 * ------------------------------------------------------------
 *  Filled by Researcher apply step. See Researcher/runs/<slug>/research.json
 * ============================================================
 */
window.MENU_CATEGORIES = ${formatJsObject(research.menu.categories, 2)};

window.MENU_ITEMS = ${formatJsObject(research.menu.items, 2)};

window.GALLERY = ${formatJsObject(gallery, 2)};

window.REVIEWS = ${formatJsObject(reviewsArr, 2)};
`;
      fs.writeFileSync(path.join(ROOT, "js", "data.js"), dataJs, "utf8");
    } else {
      // Selective — patch ONLY the targeted window.* assignment(s) in place.
      let dataJs = readTextStrict(path.join(ROOT, "js", "data.js"));
      if (want("menu")) {
        dataJs = replaceWindowAssign(dataJs, "MENU_CATEGORIES", formatJsObject(research.menu.categories, 2));
        dataJs = replaceWindowAssign(dataJs, "MENU_ITEMS", formatJsObject(research.menu.items, 2));
      }
      if (want("gallery")) dataJs = replaceWindowAssign(dataJs, "GALLERY", formatJsObject(gallery, 2));
      if (want("reviews")) dataJs = replaceWindowAssign(dataJs, "REVIEWS", formatJsObject(reviewsArr, 2));
      fs.writeFileSync(path.join(ROOT, "js", "data.js"), dataJs, "utf8");
    }
    touched.push("data.js");
  }

  // ── i18n.js (copy) ──
  if (want("copy")) {
    let i18nJs = readTextStrict(path.join(ROOT, "js", "i18n.js"));
    if (research.i18n?.en) i18nJs = patchI18nLang(i18nJs, "en", research.i18n.en);
    if (research.i18n?.vi) i18nJs = patchI18nLang(i18nJs, "vi", research.i18n.vi);
    fs.writeFileSync(path.join(ROOT, "js", "i18n.js"), i18nJs, "utf8");
    touched.push("i18n.js");
  }

  console.log(`Applied research to template SSOT (--only ${only}).`);
  console.log("  updated: " + (touched.join(", ") || "(nothing)"));
  if (want("gallery")) console.log(`  ${gallery.length} photos copied to assets/research/`);
  if (want("facts")) console.log("  LEFT BLANK (owner must set): config.email, config.web3formsKey, seo.baseUrl, whatsapp, zalo");
  console.log("\nNext: set owner fields, then run: npm run build");
}

main().catch((e) => {
  console.error("apply-to-template failed:", e.message || e);
  process.exit(1);
});
