// v2.0 (100% Free) 全链路集成回归测试（纯 Node，零外网依赖）
// 用法：node test/test-v2-upgrades.mjs
// 覆盖 8 大领域：
//   1. 形态学活用还原 + 互联网/X/VTuber 俚语词库 + 口语长音归一（dict-core.js + jmdict-common.json）
//   2. 罗马字转假名增强（romaji.js）
//   3. 东京式高低音调可视化与假名查词音调兜底（study.js / dict-core.js / content.js）
//   4. FSRS-4.5 S0(G) 初始稳定性 + 10 分钟短期重学 + 预览 + 纠错队列 + REVIEW_UNDO + 收藏元数据/自动标签
//   5. 100% 免费批量翻译（BATCH_TRANSLATE_SENTENCES）+ L2 缓存 + 免费神经 TTS + Offscreen 播放与回退
//   6. X (x.com) 原生阅读引擎（tweetText / 暗色背景自适应 / 批量双语 / 内联 訳 按钮）+ Shift 悬停查词
//   7. YouTube/Twitch VOD 交互双语字幕引擎 + 快捷键 + 自动暂停/恢复 + 直播防闪烁前缀容错 + ASR 生命周期
//   8. 100% 免费增强导出（含音调/JLPT/完整例句/带时间戳原址链接）

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

import { romajiToHira, isRomajiQuery } from '../src/lib/romaji.js';
import {
  pitchMorae, pitchPattern, previewFsrsIntervals, formatFsrsInterval, buildTodayQueue,
} from '../src/lib/study.js';
import {
  formatSourceUrlWithTime, toAnkiCsv, toAnkiTsvEnriched, toMarkdown,
} from '../src/lib/export.js';
import { createJaSpeaker, speakJapanese, stopJapanese } from '../src/lib/tts.js';

