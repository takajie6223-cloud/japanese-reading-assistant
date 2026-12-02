// 1.6.3 分工C 专项测试：第五题型「助词/活用主动输出」+ 标签筛选/打标闭环
// 覆盖：
//   A. study.js —— buildTodayQueue 的 tagFilter（不传=旧行为回归）、collectTagStats、vocabTags 防御
//   B. practice.js —— buildOutputQuestion 三模式（助词/活用/降级默写）、判分等价
//      （平假名/片假名/汉字/罗马字）、FSRS 三档回调、prAttachOutput 按位混入、标签练习队列
//   C. sidepanel.js —— 标签胶囊栏渲染/筛选/🎯 刷此标签、t 键打标、SET_VOCAB_TAGS 落账与
//      归一防御（去空白/去重/24 字截断/最多 10 个）
// 用法：node test/test-practice-output.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import {
  buildTodayQueue, collectTagStats, vocabTags,
} from '../src/lib/study.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');
let pass = 0;
let fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { fail++; console.error('  ✗ ' + label); process.exitCode = 1; }
}
const NOW = Date.now();

// ============ A. study.js：标签过滤队列 + 聚合统计 ============
console.log('—— A1. vocabTags 防御读取 ——');
ok(JSON.stringify(vocabTags(null)) === '[]', 'vocabTags(null) = []');
ok(JSON.stringify(vocabTags({})) === '[]', 'vocabTags 无 tags 字段 = []（旧数据兜底）');
ok(JSON.stringify(vocabTags({ tags: '金融' })) === '[]', 'vocabTags 非数组 tags = []');
ok(JSON.stringify(vocabTags({ tags: [' 金融 ', '', null, 'N1'] })) === JSON.stringify(['金融', 'N1']),
  'vocabTags 去首尾空白 + 剔除空串');

console.log('—— A2. buildTodayQueue 标签过滤 ——');
const VT = [
  { id: 't1', word: '為替', reviews: 2, graduated: false, dueAt: 100, tags: ['金融', 'N1'] },
  { id: 't2', word: '金利', reviews: 0, createdAt: 10, tags: ['金融'] },
  { id: 't3', word: '駅', reviews: 0, createdAt: 20, tags: ['生活'] },
  { id: 't4', word: '債券', reviews: 2, graduated: false, dueAt: 50, tags: ['金融'] },
  { id: 't5', word: '卒業', reviews: 5, graduated: true, dueAt: 1, tags: ['金融'] },
  { id: 't6', word: '無標籤', reviews: 2, graduated: false, dueAt: 10 },
];
{
  const r = buildTodayQueue(VT, { dailyNew: 5, dailyRevMax: 0, doneNew: 0, now: NOW });
  ok(r.dueCount === 3 && r.newInQueue === 2, '不传 tagFilter：旧行为回归（到期 3 + 新词 2）');
  const rt = buildTodayQueue(VT, { dailyNew: 5, dailyRevMax: 0, doneNew: 0, now: NOW, tagFilter: '金融' });
  const ids = rt.queue.map((x) => x.id);
  ok(rt.dueCount === 2 && rt.newInQueue === 1, 'tagFilter=金融：到期 2（t1/t4）+ 新词 1（t2）');
  ok(ids.includes('t1') && ids.includes('t4') && ids.includes('t2'), '队列只含带金融标签的词');
  ok(!ids.includes('t3') && !ids.includes('t6') && !ids.includes('t5'), '排除无标签词/他标签词/已毕业词');
  const r0 = buildTodayQueue(VT, { dailyNew: 5, doneNew: 0, now: NOW, tagFilter: '不存在' });
  ok(r0.queue.length === 0 && r0.dueCount === 0, 'tagFilter 无命中 → 空队列不炸');
  const rs = buildTodayQueue(VT, { dailyNew: 5, doneNew: 0, now: NOW, tagFilter: '  金融  ' });
  ok(rs.dueCount === 2, 'tagFilter 首尾空白自动 trim');
}

