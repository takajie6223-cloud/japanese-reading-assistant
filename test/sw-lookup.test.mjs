// 日语划词翻译 · service-worker 回归测试（vm 沙箱）
// 用法：node test/sw-lookup.test.mjs
// 原理：把真实 service-worker.js 放进 vm 沙箱，stub 掉 chrome.* / fetch / navigator，
// 数据文件返回小体积 fixture（v2 词条格式），断言查询链各环节行为。
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');

let pass = 0;
const failures = [];
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      pass += 1;
      

console.log(`  ✓ ${name}`);
    })
    .catch((e) => {
      failures.push(name);
      console.error(`  ✗ ${name}\n    ${e && e.message}`);
    });
}

// —— fixture 数据（v2 词条格式）——
const FIX = {
  'jmdict-common.json': {
    v: 'test', n: 6,
    e: [
      { w: ['食べる'], k: ['たべる'], p: '一段动词',
        s: [{ t: '吃', p: '一段动词', m: [], f: [], x: '' }, { t: '生活；过日子', p: '一段动词', m: [], f: [], x: '饭' }],
        j: 4, r: 3, ex: [{ j: '朝ご飯を食べる。', z: '吃早饭。' }] },
      { w: ['おいしい'], k: ['おいしい'], p: 'い形容词',
        s: [{ t: '好吃；可口', p: 'い形容词', m: [], f: [], x: '' }], j: 5, r: 2 },
      { w: ['朝ご飯'], k: ['あさごはん'], p: '名词', s: [{ t: '早饭', p: '名词', m: [], f: [], x: '' }], j: 5, r: 3 },
      { w: ['テスト'], k: ['てすと'], p: '名词', s: ['测验；考试'] }, // v1 旧格式兼容
      { w: ['竿'], k: ['さお'], p: '名词', s: [{ t: '竿；钓竿', p: '名词', m: [], f: [], x: '' }], j: 5, r: 3 },
      { w: ['アパート'], k: ['あぱーと'], p: '名词', s: [{ t: '公寓', p: '名词', m: [], f: [], x: '' }], r: 3 }, // 片假名键（1.5.0 FORWARD_LOOKUP 折算匹配用例）
    ],
  },
  'jmdict-full.json': {
    v: 'test', n: 1,
    e: [{ w: ['阿吽の呼吸'], k: ['あうんのこきゅう'], p: '惯用语·名词',
      s: [{ t: '配合默契；心意相通', p: '惯用语·名词', m: ['惯用'], f: [], x: '' }] }],
  },
  'jmdict-names.json': {
    v: 'test', n: 2,
    // 紧凑数组格式 [keb, reb, 类别, 罗马字]，按 keb 排序供二分查找（織 U+7E54 < 菅 U+83C5）
    e: [
      ['織田信長', 'おだのぶなが', 'person', 'Oda Nobunaga'], // 1.5.3：英文类别 person → 映射「人名」
      ['菅義偉', 'すがよしひで', '人名', 'Suga Yoshihide'], // 中文类别透传 + 罗马字副标注
    ],
  },
  'jmdict-names-2.json': { v: 'test', n: 0, e: [] }, // 开源版双分片专名表（part 2）
  'names-kana.json': { v: 'test', n: 1, e: [['すがよしひで', 'すがよしひで', '菅義偉']] },
  'names-kana-2.json': { v: 'test', n: 0, e: [] }, // 开源版双分片假名专名表（part 2）
  'reverse-full.json': { v: 'test', m: { 默契: ['阿吽の呼吸'] } },
  'kanji.json': {
    v: 'test',
    m: { 食: { o: ['ショク'], u: ['た.べる', 'く.う'], r: '食', sc: 9, g: 2, j: 4, f: 200, e: ['eat', 'food'] } },
  },
  'pitch.json': { v: 'test', m: { '食べる\tたべる': '中高1', 'おいしい\tおいしい': '平板' } },
  'etymon.json': { v: 'test', e: [] },
  'reverse.json': { v: 'test', m: { 吃: ['食べる'], 早饭: ['朝ご飯'] } },
};

// —— chrome / fetch stubs ——
const localStore = {}; // chrome.storage.local 内存实现（导入合并等跨消息读写依赖它）
const messageHandlers = [];
let googleDictFixture = []; // 1.5.3 词性映射用例：按用例注入 Google dt=bd 的 dictionary 响应
let fetchBlockedCount = 0; // 1.5.3 负缓存用例：统计被拦 fetch 次数（fixture 未提供的数据文件）
const chromeStub = {
  runtime: {
    id: 'test-extension-id',
    getURL: (p) => 'ext://' + p,
    onMessage: { addListener: (fn) => messageHandlers.push(fn) },
    onInstalled: { addListener: () => {} },
    onContextInvalidated: undefined,
    sendMessage: async () => null,
  },
  storage: {
    sync: { get: async () => ({}), set: async () => {} },
    local: {
      // 1.5.0：数组值按 chrome.storage 真实语义返回新鲜副本（结构化克隆）——
      // 若直接回同一数组引用，并发 SAVE_WORD 会原地 unshift 到同一个数组上，
      // P1-1 生词本锁的回归用例（并发×10）就测不出丢更新（假绿）
      // 1.5.1：get(null) 返回全量副本（GET_PERSONAL_CANDIDATES 全表扫描路径依赖它）
      get: async (key) => {
        if (key == null) {
          const out = {};
          for (const k of Object.keys(localStore)) {
            const v = localStore[k];
            out[k] = Array.isArray(v) ? v.slice() : v;
          }
          return out;
        }
        const v = localStore[key];
        return { [key]: Array.isArray(v) ? v.slice() : v };
      },
      set: async (obj) => { Object.assign(localStore, obj); },
      // 1.6.1：remove 按 chrome.storage 真实语义支持 string | string[]（CLEAR_PERSONAL
      // 按索引逐键批量 remove 依赖数组形式；旧 stub 只删单键、数组键会被当字符串删空）
      remove: async (key) => {
        for (const k of Array.isArray(key) ? key : [key]) delete localStore[k];
      },
    },
  },
  tabs: { query: async () => [], sendMessage: async () => {} },
  contextMenus: { create: () => {}, removeAll: (cb) => cb && cb(), onClicked: { addListener: () => {} } },
  commands: { onCommand: { addListener: () => {} } },
  scripting: {
    registerContentScripts: async () => {},
    unregisterContentScripts: async () => {},
    getRegisteredContentScripts: async () => [],
    executeScript: async () => {},
  },
  sidePanel: { open: async () => {} },
};

