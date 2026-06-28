# Implementation Plan — Close the Scrub Gap (G1) + Harden the Pipeline Against Truncated Reads

**Project:** Golden Lotus restaurant template
**Closes:** `template-adaptation-gap-analysis-v2.md` G1 (scrub blocks a correctly tailored site)
**Also addresses:** file reads returning truncated/partial content during the build — so a bad
read can never cause a **silent wrong bake** or a **false-pass scrub**.
**Status:** implementation plan only (no project code changed). Snippets are exact guidance.
**Build order:** Part A → Part B → Part C (proof). ~1 day total.

---

## Part A — Close G1: de-brand the literals the scrub still catches

**Problem:** `verify-no-template-data.js` scans `js/`, `admin/`, `css/` for `"Golden Lotus"`, but
that string survives in functionality files an agent editing only `config.js`/`i18n.js`/`data.js`
cannot (and must not) change — so the gate fails on a perfectly tailored site. Fix = remove the
six literals. Two are real runtime defaults (fix them properly by deriving from the SSOT); the
rest are comment banners.

### A1 — Runtime fallback defaults in `admin/admin.js` (derive from SSOT, not literals)

These are real defaults that could surface in the admin UI, so deriving them from
`window.SITE_CONFIG` is the correct fix, not just a string swap.

`admin/admin.js` L134–137 — current:
```js
logoEmoji: document.querySelector(".nav__logo-mark")
  ? document.querySelector(".nav__logo-mark").textContent.trim() : "🪷",
logoText:  document.querySelector(".nav__logo-text")
  ? document.querySelector(".nav__logo-text").textContent.trim() : "Golden Lotus",
```
change the two fallbacks to:
```js
logoEmoji: document.querySelector(".nav__logo-mark")
  ? document.querySelector(".nav__logo-mark").textContent.trim()
  : ((window.SITE_CONFIG && window.SITE_CONFIG.logo) || "🏠"),
logoText:  document.querySelector(".nav__logo-text")
  ? document.querySelector(".nav__logo-text").textContent.trim()
  : ((window.SITE_CONFIG && window.SITE_CONFIG.name) || "Restaurant"),
```

`admin/admin.js` L494 and L501 — current:
```js
addTextField(body, "Logo emoji", nav.logoEmoji || "🪷", function (v) {
addTextField(body, "Logo text",  nav.logoText  || "Golden Lotus", function (v) {
```
change the defaults to:
```js
addTextField(body, "Logo emoji", nav.logoEmoji || (window.SITE_CONFIG && window.SITE_CONFIG.logo) || "🏠", function (v) {
addTextField(body, "Logo text",  nav.logoText  || (window.SITE_CONFIG && window.SITE_CONFIG.name) || "Restaurant", function (v) {
```
(The `🪷` is not a forbidden token, but deriving it from `SITE_CONFIG.logo` keeps the admin
defaults correct for every site and removes one more piece of template branding.)

### A2 — Comment banners (genericize)

| File:line | Current | Change to |
|---|---|---|
| `js/app.js:13` | `/* Golden Lotus — app logic: rendering, cart, reservations, ordering. */` | `/* Restaurant template — app logic: rendering, cart, reservations, ordering. */` |
| `js/app.js:215` | comment containing `"Golden Lotus" → "GO"` | `// self-brands from SITE_CONFIG.shortName (first two letters). Template-level change; see TEMPLATE.md.` |
| `admin/admin.js:2` | `* admin.js — admin editing layer for Golden Lotus template.` | `* admin.js — admin editing layer for the restaurant template.` |
| `css/styles.css:2` | `   Golden Lotus — styles` | `   Restaurant template — styles` |

### A3 — Optional: stop scanning code comments (defense-in-depth)

After A1–A2 the scrub passes with its current strict logic. If you also want future comments to
never block a deploy (while still catching real shipped strings), have the scrub strip comments
before matching — see Part B5. Recommended but not required.

> Do **not** widen the de-brand to `config.js`/`i18n.js`/`data.js` — those legitimately hold the
> demo restaurant's content and are exactly what the agent replaces per site; the scrub catching
> them on an *un-tailored* copy is correct behaviour.

---

## Part B — Harden the pipeline against truncated / partial reads

**Why (assume it will happen):** during this review the mounted folder repeatedly returned
truncated or NUL-padded reads. The real Netlify CI build uses a clean checkout and is unlikely to
hit it, but the failure mode is severe and silent: **a truncated read of a source file makes
`verify-no-template-data.js` miss a token past the cut → false PASS → template data ships.** A
truncated seed read could also bake a half-empty page. The pipeline must therefore **fail closed**
on any incomplete read, never proceed on a partial file.

### B1 — One shared strict-read helper

Create `scripts/lib/safe-read.cjs`:

