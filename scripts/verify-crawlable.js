/*
 * verify-crawlable.js — WS-E acceptance test (JS-disabled crawl check).
 *
 * Fetches the raw served HTML (no JavaScript executed) and asserts that the
 * SEO/AI requirements hold:
 *   - every menu item name, price, and description is present in the HTML,
 *   - exactly one valid application/ld+json block exists, containing a Menu
 *     with the full item count, Offer prices, and an aggregateRating,
 *   - canonical and og:url are absolute URLs.
 *
 * Usage:  node scripts/verify-crawlable.js [url]
 *         node scripts/verify-crawlable.js --file index.html   (check a local baked file)
 * Default url: http://localhost:8888/
 * Exit code 0 = pass, 1 = fail (suitable as a build/publish/CI gate).
 */

const argv = process.argv.slice(2);
const fileIdx = argv.indexOf("--file");
const FILE_ARG = fileIdx !== -1 ? argv[fileIdx + 1] : null;
const URL_ARG = (!FILE_ARG && argv[0] && !argv[0].startsWith("--")) ? argv[0] : "http://localhost:8888/";

/* Load the seed menu data (js/data.js + js/config.js) via a window shim,
 * so the expected values come from the single source of truth. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { readTextStrict } = require("./lib/safe-read.cjs");

function loadSeed() {
  const root = path.resolve(__dirname, "..");
  const shim = { window: {} };
  shim.window.window = shim.window;
  const ctx = vm.createContext(shim);
  for (const f of ["js/config.js", "js/data.js"]) {
    const code = readTextStrict(path.join(root, f));
    vm.runInContext("(function(window){" + code + "})(this.window)", ctx);
  }
  return shim.window;
}

function money(n, c, lang) {
  c = c || {};
  const num = Number(n).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", {
    minimumFractionDigits: c.decimals || 0,
    maximumFractionDigits: c.decimals || 0,
  });
  return c.position === "before" ? c.symbol + num : num + " " + c.symbol;
}

async function main() {
  const seed = loadSeed();
  const items = seed.MENU_ITEMS || [];
  const currency = (seed.SITE_CONFIG || {}).currency || {};

  const target = FILE_ARG ? FILE_ARG : URL_ARG;
  let html;
  if (FILE_ARG) {
    try {
      html = readTextStrict(path.resolve(process.cwd(), FILE_ARG)); // fail closed on a truncated baked file
    } catch (e) {
      console.error(`\n❌ verify-crawlable FAILED for ${FILE_ARG}\n  - UNREADABLE/INCOMPLETE — ${e.message}\n`);
      process.exit(1);
    }
  } else {
    const res = await fetch(URL_ARG);
    html = await res.text();
  }

  const failures = [];

  // 1. Every dish: name + price + description present in raw HTML.
  for (const it of items) {
    const name = it.name.en;
    const desc = it.desc.en;
    const price = money(it.price, currency, "en");
    if (!html.includes(name)) failures.push(`menu name missing: "${name}"`);
    if (!html.includes(desc)) failures.push(`menu description missing for: "${name}"`);
    if (!html.includes(price)) failures.push(`menu price missing for "${name}": expected "${price}"`);
  }

  // 2. Exactly one JSON-LD block, valid, with full Menu + aggregateRating.
  const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  if (blocks.length !== 1) {
    failures.push(`expected exactly 1 application/ld+json block, found ${blocks.length}`);
  } else {
    let data;
    try {
      data = JSON.parse(blocks[0][1]);
    } catch (e) {
      failures.push("JSON-LD did not parse: " + e.message);
    }
    if (data) {
      const graph = data["@graph"] || [];
      const menu = graph.find((n) => n["@type"] === "Menu");
      const restaurant = graph.find((n) => n["@type"] === "Restaurant");
      const ldItemCount = menu ? (menu.hasMenuSection || []).reduce((a, s) => a + (s.hasMenuItem || []).length, 0) : 0;
      if (!menu) failures.push("JSON-LD: no Menu node");
      if (ldItemCount !== items.length) failures.push(`JSON-LD menu item count ${ldItemCount} != live ${items.length}`);
      if (!restaurant || !restaurant.aggregateRating) failures.push("JSON-LD: missing aggregateRating");
      // spot-check an Offer price exists
      const firstWithPrice = menu && (menu.hasMenuSection || []).some((s) => (s.hasMenuItem || []).some((m) => m.offers && m.offers.price));
      if (!firstWithPrice) failures.push("JSON-LD: MenuItems missing Offer price");
    }
  }

  // 3. canonical + og:url absolute.
  const canonical = (html.match(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/i) || [])[1];
  const ogUrl = (html.match(/<meta[^>]*property="og:url"[^>]*content="([^"]+)"/i) || [])[1];
  if (!canonical || !/^https?:\/\//.test(canonical)) failures.push(`canonical not absolute: ${canonical || "(missing)"}`);
  if (!ogUrl || !/^https?:\/\//.test(ogUrl)) failures.push(`og:url not absolute: ${ogUrl || "(missing)"}`);

  // ---- report ----
  if (failures.length) {
    console.error(`\n❌ verify-crawlable FAILED (${failures.length}) for ${target}\n`);
    failures.forEach((f) => console.error("  - " + f));
    console.error("");
    process.exit(1);
  }
  console.log(`\n✅ verify-crawlable PASSED for ${target}`);
  console.log(`   ${items.length} dishes (name + price + description) in raw HTML`);
  console.log(`   1 valid JSON-LD graph with full Menu + aggregateRating`);
  console.log(`   canonical + og:url absolute\n`);
}

main().catch((e) => {
  console.error("verify-crawlable error: " + e.message);
  process.exit(1);
});
