# Implementation Plan — SEO for AI Recommendation (GEO / AEO)

**Project:** Golden Lotus restaurant website template
**Lens:** Generative Engine Optimization — getting the restaurant *recommended and cited* by
AI assistants (ChatGPT, Claude, Perplexity, Google AI Overviews), not just ranked in classic search.
**Date:** 2026-06-23
**Status:** Review + plan only. No project code has been written.
**Scope note:** This is a **template**; content varies per restaurant. Recommendations are
therefore designed to be **config-driven and inherited by every derived site**, never hand-tuned for one.

---

## 1. Verdict

**The site is well-built for humans but structurally weak for AI recommendation. As-is, a
typical derived restaurant would likely fall into the ~83% of restaurants that are invisible
in AI-generated recommendations.** Two flaws dominate, and both are fixable at the template level:

1. **The most valuable content is invisible to AI crawlers.** The menu, prices, dish
   descriptions, cuisine, and guest reviews are rendered by JavaScript into empty `<div>`s.
   Most AI crawlers and retrieval pipelines read raw HTML and do **not** execute JS, so the
   exact facts an assistant needs to recommend the place ("Do they have vegetarian phở?
   What's the price range? Is it good?") are not in the page they fetch.
2. **There is no structured data (schema.org JSON-LD).** Pages with valid structured data are
   ~2.3× more likely to appear in AI Overviews. The site has none — no `Restaurant`,
   `Menu`, `Review`, `aggregateRating`, or NAP markup. Three basic Open Graph tags is the
   entire machine-readable footprint.

Everything else (semantic HTML, headings, metadata depth, bilingual indexability, a thin
"about" story, FAQ content, crawl files) is secondary but compounding. The good news: the
content already exists as clean structured JS objects (`MENU_ITEMS`, `REVIEWS`, `SITE_CONFIG`),
so generating rich JSON-LD and a crawlable fallback is largely a **generation** task, not a
content-authoring one.

---

## 2. How AI assistants actually pick a restaurant (the model we're optimizing for)

When a user asks an assistant "good Vietnamese place in Hoi An old town, vegetarian-friendly,
takes reservations," the assistant decomposes it into **sub-queries** (cuisine, location,
dietary, reservations, price, sentiment) and assembles an answer from sources it can read and
trust. To be recommended, a site must therefore:

- **Be machine-readable without JS** — the facts must be in the fetched HTML / structured data.
- **State entity facts explicitly** — name, location, cuisine, hours, price range, dietary
  options, booking method — as data, not just styling.
- **Carry credibility signals** — reviews/ratings, specifics, dates, a real story, consistent
  NAP across the web.
- **Answer the sub-queries directly** — short, declarative, quotable statements (FAQ-style)
  map almost 1:1 to how assistants retrieve. Princeton's GEO study found citing specifics,
  stats, and quotations lifts AI visibility ~30–40%.

The current template fails the first two outright and only partially meets the rest.

---

## 3. Current-state findings (codebase review)

**Strengths (keep these):**

- Clean semantic landmarks: `<main>`, `<section>` per block, `aria-label`s, single `<h1>`.
- Decent base `<title>` and meta description; three Open Graph tags present.
- Content is cleanly separated into structured data (`MENU_ITEMS`, `MENU_CATEGORIES`,
  `REVIEWS`, `GALLERY`, `SITE_CONFIG`) — ideal raw material for JSON-LD generation.
- Real NAP text (address, hours, phone, map) is present in the Visit block's HTML.
- Bilingual EN/VI content authored throughout.

**Gaps found (detail in §4):**

- **JS-only rendering** of menu (`#menuGrid`), tabs (`#menuTabs`), gallery (`#galleryGrid`),
  reviews (`#reviewsGrid`) — these are empty in the served HTML.
- **No JSON-LD** anywhere (`grep` for `application/ld+json` = 0 hits).
- **No `og:image`, `og:url`, `og:locale`, no Twitter Card, no canonical link.**
- **Broken heading hierarchy:** `<h1>` (hero) → `<h3>` (highlights) with **no `<h2>`**; the
  Highlights section has no section heading at all.
- **"Our Story" content exists in `i18n.js` (`about.eyebrow/title/p1/p2/cta`, EN+VI) but is
  NOT rendered** — there is no About/Story block in `index.html`. Free, high-value content
  is sitting unused.
- **No `robots.txt`, no `sitemap.xml`, no `llms.txt`, no web manifest.**
- **Bilingual is JS-toggled on one URL** — VI content has no distinct, indexable URL and no
  `hreflang`, so the Vietnamese version is effectively invisible to crawlers.
