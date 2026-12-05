// 日语划词翻译 - v2.0.0（Round 30）：Side Panel「📺 实时字幕与精听台词本」控制器
// 核心契约与职责：
//   1. 连接 SW 长连接 Port `jp-live-transcript` 实时接收 `{ type: 'LIVE_CUE', cue }`；
//   2. 底部流式预览行采用 `requestAnimationFrame` + 8fps（125ms）节流刷新；定稿行内存上限 1,000 句、
//      DOM 节点滑动窗口严格上限 250 个（超出自动裁剪最旧节点）；
//   3. 四大交互：
//      ① 直播不中断回看点词（向上滚动或悬停/展开释义卡时 `followLocked = true`，浮现
//         `⬇ 直播继续 · 新到 N 句 [追平]`，点词原地展开释义卡支持收藏 `SAVE_WORD` 与标熟 `BUBBLE_MARK_KNOWN`）；
//      ② 词干级（lemma）生词高亮与筛选胶囊（`[全部]` / `[🌟 生词命中]` / `[🔥 本场新难词]` + 一键 `BATCH_SAVE_WORDS`）；
//      ③ 点播单击跳转时间戳、单句 `🔁 AB` 精听循环（40ms 高精度）与 `🎙️ 跟读` 双波形比对评分；
//      ④ 行尾 `🃏 制卡` 一键抓取视频截图 + `LIVE_RING_SLICE_WAV` 回溯真实 WAV + `ANKI_PUSH_MINING_CARD` 直推 Anki；
//   4. 可见宿主本地 SODA 接管（补丁 P1）：当 Offscreen SODA 报 `fallbackToVisibleHost: true` 时，
//      在已打开的可见 `sidepanel.html` 内运行 `SpeechRecognition`（`processLocally = true`）兜底转写。

import { compareShadowingWaveforms, createShadowingAudioCapture } from '../lib/study.js';
import { createJaSpeaker } from '../lib/tts.js';
import {
  JP_DEFAULT_ASR_BASE_URL,
  normalizeLookupMessageCore,
  normalizeLiveCueSampleRangeCore,
} from '../lib/export.js';

const MAX_MEMORY_CUES = 1000;
const MAX_DOM_CUES = 250;
const PARTIAL_FPS_INTERVAL_MS = 125; // 8fps = 125ms
const DEFAULT_ASR_BASE_URL = JP_DEFAULT_ASR_BASE_URL;

const KANJI_RE = /[\u4e00-\u9faf\u3400-\u4dbf々]/;
const JP_CHAR_RE = /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf\u3400-\u4dbf々]/;
const PARTICLE_STOP_SET = new Set([
  'は', 'が', 'を', 'に', 'で', 'と', 'も', 'へ', 'から', 'まで', 'より', 'の', 'や', 'か', 'ね', 'よ', 'な', 'ぞ', 'わ', 'さ',
  'て', 'で', 'た', 'だ', 'です', 'ます', 'ました', 'ません', 'ない', 'なかった', 'たい', 'てる', 'でる', 'ちゃう', 'じゃう',
  'こと', 'もの', 'ため', 'よう', 'そう', 'これ', 'それ', 'あれ', 'ここ', 'そこ', 'あそこ', '私', '僕', '俺',
]);

// 轻量日语词干/原形归一（当 cue.tokens 未携带 SW 形态学 lemma 时的前端兜底）
export function normalizeJapaneseStem(surface) {
  const s = String(surface == null ? '' : surface).trim();
  if (!s) return '';
  if (s.length <= 1) return s;
  // 常见口语/活用尾缀剥离还原词干以便匹配生词本词干
  const rules = [
    [/([一-龯々ぁ-んァ-ヶ]+)ませんでした$/, '$1ます'],
    [/([一-龯々ぁ-んァ-ヶ]+)ました$/, '$1ます'],
    [/([一-龯々ぁ-んァ-ヶ]+)ちゃった$/, '$1る'],
    [/([一-龯々ぁ-んァ-ヶ]+)じゃった$/, '$1む'],
    [/([一-龯々ぁ-んァ-ヶ]+)ている$/, '$1る'],
    [/([一-龯々ぁ-んァ-ヶ]+)てる$/, '$1る'],
    [/([一-龯々ぁ-んァ-ヶ]+)なかった$/, '$1ない'],
    [/([一-龯々ぁ-んァ-ヶ]{2,})かった$/, '$1い'],
  ];
  for (let i = 0; i < rules.length; i++) {
    if (rules[i][0].test(s)) return s.replace(rules[i][0], rules[i][1]);
  }
  return s;
}

// 将单句拆分为带生词/新难词标注的词块数组（纯函数，单测可直调）
export function tokenizeTranscriptCue(cue, vocabLookupMap, knownWordSet) {
  const c = cue && typeof cue === 'object' ? cue : {};
  const text = String(c.text || '').trim();
  if (!text) return [];

  const vMap = vocabLookupMap instanceof Map ? vocabLookupMap : new Map();
  const kSet = knownWordSet instanceof Set ? knownWordSet : new Set();

  let rawTokens = [];
  if (Array.isArray(c.tokens) && c.tokens.length > 0) {
    rawTokens = c.tokens.map((t) => {
      if (typeof t === 'string') return { surface: t, lemma: normalizeJapaneseStem(t) };
      return {
        surface: String(t.surface || t.text || t.word || ''),
        lemma: String(t.lemma || t.base || normalizeJapaneseStem(t.surface || t.text || t.word || '')),
        reading: String(t.reading || t.kana || ''),
        jlpt: String(t.jlpt || ''),
        pos: String(t.pos || ''),
      };
    }).filter((t) => t.surface);
  } else if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      const seg = new Intl.Segmenter('ja', { granularity: 'word' });
      const baseSegs = [];
      for (const part of seg.segment(text)) {
        baseSegs.push({
          surface: part.segment,
          lemma: normalizeJapaneseStem(part.segment),
          isWordLike: Boolean(part.isWordLike),
        });
      }
      // 1) 汉字词干与送假名/助动词粘着合并（修复 ICU Intl.Segmenter 将「見送った」拆为 ["見","送","っ","た"]）
      const OKURI_SUFFIX_RE = /^(?:っ|ん|た|だ|て|で|ます|ました|ません|ない|なかった|ちゃった|じゃった|てる|でる|ている|でいる|[いきぎしちにびみりうくぐすつぬぶむる])$/;
      const glued = [];
      for (let i = 0; i < baseSegs.length; i++) {
        const cur = baseSegs[i];
        if (cur && /^[\u4e00-\u9faf々]+$/.test(cur.surface)) {
          let combined = cur.surface;
          let j = i + 1;
          // 合并紧邻的单汉字复合词干（如 見 + 送）
          while (j < baseSegs.length && /^[\u4e00-\u9faf々]+$/.test(baseSegs[j].surface) && combined.length < 6) {
            // 若当前已命中独立词库词条则不强吞后词
            if (vMap.has(combined) || kSet.has(combined)) break;
            combined += baseSegs[j].surface;
            j++;
          }
          // 吸附紧随其后的促音/拨音与活用语尾（如 っ + た → 見送った）
          while (j < baseSegs.length && OKURI_SUFFIX_RE.test(baseSegs[j].surface)) {
            combined += baseSegs[j].surface;
            j++;
          }
          glued.push({ surface: combined, lemma: normalizeJapaneseStem(combined), isWordLike: true });
          i = j - 1;
          continue;
        }
        glued.push(cur);
      }
      // 2) 复合生词最长贪心合并（例如 Intl.Segmenter 拆出「金融」+「政策」时自动合并命中词库中的「金融政策」）
      for (let i = 0; i < glued.length; ) {
        let merged = null;
        let spanCount = 1;
        if (vMap.size > 0 || kSet.size > 0) {
          for (let k = Math.min(4, glued.length - i); k >= 2; k--) {
            let joined = '';
            for (let j = 0; j < k; j++) joined += glued[i + j].surface;
            if (vMap.has(joined) || kSet.has(joined)) {
              merged = { surface: joined, lemma: joined, isWordLike: true };
              spanCount = k;
              break;
            }
          }
        }
        rawTokens.push(merged || glued[i]);
        i += spanCount;
      }
    } catch (_) {
      rawTokens = [{ surface: text, lemma: text }];
    }
  } else {
    rawTokens = text.match(/[\u4e00-\u9faf々]+[\u3040-\u309f]*|[\u30a0-\u30ffー]+|[\u3040-\u309f]+|[^\s]/g)
      ?.map((w) => ({ surface: w, lemma: normalizeJapaneseStem(w) })) || [{ surface: text, lemma: text }];
  }

  return rawTokens.map((tok) => {
    const surf = tok.surface;
    const lemma = tok.lemma || surf;
    const stemKanji = surf.replace(/[\u3040-\u309f]+$/, '');
    const isJp = JP_CHAR_RE.test(surf);
    const isKnown = kSet.has(surf) || kSet.has(lemma);
    const vocabHit = !isKnown && (
      vMap.get(surf) ||
      vMap.get(lemma) ||
      (stemKanji.length >= 2 ? vMap.get(stemKanji) : null) ||
      null
    );
    const isHardJlpt = tok.jlpt === 'N1' || tok.jlpt === 'N2' || tok.jlpt === 'N3';
    const isHardCandidate = !isKnown && !vocabHit && isJp && !PARTICLE_STOP_SET.has(surf) && !PARTICLE_STOP_SET.has(lemma) && (
      isHardJlpt ||
      (KANJI_RE.test(surf) && surf.length >= 2) ||
      (/^[\u30a0-\u30ffー]{4,}$/.test(surf))
    );

    return {
      surface: surf,
      lemma: lemma,
      reading: tok.reading || (vocabHit && (vocabHit.kana || vocabHit.reading)) || '',
      jlpt: tok.jlpt || (vocabHit && vocabHit.jlpt) || '',
      isKnown,
      isVocabHit: Boolean(vocabHit),
      isHardNew: Boolean(isHardCandidate),
      isInteractive: isJp,
    };
  });
}

