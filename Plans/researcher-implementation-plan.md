# Implementation Plan — Restaurant Researcher (Google Maps → template-ready research bundle)

**Project:** Vietbuilder (restaurant template) — new `Researcher/` module
**Goal:** from a single Google Maps link, research everything the website template needs,
**reliably harvest all of the restaurant's Google Maps photos**, and produce a reviewable
research bundle plus a checklist that flags anything missing (e.g. email).
**Status:** implementation plan only (no code written).

### Decisions locked (from you)
- **Photos: Apify Google Maps Scraper is the DEFAULT source; Claude-in-Chrome browser
  automation is the FALLBACK** (no-third-party / when you don't want to send a request out, or
  if Apify is unavailable). Both feed the *same* downstream pipeline (manifest, owner/user
  tagging, checklist, apply) — only Phase 2's URL collection differs.
- **Budget:** Apify is ~free at your volume — it includes **$5/month of credits**, base scrape is
  ~$4/1,000 places and the **photos add-on is ~$0.50 per 1,000 *places*** (per place, not per
  photo), so one restaurant's full photo set is well within the free credits. Needs one secret:
  `APIFY_TOKEN`. The browser fallback stays zero-cost/no-key. (Official Places API still not used
  for photos — hard ~10-photo cap.)
- **Photos: download all, human picks** — grab everything, tag each as owner- vs user-posted for
  licensing, a person curates which to publish.
- **Output: both** — a research bundle *and* an apply step that fills the template from it.

---

## 1. Feasibility summary (what's reliable vs not)

| Need | Source | Reliability | Notes |
|---|---|---|---|
| Name, address, geo, phone, hours, price level, category, website, rating | Maps place panel (browser) | High | Also parseable from the page's embedded JSON + URL coords |
| **All photos** | **Apify actor (default)**; Maps Photos tab via browser (fallback) | **High (Apify) / best-effort (browser)** | Official API caps at ~10. Apify returns the full categorized set in one call; the browser fallback scroll-harvests and reports coverage. Either way completeness is reported, never falsely claimed 100% |
| Reviews (3–6 for template) | Maps reviews section (browser) | High | Template only shows a few |
| Email | **Not on Google Maps** | Derived/Manual | Recover from the restaurant's website/socials, else flag missing |
| WhatsApp / Zalo | Not distinguished on Maps | Manual confirm | Phone may differ from messaging number |
| Web3Forms key, order inbox, domain (baseUrl), brand logo | Not researchable | Manual | Owner-provided; always flagged |
| Story / hero copy / FAQ answers / VI translations | Synthesised from research | Drafted, needs review | Agent drafts from facts + reviews; VI = translate EN |

**ToS / legal notes to keep visible:** automating Google Maps is against Google's ToS — doing it
at low volume in your own browser for your own client is lower-risk but not zero-risk. Maps
*user* photos are copyright of the uploader; that's why we tag owner vs user and leave the
publish decision to a human (your chosen "download all, human picks").

---

## 2. Architecture

A **hybrid agent-orchestrated pipeline**: the browser steps (which need a live session) are run
by the agent via Claude-in-Chrome; the deterministic steps (download, assemble, checklist, apply)
are plain Node ESM scripts. A `SKILL.md` makes it invokable as "research `<maps link>`".

