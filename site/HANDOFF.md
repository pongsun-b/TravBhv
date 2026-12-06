# TBRG - handoff

Everything produced for the TBRG identity and site restyle, where it lives, how to change it, and
how to put it live or roll it back.

Read this first, then `README.md` to run the project and `docs/brand-guidelines.md` for the identity
rules.

---

## 1. What was delivered

| # | Deliverable | Where |
| --- | --- | --- |
| 1 | Identity: mark, monogram, wordmark, two lockups, clear space, minimum sizes, correct/incorrect use | `brand/svg/`, rules in `docs/brand-guidelines.md` |
| 2 | Colour and type system with accessible pairings and licensing | `src/lib/tokens.css`, `docs/brand-guidelines.md` |
| 3 | Design tokens as a single source of truth | `src/lib/tokens.css` plus generated `design-tokens.json` |
| 4 | Restyled site: home, about, research, projects, publications, people, data, access, simulator, news, contact | `src/routes/` |
| 5 | Reusable component set | `src/lib/components/` |
| 6 | Brand and site guidelines | `docs/brand-guidelines.md` |
| 7 | Exported asset pack | `brand/svg/`, `brand/png/`, `brand/favicon/`, `brand/social/` |
| 8 | Performance and accessibility report with raw numbers | `reports/performance-accessibility.md` |
| 9 | Deployable site and rollback procedure | `build/`, section 5 below |

## 2. Project map

```text
site/
├── README.md                     run, change, deploy
├── HANDOFF.md                    this file
├── docs/brand-guidelines.md      identity rules in writing
├── design-tokens.json            generated mirror of tokens.css
├── src/
│   ├── lib/tokens.css            THE source of truth for colour, type, space, radius, motion
│   ├── lib/brand-paths.js        generated logo paths, used by the site
│   ├── lib/actions/reveal.js     scroll-entry action
│   ├── lib/components/           Header, Footer, Logo, SectionHead,
│   │                             ModeChoiceSimulator, AccessMap, InquiryForm
│   ├── lib/data/                 all site copy and content, one file per section
│   └── routes/                   one folder per page
├── static/
│   ├── geo/                      walk-access GeoJSON layers
│   ├── media/                    poster, team photos, affiliation logo, social cards
│   └── favicon.*, site.webmanifest
├── server/inquiries.mjs          enquiry endpoint and static server
├── scripts/                      build-brand, build-assets, tokens-export, verify, report
├── brand/                        the exported identity asset pack
├── reports/                      verification.json and the report
└── build/                        the deployable static site (generated)
```

## 3. Daily changes

| I want to change | Edit |
| --- | --- |
| Any colour, type size, spacing, radius, shadow or duration | `src/lib/tokens.css`, then `npm run tokens` |
| Lab name, navigation, contact details | `src/lib/data/site.js` |
| Research lines, method notes, faculty interests | `src/lib/data/research.js` |
| People, roles, emails, thesis titles, photos | `src/lib/data/people.js` |
| Publications | `src/lib/data/publications.js` |
| Featured projects and thesis lists | `src/lib/data/projects.js` |
| Dataset files, citation, data policy, access metadata | `src/lib/data/datasets.js` |
| News and notes | `src/lib/data/news.js` |
| One page's layout | that page's `src/routes/<page>/+page.svelte` |
| The simulator's parameters | `src/lib/components/ModeChoiceSimulator.svelte` (`VOT`, `WEATHER`, `specs`) |
| The logo | `scripts/build-brand.mjs`, then `npm run brand` |
| Team photos and the map poster | `static/media/` then `npm run build` |

Never edit `src/lib/brand-paths.js`, `design-tokens.json` or anything in `brand/` by hand. They are
generated; edit the script or the tokens and regenerate. `npm run brand` needs no browser: it renders
with resvg. It writes the favicons, `site.webmanifest` and the social cards in `static/` as well, so
there is nothing to copy by hand.

