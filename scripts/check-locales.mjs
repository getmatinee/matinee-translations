// Copyright (C) 2024-2026 Swissmakers GmbH
// Author: Michael André Reber
// License: AGPL-3.0-or-later
// https://github.com/getmatinee/matinee

// Sanity and style checks for locales/*.json, the language list beside them and the Android string resources

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ID = /^[a-z]{2,3}_[A-Z]{2}$/
const TYPOGRAPHIC = /[\u2018\u2019\u201A\u201C\u201D\u201E\u2013\u2014\u2022\u2026\u00A0\u202F\u2192]/g

// The rule tables below are keyed by language, so every region of one language is held to the same rules
export function languageOf(id) {
  return id.split('_')[0]
}

// Mismatches between languages.json and the files under locales
export function listErrors(languages, files) {
  const errors = []
  const ids = Object.keys(languages)
  for (const id of ids) {
    if (!ID.test(id)) errors.push(`languages.json "${id}" is not a language with a region, such as de_DE`)
    if (typeof languages[id] !== 'string' || !languages[id].trim()) errors.push(`languages.json "${id}" has no name`)
    if (!files.includes(`${id}.json`)) errors.push(`locales/${id}.json is missing, languages.json lists it`)
  }
  for (const file of files) {
    if (!ids.includes(file.replace(/\.json$/, ''))) errors.push(`locales/${file} is not listed in languages.json`)
  }
  return errors
}

const FILLER = {
  en: /\bplease\b/i,
  de: /\bbitte\b/i,
  fr: /\bveuillez\b/i,
  it: /\b(si prega|per favore)\b/i,
  es: /\bpor favor\b/i,
}

// Formal address, banned in every catalog
const FORMAL = {
  de: /\b(Sie|Ihre|Ihrem|Ihren|Ihrer|Ihres|Ihnen)\b/,
  fr: /\b(vous|votre|vos)\b/i,
  it: /\b(Lei|La Sua|il Suo)\b/,
  es: /\busted(es)?\b/i,
}

// Over-translations of terms a native developer says in English
const LOANWORDS = {
  de: /\b(Wiedergabelisten?|Auftr(a|ä)ge?|Protokolle?|Datenstr(o|ö)m|Herunterladen)\b/i,
  fr: /\b(journaux|journal|t(a|â)ches?|t(e|é)l(e|é)chargements?|flux)\b/i,
  it: /\b(lavori|processi)\b/i,
  es: /\b(trabajos?|descargas|transmisi(o|ó)n(es)?)\b/i,
}

const STRIPPED_ACCENTS = {
  de: /(fuer|oeffn|waehl|aender|zurueckfaell|qualitaet|laenge|faehigkeit|pruefung|groess|hoeh|ueber[a-z])/i,
  fr: /\b(echang\w+|qualite|capacite|acces|requetes?|donnees|prefer\w+|deja|apres|securite|duree)\b/i,
  it: /\b(puo|piu|qualita|capacita|cosi|gia|citta|attivita|identita|perche)\b/i,
  es: /\b(asi|automatica|mas rapid\w+|segun|numero|nucleos|musica|reproduccion|sesion|codigo|pagina|titulo|busqueda)\b/i,
}

// Standard German words that give away a text copied from de_DE into the dialect catalog
const STANDARD_FORMS = {
  de_CH: /\b(nicht|nichts|und|ist|sind|auch|nur|keine?|wurden?|konnten?|jetzt|immer|etwas|wieder|zurück|sich)\b/i,
}

// Stems that keep their y in de_CH. Loanwords the English text of the same key writes pass without being listed
const DIALECT_Y = {
  de_CH: /zyt|typ|^sysch|^synchron|analys|^handy$/i,
}

export function dialectErrors(value, locale, source = '') {
  const errors = []
  const hit = STANDARD_FORMS[locale]?.exec(value)
  if (hit) errors.push(`"${hit[0]}" is standard German, this catalog writes the dialect form`)
  if (DIALECT_Y[locale]) {
    const english = source.toLowerCase()
    const words = value.replace(/\{[^}]*\}/g, ' ').match(/\p{L}*y\p{L}*/giu) ?? []
    const word = words.find((w) => !DIALECT_Y[locale].test(w) && !english.includes(w.toLowerCase()))
    if (word) errors.push(`"${word}" spells the long i as y, this catalog keeps y for Zyt and writes i elsewhere`)
  }
  return errors
}

// Multi-word names of parts of the interface, in the case they actually carry
const UI_NAMES = [
  'Server settings',
  'Server logs',
  'Scheduled jobs',
  'Continue watching',
  'Continue listening',
  'Recently added',
  'Kids mode',
  'Kids profile',
  'Parent mode',
  'Media libraries',
  'Metadata providers',
  'Library activity',
  'File browser',
  'Account settings',
]

