# Golden Lotus — Restaurant Website

A fast, mobile-first, **bilingual (English + Vietnamese)** website template for a small
tourism-focused restaurant. Built with plain HTML, CSS and JavaScript — no build step,
no dependencies. Host it anywhere (GitHub Pages, Netlify, Vercel, or any static host).

## Template / Blueprint

This project is the **master blueprint** for all future restaurant sites. New sites change
**only content, images, and theme tokens** — functionality stays identical. Before editing
a derived site, read:

- **[TEMPLATE.md](TEMPLATE.md)** — the blueprint: fixed-block principle, editable vs locked
  matrix, block catalog, theme guide, and content guide.
- **[docs/NEW_SITE_CHECKLIST.md](docs/NEW_SITE_CHECKLIST.md)** — step-by-step workflow + QA
  checklist to launch a new restaurant site.
- **[AGENTS.md](AGENTS.md)** — guardrail rules for any human or AI assistant editing a
  derived repo.
- **[Researcher/README.md](Researcher/README.md)** + **[Researcher/SKILL.md](Researcher/SKILL.md)** —
  Google Maps → research bundle → template apply workflow.

## Features

- Two languages (EN / VI) with a one-click toggle; choice is remembered.
- Menu with categories, dietary tags, and prices.
- Online ordering — add dishes to a cart, choose pickup / dine-in, then submit via **POST-first capture** (Web3Forms) plus WhatsApp / Zalo / email deep links.
- Table reservations — same POST-first flow for reliable capture.
- Visit section — address, hours, contact, embedded Google Map, "Get directions".
- Gallery + guest reviews.
- Fully responsive, accessible, and fast.

## How orders work (POST-first hybrid)

When a customer clicks **Order now** or **Book now**:

1. The order is **POSTed to Web3Forms** immediately (source of truth — the restaurant gets an email even if WhatsApp/Zalo fails).
2. WhatsApp, Zalo, or email opens as a convenience so the customer can ping the restaurant directly.
3. An on-page confirmation shows success or failure based on the POST result (not the deep link).
4. Each submission gets a reference ID (e.g. `GO-20260624-A1B2`) in both the email and the prefilled chat message for deduplication. The prefix is derived from `shortName` in `js/config.js`, so every restaurant self-brands.

If the POST fails, fallback buttons let the customer send manually via their chosen channel.

## Quick start

```bash
python -m http.server 8000
# open http://localhost:8000
```

## Setup Web3Forms (required for order capture)

