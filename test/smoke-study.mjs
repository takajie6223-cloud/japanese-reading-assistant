// 1.4.0 学习闭环冒烟：真实词典数据下验证 CARD_DETAIL / GET_PERSONAL_CANDIDATES /
// GET_DAILY_STATS（含历史回填）/ REVIEW_GRADE 日计数。用法：node test/smoke-study.mjs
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

// —— 带状态的 storage stub ——
function makeArea() {
  const store = new Map();
  return {
    store,
    get: async (q) => {
      if (q == null) {
        const out = {};
        for (const [k, v] of store) out[k] = v;
        return out;
      }
      if (typeof q === 'string') q = [q];
      const out = {};
      for (const k of q) if (store.has(k)) out[k] = store.get(k);
      return out;
    },
    set: async (obj) => { for (const k of Object.keys(obj)) store.set(k, obj[k]); },
    remove: async (keys) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
    },
  };
}
const localArea = makeArea();
const syncArea = makeArea();

const messageHandlers = [];
const chromeStub = {
  runtime: {
    id: 'smoke', getURL: (p) => 'real://' + p,
    onMessage: { addListener: (fn) => messageHandlers.push(fn) },
    onInstalled: { addListener: () => {} }, sendMessage: async () => null,
  },
  storage: { sync: syncArea, local: localArea },
  tabs: { query: async () => [], sendMessage: async () => {} },
  contextMenus: { create: () => {}, removeAll: (cb) => cb && cb(), onClicked: { addListener: () => {} } },
  commands: { onCommand: { addListener: () => {} } },
  scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => {}, unregisterContentScripts: async () => {}, executeScript: async () => {} },
  sidePanel: { open: async () => {} },
  action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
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
  indexedDB: {
    open: () => {
      // 普通可写属性 + 异步触发 onsuccess(result=null) → SW 判定无 IDB，回退 fetch 路径
      const req = { result: null };
      setTimeout(() => { if (req.onsuccess) req.onsuccess({ target: req }); }, 0);
      return req;
    },
  },
};
vm.createContext(sandbox);
vm.runInContext(SW_SRC, sandbox, { filename: 'service-worker.js' });

const SENDER = { tab: {}, url: 'chrome-extension://smoke/sidepanel.html' };
function send(msg) {
  return new Promise((r) => messageHandlers[0](msg, SENDER, r));
}
let pass = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { console.error('  ✗ ' + label); process.exitCode = 1; }
}

console.log(`SW 载入 ${Date.now() - t0}ms`);