```js
"use strict";
const fs = require("fs");

function sleepSync(ms) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

// Read a text file and PROVE it is complete and stable, or throw.
// Guards against: truncated/short reads, NUL-padding corruption, and a file
// changing mid-read (flaky mount / concurrent write).
function readTextStrict(file, opts) {
  const retries = (opts && opts.retries) || 5;
  const delayMs = (opts && opts.delayMs) || 60;
  let last;
  for (let i = 0; i < retries; i++) {
    try {
      const size = fs.statSync(file).size;
      const buf = fs.readFileSync(file);
      if (buf.length !== size) throw new Error(`short read ${buf.length}/${size} bytes`);
      const nul = buf.indexOf(0);
      if (nul !== -1) throw new Error(`NUL byte at offset ${nul} (corrupt/padded read)`);
      const buf2 = fs.readFileSync(file);                 // stability re-read
      if (!buf.equals(buf2)) throw new Error("content changed between reads");
      return buf.toString("utf8");
    } catch (e) { last = e; sleepSync(delayMs); }
  }
  throw new Error(`readTextStrict: could not get a clean read of ${file}: ${last && last.message}`);
}

module.exports = { readTextStrict };
```

Notes: `buf.length !== statSize` catches truncation; the NUL check catches the exact padding
corruption seen here; the double-read catches a file being written/streamed; retries absorb
transient flakiness, then it **throws** (build stops) rather than returning partial data.

### B2 — Use it in `scripts/prebake.mjs` (ESM → require the CJS helper)

At the top of `scripts/prebake.mjs`:
```js
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { readTextStrict } = require("./lib/safe-read.cjs");
```
Replace every `fs.readFileSync(path.join(root, "js", f + ".js"), "utf8")` (seed load, L32) and the
`index.html` / `admin/admin.html` reads (L47, L60) with `readTextStrict(...)`.

### B3 — Prove the seed is complete after eval (catches truncated-but-parseable seeds)

In `prebake.mjs`, immediately after `evalSeed(shim, texts)` (and in the edge `loadContent` after
its eval), assert the expected globals exist and are non-trivial:
```js
function assertSeedComplete(shim) {
  const e = [];
  if (!shim.SITE_CONFIG || !shim.SITE_CONFIG.name) e.push("SITE_CONFIG.name");
  if (!Array.isArray(shim.MENU_CATEGORIES) || !shim.MENU_CATEGORIES.length) e.push("MENU_CATEGORIES");
  if (!Array.isArray(shim.MENU_ITEMS)      || !shim.MENU_ITEMS.length)      e.push("MENU_ITEMS");
  if (!shim.TRANSLATIONS || !shim.TRANSLATIONS.en || !shim.TRANSLATIONS.en["meta.title"]) e.push("TRANSLATIONS.en");
  if (!shim.SEO_CONFIG) e.push("SEO_CONFIG");
  if (!shim.RenderCore || typeof shim.RenderCore.dishCardHTML !== "function" || typeof shim.RenderCore.buildJsonLd !== "function") e.push("RenderCore");
  if (e.length) throw new Error("Seed integrity check failed (possible truncated read): missing/empty " + e.join(", "));
}
```
With B1 guaranteeing full bytes, a parseable seed is a complete seed; this is the second net.

### B4 — Write-then-verify in `prebake.mjs` (catch a truncated WRITE too)

After writing each output, re-read it strictly and assert sentinels, so a bad write is caught
before the scrub/verify run:
```js
function verifyWritten(file, mustContain) {
  const txt = readTextStrict(file);
  for (const s of mustContain) if (!txt.includes(s)) throw new Error(`prebake output ${file} missing "${s}" (incomplete write/bake)`);
}
// after writing index.html:
verifyWritten(path.join(outDir, "index.html"),
  ['id="seo-jsonld"', '<!--MENU_START-->', 'class="dish"']);   // JSON-LD + markers + ≥1 dish
// after admin.html:
verifyWritten(path.join(outDir, "admin", "admin.html"), ['data-fact="name"']);
```
Also assert the expected dish count made it in:
```js
const baked = readTextStrict(path.join(outDir, "index.html"));
const bakedCount = (baked.match(/class="dish"/g) || []).length;
if (bakedCount !== shim.MENU_ITEMS.length)
  throw new Error(`baked dish count ${bakedCount} != data ${shim.MENU_ITEMS.length} (truncated bake)`);
```

### B5 — Make the verifiers fail closed (and optionally strip comments)