console.log('—— A3. collectTagStats 聚合统计 ——');
{
  const st = collectTagStats(VT);
  ok(st.length === 3, '三个标签各一条统计');
  ok(st[0].name === '金融' && st[0].count === 4, '金融 4 词且按词数降序排第一');
  ok(st[0].due === 2 && st[0].mastered === 1, '金融 待复习 2 / 已掌握 1（毕业词计入）');
  ok(st[1].name === 'N1' && st[1].count === 1, 'N1 1 词（同数按名升序）');
  ok(JSON.stringify(collectTagStats([{ word: 'x' }])) === '[]', '无标签词表 → 空统计');
}

// ============ vm 沙箱通用件（手法同 smoke-decks-ui.mjs） ============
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

class El {
  constructor(id) {
    this.id = id; this._html = ''; this.textContent = ''; this.className = '';
    this.children = []; this.dataset = {}; this.style = {}; this.disabled = false;
    this.value = ''; this._listeners = {};
    this.parentElement = { classList: { toggle() {} } };
    const set = new Set();
    this.classList = {
      toggle(c, on) { if (on === undefined) { set.has(c) ? set.delete(c) : set.add(c); } else if (on) set.add(c); else set.delete(c); },
      add(c) { set.add(c); }, remove(c) { set.delete(c); }, contains(c) { return set.has(c); },
    };
  }
  set innerHTML(v) { this._html = String(v); }
  get innerHTML() { return this._html; }
  addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); }
  removeEventListener() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  closest() { return null; }
  insertAdjacentHTML() {}
  remove() {}
  setAttribute() {}
  getAttribute() { return null; }
  focus() {}
}

const strip = (s) => s.replace(/^export\s+/gm, '').replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?$/gm, '');

function makeSandbox({ vocab, settings }) {
  const localArea = makeArea();
  const syncArea = makeArea();
  syncArea.set({ jpSettings: settings || { dailyNew: 10, dailyRevMax: 0 } });
  const sent = []; // chrome.runtime.sendMessage 出站记录
  const responders = []; // 响应器链（后注册优先）；GET_VOCAB 在模块加载前就绪（顶层 refresh 依赖）
  responders.push((m) => {
    if (m.type === 'GET_VOCAB') return { ok: true, list: vocab, known: {} };
    return undefined;
  });
  const chromeStub = {
    runtime: {
      id: 'c-test', getURL: (p) => 'real://' + p,
      onMessage: { addListener: () => {} },
      sendMessage: async (m) => {
        sent.push(m);
        for (let i = responders.length - 1; i >= 0; i--) {
          const r = responders[i](m);
          if (r !== undefined) return r;
        }
        return { ok: true };
      },
      openOptionsPage: () => {},
    },
    storage: { local: localArea, sync: syncArea, onChanged: { addListener: () => {} } },
  };
  const els = new Map();
  const docListeners = {};
  const documentStub = {
    getElementById: (id) => { if (!els.has(id)) els.set(id, new El(id)); return els.get(id); },
    querySelectorAll: () => [],
    querySelector: () => null,
    createElement: () => new El('x'),
    addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); },
    removeEventListener: () => {},
    body: { className: '' },
  };
  const winEvents = [];
  const sandbox = {
    chrome: chromeStub,
    document: documentStub,
    window: {
      addEventListener: () => {},
      dispatchEvent: (ev) => { winEvents.push(ev); return true; },
      matchMedia: () => ({ matches: false }),
    },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    console, setTimeout, clearTimeout, setInterval, clearInterval,
    alert: () => {}, confirm: () => true,
    speechSynthesis: { getVoices: () => [], speak: () => {}, cancel: () => {}, addEventListener: () => {}, speaking: false, pending: false },
    SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } },
    URL, Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math,
    fetch: async () => ({ ok: true, json: async () => ({}) }),
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox.window;
  sandbox.__els = els;
  sandbox.__docListeners = docListeners;
  sandbox.__sent = sent;
  sandbox.__winEvents = winEvents;
  sandbox.__responders = responders;
  vm.createContext(sandbox);
  return sandbox;
}