export function titleCased(name) {
  return name.replace(/\b[a-z]/g, (c) => c.toUpperCase())
}

export function stripAllowedColons(value) {
  return value
    .replace(/https?:\/\/\S*/g, '')
    .replace(/\{[A-Za-z0-9_]+\}:\{[A-Za-z0-9_]+\}/g, '')
    .replace(/\d+:\d+/g, '')
    .replace(/:\s*\{[A-Za-z0-9_]+\}$/, '')
    .replace(/:$/, '')
}

// Keys no source file names. One built by a template literal counts by its prefix
export function orphanedKeys(keys, mentioned, prefixes) {
  const built = [...prefixes]
  return keys
    .filter((key) => !mentioned.has(key) && !built.some((prefix) => key.startsWith(prefix)))
    .sort()
}

// Sources of an app checkout that can name a key, with the sync script that names the Info.plist texts. The generated catalogs name every key, so they stay out
export function appSourceFiles(appRoot) {
  const files = []
  for (const entry of ['App.tsx', path.join('scripts', 'sync-i18n.mjs')]) {
    if (fs.existsSync(path.join(appRoot, entry))) files.push(path.join(appRoot, entry))
  }
  const walk = (dir) => {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name)
      if (item.isDirectory()) walk(full)
      else if (/\.tsx?$/.test(item.name) && !/\.generated\.ts$|^i18n\.catalogs\.ts$/.test(item.name)) files.push(full)
    }
  }
  if (fs.existsSync(path.join(appRoot, 'src'))) walk(path.join(appRoot, 'src'))
  return files.sort()
}

// Keys that carry one text in every catalog are one key, unless distinct.json lists them as texts a language may tell apart
export function duplicateErrors(catalogs, distinct) {
  const locales = Object.keys(catalogs)
  const [source] = locales
  const groups = new Map()
  for (const key of Object.keys(catalogs[source])) {
    const texts = locales.map((locale) => catalogs[locale][key])
    if (texts.some((text) => typeof text !== 'string')) continue
    const id = JSON.stringify(texts)
    groups.set(id, [...(groups.get(id) ?? []), key])
  }
  const errors = []
  const shared = new Set()
  for (const keys of groups.values()) {
    if (keys.length < 2) continue
    const text = catalogs[source][keys[0]]
    shared.add(text)
    const listed = distinct[text]
    if (!Array.isArray(listed) || listed.length !== keys.length || !keys.every((key) => listed.includes(key))) {
      errors.push(`${keys.map((key) => `"${key}"`).join(', ')} carry the text "${text}" in every catalog. Use one key, or list them in distinct.json when a language may tell them apart`)
    }
  }
  for (const text of Object.keys(distinct)) {
    if (!shared.has(text)) errors.push(`distinct.json lists "${text}", which no two keys share in every catalog any more`)
  }
  return errors
}

export function styleErrors(value, language) {
  const found = []
  const hits = value.match(TYPOGRAPHIC)
  if (hits) {
    const points = [...new Set(hits)].map((c) => `U+${c.codePointAt(0).toString(16).toUpperCase()}`)
    found.push(`typographic character(s) ${points.join(' ')}`)
  }
  if (value.includes(';')) found.push('semicolon, write the second sentence instead')
  if (stripAllowedColons(value).includes(':')) found.push('colon inside a sentence, rewrite it as a sentence')
  if (value.includes(' - ')) found.push('spaced hyphen used as a connector, write two sentences or use a comma')
  if (value.includes(' / ')) found.push('slash used as a connector, write "or"')
  if (value.includes(' & ')) found.push('ampersand used as a connector, write "and"')
  if (/\((s|es)\)/.test(value)) found.push('plural marker "(s)", write the plural the language uses')
  if (FILLER[language]?.test(value)) found.push('politeness filler, say what happened instead')
  if (!/\s/.test(value) && value.endsWith('.') && !value.endsWith('...')) {
    found.push('single word ending in a period, only full sentences take one')
  }
  for (const name of UI_NAMES) {
    if (value.includes(titleCased(name))) found.push(`"${titleCased(name)}" is Title Case, the interface calls it "${name}"`)
  }
  return found
}

