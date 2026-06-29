# Dedicated Amenities Section ("Airbnb-style") — Implementation Plan

Replaces the compact Visit chip strip with a **dedicated, grouped, available-only** amenities
section (owner decisions confirmed). Reuses the existing canonical 14-key catalog and the same
single source of truth (`SEO_CONFIG.amenities`) — so JSON-LD, `llms.txt`, and this new section
all stay in lockstep with **no new content model**. This plan supersedes the *visible* surface
of the chip-strip approach and folds in the still-open fixes from
[amenities-gap-analysis-and-closure-plan.md](amenities-gap-analysis-and-closure-plan.md)
(client renderer, baking, verification, docs, content accuracy).

---

## 1. Design

A standalone section (`id="amenities"`), grouped into headed categories, each a tidy icon+label
grid. Only enabled amenities render; empty groups are dropped. Bilingual (EN/VI). Crawlable
(server-baked) **and** client-rendered (language toggle + admin live preview).

**Canonical taxonomy** (group → catalog keys), display order = this order:

| Group (EN / VI) | Amenities |
|---|---|
| Families / Gia đình | familyFriendly, kidsPlayground, highChairs, kidsMenu |
| Work & connectivity / Làm việc & kết nối | freeWifi, powerOutlets, digitalNomads |
| Comfort & space / Tiện nghi & không gian | garden, airConditioned, showers |
| Accessibility / Tiếp cận | wheelchairAccessible |
| Getting here / Đi lại & đỗ xe | carParking, scooterParking |
| Pets / Thú cưng | dogsWelcome |

## 2. Data model changes (canonical, define once)

### `js/render-core.js` — extend the catalog + add group rendering (LOCKED engine = template change)
1. Add a `group` field to every `AMENITIES_CATALOG` row (values: `families`, `work`,
   `comfort`, `access`, `parking`, `pets`).
2. Add an ordered `AMENITY_GROUPS` array with **bilingual labels** (kept in the catalog, not
   i18n keys — consistent with how chip labels already live here):
   ```js
   var AMENITY_GROUPS = [
     { id: "families", en: "Families",            vi: "Gia đình" },
     { id: "work",     en: "Work & connectivity", vi: "Làm việc & kết nối" },
     { id: "comfort",  en: "Comfort & space",     vi: "Tiện nghi & không gian" },
     { id: "access",   en: "Accessibility",       vi: "Tiếp cận" },
     { id: "parking",  en: "Getting here",        vi: "Đi lại & đỗ xe" },
     { id: "pets",     en: "Pets",                vi: "Thú cưng" },
   ];
   ```
3. Add `amenitySectionHTML(keys, lang)` (exported on `api`): for each group in order, collect
   its enabled rows (`amenityRows` already preserves order + drops unknowns); skip groups with
   none; emit:
   ```html
   <div class="amenity-group">
     <h3 class="amenity-group__title">Families</h3>
     <ul class="amenity-grid" role="list">
       <li class="amenity"><span class="amenity__icon" aria-hidden="true">👨‍👩‍👧</span> Family friendly</li>
       …
     </ul>
   </div>
   ```
4. Keep `amenitySchema` and `amenityRows` unchanged. `amenityChips` may stay (unused) or be
   removed once the strip is gone.

> JSON-LD is unaffected by grouping — `amenitySchema` still emits a flat `amenityFeature[]` +
> `petsAllowed`, which is correct for schema.org.

## 3. Markup — new block in `index.html`

Add a new block **between ABOUT and FAQ** (forms a natural "good to know" cluster with the FAQ;
keeps it after the menu/gallery/reviews the visitor scans first). Mirror the existing section
shell and use a bake marker like the other dynamic regions:

```html
<!-- ===== BLOCK: AMENITIES | START ===== -->
<!-- EDIT: which amenities are true → SEO_CONFIG.amenities in js/seo.js. LOCK: structure, ID, marker. -->
<section class="amenities-section section" id="amenities" aria-labelledby="amenitiesTitle">
  <div class="container">
    <header class="section__head">
      <p class="section__eyebrow" data-i18n="amenities.eyebrow">Good to know</p>
      <h2 id="amenitiesTitle" class="section__title" data-i18n="amenities.title">Amenities</h2>
    </header>
    <div class="amenities-section__body" id="amenitiesBody">
      <!--AMENITIES_START--><!--AMENITIES_END-->
    </div>
  </div>
</section>
<!-- ===== BLOCK: AMENITIES | END ===== -->
```

**Remove** the old chip strip from the VISIT block (the `<div class="amenities" id="amenities">`
+ its `AMENITIES_START/END` marker) so the `id` and marker move here with no duplication. Net:
one `#amenities`, one `AMENITIES_*` marker — now inside the dedicated section.

**Nav (optional, recommended):** add `<a href="#amenities" data-i18n="nav.amenities">Amenities</a>`
to the nav links for discoverability (+ `nav.amenities` i18n EN/VI). Flag in review since it
touches nav markup.