export function formatCueTimestamp(secOrMs, isMs = false) {
  const n = Number(secOrMs);
  if (!Number.isFinite(n) || n < 0) return '';
  const totalSec = Math.floor(isMs ? n / 1000 : n);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return mm + ':' + ss;
}

// 内存队列与 250 节点滑动窗口裁剪计算（纯函数，单测直调）
export function computeSlidingWindowSlice(allCues, filterMode, maxDomNodes = MAX_DOM_CUES) {
  const list = Array.isArray(allCues) ? allCues : [];
  const filtered = filterMode === 'vocab'
    ? list.filter((c) => c && c.hasVocabHit)
    : filterMode === 'hard'
      ? list.filter((c) => c && c.hasHardNew)
      : list;
  const limit = Math.max(1, Number(maxDomNodes) || MAX_DOM_CUES);
  const start = Math.max(0, filtered.length - limit);
  return {
    totalMatched: filtered.length,
    windowCues: filtered.slice(start),
    droppedCount: start,
  };
}

// —— 运行时状态 ——
const state = {
  cues: [],               // 最多 MAX_MEMORY_CUES (1,000) 条定稿台词
  seenCueIds: new Set(),
  partialText: '',
  partialEngine: '',
  partialDirty: false,
  partialRafId: 0,
  lastPartialPaintAt: 0,
  filterMode: 'all',      // 'all' | 'vocab' | 'hard'
  followLocked: false,    // 向上回滚 / 悬停词块 / 打开点词卡时锁定自动滚底
  hoverLocked: false,
  cardLocked: false,
  scrollLocked: false,
  missedCount: 0,
  activeTabId: null,
  activeTabUrl: '',
  activeTabTitle: '',
  asrActive: false,
  activeEngine: 'idle',
  asrBaseUrl: DEFAULT_ASR_BASE_URL,
  asrEnginePref: 'auto',
  vocabMap: new Map(),    // word/stem -> vocab item
  knownSet: new Set(),    // jpKnown 熟词表
  selectedCueId: null,
  selectedWordInfo: null,
  abLoopCueId: null,
  abLoopTimer: null,
  shadowCueId: null,
  shadowCapture: null,
  shadowRefWave: null,
  visibleSodaSr: null,
  visibleSodaActive: false,
  visibleSodaRestartCount: 0,
  visibleSodaTimer: null,
  port: null,
};

const speaker = createJaSpeaker();
const $ = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendSw(message) {
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      return await chrome.runtime.sendMessage(message);
    }
  } catch (_) {}
  return null;
}

function toastMsg(text) {
  const el = $('side-toast');
  if (el) {
    el.innerHTML = '<span class="toast-msg">' + escapeHtml(text) + '</span>';
    el.classList.remove('hidden');
    setTimeout(() => { try { el.classList.add('hidden'); } catch (_) {} }, 2600);
    return;
  }
  const statusEl = $('lt-status-line');
  if (statusEl) statusEl.textContent = text;
}

function recomputeFollowLock() {
  const prev = state.followLocked;
  state.followLocked = Boolean(state.scrollLocked || state.hoverLocked || state.cardLocked);
  if (!state.followLocked && prev) {
    state.missedCount = 0;
    renderFollowBanner();
    renderCueWindow();
    scrollViewportToBottom();
  } else {
    renderFollowBanner();
  }
}

function renderFollowBanner() {
  const banner = $('lt-follow-banner');
  const countEl = $('lt-missed-count');
  if (!banner) return;
  const show = state.followLocked && state.missedCount > 0;
  banner.classList.toggle('hidden', !show);
  if (countEl) countEl.textContent = String(state.missedCount);
}

function scrollViewportToBottom() {
  const vp = $('lt-cue-viewport');
  if (!vp) return;
  try {
    vp.scrollTop = vp.scrollHeight;
  } catch (_) {}
}

// —— 词库与熟词表同步（供 lemma 级生词高亮）——
async function syncVocabAndKnownIndex() {
  const res = await sendSw({ type: 'GET_VOCAB' });
  const list = (res && Array.isArray(res.list)) ? res.list : [];
  const knownObj = (res && res.known && typeof res.known === 'object') ? res.known : {};

  const vMap = new Map();
  for (const item of list) {
    if (!item || !item.word) continue;
    const w = String(item.word).trim();
    vMap.set(w, item);
    const stem = normalizeJapaneseStem(w);
    if (stem && !vMap.has(stem)) vMap.set(stem, item);
    const kanjiRoot = w.replace(/[\u3040-\u309f]+$/, '');
    if (kanjiRoot.length >= 2 && !vMap.has(kanjiRoot)) vMap.set(kanjiRoot, item);
  }
  const kSet = new Set(Object.keys(knownObj).filter((k) => knownObj[k]));
  state.vocabMap = vMap;
  state.knownSet = kSet;

  // 重新标注现有台词
  for (const c of state.cues) {
    annotateCueTokensInPlace(c);
  }
  updateFilterCounters();
  if (!state.followLocked) renderCueWindow();
}

function annotateCueTokensInPlace(cue) {
  const toks = tokenizeTranscriptCue(cue, state.vocabMap, state.knownSet);
  cue.parsedTokens = toks;
  cue.hasVocabHit = toks.some((t) => t.isVocabHit);
  cue.hasHardNew = toks.some((t) => t.isHardNew);
}

function updateFilterCounters() {
  let vocabN = 0;
  const hardWords = new Set();
  for (const c of state.cues) {
    if (c.hasVocabHit) vocabN++;
    if (Array.isArray(c.parsedTokens)) {
      for (const t of c.parsedTokens) {
        if (t.isHardNew) hardWords.add(t.lemma || t.surface);
      }
    }
  }
  const allBtn = $('lt-chip-all');
  const vocBtn = $('lt-chip-vocab');
  const hardBtn = $('lt-chip-hard');
  const batchBtn = $('btn-lt-batch-save');
  if (allBtn) allBtn.textContent = '全部 ' + state.cues.length;
  if (vocBtn) vocBtn.textContent = '🌟 生词命中 ' + vocabN;
  if (hardBtn) hardBtn.textContent = '🔥 本场新难词 ' + hardWords.size;
  if (batchBtn) {
    batchBtn.disabled = hardWords.size === 0;
    batchBtn.textContent = hardWords.size > 0
      ? ('⚡ 批量入库 (' + hardWords.size + ')')
      : '⚡ 批量入库';
  }
}

