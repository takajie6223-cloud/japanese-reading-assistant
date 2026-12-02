// 1.6.3 分工A 专项测试：生词分桶增量持久化引擎 + 多标签（Tags）端点 + 标签导出 + 热词 LRU 持久化。
// 沙箱手法同 test/smoke-study.mjs（Map storage + 内存 IndexedDB），词典数据用小体积 fixture。
// 用法：node test/test-storage-tags.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { toAnkiCsv, toAnkiTsvEnriched, toMarkdown, userTagList } from '../src/lib/export.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');
const t0 = Date.now();

// —— 小词典 fixture（够 LOOKUP 走通词典路径并写入查询缓存即可）——
const FIX = {
  'versions.json': { common: 'vt1', fullSharded: false },
  'jmdict-common.json': {
    v: 'vt1', n: 2,
    e: [
      { w: ['電車'], k: ['でんしゃ'], p: '名词', s: [{ t: '电车', p: '名词', m: [], f: [], x: '' }], j: 5, r: 3 },
      { w: ['駅'], k: ['えき'], p: '名词', s: [{ t: '车站', p: '名词', m: [], f: [], x: '' }], j: 5, r: 2 },
    ],
  },
  'kanji.json': { v: 't', m: { 電: { o: ['デン'], u: [], r: '雨', sc: 13, g: 2, j: 5, f: 100, e: ['electricity'] } } },
  'pitch.json': { v: 't', m: { '電車\tでんしゃ': '中高1' } },
};

// —— 带状态的 storage stub（同 smoke-study）——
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
      if (Array.isArray(q)) {
        const out = {};
        for (const k of q) if (store.has(k)) out[k] = store.get(k);
        return out;
      }
      const out = {};
      for (const k of Object.keys(q)) if (store.has(k)) out[k] = store.get(k);
      return out;
    },
    set: async (obj) => { for (const k of Object.keys(obj)) store.set(k, obj[k]); },
    remove: async (keys) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
    },
  };
}

// —— 内存版 IndexedDB（同 sw-load：get/put 即可覆盖 dictCache 面）——
function makeIDB() {
  const store = new Map();
  return {
    store,
    open() {
      const req = {};
      setTimeout(() => {
        req.result = {
          createObjectStore() {},
          transaction() {
            return {
              objectStore() {
                return {
                  get(k) {
                    const r = {};
                    setTimeout(() => { r.result = store.has(k) ? store.get(k) : undefined; r.onsuccess && r.onsuccess(); }, 0);
                    return r;
                  },
                  put(v, k) { store.set(k, v); },
                  openCursor() {
                    const r = {};
                    setTimeout(() => { r.result = null; r.onsuccess && r.onsuccess(); }, 0);
                    return r;
                  },
                };
              },
            };
          },
        };
        req.onsuccess && req.onsuccess();
      }, 0);
      return req;
    },
  };
}

const idb = makeIDB();
const localArea = makeArea();
const syncArea = makeArea();

function makeSandbox(label) {
  const messageHandlers = [];
  const fetchLog = [];
  const chromeStub = {
    runtime: {
      id: label,
      getURL: (p) => 'chrome-extension://' + label + '/' + p,
      onMessage: { addListener: (fn) => messageHandlers.push(fn) },
      onInstalled: { addListener: () => {} },
      sendMessage: async () => null,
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
      fetchLog.push(String(url));
      const name = String(url).split('/').pop().split('?')[0];
      if (FIX[name]) return { ok: true, json: async () => FIX[name] };
      throw new Error('fetch blocked: ' + url); // 附件缺失 → 各加载器负缓存回落（与线上行为一致）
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
    indexedDB: idb,
    IDBKeyRange: { bound: (a, b) => ({ a, b }) },
  };
  vm.createContext(sandbox);
  vm.runInContext(SW_SRC, sandbox, { filename: 'service-worker-' + label + '.js' });
  const send = (msg, url) =>
    new Promise((r) => messageHandlers[0](msg, { tab: {}, url: url || 'chrome-extension://' + label + '/sidepanel.html' }, r));
  const sendRaw = (msg, senderUrl) =>
    new Promise((r) => messageHandlers[0](msg, { tab: { id: 1 }, url: senderUrl }, r));
  return { sandbox, send, sendRaw, fetchLog };
}

const tick = (ms) => new Promise((r) => setTimeout(r, ms || 20));
const BUCKET_KEYS = Array.from({ length: 16 }, (_, i) => 'jpVocab_b' + i.toString(16));
const readStore = (k) => localArea.store.get(k);
const bucketItems = (k) => (readStore(k) || []).map((p) => p.it);

let pass = 0;
const failures = [];
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { failures.push(label); console.error('  ✗ ' + label); process.exitCode = 1; }
}