```
Researcher/
  README.md                     # how to run, end-to-end
  SKILL.md                      # agent skill: "research <maps url>" → runs the pipeline
  spec/
    required-fields.json        # the template data contract + per-field {source, required, manual}
  scripts/
    resolve-link.mjs            # normalise/redirect the Maps URL → {placeUrl, coords, cid}
    apify-place.mjs             # DEFAULT: call Apify actor → place facts + photo URLs + reviews
    harvest-photos.js           # FALLBACK in-page JS (Chrome javascript_tool): scroll grid → photo URLs
    extract-place.js            # FALLBACK in-page JS: read name/address/phone/hours from the page
    download-photos.mjs         # full-res download of collected URLs → photos/ + manifest (shared by both sources)
    assemble-research.mjs       # merge raw extracts → research.json (template-shaped)
    verify-research.mjs         # research.json vs required-fields → CHECKLIST.md + MISSING.md
    apply-to-template.mjs       # research.json → fills ../js/*.js SSOT + gallery images
    lib/ { safe-read.cjs, schema.mjs, url.mjs, money.mjs, apify.mjs }
  .env.example                  # APIFY_TOKEN=  (default photo source; browser fallback needs no key)
  runs/
    <slug>-<YYYYMMDD>/
      raw/ { place.json, reviews.json, website.json, photo-urls.json }
      photos/ + photos-manifest.json
      research.json
      CHECKLIST.md
      MISSING.md
```

Per-run folders make every run reviewable, re-runnable, and non-destructive.

---

## 3. The pipeline, step by step

### Phase 0 — Input & resolve
- Input: a Google Maps URL (full place URL, `goo.gl/maps` short link, or a share link).
- `resolve-link.mjs`: follow redirects to the canonical place URL; extract `@lat,lng,zoom`, the
  CID/`!1s0x…` place id, and a slug from the place name in the URL. Create
  `runs/<slug>-<date>/`. Output `raw/resolved.json`.

### Phase 1 — Place facts
- **Default:** taken from the same **Apify** call as Phase 2A (`apify-place.mjs` writes
  `raw/place.json`) — name, category/cuisine, full address, phone, website, weekly opening hours,
  price level, rating, review count, coordinates, and the claimed/owner flag. No separate request.
- **Fallback (browser):** if using the browser path, the agent (Claude-in-Chrome) `navigate`s to
  the place URL and runs `extract-place.js` via `javascript_tool`, reading from **three** sources
  in priority order — (1) the embedded `APP_INITIALIZATION_STATE` JSON blob, (2) stable ARIA/role
  selectors, (3) the URL for coords/ids — recording which source filled each field → `raw/place.json`.

### Phase 2 — Photos + facts (the reliability-critical part)
Goal: collect **every** photo URL, full-res, tagged by category and owner/user. **Default path =
Apify (one call, returns the full categorized set + facts + reviews); fallback = browser scroll-
harvest.** Both converge on the same `raw/photo-urls.json` shape, then the same downloader.

**2A — DEFAULT: Apify Google Maps Scraper (`apify-place.mjs`)**

Actor: **`compass/crawler-google-places`** ("📍 Google Maps Scraper", by Compass). One
synchronous call returns the place facts, the **full image set categorized** (Owner, Menu, Food &
drink, Vibe, …), and reviews — so Phase 1 facts and Phase 2 photos can come from the *same* call.

Endpoint (POST, returns dataset items synchronously):
```
https://api.apify.com/v2/acts/compass~crawler-google-places/run-sync-get-dataset-items?token=$APIFY_TOKEN
```
Photos-focused input (keep enrichment add-ons OFF to stay in the free credits):
```jsonc
{
  "startUrls": [{ "url": "<resolved Google Maps place URL>" }],  // exact place, no search
  "maxImages": 9999,            // 0 = none; set high to pull ALL photos for the place
  "scrapeImageAuthors": true,   // attribution → lets us tag owner vs user
  "maxReviews": 10,             // a few for the template REVIEWS; keep low for cost
  "language": "en",
  "scrapePlaceDetailPage": true,
  "includeWebResults": false,   // off → no extra cost
  "maximumLeadsEnrichmentRecords": 0  // off → don't buy email/social enrichment here
}
```
`apify-place.mjs` (Node) POSTs this with `lib/apify.mjs`, reads the returned dataset item, and:
- writes facts → `raw/place.json` (name, address, phone, website, categories, hours, location,
  rating, price level, claimed/owner flag),
- normalises images → `raw/photo-urls.json` as `[{ id, url, tab/category, source }]`, where
  `source:"owner"` is set for owner-attributed images (from `scrapeImageAuthors`) and the rest
  `"user"`; URLs are rewritten to **full-res** (`=s0`),
