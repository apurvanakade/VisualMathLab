# CLAUDE.md

Visual Math Lab (https://www.visualmathlab.com) is a Quarto website of interactive, browser-based visualizations of numerical methods.

- No backend, no bundler, no lint command, no build step beyond `quarto render`. JS is served as static files.
- All interactivity runs client-side: Observable JS (OJS) cells in each page, math.js and Plotly from CDNs, and the **mathviz** library (see "The mathviz library").
- This repo is the site itself: app pages, topic listings, site-only includes and chrome.
- `package.json` is dev-only: math.js for the tests. Nothing in it ships to `docs/` or affects the site's runtime. Playwright is installed globally, not a dependency; `scripts/playwright.mjs` loads it.

## Commands

| Command | What it does |
|---|---|
| `quarto render` | Renders the whole site into `docs/` (`project.output-dir`). Catches only Pandoc/parse errors, never an OJS runtime error. |
| `quarto render apps/<slug>/index.qmd` | Re-renders that page plus the listing pages that glob-discover it (its topic index, the homepage). A multi-file batch, not a single-page render. |
| `quarto preview` | Live-reload server. Renders (and re-renders on save, by mtime) only the page you navigate to: the tool for iterating on one page. |
| `npm test` | Node's test runner over every `*.test.js`. Needs `npm install` once and Quarto on PATH (`pretest` installs mathviz; network on a fresh clone). |
| `npm run verify` | Headless-browser crawl of every page (about a minute and a half). |
| `npm run verify -- apps/<slug>/index.qmd` | The crawl over the named pages only. |
| `npm run verify -- --changed` | The crawl over the pages whose folder differs from `develop` (`--base <ref>`: from another ref), plus the homepage and topic pages when an app changed. |
| `npm run verify:analytics` | Real-browser test of the consent flow. Needs `docs/` already rendered. |
| `npm run thumbs` | `scripts/shoot-thumbnails.mjs`: retakes listing-card thumbnails (each page's `image:` PNG) from the live Plotly chart; takes page paths too. |
| `QUARTO_PROJECT_RENDER_ALL=1 scripts/update-mathviz.sh` | Forces a check for a newer mathviz release now. |

- **`npm test`** runs:
  - the site's structural tests in `scripts/`: `analytics.test.js`, `fonts.test.js`, `registration.test.js`, `methods.test.js`, `mathviz-options.test.js`, `split.test.js`, `changed-pages.test.js`;
  - each method page's `apps/<slug>/method.test.js` (see Architecture).
  - The library's own tests live and run in mathviz.
- **`npm run verify`** (`scripts/verify-pages.mjs`) spawns `quarto preview`, so only changed pages re-render on a warm `docs/`.
  - One load per page, four pages at a time (`--jobs N`): clicks every button, nudges every slider, asserts zero console/page errors.
  - Two authoring checks: a `.vm-app` on every app page, and an example dropdown that opens on the first example.
  - This is what catches a broken `VM.category.fn` call site.
  - It does not assert layout (see Conventions).
  - `.claude/skills/verify/SKILL.md` describes the two-tier approach and its reasons.
- **`--changed`** counts committed, staged, unstaged and untracked files.
  - It falls back to the full site, and says why, when the diff touches:
    - something baked into every page: `_includes/`, `_chrome/`, `_quarto.yml`, the generated `_sidebar.yml`, `site.scss`, `apps/_metadata.yml`;
    - the check itself: `scripts/`, `package.json` and its lockfile, `.github/`.
  - `scripts/changed-pages.mjs` holds the rule; `scripts/changed-pages.test.js` pins it.
  - A new mathviz release is in no diff (`_extensions/` is untracked), so it never triggers the fallback; `pr-check.yml` handles that case itself (see CI).
  - It is for page-scoped changes; when it would fall back, the pull request's crawl covers it.
- **`npm run verify:analytics`** (`scripts/verify-analytics.mjs`) covers banner display, Allow/No thanks, the footer reopen link, withdrawal, Do Not Track/Global Privacy Control and embed mode. It is fast to re-run while iterating on consent copy or wiring.
- **Checking a change scoped to one page**: `quarto preview`, load that page's URL and use it.
  - Scripted: drive the same URL with a short one-off Playwright script that exercises the controls and asserts zero `console.error`/`pageerror`. The verify skill's gotchas say why `file://` won't work and what to stub.
  - For a shared file (a new mathviz release, an include), a look at one page that uses it is enough locally: CI crawls the rest.

### CI

- **`.github/workflows/pr-check.yml`** runs `npm test`, `quarto render`, the crawl and `npm run verify:analytics` on every pull request to `develop`, every push to `develop` and `workflow_dispatch`. `CONTRIBUTING.md` points contributors at the single-page `npm run verify` locally and at this check for the rest. How much it crawls:
  - A push to `develop` (every merge) or a manual run: the whole site.
  - A pull request: `npm run verify -- --changed --base HEAD^1`, so the whole site only when `--changed` falls back.
  - A pull request while the installed mathviz release is one `develop` has not passed yet: the whole site. A passing push to `develop` saves the cache entry `full-crawl-mathviz-<version>`, and a pull request crawls only its changed pages when it finds that entry.
- **`.github/workflows/publish.yml`** renders the site and publishes `docs/` to the `gh-pages` branch on every push to `main`.
  - GitHub Pages serves `gh-pages` directly (repo Settings → Pages → "Deploy from a branch", `gh-pages` `/`), so GitHub's own "pages build and deployment" run follows each publish.
  - There is no deploy workflow, and one triggered by `gh-pages` pushes would never run: pushes made with `GITHUB_TOKEN` start no workflows.
  - GitHub Pages sends no `X-Frame-Options`, so embedding needs nothing server-side.
- **Pins.** Use the same versions locally.
  - Quarto: `version:` on both workflows' setup step, so the check and the published site are rendered by the same Quarto. Bump both together.
  - Playwright: `npm install -g playwright@1.64.0` in `pr-check.yml`, so the crawl drives the same Chromium in CI as locally. Bump it together with the install hint in `scripts/playwright.mjs` and the verify skill.
- **No separate contributor "starter" repo** (this site's chrome with no apps, synced from here).
  - The full-site render is not the slow step: the publish job takes about a minute end to end, and `quarto preview` is per-page lazy afterwards.
  - GitHub can't open a pull request between unrelated repositories, so a starter-built app would still need a fork of this repo and a folder copy, on top of a second repo, a sync workflow with a PAT and a split `_quarto.yml`.
  - The slow step for a contributor is the full crawl, which `pr-check.yml` runs on GitHub.

## Source vs. generated output

| Path | Status |
|---|---|
| `*.qmd`, `_quarto.yml`, `site.scss` | Authored. The site is `.qmd` pages plus config. |
| `_includes/` | Authored, deliberately site-specific: the analytics snippet, its consent banner, the giscus comments, the chrome loader, the site-wide tag links. |
| `_chrome/` | Authored: this site's own chrome (split layout, phone notice, one-column prose width). |
| `docs/` | Generated and gitignored. Never edit it; re-render. |
| `_extensions/apurvanakade/mathviz/` | The installed mathviz release, gitignored. Never edit it: the next update overwrites it. A library change is a change to mathviz. |
| `_sidebar.yml` | Generated but committed (see "Site structure"). Never edit it. |

There is no `styles.css` and no `js/`: every stylesheet and script that isn't a single page's own or listed above lives in mathviz.

## Analytics and consent

Usage analytics only: no ads signals, no remarketing, no Google Signals.

- **`_includes/analytics.html`** is the minimal GA4 snippet (~3kB, vendored from [dariusz.wieckiewicz.org](https://dariusz.wieckiewicz.org/en/minimal-google-analytics-4-snippet/)). It talks straight to the Measurement Protocol v2 endpoint instead of loading gtag.js.
  - Its header comment lists every local deviation from upstream; keep that list accurate when re-vendoring.
  - It drops the query string from the reported page location and from the reported referrer (a same-origin referrer is the previous page's full address). A query string here is the visitor's own math input (see "URL-shareable inputs"): it doesn't belong in an analytics report and would fragment one page into hundreds of addresses.
  - It refuses to run on `localhost`/`127.0.0.1`, so previews don't pollute the GA property.
- **`_includes/consent.html`** is the consent banner plus the gate that runs the snippet.
  - **The gate**: analytics.html ships as `<script type="text/plain" data-consent="analytics">`, which no browser executes. consent.html re-creates it as a real `<script>` once the visitor allows analytics; assigning `.type` in place would not work, since a script only runs when it is inserted. Don't "fix" the `text/plain` type.
  - **Quarto's built-in `cookie-consent:` is deliberately not used.** Don't reintroduce it:
    - its copy is baked into its bundle and claims the site shows personalized content and targeted ads, with a whole "Targeting and advertising cookies" section in its preferences center;
    - there is no supported way to change those strings, and its 34-language switcher would repeat the false claim in every translation;
    - it weighs 207kB to gate a 3kB snippet.
- **Load order**: both go through `include-after-body`, analytics.html first. consent.html searches the DOM for the script analytics.html emits, and the snippet reads `document.body`/`document.title` at call time, so neither belongs in `include-in-header`.
- **No cookies at all**: the consent choice lives in `localStorage`.
- **Do Not Track and Global Privacy Control** are honoured as an answer already given, and win over the footer's "Analytics preferences" link (which reopens the banner). The snippet returns early on either signal even after consent, so the reopened banner says so and disables Allow. `privacy.qmd` states the signal wins; both test tiers assert it.
- **Embed mode**: consent.html returns early on `html.vm-embed`. That is a privacy claim: an embedded app never shows the banner and never runs analytics, even for a visitor with a stored "yes". `privacy.qmd` says so; `scripts/verify-analytics.mjs` section 7 tests it.
- **`privacy.qmd` is a factual claim about the code.** Linked from the footer, it documents exactly what is sent and what is stored. Change it in the same commit as any change to what the snippet collects, what is stored, or which hosts a page contacts.
- **Third-party requests are part of the privacy surface.**
  - `privacy.qmd`'s "Third-party resources" section names every host a page loads from: `cdn.plot.ly`, `cdn.jsdelivr.net` (math.js, Quarto's MathJax), `cdnjs.cloudflare.com` (Quarto's polyfill).
  - mathviz emits `<meta name="referrer" content="same-origin">` (`mathviz.referrer` in `_quarto.yml`) so none of them sees the page path or query string. It is an extension option, not a site include: the filter's tags land in `<head>` above `include-in-header`, so a meta emitted from an include would come after the CDN tags it exists to cover.
  - Fonts are self-hosted (see "Theme").
  - Adding a CDN script, in a site include or through a new `mathviz:` option, means adding its host to `privacy.qmd`.
- **Tests. Update both tiers when changing this wiring.**
  - Tier 1, `scripts/analytics.test.js`: structural invariants on both files, the snippet's client-side logic against a stubbed DOM, that `mathviz.referrer` is set, and that `privacy.qmd` names every third-party host (derived from the extension's Lua file).
  - Tier 2, `scripts/verify-analytics.mjs`: the gate in a real browser (a `text/plain` script only fails to execute there, not in a stub) and the rendered `<head>` order.

## Comments (giscus)

`_includes/giscus.html` (the third `include-after-body`) appends a giscus thread to every page with a `.vm-app`: a GitHub Discussion in the repo's **General** category, keyed by the page's path.

- **Placement**: on a split page, appended to `.vm-split`, so it ends the prose column; elsewhere at the end of `#quarto-document-content`.
- **It builds giscus's iframe itself; it never loads `giscus.app/client.js`** (nor Quarto's `comments: giscus`, which loads it).
  - client.js sends the full page address as the widget's `origin` and back link. The query string is the visitor's math input: it would reach giscus.app, and the first commenter's inputs would be published in the discussion.
  - The include mirrors client.js's contract instead: the widget URL parameters and the resize/sign-out/error/`setConfig` messages. giscus's own framework components implement the same contract, so it is stable.
  - The header comment says what it mirrors; recheck it against client.js if giscus changes behavior.
- Never in embed mode (it returns early on `html.vm-embed`). The frame is `loading="lazy"`.
- **Sign-in round trip**: because `origin` has no query string, a signed-out reader's `location.search` is kept in sessionStorage (`vml-giscus-return`), and a return from GitHub sign-in (`?giscus=`) reloads the page with it.
- `privacy.qmd`'s "Comments" section names `giscus.app`, `avatars.githubusercontent.com` and the storage entries.
- Tests:
  - `scripts/analytics.test.js` pins those claims;
  - `scripts/verify-pages.mjs` stubs giscus.app in the crawl (a page with no discussion yet logs 404s);
  - `scripts/verify-analytics.mjs` section 7 fails an embed page that shows the comments or requests giscus.app.

## Embed mode

Any app page loaded with `?embed=1` renders the app alone (its controls and chart) for another site's `<iframe>`. `embed.qmd` documents it for readers; the footer links to it.

- **Every app page tags its app** with `<div class="vm-app">` … `</div>`, a raw-HTML div like the `ojs-panel`/`ojs-chart-block` wrappers.
  - Inside: the controls panel, the slider bar and the main chart block. On a method page, from the first `<div class="ojs-panel">` through the `.ojs-chart-block`'s closing `</div>`.
  - Outside: the "Convergence plots"/"Iteration table" callouts, any secondary plot and the prose. They are exposition, not the app.
  - It may sit at the page's top level or under a `##` heading, never inside a callout or tabset, whose chrome would show around it.
  - `//| output: false` helper cells may sit inside or outside: hidden cells still run.
  - A page with several interactive figures gives each an `id`, unique on the page and not colliding with a heading's auto-generated slug (`apps/sperners-lemma-combinatorial-proof/index.qmd`: `triangulation`, `doors`, `boundary`). `?embed=<id>` shows that one, `?embed=1` the first.
  - `npm run verify` fails an app page with no `.vm-app`.
- **The machinery is mathviz's opt-in chrome**, switched on by `mathviz: {share: {site-url, embed-docs}}` in `_quarto.yml` (see "The mathviz library"). What a page author needs to know of it:
  - `embed.js` keeps the `embed` value across the `history.replaceState` rewrite every app does from its `committed`/`urlSyncControls` cells. That matters for a page that builds its query string from scratch (`apps/distribution-relationships/index.qmd`'s `new URLSearchParams()`); a page should still prefer starting from `location.search`.
  - `embed.js` is a synchronous `<head>` script: it puts `vm-embed` on `<html>` before `<body>` exists, so the chrome never paints. At `DOMContentLoaded` it marks the chosen block `vm-app-active`: the one whose `id` is the `embed` value, else the page's first `.vm-app`.
  - `embed.css` hides, on `html.vm-embed`: the navbar, sidebar, glass, rail, title block, footer, page navigation, share bar/dialog, and any element carrying **`data-vm-embed-hide`**. It zeroes the fixed-navbar body padding. In `#quarto-document-content` it hides everything that is neither the `.vm-app-active` block, inside it, nor one of its ancestors (a `:has()` rule, so the block may sit at any depth, such as inside a heading's `<section>`). A new element of this site's own chrome gets that attribute (the consent banner has it); a new piece of mathviz chrome goes in `embed.css`'s hide list.
  - Every chrome script returns early on `html.vm-embed`: mathviz's share and sidebar rail, this site's mobile warning and split layout, the consent banner and giscus.
- **The Share button**: mathviz's `share.js` puts one first in every `.vm-app` block, so a multi-app page gets one per block, each writing the right `embed=<id>`.
  - Its `<dialog>` offers the page's link (with and without the current inputs) and the `?embed=` `<iframe>` snippet, with a "Keep the current inputs" checkbox (it reads `location.search`, which the `committed`/`urlSyncControls` cells keep current) and a frame-height field: 900 for a Plotly chart, else the block's measured height.
  - Links point at `share.site-url`; the dialog links `embed-docs` (`embed.html`).
  - The dialog is created once, on first open, and appended to `document.body` (outside `#quarto-document-content`). `npm run verify`'s button loop closes any dialog it opens, since a modal `<dialog>` makes the rest of the page inert.
  - **Keep the snippet shape in `share.js` and `embed.qmd` in sync.** No test covers the match: mathviz's `src/chrome/share.test.js` covers only the pure builders.
- **An embed page is the same page hidden, not a separate render**: the whole page downloads and its hidden OJS cells run. Negligible at these sizes. If it ever isn't, the next step is a `{{< include >}}` split (fragment + page + embed stub per app), not a second repo.

## Architecture

Each app page, `apps/<slug>/index.qmd`, is a self-contained interactive app built from small named OJS cells. `apps/newton-method/index.qmd` is the reference wiring for everything in this section.

### Cells of a method page

Keep these cell names and shapes across method pages, and keep logic in small named cells, not one large cell.

| Cell | Role |
|---|---|
| `result` | Runs the method on the committed inputs and returns `{rows, f, ...}`; `rows` is the full iteration history. With a `method.js`, it only parses the inputs and calls the method. |
| `setup` | Derives what the plots share from `result`: the rows visible at the current step, axis ranges, a sampled curve for the function trace. |
| `mainPlot` | The primary Plotly chart. A closure over `_plotDiv`, so one DOM node is reused across re-renders (`Plotly.react` after the first `Plotly.newPlot`). That is what preserves the reader's zoom/pan when the step slider moves. |
| `iteratesPlot`, `convergencePlot` | Observable Plot charts over the entire run, in an **open** "Convergence plots" callout (`::: {.callout-note collapse="false" title="Convergence plots"}`): diagnostics worth seeing without a click. `convergencePlot` is drawn by `VM.plotting.convergencePlot` (see "The convergence plot"). |
| `iterationTable` | A DOM table from `VM.ui.renderTable`, in a **collapsed** "Iteration table" callout (`collapse="true"`): raw per-row data, on demand. |

- Flow: `Inputs.*` controls (function text, initial guess/endpoints, max iterations) → `result` → an `Inputs.range` step slider → `setup` → `mainPlot(setup)`. OJS reactivity re-runs everything downstream of a changed input.
- No per-page script block: mathviz's filter and `_includes/chrome.html` put everything in every page's `<head>` (see "The mathviz library").
- **User-entered expressions** go through `VM.expressions.makeFunction`/`VM.expressions.makeDerivative`, never math.js directly: they normalize, catch errors and return `null` on a bad expression. Invalid input makes `result` return empty `rows` (blank chart, empty table); no error message is surfaced to the reader yet.
- **Library-dependent page conventions**, described in mathviz's docs: the `vmTheme`/`chartColors` reactive pair, `VM.plotting.emptyState` for an unparseable formula, and `chartColors;` as a bare dependency line in any cell that stores a `VM.discreteMath.*Color` result.

### `method.js` and `method.test.js`

A page whose convergence plot reports an order or slope has two colocated files. Today: bisection, fixed-point, Newton, secant, numerical integration, polynomial interpolation, explicit and implicit ODE methods, and `apps/_template/`. Other pages keep their logic in the `.qmd`.

- **`method.js`**: an ES module holding the page's `examples` and the method itself, a plain function of a parsed `f` and numbers that returns `rows`.
  - It touches no DOM and no OJS and reads the library as `globalThis.VM`, so Node can run it.
  - The `.qmd` imports it in one cell (`import {examples, newton} from "./method.js"`); Quarto copies the file next to the rendered page.
- **`method.test.js`** runs every example through `method.js` and asserts the order the plot reports: a number within a stated tolerance, "exact", or no fit at all.
  - It parses each formula with the page's own `VM.expressions.*`, loaded from the installed mathviz release by `scripts/load-vm.mjs`.
  - Each expectation says why that is the right number. Where it differs from the textbook order (a corner, a multiple root, a natural spline's end condition, a method still settling at these n), the comment says so.
- **Why**: a convergence plot's key is a claim about the math.
- **Every fit that reports an order follows two rules**:
  1. drop errors at rounding level (below about `1e-12` times the size of the value);
  2. fit only the asymptotic part of the run.
- **Who fits what**:

  | Pages | Fit |
  |---|---|
  | Error-vs-n: integration, interpolation, both ODE pages | `VM.numerical.orderFromErrorsVsN(rows, reference, errorKey)`: n ≥ max/2 |
  | Successive-error: Newton, secant | `VM.numerical.orderFromSuccessiveErrors(rows, "error", "xNext")`: the trailing run of shrinking errors |
  | Slope: bisection, fixed-point, `_template` | `method.js`'s own `convergenceFit`, which decides the points the plot draws and the number its key reports: `{points, fit, slope}`, with `points` as `{n, error}` rows and `fit` a `VM.numerical.linearRegression` of log₁₀ error on n |

  - The slope pages fit the whole run: their errors fall to exactly 0 at rounding level, which they already skip. Bisection's and fixed-point's tests pin the slope at a large Max.
- An example whose order hasn't settled by its max gets a larger max, never a looser test.
- **`scripts/methods.test.js`** fails a page that reports an order without these two files, and an example that sets a field the page's `exampleFieldSelectors` doesn't list. It applies to every page with a `method.js`.
- **`apps/adaptive-integration/`** has both files but fits no order.
  - Its plots are `toleranceErrorPlot` and `costErrorPlot` (error against tolerance, error against cost), not `iteratesPlot`/`convergencePlot`: the method has no iterates, and neither is an error-per-step plot.
  - They draw one point per tolerance on the slider's range: `method.js`'s `toleranceSweep`, through its `logPoints`/`tolerancePoints`.
  - `costErrorPlot` is a `VM.plotting.convergencePlot` (two `"curve"` series from `logPoints`, the rule at the slider's ε through `marks`). `toleranceErrorPlot` is built from Plot marks: its shaded bands lie under the data, and `convergencePlot` draws extra `marks` over it.
  - Its `method.test.js` pins what they show instead of a number: every example's error within 10ε, where Max depth cuts in, and where adaptive panels beat uniform ones at equal cost.

### Theme, design tokens, and site chrome

The site's look is mathviz's optional Quarto theme. mathviz's docs cover how it is generated and layered; what this site needs:

- **Wiring**: `_quarto.yml`'s `format.html.theme.light`/`.dark` list `_extensions/apurvanakade/mathviz/theme/mathviz-light.scss`/`mathviz-dark.scss`, then this site's `site.scss`.
- **One source per color**: mathviz's `src/css/tokens.css`. The theme sets Bootstrap's variables from the `$vm-*` tokens, so Quarto's chrome (navbar, cards, callouts, tables) and the mathviz panels cannot disagree. It re-emits the tokens as runtime `--vm-*` custom properties, which charts read through `getComputedStyle`; a Sass variable doesn't survive into the page.
  - Each generated file has two layers. `scss:defaults` sets the `$vm-*` tokens (`!default`) and Bootstrap's variables from them (`$body-bg`, `$link-color`, `$border-color`, `$font-family-sans-serif`, ...). `scss:rules` re-emits the tokens on `:root` (light) or `body.quarto-dark` (dark), plus `--vm-font-sans` and `--vm-font-weight-display` (the thin titles).
  - mathviz's `build.mjs` generates both files from `src/theme/theme.scss` (see "Site extras" in mathviz's `docs/reference/internals.qmd`).
- **The theme also carries the generic Quarto chrome rules**: translucent navbar, footer, listing cards, quiet callouts, wide display math.
- **To re-theme**:
  - every mathviz site: change mathviz's `tokens.css`;
  - this site alone: set a `$vm-*` token in `site.scss`. Listed after mathviz's files, it wins and flows into both Bootstrap and `--vm-*`. It holds one today, `$vm-card-width: 16rem`, so the homepage Gallery fits three cards across the body column.
  - Setting a Bootstrap variable in `site.scss` does **not** work: the theme assigns those without `!default`. (Quarto's own layer presets `$border-color`, `$border-radius` and `$card-cap-bg` as `!default` ahead of the theme, so a `!default` there would silently lose.)
- **Colors only through `--vm-*`**, in mathviz's CSS and in page-local CSS alike: never a raw hex, never a `--bs-*` fallback chain. Page-local CSS names palette hues as `--vm-color-*` (the chart palette, declared by `mathviz.css`, not the theme). mathviz's one `rgba(0, 0, 0, …)` literal, the share dialog's scrim, is black-translucent in either theme, so it is not a palette color.
- **Fonts**: Inter (body/UI, and charts via `--vm-font-sans`) and JetBrains Mono (code), self-hosted by the extension (`mathviz: {fonts: true}`, off by default).
  - **Never load Google Fonts**: a request hands Google every visitor's IP address before consent (a GDPR problem), and `privacy.qmd` states that no font request goes to Google.
  - mathviz's `src/fonts/fonts.css` header says how to refresh the files. mathviz's `src/fonts/fonts.test.js` guards the files; `scripts/fonts.test.js` guards this site's wiring.
- **The sidebar rail** (mathviz's `sidebar-rail` option): `#quarto-sidebar` is off-canvas at every width, behind a small always-visible rail at the left edge. Click the hamburger to open, click to pin, `Escape` or click outside to close.
  - `sidebar-rail: {default: closed}`: closed at every width until the reader pins it, not mathviz's default of pinned from 992px up, because a split page's app pane fills the window.
  - The pin is kept in `localStorage` under mathviz's default key `vm-sidebar-pinned`, which `privacy.qmd` lists.
  - It assumes a Quarto sidebar with `style: floating`, and drives it with `.vm-sidebar-open`/`.vm-sidebar-pinned` on `<html>`. `#vm-sidebar-rail` is inserted at runtime, not server-rendered.
  - Deliberately **no** hover-to-preview: every accidental open rewrites the state classes (see the `onThemeChange` guard in mathviz's `chart-theme.js`), and it needs a full-height rail box, which covers the content column below 768px.
  - `grid: margin-width` is `240px`, not Quarto's 200px: the rail sizes the TOC margin from Quarto's margin-width formula, and 240px gives a 240px TOC on TOC pages.
- **Search**: `sidebar-search: true` adds a title search atop the sidebar. Quarto's full-text search stays in the navbar: Quarto allows one per page, and the sidebar is off-canvas.

### The mathviz library (installed in `_extensions/apurvanakade/mathviz/`)

Everything a second site could reuse is **mathviz**, authored in [apurvanakade/mathviz](https://github.com/apurvanakade/mathviz): the `VM.<category>.<fn>` utilities (`expressions`, `numerical`, `sampling`, `filters`, `distributions`, `plotting`, `ui`, `discreteMath`, `mcmc`), the `ojs-*`/`vm-*` design-system CSS, the `--vm-*` token defaults, the optional theme and the opt-in chrome. This site is one of several consumers and installs it the way the others do.

- **Installing**: `scripts/update-mathviz.sh` (from mathviz's `kit/`) is `_quarto.yml`'s first `pre-render` hook and `package.json`'s `pretest` (the tests load the installed bundle).
  - Before every full render it installs the **latest tagged release** (`quarto add`/`quarto update extension`). In preview it checks at most once an hour; offline it keeps the installed copy.
  - The folder is untracked: a committed copy would be modified by every render after a release, and CI installs the release anyway. So a fresh clone's first render or `npm test` needs the network.
  - A new release reaches this site on its next render with no change here; `pr-check.yml` crawls the whole site to vet it on the next pull request.
  - Cache busting is mathviz's job: the release's `mathviz.lua` `VERSION` names `site_libs/quarto-contrib/mathviz-<version>/`.
- **Wiring** in `_quarto.yml`: `filters: [mathviz]`, a `mathviz:` block, and the theme paths (see "Theme").
  - The filter emits, as html dependencies and in this order: `<meta name="referrer">`, the math.js and Plotly CDN tags, `mathviz.js` (which exposes `window.VM`) and `mathviz.css`. They land in `<head>` **above** everything in `include-in-header`.
  - Each option adds its own dependency (mathviz's `src/chrome/`, shipped in the extension's `chrome/`), with its settings passed as `<meta name="mathviz:...">` tags. Their stylesheets land after Bootstrap's CSS, so they win cascade ties.
  - Each chrome script's pure builders are on `VM.chrome.<piece>`, tested next to it in mathviz. `chrome/site.js` holds share's helpers, such as `VM.chrome.siteRelativePath`, which strips a subpath deploy (a GitHub Pages project site).

  | Option | Effect here |
  |---|---|
  | `referrer: same-origin` | The referrer meta (see "Analytics and consent"). |
  | `fonts: true` | Self-hosted fonts (see "Theme"). |
  | `sidebar-rail: {default: closed}` | The rail (see "Theme"). |
  | `sidebar-search: true` | Title search atop the sidebar. Stores nothing. |
  | `link-preview: true` | Hovering a link to another page of the site shows a card with that page's cover (`og:image`), title and opening text, fetched from the page itself on first hover. Not on navigation or a grid listing's cards; class `vm-no-preview` on a link leaves it out (the home page's "Surprise me" button has it, so the pick stays a surprise). Stores nothing. It fetches the target page from this site; for an excerpt with math on a page that has none, it also loads MathJax from the CDN `privacy.qmd` already lists. |
  | `share: {site-url: https://www.visualmathlab.com, embed-docs: embed.html}` | The Share button and, with it, embed mode (`embed: true` alone gives embed mode without the button). `site-url` repeats `website.site-url` because a Quarto filter can't see project config. |
  | `category-cloud: true` | Moves the homepage Gallery's category cloud above its cards and styles it. Set per page, under `mathviz-page:` on `index.qmd` (see Conventions, "Categories"). |
  | smooth scroll | On by default; this site doesn't set `smooth-scroll: false`. Stores nothing. |

- **A page never sets `mathviz:` in its front matter; it uses `mathviz-page:`.**
  - Quarto merges front matter into project config key by key only for keys it knows, so a page-level `mathviz:` replaces `_quarto.yml`'s whole block: the page silently loses the referrer meta (a `privacy.qmd` claim), the fonts, the sidebar rail and search, and Share.
  - mathviz's filter lays `mathviz-page:` over the project's options key by key.
  - `scripts/mathviz-options.test.js` fails any page with a top-level `mathviz:`.
- **Smooth scroll** makes a same-page link scroll instead of jumping, landing the target just below the fixed navbar (under reduced motion, Quarto shifts by the navbar's height instead).
  - So no scroll target here sets a navbar `scroll-margin-top`: it would add to either.
  - A script that scrolls to an element calls `VM.ui.scrollIntoView(el)`, never `el.scrollIntoView()`: it lands the element below the navbar in every scroll mode (`index.qmd`'s `#category=` scroll to `#gallery`).
- **This site's own chrome** is `_chrome/`, loaded by `_includes/chrome.html`.
  - `chrome.html` is `include-in-header`, so it comes after every dependency. It loads the files by root-relative URL; `project.resources` copies `_chrome/` into `docs/`.
  - `split.{js,css}`: the split layout (see "Split layout"). `split.css` also carries the `.vm-split` embed rules. `scripts/split.test.js` tests split.js's pure helpers.
  - `mobile-warning.{js,css}`: the one-time "bigger screen" notice on a phone.
  - `prose.css`: on a page with no `.vm-split` and no listing, the text blocks are capped at `--vm-prose-width` (680px) and centered in the 1000px body column, while a `.vm-app`, a figure, a chart cell and a `vm-flow` diagram keep the full column.
    - The text blocks: title, paragraphs, lists, headings, blockquotes, callouts, theorem environments, code blocks, the comments frame.
    - The rule lists them by name, so a new kind of block stays wide until it is added there.
  - `chrome.html` sets `<meta name="mathviz:split-width-key">` and `mathviz:mobile-warning-key` to the `vml-split-width` and `vml-mobile-warning-dismissed` storage keys `privacy.qmd` lists. The meta names keep the `mathviz:` spelling for compatibility.
- **The `vm-flow` flowchart classes** (the diagrams on particle-filter, recursive-filters and PPV) are mathviz's, part of `mathviz.css`.
- **What lives where**:
  - A shared function or design-system rule changes in mathviz, with its reference docs and CHANGELOG line (see that repo's CLAUDE.md), and reaches this site with the next release.
  - A function mathviz doesn't have yet, or one only this site will use, stays here: a page's colocated files for a page utility, `_chrome/` for site chrome.
  - A utility used by exactly one page stays with that page: `apps/polynomial-interpolation/method.js`'s `cubicSpline`, or `apps/distribution-relationships/relationship-graph.js` (loaded by a page-level `include-in-header`, which Quarto merges with the project-level one).
  - Propose something to mathviz only once a second *site*, not just a second page, needs it, or once it is generic enough that one plausibly would.
  - What no other site would share stays here for good: the analytics snippet, consent banner and giscus comments, `privacy.qmd`, and each page's colocated files.

### Site structure: `apps/` and `topics/`

The site is exactly one level deep: no topic folder holding its own pages, no subtopic level.

- **`apps/<slug>/index.qmd`**: every interactive app and expository page, all siblings.
- **`topics/<topic>/index.qmd`**: one listing page per topic. Today: Math Art, Sperner's Lemma, Probability, Root Finding, Interpolation & Integration, Differential Equations, Model Fitting.
  - Each is a `listing:` over the glob `../../apps/*/index.qmd`, filtered by `include: {topic: "<this page's title>"}`, `sort: "order"`.
  - Its own `order:` is its position in the sidebar.
  - A subtopic is a `## ` section inside the topic page (Bayes' theorem and recursive filters in `topics/probability/index.qmd`).
- **Registration is front matter only**: an app's `topic:` (equal to a topic page's `title:` exactly) and `order:` place it in its topic listing, the sidebar, `page-navigation` prev/next and the homepage's Gallery and "Surprise me" button.
- **Broad areas** (Computational Math, Discrete Math, Data Science, Probability) exist only as `categories:` tags on app pages. There is no page or folder for an area.
- **The sidebar is generated.** `scripts/build-sidebar.mjs`, `_quarto.yml`'s second `pre-render` hook, writes `_sidebar.yml` (loaded through `metadata-files:`): one section per topic page in the topic pages' `order:`, holding that topic's apps in their `order:`.
  - A sidebar glob can't do this: `apps/*/index.qmd` can't be filtered by topic in a sidebar `contents:`.
  - **Never edit `_sidebar.yml`**; change front matter.
  - The script fails the render when an app's `topic:` names no topic page's `title:`; a typo would otherwise drop the page from every list silently.
  - It rewrites the file only when it changes, because preview re-renders every page when a metadata file changes. So adding a page or changing a `topic:`/`order:` costs one full re-render in preview.
  - The file is committed so a single-page render has it; `scripts/registration.test.js` fails when the committed copy is stale.
- **The homepage's "Surprise me" button** (in the hero) links to a random app, re-picked on every visit. It reads its apps from a second, hidden listing on `index.qmd` (`id: random-apps`, the same `/apps/*/index.qmd` glob as the Gallery) whose template, `random-apps.ejs`, writes their slugs out as JSON. It doesn't read the Gallery's DOM, which List.js paginates after load.
- **`apps/_metadata.yml`** gives every app `author: Apurva Nakade`. A page by someone else sets `author:` itself, which replaces the default instead of adding to it.
- **Breadcrumbs** (`bread-crumbs: true` in `_quarto.yml`): every app page shows `<Topic> > <Page>` above its title, the link up one level.
  - A crumb is a sidebar section, and `_sidebar.yml` writes each section as its topic page (`section: topics/<topic>/index.qmd`), so the crumb links there; an href-less `section:` would take the href of its first child and mislink.
  - Quarto draws the crumbs above the title only when there are two or more, so a topic page (a section's own href, one crumb) and a page outside the sidebar have none there.
  - Below 992px it draws them in its secondary bar under the navbar instead, and mathviz's sidebar rail (v1.22.1+) hides that bar when it holds a single crumb, so those pages have none there either.
  - Embed mode hides both (mathviz's `embed.css`).
- **`project.render: ["*.qmd", "**/*.qmd"]`** is an explicit allowlist: without it Quarto also compiles `CLAUDE.md`/`CONTRIBUTING.md`/`README.md` into site pages.

### URL-shareable inputs and example presets

Most computational-math pages make their state shareable through the query string, paired with a "Try an example" dropdown near the top controls. References: `apps/newton-method/index.qmd`, and `apps/numerical-integration/index.qmd` for always-live controls.

- **Every input on the page is wired into the URL whenever possible**, read on load and written back:
  - **Read**: each input cell takes its default from `new URLSearchParams(window.location.search)` inline, falling back to a hardcoded default (`params.get("f") ?? "x^2"`). An always-live control gets an `initial<X>` helper cell that parses it (`initialN`/`initialMax`/`initialMethods`).
  - **Write, commit-gated fields**: the `committed` cell, the one that feeds `result`, snapshots the field values only when Plot/Regenerate fires and writes them with `history.replaceState(null, "", ...)`, so the address bar is always a reproducible link to the current run. It reads the stable `viewof x` DOM views, not the reactive `x` values, so it doesn't rerun on every keystroke.
  - **Write, always-live controls** (step counts, method checkboxes): a `urlSyncControls` cell keeps them in the URL reactively.
  - A checkbox group gets a slug↔label `Map` pair (`methodSlugToLabel`/`methodLabelToSlug`), so the URL carries short stable slugs, not the labels.
- **Examples**: an `examples` array `[{title, params}, ...]` (in `method.js` when the page has one) and a `viewof exampleSelect`: `Inputs.select([null, ...examples], {label: "Try an example", format: e => e ? e.title : "Custom inputs", value: null})`.
  - **The dropdown always names the example the fields hold.** A `syncExampleFromFields` cell reads every example field's value and calls `VM.ui.syncExampleSelect(viewof exampleSelect, examples, exampleFieldSelectors)`, which selects the match without dispatching an event.
  - The leading `null` ("Custom inputs") shows only when no example matches (a shared link with its own inputs, a field the reader edited). It is disabled and hidden in the list. There is no "Pick an example…" placeholder.
  - **A page's defaults equal its first example** (reorder, don't diverge). `npm run verify` fails a page that opens on any other example or on "Custom inputs".
  - **Applying**: an `applyExampleFromSelect` cell attaches a one-time native `"change"` listener to `(viewof exampleSelect).querySelector("select")`. It reads `(viewof exampleSelect).value` and calls `VM.ui.applyExampleParams(exampleFieldSelectors, example.params, viewof plotTrigger)`, which sets each field's view and clicks Plot/Regenerate in place: no navigation, no reload, no scroll jump.
  - **`params` is a contract**: every key it sets must appear in `exampleFieldSelectors`, or the example silently doesn't do what it claims (`scripts/methods.test.js` checks pages with a `method.js`).
  - No bottom example gallery, and no hand-written `<a href="?...">` grids: the dropdown is the way to load presets.
  - Prose may link to one example by its query string (`apps/particle-filter-tracking/index.qmd`'s "Example 1"). The link reloads the page, so its query string must match the example's `params` exactly; update both together.
- **Two traps** (mathviz's `src/js/ui/apply-example.js` comments explain them in full):
  - **`exampleFieldSelectors` values are `data-example-field` CSS selector strings**, tagged onto each `viewof` cell's element, never `viewof` references.
    - When a field's bounds depend on another field (a step slider capped by "max"), OJS recreates its `viewof` cell whenever the upstream field changes. A cell that references such a view by name is reactive on it, and applying an example changes the upstream field, so a direct reference re-triggers itself in an unbounded loop.
    - List an upstream field ("max") before any field that depends on it ("n") in `params`. `applyExampleParams` applies them in object order with a 100ms yield after each (OJS's reactive updates settle in ~40ms, not one tick), so a recreated view exists before its field is applied.
  - **The dropdown's trigger is a plain DOM listener attached once** (the `enterToPlot` pattern), never an OJS cell reactive on `exampleSelect`'s value. A native `<select>` fires both `input` and `change` per pick, so a reactive cell runs twice and the two calls race, corrupting field values.

### Split layout: the app beside the text

App-first pages show the app in a pane on the right, fixed under the navbar down to the bottom of the window, while the prose scrolls in a column on the left. It is this site's own chrome (`_chrome/split.{css,js}`).

- **Opting in**: wrap everything after the page's copyright comment in `::::::::: {.vm-split}` … `:::::::::`, around its `<div class="vm-app">`. Nothing else is per-page: no include, no front matter.
- **Which pages**: every app page except the one-column articles: the four Sperner's Lemma pages (several figures each), `apps/positive-predictive-value/index.qmd` (prose, then the app, then more `##` sections) and `apps/cats-on-ladders/index.qmd`. A new method page gets it from `apps/_template/index.qmd`. An expository page decides per page; ask the owner.
- **What it does**:
  - From 992px up the pane is about half the window; the title, prose, page navigation and footer share the rest. Its charts (`.plotly-box-large`) share whatever height the controls leave; an app with no Plotly chart is centered in it.
  - Past `--vm-split-max` (112rem) the pane stops at its 64rem cap, and the text and pane stay together as one centered block with equal `--vm-split-gutter` gutters. split.css's `@media (min-width: 112rem)` rule, paired with that value, gives the pane a right border. split.js reads the gutter back off the pane's position, so the divider's drag and clamp work inside the block.
  - The divider drags (down to a 480px pane), moves with the arrow keys, resets on double-click and is remembered under `vml-split-width`.
  - Below 992px the page is one column in source order.
  - `?embed=` shows the app alone, as on any other page.
- **Only a `.vm-app` that is a direct child of `.vm-split` goes in the pane.** A second app wrapped in a plain `<div>` stays in the text column, after the prose that introduces it (`apps/polynomial-interpolation/index.qmd`'s `#basis`).
  - A chart there is under 600px wide, where mathviz hides a floating legend (as on a phone), so give it none: that page's basis chart follows the main chart's legend.
  - `apps/distribution-relationships/index.qmd`: the pane holds only the relationship graph. The selection's formula, density chart and sliders are a second `.vm-app` (`id="details"`) in the text column, whose chart keys with `VM.ui.staticKey`. `?embed=1` shows the graph alone; `?embed=details&sel=<node|edge>:<id>` shows one selection's formula and chart.
- **Two charts side by side: `.vm-split-wide`** (`::::::::: {.vm-split .vm-split-wide}`, `apps/regression-loss-surface/index.qmd`).
  - The pane's default is 64vw capped at 80rem (against 56vw and 64rem), and `--vm-split-max` moves out to 128rem so the text keeps its column.
  - The divider behaves the same.
  - Don't override `--vm-split-app-w` in a page's own `<style>`.
- **Authoring rules on a split page**:
  - **No TOC** (see Conventions): the right-hand rail breaks the layout.
  - **Sliders go above their chart**: in a pane fitted to the window, a control under the chart is the first thing pushed out of view.
  - **Prose doesn't say where the app is.** "The app below" and "the chart above" are wrong beside the text and wrong again on a phone. Say "the app", "the chart", "in the example shown".
  - **What comes before the app** is what a phone reader sees first, since the page stacks in source order below 992px. Desktop is unaffected.
    - A method page puts nothing there: its app is self-explanatory and the formulas read best after it.
    - A page whose app needs framing opens with a short intro, a few paragraphs at most: a definition the app's readout depends on (`apps/barycentric-coordinates/index.qmd`), the setup and a question to watch for (`apps/particle-filter-tracking/index.qmd`), or a puzzle to answer before seeing the app (`apps/spirographs/index.qmd`).
  - **Order after the app**: the explanation right after the `vm-app` block (it is what a reader reads beside the app), then the "Convergence plots"/table callouts, then `## References` if any.
- **Locked-axis charts need nothing.** A chart with `scaleanchor` (`apps/spirographs/index.qmd`, `apps/particle-filter-tracking/index.qmd`) passes its ranges and a `uirevision`; mathviz's Plotly patch and `VM.plotting.autoResize` keep the reader's view on resize (`VM.plotting.trackView`/`fitView`). No per-page resize observers or range copying.
- **Tall controls overflow**: a pane too short for its controls scrolls.
  - At 1280×720, recursive-filters overflows by 65px, and particle-filter by 168px with the pane dragged to its 480px minimum. All of it is before the first scroll, which slides the navbar away and gives the pane 66px more.
  - No one-row slider bar for recursive-filters: the 94px number boxes leave 0–93px tracks.

### Chart controls: floating legend, attached slider bar

A uniform layout convention, not a per-page choice.

- **What goes with the chart**: every always-live control (no Plot/Regenerate button gating it) whose only job is to change what the chart currently shows. That is a trace-visibility legend, a step/iteration scrubber, a model parameter such as `n` or a filter's α/R/Q.
- **What stays in the controls panel**: commit-gated text fields (function, endpoints, initial conditions), the always-live "Max"/"Max steps"/"Max depth" field that bounds the chart's slider, the example dropdown, the Plot/Regenerate button, and any button-triggered action (`apps/l1-vs-l2-regression/index.qmd`'s "Regenerate points").

#### The chart block

Everything below sits inside one wrapper, `<div class="ojs-chart-block">` (mathviz's `chart-block.css`), around the `mainPlot` cell.

- **Why one wrapper**: mathviz's fullscreen modebar button fullscreens this wrapper, not the bare Plotly div, so the legend, sliders and readouts stay visible in fullscreen. A slider bar that was merely the wrapper's sibling would vanish in fullscreen.
- **Visual order is set by mathviz with flexbox `order`**, whatever the markup order: slider bar, legend, chart, readouts. Reading order on the page is therefore panel, sliders, chart.
- **Hidden cells stay out of rows and grids.** A `//| output: false` cell still emits a real zero-size `.cell` node. Inside an `.ojs-row`/`.ojs-grid` it takes a track and breaks the row's first/last sizing.
  - Declare a slider's helper cell (a `maxN`/`tolerance`/`maxSteps` parser) just above where `.ojs-chart-block` opens.
  - `exampleFieldSelectors`, `applyExampleFromSelect` and the like sit outside both the panel's row and its grid.
- **mathviz traps to preserve** when changing these rules there:
  - The legend's zero-height cell is the legend's containing block, ordered between the bar and the chart, which pins the legend to the chart's top-left corner with no JS. That cell must not have `.cell-output-display`'s `overflow: auto`, or the legend is clipped to nothing.
  - In fullscreen the wrapper is a flex column and the chart letterboxes against the remaining box in container-query units (`100cqh`/`100cqw`). `100vh`/`100vw` would overstate the height by the bar's own and stretch the chart.
  - `.ojs-row > div:first-of-type`/`:last-of-type` (`panel.css`) must stay `-of-type`. As `:first-child`/`:last-child`, any inserted non-div sibling stops it matching: that reads "a div that is also the first child", not "the first div".
  - The legend's drag grip is `position: absolute`, so it takes no `.ojs-grid` track.

#### The legend

`viewof <name> = VM.ui.legendOverlay(...)`, a direct sibling of the `mainPlot` cell inside the block. It floats over the plot, top-left.

- **It floats because it is small, hugs a corner and is draggable**, so the reader can move the one thing it covers.
  - mathviz's `ui/draggable-overlay.js` gives every `.ojs-legend-overlay` in an `.ojs-chart-block` a grip (shown on hover at its right edge), clamped to the chart, remembered per page in `localStorage`; double-click or `Home` resets.
  - A new page needs no wiring. Don't hand-position the legend to dodge a curve.
- To start it top-right, below the Plotly modebar, pass `{corner: "top-right"}` (`apps/hypothesis-testing/index.qmd`); don't override its position in page CSS.
- **It replaces Plotly's legend.** Every trace `mainPlot` pushes carries `showlegend: false`; otherwise Plotly auto-shows its own legend, in its default style, for two or more traces.
- **Fixed trace set**, copied verbatim across pages:
  - a `traceOptions` cell listing the labels in display order;
  - a `traceColors` `Map` from label to the exact color `mainPlot` draws that trace in, so the swatches double as a color key;
  - one `show<Trace> = traces.includes("<label>")` `//| output: false` cell per trace;
  - `mainPlot(setup, ...show<Trace>)` gating each `data.push` on its flag. A hidden trace is never pushed, not pushed with `visible: false`.
- **Trace set decided at runtime** (a selection changes which series are drawn): derive the `[{label, color}]` array in a cell, pass it to `legendOverlay`, and have the plot cell skip any series whose label isn't in the view's value. Same contract, computed.
  - **Keep the labels stable.** A label carrying a parameter value rebuilds the legend on every slider move, which flickers and silently discards what the reader toggled off. Put the values in the trace's Plotly `name`, which shows only on hover.
  - Hide an empty panel with `:not(:has(.ojs-legend-item))`, not `:empty`: the drag grip is a child, so `:empty` never matches.

#### The slider bar

`<div class="ojs-chart-controls">` (mathviz's `legend-controls.css`), a further sibling inside the block. It sits in normal flow directly above the chart, spanning its width, in `.ojs-panel`'s solid `--vm-surface` chrome.

- **It does not float**: a full-width bar across the bottom of a plot would permanently cover the region a reader scrubbing a step slider is watching. Reserving the space costs only the bar's height, which `.plotly-box-large`'s 72vh allows for. It covers nothing, so it is deliberately outside the drag module's selector; that module is the only thing that writes `transform` on these panels.
- **It is above the chart** because every other control, the whole `.ojs-panel`, is above it.
- **The bar holds sliders and nothing else.**
  - One exception: a small always-live control whose only job is to change what the chart shows may sit at the bar's right end, as the `.ojs-row`'s last div (the PPV page's Shuffled/Sorted radio, the Sperner apps' "Regenerate colors" button). A controls panel holding only that button would be silly.
  - A text field never does. The "Max" field that bounds a slider lives in the controls panel's grid.
  - **No `.ojs-row`/`.ojs-grid` group anywhere mixes a range slider with a text box.** That is what leaves room for the play button at the left of each track.
- **Play button**: mathviz's `slider-play.js` enhances every slider automatically. No per-page wiring and no "Play step"/speed field: it derives the speed from the slider's range, and the reader picks a multiplier from the button's popover.
- **Markup by count**:
  - one slider: `<div class="ojs-chart-controls">`, no layout primitive;
  - a slider plus the right-end control above: `<div class="ojs-chart-controls ojs-row">`;
  - several: `<div class="ojs-chart-controls ojs-grid">` (`apps/recursive-filters-1d/index.qmd`'s four filter parameters). It auto-wraps into rows on narrow viewports and stacks each label above its track, since one auto-fit track is too narrow for label, track, readout and play button side by side.
- **Controls built dynamically in one cell**: Quarto's output wrappers then sit between the bar's grid and the sliders, so the grid sees one child and stacks them in a column.
  - Make that cell's own container the grid (`display: grid`, the same `auto-fit` track), as `apps/distribution-relationships/index.qmd` does.
  - Don't collapse the wrappers with `display: contents`: their class names (`.cell-output-display`, `.ojs-in-a-box-waiting-for-module-import`) are generated markup no page should depend on.
  - Keep `.ojs-grid` on the controls div so mathviz's label-above-track rule (`panel.css`), which matches forms at any depth, still applies.
- `data-example-field` tagging works for a field in the bar exactly as in the panel: `document.querySelector` finds it wherever it sits.
- **Moving a slider must never rescale the chart's axes**: the ranges come from something the slider can't change. Which fixed scale a slider gets is the page owner's decision; ask when adding or changing an always-live slider.

#### Readouts

**Below the chart, never above it.** The `VM.ui.statRow` cell is a further sibling inside `.ojs-chart-block`, written after the chart cell and the bar (`apps/newton-method/index.qmd`'s `stats` cell), so mathviz draws it under the chart and it stays visible in fullscreen. Never in the controls panel, between the panel and the block, or after the block closes.

#### SVG charts

A page that draws its own SVG has no Plotly modebar. mathviz's `svg-modebar.js` supplies the fullscreen button.

- An Observable Plot SVG gets it automatically; a hand-built `<svg>` opts in with `ojs-svg-block` on the wrapper: `<div class="ojs-chart-block ojs-svg-block">`, holding the `.ojs-chart-controls` bar and the drawing cell. Every Sperner's Lemma app and `apps/positive-predictive-value/index.qmd` carry the class.
- Nothing else is page-specific: no button cell, no page-local CSS, no aspect ratio to record.
- Two captioned plots side by side in one cell (`apps/sperners-lemma-geometric-proof/index.qmd`) are wrapped in mathviz's `vm-figure-row`, which keeps the pair a row on the page and in fullscreen.
- **A floating element a page appends to `<body>`** (the PPV page's hover tooltip) must be reparented into `document.fullscreenElement` while fullscreen is active. The Fullscreen API paints only the fullscreened subtree on top; a body child sits under it whatever its z-index.

#### The controls panel: two rows

- **Row one** is a `.ojs-row` of exactly two cells: the formula field and the Plot button.
  - `.ojs-row`'s rules arrange them: `:first-of-type { flex: 1 1 200px }` grows the formula's cell, `:last-of-type { flex: 0 0 auto }` keeps the button at its natural size, flush right and bottom-aligned. The button carries no `.ojs-end`.
  - mathviz's `panel.css` makes an expression field inside a `.ojs-row` drop its 20em default for `width: 100%`. Without that, dead panel sits between the field and the button. `resize: horizontal` survives.
- **Row two** is a `.ojs-grid` of everything else, auto-fitted into columns: the scalar fields, the Max field (always-live, URL-wired and example-settable like every other input) and the example dropdown.
- That is the whole panel, 124px of it. No field gets a block row to itself.

### Tabbed controls: don't

`::: {.panel-tabset}` is used nowhere on the site.

- A second control group is almost always sliders that belong with the chart, or legend toggles. Check that first and use the chart-controls pattern.
- A page whose controls are one group stays one plain `ojs-panel`; no single-tab tabset for consistency.
- If a page ever needs real tabs, wire them to a `tab` URL query param like every other input, matched by visible label text, not by Quarto's auto-generated `tabset-1-1` IDs.

### The convergence plot

Every convergence plot is one call, `VM.plotting.convergencePlot(Plot, {series, x, y, marks, width: 340, marginRight: 20})` (mathviz's [reference](https://apurvanakade.github.io/mathviz/docs/reference/plotting.html#convergencePlot)): the error on a log axis, each series' fitted line, and a key under the chart that names what the fit reports. A page builds none of that from Plot marks, and adds no `Plot.legend`.

- **Axes are real log axes**, ticked at powers of ten, so a label names the quantity (`|error|`, `n`, `|eₙ|`), never its `log₁₀`.
- **Series**: `kind: "scatter"` with the `fit`. The key's label is the reported number (`order ≈ 2.00`, `slope ≈ -0.30`, `<method>: exact (error at rounding level)`); a series with no label has no key entry.

  | Pages | `x` | Series data |
  |---|---|---|
  | Error-vs-n | `{label: "n"}` | `logPoints: points, fit` from `orderFromErrorsVsN` |
  | Successive-error | `{label: "\|eₙ\|"}` | `logPoints: points, fit` from `orderFromSuccessiveErrors` |
  | Slope | `{type: "linear", label: "n"}` | `points, fit` from `convergenceFit` |

- **Colors**: each series in the color the main chart draws that method in (`chartColors.*`, the page's `methodColors`). The fitted line takes the series' color; a page with a single series sets `fitColor: chartColors.accent2`, so the line stands off its dots.
- **The fitted line** is solid over the points it was fitted on and dashed where it is extended to the series' other points (the error-vs-n pages fit only n ≥ max/2).
- **Size**: `width: 340`, the default height of 300 (the size of `iteratesPlot` beside it) and `marginRight: 20`: the default right margin leaves room for reference-slope labels, which these plots don't have.
- **Something the series can't show** goes through `marks`, in data coordinates. Bisection's exact-root star does: `convergencePlot` fits the y axis to the series' points alone, so that page passes a `y.domain` that also holds the star.

### Adding a new method page (Root Finding, Interpolation & Integration, Differential Equations, or any other computational-math topic)

1. `cp -r apps/_template apps/<slug>`, or copy a finished page.
   - `_template` is a working fixed-point-iteration starter with every shared cell and a `TODO` at each thing to change. Quarto ignores the underscore-prefixed folder, so it is never rendered or listed.
2. Adapt:
   - `method.js`: examples, method, convergence fit;
   - `method.test.js`: what each example's convergence plot should report, and why (`npm test` runs it);
   - the `result`, `setup`, `mainPlot`, `iteratesPlot`, `convergencePlot` and `iterationTable` cells.
3. Keep the `<div class="vm-app">` wrapper (see "Embed mode") and the `::::::::: {.vm-split}` wrapper (see "Split layout"), unless the owner wants the page as one column.
4. Front matter:
   - `topic:` equal to a topic page's `title:` exactly (a new topic: see the next section);
   - `order:` one higher than the topic's current last app;
   - `categories:` from the fixed vocabulary (see Conventions), including `Computational Math`;
   - `description:`: a short plain-text imperative phrase ending in a period, like `"Find a root by following tangent lines down to the x-axis."` No math markup: it is excerpted verbatim onto the listing card. Without one, Quarto falls back to the page's first prose paragraph, which on these pages is the trailing explanation, not a summary.
   - `image:`: the listing-card thumbnail. `npm run thumbs` shoots it from a Plotly chart (`.plotly-box-large`) only; a page built on an SVG/DOM visual (the Sperner's Lemma pages, butcher-tableau) needs one made by hand.

### Adding a new expository/proof page (Sperner's Lemma, or any future non-computational-math topic)

An expository page lives in `apps/` like any other and takes the same front matter, with these differences:

- `categories:` includes its area tag (e.g. `Discrete Math`).
- `order:` is the reading order within the topic. These pages are proof steps, not independent methods, so it matters more.
- Not every page needs interactivity: `apps/barycentric-coordinates/index.qmd` and the proof pages mix substantial static exposition with one or two `{ojs}` apps. Whatever the mix, wrap each interactive figure in a top-level `<div class="vm-app">`, with an `id` when there is more than one (see "Embed mode").
- **A brand-new topic** also needs:
  1. `topics/<topic>/index.qmd`: copy `topics/math-art/index.qmd`'s front matter, set `include: {topic: ...}` to the new page's `title:` and `order:` to its sidebar position, renumbering the topics after it;
  2. a homepage tile in `index.qmd`'s "Browse by topic" section.
  - The sidebar section follows from the topic page itself.

## Math exposition conventions

For proof/exposition pages.

- **Crossref-labeled theorem/definition blocks**: `::: {#thm-name}` … `:::` (also `#def-`, `#cor-`, and `#cnj-` for conjectures/claims still to prove), referenced from any page as `@thm-name`. Quarto resolves these to numbered links ("Theorem 1"). Pick a short, descriptive slug (`#thm-sperner-local`, not `#thm-1`): it is also the anchor.
- **Scaffolded exercises**: a `::: {.callout-tip title="Exercise"}` with the claim to prove and numbered sub-steps, optionally followed by `::: {.callout-note collapse="true" title="Hint for step N"}` / `title="Solution sketch"` callouts the reader clicks to reveal. Example: `apps/sperners-lemma-combinatorial-proof/index.qmd`.
  - Reference a labeled claim (`@cnj-name`) instead of restating it.
  - Never put a crossref inside a callout's `title="..."`: Quarto resolves crossrefs only in rendered body content, so it leaks through unprocessed. Put it in the callout body.
- **Color words in prose**: when a sentence names a color the diagram draws ("the red vertex", "RGB triangles"), tint the word with `<span class="vm-swatch vm-swatch-alt">red</span>` (mathviz's `swatch.css`).
  - One modifier per palette token: `-fn`/`-alt`/`-ok`/`-muted`/`-ink`/`-warn`/`-accent2`/`-accent3`. It is named for the token, so the swatch is the hue of the dot or fill it describes, in both themes.
  - `-accent` is the UI accent, not a chart color: a blue *vertex* is `-fn`, the token `vertexColor('blue')` reads.
  - Never an inline `style="background-color:red"`: a CSS named color is not the site's red and doesn't flip with the theme.
  - A shade the modifiers don't cover (the geometric proof's light/dark orientation hatches) gets its own class in the page-local `<style>`, on top of `.vm-swatch`, still in `--vm-*` terms.
- **Plot figures are diagrams, not graphs**:
  - a triangulation gets `axis: null` on both scales and `grid: false`, through `VM.plotting.plotOptions` (which otherwise turns the grid on);
  - its height is computed from the width so a unit-wide equilateral triangle is drawn to scale: Plot stretches `y` to whatever height it is given;
  - strokes are `chartColors.ink` and a hollow marker's fill is `chartColors.halo`, never `"black"`/`"white"`.
- **References**: a `## References` section near the end, plain Markdown citations with inline links (author, title, venue, year, URL). Example: `apps/sperners-lemma-geometric-proof/index.qmd`. There is no BibTeX/CSL setup.
  - **Cite only sources the app itself directly rests on**: the paper that introduced the method or result the page computes or proves, or the source of a specific variant it implements. Never general background (a textbook, survey or Wikipedia article that isn't the source of something the app does). A page is an app, not an article.
  - Each entry is the citation and its link only, with no annotation saying why it is cited.
- **Apps in an expository page follow the same shared-library and palette conventions** as any other page (`VM.discreteMath.*` for triangle/edge coloring, etc.).

## Conventions

- **TOC is off site-wide** (`toc: false` in `_quarto.yml`): most app pages have no `##` headings (the app is the page) and listing pages have none, so a default TOC is an empty rail.
  - A page with real `##` sections may set `toc: true`: `privacy.qmd` and the one-column essay pages do (`cats-on-ladders`, `positive-predictive-value`, `sperners-lemma-geometric-proof`, `sperners-lemma-combinatorial-proof`, `sperners-lemma-homological-proof`).
  - A page with one section (`sperners-lemma-statement`) doesn't: a one-entry rail is noise.
  - **A split-layout page never gets a TOC**; an essay that wants one stays one column.
  - Don't add `toc: false` anywhere; it is the default.
- **Categories are a fixed vocabulary.**
  - Areas: `Computational Math`, `Discrete Math`, `Data Science`, `Probability`.
  - Kinds of page: `Math Art`, `Visual Proof`.
  - Ideas: `Convergence` (a Computational Math page whose app plots how the error falls), `Filtering`, `Bayes' Theorem`, `Geometry`, `Combinatorics`.
  - Every page takes its area (or `Math Art`) plus whichever ideas it is about. An idea a page only uses (the secant line as an interpolant) is not its tag; a page with no fitting idea has its area alone.
  - **Don't invent a tag for one page.** A new idea tag needs at least two pages, and must not restate one topic: a tag that names a topic or covers its whole scope duplicates its "Browse by topic" tile. So no `Regression` for Model Fitting, no `Integration`/`Interpolation` for Interpolation & Integration, no topic name such as Root Finding.
  - An idea that recurs on some of one topic's pages is fine (`Filtering` and `Bayes' Theorem` within Probability, `Combinatorics` within Sperner's Lemma). The areas and `Math Art` are exempt: every page has one, and most cover a single topic.
  - Specific terms (a method's name, a convergence order) belong in `description:` and the prose.
- **Where categories show**:
  - **The homepage Gallery's cloud** (`categories: cloud` on `index.qmd`'s `latest-listing`): clicking a word filters the Gallery in place via `#category=`, and `index.qmd` scrolls to the Gallery when it opens with that hash.
    - mathviz's `category-cloud` chrome moves the cloud out of the right margin (too narrow on this layout, hidden on a phone) into a row above the cards (`.vm-category-cloud`), with an "All" entry (`.category--all`, `.active` while nothing is filtered) that clears the filter. It also syncs the filter with Back/Forward and scrolls the cloud back into view when a pick, such as a card's tag far down, leaves it above the window.
    - The same chrome styles it (this site adds no CSS of its own): grey words with no box, sized by page count (0.85–1.3em), the hovered and selected ones in the accent color.
  - **Topic pages have no cloud**: with two to six apps, Quarto sizes their few tags at up to 2.5x body text.
  - **Listing cards** (`categories` in each listing's `fields:`) and **under each page's title** (Quarto's default `title-block-categories`).
  - **Every tag outside the homepage opens the homepage Gallery filtered to it.** `_includes/category-links.html` (site-wide) catches the click. Otherwise Quarto filters a topic page's own cards, which has nothing to clear the filter with (reload and Back keep it, re-applied from the hash), or links a title's tags to whichever listing the reader came from (it checks `document.referrer`).
- **Copyright header**: every new code/content file begins with the copyright/license header for its file type (see `CONTRIBUTING.md`). Authorship is per file and per contributor; add your name to `Authors:` for significant additions.
- **Ask the owner before building any page-local feature**: a control, interaction or widget a page builds for itself instead of using mathviz or a pattern other pages use. Use the existing pattern by default. If none fits, describe what you'd build and why, then wait for a yes. (Pages step with a slider and mathviz's play button, which stays visible in fullscreen, not page-local Step/Run buttons.)
- **CSS used by exactly one page stays with that page**, in a `<style>` block in its `.qmd` or a `.css` file in its folder. `apps/distribution-relationships/index.qmd` is the reference: its whole `.ojs-graph-*` block lives in the page.
  - That covers any rule targeting markup only one page emits (a bespoke SVG diagram, a one-off widget). Deleting the page deletes its styles, leaving no orphaned rules.
  - Promote a block into mathviz (`src/css/` for design system, `src/theme/` or `src/chrome/` for chrome) only once a second page needs it.
  - Page-local CSS still uses only `--vm-*` colors (see "Theme"), so it re-themes with the site.
- **Reuse mathviz's design-system classes**, never ad hoc per-page styling: `ojs-panel`, `ojs-row`, `ojs-grid`, `ojs-fill`, `ojs-auto`, `ojs-table-container`, `ojs-table-toolbar`, `plotly-box-large`.
  - `ojs-panel` is chrome only; `ojs-row`/`ojs-grid` are layout only. Combine them (`class="ojs-panel ojs-row"`) for a standalone panel, or nest a bare `ojs-row`/`ojs-grid` inside an `ojs-panel` for a control group.
  - Attach `ojs-fill`/`ojs-auto` with `classList.add` on an `Inputs.*` wrapper div to make it fill its row or keep its natural width; don't set `el.style`.
- **Observable Inputs forms** render as `<form class="oi-...">`, label and control as flex-row siblings.
  - mathviz's `panel.css` stacks the label above the control (`.ojs-panel form[class^="oi-"] { flex-direction: column; ... }`), so controls bottom-align across a shared row or grid when labels wrap unevenly.
  - `.ojs-panel input[type="text"]` defaults to 10em, sized for short scalar values (an endpoint, a seed, a max-iteration count). A field holding a long formula (`fText`, `gText`, `y' = f(t, y)`) opts into `.ojs-fill`; don't widen the default.
  - **Observable Inputs injects its `.oi-<hash>` rules into `<head>` at runtime, after every stylesheet.** A rule of this project's that targets a generated form and ties on specificity loses, silently and only in the browser. A bare single-class selector is such a tie (`.vm-has-play { flex-wrap: wrap }` squeezes slider tracks to 0px).
  - So either out-specify it (the scoping `.ojs-panel`/`.ojs-chart-controls` class plus `form[class^="oi-"]`, as mathviz's rules do) or use `!important` (the established idiom: `flex: none !important` on the number spinner). A class you invented is not safe just because no other stylesheet defines it.
- **Nothing asserts layout**: not `npm run verify`, and mathviz has no browser tests. A layout regression from a mathviz release does not fail CI: a slider squeezed to 0px by the `.oi-<hash>` rules, a popover clipped by an `overflow` wrapper, a page that scrolls sideways on a phone. Look at a changed page yourself, at a phone's width (390px) too, and at a page that uses a changed mathviz function.