- **No FAQ content** — nothing that directly answers AI sub-queries (dietary, hours,
  reservations, parking, payment, kid-friendliness, etc.).
- **No structured business facts** for geo coordinates, opening-hours specification,
  price range, cuisine type, accepted payments, or social `sameAs` profiles.
- **Emoji placeholders instead of real images** → no `og:image`, no `ImageObject`, weak
  visual entity signals (ties into the separate image-upload plan).

---

## 4. Gap analysis (prioritized)

| # | Gap | AI-recommendation impact | Severity | Effort |
|---|---|---|---|---|
| G1 | Menu/prices/reviews rendered by JS into empty divs — invisible to non-JS crawlers | **Critical** — the core facts for recommendation are absent from fetched HTML | 🔴 Critical | M |
| G2 | No schema.org JSON-LD (Restaurant, Menu, Review, aggregateRating, LocalBusiness) | **Critical** — ~2.3× lift from structured data forfeited; AI can't reliably parse entity | 🔴 Critical | M |
| G3 | No FAQ / "good to know" content answering AI sub-queries | High — misses the exact format assistants retrieve | 🟠 High | M |
| G4 | "Our Story" content unused (not in DOM) → thin entity narrative | High — story/specifics build the distinctiveness AI cites | 🟠 High | S |
| G5 | Bilingual via JS toggle, one URL, no hreflang | High — entire VI audience unreachable by crawlers | 🟠 High | M–L |
| G6 | Incomplete metadata: no canonical, og:image/url/locale, Twitter card | Medium — weaker sharing/snippet + duplicate-content risk | 🟡 Medium | S |
| G7 | Broken heading hierarchy (h1→h3, no section h2s) | Medium — weaker topical structure for parsers | 🟡 Medium | S |
| G8 | No robots.txt / sitemap.xml / llms.txt | Medium — crawl/discovery + curated AI index missing | 🟡 Medium | S |
| G9 | No structured business facts (geo, hours spec, priceRange, cuisine, payments, sameAs) | Medium — required fields for rich Restaurant schema | 🟡 Medium | S |
| G10 | Emoji placeholders, no real images / alt / ImageObject | Medium — weak visual entity signals | 🟡 Medium | M (covered by image plan) |

(S/M/L = small/medium/large effort.)

---

## 5. The crawlability problem (G1) — the single most important fix

**Problem.** `app.js` renders the menu, gallery, and reviews at runtime. An AI crawler that
fetches the URL sees `<div id="menuGrid"></div>` — empty. So the assistant never learns the
dishes, prices, cuisine, or sentiment, which is precisely what it needs to recommend the place.

**Three ways to solve it (recommend A+B together):**

- **A. Pre-render the content into static HTML at publish time.** A small generation step
  reads `data.js` / `config.js` / `i18n.js` and writes the menu, reviews, and story as real
  HTML into `index.html` (and per-language variants). This plugs cleanly into the **publish
  step of the admin plan** (`/admin` → publish regenerates static HTML + JSON-LD + sitemap).
  *Best because it produces fully crawlable pages with zero runtime cost.*
- **B. Emit complete JSON-LD** containing the full menu, prices, reviews, and ratings (see §6).
  Crawlers parse JSON-LD even when they skip JS, so this delivers the facts in machine form
  regardless of rendering. Cheapest high-impact win; do it even if A slips.
- **C. (Fallback only)** Inline a `<noscript>` static copy of menu/reviews. Works but
  duplicates content and is harder to keep in sync; use only if A is deferred.

**Recommended:** A (static pre-render at publish) **and** B (JSON-LD) — they reinforce each
other: humans and JS users get the dynamic site, crawlers get real HTML *and* structured data.

---

## 6. Structured data plan (G2, G9) — generated from existing data

Add a **generated** `<script type="application/ld+json">` block (built from config/data, not
hand-written, so every derived site inherits correct markup). Recommended graph:

- **`Restaurant` / `LocalBusiness`** — `name`, `description`, `address`
  (`PostalAddress`), `geo` (`GeoCoordinates`), `telephone`, `email`, `url`, `image`,
  `servesCuisine`, `priceRange`, `openingHoursSpecification`, `acceptsReservations: true`,
  `menu` (URL), `sameAs` (social/Google/TripAdvisor/Yelp profiles), `hasMenu`.
