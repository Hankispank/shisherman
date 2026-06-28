# Follow-up Plan — Closing the Remaining SEO/AI Gaps (pragmatic, 95% target)

**Project:** Golden Lotus restaurant template
**Builds on:** the shipped edge-SSR SEO implementation (commit `0440d7f`) reviewed in the
status report.
**Philosophy:** **not** perfection. Three fixes get ~95% of the remaining value; the fourth
(bilingual) is explicitly deferred unless Vietnamese-language AI discovery becomes a goal.
**Status:** Implementation plan. No code written in the project (planning only).

---

## TL;DR priority call

| # | Gap | Decision | Effort | Value |
|---|---|---|---|---|
| **P1** | Off-page authority (`sameAs`) + share image (`og:image`) empty | **DO** | ~0.5 d | ★★★ highest real-world recommendation lift |
| **P2** | Edge bake is a single point of failure → empty menu on any error | **DO** | ~0.5 d | ★★★ protects the entire investment |
| **P3** | Acceptance test not enforced + stale `example.com` crawl files | **DO** | ~0.5 d | ★★ locks in correctness, cheap |
| P4 | Bilingual `/vi/` + `hreflang` not baked | **DEFER** | ~1–1.5 d | ★ small for an English-tourist audience |

**Tier 1 (P1–P3) ≈ 1.5 days for ~95%.** Rationale for deferring P4: it is the largest single
effort and the smallest marginal gain — international tourists query AI assistants
overwhelmingly in English, so the English-baked page already covers the audience that drives
recommendations. A lean spec is included (§P4) for when/if it's wanted.

---

## P1 — Populate off-page authority + share image  (DO, ~0.5 d)

**Why first:** the JSON-LD engine *already* supports `restaurant.sameAs` and `restaurant.image`
(`render-core.js buildJsonLd`), and the edge already injects `og:image` when set. The only
reasons they're empty: no default/edit path and the edge never merges admin SEO edits. This is
the highest-leverage, lowest-effort win because external profiles (Google Business, TripAdvisor,
Yelp, socials) are what AI assistants weight most when recommending a restaurant.

**Exact changes:**

1. **Make the edge apply admin-edited SEO fields.** In `netlify/edge-functions/render.js`,
   `loadContent()`, after the existing `published.*` merges (right after the `reviews` line,
   ~L78), add:
   ```js
   if (published.seo) deepMerge(shim.SEO_CONFIG, published.seo);
   if (published.visit && published.visit.address && !shim.SEO_CONFIG.address)
     shim.SEO_CONFIG.address = published.visit.address;
   ```
   (One line wires the new `seo` block; the second auto-fills the schema address from the Visit
   block the admin already edits.)

2. **Guarantee a share image even if the owner forgets.** In `bakeHtml()`, before the
   `if (seo.ogImage)` block, compute a fallback from already-uploaded images:
   ```js
   var ogImg = seo.ogImage
     || ((shim.GALLERY || []).find(g => g.type === "image" && g.url) || {}).url
     || ((shim.MENU_ITEMS || []).find(m => m.image) || {}).image
     || "";
   ```
   Use `ogImg` for the `og:image` / `twitter:image` injection, and pass it into `buildJsonLd`
   (set `seo.ogImage = ogImg` on the local copy before the call) so `restaurant.image` is set
   too. Result: every site gets a share image once it has any photo.

3. **Add a "SEO & Social" group to the admin Settings panel.** In `admin/admin.js`, extend
   `openSettingsEditor()` (the ⚙ Settings panel) with:
   - **Share image** — reuse the existing image upload/picker used by the gallery editor;
     store at `content.seo.ogImage`.
   - **Profiles (`sameAs`)** — a small repeatable URL list (Google Business Profile,
     TripAdvisor, Yelp, Facebook, Instagram); store at `content.seo.sameAs` (array).
   - Optional, if quick: `priceRange`, phone, geo lat/lng → `content.seo.*`.
   No backend schema change is needed — `functions/save-content.js` stores the whole blob, so a
   new `content.seo` key persists automatically; `publish.js` promotes it unchanged.

4. **Add a hard nudge to the launch checklist.** In `docs/NEW_SITE_CHECKLIST.md`, add a
   **required** step: "Claim the Google Business Profile; paste its URL plus TripAdvisor/Yelp/
   social links into Settings → Profiles; set a share image." This is where the real
   recommendation lift comes from, and it's a per-site content task the template must prompt.

**Acceptance:** published `/` JSON-LD has non-empty `restaurant.sameAs` and a `restaurant.image`;
`<meta property="og:image">` present. Verified by fetching `/` and grepping the inline JSON-LD.

---

## P2 — Never serve an empty menu  (DO, ~0.5 d)

**Why:** today, if `bakeHtml()` throws (a seed-file fetch hiccup, a Deno parse error, a Blobs
read timeout), the edge `catch` serves the raw `index.html` — i.e., **empty menu grids and no
JSON-LD**. A single transient failure silently erases all SEO value. Fix it with a static
baseline so the served page is *never* empty.

**Approach: bake a static baseline at build time** (robust, no edge/Blobs dependency), and keep
the edge as a live overlay.

1. **New `scripts/prebake.js` (Node, runs at deploy).** Mirrors the edge `bakeHtml()` but in
   Node against the seed files, writing a fully-baked `index.html` to the publish output:
   ```js
   // pseudo: load js/{config,i18n,data,seo,render-core}.js via a window shim (same shim as
   // the edge function), then:
   const html = bake(seedShim);            // menu + reviews + gallery + JSON-LD baked in
   fs.writeFileSync("index.html", html);   // overwrite the shipped shell with a baked one
   ```
   Reuse the edge's shim + `RenderCore`; factor the shared bake/JSON-LD/crawl-file helpers into
   a tiny module both `render.js` and `prebake.js` import, so they can't drift.

