#!/usr/bin/env node
"use strict";
/**
 * apply.test.mjs — end-to-end test for the Researcher apply step + the 6 fixes.
 *
 * Builds a fixture run dir + a throwaway TEMPLATE_ROOT copy, runs apply against it,
 * and asserts: config.js stays valid JS (Fix 1), GALLERY tiles render (Fix 2),
 * EN/VI don't cross-contaminate (Fix 3), only owner photos copied (Fix 4),
 * blanks preserved + no template data survives (Fix 6), and once the owner fills
 * the required fields the full template gate passes green with a rendering gallery.
 *
 * Run: node Researcher/scripts/test/apply.test.mjs   (or: npm run test:apply)
 */
import assert from "assert";
import fs from "fs";
import os from "os";
import path from "path";
import { spawnSync } from "child_process";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..", "..", ".."); // .../Vietbuilder
const APPLY = path.join(REPO, "Researcher", "scripts", "apply-to-template.mjs");

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), "researcher-apply-"));
const RUN = path.join(tmpBase, "run");
const ROOT = path.join(tmpBase, "template");

function node(args, opts = {}) {
  return spawnSync(process.execPath, args, { encoding: "utf8", ...opts });
}

// Eval the seed window.* files (config/data/i18n) into a shim to read values back.
function loadGlobals(rootDir, files) {
  const noop = () => {};
  const doc = {
    addEventListener: noop, documentElement: {}, title: "",
    querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
    createElement: () => ({ setAttribute: noop, appendChild: noop, style: {}, classList: { add: noop, remove: noop, toggle: noop } }),
    head: { querySelector: () => null, appendChild: noop }, body: {},
  };
  const win = { localStorage: { getItem: () => null, setItem: noop }, navigator: { language: "en" }, document: doc, location: { origin: "", pathname: "/", href: "" } };
  win.window = win;
  for (const f of files) {
    const code = fs.readFileSync(path.join(rootDir, "js", f), "utf8");
    new Function("window", "localStorage", "navigator", "document", "console", code)(win, win.localStorage, win.navigator, win.document, console);
  }
  return win;
}

function setBlankField(file, field, value) {
  let t = fs.readFileSync(file, "utf8");
  t = t.replace(new RegExp(`(\\b${field}\\s*:\\s*)""`), `$1"${value}"`);
  fs.writeFileSync(file, t, "utf8");
}

