/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

// Which pages `npm run verify -- --changed` loads, given the files that
// differ from the base branch. Pure (no git, no file system) so
// changed-pages.test.js can pin it: .github/workflows/pr-check.yml relies on
// this choice to crawl less than the whole site on a pull request.

// A change under one of these can't be verified by loading only the pages
// whose source changed.
//   - Baked into every rendered page: the includes and _chrome/, _quarto.yml,
//     the generated sidebar, the theme overrides in site.scss, and
//     apps/_metadata.yml (front matter every app page inherits).
//   - The check itself: the crawl and its helpers (scripts/), the tooling
//     versions (package.json and its lockfile) and the workflows that run it.
// The mathviz extension also lands in every page, but _extensions/ is
// untracked, so a new release is in no diff and isn't listed; pr-check.yml
// crawls the full site itself until `develop` has passed with that release.
export const fullCrawlPaths = [
  '_includes/', '_chrome/', '_quarto.yml', '_sidebar.yml', 'site.scss', 'apps/_metadata.yml',
  'scripts/', 'package.json', 'package-lock.json', '.github/',
]

function folderOf(file) {
  const slash = file.lastIndexOf('/')
  return slash === -1 ? '' : file.slice(0, slash)
}

// The page a file belongs to: the one in its own folder, else in the nearest
// folder above it (apps/x/data/points.json is part of apps/x). The walk stops
// before the root, so a file in no page's folder (a doc, apps/_template) has
// no page rather than the homepage; the homepage's own files are named.
function pageOf(file, knownPages) {
  // random-apps.ejs is the template of a listing on the homepage.
  if (file === 'index.qmd' || file === 'random-apps.ejs') return 'index.html'
  for (let folder = folderOf(file); folder !== ''; folder = folderOf(folder)) {
    const page = folder + '/index.html'
    if (knownPages.has(page)) return page
  }
  return null
}

/**
 * @param {string[]} changedFiles repo-relative paths that differ from the base
 * @param {string[]} allPages every page of the site, as `<folder>/index.html`
 *   (the homepage is `index.html`)
 * @returns {{pages: string[]} | {fullCrawl: string}} the pages to load, or
 *   the first changed file that calls for the full site
 */
export function pagesForChangedFiles(changedFiles, allPages) {
  for (const file of changedFiles) {
    for (const prefix of fullCrawlPaths) {
      if (file.startsWith(prefix)) return { fullCrawl: file }
    }
  }

  const known = new Set(allPages)
  const pages = new Set()
  for (const file of changedFiles) {
    const page = pageOf(file, known)
    if (page !== null) pages.add(page)
  }

  // An app's front matter (title, description, categories, order) is drawn
  // on the homepage and on its topic page, so a changed app brings every
  // listing page with it. They load in a few seconds each.
  let anyApp = false
  for (const page of pages) {
    if (page.startsWith('apps/')) anyApp = true
  }
  if (anyApp) {
    for (const page of allPages) {
      if (!page.startsWith('apps/')) pages.add(page)
    }
  }
  return { pages: [...pages].sort() }
}
