# Implementation Plan — Make the Template Safely Re-skinnable (4 fixes)

**Project:** Golden Lotus restaurant template
**Goal:** guarantee a copied template can be tailored to a new restaurant with **no
Golden-Lotus data left anywhere** (site, SEO, admin, order IDs, fallback files).
**Covers the 4 prioritized fixes from `template-adaptation-gap-analysis.md`:**
1. Scrub gate that blocks deploys if template data survives.
2. Single source of truth (SSOT) for all business facts.
3. Bake visible text/facts from the data files (not hard-coded HTML).
4. Neutralize dangerous defaults + de-brand the locked file + fold missed files into the process.
**Status:** implementation plan only (no project code changed). Snippets are guidance.

**Build order:** do **Point 2 → Point 3 → Point 1 → Point 4**. (SSOT first so the bake and the
scrub have one place to read; scrub last so it validates the finished pipeline.) Point 1 alone
already delivers the guarantee if you need a quick win — it can also ship first and standalone.

---

## POINT 2 — Single source of truth for business facts

**Problem:** name/phone/email/address/geo/hours are duplicated across `config.js`, `seo.js`,
`index.html`, and `admin/admin.html`. **Fix:** one object owns every fact; everything else reads
or is filled from it.

### 2.1 Make `js/config.js` the SSOT

Extend `window.SITE_CONFIG` to hold **every** business fact (add the bold ones):

```js
window.SITE_CONFIG = {
  name: "Golden Lotus",
  shortName: "Golden Lotus",          // used for order-ID prefix + titles (Point 4)
  whatsapp: "84905123456",
  zalo: "84905123456",
  email: "",                          // ← Point 4: blank by default (was a real inbox)
  web3formsKey: "",                   // ← Point 4: blank by default (was a real live key)
  currency: { code: "VND", symbol: "₫", position: "after", decimals: 0 },

  // ── contact + location (previously hard-coded in HTML / duplicated in seo.js) ──
  telephoneDisplay: "+84 905 123 456",                 // shown to humans
  telephoneHref:    "+84905123456",                    // tel:/wa.me digits
  email_public:     "hello@goldenlotus.example",       // shown in Visit/footer (may differ from order inbox)
  address:          "12 Trần Phú, Old Town, Hội An, Vietnam",
  geo:              { lat: 15.8801, lng: 108.3265 },
  hours: [{ days: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], opens: "10:00", closes: "22:00" }],
  mapEmbedSrc:      "https://www.google.com/maps?q=Hoi%20An%20Old%20Town&output=embed",
  directionsHref:   "https://www.google.com/maps/search/?api=1&query=Hoi+An+Old+Town",
  logo:             "🪷",
};
```

### 2.2 Make `js/seo.js` READ from config instead of re-declaring facts

In `js/seo.js`, delete the duplicated literals and reference config (config loads first, so
`window.SITE_CONFIG` exists):

```js
var C = window.SITE_CONFIG || {};
window.SEO_CONFIG = {
  baseUrl: "",                 // per-site (Point 4 checklist)
  ogImage: "",                 // per-site
  priceRange: "$$",
  servesCuisine: ["Vietnamese"],
  acceptedPayments: ["Cash", "Credit Card"],
  sameAs: [],
  // pulled from SSOT — do NOT re-type these:
  geo:        C.geo,
  address:    C.address,
  telephone:  C.telephoneDisplay,
  openingHours: (C.hours || []).map(function (h) {
    return { days: h.days, opens: h.opens, closes: h.closes };
  }),
};
```

Result: address/phone/geo/hours now exist in exactly **one** place.

### 2.3 Tag the non-translated facts in `index.html` (and `admin/admin.html`) with `data-fact`

These values are not `data-i18n` text — they're contact facts and links. Add a `data-fact`
attribute so the bake (Point 3) can fill them from config, and keep the current value only as a
visible default. Exact edits:

