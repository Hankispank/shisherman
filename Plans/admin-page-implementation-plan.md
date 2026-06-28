# Implementation Plan — Admin Editing Page (`/admin`)

**Project:** Golden Lotus restaurant website template
**Author:** Architecture/planning pass
**Date:** 2026-06-23
**Status:** Proposal — no project code has been written. This document is a plan only.

---

## 1. Summary of the request

Add a password-protected admin area at `domain/admin` that displays the live website
with a small **Edit** button on every section and editable sub-component. Clicking an
Edit button lets the owner change text, currencies, prices, images, etc. Changes must
persist to the real site.

**Decisions captured from you:**

| Topic | Your answer | Resolution in this plan |
|---|---|---|
| Hosting | Multiple sites, one account | **Netlify (locked in).** Its free plan permits commercial use; Vercel's free plan forbids it. See §4. |
| Persistence | "As you recommend" | **Content-as-JSON in object storage; the public copy served as a static/CDN asset, edits written via auth'd functions** (not Git commits, not a DB). See §5. |
| Authentication | Single shared password | Password validated **server-side** in a function; issues a signed session cookie. See §6. |
| Images | Upload image files | Upload endpoint → object storage → URL stored in content JSON. **Mandatory client-side compression** to protect the bandwidth budget. See §7. |

---

## 2. Feasibility verdict

**Feasible — but it is not a "static-site tweak." It requires adding a thin backend.**

The site today is 100% static (plain HTML/CSS/JS, no build step, no server). Three things
in your request are impossible on a pure static host (e.g. GitHub Pages) and force a
backend layer:

1. **A real password check.** Any password kept in client-side JS is readable by anyone
   who opens DevTools. A genuine login needs a server (or serverless function) to validate
   the secret.
2. **Saving changes.** A static file cannot rewrite itself. Persisting edits needs a place
   to write (object storage, a database, or a Git commit) reached through an authenticated
   endpoint.
3. **Image uploads.** Uploaded files need to be stored somewhere and served back by URL.

All three are cleanly solved by a host that offers **serverless functions + object storage**
(Netlify or Vercel). The static front-end you have stays almost entirely as-is; we add an
`/admin` app and ~5 small functions beside it.

**Difficulty:** Moderate. Estimated **5–8 working days** for a solid v1 (see §13).
The single largest piece of *new product surface* is the per-field editor UI, not the backend.