const require = createRequire(import.meta.url);
const DICT_CORE = require('../src/lib/dict-core.js');
const VIDEO_KIT = require('../src/content/content-video.js');
const LIVE_KIT = require('../src/content/content-live.js');
const NEWS_KIT = require('../src/content/content-news.js');
const OFFSCREEN_REC = require('../src/background/offscreen.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0;
let fail = 0;
function ok(cond, label, detail) {
  if (cond) {
    pass++;
    console.log('  ✓ ' + label);
  } else {
    fail++;
    console.error('  ✗ ' + label + (detail ? ' :: ' + detail : ''));
    process.exitCode = 1;
  }
}

// ---------------------------------------------------------------------------
// 1. Deinflection + Slang Lexicon + Spoken Normalizer (real jmdict-common.json)
// ---------------------------------------------------------------------------
console.log('== 1. 活用还原 + 互联网/X 俚语词库 + 口语长音归一 ==');
{
  const commonJson = JSON.parse(read('src/data/jmdict-common.json'));
  const dict = new Map();
  for (const e of commonJson.e) {
    for (const w of (e.w || [])) if (!dict.has(w)) dict.set(w, e);
    for (const k of (e.k || [])) if (!dict.has(k)) dict.set(k, e);
  }

  const expectLemma = (surface, wantLemma) => {
    const res = DICT_CORE.localDictLookupInflected(surface, dict);
    const got = res && res.lemma;
    ok(got === wantLemma, `活用还原 ${surface} → ${wantLemma}`, `got=${got}`);
  };

  expectLemma('書きます', '書く');
  expectLemma('飲みました', '飲む');
  expectLemma('話しません', '話す');
  expectLemma('買いたい', '買う');
  expectLemma('行こう', '行く');
  expectLemma('読めば', '読む');
  expectLemma('泳ぎます', '泳ぐ');
  expectLemma('知らん', '知る');
  expectLemma('分からん', '分かる');
  expectLemma('やべー', 'やばい');
  expectLemma('見とけ', '見る');
  expectLemma('やってみて', 'やる');
  expectLemma('わかんなかった', 'わかる');

  // 零误命中：高频口语/する动词不得误中名词/数词
  expectLemma('します', 'する');
  expectLemma('してる', 'する');
  expectLemma('してない', 'する');
  expectLemma('やっとく', 'やる');
  expectLemma('行っちゃう', '行く');

  // 俚语词库
  ok(DICT_CORE.JP_SLANG_LEXICON && Object.keys(DICT_CORE.JP_SLANG_LEXICON).length >= 150,
    `JP_SLANG_LEXICON 词条规模达标 (${Object.keys(DICT_CORE.JP_SLANG_LEXICON || {}).length} ≥ 150)`);
  for (const w of ['草', 'www', 'てぇてぇ', '推し', 'ガチ', 'エモい', 'バズる', 'ワンチャン', 'それな', 'スパチャ']) {
    const hit = DICT_CORE.lookupSlangEntry(w);
    ok(Boolean(hit && hit.meaning), `俚语命中 ${w} → ${hit && hit.meaning}`);
  }

  // 口语长音/促音归一
  const normSugee = DICT_CORE.normalizeSpokenJapanese('すげえええ');
  ok(normSugee === 'すごい', `口语归一 すげえええ === すごい (${JSON.stringify(normSugee)})`);
  const normYaba = DICT_CORE.normalizeSpokenJapanese('やばっ');
  ok(normYaba === 'やばい', `口语归一 やばっ === やばい (${JSON.stringify(normYaba)})`);
  const normAri = DICT_CORE.normalizeSpokenJapanese('ありがとーー');
  ok(normAri === 'ありがとう', `口语归一 ありがとーー === ありがとう (${JSON.stringify(normAri)})`);
}

// ---------------------------------------------------------------------------
// 2. Romaji v2
// ---------------------------------------------------------------------------
console.log('== 2. 罗马字转假名增强 (romaji.js) ==');
{
  const cases = [
    ['konna', 'こんな'],
    ['onna', 'おんな'],
    ["kin'youbi", 'きんようび'],
    ["tan'i", 'たんい'],
    ['matcha', 'まっちゃ'],
    ['kotchi', 'こっち'],
    ['shimbun', 'しんぶん'],
    ['tempura', 'てんぷら'],
    ['si', 'し'],
    ['ti', 'ち'],
    ['tu', 'つ'],
    ['hu', 'ふ'],
    ['zi', 'じ'],
    ['sya', 'しゃ'],
    ['tya', 'ちゃ'],
    ['ltsu', 'っ'],
    ['la', 'ぁ'],
  ];
  for (const [inp, want] of cases) {
    const got = romajiToHira(inp);
    ok(got === want, `romajiToHira("${inp}") === "${want}"`, `got="${got}"`);
  }
  ok(isRomajiQuery("kin'youbi") === true, `isRomajiQuery("kin'youbi") === true`);
}

// ---------------------------------------------------------------------------
// 3. Tokyo Pitch Accent Rules (study.js + dict-core.js + content.js)
// ---------------------------------------------------------------------------
console.log('== 3. 东京式高低声调规则与假名查词音调兜底 ==');
{
  ok(pitchMorae('がっこう').length === 4, `pitchMorae('がっこう') 独立促音 = 4 拍`);
  ok(pitchMorae('コーヒー').length === 4, `pitchMorae('コーヒー') 独立长音 = 4 拍`);
  ok(pitchMorae('しゃかい').length === 3, `pitchMorae('しゃかい') 拗音合拍 = 3 拍`);

  ok(JSON.stringify(pitchPattern('にほんご', '中高3')) === '[false,true,true,false]',
    `pitchPattern('にほんご', '中高3') = [L,H,H,L] (mora 0 LOW)`);
  ok(JSON.stringify(pitchPattern('いのち', '頭高')) === '[true,false,false]',
    `pitchPattern('いのち', '頭高') = [H,L,L]`);
  ok(JSON.stringify(pitchPattern('おとこ', '尾高3')) === '[false,true,true]',
    `pitchPattern('おとこ', '尾高3') = [L,H,H]`);
  ok(JSON.stringify(pitchPattern('さくら', '平板')) === '[false,true,true]',
    `pitchPattern('さくら', '平板') = [L,H,H]`);

  const pMap = new Map([['食べる\tたべる', '中高2']]);
  ok(DICT_CORE.lookupPitchCore(pMap, 'たべる', 'たべる', '', '', ['食べる']) === '中高2',
    'lookupPitchCore 假名直查经 altWords 回查 食べる\\tたべる 命中 中高2');

  // content.js 沙箱验证 __jptDebug.pitch 与 __jptDebug.hover
  const contentSrc = read('src/content/content.js');
  const noop = () => {};
  const mkEl = (tag) => ({
    tagName: String(tag || 'DIV').toUpperCase(),
    style: {},
    dataset: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    setAttribute: noop, getAttribute: () => null, removeAttribute: noop,
    appendChild(c) { return c; }, removeChild: noop, remove: noop,
    addEventListener: noop, removeEventListener: noop,
    querySelector: () => null, querySelectorAll: () => [],
    closest: () => null, contains: () => false,
    attachShadow: () => ({ appendChild: noop, querySelector: () => null, querySelectorAll: () => [] }),
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 20, width: 100, height: 20 }),
  });
  const docStub = {
    documentElement: mkEl('HTML'),
    body: mkEl('BODY'),
    head: mkEl('HEAD'),
    createElement: mkEl,
    createTextNode: (t) => ({ nodeType: 3, nodeValue: String(t || '') }),
    addEventListener: noop, removeEventListener: noop,
    querySelector: () => null, querySelectorAll: () => [],
    getElementById: () => null,
    visibilityState: 'visible',
    title: 'Test',
  };
  const winStub = {
    document: docStub,
    location: { href: 'https://x.com/user/status/123', hostname: 'x.com', pathname: '/user/status/123', protocol: 'https:' },
    addEventListener: noop, removeEventListener: noop,
    getSelection: () => ({ isCollapsed: true, toString: () => '', rangeCount: 0 }),
    getComputedStyle: () => ({ writingMode: 'horizontal-tb', backgroundColor: 'rgb(21, 32, 43)', userSelect: 'text' }),
    innerWidth: 1280, innerHeight: 800, scrollX: 0, scrollY: 0,
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    cancelAnimationFrame: clearTimeout,
    setTimeout, clearTimeout, setInterval, clearInterval,
    URL, Map, Set, WeakMap, WeakSet, Promise, Date, Math, JSON, RegExp, Error, Object, Array, String, Number, console,
    chrome: {
      runtime: { id: 'test', sendMessage: async () => ({ ok: true, settings: { hoverModifier: 'shift' } }), onMessage: { addListener: noop }, getURL: (p) => 'chrome-extension://test/' + p },
      storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener: noop } },
    },
  };
  winStub.window = winStub;
  winStub.self = winStub;
  winStub.globalThis = winStub;
  winStub.top = winStub;
  vm.createContext(winStub);
  vm.runInContext(contentSrc, winStub, { filename: 'content.js' });
  const dbg = winStub.__jptDebug;
  ok(Boolean(dbg && dbg.pitch && typeof dbg.pitch.morae === 'function' && typeof dbg.pitch.pitchVisual === 'function'),
    'content.js 暴露 __jptDebug.pitch');
  ok(dbg.pitch.morae('がっこう').length === 4 && dbg.pitch.morae('コーヒー').length === 4,
    'content.js morae 将 っ/ー 计为独立拍');
  const pvMid = dbg.pitch.pitchVisual('にほんご', '中高3');
  ok(pvMid.includes('jp-pv-l">に') && pvMid.includes('jp-pv-h">ほ') && pvMid.includes('jp-pv-h">ん') && pvMid.includes('jp-pv-drop') && pvMid.includes('jp-pv-l">ご'),
    'content.js pitchVisual(にほんご, 中高3) 首拍低 + 第2-3拍高 + 降调核在第3拍', pvMid);
  ok(Boolean(dbg && dbg.hover && typeof dbg.hover.modifierMatches === 'function'),
    'content.js 暴露 __jptDebug.hover.modifierMatches');
  ok(dbg.hover.modifierMatches({ shiftKey: true, altKey: false, ctrlKey: false, metaKey: false }) === true,
    'content.js 默认 hoverModifier=shift 匹配 Shift+Hover');
  ok(dbg.hover.modifierMatches({ shiftKey: false, altKey: false, ctrlKey: false, metaKey: false }) === false,
    'content.js 无修饰键不触发悬停查词');
  ok(!contentSrc.includes("e.code === 'KeyB' && e.altKey && !e.shiftKey"),
    'content.js 已解除 Alt+B 与 manifest open-panel 快捷键冲突');
  ok(dbg && typeof dbg.autoSpeakOnSelect === 'function' && dbg.autoSpeakOnSelect() === true && typeof dbg.shouldAutoSpeakWord === 'function',
    'content.js 默认开启 autoSpeakOnSelect 并暴露 __jptDebug.shouldAutoSpeakWord');
  ok(!contentSrc.includes("SAVE_SETTINGS"),
    'content.js 不越权从网页端调用受限的 SAVE_SETTINGS 端点');
  ok(dbg.shouldAutoSpeakWord('食べる', { mode: 'word' }) === true,
    'shouldAutoSpeakWord 对短日语单词返回 true');
  ok(dbg.shouldAutoSpeakWord('今日は天気がいいです', { mode: 'selection' }) === false,
    'shouldAutoSpeakWord 对整句 selection 模式返回 false');
  ok(dbg.shouldAutoSpeakWord('これはとても長い日本語の文章であって二十四文字を超えています', { mode: 'word' }) === false,
    'shouldAutoSpeakWord 对超长片段 (>24字) 返回 false');
  ok(dbg.shouldAutoSpeakWord('今日は晴れ。明日も晴れ。', { mode: 'word' }) === false,
    'shouldAutoSpeakWord 对多句文本返回 false');
  ok(dbg.shouldAutoSpeakWord('hello', { mode: 'word' }) === false,
    'shouldAutoSpeakWord 对非日语文本返回 false');
  const popupHtml = read('src/popup/popup.html');
  const popupJs = read('src/popup/popup.js');
  const optionsHtml = read('src/options/options.html');
  const optionsJs = read('src/options/options.js');
  const sidepanelHtml = read('src/sidepanel/sidepanel.html');
  ok(popupHtml.includes('id="qt-autospeak"') && popupJs.includes('qt-autospeak') && popupJs.includes("'autoSpeak'") && popupJs.includes('autoSpeakOnSelect'),
    'Popup 包含一键「🔊 自动读」开关 (#qt-autospeak) 且通过扩展页持久化 autoSpeakOnSelect');
  ok(optionsHtml.includes('id="autoSpeakOnSelect"') && optionsJs.includes('autoSpeakOnSelect'),
    'Options 包含「选中单词自动发音」设置 (#autoSpeakOnSelect)');
  ok(popupHtml.includes('v2.0.0') && optionsHtml.includes('v2.0.0') && sidepanelHtml.includes('v2.0.0'),
    'Popup / Options / Sidepanel HTML 默认版本戳对齐 v2.0.0');
}