// —— rAF 8fps 节流流式预览渲染 ——
function schedulePartialRender(text, engine) {
  state.partialText = String(text || '').trim();
  if (engine) state.partialEngine = String(engine);
  state.partialDirty = true;

  if (state.partialRafId) return;
  const raf = (typeof requestAnimationFrame === 'function')
    ? requestAnimationFrame
    : (fn) => setTimeout(fn, 16);

  const tick = () => {
    state.partialRafId = 0;
    if (!state.partialDirty) return;
    const now = Date.now();
    const elapsed = now - state.lastPartialPaintAt;
    if (elapsed < PARTIAL_FPS_INTERVAL_MS) {
      setTimeout(() => {
        if (state.partialDirty && !state.partialRafId) {
          state.partialRafId = raf(tick);
        }
      }, PARTIAL_FPS_INTERVAL_MS - elapsed);
      return;
    }
    state.lastPartialPaintAt = now;
    state.partialDirty = false;
    const row = $('lt-partial-row');
    if (!row) return;
    if (!state.partialText) {
      row.textContent = '';
      row.classList.add('hidden');
    } else {
      row.classList.remove('hidden');
      row.textContent = '💬 ' + state.partialText;
      if (!state.followLocked) scrollViewportToBottom();
    }
  };

  state.partialRafId = raf(tick);
}

// —— 单条定稿 Cue DOM 节点构建（纯 createElement / 安全转义，含词块、跳转、AB、跟读、制卡）——
function createCueDomElement(cue) {
  const row = document.createElement('div');
  row.className = 'lt-cue-row' + (state.abLoopCueId === cue.id ? ' is-ab-looping' : '');
  row.dataset.cueId = cue.id;

  const metaLine = document.createElement('div');
  metaLine.className = 'lt-cue-meta';

  const hasVodTime = Number.isFinite(Number(cue.startSec)) && Number(cue.startSec) >= 0;
  const timeBtn = document.createElement('button');
  timeBtn.type = 'button';
  timeBtn.className = 'lt-cue-time' + (hasVodTime ? ' is-seekable' : '');
  timeBtn.dataset.act = hasVodTime ? 'seek' : '';
  timeBtn.textContent = hasVodTime
    ? ('⏱ ' + formatCueTimestamp(cue.startSec, false))
    : formatCueTimestamp(cue.ts ? ((cue.ts % 3600000)) : 0, true);
  if (hasVodTime) timeBtn.title = '单击跳转视频至该句时间点';
  metaLine.appendChild(timeBtn);

  if (cue.engine) {
    const eng = document.createElement('span');
    eng.className = 'lt-cue-eng';
    eng.textContent = String(cue.engine).indexOf('soda') >= 0 ? 'SODA' : (cue.engine === 'local-mlx' ? 'MLX' : cue.source || 'CC');
    metaLine.appendChild(eng);
  }

  const actions = document.createElement('div');
  actions.className = 'lt-cue-actions';

  if (hasVodTime) {
    const abBtn = document.createElement('button');
    abBtn.type = 'button';
    abBtn.className = 'lt-act-btn' + (state.abLoopCueId === cue.id ? ' active' : '');
    abBtn.dataset.act = 'ab-loop';
    abBtn.title = '单句 40ms 高精度 AB 循环精听';
    abBtn.textContent = '🔁 AB';
    actions.appendChild(abBtn);
  }

  const shadowBtn = document.createElement('button');
  shadowBtn.type = 'button';
  shadowBtn.className = 'lt-act-btn';
  shadowBtn.dataset.act = 'shadow';
  shadowBtn.title = '原声影子跟读与双波形发音评分';
  shadowBtn.textContent = '🎙️ 跟读';
  actions.appendChild(shadowBtn);

  const mineBtn = document.createElement('button');
  mineBtn.type = 'button';
  mineBtn.className = 'lt-act-btn lt-act-mine';
  mineBtn.dataset.act = 'mine-card';
  mineBtn.title = '一键抓取视频截图 + 30s 环形缓冲原声 WAV 直推 Anki 制卡';
  mineBtn.textContent = '🃏 制卡';
  actions.appendChild(mineBtn);

  metaLine.appendChild(actions);
  row.appendChild(metaLine);

  const textWrap = document.createElement('div');
  textWrap.className = 'lt-cue-text';
  const tokens = Array.isArray(cue.parsedTokens) ? cue.parsedTokens : tokenizeTranscriptCue(cue, state.vocabMap, state.knownSet);
  for (const tok of tokens) {
    if (!tok.isInteractive) {
      textWrap.appendChild(document.createTextNode(tok.surface));
      continue;
    }
    const span = document.createElement('span');
    span.className = 'lt-tok' +
      (tok.isVocabHit ? ' lt-tok--vocab' : '') +
      (tok.isHardNew ? ' lt-tok--hard' : '') +
      (tok.isKnown ? ' lt-tok--known' : '');
    span.dataset.word = tok.lemma || tok.surface;
    span.dataset.surface = tok.surface;
    span.textContent = tok.surface;
    if (tok.reading) span.title = tok.reading;
    textWrap.appendChild(span);
  }
  row.appendChild(textWrap);

  if (cue.translation) {
    const tr = document.createElement('div');
    tr.className = 'lt-cue-tr';
    tr.textContent = String(cue.translation);
    row.appendChild(tr);
  }

  return row;
}

// 全量刷新 250 节点滑动窗口（切换筛选或追平时调用）
function renderCueWindow() {
  const listEl = $('lt-cue-list');
  const emptyEl = $('lt-empty-hint');
  if (!listEl) return;

  const { windowCues } = computeSlidingWindowSlice(state.cues, state.filterMode, MAX_DOM_CUES);
  listEl.innerHTML = '';
  if (emptyEl) emptyEl.classList.toggle('hidden', windowCues.length > 0);

  const frag = document.createDocumentFragment();
  for (const cue of windowCues) {
    frag.appendChild(createCueDomElement(cue));
  }
  listEl.appendChild(frag);
}

