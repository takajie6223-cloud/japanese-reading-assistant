// 1.4.5 P2-3 四题型练习生成器测试：vm stub 手法同 test/smoke-study.mjs

// 种子 PRNG（mulberry32）：注入 sandbox 替换 Math.random，消除断言数随题型随机浮动（1.4.7）
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 覆盖：queue 取词口径 / 四类题面字段合法 / 无例句（例句不含词头）降级 quiz /
//       quiz 干扰项不与正确义重复 / deck 模式逐词收藏进生词本并带回收藏 id
// 用法：node test/test-practice.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
const DICT = JSON.parse(readFileSync(path.join(ROOT, 'src/data/jmdict-common.json'), 'utf8'));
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
    id: 'test-practice', getURL: (p) => 'real://' + p,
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
  URL, Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON,
  Math: Object.assign(Object.create(Math), { random: mulberry32(20261026) }), // 1.4.7：种子 PRNG，题型序列确定→断言数稳定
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

const SENDER = { tab: {}, url: 'chrome-extension://test-practice/sidepanel.html' };
function send(msg) {
  return new Promise((r) => messageHandlers[0](msg, SENDER, r));
}
let pass = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { console.error('  ✗ ' + label); process.exitCode = 1; }
}

// —— 测试词：全部为真实词典词条 ——
const DUE_WORDS = ['電車', '学校', '図書館', '食べる']; // 4 个到期复习词
const FRESH_WORDS = ['飲む', '行く', '見る', '友達', '先生', '会社']; // 6 个未学新词
const GRAD_WORD = '手紙'; // 已毕业词：不应出现在练习里

console.log(`SW 载入 ${Date.now() - t0}ms`);

// —— ① queue 模式：到期优先 + 新词补足共 10 个，已毕业词不进 ——
{
  const dayAgo = Date.now() - 86400000;
  await localArea.set({
    jpVocab: [
      ...DUE_WORDS.map((w, i) => ({ id: 'due_' + i, word: w, reviews: 2, graduated: false, dueAt: dayAgo + i, lastReviewAt: dayAgo })),
      ...FRESH_WORDS.map((w, i) => ({ id: 'new_' + i, word: w, reviews: 0, graduated: false, createdAt: Date.now() + i })),
      { id: 'grad_0', word: GRAD_WORD, reviews: 5, graduated: true, dueAt: dayAgo },
    ],
  });
  const r = await send({ type: 'PRACTICE_GEN', source: 'queue', n: 10 });
  ok(r && r.ok && Array.isArray(r.items), 'PRACTICE_GEN 返回 ok + items');
  ok(r.items.length === 10, 'queue 模式返回 10 项（4 到期 + 6 新词）');
  const ids = r.items.map((x) => x.id);
  ok(DUE_WORDS.every((_, i) => ids.includes('due_' + i)), '4 个到期复习词全部入选');
  ok(!ids.includes('grad_0'), '已毕业词不进练习');
  ok(r.items.every((x) => typeof x.id === 'string' && typeof x.word === 'string' && typeof x.kana === 'string'), '每项带 id/word/kana');
  ok(r.items.every((x) => ['quiz', 'kana', 'listen', 'cloze'].includes(x.type)), 'type ∈ 四题型');
  const types = new Set(r.items.map((x) => x.type));
  console.log('  · 本轮题型分布：', [...types].join('/'));
}

// —— ② 四类题面字段合法性（跨 4 轮验证每道题的结构）——
{
  let seen = new Set();
  for (let round = 0; round < 4; round++) {
    const r = await send({ type: 'PRACTICE_GEN', source: 'queue', n: 10 });
    for (const it of r.items) {
      seen.add(it.type);
      if (it.type === 'quiz') {
        ok2(Array.isArray(it.q.options) && it.q.options.length === 4, `${it.word} quiz 4 选项`);
        ok2(new Set(it.q.options).size === 4, `${it.word} quiz 选项无重复文本`);
        ok2(Number.isInteger(it.q.answer) && it.q.answer >= 0 && it.q.answer < 4, `${it.word} quiz answer 索引合法`);
      } else if (it.type === 'kana') {
        ok2(/^[\u3041-\u3096ー]+$/.test(it.q.answer), `${it.word} kana 答案为平假名（${it.q.answer}）`);
        ok2(typeof it.q.tip === 'string' && it.q.tip.startsWith(it.word.charAt(0)) && it.q.tip.includes(String(it.word.length)), `${it.word} kana tip=词头首字符+字数（${it.q.tip}）`);
      } else if (it.type === 'listen') {
        ok2(Array.isArray(it.q.options) && it.q.options.length === 4, `${it.word} listen 4 选项`);
        ok2(it.q.options.includes(it.word), `${it.word} listen 选项含正确词头`);
        ok2(it.q.say === it.word && it.q.answer === it.q.options.indexOf(it.word), `${it.word} listen say/answer 一致`);
      } else if (it.type === 'cloze') {
        ok2(it.q.sentence.includes('＿＿＿'), `${it.word} cloze 句含挖空`);
        ok2(!it.q.sentence.includes(it.q.answer) && it.q.answer === it.word, `${it.word} cloze 答案=词头且原句已挖掉`);
        ok2(typeof it.q.z === 'string', `${it.word} cloze 带中译`);
      }
    }
  }
  ok(true, `四轮 ${seen.size} 类题面结构全部合法（题型覆盖：${[...seen].join('/')}）`);
}
function ok2(cond, label) {
  if (cond) { pass++; }
  else { console.error('  ✗ ' + label); process.exitCode = 1; }
}

