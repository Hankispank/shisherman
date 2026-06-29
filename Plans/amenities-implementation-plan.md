# Amenities / "Good to know" — Implementation Plan

**Goal:** add restaurant amenity facts (playground, high chairs, free Wi-Fi, family
friendly, garden, kids' menu, wheelchair access, A/C, power outlets, showers, car &
scooter parking, dogs welcome, etc.) so AI assistants and search engines can match and
recommend the restaurant — **visible to humans, machine-readable for AI, admin-editable,
and reusable across every template-derived site** (decisions confirmed with owner).

**Design principle (anti-bloat):** one source of truth (`SEO_CONFIG.amenities` = a list of
enabled keys). A single catalog in the locked engine turns that list into (1) a visible chip
strip, (2) `amenityFeature` JSON-LD, and (3) an `## Good to know` section in `llms.txt`. No
fact is typed more than once; nothing drifts.

---

## 1. Why this is the right approach

The signals AI/search actually consume for "find me a family-friendly / dog-friendly / Wi-Fi
café" are, in order of weight:

1. **schema.org `amenityFeature`** (`LocationFeatureSpecification`) + first-class booleans
   like `petsAllowed` on the `Restaurant` node — this is the canonical, structured field that
   mirrors Google Business Profile "attributes."
2. **`llms.txt`** — read verbatim by LLM-based assistants; a short labelled list is ideal.
3. **FAQ entries** (already feed `FAQPage` JSON-LD) — natural-language reinforcement.
4. **Visible on-page text** — confirms the facts for human visitors and crawlers.

All four are driven from the same enabled-keys list, so we get every surface with near-zero
duplication and no per-fact maintenance.

## 2. Architecture & data flow

```
js/seo.js          SEO_CONFIG.amenities = ["freeWifi","familyFriendly", ...]   ← EDITABLE (per site)
        │
js/render-core.js  AMENITIES_CATALOG (key → icon, EN/VI label, schema name)    ← LOCKED ENGINE (template)
        │          + helpers: amenityChips(keys,lang), amenitySchema(keys)
        ├──────────────► buildJsonLd()  →  restaurant.amenityFeature[] + petsAllowed
        │
netlify/edge-functions/lib/bake-core.mjs
        ├──────────────► bakeAmenities()  →  fills <!--AMENITIES_START/END--> in Visit block (crawlable)
        └──────────────► buildLlms()       →  "## Good to know" section
        │
js/seo.js (client)  re-renders the chip strip on load + languagechange (VI + admin live preview)
        │
admin/admin.js      checkbox group in Visit ▸ "SEO & Social" → writes draft.seo.amenities
```

This reuses the **exact pattern already used for MENU/GALLERY/REVIEWS** (HTML marker filled by
the baker, refreshed client-side), so it is consistent with the existing template machinery.

## 3. The amenity catalog (template-level, define once)

Canonical keys with bilingual labels, emoji, and schema mapping. Add as `AMENITIES_CATALOG`
in `js/render-core.js`. Order = display order.

| key                  | icon | EN label                | VI label                  | schema.org mapping |
|----------------------|------|-------------------------|---------------------------|--------------------|
| familyFriendly       | 👨‍👩‍👧 | Family friendly         | Phù hợp gia đình          | amenityFeature "Family friendly" |
| kidsPlayground       | 🛝   | Kids' playground        | Khu vui chơi trẻ em       | amenityFeature "Children's playground" |
| highChairs           | 🪑   | High chairs             | Ghế ăn cho bé             | amenityFeature "High chairs" |
| kidsMenu             | 🍼   | Kids' menu              | Thực đơn cho trẻ em       | amenityFeature "Kids' menu" |
| freeWifi             | 📶   | Free Wi-Fi              | Wi-Fi miễn phí            | amenityFeature "Free Wi-Fi" |
| digitalNomads        | 💻   | Laptop / nomad friendly | Chào đón dân du mục số    | amenityFeature "Good for working on laptop" |
| powerOutlets         | 🔌   | Power outlets           | Ổ cắm điện                | amenityFeature "Power outlets" |
| garden               | 🌳   | Spacious garden         | Khu vườn rộng rãi         | amenityFeature "Outdoor seating" |
| airConditioned       | ❄️   | Air-conditioned         | Máy lạnh                  | amenityFeature "Air-conditioned" |
| wheelchairAccessible | ♿   | Wheelchair accessible   | Lối vào cho xe lăn        | amenityFeature "Wheelchair-accessible entrance" |
| showers              | 🚿   | Showers for swimmers    | Phòng tắm cho khách bơi   | amenityFeature "Showers" |
| carParking           | 🅿️   | Car parking             | Bãi đậu ô tô              | amenityFeature "Parking available" |
| scooterParking       | 🛵   | Scooter parking         | Chỗ để xe máy             | amenityFeature "Motorbike parking" |
| dogsWelcome          | 🐕   | Dogs welcome            | Chào đón thú cưng         | `petsAllowed: true` **+** amenityFeature "Dogs allowed" |

