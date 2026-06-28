# Skill: Restaurant Researcher

Use this skill when the user asks to **research a restaurant from a Google Maps link** and
prepare a new site from the template.

## Trigger phrases

- "research this restaurant: `<maps url>`"
- "fill the template from Google Maps"
- "harvest photos and menu from Maps"

## Prerequisites

- Node 20+
- `Researcher/.env` with `APIFY_TOKEN` (default path) OR browser fallback
- Read [`Researcher/README.md`](README.md) and [`Plans/researcher-implementation-plan.md`](../Plans/researcher-implementation-plan.md)

## Agent workflow

### 1. Run the pipeline (default: Apify)

```bash
npm run research -- "<google maps url>"
```

This creates `Researcher/runs/<slug>-<date>/` with `research.json`, photos, `CHECKLIST.md`,
and `MISSING.md`.

### 2. Browser fallback (if no Apify token or blocked)

1. Run resolve only or full pipeline with `--source=browser` (stops until raw files exist).
2. Open `raw/resolved.json` → `placeUrl` in Chrome (Claude-in-Chrome MCP).
3. Evaluate `Researcher/scripts/extract-place.js` → save JSON to `raw/place.json`.
4. Open Photos tabs; run `harvestPhotos("By owner", "owner")` and other tabs from
   `Researcher/scripts/harvest-photos.js` → merge into `raw/photo-urls.json`.
5. Re-run from download step:

```bash
RESEARCH_RUN_DIR=Researcher/runs/<slug>-<date> node Researcher/scripts/download-photos.mjs
RESEARCH_RUN_DIR=... node Researcher/scripts/extract-website.mjs
RESEARCH_RUN_DIR=... node Researcher/scripts/assemble-research.mjs
RESEARCH_RUN_DIR=... node Researcher/scripts/verify-research.mjs
```

### 3. Review with the user

- Open `CHECKLIST.md` — every template field with ✓/⚠/✗ and photo coverage report.
- Open `MISSING.md` — owner-supplied gaps (email inbox, Web3Forms key, baseUrl, VI review).
- **Human picks photos** from `photos/` (prefer `source: owner` in manifest).

### 4. Apply (only after user approves)

```bash
RESEARCH_RUN_DIR=Researcher/runs/<slug>-<date> node Researcher/scripts/apply-to-template.mjs --photos owner
```

Then help the owner set blanks in `js/config.js` and `js/seo.js`:

- `email`, `web3formsKey`, `whatsapp`, `zalo`, `baseUrl`

Validate:

```bash
npm run build
```

### 5. Deploy

Follow [`docs/GITHUB_NETLIFY_DEPLOY.md`](../docs/GITHUB_NETLIFY_DEPLOY.md): commit + push to `main`.

## Rules for agents

- **Do not apply** without user review of `CHECKLIST.md` and photo curation.
- **Do not commit** `Researcher/.env`, `Researcher/runs/`, or Apify tokens.
- **Do not fill** `config.email` or `web3formsKey` with guesses — leave blank for owner.
- Prefer **owner-tagged photos** for gallery; warn about user-photo copyright.
- After apply, run `npm run build` — scrub gate must pass before deploy.

## Output contract

`research.json` shape is defined in `Researcher/spec/required-fields.json` and validated by
`verify-research.mjs` before apply.
