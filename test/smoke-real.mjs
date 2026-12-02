// 真实数据冒烟测试：加载 src/data 真实词典文件，验证实际词条查询（比 fixture 测试更接近线上）
// 用法：node test/smoke-real.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');
const t0 = Date.now();

const messageHandlers = [];
const chromeStub = {
  runtime: {
    id: 'smoke', getURL: (p) => 'real://' + p,
    onMessage: { addListener: (fn) => messageHandlers.push(fn) },
    onInstalled: { addListener: () => {} }, sendMessage: async () => null,
  },
  storage: {
    sync: { get: async () => ({}), set: async () => {} },
    local: { get: async () => ({}), set: async () => {}, remove: async () => {} },
  },
  tabs: { query: async () => [], sendMessage: async () => {} },
  contextMenus: { create: () => {}, removeAll: (cb) => cb && cb(), onClicked: { addListener: () => {} } },
  commands: { onCommand: { addListener: () => {} } },
  scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => {}, unregisterContentScripts: async () => {}, executeScript: async () => {} },
  sidePanel: { open: async () => {} },
};
const sandbox = {
  chrome: chromeStub,
  navigator: { onLine: false },
  console, setTimeout, clearTimeout,
  fetch: async (url) => {
    const p = String(url).replace('real://', ROOT + '/');
    const data = JSON.parse(readFileSync(p, 'utf8'));
    return { ok: true, json: async () => data };
  },
  URL, Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math,
  // Round21（§4.1.2(3)）：importScripts 桩——SW 顶部真实加载 dict-core.js，
  // 使 globalThis.__JP_DICT_CORE__ 在沙箱内真实生效（SW 内嵌回退副本已物理剥离）。
  // __JP_DICT_CORE_SANDBOX_STUB__ 标记：SW 据此保持引擎 testMode（沙箱即时镜像语义）。
  importScripts: Object.assign(function (p) {
    if (String(p || '').indexOf('dict-core.js') >= 0) {
      vm.runInContext(DICT_CORE_SRC, sandbox, { filename: 'dict-core.js' });
      return;
    }
    if (String(p || '').indexOf('sw-live-asr.js') >= 0) {
      vm.runInContext(readFileSync(path.join(ROOT, 'src/background/sw-live-asr.js'), 'utf8'), sandbox, { filename: 'sw-live-asr.js' });
      return;
    }
    throw new Error('importScripts stub: unsupported path: ' + p);
  }, { __JP_DICT_CORE_SANDBOX_STUB__: true }),
};
vm.createContext(sandbox);
vm.runInContext(SW_SRC, sandbox, { filename: 'service-worker.js' });

function send(msg) {
  return new Promise((r) => messageHandlers[0](msg, { tab: {}, url: 'chrome-extension://smoke/x' }, r));
}
const run = (code) => vm.runInContext(code, sandbox);

console.log(`SW 载入 ${Date.now() - t0}ms`);

const tLoad = Date.now();
await run('loadLocalDict()');
console.log(`常用词典解析 ${Date.now() - tLoad}ms, 键数:`, run('LOCAL_DICT.size'));
await run('loadKanjiDict()');
await run('loadPitchDict()');
await run('loadNamesDict()');
console.log('汉字/音调/专名层加载完成, 专名条数:', run('NAMES_LIST.length'));

let ok = 0, bad = [];
async function expect(name, cond) {
  if (cond) { ok++; console.log('  ✓', name); }
  else { bad.push(name); console.error('  ✗', name); }
}

const r1 = await send({ type: 'LOOKUP', word: '食べた' });
await expect('食べた → dict+' + r1.source, r1.source === 'dict+食べる');
await expect('食べた 义项数 ' + r1.senses.length, r1.senses.length >= 2);
await expect('食べた 音调 ' + r1.pitch, !!r1.pitch);
await expect('食べた JLPT ' + r1.jlpt, r1.jlpt >= 1 && r1.jlpt <= 5);

const r2 = await send({ type: 'LOOKUP', word: '出る' });
await expect(`出る 全义项 ${r2.senses.length} 条`, r2.senses.length >= 4);

const r3 = await send({ type: 'LOOKUP', word: '掛かる' });
await expect('掛かる 带「通常假名」标签', r3.senses.some((s) => (s.tags || []).includes('通常假名')));

const r4 = await send({ type: 'LOOKUP', word: '菅義偉' });
await expect(`菅義偉 → names/${r4.source}`, r4.source === 'names' || r4.source === 'dict' || String(r4.source).startsWith('dict+'));
await expect('菅義偉 读音 ' + r4.kana, r4.kana === 'すがよしひで' || !!r4.kana);

const r5 = await send({ type: 'KANJI_LOOKUP', ch: '願' });
await expect('KANJI 願: 部首' + r5.kanji?.radical + ' ' + r5.kanji?.strokes + '画', r5.ok && r5.kanji.strokes > 0);

const r6 = await send({ type: 'LOOKUP', word: '走った' });
await expect(`走った → ${r6.source}`, String(r6.source).startsWith('dict+'));

const r7 = await send({ type: 'REVERSE_LOOKUP', query: '说中' });
await expect('反查「说中」→ 図星', r7.list.some((x) => x.word === '図星'));

const r8 = await send({ type: 'SEGMENT_SENTENCE', text: '彼は毎朝新聞を読む。' });
const segWords = r8.tokens.filter((t) => t.m).map((t) => t.w);
await expect('分词含 読む: ' + segWords.join('/'), segWords.includes('読む'));

const r9 = await send({ type: 'LOOKUP', word: 'アニメ' });
await expect('アニメ 词源 ' + r9.etymon, !!r9.etymon);

console.log(`\n${ok} 通过, ${bad.length} 失败${bad.length ? ': ' + bad.join(' / ') : ''}`);
process.exit(bad.length ? 1 : 0);