// ============ B. practice.js：第五题型纯函数 + 判分 + 标签练习 ============
const P_VOCAB = [
  { id: 'pv1', word: '電車', kana: 'でんしゃ', meaning: '电车', pos: '名词', sentence: '電車で学校へ行きます', tags: ['交通'] },
  { id: 'pv2', word: '食べる', kana: 'たべる', meaning: '吃', pos: '动词', sentence: '朝ご飯を食べました' },
  { id: 'pv3', word: '高い', kana: 'たかい', meaning: '贵的、高的', pos: '形容词', sentence: '値段が高くないです' },
  { id: 'pv4', word: '行く', kana: 'いく', meaning: '去', pos: '动词', sentence: '早く行けば間に合う' },
  { id: 'pv5', word: '図書館', kana: 'としょかん', meaning: '图书馆', pos: '名词', tags: ['场所', '交通'] },
  { id: 'pv6', word: '友達', kana: 'ともだち', meaning: '朋友', pos: '名词', sentence: '友達と映画を見ます' },
  { id: 'pv7', word: '家', kana: 'いえ', meaning: '家', pos: '名词', sentence: '家まで歩きます' },
];

console.log('—— B1. buildOutputQuestion 三模式 ——');
const pSb = makeSandbox({ vocab: P_VOCAB, settings: { dailyNew: 10 } });
vm.runInContext([
  strip(read('src/lib/tts.js')),
  strip(read('src/lib/romaji.js')),
  strip(read('src/lib/study.js')),
  strip(read('src/sidepanel/practice.js')),
].join('\n;\n'), pSb, { filename: 'practice-bundle.js' });
const evalP = (expr) => vm.runInContext(expr, pSb);

{
  const q = evalP(`buildOutputQuestion({ word: '電車', kana: 'でんしゃ', meaning: '电车', sentence: '電車で学校へ行きます' }, [])`);
  ok(q && q.mode === 'particle', '模式①：目标词后紧邻格助词 → particle');
  ok(q.answer === 'で' && JSON.stringify(q.accept) === JSON.stringify(['で']), 'particle 答案=で（accept 同步）');
  ok(q.sentence === '電車＿学校へ行きます', '助词挖空句正确（' + q.sentence + '）');
  ok(q.full === '電車で学校へ行きます' && q.tip.includes('電車'), '反馈带完整原句 + 提示含目标词');
  const q2 = evalP(`buildOutputQuestion({ word: '家', kana: 'いえ', meaning: '家', sentence: '家まで歩きます' }, [])`);
  ok(q2.mode === 'particle' && q2.answer === 'まで', '双字助词优先（まで 不被切成 ま）');
}
{
  const q = evalP(`buildOutputQuestion({ word: '食べる', kana: 'たべる', meaning: '吃', sentence: '朝ご飯を食べました' }, [])`);
  ok(q.mode === 'conj', '模式②：动词活用（原形不在句中）→ conj');
  ok(q.answer === '食べました', 'conj 答案=食べました');
  ok(q.accept.includes('たべました'), '活用形带假名等价变体（たべました）');
  ok(!q.sentence.includes('食べました') && q.sentence.includes('＿'), '活用形挖空句正确（' + q.sentence + '）');
  const qa = evalP(`buildOutputQuestion({ word: '高い', kana: 'たかい', meaning: '贵', sentence: '値段が高くないです' }, [])`);
  ok(qa.mode === 'conj' && qa.answer === '高くない', '形容词活用 + 尾部です裁剪（高くない）');
  ok(qa.accept.includes('たかくない'), '形容词假名变体（たかくない）');
  const qb = evalP(`buildOutputQuestion({ word: '行く', kana: 'いく', meaning: '去', sentence: '早く行けば間に合う' }, [])`);
  ok(qb.mode === 'conj' && qb.answer === '行けば', '五段动词ば形（行けば）');
}
{
  const q = evalP(`buildOutputQuestion({ word: '図書館', kana: 'としょかん', meaning: '图书馆', pos: '名词' }, [])`);
  ok(q.mode === 'recall' && q.answer === '図書館', '模式③：无例句 → 降级中译日默写');
  ok(q.accept.includes('としょかん'), '默写接受假名读音');
  ok(q.z === '图书馆' && q.hintChar === 'と' && q.pos === '名词', '降级卡带释义/词性/首字提示');
  const q2 = evalP(`buildOutputQuestion({ word: '本', sentence: '昨日は雨だった' }, [])`);
  ok(q2.mode === 'recall', '例句不含词头且无活用 → 回落 recall（绝不空题）');
  const poolQ = evalP(`buildOutputQuestion({ word: '友達', sentence: '' }, ['友達と映画を見ます'])`);
  ok(poolQ.mode === 'particle' && poolQ.answer === 'と', 'pool 例句参与出题（と）');
  ok(evalP(`buildOutputQuestion({ word: '' }, [])`) === null, '空词头 → null（唯一合法 null 场景）');
}

