// P2-2 词书中心（任务Y）验证：loadDecks 懒加载/回落 + 队列打通 + 单元解锁规则
// 用法：node test/test-decks.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { buildTodayQueue, isNewItem } from '../src/lib/study.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');

let pass = 0, fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.error('  ✗ ' + label); process.exitCode = 1; }
}
function eq(a, b, label) {
  const okv = JSON.stringify(a) === JSON.stringify(b);
  if (okv) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.error(`  ✗ ${label}\n    期望 ${JSON.stringify(b)}\n    实际 ${JSON.stringify(a)}`); process.exitCode = 1; }
}

// —— SW 沙箱（与 smoke-study 同构）——
function makeArea() {
  const store = new Map();
  return {
    store,
    get: async (q) => {
      if (q == null) { const o = {}; for (const [k, v] of store) o[k] = v; return o; }
      if (typeof q === 'string') q = [q];
      const o = {}; for (const k of q) if (store.has(k)) o[k] = store.get(k); return o;
    },
    set: async (obj) => { for (const k of Object.keys(obj)) store.set(k, obj[k]); },
    remove: async (keys) => { for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k); },
  };
}
const localArea = makeArea();
const syncArea = makeArea();
const messageHandlers = [];
const chromeStub = {
  runtime: {
    id: 'decks', getURL: (p) => 'real://' + p,
    onMessage: { addListener: (fn) => messageHandlers.push(fn) },
    onInstalled: { addListener: () => {} }, sendMessage: async () => null,
  },
  storage: { sync: syncArea, local: localArea },
  tabs: { query: async () => [], sendMessage: async () => {} },
  contextMenus: { create: () => {}, removeAll: (cb) => cb && cb(), onClicked: { addListener: () => {} } },
  commands: { onCommand: { addListener: () => {} } },
  scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => [], unregisterContentScripts: async () => [], executeScript: async () => {} },
  sidePanel: { open: async () => {} },
  action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
};
// fetch 打到真实文件；可以强制让 decks.json 失败以验证回落
let failDecks = false;
const sandbox = {
  chrome: chromeStub,
  navigator: { onLine: false },
  console, setTimeout, clearTimeout,
  fetch: async (url) => {
    const p = String(url).replace('real://', ROOT + '/');
    if (failDecks && p.endsWith('src/data/decks.json')) throw new Error('forced fail');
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
  indexedDB: {
    open: () => {
      const req = { result: null };
      setTimeout(() => { if (req.onsuccess) req.onsuccess({ target: req }); }, 0);
      return req;
    },
  },
};
vm.createContext(sandbox);
vm.runInContext(SW_SRC, sandbox, { filename: 'service-worker.js' });
const SENDER = { tab: {}, url: 'chrome-extension://decks/sidepanel.html' };
function send(msg) { return new Promise((r) => messageHandlers[0](msg, SENDER, r)); }

console.log('—— ① SW: GET_DECKS 懒加载真实 decks.json ——');
{
  const r = await send({ type: 'GET_DECKS' });
  ok(r && r.ok && Array.isArray(r.decks), 'GET_DECKS 返回 ok + decks 数组');
  ok(r.decks.length >= 2, `真实词书 ${r.decks.length} 本（≥2）`);
  const n3 = r.decks.find((d) => d.id === 'n3');
  ok(!!n3, '含 n3 词书');
  ok(Array.isArray(n3.units) && n3.units.length > 0, 'n3 有单元数组');
  ok(Array.isArray(n3.units[0]) && typeof n3.units[0][0] === 'string', '单元内是词字符串数组');
  ok(n3.units.every((u) => Array.isArray(u)), '所有单元均为数组');
  // 二次调用走缓存，不重复 fetch
  const r2 = await send({ type: 'GET_DECKS' });
  ok(r2.decks === r.decks, '二次 GET_DECKS 命中缓存（同引用）');
}

console.log('—— ② SW: decks.json 不可用 → 回落 fixtures ——');
{
  failDecks = true;
  // 绕过缓存：新建沙箱实例（独立 chrome stub，独立 handler 数组）
  const h2 = [];
  const chrome2 = {
    ...chromeStub,
    runtime: { ...chromeStub.runtime, onMessage: { addListener: (fn) => h2.push(fn) } },
  };
  const sb2 = {
    chrome: chrome2, navigator: { onLine: false }, console, setTimeout, clearTimeout,
    fetch: sandbox.fetch, URL, Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math,
    indexedDB: sandbox.indexedDB,
  };
  vm.createContext(sb2);
  vm.runInContext(SW_SRC, sb2, { filename: 'service-worker2.js' });
  const r = await new Promise((res) => h2[0]({ type: 'GET_DECKS' }, SENDER, res));
  ok(r && r.ok && Array.isArray(r.decks) && r.decks.length === 2, '回落成功：fixtures 两本书');
  ok(r.decks[0].units.length === 2 && r.decks[1].units.length === 2, 'fixtures 每本 2 单元');
  failDecks = false;
}

console.log('—— ③ 单元解锁规则（顺序解锁：已完成+当前+下一个）——');
{
  // 复刻 sidepanel.js 的 unitState 判定
  const progress = { current: 'n3', done: { 'n3-u01': 1 }, unitIdx: { n3: 1 } };
  const unitKey = (id, idx) => id + '-u' + String(idx + 1).padStart(2, '0');
  const unitState = (idx) => {
    if (progress.done[unitKey('n3', idx)]) return 'done';
    const cur = Number.isFinite(Number(progress.unitIdx.n3)) ? Number(progress.unitIdx.n3) : 0;
    if (idx === cur) return 'cur';
    if (idx === cur + 1) return 'next';
    return 'locked';
  };
  eq(unitState(0), 'done', '单元 0 已完成 → done');
  eq(unitState(1), 'cur', '单元 1 当前 → cur');
  eq(unitState(2), 'next', '单元 2 下一个 → next（可点）');
  eq(unitState(3), 'locked', '单元 3 跳过 → locked（灰态不可点）');
}

console.log('—— ④ 队列打通：词书词优先入队 ——');
{
  const t = { new: 0 };
  const dailyNew = 10;
  const deckWords = ['鮭', '大', '亥', '只', '番'];
  // 模拟：SAVE_WORD 后 refresh，词进入生词本 list（reviews=0 → 未学新词）
  const list = deckWords.map((w, i) => ({ id: 'x' + i, word: w, reviews: 0, type: 'word', createdAt: 100 + i }));
  list.push({ id: 'old1', word: '東', reviews: 0, type: 'word', createdAt: 1 }); // 生词本旧未学词
  const r = buildTodayQueue(list, { dailyNew, dailyRevMax: 0, doneNew: t.new, newFirst: deckWords });
  eq(r.newInQueue, 6, '未学词 6 个（5 词书 + 1 生词本），配额 10 全部入队');
  const news = r.queue.filter((x) => isNewItem(x)).map((x) => x.word);
  eq(news.slice(0, 5), ['鮭', '大', '亥', '只', '番'], '词书当前单元的词按序排在最前');
  eq(news[5], '東', '剩余位置由生词本未学词补足');
  // 不传 newFirst 时保持原行为（按 createdAt 升序）
  const r2 = buildTodayQueue(list, { dailyNew, dailyRevMax: 0, doneNew: 0 });
  const news2 = r2.queue.filter((x) => isNewItem(x)).map((x) => x.word);
  eq(news2[0], '東', '无 newFirst 时仍按收藏时间（向后兼容）');
}

console.log('—— ⑤ 队列打通：配额有余 → 生词本补足 ——');
{
  const deckWords = ['鮭', '大'];
  const list = [
    ...deckWords.map((w, i) => ({ id: 'd' + i, word: w, reviews: 0, type: 'word', createdAt: 100 + i })),
    { id: 'o1', word: '東', reviews: 0, type: 'word', createdAt: 1 },
    { id: 'o2', word: '京', reviews: 0, type: 'word', createdAt: 2 },
    { id: 'o3', word: '都', reviews: 0, type: 'word', createdAt: 3 },
  ];
  const r = buildTodayQueue(list, { dailyNew: 5, dailyRevMax: 0, doneNew: 0, newFirst: deckWords });
  const news = r.queue.filter((x) => isNewItem(x)).map((x) => x.word);
  eq(news.length, 5, '配额 5 全部填满');
  eq(news.slice(0, 2), ['鮭', '大'], '词书词占前 2');
  eq(news.slice(2), ['東', '京', '都'], '剩余配额由生词本未学词按时间补足');
}

console.log('—— ⑥ 队列打通：doneNew 扣减配额 ——');
{
  const list = [
    { id: 'a', word: '鮭', reviews: 0, type: 'word', createdAt: 1 },
    { id: 'b', word: '大', reviews: 0, type: 'word', createdAt: 2 },
    { id: 'c', word: '亥', reviews: 0, type: 'word', createdAt: 3 },
  ];
  const r = buildTodayQueue(list, { dailyNew: 3, dailyRevMax: 0, doneNew: 2, newFirst: ['鮭'] });
  eq(r.newInQueue, 1, 'doneNew=2 → 新词配额 3-2=1');
  eq(r.queue.filter((x) => isNewItem(x)).map((x) => x.word), ['鮭'], '唯一入队的是词书优先词');
}

console.log('—— ⑦ 复习词不受 newFirst 影响 ——');
{
  const NOW = Date.now();
  const list = [
    { id: 'due', word: '复习', reviews: 3, dueAt: NOW - 1000, type: 'word', createdAt: 1 },
    { id: 'new', word: '新词', reviews: 0, type: 'word', createdAt: 2 },
  ];
  const r = buildTodayQueue(list, { dailyNew: 5, dailyRevMax: 0, doneNew: 0, newFirst: ['新词'] });
  eq(r.dueCount, 1, '到期复习 1 个');
  ok(r.queue.some((x) => x.word === '复习'), '复习词仍在队列中');
  ok(r.queue.some((x) => x.word === '新词'), '新词也在队列中');
}

console.log(`\ndecks.test: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