`index.html` (Visit block ~L303–324, footer ~L345–359, title L6, map L330, favicon L25):

```html
<!-- Visit -->
<span data-fact="address">12 Trần Phú, Old Town, Hội An, Vietnam</span>
<a data-fact="tel"   href="tel:+84905123456">+84 905 123 456</a>
<a data-fact="email" href="mailto:hello@goldenlotus.example">hello@goldenlotus.example</a>
<a data-fact="directions" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=Hoi+An+Old+Town" data-i18n="visit.directions">Get directions</a>
<a data-fact="whatsapp"   target="_blank" rel="noopener" href="https://wa.me/84905123456" data-i18n="visit.whatsapp">Chat on WhatsApp</a>
<iframe data-fact="mapSrc" ... src="https://www.google.com/maps?q=Hoi%20An%20Old%20Town&output=embed"></iframe>
<!-- Footer -->
<strong data-fact="name">Golden Lotus</strong>
<span>© <span id="year"></span> <span data-fact="name">Golden Lotus</span>.</span>
<a data-fact="tel"   href="tel:+84905123456">+84 905 123 456</a>
<a data-fact="email" href="mailto:hello@goldenlotus.example">hello@goldenlotus.example</a>
<!-- Nav + favicon -->
<span class="nav__logo-mark" data-fact="logo">🪷</span>
<span class="nav__logo-text" data-fact="name">Golden Lotus</span>
<!-- favicon: leave the emoji but document it as filled from cfg.logo at build (Point 3.3) -->
```

Make the **same** edits in `admin/admin.html` (it duplicates the Visit/footer/title/logo — lines
255–317). This is the file the old checklist forgot; tagging it means the bake cleans it too.

> Note: the `data-i18n` text nodes (hero, about, FAQ, visit labels) stay as-is — Point 3.2 fills
> them from `i18n.js`. After Points 2–3, the only restaurant data an agent edits is in
> `config.js`, `data.js`, and `i18n.js`.

---

## POINT 3 — Bake visible text + facts from the data files

**Problem:** the edge bake only swaps the menu/reviews/gallery grids + JSON-LD; the hero/about/
FAQ/Visit/footer/title text stays as hard-coded HTML, so editing `i18n.js`/config doesn't change
the crawlable page. **Fix:** apply `data-i18n` and `data-fact` into the HTML during the bake.

### 3.1 Add two shared helpers (used by both the edge bake and the build prebake)

Put these in a small module both sides import (e.g. append to `js/render-core.js` so
`RenderCore.applyI18n` / `applyFacts` exist, keeping one source of truth):