function main() {
  const localesDir = path.join(ROOT, 'locales')
  const languages = JSON.parse(fs.readFileSync(path.join(ROOT, 'languages.json'), 'utf8'))
  const errors = listErrors(languages, fs.readdirSync(localesDir).filter((name) => name.endsWith('.json')).sort())
  if (errors.length > 0) {
    for (const error of errors) console.error(`check-locales: ${error}`)
    process.exit(1)
  }

  // The first entry of languages.json is the source catalog
  const [source, ...translated] = Object.keys(languages)
  const catalogs = {}
  for (const locale of [source, ...translated]) {
    catalogs[locale] = JSON.parse(fs.readFileSync(path.join(localesDir, `${locale}.json`), 'utf8'))
  }

  const distinctPath = path.join(ROOT, 'distinct.json')
  for (const error of duplicateErrors(catalogs, fs.existsSync(distinctPath) ? JSON.parse(fs.readFileSync(distinctPath, 'utf8')) : {})) errors.push(error)

  const sourceKeys = Object.keys(catalogs[source])
  for (const locale of translated) {
    const keys = new Set(Object.keys(catalogs[locale]))
    for (const key of sourceKeys) {
      if (!keys.has(key)) errors.push(`${locale}.json is missing key "${key}"`)
    }
    for (const key of keys) {
      if (!(key in catalogs[source])) errors.push(`${locale}.json has key "${key}" that ${source}.json does not`)
    }
  }

  // The catalogs are diffed against each other constantly, so they share one order
  for (const locale of translated) {
    const keys = Object.keys(catalogs[locale]).filter((key) => key in catalogs[source])
    const expected = sourceKeys.filter((key) => key in catalogs[locale])
    const at = keys.findIndex((key, i) => key !== expected[i])
    if (at !== -1) errors.push(`${locale}.json key order diverges from ${source}.json at "${keys[at]}", expected "${expected[at]}"`)
  }

  function placeholders(value) {
    return new Set(value.match(/\{[A-Za-z0-9_]+\}/g) ?? [])
  }

  for (const key of sourceKeys) {
    const expected = placeholders(catalogs[source][key])
    for (const locale of translated) {
      const value = catalogs[locale][key]
      if (value === undefined) continue
      const got = placeholders(value)
      if (got.size !== expected.size || ![...expected].every((p) => got.has(p))) {
        errors.push(`${locale}.json "${key}": placeholders ${[...got].join(' ') || 'none'} do not match ${source} (${[...expected].join(' ') || 'none'})`)
      }
    }
  }

  for (const locale of [source, ...translated]) {
    const language = languageOf(locale)
    for (const [key, value] of Object.entries(catalogs[locale])) {
      if (typeof value !== 'string') {
        errors.push(`${locale}.json "${key}": the value is not a text`)
        continue
      }
      for (const error of styleErrors(value, language)) errors.push(`${locale}.json "${key}": ${error}`)
      if (language === 'en' && /\b(failed to|unable to)\b/i.test(value)) {
        errors.push(`${locale}.json "${key}": a failure reads "Could not ..."`)
      }
      if (FORMAL[language]?.test(value)) {
        errors.push(`${locale}.json "${key}": formal address, every catalog is informal`)
      }
      if (LOANWORDS[language]?.test(value)) {
        errors.push(`${locale}.json "${key}": over-translation, keep the English term`)
      }
      if (STRIPPED_ACCENTS[language]?.test(value)) {
        errors.push(`${locale}.json "${key}": word spelled without its accents`)
      }
      for (const error of dialectErrors(value, locale, catalogs[source][key])) errors.push(`${locale}.json "${key}": ${error}`)
      if (language === 'de' && value.includes('ß')) errors.push(`${locale}.json "${key}": eszett, every German catalog writes "ss"`)
      // Leading or trailing space is invisible in review and outlives the layout that needed it
      if (value !== value.trim()) errors.push(`${locale}.json "${key}": leading or trailing whitespace`)
    }
  }

  // The web app renders a missing key as the raw key, and comparing catalogs cannot catch that
  const sourceDirs = ['app', 'components', 'lib', 'contexts']
  const used = new Set()
  const prefixes = new Set()
  // Naming a key anywhere counts, since many keys reach the translator from a lookup table
  const mentioned = new Set()
  const CALL = /\bt\(\s*'([a-zA-Z0-9_.]+)'|\b(?:labelKey|descKey|nameKey|titleKey|hintKey)\s*:\s*'([a-zA-Z0-9_.]+)'|\btoast\.(?:error|success)\(\s*'([a-zA-Z0-9_.]+)'/g
  const BUILT = /\bt\(\s*`([a-zA-Z0-9_.]+)\$\{/g
  const LITERAL = /['"`]([a-zA-Z][a-zA-Z0-9_.]*)['"`]/g
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules') walk(full)
      } else if (/\.(ts|tsx|go)$/.test(entry.name)) {
        const text = fs.readFileSync(full, 'utf8')
        for (const match of text.matchAll(CALL)) {
          const key = match[1] || match[2] || match[3]
          // Only dotted keys. A bare word is some other single-quoted argument
          if (key && key.includes('.')) used.add(key)
        }
        for (const [, prefix] of text.matchAll(BUILT)) {
          if (prefix.includes('.')) prefixes.add(prefix)
        }
        for (const [, literal] of text.matchAll(LITERAL)) {
          if (literal.includes('.')) mentioned.add(literal)
        }
      }
    }
  }
  const skipped = []
  const umbrella = path.resolve(ROOT, '..')
  const webRoot = path.join(umbrella, 'matinee-web')
  const webDirs = sourceDirs.map((dir) => path.join(webRoot, dir)).filter((dir) => fs.existsSync(dir))
  if (webDirs.length === 0) skipped.push('keys the web app asks for, which need the matinee-web checkout beside this one')
  for (const dir of webDirs) walk(dir)
  for (const key of [...used].sort()) {
    if (catalogs[source][key] === undefined) errors.push(`${source}.json is missing "${key}", used in the web app`)
  }

  // Unused keys are judged only where the web app, the apps and the backend can all be read
  const appFiles = ['matinee-clients', 'matinee-tv'].flatMap((app) => appSourceFiles(path.join(umbrella, '_dev', app)))
  const serverDirs = ['internal', 'cmd'].map((dir) => path.join(umbrella, 'matinee-server', dir))
  if (webDirs.length > 0 && fs.existsSync(path.join(umbrella, '_dev', 'matinee-clients', 'src')) && serverDirs.every((dir) => fs.existsSync(dir))) {
    for (const file of appFiles) {
      const text = fs.readFileSync(file, 'utf8')
      for (const [, prefix] of text.matchAll(BUILT)) {
        if (prefix.includes('.')) prefixes.add(prefix)
      }
      for (const [, literal] of text.matchAll(LITERAL)) {
        if (literal.includes('.')) mentioned.add(literal)
      }
    }
    for (const dir of serverDirs) walk(dir)
    for (const key of orphanedKeys(sourceKeys, mentioned, prefixes)) {
      errors.push(`${source}.json "${key}" is translated in every language and asked for nowhere`)
    }
  } else {
    skipped.push('unused keys, which need the matinee-web, matinee-server and matinee-clients checkouts beside this one')
  }

  // Android Auto labels are a second catalog with the same rules, and the mobile app may be absent from this checkout
  const androidRes = path.join(umbrella, '_dev', 'matinee-mobile', 'android', 'app', 'src', 'main', 'res')
  const ANDROID_LOCALES = { en: 'values', de: 'values-de', fr: 'values-fr', it: 'values-it', es: 'values-es' }
  // The launcher name and the activity title are the product name in every language
  const ANDROID_UNTRANSLATED = new Set(['app_name', 'title_activity_main'])
  if (!fs.existsSync(path.join(androidRes, 'values', 'strings.xml'))) {
    skipped.push('Android Auto strings, which need the matinee-mobile checkout beside this one')
  } else {
    const android = {}
    for (const [locale, dir] of Object.entries(ANDROID_LOCALES)) {
      const file = path.join(androidRes, dir, 'strings.xml')
      if (!fs.existsSync(file)) {
        errors.push(`${dir}/strings.xml is missing`)
        continue
      }
      const text = fs.readFileSync(file, 'utf8')
      android[locale] = Object.fromEntries(
        [...text.matchAll(/<string name="([^"]+)">([\s\S]*?)<\/string>/g)].map(([, key, value]) => [key, value.replace(/\\(['"])/g, '$1')]),
      )
    }
    const baseKeys = Object.keys(android.en ?? {}).filter((key) => !ANDROID_UNTRANSLATED.has(key))
    for (const [locale, strings] of Object.entries(android)) {
      if (locale !== 'en') {
        for (const key of baseKeys) {
          if (!(key in strings)) errors.push(`${ANDROID_LOCALES[locale]}/strings.xml is missing "${key}"`)
        }
      }
      for (const [key, value] of Object.entries(strings)) {
        for (const error of styleErrors(value, locale)) errors.push(`${ANDROID_LOCALES[locale]}/strings.xml "${key}": ${error}`)
      }
    }
  }

  if (errors.length > 0) {
    for (const error of errors) console.error(`check-locales: ${error}`)
    process.exit(1)
  }
  for (const check of skipped) console.log(`check-locales: skipped ${check}`)
  console.log(`check-locales: ${translated.length + 1} languages, ${sourceKeys.length} keys each, all checks passed`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
