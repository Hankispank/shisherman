# New Restaurant Site — Checklist

Follow these steps to launch a new restaurant website from the template. You only touch
**content, images, and theme tokens**. Do not change functionality — see
[`../TEMPLATE.md`](../TEMPLATE.md).

---

## 1. Copy the template

- Duplicate the template repository/folder and rename it for the new restaurant.
- Keep the file structure identical (`index.html`, `css/`, `js/`, docs).

## 2. Business facts — `js/config.js` (the ONE file for facts)

`js/config.js` is the **single source of truth**. The Visit block, footer, map, page title,
logo/favicon, SEO structured data, and order-ID prefix are all filled from it at build time —
so fill **every** value here and you won't have to touch the HTML for facts.

- [ ] `name` and `shortName` — restaurant name (shortName seeds the order-ID prefix + titles).
- [ ] `whatsapp` / `zalo` — international format, digits only (e.g. `84905123456`).
- [ ] **`email` — REQUIRED.** The inbox that receives orders/reservations. Ships blank; the
      build's scrub gate fails until you set it.
- [ ] **`web3formsKey` — REQUIRED.** Free key at [web3forms.com](https://web3forms.com). Ships
      blank; the build fails until you set it (so no site uses the template author's key).
- [ ] `telephoneDisplay` (shown to humans) + `telephoneHref` (digits only, for tel:/wa.me).
- [ ] `email_public` — the address shown in Visit/footer (may differ from the order inbox).
- [ ] `address`, `geo` (lat/lng), `hours`, `mapEmbedSrc`, `directionsHref`.
- [ ] `logo` — emoji logo (also becomes the favicon).
- [ ] `currency` — `code`, `symbol`, `position` (`before`/`after`), `decimals`.

## 3. Menu, gallery, reviews — `js/data.js`

- [ ] Replace `MENU_CATEGORIES` with this restaurant's categories (keep the `id`/`name` shape).
- [ ] Replace `MENU_ITEMS` (copy an entry, change values; `cat` must match a category `id`).
- [ ] Replace `GALLERY` entries.
- [ ] Replace `REVIEWS` entries.
- [ ] Keep all field names exactly as in the template.

## 4. Text — `js/i18n.js`

- [ ] Edit the **values** (right-hand strings) for `en` and `vi`.
- [ ] Do **not** rename any key.
- [ ] To add a language, follow the pattern at the top of the file and add a matching
      `lang__btn` button in `index.html`.

## 5. Images — `index.html`

The Visit address/phone/email, map, footer contact, logo, and favicon are **auto-filled from
`js/config.js`** at build time — do **not** hand-edit them (and don't remove `data-fact` /
`data-i18n` attributes or the `<!--MENU_START-->`-style markers). You only need to:

- [ ] Swap image assets and update their `src` (hero/gallery photos).
- [ ] Do **not** change block structure, element IDs, classes, `data-i18n`/`data-fact`
      attributes, or the bake markers.
- [ ] `admin/admin.html` needs **no manual edits** — the build fills its facts/text too.

## 6. Style / theme — `css/styles.css`

- [ ] Edit the `:root` tokens (colors, radii, fonts) to match the brand.
- [ ] If changing fonts, update the Google Fonts `<link>` in `index.html` to match
      `--font-head` / `--font-body`.
- [ ] Do **not** edit the component/structural CSS below `:root`.

## 7. SEO & AI discovery — **required**

This is where the real "found and recommended by AI" lift comes from — do not skip it. Use the
**[SEO content map](../TEMPLATE.md#seo-content-map)** for the full surface → source mapping. Edit
only the sources below; the `<title>`, `og:`/`twitter:` tags, JSON-LD, and crawl files are
generated from them (never hand-edit those).

- [ ] `js/i18n.js` → `meta.title` and `meta.description` (en + vi) — this drives the page title
      **and** all social share tags. Set them to the restaurant's name + one-line pitch.
- [ ] `js/seo.js` → set the SEO-only extras: `baseUrl` (the live domain), `ogImage`,
      `priceRange`, `servesCuisine`, `acceptedPayments`, `sameAs`. (`geo`, `address`,
      `telephone`, `openingHours` are pulled from `js/config.js` — don't re-type them.)
- [ ] **Claim the Google Business Profile**, then in **Admin → ⚙ Settings → SEO & Social**
      paste its URL plus TripAdvisor / Yelp / Facebook / Instagram links into **Profiles**,
      and **set a Share image**. (Keep the name/address/phone identical to the site.)
- [ ] **Confirm & set amenities for this venue:** `js/seo.js` → `SEO_CONFIG.amenities` (or
      **Admin → ⚙ Settings → SEO & Social → Amenities**) — tick **only** the
      `AMENITIES_CATALOG` facts that are genuinely true. They drive the Amenities section,
      `amenityFeature` JSON-LD, and `llms.txt`; the seed list is a placeholder — wrong claims
      hurt trust and can breach Google attribute policy. Keep any FAQ answer ⊆ enabled amenities.
- [ ] Rewrite the **About** story (`about.*`) and **FAQ** answers (`faq.*`) with concrete,
      specific details (founding year, signature dishes, exact location). The seed answers are
      Golden-Lotus-specific — replace them; specifics are what AI assistants quote.

## 8. Secrets & scrub gate — **before deploy**

- [ ] **Regenerate `.env`.** The copied folder carries the template's `.env`. Set a NEW
      `ADMIN_PASSWORD` and a fresh `SESSION_SECRET` (`openssl rand -hex 32`) — never reuse the
      template's. Set the same two as Netlify env vars for `/admin`.
- [ ] **Run `npm run verify:scrub` — it must pass.** It fails if any Golden-Lotus token
      survives anywhere (site, admin, SEO files) or if `email`/`web3formsKey` are still blank.
      Fix every reported item. The Netlify build runs this automatically and **blocks the deploy**
      on any template data — an un-tailored copy cannot ship.

## 9. Deploy

- [ ] Push to **`main`** on GitHub — CI deploys to Netlify automatically (see
      [`GITHUB_NETLIFY_DEPLOY.md`](GITHUB_NETLIFY_DEPLOY.md) for setup, secrets, and agent
      instructions).
- [ ] Confirm the Netlify deploy is **`ready`** and matches your commit SHA.
- [ ] In the Web3Forms dashboard, add the live domain to the **Allowed Domains** list.
- [ ] Verify the receiving email address in Web3Forms.
- [ ] Run `node scripts/verify-crawlable.js https://yourdomain/` — it must pass (every dish +
      price + description and a valid JSON-LD graph present in the no-JS HTML).

## 10. QA — must behave exactly like the template

- [ ] **Ordering:** add dishes, choose order type/guests/date/time, submit.
  - Phone contact shows WhatsApp + Zalo picker; email contact shows the email send icon.
  - On submit you see the green success panel **and** an order email arrives.
  - On a forced failure, the red error panel shows manual send buttons.
- [ ] **Reservation:** submit a booking; success panel + email arrive.
- [ ] **Language toggle:** EN/VI switches all text; choice persists on reload.
- [ ] **Cart:** add/remove items, quantities update, empty state shows correctly.
- [ ] **Mobile:** nav burger, drawer, and forms work on a narrow screen.
- [ ] **Links:** map, directions, phone, email open correctly.

If any QA item behaves differently from the template, a functionality file was likely
edited by mistake — revert it and make only content/image/style changes.

---

See also: [`../TEMPLATE.md`](../TEMPLATE.md) and [`../AGENTS.md`](../AGENTS.md).
