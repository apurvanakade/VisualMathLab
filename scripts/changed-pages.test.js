/**
 * Copyright (c) 2026 Apurva Nakade. All rights reserved.
 * Released under Apache 2.0 license as described in the file LICENSE.
 * Authors: Apurva Nakade
 */

import test from 'node:test'
import assert from 'node:assert/strict'
import { pagesForChangedFiles } from './changed-pages.mjs'

// pr-check.yml crawls only what this returns on a pull request, so a file
// that affects a page must either select that page or call for the full site.
const allPages = [
  'apps/newton-method/index.html',
  'apps/spirographs/index.html',
  'index.html',
  'topics/math-art/index.html',
  'topics/root-finding/index.html',
]
const listings = ['index.html', 'topics/math-art/index.html', 'topics/root-finding/index.html']

test('a changed app page is checked along with every listing page', () => {
  assert.deepEqual(pagesForChangedFiles(['apps/newton-method/index.qmd'], allPages), {
    pages: ['apps/newton-method/index.html', ...listings],
  })
})

test('a file colocated with a page selects that page', () => {
  assert.deepEqual(pagesForChangedFiles(['apps/newton-method/method.js'], allPages), {
    pages: ['apps/newton-method/index.html', ...listings],
  })
})

test('a file in a subfolder selects the nearest page above it', () => {
  assert.deepEqual(pagesForChangedFiles(['apps/newton-method/data/raw/points.json'], allPages), {
    pages: ['apps/newton-method/index.html', ...listings],
  })
  assert.deepEqual(pagesForChangedFiles(['topics/math-art/images/cover.png'], allPages), {
    pages: ['topics/math-art/index.html'],
  })
})

test('a changed topic page or homepage is checked on its own', () => {
  assert.deepEqual(pagesForChangedFiles(['topics/math-art/index.qmd'], allPages), {
    pages: ['topics/math-art/index.html'],
  })
  assert.deepEqual(pagesForChangedFiles(['index.qmd'], allPages), { pages: ['index.html'] })
  assert.deepEqual(pagesForChangedFiles(['random-apps.ejs'], allPages), { pages: ['index.html'] })
})

test('a file in no page folder selects nothing', () => {
  for (const file of ['CLAUDE.md', 'privacy.qmd', 'apps/_template/index.qmd', 'apps/_template/data/points.json']) {
    assert.deepEqual(pagesForChangedFiles([file], allPages), { pages: [] })
  }
})

test('anything baked into every page calls for the full site', () => {
  for (const file of ['_includes/consent.html', '_chrome/split.js', '_quarto.yml', '_sidebar.yml',
    'site.scss', 'apps/_metadata.yml']) {
    assert.deepEqual(pagesForChangedFiles(['apps/newton-method/index.qmd', file], allPages), { fullCrawl: file })
  }
})

test('a change to the check itself calls for the full site', () => {
  for (const file of ['scripts/verify-pages.mjs', 'package.json', 'package-lock.json',
    '.github/workflows/pr-check.yml']) {
    assert.deepEqual(pagesForChangedFiles([file], allPages), { fullCrawl: file })
  }
})