const sw1 = makeSandbox('swtags1');
const send = sw1.send;
const EXT_SENDER_URL = 'chrome-extension://swtags1/sidepanel.html';
const run = (code) => vm.runInContext(code, sw1.sandbox);

console.log('test-storage-tags：分桶引擎 / 多标签 / 导出 / 热词 LRU');

// —— ① Legacy 迁移：旧版单数组 → 16 桶 + meta，零丢失、顺序保持 ——
{
  await localArea.set({
    jpVocab: [
      { id: 'a1', word: '電車', kana: 'でんしゃ', meaning: '电车', reviews: 0 },
      { id: 'a2', word: '駅', kana: 'えき', meaning: '车站', reviews: 0 },
      { id: 'a3', word: '切符', kana: 'きっぷ', meaning: '票', reviews: 0 },
      { id: 'a4', word: '時刻表', kana: 'じこくひょう', meaning: '时刻表', reviews: 0 },
      { id: 'a5', word: '改札口', kana: 'かいさつぐち', meaning: '检票口', reviews: 0 },
    ],
  });
  const r = await send({ type: 'SAVE_WORD', entry: { word: '新しい語', meaning: '迁移触发词' } });
  ok(r && r.ok && r.created, 'SAVE_WORD 触发 legacy → 分桶迁移');
  const meta = readStore('jpVocab_meta');
  ok(meta && meta.version === 2 && meta.buckets === 16, 'jpVocab_meta 落盘（version=2, buckets=16）');
  ok(meta && meta.total === 6, 'meta.total=6（5 旧词 + 1 新词）');
  ok(BUCKET_KEYS.every((k) => Array.isArray(readStore(k))), '16 个分桶键 jpVocab_b0~bf 全部落盘');
  const bucketWords = BUCKET_KEYS.flatMap((k) => bucketItems(k).map((x) => x.word)).sort();
  ok(bucketWords.length === 6 && ['切符', '新しい語', '改札口', '時刻表', '電車', '駅'].every((w) => bucketWords.includes(w)),
    '分桶数据零丢失（6 词全在桶内）');
  const g = await send({ type: 'GET_VOCAB' });
  ok(Array.isArray(g.list) && g.list.length === 6 && g.list[0].word === '新しい語', 'GET_VOCAB：新词在队首（unshift 语义保持）');
  const presetOrder = ['電車', '駅', '切符', '時刻表', '改札口'];
  const rest = g.list.slice(1).map((x) => x.word);
  ok(presetOrder.every((w) => rest.includes(w)), '旧 5 词全在（迁移零丢失）');
  ok(Array.isArray(g.list[0].tags) && g.list[0].tags.length === 0, '新词条默认 tags=[]（冻结协议）');
}

// —— ② 增量写入：单次评分只写目标桶 + 镜像即时双写 ——
{
  const before = {};
  for (const k of BUCKET_KEYS) before[k] = JSON.stringify(readStore(k));
  const g = await send({ type: 'GET_VOCAB' });
  const target = g.list.find((x) => x.word === '電車');
  const r = await send({ type: 'REVIEW_GRADE', id: target.id, grade: 'good' });
  ok(r && r.ok && r.item.reviews === 1, 'REVIEW_GRADE 评分生效');
  let changed = 0;
  let changedKey = null;
  for (const k of BUCKET_KEYS) {
    if (JSON.stringify(readStore(k)) !== before[k]) { changed++; changedKey = k; }
  }
  ok(changed === 1, '仅 1 个分桶被写入（15 个桶零 IO）');
  ok(changedKey && bucketItems(changedKey).some((x) => x.id === target.id && x.reviews === 1), '目标桶含评分后的词条');
  const meta = readStore('jpVocab_meta');
  ok(meta && meta.rev >= 2 && meta.total === 6, 'meta.rev 随写入递增，total 不变');
  const mirror = readStore('jpVocab');
  const mirrored = Array.isArray(mirror) && mirror.find((x) => x.id === target.id);
  ok(mirrored && mirrored.reviews === 1, '顶层 jpVocab 镜像同步更新（vm 沙箱立即双写）');
  ok(mirror.find((x) => x.word === '新しい語') && mirror[0].word === '新しい語', '镜像顺序与内存视图一致（新词仍队首）');
}