console.log('—— B2. 判分：假名/汉字/罗马字等价 + FSRS 三档 ——');
{
  const pq = evalP(`buildOutputQuestion({ word: '電車', sentence: '電車で学校へ行きます' }, [])`);
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(pq)}, 'で', false)`) === 'good', '平假名命中 → good');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(pq)}, 'デ', false)`) === 'good', '片假名等价 → good');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(pq)}, 'de', false)`) === 'good', '罗马字键入（de）→ good');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(pq)}, 'は', false)`) === 'again', '答错 → again');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(pq)}, 'で', true)`) === 'hard', '用过提示答对 → hard');
  const cq = evalP(`buildOutputQuestion({ word: '食べる', kana: 'たべる', sentence: '朝ご飯を食べました' }, [])`);
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(cq)}, '食べました', false)`) === 'good', '汉字形态命中 → good');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(cq)}, 'たべました', false)`) === 'good', '假名形态等价 → good');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(cq)}, 'tabemashita', false)`) === 'good', '罗马字 tabemashita → good');
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(cq)}, '食べた', false)`) === 'again', '活用形态错 → again');
  const rq = evalP(`buildOutputQuestion({ word: '図書館', kana: 'としょかん', meaning: '图书馆' }, [])`);
  ok(evalP(`prJudgeOutputAnswer(${JSON.stringify(rq)}, 'toshokan', false)`) === 'good', '默写罗马字 toshokan → good');
}

console.log('—— B3. prAttachOutput 按位混入 + prGrade FSRS 回调 ——');
{
  await evalP(`prLoadKnown()`);
  const swItems = [
    { id: 's0', word: '友達', kana: 'ともだち', type: 'quiz', q: {} },
    { id: 's1', word: '高い', kana: 'たかい', type: 'kana', q: {} },
    { id: 's2', word: '電車', kana: 'でんしゃ', type: 'quiz', q: {} },
    { id: 's3', word: '友達', kana: 'ともだち', type: 'listen', q: {} },
    { id: 's4', word: '図書館', kana: 'としょかん', type: 'cloze', q: {} },
    { id: 's5', word: '家', kana: 'いえ', type: 'listen', q: {} },
  ];
  const out = evalP(`prAttachOutput(${JSON.stringify(swItems)})`);
  ok(out.length === 6, '混入不改变队列长度');
  ok(out[0].type === 'quiz' && out[1].type === 'kana' && out[3].type === 'listen' && out[4].type === 'cloze',
    'i%3!==2 的题保持原题型');
  ok(out[2].type === 'output' && out[2].q.mode === 'particle' && out[2].q.answer === 'で' && out[2].id === 's2',
    '第 3 题替换为 output 且保留收藏 id（電車→で）');
  ok(out[5].type === 'output' && out[5].q.mode === 'particle' && out[5].q.answer === 'まで',
    '第 6 题替换为 output（家→まで）');
}
{
  evalP(`
    prState.items = [{ id: 'gx1', word: '電車', type: 'output', q: { mode: 'particle', answer: 'で', accept: ['で'] } }];
    prState.idx = 0; prState.right = 0; prState.wrong = 0; prState.answered = false;
  `);
  await evalP(`prGrade('hard')`);
  await evalP(`prGrade('again')`);
  const grades = pSb.__sent.filter((m) => m.type === 'REVIEW_GRADE').map((m) => m.grade);
  ok(JSON.stringify(grades) === JSON.stringify(['hard', 'again']), 'FSRS 三档直通 REVIEW_GRADE（hard/again）');
  ok(evalP('prState.right') === 1 && evalP('prState.wrong') === 1, '小结计数 hard 计对 / again 计错');
}

console.log('—— B4. 标签专属练习队列（prStartTagged）——');
{
  await evalP(`prStartTagged('交通')`);
  const items = evalP('prState.items');
  ok(evalP('prState.source') === 'tag' && evalP('prState.tag') === '交通', '会话态记录 tag 来源');
  ok(items.length === 2 && items.every((x) => x.type === 'output'),
    '标签队列只含带该标签词且全部为 output 题（交通：電車+図書館）');
  ok(items.some((x) => x.word === '電車' && x.q.mode === 'particle') &&
     items.some((x) => x.word === '図書館' && x.q.mode === 'recall'),
    '带例句词出助词题 / 无例句词出降级默写题');
  await evalP(`prStartTagged('不存在的标签')`);
  ok(evalP('prRoot().innerHTML').includes('还没有可练的词'), '空标签 → 提示页不炸');
}

// ============ C. sidepanel.js：标签栏 UI / t 键打标 / SET_VOCAB_TAGS 闭环 ============
console.log('—— C1. 标签胶囊栏渲染与筛选 ——');
const S_VOCAB = [
  { id: 'v1', word: '為替', kana: 'かわせ', meaning: '汇率', reviews: 2, graduated: false, dueAt: NOW - 1000, tags: ['金融', 'N1'] },
  { id: 'v2', word: '金利', kana: 'きんり', meaning: '利率', reviews: 0, createdAt: 1, tags: ['金融'] },
  { id: 'v3', word: '駅', kana: 'えき', meaning: '车站', reviews: 0, createdAt: 2, tags: ['生活'] },
  { id: 'v4', word: '手紙', kana: 'てがみ', meaning: '信', reviews: 2, graduated: true, dueAt: NOW - 2000, tags: ['金融'] },
];
const sSb = makeSandbox({ vocab: S_VOCAB, settings: { dailyNew: 10, dailyRevMax: 0 } });
sSb.__responders.push((m) => { // SET_VOCAB_TAGS 响应：返回更新后的整条 item
  if (m.type === 'SET_VOCAB_TAGS') {
    const it = S_VOCAB.find((x) => x.word === m.word);
    return { ok: true, item: Object.assign({}, it, { tags: m.tags }), allTags: m.tags };
  }
  return undefined;
});
vm.runInContext([
  strip(read('src/lib/tts.js')),
  strip(read('src/lib/export.js')),
  strip(read('src/lib/study.js')),
  strip(read('src/lib/romaji.js')),
  strip(read('src/sidepanel/sidepanel.js')),
].join('\n;\n'), sSb, { filename: 'sidepanel-bundle.js' });
const evalS = (expr) => vm.runInContext(expr, sSb);
await new Promise((r) => setTimeout(r, 30)); // 顶层 refresh 完成

{
  const bar = sSb.__els.get('tagbar');
  ok(bar.innerHTML.includes('全部') && bar.innerHTML.includes('#金融') && bar.innerHTML.includes('#生活'),
    '胶囊栏渲染：全部 + 动态标签（#金融/#生活）');
  ok(bar.innerHTML.includes('<b>3</b>'), '金融计数 3（含已毕业词）');
  ok(!bar.classList.contains('hidden'), '有标签时栏可见');

  // 点「金融」胶囊 → activeTag 生效 + filtered 只剩命中词
  const pill = { dataset: { tag: '金融' }, closest: (sel) => (sel === '[data-tag]' ? pill : null) };
  for (const fn of bar._listeners.click || []) await fn({ target: pill, stopPropagation() {}, preventDefault() {} });
  ok(evalS('activeTag') === '金融', '点击胶囊 → activeTag=金融');
  ok(JSON.stringify(evalS('filtered().map(x=>x.id)')) === JSON.stringify(['v1', 'v2', 'v4']),
    '筛选后只剩带金融标签的词（含已毕业）');
  // 再点同胶囊 = 取消
  for (const fn of bar._listeners.click || []) await fn({ target: pill, stopPropagation() {} });
  ok(evalS('activeTag') === null && evalS('filtered().length') === 4, '再点同胶囊 → 取消筛选还原全部');
}

console.log('—— C2. 🎯 仅刷此标签（复习队列） ——');
{
  const bar = sSb.__els.get('tagbar');
  const pill = { dataset: { tag: '金融' }, closest: (sel) => (sel === '[data-tag]' ? pill : null) };
  for (const fn of bar._listeners.click || []) await fn({ target: pill, stopPropagation() {} });
  const goBtn = { dataset: { taggo: 'review' }, closest: (sel) => (sel === '[data-taggo]' ? goBtn : null) };
  for (const fn of bar._listeners.click || []) await fn({ target: goBtn, stopPropagation() {} });
  ok(sSb.document.body.className === 'v-review', '🎯 复习此标签 → 进入复习视图');
  ok(JSON.stringify(evalS('reviewQueue.map(x=>x.id)')) === JSON.stringify(['v1', 'v2']),
    '队列只含金融标签的到期词（v1）与新词（v2），毕业词 v4 不进');
  evalS(`setView('home')`);
}

console.log('—— C3. t 键打标 + SET_VOCAB_TAGS 落账 + 归一防御 ——');
{
  evalS(`setView('home'); cursorId = 'v1';`);
  const keyFns = sSb.__docListeners.keydown || [];
  ok(keyFns.length > 0, 'keydown 监听已注册');
  for (const fn of keyFns) fn({ key: 't', preventDefault() {}, ctrlKey: false, metaKey: false, altKey: false, isComposing: false });
  ok(evalS('tagInputId') === 'v1', 't 键 → 光标行（v1）进入打标态');
  await evalS(`commitTagInput('  外汇  ')`);
  const tagMsgs = sSb.__sent.filter((m) => m.type === 'SET_VOCAB_TAGS');
  ok(tagMsgs.length === 1, 'commitTagInput → SET_VOCAB_TAGS 出站一次');
  ok(tagMsgs[0].word === '為替' && tagMsgs[0].reading === 'かわせ',
    '消息带 word + reading（冻结协议口径）');
  ok(JSON.stringify(tagMsgs[0].tags) === JSON.stringify(['金融', 'N1', '外汇']),
    '新增标签去空白后与既有标签合并（金融/N1/外汇）');
  ok(evalS('list.find(x=>x.id==="v1").tags.join(",")') === '金融,N1,外汇',
    'SW 响应 item 回填本地词表（局部更新，非整表重绘）');
  ok(evalS('tagInputId') === null, '提交后输入框态清空');
  // 已存在标签 → 不出站
  const before = sSb.__sent.filter((m) => m.type === 'SET_VOCAB_TAGS').length;
  await evalS(`commitTagInput('金融')`);
  ok(sSb.__sent.filter((m) => m.type === 'SET_VOCAB_TAGS').length === before, '重复标签不再出站（toast 提示）');
  // 归一防御：截断/去重/上限
  ok(evalS(`normalizeTagList([' a ', 'a', 'b'.repeat(30)].concat(Array.from({length: 12}, (_, i) => 't' + i))).length`) === 10,
    'normalizeTagList：最多保留 10 个');
  ok(evalS(`normalizeTagList(['b'.repeat(30)])[0].length`) === 24, '单标签截断 24 字');
  ok(JSON.stringify(evalS(`normalizeTagList([' a ', '', null, 'a'])`)) === JSON.stringify(['a']),
    'normalizeTagList：去空白/去空/去重');
}

console.log('—— C4. 复习卡标签区 ——');
{
  evalS(`renderReviewTags(list.find(x=>x.id==='v1'))`);
  const rv = sSb.__els.get('rv-tags');
  ok(rv.innerHTML.includes('#金融') && rv.innerHTML.includes('#N1'), '复习卡背面渲染标签胶囊');
  ok(rv.innerHTML.includes('＋ 标签'), '复习卡带 ＋标签 打标入口');
  evalS(`renderReviewTags({ id: 'zz', word: '無タグ' })`);
  ok(sSb.__els.get('rv-tags').innerHTML.includes('无标签'), '无标签词显示「无标签」占位');
}

console.log(`\ntest-practice-output: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