```js
function escHtml(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function attr(s){return String(s==null?"":s).replace(/"/g,"&quot;");}

// Replace inner text of every element carrying data-i18n, and fill data-i18n-ph placeholders.
function applyI18n(html, T, lang){
  var dict = Object.assign({}, T.en || {}, T[lang] || {});
  html = html.replace(
    /(<([a-zA-Z0-9]+)([^>]*?)\sdata-i18n="([^"]+)"([^>]*)>)([\s\S]*?)(<\/\2>)/g,
    function(m, open, tag, pre, key, post, inner, close){
      return dict[key] == null ? m : open + escHtml(dict[key]) + close;
    });
  html = html.replace(/data-i18n-ph="([^"]+)"/g, function(m, key){
    return dict[key] == null ? m : 'data-i18n-ph="'+key+'" placeholder="'+attr(dict[key])+'"';
  });
  return html;
}

// Fill data-fact elements (text + the relevant href/src) from SITE_CONFIG.
function applyFacts(html, cfg){
  var text = { name: cfg.name, address: cfg.address, logo: cfg.logo,
               tel: cfg.telephoneDisplay, email: cfg.email_public };
  // element inner text
  html = html.replace(/(<([a-zA-Z0-9]+)([^>]*?)\sdata-fact="([^"]+)"([^>]*)>)([\s\S]*?)(<\/\2>)/g,
    function(m, open, tag, pre, name, post, inner, close){
      return text[name] == null ? m : open + escHtml(text[name]) + close;
    });
  // href/src on tagged links/iframes
  html = html.replace(/(<a[^>]*\sdata-fact="tel"[^>]*\shref=")[^"]*(")/g,        '$1tel:'+attr(cfg.telephoneHref)+'$2');
  html = html.replace(/(<a[^>]*\sdata-fact="email"[^>]*\shref=")[^"]*(")/g,      '$1mailto:'+attr(cfg.email_public)+'$2');
  html = html.replace(/(<a[^>]*\sdata-fact="whatsapp"[^>]*\shref=")[^"]*(")/g,   '$1https://wa.me/'+attr(cfg.telephoneHref)+'$2');
  html = html.replace(/(<a[^>]*\sdata-fact="directions"[^>]*\shref=")[^"]*(")/g, '$1'+attr(cfg.directionsHref)+'$2');
  html = html.replace(/(<iframe[^>]*\sdata-fact="mapSrc"[^>]*\ssrc=")[^"]*(")/g, '$1'+attr(cfg.mapEmbedSrc)+'$2');
  // <title> + favicon emoji
  html = html.replace(/(<title[^>]*>)[\s\S]*?(<\/title>)/, '$1'+escHtml((T_TITLE))+'$2'); // see note
  return html;
}
```

(For `<title>`, pass the resolved `meta.title` translation in; the `data-i18n="meta.title"` on
the `<title>` is already handled by `applyI18n`, so the explicit title line is optional.)

### 3.2 Call them in the edge bake (`netlify/edge-functions/render.js`, `bakeHtml`)

After the existing grid `.replace(...)` chain and **before** `return html;`, add:

```js
html = shim.RenderCore.applyI18n(html, shim.TRANSLATIONS, lang);
html = shim.RenderCore.applyFacts(html, shim.SITE_CONFIG);
```

Now the served HTML reflects `i18n.js`/`config.js` for every text node and contact fact —
including admin-published overrides already merged into the shim.

### 3.3 Do the same at build time (`scripts/prebake.js`) for the static fallback

The prebake script from `seo-ai-followup-plan.md` P2 must run the identical two calls so the
committed/deployed static `index.html` **and** `admin/admin.html` are filled from config — no JS
or edge required. Process both files:

```js
for (const file of ["index.html", "admin/admin.html"]) {
  let html = fs.readFileSync(file, "utf8");
  html = RenderCore.applyI18n(html, TRANSLATIONS, "en");
  html = RenderCore.applyFacts(html, SITE_CONFIG);
  // (index.html also gets the menu/reviews/JSON-LD bake from P2)
  fs.writeFileSync(file, html);
}
```

**Caveat to document:** `applyI18n`'s text regex assumes a `data-i18n` element does not contain a
nested same-named tag. That holds for the current markup; the Point 1 scrub check is the backstop
if a future edit breaks the assumption.

---

## POINT 1 — Scrub gate: block deploys if template data survives

**Problem:** nothing verifies the old restaurant is gone. **Fix:** a script that fails the build
when any template token remains in the built output.

### 1.1 Add `scripts/verify-no-template-data.js`

