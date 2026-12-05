#!/usr/bin/env node
// sw-load.test.js — service worker 词典加载层单测（node 直跑，无需 Chrome）
// 原理：vm 沙箱执行 service-worker.js；stub 掉 chrome/*、indexedDB（内存实现）、
// fetch（chrome-extension://…/src/data/x → 真实文件）。断言失败退出码 1。
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = fs.readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf-8');
const DATA = path.join(ROOT, 'src', 'data');
const BUILD = path.join(ROOT, '..', '日文翻译插件-build'); // 整包词典与构建管线已移出扩展目录
let failures = 0;
let totalPass = 0;
function assert(cond, msg) {
  console.log((cond ? '  ✓ ' : '  ✗ ') + msg);
  if (!cond) failures++;
  else totalPass++;
}

// —— 内存版 IndexedDB（覆盖 SW 用到的 get/put/openCursor 面）——
function makeIDB() {
  const store = new Map();
  return {
    _store: store,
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

// —— chrome stub ——
function makeChrome(idb, opts) {
  const versionsOverride = opts.versionsOverride || null;
  const fetchCount = { n: 0 };
  const fetch = async function (url) {
    fetchCount.n++;
    const rel = String(url).replace(/^chrome-extension:\/\/[^/]+\//, '');
    if (rel.endsWith('versions.json')) {
      const real = JSON.parse(fs.readFileSync(path.join(DATA, 'versions.json'), 'utf-8'));
      return { json: async () => (versionsOverride ? Object.assign({}, real, versionsOverride) : real) };
    }
    let file = path.join(ROOT, rel);
    if (!fs.existsSync(file) && fs.existsSync(path.join(BUILD, path.basename(rel)))) {
      file = path.join(BUILD, path.basename(rel)); // 整包 jmdict-full.json 在 BUILD
    }
    return { json: async () => JSON.parse(fs.readFileSync(file, 'utf-8')) };
  };
  const chrome = {
    runtime: {
      id: 'test',
      getURL: (p) => 'chrome-extension://test/' + p,
      onInstalled: { addListener() {} },
      onMessage: { addListener(fn) { chrome.__onMessage = fn; } },
      sendMessage: async () => null,
    },
    contextMenus: { create() {}, removeAll(cb) { cb && cb(); }, onClicked: { addListener() {} } },
    commands: { onCommand: { addListener() {} } },
    permissions: { contains: async () => false, request: async () => false },
    scripting: { executeScript: async () => [] },
    sidePanel: { setOptions: async () => {}, setPanelBehavior: async () => {} },
    // Round25（§4.1）：storage.local 升级为内存 Map 实现（get/set/remove 真实读写），
    // 支撑 UPDATE_VOCAB fsrs 六字段端到端落盘断言；旧 stub（get 恒空）只够只读端点
    storage: {
      local: {
        _m: {},
        async get(k) {
          const keys = Array.isArray(k) ? k : (k && typeof k === 'object') ? Object.keys(k) : [k];
          const out = {};
          for (const kk of keys) if (kk in this._m) out[kk] = this._m[kk];
          return out;
        },
        async set(o) { Object.assign(this._m, o); },
        async remove(keys) { for (const k of [].concat(keys)) delete this._m[k]; },
      },
      session: { get: async () => ({}), set: async () => {} },
    },
    tabs: { query: async () => [], sendMessage: async () => null, create: async () => {} },
    __fetchCount: fetchCount,
  };
  return { chrome, fetch };
}

async function runSandbox(opts) {
  const idb = makeIDB();
  const { chrome, fetch } = makeChrome(idb, opts);
  const sandbox = {
    chrome, fetch, indexedDB: idb, IDBKeyRange: { bound: (a, b) => ({ a, b }) },
    console, setTimeout, clearTimeout, URL, Date, Math, JSON,
    Promise, Object, Array, Map, Set, String, Number, RegExp, Error, isNaN, parseInt, parseFloat,
  };
  // Round21（§4.1.2(3)）：importScripts 桩（SW 顶部真实加载 dict-core.js；__JP_DICT_CORE_SANDBOX_STUB__
  // 标记供 SW 保持引擎 testMode 沙箱语义）。
  sandbox.importScripts = Object.assign(function (p) {
    if (String(p || '').indexOf('dict-core.js') >= 0) {
      vm.runInContext(DICT_CORE_SRC, sandbox, { filename: 'dict-core.js' });
      return;
    }
    if (String(p || '').indexOf('sw-live-asr.js') >= 0) {
      vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/background/sw-live-asr.js'), 'utf-8'), sandbox, { filename: 'sw-live-asr.js' });
      return;
    }
    throw new Error('importScripts stub: unsupported path: ' + p);
  }, { __JP_DICT_CORE_SANDBOX_STUB__: true });
  vm.createContext(sandbox);
  const src = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf-8');
  vm.runInContext(src, sandbox, { filename: 'service-worker.js' });
  await new Promise((r) => setTimeout(r, 30)); // 顶层预热的同步启动
  return sandbox;
}

(async () => {
  console.log('== 1. 整包模式（强制关分片：验证 fallback 路径仍在）==');
  const sw = await runSandbox({ versionsOverride: { fullSharded: false } });
  const common = await sw.loadLocalDict();
  assert(common instanceof Map && common.size > 70000, `loadLocalDict → Map(${common.size} 键 ≥70000)`);
  assert(!!common.get('お菓子'), 'common 命中 お菓子');
  const hasMonolithicFull = fs.existsSync(path.join(DATA, 'jmdict-full.json'))
    || fs.existsSync(path.join(BUILD, 'jmdict-full.json'));
  if (hasMonolithicFull) {
    const ext = await sw.loadExtDict();
    assert(ext instanceof Map && ext.size > 300000, `loadExtDict 整包模式 → Map(${ext.size} 键 ≥300000)`);
    const ss = ext.get('ＳＳ');
    assert(ss && Array.isArray(ss.s) && ss.s.length === 9, `ＳＳ 义项 9 条（修正义项已生效）`);
  } else {
    console.log('  ⊘ 跳过整包 jmdict-full.json 检查（开源仓库仅随包分发 full-shards 分片；第 3 节覆盖真实分片校验）');
  }
  await sw.loadPitchDict();
  assert(sw.pitchFor('動詞', 'どうし', '', '') === '平板', "pitchFor(動詞) = 平板");
  await sw.loadKanjiDict();
  const kj = sw.kanjiInfo('動');
  assert(kj && kj.on.indexOf('ドウ') >= 0, 'kanjiInfo(動).on 含 ドウ');
  assert(extBucketOK(sw), 'extBucket 与分片文件一致（ＳＳ→x33 / ラーメン→ら）');

  console.log('== 2. ENRICH_WORD 消息 ==');
  const enr = await new Promise((resolve) => {
    let done = false;
    sw.chrome.__onMessage({ type: 'ENRICH_WORD', word: '動詞', kana: 'どうし' }, {}, (resp) => {
      done = true; resolve(resp);
    });
    setTimeout(() => { if (!done) resolve(null); }, 8000);
  });
  assert(enr && enr.pitch === '平板', 'ENRICH_WORD.pitch = 平板');
  assert(enr && Array.isArray(enr.kanji) && enr.kanji.length === 2 && enr.kanji[0].ch === '動' && /ドウ/.test(enr.kanji[0].rd),
    'ENRICH_WORD.kanji 提取 動（ドウ/…）');

  console.log('== 3. 分片模式（stub 强制 fullSharded:true）==');
  const sw2 = await runSandbox({ versionsOverride: { fullSharded: true } });
  const shell = await sw2.loadExtDict();
  assert(shell instanceof Map, '分片模式 EXT_DICT = Map 实例（get 被遮蔽）');
  const b = sw2.extBucket('ＳＳ');
  assert(b === 'x33', `extBucket(ＳＳ) = ${b}`);
  assert(shell.get('ＳＳ') === undefined, '未加载桶：同步 get → undefined（不炸）');
  await sw2.loadExtShard(b);
  const hit = shell.get('ＳＳ');
  assert(hit && hit.s.length === 9, '后台加载分片后 shell.get(ＳＳ) → 9 义项');
  const miss = shell.get('ぜんぜん存在的ないこと');
  assert(miss === undefined, '已加载桶内不存在的键 → undefined');

  console.log('== 4. SW 性能遥测与物理行数（Round22 Track A / Round23 版本联动 / Round26~29 升版）==');
  const perfRep = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'GET_SW_PERF_METRICS' }, {}, (resp) => {
      done = true; resolve(resp);
    });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(perfRep && perfRep.ok === true && perfRep.version === '2.0.0'
    && typeof perfRep.shardSampleCount === 'number' && typeof perfRep.avgShardLoadMs === 'number'
    && typeof perfRep.p95BatchSaveMs === 'number' && typeof perfRep.cacheHitRate === 'number'
    && typeof perfRep.swPhysicalLines === 'number' && perfRep.swPhysicalLines <= 6550
    && typeof perfRep.timestamp === 'number',
    'GET_SW_PERF_METRICS 端点返回合法 8 键遥测响应（version=2.0.0，行数 ≤6550）');
  const swLines = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf-8').split('\n').length - 1;
  assert(swLines > 0 && swLines <= 6545, `service-worker.js 物理行数 ${swLines}（模块化瘦身后 ≤6,545）`);
  assert(swLines <= 6550, 'service-worker.js 行数 Round30 目标红线 ≤6,545（硬红线 6,600 由 dict-core 双重把关）');

  console.log('== 5. Round26 v1.7.6 版本与契约一致性（Track A：manifest ↔ dict-core ↔ SW 端点三方可对齐）==');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf-8'));
  const DC23 = sw2.__JP_DICT_CORE__;
  assert(manifest.version === '2.0.0' && perfRep && perfRep.version === '2.0.0'
    && DC23 && DC23.DICT_CORE_VERSION === '2.0.0' && DC23.SW_PERF_SNAPSHOT_VERSION === '2.0.0',
    'manifest.json ↔ GET_SW_PERF_METRICS 响应 ↔ dict-core 版本常量三方对齐 2.0.0（N2 契约核验）');
  assert(typeof DC23.buildMistakeGovernanceSummary === 'function'
    && typeof DC23.filterMistakeGovernanceEntries === 'function'
    && typeof DC23.validatePreDeliveryGate === 'function',
    'SW 沙箱内 dict-core Round23 三冻结纯函数在场（buildMistakeGovernanceSummary/filterMistakeGovernanceEntries/validatePreDeliveryGate）');
  assert(Array.isArray(DC23.MISTAKE_GOV_SORT_MODES) && DC23.MISTAKE_GOV_SORT_MODES.length === 3
    && DC23.MISTAKE_GOV_SORT_MODES.join('|') === 'wrongCount_desc|lastWrongAt_desc|word_asc',
    'MISTAKE_GOV_SORT_MODES 冻结 3 模式白名单（wrongCount_desc/lastWrongAt_desc/word_asc）');

  console.log('== 6. Round24/26 FSRS 全局统合排程端点与纯函数（Track A §2.2：GET_FSRS_SCHEDULER_METRICS + 三新函数）==');
  const fsrsRep = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'GET_FSRS_SCHEDULER_METRICS' }, {}, (resp) => {
      done = true; resolve(resp);
    });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!fsrsRep && fsrsRep.ok === true && fsrsRep.version === '2.0.0'
    && typeof fsrsRep.totalTracked === 'number' && typeof fsrsRep.dueCount === 'number'
    && typeof fsrsRep.highRiskCount === 'number' && typeof fsrsRep.avgStability === 'number'
    && typeof fsrsRep.avgDifficulty === 'number' && typeof fsrsRep.avgRetrievability === 'number'
    && !!fsrsRep.jlptRiskBreakdown && typeof fsrsRep.timestamp === 'number',
    'GET_FSRS_SCHEDULER_METRICS 薄代理端点返回冻结 10 键响应（ok + version=2.0.0，空库全 0 合法）');
  assert(!!fsrsRep && !!fsrsRep.jlptRiskBreakdown
    && ['N1', 'N2', 'N3', 'N4', 'N5', 'other'].every((k) => typeof fsrsRep.jlptRiskBreakdown[k] === 'number')
    && Object.keys(fsrsRep.jlptRiskBreakdown).length === 6,
    'GET_FSRS_SCHEDULER_METRICS jlptRiskBreakdown 冻结 6 键（N1~N5 + other，全数值）');
  assert(typeof DC23.buildUnifiedFsrsReviewQueue === 'function'
    && typeof DC23.computeFsrsSchedulerMetrics === 'function'
    && typeof DC23.formatBytesMb === 'function',
    'SW 沙箱内 dict-core Round24 三冻结纯函数在场（buildUnifiedFsrsReviewQueue/computeFsrsSchedulerMetrics/formatBytesMb）');
  assert(DC23.formatBytesMb(1048576) === '1.00 MiB' && DC23.formatBytesMb(0) === '0.00 MiB'
    && DC23.formatBytesMb(-1) === '0.00 MiB' && DC23.formatBytesMb(NaN) === '0.00 MiB'
    && DC23.formatBytesMb(48989530) === '46.72 MiB',
    'formatBytesMb 1024 进制 MiB 口径向量（1.00 MiB / 0.00 MiB 兜底 / 46.72 MiB）');
  assert(JSON.stringify(DC23.buildUnifiedFsrsReviewQueue(null, undefined, {})) === '[]'
    && (() => { const m = DC23.computeFsrsSchedulerMetrics([], [], { nowMs: 1700000000000 });
      return m.ok === true && m.version === '2.0.0' && m.totalTracked === 0 && m.dueCount === 0
        && m.highRiskCount === 0 && m.avgStability === 0 && m.avgDifficulty === 0
        && m.avgRetrievability === 0 && Object.keys(m.jlptRiskBreakdown).length === 6; })(),
    '空/非法输入安全兜底：队列 → []，指标 → 全 0 十键合法结构（ok + version=2.0.0）');
  const gateOk26 = DC23.validatePreDeliveryGate({ manifestVersion: '2.0.0', nodeAssertions: 5560, e2eAssertions: 450, failCount: 0, skipCount: 0, zipValid: true, tarValid: true });
  assert(gateOk26.ok === true && gateOk26.totalAssertions === 6010,
    'validatePreDeliveryGate 升版 2.0.0 口径（5560/450/6010 边界全过 + totalAssertions=6010）');

  console.log('== 7. Round25 v1.7.5 Track A 专项：路由解析下沉 / fsrs 白名单六字段落盘端到端（§4.1）==');
  assert(typeof DC23.resolveSwRouterAction === 'function' && typeof DC23.sanitizeVocabPatchPayload === 'function',
    'SW 沙箱内 dict-core Round25 双冻结纯函数在场（resolveSwRouterAction/sanitizeVocabPatchPayload）');
  const aliasRes = DC23.resolveSwRouterAction({ type: 'SAVE_WORD', entry: {} }, { extensionPage: false });
  assert(aliasRes.ok === true && aliasRes.action === 'ADD_VOCAB',
    'resolveSwRouterAction 别名归一：SAVE_WORD → ADD_VOCAB（1.6.3 冻结别名）');
  const guardRes = DC23.resolveSwRouterAction({ type: 'RATE_VOCAB', id: 'x' }, { extensionPage: false });
  const openRes = DC23.resolveSwRouterAction({ type: 'UPDATE_VOCAB', word: '語', patch: {} }, { extensionPage: false });
  assert(guardRes.ok === false && guardRes.error === 'forbidden' && openRes.ok === true,
    'resolveSwRouterAction 守卫分级：非扩展页 RATE_VOCAB → forbidden / 开放端点 UPDATE_VOCAB 放行');
  const unkRes = DC23.resolveSwRouterAction({ type: '不存在的端点' }, {});
  assert(unkRes.ok === false && unkRes.error === 'unknown type 不存在的端点',
    'resolveSwRouterAction 未知 type 错误文案逐字冻结（unknown type <type>）');
  const sanRes = DC23.sanitizeVocabPatchPayload({ fsrs: { s: 4.2, d: 6.5, dueAt: 1700000000000, lastReviewAt: 1699999000000, reviews: 3, lapses: 1 } }, {});
  assert(sanRes.ok === true && sanRes.keys.indexOf('fsrs') >= 0
    && sanRes.fields.fsrs.s === 4.2 && sanRes.fields.fsrs.d === 6.5
    && sanRes.fields.fsrs.dueAt === 1700000000000 && sanRes.fields.fsrs.lastReviewAt === 1699999000000
    && sanRes.fields.fsrs.reviews === 3 && sanRes.fields.fsrs.lapses === 1,
    'sanitizeVocabPatchPayload fsrs 白名单六字段全量放行向量（s/d/dueAt/lastReviewAt/reviews/lapses）');
  const sanBad = DC23.sanitizeVocabPatchPayload({ fsrs: { reviews: -1, lapses: 'x', dueAt: -5 } }, {});
  assert(sanBad.ok === true && sanBad.keys.length === 0,
    'sanitizeVocabPatchPayload 非法 fsrs 子字段全拒（reviews<0/非数 dueAt<0 → 不产出 fields.fsrs）');
  // UPDATE_VOCAB 端到端：fsrs 六字段经端点写回 16 桶词条（气泡评分与侧栏复习卡落库同构）
  const seed = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'ADD_VOCAB', entry: { word: '白名單語', meaning: '白名单测试词' } }, {}, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!seed && seed.ok === true && !!seed.item, 'UPDATE_VOCAB 前置种子：ADD_VOCAB 新建词条成功');
  const upRes = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { fsrs: { s: 7.5, d: 4.5, dueAt: 1700000000000, lastReviewAt: 1699999000000, reviews: 2, lapses: 1 } } }, {}, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!upRes && upRes.ok === true && upRes.item.s === 7.5 && upRes.item.d === 4.5
    && upRes.item.dueAt === 1700000000000 && upRes.item.lastReviewAt === 1699999000000
    && upRes.item.reviews === 2 && upRes.item.lapses === 1,
    'UPDATE_VOCAB 端到端：fsrs 六字段（s/d/dueAt/lastReviewAt/reviews/lapses）全量落盘（OBS-24-2 闭环）');
  const upBad = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { fsrs: { reviews: -9 } } }, {}, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!upBad && upBad.ok === false && upBad.error === 'NO_VALID_FIELDS',
    'UPDATE_VOCAB 负向：fsrs 子字段全非法 → NO_VALID_FIELDS（changed 语义逐字保持）');
  assert(DC23.SW_MAX_ALLOWED_PHYSICAL_LINES === 6600
    && Array.isArray(DC23.DICT_CORE_REQUIRED_FUNCTIONS) && DC23.DICT_CORE_REQUIRED_FUNCTIONS.length === 28
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('resolveSwRouterAction') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('sanitizeVocabPatchPayload') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('createSyncRetryState') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('mergeVocabSyncRecords') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('advanceHybridLogicalClock') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('compareHlcTimestamps') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('mergeFieldVersionVectors') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('verifyWebdavEtagPrecondition') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('planIncrementalBucketReconcile') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('evaluateSyncCriticalNotification') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('verifyRemoteWebdavHttpsContract') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('computeShardWarmupBudget') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('verifyPreDeliveryScriptHygiene') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('verifyGateThresholdSingleSource') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('reconcileMediaSyncOutboxRollback') >= 0
    && DC23.DICT_CORE_REQUIRED_FUNCTIONS.indexOf('evaluateBackupStorageWatermarkAudit') >= 0,
    'dict-core Round29 冻结常量：SW_MAX_ALLOWED_PHYSICAL_LINES=6600 + REQUIRED_FUNCTIONS 28 项（含 Round26/Round27 各四新函数 + Round28 五新函数 + Round29 三新函数）');

  console.log('== 8. Round26 v1.7.6 Track A 专项：同步路由扩展、解耦审计与端到端消息闭环（§3.1）==');
  const swSrc = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf-8');
  const auditRes = DC23.auditSwDecouplingHealth({ swSourceText: swSrc, dictCoreObj: DC23, maxAllowedLines: 6550 });
  assert(auditRes.ok === true && auditRes.lineBudgetPassed === true && auditRes.swLineCount <= 6545
    && auditRes.dictCoreLoaded === true && auditRes.missingFunctions.length === 0,
    'auditSwDecouplingHealth 实测 SW 物理行数 ≤ 6545（门禁 ≤ 6550）且 28 纯函数完整');

  const rStatus = DC23.resolveSwRouterAction({ type: 'GET_SYNC_STATUS' }, { extensionPage: false });
  assert(rStatus.ok === true && rStatus.action === 'GET_SYNC_STATUS',
    'resolveSwRouterAction: GET_SYNC_STATUS 开放端点放行');

  const rTelem = DC23.resolveSwRouterAction({ type: 'GET_SYNC_TELEMETRY' }, { extensionPage: false });
  assert(rTelem.ok === true && rTelem.action === 'GET_SYNC_TELEMETRY',
    'resolveSwRouterAction: GET_SYNC_TELEMETRY 开放端点放行');

  const rRetryGuard = DC23.resolveSwRouterAction({ type: 'TRIGGER_SYNC_RETRY' }, { extensionPage: false });
  assert(rRetryGuard.ok === false && rRetryGuard.error === 'forbidden',
    'resolveSwRouterAction: TRIGGER_SYNC_RETRY 仅扩展页（非扩展页 forbidden）');

  const rConflictGuard = DC23.resolveSwRouterAction({ type: 'RESOLVE_SYNC_CONFLICT' }, { extensionPage: false });
  assert(rConflictGuard.ok === false && rConflictGuard.error === 'forbidden',
    'resolveSwRouterAction: RESOLVE_SYNC_CONFLICT 仅扩展页（非扩展页 forbidden）');

  const rConflictBadRes = DC23.resolveSwRouterAction({ type: 'RESOLVE_SYNC_CONFLICT', conflictId: 'c1', resolution: 'invalid_mode' }, { extensionPage: true });
  assert(rConflictBadRes.ok === false && rConflictBadRes.error === 'INVALID_RESOLUTION',
    'resolveSwRouterAction: RESOLVE_SYNC_CONFLICT 非法 resolution 模式被拒');

  const rRetryForce = DC23.resolveSwRouterAction({ type: 'TRIGGER_SYNC_RETRY', force: 1 }, { extensionPage: true });
  assert(rRetryForce.ok === true && rRetryForce.args && rRetryForce.args.force === true,
    'resolveSwRouterAction: TRIGGER_SYNC_RETRY 参数规整（force: 1 → true）');

  const statusRep = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'GET_SYNC_STATUS' }, { url: 'chrome-extension://test/popup.html' }, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!statusRep && statusRep.ok === true && statusRep.version === '2.0.0'
    && statusRep.badgeState === 'is-synced' && statusRep.health === 'healthy'
    && statusRep.status === 'IDLE' && statusRep.pendingCount === 0
    && typeof statusRep.hlc === 'string' && statusRep.dispatchedBy === 'dispatchSyncSwAction',
    'GET_SYNC_STATUS 端到端：空库装配响应（ok + version 2.0.0 + is-synced + healthy + N1 别名键 status/pendingCount + hlc 包装键）');

  const telemRep = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'GET_SYNC_TELEMETRY' }, { url: 'chrome-extension://test/popup.html' }, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!telemRep && telemRep.ok === true && telemRep.version === '2.0.0'
    && typeof telemRep.successRate === 'number' && typeof telemRep.hlc === 'string',
    'GET_SYNC_TELEMETRY 端到端：遥测快照响应（ok + version 2.0.0 + successRate + hlc 包装键）');

  const confMissRep = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'RESOLVE_SYNC_CONFLICT', resolution: 'keep-local', conflictId: 'non_existent_id' }, { url: 'chrome-extension://test/popup.html' }, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!confMissRep && confMissRep.ok === false && confMissRep.error === 'CONFLICT_NOT_FOUND',
    'RESOLVE_SYNC_CONFLICT 端到端：未定址冲突安全拦截 CONFLICT_NOT_FOUND');

  const retryRep = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'TRIGGER_SYNC_RETRY', force: true }, { url: 'chrome-extension://test/popup.html' }, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!retryRep && typeof retryRep.ok === 'boolean' && !!retryRep.retry && typeof retryRep.retry.state === 'string',
    'TRIGGER_SYNC_RETRY 端到端：消息闭环触发（返回确定性状态响应）');

  console.log('== 9. Round27 v1.7.7→1.7.8 Track A 专项：HLC / ETag 锁 / dispatchSyncSwAction 统一调度（§3.2）==');
  const DC27 = sw2.__JP_DICT_CORE__;
  const hFresh27 = DC27.advanceHybridLogicalClock(null, null, 1700000000000, 'sw');
  assert(hFresh27.wallTimeMs === 1700000000000 && hFresh27.counter === 0 && hFresh27.packed === '1700000000000:0000:sw'
    && hFresh27.isValid === true && hFresh27.driftMs === 0,
    'advanceHybridLogicalClock 空钟起步向量（packed 4 位补零冻结格式，isValid true）');
  const hAdv27 = DC27.advanceHybridLogicalClock('1700000000100:0003:sw', null, 1700000000000, 'sw');
  assert(hAdv27.wallTimeMs === 1700000000100 && hAdv27.counter === 4 && hAdv27.driftMs === 100,
    'advanceHybridLogicalClock 本地钟主导演进（wall 保本地 / counter+1 / driftMs 记录前向偏移）');
  assert(DC27.compareHlcTimestamps('1700000000100:0001:a', '1700000000050:0009:b') === 1
    && DC27.compareHlcTimestamps(1700000000000, '1699999999999:0001:a') === 1
    && DC27.compareHlcTimestamps('x:0001:a', null) === 0,
    'compareHlcTimestamps 全序向量（wall 优先 + 数字提升 legacy + 双非法 → 0）');
  const etMatch27 = DC27.verifyWebdavEtagPrecondition('"abc"', 'W/"abc"', 'PUT');
  assert(etMatch27.ok === true && etMatch27.status === 204 && etMatch27.normalizedLocalEtag === 'abc',
    'verifyWebdavEtagPrecondition If-Match 匹配（弱标记 W/ 归一后判等 → 204）');
  const etMiss27 = DC27.verifyWebdavEtagPrecondition('abc', 'def', 'PUT');
  assert(etMiss27.ok === false && etMiss27.status === 412 && etMiss27.conflictReason === 'etag-mismatch',
    'verifyWebdavEtagPrecondition If-Match 失配 → 412 etag-mismatch（并发锁检出内核）');
  const dispStatus27 = DC27.dispatchSyncSwAction('GET_SYNC_STATUS', null, {
    nowMs: 1700000000000, nodeId: 'sw', rawRetryState: { state: 'IDLE' }, rawConflicts: [], schedule: {}, logs: [],
  });
  assert(dispStatus27.ok === true && dispStatus27.version === '2.0.0' && dispStatus27.status === 'IDLE'
    && dispStatus27.pendingCount === 0 && dispStatus27.dispatchedBy === 'dispatchSyncSwAction'
    && typeof dispStatus27.hlc === 'string',
    'dispatchSyncSwAction GET_SYNC_STATUS 直调：快照装配 + N1 别名键 + 返回体包装（hlc/dispatchedBy）');
  assert(typeof DC27.buildSyncStatusLogView === 'function'
    && DC27.buildSyncStatusLogView({ schedule: { intervalMinutes: 30, syncOnStartup: true, lastSyncAt: 7, lastSyncStatus: 'success' }, cfg: null, logs: [] }).lastSyncAt === 7
    && DC27.buildSyncStatusLogView({ schedule: {}, cfg: null, logs: [] }).lastSyncAt === null,
    'buildSyncStatusLogView 装配下沉纯函数在场（调度回显 + 空库 null 兜底）');
  const swSrc27 = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf-8');
  assert(swSrc27.includes("dispatchSyncSwAction('TRIGGER_SYNC_RETRY'") && swSrc27.includes("dispatchSyncSwAction('RESOLVE_SYNC_CONFLICT'")
    && swSrc27.includes("syncEndpointOf('GET_SYNC_STATUS'") && swSrc27.includes('buildSyncStatusLogView'),
    'SW 源码契约：同步四端点统一薄委托 dispatchSyncSwAction / syncEndpointOf + GET_SYNC_STATUS_LOG 装配下沉在场（OBS-27-1）');
  const gateLow27 = DC27.validatePreDeliveryGate({ manifestVersion: '2.0.0', nodeAssertions: 5559, e2eAssertions: 450, failCount: 0, skipCount: 0, zipValid: true, tarValid: true });
  assert(gateLow27.ok === false && gateLow27.errors.some((e) => e.indexOf('nodeAssertions') >= 0),
    'validatePreDeliveryGate 2.0.0 口径负边界：node 5559 < 5560 严格拦截');
  const persisted27 = (await sw2.chrome.storage.local.get('jpSyncRetryState')).jpSyncRetryState;
  assert(!!persisted27 && persisted27.state === 'BACKOFF_WAIT' && typeof persisted27.hlc === 'string',
    'TRIGGER_SYNC_RETRY 持久层：jpSyncRetryState 落盘携带 HLC 出站戳（Round27 演进钟连续）');

  console.log('== 10. Round28 v1.7.8 Track A 专项：CONFIGURE_AUTO_SYNC_ALARM / 闹钟委托 / 分片预热预算 / 快照防膨胀（§2.4，Round29 升版联动）==');
  const DC28 = sw2.__JP_DICT_CORE__;
  const swSrc28 = fs.readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf-8');
  const dispAuto28 = DC28.dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 30, markDirtyBucket: 0b101 }, { nowMs: 1731800000000 });
  assert(['ok', 'action', 'alarmName', 'enabled', 'intervalMinutes', 'dirtyBucketMask', 'shouldScheduleAlarm', 'shouldRunReconcile', 'hlc', 'dispatchedAt'].every((k) => k in dispAuto28)
    && dispAuto28.ok === true && dispAuto28.alarmName === 'jp-webdav-auto-reconcile' && dispAuto28.intervalMinutes === 30
    && dispAuto28.dirtyBucketMask === 0b101 && dispAuto28.shouldScheduleAlarm === true && dispAuto28.shouldRunReconcile === true,
    'CONFIGURE_AUTO_SYNC_ALARM 沙箱直调：冻结 10 键全集 + 周期对账闹钟名 + 位图回显（§2.3 第 5 端点）');
  assert(DC28.dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 2 }, { nowMs: 1 }).intervalMinutes === 5
    && DC28.dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 9999 }, { nowMs: 1 }).intervalMinutes === 720
    && DC28.dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, markDirtyBucket: 0x1FFFF }, { nowMs: 1 }).dirtyBucketMask === 0xFFFF,
    'CONFIGURE_AUTO_SYNC_ALARM 钳制：interval 2→5 / 9999→720 + 位图 0x1FFFF→0xFFFF（SYNC_INTERVAL_MINUTES_RANGE 冻结口径）');
  assert(DC28.SYNC_AUTO_ALARM_NAME === 'jp-webdav-auto-reconcile'
    && DC28.SYNC_INTERVAL_MINUTES_RANGE.min === 5 && DC28.SYNC_INTERVAL_MINUTES_RANGE.max === 720 && DC28.SYNC_INTERVAL_MINUTES_RANGE.default === 30
    && Object.isFrozen(DC28.SYNC_INTERVAL_MINUTES_RANGE)
    && JSON.stringify(DC28.SYNC_EXTENDED_DOMAINS) === '["vocab","media","decks","wrongQuestions","grammarCards"]'
    && DC28.SYNC_CRITICAL_NOTIFY_COOLDOWN_MS === 1800000 && DC28.SHARD_LRU_DEFAULT_MAX === 16 && DC28.SHARD_ESTIMATED_KB_PER_UNIT === 320,
    'Round28 冻结常量沙箱在位：SYNC_AUTO_ALARM_NAME / SYNC_INTERVAL_MINUTES_RANGE / SYNC_EXTENDED_DOMAINS 5 域 / 30min 冷却 / 分片预算口径');
  const stExt28 = DC28.dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: 1731800000000, autoSchedule: { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0b1100 }, alertHistory: { lastNotifiedAt: 1234567890 } });
  assert(stExt28.autoSyncEnabled === true && stExt28.dirtyBucketMask === 0b1100 && stExt28.lastCriticalNotifiedAt === 1234567890
    && stExt28.status === 'IDLE' && typeof stExt28.hlc === 'string',
    'GET_SYNC_STATUS Round28 扩展：autoSyncEnabled/dirtyBucketMask/lastCriticalNotifiedAt 可选挂载 + 既有键零回归');
  const stBare28 = DC28.dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: 1731800000000 });
  assert(!('autoSyncEnabled' in stBare28) && !('lastCriticalNotifiedAt' in stBare28),
    'GET_SYNC_STATUS ctx 缺省零挂载（Round27 响应键集合逐字不变，isValidSyncStatusResponse 兼容）');
  const passthru28 = DC28.dispatchSyncAlarmAndNotify({ name: 'jp-remind' }, {}, { nowMs: 1731800000000 });
  assert(passthru28.handled === false && passthru28.reason === 'NOT_AUTO_SYNC_ALARM',
    'dispatchSyncAlarmAndNotify 非自动闹钟透传：jp-remind → handled:false（既有闹钟行为零改动，§5 下沉点 2）');
  const w28 = DC28.computeShardWarmupBudget([{ shardId: 'h1', accessedAt: 10 }, { shardId: 'h1', accessedAt: 20 }, { shardId: 'h2', accessedAt: 30 }], { currentShards: ['h1', 'h2', 'h3'] }, { maxCachedShards: 1 });
  assert(w28.ok === true && JSON.stringify(w28.hotShardsToKeep) === '["h1"]' && JSON.stringify(w28.coldShardsToEvict) === '["h2","h3"]'
    && w28.maxCachedShards === 1 && w28.estimatedMemoryKb === 320,
    'computeShardWarmupBudget 沙箱直调：频次热分片 + 冷淘汰集 + 320KB 估算（SW 下沉点 1 委托面）');
  const snap28 = DC28.validateReleaseSnapshotArtifacts({ version: '2.0.0', zipFileName: 'japanese-popup-translator-v2.0.0.zip', zipSizeBytes: 49172739, tarFileName: 'jp-translator-v2.0.0-round30-20261118-130000.tar.gz', tarSizeBytes: 52000000 }, { round: 30 });
  assert(snap28.ok === true
    && DC28.validateReleaseSnapshotArtifacts({ version: '2.0.0', zipFileName: 'japanese-popup-translator-v2.0.0.zip', zipSizeBytes: 49172739, tarFileName: 'jp-translator-v2.0.0-round30-20261118-130000.tar.gz', tarSizeBytes: 700000000 }, { round: 30 }).ok === false,
    'validateReleaseSnapshotArtifacts round30 窗口：52MB 放行 / 700MB 膨胀拦截（Round30 命名联动，裁决三 45~120MB 防膨胀）');
  assert(swSrc28.includes("'CONFIGURE_AUTO_SYNC_ALARM'")
    && swSrc28.includes('dispatchSyncAlarmAndNotify') && swSrc28.includes('computeShardWarmupBudget'),
    'SW 源码契约：CONFIGURE_AUTO_SYNC_ALARM 白名单 + dispatchSyncAlarmAndNotify / computeShardWarmupBudget 薄委托在场（§5 下沉点 1/2/3）');
  assert(swSrc28.includes("SW_PERF_VERSION_FALLBACK = '2.0.0'"),
    'SW 源码版本位：SW_PERF_VERSION_FALLBACK = 2.0.0（Round30 §2.1 冻结）');
  const swLines28 = swSrc28.split('\n').length - 1;
  assert(swLines28 <= 6545, `service-worker.js Round30 行数目标 ${swLines28} ≤ 6545（净零改动）`);
  assert(swLines28 <= DC28.SW_MAX_ALLOWED_PHYSICAL_LINES, 'service-worker.js 行数 ≤ dict-core 硬预算 6600（双重把关零回归）');

  console.log('== 11. Round30 v2.0.0 Track A 专项：门槛单一来源注册表 / 出站回滚守卫 / 备份水位审计 / GET_SYNC_STATUS 扩展键（§3.2）==');
  const DC29 = sw2.__JP_DICT_CORE__;
  const reg29L = DC29.getRoundGateBaselineRegistry(30);
  assert(!!reg29L && reg29L.round === 30 && reg29L.version === '2.0.0'
    && reg29L.nodeMinTotal === 5560 && reg29L.e2eMin === 450 && reg29L.totalMin === 6010
    && reg29L.e2ePort === 9430 && reg29L.e2eProfile === '/tmp/jpt-e2e-r30-9430'
    && reg29L.swGateMaxLines === 6550 && reg29L.swHardMaxLines === 6600
    && reg29L.zipMinBytes === 45000000 && reg29L.tarMaxBytes === 120000000
    && Object.keys(reg29L.suiteMins).length === 16 && Object.isFrozen(reg29L) && Object.isFrozen(reg29L.suiteMins),
    'getRoundGateBaselineRegistry(30)：13 项权威常量 + 16 套 suiteMins + 深度冻结（SW 沙箱直调 §3.2.1）');
  const ssot29 = DC29.verifyGateThresholdSingleSource({
    round: 30, manifestVersion: manifest.version, dictCoreVersion: DC29.DICT_CORE_VERSION,
    exportLibVersion: DC29.EXPORT_LIB_VERSION, swFallbackVersion: '2.0.0',
    nodeMinTotal: 5560, e2eMin: 450, totalMin: 6010, e2ePort: 9430, swMaxGateLines: 6550,
    suiteMins: reg29L.suiteMins,
  });
  assert(ssot29.ok === true && ssot29.registryVersion === 'r30-gate-ssot-v1'
    && ssot29.versionAligned === true && ssot29.thresholdsAligned === true && ssot29.portAligned === true
    && ssot29.suiteMinDriftCount === 0 && ssot29.driftedKeys.length === 0,
    'verifyGateThresholdSingleSource 沙箱直调：真实 2.0.0 四版本位 + 门禁常量对拍注册表 → ok:true 9 键全绿（OBS-29 ③）');
  const out29 = DC29.reconcileMediaSyncOutboxRollback(
    [{ id: 'sw29-a', hlc: '1731888000000:0001:sw', updatedAt: 1731888000000 }, { id: 'sw29-b', updatedAt: 1731888000000 - 120001 }],
    { 'sw29-a': '1731888000000:0005:remote' },
    { nowMs: 1731888000000 });
  assert(out29.ok === true && out29.committedCount === 1 && out29.staleDroppedIds.length === 1
    && out29.staleDroppedIds[0] === 'sw29-b' && out29.causalFloorHlc === '1731888000000:0005:remote'
    && out29.guardStatus === 'reconciled',
    'reconcileMediaSyncOutboxRollback 沙箱直调：确认剥离 + 超窗 stale 丢弃 + causalFloorHlc 输出（8 键，§4.4.5）');
  const wm29 = DC29.evaluateBackupStorageWatermarkAudit(
    [{ fileName: 'jp-translator-v2.0.0-round30-20261118-130000.tar.gz', sizeBytes: 52000000 }, { fileName: 'bloated.tar.gz', sizeBytes: 735262464 }],
    [{ fileName: 'misplaced26.tar.gz', sizeBytes: 50000000 }],
    { nowMs: 1731888000000 });
  assert(wm29.ok === false && wm29.backupCount === 2 && wm29.totalBackupBytes === 787262464
    && wm29.oversizedTarIds.length === 1 && wm29.oversizedTarIds[0] === 'bloated.tar.gz'
    && wm29.misplacedInReleases.length === 1 && wm29.misplacedInReleases[0] === 'misplaced26.tar.gz'
    && wm29.watermarkGrade === 'critical',
    'evaluateBackupStorageWatermarkAudit 沙箱直调：膨胀包 + releases 错位 → critical 7 键（§4.4.4）');
  const statusRep29 = await new Promise((resolve) => {
    let done = false;
    sw2.chrome.__onMessage({ type: 'GET_SYNC_STATUS' }, { url: 'chrome-extension://test/popup.html' }, (resp) => { done = true; resolve(resp); });
    setTimeout(() => { if (!done) resolve(null); }, 3000);
  });
  assert(!!statusRep29 && statusRep29.ok === true && statusRep29.version === '2.0.0'
    && statusRep29.outboxRollbackGuardStatus === 'clean' && statusRep29.gateRegistryVersion === 'r30-gate-ssot-v1'
    && typeof statusRep29.hlc === 'string' && typeof statusRep29.state === 'string',
    'GET_SYNC_STATUS Round30 扩展键端到端：outboxRollbackGuardStatus 缺省 clean + gateRegistryVersion r30-gate-ssot-v1（顶层既有键零回归；前置 retry 测试后 state 为既有状态机口径）');
  const DC28c = DC28;
  assert(DC28c.dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: 1731888000000, outboxRaw: { updatedAt: 1731888000000 - 5000 } }).outboxRollbackGuardStatus === 'reconciled'
    && DC28c.dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: 1731888000000, outboxRaw: [{ id: 'inv', hlc: '1630000000000:0001:sw', updatedAt: 1731888000000 - 1000 }], remoteAckVector: { x: '1731888000000:0004:remote' } }).outboxRollbackGuardStatus === 'rollback-guarded',
    'dispatchSyncSwAction outboxRaw 直调双态：窗口内载荷 → reconciled / 确认水位 + 因果倒挂 → rollback-guarded（ctx.remoteAckVector 注入口）');

  console.log(failures ? `\n${failures} 项失败` : `\nsw-load: ${totalPass} 项全过`);
  process.exit(failures ? 1 : 0);

  function extBucketOK(sw) {
    return sw.extBucket('ＳＳ') === 'x33' && sw.extBucket('ラーメン') === 'ら'
      && fs.existsSync(path.join(DATA, 'full-shards', 'x33.json'))
      && fs.existsSync(path.join(DATA, 'full-shards', 'ら.json'));
  }
})();
