# matinee-translations

Interface texts for [Matinee](https://github.com/getmatinee/matinee). The web app, the phone and tablet apps and the TV apps build from these catalogs.

## Layout

| Path | Content |
|---|---|
| `locales/<language>_<REGION>.json` | One catalog per language and region, for example `de_DE.json` |
| `languages.json` | The catalogs that ship, each with its name in the language menu |
| `distinct.json` | Keys that carry one text in every catalog today and stay apart, because a language may word them differently |
| `scripts/check-locales.mjs` | The checks that CI runs on every pull request |

`en_US` is the source catalog and the first entry of `languages.json`. Every catalog holds the same keys in the same order, from A to Z, and the checks fail when the order of two catalogs differs.

A catalog name is a language code in lower case, an underscore and a region code in upper case: `en_US`, `de_DE`, `fr_FR`. A second region of a language, such as `de_CH`, is a complete catalog and not a set of overrides on `de_DE`.

## Requirements

Node.js 24 or newer. There is nothing to install.

## Check and test

```bash
npm run check
npm test
```

`npm run check` validates the catalogs and prints one line per problem, with the catalog and the key. `npm test` runs the tests of the checks.

## Change a text

1. Edit the value in every catalog under `locales/`. Leave the key and every `{placeholder}` as they are.
2. Run `npm run check`.
3. Open a pull request.

## Add a key

1. Search `locales/en_US.json` for the text. Use the existing key when it names the same thing in the same role.
2. Add the key with its English text to `locales/en_US.json`, at its place in the alphabetical order. A text that several areas show goes under `common.`, the name of a media type under `mediaType.`.
3. Add the translated key at the same position in every other catalog.
4. Run `npm run check`.

With the web app, the server and the apps checked out beside this repository, the check also fails a key that none of them uses.

## Add a language

1. Copy `locales/en_US.json` to `locales/<language>_<REGION>.json`.
2. Translate every value.
3. Add the catalog to `languages.json` with its name in that language:

   ```json
   "de_DE": "Deutsch"
   ```

   The first catalog of a language is the default for that language, so add a further region after it.
4. Run `npm run check`.
5. Open a pull request.

The language ships with the next release of the web app and the apps.

## What the checks enforce

- Straight quotes and apostrophes, `...` for an ellipsis and `-` for a dash. No typographic punctuation.
- No semicolon, no ` - ` or ` / ` as a connector, and `and` in place of `&`.
- A colon only where a label introduces its value, as in `Last run:`.
- Sentence case for labels, buttons and headings. A full sentence ends with a period, a label does not.
- A failure reads "Could not ...". No "Failed to", "Unable to" or "Please".
- No `(s)` plural markers.
- Informal address: du in German, tu in French, Italian and Spanish.
- `ss` in every German catalog, never the eszett.
- Words keep their accents and umlauts.
- Terms a developer says in English stay English: Playlist, Job, Log, Update, Stream, Download.
- One key per text. Two keys that carry the same text in every catalog fail, unless `distinct.json` lists them under their English text. List a group only when a language may tell the texts apart: a heading and a button, an adjective of two different nouns, or two things behind one English word.

## What a reviewer looks for

The checks cannot test these rules:

- One word per concept in the whole catalog. Two words for one feature read as two features.
- A text that names another part of the interface spells it exactly as that part's own label.
- A hint says something its label does not: a limit, a default, a unit or a consequence.
- One key per grammatical role. Two keys whose English texts match stay apart when a language words them differently, such as "Off" for a timer and for subtitles in French.

## Sync into the apps

The web app and the apps commit a generated copy of the catalogs. Refresh the copies after a change here:

| Repository | Command | Writes |
|---|---|---|
| `matinee-web` | `npm run sync-locales` | `locales/`, and the language list and loaders under `lib/i18n/` |
| `matinee-clients` | `npm run sync-i18n` | `src/i18n.catalogs.ts`, `src/i18n.system.json` and `src/languages.generated.ts` |

Both commands read this repository from the directory beside their own. Set `MATINEE_TRANSLATIONS` to point them at another checkout. Lint fails in both repositories when a copy is stale.

## License

AGPL-3.0-or-later. See [LICENSE](LICENSE).