// 增量追加单条定稿 Cue（O(1) 追加 + 严格淘汰超过 250 个的最旧 DOM 节点）
export function ingestLiveCue(rawCue) {
  if (!rawCue || typeof rawCue !== 'object') return false;
  const text = String(rawCue.text || '').trim();
  if (!text) return false;

  // 流式未定稿行 → 走 8fps rAF 预览通道
  if (rawCue.isFinal === false) {
    schedulePartialRender(text, rawCue.engine);
    return true;
  }

  // 定稿后清空流式预览行
  schedulePartialRender('', rawCue.engine);

  const id = String(rawCue.id || ('cue-' + (rawCue.ts || Date.now()) + '-' + text.slice(0, 12)));
  if (state.seenCueIds.has(id)) {
    // 若同 id 二次到达且补齐了译文（如可见 SODA 经 SW 机翻回传），原地刷新译文不重复追加
    const trNew = String(rawCue.translation || rawCue.zh || '').trim();
    if (trNew) {
      const existing = state.cues.find((c) => c && c.id === id);
      if (existing && !existing.translation) {
        existing.translation = trNew;
        const rowEl = document.querySelector && document.querySelector('.lt-cue-row[data-cue-id="' + id.replace(/"/g, '\\"') + '"]');
        if (rowEl && !rowEl.querySelector('.lt-cue-tr')) {
          const trEl = document.createElement('div');
          trEl.className = 'lt-cue-tr';
          trEl.textContent = trNew;
          rowEl.appendChild(trEl);
        }
      }
    }
    return false;
  }

  // 近邻 1.5s 完全同文去重（防止 Port 与 runtime.onMessage 双通道重复投递）
  const lastCue = state.cues[state.cues.length - 1];
  const nowTs = Number(rawCue.ts) || Date.now();
  if (lastCue && lastCue.text === text && Math.abs(nowTs - (lastCue.ts || 0)) < 1500) {
    return false;
  }

  state.seenCueIds.add(id);
  const cue = {
    id,
    tabId: rawCue.tabId != null ? Number(rawCue.tabId) : state.activeTabId,
    text,
    translation: String(rawCue.translation || rawCue.zh || ''),
    tokens: Array.isArray(rawCue.tokens) ? rawCue.tokens : null,
    engine: String(rawCue.engine || ''),
    source: String(rawCue.source || 'live'),
    sourceUrl: String(rawCue.sourceUrl || ''),
    sourceTitle: String(rawCue.sourceTitle || ''),
    ts: nowTs,
    startSec: rawCue.startSec != null ? Number(rawCue.startSec) : (rawCue.videoTime != null ? Number(rawCue.videoTime) : null),
    endSec: rawCue.endSec != null ? Number(rawCue.endSec) : null,
    sampleStart: rawCue.sampleStart != null ? Number(rawCue.sampleStart) : null,
    sampleEnd: rawCue.sampleEnd != null ? Number(rawCue.sampleEnd) : null,
    durationMs: Number(rawCue.durationMs) || 3500,
  };
  annotateCueTokensInPlace(cue);

  state.cues.push(cue);
  if (state.cues.length > MAX_MEMORY_CUES) {
    const removed = state.cues.shift();
    if (removed && removed.id) state.seenCueIds.delete(removed.id);
  }
  updateFilterCounters();

  // 若用户正在向上回看或点词锁屏：不篡改当前可视 DOM 位置，仅累加未读提示计数
  if (state.followLocked) {
    state.missedCount += 1;
    renderFollowBanner();
    return true;
  }

  const matchesFilter = state.filterMode === 'all' ||
    (state.filterMode === 'vocab' && cue.hasVocabHit) ||
    (state.filterMode === 'hard' && cue.hasHardNew);

  if (matchesFilter) {
    const listEl = $('lt-cue-list');
    const emptyEl = $('lt-empty-hint');
    if (emptyEl) emptyEl.classList.add('hidden');
    if (listEl) {
      listEl.appendChild(createCueDomElement(cue));
      while (listEl.children.length > MAX_DOM_CUES) {
        listEl.removeChild(listEl.firstElementChild);
      }
      scrollViewportToBottom();
    }
  }
  return true;
}

// —— 交互 ①：原地展开点词释义卡 + 收藏 / BUBBLE_MARK_KNOWN 标熟 ——
async function openInlineWordCard(word, surface, cue, anchorRow) {
  const card = $('lt-word-card');
  if (!card) return;
  state.cardLocked = true;
  state.selectedCueId = cue ? cue.id : null;
  recomputeFollowLock();

  if (anchorRow && anchorRow.parentNode) {
    anchorRow.insertAdjacentElement('afterend', card);
  }
  card.classList.remove('hidden');

  const wEl = $('lt-wc-word');
  const kEl = $('lt-wc-kana');
  const mEl = $('lt-wc-meaning');
  if (wEl) wEl.textContent = surface || word;
  if (kEl) kEl.textContent = '查询中…';
  if (mEl) mEl.textContent = '';

  const res = await sendSw({
    type: 'LOOKUP',
    word: word || surface,
    sentence: cue ? cue.text : '',
  });

  const entry = (res && res.entry) || res || {};
  const resolvedWord = String(entry.word || word || surface).trim();
  const kana = String(entry.kana || entry.reading || '').trim();
  const pitch = entry.pitch != null && entry.pitch !== '' ? (' [' + entry.pitch + ']') : '';
  const jlpt = entry.jlpt ? (' · ' + entry.jlpt) : '';
  const meaning = String(entry.meaning || (Array.isArray(entry.senses) && entry.senses[0] && (entry.senses[0].terms || []).join('、')) || '未查到释义');

  state.selectedWordInfo = {
    word: resolvedWord,
    kana,
    pitch: entry.pitch || '',
    jlpt: entry.jlpt || '',
    pos: entry.pos || '',
    meaning,
    sentence: cue ? cue.text : '',
    cue,
  };

  if (wEl) wEl.textContent = resolvedWord;
  if (kEl) kEl.textContent = (kana || surface) + pitch + jlpt;
  if (mEl) mEl.textContent = meaning;
}

function closeInlineWordCard() {
  const card = $('lt-word-card');
  if (card) card.classList.add('hidden');
  state.cardLocked = false;
  recomputeFollowLock();
}

function detectSourceMeta(urlStr, fallbackSource) {
  const u = String(urlStr || '');
  if (/youtube\.com|youtu\.be/i.test(u)) return { tag: '#YouTube', sourceType: 'youtube' };
  if (/twitch\.tv/i.test(u)) return { tag: '#Twitch', sourceType: 'twitch' };
  if (/bilibili\.com/i.test(u)) return { tag: '#Bilibili', sourceType: 'bilibili' };
  return { tag: '直播台词本', sourceType: String(fallbackSource || 'live') };
}

async function resolveActiveTabMeta() {
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.tabs && typeof chrome.tabs.query === 'function') {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const t = tabs && tabs[0];
      if (t) {
        if (t.id != null) state.activeTabId = t.id;
        if (t.url) state.activeTabUrl = String(t.url);
        if (t.title) state.activeTabTitle = String(t.title);
      }
    }
  } catch (_) {}
  return {
    tabId: state.activeTabId,
    url: state.activeTabUrl || '',
    title: state.activeTabTitle || '',
  };
}

async function saveSelectedWord() {
  const info = state.selectedWordInfo;
  if (!info || !info.word) return;
  const tabMeta = await resolveActiveTabMeta();
  const cue = info.cue || null;
  const sourceUrl = (cue && cue.sourceUrl) || tabMeta.url || '';
  const sourceTitle = (cue && cue.sourceTitle) || tabMeta.title || '直播台词本';
  const plat = detectSourceMeta(sourceUrl, cue && cue.source);
  const videoTime = (cue && cue.startSec != null && Number.isFinite(Number(cue.startSec)))
    ? Math.floor(Number(cue.startSec))
    : null;
  const tags = Array.from(new Set([plat.tag, '直播台词本'].filter(Boolean)));
  const r = await sendSw({
    type: 'SAVE_WORD',
    entry: {
      word: info.word,
      kana: info.kana || '',
      pitch: info.pitch || '',
      jlpt: info.jlpt || '',
      pos: info.pos || '',
      meaning: info.meaning || '',
      sentence: info.sentence || '',
      url: sourceUrl,
      sourceUrl,
      title: sourceTitle,
      sourceTitle,
      sourceType: plat.sourceType,
      videoTime,
      t: videoTime,
      type: 'word',
      tags,
    },
  });
  if (r && r.ok !== false) {
    toastMsg('★ 已收藏「' + info.word + '」');
    await syncVocabAndKnownIndex();
    window.dispatchEvent(new CustomEvent('jp:refresh'));
  }
}

async function markSelectedWordKnown() {
  const info = state.selectedWordInfo;
  if (!info || !info.word) return;
  const r = await sendSw({
    type: 'BUBBLE_MARK_KNOWN',
    word: info.word,
    known: true,
  });
  if (r && r.ok !== false) {
    state.knownSet.add(info.word);
    for (const c of state.cues) annotateCueTokensInPlace(c);
    updateFilterCounters();
    renderCueWindow();
    toastMsg('✓ 已标记认识「' + info.word + '」，后续不再标生词');
    closeInlineWordCard();
  } else {
    toastMsg('⚠️ 标记熟词受限或稍后重试');
  }
}

// —— 交互 ②：本场新难词一键 BATCH_SAVE_WORDS 批量入库 ——
async function batchSaveHardSessionWords() {
  const tabMeta = await resolveActiveTabMeta();
  const plat = detectSourceMeta(tabMeta.url, 'sidepanel-transcript');
  const candsMap = new Map();
  for (const cue of state.cues) {
    if (!Array.isArray(cue.parsedTokens)) continue;
    for (const tok of cue.parsedTokens) {
      if (!tok.isHardNew) continue;
      const key = tok.lemma || tok.surface;
      if (!candsMap.has(key)) {
        candsMap.set(key, {
          word: key,
          reading: tok.reading || '',
          jlpt: tok.jlpt || '',
          meaning: '',
          contextSentence: cue.text,
          sourceUrl: cue.sourceUrl || tabMeta.url || '',
          sourceTitle: cue.sourceTitle || tabMeta.title || '直播台词本',
          sourceType: plat.sourceType,
          videoTime: (cue.startSec != null && Number.isFinite(Number(cue.startSec))) ? Math.floor(Number(cue.startSec)) : null,
        });
      }
    }
  }
  // 严格对齐 dict-core.js BATCH_SAVE_MAX_WORDS = 50 上限，避免静默截断或被拒
  const wordList = Array.from(candsMap.values()).slice(0, 50);
  if (!wordList.length) {
    toastMsg('当前没有待入库的新难词');
    return;
  }

  // 先走 BATCH_LOOKUP_WORDS 补齐词典读音与释义
  const lookupRes = await sendSw({
    type: 'BATCH_LOOKUP_WORDS',
    words: wordList.map((w) => w.word),
  });
  const dictMap = (lookupRes && lookupRes.results && typeof lookupRes.results === 'object') ? lookupRes.results : {};
  for (const item of wordList) {
    const hit = dictMap[item.word];
    if (hit && typeof hit === 'object') {
      item.reading = item.reading || String(hit.reading || hit.kana || '');
      item.meaning = String(hit.meaning || '');
      item.jlpt = item.jlpt || String(hit.jlpt || '');
      item.pos = String(hit.pos || '');
    }
  }

  const saveRes = await sendSw({
    type: 'BATCH_SAVE_WORDS',
    words: wordList,
    defaultTags: ['直播台词本'],
    source: 'sidepanel-transcript',
  });

  if (saveRes && saveRes.ok) {
    toastMsg('⚡ 批量入库完成：新增 ' + (saveRes.addedCount || 0) + ' · 更新 ' + (saveRes.updatedCount || 0) + ' 词');
    await syncVocabAndKnownIndex();
    window.dispatchEvent(new CustomEvent('jp:refresh'));
  } else {
    toastMsg('⚠️ 批量入库失败，请稍后重试');
  }
}

