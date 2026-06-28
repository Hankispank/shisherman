"use strict";
/*
 * verify-no-template-data.js — scrub gate (Point 1) + fail-closed (Part B5).
 *
 * Fails the build if any Golden-Lotus template data survives in the shipped
 * output, or if a REQUIRED field (order inbox / Web3Forms key / SEO baseUrl)
 * is still blank. Reads strictly (readTextStrict) and treats an unreadable /
 * incomplete file as a FAILURE, never a skip — a truncated read can never
 * cause a false pass. Code/markup comments are stripped before matching so a
 * stray comment can't block a deploy (real shipped strings are still scanned).
 *
 * Run after prebake (so the generated index.html / crawl files are scanned).
 * Usage:  node scripts/verify-no-template-data.js [--dir <baked-dir>]
 */
const fs = require("fs");
const path = require("path");
const { readTextStrict } = require("./lib/safe-read.cjs");

// Optional --dir to scan a baked OUT_DIR instead of the working tree.
const argv = process.argv.slice(2);
const dirIdx = argv.indexOf("--dir");
const BASE = dirIdx !== -1 ? path.resolve(process.cwd(), argv[dirIdx + 1]) : process.cwd();
const R = (p) => path.join(BASE, p);

// Tokens that must NOT appear in a tailored site's shipped output.
const FORBIDDEN = [
  "Golden Lotus", "goldenlotus",
  "84905123456", "+84 905 123 456",
  "riemer.lorenz@gmail.com",
  "861abb23-b489-4999-b152-45aa778c60fa",      // template Web3Forms key
  "15.8801", "108.3265",                        // template geo (exact demo coords)
  // Generic location/year tokens (street, city, founding year) are intentionally NOT
  // forbidden — a real restaurant may legitimately share the demo's city/street/year
  // (e.g. another Hội An venue). Un-tailored content is still caught by the brand,
  // phone, email, Web3Forms key, geo and reviewer names below.
  "Grandma Hoa", "Bà Hoa",                      // template story (specific)
  "Emma · 🇬🇧", "Kenji · 🇯🇵", "Sofia · 🇪🇸",      // template reviewer names
  "GL-", "example.com",
];
// Files/dirs to scan (the shipped surface). Plans/, docs/, node_modules/, .git/ are skipped.
const ROOTS = ["index.html", "admin", "js", "css", "llms.txt", "sitemap.xml", "robots.txt"];
// Also fail if a REQUIRED field is still blank/placeholder.
const REQUIRED_NONBLANK = {
  "js/config.js": [/email:\s*""/, /web3formsKey:\s*""/],
  "js/seo.js": [/baseUrl:\s*""/],
  // Block a half-tailored bundle: placeholder/unpriced dish, or untranslated VI.
  "js/data.js": [/Signature dish at /, /price:\s*0\b/],
  "js/i18n.js": [/\[VI — review\]/],
};

function walk(p, out) {
  const s = fs.statSync(p);
  if (s.isDirectory()) fs.readdirSync(p).forEach((f) => walk(path.join(p, f), out));
  else if (/\.(html|js|css|txt|xml|json)$/.test(p)) out.push(p);
}

// Strip comments so a stray comment can't block, while real shipped strings stay scanned.
function stripComments(file, txt) {
  if (/\.(js|css)$/.test(file)) {
    return txt.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  }
  if (/\.html?$/.test(file)) {
    return txt.replace(/<!--[\s\S]*?-->/g, " ");
  }
  return txt;
}

const fail = [];
const files = [];
ROOTS.forEach((r) => { const p = R(r); if (fs.existsSync(p)) walk(p, files); });

for (const f of files) {
  let txt;
  try {
    txt = readTextStrict(f);
  } catch (e) {
    fail.push(`${path.relative(BASE, f)}: UNREADABLE/INCOMPLETE — ${e.message}`); // fail closed
    continue;
  }
  const scan = stripComments(f, txt);
  for (const tok of FORBIDDEN) {
    if (scan.includes(tok)) fail.push(`${path.relative(BASE, f)}: contains "${tok}"`);
  }
}

for (const [rel, pats] of Object.entries(REQUIRED_NONBLANK)) {
  const f = R(rel);
  if (fs.existsSync(f)) {
    let txt;
    try {
      txt = readTextStrict(f);
    } catch (e) {
      fail.push(`${rel}: UNREADABLE/INCOMPLETE — ${e.message}`);
      continue;
    }
    pats.forEach((rx) => { if (rx.test(txt)) fail.push(`${rel}: required field still blank/placeholder (${rx})`); });
  }
}

if (fail.length) {
  console.error("✗ Template data still present (" + fail.length + "):\n - " + fail.join("\n - "));
  console.error("\nFix: tailor js/config.js, js/i18n.js, js/data.js (+ js/seo.js baseUrl) to this restaurant — see docs/NEW_SITE_CHECKLIST.md.");
  process.exit(1);
}
console.log("✓ No template-restaurant data found.");
process.exit(0);