// ---------------------------------------------------------------------------
// 4 & 5. Full SW Sandbox: FSRS S0(G) + Relearn + REVIEW_UNDO + Metadata + Batch MT + TTS/Offscreen
// ---------------------------------------------------------------------------
console.log('== 4 & 5. SW 全链路：FSRS-4.5 / REVIEW_UNDO / 元数据自动标签 / 批量免费 MT / 免费 TTS + Offscreen ==');
{
  const manifest = JSON.parse(read('manifest.json'));
  const versions = JSON.parse(read('src/data/versions.json'));
  const swSrc = read('src/background/service-worker.js');
  const swLines = swSrc.split('\n').length - 1;
  ok(manifest.version === '2.0.0', `manifest.json 版本升至 2.0.0 (实际=${manifest.version})`);
  ok(swLines < 6550 && swLines < 6600, `service-worker.js 物理行数 ${swLines} < 6550 (硬红线 6600)`);
  ok(manifest.host_permissions.includes('https://edge.microsoft.com/*') &&
     manifest.host_permissions.includes('https://api-edge.cognitive.microsofttranslator.com/*'),
    'manifest.json 包含 Edge 免费神经翻译 host_permissions');
  ok(Boolean(versions.names && versions.namesKana &&
     (!existsSync(path.join(ROOT, 'src/data/jmdict-names-2.json')) || (versions.names2 && versions.namesKana2))),
    'src/data/versions.json 包含当前仓专名版本键防冷启全量重读');

  // FSRS pure preview + remediation queue
  const now = 1760000000000;
  const pvNew = previewFsrsIntervals({ reviews: 0 }, now, 1.0);
  ok(pvNew.again.label === '<10m' && pvNew.again.days < 0.02,
    `previewFsrsIntervals 新词 again = ${pvNew.again.label}`);
  ok(pvNew.hard.days < pvNew.good.days && pvNew.good.days < pvNew.easy.days,
    `previewFsrsIntervals 新词单调递增: hard=${pvNew.hard.days.toFixed(2)}d < good=${pvNew.good.days.toFixed(2)}d < easy=${pvNew.easy.days.toFixed(2)}d`);
  ok(formatFsrsInterval(0, 10) === '<10m',
    `formatFsrsInterval(0, 10) 10m 友好格式化 (${formatFsrsInterval(0, 10)})`);

  const qItems = [
    { id: 'w1', word: '普通', reviews: 1, dueAt: now - 1000 },
    { id: 'w2', word: '弱项', reviews: 1, dueAt: now - 1000 },
  ];
  const qRem = buildTodayQueue(qItems, { now, dailyRevMax: 20, dailyNew: 10, remediationWords: ['弱项'] });
  ok(qRem && Array.isArray(qRem.queue) && qRem.queue[0] && qRem.queue[0].word === '弱项',
    'buildTodayQueue 将 jpFsrsRemediationQueue 弱项词置顶优先复习');

  // Build SW sandbox with sw-translate.js + sw-tts.js + dict-core.js + sw-live-asr.js
  const localStore = {};
  const msgHandlers = [];
  const offscreenMsgs = [];
  let fetchCalls = [];
  const fakeMp3 = new Uint8Array(256);
  fakeMp3.set([0x49, 0x44, 0x33, 0x03]);

  const chromeStub = {
    runtime: {
      id: 'v2-test',
      getURL: (p) => 'chrome-extension://v2-test/' + p,
      onMessage: { addListener: (fn) => msgHandlers.push(fn) },
      onInstalled: { addListener: () => {} },
      onStartup: { addListener: () => {} },
      onConnect: { addListener: () => {} },
      getContexts: async () => [{ contextType: 'OFFSCREEN_DOCUMENT' }],
      sendMessage: async (m) => {
        offscreenMsgs.push(m);
        if (m && (m.type === 'OFFSCREEN_PLAY_AUDIO' || m.type === 'OFFSCREEN_STOP_AUDIO')) {
          return { ok: true };
        }
        return { ok: true };
      },
    },
    offscreen: {
      hasDocument: async () => true,
      createDocument: async () => {},
      Reason: { AUDIO_PLAYBACK: 'AUDIO_PLAYBACK', USER_MEDIA: 'USER_MEDIA' },
    },
    storage: {
      local: {
        get: async (k) => {
          if (k == null) return Object.assign({}, localStore);
          const keys = Array.isArray(k) ? k : (typeof k === 'object' ? Object.keys(k) : [k]);
          const out = {};
          for (const kk of keys) if (kk in localStore) out[kk] = localStore[kk];
          return out;
        },
        set: async (o) => { Object.assign(localStore, o); },
        remove: async (keys) => { for (const k of [].concat(keys)) delete localStore[k]; },
      },
      sync: { get: async () => ({}), set: async () => {} },
      session: { get: async () => ({}), set: async () => {} },
    },
    tabs: { query: async () => [], sendMessage: async () => null, onRemoved: { addListener: () => {} } },
    contextMenus: { create: () => {}, removeAll: (cb) => cb && cb(), onClicked: { addListener: () => {} } },
    commands: { onCommand: { addListener: () => {} } },
    alarms: { create: () => {}, clear: async () => {}, onAlarm: { addListener: () => {} } },
    notifications: { create: () => {}, onClicked: { addListener: () => {} } },
    scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => {}, unregisterContentScripts: async () => {}, executeScript: async () => [] },
    sidePanel: { open: async () => {}, setOptions: async () => {}, setPanelBehavior: async () => {} },
    permissions: { contains: async () => false, request: async () => false },
  };

  const sandbox = {
    chrome: chromeStub,
    navigator: { onLine: true },
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    URL, URLSearchParams, AbortController, Headers, Blob, Uint8Array, ArrayBuffer, btoa, atob, TextEncoder, TextDecoder,
    Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math, isNaN, parseInt, parseFloat,
    fetch: async (url, init) => {
      const s = String(url);
      fetchCalls.push(s);
      if (s.includes('translate.googleapis.com/translate_tts')) {
        return { ok: true, status: 200, arrayBuffer: async () => fakeMp3.buffer, headers: { get: () => 'audio/mpeg' } };
      }
      if (s.includes('translate.googleapis.com/translate_a/single')) {
        const u = new URL(s);
        let q = u.searchParams.get('q') || '';
        if (!q && init && typeof init.body === 'string') {
          q = new URLSearchParams(init.body).get('q') || '';
        }
        const parts = q.split(/\n?<<<JPSEP\d*>>>\n?|\n?⟪\d+⟫\n?|\n?\[\[JP_SEP_\d+\]\]\n?/);
        const mapped = q
          .replace(/今日はいい天気ですね/g, '今天天气真好啊')
          .replace(/明日また会いましょう/g, '明天再见吧');
        return { ok: true, status: 200, json: async () => ({ sentences: [{ trans: mapped, orig: q }] }) };
      }
      if (s.includes('edge.microsoft.com/translate/auth')) {
        return { ok: true, status: 200, text: async () => 'header.' + btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 600 })) + '.sig' };
      }
      if (s.includes('api-edge.cognitive.microsofttranslator.com')) {
        const body = JSON.parse(init && init.body ? init.body : '[]');
        return {
          ok: true, status: 200,
          json: async () => body.map((b) => ({ translations: [{ text: 'ZH:' + b.Text }] })),
        };
      }
      if (s.includes('versions.json')) {
        return { ok: true, json: async () => ({ common: 'vt', fullSharded: false }) };
      }
      if (s.includes('jmdict-common.json')) {
        return { ok: true, json: async () => ({ v: 'vt', n: 1, e: [{ w: ['食べる'], k: ['たべる'], p: '动词', s: [{ t: '吃', p: '动词' }], j: 5, r: 3 }] }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    },
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  sandbox.importScripts = Object.assign(function (p) {
    const rel = String(p || '');
    const mapFile = (name) => path.join(ROOT, 'src/background', name);
    const full = rel.startsWith('..') ? path.join(ROOT, 'src/background', rel) : mapFile(rel);
    vm.runInContext(readFileSync(full, 'utf8'), sandbox, { filename: path.basename(full) });
  }, { __JP_DICT_CORE_SANDBOX_STUB__: true });

  vm.createContext(sandbox);
  vm.runInContext(swSrc, sandbox, { filename: 'service-worker.js' });
  await new Promise((r) => setTimeout(r, 30));

  ok(msgHandlers.length === 1, `SW 仅注册唯一主 onMessage 监听 (实际=${msgHandlers.length}，sw-live-asr 未抢占)`);
  const sendExt = (msg) => new Promise((resolve) => msgHandlers[0](msg, { tab: {}, url: 'chrome-extension://v2-test/sidepanel.html' }, resolve));
  const sendPage = (msg) => new Promise((resolve) => msgHandlers[0](msg, { tab: { id: 7 }, url: 'https://x.com/alice/status/999' }, resolve));

  const swDefSettings = await sendExt({ type: 'GET_SETTINGS' });
  ok(Boolean(swDefSettings && swDefSettings.ok && swDefSettings.settings && swDefSettings.settings.autoSpeakOnSelect === true),
    'SW GET_SETTINGS 默认返回 autoSpeakOnSelect: true');

  // 4a. SAVE_WORD 持久化 pitch / jlpt / sourceUrl / sourceType / videoTime + 自动标签
  const savedX = await sendPage({
    type: 'SAVE_WORD',
    entry: {
      word: '推し',
      kana: 'おし',
      meaning: '推；主推',
      pitch: '平板',
      jlpt: 'N3',
      url: 'https://x.com/alice/status/999',
      title: '@alice on X',
      sourceType: 'x',
      sentence: '今日の推しが尊い！',
    },
  });
  ok(Boolean(savedX && savedX.ok && savedX.item), 'SAVE_WORD 入库成功');
  ok(savedX.item.pitch === '平板' && savedX.item.jlpt === 'N3' && savedX.item.sourceType === 'x',
    'SAVE_WORD 完整持久化 pitch/jlpt/sourceType');
  ok(Array.isArray(savedX.item.tags) && savedX.item.tags.some((t) => t === 'X' || t === '#X') && savedX.item.tags.some((t) => t === 'N3' || t === '#N3'),
    `SAVE_WORD 自动打标 X + N3 (tags=${JSON.stringify(savedX.item.tags)})`);

  // 4b. ADD_VOCAB_WITH_AUDIO 支持 audioWavBase64 + 完整视频元数据
  const wavB64 = btoa('RIFF____WAVEfmt ');
  const savedAud = await sendPage({
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: {
      word: '尊い',
      reading: 'とうとい',
      meaning: '珍贵；宝藏',
      pitch: '中高3',
      jlpt: 'N2',
      sourceUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      sourceTitle: 'JP Stream',
      sourceType: 'youtube',
      videoTime: 125,
      contextSentence: 'この配信まじで尊い',
    },
    audioWavBase64: wavB64,
    durationMs: 2200,
  });
  ok(Boolean(savedAud && savedAud.ok && savedAud.audioClipId), 'ADD_VOCAB_WITH_AUDIO 原声制卡入库成功');
  const vocabAfterAud = await sendExt({ type: 'GET_VOCAB' });
  const storedAud = (vocabAfterAud && vocabAfterAud.list || []).find((x) => x.word === '尊い');
  ok(Boolean(storedAud && storedAud.pitch === '中高3' && storedAud.jlpt === 'N2' && storedAud.t === 125 && storedAud.url.includes('dQw4w9WgXcQ')),
    'ADD_VOCAB_WITH_AUDIO 落盘持久化 pitch/jlpt/videoTime/sourceUrl');

  // 4c. FSRS-4.5 S0(G) 首次评分区分度 + again 10m 短期重学 + REVIEW_UNDO
  const mkWord = async (w) => (await sendPage({ type: 'SAVE_WORD', entry: { word: w, kana: w, meaning: 'test' } })).item;
  const wHard = await mkWord('テスト難');
  const wGood = await mkWord('テスト良');
  const wEasy = await mkWord('テスト易');
  const wAgain = await mkWord('テスト忘');

  const gHard = await sendExt({ type: 'REVIEW_GRADE', id: wHard.id, grade: 'hard' });
  const gGood = await sendExt({ type: 'REVIEW_GRADE', id: wGood.id, grade: 'good' });
  const gEasy = await sendExt({ type: 'REVIEW_GRADE', id: wEasy.id, grade: 'easy' });
  const gAgain = await sendExt({ type: 'REVIEW_GRADE', id: wAgain.id, grade: 'again' });

  ok(gHard.item.s < gGood.item.s && gGood.item.s < gEasy.item.s,
    `FSRS-4.5 S0(G) 首次评分区分: hard=${gHard.item.s} < good=${gGood.item.s} < easy=${gEasy.item.s}`);
  const againDeltaMin = (gAgain.item.dueAt - gAgain.item.lastReviewAt) / 60000;
  ok(againDeltaMin > 0 && againDeltaMin <= 15,
    `FSRS again 短期重学间隔 ≈10m (实测 ${againDeltaMin.toFixed(1)}m)`);

  // REVIEW_UNDO 权限守卫 + 真实写回恢复
  const undoForb = await sendPage({ type: 'REVIEW_UNDO', id: gGood.item.id, prev: gGood.prev });
  ok(undoForb && undoForb.ok === false && undoForb.error === 'forbidden',
    'REVIEW_UNDO 拒绝非扩展页调用 (forbidden)');
  const undoRes = await sendExt({ type: 'REVIEW_UNDO', id: gGood.item.id, prev: gGood.prev });
  ok(Boolean(undoRes && undoRes.ok && undoRes.item && undoRes.item.reviews === 0),
    'REVIEW_UNDO 成功写回 SW 恢复评前快照 (reviews=0)');

  // 5a. BATCH_TRANSLATE_SENTENCES（俚语秒答 + 批量翻译 + 二次命中缓存 0 fetch）
  fetchCalls = [];
  const bt1 = await sendPage({
    type: 'BATCH_TRANSLATE_SENTENCES',
    texts: ['草', '今日はいい天気ですね', '明日また会いましょう'],
  });
  ok(Boolean(bt1 && bt1.ok && Array.isArray(bt1.results) && bt1.results.length === 3),
    'BATCH_TRANSLATE_SENTENCES 返回 3 条有序结果');
  ok(bt1.results[0].zh && bt1.results[1].zh.includes('今天') && bt1.results[2].zh.includes('明天'),
    `BATCH_TRANSLATE_SENTENCES 译文正确: ${JSON.stringify(bt1.results.map((r) => r.zh))}`);
  const callsAfterFirst = fetchCalls.length;
  const bt2 = await sendPage({
    type: 'BATCH_TRANSLATE_SENTENCES',
    texts: ['今日はいい天気ですね', '明日また会いましょう'],
  });
  ok(fetchCalls.length === callsAfterFirst && bt2.results.every((r) => r.cached === true),
    'BATCH_TRANSLATE_SENTENCES 二次同句命中缓存（0 网络请求，cached=true）');

  // 5b. SPEAK_TTS + 缓存 + 0.75x 慢速 + STOP_TTS + Offscreen 真实播放校验
  fetchCalls = [];
  offscreenMsgs.length = 0;
  const tts1 = await sendPage({ type: 'SPEAK_TTS', text: '食べる', kana: 'たべる', slow: true });
  ok(Boolean(tts1 && tts1.ok && tts1.engine), `SPEAK_TTS 首播成功 (engine=${tts1 && tts1.engine})`);
  const playMsg = offscreenMsgs.find((m) => m.type === 'OFFSCREEN_PLAY_AUDIO');
  ok(Boolean(playMsg && Array.isArray(playMsg.clips) && playMsg.clips.length === 1 && playMsg.rate === 0.75),
    `SPEAK_TTS slow:true 发送 OFFSCREEN_PLAY_AUDIO (rate=${playMsg && playMsg.rate})`);
  const ttsFetchCount = fetchCalls.length;
  const tts2 = await sendPage({ type: 'SPEAK_TTS', text: '食べる', kana: 'たべる', slow: true });
  ok(Boolean(tts2 && tts2.ok && tts2.cached === true && fetchCalls.length === ttsFetchCount),
    'SPEAK_TTS 同词二次朗读命中音频缓存（0 网络请求，cached=true）');
  const stopRes = await sendPage({ type: 'STOP_TTS' });
  ok(Boolean(stopRes && stopRes.ok && offscreenMsgs.some((m) => m.type === 'OFFSCREEN_STOP_AUDIO')),
    'STOP_TTS 转发 OFFSCREEN_STOP_AUDIO');

  // Offscreen playbackRate & stop 直接单测
  let lastAudioInst = null;
  const prevAudio = globalThis.Audio;
  globalThis.Audio = class FakeAudio {
    constructor(src) {
      this.src = src;
      this.playbackRate = 1;
      this.preservesPitch = false;
      this.paused = false;
      lastAudioInst = this;
    }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
  };
  try {
    const offPlay = await OFFSCREEN_REC.handleOffscreenMessage({
      type: 'OFFSCREEN_PLAY_AUDIO',
      clips: ['data:audio/mpeg;base64,SUQzAwAAAA=='],
      rate: 0.75,
    });
    ok(Boolean(offPlay && offPlay.ok && lastAudioInst && lastAudioInst.playbackRate === 0.75 && lastAudioInst.preservesPitch === true),
      'offscreen.js OFFSCREEN_PLAY_AUDIO 设置 playbackRate=0.75 + preservesPitch=true');
    const offStop = await OFFSCREEN_REC.handleOffscreenMessage({ type: 'OFFSCREEN_STOP_AUDIO' });
    ok(Boolean(offStop && offStop.ok && lastAudioInst && lastAudioInst.paused === true),
      'offscreen.js OFFSCREEN_STOP_AUDIO 立即暂停并清空当前音轨');
  } finally {
    globalThis.Audio = prevAudio;
  }

  // tts.js 客户端降级契约（stubbed SW 无 engine → 回落 Web Speech；有效 engine → 走 SW）
  const spokenUtterances = [];
  const prevSynth = globalThis.speechSynthesis;
  const prevUtt = globalThis.SpeechSynthesisUtterance;
  const prevChrome = globalThis.chrome;
  globalThis.SpeechSynthesisUtterance = class FakeUtt { constructor(t) { this.text = t; this.rate = 1; } };
  globalThis.speechSynthesis = {
    cancel() {},
    getVoices() { return [{ lang: 'ja-JP', name: 'Kyoko' }]; },
    speak(u) { spokenUtterances.push(u); },
  };
  try {
    // 场景 A: SW 返回 { ok: true, engine: 'google-tts' } → 不调用 Web Speech
    globalThis.chrome = { runtime: { sendMessage: async () => ({ ok: true, engine: 'google-tts' }) } };
    const spA = createJaSpeaker();
    await spA.speak('食べる', { slow: true, kana: 'たべる' });
    ok(spokenUtterances.length === 0, 'tts.js SW 返回有效 engine 时不重复触发 Web Speech');

    // 场景 B: SW 返回 { ok: false, fallbackWebSpeech: true } → 自动无缝回落 Web Speech (0.75x)
    globalThis.chrome = { runtime: { sendMessage: async () => ({ ok: false, fallbackWebSpeech: true }) } };
    await speakJapanese('食べる', { slow: true });
    ok(spokenUtterances.length === 1 && spokenUtterances[0].text === '食べる' && spokenUtterances[0].rate === 0.75,
      'tts.js SW 降级时自动无缝回落 Web Speech 且保持 0.75x 语速');

    // 场景 C: 旧/桩 SW 返回 { ok: true }（无 engine 字段）→ 安全回落 Web Speech
    spokenUtterances.length = 0;
    globalThis.chrome = { runtime: { sendMessage: async () => ({ ok: true }) } };
    await speakJapanese('金利');
    ok(spokenUtterances.length === 1 && spokenUtterances[0].text === '金利',
      'tts.js 面对无 engine 的桩响应安全回落 Web Speech');
    stopJapanese();
  } finally {
    globalThis.speechSynthesis = prevSynth;
    globalThis.SpeechSynthesisUtterance = prevUtt;
    globalThis.chrome = prevChrome;
  }
}

// ---------------------------------------------------------------------------
// 6. X (x.com) Reading Engine (content-news.js)
// ---------------------------------------------------------------------------
console.log('== 6. X (x.com) 原生阅读引擎与批量双语 ==');
{
  ok(NEWS_KIT.isXSite('https://x.com/home') === true && NEWS_KIT.isXSite('https://twitter.com/foo/status/1') === true,
    'isXSite 识别 x.com 与 twitter.com');
  ok(NEWS_KIT.isXSite('https://www3.nhk.or.jp/news/') === false, 'isXSite 不误判非 X 站点');
  const xRule = NEWS_KIT.matchNewsSiteRule('https://x.com/home', null);
  ok(Boolean(xRule && xRule.id === 'x' && String(xRule.paraSelector).includes('tweetText')),
    'matchNewsSiteRule 命中 x 站点规则并匹配 tweetText');

  // 暗色背景自适应（X Dim #15202b / Lights-Out #000 / Light #fff）
  const prevGCS = globalThis.getComputedStyle;
  try {
    const mockDocBg = (bg) => {
      globalThis.getComputedStyle = () => ({ backgroundColor: bg });
      return { body: {}, documentElement: {} };
    };
    ok(NEWS_KIT.detectDarkPageSurface(mockDocBg('rgb(21, 32, 43)')) === true,
      'detectDarkPageSurface 识别 X Dim (#15202b) 为暗色表面');
    ok(NEWS_KIT.detectDarkPageSurface(mockDocBg('rgb(0, 0, 0)')) === true,
      'detectDarkPageSurface 识别 X Lights-Out (#000) 为暗色表面');
    ok(NEWS_KIT.detectDarkPageSurface(mockDocBg('rgb(255, 255, 255)')) === false,
      'detectDarkPageSurface 识别 X Light (#fff) 为浅色表面');
  } finally {
    globalThis.getComputedStyle = prevGCS;
  }

  // extractXTweetContext 提取真实推文永久链接与 @handle
  const statusLink = { getAttribute: (k) => (k === 'href' ? '/jp_dev/status/1900123456789' : null) };
  const tweetArticle = {
    contains: () => false,
    querySelector: (sel) => (String(sel) === 'a[href*="/status/"]' ? statusLink : null),
  };
  const tweetEl = {
    closest: (sel) => (String(sel).includes('article[data-testid="tweet"]') ? tweetArticle : null),
  };
  const xCtx = NEWS_KIT.extractXTweetContext(tweetEl, 'https://x.com/home', 'Home / X');
  ok(xCtx.url === 'https://x.com/jp_dev/status/1900123456789' && xCtx.handle === '@jp_dev',
    `extractXTweetContext 提取推文永久链接与 @handle (${JSON.stringify(xCtx)})`);

  // createBilingualController 批量走 BATCH_TRANSLATE_SENTENCES（≥2 条推文自动走批接口）
  const batchCalls = [];
  const fakeParent1 = {
    insertBefore(node) { this._inserted = node; return node; },
    children: [],
  };
  const fakeParent2 = {
    insertBefore(node) { this._inserted = node; return node; },
    children: [],
  };
  const fakeTweetP1 = {
    nodeType: 1, tagName: 'DIV', isConnected: true,
    textContent: '今日の東京は桜が満開でとても綺麗ですね。',
    parentNode: fakeParent1, nextSibling: null,
    getAttribute: (k) => (k === 'data-testid' ? 'tweetText' : null),
    setAttribute() {}, removeAttribute() {},
    closest: () => null, querySelectorAll: () => [],
  };
  const fakeTweetP2 = {
    nodeType: 1, tagName: 'DIV', isConnected: true,
    textContent: '明日は友達と渋谷でラーメンを食べに行く予定です。',
    parentNode: fakeParent2, nextSibling: null,
    getAttribute: (k) => (k === 'data-testid' ? 'tweetText' : null),
    setAttribute() {}, removeAttribute() {},
    closest: () => null, querySelectorAll: () => [],
  };
  const fakeMain = {
    nodeType: 1, tagName: 'MAIN', textContent: fakeTweetP1.textContent + fakeTweetP2.textContent,
    getAttribute: () => null, closest: () => null,
    querySelectorAll: (sel) => (String(sel).includes('tweetText') ? [fakeTweetP1, fakeTweetP2] : []),
  };
  const fakeDoc = {
    head: { appendChild() {} },
    body: fakeMain,
    documentElement: { appendChild() {} },
    getElementById: () => null,
    createElement: (tag) => ({
      tagName: tag.toUpperCase(), className: '', textContent: '', style: {}, dataset: {},
      classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
      setAttribute(k, v) { this['_' + k] = v; }, getAttribute(k) { return this['_' + k] || null; },
      remove() { this._removed = true; },
      isConnected: true,
    }),
    querySelector: (sel) => (String(sel) === 'main' ? fakeMain : null),
    querySelectorAll: (sel) => (String(sel).includes('tweetText') ? [fakeTweetP1, fakeTweetP2] : (String(sel) === 'main' ? [fakeMain] : [])),
  };
  const prevWin = globalThis.window;
  const prevChromeX = globalThis.chrome;
  globalThis.window = { location: { href: 'https://x.com/home' } };
  globalThis.chrome = {
    runtime: {
      sendMessage: async (msg) => {
        batchCalls.push(msg);
        if (msg.type === 'BATCH_TRANSLATE_SENTENCES') {
          return {
            ok: true,
            results: msg.texts.map((t) => ({
              text: t,
              zh: t.includes('桜') ? '今天东京樱花盛开非常漂亮。' : '明天计划和朋友去涩谷吃拉面。',
              engine: 'google',
              cached: false,
            })),
          };
        }
        return { ok: false };
      },
    },
  };
  try {
    const bi = NEWS_KIT.createBilingualController({ document: fakeDoc, url: 'https://x.com/home' });
    bi.start(fakeDoc, 'https://x.com/home');
    await new Promise((r) => setTimeout(r, 40));
    ok(batchCalls.some((m) => m.type === 'BATCH_TRANSLATE_SENTENCES' && m.texts.length === 2),
      'createBilingualController 批量 2 条推文优先调用 BATCH_TRANSLATE_SENTENCES');
    ok(Boolean(fakeParent1._inserted && fakeParent1._inserted.textContent.includes('东京樱花') &&
       fakeParent2._inserted && fakeParent2._inserted.textContent.includes('拉面')),
      'createBilingualController 正确在两条推文下方插入双语译文块');
    bi.stop(fakeDoc);
  } finally {
    globalThis.window = prevWin;
    globalThis.chrome = prevChromeX;
  }
}

// ---------------------------------------------------------------------------
// 7. YouTube / Twitch VOD Dual-Sub Engine & Flicker-Free Live Overlay
// ---------------------------------------------------------------------------
console.log('== 7. YouTube/Twitch VOD 交互双语字幕 + 快捷键 + 直播防闪烁前缀容错 ==');
{
  // YouTube json3 解析与日语轨优先选择
  const json3 = {
    events: [
      { tStartMs: 1000, dDurationMs: 2500, segs: [{ utf8: '今日は' }, { utf8: '配信します' }] },
      { tStartMs: 4000, dDurationMs: 3000, segs: [{ utf8: 'よろしくお願いします' }] },
    ],
  };
  const cues = VIDEO_KIT.parseYouTubeJson3Subtitles(json3);
  ok(cues.length === 2 && cues[0].text === '今日は配信します' && cues[0].from === 1 && cues[0].to === 3.5,
    'parseYouTubeJson3Subtitles 正确解析时间轴与分段文本');

  const picked = VIDEO_KIT.pickJapaneseCaptionTrack([
    { languageCode: 'en', baseUrl: 'https://yt/en' },
    { languageCode: 'ja', kind: 'asr', baseUrl: 'https://yt/ja-asr' },
    { languageCode: 'ja', baseUrl: 'https://yt/ja-manual' },
  ]);
  ok(picked && picked.baseUrl === 'https://yt/ja-manual',
    'pickJapaneseCaptionTrack 优先选人工日语轨而非 ASR/英文轨');

  ok(VIDEO_KIT.buildVodTimestampUrl('https://www.youtube.com/watch?v=abc123', 95, 'youtube') === 'https://www.youtube.com/watch?v=abc123&t=95s',
    'buildVodTimestampUrl 生成 YouTube &t=95s 跳转链接');
  ok(VIDEO_KIT.buildVodTimestampUrl('https://www.twitch.tv/videos/123456', 3665, 'twitch') === 'https://www.twitch.tv/videos/123456?t=1h1m5s',
    'buildVodTimestampUrl 生成 Twitch VOD ?t=1h1m5s 跳转链接');

  // VOD 预取器批翻译 + 缓存
  let vodBatchCount = 0;
  const pref = VIDEO_KIT.createVodTranslationPrefetcher(async (m) => {
    if (m.type === 'BATCH_TRANSLATE_SENTENCES') {
      vodBatchCount++;
      return { ok: true, results: m.texts.map((t) => ({ text: t, zh: '译:' + t, engine: 'google', cached: false })) };
    }
    return { ok: false };
  }, { batchSize: 12, lookaheadSec: 30 });
  const prefCues = cues.map((c) => Object.assign({}, c));
  await pref.prefetchAround(prefCues, 0, 1.5);
  ok(vodBatchCount === 1 && pref.cache.get('今日は配信します') === '译:今日は配信します',
    'createVodTranslationPrefetcher 批量预取 30s 前瞻字幕并缓存');
  const prefCues2 = cues.map((c) => Object.assign({}, c));
  await pref.prefetchAround(prefCues2, 0, 2.0);
  ok(vodBatchCount === 1 && prefCues2[0].zh === '译:今日は配信します',
    'createVodTranslationPrefetcher 二次命中缓存零重复请求');

  // VOD initVodSubtitles + 快捷键 (Alt+Right/Left/R/L/T) + 自动暂停/恢复 (不误恢复手动暂停)
  let videoPaused = false;
  let videoTime = 1.2;
  const videoStub = {
    get paused() { return videoPaused; },
    get currentTime() { return videoTime; },
    set currentTime(v) { videoTime = v; },
    play() { videoPaused = false; return Promise.resolve(); },
    pause() { videoPaused = true; },
    addEventListener() {}, removeEventListener() {},
    closest: () => null,
    parentElement: null,
    textTracks: [],
  };
  const mkSimpleEl = (tag) => {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      style: {}, dataset: {}, children: [], textContent: '', className: '',
      _attrs: {},
      setAttribute(k, v) { this._attrs[k] = String(v); },
      getAttribute(k) { return this._attrs[k] || null; },
      removeAttribute(k) { delete this._attrs[k]; },
      classList: {
        _s: new Set(),
        add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
        toggle(c, on) { if (on === undefined) { if (this._s.has(c)) this._s.delete(c); else this._s.add(c); } else if (on) this._s.add(c); else this._s.delete(c); },
        contains(c) { return this._s.has(c); },
      },
      appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
      remove() { if (this.parentNode) this.parentNode.removeChild(this); },
      addEventListener() {}, removeEventListener() {},
      querySelector: () => null, querySelectorAll: () => [],
      attachShadow() { return mkSimpleEl('SHADOW'); },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 450 }),
    };
    return el;
  };
  const vodDoc = {
    body: mkSimpleEl('BODY'),
    documentElement: mkSimpleEl('HTML'),
    createElement: mkSimpleEl,
    createTextNode: (t) => ({ nodeType: 3, nodeValue: String(t || '') }),
    querySelector: (sel) => (sel === 'video' ? videoStub : null),
    querySelectorAll: (sel) => (sel === 'video' ? [videoStub] : []),
    addEventListener() {}, removeEventListener() {},
    title: 'Test YouTube Video',
  };
  const initRes = await VIDEO_KIT.initVodSubtitles({
    url: 'https://www.youtube.com/watch?v=testvod123',
    document: vodDoc,
    videoElement: videoStub,
    cues: cues,
    autoPauseVideo: true,
    sendMessage: async (m) => {
      if (m.type === 'BATCH_TRANSLATE_SENTENCES') {
        return { ok: true, results: m.texts.map((t) => ({ text: t, zh: '中:' + t })) };
      }
      return { ok: true };
    },
  });
  ok(Boolean(initRes && initRes.ok && initRes.cueCount === 2),
    `initVodSubtitles 初始化 2 条 VOD 双语字幕成功`);

  // Alt+Right 下一句 / Alt+Left 上一句 / Alt+R 重播本句 / Alt+L AB循环 / Alt+T 双语切换
  const ev = (code, key) => ({ altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, code, key, preventDefault() {}, stopPropagation() {} });
  const rNext = VIDEO_KIT.handleVodShortcut(ev('ArrowRight', 'ArrowRight'));
  ok(Boolean(rNext && rNext.handled && videoTime === 4), `handleVodShortcut Alt+Right 跳至下一句 (t=${videoTime})`);
  const rPrev = VIDEO_KIT.handleVodShortcut(ev('ArrowLeft', 'ArrowLeft'));
  ok(Boolean(rPrev && rPrev.handled && videoTime === 1), `handleVodShortcut Alt+Left 跳回上一句 (t=${videoTime})`);
  videoTime = 2.4;
  const rRep = VIDEO_KIT.handleVodShortcut(ev('KeyR', 'r'));
  ok(Boolean(rRep && rRep.handled && videoTime === 1), `handleVodShortcut Alt+R 重播本句起点 (t=${videoTime})`);
  const rLoopOn = VIDEO_KIT.handleVodShortcut(ev('KeyL', 'l'));
  ok(Boolean(rLoopOn && rLoopOn.handled && VIDEO_KIT.getVodStateSnapshot().abLoopActive === true),
    'handleVodShortcut Alt+L 开启本句 AB 循环');
  const rLoopOff = VIDEO_KIT.handleVodShortcut(ev('KeyL', 'l'));
  ok(Boolean(rLoopOff && rLoopOff.handled && VIDEO_KIT.getVodStateSnapshot().abLoopActive === false),
    'handleVodShortcut 再次 Alt+L 关闭 AB 循环');
  const biBefore = VIDEO_KIT.getVodStateSnapshot().bilingualOn;
  const rTog = VIDEO_KIT.handleVodShortcut(ev('KeyT', 't'));
  ok(Boolean(rTog && rTog.handled && VIDEO_KIT.getVodStateSnapshot().bilingualOn === !biBefore),
    'handleVodShortcut Alt+T 切换 VOD 双语显示');

  // Auto-pause / auto-resume（气泡打开暂停、关闭恢复；若用户手动暂停则绝不误恢复）
  videoPaused = false;
  VIDEO_KIT.notifyVodBubbleState(true);
  ok(videoPaused === true, 'VOD 查词气泡打开时自动暂停播放中的视频');
  VIDEO_KIT.notifyVodBubbleState(false);
  ok(videoPaused === false, 'VOD 查词气泡关闭后自动恢复播放');
  videoPaused = true; // 用户手动暂停
  VIDEO_KIT.notifyVodBubbleState(true);
  VIDEO_KIT.notifyVodBubbleState(false);
  ok(videoPaused === true, '用户原本手动暂停时，关闭气泡绝不误恢复播放');

  // 跨模块参数兼容性验证：content.js 传 autoPause:false 时同样生效
  await VIDEO_KIT.initVodSubtitles({
    url: 'https://www.youtube.com/watch?v=testvod123',
    document: vodDoc,
    videoElement: videoStub,
    cues: cues,
    autoPause: false,
  });
  ok(VIDEO_KIT.getVodStateSnapshot().autoPauseVideo === false,
    'initVodSubtitles 兼容 content.js 传入的 autoPause:false 别名参数');
  VIDEO_KIT.destroyVodSubtitles();

  // content-live.js 默认 bilingualOn:true + textsSimilarPrefix >=0.7 容错 + 光标取词
  ok(LIVE_KIT.getStateSnapshot().bilingualOn === true, 'content-live.js 默认开启双语 (bilingualOn === true)');
  ok(LIVE_KIT.textsSimilarPrefix('今日は本当にいい天気ですね', '今日は本当にいい天気ですねー') === true,
    'textsSimilarPrefix 容忍直播流式句尾追加字（不丢弃在途译文）');
  ok(LIVE_KIT.textsSimilarPrefix('今日はいい天気', '全く別の話題です') === false,
    'textsSimilarPrefix 拒绝无关句子的陈旧译文');
  const chatTextNode = { nodeType: 3, nodeValue: '今日スーパーで買い物した' };
  const chatDoc = { caretPositionFromPoint: () => ({ offsetNode: chatTextNode, offset: 3 }) };
  ok(LIVE_KIT.extractWordAtClickPoint({ textContent: chatTextNode.nodeValue }, 50, 20, chatDoc) === 'スーパー',
    'extractWordAtClickPoint 准确提取 Twitch 聊天室光标处片假名词');

  // sw-live-asr.js & offscreen-asr.js 生命周期加固检查
  const swLiveSrc = read('src/background/sw-live-asr.js');
  ok(swLiveSrc.includes('chrome.tabs.onRemoved') && !swLiveSrc.includes('chrome.runtime.onMessage.addListener'),
    'sw-live-asr.js 具备 tabs.onRemoved 清理且不重复劫持 runtime.onMessage');
  const offAsrSrc = read('src/background/offscreen-asr.js');
  ok(offAsrSrc.includes('AbortController') && offAsrSrc.includes('scheduleMlxWsReconnect'),
    'offscreen-asr.js 具备 8s HTTP AbortController 超时与 WS 指数退避重连');
}

