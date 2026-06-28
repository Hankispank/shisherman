# Gap Analysis — Is the Template Fit for "Copy → Adapt → New Restaurant Site"?

**Project:** Golden Lotus restaurant template
**Purpose under review:** copy the folder, let an agent research a restaurant, then produce a
tailored site from the template **with no template-restaurant ("Golden Lotus") data left
behind** — in the site, SEO, menu, prices, story, location, phones, emails, etc.
**Focus:** the template and the adaptation process only (research scope excluded).
**Method:** read the process docs (`TEMPLATE.md`, `AGENTS.md`, `docs/NEW_SITE_CHECKLIST.md`)
and exhaustively grep the codebase for every hard-coded Golden Lotus value.
**Status:** analysis + suggestions. No code changed.

---

## 1. Verdict

**Partially fit for purpose.** The template is cleanly structured, and a real launch checklist
exists (`docs/NEW_SITE_CHECKLIST.md`) that covers the main content files well. **But it does
not guarantee "no old information remains,"** for four structural reasons:

1. **The same fact is hard-coded in many places** — there is no single source of truth. The
   phone number, address, name, and email each live in 3–6 files. "Golden Lotus" alone appears
   hard-coded in **10 files**.
2. **Template data hides in files the checklist never mentions** — most importantly
   `admin/admin.html` (a full duplicate of the site shell with the address, phone, email,
   title, and logo), plus the static `llms.txt` / `sitemap.xml` / `robots.txt` and the favicon.
3. **Template branding is baked into a LOCKED file** — `js/app.js` stamps every order reference
   as `GL-…` (Golden Lotus initials), and the rules forbid editing `app.js`.
4. **There is no automated "scrub" check** that fails when template data survives. The existing
   `verify-crawlable.js` confirms the *new* menu is present, but nothing confirms the *old*
   restaurant is gone — which is exactly the guarantee you asked for.

There are also two **dangerous live defaults**: a real Web3Forms key and a real personal inbox
(`riemer.lorenz@gmail.com`). If an agent misses `config.js`, a new restaurant's orders and
reservations silently go to the template author.

Net: an agent following the current checklist will get ~80% of the way and still leave
Golden Lotus fingerprints in the admin page, the crawlable static HTML, the order IDs, the
fallback SEO files, and possibly the order inbox.

---

## 2. Where template data actually lives (audit)

| Fact / asset | Files it is hard-coded in | In checklist? | Severity |
|---|---|---|---|
| Name "Golden Lotus" | `i18n.js`(9), `index.html`(7), `admin/admin.html`(5), `admin/admin.js`(3), `config.js`(2), `css`(1), `app.js` comment | config/i18n/index: yes · **admin.\*: no** | 🟠 |
| Phone `84905123456` / `+84 905 123 456` | `config.js`, `index.html`(×4), `admin/admin.html`(×3), `seo.js` | config/index: yes · **admin.html, seo.js telephone: partial** | 🔴 |
| Email `hello@goldenlotus.example` | `index.html`(×2), `admin/admin.html`(×2) | index: yes · **admin.html: no** | 🟠 |
| **Order inbox `riemer.lorenz@gmail.com` (REAL)** | `config.js` | yes | 🔴 privacy |
| **Web3Forms key (REAL, live)** | `config.js` | yes | 🔴 privacy |
| Address `12 Trần Phú, Hội An` | `index.html`(×2 + FAQ a6), `admin/admin.html`(×2), `seo.js`, `i18n.js`(faq.a6 EN+VI) | index Visit/footer: yes · **admin.html, FAQ text, seo.js: partial** | 🔴 |
| Geo `15.8801, 108.3265` | `seo.js` | yes (step 7) | 🟡 |
| Hours / priceRange / cuisine | `seo.js`, `i18n.js` | yes (step 7) | 🟡 |
| Story "1998 … Grandma Hoa" | `index.html`(about.p1), `i18n.js`(EN+VI) | i18n: yes · **index.html default text: not called out** | 🟠 |
| Hero eyebrow "Since 1998" | `index.html`, `i18n.js` | i18n: yes · **index.html default: not called out** | 🟡 |
| Reviews "Emma/Kenji/Sofia" | `data.js` | yes ("replace REVIEWS") | 🟢 |
| Map embed / directions "Hoi An" | `index.html`, `admin/admin.html` | index: yes · **admin.html: no** | 🟠 |
| **Order-ID prefix `GL-`** | `js/app.js` (**LOCKED**) | no — and forbidden to edit | 🟠 |
| Favicon + logo mark `🪷` | `index.html`(favicon + nav), `admin/admin.html`, `admin/admin.js` defaults | logo text only | 🟡 |
| Static `llms.txt` (full Golden Lotus facts), `sitemap.xml`/`robots.txt` (`example.com`) | repo root | no | 🟠 |
| `.env` (copied with the folder) | working tree (not in git) | no | 🟡 |

