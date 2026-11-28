// Copyright (C) 2024-2026 Swissmakers GmbH
// Author: Michael André Reber
// License: AGPL-3.0-or-later
// https://github.com/getmatinee/matinee

// Fixture tests for the locale style rules and the language list

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { appSourceFiles, dialectErrors, duplicateErrors, languageOf, listErrors, orphanedKeys, stripAllowedColons, styleErrors, titleCased } from './check-locales.mjs'

const rules = (value, language = 'en') => styleErrors(value, language).map((f) => f.split(',')[0])

test('a plain sentence passes', () => {
  assert.deepEqual(rules('Playback shorter than this leaves no resume position.'), [])
})

test('a semicolon is a second sentence in disguise', () => {
  assert.deepEqual(rules('Counts active playback; downloads are not counted.'), ['semicolon'])
})

test('a label introducing its value keeps its colon', () => {
  assert.deepEqual(rules('Last run:'), [])
  assert.deepEqual(rules('Total storage used: {size}'), [])
})

test('a uid pair, a timestamp and a URL are verbatim', () => {
  assert.deepEqual(rules('Matinee runs as uid {uid}:{gid} here'), [])
  assert.deepEqual(rules('Runtime 1:59 today'), [])
  assert.deepEqual(rules('Create one at https://example.com/a:b'), [])
})

test('a colon inside a sentence is reported', () => {
  assert.deepEqual(rules('Strict: only clear matches'), ['colon inside a sentence'])
})

test('a slash, a spaced hyphen and an ampersand are connectors', () => {
  assert.deepEqual(rules('Identify / Edit'), ['slash used as a connector'])
  assert.deepEqual(rules('Register - do that here'), ['spaced hyphen used as a connector'])
  assert.deepEqual(rules('Users & access'), ['ampersand used as a connector'])
})

test('a lazy plural marker is reported', () => {
  assert.deepEqual(rules('{count} folder(s)'), ['plural marker "(s)"'])
})

test('politeness filler is reported in every catalog', () => {
  assert.deepEqual(rules('Stream error. Please retry.'), ['politeness filler'])
  assert.deepEqual(rules('Stream-Fehler. Bitte erneut versuchen.', 'de'), ['politeness filler'])
  assert.deepEqual(rules('Erreur. Veuillez reessayer.', 'fr'), ['politeness filler'])
  assert.deepEqual(rules('Error. Por favor reintenta.', 'es'), ['politeness filler'])
})

test('a single word does not take a period, an ellipsis is not a period', () => {
  assert.deepEqual(rules('Downloads.'), ['single word ending in a period'])
  assert.deepEqual(rules('Loading...'), [])
})

test('an interface name keeps the case that part of the interface uses', () => {
  assert.deepEqual(rules('See Server Logs.'), ['"Server Logs" is Title Case'])
  assert.deepEqual(rules('See Server logs.'), [])
  assert.equal(titleCased('scheduled jobs'), 'Scheduled Jobs')
})

test('typographic characters are still reported', () => {
  assert.equal(rules('an em—dash').length, 1)
  assert.equal(rules('a curly’quote').length, 1)
})

test('the colon stripper leaves an ordinary sentence alone', () => {
  assert.equal(stripAllowedColons('No colon here'), 'No colon here')
  assert.equal(stripAllowedColons('Label: {value}'), 'Label')
})

test('a key nothing names is orphaned, a key a template literal builds is not', () => {
  const keys = ['home.title', 'quality.high', 'quality.low', 'zzz.forgotten']
  const mentioned = new Set(['home.title'])
  assert.deepEqual(orphanedKeys(keys, mentioned, new Set(['quality.'])), ['zzz.forgotten'])
  assert.deepEqual(orphanedKeys(keys, mentioned, new Set()), ['quality.high', 'quality.low', 'zzz.forgotten'])
})

test('an app names its keys in its sources, the generated catalogs do not count, and a missing checkout adds nothing', () => {
  const app = fs.mkdtempSync(path.join(os.tmpdir(), 'matinee-app-sources-'))
  try {
    assert.deepEqual(appSourceFiles(app), [])
    fs.mkdirSync(path.join(app, 'src', 'phone'), { recursive: true })
    fs.mkdirSync(path.join(app, 'scripts'))
    for (const file of ['App.tsx', 'scripts/sync-i18n.mjs', 'scripts/build.mjs', 'src/i18n.ts', 'src/i18n.catalogs.ts', 'src/languages.generated.ts', 'src/phone/Home.tsx', 'src/notes.json']) {
      fs.writeFileSync(path.join(app, file), '')
    }
    assert.deepEqual(appSourceFiles(app).map((file) => path.relative(app, file)), ['App.tsx', path.join('scripts', 'sync-i18n.mjs'), path.join('src', 'i18n.ts'), path.join('src', 'phone', 'Home.tsx')])
  } finally {
    fs.rmSync(app, { recursive: true, force: true })
  }
})

