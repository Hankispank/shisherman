# Restaurant Researcher

Turn a **Google Maps link** into a **template-ready research bundle**: place facts, all photos
(owner/user tagged), reviews, website email/socials, a completeness checklist, and an optional
apply step that fills the site SSOT.

## Quick start

1. Copy env file and add your Apify token (free tier is enough for one restaurant):

```bash
cp Researcher/.env.example Researcher/.env
# edit Researcher/.env → APIFY_TOKEN=...
```

2. Run the pipeline:

```bash
npm run research -- "https://www.google.com/maps/place/..."
```

3. Review the run folder:

```
Researcher/runs/<slug>-<date>/
  raw/place.json, photo-urls.json, reviews.json, website.json
  photos/ + photos-manifest.json
  research.json
  CHECKLIST.md
  MISSING.md
```

4. After human review, apply to the template:

```bash
RESEARCH_RUN_DIR=Researcher/runs/<slug>-<date> node Researcher/scripts/apply-to-template.mjs
npm run build
```

## Photo sources

| Path | When | Needs |
| --- | --- | --- |
| **Apify (default)** | Production research | `APIFY_TOKEN` in `Researcher/.env` |
| **Browser fallback** | No third-party / Apify down | Claude-in-Chrome + `extract-place.js` + `harvest-photos.js` |

Select explicitly: `npm run research -- "<url>" --source=browser`

### Environment matrix (which path works where)

`preflight` prints the matching row before any work; run with `--strict` to fail loudly instead
of silently degrading.

| Runner | Harvest (get URLs) | Download (get bytes) | Recommended |
| --- | --- | --- | --- |
| Dev machine + internet + Apify token | Apify | Apify/Node | `npm run research` (default) |
| Internet, no Apify | Browser `harvest-photos.js` | Node `download-photos.mjs` | `--source=browser` |
| **Network-isolated runner** (e.g. sandbox) | Browser harvests URLs only | **cannot** (no egress) | curate facts/menu/SEO here; run `download-photos.mjs` on a **connected machine**, or use the **drop-in** below |

**Offline / always-works photos (drop-in):** put owner images in
`Researcher/runs/<slug>/photos-dropin/` then:

```bash
RESEARCH_RUN_DIR=Researcher/runs/<slug> node Researcher/scripts/download-photos.mjs --from-dropin
```

`download-photos.mjs` is **standalone + resumable**: `--limit N` (default 12), `--size 1600`,
`--manifest-only` (rebuild from `photos/`), skips files already fetched, and never fails the run
on individual 404s.

### Safe re-runs (curation never clobbered)

The bundle is split: **`facts.json`** (Maps/website, regenerated each run) + **`content.json`**
(human-curated menu/reviews/copy/VI — seeded once, never auto-overwritten) → merged into
**`research.json`**. Re-running `assemble` refreshes facts and keeps curation (`--reseed` to
discard). Apply selectively with `--only facts|menu|gallery|reviews|copy|all` (default `all`) —
e.g. "just add photos" is `apply ... --only gallery`, leaving the curated menu untouched.

## What gets filled vs left blank

**Filled from research:** name, address, phone, hours, map links, menu scaffold, reviews, gallery
photos (owner-selected by default), drafted EN/VI copy, SEO cuisine/price range, social `sameAs`.

**Left blank on purpose (owner must set):** `config.email`, `config.web3formsKey`, `seo.baseUrl`,
`whatsapp`, `zalo`. The template scrub gate (`npm run verify:scrub`) fails until these are set.

## Maintenance

If Google changes the Maps Photos DOM, update **`scripts/harvest-photos.js`** only.

Apify actor: `compass/crawler-google-places` — see `scripts/lib/apify.mjs`.

## Agent skill

See [`SKILL.md`](SKILL.md) for the full agent workflow (`research <maps url>`).

## Legal note

Automating Google Maps may violate Google's ToS. Use at low volume for your own clients. Prefer
**owner-posted photos** for publishing; user photos may be copyrighted by uploaders.
