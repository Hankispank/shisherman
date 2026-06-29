# Amenities Feature — Gap Analysis & Closure Plan

Review of the shipped amenities feature (commit `18d9109`) against the original
[amenities-implementation-plan.md](amenities-implementation-plan.md). The engine pieces
(catalog, `amenityChips`, `amenitySchema`, JSON-LD emission, llms builder, admin toggles,
chip CSS) are present and well-built. Six gaps remain — two are functional bugs, two are
correctness/trust, two are process. Severity drives the order below.

---

## Gap summary

| # | Gap | Severity | Surface affected |
|---|-----|----------|------------------|
| 1 | No client-side strip renderer (`renderAmenityStrip`) | **High** | Bilingual toggle, admin live preview, static preview |
| 2 | Content vs data mismatch + unverified amenities | **High** | Chips / JSON-LD / llms / FAQ all disagree; trust + Google policy |
| 3 | Stale baked artifacts committed (marker empty, no schema, no llms section) | Medium | Repo consistency, no-edge fallback, crawlers |
| 4 | No verification / test coverage for amenities | Medium | Silent bake regressions |
| 5 | Template docs not updated | Medium | Every future derived site |
| 6 | Minor a11y / schema polish | Low | Optional |

---

## Gap 1 — No client-side chip renderer  *(High)*

**Evidence.** `js/seo.js` defines `SEO_CONFIG.amenities` (line 62) but contains **no**
`renderAmenityStrip()` and never exposes `window.renderAmenityStrip`. The chip strip is
filled **only** server-side by the baker (`bake-core.mjs` → `AMENITIES_START/END` region).
Meanwhile `admin/admin.js:485` calls `window.renderAmenityStrip()` — which is undefined.

**Consequences.**
- **Bilingual broken:** chips are baked once (EN). Toggling EN↔VI fires `languagechange`,
  which rebuilds the JSON-LD but **not** the visible chips → VI visitors see English chips.
  This violates the template's core bilingual guarantee.
- **Admin live preview broken:** ticking an amenity persists to `draft.seo.amenities` but the
  visible strip never updates in the editor (the call is a silent no-op).
- **Static preview empty:** `python -m http.server` (no edge, un-baked marker) shows no chips
  at all; only edge-served / re-baked HTML shows them.

**Fix — add the renderer to `js/seo.js`** (locked engine = template-level change, consistent
with how `injectJsonLd` already lives there). Inside the IIFE:
```js
function renderAmenityStrip() {
  var host = document.getElementById("amenities");
  if (!host || !window.RenderCore || !RenderCore.amenityChips) return;
  host.innerHTML = RenderCore.amenityChips((seo.amenities || []), lang());
}
window.renderAmenityStrip = renderAmenityStrip;   // admin live preview hook
```
Call it from the existing `run()` (which already runs on `DOMContentLoaded` **and**
`languagechange`) alongside `applyMeta()` / `injectJsonLd()`:
```js
try { renderAmenityStrip(); } catch (e) { /* non-fatal */ }
```
Result: chips render client-side in the active language, switch on toggle, and admin preview
works — while the server bake still provides the crawlable no-JS copy.

> Note: `.amenities:empty { display:none }` already exists in CSS, so re-rendering into the
> container won't leave an empty bordered box if the list is cleared.

## Gap 2 — Content vs data mismatch & unverified facts  *(High)*

**Evidence.**
- Enabled `SEO_CONFIG.amenities` = `familyFriendly, freeWifi, garden, airConditioned,
  carParking, scooterParking` — the **placeholder** set copied from the plan, not owner-confirmed.
- New `faq.a7` asserts **high chairs, kids' menu, space for kids to play**; `faq.a8` asserts
  **power outlets** — none of which are in the enabled chip list.
- Net: the chip strip, JSON-LD `amenityFeature`, `llms.txt`, and the FAQ describe **different**
  amenity sets. Asserting amenities that may be untrue erodes trust and can breach Google
  Business attribute policy.

**Fix (two steps, owner input required).**
1. **Confirm the real amenities** for The Fisherman (from the owner and/or its Google /
   TripAdvisor / HappyCow listings). Produce one authoritative on/off list across the 14
   catalog keys.
2. **Reconcile all surfaces to that one list:**
   - Set `SEO_CONFIG.amenities` to the confirmed keys.
   - Rewrite `faq.a7` / `faq.a8` (EN **and** VI) so every amenity they mention is also an
     enabled chip — or drop the unverified ones. Keep FAQ ⊆ enabled chips.
   - Re-bake (Gap 3) so JSON-LD + llms follow automatically.

> Until confirmed, do **not** expand the chip list to match the FAQ — soften the FAQ instead.
> Wrong "yes" answers are worse than omissions.

## Gap 3 — Stale baked artifacts committed  *(Medium)*