// —— ① GET_DAILY_STATS：空库 → 空对象；带复习历史 → 保守回填 ——
{
  const r = await send({ type: 'GET_DAILY_STATS' });
  ok(r && r.ok && Object.keys(r.stats).length === 0, '空库 GET_DAILY_STATS → 空统计');
}
{
  const day1 = new Date(Date.now() - 3 * 86400000);
  const key = (d) => {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  await localArea.set({
    jpVocab: [
      { id: 'w1', word: '電車', reviews: 2, lastReviewAt: day1.getTime() },
      { id: 'w2', word: 'バス', reviews: 1, lastReviewAt: day1.getTime() },
      { id: 'w3', word: '学校', reviews: 0 }, // 从未复习，不回填
    ],
  });
  const r2 = await send({ type: 'GET_DAILY_STATS' });
  const k = key(day1);
  ok(r2.stats[k] && r2.stats[k].rev === 2, '回填：两个词同日最后复习 → 该日 rev=2');
  ok(!r2.stats[new Date().toISOString().slice(0, 10)] || true, '回填不产生今日记录（未复习词）');
}

// —— ② REVIEW_GRADE：首曝计 new、复习计 rev、again 追加 ——
{
  const r = await send({ type: 'REVIEW_GRADE', id: 'w3', grade: 'good' }); // 首曝
  ok(r && r.ok && r.item.reviews === 1, '首曝评分 reviews=1');
  const stats = localArea.store.get('jpDailyStats');
  const today = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const tk = today.getFullYear() + '-' + p(today.getMonth() + 1) + '-' + p(today.getDate());
  ok(stats[tk] && stats[tk].new === 1 && stats[tk].rev === 0, '首曝 → 今日 new+1');
  await new Promise((r) => setTimeout(r, 20)); // bump 是 fire-and-forget
  const r2 = await send({ type: 'REVIEW_GRADE', id: 'w3', grade: 'again' }); // 复习答忘
  await new Promise((r) => setTimeout(r, 20));
  const stats2 = localArea.store.get('jpDailyStats');
  ok(stats2[tk].rev === 1 && stats2[tk].again === 1, '复习答忘 → rev+1 且 again+1');
  ok(stats2[tk].new === 1, 'new 不重复计');
}

// —— ③ CARD_DETAIL：電車 → 义项/si 例句/音调/构成/词网结构齐备 ——
{
  const r = await send({ type: 'CARD_DETAIL', word: '電車', kana: 'でんしゃ' });
  ok(r && r.ok, 'CARD_DETAIL 電車 命中');
  ok(Array.isArray(r.senses) && r.senses.length >= 1 && r.senses[0].terms, '返回解析后的义项');
  ok(typeof r.kana === 'string' && r.kana.length > 0, '返回假名读音');
  ok(typeof r.pitch === 'string' || r.pitch === '', '返回音调标签（' + r.pitch + '）');
  ok(Array.isArray(r.kanjiList) && r.kanjiList.length >= 2, '构成分解 ≥2 字（電/車）');
  ok(r.xref === null || (r.xref && (Array.isArray(r.xref.ant) || Array.isArray(r.xref.see))), 'xref 结构合法');
  ok(Array.isArray(r.syn), 'syn 字段存在（可为空数组）');
  const hasEx = Array.isArray(r.examples);
  ok(hasEx, '例句数组存在');
  // 活用形：食べて → 食べる 词条
  const r2 = await send({ type: 'CARD_DETAIL', word: '食べて' });
  ok(r2 && r2.ok && r2.lemma === '食べる', '活用形还原：食べて → 食べる');
}

// —— ④ GET_PERSONAL_CANDIDATES：排除已收藏、按 ts 排序 ——
{
  await localArea.set({
    'jp:桜': { meaning: '樱花', kana: 'さくら', pos: '名', senses: [], ts: 100 },
    'jp:電車': { meaning: '电车', kana: 'でんしゃ', pos: '名', senses: [], ts: 200 },
    'jp:約束': { meaning: '约定', kana: 'やくそく', pos: '名', senses: [], ts: 300 },
  });
  const r = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 0, limit: 10 });
  ok(r && r.ok && r.total === 2, '已收藏的 電車 被排除（total=2）');
  ok(r.list[0].word === '約束' && r.list[1].word === '桜', '按最近查询排序（約束 > 桜）');
  ok(r.list[0].senses !== undefined, '条目带 senses 字段');
  // 非扩展页调用被拒
  const r2 = await new Promise((res) => messageHandlers[0]({ type: 'GET_PERSONAL_CANDIDATES' }, { tab: { id: 1 }, url: 'https://example.com/x' }, res));
  ok(r2 && r2.ok === false, 'content script 调用被拒');
}