const sandbox = {
  chrome: chromeStub,
  navigator: { onLine: false }, // 离线：测试只打离线路径
  console,
  setTimeout,
  clearTimeout,
  fetch: async (url) => {
    const s = String(url);
    // 在线路径测试用：Google 主源返回与查询词同形的「译文」（中日同形词场景）；
    // dictionary 可按用例注入（1.5.3 词性映射）
    if (s.includes('translate.googleapis.com')) {
      const q = decodeURIComponent((s.match(/&q=([^&]+)$/) || [])[1] || '');
      return { ok: true, json: async () => ({ sentences: [{ trans: q, translit: '' }], dictionary: googleDictFixture }) };
    }
    const m = s.match(/ext:\/\/.*\/([^/?]+)$/);
    const name = m && m[1];
    if (name && FIX[name]) {
      return { ok: true, json: async () => FIX[name] };
    }
    fetchBlockedCount++;
    throw new Error('fetch blocked: ' + url);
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
assert(messageHandlers.length === 1, 'SW 应注册一个 onMessage 监听');
// Round21：dict-core 沙箱注入生效 + 桶哈希与引擎 vBucketIdx 逐位同构（勘误 §2.1 口径）
assert(vm.runInContext('typeof globalThis.__JP_DICT_CORE__', sandbox) === 'object', '沙箱应真实挂载 __JP_DICT_CORE__');
assert(vm.runInContext('globalThis.__JP_DICT_CORE__.vocabBucketIndexOf("電車") === vBucketIdx("電車")', sandbox),
  'dict-core 桶哈希与 SW 引擎 vBucketIdx 逐位同构');

function send(msg) {
  return new Promise((resolve) => {
    messageHandlers[0](msg, { tab: {}, url: 'chrome-extension://test-extension-id/x' }, resolve);
  });
}
function sendFrom(msg, url) {
  return new Promise((resolve) => {
    messageHandlers[0](msg, { tab: { id: 1 }, url }, resolve);
  });
}
const run = (code) => vm.runInContext(code, sandbox);

console.log('service-worker 回归测试');

await check('LOOKUP 食べた：还原原形 + v2 字段齐全', async () => {
  const r = await send({ type: 'LOOKUP', word: '食べた' });
  assert.strictEqual(r.source, 'dict+食べる');
  assert.strictEqual(r.meaning, '吃');
  assert.strictEqual(r.kana, 'たべる');
  assert.strictEqual(r.lemma, '食べる');
  assert.strictEqual(r.jlpt, 4);
  assert.strictEqual(r.frq, 3);
  assert.strictEqual(r.pitch, '中高1');
  assert.strictEqual(r.examples.length, 1);
  assert.strictEqual(r.examples[0].z, '吃早饭。');
  assert.strictEqual(r.kanji && r.kanji.ch, '食');
  assert.strictEqual(r.senses.length, 2);
  assert.strictEqual(r.senses[1].pos, '一段动词'); // v2 逐义项词性
});

await check('LOOKUP 直连词：音调/汉字卡/频率（おいしい）', async () => {
  const r = await send({ type: 'LOOKUP', word: 'おいしい' });
  assert.strictEqual(r.source, 'dict');
  assert.strictEqual(r.pitch, '平板');
  assert.strictEqual(r.jlpt, 5);
  assert.strictEqual(r.frq, 2);
  assert.strictEqual(r.meaning, '好吃');
});

await check('v1 旧格式义项兼容（テスト）', async () => {
  const r = await send({ type: 'LOOKUP', word: 'テスト' });
  assert.strictEqual(r.meaning, '测验');
  assert.strictEqual(r.senses[0].pos, '名词');
});

await check('专名层：菅義偉 → 人名 + 读音（1.5.3：罗马字降为副标注）', async () => {
  await run('loadNamesDict()');
  const r = await send({ type: 'LOOKUP', word: '菅義偉' });
  assert.strictEqual(r.source, 'names');
  assert.strictEqual(r.kana, 'すがよしひで');
  assert.strictEqual(r.senses[0].pos, '人名');
  assert.strictEqual(r.senses[0].terms[0], '人名 · Suga Yoshihide');
  assert.strictEqual(r.meaning, '人名 · Suga Yoshihide');
});

await check('专名映射：person 类别 → 「人名」，罗马字降为副标注（1.5.3）', async () => {
  const r = await send({ type: 'LOOKUP', word: '織田信長' });
  assert.strictEqual(r.source, 'names');
  assert.strictEqual(r.kana, 'おだのぶなが');
  assert.strictEqual(r.senses[0].pos, '人名', '英文类别 person 不再直接当释义，映射为「人名」');
  assert.strictEqual(r.senses[0].terms[0], '人名 · Oda Nobunaga', '罗马字为类别后副标注');
  assert.strictEqual(r.meaning, '人名 · Oda Nobunaga');
  assert.strictEqual(r.pos, '人名');
});

await check('KANJI_LOOKUP：食 → 音訓/部首/画数', async () => {
  const r = await send({ type: 'KANJI_LOOKUP', ch: '食' });
  assert.ok(r.ok);
  assert.deepStrictEqual(r.kanji.on, ['ショク']);
  assert.strictEqual(r.kanji.radical, '食');
  assert.strictEqual(r.kanji.strokes, 9);
  assert.strictEqual(r.kanji.meaning, 'eat；food');
});

await check('REVERSE_LOOKUP：吃 → 食べる', async () => {
  const r = await send({ type: 'REVERSE_LOOKUP', query: '吃' });
  assert.ok(r.list.some((x) => x.word === '食べる'));
});

await check('SEGMENT_SENTENCE：朝ご飯を食べる。分词', async () => {
  const r = await send({ type: 'SEGMENT_SENTENCE', text: '朝ご飯を食べる。' });
  const words = r.tokens.filter((t) => t.m).map((t) => t.w);
  assert.ok(words.includes('朝ご飯'));
  assert.ok(words.includes('食べる'));
  const taberu = r.tokens.find((t) => t.w === '食べる');
  assert.strictEqual(taberu.m, '吃');
});

await check('活用还原：使役/命令/可能/そう 形', async () => {
  const has = (word, cand) => run(`deinflectCandidates(${JSON.stringify(word)})`).flat().includes(cand);
  assert.ok(has('話させる', '話す'), '話させる → 話す');
  assert.ok(has('書かせる', '書く'), '書かせる → 書く');
  assert.ok(has('走れ', '走る'), '命令形 走れ → 走る');
  assert.ok(has('食べろ', '食べる'), '命令形 食べろ → 食べる');
  assert.ok(has('走れる', '走る'), '可能形 走れる → 走る');
  assert.ok(has('食べたい', '食べる'), 'たい → 食べる');
  assert.ok(has('おいしそう', 'おいしい'), 'そう → い形容词');
  assert.ok(has('食べすぎる', '食べる'), 'すぎる → 食べる');
  assert.ok(has('食べずに', '食べる'), 'ずに → 食べる');
  assert.ok(has('読ませられる', '読む'), '使役被动 → 読む');
});

await check('缓存：同词二次查询命中内存缓存', async () => {
  const r1 = await send({ type: 'LOOKUP', word: '食べた' });
  const r2 = await send({ type: 'LOOKUP', word: '食べた' });
  assert.strictEqual(r1.source, r2.source);
  assert.strictEqual(r2.meaning, '吃');
});

await check('KANJI_LOOKUP 未收录汉字返回错误', async () => {
  const r = await send({ type: 'KANJI_LOOKUP', ch: 'Ø' });
  assert.strictEqual(r.ok, false);
});

await check('llmReady：本地端点免 key / 远程需 key / 未启用', () => {
  assert.strictEqual(run('llmReady({enableLLM:true, llmBaseUrl:"http://127.0.0.1:11434/v1"})'), true);
  assert.strictEqual(run('llmReady({enableLLM:true, llmBaseUrl:"https://api.deepseek.com/v1"})'), false);
  assert.strictEqual(run('llmReady({enableLLM:true, llmBaseUrl:"https://api.deepseek.com/v1", llmApiKey:"k"})'), true);
  assert.strictEqual(run('llmReady({enableLLM:false, llmBaseUrl:"http://127.0.0.1:11434/v1"})'), false);
});

await check('假名人名：すがよしひで → reb 副索引回查主索引', async () => {
  await run('loadNamesDict(); loadNamesKanaDict()');
  const r = await send({ type: 'LOOKUP', word: 'すがよしひで' });
  assert.strictEqual(r.source, 'names');
  assert.strictEqual(r.kana, 'すがよしひで');
  assert.strictEqual(r.meaning, '人名 · Suga Yoshihide'); // 1.5.3：罗马字降为副标注
});

await check('反查扩充：full 层义项命中（默契 → 阿吽の呼吸）', async () => {
  const r = await send({ type: 'REVERSE_LOOKUP', query: '默契' });
  const hit = r.list.find((x) => x.word === '阿吽の呼吸');
  assert.ok(hit, '应含扩展层词条');
  assert.strictEqual(hit.meaning, '配合默契；心意相通');
  assert.strictEqual(hit.kana, 'あうんのこきゅう');
});

await check('同形词：在线返回同形译文 → 接受并打 sameGlyph 标', async () => {
  run('navigator.onLine = true');
  const r = await send({ type: 'LOOKUP', word: '匿名化' });
  assert.strictEqual(r.meaning, '匿名化');
  assert.strictEqual(r.sameGlyph, true);
  assert.ok(String(r.source).indexOf('google') >= 0);
  // 对照：不同形译文不打标（おいしい 在线词典已命中，这里用另一个词）——
  // 用 isUselessMeaning/sameGlyphMeaning 直接断言语义边界
  assert.strictEqual(run('sameGlyphMeaning("大学", "大学")'), true);
  assert.strictEqual(run('sameGlyphMeaning("大学", "大学; 高校")'), false);
  assert.strictEqual(run('isBadWordMeaning("大学", "大学")'), false);
  assert.strictEqual(run('isBadWordMeaning("大学", "")'), true);
  assert.strictEqual(run('isUselessMeaning("大学", "大学")'), true); // 整句路径维持旧语义
});

await check('Google 义项词性映射：noun → 名词（1.5.3，与现有 Google 竞速 stub 同法注入 dictionary）', async () => {
  run('navigator.onLine = true');
  googleDictFixture = [{ pos: 'noun', terms: ['谷歌义项A', '谷歌义项B'] }];
  try {
    const r = await send({ type: 'LOOKUP', word: 'テスト用語' }); // 词典/专名/个人库全未命中 → 在线竞速
    assert.ok(String(r.source).indexOf('google') >= 0, '走 Google 主源（实得 ' + r.source + '）');
    assert.strictEqual(r.senses.length, 1);
    assert.strictEqual(r.senses[0].pos, '名词', '英文词性标签 noun 统一转「名词」');
    assert.strictEqual(r.senses[0].terms.length, 2);
    assert.strictEqual(r.senses[0].terms[0], '谷歌义项A');
  } finally {
    googleDictFixture = []; // 还原 stub，避免影响其他用例
  }
});

await check('LLM 流式装配器：<think> 吞除 + 8 字尾缓冲 + finish 终稿', () => {
  const r = run(`(function () {
    const a = makeLlmStreamAssembler();
    const p1 = a.push('你好');
    const p2 = a.push('呀，世界真大。');
    const fin1 = a.finish();
    const b = makeLlmStreamAssembler();
    const q1 = b.push('<think>推理中');
    const q2 = b.push('</think>结果在这里。');
    const fin2 = b.finish();
    const c = makeLlmStreamAssembler();
    const t1 = c.push('<thi');       // 半截标签不漏出
    const t2 = c.push('nk>内部</think>译文内容OK');
    const fin3 = c.finish();
    return JSON.stringify([p1, p2, fin1, q1, q2, fin2, t1, t2, fin3]);
  })()`);
  const [p1, p2, fin1, q1, q2, fin2, t1, t2, fin3] = JSON.parse(r);
  assert.strictEqual(p1, ''); // 尾部 8 字缓冲
  assert.strictEqual(p2, '你'); // '你好呀，世界真大。'（9 字）→ 露前 1 字
  assert.strictEqual(fin1, '你好呀，世界真大。');
  assert.strictEqual(q1, ''); // think 未闭合不下发
  assert.strictEqual(q2, '');
  assert.strictEqual(fin2, '结果在这里。');
  assert.strictEqual(t1, '');
  assert.strictEqual(t2, '');
  assert.strictEqual(fin3, '译文内容OK');
});

await check('IMPORT_WORDS：批量导入 + 去重合并 + 仅扩展页可调用', async () => {
  const rBad = await sendFrom(
    { type: 'IMPORT_WORDS', list: [{ word: 'テスト', meaning: '测验' }] },
    'https://www.youtube.com/watch?v=1'
  );
  assert.strictEqual(rBad.ok, false); // 内容脚本禁止导入
  const r1 = await send({
    type: 'IMPORT_WORDS',
    list: [
      { word: '食べる', meaning: '吃' },
      { word: '新人', kana: 'しんじん', meaning: '新人', sentence: '彼はうちの新人です。' },
    ],
  });
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(r1.added, 2);
  assert.strictEqual(r1.merged, 0);
  const r2 = await send({
    type: 'IMPORT_WORDS',
    list: [{ word: '食べる', meaning: '吃；进食（导入补充）' }],
  });
  assert.strictEqual(r2.ok, true);
  assert.strictEqual(r2.added, 0);
  assert.strictEqual(r2.merged, 1);
  const merged = r2.list.find((x) => x.word === '食べる');
  assert.strictEqual(merged.meaning, '吃；进食（导入补充）'); // 长释义补齐
});


await check('TRIM_WORD 点字锚定：同一串上锚定 vs 旧评分对照', async () => {
  // 「食べるのおいしい」点 おいしい（anchor=4）：旧评分返回串首的 食べる，锚定应返回 おいしい
  const r1 = await send({ type: 'TRIM_WORD', text: '食べるのおいしい', anchor: 4 });
  assert.strictEqual(r1.word, 'おいしい');
  assert.strictEqual(r1.start, 4);
  // 无 anchor：保持旧行为（串首最长命中）
  const r2 = await send({ type: 'TRIM_WORD', text: '食べるのおいしい' });
  assert.strictEqual(r2.word, '食べる');
  // anchor 越界：视同无 anchor
  const r3 = await send({ type: 'TRIM_WORD', text: '食べるのおいしい', anchor: 99 });
  assert.strictEqual(r3.word, '食べる');
  // 整串即词典词且 anchor 在串内：整串返回（最长含位词就是它自己）
  const r4 = await send({ type: 'TRIM_WORD', text: '食べる', anchor: 2 });
  assert.strictEqual(r4.word, '食べる');
  assert.strictEqual(r4.start, 0);
  // 朝ご飯を食べる 点 食（anchor=4）→ 食べる；点 朝ご飯 中间（anchor=1）→ 朝ご飯
  const r5 = await send({ type: 'TRIM_WORD', text: '朝ご飯を食べる', anchor: 4 });
  assert.strictEqual(r5.word, '食べる');
  assert.strictEqual(r5.start, 4);
  const r6 = await send({ type: 'TRIM_WORD', text: '朝ご飯を食べる', anchor: 1 });
  assert.strictEqual(r6.word, '朝ご飯');
  // 锚定无命中（助词「を」无 len≥2 词典词覆盖）→ 回退旧评分，content 侧位置校验会拦截
  const r7 = await send({ type: 'TRIM_WORD', text: '朝ご飯を食べる', anchor: 3 });
  assert.strictEqual(r7.ok, true);
});


await check('TRIM_WORD 点字锚定：单字词（竿场景）', async () => {
  // 「なんか竿に変なのついてるね」点 竿（anchor=3）：无 ≥2 字词覆盖该位，单字词兜上
  const r1 = await send({ type: 'TRIM_WORD', text: 'なんか竿に変なのついてるね', anchor: 3 });
  assert.strictEqual(r1.word, '竿');
  assert.strictEqual(r1.start, 3);
  // 多字词优先于单字：点 朝ご飯 中间仍得 朝ご飯 而非 单字
  const r2 = await send({ type: 'TRIM_WORD', text: '朝ご飯を食べる', anchor: 1 });
  assert.strictEqual(r2.word, '朝ご飯');
  // 点助词 て（单字词条场景）：无更长覆盖时返回点击字本身
  const r3 = await send({ type: 'TRIM_WORD', text: '朝ご飯を食べる', anchor: 6 });
  assert.strictEqual(r3.word, '食べる');
});

await check('jpContainsWord：原形/活用形例句校验（1.3.1）', async () => {
  // 原形直接包含
  assert.strictEqual(run('jpContainsWord("毎朝パンを食べる。", ["食べる"])'), true);
  // 活用形：食べて/食べた（原形不是子串，旧校验会误杀）
  assert.strictEqual(run('jpContainsWord("食べてから出かけた。", ["食べる"])'), true);
  assert.strictEqual(run('jpContainsWord("昨日ラーメンを食べた。", ["食べる"])'), true);
  // 五段：行った/行かない → 行く
  assert.strictEqual(run('jpContainsWord("駅まで歩いて行った。", ["行く"])'), true);
  // 完全无关的例句：拒绝
  assert.strictEqual(run('jpContainsWord("今日はいい天気ですね。", ["食べる"])'), false);
  // 单字目标（噪音防护）：不参与匹配
  assert.strictEqual(run('jpContainsWord("今日はいい天気。", ["術"])'), false);
  // kana 读音目标：假名表记的例句（たべて → たべる）；
  // 汉字表记例句靠 targets 里的汉字词头命中（生产传 [w, lemma, kana] 全集）
  assert.strictEqual(run('jpContainsWord("おいしそうにたべている。", ["たべる"])'), true);
});


await check('FORWARD_LOOKUP：日文前缀检索（たべ→食べる，1.3.2）', async () => {
  const r = await send({ type: 'FORWARD_LOOKUP', query: 'たべ' });
  assert.strictEqual(r.ok, true);
  const hit = r.list.find(function (x) { return x.word === '食べる'; });
  assert.ok(hit, '应命中 食べる');
  assert.strictEqual(hit.kana, 'たべる');
  assert.strictEqual(hit.meaning, '吃');
  assert.strictEqual(hit.src, 'common');
  // 无日文字符 / 过长查询：空结果不炸（跨 realm 数组不能 deepStrictEqual，按长度断言）
  assert.strictEqual((await send({ type: 'FORWARD_LOOKUP', query: 'hello' })).list.length, 0);
  assert.strictEqual((await send({ type: 'FORWARD_LOOKUP', query: 'あ'.repeat(25) })).list.length, 0);
});


await check('FORWARD_LOOKUP 片假名键：アパ → アパート（kataToHira 折算二次匹配，1.5.0）', async () => {
  // q 统一折算平假名（アパ→あぱ），片假名键 アパート 需折算后二次比对才不漏
  const r = await send({ type: 'FORWARD_LOOKUP', query: 'アパ' });
  assert.strictEqual(r.ok, true);
  const hit = r.list.find(function (x) { return x.word === 'アパート'; });
  assert.ok(hit, '片假名前缀应命中片假名键 アパート');
  assert.strictEqual(hit.kana, 'あぱーと');
  assert.strictEqual(hit.meaning, '公寓');
  // 平假名前缀（あぱ）同样命中同一词条（两种表记等价）
  const r2 = await send({ type: 'FORWARD_LOOKUP', query: 'あぱ' });
  assert.ok(r2.list.some(function (x) { return x.word === 'アパート'; }), '平假名前缀也应命中 アパート');
});


await check('FORWARD_LOOKUP 二分前缀检索：与旧全表线性扫描口径逐项一致（1.5.3）', async () => {
  // 参考实现复刻旧 handler 口径：Map 迭代序全表 startsWith（片假名键 kataToHira 折算二次比对）、
  // EXT 层线性补扫、30 截取、同排序比较器。二分优化对任何查询都必须产出完全一致的结果（含顺序）。
  async function linearForwardRef(query) {
    const LOCAL_DICT = run('LOCAL_DICT');
    const kataToHira = run('kataToHira');
    const JP_CHAR_RE = run('JP_CHAR_RE');
    const q = kataToHira(String(query || '').trim().toLowerCase());
    if (!q || q.length > 20 || !JP_CHAR_RE.test(q)) return [];
    const list = [];
    const seen = new Set();
    const push = function (key, e, src) {
      if (list.length >= 30 || seen.has(e)) return;
      const k = String(key);
      if (!k.startsWith(q) && !(/[\u30A0-\u30FF]/.test(k) && kataToHira(k).startsWith(q))) return;
      seen.add(e);
      const first = (e.s && e.s[0]) || '';
      list.push({
        word: (e.w && e.w[0]) || String(key),
        kana: (e.k && e.k[0]) || '',
        pos: e.p || '',
        meaning: String(typeof first === 'string' ? first : first.t || '').split(/[；;]/)[0].slice(0, 40),
        src: src,
        frq: e.r || 0,
      });
    };
    for (const [key, e] of LOCAL_DICT) push(key, e, 'common');
    // EXT 层与 handler 同口径：common 未凑满 30 才补扫（分片模式按 q 首字桶，整包模式全量线性）
    if (list.length < 30) {
      const versions = await run('fetchDictVersions()');
      if (versions && versions.fullSharded) {
        const b = run('extBucket(' + JSON.stringify(q.charAt(0)) + ')');
        await run('loadExtShard(' + JSON.stringify(b) + ')');
        const shards = run('EXT_SHARDS');
        const m = shards && shards.get(b);
        if (m) for (const [key, e] of m) push(key, e, 'ext');
      } else {
        const EXT_DICT = run('EXT_DICT');
        if (EXT_DICT && EXT_DICT.size) for (const [key, e] of EXT_DICT) push(key, e, 'ext');
      }
    }
    list.sort(function (a, b) {
      const d = (b.frq || 0) - (a.frq || 0);
      if (d) return d;
      const d2 = a.word.length - b.word.length;
      if (d2) return d2;
      return a.src === b.src ? 0 : a.src === 'common' ? -1 : 1;
    });
    return list.slice(0, 30);
  }
  // 平假名前缀命中数/内容不变、片假名查询折算命中、汉字/未收录/非日文前缀口径不变
  const qs = ['たべ', 'あぱ', 'あ', 'おい', '食', 'テ', 'す', 'さ', 'アパ', '存在しない', 'hello', ''];
  for (const q of qs) {
    const r = await send({ type: 'FORWARD_LOOKUP', query: q });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(
      JSON.stringify(r.list),
      JSON.stringify(await linearForwardRef(q)),
      '前缀「' + q + '」二分结果与线性参考不一致'
    );
  }
  // >30 命中：注入 40 条（每条双键：词头+读音归一键不同 → 同一词条两键都可能命中，
  // 词条级去重交给 seen）→ 截取与顺序也必须与线性口径一致
  run(`(function () {
    for (let i = 0; i < 40; i++) {
      const suf = (i < 10 ? '0' : '') + i;
      const e = { w: ['てすと検証' + suf], k: ['てすとけんしょう' + suf], p: '名词', s: [{ t: '注入词条' + suf, p: '名词' }], r: 1 };
      LOCAL_DICT.set('てすと検証' + suf, e);
      LOCAL_DICT.set('てすとけんしょう' + suf, e);
    }
    LOCAL_FWD_INDEX = null; // 生产路径 LOCAL_DICT 不可变；测试注入后需重建前缀索引
  })()`);
  const rBig = await send({ type: 'FORWARD_LOOKUP', query: 'てすと' });
  assert.strictEqual(rBig.list.length, 30, '>30 命中时仍按上限 30 返回');
  assert.strictEqual(
    JSON.stringify(rBig.list),
    JSON.stringify(await linearForwardRef('てすと')),
    '>30 命中时截取与顺序与线性参考不一致'
  );
  assert.ok(rBig.list.some(function (x) { return x.word === 'テスト'; }), '注入前的 fixture 词条仍命中');
  assert.ok(rBig.list.some(function (x) { return x.word === 'てすと検証00'; }), '注入词条参与命中与截取');
  run('LOCAL_FWD_INDEX = null'); // 还原：索引下次访问自动重建
});


await check('分片/附件失败负缓存：loadGrammar 失败后 60s 内零重试，过期恢复重试（1.5.3）', async () => {
  run('GRAMMAR_LIST = null; GRAMMAR_LOADING = null; LOAD_FAIL_AT.clear()');
  const before = fetchBlockedCount;
  const r1 = await run('loadGrammar()'); // grammar.json 不在 fixture → fetch 被拦失败
  assert.strictEqual(r1.length, 0, '失败返回空列表');
  const afterFail = fetchBlockedCount;
  assert.ok(afterFail > before, '首次失败确实发起了 fetch（+' + (afterFail - before) + '）');
  const r2 = await run('loadGrammar()');
  assert.strictEqual(fetchBlockedCount, afterFail, '60s 负缓存内第二次调用零 fetch');
  assert.strictEqual(r2.length, 0, '负缓存内同样返回空列表');
  run(`LOAD_FAIL_AT.set('grammar', Date.now() - 61000)`); // 拨回 61s 前 → 负缓存过期
  await run('loadGrammar()');
  assert.ok(fetchBlockedCount > afterFail, '负缓存过期后恢复重试');
});


await check('并发 SAVE_WORD×10：写入口串行化后 GET_VOCAB 10 条不丢（1.5.0 生词本锁）', async () => {
  // 无锁时 10 个请求并发读同一份整表、各自写回，最后写者胜出只剩 1 条；
  // 加锁后逐个排队合并，10 条全在
  const words = Array.from({ length: 10 }, function (_, i) { return '并发锁测试词' + i; });
  const rs = await Promise.all(words.map(function (w, i) {
    return send({ type: 'SAVE_WORD', entry: { word: w, kana: 'へいはつ' + i, meaning: '并发义项' + i } });
  }));
  assert.ok(rs.every(function (r) { return r && r.ok && r.created; }), '10 个不同词全部 created=true');
  const g = await send({ type: 'GET_VOCAB' });
  for (const w of words) {
    assert.ok(g.list.some(function (x) { return x.word === w; }), 'GET_VOCAB 应含 ' + w);
  }
});

// ===== 1.5.1 service-worker 增强：jpKnown / 裸词回填 / settings TTL =====

await check('jpKnown：WORD_KNOWN 后 GET_PERSONAL_CANDIDATES 不再推荐，WORD_UNKNOWN 恢复（1.5.1）', async () => {
  // 直接铺两条 jp: 沉淀词（GET_PERSONAL_CANDIDATES 的推荐源）
  localStore['jp:既知語'] = { meaning: '已知释义', kana: 'きちご', pos: '', senses: [], ts: 500 };
  localStore['jp:未知語'] = { meaning: '未知释义', kana: 'みちご', pos: '', senses: [], ts: 600 };
  // 1.6.1：原始 jp:* 键模拟 1.6.0 旧数据（无 jpIndex 索引）——重置索引缓存并删索引键，
  // 首次 GET_PERSONAL_CANDIDATES 走索引惰性构建（兼容路径，唯一一次全量扫描）
  delete localStore.jpIndex;
  run('JP_INDEX = null');
  const before = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 0, limit: 30 });
  assert.ok(before.ok && before.list.some((x) => x.word === '既知語'), '初始应推荐 既知語');
  assert.ok(before.list.some((x) => x.word === '未知語'), '初始应推荐 未知語');
  // content script 无权标记（与现有写端点同守卫）
  const bad = await sendFrom({ type: 'WORD_KNOWN', word: '既知語' }, 'https://www.youtube.com/watch?v=1');
  assert.strictEqual(bad.ok, false, 'content script 调用 WORD_KNOWN 被拒');
  // 加入已知（normalizeWord 清洗首尾空白）
  const k1 = await send({ type: 'WORD_KNOWN', word: ' 既知語 ' });
  assert.strictEqual(k1.ok, true);
  assert.strictEqual(k1.count, 1, '标记后 jpKnown 计数 = 1');
  const mid = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 0, limit: 30 });
  assert.ok(!mid.list.some((x) => x.word === '既知語'), '标记已知后 GET_PERSONAL_CANDIDATES 不再推荐 既知語');
  assert.ok(mid.list.some((x) => x.word === '未知語'), '未知語 不受影响');
  // GET_VOCAB 响应附带完整 jpKnown 对象（侧栏直接取用）
  const g = await send({ type: 'GET_VOCAB' });
  assert.ok(g.known && g.known['既知語'] > 0, 'GET_VOCAB 响应带 jpKnown 完整对象');
  // 移除已知 → 恢复推荐
  const k2 = await send({ type: 'WORD_UNKNOWN', word: '既知語' });
  assert.strictEqual(k2.ok, true);
  assert.strictEqual(k2.count, 0, '移除后 jpKnown 计数 = 0');
  const after = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 0, limit: 30 });
  assert.ok(after.list.some((x) => x.word === '既知語'), 'WORD_UNKNOWN 后恢复推荐 既知語');
  const g2 = await send({ type: 'GET_VOCAB' });
  assert.strictEqual(g2.known['既知語'], undefined, '移除后 jpKnown 不含该词');
});

