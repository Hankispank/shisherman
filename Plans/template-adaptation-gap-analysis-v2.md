# Gap Analysis v2 — Template Adaptation (after the 4-point implementation)

**Project:** Golden Lotus restaurant template
**Purpose under review (unchanged):** copy the folder → tailor to a new restaurant → ship with
**no Golden-Lotus data left anywhere**, enforced automatically.
**Re-audited after:** the implementation of `template-adaptation-implementation-plan.md`
(commits up to `27d11ee` "Add prebake pipeline…" + working-tree edits).
**Method note:** the workspace file-mount intermittently truncated reads, so the pipeline could
not be *executed* here; findings below are from authoritative source reads (file tool) and
targeted `git grep`, with file:line evidence. The one execution-only check (a full tailored
build) is called out as unverified.

---

## 1. Verdict

**Large improvement — the template is now close to fit for purpose.** Three of the four fixes
landed cleanly and the architecture is sound: a single source of truth, a shared bake module that
fills every visible fact and text from the data files, generated crawl files, de-branded order
IDs, and inert order defaults. **One gap remains, and it is in the guarantee itself:** the scrub
gate will **fail on a correctly tailored site** because literal `"Golden Lotus"` still lives in
files the agent does not (and must not) edit — `js/app.js`, `admin/admin.js`, `css/styles.css`.
As scoped, the gate that is supposed to *prove* no template data remains would instead block
every real deploy. Small fix, but it means the end-to-end workflow has almost certainly not been
run green yet.

Net: **~90% there.** Close the scrub-scope gap (G1) and it's genuinely fit for purpose.

---

## 2. What is now closed (verified from source)

**Point 2 — Single source of truth ✓.** `js/config.js` is now the SSOT and owns every business
fact — `name`, `shortName`, phones, `email`, `web3formsKey`, `telephoneDisplay`/`telephoneHref`,
`email_public`, `address`, `geo`, `hours`, `mapEmbedSrc`, `directionsHref`, `logo`, currency
(config.js L13–56). `js/seo.js` no longer re-types facts — it reads `_C.geo / _C.address /
_C.telephoneDisplay / _C.hours` from config (seo.js L23, L46–49). The duplicated literals in
`seo.js` are gone.

**Point 3 — Bake text + facts from the data files ✓ (well done).** A shared, isomorphic
`netlify/edge-functions/lib/bake-core.mjs` is used by **both** the build prebake
(`scripts/prebake.mjs`) and the edge function (`render.js` imports `bakeHtml` at L14–15, L87), so
they cannot drift. `bakeHtml` fills, from `i18n.js`/`config.js`:
- the `<title>` and `<meta name="description">` (L210–211),
- `og:title / og:description / twitter:*` and `og:image` (L188–194) — the old hard-coded og tags
  were removed from `index.html`, which now uses marker comments (`<!--SEO_HEAD_START-->` etc.),
- every `data-i18n` text node (`applyI18n`) and every `data-fact` contact/link/logo + the favicon
  emoji (`applyFacts`, L110–136).
`prebake.mjs` overwrites `index.html` **and** `admin/admin.html` in place (outDir defaults to
repo root) and regenerates `robots.txt`/`sitemap.xml`/`llms.txt` with the real base URL (L47–66).
The previously-orphaned `admin/admin.html` is now cleaned by the build, and `llms.txt` lists the
full menu. This resolves the v1 gaps G2 (admin duplicate) and G3 (static text not derived).

**Point 4 — Defaults, locked file, missed files ✓.**
- `config.js` ships `email: ""` and `web3formsKey: ""` with "REQUIRED — orders fail until set"
  comments (L27–33); the scrub enforces non-blank (below). The real personal inbox and live key
  are gone — the v1 privacy risk is closed.
- The order-ID prefix is derived from `shortName` (app.js generateOrderId, L207+) — `GL-` is gone
  from the code.
- Static `robots.txt`/`sitemap.xml`/`llms.txt` are no longer committed stale files; they are
  generated. The `example.com` placeholder problem is resolved.

**Point 1 — Scrub gate ✓ exists and is wired.** `scripts/verify-no-template-data.js` scans the
shipped surface for a token list and fails the build on any hit, and also fails if
`email`/`web3formsKey` are still blank. It is wired into the Netlify build:
`netlify.toml` L6 runs `prebake → verify-crawlable → verify-no-template-data`, and
`package.json` exposes `verify:scrub`.

---

## 3. Remaining gaps

### G1 — 🔴 Blocking: the scrub fails on a correctly tailored site

