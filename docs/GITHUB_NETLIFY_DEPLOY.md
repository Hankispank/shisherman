# GitHub → Netlify deployment

This repo uses **continuous deployment**: every push to **`main`** on GitHub triggers a
GitHub Actions workflow that deploys to Netlify production.

**Do not rely on manual `netlify deploy` from a local machine** unless you are debugging
CI — it has repeatedly created stray Netlify sites when the local project link was missing.

---

## Live targets (Golden Lotus template site)

| What | Value |
| --- | --- |
| GitHub repo | https://github.com/Hankispank/Restaurant-A |
| Production branch | `main` |
| Netlify site | https://golden-lotus-restaurant-a.netlify.app |
| Netlify dashboard | https://app.netlify.com/projects/golden-lotus-restaurant-a |
| Netlify site ID | `aed6ab7f-64a0-4ac9-a046-7ad3d892db0a` (also in `.github/workflows/netlify-deploy.yml`) |

---

## How CI deploy works

1. You commit and **`git push origin main`**.
2. GitHub Actions runs **Deploy to Netlify** (`.github/workflows/netlify-deploy.yml`).
3. The workflow:
   - checks out the repo
   - runs `npm install`
   - runs `npx netlify-cli@26 deploy --prod --dir "."` with env vars (see below)
4. Netlify bundles **6 serverless functions** (`functions/`) and **1 edge function**
   (`netlify/edge-functions/render.js`) from `netlify.toml`.
5. On success, the deploy title is `CI deploy <full-git-sha>` and state is **`ready`**.

Trigger a deploy without a code change: **GitHub → Actions → Deploy to Netlify → Run workflow**.

---

## Required GitHub secret (one-time setup)

Add under **Repository secrets** (Settings → Secrets and variables → Actions):

| Secret | Required | Notes |
| --- | --- | --- |
| `NETLIFY_AUTH_TOKEN` | **Yes** | Netlify personal access token from [Netlify user applications](https://app.netlify.com/user/applications#personal-access-tokens). Must be a **Repository** secret — **not** an Environment secret (the workflow cannot read environment-scoped secrets unless configured). |

`NETLIFY_SITE_ID` is **not** a secret. It is hardcoded in the workflow so deploys always
target the correct site and never spawn a random new one.

---

## Required Netlify env vars (admin panel — not GitHub)

Set in **Netlify → Site configuration → Environment variables** (not in GitHub):

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Password for `/admin` login |
| `SESSION_SECRET` | Random string used to sign admin session cookies |

These are unrelated to CI deploy. Changing them requires a Netlify redeploy (push to `main`
or re-run the workflow).

---

## Instructions for AI agents

When the user asks to **push**, **deploy**, or **publish the latest code**:

### 1. Check git state first

```bash
git fetch origin main
git status
git log --oneline -3 main
git log --oneline -3 origin/main
```

- If there are **uncommitted changes**, stage and commit them (exclude `.claude/` and any
  `.env` files).
- If local `main` is **behind** `origin/main`, pull before pushing.
- Production branch is **`main`**. Merge feature branches into `main` if the user wants that
  code live.

### 2. Push to GitHub

```bash
git push origin main
```

That is the **only** step needed to deploy. Do **not** run `netlify deploy` locally unless
the user explicitly asks for a manual deploy or CI is broken.

### 3. Verify the deploy (after ~1–2 minutes)

**Option A — Netlify CLI** (if logged in locally):

```bash
netlify api listSiteDeploys --data '{"site_id":"aed6ab7f-64a0-4ac9-a046-7ad3d892db0a","per_page":3}'
```

Expect the newest deploy:
- `state`: `ready`
- `title`: `CI deploy <sha>` matching the pushed commit

**Option B — GitHub Actions**

Open https://github.com/Hankispank/Restaurant-A/actions and confirm **Deploy to Netlify**
is green for the pushed SHA.

**Option C — Live smoke test**

```bash
curl -s -o NUL -w "HTTP %{http_code}\n" https://golden-lotus-restaurant-a.netlify.app/
curl -s -o NUL -w "HTTP %{http_code}\n" https://golden-lotus-restaurant-a.netlify.app/admin
```

Both should return `200`.

### 4. What NOT to do

| Don't | Why |
| --- | --- |
| Run `netlify deploy --prod` without a verified `.netlify/state.json` link | Creates a **stray Netlify site** with no admin env vars |
| Put secrets in **Environment** scope on GitHub | Workflow reads **Repository** secrets only |
| Commit `.env`, `.claude/`, or tokens | Secrets and local IDE config must stay out of git |
| Push to Vercel expecting admin/edge functions to work | Admin + edge SSR are **Netlify-only** (`netlify.toml`, `functions/`, `netlify/edge-functions/`) |
| Force-push `main` unless the user explicitly requests it | Destructive; avoid by default |

### 5. If CI fails

Common errors:

| Error | Fix |
| --- | --- |
| `NETLIFY_AUTH_TOKEN is not set` | Add token as **Repository** secret (exact name) |
| `Authentication required` | Regenerate Netlify token; update GitHub secret |
| Stray site created | Delete the accidental site in Netlify dashboard; ensure workflow site ID matches `golden-lotus-restaurant-a` |
| Deploy `ready` but old content | Confirm you pushed to **`main`**, not only a feature branch |

After fixing secrets or workflow, push an empty commit or re-run the workflow:

```bash
git commit --allow-empty -m "ci: retrigger Netlify deploy"
git push origin main
```

---

## Local build (optional, before push)

The Netlify build command in `netlify.toml` runs prebake + crawl verification:

```bash
npm install
npm run build
```

This bakes the menu/JSON-LD into `index.html` and fails if the page is not AI-crawlable.
Run locally if you changed SEO, menu rendering, or edge bake logic.

---

## Content edits vs code deploys

- **Admin publish** (menu/price/text via `/admin`) writes to Netlify Blobs — **no Git push
  required** for content to go live on the edge-rendered site.
- **Code/template changes** (HTML, JS, CSS, functions, edge) require **commit + push to
  `main`** to reach production via CI.

---

## Related docs

- [`AGENTS.md`](../AGENTS.md) — editing rules + deploy summary for agents
- [`docs/NEW_SITE_CHECKLIST.md`](NEW_SITE_CHECKLIST.md) — full launch checklist including deploy QA
- [`.github/workflows/netlify-deploy.yml`](../.github/workflows/netlify-deploy.yml) — CI workflow source