await check('SAVE_WORD 裸词回填：食べる（meaning 空）→ 词典补 meaning/kana/pos/senses（1.5.1）', async () => {
  delete localStore.jpVocab; // 清库：断言不受前面用例的收藏影响
  await run('loadLocalDict()'); // 核心词典已加载（未加载时回填按设计跳过）
  const r = await send({ type: 'SAVE_WORD', entry: { word: '食べる', sentence: '野菜を食べる。' } });
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.created, true);
  const g = await send({ type: 'GET_VOCAB' });
  const item = g.list.find((x) => x.word === '食べる');
  assert.ok(item, 'GET_VOCAB 应含 食べる');
  assert.strictEqual(item.meaning, '吃', 'meaning 回填 = 词典首义项首词');
  assert.strictEqual(item.kana, 'たべる', 'kana 回填 = 词典读音');
  assert.strictEqual(item.pos, '一段动词', 'pos 回填 = 词典词性');
  assert.ok(Array.isArray(item.senses) && item.senses.length === 2, 'senses 回填（fixture 2 条，cap 4 内）');
  assert.strictEqual(item.senses[0].terms[0], '吃', 'senses[0] 与气泡口径一致');
  assert.strictEqual(item.sentence, '野菜を食べる。', '原有 sentence 不受回填影响');
  // 对照：带释义的普通收藏不触发回填、不覆盖用户数据
  const r2 = await send({ type: 'SAVE_WORD', entry: { word: 'おいしい', meaning: '用户自填释义' } });
  assert.strictEqual(r2.created, true);
  const item2 = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === 'おいしい');
  assert.strictEqual(item2.meaning, '用户自填释义', '带 meaning 收藏不被词典覆盖');
  assert.strictEqual(item2.kana, '', '带 meaning 收藏不做回填（kana 保持空）');
});