`verify-no-template-data.js` scans `ROOTS = [index.html, admin, js, css, …]` for `"Golden Lotus"`
(among others). But that string still appears in files an agent editing only
`config.js`/`i18n.js`/`data.js` will never change — and is forbidden from changing (`app.js` is
LOCKED):

- `js/app.js:13` — `/* Golden Lotus — app logic… */` (comment)
- `js/app.js:215` — comment that literally says `"Golden Lotus" → "GO"` (ironically, the
  de-brand explanation re-introduces the token)
- `admin/admin.js:2` — `admin.js — … for Golden Lotus template` (comment)
- `admin/admin.js:137` — runtime fallback `… : "Golden Lotus",`
- `admin/admin.js:501` — runtime default `nav.logoText || "Golden Lotus"`
- `css/styles.css:2` — `Golden Lotus — styles` (comment)

Because `prebake` does not rewrite `js/` or `css/` source, these survive tailoring, so
`verify-no-template-data.js` would **exit 1 and block the deploy of a fully-correct new site.**
This strongly implies the gate has not been run end-to-end on a tailored site. It is the one
thing standing between "mechanism exists" and "mechanism works."

**Severity:** high for the workflow (the guarantee is currently self-blocking), but the fix is
tiny.

### G2 — 🟡 Minor: scrub `REQUIRED_NONBLANK` is narrow

It enforces only `email`/`web3formsKey` non-blank. It does not assert `SEO_CONFIG.baseUrl` is set
or that `sameAs`/`ogImage` were filled (the off-page-authority items from the earlier SEO
follow-up). Not "old data," but the same gate is the natural place to enforce per-site
completeness. Optional.

### G3 — 🟡 Minor: token list is hand-maintained and demo-specific

The forbidden list is a hard-coded array. If the template demo changes (different city/dishes),
someone must update it, or new demo values could slip through. Consider deriving part of it from
the committed template values. Low priority.

### G4 — 🟢 Cosmetic: unscanned references

`package.json` (`"golden-lotus-template"`, description) is not in `ROOTS`, so it isn't flagged.
Harmless (not user-facing), but if you want zero references, rename it. The `data-i18n` regex
nested-tag caveat is documented and backstopped by the gate — fine.

### Note (process, not code)

Some of the reviewed changes appear to live in the working tree ahead of the latest commit
(the index/HEAD I read for several files was older than the working tree). Worth confirming
everything is committed before relying on CI. Not a code defect.

---

## 4. How to close the gap (small, specific)

**Fix G1 (the only blocker) — two cheap moves, do both:**

1. **De-brand the surviving literals (~15 min).**
   - `js/app.js:13`, `admin/admin.js:2`, `css/styles.css:2` — change the comment banners to a
     generic name (e.g. "Restaurant template — …").
   - `js/app.js:215` — reword the comment so it doesn't contain the literal (e.g. "derived from
     `shortName`, first two letters").
   - `admin/admin.js:137` and `:501` — replace the `"Golden Lotus"` fallbacks with config-derived
     defaults: `((window.SITE_CONFIG && SITE_CONFIG.name) || "Restaurant")` and the logo emoji
     from `SITE_CONFIG.logo`. These are real runtime defaults, so deriving them is correct anyway.

2. **Make the scrub ignore code comments (more robust).** Before matching, strip `/* … */` and
   `// …` from `.js`/`.css` and `<!-- … -->` from `.html`, so harmless comment text can never
   block a deploy while real shipped strings still do. (Keep scanning attribute/string content.)

Then run a real proof: tailor a throwaway copy (change `config.js`/`i18n.js`/`data.js`, set
`email`/`web3formsKey`), run `node scripts/prebake.mjs && node scripts/verify-crawlable.js
--file index.html && node scripts/verify-no-template-data.js`, and confirm **all three pass**.
That end-to-end green run is the acceptance test the project still needs.

**Optional:** broaden `REQUIRED_NONBLANK` to also require `SEO_CONFIG.baseUrl` (and warn if
`sameAs` empty); add `package.json` to the de-brand pass.

---

## 5. Bottom line

The 4-point plan was implemented faithfully and the hard parts (SSOT, shared bake, generated SEO,
inert defaults, de-branded order IDs) are done and correct. The remaining work is to make the
**scrub gate able to pass** — de-brand a handful of comment/fallback strings in `app.js`,
`admin.js`, and `styles.css` (and/or strip comments in the scrub) — then prove it with one
tailored end-to-end build. After that, the template meets its purpose: an agent edits the data
files, and the build refuses to ship anything still carrying the previous restaurant.
