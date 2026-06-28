# Fix Plan — Researcher `apply` + Apify normalisation bugs

**Scope:** the 6 issues found reviewing the implemented `Researcher/` module, plus an
end-to-end apply test. Skeleton and the resolve→download→website→assemble→verify chain are sound;
fixes concentrate in `apply-to-template.mjs` and `lib/apify.mjs`.
**Status:** plan only (no code changed). Snippets are exact.
**Order:** Fixes 1–3 (blocking) → 4–6 (data integrity) → minors → test. ~0.5–1 day.

---

## Fix 1 — `hours` (and other object/array) regex corrupts `config.js`  🔴 blocking

`apply-to-template.mjs:81` `/hours:\s*\[[^\]]*\]/` stops at the **inner** `days: [...]` `]`,
leaving a dangling `, opens:…, closes:… }]` → invalid JS → build fails. Same fragility risk for
`geo`/`currency`/`servesCuisine`/`sameAs`.

**Fix — replace the regex replacements with one balanced-bracket helper** (handles nesting and
brackets inside strings). Add to `apply-to-template.mjs`:

```js
function replaceBalanced(src, key, valueStr) {
  const m = new RegExp(`(^|[\\s{,])(${key}\\s*:\\s*)([\\[{])`, "m").exec(src);
  if (!m) return src;                         // key absent → leave file unchanged
  const open = m[3], close = open === "[" ? "]" : "}";
  const valStart = m.index + m[1].length + m[2].length;     // index of the opening bracket
  let depth = 0, i = valStart, inStr = false, q = "";
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === q && src[i - 1] !== "\\") inStr = false; continue; }
    if (c === '"' || c === "'") { inStr = true; q = c; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) { i++; break; }
  }
  return src.slice(0, valStart) + valueStr + src.slice(i);
}
```
Then replace lines 80–82 / 89–90 with:
```js
configJs = replaceBalanced(configJs, "geo",      JSON.stringify(cfg.geo));
configJs = replaceBalanced(configJs, "hours",    JSON.stringify(cfg.hours));
configJs = replaceBalanced(configJs, "currency", JSON.stringify(cfg.currency));
// seo.js
seoJs = replaceBalanced(seoJs, "servesCuisine", JSON.stringify(seo.servesCuisine || []));
seoJs = replaceBalanced(seoJs, "sameAs",        JSON.stringify(seo.sameAs || []));
```
(Keep the scalar `setField(...)` calls for `name`, `telephoneDisplay`, etc.)

---

## Fix 2 — Gallery photos never render  🔴 blocking

`apply-to-template.mjs:109` writes tiles `{ src, alt:"string" }`, but the template renders only
`g.type === "image" && g.url` and reads `alt` via `pick(g.alt, lang)` (needs `{en,vi}`) —
`render-core.js:101`. Result: blank tiles.

**Fix** — emit the shape the renderer expects:
```js
gallery.push({
  type: "image",
  url:  `assets/research/${srcName}`,
  alt:  { en: p.category || "Restaurant photo", vi: p.category || "Ảnh nhà hàng" },
});
```
And drop the emoji fallback (`:112`) — `galleryItemHTML` no longer renders emoji tiles (it would
show blank). If no photos are selected, leave `GALLERY = []` and let `MISSING.md` note it:
```js
// remove the `if (!gallery.length) gallery.push({emoji,…})` block
```

---

## Fix 3 — EN/VI translations cross-contaminate  🔴 blocking

`patchI18nValues` (`:39`) takes `lang` but ignores it and replaces across the **whole** file with
a global regex, so the VI pass overwrites EN values of shared keys → English shows Vietnamese.

**Fix — scope replacement to the language object block** (reuse the balanced walk):
```js
function patchI18nLang(src, lang, pairs) {
  // anchor on the object-level `en:` / `vi:` key (unquoted), not on quoted keys ending in en/vi
  const m = new RegExp(`(^|[{,]\\s*)(${lang}\\s*:\\s*)\\{`, "m").exec(src);
  if (!m) return src;
  const open = m.index + m[1].length + m[2].length;          // index of '{'
  let depth = 0, i = open, inStr = false, q = "";
  for (; i < src.length; i++) {
    const c = src[i];
    if (inStr) { if (c === q && src[i - 1] !== "\\") inStr = false; continue; }
    if (c === '"' || c === "'") { inStr = true; q = c; continue; }
    if (c === "{") depth++;
    else if (c === "}" && --depth === 0) { i++; break; }
  }
  let block = src.slice(open, i);
  for (const [key, val] of Object.entries(pairs)) {
    const rx = new RegExp(`("${key.replace(/\./g, "\\.")}"\\s*:\\s*)"(?:\\\\.|[^"\\\\])*"`);
    block = block.replace(rx, `$1"${escJs(val)}"`);
  }
  return src.slice(0, open) + block + src.slice(i);
}
```
Call sites (`:141–142`):
```js
if (research.i18n?.en) i18nJs = patchI18nLang(i18nJs, "en", research.i18n.en);
if (research.i18n?.vi) i18nJs = patchI18nLang(i18nJs, "vi", research.i18n.vi);
```

---

## Fix 4 — Owner/user photo mis-tagging (licensing)  🟠

`lib/apify.mjs` `normaliseApifyPhotos` (`:88,97`) tags `menu`/`food & drink`/`vibe` as `owner`.
Those categories contain user photos too; with apply's default `--photos owner`, user photos get
copied as "owner-safe."

**Fix — only explicit owner attribution counts:**
```js
for (const img of images) {
  const url = typeof img === "string" ? img : (img.url || img.imageUrl || img.src || "");
  if (!url) continue;
  const tab = typeof img === "string" ? "All" : (img.category || img.tab || img.label || "All");
  const author = typeof img === "string" ? null : (img.author || img.authorName || null);
  const owner =
    (img && (img.source === "owner" || img.isOwner === true)) ||
    String(tab).toLowerCase().includes("owner") ||
    (author != null && /owner|the business/i.test(String(author)));   // best-effort
  out.push({ id: img?.id || "", url, tab, source: owner ? "owner" : "user", author });
}
```
Remove the `ownerTabs` set entirely. Also note in `README`/`CHECKLIST` that owner-detection is
best-effort — since you chose **download-all, human-picks**, consider making apply default to
`--photos all` and curating by deletion, with the owner tag as a *hint* only.

---

## Fix 5 — Fabricated opening hours  🟠

`lib/apify.mjs` `normaliseHours` (`:75`) invents `Mon–Sun 10:00–22:00` when it can't parse, so
wrong hours can ship and the checklist marks them "found."

**Fix — never fabricate; map best-effort, else return empty/raw so verify flags it:**
```js
function normaliseHours(raw) {
  if (!raw) return [];
  if (Array.isArray(raw) && raw[0]?.days) return raw;                 // already our shape
  if (Array.isArray(raw) && (raw[0]?.day || raw[0]?.hours)) {         // Apify shape
    const mapped = raw.map(mapApifyDay).filter(Boolean);
    return mapped.length ? mapped : raw.map((d) => ({ day: d.day, raw: d.hours }));
  }
  if (typeof raw === "string") return [{ raw }];                      // keep raw, no fake times
  return [];                                                          // unknown → MISSING, not invented
}
function mapApifyDay(d) {
  const m = String(d.hours || "").match(/(\d{1,2})(?::(\d{2}))?\s*([AP]M)?\s*[–-]\s*(\d{1,2})(?::(\d{2}))?\s*([AP]M)?/i);
  if (!m) return null;
  const to24 = (h, mm, ap) => { h = +h; if (/pm/i.test(ap||"") && h < 12) h += 12; if (/am/i.test(ap||"") && h === 12) h = 0; return `${String(h).padStart(2,"0")}:${mm||"00"}`; };
  return { days: [d.day?.slice(0,3)], opens: to24(m[1],m[2],m[3]), closes: to24(m[4],m[5],m[6]) };
}
```
`verify-research`/`schema.isBlank` already treat `[]` as missing → it will surface in
`MISSING.md`. (Optional polish: group consecutive days with identical hours.)

---

## Fix 6 — `email_public` leaks template default  🟠

`apply-to-template.mjs:75` only sets `email_public` if found, so a missing email leaves the
template's `hello@goldenlotus.example` → the scrub gate catches "goldenlotus" and blocks the
build.

**Fix — always write it, blank when absent:**
```js
configJs = setField(configJs, "email_public", cfg.email_public || "");
```
`MISSING.md` already lists `config.email_public` when blank.

---

## Minor fixes

- **`claimed` flag** (`lib/apify.mjs:68`) is inverted for the `true` case:
  ```js
  claimed: item.claimThisBusiness === false ? true
         : item.claimThisBusiness === true ? false
         : !!item.owner,
  ```
- **`formatJsObject`** (`apply:48`) — drop the fragile key-unquoting and the no-op
  `.replace(/"/g,'"')`; quoted keys are valid JS:
  ```js
  function formatJsObject(obj, indent = 2) { return JSON.stringify(obj, null, indent); }
  ```
- **`download-photos.mjs`** — dedupe defensively (covers the browser-fallback path which isn't
  deduped upstream):
  ```js
  import { dedupePhotos } from "./lib/url.mjs";
  const photos = dedupePhotos(readJsonStrict(urlsPath));
  ```
- **`assemble-research.mjs`** — verify it sets `research._meta.fieldSources[path] = "drafted"`
  for generated text (`i18n.en.meta.title`, `hero.*`, `about.*`, `faq.*`, and `i18n.vi`); without
  it `verify-research` shows those as "found" instead of "⚠ drafted", so reviewers aren't prompted
  to check the AI-drafted copy / VI translation. (Not deep-reviewed — confirm and fix if absent.)

---

## End-to-end apply test (the gap the author flagged)

**Testability tweak first** — let apply target a throwaway template copy so the test never dirties
the real one. In `apply-to-template.mjs:16`:
```js
const ROOT = process.env.TEMPLATE_ROOT || path.resolve(__dirname, "..", "..");
```

**Add `Researcher/scripts/test/apply.test.mjs`** that:

1. **Fixtures:** writes a temp run dir with a `research.json` for a fake restaurant — distinct EN
   vs VI strings, **nested** `hours` (`days:[…]`), `geo`, currency, 4 photos in
   `photos-manifest.json` (2 `source:"owner"`, 2 `"user"`) backed by tiny fixture JPGs, and
   `email`/`web3formsKey` blank.
2. **Copies** `js/*.js` + `index.html` + `netlify/` + `scripts/` into a temp `TEMPLATE_ROOT`.
3. Runs `apply-to-template.mjs --photos owner` against it.
4. **Asserts:**
   - `node --check js/config.js` passes → **catches Fix 1** (hours/geo/currency stay valid).
   - `js/data.js` `GALLERY` tiles all have `type:"image"`, `url` starting `assets/research/`, and
     `alt.en` → **catches Fix 2**.
   - Loading `js/i18n.js` in a shim: `TRANSLATIONS.en["meta.title"] !== TRANSLATIONS.vi["meta.title"]`
     and each equals its fixture → **catches Fix 3**.
   - `config.email === "" && config.web3formsKey === ""` → blanks preserved.
   - Only the **2 owner** photos were copied to `assets/research/` → **catches Fix 4**.
   - `node scripts/verify-no-template-data.js` (cwd = TEMPLATE_ROOT) exits 0 → no "Golden Lotus"
     / `hello@goldenlotus.example` survived → **catches Fix 6**.
5. **Full gate:** run `node scripts/prebake.mjs && node scripts/verify-crawlable.js --file index.html
   && node scripts/verify-no-template-data.js` in TEMPLATE_ROOT → **all exit 0**, and the baked
   `index.html` contains `<img src="assets/research/` (gallery actually renders).
6. Cleans up the temp dirs.

Wire it: `package.json` → `"test:apply": "node Researcher/scripts/test/apply.test.mjs"`.

**Definition of done:** `npm run test:apply` is green, and a real run
(`npm run research -- "<maps url>" --apply --photos all`) on one restaurant produces a site where
the gallery shows photos, EN/VI are correct, hours are real-or-flagged, and the build + scrub pass.

---

## Effort

| Group | Items | Est. |
|---|---|---|
| Blocking | Fixes 1–3 (apply) | 0.25 d |
| Data integrity | Fixes 4–6 (apify + apply) | 0.25 d |
| Minors | claimed / formatJsObject / dedupe / drafted-tags | 0.15 d |
| Test | `apply.test.mjs` + `TEMPLATE_ROOT` + wiring | 0.25–0.4 d |
| **Total** | | **~0.5–1 d** |