await check('getSettings TTL：1500ms 内两次读取只触发一次 storage.get（1.5.1）', async () => {
  // 只数设置键的读取：jpSettings（sync）+ jpSecrets（local）——其他键（jpHistory 防抖落盘等）不算
  let syncGets = 0, localGets = 0;
  const origSyncGet = chromeStub.storage.sync.get;
  const origLocalGet = chromeStub.storage.local.get;
  chromeStub.storage.sync.get = async (k) => {
    if (k === 'jpSettings') syncGets++;
    return origSyncGet(k);
  };
  chromeStub.storage.local.get = async (k) => {
    if (k === 'jpSecrets') localGets++;
    return origLocalGet(k);
  };
  try {
    run('invalidateSettingsCache()'); // 从冷态开始（清 TTL 缓存）
    const s1 = await send({ type: 'GET_SETTINGS' });
    const reads1 = syncGets + localGets;
    assert.ok(s1.ok, 'GET_SETTINGS 成功');
    assert.ok(reads1 >= 2, '首次读取触发 storage.get（sync+local，实得 ' + reads1 + '）');
    const s2 = await send({ type: 'GET_SETTINGS' });
    assert.strictEqual(syncGets + localGets, reads1, 'TTL 内第二次 GET_SETTINGS 零 storage 读');
    assert.strictEqual(s2.settings.fontSize, s1.settings.fontSize, '缓存副本内容一致');
  } finally {
    chromeStub.storage.sync.get = origSyncGet;
    chromeStub.storage.local.get = origLocalGet;
  }
});