2. **Wire it into the build.** In `netlify.toml`:
   ```toml
   [build]
     command = "node scripts/prebake.js"
     functions = "functions"
     edge_functions = "netlify/edge-functions"
   ```

3. **Result — belt and suspenders:**
   - The CDN-served static `index.html` now already contains the full **seed/default** menu +
     JSON-LD → crawlable even if the edge function is disabled or errors.
   - The edge function still overlays **admin-published** changes for live freshness.
   - The edge `catch` now falls back to the **prebaked** `index.html` → never empty.
   - No new per-edit redeploys: prebake runs only on code deploys; admin edits still flow
     through Blobs + the edge overlay.

4. *(Optional add-on, only if you want admin edits reflected on the fallback too):* on the edge
   success path, `getStore("content").set("last-good-html", html)` and serve that in `catch`
   before the static file. Skip for the 95% — the static baseline already prevents empty pages.

**Acceptance:** force a bake error (temporarily) and confirm `/` still returns HTML containing
all 12 dishes + JSON-LD. With the edge disabled entirely, the static `index.html` still does.

---

## P3 — Lock it in: enforce the test + fix stale crawl files  (DO, ~0.5 d)

**Why:** `scripts/verify-crawlable.js` is good but runs nowhere, so a future edit can silently
regress. And static `robots.txt`/`sitemap.xml` still carry `https://example.com`.

1. **Fail the build on a bad bake.** Add a `--file` mode to `verify-crawlable.js` so it can
   assert against the freshly prebaked `index.html` (it already loads `js/data.js`/`config.js`
   for the expected menu values — just read the local file instead of fetching a URL). Then:
   ```toml
   [build]
     command = "node scripts/prebake.js && node scripts/verify-crawlable.js --file index.html"
   ```
   Exit 1 fails the deploy → a page missing the menu or JSON-LD can never ship. This is the
   single most valuable guardrail and costs almost nothing.

2. **Warn on publish regressions (no hard rollback — pragmatic).** In `functions/publish.js`,
   after `store.setJSON("published", draft)`, fetch the live `/` and run the lightweight
   assertions (dish count, one valid JSON-LD, absolute canonical). Return any failures as a
   `warnings: [...]` array in the JSON response; surface them in the admin UI ("Published —
   ⚠ SEO check: menu item count mismatch"). Cheap, and the owner sees breakage immediately.

3. **Kill the `example.com` staleness.** Have `prebake.js` also regenerate `robots.txt`,
   `sitemap.xml`, and `llms.txt` with the **real** base URL (reuse the edge's `buildRobots/
   buildSitemap/buildLlms`). Source the domain from `SEO_CONFIG.baseUrl`, falling back to
   Netlify's build-time `process.env.URL`. Now the static fallbacks match the edge output and no
   placeholder can leak. Add `"verify": "node scripts/verify-crawlable.js"` to `package.json`
   for local runs.

**Acceptance:** a deliberately broken bake fails `netlify build`; `robots.txt`/`sitemap.xml`
contain the real domain (no `example.com`); publish response includes a `warnings` array.

---

## P4 — Bilingual `/vi/` + hreflang  (DEFER)

Skipped for the 95% pass — biggest effort, smallest marginal AI-recommendation gain for an
English-querying tourist audience. Implement later only if Vietnamese-language discovery
becomes a goal. **Lean spec for that day:**

- `netlify.toml`: add `[[edge_functions]] path = "/vi/" function = "render"`.
- `render.js`: derive `lang` from `url.pathname.startsWith("/vi")`; pass it through `bakeHtml`
  (the render module + JSON-LD already take `lang`, and content has `{en, vi}` for everything).
- Inject reciprocal alternates in both pages' `<head>`:
  `<link rel="alternate" hreflang="en" href="…/">` and `hreflang="vi" href="…/vi/">`, plus
  `og:locale`.
- `prebake.js`: also emit `/vi/index.html`.
- `sitemap.xml`: list both URLs with `xhtml:link` alternates.
- Effort ~1–1.5 d. No new content authoring (translations already exist).

---

## Sequence & effort

1. **P1** authority + og:image — ~0.5 d (do first; pure recommendation lift).
2. **P2** static prebake baseline — ~0.5 d (protects everything).
3. **P3** build-gate the test + fix crawl files — ~0.5 d (locks it in).
4. **P4** bilingual — deferred (~1–1.5 d if/when needed).

**Tier 1 total ≈ 1.5 days → ~95% of the remaining value.**

## Definition of done (Tier 1)

- `/` JSON-LD carries `sameAs` (≥1 real profile once a site fills it) and `image`; `og:image`
  present.
- `/` always returns the full 12-item menu + valid JSON-LD — even on edge error or with the
  edge disabled (static baseline).
- `netlify build` fails if the menu or JSON-LD is missing; publish surfaces SEO warnings.
- `robots.txt`/`sitemap.xml`/`llms.txt` carry the real domain everywhere.
- Bilingual remains single-language by deliberate decision, documented in `TEMPLATE.md`.

## Notes / decisions for you

- **`SEO_CONFIG.baseUrl`:** set it per site (or rely on `process.env.URL` at build + request
  origin at the edge). Recommend setting it explicitly to avoid surprises in sitemap/JSON-LD.
- **P2 variant:** static prebake (recommended, robust, no Blobs-from-edge) vs the optional
  `last-good-html` Blobs cache (adds admin-edit freshness on fallback). Default to prebake only.
- **P3 publish check:** warnings-only (recommended) vs hard auto-rollback to the previous
  snapshot (more code; skip for 95%).