// —— ③ 无例句词降级 quiz：直测 builder 钩子（先任意出一次题挂上 practiceGen._q）——
{
  await send({ type: 'PRACTICE_GEN', source: 'queue', n: 1 });
  // 找「例句存在但均不含词头原文」的词（易しい：ex 只用 やさしい 书写）
  let noExWord = null;
  for (const e of DICT.e) {
    const w = (e.w || [])[0];
    if (w && w.length >= 2 && e.s && e.s.length && (e.ex || []).length && !e.ex.some((x) => x.j && x.j.includes(w))) {
      noExWord = w; break;
    }
  }
  ok(!!noExWord, '找到例句不含词头原文的样本词（' + noExWord + '）');
  const clozeQ = await vm.runInContext(
    `practiceGen._q.clozeQ(${JSON.stringify(noExWord)}, LOCAL_DICT.get(${JSON.stringify(noExWord)}))`, sandbox);
  ok(clozeQ === null, 'clozeQ 返回 null → 降级信号');
  const quizQ = await vm.runInContext(
    `practiceGen._q.quizQ(${JSON.stringify(noExWord)}, LOCAL_DICT.get(${JSON.stringify(noExWord)}))`, sandbox);
  ok(quizQ && quizQ.options.length === 4 && Number.isInteger(quizQ.answer), '降级后 quiz 可正常出题');
  // 集成：词书里只放该词 → 生成的题绝不该是 cloze
  await localArea.set({ jpVocab: [{ id: 'noex_0', word: noExWord, reviews: 2, graduated: false, dueAt: Date.now() - 1000 }] });
  const r = await send({ type: 'PRACTICE_GEN', source: 'queue', n: 1 });
  ok(r.items.length === 1 && r.items[0].word === noExWord && r.items[0].type !== 'cloze',
    `无例句词 ${noExWord} 实际生成题型=${r.items[0].type}（非 cloze）`);
}

// —— ④ quiz 干扰项：不与正确义重复，正确项在 answer 位 ——
{
  await localArea.set({ jpVocab: [{ id: 'qz_0', word: '電車', reviews: 2, graduated: false, dueAt: Date.now() - 1000 }] });
  const r = await send({ type: 'PRACTICE_GEN', source: 'queue', n: 1 });
  const quiz = r.items.find((x) => x.type === 'quiz') || (await (async () => {
    // 兜底：该轮没抽中 quiz 就直测钩子
    return await vm.runInContext(`practiceGen._q.quizQ('電車', LOCAL_DICT.get('電車'))`, sandbox);
  })());
  // 集成项结构 {…, q:{options,answer}}，钩子直测返回扁平 {options,answer}——归一化
  const qz = quiz.q || quiz;
  const correct = qz.options[qz.answer];
  ok(typeof correct === 'string' && correct.length > 0 && correct.length <= 40, '正确义=首义项截 40 字（' + correct + '）');
  ok(new Set(qz.options).size === 4 && qz.options.filter((x) => x === correct).length === 1, '干扰项不与正确义同文本且互相不同');
  const syn = await send({ type: 'CARD_DETAIL', word: '電車' });
  if (syn && syn.ok && syn.syn && syn.syn.length) {
    const synSenses = qz.options.filter((o) => o !== correct);
    ok(synSenses.length === 3, 'syn 命中时干扰项仍补满 3 个（最强干扰优先路径不空转）');
  }
}

// —— ⑤ deck 模式：逐词 upsertWord 收藏，题目挂收藏后 id，词典未命中词跳过 ——
{
  await localArea.set({ jpVocab: [] }); // 清库：收藏断言才有意义
  vm.runInContext(`
    loadDecks = async function () {
      return { books: [{ id: 'tb', name: '测试书', units: [['電車', '学校', '食べる', '測試不存在詞XYZ']] }] };
    };
  `, sandbox);
  const r = await send({ type: 'PRACTICE_GEN', source: 'deck', deckId: 'tb', unitIdx: 0, n: 10 });
  ok(r && r.ok && r.items.length === 3, 'deck 单元 4 词中 3 个命中词典并出题（未命中词跳过）');
  const vocab = localArea.store.get('jpVocab') || [];
  for (const w of ['電車', '学校', '食べる']) {
    ok(vocab.some((x) => x.word === w), `「${w}」已收藏进生词本（练习即正式学习）`);
  }
  ok(!vocab.some((x) => x.word.includes('不存在詞')), '词典未命中词未被收藏');
  ok(r.items.every((it) => {
    const v = vocab.find((x) => x.word === it.word);
    return v && it.id === v.id;
  }), '题目 id 与收藏后 jpVocab 条目 id 一致');
}

// —— ⑥ queue 空库：返回空数组不炸 ——
{
  await localArea.set({ jpVocab: [] });
  const r = await send({ type: 'PRACTICE_GEN', source: 'queue', n: 10 });
  ok(r && r.ok && r.items.length === 0, '空生词本 → items=[]');
  const r2 = await send({ type: 'PRACTICE_GEN' }); // 无 source 缺省走 queue
  ok(r2 && r2.ok && Array.isArray(r2.items), '缺省 source 兼容（按 queue 处理）');
}

console.log(`\ntest-practice: ${process.exitCode ? 'FAILED' : pass + ' 项全过'}（${Date.now() - t0}ms）`);