// ===== 1.5.2 视频时间戳（entry.t）/ 撤销评分（REVIEW_GRADE prev）=====

await check('SAVE_WORD entry.t=95 → GET_VOCAB item.t===95；合并刷新最新 t；域外/缺省拒绝（1.5.2）', async () => {
  delete localStore.jpVocab; // 清库：不受前面用例的收藏影响
  const r1 = await send({ type: 'SAVE_WORD', entry: { word: '動画語', meaning: '测试词条', t: 95 } });
  assert.strictEqual(r1.ok, true);
  let item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '動画語');
  assert.ok(item, 'GET_VOCAB 应含 動画語');
  assert.strictEqual(item.t, 95, '收藏携带 t=95 → GET_VOCAB 该词 t===95');
  // 合并路径：同一词再次收藏带新 t → 以最新播放进度为准
  await send({ type: 'SAVE_WORD', entry: { word: '動画語', meaning: '测试词条', t: 125 } });
  item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '動画語');
  assert.strictEqual(item.t, 125, '再收藏 t=125 → 合并刷新 item.t===125');
  assert.strictEqual(item.savedCount, 2, 'savedCount=2（确认走了合并路径而非新建）');
  // 域外（86401）/缺省：t 不落库、不覆盖旧值
  await send({ type: 'SAVE_WORD', entry: { word: '動画語', meaning: '测试词条', t: 86401 } });
  item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '動画語');
  assert.strictEqual(item.t, 125, 't=86401 超合法域 0-86400 → 保留旧 t=125');
  await send({ type: 'SAVE_WORD', entry: { word: '動画語', meaning: '测试词条' } });
  item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '動画語');
  assert.strictEqual(item.t, 125, '未携带 t 的收藏不覆盖旧时间戳');
  // 边界值：0 与 86400 合法（负数/字符串数字按 Number 语义）
  await send({ type: 'SAVE_WORD', entry: { word: '動画語', meaning: '测试词条', t: 0 } });
  item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '動画語');
  assert.strictEqual(item.t, 0, '边界 t=0 合法');
  await send({ type: 'SAVE_WORD', entry: { word: '動画語', meaning: '测试词条', t: 86400 } });
  item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '動画語');
  assert.strictEqual(item.t, 86400, '边界 t=86400 合法');
});