```js
"use strict";
const fs = require("fs");
const path = require("path");

// Tokens that must NOT appear in a tailored site's shipped output.
const FORBIDDEN = [
  "Golden Lotus", "goldenlotus",
  "84905123456", "+84 905 123 456",
  "riemer.lorenz@gmail.com",
  "861abb23-b489-4999-b152-45aa778c60fa",      // template Web3Forms key
  "15.8801", "108.3265",
  "Trần Phú", "Hội An", "Hoi An",
  "Grandma Hoa", "Bà Hoa", "Since 1998", "1998",
  "Emma · 🇬🇧", "Kenji · 🇯🇵", "Sofia · 🇪🇸",
  "GL-", "example.com",
];
// Files/dirs to scan (the shipped surface). Skip Plans/, docs/, node_modules/, .git/.
const ROOTS = ["index.html","admin","js","css","llms.txt","sitemap.xml","robots.txt"];
// Also fail if order inbox / key are still blank/placeholder.
const REQUIRED_NONBLANK = { "js/config.js": [/email:\s*""/, /web3formsKey:\s*""/] };

function walk(p, out){ const s=fs.statSync(p);
  if (s.isDirectory()) fs.readdirSync(p).forEach(f=>walk(path.join(p,f),out));
  else if (/\.(html|js|css|txt|xml|json)$/.test(p)) out.push(p); }

let fail = [];
const files=[]; ROOTS.forEach(r=>{ if (fs.existsSync(r)) walk(r, files); });
for (const f of files){
  const txt = fs.readFileSync(f,"utf8");
  for (const tok of FORBIDDEN){ if (txt.includes(tok)) fail.push(`${f}: contains "${tok}"`); }
}
for (const [f, pats] of Object.entries(REQUIRED_NONBLANK)){
  if (fs.existsSync(f)){ const txt=fs.readFileSync(f,"utf8");
    pats.forEach(rx=>{ if (rx.test(txt)) fail.push(`${f}: required field still blank/placeholder (${rx})`); }); }
}
if (fail.length){ console.error("✗ Template data still present:\n - "+fail.join("\n - ")); process.exit(1); }
console.log("✓ No template-restaurant data found."); process.exit(0);
```

Notes:
- The list is intentionally aggressive (`1998`, `GL-`, `example.com`). After Point 4 removes the
  `GL-` prefix and Point 3 fills `example.com`/baseUrl, these stay clean.
- Keep the token list in one place; when you add a new template demo value, add it here.

### 1.2 Wire it into the build (and the checklist)

In `netlify.toml`, extend the build command so a dirty site cannot deploy:

```toml
[build]
  command = "node scripts/prebake.js && node scripts/verify-crawlable.js --file index.html && node scripts/verify-no-template-data.js"
  functions = "functions"
  edge_functions = "netlify/edge-functions"
```

Add `"verify:scrub": "node scripts/verify-no-template-data.js"` to `package.json`, and make the
**final** step of `NEW_SITE_CHECKLIST.md`: "Run `npm run verify:scrub` — it must pass."

---

## POINT 4 — Neutralize dangerous defaults, de-brand the locked file, fold in missed files

### 4.1 Inert order defaults (already set blank in Point 2.1)

`config.js` ships `email: ""` and `web3formsKey: ""`. The scrub check (1.1
`REQUIRED_NONBLANK`) fails the build while they're blank, forcing the agent to set a real inbox
and key — instead of silently shipping the template author's. Also update `js/config.js` comments
to say "REQUIRED — orders fail until set."

### 4.2 De-brand the order-ID prefix in the LOCKED file (template change — allowed)

`js/app.js` `generateOrderId()` (~L210–215) hard-codes `GL-`. Change it to derive from config so
every site self-brands. This is a **template-level** edit (benefits all sites), the one sanctioned
exception to the `app.js` lock — note it in `TEMPLATE.md`.

```js
function generateOrderId() {
  const d = new Date();
  const ymd = d.getFullYear()
    + String(d.getMonth()+1).padStart(2,"0")
    + String(d.getDate()).padStart(2,"0");
  const rand = Math.random().toString(36).slice(2,6).toUpperCase();
  const prefix = ((window.SITE_CONFIG && window.SITE_CONFIG.shortName) || "ORD")
    .replace(/[^A-Za-z]/g,"").slice(0,2).toUpperCase() || "ORD";   // "Golden Lotus" → "GO"
  return `${prefix}-${ymd}-${rand}`;
}
```

(Adjust the README examples that mention `GL-…` to describe the derived prefix.)