// ---------------------------------------------------------------------------
// 8. Enriched 100% Free Export (export.js)
// ---------------------------------------------------------------------------
console.log('== 8. 100% 免费增强导出 (音调 / JLPT / 完整例句 / 带时间戳原址) ==');
{
  ok(formatSourceUrlWithTime('https://www.youtube.com/watch?v=xyz', 95) === 'https://www.youtube.com/watch?v=xyz&t=95s',
    'formatSourceUrlWithTime 支持 YouTube &t=95s');
  ok(formatSourceUrlWithTime('https://www.twitch.tv/videos/555', 3665) === 'https://www.twitch.tv/videos/555?t=1h1m5s',
    'formatSourceUrlWithTime 支持 Twitch VOD ?t=1h1m5s');
  ok(formatSourceUrlWithTime('https://www.bilibili.com/video/BV1xx411c7mD', 42) === 'https://www.bilibili.com/video/BV1xx411c7mD?t=42',
    'formatSourceUrlWithTime 支持 Bilibili ?t=42');

  const sampleList = [{
    word: '尊い',
    kana: 'とうとい',
    pos: '形容词',
    pitch: '中高3',
    jlpt: 'N2',
    meaning: '珍贵；宝藏',
    sentence: 'この配信まじで尊い',
    title: 'JP Stream',
    url: 'https://www.youtube.com/watch?v=xyz',
    t: 95,
    tags: ['#YouTube', '#N2'],
  }];
  const csv = toAnkiCsv(sampleList);
  ok(csv.includes('中高3') && csv.includes('この配信まじで尊い') && csv.includes('t=95s'),
    'toAnkiCsv 导出包含音调、完整例句与带时间戳链接');
  const tsv = toAnkiTsvEnriched(sampleList);
  ok(tsv.includes('中高3') && tsv.includes('N2') && tsv.includes('t=95s'),
    'toAnkiTsvEnriched 导出包含音调、JLPT 与带时间戳链接');
  const md = toMarkdown(sampleList);
  ok(md.includes('中高3') && md.includes('N2') && md.includes('t=95s') && md.includes('この配信まじで尊い'),
    'toMarkdown 导出包含音调、JLPT、例句与时间戳原址');
}

console.log(`\ntest-v2-upgrades: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