await check('REVIEW_GRADE 响应含 prev：reviews/lapses 等与评前快照一致（1.5.2 撤销评分）', async () => {
  delete localStore.jpVocab; // 清库：用例自管词表
  const sv = await send({ type: 'SAVE_WORD', entry: { word: '復習語', meaning: '撤销测试', sentence: '復習語を確かめる。' } });
  assert.strictEqual(sv.ok, true);
  const before = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '復習語');
  assert.ok(before, '评前词条已入库');
  assert.strictEqual(before.reviews, 0, '评前 reviews=0');
  assert.strictEqual(before.lapses, 0, '评前 lapses=0');
  // content script 无权评分（既有守卫不回退）
  const bad = await sendFrom({ type: 'REVIEW_GRADE', id: before.id, grade: 'good' }, 'https://www.youtube.com/watch?v=1');
  assert.strictEqual(bad.ok, false, 'content script 调用 REVIEW_GRADE 被拒');
  const r = await send({ type: 'REVIEW_GRADE', id: before.id, grade: 'again' });
  assert.ok(r && r.ok, 'REVIEW_GRADE 成功');
  assert.ok(r.prev, '响应含 prev（撤销基线）');
  assert.strictEqual(r.list, undefined, '1.6.0 响应瘦身：list 字段已删除（侧栏本地替换 + onChanged 兜底）');
  // prev 与评前逐字段一致（整条目快照，非部分字段）
  assert.strictEqual(r.prev.reviews, before.reviews, 'prev.reviews 与评前一致');
  assert.strictEqual(r.prev.lapses, before.lapses, 'prev.lapses 与评前一致');
  assert.strictEqual(r.prev.stage, before.stage, 'prev.stage 与评前一致');
  assert.strictEqual(r.prev.dueAt, before.dueAt, 'prev.dueAt 与评前一致');
  assert.strictEqual(r.prev.meaning, before.meaning, 'prev.meaning 与评前一致');
  // 评分后的 item 确实推进：reviews+1、again → lapses+1、FSRS dueAt 改写
  assert.strictEqual(r.item.reviews, before.reviews + 1, '评分后 reviews+1');
  assert.strictEqual(r.item.lapses, before.lapses + 1, 'again 评分后 lapses+1');
  assert.notStrictEqual(r.item.dueAt, r.prev.dueAt, 'FSRS dueAt 已推进，prev 是独立评前快照');
  // 连续评分：第二次的 prev = 第一次评分后的状态（撤销链按栈逐级回退的基线）
  const r2 = await send({ type: 'REVIEW_GRADE', id: before.id, grade: 'good' });
  assert.strictEqual(r2.prev.reviews, 1, '第二次评分的 prev.reviews=1（第一次评分后状态）');
  assert.strictEqual(r2.item.reviews, 2, '第二次评分后 reviews=2');
});


// ===== 1.6.0 消息协议瘦身：REVIEW_GRADE/WORD_MASTER/WORD_RESUME/DELETE_WORD 不再整包回传 list =====

await check('1.6.0 瘦身：REVIEW_GRADE 响应键恰为 ok/item/prev（无 list，MB→KB）', async () => {
  delete localStore.jpVocab; // 清库：用例自管词表
  const sv = await send({ type: 'SAVE_WORD', entry: { word: '瘦身語', meaning: '协议瘦身测试' } });
  assert.strictEqual(sv.ok, true);
  const item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '瘦身語');
  assert.ok(item, '词条已入库');
  const r = await send({ type: 'REVIEW_GRADE', id: item.id, grade: 'good' });
  assert.ok(r && r.ok, '评分成功');
  assert.strictEqual(r.item.id, item.id, 'item = 评分后的整条目（侧栏按 id 本地替换用）');
  assert.ok(r.prev, 'prev 仍在（undoGrade 回滚基线）');
  assert.strictEqual(r.list, undefined, 'list 字段已删除');
  assert.strictEqual(
    JSON.stringify(Object.keys(r).sort()),
    JSON.stringify(['item', 'ok', 'prev']),
    '响应键集合恰为 {ok, item, prev}'
  );
});