- **`Menu` → `MenuSection` → `MenuItem`** — generated from `MENU_CATEGORIES` + `MENU_ITEMS`,
  each item with `name`, `description`, `offers.price` + `priceCurrency` (from
  `SITE_CONFIG.currency`), and dietary `suitableForDiet` derived from tags
  (e.g. `veg` → `VegetarianDiet`).
- **`Review` + `aggregateRating`** — generated from `REVIEWS` (rating, author, body). Surface
  an aggregate rating so assistants have a sentiment signal. *Use only genuine reviews.*
- **`FAQPage`** — generated from a new FAQ content block (§7).
- **`BreadcrumbList`** and **`WebSite`** — light, helps entity grounding.

**New data needed** (drives the schema; add a config block — see §9): geo lat/long, structured
opening hours, `priceRange` (e.g. `$$`), cuisine list, accepted payments, social/`sameAs` URLs.

**Validation:** every build must pass Google Rich Results Test + schema.org validator; invalid
markup can hurt rather than help.

---

## 7. New content sections to add (incl. your "Our Story" idea)

Your instinct is right — and one of these is nearly free because the copy already exists.

**7.1 Our Story / About (G4) — recommended, high value, low effort.**
The `about.*` translations (EN+VI) already exist but aren't rendered. Add an `ABOUT` block
between Highlights and Menu. For AI recommendation, expand it beyond the current two
sentences into an **entity-rich narrative**: founding year, founder, neighborhood, signature
dishes by name, sourcing, what makes it distinct, who it's for (travelers, families,
vegetarians). Specifics and a real story are exactly what assistants quote. Add `AboutPage`/
entity description to the JSON-LD. *As a template, ship a tokenized skeleton + a content
checklist so each restaurant fills in concrete specifics.*

**7.2 FAQ section (G3) — recommended, highest GEO leverage per hour.**
Add an `FAQ` block whose Q&As map directly to AI sub-queries: "Do you have vegetarian/vegan
options?", "Do you take reservations?", "What are your opening hours?", "What's the price
range?", "Do you offer takeaway/delivery?", "Is it family-friendly?", "Do you have
English-speaking staff?", "Where exactly are you / parking?". Back it with `FAQPage` JSON-LD.
This is the format generative engines retrieve most readily. Template ships standard questions;
restaurants edit the answers.

**7.3 "Good to know" / amenities strip (optional, supports §7.2).**
A compact, scannable facts block (cuisine, price range, hours, dietary, payment, languages,
reservations, kid-friendly). Doubles as human UX and as explicit, parseable entity facts.

> All three are **template-level additions** with per-restaurant content, consistent with the
> fixed-block philosophy in `TEMPLATE.md`.

---

## 8. Bilingual indexability (G5)

Today both languages share one URL and swap via JS, so crawlers see only the default language
and the VI market is invisible. Options, in order of SEO value:

- **Best: distinct URLs per language** (`/` + `/vi/`, or `?lang=` rendered server-side at
  publish) with reciprocal **`hreflang`** tags and per-language `<title>`/description/JSON-LD.
  Makes both languages independently recommendable. Fits the publish-time pre-render (§5A).
- **Lighter: keep one URL but pre-render the default language fully** and add `hreflang` to a
  secondary path. Partial win.
- Decision needed: is VI-language AI discovery a goal? If yes, budget for per-language pages.

---

## 9. Template architecture for SEO (so every site inherits it)

Keep it config-driven and centralized:

- **New `js/seo.js` (or a `seo` block in `config.js`)** holding the structured business facts:
  geo, `openingHoursSpecification`, `priceRange`, `servesCuisine[]`, `acceptedPayments[]`,
  `sameAs[]`, default `ogImage`, canonical base URL, FAQ entries.
- **A generator** (runs at publish/build) that reads `config.js` + `data.js` + `i18n.js` +
  `seo.js` and emits: pre-rendered HTML (§5A), the JSON-LD graph (§6), `<head>` meta
  (canonical, og:*, twitter:*, hreflang), `sitemap.xml`, `robots.txt`, and an optional
  `llms.txt`. This slots into the **admin publish step** already planned for `/admin`.
- **`TEMPLATE.md` update:** document the new ABOUT/FAQ blocks and the `seo.js` fields as
  standard, with a per-restaurant SEO content checklist (specific dishes, real reviews,
  accurate hours/geo, social profiles).