### 4.3 Regenerate the static SEO/AI files from config (kills `example.com` + stale menu)

Have `scripts/prebake.js` overwrite `robots.txt`, `sitemap.xml`, and `llms.txt` using
`SEO_CONFIG.baseUrl` (falling back to `process.env.URL` at build) and the live menu — reuse the
edge's `buildRobots/buildSitemap/buildLlms`. This removes the committed Golden-Lotus `llms.txt`
and the `example.com` placeholders so the scrub passes and fallbacks match the edge. (Same as
`seo-ai-followup-plan.md` P3 — do it here if that plan isn't run first.)

### 4.4 Rewrite `docs/NEW_SITE_CHECKLIST.md` to be exhaustive

Add the items the current version omits, and reframe around the SSOT:

- **One file to edit for facts:** "Fill every value in `js/config.js` (SSOT) — name, shortName,
  phones, **email (required)**, **web3formsKey (required)**, address, geo, hours, map links,
  logo, currency. Everything else is filled from these."
- **Text:** "Edit `js/i18n.js` values (EN+VI) — hero, about story, highlights, FAQ (incl. the
  address in `faq.a6`). Do not rename keys."
- **Menu/reviews:** "Replace `MENU_CATEGORIES`, `MENU_ITEMS`, `GALLERY`, `REVIEWS` in `data.js`."
- **SEO extras:** "`js/seo.js` — set `baseUrl`, `ogImage`, `priceRange`, `servesCuisine`,
  `acceptedPayments`, `sameAs` (Google Business/TripAdvisor/social)."
- **Don't forget:** favicon/logo come from `config.logo`; `admin/admin.html` is auto-filled by
  the build (no manual edit); **regenerate `.env`** (`ADMIN_PASSWORD`, `SESSION_SECRET`) after
  copying the folder — the copied `.env` carries the template's secrets.
- **Gate:** "Run `npm run verify:scrub` and `node scripts/verify-crawlable.js …` — both must pass
  before deploy. The Netlify build runs them automatically and fails on any template data."

### 4.5 `.env` hygiene

`.env` is git-ignored (good) but **is copied with the folder**. Add a checklist step (4.4) and a
one-liner in `README.md`: regenerate `SESSION_SECRET` (`openssl rand -hex 32`) and set a new
`ADMIN_PASSWORD` per site; never reuse the template's.

---

## Acceptance criteria (all four)

1. `grep`-ing the built `index.html`, `admin/admin.html`, `js/*`, `css`, and the generated
   `llms.txt`/`sitemap.xml`/`robots.txt` for any token in 1.1 returns **nothing**.
2. Editing only `js/config.js`, `js/data.js`, `js/i18n.js` (+ `seo.js` extras) changes **every**
   visible fact and text on the no-JS/baked page — Visit address/phone/email, story, FAQ, title,
   footer, map, logo, order-ID prefix.
3. `js/config.js` with a blank `email`/`web3formsKey` **fails** `npm run verify:scrub`.
4. A new order's reference reads e.g. `GO-20260624-XXXX`, not `GL-…`.
5. `netlify build` fails if the menu/JSON-LD is missing **or** any template token survives.

## Effort

| Point | Work | Est. |
|---|---|---|
| 2 SSOT | extend config, seo reads config, tag `data-fact` in two HTML files | 0.5–1 d |
| 3 Bake text/facts | two helpers + wire into edge + prebake | 0.5–1 d |
| 1 Scrub gate | one script + build wiring | 0.25 d |
| 4 Defaults/prefix/files/checklist | small edits across config, app.js, prebake, docs | 0.5 d |
| **Total** | | **~2–2.5 d** |

Dependencies: Point 3.3 and 4.3 assume the `scripts/prebake.js` build step (from
`seo-ai-followup-plan.md` P2/P3). If that isn't in place yet, build it first — it's the natural
host for the build-time bake and the SEO-file regeneration.