// —— ③ SET_VOCAB_TAGS：归一（去重/裁剪/截断）+ allTags 响应 ——
{
  const r = await send({ type: 'SET_VOCAB_TAGS', word: '新しい語', tags: [' 金融 ', '金融', 'N1', 'x'.repeat(30), '', 'テスト'] });
  ok(r && r.ok, 'SET_VOCAB_TAGS 成功');
  ok(r.item && JSON.stringify(r.item.tags) === JSON.stringify(['金融', 'N1', 'x'.repeat(24), 'テスト']),
    '标签归一：去重/去空白/单标签 24 字符截断');
  ok(Array.isArray(r.allTags) && ['金融', 'N1', 'テスト'].every((t) => r.allTags.includes(t)), '响应 allTags 含新标签');
  const meta = readStore('jpVocab_meta');
  ok(Array.isArray(meta.allTags) && meta.allTags.includes('金融'), 'meta.allTags 随打标刷新');
  // 单条上限 10 个
  const many = Array.from({ length: 14 }, (_, i) => '標' + i);
  const r2 = await send({ type: 'SET_VOCAB_TAGS', word: '新しい語', tags: many });
  ok(r2.ok && r2.item.tags.length === 10 && r2.item.tags[0] === '標0' && r2.item.tags[9] === '標9',
    '单条最多 10 个标签（14 → 截断为 10）');
  // 未找到词条
  const r3 = await send({ type: 'SET_VOCAB_TAGS', word: '存在しない語', tags: ['x'] });
  ok(r3 && r3.ok === false, '未知词条 SET_VOCAB_TAGS → ok:false');
  // content script 越权拒绝（与 WORD_* 同守卫）
  const r4 = await sw1.sendRaw({ type: 'SET_VOCAB_TAGS', word: '新しい語', tags: ['y'] }, 'https://example.com/x');
  ok(r4 && r4.ok === false, 'content script 调用 SET_VOCAB_TAGS 被拒');
}

// —— ④ SET_VOCAB_TAGS 并发×10：withVocabLock 串行化，无竞态覆盖 ——
{
  const payloads = Array.from({ length: 10 }, (_, i) => ['併発' + i, '共通タグ']);
  const results = await Promise.all(payloads.map((tags) => send({ type: 'SET_VOCAB_TAGS', word: '新しい語', tags })));
  ok(results.every((r) => r && r.ok), '并发 10 次打标全部 ok:true');
  const g = await send({ type: 'GET_VOCAB' });
  const item = g.list.find((x) => x.word === '新しい語');
  ok(item && JSON.stringify(item.tags) === JSON.stringify(payloads[9]),
    '最终 tags 完整等于最后一次调用（锁内串行，无交叉覆盖）');
}

