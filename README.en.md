<div align="center">

<img src="assets/logo.svg" width="96" alt="Japanese Reading Assistant logo">

# Japanese Reading Assistant — 日语划词翻译

**Read real Japanese — news, YouTube, Twitch, NHK — without ever leaving the page.**
Select any Japanese text and get readings, pitch accent, grammar and example sentences instantly, then save words into a built-in spaced-repetition deck.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4.svg)](manifest.json)
[![Offline dictionary](https://img.shields.io/badge/dictionary-100%25%20offline-2ea44f.svg)](#offline-first-dictionary)
[![Tests](https://img.shields.io/badge/tests-20%20suites-blue.svg)](test/)
[![Version](https://img.shields.io/badge/version-2.0.0-brightgreen.svg)](CHANGELOG.md)
[![GitHub stars](https://img.shields.io/github/stars/takajie6223-cloud/japanese-reading-assistant?style=social)](https://github.com/takajie6223-cloud/japanese-reading-assistant)

[简体中文](README.md) | English

[Quick start](#one-minute-quick-start) · [Install](#deployment--installation) · [Features](#features) · [Examples](#usage-examples) · [FAQ](#faq)

</div>

---

## One-minute quick start

> New here? Do this and look up your first word within a minute:
>
> 1. Click the green **Code** button at the top of this page → **Download ZIP**, then **unzip** it.
> 2. Type `chrome://extensions` in Chrome's address bar, and turn on **Developer mode** (top-right).
> 3. Click **Load unpacked** and select the unzipped folder (the one that directly contains `manifest.json`).
> 4. Open any Japanese news page (e.g. NHK) and **drag-select a Japanese word** — the popup shows its reading, pitch accent and meaning instantly.
>
> Full steps and troubleshooting are in [Deployment & installation](#deployment--installation) below.

## Why this exists

Reading Japanese news or watching a Japanese stream usually means a painful loop: hit an unknown word → switch to a dictionary tab → lose your place → forget the word by tomorrow.

This extension closes that loop inside the page:

1. **Select or double-click** any Japanese word or sentence → a popup shows the Chinese meaning, kana reading, **pitch accent**, JLPT level, frequency, and bilingual example sentences.
2. **Conjugated forms are restored automatically** — 食べさせられた resolves to 食べる with its conjugation explained, powered by a built-in morphological analyzer.
3. **One keystroke saves the word** into a personal wordbook with FSRS-style spaced repetition, five practice modes, and one-click Anki export — including **real audio clips** sliced from the video you were watching.

It works fully offline for dictionary lookups: ~30,000 common JMdict entries ship in the box, ~165,000 more load lazily by shard, and ~440,000 proper nouns (people, places, companies, stations) resolve locally. No account, no tracking, your wordbook never leaves your browser.

## What's new in v2.0.0 (100% free, zero API keys)

- **Deinflection rebuilt**: complete godan conjugation tables, casual contractions, spoken-elongation normalization (すげえええ → すごい), plus ~200 Japanese internet / X / VTuber slang entries (草, てぇてぇ, 推し, エモい, バズる…).
- **Free multi-engine translation cascade**: Chrome on-device Translator → Google → Microsoft Edge neural → MyMemory, with sentence batching and a persistent local cache.
- **Free neural TTS**: auto-pronunciation on selection (0.75×/1×/1.25×), fixed Tokyo pitch-accent rendering, sharper romaji conversion.
- **Native X (Twitter) bilingual reading**: one-click Chinese translation under tweets, Light/Dim/Lights-Out theme aware, plus Shift+hover zero-click lookup.
- **YouTube / Twitch VOD dual subtitles**: clickable bilingual captions, auto-pause on lookup / auto-resume on close, per-line shortcuts (Alt+←/→/R/L/T), side-panel transcript sync; flicker-free live overlay.
- **FSRS-4.5 study upgrades**: corrected initial stability, 10-minute in-session relearning, live interval previews, audio-first review mode, exports enriched with pitch/JLPT/timestamped source links.

Full details in [CHANGELOG.md](CHANGELOG.md).

## Deployment & installation

### Requirements

- **Browser**: Chrome, Edge, Brave, Arc or another Chromium browser, version **116 or newer** (Manifest V3). Firefox / Safari are not supported.
- **OS**: Windows, macOS or Linux.
- **Account**: none needed — the offline dictionary works out of the box.
- **Disk space**: ~150 MB (offline dictionary data).

### Option 1: Install from ZIP (recommended, no coding needed)

1. On this repository page, click the green **Code** button → **Download ZIP**.
2. **Unzip** the download. You get a folder named like `japanese-reading-assistant-main`; open it and you should see `manifest.json`, `README.md`, `src/`, etc. at the top level — **this is the folder you will select in step 5**.
3. Open Chrome, type `chrome://extensions` in the address bar and press Enter (Edge: `edge://extensions`).
4. Turn on the **Developer mode** switch at the top-right of the page.
5. Click **Load unpacked** (top-left) and select the folder from step 2 — the one **directly containing `manifest.json`** (`japanese-reading-assistant-main`).
6. "日语划词翻译" (Japanese Reading Assistant) now appears in the extension list. Click the puzzle-piece icon in the toolbar and **pin** it for quick access to the wordbook.

> ⚠️ The most common mistake is selecting the wrong folder level. If Chrome complains the manifest is missing or unreadable, you picked the wrong folder: do **not** select the parent directory of the unzipped folder, and do **not** select the `src` subfolder — select the folder that **directly contains `manifest.json`**.

### Option 2: Install from git (for developers)

```bash
git clone https://github.com/takajie6223-cloud/japanese-reading-assistant.git
```

Then open `chrome://extensions`, enable Developer mode, click **Load unpacked**, and select the cloned `japanese-reading-assistant` folder (its root contains `manifest.json`).

### First-use setup

No configuration is required to start:

1. Open any Japanese web page (e.g. NHK News, Yahoo! JAPAN) and **drag-select a Japanese word** — the popup should show reading, pitch accent, senses and examples. **Double-clicking** a word works too.
2. Open a YouTube video with Japanese captions and **click a word in the captions** to look it up without pausing.
3. Press `Alt+B` to open the wordbook side panel, `Alt+J` to save the current word.

Two optional extras (the offline lookup, saving and review all work without them):

- **AI sentence explanations (optional)**: right-click the toolbar icon → Options, and fill in **Base URL**, **API Key** and **model name** in the LLM section. A local Ollama/MLX endpoint works without a key; a cloud key you provide is stored only in your browser.
- **One-click Anki push (optional)**: install Anki desktop plus the AnkiConnect add-on, keep Anki running, and enable push in the extension's Anki settings. Without Anki you can still use the built-in FSRS review or export CSV/TSV.

### Updating

1. Download the new ZIP (Option 1) or run `git pull` in the cloned folder.
2. Replace the old folder contents with the new ones (keep the same folder path).
3. Open `chrome://extensions` and click the **reload** icon on the extension card.

Your wordbook and settings live in the browser's local storage, separate from the folder, so updates don't erase them. Export a JSON backup from the side panel first if you want extra safety.

### Uninstalling

Click **Remove** on `chrome://extensions`. Note that uninstalling also deletes the wordbook stored in the browser — export a JSON backup first.

## Features

### Instant lookup, everywhere you read
- **Selection & double-click lookup** on Japanese news sites (NHK, Nikkei, Asahi, Yomiuri, Yahoo! JAPAN…), YouTube, Twitch, Bilibili, X, and Japanese e-commerce sites — 60+ built-in site families, plus one-click enable on any other site.
- **Full dictionary entries**: every sense with part-of-speech, register/domain tags, JLPT level, frequency stars, and Japanese–Chinese example sentences.
- **Pitch accent & readings**: high/low pitch pattern for every headword, furigana-style kana, romaji on demand.
- **Kanji explorer**: click any kanji in a headword for on/kun readings, radical, stroke count and grade level (KANJIDIC2).
- **Proper nouns**: JMnedict-backed readings and categories for names, places, companies and stations — including pure-kana names (ゆき, さくら).
- **Vertical text (縦書き) support** and lookups on pages that block text selection.
- **Sentence tools**: whole-sentence translation, word-by-word breakdown, and a grammar-annotation view for long sentences.
- **Internet slang lexicon**: ~200 X / VTuber / streaming slang terms resolve offline, with spoken-elongation normalization.
- **X bilingual reading**: inline translation under tweets and Shift+hover lookup, adapted to all three X themes.

### Video & live streams
- **Clickable dual subtitles** on YouTube & Twitch VODs: look up caption words with auto-pause/resume and per-line shortcuts (jump, replay, A–B loop).
- **Sentence panel**: jump to any caption line, replay the current line, save whole sentences with timestamps, synced transcript in the side panel.
- **Live caption translation** for streams, with on-device speech recognition options (local MLX / SODA engines) and a flicker-free, draggable overlay.
- **A–B loop studio**: mark clip ranges, snap boundaries to voice activity, karaoke-style dual-subtitle highlighting, and export clips as WAV + Anki TSV in one ZIP.

### A real study system, not just a dictionary
- **FSRS-4.5 spaced repetition** with keyboard-first review (Space / Enter / 1–4 / Esc), live next-interval previews, 10-minute relearning and an audio-first mode; three card directions (JP→CN, CN→JP, sentence recall).
- **Five practice modes**, including active-output drills for particles and verb conjugations.
- **Tags**: multi-tag vocabulary, tag-filtered review queues, tag statistics.
- **Article radar**: see the JLPT difficulty profile of the page you are reading and bulk-add its unknown words.
- **Audio flashcards**: words saved from video carry the original voice clip into review.
- **Export anywhere**: Anki CSV/TSV, one-click AnkiConnect push, Markdown, JSON backup; built-in JLPT N5–N1 decks included.
- **Reading stats**: streaks, weekly reports, heatmaps, per-source mastery.

### Offline-first dictionary
- Layered local data: common JMdict (~30k) → full shards (~165k, lazy per-shard) → JMnedict proper nouns (~440k) → kanji/pitch/grammar layers — all offline, millisecond lookups.
- Online fallbacks (Google, clients5, MyMemory) and optional LLM sentence explanation (local Ollama/MLX or your own API key, stored only on your device).
- Zero-build vanilla JS — clone, load unpacked, done. No bundler, no framework.

## Usage examples

**Reading NHK news.** Drag-select an unknown word and get its reading, pitch accent, JLPT level and examples; a conjugated form like 食べさせられた is restored to 食べる with the conjugation explained. Save it with `Alt+J`, then review today's words in the evening with `Alt+N`.

**Watching Japanese YouTube.** Click words directly in the captions without pausing; use the sentence panel to replay a line; save whole sentences with timestamps and the original audio clip for review.

**Watching a Twitch stream.** Press `Alt+L` for live caption translation, follow along with the streamer, and save new words as you hear them.

**Browsing Japanese e-commerce sites.** Select ingredient or spec terms on a product page — brand and place-name readings resolve offline from the proper-noun layer instead of sending you to a search engine.

## How it compares

| | This extension | Online dictionary sites | Generic selection translators |
|---|---|---|---|
| Lookup flow | In-page selection, milliseconds | Switch tab, type manually | In-page selection |
| Works offline | ✅ Dictionary, pitch, kanji, names | ❌ | Usually needs a network API |
| Pitch accent | ✅ Every headword | Sometimes | ❌ |
| Deinflection | ✅ Automatic, with explanation | Manual | ❌ |
| Proper-noun readings | ✅ ~440k offline | Limited | ❌ |
| Clickable video captions | ✅ YouTube/Twitch/live | ❌ | Rare |
| Wordbook + spaced repetition | ✅ Built-in FSRS + audio cards | ❌ | Simple save lists |
| Data ownership | Local browser only | Cloud account | Cloud account |

## Screenshots

> 📸 Screenshots are being prepared for this repository. The extension UI includes: lookup popup with pitch accent, side-panel wordbook, FSRS review cards, YouTube subtitle panel, A–B loop studio, and the article difficulty radar. Maintainer screenshots will land in `docs/screenshots/` — contributions of real screenshots are very welcome!

## Shortcut cheat sheet

| Action | Result |
|---|---|
| Drag-select Japanese text | Translation popup (whole sentences auto-translate) |
| Double-click a word | Dictionary entry with reading, pitch, senses, examples |
| Click a YouTube caption word | Lookup without pausing the video |
| Copy a Japanese sentence | Sentence translation popup (copy still works) |
| `Alt+J` / ★ button | Save to wordbook (sense picker for polysemous words) |
| `Alt+B` | Open the wordbook side panel |
| `Alt+N` | Start review mode |
| `Alt+L` | Toggle live-caption translation on the current tab |

In review: `Space` flip, `Enter` = good, `1–4` grade, `Esc` exit, `/` search, `Ctrl/Cmd+Z` undo grade.

## How it works

```
manifest.json            MV3 manifest (Chrome 116+)
src/
  background/            Service worker: dictionary layers, storage engine, ASR, sync
  content/               Page integration: selection, bubbles, video & live adapters
  sidepanel/             Wordbook, FSRS review, practice modes, stats
  popup/  options/       Toolbar popup and settings
  lib/                   Dictionary core, morphology, study engine, export, TTS
  epub/  pdf/  media/    Built-in readers and the A–B media studio
  data/                  Offline dictionary data (JMdict/JMnedict/KANJIDIC2 derived)
test/                    20 test suites (node test/*.mjs)
```

Storage uses a 16-bucket sharded vocabulary store with dirty-bucket persistence, so saving a word writes kilobytes instead of the whole wordbook. Dictionary layers load lazily and cache in IndexedDB; the service worker stays light.

Run the tests:

```bash
node test/sw-lookup.test.mjs
node test/test-study.mjs
node test/test-practice-output.mjs
# …or any suite in test/
```

## Privacy

- Your wordbook, settings and reading history live in `chrome.storage.local` on your machine. Nothing is uploaded.
- Online translation fallbacks send only the text you selected to the provider you enabled.
- LLM API keys you enter are stored locally, stripped from sync payloads, and never sent to content scripts.

## Data & licenses

Code is MIT-licensed (see [LICENSE](LICENSE)). Dictionary data derives from EDRDG projects (JMdict, JMnedict, KANJIDIC2 — CC BY-SA 4.0), jmdict-cn, Tatoeba (CC BY 2.0 FR) and kanjium pitch data; bundled pdf.js is Apache-2.0 and JSZip is MIT. Full attributions: [DATA-LICENSES.md](DATA-LICENSES.md).

> Note on this source snapshot: binary assets (PNG icons, the compiled morphology table `morph-grammar.bin`, pdf.js CMap tables) are not included in the git tree. The extension runs without them — morphology falls back to the built-in deinflection engine and Chrome shows a default icon. See [docs/BINARY-ASSETS.md](docs/BINARY-ASSETS.md) for details and restore steps.

## Roadmap

- [ ] Chrome Web Store release
- [ ] Real screenshots & demo GIF in this README
- [ ] More video sites via the generic HTML5 adapter
- [ ] WebDAV wordbook sync
- [ ] Shadowing / dictation training loop

## Contributing

Issues and pull requests are welcome — bug reports with the site URL and selected text help the most. The codebase is zero-build vanilla JS: edit, reload the extension, run the relevant `test/*.mjs` suite.

## FAQ

**Chrome says the manifest is missing or unreadable. What went wrong?**
Almost always the wrong folder level. Click **Load unpacked** again and select the folder that **directly contains `manifest.json`** (`japanese-reading-assistant-main` from the ZIP, `japanese-reading-assistant` from git) — not its parent directory and not the `src` subfolder.

**I installed it but selecting Japanese text does nothing.**
Make sure the extension is enabled and pinned. On sites that aren't built in, right-click the page and choose "Enable on this site" once (or turn on all-sites mode in settings). If it still doesn't react, click the reload icon on the extension card at `chrome://extensions`, then refresh the page.

**Why is the icon a generic puzzle piece?**
This repository doesn't include binary assets such as PNG icons (see Data & licenses), so Chrome shows a default icon. Functionality is unaffected; [docs/BINARY-ASSETS.md](docs/BINARY-ASSETS.md) explains how to restore custom icons.

**The first lookup feels slow. Is that normal?**
Full dictionary shards load lazily and cache in IndexedDB: the first hit on a shard takes a moment, then lookups are millisecond-fast. The common-word layer is instant from the start.

**Does it work offline?**
Yes — dictionary, readings, pitch, kanji and proper nouns are all local. Online sources only add sentence translation and AI explanations, and degrade gracefully without a network.

**Which sites are supported?**
60+ Japanese site families out of the box; right-click → "Enable on this site" for anywhere else, or turn on all-sites mode in settings.

**Can I export to Anki?**
Yes — CSV/TSV files or direct AnkiConnect push with FSRS-state tags; video-saved words include audio clips. AnkiConnect requires Anki desktop to be running.

**Where is my wordbook stored? Is anything uploaded?**
In your browser's local storage (`chrome.storage.local`). Nothing is uploaded; use the side panel's JSON export/import to move between machines.

**Will updating erase my wordbook?**
No. The wordbook lives in browser storage, separate from the extension folder. Replace the folder, click reload, and your data is intact. Export a JSON backup first if you want extra safety.

---

<div align="center">

**If this extension helps your Japanese reading, a ⭐ star helps other learners find it.**

Made for people who learn Japanese from real news and real video — not just textbooks.

</div>