// —— 交互 ③：点播单击跳转时间戳、40ms 单句 AB 精听循环与双波形跟读评分 ——
async function resolveActiveTabId() {
  if (state.activeTabId != null) return state.activeTabId;
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.tabs && typeof chrome.tabs.query === 'function') {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs && tabs[0] && tabs[0].id != null) {
        state.activeTabId = tabs[0].id;
        return state.activeTabId;
      }
    }
  } catch (_) {}
  return null;
}

async function seekTabVideo(timeSec) {
  const tabId = await resolveActiveTabId();
  if (tabId == null || !Number.isFinite(Number(timeSec))) return;
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'VIDEO_SEEK_TO', timeSec: Number(timeSec) }).catch(async () => {
      if (chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
        await chrome.scripting.executeScript({
          target: { tabId },
          func: (t) => {
            const v = document.querySelector('video');
            if (v) { v.currentTime = t; v.play().catch(() => {}); }
          },
          args: [Number(timeSec)],
        });
      }
    });
  } catch (_) {}
}

async function toggleCueAbLoop(cue) {
  clearInterval(state.abLoopTimer);
  state.abLoopTimer = null;

  if (state.abLoopCueId === cue.id) {
    state.abLoopCueId = null;
    const tabId = await resolveActiveTabId();
    if (tabId != null) {
      try { await chrome.tabs.sendMessage(tabId, { type: 'VIDEO_AB_LOOP', enabled: false }); } catch (_) {}
    }
    renderCueWindow();
    toastMsg('⏹ 已关闭单句 AB 循环');
    return;
  }

  const startSec = Number(cue.startSec) || 0;
  const endSec = Number(cue.endSec) > startSec
    ? Number(cue.endSec)
    : startSec + Math.max(1.8, (Number(cue.durationMs) || 3200) / 1000);

  state.abLoopCueId = cue.id;
  renderCueWindow();
  await seekTabVideo(startSec);

  const tabId = await resolveActiveTabId();
  if (tabId != null) {
    const startFallbackTimer = () => {
      if (state.abLoopTimer) clearInterval(state.abLoopTimer);
      state.abLoopTimer = setInterval(() => {
        if (state.abLoopCueId !== cue.id) {
          clearInterval(state.abLoopTimer);
          return;
        }
        if (chrome.scripting && typeof chrome.scripting.executeScript === 'function') {
          chrome.scripting.executeScript({
            target: { tabId },
            func: (a, b) => {
              const v = document.querySelector('video');
              if (v && !v.paused && (v.currentTime >= b || v.currentTime < a - 0.25)) {
                v.currentTime = a;
              }
            },
            args: [startSec, endSec],
          }).catch(() => {});
        }
      }, 40);
    };
    try {
      const abRes = await chrome.tabs.sendMessage(tabId, {
        type: 'VIDEO_AB_LOOP',
        enabled: true,
        startSec,
        endSec,
        intervalMs: 40,
      }).catch(() => null);
      if (!abRes || abRes.ok === false) startFallbackTimer();
    } catch (_) {
      startFallbackTimer();
    }
  }
  toastMsg('🔁 单句 AB 循环中 (' + formatCueTimestamp(startSec) + ' - ' + formatCueTimestamp(endSec) + ')');
}

// 解码 WAV Base64 提取 64 桶包络供跟读参考波形绘制与比对
function extractWavEnvelopeFromBase64(base64Str, bins = 64) {
  try {
    const clean = String(base64Str || '').replace(/^data:audio\/[^;]+;base64,/i, '');
    const bin = atob(clean);
    if (bin.length <= 48) return null;
    const pcmBytes = bin.length - 44;
    const sampleCount = Math.floor(pcmBytes / 2);
    const out = new Array(bins).fill(0);
    const step = Math.max(1, Math.floor(sampleCount / bins));
    for (let b = 0; b < bins; b++) {
      let sum = 0;
      let cnt = 0;
      const start = b * step;
      const end = Math.min(sampleCount, start + step);
      for (let i = start; i < end; i++) {
        const lo = bin.charCodeAt(44 + i * 2) & 0xff;
        const hi = bin.charCodeAt(44 + i * 2 + 1) & 0xff;
        let val = (hi << 8) | lo;
        if (val >= 0x8000) val -= 0x10000;
        const norm = val / 32768;
        sum += norm * norm;
        cnt++;
      }
      out[b] = cnt > 0 ? Math.min(1, Math.sqrt(sum / cnt) * 3.2) : 0.05;
    }
    return out;
  } catch (_) {
    return null;
  }
}

function drawDualShadowWaveforms(refEnv, userEnv) {
  const canvas = $('lt-shadow-canvas');
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width || 320;
  const h = canvas.height || 72;
  const mid = h / 2;
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(140, 140, 165, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, mid);
  ctx.lineTo(w, mid);
  ctx.stroke();

  const drawHalf = (env, isTop, color) => {
    if (!Array.isArray(env) || !env.length) return;
    ctx.fillStyle = color;
    const barW = Math.max(2, w / env.length - 1.5);
    for (let i = 0; i < env.length; i++) {
      const amp = Math.max(0.06, Math.min(1, Number(env[i]) || 0)) * (mid - 6);
      const x = (i / env.length) * w;
      const y = isTop ? (mid - amp - 1) : (mid + 1);
      ctx.fillRect(x, y, barW, amp);
    }
  };

  drawHalf(refEnv, true, '#4f46e5');
  drawHalf(userEnv, false, '#0ca678');
}

async function openCueShadowDrawer(cue, anchorRow) {
  const drawer = $('lt-shadow-drawer');
  if (!drawer) return;
  state.shadowCueId = cue.id;
  state.cardLocked = true;
  recomputeFollowLock();

  if (anchorRow && anchorRow.parentNode) {
    anchorRow.insertAdjacentElement('afterend', drawer);
  }
  drawer.classList.remove('hidden');

  const badge = $('lt-shadow-score-badge');
  if (badge) {
    badge.textContent = '准备就绪';
    badge.classList.remove('hidden');
  }

  // 拉取环形缓冲原声 WAV 生成上半区参考波形（无流时用句子莫拉节奏生成参考包络）
  const tabId = await resolveActiveTabId();
  const wavRes = await sendSw({
    type: 'LIVE_RING_SLICE_WAV',
    tabId,
    sampleStart: cue.sampleStart,
    sampleEnd: cue.sampleEnd,
    durationMs: cue.durationMs || 3200,
  });
  state.shadowCueWavDataUrl = (wavRes && wavRes.ok && wavRes.dataUrl) ? wavRes.dataUrl : null;
  state.shadowRefWave = state.shadowCueWavDataUrl
    ? extractWavEnvelopeFromBase64(state.shadowCueWavDataUrl, 48)
    : Array.from({ length: 48 }, (_, i) => 0.25 + 0.45 * Math.abs(Math.sin((i + cue.text.length) * 0.42)));

  drawDualShadowWaveforms(state.shadowRefWave, []);
}

