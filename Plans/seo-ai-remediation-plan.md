# Remediation Plan — Make the SEO/AI Implementation Actually Crawlable

**Project:** Golden Lotus restaurant website template
**Purpose:** Fix the shortcomings of the SEO implementation shipped in commit `7282fae`
("Add SEO: structured data, sitemap, robots, llms.txt") so that **every menu item — with
prices, descriptions, and dietary tags — and all structured data are readable by AI crawlers
that do not execute JavaScript.**
**Date:** 2026-06-24
**Status:** Plan only. No code changes. Builds on
`Plans/seo-ai-recommendation-plan.md` and `Plans/seo-admin-compatibility-analysis.md`.

---

## 1. What's wrong (verdict recap)

The SEO layer was implemented **entirely as runtime JavaScript**. `js/seo.js` builds the
schema.org graph in the browser and injects it on `DOMContentLoaded`; the menu, reviews, and
gallery are still rendered by `js/app.js` into empty `<div>`s; and `functions/publish.js`
only promotes a JSON blob — it generates no HTML. Net result, verified against the current code:

- `index.html` contains **0** `application/ld+json` blocks (all JS-injected).
- `#menuGrid` / `#menuTabs` ship **empty**; **0 of 12** dishes appear in the served HTML.
- The only static dish data is in `llms.txt` — **4 of 12** dishes, names only, no prices.