**Conflict to acknowledge up front (template lock):** `AGENTS.md` and `TEMPLATE.md`
declare `js/app.js`, block structure, element IDs, and the i18n engine **LOCKED** —
"change only content, images, and theme tokens; never change functionality." This feature
*is* a functionality change. Per your own guardrail ("the likely correct action is … a
change to the **template** so all sites inherit it"), this should be implemented as a
**template-level capability**, version-bumped in `TEMPLATE.md`, so every derived restaurant
site inherits the admin tooling rather than being a one-off hack in this repo. §3 and §11
treat it that way.

---

## 3. How the current site is built (analysis)

```
index.html          ← 9 content blocks marked by <!-- BLOCK: X START/END --> comments
css/styles.css      ← :root theme tokens (editable) + locked component CSS
js/config.js        ← window.SITE_CONFIG  : name, whatsapp, zalo, email, web3formsKey, currency
js/data.js          ← window.MENU_CATEGORIES, MENU_ITEMS, GALLERY, REVIEWS
js/i18n.js          ← window.TRANSLATIONS {en, vi} (values editable, keys locked) + I18N engine
js/app.js           ← LOCKED engine: rendering, cart, POST-first ordering, reservations
```

**Key facts that make this feasible cleanly:**

- **Content is already fully separated from logic.** Every editable value lives in
  `config.js` / `data.js` / `i18n.js` as plain JS objects on `window.*`. `app.js` reads
  those globals and renders. This is the single most important enabler: we can override
  those globals from a fetched JSON document *without rewriting render logic*.
- **Blocks are explicitly demarcated** (`NAV, HERO, HIGHLIGHTS, MENU, GALLERY, REVIEWS,
  RESERVE, VISIT, FOOTER`). These map 1:1 to the "Edit button per section" requirement.
- **Bilingual (EN/VI).** Every text field is a `{ en, vi }` pair. The editor must expose
  **both languages** for every text field, or edits will silently desync the two languages.
- **Currency is centralized** in `SITE_CONFIG.currency` (`code, symbol, position, decimals`)
  and applied by `money()` in `app.js`. One editor panel controls all price formatting.
- **Prices** are bare numbers on each menu item; currency is layered on at render time.
- **Images today are emoji + CSS gradients** (gallery tiles, dish cards). Supporting real
  uploaded images is a genuine *additive* feature, not just a value swap (see §7).
- **No framework, no bundler.** We can add vanilla JS for `/admin` with zero toolchain,
  matching the project's no-build philosophy.

---

## 4. Hosting decision — Netlify (locked in)

**Decision: host all restaurant sites on a single Netlify account.**

For your model — many restaurant sites, one account — the deciding factor is **commercial
use**, since every restaurant site is commercial by definition:

- **Vercel's free (Hobby) plan forbids commercial use.** Its terms define commercial as any
  deployment "used for the purpose of financial gain of anyone involved." That makes every
  restaurant site ineligible, forcing the **Pro plan ($20/mo)** from site one.
- **Netlify's free plan explicitly allows commercial use** and lets you run many sites under
  one account drawing from a shared monthly allowance. $0 until aggregate traffic grows.

Both platforms technically cover everything this feature needs (serverless functions +
object storage), so the choice is economic, and it favours Netlify decisively here.

Netlify also keeps the drag-and-drop/static workflow you already use, adds **Netlify
Functions** (serverless, for auth/save/upload) and **Netlify Blobs** (object storage for
content JSON + uploaded images) with effectively zero infra to manage, and gives clean URLs
so `/admin` works without `.html`. The existing Web3Forms order flow is untouched.

**Not GitHub Pages:** no server side, so the password could not be checked securely and
saves would need browser-side repo commits (slow redeploys, binary image bloat, exposed
token). Ruled out.

### Cost model — the free-tier budget (300 credits/month, account-wide)

Netlify's free plan = **300 credits/month, shared across every site on the account.** Current
rates (April 2026): bandwidth **20 credits/GB**, function compute **10 credits/GB-hour**,
each production **deploy 15 credits**; edge functions have a separate 1M/mo allowance; 10 GB
storage included.

This architecture is deliberately shaped to spend almost nothing except bandwidth:

- **Content edits don't redeploy.** Publishing a price/menu change writes a JSON blob — it is
  not a 15-credit deploy. Deploys happen only on code changes.
- **Public reads cost zero compute.** `published.json` is served as a static/CDN asset, so
  visitor page loads don't invoke functions (see §5). Functions run only during admin edits.

So the budget is effectively a **bandwidth budget: ~15 GB/month, account-wide.** Practical
reach (all sites combined):

| Avg page weight | Visits/month on 300 credits |
|---|---|
| Lean, compressed images (~0.5–1 MB) | ~15,000–30,000 |
| Heavy, uncompressed photos (3–5 MB) | ~3,000–5,000 |

Image weight is the dial — hence **mandatory upload compression** (§7). When you outgrow
free, **Personal ($9/mo → 1,000 credits)** is the next step before **Pro ($20/mo)**.
See §14 for the shared-pool and credit-exhaustion risks this introduces.

---

## 5. Persistence model (recommended)

**Recommendation: content-as-JSON in object storage, with a draft → publish flow.
Not Git commits, not a database.**

### Why this model

- **No schema/DB to run or migrate** — content is a single JSON document, which mirrors the
  existing `window.*` objects almost exactly.
- **No redeploy latency** — saving writes a blob, not a Git commit, so changes are live in
  seconds rather than after a 1–2 min site rebuild. (Git-commit persistence also bloats the
  repo with binary images and needs a privileged token client-side — avoided here.)
- **Trivial rollback / versioning** — keep timestamped snapshots in storage.
- **Matches the existing front-end shape** — the JS files become *default seed values*; the
  JSON blob is an *override layer* deep-merged on top.

### Data shape (`content.json`)

A single document mirroring the current globals, plus a version field:

```jsonc
{
  "version": 7,                       // bumped each publish
  "updatedAt": "2026-06-23T10:00:00Z",
  "config":      { /* overrides for window.SITE_CONFIG (name, currency, contacts…) */ },
  "translations":{ "en": { /* i18n value overrides */ }, "vi": { /* … */ } },
  "menuCategories": [ /* full array, edited in place */ ],
  "menuItems":      [ /* full array */ ],
  "gallery":        [ /* tiles: { type:"image", url } | { type:"emoji", emoji, grad } */ ],
  "reviews":        [ /* full array */ ],
  "visit":          { "address": "...", "mapEmbedSrc": "...", "directionsHref": "..." }
}
```

Three copies are kept in storage:

- `content/published.json` — what the public site renders. **Served as a static/CDN asset,
  not through a function** (see below) — zero compute per visit, and it stays reachable even
  if the credit pool is exhausted.
- `content/draft.json` — the admin's in-progress edits (read only with a valid session).
- `content/snapshots/<timestamp>.json` — created on each publish (rollback history).

**Publish mechanics:** the `publish` function writes the current draft to the
**published location that the public site reads as a static asset** (e.g. a Blobs object
exposed on a stable public URL, or written to a CDN path). This keeps public reads on the
free CDN path — off the metered function/compute line — so the only credit cost of normal
traffic is bandwidth. Admin functions (`auth`, `save`, `upload`, draft `get`) are the only
compute, and they run only while the owner is editing.

### Public-site loading (the one front-end change)

Add a tiny `js/content-loader.js` that runs **before** `app.js`'s render and applies the
override layer:

1. `config.js` / `data.js` / `i18n.js` load first and set the `window.*` defaults (so the
   site still works even if storage/CDN is unreachable — graceful degradation).
2. `content-loader.js` fetches the **static** `published.json` (CDN asset, not a function),
   and **deep-merges** it over the `window.*` globals.
3. `app.js` renders from the now-overridden globals — **its render code does not change.**

> This requires the public render to wait for (or re-run after) the content fetch. That is
> the only meaningful touch to the locked engine. Two clean options, decided in §11:
> (a) make the existing `init` await `content-loader` first, or (b) have `content-loader`
> call a single existing render entry point after merge. Either is a small, well-contained
> change — and the right place for it is the **template**, so all sites inherit it.

---

## 6. Authentication (single shared password, done safely)

A shared password is fine for one owner — **as long as it is checked on the server, never in
the browser.** Flow:

1. The password is stored as an environment variable on the host (e.g. `ADMIN_PASSWORD`),
   **never** in any committed file or client JS.
2. `/admin` loads a small login screen. The owner enters the password; it is POSTed over
   HTTPS to an `auth` function.
3. The function compares it (constant-time) and, on success, returns a **signed JWT** set as
   an **httpOnly, Secure, SameSite=Strict cookie** with a short expiry (e.g. 8 h). The JWT is
   signed with a second env secret (`SESSION_SECRET`).
4. Every write/upload/draft-read function verifies this cookie before doing anything. No
   valid cookie → `401`.
5. Logout clears the cookie.

**Hardening included in v1:** rate-limit the `auth` function (lock out after N failed
attempts per IP/time window); HTTPS only; no password echoed back; generic error messages.

**Explicitly called out:** the `/admin` *HTML/JS bundle itself* is not the secret — it is
just a login gate and an editor shell. Security comes entirely from the functions refusing
to read drafts, save, or upload without a valid session cookie. (Optionally also enable the
host's built-in password protection on the `/admin` path as defense-in-depth.)

> If you later need multiple editors or audit trails, this upgrades to per-user accounts
> without rearchitecting — the cookie/JWT layer stays; only the credential store changes.

---

## 7. Images (file upload)

Current design uses emoji + gradients, so real images are a new capability. Plan:

- Add an `upload-image` function (auth-protected). The admin editor sends the file
  (multipart or base64); the function validates **type** (jpeg/png/webp), **size**
  (e.g. ≤ 3 MB), and optionally **dimensions**, stores it in object storage
  (`media/<uuid>.<ext>`), and returns a public URL.
- The returned URL is written into the content JSON (e.g. a dish gets
  `"image": "https://…/media/abc.webp"`; a gallery tile becomes
  `{ "type": "image", "url": "…" }`).
- **Render fallback (template change):** dish cards and gallery tiles should prefer an
  `image` URL when present and fall back to the existing emoji+gradient when absent. This is
  a small, backward-compatible addition to the render functions (template-level).
- **Mandatory client-side compression (not optional):** before upload, the editor downscales
  to a sensible max dimension (e.g. ≤ 1600 px) and re-encodes to **WebP** at a target weight
  (aim ≤ ~150–250 KB per image). This is the single biggest lever on the Netlify bandwidth
  budget (§4) — uncompressed photos can cut the free-tier visit ceiling by 5×. Enforce the
  type/size cap server-side too, as a backstop.
- Serve images from the CDN/static path (same rationale as `published.json` — keeps traffic
  on bandwidth, not compute).
- **v1 niceties:** show current image with Replace/Remove; keep a **bilingual `alt`** field
  per image for accessibility.

---

## 8. The admin editing UX

**Approach: reuse the real site rendering inside `/admin`, then inject Edit affordances.**
This guarantees the admin always sees exactly what visitors see ("WYSIWYG") with no second
copy of the markup to maintain.

Two implementation styles — recommend **B**:

- **A. Iframe the live site** and overlay buttons. Strong isolation, but cross-frame
  messaging and positioning overlays is fiddly.
- **B. (Recommended) Render the site markup directly in `admin.html`** (same CSS, same
  render path) and have the admin bootstrap inject a small pencil button into each block and
  editable sub-component. Simpler, fully in-page, no iframe plumbing.

### Interaction

- Each **section** (NAV, HERO, HIGHLIGHTS, MENU, GALLERY, REVIEWS, RESERVE, VISIT, FOOTER)
  gets a section-level **✎ Edit** button.
- Each **sub-component** that holds editable data gets its own ✎ (e.g. each dish, each
  gallery tile, each review, each highlight card, each Visit field).
- Clicking ✎ opens a **side panel / modal** scoped to that item with the right inputs:
  - **Text** → two inputs (EN + VI) side by side, with a length hint.
  - **Price** → number input; a live preview shows it formatted via the current currency.
  - **Currency** (global, in a Settings panel) → code, symbol, position (before/after),
    decimals; live preview.
  - **Image** → current image preview + Upload/Replace/Remove + bilingual alt text.
  - **Emoji / gradient** → emoji input + gradient picker (for tiles that stay emoji-based).
  - **Tags / category** → checkboxes / dropdown constrained to existing valid values.
  - **List items** (dishes, reviews, gallery, categories) → **add / duplicate / delete /
    reorder** controls in the section panel.
- A persistent top bar shows: **Draft saved ✓ / unsaved changes**, **Preview**,
  **Publish**, **Discard draft**, **Logout**.
- **Save** writes to `draft.json` (auto-save or explicit). **Publish** promotes draft →
  published and snapshots the previous version.

### Validation guardrails (important for a template)

The editor must **not** let the owner break the structural contract:

- i18n **keys**, element **IDs**, category **id** values, and tag **id** values are
  edit-locked (you can edit a category's *label*, not its *id* if items reference it).
- Required fields (name, price) cannot be emptied.
- Currency decimals constrained to 0–3; price must be a non-negative number.
- Deleting a category warns if dishes still reference it.

---

## 9. Routing: making `/admin` work

- **Netlify:** add a redirect/rewrite so `/admin` serves `admin.html` (clean URL), and the
  functions live under `/.netlify/functions/*`. The public site and `/admin` share the same
  deploy and the same `css/styles.css`.
- The public `index.html` gets **no link** to `/admin` (unlisted; reachable only by typing
  the URL), per your "hidden behind login" requirement.

---

## 10. Proposed file additions (no existing files rewritten except one small hook)

```
admin/
  admin.html                ← login gate + editor shell (reuses css/styles.css)
  admin.css                 ← editor chrome only (panels, pencils, top bar)
  admin.js                  ← bootstrap: render site, inject ✎, open editors, save/publish
  editors/                  ← per-field editor widgets (text, price, currency, image, list)
functions/                  (Netlify Functions — server side)
  auth.js                   ← validate password → set signed session cookie
  get-content.js            ← return published (public) or draft (auth) content JSON
  save-content.js           ← (auth) write draft.json
  publish.js                ← (auth) promote draft → published + snapshot
  upload-image.js           ← (auth) validate + store file → return URL
  _lib/session.js           ← JWT sign/verify, cookie helpers, rate-limit
js/
  content-loader.js         ← NEW: fetch published.json + deep-merge over window.* defaults
index.html                  ← ONE change: load content-loader.js before app.js render
netlify.toml                ← redirects (/admin), functions dir, headers
TEMPLATE.md                 ← document the new admin capability + version bump
```

Existing `config.js` / `data.js` / `i18n.js` / `app.js` keep their current content as the
**default seed**; the only functional edit is wiring `content-loader.js` into init (§11).

---

## 11. Handling the template "LOCKED" constraint

This feature touches locked areas, so per `AGENTS.md` we treat it as a **template evolution**,
not a one-off:

1. **Bump the template version** in `TEMPLATE.md`; document the admin layer as standard,
   inherited functionality.
2. **Minimal engine change:** the only modification to `app.js`'s behaviour is to ensure the
   content-override merge happens before first render. Prefer wrapping init so it
   `await`s `content-loader` (single, well-contained change), keeping all render functions
   byte-for-byte identical.
3. **Additive render fallbacks** for uploaded images (dish/gallery) — backward compatible;
   sites with no images render exactly as today.
4. Keep all new code in `admin/`, `functions/`, and `js/content-loader.js` so the locked
   files stay almost entirely untouched and derived sites inherit cleanly.

---

## 12. Complete editable-surface map (one ✎ per row)

| Section | Sub-component (each gets its own ✎) | Editable fields |
|---|---|---|
| Global / Settings | Business | name, whatsapp, zalo, email |
| Global / Settings | Currency | code, symbol, position, decimals (live preview) |
| NAV | Logo + links | logo text/emoji; nav link labels (EN/VI) |
| HERO | Hero | eyebrow, title, subtitle, 2 CTA labels, 3 badges (EN/VI); background image |
| HIGHLIGHTS | 3 cards | per card: emoji, title, text (EN/VI) |
| MENU | Header | eyebrow, title, lead (EN/VI) |
| MENU | Categories (list) | per category: label (EN/VI); add/reorder/delete |
| MENU | Dishes (list) | per dish: name, desc (EN/VI), price, category, tags, emoji **or uploaded image + alt**; add/duplicate/delete/reorder |
| GALLERY | Tiles (list) | per tile: uploaded image (+alt) **or** emoji + gradient; add/delete/reorder |
| REVIEWS | Reviews (list) | per review: stars, name, text (EN/VI); add/delete/reorder |
| RESERVE | Form copy | section headings, field labels, button labels (EN/VI) |
| VISIT | Info | address, hours, phone, email (EN/VI where applicable) |
| VISIT | Map | Google Maps embed src, directions href, WhatsApp href |
| FOOTER | Footer | tagline, column headings, contact lines (EN/VI) |

(IDs, i18n keys, category/tag id slugs, and the order/cart/reservation logic remain locked
and non-editable in the UI — see §8 guardrails.)

---

## 13. Phased delivery & estimate

| Phase | Scope | Est. |
|---|---|---|
| 0. Setup | Confirm host; create site, env vars (`ADMIN_PASSWORD`, `SESSION_SECRET`), storage bucket, `netlify.toml`, `/admin` route | 0.5 d |
| 1. Auth | `auth` + `_lib/session` (JWT, httpOnly cookie, rate-limit); login screen; logout | 1 d |
| 2. Content pipeline | `content.json` schema; `get-content`/`save-content`/`publish`; `content-loader.js` merge; public render reads overrides | 1.5 d |
| 3. Editor shell | Render site in `/admin`; inject section + sub-component ✎; side-panel framework; draft autosave + Publish/Discard | 1.5 d |
| 4. Field editors | Text (EN/VI), price, currency (live preview), tags/category, list add/reorder/delete | 1.5 d |
| 5. Images | `upload-image` (validate/store), client compress, image-or-emoji render fallback, alt text | 1 d |
| 6. Hardening & QA | Auth/edge cases, validation guardrails, accessibility, run the NEW_SITE_CHECKLIST, document in TEMPLATE.md | 1 d |
| **Total** | | **~8 days** for a robust v1 |

A leaner v1 (text + price + currency only, images deferred, manual Publish) is achievable in
**~4–5 days**.

---

## 14. Risks & decisions still open

- **Host: decided — Netlify (§4).** No longer blocking.
- **Shared credit pool (300/mo, account-wide):** all restaurant sites draw from one budget,
  so a single busy site can starve the others. *Mitigations in this plan:* static/CDN serving
  of content + images (traffic hits bandwidth only, not compute), mandatory image compression,
  and per-site usage monitoring. When aggregate traffic grows, upgrade the account
  (Personal $9 → 1,000 credits, then Pro $20) — no migration needed.
- **Credit exhaustion = functions stop until next cycle (no auto-recharge on free).** Because
  `published.json` and images are static/CDN assets, **the public sites stay up** even then;
  only admin editing pauses. Decide whether to enable billing alerts / a small paid buffer.
- **Secret management:** password and session secret live only in Netlify env vars. If a site
  is ever moved to pure static hosting, this feature cannot come along without a function
  host.
- **Single shared password = shared blast radius.** No per-user audit; rotating the password
  logs everyone out. Acceptable for one owner; note it.
- **Bilingual discipline:** the editor must always surface EN+VI together or content will
  desync. Built into the field-editor design.
- **Image cost/perf:** mandatory client-side compression (§7) is what keeps the bandwidth
  budget viable across multiple sites — treated as a requirement, not a nicety.
- **Locked-file policy:** requires your sign-off to evolve the template (§11). Without it,
  this cannot be done within the current `AGENTS.md` rules.
- **Live editing vs publish:** plan uses an explicit Publish step (safer). If you prefer
  edits to go live instantly, drop the draft/publish split (less safe, simpler).

---

## 15. Recommended next step

Host is settled (**Netlify**, §4). Two approvals unblock Phase 0:

1. Approve the **template-evolution** approach in §11 (so the admin layer is inherited by all
   restaurant sites rather than hacked into one repo).
2. Choose **draft→publish vs instant-live** editing (§14).

No code is written until you approve.