test('two keys with one text in every catalog are reported, a text a language tells apart is not', () => {
  const catalogs = {
    en_US: { 'nav.downloads': 'Downloads', 'downloads.title': 'Downloads', 'login.title': 'Sign in', 'login.submit': 'Sign in', 'common.off': 'Off', 'player.sleepOff': 'Off' },
    fr_FR: { 'nav.downloads': 'Downloads', 'downloads.title': 'Downloads', 'login.title': 'Se connecter', 'login.submit': 'Se connecter', 'common.off': 'Désactivé', 'player.sleepOff': 'Désactivée' },
  }
  const found = duplicateErrors(catalogs, { 'Sign in': ['login.title', 'login.submit'] })
  assert.equal(found.length, 1)
  assert.match(found[0], /"nav.downloads", "downloads.title" carry the text "Downloads"/)
})

test('a listed group has to name exactly the keys that share the text, and a stale entry is reported', () => {
  const catalogs = {
    en_US: { 'a.one': 'Server', 'b.one': 'Server', 'c.one': 'Server', 'd.one': 'Name' },
    de_DE: { 'a.one': 'Server', 'b.one': 'Server', 'c.one': 'Server', 'd.one': 'Name' },
  }
  assert.deepEqual(duplicateErrors(catalogs, { Server: ['a.one', 'b.one', 'c.one'] }), [])
  assert.equal(duplicateErrors(catalogs, { Server: ['a.one', 'b.one'] }).length, 1)
  assert.match(duplicateErrors(catalogs, { Server: ['a.one', 'b.one', 'c.one'], Name: ['d.one', 'e.one'] })[0], /distinct.json lists "Name"/)
})

test('every region of a language is held to the rules of that language', () => {
  assert.equal(languageOf('de_DE'), 'de')
  assert.equal(languageOf('de_CH'), 'de')
  assert.deepEqual(rules('Stream-Fehler. Bitte erneut versuchen.', languageOf('de_CH')), ['politeness filler'])
})

test('the Bernese catalog is written in dialect, the German one is not held to it', () => {
  assert.deepEqual(dialectErrors('D Datei het sech nid la lade', 'de_CH'), [])
  assert.deepEqual(dialectErrors('Die Datei ist nicht da', 'de_CH'), ['"ist" is standard German, this catalog writes the dialect form'])
  assert.deepEqual(dialectErrors('Nur Software', 'de_CH'), ['"Nur" is standard German, this catalog writes the dialect form'])
  assert.deepEqual(dialectErrors('Die Datei ist nicht da', 'de_DE'), [])
})

test('the Bernese catalog keeps y for Zyt and for loanwords, and writes every other long i as i', () => {
  const error = (word) => [`"${word}" spells the long i as y, this catalog keeps y for Zyt and writes i elsewhere`]
  assert.deepEqual(dialectErrors('Loufzyt u Zytzone vom Syschtem', 'de_CH'), [])
  assert.deepEqual(dialectErrors('Zur Playlist derzuetue', 'de_CH', 'Add to playlist'), [])
  assert.deepEqual(dialectErrors('Server-Ysteuige', 'de_CH', 'Server settings'), error('Ysteuige'))
  assert.deepEqual(dialectErrors('Uf dere Syte wyter', 'de_CH'), error('Syte'))
  assert.deepEqual(dialectErrors('Gib e Code y', 'de_CH'), error('y'))
  assert.deepEqual(dialectErrors('Zur {playlist} derzuetue', 'de_CH'), [])
  assert.deepEqual(dialectErrors('Playlist', 'de_DE'), [])
})

test('a catalog is named by language and region, and the list and the files name the same catalogs', () => {
  const list = { en_US: 'English', de_DE: 'Deutsch' }
  assert.deepEqual(listErrors(list, ['de_DE.json', 'en_US.json']), [])
  assert.deepEqual(listErrors(list, ['en_US.json']), ['locales/de_DE.json is missing, languages.json lists it'])
  assert.deepEqual(listErrors(list, ['de_CH.json', 'de_DE.json', 'en_US.json']), ['locales/de_CH.json is not listed in languages.json'])
  for (const id of ['de', 'de-DE', 'DE_de', 'de_de']) {
    assert.match(listErrors({ en_US: 'English', [id]: 'Deutsch' }, ['en_US.json', `${id}.json`])[0], /is not a language with a region/, id)
  }
  assert.deepEqual(listErrors({ en_US: ' ' }, ['en_US.json']), ['languages.json "en_US" has no name'])
})
