# TBRG: Travel Behavior Research Group

Public website of the Travel Behavior Research Group (TBRG), Department of Civil Engineering,
Faculty of Engineering, Chulalongkorn University.

**Published site:** <https://pongsun-b.github.io/TravBhv/>

> This is a **project page**, so the site lives under the `/TravBhv/` subpath, not at the domain
> root. Every asset and link in the site is written to work under that subpath. If the repository
> is ever renamed, the URL and the subpath change with it; see
> [Publishing](#publishing-to-github-pages).

The published site is the TBRG site in **[`site/`](site/)**, a SvelteKit app that prerenders to
plain static files. It is deployed to GitHub Pages by
**[`.github/workflows/pages.yml`](.github/workflows/pages.yml)**.

---

## Publishing to GitHub Pages

The site is live. Every push to `main` rebuilds and redeploys it, so publishing a change means
merging it into `main`.

Changes reach `main` through pull requests from short-lived branches. `.github/workflows/checks.yml`
builds and checks every pull request: the repository guard, the type check, the build, and the
accessibility, link, layout and interaction checks in `site/scripts/verify.mjs`. Once the repository
owner makes this check required (Settings, Rules, Rulesets), a pull request that fails it cannot be
merged. A larger piece of work, such as a redesign, collects on its own branch through several pull
requests and reaches `main` in one final pull request. Each month Dependabot opens pull requests when
the site's npm packages or the workflows' GitHub Actions have new versions (`.github/dependabot.yml`).

The `origin` remote is `https://github.com/pongsun-b/TravBhv.git`.

Pages was configured once per repository, as follows. It only needs repeating if the repository is
recreated or the Pages source is changed:

1. Open the repository on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.

   Do *not* choose "Deploy from a branch". The site is built from source by the workflow; the
   branch does not contain finished HTML.

3. Push (or run the workflow once by hand: **Actions → Deploy site to Pages → Run workflow**).

When the run turns green, the site is at:

```text
https://pongsun-b.github.io/TravBhv/
```

The workflow does three things on every push to `main`:

| Step | What it does |
| --- | --- |
| `npm ci` + `npm run build` in `site/` | Builds the prerendered static site into `site/build/` |
| `configure-pages` | Reports the base path (`/TravBhv`) so the 404 fallback can resolve its assets |
| `upload-pages-artifact` + `deploy-pages` | Publishes `site/build/` to GitHub Pages |

### If you change the repository name

The base path is taken from `steps.pages.outputs.base_path`, so the 404 fallback is corrected
automatically. Nothing else in the site needs editing: the pages themselves use relative paths.

### Two front-end details worth knowing

- **The enquiry form does not record submissions on GitHub Pages.** A static host cannot receive
  `POST /api/inquiries`. The Pages build therefore compiles in `VITE_ENQUIRY_MODE=mailto`: the form
  validates as usual, then hands the finished enquiry to the visitor's own email app, and says so on
  the page. Nothing is silently dropped. To record enquiries in the lab ledger instead, run the site
  with `npm run serve` on a host that can run Node; see [`site/README.md`](site/README.md).
- **The 404 page is corrected for the subpath after build** by
  `site/scripts/fix-fallback-paths.mjs`, which runs as part of `npm run build`.

---

## What is in this repository

| Path | What it is |
| --- | --- |
| `site/` | **The published site.** SvelteKit source, brand assets, data files, build tooling |
| `site/src/lib/tokens.css` | Single source of truth for colour, type, spacing, radius, motion |
| `site/src/lib/data/` | All site copy: research, people, publications, projects, datasets, news, notes |
| `site/src/lib/data/notes.js` | The long-form notes in full, with their own pages under `/notes/` |
| `site/static/geo/` | Walk-access GeoJSON layers for the interactive map |
| `site/brand/` | Exported identity pack: SVG, PNG, favicon, social cards |
| `site/docs/brand-guidelines.md` | The written identity rules |
| `site/reports/` | Verified accessibility and performance results |
| `.github/workflows/pages.yml` | Builds and deploys the site to GitHub Pages |
| `.github/workflows/checks.yml` | Builds and checks every pull request |
| `.github/dependabot.yml` | Monthly update pull requests for npm packages and GitHub Actions |
| `access-data/`, `scripts/access/` | Full-resolution walk-access layers and the Python pipeline that builds them. `site/static/geo/` holds the simplified copies the map loads |

## Editing the site

Content lives in one file per section, so nothing has to be edited inside page markup:

| I want to change | Edit |
| --- | --- |
| Colours, type, spacing, radius, motion | `site/src/lib/tokens.css`, then `npm run tokens` |
| Lab name, navigation, contact details | `site/src/lib/data/site.js` |
| Research lines and method notes | `site/src/lib/data/research.js` |
| People, roles, emails, thesis titles | `site/src/lib/data/people.js` |
| Publications | `site/src/lib/data/publications.js` |
| Featured projects and thesis lists | `site/src/lib/data/projects.js` |
| Datasets, citation, data policy | `site/src/lib/data/datasets.js` |
| News and research notes | `site/src/lib/data/news.js` |
| Long-form notes | `site/src/lib/data/notes.js`, one entry per note (`body` is authored HTML), then `npm run build` |
| One page's layout | that page's `site/src/routes/<page>/+page.svelte` |

Full instructions, including how to run and verify locally, are in
**[`site/README.md`](site/README.md)** and **[`site/HANDOFF.md`](site/HANDOFF.md)**.

## Running it locally

For containerized development with Node 26 and automatic reload, see
[Local development with Docker](site/docs/docker-local-dev.md).

```bash
cd site
npm install
npm run dev        # dev server, http://localhost:5173
npm run build      # static site into site/build
npm run preview    # serve the built site, http://localhost:4173
npm run serve      # built site plus the enquiry endpoint, http://localhost:4180
```

Two checks you can run at any time:

- `npm run verify:repo` fails if an AI agent or identity file is ever tracked, or if a file the site
  needs has been left uncommitted. No dependencies, safe to run in CI.
- `node scripts/verify.mjs` is the full suite: accessibility, links, responsive overflow and form
  interaction across all 17 pages. It needs `npm run serve` running, and Google Chrome or, after
  `npx playwright install chromium`, Playwright's own Chromium.

Node 22.17 or newer; the deploy builds with Node 26. See [`site/README.md`](site/README.md) for
the verification scripts.

---

## Local assistant files are not published

Files written by the AI assistant that maintains this repository (`AGENTS.md`, `SOUL.md`,
`IDENTITY.md`, `USER.md`, `TOOLS.md`, `HEARTBEAT.md`, `MEMORY.md`, `CLAUDE.md`, tool-rule
directories such as `.agents/`, `.cursor/`, `.openclaw/`, and local scratch directories) are listed
in `.gitignore` and are deliberately **never** committed or pushed. They stay on the machine they
were written on.

## License

Site content © 2026 Travel Behavior Research Group. Code is released under the MIT License (see
[`LICENSE`](LICENSE)).