(Severity = risk that old data ships to the new site. `README.md`, `css` and code comments are
cosmetic and excluded from severity.)

---

## 3. Root-cause gaps (the structural ones)

**G1 — No single source of truth (SSOT).** Business facts are duplicated across `config.js`,
`seo.js`, the hard-coded text in `index.html`, and a second copy in `admin/admin.html`. One
restaurant fact = up to six edits. Any checklist over this layout is inherently fragile.

**G2 — `admin/admin.html` is an un-templated duplicate.** It embeds the site's Visit address,
phone, email, page title, footer, and logo as static Golden Lotus content, and **no doc tells
the agent to touch it.** Guaranteed leftover.

**G3 — The static/baked HTML is not derived from the data files.** The edge bake replaces only
the menu/gallery/reviews grids and injects JSON-LD; it does **not** apply translations or
Visit/About/footer/title text. So editing `i18n.js` values alone does **not** change what a
no-JS crawler (or the baked page) shows for the hero, story, FAQ, Visit, or footer — those come
from hard-coded defaults in `index.html`. Text edits must be made in two places, and the
checklist only names some of them.

**G4 — Template branding in a LOCKED file.** `app.js` hard-codes `GL-` order IDs. Every new
restaurant's confirmation emails would read `GL-20260623-…`. The lock rules forbid fixing it
per-site, so it can only be fixed in the template.

**G5 — Dangerous live defaults.** Real Web3Forms key + real personal email mean a missed
`config.js` edit leaks a new restaurant's customer submissions to the template owner. Defaults
should be inert and fail loudly, not silently work against the wrong inbox.

**G6 — No "old data is gone" verification.** Nothing greps the build for surviving template
tokens. The one guarantee you explicitly want has no enforcement.

---

## 4. Suggestions to close the gaps (prioritized)

### Tier 1 — highest leverage

**S1 — Add a "no template data remains" scrub check (`scripts/verify-no-template-data.js`).**
The single most direct fix for your requirement. A small Node script that scans the built
output and **fails (exit 1)** if any template token survives. Seed it with the audit list:
`Golden Lotus`, `goldenlotus`, `84905123456`, `+84 905 123 456`, `riemer.lorenz@gmail.com`,
the Web3Forms key, `15.8801`/`108.3265`, `Trần Phú`, `Hội An`, `1998`, `Grandma Hoa`/`Bà Hoa`,
`Emma`/`Kenji`/`Sofia`, `🪷`, `GL-`, `example.com`. Wire it into the Netlify build command
(alongside `verify-crawlable.js`) so a site carrying Golden Lotus data **cannot deploy**, and
add it as the final checklist step. Cheap, decisive, and exactly the assurance asked for.

**S2 — Collapse to a single source of truth.** Move every business fact into **one** object
(extend `config.js`, or a new `js/site.js`: name, phones, email, address, geo, hours, cuisine,
priceRange, baseUrl, ogImage, sameAs, logo). Then:
- have the edge bake **and** `app.js`/`seo.js` read facts from that one object,
- so `index.html` and `admin/admin.html` contain **no** hard-coded restaurant data — only
  structure with placeholders the bake fills.