- **Crawl files:** `robots.txt` (allow + sitemap reference; allow reputable AI crawlers per
  the owner's preference), `sitemap.xml` (all language URLs), and `llms.txt` as a
  **complement** — note it is not yet an adopted standard and gives no proven lift alone, so
  it is low priority versus JSON-LD.

---

## 10. Off-site note (cannot be fixed in code, but decisive)

AI restaurant recommendations lean heavily on **third-party signals**: Google Business
Profile, Yelp, TripAdvisor, and especially Reddit (frequently cited by ChatGPT/Perplexity).
On-site work makes the restaurant *parseable and citable*; off-site presence makes it
*authoritative*. The template should include an **owner checklist** to claim/complete Google
Business Profile and key directories, keep **NAP identical** to the site, and gather reviews —
otherwise the best on-page markup still under-competes. Document this in `TEMPLATE.md`; it is
guidance, not code.

---

## 11. Phased implementation

| Phase | Scope | Severity addressed | Est. |
|---|---|---|---|
| 1. JSON-LD + business facts | Add `seo.js` fields; generate Restaurant/Menu/Review/aggregateRating JSON-LD from existing data; validate | G2, G9 | 1–1.5 d |
| 2. Crawlable content | Pre-render menu/reviews/story into static HTML at publish (tie into admin publish step); `<noscript>` fallback if needed | G1 | 1.5–2 d |
| 3. New sections | Render Our Story (expand copy) + FAQ + "good to know"; wire FAQPage/AboutPage schema | G3, G4 | 1–1.5 d |
| 4. Metadata + headings | canonical, og:image/url/locale, Twitter card; fix h1→h2→h3 hierarchy, add section h2s | G6, G7 | 0.5 d |
| 5. Crawl + bilingual | robots.txt, sitemap.xml, llms.txt; per-language URLs + hreflang (if VI discovery in scope) | G8, G5 | 1–2 d |
| 6. Template + QA | Update TEMPLATE.md (SEO checklist, off-site checklist); validate Rich Results; re-crawl test with JS disabled | all | 0.5–1 d |
| **Total** | | | **~6–8.5 days** |

Lean v1 for fastest AI-visibility lift: **Phases 1 + 2 + the FAQ half of Phase 3** (~3–4 days)
delivers structured data + crawlable facts + sub-query answers — the highest-leverage 80%.

---

## 12. Measurement

- **Pre-ship:** validate every page in Google Rich Results Test + schema.org validator; fetch
  each page with JS disabled and confirm menu, prices, reviews, story, and FAQ are present.
- **Post-ship (3–6 weeks for first citation shifts; compounding over 3–6 months):** spot-check
  by asking ChatGPT / Claude / Perplexity / Google AI Mode representative local queries and
  noting whether the restaurant appears and what it cites; track Search Console impressions and
  any AI-referral traffic; monitor review/rating growth.

---

## 13. Open decisions for you

1. **Bilingual AI discovery (§8):** do we invest in per-language URLs + hreflang, or keep
   one-URL default-language pre-render for v1? (Biggest scope swing.)
2. **Pre-render mechanism (§5):** confirm we generate static HTML at the **admin publish
   step** (preferred, reuses that pipeline) vs a separate build script.
3. **Our Story depth (§7.1):** ship an expanded tokenized template + per-restaurant checklist?
4. **AI-crawler policy (§9):** explicitly allow major AI crawlers in robots.txt? (Owner's call —
   allowing them is what enables recommendation.)
5. **llms.txt:** include now as a low-cost complement, or defer (no proven standalone lift)?

No code is written until you approve. Phases 1–2 are the recommended starting point regardless
of the decisions above.

---

## Sources

- [83% of Restaurants Are Invisible in AI Search — Uberall report (BusinessWire)](https://www.businesswire.com/news/home/20260507962493/en/83-of-Restaurants-Are-Invisible-in-AI-Search-New-Uberall-Report-Reveals-the-Discovery-Gap-Reshaping-the-Quick-Service-Restaurant-Industry)
- [GEO 2026 guide (LLMrefs)](https://llmrefs.com/generative-engine-optimization)
- [Generative Engine Optimization — Backlinko](https://backlinko.com/generative-engine-optimization-geo)
- [GEO vs AEO vs SEO 2026 — Jasper](https://www.jasper.ai/blog/geo-aeo)
- [Schema JSON-LD & llms.txt survival guide — TallmanCode](https://tallmancode.co.za/blog/schema-json-ld--llmtxt-your-websites-survival-guide-in-the-age-of-ai-search)
- [What is llms.txt — the honest 2026 guide (SeekLab)](https://seeklab.io/blog/what-is-llmstxt-the-honest-2026-guide/)