1. Go to [web3forms.com](https://web3forms.com) and create a free access key.
2. Verify the email address where orders should arrive.
3. Paste the key into `js/config.js`:

```js
web3formsKey: "your-access-key-here",
endpoint: "https://api.web3forms.com/submit",
```

4. In the Web3Forms dashboard, add your live site domain to the **allowed domains** list (spam protection).
5. Test an order on the live site and confirm the email arrives.

### Make sure the restaurant sees orders (notifications)

- Use an inbox checked frequently, or enable **push notifications** on that mailbox.
- Add a second recipient in Web3Forms settings (e.g. manager + owner).
- Optional: connect a Web3Forms **webhook** to Telegram/Slack for instant alerts on a phone.
- Subject lines include the reference ID (`New order GO-... — Name`) so they are easy to scan.

## Make it yours (no coding)

### 1. `js/config.js` — business details

`js/config.js` is the **single source of truth** — fill every value and the site, footer, map,
title, logo/favicon, SEO data, and order-ID prefix all follow. `email` and `web3formsKey` ship
**blank on purpose** (the build's scrub gate fails until you set them, so no site ever uses the
template author's inbox/key).

```js
window.SITE_CONFIG = {
  name: "Golden Lotus",
  shortName: "Golden Lotus",          // order-ID prefix + titles
  whatsapp: "84905123456",
  zalo: "84905123456",
  email: "",                          // REQUIRED — your order inbox (ships blank)
  web3formsKey: "",                   // REQUIRED — web3forms.com key (ships blank)
  endpoint: "https://api.web3forms.com/submit",
  currency: { code: "VND", symbol: "₫", position: "after", decimals: 0 },
  telephoneDisplay: "+84 905 123 456", telephoneHref: "84905123456",
  email_public: "hello@goldenlotus.example",
  address: "12 Trần Phú, Old Town, Hội An, Vietnam",
  geo: { lat: 15.8801, lng: 108.3265 },
  hours: [{ days: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"], opens: "10:00", closes: "22:00" }],
  mapEmbedSrc: "https://www.google.com/maps?q=Hoi%20An%20Old%20Town&output=embed",
  directionsHref: "https://www.google.com/maps/search/?api=1&query=Hoi+An+Old+Town",
  logo: "🪷",
};
```

### 2. `js/data.js` — menu, gallery and reviews

Each dish:

```js
{
  id: "pho-bo", cat: "pho", price: 65000, emoji: "🍜", tags: ["popular"],
  name: { en: "Phở Bò", vi: "Phở Bò" },
  desc: { en: "...", vi: "..." },
}
```

### 3. `js/i18n.js` — translations

Edit `en` and `vi` values for all on-screen text.

### 4. `index.html` — images only

The Visit address/phone/email, map, footer, logo, and favicon are **auto-filled from
`js/config.js`** at build time — don't hand-edit them. Just swap image assets/`src`. (Also
regenerate `.env`: set a new `ADMIN_PASSWORD` and `SESSION_SECRET` (`openssl rand -hex 32`) per
site — never reuse the template's. Then run `npm run verify:scrub` before deploy.)

### 5. SEO / AI discovery — required

So the site is found and recommended by AI assistants, update the SEO content per the
**[SEO content map](TEMPLATE.md#seo-content-map)**: `meta.title`/`meta.description` and the
`about.*` story + `faq.*` answers in `js/i18n.js`, the business facts in `js/seo.js`
(`baseUrl`, `geo`, `address`, hours, cuisine, price), and your Google Business / social links
(via **Admin → ⚙ Settings → SEO & Social** or `SEO_CONFIG.sameAs`). The page title, social
tags, JSON-LD, and `robots/sitemap/llms` are generated from these — don't hand-edit them.
Full workflow: [docs/NEW_SITE_CHECKLIST.md](docs/NEW_SITE_CHECKLIST.md) §7.

## Privacy & spam protection

- A hidden honeypot field (`botcheck`) blocks most bots; leave it in place.
- A privacy note is shown under the order/booking buttons.
- Customer contact details are sent to Web3Forms and your email only — not stored in a database on this static site.

## File structure

```
index.html
css/styles.css
js/config.js              ← business details + Web3Forms key
js/data.js                ← menu / gallery / reviews
js/i18n.js                ← translations (incl. meta.title/description, about.*, faq.*)
js/seo.js                 ← SEO_CONFIG business facts (geo, hours, sameAs, ogImage…)
js/app.js                 ← cart, POST-first ordering, reservations  (locked)
js/render-core.js         ← shared markup + JSON-LD builder            (locked)
js/content-loader.js      ← merges admin-published content             (locked)
netlify/edge-functions/   ← edge SSR that bakes the crawlable page     (locked)
scripts/                  ← prebake + verify-crawlable build tooling   (locked)
admin/                    ← password-protected content editor          (locked)
functions/                ← auth / save / publish / image upload        (locked)
```

## Deploy

**This template site uses GitHub → Netlify continuous deployment.**

1. Commit your changes and **`git push origin main`**.
2. GitHub Actions (`.github/workflows/netlify-deploy.yml`) deploys automatically to
   **https://golden-lotus-restaurant-a.netlify.app** (~1–2 minutes).
3. Requires the `NETLIFY_AUTH_TOKEN` **Repository** secret on GitHub (see
   [`docs/GITHUB_NETLIFY_DEPLOY.md`](docs/GITHUB_NETLIFY_DEPLOY.md)).
4. After deploy, add your live domain to the Web3Forms allow-list.

Admin panel (`/admin`) and edge SSR require **Netlify** — they do not run on Vercel or
GitHub Pages alone. See [`docs/GITHUB_NETLIFY_DEPLOY.md`](docs/GITHUB_NETLIFY_DEPLOY.md) for
AI-agent instructions, troubleshooting, and verification.

## License

Use it freely for your restaurant or shop.