Each `LocationFeatureSpecification` is emitted as
`{ "@type":"LocationFeatureSpecification", "name": <schemaName>, "value": true }`.
`dogsWelcome` additionally sets the first-class `restaurant.petsAllowed = true`.

> Catalog is the template's master list. A site enables a subset; unknown/absent keys are
> simply skipped. Adding a new amenity later = one catalog row, inherited by all sites.

## 4. File-by-file changes

### 4.1 `js/seo.js` — enable the list (EDITABLE values; per AGENTS.md this is allowed)
Add to the `window.SEO_CONFIG` object:
```js
// Amenities the assistant can match on. Keys come from AMENITIES_CATALOG
// (js/render-core.js). Only list what is genuinely true for this venue.
amenities: ["familyFriendly","freeWifi","garden","airConditioned","carParking","scooterParking"],
```
*(The Fisherman's actual set must be confirmed with the owner — see §6. The list above is a
placeholder, not asserted fact.)*

Add to the **client renderer** at the bottom of `js/seo.js` (inside the locked IIFE, alongside
`applyMeta`/`injectJsonLd`): a `renderAmenityStrip()` that reads `SEO_CONFIG.amenities`, builds
chips via `RenderCore.amenityChips(keys, lang())`, and writes them into the
`#amenities` container. Call it from `run()` so it fires on `DOMContentLoaded` **and**
`languagechange` (gives VI labels + admin live preview for free).

### 4.2 `js/render-core.js` — catalog + helpers + JSON-LD (LOCKED engine = template change)
1. Add `AMENITIES_CATALOG` (the §3 table) near `TAG_LABELS`.
2. Add helpers and export them on the `api` object:
   - `amenityChips(keys, lang)` → HTML string of `<span class="amenity">icon label</span>`.
   - `amenitySchema(keys)` → `{ features: LocationFeatureSpecification[], petsAllowed: bool }`.
3. In `buildJsonLd()`, after the restaurant node is assembled and before pushing to `graph`:
```js
if (seo.amenities && seo.amenities.length) {
  var am = api.amenitySchema(seo.amenities);   // or local fn ref
  if (am.features.length) restaurant.amenityFeature = am.features;
  if (am.petsAllowed) restaurant.petsAllowed = true;
}
```

### 4.3 `index.html` — visible strip inside the existing VISIT block (no new block)
Inside `BLOCK: VISIT` (around the `.visit` section, near the address list, ~line 296+), add a
marker-bounded container so the baker can fill it and it stays crawlable:
```html
<div class="amenities" id="amenities" aria-label="Amenities">
  <!--AMENITIES_START--><!--AMENITIES_END-->
</div>
```
This lives **inside** an existing block (does not add/reorder blocks) and uses the same
`<!--X_START--><!--X_END-->` convention the baker already owns.

### 4.4 `css/styles.css` — chip styling (template component; add once)
Add an `.amenities` flex-wrap container and `.amenity` chip rule (pill, small, uses existing
`--radius`/color tokens). Keep it compact — one wrapping row — to honour "no bloat."

### 4.5 `netlify/edge-functions/lib/bake-core.mjs` — server bake (LOCKED engine = template)
1. **`bakeAmenities(shim, html)`**: replace the `AMENITIES_*` marker with
   `RenderCore.amenityChips(seo.amenities, "en")`. Wire it into the bake pipeline next to the
   menu/gallery/reviews bakers so the no-JS HTML ships with amenities (crawlable).