await check('1.6.0 瘦身：WORD_MASTER / WORD_RESUME 响应仅 {ok,item}，无 list', async () => {
  delete localStore.jpVocab;
  const sv = await send({ type: 'SAVE_WORD', entry: { word: '毕业語', meaning: '掌握标记测试' } });
  assert.strictEqual(sv.ok, true);
  const item = (await send({ type: 'GET_VOCAB' })).list.find((x) => x.word === '毕业語');
  const m = await send({ type: 'WORD_MASTER', id: item.id });
  assert.ok(m && m.ok && m.item.graduated === true, 'WORD_MASTER 返回 ok/item.graduated');
  assert.strictEqual(m.list, undefined, 'WORD_MASTER 响应无 list');
  const rv = await send({ type: 'WORD_RESUME', id: item.id });
  assert.ok(rv && rv.ok && rv.item.graduated === false && rv.item.dueAt <= Date.now(), 'WORD_RESUME 返回 ok/item（打回立即到期）');
  assert.strictEqual(rv.list, undefined, 'WORD_RESUME 响应无 list');
});

await check('1.6.0 瘦身：DELETE_WORD 响应 {ok, deleted:true, count=删除后总数}，无 list', async () => {
  delete localStore.jpVocab;
  await send({ type: 'SAVE_WORD', entry: { word: '删除語一', meaning: 't1' } });
  await send({ type: 'SAVE_WORD', entry: { word: '删除語二', meaning: 't2' } });
  const g = await send({ type: 'GET_VOCAB' });
  assert.strictEqual(g.list.length, 2, '前置：两条已入库');
  const target = g.list.find((x) => x.word === '删除語一');
  const r = await send({ type: 'DELETE_WORD', id: target.id });
  assert.ok(r && r.ok, '删除成功');
  assert.strictEqual(r.deleted, true, 'deleted 标记');
  assert.strictEqual(r.count, 1, 'count = 删除后剩余总数（options 本地过滤不再依赖整包 list）');
  assert.strictEqual(r.list, undefined, 'list 字段已删除');
  const g2 = await send({ type: 'GET_VOCAB' });
  assert.strictEqual(g2.list.length, 1, 'GET_VOCAB 复核：库里确实只剩一条');
});

await check('1.6.0 缓存去句子维度：词典命中同词不同句共享一份（w|词），在线路径句境键不动', async () => {
  delete localStore.jpVocab;
  run('LOOKUP_CACHE.clear()');
  // 词典路径：换句查询 → 词级键命中，缓存里始终只有一份（旧键 'w|词|句' 会各存一份）
  const r1 = await send({ type: 'LOOKUP', word: '食べた', sentence: '今朝は食べた。' });
  assert.strictEqual(r1.source, 'dict+食べる');
  assert.strictEqual(run('LOOKUP_CACHE.size'), 1, '词典命中只落 1 条缓存');
  assert.strictEqual(run("LOOKUP_CACHE.has('w|食べた')"), true, '词典路径键为词级 w|食べた（句子无关）');
  const r2 = await send({ type: 'LOOKUP', word: '食べた', sentence: '昨日も食べたよ。' });
  assert.strictEqual(r2.source, 'dict+食べる', '换句查询仍命中词典词级缓存');
  assert.strictEqual(run('LOOKUP_CACHE.size'), 1, '不再按句子各存一份（旧实现此处会是 2 条）');
  // 在线路径：句境键保持原样（结果可能受 LLM 兜底的句内语境影响，不同句各存一份）
  run('navigator.onLine = true');
  const o1 = await send({ type: 'LOOKUP', word: 'てすとかくにんご', sentence: '文A' }); // 纯假名词：假名本地可知 → 在线结果可入缓存
  assert.ok(String(o1.source).indexOf('google') >= 0, '词典/专名未命中 → 在线源（实得 ' + o1.source + '）');
  assert.strictEqual(run("LOOKUP_CACHE.has('w|てすとかくにんご|文A')"), true, '在线路径仍按句境键缓存');
  assert.strictEqual(run("LOOKUP_CACHE.has('w|てすとかくにんご')"), false, '在线路径不落词级键');
  await send({ type: 'LOOKUP', word: 'てすとかくにんご', sentence: '文B' });
  assert.strictEqual(run("LOOKUP_CACHE.has('w|てすとかくにんご|文B')"), true, '不同句的在线结果各存一份（键不动）');
});


// ===== 1.6.1 jpIndex 个人词库索引：消全量读 / 写入同步索引 / 清空同步清 =====

await check('1.6.1 jpIndex：沉淀 3 词 → 索引同步落盘 → 推荐顺序/分页与旧口径一致 → 零全量读', async () => {
  // 清场：去掉前面用例可能留下的 jp:* / 索引 / 计数，重置内存索引，从冷态开始
  for (const k of Object.keys(localStore)) {
    if (k.indexOf('jp:') === 0 || k === 'jpIndex' || k === 'jpCount') delete localStore[k];
  }
  run('JP_INDEX = null');
  // 沉淀 3 词：两条走统一写入口 setPersonal（显式 ts 保证顺序确定），
  // 一条走真实沉淀路径 rememberWord（ts=now）——两条写路径都必须同步索引
  await run("setPersonal('索引乙', { meaning: '乙释义', kana: 'おつ', pos: '', senses: [], ts: 200 })");
  await run("setPersonal('索引丙', { meaning: '丙释义', kana: 'へい', pos: '', senses: [], ts: 100 })");
  await run("rememberWord('索引甲', { meaning: '甲释义', kana: 'こう', pos: '', senses: [] })");
  // 索引键与数据键同步落盘
  assert.ok(localStore.jpIndex && typeof localStore.jpIndex === 'object', 'jpIndex 索引键已写入');
  assert.deepStrictEqual(
    Object.keys(localStore.jpIndex).sort(),
    ['索引丙', '索引甲', '索引乙'].sort(),
    '索引含全部 3 词（setPersonal 写回与 rememberWord 沉淀都同步索引）'
  );
  assert.strictEqual(localStore.jpIndex['索引乙'], 200, '索引 ts 与条目 ts 一致');
  assert.ok((localStore.jpIndex['索引甲'] || 0) > Date.now() - 60000, 'rememberWord 沉淀 ts=now 同步进索引');
  assert.ok(localStore['jp:索引甲'] && localStore['jp:索引甲'].meaning === '甲释义', '数据键 jp:索引甲 已写入');
  // GET_PERSONAL_CANDIDATES 全程零 get(null)：1.6.1 核心目标（不再全量读万级键）
  let nullReads = 0;
  const origLocalGet = chromeStub.storage.local.get;
  chromeStub.storage.local.get = async (k) => { if (k == null) nullReads++; return origLocalGet(k); };
  let r, page, tail;
  try {
    r = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 0, limit: 30 });
    page = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 1, limit: 2 });
    tail = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 2, limit: 5 });
  } finally {
    chromeStub.storage.local.get = origLocalGet;
  }
  assert.strictEqual(nullReads, 0, 'GET_PERSONAL_CANDIDATES 零全量读（实得 ' + nullReads + ' 次）');
  assert.strictEqual(r.total, 3, 'total = 过滤后索引词数（与旧口径一致）');
  // vm 沙箱返回的数组属另一 realm（原型不等），deepStrictEqual 会假红——用 JSON 字符串比对
  assert.strictEqual(JSON.stringify(r.list.map((x) => x.word)), JSON.stringify(['索引甲', '索引乙', '索引丙']), '按 ts 倒序与旧口径同序（甲 now > 乙 200 > 丙 100）');
  assert.strictEqual(r.list[0].meaning, '甲释义', '窗口条目字段与旧口径一致');
  assert.strictEqual(r.list[1].ts, 200, 'ts 取条目值');
  assert.strictEqual(JSON.stringify(page.list.map((x) => x.word)), JSON.stringify(['索引乙', '索引丙']), 'offset=1/limit=2 窗口切片与旧口径一致');
  assert.strictEqual(JSON.stringify(tail.list.map((x) => x.word)), JSON.stringify(['索引丙']), '窗口越界截断与旧口径一致');
});