// —— ⑤ LIST_VOCAB_TAGS：计数与降序 ——
{
  await send({ type: 'CLEAR_VOCAB' });
  ok(!readStore('jpVocab_meta') && BUCKET_KEYS.every((k) => !readStore(k)), 'CLEAR_VOCAB：桶与 meta 一并回收');
  await send({ type: 'SAVE_WORD', entry: { word: '投資', meaning: '投资', tags: ['金融', 'N1'] } });
  await send({ type: 'SAVE_WORD', entry: { word: '株価', meaning: '股价', tags: ['金融'] } });
  await send({ type: 'SAVE_WORD', entry: { word: '文法', meaning: '语法', tags: ['N1', 'テスト'] } });
  await send({ type: 'SAVE_WORD', entry: { word: '旧形式', meaning: '无标签词条' } });
  const r = await send({ type: 'LIST_VOCAB_TAGS' });
  ok(r && r.ok && Array.isArray(r.tags), 'LIST_VOCAB_TAGS 返回 ok + tags 数组');
  const byName = Object.fromEntries(r.tags.map((t) => [t.name, t.count]));
  ok(byName['金融'] === 2 && byName['N1'] === 2 && byName['テスト'] === 1, '计数准确（金融 2 / N1 2 / テスト 1）');
  ok(r.tags[0].count >= r.tags[r.tags.length - 1].count, '按词数降序排列');
  const meta = readStore('jpVocab_meta');
  ok(meta && meta.total === 4, 'meta.total=4（含无标签词条）');
}

// —— ⑥ 收藏/导入携带 tags；字符串形态与并集合并 ——
{
  const r = await send({ type: 'SAVE_WORD', entry: { word: '音楽', meaning: '音乐', tags: '音楽, J-POP' } });
  ok(r.ok && JSON.stringify(r.item.tags) === JSON.stringify(['音楽', 'J-POP']), 'entry.tags 字符串形态（逗号分隔）解析入库');
  const r2 = await send({ type: 'SAVE_WORD', entry: { word: '音楽', meaning: '音乐', tags: ['音楽', '新標籤'] } });
  ok(r2.ok && !r2.created && ['音楽', 'J-POP', '新標籤'].every((t) => r2.item.tags.includes(t)),
    '同词再收藏：标签并集合并且去重');
  const imp = await send({
    type: 'IMPORT_WORDS',
    list: [
      { word: '輸入語1', meaning: '导入一', tags: ['経済', 'N2'] },
      { word: '輸入語2', meaning: '导入二' }, // 旧版无 tags 字段
    ],
  });
  ok(imp && imp.ok && imp.added === 2, 'IMPORT_WORDS 两条导入成功');
  const g = await send({ type: 'GET_VOCAB' });
  const i1 = g.list.find((x) => x.word === '輸入語1');
  const i2 = g.list.find((x) => x.word === '輸入語2');
  ok(i1 && JSON.stringify(i1.tags) === JSON.stringify(['経済', 'N2']), '导入条目保留 tags');
  ok(i2 && Array.isArray(i2.tags) && i2.tags.length === 0, '无 tags 条目默认 []（100% 兼容旧数据）');
}

// —— ⑦ 外部直接改写顶层 jpVocab：以顶层为准并重算分桶 ——
{
  await localArea.set({
    jpVocab: [
      { id: 'x1', word: '外書', kana: 'がいしょ', meaning: '外文书', reviews: 2, graduated: false, dueAt: Date.now() - 1000 },
      { id: 'x2', word: '和書', kana: 'わしょ', meaning: '和书', reviews: 0 },
    ],
  });
  const r = await send({ type: 'WORD_MASTER', id: 'x1' });
  ok(r && r.ok && r.item.graduated === true, '外部覆写后被 SW 采纳（WORD_MASTER 命中新词条）');
  const meta = readStore('jpVocab_meta');
  ok(meta && meta.total === 2, '分桶按顶层重算（meta.total=2）');
  const words = BUCKET_KEYS.flatMap((k) => bucketItems(k).map((x) => x.word)).sort();
  ok(words.length === 2 && words.includes('外書') && words.includes('和書'), '旧桶内容被重建（无残留）');
  // SW 重启视角：分桶恢复（顺序 seq 降序）
  await send({ type: 'SET_VOCAB_TAGS', word: '外書', tags: ['書物'] });
  const restored = await send({ type: 'GET_VOCAB' });
  ok(restored.list.map((x) => x.word).join(',') === '外書,和書', '分桶恢复顺序与顶层一致');
  ok(restored.list.find((x) => x.word === '外書').tags.includes('書物'), '恢复后的词条带 tags');
}