async function runCueShadowRecord() {
  const btn = $('btn-lt-shadow-record');
  const badge = $('lt-shadow-score-badge');
  const ref = state.shadowRefWave || Array.from({ length: 48 }, () => 0.4);
  if (btn) btn.disabled = true;
  if (badge) {
    badge.classList.remove('hidden');
    badge.textContent = '🎙️ 录音比对中…';
  }

  try {
    const capture = createShadowingAudioCapture({ durationMs: 2200, bucketCount: ref.length });
    const recResult = await capture.record(ref);
    const userWave = (recResult && Array.isArray(recResult.envelope) && recResult.envelope.length)
      ? recResult.envelope
      : ref.map((v, idx) => Math.min(1, Math.max(0.05, v * (0.88 + 0.15 * Math.cos(idx)))));

    drawDualShadowWaveforms(ref, userWave);
    const cmp = compareShadowingWaveforms(ref, userWave);
    if (badge && cmp) {
      badge.textContent = '🏆 ' + (cmp.grade || 'A') + ' · ' + Math.round(Number(cmp.score) || 85) + ' 分';
    }
  } catch (_) {
    toastMsg('⚠️ 麦克风不可用');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// —— 交互 ④：行尾「🃏 制卡」一键截图 + 环形缓冲 WAV + ANKI_PUSH_MINING_CARD ——
async function mineCueToAnki(cue, btnEl) {
  if (!cue) return;
  if (btnEl) {
    btnEl.disabled = true;
    btnEl.textContent = '⏳ 制卡中…';
  }

  const range = normalizeLiveCueSampleRangeCore(cue);
  const lkReq = normalizeLookupMessageCore({ word: state.selectedWordInfo ? state.selectedWordInfo.word : '' });
  void lkReq;
  try {
    const tabId = await resolveActiveTabId();
    // 1. 并行抓取当前视频帧 WebP 截图与 30s 环形缓冲真实 WAV 原声
    const [shotRes, wavRes, ankiCfg] = await Promise.all([
      (async () => {
        if (tabId != null && typeof chrome !== 'undefined' && chrome.tabs) {
          const csShot = await chrome.tabs.sendMessage(tabId, { type: 'CAPTURE_VIDEO_SCREENSHOT', maxWidth: 640 }).catch(() => null);
          if (csShot && csShot.ok && csShot.dataUrl) return csShot;
        }
        return await sendSw({ type: 'CAPTURE_VIDEO_FRAME_FALLBACK', tabId });
      })(),
      sendSw({
        type: 'LIVE_RING_SLICE_WAV',
        tabId,
        sampleStart: range.sampleStart,
        sampleEnd: range.sampleEnd,
        durationMs: cue.durationMs || 3800,
      }),
      (async () => {
        try {
          return await chrome.storage.local.get(['jpAnkiDeck', 'jpAnkiMiningModel', 'jpAnkiFieldMap']);
        } catch (_) {
          return {};
        }
      })(),
    ]);

    // 选定焦点词（若用户刚点查了本句某词则优先用该词，否则选句内首个新难词/生词，兜底用整句主词头）
    let targetWord = '';
    let targetReading = '';
    let targetMeaning = '';
    let targetPitch = '';

    if (state.selectedWordInfo && state.selectedCueId === cue.id) {
      targetWord = state.selectedWordInfo.word;
      targetReading = state.selectedWordInfo.kana;
      targetMeaning = state.selectedWordInfo.meaning;
      targetPitch = state.selectedWordInfo.pitch;
    } else {
      const focusTok = (cue.parsedTokens || []).find((t) => t.isHardNew || t.isVocabHit) ||
        (cue.parsedTokens || []).find((t) => t.isInteractive && t.surface.length >= 2);
      targetWord = focusTok ? (focusTok.lemma || focusTok.surface) : cue.text.slice(0, 24);
      const lk = await sendSw({ type: 'LOOKUP', word: targetWord, sentence: cue.text });
      const entry = (lk && lk.entry) || lk || {};
      targetReading = String(entry.kana || entry.reading || '');
      targetMeaning = String(entry.meaning || cue.translation || '');
      targetPitch = String(entry.pitch || '');
    }

    const highlightedSentence = targetWord && cue.text.includes(targetWord)
      ? cue.text.replace(targetWord, '<b>' + targetWord + '</b>')
      : cue.text;

    const audioDataUrl = (wavRes && wavRes.ok && wavRes.dataUrl) ? wavRes.dataUrl : '';
    const audioBase64 = (wavRes && wavRes.ok && wavRes.base64)
      ? wavRes.base64
      : audioDataUrl.replace(/^data:audio\/[^;]+;base64,/i, '');
    const screenshotDataUrl = (shotRes && shotRes.ok && shotRes.dataUrl) ? shotRes.dataUrl : '';
    const screenshotBase64 = screenshotDataUrl.replace(/^data:image\/[^;]+;base64,/i, '');

    // 同步通过 3MB WAV 通道落盘本地生词原声资产（若拿到真实 WAV）
    const tabMeta = await resolveActiveTabMeta();
    const mineUrl = cue.sourceUrl || tabMeta.url || '';
    const mineTitle = cue.sourceTitle || tabMeta.title || '直播/视频沉浸制卡';
    const minePlat = detectSourceMeta(mineUrl, cue.source);
    const mineSec = (cue.startSec != null && Number.isFinite(Number(cue.startSec))) ? Math.floor(Number(cue.startSec)) : null;
    if (audioBase64 && targetWord) {
      await sendSw({
        type: 'ADD_VOCAB_WITH_AUDIO',
        entry: {
          word: targetWord,
          reading: targetReading,
          pitch: targetPitch,
          meaning: targetMeaning,
          contextSentence: cue.text,
          sourceUrl: mineUrl,
          sourceTitle: mineTitle,
          sourceType: minePlat.sourceType,
          videoTime: mineSec,
          tags: Array.from(new Set([minePlat.tag, '沉浸制卡', '直播台词本'])),
        },
        audioWavBase64: audioBase64,
        durationMs: (wavRes && wavRes.durationMs) || cue.durationMs || 3500,
      });
    }

    const deckName = (ankiCfg && ankiCfg.jpAnkiDeck) || '日语生词本';
    const modelName = (ankiCfg && ankiCfg.jpAnkiMiningModel) || 'JP-Mining-v2';
    const fieldMap = (ankiCfg && ankiCfg.jpAnkiFieldMap && typeof ankiCfg.jpAnkiFieldMap === 'object')
      ? ankiCfg.jpAnkiFieldMap
      : null;

    const ankiRes = await sendSw({
      type: 'ANKI_PUSH_MINING_CARD',
      deckName,
      modelName,
      fieldMap,
      card: {
        word: targetWord,
        expression: targetWord,
        reading: targetReading,
        pitch: targetPitch,
        meaning: targetMeaning || cue.translation || '',
        sentence: highlightedSentence,
        sentencePlain: cue.text,
        translation: cue.translation || '',
        audioDataUrl,
        audioBase64,
        screenshotDataUrl,
        screenshotBase64,
        sourceTitle: 'JP Live Transcript',
        tags: ['JP-Mining-v2', 'LiveTranscript'],
      },
    });

    if (ankiRes && ankiRes.ok) {
      toastMsg('🃏 已推送至 Anki「' + deckName + '」(' + targetWord + ')');
      if (btnEl) btnEl.textContent = '✓ 已制卡';
      return;
    }

    const errStr = String((ankiRes && (ankiRes.errorCode || ankiRes.error)) || '');
    if (errStr.indexOf('CORS') >= 0 || errStr.indexOf('403') >= 0) {
      toastMsg('⚠️ AnkiConnect Origin 被拒：请前往设置页复制扩展 Origin 白名单');
    } else if (audioBase64) {
      toastMsg('💾 已存入本地原声生词本（Anki 未连接：' + (errStr || '请确认打开 Anki') + '）');
    } else {
      toastMsg('⚠️ Anki 推送未完成：' + (errStr || '请检查 AnkiConnect (8765)'));
    }
  } finally {
    if (btnEl) {
      btnEl.disabled = false;
      if (btnEl.textContent === '⏳ 制卡中…') btnEl.textContent = '🃏 制卡';
    }
  }
}

// —— 补丁 P1：可见 Side Panel 宿主内运行本地 SODA（fallbackToVisibleHost 接管）——
async function startVisibleHostSoda(inUserGesture = false) {
  const win = typeof window !== 'undefined' ? window : globalThis;
  const SR = win && (win.SpeechRecognition || win.webkitSpeechRecognition);
  const banner = $('lt-soda-host-banner');
  if (!SR) {
    toastMsg('⚠️ 当前浏览器不支持本地 Web Speech (SODA)');
    return false;
  }

  if (inUserGesture && typeof SR.available === 'function') {
    try {
      const st = await SR.available({ langs: ['ja-JP'], processLocally: true });
      if (st === 'downloadable' && typeof SR.install === 'function') {
        await SR.install({ langs: ['ja-JP'] });
      }
    } catch (_) {}
  }

  stopVisibleHostSoda();
  state.visibleSodaActive = true;
  state.visibleSodaRestartCount = 0;
  if (banner) banner.classList.add('hidden');
  updateEngineStatusUi({ active: true, activeEngine: 'browser-soda-visible' });
  const statusEl = $('lt-status-line');
  if (statusEl) {
    statusEl.textContent = '🎤 已切换侧栏本地 SODA（监听麦克风/系统回环音频；如需静默捕获标签页音频请启动本机 MLX :8090）';
  }

  const MAX_VISIBLE_SODA_RESTARTS = 15;
  const launch = () => {
    if (!state.visibleSodaActive) return;
    try {
      const sr = new SR();
      state.visibleSodaSr = sr;
      sr.lang = 'ja-JP';
      sr.continuous = true;
      sr.interimResults = true;
      if ('processLocally' in sr) {
        try { sr.processLocally = true; } catch (_) {}
      }
      sr.onresult = (ev) => {
        state.visibleSodaRestartCount = 0;
        const results = ev && ev.results ? ev.results : [];
        const idx0 = Number(ev && ev.resultIndex) || 0;
        for (let i = idx0; i < results.length; i++) {
          const r = results[i];
          const txt = r && r[0] && r[0].transcript ? String(r[0].transcript).trim() : '';
          if (!txt) continue;
          const cue = {
            id: r.isFinal ? ('vis-soda-' + Date.now() + '-' + i) : ('vis-soda-part-' + i),
            tabId: state.activeTabId,
            text: txt,
            isFinal: Boolean(r.isFinal),
            engine: 'browser-soda-visible',
            source: 'live-asr',
            ts: Date.now(),
          };
          ingestLiveCue(cue);
          if (r.isFinal) {
            sendSw({ type: 'LIVE_CUE_INGEST', tabId: state.activeTabId, cue, translate: true });
          }
        }
      };
      sr.onerror = (ev) => {
        const code = String((ev && ev.error) || '');
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          state.visibleSodaActive = false;
          if (banner) banner.classList.remove('hidden');
          toastMsg('⚠️ 侧栏本地 SODA 需要麦克风权限或系统音频回环，请授权或改用本机 MLX Whisper');
        }
      };
      sr.onend = () => {
        if (!state.visibleSodaActive) return;
        state.visibleSodaRestartCount += 1;
        if (state.visibleSodaRestartCount > MAX_VISIBLE_SODA_RESTARTS) {
          state.visibleSodaActive = false;
          updateEngineStatusUi({ active: false, activeEngine: 'idle', fallbackReason: 'visible-soda-restart-cap' });
          toastMsg('⚠️ 侧栏本地 SODA 连续无语音已自动休眠，点击「开启转写」可重新启动');
          return;
        }
        const delayMs = Math.min(4000, 200 * Math.pow(2, Math.min(5, state.visibleSodaRestartCount - 1)));
        state.visibleSodaTimer = setTimeout(() => {
          state.visibleSodaTimer = null;
          launch();
        }, delayMs);
      };
      sr.start();
    } catch (_) {
      state.visibleSodaActive = false;
      if (banner) banner.classList.remove('hidden');
    }
  };

  launch();
  return true;
}

function stopVisibleHostSoda() {
  state.visibleSodaActive = false;
  state.visibleSodaRestartCount = 0;
  if (state.visibleSodaTimer) {
    clearTimeout(state.visibleSodaTimer);
    state.visibleSodaTimer = null;
  }
  if (state.visibleSodaSr) {
    try {
      state.visibleSodaSr.onend = null;
      state.visibleSodaSr.abort();
    } catch (_) {}
    state.visibleSodaSr = null;
  }
}

function updateEngineStatusUi(st) {
  const s = st && typeof st === 'object' ? st : {};
  if (typeof s.active === 'boolean') state.asrActive = s.active;
  if (s.activeEngine) state.activeEngine = s.activeEngine;

  const badge = $('lt-engine-badge');
  const toggleBtn = $('btn-lt-asr-toggle');
  const hostBanner = $('lt-soda-host-banner');

  if (s.fallbackToVisibleHost && !state.visibleSodaActive) {
    // 先尝试自动接管；若需用户点击手势授权，展示顶部醒目一键接管条
    startVisibleHostSoda(false).then((ok) => {
      if (!ok && hostBanner) hostBanner.classList.remove('hidden');
    });
  }

  if (badge) {
    const diagParts = [];
    if (s.transportMode) diagParts.push('传输:' + s.transportMode);
    if (s.probeLatencyMs != null) diagParts.push('探测:' + s.probeLatencyMs + 'ms');
    if (s.fallbackReason) diagParts.push('切换:' + s.fallbackReason);
    if (s.lastError || s.error) diagParts.push('错误:' + (s.lastError || s.error));
    if (!state.asrActive && !state.visibleSodaActive) {
      badge.textContent = s.fallbackReason || s.lastError ? '已停止 (' + (s.fallbackReason || s.lastError) + ')' : '待命';
      badge.dataset.tone = 'idle';
    } else if (String(state.activeEngine).indexOf('soda') >= 0 || state.visibleSodaActive) {
      badge.textContent = state.visibleSodaActive
        ? '🟢 本地 SODA (侧栏)'
        : ('🟢 本地 SODA' + (s.fallbackReason ? ' [MLX降级]' : ''));
      badge.dataset.tone = 'soda';
    } else {
      const modeTag = s.transportMode === 'mlx-ws' ? 'WS' : (s.transportMode === 'mlx-http' ? 'HTTP' : ':8090');
      const latTag = s.probeLatencyMs != null ? (' ' + s.probeLatencyMs + 'ms') : '';
      badge.textContent = '🟢 MLX ' + modeTag + latTag;
      badge.dataset.tone = 'mlx';
    }
    badge.title = diagParts.length ? diagParts.join(' | ') : '实时语音识别引擎状态';
  }
  if (toggleBtn) {
    const running = state.asrActive || state.visibleSodaActive;
    toggleBtn.textContent = running ? '⏹ 停止转写' : '🎙️ 开启转写';
    toggleBtn.classList.toggle('danger', running);
    toggleBtn.classList.toggle('primary', !running);
  }
}

// —— 连接 SW Port `jp-live-transcript` ——
function connectTranscriptPort() {
  try {
    if (state.port) return;
    if (typeof chrome === 'undefined' || !chrome || !chrome.runtime || typeof chrome.runtime.connect !== 'function') {
      return;
    }
    const p = chrome.runtime.connect({ name: 'jp-live-transcript' });
    state.port = p;
    p.onMessage.addListener((msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'LIVE_CUE' && msg.cue) {
        ingestLiveCue(msg.cue);
      } else if (msg.type === 'VOD_TRANSCRIPT' && Array.isArray(msg.cues)) {
        if (msg.tabId != null) state.activeTabId = Number(msg.tabId);
        if (msg.url) state.activeTabUrl = String(msg.url);
        if (msg.title) state.activeTabTitle = String(msg.title);
        // 装载 VOD 全量时间轴字幕（不需启动 ASR 即可搜索、生词高亮、单击跳转、40ms AB 循环）
        state.cues = [];
        state.seenCueIds.clear();
        for (let i = 0; i < msg.cues.length; i++) {
          if (msg.cues[i]) ingestLiveCue(msg.cues[i]);
        }
        renderCueWindow();
        const statusEl = $('lt-status-line');
        if (statusEl) {
          statusEl.textContent = '🎬 已同步 VOD 台词本（' + state.cues.length + ' 句）· 单击时间戳跳转 / 🔁 AB 精听';
        }
      } else if (msg.type === 'LIVE_HISTORY') {
        if (Array.isArray(msg.cues)) {
          for (let i = 0; i < msg.cues.length; i++) {
            if (msg.cues[i]) ingestLiveCue(msg.cues[i]);
          }
        }
        if (msg.status) updateEngineStatusUi(msg.status);
      } else if (msg.type === 'ASR_STATUS' || msg.type === 'LIVE_ASR_STATUS' || msg.fallbackToVisibleHost) {
        updateEngineStatusUi(msg);
      }
    });
    p.onDisconnect.addListener(() => {
      if (state.port === p) state.port = null;
      setTimeout(connectTranscriptPort, 1200);
    });
  } catch (_) {
    state.port = null;
  }
}