await check('1.6.1 CLEAR_PERSONAL：推荐清空 + jp:* / jpIndex / jpCount 同步清（不再 get(null)）', async () => {
  assert.ok(localStore.jpIndex && Object.keys(localStore.jpIndex).length === 3, '前置：索引在册 3 词');
  let nullReads = 0;
  const origLocalGet = chromeStub.storage.local.get;
  chromeStub.storage.local.get = async (k) => { if (k == null) nullReads++; return origLocalGet(k); };
  let r;
  try {
    r = await send({ type: 'CLEAR_PERSONAL' });
  } finally {
    chromeStub.storage.local.get = origLocalGet;
  }
  assert.ok(r && r.ok, 'CLEAR_PERSONAL 成功');
  assert.strictEqual(nullReads, 0, 'CLEAR_PERSONAL 零全量读（实得 ' + nullReads + ' 次）');
  const left = Object.keys(localStore).filter((k) => k.indexOf('jp:') === 0 || k === 'jpIndex' || k === 'jpCount');
  assert.deepStrictEqual(left, [], 'jp:* 数据键 / jpIndex / jpCount 全部清除');
  const after = await send({ type: 'GET_PERSONAL_CANDIDATES', offset: 0, limit: 30 });
  assert.strictEqual(JSON.stringify(after.list), '[]', '清空后推荐列表为空'); // vm realm 数组：JSON 比对
  assert.strictEqual(after.total, 0, '清空后 total=0');
});

await check('1.6.2 grammarMatchAt：字符偏移定位与假名段消歧', async () => {
  // 1. 无需消歧的长形态（>=3 字符或含汉字）：返回首个出现下标
  const p1 = run(`grammarMatchAt('気象庁によると、台風が進んでいるという。', 'によると', new Map())`);
  assert.strictEqual(p1, 3, '长形态返回字符偏移 3');

  // 2. 无命中返回 -1
  const p2 = run(`grammarMatchAt('気象庁によると、台風が進んでいるという。', 'をめぐって', new Map())`);
  assert.strictEqual(p2, -1, '无命中返回 -1');

  // 3. 2 字纯假名形态消歧（例如 ても）：
  // 3a. 假名段内成词误命中（はとても → とても 是常用词）→ 应被排除返回 -1
  const p3 = run(`grammarMatchAt('これはとても。', 'ても', new Map([['とても', {}]]))`);
  assert.strictEqual(p3, -1, 'はとても 假名段内成词消歧排除');

  // 3b. 真实接续（行っても：今=0, 行=1, っ=2, て=3, も=4）→ 放行并返回下标 3
  const p4 = run(`grammarMatchAt('今行っても遅い。', 'ても', new Map())`);
  assert.strictEqual(p4, 3, '今行っても 正确返回下标 3');
});

await check('1.6.2 GRAMMAR_SCAN：正文句型预标注批量扫描与边界防御', async () => {
  FIX['grammar.json'] = {
    v: 'test', n: 3,
    e: [
      { id: 'g-n3-001', name: '〜によると／によれば', level: 'N3', conn: '名词＋によると', mean: '根据…',
        forms: ['によると', 'によれば'], sim: '〜によれば', note: '传闻' },
      { id: 'g-n2-001', name: '〜をめぐって', level: 'N2', conn: '名词＋をめぐって', mean: '围绕…',
        forms: ['をめぐって'], sim: '', note: '' },
      { id: 'g-n4-001', name: '〜という', level: 'N4', conn: '普通形＋という', mean: '据说…',
        forms: ['という'], sim: '', note: '' },
    ],
  };
  run('GRAMMAR_LIST = null; GRAMMAR_LOADING = null; LOAD_FAIL_AT.clear()');

  try {
    // 边界 1：texts 为空
    const rEmpty = await send({ type: 'GRAMMAR_SCAN', texts: [] });
    assert.strictEqual(rEmpty.ok, false, '空 texts 返回 ok:false');
    assert.strictEqual(rEmpty.error, 'texts 为空');

    // 边界 2：超过 60 段上限
    const rOverflow = await send({ type: 'GRAMMAR_SCAN', texts: Array(61).fill('テスト') });
    assert.strictEqual(rOverflow.ok, false, '超 60 段返回 ok:false');
    assert.ok(rOverflow.error && rOverflow.error.includes('超过 60 段上限'), '错误信息提示 60 段上限');

    // 正常批量扫描
    const paras = [
      '気象庁によると、台風が進んでいるという。',
      '政府は少子化対策をめぐって協議を始めた。',
      '特に句型を含まない普通の短文。',
    ];
    const rScan = await send({ type: 'GRAMMAR_SCAN', texts: paras });
    assert.ok(rScan && rScan.ok, 'GRAMMAR_SCAN 执行成功');
    assert.strictEqual(rScan.hits.length, 3, 'hits 与输入段数 1:1 对齐');

    // 段 0：命中「によると」与「という」
    assert.strictEqual(rScan.hits[0].pi, 0, '段 0 编号对齐');
    const items0 = rScan.hits[0].items;
    assert.strictEqual(items0.length, 2, '段 0 命中 2 处句型');
    assert.strictEqual(items0[0].name, '〜によると／によれば', '第 1 处句型名正确');
    assert.strictEqual(items0[0].pos, 3, '第 1 处位置偏移 3');
    assert.strictEqual(items0[0].f, 'によると', '第 1 处命中形态');
    assert.strictEqual(items0[0].level, 'N3', '带 level');
    assert.strictEqual(items0[0].mean, '根据…', '带 mean');
    assert.strictEqual(items0[1].name, '〜という', '第 2 处句型名正确');
    assert.strictEqual(items0[1].pos, 16, '第 2 处位置偏移 16');

    // 段 1：命中「をめぐって」
    assert.strictEqual(rScan.hits[1].pi, 1, '段 1 编号对齐');
    assert.strictEqual(rScan.hits[1].items.length, 1, '段 1 命中 1 处句型');
    assert.strictEqual(rScan.hits[1].items[0].name, '〜をめぐって');
    assert.strictEqual(rScan.hits[1].items[0].pos, 8);

    // 段 2：无命中
    assert.strictEqual(rScan.hits[2].pi, 2, '段 2 编号对齐');
    assert.strictEqual(rScan.hits[2].items.length, 0, '段 2 命中 0 处');
  } finally {
    delete FIX['grammar.json'];
    run('GRAMMAR_LIST = null; GRAMMAR_LOADING = null; LOAD_FAIL_AT.clear()');
  }
});


console.log(`\n${pass} 项通过, ${failures.length} 项失败`);
if (failures.length) {
  console.error('失败项:', failures.join(' / '));
  process.exit(1);
}