try {
  // ── 1. Copy the template into a throwaway TEMPLATE_ROOT ──
  fs.mkdirSync(ROOT, { recursive: true });
  for (const d of ["js", "admin", "css", "netlify", "scripts"]) {
    fs.cpSync(path.join(REPO, d), path.join(ROOT, d), { recursive: true });
  }
  fs.copyFileSync(path.join(REPO, "index.html"), path.join(ROOT, "index.html"));
  fs.copyFileSync(path.join(REPO, "package.json"), path.join(ROOT, "package.json"));

  // ── 2. Fixture run dir: research.json + 4 photos (2 owner, 2 user) ──
  fs.mkdirSync(path.join(RUN, "photos"), { recursive: true });
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]); // minimal JPEG
  for (const n of ["owner-001.jpg", "owner-002.jpg", "user-001.jpg", "user-002.jpg"]) {
    fs.writeFileSync(path.join(RUN, "photos", n), jpg);
  }
  fs.writeFileSync(path.join(RUN, "photos-manifest.json"), JSON.stringify({
    photos: [
      { id: "o1", category: "By owner", source: "owner", localPath: "photos/owner-001.jpg", originalUrl: "http://x/o1", bytes: 4 },
      { id: "o2", category: "By owner", source: "owner", localPath: "photos/owner-002.jpg", originalUrl: "http://x/o2", bytes: 4 },
      { id: "u1", category: "Food", source: "user", localPath: "photos/user-001.jpg", originalUrl: "http://x/u1", bytes: 4 },
      { id: "u2", category: "Food", source: "user", localPath: "photos/user-002.jpg", originalUrl: "http://x/u2", bytes: 4 },
    ],
    coverage: { downloaded: 4, ownerCount: 2, userCount: 2 },
  }, null, 2));

  const research = {
    config: {
      name: "Pho Test House", shortName: "Pho Test House",
      whatsapp: "", zalo: "", email: "", web3formsKey: "",
      endpoint: "https://api.web3forms.com/submit",
      currency: { code: "VND", symbol: "₫", position: "after", decimals: 0 },
      telephoneDisplay: "+1 555 0100", telephoneHref: "15550100",
      email_public: "", // blank on purpose → exercises Fix 6 (template default must not leak)
      address: "1 Test Road, District 1, Hanoi",
      geo: { lat: 21.0285, lng: 105.8542 },
      hours: [
        { days: ["Mon", "Tue", "Wed", "Thu", "Fri"], opens: "09:00", closes: "21:00" },
        { days: ["Sat", "Sun"], opens: "10:00", closes: "22:00" },
      ],
      mapEmbedSrc: "https://www.google.com/maps?q=Hanoi&output=embed",
      directionsHref: "https://www.google.com/maps/search/?api=1&query=Hanoi",
      logo: "🍜",
    },
    seo: { baseUrl: "", ogImage: "", priceRange: "$$", servesCuisine: ["Vietnamese", "Noodles"], acceptedPayments: ["Cash"], sameAs: ["https://facebook.com/photest"] },
    i18n: {
      en: {
        "meta.title": "Pho Test House — Hanoi Kitchen",
        "meta.description": "Pho Test House serves fresh Vietnamese food in Hanoi.",
        "hero.eyebrow": "Hanoi", "hero.title": "Welcome to Pho Test House",
        "about.p1": "Pho Test House opened recently with fresh family recipes.",
        "visit.title": "Visit Pho Test House",
        "faq.a6": "Find us at 1 Test Road, District 1, Hanoi.",
      },
      vi: {
        "meta.title": "Phở Test House — Bếp Hà Nội",
        "meta.description": "Phở Test House phục vụ món Việt tươi ngon tại Hà Nội.",
        "hero.eyebrow": "Hà Nội", "hero.title": "Chào mừng đến Phở Test House",
        "about.p1": "Phở Test House mới mở với công thức gia đình tươi mới.",
        "visit.title": "Ghé thăm Phở Test House",
        "faq.a6": "Tìm chúng tôi tại 1 Test Road, Quận 1, Hà Nội.",
      },
    },
    menu: {
      categories: [
        { id: "popular", name: { en: "Popular", vi: "Phổ biến" } },
        { id: "noodles", name: { en: "Noodles", vi: "Mì" } },
      ],
      items: [
        { id: "pho-test", cat: "popular", price: 50000, tags: ["popular"], name: { en: "Pho Test Bowl", vi: "Tô Phở Test" }, desc: { en: "Rice noodle soup with fresh herbs.", vi: "Phở với rau thơm tươi." } },
        { id: "spring-roll", cat: "noodles", price: 30000, tags: [], name: { en: "Fresh Spring Roll", vi: "Gỏi Cuốn Tươi" }, desc: { en: "Shrimp and herb rolls.", vi: "Cuốn tôm và rau." } },
      ],
    },
    reviews: [
      { stars: 5, name: "Anna", text: { en: "Lovely food and service!", vi: "Món ăn và phục vụ tuyệt vời!" } },
      { stars: 4, name: "Ben", text: { en: "Great little spot.", vi: "Quán nhỏ tuyệt vời." } },
    ],
    photos: { manifest: "photos-manifest.json", ownerCount: 2, userCount: 2, coverage: {} },
    _meta: { mapsUrl: "https://maps.google.com/test", website: "https://photest.app", retrievedAt: new Date().toISOString(), fieldSources: { "i18n.en": "drafted", "i18n.vi": "drafted" } },
  };
  fs.writeFileSync(path.join(RUN, "research.json"), JSON.stringify(research, null, 2));

  // ── 3. Run apply against the throwaway template ──
  const ap = node([APPLY, "--photos", "owner"], { env: { ...process.env, TEMPLATE_ROOT: ROOT, RESEARCH_RUN_DIR: RUN } });
  process.stdout.write(ap.stdout || "");
  if (ap.status !== 0) throw new Error("apply failed:\n" + (ap.stderr || ""));

  // ── 4. Assertions ──
  // Fix 1 — config.js is still valid JS (hours/geo/currency not corrupted)
  const chk = node(["--check", path.join(ROOT, "js", "config.js")]);
  assert.strictEqual(chk.status, 0, "Fix 1: config.js is not valid JS:\n" + chk.stderr);

  const g = loadGlobals(ROOT, ["config.js", "data.js", "i18n.js"]);

  // Fix 2 — every GALLERY tile is an image tile with assets/research url + bilingual alt
  assert.ok(Array.isArray(g.GALLERY) && g.GALLERY.length === 2, "Fix 2: expected 2 gallery tiles, got " + (g.GALLERY || []).length);
  for (const t of g.GALLERY) {
    assert.strictEqual(t.type, "image", "Fix 2: tile.type must be 'image'");
    assert.ok(String(t.url).startsWith("assets/research/"), "Fix 2: tile.url must point to assets/research/");
    assert.ok(t.alt && t.alt.en, "Fix 2: tile.alt.en must be present");
  }

  // Fix 3 — EN/VI distinct, each equals the fixture (no cross-contamination)
  assert.notStrictEqual(g.TRANSLATIONS.en["meta.title"], g.TRANSLATIONS.vi["meta.title"], "Fix 3: EN and VI meta.title must differ");
  assert.strictEqual(g.TRANSLATIONS.en["meta.title"], research.i18n.en["meta.title"], "Fix 3: EN meta.title mismatch");
  assert.strictEqual(g.TRANSLATIONS.vi["meta.title"], research.i18n.vi["meta.title"], "Fix 3: VI meta.title mismatch");
  assert.strictEqual(g.TRANSLATIONS.en["visit.title"], "Visit Pho Test House", "Fix 3: EN visit.title mismatch");

  // Blanks preserved by apply
  assert.strictEqual(g.SITE_CONFIG.email, "", "email must be left blank");
  assert.strictEqual(g.SITE_CONFIG.web3formsKey, "", "web3formsKey must be left blank");
  assert.strictEqual(g.SITE_CONFIG.whatsapp, "", "whatsapp must be blanked (no demo phone)");
  // Fix 6 — email_public always written (blank here), so the template default cannot leak
  assert.strictEqual(g.SITE_CONFIG.email_public, "", "Fix 6: email_public must be blanked, not left as template default");

  // Fix 4 — only the 2 owner photos copied
  const copied = fs.readdirSync(path.join(ROOT, "assets", "research")).filter((f) => f.endsWith(".jpg"));
  assert.strictEqual(copied.length, 2, "Fix 4: expected exactly 2 owner photos, got " + copied.length);

  // ── 5. Owner fills required fields → full gate must pass green ──
  setBlankField(path.join(ROOT, "js", "config.js"), "email", "orders@photest.app");
  setBlankField(path.join(ROOT, "js", "config.js"), "web3formsKey", "test-key-xyz");
  setBlankField(path.join(ROOT, "js", "seo.js"), "baseUrl", "https://photest.app");

  const prebake = node([path.join(ROOT, "scripts", "prebake.mjs")], { cwd: ROOT, env: { ...process.env, URL: "https://photest.app" } });
  if (prebake.status !== 0) throw new Error("prebake failed:\n" + (prebake.stderr || prebake.stdout));

  const vc = node([path.join(ROOT, "scripts", "verify-crawlable.js"), "--file", "index.html"], { cwd: ROOT });
  assert.strictEqual(vc.status, 0, "verify-crawlable failed:\n" + (vc.stdout || "") + (vc.stderr || ""));

  const scrub = node([path.join(ROOT, "scripts", "verify-no-template-data.js")], { cwd: ROOT });
  assert.strictEqual(scrub.status, 0, "Fix 6/scrub: template data survived:\n" + (scrub.stdout || "") + (scrub.stderr || ""));

  // Gallery actually renders in the baked output
  const baked = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(baked.includes('<img src="assets/research/'), "baked index.html must contain a rendered gallery <img>");

  console.log("\n✓ apply.test.mjs passed — Fixes 1–6 verified + full template gate green with rendering gallery.");
} finally {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}