This turns "edit 6 files per fact" into "edit one object," which is what makes the checklist
reliable. (Pairs naturally with the prebake step in `seo-ai-followup-plan.md`.)

**S3 — Bake text from `i18n.js`/data, not from hard-coded HTML (fixes G3).** Extend the edge
function and the prebake script to apply `data-i18n` values and the Visit/footer/title/story
text into the served HTML from the translation/config data. Result: editing `i18n.js` (or the
admin draft) is sufficient; the crawlable page and the JS page agree; and the hard-coded
English defaults in `index.html` stop mattering (they can become neutral placeholders).

### Tier 2 — important, smaller

**S4 — Neutralize dangerous defaults (fixes G5).** Ship `config.js` with `email: ""` and
`web3formsKey: ""` (or obvious placeholders like `REPLACE_ME`), and have the order/reservation
flow + the scrub check **fail loudly** if they're still blank/placeholder. Never ship a working
key pointing at a real inbox.

**S5 — De-brand the locked file (fixes G4).** Change `app.js` to derive the order-ID prefix
from config (e.g. first letters of `SITE_CONFIG.name` → `GL`, `BT`, …) instead of the literal
`GL-`. This is a one-line **template** change (allowed — it benefits all sites) and removes
Golden Lotus from every new restaurant's order references.

**S6 — Fold the missed files into the process.** Either templatize or regenerate, and add to
the checklist: `admin/admin.html` (or, better, after S2/S3 it carries no data), the static
`llms.txt`/`sitemap.xml`/`robots.txt` (regenerate at build with the real domain — see
`seo-ai-followup-plan.md` P3), the favicon `🪷`, and a note to **regenerate `.env`**
(`ADMIN_PASSWORD`, `SESSION_SECRET`) after copying the folder.

### Tier 3 — process polish

**S7 — Make the checklist exhaustive and ordered as a fill-in.** Add explicit items the current
version omits: admin shell, all `data-i18n` default texts (hero eyebrow, About story, FAQ a6
which embeds the address), favicon, static SEO files, `.env` secrets, and "run the scrub check"
as the gate. Convert vague "update the Visit block" lines into a named-field list.

**S8 — Optional `scripts/new-site.js` initializer.** A guided script that takes the researched
facts and writes them into the SSOT object, regenerates the SEO files, and runs both verifiers.
Turns the adaptation into one command + the scrub gate, which is the most robust path for an
agent-driven workflow.

---

## 5. Recommended target workflow (after S1–S3)

1. Copy the folder; regenerate `.env` secrets.
2. Agent writes researched facts into the **one** SSOT object + `data.js` (menu/reviews) +
   `i18n.js` values + theme tokens + images.
3. Build prebakes the static HTML/SEO files from that data.
4. **Two gates must pass to deploy:** `verify-crawlable.js` (new menu + JSON-LD present) **and**
   `verify-no-template-data.js` (no Golden Lotus token survives).

With S1 alone you get the *guarantee* (deploy blocked if old data remains); with S2+S3 you
remove the *cause* (duplication), so the guarantee rarely trips. That combination is what makes
the template genuinely fit for the "spin up a tailored site, nothing of the old one left"
purpose.

---

## 6. Quick answer to "is there a detailed checklist the AI can follow?"

Yes — `docs/NEW_SITE_CHECKLIST.md` is real and covers `config.js`, `data.js`, `i18n.js`, the
`index.html` Visit/footer/map, theme, the SEO facts in `seo.js`, deploy, and QA. **But it is not
sufficient to guarantee no old data remains**, because it omits `admin/admin.html`, the
`data-i18n` default texts in `index.html`, the static SEO/`llms.txt` files, the favicon, the
locked-file `GL-` prefix, and `.env`, and it has no automated scrub gate. Closing S1, S6, and
S7 makes the checklist trustworthy; closing S2/S3/S5 makes it largely unnecessary.