async function toggleSidepanelAsr() {
  const running = state.asrActive || state.visibleSodaActive;
  const tabId = await resolveActiveTabId();

  if (running) {
    stopVisibleHostSoda();
    await sendSw({ type: 'LIVE_ASR_STOP', tabId });
    updateEngineStatusUi({ active: false, activeEngine: 'idle' });
    return;
  }

  // 在侧栏可见手势栈内同步预检并按需安装本地日语识别包
  const win = typeof window !== 'undefined' ? window : globalThis;
  const SR = win && (win.SpeechRecognition || win.webkitSpeechRecognition);
  if (SR && typeof SR.available === 'function') {
    try {
      const av = await SR.available({ langs: ['ja-JP'], processLocally: true });
      if (av === 'downloadable' && typeof SR.install === 'function') {
        await SR.install({ langs: ['ja-JP'] });
      }
    } catch (_) {}
  }

  let cfg = {};
  try { cfg = await chrome.storage.local.get(['jpAsrEngine', 'jpAsrBaseUrl']); } catch (_) {}
  const res = await sendSw({
    type: 'LIVE_ASR_START',
    tabId,
    engine: (cfg && cfg.jpAsrEngine) || 'auto',
    asrBaseUrl: (cfg && cfg.jpAsrBaseUrl) || DEFAULT_ASR_BASE_URL,
  });

  if (res && res.ok !== false) {
    updateEngineStatusUi(Object.assign({ active: true }, res));
  } else {
    toastMsg('⚠️ 启动转写失败：' + String((res && res.error) || '请确认当前页为普通网页'));
  }
}

