# Data & third-party licenses

The MIT license in `LICENSE` covers this project's own source code. The
following bundled data and libraries keep their original licenses:

## Dictionary data (src/data/)
- **JMdict / EDICT** — Electronic Dictionary Research and Development Group
  (EDRDG), CC BY-SA 4.0. https://www.edrdg.org/jmdict/edict.html
  Word entries, kana readings, parts of speech, frequency markers.
- **JMnedict** — EDRDG, CC BY-SA 4.0. Proper nouns (people, places,
  companies, stations) with readings.
- **KANJIDIC2** — EDRDG, CC BY-SA 4.0. Kanji readings, radicals, stroke
  counts, grade levels.
- **jmdict-cn** — Chinese JMdict dataset: Chinese senses, bilingual
  examples, JLPT levels. https://github.com/zzhuxiaojun-glitch/jmdict-cn
- **Tatoeba** — CC BY 2.0 FR. Supplementary Japanese–Chinese example
  sentence pairs. https://tatoeba.org/
- **kanjium** — pitch-accent data. https://github.com/mifunetoshiro/kanjium
- A small number of senses not covered by jmdict-cn were machine-translated
  from the English glosses.

Derived dictionary files in this repository are distributed under the same
CC BY-SA 4.0 terms where they derive from EDRDG data.

## Bundled libraries
- **pdf.js** (src/pdf/vendor/) — Apache License 2.0, Mozilla Foundation.
- **JSZip** (src/epub/vendor/) — MIT License.

## Notes
- `src/data/jmdict-names.json` + `jmdict-names-2.json` and
  `src/data/names-kana.json` + `names-kana-2.json` are split halves of the
  original single files (split only to fit GitHub push size limits; the
  loader merges them at runtime).