2. **`buildLlms()`**: after the `## Profiles` block, append:
   ```
   ## Good to know

   - Family friendly
   - Free Wi-Fi
   - Spacious garden
   ...
   ```
   Generated from `RenderCore.amenityChips`-style label lookup over `seo.amenities`.

### 4.6 `js/i18n.js` — two reinforcing FAQ entries (pure content, both EN + VI)
Append `faq.q7/a7` and `faq.q8/a8` (the `collectFaq` loop already scans to 50, and the FAQ
`<details>` list in `index.html` should get two matching `data-i18n` rows). Suggested:
- *"Is The Fisherman family- and kid-friendly?"* → highchairs, space to run around, kids' menu.
- *"Do you have parking, Wi-Fi and air-conditioning?"* → parking for cars/scooters, free Wi-Fi, A/C, power outlets for remote workers.
These surface in the visible FAQ **and** the `FAQPage` JSON-LD with zero engine work.

### 4.7 `admin/admin.js` — editable toggles (Visit ▸ "SEO & Social")
In `openVisitEditor`, after the existing SEO fields (~line 460), add an **Amenities** group:
render one checkbox per `AMENITIES_CATALOG` key (bilingual label), checked if the key is in
`draft.seo.amenities ?? SEO_CONFIG.amenities`. On change:
```js
// reuse the existing setSeo channel (line ~464) so it persists like other SEO fields
draft.seo = draft.seo || {};
draft.seo.amenities = nextKeysArray;
if (window.SEO_CONFIG) window.SEO_CONFIG.amenities = nextKeysArray;
renderAmenityStrip();   // live preview
scheduleAutosave();
```
> **Critical:** persistence flows through `draft.seo.amenities`, **not**
> `buildDraftFromGlobals()` (which omits `seo` entirely). This matches how ogImage / sameAs /
> priceRange already save. Confirm `functions/save-content.js` stores `seo` wholesale (it does
> not key-whitelist) so no allow-list edit is needed.

## 5. Why nothing breaks the template guardrails
- `SEO_CONFIG.amenities` is an **editable value** — explicitly permitted by AGENTS.md.
- The catalog + JSON-LD + bake + llms changes are **engine changes made at the template level**,
  which AGENTS.md endorses ("a change to the template so all sites inherit it") rather than a
  one-off in a derived site. Land them in the master blueprint, then propagate.
- No block is added/removed/reordered; the strip lives inside the existing VISIT block via a
  baker marker, consistent with MENU/GALLERY/REVIEWS.
- No element `id`, `data-i18n` key, or form markup is changed.

## 6. Open item for the owner (facts, not design)
The plan is fact-independent, but the **enabled list must be verified** — which of the §3
amenities are actually true for The Fisherman? (e.g. is there a real playground? car parking?
dog policy?) Confirm before populating `SEO_CONFIG.amenities`; do not assert unverified
attributes, as wrong amenity data harms trust and can violate Google attribute policy.

## 7. Verification / QA (run after implementation)
1. `netlify dev` → load `/`, confirm the chip strip renders in Visit, wraps cleanly on mobile,
   and switches EN↔VI on the language toggle.
2. `node scripts/verify-crawlable.js` → confirm no-JS HTML contains the amenity chips and the
   JSON-LD still validates.
3. Paste the baked JSON-LD into Google's **Rich Results Test** / Schema Markup Validator →
   confirm `amenityFeature[]` and `petsAllowed` parse with no errors.
4. `curl /llms.txt` → confirm the `## Good to know` section lists the enabled amenities.
5. Admin: toggle an amenity, Publish, reload public site → confirm it appears in strip,
   JSON-LD, and llms.txt (end-to-end persistence through `draft.seo.amenities`).
6. Run the standard QA checklist in `docs/NEW_SITE_CHECKLIST.md` to confirm ordering/cart/
   reservation behaviour is unchanged.

## 8. Suggested commit sequence
1. Engine: catalog + helpers + JSON-LD (`render-core.js`).
2. Bake: `bake-core.mjs` (strip baker + llms section).
3. Markup + style: `index.html` marker + `styles.css` chips.
4. Client renderer + config list: `seo.js`.
5. Content: FAQ entries in `i18n.js` + matching `index.html` rows.
6. Admin: checkbox group in `admin.js`.
7. Verify per §7, then `git push origin main` (CI deploys).
```
