// 日语划词翻译 - MV3 service worker
// 与「新闻取词生词本」完全独立：存储键全部使用 jp 前缀，互不读写。
// 职责：日→中翻译（Google ∥ MyMemory 竞速 + 可选 LLM）、生词本存储、右键菜单。

// —— v1.7.1 Round21（分工A）：dict-core 词典核心纯函数库唯一运行实现——
// 生产 SW 经 importScripts 加载 dict-core.js（UMD → __JP_DICT_CORE__），批量入库/同步合并/快照
// 队列/WebDAV 解析/路由解析全委托其权威实现；测试沙箱在 importScripts 桩中真实加载该库生效。
try {
  if (typeof importScripts === 'function') {
    importScripts('../lib/dict-core.js');
    importScripts('sw-live-asr.js');
    try { importScripts('sw-translate.js'); } catch (_) {}
    try { importScripts('sw-tts.js'); } catch (_) {}
  }
} catch (_) {}
function dictCoreOf() {
  try {
    return (typeof globalThis !== 'undefined' && globalThis.__JP_DICT_CORE__) || null;
  } catch (_) {
    return null;
  }
}


const DEFAULT_SETTINGS = {
  fontSize: 15,
  enableSelection: true,
  enableDblclick: true,
  captionClick: true,
  hotkeysHint: true,
  grammarCard: true, // 1.3.3：气泡整句识别 JLPT 句型出语法卡（默认开）
  synCard: true, // 1.3.4：查询词命中易混组时显示辨析卡（默认开）
  idiomCard: true, // 1.4.1：整句识别惯用语/谚语/四字熟语出卡（默认开）
  provider: 'auto', // auto | google | mymemory
  sentenceEngine: 'fast', // 整句引擎：fast=机翻竞速 | llm=本机 LLM 流式（质量模式）
  ttsEngine: 'auto', // auto | google | voicevox | aivis | webspeech（100% 免费）
  ttsVoiceName: '',
  ttsRate: 1.0,
  ttsSlowRate: 0.75,
  hoverModifier: 'shift', // shift | alt | none（零点击悬停查词修饰键）
  autoPauseVideo: true, // 视频字幕悬停/点词自动暂停、关闭恢复
  vocabRecallGlow: false, // 网页生词复现微高亮
  remindOn: false, // 每日提醒（P3：到点有到期词时系统通知）
  remindTime: '20:00', // 提醒时间
  autoSpeak: true, // 新卡自动发音（P3，默认开）
  autoSpeakOnSelect: true, // v2.0.0：划选/悬停查词自动发音（默认开）
  dailyNew: 10, // 每日新词目标（1.4.0 今日学习队列；0=不学新词）
  dailyRevMax: 0, // 每日到期复习上限（0=不限）
  enableLLM: false,
  llmBaseUrl: 'http://127.0.0.1:8080/v1', // 本地 OpenAI 兼容网关（如 mlx_lm.server / Ollama）
  llmModel: '', // 本地 MLX 模型路径（mlx_lm.server 按路径解析模型）：在设置页填写你自己的模型目录
  llmApiKey: '',
  disabledSites: [], // 停用域名列表（hostname，精确或子域匹配）
};

const SETTINGS_KEY = 'jpSettings'; // chrome.storage.sync
const USER_SITES_KEY = 'jpUserSites'; // chrome.storage.sync，用户手动启用的站点
const SECRETS_KEY = 'jpSecrets'; // chrome.storage.local
const VOCAB_KEY = 'jpVocab'; // chrome.storage.local
const PERSONAL_KEY = 'jpPersonal'; // chrome.storage.local，查过的词本地沉淀
// 1.6.1 个人词库索引：jpIndex = { word: ts }（轻量映射）；三条读路径不再 get(null) 全量读万级键，写入统一走 setPersonal() 双键落盘。

const JP_INDEX_KEY = 'jpIndex'; // chrome.storage.local，个人词库索引 { word: ts }（1.6.1）
const HISTORY_KEY = 'jpHistory'; // chrome.storage.local，最近查询（气泡历史）
const GEN_EX_KEY = 'jpGenEx'; // chrome.storage.local，LLM 现生成的例句（扩展层等无例句词条）
const STATS_KEY = 'jpDailyStats'; // chrome.storage.local，按日学习统计（1.4.0）
const STATS_BACKFILL_KEY = 'jpStatsV140Backfilled'; // chrome.storage.local，历史回填完成标记
const HISTORY_MAX = 300;
const PERSONAL_MAX = 10000;
const GEN_EX_MAX = 5000;
const JP_KNOWN_KEY = 'jpKnown'; // chrome.storage.local，已知词标记（1.5.1）
const JP_KNOWN_MAX = 50000; // 1.5.1：已知词上限，超出按时间戳淘汰最旧
// 1.6.0 Alt+N 冷启动竞态：复习模式意向键（storage.local，值 { at: Date.now() }）；SW 写入 → 侧栏启动/变更时消费并 remove（8s 内有效）。
const JP_REVIEW_PENDING_KEY = 'jpReviewPending';

const LOOKUP_CACHE = new Map();
const LOOKUP_CACHE_MAX = 2000; // v1.2.4：500 → 2000，并升级为 LRU

// —— 词典 IndexedDB 缓存（v1.2.1）——
// MV3 SW 被随时回收，唤醒后重 fetch+parse 全部词典（约 70MB）是冷启动卡顿主因；把解析结果
//（Map/数组）按数据版本存入 IndexedDB：唤醒时先读 versions.json 定位版本，命中直接恢复结构，
// 免重解析；任何一步失败都回退原 fetch+parse 路径，行为与旧版一致。
const DICT_DB_NAME = 'jmdict-cache';
let DICT_DB_PROMISE = null;
let DICT_VERSIONS = null;

function dictDB() {
  if (!DICT_DB_PROMISE) {
    DICT_DB_PROMISE = new Promise(function (resolve) {
      try {
        const req = indexedDB.open(DICT_DB_NAME, 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('maps'); };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
  }
  return DICT_DB_PROMISE;
}

function dictCacheGet(key) {
  return dictDB().then(function (db) {
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction('maps').objectStore('maps').get(key);
        tx.onsuccess = function () { resolve(tx.result || null); };
        tx.onerror = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
  });
}

function dictCacheSet(key, val) {
  return dictDB().then(function (db) {
    if (!db) return;
    try {
      const tx = db.transaction('maps', 'readwrite');
      tx.objectStore('maps').put(val, key);
    } catch (_) {}
  });
}

// 清理同前缀的过期缓存键（保留 keepKey），用于数据版本更替后回收旧分片
function dictCacheClearPrefix(prefix, keepKey) {
  return dictDB().then(function (db) {
    if (!db) return;
    try {
      const tx = db.transaction('maps', 'readwrite');
      const req = tx.objectStore('maps').openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'));
      req.onsuccess = function () {
        const cur = req.result;
        if (!cur) return;
        if (cur.key !== keepKey) cur.delete();
        cur.continue();
      };
    } catch (_) {}
  });
}

function fetchDictVersions() {
  if (DICT_VERSIONS) return Promise.resolve(DICT_VERSIONS);
  DICT_VERSIONS = (async function () {
    try {
      const res = await fetch(chrome.runtime.getURL('src/data/versions.json'));
      return await res.json();
    } catch (_) { return null; }
  })();
  return DICT_VERSIONS;
}

// 通用取用：缓存命中且版本一致 → 直接恢复；否则 fetch+build+回写缓存
async function loadDictCached(opts) {
  const versions = await fetchDictVersions();
  const wantV = versions ? versions[opts.name] : null;
  if (wantV) {
    const cached = await dictCacheGet(opts.name);
    if (cached && cached.v === wantV && cached.data) return cached.data;
  }
  const res = await fetch(chrome.runtime.getURL(opts.file));
  const data = await res.json();
  const built = opts.build(data);
  dictCacheSet(opts.name, { v: wantV || data.v || '', data: built });
  return built;
}

// —— 分片/附件加载失败负缓存（1.5.3）——
// loadExtShard / loadGrammar / loadSynIdx / loadXrefIdx 失败后原本零记忆（坏分片被每次查询重
// fetch）。失败时模块级记 failedAt（SW 生命周期内存活），60s 内按空结果返回不再重试；
// 超 60s 过期自动重试（网络恢复/文件修复后能自愈）。
const LOAD_FAIL_TTL = 60000;
const LOAD_FAIL_AT = new Map(); // 失败键 → 最近一次失败时间戳
function loadFailRecent(name) {
  const at = LOAD_FAIL_AT.get(name);
  return typeof at === 'number' && Date.now() - at < LOAD_FAIL_TTL;
}
function loadFailMark(name) { LOAD_FAIL_AT.set(name, Date.now()); }
function loadFailClear(name) { LOAD_FAIL_AT.delete(name); }

// —— 内置词典（JMdict 常用词 14.8MB / 34,589 词条 / 84,678 键，中文义项来自 jmdict-cn，CC BY-SA 4.0）：单词查询第一优先级，离线秒出，读音/词性/2~3 条义项不依赖在线接口 ——
let LOCAL_DICT = null;
let LOCAL_DICT_LOADING = null;

async function loadLocalDict() {
  if (LOCAL_DICT) return LOCAL_DICT;
  if (LOCAL_DICT_LOADING) return LOCAL_DICT_LOADING;
  LOCAL_DICT_LOADING = (async function () {
    try {
      const map = await loadDictCached({
        name: 'common', file: 'src/data/jmdict-common.json',
        build: function (data) {
          const map = new Map();
          const push = function (key, entry) {
            if (key && !map.has(key)) map.set(key, entry);
          };
          for (const e of data.e || []) {
            for (const w of e.w || []) push(w, e);
            for (const k of e.k || []) push(k, e);
          }
          return map;
        }
      });
      LOCAL_DICT = map;
    } catch (_) {
      LOCAL_DICT = new Map(); // 数据缺失不影响在线流程
    }
    return LOCAL_DICT;
  })();
  return LOCAL_DICT_LOADING;
}

// —— FORWARD_LOOKUP 前缀检索排序索引（1.5.3）——
// 常用层 8.4 万键前缀检索：懒建「归一化键排序数组」（元素 [归一键 nk, 原始键, Map 插入序]）——
// · nk = 含片假名的键折算平假名（与 handler 的 kataToHira 二次比对同口径），供二分定位前缀区间；
// · 命中段按插入序重排后再推送，访问序与旧全表线性扫描逐键一致（30 截取/同频平局的展示序不变）；
// · 原始键不去重：不同词条可能共享归一键（アパート/あぱーと），去重会漏词条，词条级去重交给 seen。
// 懒建（首次侧栏搜索一次性 ~几十 ms）而非词典加载时强同步，避免拖慢首查；EXT 层懒加载量小，维持线性。
const KATA_RE = /[\u30A0-\u30FF]/;
let LOCAL_FWD_INDEX = null;
function buildForwardIndex(map) {
  const arr = [];
  let ins = 0;
  for (const k of map.keys()) arr.push([KATA_RE.test(k) ? kataToHira(k) : k, k, ins++]);
  arr.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  return arr;
}
function getForwardIndex() {
  if (!LOCAL_DICT || !LOCAL_DICT.size) return null;
  if (!LOCAL_FWD_INDEX) LOCAL_FWD_INDEX = buildForwardIndex(LOCAL_DICT);
  return LOCAL_FWD_INDEX;
}

// —— JLPT 语法句型库（1.3.3）：N5→N1 519 条，气泡对整句识别句型出语法卡 ——
// 224KB 小文件：按 SW 生命周期懒加载一次；不上 IDB、不进词条缓存（命中随句子变化）。
// forms 里单字助词形态不参与匹配；2 字纯假名形态做「假名段成词」消歧：
// 把命中位置两侧扩成最大假名段，该段本身是词典词（それでも）→ 判词内误命中降级。
// 形态加载时机械扩展常见活用（ない→なかった、ます→ました、する→した）。
let GRAMMAR_LIST = null;
let GRAMMAR_LOADING = null;
// 汉字→含该字常用词反查（1.4.4）：300KB 级小文件懒加载一次；不进 IDB、不进 versions.json（照抄 loadGrammar）。
let KANJI_WORDS = null, KANJI_WORDS_LOADING = null;
function loadKanjiWords() {
  if (KANJI_WORDS) return Promise.resolve(KANJI_WORDS);
  if (!KANJI_WORDS_LOADING) {
    KANJI_WORDS_LOADING = fetch(chrome.runtime.getURL('src/data/kanji-words.json'))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        KANJI_WORDS = new Map(Object.entries((d && d.m) || {}));
        return KANJI_WORDS;
      })
      .catch(function () { KANJI_WORDS_LOADING = null; return new Map(); });
  }
  return KANJI_WORDS_LOADING;
}
const HIRA_RUN = /[\u3041-\u3096\u30FC]/;
function grammarForms(g) {
  const out = [];
  for (const f of (g && g.forms) || []) {
    if (!f) continue;
    out.push(f);
    if (/ない$/.test(f) && f.length >= 4) out.push(f.slice(0, -2) + 'なかった');
    if (/ます$/.test(f) && f.length >= 4) out.push(f.slice(0, -2) + 'ました');
    if (/する$/.test(f) && f.length >= 4) out.push(f.slice(0, -2) + 'した');
  }
  return out;
}
// 1.6.2：grammarMatch 拆出 grammarMatchAt——GRAMMAR_SCAN 预标注需要命中位置，消歧逻辑一致；返回首个放行命中下标，无命中 -1。
function grammarMatchAt(s, f, dict) {
  const needCheck = f.length === 2 && HIRA_RUN.test(f.charAt(0));
  let i = s.indexOf(f);
  while (i >= 0) {
    if (!needCheck) return i;
    let a = i, b = i + f.length;
    while (a > 0 && HIRA_RUN.test(s.charAt(a - 1))) a--;
    while (b < s.length && HIRA_RUN.test(s.charAt(b))) b++;
    // 段本身是词典词，或段内存在「把该形态收在词尾的更长词典词」（はとても→とても→ても）→ 词内误命中
    let reject = b - a > f.length && dict.has(s.slice(a, b));
    for (let k = a + 1; !reject && k <= i; k++) {
      const suf = s.slice(k, b);
      if (suf.length > f.length && suf.endsWith(f) && dict.has(suf)) reject = true;
    }
    if (!reject) return i;
    i = s.indexOf(f, i + 1);
  }
  return -1;
}
function grammarMatch(s, f, dict) {
  return grammarMatchAt(s, f, dict) >= 0;
}
function loadGrammar() {
  if (GRAMMAR_LIST) return Promise.resolve(GRAMMAR_LIST);
  if (loadFailRecent('grammar')) return Promise.resolve([]); // 1.5.3：失败负缓存，60s 内不重试
  if (!GRAMMAR_LOADING) {
    GRAMMAR_LOADING = fetch(chrome.runtime.getURL('src/data/grammar.json'))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        loadFailClear('grammar'); // 1.5.3：加载成功清负缓存
        GRAMMAR_LIST = [];
        for (const g of (d && d.e) || []) {
          g._forms = grammarForms(g); // 展开后的匹配形态（含活用变体）
          GRAMMAR_LIST.push(g);
        }
        // 1.6.7：grammar.json 句型核形并入词块聚合表（SEGMENT_SENTENCE 整块识别用）
        registerGrammarChunkPatterns(GRAMMAR_LIST);
        return GRAMMAR_LIST;
      })
      .catch(function () { loadFailMark('grammar'); GRAMMAR_LOADING = null; return []; }); // 1.5.3：记失败
  }
  return GRAMMAR_LOADING;
}
async function grammarHits(sentence) {
  const s = String(sentence || '');
  if (s.length < 5) return [];
  try {
    const list = await loadGrammar();
    const dict = await loadLocalDict();
    const hits = [];
    for (const g of list) {
      let best = 0;
      const forms = g._forms || [];
      for (let i = 0; i < forms.length; i++) {
        const f = forms[i];
        if (f && f.length >= 2 && f.length > best && grammarMatch(s, f, dict)) best = f.length;
      }
      if (best) {
        const ex0 = (g.ex && g.ex[0]) || {};
        hits.push({
          n: g.name, lv: g.level, c: g.conn, m: g.mean,
          j: ex0.j || '', z: ex0.z || '', s: g.sim || '', x: g.note || '', len: best,
        });
      }
    }
    hits.sort(function (a, b) { return b.len - a.len; });
    return hits.slice(0, 3);
  } catch (_) { return []; }
}

// —— GRAMMAR_SCAN 正文句型预标注（1.6.2）：content「文」按钮整页扫描，命中段内字符偏移，
// content 端用 Range 包裹虚线下划线 span + hover mini 卡。纯新增端点，不动 LOOKUP 查询链。
// 匹配键：条目 _forms（grammar.json 自带核形，≥2 字符，数据侧已去占位符）为主；缺 forms 时从
// name/conn 抽核形兜底（分割占位符取 ≥2 字段）。
// Round25（§4.1 Track A）：段数上限（60）校验下沉 dict-core resolveSwRouterAction（同值镜像）。
const GRAM_SCAN_TEXT_MAX = 1200;  // 单段文本上限（与注音收集口径一致）
const GRAM_SCAN_HITS_MAX = 12;    // 每段命中上限（按位置升序取前 12）
// 占位/接续符号：conn 里「动词辞书形＋とおりに」这类骨架文本按这些字符切段
const GRAM_SCAN_SEP_RE = /[〜～…‥ー\-－\s（）()「」『』・＋+／/、。，,；;：:！!？?]+/;
const GRAM_SCAN_JP_RE = /[\u3041-\u3096\u30FC\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
// 兜底核形抽取：name/conn 去占位符切段保留 ≥2 字符且含假名/汉字的段（骨架段天然无噪声）；仅当条目缺 forms 时使用。
function gramScanCoreForms(g) {
  const out = [];
  const seen = new Set();
  for (const src of [g && g.name, g && g.conn]) {
    if (!src) continue;
    for (const seg of String(src).split(GRAM_SCAN_SEP_RE)) {
      if (!seg || seg.length < 2 || !GRAM_SCAN_JP_RE.test(seg)) continue;
      if (!seen.has(seg)) { seen.add(seg); out.push(seg); }
    }
  }
  return out;
}
// 单段匹配：逐条目找「最早出现位置」（同一句型只报第一次出现），同位置取最长形态
// seen 跨段共享（本次请求内全局去重），键同时记 id 与 name：id 防同条目重复上报，
// name 防同名不同条目（〜そうだ 等）在页面上重复标注；命中按 pos 升序截前 12 个后才入
// seen，被截掉的条目留给后续段落（不全局哑掉）。计算量：519 条 × 平均 ~2 形态 × includes
// 全扫，1200 字段约几十 ms，符合设计预算
function gramScanParagraph(s, list, dict, seen) {
  const found = [];
  for (const g of list) {
    if (seen.has(g.id) || seen.has(g.name)) continue;
    let forms = g._forms;
    if (!forms || !forms.length) forms = gramScanCoreForms(g); // 缺 forms 兜底（现数据不触发）
    let bestPos = -1, bestForm = '';
    for (let i = 0; i < forms.length; i++) {
      const f = forms[i];
      if (!f || f.length < 2) continue; // 单字助词形态不参与（与 grammarHits 同口径）
      const p = grammarMatchAt(s, f, dict);
      if (p < 0) continue;
      if (bestPos < 0 || p < bestPos || (p === bestPos && f.length > bestForm.length)) {
        bestPos = p; bestForm = f;
      }
    }
    if (bestPos >= 0) {
      found.push({
        g: g,
        it: {
          name: g.name, level: g.level, mean: g.mean,
          conn: g.conn || '', sim: g.sim || '', // mini 卡要展示接续/近义，随命中一并下发
          pos: bestPos, f: bestForm,            // f=命中的核形：content 端包裹时的字面与长度
        },
      });
    }
  }
  found.sort(function (a, b) { return a.it.pos - b.it.pos; });
  const cut = found.slice(0, GRAM_SCAN_HITS_MAX);
  for (const x of cut) { seen.add(x.g.id); seen.add(x.it.name); }
  return cut.map(function (x) { return x.it; });
}

// —— 近义词辨析卡（1.3.4）：词→组索引小文件常驻内存，4MB 卡体首次命中才载 ——
// 索引未命中零开销；命中才 fetch 4MB 卡体（本地文件，一次载入 SW 生命周期内复用）。
let SYN_IDX = null;
let SYN_IDX_LOADING = null;
let SYN_CARDS = null;
let SYN_CARDS_LOADING = null;
function loadSynIdx() {
  if (SYN_IDX) return Promise.resolve(SYN_IDX);
  if (loadFailRecent('synIdx')) return Promise.resolve({}); // 1.5.3：失败负缓存，60s 内不重试
  if (!SYN_IDX_LOADING) {
    SYN_IDX_LOADING = fetch(chrome.runtime.getURL('src/data/syn-idx.json'))
      .then(function (r) { return r.json(); })
      .then(function (d) { loadFailClear('synIdx'); SYN_IDX = d || {}; return SYN_IDX; })
      .catch(function () { loadFailMark('synIdx'); SYN_IDX_LOADING = null; return {}; }); // 1.5.3：记失败
  }
  return SYN_IDX_LOADING;
}
function loadSynCards() {
  if (SYN_CARDS) return Promise.resolve(SYN_CARDS);
  if (!SYN_CARDS_LOADING) {
    SYN_CARDS_LOADING = fetch(chrome.runtime.getURL('src/data/syn-cards.json'))
      .then(function (r) { return r.json(); })
      .then(function (d) { SYN_CARDS = (d && d.c) || {}; return SYN_CARDS; })
      .catch(function () { SYN_CARDS_LOADING = null; return {}; });
  }
  return SYN_CARDS_LOADING;
}
async function synHits(word, lemma) {
  const w = String(word || '');
  if (w.length < 2 && !(lemma && lemma.length >= 2)) return [];
  try {
    const idx = await loadSynIdx();
    const ids = idx[w] || (lemma && idx[lemma]) || [];
    if (!ids || !ids.length) return [];
    const cards = await loadSynCards();
    const out = [];
    for (const id of ids.slice(0, 2)) {
      const c = cards[id];
      if (c && c.g && c.g.length >= 2) out.push({ g: c.g, d: c.d, x: c.x || [], t: c.t || '' });
    }
    return out;
  } catch (_) { return []; }
}

// —— 词网扩量（1.4.4）：独立 xref.json（全量参见/反义，1.27MB）懒加载一次；词条内 xr 与索引合并（词条内优先、只补差、每类上限 4）——
let XREF_IDX = null, XREF_IDX_LOADING = null;
function loadXrefIdx() {
  if (XREF_IDX) return Promise.resolve(XREF_IDX);
  if (loadFailRecent('xrefIdx')) return Promise.resolve({}); // 1.5.3：失败负缓存，60s 内不重试
  if (!XREF_IDX_LOADING) {
    XREF_IDX_LOADING = fetch(chrome.runtime.getURL('src/data/xref.json'))
      .then(function (r) { return r.json(); })
      .then(function (d) { loadFailClear('xrefIdx'); XREF_IDX = (d && d.m) || {}; return XREF_IDX; })
      .catch(function () { loadFailMark('xrefIdx'); XREF_IDX_LOADING = null; return {}; }); // 1.5.3：记失败
  }
  return XREF_IDX_LOADING;
}
async function xrefFor(word, hit) {
  const xr = hit && hit.xr;
  const out = {
    ant: (xr && Array.isArray(xr.ant) ? xr.ant : []).slice(0, 4),
    see: (xr && Array.isArray(xr.see) ? xr.see : []).slice(0, 4),
  };
  if (out.ant.length >= 4 && out.see.length >= 4) return out;
  try {
    const idx = await loadXrefIdx();
    let e = idx[String(word || '')];
    if (!e && hit && Array.isArray(hit.w)) {
      for (const w2 of hit.w) { // 词头变体逐个试（索引 key=主词头）
        if (idx[w2]) { e = idx[w2]; break; }
      }
    }
    if (e) {
      for (const k of ['ant', 'see']) {
        for (const t of e[k] || []) {
          if (out[k].length >= 4) break;
          if (out.ant.indexOf(t) < 0 && out.see.indexOf(t) < 0) out[k].push(t); // 目标不跨类重复
        }
      }
    }
  } catch (_) {}
  return (out.ant.length || out.see.length) ? out : null;
}

// —— 惯用语/谚语/四字熟语库（1.4.1）：474 条，154KB 懒加载一次；最长匹配防重叠，每句最多 2 张卡，不做活用扩展 ——
let IDIOM_LIST = null;
let IDIOM_LOADING = null;
function loadIdioms() {
  if (IDIOM_LIST) return Promise.resolve(IDIOM_LIST);
  if (!IDIOM_LOADING) {
    IDIOM_LOADING = fetch(chrome.runtime.getURL('src/data/idioms.json'))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        IDIOM_LIST = ((d && d.e) || []).slice().sort(function (a, b) {
          return String(b.p || '').length - String(a.p || '').length;
        });
        return IDIOM_LIST;
      })
      .catch(function () { IDIOM_LOADING = null; return []; });
  }
  return IDIOM_LOADING;
}
async function idiomHits(text) {
  const s = String(text || '');
  if (s.length < 4) return [];
  try {
    const list = await loadIdioms();
    if (!list.length) return [];
    const hits = [];
    const used = [];
    for (const e of list) {
      const p = e.p;
      if (!p || p.length < 4) continue;
      let i = s.indexOf(p);
      while (i >= 0) {
        const end = i + p.length;
        if (!used.some(function (u) { return i < u[1] && end > u[0]; })) {
          hits.push({ p: p, k: e.k, ty: e.ty, m: e.m, lit: e.lit || '', ex: e.ex || [], note: e.note || '' });
          used.push([i, end]);
          if (hits.length >= 2) return hits;
          break; // 同一表记只挂一次
        }
        i = s.indexOf(p, i + 1);
      }
    }
    return hits;
  } catch (_) { return []; }
}

// —— 扩展词典（JMdict 全量低频词，懒加载）——
// v1.2.1 起默认分片：按词头首字分 138 桶（full-shards/<桶>.json，单片 ≤1.6MB），查哪词载哪片，
// 内存 LRU 上限 24 片；分片解析结果同样进 IndexedDB。
// 与 build 端 shard_full.py 的分桶逻辑严格一致；versions.json 无 fullSharded 标记时
// 回退整包模式（旧行为）。未加载的桶按未命中处理并后台加载（与原火后不理一致）。
let EXT_DICT = null;
let EXT_DICT_LOADING = null;
const EXT_SHARDS = new Map();        // 桶 → Map（插入序即 LRU 序）
const EXT_SHARD_LOADING = new Map(); // 桶 → 加载中 Promise
const EXT_SHARD_LRU_MAX = 24;

const EXT_SMALL_KANA = { 'ぁ': 'あ', 'ぃ': 'い', 'ぅ': 'う', 'ぇ': 'え', 'ぉ': 'お',
  'ゃ': 'や', 'ゅ': 'ゆ', 'ょ': 'よ', 'っ': 'つ', 'ゎ': 'わ', 'ゕ': 'か', 'ゖ': 'け' };

function extBucket(key) {
  const s = String(key || '');
  if (!s) return 'x00';
  let h = kataToHira(s.charAt(0)); if (EXT_SMALL_KANA[h]) h = EXT_SMALL_KANA[h];
  if (h >= 'ぁ' && h <= 'ゖ') return h;
  return 'x' + (s.charCodeAt(0) % 64).toString(16).padStart(2, '0');
}

function extShardInstall(bucket, map) { // Round28（§5 下沉点 1）：LRU 淘汰预算下沉 dict-core computeShardWarmupBudget（插入序=LRU 序 → 单桶淘汰语义与原实现逐态一致；权威面不可得回退 evict-oldest）
  if (EXT_SHARDS.has(bucket)) EXT_SHARDS.delete(bucket);
  EXT_SHARDS.set(bucket, map);
  if (EXT_SHARDS.size > EXT_SHARD_LRU_MAX) {
    const ids = Array.from(EXT_SHARDS.keys()), DC = dictCoreOf();
    const budget = (DC && typeof DC.computeShardWarmupBudget === 'function') ? DC.computeShardWarmupBudget(ids.map(function (id, i) { return { shardId: id, accessedAt: i }; }), { currentShards: ids }, { maxCachedShards: EXT_SHARD_LRU_MAX }) : null;
    if (budget && Array.isArray(budget.coldShardsToEvict)) { for (const id of budget.coldShardsToEvict) if (id !== bucket) EXT_SHARDS.delete(id); } else EXT_SHARDS.delete(ids[0]);
  }
}

function loadExtShard(bucket) {
  if (loadFailRecent('fsh:' + bucket)) return Promise.resolve(); // 1.5.3：60s 失败负缓存，坏分片不重试
  let p = EXT_SHARD_LOADING.get(bucket);
  if (p) return p;
  p = (async function () {
    const tShard = Date.now(); // Round22：分片加载耗时遥测（成功/失败终态均记样本）
    try {
      const versions = await fetchDictVersions(), v = versions ? versions.full : null, ck = 'fsh:' + bucket + '@' + (v || 'na');
      const cached = await dictCacheGet(ck);
      if (cached && cached.v === v && cached.map) {
        extShardInstall(bucket, cached.map);
        loadFailClear('fsh:' + bucket); // 1.5.3：加载成功清负缓存
        return;
      }
      const res = await fetch(chrome.runtime.getURL('src/data/full-shards/' + bucket + '.json'));
      const data = await res.json();
      const map = new Map();
      const push = function (key, entry) { if (key && !map.has(key)) map.set(key, entry); };
      for (const e of data.e || []) { for (const w of e.w || []) push(w, e); for (const k of e.k || []) push(k, e); }
      extShardInstall(bucket, map);
      loadFailClear('fsh:' + bucket); // 1.5.3：加载成功清负缓存
      dictCacheSet(ck, { v: v, map: map });
      if (v) dictCacheClearPrefix('fsh:' + bucket + '@', ck); // 只回收同桶旧版本，不误删其他分片
    } catch (_) {
      loadFailMark('fsh:' + bucket); // 1.5.3：记失败，60s 内不再重试
    } finally {
      swPerfRecordSample('shardLoadSamplesMs', Date.now() - tShard); // Round22：分片加载耗时入滑窗
    }
  })();
  EXT_SHARD_LOADING.set(bucket, p);
  const done = function () { EXT_SHARD_LOADING.delete(bucket); };
  p.then(done, done);
  return p;
}

function loadExtDict() {
  if (EXT_DICT) return Promise.resolve(EXT_DICT);
  if (EXT_DICT_LOADING) return EXT_DICT_LOADING;
  EXT_DICT_LOADING = (async function () {
    try {
      const versions = await fetchDictVersions();
      if (versions && versions.fullSharded) {
        // Map 实例 + 实例级 get 遮蔽：调用方（localDictLookupInflected）接口不变
        const shell = new Map();
        shell.get = function (key) {
          const b = extBucket(key), m = EXT_SHARDS.get(b);
          if (m) { EXT_SHARDS.delete(b); EXT_SHARDS.set(b, m); return m.get(key); } // LRU touch
          loadExtShard(b);
          return undefined;
        };
        shell.__jpSharded = true; // 1.6.9：分片模式标记（BATCH_LOOKUP_WORDS 分片合并读取判定）
        EXT_DICT = shell;
      } else {
        EXT_DICT = await loadDictCached({
          name: 'full', file: 'src/data/jmdict-full.json',
          build: function (data) {
            const map = new Map();
            const push = function (key, entry) { if (key && !map.has(key)) map.set(key, entry); };
            for (const e of data.e || []) { for (const w of e.w || []) push(w, e); for (const k of e.k || []) push(k, e); }
            return map;
          }
        });
      }
    } catch (_) {
      EXT_DICT = new Map(); // 数据缺失不影响在线流程
    }
    return EXT_DICT;
  })();
  return EXT_DICT_LOADING;
}

// —— 外来语词源表（片假名词头 → 英文原词，v1.1.5）：JMdict lsource + LLM 补翻，文件小与核心词典同批加载 ——
let ETYMON_DICT = null;
let ETYMON_DICT_LOADING = null;

function normKata(word) {
  // 小写片假名转大写（兼容 デイーゼル/ディーゼル 这类混写）
  return String(word || '').replace(/[\u30A1\u30A3\u30A5\u30A7\u30A9\u30E3\u30E5\u30E7\u30C3]/g,
    function (ch) { return String.fromCharCode(ch.charCodeAt(0) + 1); });
}

function loadEtymonDict() {
  if (ETYMON_DICT) return Promise.resolve(ETYMON_DICT);
  if (ETYMON_DICT_LOADING) return ETYMON_DICT_LOADING;
  ETYMON_DICT_LOADING = (async function () {
    try {
      ETYMON_DICT = await loadDictCached({
        name: 'etymon', file: 'src/data/etymon.json',
        build: function (data) {
          const map = new Map();
          for (const [w, e] of data.e || []) {
            if (!w || !e) continue;
            if (!map.has(w)) map.set(w, e);
            const norm = normKata(w);
            if (!map.has(norm)) map.set(norm, e);
          }
          return map;
        }
      });
    } catch (_) {
      ETYMON_DICT = new Map(); // 数据缺失不影响主流程
    }
    return ETYMON_DICT;
  })();
  return ETYMON_DICT_LOADING;
}

function etymonLookup(word) {
  if (!ETYMON_DICT || !ETYMON_DICT.size) return '';
  const w = String(word || '').trim();
  if (!w) return '';
  return ETYMON_DICT.get(w) || ETYMON_DICT.get(normKata(w)) || '';
}

// —— 汉字层（kanjidic2：音訓読み/部首/画数/常用/频率/英释，约 1.3 万字）：文件小与核心词典同批并行加载，命中含汉字词时附带首汉字信息供点查 ——
let KANJI_DICT = null;
let KANJI_DICT_LOADING = null;

function loadKanjiDict() {
  if (KANJI_DICT) return Promise.resolve(KANJI_DICT);
  if (KANJI_DICT_LOADING) return KANJI_DICT_LOADING;
  KANJI_DICT_LOADING = (async function () {
    try {
      KANJI_DICT = await loadDictCached({
        name: 'kanji', file: 'src/data/kanji.json',
        build: function (data) { return new Map(Object.entries(data.m || {})); }
      });
    } catch (_) {
      KANJI_DICT = new Map();
    }
    return KANJI_DICT;
  })();
  return KANJI_DICT_LOADING;
}

function kanjiInfo(ch) {
  if (!KANJI_DICT || !KANJI_DICT.size) return null;
  const e = KANJI_DICT.get(String(ch || ''));
  if (!e) return null;
  return {
    ch: ch,
    on: e.o || [],
    kun: e.u || [],
    nanori: e.n || [],
    radical: e.r || '',
    strokes: e.sc || 0,
    grade: e.g || 0,
    jlpt: e.j || 0,
    freq: e.f || 0,
    meaning: (e.e || []).join('；'),
  };
}

// 1.5.3：汉字卡英文释义词边界截断（kanjiListFor / ENRICH_WORD 共用）：slice(0,N) 硬截断会截半截词；改按空格累积完整词、总长 ≤N，超长整词保留。
function truncEnWords(s, n) {
  const words = String(s || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  let out = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = out + ' ' + words[i];
    if (next.length > n) break;
    out = next;
  }
  return out;
}

// 词头汉字构成分解（1.3.2）：逐字迷你释义，气泡「電·电 車·车」行用
function kanjiListFor(word, cap) {
  if (!KANJI_DICT || !KANJI_DICT.size) return [];
  const out = [];
  const seen = new Set();
  for (const ch of String(word || '')) {
    if (!/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(ch) || seen.has(ch)) continue;
    if (out.length >= (cap || 4)) break;
    seen.add(ch);
    const info = kanjiInfo(ch);
    if (info) out.push({ ch: ch, m: truncEnWords(String(info.meaning || '').split('；')[0], 8) }); // 1.5.3：词边界截断
  }
  return out;
}

// —— 音调层（kanjium 高低音核，约 10.8 万键，键 = 表記\t平假名读音）——
let PITCH_DICT = null;
let PITCH_DICT_LOADING = null;

function loadPitchDict() {
  if (PITCH_DICT) return Promise.resolve(PITCH_DICT);
  if (PITCH_DICT_LOADING) return PITCH_DICT_LOADING;
  PITCH_DICT_LOADING = (async function () {
    try {
      PITCH_DICT = await loadDictCached({
        name: 'pitch', file: 'src/data/pitch.json',
        build: function (data) { return new Map(Object.entries(data.m || {})); }
      });
    } catch (_) {
      PITCH_DICT = new Map();
    }
    return PITCH_DICT;
  })();
  return PITCH_DICT_LOADING;
}

// 词 + 读音（含原形读音与词条主汉字头）逐键尝试；纯假名查词（たべる/ありがとう）也能命中音调
function pitchFor(word, kana, lemma, lemmaKana, altWords) {
  if (!PITCH_DICT || !PITCH_DICT.size) return '';
  const DC = dictCoreOf();
  if (DC && typeof DC.lookupPitchCore === 'function') {
    return DC.lookupPitchCore(PITCH_DICT, word, kana, lemma, lemmaKana, altWords);
  }
  const tries = [];
  const w = String(word || '').trim();
  const k = kataToHira(String(kana || '').trim());
  if (w && k) tries.push(w + '\t' + k);
  const lw = String(lemma || '').trim();
  const lk = kataToHira(String(lemmaKana || '').trim());
  if (lw && lk) tries.push(lw + '\t' + lk);
  if (Array.isArray(altWords) && (k || lk)) {
    const rk = k || lk;
    for (const aw of altWords) if (aw) tries.push(String(aw).trim() + '\t' + rk);
  }
  for (const t of tries) {
    const v = PITCH_DICT.get(t);
    if (v) return v;
  }
  return '';
}

// —— 专有名词层（JMnedict 汉字表记人名/地名/企业/车站，约 44 万条，懒加载）：紧凑数组 [[keb, reb, 类别, 罗马字], ...] 按 keb 排序二分查找 ——
let NAMES_LIST = null;
let NAMES_LIST_LOADING = null;

function loadNamesDict() {
  if (NAMES_LIST) return Promise.resolve(NAMES_LIST);
  if (!NAMES_LIST_LOADING) {
    NAMES_LIST_LOADING = (async function () {
      try {
        const namesPart1 = await loadDictCached({
          name: 'names', file: 'src/data/jmdict-names.json',
          build: function (data) { return data.e || []; }
        });
        const namesPart2 = await loadDictCached({
          name: 'names2', file: 'src/data/jmdict-names-2.json',
          build: function (data) { return data.e || []; }
        });
        NAMES_LIST = namesPart1.concat(namesPart2); // 开源版将专名表拆为两文件（单文件超 GitHub 推送上限），合并后仍按 keb 有序
      } catch (_) {
        NAMES_LIST = [];
      }
      return NAMES_LIST;
    })();
  }
  return NAMES_LIST_LOADING;
}

// 1.5.3：专名实体类别中文映射——英文类别（person/place/…）统一映射；现行数据集已是中文类别原样透传，未命中保留。
const NAME_CAT_ZH = {
  person: '人名',
  place: '地名',
  company: '企业',
  station: '车站',
  product: '产品',
  event: '事件',
  organization: '组织',
  school: '学校',
  work: '作品',
  other: '专有名',
};
function nameCatZh(cat) {
  const c = String(cat || '').trim();
  return NAME_CAT_ZH[c.toLowerCase()] || c;
}

function namesLookup(word) {
  if (!NAMES_LIST || !NAMES_LIST.length) return null;
  const w = String(word || '');
  let lo = 0;
  let hi = NAMES_LIST.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const k = NAMES_LIST[mid][0];
    if (k === w) return NAMES_LIST[mid];
    if (k < w) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}

// —— 纯假名人名（JMnedict reb 副索引，v1.2.2）——
// names-kana.json = [归一化假名, 原reb, keb]（片假名已折算平假名，按首列排序），
// 运行时二分查找，命中后回主索引取完整词条。懒加载 + 火后不理，与主索引同策略。
let NAMES_KANA_LIST = null;
let NAMES_KANA_LOADING = null;

function loadNamesKanaDict() {
  if (NAMES_KANA_LIST) return Promise.resolve(NAMES_KANA_LIST);
  if (!NAMES_KANA_LOADING) {
    NAMES_KANA_LOADING = (async function () {
      try {
        const kanaPart1 = await loadDictCached({
          name: 'namesKana', file: 'src/data/names-kana.json',
          build: function (data) { return data.e || []; }
        });
        const kanaPart2 = await loadDictCached({
          name: 'namesKana2', file: 'src/data/names-kana-2.json',
          build: function (data) { return data.e || []; }
        });
        NAMES_KANA_LIST = kanaPart1.concat(kanaPart2); // 开源版拆分两文件，合并后仍按归一化假名有序
      } catch (_) {
        NAMES_KANA_LIST = [];
      }
      return NAMES_KANA_LIST;
    })();
  }
  return NAMES_KANA_LOADING;
}

function namesKanaLookup(word) {
  if (!NAMES_KANA_LIST || !NAMES_KANA_LIST.length) return null;
  const w = kataToHira(String(word || ''));
  let lo = 0;
  let hi = NAMES_KANA_LIST.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const k = NAMES_KANA_LIST[mid][0];
    if (k === w) return NAMES_KANA_LIST[mid];
    if (k < w) lo = mid + 1;
    else hi = mid - 1;
  }
  return null;
}

// —— 中→日反查索引（常用层中文义项 → 词条头，侧栏反查用，懒加载）——
let REVERSE_DICT = null;
let REVERSE_DICT_LOADING = null;

function loadReverseDict() {
  if (REVERSE_DICT) return Promise.resolve(REVERSE_DICT);
  if (REVERSE_DICT_LOADING) return REVERSE_DICT_LOADING;
  REVERSE_DICT_LOADING = (async function () {
    try {
      REVERSE_DICT = await loadDictCached({
        name: 'reverse', file: 'src/data/reverse.json',
        build: function (data) { return new Map(Object.entries(data.m || {})); }
      });
    } catch (_) {
      REVERSE_DICT = new Map();
    }
    return REVERSE_DICT;
  })();
  return REVERSE_DICT_LOADING;
}

// —— 中→日反查扩展索引（扩展层 16.5 万条中文义项 → 词头，v1.2.2，懒加载）——
// 反查主索引（reverse.json）只覆盖常用层；扩展层词条经全量审校的中文义项在这里补齐。
// 查询时常用层优先、按词头去重合并；仅侧栏反查触发，走 loadDictCached 进 IDB 缓存。
let REVERSE_FULL_DICT = null;
let REVERSE_FULL_LOADING = null;

function loadReverseFullDict() {
  if (REVERSE_FULL_DICT) return Promise.resolve(REVERSE_FULL_DICT);
  if (!REVERSE_FULL_LOADING) {
    REVERSE_FULL_LOADING = (async function () {
      try {
        REVERSE_FULL_DICT = await loadDictCached({
          name: 'reverseFull', file: 'src/data/reverse-full.json',
          build: function (data) { return new Map(Object.entries(data.m || {})); }
        });
      } catch (_) {
        REVERSE_FULL_DICT = new Map();
      }
      return REVERSE_FULL_DICT;
    })();
  }
  return REVERSE_FULL_LOADING;
}

function localDictLookup(word, map) {
  const w = String(word || '').trim();
  if (!w) return null;
  const h = kataToHira(w).toLowerCase();
  return map.get(w) || map.get(h) || null;
}

// —— v1.8.0 Round30：紧凑形态学二进制索引加载与活用还原薄委托（实现收口于 dict-core.js）——
let MORPH_INDEX = null, MORPH_INDEX_LOADING = null;
function loadMorphGrammar() {
  if (MORPH_INDEX) return Promise.resolve(MORPH_INDEX);
  if (!MORPH_INDEX_LOADING) {
    MORPH_INDEX_LOADING = (async function () {
      try {
        const DC = dictCoreOf();
        if (!DC || typeof DC.parseMorphGrammarBin !== 'function') return null;
        const res = await fetch(chrome.runtime.getURL('src/data/morph-grammar.bin'));
        if (!res || !res.ok || typeof res.arrayBuffer !== 'function') return null;
        MORPH_INDEX = DC.parseMorphGrammarBin(await res.arrayBuffer());
        if (MORPH_INDEX && DC.setDefaultMorphIndex) DC.setDefaultMorphIndex(MORPH_INDEX);
        return MORPH_INDEX;
      } catch (_) { return null; }
    })();
  }
  return MORPH_INDEX_LOADING;
}
function deinflectCandidates(word) { return dictCoreOf().deinflectCandidates(word); }
function jpContainsWord(jp, targets) { return dictCoreOf().jpContainsWord(jp, targets); }
function localDictLookupInflected(word, map) { return dictCoreOf().localDictLookupInflected(word, map); }

// 内置词条 → 气泡义项结构。
// v2 词条：s = [{t:"中文义项", p:"词性", m:["古"…"语域标签"], f:["领域标签"], x:"语境"}]
// 兼容 v1：s = ["义项字符串", ...]（词性只在第一条展示）
function sensesFromLocal(entry, cap) {
  const out = [];
  const list = Array.isArray(entry.s) ? entry.s : [];
  for (let i = 0; i < list.length && out.length < (cap || 10); i++) {
    const g = list[i];
    if (typeof g === 'string') {
      const terms = String(g).split(/[；;]/).filter(function (x) { return x; }).slice(0, 6);
      if (terms.length) out.push({ pos: out.length === 0 ? (entry.p || '') : '', terms: terms });
    } else if (g && g.t) {
      const terms = String(g.t).split(/[；;]/).filter(function (x) { return x; }).slice(0, 6);
      if (terms.length) {
        out.push({
          pos: g.p || (out.length === 0 ? (entry.p || '') : ''),
          terms: terms,
          tags: Array.isArray(g.m) ? g.m.slice(0, 3) : [],
          field: Array.isArray(g.f) ? g.f.slice(0, 2) : [],
          ctx: String(g.x || '').slice(0, 40),
        });
      }
    }
  }
  return out;
}

// Google 主源可达性记忆：网络级失败（DNS/TLS/超时）后 10 分钟内跳过，免每次查询干等；有 HTTP 响应说明端点可达不标记。
const GOOGLE_DOWN_MS = 10 * 60 * 1000;
let googleDownUntil = 0;
let googleTimeoutStreak = 0; // 1.5.0：连续竞速超时计数——挂起型失败（无 HTTP 响应）也计入熔断

function markGoogleDown(e) {
  const msg = String((e && e.message) || e || '');
  if (/HTTP \d+/.test(msg)) return;
  googleDownUntil = Date.now() + GOOGLE_DOWN_MS;
}

function sleep(ms) {
  return new Promise(function (r) { setTimeout(r, ms); });
}

// 网络请求封顶：超时按失败处理，避免个别请求把整次查询拖住
function capped(promise, ms) {
  return Promise.race([
    promise,
    sleep(ms).then(function () { throw new Error(ms + 'ms 超时'); }),
  ]);
}

// —— 假名读音（平假名）：jisho.org API（JMdict 数据）词典级平假名读音；网络失败同样 10 分钟降级，期间不显示读音行 ——

function kataToHira(s) {
  return String(s || '').replace(/[\u30A1-\u30F6]/g, function (ch) {
    return String.fromCharCode(ch.charCodeAt(0) - 0x60);
  });
}

// 无汉字的词：片假名就地转平假名；本身就是平假名则无需标注（返回 ''）
function localKana(word) {
  const w = String(word || '');
  if (/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3006]/.test(w)) return null; // 含汉字，需查词典
  const h = kataToHira(w);
  return h !== w ? h : '';
}

const KANA_DOWN_MS = 10 * 60 * 1000;
let jishoDownUntil = 0;

// 1.5.0：与 markGoogleDown 同口径——HTTP 状态错误说明端点可达不断路；只有网络级异常才断路 10 分钟
function markJishoDown(e) {
  const msg = String((e && e.message) || e || '');
  if (/HTTP \d+/.test(msg)) return;
  jishoDownUntil = Date.now() + KANA_DOWN_MS;
}

async function jishoKana(word) {
  const url =
    'https://jisho.org/api/v1/search/words?keyword=' +
    encodeURIComponent(String(word || '').slice(0, 40));
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const list = (data && data.data) || [];
  for (let i = 0; i < list.length && i < 5; i++) {
    const js = list[i].japanese || [];
    for (let j = 0; j < js.length; j++) {
      if (js[j] && js[j].reading) return kataToHira(js[j].reading);
    }
  }
  return '';
}

// 取平假名读音：本地规则优先（0 开销），含汉字的词查 jisho（1.5s 封顶）；返回 null 表示「网络原因未知」不写进缓存。
async function getKana(word) {
  const local = localKana(word);
  if (local !== null) return local;
  if (Date.now() < jishoDownUntil) return '';
  try {
    const r = await Promise.race([
      jishoKana(word),
      sleep(1500).then(() => null),
    ]);
    if (r === null) return null;
    return r || '';
  } catch (e) {
    markJishoDown(e);
    return null;
  }
}

// Chrome 153 起扩展页发出的消息 sender.tab 也有值，必须用 sender.url 前缀区分「内容脚本」与「本扩展页面」。
function isContentScriptSender(sender) {
  try {
    return !!sender && !!sender.tab && typeof sender.url === 'string' &&
      sender.url.indexOf('chrome-extension://') !== 0;
  } catch (_) {
    return false;
  }
}

function isOurExtensionPage(sender) {
  try {
    return !!sender && typeof sender.url === 'string' &&
      sender.url.indexOf('chrome-extension://' + chrome.runtime.id + '/') === 0;
  } catch (_) {
    return false;
  }
}

// 日语/拉丁字符判定：用于强制 sl=ja 与生词 key 清洗
const JP_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u3005\u3006\u30FC\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;

function hasJapanese(s) {
  return JP_CHAR_RE.test(String(s || ''));
}

function normalizeWord(w) {
  return String(w || '')
    .trim()
    .replace(/^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu, '')
    .slice(0, 80);
}

// 「译文 = 原词」的判定分两条路：
// - 单词路径（日→中）：同形词（大学→大学）是正确译文，接受并打 out.sameGlyph 标；
// - 整句路径：日文句含假名，不可能与中文译文同形，出现同形仍是劣质源回显，维持拒绝。
function stripMeaning(s) {
  return String(s || '').toLowerCase().replace(/[\s。、，,.·！？!?「」『』（）()～~\-—]+/g, '');
}

function sameGlyphMeaning(word, meaning) {
  const m = stripMeaning(meaning);
  if (!m) return false;
  const w = stripMeaning(word);
  return !!w && (m === w || m === kataToHira(w));
}

// 单词路径：只拒绝空译文（同形词放行）
function isBadWordMeaning(word, meaning) {
  return !stripMeaning(meaning);
}

// 整句路径 + 历史语义：同形仍视为无效
function isUselessMeaning(word, meaning) {
  if (!stripMeaning(meaning)) return true;
  return sameGlyphMeaning(word, meaning);
}

// LRU：命中即挪到队尾，淘汰最久未用的（插入序 = 使用序）
function cacheGet(key) {
  const v = LOOKUP_CACHE.get(key);
  if (v !== undefined) {
    LOOKUP_CACHE.delete(key);
    LOOKUP_CACHE.set(key, v);
    swPerfRecordCacheHit(); // Round22：词典查询缓存命中遥测（防抖落盘）
  } else {
    swPerfRecordCacheMiss(); // Round22：未命中遥测
  }
  return v;
}
function cacheSet(key, val) {
  if (LOOKUP_CACHE.has(key)) LOOKUP_CACHE.delete(key);
  else if (LOOKUP_CACHE.size >= LOOKUP_CACHE_MAX) LOOKUP_CACHE.delete(LOOKUP_CACHE.keys().next().value);
  LOOKUP_CACHE.set(key, val);
  lookupLruPersist(); // 1.6.3：标记脏 + 防抖持久化热词快照
}

// —— 1.6.3 热查询 LRU 持久化（Round13 §5.2.3）——
// MV3 SW 30s 挂起即清零内存 LRU（2000 条）；把「最近使用的前 200 条」批量防抖持久化到
// jmdict-cache IndexedDB（maps store，独立键
// lookup-lru:v1，与词典版本键/分片键 fsh: 键空间互不重叠）；SW 唤醒预热时异步回灌，
// 高频词唤醒即 0ms 命中。词典数据版本更替后旧快照作废（语义与 dict 缓存版本校验一致）。
const LOOKUP_LRU_PERSIST_MAX = 200;
const LOOKUP_LRU_SNAPSHOT_KEY = 'lookup-lru:v1';
let LOOKUP_LRU_FLUSH_TIMER = null;

function lookupLruPersist() {
  if (LOOKUP_LRU_FLUSH_TIMER) return;
  LOOKUP_LRU_FLUSH_TIMER = setTimeout(function () { LOOKUP_LRU_FLUSH_TIMER = null; lookupLruFlushNow(); }, 2000); // 批量防抖：连续键入只落最后一次全量快照
  if (LOOKUP_LRU_FLUSH_TIMER && typeof LOOKUP_LRU_FLUSH_TIMER.unref === 'function') LOOKUP_LRU_FLUSH_TIMER.unref();
}

// 快照：LRU 队尾 200 条（Map 插入序 = 使用序，队尾最新）→ JSON 安全副本
function lookupLruSnapshot() {
  const all = Array.from(LOOKUP_CACHE.entries()), tail = all.slice(Math.max(0, all.length - LOOKUP_LRU_PERSIST_MAX));
  const items = [];
  for (const e of tail) { try { items.push([e[0], JSON.parse(JSON.stringify(e[1]))]); } catch (_) {} }
  return items;
}

async function lookupLruFlushNow() {
  try {
    if (!LOOKUP_CACHE.size) return;
    const versions = await fetchDictVersions().catch(function () { return null; });
    await dictCacheSet(LOOKUP_LRU_SNAPSHOT_KEY, { dv: versions ? JSON.stringify(versions) : null, at: Date.now(), items: lookupLruSnapshot() }); // 数据版本更替后旧快照作废
  } catch (_) {}
}

// SW 唤醒预热：回灌最近 200 条热词（存入序 = LRU 序），本会话已有查询不覆盖；词典版本更替后快照作废走正常查询链。
// Round28（§5 下沉点 1）：回灌热词预算下沉 dict-core computeShardWarmupBudget（快照序=LRU 序、accessedAt 倒挂复现原插序；
// 热词集与插入顺序同原实现逐条一致，权威面不可得回退内联回灌），遥测采样行为零改动。
let LOOKUP_LRU_PRELOAD_PROMISE = null;
async function lookupLruPreload() {
  if (LOOKUP_LRU_PRELOAD_PROMISE) return LOOKUP_LRU_PRELOAD_PROMISE;
  LOOKUP_LRU_PRELOAD_PROMISE = (async function () {
    try {
      if (LOOKUP_CACHE.size) return;
      const snap = await dictCacheGet(LOOKUP_LRU_SNAPSHOT_KEY);
      if (!snap || !Array.isArray(snap.items) || !snap.items.length) return;
      if (snap.dv) { const versions = await fetchDictVersions(); if (versions && snap.dv !== JSON.stringify(versions)) return; }
      const entries = snap.items.filter(function (pair) { return pair && typeof pair[0] === 'string' && pair[1] && typeof pair[1] === 'object'; });
      const DC = dictCoreOf();
      const budget = (DC && typeof DC.computeShardWarmupBudget === 'function') ? DC.computeShardWarmupBudget(entries.map(function (pair, i) { return { shardId: pair[0], accessedAt: entries.length - 1 - i }; }), {}, { maxCachedShards: LOOKUP_LRU_PERSIST_MAX }) : null;
      const vals = {}; for (const pair of entries) if (!(pair[0] in vals)) vals[pair[0]] = pair[1];
      const order = (budget && Array.isArray(budget.hotShardsToKeep)) ? budget.hotShardsToKeep : entries.map(function (pair) { return pair[0]; });
      for (const word of order) { if (!LOOKUP_CACHE.has(word)) LOOKUP_CACHE.set(word, vals[word]); if (LOOKUP_CACHE.size >= LOOKUP_CACHE_MAX) break; }
    } catch (_) {}
  })();
  return LOOKUP_LRU_PRELOAD_PROMISE;
}

// 1.5.1：settings 1500ms TTL 内存缓存（高频路径原本每消息 2 次 storage 读）；写路径同步刷新缓存，生命周期边界强制失效回源。
let settingsCache = null;
let settingsCacheAt = 0;
const SETTINGS_CACHE_TTL = 1500;

async function getSettings() {
  const now = Date.now();
  if (settingsCache && now - settingsCacheAt < SETTINGS_CACHE_TTL) {
    return Object.assign({}, settingsCache); // 副本出仓：调用方增删字段（如剥 llmApiKey）不污染缓存
  }
  const sync = await chrome.storage.sync.get(SETTINGS_KEY);
  const local = await chrome.storage.local.get(SECRETS_KEY);
  settingsCache = Object.assign({}, DEFAULT_SETTINGS, sync[SETTINGS_KEY] || {}, local[SECRETS_KEY] || {});
  settingsCacheAt = now;
  return Object.assign({}, settingsCache);
}

// 1.5.1：清空 settings TTL 缓存（SW 生命周期钩子用——安装/更新/启动后必须回源读）
function invalidateSettingsCache() {
  settingsCache = null;
  settingsCacheAt = 0;
}

async function saveSettings(patch) {
  const current = await getSettings();
  const next = Object.assign({}, current, patch || {});
  if (!Array.isArray(next.disabledSites)) next.disabledSites = [];
  const syncPayload = Object.assign({}, next);
  delete syncPayload.llmApiKey;
  await chrome.storage.sync.set({ [SETTINGS_KEY]: syncPayload });
  await chrome.storage.local.set({ [SECRETS_KEY]: { llmApiKey: next.llmApiKey || '' } });
  // 1.5.1：写成功即刷新 TTL 缓存（SAVE_SETTINGS 广播路径），保存后 1.5s 内读到的也是新值
  settingsCache = Object.assign({}, next);
  settingsCacheAt = Date.now();
  // 广播给已注入的页面，实时生效（剥离密钥：content script 不需要也不应接触）
  try {
    const broadcast = Object.assign({}, next);
    delete broadcast.llmApiKey;
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (tab.id != null) {
        chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_UPDATED', settings: broadcast }).catch(function () {});
      }
    }
  } catch (_) {}
  return next;
}

// —— 1.6.3 VocabStorageEngine：生词分桶增量持久化 + Legacy jpVocab 双向兼容 ——
// 背景（Round13）：jpVocab 单数组全量读写是 I/O 瓶颈；引擎按词头哈希分 16 桶（jpVocab_b0~bf
// 十六进制命名），单次修改只增量写目标桶 + 元数据键 jpVocab_meta；顶层 jpVocab 退化为镜像
// （生产 SW 防抖 300ms 合并写入；Node vm 沙箱检测到同步 mock storage 时立即双写零修改可跑）。
//
// 兼容三原则（与方案冻结协议一致）：
// 1) 读取：jpVocab_meta 存在且未被外部改写 → 分桶恢复内存数组（seq 降序）；无 meta → 顶层为准，
//    首次写入时一次性迁移建桶。
// 2) 顶层被外部直接改写 → 以顶层为准重算分桶（指纹比对：长度 + 逐条 id/updatedAt/reviews
//    滚动哈希；沙箱每次 getVocab 探测，生产 SW 内存视图即真相零额外读）。
// 3) 对外消息返回结构 100% 兼容：条目新增 tags 字段（冻结协议），其余字段与存储形态不变；
//    GET_VOCAB 仍返回整表深拷贝（与旧 storage 结构化克隆语义一致）。
const VBUCKETS = 16;
const VBUCKET_PREFIX = 'jpVocab_b'; // 桶键：jpVocab_b0 ~ jpVocab_bf
const VMETA_KEY = 'jpVocab_meta'; // { version, buckets, total, allTags, seq, rev, mirrorRev, fp }
const VENGINE = {
  ready: false,
  loading: null, // 单飞载入防并发
  list: [], // 内存统一视图（写入口在生词锁内原地改它）
  seqMap: new Map(), // id -> seq；seq 大者在队首
  maxSeq: 0,
  seqAssigned: false, // legacy 载入后惰性分配 seq（首次写入时按当前位置补齐）
  rev: 0, // 引擎写代数（每次桶/整表落盘 +1）
  mirrorRev: 0, // 镜像最近一次落盘时的 rev
  mirrorFp: null, // 最近一次镜像视图指纹（外部改写探测基准）
  buckets: null, // 16 × Map(id -> { s, it })；it 与 list 条目同引用，原地改自动可见
  tombstones: [], // 1.6.4 软删除墓碑 [{ word, deletedAt }]（随 meta 落盘，保留最近 500 条）
  mirrorTimer: null,
  // Round21：测试沙箱现经 importScripts 桩真实加载 dict-core（桩带 __JP_DICT_CORE_SANDBOX_STUB__
  // 标记，见 test/ 各套件沙箱构造器）；testMode 判据同步升级——无 importScripts 或命中沙箱桩
  // 标记时保持 Node 沙箱语义（即时镜像双写 + 外部改写探测），生产 SW 仍为内存视图即真相。
  testMode: (typeof importScripts !== 'function') ||
    (typeof importScripts === 'function' && importScripts.__JP_DICT_CORE_SANDBOX_STUB__ === true),
};

// 词头哈希 → 桶号（djb2 变体，跨会话稳定）；桶键 16 进制命名 b0~bf
function vBucketIdx(word) {
  const s = String(word || '');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0) % VBUCKETS;
}
function vBucketKeyOf(idx) { return VBUCKET_PREFIX + idx.toString(16); }

// 顶层 jpVocab 外部改写探测指纹：长度 + 逐条关键域滚动哈希（O(n)；仅测试沙箱每次探测）
function vFp(list) {
  const n = Array.isArray(list) ? list.length : -1;
  let h = 5381;
  for (let i = 0; i < (n < 0 ? 0 : n); i++) {
    const it = list[i] || {};
    const s = String(it.id || '') + '|' + (it.updatedAt || 0) + '|' + (it.reviews || 0) + '|' + (it.savedCount || 0);
    for (let j = 0; j < s.length; j++) h = ((h << 5) + h + s.charCodeAt(j)) | 0;
  }
  return { n: n, h: h };
}
function vFpEq(a, b) { return !!a && !!b && a.n === b.n && a.h === b.h; }

// 全量标签聚合（排序去重）；元数据 allTags 与 SET_VOCAB_TAGS 响应共用同一口径
function vAllTags() {
  const seen = new Set();
  for (const x of VENGINE.list) {
    const tags = Array.isArray(x.tags) ? x.tags : [];
    for (const t of tags) if (t) seen.add(t);
  }
  return Array.from(seen).sort();
}

// 深拷贝出仓（GET_VOCAB / IMPORT_WORDS 响应）：与旧版「storage 结构化克隆」语义一致，调用方持独立副本不被原地污染，undefined 字段被剥掉
function vCloneList(list) {
  try { return JSON.parse(JSON.stringify(list || [])); } catch (_) { return (list || []).slice(); }
}

// 镜像即时落盘（测试沙箱每次写后 / 生产防抖到期 / 载入时镜像落后补齐）：顺带推进 mirrorRev
async function vFlushMirrorNow() {
  try {
    const meta = {
      version: 2, buckets: VBUCKETS,
      total: VENGINE.list.length, allTags: vAllTags(),
      seq: VENGINE.maxSeq, rev: VENGINE.rev,
      mirrorRev: VENGINE.rev, fp: vFp(VENGINE.list),
      tombstones: VENGINE.tombstones,
    };
    await chrome.storage.local.set({ [VOCAB_KEY]: VENGINE.list, [VMETA_KEY]: meta });
    VENGINE.mirrorRev = VENGINE.rev;
    VENGINE.mirrorFp = meta.fp;
  } catch (_) {}
}
function vScheduleMirror() {
  if (VENGINE.mirrorTimer) return;
  VENGINE.mirrorTimer = setTimeout(function () {
    VENGINE.mirrorTimer = null;
    vFlushMirrorNow();
  }, 300); // 高频连续复习：全量镜像 300ms 防抖合并写入
  if (VENGINE.mirrorTimer && typeof VENGINE.mirrorTimer.unref === 'function') VENGINE.mirrorTimer.unref();
}

// 测试沙箱专用探测：顶层 jpVocab 被外部直接改写/删除 → 顶层为准，全量重建
async function vProbe() {
  let data = {};
  try { data = await chrome.storage.local.get(VOCAB_KEY); } catch (_) { return; }
  const mirror = Array.isArray(data[VOCAB_KEY]) ? data[VOCAB_KEY] : null;
  if (!vFpEq(vFp(mirror || []), VENGINE.mirrorFp)) {
    await saveVocab(mirror || []);
  }
}

// 单飞载入：meta 有效 → 16 桶并行恢复（seq 降序排布）；否则 legacy 直读顶层 jpVocab
async function vLoad() {
  if (VENGINE.loading) return VENGINE.loading;
  VENGINE.loading = (async function () {
    try {
      let data = {};
      try { data = await chrome.storage.local.get([VMETA_KEY, VOCAB_KEY]); } catch (_) { data = {}; }
      const meta = data[VMETA_KEY];
      const mirror = Array.isArray(data[VOCAB_KEY]) ? data[VOCAB_KEY] : null;
      if (!meta || typeof meta !== 'object' || meta.version !== 2) {
        // Legacy：旧版单数组（含测试直接预置的顶层 jpVocab）→ 顶层为准，首次写入时迁移建桶
        VENGINE.list = mirror || [];
        VENGINE.seqMap = new Map();
        VENGINE.maxSeq = 0;
        VENGINE.seqAssigned = false;
        VENGINE.buckets = null;
        VENGINE.rev = 0;
        VENGINE.mirrorRev = 0;
        VENGINE.mirrorFp = vFp(VENGINE.list);
        VENGINE.tombstones = [];
      } else {
        VENGINE.rev = Number(meta.rev) || 0;
        VENGINE.maxSeq = Number(meta.seq) || 0;
        VENGINE.mirrorFp = vFp(mirror || []);
        // 1.6.4：墓碑随 meta 载入（跨端同步防复活；旧 meta 无此字段 → 空数组）
        VENGINE.tombstones = Array.isArray(meta.tombstones)
          ? meta.tombstones.filter(function (t) { return t && t.word; })
          : [];
        // 顶层被外部改写（旧版本扩展回写 / 测试夹具覆写 / 键被删）→ 顶层为准
        const external = mirror === null || !vFpEq(VENGINE.mirrorFp, meta.fp);
        let pairs = null;
        if (!external) {
          try {
            const keys = [];
            for (let i = 0; i < VBUCKETS; i++) keys.push(vBucketKeyOf(i));
            const bd = await chrome.storage.local.get(keys);
            pairs = [];
            for (let i = 0; i < VBUCKETS; i++) {
              const arr = bd[vBucketKeyOf(i)];
              if (Array.isArray(arr)) for (const p of arr) if (p && p.it && p.it.id) pairs.push(p);
            }
          } catch (_) { pairs = null; }
        }
        if (external || !pairs || !pairs.length) {
          VENGINE.list = mirror || [];
          VENGINE.seqMap = new Map();
          VENGINE.maxSeq = 0;
          VENGINE.seqAssigned = false;
          VENGINE.buckets = null;
          await saveVocab(VENGINE.list); // 立即全量重建（含 meta/镜像落盘），内外视图收敛
        } else {
          pairs.sort(function (a, b) { return (b.s || 0) - (a.s || 0); });
          VENGINE.list = pairs.map(function (p) { return p.it; });
          VENGINE.seqMap = new Map();
          VENGINE.buckets = new Array(VBUCKETS);
          for (let i = 0; i < VBUCKETS; i++) VENGINE.buckets[i] = new Map();
          for (const p of pairs) {
            VENGINE.seqMap.set(p.it.id, p.s || 0);
            if ((p.s || 0) > VENGINE.maxSeq) VENGINE.maxSeq = p.s;
            VENGINE.buckets[vBucketIdx(p.it.word)].set(p.it.id, p);
          }
          VENGINE.seqAssigned = true;
          if (pairs.length !== (Number(meta.total) || 0)) {
            // 桶与 meta 漂移自愈（批量 set 理论上可能部分失败）：以桶为准重写 meta
            VENGINE.rev++;
            try {
              await chrome.storage.local.set({
                [VMETA_KEY]: {
                  version: 2, buckets: VBUCKETS,
                  total: pairs.length, allTags: vAllTags(),
                  seq: VENGINE.maxSeq, rev: VENGINE.rev,
                  mirrorRev: VENGINE.mirrorRev, fp: VENGINE.mirrorFp,
                  tombstones: VENGINE.tombstones,
                },
              });
            } catch (_) {}
          }
          if (VENGINE.mirrorRev < VENGINE.rev) {
            // 镜像落后（上次 SW 在防抖窗口内被杀）：立即/防抖补一次，顶层视图收敛
            if (VENGINE.testMode) await vFlushMirrorNow(); else vScheduleMirror();
          }
        }
      }
      VENGINE.ready = true;
    } finally {
      VENGINE.loading = null;
    }
  })();
  return VENGINE.loading;
}

// 内存统一视图读入口：首次触发载入；沙箱每次额外探测顶层外部改写。返回 live 数组（消息出仓走 vCloneList 深拷贝）。
async function getVocab() {
  if (!VENGINE.ready) await vLoad();
  else if (VENGINE.testMode) await vProbe();
  return VENGINE.list;
}

// 整表替换/重建落盘：迁移建桶、外部改写采纳、清空与兜底路径；已知 id 沿用原 seq，未知 id 按位置补新 seq。
async function saveVocab(list) {
  if (!VENGINE.ready && !VENGINE.loading) await vLoad();
  if (!Array.isArray(list)) list = [];
  VENGINE.list = list;
  VENGINE.rev++;
  if (!list.length) {
    // 清空：桶与 meta 一并回收（下次写入自然从零重建）；墓碑随 meta 一并消失（用户主权全量重置，跨端旧数据允许回灌）。
    VENGINE.seqMap = new Map();
    VENGINE.maxSeq = 0;
    VENGINE.seqAssigned = true;
    VENGINE.buckets = null;
    VENGINE.tombstones = [];
    VENGINE.mirrorFp = vFp(list);
    const keys = [];
    for (let i = 0; i < VBUCKETS; i++) keys.push(vBucketKeyOf(i));
    keys.push(VMETA_KEY);
    try { await chrome.storage.local.remove(keys); } catch (_) {}
    try { await chrome.storage.local.set({ [VOCAB_KEY]: [] }); } catch (_) {}
    VENGINE.mirrorRev = VENGINE.rev;
    updateBadge(); // fire-and-forget：收藏变动后刷新待复习角标
    return list;
  }
  VENGINE.seqAssigned = true;
  VENGINE.buckets = new Array(VBUCKETS);
  for (let i = 0; i < VBUCKETS; i++) VENGINE.buckets[i] = new Map();
  // seq 分配从队尾向前：list[0]=最新（unshift 语义）→ 队首持最高 seq，分桶 seq 降序恢复才能还原原数组顺序
  for (let i = list.length - 1; i >= 0; i--) {
    const x = list[i];
    const id = x && x.id;
    if (!id) continue;
    if (!VENGINE.seqMap.has(id)) { VENGINE.maxSeq++; VENGINE.seqMap.set(id, VENGINE.maxSeq); }
  }
  for (const x of list) {
    const id = x && x.id;
    if (!id) continue;
    VENGINE.buckets[vBucketIdx(x.word)].set(id, { s: VENGINE.seqMap.get(id), it: x });
  }
  const meta = {
    version: 2, buckets: VBUCKETS,
    total: list.length, allTags: vAllTags(),
    seq: VENGINE.maxSeq, rev: VENGINE.rev,
    mirrorRev: VENGINE.rev, fp: vFp(list),
    tombstones: VENGINE.tombstones,
  };
  const batch = { [VMETA_KEY]: meta, [VOCAB_KEY]: list };
  for (let i = 0; i < VBUCKETS; i++) batch[vBucketKeyOf(i)] = Array.from(VENGINE.buckets[i].values());
  await chrome.storage.local.set(batch);
  VENGINE.mirrorRev = meta.mirrorRev;
  VENGINE.mirrorFp = meta.fp;
  updateBadge(); // fire-and-forget：收藏变动后刷新待复习角标
  return list;
}

// 增量提交：仅写受影响的目标桶 + meta（高频路径）；changed=新增或替换引用条目，deletedIds=删除条目 id，镜像按环境双写或防抖。
async function vCommit(changed, deletedIds) {
  if (!VENGINE.ready) await vLoad();
  if (!VENGINE.buckets) return saveVocab(VENGINE.list); // 首写迁移 / 外部改写采纳后首写：全量重建
  const touched = new Set();
  for (const x of changed || []) {
    if (!x || !x.id) continue;
    if (!VENGINE.seqMap.has(x.id)) { VENGINE.maxSeq++; VENGINE.seqMap.set(x.id, VENGINE.maxSeq); }
    const b = vBucketIdx(x.word);
    VENGINE.buckets[b].set(x.id, { s: VENGINE.seqMap.get(x.id), it: x });
    touched.add(b);
  }
  for (const id of deletedIds || []) {
    for (let i = 0; i < VBUCKETS; i++) {
      if (VENGINE.buckets[i].has(id)) { VENGINE.buckets[i].delete(id); touched.add(i); break; }
    }
    VENGINE.seqMap.delete(id);
    const ix = VENGINE.list.findIndex(function (x) { return x && x.id === id; });
    if (ix >= 0) VENGINE.list.splice(ix, 1);
  }
  if (!touched.size) return VENGINE.list;
  VENGINE.rev++;
  const meta = {
    version: 2, buckets: VBUCKETS,
    total: VENGINE.list.length, allTags: vAllTags(),
    seq: VENGINE.maxSeq, rev: VENGINE.rev,
    mirrorRev: VENGINE.mirrorRev, fp: VENGINE.mirrorFp,
    tombstones: VENGINE.tombstones,
  };
  const batch = { [VMETA_KEY]: meta };
  for (const b of touched) batch[vBucketKeyOf(b)] = Array.from(VENGINE.buckets[b].values());
  await chrome.storage.local.set(batch);
  if (VENGINE.testMode) await vFlushMirrorNow(); // 同步 mock storage：立即双写，读写即时一致
  else vScheduleMirror();
  updateBadge(); // fire-and-forget：收藏变动后刷新待复习角标
  return VENGINE.list;
}

// 1.5.0：生词本整表读改写串行化——写入口全部经 promise 链排队，杜绝并发收藏/评分/导入互相整表覆盖丢更新（读路径不加锁）。
let VOCAB_LOCK = Promise.resolve();
function withVocabLock(fn) { const run = VOCAB_LOCK.then(fn); VOCAB_LOCK = run.catch(function () {}); return run; }

// —— 1.6.4 Round14（分工A）：软删除墓碑 / UPDATE_VOCAB 白名单补丁 / 原声切片分桶 / 增量同步 ——
// 墓碑（tombstones）：删除词条时在 jpVocab_meta.tombstones 记 { word, deletedAt }，
// 供跨端 LWW 增量同步防「死灰复燃」；随 meta 落盘，保留最近 500 条。
const VTOMB_MAX = 500;

function recordTombstone(word, now) {
  const w = normalizeWord(word);
  if (!w) return;
  VENGINE.tombstones.push({ word: w, deletedAt: Number(now) || Date.now() });
  if (VENGINE.tombstones.length > VTOMB_MAX) {
    VENGINE.tombstones.sort(function (a, b) { return (a.deletedAt || 0) - (b.deletedAt || 0); });
    VENGINE.tombstones = VENGINE.tombstones.slice(VENGINE.tombstones.length - VTOMB_MAX);
  }
}

// audioMeta 轻量元数据消毒（随生词桶存储，只保留冻结协议的四个字段）
function sanitizeAudioMeta(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const out = {};
  if (Number.isFinite(Number(m.durationMs))) out.durationMs = Math.max(0, Math.round(Number(m.durationMs)));
  if (m.mime != null) out.mime = String(m.mime).slice(0, 80);
  if (m.sourceType != null) out.sourceType = String(m.sourceType).slice(0, 16);
  if (Number.isFinite(Number(m.videoTime))) out.videoTime = Number(m.videoTime);
  return out;
}

// UPDATE_VOCAB 字段白名单补丁（Round14 冻结协议 → Round25 §4.1 结构化瘦身）：
// 字段规整唯一权威实现在 dict-core sanitizeVocabPatchPayload（fsrs 白名单已扩充六字段）；
// 本函数仅保留 item 就地消费胶水（字段写回/例句袋合并/videoTime=null 删 t/state 毕业语义展开），
// changed 口径与原实现逐字一致（videoTime=null 仅 t 在场时计变更）。返回是否有字段被应用。
function applyVocabPatch(item, patch, now) {
  if (!item) return false;
  const DC = dictCoreOf();
  const res = (DC && typeof DC.sanitizeVocabPatchPayload === 'function')
    ? DC.sanitizeVocabPatchPayload(patch)
    : { ok: false, reason: 'INVALID_PATCH' };
  if (!res.ok) return false;
  const f = res.fields;
  let applied = 0;
  const put = function (key, val) { item[key] = val; applied++; };
  if ('meaning' in f) put('meaning', f.meaning);
  if ('kana' in f) put('kana', f.kana);
  if ('jlpt' in f) put('jlpt', f.jlpt);
  if ('tags' in f) put('tags', f.tags);
  if ('sentence' in f) {
    put('sentence', f.sentence);
    if (f.sentence) {
      const bag = [f.sentence].concat(Array.isArray(item.sentences) ? item.sentences : [])
        .filter(function (x, i, arr) { return x && arr.indexOf(x) === i; })
        .slice(0, 5);
      item.sentences = bag;
    }
  }
  if ('sentenceTrans' in f) put('sentenceTrans', f.sentenceTrans);
  if ('note' in f) put('note', f.note);
  if ('url' in f) put('url', f.url);
  if ('t' in f) {
    if (f.t === null) {
      if ('t' in item) { delete item.t; applied++; }
    } else {
      put('t', f.t);
    }
  }
  if ('audioClipId' in f) put('audioClipId', f.audioClipId);
  if ('audioMeta' in f) put('audioMeta', f.audioMeta);
  if ('state' in f) {
    const stPatch = (DC && typeof DC.buildGraduationStatePatch === 'function')
      ? DC.buildGraduationStatePatch(f.state, now)
      : null;
    if (stPatch) {
      put('graduated', stPatch.graduated);
      item.manualGraduated = stPatch.manualGraduated;
      if ('graduatedAt' in stPatch) item.graduatedAt = stPatch.graduatedAt;
      if ('dueAt' in stPatch) item.dueAt = stPatch.dueAt;
    }
  }
  if ('fsrs' in f) {
    for (const fk of ['s', 'd', 'dueAt', 'lastReviewAt', 'reviews', 'lapses']) {
      if (fk in f.fsrs) item[fk] = f.fsrs[fk];
    }
    applied++; // fsrs 白名单六字段至少一项合法（sanitize 产出 fields.fsrs 的前提）
  }
  return applied > 0;
}

// UPDATE_VOCAB 核心（调用方须持锁）：按归一词定位首个词条 → 白名单补丁 → updatedAt 刷新 → 单桶增量落盘；返回 { ok, item?, bucketKey? }。
async function applyVocabUpdate(word, patch) {
  const list = await getVocab();
  const key = normalizeWord(word);
  if (!key) return { ok: false, error: 'WORD_NOT_FOUND' };
  const item = list.find(function (x) { return x && normalizeWord(x.word) === key; });
  if (!item) return { ok: false, error: 'WORD_NOT_FOUND' };
  const now = Date.now();
  if (!applyVocabPatch(item, patch, now)) return { ok: false, error: 'NO_VALID_FIELDS' };
  item.updatedAt = now;
  await vCommit([item]);
  return { ok: true, item: item, bucketKey: vBucketKeyOf(vBucketIdx(item.word)) };
}

// —— 1.6.4 AudioClipStore：原声切片独立分桶存储（Round14 冻结协议）——
// 生词条目只携带 audioClipId + audioMeta 轻量索引，DataURL 本体独立存 jpAudio_<clipId>，
// 索引存 jpAudio_meta（{ version: 1, clips }），防生词分桶膨胀。配额：单条 dataUrl ≤ 160000 字符，
// 总量 ≤ 100 条，超出按 lastAccessedAt 升序淘汰最旧（starred 豁免）。
const ACLIP_META_KEY = 'jpAudio_meta';
const ACLIP_DATA_PREFIX = 'jpAudio_';
const ACLIP_MAX = 100;
const ACLIP_MAX_CHARS = 160000;
const ASTORE = { ready: false, loading: null, clips: {} };

function aclipDataKey(clipId) { return ACLIP_DATA_PREFIX + String(clipId); }
function genClipId() {
  return 'clip_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}
function validClipId(id) {
  return typeof id === 'string' && /^[\w-]{1,80}$/.test(id) ? id : null;
}

async function aLoad() {
  if (ASTORE.ready) return;
  if (!ASTORE.loading) {
    ASTORE.loading = (async function () {
      try {
        const data = await chrome.storage.local.get(ACLIP_META_KEY);
        const meta = data && data[ACLIP_META_KEY];
        ASTORE.clips = (meta && meta.version === 1 && meta.clips && typeof meta.clips === 'object') ? meta.clips : {};
      } catch (_) {
        ASTORE.clips = {};
      }
      ASTORE.ready = true;
    })();
  }
  await ASTORE.loading;
}

async function aPersist() {
  try {
    await chrome.storage.local.set({ [ACLIP_META_KEY]: { version: 1, clips: ASTORE.clips } });
  } catch (_) {}
}

// LRU 淘汰：超出 ACLIP_MAX 时按 lastAccessedAt 升序摘最旧（无 starred 记录全部可淘汰），数据键与索引一并移除。
async function aEvictIfNeeded() {
  const evicted = [];
  const oldestOf = function (id) {
    const c = ASTORE.clips[id] || {};
    return (c.lastAccessedAt || c.createdAt || 0);
  };
  while (Object.keys(ASTORE.clips).length > ACLIP_MAX) {
    const all = Object.keys(ASTORE.clips);
    if (!all.length) break;
    const nonStarred = all.filter(function (id) { return !(ASTORE.clips[id] && ASTORE.clips[id].starred); });
    const pool = (nonStarred.length ? nonStarred : all).slice().sort(function (a, b) {
      const d = oldestOf(a) - oldestOf(b);
      const ca = ASTORE.clips[a] || {}, cb = ASTORE.clips[b] || {};
      return d || (ca.createdAt || 0) - (cb.createdAt || 0) || (a < b ? -1 : a > b ? 1 : 0);
    });
    const victim = pool[0];
    if (!victim) break;
    delete ASTORE.clips[victim];
    evicted.push(victim);
  }
  if (evicted.length) {
    try { await chrome.storage.local.remove(evicted.map(aclipDataKey)); } catch (_) {}
    await aPersist();
  }
  return evicted;
}

// SAVE_AUDIO_CLIP：存 DataURL + 索引；传 word 且词在生词库时自动绑定 audioClipId/audioMeta。
// 1.6.5 Round15 冻结协议 §2.1(1)：payload 扩展 sentence/sourceUrl/sourceTitle（可选），
// meta 补齐 sizeBytes（按 dataUrl.length 估算）并随响应整包回传（v1.6.4 响应字段全保留）。
async function saveAudioClip(msg) {
  const dataUrl = msg && typeof msg.dataUrl === 'string' ? msg.dataUrl : '';
  if (!dataUrl) return { ok: false, error: 'INVALID_DATA_URL' };
  if (dataUrl.length > ACLIP_MAX_CHARS) return { ok: false, error: 'AUDIO_TOO_LARGE' };
  await aLoad();
  const now = Date.now();
  const clipId = validClipId(msg.clipId) || genClipId();
  const word = msg.word != null ? normalizeWord(String(msg.word)) : '';
  const prev = ASTORE.clips[clipId] || null;
  const clip = {
    clipId: clipId,
    word: word || (prev && prev.word) || null,
    mime: String(msg.mime || (prev && prev.mime) || 'audio/webm;codecs=opus').slice(0, 80),
    durationMs: Number.isFinite(Number(msg.durationMs)) ? Math.max(0, Math.round(Number(msg.durationMs))) : (prev && prev.durationMs) || 0,
    byteLength: dataUrl.length,
    sourceType: String(msg.sourceType || (prev && prev.sourceType) || '').slice(0, 16),
    videoTime: Number.isFinite(Number(msg.videoTime)) ? Number(msg.videoTime) : (prev && Number(prev.videoTime)) || null,
    starred: !!(msg.starred || (prev && prev.starred)),
    // —— 1.6.5 AudioClipMeta 冻结字段 ——
    sentence: msg.sentence != null ? String(msg.sentence).slice(0, 1500) : (prev && prev.sentence) || null,
    sourceUrl: msg.sourceUrl != null ? String(msg.sourceUrl).slice(0, 2000) : (prev && prev.sourceUrl) || null,
    sourceTitle: msg.sourceTitle != null ? String(msg.sourceTitle).slice(0, 300) : (prev && prev.sourceTitle) || null,
    sizeBytes: dataUrl.length,
    createdAt: (prev && prev.createdAt) || (Number.isFinite(Number(msg.createdAt)) && Number(msg.createdAt) > 0 ? Math.round(Number(msg.createdAt)) : now),
    lastAccessedAt: now,
  };
  ASTORE.clips[clipId] = clip;
  const evictedIds = await aEvictIfNeeded();
  try {
    await chrome.storage.local.set({
      [aclipDataKey(clipId)]: dataUrl,
      [ACLIP_META_KEY]: { version: 1, clips: ASTORE.clips },
    });
  } catch (e) {
    return { ok: false, error: String((e && e.message) || 'audio storage failed') };
  }
  // 自动绑定生词（word 存在时）；词不在库中静默跳过（切片本身已存好，后续收藏可再绑）
  let bound = false;
  if (word) {
    try {
      await withVocabLock(async function () {
        const r = await applyVocabUpdate(word, {
          audioClipId: clipId,
          audioMeta: sanitizeAudioMeta({
            durationMs: clip.durationMs,
            mime: clip.mime,
            sourceType: clip.sourceType,
            videoTime: clip.videoTime,
          }),
        });
        bound = !!r.ok;
      });
    } catch (_) {}
  }
  return { ok: true, clipId: clipId, meta: clipMetaOf(clip), byteLength: dataUrl.length, evictedIds: evictedIds, bound: bound };
}

// GET_AUDIO_CLIP：{ clipId } 直取或 { word } 间接定位；命中刷新 lastAccessedAt（LRU 时钟）；索引/数据漂移自愈后按未命中返回。
async function getAudioClip(msg) {
  await aLoad();
  let clipId = validClipId(msg && msg.clipId);
  if (!clipId && msg && msg.word != null) {
    const item = await findWord(msg.word);
    if (item && item.audioClipId) clipId = validClipId(item.audioClipId);
  }
  if (!clipId || !ASTORE.clips[clipId]) return { ok: true, clipId: null, dataUrl: null, meta: null };
  let dataUrl = null;
  try {
    const d = await chrome.storage.local.get(aclipDataKey(clipId));
    dataUrl = typeof d[aclipDataKey(clipId)] === 'string' ? d[aclipDataKey(clipId)] : null;
  } catch (_) {}
  if (dataUrl == null) {
    delete ASTORE.clips[clipId];
    await aPersist();
    return { ok: true, clipId: null, dataUrl: null, meta: null };
  }
  const meta = ASTORE.clips[clipId];
  meta.lastAccessedAt = Date.now();
  await aPersist();
  return { ok: true, clipId: clipId, dataUrl: dataUrl, meta: meta };
}

// DELETE_AUDIO_CLIP：移除数据键 + 索引项并清空绑定该切片的生词条目；1.6.5 冻结响应扩展 { deletedClipId, remainingCount }。
async function deleteAudioClip(msg) {
  await aLoad();
  let clipId = validClipId(msg && msg.clipId);
  if (!clipId && msg && msg.word != null) {
    const item = await findWord(msg.word);
    if (item && item.audioClipId) clipId = validClipId(item.audioClipId);
  }
  if (!clipId || !ASTORE.clips[clipId]) {
    return { ok: true, deleted: false, deletedClipId: null, remainingCount: Object.keys(ASTORE.clips).length };
  }
  delete ASTORE.clips[clipId];
  try { await chrome.storage.local.remove(aclipDataKey(clipId)); } catch (_) {}
  await aPersist();
  try {
    await withVocabLock(async function () {
      const list = await getVocab();
      const affected = list.filter(function (x) { return x && x.audioClipId === clipId; });
      if (!affected.length) return;
      const now = Date.now();
      for (const it of affected) {
        applyVocabPatch(it, { audioClipId: null, audioMeta: null }, now);
        it.updatedAt = now;
      }
      await vCommit(affected);
    });
  } catch (_) {}
  return { ok: true, deleted: true, deletedClipId: clipId, remainingCount: Object.keys(ASTORE.clips).length };
}

// —— 1.6.5 Round15（分工A）：AudioClipMeta 规范化 / 枚举 / 孤儿 GC ——

// AudioClipMeta 冻结视图（§2.1(1)）：历史索引项缺省字段补 null/0，只读不改存（内部形态仍含 mime/sourceType/videoTime/starred 扩展字段）。
function clipMetaOf(c) {
  const size = Number(c && (c.sizeBytes != null ? c.sizeBytes : c.byteLength));
  return {
    clipId: c && c.clipId != null ? c.clipId : null,
    word: (c && c.word) || null,
    sentence: (c && c.sentence) || null,
    sourceUrl: (c && c.sourceUrl) || null,
    sourceTitle: (c && c.sourceTitle) || null,
    durationMs: c && Number.isFinite(Number(c.durationMs)) ? Number(c.durationMs) : 0,
    sizeBytes: Number.isFinite(size) && size > 0 ? size : 0,
    createdAt: c && Number(c.createdAt) || 0,
    lastAccessedAt: c && Number(c.lastAccessedAt) || 0,
  };
}

// LIST_AUDIO_CLIPS：jpAudio 索引全量元数据按 createdAt 降序 + 估算总字节数；只读端点不刷新 lastAccessedAt（LRU 时钟不被浏览保活）。
async function listAudioClips() {
  await aLoad();
  const clips = Object.keys(ASTORE.clips)
    .map(function (id) { return clipMetaOf(ASTORE.clips[id]); })
    .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0) || (a.clipId < b.clipId ? -1 : a.clipId > b.clipId ? 1 : 0); });
  let totalBytes = 0;
  for (const c of clips) totalBytes += c.sizeBytes || 0;
  return { ok: true, clips: clips, totalBytes: totalBytes, maxClips: ACLIP_MAX };
}

// GC_ORPHAN_AUDIO_CLIPS：扫描 16 桶全量生词 audioClipId 引用集对照 jpAudio 索引找孤儿切片；dryRun 仅侦察，物理清理数据键 + 索引项。
async function gcOrphanAudioClips(msg) {
  const dryRun = !!(msg && msg.dryRun);
  await aLoad();
  const vocab = await getVocab();
  const metaList = Object.keys(ASTORE.clips).map(function (id) {
    const c = ASTORE.clips[id] || {};
    return { clipId: id, sizeBytes: c.sizeBytes != null ? c.sizeBytes : (c.byteLength || 0) };
  });
  const r = computeOrphanAudioClipIds(metaList, vocab);
  const remainingBefore = Object.keys(ASTORE.clips).length;
  if (dryRun || !r.orphanClipIds.length) {
    return {
      ok: true,
      orphanClipIds: r.orphanClipIds,
      removedCount: 0,
      freedBytes: r.freedBytes,
      remainingCount: remainingBefore,
      dryRun: dryRun,
    };
  }
  try { await chrome.storage.local.remove(r.orphanClipIds.map(aclipDataKey)); } catch (_) {}
  for (const id of r.orphanClipIds) delete ASTORE.clips[id];
  await aPersist();
  return {
    ok: true,
    orphanClipIds: r.orphanClipIds,
    removedCount: r.orphanClipIds.length,
    freedBytes: r.freedBytes,
    remainingCount: Object.keys(ASTORE.clips).length,
    dryRun: false,
  };
}

// —— 1.6.9 Round19（分工A）：ADD_VOCAB_WITH_AUDIO 裸句听力卡 + BATCH_LOOKUP_WORDS 批量分片查词 ——
// 权威实现在 src/lib/export.js（ESM）。classic SW 无法 import ESM，沿用「委托 + 内嵌副本」先例：
// 已挂载 __JP_EXPORT_UTILS__（测试沙箱/诊断宿主）时委托权威实现，生产 SW 回落内嵌副本（对拍防漂移）。
function exportUtilsOf() {
  try {
    return (typeof globalThis !== 'undefined' && globalThis.__JP_EXPORT_UTILS__) || null;
  } catch (_) {
    return null;
  }
}

// —— 1.6.9 Round19 分片键值归一化家族（Round21 §4.1.2(4) 物理剥离内嵌副本）——
// 委托顺序：__JP_EXPORT_UTILS__（export.js 权威 ESM，测试对拍挂载）→ __JP_DICT_CORE__（dict-core
// classic 镜像，importScripts 必载）→ 形状兜底（不可达；dict-core 随 SW 顶部 importScripts 加载）。
function hashCode(str) {
  const DC = dictCoreOf();
  if (DC && typeof DC.hashCode === 'function') return DC.hashCode(str);
  const s = String(str == null ? '' : str);
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  }
  return h;
}

function defaultShardKeyOf(word) {
  const DC = dictCoreOf();
  if (DC && typeof DC.defaultShardKeyOf === 'function') return DC.defaultShardKeyOf(word);
  const cp = String(word || '').codePointAt(0);
  return Number.isFinite(cp) ? cp.toString(16).padStart(4, '0').slice(0, 2) : 'x00';
}

function normalizeAddVocabWithAudioPayload(rawPayload, nowMs) {
  const U = exportUtilsOf();
  if (U && typeof U.normalizeAddVocabWithAudioPayload === 'function') {
    return U.normalizeAddVocabWithAudioPayload(rawPayload, nowMs);
  }
  const DC = dictCoreOf();
  if (DC && typeof DC.normalizeAddVocabWithAudioPayload === 'function') {
    return DC.normalizeAddVocabWithAudioPayload(rawPayload, nowMs);
  }
  return { valid: false, error: 'DICT_CORE_UNAVAILABLE' };
}

function groupWordsByShardKey(words, shardKeyResolver, maxWords) {
  const U = exportUtilsOf();
  if (U && typeof U.groupWordsByShardKey === 'function') {
    return U.groupWordsByShardKey(words, shardKeyResolver, maxWords);
  }
  const DC = dictCoreOf();
  if (DC && typeof DC.groupWordsByShardKey === 'function') {
    return DC.groupWordsByShardKey(words, shardKeyResolver, maxWords);
  }
  return { uniqueWords: [], groups: {}, truncatedCount: 0, groupCount: 0 };
}

// 1.6.9：SW 侧分片路由（138 分片真实桶名：假名首字 / 'x'+charCode%64）
function resolveShardKeyForWord(word) {
  try {
    return extBucket(word);
  } catch (_) {
    return 'x00';
  }
}

// —— BATCH_LOOKUP_WORDS 批量查词内存缓存（LRU，跨请求复用，重复诊断零 I/O）——
const BATCH_LOOKUP_MAX_WORDS = 100;
const BATCH_LOOKUP_MEM_MAX = 600;
const BATCH_LOOKUP_MEM = new Map(); // word → 查词结果对象 | null（undefined = 未缓存）

function batchMemGet(word) {
  if (!BATCH_LOOKUP_MEM.has(word)) return undefined;
  const v = BATCH_LOOKUP_MEM.get(word);
  BATCH_LOOKUP_MEM.delete(word);
  BATCH_LOOKUP_MEM.set(word, v); // LRU touch
  return v;
}

function batchMemSet(word, entry) {
  BATCH_LOOKUP_MEM.set(word, entry);
  if (BATCH_LOOKUP_MEM.size > BATCH_LOOKUP_MEM_MAX) {
    const oldest = BATCH_LOOKUP_MEM.keys().next().value;
    BATCH_LOOKUP_MEM.delete(oldest);
  }
}

// 词典条目 → 冻结协议 §2.2 精简形态（word/reading/meaning/jlpt?/pos?/pitch?/audioClipId?）；未命中 → null；includeExamples 时附加 examples。
function batchEntryOf(entry, surface, includeExamples) {
  if (!entry || !Array.isArray(entry.s) || !entry.s.length) return null;
  const senses = sensesFromLocal(entry, 3);
  const first = senses[0];
  const meaning = (first && first.terms && first.terms[0]) || (first && first.terms && first.terms.join('；')) || '';
  if (!meaning) return null;
  const kana = (Array.isArray(entry.k) && entry.k[0]) || '';
  const out = {
    word: (Array.isArray(entry.w) && entry.w[0]) || surface,
    reading: kana,
    meaning: meaning,
  };
  const j = Number(entry.j) || 0;
  if (j >= 1 && j <= 5) out.jlpt = 'N' + j;
  if (entry.p) out.pos = String(entry.p);
  const pitch = pitchFor(surface, kana, '', '', entry.w);
  if (pitch) out.pitch = pitch;
  if (includeExamples && Array.isArray(entry.ex) && entry.ex.length) out.examples = entry.ex.slice(0, 3);
  return out;
}

// BATCH_LOOKUP_WORDS 主体（冻结协议二）：按分片桶预分组，同一分片单次批量请求最多读取 1 次；
// 先内存缓存（cacheHits），再核心词典（单次加载，不计分片读），最后分片组逐桶读扩展词典。
// 词典条目命中的词附带生词库 audioClipId（一次全量内存视图）。响应 { ok, results, stats }。
async function batchLookupWords(msg) {
  const t0 = Date.now();
  const rawWords = Array.isArray(msg && msg.words) ? msg.words : [];
  const includeExamples = !!(msg && msg.includeExamples);
  const grouped = groupWordsByShardKey(rawWords, resolveShardKeyForWord, BATCH_LOOKUP_MAX_WORDS);
  const results = {};
  let cacheHits = 0;
  const pending = [];
  for (const w of grouped.uniqueWords) {
    const cached = batchMemGet(w);
    if (cached !== undefined) {
      cacheHits++;
      results[w] = cached;
    } else {
      pending.push(w);
    }
  }
  let shardReads = 0;
  if (pending.length) {
    // 生词库 audioClipId 绑定映射（一次内存视图；失败静默 → 不带 audioClipId）
    let audioByWord = null;
    try {
      const vocabList = await getVocab();
      audioByWord = {};
      for (const x of vocabList) {
        const k = x && x.word != null ? String(x.word).trim() : '';
        if (k && x.audioClipId && !(k in audioByWord)) audioByWord[k] = x.audioClipId;
      }
    } catch (_) {
      audioByWord = null;
    }
    // ① 核心词典：单次批量请求只加载 1 次（不计分片读）
    let coreMap = null;
    try {
      coreMap = await loadLocalDict();
    } catch (_) {
      coreMap = null;
    }
    const coreHitOf = {};
    const remaining = [];
    for (const w of pending) {
      let entry = null;
      if (coreMap) {
        const f = localDictLookupInflected(w, coreMap);
        if (f && f.entry && Array.isArray(f.entry.s) && f.entry.s.length) entry = f.entry;
      }
      if (entry) coreHitOf[w] = entry;
      else remaining.push(w);
    }
    // ② 扩展词典唤醒（分片模式返回壳 Map 不强制全量加载；整包模式一次读全量文件）
    let extShell = null;
    try {
      extShell = await loadExtDict();
    } catch (_) {
      extShell = null;
    }
    const sharded = !!(extShell && extShell.__jpSharded);
    const remainingSet = new Set(remaining);
    // ③ 分片组遍历：同一分片合并为 1 次读取（内存已驻留的桶零磁盘读，不计数）
    for (const shardKey of Object.keys(grouped.groups)) {
      const shardWords = grouped.groups[shardKey].filter(function (w) { return remainingSet.has(w); });
      if (!shardWords.length) continue;
      let shardMap = null;
      if (!sharded) {
        shardMap = extShell; // 整包模式：全量 Map 已就绪
      } else if (EXT_SHARDS.has(shardKey)) {
        shardMap = EXT_SHARDS.get(shardKey); // 内存驻留：零磁盘读
      } else {
        await loadExtShard(shardKey); // 磁盘/缓存读取（含 IndexedDB 回源）；同请求内每桶至多 1 次
        shardReads++;
        shardMap = EXT_SHARDS.get(shardKey) || null;
      }
      for (const w of shardWords) {
        let entry = null;
        if (shardMap) {
          const f = localDictLookupInflected(w, shardMap);
          if (f && f.entry && Array.isArray(f.entry.s) && f.entry.s.length) entry = f.entry;
        }
        finishBatchResult(results, w, entry, includeExamples, audioByWord);
      }
    }
    // ④ 核心词典命中的词统一收尾
    for (const w of Object.keys(coreHitOf)) {
      finishBatchResult(results, w, coreHitOf[w], includeExamples, audioByWord);
    }
  }
  let hitCount = 0;
  for (const w of grouped.uniqueWords) {
    if (results[w]) hitCount++;
  }
  return {
    ok: true,
    results: results,
    stats: {
      requestedCount: rawWords.length,
      uniqueCount: grouped.uniqueWords.length,
      hitCount: hitCount,
      cacheHits: cacheHits,
      shardReads: shardReads,
      durationMs: Math.max(1, Date.now() - t0),
    },
  };
}

// 批量结果单词条收尾：精简形态组装 + audioClipId 绑定 + 内存缓存播种（内部辅助，非端点）
function finishBatchResult(results, word, entry, includeExamples, audioByWord) {
  const out = batchEntryOf(entry, word, includeExamples);
  if (out && audioByWord && audioByWord[word]) out.audioClipId = audioByWord[word];
  batchMemSet(word, out);
  results[word] = out;
}

// ===================== v1.7.0/1.7.1 Round20/21（分工A）：BATCH_SAVE_WORDS 批量事务入库 =====================
// 冻结契约 §2.1/§2.2/§2.3(1)/§2.4：单次 withVocabLock 事务内 16 桶批量归并落盘（上限 50 词），摘要写
// jpBatchSaveLastSummary。Round21 勘误口径：① 契约桶键 jpVocab_b0~b15 十进制 b 前缀（物理桶键
// jpVocab_b0~bf 十六进制命名不变，存量数据零迁移）；
// ② summary 固定 8 字段（不再携带 source）；③ requestedCount 恒等于原始 words.length（非数组为 0）。
// 权威实现在 src/lib/dict-core.js（importScripts 必载）；SW 仅保留轻量级委托代理（对拍防漂移）。

const BATCH_SAVE_MAX_WORDS = 50; // §2.1 冻结常量（dict-core 权威值镜像）
const BATCH_SAVE_SUMMARY_KEY = 'jpBatchSaveLastSummary'; // §2.2 冻结存储键

// —— 委托代理（dict-core 唯一运行实现；形状兜底仅在 dict-core 加载失败时触达）——

function computeVocabBucketKey(word, bucketCount) {
  const DC = dictCoreOf();
  if (DC && typeof DC.computeVocabBucketKey === 'function') return DC.computeVocabBucketKey(word, bucketCount);
  return 'jpVocab_b0';
}

function normalizeBatchSaveWordsPayload(rawPayload, maxCount) {
  const DC = dictCoreOf();
  if (DC && typeof DC.normalizeBatchSaveWordsPayload === 'function') return DC.normalizeBatchSaveWordsPayload(rawPayload, maxCount);
  return { valid: false, source: 'sidepanel-radar', defaultTags: [], items: [], droppedCount: 0, truncated: false };
}

function mergeVocabEntriesIntoBuckets(existingBucketsMap, normalizedItems, nowTs) {
  const DC = dictCoreOf();
  if (DC && typeof DC.mergeVocabEntriesIntoBuckets === 'function') return DC.mergeVocabEntriesIntoBuckets(existingBucketsMap, normalizedItems, nowTs);
  return { updatedBuckets: {}, touchedBuckets: [], addedCount: 0, updatedCount: 0 };
}

function buildBatchSaveSummary(result, startTimeMs, source) {
  const DC = dictCoreOf();
  if (DC && typeof DC.buildBatchSaveSummary === 'function') return DC.buildBatchSaveSummary(result, startTimeMs, source);
  return { ok: true, requestedCount: 0, acceptedCount: 0, addedCount: 0, updatedCount: 0, touchedBuckets: [], elapsedMs: 0, timestamp: Date.now() };
}

// ===================== v1.7.2 Round22（分工A）：SW 分片与批量事务性能遥测（冻结契约 §2.2/§2.3(2)/§4.1(3)） =====================
// 轻量内存滑窗 _swPerfState：分片加载耗时（loadExtShard 终态）、查询缓存命中/未命中（cacheGet）、
// 批量入库耗时（BATCH_SAVE_WORDS 成功终态）；样本上限 50，持久化至 jpSwPerfTelemetryLog（§2.2
// 五键冻结结构）并冷启动回灌；高频命中/未命中计数走 1.5s 防抖落盘，样本类低频写入即时落盘。

const SW_PERF_MAX_SAMPLES = 50; // §2.1 冻结常量镜像（dict-core 权威值）
const SW_PERF_TELEMETRY_KEY = 'jpSwPerfTelemetryLog'; // §2.2 冻结存储键
const SW_PERF_VERSION_FALLBACK = '2.0.0'; // 端点 version 兜底（dict-core DICT_CORE_VERSION 不可得时；v2.0.0 同步升版）
const SW_PHYSICAL_LINES_BASELINE = 6424; // 运行期源码不可得（沙箱/离线诊断）时的默认基线标记（Round30 v1.8.0 实测回填）
const _swPerfState = { shardLoadSamplesMs: [], batchSaveSamplesMs: [], cacheHits: 0, cacheMisses: 0, updatedAt: 0 };
let _swPerfPersistTimer = null;

function swPerfCleanSamples(list) {
  const src = Array.isArray(list) ? list : [];
  const out = [];
  for (let i = 0; i < src.length; i++) {
    const v = src[i];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out.push(v);
  }
  return out.length > SW_PERF_MAX_SAMPLES ? out.slice(out.length - SW_PERF_MAX_SAMPLES) : out;
}

function swPerfPersistNow() {
  _swPerfState.updatedAt = Date.now();
  try {
    const snapshot = {
      shardLoadSamplesMs: _swPerfState.shardLoadSamplesMs.slice(),
      batchSaveSamplesMs: _swPerfState.batchSaveSamplesMs.slice(),
      cacheHits: _swPerfState.cacheHits,
      cacheMisses: _swPerfState.cacheMisses,
      updatedAt: _swPerfState.updatedAt,
    };
    const p = chrome.storage.local.set({ [SW_PERF_TELEMETRY_KEY]: snapshot });
    if (p && typeof p.catch === 'function') p.catch(function () {});
  } catch (_) {}
}

function swPerfPersistDebounced() {
  if (_swPerfPersistTimer) return;
  _swPerfPersistTimer = setTimeout(function () {
    _swPerfPersistTimer = null;
    swPerfPersistNow();
  }, 1500);
  if (typeof _swPerfPersistTimer.unref === 'function') _swPerfPersistTimer.unref();
}

// 样本入滑窗（有限非负校验 + 尾部 50 条收敛 + 即时落盘）；ms 非法输入静默忽略
function swPerfRecordSample(kind, ms) {
  try {
    const n = Number(ms);
    if (!Number.isFinite(n) || n < 0) return;
    const arr = _swPerfState[kind];
    arr.push(n);
    if (arr.length > SW_PERF_MAX_SAMPLES) _swPerfState[kind] = arr.slice(-SW_PERF_MAX_SAMPLES);
    swPerfPersistNow();
  } catch (_) {}
}

function swPerfRecordCacheHit() { try { _swPerfState.cacheHits++; swPerfPersistDebounced(); } catch (_) {} }
function swPerfRecordCacheMiss() { try { _swPerfState.cacheMisses++; swPerfPersistDebounced(); } catch (_) {} }

// SW 冷启动回灌（storage 不可得 / 键缺失时静默保持零状态）
(async function () {
  try {
    const got = await chrome.storage.local.get(SW_PERF_TELEMETRY_KEY);
    const log = got && got[SW_PERF_TELEMETRY_KEY];
    if (log && typeof log === 'object' && !Array.isArray(log)) {
      _swPerfState.shardLoadSamplesMs = swPerfCleanSamples(log.shardLoadSamplesMs);
      _swPerfState.batchSaveSamplesMs = swPerfCleanSamples(log.batchSaveSamplesMs);
      const h = Number(log.cacheHits);
      const m = Number(log.cacheMisses);
      _swPerfState.cacheHits = Number.isFinite(h) && h >= 0 ? Math.floor(h) : 0;
      _swPerfState.cacheMisses = Number.isFinite(m) && m >= 0 ? Math.floor(m) : 0;
      _swPerfState.updatedAt = Number(log.updatedAt) || 0;
    }
  } catch (_) {}
})();

// —— §2.4 新增两函数三层委托代理（dict-core 权威 → __JP_EXPORT_UTILS__ → 形状兜底）——

function computeSwPerfTelemetrySummary(rawLog) {
  const DC = dictCoreOf();
  if (DC && typeof DC.computeSwPerfTelemetrySummary === 'function') return DC.computeSwPerfTelemetrySummary(rawLog);
  const EU = (typeof globalThis !== 'undefined' && globalThis.__JP_EXPORT_UTILS__) || null;
  if (EU && typeof EU.computeSwPerfTelemetrySummary === 'function') return EU.computeSwPerfTelemetrySummary(rawLog);
  const src = rawLog && typeof rawLog === 'object' && !Array.isArray(rawLog) ? rawLog : {};
  return {
    shardSampleCount: Array.isArray(src.shardLoadSamplesMs) ? src.shardLoadSamplesMs.length : 0,
    batchSampleCount: Array.isArray(src.batchSaveSamplesMs) ? src.batchSaveSamplesMs.length : 0,
    avgShardLoadMs: 0, p95BatchSaveMs: 0, cacheHits: 0, cacheMisses: 0, cacheHitRate: 0,
  };
}

function validateReleaseSnapshotArtifacts(snapshotMeta) {
  const DC = dictCoreOf();
  if (DC && typeof DC.validateReleaseSnapshotArtifacts === 'function') return DC.validateReleaseSnapshotArtifacts(snapshotMeta);
  const EU = (typeof globalThis !== 'undefined' && globalThis.__JP_EXPORT_UTILS__) || null;
  if (EU && typeof EU.validateReleaseSnapshotArtifacts === 'function') return EU.validateReleaseSnapshotArtifacts(snapshotMeta);
  return { ok: false, versionMatched: false, zipValid: false, tarValid: false, errors: ['DICT_CORE_UNAVAILABLE'] };
}

// —— §2.3(2) GET_SW_PERF_METRICS 端点主体（8 键逐字冻结响应）——
// reset:true 清空滑窗；swPhysicalLines 优先实测（wc -l 口径），不可得回退基线标记，钳制 ≤7000。
async function resolveSwPhysicalLines() {
  const src = await swSelfSourceText();
  if (src) {
    const nl = (src.match(/\n/g) || []).length;
    const lines = /\n$/.test(src) ? nl : nl + 1;
    if (lines > 0) return lines;
  }
  return SW_PHYSICAL_LINES_BASELINE;
}

async function getSwPerfMetrics(msg) {
  if (msg && msg.reset === true) {
    _swPerfState.shardLoadSamplesMs = [];
    _swPerfState.batchSaveSamplesMs = [];
    _swPerfState.cacheHits = 0;
    _swPerfState.cacheMisses = 0;
    swPerfPersistNow();
  }
  const DC = dictCoreOf();
  const summary = computeSwPerfTelemetrySummary(_swPerfState);
  const swPhysicalLines = await resolveSwPhysicalLines();
  return {
    ok: true,
    version: (DC && (DC.DICT_CORE_VERSION || DC.version)) || SW_PERF_VERSION_FALLBACK,
    shardSampleCount: summary.shardSampleCount,
    avgShardLoadMs: summary.avgShardLoadMs,
    p95BatchSaveMs: summary.p95BatchSaveMs,
    cacheHitRate: summary.cacheHitRate,
    swPhysicalLines: Math.min(swPhysicalLines, 7000),
    timestamp: Date.now(),
  };
}

// —— Round21 §2.3(1)：VERIFY_SW_DECOUPLING_STATE 端点（Options 解耦诊断消费）——
// 响应载荷逐字冻结（7 键）：{ ok, dictCoreLoaded, delegatedFunctions(8), missingFunctions,
// bucketMappingSample{contractKey, legacyKey, roundTripOk}, version, auditedAt }。
function swSelfSourceText() {
  return (async function () {
    try {
      const res = await fetch(chrome.runtime.getURL('src/background/service-worker.js'));
      if (res && res.ok && typeof res.text === 'function') return await res.text();
    } catch (_) {}
    return '';
  })();
}

// 解耦健康度审计（dict-core auditSwDecouplingHealth 委托；沙箱无 fetch → swLineCount 0 放行）
async function auditSwDecouplingForEndpoint() {
  const DC = dictCoreOf();
  const srcText = await swSelfSourceText();
  return (DC && typeof DC.auditSwDecouplingHealth === 'function')
    ? DC.auditSwDecouplingHealth({
      swSourceText: srcText,
      dictCoreObj: DC,
      maxAllowedLines: DC.SW_MAX_ALLOWED_PHYSICAL_LINES || 7000,
    })
    : { ok: false, swLineCount: 0, maxAllowedLines: 7000, lineBudgetPassed: false, dictCoreLoaded: false, delegatedFunctions: [], missingFunctions: [], hasLegacyInlineBodies: false };
}

async function verifySwDecouplingState(msg, audit) {
  const DC = dictCoreOf();
  const a = audit || (await auditSwDecouplingForEndpoint());
  const hasNorm = DC && typeof DC.normalizeVocabBucketKeyFormat === 'function';
  const contractKey = hasNorm ? DC.normalizeVocabBucketKeyFormat('jpVocab_0', 'contract') : 'jpVocab_b0';
  const legacyKey = hasNorm ? DC.normalizeVocabBucketKeyFormat('jpVocab_b0', 'legacy') : 'jpVocab_0';
  return {
    ok: !!a.dictCoreLoaded && a.missingFunctions.length === 0,
    dictCoreLoaded: !!a.dictCoreLoaded,
    delegatedFunctions: a.delegatedFunctions,
    missingFunctions: a.missingFunctions,
    bucketMappingSample: {
      contractKey: contractKey,
      legacyKey: legacyKey,
      roundTripOk: contractKey === 'jpVocab_b0' && legacyKey === 'jpVocab_0',
    },
    version: (DC && DC.version) || '1.7.1',
    auditedAt: Date.now(),
  };
}

// —— BATCH_SAVE_WORDS 主体：单事务 16 桶批量归并落盘（冻结协议 §2.3(1)）——
// 流程：normalize（清洗/去重/截断）→ 生词锁内构建既有桶契约视图 → mergeVocabEntriesIntoBuckets
// 内存归并 → 合并结果回灌引擎统一视图（既有词原位替换保序 / 新词 unshift 队首）→ vCommit 单次
// 批量 set（受影响物理桶 + meta + 沙箱镜像）→ jpBatchSaveLastSummary 落盘 → 契约响应。
async function batchSaveWords(msg) {
  const t0 = Date.now();
  const requestedCount = Array.isArray(msg && msg.words) ? msg.words.length : 0;
  const norm = normalizeBatchSaveWordsPayload(msg, BATCH_SAVE_MAX_WORDS);
  if (!norm || !norm.valid || !norm.items.length) {
    return {
      ok: false, error: 'INVALID_BATCH_WORDS', requestedCount: requestedCount,
      acceptedCount: 0, addedCount: 0, updatedCount: 0, touchedBuckets: [], elapsedMs: 0,
    };
  }
  return withVocabLock(async function () {
    const list = await getVocab();
    // 归一词 → live 词条索引（首见优先，与 upsertWord/importWords 合并口径一致）
    const idx = new Map();
    for (const x of list) {
      const k = normalizeWord(x && x.word);
      if (k && !idx.has(k)) idx.set(k, x);
    }
    // 既有词条按归一词重分桶进契约键空间（批量词条已归一，命中口径与 idx 完全一致）
    const existing = {};
    for (const kv of idx) {
      const ck = computeVocabBucketKey(kv[0]);
      if (!existing[ck]) existing[ck] = {};
      existing[ck][kv[0]] = kv[1];
    }
    const merged = mergeVocabEntriesIntoBuckets(existing, norm.items, Date.now());
    // 合并结果回灌引擎（既有词原位替换克隆保 id/保序；新词逆序 unshift = 首词位于队首）
    const changed = [];
    const freshEntries = [];
    for (const item of norm.items) {
      const k = normalizeWord(item.word);
      if (!k) continue;
      const ck = computeVocabBucketKey(k);
      const bucketOut = merged.updatedBuckets[ck];
      const entry = bucketOut ? bucketOut[k] : null;
      if (!entry) continue;
      const prev = idx.get(k);
      if (prev) {
        const ix = list.indexOf(prev);
        if (ix >= 0) list[ix] = entry;
        changed.push(entry);
      } else {
        freshEntries.push(entry);
      }
    }
    for (let i = freshEntries.length - 1; i >= 0; i--) {
      list.unshift(freshEntries[i]);
      changed.push(freshEntries[i]);
    }
    if (changed.length) await vCommit(changed);
    const summary = buildBatchSaveSummary({
      requestedCount: requestedCount,
      acceptedCount: norm.items.length,
      addedCount: merged.addedCount,
      updatedCount: merged.updatedCount,
      touchedBuckets: merged.touchedBuckets,
    }, t0, norm.source);
    try { await chrome.storage.local.set({ [BATCH_SAVE_SUMMARY_KEY]: summary }); } catch (_) {}
    swPerfRecordSample('batchSaveSamplesMs', Math.max(0, Date.now() - t0)); // Round22：批量入库耗时入滑窗
    return {
      ok: true,
      requestedCount: requestedCount,
      acceptedCount: norm.items.length,
      addedCount: merged.addedCount,
      updatedCount: merged.updatedCount,
      touchedBuckets: merged.touchedBuckets,
      elapsedMs: Math.max(0, Date.now() - t0),
      timestamp: summary.timestamp, // §2.1(3) 勘误口径：顶层挂载 8 字段标准计数 + summary 快照
      summary: summary,
    };
  });
}

// —— WebDAV 207 Multi-Status 错误体诊断（remoteDetail 附加字段；error 原串不变）：权威实现 dict-core parseWebDavMultistatusXml ——
function parseWebDavMultistatusXml(xmlText) {
  const DC = dictCoreOf();
  if (DC && typeof DC.parseWebDavMultistatusXml === 'function') return DC.parseWebDavMultistatusXml(xmlText);
  return { ok: false, error: 'DICT_CORE_UNAVAILABLE', responseCount: 0, responses: [] };
}

// 读取失败响应体（multistatus XML）→ 可读 remoteDetail 摘要（前 5 条 href/status；非 XML → 空串）
async function webdavMultistatusDetail(res) {
  try {
    if (!res || typeof res.text !== 'function') return '';
    const text = await res.text();
    const ms = parseWebDavMultistatusXml(text);
    if (!ms || !ms.ok || !ms.responseCount) return '';
    return ms.responses
      .slice(0, 5)
      .map(function (r) { return (r.href || '(无 href)') + (r.status ? ' → ' + r.status : ''); })
      .join('；')
      .slice(0, 300);
  } catch (_) {
    return '';
  }
}


// —— 1.6.9 Round19（分工A 任务A3.1）：ADD_VOCAB_WITH_AUDIO 裸句听力卡入库 ——

// WAV 切片 dataUrl 上限（~2.2MB 二进制 ≈ 16kHz/16-bit/mono 约 70 秒）。
// 与 SAVE_AUDIO_CLIP 的 ACLIP_MAX_CHARS（160000）相互独立：录音切片（opus ~40KB）维持原配额，
// 裸句听力卡（16kHz WAV）按冻结协议放宽（normalize 层 10MB 硬顶，存储层本上限兜底）。
const ACLIP_WAV_MAX_CHARS = 3 * 1024 * 1024;

// 音频切片入库（复用 AudioClipStore 索引/淘汰/持久化基础设施；数据键与 SAVE_AUDIO_CLIP 同桶同形态，
// GET_AUDIO_CLIP / LIST_AUDIO_CLIPS / GC_ORPHAN_AUDIO_CLIPS 天然兼容）。与 saveAudioClip 区别：
// Base64 直入、上限放宽至 WAV 切片域、不自动绑词（绑词由 addVocabWithAudio 词条写回一步完成）。
async function saveAudioClipRecord(audioClipId, record) {
  const rec = record && typeof record === 'object' ? record : {};
  const dataBase64 = String(rec.dataBase64 || '');
  if (!dataBase64) return { ok: false, error: 'INVALID_AUDIO' };
  await aLoad();
  const now = Date.now();
  const clipId = validClipId(audioClipId) || genClipId();
  const mime = String(rec.mimeType || 'audio/wav').slice(0, 80);
  const dataUrl = 'data:' + mime + ';base64,' + dataBase64;
  if (dataUrl.length > ACLIP_WAV_MAX_CHARS) return { ok: false, error: 'AUDIO_TOO_LARGE' };
  const prev = ASTORE.clips[clipId] || null;
  ASTORE.clips[clipId] = {
    clipId: clipId,
    word: rec.word != null ? normalizeWord(String(rec.word)) : (prev && prev.word) || null,
    mime: mime,
    durationMs: Number.isFinite(Number(rec.durationMs)) ? Math.max(0, Math.round(Number(rec.durationMs))) : 0,
    byteLength: dataUrl.length,
    sourceType: String(rec.sourceType || 'ab-loop').slice(0, 16),
    videoTime: Number.isFinite(Number(rec.videoTime)) ? Number(rec.videoTime) : null,
    starred: false,
    sentence: rec.sentence != null ? String(rec.sentence).slice(0, 1500) : null,
    sourceUrl: rec.sourceUrl != null ? safeHttpUrl(rec.sourceUrl) || null : null,
    sourceTitle: rec.sourceTitle != null ? String(rec.sourceTitle).slice(0, 300) : null,
    sizeBytes: dataUrl.length,
    createdAt: prev && prev.createdAt ? prev.createdAt : (Number(rec.createdAt) > 0 ? Math.round(Number(rec.createdAt)) : now),
    lastAccessedAt: now,
  };
  const evictedIds = await aEvictIfNeeded();
  try {
    await chrome.storage.local.set({
      [aclipDataKey(clipId)]: dataUrl,
      [ACLIP_META_KEY]: { version: 1, clips: ASTORE.clips },
    });
  } catch (e) {
    return { ok: false, error: String((e && e.message) || 'audio storage failed') };
  }
  const clip = ASTORE.clips[clipId];
  return { ok: true, clipId: clipId, clip: clip ? clipMetaOf(clip) : null, evictedIds: evictedIds };
}

// ADD_VOCAB_WITH_AUDIO 主体（冻结协议一）：载荷归一 → 音频切片入库 → 16 桶词条新建/合并。
// 合并语义（同 word 归一命中既有词条）：保留既有 FSRS 复习进度（s/d/reviews/lapses/graduated）与
// bestShadowingScore，更新 audioClipId/hasNativeAudio/contextSentence，并集合并 tags，刷新 updatedAt。
async function addVocabWithAudio(msg) {
  const norm = normalizeAddVocabWithAudioPayload(msg, Date.now());
  if (!norm || !norm.valid) {
    return { ok: false, error: (norm && norm.error) || 'INVALID_WORD_OR_AUDIO' };
  }
  const e = norm.normalizedEntry;
  const rawEntry = (msg && msg.entry && typeof msg.entry === 'object') ? msg.entry : {};
  const srcUrl = safeHttpUrl(rawEntry.sourceUrl || rawEntry.url || (msg && msg.sourceUrl) || '');
  const srcVideoTime = validVocabT(rawEntry.videoTime != null ? rawEntry.videoTime : (rawEntry.t != null ? rawEntry.t : (msg && msg.videoTime)));
  const srcPitch = String(rawEntry.pitch || '').trim().slice(0, 40);
  const srcJlpt = /^N[1-5]$/i.test(String(rawEntry.jlpt || rawEntry.JLPT || '').trim()) ? String(rawEntry.jlpt || rawEntry.JLPT).trim().toUpperCase() : '';
  // ① 音频切片入库（幂等：同 clipId 覆盖更新，createdAt 沿用既有）
  const saved = await saveAudioClipRecord(norm.audioClipId, {
    dataBase64: norm.cleanBase64,
    mimeType: norm.audioMimeType,
    word: e.word,
    durationMs: e.audioDurationMs,
    sentence: e.contextSentence,
    sourceTitle: e.sourceTitle,
    sourceUrl: srcUrl,
    sourceType: e.sourceType || 'ab-loop',
    videoTime: srcVideoTime,
    createdAt: e.addedAt,
  });
  if (!saved || !saved.ok) {
    return { ok: false, error: (saved && saved.error) || 'AUDIO_STORE_FAILED' };
  }
  // ② 词条 16 桶写回（新建 or 合并；整读改写包生词本锁）
  const outcome = await withVocabLock(async function () {
    const list = await getVocab();
    const key = normalizeWord(e.word);
    const existing = key
      ? list.find(function (x) { return x && normalizeWord(x.word) === key; })
      : null;
    const now = Date.now();
    if (existing) {
      existing.savedCount = (existing.savedCount || 1) + 1;
      existing.updatedAt = now;
      existing.audioClipId = saved.clipId;
      existing.hasNativeAudio = true;
      existing.audioMeta = sanitizeAudioMeta({ durationMs: e.audioDurationMs, mime: norm.audioMimeType, sourceType: e.sourceType || 'ab-loop', videoTime: srcVideoTime });
      if (!existing.kana && e.reading) existing.kana = e.reading.slice(0, 120);
      if (!existing.meaning && e.meaning) existing.meaning = e.meaning.slice(0, 1000);
      if (!existing.pitch && srcPitch) existing.pitch = srcPitch;
      if (!existing.jlpt && srcJlpt) existing.jlpt = srcJlpt;
      if (srcUrl) existing.url = srcUrl;
      if (srcVideoTime != null) existing.t = srcVideoTime;
      if (e.contextSentence) {
        const bag = [e.contextSentence, existing.sentence].concat(existing.sentences || []).filter(Boolean);
        existing.sentences = bag.filter(function (s, i) { return bag.indexOf(s) === i; }).slice(0, 5);
        existing.sentence = e.contextSentence.slice(0, 1500);
      }
      if (e.sourceTitle && !existing.title) existing.title = e.sourceTitle.slice(0, 300);
      existing.tags = normalizeTags([].concat(Array.isArray(existing.tags) ? existing.tags : [], e.tags));
      await vCommit([existing]);
      return { item: existing, created: false };
    }
    const item = buildVocabItem({
      word: e.word,
      kana: e.reading,
      meaning: e.meaning,
      pitch: srcPitch,
      jlpt: srcJlpt,
      sentence: e.contextSentence,
      title: e.sourceTitle,
      url: srcUrl,
      t: srcVideoTime,
      sourceType: e.sourceType,
      tags: e.tags,
      createdAt: e.addedAt,
    }, now);
    item.audioClipId = saved.clipId;
    item.hasNativeAudio = true;
    item.audioMeta = sanitizeAudioMeta({ durationMs: e.audioDurationMs, mime: norm.audioMimeType, sourceType: e.sourceType || 'ab-loop', videoTime: srcVideoTime });
    list.unshift(item);
    await vCommit([item]);
    return { item: item, created: true };
  });
  const it = outcome.item;
  return {
    ok: true,
    created: outcome.created,
    updated: !outcome.created,
    bucketKey: vBucketKeyOf(vBucketIdx(it.word)),
    audioClipId: saved.clipId,
    item: {
      word: it.word,
      reading: it.kana || '',
      meaning: it.meaning || '',
      contextSentence: it.sentence || '',
      audioClipId: saved.clipId,
      hasNativeAudio: true,
      sourceType: e.sourceType,
      tags: Array.isArray(it.tags) ? it.tags : [],
      addedAt: Number(it.createdAt) || e.addedAt,
      updatedAt: Number(it.updatedAt) || e.updatedAt,
    },
  };
}

// 1.6.4 跨端增量同步配置键（WebDAV / 增量快照；options 卡片写入，SW 读取）
const SYNC_CFG_KEY = 'jpSyncConfig';
const SYNC_STRATEGIES = ['lww', 'local-first', 'remote-first'];

// 收集词表引用到的原声切片（SYNC_EXPORT_DELTA / WebDAV push 含音频时用）
async function collectAudioClipsFor(items) {
  const ids = [];
  const seen = new Set();
  for (const x of Array.isArray(items) ? items : []) {
    const id = x && x.audioClipId;
    if (id && !seen.has(id)) { seen.add(id); ids.push(id); }
  }
  if (!ids.length) return {};
  await aLoad();
  let data = {};
  try { data = await chrome.storage.local.get(ids.map(aclipDataKey)); } catch (_) {}
  const out = {};
  for (const id of ids) {
    const du = data[aclipDataKey(id)];
    if (typeof du === 'string') out[id] = { dataUrl: du, meta: ASTORE.clips[id] || null };
  }
  return out;
}

// —— 1.6.4~1.6.6 增量同步纯函数家族（Round21 §4.1.2(4) 物理剥离内嵌副本）——
// 权威实现与冻结协议见 src/lib/export.js（ESM，供 options/侧栏/Node 测试直接 import）；
// classic 镜像运行实现收拢至 src/lib/dict-core.js（importScripts 必载），测试跑同一组向量防漂移。
function syncTouchOf(x) {
  const DC = dictCoreOf();
  if (DC && typeof DC.syncTouchOf === 'function') return DC.syncTouchOf(x);
  return (Number.isFinite(Number(x && x.updatedAt)) && Number(x.updatedAt)) ||
    (Number.isFinite(Number(x && x.createdAt)) && Number(x.createdAt)) || 0;
}

function buildSyncDeltaPayload(vocabList, tombstones, options) {
  const DC = dictCoreOf();
  if (DC && typeof DC.buildSyncDeltaPayload === 'function') return DC.buildSyncDeltaPayload(vocabList, tombstones, options);
  return { schemaVersion: '1.6.4', exportedAt: Date.now(), since: 0, items: [], tombstones: [] };
}

function syncUnionTags(a, b) {
  const DC = dictCoreOf();
  if (DC && typeof DC.syncUnionTags === 'function') return DC.syncUnionTags(a, b);
  const out = [];
  const src = [].concat(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []);
  for (const t of src) {
    const s = String(t == null ? '' : t).trim();
    if (s && out.indexOf(s) < 0 && out.length < 10) out.push(s);
  }
  return out;
}

function syncRichnessOf(x) {
  const DC = dictCoreOf();
  if (DC && typeof DC.syncRichnessOf === 'function') return DC.syncRichnessOf(x);
  let n = 0;
  const fields = ['meaning', 'kana', 'reading', 'sentence', 'sentenceTrans', 'note', 'jlpt', 'pos'];
  for (const k of fields) if (x && x[k]) n++;
  if (x && Array.isArray(x.senses)) n += Math.min(x.senses.length, 4);
  if (x && Array.isArray(x.tags)) n += Math.min(x.tags.length, 5);
  return n;
}

// 1.6.6 字段级三方合并（主字段 updatedAt 新者胜 / tags 并集 / notes 拼接 / audioClipId 保活）
function mergeVocabFieldLevel(localItem, remoteItem) {
  const DC = dictCoreOf();
  if (DC && typeof DC.mergeVocabFieldLevel === 'function') return DC.mergeVocabFieldLevel(localItem, remoteItem);
  return { mergedItem: null, fieldMerged: false, mergedFields: [] };
}

// LWW 增量合并（权威实现 src/lib/export.js；Round21 收拢至 dict-core，本处为轻量级委托代理）。
// strategy: 'lww' | 'local-first' | 'remote-first'；墓碑防复活 / 复活压制 / 字段级三方合并
// 语义详见 dict-core.js 同名实现（逐字对拍防漂移）。
function mergeVocabDelta(localItems, localTombstones, remotePayload, strategy, options) {
  const DC = dictCoreOf();
  if (DC && typeof DC.mergeVocabDelta === 'function') return DC.mergeVocabDelta(localItems, localTombstones, remotePayload, strategy, options);
  return {
    mergedItems: [], mergedTombstones: [], addedItems: [], updatedItems: [],
    dirtyItems: [], dirtyWords: [], deletedIds: [],
    stats: { added: 0, updated: 0, deleted: 0, keptLocal: 0, total: 0 },
    fieldMergedCount: 0, fieldMergeDetails: [],
  };
}

// SYNC_MERGE_DELTA / WebDAV pull 共用合并执行器：mergeVocabDelta 纯函数算出合并结果后，
// 仅对 dirty 词命中分桶 + 被删词条分桶做增量落盘（touchedBuckets 即实际写入的桶键）。
// 新增词条 dirtyItems 以 updatedAt 升序交给 vCommit 分配 seq（恢复后 desc 排布=最新在队首）。
// 1.6.7 Round17（契约1）：opts.snapshotTrigger 存在（WebDAV 同步链路）时，合并写入【前】先落
// jpSyncPreMergeSnapshot 16 桶轻量快照，合并后回填 fieldMergeDetails（SYNC_MERGE_DELTA 手动导入不走快照）。
async function applySyncMerge(payload, strategy, opts) {
  return await withVocabLock(async function () {
    const list = await getVocab();
    const localCopy = vCloneList(list);
    // 1.6.7：同步合并写入前自动保存快照（失败静默，不阻断同步主链路）
    let preSnap = null;
    if (opts && opts.snapshotTrigger) {
      preSnap = await persistSyncPreMergeSnapshot(localCopy, {
        timestamp: (opts && opts.snapshotTimestamp) || Date.now(),
        trigger: opts.snapshotTrigger === 'alarm' || opts.snapshotTrigger === 'startup' ? 'scheduled' : 'manual',
        remoteEtag: Number(opts && opts.remoteEtag) || 0,
      });
    }
    const r = mergeVocabDelta(localCopy, VENGINE.tombstones || [], payload, strategy);
    VENGINE.tombstones = Array.isArray(r.mergedTombstones) ? r.mergedTombstones : VENGINE.tombstones;
    // ① 新增：内存视图按 desc 队首前插
    const addedDesc = Array.isArray(r.addedItems) ? r.addedItems : [];
    for (const it of addedDesc) list.unshift(it);
    // ② 更新：按 id 原位替换引用（vCommit 只写桶，内存视图由这里维护）
    for (const it of Array.isArray(r.updatedItems) ? r.updatedItems : []) {
      const ix = list.findIndex(function (x) { return x && x.id === it.id; });
      if (ix >= 0) list[ix] = it;
    }
    const dirtyForSeq = Array.isArray(r.dirtyItems) ? r.dirtyItems : [];
    const deletedIds = Array.isArray(r.deletedIds) ? r.deletedIds : [];
    const touched = new Set();
    for (const it of dirtyForSeq) touched.add(vBucketKeyOf(vBucketIdx(it.word)));
    const hadBuckets = !!VENGINE.buckets;
    if (hadBuckets) {
      for (const id of deletedIds) {
        for (let i = 0; i < VBUCKETS; i++) {
          if (VENGINE.buckets[i].has(id)) { touched.add(vBucketKeyOf(i)); break; }
        }
      }
    }
    if (dirtyForSeq.length || deletedIds.length) {
      await vCommit(dirtyForSeq, deletedIds);
    } else {
      await vFlushMirrorNow(); // 无词条变更也可能合入新墓碑：立即落 meta + 镜像
    }
    if (!hadBuckets) for (let i = 0; i < VBUCKETS; i++) touched.add(vBucketKeyOf(i));
    const s = r.stats || {};
    // 1.6.7：合并完成后回填字段级合并明细到快照（供 Options 抽屉逐词对比）
    if (preSnap && Array.isArray(r.fieldMergeDetails) && r.fieldMergeDetails.length) {
      await patchSnapshotFieldMergeDetails(preSnap.snapshotId, r.fieldMergeDetails);
    }
    return {
      added: s.added || 0,
      updated: s.updated || 0,
      deleted: s.deleted || 0,
      keptLocal: s.keptLocal || 0,
      total: s.total != null ? s.total : list.length,
      // 1.6.6：字段级智能合并审计（完整明细随合并结果透传，审计条目侧再截 10 条）
      fieldMergedCount: Number(r.fieldMergedCount) || 0,
      fieldMergeDetails: Array.isArray(r.fieldMergeDetails) ? r.fieldMergeDetails : [],
      touchedBuckets: Array.from(touched).sort(),
    };
  });
}

// WebDAV Basic Auth 头（vm 测试沙箱无 btoa：手写 UTF-8 → base64 兜底，生产走 btoa）
function b64FromUtf8(str) {
  const s = String(str == null ? '' : str);
  try {
    if (typeof btoa === 'function') return btoa(unescape(encodeURIComponent(s)));
  } catch (_) {}
  const bytes = [];
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
    out += T[b0 >> 2] + T[((b0 & 3) << 4) | ((b1 == null ? 0 : b1) >> 4)];
    out += b1 == null ? '=' : T[((b1 & 15) << 2) | ((b2 == null ? 0 : b2) >> 6)];
    out += b2 == null ? '=' : T[b2 & 63];
  }
  return out;
}

// WEBDAV_SYNC_NOW：GET 远端快照 → mergeVocabDelta 合并 →（按方向）PUT 全量合并结果。
// config 缺省时回读 chrome.storage.local 的 jpSyncConfig；网络/HTTP 异常一律优雅返回 ok:false。
// 1.6.7：trigger（'manual'|'alarm'|'startup'）透传合并执行器——拉取合并写入前自动落同步前快照。
async function webdavSyncNow(cfg, trigger) {
  cfg = (cfg && typeof cfg === 'object' && !Array.isArray(cfg)) ? cfg : {};
  if (cfg.url == null) {
    try {
      const d = await chrome.storage.local.get(SYNC_CFG_KEY);
      if (d && d[SYNC_CFG_KEY] && typeof d[SYNC_CFG_KEY] === 'object') cfg = d[SYNC_CFG_KEY];
    } catch (_) {}
  }
  const url = safeHttpUrl(cfg.url);
  if (!url) return { ok: false, error: 'WebDAV URL 未配置或不合法' };
  const direction = ['both', 'push', 'pull'].indexOf(cfg.direction) >= 0 ? cfg.direction : 'both';
  const strategy = SYNC_STRATEGIES.indexOf(cfg.strategy) >= 0 ? cfg.strategy : 'lww';
  const syncTrigger = SYNC_TRIGGERS.indexOf(trigger) >= 0 ? trigger : 'manual';
  const headers = { 'Content-Type': 'application/json' };
  const user = String(cfg.username || '');
  const pass = String(cfg.password || '');
  if (user || pass) headers.Authorization = 'Basic ' + b64FromUtf8(user + ':' + pass);
  const syncedAt = Date.now();
  const stats = { added: 0, updated: 0, deleted: 0, total: 0 };
  let remoteSeq = 0; // 1.6.5：审计 remoteSeq ≈ 拉取远端包 exportedAt（远端版本标记）
  try {
    if (direction === 'pull' || direction === 'both') {
      const res = await fetch(url, { method: 'GET', headers: headers });
      if (!res.ok) {
        // v1.7.0：错误体为 207 Multi-Status XML 时附加 remoteDetail 可读诊断（error 原串不变）
        const out = { ok: false, error: 'GET HTTP ' + res.status };
        const detail = await webdavMultistatusDetail(res);
        if (detail) out.remoteDetail = detail;
        return out;
      }
      const text = await res.text();
      let payload = null;
      try { payload = JSON.parse(text); } catch (_) { return { ok: false, error: '远端内容不是合法 JSON' }; }
      // 兼容旧全量备份（list 数组形态）
      if (payload && !Array.isArray(payload.items) && Array.isArray(payload.list)) payload.items = payload.list;
      if (payload && Array.isArray(payload.items)) {
        remoteSeq = Number(payload.exportedAt) || 0;
        const r = await applySyncMerge(payload, strategy, {
          snapshotTrigger: syncTrigger,
          remoteEtag: remoteSeq,
        });
        stats.added = r.added; stats.updated = r.updated; stats.deleted = r.deleted; stats.total = r.total;
        stats.keptLocal = r.keptLocal || 0; // 1.6.5：审计 conflictsResolved/skipped 映射
        // 1.6.6：字段级智能合并审计透传（明细在 webdavSyncNowWithAudit 处截 10 条落日志）
        stats.fieldMergedCount = r.fieldMergedCount || 0;
        stats.fieldMergeDetails = Array.isArray(r.fieldMergeDetails) ? r.fieldMergeDetails : [];
      }
    }
    if (direction === 'push' || direction === 'both') {
      const list = vCloneList(await getVocab());
      const includeAudio = cfg.includeAudio === true;
      const audioClips = includeAudio ? await collectAudioClipsFor(list) : null;
      const payload = buildSyncDeltaPayload(list, VENGINE.tombstones || [], {
        since: 0, includeAudio: includeAudio, audioClips: audioClips || undefined,
      });
      const res = await fetch(url, { method: 'PUT', headers: headers, body: JSON.stringify(payload) });
      if (!res.ok) {
        // v1.7.0：PUT 错误体 multistatus 诊断同 GET（remoteDetail 附加字段，error 原串不变）
        const out = { ok: false, error: 'PUT HTTP ' + res.status };
        const detail = await webdavMultistatusDetail(res);
        if (detail) out.remoteDetail = detail;
        return out;
      }
      if (direction === 'push') stats.total = payload.items.length;
    }
    try {
      const d = await chrome.storage.local.get(SYNC_CFG_KEY);
      const stored = (d && d[SYNC_CFG_KEY] && typeof d[SYNC_CFG_KEY] === 'object') ? d[SYNC_CFG_KEY] : {};
      stored.lastSyncAt = syncedAt;
      if (stored.strategy == null) stored.strategy = strategy;
      if (stored.direction == null) stored.direction = direction;
      await chrome.storage.local.set({ [SYNC_CFG_KEY]: stored });
    } catch (_) {}
    return { ok: true, direction: direction, stats: stats, syncedAt: syncedAt, remoteSeq: remoteSeq };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

// —— 1.6.5 Round15（分工A）：WebDAV 定时静默同步 + 同步审计日志 + 孤儿音频 GC 纯函数 ——
// 冻结协议 §2.1(2)：chrome.alarms 定时任务名 jp-webdav-auto-sync；调度配置 jpSyncScheduleConfig
//（intervalMinutes 0=仅手动/30/60/1440 + syncOnStartup）；审计日志 jpSyncHistoryLogs（最多 20 条）。
// computeOrphanAudioClipIds / appendSyncAuditLog 为 export.js 权威实现的内嵌副本，同向量防漂移。

const WEBDAV_SYNC_ALARM_NAME = 'jp-webdav-auto-sync';
const SYNC_SCHEDULE_KEY = 'jpSyncScheduleConfig';
const SYNC_LOGS_KEY = 'jpSyncHistoryLogs';
const SYNC_LOGS_MAX = 20;
const SYNC_SCHEDULE_INTERVALS = [0, 30, 60, 1440];
// 1.6.7（契约1）：trigger 白名单扩展 'rollback'（回滚审计）；1.6.8（契约2.2）：再扩展 'prune-snapshots'（环形队列 GC 审计）
const SYNC_TRIGGERS = ['manual', 'alarm', 'startup', 'rollback', 'prune-snapshots'];
const STARTUP_SYNC_THROTTLE_MS = 5 * 60 * 1000; // SW 每次唤醒都会走预热块：5 分钟内已同步过则不再补跑 startup

// —— 1.6.5 孤儿音频 GC 与同步审计日志纯函数（Round21 物理剥离内嵌副本；权威实现 export.js）——
function computeOrphanAudioClipIds(audioMetaList, vocabItems) {
  const DC = dictCoreOf();
  if (DC && typeof DC.computeOrphanAudioClipIds === 'function') return DC.computeOrphanAudioClipIds(audioMetaList, vocabItems);
  return { orphanClipIds: [], activeClipIds: [], freedBytes: 0 };
}

function appendSyncAuditLog(rawResult, existingLogs, maxEntries) {
  const DC = dictCoreOf();
  if (DC && typeof DC.appendSyncAuditLog === 'function') return DC.appendSyncAuditLog(rawResult, existingLogs, maxEntries);
  const logs = Array.isArray(existingLogs) ? existingLogs.slice() : [];
  return { entry: null, logs: logs };
}

// —— 1.6.7 Round17（分工A 冻结协议契约1）：同步前 16 桶轻量快照 + 一键回滚 ——
// 存储键 jpSyncPreMergeSnapshot；SW 在 WebDAV 合并写入【之前】落快照，ROLLBACK_LAST_SYNC_MERGE
// 用 saveVocab 整表重建恢复；纯函数为 export.js 权威实现的内嵌副本，同向量对拍防漂移。
// 1.6.8 Round18（契约2.1(1)）：新增 jpSyncSnapshotHistory 环形队列（默认保留 3 份，上限 10），
// jpSyncPreMergeSnapshot 保持 v1.6.7 结构不变始终指向最新一份（旧测试/旧前端 100% 兼容）。
const SYNC_SNAPSHOT_KEY = 'jpSyncPreMergeSnapshot';
const SYNC_SNAPSHOT_HISTORY_KEY = 'jpSyncSnapshotHistory';
const SYNC_SNAPSHOT_MAX_DEFAULT = 3;

// —— 1.6.7~1.6.8 同步前快照与环形队列纯函数家族（Round21 §4.1.2(4) 物理剥离内嵌副本）——
// 权威实现 src/lib/export.js；classic 镜像运行实现收拢至 src/lib/dict-core.js（分桶口径经
// vocabBucketIndexOf / vocabBucketKeyOfIndex 与引擎 vBucketIdx / vBucketKeyOf 逐位同构）。
function snapNormalizeVocabRow(row) {
  const DC = dictCoreOf();
  if (DC && typeof DC.snapNormalizeVocabRow === 'function') return DC.snapNormalizeVocabRow(row);
  if (!row || typeof row !== 'object' || Array.isArray(row)) return { entry: null, wrapper: null };
  if (row.it && typeof row.it === 'object' && !Array.isArray(row.it) && (row.it.word || row.it.id)) {
    return { entry: row.it, wrapper: row };
  }
  return { entry: row, wrapper: null };
}

function snapDeepClone(x) {
  const DC = dictCoreOf();
  if (DC && typeof DC.snapDeepClone === 'function') return DC.snapDeepClone(x);
  try { return JSON.parse(JSON.stringify(x)); } catch (_) { return x; }
}

function createSyncPreMergeSnapshot(vocabMapOrBuckets, meta) {
  const DC = dictCoreOf();
  if (DC && typeof DC.createSyncPreMergeSnapshot === 'function') return DC.createSyncPreMergeSnapshot(vocabMapOrBuckets, meta);
  return {
    version: '1.7.1', snapshotId: 'snap_' + Date.now() + '_shell', createdAt: Date.now(),
    trigger: 'manual', totalWords: 0, buckets: {}, flatWords: {}, fieldMergeDetails: [],
  };
}

function validateSyncSnapshotRollback(snapshot) {
  const DC = dictCoreOf();
  if (DC && typeof DC.validateSyncSnapshotRollback === 'function') return DC.validateSyncSnapshotRollback(snapshot);
  return { valid: false, reason: 'DICT_CORE_UNAVAILABLE', wordCount: 0, createdAt: 0 };
}

function buildMergeInspectionDiff(fieldMergeDetails, preSnapshot, currentVocabMap) {
  const DC = dictCoreOf();
  if (DC && typeof DC.buildMergeInspectionDiff === 'function') return DC.buildMergeInspectionDiff(fieldMergeDetails, preSnapshot, currentVocabMap);
  return [];
}

function snapEstimateByteSize(snapshotObj) {
  const DC = dictCoreOf();
  if (DC && typeof DC.estimateSnapshotByteSize === 'function') return DC.estimateSnapshotByteSize(snapshotObj);
  return 0;
}

function appendSnapshotToHistory(historyState, newSnapshot, maxSnapshots) {
  const DC = dictCoreOf();
  if (DC && typeof DC.appendSnapshotToHistory === 'function') return DC.appendSnapshotToHistory(historyState, newSnapshot, maxSnapshots);
  return { maxSnapshots: SYNC_SNAPSHOT_MAX_DEFAULT, totalBytes: 0, snapshots: [] };
}

function pruneSnapshotHistory(historyState, options) {
  const DC = dictCoreOf();
  if (DC && typeof DC.pruneSnapshotHistory === 'function') return DC.pruneSnapshotHistory(historyState, options);
  return { history: { maxSnapshots: SYNC_SNAPSHOT_MAX_DEFAULT, totalBytes: 0, snapshots: [] }, removedCount: 0 };
}

function validateCustomGrammarChunk(rawChunk) {
  const DC = dictCoreOf();
  if (DC && typeof DC.validateCustomGrammarChunk === 'function') return DC.validateCustomGrammarChunk(rawChunk);
  return { valid: false, normalized: null, errors: ['DICT_CORE_UNAVAILABLE'] };
}

// 1.6.8：jpSyncSnapshotHistory 读取（损坏/缺省 → 空结构；maxSnapshots 钳制 1~10）
async function getSnapshotHistory() {
  try {
    const d = await chrome.storage.local.get(SYNC_SNAPSHOT_HISTORY_KEY);
    const h = d && d[SYNC_SNAPSHOT_HISTORY_KEY];
    if (h && typeof h === 'object' && !Array.isArray(h) && Array.isArray(h.snapshots)) {
      return {
        maxSnapshots: Math.max(1, Math.min(10, Number(h.maxSnapshots) || SYNC_SNAPSHOT_MAX_DEFAULT)),
        totalBytes: Math.max(0, Number(h.totalBytes) || 0),
        snapshots: h.snapshots,
      };
    }
  } catch (_) {}
  return { maxSnapshots: SYNC_SNAPSHOT_MAX_DEFAULT, totalBytes: 0, snapshots: [] };
}

// —— 1.6.9 Round19 + Round21：快照环形队列辅助纯函数（三层委托：__JP_EXPORT_UTILS__ → __JP_DICT_CORE__ → 形状兜底）——

// 快照环形队列记录构造（复用 dict-core createSyncPreMergeSnapshot 引擎口径分桶）
function buildSyncSnapshotRecord(vocabMap, reason, nowMs) {
  const U = exportUtilsOf();
  if (U && typeof U.buildSyncSnapshotRecord === 'function') {
    return U.buildSyncSnapshotRecord(vocabMap, reason, nowMs);
  }
  const DC = dictCoreOf();
  if (DC && typeof DC.buildSyncSnapshotRecord === 'function') {
    return DC.buildSyncSnapshotRecord(vocabMap, reason, nowMs);
  }
  const ts = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
  const snap = createSyncPreMergeSnapshot(vocabMap, { timestamp: ts });
  snap.reason = String(reason == null ? '' : reason).trim().slice(0, 40) || 'pre-webdav-merge';
  snap.recordedAt = ts;
  return snap;
}

// 回滚目标快照解析（有 targetSnapshotId → 仅查 historyList；无 → 仅取 legacySnapshot）
function resolveRollbackTargetSnapshot(historyList, legacySnapshot, targetSnapshotId) {
  const U = exportUtilsOf();
  if (U && typeof U.resolveRollbackTargetSnapshot === 'function') {
    return U.resolveRollbackTargetSnapshot(historyList, legacySnapshot, targetSnapshotId);
  }
  const DC = dictCoreOf();
  if (DC && typeof DC.resolveRollbackTargetSnapshot === 'function') {
    return DC.resolveRollbackTargetSnapshot(historyList, legacySnapshot, targetSnapshotId);
  }
  return { snapshot: null, source: null, index: -1 };
}

// WebDAV 同步合并写入前调用：用引擎当前词条视图构建 16 桶轻量快照并持久化。
// 1.6.8：同一快照同步入 jpSyncSnapshotHistory 环形队列（默认保留 3 份，reason 'pre-webdav-merge'）；
// 历史入队失败静默（不阻断快照主链路）。返回 { snapshotId } | null（持久化失败静默为 null）。
// 1.6.9：记录构造下沉 buildSyncSnapshotRecord；trigger 白名单透传 v1.6.7 口径，reason/recordedAt 新增。
async function persistSyncPreMergeSnapshot(entries, meta) {
  try {
    const m = meta && typeof meta === 'object' && !Array.isArray(meta) ? meta : {};
    const snapshot = buildSyncSnapshotRecord(entries || [], 'pre-webdav-merge', m.timestamp);
    const triggers = ['manual', 'scheduled', 'alarm', 'startup', 'rollback'];
    snapshot.trigger = m.trigger != null && triggers.indexOf(String(m.trigger)) >= 0 ? String(m.trigger) : 'manual';
    if (Array.isArray(m.fieldMergeDetails) && m.fieldMergeDetails.length) {
      snapshot.fieldMergeDetails = m.fieldMergeDetails;
    }
    await chrome.storage.local.set({ [SYNC_SNAPSHOT_KEY]: snapshot });
    try {
      const hist = await getSnapshotHistory();
      const enq = appendSnapshotToHistory(hist, snapshot, hist.maxSnapshots || SYNC_SNAPSHOT_MAX_DEFAULT);
      await chrome.storage.local.set({ [SYNC_SNAPSHOT_HISTORY_KEY]: enq });
    } catch (_) {}
    return { snapshotId: snapshot.snapshotId, createdAt: snapshot.createdAt, totalWords: snapshot.totalWords };
  } catch (_) {
    return null;
  }
}

// 合并完成后回填字段级合并明细（snapshotId 匹配才写，防并发同步覆盖错挂）。
async function patchSnapshotFieldMergeDetails(snapshotId, details) {
  if (!snapshotId || !Array.isArray(details) || !details.length) return;
  try {
    const d = await chrome.storage.local.get(SYNC_SNAPSHOT_KEY);
    const snap = d && d[SYNC_SNAPSHOT_KEY];
    if (snap && typeof snap === 'object' && snap.snapshotId === snapshotId) {
      snap.fieldMergeDetails = details;
      await chrome.storage.local.set({ [SYNC_SNAPSHOT_KEY]: snap });
    }
  } catch (_) {}
}

// GET_SYNC_MERGE_SNAPSHOT 只读端点主体：快照 + 最近一条审计 + 逐词 Diff 明细（Options 抽屉直渲染）。
async function getSyncMergeSnapshot() {
  let snapshot = null;
  try {
    const d = await chrome.storage.local.get(SYNC_SNAPSHOT_KEY);
    const s = d && d[SYNC_SNAPSHOT_KEY];
    if (s && typeof s === 'object' && !Array.isArray(s)) snapshot = s;
  } catch (_) {}
  const logs = await getSyncLogs();
  let diffItems = [];
  if (snapshot && Array.isArray(snapshot.fieldMergeDetails) && snapshot.fieldMergeDetails.length) {
    try {
      diffItems = buildMergeInspectionDiff(snapshot.fieldMergeDetails, snapshot, vWordMapOf(await getVocab()));
    } catch (_) { diffItems = []; }
  }
  return { ok: true, snapshot: snapshot, latestAudit: logs[0] || null, diffItems: diffItems };
}

// 词条视图 → word 键控字典（buildMergeInspectionDiff 的 currentVocabMap 入参；词同取首个）
function vWordMapOf(list) {
  const map = {};
  for (const x of Array.isArray(list) ? list : []) {
    const k = x && x.word != null ? String(x.word).trim() : '';
    if (k && !(k in map)) map[k] = x;
  }
  return map;
}

// ROLLBACK_LAST_SYNC_MERGE 主体：校验 → saveVocab 整表重建（16 桶 + vocabMeta）→
// 追加 rollback 审计 → 快照标记 rolledBackAt。全程包生词本锁防并发写。
// 1.6.8（契约2.2）：支持可选 { snapshotId }——从 jpSyncSnapshotHistory.snapshots 按指定 ID 回滚；
async function rollbackLastSyncMerge(options) {
  const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
  const wantId = opts.snapshotId != null ? String(opts.snapshotId) : null;
  return await withVocabLock(async function () {
    // 1.6.9 Round19（任务A2.4）：目标快照解析下沉 resolveRollbackTargetSnapshot（export.js 委托 + 内嵌副本逐字对齐）
    let histSnapshots = [];
    let legacySnapshot = null;
    if (wantId) {
      try {
        histSnapshots = (await getSnapshotHistory()).snapshots || [];
      } catch (_) {}
    } else {
      try {
        const d = await chrome.storage.local.get(SYNC_SNAPSHOT_KEY);
        const s = d && d[SYNC_SNAPSHOT_KEY];
        if (s && typeof s === 'object' && !Array.isArray(s)) legacySnapshot = s;
      } catch (_) {}
    }
    const target = resolveRollbackTargetSnapshot(histSnapshots, legacySnapshot, wantId);
    const snapshot = target.snapshot;
    const historyEntryIndex = target.source === 'history' ? target.index : -1;
    const validation = validateSyncSnapshotRollback(snapshot);
    if (!validation.valid) return { ok: false, error: validation.reason };
    // 恢复词条集：flatWords 值为权威口径（按词去重）；buckets 兜底（拆 { s, it } 包装）
    let restored = [];
    if (snapshot.flatWords && Object.keys(snapshot.flatWords).length) {
      for (const v of Object.values(snapshot.flatWords)) {
        const nx = snapNormalizeVocabRow(v);
        if (nx.entry && nx.entry.word) restored.push(snapDeepClone(nx.entry));
      }
    } else {
      const seen = new Set();
      for (const arr of Object.values(snapshot.buckets)) {
        for (const row of Array.isArray(arr) ? arr : []) {
          const nx = snapNormalizeVocabRow(row);
          const k = nx.entry && nx.entry.word != null ? String(nx.entry.word).trim() : '';
          if (nx.entry && nx.entry.word && k && !seen.has(k)) { seen.add(k); restored.push(snapDeepClone(nx.entry)); }
        }
      }
    }
    // 整表重建：saveVocab 走既有 seq 沿用/补齐逻辑，16 桶 + 顶层镜像 + vocabMeta(total) 一并收敛
    await saveVocab(restored);
    // 审计：trigger 'rollback'，restoredCount/snapshotId 随条目落 jpSyncHistoryLogs
    let auditEntry = null;
    try {
      const logs = await getSyncLogs();
      const r = appendSyncAuditLog({
        trigger: 'rollback', ok: true,
        restoredCount: validation.wordCount,
        snapshotId: snapshot.snapshotId || null,
        rolledBack: true,
        timestamp: Date.now(),
      }, logs, SYNC_LOGS_MAX);
      await chrome.storage.local.set({ [SYNC_LOGS_KEY]: r.logs });
      auditEntry = r.entry;
    } catch (_) {}
    // 快照标记已回滚（保留本体供二次审计，重复回滚幂等）；1.6.8：环形队列内条目同样标记 rolledBackAt。
    try {
      snapshot.rolledBackAt = Date.now();
      if (historyEntryIndex >= 0) {
        const hist = await getSnapshotHistory();
        if (hist.snapshots[historyEntryIndex] && String(hist.snapshots[historyEntryIndex].snapshotId) === snapshot.snapshotId) {
          hist.snapshots[historyEntryIndex] = snapshot;
          await chrome.storage.local.set({ [SYNC_SNAPSHOT_HISTORY_KEY]: hist });
        }
      } else {
        await chrome.storage.local.set({ [SYNC_SNAPSHOT_KEY]: snapshot });
      }
    } catch (_) {}
    return {
      ok: true,
      restoredCount: validation.wordCount,
      snapshotTimestamp: snapshot.createdAt,
      snapshotId: snapshot.snapshotId || null,
      restoredAt: Date.now(),
      audit: auditEntry,
    };
  });
}

// 调度配置读取（缺省/损坏回退 { intervalMinutes: 0, syncOnStartup: false }）；lastSyncAt/lastSyncStatus 随键透传。
async function getSyncSchedule() {
  try {
    const d = await chrome.storage.local.get(SYNC_SCHEDULE_KEY);
    const c = d && d[SYNC_SCHEDULE_KEY];
    if (c && typeof c === 'object' && !Array.isArray(c) &&
        SYNC_SCHEDULE_INTERVALS.indexOf(Number(c.intervalMinutes)) >= 0) {
      return {
        intervalMinutes: Number(c.intervalMinutes),
        syncOnStartup: c.syncOnStartup === true,
        lastSyncAt: Number(c.lastSyncAt) || 0,
        lastSyncStatus: c.lastSyncStatus || 'idle',
      };
    }
  } catch (_) {}
  return { intervalMinutes: 0, syncOnStartup: false, lastSyncAt: 0, lastSyncStatus: 'idle' };
}

async function getSyncLogs() {
  try {
    const d = await chrome.storage.local.get(SYNC_LOGS_KEY);
    const logs = d && d[SYNC_LOGS_KEY];
    return Array.isArray(logs) ? logs : [];
  } catch (_) {
    return [];
  }
}

// CONFIGURE_SYNC_SCHEDULE：持久化调度配置 + 注册/清除定时闹钟。
async function configureSyncSchedule(msg) {
  const intervalMinutes = Number(msg && msg.intervalMinutes);
  if (SYNC_SCHEDULE_INTERVALS.indexOf(intervalMinutes) < 0) {
    return { ok: false, error: 'INVALID_INTERVAL' };
  }
  const syncOnStartup = !!(msg && msg.syncOnStartup);
  const prev = await getSyncSchedule();
  const cfg = {
    intervalMinutes: intervalMinutes,
    syncOnStartup: syncOnStartup,
    lastSyncAt: Number(prev.lastSyncAt) || 0,
    lastSyncStatus: prev.lastSyncStatus || 'idle',
  };
  try {
    await chrome.storage.local.set({ [SYNC_SCHEDULE_KEY]: cfg });
  } catch (e) {
    return { ok: false, error: String((e && e.message) || 'schedule persist failed') };
  }
  let alarmActive = false;
  try {
    if (chrome.alarms && chrome.alarms.create) {
      if (intervalMinutes > 0) {
        chrome.alarms.create(WEBDAV_SYNC_ALARM_NAME, { periodInMinutes: intervalMinutes });
        alarmActive = true;
      } else if (chrome.alarms.clear) {
        chrome.alarms.clear(WEBDAV_SYNC_ALARM_NAME);
      }
    }
  } catch (_) {}
  return { ok: true, intervalMinutes: intervalMinutes, syncOnStartup: syncOnStartup, alarmActive: alarmActive };
}

// GET_SYNC_STATUS_LOG：调度配置 + 最近同步时间/状态 + 审计日志队列；lastSyncStatus 口径 'idle'/'success'/'error'。
// Round27（§3.2 A.2 Track A · OBS-27-1）：装配逻辑下沉 dict-core buildSyncStatusLogView（SW 侧仅剩 storage 三读取）。
async function getSyncStatusLog() {
  let cfg = null;
  try { const d = await chrome.storage.local.get(SYNC_CFG_KEY); cfg = d && d[SYNC_CFG_KEY]; } catch (_) {}
  return dictCoreOf().buildSyncStatusLogView({ schedule: await getSyncSchedule(), cfg: cfg, logs: await getSyncLogs() });
}

// 同步结果 → 审计日志落盘（jpSyncHistoryLogs 队首插入 + 20 条截断）+ 调度键回写最近状态。
async function recordSyncAudit(raw) {
  const logs = await getSyncLogs();
  const r = appendSyncAuditLog(raw, logs, SYNC_LOGS_MAX);
  try { await chrome.storage.local.set({ [SYNC_LOGS_KEY]: r.logs }); } catch (_) {}
  try {
    const cur = await getSyncSchedule();
    await chrome.storage.local.set({
      [SYNC_SCHEDULE_KEY]: {
        intervalMinutes: cur.intervalMinutes,
        syncOnStartup: cur.syncOnStartup,
        lastSyncAt: r.entry.timestamp,
        lastSyncStatus: r.entry.ok ? 'success' : 'error',
      },
    });
  } catch (_) {}
  return r.entry;
}

// WEBDAV_SYNC_NOW 统一入口（manual / alarm / startup 三触发源共用）：计时 → 同步 →
// 无论成败都写审计日志。skipped≈合并保留本地条数（keptLocal），remoteSeq≈拉取包 exportedAt。
async function webdavSyncNowWithAudit(cfg, trigger) {
  const trig = SYNC_TRIGGERS.indexOf(trigger) >= 0 ? trigger : 'manual';
  const startedAt = Date.now();
  const r = await webdavSyncNow(cfg, trig);
  const stats = (r && r.stats) || {};
  const entry = await recordSyncAudit({
    trigger: trig,
    ok: !!(r && r.ok),
    added: stats.added || 0,
    updated: stats.updated || 0,
    skipped: stats.keptLocal || 0,
    conflictsResolved: stats.keptLocal || 0,
    // 1.6.6：字段级智能合并审计（fieldMergedCount 全量计数、fieldMergeDetails 审计条目内截 10 条）
    fieldMergedCount: stats.fieldMergedCount || 0,
    fieldMergeDetails: Array.isArray(stats.fieldMergeDetails) ? stats.fieldMergeDetails : [],
    remoteSeq: Number(r && r.remoteSeq) || 0,
    durationMs: Date.now() - startedAt,
    error: r && r.ok ? null : String((r && r.error) || 'UNKNOWN_SYNC_ERROR'),
    timestamp: startedAt,
  });
  return Object.assign({}, r, { audit: entry });
}

// —— 1.6.8 Round18（分工A 冻结协议 §2.2）：快照环形队列端点 + 自定义语法词块端点 + 跟读写回端点 ——

// LIST_SYNC_SNAPSHOTS：jpSyncSnapshotHistory 轻量元数据列表（不含 buckets/flatWords 庞大明细）。
// 迁移兼容：历史为空但存在 jpSyncPreMergeSnapshot → 自动迁入首条历史记录（落盘后返回）。
async function listSyncSnapshots() {
  let hist = await getSnapshotHistory();
  if (!hist.snapshots.length) {
    try {
      const d = await chrome.storage.local.get(SYNC_SNAPSHOT_KEY);
      const pre = d && d[SYNC_SNAPSHOT_KEY];
      if (pre && typeof pre === 'object' && !Array.isArray(pre)) {
        hist = appendSnapshotToHistory(hist, pre, hist.maxSnapshots || SYNC_SNAPSHOT_MAX_DEFAULT);
        await chrome.storage.local.set({ [SYNC_SNAPSHOT_HISTORY_KEY]: hist });
      }
    } catch (_) {}
  }
  const snapshots = hist.snapshots.map(function (s) {
    return {
      snapshotId: s && s.snapshotId != null ? String(s.snapshotId) : '',
      createdAt: Number(s && s.createdAt) || 0,
      version: String((s && s.version) || '1.6.8'),
      reason: String((s && s.reason) || 'pre-webdav-merge'),
      vocabCount: Math.max(0, Number(s && s.vocabCount) || 0),
      byteSize: Math.max(0, Number(s && s.byteSize) || 0),
      rolledBackAt: Number(s && s.rolledBackAt) || 0,
    };
  }).filter(function (m) { return m.snapshotId; });
  return { ok: true, maxSnapshots: hist.maxSnapshots, totalBytes: hist.totalBytes, snapshots: snapshots };
}

// PRUNE_SYNC_SNAPSHOTS：环形队列清理（三种模式：deleteSnapshotId / keepLatestOnly / maxSnapshots）。
// 清空或删除了最新快照 → jpSyncPreMergeSnapshot 同步收敛（取剩余最新一份，无则移除该键）；
// 清理动作记 appendSyncAuditLog（trigger 'prune-snapshots'）落 jpSyncHistoryLogs。
async function pruneSyncSnapshots(msg) {
  const opts = {};
  if (msg && msg.deleteSnapshotId != null) opts.deleteSnapshotId = String(msg.deleteSnapshotId);
  if (msg && msg.keepLatestOnly === true) opts.keepLatestOnly = true;
  if (msg && msg.maxSnapshots != null && Number(msg.maxSnapshots) > 0) opts.maxSnapshots = Number(msg.maxSnapshots);
  if (!opts.deleteSnapshotId && opts.keepLatestOnly !== true && !opts.maxSnapshots) {
    return { ok: false, error: 'INVALID_OPTIONS' };
  }
  const hist = await getSnapshotHistory();
  const prevLatestId = hist.snapshots.length ? String(hist.snapshots[0].snapshotId) : null;
  const r = pruneSnapshotHistory(hist, opts);
  await chrome.storage.local.set({ [SYNC_SNAPSHOT_HISTORY_KEY]: r.history });
  // 最新快照被删/清空 → jpSyncPreMergeSnapshot 同步收敛（指向剩余最新一份或移除）
  const latestId = r.history.snapshots.length ? String(r.history.snapshots[0].snapshotId) : null;
  if (latestId !== prevLatestId) {
    try {
      if (latestId) {
        const latestSnap = r.history.snapshots[0];
        await chrome.storage.local.set({ [SYNC_SNAPSHOT_KEY]: snapDeepClone(latestSnap) });
      } else {
        await chrome.storage.local.remove(SYNC_SNAPSHOT_KEY);
      }
    } catch (_) {}
  }
  // 审计：trigger 'prune-snapshots'（1.6.8 trigger 白名单扩展；复用 snapshotId 字段记删除目标）
  try {
    const logs = await getSyncLogs();
    const rr = appendSyncAuditLog({
      trigger: 'prune-snapshots', ok: true,
      restoredCount: r.removedCount,
      snapshotId: opts.deleteSnapshotId || null,
      timestamp: Date.now(),
    }, logs, SYNC_LOGS_MAX);
    await chrome.storage.local.set({ [SYNC_LOGS_KEY]: rr.logs });
  } catch (_) {}
  return {
    ok: true,
    removedCount: r.removedCount,
    remainingCount: r.history.snapshots.length,
    totalBytes: r.history.totalBytes,
    maxSnapshots: r.history.maxSnapshots,
    snapshots: r.history.snapshots.map(function (s) {
      return {
        snapshotId: s && s.snapshotId != null ? String(s.snapshotId) : '',
        createdAt: Number(s && s.createdAt) || 0,
        version: String((s && s.version) || '1.6.8'),
        reason: String((s && s.reason) || 'pre-webdav-merge'),
        vocabCount: Math.max(0, Number(s && s.vocabCount) || 0),
        byteSize: Math.max(0, Number(s && s.byteSize) || 0),
        rolledBackAt: Number(s && s.rolledBackAt) || 0,
      };
    }).filter(function (m) { return m.snapshotId; }),
  };
}

// 自定义语法词块内存缓存（SW 分词聚合钩子 coalesceGrammarChunkTokens 直读；SAVE 端点写后即刷）
let customGrammarChunksCache = [];

// GET_CUSTOM_GRAMMAR_CHUNKS：读取 jpCustomGrammarChunks（默认 []）；enabledOnly=true 仅返回启用项。
async function getCustomGrammarChunks(msg) {
  let chunks = [];
  try {
    const d = await chrome.storage.local.get(CUSTOM_GRAMMAR_KEY);
    const c = d && d[CUSTOM_GRAMMAR_KEY];
    if (Array.isArray(c)) chunks = c;
  } catch (_) {}
  customGrammarChunksCache = chunks;
  const enabledOnly = !!(msg && msg.enabledOnly === true);
  const out = enabledOnly ? chunks.filter(function (c) { return c && c.enabled !== false; }) : chunks;
  return { ok: true, chunks: out };
}

// SAVE_CUSTOM_GRAMMAR_CHUNKS：校验并持久化 jpCustomGrammarChunks。
// mode 'replace'（默认）：msg.chunks 为规范化后的整表替换；mode 'merge'：按 id/pattern 并入既有表
//（同 id 或同 pattern 覆盖旧项）。逐条 validateCustomGrammarChunk，非法项计入 errors 不落盘。
async function saveCustomGrammarChunks(msg) {
  const rawList = msg && Array.isArray(msg.chunks) ? msg.chunks : null;
  if (!rawList) return { ok: false, error: 'INVALID_CHUNKS' };
  const mode = msg && msg.mode === 'merge' ? 'merge' : 'replace';
  const normalizedList = [];
  const errors = [];
  for (let i = 0; i < rawList.length; i++) {
    const v = validateCustomGrammarChunk(rawList[i]);
    if (v.valid) normalizedList.push(v.normalized);
    else errors.push('第 ' + (i + 1) + ' 条：' + v.errors.join('；'));
  }
  let finalList = normalizedList;
  if (mode === 'merge') {
    let prev = [];
    try {
      const d = await chrome.storage.local.get(CUSTOM_GRAMMAR_KEY);
      if (d && Array.isArray(d[CUSTOM_GRAMMAR_KEY])) prev = d[CUSTOM_GRAMMAR_KEY];
    } catch (_) {}
    const map = new Map();
    for (const c of prev) {
      if (c && typeof c === 'object') map.set(c.id || c.pattern, c);
    }
    for (const c of normalizedList) map.set(c.id || c.pattern, c);
    finalList = Array.from(map.values());
  }
  try {
    await chrome.storage.local.set({ [CUSTOM_GRAMMAR_KEY]: finalList });
  } catch (e) {
    return { ok: false, error: String((e && e.message) || 'persist failed') };
  }
  customGrammarChunksCache = finalList;
  registerCustomGrammarChunkPatterns(finalList);
  return { ok: true, count: finalList.length, chunks: finalList, errors: errors };
}

// RECORD_SHADOWING_RESULT：跟读评分写回 16 桶生词存储（Sidepanel → SW）。
// wordKey 定位词条（按 word 全等/trim 匹配）；更新 shadowingScore/shadowingGrade/shadowingTimestamp、
// shadowingAttempts+1；bestShadowingScore/bestShadowingGrade 当新分 ≥ 原最高分时更新。
async function recordShadowingResult(msg) {
  const wordKey = String((msg && msg.wordKey) || (msg && msg.word) || '').trim();
  if (!wordKey) return { ok: false, error: 'INVALID_PARAMS' };
  const score = Math.max(0, Math.min(100, Math.round(Number(msg && msg.score) || 0)));
  const gradeRaw = String((msg && msg.grade) || '').trim().toUpperCase();
  const grade = ['S', 'A', 'B', 'C'].indexOf(gradeRaw) >= 0 ? gradeRaw : 'C';
  const timestamp = Number(msg && msg.timestamp) > 0 ? Number(msg.timestamp) : Date.now();
  return await withVocabLock(async function () {
    const list = await getVocab();
    const idx = list.findIndex(function (x) { return x && String(x.word || '').trim() === wordKey; });
    if (idx < 0) return { ok: false, error: 'NOT_FOUND' };
    const item = list[idx];
    const prevBest = Math.max(Number(item.bestShadowingScore) || 0, Number(item.shadowingScore) || 0);
    const updated = Object.assign({}, item, {
      shadowingScore: score,
      shadowingGrade: grade,
      shadowingTimestamp: timestamp,
      shadowingAttempts: Math.max(0, Number(item.shadowingAttempts) || 0) + 1,
    });
    if (score >= prevBest) {
      updated.bestShadowingScore = score;
      updated.bestShadowingGrade = grade;
    } else if (item.bestShadowingScore == null && prevBest > 0) {
      // 防御：旧数据只有 shadowingScore 无 best 字段 → 首次写回时固化历史最高
      updated.bestShadowingScore = prevBest;
      const g = String(item.shadowingGrade || '').trim().toUpperCase();
      updated.bestShadowingGrade = ['S', 'A', 'B', 'C'].indexOf(g) >= 0 ? g : 'C';
    }
    updated.updatedAt = Date.now();
    list[idx] = updated;
    await vCommit([updated]); // 仅写该词所在桶（高频路径，与 REVIEW_GRADE 同口径）
    return { ok: true, item: updated };
  });
}

// 闹钟触发：jp-webdav-auto-sync 到点 → 已配置 WebDAV URL 才静默同步（trigger: 'alarm'）
async function handleWebdavSyncAlarm() {
  try {
    const d = await chrome.storage.local.get(SYNC_CFG_KEY), c = d && d[SYNC_CFG_KEY];
    if (!c || typeof c !== 'object' || !safeHttpUrl(c.url)) return;
    await webdavSyncNowWithAudit(null, 'alarm');
  } catch (_) {}
}

// 启动静默同步：jpSyncScheduleConfig.syncOnStartup=true 且 WebDAV 已配置时补跑一次。
// 防抖：每次 SW 唤醒只跑一次（模块级标志）+ 距上次成功同步 < 5 分钟则跳过。
let STARTUP_SYNC_FIRED = false;
async function maybeStartupSync() {
  if (STARTUP_SYNC_FIRED) return;
  STARTUP_SYNC_FIRED = true;
  try {
    const schedule = await getSyncSchedule();
    if (!schedule.syncOnStartup) return;
    const d = await chrome.storage.local.get(SYNC_CFG_KEY), c = d && d[SYNC_CFG_KEY];
    if (!c || typeof c !== 'object' || !safeHttpUrl(c.url)) return;
    const last = Number(schedule.lastSyncAt) || 0;
    if (last && Date.now() - last < STARTUP_SYNC_THROTTLE_MS) return;
    await webdavSyncNowWithAudit(null, 'startup');
  } catch (_) {}
}

// —— Round27（§3.2 A.2 Track A）：同步重试/冲突/遥测四端点统一薄委托（OBS-27-1 瘦身：入参归一/HLC 戳注入/
// ETag 头部校验/返回体包装 100% 下沉 dict-core dispatchSyncSwAction；本层仅 chrome.storage/alarms/vCommit 副作用回调）——
// Round28（§5 下沉点 3）：stateRead 增读 jpSyncAutoScheduleConfig / jpSyncCriticalAlertState（GET_SYNC_STATUS 可选挂载
// autoSyncEnabled/dirtyBucketMask/lastCriticalNotifiedAt；第 5 动作取 prev 配置）；Round29：增读 jpMediaSyncOutbox（outboxRaw 透传 dict-core 求出站回滚守卫摘要）。
const SYNC_RETRY_STATE_KEY = 'jpSyncRetryState', SYNC_CONFLICTS_KEY = 'jpSyncPendingConflicts', SYNC_RETRY_ALARM_NAME = 'jp-sync-retry-backoff';
async function syncRound26StateRead() {
  let raw = null; try { raw = await chrome.storage.local.get([SYNC_RETRY_STATE_KEY, SYNC_CONFLICTS_KEY, 'jpSyncAutoScheduleConfig', 'jpSyncCriticalAlertState', 'jpMediaSyncOutbox']); } catch (_) {}
  return { rawRetryState: (raw && raw[SYNC_RETRY_STATE_KEY]) || null, rawConflicts: Array.isArray(raw && raw[SYNC_CONFLICTS_KEY]) ? raw[SYNC_CONFLICTS_KEY] : [], autoSchedule: raw && raw.jpSyncAutoScheduleConfig, alertHistory: raw && raw.jpSyncCriticalAlertState, outboxRaw: raw && raw.jpMediaSyncOutbox, schedule: await getSyncSchedule(), logs: await getSyncLogs() };
}
function scheduleSyncRetryAlarm(retryState) { try {
  if (chrome.alarms && chrome.alarms.create && retryState && retryState.state === 'BACKOFF_WAIT' && retryState.nextRetryAt > Date.now()) chrome.alarms.create(SYNC_RETRY_ALARM_NAME, { when: retryState.nextRetryAt }); else if (chrome.alarms && chrome.alarms.clear) chrome.alarms.clear(SYNC_RETRY_ALARM_NAME);
} catch (_) {} }
async function runSyncRetryCycle(force) {
  return await dictCoreOf().dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: force === true }, Object.assign(await syncRound26StateRead(), {
    nowMs: Date.now(), nodeId: 'sw',
    runSyncNow: async function () { return await webdavSyncNowWithAudit(null, 'manual'); },
    persistRetryState: async function (next) { try { await chrome.storage.local.set({ [SYNC_RETRY_STATE_KEY]: next }); } catch (_) {} scheduleSyncRetryAlarm(next); },
  }));
}
async function runSyncConflictResolution(args) { return await withVocabLock(async function () {
  const list = await getVocab();
  return await dictCoreOf().dispatchSyncSwAction('RESOLVE_SYNC_CONFLICT', args || {}, Object.assign(await syncRound26StateRead(), {
    nowMs: Date.now(), vocabList: list,
    commitResolvedItem: async function (target, applied) { applied.id = target.id; const idx = list.findIndex(function (x) { return x && x.id === target.id; }); if (idx >= 0) list[idx] = applied; await vCommit([applied]); },
    persistConflicts: async function (nextConf) { try { await chrome.storage.local.set({ [SYNC_CONFLICTS_KEY]: nextConf }); } catch (_) {} },
  }));
}); }
async function syncEndpointOf(action, msg) { // Round28（§5 下沉点 3）：CONFIGURE_AUTO_SYNC_ALARM 与四端点同走 dispatchSyncSwAction 通道（msg 透传；autoSchedule/alertHistory 随 stateRead 入 ctx）
  return await dictCoreOf().dispatchSyncSwAction(action, msg || null, Object.assign(await syncRound26StateRead(), { nowMs: Date.now(), nodeId: 'sw' }));
}

// —— 1.5.1 已知词标记（jpKnown）——
// 用户点「我认识」的词记入 jpKnown：GET_PERSONAL_CANDIDATES 新词推荐不再出这些词，
// GET_VOCAB 响应把整包对象带给侧栏。存储形态 { [normalizeWord(word)]: 标记时间戳 }，
// 上限 JP_KNOWN_MAX 条、超出按时间戳淘汰最旧；读改写包进生词本锁（与 VOCAB_LOCK 同链）防覆盖。
async function getJpKnown() {
  try {
    const data = await chrome.storage.local.get(JP_KNOWN_KEY);
    const m = data && data[JP_KNOWN_KEY];
    return m && typeof m === 'object' ? m : {};
  } catch (_) {
    return {};
  }
}

// known=true 加入（刷新时间戳），known=false 移除；返回 { ok, count }
async function markWordKnown(word, known) {
  return withVocabLock(async function () {
    const w = normalizeWord(word);
    if (!w) return { ok: false, error: '参数不足' };
    const map = await getJpKnown();
    if (known) {
      map[w] = Date.now();
      const keys = Object.keys(map);
      if (keys.length > JP_KNOWN_MAX) {
        // 超上限：按时间戳升序淘汰最旧
        keys.sort(function (a, b) { return (map[a] || 0) - (map[b] || 0); });
        for (const k of keys.slice(0, keys.length - JP_KNOWN_MAX)) delete map[k];
      }
    } else {
      delete map[w];
    }
    try {
      await chrome.storage.local.set({ [JP_KNOWN_KEY]: map });
    } catch (_) {}
    return { ok: true, count: Object.keys(map).length };
  });
}

// —— 待复习角标（工具栏图标）：显示到期待复习的词数，无到期则不显示 ——
async function updateBadge() {
  try {
    if (!VENGINE.ready) return; // 引擎载入/迁移中（vLoad 内部重建路径会调用本函数）：跳过，唤醒预热与下一次写后自然刷新
    const list = await getVocab();
    const due = list.filter(function (x) { return isDueItem(x); }).length;
    await chrome.action.setBadgeText({ text: due > 0 ? String(Math.min(due, 999)) : '' });
    await chrome.action.setBadgeBackgroundColor({ color: '#5757e5' });
  } catch (_) {}
}

// —— 1.6.6 Round16（分工A 冻结协议 §2.1 契约1）：CAPTURE_TAB_AUDIO_OFFSCREEN 后台穿透录音通道 ——
// 第三方无 CORS 视频源跨域静音时，content script 经本端点走 Offscreen 文档系统级内录：
// SW 收端点 → tabCapture.getMediaStreamId → ensureOffscreenDocument → 转发 OFFSCREEN_RECORD_AUDIO
// → offscreen.js 打包 WAV；测试桩/无 chrome.offscreen 环境 → SW 内直接合成 44 字节 RIFF WAV 保底。

const OFFSCREEN_DOCUMENT_PATH = 'src/background/offscreen.html';
const OFFSCREEN_REASON_USER_MEDIA = 'USER_MEDIA';
const OFFSCREEN_REASON_AUDIO_PLAYBACK = 'AUDIO_PLAYBACK';
let OFFSCREEN_CREATING = null; // 并发锁：createDocument 进行中时复用同一 Promise 防重入

function hasOffscreenApi() {
  try {
    return typeof chrome !== 'undefined' && chrome.offscreen && typeof chrome.offscreen.createDocument === 'function';
  } catch (_) {
    return false;
  }
}

// 确保 Offscreen 文档已创建（优先 getContexts 精确探测，旧路径回退 clients.matchAll）。
// 已存在/创建成功 → true；API 缺失（vm 测试桩）或创建失败 → false（调用方降级）。
async function ensureOffscreenDocument() {
  if (!hasOffscreenApi()) return false;
  try {
    if (typeof chrome.runtime.getContexts === 'function') {
      const contexts = await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] });
      if (contexts && contexts.length > 0) return true;
    } else if (self.clients && typeof self.clients.matchAll === 'function') {
      const clients = await self.clients.matchAll({ type: 'window' });
      if (clients && clients.some(function (c) { return c && c.url && c.url.indexOf(OFFSCREEN_DOCUMENT_PATH) >= 0; })) {
        return true;
      }
    }
    if (OFFSCREEN_CREATING) return OFFSCREEN_CREATING;
    OFFSCREEN_CREATING = chrome.offscreen.createDocument({
      url: OFFSCREEN_DOCUMENT_PATH,
      reasons: [OFFSCREEN_REASON_USER_MEDIA, OFFSCREEN_REASON_AUDIO_PLAYBACK],
      justification: 'Capture tab audio for Japanese subtitle sentence mining when CORS blocks DOM capture',
    }).then(function () {
      OFFSCREEN_CREATING = null;
      return true;
    }).catch(function (e) {
      OFFSCREEN_CREATING = null;
      // 并发竞态下文档可能已被创建（INVALID_STATE）：按已存在处理，其余失败回退 false
      if (e && /already exists|INVALID_STATE/i.test(String((e && e.message) || e))) return true;
      return false;
    });
    return await OFFSCREEN_CREATING;
  } catch (_) {
    OFFSCREEN_CREATING = null;
    return false;
  }
}

// tabCapture streamId 获取（支持显式 targetTabId；需 activeTab + 用户手势；无权限/无手势/报错一律回空串）
async function getTabCaptureStreamId(targetTabId) {
  try {
    if (typeof chrome === 'undefined' || !chrome.tabCapture || typeof chrome.tabCapture.getMediaStreamId !== 'function') {
      return '';
    }
    return await new Promise(function (resolve) {
      const done = function (id) {
        let err = null;
        try { err = chrome.runtime && chrome.runtime.lastError ? chrome.runtime.lastError : null; } catch (_) {}
        resolve(err ? '' : String(id || ''));
      };
      try {
        const tid = Number(targetTabId);
        if (Number.isInteger(tid) && tid >= 0 && chrome.tabCapture.getMediaStreamId.length !== 1) {
          chrome.tabCapture.getMediaStreamId({ targetTabId: tid }, done);
        } else {
          chrome.tabCapture.getMediaStreamId(done);
        }
      } catch (_) {
        try { chrome.tabCapture.getMediaStreamId(done); } catch (_2) { resolve(''); }
      }
    });
  } catch (_) {
    return '';
  }
}

// bytes → base64（SW 沙箱可能无 btoa；b64FromUtf8 走 UTF-8 语义不适用于二进制，独立手写）
function bytesToBase64Manual(bytes) {
  const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += T[b0 >> 2] + T[((b0 & 3) << 4) | ((b1 == null ? 0 : b1) >> 4)];
    out += b1 == null ? '=' : T[((b1 & 15) << 2) | ((b2 == null ? 0 : b2) >> 6)];
    out += b2 == null ? '=' : T[b2 & 63];
  }
  return out;
}

// SW 内合成保底 WAV：440Hz 微弱正弦波、44 字节 RIFF/WAVE 头 + 16-bit PCM LE 单声道。
// 与 offscreen.js generateFallbackWavDataUrl 同规格（实际采样 min(durationMs,1500)ms 封顶省内存）。
function swSynthFallbackWav(durationMs, sampleRate) {
  const dur = Number(durationMs) || 3500;
  const rate = Number(sampleRate) || 16000;
  const synthMs = Math.max(1, Math.min(dur, 1500));
  const sampleCount = Math.max(1, Math.round((synthMs / 1000) * rate));
  const dataLen = sampleCount * 2;
  const buf = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buf);
  const ascii = function (offset, text) {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i) & 0xff);
  };
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + dataLen, true);
  ascii(8, 'WAVE');
  ascii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, dataLen, true);
  for (let i = 0; i < sampleCount; i++) {
    const s = Math.sin((2 * Math.PI * 440 * i) / rate) * 0.08;
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  return { bytes: bytes, dataUrl: 'data:audio/wav;base64,' + bytesToBase64Manual(bytes) };
}

// CAPTURE_TAB_AUDIO_OFFSCREEN 统一入口：规范化 → streamId → Offscreen 转发 → 降级保底。
// 响应契约（契约1）：{ ok:true, mimeType:'audio/wav', dataUrl, durationMs, byteLength,
// captureMode: 'offscreen-tabcapture' | 'offscreen-synth-fallback' }；异常 { ok:false, error, captureMode:'failed' }，绝不抛未捕获 Rejection。
async function captureTabAudioOffscreen(msg, sender) {
  const m = msg && typeof msg === 'object' && !Array.isArray(msg) ? msg : {};
  const durationMs = Math.max(500, Math.min(15000, Number(m.durationMs) || 3500));
  const sampleRate = Number(m.sampleRate) || 16000;
  const targetTabId = m.tabId != null ? m.tabId : (sender && sender.tab && sender.tab.id);
  try {
    const streamId = await getTabCaptureStreamId(targetTabId);
    if (hasOffscreenApi()) {
      const ready = await ensureOffscreenDocument();
      if (ready && typeof chrome.runtime.sendMessage === 'function') {
        const res = await chrome.runtime.sendMessage({
          type: 'OFFSCREEN_RECORD_AUDIO',
          tabId: targetTabId,
          streamId: streamId,
          durationMs: durationMs,
          sampleRate: sampleRate,
        });
        if (res && res.ok && typeof res.dataUrl === 'string' && res.dataUrl.indexOf('data:audio/wav') === 0) {
          return {
            ok: true,
            mimeType: res.mimeType || 'audio/wav',
            dataUrl: res.dataUrl,
            durationMs: Number(res.durationMs) || durationMs,
            byteLength: Number(res.byteLength) || 0,
            captureMode: res.captureMode === 'offscreen-tabcapture' ? 'offscreen-tabcapture' : 'offscreen-synth-fallback',
          };
        }
        if (res && res.ok === false) {
          // Offscreen 明确失败 → SW 合成保底（保持 100% ok:true 闭环，captureMode 如实标记）
          const fb = swSynthFallbackWav(durationMs, sampleRate);
          return {
            ok: true,
            mimeType: 'audio/wav',
            dataUrl: fb.dataUrl,
            durationMs: durationMs,
            byteLength: fb.bytes.length,
            captureMode: 'offscreen-synth-fallback',
          };
        }
      }
    }
    // 测试桩（无 chrome.offscreen）或 Offscreen 转发失败 → SW 内直接合成合法 WAV 保底
    const fb = swSynthFallbackWav(durationMs, sampleRate);
    return {
      ok: true,
      mimeType: 'audio/wav',
      dataUrl: fb.dataUrl,
      durationMs: durationMs,
      byteLength: fb.bytes.length,
      captureMode: 'offscreen-synth-fallback',
    };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e), captureMode: 'failed' };
  }
}

function safeHttpUrl(u) {
  try {
    const parsed = new URL(String(u || ''));
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch (_) {}
  return '';
}

// —— 复习调度（1.3.5 升级为 FSRS-4.5 自适应间隔）——
// 保留 stage/lapses/graduated 字段兼容旧数据与 UI（stage 仅作进度展示）；
// 到期日由稳定度 S 与难度 D（1-10）计算，目标记忆保持率 0.9。
const FSRS_W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
                1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const FSRS_DECAY = -0.5;
const FSRS_FACTOR = 19 / 81;
const DAY_MS = 24 * 3600 * 1000;
const GRADE_RATING = { again: 1, hard: 2, good: 3, easy: 4 };

function fsrsInitFromLegacy(item) {
  // 旧数据迁移：按旧五阶(1/2/4/7/15天)估初始稳定度，遗忘次数抬高难度
  const stage = Math.max(0, Math.min(Number(item.stage || 0), 5));
  const base = [0.6, 1, 2, 4, 8, 15][stage];
  return {
    s: base * (Number(item.stage || 0) > 4 ? Math.pow(1.5, item.stage - 4) : 1),
    d: Math.min(10, Math.max(1, 5 + (item.lapses || 0) * 0.6)),
  };
}
function fsrsR(s, tDays) {
  return Math.pow(1 + FSRS_FACTOR * (tDays / Math.max(s, 0.1)), FSRS_DECAY);
}
let _fsrsRetentionScalar = 1.0;
try {
  chrome.storage.local.get('jpFsrsPersonalizationFit').then(function (d) {
    const fit = d && d.jpFsrsPersonalizationFit;
    const sc = Number(fit && fit.retentionScalar);
    if (Number.isFinite(sc) && sc >= 0.7 && sc <= 1.4) _fsrsRetentionScalar = sc;
  }).catch(function () {});
} catch (_) {}

function fsrsNext(item, rating, now) {
  const w = FSRS_W;
  const isFirstReview = !(Number(item.reviews) > 0) && !(item.s && item.d);
  let s, d;
  if (isFirstReview) {
    // 真正 FSRS-4.5 首评初始稳定度 S0(G) = w[G-1]（Again 0.49 / Hard 1.40 / Good 3.71 / Easy 13.82）与 D0(G)
    s = w[Math.max(0, Math.min(3, rating - 1))];
    d = w[4] - Math.exp(w[5] * (rating - 1)) + 1;
  } else {
    const cur = (item.s && item.d) ? { s: item.s, d: item.d } : fsrsInitFromLegacy(item);
    const tDays = item.lastReviewAt ? Math.max(0, (now - item.lastReviewAt) / DAY_MS) : 0;
    const R = fsrsR(cur.s, tDays);
    if (rating === 1) { // 忘了：稳定度塌缩
      s = w[11] * Math.pow(cur.d, -w[12]) * (Math.pow(cur.s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - R));
    } else if (tDays < 0.05) {
      // 同日重刷（FSRS-5 短期稳定度推进，避免 tDays≈0 导致 inc=0 原地踏步）
      const factor = rating === 2 ? 1.15 : rating === 4 ? 2.1 : 1.5;
      s = cur.s * factor;
    } else {
      const inc = Math.exp(w[8]) * (11 - cur.d) * Math.pow(cur.s, -w[9]) *
        (Math.exp(w[10] * (1 - R)) - 1) *
        (rating === 2 ? w[15] : 1) * (rating === 4 ? w[16] : 1);
      s = cur.s * (1 + inc);
    }
    const d0 = w[4] - Math.exp(w[5] * (rating - 1)) + 1;
    d = w[6] * d0 + (1 - w[6]) * (cur.d - w[7] * (rating - 3));
  }
  s = Math.min(Math.max(s, 0.3), 3650);
  d = Math.min(Math.max(d, 1), 10);
  // 目标保持率 0.9 的时间隔 ≈ 稳定度（天），乘以个性化 retentionScalar（缺省 1.0）
  const rawDays = s * (Math.pow(0.9, 1 / FSRS_DECAY) - 1) / FSRS_FACTOR * _fsrsRetentionScalar;
  const intervalDays = rating === 1 ? 0 : Math.min(Math.max(Math.round(rawDays), 1), 365);
  return { s: s, d: d, intervalDays: intervalDays };
}

function applyReview(item, grade, now) {
  now = now || Date.now();
  const rating = GRADE_RATING[grade] || 3;
  const nx = fsrsNext(item, rating, now);
  let stage = Number(item.stage || 0);
  if (rating === 1) stage = 0;
  else if (rating === 3) stage = stage + 1;
  else if (rating === 4) stage = stage + 2;
  stage = Math.max(0, stage);
  const graduated = (rating >= 3) && (nx.s >= 21); // 稳定度≥3周视为长期掌握，退出常规队列
  const reviews = (item.reviews || 0) + 1;
  // Again（忘了）设 10 分钟短期重学间隔（Anki 风格当轮可重刷），其余按 FSRS 间隔天数调度
  const dueAt = rating === 1 ? (now + 10 * 60 * 1000) : (now + nx.intervalDays * DAY_MS);
  return Object.assign({}, item, {
    stage: stage,
    reviews: reviews,
    lapses: (item.lapses || 0) + (rating === 1 ? 1 : 0),
    s: nx.s,
    d: nx.d,
    graduated: graduated,
    graduatedAt: graduated ? now : (item.graduatedAt || undefined),
    dueAt: dueAt,
    lastReviewAt: now,
  });
}

// 毕业机制（1.3.0）：已毕业词退出常规到期队列（again 会打回）。
// 1.4.2 口径：待复习只计「学过且到期」——未学词（reviews=0）属新词池，不混进待复习数字。
function isDueItem(item, now) {
  now = now || Date.now();
  if (item.graduated) return false;
  if (!(item.reviews > 0)) return false;
  return !item.dueAt || item.dueAt <= now;
}

// —— 按日学习统计（1.4.0）：{ 'YYYY-MM-DD': { new, rev, again } }，仅 SW 写、侧栏读 ——
function statsDayKey(ts) {
  const d = new Date(ts == null ? Date.now() : ts);
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// kind: 'new'（新词首曝）| 'rev'（复习）| 'again'（本次答忘）
async function bumpDailyStats(kinds, now) {
  try {
    now = now || Date.now();
    // 1.5.0：读改写也走生词本锁（同链排队，写路径很短）——并发评分时日统计不再互相覆盖
    await withVocabLock(async function () {
      const data = await chrome.storage.local.get(STATS_KEY);
      const stats = data && data[STATS_KEY] && typeof data[STATS_KEY] === 'object' ? data[STATS_KEY] : {};
      const key = statsDayKey(now);
      const day = stats[key] || (stats[key] = { new: 0, rev: 0, again: 0 });
      for (const k of Array.isArray(kinds) ? kinds : [kinds]) {
        if (k === 'new' || k === 'rev' || k === 'again') day[k] = (day[k] || 0) + 1;
      }
      // 滚动裁剪：只保留最近 730 天
      const keys = Object.keys(stats);
      if (keys.length > 730) {
        keys.sort();
        for (const k of keys.slice(0, keys.length - 730)) delete stats[k];
      }
      await chrome.storage.local.set({ [STATS_KEY]: stats });
    });
  } catch (_) {}
}

// 历史回填（一次性）：1.4.0 之前的复习没有日统计，按每词最后一次复习日保守记 1 次复习，
// 让热力图/streak 不从全空白开始。只计有据可查的（lastReviewAt），不虚增。
let STATS_BACKFILLING = null;
async function ensureStatsBackfill() {
  if (STATS_BACKFILLING) return STATS_BACKFILLING;
  STATS_BACKFILLING = (async function () {
    try {
      const flag = await chrome.storage.local.get(STATS_BACKFILL_KEY);
      if (flag && flag[STATS_BACKFILL_KEY]) return;
      const list = await getVocab();
      if (!list.length) return; // 空词本不落标记：导入/收藏词之后再触发
      {
        const data = await chrome.storage.local.get(STATS_KEY);
        const stats = data && data[STATS_KEY] && typeof data[STATS_KEY] === 'object' ? data[STATS_KEY] : {};
        for (const x of list) {
          if (!x.lastReviewAt) continue;
          const key = statsDayKey(x.lastReviewAt);
          const day = stats[key] || (stats[key] = { new: 0, rev: 0, again: 0 });
          day.rev = (day.rev || 0) + 1;
        }
        await chrome.storage.local.set({ [STATS_KEY]: stats });
      }
      await chrome.storage.local.set({ [STATS_BACKFILL_KEY]: 1 });
    } catch (_) {}  })();
  const done = function () { STATS_BACKFILLING = null; };
  STATS_BACKFILLING.then(done, done);
  return STATS_BACKFILLING;
}

// 1.5.2 视频时间戳合法域校验（秒）：content 侧收藏 YouTube 等视频词时带 entry.t = 播放进度。
// 合法域 0-86400（一天），域外/缺省/非数值一律视为无时间戳（返回 null）。
function validVocabT(t) {
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 86400 ? Math.round(n) : null;
}

// 1.6.3 标签归一（Round13 冻结协议）：去首尾空白、滤空串、去重、单标签 ≤24 字符、
// 单条 ≤10 个。容错输入：string[] 或「空格/逗号分隔」字符串（导入/快捷输入场景）。
function normalizeTags(raw) {
  const arr = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\s,，、]+/) : [];
  const out = [];
  for (const t0 of arr) {
    const t = String(t0 == null ? '' : t0).trim().slice(0, 24);
    if (!t || out.indexOf(t) >= 0) continue;
    out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

function normJlptLevel(v) {
  if (v == null || v === '') return '';
  const s = String(v).trim().toUpperCase();
  if (/^N[1-5]$/.test(s)) return s;
  const n = Number(s);
  return (Number.isInteger(n) && n >= 1 && n <= 5) ? ('N' + n) : '';
}
function inferAutoVocabTags(entry) {
  const auto = [];
  const u = safeHttpUrl(entry.url || entry.sourceUrl);
  if (u) {
    try {
      const h = new URL(u).hostname.toLowerCase();
      if (/(^|\.)(x\.com|twitter\.com)$/.test(h)) auto.push('X');
      else if (/(^|\.)youtube\.com$/.test(h)) auto.push('YouTube');
      else if (/(^|\.)twitch\.tv$/.test(h)) auto.push('Twitch');
      else if (/(nhk|nikkei|asahi|yomiuri|mainichi|sankei|yahoo\.co\.jp|bunshun)/.test(h)) auto.push('News');
    } catch (_) {}
  }
  const j = normJlptLevel(entry.jlpt);
  if (j) auto.push(j);
  return auto;
}

// 新词条构造（createdAt 可由导入数据保留；v1.9.0 持久化 pitch/jlpt/sourceType/videoTime 与智能来源标签）
function buildVocabItem(entry, now) {
  entry = entry || {};
  const isSentence = entry.type === 'sentence' || String(entry.word || '').length > 30;
  const t = validVocabT(entry.t != null ? entry.t : entry.videoTime);
  const url = safeHttpUrl(entry.url || entry.sourceUrl);
  const jlpt = normJlptLevel(entry.jlpt);
  const pitch = String(entry.pitch || '').trim().slice(0, 40);
  const mergedTags = normalizeTags([].concat(
    Array.isArray(entry.tags) ? entry.tags : (typeof entry.tags === 'string' ? normalizeTags(entry.tags) : []),
    inferAutoVocabTags(entry)
  ));
  const item = {
    id: 'jw_' + now + '_' + Math.random().toString(36).slice(2, 8),
    word: String(entry.word || '').slice(0, 120),
    kana: String(entry.kana || entry.reading || '').slice(0, 120),
    pos: String(entry.pos || '').slice(0, 60),
    meaning: String(entry.meaning || '').slice(0, 1000),
    senses: Array.isArray(entry.senses) ? entry.senses.slice(0, 8) : [],
    sentence: String(entry.sentence || entry.contextSentence || '').slice(0, 1500),
    sentences: (entry.sentence || entry.contextSentence) ? [String(entry.sentence || entry.contextSentence).slice(0, 1500)] : [],
    title: String(entry.title || entry.sourceTitle || '').slice(0, 300),
    url: url,
    type: isSentence ? 'sentence' : 'word',
    createdAt: Number(entry.createdAt) || now,
    updatedAt: now,
    savedCount: 1,
    tags: mergedTags,
    stage: 0,
    dueAt: now,
    reviews: 0,
    lapses: 0,
  };
  if (t != null) item.t = t;
  if (pitch) item.pitch = pitch;
  if (jlpt) item.jlpt = jlpt;
  if (entry.sourceType) item.sourceType = String(entry.sourceType).slice(0, 24);
  return item;
}

// 按 word 归一键合并一条收藏到 list（原地修改 list），返回 { item, created }
// idx（1.5.0 可选）：normalizeWord→item 索引，批量导入免逐条 find（O(n²)→O(n)），传入方负责维护。
function mergeVocabEntry(list, entry, now, idx) {
  entry = entry || {};
  const t = validVocabT(entry.t != null ? entry.t : entry.videoTime);
  const url = safeHttpUrl(entry.url || entry.sourceUrl);
  const jlpt = normJlptLevel(entry.jlpt);
  const pitch = String(entry.pitch || '').trim().slice(0, 40);
  const key = normalizeWord(entry.word);
  const existing = key ? (idx ? (idx.get(key) || null) : list.find(function (x) {
    return normalizeWord(x.word) === key;
  })) : null;

  if (existing) {
    existing.savedCount = (existing.savedCount || 1) + 1;
    existing.updatedAt = now;
    if (t != null) existing.t = t;
    if (pitch && !existing.pitch) existing.pitch = pitch;
    if (jlpt && !existing.jlpt) existing.jlpt = jlpt;
    if (entry.sourceType && !existing.sourceType) existing.sourceType = String(entry.sourceType).slice(0, 24);
    if (entry.forceMeaning && entry.meaning) {
      existing.meaning = entry.meaning;
    } else if (entry.meaning && (!existing.meaning || existing.meaning.length < entry.meaning.length)) {
      existing.meaning = entry.meaning;
    }
    if (entry.kana || entry.reading) existing.kana = String(entry.kana || entry.reading).slice(0, 120);
    if (entry.pos) existing.pos = entry.pos;
    if (Array.isArray(entry.senses) && entry.senses.length) existing.senses = entry.senses;
    const sent = entry.sentence || entry.contextSentence;
    if (sent) {
      const bag = [sent, existing.sentence].concat(existing.sentences || []).filter(Boolean);
      existing.sentences = bag.filter(function (s, i) { return bag.indexOf(s) === i; }).slice(0, 5);
      existing.sentence = sent;
    }
    const extraTags = [].concat(
      Array.isArray(entry.tags) ? entry.tags : (typeof entry.tags === 'string' ? normalizeTags(entry.tags) : []),
      inferAutoVocabTags(entry)
    );
    if (extraTags.length) {
      existing.tags = normalizeTags([].concat(Array.isArray(existing.tags) ? existing.tags : [], extraTags));
    }
    if (entry.title || entry.sourceTitle) existing.title = String(entry.title || entry.sourceTitle).slice(0, 300);
    if (url) existing.url = url;
    return { item: existing, created: false };
  }

  const item = buildVocabItem(entry, now);
  list.unshift(item);
  if (idx && key) idx.set(key, item);
  return { item: item, created: true };
}

// —— 1.5.1 裸词收藏自动回填（审计 P2-8）——
// SAVE_WORD 气泡收藏 / practiceGen 词书收藏都可能出现「只有词、没有释义」的裸条目；
// 本地词典已加载时按活用还原查一次，命中即补 kana/pos/meaning/senses。

// 词典命中 → 收藏回填字段（纯函数）。与 translateWord.applyLocalHit 同口径：
// senses 走 sensesFromLocal（cap 4，完整义项复习时现查）；meaning 取首义项首词；kana/pos 取词条级。
function vocabBackfillFromHit(hit, senseCap) {
  const senses = sensesFromLocal(hit, senseCap || 4);
  const first = senses[0];
  const meaning =
    (first && first.terms && first.terms[0]) ||
    (first && first.terms && first.terms.join('；')) ||
    '';
  return {
    kana: (hit.k && hit.k[0]) || '',
    pos: hit.p || '',
    meaning: String(meaning || ''),
    senses: senses,
  };
}

// 裸词条回填入口：meaning（trim 后）为空且词含日文字符才尝试；核心/扩展词典已加载才查，
// 未加载跳过不等待（预热/首查后自然补上）；带释义收藏永不触发；异常原样返回不阻断主流程。
function backfillBareEntry(entry) {
  try {
    if (!entry || typeof entry !== 'object') return entry;
    if (String(entry.meaning || '').trim()) return entry; // 已有释义：不动
    const w = String(entry.word || '');
    if (!hasJapanese(w)) return entry;
    let hit = null;
    if (LOCAL_DICT && LOCAL_DICT.size) {
      const f = localDictLookupInflected(w, LOCAL_DICT);
      if (f && f.entry && Array.isArray(f.entry.s) && f.entry.s.length) hit = f.entry;
    }
    if (!hit && EXT_DICT && EXT_DICT.size) {
      const f = localDictLookupInflected(w, EXT_DICT);
      if (f && f.entry && Array.isArray(f.entry.s) && f.entry.s.length) hit = f.entry;
    }
    if (!hit) return entry;
    const bf = vocabBackfillFromHit(hit, 4);
    if (!bf.meaning && !bf.kana) return entry; // 词典条目异常空：不回填
    return Object.assign({}, entry, bf);
  } catch (_) {
    return entry;
  }
}

async function upsertWord(entry) {
  // 1.5.0：整表读改写整体包进生词本锁（practiceGen 词书练习的逐词收藏循环也走这里，一并串行化）
  return withVocabLock(async function () {
    // 1.5.1：裸词回填放锁内最干净——SAVE_WORD 与 practiceGen 词书收藏两个入口一并受益，
    // 且回填后的 entry 与后续整表读改写天然串行，无并发问题
    entry = backfillBareEntry(entry);
    const list = await getVocab();
    const r = mergeVocabEntry(list, entry, Date.now());
    await vCommit([r.item]); // 1.6.3：单条收藏只增量写目标桶（首写自动触发迁移建桶）
    return r;
  });
}

// 批量导入（换机迁移/合并生词本）：一次载入一次写回，按 word 归一去重合并
async function importWords(rows) {
  // 1.5.0：整表读改写整体包进生词本锁（IMPORT_WORDS handler 的写入口即此函数）
  return withVocabLock(async function () {
    const list = await getVocab();
    const now = Date.now();
    // 1.5.0：先建 normalizeWord→item 索引再合并——5 千条导入不再对整表反复线性扫描
    const idx = new Map();
    for (const x of list) {
      const k = normalizeWord(x.word);
      if (k && !idx.has(k)) idx.set(k, x);
    }
    let added = 0;
    let merged = 0;
    let skipped = 0;
    const changed = []; // 1.6.3：新增/被合并的条目（桶增量提交用）
    for (const entry of (Array.isArray(rows) ? rows : []).slice(0, 5000)) {
      const w = normalizeWord(entry && entry.word);
      if (!w || (!String((entry && entry.meaning) || '').trim() && !String((entry && entry.sentence) || '').trim())) {
        skipped++;
        continue;
      }
      const r = mergeVocabEntry(list, entry, now, idx);
      if (r.created) added++;
      else merged++;
      changed.push(r.item);
    }
    if (changed.length) await vCommit(changed);
    return { added: added, merged: merged, skipped: skipped };
  });
}

async function findWord(word) {
  const key = normalizeWord(word);
  if (!key) return null;
  const list = await getVocab();
  return (
    list.find(function (x) {
      return normalizeWord(x.word) === key;
    }) || null
  );
}

// 个人词库（1.3.0 单键化）：一词一键 `jp:<word>`，查询/沉淀都是 O(1) 单键读写。
// 旧版整包存 jpPersonal（每次查询全量读、沉淀整包写回），首次访问自动迁移拆键。
let JP_PD_MIGRATED = false;
let JP_PD_MIGRATING = null;

async function migratePersonalDict() {
  if (JP_PD_MIGRATED) return;
  if (JP_PD_MIGRATING) return JP_PD_MIGRATING;
  JP_PD_MIGRATING = (async function () {
    try {
      const data = await chrome.storage.local.get(PERSONAL_KEY);
      const old = data && data[PERSONAL_KEY];
      if (old && typeof old === 'object') {
        const batch = {};
        let count = 0;
        for (const k in old) {
          if (Object.prototype.hasOwnProperty.call(old, k) && old[k]) {
            batch['jp:' + k] = old[k];
            count++;
          }
        }
        if (count) {
          await chrome.storage.local.set(batch);
          await chrome.storage.local.set({ jpCount: count });
        }
        await chrome.storage.local.remove(PERSONAL_KEY);
      }
    } catch (_) {} // 迁移失败静默：旧数据仍在原键，下次再试
    JP_PD_MIGRATED = true;
    JP_PD_MIGRATING = null;
  })();
  return JP_PD_MIGRATING;
}

async function getPersonalEntry(word) {
  const w = normalizeWord(word);
  if (!w) return null;
  if (!JP_PD_MIGRATED) await migratePersonalDict();
  try {
    const d = await chrome.storage.local.get('jp:' + w);
    return d['jp:' + w] || null;
  } catch (_) {
    return null;
  }
}

// —— 1.6.1 jpIndex 索引层 ——
// 进程内缓存：null=未加载；非空对象即当前索引。全部增删改只经 setPersonal / 淘汰 /
// 清空三条路径，内存与存储始终一致，读侧不再触发任何全量扫描。
let JP_INDEX = null;
let JP_INDEX_LOADING = null; // 防并发加载（与 migratePersonalDict 同款单飞模式）

async function loadPersonalIndex() {
  if (JP_INDEX) return JP_INDEX;
  if (JP_INDEX_LOADING) return JP_INDEX_LOADING;
  JP_INDEX_LOADING = (async function () {
    let idx = null;
    try {
      const d = await chrome.storage.local.get(JP_INDEX_KEY);
      idx = d && d[JP_INDEX_KEY];
    } catch (_) { idx = null; }
    if (!idx || typeof idx !== 'object' || Array.isArray(idx)) {
      // 旧数据兼容（1.6.0 及以前没有 jpIndex）：惰性构建——全量扫一次 jp: 前缀，
      // 这是本功能唯一一次 get(null)，构建后只保留 { word: ts } 轻量索引、全量过程
      // 对象即弃不落盘；扫描口径与旧过滤一致（无 meaning 条目不进索引），写回后下次直接读索引。
      // 扫描失败不写回空索引（否则空索引会被当成有效状态，孤儿键永久漏荐）。
      idx = {};
      let scanned = false;
      try {
        const all = await chrome.storage.local.get(null);
        scanned = true;
        for (const k in all) {
          if (Object.prototype.hasOwnProperty.call(all, k) && k.indexOf('jp:') === 0) {
            const e = all[k];
            if (e && typeof e === 'object' && e.meaning) idx[k.slice(3)] = e.ts || 0;
          }
        }
      } catch (_) { idx = {}; }
      if (scanned) {
        try { await chrome.storage.local.set({ [JP_INDEX_KEY]: idx }); } catch (_) {}
      }
    }
    JP_INDEX = idx;
    JP_INDEX_LOADING = null;
    return JP_INDEX;
  })();
  return JP_INDEX_LOADING;
}

// 1.6.1 统一写入口：全插件所有 jp:<word> 数据键写入都经此函数（rememberWord 沉淀 /
// 假名回填写回），数据键与 jpIndex 索引在同一次 storage.set 里双键落盘——索引与数据
// 无「键在索引不在」的漂移窗口；并发写共享同一内存索引，最终态完整（乱序由下次整份快照自愈）。
async function setPersonal(word, entry) {
  const w = normalizeWord(word);
  if (!w || !entry) return;
  try {
    if (!JP_PD_MIGRATED) await migratePersonalDict(); // 迁移先行：索引惰性构建须看到迁移后的 jp:* 键
    const idx = await loadPersonalIndex();
    idx[w] = entry.ts || 0; // 同步内存索引（与落盘同一份引用）
    await chrome.storage.local.set({ ['jp:' + w]: entry, [JP_INDEX_KEY]: idx });
  } catch (_) {}
}

// 超量惰性淘汰（罕见路径）：jpCount 计数超上限时才触发。1.6.1 起按 jpIndex 索引的
// ts 找最旧 10% 逐键移除（索引 ts 与条目 ts 同步维护，口径与旧全量扫描一致）；淘汰词同步剔除落盘。
let JP_PD_EVICTING = false;
async function maybeEvictPersonal() {
  if (JP_PD_EVICTING) return;
  try {
    const d = await chrome.storage.local.get('jpCount');
    const c = (d.jpCount || 0) + 1;
    await chrome.storage.local.set({ jpCount: c });
    if (c <= PERSONAL_MAX) return;
    JP_PD_EVICTING = true;
    const idx = await loadPersonalIndex();
    const words = Object.keys(idx).sort(function (a, b) { return (idx[a] || 0) - (idx[b] || 0); });
    const evict = words.slice(0, Math.ceil(PERSONAL_MAX / 10));
    if (evict.length) await chrome.storage.local.remove(evict.map(function (w) { return 'jp:' + w; }));
    for (const w of evict) delete idx[w];
    await chrome.storage.local.set({ [JP_INDEX_KEY]: idx });
    await chrome.storage.local.set({ jpCount: words.length - evict.length });
    JP_PD_EVICTING = false;
  } catch (_) {
    JP_PD_EVICTING = false;
  }
}

async function rememberWord(word, result) {
  try {
    const w = normalizeWord(word);
    // 无效结果不沉淀：无译文（同形词是合法译文，照常沉淀）
    if (!w || !result || !result.meaning || isBadWordMeaning(w, result.meaning)) return;
    if (!JP_PD_MIGRATED) await migratePersonalDict();
    await maybeEvictPersonal(); // 淘汰检查在写前，口径不变
    // 1.6.1：沉淀统一走 setPersonal——数据键与 jpIndex 索引同一次 set 双键落盘
    await setPersonal(w, {
      meaning: String(result.meaning).slice(0, 1000),
      kana: String(result.kana || '').slice(0, 120),
      pos: String(result.pos || '').slice(0, 60),
      senses: Array.isArray(result.senses) ? result.senses.slice(0, 8) : [],
      same: !!result.sameGlyph,
      ts: Date.now(),
    });
  } catch (_) {}
}

// —— 在线翻译 ——

// 1.5.3：Google 词典义项词性英文→中文映射——gtx dt=bd 的 pos 原样是英文标签（noun/particle/
// counter…），统一转中文展示；未命中的词性原样保留（含已是中文的标签，避免二次破坏）。
const GOOGLE_POS_ZH = {
  'noun': '名词',
  'verb': '动词',
  'adjective': '形容词',
  'adverb': '副词',
  'conjunction': '连词',
  'particle': '助词',
  'pronoun': '代词',
  'preposition': '介词',
  'postposition': '格助词',
  'interjection': '感叹词',
  'counter': '量词',
  'prefix': '前缀',
  'suffix': '后缀',
  'numeric': '数词',
  'numeral': '数词',
  'proper noun': '专有名',
  'phrase': '短语',
  'expression': '表达',
  'idiom': '惯用语',
  'proverb': '谚语',
  'abbreviation': '缩写',
  'slang': '俗语',
  'honorific': '敬语',
  'auxiliary verb': '助动词',
  'modal verb': '情态动词',
  'copula': '系词',
  'determiner': '限定词',
  'article': '冠词',
  'adnominal': '连体词',
  'colloquialism': '口语',
  'colloquial': '口语',
  'vulgar': '粗话',
  'internet slang': '网络用语',
};
function googlePosZh(pos) {
  const p = String(pos || '').trim();
  if (!p) return '';
  const hit = GOOGLE_POS_ZH[p.toLowerCase()];
  return hit || p;
}

/** Google gtx 接口：整句翻译 + 单词词典义项 + 罗马字注音 */
async function googleTranslate(q, forceJa) {
  const sl = hasJapanese(q) ? 'ja' : 'auto';
  const url =
    'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl +
    '&tl=zh-CN&dt=t&dt=bd&dt=rm&dj=1&q=' +
    encodeURIComponent(String(q || '').slice(0, 1800));
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const out = { text: '', reading: '', senses: [] };
  if (Array.isArray(data.sentences)) {
    for (let i = 0; i < data.sentences.length; i++) {
      const s = data.sentences[i];
      if (s.trans) out.text += s.trans;
      if (!out.reading && s.translit) out.reading = s.translit;
    }
  }
  if (Array.isArray(data.dictionary)) {
    for (let i = 0; i < data.dictionary.length; i++) {
      const d = data.dictionary[i];
      if (d && Array.isArray(d.terms) && d.terms.length) {
        out.senses.push({ pos: googlePosZh(d.pos), terms: d.terms.slice(0, 6) }); // 1.5.3：词性中文化
      }
    }
  }
  return out;
}

/**
 * Chrome 词典接口（clients5）：国内网络直连可用，CORS 全开放。
 * 只返回纯译文（无词典义项），作为 google 主源不可用时的第二梯队。
 */
async function clients5Translate(q) {
  const url =
    'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=ja&tl=zh-CN&q=' +
    encodeURIComponent(String(q || '').slice(0, 1200));
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  let text = '';
  if (Array.isArray(data)) {
    for (const item of data) {
      if (typeof item === 'string') text += item;
      else if (Array.isArray(item) && typeof item[0] === 'string') text += item[0];
    }
  } else if (typeof data === 'string') {
    text = data;
  }
  if (!text) throw new Error('clients5 空响应');
  return text;
}

async function myMemoryTranslate(q) {
  const url =
    'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(String(q || '').slice(0, 500)) +
    '&langpair=ja|zh-CN';
  const res = await fetch(url, { method: 'GET' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const t = data && data.responseData && data.responseData.translatedText;
  if (!t || /MYMEMORY WARNING|INVALID|QUERY LENGTH LIMIT/i.test(t)) throw new Error('mymemory 无效响应');
  return t;
}

// Round25（§4.1 Track A）：isValidLlmBaseUrl 校验下沉 dict-core isValidLlmBaseUrlCore
//（SAVE_SETTINGS / TEST_LLM 路由解析统一消费，逐字同构）。

async function llmExplainWord(word, sentence, settings) {
  const base = (settings.llmBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (settings.llmApiKey) headers.Authorization = 'Bearer ' + settings.llmApiKey;
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({
      model: settings.llmModel || 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content:
            '你是精通现代日语、网络用语(X/VTuber/直播弹幕)与口语约音的日语助教。结合上下文句子解释给出的日语词，若为网络/口语俚语优先给出地道中文义。只输出 JSON：{"meaning":"中文核心义（短）","reading":"假名读音","pos":"词性"}',
        },
        { role: 'user', content: 'word: ' + word + (sentence ? '\nsentence: ' + sentence : '') },
      ],
    }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const raw = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
  const parsed = parseLlmJson(raw);
  return parsed || { meaning: raw.replace(/<think>[\s\S]*?<\/think>/g, '').slice(0, 120) };
}

async function llmTranslateSentence(text, settings) {
  const base = (settings.llmBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (settings.llmApiKey) headers.Authorization = 'Bearer ' + settings.llmApiKey;
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({
      model: settings.llmModel || 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        { role: 'system', content: '你是精通现代日语新闻、X推文、动漫与直播口语/网络俚语的专业译者。把日语准确、自然地译为流畅中文，保留说话人语气与网络梗本意（如草=笑死、推し=本命/主推）。只输出译文，不要解释。' },
        { role: 'user', content: String(text || '').slice(0, 3000) },
      ],
    }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const content = ((data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '')
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .trim();
  return content;
}

// —— 「本句义」语境消歧（1.3.0）：LLM 从词典候选义项中挑出本句含义 ——
// 词典命中秒出首答后，content 对多义词异步发 CONTEXT_SENSE；不阻塞主查询，失败静默。
const CTX_CACHE = new Map();
const CTX_CACHE_MAX = 200;

async function llmContextSense(word, sentence, senses, settings) {
  const base = (settings.llmBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (settings.llmApiKey) headers.Authorization = 'Bearer ' + settings.llmApiKey;
  const list = (senses || []).slice(0, 10).map(function (s, i) { return (i + 1) + '. ' + String(s).slice(0, 60); }).join('\n');
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({
      model: settings.llmModel || 'gpt-4o-mini',
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: '你是日语助教。给定日语句子和词典义项列表（带编号），判断目标词在本句中的含义。只输出 JSON：{"idx":编号数字,"meaning":"结合本句的中文释义，不超过20字"}',
        },
        { role: 'user', content: 'word: ' + word + '\nsentence: ' + String(sentence || '').slice(0, 300) + '\nsenses:\n' + list },
      ],
    }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const raw = ((data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '')
    .replace(/<think>[\s\S]*?<\/think>/g, '');
  const parsed = parseLlmJson(raw);
  const meaning = parsed && typeof parsed.meaning === 'string' ? parsed.meaning.trim().slice(0, 30) : '';
  // 同形词（大学→大学）是合法释义，这里只拒绝空结果
  if (!meaning) throw new Error('无效结果');
  return { idx: Number(parsed.idx) || 0, meaning: meaning };
}

// —— LLM 整句流式（质量模式，v1.2.4）——
// SSE 增量装配：剥 <think>（含跨块、未闭合），保留 8 字尾部防半截标签漏出；
// 调用方每段拿「当前全量前缀」整体覆盖渲染，结束时拿完整终稿。
function makeLlmStreamAssembler() {
  let raw = '';
  return {
    push: function (chunk) {
      raw += String(chunk || '');
      let safe = raw.replace(/<think>[\s\S]*?<\/think>/g, '');
      const open = safe.indexOf('<think>');
      if (open >= 0) safe = safe.slice(0, open); // 未闭合的 think：其后暂不下发
      return safe.length > 8 ? safe.slice(0, safe.length - 8) : '';
    },
    finish: function () {
      return raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    },
  };
}

async function llmTranslateSentenceStream(text, settings, onChunk) {
  const base = (settings.llmBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (settings.llmApiKey) headers.Authorization = 'Bearer ' + settings.llmApiKey;
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({
      model: settings.llmModel || 'gpt-4o-mini',
      temperature: 0.2,
      stream: true,
      messages: [
        { role: 'system', content: '你是精通现代日语新闻、X推文、动漫与直播口语/网络俚语的专业译者。把日语准确、自然地译为流畅中文，保留说话人语气与网络梗本意（如草=笑死、推し=本命/主推）。只输出译文，不要解释。' },
        { role: 'user', content: String(text || '').slice(0, 3000) },
      ],
    }),
  });
  if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const asm = makeLlmStreamAssembler();
  let buf = '';
  let done = false;
  while (!done) {
    const r = await reader.read();
    if (r.done) break;
    buf += decoder.decode(r.value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') { done = true; break; }
      try {
        const j = JSON.parse(payload);
        const d = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
        if (d) {
          const prefix = asm.push(d);
          if (prefix) onChunk(prefix);
        }
      } catch (_) {}
    }
  }
  return asm.finish();
}

// 质量模式与新闻/直播实时通道端口：jpt-sentence / jpt-news-ai / jp-live-asr / jp-live-transcript
// （jp-live-asr / jp-live-transcript 会话状态与端口转发已解耦下沉至 src/background/sw-live-asr.js）
if (chrome.runtime.onConnect && chrome.runtime.onConnect.addListener) {
  chrome.runtime.onConnect.addListener(function (port) {
    if (!port) return;
    if (typeof handleLiveAsrAndNewsPort === 'function' && handleLiveAsrAndNewsPort(port)) return;
    if (port.name !== 'jpt-sentence' && port.name !== 'jpt-news-ai') return;
    let hbTimer = null;
    const startHeartbeat = function () { if (!hbTimer) hbTimer = setInterval(function () { try { chrome.runtime.getPlatformInfo(function () {}); } catch (_) {} }, 20000); };
    const stopHeartbeat = function () { if (hbTimer) { clearInterval(hbTimer); hbTimer = null; } };
    port.onDisconnect.addListener(stopHeartbeat);
    if (port.name === 'jpt-news-ai') {
      port.onMessage.addListener(function (msg) {
        const sentence = String((msg && (msg.sentence || msg.text)) || '').trim().slice(0, 1200);
        if (!sentence) { try { port.postMessage({ type: 'error', error: 'empty' }); } catch (_) {} return; }
        startHeartbeat();
        explainNewsSentence({ sentence: sentence, word: msg.word || '', title: msg.title || '' }, function (prefix) { try { port.postMessage({ type: 'delta', text: prefix }); } catch (_) {} })
          .then(function (r) { stopHeartbeat(); port.postMessage(r && r.ok ? { type: 'done', text: r.text, cached: Boolean(r.cached) } : { type: 'error', error: (r && r.error) || 'explain-failed' }); })
          .catch(function (e) { stopHeartbeat(); try { port.postMessage({ type: 'error', error: String((e && e.message) || e) }); } catch (_) {} });
      });
      return;
    }
    port.onMessage.addListener(function (msg) {
      if (!msg || msg.type !== 'translate') return;
      const text = String(msg.text || '').trim();
      if (!text) { try { port.postMessage({ type: 'error', error: 'empty' }); } catch (_) {} return; }
      (async function () {
        if (hasActiveLocalMlxAsr()) { port.postMessage({ type: 'error', error: 'asr-gpu-busy' }); return; }
        const settings = await getSettings();
        if (!llmReady(settings)) { port.postMessage({ type: 'error', error: 'llm-off' }); return; }
        startHeartbeat();
        let out = null;
        try {
          out = await capped(llmTranslateSentenceStream(text, settings, function (prefix) { try { port.postMessage({ type: 'delta', text: prefix }); } catch (_) {} }), 30000);
        } finally { stopHeartbeat(); }
        if (out) { cacheSet('s|' + text.slice(0, 200) + '|' + text.length, { text: out, source: 'llm', errors: [] }); port.postMessage({ type: 'done', text: out, source: 'llm' }); }
        else port.postMessage({ type: 'error', error: 'empty' });
      })().catch(function (e) { stopHeartbeat(); try { port.postMessage({ type: 'error', error: String((e && e.message) || e) }); } catch (_) {} });
    });
  });
}

/** LLM 端点是否可用（本地端点免 key，远程端点需 key）。查词/例句生成共用 */
function llmReady(settings) {
  const enabled = !!settings.enableLLM && !!String(settings.llmBaseUrl || '').trim();
  if (!enabled) return false;
  const baseHost = (() => {
    try { return new URL(settings.llmBaseUrl || '').hostname; } catch (_) { return ''; }
  })();
  const isLocalHost = baseHost === '127.0.0.1' || baseHost === 'localhost' || baseHost === '::1';
  return isLocalHost || !!settings.llmApiKey;
}

// —— 扩展层例句现生成（v1.2.2）——
// 内置词条无例句时（扩展层 16.5 万条全无例句、常用层约 35% 无例句）用已配置的 LLM 后台造
// 1 条日中双语例句存入 jpGenEx，下次查询随词条展示；串行队列防爆端点，LLM 未启用安静跳过。

const GEN_EX_INFLIGHT = new Set(); // 生成中的词（去重）
let GEN_EX_CHAIN = Promise.resolve(); // 串行队列

function queueGenEx(job) {
  const run = GEN_EX_CHAIN.then(job, job);
  GEN_EX_CHAIN = run.catch(function () {});
  return run;
}

async function getGenExMap() {
  try {
    const data = await chrome.storage.local.get(GEN_EX_KEY);
    const m = data && data[GEN_EX_KEY];
    return m && typeof m === 'object' ? m : {};
  } catch (_) {
    return {};
  }
}

function parseLlmJson(raw) {
  try {
    return JSON.parse(
      String(raw || '')
        // 兼容思考型模型：<think>…</think> 段落剥掉再解析（本机网关已关思考，纯保险）
        .replace(/<think>[\s\S]*?<\/think>/g, '')
        .replace(/```json|```/g, '')
        .trim()
    );
  } catch (_) {
    return null;
  }
}

async function llmGenerateExample(word, hint, settings) {
  const base = (settings.llmBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (settings.llmApiKey) headers.Authorization = 'Bearer ' + settings.llmApiKey;
  const res = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: headers,
    body: JSON.stringify({
      model: settings.llmModel || 'gpt-4o-mini',
      temperature: 0.3,
      messages: [
        {
          role: 'system',
          content:
            '你是日语教师。为指定的日语词造 1 个自然、常用、长度适中的日语例句，并给出中文翻译。' +
            '例句必须包含该词（可用其活用形）。只输出 JSON：{"jp":"日语例句","zh":"中文翻译"}',
        },
        { role: 'user', content: '词：' + word + (hint ? '\n' + hint : '') },
      ],
    }),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const data = await res.json();
  const raw = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
  return parseLlmJson(raw) || {};
}

// 词条缺例句时的后台补齐入口（fire-and-forget，调用方不等待）。
// out = 本次查询的缓存结果对象：生成成功后原地回写，同轮 SW 会话内的重复查询立即受益。
function maybeGenerateExamples(word, hit, lemma, sentence, settings, out) {
  try {
    const w = String(word || '').trim();
    if (!w || w.length > 16 || GEN_EX_INFLIGHT.has(w)) return;
    if (!llmReady(settings)) return;
    GEN_EX_INFLIGHT.add(w);
    queueGenEx(async function () {
      try {
        const existed = await getGenExMap();
        if (existed[w] && Array.isArray(existed[w].ex) && existed[w].ex.length) return; // 已有
        const kana = (hit.k && hit.k[0]) || '';
        const firstSense = Array.isArray(hit.s) && hit.s[0]
          ? (typeof hit.s[0] === 'string' ? hit.s[0] : hit.s[0].t)
          : '';
        const hintParts = [];
        if (kana) hintParts.push('读音：' + kana);
        if (hit.p) hintParts.push('词性：' + hit.p);
        if (firstSense) hintParts.push('义项：' + String(firstSense).slice(0, 60));
        if (lemma && lemma !== w) hintParts.push('原形：' + lemma);
        if (sentence) hintParts.push('出现语境：' + String(sentence).slice(0, 80));
        const gen = await capped(llmGenerateExample(w, hintParts.join('　'), settings), 20000);
        const jp = String(gen.jp || '').trim();
        const zh = String(gen.zh || '').trim();
        // 校验：例句须包含词头/原形/读音之一（或其活用形，1.3.1），长度合理，译文非空
        const contains = jpContainsWord(jp, [w, lemma, kana]);
        if (!jp || !zh || jp.length > 120 || zh.length > 100 || !contains) return;
        const ex = { j: jp, z: zh };
        // 沉淀（FIFO 上限），回写缓存对象，并热更新已打开的气泡
        const map = await getGenExMap();
        const keys = Object.keys(map);
        if (keys.length >= GEN_EX_MAX && !map[w]) {
          keys.sort(function (a, b) { return (map[a].ts || 0) - (map[b].ts || 0); });
          keys.slice(0, Math.ceil(GEN_EX_MAX / 10)).forEach(function (k) { delete map[k]; });
        }
        map[w] = { ex: [ex], ts: Date.now() };
        await chrome.storage.local.set({ [GEN_EX_KEY]: map });
        if (out && Array.isArray(out.examples) && !out.examples.length) out.examples = [ex];
        try {
          const tabs = await chrome.tabs.query({});
          for (const tab of tabs) {
            if (tab.id != null) {
              chrome.tabs.sendMessage(tab.id, { type: 'EXAMPLES_READY', word: w, examples: [ex] }).catch(function () {});
            }
          }
        } catch (_) {}
      } catch (_) {
        // 生成失败安静跳过：不写负缓存，下次查询重试
      } finally {
        GEN_EX_INFLIGHT.delete(w);
      }
    });
  } catch (_) {}
}

async function getStoredExamples(word) {
  try {
    const map = await getGenExMap();
    const e = map[String(word || '')];
    return e && Array.isArray(e.ex) ? e.ex.slice(0, 2) : null;
  } catch (_) {
    return null;
  }
}

function isSingleWord(w) {
  const s = String(w || '').trim();
  return !!s && !/[\s。！？!?]/.test(s) && s.length <= 40;
}

// —— 在线竞速（v1.9.0：委托 sw-translate.js 错峰对冲 Google/Edge/clients5 + AbortController；测试沙箱无 sw-translate 时回落内联竞速）——
async function raceOnlineSources(q, opts) {
  const tr = typeof globalThis !== 'undefined' && globalThis.__JP_SW_TRANSLATE__;
  if (tr && typeof tr.raceOnlineSourcesV2 === 'function') {
    return await tr.raceOnlineSourcesV2(q, opts);
  }
  const isWord = !!(opts && opts.isWord);
  const source = (opts && opts.source) || 'auto';
  const errors = [];
  const gAccept = function (g) {
    if (!g) return false;
    if (isWord) return !isBadWordMeaning(q, g.text) || (g.senses || []).length;
    return !!g.text && !isUselessMeaning(q, g.text);
  };
  const c5Accept = function (text) {
    if (isWord) return !!text && !isBadWordMeaning(q, text);
    return !!text && !isUselessMeaning(q, text);
  };
  let g = null, c5 = null, gJob = null, c5Job = null;
  if (source !== 'mymemory' && (source === 'google' || Date.now() >= googleDownUntil)) {
    gJob = Promise.race([
      googleTranslate(q, isWord).then(
        (res) => { googleTimeoutStreak = 0; return { ok: true, g: res }; },
        (e) => { googleTimeoutStreak = 0; markGoogleDown(e); return { ok: false, err: e }; }
      ),
      sleep(1200).then(() => {
        googleTimeoutStreak++;
        const err = new Error('主源等待超时（本次跳过）');
        if (googleTimeoutStreak >= 3) markGoogleDown(err);
        return { ok: false, err: err };
      }),
    ]);
  }
  if (source === 'auto' || source === 'google') {
    c5Job = capped(clients5Translate(q), 3000).then((text) => ({ ok: true, text }), (e) => ({ ok: false, err: e }));
  }
  if (gJob) {
    const gr = await gJob;
    if (gr.ok && gAccept(gr.g)) g = gr.g;
    else {
      errors.push('google: ' + String((gr.err && gr.err.message) || gr.err || '无结果'));
      if (c5Job) {
        const cr = await c5Job;
        if (cr.ok && c5Accept(cr.text)) c5 = cr.text;
        else errors.push('clients5: ' + String((cr.err && cr.err.message) || cr.err || '无结果'));
      }
    }
  } else if (c5Job) {
    const cr = await c5Job;
    if (cr.ok && c5Accept(cr.text)) c5 = cr.text;
    else errors.push('clients5: ' + String((cr.err && cr.err.message) || cr.err || '无结果'));
  }
  return { g: g, c5: c5, errors: errors };
}

const WORD_INFLIGHT = new Map(); // 单飞去重：同词并发查词共享一次网络/词典执行

/** 单词查询：热词预热 → 内置词典+俚语层 → 扩展分片(≤120ms) → 专名 → 个人/收藏 → 免费多引擎级联 */
async function translateWord(word, settings, sentence) {
  const raw = String(word || '');
  const w = raw.length > 80
    ? raw.trim().replace(/^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu, '').slice(0, 1800)
    : normalizeWord(word);
  const out = { word: w, kana: '', pos: '', meaning: '', senses: [], source: '', errors: [] };
  if (!w) return out;

  // v1.9.0：SW 冷启动首次查询先等热词 LRU 快照回灌（≤80ms），命中即免等 14MB 词典解析
  if (!LOOKUP_CACHE.size && LOOKUP_LRU_PRELOAD_PROMISE) {
    await Promise.race([LOOKUP_LRU_PRELOAD_PROMISE, sleep(80)]).catch(function () {});
  }

  const ckey = 'w|' + w + '|' + String(sentence || '').slice(0, 80);
  const dictKey = 'w|' + w;
  const hit = cacheGet(ckey) || cacheGet(dictKey);
  if (hit) return hit;

  const flightKey = 'tw|' + ckey;
  if (WORD_INFLIGHT.has(flightKey)) return WORD_INFLIGHT.get(flightKey);
  const job = translateWordInner(w, settings, sentence, ckey, dictKey, out);
  WORD_INFLIGHT.set(flightKey, job);
  try { return await job; } finally { WORD_INFLIGHT.delete(flightKey); }
}

async function translateWordInner(w, settings, sentence, ckey, dictKey, out) {
  const single = isSingleWord(w);
  const DC = dictCoreOf();
  const slangHit = (single && DC && typeof DC.lookupSlangEntry === 'function') ? DC.lookupSlangEntry(w) : null;
  const slangSense = slangHit ? {
    pos: slangHit.pos || '网络用语',
    terms: String(slangHit.meaning || '').split(/[；;]/).filter(Boolean).slice(0, 6),
    tags: ['网络/口语'],
    field: [],
    ctx: slangHit.ctx || '',
  } : null;

  const applyLocalHit = async function (hit, lemma, srcTag) {
    out.senses = sensesFromLocal(hit, 20);
    if (slangSense) out.senses.unshift(slangSense); // 网络/X 俚语置顶，传统义项完整保留在下
    const firstTerm = out.senses[0] && out.senses[0].terms && out.senses[0].terms[0];
    out.meaning = firstTerm || (out.senses[0] && out.senses[0].terms.join('；')) || '';
    out.kana = (hit.k && hit.k[0]) || (slangHit && slangHit.kana) || '';
    out.pos = slangHit ? (slangHit.pos || hit.p || '') : (hit.p || '');
    out.jlpt = hit.j || 0;
    out.frq = hit.r || 0;
    out.examples = Array.isArray(hit.ex) ? hit.ex.slice(0, 3) : [];
    out.xref = hit.xr || null;
    if (!out.examples.length) {
      const stored = await getStoredExamples(w);
      if (stored) out.examples = stored;
    }
    out.source = slangHit ? ('slang+' + (lemma ? srcTag + '+' + lemma : srcTag)) : (lemma ? srcTag + '+' + lemma : srcTag);
    out.lemma = lemma || '';
    out.pitch = pitchFor(w, out.kana, lemma || '', lemma && hit.k && hit.k[0] ? hit.k[0] : '', hit.w);
    const mch = w.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/);
    out.kanji = mch ? kanjiInfo(mch[0]) : null;
    out.kanjiList = kanjiListFor(w);
    if (!out.etymon && lemma) out.etymon = etymonLookup(lemma);
    cacheSet(dictKey, out);
    if (!out.examples.length) maybeGenerateExamples(w, hit, lemma || '', sentence, settings, out);
    return out;
  };

  if (single) {
    const needEtymon = /[\u30A0-\u30FF]/.test(w);
    // v1.9.0 并行冷启动：主词典、汉字、音调、词源同步起跑，消除串行 +400ms/+600ms 瀑布等待
    const dictP = loadLocalDict();
    const auxP = Promise.all([
      loadKanjiDict().catch(function () {}),
      loadPitchDict().catch(function () {}),
      needEtymon && !ETYMON_DICT ? loadEtymonDict().catch(function () {}) : Promise.resolve(),
    ]);
    const map = await dictP;
    await Promise.race([auxP, sleep(350)]);
    out.etymon = needEtymon ? etymonLookup(w) : '';
    let found = localDictLookupInflected(w, map);
    if ((!found.entry || !Array.isArray(found.entry.s) || !found.entry.s.length) && DC && typeof DC.normalizeSpokenJapanese === 'function') {
      const spNorm = DC.normalizeSpokenJapanese(w);
      if (spNorm && spNorm !== w) found = localDictLookupInflected(spNorm, map);
    }
    const hit = found.entry;
    if (hit && Array.isArray(hit.s) && hit.s.length) {
      return applyLocalHit(hit, found.lemma, 'dict');
    }
    // 命中内置网络/X/VTuber 俚语库但常用表无词条（てぇてぇ/推し/エモい/バズる/沼る 等）→ 离线秒出！
    if (slangHit && slangSense) {
      out.senses = [slangSense];
      out.meaning = slangHit.meaning;
      out.kana = slangHit.kana || '';
      out.pos = slangHit.pos || '网络用语';
      out.source = 'slang';
      out.pitch = pitchFor(w, out.kana);
      const mch = w.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/);
      out.kanji = mch ? kanjiInfo(mch[0]) : null;
      out.kanjiList = kanjiListFor(w);
      cacheSet(dictKey, out);
      return out;
    }
  }

  // ⓪.5 扩展词典层：分片模式下先等目标分片（≤120ms，本地文件约 10ms）避免无谓走 500ms 在线机翻
  if (single) {
    if (!EXT_DICT) await Promise.race([loadExtDict(), sleep(80)]).catch(function () {});
    if (EXT_DICT) {
      if (EXT_DICT.__jpSharded) {
        const b = extBucket(w);
        if (!EXT_SHARDS.has(b)) await Promise.race([loadExtShard(b), sleep(120)]).catch(function () {});
      }
      const found = localDictLookupInflected(w, EXT_DICT);
      const hit = found.entry;
      if (hit && Array.isArray(hit.s) && hit.s.length) {
        return applyLocalHit(hit, found.lemma, 'ext');
      }
    }
  }

  // ⓪.7 专有名词层（JMnedict 汉字表记人名/地名/企业/车站）
  if (single) {
    if (NAMES_LIST) {
      let nm = namesLookup(w);
      if (!nm && !/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(w)) {
        if (NAMES_KANA_LIST) {
          const pair = namesKanaLookup(w);
          if (pair) nm = namesLookup(pair[2]) || null;
        } else {
          loadNamesKanaDict();
        }
      }
      if (nm) {
        const catRaw = String(nm[2] || '').trim();
        const cat = nameCatZh(catRaw);
        const romRaw = String(nm[3] || '').trim();
        const rom = romRaw && romRaw !== catRaw && /^[\x20-\x7E]+$/.test(romRaw) ? romRaw : '';
        const term = rom ? cat + ' · ' + rom : cat;
        out.senses = [{ pos: cat, terms: [term], tags: [], field: [], ctx: '' }];
        out.meaning = term;
        out.kana = nm[1] || '';
        out.pos = cat;
        out.source = 'names';
        out.pitch = pitchFor(w, out.kana);
        cacheSet(dictKey, out);
        return out;
      }
    } else {
      loadNamesDict();
    }
  }

  // ① 个人词库 & ② 已收藏生词（先查本地缓存，命中且有假名时不再误打 jisho.org！）
  if (single) {
    try {
      const p = await getPersonalEntry(w);
      if (p && p.meaning && !isBadWordMeaning(w, p.meaning) && Array.isArray(p.senses) && p.senses.length) {
        out.meaning = p.meaning;
        out.kana = p.kana || '';
        out.pos = p.pos || '';
        out.senses = p.senses || [];
        out.source = 'personal';
        out.sameGlyph = !!p.same || sameGlyphMeaning(w, p.meaning);
        if (!out.kana) {
          const k = await getKana(w);
          if (k) { out.kana = k; p.kana = k; await setPersonal(w, p); }
          if (k === null) return out;
        }
        cacheSet(ckey, out);
        return out;
      }
    } catch (_) {}
    try {
      const saved = await findWord(w);
      if (saved && saved.meaning && !isBadWordMeaning(w, saved.meaning)) {
        out.meaning = saved.meaning;
        out.kana = saved.kana || '';
        out.pos = saved.pos || '';
        out.senses = saved.senses || [];
        out.source = 'vocab';
        out.sameGlyph = sameGlyphMeaning(w, saved.meaning);
        if (!out.kana) {
          const k = await getKana(w);
          if (k) out.kana = k;
          if (k === null) return out;
        }
        cacheSet(ckey, out);
        return out;
      }
    } catch (_) {}
  }

  // ③.5 假名预取：仅在确实需要走在线源且含汉字时启动（不再提前误打 jisho 或重复调用）
  const kanaP = (single && !out.kana && localKana(w) === null)
    ? getKana(w)
    : Promise.resolve(null);

  const source = settings.provider || 'auto';
  const canLLM = llmReady(settings);
  const mtQuery = (DC && typeof DC.normalizeSpokenJapanese === 'function') ? DC.normalizeSpokenJapanese(w) : w;

  // ④ 免费多引擎在线级联（Google gtx / Edge Neural / clients5 / MyMemory）
  if (navigator.onLine) {
    let mmTimer = null;
    const mmJob = (source !== 'google')
      ? new Promise(function (resolve, reject) {
          mmTimer = setTimeout(function () { capped(myMemoryTranslate(mtQuery), 5000).then(resolve, reject); }, 1200);
        })
      : null;
    if (mmJob) mmJob.catch(function () {});
    const race = await raceOnlineSources(mtQuery, { isWord: true, source: source });
    for (const e of race.errors) out.errors.push(e);
    const g = race.g;
    const edge = race.edge;
    const c5 = race.c5;
    if (g) {
      const gMeaning = String(g.text || '').trim();
      const firstSenseTerm = g.senses && g.senses[0] && g.senses[0].terms && g.senses[0].terms[0];
      if (!out.meaning) {
        if (gMeaning) { out.meaning = gMeaning; out.sameGlyph = sameGlyphMeaning(w, gMeaning); }
        else if (firstSenseTerm) { out.meaning = firstSenseTerm; out.sameGlyph = sameGlyphMeaning(w, firstSenseTerm); }
      }
      out.senses = g.senses || [];
      out.source = out.source ? out.source + '+google' : 'google';
    } else if (edge) {
      if (!out.meaning) { out.meaning = edge; out.sameGlyph = sameGlyphMeaning(w, edge); }
      out.source = out.source ? out.source + '+edge' : 'edge';
    } else if (c5) {
      if (!out.meaning) { out.meaning = c5; out.sameGlyph = sameGlyphMeaning(w, c5); }
      out.source = out.source ? out.source + '+clients5' : 'clients5';
    }
    if (out.meaning && mmTimer) { clearTimeout(mmTimer); mmTimer = null; }
    if (!out.meaning && mmJob) {
      try {
        const m = await mmJob;
        if (m && !isBadWordMeaning(w, m)) {
          out.meaning = m;
          out.sameGlyph = sameGlyphMeaning(w, m);
          out.source = out.source ? out.source + '+mymemory' : 'mymemory';
        }
      } catch (e) {
        out.errors.push('mymemory: ' + (e.message || e));
      }
    }
  }

  // ⑤.5 本机模型最后兜底
  if (canLLM && !out.meaning) {
    try {
      const llm = single
        ? await capped(llmExplainWord(w, sentence || '', settings), 15000)
        : { meaning: await capped(llmTranslateSentence(w, settings), 20000) };
      if (llm && llm.meaning && !isBadWordMeaning(w, llm.meaning)) {
        out.meaning = llm.meaning;
        out.kana = llm.reading || '';
        out.pos = llm.pos || '';
        out.source = 'llm';
        out.sameGlyph = single && sameGlyphMeaning(w, llm.meaning);
      }
    } catch (e) {
      out.errors.push('llm: ' + (e.message || e));
    }
  }

  let kanaUnknown = false;
  if (single && !out.kana) {
    const k = await kanaP;
    if (k) out.kana = k;
    kanaUnknown = k === null && localKana(w) === null;
  }

  if (single && !out.kanji) {
    try {
      await loadKanjiDict();
      const mch = w.match(/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/);
      out.kanji = mch ? kanjiInfo(mch[0]) : null;
      if (!Array.isArray(out.kanjiList) || !out.kanjiList.length) out.kanjiList = kanjiListFor(w);
    } catch (_) {}
  }

  if (single && out.meaning) await rememberWord(w, out);
  if (kanaUnknown) return out;
  if (out.meaning) cacheSet(ckey, out);
  return out;
}

async function translateSentence(text, settings) {
  const tr = typeof globalThis !== 'undefined' && globalThis.__JP_SW_TRANSLATE__;
  if (tr && typeof tr.translateSentenceV2 === 'function') {
    return await tr.translateSentenceV2(text, settings);
  }
  const q = String(text || '').trim();
  const out = { text: '', source: '', errors: [] };
  if (!q) return out;
  const ckey = 's|' + q.slice(0, 200) + '|' + q.length;
  const hit = cacheGet(ckey);
  if (hit) return hit;

  const source = settings.provider || 'auto';
  const canLLM = llmReady(settings);
  if (navigator.onLine) {
    let mmTimer = null;
    const mmJob = (source !== 'google')
      ? new Promise(function (resolve, reject) {
          mmTimer = setTimeout(function () { capped(myMemoryTranslate(q), 5000).then(resolve, reject); }, 1000);
        })
      : null;
    if (mmJob) mmJob.catch(function () {});
    const race = await raceOnlineSources(q, { isWord: false, source: source });
    for (const e of race.errors) out.errors.push(e);
    if (race.g) { out.text = race.g.text; out.source = 'google'; }
    else if (race.edge) { out.text = race.edge; out.source = 'edge'; }
    else if (race.c5) { out.text = race.c5; out.source = 'clients5'; }
    if (out.text && mmTimer) { clearTimeout(mmTimer); mmTimer = null; }
    if (!out.text && mmJob) {
      try {
        const m = await mmJob;
        if (m && !isUselessMeaning(q, m)) { out.text = m; out.source = 'mymemory'; }
      } catch (e) { out.errors.push('mymemory: ' + (e.message || e)); }
    }
  }
  if (canLLM && !out.text) {
    try {
      const t = await capped(llmTranslateSentence(q, settings), 20000);
      if (t) { out.text = t; out.source = 'llm'; }
    } catch (e) { out.errors.push('llm: ' + (e.message || e)); }
  }
  if (out.text) cacheSet(ckey, out);
  return out;
}

// —— 查询历史（最近查过的词，侧栏「最近查询」用）——
// 1.5.1 防抖：recordHistory 只更新内存 histBuffer（维持 300 条上限与「同词去重前移」口径），
// 500ms 防抖窗口后合并成一次 chrome.storage 落盘——高频查询不再每条消息打一次存储写。
// 读取侧（GET_HISTORY）先合并内存与已落盘（内存条目较新，同词覆盖落盘旧条目）。
let histBuffer = [];
let histFlushTimer = null;

function recordHistory(w, out) {
  // 审计结项（1.6.1）：P2「高频查询逐条存储写」已由 1.5.1 防抖落盘解决
  // （histBuffer + 500ms 合并成一次 chrome.storage 写），无遗留。
  try {
    histBuffer = histBuffer.filter(function (x) { return x.w !== w; });
    histBuffer.unshift({ w: w, k: out.kana || '', m: String(out.meaning || '').slice(0, 60), ts: Date.now() });
    if (histBuffer.length > HISTORY_MAX) histBuffer.length = HISTORY_MAX;
    if (!histFlushTimer) {
      histFlushTimer = setTimeout(function () { flushHistory(); }, 500);
    }
  } catch (_) {}
}

// 防抖落盘：快照当前缓冲 → 读落盘全量 → 内存优先合并 → 写回 → 成功后才把本批移出缓冲
//（写盘期间新进的记录留在缓冲，随下一窗口再落盘；失败则整批原样保留）
async function flushHistory() {
  histFlushTimer = null;
  if (!histBuffer.length) return;
  const batch = histBuffer;
  try {
    const data = await chrome.storage.local.get(HISTORY_KEY);
    let list = Array.isArray(data[HISTORY_KEY]) ? data[HISTORY_KEY] : [];
    const memWords = new Set(batch.map(function (x) { return x.w; }));
    list = batch.concat(list.filter(function (x) { return !memWords.has(x.w); }));
    if (list.length > HISTORY_MAX) list.length = HISTORY_MAX;
    await chrome.storage.local.set({ [HISTORY_KEY]: list });
    histBuffer = histBuffer.filter(function (x) { return batch.indexOf(x) < 0; });
  } catch (_) {} // 失败：batch 留在缓冲，下次防抖窗口重试
}

// —— v1.8.0 Round30：分词/聚合薄委托壳（实现已下沉 dict-core.js）+ ASR/截图/精讲（已解耦至 sw-live-asr.js）——
const CUSTOM_GRAMMAR_KEY = 'jpCustomGrammarChunks';
function registerGrammarChunkPatterns(grammarList) { const DC = dictCoreOf(); if (DC) DC.registerGrammarChunkPatterns(grammarList); }
function registerCustomGrammarChunkPatterns(chunks) { const DC = dictCoreOf(); if (DC) DC.registerCustomGrammarChunkPatterns(chunks); }
function coalesceGrammarChunkTokens(tokens, rawText) { return dictCoreOf().coalesceGrammarChunkTokens(tokens, rawText); }
function segmentSentence(text) { return dictCoreOf().segmentSentenceWithDict(text, LOCAL_DICT, NAMES_LIST, MORPH_INDEX); }
if (typeof globalThis !== 'undefined' && dictCoreOf()) globalThis.__JP_SW_GRAMMAR_COALESCE__ = dictCoreOf().coalesceGrammarChunkTokens;
try { chrome.storage.local.get(CUSTOM_GRAMMAR_KEY).then(function (d) { if (d && Array.isArray(d[CUSTOM_GRAMMAR_KEY])) registerCustomGrammarChunkPatterns(d[CUSTOM_GRAMMAR_KEY]); }).catch(function () {}); } catch (_) {}





// ===== P3-R 每日提醒（任务R只允许改此分区）=====
// 实现：settings 变更/启动时 chrome.alarms.create('jp-remind',…) 按 remindTime 每日触发；
// 触发时查 jpVocab（到期数 + 未学新词数），>0 则 chrome.notifications.create
// （icon128，「日语生词本」，正文「今日还有 X 个待复习、Y 个新词」）。
// 钩子：onInstalled/onStartup/SAVE_SETTINGS 成功后调用 scheduleReminder(settings)。
async function scheduleReminder(settings) {
  try {
    if (!chrome.alarms || !chrome.alarms.create) return;
    const s = settings || {};
    if (!s.remindOn) {
      chrome.alarms.clear('jp-remind');
      return;
    }
    // remindTime：HH:MM，非法/缺失回落 20:00；算本地时间下一次触发点（已过则明天）
    const m = /^(\d{1,2}):(\d{1,2})$/.exec(String(s.remindTime || '')) || null;
    const hh = m ? Math.min(23, parseInt(m[1], 10)) : 20;
    const mm = m ? Math.min(59, parseInt(m[2], 10)) : 0;
    const now = new Date();
    const fire = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
    if (fire.getTime() <= now.getTime()) fire.setDate(fire.getDate() + 1); // setDate 保持本地钟点（DST 安全）
    chrome.alarms.create('jp-remind', { when: fire.getTime(), periodInMinutes: 1440 });
  } catch (_) {}
}
async function fireReminder() {
  try {
    if (!chrome.notifications || !chrome.notifications.create) return;
    const list = await getVocab();
    const due = list.filter(function (x) { return isDueItem(x); }).length;
    const fresh = list.filter(function (x) {
      return !x.graduated && !(x.reviews > 0) && x.type !== 'sentence'; // 与练习队列同口径
    }).length;
    if (!due && !fresh) return;
    const parts = [];
    if (due > 0) parts.push(due + ' 个待复习');
    if (fresh > 0) parts.push(fresh + ' 个新词待学');
    chrome.notifications.create({
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: '日语生词本',
      message: '今日还有 ' + parts.join('、'),
    });
  } catch (_) {}
}
// Round28（§5 下沉点 2）：周期自动增量对账闹钟（jp-webdav-auto-reconcile）——判定/冷却防抖/告警评估全下沉
// dict-core dispatchSyncAlarmAndNotify，本层仅注入 chrome 副作用回调（webdavSyncNowWithAudit 对账 / notifications.create
// 桌面告警 / 双配置键落盘）；一次 get 读齐三键，返回 Promise 尾随 catch 防未处理拒绝。
async function handleAutoSyncReconcileAlarm(alarm) {
  const DC = dictCoreOf(); if (!(DC && typeof DC.dispatchSyncAlarmAndNotify === 'function')) return;
  try {
    const AK = DC.SYNC_AUTO_SCHEDULE_STORAGE_KEY || 'jpSyncAutoScheduleConfig', CK = DC.SYNC_CRITICAL_ALERT_STORAGE_KEY || 'jpSyncCriticalAlertState';
    const d = await chrome.storage.local.get([AK, CK, SYNC_RETRY_STATE_KEY]), rs = d && d[SYNC_RETRY_STATE_KEY];
    const p = DC.dispatchSyncAlarmAndNotify(alarm, { autoSchedule: d[AK], alertHistory: d[CK], telemetry: { state: (rs && rs.state) || '', consecutive412Count: (rs && rs.consecutive412Count) || 0 } }, {
      runReconcile: function () { return webdavSyncNowWithAudit(null, 'alarm'); },
      notify: function (id, opts) { try { if (chrome.notifications && chrome.notifications.create) chrome.notifications.create(id, Object.assign({}, opts, { iconUrl: chrome.runtime.getURL((opts && opts.iconUrl) || 'icons/icon128.png') })); } catch (_) {} },
      persistAlertState: function (s) { try { chrome.storage.local.set({ [CK]: s }); } catch (_) {} },
      persistAutoSchedule: function (c) { try { chrome.storage.local.set({ [AK]: c }); } catch (_) {} },
    });
    if (p && typeof p.catch === 'function') p.catch(function () {});
  } catch (_) {}
}
if (chrome.alarms && chrome.alarms.onAlarm) {
  chrome.alarms.onAlarm.addListener(function (alarm) {
    if (alarm && alarm.name === 'jp-remind') fireReminder();
    // 1.6.5 Round15（分工A）：WebDAV 定时静默同步闹钟（已配置 URL 才触发）
    else if (alarm && alarm.name === WEBDAV_SYNC_ALARM_NAME) handleWebdavSyncAlarm();
    else if (alarm && alarm.name === SYNC_RETRY_ALARM_NAME) runSyncRetryCycle(false); // Round26（§3.1 Track A）：退避唤醒闹钟（BACKOFF_WAIT 单次 when 触发，与手动重试同入口）
    else if (alarm && alarm.name === ((dictCoreOf() || {}).SYNC_AUTO_ALARM_NAME || 'jp-webdav-auto-reconcile')) handleAutoSyncReconcileAlarm(alarm); // Round28（§5 下沉点 2）：周期自动增量对账闹钟（非自动对账名由 dict-core 原路透传拒绝）
  });
}
// 通知点击 → 打开侧栏进入复习（本扩展无其他通知，点击即来自提醒）
if (chrome.notifications && chrome.notifications.onClicked) {
  chrome.notifications.onClicked.addListener(function () {
    openSidePanel(null);
  });
}

// ===== P2-2 词书数据（任务Y填实现：懒加载 src/data/decks.json）=====
// 词书清单：真实文件 src/data/decks.json 优先；缺失/损坏时回落 decks.fixtures.json（最小样例）。
// 返回值：books 数组 [{ id, name, level, desc, units: [[词, ...], ...] }]
let DECKS = null, DECKS_LOADING = null;
async function loadDecks() {
  if (DECKS) return DECKS;
  if (!DECKS_LOADING) {
    DECKS_LOADING = (async function () {
      const sources = ['src/data/decks.json', 'src/data/decks.fixtures.json'];
      for (const p of sources) {
        try {
          const r = await fetch(chrome.runtime.getURL(p));
          if (!r || !r.ok) continue;
          const d = await r.json();
          const books = (d && Array.isArray(d.books)) ? d.books : [];
          if (books.length) {
            DECKS = books;
            return DECKS;
          }
        } catch (_) {
          // 该源不可用 → 试下一个
        }
      }
      DECKS = [];
      return DECKS;
    })();
  }
  return DECKS_LOADING;
}

// ===== P2-3 题型生成（任务Z实现：按 msg 取词生成四类题目）=====
// 请求 {type:'PRACTICE_GEN', source:'queue'|'deck', deckId?, unitIdx?, n:10}
// - queue：jpVocab 今日到期复习词优先 + 未学新词补足，共 n 个
// - deck：decks.json 指定单元词逐个 upsertWord 收藏（练习即正式学习），返回项带收藏后 id。
// 每词随机一题型；LOCAL_DICT 直查未命中换下一词；题面 quiz/kana/listen/cloze 四类。
const PR_KANJI_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3006]/;
let _PR_POOL_DICT = null, _PR_POS_POOLS = null, _PR_ANY_POOL = null, _PR_LISTEN_POOLS = null;

async function practiceGen(msg) {
  const n = Math.min(30, Math.max(1, Number(msg && msg.n) || 10));
  await loadLocalDict();
  if (!LOCAL_DICT || !LOCAL_DICT.size) return [];

  // —— 词条首义项（截 40 字）——
  function practiceSense(e) {
    if (!e || !Array.isArray(e.s) || !e.s.length) return '';
    const g = e.s[0];
    const raw = typeof g === 'string' ? g : (g && g.t) || '';
    return String(raw).replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function practiceShuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // —— 池（已提升至 SW 模块级缓存，整个 SW 生命周期仅构建一次，免每次重洗全词典）——
  let posPools = _PR_POS_POOLS, anyPool = _PR_ANY_POOL, listenPools = _PR_LISTEN_POOLS;
  function ensurePools() {
    if (_PR_POOL_DICT === LOCAL_DICT && _PR_POS_POOLS) {
      posPools = _PR_POS_POOLS; anyPool = _PR_ANY_POOL; listenPools = _PR_LISTEN_POOLS;
      return;
    }
    posPools = new Map();
    listenPools = { 1: [], 2: [], 3: [], u: [] };
    for (const [key, e] of LOCAL_DICT) {
      const m = practiceSense(e);
      if (m) {
        const p = e.p || '';
        if (!posPools.has(p)) posPools.set(p, new Set());
        posPools.get(p).add(m);
      }
      const b = e && (e.r === 1 || e.r === 2 || e.r === 3) ? String(e.r) : 'u';
      listenPools[b].push(key);
    }
    anyPool = practiceShuffle(Array.from(new Set(Array.from(posPools.values()).flat())));
    posPools.forEach(function (v, k) { posPools.set(k, practiceShuffle(Array.from(v))); });
    for (const k of Object.keys(listenPools)) listenPools[k] = practiceShuffle(listenPools[k]);
    _PR_POOL_DICT = LOCAL_DICT; _PR_POS_POOLS = posPools; _PR_ANY_POOL = anyPool; _PR_LISTEN_POOLS = listenPools;
  }

  // —— quiz 四选一：正确义=首义项截 40 字；干扰项 synHits 同组词首义（最强）→ 同词性随机 → 任意随机 ——
  async function practiceQuizQ(word, entry) {
    ensurePools();
    const correct = practiceSense(entry);
    if (!correct) return null;
    const seen = new Set([correct]);
    const ds = [];
    let syn = [];
    try { syn = await synHits(word, ''); } catch (_) { syn = []; }
    for (const card of syn) {
      if (ds.length >= 3) break;
      for (const w of (card && card.g) || []) {
        if (ds.length >= 3) break;
        if (normalizeWord(w) === normalizeWord(word)) continue;
        const m = practiceSense(LOCAL_DICT.get(w) || LOCAL_DICT.get(kataToHira(w)));
        if (m && !seen.has(m)) { seen.add(m); ds.push(m); }
      }
    }
    // 池预洗过；再按随机起点轮转取样，避免同轮同词性题目撞干扰项
    function drawFrom(pool) {
      if (!pool || !pool.length) return;
      const start = Math.floor(Math.random() * pool.length);
      for (let i = 0; i < pool.length && ds.length < 3; i++) {
        const m = pool[(start + i) % pool.length];
        if (!seen.has(m)) { seen.add(m); ds.push(m); }
      }
    }
    if (ds.length < 3 && entry && entry.p) drawFrom(posPools.get(entry.p));
    drawFrom(anyPool);
    if (ds.length < 3) return null;
    const options = practiceShuffle([correct].concat(ds.slice(0, 3)));
    return { options: options, answer: options.indexOf(correct) };
  }

  // —— kana 假名拼写：仅词头含汉字的词生成；tip=词头首字符+字数 ——
  function practiceKanaQ(word, entry) {
    const k0 = (entry.k && entry.k[0]) || '';
    if (!k0 || !PR_KANJI_RE.test(word)) return null;
    return {
      answer: kataToHira(k0),
      tip: String(word).charAt(0) + '＿'.repeat(Math.max(0, word.length - 1)) + '（' + word.length + ' 字）',
    };
  }

  // —— listen 听音辨词：干扰词同 r 档随机，且优先同表记（汉字词配汉字词、假名词配假名词）——
  function practiceListenQ(word, entry) {
    ensurePools();
    const b = entry && (entry.r === 1 || entry.r === 2 || entry.r === 3) ? String(entry.r) : 'u';
    const pool = listenPools[b] || [];
    const seen = new Set([word, kataToHira(word)]);
    const wantKanji = PR_KANJI_RE.test(word);
    let cand = pool.filter(function (k) { return !seen.has(k) && PR_KANJI_RE.test(k) === wantKanji; });
    if (cand.length < 3) cand = pool.filter(function (k) { return !seen.has(k); });
    const ds = practiceShuffle(cand).slice(0, 3);
    if (ds.length < 3) return null;
    const options = practiceShuffle([word].concat(ds));
    return { say: word, options: options, answer: options.indexOf(word) };
  }

  // —— cloze 例句填空：例句须含词头原文，否则降级（返回 null → 换下一题型）——
  function practiceClozeQ(word, entry) {
    const ex = Array.isArray(entry.ex) ? entry.ex : [];
    for (const e of ex) {
      const j = String((e && e.j) || '');
      if (j && j.indexOf(word) >= 0) {
        return { sentence: j.split(word).join('＿＿＿'), answer: word, z: String((e && e.z) || '') };
      }
    }
    return null;
  }

  // 测试钩子：vm 直测降级/干扰项（不出现在协议里，无副作用）
  practiceGen._q = { sense: practiceSense, quizQ: practiceQuizQ, kanaQ: practiceKanaQ, listenQ: practiceListenQ, clozeQ: practiceClozeQ };

  // —— 取词 ——
  let picks = [];
  if (msg && msg.source === 'deck') {
    let decks = null;
    try { decks = await loadDecks(); } catch (_) { decks = null; }
    const books = Array.isArray(decks) ? decks : (decks && decks.books) || [];
    const book = books.find(function (b) { return b && b.id === msg.deckId; }) || null;
    const units = (book && Array.isArray(book.units)) ? book.units : [];
    const unit = units[Math.max(0, Math.min(units.length - 1, Number(msg.unitIdx) || 0))] || [];
    for (const w of unit) {
      const nw = normalizeWord(w);
      if (nw && !picks.some(function (x) { return x.word === nw; })) picks.push({ word: nw });
    }
  } else {
    const list = await getVocab();
    const due = list.filter(function (x) { return isDueItem(x); });
    const fresh = list.filter(function (x) {
      return !x.graduated && !(x.reviews > 0) && x.type !== 'sentence'; // 未学新词（整句收藏不进练习）
    });
    due.sort(function (a, b) { return (a.dueAt || 0) - (b.dueAt || 0); });
    fresh.sort(function (a, b) { return (a.createdAt || 0) - (b.createdAt || 0); });
    const seen = new Set();
    for (const x of due.concat(fresh)) {
      if (picks.length >= n) break;
      const nw = normalizeWord(x.word);
      if (!nw || seen.has(nw)) continue;
      seen.add(nw);
      picks.push({ word: nw, id: x.id });
    }
    picks = practiceShuffle(picks); // 出题顺序随机
  }
  picks = picks.slice(0, n);

  // —— 逐词出题（随机题型 + 按序降级；未命中换下一个词）——
  const items = [];
  for (const p of picks) {
    const entry = LOCAL_DICT.get(p.word) || LOCAL_DICT.get(kataToHira(p.word));
    if (!entry || !Array.isArray(entry.s) || !entry.s.length) continue;
    let id = p.id || null;
    if (msg && msg.source === 'deck') {
      // 练习即正式学习：词书词条收藏进生词本，题目挂收藏后的 id（判分走 REVIEW_GRADE）
      try {
        const r = await upsertWord({
          word: p.word,
          kana: (entry.k && entry.k[0]) || '',
          pos: entry.p || '',
          meaning: practiceSense(entry),
        });
        if (r && r.item) id = r.item.id;
      } catch (_) {}
    }
    let types = practiceShuffle(['quiz', 'kana', 'listen', 'cloze']);
    if (!PR_KANJI_RE.test(p.word)) types = types.filter(function (t) { return t !== 'kana'; }); // kana 仅限含汉字词头
    let q = null, type = null;
    for (const t of types) {
      q = t === 'quiz' ? await practiceQuizQ(p.word, entry)
        : t === 'kana' ? practiceKanaQ(p.word, entry)
          : t === 'listen' ? practiceListenQ(p.word, entry)
            : practiceClozeQ(p.word, entry);
      if (q) { type = t; break; }
    }
    if (!q) continue;
    items.push({ id: id, word: p.word, kana: kataToHira((entry.k && entry.k[0]) || p.word), type: type, q: q });
  }
  return items;
}

// —— SW 唤醒预热（v1.2.1；1.6.1 预热分级）——
// onInstalled 只在安装/更新时触发；顶层 fire-and-forget 预热核心三层：IDB 命中时数百 ms 后台完成，
// 首次划词基本零等待；失败静默不影响现有流程。
// 1.6.1 分级：common/扩展层维持即时预热；kanji/pitch 自 1.4.9 起延后 3s 预热（首查只 race 400ms
// 未加载即 null 降级，不占首查抢跑窗口）；names/names-kana/etymon 按需加载不预载。
try {
  loadLocalDict();
  loadExtDict(); // 扩展层也预热：IDB 命中时约 1 秒后台恢复，生僻词离线秒出
  lookupLruPreload().catch(function () {}); // 1.6.3：唤醒即回灌 200 条热词快照（0ms 命中高频词）
  const warmKp = setTimeout(function () {
    try {
      loadKanjiDict().catch(function () {});
      loadPitchDict().catch(function () {});
    } catch (_) {}
  }, 3000);
  // Node 测试进程不因预热定时器挂住；Chrome SW 里 setTimeout 返回数字、无 unref，
  // 可选链直接跳过，定时器照常 3s 后触发（行为不变）
  if (warmKp && typeof warmKp.unref === 'function') warmKp.unref();
  updateBadge(); // 唤醒即刷新待复习角标
  getSettings().then(function (s) { scheduleReminder(s); }).catch(function () {}); // P3-R：唤醒即校准每日提醒闹钟
  maybeStartupSync(); // 1.6.5 Round15（分工A）：syncOnStartup 已配置且距上次同步 ≥5 分钟时静默补跑（fire-and-forget）
} catch (_) {}

// —— 消息与菜单 ——

function pdfViewerUrl(u) {
  return chrome.runtime.getURL('src/pdf/viewer.html') + '?url=' + encodeURIComponent(u);
}

chrome.runtime.onInstalled.addListener(function (details) {
  try {
    chrome.contextMenus.removeAll(function () {
      chrome.contextMenus.create({ id: 'jp-root', title: '日语划词翻译', contexts: ['page', 'selection', 'editable'] });
      chrome.contextMenus.create({ id: 'jp-translate-selection', parentId: 'jp-root', title: '翻译选中文本', contexts: ['selection'] });
      chrome.contextMenus.create({
        id: 'jp-site-enable', parentId: 'jp-root', title: '在本站启用（日文划词翻译）',
        contexts: ['page', 'selection', 'editable'],
        documentUrlPatterns: ['http://*/*', 'https://*/*'],
      });
      chrome.contextMenus.create({
        id: 'jp-site-disable', parentId: 'jp-root', title: '在本站停用',
        contexts: ['page', 'selection', 'editable'],
        documentUrlPatterns: ['http://*/*', 'https://*/*'],
      });
      // PDF 阅读（1.3.0）：右键 PDF 链接 / 已在 Chrome 里打开的 PDF 页 → 送进自带阅读器
      const JP_PDF_URL_PATTERNS = ['*://*/*.pdf', '*://*/*.pdf?*'];
      chrome.contextMenus.create({
        id: 'jp-open-pdf-link', title: '在阅读器中打开此 PDF',
        contexts: ['link'],
        targetUrlPatterns: JP_PDF_URL_PATTERNS,
      });
      chrome.contextMenus.create({
        id: 'jp-open-pdf-page', title: '在阅读器中打开当前 PDF',
        contexts: ['page'],
        documentUrlPatterns: JP_PDF_URL_PATTERNS,
      });
    });
  } catch (_) {}
  try {
    if (details && details.reason === 'install') {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/options/options.html') });
    }
  } catch (_) {}
  try { updateBadge(); } catch (_) {}
  // 1.5.1：SW 生命周期边界强制回源读设置——防 TTL 缓存在安装/更新钩子里吐出 SW 存活期的旧值
  try { invalidateSettingsCache(); } catch (_) {}
  try { getSettings().then(function (s) { scheduleReminder(s); }).catch(function () {}); } catch (_) {} // P3-R：安装/更新后按设置重建提醒闹钟
});

chrome.contextMenus.onClicked.addListener(function (info, tab) {
  try {
    if (info.menuItemId === 'jp-translate-selection') {
      if (tab && tab.id != null) {
        chrome.tabs.sendMessage(tab.id, { type: 'JP_TRANSLATE_REQUEST' }).catch(function () {});
      }
    } else if (info.menuItemId === 'jp-site-enable') {
      enableSiteFromMenu(info, tab);
    } else if (info.menuItemId === 'jp-site-disable') {
      const origin = originFromInfo(info);
      if (origin) removeSite(origin);
    } else if (info.menuItemId === 'jp-open-pdf-link' && info.linkUrl) {
      chrome.tabs.create({ url: pdfViewerUrl(info.linkUrl) });
    } else if (info.menuItemId === 'jp-open-pdf-page') {
      const pdfUrl = info.pageUrl || (tab && tab.url) || '';
      if (/\.pdf($|\?)/i.test(pdfUrl)) chrome.tabs.create({ url: pdfViewerUrl(pdfUrl) });
    }
  } catch (_) {}
});

// —— 用户手动启用的站点（方案B：右键按站点授权，动态注册，持久生效） ——

function siteId(origin) {
  return 'user_' + String(origin).replace(/[^a-z0-9]/gi, '_');
}

async function getUserSites() {
  try {
    const data = await chrome.storage.sync.get(USER_SITES_KEY);
    return Array.isArray(data[USER_SITES_KEY]) ? data[USER_SITES_KEY] : [];
  } catch (_) {
    return [];
  }
}

async function saveUserSites(list) {
  await chrome.storage.sync.set({ [USER_SITES_KEY]: list });
}

function originFromInfo(info) {
  try {
    const u = new URL(info.pageUrl || '');
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.origin;
  } catch (_) {
    return null;
  }
}

const CONTENT_SCRIPT_CHAIN = [
  'src/content/content-video.js',
  'src/content/content-live.js',
  'src/content/content-news.js',
  'src/content/content.js',
];

async function injectIntoTabs(origin) {
  try {
    const tabs = await chrome.tabs.query({ url: origin + '/*' });
    for (const tab of tabs) {
      if (tab.id == null) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id, allFrames: true },
          files: CONTENT_SCRIPT_CHAIN,
        });
      } catch (_) {}
    }
  } catch (_) {}
}

async function registerSite(origin, pattern) {
  const id = siteId(origin);
  try {
    await chrome.scripting.registerContentScripts([{
      id: id,
      matches: [pattern],
      js: CONTENT_SCRIPT_CHAIN,
      runAt: 'document_idle',
      persistAcrossSessions: true,
      allFrames: true,
    }]);
  } catch (e) {
    // 重复注册（同 id）视为已启用
    if (!/duplicate|already/i.test(String(e && e.message || e))) throw e;
  }
  const list = await getUserSites();
  if (!list.some(function (x) { return x.origin === origin; })) {
    list.push({ origin: origin, pattern: pattern, id: id, ts: Date.now() });
    await saveUserSites(list);
  }
}

async function removeSite(origin) {
  const list = await getUserSites();
  const entry = list.find(function (x) { return x.origin === origin; });
  if (entry) {
    try { await chrome.scripting.unregisterContentScripts({ ids: [entry.id] }); } catch (_) {}
    try { await chrome.permissions.remove({ origins: [entry.pattern] }); } catch (_) {}
    await saveUserSites(list.filter(function (x) { return x.origin !== origin; }));
  }
  return !!entry;
}

async function enableSiteFromMenu(info, tab) {
  const origin = originFromInfo(info);
  if (!origin) return;
  const pattern = origin + '/*';
  // 右键菜单点击属于用户手势，可直接请求站点权限
  await chrome.permissions.request({ origins: [pattern] });
  await registerSite(origin, pattern);
  await injectIntoTabs(origin);
}

chrome.commands.onCommand.addListener(async function (command) {
  try {
    if (command === 'save-word') {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs[0];
      if (tab && tab.id != null) {
        chrome.tabs.sendMessage(tab.id, { type: 'CMD_SAVE' }).catch(function () {});
      }
    } else if (command === 'open-panel') {
      await openSidePanel(null);
    } else if (command === 'review-mode') {
      try { await chrome.storage.local.remove(JP_REVIEW_PENDING_KEY); } catch (_) {}
      try { await chrome.storage.local.set({ [JP_REVIEW_PENDING_KEY]: { at: Date.now() } }); } catch (_) {}
      await openSidePanel(null);
    } else if (command === 'toggle-live-caption') {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (tab && tab.id != null) {
        const cur = LIVE_ASR_SESSIONS.get(tab.id), nextOn = !(cur && cur.active);
        if (!nextOn) await stopLiveAsrSession({ tabId: tab.id }, { tab: tab });
        else await startLiveAsrSession({ tabId: tab.id, engine: 'auto' }, { tab: tab });
        if (chrome.tabs && chrome.tabs.sendMessage) chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_LIVE_CAPTION', active: nextOn }).catch(function () {});
      }
    }
  } catch (_) {}
});

async function openSidePanel(tab) {
  try {
    if (chrome.sidePanel && chrome.sidePanel.open) {
      let t = tab;
      if (!t) {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        t = tabs[0];
      }
      if (t && t.windowId != null) {
        await chrome.sidePanel.open({ windowId: t.windowId });
        return;
      }
    }
  } catch (_) {}
  chrome.tabs.create({ url: chrome.runtime.getURL('src/sidepanel/sidepanel.html') });
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  Promise.resolve()
    .then(function () {
      return handle(msg, sender);
    })
    .then(function (result) {
      try {
        sendResponse(result);
      } catch (_) {}
    })
    .catch(function (e) {
      try {
        sendResponse({ ok: false, error: String((e && e.message) || e) });
      } catch (_) {}
    });
  return true;
});

// —— Round25（§4.1 Track A）：SW 路由薄胶水分发表（全量 64 动作）——
// 纯解析（别名归一 / 守卫分级 / 参数规整与错误文案）已下沉 dict-core resolveSwRouterAction 唯一
// 运行实现（逐字同构对拍）；本表做「动作 → SW 状态处理器」全量绑定（Runtime I/O 与存储胶水），
// handler 统一签名 (msg, res, sender)；handle 仅保留解析调用与表分发（细则见 docs/迭代 各轮方案）。
const SW_ROUTER_HANDLERS = {
  // —— 只读与开放端点（resolver GUARD_OPEN 分级）——
  // content script 不下发密钥（llmApiKey 剥离）
  GET_SETTINGS: async function (msg, res, sender) {
    const settings = await getSettings();
    if (isContentScriptSender(sender)) {
      const s = Object.assign({}, settings); delete s.llmApiKey;
      return { ok: true, settings: s };
    }
    return { ok: true, settings: settings };
  },
  SAVE_SETTINGS: async function (msg, res, sender) {
    // P3-R：设置保存成功后重排提醒闹钟（fire-and-forget，内部全容错）；llmBaseUrl 校验已下沉
    const saved = await saveSettings(res.args.patch);
    scheduleReminder(saved);
    return { ok: true, settings: saved };
  },
  TRANSLATE_SENTENCE: async function (msg, res, sender) {
    return await translateSentence(msg.text || '', await getSettings());
  },
  BATCH_TRANSLATE_SENTENCES: async function (msg, res, sender) {
    const texts = (res && res.args && res.args.texts) || (Array.isArray(msg && msg.texts) ? msg.texts.slice(0, 60) : []);
    const settings = await getSettings();
    const tr = typeof globalThis !== 'undefined' && globalThis.__JP_SW_TRANSLATE__;
    if (tr && typeof tr.batchTranslateSentences === 'function') {
      return await tr.batchTranslateSentences(texts, settings);
    }
    const results = await Promise.all(texts.map(async function (t) {
      const r = await translateSentence(t, settings);
      return { text: String(t || ''), zh: (r && r.text) || '', engine: (r && r.source) || '', cached: Boolean(r && r.cached) };
    }));
    return { ok: true, results: results };
  },
  SPEAK_TTS: async function (msg, res, sender) {
    const ttsMod = typeof globalThis !== 'undefined' && globalThis.__JP_SW_TTS__;
    if (ttsMod && typeof ttsMod.speakTts === 'function') {
      return await ttsMod.speakTts((res && res.args) || msg, await getSettings());
    }
    return { ok: false, fallbackWebSpeech: true };
  },
  STOP_TTS: async function () {
    const ttsMod = typeof globalThis !== 'undefined' && globalThis.__JP_SW_TTS__;
    if (ttsMod && typeof ttsMod.stopTts === 'function') return await ttsMod.stopTts();
    return { ok: true };
  },
  LOOKUP: async function (msg, res, sender) {
    const settings = await getSettings();
    const q = dictCoreOf().normalizeLookupMessageCore(msg);
    const r = await translateWord(q.word, settings, q.sentence);
    if (r.word && r.word.length <= 40 && r.meaning && !/^查询失败|^扩展已更新/.test(String(r.meaning))) recordHistory(r.word, r);
    // v1.9.0：附件并行 + 150ms 封顶，防止冷启动首次查词被 6.2MB syn-cards / 1.2MB xref 拖卡
    if (r && r.meaning) {
      const attP = Promise.all([
        settings.grammarCard !== false ? grammarHits(q.sentence) : Promise.resolve(null),
        settings.synCard !== false ? synHits(r.word || '', r.lemma || '') : Promise.resolve(null),
        settings.idiomCard !== false ? idiomHits(q.sentence || q.word) : Promise.resolve(null),
        xrefFor(r.word, { xr: r.xref || null, w: r.lemma ? [r.lemma] : [] }),
      ]);
      const att = await Promise.race([attP, sleep(150).then(function () { return null; })]);
      if (att) {
        if (att[0]) r.grammar = att[0];
        if (att[1]) r.syn = att[1];
        if (att[2]) r.idiom = att[2];
        if (att[3]) r.xref = att[3];
      }
    }
    return r;
  },
  // 1.6.2 正文句型预标注扫描：hits 与 texts 按下标对齐；texts 校验已下沉 resolver
  GRAMMAR_SCAN: async function (msg, res, sender) {
    const texts = res.args.texts;
    const list = await loadGrammar(); // 未加载时现加载；失败负缓存 60s 内返回 [] → ok:false
    if (!list || !list.length) return { ok: false, error: 'grammar 数据不可用' };
    let dict = null;
    try { dict = await loadLocalDict(); } catch (_) { dict = null; } // 2 字假名形态消歧用；失败降级为空词典（不拦匹配）
    const seen = new Set();
    const hits = [];
    for (let pi = 0; pi < texts.length; pi++) {
      const s = String(texts[pi] || '').slice(0, GRAM_SCAN_TEXT_MAX); // 超长段截断（收集口径内不超限，防御性）
      hits.push({ pi: pi, items: s.length >= 5 ? gramScanParagraph(s, list, dict || new Map(), seen) : [] });
    }
    return { ok: true, hits: hits };
  },
  // 1.5.1：合并防抖缓冲（内核下沉 dict-core mergeHistoryBuffer；缓冲空原样返回落盘列表）
  GET_HISTORY: async function () {
    try {
      const data = await chrome.storage.local.get(HISTORY_KEY);
      const list = dictCoreOf().mergeHistoryBuffer(Array.isArray(data[HISTORY_KEY]) ? data[HISTORY_KEY] : [], histBuffer, HISTORY_MAX);
      return { ok: true, list: list };
    } catch (_) {
      return { ok: true, list: histBuffer.slice() }; // 读落盘失败：至少返回内存缓冲
    }
  },
  // 取词修剪（算法内核下沉 dict-core resolveTrimWordCandidate，词典命中回调注入）
  TRIM_WORD: async function (msg, res, sender) {
    const raw = String(msg.text || '').trim();
    if (!raw || raw.length > 24) return { ok: true, word: raw };
    await loadLocalDict();
    const cand = dictCoreOf().resolveTrimWordCandidate(raw, msg.anchor, function (x) {
      const f = localDictLookupInflected(x, LOCAL_DICT);
      return f.entry && Array.isArray(f.entry.s) && f.entry.s.length ? f : null;
    });
    return cand.start != null ? { ok: true, word: cand.word, start: cand.start } : { ok: true, word: cand.word };
  },
  // 气泡里点汉字：kanjidic2 音訓読み/部首/画数/常用等级/英释
  KANJI_LOOKUP: async function (msg, res, sender) {
    const ch = String(msg.ch || '').trim();
    if (!ch || ch.length !== 1) return { ok: false, error: '需要单个汉字' };
    await loadKanjiDict();
    const info = kanjiInfo(ch);
    if (!info) return { ok: false, error: '未收录该汉字' };
    try {
      const km = await loadKanjiWords(); // 含该字的常用词：懒加载失败静默
      info.words = (km.get(ch) || []).slice(0, 8);
    } catch (_) { info.words = []; }
    return { ok: true, kanji: info };
  },
  // 逐词对照：基于紧凑形态学 Viterbi + 常用词典 + 1.6.7 复合语法词块聚合钩子
  SEGMENT_SENTENCE: async function (msg, res, sender) {
    await Promise.all([loadLocalDict(), loadMorphGrammar()]);
    return { ok: true, tokens: coalesceGrammarChunkTokens(segmentSentence(msg.text || ''), msg.text || '') };
  },
  // v1.8.0 Round30：新闻四态注音 / 气泡标熟词 / 新闻精讲 / 跨域视频截图 / 直播双引擎 ASR 与台词本 / Anki 富制卡
  FURIGANA_ANNOTATE_BATCH: async function (msg, res, sender) {
    let pref = {};
    try { pref = await chrome.storage.local.get(['jpFuriLevel', 'jpFuriPitch']); } catch (_) {}
    const dc = dictCoreOf();
    const normPref = dc.normalizeV180SettingsPrefsCore(pref);
    const levelFilter = res.args.levelFilter || normPref.jpFuriLevel;
    const includePitch = res.args.includePitch != null ? res.args.includePitch : normPref.jpFuriPitch;
    const [, , , , knownMap, vocabList] = await Promise.all([
      loadLocalDict(), loadMorphGrammar(), loadNamesDict(),
      includePitch ? loadPitchDict() : Promise.resolve(null),
      getJpKnown(), getVocab(),
    ]);
    return dc.annotateFuriganaParagraphs(res.args.texts, {
      localDict: LOCAL_DICT, namesList: NAMES_LIST, pitchDict: PITCH_DICT, morphIndex: MORPH_INDEX,
      knownMap: knownMap, vocabList: vocabList, levelFilter: levelFilter, includePitch: includePitch,
    });
  },
  BUBBLE_MARK_KNOWN: async function (msg, res, sender) {
    if (!isContentScriptSender(sender) && !isOurExtensionPage(sender)) return { ok: false, error: 'forbidden' };
    if (!allowBubbleMarkKnown(sender)) return { ok: false, error: 'RATE_LIMITED' };
    const r = await markWordKnown(res.args.word, res.args.known);
    return Object.assign({}, r, { word: res.args.word, known: res.args.known });
  },
  NEWS_AI_EXPLAIN: async function (msg, res, sender) { return await explainNewsSentence(res.args, null); },
  CAPTURE_VIDEO_FRAME_FALLBACK: async function (msg, res, sender) { return await captureVideoFrameFallback(res.args, sender); },
  LIVE_ASR_START: async function (msg, res, sender) { return await startLiveAsrSession(res.args, sender); },
  LIVE_ASR_STOP: async function (msg, res, sender) { return await stopLiveAsrSession(res.args, sender); },
  LIVE_ASR_STATUS: async function (msg, res, sender) {
    const tid = await resolveTargetTabId(res.args && res.args.tabId, sender);
    return getLiveAsrStatusSync(tid);
  },
  LIVE_ASR_STATUS_UPDATE: async function (msg, res, sender) {
    const tid = await resolveTargetTabId(res.args && res.args.tabId, sender);
    const prev = LIVE_ASR_SESSIONS.get(tid) || { tabId: tid, active: true };
    const next = Object.assign({}, prev, { tabId: tid, activeEngine: (res.args && res.args.activeEngine) || prev.activeEngine || 'auto', fallbackToVisibleHost: Boolean(res.args && res.args.fallbackToVisibleHost), lastError: (res.args && res.args.error) || '' });
    if (tid) LIVE_ASR_SESSIONS.set(tid, next);
    broadcastLiveTranscript(Object.assign({ type: 'LIVE_ASR_STATUS', tabId: tid, status: next }, next));
    return { ok: true, status: next };
  },
  LIVE_RING_SLICE_WAV: async function (msg, res, sender) { return await sliceLiveRingWav(res.args, sender); },
  LIVE_CUE_INGEST: async function (msg, res, sender) { return await ingestLiveCue(res.args.cue, msg.tabId, res.args.translate, sender); },
  VOD_TRANSCRIPT_LOAD: async function (msg, res, sender) {
    return typeof handleVodTranscriptLoad === 'function' ? await handleVodTranscriptLoad(msg, sender) : { ok: false, error: 'VOD_UNAVAILABLE' };
  },
  ANKI_PUSH_MINING_CARD: async function (msg, res, sender) {
    setupAnkiDnrCorsRule();
    let cfg = {};
    try { cfg = await chrome.storage.local.get(['jpAnkiDeck', 'jpAnkiMiningModel', 'jpAnkiFieldMap']); } catch (_) {}
    if (res.args.alsoSaveVocab && res.args.card && res.args.card.word) {
      try {
        const mv = dictCoreOf().normalizeMiningVocabPayloadCore(res.args.card);
        if (mv.audioWavBase64) await addVocabWithAudio(mv);
        else await upsertWord(mv.entry);
      } catch (_) {}
    }
    return await dictCoreOf().ankiConnectPushMiningCard(res.args.card, {
      deckName: res.args.deckName || cfg.jpAnkiDeck || '日语生词本',
      modelName: res.args.modelName || cfg.jpAnkiMiningModel || 'JP-Mining-v2',
      fieldMap: res.args.fieldMap || cfg.jpAnkiFieldMap || null,
    });
  },
  // 侧栏正向搜索（1.3.2）：前缀检索，扩展层只载 q 首字分片；收集内核下沉 dict-core
  // collectForwardLookupCandidates（1.5.3 二分段路径；preList 两段式增量与原单次等价）
  FORWARD_LOOKUP: async function (msg, res, sender) {
    const q = kataToHira(String(msg.query || '').trim().toLowerCase());
    if (!q || q.length > 20 || !JP_CHAR_RE.test(q)) return { ok: true, list: [] };
    await loadLocalDict();
    const list = dictCoreOf().collectForwardLookupCandidates(q, [{ dict: LOCAL_DICT, src: 'common', forwardIndex: getForwardIndex() }]);
    if (list.length < 30) {
      const versions = await fetchDictVersions();
      if (versions && versions.fullSharded) {
        try {
          const b = extBucket(q.charAt(0));
          await loadExtShard(b);
          const m = EXT_SHARDS.get(b);
          if (m) dictCoreOf().collectForwardLookupCandidates(q, [{ dict: m, src: 'ext' }], { preList: list });
        } catch (_) {}
      } else if (EXT_DICT && EXT_DICT.size) {
        dictCoreOf().collectForwardLookupCandidates(q, [{ dict: EXT_DICT, src: 'ext' }], { preList: list });
      }
    }
    // 频率权重排序（1.4.3）：高频词置顶，同档按词长（短优先）、常用层优先
    list.sort(function (a, b) {
      const d = (b.frq || 0) - (a.frq || 0), d2 = a.word.length - b.word.length;
      if (d) return d;
      if (d2) return d2;
      return a.src === b.src ? 0 : a.src === 'common' ? -1 : 1;
    });
    return { ok: true, list: list.slice(0, 30) };
  },
  // 中→日反查：前缀检索（遍历骨架下沉 dict-core collectReverseLookupCandidates）
  REVERSE_LOOKUP: async function (msg, res, sender) {
    const q = String(msg.query || '').trim();
    if (!q || q.length > 20) return { ok: true, list: [] };
    await Promise.all([loadReverseDict(), loadReverseFullDict(), loadLocalDict(), loadExtDict()]);
    const dictVersions = await fetchDictVersions();
    const shardedFull = !!(dictVersions && dictVersions.fullSharded);
    const toEntry = async function (wd) {
      let e = LOCAL_DICT.get(wd) || LOCAL_DICT.get(kataToHira(wd)) || null;
      if (!e && EXT_DICT) {
        if (shardedFull) {
          try { await loadExtShard(extBucket(wd)); } catch (_) {}
        }
        e = EXT_DICT.get(wd) || EXT_DICT.get(kataToHira(wd)) || null;
      }
      if (!e || !Array.isArray(e.s) || !e.s.length) return null;
      return {
        word: wd,
        kana: (e.k && e.k[0]) || '',
        pos: e.p || '',
        meaning: (typeof e.s[0] === 'string' ? e.s[0] : (e.s[0] && e.s[0].t) || '').slice(0, 80),
      };
    };
    const list = await dictCoreOf().collectReverseLookupCandidates(q, [REVERSE_DICT, REVERSE_FULL_DICT], toEntry);
    return { ok: true, list: list };
  },
  // 「本句义」语境消歧（1.3.0）：LLM 启用判定与参数校验依赖 settings（保序不下沉）
  CONTEXT_SENSE: async function (msg, res, sender) {
    const settings = await getSettings();
    if (!llmReady(settings)) return { ok: false, error: 'LLM 未启用' };
    const word = normalizeWord(res.args.word);
    const sentence = String(res.args.sentence || '').trim();
    const senses = res.args.senses;
    if (!word || !sentence || senses.length < 2) return { ok: false, error: '参数不足' };
    const ck = word + '|' + sentence.slice(0, 100);
    const hit = CTX_CACHE.get(ck); // 1.5.0：FIFO 升级 LRU——命中即重插队尾
    if (hit) {
      CTX_CACHE.delete(ck);
      CTX_CACHE.set(ck, hit);
      return { ok: true, meaning: hit.meaning, idx: hit.idx };
    }
    try {
      const out = await capped(llmContextSense(word, sentence, senses, settings), 8000);
      if (CTX_CACHE.has(ck)) CTX_CACHE.delete(ck);
      else if (CTX_CACHE.size >= CTX_CACHE_MAX) {
        CTX_CACHE.delete(CTX_CACHE.keys().next().value);
      }
      CTX_CACHE.set(ck, out);
      return { ok: true, meaning: out.meaning, idx: out.idx };
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  },
  // 生词本导出增强（装配内核下沉 dict-core buildEnrichedWordPayload，deps 注入）
  ENRICH_WORD: async function (msg, res, sender) {
    await loadPitchDict();
    const w = String(msg.word || '');
    if (/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(w)) await loadKanjiDict();
    return dictCoreOf().buildEnrichedWordPayload(w, String(msg.kana || ''), { pitchFor: pitchFor, kanjiInfo: kanjiInfo });
  },
  // 1.6.3：SAVE_WORD 别名归一后同入口（entry 可携带可选 tags 随词条归一入库）
  ADD_VOCAB: async function (msg, res, sender) {
    const r = await upsertWord(msg.entry || {});
    return { ok: true, created: r.created, item: r.item };
  },
  // 1.6.9 Round19：影音舱「★ 存为裸句听力卡」（兼容 audioWavBase64 / wavBase64 / audio.dataUrl）
  ADD_VOCAB_WITH_AUDIO: async function (msg, res, sender) {
    if (msg && !msg.audioWavBase64) {
      if (typeof msg.wavBase64 === 'string' && msg.wavBase64) {
        msg = Object.assign({}, msg, { audioWavBase64: msg.wavBase64 });
      } else if (msg.audio && typeof msg.audio === 'object' && msg.audio.dataUrl) {
        const e0 = msg.entry && typeof msg.entry === 'object' ? msg.entry : {};
        msg = Object.assign({}, msg, { entry: Object.assign({ reading: e0.reading || e0.kana, contextSentence: e0.contextSentence || e0.sentence, sourceTitle: e0.sourceTitle || e0.title }, e0), audioWavBase64: msg.audio.dataUrl, durationMs: msg.durationMs || msg.audio.durationMs });
      }
    }
    return await addVocabWithAudio(msg);
  },
  BATCH_LOOKUP_WORDS: async function (msg, res, sender) { return await batchLookupWords(msg); }, // 1.6.9：批量分片查词（侧栏透视直连）
  BATCH_SAVE_WORDS: async function (msg, res, sender) { return await batchSaveWords(msg); }, // v1.7.0：批量事务入库（16 桶归并）
  GET_SW_PERF_METRICS: async function (msg, res, sender) { return await getSwPerfMetrics(msg); }, // v1.7.2：性能遥测（8 键冻结）
  // v1.7.1 Round21：解耦自检端点；审计快照写 jpSwDecouplingAuditLast
  VERIFY_SW_DECOUPLING_STATE: async function (msg, res) {
    const audit = await auditSwDecouplingForEndpoint();
    const rep = await verifySwDecouplingState(msg, audit);
    try {
      await chrome.storage.local.set({ jpSwDecouplingAuditLast: {
        ok: rep.ok, swLineCount: audit.swLineCount, maxAllowedLines: audit.maxAllowedLines,
        delegatedFunctions: audit.delegatedFunctions, missingFunctions: audit.missingFunctions, auditedAt: rep.auditedAt,
      } });
    } catch (_) {}
    return rep;
  },
  // v1.7.4 Round24：FSRS 统合排程遥测端点（快照收集下沉 collectVocabBucketsFromSnapshot）
  GET_FSRS_SCHEDULER_METRICS: async function (msg, res) {
    const bk = Array.from({ length: 16 }, (_, i) => VBUCKET_PREFIX + i.toString(16));
    const snap = await chrome.storage.local.get(bk.concat(['jpPracticeMistakeLog']));
    try {
      const DC = dictCoreOf(), vocab = DC.collectVocabBucketsFromSnapshot(snap, bk);
      const mistakes = Array.isArray(snap.jpPracticeMistakeLog) ? snap.jpPracticeMistakeLog : [];
      return DC.computeFsrsSchedulerMetrics(vocab, mistakes, {});
    } catch (e) {
      return { ok: false, version: SW_PERF_VERSION_FALLBACK, error: String((e && e.message) || e) };
    }
  },
  IMPORT_WORDS: async function (msg, res, sender) { // 导入合并（守卫与空列表校验已下沉）

    const r = await importWords(res.args.list);
    return { ok: true, added: r.added, merged: r.merged, skipped: r.skipped, list: vCloneList(await getVocab()) };
  },
  FIND_WORD: async function (msg, res, sender) {
    const item = await findWord(msg.word);
    return { ok: true, found: !!item, item: item };
  },
  GET_VOCAB: async function () { return { ok: true, list: vCloneList(await getVocab()), known: await getJpKnown() }; }, // 1.5.1 附 jpKnown；1.6.3 深拷贝出仓
  // 1.6.3 多标签管理（Round13 冻结协议）：词条定位下沉 dict-core findVocabItemIndex
  SET_VOCAB_TAGS: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      if (!res.args.key) return { ok: false, error: '参数不足' };
      const idx = dictCoreOf().findVocabItemIndex(list, { key: res.args.key, reading: res.args.reading });
      if (idx < 0) return { ok: false, error: 'not found' };
      const item = list[idx];
      item.tags = normalizeTags(res.args.tags);
      item.updatedAt = Date.now();
      await vCommit([item]); // 增量落盘目标桶 + meta
      return { ok: true, item: item, allTags: vAllTags() };
    });
  },
  // 1.6.3：{ } → { ok, tags: [{ name, count }] }，按词数降序（同数按名稳定排序）——
  // 统计内核下沉 dict-core computeVocabTagSummary
  LIST_VOCAB_TAGS: async function (msg, res, sender) {
    return { ok: true, tags: dictCoreOf().computeVocabTagSummary(await getVocab()) };
  },
  // 1.6.4（Round14 冻结协议 §2.2）：{ word, patch } → 白名单补丁（Round25 fsrs 六字段扩充）
  UPDATE_VOCAB: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const r = await applyVocabUpdate(res.args.word, res.args.patch);
      if (!r.ok) return r;
      return { ok: true, item: vCloneList([r.item])[0], bucketKey: r.bucketKey };
    });
  },
  // 1.6.4：REVIEW_GRADE 的词维度别名端点（{ word | id, grade }）；评分同样刷新 updatedAt
  RATE_VOCAB: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      const idx = dictCoreOf().findVocabItemIndex(list, { id: res.args.id, key: res.args.key });
      if (idx < 0) return { ok: false, error: 'not found' };
      const prev = list[idx];
      const wasNew = !list[idx].reviews;
      const grade = res.args.grade;
      list[idx] = Object.assign(applyReview(list[idx], grade), { updatedAt: Date.now() });
      await vCommit([list[idx]]);
      const kinds = [wasNew ? 'new' : 'rev'];
      if (grade === 'again') kinds.push('again');
      bumpDailyStats(kinds); // fire-and-forget（内部自带锁）
      return { ok: true, item: list[idx], prev: prev };
    });
  },
  // 1.6.4：状态设置端点（'mastered' 毕业 / 其余打回；补丁构造下沉 buildGraduationStatePatch）
  SET_VOCAB_STATE: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      const idx = dictCoreOf().findVocabItemIndex(list, { id: res.args.id, key: res.args.key });
      if (idx < 0) return { ok: false, error: 'not found' };
      const stPatch = dictCoreOf().buildGraduationStatePatch(res.args.state, Date.now());
      if (!stPatch) return { ok: false, error: 'INVALID_STATE' };
      // 'mastered' 且已毕业幂等跳过（原语义）；其余状态无条件写回
      if (!(res.args.state === 'mastered' && list[idx].graduated)) {
        list[idx] = Object.assign({}, list[idx], stPatch, { updatedAt: Date.now() });
        await vCommit([list[idx]]);
      }
      return { ok: true, item: list[idx] };
    });
  },
  // 1.6.4：词维度删除（记墓碑防跨端复活；目标收集下沉 dict-core filterVocabTargets）
  DELETE_VOCAB: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      if (!res.args.key && !res.args.id) return { ok: false, error: '参数不足' };
      const targets = dictCoreOf().filterVocabTargets(list, { id: res.args.id, key: res.args.key });
      if (!targets.length) return { ok: false, error: 'WORD_NOT_FOUND' };
      const now = Date.now();
      for (const t of targets) recordTombstone(t.word, now);
      await vCommit(null, targets.map(function (x) { return x.id; }));
      return { ok: true, deleted: true, count: list.length };
    });
  },
  SAVE_AUDIO_CLIP: async function (msg, res, sender) { return await saveAudioClip(msg); }, // 1.6.4：切片存储（开放给 content script）
  GET_AUDIO_CLIP: async function (msg, res, sender) { return await getAudioClip(msg); }, // 1.6.4：切片读取（只读）
  DELETE_AUDIO_CLIP: async function (msg, res, sender) { return await deleteAudioClip(msg); }, // 1.6.4：删除切片（破坏性）
  LIST_AUDIO_CLIPS: async function () { return await listAudioClips(); }, // 1.6.5：音频元数据 + 配额
  GC_ORPHAN_AUDIO_CLIPS: async function (msg, res, sender) { return await gcOrphanAudioClips(msg); }, // 1.6.5：孤儿切片 GC
  // 1.6.4：增量同步导出（{ since?, includeAudio? } → 标准同步包）
  SYNC_EXPORT_DELTA: async function (msg, res, sender) {
    const items = vCloneList(await getVocab());
    const audioClips = res.args.includeAudio ? await collectAudioClipsFor(items) : null;
    const payload = buildSyncDeltaPayload(items, VENGINE.tombstones || [],
      { since: res.args.since, includeAudio: res.args.includeAudio, audioClips: audioClips });
    return Object.assign({ ok: true }, payload);
  },
  // 1.6.4：{ payload, strategy } → 合并统计（strategy 白名单校验已下沉 resolver；Round26 载荷加固校验前置闸）
  SYNC_MERGE_DELTA: async function (msg, res) {
    const v = dictCoreOf().validateWebdavSyncPayload(res.args.payload);
    if (!v.ok) return { ok: false, error: (v.errors && v.errors[0]) || 'INVALID_PAYLOAD' };
    return Object.assign({ ok: true }, await applySyncMerge(res.args.payload, res.args.strategy));
  },
  WEBDAV_SYNC_NOW: async function (msg, res, sender) { return await webdavSyncNowWithAudit(msg.config, msg.trigger); }, // 1.6.4：WebDAV 同步（写审计）

  CONFIGURE_SYNC_SCHEDULE: async function (msg, res, sender) { return await configureSyncSchedule(msg); }, // 1.6.5：调度配置 + 闹钟
  CONFIGURE_AUTO_SYNC_ALARM: async function (msg, res, sender) { // Round28（§5 下沉点 3）：周期自动增量对账调度（纯决策下沉 dict-core dispatchSyncSwAction 第 5 动作；chrome.alarms 排程/清除副作用本层落）
    const out = await syncEndpointOf('CONFIGURE_AUTO_SYNC_ALARM', msg);
    try {
      if (out && out.shouldScheduleAlarm === true && chrome.alarms && chrome.alarms.create) chrome.alarms.create(out.alarmName || 'jp-webdav-auto-reconcile', { periodInMinutes: out.intervalMinutes }); else if (chrome.alarms && chrome.alarms.clear) chrome.alarms.clear((out && out.alarmName) || 'jp-webdav-auto-reconcile');
    } catch (_) {}
    return out;
  },
  GET_SYNC_STATUS_LOG: async function () { return await getSyncStatusLog(); }, // 1.6.5：调度 + 审计日志（只读）
  // Round27（§3.2 A.2 Track A）：同步四端点统一收口 syncEndpointOf → dict-core dispatchSyncSwAction（快照拼装/HLC/ETag/包装全下沉）
  GET_SYNC_STATUS: async function () { return await syncEndpointOf('GET_SYNC_STATUS'); },
  GET_SYNC_TELEMETRY: async function () { return await syncEndpointOf('GET_SYNC_TELEMETRY'); },
  TRIGGER_SYNC_RETRY: async function (msg, res, sender) { return await runSyncRetryCycle(res.args && res.args.force === true); },
  RESOLVE_SYNC_CONFLICT: async function (msg, res, sender) { return await runSyncConflictResolution(res.args); },
  GET_SYNC_MERGE_SNAPSHOT: async function () { return await getSyncMergeSnapshot(); }, // 1.6.7（契约1）：合并明细（只读）
  ROLLBACK_LAST_SYNC_MERGE: async function (msg, res, sender) { return await rollbackLastSyncMerge(msg); }, // 1.6.7：整表回滚
  LIST_SYNC_SNAPSHOTS: async function () { return await listSyncSnapshots(); }, // 1.6.8：快照元数据列表（只读）
  PRUNE_SYNC_SNAPSHOTS: async function (msg, res, sender) { return await pruneSyncSnapshots(msg); }, // 1.6.8：快照环形 GC
  GET_CUSTOM_GRAMMAR_CHUNKS: async function (msg, res, sender) { return await getCustomGrammarChunks(msg); }, // 1.6.8：自定义词块读取
  SAVE_CUSTOM_GRAMMAR_CHUNKS: async function (msg, res, sender) { return await saveCustomGrammarChunks(msg); }, // 1.6.8：自定义词块持久化
  RECORD_SHADOWING_RESULT: async function (msg, res, sender) { return await recordShadowingResult(msg); }, // 1.6.8：跟读评分写回
  CAPTURE_TAB_AUDIO_OFFSCREEN: async function (msg, res, sender) { return await captureTabAudioOffscreen(msg, sender); }, // 1.6.6：Offscreen 穿透录音
  WORD_KNOWN: async function (msg, res, sender) { return await markWordKnown(msg.word, true); }, // 1.5.1 已知词标记（生词本锁）
  WORD_UNKNOWN: async function (msg, res, sender) { return await markWordKnown(msg.word, false); },
  // 1.4.7 加固端点：仅扩展页可改复习数据（1.5.2 prev 回传；1.6.0 协议瘦身不回传 list）
  REVIEW_GRADE: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      const idx = list.findIndex(function (x) { return x.id === msg.id; });
      if (idx < 0) return { ok: false, error: 'not found' };
      const prev = list[idx];
      const wasNew = !list[idx].reviews; // 日统计（1.4.0）：首曝=新词
      const grade = msg.grade || 'good';
      list[idx] = applyReview(list[idx], grade);
      await vCommit([list[idx]]); // 1.6.3：单次评分只增量写该词所在桶（高频路径）
      const kinds = [wasNew ? 'new' : 'rev'];
      if (grade === 'again') kinds.push('again');
      bumpDailyStats(kinds); // fire-and-forget：不阻塞评分响应
      return { ok: true, item: list[idx], prev: prev };
    });
  },
  REVIEW_UNDO: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      const id = (res && res.args && res.args.id) || (msg && msg.id);
      const prev = (res && res.args && res.args.prev) || (msg && msg.prev);
      const idx = list.findIndex(function (x) { return x && x.id === id; });
      if (idx < 0 || !prev || typeof prev !== 'object') return { ok: false, error: 'not found' };
      const restored = Object.assign({}, list[idx], {
        stage: Number(prev.stage) || 0,
        reviews: Number(prev.reviews) || 0,
        lapses: Number(prev.lapses) || 0,
        dueAt: prev.dueAt != null ? prev.dueAt : list[idx].dueAt,
        lastReviewAt: prev.lastReviewAt,
        graduated: Boolean(prev.graduated),
        graduatedAt: prev.graduatedAt,
        manualGraduated: prev.manualGraduated,
        updatedAt: Date.now(),
      });
      if (prev.s != null) restored.s = prev.s; else delete restored.s;
      if (prev.d != null) restored.d = prev.d; else delete restored.d;
      list[idx] = restored;
      await vCommit([restored]);
      return { ok: true, item: restored };
    });
  },
  // 1.4.2 用户主权通道：手动毕业（保留 FSRS 参数）
  WORD_MASTER: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      const idx = list.findIndex(function (x) { return x.id === msg.id; });
      if (idx < 0) return { ok: false, error: 'not found' };
      if (list[idx].graduated) return { ok: true, item: list[idx] }; // 已毕业幂等返回
      list[idx] = Object.assign({}, list[idx], {
        graduated: true,
        graduatedAt: Date.now(),
        manualGraduated: true,
        updatedAt: Date.now(),
      });
      await vCommit([list[idx]]);
      return { ok: true, item: list[idx] };
    });
  },
  // 1.4.2：打回再练（dueAt=now 回今日队列）
  WORD_RESUME: async function (msg, res, sender) {
    return await withVocabLock(async function () {
      const list = await getVocab();
      const idx = list.findIndex(function (x) { return x.id === msg.id; });
      if (idx < 0) return { ok: false, error: 'not found' };
      if (!list[idx].graduated) return { ok: true, item: list[idx] }; // 未毕业幂等返回
      list[idx] = Object.assign({}, list[idx], {
        graduated: false,
        graduatedAt: undefined,
        manualGraduated: false,
        dueAt: Date.now(),
        updatedAt: Date.now(),
      });
      await vCommit([list[idx]]);
      return { ok: true, item: list[idx] };
    });
  },
  GET_DECKS: async function () { return { ok: true, decks: await loadDecks() }; }, // P2-2 词书中心
  PRACTICE_GEN: async function (msg, res, sender) { return { ok: true, items: await practiceGen(msg) }; }, // P2-3 题型生成
  GET_DAILY_STATS: async function () { // 1.4.0 日统计（首次顺带回填）
    await ensureStatsBackfill();
    const data = await chrome.storage.local.get(STATS_KEY);
    return { ok: true, stats: (data && data[STATS_KEY]) || {} };
  },
  // 复习卡富数据（1.4.0）：词条全量义项/例句/音调/词网/辨析卡；未命中 ok:false 调用方降级
  CARD_DETAIL: async function (msg, res, sender) {
    const w = res.args.word;
    // 1.5.0：核心词典必等，kanji/pitch 尽力等 400ms 不阻塞
    await loadLocalDict();
    await Promise.race([Promise.all([loadKanjiDict(), loadPitchDict()]), sleep(400)]);
    let found = localDictLookupInflected(w, LOCAL_DICT);
    let hit = found.entry;
    if ((!hit || !Array.isArray(hit.s) || !hit.s.length) && EXT_DICT) {
      found = localDictLookupInflected(w, EXT_DICT);
      hit = found.entry;
    }
    if (!hit || !Array.isArray(hit.s) || !hit.s.length) {
      if (!EXT_DICT) loadExtDict(); // 火后不理：下次起命中
      return { ok: false, error: 'miss' };
    }
    const lemma = found.lemma || '';
    const kana = (hit.k && hit.k[0]) || String(msg.kana || '');
    return {
      ok: true,
      word: w,
      lemma: lemma,
      kana: kana,
      pos: hit.p || '',
      senses: sensesFromLocal(hit, 20),
      examples: Array.isArray(hit.ex) ? hit.ex.slice(0, 6) : [],
      pitch: pitchFor(w, kana, lemma, lemma && hit.k && hit.k[0] ? hit.k[0] : '', hit.w),
      xref: await xrefFor(w, hit), // 1.4.4 任务C：词条内 xr + 独立索引合并
      kanjiList: kanjiListFor(w),
      jlpt: hit.j || 0,
      frq: hit.r || 0,
      syn: await synHits(w, lemma),
    };
  },
  // 新词来源推荐（1.4.0）：索引排序/过滤/切片下沉 dict-core resolvePersonalCandidateWindow
  GET_PERSONAL_CANDIDATES: async function (msg, res, sender) {
    await migratePersonalDict();
    const idx = await loadPersonalIndex();
    const vocab = await getVocab();
    const saved = new Set(vocab.map(function (x) { return normalizeWord(x.word); }));
    const knownMap = await getJpKnown();
    const wnd = dictCoreOf().resolvePersonalCandidateWindow(idx, saved, knownMap, res.args.offset, res.args.limit);
    const win = wnd.words;
    // 只取窗口内条目（并发单键 get）；极端漂移兜底（索引在、数据键不在）跳过该词
    const entries = await Promise.all(win.map((w) =>
      chrome.storage.local.get('jp:' + w).then((d) => d['jp:' + w] || null).catch(() => null)));
    const list = [];
    for (let i = 0; i < win.length; i++) {
      const e = entries[i];
      if (!e || !e.meaning) continue;
      const w = win[i];
      list.push({ word: w, kana: String(e.kana || '').slice(0, 60), pos: String(e.pos || '').slice(0, 30), meaning: String(e.meaning).slice(0, 60), senses: Array.isArray(e.senses) ? e.senses.slice(0, 8) : [], ts: e.ts || 0 });
    }
    return { ok: true, list: list, total: wnd.total };
  },
  OPEN_SIDEPANEL: async function (msg, res, sender) { // 1.6.0：msg.review 先落意向键再开面板

    if (msg.review) {
      try { await chrome.storage.local.remove(JP_REVIEW_PENDING_KEY); } catch (_) {}
      try { await chrome.storage.local.set({ [JP_REVIEW_PENDING_KEY]: { at: Date.now() } }); } catch (_) {}
    }
    await openSidePanel(sender && sender.tab);
    return { ok: true };
  },
  DELETE_WORD: async function (msg, res, sender) { // 1.4.7 加固：删除记墓碑

    return await withVocabLock(async function () {
      const list = await getVocab();
      const del = list.find(function (x) { return x && x.id === msg.id; });
      if (del) recordTombstone(del.word, Date.now());
      await vCommit(null, [msg.id]);
      return { ok: true, deleted: true, count: list.length };
    });
  },
  CLEAR_VOCAB: async function () { // 1.5.0：整表清空走同一把锁

    await withVocabLock(async function () { await saveVocab([]); });
    return { ok: true, list: [] };
  },
  CLEAR_PERSONAL: async function () { // 重建个人词库（jpIndex 逐键移除 + 快照作废）

    try {
      const idx = await loadPersonalIndex();
      const pdKeys = Object.keys(idx).map(function (w) { return 'jp:' + w; });
      pdKeys.push(JP_INDEX_KEY, 'jpCount');
      await chrome.storage.local.remove(pdKeys);
      JP_INDEX = {}; // 内存索引同步清空
    } catch (_) {}
    await chrome.storage.local.remove(PERSONAL_KEY); // 旧版整包键兜底
    await chrome.storage.local.remove(GEN_EX_KEY); // LLM 生成的例句一并重建
    LOOKUP_CACHE.clear();
    try { await dictCacheSet(LOOKUP_LRU_SNAPSHOT_KEY, { dv: null, at: Date.now(), items: [] }); } catch (_) {}
    return { ok: true };
  },
  GET_TODAY_COUNT: async function () { // 今日统计下沉 dict-core；due 计数留本层
    const list = await getVocab();
    const stats = dictCoreOf().computeTodayVocabStats(list, Date.now());
    const due = list.filter(function (x) {
      return isDueItem(x);
    }).length;
    return { ok: true, count: stats.count, total: stats.total, due: due };
  },
  GET_USER_SITES: async function () {
    const list = await getUserSites();
    let registered = [];
    try {
      const reg = await chrome.scripting.getRegisteredContentScripts();
      registered = reg.map(function (x) { return x.id; });
    } catch (_) {}
    return { ok: true, list: list, registered: registered };
  },
  REGISTER_SITE: async function (msg, res, sender) { // 仅扩展页；origin 校验已下沉
    await registerSite(res.args.origin, res.args.pattern);
    await injectIntoTabs(res.args.origin);
    return { ok: true, list: await getUserSites() };
  },
  UNREGISTER_SITE: async function (msg, res, sender) {
    const removed = await removeSite(res.args.origin);
    return { ok: true, removed: removed, list: await getUserSites() };
  },
  TEST_LLM: async function (msg, res, sender) { // 仅扩展页 LLM 探活；baseUrl 校验已下沉
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (res.args.apiKey) headers.Authorization = 'Bearer ' + res.args.apiKey;
      const resp = await fetch(res.args.baseUrl + '/chat/completions', { method: 'POST', headers: headers,
        body: JSON.stringify({ model: res.args.model || 'gpt-4o-mini', max_tokens: 8, messages: [{ role: 'user', content: 'hi' }] }) });
      if (!resp.ok) return { ok: false, error: 'HTTP ' + resp.status + ' ' + (await resp.text()).slice(0, 120) };
      return { ok: true, model: res.args.model || 'ok' };
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  },
  CLEAR_HISTORY: async function () { // 1.5.1：连防抖缓冲一起清
    histBuffer = [];
    await chrome.storage.local.remove(HISTORY_KEY);
    return { ok: true };
  },
};

// —— Round25（§4.1 Track A）：路由解析形状兜底（dict-core 不可得时触达）——
// 冻结沙箱（无 importScripts）与极端加载失败保底：别名 + 守卫保真 + args=msg 透传
//（参数规整/错误文案由 dict-core 权威面承担；生产 REQUIRED_FUNCTIONS 12 项审计保证在场）。
const SW_ROUTE_OPEN_FALLBACK = new Set('GET_SETTINGS LOOKUP GRAMMAR_SCAN GET_HISTORY TRIM_WORD KANJI_LOOKUP SEGMENT_SENTENCE FORWARD_LOOKUP REVERSE_LOOKUP TRANSLATE_SENTENCE BATCH_TRANSLATE_SENTENCES SPEAK_TTS STOP_TTS VOD_TRANSCRIPT_LOAD CONTEXT_SENSE ENRICH_WORD ADD_VOCAB ADD_VOCAB_WITH_AUDIO BATCH_LOOKUP_WORDS VERIFY_SW_DECOUPLING_STATE BATCH_SAVE_WORDS GET_SW_PERF_METRICS GET_FSRS_SCHEDULER_METRICS FIND_WORD GET_VOCAB LIST_VOCAB_TAGS UPDATE_VOCAB SAVE_AUDIO_CLIP GET_AUDIO_CLIP GET_SYNC_STATUS_LOG GET_SYNC_MERGE_SNAPSHOT LIST_SYNC_SNAPSHOTS GET_CUSTOM_GRAMMAR_CHUNKS CAPTURE_TAB_AUDIO_OFFSCREEN GET_DECKS GET_TODAY_COUNT GET_USER_SITES OPEN_SIDEPANEL GET_SYNC_STATUS GET_SYNC_TELEMETRY FURIGANA_ANNOTATE_BATCH BUBBLE_MARK_KNOWN NEWS_AI_EXPLAIN CAPTURE_VIDEO_FRAME_FALLBACK LIVE_ASR_STATUS LIVE_ASR_STATUS_UPDATE LIVE_RING_SLICE_WAV LIVE_CUE_INGEST ANKI_PUSH_MINING_CARD'.split(' '));
const SW_ROUTE_EXT_FALLBACK = new Set('SAVE_SETTINGS CLEAR_HISTORY IMPORT_WORDS SET_VOCAB_TAGS RATE_VOCAB SET_VOCAB_STATE DELETE_VOCAB DELETE_AUDIO_CLIP SYNC_EXPORT_DELTA SYNC_MERGE_DELTA WEBDAV_SYNC_NOW CONFIGURE_SYNC_SCHEDULE CONFIGURE_AUTO_SYNC_ALARM ROLLBACK_LAST_SYNC_MERGE PRUNE_SYNC_SNAPSHOTS SAVE_CUSTOM_GRAMMAR_CHUNKS RECORD_SHADOWING_RESULT LIST_AUDIO_CLIPS GC_ORPHAN_AUDIO_CLIPS WORD_KNOWN WORD_UNKNOWN REVIEW_GRADE REVIEW_UNDO WORD_MASTER WORD_RESUME PRACTICE_GEN GET_DAILY_STATS CARD_DETAIL GET_PERSONAL_CANDIDATES DELETE_WORD CLEAR_VOCAB CLEAR_PERSONAL REGISTER_SITE UNREGISTER_SITE TEST_LLM TRIGGER_SYNC_RETRY RESOLVE_SYNC_CONFLICT LIVE_ASR_START LIVE_ASR_STOP'.split(' '));
function resolveSwRouterActionFallback(msg, senderProfile) {
  const type = msg && typeof msg === 'object' && !Array.isArray(msg) ? msg.type : undefined;
  const action = type === 'SAVE_WORD' ? 'ADD_VOCAB' : (typeof type === 'string' ? type : '');
  if (SW_ROUTE_OPEN_FALLBACK.has(action)) return { ok: true, action: action, args: msg };
  if (SW_ROUTE_EXT_FALLBACK.has(action)) { if (!senderProfile || senderProfile.extensionPage !== true) return { ok: false, error: 'forbidden' }; return { ok: true, action: action, args: msg }; }
  return { ok: false, error: 'unknown type ' + (msg && msg.type) };
}

async function handle(msg, sender) {
  const senderProfile = { contentScript: isContentScriptSender(sender), extensionPage: isOurExtensionPage(sender) };
  const DC = dictCoreOf();
  const res = (DC && typeof DC.resolveSwRouterAction === 'function')
    ? DC.resolveSwRouterAction(msg, senderProfile)
    : resolveSwRouterActionFallback(msg, senderProfile);
  if (!res.ok) return res;
  const h = SW_ROUTER_HANDLERS[res.action];
  if (h) return h(msg, res, sender);
  return { ok: false, error: 'unknown type ' + (msg && msg.type) };
}
