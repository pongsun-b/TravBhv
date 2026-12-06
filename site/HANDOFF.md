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
│   ├── lib/components/           Header, Footer, Logo, SectionHead,
│   │                             ModeChoiceSimulator, AccessMap, InquiryForm
│   ├── lib/data/                 all site copy and content, one file per section
│   └── routes/                   one folder per page
├── static/
│   ├── geo/                      walk-access GeoJSON layers
│   ├── media/                    poster, team photos, affiliation logo, social cards
│   └── favicon.*, site.webmanifest
├── server/inquiries.mjs          enquiry endpoint and static server
├── scripts/                      build-brand, build-assets, tokens-export, verify, check-*, report
│   └── lib/                      browser launcher and the route list for the checks
├── brand/                        the exported identity asset pack
├── reports/                      verification.json, the report, and shots/ from the checks (ignored)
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
npm run check                   # types: 0 errors and 0 warnings
npm run verify:colours          # color pairings in src/lib/tokens.css, no browser
npm run build
npm run verify:text             # dashes and final periods in build/, no browser
npm run serve &                 # serves build/ at http://localhost:4180
npm run verify:site             # scripts/verify.mjs, writes reports/verification.json
npm run verify:motion
npm run verify:rail
npm run verify:contrast
node scripts/report.mjs         # rewrites reports/performance-accessibility.md
```

What each check covers:

- `verify:site` (`scripts/verify.mjs`): axe accessibility rules, console errors, sideways overflow
  at 390, 834 and 1440 px, broken internal links, and the map, publications, simulator and contact
  form interactions. It also fails when an axe rule crashes, because a crashed rule checks nothing.
  On map pages it turns off Leaflet's tile blending during the axe pass, since that blend mode
  crashes axe's color contrast rule.
- `verify:motion` (`scripts/check-motion.mjs`): about 100 checks in both themes: the simulator's
  result strip on phones and its Copy result button, the map's Find and Reset view moves and its
  gestures, the phone header, the rail's swipe and groups, the desktop menus, the hero buttons, the
  contact form's errors and result, and at most two full-width lines on every page. Screenshots go
  to `reports/shots/motion/`.
- `verify:rail` (`scripts/check-rail.mjs`): 52 checks of the phone menu rail in both themes.
  Screenshots go to `reports/shots/rail/`.
- `verify:contrast` (`scripts/check-contrast.mjs`): every text node on every route, in both themes,
  at 1440 and 390 px, and with the menus open, the map's two views, a simulator preset, an empty
  publications search and the contact form's errors and result. Text must meet WCAG AA contrast
  and be 16 px or larger.
- `verify:colours` (`scripts/check-colours.mjs`): the token pairings in both themes, 4.5:1 for
  text and 3:1 for the panel button edge and the large numbers. It also lists the map bands against
  the map, the mode colors against the panel and the holiday route colors that are hard to tell
  apart, without failing on them.
- `verify:text` (`scripts/check-text.mjs`): em dashes, en dashes and spaced hyphens in the built
  pages, and headings, buttons, labels, legends, table headings, terms and navigation links that
  end in a period.

The browser checks take the site address as their first argument or as `SITE_URL`, and default to
`http://localhost:4180`. Through npm, pass it after `--`, as in
`npm run verify:rail -- http://localhost:4185`. An address such as
`https://<user>.github.io/TravBhv` tests a deploy under a base path. The routes are listed once, in
`scripts/lib/routes.mjs`; add a new page there. `scripts/lib/browser.mjs` starts Google Chrome when
it is installed, then Playwright's own Chromium (`npx playwright install chromium` downloads it),
then the newest Chromium in Playwright's browser folder, then Microsoft Edge, and prints which one
it used. Every check exits with code 1 when anything fails and prints each failure with what it
measured.

The same checks run on every pull request (`.github/workflows/checks.yml`): the guard, the type
check, the color pairings, the build and the text rules, then the four browser checks against
`npm run serve`. Each browser check runs even when the one before it failed. The run keeps
`verification.json`, the screenshots and the server log as a download.

Last local run, on 6 December 2026, over 19 pages. `verify:site`: **0 accessibility violation
nodes, 0 crashed accessibility rules, 0 console errors, 0 horizontal overflow at three widths, 0
broken internal links, 0 failed interaction checks**. `verify:motion`: 100 of 100 passed.
`verify:rail`: 52 of 52 passed. `verify:contrast`: 11,450 text nodes in 110 states, no contrast or
size problem, smallest text 16 px. `verify:colours`: 28 of 28 pairings passed. `verify:text`: no
problem on the 20 built pages. The recorded numbers in `reports/performance-accessibility.md`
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