- writes the returned reviews → `raw/reviews.json`.
Cost guardrail: only `startUrls` + `maxImages` + low `maxReviews`; **no** email/social
enrichment add-ons (those are the expensive line items). One restaurant ≈ free within the
$5/month credits.

**2B — FALLBACK: browser scroll-harvest (`harvest-photos.js` via Claude-in-Chrome)**

Use when you don't want to send the URL to a third party, or Apify is unavailable. Open the
**Photos** surface; Google groups photos into tabs (**All, By owner, Menu, Food & drink, Vibe,
Videos, …**) — harvest **"By owner"** separately and tag `source:"owner"`. For each tab,
`harvest-photos.js`:
- locates the scrollable grid; **scrolls until stable** (recount tiles each pass; stop when
  unchanged for N passes **or** a max-iteration/timeout guard trips — always terminates);
- collects each tile URL (`img src` / `background-image`), **rewrites the size token** to `=s0`
  for full-res, **dedupes by the photo-id segment** (path before `=size`);
- returns `[{ id, url, tab, source }]` → merged into the same `raw/photo-urls.json`.
If a CAPTCHA/anti-bot wall appears it **halts and writes a "blocked — solve in the open browser /
switch to Apify" note** rather than returning a partial set.

**2C — Shared download + manifest (both paths)** — `download-photos.mjs`
- Reads `raw/photo-urls.json` (via the fail-closed `safe-read` helper), downloads each at full
  res into `photos/` named `<category>-<index>-<id>.jpg`, retries failures, and writes
  `photos-manifest.json` `{ id, category, source, localPath, originalUrl, bytes, width?, height? }`.
- **Coverage report** (into CHECKLIST.md): unique photos downloaded vs the place's stated photo
  count (when known), plus the owner/user split and any failed downloads — the honest reliability
  signal, reported not assumed.

### Phase 3 — Fill what Maps can't (browser + WebFetch)
- **Website** (from `place.json`): fetch the restaurant's site; extract **email** (`mailto:`,
  contact page), **social links** (Facebook/Instagram/TripAdvisor → `seo.sameAs`), an **about/
  story**, and a **menu** (dish name, price, description, veg/spicy tags) if Maps' menu is thin.
- **Socials:** if found, mine for email, more photos, and story details.
- **Reviews:** harvest the top 3–6 Maps reviews (text, author display name, star rating) →
  `raw/reviews.json` for the template `REVIEWS`.
- **Currency:** infer from country (e.g. Vietnam → VND ₫ after, 0 decimals); flag for confirm.

### Phase 4 — Assemble `research.json`
`assemble-research.mjs` normalises everything into the **template's field shape** (so the apply
step is trivial and the checklist can diff against the contract):

```jsonc
{
  "config": { "name","shortName","telephoneDisplay","telephoneHref","email_public",
              "address","geo":{"lat","lng"},"hours":[…],"mapEmbedSrc","directionsHref",
              "currency":{…},"logo?":"" ,"whatsapp?":"","zalo?":"","email?":"" },
  "seo":    { "priceRange","servesCuisine":[…],"acceptedPayments":[…],"sameAs":[…],"baseUrl?":"" },
  "i18n":   { "en": { "meta.title","meta.description","hero.*","about.*","faq.*","visit.*",… },
              "vi": { … } },            // VI = machine-translated from EN, flagged "needs review"
  "menu":   { "categories":[…], "items":[{ "id","cat","price","tags","name":{en,vi},"desc":{en,vi} }] },
  "reviews":[ { "stars","name","text":{en,vi} } ],
  "photos": { "manifest":"photos-manifest.json","ownerCount","userCount","coverage":{…} },
  "_meta":  { "mapsUrl","website","retrievedAt","fieldSources":{…} }
}
```
Drafted text (titles, hero, FAQ answers, story, VI translations) is generated by the agent from
the researched facts + reviews and marked in `_meta.fieldSources` as `"drafted"`.