## 4. Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site into build/
npm run serve      # http://localhost:4180, serves build/ AND records enquiries
```

`npm run serve` is the one to use in production: it is the only mode in which the enquiry form can
store a submission.

## 5. Going live, and coming back

**Preview first.** Run `npm run build && npm run serve`, check every page, submit one test enquiry,
confirm it lands in `data/inquiries.jsonl`, then delete the test row.

**Then publish.** The build in `build/` is static. Copy it to the existing host. The enquiry
endpoint needs a long-running Node process, so either:

- run `npm run serve` behind the existing reverse proxy (simplest), or
- keep the static host and point the form at a separate small service that exposes the same
  `POST /api/inquiries` contract, or
- if neither is possible, the form degrades to an explicit error state with a mailto link and
  **does not silently lose the message**.

> **Warning: do not expose `npm run serve` to the internet yet.** `GET /api/inquiries` and
> `GET /api/inquiries.csv` have no authentication, so anyone who can reach the server can download
> every stored enquiry: names, email addresses and messages. Until those endpoints require a
> credential, keep the process on a private network or block `/api/inquiries*` for `GET` requests
> at the reverse proxy.

**Rollback.** Before publishing, take a copy of what is currently live:

```bash
cp -R /path/to/live/site /path/to/backups/site-$(date +%Y%m%d)
```

To roll back, restore that directory. For the enquiry ledger, back up `data/inquiries.jsonl` as
well; submissions received after launch only exist in that file.

On GitHub Pages there is no directory to copy: roll back by reverting the commit on `main`
(`git revert <sha>`, then push), and `.github/workflows/pages.yml` redeploys the previous state.

`https://pongsun-b.github.io/TravBhv/` serves this site. It replaced a Jekyll site, whose content
was carried over into `src/lib/data/`. The Jekyll source was removed from the repository and stays
in its git history.

## 6. Enquiry ledger

- Written to `data/inquiries.jsonl`, one JSON object per line, append-only.
- Fields: `id`, `receivedAt` (ISO 8601 UTC), `source` (the page the form was on), `name`, `email`,
  `organisation`, `enquiryType`, `enquiryTypeLabel`, `message`, `consent` (boolean), `consentText`,
  `status`, `userAgent`.
- Export: `GET /api/inquiries.csv` (opens as a download) or `GET /api/inquiries` for JSON.
- A real captured record is kept at `reports/inquiry-ledger-sample.json` as evidence. The live
  ledger was cleared after verification so production starts empty.
- `data/` is git-ignored. It must be backed up separately; it is the only place a submission exists.

## 7. Verification, and how to repeat it

```bash
npm run build
npm run serve &
node scripts/verify.mjs         # writes reports/verification.json
node scripts/report.mjs         # rewrites reports/performance-accessibility.md
```

`verify.mjs` uses Google Chrome when it is installed. Without Chrome, run
`npx playwright install chromium` once and it uses Playwright's own Chromium instead. It exits with
code 1 when any check fails, and also when an axe rule crashes, because a crashed rule checks
nothing. On map pages it turns off Leaflet's tile blending during the axe pass, since that blend
mode crashes axe's colour contrast rule.

The same suite runs on every pull request, after the guard, the type check and the build
(`.github/workflows/checks.yml`); the run keeps `verification.json` as a download.

Last local run, on 6 December 2026: 18 pages, **0 accessibility violation nodes, 0 crashed
accessibility rules, 0 console errors, 0 horizontal overflow at three widths, 0 broken internal
links, 0 failed interaction checks**. The recorded numbers in `reports/performance-accessibility.md`
come from an earlier run over 12 pages.

## 8. Assumptions made, and things to confirm

These were inferred to keep the work moving. Each is a one-line fix if the assumption is wrong.

1. **The naming was reverted to the group's own name.** The restyle had introduced "TBRG" as the
   lab's name with "Travel Behavior Research Group" as a descriptor, and recorded no expansion for
   the acronym. The group's previous site used **Travel Behavior Research Group**, short form
   **TBRG**, so that is what the site says now: wordmark, monogram (letter T), page titles, meta
   tags and repository documentation.
2. **Content was preserved, not rewritten.** Research, people, publications, projects and datasets
   carry over from the previous site. Headings on the new pages are new copy.
3. **The colours are charcoal and maroon.** The accent is maroon `#8b2332`, and `#e2707f` in the
   dark theme. To change it, edit `--accent` in `src/lib/tokens.css` and run `npm run brand`, which
   redraws the logo files and icons from the tokens.
4. **Team photographs and the walk-access poster are the lab's own assets** and are shipped locally.
   No stock imagery was introduced, and no new photography was commissioned.
5. **Simplified GeoJSON ships with the site** (about 55 m tolerance) so the map loads fast.
   Full-resolution isochrones are offered on request rather than bundled.
6. **The site is English-only**, as before.
7. **Publishing to the real domain, and any redirect work, is yours to run**: this environment has
   no access to the production host.

## 9. Known follow-ups

1. Re-measure load performance on the production host; the numbers here are localhost.
2. Spot-check Safari and Firefox by hand. Nothing depends on Chrome-only APIs, but only Chrome was
   automated.
3. The 16 px monogram still closes its counter slightly; if that matters at favicon scale, add a
   dedicated 16 px two-colour bitmap.
4. Replace the placeholder-free but thin news feed as the lab publishes more.