So an AI crawler that fetches the page without running JS sees no menu, no prices, and no
structured data. This is the precise failure mode flagged in
`seo-admin-compatibility-analysis.md §3`. The schema-building logic itself is fine — it simply
runs in the wrong place (the visitor's browser) instead of at publish/serve time on the server.

**Root cause:** runtime generation. **Fix:** move generation to publish/serve time and ship
fully-baked HTML. The existing `seo.js` graph builder and `app.js` render templates are
reused, not rewritten.

---

## 2. Shortcomings inventory (each is addressed below)

| # | Shortcoming | Where | Severity | Fixed in |
|---|---|---|---|---|
| S1 | Menu (12 items, prices, descriptions, tags) not in static HTML — JS-only | `app.js renderMenu` → empty `#menuGrid` | 🔴 Critical | WS-A, WS-B |
| S2 | JSON-LD injected at runtime, absent from fetched HTML | `seo.js injectJsonLd` on DOMContentLoaded | 🔴 Critical | WS-A, WS-B |
| S3 | Reviews JS-only → review text + `aggregateRating` not crawlable | `app.js renderReviews` → empty `#reviewsGrid` | 🟠 High | WS-A, WS-B |
| S4 | Gallery JS-only → images/alt not crawlable | `app.js renderGallery` → empty `#galleryGrid` | 🟡 Medium | WS-A, WS-B |
| S5 | `publish` promotes JSON only — generates no HTML (root cause) | `functions/publish.js` | 🔴 Critical | WS-B |
| S6 | No shared renderer; render logic lives only in browser `app.js`/`seo.js` | architecture | 🔴 Critical (blocker) | WS-A |
| S7 | `robots.txt` + `sitemap.xml` hard-coded `https://example.com`; single URL; not generated per site | crawl files | 🟠 High | WS-D |
| S8 | `SEO_CONFIG.baseUrl`/`ogImage` empty by default → relative/missing canonical, og:url, og:image; absolute URLs in JSON-LD unreliable when pre-rendered | `seo.js` config | 🟡 Medium | WS-B, WS-D |
| S9 | Bilingual: one URL, VI menu not separately crawlable, no `hreflang` | whole site | 🟠 High | WS-C |
| S10 | No automated check that content is crawlable (no JS-disabled test) | CI / publish | 🟠 High | WS-E |
| S11 | `llms.txt` lists 4 dishes by hand → drifts from the 12 in `data.js` | `llms.txt` | 🟡 Medium | WS-D |

---

## 3. Target architecture

One principle: **the HTML a crawler fetches must already contain the menu, prices,
descriptions, reviews, story, FAQ, and the JSON-LD — before any JavaScript runs.** Achieve it
with three pieces:

1. **A shared, isomorphic render module** (new) that turns content data into HTML strings and
   the JSON-LD graph — runnable in both the browser and Node/edge. (Fixes S6, the blocker.)
2. **Server-side generation** that produces fully-baked HTML on publish/serve, using that
   shared module. (Fixes S1–S5.)
3. **Hydration**: `app.js` keeps the dynamic behaviour (cart, tabs, language, ordering) but
   binds to the already-present markup instead of building it from scratch.

```
            ┌─────────────────────────────┐
content.json│  shared render module       │  ← single source of HTML + JSON-LD
(published) →│  renderMenuHTML()           │
            │  renderReviewsHTML()         │
            │  renderStoryHTML()/FAQ       │
            │  buildJsonLd()  (from seo.js)│
            └──────────┬─────────┬─────────┘
                       │         │
          server/edge ▼         ▼ browser
     baked index.html (crawlable)   app.js hydrates interactivity
     + inline JSON-LD + meta        (cart, tabs, lang toggle)
```

---

## 4. Workstreams

### WS-A — Extract a shared render module (fixes S6; unblocks everything)

- Create `js/render-core.js` (or `shared/render-core.js`) exporting **pure** functions that
  return HTML strings and take data + lang + currency config as arguments:
  `renderMenu(items, categories, lang, currency)`, `renderReviews(reviews, lang)`,
  `renderGallery(gallery, lang)`, `renderStory(i18n, lang)`, `renderFaq(faq, lang)`.
- Move the **markup templates** currently inside `app.js`'s `renderMenu/renderReviews/...`
  (the `innerHTML` string templates) into this module. Keep DOM-only concerns
  (`createElement`, `addEventListener`, cart wiring) in `app.js`.
- Move the JSON-LD graph builder out of `seo.js`'s locked engine into the shared module
  (`buildJsonLd(data, seoConfig, lang)`), so the **same** graph is emitted server-side.
- Module must have **no `window`/`document` dependencies** in its core path so it runs under
  Node and Netlify Edge. (Browser and server both import it.)
- *Template-evolution note:* this edits the currently-locked `app.js` and `seo.js` engines —
  ship it under the same template version bump already established in
  `admin-page-implementation-plan.md §11`.

### WS-B — Generate baked HTML server-side (fixes S1–S5, S8)

Two viable mechanisms — **recommend B1**:

- **B1 (recommended): Edge render with cache.** Add a Netlify Edge Function at `/` that loads
  `published.json`, runs the shared module to produce full HTML (menu/reviews/story/FAQ baked
  in + `<script type="application/ld+json">` inlined + canonical/og/twitter meta filled from
  `SEO_CONFIG`), and returns it with a cache header (e.g. `s-maxage` + stale-while-revalidate).
  - No redeploy per edit; always reflects the latest publish.
  - Uses the **separate edge-function allowance (1M/mo free)** — does not touch the 300 credit
    pool (consistent with `admin-plan §4` cost model).
- **B2 (simpler fallback): Pre-render on publish.** Extend `functions/publish.js` to render
  `index.html` (and per-language variants) with the shared module and write them as static
  assets / trigger a lightweight deploy. Truly static, but a deploy-on-publish costs ~15
  credits each (acceptable at a few publishes/week).

Either way: **JSON-LD is inlined into the served HTML**, so `seo.js`'s runtime
`injectJsonLd()` becomes redundant on the baked path (keep `SEO_CONFIG` as the data source;
the engine moves to WS-A). Resolve **S8** by requiring `SEO_CONFIG.baseUrl` to be set (the
generator needs an absolute origin for canonical/og:url/JSON-LD `url`); fail the build loudly
if it's empty (see WS-E).

### WS-C — Bilingual crawlable pages (fixes S9)

- Generate **distinct URLs per language** — `/` (en) and `/vi/` — each with its **own baked
  menu/reviews/story/FAQ in that language** and its own JSON-LD, plus reciprocal **`hreflang`**
  link tags and `og:locale`. The edge function (B1) branches on path; the pre-render (B2)
  emits two files. Data comes from the existing `{en, vi}` pairs in `content.json` — no new
  content authoring.
- Decision gate: if VI AI-discovery is out of scope for v1, at minimum bake the default
  language fully (still fixes S1–S5) and add `hreflang` later. Recommended: do both, since the
  data already exists.

### WS-D — Fix and generate crawl/AI files (fixes S7, S8, S11)

- Generate `sitemap.xml` from `SEO_CONFIG.baseUrl` listing **all language URLs**; drop the
  `example.com` placeholder. Generate `robots.txt` with the real `Sitemap:` URL.
- Generate `llms.txt` from `data.js` so it lists **all 12 dishes** (or a clearly-marked
  representative subset) and stays in sync — no hand-maintained drift.
- Produce these in the same publish/build step as the HTML so they never go stale per site.

### WS-E — Acceptance test / guardrail (fixes S10) — **non-negotiable**

- Add an automated **JS-disabled crawl check** that fetches each rendered URL (raw HTML, no JS)
  and asserts:
  - all **12** dish `name`s **and** their prices **and** descriptions are present,
  - exactly one `application/ld+json` block exists and **validates** (schema.org / Rich
    Results), containing a `Menu` with the full item count and an `aggregateRating`,
  - canonical/og:url are absolute (catches empty `baseUrl`, S8),
  - `hreflang` reciprocity if bilingual (WS-C).
- Wire it into the publish step (block promote on failure) and/or CI. This is what prevents a
  silent regression back to the current state.

---

## 5. Per-file change summary

| File | Change |
|---|---|
| `js/render-core.js` *(new)* | Shared pure render + `buildJsonLd` (WS-A) |
| `js/app.js` | Use shared templates; **hydrate** existing markup instead of building empty grids |
| `js/seo.js` | Keep `SEO_CONFIG`; engine moves to render-core; require `baseUrl`; runtime inject only as fallback |
| `functions/publish.js` | Generate baked HTML + sitemap/robots/llms (B2) or hand off to edge (B1); run acceptance check before promote |
| `netlify/edge-functions/render.js` *(new, if B1)* | Edge SSR of `/` and `/vi/` from `published.json` with cache |
| `netlify.toml` | Register edge function + routes; per-language redirects; cache headers |
| `sitemap.xml`, `robots.txt`, `llms.txt` | Become **generated** artifacts (WS-D) |
| `scripts/verify-crawlable.*` *(new)* | JS-disabled acceptance test (WS-E) |
| `TEMPLATE.md` | Document baked-render model + per-site `baseUrl`/`ogImage` requirement |

---

## 6. Phased delivery

| Phase | Scope | Shortcomings | Est. |
|---|---|---|---|
| R1 | **WS-A** shared render module (extract templates + JSON-LD builder; no behavior change yet) | S6 | 1–1.5 d |
| R2 | **WS-B1** edge render of default-language `/` with baked menu/reviews/story/FAQ + inline JSON-LD; `app.js` hydration | S1–S5, S8 | 1.5–2 d |
| R3 | **WS-E** crawlable acceptance test wired into publish (lock the fix in) | S10 | 0.5 d |
| R4 | **WS-D** generated sitemap/robots/llms from real `baseUrl` + full dish list | S7, S11 | 0.5 d |
| R5 | **WS-C** per-language `/vi/` + hreflang | S9 | 1–1.5 d |
| R6 | QA: Rich Results validation, JS-disabled re-crawl, admin publish round-trip | all | 0.5 d |
| **Total** | | | **~5–6.5 days** |

**Minimum to answer "can AI read every menu item?" = R1 + R2 + R3 (~3–4 days):** after these,
all 12 items with prices, descriptions, and tags ship in the fetched HTML and in valid
inline JSON-LD, verified automatically.

---

## 7. Acceptance criteria (definition of done)

1. `curl`-ing each page (no JS) returns HTML containing **all 12 dishes**, each with its
   **price** and **description**, plus all visible reviews and FAQ Q&As.
2. The fetched HTML contains **one valid** `application/ld+json` graph with a `Menu` whose
   `MenuItem` count equals the live menu, item `Offer` prices, dietary tags, and an
   `aggregateRating` from real reviews.
3. Canonical, `og:url`, `og:image`, and JSON-LD `url` are **absolute** (real domain).
4. If bilingual: `/` and `/vi/` each carry their language's baked content + reciprocal
   `hreflang`.
5. An **admin publish** updates all of the above with **no full redeploy** (B1) — humans and
   crawlers see the new content together.
6. The WS-E check passes in the publish pipeline and blocks promotion on any regression.

---

## 8. Risks & notes

- **Touching locked engines (`app.js`, `seo.js`):** required for the shared module; ship under
  the existing template-evolution sign-off, not as a one-off.
- **Hydration mismatch:** if `app.js` re-renders from scratch over baked markup, avoid a flash
  / duplicate DOM — prefer binding listeners to existing nodes. Keep server and browser output
  identical via the single shared module (WS-A) so hydration is clean.
- **Edge cold reads:** edge function reads `published.json` per cache miss; with
  stale-while-revalidate the visitor cost is negligible and stays off the credit pool.
- **`baseUrl` discipline:** the biggest silent-failure risk (S8) — the acceptance test must
  fail the build if it's empty, since the template ships it blank.
- **Don't rely on llms.txt** to carry the menu — it's a complement, not the fix; the HTML +
  JSON-LD baking is what makes the menu reliably AI-readable.

---

## 9. Open decisions

1. **Serving mechanism:** edge render (B1, recommended — no redeploy, off the credit pool) vs
   pre-render-on-publish (B2, simpler, ~15 credits/publish)?
2. **Bilingual now or later:** ship `/vi/` in this pass (WS-C) or default-language only first?
3. **`seo.js` runtime injector:** remove once baking lands, or keep as a no-JS-host fallback?
4. **Where the acceptance test runs:** publish-function gate, CI, or both?

No code is written until you approve. Recommended start: **R1 → R2 → R3**, which directly and
verifiably resolves the "every menu item readable by AI" requirement.