### Phase 5 — Completeness checklist + gap file
`verify-research.mjs` diffs `research.json` against `spec/required-fields.json`. Each field is
classified **found / drafted / missing / needs-confirm**, with its value + source. Outputs:

- **`CHECKLIST.md`** — every template field, ✓/⚠/✗, value, and source (incl. the photo coverage
  report).
- **`MISSING.md`** — only the gaps, each with a clear "what & where to get it" line, e.g.:
  - `email (order inbox)` — *not on Google Maps; found public email X on website, but confirm the
    inbox that should receive orders.*
  - `web3formsKey` — *create free at web3forms.com and verify the inbox.*
  - `whatsapp / zalo` — *confirm messaging numbers with the owner (phone on Maps is X).*
  - `baseUrl` — *set the live domain.*
  - `VI translations` — *auto-translated; have a Vietnamese speaker review.*
  - `logo / brand` — *choose an emoji or supply a logo.*

`spec/required-fields.json` is the single contract; it mirrors the template SSOT
(`js/config.js`, `js/seo.js`, `js/data.js`, `js/i18n.js`) and tags each field:
`source: maps|website|generated|manual`, `required: true|false`.

### Phase 6 — Apply step (after human review/curation)
`apply-to-template.mjs` takes the (reviewed) `research.json` + the curated photo selection and
writes into the template SSOT:
- `js/config.js` facts, `js/seo.js` facts, `js/data.js` `MENU_*` / `REVIEWS` / `GALLERY`,
  `js/i18n.js` EN/VI values.
- Copies the **selected** photos into the template's assets and wires `GALLERY` / dish `image`
  URLs to them.
- **Deliberately leaves blank** anything in `MISSING.md` that's owner-supplied — notably
  `config.email` (order inbox) and `web3formsKey` — so the template's **scrub gate forces the
  human to set them** before deploy (clean tie-in to the template hardening plan).
- After apply, run the template's own `prebake → verify-crawlable → verify-no-template-data` so a
  research-filled site is immediately validated (and provably contains no "Golden Lotus").

---

## 4. Photo-harvest spec

**Default (Apify)** is a single API call — see §3 Phase 2A; no scrolling, the actor returns the
full categorized image set. The spec below is the **fallback** browser harvester only.

`harvest-photos.js` (runs in-page via Chrome `javascript_tool`), pseudocode:

```js
// returns [{ id, url, tab, source }]
async function harvest(tabLabel, source) {
  const grid = document.querySelector('[role="main"] [aria-label*="Photos"]') || /* fallbacks */;
  let last = -1, stable = 0, MAX = 200;
  for (let i = 0; i < MAX && stable < 3; i++) {
    grid.scrollTop = grid.scrollHeight;
    await sleep(700 + Math.random()*400);            // human-like, avoid throttle
    const n = grid.querySelectorAll('a[href*="/photos"], button img, [style*="googleusercontent"]').length;
    if (n === last) stable++; else { stable = 0; last = n; }
  }
  const urls = new Set();
  for (const el of grid.querySelectorAll('img, [style*="googleusercontent"]')) {
    let u = el.src || (el.style.backgroundImage.match(/url\("?(.*?)"?\)/)||[])[1];
    if (!u || !/googleusercontent|ggpht/.test(u)) continue;
    u = u.replace(/=w\d+-h\d+[^&]*/,'=s0').replace(/=s\d+[^&]*/,'=s0');  // full-res
    const id = u.split('=')[0].split('/').pop();
    urls.add(JSON.stringify({ id, url:u, tab:tabLabel, source }));
  }
  return [...urls].map(JSON.parse);
}
```
Run it once per tab ("By owner" → `source:"owner"`, others → `"user"`), merge, dedupe by `id`.
Completeness = unique ids vs the page's stated photo count → written to the coverage report.

Selectors are intentionally defensive with fallbacks; if Google changes the DOM, only this one
file needs updating (documented in README as the maintenance point).

---

## 5. Reliability, safety & reuse