## 4. i18n — `js/i18n.js` (bilingual, content)
Add under both `en` and `vi`:
- `amenities.eyebrow` — EN "Good to know" / VI "Thông tin hữu ích"
- `amenities.title` — EN "Amenities" / VI "Tiện nghi"
- `nav.amenities` (if nav link added) — EN "Amenities" / VI "Tiện nghi"

(Group headers come from `AMENITY_GROUPS`, not i18n.) Keep the existing FAQ q7/q8 — but
reconcile their claims with the enabled list (see §8).

## 5. Bake — `netlify/edge-functions/lib/bake-core.mjs` (LOCKED engine = template change)
Change the amenities fill (line ~171) from the chip renderer to the section renderer:
```js
const amenitiesHTML = RC.amenitySectionHTML ? RC.amenitySectionHTML(seo.amenities, lang) : "";
```
The existing `region(out, "AMENITIES_START", "AMENITIES_END", amenitiesHTML)` (line ~221) now
fills the new section — no pipeline restructure. The `llms.txt` "Good to know" block (line
~283) is unchanged (already groups-agnostic). JSON-LD `amenityFeature` unchanged.

## 6. Client render — `js/seo.js` (closes Gap 1; LOCKED engine = template change)
Add and wire a renderer (the current build has **none**, which is why the strip never
translated and admin preview is a no-op):
```js
function renderAmenities() {
  var host = document.getElementById("amenitiesBody");
  if (!host || !window.RenderCore || !RenderCore.amenitySectionHTML) return;
  host.innerHTML = RenderCore.amenitySectionHTML((seo.amenities || []), lang());
  var sec = document.getElementById("amenities");
  if (sec) sec.style.display = host.textContent.trim() ? "" : "none"; // hide if none enabled
}
window.renderAmenities = renderAmenities;
```
Call it inside the existing `run()` (fires on `DOMContentLoaded` **and** `languagechange`).
Update `admin/admin.js:485` to call `window.renderAmenities()` (was `renderAmenityStrip`).

## 7. Styling — `css/styles.css` (template component)
Add: `.amenities-section` spacing; `.amenities-section__body` as a responsive multi-column
layout (CSS grid, `repeat(auto-fit, minmax(220px,1fr))`) so groups flow into columns on
desktop and stack on mobile; `.amenity-group__title` small caps/eyebrow style; `.amenity-grid`
list reset; `.amenity` as icon+label row. Reuse existing color/radius tokens. Keep it airy but
compact — this is the "clean" payoff.

## 8. Content accuracy (Gap 2 — still blocking)
Confirm The Fisherman's **real** amenities, then set `SEO_CONFIG.amenities` to the true keys
and make FAQ a7/a8 (EN+VI) name only enabled amenities. The section, JSON-LD, llms, and FAQ
must agree. Do not assert unverified amenities.

## 9. Bake + verify + docs (folds in Gaps 3–5)
- `npm run prebake && npm run verify` → confirm the section markup is baked into no-JS HTML,
  JSON-LD has `amenityFeature` + `petsAllowed`, llms has `## Good to know`.
- Extend `scripts/verify-crawlable.js`: assert each enabled amenity's EN label and group title
  appear in served HTML, and `amenityFeature.length === SEO_CONFIG.amenities.length`.
- Add unit test for `amenitySectionHTML` / `amenityRows` / `amenitySchema`.
- Docs: add the AMENITIES block to `TEMPLATE.md` block catalog + SEO content map;
  `AGENTS.md` "You MAY edit" → `SEO_CONFIG.amenities`; `docs/NEW_SITE_CHECKLIST.md` §7 →
  "confirm & set amenities."

## 10. Guardrail note
Adding a block and editing locked engines is allowed here because this is a **template-level**
change (AGENTS.md endorses template changes so all sites inherit) — land it in the blueprint,
not as a one-off. Update the block markers/catalog so the fixed-block principle still holds.

## Execution order
1. Catalog `group` + `AMENITY_GROUPS` + `amenitySectionHTML` (`render-core.js`).
2. New AMENITIES block + remove Visit strip (`index.html`); i18n keys (`i18n.js`).
3. Client `renderAmenities()` + `run()` wiring (`seo.js`); fix admin call site.
4. Bake renderer swap (`bake-core.mjs`); CSS (`styles.css`).
5. Confirm real amenities → set `SEO_CONFIG.amenities` + reconcile FAQ.
6. `npm run prebake && npm run verify`; commit baked `index.html` + `llms.txt`.
7. Extend verify + unit test; update docs.

## Verification
1. `netlify dev` → section renders grouped, available-only; EN↔VI translates group titles +
   labels; empty-list case hides the section.
2. Admin → toggle an amenity → section updates live; Publish → reflected on public site,
   JSON-LD, and llms.
3. Google Rich Results Test → `amenityFeature[]` valid, count = enabled list.
4. Mobile width → groups stack, no overflow; `npm test && npm run verify` green.