**Evidence (current working tree):**
- `index.html` still has empty `<!--AMENITIES_START--><!--AMENITIES_END-->`.
- The baked `<!--SEO_HEAD_START-->` JSON-LD contains **no** `amenityFeature` / `petsAllowed`.
- `llms.txt` has **no** `## Good to know` section.

The Netlify **build** (`scripts/prebake.mjs`) and the **edge `render`** function will fill
these in production, so the live site is probably fine — but the committed repo is internally
inconsistent, the no-edge static fallback is missing the signals, and the discrepancy hides
bugs. The repo convention is to commit baked outputs (the SEO_HEAD is already baked in-repo),
so they should be regenerated.

**Fix.** After Gaps 1–2 land, run:
```bash
npm run prebake          # re-bakes index.html (marker + JSON-LD) + llms.txt + sitemap/robots
npm run verify           # verify-crawlable
```
Then commit the regenerated `index.html` and `llms.txt`. Confirm `amenityFeature`,
`petsAllowed`, the filled chip markup, and the llms `## Good to know` block are all present.

## Gap 4 — No verification / test coverage  *(Medium)*

**Evidence.** `scripts/verify-crawlable.js` asserts menu names/prices/descriptions and the
JSON-LD **menu** count, but says nothing about amenities. No unit test exercises
`amenityChips` / `amenitySchema`. A future bake regression (empty marker, dropped schema)
would ship silently.

**Fix.**
- Extend `verify-crawlable.js`: assert (a) each enabled amenity's EN label appears in the
  served HTML, and (b) the JSON-LD `Restaurant.amenityFeature` length equals
  `SEO_CONFIG.amenities.length` (and `petsAllowed === true` iff `dogsWelcome` is enabled).
- Add a small unit test (alongside `scripts/test/`) covering `amenityRows` ordering,
  unknown-key dropping, and `amenitySchema` shape/pets flag. Wire into `npm test`.

## Gap 5 — Template documentation not updated  *(Medium)*

**Evidence.** No mention of `SEO_CONFIG.amenities` or the amenities feature in `TEMPLATE.md`,
`AGENTS.md`, `docs/NEW_SITE_CHECKLIST.md`, or `README.md`. Because this is a template feature
all derived sites inherit, every new site will silently ship the placeholder 6 amenities.

**Fix.**
- `AGENTS.md` "You MAY edit" → add `SEO_CONFIG.amenities` (keys from `AMENITIES_CATALOG`).
- `TEMPLATE.md` SEO content map → add an amenities row + the 14 valid keys + the "only mark
  what's true" caveat.
- `docs/NEW_SITE_CHECKLIST.md` §7 (SEO) → add "Confirm & set amenities for this venue."

## Gap 6 — Minor polish  *(Low, optional)*

- Consider `role="list"`/`role="listitem"` (or a `<ul>`) for the chip strip so screen readers
  announce it as a list; currently it's a `div` of `span`s with an `aria-label`.
- Catalog `garden` maps to schema `Outdoor seating` — accurate for Google, but if "garden" is
  a selling point, the chip label already says "Spacious garden", so this is fine; no change
  needed unless a distinct `Garden` attribute is wanted.

---

## Execution sequence

1. **Gap 1** — add `renderAmenityStrip()` to `js/seo.js`, wire into `run()`, expose on `window`.
2. **Gap 2** — confirm real amenities → set `SEO_CONFIG.amenities` → reconcile FAQ a7/a8 (EN+VI).
3. **Gap 3** — `npm run prebake && npm run verify`; commit regenerated `index.html` + `llms.txt`.
4. **Gap 4** — extend `verify-crawlable.js`; add `amenitySchema`/`amenityChips` unit test.
5. **Gap 5** — update `AGENTS.md`, `TEMPLATE.md`, `docs/NEW_SITE_CHECKLIST.md`.
6. **Gap 6** — (optional) list semantics on the chip strip.

## Verification (run after closure)
1. `netlify dev` → toggle EN↔VI: chips translate; reload `/`: chips present and match
   `SEO_CONFIG.amenities`.
2. Admin → tick/untick an amenity: visible strip updates live; Publish → reload public site →
   change reflected in strip, JSON-LD, and llms.txt.
3. Paste baked JSON-LD into Google Rich Results Test → `amenityFeature[]` + `petsAllowed`
   valid, count matches enabled list.
4. `curl /llms.txt` → `## Good to know` lists exactly the enabled amenities.
5. Confirm every amenity named in FAQ a7/a8 is an enabled chip (no orphan claims).
6. `npm test && npm run verify` green.

## Blocking input needed
**Gap 2 needs the owner's real amenity list.** I can pull a draft from The Fisherman's public
listings (Google / TripAdvisor / HappyCow) for confirmation — say the word and I'll research
and pre-fill the on/off list across all 14 catalog keys.