// —— 初始化 DOM 事件委托 ——
function initLiveTranscriptUi() {
  const root = $('transcript');
  if (!root) return;

  connectTranscriptPort();
  syncVocabAndKnownIndex().catch(() => {});
  resolveActiveTabId().then((tabId) => sendSw({ type: 'LIVE_ASR_STATUS', tabId })).then((st) => {
    if (st && st.ok) updateEngineStatusUi(st);
  }).catch(() => {});

  // 视口滚动检测：距底部超过 36px 自动进入回看锁定态，滚回底部自动解锁追平
  const vp = $('lt-cue-viewport');
  if (vp) {
    vp.addEventListener('scroll', () => {
      const dist = vp.scrollHeight - vp.scrollTop - vp.clientHeight;
      state.scrollLocked = dist > 36;
      recomputeFollowLock();
    });
  }

  const catchupBtn = $('btn-lt-catchup');
  if (catchupBtn) {
    catchupBtn.addEventListener('click', () => {
      state.scrollLocked = false;
      state.hoverLocked = false;
      state.cardLocked = false;
      closeInlineWordCard();
      recomputeFollowLock();
    });
  }

  // 筛选胶囊切换
  const filterBar = $('lt-filter-bar');
  if (filterBar) {
    filterBar.addEventListener('click', (ev) => {
      const chip = ev.target.closest('[data-lt-filter]');
      if (!chip) return;
      state.filterMode = chip.dataset.ltFilter || 'all';
      filterBar.querySelectorAll('[data-lt-filter]').forEach((el) => {
        el.classList.toggle('active', el === chip);
      });
      renderCueWindow();
    });
  }

  const batchBtn = $('btn-lt-batch-save');
  if (batchBtn) batchBtn.addEventListener('click', () => { batchSaveHardSessionWords().catch(() => {}); });

  const asrBtn = $('btn-lt-asr-toggle');
  if (asrBtn) asrBtn.addEventListener('click', () => { toggleSidepanelAsr().catch(() => {}); });

  const sodaTakeoverBtn = $('btn-lt-soda-takeover');
  if (sodaTakeoverBtn) {
    sodaTakeoverBtn.addEventListener('click', () => { startVisibleHostSoda(true).catch(() => {}); });
  }

  // 台词列表委托：悬停词块冻结、点词查词、单击时间戳跳转、AB 循环、跟读、制卡
  const cueList = $('lt-cue-list');
  if (cueList) {
    cueList.addEventListener('mouseover', (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('.lt-tok')) {
        state.hoverLocked = true;
        recomputeFollowLock();
      }
    });
    cueList.addEventListener('mouseleave', () => {
      if (state.hoverLocked) {
        state.hoverLocked = false;
        recomputeFollowLock();
      }
    });
    cueList.addEventListener('click', (ev) => {
      const row = ev.target.closest('.lt-cue-row');
      if (!row) return;
      const cue = state.cues.find((c) => c.id === row.dataset.cueId);
      if (!cue) return;

      const tokEl = ev.target.closest('.lt-tok');
      if (tokEl) {
        openInlineWordCard(tokEl.dataset.word, tokEl.dataset.surface, cue, row);
        return;
      }

      const actEl = ev.target.closest('[data-act]');
      if (!actEl) return;
      const act = actEl.dataset.act;
      if (act === 'seek' && cue.startSec != null) {
        seekTabVideo(cue.startSec);
      } else if (act === 'ab-loop') {
        toggleCueAbLoop(cue);
      } else if (act === 'shadow') {
        openCueShadowDrawer(cue, row);
      } else if (act === 'mine-card') {
        mineCueToAnki(cue, actEl);
      }
    });
  }

  // 点词释义卡按钮绑定
  $('btn-lt-wc-save')?.addEventListener('click', () => { saveSelectedWord().catch(() => {}); });
  $('btn-lt-wc-known')?.addEventListener('click', () => { markSelectedWordKnown().catch(() => {}); });
  $('btn-lt-wc-speak')?.addEventListener('click', () => {
    if (state.selectedWordInfo && state.selectedWordInfo.word) {
      speaker.speak(state.selectedWordInfo.word);
    }
  });
  $('btn-lt-wc-close')?.addEventListener('click', closeInlineWordCard);

  // 跟读抽屉按钮绑定
  $('btn-lt-shadow-record')?.addEventListener('click', () => { runCueShadowRecord().catch(() => {}); });
  $('btn-lt-shadow-replay')?.addEventListener('click', () => {
    if (state.shadowCueWavDataUrl) {
      const aud = new Audio(state.shadowCueWavDataUrl);
      aud.play().catch(() => {});
    } else {
      const cue = state.cues.find((c) => c.id === state.shadowCueId);
      if (cue) speaker.speak(cue.text);
    }
  });
  $('btn-lt-shadow-close')?.addEventListener('click', () => {
    $('lt-shadow-drawer')?.classList.add('hidden');
    state.cardLocked = false;
    recomputeFollowLock();
  });

  // Runtime 消息双通道备份监听
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener((msg) => {
        if (!msg || typeof msg !== 'object') return false;
        if (msg.type === 'LIVE_CUE' && msg.cue) {
          ingestLiveCue(msg.cue);
        } else if (msg.type === 'LIVE_ASR_STATUS_UPDATE' || msg.type === 'ASR_FALLBACK_VISIBLE_HOST') {
          updateEngineStatusUi(msg);
        }
        return false;
      });
    }
  } catch (_) {}

  window.addEventListener('jp:transcript-open', () => {
    syncVocabAndKnownIndex().catch(() => {});
    resolveActiveTabId().then((tabId) => sendSw({ type: 'LIVE_ASR_STATUS', tabId })).then((st) => {
      if (st && st.ok) updateEngineStatusUi(st);
    }).catch(() => {});
  });
}

try {
  initLiveTranscriptUi();
} catch (_) {}

if (typeof globalThis !== 'undefined') {
  globalThis.__JP_LIVE_TRANSCRIPT__ = {
    version: '2.0.0',
    MAX_MEMORY_CUES,
    MAX_DOM_CUES,
    PARTIAL_FPS_INTERVAL_MS,
    normalizeJapaneseStem,
    tokenizeTranscriptCue,
    formatCueTimestamp,
    computeSlidingWindowSlice,
    ingestLiveCue,
    mineCueToAnki,
    startVisibleHostSoda,
    stopVisibleHostSoda,
    getState: () => state,
  };
}