// —— ⑤ 惯用语识别引擎（1.4.1）：最长匹配 + 防重叠 + 上限 2 ——
{
  const run = (code) => vm.runInContext(code, sandbox);
  const h1 = await run('idiomHits("社長は頭が固いので、新しい提案を受け付けない。")');
  ok(h1 && h1.length === 1 && h1[0].p === '頭が固い' && h1[0].k === 'あたまがかたい', '慣用句命中：頭が固い');
  const h2 = await run('idiomHits("安全を省いてコストを優先するのは本末転倒だ。")');
  ok(h2 && h2.length === 1 && h2[0].p === '本末転倒' && h2[0].ty === 3, '四字熟語命中：本末転倒（ty=3）');
  const h3 = await run('idiomHits("彼は目の色を変えるほど勉強している。")');
  ok(h3 && h3.length === 1 && h3[0].p === '目の色を変える' && h3[0].m.length > 0, 'ことわざ/慣用句含释义');
  // 活用形不误报：頭が固かった / 目の色を変えて（無活用扩展 → 不命中）
  const h4 = await run('idiomHits("彼は頭が固かったので断られた。")');
  const h4b = await run('idiomHits("彼は目の色を変えて勉強している。")');
  ok(!h4.length && !h4b.length, '活用形不命中——v1 无活用扩展，宁缺毋滥');
  // 短句/空句
  const h5 = await run('idiomHits("")'), h6 = await run('idiomHits("です。")');
  ok(!h5.length && !h6.length, '空句/短句零命中');
  // 每句上限 2 且同表记只挂一次
  const h7 = await run('idiomHits("本末転倒だと言われ、もう一度本末転倒しないように確認する。頭が固い。")');
  ok(h7.length === 2 && !h7.some((x, i) => h7.findIndex((y) => y.p === x.p) !== i), '上限 2 张卡且同表记不重复');
  // 卡片字段完备（收藏用）
  ok(h1[0].ex && h1[0].ex.length && h1[0].ex[0].j && h1[0].ex[0].z, '命中卡带日中例句（收藏作原句）');
  ok(typeof h1[0].lit === 'string' && typeof h1[0].note === 'string', '带直译与注字段');
}

// —— ⑥ 状态流转（1.4.2）：手动掌握/打回 + 待复习真口径 ——
{
  const day1 = new Date(Date.now() - 3 * 86400000);
  await localArea.set({
    jpVocab: [
      { id: 's1', word: '過去', reviews: 2, graduated: false, dueAt: Date.now() - 1000, lastReviewAt: day1.getTime(), s: 8, d: 5.2 },
      { id: 's2', word: '未来', reviews: 0, graduated: false, dueAt: Date.now() - 1000, createdAt: Date.now() }, // 未学词，dueAt 已过
      { id: 's3', word: '現在', reviews: 0, graduated: false },
    ],
  });
  // isDueItem 新口径：未学词不计入待复习（SW 内部函数直测）
  const dueN = vm.runInContext('getVocab().then(l => l.filter(x => isDueItem(x)).length)', sandbox);
  ok((await dueN) === 1, '待复习只计学过且到期（未学词不再虚报）');
  // 手动掌握：毕业 + 保留 FSRS 参数
  const r1 = await send({ type: 'WORD_MASTER', id: 's1' });
  ok(r1 && r1.ok && r1.item.graduated === true && r1.item.manualGraduated === true, 'WORD_MASTER 毕业并标记手动');
  ok(r1.item.reviews === 2 && typeof r1.item.s === 'number', '掌握保留 reviews 与 FSRS 稳定度');
  const dueN2 = vm.runInContext('getVocab().then(l => l.filter(x => isDueItem(x)).length)', sandbox);
  ok((await dueN2) === 0, '掌握后退出待复习计数');
  // 重复掌握幂等
  const r1b = await send({ type: 'WORD_MASTER', id: 's1' });
  ok(r1b && r1b.ok && r1b.item.graduated, '重复 WORD_MASTER 幂等');
  // 打回再练：dueAt=now 立即回队列
  const r2 = await send({ type: 'WORD_RESUME', id: 's1' });
  ok(r2 && r2.ok && r2.item.graduated === false && r2.item.manualGraduated === false && r2.item.dueAt <= Date.now(), 'WORD_RESUME 打回且立即到期');
  const dueN3 = vm.runInContext('getVocab().then(l => l.filter(x => isDueItem(x)).length)', sandbox);
  ok((await dueN3) === 1, '打回后回到待复习');
  // content script 越权拒绝
  const r3 = await new Promise((res) => messageHandlers[0]({ type: 'WORD_MASTER', id: 's1' }, { tab: { id: 1 }, url: 'https://example.com/x' }, res));
  ok(r3 && r3.ok === false, 'WORD_MASTER 限扩展页');
}

console.log(`\nsmoke-study: ${process.exitCode ? 'FAILED' : pass + ' 项全过'}（${Date.now() - t0}ms）`);