// —— ⑧ export.js：CSV / TSV / Markdown 携带用户标签 ——
{
  const item = { word: '投資', kana: 'とうし', meaning: '投资', reviews: 0, tags: ['金融', 'N1'] };
  ok(JSON.stringify(userTagList(item)) === JSON.stringify(['金融', 'N1']), 'userTagList 透传 tags');
  ok(JSON.stringify(userTagList({})) === JSON.stringify([]) && JSON.stringify(userTagList({ tags: 'x' })) === JSON.stringify([]),
    'userTagList 防御兜底（缺省/非数组 → []）');
  const csv = toAnkiCsv([item]);
  ok(csv.includes('japanese') && csv.includes('金融 N1'), 'Anki CSV Tags 列 = FSRS 状态 + 用户标签');
  ok(csv.split('\n')[0].includes('#separator:Comma'), 'CSV 保留 Anki 文件头');
  const tsv = toAnkiTsvEnriched([item]);
  ok(tsv.split('\n').some((line) => line.includes('\tjapanese fresh 金融 N1\t')), 'TSV 标签列并入用户标签');
  const md = toMarkdown([item]);
  ok(md.includes('- 标签：#金融 #N1'), 'Markdown 标签行（#前缀胶囊风格）');
  const bare = toAnkiCsv([{ word: '詞', meaning: '词', reviews: 0 }]);
  ok(bare.includes('japanese fresh') && !/\bjapanese fresh\s+[^"]*[#\u4e00-\u9fff]{0}\s*"/.test(bare), '无 tags 词条导出结构不破');
}

// —— ⑨ 热查询 LRU：IndexedDB 持久化 + SW 重启回灌 0ms 命中 ——
{
  const r = await send({ type: 'LOOKUP', word: '電車' });
  ok(r && r.meaning === '电车' && r.source === 'dict', 'LOOKUP 電車 词典命中（写入查询缓存）');
  run('lookupLruFlushNow()'); // 防抖快照 → 即时落盘
  await tick(60);
  const snap = idb.store.get('lookup-lru:v1');
  ok(snap && Array.isArray(snap.items) && snap.items.length >= 1, '热词快照已持久化到 jmdict-cache IDB');
  ok(snap.items.some((p) => p[0] === 'w|電車'), '快照含 電車 的词级缓存键');
  ok(typeof snap.dv === 'string' && snap.dv.includes('vt1'), '快照携带词典数据版本（更替作废保护）');

  // SW 重启：同一 IDB / storage，新 SW 实例（LOOKUP_CACHE 为空）
  const sw2 = makeSandbox('swtags2');
  await tick(120); // 顶层预热 lookupLruPreload 回灌
  const cacheSize = vm.runInContext('LOOKUP_CACHE.size', sw2.sandbox);
  ok(cacheSize >= 1, 'SW 重启后热词缓存已回灌（size≥1）');
  const r2 = await sw2.send({ type: 'LOOKUP', word: '電車' });
  ok(r2 && r2.meaning === '电车', '重启后高频词查询命中');
  ok(!sw2.fetchLog.some((u) => u.includes('jmdict-common.json')), '缓存命中路径零词典 IO（不重拉 jmdict-common.json）');
  // 分桶视角重启：meta 有效 → 从 16 桶恢复（⑦ 的数据仍在）
  const g2 = await sw2.send({ type: 'GET_VOCAB' });
  ok(g2.ok && g2.list.length === 2 && g2.list[0].word === '外書', 'SW 重启：从分桶恢复内存数组（顺序/内容一致）');
}

// —— ⑩ CLEAR_PERSONAL：热词快照一并作废 ——
{
  const r = await send({ type: 'CLEAR_PERSONAL' });
  ok(r && r.ok, 'CLEAR_PERSONAL 成功');
  await tick(40);
  const snap = idb.store.get('lookup-lru:v1');
  ok(snap && Array.isArray(snap.items) && snap.items.length === 0, '热词快照同步清空（防 SW 重启后旧缓存复活）');
}

console.log(`\ntest-storage-tags: ${process.exitCode ? 'FAILED' : pass + ' 项全过'}（${Date.now() - t0}ms）`);
if (failures.length) {
  console.error('失败项：\n  - ' + failures.join('\n  - '));
  process.exit(1);
}