- **Terminates & reports, never silently partial:** scroll caps, retries, and a coverage report;
  a blocked run writes an explicit note.
- **Strict file reads:** the Node scripts read `research.json`/manifests via the same fail-closed
  `safe-read` helper proposed in the template hardening plan (reuse `scripts/lib/safe-read.cjs`)
  so a truncated read can't corrupt assemble/apply.
- **Schema-validate** `research.json` before apply (`lib/schema.mjs`); refuse to apply an invalid
  bundle.
- **Idempotent & non-destructive:** per-run folders; apply writes to the template only on explicit
  invocation, after human curation.
- **Licensing surfaced:** owner vs user tag on every photo; `CHECKLIST.md` summarises counts and
  recommends preferring owner photos.

---

## 6. Phased build

| Phase | Deliverable | Est. |
|---|---|---|
| 1 | `spec/required-fields.json` (the contract) + `resolve-link.mjs` + `lib/apify.mjs` + run-folder scaffold | 0.5 d |
| 2 | **`apify-place.mjs` (default: facts + photos + reviews in one call) → `raw/*.json`** | 0.5–1 d |
| 3 | **`download-photos.mjs` + coverage report + owner/user tagging** (shared core) | 0.5–1 d |
| 4 | Browser **fallback** (`extract-place.js` + `harvest-photos.js`) | 0.5–1 d |
| 5 | Phase-3 website/socials extraction (email, sameAs, story, menu top-up) | 1 d |
| 6 | `assemble-research.mjs` + `verify-research.mjs` → CHECKLIST.md / MISSING.md | 1 d |
| 7 | `apply-to-template.mjs` + run template verifiers end-to-end | 1 d |
| 8 | `README.md` + `SKILL.md` + `.env.example` + a real end-to-end run on one restaurant | 0.5 d |
| **Total** | | **~5.5–7 d** |

**MVP (fastest useful):** Phases 1–3 (Apify path) + a minimal checklist (~1.5–2.5 d) already
deliver "paste a Maps link → all photos + core facts + reviews + a gap list." The browser
fallback (Phase 4) can follow.

---

## 7. Acceptance criteria

1. Given a Maps link, the **Apify** path produces `runs/<id>/` with `research.json`, downloaded
   photos + manifest, `CHECKLIST.md`, and `MISSING.md` from a single actor call; the **browser
   fallback** produces the identical bundle without any API key.
2. Photo collection returns the full set (owner + user), full-res, deduped, with a coverage
   report; owner photos are tagged. (Apify default; browser fallback reports best-effort coverage.)
3. Every template SSOT field appears in `CHECKLIST.md` as found/drafted/missing with its source.
4. Un-findable fields (email inbox, web3formsKey, whatsapp/zalo, baseUrl, logo, VI review) appear
   in `MISSING.md` with a clear "what & where" line.
5. `apply-to-template.mjs` fills the template, leaves owner-supplied blanks empty, and the
   template's `prebake → verify-crawlable → verify-no-template-data` all pass afterward.

---

## 8. Open/optional decisions (non-blocking — sensible defaults chosen)

- **Apify token:** provide `APIFY_TOKEN` (free account) for the default photo path; the browser
  fallback needs no key. A `--source=apify|browser` flag selects the path (default `apify`, auto-
  fallback to `browser` if the token is missing or a call fails).
- **Optional Places API add-on:** if you later want rock-solid structured facts, a single
  Place Details call (cheap) can backfill name/phone/hours/geo and cross-check the scraped values.
  Default: off. Say the word to include a `--places-key` path.
- **VI translation engine:** default is agent-drafted VI flagged for review. If you want
  machine-translation via an API instead, name it and I'll wire it; otherwise the agent drafts.
- **Where the plan lives:** this doc is in `Plans/`; on approval I can also drop a
  `Researcher/README.md` + `SKILL.md` skeleton so the workflow is self-documenting in the folder.

No code is written until you approve. Recommended start: Phases 1–3 (link → all photos + facts).