In `scripts/verify-no-template-data.js`:
```js
const { readTextStrict } = require("./lib/safe-read.cjs");
// ...
for (const f of files) {
  let txt;
  try { txt = readTextStrict(f); }
  catch (e) { fail.push(`${f}: UNREADABLE/INCOMPLETE — ${e.message}`); continue; }  // fail closed
  let scan = txt;
  // A3 (optional): ignore code/markup comments so they can't block, while still
  // scanning real shipped strings:
  if (/\.(js|css)$/.test(f)) scan = scan.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:])\/\/[^\n]*/g, "$1 ");
  if (/\.html?$/.test(f))    scan = scan.replace(/<!--[\s\S]*?-->/g, " ");
  for (const tok of FORBIDDEN) if (scan.includes(tok)) fail.push(`${f}: contains "${tok}"`);
}
```
Key point: **an unreadable file is a failure, never a skip.** Apply the same
`readTextStrict` + try/catch-as-failure to `scripts/verify-crawlable.js` when it reads the baked
file (`--file index.html`).

> If you adopt A3/B5 comment-stripping, the Part A2 banner edits become optional (comments no
> longer block) — but do A1 regardless, since those are real runtime defaults. Recommended: do
> **both** A and B5 so the source is clean *and* the gate is robust.

### B6 — Order of operations is already correct — keep it

`netlify.toml` runs `prebake (overwrites index.html/admin.html in place) → verify-crawlable
--file index.html → verify-no-template-data`. The scrub therefore scans the **baked** output.
Two guardrails to add:
- Ensure the proof/CI run does **not** set `OUT_DIR` (so prebake overwrites in place and the
  scrub scans baked files, not the source defaults).
- If you ever run with `OUT_DIR`, pass the same dir to the verifiers (add an arg) so they scan the
  baked output, not the source.

---

## Part C — Proof run (the acceptance test the project still needs)

Run on a throwaway copy; all must hold:

1. **Tailor minimally:** in `js/config.js` set `name`/`shortName`, phones, `address`, `geo`,
   `hours`, map links, `logo`, **`email`**, **`web3formsKey`**; replace `MENU_*`/`GALLERY`/
   `REVIEWS` in `js/data.js`; replace `en`/`vi` values in `js/i18n.js`; set `SEO_CONFIG.baseUrl`.
2. **Run the full gate (no `OUT_DIR`):**
   `node scripts/prebake.mjs && node scripts/verify-crawlable.js --file index.html && node scripts/verify-no-template-data.js`
   → **all three exit 0.** (This is the green run v2 said was missing.)
3. **Negative test — content leak:** revert one `i18n.js` value to a Golden-Lotus string, re-run →
   `verify-no-template-data.js` **exits 1** naming the file/token. Restore.
4. **Negative test — blank required field:** blank `web3formsKey`, re-run → scrub **exits 1**
   (`REQUIRED_NONBLANK`). Restore.
5. **Negative test — truncation drill (validates Part B):** add
   `scripts/test/safe-read.test.cjs` that writes a temp file, then (a) appends a NUL byte and (b)
   fakes a short read, and asserts `readTextStrict` **throws** in both cases. Also do a live drill:
   temporarily replace `js/data.js` with a copy truncated mid-array and run `prebake` → it must
   **throw** at B1/B3, not produce a half-baked page. Restore.

Only when 2 passes and 3–5 fail-as-expected is the guarantee real.

---

## Effort, risks, decisions

| Part | Work | Est. |
|---|---|---|
| A | De-brand 2 runtime defaults + 4 comments in `admin.js`/`app.js`/`styles.css` | 0.25 d |
| B | `safe-read.cjs` + wire into prebake (reads, seed assert, write-verify) + both verifiers fail-closed (+ optional comment-strip) | 0.5 d |
| C | Proof run + 3 negative tests + tiny safe-read unit test | 0.25 d |
| **Total** | | **~1 day** |

**Risks / notes:**
- `app.js` is LOCKED; the A2 comment edit + the existing `shortName` order-prefix change are
  template-level edits — record them in `TEMPLATE.md` under the sanctioned-exceptions note.
- The strict reader uses `SharedArrayBuffer`/`Atomics` for a synchronous sleep; available in
  Node 18+ (Netlify default). If disabled in your runtime, drop the sleep and keep immediate
  retries.
- Comment-stripping (A3/B5) trades a slightly looser scan of code comments for robustness; HTML
  comments still ship in the page, so the regex blanks them only for the token match, and real
  shipped attribute/text content is still fully scanned.

**Decisions for you:**
1. Adopt comment-stripping (A3/B5) for robustness, or keep the scrub strict and rely on the A2
   de-brand alone? (Recommended: both.)
2. Add `SEO_CONFIG.baseUrl` (and a warn-if-empty `sameAs`) to `REQUIRED_NONBLANK`, or leave SEO
   completeness to the checklist? (Recommended: require `baseUrl`.)
3. Rename `package.json` `name`/`description` off "golden-lotus" for total cleanliness, or leave
   it (not user-facing, not scanned)?

No code is written until you approve.
