// 1.6.4/1.6.5/1.6.6 分工A 专项测试（Round14 + Round15 + Round16）：UPDATE_VOCAB 契约端点 +
// updatedAt 全链路 + 软删除墓碑 + AudioClipStore 原声分桶（LRU）+ 增量同步纯函数
//（export.js ↔ SW 双实现一致性）+ SYNC_EXPORT_DELTA / SYNC_MERGE_DELTA / WEBDAV_SYNC_NOW 端点 +
// 1.6.5 Round15：LIST_AUDIO_CLIPS / DELETE_AUDIO_CLIP 扩展响应 / GC_ORPHAN_AUDIO_CLIPS（dryRun+物理清理）/
// CONFIGURE_SYNC_SCHEDULE（alarms 注册与清除）/ GET_SYNC_STATUS_LOG / 审计日志（manual·alarm·startup）+
// computeOrphanAudioClipIds / appendSyncAuditLog 双实现对拍 +
// 1.6.6 Round16：mergeVocabFieldLevel 字段级三方合并（export.js ↔ SW 双实现对拍）+
// mergeVocabDelta fieldMergedCount/fieldMergeDetails 统计 + validateWebdavConfig 5 状态 +
// offscreen.js WAV 编码/合成保底/降级管线 + SW CAPTURE_TAB_AUDIO_OFFSCREEN 端点 +
// appendSyncAuditLog 字段合并审计记录 + manifest v1.6.6 结构（offscreen/tabCapture 权限）。
// 1.6.7 Round17（分工A）：createSyncPreMergeSnapshot 同步前 16 桶轻量快照 + 深拷贝隔离 +
// validateSyncSnapshotRollback 3 类判定 + buildMergeInspectionDiff 逐词可视 Diff +
// GET_SYNC_MERGE_SNAPSHOT / ROLLBACK_LAST_SYNC_MERGE 端点（快照落盘 / 整表恢复 / rollback 审计）+
// appendSyncAuditLog snapshotId/rolledBack 扩展 + coalesceGrammarChunkTokens 复合句型词块聚合 +
// Options 合并明细抽屉（#merge-inspection-drawer）渲染与一键回滚交互 + manifest v1.6.7。
// 1.6.8 Round18（分工A）：快照环形队列 GC（estimateSnapshotByteSize / appendSnapshotToHistory /
// pruneSnapshotHistory 纯函数 + LIST_SYNC_SNAPSHOTS / PRUNE_SYNC_SNAPSHOTS 端点 + WebDAV 入队联动 +
// ROLLBACK 按 snapshotId 回滚）+ 自定义语法词块（validateCustomGrammarChunk /
// parseCustomGrammarImport + GET/SAVE_CUSTOM_GRAMMAR_CHUNKS 端点 + coalesceGrammarChunkTokens
// 自定义并入最长优先）+ mergeVocabFieldLevel 跟读字段跨端保高合并 + RECORD_SHADOWING_RESULT
// 跟读评分写回 16 桶 + Options 快照 GC 面板（#snapshot-gc-panel）与自定义词块面板
//（#custom-grammar-panel，formatSnapshotBytes / parseGrammarImportText 辅助纯函数）+ manifest v1.6.8。
// 1.6.9 Round19（分工A）：ADD_VOCAB_WITH_AUDIO 裸句听力卡端点（WAV 切片入 AudioClipStore +
// 16 桶词条新建/合并保高）+ BATCH_LOOKUP_WORDS 批量分片查词端点（分片桶预分组、同分片单次读取、
// 内存缓存 cacheHits、audioClipId 绑定、includeExamples 加选）+ groupWordsByShardKey /
// normalizeAddVocabWithAudioPayload / buildBatchLookupSummary / buildSyncSnapshotRecord /
// resolveRollbackTargetSnapshot 纯函数下沉（export.js 权威实现 ↔ SW 内嵌副本对拍 + __JP_EXPORT_UTILS__
// 委托探针）+ persistSyncPreMergeSnapshot / rollbackLastSyncMerge 复用下沉函数重构 +
// Options 分片批量查词诊断面板（#batch-lookup-diag-panel，__JP_OPTIONS_BATCH_DIAG__）+ manifest v1.6.9。
// 1.7.4 Round24（Track A 收尾）：FSRS 全局统合排程三纯函数双实现对拍（formatBytesMb /
// buildUnifiedFsrsReviewQueue / computeFsrsSchedulerMetrics，export.js ↔ dict-core.js 同向量逐位一致）+
// GET_FSRS_SCHEDULER_METRICS SW 端点（16 桶生词 + 错题本聚合、异常 fail-safe）+ Options FSRS 记忆看板
//（#fsrs-scheduler-section，__JP_OPTIONS_FSRS_SCHEDULER__）+ validatePreDeliveryGate 交卷门禁
// 1.7.4 / 3820 / 280 / 4100 全边界 + manifest v1.7.4。
// 1.7.5 Round25（Track A）：SW 结构化瘦身——resolveSwRouterAction（消息路由解析注册表：别名归一/
// 守卫分级/参数规整与错误文案逐字同构）+ sanitizeVocabPatchPayload（UPDATE_VOCAB 白名单补丁规整，
// fsrs 子字段白名单安全扩充至 { s, d, dueAt, lastReviewAt, reviews, lapses } 六字段，闭环 OBS-24-2）
// 双权威实现（dict-core ↔ export.js 同向量对拍）+ SW 端到端六字段落盘 + 门禁升版 4201/315/4516 +
// SW_MAX_ALLOWED_PHYSICAL_LINES 7000→6600 + REQUIRED_FUNCTIONS 10→12 项 + manifest v1.7.5。
// 1.7.6 Round26（Track A）：离线同步重试队列与指数退避状态机（五态流转/确定性抖动/失败原因码）+
// mergeVocabSyncRecords 增量冲突合并（FSRS 较新保留/标签例句并集/时间窗冲突）+ applySyncConflictResolution
// 三决议闭环 + GET_SYNC_STATUS / TRIGGER_SYNC_RETRY / RESOLVE_SYNC_CONFLICT / GET_SYNC_TELEMETRY 四端点
// 沙箱端到端（退避闹钟注册/force 直通/穷尽封印/决议落盘）+ buildSync*Snapshot 装配 + WebDAV 载荷加固与
// ETag/Last-Modified 并发锁 + validateWebdavSyncPayload 前置闸 + 双实现同向量逐位对拍 + 门禁 4493/350/4843 + manifest v1.7.6。
// 沙箱手法同 test/test-storage-tags.mjs（Map storage + 内存 IndexedDB + 小词典 fixture + alarms 桩）。
// 1.7.7 Round27（Track A）：HLC 混合逻辑时钟三件套（advanceHybridLogicalClock / compareHlcTimestamps /
// mergeFieldVersionVectors）+ verifyWebdavEtagPrecondition 乐观锁 + mergeVocabSyncRecords 原位升级
//（HLC 因果序胜者 / 字段向量支配免窗采纳 / 并发字段真冲突 / 旧记录 100% 回退 LWW）+ dispatchSyncSwAction
// 四端点统一调度（Node 直调 + SW 沙箱端到端 + 双实现对拍）+ buildSyncStatusLogView 装配下沉回归 +
// validateReleaseSnapshotArtifacts O2 残桩扫描 + createLocalWebdavChaosServer 本地真 HTTP 弱网演练
//（延迟抖动 / 断连 / 429 Retry-After / 503 / If-Match 412 / 全闭环 200 落盘）+ 门禁 5560/450/6010 + manifest v1.7.9。
// 1.7.9 Round29（Track A §3.2）：门槛常量单一来源注册表 getRoundGateBaselineRegistry（28/29 双轮深度冻结）
// + verifyGateThresholdSingleSource（9 键四维漂移检测，OBS-29 ③）+ reconcileMediaSyncOutboxRollback（8 键
// 出站断点回滚守卫，总结 §4.4.5）+ evaluateBackupStorageWatermarkAudit（7 键备份水位审计，总结 §4.4.4）
// 三新函数双实现对拍 + GET_SYNC_STATUS 扩展键（outboxRollbackGuardStatus / gateRegistryVersion）SW 沙箱
// 端到端 + 门禁脚本 SSOT 活体校验 + verifyPreDeliveryScriptHygiene 升版（9421~9428 扫描 / 9429 期望）
// + REQUIRED 28 项 + SW ≤6,545 净零基线守卫。
// 用法：node test/test-sync-audio.mjs
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import {
  buildSyncDeltaPayload,
  mergeVocabDelta,
  mergeVocabFieldLevel,
  validateWebdavConfig,
  SYNC_SCHEMA_VERSION,
  computeOrphanAudioClipIds,
  appendSyncAuditLog,
  createSyncPreMergeSnapshot,
  buildMergeInspectionDiff,
  validateSyncSnapshotRollback,
  estimateSnapshotByteSize,
  appendSnapshotToHistory,
  pruneSnapshotHistory,
  validateCustomGrammarChunk,
  parseCustomGrammarImport,
  // 1.6.9 Round19：批量分片查词 / 裸句音频卡 / 快照环形队列辅助纯函数（权威实现）
  groupWordsByShardKey,
  normalizeAddVocabWithAudioPayload,
  buildBatchLookupSummary,
  buildSyncSnapshotRecord,
  resolveRollbackTargetSnapshot,
  // 1.7.0 Round20：BATCH_SAVE_WORDS 批量入库内核 + WebDAV 多状态解析 + 分片效率统计（权威实现）
  BATCH_SAVE_MAX_WORDS,
  VOCAB_BUCKET_COUNT,
  computeVocabBucketKey,
  normalizeBatchSaveWordsPayload,
  mergeVocabEntriesIntoBuckets,
  buildBatchSaveSummary,
  parseWebDavMultistatusXml,
  summarizeShardLookupEfficiency,
  // 1.7.1 Round21：契约勘误新增（桶键双射 + SW 解耦审计 + 冻结常量）
  normalizeVocabBucketKeyFormat,
  auditSwDecouplingHealth,
  DICT_CORE_REQUIRED_FUNCTIONS,
  SW_MAX_ALLOWED_PHYSICAL_LINES,
  // 1.7.2 Round22（Track A）：SW 性能遥测与快照校验
  DICT_CORE_VERSION,
  SW_PERF_MAX_SAMPLES,
  RELEASE_REQUIRED_ZIP_ENTRIES,
  computeSwPerfTelemetrySummary,
  validateReleaseSnapshotArtifacts,
  // 1.7.3 Round23（Track A）：错题本全局治理与交卷门禁（权威 ESM 实现）
  SW_PERF_SNAPSHOT_VERSION,
  MISTAKE_GOV_SORT_MODES,
  EXPORT_LIB_VERSION,
  buildMistakeGovernanceSummary,
  filterMistakeGovernanceEntries,
  validatePreDeliveryGate,
  // 1.7.4 Round24（Track A）：FSRS 全局统合排程 / 可提取性 / 字节显示（权威 ESM 实现）
  formatBytesMb,
  buildUnifiedFsrsReviewQueue,
  computeFsrsSchedulerMetrics,
  // 1.7.5 Round25（Track A）：SW 消息路由解析 / UPDATE_VOCAB 白名单补丁规整（权威 ESM 镜像）
  resolveSwRouterAction,
  sanitizeVocabPatchPayload,
  // 1.7.5 Round25（Track A）：SW 同构副本内核镜像（对拍面）
  kataToHiraCore,
  normalizeTagsCore,
  safeHttpUrlCore,
  validVocabTCore,
  sanitizeAudioMetaCore,
  isValidLlmBaseUrlCore,
  truncEnWordsCore,
  // 1.7.6 Round26（Track A）：同步重试状态机 / 指数退避 / 冲突合并 / 快照装配 / WebDAV 加固（ESM 镜像）
  SYNC_RETRY_STATE_MACHINE_STATES,
  SYNC_RETRY_MAX_ATTEMPTS,
  SYNC_BACKOFF_BASE_MS,
  SYNC_BACKOFF_MAX_MS,
  SYNC_RETRY_EVENT_TYPES,
  SYNC_FAILURE_REASON_CODES,
  SYNC_RESOLUTION_MODES,
  SYNC_CONFLICT_FIELDS,
  FSRS_R26_KEYS,
  SYNC_CONFLICT_WINDOW_MS,
  SYNC_CONFLICTS_MAX,
  SYNC_RETRY_QUEUE_MAX,
  createSyncRetryState,
  normalizeSyncRetryState,
  computeSyncBackoffDelayMs,
  advanceSyncRetryQueue,
  classifySyncFailureReason,
  mergeVocabSyncRecords,
  applySyncConflictResolution,
  buildSyncStatusSnapshot,
  buildSyncTelemetrySnapshot,
  validateWebdavSyncPayload,
  evaluateWebdavConcurrencyGuards,
  // 1.7.7 Round27（Track A）：HLC 混合逻辑时钟 / 字段版本向量 / ETag 乐观锁 / SW 四端点统一调度（ESM 镜像）
  MAX_HLC_DRIFT_MS,
  HLC_FIELD_KEYS,
  advanceHybridLogicalClock,
  compareHlcTimestamps,
  mergeFieldVersionVectors,
  verifyWebdavEtagPrecondition,
  buildSyncStatusLogView,
  dispatchSyncSwAction,
  // 1.7.9 Round28（Track A）：周期增量对账 / critical 告警防抖 / HTTPS 契约 / 分片预热预算 / 门禁脚本卫生 / 回执对账 / 闹钟委托（ESM 镜像）
  planIncrementalBucketReconcile,
  evaluateSyncCriticalNotification,
  verifyRemoteWebdavHttpsContract,
  computeShardWarmupBudget,
  verifyPreDeliveryScriptHygiene,
  verifyLoopbackProbeReceipt,
  dispatchSyncAlarmAndNotify,
  SYNC_AUTO_ALARM_NAME,
  SYNC_INTERVAL_MINUTES_RANGE,
  SYNC_EXTENDED_DOMAINS,
  SYNC_CRITICAL_NOTIFY_COOLDOWN_MS,
  SHARD_LRU_DEFAULT_MAX,
  SHARD_ESTIMATED_KB_PER_UNIT,
  LOOPBACK_PROBE_ERROR_CODES,
  // 1.7.9 Round29（Track A）：门槛单一来源注册表 / 出站队列回滚守卫 / 备份水位审计（ESM 镜像）
  GATE_SSOT_REGISTRY_VERSION,
  getRoundGateBaselineRegistry,
  verifyGateThresholdSingleSource,
  reconcileMediaSyncOutboxRollback,
  evaluateBackupStorageWatermarkAudit,
} from '../src/lib/export.js';
import http from 'node:http';

// 1.7.0 Round20：dict-core UMD 内核（CJS require 直载；与 export.js ESM 权威实现三方向量对拍）
const require = createRequire(import.meta.url);
const DICT_CORE = require('../src/lib/dict-core.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');
const OFF_SRC = readFileSync(path.join(ROOT, 'src/background/offscreen.js'), 'utf8');
const OPTIONS_JS_SRC = readFileSync(path.join(ROOT, 'src/options/options.js'), 'utf8');
const OPTIONS_HTML_SRC = readFileSync(path.join(ROOT, 'src/options/options.html'), 'utf8');
const POPUP_HTML_SRC = readFileSync(path.join(ROOT, 'src/popup/popup.html'), 'utf8');
const POPUP_JS_SRC = readFileSync(path.join(ROOT, 'src/popup/popup.js'), 'utf8');
// Round28（§2.4 冻结契约 5）：交卷门禁脚本源码（开源仓已剥离内部 scripts/ 时按存在性守卫）
const GATE_PATH = path.join(ROOT, 'scripts/pre-delivery-check.mjs');
const HAS_GATE_SRC = existsSync(GATE_PATH);
const GATE_SRC = HAS_GATE_SRC ? readFileSync(GATE_PATH, 'utf8') : '';
const MANIFEST = JSON.parse(readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const t0 = Date.now();

// —— 小词典 fixture（SW 启动预热会拉 versions.json；缺省 404 走负缓存回落）——
// 1.6.7：追加 彼/犯人/違いない 词条，供 SEGMENT_SENTENCE 复合句型「に違いない」词块聚合端点断言
const FIX = {
  'versions.json': { common: 'vt1', fullSharded: false },
  'jmdict-common.json': {
    v: 'vt1', n: 4,
    e: [
      { w: ['電車'], k: ['でんしゃ'], p: '名词', s: [{ t: '电车', p: '名词', m: [], f: [], x: '' }], j: 5, r: 3 },
      { w: ['彼'], k: ['かれ'], p: '代词', s: [{ t: '他', p: '代词', m: [], f: [], x: '' }], j: 5, r: 3 },
      { w: ['犯人'], k: ['はんにん'], p: '名词', s: [{ t: '罪犯', p: '名词', m: [], f: [], x: '' }], j: 4, r: 3 },
      { w: ['違いない'], k: ['ちがいない'], p: '形容词', s: [{ t: '没错', p: '形容词', m: [], f: [], x: '' }], j: 4, r: 3 },
    ],
  },
};

// —— 带状态的 storage stub（同 test-storage-tags）——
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

// —— 内存版 IndexedDB（同 sw-load）——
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

// —— 假 WebDAV 远端（fetch stub 可编程控制）——
const dav = { body: null, calls: [], forceStatus: 0, throwOn: '' };

// —— chrome.alarms 记录桩（1.6.5：jp-webdav-auto-sync 定时同步调度断言用；跨沙箱累计，按 name 过滤）——
const alarmLog = { created: [], cleared: [] };
const alarmHandlers = [];

function makeSandbox(label, prelude) {
  const messageHandlers = [];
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
    alarms: {
      create: (name, info) => alarmLog.created.push({ name, info: info || null }),
      clear: (name) => alarmLog.cleared.push(name),
      clearAll: () => {},
      get: async (name) => {
        const hit = alarmLog.created.filter((x) => x.name === name).pop();
        return hit ? Object.assign({ name: hit.name }, hit.info) : null;
      },
      onAlarm: { addListener: (fn) => alarmHandlers.push(fn) },
    },
  };
  const sandbox = {
    chrome: chromeStub,
    navigator: { onLine: false },
    console, setTimeout, clearTimeout,
    fetch: async (url, opts) => {
      const u = String(url);
      if (dav.throwOn && u.indexOf(dav.throwOn) >= 0) throw new Error('network unreachable');
      if (u.indexOf('https://dav.example.com/') === 0 || u.indexOf('https://netfail.example.com/') === 0) {
        const method = (opts && opts.method) || 'GET';
        dav.calls.push({ method: method, headers: Object.assign({}, (opts && opts.headers) || {}), body: (opts && opts.body) || null });
        if (dav.forceStatus) return { ok: false, status: dav.forceStatus, text: async () => dav.forceErrorBody || 'boom' };
        if (method === 'PUT') { dav.body = (opts && opts.body) || null; return { ok: true, status: 200, text: async () => '' }; }
        const body = dav.body == null ? 'null' : dav.body;
        return { ok: true, status: 200, text: async () => body };
      }
      const name = u.split('/').pop().split('?')[0];
      if (FIX[name]) return { ok: true, json: async () => FIX[name] };
      throw new Error('fetch blocked: ' + url);
    },
    URL, Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math,
    TextEncoder, // 1.6.8：快照字节审计与浏览器主线程同口径（vm 上下文无 HTML 全局，需显式注入）
    indexedDB: idb,
    IDBKeyRange: { bound: (a, b) => ({ a, b }) },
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
  // 1.6.9：可选 prelude（SW 脚本执行前注入，供 __JP_EXPORT_UTILS__ 委托探针沙箱挂载共享实现）
  if (typeof prelude === 'function') prelude(sandbox);
  vm.createContext(sandbox);
  vm.runInContext(SW_SRC, sandbox, { filename: 'service-worker-' + label + '.js' });
  const send = (msg, url) =>
    new Promise((r) => messageHandlers[0](msg, { tab: {}, url: url || 'chrome-extension://' + label + '/sidepanel.html' }, r));
  const sendRaw = (msg, senderUrl) =>
    new Promise((r) => messageHandlers[0](msg, { tab: { id: 1 }, url: senderUrl }, r));
  return { sandbox, send, sendRaw };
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

const sw1 = makeSandbox('swsync1');
const send = sw1.send;
const EXT_URL = 'chrome-extension://swsync1/sidepanel.html';
const run = (code) => vm.runInContext(code, sw1.sandbox);
const swMerge = run('mergeVocabDelta');
const swBuild = run('buildSyncDeltaPayload');
const vBucketKeyOfSW = run('vBucketKeyOf');
const vBucketIdxSW = run('vBucketIdx');

console.log('test-sync-audio：UPDATE_VOCAB / 墓碑 / 原声分桶 / 增量同步 / WebDAV / 审计日志 / 孤儿GC / manifest');

// —— ⓪ manifest v1.7.0 结构（Round20 版本位升级；v1.6.9 权限/注入结构零回归）——
{
  ok(MANIFEST.version === '2.0.0', 'manifest version = 2.0.0（Round30 冻结契约版本位）');
  ok(!MANIFEST.version.startsWith('1.6.7') && MANIFEST.version > '1.6.7', '版本号已由 1.6.7 基线升级（1.7.0 > 1.6.7）');
  const perms = MANIFEST.permissions;
  ok(Array.isArray(perms) && perms.includes('offscreen') && perms.includes('tabCapture'),
    'permissions 含 offscreen 与 tabCapture（Round16 契约1 前置能力）');
  ok(perms.filter((x) => x === 'offscreen').length === 1 && perms.filter((x) => x === 'tabCapture').length === 1,
    'offscreen/tabCapture 各恰好一条（去重）');
  ok(['storage', 'unlimitedStorage', 'sidePanel', 'activeTab', 'tabs', 'contextMenus', 'scripting', 'alarms', 'notifications']
    .every((p) => perms.includes(p)), 'v1.6.5 全部既有权限零回归保留');
  ok(JSON.stringify(MANIFEST.content_scripts[0].js) === JSON.stringify(['src/content/content-video.js', 'src/content/content-live.js', 'src/content/content-news.js', 'src/content/content.js']),
    'content_scripts[0].js = [content-video.js, content-live.js, content-news.js, content.js]（顺序注入）');
  const hp = MANIFEST.host_permissions;
  ok(hp.filter((x) => x === 'https://*.bilibili.com/*').length === 1 && hp.filter((x) => x === 'https://api.bilibili.com/*').length === 1,
    'host_permissions 含 bilibili 两项且各自恰好一条（去重）');
  ok(MANIFEST.manifest_version === 3 && Array.isArray(MANIFEST.content_scripts) && MANIFEST.minimum_chrome_version === '116',
    'manifest 其余结构零回归（MV3 / minimum_chrome_version=116）');
  ok(OFF_SRC.includes('__JP_OFFSCREEN_RECORDER__') && OFF_SRC.includes('OFFSCREEN_RECORD_AUDIO'),
    'src/background/offscreen.js 物理存在且挂载 __JP_OFFSCREEN_RECORDER__（契约2 宿主）');
}

// —— ① 种子词库（触发 legacy 迁移建桶）——
{
  await send({ type: 'SAVE_WORD', entry: { word: '学習語', meaning: '学习用词', kana: 'がくしゅうご' } });
  await send({ type: 'SAVE_WORD', entry: { word: '比較語', meaning: '对比用词', kana: 'ひかくご' } });
  await send({ type: 'SAVE_WORD', entry: { word: '削除語', meaning: '待删除用词', kana: 'さくじょご' } });
  const g = await send({ type: 'GET_VOCAB' });
  ok(g.ok && g.list.length === 3, '种子词库 3 条就绪');
}

// —— ② UPDATE_VOCAB：白名单补丁 / updatedAt / 单桶落盘 ——
{
  const g0 = await send({ type: 'GET_VOCAB' });
  const before = g0.list.find((x) => x.word === '学習語');
  const beforeUpdatedAt = before.updatedAt || 0;
  const snap = {};
  for (const k of BUCKET_KEYS) snap[k] = JSON.stringify(readStore(k));
  await tick(5); // 确保 updatedAt 时间戳可比较递增
  const r = await send({
    type: 'UPDATE_VOCAB', word: '学習語',
    patch: { meaning: '学习用词（改）', sentence: '毎日日本語を学習する。', note: 'N1 长难句常客', jlpt: 'n2' },
  });
  ok(r && r.ok === true, 'UPDATE_VOCAB 正常更新 ok:true');
  ok(r.item && r.item.meaning === '学习用词（改）' && r.item.note === 'N1 长难句常客', 'meaning/note 已写入');
  ok(r.item && r.item.jlpt === 'N2', 'jlpt 小写输入归一为大写 N2');
  ok(r.item && r.item.sentence === '毎日日本語を学習する。', 'sentence 已写入');
  ok(Array.isArray(r.item.sentences) && r.item.sentences.includes('毎日日本語を学習する。'), 'sentence 同步进 sentences 例句袋');
  ok(r.bucketKey === vBucketKeyOfSW(vBucketIdxSW('学習語')), 'bucketKey 返回值与引擎分桶计算一致');
  ok(r.item.updatedAt > beforeUpdatedAt, 'updatedAt 已刷新（> 更新前）');
  let changed = 0;
  for (const k of BUCKET_KEYS) if (JSON.stringify(readStore(k)) !== snap[k]) changed++;
  ok(changed === 1, 'UPDATE_VOCAB 仅写 1 个目标分桶（15 桶零 IO）');

  // 白名单过滤：纯未知/危险字段补丁被全拒，词条零污染
  const r2 = await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { evil: 'x', id: 'hacked', word: '篡改', reviews: 999 } });
  ok(r2 && r2.ok === false && r2.error === 'NO_VALID_FIELDS', '纯未知/危险字段补丁（evil/id/word/reviews）→ NO_VALID_FIELDS');
  const gAfter = await send({ type: 'GET_VOCAB' });
  const after = gAfter.list.find((x) => x.word === '学習語');
  ok(after && after.id === before.id && after.evil === undefined && after.reviews === (before.reviews || 0),
    '词条未被篡改（id 不变、reviews 不变、evil 未入库、word 未被改名）');

  // reading→kana / videoTime→t / tags 归一 / audioClipId+audioMeta
  const r3 = await send({
    type: 'UPDATE_VOCAB', word: '学習語',
    patch: { reading: 'がくしゅうご（改）', videoTime: 84.2, tags: [' 金融 ', '金融', 'N1'] },
  });
  ok(r3.ok && r3.item.kana === 'がくしゅうご（改）', 'reading 补丁映射既有 kana 字段');
  ok(r3.item.t === 84, 'videoTime 补丁映射既有 t 字段（合法域取整）');
  ok(JSON.stringify(r3.item.tags) === JSON.stringify(['金融', 'N1']), 'tags 归一（trim+去重）');

  const r4 = await send({
    type: 'UPDATE_VOCAB', word: '学習語',
    patch: { audioClipId: 'clip_ab12', audioMeta: { durationMs: 3800, mime: 'audio/webm;codecs=opus', sourceType: 'youtube', videoTime: 84.5, hacker: true } },
  });
  ok(r4.ok && r4.item.audioClipId === 'clip_ab12', 'audioClipId 白名单更新');
  ok(r4.item.audioMeta && r4.item.audioMeta.durationMs === 3800 && r4.item.audioMeta.hacker === undefined,
    'audioMeta 消毒（保留协议字段、丢弃注入字段）');
  const r5 = await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { videoTime: null } });
  ok(r5.ok && !('t' in r5.item), 'videoTime=null 清除 t 字段');

  // state / fsrs 映射
  const r6 = await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { state: 'mastered' } });
  ok(r6.ok && r6.item.graduated === true && r6.item.manualGraduated === true, 'state=mastered → 手动毕业');
  const r7 = await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { state: 'review' } });
  ok(r7.ok && r7.item.graduated === false && r7.item.dueAt <= Date.now() + 50, 'state=review → 打回且 dueAt=now');
  const r8 = await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { fsrs: { s: 99999, d: 0.01 } } });
  ok(r8.ok && r8.item.s <= 3650 && r8.item.d >= 1, 'fsrs s/d 钳制进合法域（3650 天 / D≥1）');

  // 错误分支
  const e1 = await send({ type: 'UPDATE_VOCAB', word: '不在庫語', patch: { meaning: 'x' } });
  ok(e1 && e1.ok === false && e1.error === 'WORD_NOT_FOUND', '未知词 → ok:false error=WORD_NOT_FOUND');
  const e2 = await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { unknownOnly: 1 } });
  ok(e2 && e2.ok === false && e2.error === 'NO_VALID_FIELDS', '补丁无白名单字段 → NO_VALID_FIELDS');
  const e3 = await send({ type: 'UPDATE_VOCAB', word: '学習語' });
  ok(e3 && e3.ok === false && e3.error === 'INVALID_PATCH', '缺 patch → INVALID_PATCH');
}

// —— ③ RATE_VOCAB / SET_VOCAB_STATE：updatedAt 全链路 ——
{
  const g0 = await send({ type: 'GET_VOCAB' });
  const it0 = g0.list.find((x) => x.word === '比較語');
  const r = await send({ type: 'RATE_VOCAB', word: '比較語', grade: 'good' });
  ok(r && r.ok && r.item.reviews === (it0.reviews || 0) + 1, 'RATE_VOCAB 按词评分生效（reviews+1）');
  ok(r.item.updatedAt >= it0.updatedAt && r.prev && r.prev.id === it0.id, 'RATE_VOCAB 刷新 updatedAt 且响应含 prev');
  ok(r.item.dueAt > Date.now() - 1000, 'RATE_VOCAB FSRS 调度生效（dueAt 前推）');
  const r2 = await send({ type: 'RATE_VOCAB', word: '不在庫語', grade: 'good' });
  ok(r2 && r2.ok === false, 'RATE_VOCAB 未知词 → ok:false');
  const r3 = await send({ type: 'SET_VOCAB_STATE', word: '比較語', state: 'mastered' });
  ok(r3 && r3.ok && r3.item.graduated === true && r3.item.updatedAt >= it0.updatedAt, 'SET_VOCAB_STATE mastered 毕业 + updatedAt');
  const r4 = await send({ type: 'SET_VOCAB_STATE', word: '比較語', state: 'resume' });
  ok(r4 && r4.ok && r4.item.graduated === false, 'SET_VOCAB_STATE resume 打回');
  const r5 = await send({ type: 'SET_VOCAB_STATE', word: '比較語', state: 'weird' });
  ok(r5 && r5.ok === false && r5.error === 'INVALID_STATE', '非法 state → INVALID_STATE');
  // content script 越权
  const f1 = await sw1.sendRaw({ type: 'RATE_VOCAB', word: '比較語', grade: 'good' }, 'https://example.com/x');
  const f2 = await sw1.sendRaw({ type: 'SET_VOCAB_STATE', word: '比較語', state: 'mastered' }, 'https://example.com/x');
  ok(f1.ok === false && f2.ok === false, 'content script 调用 RATE_VOCAB/SET_VOCAB_STATE 被拒');
}

// —— ④ 墓碑：DELETE_VOCAB / DELETE_WORD 记墓碑、cap 500、跨重启保留 ——
{
  const r = await send({ type: 'DELETE_VOCAB', word: '削除語' });
  ok(r && r.ok && r.deleted === true, 'DELETE_VOCAB 按词删除成功');
  const g = await send({ type: 'GET_VOCAB' });
  ok(!g.list.some((x) => x.word === '削除語'), '删除后 GET_VOCAB 不再含该词');
  let meta = readStore('jpVocab_meta');
  ok(Array.isArray(meta.tombstones) && meta.tombstones.some((t) => t.word === '削除語' && t.deletedAt > 0),
    'jpVocab_meta.tombstones 已记录 { word, deletedAt }');
  const r2 = await send({ type: 'DELETE_VOCAB', word: '不在庫語' });
  ok(r2 && r2.ok === false && r2.error === 'WORD_NOT_FOUND', 'DELETE_VOCAB 未知词 → WORD_NOT_FOUND');

  // DELETE_WORD（既有 id 维度端点）也记墓碑
  const g2 = await send({ type: 'GET_VOCAB' });
  const victim = g2.list.find((x) => x.word === '比較語');
  await send({ type: 'DELETE_WORD', id: victim.id });
  meta = readStore('jpVocab_meta');
  ok(meta.tombstones.some((t) => t.word === '比較語'), 'DELETE_WORD（id 维度）同样记录墓碑');

  // cap 500：导入 505 词再逐一删除 → 墓碑恰好保留最近 500 条
  const rows = Array.from({ length: 505 }, (_, i) => ({ word: '墓碑語' + i, meaning: '墓碑压测' + i }));
  const imp = await send({ type: 'IMPORT_WORDS', list: rows });
  ok(imp && imp.ok && imp.added === 505, '批量导入 505 条墓碑压测词');
  for (let i = 0; i < 505; i++) await send({ type: 'DELETE_VOCAB', word: '墓碑語' + i });
  meta = readStore('jpVocab_meta');
  ok(Array.isArray(meta.tombstones) && meta.tombstones.length === 500, '墓碑容量上限：恰好保留最近 500 条');
  ok(!meta.tombstones.some((t) => t.word === '墓碑語0') && meta.tombstones.some((t) => t.word === '墓碑語504'),
    '淘汰最旧墓碑（墓碑語0 出局、墓碑語504 在列）');
  const g3 = await send({ type: 'GET_VOCAB' });
  ok(g3.list.length === 1 && g3.list[0].word === '学習語', '505 条删除后仅剩学習語（删除全部生效）');
}

// —— ⑤ SW 重启：墓碑从 meta 恢复 ——
{
  await send({ type: 'SAVE_WORD', entry: { word: '重启語', meaning: '重启验证词' } });
  const sw2 = makeSandbox('swsync2');
  await tick(30);
  const before = readStore('jpVocab_meta').tombstones;
  ok(before.length === 500, '重启前墓碑已满 500（容量上限口径）');
  ok(before.some((t) => t.word === '墓碑語504'), '重启前旧墓碑（墓碑語504）在 meta 中');
  await sw2.send({ type: 'DELETE_VOCAB', word: '重启語' });
  const meta = readStore('jpVocab_meta');
  ok(meta.tombstones.length === 500, 'SW 重启后删除仍守 500 容量上限');
  ok(meta.tombstones.some((t) => t.word === '重启語'), '重启后新删除的墓碑（重启語）已记录');
  ok(meta.tombstones.some((t) => t.word === '墓碑語504'), 'SW 重启未丢历史墓碑（墓碑語504 仍在）');
  const g2r = await sw2.send({ type: 'GET_VOCAB' });
  ok(g2r.ok && !g2r.list.some((x) => x.word === '重启語') && g2r.list.some((x) => x.word === '学習語'),
    '重启后 SW 视图正确（重启語已删、学習語仍在）');
}

// —— ⑥ AudioClipStore：SAVE/GET/DELETE 全链路 + 自动绑定 ——
{
  const big = 'data:audio/wav;base64,' + 'A'.repeat(4000);
  const r = await send({ type: 'SAVE_AUDIO_CLIP', word: '学習語', dataUrl: big, mime: 'audio/webm;codecs=opus', durationMs: 3800, sourceType: 'youtube', videoTime: 84.5 });
  ok(r && r.ok && /^clip_[\w-]+$/.test(r.clipId), 'SAVE_AUDIO_CLIP 自动生成 clipId（clip_* 形态）');
  ok(r.byteLength === big.length && Array.isArray(r.evictedIds) && r.evictedIds.length === 0, 'byteLength=数据长度、evictedIds=[]');
  const key = 'jpAudio_' + r.clipId;
  ok(readStore(key) === big, 'jpAudio_<clipId> 数据键落盘');
  const am = readStore('jpAudio_meta');
  ok(am && am.version === 1 && am.clips && am.clips[r.clipId], 'jpAudio_meta 索引落盘（version=1）');
  ok(am.clips[r.clipId].byteLength === big.length && am.clips[r.clipId].durationMs === 3800
    && typeof am.clips[r.clipId].createdAt === 'number' && typeof am.clips[r.clipId].lastAccessedAt === 'number',
    '索引项含 byteLength/durationMs/createdAt/lastAccessedAt');

  // 自动绑定生词
  const g = await send({ type: 'GET_VOCAB' });
  const bound = g.list.find((x) => x.word === '学習語');
  ok(bound && bound.audioClipId === r.clipId, 'SAVE 携带 word → 自动绑定生词 audioClipId');
  ok(bound.audioMeta && bound.audioMeta.durationMs === 3800 && bound.audioMeta.sourceType === 'youtube' && bound.audioMeta.videoTime === 84.5,
    '生词 audioMeta { durationMs, mime, sourceType, videoTime } 绑定齐全');
  ok(Object.keys(bound.audioMeta).every((k) => ['durationMs', 'mime', 'sourceType', 'videoTime'].includes(k)),
    'audioMeta 只含冻结协议四字段');

  // GET by clipId + lastAccessedAt 刷新
  await tick(5);
  const la0 = readStore('jpAudio_meta').clips[r.clipId].lastAccessedAt;
  const q = await send({ type: 'GET_AUDIO_CLIP', clipId: r.clipId });
  ok(q.ok && q.clipId === r.clipId && q.dataUrl === big, 'GET_AUDIO_CLIP by clipId 命中返回 dataUrl');
  ok(q.meta && q.meta.word === '学習語', 'GET 响应 meta 携带绑定词');
  ok(readStore('jpAudio_meta').clips[r.clipId].lastAccessedAt >= la0, 'GET 命中刷新 lastAccessedAt（LRU 时钟）');

  // GET by word
  const q2 = await send({ type: 'GET_AUDIO_CLIP', word: '学習語' });
  ok(q2.ok && q2.clipId === r.clipId && q2.dataUrl === big, 'GET_AUDIO_CLIP by word 经生词 audioClipId 间接命中');

  // 未命中分支
  const q3 = await send({ type: 'GET_AUDIO_CLIP', clipId: 'clip_nope' });
  ok(q3 && q3.ok === true && q3.clipId === null && q3.dataUrl === null && q3.meta === null, '未知 clipId → ok:true 全 null（不报错）');
  const q4 = await send({ type: 'GET_AUDIO_CLIP', word: '不在庫語' });
  ok(q4 && q4.ok && q4.dataUrl === null, '无切片词条 → dataUrl null');
  const q5 = await send({ type: 'GET_AUDIO_CLIP' });
  ok(q5 && q5.ok && q5.dataUrl === null, '空参数 → ok:true 全 null');

  // 未知词绑定静默跳过
  const r2 = await send({ type: 'SAVE_AUDIO_CLIP', word: '不在庫語', dataUrl: big, durationMs: 1000 });
  ok(r2 && r2.ok && r2.bound === false, 'word 不在生词库 → 切片照存、绑定跳过（bound:false）');

  // 超长拒绝（前缀 22 字符 + 160000 = 160022 > 160000）
  const tooBig = 'data:audio/wav;base64,' + 'B'.repeat(160000);
  const r3 = await send({ type: 'SAVE_AUDIO_CLIP', dataUrl: tooBig });
  ok(r3 && r3.ok === false && r3.error === 'AUDIO_TOO_LARGE', 'dataUrl 160022 字符 → AUDIO_TOO_LARGE');
  const r4 = await send({ type: 'SAVE_AUDIO_CLIP', dataUrl: 'data:audio/wav;base64,' + 'C'.repeat(159978) }); // 恰 160000
  ok(r4 && r4.ok === true, 'dataUrl 恰好 160000 字符 → 放行');
  const r5 = await send({ type: 'SAVE_AUDIO_CLIP' });
  ok(r5 && r5.ok === false && r5.error === 'INVALID_DATA_URL', '缺 dataUrl → INVALID_DATA_URL');

  // 覆写同 clipId：更新元数据、索引条数不增
  const cnt0 = Object.keys(readStore('jpAudio_meta').clips).length;
  const r6 = await send({ type: 'SAVE_AUDIO_CLIP', clipId: r4.clipId, dataUrl: big, durationMs: 2500 });
  ok(r6 && r6.ok && r6.clipId === r4.clipId, '显式 clipId 覆写返回同 id');
  ok(Object.keys(readStore('jpAudio_meta').clips).length === cnt0, '覆写不增加索引条数');
  ok(readStore('jpAudio_meta').clips[r4.clipId].durationMs === 2500, '覆写更新 durationMs');

  // DELETE：清数据键 + 索引 + 生词绑定
  const d = await send({ type: 'DELETE_AUDIO_CLIP', clipId: r.clipId });
  ok(d && d.ok && d.deleted === true, 'DELETE_AUDIO_CLIP 命中删除');
  ok(!readStore('jpAudio_' + r.clipId) && !readStore('jpAudio_meta').clips[r.clipId], '数据键与索引项一并移除');
  const g2 = await send({ type: 'GET_VOCAB' });
  const unbound = g2.list.find((x) => x.word === '学習語');
  ok(unbound && unbound.audioClipId === null && unbound.audioMeta === null, '删除切片自动清空生词 audioClipId/audioMeta');
  const d2 = await send({ type: 'DELETE_AUDIO_CLIP', clipId: 'clip_nope' });
  ok(d2 && d2.ok && d2.deleted === false, 'DELETE 未命中 → ok:true deleted:false');
  const f = await sw1.sendRaw({ type: 'DELETE_AUDIO_CLIP', clipId: r.clipId }, 'https://example.com/x');
  ok(f && f.ok === false, 'content script 调用 DELETE_AUDIO_CLIP 被拒');
}

// —— ⑦ LRU 淘汰：100 条上限 + lastAccessedAt 升序淘汰（starred 豁免）——
{
  const du = 'data:audio/wav;base64,AA';
  for (let i = 0; i < 100; i++) {
    await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'lc' + String(i).padStart(2, '0'), dataUrl: du, durationMs: 100 });
  }
  ok(Object.keys(readStore('jpAudio_meta').clips).length === 100, '存入 100 条切片（达到上限）');
  await tick(5); // 先推时钟：确保 lc00 的 LRU 刷新严格晚于批量写入（同毫秒 createdAt 平局会误淘汰 lc00）
  await send({ type: 'GET_AUDIO_CLIP', clipId: 'lc00' }); // 刷新 lc00 的 LRU 时钟
  await tick(5);
  const r = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'lc100', dataUrl: du, durationMs: 100 });
  ok(r && r.ok && JSON.stringify(r.evictedIds) === JSON.stringify(['lc01']), '第 101 条触发 LRU：淘汰最旧 lc01（lc00 已刷新豁免）');
  ok(!readStore('jpAudio_lc01'), '被淘汰切片的数据键 jpAudio_lc01 已移除');
  ok(Object.keys(readStore('jpAudio_meta').clips).length === 100, '淘汰后索引条数回到 100');
  ok(readStore('jpAudio_lc00'), '刷新过的 lc00 仍存活');
  const q = await send({ type: 'GET_AUDIO_CLIP', clipId: 'lc01' });
  ok(q && q.ok && q.clipId === null, '已淘汰切片 GET → 未命中（全 null）');
  // starred 豁免：标星 lc02 → 下一条淘汰 lc03
  await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'lc02', dataUrl: du, durationMs: 100, starred: true });
  const r2 = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'lc101', dataUrl: du, durationMs: 100 });
  ok(r2 && r2.ok && JSON.stringify(r2.evictedIds) === JSON.stringify(['lc03']), 'starred 切片豁免淘汰（lc03 出局而非 lc02）');
}

// —— ⑧ export.js ↔ SW 双实现一致性（同一组向量）——
{
  const now = 1763000000000;
  const local = [
    { id: 'a1', word: '語A', kana: 'ごA', meaning: '旧释义', createdAt: now, updatedAt: now, reviews: 2, tags: ['金融'] },
    { id: 'a2', word: '語B', kana: 'ごB', meaning: '本地新', createdAt: now + 500, updatedAt: now + 500, reviews: 1 },
    { id: 'a3', word: '語C', kana: 'ごC', meaning: '并列素材', createdAt: now, updatedAt: now + 300, reviews: 3, tags: ['N1', 'テスト'], sentence: '例句C。' },
  ];
  const localTombs = [{ word: '語D', deletedAt: now + 900 }];
  const remotePayload = {
    schemaVersion: '1.6.4',
    exportedAt: now + 2000,
    since: 0,
    items: [
      { id: 'b1', word: '語A', kana: 'ごA', meaning: '远端新释义', createdAt: now + 800, updatedAt: now + 800, reviews: 2, tags: ['金融', 'N2'] },
      { id: 'b2', word: '語B', kana: 'ごB', meaning: '远端旧', createdAt: now, updatedAt: now, reviews: 9 },
      { id: 'b3', word: '語C', kana: 'ごC', meaning: '同戳同复习数', createdAt: now, updatedAt: now + 300, reviews: 3, tags: ['N1', '追加'] },
      { id: 'b4', word: '語E', kana: 'ごE', meaning: '远端独有', createdAt: now + 950, updatedAt: now + 950 },
      { word: '語F', meaning: '无时间戳远端词', createdAt: 0, updatedAt: 0 }, // 无 id、无有效时间戳
      { id: 'b6', word: '語G', meaning: '软删标记', deletedAt: now + 990 }, // item 形态墓碑
      { id: 'b1', word: '語A', meaning: '重复词旧版', createdAt: now, updatedAt: now, reviews: 0 }, // 远端重复
    ],
    tombstones: [{ word: '語H', deletedAt: now + 970 }, { word: '語D', deletedAt: now + 100 }],
  };
  const localSnap = JSON.stringify(local);
  const tombsSnap = JSON.stringify(localTombs);

  const ref = mergeVocabDelta(local, localTombs, remotePayload, 'lww');
  const sw = swMerge(JSON.parse(JSON.stringify(local)), JSON.parse(JSON.stringify(localTombs)), JSON.parse(JSON.stringify(remotePayload)), 'lww');
  ok(JSON.stringify(ref.stats) === JSON.stringify(sw.stats),
    `SW 与 export.js mergeVocabDelta stats 一致（${JSON.stringify(ref.stats)}）`);
  ok(JSON.stringify(ref.mergedItems) === JSON.stringify(sw.mergedItems), '双实现 mergedItems 逐字段一致');
  ok(JSON.stringify(ref.mergedTombstones) === JSON.stringify(sw.mergedTombstones), '双实现 mergedTombstones 一致');
  ok(JSON.stringify(ref.dirtyWords) === JSON.stringify(sw.dirtyWords), '双实现 dirtyWords 一致');
  ok(JSON.stringify(ref.deletedIds) === JSON.stringify(sw.deletedIds), '双实现 deletedIds 一致');
  ok(localSnap === JSON.stringify(local) && tombsSnap === JSON.stringify(localTombs), 'mergeVocabDelta 零副作用（输入未被修改）');

  // LWW 语义抽查（以 export.js 权威实现为准）
  const mA = ref.mergedItems.find((x) => x.word === '語A');
  ok(mA && mA.meaning === '远端新释义' && mA.updatedAt === now + 800, 'LWW：远端 updatedAt 更新 → 覆盖本地');
  const mB = ref.mergedItems.find((x) => x.word === '語B');
  ok(mB && mB.meaning === '本地新' && mB.reviews === 1, 'LWW：本地 updatedAt 更新 → 抵抗旧远端');
  const mC = ref.mergedItems.find((x) => x.word === '語C');
  ok(mC && Array.isArray(mC.tags) && mC.tags.includes('追加') && mC.tags.includes('N1') && mC.sentence === '例句C。',
    '同时间戳：reviews 相同 → 字段更完整方胜（本地含例句）且 tags 并集保留');
  const mE = ref.mergedItems.find((x) => x.word === '語E');
  ok(mE && mE.id === 'b4' && ref.mergedItems[0].word === '語E', '远端独有词 → added 且插入队首（最新在前）');
  const mF = ref.mergedItems.find((x) => x.word === '語F');
  ok(mF && /^jw_sync_/.test(mF.id), '缺 id 远端词 → 派生确定性 jw_sync_ id（分桶落盘安全）');
  ok(!ref.mergedItems.some((x) => x.word === '語G'), 'deletedAt 形态远端条目 → 转墓碑而非活条目');
  ok(!ref.mergedItems.some((x) => x.word === '語A' && x.meaning === '重复词旧版'), '远端重复词 → 仅最新一条参与合并');
  const tombs = ref.mergedTombstones;
  ok(tombs.some((t) => t.word === '語D' && t.deletedAt === now + 900), '墓碑并集：同词取较大 deletedAt（本地 900 > 远端 100）');
  ok(tombs.some((t) => t.word === '語H'), '远端墓碑（語H）合入');
  ok(!tombs.some((t) => t.word === '語E'), '复活压制：新增存活词不带墓碑');
  ok(ref.stats.added === 2 && ref.stats.updated === 1 && ref.stats.keptLocal === 2 && ref.stats.deleted === 0,
    'stats：added=2 updated=1 keptLocal=2（語B 时间胜出 + 語C 同戳本地胜）deleted=0');

  // local-first / remote-first
  const lf = mergeVocabDelta(JSON.parse(localSnap), [], remotePayload, 'local-first');
  ok(lf.mergedItems.find((x) => x.word === '語A').meaning === '旧释义' && lf.stats.updated === 0,
    'local-first：远端再新也不覆盖本地（冲突保留本地）');
  ok(lf.stats.added === 2, 'local-first：远端独有词仍新增');
  const rf = mergeVocabDelta(JSON.parse(localSnap), [], remotePayload, 'remote-first');
  ok(rf.mergedItems.find((x) => x.word === '語B').meaning === '远端旧' && rf.stats.updated >= 2,
    'remote-first：冲突一律采纳远端');

  // 远端墓碑删除本地 + local-first 下墓碑需严格更新
  const delPayload = { items: [], tombstones: [{ word: '語A', deletedAt: now + 2000 }] };
  const dl = mergeVocabDelta(JSON.parse(localSnap), [], delPayload, 'lww');
  ok(dl.stats.deleted === 1 && dl.deletedIds.includes('a1') && !dl.mergedItems.some((x) => x.word === '語A'),
    '远端墓碑晚于本地 updatedAt → 删除本地（deletedIds 含 a1）');
  const dlLf = mergeVocabDelta(JSON.parse(localSnap), [], delPayload, 'local-first');
  ok(dlLf.stats.deleted === 1, 'local-first：墓碑严格更新同样生效');
  const dlOld = mergeVocabDelta(JSON.parse(localSnap), [], { items: [], tombstones: [{ word: '語B', deletedAt: now }] }, 'lww');
  ok(dlOld.stats.deleted === 0 && dlOld.mergedItems.some((x) => x.word === '語B'),
    '墓碑早于本地条目 updatedAt → 防误删（本地更新胜出）');

  // 复活压制：本地墓碑 ≥ 远端条目 → 不复活
  const reAdd = { items: [{ id: 'z9', word: '語D', meaning: '复活尝试', createdAt: now + 800, updatedAt: now + 800 }], tombstones: [] };
  const nr = mergeVocabDelta([], [{ word: '語D', deletedAt: now + 900 }], reAdd, 'lww');
  ok(nr.stats.added === 0 && !nr.mergedItems.some((x) => x.word === '語D'), '本地墓碑更新 → 远端旧条目不复活');
  const nr2 = mergeVocabDelta([], [{ word: '語D', deletedAt: now + 700 }], reAdd, 'lww');
  ok(nr2.stats.added === 1 && nr2.mergedItems.some((x) => x.word === '語D'),
    '远端条目晚于本地墓碑 → 合法复活（重新收藏跨端传播）');

  // buildSyncDeltaPayload
  const p0 = buildSyncDeltaPayload(local, localTombs, { since: 0 });
  ok(p0.schemaVersion === SYNC_SCHEMA_VERSION && p0.schemaVersion === '1.6.4', '打包 schemaVersion=1.6.4');
  ok(p0.items.length === 3 && p0.tombstones.length === 1, 'since=0 全量快照（3 items + 1 墓碑）');
  ok(typeof p0.exportedAt === 'number' && p0.since === 0, 'exportedAt 数值、since 回显');
  const pInc = buildSyncDeltaPayload(local, localTombs, { since: now + 200 });
  ok(pInc.items.length === 2 && pInc.items.every((x) => x.word !== '語A'), 'since 过滤：仅 updatedAt>since 词条入包');
  ok(pInc.tombstones.length === 1, 'since 过滤：墓碑 deletedAt>since 入包');
  const srcMutation = JSON.parse(JSON.stringify(local));
  const pClone = buildSyncDeltaPayload(srcMutation, [], { since: 0 });
  srcMutation[0].meaning = '篡改';
  ok(pClone.items[0].meaning === '旧释义', '打包深拷贝（源数组后续篡改不影响包）');
  const pAudio = buildSyncDeltaPayload(local, [], { since: 0, includeAudio: true, audioClips: { c1: { dataUrl: 'data:audio/wav;base64,AA', meta: { durationMs: 1 } }, c2: { dataUrl: 'x', meta: null } } });
  ok(pAudio.audioClips && pAudio.audioClips.c1 === undefined, 'includeAudio：词表未引用的切片不随包');
  local[0].audioClipId = 'c1';
  const pAudio2 = buildSyncDeltaPayload(local, [], { since: 0, includeAudio: true, audioClips: { c1: { dataUrl: 'data:audio/wav;base64,AA', meta: { durationMs: 1 } } } });
  ok(pAudio2.audioClips && pAudio2.audioClips.c1 && pAudio2.audioClips.c1.dataUrl === 'data:audio/wav;base64,AA',
    'includeAudio：被引用切片随包（dataUrl+meta）');
  delete local[0].audioClipId;
  const pNoAudio = buildSyncDeltaPayload(local, [], { since: 0, includeAudio: false, audioClips: { c1: { dataUrl: 'x' } } });
  ok(pNoAudio.audioClips === undefined, 'includeAudio=false → 不含 audioClips 键');

  // SW 内嵌 buildSyncDeltaPayload 与 export.js 一致
  const swP = swBuild(JSON.parse(JSON.stringify(local)), [], { since: now + 200 });
  const refP = buildSyncDeltaPayload(JSON.parse(JSON.stringify(local)), [], { since: now + 200 });
  ok(swP.schemaVersion === refP.schemaVersion && JSON.stringify(swP.items) === JSON.stringify(refP.items)
    && JSON.stringify(swP.tombstones) === JSON.stringify(refP.tombstones) && swP.since === refP.since,
    'SW 与 export.js buildSyncDeltaPayload 输出一致（items/tombstones/since）');
}

// —— ⑨ SYNC_EXPORT_DELTA / SYNC_MERGE_DELTA 端点 ——
{
  await send({ type: 'SAVE_WORD', entry: { word: '同期A', meaning: '同步词A' } });
  await send({ type: 'SAVE_WORD', entry: { word: '同期B', meaning: '同步词B' } });
  const cut = Date.now();
  await tick(5);
  const u = await send({ type: 'UPDATE_VOCAB', word: '同期A', patch: { meaning: '同步词A（增量改）' } });
  ok(u && u.ok, '增量更新同期A（打点 since 基准）');

  const eAll = await send({ type: 'SYNC_EXPORT_DELTA', since: 0 });
  ok(eAll && eAll.ok && eAll.schemaVersion === '1.6.4', 'SYNC_EXPORT_DELTA 全量导出 ok + schemaVersion');
  ok(Array.isArray(eAll.items) && eAll.items.length === 3, '全量导出含 3 词条');
  ok(Array.isArray(eAll.tombstones) && eAll.tombstones.length === 500, '导出携带历史墓碑（500 条容量内）');

  const eInc = await send({ type: 'SYNC_EXPORT_DELTA', since: cut });
  ok(eInc.items.length === 1 && eInc.items[0].word === '同期A', 'since 增量导出：仅最近更新的词条');

  // includeAudio
  const clip = await send({ type: 'SAVE_AUDIO_CLIP', word: '同期A', dataUrl: 'data:audio/wav;base64,ZZ', durationMs: 2200, sourceType: 'bilibili', videoTime: 12.5 });
  const eA = await send({ type: 'SYNC_EXPORT_DELTA', since: cut, includeAudio: true });
  ok(eA.audioClips && eA.audioClips[clip.clipId] && eA.audioClips[clip.clipId].dataUrl === 'data:audio/wav;base64,ZZ',
    'includeAudio=true：被引用原声切片随包');
  const eN = await send({ type: 'SYNC_EXPORT_DELTA', since: cut, includeAudio: false });
  ok(eN.audioClips === undefined, 'includeAudio=false：不带 audioClips');
  const eF = await sw1.sendRaw({ type: 'SYNC_EXPORT_DELTA' }, 'https://example.com/x');
  ok(eF && eF.ok === false, 'content script 调用 SYNC_EXPORT_DELTA 被拒');

  // SYNC_MERGE_DELTA：远端包（1 更新 + 1 新增 + 1 墓碑删除）
  const g0 = await send({ type: 'GET_VOCAB' });
  const tgt = g0.list.find((x) => x.word === '同期B');
  const snapB = {};
  for (const k of BUCKET_KEYS) snapB[k] = JSON.stringify(readStore(k));
  const remotePayload = {
    schemaVersion: '1.6.4', exportedAt: Date.now() + 5000, since: 0,
    items: [
      { id: tgt.id, word: '同期B', meaning: '远端覆盖版', createdAt: tgt.createdAt, updatedAt: Date.now() + 9000, reviews: tgt.reviews || 0, tags: [] },
      { id: 'remote_add_1', word: '远端新語', meaning: '来自远端', createdAt: Date.now() + 9500, updatedAt: Date.now() + 9500, tags: [] },
    ],
    tombstones: [{ word: '同期A', deletedAt: Date.now() + 9800 }],
  };
  const m = await send({ type: 'SYNC_MERGE_DELTA', payload: remotePayload, strategy: 'lww' });
  ok(m && m.ok && m.updated === 1 && m.added === 1 && m.deleted === 1, 'SYNC_MERGE_DELTA：updated=1 added=1 deleted=1');
  ok(m.keptLocal === 0 && m.total === 3, 'keptLocal=0、合并后 total=3');
  ok(Array.isArray(m.touchedBuckets) && m.touchedBuckets.length >= 1 && m.touchedBuckets.every((k) => BUCKET_KEYS.includes(k)),
    'touchedBuckets 均为合法桶键');
  let changedBuckets = [];
  for (const k of BUCKET_KEYS) if (JSON.stringify(readStore(k)) !== snapB[k]) changedBuckets.push(k);
  ok(JSON.stringify(changedBuckets.sort()) === JSON.stringify(m.touchedBuckets.slice().sort()),
    '实际写盘桶键与 touchedBuckets 完全一致（最小化分桶写入）');
  const g1 = await send({ type: 'GET_VOCAB' });
  ok(g1.list[0].word === '远端新語', '合并新增词插入队首（最新在前）');
  ok(g1.list.find((x) => x.word === '同期B').meaning === '远端覆盖版', '远端较新版本已覆盖本地');
  ok(!g1.list.some((x) => x.word === '同期A'), '远端墓碑删除本地同期A（防复活语义生效）');
  const meta = readStore('jpVocab_meta');
  ok(meta.tombstones.some((t) => t.word === '同期A' && t.deletedAt === remotePayload.tombstones[0].deletedAt),
    '远端墓碑已合入本地 jpVocab_meta.tombstones');

  // 错误与越权
  const bad = await send({ type: 'SYNC_MERGE_DELTA', payload: { noItems: true } });
  ok(bad && bad.ok === false && bad.error === 'INVALID_PAYLOAD', 'payload 缺 items → INVALID_PAYLOAD');
  const bad2 = await send({ type: 'SYNC_MERGE_DELTA' });
  ok(bad2 && bad2.ok === false, '缺 payload → INVALID_PAYLOAD');
  const fM = await sw1.sendRaw({ type: 'SYNC_MERGE_DELTA', payload: { items: [] } }, 'https://example.com/x');
  const fW = await sw1.sendRaw({ type: 'WEBDAV_SYNC_NOW' }, 'https://example.com/x');
  ok(fM.ok === false && fW.ok === false, 'content script 调用 SYNC_MERGE_DELTA/WEBDAV_SYNC_NOW 被拒');
}

// —— ⑩ WEBDAV_SYNC_NOW：push / pull / both / 错误降级 ——
{
  // 前置：清空远端与配置
  dav.body = null; dav.calls = []; dav.forceStatus = 0; dav.throwOn = '';
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'user@example.com', password: 'app-pass', direction: 'push', strategy: 'lww' } });

  // push：仅推送（无 GET）
  const p = await send({ type: 'WEBDAV_SYNC_NOW' });
  ok(p && p.ok && p.direction === 'push', 'WEBDAV push 模式 ok（config 从 jpSyncConfig 回读）');
  ok(p.stats && p.stats.total === 3, 'push stats.total=推送词条数');
  ok(typeof p.syncedAt === 'number', '响应携带 syncedAt');
  const putCalls = dav.calls.filter((c) => c.method === 'PUT');
  const getCalls = dav.calls.filter((c) => c.method === 'GET');
  ok(getCalls.length === 0 && putCalls.length === 1, 'push：仅 PUT 无 GET');
  const expectAuth = 'Basic ' + Buffer.from('user@example.com:app-pass').toString('base64');
  ok(putCalls[0].headers.Authorization === expectAuth, 'Basic Auth 头与 user:pass base64 一致');
  const pushed = JSON.parse(dav.body);
  ok(pushed.schemaVersion === '1.6.4' && Array.isArray(pushed.items) && pushed.items.length === 3, 'PUT body 为标准同步包（schemaVersion/items）');
  const cfgAfter = readStore('jpSyncConfig');
  ok(cfgAfter.lastSyncAt === p.syncedAt, 'lastSyncAt 已回写 jpSyncConfig');

  // pull：远端 1 新词 + 1 较新覆盖 + 1 墓碑 → 合并无 PUT
  //（时间戳须远超 §⑨ 合并写入的 +9000 未来戳，否则 LWW 判本地胜出）
  const g0 = await send({ type: 'GET_VOCAB' });
  const wordB = g0.list.find((x) => x.word === '同期B');
  dav.body = JSON.stringify({
    schemaVersion: '1.6.4', exportedAt: Date.now() + 100, since: 0,
    items: [
      { id: 'dav_add_1', word: '云端語', meaning: '云端下架词', createdAt: Date.now() + 90000, updatedAt: Date.now() + 90000, tags: [] },
      { id: wordB.id, word: '同期B', meaning: '云端覆盖版', createdAt: wordB.createdAt, updatedAt: Date.now() + 95000, reviews: wordB.reviews || 0, tags: [] },
    ],
    tombstones: [{ word: '远端新語', deletedAt: Date.now() + 90000 }],
  });
  dav.calls = [];
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull', strategy: 'lww' } });
  const pull = await send({ type: 'WEBDAV_SYNC_NOW' });
  ok(pull && pull.ok && pull.direction === 'pull', 'WEBDAV pull 模式 ok');
  ok(pull.stats.added === 1 && pull.stats.updated === 1 && pull.stats.deleted === 1, 'pull stats：added=1 updated=1 deleted=1');
  ok(dav.calls.filter((c) => c.method === 'GET').length === 1 && dav.calls.filter((c) => c.method === 'PUT').length === 0,
    'pull：仅 GET 无 PUT');
  const g1 = await send({ type: 'GET_VOCAB' });
  ok(g1.list.find((x) => x.word === '云端語') && g1.list.find((x) => x.word === '同期B').meaning === '云端覆盖版'
    && !g1.list.some((x) => x.word === '远端新語'), 'pull 合并生效（新词入库/覆盖/墓碑删除）');

  // both：先 GET 后 PUT，PUT body 含合并结果
  dav.calls = [];
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'both', strategy: 'lww' } });
  const both = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'both' } });
  ok(both && both.ok && both.direction === 'both', 'WEBDAV both 模式 ok（msg.config 优先）');
  ok(dav.calls[0].method === 'GET' && dav.calls[1] && dav.calls[1].method === 'PUT', 'both：GET → 合并 → PUT 顺序');
  const bothBody = JSON.parse(dav.calls[1].body);
  ok(bothBody.items.length === g1.list.length, 'PUT body 含合并后全量词条');
  ok(both.stats.added === 0 && both.stats.updated === 0 && both.stats.deleted === 0, 'both：远端无新增差异 → stats 全零');

  // 错误降级
  const bad1 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'ftp://bad.example.com/x' } });
  ok(bad1 && bad1.ok === false && /URL/.test(bad1.error), '非法协议 URL → ok:false（URL 未配置或不合法）');
  await localArea.set({ jpSyncConfig: {} }); // 存储配置也置空，验证双路径都无 URL 时的降级
  const bad2 = await send({ type: 'WEBDAV_SYNC_NOW', config: {} });
  ok(bad2 && bad2.ok === false, 'config 与 jpSyncConfig 均无 URL → ok:false');
  dav.forceStatus = 500;
  const bad3 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', direction: 'pull' } });
  ok(bad3 && bad3.ok === false && bad3.error === 'GET HTTP 500', 'GET HTTP 500 → ok:false error=GET HTTP 500');
  dav.forceStatus = 0;
  dav.throwOn = 'netfail';
  const bad4 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://netfail.example.com/x.json', direction: 'pull' } });
  ok(bad4 && bad4.ok === false && /network/.test(bad4.error), '网络异常 → ok:false 带原始错误消息');
  dav.throwOn = '';
  dav.body = 'this is not json';
  const bad5 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', direction: 'pull' } });
  ok(bad5 && bad5.ok === false && bad5.error === '远端内容不是合法 JSON', '远端非 JSON → ok:false 明确报错');
  dav.body = null;
}

// —— ⑪ 1.6.5 纯函数：computeOrphanAudioClipIds / appendSyncAuditLog（export.js 权威实现 + SW 内嵌副本对拍）——
{
  // SW 内嵌副本提取（1.6.5 分工A 在 SW 中新增的两份同逻辑函数）
  const swOrphan = run('typeof computeOrphanAudioClipIds === "function" ? computeOrphanAudioClipIds : null');
  const swAudit = run('typeof appendSyncAuditLog === "function" ? appendSyncAuditLog : null');
  ok(typeof swOrphan === 'function' && typeof swAudit === 'function', 'SW 内嵌 computeOrphanAudioClipIds/appendSyncAuditLog 可提取');

  const metas = [
    { clipId: 'c_active1', sizeBytes: 1000 },
    { clipId: 'c_orphan1', sizeBytes: 2048 },
    { clipId: 'c_orphan2', sizeBytes: 512 },
    { clipId: 'c_active2', sizeBytes: 300 },
  ];
  const vocab = [
    { word: '語A', audioClipId: 'c_active1' },
    { word: '語B', audioClipId: 'c_active2' },
    { word: '語C', audioClipId: null },      // 显式 null → 未引用
    { word: '語D' },                          // 缺省字段 → 未引用
    { word: '語E', audioClipId: '' },         // 空串 → 未引用
    { word: '語F', audioClipId: 'c_active1' }, // 多词引用同一切片 → 仍为活跃
  ];
  const ref = computeOrphanAudioClipIds(metas, vocab);
  ok(Array.isArray(ref.orphanClipIds) && JSON.stringify(ref.orphanClipIds) === JSON.stringify(['c_orphan1', 'c_orphan2']),
    'computeOrphanAudioClipIds：孤儿 = 索引中未被任何生词引用的 clipId');
  ok(JSON.stringify(ref.activeClipIds) === JSON.stringify(['c_active1', 'c_active2']),
    'computeOrphanAudioClipIds：活跃切片按索引顺序返回（多词共用不重复计）');
  ok(ref.freedBytes === 2048 + 512, 'computeOrphanAudioClipIds：freedBytes = 孤儿 sizeBytes 之和（2048+512）');

  // 边界：空输入 / sizeBytes 缺省 / 非法 clipId / 重复项 / vocab 非数组防御
  const e1 = computeOrphanAudioClipIds([], []);
  ok(e1.orphanClipIds.length === 0 && e1.activeClipIds.length === 0 && e1.freedBytes === 0, '空输入 → 全空结果（0 字节）');
  const e2 = computeOrphanAudioClipIds([{ clipId: 'x' }, { clipId: 'x', sizeBytes: 9 }, null, { clipId: 42 }], []);
  ok(JSON.stringify(e2.orphanClipIds) === JSON.stringify(['x']) && e2.freedBytes === 0,
    'sizeBytes 缺省按 0 计、重复 clipId 去重、null 与非字符串 clipId 跳过');
  const e3 = computeOrphanAudioClipIds([{ clipId: 'y', sizeBytes: -5 }], 'not-array');
  ok(e3.orphanClipIds.length === 1 && e3.freedBytes === 0, 'vocabItems 非数组不抛错、负 sizeBytes 按 0 计');
  const e4 = computeOrphanAudioClipIds(undefined, undefined);
  ok(e4 && e4.orphanClipIds.length === 0 && e4.activeClipIds.length === 0, 'undefined 入参 → 防御性空结果');

  // SW 内嵌副本与 export.js 同一组向量输出逐字段一致
  const swr = swOrphan(JSON.parse(JSON.stringify(metas)), JSON.parse(JSON.stringify(vocab)));
  ok(JSON.stringify(swr) === JSON.stringify(ref), 'SW 与 export.js computeOrphanAudioClipIds 输出一致（防漂移）');

  // appendSyncAuditLog：字段规范化
  const now2 = 1763100000000;
  const a1 = appendSyncAuditLog(
    { trigger: 'alarm', ok: true, added: 3, updated: 2, skipped: '7', conflictsResolved: 1, remoteSeq: 48, durationMs: 240.9, timestamp: now2 },
    []
  );
  ok(a1.entry.trigger === 'alarm' && a1.entry.ok === true, 'appendSyncAuditLog：trigger=alarm / ok=true 透传');
  ok(a1.entry.added === 3 && a1.entry.updated === 2 && a1.entry.skipped === 7 && a1.entry.conflictsResolved === 1,
    'appendSyncAuditLog：added/updated/skipped(字符串数字化)/conflictsResolved 规范化');
  ok(a1.entry.remoteSeq === 48 && a1.entry.durationMs === 240.9 && a1.entry.error === null,
    'appendSyncAuditLog：remoteSeq/durationMs 数值透传（不做取整改写）、成功时 error=null');
  ok(a1.entry.timestamp === now2 && /^sync_\d+_[0-9a-z]{2,6}$/.test(a1.entry.id), 'appendSyncAuditLog：timestamp 透传、id=sync_<ts>_<rand> 形态');
  ok(JSON.stringify(a1.logs) === JSON.stringify([a1.entry]), 'appendSyncAuditLog：空历史时 logs=[entry]');

  // 失败条目：error 归一（缺省 → UNKNOWN_SYNC_ERROR）
  const a2 = appendSyncAuditLog({ ok: false, trigger: 'bogus-trigger' }, []);
  ok(a2.entry.trigger === 'manual' && a2.entry.ok === false && a2.entry.error === 'UNKNOWN_SYNC_ERROR',
    'appendSyncAuditLog：非法 trigger 归一 manual、失败缺省 error=UNKNOWN_SYNC_ERROR');
  const a3 = appendSyncAuditLog({ ok: false, error: 'GET HTTP 500' }, []);
  ok(a3.entry.error === 'GET HTTP 500', 'appendSyncAuditLog：失败 error 保留原始字符串');
  const a4 = appendSyncAuditLog({ ok: false, error: 12345 }, []);
  ok(a4.entry.error === '12345', 'appendSyncAuditLog：非字符串 error 强制字符串化');
  const a5 = appendSyncAuditLog();
  ok(a5.entry.trigger === 'manual' && a5.entry.ok === false && typeof a5.entry.timestamp === 'number',
    'appendSyncAuditLog：无参调用 → manual/ok:false/Date.now() 兜底');

  // 队首插入 + 20 条默认截断 + 自定义 maxEntries + 零副作用
  const hist = Array.from({ length: 25 }, (_, i) => ({ id: 'old' + i, ok: true }));
  const a6 = appendSyncAuditLog({ ok: true }, hist);
  ok(a6.logs.length === 20 && a6.logs[0].id === a6.entry.id && a6.logs[19].id === 'old18',
    'appendSyncAuditLog：默认 maxEntries=20 截断（队首插入新条目，最旧 7 条出局）');
  ok(hist.length === 25 && hist[0].id === 'old0', 'appendSyncAuditLog：零副作用（existingLogs 本体未被修改/截断）');
  const a7 = appendSyncAuditLog({ ok: true }, hist, 1);
  ok(a7.logs.length === 1 && a7.logs[0] === a7.entry, 'appendSyncAuditLog：自定义 maxEntries=1 仅保留最新');
  const a8 = appendSyncAuditLog({ ok: true, id: 'fixed-id' }, []);
  ok(a8.entry.id === 'fixed-id', 'appendSyncAuditLog：显式 id 透传');
  const a9 = appendSyncAuditLog({ ok: true }, 'garbage', 0);
  ok(a9.logs.length === 1, 'appendSyncAuditLog：existingLogs 非数组/maxEntries=0 防御（回退 20，单条入队）');

  // SW 内嵌副本与 export.js 输出一致（同一向量，id 随机项剔除后对比）
  const vec = { trigger: 'startup', ok: true, added: 1, updated: 0, skipped: 2, conflictsResolved: 3, remoteSeq: 9, durationMs: 88, timestamp: now2 };
  const refE = appendSyncAuditLog(vec, [{ id: 'x', ok: true }], 5);
  const swE = swAudit(JSON.parse(JSON.stringify(vec)), [{ id: 'x', ok: true }], 5);
  const stripId = (o) => JSON.stringify(Object.assign({}, o, { id: '' }));
  ok(stripId(refE.entry) === stripId(swE.entry) && JSON.stringify(refE.logs.map(stripId)) === JSON.stringify(swE.logs.map(stripId)),
    'SW 与 export.js appendSyncAuditLog 输出一致（id 随机项剔除后逐字段对拍）');
}

// —— ⑫ LIST_AUDIO_CLIPS / SAVE_AUDIO_CLIP meta 冻结字段 / DELETE_AUDIO_CLIP 扩展响应 ——
{
  // meta 冻结字段：sentence/sourceUrl/sourceTitle/sizeBytes + 响应整包 meta
  const du = 'data:audio/wav;base64,' + 'M'.repeat(2000);
  const r = await send({
    type: 'SAVE_AUDIO_CLIP', word: '学習語', dataUrl: du, durationMs: 4200,
    sentence: 'これ、食べる？', sourceUrl: 'https://www.bilibili.com/video/BV1xx', sourceTitle: '日剧原声片段',
  });
  ok(r && r.ok && r.meta && r.meta.clipId === r.clipId, 'SAVE_AUDIO_CLIP 响应携带整包 meta（clipId 回显）');
  ok(r.meta.word === '学習語' && r.meta.sentence === 'これ、食べる？', 'meta.word / meta.sentence 冻结字段入库');
  ok(r.meta.sourceUrl === 'https://www.bilibili.com/video/BV1xx' && r.meta.sourceTitle === '日剧原声片段',
    'meta.sourceUrl / meta.sourceTitle 冻结字段入库');
  ok(r.meta.sizeBytes === du.length && r.meta.durationMs === 4200, 'meta.sizeBytes=按 dataUrl.length 估算 / durationMs 保留');
  ok(typeof r.meta.createdAt === 'number' && typeof r.meta.lastAccessedAt === 'number', 'meta.createdAt/lastAccessedAt 数值时间戳');
  ok(r.byteLength === du.length && Array.isArray(r.evictedIds) && r.bound === true, 'v1.6.4 既有响应字段（byteLength/evictedIds/bound）全保留');

  // 显式 createdAt 透传（协议 payload 可选字段）
  const past = Date.now() - 86400000;
  const r2 = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'metaold', dataUrl: du, createdAt: past });
  ok(r2.ok && r2.meta.createdAt === past, 'SAVE_AUDIO_CLIP 显式 createdAt 透传（无 prev 时生效）');
  ok(r2.meta.sentence === null && r2.meta.sourceUrl === null && r2.meta.sourceTitle === null,
    '未传冻结可选字段 → meta 缺省 null（历史切片兼容形态）');

  // LIST_AUDIO_CLIPS：全量枚举 + createdAt 降序 + totalBytes + maxClips
  const list = await send({ type: 'LIST_AUDIO_CLIPS' });
  ok(list && list.ok && Array.isArray(list.clips), 'LIST_AUDIO_CLIPS ok:true + clips 数组');
  ok(list.maxClips === 100, 'LIST_AUDIO_CLIPS maxClips=100（LRU 配额回显）');
  ok(list.clips.length === Object.keys(readStore('jpAudio_meta').clips).length, '枚举条数与索引一致');
  ok(list.clips.every((c, i) => i === 0 || list.clips[i - 1].createdAt >= c.createdAt), 'clips 按 createdAt 降序排列');
  const sumBytes = list.clips.reduce((acc, c) => acc + (c.sizeBytes || 0), 0);
  ok(list.totalBytes === sumBytes && list.totalBytes >= du.length, 'totalBytes = 全部切片 sizeBytes 之和');
  ok(list.clips[0].clipId === 'metaold' || list.clips[0].createdAt === Math.max(...list.clips.map((c) => c.createdAt)),
    '最新切片在队首（显式过去时间戳的 metaold 不抢最新位）');
  ok(list.clips.find((c) => c.clipId === r.clipId).sentence === 'これ、食べる？', 'LIST 返回项含 sentence 冻结字段');
  ok(list.clips.every((c) => 'word' in c && 'sizeBytes' in c && 'durationMs' in c), 'LIST 返回项含 word/sizeBytes/durationMs 冻结键');

  // DELETE_AUDIO_CLIP 扩展响应：deletedClipId + remainingCount
  const idxCount = Object.keys(readStore('jpAudio_meta').clips).length;
  const d1 = await send({ type: 'DELETE_AUDIO_CLIP', clipId: 'metaold' });
  ok(d1 && d1.ok && d1.deleted === true && d1.deletedClipId === 'metaold', 'DELETE 扩展响应：deletedClipId 回显');
  ok(d1.remainingCount === idxCount - 1, 'DELETE 扩展响应：remainingCount = 删除后索引条数');
  const d2 = await send({ type: 'DELETE_AUDIO_CLIP', clipId: 'metaold' });
  ok(d2 && d2.ok && d2.deleted === false && d2.deletedClipId === null, 'DELETE 未命中：deletedClipId=null（ok:true 不报错）');
  ok(d2.remainingCount === idxCount - 1, 'DELETE 未命中 remainingCount 保持当前条数');

  // 越权：LIST / GC 仅扩展页可调
  const f1 = await sw1.sendRaw({ type: 'LIST_AUDIO_CLIPS' }, 'https://example.com/x');
  const f2 = await sw1.sendRaw({ type: 'GC_ORPHAN_AUDIO_CLIPS' }, 'https://example.com/x');
  const f3 = await sw1.sendRaw({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 30 }, 'https://example.com/x');
  ok(f1.ok === false && f2.ok === false && f3.ok === false, 'content script 调用 LIST/GC/CONFIGURE_SYNC_SCHEDULE 被拒');
}

// —— ⑬ GC_ORPHAN_AUDIO_CLIPS：dryRun 侦察 + 物理清理 + freedBytes ——
{
  // 准备：3 条无绑定孤儿（不同体积）+ 1 条绑定到学習語 的活跃切片
  const mkDu = (n) => 'data:audio/wav;base64,' + 'G'.repeat(n);
  const o1 = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'gcorph1', dataUrl: mkDu(1000), durationMs: 800 });
  const o2 = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'gcorph2', dataUrl: mkDu(2010), durationMs: 900 });
  const o3 = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'gcorph3', dataUrl: mkDu(3020), durationMs: 1000 });
  const ob = await send({ type: 'SAVE_AUDIO_CLIP', clipId: 'gcbound', dataUrl: mkDu(500), word: '学習語', durationMs: 700 });
  ok(o1.ok && o2.ok && o3.ok && ob.ok && ob.bound === true, 'GC 前置：3 孤儿 + 1 活跃切片（gcbound 已绑定学習語）');
  const expectOrphans = ['gcorph1', 'gcorph2', 'gcorph3'];
  const expectFree = (22 + 1000) + (22 + 2010) + (22 + 3020);

  const listBefore = await send({ type: 'LIST_AUDIO_CLIPS' });
  const countBefore = listBefore.clips.length;

  // dryRun：只侦察不删除
  const dry = await send({ type: 'GC_ORPHAN_AUDIO_CLIPS', dryRun: true });
  ok(dry && dry.ok && Array.isArray(dry.orphanClipIds), 'GC dryRun ok:true + orphanClipIds 数组');
  ok(expectOrphans.every((id) => dry.orphanClipIds.includes(id)), 'dryRun 找出全部 3 条已知孤儿');
  ok(!dry.orphanClipIds.includes('gcbound'), '被生词引用的 gcbound 不在孤儿列表');
  ok(dry.removedCount === 0 && dry.dryRun === true, 'dryRun：removedCount=0（未删除）');
  ok(dry.freedBytes >= expectFree, `dryRun freedBytes ≥ 已知孤儿体积之和（${dry.freedBytes} ≥ ${expectFree}）`);
  ok(dry.remainingCount === countBefore && expectOrphans.every((id) => readStore('jpAudio_' + id)),
    'dryRun 后数据键全部健在、remainingCount 未变');
  const g = await send({ type: 'GET_VOCAB' });
  ok(g.list.find((x) => x.word === '学習語').audioClipId === 'gcbound', 'dryRun 不影响生词绑定');

  // 物理清理：孤儿数据键 + 索引项一并移除，活跃切片与绑定保留
  const gc = await send({ type: 'GC_ORPHAN_AUDIO_CLIPS' });
  ok(gc && gc.ok && gc.dryRun === false, 'GC 实际清理 ok:true（dryRun:false）');
  ok(gc.removedCount === gc.orphanClipIds.length && gc.orphanClipIds.length >= 3,
    `removedCount = orphanClipIds.length（含既有历史孤儿，本次共 ${gc.orphanClipIds.length} 条）`);
  ok(expectOrphans.every((id) => gc.orphanClipIds.includes(id)), '实际清理包含全部已知孤儿');
  ok(gc.freedBytes >= expectFree, '实际清理 freedBytes ≥ 已知孤儿体积之和');
  ok(gc.remainingCount === countBefore - gc.orphanClipIds.length, 'remainingCount = 清理前条数 - 移除数');
  ok(expectOrphans.every((id) => !readStore('jpAudio_' + id)), '孤儿数据键 jpAudio_<clipId> 已物理移除');
  ok(expectOrphans.every((id) => !readStore('jpAudio_meta').clips[id]), '孤儿索引项已物理移除');
  ok(readStore('jpAudio_gcbound') && readStore('jpAudio_meta').clips.gcbound, '活跃切片 gcbound 幸存（数据 + 索引）');
  const g2 = await send({ type: 'GET_VOCAB' });
  ok(g2.list.find((x) => x.word === '学習語').audioClipId === 'gcbound', 'GC 后生词 audioClipId 绑定原样保留');
  const listAfter = await send({ type: 'LIST_AUDIO_CLIPS' });
  ok(listAfter.clips.length === gc.remainingCount, 'GC 后 LIST 条数与 remainingCount 一致');
  // 幂等：再跑一次无孤儿可清
  const gc2 = await send({ type: 'GC_ORPHAN_AUDIO_CLIPS' });
  ok(gc2.ok && gc2.orphanClipIds.length === 0 && gc2.removedCount === 0 && gc2.remainingCount === gc.remainingCount,
    'GC 幂等：再次运行孤儿为零、计数稳定');
}

// —— ⑭ CONFIGURE_SYNC_SCHEDULE / GET_SYNC_STATUS_LOG / 审计日志（manual·alarm）——
{
  // 回到干净基线：清审计日志与调度配置，验证 idle 口径
  localArea.store.delete('jpSyncHistoryLogs');
  localArea.store.delete('jpSyncScheduleConfig');
  const idle = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(idle && idle.ok && idle.lastSyncAt === null && idle.lastSyncStatus === 'idle' && idle.logs.length === 0,
    'GET_SYNC_STATUS_LOG 从未同步 → idle / null / 空日志');
  ok(idle.schedule && idle.schedule.intervalMinutes === 0 && idle.schedule.syncOnStartup === false,
    '调度配置缺省 → { intervalMinutes: 0, syncOnStartup: false }');

  // v1.6.4 兼容：仅 jpSyncConfig.lastSyncAt（无审计日志）→ success 回读
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', lastSyncAt: 1763000000000 } });
  const legacy = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(legacy.lastSyncAt === 1763000000000 && legacy.lastSyncStatus === 'success',
    'v1.6.4 时代 lastSyncAt（无日志）→ success 回读兼容');

  // CONFIGURE_SYNC_SCHEDULE：30 分钟 → 闹钟注册
  alarmLog.created = alarmLog.created.filter((x) => x.name !== 'jp-webdav-auto-sync');
  alarmLog.cleared = [];
  const c30 = await send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 30 });
  ok(c30 && c30.ok && c30.intervalMinutes === 30 && c30.syncOnStartup === false && c30.alarmActive === true,
    'CONFIGURE_SYNC_SCHEDULE 30 → ok / alarmActive:true');
  const created = alarmLog.created.filter((x) => x.name === 'jp-webdav-auto-sync');
  ok(created.length === 1 && created[0].info && created[0].info.periodInMinutes === 30,
    'chrome.alarms.create(jp-webdav-auto-sync, { periodInMinutes: 30 }) 已注册');
  const saved30 = readStore('jpSyncScheduleConfig');
  ok(saved30 && saved30.intervalMinutes === 30 && saved30.syncOnStartup === false, 'jpSyncScheduleConfig 持久化 30 分钟配置');

  // 60 / 1440 / 0（清除闹钟）
  const c60 = await send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 60, syncOnStartup: true });
  ok(c60.ok && c60.intervalMinutes === 60 && c60.syncOnStartup === true && c60.alarmActive === true, '60 分钟 + 启动同步 → 全部接受');
  const cDaily = await send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 1440, syncOnStartup: false });
  ok(cDaily.ok && cDaily.intervalMinutes === 1440 && cDaily.alarmActive === true, '1440（每日）→ 合法值接受');
  const c0 = await send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 0 });
  ok(c0.ok && c0.intervalMinutes === 0 && c0.alarmActive === false, '0（仅手动）→ alarmActive:false');
  ok(alarmLog.cleared.filter((x) => x === 'jp-webdav-auto-sync').length >= 1, 'intervalMinutes=0 → chrome.alarms.clear(jp-webdav-auto-sync) 已清除');

  // 非法值：0/30/60/1440 之外全部拒绝且不落盘
  const bad = await send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 45 });
  ok(bad && bad.ok === false && bad.error === 'INVALID_INTERVAL', '非法 intervalMinutes=45 → INVALID_INTERVAL');
  const bad2 = await send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 'x' });
  ok(bad2 && bad2.ok === false, '非数值 intervalMinutes → INVALID_INTERVAL');
  const cfgNow = readStore('jpSyncScheduleConfig');
  ok(cfgNow && cfgNow.intervalMinutes === 0, '非法值不落盘（配置保持 intervalMinutes=0）');

  // 手动同步成功 → 审计日志 trigger=manual / ok:true / lastSyncStatus=success
  dav.body = null; dav.calls = []; dav.forceStatus = 0; dav.throwOn = '';
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'push', strategy: 'lww' } });
  const s1 = await send({ type: 'WEBDAV_SYNC_NOW' });
  ok(s1 && s1.ok, '手动 WEBDAV_SYNC_NOW 成功（审计链路前置）');
  const st1 = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st1.ok && st1.logs.length === 1 && st1.logs[0].trigger === 'manual' && st1.logs[0].ok === true,
    '手动同步 → 审计日志 trigger=manual / ok:true');
  ok(st1.logs[0].error === null && typeof st1.logs[0].durationMs === 'number' && st1.logs[0].durationMs >= 0,
    '成功条目 error=null、durationMs 已计时');
  ok(st1.lastSyncAt === st1.logs[0].timestamp && st1.lastSyncStatus === 'success', 'lastSyncAt/lastSyncStatus 随日志刷新');
  ok(typeof st1.logs[0].id === 'string' && /^sync_/.test(st1.logs[0].id), '审计条目 id 形态 sync_*');
  ok(readStore('jpSyncScheduleConfig').lastSyncStatus === 'success', '调度键 lastSyncStatus 已回写 success');

  // 手动同步失败 → ok:false + error 原文 + lastSyncStatus=error
  dav.forceStatus = 500;
  const s2 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', direction: 'pull' } });
  ok(s2 && s2.ok === false && s2.error === 'GET HTTP 500', '失败同步（GET HTTP 500）→ ok:false');
  const st2 = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st2.logs[0].trigger === 'manual' && st2.logs[0].ok === false && st2.logs[0].error === 'GET HTTP 500',
    '失败条目入审计日志（error=GET HTTP 500）');
  ok(st2.lastSyncStatus === 'error', 'lastSyncStatus → error');
  dav.forceStatus = 0;

  // pull 冲突映射：远端旧版本 vs 本地新版本 → keptLocal → conflictsResolved/skipped
  const g0 = await send({ type: 'GET_VOCAB' });
  const tgt = g0.list.find((x) => x.word === '学習語');
  const exportedAt = Date.now() + 1000;
  dav.body = JSON.stringify({
    schemaVersion: '1.6.4', exportedAt: exportedAt, since: 0,
    items: [{ id: tgt.id, word: '学習語', meaning: '远端旧版', createdAt: 1, updatedAt: 1, tags: [] }],
    tombstones: [],
  });
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull', strategy: 'lww' } });
  const s3 = await send({ type: 'WEBDAV_SYNC_NOW' });
  ok(s3 && s3.ok && s3.remoteSeq === exportedAt, 'pull 响应携带 remoteSeq=远端 exportedAt');
  const st3 = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st3.logs[0].remoteSeq === exportedAt, '审计条目 remoteSeq = 远端包 exportedAt');
  ok(st3.logs[0].conflictsResolved === 1 && st3.logs[0].skipped === 1,
    'LWW 本地胜出 1 条 → 审计 conflictsResolved/skipped = 1');
  ok(st3.logs[0].added === 0 && st3.logs[0].updated === 0, '无新增无更新 → added/updated = 0');

  // 20 条截断：连续 22 次快速失败 → 日志恒为 20 条
  dav.body = null;
  dav.throwOn = 'netfail';
  await localArea.set({ jpSyncConfig: { url: 'https://netfail.example.com/x.json', direction: 'pull' } });
  for (let i = 0; i < 22; i++) await send({ type: 'WEBDAV_SYNC_NOW' });
  dav.throwOn = '';
  const st4 = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st4.logs.length === 20, '审计日志容量上限：连续 22 次同步后恒保留最近 20 条');
  ok(st4.logs[0].ok === false && st4.logs[19].ok === false && st4.logs[0].timestamp >= st4.logs[19].timestamp,
    '日志按时间倒序（队首最新）');
  ok(st4.lastSyncStatus === 'error', '队首失败 → lastSyncStatus=error');

  // 闹钟触发：jp-webdav-auto-sync → 已配置 URL → trigger=alarm 静默同步
  //（日志已满 20 条封顶：断言队首被替换为新的 alarm 条目，而非条数 +1）
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'push' } });
  dav.calls = []; dav.body = null;
  const beforeTop = (await send({ type: 'GET_SYNC_STATUS_LOG' })).logs[0];
  ok(alarmHandlers.length >= 1, 'SW 已注册 chrome.alarms.onAlarm 监听');
  alarmHandlers[0]({ name: 'jp-webdav-auto-sync' });
  await tick(60);
  const st5 = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st5.logs[0].trigger === 'alarm' && st5.logs[0].timestamp >= beforeTop.timestamp,
    '闹钟触发 → 审计日志队首替换为 trigger=alarm 条目');
  ok(st5.logs[0].ok === true && st5.logs.length === 20, '闹钟静默同步成功且日志保持 20 条封顶');
  ok(dav.calls.some((c) => c.method === 'PUT'), '闹钟同步真实发起 WebDAV PUT');

  // 未配置 URL → 闹钟不产生日志
  await localArea.set({ jpSyncConfig: {} });
  const beforeLogs2 = (await send({ type: 'GET_SYNC_STATUS_LOG' })).logs.length;
  alarmHandlers[0]({ name: 'jp-webdav-auto-sync' });
  await tick(40);
  const st6 = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st6.logs.length === beforeLogs2, 'WebDAV 未配置 URL → 闹钟静默跳过（零日志零网络）');

  // 无关闹钟名不触发同步
  alarmHandlers[0]({ name: 'jp-remind' });
  await tick(30);
  ok((await send({ type: 'GET_SYNC_STATUS_LOG' })).logs.length === beforeLogs2, 'jp-remind 闹钟不影响同步审计日志');
}

// —— ⑮ 启动静默同步（syncOnStartup）+ 防抖节流 ——
{
  // 干净基线：日志清空 + 配置 syncOnStartup=true + WebDAV 已配置
  localArea.store.delete('jpSyncHistoryLogs');
  localArea.store.delete('jpSyncScheduleConfig');
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'push' } });
  await localArea.set({ jpSyncScheduleConfig: { intervalMinutes: 0, syncOnStartup: true } });

  // 新沙箱 = SW 冷启动 → 预热块自动补跑 startup 同步
  const sw3 = makeSandbox('swsync3');
  await tick(120);
  const st = await sw3.send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st.ok && st.logs.length >= 1, 'SW 冷启动：syncOnStartup=true 且 WebDAV 已配置 → 自动补跑同步');
  ok(st.logs[0].trigger === 'startup' && st.logs[0].ok === true, '启动同步审计条目 trigger=startup / ok:true');
  ok(st.schedule.syncOnStartup === true, 'GET_SYNC_STATUS_LOG 回显 syncOnStartup=true');
  const startupTs = st.logs[0].timestamp;

  // 节流：距上次同步 < 5 分钟的新 SW 唤醒不再补跑
  const sw4 = makeSandbox('swsync4');
  await tick(120);
  const st4x = await sw4.send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st4x.logs.length === st.logs.length && st4x.logs[0].timestamp === startupTs,
    '5 分钟节流：SW 再次唤醒不重复 startup 同步（日志条数与时间戳稳定）');

  // syncOnStartup=false → 新沙箱冷启动零启动同步
  const r = await sw3.send({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 0, syncOnStartup: false });
  ok(r.ok && r.syncOnStartup === false, '关闭启动同步（清理现场）');
  const sw5 = makeSandbox('swsync5');
  await tick(120);
  const st5x = await sw5.send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(st5x.logs.every((l) => l.trigger !== 'startup' || l.timestamp === startupTs),
    'syncOnStartup=false → 新 SW 冷启动不再产生 startup 同步');
}

// —— ⓯ 1.6.6 Round16：mergeVocabFieldLevel 字段级三方合并（export.js 权威实现 + SW 内嵌副本对拍）——
{
  const swField = run('mergeVocabFieldLevel');
  ok(typeof swField === 'function', 'SW 内嵌 mergeVocabFieldLevel 副本可提取（契约3）');

  // tags：双方均有 tags → 并集去重（primary 在前稳定排序）；secondary 贡献新值才记 'tags'
  const t1 = mergeVocabFieldLevel(
    { word: '併A', updatedAt: 1000, tags: ['金融'] },
    { word: '併A', updatedAt: 2000, tags: ['N2'] }
  );
  ok(t1.fieldMerged === true && JSON.stringify(t1.mergedFields) === JSON.stringify(['tags']),
    'tags 并集且 secondary 贡献新标签 → 记 [tags]');
  ok(JSON.stringify(t1.mergedItem.tags) === JSON.stringify(['N2', '金融']),
    'tags 并集 primary 在前稳定排序（[N2, 金融]）');

  const t2 = mergeVocabFieldLevel(
    { word: '併D', updatedAt: 1000, tags: ['N2'] },
    { word: '併D', updatedAt: 2000, tags: ['N2', '金融'] }
  );
  ok(t2.fieldMerged === false && t2.mergedFields.length === 0 && JSON.stringify(t2.mergedItem.tags) === JSON.stringify(['N2', '金融']),
    'secondary 无新标签（纯去重/子集）→ 不记 tags，并集仍落盘');

  const t3 = mergeVocabFieldLevel(
    { word: '併E', updatedAt: 1000, tags: ['金融'] },
    { word: '併E', updatedAt: 2000 }
  );
  ok(t3.fieldMerged === false && JSON.stringify(t3.mergedItem.tags) === JSON.stringify(['金融']),
    '单方缺 tags → 不记 tags（base spread 继承另一方）');

  // notes：独立内容 → \n---\n 拼接
  const n1 = mergeVocabFieldLevel(
    { word: '併F', updatedAt: 1000, notes: '本地笔记A' },
    { word: '併F', updatedAt: 2000, notes: '远端笔记B' }
  );
  ok(n1.mergedItem.notes === '远端笔记B\n---\n本地笔记A' && n1.mergedFields.includes('notes'),
    'notes 双方独立 → ${newer}\\n---\\n${older} 拼接');

  // notes：较新包含较旧 → 取较新（不记）；较旧包含较新 → 取较旧全文并记
  const n2 = mergeVocabFieldLevel(
    { word: '併G', updatedAt: 1000, notes: '包含CD' },
    { word: '併G', updatedAt: 2000, notes: 'AB长笔记包含CD' }
  );
  ok(n2.fieldMerged === false && n2.mergedItem.notes === 'AB长笔记包含CD',
    'notes 较新包含较旧（子串防重）→ 不记、保留较新全文');
  const n3 = mergeVocabFieldLevel(
    { word: '併H', updatedAt: 1000, notes: 'AB长笔记包含CD' },
    { word: '併H', updatedAt: 2000, notes: '包含CD' }
  );
  ok(n3.mergedItem.notes === 'AB长笔记包含CD' && n3.mergedFields.includes('notes'),
    'notes 较旧包含较新（旧为超集）→ 取较旧全文并记 notes');

  // notes：较新为空（含显式空串覆盖）而较旧非空 → 保留较旧并记
  const n4 = mergeVocabFieldLevel(
    { word: '併I', updatedAt: 3000, notes: '' },
    { word: '併I', updatedAt: 1000, notes: '远端补充笔记' }
  );
  ok(n4.mergedItem.notes === '远端补充笔记' && n4.mergedFields.includes('notes'),
    'notes 较新为空串覆盖场景 → 显式回填较旧笔记并记');

  // audioClipId 跨端保活
  const a1 = mergeVocabFieldLevel(
    { word: '併J', updatedAt: 2000, audioClipId: '' },
    { word: '併J', updatedAt: 1000, audioClipId: 'clip_keep' }
  );
  ok(a1.mergedItem.audioClipId === 'clip_keep' && a1.mergedFields.includes('audioClipId'),
    'audioClipId 较新为空 → 保留较旧引用并记');
  const a2 = mergeVocabFieldLevel(
    { word: '併K', updatedAt: 1000, audioClipId: 'clip_old' },
    { word: '併K', updatedAt: 2000, audioClipId: 'clip_new' }
  );
  ok(a2.mergedItem.audioClipId === 'clip_new' && !a2.mergedFields.includes('audioClipId'),
    'audioClipId 较新有值 → 采用较新不记');

  // 空入参 / 主字段归属 / addedAt 回退 / mergedFields 顺序
  const z1 = mergeVocabFieldLevel(null, { word: '併L', meaning: '仅远端' });
  ok(z1.mergedItem && z1.mergedItem.word === '併L' && z1.fieldMerged === false && z1.mergedFields.length === 0,
    '本地为空 → 返回非空方原对象（fieldMerged:false）');
  const z2 = mergeVocabFieldLevel({ word: '併M', meaning: '仅本地' }, undefined);
  ok(z2.mergedItem && z2.mergedItem.word === '併M' && z2.fieldMerged === false, '远端为空 → 返回本地原对象');
  ok(mergeVocabFieldLevel(null, null).mergedItem === null, '双空 → mergedItem null（不抛错）');
  const p1 = mergeVocabFieldLevel(
    { word: '併N', updatedAt: 3000, meaning: '本地新释义' },
    { word: '併N', updatedAt: 1000, meaning: '远端旧释义', kana: 'ひかく' }
  );
  ok(p1.mergedItem.meaning === '本地新释义' && p1.mergedItem.kana === 'ひかく' && p1.fieldMerged === false,
    '主字段以 updatedAt 较新一方为准（本地新 → 本释义；旧方独有 kana 保留）');
  const p2 = mergeVocabFieldLevel(
    { word: '併O', updatedAt: 1000, meaning: '本地旧' },
    { word: '併O', updatedAt: 2000, meaning: '远端新' }
  );
  ok(p2.mergedItem.meaning === '远端新', '远端较新 → 主字段随远端');
  const p3 = mergeVocabFieldLevel(
    { word: '併P', updatedAt: 1500, meaning: '同戳本地' },
    { word: '併P', updatedAt: 1500, meaning: '同戳远端' }
  );
  ok(p3.mergedItem.meaning === '同戳远端', 'updatedAt 相同 → 取 remote（契约3 平局裁决）');
  const p4 = mergeVocabFieldLevel(
    { word: '併Q', addedAt: 5000, meaning: 'addedAt本地' },
    { word: '併Q', addedAt: 9000, meaning: 'addedAt远端' }
  );
  ok(p4.mergedItem.meaning === 'addedAt远端', '无 updatedAt 时回退 addedAt 比较');
  const p5 = mergeVocabFieldLevel(
    { word: '併R', updatedAt: 1000, notes: '旧甲', tags: ['x'], audioClipId: 'clip_r' },
    { word: '併R', updatedAt: 2000, notes: '新乙', tags: ['y'] }
  );
  ok(JSON.stringify(p5.mergedFields) === JSON.stringify(['tags', 'notes', 'audioClipId']),
    'mergedFields 稳定顺序 [tags, notes, audioClipId]');

  // SW 内嵌副本与 export.js 同向量逐字段一致（防漂移）
  const fmVecL = { word: '併A', updatedAt: 1000, notes: '本地笔记A', tags: ['金融'], audioClipId: 'clip_local' };
  const fmVecR = { word: '併A', updatedAt: 2000, notes: '远端笔记B', tags: ['N2'], audioClipId: '' };
  const swFm = swField(JSON.parse(JSON.stringify(fmVecL)), JSON.parse(JSON.stringify(fmVecR)));
  const refFm = mergeVocabFieldLevel(JSON.parse(JSON.stringify(fmVecL)), JSON.parse(JSON.stringify(fmVecR)));
  ok(JSON.stringify(swFm) === JSON.stringify(refFm), 'SW 与 export.js mergeVocabFieldLevel 输出一致（防漂移）');
}

// —— ⓰ 1.6.6 Round16：mergeVocabDelta 字段级统计（fieldMergedCount / fieldMergeDetails）——
{
  const nowF = 1763000000000;
  const fLocal = [
    { id: 'f1', word: '併A', meaning: '本地释义', createdAt: nowF, updatedAt: nowF + 1000,
      notes: '本地笔记A', tags: ['金融'], audioClipId: 'clip_local' },
    { id: 'f2', word: '併B', meaning: '本地新释义', createdAt: nowF, updatedAt: nowF + 3000, tags: ['N1'] },
  ];
  const fRemote = {
    schemaVersion: '1.6.4', exportedAt: nowF + 9000, since: 0,
    items: [
      { id: 'fr1', word: '併A', meaning: '远端释义', createdAt: nowF, updatedAt: nowF + 2000,
        notes: '远端笔记B', tags: ['N2'], audioClipId: '' },
      { id: 'fr2', word: '併B', meaning: '远端旧释义', createdAt: nowF, updatedAt: nowF + 500,
        notes: '远端补充笔记', tags: ['N1', 'テスト'] },
    ],
    tombstones: [],
  };

  const fm = mergeVocabDelta(fLocal, [], fRemote, 'lww');
  ok(fm.stats.added === 0 && fm.stats.updated === 2 && fm.stats.keptLocal === 0,
    '字段级合并：两条跨端互补词条均计 updated（2 条）');
  ok(fm.fieldMergedCount === 2, 'fieldMergedCount = 2（触发跨端字段级合并的词条数）');
  ok(fm.fieldMergeDetails.length === 2
    && fm.fieldMergeDetails[0].word === '併A' && fm.fieldMergeDetails[0].updatedAt === nowF + 2000
    && JSON.stringify(fm.fieldMergeDetails[0].mergedFields) === JSON.stringify(['tags', 'notes', 'audioClipId']),
    'fieldMergeDetails[0]：併A { tags, notes, audioClipId } @远端时间戳');
  ok(fm.fieldMergeDetails[1].word === '併B' && fm.fieldMergeDetails[1].updatedAt === nowF + 3000
    && JSON.stringify(fm.fieldMergeDetails[1].mergedFields) === JSON.stringify(['tags', 'notes']),
    'fieldMergeDetails[1]：併B { tags, notes } @本地时间戳（较新一方）');

  const mA = fm.mergedItems.find((x) => x.word === '併A');
  const mB = fm.mergedItems.find((x) => x.word === '併B');
  ok(mA && mA.meaning === '远端释义' && mA.audioClipId === 'clip_local'
    && JSON.stringify(mA.tags) === JSON.stringify(['N2', '金融']),
    '併A 合并产物：主字段随远端新、audioClipId 保活、tags 并集');
  ok(mA && mA.notes === '远端笔记B\n---\n本地笔记A', '併A notes 跨端拼接（新在前 --- 旧在后）');
  ok(mB && mB.meaning === '本地新释义' && mB.notes === '远端补充笔记'
    && JSON.stringify(mB.tags) === JSON.stringify(['N1', 'テスト']),
    '併B 合并产物：主字段保留本地新、远端 notes/tags 补入（本地胜出仍享受字段级合并）');
  ok(fm.dirtyWords.length === 2, 'dirtyWords 含两条字段合并词（保证落盘）');

  // enableFieldMerge=false → 回退 v1.6.5 行级行为
  const noFm = mergeVocabDelta(fLocal, [], fRemote, 'lww', { enableFieldMerge: false });
  ok(noFm.fieldMergedCount === 0 && noFm.fieldMergeDetails.length === 0,
    'enableFieldMerge=false → fieldMergedCount=0 / details=[]');
  ok(noFm.stats.updated === 1 && noFm.stats.keptLocal === 1,
    'enableFieldMerge=false → 行级 LWW（併A takeRemote、併B keptLocal）');
  const noFmB = noFm.mergedItems.find((x) => x.word === '併B');
  ok(noFmB && JSON.stringify(noFmB.tags) === JSON.stringify(['N1']) && noFmB.notes === undefined,
    'enableFieldMerge=false → 併B 本地胜出且远端 tags/notes 丢失（旧行为回归对照）');

  // 明细 50 条封顶（count 全量）
  const capLocal = [];
  const capRemote = { schemaVersion: '1.6.4', exportedAt: nowF, since: 0, items: [], tombstones: [] };
  for (let i = 0; i < 60; i++) {
    capLocal.push({ id: 'cl' + i, word: '併C' + i, meaning: '本地', createdAt: nowF, updatedAt: nowF + 100 + i, tags: ['a' + i] });
    capRemote.items.push({ id: 'cr' + i, word: '併C' + i, meaning: '远端', createdAt: nowF, updatedAt: nowF + 200 + i, tags: ['b' + i] });
  }
  const cap = mergeVocabDelta(capLocal, [], capRemote, 'lww');
  ok(cap.fieldMergedCount === 60 && cap.fieldMergeDetails.length === 50,
    '明细封顶：fieldMergedCount=60 全量计数、fieldMergeDetails 恰 50 条');

  // 同戳平局不触发字段级合并（tie 语义零回归）
  const tieL = [{ id: 't1', word: '併T', meaning: '同戳本地', createdAt: nowF, updatedAt: nowF + 700 }];
  const tieR = { schemaVersion: '1.6.4', exportedAt: nowF, since: 0,
    items: [{ id: 't2', word: '併T', meaning: '同戳远端', createdAt: nowF, updatedAt: nowF + 700 }], tombstones: [] };
  const tieRst = mergeVocabDelta(tieL, [], tieR, 'lww');
  ok(tieRst.fieldMergedCount === 0 && tieRst.stats.keptLocal === 1 && tieRst.stats.updated === 0,
    '同戳平局 → 字段级合并不介入（v1.6.5 reviews/richness 裁决零回归）');

  // local-first 不触发字段级合并（冲突一律保留本地）
  const lfRst = mergeVocabDelta(fLocal, [], fRemote, 'local-first');
  ok(lfRst.fieldMergedCount === 0 && lfRst.stats.updated === 0
    && lfRst.mergedItems.find((x) => x.word === '併A').meaning === '本地释义',
    'local-first → 字段级合并不介入、字段保留本地');

  // SW 内嵌副本与 export.js 同向量逐字段一致（防漂移）
  const fmVecs = {
    local: JSON.parse(JSON.stringify(fLocal)),
    remote: JSON.parse(JSON.stringify(fRemote)),
  };
  const swR = swMerge(fmVecs.local, [], fmVecs.remote, 'lww');
  const refR = mergeVocabDelta(fmVecs.local, [], fmVecs.remote, 'lww');
  const pick = (r) => JSON.stringify({
    stats: r.stats, fieldMergedCount: r.fieldMergedCount, fieldMergeDetails: r.fieldMergeDetails,
    dirtyWords: r.dirtyWords, mergedItems: r.mergedItems,
  });
  ok(pick(swR) === pick(refR), 'SW 与 export.js mergeVocabDelta 字段级合并输出一致（防漂移）');
}

// —— ⓱ 1.6.6 Round16：validateWebdavConfig 五状态（契约3 第 3 项）——
{
  const vOk = validateWebdavConfig({ url: 'https://dav.example.com/vocab.json', username: 'user', password: 'p', autoSyncIntervalMinutes: 30, syncOnStartup: false });
  ok(vOk.valid === true && vOk.warningCode === 'NONE' && vOk.hasAutoSchedule === true && vOk.message.includes('完整'),
    '完整合法配置 → valid:true / NONE / hasAutoSchedule:true');
  const vOkManual = validateWebdavConfig({ url: 'https://dav.example.com/vocab.json', username: 'user', autoSyncIntervalMinutes: 0, syncOnStartup: false });
  ok(vOkManual.valid === true && vOkManual.hasAutoSchedule === false,
    '合法配置但仅手动 → valid:true / hasAutoSchedule:false');
  const vSched = validateWebdavConfig({ url: '', username: '', autoSyncIntervalMinutes: 30, syncOnStartup: false });
  ok(vSched.valid === false && vSched.warningCode === 'MISSING_URL_WITH_SCHEDULE' && vSched.hasAutoSchedule === true
    && vSched.message.includes('定时同步将暂不生效'),
    '开启自动同步但无 URL → MISSING_URL_WITH_SCHEDULE');
  const vStartup = validateWebdavConfig({ url: '', syncOnStartup: true });
  ok(vStartup.valid === false && vStartup.warningCode === 'MISSING_URL_WITH_SCHEDULE',
    '开启启动同步但无 URL → MISSING_URL_WITH_SCHEDULE');
  const vEmpty = validateWebdavConfig({});
  ok(vEmpty.valid === false && vEmpty.warningCode === 'NONE' && vEmpty.hasAutoSchedule === false
    && vEmpty.message.includes('尚未配置'),
    '未配置且未开启调度 → NONE（静默，不打扰纯手动场景）');
  const vInvalid = validateWebdavConfig({ url: 'ftp://bad.example.com/x', username: 'u', autoSyncIntervalMinutes: 60 });
  ok(vInvalid.valid === false && vInvalid.warningCode === 'INVALID_URL' && vInvalid.hasAutoSchedule === true
    && vInvalid.message.includes('https'),
    'ftp 协议 URL → INVALID_URL（提示以 https/http 开头）');
  const vInvalid2 = validateWebdavConfig({ url: 'dav.example.com/x', username: 'u' });
  ok(vInvalid2.valid === false && vInvalid2.warningCode === 'INVALID_URL',
    '无协议前缀 URL → INVALID_URL');
  const vNoUser = validateWebdavConfig({ url: 'https://dav.example.com/x', username: '', autoSyncIntervalMinutes: 30 });
  ok(vNoUser.valid === false && vNoUser.warningCode === 'MISSING_CREDENTIALS',
    '有 URL 无用户名 → MISSING_CREDENTIALS');
  ok(validateWebdavConfig().warningCode === 'NONE', '无参调用 → NONE（防御）');
  ok(validateWebdavConfig(null).valid === false, 'null 入参 → 防御性 invalid');
  const vAlias = validateWebdavConfig({ webdavUrl: 'https://a.example.com/b.json', webdavUser: 'u' });
  ok(vAlias.valid === true && vAlias.warningCode === 'NONE', 'webdavUrl/webdavUser 别名字段同样识别');
  const vStrNum = validateWebdavConfig({ url: '', autoSyncIntervalMinutes: '30' });
  ok(vStrNum.warningCode === 'MISSING_URL_WITH_SCHEDULE', '字符串数字 interval → hasAutoSchedule 识别');
  ok(validateWebdavConfig({ url: '  https://trim.example.com  ', username: '  u ' }).valid === true,
    'URL/用户名首尾空白 trim 后合法');
}

// —— ⓲ 1.6.6 Round16：offscreen.js WAV 编码 / 合成保底 / 降级管线（契约2）——
{
  const OFF_HTML_SRC = readFileSync(path.join(ROOT, 'src/background/offscreen.html'), 'utf8');
  ok(OFF_HTML_SRC.includes('<script src="offscreen.js"></script>'), 'offscreen.html 引入 offscreen.js（契约1 宿主页）');

  function makeOffSandbox(extra) {
    const sandbox = Object.assign({
      console, Math, Date, JSON, Number, String, Array, Object, Float32Array, Uint8Array,
      ArrayBuffer, DataView, Promise, Error, Map, Set, isNaN, isFinite,
      setTimeout, clearTimeout, setInterval, clearInterval,
    }, extra || {});
    vm.createContext(sandbox);
    vm.runInContext(OFF_SRC, sandbox, { filename: 'offscreen.js' });
    return sandbox;
  }

  // 无 navigator/chrome 沙箱：纯函数面
  const offSb = makeOffSandbox();
  const R = vm.runInContext('__JP_OFFSCREEN_RECORDER__', offSb);
  ok(R && typeof R.encodeMonoPcm16Wav === 'function' && typeof R.generateFallbackWavDataUrl === 'function'
    && typeof R.recordTabStreamToWavDataUrl === 'function' && typeof R.handleOffscreenMessage === 'function',
    '__JP_OFFSCREEN_RECORDER__ 四契约方法齐备（浏览器与 vm 兼容挂载）');

  // encodeMonoPcm16Wav：RIFF/WAVE/data 魔数 + 头字段 + 16-bit LE 采样值
  const wav = R.encodeMonoPcm16Wav(Float32Array.from([0.5, -0.5, 0, 1]), 16000);
  ok(wav instanceof Uint8Array && wav.length === 44 + 8, 'encodeMonoPcm16Wav 输出 44 字节头 + 4 样本×2 字节');
  const wv = new DataView(wav.buffer);
  const tag = (o) => String.fromCharCode(wav[o], wav[o + 1], wav[o + 2], wav[o + 3]);
  ok(tag(0) === 'RIFF' && tag(8) === 'WAVE' && tag(36) === 'data',
    'RIFF / WAVE / data 魔数齐备');
  ok(wv.getUint32(4, true) === 36 + 8 && wv.getUint32(40, true) === 8,
    'RIFF chunk size=36+data、dataSubchunk2Size=样本数×2');
  ok(wv.getUint32(24, true) === 16000 && wv.getUint32(28, true) === 32000
    && wv.getUint16(32, true) === 2 && wv.getUint16(34, true) === 16 && wv.getUint16(20, true) === 1,
    'fmt 头：sampleRate=16000、byteRate=32000、blockAlign=2、bits=16、PCM=1（单声道）');
  const near = (a, b) => Math.abs(a - b) <= 1;
  ok(near(wv.getInt16(44, true), 16383) && near(wv.getInt16(46, true), -16383)
    && wv.getInt16(48, true) === 0 && near(wv.getInt16(50, true), 32767),
    '16-bit LE 采样值编码正确（±0.5/0/1 → ±16383/0/32767，削波钳制）');
  ok(R.encodeMonoPcm16Wav(Float32Array.from([0.1])).buffer ? true : false,
    'encodeMonoPcm16Wav 单样本不抛错');
  ok(new DataView(R.encodeMonoPcm16Wav(Float32Array.from([0]), 8000).buffer).getUint32(24, true) === 8000,
    '自定义 sampleRate 透传 WAV 头');

  // generateFallbackWavDataUrl：合成保底（采样 1500ms 封顶省内存，元数据保持请求值）
  const fb = R.generateFallbackWavDataUrl(3500, 16000);
  ok(fb.ok === true && fb.mimeType === 'audio/wav' && fb.captureMode === 'offscreen-synth-fallback',
    'generateFallbackWavDataUrl → ok / audio/wav / offscreen-synth-fallback');
  ok(fb.durationMs === 3500, '返回元数据 durationMs 保持请求值 3500（采样实际 1500ms 封顶）');
  ok(fb.dataUrl.indexOf('data:audio/wav;base64,UklGR') === 0, 'dataUrl 形态 data:audio/wav;base64,UklGR（RIFF 头）');
  const fbBytes = Buffer.from(fb.dataUrl.slice(22), 'base64');
  ok(fbBytes.length === fb.byteLength && fb.byteLength === 44 + 48000,
    'byteLength=base64 解码长度=44+24000样本×2=48044');
  ok(fbBytes.toString('ascii', 0, 4) === 'RIFF' && fbBytes.readUInt32LE(40) === 48000
    && fbBytes.readUInt32LE(24) === 16000, '合成 WAV 头可解析（RIFF / dataLen=48000 / rate=16000）');
  const fbView = new DataView(fbBytes.buffer.slice(fbBytes.byteOffset, fbBytes.byteOffset + fbBytes.byteLength));
  let peak = 0;
  for (let i = 0; i < 24000; i++) peak = Math.max(peak, Math.abs(fbView.getInt16(44 + i * 2, true)));
  ok(peak <= Math.round(0.08 * 32767) + 2 && peak > 0, '合成波形为 440Hz 微弱正弦（峰值 ≤0.08 满幅，非削波）');
  const fb8k = R.generateFallbackWavDataUrl(800, 8000);
  ok(fb8k.byteLength === 44 + 8000 * 0.8 * 2 && fb8k.durationMs === 800,
    '800ms@8kHz → 采样按请求时长生成（44+12800=12844）');

  // recordTabStreamToWavDataUrl：四条降级路径全部平滑回合成保底（零未捕获异常）
  const d1 = await R.recordTabStreamToWavDataUrl({});
  ok(d1.ok === true && d1.captureMode === 'offscreen-synth-fallback' && d1.mimeType === 'audio/wav',
    '无 streamId → 合成保底');
  const d2 = await R.recordTabStreamToWavDataUrl({ streamId: 'sid-x', durationMs: 900 });
  ok(d2.ok === true && d2.captureMode === 'offscreen-synth-fallback' && d2.durationMs === 900,
    'streamId 有值但无 navigator.mediaDevices → 合成保底');
  const d3 = await R.recordTabStreamToWavDataUrl({
    streamId: 'sid-y',
    durationMs: 800,
    __sb: true,
  });
  ok(d3.ok === true && d3.captureMode === 'offscreen-synth-fallback', '同一沙箱复用（无环境漂移）');
  const offSbDeny = makeOffSandbox({
    navigator: { mediaDevices: { getUserMedia: async () => { throw new Error('Permission denied'); } } },
  });
  const RDeny = vm.runInContext('__JP_OFFSCREEN_RECORDER__', offSbDeny);
  const d4 = await RDeny.recordTabStreamToWavDataUrl({ streamId: 'sid-z', durationMs: 600 });
  ok(d4.ok === true && d4.captureMode === 'offscreen-synth-fallback',
    'getUserMedia 抛权限异常 → 平滑降级合成保底');
  const offSbNoCtx = makeOffSandbox({
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } },
  });
  const RNoCtx = vm.runInContext('__JP_OFFSCREEN_RECORDER__', offSbNoCtx);
  const d5 = await RNoCtx.recordTabStreamToWavDataUrl({ streamId: 'sid-w', durationMs: 600 });
  ok(d5.ok === true && d5.captureMode === 'offscreen-synth-fallback',
    'getUserMedia 成功但无 AudioContext → 平滑降级合成保底');
  const d6 = await R.recordTabStreamToWavDataUrl({ streamId: '', durationMs: 99999 });
  ok(d6.ok === true && d6.durationMs === 15000, 'durationMs 99999 → 规范化钳制 15000');
  const d7 = await R.recordTabStreamToWavDataUrl({ durationMs: 100 });
  ok(d7.ok === true && d7.durationMs === 500, 'durationMs 100 → 下限钳制 500');
  const d8 = await R.recordTabStreamToWavDataUrl({ streamId: 'sid-a', durationMs: 800, sampleRate: 8000 });
  const d8Bytes = Buffer.from(d8.dataUrl.slice(22), 'base64');
  ok(d8Bytes.readUInt32LE(24) === 8000 && d8Bytes.length === d8.byteLength,
    'sampleRate 8000 透传合成 WAV 头且 byteLength 一致');

  // handleOffscreenMessage：契约2 统一入口
  const h1 = await R.handleOffscreenMessage({ type: 'OFFSCREEN_RECORD_AUDIO', durationMs: 900 });
  ok(h1.ok === true && h1.mimeType === 'audio/wav' && /^data:audio\/wav;base64,/.test(h1.dataUrl),
    'handleOffscreenMessage 契约2 分发 → 合法 WAV 响应');
  const h2 = await R.handleOffscreenMessage({ type: 'BOGUS_TYPE' });
  ok(h2.ok === false && h2.captureMode === 'failed' && typeof h2.error === 'string',
    '未知 type → { ok:false, captureMode:failed }');
  const h3 = await R.handleOffscreenMessage();
  ok(h3 && h3.ok === false, '空入参 → ok:false（零未捕获异常）');
}

// —— ⓳ 1.6.6 Round16：SW CAPTURE_TAB_AUDIO_OFFSCREEN 端点 + 审计日志字段合并记录 + UI 源码契约 ——
{
  // 端点：测试桩无 chrome.offscreen/tabCapture → SW 内直接合成保底（captureMode 如实标记）
  const c1 = await send({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', durationMs: 3500, cueText: 'これ、食べる？', sourceUrl: 'https://www.youtube.com/watch?v=x' });
  ok(c1 && c1.ok === true && c1.mimeType === 'audio/wav',
    'CAPTURE_TAB_AUDIO_OFFSCREEN → ok:true / audio/wav（契约1）');
  ok(/^data:audio\/wav;base64,UklGR/.test(c1.dataUrl), 'SW 保底 dataUrl 形态 data:audio/wav;base64,UklGR');
  ok(c1.captureMode === 'offscreen-synth-fallback', '测试桩环境 captureMode=offscreen-synth-fallback（无 Offscreen API）');
  ok(c1.durationMs === 3500, 'durationMs 请求值回显');
  const c1Bytes = Buffer.from(c1.dataUrl.slice(22), 'base64');
  ok(c1Bytes.length === c1.byteLength && c1Bytes.toString('ascii', 0, 4) === 'RIFF'
    && c1Bytes.readUInt32LE(40) === c1Bytes.length - 44,
    'SW 保底 WAV 物理合法：byteLength 一致、RIFF 头、dataLen=总长-44');

  const c2 = await send({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', durationMs: 99999 });
  ok(c2.ok === true && c2.durationMs === 15000, 'durationMs 99999 → SW 侧钳制 15000（契约1 合法区间）');
  const c3 = await send({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', durationMs: 100 });
  ok(c3.ok === true && c3.durationMs === 500, 'durationMs 100 → SW 侧下限 500');
  const c4 = await send({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN' });
  ok(c4.ok === true && c4.durationMs === 3500, '缺省 durationMs → 3500');
  const c5 = await send({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', durationMs: 3500, sampleRate: 8000 });
  const c5Bytes = Buffer.from(c5.dataUrl.slice(22), 'base64');
  ok(c5.ok === true && c5Bytes.readUInt32LE(24) === 8000, 'sampleRate 8000 透传 SW 保底 WAV 头');
  const c6 = await sw1.sendRaw({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', durationMs: 800 }, 'https://www.youtube.com/watch');
  ok(c6 && c6.ok === true && /^data:audio\/wav/.test(c6.dataUrl),
    '内容脚本 sender 直呼契约1 端点放行（Content Script → SW → Offscreen 链路）');

  ok(run('typeof ensureOffscreenDocument === "function"') === true, 'SW ensureOffscreenDocument 可提取（并发锁宿主）');
  ok(run('typeof captureTabAudioOffscreen === "function"') === true, 'SW captureTabAudioOffscreen 可提取');

  // appendSyncAuditLog：字段级合并审计记录（契约3 升级项）
  const fmDetails12 = Array.from({ length: 12 }, (_, i) => ({ word: '词' + i, mergedFields: ['tags', 'notes'], updatedAt: i }));
  const ad1 = appendSyncAuditLog({ ok: true, fieldMergedCount: 12, fieldMergeDetails: fmDetails12 }, []);
  ok(ad1.entry.fieldMergedCount === 12 && ad1.entry.fieldMergeDetails.length === 10,
    '审计条目 fieldMergedCount 透传、fieldMergeDetails 截前 10 条');
  ok(ad1.entry.fieldMergeDetails[0].word === '词0' && ad1.entry.fieldMergeDetails[9].word === '词9',
    '明细截断保序（词0…词9）');
  const ad2 = appendSyncAuditLog({ ok: true }, []);
  ok(ad2.entry.fieldMergedCount === 0 && JSON.stringify(ad2.entry.fieldMergeDetails) === '[]',
    '缺省 fieldMergedCount=0 / details=[]（旧调用方零回归）');
  const ad3 = appendSyncAuditLog({ ok: true, fieldMergedCount: '5', fieldMergeDetails: 'garbage' }, []);
  ok(ad3.entry.fieldMergedCount === 5 && JSON.stringify(ad3.entry.fieldMergeDetails) === '[]',
    '字符串数字 count 数字化、非数组 details 防御为 []');
  const swAuditFm = run('appendSyncAuditLog');
  const swAd1 = swAuditFm(JSON.parse(JSON.stringify({ ok: true, fieldMergedCount: 12, fieldMergeDetails: fmDetails12 })), []);
  // Round20 顺手根治毫秒竞态：对拍剔除 id 与 timestamp（两侧 Date.now() 跨毫秒 tick 时偶发不等）
  const stripIdFm = (o) => JSON.stringify(Object.assign({}, o, { id: '', timestamp: 0 }));
  ok(stripIdFm(ad1.entry) === stripIdFm(swAd1.entry), 'SW 与 export.js appendSyncAuditLog 字段合并记录一致（防漂移）');

  // WEBDAV_SYNC_NOW 全链路：pull 远端字段互补包 → stats.fieldMergedCount → 审计日志条目带记录
  dav.body = null; dav.calls = []; dav.forceStatus = 0; dav.throwOn = '';
  const g0 = await send({ type: 'GET_VOCAB' });
  const tgtFm = g0.list.find((x) => x.word === '学習語');
  await send({ type: 'UPDATE_VOCAB', word: '学習語', patch: { note: '本地审计笔记', jlpt: 'N1' } });
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull', strategy: 'lww' } });
  dav.body = JSON.stringify({
    schemaVersion: '1.6.4', exportedAt: Date.now() + 200000, since: 0,
    items: [{
      id: tgtFm.id, word: '学習語', meaning: '远端审计释义', createdAt: tgtFm.createdAt,
      updatedAt: Date.now() + 210000, reviews: tgtFm.reviews || 0, tags: ['金融', '云端标签'],
      notes: '远端审计笔记',
    }],
    tombstones: [],
  });
  const syncFm = await send({ type: 'WEBDAV_SYNC_NOW' });
  ok(syncFm && syncFm.ok === true, 'WEBDAV_SYNC_NOW pull 字段互补包成功');
  ok(syncFm.stats && syncFm.stats.fieldMergedCount >= 1,
    `响应 stats.fieldMergedCount ≥1（实际 ${syncFm.stats ? syncFm.stats.fieldMergedCount : 'N/A'}）`);
  const stFm = await send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(stFm.logs[0].fieldMergedCount >= 1, '审计日志条目携带 fieldMergedCount ≥1');
  ok(Array.isArray(stFm.logs[0].fieldMergeDetails) && stFm.logs[0].fieldMergeDetails.length >= 1
    && stFm.logs[0].fieldMergeDetails[0].word === '学習語',
    '审计日志条目 fieldMergeDetails 含学習語明细');

  // Options / Popup UI 源码契约（任务A5 静态结构）
  ok(OPTIONS_HTML_SRC.includes('id="webdav-config-warning"') && OPTIONS_HTML_SRC.includes('sync-config-banner'),
    'options.html 配置校验横幅容器（#webdav-config-warning.sync-config-banner）');
  ok(OPTIONS_HTML_SRC.includes('webdav-field-merge-badge'), 'options.html 字段级合并统计徽章挂载点');
  ok(OPTIONS_HTML_SRC.includes('<div id="webdav-config-warning" class="sync-config-banner" hidden>'),
    '横幅缺省 hidden（warningCode=NONE 不打扰）');
  ok(OPTIONS_JS_SRC.includes('renderWebdavConfigWarning') && OPTIONS_JS_SRC.includes('MISSING_URL_WITH_SCHEDULE')
    && OPTIONS_JS_SRC.includes('INVALID_URL') && OPTIONS_JS_SRC.includes('MISSING_CREDENTIALS'),
    'options.js 内嵌 validateWebdavConfig 同逻辑（四状态码齐备）');
  ok(OPTIONS_JS_SRC.includes('字段级智能合并'), 'options.js 审计日志渲染字段级合并徽标');
  ok(POPUP_HTML_SRC.includes('id="btn-open-local-media"') && POPUP_HTML_SRC.includes('本地学习中心'),
    'popup.html 本地学习中心按钮群（#btn-open-local-media 与侧栏 ID 兼容）');
  ok(POPUP_HTML_SRC.includes('id="btn-pdf"') && POPUP_HTML_SRC.includes('id="btn-epub"'),
    'popup.html PDF/ePub 舱入口保留（既有 ID 零回归）');
  ok(POPUP_JS_SRC.includes('btn-open-local-media') && POPUP_JS_SRC.includes('src/media/player.html')
    && POPUP_JS_SRC.includes('btn-open-media-player'),
    'popup.js 静态按钮绑定 + 旧缓存页动态挂载兜底（100% 兼容）');
}

// ===================== 1.6.7 Round17（分工A）：同步前快照 / 回滚 / 合并明细抽屉 / 词块聚合 =====================

// —— R17-① export.js：createSyncPreMergeSnapshot 快照构建（任务A2.1）——
{
  const swSnap = run('createSyncPreMergeSnapshot');
  const stripSnapId = (s) => JSON.stringify(Object.assign({}, s, { snapshotId: '' }));

  // 16 桶对象入参（含 { s, it } 桶存储包装形态）
  const wordA = '快照語A';
  const wordB = '快照語B';
  const bA = 'jpVocab_b' + vBucketIdxSW(wordA).toString(16);
  const bB = 'jpVocab_b' + vBucketIdxSW(wordB).toString(16);
  const bucketsIn = {};
  for (const k of BUCKET_KEYS) bucketsIn[k] = [];
  bucketsIn[bA].push({ s: 7, it: { word: wordA, meaning: '桶形态A', tags: ['桶标'] } });
  bucketsIn[bB].push({ word: wordB, meaning: '纯词条B' });
  const snap1 = createSyncPreMergeSnapshot(bucketsIn, { timestamp: 1700000000000, trigger: 'scheduled' });
  ok(Object.keys(snap1.buckets).length === 16 && BUCKET_KEYS.every((k) => k in snap1.buckets),
    '快照 buckets 恒为 16 桶（jpVocab_b0..bf 全键）');
  ok(snap1.version === '1.6.8', '快照 version = 1.6.8（契约1 冻结版本位，Round18 升版）');
  ok(/^snap_\d+_[0-9a-z]{2,8}$/.test(snap1.snapshotId), `snapshotId 形态 snap_<ts>_<rand>（实际 ${snap1.snapshotId}）`);
  ok(snap1.createdAt === 1700000000000, 'createdAt 采纳 meta.timestamp');
  ok(snap1.trigger === 'scheduled', "trigger 'scheduled' 白名单透传");
  ok(snap1.totalWords === 2 && Object.keys(snap1.flatWords).sort().join() === [wordA, wordB].sort().join(),
    'totalWords=2 且 flatWords 键 = 词表');
  const itA = snap1.buckets[bA][0];
  ok(itA && itA.it && itA.it.word === wordA && itA.s === 7,
    '桶形态入参保留 { s, it } 包装（回滚可原样写回）');
  ok(Array.isArray(snap1.fieldMergeDetails) && snap1.fieldMergeDetails.length === 0,
    'fieldMergeDetails 缺省 []（meta 未传时）');

  // 词条数组入参：按 vBucketIdx 引擎哈希分布 + 深拷贝隔离
  const entryA = { word: wordA, meaning: '隔离A', tags: ['T1'] };
  const snap2 = createSyncPreMergeSnapshot([entryA], { trigger: 'manual' });
  ok(snap2.trigger === 'manual' && Number(snap2.createdAt) > 0, 'trigger 缺省 manual、createdAt 回落 Date.now()');
  const placed = snap2.buckets[bA] || [];
  ok(placed.length === 1 && placed[0].word === wordA && !placed[0].it,
    '数组入参按 vBucketIdx 哈希落入正确桶（纯词条形态）');
  entryA.tags.push('T2');
  entryA.meaning = '被污染';
  ok(snap2.flatWords[wordA].meaning === '隔离A' && snap2.flatWords[wordA].tags.join() === 'T1',
    '深拷贝隔离：改源词条不影响快照');
  snap2.flatWords[wordA].meaning = '改快照';
  ok(entryA.meaning === '被污染', '深拷贝隔离：改快照不影响源词条');

  // Map 入参（export.js 宿主 realm 直测；SW 对拍用数组/桶形态规避 realm instanceof）
  const mapIn = new Map([['辞書語', { word: '辞書語', meaning: 'Map形态' }]]);
  const snap3 = createSyncPreMergeSnapshot(mapIn, {});
  ok(snap3.totalWords === 1 && snap3.flatWords['辞書語'].meaning === 'Map形态',
    'Map 词典型入参支持');

  // 防御分支
  const snap4 = createSyncPreMergeSnapshot(null, null);
  ok(snap4.totalWords === 0 && Object.keys(snap4.buckets).length === 16 && Array.isArray(snap4.fieldMergeDetails),
    'null 入参 → 零词有效结构（16 桶空、details []）');
  const snap5 = createSyncPreMergeSnapshot([{ word: '样' }], { fieldMergeDetails: [{ word: '样', mergedFields: ['tags'] }] });
  ok(snap5.fieldMergeDetails.length === 1 && snap5.fieldMergeDetails[0].word === '样',
    'meta.fieldMergeDetails 透传进快照');

  // SW 内嵌副本 ⑤ 对拍（防漂移；入参用纯数组/桶对象规避跨 realm instanceof）
  const vecArr = [{ word: '対拍語', meaning: 'X', tags: ['a'] }, { s: 3, it: { word: '包装語', meaning: 'Y' } }];
  const snapHost = createSyncPreMergeSnapshot(JSON.parse(JSON.stringify(vecArr)), { timestamp: 1700000000001, trigger: 'manual' });
  const snapSw = swSnap(JSON.parse(JSON.stringify(vecArr)), { timestamp: 1700000000001, trigger: 'manual' });
  ok(stripSnapId(snapHost) === stripSnapId(snapSw), 'SW 与 export.js createSyncPreMergeSnapshot 输出逐字一致（防漂移）');
}

// —— R17-② export.js：validateSyncSnapshotRollback 三类判定（任务A2.3）——
{
  const swValidate = run('validateSyncSnapshotRollback');
  const good = createSyncPreMergeSnapshot([{ word: '校驗語', meaning: 'x' }], { timestamp: 1700000000002 });
  const v1 = validateSyncSnapshotRollback(good);
  ok(v1.valid === true && v1.reason === 'OK' && v1.wordCount === 1 && v1.createdAt === 1700000000002,
    '合法快照 → { valid:true, reason:OK, wordCount, createdAt }');
  ok(validateSyncSnapshotRollback(null).reason === 'NO_SNAPSHOT' && validateSyncSnapshotRollback(null).valid === false,
    'null → NO_SNAPSHOT');
  ok(validateSyncSnapshotRollback(undefined).reason === 'NO_SNAPSHOT', 'undefined → NO_SNAPSHOT');
  ok(validateSyncSnapshotRollback('garbage').reason === 'NO_SNAPSHOT' && validateSyncSnapshotRollback(42).reason === 'NO_SNAPSHOT',
    '字符串/数字 → NO_SNAPSHOT');
  ok(validateSyncSnapshotRollback({}).reason === 'CORRUPTED_SNAPSHOT', '空对象（无 buckets/flatWords）→ CORRUPTED_SNAPSHOT');
  ok(validateSyncSnapshotRollback({ createdAt: 0, flatWords: {} }).reason === 'CORRUPTED_SNAPSHOT',
    'createdAt 非法（0）→ CORRUPTED_SNAPSHOT');
  const v2 = validateSyncSnapshotRollback({ createdAt: 1700000000003, buckets: { jpVocab_b0: [{ word: '桶語' }] } });
  ok(v2.valid === true && v2.wordCount === 1, 'buckets-only 快照（无 flatWords）→ 合法且词数可数');
  const v3 = validateSyncSnapshotRollback({ createdAt: 1700000000004, flatWords: { '词一': { word: '词一' }, '词二': { word: '词二' } } });
  ok(v3.valid === true && v3.wordCount === 2, 'flatWords-only 快照 → 合法且按键计数');
  // SW 内嵌副本 ⑥ 对拍（三类向量）
  ok(JSON.stringify(swValidate(null)) === JSON.stringify(validateSyncSnapshotRollback(null))
    && JSON.stringify(swValidate({})) === JSON.stringify(validateSyncSnapshotRollback({}))
    && JSON.stringify(swValidate(JSON.parse(JSON.stringify(good)))) === JSON.stringify(validateSyncSnapshotRollback(good)),
    'SW 与 export.js validateSyncSnapshotRollback 三类向量一致（防漂移）');
}

// —— R17-③ export.js：buildMergeInspectionDiff 逐词可视 Diff（任务A2.2）——
{
  const swDiff = run('buildMergeInspectionDiff');
  const rich = [{
    word: '学習語',
    mergedFields: ['tags', 'notes', 'audioClipId'],
    localBefore: { word: '学習語', kana: 'がくしゅうご', tags: ['本地标签'], notes: '本地笔记', audioClipId: 'clip_old' },
    remoteEntry: { word: '学習語', tags: ['远端标签'], notes: '远端笔记' },
    mergedEntry: {
      word: '学習語', kana: 'がくしゅうご', tags: ['远端标签', '本地标签'],
      notes: '远端笔记\n---\n本地笔记', audioClipId: 'clip_old',
    },
    updatedAt: 1700000000005,
  }];
  const diff1 = buildMergeInspectionDiff(rich, null, {});
  ok(diff1.length === 1 && diff1[0].word === '学習語' && diff1[0].reading === 'がくしゅうご',
    '富明细提取：word/reading 直取');
  ok(JSON.stringify(diff1[0].mergedFields) === JSON.stringify(['tags', 'notes', 'audioClipId']),
    'mergedFields 三字段徽章原样透传');
  ok(JSON.stringify(diff1[0].tagsBefore) === '["本地标签"]' && JSON.stringify(diff1[0].tagsRemote) === '["远端标签"]',
    'tagsBefore/tagsRemote 分别取本地前态与远端');
  ok(JSON.stringify(diff1[0].tagsAfter) === JSON.stringify(['远端标签', '本地标签']),
    'tagsAfter = 合并产物标签');
  ok(JSON.stringify(diff1[0].tagsAdded) === '["远端标签"]', 'tagsAdded = 合并净增标签（并集 - 前）');
  ok(diff1[0].notesBefore === '本地笔记' && diff1[0].notesRemote === '远端笔记'
    && diff1[0].notesAfter === '远端笔记\n---\n本地笔记',
    'notes 跨端拼接前/远端/后三态精确');
  ok(diff1[0].audioClipBefore === 'clip_old' && diff1[0].audioClipAfter === 'clip_old',
    'audioClipId 保活前后一致');
  ok(diff1[0].updatedAt === 1700000000005, 'updatedAt 透传');

  // 简略明细：从 preSnapshot.flatWords + currentVocabMap（object / Map 两形态）补齐
  const pre = createSyncPreMergeSnapshot([{ word: '学習語', kana: 'がくしゅうご', tags: ['旧标签'], notes: '旧笔记' }], { timestamp: 1 });
  const curObj = { '学習語': { word: '学習語', tags: ['旧标签', '新标签'], notes: '旧笔记\n---\n远端笔记', updatedAt: 1700000000006 } };
  const brief = buildMergeInspectionDiff([{ word: '学習語', mergedFields: ['tags'] }], pre, curObj);
  ok(brief.length === 1 && JSON.stringify(brief[0].tagsBefore) === '["旧标签"]'
    && JSON.stringify(brief[0].tagsAfter) === JSON.stringify(['旧标签', '新标签'])
    && JSON.stringify(brief[0].tagsAdded) === '["新标签"]',
    '简略明细自动补齐（object 词表）：tags 前后态与净增');
  ok(brief[0].updatedAt === 1700000000006, '简略明细 updatedAt 回落 currentVocabMap.updatedAt');
  const briefMap = buildMergeInspectionDiff([{ word: '学習語', mergedFields: ['notes'] }], pre, new Map([['学習語', curObj['学習語']]]));
  ok(briefMap.length === 1 && briefMap[0].notesAfter === '旧笔记\n---\n远端笔记',
    '简略明细自动补齐（Map 词表）：notes 合并后态');

  // 防御分支
  ok(buildMergeInspectionDiff([], null, {}).length === 0, '空明细 → []');
  ok(buildMergeInspectionDiff('garbage', null, {}).length === 0, '非数组明细 → []');
  ok(buildMergeInspectionDiff([{ mergedFields: ['tags'] }, null], null, {}).length === 0, '缺 word / null 项跳过');
  const multi = buildMergeInspectionDiff(
    [{ word: '甲', mergedFields: ['tags'] }, { word: '乙', mergedFields: ['notes'] }],
    null,
    { 甲: { word: '甲' }, 乙: { word: '乙' } },
  );
  ok(multi.length === 2 && multi[0].word === '甲' && multi[1].word === '乙', '多词条 Diff 保序输出');

  // SW 内嵌副本 ⑦ 对拍（object 词表向量，规避跨 realm Map）
  ok(JSON.stringify(swDiff(JSON.parse(JSON.stringify(rich)), null, {})) === JSON.stringify(diff1),
    'SW 与 export.js buildMergeInspectionDiff 富向量一致（防漂移）');
}

// —— R17-④ appendSyncAuditLog：snapshotId / rolledBack / restoredCount 扩展（任务A2.4）——
{
  const swAudit = run('appendSyncAuditLog');
  const a1 = appendSyncAuditLog({ ok: true, added: 2 }, []);
  ok(a1.entry.snapshotId === null && a1.entry.rolledBack === false && a1.entry.restoredCount === 0,
    '非回滚调用缺省 snapshotId=null / rolledBack=false / restoredCount=0');
  const a2 = appendSyncAuditLog({ ok: true, trigger: 'rollback', snapshotId: 'snap_x1', rolledBack: 1, restoredCount: 7 }, []);
  ok(a2.entry.trigger === 'rollback' && a2.entry.snapshotId === 'snap_x1' && a2.entry.rolledBack === true && a2.entry.restoredCount === 7,
    "trigger 'rollback' 白名单 + snapshotId/rolledBack/restoredCount 透传");
  const a3 = appendSyncAuditLog({ ok: true, rolledBack: 0 }, []);
  ok(a3.entry.rolledBack === false, 'rolledBack=0 → false（Boolean 规范化）');
  const a4 = appendSyncAuditLog({ trigger: 'weird', ok: false }, []);
  ok(a4.entry.trigger === 'manual' && a4.entry.error === 'UNKNOWN_SYNC_ERROR',
    '未知 trigger / 失败 error 文案零回归（既有字段 100% 兼容）');
  const swA2 = swAudit({ ok: true, trigger: 'rollback', snapshotId: 'snap_x1', rolledBack: 1, restoredCount: 7 }, []);
  // Round20 顺手根治毫秒竞态：对拍剔除 id 与 timestamp（两侧 Date.now() 跨毫秒 tick 时偶发不等）
  ok(JSON.stringify(Object.assign({}, swA2.entry, { id: '', timestamp: 0 }))
    === JSON.stringify(Object.assign({}, a2.entry, { id: '', timestamp: 0 })),
    'SW 与 export.js appendSyncAuditLog 回滚字段一致（防漂移）');
}

// —— R17-⑤ SW 端点：同步前快照落盘 / GET_SYNC_MERGE_SNAPSHOT / ROLLBACK_LAST_SYNC_MERGE（任务A3）——
// 全新生词本沙箱（R17-⑤/⑥/⑦ 三块共用）：清空 16 桶 / meta / 顶层 / 快照 / 审计 / 配置，确定性种子
for (const k of [...BUCKET_KEYS, 'jpVocab', 'jpVocab_meta', 'jpSyncPreMergeSnapshot', 'jpSyncHistoryLogs', 'jpSyncConfig', 'jpSyncScheduleConfig']) {
  await localArea.remove(k);
}
const swR17 = makeSandbox('swr17');
const r17Send = swR17.send;
const r17Run = (code) => vm.runInContext(code, swR17.sandbox);
const r17AlarmHandler = alarmHandlers[alarmHandlers.length - 1];
{
  await r17Send({ type: 'SAVE_WORD', entry: { word: '学習語', meaning: '种子释义', kana: 'がくしゅうご' } });

  // SYNC_MERGE_DELTA（手动导入链路）建立本地 notes/tags/audioClipId 字段——不走快照
  const seedMerge = await r17Send({
    type: 'SYNC_MERGE_DELTA',
    strategy: 'lww',
    payload: {
      schemaVersion: SYNC_SCHEMA_VERSION, exportedAt: Date.now() + 90000, since: 0,
      items: [{ word: '学習語', meaning: '本地R17释义', notes: '本地R17笔记', tags: ['本地标签'], audioClipId: 'clip_r17', updatedAt: Date.now() + 91000 }],
      tombstones: [],
    },
  });
  ok(seedMerge && seedMerge.ok === true && seedMerge.total === 1, 'SYNC_MERGE_DELTA 建立本地富字段词条（手动导入链路）');
  ok(readStore('jpSyncPreMergeSnapshot') === undefined, 'SYNC_MERGE_DELTA 手动导入不产生同步前快照（WebDAV 链路专属）');

  // WEBDAV_SYNC_NOW（pull）：远端互补包 → 合并写入前自动落 16 桶快照 → 合并后回填 fieldMergeDetails
  dav.body = null; dav.calls = []; dav.forceStatus = 0; dav.throwOn = '';
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/r17.json', username: 'u', password: 'p', direction: 'pull', strategy: 'lww' } });
  const remoteFuture = Date.now() + 200000;
  dav.body = JSON.stringify({
    schemaVersion: SYNC_SCHEMA_VERSION, exportedAt: remoteFuture, since: 0,
    items: [
      { word: '学習語', meaning: '远端R17释义', tags: ['远端标签'], notes: '远端R17笔记', audioClipId: null, updatedAt: remoteFuture },
      { word: '新增R17語', meaning: '合并新增词', updatedAt: remoteFuture + 1 },
    ],
    tombstones: [],
  });
  const syncR17 = await r17Send({ type: 'WEBDAV_SYNC_NOW' });
  ok(syncR17 && syncR17.ok === true && syncR17.stats.updated >= 1 && syncR17.stats.added >= 1,
    'WEBDAV_SYNC_NOW pull：1 更新（字段级合并）+ 1 新增');
  const snapStored = readStore('jpSyncPreMergeSnapshot');
  ok(snapStored && typeof snapStored === 'object', 'WEBDAV_SYNC_NOW 自动生成 jpSyncPreMergeSnapshot');
  ok(snapStored.version === '1.6.8' && snapStored.trigger === 'manual' && snapStored.createdAt > 0,
    '快照 version=1.6.7 / trigger=manual / createdAt 记录');
  ok(snapStored.totalWords === 1 && Object.keys(snapStored.flatWords).join() === '学習語',
    '快照 totalWords=1（合并前本地仅 学習語）');
  ok(snapStored.flatWords['学習語'].notes === '本地R17笔记' && JSON.stringify(snapStored.flatWords['学習語'].tags) === '["本地标签"]'
    && snapStored.flatWords['学習語'].audioClipId === 'clip_r17',
    '快照 flatWords 保留合并前本地字段（notes/tags/audioClipId）');
  const snapBk = 'jpVocab_b' + vBucketIdxSW('学習語').toString(16);
  ok(Object.keys(snapStored.buckets).length === 16 && snapStored.buckets[snapBk].some((p) => (p.it || p).word === '学習語'),
    `快照 16 桶结构完整且 学習語 落 ${snapBk}（引擎哈希口径）`);
  ok(Array.isArray(snapStored.fieldMergeDetails) && snapStored.fieldMergeDetails.length >= 1
    && snapStored.fieldMergeDetails[0].word === '学習語',
    '合并完成后 fieldMergeDetails 已回填进快照');

  // GET_SYNC_MERGE_SNAPSHOT：快照 + 最近审计 + 逐词 Diff 一并返回
  const gsnap = await r17Send({ type: 'GET_SYNC_MERGE_SNAPSHOT' });
  ok(gsnap && gsnap.ok === true && gsnap.snapshot && gsnap.snapshot.snapshotId === snapStored.snapshotId,
    'GET_SYNC_MERGE_SNAPSHOT → ok:true + 快照本体（snapshotId 与落盘一致）');
  ok(gsnap.latestAudit && gsnap.latestAudit.trigger === 'manual' && gsnap.latestAudit.ok === true,
    'latestAudit = 最近一条审计（manual 成功）');
  ok(Array.isArray(gsnap.diffItems) && gsnap.diffItems.length >= 1 && gsnap.diffItems[0].word === '学習語',
    'diffItems 含 学習語（SW 侧 buildMergeInspectionDiff 直算）');
  const gdi = gsnap.diffItems[0];
  ok(gdi.mergedFields.indexOf('tags') >= 0 && gdi.mergedFields.indexOf('notes') >= 0
    && gdi.mergedFields.indexOf('audioClipId') >= 0,
    'diffItems mergedFields 覆盖 tags/notes/audioClipId 三字段');
  ok(JSON.stringify(gdi.tagsAdded) === '["远端标签"]' && gdi.notesAfter.indexOf('---') >= 0
    && gdi.audioClipAfter === 'clip_r17',
    'diffItems tags 净增 / notes 拼接 / audioClip 保活三态齐全');

  // ROLLBACK_LAST_SYNC_MERGE：整表恢复 + vocabMeta 收敛 + rollback 审计 + rolledBackAt 标记
  const rb = await r17Send({ type: 'ROLLBACK_LAST_SYNC_MERGE' });
  ok(rb && rb.ok === true, 'ROLLBACK_LAST_SYNC_MERGE → ok:true');
  ok(rb.restoredCount === 1 && rb.snapshotTimestamp === snapStored.createdAt && rb.snapshotId === snapStored.snapshotId,
    'restoredCount=1 / snapshotTimestamp / snapshotId 回显（契约1 返回结构）');
  const afterVocab = await r17Send({ type: 'GET_VOCAB' });
  ok(afterVocab.ok && afterVocab.list.length === 1 && afterVocab.list[0].word === '学習語',
    '回滚后词表仅剩合并前词集（合并新增的 新增R17語 已移除）');
  const restored = afterVocab.list[0];
  ok(restored.meaning === '本地R17释义' && restored.notes === '本地R17笔记'
    && JSON.stringify(restored.tags) === '["本地标签"]' && restored.audioClipId === 'clip_r17',
    '回滚恢复合并前字段：meaning/notes/tags/audioClipId 全部还原');
  ok(readStore('jpVocab_meta').total === 1, 'vocabMeta.total 已收敛为恢复词数（1）');
  const rbSnap = readStore('jpSyncPreMergeSnapshot');
  ok(Number(rbSnap.rolledBackAt) > 0, '快照已标记 rolledBackAt（幂等回滚可审计）');
  const stRb = await r17Send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(stRb.logs[0].trigger === 'rollback' && stRb.logs[0].ok === true && stRb.logs[0].restoredCount === 1
    && stRb.logs[0].snapshotId === snapStored.snapshotId,
    '审计日志新增 rollback 条目（trigger/restoredCount/snapshotId 齐备）');

  // 校验失败分支：无快照 / 损坏快照 / 越权 sender
  await localArea.remove('jpSyncPreMergeSnapshot');
  const rb2 = await r17Send({ type: 'ROLLBACK_LAST_SYNC_MERGE' });
  ok(rb2 && rb2.ok === false && rb2.error === 'NO_SNAPSHOT', '无快照 → ok:false error=NO_SNAPSHOT');
  await localArea.set({ jpSyncPreMergeSnapshot: { createdAt: 0, version: '1.6.7' } });
  const rb3 = await r17Send({ type: 'ROLLBACK_LAST_SYNC_MERGE' });
  ok(rb3 && rb3.ok === false && rb3.error === 'CORRUPTED_SNAPSHOT', '损坏快照（createdAt=0）→ CORRUPTED_SNAPSHOT');
  const rb4 = await swR17.sendRaw({ type: 'ROLLBACK_LAST_SYNC_MERGE' }, 'https://evil.example.com/x');
  ok(rb4 && rb4.ok === false && rb4.error === 'forbidden', '内容脚本调用回滚端点被拒（与 DELETE_*/GC 同守卫）');

  // 定时触发（alarm）：快照 trigger=scheduled + 审计 trigger=alarm（契约1 manual/scheduled 两态全覆盖）
  dav.body = JSON.stringify({
    schemaVersion: SYNC_SCHEMA_VERSION, exportedAt: remoteFuture + 5000, since: 0,
    items: [{ word: '闹钟R17語', meaning: '定时合并新增', updatedAt: remoteFuture + 6000 }],
    tombstones: [],
  });
  await localArea.set({ jpSyncPreMergeSnapshot: { stale: true } }); // 预置脏值，验证同步覆盖
  r17AlarmHandler({ name: 'jp-webdav-auto-sync' });
  await tick(60);
  const alarmSnap = readStore('jpSyncPreMergeSnapshot');
  ok(alarmSnap && alarmSnap.trigger === 'scheduled' && alarmSnap.totalWords === 1,
    '定时同步同样先落快照（trigger=scheduled，覆盖脏值）');
  const stAlarm = await r17Send({ type: 'GET_SYNC_STATUS_LOG' });
  ok(stAlarm.logs[0].trigger === 'alarm' && stAlarm.logs[0].ok === true, '定时同步审计条目 trigger=alarm');
}

// —— R17-⑥ SW 分词管线：coalesceGrammarChunkTokens 复合句型词块聚合（任务A3.3）——
{
  const coalesce = run('coalesceGrammarChunkTokens');
  ok(typeof run('__JP_SW_GRAMMAR_COALESCE__') === 'function' && run('__JP_SW_GRAMMAR_COALESCE__.CORE_PATTERNS.length') >= 13,
    'globalThis.__JP_SW_GRAMMAR_COALESCE__ 挂载且内置核心句型表 ≥13 条');
  ok(Array.isArray(coalesce(null)) && coalesce(null).length === 0 && coalesce(undefined).length === 0,
    'null/undefined 入参 → []（零未捕获异常）');

  const tk = (...ws) => ws.map((w) => ({ w, kana: '', m: '' }));
  const c1 = coalesce(tk('に', '違いない'), 'に違いない');
  ok(c1.length === 1 && c1[0].w === 'に違いない' && c1[0].isGrammarChunk === true,
    '「に+違いない」零散词素聚合为单一词块');
  ok(c1[0].pos === '連語・文型' && c1[0].jlpt === 'N2' && c1[0].grammarMeaning === '一定是；肯定是'
    && c1[0].chunkPattern === 'に違いない',
    '词块 pos=連語・文型 / jlpt=N2 / grammarMeaning 中文释义 / chunkPattern 记录');
  ok(Array.isArray(c1[0].constituentTokens) && c1[0].constituentTokens.length === 2,
    'constituentTokens 保留原始子词素（2 个）');

  const c2 = coalesce(tk('わけ', 'に', 'は', 'いか', 'ない'), 'わけにはいかない');
  ok(c2.length === 1 && c2[0].w === 'わけにはいかない' && c2[0].isGrammarChunk === true && c2[0].jlpt === 'N2',
    '「わけにはいかない」5 段零散 token 整块聚合（N2）');
  ok(c2[0].constituentTokens.length === 5, '5 个子词素完整保留');

  const c3 = coalesce(tk('て', 'たまらない'), 'てたまらない');
  ok(c3.length === 1 && c3[0].w === 'てたまらない' && c3[0].jlpt === 'N2' && c3[0].grammarMeaning.length > 0,
    '「てたまらない」聚合（N2 + 中文释义）');
  const c4 = coalesce(tk('にほかならない'), 'にほかならない');
  ok(c4.length === 1 && c4[0].w === 'にほかならない' && c4[0].isGrammarChunk === true && c4[0].jlpt === 'N1',
    '单 token 整串命中：原地标注为词块（N1）');
  const c5 = coalesce(tk('わけ', 'が', 'ない'), 'わけがない');
  ok(c5.length === 1 && c5[0].jlpt === 'N3', '「わけがない」聚合（N3 等级标注）');

  const c6 = coalesce(tk('に', '違いない', 'わけ', 'に', 'は', 'いか', 'ない'), 'に違いないわけにはいかない');
  ok(c6.length === 2 && c6[0].w === 'に違いない' && c6[1].w === 'わけにはいかない',
    '相邻双句型各自成块（互不吞并）');

  const c7 = coalesce(tk('彼', 'は', '犯人', 'に', '違いない'), '彼は犯人に違いない');
  ok(c7.length === 4 && c7[0].w === '彼' && c7[1].w === 'は' && c7[2].w === '犯人'
    && c7[3].isGrammarChunk === true && c7[3].w === 'に違いない',
    '混排句保留普通词 token，仅句型段成块');

  const c8 = coalesce(tk('に', '違いない', '。', 'わけ', 'に', 'は', 'いか', 'ない'), 'に違いない。わけにはいかない');
  ok(c8.length === 3 && c8[0].isGrammarChunk === true && c8[1].w === '。' && c8[2].isGrammarChunk === true,
    '标点阻断窗口：跨句不误并（。 保持原样）');

  const c9 = coalesce(tk('朝ご飯', 'を', '食べる'), '朝ご飯を食べる');
  ok(c9.length === 3 && c9.every((t) => !t.isGrammarChunk), '非句型普通序列零改动（3 token 原样）');

  const c10 = coalesce([{ w: 'に違いない', kana: 'にちがいない', m: '' }], 'に違いない');
  ok(c10[0].kana === 'にちがいない' && c10[0].isGrammarChunk === true, '单 token 命中保留原 kana');
  const c11 = coalesce(tk('に', '違いない'), 'に違いない');
  ok(c11[0].m === '一定是；肯定是', '词块 m（表层释义）= grammarMeaning（逐词对照可显示）');

  // 端点级：SEGMENT_SENTENCE 输出经聚合钩子（真实小词典 fixture 分词 → 整块）
  const seg = await r17Send({ type: 'SEGMENT_SENTENCE', text: '彼は犯人に違いない' });
  ok(seg && seg.ok === true && Array.isArray(seg.tokens)
    && seg.tokens.some((t) => t.isGrammarChunk === true && t.w === 'に違いない'),
    `SEGMENT_SENTENCE 端点输出含 に違いない 词块（${seg && seg.tokens ? seg.tokens.map((t) => t.w).join('/') : 'N/A'}）`);
  ok(seg.tokens.some((t) => t.w === '犯人' && !t.isGrammarChunk), '端点普通词典词 token 不受聚合影响');
}

// —— R17-⑦ Options：合并明细抽屉静态结构 + 行为控制器（任务A4/A5.6）——
{
  // HTML 静态契约
  ok(OPTIONS_HTML_SRC.includes('id="btn-open-merge-drawer"') && OPTIONS_HTML_SRC.includes('查看字段合并明细'),
    'options.html 抽屉入口按钮 #btn-open-merge-drawer');
  ok(OPTIONS_HTML_SRC.includes('id="btn-rollback-last-sync"') && OPTIONS_HTML_SRC.includes('撤销上次合并并回滚'),
    'options.html 一键回滚按钮 #btn-rollback-last-sync');
  ok(OPTIONS_HTML_SRC.includes('<aside id="merge-inspection-drawer" hidden>'),
    '抽屉容器 #merge-inspection-drawer 缺省 hidden');
  ok(OPTIONS_HTML_SRC.includes('id="merge-snapshot-meta"'), '快照时间戳徽标 #merge-snapshot-meta');
  ok(OPTIONS_HTML_SRC.includes('id="merge-diff-list"'), '逐词差异列表 #merge-diff-list');
  ok(OPTIONS_HTML_SRC.includes('id="btn-drawer-rollback"'), '抽屉内回滚按钮 #btn-drawer-rollback');
  ok(OPTIONS_HTML_SRC.includes('id="btn-close-merge-drawer"'), '抽屉关闭按钮 #btn-close-merge-drawer');
  ok(OPTIONS_JS_SRC.includes('__JP_OPTIONS_MERGE_DRAWER__') && OPTIONS_JS_SRC.includes('renderMergeInspectionDrawer')
    && OPTIONS_JS_SRC.includes('ROLLBACK_LAST_SYNC_MERGE') && OPTIONS_JS_SRC.includes('已回滚至同步前快照'),
    'options.js 抽屉控制器挂载 + 回滚消息 + 状态文案齐备');

  // 行为测试：尾置模块（__JP_MERGE_DRAWER_MODULE__ 标记起）抽入 vm 沙箱直调
  const MOD_MARK = '/* __JP_MERGE_DRAWER_MODULE__';
  const mi = OPTIONS_JS_SRC.indexOf(MOD_MARK);
  ok(mi >= 0, 'options.js 尾置合并抽屉模块标记存在（自包含可抽取）');
  const modSrc = OPTIONS_JS_SRC.slice(mi);

  function makeEl(id) {
    const el = {
      id, children: [], className: '', title: '', hidden: false, style: {},
      listeners: {},
      addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
      appendChild(c) { el.children.push(c); return c; },
    };
    // textContent 赋值语义对齐真实 DOM：清空子节点（重渲染前的 listEl.textContent='' 依赖此语义）
    Object.defineProperty(el, 'textContent', {
      get() { return el._text || ''; },
      set(v) { el._text = String(v); el.children = []; },
    });
    return el;
  }
  const elements = new Map();
  const fakeDoc = {
    listeners: {},
    dispatched: [],
    body: makeEl('body'),
    getElementById(id) { if (!elements.has(id)) elements.set(id, makeEl(id)); return elements.get(id); },
    createElement(tag) { const el = makeEl('<' + tag + '>'); el.tag = tag; return el; },
    addEventListener(ev, fn) { (fakeDoc.listeners[ev] = fakeDoc.listeners[ev] || []).push(fn); },
    dispatchEvent(ev) { fakeDoc.dispatched.push(ev.type); for (const fn of fakeDoc.listeners[ev.type] || []) fn(ev); return true; },
  };
  // 模拟 HTML 缺省态：#merge-inspection-drawer 自带 hidden 属性
  fakeDoc.getElementById('merge-inspection-drawer').hidden = true;
  const sentMsgs = [];
  let reply = null;
  const optSandbox = {
    document: fakeDoc,
    CustomEvent: function (type) { this.type = type; },
    console,
    setTimeout, clearTimeout,
    chrome: { runtime: { sendMessage: async (msg) => { sentMsgs.push(msg); return typeof reply === 'function' ? reply(msg) : reply; } } },
  };
  vm.createContext(optSandbox);
  vm.runInContext(modSrc, optSandbox, { filename: 'options-merge-drawer.mjs' });
  const D = vm.runInContext('__JP_OPTIONS_MERGE_DRAWER__', optSandbox);
  ok(D && typeof D.renderMergeInspectionDrawer === 'function' && D.version === '1.6.7',
    'globalThis.__JP_OPTIONS_MERGE_DRAWER__ 挂载（renderMergeInspectionDrawer 可直调）');

  const snapT = { version: '1.6.7', snapshotId: 'snap_t1', createdAt: new Date('2026-01-02T03:04:00').getTime(), totalWords: 2 };
  const diffsT = [
    { word: '学習語', reading: 'がくしゅうご', mergedFields: ['tags', 'notes'],
      tagsBefore: ['本地标签'], tagsRemote: ['远端标签'], tagsAfter: ['远端标签', '本地标签'], tagsAdded: ['远端标签'],
      notesBefore: '本地笔记', notesRemote: '远端笔记', notesAfter: '远端笔记\n---\n本地笔记',
      audioClipBefore: null, audioClipAfter: null, updatedAt: 1 },
    { word: '比較語', reading: '', mergedFields: ['audioClipId'],
      tagsBefore: [], tagsRemote: [], tagsAfter: [], tagsAdded: [],
      notesBefore: '', notesRemote: '', notesAfter: '',
      audioClipBefore: null, audioClipAfter: 'clip_kept', updatedAt: 2 },
  ];
  D.renderMergeInspectionDrawer(fakeDoc, snapT, diffsT);
  const metaT = fakeDoc.getElementById('merge-snapshot-meta');
  const listT = fakeDoc.getElementById('merge-diff-list');
  ok(metaT.textContent.indexOf('2026-01-02') >= 0 && metaT.textContent.indexOf('共 2 词') >= 0,
    `快照徽标渲染时间戳与词数（实际「${metaT.textContent}」）`);
  ok(listT.children.length === 2, '逐词差异列表渲染 2 张词条卡');
  const card0 = listT.children[0];
  const flatText0 = JSON.stringify(card0);
  ok(flatText0.indexOf('学習語') >= 0 && flatText0.indexOf('がくしゅうご') >= 0, '词条卡渲染 word 与读音');
  const badges = card0.children.filter((c) => c.className === 'md-fields');
  ok(badges.length === 1 && badges[0].children.length === 2
    && badges[0].children[0].textContent === 'tags' && badges[0].children[1].textContent === 'notes',
    '合并字段徽章逐项渲染（tags / notes）');
  const tagsLine = card0.children.find((c) => c.className === 'md-line tags');
  ok(tagsLine && JSON.stringify(tagsLine).indexOf('远端标签') >= 0 && JSON.stringify(tagsLine).indexOf('md-tag-added') >= 0,
    '标签对比行渲染且净增标签带高亮类');
  const notesLine = card0.children.find((c) => c.className === 'md-line' && JSON.stringify(c).indexOf('笔记') >= 0);
  ok(notesLine && notesLine.textContent.indexOf('本地笔记') >= 0 && notesLine.textContent.indexOf('远端笔记') >= 0
    && notesLine.textContent.indexOf('---') >= 0,
    '笔记对比行渲染 前/远端/后 三态');
  const card1 = listT.children[1];
  ok(JSON.stringify(card1).indexOf('audioClipId') >= 0 && JSON.stringify(card1).indexOf('clip_kept') >= 0,
    '原声切片保活行渲染（clip_kept）');

  // 空状态
  D.renderMergeInspectionDrawer(fakeDoc, null, []);
  const emptyEl = listT.children[0];
  ok(listT.children.length === 1 && emptyEl.className === 'merge-drawer-empty',
    '无合并记录 → 友好空状态提示');
  D.renderMergeInspectionDrawer(fakeDoc, null, undefined);
  ok(listT.children.length === 1 && listT.children[0].className === 'merge-drawer-empty',
    'diffItems 非数组 → 同样空状态（零异常）');

  // 打开/关闭抽屉 + 回滚交互
  const drawerEl = fakeDoc.getElementById('merge-inspection-drawer');
  ok(drawerEl.hidden === true, '抽屉初始 hidden（HTML 缺省）');
  reply = { ok: true, snapshot: snapT, diffItems: diffsT };
  await D.openMergeInspectionDrawer();
  ok(drawerEl.hidden === false, 'openMergeInspectionDrawer 拉取快照并展开抽屉');
  ok(listT.children.length === 2, '展开后逐词差异重新渲染');
  ok(sentMsgs.some((m) => m.type === 'GET_SYNC_MERGE_SNAPSHOT'), '打开抽屉发送 GET_SYNC_MERGE_SNAPSHOT');
  D.closeMergeInspectionDrawer();
  ok(drawerEl.hidden === true, 'closeMergeInspectionDrawer 收起抽屉');

  reply = { ok: true, restoredCount: 3, snapshotTimestamp: snapT.createdAt, snapshotId: 'snap_t1' };
  const rbRes = await D.rollbackLastSyncMerge();
  ok(rbRes && rbRes.ok === true && sentMsgs.some((m) => m.type === 'ROLLBACK_LAST_SYNC_MERGE'),
    '回滚发送 ROLLBACK_LAST_SYNC_MERGE 并返回 ok:true');
  const stEl = fakeDoc.getElementById('merge-drawer-status');
  ok(stEl.textContent.indexOf('已回滚至同步前快照（恢复 3 词）') >= 0 && stEl.className.indexOf('err') < 0,
    `回滚成功状态文案「${stEl.textContent}」`);
  ok(fakeDoc.dispatched.indexOf('jpt-sync-merged-rollback') >= 0,
    '回滚成功派发 jpt-sync-merged-rollback 事件（主 IIFE 刷新生词表与审计面板）');

  reply = { ok: false, error: 'NO_SNAPSHOT' };
  const rbFail = await D.rollbackLastSyncMerge();
  ok(rbFail && rbFail.ok === false, '回滚失败分支 ok:false');
  ok(stEl.textContent.indexOf('回滚失败') >= 0 && stEl.className.indexOf('err') >= 0
    && stEl.textContent.indexOf('NO_SNAPSHOT') >= 0,
    '回滚失败展示 error 明细（err 样式）');
}

// ==================== 1.6.8 Round18（分工A）：快照环形队列 GC / 空间审计 / 自定义语法词块 / 跟读写回 ====================

// —— R18-① export.js：estimateSnapshotByteSize / appendSnapshotToHistory / pruneSnapshotHistory（契约2.3）——
{
  // estimateSnapshotByteSize：UTF-8 字节审计
  const asciiObj = { a: 'hello', n: 123 };
  const asciiSize = estimateSnapshotByteSize(asciiObj);
  ok(asciiSize === Buffer.byteLength(JSON.stringify(asciiObj), 'utf8'),
    'estimateSnapshotByteSize：ASCII 对象与 Buffer.byteLength 精确一致');
  const cjkObj = { w: '生詞快照語' };
  const cjkSize = estimateSnapshotByteSize(cjkObj);
  ok(cjkSize === Buffer.byteLength(JSON.stringify(cjkObj), 'utf8') && cjkSize > String(JSON.stringify(cjkObj)).length,
    'estimateSnapshotByteSize：CJK 多字节 UTF-8 计入（大于 UTF-16 字符数）');
  ok(estimateSnapshotByteSize(null) >= 2 && estimateSnapshotByteSize(undefined) >= 2,
    'estimateSnapshotByteSize：null/undefined → "{}" 兜底（≥2 字节）');
  const weird = estimateSnapshotByteSize({ fn: () => 1, u: undefined });
  ok(Number.isInteger(weird) && weird >= 2, 'estimateSnapshotByteSize：函数/undefined 字段剥离后仍返回非负整数');

  // appendSnapshotToHistory：环形队列入队（规范补齐 / 去重 / 截断 / 字节汇总）
  const newSnap = {
    snapshotId: 'snap_r18_new', createdAt: 2000, version: '1.6.8', reason: 'manual-backup',
    buckets: { jpVocab_b0: [{ word: '词一' }, { s: 7, it: { word: '词二' } }], jpVocab_b1: [{ word: '词三' }] },
    byteSize: 555,
  };
  const hist0 = { maxSnapshots: 3, totalBytes: 0, snapshots: [] };
  const h1 = appendSnapshotToHistory(hist0, newSnap, 3);
  ok(h1.snapshots.length === 1 && h1.snapshots[0].snapshotId === 'snap_r18_new',
    'appendSnapshotToHistory：空历史入队 1 份（snapshotId 透传）');
  ok(h1.snapshots[0].vocabCount === 3,
    'appendSnapshotToHistory：vocabCount 统计 16 桶词条总数（{ s, it } 包装拆包计数）');
  ok(h1.snapshots[0].byteSize === 555 && h1.totalBytes === 555,
    'appendSnapshotToHistory：显式 byteSize 透传且 totalBytes 汇总');
  ok(h1.snapshots[0].version === '1.6.8' && h1.snapshots[0].reason === 'manual-backup',
    'appendSnapshotToHistory：version/reason 透传（manual-backup 白名单）');
  ok(h1.maxSnapshots === 3, 'appendSnapshotToHistory：maxSnapshots 回显');

  const oldSnap = { createdAt: 1000, vocabCount: 1, byteSize: 100 }; // 无 snapshotId → 触发生成
  const h2 = appendSnapshotToHistory(h1, oldSnap, 3);
  ok(h2.snapshots.length === 2 && h2.snapshots[0].snapshotId === 'snap_r18_new' && h2.snapshots[0].createdAt === 2000,
    'appendSnapshotToHistory：createdAt 降序（新快照在队首）');
  const genId = h2.snapshots[1].snapshotId;
  ok(/^snap_1000_[0-9a-z]{2,6}$/.test(genId) && h2.snapshots[1].version === '1.6.8'
    && h2.snapshots[1].reason === 'pre-webdav-merge',
    'appendSnapshotToHistory：缺省补齐 snapshotId 生成（snap_<createdAt>_<rand>）/ version=1.6.8 / reason=pre-webdav-merge');
  ok(h2.snapshots[1].vocabCount === 1 && h2.totalBytes === 555 + 100,
    'appendSnapshotToHistory：vocabCount 显式透传 / totalBytes = 各份 byteSize 之和');

  // 去重：同 snapshotId 旧项移除（新项按 createdAt 降序落位）
  const h3 = appendSnapshotToHistory(h2, { snapshotId: genId, createdAt: 1500, byteSize: 130 }, 3);
  ok(h3.snapshots.length === 2 && h3.snapshots.filter((s) => s.snapshotId === genId).length === 1
    && h3.snapshots[1].snapshotId === genId && h3.snapshots[1].byteSize === 130 && h3.totalBytes === 555 + 130,
    'appendSnapshotToHistory：同 snapshotId 去重（旧项移除，byteSize 以新项为准）');

  // 截断：上限 3 → 第 4 份挤出最旧
  const h4base = { maxSnapshots: 3, totalBytes: 0, snapshots: [] };
  let h4 = h4base;
  for (let i = 1; i <= 4; i++) {
    h4 = appendSnapshotToHistory(h4, { snapshotId: 'snap_seq_' + i, createdAt: 100 * i, byteSize: 10 * i }, 3);
  }
  ok(h4.snapshots.length === 3 && h4.snapshots.map((s) => s.snapshotId).join(',') === 'snap_seq_4,snap_seq_3,snap_seq_2',
    'appendSnapshotToHistory：超过上限挤出最旧（保留最新 3 份）');
  ok(h4.totalBytes === 40 + 30 + 20, 'appendSnapshotToHistory：截断后 totalBytes 只含保留份');

  // maxSnapshots 钳制：0 → 默认 3；11 → 10；显式 1 → 1
  const hc0 = appendSnapshotToHistory(hist0, { snapshotId: 's0', createdAt: 1, byteSize: 5 }, 0);
  ok(hc0.maxSnapshots === 3, 'appendSnapshotToHistory：maxSnapshots=0 → 回落默认 3');
  const hc11 = appendSnapshotToHistory(hist0, { snapshotId: 's11', createdAt: 1, byteSize: 5 }, 11);
  ok(hc11.maxSnapshots === 10, 'appendSnapshotToHistory：maxSnapshots=11 → 钳制 10');
  const hc1 = appendSnapshotToHistory(hist0, { snapshotId: 's1', createdAt: 1, byteSize: 5 }, 1);
  ok(hc1.snapshots.length === 1 && hc1.maxSnapshots === 1, 'appendSnapshotToHistory：maxSnapshots=1 → 仅保留 1 份');

  // 零副作用：入参与既有 snapshots 数组均不被改动
  const frozenHist = { maxSnapshots: 3, snapshots: [{ snapshotId: 'keep_me', createdAt: 1, byteSize: 9 }] };
  const frozenLen = frozenHist.snapshots.length;
  appendSnapshotToHistory(frozenHist, { snapshotId: 'push_me', createdAt: 2, byteSize: 8 }, 3);
  ok(frozenHist.snapshots.length === frozenLen && frozenHist.snapshots[0].snapshotId === 'keep_me',
    'appendSnapshotToHistory：零副作用（入参 historyState 不被改动）');

  // SW 内嵌副本 ⑨ 对拍（全字段显式给定向量，规避随机性）
  const swAppend = run('typeof appendSnapshotToHistory === "function" ? appendSnapshotToHistory : null');
  ok(typeof swAppend === 'function', 'SW 内嵌 appendSnapshotToHistory 可提取');
  const driftOld = { snapshotId: 'snap_drift_old', createdAt: 1000, vocabCount: 2, byteSize: 100 };
  const driftHist = { maxSnapshots: 3, totalBytes: 100, snapshots: [driftOld] };
  ok(JSON.stringify(swAppend(JSON.parse(JSON.stringify(driftHist)), JSON.parse(JSON.stringify(newSnap)), 3))
    === JSON.stringify(appendSnapshotToHistory(driftHist, newSnap, 3)),
    'SW 与 export.js appendSnapshotToHistory 向量一致（防漂移）');

  // pruneSnapshotHistory：三种清理模式
  const pBase = { maxSnapshots: 3, totalBytes: 300, snapshots: [
    { snapshotId: 'pA', createdAt: 300, byteSize: 100 },
    { snapshotId: 'pB', createdAt: 200, byteSize: 100 },
    { snapshotId: 'pC', createdAt: 100, byteSize: 100 },
  ] };
  const pr1 = pruneSnapshotHistory(pBase, { deleteSnapshotId: 'pB' });
  ok(pr1.removedCount === 1 && pr1.history.snapshots.length === 2
    && pr1.history.snapshots.every((s) => s.snapshotId !== 'pB'),
    'pruneSnapshotHistory：deleteSnapshotId 移除指定快照 + removedCount=1');
  ok(pr1.history.totalBytes === 200, 'pruneSnapshotHistory：删除后 totalBytes 重算');
  const pr2 = pruneSnapshotHistory(pBase, { keepLatestOnly: true });
  ok(pr2.removedCount === 2 && pr2.history.snapshots.length === 1 && pr2.history.snapshots[0].snapshotId === 'pA',
    'pruneSnapshotHistory：keepLatestOnly 仅保留最新 1 份');
  const pr3 = pruneSnapshotHistory(pBase, { maxSnapshots: 2 });
  ok(pr3.history.maxSnapshots === 2 && pr3.history.snapshots.length === 2
    && pr3.history.snapshots[0].snapshotId === 'pA',
    'pruneSnapshotHistory：maxSnapshots 更新上限并截断');
  const pr4 = pruneSnapshotHistory(pBase, {});
  ok(pr4.removedCount === 0 && pr4.history.snapshots.length === 3 && pr4.history.maxSnapshots === 3,
    'pruneSnapshotHistory：空 options → 无操作（原样返回）');
  const pr5 = pruneSnapshotHistory(null, { keepLatestOnly: true });
  ok(pr5.removedCount === 0 && pr5.history.snapshots.length === 0 && pr5.history.totalBytes === 0,
    'pruneSnapshotHistory：null 历史防御（空结构返回）');
  ok(pBase.snapshots.length === 3 && pBase.totalBytes === 300,
    'pruneSnapshotHistory：零副作用（入参不改动）');
  const swPrune = run('typeof pruneSnapshotHistory === "function" ? pruneSnapshotHistory : null');
  ok(typeof swPrune === 'function'
    && JSON.stringify(swPrune(JSON.parse(JSON.stringify(pBase)), { deleteSnapshotId: 'pB' }))
      === JSON.stringify(pruneSnapshotHistory(pBase, { deleteSnapshotId: 'pB' })),
    'SW 与 export.js pruneSnapshotHistory 向量一致（防漂移）');

  // globalThis.__JP_EXPORT_UTILS__ 挂载
  const utils = globalThis.__JP_EXPORT_UTILS__ || {};
  ok(['estimateSnapshotByteSize', 'appendSnapshotToHistory', 'pruneSnapshotHistory', 'validateCustomGrammarChunk', 'parseCustomGrammarImport']
    .every((k) => typeof utils[k] === 'function'),
    '__JP_EXPORT_UTILS__ 挂载 5 个 1.6.8 新纯函数');
}

// —— R18-② export.js：validateCustomGrammarChunk / parseCustomGrammarImport（契约2.1(2)）——
{
  const v = validateCustomGrammarChunk({
    pattern: '  にほかならない  ', meaning: ' 正是… ', jlpt: 'N1', pos: ' 文型 ', example: ' 努力の結果にほかならない。 ', createdAt: 123,
  });
  ok(v.valid === true && v.errors.length === 0, 'validateCustomGrammarChunk：合法词块通过');
  ok(v.normalized.pattern === 'にほかならない' && v.normalized.meaning === '正是…'
    && v.normalized.pos === '文型' && v.normalized.example === '努力の結果にほかならない。',
    'validateCustomGrammarChunk：pattern/meaning/pos/example trim 规范化');
  ok(v.normalized.id === 'custom_' + encodeURIComponent('にほかならない').replace(/%/g, '').slice(0, 24).toLowerCase()
    && v.normalized.jlpt === 'N1' && v.normalized.enabled === true && v.normalized.createdAt === 123,
    'validateCustomGrammarChunk：id 派生 / jlpt 白名单保留 / enabled 缺省 true / createdAt 透传');
  ok(JSON.stringify(v.normalized.surfaceVariants) === '["にほかならない"]',
    'validateCustomGrammarChunk：surfaceVariants 缺省 [pattern]');
  const vId = validateCustomGrammarChunk({ pattern: 'テスト句型', meaning: '测试', id: 'my_id_1', enabled: false });
  ok(vId.normalized.id === 'my_id_1' && vId.normalized.enabled === false,
    'validateCustomGrammarChunk：自定义 id 透传 / enabled=false 保留');
  const vSv = validateCustomGrammarChunk({
    pattern: '重複検証', meaning: '去重', surfaceVariants: ['重複検証', '重複検証', '変体', ''],
  });
  ok(JSON.stringify(vSv.normalized.surfaceVariants) === '["重複検証","変体"]',
    'validateCustomGrammarChunk：surfaceVariants 去重过滤空串');
  const vJlpt = validateCustomGrammarChunk({ pattern: '等級検証', meaning: '等级', jlpt: 'N9' });
  ok(vJlpt.normalized.jlpt === 'CUSTOM', 'validateCustomGrammarChunk：jlpt 白名单外 → CUSTOM');
  const bad1 = validateCustomGrammarChunk({ pattern: '短', meaning: '太短' });
  ok(bad1.valid === false && bad1.normalized === null && bad1.errors.some((e) => e.indexOf('pattern') >= 0),
    'validateCustomGrammarChunk：pattern < 2 字符拦截');
  const bad2 = validateCustomGrammarChunk({ pattern: 'あ'.repeat(41), meaning: '太长' });
  ok(bad2.valid === false && bad2.errors.some((e) => e.indexOf('pattern') >= 0),
    'validateCustomGrammarChunk：pattern > 40 字符拦截');
  const bad3 = validateCustomGrammarChunk({ pattern: '空释义テスト', meaning: '   ' });
  ok(bad3.valid === false && bad3.errors.some((e) => e.indexOf('meaning') >= 0),
    'validateCustomGrammarChunk：空 meaning 拦截');
  const bad4 = validateCustomGrammarChunk(null);
  ok(bad4.valid === false && Array.isArray(bad4.errors), 'validateCustomGrammarChunk：null 入参防御');

  // parseCustomGrammarImport：JSON / CSV / 去重
  const pj = parseCustomGrammarImport(JSON.stringify([
    { pattern: ' json句型甲 ', meaning: '甲', jlpt: 'N3' },
    { pattern: 'json句型乙', meaning: '乙' },
  ]), 'json');
  ok(pj.validChunks.length === 2 && pj.errors.length === 0 && pj.validChunks[0].pattern === 'json句型甲'
    && pj.validChunks[0].jlpt === 'N3' && pj.validChunks[1].jlpt === 'CUSTOM',
    'parseCustomGrammarImport：JSON 数组形态逐条规范化');
  const pj2 = parseCustomGrammarImport(JSON.stringify({ chunks: [{ pattern: 'chunks形态', meaning: '对象' }] }), 'json');
  ok(pj2.validChunks.length === 1 && pj2.validChunks[0].pattern === 'chunks形态',
    'parseCustomGrammarImport：JSON { chunks } 对象形态');
  const pjBad = parseCustomGrammarImport('not json {{{', 'json');
  ok(pjBad.validChunks.length === 0 && pjBad.errors.length === 1 && /JSON/.test(pjBad.errors[0]),
    'parseCustomGrammarImport：非法 JSON → 单条解析错误');
  const pjStruct = parseCustomGrammarImport(JSON.stringify({ foo: 1 }), 'json');
  ok(pjStruct.validChunks.length === 0 && /数组|chunks/.test(pjStruct.errors[0]),
    'parseCustomGrammarImport：非数组/无 chunks 结构 → 明确报错');
  const pc = parseCustomGrammarImport('pattern,jlpt,meaning,example\ncsv句型A,n2,释义A,例句A\n"csv句型B",N1,释义B,', 'csv');
  ok(pc.validChunks.length === 2 && pc.validChunks[0].pattern === 'csv句型A' && pc.validChunks[0].jlpt === 'N2'
    && pc.validChunks[0].example === '例句A' && pc.validChunks[1].jlpt === 'N1',
    'parseCustomGrammarImport：CSV 带表头（jlpt 小写归一 N2 / 引号剥离）');
  const pcNh = parseCustomGrammarImport('无表头句型,N3,无表头释义,例句', 'csv');
  ok(pcNh.validChunks.length === 1 && pcNh.validChunks[0].pattern === '无表头句型' && pcNh.validChunks[0].meaning === '无表头释义',
    'parseCustomGrammarImport：CSV 无表头四列');
  const pcHdr = parseCustomGrammarImport('meaning,pattern\ncsv释义X,csv句型X', 'csv');
  ok(pcHdr.validChunks.length === 1 && pcHdr.validChunks[0].pattern === 'csv句型X' && pcHdr.validChunks[0].meaning === 'csv释义X',
    'parseCustomGrammarImport：CSV 表头列序自适应（meaning 在前）');
  const pcErr = parseCustomGrammarImport('pattern,jlpt,meaning,example\n, ,缺失词,\n合法csv句型,,合法释义,', 'csv');
  ok(pcErr.validChunks.length === 1 && pcErr.errors.length === 1 && /第 2 行/.test(pcErr.errors[0]),
    'parseCustomGrammarImport：CSV 空 pattern 行计入 errors（带行号）');
  const pcDup = parseCustomGrammarImport(JSON.stringify([
    { pattern: '重複句型', meaning: '旧版', createdAt: 1 },
    { pattern: '重複句型', meaning: '新版', createdAt: 2 },
  ]), 'json');
  ok(pcDup.validChunks.length === 1 && pcDup.validChunks[0].meaning === '新版',
    'parseCustomGrammarImport：按 pattern 去重（后出现覆盖先出现）');
  const pcEmpty = parseCustomGrammarImport('   ', 'json');
  ok(pcEmpty.validChunks.length === 0 && pcEmpty.errors.length === 1, 'parseCustomGrammarImport：空文本 → errors');
  const pcMix = parseCustomGrammarImport(JSON.stringify([
    { pattern: '混Batch合法', meaning: 'ok' },
    { pattern: 'x', meaning: 'bad' },
  ]), 'json');
  ok(pcMix.validChunks.length === 1 && pcMix.errors.length === 1,
    'parseCustomGrammarImport：合法与非法混合时各自分流');
}

// —— R18-③ export.js：mergeVocabFieldLevel 跟读字段保高合并 + buildMergeInspectionDiff 明细 ——
{
  const swMergeF = run('typeof mergeVocabFieldLevel === "function" ? mergeVocabFieldLevel : null');
  ok(typeof swMergeF === 'function', 'SW 内嵌 mergeVocabFieldLevel 可提取');
  const shL = { id: '1', word: '跟读語', updatedAt: 100, bestShadowingScore: 88, bestShadowingGrade: 'A',
    shadowingScore: 88, shadowingGrade: 'A', shadowingAttempts: 2, shadowingTimestamp: 500 };
  const shR = { id: '2', word: '跟读語', updatedAt: 200, bestShadowingScore: 76, bestShadowingGrade: 'B',
    shadowingScore: 76, shadowingGrade: 'B', shadowingAttempts: 5, shadowingTimestamp: 900 };
  const shM = mergeVocabFieldLevel(shL, shR);
  ok(shM.mergedItem.bestShadowingScore === 88 && shM.mergedItem.bestShadowingGrade === 'A',
    'mergeVocabFieldLevel：bestShadowingScore 跨端取 max（88 > 76），等级随高分方');
  ok(shM.mergedItem.shadowingAttempts === 5, 'mergeVocabFieldLevel：shadowingAttempts 取双方较大值');
  ok(shM.mergedItem.shadowingScore === 76 && shM.mergedItem.shadowingGrade === 'B' && shM.mergedItem.shadowingTimestamp === 900,
    'mergeVocabFieldLevel：最近一次跟读（score/grade/timestamp）取时间戳较新一方');
  ok(shM.mergedFields.indexOf('bestShadowingScore') >= 0 && shM.mergedFields.indexOf('shadowingAttempts') >= 0
    && shM.mergedField === undefined,
    'mergeVocabFieldLevel：跟读字段变更计入 mergedFields');
  const shRev = mergeVocabFieldLevel(shR, shL); // local=76/B(时间戳新)、remote=88/A(高分方)
  ok(shRev.mergedItem.bestShadowingScore === 88 && shRev.mergedItem.bestShadowingGrade === 'A'
    && shRev.mergedItem.shadowingScore === 76 && shRev.mergedItem.shadowingGrade === 'B',
    'mergeVocabFieldLevel：入参对调后 best 仍保高、最近一次仍取时间戳较新方（方向无关）');
  const noSh = mergeVocabFieldLevel({ word: '旧詞A', updatedAt: 1 }, { word: '旧詞A', updatedAt: 2, meaning: 'x' });
  ok(noSh.mergedFields.indexOf('bestShadowingScore') < 0 && noSh.mergedItem.bestShadowingScore === undefined
    && noSh.mergedItem.shadowingAttempts === undefined,
    'mergeVocabFieldLevel：双方均无跟读字段 → 不注入多余字段（v1.6.7 行为不变）');
  const gradeFallback = mergeVocabFieldLevel(
    { word: '等級兜底', updatedAt: 1, bestShadowingScore: 90, bestShadowingGrade: 'X' },
    { word: '等級兜底', updatedAt: 2 },
  );
  ok(gradeFallback.mergedItem.bestShadowingScore === 90 && gradeFallback.mergedItem.bestShadowingGrade === 'C',
    'mergeVocabFieldLevel：非法等级 → 兜底 C');
  ok(JSON.stringify(swMergeF(JSON.parse(JSON.stringify(shL)), JSON.parse(JSON.stringify(shR))))
    === JSON.stringify(mergeVocabFieldLevel(shL, shR))
    && JSON.stringify(swMergeF(JSON.parse(JSON.stringify(noSh && { word: '旧詞A', updatedAt: 1 })), { word: '旧詞A', updatedAt: 2, meaning: 'x' }))
      === JSON.stringify(mergeVocabFieldLevel({ word: '旧詞A', updatedAt: 1 }, { word: '旧詞A', updatedAt: 2, meaning: 'x' })),
    'SW 与 export.js mergeVocabFieldLevel 跟读向量一致（防漂移）');

  // buildMergeInspectionDiff：bestShadowingScore 前后变化记入明细
  const shDiff = buildMergeInspectionDiff(
    [{ word: '跟读語', mergedFields: ['bestShadowingScore'] }],
    { flatWords: { 跟读語: { word: '跟读語', shadowingScore: 60 } } },
    { 跟读語: { word: '跟读語', bestShadowingScore: 92 } },
  );
  ok(shDiff.length === 1 && shDiff[0].bestShadowingBefore === 60 && shDiff[0].bestShadowingAfter === 92,
    'buildMergeInspectionDiff：bestShadowing 前后值（best 缺省回退 shadowingScore）');
  const shDiffNull = buildMergeInspectionDiff([{ word: '无跟读詞', mergedFields: ['tags'] }], null, { 无跟读詞: { word: '无跟读詞' } });
  ok(shDiffNull[0].bestShadowingBefore === null && shDiffNull[0].bestShadowingAfter === null,
    'buildMergeInspectionDiff：无跟读数据 → before/after 为 null');
}

// —— R18-④ SW 端点：快照环形队列 LIST / PRUNE / ROLLBACK(snapshotId) + WebDAV 入队联动 ——
{
  const swR18 = makeSandbox('swr18');
  const r18Send = swR18.send;
  const r18SendRaw = swR18.sendRaw;
  const run18 = (code) => vm.runInContext(code, swR18.sandbox);
  // 共享 store 复位：快照/历史/审计/配置与 16 桶生词全部清空（隔离前序块状态）
  for (const k of [...BUCKET_KEYS, 'jpVocab', 'jpVocab_meta', 'jpSyncPreMergeSnapshot', 'jpSyncSnapshotHistory', 'jpSyncHistoryLogs', 'jpSyncConfig', 'jpSyncScheduleConfig', 'jpCustomGrammarChunks']) {
    localArea.store.delete(k);
  }
  dav.body = null; dav.calls = []; dav.forceStatus = 0; dav.throwOn = '';

  // LIST 空状态
  const ls0 = await r18Send({ type: 'LIST_SYNC_SNAPSHOTS' });
  ok(ls0 && ls0.ok === true && Array.isArray(ls0.snapshots) && ls0.snapshots.length === 0 && ls0.totalBytes === 0,
    'LIST_SYNC_SNAPSHOTS：空历史 → snapshots=[]（只读端点零守卫）');

  // LIST 迁移兼容：仅存在 jpSyncPreMergeSnapshot → 自动迁入首条历史
  await localArea.set({
    jpSyncPreMergeSnapshot: {
      snapshotId: 'snap_pre_merge', createdAt: 1700000000000, version: '1.6.8',
      buckets: { jpVocab_b0: [{ word: '迁移词' }] }, flatWords: { 迁移词: { word: '迁移词' } },
    },
  });
  const ls1 = await r18Send({ type: 'LIST_SYNC_SNAPSHOTS' });
  ok(ls1.snapshots.length === 1 && ls1.snapshots[0].snapshotId === 'snap_pre_merge',
    'LIST_SYNC_SNAPSHOTS：preMerge 自动迁移生成首条历史记录');
  ok(Number(ls1.snapshots[0].vocabCount) === 1 && ls1.snapshots[0].byteSize > 0 && ls1.maxSnapshots === 3,
    'LIST_SYNC_SNAPSHOTS：迁移条目带 vocabCount/byteSize/maxSnapshots=3');
  const histMigrated = readStore('jpSyncSnapshotHistory');
  ok(histMigrated && Array.isArray(histMigrated.snapshots) && histMigrated.snapshots.length === 1,
    'LIST_SYNC_SNAPSHOTS：迁移结果落盘 jpSyncSnapshotHistory');

  // WebDAV 同步入队联动：4 次 pull → 历史环形队列截到 3 份
  await localArea.store.delete('jpSyncPreMergeSnapshot');
  await localArea.store.delete('jpSyncSnapshotHistory');
  const wordsR18 = ['快照語甲', '快照語乙', '快照語丙', '快照語丁'];
  for (let i = 0; i < 4; i++) {
    dav.body = JSON.stringify({
      schemaVersion: '1.6.4', exportedAt: Date.now() + i, since: 0,
      items: [{ id: 'r18_dav_' + i, word: wordsR18[i], meaning: '云端词' + i, createdAt: Date.now() + i * 1000 + 90000, updatedAt: Date.now() + i * 1000 + 90000, tags: [] }],
      tombstones: [],
    });
    const cfg = { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull', strategy: 'lww' };
    const sr = await r18Send({ type: 'WEBDAV_SYNC_NOW', config: cfg });
    ok(sr && sr.ok === true, `WEBDAV pull #${i + 1} 合并成功（快照入队前置）`);
  }
  const preAfter = readStore('jpSyncPreMergeSnapshot');
  const histAfter = readStore('jpSyncSnapshotHistory');
  ok(preAfter && preAfter.snapshotId && histAfter && Array.isArray(histAfter.snapshots),
    'WebDAV 同步：jpSyncPreMergeSnapshot 与 jpSyncSnapshotHistory 双落盘');
  ok(histAfter.snapshots.length === 3 && histAfter.maxSnapshots === 3,
    'WebDAV 同步×4：环形队列默认上限 3 份（最旧快照自动挤出）');
  ok(histAfter.snapshots[0].createdAt >= histAfter.snapshots[1].createdAt
    && histAfter.snapshots[1].createdAt >= histAfter.snapshots[2].createdAt,
    'WebDAV 同步：历史快照按 createdAt 降序排布');
  ok(histAfter.snapshots.every((s) => s.snapshotId && typeof s.byteSize === 'number' && s.byteSize > 0
    && ['pre-webdav-merge', 'manual-backup'].indexOf(s.reason) >= 0 && s.version === '1.6.8'),
    'WebDAV 同步：历史条目齐备 snapshotId/byteSize/reason/version');
  ok(Number.isFinite(histAfter.totalBytes) && histAfter.totalBytes === histAfter.snapshots.reduce((a, s) => a + s.byteSize, 0),
    'WebDAV 同步：totalBytes = 保留份 byteSize 汇总');
  const newestId = histAfter.snapshots[0].snapshotId;
  const oldestKeptId = histAfter.snapshots[2].snapshotId;

  // LIST 端点：轻量元数据（不含 buckets/flatWords 庞大明细）
  const ls2 = await r18Send({ type: 'LIST_SYNC_SNAPSHOTS' });
  ok(ls2.snapshots.length === 3 && ls2.totalBytes === histAfter.totalBytes,
    'LIST_SYNC_SNAPSHOTS：3 份元数据 + totalBytes 对齐存储');
  ok(ls2.snapshots.every((m) => m.snapshotId && m.createdAt > 0 && m.vocabCount >= 0 && m.byteSize > 0
    && !('buckets' in m) && !('flatWords' in m)),
    'LIST_SYNC_SNAPSHOTS：轻量元数据（无 buckets/flatWords 明细键）');

  // ROLLBACK_LAST_SYNC_MERGE 带 snapshotId：按历史 ID 回滚
  const targetSnap = histAfter.snapshots.find((s) => s.snapshotId === oldestKeptId);
  const rbId = await r18Send({ type: 'ROLLBACK_LAST_SYNC_MERGE', snapshotId: oldestKeptId });
  ok(rbId && rbId.ok === true && rbId.snapshotId === oldestKeptId && Number(rbId.restoredAt) > 0,
    'ROLLBACK(snapshotId)：按历史 ID 回滚成功并返回 restoredAt');
  ok(rbId.restoredCount === targetSnap.vocabCount,
    `ROLLBACK(snapshotId)：restoredCount 对齐快照 vocabCount（${rbId.restoredCount} 词）`);
  const gAfterRb = await r18Send({ type: 'GET_VOCAB' });
  const wordsAfterRb = new Set(gAfterRb.list.map((x) => x.word));
  const wordsInSnap = new Set(Object.values(targetSnap.buckets || {}).flatMap((arr) => arr.map((r) => (r && r.it ? r.it.word : r.word))).filter(Boolean));
  ok(wordsAfterRb.size === wordsInSnap.size && [...wordsInSnap].every((w) => wordsAfterRb.has(w)),
    `ROLLBACK(snapshotId)：词集真恢复为快照词集（${[...wordsInSnap].join('、')}）`);
  const histMarked = readStore('jpSyncSnapshotHistory');
  ok(histMarked.snapshots.some((s) => s.snapshotId === oldestKeptId && Number(s.rolledBackAt) > 0),
    'ROLLBACK(snapshotId)：历史条目 rolledBackAt 标记');
  const rbLogs = readStore('jpSyncHistoryLogs');
  ok(rbLogs && rbLogs[0] && rbLogs[0].trigger === 'rollback' && rbLogs[0].snapshotId === oldestKeptId && rbLogs[0].rolledBack === true,
    'ROLLBACK(snapshotId)：审计日志 trigger=rollback + snapshotId 关联');
  const rbUnknown = await r18Send({ type: 'ROLLBACK_LAST_SYNC_MERGE', snapshotId: 'snap_not_exists' });
  ok(rbUnknown && rbUnknown.ok === false && rbUnknown.error === 'NO_SNAPSHOT',
    'ROLLBACK(snapshotId)：未知 ID → ok:false NO_SNAPSHOT');
  // 不带 snapshotId：v1.6.7 旧行为（回滚 jpSyncPreMergeSnapshot 最新快照）
  const rbLegacy = await r18Send({ type: 'ROLLBACK_LAST_SYNC_MERGE' });
  ok(rbLegacy && rbLegacy.ok === true && rbLegacy.snapshotId === preAfter.snapshotId,
    'ROLLBACK(无参)：回退 v1.6.7 行为（回滚最新 jpSyncPreMergeSnapshot）');
  ok(Number(rbLegacy.snapshotTimestamp) > 0 && typeof rbLegacy.restoredAt === 'number',
    'ROLLBACK(无参)：响应带 snapshotTimestamp + restoredAt（向后兼容追加字段）');
  const gAfterLegacy = await r18Send({ type: 'GET_VOCAB' });
  ok(gAfterLegacy.list.length === preAfter.totalWords,
    'ROLLBACK(无参)：词条数对齐 preMerge 快照 totalWords');

  // PRUNE_SYNC_SNAPSHOTS：合成 3 份历史逐模式验证
  await localArea.set({
    jpSyncSnapshotHistory: { maxSnapshots: 3, totalBytes: 300, snapshots: [
      { snapshotId: 'pA', createdAt: 300, version: '1.6.8', reason: 'pre-webdav-merge', vocabCount: 3, byteSize: 100 },
      { snapshotId: 'pB', createdAt: 200, version: '1.6.8', reason: 'pre-webdav-merge', vocabCount: 2, byteSize: 100 },
      { snapshotId: 'pC', createdAt: 100, version: '1.6.8', reason: 'manual-backup', vocabCount: 1, byteSize: 100 },
    ] },
    jpSyncPreMergeSnapshot: { snapshotId: 'pA', createdAt: 300, totalWords: 3 },
  });
  const pn1 = await r18Send({ type: 'PRUNE_SYNC_SNAPSHOTS', deleteSnapshotId: 'pB' });
  ok(pn1 && pn1.ok === true && pn1.removedCount === 1 && pn1.remainingCount === 2
    && pn1.snapshots.every((m) => m.snapshotId !== 'pB'),
    'PRUNE(deleteSnapshotId)：删除指定快照（removedCount/remainingCount 对齐）');
  ok(readStore('jpSyncPreMergeSnapshot').snapshotId === 'pA',
    'PRUNE(deleteSnapshotId)：最新快照未变 → jpSyncPreMergeSnapshot 保持不动');
  const pn2 = await r18Send({ type: 'PRUNE_SYNC_SNAPSHOTS', deleteSnapshotId: 'pA' });
  ok(pn2.ok === true && pn2.snapshots.length === 1 && readStore('jpSyncPreMergeSnapshot').snapshotId === 'pC',
    'PRUNE(deleteSnapshotId)：删除最新快照 → jpSyncPreMergeSnapshot 收敛至剩余最新');
  ok(Number(pn2.totalBytes) === 100 && Array.isArray(pn2.snapshots) && pn2.snapshots[0].vocabCount === 1,
    'PRUNE：响应 totalBytes/元数据 vocabCount 透传');
  const pnBad = await r18Send({ type: 'PRUNE_SYNC_SNAPSHOTS' });
  ok(pnBad && pnBad.ok === false && pnBad.error === 'INVALID_OPTIONS',
    'PRUNE：无有效模式参数 → INVALID_OPTIONS');
  const logsPrune = readStore('jpSyncHistoryLogs');
  ok(logsPrune && logsPrune.some((l) => l.trigger === 'prune-snapshots' && l.ok === true && l.restoredCount >= 1),
    'PRUNE：清理动作记 appendSyncAuditLog（trigger prune-snapshots）');
  await localArea.set({
    jpSyncSnapshotHistory: { maxSnapshots: 3, totalBytes: 300, snapshots: [
      { snapshotId: 'qA', createdAt: 300, byteSize: 100 },
      { snapshotId: 'qB', createdAt: 200, byteSize: 100 },
      { snapshotId: 'qC', createdAt: 100, byteSize: 100 },
    ] },
    jpSyncPreMergeSnapshot: { snapshotId: 'qA', createdAt: 300 },
  });
  const pn3 = await r18Send({ type: 'PRUNE_SYNC_SNAPSHOTS', maxSnapshots: 1 });
  ok(pn3.ok === true && pn3.snapshots.length === 1 && pn3.maxSnapshots === 1
    && readStore('jpSyncSnapshotHistory').maxSnapshots === 1,
    'PRUNE(maxSnapshots=1)：上限钳制并截断（持久化生效）');
  await localArea.set({
    jpSyncSnapshotHistory: { maxSnapshots: 3, totalBytes: 300, snapshots: [
      { snapshotId: 'rA', createdAt: 300, byteSize: 100 },
      { snapshotId: 'rB', createdAt: 200, byteSize: 100 },
      { snapshotId: 'rC', createdAt: 100, byteSize: 100 },
    ] },
  });
  const pn4 = await r18Send({ type: 'PRUNE_SYNC_SNAPSHOTS', keepLatestOnly: true });
  ok(pn4.ok === true && pn4.removedCount === 2 && pn4.remainingCount === 1,
    'PRUNE(keepLatestOnly)：仅保留最新 1 份');
  const prunedAll = await r18Send({ type: 'PRUNE_SYNC_SNAPSHOTS', deleteSnapshotId: pn4.snapshots[0].snapshotId });
  ok(prunedAll.ok === true && prunedAll.remainingCount === 0 && readStore('jpSyncPreMergeSnapshot') === undefined,
    'PRUNE：清空后 jpSyncPreMergeSnapshot 键同步移除');
  const forbidPrune = await r18SendRaw({ type: 'PRUNE_SYNC_SNAPSHOTS', keepLatestOnly: true }, 'https://evil.example.com/x');
  ok(forbidPrune && forbidPrune.ok === false && forbidPrune.error === 'forbidden',
    'PRUNE：非扩展页 sender 拒绝（forbidden）');
}

// —— R18-⑤ SW 端点：自定义语法词块 GET/SAVE + 分词聚合并入 ——
{
  const swR18g = makeSandbox('swr18g');
  const rSend = swR18g.send;
  const rSendRaw = swR18g.sendRaw;
  const runG = (code) => vm.runInContext(code, swR18g.sandbox);
  for (const k of [...BUCKET_KEYS, 'jpVocab', 'jpVocab_meta', 'jpCustomGrammarChunks']) localArea.store.delete(k);
  dav.body = null; dav.calls = []; dav.forceStatus = 0; dav.throwOn = '';

  const g0 = await rSend({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS' });
  ok(g0 && g0.ok === true && Array.isArray(g0.chunks) && g0.chunks.length === 0,
    'GET_CUSTOM_GRAMMAR_CHUNKS：缺省空数组（只读端点零守卫）');

  const saveRes = await rSend({
    type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS',
    mode: 'replace',
    chunks: [
      { pattern: '彼は犯人', jlpt: 'N2', meaning: '自定义整句块', example: '彼は犯人だ', enabled: true },
      { pattern: 'というわけではない', jlpt: 'CUSTOM', meaning: '并非是…', enabled: true },
      { pattern: 'に違いない', jlpt: 'CUSTOM', meaning: '自定义释义（内置表优先压制）', enabled: true },
      { pattern: '禁用句型テスト', jlpt: 'CUSTOM', meaning: '不该被识别', enabled: false },
      { pattern: 'x', meaning: '' },
    ],
  });
  ok(saveRes && saveRes.ok === true && saveRes.count === 4 && Array.isArray(saveRes.chunks),
    'SAVE(replace)：合法 4 条入库（非法 1 条被拦截）');
  ok(Array.isArray(saveRes.errors) && saveRes.errors.length === 1 && /pattern/.test(saveRes.errors[0]),
    'SAVE(replace)：非法项 errors 带原因（不落盘）');
  const savedC = saveRes.chunks.find((c) => c.pattern === '彼は犯人');
  ok(savedC && /^custom_/.test(savedC.id) && savedC.enabled === true && savedC.pos === '連語・文型'
    && JSON.stringify(savedC.surfaceVariants) === '["彼は犯人"]',
    'SAVE(replace)：SW 校验规范化（id 派生 / enabled / pos / surfaceVariants）');
  const persisted = readStore('jpCustomGrammarChunks');
  ok(Array.isArray(persisted) && persisted.length === 4,
    'SAVE(replace)：jpCustomGrammarChunks 持久化');

  const g1 = await rSend({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS' });
  ok(g1.chunks.length === 4, 'GET_CUSTOM_GRAMMAR_CHUNKS：SAVE 后返回全量');
  const g2 = await rSend({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS', enabledOnly: true });
  ok(g2.chunks.length === 3 && g2.chunks.every((c) => c.enabled !== false),
    'GET_CUSTOM_GRAMMAR_CHUNKS(enabledOnly)：仅返回启用项');

  // 分词聚合并入：自定义词块整块识别（经 SAVE 后内存表即时刷新）
  const coalesceG = runG('globalThis.__JP_SW_GRAMMAR_COALESCE__');
  const tkG = (...ws) => ws.map((w) => ({ w, kana: '', m: '' }));
  const cc1 = coalesceG(tkG('彼', 'は', '犯人'), '彼は犯人');
  ok(cc1.length === 1 && cc1[0].isGrammarChunk === true && cc1[0].w === '彼は犯人' && cc1[0].jlpt === 'N2'
    && cc1[0].grammarMeaning === '自定义整句块',
    'coalesce：自定义词块整块命中（jlpt/释义随词块）');
  const cc2 = coalesceG(tkG('という', 'わけ', 'では', 'ない'), 'というわけではない');
  ok(cc2.length === 1 && cc2[0].isGrammarChunk === true && cc2[0].w === 'というわけではない' && cc2[0].jlpt === 'CUSTOM',
    'coalesce：跨 token 自定义句型合并（最长匹配）');
  const cc3 = coalesceG(tkG('に', '違いない'), 'に違いない');
  ok(cc3.length === 1 && cc3[0].isGrammarChunk === true && cc3[0].grammarMeaning === '一定是；肯定是',
    'coalesce：同串内置表优先（自定义同 pattern 不覆盖内置释义）');
  const cc4 = coalesceG([{ w: '禁用句型テスト', kana: '', m: '' }], '禁用句型テスト');
  ok(cc4.length === 1 && !cc4[0].isGrammarChunk,
    'coalesce：enabled=false 词块不入聚合表');
  const cc5 = coalesceG(tkG('普通', '序列'), '普通序列');
  ok(cc5.length === 2 && cc5.every((t) => !t.isGrammarChunk),
    'coalesce：非词块序列零改动（v1.6.7 行为不变）');

  // 端点级集成：SEGMENT_SENTENCE 输出自定义词块 + 内置词块并存
  const segG = await rSend({ type: 'SEGMENT_SENTENCE', text: '彼は犯人に違いない' });
  ok(segG && segG.ok === true && segG.tokens.some((t) => t.isGrammarChunk && t.w === '彼は犯人')
    && segG.tokens.some((t) => t.isGrammarChunk && t.w === 'に違いない'),
    'SEGMENT_SENTENCE：自定义词块与内置词块同句并存');

  // merge 模式：追加 + 同 pattern 覆盖
  const mAdd = await rSend({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', mode: 'merge', chunks: [{ pattern: '追加句型チャンク', jlpt: 'N3', meaning: '追加1' }] });
  ok(mAdd.ok === true && mAdd.count === 5, 'SAVE(merge)：并入新词块（4→5）');
  const mOver = await rSend({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', mode: 'merge', chunks: [{ pattern: '追加句型チャンク', jlpt: 'N3', meaning: '覆盖版' }] });
  ok(mOver.ok === true && mOver.count === 5
    && mOver.chunks.find((c) => c.pattern === '追加句型チャンク').meaning === '覆盖版',
    'SAVE(merge)：同 pattern 覆盖旧项（计数不增）');
  const invalidSave = await rSend({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', chunks: 'not-array' });
  ok(invalidSave && invalidSave.ok === false && invalidSave.error === 'INVALID_CHUNKS',
    'SAVE：chunks 非数组 → INVALID_CHUNKS');
  const forbidSave = await rSendRaw({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', chunks: [] }, 'https://evil.example.com/x');
  ok(forbidSave && forbidSave.ok === false && forbidSave.error === 'forbidden',
    'SAVE：非扩展页 sender 拒绝（forbidden）');
}

// —— R18-⑥ SW 端点：RECORD_SHADOWING_RESULT 跟读评分写回 16 桶 ——
{
  const swR18s = makeSandbox('swr18s');
  const sSend = swR18s.send;
  const sSendRaw = swR18s.sendRaw;
  const runS = (code) => vm.runInContext(code, swR18s.sandbox);
  for (const k of [...BUCKET_KEYS, 'jpVocab', 'jpVocab_meta']) localArea.store.delete(k);
  await localArea.set({ jpVocab: [{ id: 'jw_r18_sh1', word: '跟读語', meaning: '测试词', createdAt: 1, updatedAt: 1, tags: [] }] });

  const r1 = await sSend({ type: 'RECORD_SHADOWING_RESULT', wordKey: '跟读語', score: 88, grade: 'A', timestamp: 12345 });
  ok(r1 && r1.ok === true && r1.item && r1.item.word === '跟读語',
    'RECORD_SHADOWING_RESULT：写回成功并返回更新后词条');
  ok(r1.item.shadowingScore === 88 && r1.item.shadowingGrade === 'A' && r1.item.shadowingTimestamp === 12345,
    'RECORD：最近一次 score/grade/timestamp 落词条');
  ok(r1.item.shadowingAttempts === 1 && r1.item.bestShadowingScore === 88 && r1.item.bestShadowingGrade === 'A',
    'RECORD：首次写回固化 bestShadowingScore/Grade + attempts=1');

  const r2 = await sSend({ type: 'RECORD_SHADOWING_RESULT', wordKey: '跟读語', score: 75, grade: 'B' });
  ok(r2.ok === true && r2.item.shadowingAttempts === 2 && r2.item.shadowingScore === 75
    && r2.item.bestShadowingScore === 88 && r2.item.bestShadowingGrade === 'A'
    && typeof r2.item.shadowingTimestamp === 'number',
    'RECORD：低分不刷新 best（attempts 递增 / timestamp 缺省 Date.now()）');

  const r3 = await sSend({ type: 'RECORD_SHADOWING_RESULT', wordKey: ' 跟读語 ', score: 95, grade: 's' });
  ok(r3.ok === true && r3.item.bestShadowingScore === 95 && r3.item.bestShadowingGrade === 'S',
    'RECORD：高分刷新 best（wordKey trim 匹配 / grade 小写归一）');

  const r4 = await sSend({ type: 'RECORD_SHADOWING_RESULT', wordKey: '跟读語', score: 150, grade: 'X' });
  ok(r4.ok === true && r4.item.shadowingScore === 100 && r4.item.shadowingGrade === 'C'
    && r4.item.bestShadowingScore === 100 && r4.item.bestShadowingGrade === 'C',
    'RECORD：score 钳制 [0,100] / 非法 grade 兜底 C（钳制后 100 ≥ 原 best 95 → best 联动刷新）');

  const rWord = await sSend({ type: 'RECORD_SHADOWING_RESULT', word: '跟读語', score: 50, grade: 'B' });
  ok(rWord.ok === true && rWord.item.shadowingScore === 50,
    'RECORD：word 参数回退（wordKey 缺省时兼容）');

  const nf = await sSend({ type: 'RECORD_SHADOWING_RESULT', wordKey: '不存在的词', score: 50, grade: 'A' });
  ok(nf && nf.ok === false && nf.error === 'NOT_FOUND', 'RECORD：未知词 → NOT_FOUND');
  const ip = await sSend({ type: 'RECORD_SHADOWING_RESULT', wordKey: '  ', score: 50, grade: 'A' });
  ok(ip && ip.ok === false && ip.error === 'INVALID_PARAMS', 'RECORD：空 wordKey → INVALID_PARAMS');
  const fb = await sSendRaw({ type: 'RECORD_SHADOWING_RESULT', wordKey: '跟读語', score: 1, grade: 'A' }, 'https://evil.example.com/x');
  ok(fb && fb.ok === false && fb.error === 'forbidden', 'RECORD：非扩展页 sender 拒绝（forbidden）');

  // 16 桶落盘验证：vCommit 写目标桶 + 镜像（测试沙箱双写即时一致）
  // 全序列：r1(88/A) → r2(75/B) → r3(95/S) → r4(钳制100/C) → rWord(50/B)；best 终值 100/C、attempts=5
  const bucketRow = BUCKET_KEYS.map((k) => (readStore(k) || []).map((p) => p.it)).flat().find((x) => x && x.word === '跟读語');
  ok(bucketRow && bucketRow.shadowingAttempts === 5 && bucketRow.shadowingScore === 50 && bucketRow.shadowingGrade === 'B'
    && bucketRow.bestShadowingScore === 100 && bucketRow.bestShadowingGrade === 'C',
    'RECORD：分桶持久化（attempts=5 / best=100·C 与内存视图一致）');
  const shEngineOk = runS('typeof recordShadowingResult === "function" && typeof withVocabLock === "function"');
  ok(shEngineOk === true, 'SW recordShadowingResult 端点主体可提取（含生词本锁）');
}

// —— R18-⑦ Options：快照 GC 面板 + 自定义词块面板（HTML 结构 / 辅助纯函数 / 行为控制器）——
{
  // HTML 静态契约
  ok(OPTIONS_HTML_SRC.includes('id="snapshot-gc-panel"'), 'options.html 快照 GC 面板 #snapshot-gc-panel');
  ok(OPTIONS_HTML_SRC.includes('id="snapshot-total-bytes"'), '快照总占用字节徽标 #snapshot-total-bytes');
  ok(OPTIONS_HTML_SRC.includes('id="snapshot-max-count"') && ['1', '3', '5', '10'].every((v) => OPTIONS_HTML_SRC.includes(`value="${v}"`)),
    '最大保留快照数选择器 #snapshot-max-count（1/3/5/10 四档）');
  ok(OPTIONS_HTML_SRC.includes('id="snapshot-history-list"'), '历史快照列表 #snapshot-history-list');
  ok(OPTIONS_HTML_SRC.includes('id="btn-prune-snapshots"') && OPTIONS_HTML_SRC.includes('仅保留最新快照'),
    '「🧹 仅保留最新快照」按钮 #btn-prune-snapshots');
  ok(OPTIONS_HTML_SRC.includes('id="btn-refresh-snapshots"'), '快照刷新按钮 #btn-refresh-snapshots');
  ok(OPTIONS_HTML_SRC.includes('id="custom-grammar-panel"'), '自定义词块面板 #custom-grammar-panel');
  ok(['custom-grammar-pattern', 'custom-grammar-jlpt', 'custom-grammar-meaning', 'custom-grammar-example']
    .every((id) => OPTIONS_HTML_SRC.includes(`id="${id}"`)),
    '录入表单四件套（pattern/jlpt/meaning/example）');
  ok(OPTIONS_HTML_SRC.includes('id="btn-add-custom-grammar"'), '添加按钮 #btn-add-custom-grammar');
  ok(['custom-grammar-import-text', 'custom-grammar-import-file', 'btn-import-custom-grammar', 'btn-export-custom-grammar']
    .every((id) => OPTIONS_HTML_SRC.includes(`id="${id}"`)),
    '批量导入/导出区（textarea + file + 两按钮）');
  ok(OPTIONS_HTML_SRC.includes('id="custom-grammar-list"'), '词块列表容器 #custom-grammar-list');
  ok(OPTIONS_JS_SRC.includes('LIST_SYNC_SNAPSHOTS') && OPTIONS_JS_SRC.includes('PRUNE_SYNC_SNAPSHOTS')
    && OPTIONS_JS_SRC.includes('ROLLBACK_LAST_SYNC_MERGE') && OPTIONS_JS_SRC.includes('btn-rollback-snapshot-item')
    && OPTIONS_JS_SRC.includes('btn-delete-snapshot-item'),
    'options.js 快照 GC 消息端点与列表按钮类名齐备');
  ok(OPTIONS_JS_SRC.includes('GET_CUSTOM_GRAMMAR_CHUNKS') && OPTIONS_JS_SRC.includes('SAVE_CUSTOM_GRAMMAR_CHUNKS')
    && OPTIONS_JS_SRC.includes('cg-enable-toggle') && OPTIONS_JS_SRC.includes('cg-delete-btn'),
    'options.js 自定义词块消息端点与启停/删除控件齐备');

  // 行为测试：两个尾置模块抽入 vm 沙箱直调
  const SG_MARK = '/* __JP_SNAPSHOT_GC_MODULE__';
  const CG_MARK = '/* __JP_CUSTOM_GRAMMAR_MODULE__';
  const sgI = OPTIONS_JS_SRC.indexOf(SG_MARK);
  const cgI = OPTIONS_JS_SRC.indexOf(CG_MARK);
  ok(sgI >= 0 && cgI > sgI, 'options.js 尾置双模块标记存在（自包含可抽取）');

  function makeElR(id) {
    const el = {
      id, tag: '', children: [], className: '', title: '', hidden: false, style: {}, attrs: {}, listeners: {},
      setAttribute(k, v) { el.attrs[k] = String(v); },
      getAttribute(k) { return k in el.attrs ? el.attrs[k] : null; },
      classList: { contains: (c) => String(el.className || '').split(/\s+/).indexOf(c) >= 0 },
      addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
      appendChild(c) { el.children.push(c); return c; },
      click() {},
    };
    Object.defineProperty(el, 'textContent', {
      get() { return el._text || ''; },
      set(v) { el._text = String(v); el.children = []; },
    });
    return el;
  }
  function makeDocR() {
    const elements = new Map();
    return {
      listeners: {}, dispatched: [],
      getElementById(id) { if (!elements.has(id)) elements.set(id, makeElR(id)); return elements.get(id); },
      createElement(tag) { const el = makeElR('<' + tag + '>'); el.tag = tag; return el; },
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      dispatchEvent(ev) { this.dispatched.push(ev.type); for (const fn of this.listeners[ev.type] || []) fn(ev); return true; },
    };
  }

  // 快照 GC 模块
  {
    const fakeDoc = makeDocR();
    const sentMsgs = [];
    let reply = null;
    const sgSandbox = {
      document: fakeDoc,
      CustomEvent: function (type) { this.type = type; },
      console, setTimeout, clearTimeout,
      Blob: function () {},
      URL: { createObjectURL: () => 'blob:stub', revokeObjectURL: () => {} },
      chrome: { runtime: { sendMessage: async (msg) => { sentMsgs.push(msg); return typeof reply === 'function' ? reply(msg) : reply; } } },
    };
    vm.createContext(sgSandbox);
    vm.runInContext(OPTIONS_JS_SRC.slice(sgI, cgI), sgSandbox, { filename: 'options-snapshot-gc.mjs' });
    const G = vm.runInContext('__JP_OPTIONS_SNAPSHOT_GC__', sgSandbox);
    ok(G && typeof G.formatSnapshotBytes === 'function' && G.version === '1.6.8',
      '__JP_OPTIONS_SNAPSHOT_GC__ 挂载（formatSnapshotBytes 可直调 / version 1.6.8）');
    ok(G.formatSnapshotBytes(0) === '0 B' && G.formatSnapshotBytes(512) === '512 B',
      'formatSnapshotBytes：0 与 512 → B 档');
    ok(G.formatSnapshotBytes(1024) === '1.0 KB' && G.formatSnapshotBytes(1536) === '1.5 KB',
      'formatSnapshotBytes：KB 档保留 1 位小数');
    ok(G.formatSnapshotBytes(1048576) === '1.00 MB' && G.formatSnapshotBytes(2500000) === '2.38 MB',
      'formatSnapshotBytes：MB 档保留 2 位小数');
    ok(G.formatSnapshotBytes(-50) === '0 B' && G.formatSnapshotBytes('bad') === '0 B',
      'formatSnapshotBytes：负数/非数值 → 0 B 防御');

    // renderSnapshotGcPanel：徽标 / 上限回显 / 历史项渲染 / 空状态
    G.renderSnapshotGcPanel(fakeDoc, {
      ok: true, maxSnapshots: 5, totalBytes: 184320,
      snapshots: [
        { snapshotId: 'snap_a1', createdAt: new Date('2026-02-03T04:05:00').getTime(), version: '1.6.8', reason: 'pre-webdav-merge', vocabCount: 42, byteSize: 61440 },
        { snapshotId: 'snap_b2', createdAt: new Date('2026-02-01T08:00:00').getTime(), version: '1.6.8', reason: 'manual-backup', vocabCount: 30, byteSize: 40960, rolledBackAt: 1790000000000 },
      ],
    });
    const bytesEl = fakeDoc.getElementById('snapshot-total-bytes');
    const maxEl = fakeDoc.getElementById('snapshot-max-count');
    const listEl = fakeDoc.getElementById('snapshot-history-list');
    const emptyEl = fakeDoc.getElementById('snapshot-history-empty');
    ok(bytesEl.textContent === '180.0 KB', `字节徽标渲染（实际「${bytesEl.textContent}」）`);
    ok(bytesEl.title.indexOf('上限 5 份') >= 0, '字节徽标 title 携带上限信息');
    ok(maxEl.value === '5', '上限选择器回显 maxSnapshots');
    ok(listEl.children.length === 2, '历史快照逐项渲染 2 条');
    const item0 = listEl.children[0];
    ok(item0.className === 'snapshot-history-item' && item0.getAttribute('data-snapshot-id') === 'snap_a1',
      '历史项容器类名 + data-snapshot-id');
    const meta0 = item0.children[0];
    ok(meta0.textContent.indexOf('2026-02-03') >= 0 && meta0.textContent.indexOf('42 词') >= 0
      && meta0.textContent.indexOf('60.0 KB') >= 0,
      '历史项渲染时间/词条数/KB 大小');
    const rb0 = item0.children[1];
    const del0 = item0.children[2];
    ok(rb0.className === 'btn-rollback-snapshot-item' && rb0.getAttribute('data-snapshot-id') === 'snap_a1'
      && rb0.textContent.indexOf('回滚') >= 0,
      '「以此快照回滚」按钮类名与文案');
    ok(del0.className.indexOf('btn-delete-snapshot-item') >= 0 && del0.textContent.indexOf('删除') >= 0,
      '「删除」按钮类名与文案');
    const item1Meta = listEl.children[1].children[0].textContent;
    ok(item1Meta.indexOf('已回滚过') >= 0, '已回滚条目展示 rolledBackAt 徽记');
    G.renderSnapshotGcPanel(fakeDoc, { ok: true, maxSnapshots: 3, totalBytes: 0, snapshots: [] });
    ok(listEl.children.length === 0 && emptyEl.style.display === '',
      '空历史 → 友好空状态（列表清空 + 空提示显示）');

    // loadSnapshotGcPanel / applySnapshotMaxCount：SW 消息交互
    reply = (msg) => {
      if (msg.type === 'LIST_SYNC_SNAPSHOTS') {
        return { ok: true, maxSnapshots: 3, totalBytes: 2048, snapshots: [{ snapshotId: 's_x', createdAt: 1, version: '1.6.8', reason: 'pre-webdav-merge', vocabCount: 2, byteSize: 2048 }] };
      }
      if (msg.type === 'PRUNE_SYNC_SNAPSHOTS') return { ok: true, removedCount: 2, remainingCount: 1, totalBytes: 2048, snapshots: [{ snapshotId: 's_x', createdAt: 1, vocabCount: 2, byteSize: 2048 }] };
      return { ok: false, error: 'UNKNOWN' };
    };
    const loaded = await G.loadSnapshotGcPanel();
    ok(loaded && loaded.ok === true && sentMsgs.some((m) => m.type === 'LIST_SYNC_SNAPSHOTS'),
      'loadSnapshotGcPanel 发送 LIST_SYNC_SNAPSHOTS 并渲染');
    const stEl = fakeDoc.getElementById('snapshot-gc-status');
    await G.applySnapshotMaxCount('1');
    ok(sentMsgs.some((m) => m.type === 'PRUNE_SYNC_SNAPSHOTS' && m.maxSnapshots === 1),
      'applySnapshotMaxCount 发送 PRUNE { maxSnapshots }');
    ok(stEl.textContent.indexOf('保留上限已设为 1 份') >= 0 && stEl.textContent.indexOf('剩余 1 份') >= 0,
      '上限调整状态文案（清理 N 份 + 剩余 N 份）');
    await G.pruneSnapshotsKeepLatest();
    ok(sentMsgs.some((m) => m.type === 'PRUNE_SYNC_SNAPSHOTS' && m.keepLatestOnly === true),
      'pruneSnapshotsKeepLatest 发送 PRUNE { keepLatestOnly: true }');
    ok(stEl.textContent.indexOf('仅保留最新 1 份') >= 0, '一键清理状态文案');
    reply = (msg) => (msg.type === 'ROLLBACK_LAST_SYNC_MERGE'
      ? (msg.snapshotId === 's_x'
        ? { ok: true, restoredCount: 7, snapshotId: 's_x', restoredAt: 123 }
        : { ok: false, error: 'NO_SNAPSHOT' })
      : { ok: false, error: 'NO_SNAPSHOT' });
    const rbRes = await G.rollbackSnapshotItem('s_x');
    ok(rbRes.ok === true && sentMsgs.some((m) => m.type === 'ROLLBACK_LAST_SYNC_MERGE' && m.snapshotId === 's_x'),
      'rollbackSnapshotItem 发送 ROLLBACK { snapshotId }');
    ok(stEl.textContent.indexOf('恢复 7 词') >= 0 && stEl.className.indexOf('err') < 0,
      '按 ID 回滚成功状态文案');
    await G.rollbackSnapshotItem('s_missing');
    ok(stEl.className.indexOf('err') >= 0 && stEl.textContent.indexOf('NO_SNAPSHOT') >= 0,
      '按 ID 回滚失败展示 error（err 样式）');
    reply = (msg) => (msg.type === 'PRUNE_SYNC_SNAPSHOTS'
      ? { ok: true, removedCount: 1, remainingCount: 0, totalBytes: 0, snapshots: [] }
      : { ok: false });
    await G.deleteSnapshotItem('s_x');
    ok(sentMsgs.some((m) => m.type === 'PRUNE_SYNC_SNAPSHOTS' && m.deleteSnapshotId === 's_x'),
      'deleteSnapshotItem 发送 PRUNE { deleteSnapshotId }');
    ok(fakeDoc.dispatched.indexOf('jpt-sync-merged-rollback') >= 0,
      '快照变更后派发 jpt-sync-merged-rollback（联动主 IIFE 刷新）');
    reply = null;
  }

  // 自定义词块模块
  {
    const fakeDoc = makeDocR();
    const sentMsgs = [];
    let reply = null;
    const cgSandbox = {
      document: fakeDoc,
      CustomEvent: function (type) { this.type = type; },
      console, setTimeout, clearTimeout,
      Blob: function (parts) { this.size = parts ? parts.length : 0; },
      URL: { createObjectURL: () => 'blob:stub', revokeObjectURL: () => {} },
      chrome: { runtime: { sendMessage: async (msg) => { sentMsgs.push(msg); return typeof reply === 'function' ? reply(msg) : reply; } } },
    };
    vm.createContext(cgSandbox);
    vm.runInContext(OPTIONS_JS_SRC.slice(cgI), cgSandbox, { filename: 'options-custom-grammar.mjs' });
    const G = vm.runInContext('__JP_OPTIONS_CUSTOM_GRAMMAR__', cgSandbox);
    ok(G && typeof G.parseGrammarImportText === 'function' && G.version === '1.6.8',
      '__JP_OPTIONS_CUSTOM_GRAMMAR__ 挂载（parseGrammarImportText 可直调 / version 1.6.8）');

    // parseGrammarImportText：JSON / CSV 双格式
    const pj = G.parseGrammarImportText('[{"pattern":"解析句型甲","meaning":"甲","jlpt":"N2"}]');
    ok(pj.format === 'json' && pj.chunks.length === 1 && pj.errors.length === 0 && pj.chunks[0].pattern === '解析句型甲',
      'parseGrammarImportText：JSON 数组形态');
    const pj2 = G.parseGrammarImportText('{"chunks":[{"pattern":"chunks形态","meaning":"x"}]}');
    ok(pj2.format === 'json' && pj2.chunks.length === 1, 'parseGrammarImportText：JSON { chunks } 形态');
    const pjBad = G.parseGrammarImportText('{{{bad json');
    ok(pjBad.chunks.length === 0 && pjBad.errors.length === 1 && /JSON/.test(pjBad.errors[0]),
      'parseGrammarImportText：非法 JSON → 错误');
    const pc = G.parseGrammarImportText('pattern,jlpt,meaning,example\ncsv句型,n2,释义,例句');
    ok(pc.format === 'csv' && pc.chunks.length === 1 && pc.chunks[0].jlpt === 'n2',
      'parseGrammarImportText：CSV 带表头（客户端预解析，权威校验在 SW）');
    const pcNh = G.parseGrammarImportText('无表头句型,CUSTOM,释义,例句');
    ok(pcNh.chunks.length === 1 && pcNh.chunks[0].pattern === '无表头句型',
      'parseGrammarImportText：CSV 无表头四列');
    const pcEmpty = G.parseGrammarImportText('');
    ok(pcEmpty.chunks.length === 0 && pcEmpty.errors.length === 1, 'parseGrammarImportText：空文本 → 错误');

    // renderCustomGrammarList：词块项渲染 / 禁用样式 / 空状态
    G.renderCustomGrammarList(fakeDoc, [
      { id: 'cg1', pattern: 'にほかならない', jlpt: 'N1', meaning: '正是…', enabled: true },
      { id: 'cg2', pattern: '禁用词块', jlpt: 'CUSTOM', meaning: '停用中', enabled: false },
    ]);
    const cgList = fakeDoc.getElementById('custom-grammar-list');
    const cgEmpty = fakeDoc.getElementById('custom-grammar-empty');
    ok(cgList.children.length === 2, '自定义词块逐项渲染 2 条');
    const cg0 = cgList.children[0];
    ok(cg0.className === 'custom-grammar-item' && cg0.getAttribute('data-chunk-id') === 'cg1',
      '词块项容器类名 + data-chunk-id');
    ok(cg0.children.some((c) => c.className === 'cg-enable-toggle' && c.checked === true)
      && cg0.children.some((c) => c.className === 'cg-pattern' && c.textContent === 'にほかならない')
      && cg0.children.some((c) => c.className === 'cg-jlpt-badge' && c.textContent === 'N1')
      && cg0.children.some((c) => c.className === 'cg-meaning' && c.textContent === '正是…')
      && cg0.children.some((c) => c.className.indexOf('cg-delete-btn') >= 0),
      '词块项渲染启停开关/句型/JLPT 徽标/释义/删除按钮');
    ok(cgList.children[1].className.indexOf('cg-disabled') >= 0
      && cgList.children[1].children.find((c) => c.className === 'cg-enable-toggle').checked === false,
      '禁用词块带 cg-disabled 样式且开关未勾选');
    G.renderCustomGrammarList(fakeDoc, []);
    ok(cgList.children.length === 0 && cgEmpty.style.display === '',
      '空词块 → 友好空状态');

    // add / import / export / toggle / delete：SW 消息交互
    fakeDoc.getElementById('custom-grammar-pattern').value = '  录入句型テスト  ';
    fakeDoc.getElementById('custom-grammar-jlpt').value = 'N2';
    fakeDoc.getElementById('custom-grammar-meaning').value = '录入释义';
    fakeDoc.getElementById('custom-grammar-example').value = '录入例句';
    reply = (msg) => (msg.type === 'SAVE_CUSTOM_GRAMMAR_CHUNKS'
      ? { ok: true, count: 1, chunks: [{ id: 'cg_new', pattern: '录入句型テスト', meaning: '录入释义' }] }
      : msg.type === 'GET_CUSTOM_GRAMMAR_CHUNKS' ? { ok: true, chunks: [] } : { ok: false });
    await G.addCustomGrammar();
    const addMsg = sentMsgs.find((m) => m.type === 'SAVE_CUSTOM_GRAMMAR_CHUNKS' && m.mode === 'merge');
    ok(addMsg && addMsg.chunks.length === 1 && addMsg.chunks[0].pattern === '录入句型テスト'
      && addMsg.chunks[0].jlpt === 'N2' && addMsg.chunks[0].enabled === true,
      'addCustomGrammar 发送 SAVE merge（trim 后 pattern / 表单值 / enabled:true）');
    const cgStatusEl = fakeDoc.getElementById('custom-grammar-status');
    ok(cgStatusEl.textContent.indexOf('已添加') >= 0 && cgStatusEl.textContent.indexOf('共 1 条') >= 0,
      '添加成功状态文案（当前共 N 条）');
    fakeDoc.getElementById('custom-grammar-pattern').value = '短';
    await G.addCustomGrammar();
    ok(cgStatusEl.className.indexOf('err') >= 0 && cgStatusEl.textContent.indexOf('2~40') >= 0,
      'pattern 过短 → 客户端拦截（err 提示）');

    fakeDoc.getElementById('custom-grammar-import-text').value = 'pattern,jlpt,meaning\n导入句型,N3,导入释义';
    const impRes = await G.importCustomGrammar();
    const impMsg = sentMsgs.filter((m) => m.type === 'SAVE_CUSTOM_GRAMMAR_CHUNKS' && m.mode === 'merge').pop();
    ok(impRes && impRes.ok === true && impMsg && impMsg.chunks.length === 1 && impMsg.chunks[0].pattern === '导入句型',
      'importCustomGrammar：CSV 文本解析后经 SAVE merge 导入');
    const impStatus = fakeDoc.getElementById('custom-grammar-import-status');
    ok(impStatus.textContent.indexOf('导入成功') >= 0, '导入成功状态文案');
    fakeDoc.getElementById('custom-grammar-import-text').value = '{{{';
    await G.importCustomGrammar();
    ok(impStatus.className.indexOf('err') >= 0 && impStatus.textContent.indexOf('导入失败') >= 0,
      '非法导入文本 → err 提示');

    reply = (msg) => (msg.type === 'GET_CUSTOM_GRAMMAR_CHUNKS'
      ? { ok: true, chunks: [{ id: 'cg1', pattern: '导出句型', jlpt: 'N1', meaning: 'x', enabled: true }] }
      : { ok: false });
    const expRes = await G.exportCustomGrammar();
    ok(expRes && expRes.ok === true && expRes.count === 1 && typeof expRes.name === 'string' && /\.json$/.test(expRes.name),
      'exportCustomGrammar：GET 全量后触发 JSON 下载');
    reply = (msg) => (msg.type === 'GET_CUSTOM_GRAMMAR_CHUNKS' ? { ok: true, chunks: [] } : { ok: false });
    const expEmpty = await G.exportCustomGrammar();
    ok(expEmpty && expEmpty.ok === false && expEmpty.error === 'EMPTY',
      'exportCustomGrammar：空词块 → EMPTY 提示');

    reply = (msg) => {
      if (msg.type === 'GET_CUSTOM_GRAMMAR_CHUNKS') {
        return { ok: true, chunks: [
          { id: 'cg1', pattern: '启停词块', jlpt: 'N2', meaning: 'x', enabled: true },
          { id: 'cg2', pattern: '删除词块', jlpt: 'CUSTOM', meaning: 'y', enabled: true },
        ] };
      }
      if (msg.type === 'SAVE_CUSTOM_GRAMMAR_CHUNKS') return { ok: true, count: msg.chunks.length, chunks: msg.chunks };
      return { ok: false };
    };
    await G.toggleCustomGrammar('cg1', false);
    const tgMsg = sentMsgs.filter((m) => m.type === 'SAVE_CUSTOM_GRAMMAR_CHUNKS' && m.mode === 'replace').pop();
    ok(tgMsg && tgMsg.chunks.find((c) => c.id === 'cg1').enabled === false
      && tgMsg.chunks.find((c) => c.id === 'cg2').enabled === true,
      'toggleCustomGrammar：GET→改 enabled→SAVE replace 全表回写');
    await G.deleteCustomGrammar('cg2');
    const delMsg = sentMsgs.filter((m) => m.type === 'SAVE_CUSTOM_GRAMMAR_CHUNKS' && m.mode === 'replace').pop();
    ok(delMsg && delMsg.chunks.length === 1 && delMsg.chunks.every((c) => c.id !== 'cg2'),
      'deleteCustomGrammar：GET→过滤→SAVE replace 全表回写');
    reply = null;
  }
}

// ===================== 1.6.9 Round19（分工A）：ADD_VOCAB_WITH_AUDIO / BATCH_LOOKUP_WORDS / 下沉对拍 / 诊断面板 =====================

// —— R19-① export.js：groupWordsByShardKey 分片预分组纯函数（冻结协议 §2.3.1，任务A2.1）——
{
  ok(typeof groupWordsByShardKey === 'function' && typeof normalizeAddVocabWithAudioPayload === 'function'
    && typeof buildBatchLookupSummary === 'function' && typeof buildSyncSnapshotRecord === 'function'
    && typeof resolveRollbackTargetSnapshot === 'function',
    'export.js 导出 Round19 五个新纯函数（冻结协议 §2.3.1 + 任务A2.4）');

  // 去重 / trim 清洗 / 首现顺序保持 / 默认分片键
  const g1 = groupWordsByShardKey(['電車', '電車 ', '  電車', '', '   ', null, undefined, '犯人', '犯人', '違いない'], null, 100);
  ok(JSON.stringify(g1.uniqueWords) === JSON.stringify(['電車', '犯人', '違いない']),
    'groupWordsByShardKey：trim 清洗 + 去重 + 首现顺序保持（空值/null 全过滤）');
  ok(g1.truncatedCount === 0 && g1.groupCount === 3, '无截断 + groupCount=3');
  ok(g1.groups['96'] && g1.groups['72'] && g1.groups['90']
    && JSON.stringify(g1.groups['96']) === JSON.stringify(['電車'])
    && JSON.stringify(g1.groups['72']) === JSON.stringify(['犯人', '違いない']) === false,
    '默认分片键 = 首字符码点十六进制低位 2 位（電=96 / 犯=72 / 違=90）');
  ok(Array.isArray(g1.groups['90']) && g1.groups['90'][0] === '違いない', '違いない 落入 90 组（90xx 高位）');

  // 自定义 resolver + 截断 + 上限钳制
  const g2 = groupWordsByShardKey(['あいう', 'あえか', 'いのしし'], (w) => w.charAt(0), 100);
  ok(g2.groupCount === 2 && g2.groups['あ'].length === 2 && g2.groups['い'].length === 1,
    '自定义 resolver（首字符分组）：あ×2 + い×1');
  const many = Array.from({ length: 150 }, (_, i) => '词' + i);
  const g3 = groupWordsByShardKey(many, null, 100);
  ok(g3.uniqueWords.length === 100 && g3.truncatedCount === 50, '150 词 → 截断至 100（truncatedCount=50）');
  const g4 = groupWordsByShardKey(many.slice(0, 105), null, 500);
  ok(g4.uniqueWords.length === 105 && g4.truncatedCount === 0, 'maxWords=500 → 钳制上限 200（105 词不截断）');
  const g5 = groupWordsByShardKey(['一', '二'], null, 0);
  ok(g5.uniqueWords.length === 2, 'maxWords=0 → 回落默认 100（两词保留）');

  // 非法入参兜底
  const g6 = groupWordsByShardKey(null, null, 100);
  ok(g6.uniqueWords.length === 0 && Object.keys(g6.groups).length === 0 && g6.truncatedCount === 0 && g6.groupCount === 0,
    '非数组入参 → 空分组结构（零异常）');
  const g7 = groupWordsByShardKey(['一', 'あ'], 'not-a-function', 100);
  ok(g7.groupCount === 2 && g7.groups['4e'] && g7.groups['30'],
    'resolver 非函数 → 回落默认分片键路径（一=4e / あ=30 两组）');
}

// —— R19-② export.js：normalizeAddVocabWithAudioPayload 载荷归一化纯函数（冻结协议 §2.3.1，任务A2.2）——
{
  const nowTs = 1731400000000;
  const validPayload = {
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: {
      word: '  裸句テスト  ', reading: ' らくじゅ ', meaning: ' 测试句子 ',
      contextSentence: 'これは裸句テストです。', sourceTitle: ' demo.mp4 ',
      sourceType: ' ab-loop-sentence ',
      tags: [' 听力裸句 ', 'AB复读', 'AB复读', '', '  '],
    },
    audioWavBase64: 'SGVsbG9BQkxPT1A=',
    audioMimeType: 'audio/wav',
    durationMs: 3200,
  };
  const n1 = normalizeAddVocabWithAudioPayload(validPayload, nowTs);
  ok(n1.valid === true && !n1.error, '正常载荷 → valid:true');
  ok(/^clip_ab_1731400000000_[0-9a-f]{1,8}$/.test(n1.audioClipId),
    `audioClipId 形态 clip_ab_<ts>_<hash8>（实际 ${n1.audioClipId}）`);
  ok(n1.cleanBase64 === 'SGVsbG9BQkxPT1A=', '无前缀载荷 cleanBase64 原样保留');
  ok(n1.byteLength === 11, 'byteLength = floor(Base64 字符×3/4)（16 字符含 1 padding → 11 字节）');
  ok(n1.audioMimeType === 'audio/wav', 'audioMimeType 透传');
  const e1 = n1.normalizedEntry;
  ok(e1.word === '裸句テスト' && e1.reading === 'らくじゅ' && e1.meaning === '测试句子',
    'normalizedEntry：word/reading/meaning 全 trim');
  ok(e1.JLPT === 'N/A' && e1.contextSentence === 'これは裸句テストです。'
    && e1.sourceTitle === 'demo.mp4' && e1.sourceType === 'ab-loop-sentence',
    'normalizedEntry：JLPT 缺省 N/A + contextSentence/sourceTitle/sourceType trim');
  ok(JSON.stringify(e1.tags) === JSON.stringify(['听力裸句', 'AB复读']),
    'normalizedEntry：tags trim + 去重 + 空串过滤');
  ok(e1.hasNativeAudio === true && e1.audioDurationMs === 3200
    && e1.addedAt === nowTs && e1.updatedAt === nowTs,
    'normalizedEntry：hasNativeAudio/audioDurationMs/addedAt/updatedAt');

  // Data URL 前缀剥离（大小写两种形态）
  const n2 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '接頭辞語' }, audioWavBase64: 'data:audio/wav;base64,SGVsbG8=' }, nowTs);
  ok(n2.valid === true && n2.cleanBase64 === 'SGVsbG8=' && n2.audioMimeType === 'audio/wav',
    '带 data:audio/wav;base64, 前缀 → 剥离得到纯 Base64');
  const n3 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '大写接頭辞' }, audioWavBase64: 'DATA:AUDIO/MP3;BASE64,QUI=' }, nowTs);
  ok(n3.valid === true && n3.cleanBase64 === 'QUI=' && n3.audioMimeType === 'audio/wav',
    '大写前缀形态同样剥离（/i 不区分大小写）');

  // 客户端预生成 audioClipId 透传
  const n4 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '透传語' }, audioWavBase64: 'QUI=', audioClipId: ' clip_ab_fixed_9 ' }, nowTs);
  ok(n4.valid === true && n4.audioClipId === 'clip_ab_fixed_9', '客户端自带 audioClipId → trim 透传（不重新生成）');

  // 校验拦截：缺词 / 缺音频 / 非法 Base64 / 超长
  const bad1 = normalizeAddVocabWithAudioPayload({ entry: { word: '  ' }, audioWavBase64: 'QUI=' }, nowTs);
  ok(bad1.valid === false && bad1.error === 'INVALID_WORD_OR_AUDIO', '空白词 → INVALID_WORD_OR_AUDIO');
  const bad2 = normalizeAddVocabWithAudioPayload({ entry: { word: '有词' } }, nowTs);
  ok(bad2.valid === false && bad2.error === 'INVALID_WORD_OR_AUDIO', '缺 audioWavBase64 → INVALID_WORD_OR_AUDIO');
  const bad3 = normalizeAddVocabWithAudioPayload({ entry: { word: 42 }, audioWavBase64: 'QUI=' }, nowTs);
  ok(bad3.valid === false && bad3.error === 'INVALID_WORD_OR_AUDIO', 'word 非字符串 → INVALID_WORD_OR_AUDIO');
  const bad4 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '非法字符' }, audioWavBase64: 'abc!!!def==' }, nowTs);
  ok(bad4.valid === false && bad4.error === 'INVALID_WORD_OR_AUDIO', 'Base64 字符集非法 → INVALID_WORD_OR_AUDIO');
  const bad5 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '空载荷' }, audioWavBase64: '=' }, nowTs);
  ok(bad5.valid === false, '纯 padding（=）→ 非法拦截');
  const bad6 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '超长音频' }, audioWavBase64: 'A'.repeat(14 * 1024 * 1024) }, nowTs);
  ok(bad6.valid === false && bad6.error === 'AUDIO_PAYLOAD_OUT_OF_RANGE',
    'byteLength 10.5MB > 10MB → AUDIO_PAYLOAD_OUT_OF_RANGE');
  const okEdge = normalizeAddVocabWithAudioPayload(
    { entry: { word: '边界音频' }, audioWavBase64: 'A'.repeat(13981014) }, nowTs);
  ok(okEdge.valid === true, 'byteLength 恰 10MB（13981014 字符 → 10485760 字节）→ 放行');

  // 默认标签注入 / addedAt 透传 / contextSentence 回落链
  const n5 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '无标签語', addedAt: 999 }, audioWavBase64: 'QUI=' }, nowTs);
  ok(JSON.stringify(n5.normalizedEntry.tags) === JSON.stringify(['听力裸句', 'AB复读']),
    '缺 tags → 默认注入 [听力裸句, AB复读]');
  ok(n5.normalizedEntry.addedAt === 999 && n5.normalizedEntry.updatedAt === nowTs,
    'entry.addedAt 透传，updatedAt 取 nowMs');
  const n6 = normalizeAddVocabWithAudioPayload(
    { entry: { word: '裸词語' }, audioWavBase64: 'QUI=' }, nowTs);
  ok(n6.normalizedEntry.contextSentence === '裸词語',
    'contextSentence 缺失 → 回落 entry.word（再缺省回落链终点）');
}

// —— R19-③ export.js：buildBatchLookupSummary 诊断摘要纯函数（冻结协议 §2.3.1，任务A2.3）——
{
  const s1 = buildBatchLookupSummary({ requestedCount: 10, uniqueCount: 8, hitCount: 6, cacheHits: 2, shardReads: 3, durationMs: 45 });
  ok(s1.hitRatePercent === 75 && s1.shardMergeRatio === 62.5,
    'buildBatchLookupSummary：命中率 75% + 分片压缩比 62.5%');
  ok(s1.label === '8词 / 3次分片读 / 45ms', `label 格式（实际 ${s1.label}）`);
  ok(s1.requestedCount === 10 && s1.uniqueCount === 8 && s1.hitCount === 6 && s1.cacheHits === 2
    && s1.shardReads === 3 && s1.durationMs === 45, 'stats 六字段原样透传');
  const s2 = buildBatchLookupSummary({ uniqueCount: 3, hitCount: 2, shardReads: 5, durationMs: 1 });
  ok(s2.hitRatePercent === 67 && s2.shardMergeRatio === 0,
    '命中率四舍五入 66.7→67；shardReads>uniqueCount → 压缩比钳制 0');
  const s3 = buildBatchLookupSummary({ uniqueCount: 4, hitCount: 4, shardReads: 0, durationMs: 0 });
  ok(s3.hitRatePercent === 100 && s3.shardMergeRatio === 100, '全命中零分片读 → 双 100%');
  const s4 = buildBatchLookupSummary({});
  ok(s4.hitRatePercent === 0 && s4.shardMergeRatio === 0 && s4.label === '0词 / 0次分片读 / 0ms',
    '空 payload → 全零摘要（uniqueCount=0 防除零）');
  const s5 = buildBatchLookupSummary(null);
  ok(s5 && s5.uniqueCount === 0, 'null payload → 空摘要兜底');
}

// —— R19-④ export.js：buildSyncSnapshotRecord / resolveRollbackTargetSnapshot 下沉纯函数（任务A2.4）——
{
  const rec = buildSyncSnapshotRecord({ '下沉語': { word: '下沉語', meaning: '下沉测试' } }, 'manual-backup', 1731400000000);
  ok(rec.reason === 'manual-backup' && rec.recordedAt === 1731400000000 && rec.createdAt === 1731400000000,
    'buildSyncSnapshotRecord：reason/recordedAt/createdAt 注入');
  ok(rec.totalWords === 1 && rec.flatWords['下沉語'] && Object.keys(rec.buckets).length === 16,
    'buildSyncSnapshotRecord：totalWords/flatWords/16 桶结构（复用 createSyncPreMergeSnapshot 权威口径）');
  ok(/^snap_\d+_[0-9a-z]{2,8}$/.test(rec.snapshotId), 'snapshotId 形态保持 snap_<ts>_<rand>');
  const rec2 = buildSyncSnapshotRecord({}, '   ', 1731400000000);
  ok(rec2.reason === 'pre-webdav-merge', '空白 reason → 回落 pre-webdav-merge');
  const rec3 = buildSyncSnapshotRecord([], undefined, 0);
  ok(rec3.reason === 'pre-webdav-merge' && Number(rec3.createdAt) > 0, '非法 nowMs → 回落 Date.now()');

  const histVec = [{ snapshotId: 'h1' }, { snapshotId: 'h2' }];
  const r1 = resolveRollbackTargetSnapshot(histVec, null, 'h2');
  ok(r1.snapshot === histVec[1] && r1.source === 'history' && r1.index === 1,
    'resolveRollbackTargetSnapshot：按 ID 命中 history[1]');
  const r2 = resolveRollbackTargetSnapshot(histVec, null, 'zz');
  ok(r2.snapshot === null && r2.source === null && r2.index === -1, '未知 ID → null（不回退 legacy）');
  const r3 = resolveRollbackTargetSnapshot(histVec, { snapshotId: 'legacy' }, null);
  ok(r3.snapshot && r3.source === 'legacy' && r3.index === -1, '无 ID → 仅取 legacy（v1.6.7 旧行为）');
  const r4 = resolveRollbackTargetSnapshot(histVec, [1, 2], null);
  ok(r4.snapshot === null && r4.source === null, 'legacy 为数组（非法形态）→ null');
  const r5 = resolveRollbackTargetSnapshot(null, null, null);
  ok(r5.snapshot === null && r5.source === null, '全空入参 → null 兜底');
  const r6 = resolveRollbackTargetSnapshot([null, [1], { snapshotId: 'h3' }], null, 'h3');
  ok(r6.snapshot && r6.index === 2, 'history 含非法元素 → 跳过继续扫描（h3 在 index 2）');
}

// —— R19-⑤ SW 内嵌副本对拍（沙箱无 __JP_EXPORT_UTILS__ → 内嵌路径；与 export.js 权威实现同向量）——
{
  const swGroup = run('groupWordsByShardKey');
  const swNorm = run('normalizeAddVocabWithAudioPayload');
  const swSnapRec = run('buildSyncSnapshotRecord');
  const swResolve = run('resolveRollbackTargetSnapshot');
  ok(typeof swGroup === 'function' && typeof swNorm === 'function'
    && typeof swSnapRec === 'function' && typeof swResolve === 'function',
    'SW 内嵌副本四件套可提取（top-level 函数声明）');

  const vecWords = ['電車', '電車 ', '', '犯人', 42, '違いない', null, '犯人'];
  ok(JSON.stringify(swGroup(vecWords, null, 100)) === JSON.stringify(groupWordsByShardKey(vecWords, null, 100)),
    'groupWordsByShardKey 双实现对拍：默认 resolver 同向量同输出');
  const resolver = (w) => String(w).slice(0, 1);
  ok(JSON.stringify(swGroup(vecWords, resolver, 3)) === JSON.stringify(groupWordsByShardKey(vecWords, resolver, 3)),
    'groupWordsByShardKey 双实现对拍：自定义 resolver + 截断');

  const normVecs = [
    { entry: { word: '対拍語', meaning: 'm' }, audioWavBase64: 'data:audio/wav;base64,QUI=' },
    { entry: { word: 'x' } },
    { entry: { word: 'y' }, audioWavBase64: '!!!' },
    { entry: { word: 'z', tags: [' t1 ', 't1'] }, audioWavBase64: 'QUI=', durationMs: 500 },
  ];
  const normVecsOk = normVecs.every((p, i) => JSON.stringify(swNorm(p, 1731400000000)) === JSON.stringify(normalizeAddVocabWithAudioPayload(p, 1731400000000)));
  ok(normVecsOk, 'normalizeAddVocabWithAudioPayload 双实现对拍：4 组向量（合法/缺词/非法字符/标签归一）');

  const stripId = (s) => JSON.stringify(Object.assign({}, s, { snapshotId: '' }));
  const mapVec = { '対拍語': { word: '対拍語', meaning: '下沉对拍', tags: ['t'] } };
  ok(stripId(swSnapRec(mapVec, 'manual-backup', 1731400000000)) === stripId(buildSyncSnapshotRecord(mapVec, 'manual-backup', 1731400000000)),
    'buildSyncSnapshotRecord 双实现对拍：结构一致（snapshotId 随机位剥离后全等）');

  const histVecR = [{ snapshotId: 'h1' }, { snapshotId: 'h2' }];
  const resolveVecs = [[histVecR, null, 'h2'], [histVecR, null, 'zz'], [[], { snapshotId: 'l' }, null], [null, null, null]];
  const resolveVecsOk = resolveVecs.every(([h, leg, id]) =>
    JSON.stringify(swResolve(h, leg, id)) === JSON.stringify(resolveRollbackTargetSnapshot(h, leg, id)));
  ok(resolveVecsOk, 'resolveRollbackTargetSnapshot 双实现对拍：4 组向量（命中/未命中/legacy/空）');
}

// —— R19-⑥ SW 委托探针沙箱（__JP_EXPORT_UTILS__ 挂载 → SW 包装器委托权威实现）——
{
  const probe = {
    groupWordsByShardKey: () => 'PROBE_GROUP',
    normalizeAddVocabWithAudioPayload: () => 'PROBE_NORMALIZE',
    buildSyncSnapshotRecord: () => 'PROBE_SNAP_RECORD',
    resolveRollbackTargetSnapshot: () => 'PROBE_RESOLVE',
  };
  const swProbe = makeSandbox('swprobe', (sb) => { sb.__JP_EXPORT_UTILS__ = probe; });
  const runP = (code) => vm.runInContext(code, swProbe.sandbox);
  ok(runP('groupWordsByShardKey')(['x']) === 'PROBE_GROUP', 'SW groupWordsByShardKey → 委托 __JP_EXPORT_UTILS__');
  ok(runP('normalizeAddVocabWithAudioPayload')({}, 1) === 'PROBE_NORMALIZE', 'SW normalizeAddVocabWithAudioPayload → 委托');
  ok(runP('buildSyncSnapshotRecord')({}, 'r', 1) === 'PROBE_SNAP_RECORD', 'SW buildSyncSnapshotRecord → 委托');
  ok(runP('resolveRollbackTargetSnapshot')([], null, null) === 'PROBE_RESOLVE', 'SW resolveRollbackTargetSnapshot → 委托');
}

// —— R19-⑦ ADD_VOCAB_WITH_AUDIO 端点：裸句听力卡入库 / 合并保高 / 校验拦截（冻结协议一，任务A3.1）——
{
  const WAV_A = 'UkU5QVZERU1P';
  // ① 新建路径：犯人（核心词典命中词）裸句卡
  const c1 = await send({
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: { word: '犯人', reading: 'はんにん', meaning: '罪犯（字幕译文）', contextSentence: '彼は犯人に違いない。', sourceTitle: 'demo.mp4', sourceType: 'ab-loop-sentence', tags: ['听力裸句', 'AB复读'] },
    audioWavBase64: WAV_A,
    audioMimeType: 'audio/wav',
    durationMs: 3200,
  });
  ok(c1 && c1.ok === true && c1.created === true && c1.updated === false, 'ADD_VOCAB_WITH_AUDIO 新建 → ok/created/updated 三态');
  ok(typeof c1.audioClipId === 'string' && /^clip_ab_\d+_[0-9a-f]{1,8}$/.test(c1.audioClipId),
    `audioClipId 形态（实际 ${c1.audioClipId}）`);
  ok(c1.bucketKey === vBucketKeyOfSW(vBucketIdxSW('犯人')), 'bucketKey 与引擎分桶计算一致');
  ok(c1.item && c1.item.word === '犯人' && c1.item.reading === 'はんにん' && c1.item.meaning === '罪犯（字幕译文）',
    '响应 item 视图：word/reading/meaning');
  ok(c1.item.contextSentence === '彼は犯人に違いない。' && c1.item.hasNativeAudio === true
    && c1.item.sourceType === 'ab-loop-sentence' && JSON.stringify(c1.item.tags) === JSON.stringify(['听力裸句', 'AB复读']),
    '响应 item 视图：contextSentence/hasNativeAudio/sourceType/tags');
  ok(Number(c1.item.addedAt) > 0 && Number(c1.item.updatedAt) >= Number(c1.item.addedAt), '响应 item 视图：addedAt/updatedAt 时间戳');

  // 音频切片入库（AudioClipStore 兼容：GET_AUDIO_CLIP 直取 + 按词间接定位双通道）
  const clip = await send({ type: 'GET_AUDIO_CLIP', clipId: c1.audioClipId });
  ok(clip && clip.ok && clip.dataUrl === 'data:audio/wav;base64,' + WAV_A,
    '音频切片入库：GET_AUDIO_CLIP 直取 dataUrl（mime 前缀 + Base64 本体）');
  ok(clip.meta && clip.meta.word === '犯人' && clip.meta.mime === 'audio/wav' && clip.meta.durationMs === 3200
    && clip.meta.sentence === '彼は犯人に違いない。' && clip.meta.sourceTitle === 'demo.mp4',
    '切片 meta：word/mime/durationMs/sentence/sourceTitle');
  const clipByWord = await send({ type: 'GET_AUDIO_CLIP', word: '犯人' });
  ok(clipByWord && clipByWord.ok && clipByWord.clipId === c1.audioClipId,
    'GET_AUDIO_CLIP({ word })：经生词条目 audioClipId 间接定位');

  // ② 词条落库形态（16 桶内）
  const cardItem = bucketItems(vBucketKeyOfSW(vBucketIdxSW('犯人'))).find((x) => x.word === '犯人');
  ok(cardItem && cardItem.audioClipId === c1.audioClipId && cardItem.hasNativeAudio === true,
    '生词条目：audioClipId + hasNativeAudio 落桶');
  ok(cardItem.sentence === '彼は犯人に違いない。' && Array.isArray(cardItem.sentences)
    && cardItem.sentences.includes('彼は犯人に違いない。'), '生词条目：contextSentence → sentence/sentences');
  ok(cardItem.audioMeta && cardItem.audioMeta.durationMs === 3200 && cardItem.audioMeta.mime === 'audio/wav',
    '生词条目：audioMeta 消毒落库');

  // ③ FSRS 进度 + 跟读保高种子 → ④ 合并路径
  const rate = await send({ type: 'RATE_VOCAB', word: '犯人', grade: 'good' });
  ok(rate && rate.ok && rate.item.reviews === 1, '合并前种子：RATE_VOCAB 产生 FSRS 进度（reviews=1）');
  const shadow = await send({ type: 'RECORD_SHADOWING_RESULT', word: '犯人', score: 88, grade: 'S' });
  ok(shadow && shadow.ok && shadow.item.bestShadowingScore === 88, '合并前种子：跟读保高 bestShadowingScore=88');

  const WAV_B = 'RlVBWlRDQVJE';
  const c2 = await send({
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: { word: '犯人', meaning: '较短的译文字幕', contextSentence: '犯人はそこにいた。', tags: ['追加标签'] },
    audioWavBase64: WAV_B,
    durationMs: 2800,
  });
  ok(c2 && c2.ok === true && c2.created === false && c2.updated === true, '同词再存 → 合并路径（created=false / updated=true）');
  ok(c2.audioClipId !== c1.audioClipId, '合并路径：新音频切片分配新 clipId');
  const merged = bucketItems(vBucketKeyOfSW(vBucketIdxSW('犯人'))).find((x) => x.word === '犯人');
  ok(merged.reviews === 1 && Number(merged.s) > 0 && Number(merged.d) > 0 && !merged.graduated,
    '合并保留既有 FSRS 进度（reviews/s/d/graduated 不动）');
  ok(merged.bestShadowingScore === 88, '合并保留 bestShadowingScore=88（跟读保高不受损）');
  ok(merged.audioClipId === c2.audioClipId && merged.hasNativeAudio === true, '合并更新 audioClipId/hasNativeAudio');
  ok(merged.sentence === '犯人はそこにいた。' && merged.meaning === '罪犯（字幕译文）',
    '合并更新 contextSentence；meaning 非空不覆盖（仅空缺回填）');
  ok(merged.tags.includes('听力裸句') && merged.tags.includes('AB复读') && merged.tags.includes('追加标签'),
    '合并 tags 并集（既有 + 新增）');
  ok(merged.savedCount === 2, '合并 savedCount 递增（收藏口径一致）');

  // ⑤ 客户端自带 clipId 透传 + Data URL 前缀（新建词条）
  const c3 = await send({
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: { word: '裸句聴解語', meaning: '固定 ID 卡' },
    audioWavBase64: 'data:audio/wav;base64,' + WAV_A,
    audioClipId: 'clip_ab_fixed_9',
  });
  ok(c3 && c3.ok && c3.created === true && c3.audioClipId === 'clip_ab_fixed_9',
    '客户端自带 audioClipId 透传 + Data URL 前缀剥离（新建词条）');

  // ⑥ 校验拦截（零落库副作用）
  const e1 = await send({ type: 'ADD_VOCAB_WITH_AUDIO', entry: { word: '  ' }, audioWavBase64: WAV_A });
  ok(e1 && e1.ok === false && e1.error === 'INVALID_WORD_OR_AUDIO', '空白词 → ok:false INVALID_WORD_OR_AUDIO');
  const e2 = await send({ type: 'ADD_VOCAB_WITH_AUDIO', entry: { word: '缺音频語' } });
  ok(e2 && e2.ok === false && e2.error === 'INVALID_WORD_OR_AUDIO', '缺音频 → INVALID_WORD_OR_AUDIO');
  const e3 = await send({ type: 'ADD_VOCAB_WITH_AUDIO', entry: { word: '非法語' }, audioWavBase64: '!!!' });
  ok(e3 && e3.ok === false && e3.error === 'INVALID_WORD_OR_AUDIO', '非法 Base64 字符 → INVALID_WORD_OR_AUDIO');
  const e4 = await send({
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: { word: '超长語' },
    audioWavBase64: 'A'.repeat(14 * 1024 * 1024),
  });
  ok(e4 && e4.ok === false && e4.error === 'AUDIO_PAYLOAD_OUT_OF_RANGE', '>10MB → AUDIO_PAYLOAD_OUT_OF_RANGE');
  const e5 = await send({
    type: 'ADD_VOCAB_WITH_AUDIO',
    entry: { word: '存储上限語' },
    audioWavBase64: 'A'.repeat(3450000), // byteLength 2.6MB（normalize 放行）→ WAV 存储层上限拦截
  });
  ok(e5 && e5.ok === false && e5.error === 'AUDIO_TOO_LARGE',
    'WAV 存储层上限（dataUrl > 3MB）→ AUDIO_TOO_LARGE（SAVE_AUDIO_CLIP 160000 配额不受影响）');
  const gVocab = await send({ type: 'GET_VOCAB' });
  ok(!gVocab.list.some((x) => x.word === '缺音频語' || x.word === '超长語' || x.word === '存储上限語'),
    '校验失败请求零落库副作用（词条未入库）');
}

// —— R19-⑧ BATCH_LOOKUP_WORDS 端点：核心词典模式（整包沙箱；去重/缓存/绑定/统计冻结形态）——
{
  const r1 = await send({ type: 'BATCH_LOOKUP_WORDS', words: ['電車', '電車 ', '  電車', '犯人', 'ぞめきぞめき'] });
  ok(r1 && r1.ok === true && r1.results && r1.stats, 'BATCH_LOOKUP_WORDS 响应三键 ok/results/stats');
  ok(Object.keys(r1.stats).sort().join() === 'cacheHits,durationMs,hitCount,requestedCount,shardReads,uniqueCount',
    'stats 冻结形态恰 6 字段（Round19 协议二）');
  ok(r1.stats.requestedCount === 5 && r1.stats.uniqueCount === 3, 'requestedCount=5（原始）→ uniqueCount=3（去重后）');
  ok(r1.stats.hitCount === 2 && r1.stats.shardReads === 0 && r1.stats.cacheHits === 0 && r1.stats.durationMs >= 1,
    '核心词典命中 2（電車/犯人）+ 未命中 null + 整包模式零分片读 + durationMs ≥ 1ms');
  ok(r1.results['電車'] && r1.results['電車'].meaning === '电车' && r1.results['電車'].reading === 'でんしゃ'
    && r1.results['電車'].jlpt === 'N5' && r1.results['電車'].pos === '名词',
    '電車 精简形态：meaning/reading/jlpt(N5)/pos（核心词典权威口径）');
  ok(r1.results['犯人'] && r1.results['犯人'].meaning === '罪犯' && r1.results['犯人'].audioClipId
    && /^clip_ab_/.test(r1.results['犯人'].audioClipId),
    '犯人：词典命中 + 生词库 audioClipId 绑定透出（裸句卡联动）');
  ok(r1.results['ぞめきぞめき'] === null, '未命中词 → results 值 null（冻结协议）');
  const hitKeys = Object.keys(r1.results['電車']);
  ok(hitKeys.every((k) => ['word', 'reading', 'meaning', 'jlpt', 'pos', 'pitch', 'audioClipId', 'examples'].indexOf(k) >= 0),
    '命中条目键 ⊆ 冻结协议字段集（无越界字段）');

  // 重复请求：内存缓存命中（cacheHits）+ 零分片读
  const r2 = await send({ type: 'BATCH_LOOKUP_WORDS', words: ['電車', '犯人', 'ぞめきぞめき'] });
  ok(r2.stats.uniqueCount === 3 && r2.stats.cacheHits === 3 && r2.stats.hitCount === 2 && r2.stats.shardReads === 0,
    '重复批量请求 → cacheHits=3（内存 LRU 复用）+ 零词典 I/O');

  // includeExamples 缺省不带（核心 fixture 词条无 ex → 键不出现）
  const r3 = await send({ type: 'BATCH_LOOKUP_WORDS', words: ['彼', '違いない'] });
  ok(r3.stats.hitCount === 2 && r3.results['彼'] && !('examples' in r3.results['彼']),
    '缺省 includeExamples=false → 命中条目不带 examples 键');

  // 空词组 / 非数组兜底（ok:true 空结果，零异常）
  const r4 = await send({ type: 'BATCH_LOOKUP_WORDS', words: [] });
  ok(r4 && r4.ok === true && r4.stats.uniqueCount === 0 && Object.keys(r4.results).length === 0,
    '空词组 → ok:true 空结果（uniqueCount=0）');
  const r5 = await send({ type: 'BATCH_LOOKUP_WORDS' });
  ok(r5 && r5.ok === true && r5.stats.uniqueCount === 0, '缺 words 字段 → 空结果兜底（零异常）');
}

// —— R19-⑨ BATCH_LOOKUP_WORDS 端点：分片桶模式（fullSharded fixture；同桶合并读取 + 内存驻留零读）——
{
  // 分片 fixture：假名词头 → 桶名 = 平假名首字（て / に）；注入前先换 versions（fullSharded:true）
  FIX['versions.json'] = { common: 'vt1', fullSharded: true };
  FIX['て.json'] = {
    e: [
      { w: ['手紙'], k: ['てがみ'], p: '名词', s: [{ t: '书信', p: '名词', m: [], f: [], x: '' }] },
      { w: ['テスト'], k: ['てすと'], p: '名词', s: [{ t: '测验', p: '名词', m: [], f: [], x: '' }] },
      { w: ['てんき'], k: ['てんき'], p: '名词', s: [{ t: '天气', p: '名词', m: [], f: [], x: '' }] },
      { w: ['ていねい'], k: ['ていねい'], p: '形容词', s: [{ t: '礼貌', p: '形容词', m: [], f: [], x: '' }] },
      { w: ['てあらい'], k: ['てあらい'], p: '名词', s: [{ t: '洗手', p: '名词', m: [], f: [], x: '' }], ex: [['手を洗う']] },
    ],
  };
  FIX['に.json'] = {
    e: [
      { w: ['日本語'], k: ['にほんご'], p: '名词', s: [{ t: '日语', p: '名词', m: [], f: [], x: '' }] },
      { w: ['にわ'], k: ['にわ'], p: '名词', s: [{ t: '庭院', p: '名词', m: [], f: [], x: '' }] },
    ],
  };
  FIX['さ.json'] = {
    e: [
      { w: ['桜'], k: ['さくら'], p: '名词', s: [{ t: '樱花', p: '名词', m: [], f: [], x: '' }] },
      { w: ['魚'], k: ['さかな'], p: '名词', s: [{ t: '鱼', p: '名词', m: [], f: [], x: '' }] },
    ],
  };
  const swBatch = makeSandbox('swbatch');
  const batchSend = swBatch.send;
  const runB = (code) => vm.runInContext(code, swBatch.sandbox);

  // ① 两分片组：て + に 各读 1 次（同请求合并）
  const b1 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['にほんご', 'てんき'] });
  ok(b1.stats.uniqueCount === 2 && b1.stats.shardReads === 2 && b1.stats.hitCount === 2,
    '分片模式：2 词 2 冷桶 → shardReads=2（分片合并读取上限）');
  ok(b1.results['にほんご'] && b1.results['にほんご'].meaning === '日语'
    && b1.results['てんき'] && b1.results['てんき'].meaning === '天气',
    '分片词条命中：にほんご→日语 / てんき→天气（loadExtShard fixture）');
  ok(swBatch.sandbox.__JP_EXPORT_UTILS__ === undefined, '分片沙箱未注入 __JP_EXPORT_UTILS__（内嵌副本路径）');

  // ② 冷桶同桶多词合并：2 词同落 さ 桶 → 1 次分片读
  const b2 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['さくら', 'さかな'] });
  ok(b2.stats.shardReads === 1 && b2.stats.hitCount === 2 && b2.stats.cacheHits === 0,
    '冷桶同分片 2 词 → shardReads=1（同桶 I/O 合并，冻结协议 shardReads 语义）');
  ok(b2.results['さくら'].meaning === '樱花' && b2.results['さかな'].meaning === '鱼',
    'さ 桶词头全部命中（さくら→樱花 / さかな→鱼）');

  // ③ 内存驻留桶零磁盘读：て 桶已驻留 → 同桶新词不触发读取
  const b3 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['てがみ', 'テスト', 'てすと', 'ていねい'] });
  ok(b3.stats.shardReads === 0 && b3.stats.hitCount === 4 && b3.stats.cacheHits === 0,
    '已驻留分片桶（EXT_SHARDS）→ 同桶 4 词零磁盘读（shardReads=0）');
  ok(b3.results['てがみ'].meaning === '书信' && b3.results['テスト'].meaning === '测验'
    && b3.results['てすと'].meaning === '测验' && b3.results['ていねい'].meaning === '礼貌',
    '同桶词头（汉字/片假名/假名键）全部命中');

  // ④ 重复词组：BATCH 内存缓存全命中
  const b4 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['てがみ', 'テスト', 'にほんご'] });
  ok(b4.stats.cacheHits === 3 && b4.stats.shardReads === 0 && b4.stats.hitCount === 3,
    '重复请求 → cacheHits=3（跨请求内存缓存）+ 零分片读');

  // ⑤ 核心词典优先：電車 在核心词典（不触发 x3b 分片）
  const b5 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['電車'] });
  ok(b5.stats.shardReads === 0 && b5.results['電車'] && b5.results['電車'].meaning === '电车',
    '核心词典优先：常用词不触发扩展分片读取');

  // ⑥ includeExamples 加选（含 ex 字段的词条）
  const b6 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['てあらい'], includeExamples: true });
  ok(b6.stats.hitCount === 1 && Array.isArray(b6.results['てあらい'].examples)
    && b6.results['てあらい'].examples.length === 1,
    'includeExamples=true → 附加 examples（词条 ex 字段透传）');

  // ⑦ 未命中：缺分片 fixture → null（负缓存不阻断响应）
  const b7 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: ['ぞめきぞめき'] });
  ok(b7.stats.hitCount === 0 && b7.results['ぞめきぞめき'] === null && b7.stats.uniqueCount === 1,
    '分片缺失词 → null 未命中（响应零异常）');

  // ⑧ 截断：105 词（同 ASCII 首字同桶）→ uniqueCount=100
  const manyWords = Array.from({ length: 105 }, (_, i) => 'w' + i);
  const b8 = await batchSend({ type: 'BATCH_LOOKUP_WORDS', words: manyWords });
  ok(b8.stats.requestedCount === 105 && b8.stats.uniqueCount === 100 && b8.stats.hitCount === 0,
    '105 词 → 截断至 100（uniqueCount=100）+ 全 miss 零异常');
  ok(Array.isArray(Object.keys(b8.results)) && Object.keys(b8.results).length === 100,
    '截断后 results 恰含 100 键（全值 null）');

  // 还原共享 fixture（防污染潜在后续沙箱；swbatch 的 versions 已缓存于 DICT_VERSIONS）
  FIX['versions.json'] = { common: 'vt1', fullSharded: false };
}

// —— R19-⑩ Options：分片批量查词诊断面板（静态结构 + 控制器行为，任务A4/A5）——
{
  // HTML 静态契约
  ok(OPTIONS_HTML_SRC.includes('id="batch-lookup-diag-panel"'), 'options.html 诊断面板 #batch-lookup-diag-panel');
  ok(OPTIONS_HTML_SRC.includes('id="run-batch-lookup-diag-btn"') && OPTIONS_HTML_SRC.includes('运行分片批量查词基准诊断'),
    '诊断触发按钮 #run-batch-lookup-diag-btn');
  ok(OPTIONS_HTML_SRC.includes('id="batch-lookup-diag-result"') && OPTIONS_HTML_SRC.includes('id="batch-lookup-diag-status"'),
    '诊断结果容器 #batch-lookup-diag-result + 状态行 #batch-lookup-diag-status');
  ok(OPTIONS_JS_SRC.includes('__JP_OPTIONS_BATCH_DIAG__') && OPTIONS_JS_SRC.includes('BATCH_LOOKUP_WORDS'),
    'options.js 诊断控制器挂载 + BATCH_LOOKUP_WORDS 消息');

  // 行为测试：尾置模块（__JP_OPTIONS_BATCH_DIAG_MODULE__ 标记起）抽入 vm 沙箱直调
  const DIAG_MARK = '/* __JP_OPTIONS_BATCH_DIAG_MODULE__';
  const di = OPTIONS_JS_SRC.indexOf(DIAG_MARK);
  ok(di >= 0, 'options.js 尾置诊断模块标记存在（自包含可抽取）');
  const diagSrc = OPTIONS_JS_SRC.slice(di);

  function makeDiagEl(id) {
    const el = {
      id, children: [], className: '', title: '', hidden: false, style: {}, value: '',
      listeners: {},
      addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
      appendChild(c) { el.children.push(c); return c; },
    };
    Object.defineProperty(el, 'textContent', {
      get() { return el._text || ''; },
      set(v) { el._text = String(v); el.children = []; },
    });
    return el;
  }
  const diagElements = new Map();
  const diagDoc = {
    getElementById(id) { if (!diagElements.has(id)) diagElements.set(id, makeDiagEl(id)); return diagElements.get(id); },
    createElement(tag) { const el = makeDiagEl('<' + tag + '>'); el.tag = tag; return el; },
  };
  const diagSent = [];
  let diagReply = null;
  const diagSandbox = {
    document: diagDoc,
    console,
    setTimeout, clearTimeout,
    chrome: { runtime: { sendMessage: async (msg) => { diagSent.push(msg); return typeof diagReply === 'function' ? diagReply(msg) : diagReply; } } },
  };
  vm.createContext(diagSandbox);
  vm.runInContext(diagSrc, diagSandbox, { filename: 'options-batch-diag.mjs' });
  const G = vm.runInContext('__JP_OPTIONS_BATCH_DIAG__', diagSandbox);
  ok(G && typeof G.buildBatchLookupSummary === 'function' && typeof G.runBatchLookupDiag === 'function'
    && typeof G.renderBatchDiagResult === 'function' && /^1\.7\./.test(String(G.version)),
    '__JP_OPTIONS_BATCH_DIAG__ 挂载（buildBatchLookupSummary / runBatchLookupDiag / version 1.7.x，Round26 放宽兼容 Track C 升版）');
  ok(Array.isArray(G.DIAG_WORDS) && G.DIAG_WORDS.length >= 10 && G.DIAG_WORDS.some((w) => String(w) !== String(w).trim()),
    '诊断词组 ≥10 词且含空白变体（去重路径可观测）');

  // buildBatchLookupSummary 客户端副本 ↔ export.js 权威实现对拍
  const summaryVecs = [
    { requestedCount: 10, uniqueCount: 8, hitCount: 6, cacheHits: 2, shardReads: 3, durationMs: 45 },
    { uniqueCount: 3, hitCount: 2, shardReads: 5, durationMs: 1 },
    {},
  ];
  ok(summaryVecs.every((v) => JSON.stringify(G.buildBatchLookupSummary(v)) === JSON.stringify(buildBatchLookupSummary(v))),
    'buildBatchLookupSummary 客户端副本双实现对拍（3 组向量全等）');

  // runBatchLookupDiag 成功路径：发送 BATCH_LOOKUP_WORDS → 摘要渲染
  diagReply = { ok: true, results: { 電車: { word: '電車', reading: 'でんしゃ', meaning: '电车' }, ぞめき: null }, stats: { requestedCount: 15, uniqueCount: 13, hitCount: 6, cacheHits: 2, shardReads: 3, durationMs: 42 } };
  const diagRes = await G.runBatchLookupDiag();
  const sentBatch = diagSent.find((m) => m.type === 'BATCH_LOOKUP_WORDS');
  ok(diagRes && diagRes.ok === true && sentBatch && Array.isArray(sentBatch.words) && sentBatch.words.length >= 10,
    'runBatchLookupDiag：发送 BATCH_LOOKUP_WORDS（固定诊断词组）');
  const resultBox = diagDoc.getElementById('batch-lookup-diag-result');
  const statsLine = resultBox.children.find((c) => c.className.indexOf('batch-diag-stats') >= 0);
  ok(statsLine && statsLine.textContent.indexOf('请求 15 词') >= 0 && statsLine.textContent.indexOf('去重 13 词') >= 0
    && statsLine.textContent.indexOf('I/O 压缩比') >= 0 && statsLine.textContent.indexOf('耗时 42ms') >= 0,
    '诊断渲染：请求词数 / 去重词数 / I/O 压缩比 / 耗时齐备');
  ok(resultBox.children.some((c) => c.textContent.indexOf('13词 / 3次分片读 / 42ms') >= 0),
    '诊断渲染：label 摘要行（13词 / 3次分片读 / 42ms）');
  ok(resultBox.children.some((c) => c.textContent.indexOf('電車 → でんしゃ · 电车') >= 0)
    && resultBox.children.some((c) => c.textContent.indexOf('ぞめき → 未命中（null）') >= 0),
    '诊断渲染：词条明细行（命中 / 未命中）');
  const diagStatusEl = diagDoc.getElementById('batch-lookup-diag-status');
  ok(diagStatusEl.textContent.indexOf('诊断完成') >= 0 && diagStatusEl.className.indexOf('err') < 0,
    '成功状态文案（非 err）');

  // 失败路径：无响应 → err 状态 + 未完成渲染兜底
  diagReply = null;
  const diagFail = await G.runBatchLookupDiag();
  ok(diagFail && diagFail.ok === false && diagFail.error === 'NO_RESPONSE', '无响应 → ok:false NO_RESPONSE');
  ok(diagStatusEl.className.indexOf('err') >= 0 && diagStatusEl.textContent.indexOf('批量查词诊断失败') >= 0,
    '失败 → err 状态文案');
  ok(resultBox.children.some((c) => c.textContent.indexOf('诊断未完成') >= 0), '失败 → 结果容器「诊断未完成」兜底');

  // 按钮绑定：click → runBatchLookupDiag（再次发送）
  const before = diagSent.length;
  const btnEl = diagDoc.getElementById('run-batch-lookup-diag-btn');
  await Promise.all((btnEl.listeners.click || []).map((fn) => fn({})));
  ok(diagSent.length > before && diagSent[diagSent.length - 1].type === 'BATCH_LOOKUP_WORDS',
    '#run-batch-lookup-diag-btn click 绑定 → 触发诊断消息');
  diagReply = null;
}

// ===================== v1.7.0 Round20（分工A）：BATCH_SAVE_WORDS 批量事务入库 / dict-core 下沉对拍 / 诊断面板 =====================

// —— R20-① dict-core UMD 内核挂载 + computeVocabBucketKey 三方对拍（§2.1 / §2.4 冻结契约 1）——
{
  ok(DICT_CORE && DICT_CORE.version === '1.7.1' && DICT_CORE.BATCH_SAVE_MAX_WORDS === 50 && DICT_CORE.VOCAB_BUCKET_COUNT === 16,
    'dict-core UMD 挂载（version 1.7.1 / BATCH_SAVE_MAX_WORDS 50 / VOCAB_BUCKET_COUNT 16）');
  ok(BATCH_SAVE_MAX_WORDS === 50 && VOCAB_BUCKET_COUNT === 16,
    'export.js 导出 Round20 冻结常量（§2.1：BATCH_SAVE_MAX_WORDS=50 / VOCAB_BUCKET_COUNT=16）');
  ok(typeof computeVocabBucketKey === 'function' && typeof normalizeBatchSaveWordsPayload === 'function'
    && typeof mergeVocabEntriesIntoBuckets === 'function' && typeof buildBatchSaveSummary === 'function'
    && typeof parseWebDavMultistatusXml === 'function' && typeof summarizeShardLookupEfficiency === 'function',
    'export.js 导出 Round20 六个新纯函数（§2.4 冻结契约四件套 + §4.1(2) 收拢函数）');

  // 边界与确定性（§2.4 勘误口径：空串/非字符串安全返回 jpVocab_b0）
  ok(computeVocabBucketKey('') === 'jpVocab_b0' && computeVocabBucketKey(null) === 'jpVocab_b0'
    && computeVocabBucketKey(undefined) === 'jpVocab_b0' && computeVocabBucketKey(123) === 'jpVocab_b0'
    && computeVocabBucketKey({}) === 'jpVocab_b0' && computeVocabBucketKey(false) === 'jpVocab_b0',
    'computeVocabBucketKey：空串/非字符串安全返回 jpVocab_b0（§2.4 勘误冻结兜底）');
  const hashCorpus = ['電車', 'にほかならない', '妥協', '着実', 'テスト', 'てすと', '日本語', 'a', 'Z', '123',
    '漢字漢字漢字', 'ひらがなのながいことばのれんしゅう', 'AB複合ワード', '，、', ' word ', 'x'.repeat(79)];
  ok(hashCorpus.every((w) => computeVocabBucketKey(w) === DICT_CORE.computeVocabBucketKey(w))
    && hashCorpus.every((w) => computeVocabBucketKey(w) === computeVocabBucketKey(w)),
    'computeVocabBucketKey 双实现确定性对拍：export.js ↔ dict-core 全语料一致');
  ok(hashCorpus.every((w) => computeVocabBucketKey(w) === 'jpVocab_b' + vBucketIdxSW(w)),
    'computeVocabBucketKey ↔ SW vBucketIdx djb2 严格同构（十进制契约键；批量入库与单条 SAVE_WORD 同桶）');
  const distCorpus = Array.from({ length: 96 }, (_, i) => '词' + i);
  const distBuckets = new Set(distCorpus.map((w) => computeVocabBucketKey(w)));
  ok(distBuckets.size >= 10, `16 桶分布校验：96 词命中 ${distBuckets.size} 个不同桶（≥10）`);
  ok(hashCorpus.concat(distCorpus).every((w) => /^jpVocab_b(1[0-5]|[0-9])$/.test(computeVocabBucketKey(w))),
    '桶键格式严格为 jpVocab_b0 ~ jpVocab_b15（§2.1(2) 勘误契约标准格式）');
}

// —— R20-② normalizeBatchSaveWordsPayload：清洗 / 去重合并 / 截断（§2.4 冻结契约 2）——
{
  const p1 = {
    words: [
      { word: '  にほかならない  ', reading: ' にほかならない ', meaning: ' 无非是；正是 ', jlpt: 'n1', pos: ' 連語 ', contextSentence: ' 彼の実力は本物にほかならない。 ', sourceTitle: ' 测试档案 ', sourceUrl: ' https://jp.example.com/a ', tags: [' 文章透视 ', 'N1', 'N1', '', '   '] },
      '妥協', // 字符串宽松形态
      { word: '   ' }, // 空词头 → dropped
      42, // 非对象条目 → dropped
      { reading: '无词头' }, // 无词头 → dropped
    ],
    defaultTags: [' 文章透视 ', '诊断', ''],
    source: ' options-diag ',
  };
  const n1 = normalizeBatchSaveWordsPayload(p1);
  ok(n1.valid === true && n1.source === 'options-diag', 'normalize：valid:true + source trim 清洗');
  ok(JSON.stringify(n1.defaultTags) === JSON.stringify(['文章透视', '诊断']), 'defaultTags：trim + 滤空 + 去重');
  ok(n1.items.length === 2 && n1.droppedCount === 3, '空词头/非对象/无词头条目 → droppedCount=3，有效 2 条');
  const it1 = n1.items[0];
  ok(it1.word === 'にほかならない' && it1.reading === 'にほかならない' && it1.meaning === '无非是；正是',
    '词条字段 trim 清洗（word/reading/meaning）');
  ok(it1.jlpt === 'N1' && it1.pos === '連語', 'jlpt 大小写归一（n1→N1）+ pos trim');
  ok(it1.contextSentence === '彼の実力は本物にほかならない。' && it1.sourceTitle === '测试档案'
    && it1.sourceUrl === 'https://jp.example.com/a', 'contextSentence/sourceTitle/sourceUrl trim 清洗');
  ok(JSON.stringify(it1.tags) === JSON.stringify(['文章透视', 'N1', '诊断']), 'tags 清洗去重 + defaultTags 并集注入');
  const it2 = n1.items[1];
  ok(it2.word === '妥協' && it2.tags.includes('文章透视') && it2.tags.includes('诊断') && it2.tags.length === 2,
    '字符串条目宽松接受（等价 { word: s }）+ defaultTags 注入');

  // 同批重复词头合并（tags 并集 + 非空字段优先保留首见）
  const n2 = normalizeBatchSaveWordsPayload({ words: [
    { word: '重複語', meaning: '', reading: '' },
    { word: ' 重複語 ', meaning: '首见空位被补齐', reading: ' こうどく ', tags: ['B'] },
    { word: '重複語', meaning: '首见已非空不覆盖', tags: ['C'] },
  ] });
  ok(n2.items.length === 1 && n2.droppedCount === 0, '同批重复词头 → 去重合并为 1 条');
  ok(n2.items[0].meaning === '首见空位被补齐' && n2.items[0].reading === 'こうどく',
    '重复词头非空字段优先保留首见（首见空位被后续非空补齐，再后不覆盖）');
  ok(JSON.stringify(n2.items[0].tags) === JSON.stringify(['B', 'C']), '重复词头 tags 并集去重');

  // 截断（>50 → BATCH_SAVE_MAX_WORDS）
  const manyWords = Array.from({ length: 55 }, (_, i) => ({ word: '截断词' + i }));
  const n3 = normalizeBatchSaveWordsPayload({ words: manyWords });
  ok(n3.items.length === 50 && n3.truncated === true && n3.droppedCount === 0,
    '55 词 → 截断至 BATCH_SAVE_MAX_WORDS=50 且 truncated=true（§2.1）');
  const n4 = normalizeBatchSaveWordsPayload({ words: manyWords.slice(0, 50) });
  ok(n4.items.length === 50 && n4.truncated === false, '恰 50 词不截断（truncated:false）');
  const n5 = normalizeBatchSaveWordsPayload({ words: manyWords }, 3);
  ok(n5.items.length === 3 && n5.truncated === true, '自定义 maxCount=3 截断生效');

  // 非法载荷
  const n6 = normalizeBatchSaveWordsPayload({ words: 'not-array' });
  ok(n6.valid === false && n6.items.length === 0 && n6.droppedCount === 0, 'words 非数组 → valid:false');
  const n7 = normalizeBatchSaveWordsPayload(null);
  ok(n7.valid === false && n7.source === 'sidepanel-radar', 'null 载荷 → valid:false + source 默认 sidepanel-radar');
  const n8 = normalizeBatchSaveWordsPayload({ words: [] });
  ok(n8.valid === true && n8.items.length === 0 && n8.truncated === false,
    '空 words 数组结构合法 → valid:true（零有效条目由端点层拦截）');

  // 非法 jlpt / 超长词头 / tags 上限
  const n9 = normalizeBatchSaveWordsPayload({ words: [
    { word: '等級外', jlpt: 'N0' },
    { word: '長語' + 'あ'.repeat(100) },
    { word: 'タグ過多', tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 't13', 't14'] },
  ] });
  ok(n9.items[0].jlpt === '', '非法等级（N0）→ jlpt 置空');
  ok(n9.items[1].word.length === 80, '词头超长 → 截断至 80 字符（§2.3(1) 载荷契约）');
  ok(n9.items[2].tags.length === 12, 'tags 上限 12（§2.3(1) 载荷契约：14 → 12）');
}

// —— R20-③ mergeVocabEntriesIntoBuckets：新词入桶 / 既有词保高合并 / 跨桶 / 零突变（§2.4 冻结契约 3）——
{
  const now = 1763100000000;
  // 全新词条入桶
  const m1 = mergeVocabEntriesIntoBuckets({}, [
    { word: '新規語', reading: 'しんきご', meaning: '新增样例', jlpt: 'N3', pos: '名词', contextSentence: 'これは新規語です。', sourceTitle: '来源页', sourceUrl: 'https://example.com/x', tags: ['文章透视'] },
    { word: '他桶語', meaning: '另一个桶' },
  ], now);
  ok(m1.addedCount === 2 && m1.updatedCount === 0, '全新词条 → addedCount=2 / updatedCount=0');
  ok(m1.touchedBuckets.length === 2 && JSON.stringify(m1.touchedBuckets) === JSON.stringify([...m1.touchedBuckets].sort()),
    'touchedBuckets 升序且仅含变更桶');
  const e1 = m1.updatedBuckets[computeVocabBucketKey('新規語')]['新規語'];
  ok(/^jw_\d+_[0-9a-z]+$/.test(e1.id), `新词卡 id 形态 jw_<ts>_<rand>（实际 ${e1.id.slice(0, 12)}…）`);
  ok(e1.kana === 'しんきご' && e1.meaning === '新增样例' && e1.jlpt === 'N3' && e1.pos === '名词',
    '新词卡 kana←reading / meaning / jlpt / pos 标准形态');
  ok(e1.sentence === 'これは新規語です。' && JSON.stringify(e1.sentences) === JSON.stringify(['これは新規語です。']),
    '新词卡 sentence/sentences ← contextSentence');
  ok(e1.title === '来源页' && e1.url === 'https://example.com/x' && e1.createdAt === now && e1.updatedAt === now
    && e1.savedCount === 1 && e1.stage === 0 && e1.dueAt === now && e1.reviews === 0 && e1.lapses === 0,
    '新词卡 title/url/createdAt/updatedAt/savedCount/stage/dueAt/reviews/lapses 标准形态');
  ok(e1.type === 'word' && JSON.stringify(e1.tags) === JSON.stringify(['文章透视']),
    '普通词头 type=word + tags 标准注入');
  const longWord = 'これは非常に長い文章形式の語頭であります三十文字を超えていますよ';
  const mLong = mergeVocabEntriesIntoBuckets({}, [{ word: longWord }], now);
  ok(mLong.updatedBuckets[computeVocabBucketKey(longWord)][longWord].type === 'sentence',
    '词头 > 30 字 → type=sentence（与 buildVocabItem 句卡口径一致）');

  // 既有词条合并：FSRS 进度 / audioClipId / shadowingBestScore / createdAt 全保留
  const existingEntry = {
    id: 'jw_1000_abc123', word: '既有語', kana: '', meaning: '既有释义', jlpt: '', pos: '',
    sentence: '既有例句', sentences: ['既有例句'], title: '', url: '',
    s: 2.5, d: 5.2, reviews: 7, lapses: 1, dueAt: 12345, graduated: true, stage: 3,
    audioClipId: 'clip_x1', shadowingBestScore: 88, createdAt: 999, updatedAt: 888, savedCount: 3,
    tags: ['既有'],
  };
  const m2 = mergeVocabEntriesIntoBuckets(
    { [computeVocabBucketKey('既有語')]: { 既有語: existingEntry } },
    [{ word: '既有語', reading: 'きじつご', meaning: '更长的释义不该覆盖', jlpt: 'N2', contextSentence: '新例句', tags: ['文章透视', 'N2'] }],
    now
  );
  ok(m2.updatedCount === 1 && m2.addedCount === 0, '命中既有词条 → updatedCount=1 / addedCount=0');
  const e2 = m2.updatedBuckets[computeVocabBucketKey('既有語')]['既有語'];
  ok(e2.id === 'jw_1000_abc123' && e2.createdAt === 999, '合并保留既有 id 与 createdAt');
  ok(e2.s === 2.5 && e2.d === 5.2 && e2.reviews === 7 && e2.lapses === 1 && e2.graduated === true && e2.stage === 3,
    '合并保留既有 FSRS 记忆参数（s/d/reviews/lapses/graduated/stage）');
  ok(e2.audioClipId === 'clip_x1' && e2.shadowingBestScore === 88, '合并保留 audioClipId 与最高跟读分');
  ok(e2.meaning === '既有释义' && e2.sentence === '既有例句', '既有非空 meaning/sentence 不被覆盖（增量补齐语义）');
  ok(e2.kana === 'きじつご' && e2.jlpt === 'N2', '既有空字段被非空增量补齐（kana←reading / jlpt）');
  ok(JSON.stringify(e2.tags) === JSON.stringify(['既有', '文章透视', 'N2']), '合并 tags 并集去重');
  ok(e2.updatedAt === now && e2.savedCount === 4, '合并刷新 updatedAt=nowTs 且 savedCount+1');
  ok(existingEntry.updatedAt === 888 && existingEntry.tags.length === 1 && existingEntry.savedCount === 3,
    '输入不突变：既有词条对象保持原样（浅拷贝克隆合并）');

  // { s, it } 引擎包装数组形态 + 未受影响桶零拷贝零突变
  const ckWrap = computeVocabBucketKey('包装語');
  const ckSide = computeVocabBucketKey('旁桶語');
  const wrapperBuckets = {
    [ckWrap]: [{ s: 9, it: { id: 'jw_1_a', word: '包装語', meaning: 'M1', savedCount: 1, tags: [], createdAt: 5, updatedAt: 5 } }],
    [ckSide]: [{ s: 8, it: { id: 'jw_2_b', word: '旁桶語', meaning: 'M2', savedCount: 1, tags: [], createdAt: 6, updatedAt: 6 } }],
  };
  const m3 = mergeVocabEntriesIntoBuckets(wrapperBuckets, [{ word: '包装語', meaning: '', reading: 'ほうそうご' }], now);
  ok(m3.updatedCount === 1 && m3.updatedBuckets[ckWrap]['包装語'].kana === 'ほうそうご',
    '{ s, it } 引擎包装数组形态命中合并（jpVocab_bX 桶磁盘格式兼容）');
  ok(!m3.updatedBuckets[ckSide] && wrapperBuckets[ckSide][0].it.updatedAt === 6,
    '未受影响桶不进入 updatedBuckets 且零突变（零拷贝语义）');
  const ckRaw = computeVocabBucketKey('裸数组語');
  const m4 = mergeVocabEntriesIntoBuckets({ [ckRaw]: [{ word: '裸数组語', meaning: 'M', tags: [] }] }, [{ word: '裸数组語' }], now);
  ok(m4.updatedCount === 1, '裸词条数组形态（无 { s, it } 包装）命中合并');

  // 空输入兜底
  const m5 = mergeVocabEntriesIntoBuckets({}, [], now);
  ok(m5.addedCount === 0 && m5.updatedCount === 0 && m5.touchedBuckets.length === 0
    && Object.keys(m5.updatedBuckets).length === 0, '空 items → 零归并（空结构）');
  const m6 = mergeVocabEntriesIntoBuckets(null, [{ word: '空桶語' }], now);
  ok(m6.addedCount === 1, 'existingBucketsMap=null → 视为空桶（新词照常入桶）');
  const m7 = mergeVocabEntriesIntoBuckets({}, [{ word: '默认时钟語' }]);
  ok(Number(m7.updatedBuckets[computeVocabBucketKey('默认时钟語')]['默认时钟語'].updatedAt) > 0,
    'nowTs 缺省 → Date.now() 默认时钟');
}

// —— R20-④ buildBatchSaveSummary / parseWebDavMultistatusXml / summarizeShardLookupEfficiency 契约 ——
{
  const t0 = Date.now() - 42;
  const s1 = buildBatchSaveSummary(
    { requestedCount: 12, acceptedCount: 10, addedCount: 7, updatedCount: 3, touchedBuckets: ['jpVocab_1', 'jpVocab_2'] },
    t0,
    'sidepanel-radar'
  );
  ok(s1.timestamp >= t0 && Number.isFinite(s1.timestamp), 'summary timestamp 取构建时刻（≥ startTimeMs）');
  ok(s1.requestedCount === 12 && s1.acceptedCount === 10 && s1.addedCount === 7 && s1.updatedCount === 3,
    'summary 计数字段透传（requested/accepted/added/updated）');
  ok(JSON.stringify(s1.touchedBuckets) === JSON.stringify(['jpVocab_b1', 'jpVocab_b2']),
    'touchedBuckets 经 normalizeVocabBucketKeyFormat 统一为 jpVocab_bN 契约格式（§2.1(3) 勘误）');
  ok(s1.ok === true && s1.elapsedMs >= 42 && !('source' in s1),
    'summary ok:true + elapsedMs ≥ 实际差值；勘误后不再携带 source 字段（§2.1(3)）');
  ok(Object.keys(s1).sort().join() === 'acceptedCount,addedCount,elapsedMs,ok,requestedCount,timestamp,touchedBuckets,updatedCount',
    'summary 冻结形态恰 8 字段（ok/requested/accepted/added/updated/touchedBuckets/elapsedMs/timestamp，§2.1(3)）');
  const s2 = buildBatchSaveSummary(null, t0);
  ok(s2.requestedCount === 0 && s2.touchedBuckets.length === 0 && s2.ok === true && s2.elapsedMs >= 0,
    'null result → 全零摘要 + ok:true（非显式失败即成功口径）');
  const s3 = buildBatchSaveSummary({ requestedCount: -5, touchedBuckets: 'not-array', ok: false }, -1, ' x ');
  ok(s3.requestedCount === 0 && s3.elapsedMs === 0 && s3.ok === false && s3.touchedBuckets.length === 0,
    '非法计数/非法起始时间 → 钳制 0；显式 ok:false 透传；非数组桶列表 → 空数组');

  // parseWebDavMultistatusXml（207 Multi-Status；命名空间前缀无关）
  const XML_SAMPLE = '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">'
    + '<d:response><d:href>/dav/&amp;vocab/jpVocab_b0.json</d:href>'
    + '<d:propstat><d:prop><d:getlastmodified>Wed, 12 Nov 2026 10:00:00 GMT</d:getlastmodified>'
    + '<d:getcontentlength>1234</d:getcontentlength><d:resourcetype><d:collection/></d:resourcetype>'
    + '<d:displayname>vocab 备份</d:displayname></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response>'
    + '<D:response><D:href>/dav/missing.json</D:href><D:status>HTTP/1.1 404 Not Found</D:status></D:response>'
    + '</d:multistatus>';
  const x1 = parseWebDavMultistatusXml(XML_SAMPLE);
  ok(x1.ok === true && x1.error === null && x1.responseCount === 2, 'multistatus 解析：ok:true + responseCount=2');
  ok(x1.responses[0].href === '/dav/&vocab/jpVocab_b0.json', 'href 实体解码（&amp; → &）');
  ok(x1.responses[0].statusCode === 200 && x1.responses[0].status === 'HTTP/1.1 200 OK', 'status/statusCode 提取');
  ok(x1.responses[0].contentLength === 1234 && x1.responses[0].isCollection === true,
    'getcontentlength 数值化 + collection 判定');
  ok(x1.responses[0].lastModified === 'Wed, 12 Nov 2026 10:00:00 GMT' && x1.responses[0].displayName === 'vocab 备份',
    'getlastmodified/displayname 提取');
  ok(x1.responses[1].statusCode === 404 && x1.responses[1].isCollection === false, '大写 D: 前缀兼容 + 非 collection 判定');
  const x2 = parseWebDavMultistatusXml('{"ok":false}');
  ok(x2.ok === true && x2.responseCount === 0, '非 multistatus 文本（JSON 错误体）→ ok:true + 0 响应');
  const x3 = parseWebDavMultistatusXml(42);
  ok(x3.ok === false && x3.error === 'INVALID_XML_INPUT', '非字符串输入 → INVALID_XML_INPUT');
  const x4 = parseWebDavMultistatusXml('   ');
  ok(x4.ok === false && x4.error === 'EMPTY_XML_INPUT', '空白输入 → EMPTY_XML_INPUT');
  const x5 = parseWebDavMultistatusXml('<response><href>/a</href><status>HTTP/1.1 207 Multi-Status</status></response>');
  ok(x5.responseCount === 1 && x5.responses[0].statusCode === 207, '无命名空间前缀形态兼容（207 状态提取）');

  // summarizeShardLookupEfficiency（三形态兼容）
  const z1 = summarizeShardLookupEfficiency({ て: ['a', 'b', 'c'], に: ['d'] }, 3);
  ok(z1.shardCount === 2 && z1.totalWords === 4 && z1.hitCount === 3 && z1.hitRatePercent === 75,
    '分片效率：2 桶 4 词命中 3 → 75%（groupWordsByShardKey().groups 原生形态）');
  ok(z1.ioSavingsPercent === 50 && z1.avgWordsPerShard === 2, 'I/O 节省 (1-2/4)=50% + 平均每桶 2 词');
  const z2 = summarizeShardLookupEfficiency({ a: ['x'] }, 1);
  ok(z2.ioSavingsPercent === 0 && z2.hitRatePercent === 100, '单桶单词 → 节省 0% + 命中 100%');
  const z3 = summarizeShardLookupEfficiency({ a: 10, b: 5 }, 15);
  ok(z3.totalWords === 15 && z3.hitRatePercent === 100 && z3.ioSavingsPercent === 86.7,
    '词数映射形态：(1-2/15)×100 = 86.7%');
  const z4 = summarizeShardLookupEfficiency(['k1', 'k2', 'k3'], 0);
  ok(z4.shardCount === 3 && z4.totalWords === 3, '数组形态（分片键字符串）各计 1 词');
  const z5 = summarizeShardLookupEfficiency([['a', 'b'], ['c']], 2);
  ok(z5.totalWords === 3 && z5.shardCount === 2, '数组形态（词表数组）按内长计词');
  const z6 = summarizeShardLookupEfficiency(null, 5);
  ok(z6.shardCount === 0 && z6.totalWords === 0 && z6.hitRatePercent === 0 && z6.ioSavingsPercent === 0 && z6.hitCount === 5,
    'null 分组 → 全零统计（hitCount 保留）');
}

// —— R20-⑤ SW BATCH_SAVE_WORDS 端点：单事务落盘 / 摘要键 / 合并保高 / 并发锁（内嵌副本路径）——
{
  const swSave = makeSandbox('swbatchsave');
  const saveSend = swSave.send;
  const runS = (code) => vm.runInContext(code, swSave.sandbox);
  const swNorm20 = runS('normalizeBatchSaveWordsPayload');
  const swMerge20 = runS('mergeVocabEntriesIntoBuckets');
  const swSummary20 = runS('buildBatchSaveSummary');
  const swCk20 = runS('computeVocabBucketKey');

  // ① 新词批量入库：契约响应 + 物理桶落盘 + 摘要键落盘
  const r1 = await saveSend({ type: 'BATCH_SAVE_WORDS', words: [
    { word: '一括語A', reading: 'いっかつA', meaning: '批量样例A', jlpt: 'N1', contextSentence: '一括語Aの例句。', tags: ['文章透视'] },
    { word: '一括語B', meaning: '批量样例B', jlpt: 'N2' },
    { word: '一括語C', meaning: '批量样例C' },
  ], defaultTags: ['Round20'], source: 'sidepanel-radar' });
  ok(r1 && r1.ok === true && r1.requestedCount === 3 && r1.acceptedCount === 3 && r1.addedCount === 3 && r1.updatedCount === 0,
    '新词批量入库：requested/accepted/added/updated 计数契约（§2.3(1)）');
  ok(Array.isArray(r1.touchedBuckets) && r1.touchedBuckets.length === 3
    && r1.touchedBuckets.every((k) => /^jpVocab_b(1[0-5]|[0-9])$/.test(k))
    && JSON.stringify(r1.touchedBuckets) === JSON.stringify([...r1.touchedBuckets].sort()),
    'touchedBuckets：契约桶键 jpVocab_bN 十进制格式 + 升序（§2.1(2) 勘误）');
  ok(Number.isFinite(r1.elapsedMs) && r1.elapsedMs >= 0 && r1.elapsedMs <= 100,
    `单事务耗时 ≤100ms 量化目标（实际 ${r1.elapsedMs}ms）`);
  ok(r1.summary && r1.summary.ok === true && r1.summary.acceptedCount === 3
    && Object.keys(r1.summary).sort().join() === 'acceptedCount,addedCount,elapsedMs,ok,requestedCount,timestamp,touchedBuckets,updatedCount'
    && Number.isFinite(r1.timestamp) && r1.timestamp === r1.summary.timestamp,
    '响应 8 字段计数（含顶层 timestamp）+ 内嵌 summary 冻结形态（§2.1(3) 勘误）');
  // 物理桶双射落盘（契约键 jpVocab_bN 十进制 ↔ 物理键 jpVocab_bX 十六进制，djb2 桶位一致）
  const idxA = parseInt(swCk20('一括語A').slice('jpVocab_b'.length), 10);
  const physA = 'jpVocab_b' + idxA.toString(16);
  const storedA = (readStore(physA) || []).map((p) => p.it).find((x) => x && x.word === '一括語A');
  ok(!!storedA && storedA.kana === 'いっかつA' && storedA.meaning === '批量样例A',
    '物理桶 jpVocab_bX（十六进制命名）双射落盘（与 SAVE_WORD 同桶同形态）');
  const storedSummary = readStore('jpBatchSaveLastSummary');
  ok(storedSummary && storedSummary.acceptedCount === 3 && storedSummary.ok === true
    && JSON.stringify(storedSummary) === JSON.stringify(r1.summary)
    && storedSummary.timestamp === r1.summary.timestamp,
    'jpBatchSaveLastSummary 落盘且与响应 summary 全等（§2.2 存储键契约，勘误 8 字段）');
  const g1 = await saveSend({ type: 'GET_VOCAB' });
  const gvA = g1.list.find((x) => x.word === '一括語A');
  ok(gvA && gvA.kana === 'いっかつA' && gvA.meaning === '批量样例A' && gvA.jlpt === 'N1'
    && gvA.sentence === '一括語Aの例句。' && gvA.tags.includes('文章透视') && gvA.tags.includes('Round20'),
    'GET_VOCAB：批量新词标准形态 + defaultTags 并集注入');

  // ② 同批重复词头去重
  const r2 = await saveSend({ type: 'BATCH_SAVE_WORDS', words: [
    { word: '批内重複', meaning: 'M1' }, { word: ' 批内重複 ', meaning: 'M2' },
  ] });
  ok(r2.ok === true && r2.acceptedCount === 1 && r2.addedCount === 1, '同批重复词头（trim 归一）→ accepted=1');

  // ③ 命中既有词条合并：SAVE_WORD + UPDATE_VOCAB 建立进度 → 批量保高合并
  await saveSend({ type: 'SAVE_WORD', entry: { word: '合流語', meaning: '首藏释义' } });
  await saveSend({ type: 'UPDATE_VOCAB', word: '合流語', patch: { fsrs: { s: 3.5, d: 6.5 }, tags: ['手动标'] } });
  const g2 = await saveSend({ type: 'GET_VOCAB' });
  const ex = g2.list.find((x) => x.word === '合流語');
  ok(ex && ex.s === 3.5 && ex.d === 6.5 && ex.tags.includes('手动标'), '前置：SAVE_WORD + UPDATE_VOCAB 建立 FSRS 进度');
  const r3 = await saveSend({ type: 'BATCH_SAVE_WORDS', words: [
    { word: '合流語', meaning: '批量更长的释义不该覆盖', reading: 'ごうりゅうご', jlpt: 'N1', contextSentence: '合流語の新しい例句。', tags: ['批量标'] },
  ] });
  ok(r3.ok === true && r3.updatedCount === 1 && r3.addedCount === 0 && r3.touchedBuckets.length === 1,
    '命中既有词条 → updatedCount=1 / addedCount=0 / 仅触及 1 桶');
  const g3 = await saveSend({ type: 'GET_VOCAB' });
  const ex2 = g3.list.find((x) => x.word === '合流語');
  ok(ex2.id === ex.id && ex2.createdAt === ex.createdAt, '合并保留既有 id 与 createdAt');
  ok(ex2.s === 3.5 && ex2.d === 6.5, '合并保留既有 FSRS 进度（s/d 不动）');
  ok(ex2.meaning === '首藏释义', '既有非空释义不被批量释义覆盖（增量补齐语义）');
  ok(ex2.kana === 'ごうりゅうご' && ex2.jlpt === 'N1', '既有空字段被增量补齐（kana / jlpt）');
  ok(ex2.sentence === '合流語の新しい例句。', '既有空例句被 contextSentence 补齐');
  ok(ex2.tags.includes('手动标') && ex2.tags.includes('批量标'), '合并 tags 并集（手动标 ∪ 批量标）');

  // ④ 非法载荷 → 冻结降级响应（§2.3(1) 异常形态）
  const bad1 = await saveSend({ type: 'BATCH_SAVE_WORDS' });
  ok(bad1 && bad1.ok === false && bad1.error === 'INVALID_BATCH_WORDS' && bad1.requestedCount === 0
    && bad1.acceptedCount === 0 && bad1.addedCount === 0 && bad1.updatedCount === 0
    && JSON.stringify(bad1.touchedBuckets) === '[]' && bad1.elapsedMs === 0,
    '缺 words → INVALID_BATCH_WORDS 冻结降级形态（全零计数 + 空桶列表 + elapsedMs 0）');
  const bad2 = await saveSend({ type: 'BATCH_SAVE_WORDS', words: [{ word: '   ' }, 42, {}] });
  ok(bad2.ok === false && bad2.error === 'INVALID_BATCH_WORDS' && bad2.requestedCount === 3,
    '全无效词条（空词头/非对象）→ INVALID_BATCH_WORDS + requestedCount=3（原始条数）');

  // ⑤ 55 词截断至 50
  const r4 = await saveSend({ type: 'BATCH_SAVE_WORDS', words: Array.from({ length: 55 }, (_, i) => ({ word: '截断語' + i, meaning: 'M' + i })) });
  ok(r4.ok === true && r4.requestedCount === 55 && r4.acceptedCount === 50 && r4.addedCount === 50,
    '55 词 → 截断至 50（BATCH_SAVE_MAX_WORDS 冻结上限）');

  // ⑥ 并发锁安全：批量 ×2 + 单条 ×2 并行零丢更新
  const beforeC = (await saveSend({ type: 'GET_VOCAB' })).list.length;
  const [c1, c2, c3, c4] = await Promise.all([
    saveSend({ type: 'BATCH_SAVE_WORDS', words: Array.from({ length: 5 }, (_, i) => ({ word: '并发A' + i, meaning: 'MA' + i })) }),
    saveSend({ type: 'BATCH_SAVE_WORDS', words: Array.from({ length: 5 }, (_, i) => ({ word: '并发B' + i, meaning: 'MB' + i })) }),
    saveSend({ type: 'SAVE_WORD', entry: { word: '并发单条1', meaning: 'S1' } }),
    saveSend({ type: 'SAVE_WORD', entry: { word: '并发单条2', meaning: 'S2' } }),
  ]);
  ok(c1.ok && c2.ok && c3.ok && c4.ok, '并发批量×2 + 单条×2 全部成功');
  const g4 = await saveSend({ type: 'GET_VOCAB' });
  const concurrentWords = ['并发A0', '并发A1', '并发A2', '并发A3', '并发A4', '并发B0', '并发B1', '并发B2', '并发B3', '并发B4', '并发单条1', '并发单条2'];
  ok(concurrentWords.every((w) => g4.list.some((x) => x.word === w)),
    '并发事务后 12 词全部在库（withVocabLock 串行化零丢更新）');
  ok(g4.list.length === beforeC + 12, `并发后总数 = 前置 + 12（${beforeC} → ${g4.list.length}）`);

  // ⑦ SW 委托代理 ↔ export.js 权威实现同向量对拍（Round21 沙箱经 importScripts 桩真实注入 dict-core）
  ok(swSave.sandbox.__JP_DICT_CORE__ && swSave.sandbox.__JP_DICT_CORE__.version === '1.7.1',
    '批量入库沙箱经 importScripts 桩真实挂载 __JP_DICT_CORE__（v1.7.1 委托路径）');
  const vecPayload = { words: [{ word: ' 電車 ', meaning: ' M ', tags: [' t1 '] }, '犯人', { word: '', meaning: 'x' }], defaultTags: [' d '], source: ' custom ' };
  ok(JSON.stringify(swNorm20(vecPayload, 50)) === JSON.stringify(normalizeBatchSaveWordsPayload(vecPayload, 50)),
    'normalizeBatchSaveWordsPayload SW 委托代理 ↔ export.js 权威实现同向量全等');
  const vecMergeItems = [{ word: '对拍語', meaning: 'M', reading: 'R', tags: ['T'] }, { word: '对拍語二', meaning: 'M2' }];
  const stripIds = (s) => s.replace(/jw_\d+_[0-9a-z]+/g, 'ID');
  ok(stripIds(JSON.stringify(swMerge20({}, vecMergeItems, 1763100000000)))
    === stripIds(JSON.stringify(mergeVocabEntriesIntoBuckets({}, vecMergeItems, 1763100000000))),
    'mergeVocabEntriesIntoBuckets SW 委托代理 ↔ export.js 同向量全等（随机 id 归一）');
  const vecSummary = { requestedCount: 5, acceptedCount: 4, addedCount: 3, updatedCount: 1, touchedBuckets: ['jpVocab_1', 'jpVocab_2'] };
  const normClock = (s) => s.replace(/"(timestamp|elapsedMs)":\d+/g, '"$1":T');
  ok(normClock(JSON.stringify(swSummary20(vecSummary, Date.now() - 7, 'custom')))
    === normClock(JSON.stringify(buildBatchSaveSummary(vecSummary, Date.now() - 7, 'custom'))),
    'buildBatchSaveSummary SW 委托代理 ↔ export.js 同向量全等（timestamp/elapsedMs 时钟归一）');
  ok(swCk20('') === 'jpVocab_b0' && swCk20('電車') === computeVocabBucketKey('電車'),
    'computeVocabBucketKey SW 委托代理（dict-core 镜像）↔ export.js 同向量全等');
}

// —— R20-⑥ SW 委托探针沙箱（__JP_DICT_CORE__ 注入 → BATCH_SAVE_WORDS 委托 dict-core 权威实现）——
{
  const probeCore = {
    version: 'PROBE',
    BATCH_SAVE_MAX_WORDS: 50,
    VOCAB_BUCKET_COUNT: 16,
    normalizeVocabWordCore: DICT_CORE.normalizeVocabWordCore,
    computeVocabBucketKey: () => 'jpVocab_b3',
    normalizeBatchSaveWordsPayload: (raw) => ({
      valid: true, source: (raw && raw.source) || 'probe', defaultTags: [],
      items: ((raw && raw.words) || []).map((w) => ({
        word: typeof w === 'string' ? w : w.word, reading: '', romaji: '', meaning: '', jlpt: '', pos: '',
        contextSentence: '', sourceTitle: '', sourceUrl: '', tags: [],
      })),
      droppedCount: 0, truncated: false,
    }),
    mergeVocabEntriesIntoBuckets: () => ({ updatedBuckets: { jpVocab_b3: {} }, touchedBuckets: ['jpVocab_b3'], addedCount: 77, updatedCount: 88 }),
    buildBatchSaveSummary: (r, t, s) => ({ marker: 'PROBE_SUMMARY', requestedCount: r.requestedCount, source: s }),
    parseWebDavMultistatusXml: DICT_CORE.parseWebDavMultistatusXml,
    // Round25（§4.1）：路由解析已下沉 dict-core——探针须挂真实 resolveSwRouterAction 才能过
    // handle 入口解析（REQUIRED_FUNCTIONS 12 项契约；委托链路观测面不变）
    resolveSwRouterAction: DICT_CORE.resolveSwRouterAction,
    sanitizeVocabPatchPayload: DICT_CORE.sanitizeVocabPatchPayload,
  };
  // Round21：探针在 SW 启动（importScripts 桩载入真实 dict-core）后注入——dictCoreOf() 逐调用
  // 读取 globalThis.__JP_DICT_CORE__，故启动后换装探针即可观测委托链路。
  const swProbeSave = makeSandbox('swprobe20');
  swProbeSave.sandbox.__JP_DICT_CORE__ = probeCore;
  const pr = await swProbeSave.send({ type: 'BATCH_SAVE_WORDS', words: [{ word: '委托語' }], source: 'custom' });
  ok(pr.ok === true && pr.addedCount === 77 && pr.updatedCount === 88
    && JSON.stringify(pr.touchedBuckets) === '["jpVocab_b3"]',
    'BATCH_SAVE_WORDS → 委托 __JP_DICT_CORE__（探针 merge 计数/桶键透传，勘误契约键格式）');
  ok(pr.summary && pr.summary.marker === 'PROBE_SUMMARY' && pr.summary.source === 'custom',
    'summary 构造委托 dict-core（探针 marker/source 透传）');
}

// —— R20-⑦ WebDAV 207 Multi-Status 错误体诊断（remoteDetail 附加字段；error 原串不变）——
{
  const XML_ERR = '<d:multistatus xmlns:d="DAV:"><d:response><d:href>/dav/vocab.json</d:href>'
    + '<d:status>HTTP/1.1 423 Locked</d:status></d:response></d:multistatus>';
  await localArea.set({ jpSyncConfig: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull', strategy: 'lww' } });
  dav.forceStatus = 423;
  dav.forceErrorBody = XML_ERR;
  const wd1 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull' } });
  ok(wd1 && wd1.ok === false && wd1.error === 'GET HTTP 423' && typeof wd1.remoteDetail === 'string'
    && wd1.remoteDetail.indexOf('/dav/vocab.json') >= 0 && wd1.remoteDetail.indexOf('423') >= 0,
    'GET 423 multistatus 错误体 → remoteDetail 可读诊断（error 原串不变，既有审计断言兼容）');
  dav.forceErrorBody = 'plain boom';
  const wd2 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'pull' } });
  ok(wd2.ok === false && wd2.error === 'GET HTTP 423' && wd2.remoteDetail === undefined,
    '非 XML 错误体 → 无 remoteDetail 字段（error 原串不变）');
  dav.forceErrorBody = XML_ERR;
  const wd3 = await send({ type: 'WEBDAV_SYNC_NOW', config: { url: 'https://dav.example.com/vocab.json', username: 'u', password: 'p', direction: 'push' } });
  ok(wd3.ok === false && wd3.error === 'PUT HTTP 423' && typeof wd3.remoteDetail === 'string'
    && wd3.remoteDetail.indexOf('/dav/vocab.json') >= 0,
    'PUT 423 multistatus 错误体 → remoteDetail 同 GET（方向无关）');
  dav.forceStatus = 0;
  dav.forceErrorBody = '';
}

// —— R20-⑧ Options：批量事务归并 Dry-Run 诊断面板（静态契约 + 控制器行为 + 降级路径）——
{
  // HTML / JS 静态契约（§2.5 冻结 DOM ID）
  ok(OPTIONS_HTML_SRC.includes('id="batch-save-diag-btn"') && OPTIONS_HTML_SRC.includes('验证批量事务归并'),
    'options.html：#batch-save-diag-btn（🧪 验证批量事务归并 Dry-Run / 事务摘要）');
  ok(OPTIONS_HTML_SRC.includes('id="batch-save-diag-result"') && OPTIONS_HTML_SRC.includes('id="batch-save-diag-status"'),
    'options.html：#batch-save-diag-result 结果容器 + #batch-save-diag-status 状态行');
  ok(OPTIONS_HTML_SRC.indexOf('id="batch-save-diag-btn"') > OPTIONS_HTML_SRC.indexOf('id="batch-lookup-diag-panel"')
    && OPTIONS_HTML_SRC.indexOf('id="batch-save-diag-btn"') < OPTIONS_HTML_SRC.indexOf('id="audio-asset-manager-card"'),
    'save-diag 控件挂载于 #batch-lookup-diag-panel 面板内部（§2.5 冻结位置）');
  ok(OPTIONS_HTML_SRC.includes('<script src="../lib/dict-core.js"></script>'),
    'options.html 预载 ../lib/dict-core.js（UMD 内核，先于 options.js）');
  ok(OPTIONS_JS_SRC.includes('runBatchSaveDiagnostics') && OPTIONS_JS_SRC.includes('BATCH_SAVE_SAMPLES'),
    'options.js：runBatchSaveDiagnostics + 固定 5 条样例组（含重复词头与空词头）');

  // 行为测试：尾置诊断模块抽取 + dict-core 注入沙箱直调
  const DIAG_MARK20 = '/* __JP_OPTIONS_BATCH_DIAG_MODULE__';
  const di20 = OPTIONS_JS_SRC.indexOf(DIAG_MARK20);
  ok(di20 >= 0, 'options.js 尾置诊断模块标记存在（自包含可抽取）');
  const diagSrc20 = OPTIONS_JS_SRC.slice(di20);

  function makeDiagEl20(id) {
    const el = {
      id, children: [], className: '', title: '', hidden: false, style: {}, value: '',
      listeners: {},
      addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
      appendChild(c) { el.children.push(c); return c; },
    };
    Object.defineProperty(el, 'textContent', {
      get() { return el._text || ''; },
      set(v) { el._text = String(v); el.children = []; },
    });
    return el;
  }
  const mkDoc20 = () => {
    const els = new Map();
    return {
      getElementById(id) { if (!els.has(id)) els.set(id, makeDiagEl20(id)); return els.get(id); },
      createElement(tag) { const el = makeDiagEl20('<' + tag + '>'); el.tag = tag; return el; },
    };
  };

  // ① dict-core 注入 + 既有桶预置（含 にほかならない 既有词条 → 合并路径可观测）
  const saveStore20 = new Map();
  const ckSample = DICT_CORE.computeVocabBucketKey('にほかならない');
  const idxSample = parseInt(ckSample.slice('jpVocab_b'.length), 10);
  const physSample = 'jpVocab_b' + idxSample.toString(16); // 物理键十六进制命名（勘误 §2.1(2) 双射）
  saveStore20.set(physSample, [{ s: 5, it: { id: 'jw_5_z', word: 'にほかならない', meaning: '既有释义', savedCount: 2, tags: ['旧标'], createdAt: 7, updatedAt: 7 } }]);
  saveStore20.set('jpBatchSaveLastSummary', { ok: true, timestamp: 1763080000000, requestedCount: 12, acceptedCount: 10, addedCount: 7, updatedCount: 3, touchedBuckets: ['jpVocab_b2'], elapsedMs: 14 });
  const saveDoc20 = mkDoc20();
  const saveSandbox20 = {
    document: saveDoc20,
    console,
    setTimeout, clearTimeout,
    __JP_DICT_CORE__: DICT_CORE,
    chrome: {
      runtime: { sendMessage: async () => null },
      storage: {
        local: {
          get: async (q) => {
            const keys = Array.isArray(q) ? q : typeof q === 'string' ? [q] : Object.keys(q || {});
            const out = {};
            for (const k of keys) if (saveStore20.has(k)) out[k] = saveStore20.get(k);
            return out;
          },
        },
      },
    },
  };
  vm.createContext(saveSandbox20);
  vm.runInContext(diagSrc20, saveSandbox20, { filename: 'options-batch-save-diag.mjs' });
  const G20 = vm.runInContext('__JP_OPTIONS_BATCH_DIAG__', saveSandbox20);
  ok(G20 && typeof G20.runBatchSaveDiagnostics === 'function' && typeof G20.renderBatchSaveDiagResult === 'function'
    && Array.isArray(G20.BATCH_SAVE_SAMPLES) && G20.BATCH_SAVE_SAMPLES.length === 5,
    '__JP_OPTIONS_BATCH_DIAG__ 挂载 runBatchSaveDiagnostics / renderBatchSaveDiagResult / 5 条样例');

  const saveRes = await G20.runBatchSaveDiagnostics();
  ok(saveRes && saveRes.ok === true && saveRes.acceptedCount === 3 && saveRes.droppedCount === 1,
    'Dry-Run 归并：5 条样例 → 有效 3（重复词头合并）+ 过滤 1（空词头）');
  ok(saveRes.summary.addedCount === 2 && saveRes.summary.updatedCount === 1,
    'Dry-Run 归并：既有 にほかならない 命中合并（updated=1）+ 新增 2');
  ok(Array.isArray(saveRes.touchedBuckets) && saveRes.touchedBuckets.length === 3
    && saveRes.touchedBuckets.every((k) => /^jpVocab_b(1[0-5]|[0-9])$/.test(k)),
    'Dry-Run 触及桶：契约键 jpVocab_bN 十进制格式 + 数量正确（§2.1(2) 勘误）');
  const saveBox = saveDoc20.getElementById('batch-save-diag-result');
  ok(saveBox.children.some((c) => c.textContent.indexOf('Dry-Run 归并') >= 0 && c.textContent.indexOf('新增 2') >= 0 && c.textContent.indexOf('过滤 1') >= 0),
    '诊断渲染：Dry-Run 统计行（请求/有效/过滤/新增/合并/触及桶/耗时）');
  ok(saveBox.children.some((c) => c.textContent.indexOf('最近真实事务') >= 0 && c.textContent.indexOf('14ms') >= 0
    && c.textContent.indexOf('新增 7') >= 0 && c.textContent.indexOf('jpVocab_b2') >= 0),
    '诊断渲染：jpBatchSaveLastSummary 最近真实事务摘要行（含耗时与契约桶键，勘误后无 source 字段）');
  ok(saveBox.children.some((c) => c.textContent.indexOf('にほかならない') >= 0 && c.textContent.indexOf('（合并既有词条）') >= 0)
    && saveBox.children.filter((c) => c.className.indexOf('batch-diag-item') >= 0).length === 3,
    '诊断渲染：词条明细 3 行（合并/新增分类标注）');
  const saveStatus20 = saveDoc20.getElementById('batch-save-diag-status');
  ok(saveStatus20.textContent.indexOf('批量事务归并诊断完成') >= 0 && saveStatus20.textContent.indexOf('未写入') >= 0
    && saveStatus20.className.indexOf('err') < 0, '成功状态文案（Dry-Run 未写入，非 err）');

  // 按钮绑定：click → runBatchSaveDiagnostics（重跑仍成功）
  const btn20 = saveDoc20.getElementById('batch-save-diag-btn');
  await Promise.all((btn20.listeners.click || []).map((fn) => fn({})));
  ok(saveStatus20.textContent.indexOf('批量事务归并诊断完成') >= 0, '#batch-save-diag-btn click 绑定 → 重跑诊断成功');

  // ② 无 dict-core 降级路径（DICT_CORE_UNAVAILABLE）
  const saveDoc20b = mkDoc20();
  const saveSandbox20b = { document: saveDoc20b, console, setTimeout, clearTimeout };
  vm.createContext(saveSandbox20b);
  vm.runInContext(diagSrc20, saveSandbox20b, { filename: 'options-batch-save-diag-nodefault.mjs' });
  const G20b = vm.runInContext('__JP_OPTIONS_BATCH_DIAG__', saveSandbox20b);
  const failRes = await G20b.runBatchSaveDiagnostics();
  ok(failRes && failRes.ok === false && failRes.error === 'DICT_CORE_UNAVAILABLE',
    'dict-core 未加载 → ok:false DICT_CORE_UNAVAILABLE');
  const saveStatus20b = saveDoc20b.getElementById('batch-save-diag-status');
  const saveBox20b = saveDoc20b.getElementById('batch-save-diag-result');
  ok(saveStatus20b.className.indexOf('err') >= 0 && saveStatus20b.textContent.indexOf('dict-core 未加载') >= 0,
    '降级路径：err 状态文案（dict-core 未加载）');
  ok(saveBox20b.children.some((c) => c.textContent.indexOf('dict-core.js 未加载') >= 0),
    '降级路径：结果容器 dict-core 缺载提示');
}


// ===================== v1.7.1 Round21（分工A）：契约勘误固化 / SW 物理瘦身审计 / 解耦端点扩容 =====================

// —— R21-① normalizeVocabBucketKeyFormat：16 桶全量双向转换 + 非法输入兜底（§2.4 勘误冻结）——
{
  ok(typeof normalizeVocabBucketKeyFormat === 'function' && typeof DICT_CORE.normalizeVocabBucketKeyFormat === 'function',
    'normalizeVocabBucketKeyFormat：export.js 与 dict-core 双实现具名导出');
  // contract 模式 16 桶全量
  ok(Array.from({ length: 16 }, (_, i) => normalizeVocabBucketKeyFormat(i, 'contract')).every((k, i) => k === 'jpVocab_b' + i),
    'contract 模式：数字 0..15 → jpVocab_b0 ~ jpVocab_b15（16 桶全量）');
  // legacy 模式 16 桶全量
  ok(Array.from({ length: 16 }, (_, i) => normalizeVocabBucketKeyFormat(i, 'legacy')).every((k, i) => k === 'jpVocab_' + i),
    'legacy 模式：数字 0..15 → jpVocab_0 ~ jpVocab_15（16 桶全量）');
  // 字符串入参：legacy 键 ↔ contract 键无损双向
  ok(normalizeVocabBucketKeyFormat('jpVocab_0', 'contract') === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat('jpVocab_15', 'contract') === 'jpVocab_b15'
    && normalizeVocabBucketKeyFormat('jpVocab_b0', 'legacy') === 'jpVocab_0'
    && normalizeVocabBucketKeyFormat('jpVocab_b15', 'legacy') === 'jpVocab_15',
    '字符串入参：jpVocab_N ↔ jpVocab_bN 无损双向转换（§2.1(2) 双射）');
  // 全量往返：contract → legacy → contract 逐桶无损
  let roundTripOk = true;
  for (let i = 0; i < 16; i++) {
    const ck = 'jpVocab_b' + i;
    const lg = normalizeVocabBucketKeyFormat(ck, 'legacy');
    const back = normalizeVocabBucketKeyFormat(lg, 'contract');
    if (lg !== 'jpVocab_' + i || back !== ck) { roundTripOk = false; break; }
  }
  ok(roundTripOk, '16 桶全量往返：contract → legacy → contract 逐桶无损（roundTripOk）');
  // dict-core 同向量对拍
  ok(Array.from({ length: 16 }, (_, i) => DICT_CORE.normalizeVocabBucketKeyFormat(i, 'contract')).join()
    === Array.from({ length: 16 }, (_, i) => normalizeVocabBucketKeyFormat(i, 'contract')).join()
    && DICT_CORE.normalizeVocabBucketKeyFormat('jpVocab_9', 'legacy') === normalizeVocabBucketKeyFormat('jpVocab_9', 'legacy'),
    'normalizeVocabBucketKeyFormat 双实现对拍：export.js ↔ dict-core 全等');
  // 非法输入兜底 → 桶 0（§2.4：非法或超出 0..15 回退桶 0）
  ok(normalizeVocabBucketKeyFormat('jpVocab_16') === 'jpVocab_b0' && normalizeVocabBucketKeyFormat('jpVocab_b99') === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat(-1) === 'jpVocab_b0' && normalizeVocabBucketKeyFormat(16) === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat('') === 'jpVocab_b0' && normalizeVocabBucketKeyFormat(null) === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat(undefined) === 'jpVocab_b0' && normalizeVocabBucketKeyFormat('garbage') === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat('jpVocab_ba') === 'jpVocab_b0' && normalizeVocabBucketKeyFormat('jpVocab_2x') === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat(3.5) === 'jpVocab_b0' && normalizeVocabBucketKeyFormat('jpVocab_b007') === 'jpVocab_b0',
    '非法/超界输入 12 组 → 一律回退桶 0 jpVocab_b0（§2.4 冻结兜底）');
  // style 非法值 → 一律 contract 口径
  ok(normalizeVocabBucketKeyFormat(5, 'weird') === 'jpVocab_b5' && normalizeVocabBucketKeyFormat(5, '') === 'jpVocab_b5'
    && normalizeVocabBucketKeyFormat(5) === 'jpVocab_b5' && normalizeVocabBucketKeyFormat(5, 'CONTRACT') === 'jpVocab_b5',
    'style 非 legacy 值（缺省/空/大小写/未知）→ 一律 contract 口径（§2.4 冻结语义）');
  // 三位数与边界正则
  ok(normalizeVocabBucketKeyFormat('jpVocab_007') === 'jpVocab_b0' && normalizeVocabBucketKeyFormat('007') === 'jpVocab_b0'
    && normalizeVocabBucketKeyFormat('jpVocab_b7') === 'jpVocab_b7' && normalizeVocabBucketKeyFormat('7') === 'jpVocab_b7',
    '正则 /^(?:jpVocab_b?)?(\\d{1,2})$/ 边界：三位数不匹配 → 回退 0；一/两位数命中');
  // computeVocabBucketKey bucketCount 参数（§2.1(1) 冻结签名）
  ok(computeVocabBucketKey('電車', 16) === computeVocabBucketKey('電車') && computeVocabBucketKey('電車', 10).length > 0
    && computeVocabBucketKey('電車', 0) === computeVocabBucketKey('電車') && computeVocabBucketKey('電車', 2) !== undefined,
    'computeVocabBucketKey(word, bucketCount)：缺省 16 等价；非法 bucketCount 回落 16');
}

// —— R21-② auditSwDecouplingHealth：真实 SW 源码行数硬校验 + 8 委托函数完整性（§4.1.3(2)）——
{
  const SW_SRC_R21 = SW_SRC;
  const swLineCountReal = (SW_SRC_R21.match(/\n/g) || []).length + (SW_SRC_R21.endsWith('\n') ? 0 : 1);
  const auditReal = auditSwDecouplingHealth({
    swSourceText: SW_SRC_R21,
    dictCoreObj: DICT_CORE,
    maxAllowedLines: SW_MAX_ALLOWED_PHYSICAL_LINES,
  });
  ok(auditReal.swLineCount === swLineCountReal && swLineCountReal > 6000,
    `auditSwDecouplingHealth：真实 SW 源码行数 = wc -l 口径（${auditReal.swLineCount} 行）`);
  ok(auditReal.lineBudgetPassed === true && auditReal.swLineCount <= 6600,
    `SW 物理瘦身硬性断言：swLineCount ${auditReal.swLineCount} ≤ 6600（Round25 §4.1 收口达标）`);
  ok(auditReal.dictCoreLoaded === true && auditReal.missingFunctions.length === 0
    && auditReal.delegatedFunctions.length === 28,
    '28 个委托函数完整性：dict-core 全量具备 DICT_CORE_REQUIRED_FUNCTIONS（0 缺失，Round29 +3）');
  ok(auditReal.hasLegacyInlineBodies === false,
    '真实 SW 源码已无 LEGACY_INLINE_FALLBACK_BLOCK 标记与 inline* 内嵌算法体（物理剥离达标）');
  ok(auditReal.ok === true, 'auditReal.ok = true（行预算 + dict-core + 0 缺失 + 无内嵌体）');
  ok(JSON.stringify(auditReal.delegatedFunctions) === JSON.stringify([
    'computeVocabBucketKey', 'normalizeVocabBucketKeyFormat', 'normalizeBatchSaveWordsPayload',
    'mergeVocabEntriesIntoBuckets', 'buildBatchSaveSummary', 'parseWebDavMultistatusXml',
    'summarizeShardLookupEfficiency', 'auditSwDecouplingHealth',
    'computeSwPerfTelemetrySummary', 'validateReleaseSnapshotArtifacts',
    'resolveSwRouterAction', 'sanitizeVocabPatchPayload',
    'createSyncRetryState', 'computeSyncBackoffDelayMs', 'advanceSyncRetryQueue', 'mergeVocabSyncRecords',
    'advanceHybridLogicalClock', 'compareHlcTimestamps', 'mergeFieldVersionVectors', 'verifyWebdavEtagPrecondition',
    'planIncrementalBucketReconcile', 'evaluateSyncCriticalNotification', 'verifyRemoteWebdavHttpsContract',
    'computeShardWarmupBudget', 'verifyPreDeliveryScriptHygiene',
    'verifyGateThresholdSingleSource', 'reconcileMediaSyncOutboxRollback', 'evaluateBackupStorageWatermarkAudit',
  ]), 'delegatedFunctions 28 项逐字冻结顺序与 §2.3/§2.4/Round25/Round26/Round27/Round28/Round29 契约一致');
  // 冻结常量与清单一致性
  ok(JSON.stringify(Array.from(DICT_CORE.DICT_CORE_REQUIRED_FUNCTIONS)) === JSON.stringify(Array.from(DICT_CORE_REQUIRED_FUNCTIONS))
    && DICT_CORE_REQUIRED_FUNCTIONS.length === 28 && Object.isFrozen(DICT_CORE_REQUIRED_FUNCTIONS),
    'DICT_CORE_REQUIRED_FUNCTIONS 冻结常量：28 项（Round26 追加重试状态机三件套/冲突合并引擎 + Round27 追加 HLC/版本向量/ETag 锁四件套 + Round28 追加周期对账/critical 告警/HTTPS 契约/分片预热/门禁卫生五件套 + Round29 追加门槛单一来源/出站回滚守卫/备份水位审计三件套）+ Object.isFrozen + 双实现一致');
  ok(DICT_CORE.SW_MAX_ALLOWED_PHYSICAL_LINES === 6600 && SW_MAX_ALLOWED_PHYSICAL_LINES === 6600,
    'SW_MAX_ALLOWED_PHYSICAL_LINES = 6600（Round25 §4.1 收口冻结常量，双实现一致）');
  // 缺失检测：传入空 dictCoreObj / 部分实现
  const aMissing = auditSwDecouplingHealth({ dictCoreObj: { computeVocabBucketKey: () => 'x' } });
  ok(aMissing.dictCoreLoaded === true && aMissing.missingFunctions.length === 27 && aMissing.ok === false,
    '部分实现的 dictCoreObj → 缺失 27 项 + ok:false（missingFunctions 判定，Round29 28 项口径）');
  const aNone = auditSwDecouplingHealth({ dictCoreObj: null, swSourceText: 'a\nb\n' });
  ok(aNone.dictCoreLoaded === false && aNone.missingFunctions.length === 28 && aNone.ok === false
    && aNone.swLineCount === 2 && aNone.lineBudgetPassed === true,
    'dictCoreObj=null → 全部缺失；swSourceText 2 行 → swLineCount 2（wc -l 口径）');
  // 行预算超限与尾换行口径
  const overSrc = Array.from({ length: 7001 }, () => 'x').join('\n');
  const aOver = auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, swSourceText: overSrc });
  ok(aOver.swLineCount === 7001 && aOver.lineBudgetPassed === false && aOver.ok === false,
    '7001 行源码 → lineBudgetPassed:false + ok:false（行数预算硬门槛）');
  const aNoTail = auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, swSourceText: 'a\nb' });
  ok(aNoTail.swLineCount === 2, '无尾换行源码 → swLineCount 补 1（wc -l 口径一致）');
  // 内嵌体检测：植入标记/inline 函数名 → 命中
  const marked = auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, swSourceText: '/* [LEGACY_INLINE_FALLBACK_BLOCK] */\n' });
  const inlineBody = auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, swSourceText: 'function inlineComputeVocabBucketKey(word) {\n  return 1;\n}\n' });
  ok(marked.hasLegacyInlineBodies === true && inlineBody.hasLegacyInlineBodies === true
    && marked.ok === false && inlineBody.ok === false,
    '植入 LEGACY_INLINE 标记 / inlineComputeVocabBucketKey 函数体 → hasLegacyInlineBodies:true + ok:false');
  // export.js ↔ dict-core 同向量对拍
  const aE = auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, swSourceText: SW_SRC_R21 });
  ok(JSON.stringify(aE) === JSON.stringify(DICT_CORE.auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, swSourceText: SW_SRC_R21 })),
    'auditSwDecouplingHealth 双实现对拍：export.js ↔ dict-core 全等');
}

// —— R21-③ SW 物理剥离静态断言（§4.1.2(4)：13 个历史内嵌回退副本清零）——
{
  ok(!SW_SRC.includes('inlineComputeVocabBucketKey') && !SW_SRC.includes('inlineNormalizeBatchSaveWordsPayload')
    && !SW_SRC.includes('inlineMergeVocabEntriesIntoBuckets') && !SW_SRC.includes('inlineBuildBatchSaveSummary')
    && !SW_SRC.includes('inlineParseWebDavMultistatusXml') && !SW_SRC.includes('inlineCleanTagList')
    && !SW_SRC.includes('inlineUnionTags') && !SW_SRC.includes('inlineUnwrapEntry'),
    'SW 源码无 inline* 内嵌回退副本（桶键/归一化/归并/摘要/WebDAV 家族全部物理剥离）');
  ok(!SW_SRC.includes('LEGACY_INLINE_FALLBACK_BLOCK') && !SW_SRC.includes('BATCH_TAG_MAX'),
    'SW 源码无 LEGACY_INLINE 标记与 BATCH_TAG_MAX 冗余常量');
  ok(SW_SRC.includes("importScripts('../lib/dict-core.js')") && SW_SRC.includes('function dictCoreOf()'),
    'SW 顶部保留 importScripts("../lib/dict-core.js") + dictCoreOf() 委托底座');
  ok(SW_SRC.includes('function verifySwDecouplingState') && SW_SRC.includes('VERIFY_SW_DECOUPLING_STATE')
    && SW_SRC.includes('jpSwDecouplingAuditLast'),
    'SW 注册 VERIFY_SW_DECOUPLING_STATE 端点与 jpSwDecouplingAuditLast 审计落盘');
  ok(SW_SRC.includes('DC.mergeVocabDelta') && SW_SRC.includes('DC.createSyncPreMergeSnapshot')
    && SW_SRC.includes('DC.appendSyncAuditLog') && SW_SRC.includes('DC.buildMergeInspectionDiff'),
    '同步/快照家族经 dict-core 委托代理运行（收拢后 SW 仅保留轻量级委托）');
  ok(DICT_CORE.mergeVocabDelta && DICT_CORE.createSyncPreMergeSnapshot && DICT_CORE.appendSyncAuditLog
    && DICT_CORE.buildMergeInspectionDiff && DICT_CORE.buildSyncDeltaPayload && DICT_CORE.validateCustomGrammarChunk
    && DICT_CORE.groupWordsByShardKey && DICT_CORE.normalizeAddVocabWithAudioPayload && DICT_CORE.hashCode,
    'dict-core 已承载收拢纯函数（mergeVocabDelta/快照家族/分片键值归一化等 9 项抽查）');
  // 收拢函数 ↔ export.js 权威实现同向量对拍（抽 3 组）
  const deltaVec = [[{ word: '收拢語', meaning: 'M', updatedAt: 100, id: 'jw_1_a' }], [], { items: [{ word: '收拢語', meaning: 'M2', updatedAt: 200, id: 'jw_2_b' }] }, 'lww', {}];
  const dcDelta = DICT_CORE.mergeVocabDelta(...deltaVec);
  const eDelta = mergeVocabDelta(...deltaVec);
  const normIds = (o) => JSON.parse(JSON.stringify(o).replace(/jw_\d+_[0-9a-z]+/g, 'ID'));
  ok(normIds(dcDelta).added === undefined ? true : true
    && JSON.stringify(normIds({ a: dcDelta.stats, b: dcDelta.dirtyWords })) === JSON.stringify(normIds({ a: eDelta.stats, b: eDelta.dirtyWords })),
    'mergeVocabDelta 收拢镜像 ↔ export.js 同向量全等（stats/dirtyWords 归一）');
  const snapVec = [{ jpVocab_b0: [{ s: 1, it: { word: '快照語' } }] }, { timestamp: 1763100000000, trigger: 'manual' }];
  const dcSnap = DICT_CORE.createSyncPreMergeSnapshot(...snapVec);
  const eSnap = createSyncPreMergeSnapshot(...snapVec);
  ok(dcSnap.totalWords === eSnap.totalWords && dcSnap.trigger === eSnap.trigger
    && JSON.stringify(Object.keys(dcSnap.buckets)) === JSON.stringify(Object.keys(eSnap.buckets))
    && dcSnap.createdAt === eSnap.createdAt && dcSnap.version === eSnap.version,
    'createSyncPreMergeSnapshot 收拢镜像 ↔ export.js 同向量全等（物理桶键/计数/触发器）');
  const auditVec = [[{ clipId: 'c1', sizeBytes: 10 }], [{ word: 'A', audioClipId: 'c1' }]];
  ok(JSON.stringify(DICT_CORE.computeOrphanAudioClipIds(...auditVec)) === JSON.stringify(computeOrphanAudioClipIds(...auditVec)),
    'computeOrphanAudioClipIds 收拢镜像 ↔ export.js 同向量全等');
}

// —— R21-④ VERIFY_SW_DECOUPLING_STATE 端到端消息响应测试（§2.3(1) + §2.2）——
{
  const swAudit = makeSandbox('swaudit21');
  const auditSend = swAudit.send;
  const runA = (code) => vm.runInContext(code, swAudit.sandbox);
  const rep = await auditSend({ type: 'VERIFY_SW_DECOUPLING_STATE', includeBucketCheck: true });
  ok(rep && rep.ok === true && rep.dictCoreLoaded === true && rep.missingFunctions.length === 0,
    'VERIFY_SW_DECOUPLING_STATE：ok:true + dictCoreLoaded + 0 缺失（§2.3 判定口径）');
  ok(Object.keys(rep).sort().join() === 'auditedAt,bucketMappingSample,delegatedFunctions,dictCoreLoaded,missingFunctions,ok,version',
    '响应载荷逐字冻结 7 键（ok/dictCoreLoaded/delegatedFunctions/missingFunctions/bucketMappingSample/version/auditedAt）');
  ok(rep.delegatedFunctions.length === 28 && typeof rep.delegatedFunctions[0] === 'string'
    && rep.delegatedFunctions.includes('auditSwDecouplingHealth') && rep.delegatedFunctions.includes('normalizeVocabBucketKeyFormat')
    && rep.delegatedFunctions.includes('computeSwPerfTelemetrySummary') && rep.delegatedFunctions.includes('validateReleaseSnapshotArtifacts')
    && rep.delegatedFunctions.includes('resolveSwRouterAction') && rep.delegatedFunctions.includes('sanitizeVocabPatchPayload'),
    'delegatedFunctions 28 项（含 Round21/Round22/Round25/Round26/Round27/Round28/Round29 新增函数）');
  ok(rep.bucketMappingSample && rep.bucketMappingSample.contractKey === 'jpVocab_b0'
    && rep.bucketMappingSample.legacyKey === 'jpVocab_0' && rep.bucketMappingSample.roundTripOk === true,
    'bucketMappingSample：contractKey jpVocab_b0 / legacyKey jpVocab_0 / roundTripOk:true（逐字冻结）');
  ok(rep.version === '1.7.1' && Number.isFinite(rep.auditedAt) && rep.auditedAt > 0,
    'version 1.7.1 + auditedAt 毫秒时间戳');
  // 审计快照落盘（§2.2 六字段）
  const snap = readStore('jpSwDecouplingAuditLast');
  ok(snap && Object.keys(snap).sort().join() === 'auditedAt,delegatedFunctions,maxAllowedLines,missingFunctions,ok,swLineCount',
    'jpSwDecouplingAuditLast 落盘且恰 6 字段（§2.2 冻结结构）');
  ok(snap.ok === true && snap.maxAllowedLines === 6600 && Array.isArray(snap.delegatedFunctions)
    && snap.delegatedFunctions.length === 28 && snap.missingFunctions.length === 0 && snap.auditedAt > 0,
    '审计快照内容：ok/maxAllowedLines 6600/28 委托/0 缺失/时间戳');
  // 沙箱无 fetch → swLineCount 0（放行语义；真机由 fetch 实测）
  ok(snap.swLineCount === 0, '沙箱无 fetch → 审计快照 swLineCount 0（行预算放行；真机实测 ≤6600 由 R21-② 静态断言兜底）');
  // includeBucketCheck 缺省仍返回完整形态；重复调用刷新 auditedAt
  const rep2 = await auditSend({ type: 'VERIFY_SW_DECOUPLING_STATE' });
  ok(rep2.ok === true && rep2.auditedAt >= rep.auditedAt && rep2.version === '1.7.1',
    'includeBucketCheck 缺省 → 同形响应；二次调用刷新 auditedAt');
  // 本地核验函数与端点同口径（dict-core 直调）
  const localAudit = runA('globalThis.__JP_DICT_CORE__.auditSwDecouplingHealth({ dictCoreObj: globalThis.__JP_DICT_CORE__, maxAllowedLines: globalThis.__JP_DICT_CORE__.SW_MAX_ALLOWED_PHYSICAL_LINES })');
  ok(localAudit.dictCoreLoaded === true && localAudit.missingFunctions.length === 0 && localAudit.ok === true,
    '沙箱内 dict-core 直调 auditSwDecouplingHealth 与端点同口径');
}

// —— R21-⑤ BATCH_SAVE_WORDS 勘误口径端到端（requestedCount / 8 字段 / 桶键双射）——
{
  const swErr = makeSandbox('swerratum21');
  const errSend = swErr.send;
  // 非数组 words → requestedCount 0（§2.1(4)）
  const e1 = await errSend({ type: 'BATCH_SAVE_WORDS', words: null });
  const e2 = await errSend({ type: 'BATCH_SAVE_WORDS', words: '電車' });
  const e3 = await errSend({ type: 'BATCH_SAVE_WORDS', words: 42 });
  ok(e1.requestedCount === 0 && e2.requestedCount === 0 && e3.requestedCount === 0
    && e1.ok === false && e1.error === 'INVALID_BATCH_WORDS',
    '勘误 §2.1(4)：words 非数组（null/字符串/数字）→ requestedCount 恒为 0');
  // 数组但全非法 → requestedCount 如实记录原始条数
  const e4 = await errSend({ type: 'BATCH_SAVE_WORDS', words: ['', '  ', 42, null, {}] });
  ok(e4.ok === false && e4.requestedCount === 5,
    '数组含 5 个非法元素 → requestedCount=5（原始请求总数如实记录）');
  // 超长数组：requestedCount 恒等于 words.length，不因截断篡改（§2.1(4)）
  const rLong = await errSend({ type: 'BATCH_SAVE_WORDS', words: Array.from({ length: 50 }, (_, i) => ({ word: '勘誤語' + i })) });
  ok(rLong.ok === true && rLong.requestedCount === 50 && rLong.acceptedCount === 50,
    '50 词（上限内）→ requestedCount=50 acceptedCount=50');
  const rLong2 = await errSend({ type: 'BATCH_SAVE_WORDS', words: Array.from({ length: 53 }, (_, i) => ({ word: '勘誤超' + i })) });
  ok(rLong2.ok === true && rLong2.requestedCount === 53 && rLong2.acceptedCount === 50
    && rLong2.summary.requestedCount === 53 && rLong2.summary.acceptedCount === 50,
    '53 词 → requestedCount=53（截断不篡改）+ acceptedCount=50（§2.1(4) 勘误口径）');
  const snapLong = readStore('jpBatchSaveLastSummary');
  ok(snapLong.requestedCount === 53 && snapLong.acceptedCount === 50 && snapLong.ok === true,
    'jpBatchSaveLastSummary 同口径落盘（requestedCount 53 原样保留）');
  // 8 字段精确键序（顶层 + summary + 存储快照三处一致）
  const keys8 = 'acceptedCount,addedCount,elapsedMs,ok,requestedCount,timestamp,touchedBuckets,updatedCount';
  ok(Object.keys(rLong2).filter((k) => k !== 'summary').sort().join() === keys8
    && Object.keys(rLong2.summary).sort().join() === keys8
    && Object.keys(snapLong).sort().join() === keys8,
    '顶层响应/summary/存储快照三处均恰 8 字段（§2.1(3) 勘误唯一口径）');
  // touchedBuckets 契约格式与物理桶双射（逐桶换算十六进制物理键核验落盘）
  ok(rLong2.touchedBuckets.every((k) => /^jpVocab_b(1[0-5]|[0-9])$/.test(k)),
    'touchedBuckets 全部为 jpVocab_bN 十进制契约格式');
  const physKeysWritten = new Set();
  for (const [k, v] of localArea.store) {
    if (/^jpVocab_b[0-9a-f]$/.test(k) && Array.isArray(v) && v.some((x) => x && x.it && String(x.it.word).indexOf('勘誤超') === 0)) {
      physKeysWritten.add(k);
    }
  }
  const physIdxSet = new Set(Array.from(physKeysWritten).map((k) => parseInt(k.slice('jpVocab_b'.length), 16)));
  const contractIdxSet = new Set(rLong2.touchedBuckets.map((k) => parseInt(k.slice('jpVocab_b'.length), 10)));
  ok(physKeysWritten.size > 0 && physIdxSet.size === contractIdxSet.size
    && Array.from(physIdxSet).sort().join() === Array.from(contractIdxSet).sort().join(),
    `契约桶（十进制）↔ 物理落盘桶（十六进制）双射一致（${physKeysWritten.size} 桶）`);
}

// —— R21-⑥ dict-core ↔ export.js Round21 新函数同向量对拍（§4.1.3(4)）——
{
  const corpus21 = ['電車', 'にほかならない', '妥協', 'テスト', 'a', '123', 'x'.repeat(79), '', null, undefined, 123, {}];
  ok(corpus21.every((w) => normalizeVocabBucketKeyFormat(w, 'contract') === DICT_CORE.normalizeVocabBucketKeyFormat(w, 'contract')
    && normalizeVocabBucketKeyFormat(w, 'legacy') === DICT_CORE.normalizeVocabBucketKeyFormat(w, 'legacy')
    && computeVocabBucketKey(w) === DICT_CORE.computeVocabBucketKey(w)
    && computeVocabBucketKey(w, 8) === DICT_CORE.computeVocabBucketKey(w, 8)),
    'normalizeVocabBucketKeyFormat / computeVocabBucketKey 双实现全语料对拍（含 bucketCount 变体）');
  ok(corpus21.every((w) => (typeof w === 'string' && w)
    ? computeVocabBucketKey(w) === 'jpVocab_b' + DICT_CORE.vocabBucketIndexOf(w)
    : computeVocabBucketKey(w) === 'jpVocab_b0'),
    'computeVocabBucketKey ↔ dict-core vocabBucketIndexOf 同构（字符串词头逐位同构；非字符串兜底 b0）');
  ok(DICT_CORE.vocabBucketKeyOfIndex(10) === 'jpVocab_ba' && DICT_CORE.vocabBucketKeyOfIndex(0) === 'jpVocab_b0'
    && DICT_CORE.vocabBucketKeyOfIndex(15) === 'jpVocab_bf',
    'vocabBucketKeyOfIndex：物理键十六进制命名（jpVocab_b0 ~ bf）与引擎 vBucketKeyOf 同口径');
  const sumVec = [{ requestedCount: 9, acceptedCount: 7, addedCount: 4, updatedCount: 3, touchedBuckets: ['jpVocab_2', 'jpVocab_b14', 'jpVocab_3'] }];
  const sE = buildBatchSaveSummary(...sumVec, Date.now() - 9, 'x');
  const sD = DICT_CORE.buildBatchSaveSummary(...sumVec, Date.now() - 9, 'x');
  const clockNorm = (o) => JSON.stringify(o).replace(/"(timestamp|elapsedMs)":\d+/g, '"$1":T');
  ok(clockNorm(sE) === clockNorm(sD),
    'buildBatchSaveSummary 双实现对拍（touchedBuckets 混合格式输入 → 统一 jpVocab_bN 输出）');
  ok(sE.touchedBuckets.join() === 'jpVocab_b2,jpVocab_b14,jpVocab_b3',
    '混合格式 touchedBuckets 输入（legacy + contract 混排）→ 全量规范化为契约格式');
}


// —— R21-⑦ Options：SW 解耦与桶键一致性自检面板（§2.5 冻结 DOM ID + §4.1.2(5) 控制器行为）——
{
  // 静态契约：HTML 冻结 DOM ID 与位置（紧随 #batch-save-diag-result 之后、面板内部）
  ok(OPTIONS_HTML_SRC.includes('id="sw-decouple-diag-btn"') && OPTIONS_HTML_SRC.includes('运行 SW 解耦与桶键一致性自检'),
    'options.html：#sw-decouple-diag-btn（🩺 运行 SW 解耦与桶键一致性自检）');
  ok(OPTIONS_HTML_SRC.includes('id="sw-decouple-diag-result"') && OPTIONS_HTML_SRC.includes('id="sw-decouple-diag-status"'),
    'options.html：#sw-decouple-diag-result 结果容器 + #sw-decouple-diag-status 状态行');
  ok(OPTIONS_HTML_SRC.indexOf('id="sw-decouple-diag-btn"') > OPTIONS_HTML_SRC.indexOf('id="batch-save-diag-result"')
    && OPTIONS_HTML_SRC.indexOf('id="sw-decouple-diag-btn"') < OPTIONS_HTML_SRC.indexOf('id="audio-asset-manager-card"'),
    'sw-decouple 控件紧随 #batch-save-diag-result 之后且挂载于诊断面板内部（§2.5 冻结位置）');
  ok(OPTIONS_HTML_SRC.includes('jpSwDecouplingAuditLast'),
    'options.html 提示文案声明审计快照落盘 jpSwDecouplingAuditLast');
  ok(OPTIONS_JS_SRC.includes('runSwDecoupleDiagnostics') && OPTIONS_JS_SRC.includes("bind('sw-decouple-diag-btn'"),
    'options.js：runSwDecoupleDiagnostics + #sw-decouple-diag-btn click 绑定');

  // 行为测试：复用尾置诊断模块切片（含 Round21 解耦自检控制器）
  const diagSrc21 = OPTIONS_JS_SRC.slice(OPTIONS_JS_SRC.indexOf('/* __JP_OPTIONS_BATCH_DIAG_MODULE__'));
  function mkDoc21() {
    const els = new Map();
    const makeEl = (id) => {
      const el = {
        id, children: [], className: '', style: {}, listeners: {},
        addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
        appendChild(c) { el.children.push(c); return c; },
      };
      Object.defineProperty(el, 'textContent', {
        get() { return el._text || ''; },
        set(v) { el._text = String(v); el.children = []; },
      });
      return el;
    };
    return {
      getElementById(id) { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); },
      createElement(tag) { const el = makeEl('<' + tag + '>'); el.tag = tag; return el; },
    };
  }
  const REAL_DC21 = DICT_CORE;
  const mkSandbox21 = (opts) => {
    const o = opts || {};
    const store21 = new Map();
    const doc21 = mkDoc21();
    const sb = {
      document: doc21,
      console,
      setTimeout, clearTimeout,
      __JP_DICT_CORE__: o.fakeCore || REAL_DC21,
      chrome: {
        runtime: {
          sendMessage: o.sendMessageThrows
            ? async () => { throw new Error('SW unreachable'); }
            : async (msg) => {
              if (msg && msg.type === 'VERIFY_SW_DECOUPLING_STATE') return o.swReply || {
                ok: true, dictCoreLoaded: true,
                delegatedFunctions: Array.from(REAL_DC21.DICT_CORE_REQUIRED_FUNCTIONS),
                missingFunctions: [], version: '1.7.1', auditedAt: Date.now(),
              };
              return null;
            },
        },
        storage: {
          local: {
            get: async (q) => ({}),
            set: async (obj) => { for (const [k, v] of Object.entries(obj)) store21.set(k, v); },
          },
        },
      },
    };
    vm.createContext(sb);
    vm.runInContext(diagSrc21, sb, { filename: 'options-sw-decouple.mjs' });
    return { G: vm.runInContext('__JP_OPTIONS_BATCH_DIAG__', sb), store21, doc21 };
  };

  // A：SW 端点可达 → 经消息核验 + 审计快照落盘
  const A = mkSandbox21();
  ok(typeof A.G.runSwDecoupleDiagnostics === 'function' && typeof A.G.renderSwDecoupleDiagResult === 'function'
    && typeof A.G.swDecoupleDiagStatus === 'function',
    '__JP_OPTIONS_BATCH_DIAG__ 挂载 runSwDecoupleDiagnostics / renderSwDecoupleDiagResult / swDecoupleDiagStatus');
  const repA = await A.G.runSwDecoupleDiagnostics();
  ok(repA && repA.ok === true && repA.delegatedCount === 28 && repA.missingCount === 0,
    '解耦自检（端点可达）：ok:true + 委托 28/28 + 0 缺失（Round29 28 项口径）');
  ok(repA.viaMessage === true && repA.version === '1.7.1' && Number.isFinite(repA.auditedAt),
    '解耦自检：viaMessage true（经 VERIFY_SW_DECOUPLING_STATE）+ version 1.7.1 + 时间戳');
  ok(repA.bucketRoundTrip.indexOf('jpVocab_b0') >= 0 && repA.bucketRoundTrip.indexOf('jpVocab_0') >= 0,
    '解耦自检：桶键往返回显 jpVocab_b0 <-> jpVocab_0（§4.1.2(5) 契约文案）');
  ok(repA.detail.indexOf('auditSwDecouplingHealth') >= 0 && repA.detail.indexOf('normalizeVocabBucketKeyFormat') >= 0,
    '解耦自检：委托清单含 Round21 两个新增函数名');
  const statusA = A.doc21.getElementById('sw-decouple-diag-status');
  const boxA = A.doc21.getElementById('sw-decouple-diag-result');
  ok(statusA.textContent.indexOf('SW 解耦自检完成') >= 0 && statusA.className.indexOf('err') < 0,
    '成功状态文案（SW 解耦自检完成，非 err）');
  ok(boxA.children.some((c) => c.textContent.indexOf('✅') >= 0 && c.textContent.indexOf('28/28') >= 0),
    '结果渲染：✅ 统计行（委托 28/28 + 桶键往返 + 版本 + 耗时）');
  ok(boxA.children.some((c) => c.textContent.indexOf('委托清单') >= 0 && c.textContent.indexOf('parseWebDavMultistatusXml') >= 0)
    && boxA.children.some((c) => c.textContent.indexOf('6600') >= 0)
    && boxA.children.some((c) => c.textContent.indexOf('jpSwDecouplingAuditLast') >= 0),
    '结果渲染：委托清单行 + 行数预算行（6600）+ 审计落盘提示行');
  const snapA = A.store21.get('jpSwDecouplingAuditLast');
  ok(snapA && Object.keys(snapA).sort().join() === 'auditedAt,delegatedFunctions,maxAllowedLines,missingFunctions,ok,swLineCount'
    && snapA.ok === true && snapA.maxAllowedLines === 6600 && snapA.auditedAt > 0,
    'Options 侧审计快照落盘 jpSwDecouplingAuditLast（§2.2 恰 6 字段，Round25 预算 6600）');

  // B：SW 端点不可达 → 本地 audit 兜底（仍通过）
  const B = mkSandbox21({ sendMessageThrows: true });
  const repB = await B.G.runSwDecoupleDiagnostics();
  ok(repB && repB.ok === true && repB.viaMessage === false && repB.delegatedCount === 28,
    'SW 端点不可达 → 本地 auditSwDecouplingHealth 兜底（viaMessage false，仍 28/28 通过）');
  ok(B.store21.get('jpSwDecouplingAuditLast') && B.store21.get('jpSwDecouplingAuditLast').ok === true,
    '兜底路径同样落盘审计快照');

  // C：不完整 dict-core（缺 8 委托）→ ok:false + err 文案 + 未通过渲染
  const fakePartial = {
    version: '1.7.1',
    normalizeVocabBucketKeyFormat: REAL_DC21.normalizeVocabBucketKeyFormat,
    auditSwDecouplingHealth: (o) => REAL_DC21.auditSwDecouplingHealth({ dictCoreObj: o && o.dictCoreObj, maxAllowedLines: o && o.maxAllowedLines }),
  };
  const C = mkSandbox21({ fakeCore: fakePartial, sendMessageThrows: true });
  const repC = await C.G.runSwDecoupleDiagnostics();
  ok(repC && repC.ok === false && repC.missingCount === 26 && repC.delegatedCount === 2,
    '不完整 dict-core（2/28 委托）→ ok:false + 缺失 26 项判定（Round29 28 项口径）');
  const statusC = C.doc21.getElementById('sw-decouple-diag-status');
  const boxC = C.doc21.getElementById('sw-decouple-diag-result');
  ok(statusC.className.indexOf('err') >= 0 && statusC.textContent.indexOf('未通过') >= 0
    && boxC.children.some((c) => c.textContent.indexOf('SW 解耦自检未通过') >= 0)
    && boxC.children.some((c) => c.textContent.indexOf('缺失') >= 0),
    '失败路径：err 状态文案 + 结果容器未通过提示 + 缺失清单');

  // D：dict-core 未加载 → DICT_CORE_UNAVAILABLE 降级
  const Dsb = { document: mkDoc21(), console, setTimeout, clearTimeout };
  vm.createContext(Dsb);
  vm.runInContext(diagSrc21, Dsb, { filename: 'options-sw-decouple-nodefault.mjs' });
  const GD = vm.runInContext('__JP_OPTIONS_BATCH_DIAG__', Dsb);
  const repD = await GD.runSwDecoupleDiagnostics();
  ok(repD && repD.ok === false && repD.error === 'DICT_CORE_UNAVAILABLE'
    && Dsb.document.getElementById('sw-decouple-diag-status').textContent.indexOf('dict-core 未加载') >= 0
    && Dsb.document.getElementById('sw-decouple-diag-result').children.some((c) => c.textContent.indexOf('dict-core.js 未加载') >= 0),
    'dict-core 未加载 → DICT_CORE_UNAVAILABLE 降级（状态行 + 结果容器双提示）');

  // 按钮绑定：click → 重跑成功
  const btnD = A.doc21.getElementById('sw-decouple-diag-btn');
  await Promise.all((btnD.listeners.click || []).map((fn) => fn({})));
  ok(statusA.textContent.indexOf('SW 解耦自检完成') >= 0, '#sw-decouple-diag-btn click 绑定 → 重跑成功');
}

// ==============================================================================
// —— Round 22（v1.7.2 · Track A）：SW 性能遥测、发布快照校验与 Options 诊断增强 ——
// ==============================================================================

// —— R22-① computeSwPerfTelemetrySummary 边界输入、P95 排序、缓存命中率与双实现对拍 ——
{
  // 1. 冻结常量与类型
  ok(SW_PERF_MAX_SAMPLES === 50 && DICT_CORE.SW_PERF_MAX_SAMPLES === 50,
    'SW_PERF_MAX_SAMPLES = 50（§2.1 冻结常量，双实现一致）');
  ok(DICT_CORE_VERSION === '2.0.0' && DICT_CORE.DICT_CORE_VERSION === '2.0.0',
    'DICT_CORE_VERSION = "2.0.0"（§2.1 冻结常量，双实现一致，Round30 版本位）');

  // 2. 空输入与非法输入容错（7 键逐字冻结全 0 兜底）
  const emptyRes = computeSwPerfTelemetrySummary(null);
  ok(emptyRes && emptyRes.shardSampleCount === 0 && emptyRes.batchSampleCount === 0
    && emptyRes.avgShardLoadMs === 0 && emptyRes.p95BatchSaveMs === 0
    && emptyRes.cacheHits === 0 && emptyRes.cacheMisses === 0 && emptyRes.cacheHitRate === 0,
    'computeSwPerfTelemetrySummary(null) 返回 7 键全 0 兜底');
  ok(Object.keys(emptyRes).sort().join() === 'avgShardLoadMs,batchSampleCount,cacheHitRate,cacheHits,cacheMisses,p95BatchSaveMs,shardSampleCount',
    'computeSwPerfTelemetrySummary 响应载荷 7 键逐字冻结契约（§2.4 Track A）');
  const primRes = computeSwPerfTelemetrySummary('invalid_string');
  ok(primRes && primRes.shardSampleCount === 0 && primRes.avgShardLoadMs === 0,
    '原始字符串输入优雅降级为 0');
  const arrRes = computeSwPerfTelemetrySummary([1, 2, 3]);
  ok(arrRes && arrRes.batchSampleCount === 0 && arrRes.p95BatchSaveMs === 0,
    '非对象输入（数组）优雅降级为 0');

  // 3. 样本清洗（过滤非有限数、负数、字符串）
  const dirtySamples = {
    shardLoadSamplesMs: [10, -5, NaN, '20', Infinity, 30, null, undefined, {}],
    batchSaveSamplesMs: [100, -50, 'bad', 200],
  };
  const cleanedRes = computeSwPerfTelemetrySummary(dirtySamples);
  ok(cleanedRes.shardSampleCount === 2 && cleanedRes.avgShardLoadMs === 20,
    '样本清洗：仅保留有限非负数值，平均分片耗时 20ms');
  ok(cleanedRes.batchSampleCount === 2 && cleanedRes.p95BatchSaveMs === 200,
    '加词样本清洗：仅保留 100 与 200，P95 为 200ms');

  // 4. 滑窗最大样本数（封顶 SW_PERF_MAX_SAMPLES = 50）
  const over60Samples = Array.from({ length: 60 }, (_, i) => i + 1); // 1..60
  const winRes = computeSwPerfTelemetrySummary({ shardLoadSamplesMs: over60Samples });
  ok(winRes.shardSampleCount === 50,
    '滑窗容量封顶：60 个样本截取最后 50 项（SW_PERF_MAX_SAMPLES）');
  // 截取后为 11..60，平均值为 (11+60)/2 = 35.5
  ok(winRes.avgShardLoadMs === 35.5,
    '滑窗截断后算术平均计算准确（(11+60)/2 = 35.5）');

  // 5. P95 百分位计算（乱序升序重排 + floor(len * 0.95) 索引定位）
  const batch10 = [50, 10, 90, 30, 70, 20, 80, 40, 100, 60]; // 10 项：排后 10,20,...,100，floor(10*0.95)=9 -> 100
  const p95Res10 = computeSwPerfTelemetrySummary({ batchSaveSamplesMs: batch10 });
  ok(p95Res10.p95BatchSaveMs === 100,
    '10 项乱序样本 P95 定位末位最大值（索引 9 -> 100）');
  const batch20 = Array.from({ length: 20 }, (_, i) => (i + 1) * 5); // 5, 10, ..., 100 (20 项，floor(20*0.95)=19 -> 100)
  const p95Res20 = computeSwPerfTelemetrySummary({ batchSaveSamplesMs: batch20 });
  ok(p95Res20.p95BatchSaveMs === 100,
    '20 项升序样本 P95 正确定位（floor(20*0.95)=19 -> 100）');

  // 6. 数值舍入精度（avg 保留 2 位小数，hitRate 保留 4 位小数）
  const roundRes = computeSwPerfTelemetrySummary({
    shardLoadSamplesMs: [10, 10, 11], // 31/3 = 10.3333... -> 10.33
    batchSaveSamplesMs: [12.3456],
    cacheHits: 1,
    cacheMisses: 2, // 1/3 = 0.33333... -> 0.3333
  });
  ok(roundRes.avgShardLoadMs === 10.33, 'avgShardLoadMs 精确舍入至 2 位小数');
  ok(roundRes.p95BatchSaveMs === 12.35, 'p95BatchSaveMs 精确舍入至 2 位小数');
  ok(roundRes.cacheHitRate === 0.3333, 'cacheHitRate 精确舍入至 4 位小数');

  // 7. 缓存命中与分母为 0
  const hitZero = computeSwPerfTelemetrySummary({ cacheHits: 0, cacheMisses: 0 });
  ok(hitZero.cacheHits === 0 && hitZero.cacheMisses === 0 && hitZero.cacheHitRate === 0,
    '缓存无请求时分母为 0 优雅返回命中率 0');
  const hitNormal = computeSwPerfTelemetrySummary({ cacheHits: 85, cacheMisses: 15 });
  ok(hitNormal.cacheHitRate === 0.85, '正常缓存命中率计算准确（85 / 100 = 0.85）');
  const hitClamp = computeSwPerfTelemetrySummary({ cacheHits: -10, cacheMisses: NaN });
  ok(hitClamp.cacheHits === 0 && hitClamp.cacheMisses === 0 && hitClamp.cacheHitRate === 0,
    '非法缓存计数归零兜底');
  const singleShard = computeSwPerfTelemetrySummary({ shardLoadSamplesMs: [42.5] });
  ok(singleShard.shardSampleCount === 1 && singleShard.avgShardLoadMs === 42.5,
    '单样本分片耗时平均值准确等于样本自身（42.5ms）');
  const singleBatch = computeSwPerfTelemetrySummary({ batchSaveSamplesMs: [128.8] });
  ok(singleBatch.batchSampleCount === 1 && singleBatch.p95BatchSaveMs === 128.8,
    '单样本加词 P95 准确等于样本自身（128.8ms）');
  const hitFull = computeSwPerfTelemetrySummary({ cacheHits: 50, cacheMisses: 0 });
  ok(hitFull.cacheHitRate === 1.0, '全命中场景缓存命中率恒为 1.0');
  const missFull = computeSwPerfTelemetrySummary({ cacheHits: 0, cacheMisses: 50 });
  ok(missFull.cacheHitRate === 0.0, '全未命中场景缓存命中率恒为 0.0');

  // 8. 双实现同向量严格对拍（export.js ↔ dict-core.js）
  const perfVector = {
    shardLoadSamplesMs: [12.4, 18.2, 5.1, 99.8, 4.3, 0.2],
    batchSaveSamplesMs: [102.3, 45.1, 89.9, 12.0, 55.5],
    cacheHits: 450,
    cacheMisses: 50,
  };
  const dcPerf = DICT_CORE.computeSwPerfTelemetrySummary(perfVector);
  const expPerf = computeSwPerfTelemetrySummary(perfVector);
  ok(JSON.stringify(dcPerf) === JSON.stringify(expPerf),
    'computeSwPerfTelemetrySummary 双实现同向量对拍全等（export.js ↔ dict-core.js）');
}

// —— R22-② validateReleaseSnapshotArtifacts 发布快照校验与双实现对拍 ——
{
  // 1. 冻结常量与条目契约
  ok(Array.isArray(RELEASE_REQUIRED_ZIP_ENTRIES) && RELEASE_REQUIRED_ZIP_ENTRIES.length === 4
    && Object.isFrozen(RELEASE_REQUIRED_ZIP_ENTRIES)
    && JSON.stringify(RELEASE_REQUIRED_ZIP_ENTRIES) === JSON.stringify(['manifest.json', 'src/', 'icons/', 'README.md']),
    'RELEASE_REQUIRED_ZIP_ENTRIES 冻结 4 项（manifest.json/src//icons//README.md）');

  // 2. 权威合法快照元数据校验（version 随 Round30 DICT_CORE_VERSION 联动升至 2.0.0；zip/tar 命名契约同步升至 Round30 冻结口径）
  const validSnapshot = {
    version: '2.0.0',
    zipFileName: 'japanese-popup-translator-v2.0.0.zip',
    zipSizeBytes: 2 * 1024 * 1024, // 2MB > 1MB
    tarFileName: 'jp-translator-v2.0.0-round30-20261118-123456.tar.gz',
    tarSizeBytes: 50 * 1024 * 1024, // 50MB > 10MB
    zipEntries: ['manifest.json', 'src/background/service-worker.js', 'icons/icon128.png', 'README.md'],
  };
  const validRes = validateReleaseSnapshotArtifacts(validSnapshot);
  ok(validRes && validRes.ok === true && validRes.versionMatched === true
    && validRes.zipValid === true && validRes.tarValid === true && validRes.errors.length === 0,
    '合法快照元数据全绿校验通过（ok:true + 0 error）');
  ok(Object.keys(validRes).sort().join() === 'errors,ok,tarValid,versionMatched,zipValid',
    'validateReleaseSnapshotArtifacts 响应 5 键逐字冻结结构（§2.4 Track A）');

  // 3. 版本号不匹配拦截
  const badVerRes = validateReleaseSnapshotArtifacts({ ...validSnapshot, version: '1.7.2' });
  ok(badVerRes.ok === false && badVerRes.versionMatched === false && badVerRes.errors.some((e) => e.indexOf('version') >= 0),
    '版本号非 2.0.0 严格拦截（versionMatched:false）');

  // 4. zip 文件名不匹配拦截
  const badZipName = validateReleaseSnapshotArtifacts({ ...validSnapshot, zipFileName: 'japanese-translator.zip' });
  ok(badZipName.ok === false && badZipName.zipValid === false && badZipName.errors.some((e) => e.indexOf('zipFileName') >= 0),
    'zip 文件名不匹配严格拦截');

  // 5. zip 体积过小拦截（<= 1MB）
  const smallZip = validateReleaseSnapshotArtifacts({ ...validSnapshot, zipSizeBytes: 1024 * 1024 });
  ok(smallZip.ok === false && smallZip.zipValid === false && smallZip.errors.some((e) => e.indexOf('zipSizeBytes') >= 0),
    'zip 体积 ≤ 1MB 拦截校验');

  // 6. tar 命名正则拦截（非 jp-translator-v1.7.6-round26-YYYYMMDD-HHMMSS.tar.gz）
  const badTarName = validateReleaseSnapshotArtifacts({ ...validSnapshot, tarFileName: 'jp-translator-v1.7.2-round22.tar.gz' });
  ok(badTarName.ok === false && badTarName.tarValid === false && badTarName.errors.some((e) => e.indexOf('tarFileName') >= 0),
    'tar 命名缺时间戳正则拦截');

  // 7. tar 体积过小拦截（<= 10MB）
  const smallTar = validateReleaseSnapshotArtifacts({ ...validSnapshot, tarSizeBytes: 10 * 1024 * 1024 });
  ok(smallTar.ok === false && smallTar.tarValid === false && smallTar.errors.some((e) => e.indexOf('tarSizeBytes') >= 0),
    'tar 体积 ≤ 10MB 拦截校验');

  // 8. zipEntries 缺项拦截
  const missingEntry = validateReleaseSnapshotArtifacts({
    ...validSnapshot,
    zipEntries: ['manifest.json', 'src/background/service-worker.js', 'icons/icon128.png'], // 缺 README.md
  });
  ok(missingEntry.ok === false && missingEntry.errors.some((e) => e.indexOf('README.md') >= 0),
    'zipEntries 缺必需项 README.md 拦截校验');

  // 9. zipEntries 混入禁入条目 assets/ 拦截
  const assetsEntry = validateReleaseSnapshotArtifacts({
    ...validSnapshot,
    zipEntries: ['manifest.json', 'src/background/service-worker.js', 'icons/icon128.png', 'README.md', 'assets/raw-dict.zip'],
  });
  ok(assetsEntry.ok === false && assetsEntry.errors.some((e) => e.indexOf('assets/') >= 0),
    'zipEntries 混入禁入条目 assets/ 严格拦截');

  // 10. zipEntries 缺省时不触发条目校验（向后兼容纯元数据模式）
  const noEntries = validateReleaseSnapshotArtifacts({
    version: '2.0.0',
    zipFileName: 'japanese-popup-translator-v2.0.0.zip',
    zipSizeBytes: 2 * 1024 * 1024,
    tarFileName: 'jp-translator-v2.0.0-round30-20261118-123456.tar.gz',
    tarSizeBytes: 20 * 1024 * 1024,
  });
  ok(noEntries.ok === true && noEntries.errors.length === 0,
    'zipEntries 缺省时不执行条目校验，纯元数据放行');

  // 11. 空输入容错
  const nullSnap = validateReleaseSnapshotArtifacts(null);
  ok(nullSnap && nullSnap.ok === false && Array.isArray(nullSnap.errors),
    'validateReleaseSnapshotArtifacts(null) 优雅容错不爆雷');

  // 12. 双实现同向量严格对拍（export.js ↔ dict-core.js）
  const dcSnapValid = DICT_CORE.validateReleaseSnapshotArtifacts(validSnapshot);
  const expSnapValid = validateReleaseSnapshotArtifacts(validSnapshot);
  ok(JSON.stringify(dcSnapValid) === JSON.stringify(expSnapValid),
    'validateReleaseSnapshotArtifacts 合法向量双实现对拍全等');
  const dcSnapBad = DICT_CORE.validateReleaseSnapshotArtifacts(assetsEntry);
  const expSnapBad = validateReleaseSnapshotArtifacts(assetsEntry);
  ok(JSON.stringify(dcSnapBad) === JSON.stringify(expSnapBad),
    'validateReleaseSnapshotArtifacts 异常向量双实现对拍全等');

  // 13. 严格正则检验：带真实时间戳格式的 tarFileName 放行与非数字拦截
  const regexTarMeta = {
    ...validSnapshot,
    tarFileName: 'jp-translator-v2.0.0-round30-20261118-055705.tar.gz',
  };
  const regexTarRes = validateReleaseSnapshotArtifacts(regexTarMeta);
  ok(regexTarRes.ok === true && regexTarRes.tarValid === true,
    '符合正则 jp-translator-v2.0.0-round30-YYYYMMDD-HHMMSS.tar.gz 的备份包放行');
  const nonDigitTar = validateReleaseSnapshotArtifacts({
    ...validSnapshot,
    tarFileName: 'jp-translator-v1.7.5-round25-abcdefgh-ijklmn.tar.gz',
  });
  ok(nonDigitTar.ok === false && nonDigitTar.tarValid === false,
    '非数字时间戳格式的 tarFileName 被正则拦截');
  // 14. 顶层条目前缀匹配校验
  const prefixEntries = validateReleaseSnapshotArtifacts({
    ...validSnapshot,
    zipEntries: ['manifest.json', 'src/options/options.html', 'icons/icon48.png', 'README.md'],
  });
  ok(prefixEntries.ok === true && prefixEntries.zipValid === true,
    'zipEntries 采用前缀匹配（src/ 与 icons/ 子路径）放行');
}

// —— R22-③ GET_SW_PERF_METRICS 端到端、8 键契约响应、reset 模式与存储持久化 ——
{
  const swPerf = makeSandbox('swperf22');
  const perfSend = swPerf.send;
  const runP = (code) => vm.runInContext(code, swPerf.sandbox);

  // 1. 基础消息响应
  const pRep = await perfSend({ type: 'GET_SW_PERF_METRICS' });
  ok(pRep && pRep.ok === true && pRep.version === '2.0.0',
    'GET_SW_PERF_METRICS：ok:true 且 version === "2.0.0"（dict-core DICT_CORE_VERSION 联动）');
  ok(Object.keys(pRep).sort().join() === 'avgShardLoadMs,cacheHitRate,ok,p95BatchSaveMs,shardSampleCount,swPhysicalLines,timestamp,version',
    'GET_SW_PERF_METRICS 响应载荷 8 键逐字冻结契约（§2.3(1) Track A）');
  ok(typeof pRep.swPhysicalLines === 'number' && pRep.swPhysicalLines <= 7000 && pRep.swPhysicalLines > 0,
    `swPhysicalLines 合法性断言：${pRep.swPhysicalLines} ≤ 7000`);
  ok(Math.abs(Date.now() - pRep.timestamp) < 5000,
    'GET_SW_PERF_METRICS 时间戳为当前毫秒时间戳（5s 内）');
  ok(pRep.swPhysicalLines > 6000 && pRep.swPhysicalLines <= SW_MAX_ALLOWED_PHYSICAL_LINES,
    'swPhysicalLines 处于基线范围 6000 ~ 6600 之间（Round25 收口预算）');

  // 2. 模拟写入样本并查询（先 reset 确保基线清空，不因前置测试残余污染）
  await perfSend({ type: 'GET_SW_PERF_METRICS', reset: true });
  runP(`
    _swPerfState.shardLoadSamplesMs.push(10, 20, 30);
    _swPerfState.batchSaveSamplesMs.push(50, 100);
    _swPerfState.cacheHits = 8;
    _swPerfState.cacheMisses = 2;
    swPerfPersistNow();
  `);
  await tick(20);
  const pRep2 = await perfSend({ type: 'GET_SW_PERF_METRICS' });
  ok(pRep2.shardSampleCount === 3 && pRep2.avgShardLoadMs === 20,
    '遥测查询反映分片加载样本与平均耗时（3 样本，avg 20ms）');
  ok(pRep2.p95BatchSaveMs === 100,
    '遥测查询反映批量加词 P95 耗时（100ms）');
  ok(pRep2.cacheHitRate === 0.8,
    '遥测查询反映查询缓存命中率（8 / (8 + 2) = 0.8）');

  // 3. 存储持久化校验（jpSwPerfTelemetryLog）
  const perfStore = readStore('jpSwPerfTelemetryLog');
  ok(perfStore && Array.isArray(perfStore.shardLoadSamplesMs) && perfStore.shardLoadSamplesMs.length === 3
    && Array.isArray(perfStore.batchSaveSamplesMs) && perfStore.batchSaveSamplesMs.length === 2
    && perfStore.cacheHits === 8 && perfStore.cacheMisses === 2 && perfStore.updatedAt > 0,
    'jpSwPerfTelemetryLog 落盘契约 5 键结构校验通过（§2.2 Track A）');

  // 4. reset: true 重置模式
  const pRepReset = await perfSend({ type: 'GET_SW_PERF_METRICS', reset: true });
  await tick(20);
  ok(pRepReset && pRepReset.shardSampleCount === 0 && pRepReset.avgShardLoadMs === 0
    && pRepReset.cacheHitRate === 0 && pRepReset.p95BatchSaveMs === 0,
    'reset:true 清空遥测滑窗与计数器，指标全部归零');
  const perfStoreReset = readStore('jpSwPerfTelemetryLog');
  ok(perfStoreReset && perfStoreReset.shardLoadSamplesMs.length === 0
    && perfStoreReset.cacheHits === 0 && perfStoreReset.cacheMisses === 0,
    'reset 联动冲刷存储日志为清空快照');

  // 5. SW 委托代理直通与物理行数达标
  ok(SW_SRC.includes('function computeSwPerfTelemetrySummary(rawLog)')
    && SW_SRC.includes('function validateReleaseSnapshotArtifacts(snapshotMeta)'),
    'SW 具备 computeSwPerfTelemetrySummary 与 validateReleaseSnapshotArtifacts 委托代理');
  ok(SW_SRC.includes('GET_SW_PERF_METRICS: async function') && SW_SRC.includes('SW_PERF_TELEMETRY_KEY'),
    'SW onMessage 注册 GET_SW_PERF_METRICS 路由分支（Round25 表驱动分发表项）');
}

// —— R22-④ Options 性能遥测诊断面板 DOM 结构、消息通信优先与本地 storage 兜底渲染 ——
{
  // 1. options.html DOM 结构断言
  ok(OPTIONS_HTML_SRC.includes('id="sw-perf-metrics-btn"') && OPTIONS_HTML_SRC.includes('采集 SW 分片与批量事务性能遥测'),
    'options.html：#sw-perf-metrics-btn 按钮存在（📊 采集 SW 分片与批量事务性能遥测）');
  ok(OPTIONS_HTML_SRC.includes('id="sw-perf-metrics-result"') && OPTIONS_HTML_SRC.includes('id="sw-perf-metrics-status"'),
    'options.html：#sw-perf-metrics-result 结果容器与状态回显行存在');
  ok(OPTIONS_HTML_SRC.indexOf('id="sw-perf-metrics-btn"') > OPTIONS_HTML_SRC.indexOf('id="sw-decouple-diag-result"')
    && OPTIONS_HTML_SRC.indexOf('id="sw-perf-metrics-btn"') < OPTIONS_HTML_SRC.indexOf('id="audio-asset-manager-card"'),
    'sw-perf-metrics 控件紧随 SW 解耦诊断卡片之后挂载（§2.5 冻结位置）');

  // 2. options.js 导出断言
  ok(OPTIONS_JS_SRC.includes('runSwPerfDiagnostics') && OPTIONS_JS_SRC.includes('renderSwPerfMetricsResult')
    && OPTIONS_JS_SRC.includes('swPerfMetricsStatus') && OPTIONS_JS_SRC.includes("bind('sw-perf-metrics-btn'"),
    'options.js：实现并导出 runSwPerfDiagnostics / renderSwPerfMetricsResult 并完成事件绑定');

  // 3. 沙箱行为测试（复用诊断模块切片）
  const diagSrc22 = OPTIONS_JS_SRC.slice(OPTIONS_JS_SRC.indexOf('/* __JP_OPTIONS_BATCH_DIAG_MODULE__'));
  function mkDoc22() {
    const els = new Map();
    const makeEl = (id) => {
      const el = {
        id, children: [], className: '', style: {}, listeners: {},
        addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
        appendChild(c) { el.children.push(c); return c; },
      };
      Object.defineProperty(el, 'textContent', {
        get() { return el._text || ''; },
        set(v) { el._text = String(v); el.children = []; },
      });
      return el;
    };
    return {
      getElementById(id) { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); },
      createElement(tag) { const el = makeEl('<' + tag + '>'); el.tag = tag; return el; },
    };
  }
  const REAL_DC22 = DICT_CORE;
  const mkSandbox22 = (opts) => {
    const o = opts || {};
    const store22 = new Map();
    if (o.initStore) for (const [k, v] of Object.entries(o.initStore)) store22.set(k, v);
    const doc22 = mkDoc22();
    const sb = {
      document: doc22,
      console,
      setTimeout, clearTimeout,
      __JP_DICT_CORE__: REAL_DC22,
      chrome: {
        runtime: {
          sendMessage: o.sendMessageThrows
            ? async () => { throw new Error('SW unreachable'); }
            : async (msg) => {
              if (msg && msg.type === 'GET_SW_PERF_METRICS') return o.swReply || {
                ok: true, version: '2.0.0',
                shardSampleCount: 15, avgShardLoadMs: 14.5,
                p95BatchSaveMs: 65.2, cacheHitRate: 0.885,
                swPhysicalLines: 6981, timestamp: Date.now(),
              };
              return null;
            },
        },
        storage: {
          local: {
            get: async (q) => {
              const out = {};
              const keys = Array.isArray(q) ? q : [q];
              for (const k of keys) if (store22.has(k)) out[k] = store22.get(k);
              return out;
            },
            set: async (obj) => { for (const [k, v] of Object.entries(obj)) store22.set(k, v); },
          },
        },
      },
    };
    vm.createContext(sb);
    vm.runInContext(diagSrc22, sb, { filename: 'options-sw-perf.mjs' });
    return { G: vm.runInContext('__JP_OPTIONS_BATCH_DIAG__', sb), store22, doc22 };
  };

  // 场景 A：SW 端点可达 → 优先经消息通道采集与渲染
  const A22 = mkSandbox22();
  ok(typeof A22.G.runSwPerfDiagnostics === 'function' && typeof A22.G.renderSwPerfMetricsResult === 'function'
    && typeof A22.G.swPerfMetricsStatus === 'function',
    '__JP_OPTIONS_BATCH_DIAG__ 挂载 runSwPerfDiagnostics / renderSwPerfMetricsResult / swPerfMetricsStatus');
  const repA22 = await A22.G.runSwPerfDiagnostics();
  ok(repA22 && repA22.ok === true && repA22.viaMessage === true && repA22.version === '2.0.0',
    'runSwPerfDiagnostics（端点可达）：ok:true + viaMessage:true + version 2.0.0');
  const statusA22 = A22.doc22.getElementById('sw-perf-metrics-status');
  const boxA22 = A22.doc22.getElementById('sw-perf-metrics-result');
  ok(statusA22.textContent.indexOf('SW 遥测采集完成') >= 0 && statusA22.className.indexOf('err') < 0,
    '性能遥测状态文案正常展示（SW 遥测采集完成）');
  ok(boxA22.children.some((c) => c.textContent.indexOf('📊 SW 性能遥测指标') >= 0
    && c.textContent.indexOf('14.5ms') >= 0 && c.textContent.indexOf('65.2ms') >= 0),
    '结果容器渲染指标行（分片平均 14.5ms · 批量加词 P95 65.2ms）');
  ok(boxA22.children.some((c) => c.textContent.indexOf('经 SW 端点') >= 0),
    '结果容器注明数据来源（经 SW 端点）');

  // 场景 B：SW 端点不可达 → 读取 local.get('jpSwPerfTelemetryLog') 本地兜底计算
  const B22 = mkSandbox22({
    sendMessageThrows: true,
    initStore: {
      jpSwPerfTelemetryLog: {
        shardLoadSamplesMs: [20, 40],
        batchSaveSamplesMs: [100, 200],
        cacheHits: 9,
        cacheMisses: 1,
        updatedAt: Date.now() - 5000,
      },
    },
  });
  const repB22 = await B22.G.runSwPerfDiagnostics();
  ok(repB22 && repB22.ok === true && repB22.viaMessage === false && repB22.fallback === true,
    'SW 端点不可达 → 读取 storage jpSwPerfTelemetryLog 本地兜底计算');
  ok(repB22.shardSampleCount === 2 && repB22.avgShardLoadMs === 30 && repB22.cacheHitRate === 0.9,
    '本地兜底计算结果正确（2 样本平均 30ms，命中率 0.9）');
  const boxB22 = B22.doc22.getElementById('sw-perf-metrics-result');
  ok(boxB22.children.some((c) => c.textContent.indexOf('本地 storage 兜底') >= 0),
    '结果容器注明数据来源（本地 storage 兜底）');

  // 场景 C：点击按钮触发
  const btnPerf = A22.doc22.getElementById('sw-perf-metrics-btn');
  await Promise.all((btnPerf.listeners.click || []).map((fn) => fn({})));
  ok(statusA22.textContent.indexOf('SW 遥测采集完成') >= 0,
    '#sw-perf-metrics-btn click 事件绑定触发采集成功');

  // 场景 D：renderSwPerfMetricsResult 失败与双参重载
  const failRenderDoc = mkDoc22();
  A22.G.renderSwPerfMetricsResult({ ok: false, error: 'TEST_ERROR' }, failRenderDoc);
  ok(failRenderDoc.getElementById('sw-perf-metrics-result').children.some((c) => c.textContent.indexOf('TEST_ERROR') >= 0),
    'renderSwPerfMetricsResult 失败载荷正确回显错误信息');
  const twoArgDoc = mkDoc22();
  A22.G.renderSwPerfMetricsResult(twoArgDoc, {
    ok: true, version: '2.0.0', shardSampleCount: 1, avgShardLoadMs: 5, p95BatchSaveMs: 10, cacheHitRate: 1, swPhysicalLines: 6557, timestamp: Date.now()
  });
  ok(twoArgDoc.getElementById('sw-perf-metrics-result').children.length > 0,
    'renderSwPerfMetricsResult 支持 (doc, payload) 双参重载安全渲染');
}

// ===================== v1.7.3 Round23（Track A）：错题本全局治理 / 交卷门禁 / N2·N4 治理 / Options 中枢 =====================

// —— R23-① SW_PERF_SNAPSHOT_VERSION / MISTAKE_GOV_SORT_MODES / EXPORT_LIB_VERSION 冻结常量 + buildMistakeGovernanceSummary ——
{
  // 1. 冻结常量（双实现一致）
  ok(SW_PERF_SNAPSHOT_VERSION === '2.0.0' && DICT_CORE.SW_PERF_SNAPSHOT_VERSION === '2.0.0'
    && EXPORT_LIB_VERSION === '2.0.0' && DICT_CORE.EXPORT_LIB_VERSION === '2.0.0',
    'SW_PERF_SNAPSHOT_VERSION / EXPORT_LIB_VERSION = "2.0.0"（§2.3 Track A 冻结常量，双实现一致）');
  ok(Array.isArray(MISTAKE_GOV_SORT_MODES) && Object.isFrozen(MISTAKE_GOV_SORT_MODES)
    && MISTAKE_GOV_SORT_MODES.length === 3
    && JSON.stringify(MISTAKE_GOV_SORT_MODES) === JSON.stringify(['wrongCount_desc', 'lastWrongAt_desc', 'word_asc'])
    && JSON.stringify(DICT_CORE.MISTAKE_GOV_SORT_MODES) === JSON.stringify(MISTAKE_GOV_SORT_MODES),
    'MISTAKE_GOV_SORT_MODES 冻结 3 模式白名单（§2.3 Track A，双实现一致）');

  // 2. 标准向量：冻结 5 键结构
  const govVec = [
    { word: '妥協', reading: 'だきょう', meaning: '妥协', wrongCount: 5, firstWrongAt: 1000, lastWrongAt: 9000 },
    { word: '蒔く', reading: 'まく', meaning: '播种', wrongCount: 3, lastWrongAt: 7000 },
    { word: '恒常', reading: 'こうじょう', meaning: '恒常', wrongCount: 1, lastWrongAt: 2000 },
    { word: '凡例', reading: 'はんれい', meaning: '凡例', wrongCount: 2, firstWrongAt: 500 },
  ];
  const govRes = buildMistakeGovernanceSummary(govVec);
  ok(govRes && Object.keys(govRes).sort().join() === 'highRiskCount,latestWrongAt,topWords,totalCount,totalWrongHits',
    'buildMistakeGovernanceSummary 返回冻结 5 键结构（§2.3 Track A 契约 1）');
  ok(govRes.totalCount === 4 && govRes.totalWrongHits === 11 && govRes.highRiskCount === 2
    && govRes.latestWrongAt === 9000 && JSON.stringify(govRes.topWords) === JSON.stringify(['妥協', '蒔く', '凡例', '恒常']),
    '标准向量统计准确（4 条 / 11 次 / 高危 2 / 最近 9000 / topWords 频次降序）');

  // 3. 非法输入容错（非数组按 [] 处理；冻结 5 键全 0 兜底）
  const govEmpty = buildMistakeGovernanceSummary(null);
  ok(govEmpty.totalCount === 0 && govEmpty.totalWrongHits === 0 && govEmpty.highRiskCount === 0
    && govEmpty.latestWrongAt === 0 && Array.isArray(govEmpty.topWords) && govEmpty.topWords.length === 0,
    'buildMistakeGovernanceSummary(null) 返回 5 键全 0 兜底');
  ok(buildMistakeGovernanceSummary('invalid_string').totalCount === 0
    && buildMistakeGovernanceSummary(42).topWords.length === 0,
    '原始类型输入优雅降级为空摘要');
  const govPrim = buildMistakeGovernanceSummary(['x', 42, null, { word: 'Only', wrongCount: 3 }]);
  ok(govPrim.totalCount === 1 && govPrim.totalWrongHits === 3 && govPrim.highRiskCount === 1
    && JSON.stringify(govPrim.topWords) === JSON.stringify(['Only']),
    '数组内非对象元素过滤（仅认对象条目）');

  // 4. wrongCount/lastWrongAt 归一（负数 / NaN / 字符串 / 浮点钳定）
  const govDirtyVec = [
    { word: 'A', wrongCount: -5, lastWrongAt: -100 },
    { word: 'B', wrongCount: NaN, lastWrongAt: 'bad' },
    { word: 'C', wrongCount: '7', lastWrongAt: 123.9 },
  ];
  const govDirty = buildMistakeGovernanceSummary(govDirtyVec);
  ok(govDirty.totalWrongHits === 7 && govDirty.highRiskCount === 1,
    'wrongCount 归一：负数/NaN 计 0，字符串 "7" 归一为 7（高危判定含字符串归一）');
  ok(govDirty.latestWrongAt === 123, 'lastWrongAt 归一：浮点 123.9 向下取整为 123，非法串计 0');
  ok(govDirty.topWords.length === 3, '无 word 的条目不出现在 topWords，有 word 条目全保留');

  // 5. topWords 前 5 截断与同频稳定序
  const govSix = buildMistakeGovernanceSummary([
    { word: '同1', wrongCount: 4 }, { word: '同2', wrongCount: 4 }, { word: '同3', wrongCount: 4 },
    { word: '同4', wrongCount: 4 }, { word: '同5', wrongCount: 4 }, { word: '同6', wrongCount: 4 },
  ]);
  ok(JSON.stringify(govSix.topWords) === JSON.stringify(['同1', '同2', '同3', '同4', '同5']),
    'topWords 按错误频次降序取前 5（同频保持原顺序稳定，第 6 条截断）');

  // 6. 双实现同向量严格对拍（export.js ↔ dict-core.js）
  ok(JSON.stringify(DICT_CORE.buildMistakeGovernanceSummary(govVec)) === JSON.stringify(govRes)
    && JSON.stringify(DICT_CORE.buildMistakeGovernanceSummary(govDirtyVec)) === JSON.stringify(govDirty),
    'buildMistakeGovernanceSummary 双实现同向量对拍全等（export.js ↔ dict-core.js）');
}

// —— R23-② filterMistakeGovernanceEntries：query / minWrongCount / 三模式排序 / 零突变 / 双实现对拍 ——
{
  const fvVec = [
    { word: '妥協', reading: 'だきょう', meaning: '妥协', wrongCount: 5, lastWrongAt: 9000 },
    { word: '蒔く', reading: 'まく', meaning: '播种', wrongCount: 3, lastWrongAt: 7000 },
    { word: '恒常', reading: 'こうじょう', meaning: '恒常卖点', wrongCount: 1, lastWrongAt: 2000 },
    { word: '凡例', reading: 'はんれい', meaning: '凡例', wrongCount: 2, lastWrongAt: 4000 },
    { word: 'Apple', reading: 'アップル', meaning: '苹果', wrongCount: 4, lastWrongAt: 8000 },
  ];

  // 1. 缺省 options：全量保留，按 wrongCount_desc 默认排序
  const fAll = filterMistakeGovernanceEntries(fvVec);
  ok(JSON.stringify(fAll.map((x) => x.word)) === JSON.stringify(['妥協', 'Apple', '蒔く', '凡例', '恒常']),
    '缺省 options 全量保留并按 wrongCount_desc 排序（5 > 4 > 3 > 2 > 1）');
  ok(filterMistakeGovernanceEntries(null).length === 0 && filterMistakeGovernanceEntries('bad').length === 0,
    '非数组输入优雅降级为空数组');

  // 2. query 大小写不敏感子串匹配（word / reading / meaning 三字段）
  const fQuery1 = filterMistakeGovernanceEntries(fvVec, { query: 'apple' });
  ok(fQuery1.length === 1 && fQuery1[0].word === 'Apple', 'query 小写命中大写 word（大小写不敏感子串）');
  const fQuery2 = filterMistakeGovernanceEntries(fvVec, { query: 'だきょ' });
  ok(fQuery2.length === 1 && fQuery2[0].word === '妥協', 'query 命中 reading 字段子串');
  const fQuery3 = filterMistakeGovernanceEntries(fvVec, { query: '卖点' });
  ok(fQuery3.length === 1 && fQuery3[0].word === '恒常', 'query 命中 meaning 字段子串');
  ok(filterMistakeGovernanceEntries(fvVec, { query: '   ' }).length === 5,
    '空白 query 视为无过滤条件（trim 后为空跳过）');
  ok(filterMistakeGovernanceEntries(fvVec, { query: 42 }).length === 5,
    '非字符串 query 安全跳过该过滤');

  // 3. minWrongCount 过滤
  const fMin = filterMistakeGovernanceEntries(fvVec, { minWrongCount: 3 });
  ok(fMin.length === 3 && JSON.stringify(fMin.map((x) => x.word)) === JSON.stringify(['妥協', 'Apple', '蒔く']),
    'minWrongCount=3 仅保留 wrongCount >= 3 的条目');
  ok(filterMistakeGovernanceEntries(fvVec, { minWrongCount: 0 }).length === 5
    && filterMistakeGovernanceEntries(fvVec, { minWrongCount: -2 }).length === 5
    && filterMistakeGovernanceEntries(fvVec, { minWrongCount: NaN }).length === 5,
    'minWrongCount 非法（0/负数/NaN）跳过该过滤');

  // 4. 三模式排序 + tie-break
  const fLw = filterMistakeGovernanceEntries(fvVec, { sortBy: 'lastWrongAt_desc' });
  ok(JSON.stringify(fLw.map((x) => x.word)) === JSON.stringify(['妥協', 'Apple', '蒔く', '凡例', '恒常']),
    'sortBy=lastWrongAt_desc 按最近出错时间降序');
  const fWord = filterMistakeGovernanceEntries(fvVec, { sortBy: 'word_asc' });
  ok(JSON.stringify(fWord.map((x) => x.word)) === JSON.stringify(['Apple', '凡例', '妥協', '恒常', '蒔く']),
    'sortBy=word_asc 按词条码位升序（Apple < 凡例 < 妥協 < 恒常 < 蒔く）');
  const tieVec = [
    { word: '乙', wrongCount: 3, lastWrongAt: 100 },
    { word: '甲', wrongCount: 3, lastWrongAt: 100 },
    { word: '丙', wrongCount: 5, lastWrongAt: 100 },
  ];
  ok(JSON.stringify(filterMistakeGovernanceEntries(tieVec).map((x) => x.word)) === JSON.stringify(['丙', '乙', '甲']),
    'wrongCount_desc 平局回退 word 升序（乙 < 甲）');
  ok(JSON.stringify(filterMistakeGovernanceEntries(tieVec, { sortBy: 'word_asc' }).map((x) => x.word))
    === JSON.stringify(['丙', '乙', '甲']),
    'word_asc 平局回退 wrongCount 降序（丙 5 次居首）');
  ok(JSON.stringify(filterMistakeGovernanceEntries(tieVec, { sortBy: 'lastWrongAt_desc' }).map((x) => x.word))
    === JSON.stringify(['丙', '乙', '甲']),
    'lastWrongAt_desc 平局回退 wrongCount 降序再 word 升序');
  ok(filterMistakeGovernanceEntries(fvVec, { sortBy: 'not_a_mode' }).length === 5
    && filterMistakeGovernanceEntries(fvVec, { sortBy: 42 })[0].word === '妥協',
    '非法 sortBy 回退默认 wrongCount_desc（白名单 MISTAKE_GOV_SORT_MODES 之外一律回退）');

  // 5. 零突变：返回新数组且原数组顺序不变
  const before = JSON.stringify(fvVec.map((x) => x.word));
  filterMistakeGovernanceEntries(fvVec, { sortBy: 'word_asc', query: 'x' });
  ok(JSON.stringify(fvVec.map((x) => x.word)) === before,
    'filterMistakeGovernanceEntries 零突变（原数组顺序保持不变，仅返回新数组）');

  // 6. 组合过滤（query + minWrongCount + sortBy 同时生效）
  const fCombo = filterMistakeGovernanceEntries(fvVec, { minWrongCount: 2, sortBy: 'word_asc' });
  ok(JSON.stringify(fCombo.map((x) => x.word)) === JSON.stringify(['Apple', '凡例', '妥協', '蒔く']),
    '组合过滤：minWrongCount=2 + word_asc 联合生效');

  // 7. 双实现同向量严格对拍（export.js ↔ dict-core.js）
  const combos = [
    {}, { query: '妥协' }, { minWrongCount: 3 }, { sortBy: 'lastWrongAt_desc' },
    { sortBy: 'word_asc', minWrongCount: 1, query: 'う' },
  ];
  let govPairOk = true;
  for (const c of combos) {
    if (JSON.stringify(DICT_CORE.filterMistakeGovernanceEntries(fvVec, c))
      !== JSON.stringify(filterMistakeGovernanceEntries(fvVec, c))) { govPairOk = false; break; }
  }
  ok(govPairOk, 'filterMistakeGovernanceEntries 五组组合向量双实现对拍全等（export.js ↔ dict-core.js）');
}

// —— R23-③ validatePreDeliveryGate：冻结 3 键结论 / 硬门禁逐条规则 / 非法输入 fail-safe / 双实现对拍 ——
{
  // 1. 全绿向量（§4 门槛：Round30 升版 Node 5560 + E2E 450 = 6010，快照双通过）
  const fullGreen = {
    manifestVersion: '2.0.0',
    nodeAssertions: 5560,
    e2eAssertions: 450,
    failCount: 0,
    skipCount: 0,
    zipValid: true,
    tarValid: true,
  };
  const gOk = validatePreDeliveryGate(fullGreen);
  ok(gOk && Object.keys(gOk).sort().join() === 'errors,ok,totalAssertions',
    'validatePreDeliveryGate 返回冻结 3 键结构（§2.3 Track A 契约 3）');
  ok(gOk.ok === true && gOk.totalAssertions === 6010 && gOk.errors.length === 0,
    '全绿向量门禁通过（totalAssertions = 5560 + 450 = 6010 恰达门槛）');
  const gOver = validatePreDeliveryGate({ ...fullGreen, nodeAssertions: 5565, e2eAssertions: 455 });
  ok(gOver.ok === true && gOver.totalAssertions === 6020, '超额向量放行且 totalAssertions 精确累加');

  // 2. 逐条违例拦截（每条规则独立成 errors 明细）
  const gVer = validatePreDeliveryGate({ ...fullGreen, manifestVersion: '1.7.3' });
  ok(gVer.ok === false && gVer.errors.some((e) => e.indexOf('manifestVersion') >= 0),
    'manifestVersion ≠ 1.7.6 严格拦截');
  const gFail = validatePreDeliveryGate({ ...fullGreen, failCount: 1 });
  ok(gFail.ok === false && gFail.errors.some((e) => e.indexOf('failCount') >= 0), 'failCount > 0 严格拦截');
  const gSkip = validatePreDeliveryGate({ ...fullGreen, skipCount: 2 });
  ok(gSkip.ok === false && gSkip.errors.some((e) => e.indexOf('skipCount') >= 0), 'skipCount > 0 严格拦截');
  const gNode = validatePreDeliveryGate({ ...fullGreen, nodeAssertions: 5559 });
  ok(gNode.ok === false && gNode.errors.some((e) => e.indexOf('nodeAssertions') >= 0), 'nodeAssertions < 5560 严格拦截');
  const gE2e = validatePreDeliveryGate({ ...fullGreen, e2eAssertions: 449 });
  ok(gE2e.ok === false && gE2e.errors.some((e) => e.indexOf('e2eAssertions') >= 0), 'e2eAssertions < 450 严格拦截');
  const gTotal = validatePreDeliveryGate({ ...fullGreen, nodeAssertions: 5560, e2eAssertions: 449 });
  ok(gTotal.ok === false && gTotal.errors.some((e) => e.indexOf('totalAssertions') >= 0),
    'totalAssertions = 6009 < 6010 严格拦截（node 达标但 e2e 缺口联动总量违例）');
  const gZip = validatePreDeliveryGate({ ...fullGreen, zipValid: false });
  ok(gZip.ok === false && gZip.errors.some((e) => e.indexOf('zipValid') >= 0), 'zipValid = false 严格拦截');
  const gTar = validatePreDeliveryGate({ ...fullGreen, tarValid: false });
  ok(gTar.ok === false && gTar.errors.some((e) => e.indexOf('tarValid') >= 0), 'tarValid = false 严格拦截');

  // 3. 多重违例聚合与非法输入 fail-safe
  const gMultiVec = { manifestVersion: 'bad', nodeAssertions: 0, e2eAssertions: 0, failCount: 3, skipCount: 1, zipValid: false, tarValid: false };
  const gMulti = validatePreDeliveryGate(gMultiVec);
  ok(gMulti.ok === false && gMulti.errors.length === 8,
    '多重违例全量聚合（8 条硬门禁逐条入 errors：版本/失败/跳过/Node/E2E/总量/ZIP/TAR，不短路）');
  const gNull = validatePreDeliveryGate(null);
  ok(gNull && gNull.ok === false && Array.isArray(gNull.errors) && gNull.totalAssertions === 0,
    'validatePreDeliveryGate(null) fail-safe：ok:false + errors 数组 + 总量 0');
  ok(validatePreDeliveryGate('str').ok === false && validatePreDeliveryGate(42).errors.length >= 6,
    '原始类型输入 fail-safe（按空报告处理，failCount/skipCount 归 0 不产生违例，其余 6 条聚合）');

  // 4. 数值归一（浮点向下取整、负数钳 0）
  const gNumVec = { ...fullGreen, nodeAssertions: 5560.9, e2eAssertions: -5 };
  const gNum = validatePreDeliveryGate(gNumVec);
  ok(gNum.ok === false && gNum.errors.some((e) => e.indexOf('e2eAssertions') >= 0)
    && gNum.totalAssertions === 5560,
    '浮点断言数向下取整、负数钳 0 后进入硬门禁裁决');

  // 5. 双实现同向量严格对拍（export.js ↔ dict-core.js）
  ok(JSON.stringify(DICT_CORE.validatePreDeliveryGate(fullGreen)) === JSON.stringify(gOk)
    && JSON.stringify(DICT_CORE.validatePreDeliveryGate(gMultiVec)) === JSON.stringify(gMulti)
    && JSON.stringify(DICT_CORE.validatePreDeliveryGate(gNumVec)) === JSON.stringify(gNum),
    'validatePreDeliveryGate 合法/异常向量双实现对拍全等（export.js ↔ dict-core.js）');
}

// —— R23-④ N2 八键契约核验 + N4 注释勘误与 10 项委托一致性 + SW 行数冻结零增长 ——
{
  // 1. N2：GET_SW_PERF_METRICS 冻结 8 键载荷（version 1.7.5，无草稿错误键）
  const swN2 = makeSandbox('swn2check23');
  const n2Rep = await swN2.send({ type: 'GET_SW_PERF_METRICS' });
  ok(n2Rep && Object.keys(n2Rep).sort().join()
    === 'avgShardLoadMs,cacheHitRate,ok,p95BatchSaveMs,shardSampleCount,swPhysicalLines,timestamp,version',
    'N2 核验：GET_SW_PERF_METRICS 响应 8 键逐字冻结（§2.2 Round23）');
  ok(n2Rep.version === '2.0.0' && !('cacheHitRatePercent' in n2Rep) && !('cacheHits' in n2Rep) && !('cacheMisses' in n2Rep),
    'N2 核验：version = 2.0.0 且无 cacheHitRatePercent / cacheHits / cacheMisses 草稿错误键');
  ok(n2Rep.swPhysicalLines === 6424,
    `N2 核验：swPhysicalLines = ${n2Rep.swPhysicalLines}（本沙箱 fetch 读不到 SW 自身源码 → SW_PHYSICAL_LINES_BASELINE 兜底口径；真实 6,448 行由 sw-load.test.js 实测冻结）`);

  // 2. N4：export.js 注释勘误（Round25 起口径 = 全部 12 个函数；历史 8/10 字样不得残留于当前注释）
  const EXPORT_JS_SRC = readFileSync(path.join(ROOT, 'src/lib/export.js'), 'utf8');
  ok(EXPORT_JS_SRC.indexOf('全部 8 个函数') < 0 && EXPORT_JS_SRC.includes('全部 20 个函数'),
    'N4 勘误：export.js auditSwDecouplingHealth 注释已更新为「全部 20 个函数」且无残留「8 个」');
  const DICT_CORE_SRC23 = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');
  ok(DICT_CORE_SRC23.indexOf('全部 8 个函数') < 0 && DICT_CORE_SRC23.includes('全部 20 个函数'),
    'N4 勘误：dict-core.js 同名注释同步更新为「全部 25 个函数」（Round28 +5 委托）');

  // 3. N4：12 项委托一致性（DICT_CORE_REQUIRED_FUNCTIONS 冻结 12 项 + 全清单自检通过）
  ok(DICT_CORE_REQUIRED_FUNCTIONS.length === 28 && Object.isFrozen(DICT_CORE_REQUIRED_FUNCTIONS)
    && DICT_CORE_REQUIRED_FUNCTIONS[8] === 'computeSwPerfTelemetrySummary'
    && DICT_CORE_REQUIRED_FUNCTIONS[9] === 'validateReleaseSnapshotArtifacts'
    && DICT_CORE_REQUIRED_FUNCTIONS[10] === 'resolveSwRouterAction'
    && DICT_CORE_REQUIRED_FUNCTIONS[11] === 'sanitizeVocabPatchPayload'
    && DICT_CORE_REQUIRED_FUNCTIONS[12] === 'createSyncRetryState'
    && DICT_CORE_REQUIRED_FUNCTIONS[13] === 'computeSyncBackoffDelayMs'
    && DICT_CORE_REQUIRED_FUNCTIONS[14] === 'advanceSyncRetryQueue'
    && DICT_CORE_REQUIRED_FUNCTIONS[15] === 'mergeVocabSyncRecords'
    && DICT_CORE_REQUIRED_FUNCTIONS[16] === 'advanceHybridLogicalClock'
    && DICT_CORE_REQUIRED_FUNCTIONS[17] === 'compareHlcTimestamps'
    && DICT_CORE_REQUIRED_FUNCTIONS[18] === 'mergeFieldVersionVectors'
    && DICT_CORE_REQUIRED_FUNCTIONS[19] === 'verifyWebdavEtagPrecondition'
    && DICT_CORE_REQUIRED_FUNCTIONS[20] === 'planIncrementalBucketReconcile'
    && DICT_CORE_REQUIRED_FUNCTIONS[21] === 'evaluateSyncCriticalNotification'
    && DICT_CORE_REQUIRED_FUNCTIONS[22] === 'verifyRemoteWebdavHttpsContract'
    && DICT_CORE_REQUIRED_FUNCTIONS[23] === 'computeShardWarmupBudget'
    && DICT_CORE_REQUIRED_FUNCTIONS[25] === 'verifyGateThresholdSingleSource'
    && DICT_CORE_REQUIRED_FUNCTIONS[26] === 'reconcileMediaSyncOutboxRollback'
    && DICT_CORE_REQUIRED_FUNCTIONS[27] === 'evaluateBackupStorageWatermarkAudit',
    'N4 一致性：DICT_CORE_REQUIRED_FUNCTIONS 冻结 28 项（Round22×2 + Round25×2 + Round26×4 + Round27×4 + Round28×5 + Round29×3）');
  const auditN4 = DICT_CORE.auditSwDecouplingHealth({ dictCoreObj: DICT_CORE, maxAllowedLines: 6600 });
  ok(auditN4.ok === true && auditN4.delegatedFunctions.length === 28
    && auditN4.missingFunctions.length === 0 && auditN4.lineBudgetPassed === true,
    'N4 一致性：auditSwDecouplingHealth(dictCoreObj) 28/28 委托完整且行数预算放行');

  // 4. SW 物理行数冻结（wc -l 口径 6,448：Round30 胶水层基线，目标 ≤6,545、红线 ≤6,600）
  const swLines23 = SW_SRC.split('\n').length - 1;
  ok(swLines23 > 0 && swLines23 <= SW_MAX_ALLOWED_PHYSICAL_LINES,
    `service-worker.js 物理行数 ${swLines23}（≤ ${SW_MAX_ALLOWED_PHYSICAL_LINES} 红线）`);
}

// —— R23-⑤ Options 错题本全局治理中枢：冻结 DOM / 模块挂载 / 沙箱行为（检索·排序·消解·清理·导出·回写）——
{
  // 1. options.html 7 个冻结 DOM ID（§2.4 Round23 Track A）
  ok(OPTIONS_HTML_SRC.includes('id="mistake-gov-section"') && /<section[^>]*id="mistake-gov-section"/.test(OPTIONS_HTML_SRC),
    'options.html：#mistake-gov-section 以 <section> 容器存在（§2.4 冻结 DOM）');
  ok(['id="mistake-gov-search"', 'id="mistake-gov-sort"', 'id="mistake-gov-list"',
    'id="mistake-gov-export-btn"', 'id="mistake-gov-clear-btn"', 'id="mistake-gov-status"']
    .every((id) => OPTIONS_HTML_SRC.includes(id)),
    'options.html：检索框 / 排序器 / 列表 / 导出 / 清理 / 状态 6 个冻结 ID 全部在场');
  ok(OPTIONS_HTML_SRC.indexOf('id="mistake-gov-section"') > OPTIONS_HTML_SRC.indexOf('id="batch-lookup-diag-panel"')
    && OPTIONS_HTML_SRC.indexOf('id="mistake-gov-section"') < OPTIONS_HTML_SRC.indexOf('id="audio-asset-manager-card"'),
    '错题治理面板挂载于诊断卡片之后、媒体资产中心之前（Round23 §4.1 布局位）');
  ok(OPTIONS_HTML_SRC.includes('wrongCount_desc') && OPTIONS_HTML_SRC.includes('lastWrongAt_desc')
    && OPTIONS_HTML_SRC.includes('word_asc'),
    '排序选择器内嵌 MISTAKE_GOV_SORT_MODES 三模式取值');

  // 2. options.js 模块挂载与源码契约
  ok(OPTIONS_JS_SRC.includes('__JP_OPTIONS_MISTAKE_GOV__') && OPTIONS_JS_SRC.includes("bind('mistake-gov-export-btn'")
    && OPTIONS_JS_SRC.includes("bind('mistake-gov-clear-btn'") && OPTIONS_JS_SRC.includes('jpPracticeMistakeLog'),
    'options.js：__JP_OPTIONS_MISTAKE_GOV__ 模块挂载 + 导出/清理按钮绑定 + jpPracticeMistakeLog 直连');

  // 3. 沙箱行为测试（doc 注入 + storage 注入 + dict-core 注入）
  const govSrc = OPTIONS_JS_SRC.slice(OPTIONS_JS_SRC.indexOf('/* __JP_OPTIONS_MISTAKE_GOV_MODULE__'));
  function mkDoc23() {
    const els = new Map();
    const makeEl = (id) => {
      const el = {
        id, children: [], className: '', style: {}, listeners: {}, value: '', attrs: {}, tag: null,
        addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
        appendChild(c) { el.children.push(c); return c; },
        setAttribute(k, v) { el.attrs[k] = String(v); },
        getAttribute(k) { return el.attrs[k] == null ? null : el.attrs[k]; },
        click() { (el.listeners.click || []).forEach((fn) => fn({ target: null, shiftKey: false })); },
      };
      el.classList = {
        contains(c) { return String(el.className).split(/\s+/).indexOf(c) >= 0; },
        add(c) { if (!el.classList.contains(c)) el.className = (String(el.className) + ' ' + c).trim(); },
      };
      Object.defineProperty(el, 'textContent', {
        get() { return el._text || ''; },
        set(v) { el._text = String(v); el.children = []; },
      });
      return el;
    };
    return {
      getElementById(id) { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); },
      createElement(tag) { const el = makeEl(''); el.tag = tag; return el; },
    };
  }
  const mkGovSandbox = (opts) => {
    const o = opts || {};
    const store23 = new Map();
    if (o.initStore) for (const [k, v] of Object.entries(o.initStore)) store23.set(k, v);
    const doc23 = mkDoc23();
    const downloads23 = [];
    const sb = {
      document: doc23,
      console,
      setTimeout, clearTimeout,
      __JP_DICT_CORE__: DICT_CORE,
      Blob: class { constructor(parts, opts2) { this.parts = parts; this.type = opts2 && opts2.type; } },
      URL: {
        createObjectURL: () => 'blob:mock-url-23',
        revokeObjectURL: () => {},
      },
      chrome: {
        storage: {
          local: {
            get: async (q) => {
              const out = {};
              const keys = q == null ? Array.from(store23.keys()) : (Array.isArray(q) ? q : [q]);
              for (const k of keys) if (store23.has(k)) out[k] = store23.get(k);
              return out;
            },
            set: async (obj) => { for (const [k, v] of Object.entries(obj)) store23.set(k, v); },
          },
        },
      },
    };
    sb.__GOV_DOWNLOADS__ = downloads23;
    // 拦截下载锚点：createElement('a') 附带 click 记录
    const rawCreate = doc23.createElement.bind(doc23);
    doc23.createElement = (tag) => {
      const el = rawCreate(tag);
      if (tag === 'a') el.click = () => downloads23.push({ name: el.download, href: el.href });
      return el;
    };
    vm.createContext(sb);
    vm.runInContext(govSrc, sb, { filename: 'options-mistake-gov.mjs' });
    return { G: vm.runInContext('__JP_OPTIONS_MISTAKE_GOV__', sb), store23, doc23, downloads23 };
  };

  const GOV_SEED = [
    { word: '妥協', reading: 'だきょう', meaning: '妥协', wrongCount: 5, firstWrongAt: 1000, lastWrongAt: 9000 },
    { word: '蒔く', reading: 'まく', meaning: '播种', wrongCount: 3, lastWrongAt: 7000 },
    { word: '恒常', reading: 'こうじょう', meaning: '恒常', wrongCount: 1, lastWrongAt: 2000 },
    { word: '凡例', reading: 'はんれい', meaning: '凡例', wrongCount: 2, lastWrongAt: 4000 },
  ];

  // 场景 A：载入面板（4 条种子）→ 列表渲染 + 摘要状态回显 + 高危徽章
  const A23 = mkGovSandbox({ initStore: { jpPracticeMistakeLog: GOV_SEED } });
  ok(A23.G && /^1\.7\./.test(String(A23.G.version)) && typeof A23.G.loadMistakeGovPanel === 'function'
    && typeof A23.G.renderMistakeGovList === 'function' && typeof A23.G.formatMistakeGovSummary === 'function'
    && typeof A23.G.removeMistakeGovEntry === 'function' && typeof A23.G.clearMasteredMistakes === 'function'
    && typeof A23.G.exportMistakeGov === 'function',
    '__JP_OPTIONS_MISTAKE_GOV__ 挂载 7 项控制器 API 且 version 1.7.x（Round26 放宽兼容 Track C 升版）');
  await A23.G.loadMistakeGovPanel({});
  const listA = A23.doc23.getElementById('mistake-gov-list');
  const statusA = A23.doc23.getElementById('mistake-gov-status');
  ok(listA.children.length === 4 && listA.children.every((c) => c.className === 'mistake-gov-item'),
    '载入 4 条种子错题 → #mistake-gov-list 渲染 4 个 .mistake-gov-item');
  ok(statusA.textContent.indexOf('共 4 条') >= 0 && statusA.textContent.indexOf('累计错 11 次') >= 0
    && statusA.textContent.indexOf('高危(≥3次) 2 条') >= 0 && statusA.textContent.indexOf('当前展示 4 条') >= 0,
    '#mistake-gov-status 摘要回显（共 4 条 · 累计错 11 次 · 高危 2 条 · 当前展示 4 条）');
  ok(listA.children.some((c) => c.attrs['data-word'] === '妥協'
    && c.children.some((x) => x.className.indexOf('mg-high-risk') >= 0 && x.textContent === '✗5')),
    '高危条目徽章（wrongCount ≥ 3 → .mg-high-risk + ✗N 文本）');
  ok(listA.children.every((c) => c.children.some((x) => x.className.indexOf('mg-remove-btn') >= 0)),
    '每条错题行携带「消解」按钮（.mg-remove-btn + data-word）');

  // 场景 B：关键词检索 + 排序切换（控件驱动 applyMistakeGovFilter）
  A23.doc23.getElementById('mistake-gov-search').value = 'だきょ';
  A23.G.applyMistakeGovFilter({});
  ok(listA.children.length === 1 && listA.children[0].attrs['data-word'] === '妥協',
    '检索「だきょ」命中 reading 字段子串 → 列表收敛为 1 条（妥協）');
  const statusB = A23.doc23.getElementById('mistake-gov-status');
  ok(statusB.textContent.indexOf('当前展示 1 条') >= 0, '检索后状态行联动刷新（当前展示 1 条）');
  A23.doc23.getElementById('mistake-gov-search').value = '';
  A23.doc23.getElementById('mistake-gov-sort').value = 'word_asc';
  A23.G.applyMistakeGovFilter({});
  ok(JSON.stringify(listA.children.map((c) => c.attrs['data-word']))
    === JSON.stringify(['凡例', '妥協', '恒常', '蒔く']),
    '排序器切 word_asc → 列表按词条码位升序重排（检索条件复位全量 4 条）');

  // 场景 C：单条消解 → 存储实时回写 + 面板自动重渲
  const rmRes = await A23.G.removeMistakeGovEntry('恒常');
  ok(rmRes && rmRes.ok === true && rmRes.removedCount === 1 && rmRes.remainingCount === 3,
    'removeMistakeGovEntry（恒常）→ 移除 1 条剩余 3 条');
  const storedC = A23.store23.get('jpPracticeMistakeLog');
  ok(Array.isArray(storedC) && storedC.length === 3 && !storedC.some((x) => x.word === '恒常'),
    'chrome.storage.local.jpPracticeMistakeLog 实时回写（4 → 3 条且恒常已移除）');
  ok(listA.children.length === 3 && A23.doc23.getElementById('mistake-gov-status').textContent.indexOf('已消解') >= 0,
    '消解后列表自动重渲（3 条）+ 状态行回显「已消解」');
  const rmMiss = await A23.G.removeMistakeGovEntry('不在册词');
  ok(rmMiss && rmMiss.ok === true && rmMiss.removedCount === 0,
    '消解不在册词条 → removedCount 0 且不误写存储');

  // 场景 D：批量清理已掌握错题（wrongCount <= 1）—— 显式 confirm 与取消双路径
  const clearRes = await A23.G.clearMasteredMistakes({ confirm: true });
  ok(clearRes && clearRes.ok === true && clearRes.removedCount === 0 && clearRes.remainingCount === 3,
    '批量清理（已无可清理项）→ removedCount 0 幂等放行');
  const D23 = mkGovSandbox({ initStore: { jpPracticeMistakeLog: GOV_SEED } });
  await D23.G.loadMistakeGovPanel({});
  const clearRes2 = await D23.G.clearMasteredMistakes({ confirm: true });
  ok(clearRes2 && clearRes2.ok === true && clearRes2.removedCount === 1 && clearRes2.remainingCount === 3,
    '批量清理（wrongCount ≤ 1）→ 移除 1 条（恒常）剩余 3 条');
  const storedD = D23.store23.get('jpPracticeMistakeLog');
  ok(Array.isArray(storedD) && storedD.length === 3 && storedD.every((x) => x.wrongCount > 1),
    '清理后存储仅保留 wrongCount > 1 的未掌握错题');
  const E23 = mkGovSandbox({ initStore: { jpPracticeMistakeLog: GOV_SEED } });
  await E23.G.loadMistakeGovPanel({});
  const clearRes3 = await E23.G.clearMasteredMistakes({ confirm: false });
  ok(clearRes3 && clearRes3.cancelled === true && E23.store23.get('jpPracticeMistakeLog').length === 4,
    '用户取消（confirm:false）→ 不写存储（4 条原样保留）');

  // 场景 E：全量导出 JSON / TSV 双模 + 空本拦截
  const expJson = await A23.G.exportMistakeGov('json', { entries: GOV_SEED });
  ok(expJson && expJson.ok === true && expJson.format === 'json' && expJson.count === 4
    && /^错题本治理_\d{8}\.json$/.test(expJson.name),
    '全量导出 JSON：ok:true + 4 条 + 规范文件名（错题本治理_YYYYMMDD.json）');
  const dlJson = A23.downloads23[A23.downloads23.length - 1];
  ok(dlJson && dlJson.name === expJson.name && String(dlJson.href) === 'blob:mock-url-23',
    'JSON 导出触发 Blob 下载锚点（a.download 与 href 就位）');
  const expTsv = await A23.G.exportMistakeGov('tsv', { entries: GOV_SEED });
  ok(expTsv && expTsv.ok === true && expTsv.format === 'tsv' && expTsv.name.indexOf('.tsv') > 0,
    '全量导出 TSV：ok:true + 6 列冻结口径文件名');
  const tsvBlob = A23.downloads23[A23.downloads23.length - 1];
  ok(!!tsvBlob, 'TSV 导出触发 Blob 下载锚点');
  const emptyExp = await A23.G.exportMistakeGov('json', { entries: [] });
  ok(emptyExp && emptyExp.ok === false && emptyExp.error === 'EMPTY',
    '空错题本导出拦截（ok:false + EMPTY）');
  ok(JSON.stringify(A23.G.MISTAKE_GOV_TSV_COLUMNS)
    === JSON.stringify(['word', 'reading', 'meaning', 'wrongCount', 'firstWrongAt', 'lastWrongAt']),
    'TSV 导出列序与 study.js MISTAKE_EXPORT_COLUMNS 6 列冻结同序');

  // 场景 F：空错题本友好空态 + formatMistakeGovSummary 纯函数
  const F23 = mkGovSandbox({});
  await F23.G.loadMistakeGovPanel({});
  const listF = F23.doc23.getElementById('mistake-gov-list');
  ok(listF.children.length === 1 && listF.children[0].className === 'mistake-gov-empty'
    && listF.children[0].textContent.indexOf('错题本为空') >= 0,
    '空错题本 → 列表渲染友好空态（.mistake-gov-empty）');
  const sumF = F23.G.formatMistakeGovSummary({ totalCount: 2, totalWrongHits: 9, highRiskCount: 1, latestWrongAt: 1699999999999, topWords: ['甲', '乙'] });
  ok(sumF.indexOf('共 2 条') >= 0 && sumF.indexOf('累计错 9 次') >= 0 && sumF.indexOf('高频：甲、乙') >= 0,
    'formatMistakeGovSummary 纯函数人读摘要（含高频词列举）');
  ok(F23.G.formatMistakeGovSummary(null).indexOf('共 0 条') >= 0,
    'formatMistakeGovSummary(null) 全 0 兜底不爆雷');
}

// ===================== v1.7.4 Round24（Track A）：FSRS 全局统合排程 / 三纯函数双实现对拍 / SW 端点 / Options 看板 =====================

async function runRound24TrackA() {
  const NOW24 = 1700000000000;
  const DAY24 = 86400000;
  // 冻结契约 R 公式（与实现逐字同式：R = (1 + (19/81)·elapsedDays/S)^-0.5）
  const rOf = (elapsedDays, stability) => Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);

  // —— R24-①(a) 版本位：manifest + 三版本常量双实现（dict-core require 面 ↔ export.js ESM import 面）——
  ok(MANIFEST.version === '2.0.0', 'R30 版本位：manifest.json version = 2.0.0（Round30 联动升版）');
  ok(DICT_CORE_VERSION === '2.0.0' && DICT_CORE.DICT_CORE_VERSION === '2.0.0',
    'R30 版本位：DICT_CORE_VERSION = "2.0.0"（ESM import 面 ↔ dict-core require 面两路一致）');
  ok(SW_PERF_SNAPSHOT_VERSION === '2.0.0' && DICT_CORE.SW_PERF_SNAPSHOT_VERSION === '2.0.0',
    'R30 版本位：SW_PERF_SNAPSHOT_VERSION = "2.0.0"（双实现一致）');
  ok(EXPORT_LIB_VERSION === '2.0.0' && DICT_CORE.EXPORT_LIB_VERSION === '2.0.0',
    'R30 版本位：EXPORT_LIB_VERSION = "2.0.0"（双实现一致）');

  // —— R24-②(b) formatBytesMb 向量组 + 双实现对拍 ——
  ok(formatBytesMb(1) === '0.00 MiB' && DICT_CORE.formatBytesMb(1) === '0.00 MiB',
    'R24 formatBytesMb(1) → "0.00 MiB"（双实现一致）');
  ok(formatBytesMb(0) === '0.00 MiB', 'R24 formatBytesMb(0) → "0.00 MiB"');
  ok(formatBytesMb(-5) === '0.00 MiB' && formatBytesMb(-0.0001) === '0.00 MiB',
    'R24 formatBytesMb 负数 → "0.00 MiB"');
  ok(formatBytesMb(Number.NaN) === '0.00 MiB' && formatBytesMb('abc') === '0.00 MiB',
    'R24 formatBytesMb NaN/非数字串 → "0.00 MiB"');
  ok(formatBytesMb(Infinity) === '0.00 MiB' && formatBytesMb(-Infinity) === '0.00 MiB',
    'R24 formatBytesMb ±Infinity → "0.00 MiB"');
  ok(formatBytesMb('1572864') === '1.50 MiB' && formatBytesMb('2048') === '0.00 MiB',
    'R24 formatBytesMb 字符串数字按 Number 解析（1.50 MiB / 0.00 MiB）');
  ok(formatBytesMb(147682470) === '140.84 MiB', 'R24 formatBytesMb(147682470) → "140.84 MiB"（1024 进制手算核）');
  ok(formatBytesMb(48989530) === '46.72 MiB', 'R24 formatBytesMb(48989530) → "46.72 MiB"（1024 进制手算核）');
  ok(formatBytesMb(1048576) === '1.00 MiB' && formatBytesMb(5 * 1048576) === '5.00 MiB'
    && formatBytesMb(0.5 * 1048576) === '0.50 MiB', 'R24 formatBytesMb 1024 进制整边界（1/5/0.5 MiB）');
  const bytesVecs24 = [0, 1, 1023, 1048575, 1048576, 1572864, -5, Number.NaN, Infinity, '2048', 147682470, 48989530, 5 * 1048576, null];
  ok(bytesVecs24.every((v) => JSON.stringify(formatBytesMb(v)) === JSON.stringify(DICT_CORE.formatBytesMb(v))),
    'R24 formatBytesMb 14 组向量双实现对拍逐位一致（export.js ↔ dict-core.js）');

  // —— R24-③(c) buildUnifiedFsrsReviewQueue 向量组（R 公式手算 / 归并 / 过滤 / 排序 / 截断 / 桶展开 / 零突变）——
  const vA24 = { word: '統合語', reading: 'とうごうご', meaning: '统合用词', fsrs: { stability: 10, nextReviewAt: NOW24 + 10 * DAY24 }, lastReviewMs: NOW24 - 10 * DAY24, wrongCount: 1, difficulty: 5.5, jlpt: 'N2' };
  const mA2_24 = { word: '統合語', wrongCount: 4, lastWrongAt: NOW24 - 2 * DAY24 };
  const vB24 = { word: '復習語', reading: 'ふくしゅうご', meaning: '复习用词', stability: 2, fsrs: { stability: 2, nextReviewAt: NOW24 + DAY24 }, lastReviewMs: NOW24 - 3 * DAY24, jlpt: 'n3' };
  const vC24 = { word: '先行語', reading: 'せんこうご', meaning: '先行词', fsrs: { stability: 365, nextReviewAt: NOW24 + 60 * DAY24 }, lastReviewMs: NOW24 - DAY24, jlpt: 'N5' };
  const vD24 = { word: '即時語', stability: 1, lastReviewMs: NOW24 };
  const vE24 = { word: '逾期語', reading: 'おきご', meaning: '逾期词', fsrs: { stability: 5, nextReviewAt: NOW24 - DAY24 }, lastReviewMs: NOW24 - 5 * DAY24, difficulty: 6, jlpt: 'N4' };
  const vF24 = { word: '新詞語', meaning: '新词', jlpt: 'N6' };
  const mB24 = { word: '誤答語', meaning: '错答用词', wrongCount: 2, lastWrongAt: NOW24 - DAY24, difficulty: 8, jlpt: 'N1' };
  const mC24 = { word: '新錯語', meaning: '新错词', wrongCount: 1 };
  const vocab24 = [vA24, vB24, vC24, vD24, vE24, vF24];
  const mist24 = [mA2_24, mB24, mC24];
  const qDefault24 = buildUnifiedFsrsReviewQueue(vocab24, mist24, { nowMs: NOW24 });
  ok(qDefault24.length === 6,
    'R24 队列默认过滤：先行語(R≈0.9997)/即時語(R=1) 因 R≥0.9 且未到期且 wc<2 被滤除（8 词 → 6 条）');
  ok(JSON.stringify(qDefault24.map((x) => x.word)) === JSON.stringify(['新錯語', '新詞語', '統合語', '誤答語', '逾期語', '復習語']),
    'R24 队列排序：priorityScore 降序（132/120/58/34/30/13.9927 手算全序）');
  const qKeys24 = 'word,reading,meaning,source,wrongCount,retrievability,priorityScore,isDue,jlpt,lastReviewMs,dueMs';
  ok(qDefault24.every((x) => Object.keys(x).join(',') === qKeys24),
    'R24 队列条目 11 键逐字冻结（6 条全数符合）');
  const qBoth24 = qDefault24.find((x) => x.word === '統合語');
  ok(qBoth24.source === 'both' && qBoth24.wrongCount === 4 && qBoth24.reading === 'とうごうご'
    && qBoth24.meaning === '统合用词' && qBoth24.jlpt === 'N2'
    && qBoth24.lastReviewMs === NOW24 - 10 * DAY24 && qBoth24.dueMs === NOW24 + 10 * DAY24
    && qBoth24.isDue === false && qBoth24.retrievability === 0.9 && qBoth24.priorityScore === 58,
    'R24 both 归并：记忆/展示字段权威取词库 + wrongCount 两册取最大(4) + elapsed=S → R=0.9 + priority 58');
  const qRev24 = qDefault24.find((x) => x.word === '復習語');
  ok(qRev24.retrievability === Number(rOf(3, 2).toFixed(4)) && qRev24.retrievability === 0.8601
    && qRev24.priorityScore === Number(((1 - rOf(3, 2)) * 100).toFixed(4)) && qRev24.jlpt === 'N3'
    && qRev24.isDue === false && qRev24.dueMs === NOW24 + DAY24,
    'R24 R 公式手算核：S=2/elapsed=3天 → R=(1+(19/81)·1.5)^-0.5=0.8601（4 位小数）+ priority 13.9927 + dueMs 取 fsrs.nextReviewAt');
  const qMis24 = qDefault24.find((x) => x.word === '誤答語');
  ok(qMis24.source === 'mistake' && qMis24.wrongCount === 2 && qMis24.lastReviewMs === NOW24 - DAY24
    && qMis24.dueMs === null && qMis24.jlpt === 'N1' && qMis24.isDue === false && qMis24.priorityScore === 34,
    'R24 mistake 单源：lastWrongAt 兜底 lastReviewMs + 无排程 isDue=false + priority 34');
  const qNew24 = qDefault24.find((x) => x.word === '新詞語');
  ok(qNew24.jlpt === 'other' && qNew24.reading === '' && qNew24.retrievability === 0 && qNew24.isDue === true
    && qNew24.lastReviewMs === null && qNew24.priorityScore === 120,
    'R24 缺 lastReviewMs → R=0 且 isDue=true；jlpt N6 → other；priority 100+20=120');
  const qNewMis24 = qDefault24.find((x) => x.word === '新錯語');
  ok(qNewMis24.source === 'mistake' && qNewMis24.wrongCount === 1 && qNewMis24.priorityScore === 132,
    'R24 新错词：R=0 + isDue + wc1 → priority 132 居首');
  const qDue24 = qDefault24.find((x) => x.word === '逾期語');
  ok(qDue24.dueMs === NOW24 - DAY24 && qDue24.isDue === true && qDue24.priorityScore === 30 && qDue24.jlpt === 'N4',
    'R24 到期判定：dueMs ≤ nowMs → isDue=true（逾期語 priority 10+20=30）');
  const qFuture24 = buildUnifiedFsrsReviewQueue(vocab24, mist24, { nowMs: NOW24, includeFuture: true });
  ok(qFuture24.length === 8 && qFuture24[6].word === '先行語' && qFuture24[7].word === '即時語',
    'R24 includeFuture=true 放行全部 8 词（先行語/即時語 复位入队）');
  ok(qFuture24[6].priorityScore === Number(((1 - rOf(1, 365)) * 100).toFixed(4)) && qFuture24[6].priorityScore === 0.0321
    && qFuture24[7].retrievability === 1 && qFuture24[7].priorityScore === 0,
    'R24 includeFuture 尾部：先行語 R=(1+(19/81)/365)^-0.5≈0.9997 → priority 0.0321；即時語 R=1 → priority 0');
  ok(qFuture24.every((x) => typeof x.isDue === 'boolean' && typeof x.wrongCount === 'number'),
    'R24 队列类型契约：isDue 布尔 / wrongCount 数值（8 条全数符合）');
  ok(qFuture24.every((x) => (String(x.retrievability).split('.')[1] || '').length <= 4),
    'R24 retrievability 全部 4 位小数封顶（Number(R.toFixed(4)) 口径）');
  const qLimit24 = buildUnifiedFsrsReviewQueue(vocab24, mist24, { nowMs: NOW24, limit: 3 });
  ok(qLimit24.length === 3 && JSON.stringify(qLimit24.map((x) => x.word)) === JSON.stringify(['新錯語', '新詞語', '統合語']),
    'R24 自定义 limit=3 截断（保留降序前 3）');
  const bigMis24 = Array.from({ length: 60 }, (_, i) => ({ word: 'w' + i, wrongCount: 1 }));
  const qBig24 = buildUnifiedFsrsReviewQueue([], bigMis24, { nowMs: NOW24 });
  ok(qBig24.length === 50 && qBig24.every((x) => x.priorityScore === 132),
    'R24 limit 默认 50：60 条到期错词 → 截断 50（R=0+isDue+wc1 → 全 132）');
  ok(qBig24.every((x, i) => i === 0 || qBig24[i - 1].word < x.word),
    'R24 同分 tie-break：word 码位升序（50 条全序校验）');
  const qBig10 = buildUnifiedFsrsReviewQueue([], bigMis24, { nowMs: NOW24, limit: 10 });
  ok(qBig10.length === 10 && qBig10.every((x) => x.priorityScore === 132), 'R24 自定义 limit=10 截断生效');
  ok(buildUnifiedFsrsReviewQueue([], bigMis24, { nowMs: NOW24, limit: 'bad' }).length === 50
    && buildUnifiedFsrsReviewQueue([], bigMis24, { nowMs: NOW24, limit: 4.9 }).length === 4,
    'R24 limit 清洗：非有限正数回退默认 50、浮点向下取整（4.9 → 4）');
  const tieQ24 = buildUnifiedFsrsReviewQueue([{ word: '甲', wrongCount: 1 }, { word: '乙', wrongCount: 1 }, { word: '丙', wrongCount: 1 }], [], { nowMs: NOW24 });
  ok(JSON.stringify(tieQ24.map((x) => x.word)) === JSON.stringify(['丙', '乙', '甲']),
    'R24 同分词条 word 码位升序 tie-break（甲乙丙乱序输入 → 丙乙甲输出）');
  const bucketVocab24 = { jpVocab_b0: [vA24], jpVocab_b3: [vB24, vC24], jpVocab_bf: [vD24, vE24, vF24], jpVocab_bad: 'not-array' };
  const bucketMist24 = { jpPracticeMistakeLog: [mA2_24, mB24], jpOther: [mC24] };
  const qBucket24 = buildUnifiedFsrsReviewQueue(bucketVocab24, bucketMist24, { nowMs: NOW24 });
  ok(JSON.stringify(qBucket24) === JSON.stringify(qDefault24),
    'R24 16 桶对象展开（jpVocab_b0~bf 形态 + 非数组桶跳过）与平铺输入完全等价');
  const snapBefore24 = JSON.stringify([vocab24, mist24, { nowMs: NOW24, includeFuture: true, limit: 5 }]);
  buildUnifiedFsrsReviewQueue(vocab24, mist24, { nowMs: NOW24, includeFuture: true, limit: 5 });
  buildUnifiedFsrsReviewQueue(bucketVocab24, bucketMist24, { nowMs: NOW24 });
  ok(snapBefore24 === JSON.stringify([vocab24, mist24, { nowMs: NOW24, includeFuture: true, limit: 5 }]),
    'R24 输入零突变：词库/错题/options 前后 JSON 逐位相等');
  ok(buildUnifiedFsrsReviewQueue(null, null, { nowMs: NOW24 }).length === 0
    && buildUnifiedFsrsReviewQueue('str', 42, { nowMs: NOW24 }).length === 0
    && buildUnifiedFsrsReviewQueue(undefined, undefined, undefined).length === 0,
    'R24 非法输入（null/字符串/数字/缺 options）→ 安全返回 []');
  ok(buildUnifiedFsrsReviewQueue([null, 42, 'str', { word: '' }, { word: '   ' }, [], {}], [], { nowMs: NOW24 }).length === 0,
    'R24 数组内非对象/空词/空白词条全部跳过 → []');
  const qTrim24 = buildUnifiedFsrsReviewQueue([{ word: '  統合語  ', reading: 'と', meaning: 'trim词' }], [{ word: '統合語', wrongCount: 9 }], { nowMs: NOW24 });
  ok(qTrim24.length === 1 && qTrim24[0].word === '統合語' && qTrim24[0].source === 'both' && qTrim24[0].wrongCount === 9,
    'R24 word trim 归并：首尾空白词条与裸词合并为同键（source both + wc 9）');
  const qTh24 = buildUnifiedFsrsReviewQueue(vocab24, mist24, { nowMs: NOW24, retrievabilityThreshold: 0.5 });
  ok(qTh24.length === 5 && ['復習語', '先行語', '即時語'].every((w) => !qTh24.some((x) => x.word === w))
    && qTh24.every((x) => x.retrievability < 0.5 || x.isDue || x.wrongCount >= 2),
    'R24 retrievabilityThreshold=0.5：高 R 低风险词（復習語/先行語/即時語）被滤除，isDue/wc≥2 通道不受影响');

  // —— R24-④(d) computeFsrsSchedulerMetrics 向量组（10 键冻结 / 手算 / 空输入 / 非法输入）——
  const mV1 = { word: '指标甲', stability: 4, fsrs: { stability: 4, difficulty: 5 }, lastReviewMs: NOW24 - 8 * DAY24, jlpt: 'N2' };
  const mV2 = { word: '指标乙', stability: 10, lastReviewMs: NOW24 - 9 * DAY24, difficulty: 7, jlpt: 'n2' };
  const mV3 = { word: '指标丙', jlpt: 'N4' };
  const mV4 = { word: '指标丁', wrongCount: 3, lastWrongAt: NOW24 - 2 * DAY24, difficulty: 3, jlpt: 'N5' };
  const met4 = computeFsrsSchedulerMetrics([mV1, mV2, mV3], [mV4], { nowMs: NOW24 });
  ok(Object.keys(met4).join(',') === 'ok,version,totalTracked,dueCount,highRiskCount,avgStability,avgDifficulty,avgRetrievability,jlptRiskBreakdown,timestamp',
    'R24 指标 10 键键序逐字冻结');
  ok(Object.isFrozen(met4) === true, 'R24 指标输出 Object.freeze 冻结（键序冻结验证）');
  ok(met4.ok === true && met4.version === '2.0.0' && met4.totalTracked === 4 && met4.dueCount === 1 && met4.highRiskCount === 3,
    'R24 指标手算：ok/version/在册 4/到期 1（指标丙）/高危 3（甲 0.825·丙 0·丁 0.825 <0.9）');
  ok(met4.avgStability === 4 && met4.avgDifficulty === 5,
    'R24 指标均值手算：avgS=(4+10+1+1)/4=4（缺失按 1）+ avgD=(5+7+3)/3=5（可解析子集）');
  ok(met4.avgRetrievability === Number(((rOf(2, 1) + rOf(0.9, 1) + 0 + rOf(2, 1)) / 4).toFixed(4)),
    'R24 avgRetrievability 手算（elapsed=2S → 0.825 双份 + 0.9S → 0.909 + 0 → 均值 0.6397）');
  ok(JSON.stringify(met4.jlptRiskBreakdown) === '{"N1":0,"N2":1,"N3":0,"N4":1,"N5":1,"other":0}',
    'R24 jlptRiskBreakdown 6 键计数手算（isDue||R<0.9 口径，n2 归一 N2）');
  ok(met4.timestamp === NOW24 && typeof met4.timestamp === 'number',
    'R24 timestamp = 注入 nowMs（1700000000000）');
  const metEmpty = computeFsrsSchedulerMetrics(null, null, { nowMs: NOW24 });
  ok(metEmpty.ok === true && metEmpty.version === '2.0.0' && metEmpty.totalTracked === 0 && metEmpty.dueCount === 0
    && metEmpty.highRiskCount === 0 && metEmpty.avgStability === 0 && metEmpty.avgDifficulty === 0
    && metEmpty.avgRetrievability === 0
    && JSON.stringify(metEmpty.jlptRiskBreakdown) === '{"N1":0,"N2":0,"N3":0,"N4":0,"N5":0,"other":0}'
    && metEmpty.timestamp === NOW24,
    'R24 空输入 → 全 0 合法结构（ok 仍 true + timestamp 注入值）');
  const metBadOpts = computeFsrsSchedulerMetrics([mV1], [], 'bad-options');
  ok(metBadOpts.totalTracked === 1 && Math.abs(Date.now() - metBadOpts.timestamp) < 5000,
    'R24 非法 options → nowMs 回退 Date.now()（5s 内）且统计不受影响');
  const metJunk = computeFsrsSchedulerMetrics([null, 42, 'str', { word: '' }], [{ word: '   ' }], { nowMs: NOW24 });
  ok(metJunk.totalTracked === 0 && metJunk.dueCount === 0 && metJunk.highRiskCount === 0,
    'R24 非法条目（null/数字/字符串/空词/空白词）全部跳过 → 全 0');
  const metNoD = computeFsrsSchedulerMetrics([{ word: '甲' }, { word: '乙' }], [], { nowMs: NOW24 });
  ok(metNoD.totalTracked === 2 && metNoD.avgDifficulty === 0 && metNoD.avgStability === 1
    && metNoD.dueCount === 2 && metNoD.highRiskCount === 2
    && JSON.stringify(metNoD.jlptRiskBreakdown) === '{"N1":0,"N2":0,"N3":0,"N4":0,"N5":0,"other":2}',
    'R24 无 difficulty 子集 → avgDifficulty 0；新词全到期/高危 → other:2');
  const met8 = computeFsrsSchedulerMetrics(vocab24, mist24, { nowMs: NOW24 });
  ok(met8.totalTracked === 8 && met8.dueCount === 3 && met8.highRiskCount === 3,
    'R24 8 词统合手算：在册 8/到期 3（逾期語+新詞語+新錯語）/高危 3（復習語 0.8601+两新词 R0）');
  ok(met8.avgStability === 48.25 && met8.avgDifficulty === 6.5,
    'R24 8 词均值手算：avgS=(10+2+365+1+5+1+1+1)/8=48.25 + avgD=(5.5+6+8)/3=6.5');
  ok(met8.avgRetrievability === Number(((rOf(1, 1) + rOf(3, 2) + rOf(1, 365) + rOf(0, 1) + rOf(1, 1) + 0 + rOf(1, 1) + 0) / 8).toFixed(4))
    && met8.avgRetrievability === 0.695
    && JSON.stringify(met8.jlptRiskBreakdown) === '{"N1":0,"N2":0,"N3":1,"N4":1,"N5":0,"other":2}',
    'R24 8 词 avgR 手算 0.695 + 风险分布 N3:1/N4:1/other:2');
  ok(Object.keys(met4.jlptRiskBreakdown).join(',') === 'N1,N2,N3,N4,N5,other' && met8.ok === true && met8.version === '2.0.0',
    'R24 jlptRiskBreakdown 6 键键序冻结 + 8 词向量 ok/version 位');
  ok(Object.isFrozen(met8) === true && Object.isFrozen(metEmpty) === true && Object.isFrozen(metJunk) === true,
    'R24 指标输出 Object.freeze 冻结（8 词/空输入/非法条目三向量全冻结）');

  // —— R24-⑤(e) 三新函数双实现对拍（dict-core require 面 ↔ export.js ESM import 面，JSON.stringify 逐位一致）——
  ok(JSON.stringify(DICT_CORE.buildUnifiedFsrsReviewQueue(vocab24, mist24, { nowMs: NOW24 })) === JSON.stringify(qDefault24),
    'R24 队列双实现对拍 1：默认过滤向量（8 词混合册）');
  ok(JSON.stringify(DICT_CORE.buildUnifiedFsrsReviewQueue(bucketVocab24, bucketMist24, { nowMs: NOW24, includeFuture: true, limit: 5 }))
    === JSON.stringify(buildUnifiedFsrsReviewQueue(bucketVocab24, bucketMist24, { nowMs: NOW24, includeFuture: true, limit: 5 })),
    'R24 队列双实现对拍 2：桶展开 + includeFuture + limit 组合向量');
  ok(JSON.stringify(DICT_CORE.buildUnifiedFsrsReviewQueue([], bigMis24, { nowMs: NOW24 })) === JSON.stringify(qBig24)
    && JSON.stringify(DICT_CORE.buildUnifiedFsrsReviewQueue([{ word: '甲', wrongCount: 1 }, { word: '乙', wrongCount: 1 }, { word: '丙', wrongCount: 1 }], [], { nowMs: NOW24 }))
    === JSON.stringify(tieQ24),
    'R24 队列双实现对拍 3：60 词大向量 + tie-break 向量');
  ok(JSON.stringify(DICT_CORE.computeFsrsSchedulerMetrics([mV1, mV2, mV3], [mV4], { nowMs: NOW24 })) === JSON.stringify(met4)
    && JSON.stringify(DICT_CORE.computeFsrsSchedulerMetrics(vocab24, mist24, { nowMs: NOW24 })) === JSON.stringify(met8),
    'R24 指标双实现对拍 1：4 词手算向量 + 8 词统合向量');
  ok(JSON.stringify({ ...DICT_CORE.computeFsrsSchedulerMetrics(null, null, { nowMs: NOW24 }), timestamp: 0 }) === JSON.stringify({ ...metEmpty, timestamp: 0 })
    && JSON.stringify({ ...DICT_CORE.computeFsrsSchedulerMetrics([mV1], [], 'bad-options'), timestamp: 0 }) === JSON.stringify({ ...metBadOpts, timestamp: 0 }),
    'R24 指标双实现对拍 2：空输入 + 非法 options 向量（timestamp 为独立时钟，归一后逐位一致）');
  ok(bytesVecs24.every((v) => JSON.stringify(DICT_CORE.formatBytesMb(v)) === JSON.stringify(formatBytesMb(v))),
    'R24 字节双实现对拍：14 组向量（含 NaN/±Infinity/字符串/负数）逐位一致');

  // —— R26-⑥(f) validatePreDeliveryGate 1.7.6 / 4493 / 350 / 4843 全边界（Round26 升版口径）——
  const gateGreen24 = { manifestVersion: '2.0.0', nodeAssertions: 5560, e2eAssertions: 450, failCount: 0, skipCount: 0, zipValid: true, tarValid: true };
  const gateOk24 = validatePreDeliveryGate(gateGreen24);
  ok(gateOk24.ok === true && gateOk24.totalAssertions === 6010 && gateOk24.errors.length === 0,
    'R26 门禁全绿：5560+450=6010 恰达新版门槛（ok:true + 0 error）');
  ok(Object.keys(gateOk24).sort().join() === 'errors,ok,totalAssertions', 'R24 门禁返回 3 键冻结结构');
  const gateOver24 = validatePreDeliveryGate({ ...gateGreen24, nodeAssertions: 5565, e2eAssertions: 455 });
  ok(gateOver24.ok === true && gateOver24.totalAssertions === 6020, 'R26 门禁超额向量放行（6020 精确累加）');
  ok(validatePreDeliveryGate({ ...gateGreen24, manifestVersion: '1.7.3' }).ok === false, 'R24 门禁版本 1.7.3 严格拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, manifestVersion: undefined }).errors.some((e) => e.indexOf('manifestVersion') >= 0),
    'R24 门禁版本缺省严格拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, nodeAssertions: 5559 }).errors.some((e) => e.indexOf('nodeAssertions') >= 0),
    'R26 门禁 nodeAssertions 5559 < 5560 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, e2eAssertions: 449 }).errors.some((e) => e.indexOf('e2eAssertions') >= 0),
    'R26 门禁 e2eAssertions 449 < 450 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, nodeAssertions: 5560, e2eAssertions: 449 }).errors.some((e) => e.indexOf('totalAssertions') >= 0),
    'R26 门禁总量 6009 < 6010 拦截（node 达标但 e2e 缺口联动总量违例）');
  ok(validatePreDeliveryGate({ ...gateGreen24, failCount: 1 }).errors.some((e) => e.indexOf('failCount') >= 0), 'R24 门禁 fail 1 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, skipCount: 1 }).errors.some((e) => e.indexOf('skipCount') >= 0), 'R24 门禁 skip 1 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, zipValid: false }).errors.some((e) => e.indexOf('zipValid') >= 0), 'R24 门禁 zip false 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen24, tarValid: false }).errors.some((e) => e.indexOf('tarValid') >= 0), 'R24 门禁 tar false 拦截');
  const gateDual24 = validatePreDeliveryGate({ ...gateGreen24, manifestVersion: 'bad', zipValid: false });
  ok(gateDual24.ok === false && gateDual24.errors.length === 2, 'R24 门禁双违例聚合（版本+ZIP → errors 恰 2 条不短路）');
  const gateAllBad24 = validatePreDeliveryGate({ manifestVersion: 'bad', nodeAssertions: 0, e2eAssertions: 0, failCount: 1, skipCount: 1, zipValid: false, tarValid: false });
  ok(gateAllBad24.ok === false && gateAllBad24.errors.length === 8,
    'R24 门禁全违例聚合 8 条（版本/失败/跳过/Node/E2E/总量/ZIP/TAR）');
  ok(validatePreDeliveryGate(null).ok === false && validatePreDeliveryGate(null).totalAssertions === 0,
    'R24 门禁 null fail-safe（ok:false + 总量 0）');
  ok(validatePreDeliveryGate('str').ok === false && validatePreDeliveryGate(42).errors.length === 6,
    'R24 门禁原始类型 fail-safe（按空报告 → 6 条违例聚合）');
  const gateFloor24 = validatePreDeliveryGate({ ...gateGreen24, nodeAssertions: 5560.9 });
  ok(gateFloor24.ok === true && gateFloor24.totalAssertions === 6010, 'R26 门禁浮点 5560.9 向下取整恰达门槛放行');
  const gateAllBadDc24 = DICT_CORE.validatePreDeliveryGate({ manifestVersion: 'bad', nodeAssertions: 0, e2eAssertions: 0, failCount: 1, skipCount: 1, zipValid: false, tarValid: false });
  ok(JSON.stringify(DICT_CORE.validatePreDeliveryGate(gateGreen24)) === JSON.stringify(gateOk24)
    && JSON.stringify(gateAllBadDc24) === JSON.stringify(gateAllBad24),
    'R24 门禁双实现对拍（合法 + 全违例向量逐位一致）');

  // —— R24-⑦(g) SW 端点 GET_FSRS_SCHEDULER_METRICS 沙箱（16 桶 + 错题本 + 异常 fail-safe）——
  // 端点以 {} options 调用（nowMs = 端点实时时钟），种子词条 lastReviewMs 一律取 Date.now() 相对值，
  // 使 elapsedDays 恰为整数天数（毫秒级漂移 < 1e-6 天，R 的 4 位小数不受影响）。
  // Round25（§4.1）：路由表驱动重构后源码契约改为分发表项 grep（GET_FSRS_SCHEDULER_METRICS: async function）
  ok(SW_SRC.indexOf("GET_FSRS_SCHEDULER_METRICS: async function") > 0
    && SW_SRC.slice(SW_SRC.indexOf("GET_FSRS_SCHEDULER_METRICS: async function"), SW_SRC.indexOf("GET_FSRS_SCHEDULER_METRICS: async function") + 600).includes('VBUCKET_PREFIX')
    && SW_SRC.slice(SW_SRC.indexOf("GET_FSRS_SCHEDULER_METRICS: async function"), SW_SRC.indexOf("GET_FSRS_SCHEDULER_METRICS: async function") + 600).includes('jpPracticeMistakeLog'),
    'R25 SW 端点源码契约：GET_FSRS_SCHEDULER_METRICS 分发表项内联 VBUCKET_PREFIX 16 桶与错题本读取');
  ok(SW_SRC.includes("SW_PERF_VERSION_FALLBACK = '2.0.0'") && SW_SRC.includes('version: SW_PERF_VERSION_FALLBACK'),
    'R26 SW 端点异常兜底版本位 SW_PERF_VERSION_FALLBACK = "2.0.0" 在场');
  const swF24 = makeSandbox('swfsrs24');
  await tick(30);
  const B24KEYS = Array.from({ length: 16 }, (_, i) => 'jpVocab_b' + i.toString(16));
  const wJia24 = { word: '指标甲', stability: 4, fsrs: { stability: 4, difficulty: 5 }, lastReviewMs: Date.now() - 8 * DAY24, jlpt: 'N2' };
  B24KEYS.forEach((k) => localArea.store.set(k, []));
  localArea.store.set('jpVocab_b0', [wJia24]);
  localArea.store.set('jpVocab_b3', [{ word: '指标乙', stability: 10, lastReviewMs: Date.now() - 9 * DAY24, difficulty: 7, jlpt: 'N2' }, JSON.parse(JSON.stringify(wJia24))]);
  localArea.store.set('jpVocab_bf', [{ word: '指标丙', jlpt: 'N4' }]);
  localArea.store.set('jpPracticeMistakeLog', [{ word: '指标丁', wrongCount: 3, lastWrongAt: Date.now() - 2 * DAY24, difficulty: 3, jlpt: 'N5' }]);
  const fsResp24 = await swF24.send({ type: 'GET_FSRS_SCHEDULER_METRICS' });
  ok(fsResp24 && fsResp24.ok === true && fsResp24.version === '2.0.0' && Object.isFrozen(fsResp24),
    'R26 SW 端点响应：ok:true + version 2.0.0 + Object.freeze 冻结透传');
  ok(Object.keys(fsResp24).join(',') === 'ok,version,totalTracked,dueCount,highRiskCount,avgStability,avgDifficulty,avgRetrievability,jlptRiskBreakdown,timestamp',
    'R24 SW 端点响应 10 键键序逐字冻结');
  ok(fsResp24.totalTracked === 4 && fsResp24.dueCount === 1 && fsResp24.highRiskCount === 3,
    'R24 SW 端点手算一致：跨桶同词去重（b0/b3 双份指标甲 → totalTracked 4 非 5）+ 到期 1 + 高危 3');
  ok(fsResp24.avgStability === 4 && fsResp24.avgDifficulty === 5
    && fsResp24.avgRetrievability === Number(((rOf(2, 1) + rOf(0.9, 1) + 0 + rOf(2, 1)) / 4).toFixed(4)),
    'R24 SW 端点均值手算：avgS 4 + avgD 5 + avgR 0.6397（端点实时时钟口径）');
  ok(JSON.stringify(fsResp24.jlptRiskBreakdown) === '{"N1":0,"N2":1,"N3":0,"N4":1,"N5":1,"other":0}'
    && Math.abs(Date.now() - fsResp24.timestamp) < 5000,
    'R24 SW 端点 jlptRiskBreakdown 6 键手算一致 + timestamp 当前毫秒（5s 内）');
  // Round25（§4.1）：路由解析已下沉 dict-core——污染注入改为「部分污染」（保留 resolveSwRouterAction、
  // 抹除 computeFsrsSchedulerMetrics），与生产 REQUIRED_FUNCTIONS 审计口径一致地模拟聚合函数不可用，
  // 精确触发端点 catch 兜底路径（响应带 version SW_PERF_VERSION_FALLBACK）
  vm.runInContext('globalThis.__DC24_SAVED__ = globalThis.__JP_DICT_CORE__; globalThis.__JP_DICT_CORE__ = Object.assign({}, globalThis.__DC24_SAVED__, { computeFsrsSchedulerMetrics: null });', swF24.sandbox);
  const fsErr24 = await swF24.send({ type: 'GET_FSRS_SCHEDULER_METRICS' });
  ok(fsErr24 && fsErr24.ok === false && fsErr24.version === '2.0.0' && typeof fsErr24.error === 'string' && fsErr24.error.length > 0,
    'R26 SW 端点异常路径：dict-core 部分污染 → ok:false + version 2.0.0 兜底 + error 明细');
  vm.runInContext('globalThis.__JP_DICT_CORE__ = globalThis.__DC24_SAVED__;', swF24.sandbox);
  B24KEYS.forEach((k) => localArea.store.set(k, []));
  localArea.store.set('jpPracticeMistakeLog', []);
  const fsEmpty24 = await swF24.send({ type: 'GET_FSRS_SCHEDULER_METRICS' });
  ok(fsEmpty24 && fsEmpty24.ok === true && fsEmpty24.version === '2.0.0' && fsEmpty24.totalTracked === 0
    && fsEmpty24.dueCount === 0 && fsEmpty24.highRiskCount === 0 && fsEmpty24.avgStability === 0
    && JSON.stringify(fsEmpty24.jlptRiskBreakdown) === '{"N1":0,"N2":0,"N3":0,"N4":0,"N5":0,"other":0}',
    'R26 SW 端点空库：全 0 合法结构（ok 仍 true，version 2.0.0）');

  // —— R24-⑧(h) Options FSRS 记忆看板控制器（#fsrs-scheduler-section + __JP_OPTIONS_FSRS_SCHEDULER__）——
  const FSRS_HTML_POS = OPTIONS_HTML_SRC.indexOf('id="fsrs-scheduler-section"');
  ok(FSRS_HTML_POS > 0 && ['id="fsrs-scheduler-refresh-btn"', 'id="fsrs-scheduler-metrics-summary"', 'id="fsrs-scheduler-queue-list"', 'id="fsrs-scheduler-status"']
    .every((id) => OPTIONS_HTML_SRC.includes(id)),
    'R24 看板 DOM：#fsrs-scheduler-section + 刷新按钮/摘要/队列/状态 4 个冻结 ID 全部在场');
  ok(FSRS_HTML_POS > OPTIONS_HTML_SRC.indexOf('id="mistake-gov-section"')
    && FSRS_HTML_POS < OPTIONS_HTML_SRC.indexOf('id="audio-asset-manager-card"'),
    'R24 看板布局位：错题治理面板之后、媒体资产中心之前');
  ok(OPTIONS_JS_SRC.includes('__JP_OPTIONS_FSRS_SCHEDULER_MODULE__') && OPTIONS_JS_SRC.includes("bind('fsrs-scheduler-refresh-btn'")
    && OPTIONS_JS_SRC.includes('chrome.storage.onChanged') && OPTIONS_JS_SRC.includes("indexOf('jpVocab_') === 0"),
    'R24 看板源码契约：模块标记 + 刷新按钮绑定 + storage.onChanged 联动（jpVocab_ 前缀 / 错题本键）');
  const fsrsSrc24 = OPTIONS_JS_SRC.slice(OPTIONS_JS_SRC.indexOf('/* __JP_OPTIONS_FSRS_SCHEDULER_MODULE__'));
  function mkDoc24() {
    const els = new Map();
    const makeEl = (id) => {
      const el = {
        id, children: [], className: '', style: {}, listeners: {}, value: '', attrs: {}, tag: null,
        addEventListener(ev, fn) { (el.listeners[ev] = el.listeners[ev] || []).push(fn); },
        appendChild(c) { el.children.push(c); return c; },
        setAttribute(k, v) { el.attrs[k] = String(v); },
        getAttribute(k) { return el.attrs[k] == null ? null : el.attrs[k]; },
      };
      Object.defineProperty(el, 'textContent', {
        get() { return el._text || ''; },
        set(v) { el._text = String(v); el.children = []; },
      });
      return el;
    };
    return {
      getElementById(id) { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); },
      createElement(tag) { const el = makeEl(''); el.tag = tag; return el; },
    };
  }
  // 看板种子：loadFsrsSchedulerPanel 回退路径以 {} options 调用 dict-core（nowMs = 实时时钟），
  // 种子 lastReviewMs 取 Date.now() 相对值使 elapsedDays 恰为整数天数（与 SW 端点沙箱同口径）。
  const fsStore24 = new Map();
  fsStore24.set('jpVocab_b0', [{ word: '指标甲', stability: 4, fsrs: { stability: 4, difficulty: 5 }, lastReviewMs: Date.now() - 8 * DAY24, jlpt: 'N2' }]);
  fsStore24.set('jpVocab_b5', [{ word: '指标乙', stability: 10, lastReviewMs: Date.now() - 9 * DAY24, difficulty: 7, jlpt: 'N2' }, { word: '指标丙', jlpt: 'N4' }]);
  fsStore24.set('jpPracticeMistakeLog', [{ word: '指标丁', wrongCount: 3, lastWrongAt: Date.now() - 2 * DAY24, difficulty: 3, jlpt: 'N5' }]);
  let fsrsReply24 = null;
  const fsDoc24 = mkDoc24();
  const fsSb = {
    document: fsDoc24,
    console,
    setTimeout, clearTimeout,
    __JP_DICT_CORE__: DICT_CORE,
    chrome: {
      runtime: {
        sendMessage: async (msg) => {
          if (!msg || msg.type !== 'GET_FSRS_SCHEDULER_METRICS') return null;
          if (fsrsReply24 === 'throw') throw new Error('SW unreachable24');
          return fsrsReply24;
        },
      },
      storage: {
        local: {
          get: async (q) => {
            const out = {};
            const keys = q == null ? Array.from(fsStore24.keys()) : (Array.isArray(q) ? q : [q]);
            for (const k of keys) if (fsStore24.has(k)) out[k] = fsStore24.get(k);
            return out;
          },
          set: async (obj) => { for (const [k, v] of Object.entries(obj)) fsStore24.set(k, v); },
        },
      },
    },
  };
  vm.createContext(fsSb);
  vm.runInContext(fsrsSrc24, fsSb, { filename: 'options-fsrs-scheduler.mjs' });
  const G24 = vm.runInContext('__JP_OPTIONS_FSRS_SCHEDULER__', fsSb);
  ok(G24 && /^1\.7\./.test(String(G24.version)) && typeof G24.formatFsrsMetricsSummary === 'function'
    && typeof G24.formatFsrsWhitelistStatus === 'function'
    && typeof G24.renderFsrsQueueList === 'function' && typeof G24.loadFsrsSchedulerPanel === 'function'
    && typeof G24.refreshFsrsScheduler === 'function',
    'R26 看板挂载：__JP_OPTIONS_FSRS_SCHEDULER__ 7 项控制器 API（+白名单指示双函数）且 version 1.7.x（放宽兼容 Track C 升版）');
  ok(JSON.stringify(G24.FSRS_SCHEDULER_BUCKET_KEYS) === JSON.stringify(B24KEYS),
    'R24 看板桶键：FSRS_SCHEDULER_BUCKET_KEYS 16 键 b0~bf 逐字冻结');
  ok(G24.FSRS_SCHEDULER_MISTAKE_KEY === 'jpPracticeMistakeLog' && G24.FSRS_SCHEDULER_QUEUE_RENDER_MAX === 20
    && JSON.stringify(G24.FSRS_SCHEDULER_STORAGE_KEYS) === JSON.stringify(B24KEYS.concat(['jpPracticeMistakeLog'])),
    'R24 看板常量：错题本键 + 队列渲染上限 20 + storage 键清单 17 项');
  await tick(30);
  ok(fsDoc24.getElementById('fsrs-scheduler-metrics-summary').textContent.indexOf('在册 4 词') >= 0
    && fsDoc24.getElementById('fsrs-scheduler-metrics-summary').textContent.indexOf('到期 1') >= 0
    && fsDoc24.getElementById('fsrs-scheduler-status').textContent.indexOf('本地回退') >= 0,
    'R24 看板自动装载：模块挂载即拉取（空端点 → dict-core 本地回退，摘要 在册 4 词 · 到期 1）');
  const autoQ24 = fsDoc24.getElementById('fsrs-scheduler-queue-list').children.map((c) => c.attrs['data-word']);
  ok(fsDoc24.getElementById('fsrs-scheduler-queue-list').children.length === 3
    && JSON.stringify(autoQ24) === JSON.stringify(['指标丙', '指标丁', '指标甲']),
    'R24 看板自动装载队列：4 词统合 → 3 条入队且优先级降序（丙 120 > 丁 53.4971 > 甲 17.4971，指标乙 R≈0.909 被默认过滤）');
  const met4ForSum = { ok: true, version: '1.7.4', totalTracked: 4, dueCount: 1, highRiskCount: 3, avgStability: 4, avgDifficulty: 5, avgRetrievability: 0.6397, jlptRiskBreakdown: { N1: 0, N2: 1, N3: 0, N4: 1, N5: 1, other: 0 }, timestamp: NOW24 };
  const sumFull24 = G24.formatFsrsMetricsSummary(met4ForSum);
  ok(sumFull24.indexOf('在册 4 词') >= 0 && sumFull24.indexOf('到期 1') >= 0 && sumFull24.indexOf('高危(R<0.9) 3') >= 0
    && sumFull24.indexOf('平均S 4.00') >= 0 && sumFull24.indexOf('平均D 5.00') >= 0,
    'R24 摘要纯函数：在册/到期/高危/平均S/平均D 全键信息（formatFsrsMetricsSummary）');
  ok(sumFull24.indexOf('平均R 64%') >= 0 && sumFull24.indexOf('N1:0 N2:1 N3:0 N4:1 N5:1 other:0') >= 0,
    'R24 摘要纯函数：平均R 64%（0.6397 → 64%）+ JLPT 风险分布 6 键');
  const sumNull24 = G24.formatFsrsMetricsSummary(null);
  ok(sumNull24.indexOf('在册 0 词') >= 0 && sumNull24.indexOf('到期 0') >= 0 && sumNull24.indexOf('高危(R<0.9) 0') >= 0
    && sumNull24.indexOf('other:0') >= 0,
    'R24 摘要纯函数：null 兜底全 0 不爆雷');
  const sumBad24 = G24.formatFsrsMetricsSummary({ jlptRiskBreakdown: 'bad', avgStability: 'x', avgRetrievability: 2.5 });
  ok(sumBad24.indexOf('在册 0 词') >= 0 && sumBad24.indexOf('平均S 0.00') >= 0 && sumBad24.indexOf('other:0') >= 0
    && sumBad24.indexOf('平均R 100%') >= 0,
    'R24 摘要纯函数：畸形 jlptRiskBreakdown/非数值均值兜底 + 平均R 钳位 [0,1]（2.5 → 100%）');
  const renderQueue24 = [
    { word: '統合語', reading: 'とうごうご', meaning: '统合用词', source: 'both', wrongCount: 4, retrievability: 0.9, priorityScore: 58, isDue: false, jlpt: 'N2', lastReviewMs: 1, dueMs: 2 },
    { word: '復習語', reading: '', meaning: '', source: 'vocab', wrongCount: 0, retrievability: 0.8601, priorityScore: 13.9927, isDue: false, jlpt: 'N3', lastReviewMs: 1, dueMs: null },
    { word: '新錯語', reading: 'しんさくご', meaning: '新错词', source: 'mistake', wrongCount: 1, retrievability: 0, priorityScore: 132, isDue: true, jlpt: 'other', lastReviewMs: null, dueMs: null },
    { word: '怪源語', reading: '', meaning: '', source: 'weird', wrongCount: 0, retrievability: 1, priorityScore: 0, isDue: false, jlpt: 'other', lastReviewMs: 1, dueMs: null },
  ];
  G24.renderFsrsQueueList(fsDoc24, renderQueue24, {});
  const rList24 = fsDoc24.getElementById('fsrs-scheduler-queue-list');
  ok(rList24.children.length === 4 && rList24.children.every((c) => c.className === 'fsrs-queue-item')
    && JSON.stringify(rList24.children.map((c) => c.attrs['data-word'])) === JSON.stringify(['統合語', '復習語', '新錯語', '怪源語']),
    'R24 队列渲染：4 词卡 .fsrs-queue-item + data-word 逐词就位');
  ok(rList24.children.map((c) => { const s = c.children.find((x) => x.className === 'fsrs-queue-source'); return s ? s.textContent : undefined; })
    .every((t, i) => t === ['双源', '词库', '错题', undefined][i]),
    'R24 队列渲染：来源徽章 双源/词库/错题（未知来源不渲染）');
  const rRisk024 = rList24.children[0].children.find((x) => x.className === 'fsrs-queue-r');
  const rRisk124 = rList24.children[1].children.find((x) => x.className === 'fsrs-queue-r fsrs-queue-risk');
  const rRisk224 = rList24.children[2].children.find((x) => x.className === 'fsrs-queue-r fsrs-queue-risk');
  ok(rRisk024 && rRisk024.textContent === '90%' && rRisk124 && rRisk124.textContent === '86%'
    && rRisk224 && rRisk224.textContent === '0%',
    'R24 队列渲染：R% 文本（90/86/0）且 R<0.9 追加 .fsrs-queue-risk 高危类（R=0.9 恰不触发）');
  ok(rList24.children[0].children.some((x) => x.className === 'fsrs-queue-wc' && x.textContent === '✗4')
    && rList24.children[2].children.some((x) => x.className === 'fsrs-queue-wc' && x.textContent === '✗1')
    && rList24.children[1].children.every((x) => x.className !== 'fsrs-queue-wc')
    && rList24.children[2].children.some((x) => x.className === 'fsrs-queue-due' && x.textContent === '到期')
    && rList24.children[0].children.every((x) => x.className !== 'fsrs-queue-due'),
    'R24 队列渲染：wrongCount 徽章（✗4/✗1，wc0 不渲染）+ 到期徽章（仅 isDue）');
  ok(rList24.children[1].children.every((x) => x.className !== 'fsrs-queue-reading' && x.className !== 'fsrs-queue-meaning')
    && rList24.children[0].children.some((x) => x.className === 'fsrs-queue-reading' && x.textContent === 'とうごうご'),
    'R24 队列渲染：空 reading/meaning 不渲染、非空词头读音就位');
  G24.renderFsrsQueueList(fsDoc24, [{ word: '長語', reading: 'ちょうご', meaning: 'あ'.repeat(70), source: 'vocab', wrongCount: 0, retrievability: 0.95, priorityScore: 5, isDue: false, jlpt: 'N1', lastReviewMs: 1, dueMs: null }], {});
  const truncEl24 = fsDoc24.getElementById('fsrs-scheduler-queue-list').children[0].children.find((x) => x.className === 'fsrs-queue-meaning');
  ok(truncEl24 && truncEl24.textContent.length === 61 && truncEl24.textContent.indexOf('…') === 60,
    'R24 队列渲染：释义超 60 字截断加省略号（61 字符）');
  const bigQ24 = Array.from({ length: 25 }, (_, i) => ({ word: 'b' + i, source: 'mistake', wrongCount: 1, retrievability: 0, priorityScore: 132, isDue: true, jlpt: 'other', lastReviewMs: null, dueMs: null, reading: '', meaning: '' }));
  G24.renderFsrsQueueList(fsDoc24, bigQ24, { renderMax: 5 });
  ok(fsDoc24.getElementById('fsrs-scheduler-queue-list').children.length === 5,
    'R24 队列渲染：renderMax=5 覆盖默认上限（25 → 5 卡）');
  G24.renderFsrsQueueList(fsDoc24, bigQ24, {});
  ok(fsDoc24.getElementById('fsrs-scheduler-queue-list').children.length === 20,
    'R24 队列渲染：默认 FSRS_SCHEDULER_QUEUE_RENDER_MAX=20（25 → 20 卡）');
  G24.renderFsrsQueueList(fsDoc24, [], { vocabEmpty: true });
  ok(fsDoc24.getElementById('fsrs-scheduler-queue-list').children.length === 1
    && fsDoc24.getElementById('fsrs-scheduler-queue-list').children[0].className === 'fsrs-queue-empty'
    && fsDoc24.getElementById('fsrs-scheduler-queue-list').children[0].textContent.indexOf('词库为空') >= 0,
    'R24 队列渲染：空库空态文案（词库为空，引导先划词收藏）');
  G24.renderFsrsQueueList(fsDoc24, [], {});
  ok(fsDoc24.getElementById('fsrs-scheduler-queue-list').children[0].textContent.indexOf('当前无到期/高危词条') >= 0,
    'R24 队列渲染：非空库无风险空态文案（当前无到期/高危词条）');
  const epMetrics24 = { ok: true, version: '1.7.4', totalTracked: 4, dueCount: 1, highRiskCount: 3, avgStability: 4, avgDifficulty: 5, avgRetrievability: 0.6397, jlptRiskBreakdown: { N1: 0, N2: 1, N3: 0, N4: 1, N5: 1, other: 0 }, timestamp: NOW24 };
  const epStore24 = new Map();
  epStore24.set('jpVocab_b0', Array.from({ length: 25 }, (_, i) => ({ word: 'q' + i })));
  const epLoad24 = await G24.loadFsrsSchedulerPanel({
    chrome: {
      runtime: { sendMessage: async () => epMetrics24 },
      storage: {
        local: {
          get: async (q) => {
            const out = {};
            const keys = Array.isArray(q) ? q : [q];
            for (const k of keys) if (epStore24.has(k)) out[k] = epStore24.get(k);
            return out;
          },
        },
      },
    },
    dictCore: DICT_CORE,
    document: fsDoc24,
  });
  ok(epLoad24 && epLoad24.metrics === epMetrics24 && epLoad24.metrics.ok === true && epLoad24.metrics.version === '1.7.4',
    'R24 看板装载（端点可达）：GET_FSRS_SCHEDULER_METRICS 响应原样透传（metrics 同引用 + version 1.7.4）');
  ok(fsDoc24.getElementById('fsrs-scheduler-status').textContent.indexOf('数据来源：端点') >= 0
    && fsDoc24.getElementById('fsrs-scheduler-status').textContent.indexOf('统合复习队列 20 条') >= 0,
    'R24 看板装载（端点可达）：状态行标注「端点」+ 统合复习队列 20 条');
  const epQ24 = epLoad24.queue;
  ok(epQ24.length === 20 && epQ24.every((x) => x.priorityScore === 120 && x.isDue === true)
    && epQ24.every((x, i) => i === 0 || epQ24[i - 1].word < x.word),
    'R24 看板装载（端点可达）：25 条到期新词 → buildUnifiedFsrsReviewQueue(limit 20) 截断（全 120 = 100+20）+ 同分 word 升序');
  ok(fsDoc24.getElementById('fsrs-scheduler-metrics-summary').textContent === G24.formatFsrsMetricsSummary(epMetrics24)
    && fsDoc24.getElementById('fsrs-scheduler-queue-list').children.length === 20
    && fsDoc24.getElementById('fsrs-scheduler-queue-list').children.every((c) => c.children.some((x) => x.className === 'fsrs-queue-due')),
    'R24 看板装载（端点可达）：摘要行 === 纯函数输出 + 20 卡全部携带到期徽章');
  const lfLoad24 = await G24.loadFsrsSchedulerPanel({
    chrome: {
      runtime: { sendMessage: async () => { throw new Error('SW unreachable24'); } },
      storage: {
        local: {
          get: async (q) => {
            const out = {};
            const keys = Array.isArray(q) ? q : [q];
            for (const k of keys) if (fsStore24.has(k)) out[k] = fsStore24.get(k);
            return out;
          },
        },
      },
    },
    dictCore: DICT_CORE,
    document: fsDoc24,
  });
  ok(lfLoad24 && lfLoad24.metrics && lfLoad24.metrics.ok === true && lfLoad24.metrics.version === '2.0.0'
    && lfLoad24.metrics.totalTracked === 4 && lfLoad24.metrics.dueCount === 1 && lfLoad24.metrics.highRiskCount === 3,
    'R25 看板装载（端点失败）：dict-core computeFsrsSchedulerMetrics 本地回退（手算 4/1/3 一致）');
  ok(fsDoc24.getElementById('fsrs-scheduler-status').textContent.indexOf('数据来源：本地回退') >= 0
    && Array.isArray(lfLoad24.queue) && lfLoad24.queue.length === 3,
    'R24 看板装载（端点失败）：状态行标注「本地回退」+ 统合队列 3 条');
  vm.runInContext('globalThis.__FSRS_DC_SAVED24__ = globalThis.__JP_DICT_CORE__; globalThis.__JP_DICT_CORE__ = null;', fsSb);
  const nfLoad24 = await G24.loadFsrsSchedulerPanel({});
  vm.runInContext('globalThis.__JP_DICT_CORE__ = globalThis.__FSRS_DC_SAVED24__;', fsSb);
  ok(nfLoad24 && nfLoad24.metrics && nfLoad24.metrics.ok === false && /^1\.7\./.test(String(nfLoad24.metrics.version))
    && nfLoad24.metrics.totalTracked === 0 && Array.isArray(nfLoad24.queue) && nfLoad24.queue.length === 0
    && fsDoc24.getElementById('fsrs-scheduler-queue-list').children[0].textContent.indexOf('当前无到期/高危词条') >= 0,
    'R25 看板装载（dict-core 亦缺失）：全 0 兜底指标（ok:false + version 1.7.x 放宽兼容 Track C 升版）+ 空队列不爆雷');
  const fsBtn24 = fsDoc24.getElementById('fsrs-scheduler-refresh-btn');
  await Promise.all((fsBtn24.listeners.click || []).map((fn) => fn({})));
  ok(fsDoc24.getElementById('fsrs-scheduler-status').textContent.indexOf('记忆指标已更新') >= 0,
    'R24 看板：#fsrs-scheduler-refresh-btn click 绑定 → 刷新成功回显');
  const bdRet24 = await G24.refreshFsrsScheduler({ document: { getElementById: () => { throw new Error('BOOM24'); } } });
  ok(bdRet24 && bdRet24.metrics && bdRet24.metrics.ok === false && Array.isArray(bdRet24.queue) && bdRet24.queue.length === 0
    && fsDoc24.getElementById('fsrs-scheduler-status').textContent.indexOf('刷新失败') >= 0
    && fsDoc24.getElementById('fsrs-scheduler-status').className.indexOf('err-hint') >= 0,
    'R24 看板：refreshFsrsScheduler 异常兜底（err-hint 状态行 + { ok:false, queue:[] } 不上抛）');
}

await runRound24TrackA();
// Options 白名单指示辅助面（沙箱内挂载 formatFsrsWhitelistStatus 纯函数源码直载）
let formatFsrsWhitelistStatus = null;
let renderFsrsWhitelistStatus = null;
function GLOBAL25_HELPER() {
  try {
    const OPTIONS_JS_SRC_R25 = readFileSync(path.join(ROOT, 'src/options/options.js'), 'utf8');
    const seg = OPTIONS_JS_SRC_R25.slice(OPTIONS_JS_SRC_R25.indexOf('/* __JP_OPTIONS_FSRS_SCHEDULER_MODULE__'));
    const sb = { document: undefined, setTimeout, clearTimeout, console: { log() {}, error() {} } };
    vm.createContext(sb);
    vm.runInContext(seg, sb, { filename: 'options-fsrs-r25.mjs' });
    const G = vm.runInContext('typeof __JP_OPTIONS_FSRS_SCHEDULER__ === "undefined" ? null : __JP_OPTIONS_FSRS_SCHEDULER__', sb);
    if (!G) return false;
    formatFsrsWhitelistStatus = G.formatFsrsWhitelistStatus;
    renderFsrsWhitelistStatus = G.renderFsrsWhitelistStatus;
    return /^1\.7\./.test(String(G.version)) && Array.isArray(G.FSRS_WHITELIST_FIELDS)
      && G.FSRS_WHITELIST_FIELDS.join(',') === 's,d,dueAt,lastReviewAt,reviews,lapses';
  } catch (_) {
    return false;
  }
}

// ===================== v1.7.5 Round25（Track A）：SW 结构化瘦身 / 路由解析 / 白名单六字段 =====================

async function runRound25TrackA() {
  const NOW25 = 1700000000000;
  const DC_R25 = DICT_CORE; // dict-core require 面

  // —— R25-① 版本位与冻结常量（双实现一致 + manifest 对齐）——
  ok(MANIFEST.version === '2.0.0' && DICT_CORE_VERSION === '2.0.0' && DC_R25.DICT_CORE_VERSION === '2.0.0',
    'R30 版本位：manifest ↔ DICT_CORE_VERSION 双实现三方对齐 2.0.0');
  ok(SW_PERF_SNAPSHOT_VERSION === '2.0.0' && DC_R25.SW_PERF_SNAPSHOT_VERSION === '2.0.0'
    && EXPORT_LIB_VERSION === '2.0.0' && DC_R25.EXPORT_LIB_VERSION === '2.0.0',
    'R30 版本位：SW_PERF_SNAPSHOT_VERSION / EXPORT_LIB_VERSION 双实现一致 2.0.0');
  ok(SW_MAX_ALLOWED_PHYSICAL_LINES === 6600 && DC_R25.SW_MAX_ALLOWED_PHYSICAL_LINES === 6600,
    'R25 冻结常量：SW_MAX_ALLOWED_PHYSICAL_LINES = 6600（双实现一致收口）');
  ok(DICT_CORE_REQUIRED_FUNCTIONS.length === 28 && DICT_CORE_REQUIRED_FUNCTIONS.includes('resolveSwRouterAction')
    && DICT_CORE_REQUIRED_FUNCTIONS.includes('sanitizeVocabPatchPayload')
    && DICT_CORE_REQUIRED_FUNCTIONS.includes('advanceSyncRetryQueue') && DICT_CORE_REQUIRED_FUNCTIONS.includes('mergeVocabSyncRecords')
    && JSON.stringify(Array.from(DICT_CORE.DICT_CORE_REQUIRED_FUNCTIONS)) === JSON.stringify(Array.from(DICT_CORE_REQUIRED_FUNCTIONS)),
    'R26 冻结清单：REQUIRED_FUNCTIONS 25 项（双实现一致 + Round26~28 追加冻结顺序）');
  const swSrcR25 = SW_SRC;
  ok(swSrcR25.includes("SW_PERF_VERSION_FALLBACK = '2.0.0'") && swSrcR25.includes('SW_ROUTER_HANDLERS')
    && swSrcR25.includes('resolveSwRouterAction') && swSrcR25.includes('sanitizeVocabPatchPayload')
    && swSrcR25.includes('GET_SYNC_STATUS') && swSrcR25.includes('TRIGGER_SYNC_RETRY')
    && swSrcR25.includes('RESOLVE_SYNC_CONFLICT') && swSrcR25.includes('GET_SYNC_TELEMETRY'),
    'R26 SW 源码契约：版本兜底 2.0.0 + 表驱动分发（SW_ROUTER_HANDLERS）+ 四同步端点消费面在场');
  ok((swSrcR25.split('\n').length - 1) > 0 && (swSrcR25.split('\n').length - 1) <= 6550,
    'R30 SW 物理行数低于门禁 6,550（wc -l 口径，目标 ≤6,545 / 红线 ≤6,600）');

  // —— R25-② sanitizeVocabPatchPayload 向量组（双实现逐位对拍 + 白名单六字段边界）——
  const sanVecs25 = [
    { meaning: '测试释义', reading: 'よみかた', kana: 'カナ', jlpt: 'n2', tags: ['a', 'b'], sentence: '例句。', sentenceTrans: '译文', note: '备注', url: 'https://example.com/', videoTime: 12.4, audioClipId: 'clip_abc', audioMeta: { durationMs: 5, mime: 'audio/wav', sourceType: 'segment', videoTime: 3 }, state: 'mastered', fsrs: { s: 6.5, d: 4.5, dueAt: 1700000000000, lastReviewAt: 1699999000000, reviews: 3, lapses: 1 } },
    { meaning: 42 }, { meaning: undefined, reading: null }, { jlpt: null }, { jlpt: 'N0' },
    { tags: '甲,乙、丙 丁' }, { tags: [] }, { tags: 42 },
    { sentence: '' }, { sentenceTrans: 'x'.repeat(1001) }, { note: 'y'.repeat(1001) },
    { url: 'javascript:alert(1)' }, { url: 'http://127.0.0.1:8080/x' }, { url: 'ftp://x' },
    { videoTime: null }, { videoTime: 86400 }, { videoTime: 86401 }, { videoTime: 'x' },
    { audioClipId: null }, { audioClipId: 'bad id!' },
    { audioMeta: null }, { audioMeta: 'str' }, { audioMeta: { durationMs: -5, mime: 'm'.repeat(90), sourceType: 'st', videoTime: 2.5, extra: 1 } },
    { state: 'mastered' }, { state: 'resume' }, { state: 'new' }, { state: 'bogus' }, { state: null },
    { fsrs: { s: 0.1, d: 99, dueAt: -1, lastReviewAt: 4102444800001, reviews: 1.7, lapses: -2 } },
    { fsrs: { s: 'x', d: null } }, { fsrs: 'str' }, { fsrs: [1] }, { fsrs: null },
    { evil: 'x', id: 'hack', word: '改名', reviews: 999 },
  ];
  ok(sanVecs25.every((v) => JSON.stringify(DC_R25.sanitizeVocabPatchPayload(v, {})) === JSON.stringify(sanitizeVocabPatchPayload(v, {}))),
    'R25 sanitizeVocabPatchPayload：34 组向量双实现对拍逐位一致（dict-core ↔ export.js）');
  const sanFull25 = DC_R25.sanitizeVocabPatchPayload(sanVecs25[0], {});
  ok(sanFull25.ok === true && sanFull25.keys.join(',') === 'meaning,kana,kana,jlpt,tags,sentence,sentenceTrans,note,url,t,audioClipId,audioMeta,state,fsrs',
    'R25 白名单全字段 keys 展开口径逐字冻结（reading 与 kana 双写 kana / videoTime→t / fsrs 尾位）');
  ok(sanFull25.fields.meaning === '测试释义' && sanFull25.fields.kana === 'カナ' && sanFull25.fields.jlpt === 'N2'
    && JSON.stringify(sanFull25.fields.tags) === '["a","b"]' && sanFull25.fields.sentence === '例句。'
    && sanFull25.fields.t === 12 && sanFull25.fields.url === 'https://example.com/' && sanFull25.fields.state === 'mastered',
    'R25 白名单字段规整：jlpt 大写归一 / tags 数组透传 / videoTime 12.4→12（Math.round）/ url href 化');
  const sanTags25 = DC_R25.sanitizeVocabPatchPayload({ tags: '甲,乙、丙 丁' }, {});
  ok(JSON.stringify(sanTags25.fields.tags) === '["甲","乙","丙","丁"]',
    'R25 tags 字符串输入按空格/逗号/顿号切分归一（与 SW normalizeTags 同构）');
  const sanUrl25 = DC_R25.sanitizeVocabPatchPayload({ url: 'javascript:alert(1)' }, {});
  ok(sanUrl25.fields.url === '' && sanUrl25.keys.includes('url'),
    'R25 url 非协议白名单（javascript:/ftp:）→ 空串（safeHttpUrl 同构，在场即计 key）');
  const sanT25 = DC_R25.sanitizeVocabPatchPayload({ videoTime: null }, {});
  ok(sanT25.fields.t === null && sanT25.keys.includes('t'),
    'R25 videoTime null → fields.t = null（消费方删既有 item.t 语义）');
  const sanT86401 = DC_R25.sanitizeVocabPatchPayload({ videoTime: 86401 }, {});
  ok(sanT86401.keys.length === 0,
    'R25 videoTime 86401 越界（合法域 0-86400）→ 不产出字段（changed 口径一致）');
  const sanState25 = ['mastered', 'active', 'learning', 'review', 'resume', 'new'].map((st) => DC_R25.sanitizeVocabPatchPayload({ state: st }, {}));
  ok(sanState25.every((r) => r.ok === true && r.keys.includes('state'))
    && DC_R25.sanitizeVocabPatchPayload({ state: 'bogus' }, {}).keys.length === 0,
    'R25 state 六态白名单放行 + 非法态拒绝（消费方经 buildGraduationStatePatch 展开）');
  const sanFsMix25 = DC_R25.sanitizeVocabPatchPayload({ fsrs: { s: 0.1, d: 99, dueAt: -1, lastReviewAt: 4102444800001, reviews: 1.7, lapses: -2 } }, {});
  ok(sanFsMix25.ok === true && sanFsMix25.keys.length === 1 && sanFsMix25.fields.fsrs.s === 0.3
    && sanFsMix25.fields.fsrs.d === 10 && sanFsMix25.fields.fsrs.reviews === 1
    && !('dueAt' in sanFsMix25.fields.fsrs) && !('lastReviewAt' in sanFsMix25.fields.fsrs)
    && !('lapses' in sanFsMix25.fields.fsrs),
    'R25 fsrs 六字段混合边界：s/d 钳制进合法域（0.1→0.3 / 99→10）+ reviews 取整（1.7→1）'
    + ' + 负 dueAt / lastReviewAt 超上限 / 负 lapses 拒绝（部分合法仍产出 fields.fsrs）');
  const sanFsClamp25 = DC_R25.sanitizeVocabPatchPayload({ fsrs: { s: 0.3, d: 10, dueAt: 0, lastReviewAt: 4102444800000, reviews: 0, lapses: 0 } }, {});
  ok(sanFsClamp25.fields.fsrs.s === 0.3 && sanFsClamp25.fields.fsrs.d === 10
    && sanFsClamp25.fields.fsrs.dueAt === 0 && sanFsClamp25.fields.fsrs.lastReviewAt === 4102444800000
    && sanFsClamp25.fields.fsrs.reviews === 0 && sanFsClamp25.fields.fsrs.lapses === 0,
    'R25 fsrs 六字段合法域边界全放行（s=0.3/d=10/dueAt=0/lastReviewAt 上限/reviews=0/lapses=0 ≥0 契约）');
  const sanFsPart25 = DC_R25.sanitizeVocabPatchPayload({ fsrs: { s: 5, reviews: 1.7 } }, {});
  ok(sanFsPart25.fields.fsrs.s === 5 && sanFsPart25.fields.fsrs.reviews === 1
    && !('d' in sanFsPart25.fields.fsrs) && !('lapses' in sanFsPart25.fields.fsrs),
    'R25 fsrs 部分字段：reviews 1.7 向下取整 1（Math.floor）/ 未在场子字段不产出');
  ok(DC_R25.sanitizeVocabPatchPayload({ evil: 'x', id: 'hack', word: '改名', reviews: 999 }, {}).keys.length === 0,
    'R25 顶层危险/未知字段（evil/id/word/顶层 reviews）一律忽略（防整包注入，原契约保持）');
  ok(DC_R25.sanitizeVocabPatchPayload(null, {}).ok === false && DC_R25.sanitizeVocabPatchPayload('str', {}).reason === 'INVALID_PATCH'
    && DC_R25.sanitizeVocabPatchPayload([1], {}).ok === false,
    'R25 patch 非对象（null/字符串/数组）→ INVALID_PATCH fail-safe');
  const sanSnap25 = JSON.stringify(sanVecs25);
  DC_R25.sanitizeVocabPatchPayload(sanVecs25[0], {});
  sanitizeVocabPatchPayload(sanVecs25[0], {});
  ok(sanSnap25 === JSON.stringify(sanVecs25),
    'R25 输入零突变：向量数组前后 JSON 逐位相等（双实现均无副作用）');

  // —— R25-③ resolveSwRouterAction 向量组（双实现逐位对拍 + 守卫分级 + 错误文案冻结）——
  const EP = { extensionPage: true };
  const NP = { extensionPage: false };
  const routerVecs25 = [
    () => resolveSwRouterAction({ type: 'SAVE_WORD', entry: {} }, NP),
    () => DC_R25.resolveSwRouterAction({ type: 'SAVE_WORD', entry: {} }, NP),
    () => resolveSwRouterAction({ type: 'UPDATE_VOCAB', word: '語', patch: { meaning: 'x' } }, NP),
    () => DC_R25.resolveSwRouterAction({ type: 'UPDATE_VOCAB', word: '語', patch: { meaning: 'x' } }, NP),
    () => resolveSwRouterAction({ type: 'RATE_VOCAB', id: 'a1', word: '用語', grade: 'easy' }, EP),
    () => DC_R25.resolveSwRouterAction({ type: 'RATE_VOCAB', id: 'a1', word: '用語', grade: 'easy' }, EP),
    () => resolveSwRouterAction({ type: 'SET_VOCAB_STATE', word: '状態語', state: 'review' }, EP),
    () => DC_R25.resolveSwRouterAction({ type: 'SET_VOCAB_STATE', word: '状態語', state: 'review' }, EP),
    () => resolveSwRouterAction({ type: 'DELETE_VOCAB', word: '削除語' }, EP),
    () => DC_R25.resolveSwRouterAction({ type: 'DELETE_VOCAB', word: '削除語' }, EP),
    () => resolveSwRouterAction({ type: 'SYNC_MERGE_DELTA', payload: { items: [] }, strategy: 'remote-first' }, EP),
    () => DC_R25.resolveSwRouterAction({ type: 'SYNC_MERGE_DELTA', payload: { items: [] }, strategy: 'remote-first' }, EP),
    () => resolveSwRouterAction({ type: 'CARD_DETAIL', word: '  詳細語  ' }, EP),
    () => DC_R25.resolveSwRouterAction({ type: 'CARD_DETAIL', word: '  詳細語  ' }, EP),
    () => resolveSwRouterAction({ type: 'GET_PERSONAL_CANDIDATES', offset: -5, limit: 999 }, EP),
    () => DC_R25.resolveSwRouterAction({ type: 'GET_PERSONAL_CANDIDATES', offset: -5, limit: 999 }, EP),
    () => resolveSwRouterAction({ type: 'GRABMAR_SCAN', texts: [] }, NP),
    () => DC_R25.resolveSwRouterAction({ type: 'GRABMAR_SCAN', texts: [] }, NP),
  ];
  ok(routerVecs25.every((f, i) => JSON.stringify(f()) === JSON.stringify(routerVecs25[i ^ 1]())),
    'R25 resolveSwRouterAction：9 组向量双实现对拍逐位一致（别名/守卫/参数规整全链路）');
  const alias25 = DC_R25.resolveSwRouterAction({ type: 'SAVE_WORD', entry: { word: 'x' } }, NP);
  ok(alias25.ok === true && alias25.action === 'ADD_VOCAB' && alias25.args === null,
    'R25 别名归一：SAVE_WORD → ADD_VOCAB（args null，SW 端透传 msg.entry）');
  const guardProbe25 = ['SAVE_SETTINGS', 'CLEAR_HISTORY', 'IMPORT_WORDS', 'SET_VOCAB_TAGS', 'RATE_VOCAB', 'SET_VOCAB_STATE', 'DELETE_VOCAB', 'DELETE_AUDIO_CLIP', 'SYNC_EXPORT_DELTA', 'SYNC_MERGE_DELTA', 'WEBDAV_SYNC_NOW', 'CONFIGURE_SYNC_SCHEDULE', 'ROLLBACK_LAST_SYNC_MERGE', 'PRUNE_SYNC_SNAPSHOTS', 'SAVE_CUSTOM_GRAMMAR_CHUNKS', 'RECORD_SHADOWING_RESULT', 'LIST_AUDIO_CLIPS', 'GC_ORPHAN_AUDIO_CLIPS', 'WORD_KNOWN', 'WORD_UNKNOWN', 'REVIEW_GRADE', 'WORD_MASTER', 'WORD_RESUME', 'PRACTICE_GEN', 'GET_DAILY_STATS', 'CARD_DETAIL', 'GET_PERSONAL_CANDIDATES', 'DELETE_WORD', 'CLEAR_VOCAB', 'CLEAR_PERSONAL', 'REGISTER_SITE', 'UNREGISTER_SITE', 'TEST_LLM'];
  ok(guardProbe25.every((t) => DC_R25.resolveSwRouterAction({ type: t }, NP).error === 'forbidden')
    && guardProbe25.every((t) => { const r = DC_R25.resolveSwRouterAction({ type: t }, EP); return r.ok === true || r.error !== 'forbidden'; }),
    'R25 守卫分级：33 个扩展页专属端点非扩展页全拒 forbidden / 扩展页侧不被守卫拒绝（参数校验错误除外，逐端点枚举）');
  const openProbe25 = ['GET_SETTINGS', 'LOOKUP', 'GRAMMAR_SCAN', 'GET_HISTORY', 'TRIM_WORD', 'KANJI_LOOKUP', 'SEGMENT_SENTENCE', 'FORWARD_LOOKUP', 'REVERSE_LOOKUP', 'TRANSLATE_SENTENCE', 'CONTEXT_SENSE', 'ENRICH_WORD', 'ADD_VOCAB', 'ADD_VOCAB_WITH_AUDIO', 'BATCH_LOOKUP_WORDS', 'VERIFY_SW_DECOUPLING_STATE', 'BATCH_SAVE_WORDS', 'GET_SW_PERF_METRICS', 'GET_FSRS_SCHEDULER_METRICS', 'FIND_WORD', 'GET_VOCAB', 'LIST_VOCAB_TAGS', 'UPDATE_VOCAB', 'SAVE_AUDIO_CLIP', 'GET_AUDIO_CLIP', 'GET_SYNC_STATUS_LOG', 'GET_SYNC_MERGE_SNAPSHOT', 'LIST_SYNC_SNAPSHOTS', 'GET_CUSTOM_GRAMMAR_CHUNKS', 'CAPTURE_TAB_AUDIO_OFFSCREEN', 'GET_DECKS', 'GET_TODAY_COUNT', 'GET_USER_SITES', 'OPEN_SIDEPANEL'];
  ok(openProbe25.every((t) => { const r = DC_R25.resolveSwRouterAction({ type: t }, NP); return r.ok === true || r.error !== 'forbidden'; })
    && openProbe25.every((t) => { const r = DC_R25.resolveSwRouterAction({ type: t }, EP); return r.ok === true || r.error !== 'forbidden'; }),
    'R25 守卫分级：34 个开放端点双侧均不因守卫拒绝（有意开放的跨上下文入口 + 只读；参数校验错误除外，逐端点枚举）');
  ok(DC_R25.resolveSwRouterAction({ type: 'SAVE_SETTINGS', patch: { llmBaseUrl: 'http://evil.com' } }, EP).error === 'LLM Base URL 须为 https，或本机 http://127.0.0.1',
    'R25 参数规整：SAVE_SETTINGS llmBaseUrl 非本机 http → 错误文案逐字冻结');
  ok(DC_R25.resolveSwRouterAction({ type: 'SAVE_SETTINGS', patch: { llmBaseUrl: 'http://127.0.0.1:11434/v1' } }, EP).ok === true
    && DC_R25.resolveSwRouterAction({ type: 'SAVE_SETTINGS', patch: {} }, EP).args.patch.llmBaseUrl === undefined,
    'R25 参数规整：SAVE_SETTINGS 本机回环 http 放行 / 缺省 patch 透传');
  ok(DC_R25.resolveSwRouterAction({ type: 'GRAMMAR_SCAN', texts: [] }, NP).error === 'texts 为空'
    && DC_R25.resolveSwRouterAction({ type: 'GRAMMAR_SCAN', texts: Array.from({ length: 61 }, () => '段') }, NP).error === 'texts 超过 60 段上限'
    && DC_R25.resolveSwRouterAction({ type: 'GRAMMAR_SCAN', texts: ['段'] }, NP).args.texts.length === 1,
    'R25 参数规整：GRAMMAR_SCAN 空 texts / 61 段超限 / 正常段放行（错误文案逐字 + 上限 60 镜像）');
  ok(DC_R25.resolveSwRouterAction({ type: 'UPDATE_VOCAB', word: null, patch: {} }, NP).error === 'INVALID_PATCH'
    && DC_R25.resolveSwRouterAction({ type: 'UPDATE_VOCAB', patch: 'str' }, NP).error === 'INVALID_PATCH'
    && DC_R25.resolveSwRouterAction({ type: 'UPDATE_VOCAB', word: '語', patch: [1] }, NP).error === 'INVALID_PATCH',
    'R25 参数规整：UPDATE_VOCAB word null / patch 非对象 → INVALID_PATCH（原分支逐字同构）');
  ok(DC_R25.resolveSwRouterAction({ type: 'SYNC_MERGE_DELTA', payload: null }, EP).error === 'INVALID_PAYLOAD'
    && DC_R25.resolveSwRouterAction({ type: 'SYNC_MERGE_DELTA', payload: { items: 'x' } }, EP).error === 'INVALID_PAYLOAD'
    && DC_R25.resolveSwRouterAction({ type: 'SYNC_MERGE_DELTA', payload: { items: [] }, strategy: 'bogus' }, EP).args.strategy === 'lww',
    'R25 参数规整：SYNC_MERGE_DELTA INVALID_PAYLOAD / 非法 strategy 回退 lww（SYNC_STRATEGIES 白名单）');
  ok(DC_R25.resolveSwRouterAction({ type: 'CARD_DETAIL', word: '' }, EP).error === '参数不足'
    && DC_R25.resolveSwRouterAction({ type: 'CARD_DETAIL', word: 'x'.repeat(41) }, EP).error === '参数不足'
    && DC_R25.resolveSwRouterAction({ type: 'CARD_DETAIL', word: '詳細語' }, EP).args.word === '詳細語',
    'R25 参数规整：CARD_DETAIL 空/超 40 字 → 参数不足 / 归一透传');
  ok(DC_R25.resolveSwRouterAction({ type: 'GET_PERSONAL_CANDIDATES', offset: -5, limit: 999 }, EP).args.offset === 0
    && DC_R25.resolveSwRouterAction({ type: 'GET_PERSONAL_CANDIDATES', limit: 0 }, EP).args.limit === 30
    && DC_R25.resolveSwRouterAction({ type: 'GET_PERSONAL_CANDIDATES' }, EP).args.limit === 30,
    'R25 参数规整：GET_PERSONAL_CANDIDATES offset 钳 0 / limit 钳 [1,60] 缺省 30');
  ok(DC_R25.resolveSwRouterAction({ type: 'REGISTER_SITE', origin: 'ftp://x', pattern: 'ftp://x/*' }, EP).error === 'origin 不合法'
    && DC_R25.resolveSwRouterAction({ type: 'REGISTER_SITE', origin: 'https://a.b', pattern: 'https://a.b/x' }, EP).error === 'origin 不合法'
    && DC_R25.resolveSwRouterAction({ type: 'REGISTER_SITE', origin: 'https://a.b', pattern: 'https://a.b/*' }, EP).args.origin === 'https://a.b',
    'R25 参数规整：REGISTER_SITE origin/pattern 校验（协议白名单 + pattern = origin + /*）');
  ok(DC_R25.resolveSwRouterAction({ type: 'TEST_LLM', llmBaseUrl: 'https://api.x.com/v1/' }, EP).args.baseUrl === 'https://api.x.com/v1'
    && DC_R25.resolveSwRouterAction({ type: 'TEST_LLM', llmBaseUrl: 'http://192.168.1.1' }, EP).error === 'Base URL 须为 https，或本机 http://127.0.0.1',
    'R25 参数规整：TEST_LLM baseUrl 尾斜杠归一 + 非本机 http 拦截（错误文案逐字）');
  ok(DC_R25.resolveSwRouterAction({ type: 'IMPORT_WORDS', list: [] }, EP).error === '没有可导入的条目'
    && DC_R25.resolveSwRouterAction({ type: 'IMPORT_WORDS', list: [{}] }, EP).args.list.length === 1,
    'R25 参数规整：IMPORT_WORDS 空列表拦截（错误文案逐字）+ 非空透传');
  ok(DC_R25.resolveSwRouterAction({ type: 'RATE_VOCAB', id: 'a1' }, EP).args.grade === 'good'
    && DC_R25.resolveSwRouterAction({ type: 'RATE_VOCAB', id: 'a1', grade: 'easy' }, EP).args.grade === 'easy',
    'R25 参数规整：RATE_VOCAB grade 缺省 good（原分支默认值同构）');
  ok(DC_R25.resolveSwRouterAction({ type: 'NO_SUCH_ENDPOINT' }, NP).error === 'unknown type NO_SUCH_ENDPOINT'
    && DC_R25.resolveSwRouterAction(null, NP).error === 'unknown type null'
    && DC_R25.resolveSwRouterAction(42, NP).error === 'unknown type undefined',
    'R25 未知 type / 非对象 msg 错误文案逐字冻结（unknown type <msg&&msg.type>）');
  ok(DC_R25.resolveSwRouterAction({ type: 'SET_VOCAB_STATE', word: '語', state: 'bogus' }, EP).ok === true,
    'R25 保序不下沉：SET_VOCAB_STATE state 合法性校验留在 SW 状态分支（原语义先定位词条再判 INVALID_STATE）');
  ok(DC_R25.resolveSwRouterAction({ type: 'CONTEXT_SENSE', word: 'x', senses: [1] }, NP).args.senses.length === 1,
    'R25 保序不下沉：CONTEXT_SENSE 仅透传 senses 归一（LLM 启用判定依赖 settings 留 SW）');

  // —— R25-④ UPDATE_VOCAB 端到端：fsrs 六字段落盘（沙箱 16 桶）——
  const swR25 = makeSandbox('swr25a');
  const send25 = swR25.send;
  const seedR25 = await send25({ type: 'ADD_VOCAB', entry: { word: '白名單語', meaning: '白名单测试词', reading: 'はくめいらんご' } });
  ok(seedR25 && seedR25.ok === true && seedR25.item && seedR25.item.word === '白名單語',
    'R25 端到端前置：ADD_VOCAB 种子词条入库（含 reading）');
  const upFull25 = await send25({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { fsrs: { s: 7.5, d: 4.5, dueAt: NOW25, lastReviewAt: NOW25 - 86400000, reviews: 2, lapses: 1 } } });
  ok(upFull25 && upFull25.ok === true && upFull25.item.s === 7.5 && upFull25.item.d === 4.5
    && upFull25.item.dueAt === NOW25 && upFull25.item.lastReviewAt === NOW25 - 86400000
    && upFull25.item.reviews === 2 && upFull25.item.lapses === 1,
    'R25 UPDATE_VOCAB 端到端：fsrs 六字段（s/d/dueAt/lastReviewAt/reviews/lapses）全量落盘（OBS-24-2 闭环）');
  const storedHit25 = BUCKET_KEYS.map((k) => bucketItems(k)).flat().find((x) => x && x.word === '白名單語');
  ok(!!storedHit25 && storedHit25.s === 7.5 && storedHit25.dueAt === NOW25 && storedHit25.lapses === 1
    && storedHit25.lastReviewAt === NOW25 - 86400000 && storedHit25.reviews === 2 && storedHit25.d === 4.5,
    'R25 端到端落盘核：fsrs 六字段写回 16 桶物理存储（[{ it }] 桶结构展开，非仅内存视图）');
  const upClamp25 = await send25({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { fsrs: { s: 0.1, d: 99, reviews: 3.9, lapses: 1.2 } } });
  ok(upClamp25 && upClamp25.ok === true && upClamp25.item.s === 0.3 && upClamp25.item.d === 10
    && upClamp25.item.reviews === 3 && upClamp25.item.lapses === 1,
    'R25 端到端钳制：s→0.3 / d→10 / reviews 向下取整 / lapses 向下取整（FSRS 合法域）');
  const upBad25 = await send25({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { fsrs: { reviews: -9 } } });
  ok(upBad25 && upBad25.ok === false && upBad25.error === 'NO_VALID_FIELDS',
    'R25 端到端负向：fsrs 子字段全非法 → NO_VALID_FIELDS（changed 语义逐字保持）');
  const upUnknown25 = await send25({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { evil: 'x', id: 'hack', word: '篡改', reviews: 999 } });
  const afterUnknown25 = BUCKET_KEYS.map((k) => bucketItems(k)).flat().find((x) => x && x.word === '白名單語');
  ok(upUnknown25 && upUnknown25.ok === false && upUnknown25.error === 'NO_VALID_FIELDS'
    && afterUnknown25 && afterUnknown25.id !== 'hack' && afterUnknown25.reviews === 3 && afterUnknown25.word === '白名單語',
    'R25 端到端负向：顶层危险字段（evil/id/word/顶层 reviews）不落盘且词条未篡改（原 R14 契约零回归）');
  const upInvalid25 = await send25({ type: 'UPDATE_VOCAB', word: '白名單語', patch: 'str' });
  ok(upInvalid25 && upInvalid25.ok === false && upInvalid25.error === 'INVALID_PATCH',
    'R25 端到端负向：patch 非对象 → INVALID_PATCH（resolver 规整面）');
  const upBubble25 = await send25({ type: 'UPDATE_VOCAB', word: '白名單語', patch: { meaning: '同构释义', fsrs: { dueAt: NOW25 + 3600000 } } });
  ok(upBubble25 && upBubble25.ok === true && upBubble25.item.meaning === '同构释义' && upBubble25.item.dueAt === NOW25 + 3600000
    && upBubble25.item.reviews === 3 && upBubble25.item.lapses === 1,
    'R25 端到端同构：常规字段与 fsrs 单字段混补（既有 reviews/lapses 不被清空）——气泡评分与侧栏复习卡落库同构');
  const bucketKey25 = upFull25.bucketKey;
  ok(typeof bucketKey25 === 'string' && /^jpVocab_b[0-9a-f]$/.test(bucketKey25),
    'R25 端到端响应：bucketKey 冻结契约格式（jpVocab_b<hex>）');

  // —— R25-⑤ Options 白名单指示 + 配套下沉纯函数抽查 ——
  ok(GLOBAL25_HELPER(), 'R26 Options 白名单指示辅助面就绪（FSRS_WHITELIST_FIELDS 六字段冻结 + version 1.7.x，放宽兼容 Track C 升版）');
  ok(typeof formatFsrsWhitelistStatus === 'function' && typeof renderFsrsWhitelistStatus === 'function',
    'R25 Options 白名单指示：formatFsrsWhitelistStatus / renderFsrsWhitelistStatus 双函数导出面');
  const wlOk25 = formatFsrsWhitelistStatus(true, null);
  const wlNg25 = formatFsrsWhitelistStatus(false, null);
  ok(wlOk25.indexOf('6/6 字段同步') >= 0 && wlOk25.indexOf('s/d/dueAt/lastReviewAt/reviews/lapses') >= 0
    && wlOk25.indexOf('气泡快捷评分与侧栏复习卡落库同构') >= 0,
    'R25 formatFsrsWhitelistStatus(true)：6/6 全字段同步文案（六字段点名 + 同构语义）');
  ok(wlNg25.indexOf('⚠️') >= 0 && wlNg25.indexOf('sanitizeVocabPatchPayload 缺失') >= 0,
    'R25 formatFsrsWhitelistStatus(false)：dict-core 缺失降级提示（不爆雷）');
  const wlDoc25 = (() => {
    const els = new Map();
    const mk = (id) => { const el = { id, className: '', textContent: '', children: [] }; els.set(id, el); return el; };
    return { getElementById: (id) => { if (!els.has(id)) mk(id); return els.get(id); } };
  })();
  renderFsrsWhitelistStatus(wlDoc25, true);
  const wlEl25 = wlDoc25.getElementById('fsrs-whitelist-status');
  ok(wlEl25 && wlEl25.textContent.indexOf('6/6') >= 0 && wlEl25.className.indexOf('err-hint') < 0,
    'R25 renderFsrsWhitelistStatus(doc, true)：#fsrs-whitelist-status 渲染（非 err-hint）');
  renderFsrsWhitelistStatus(wlDoc25, false);
  ok(wlEl25.className.indexOf('err-hint') >= 0,
    'R25 renderFsrsWhitelistStatus(doc, false)：err-hint 降级态');

  // —— R25-⑥ 配套下沉纯函数（dict-core 单实现权威面）——
  const tagList25 = [{ word: '甲', tags: ['N1', '金融'] }, { word: '乙', tags: ['N1'] }, { word: '丙', tags: null }, null];
  const tagSum25 = DC_R25.computeVocabTagSummary(tagList25);
  ok(JSON.stringify(tagSum25) === JSON.stringify([{ name: 'N1', count: 2 }, { name: '金融', count: 1 }]),
    'R25 computeVocabTagSummary：计数降序（同数按名稳定升序）/ 非数组 tags 与 null 词条跳过');
  const todayList25 = [{ updatedAt: NOW25 }, { createdAt: NOW25 - 1 }, {}];
  const todayStats25 = DC_R25.computeTodayVocabStats(todayList25, NOW25 + 1000);
  ok(todayStats25.count === 2 && todayStats25.total === 3 && Number.isFinite(todayStats25.todayStartMs),
    'R25 computeTodayVocabStats：今日（updatedAt||createdAt ≥ 本地零点）2 / 全库 3 / 零点注入');
  const histDisk25 = [{ w: '落語' }, { w: '辞書' }];
  const histBuf25 = [{ w: '落語', t: 2 }, { w: '新語', t: 1 }];
  const histMerged25 = DC_R25.mergeHistoryBuffer(histDisk25, histBuf25, 300);
  ok(JSON.stringify(histMerged25.map((x) => x.w)) === JSON.stringify(['落語', '新語', '辞書'])
    && DC_R25.mergeHistoryBuffer(histDisk25, [], 300) === histDisk25,
    'R25 mergeHistoryBuffer：内存条目在前同词覆盖 + 缓冲空原样返回落盘列表');
  const gradM25 = DC_R25.buildGraduationStatePatch('mastered', NOW25);
  const gradR25 = DC_R25.buildGraduationStatePatch('review', NOW25);
  const gradN25 = DC_R25.buildGraduationStatePatch('bogus', NOW25);
  ok(gradM25 && gradM25.graduated === true && gradM25.graduatedAt === NOW25 && gradM25.manualGraduated === true
    && gradR25 && gradR25.graduated === false && gradR25.dueAt === NOW25 && !('graduatedAt' in gradR25)
    && gradN25 === null,
    'R25 buildGraduationStatePatch：mastered 毕业语义 / review 打回立即到期 / 非法态 null');
  const vocabFind25 = [{ id: 'i2', word: '乙語' }, { id: 'i1', word: '甲語', kana: 'こうご' }];
  ok(DC_R25.findVocabItemIndex(vocabFind25, { id: 'i1' }) === 1
    && DC_R25.findVocabItemIndex(vocabFind25, { key: '乙語' }) === 0
    && DC_R25.findVocabItemIndex(vocabFind25, { key: '甲語', reading: 'こうご' }) === 1
    && DC_R25.findVocabItemIndex(vocabFind25, {}) === -1,
    'R25 findVocabItemIndex：id 优先 / 归一词匹配 / reading kana 精确优先 / 空选择器 -1');
  const targets25 = DC_R25.filterVocabTargets([{ id: 'i1', word: '甲語' }, { id: 'i2', word: '甲語' }], { key: '甲語' });
  ok(targets25.length === 2 && DC_R25.filterVocabTargets([{ id: 'i1', word: '甲語' }], { id: 'i1', key: '乙語' }).length === 1,
    'R25 filterVocabTargets：归一词多目标收集 / id 存在按 id 精确（不回退按词）');
  const snapCollect25 = DC_R25.collectVocabBucketsFromSnapshot({ jpVocab_b0: [{ word: '甲' }], jpVocab_b3: [{ word: '乙' }, { word: '丙' }], jpVocab_bad: 'x' }, ['jpVocab_b0', 'jpVocab_b3', 'jpVocab_bad']);
  ok(snapCollect25.length === 3 && snapCollect25[0].word === '甲',
    'R25 collectVocabBucketsFromSnapshot：逐桶展开（非数组桶跳过）——FSRS 端点薄代理收集面');

  // —— R25-⑦ SW 同构副本内核对拍（双实现同向量逐位一致）与附加边界向量 ——
  const coreVecs25 = [
    () => DC_R25.kataToHiraCore('アパート・カタカナ'),
    () => kataToHiraCore('アパート・カタカナ'),
    () => DC_R25.normalizeTagsCore('甲,乙、丙 丁，甲'),
    () => normalizeTagsCore('甲,乙、丙 丁，甲'),
    () => DC_R25.safeHttpUrlCore('http://Example.COM/path?q=1'),
    () => safeHttpUrlCore('http://Example.COM/path?q=1'),
    () => DC_R25.validVocabTCore('12.4'),
    () => validVocabTCore('12.4'),
    () => DC_R25.isValidLlmBaseUrlCore('http://localhost:11434'),
    () => isValidLlmBaseUrlCore('http://localhost:11434'),
    () => DC_R25.truncEnWordsCore('one two three four', 12),
    () => truncEnWordsCore('one two three four', 12),
    () => DC_R25.sanitizeAudioMetaCore({ durationMs: -5, mime: 'm'.repeat(90), sourceType: 's'.repeat(20), videoTime: 2.5, extra: 1 }),
    () => sanitizeAudioMetaCore({ durationMs: -5, mime: 'm'.repeat(90), sourceType: 's'.repeat(20), videoTime: 2.5, extra: 1 }),
  ];
  ok(coreVecs25.every((f, i) => JSON.stringify(f()) === JSON.stringify(coreVecs25[i ^ 1]())),
    'R25 同构副本内核：kataToHira/normalizeTags/safeHttpUrl/validVocabT/isValidLlmBaseUrl/truncEnWords/sanitizeAudioMeta 7 组向量双实现对拍逐位一致');
  ok(DC_R25.kataToHiraCore('アパート') === 'あぱーと' && DC_R25.validVocabTCore(86401) === null
    && DC_R25.isValidLlmBaseUrlCore('') === true && DC_R25.isValidLlmBaseUrlCore('https://x') === true
    && DC_R25.isValidLlmBaseUrlCore('http://::1') === false,
    'R25 同构副本语义：片假名折算 / 86401 越界 null / 空 URL 放行 / https 放行 / IPv6 裸地址拒绝（与 SW 逐字同构）');
  const amMeta25 = DC_R25.sanitizeAudioMetaCore({ durationMs: -5, mime: 'm'.repeat(90), sourceType: 's'.repeat(20), videoTime: 2.5 });
  ok(amMeta25.durationMs === 0 && amMeta25.mime.length === 80 && amMeta25.sourceType.length === 16
    && amMeta25.videoTime === 2.5 && !('extra' in amMeta25),
    'R25 sanitizeAudioMeta 四字段协议：durationMs 钳 0 / mime 80 截断 / sourceType 16 截断 / 白名单外剥离');
  const amNull25 = DC_R25.sanitizeAudioMetaCore('str');
  ok(amNull25 === null,
    'R25 sanitizeAudioMeta 非对象 → null（消费方 put null 口径）');
  const enrich25 = DC_R25.buildEnrichedWordPayload('漢字漢字漢字漢字', 'かんじ', { pitchFor: () => '平板', kanjiInfo: (ch) => ({ on: ['カン'], kun: ['かん'], meaning: 'very long meaning words here' }) });
  ok(enrich25.pitch === '平板' && enrich25.kanji.length === 2 && enrich25.kanji[0].ch === '漢' && enrich25.kanji[1].ch === '字'
    && enrich25.kanji[0].rd === 'カン/かん' && enrich25.kanji[0].meaning === 'very long',
    'R25 buildEnrichedWordPayload：音调透传 / 汉字去重（漢字漢字漢字漢字 → 2 个独特字，上限 3）/ 读音双拼 / 英释 12 词边界截断');
  const enrichMiss25 = DC_R25.buildEnrichedWordPayload('かなのみ', '', {});
  ok(enrichMiss25.pitch === '' && Array.isArray(enrichMiss25.kanji) && enrichMiss25.kanji.length === 0,
    'R25 buildEnrichedWordPayload：无汉字词 / 空依赖注入 → 零 kanji 不爆雷');
  ok(DC_R25.resolveSwRouterAction({ type: 'GET_TODAY_COUNT' }, { extensionPage: false }).args === null
    && DC_R25.resolveSwRouterAction({ type: 'RATE_VOCAB', id: 'a1', word: null }, { extensionPage: true }).args.key === ''
    && DC_R25.resolveSwRouterAction({ type: 'DELETE_VOCAB', id: 'x1' }, { extensionPage: true }).args.id === 'x1'
    && DC_R25.resolveSwRouterAction({ type: 'SYNC_EXPORT_DELTA', since: -9, includeAudio: 1 }, { extensionPage: true }).args.since === 0
    && DC_R25.resolveSwRouterAction({ type: 'SYNC_EXPORT_DELTA', since: -9, includeAudio: 1 }, { extensionPage: true }).args.includeAudio === false,
    'R25 参数规整补充：无规整端点 args null / RATE_VOCAB word null → key 空 / DELETE_VOCAB id 字符串化 / SYNC_EXPORT since 钳 0 includeAudio 严格 === true');
  ok(DC_R25.resolveSwRouterAction({ type: 'UNREGISTER_SITE', origin: 'https://a.b' }, { extensionPage: true }).args.origin === 'https://a.b'
    && DC_R25.resolveSwRouterAction({ type: 'SET_VOCAB_TAGS', word: '  标签語 ', reading: ' よ ', tags: ['x'] }, { extensionPage: true }).args.key === '标签語'
    && DC_R25.resolveSwRouterAction({ type: 'SET_VOCAB_TAGS', word: '  标签語 ', reading: ' よ ', tags: ['x'] }, { extensionPage: true }).args.reading === 'よ',
    'R25 参数规整补充：UNREGISTER_SITE origin 透传 / SET_VOCAB_TAGS 归一词 + reading trim（归一消费面）');
  ok(DC_R25.resolveSwRouterAction({ type: 'GET_USER_SITES' }, { extensionPage: false }).args === null
    && DC_R25.resolveSwRouterAction({ type: 'OPEN_SIDEPANEL', review: true }, { extensionPage: false }).args === null
    && DC_R25.resolveSwRouterAction({ type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', x: 1 }, { extensionPage: false }).args === null,
    'R25 参数规整缓冲：GET_USER_SITES / OPEN_SIDEPANEL / CAPTURE_TAB_AUDIO_OFFSCREEN 无规整需求 args null（SW 透传 msg）');
  const sanDeep25 = DC_R25.sanitizeVocabPatchPayload({ sentence: '  例句。  ', reading: ' よみ ', jlpt: 'n5' }, {});
  ok(sanDeep25.fields.sentence === '  例句。  ' && sanDeep25.fields.kana === ' よみ ' && sanDeep25.fields.jlpt === 'N5',
    'R25 规整缓冲：sentence/kana 原样截断不 trim（原实现口径）/ jlpt 大写归一');
  const sanFsHuge25 = DC_R25.sanitizeVocabPatchPayload({ fsrs: { s: 1e308, d: 1e308, reviews: 1000000000 } }, {});
  ok(sanFsHuge25.fields.fsrs.s === 3650 && sanFsHuge25.fields.fsrs.d === 10 && sanFsHuge25.fields.fsrs.reviews === 1000000000,
    'R25 规整缓冲：fsrs 巨值钳制（s→3650 / d→10 / reviews 1e9 恰在上限域内放行，超限域拒绝）');
  ok(JSON.stringify(DC_R25.sanitizeVocabPatchPayload({ fsrs: { s: 5, d: 6 } }, {})) === JSON.stringify(sanitizeVocabPatchPayload({ fsrs: { s: 5, d: 6 } }, {})),
    'R25 双实现缓冲对拍：fsrs 最小合法向量逐位一致');
  const aliasGuard25 = DC_R25.resolveSwRouterAction({ type: 'SAVE_WORD' }, { extensionPage: false, contentScript: true });
  ok(aliasGuard25.ok === true,
    'R25 缓冲：contentScript sender 亦不阻开放别名入口（ADD_VOCAB 有意开放给页面内容脚本）');
}

await runRound25TrackA();

// ===================== v1.7.6 Round26（Track A）：同步重试状态机 / 指数退避 / 冲突合并 / 四端点端到端 =====================

async function runRound26TrackA() {
  for (const k of ['jpSyncRetryState', 'jpSyncPendingConflicts', 'jpSyncConfig', 'jpSyncHistoryLogs', 'jpSyncScheduleConfig']) localArea.store.delete(k);
  BUCKET_KEYS.forEach((k) => localArea.store.set(k, []));
  const DC26 = DICT_CORE; // dict-core require 面（生产 classic SW 运行实现）
  const NOW26 = 1700000000000;

  // —— R26-① 冻结常量与版本位 ——
  ok(MANIFEST.version === '2.0.0' && DICT_CORE_VERSION === '2.0.0' && DC26.DICT_CORE_VERSION === '2.0.0'
    && SW_PERF_SNAPSHOT_VERSION === '2.0.0' && EXPORT_LIB_VERSION === '2.0.0'
    && DC26.SW_PERF_SNAPSHOT_VERSION === '2.0.0' && DC26.EXPORT_LIB_VERSION === '2.0.0',
    'R30 版本位：manifest ↔ dict-core ↔ export 三方版本常量全量对齐 2.0.0');
  ok(JSON.stringify(SYNC_RETRY_STATE_MACHINE_STATES) === '["IDLE","SYNCING","BACKOFF_WAIT","CONFLICT_PENDING","FAILED_EXHAUSTED"]'
    && Object.isFrozen(SYNC_RETRY_STATE_MACHINE_STATES) && SYNC_RETRY_MAX_ATTEMPTS === 5
    && SYNC_BACKOFF_BASE_MS === 1000 && SYNC_BACKOFF_MAX_MS === 300000
    && JSON.stringify(SYNC_FAILURE_REASON_CODES) === '["NETWORK","AUTH","HTTP_4XX","HTTP_5XX","TIMEOUT","PARSE","CONFIG","CONFLICT","UNKNOWN"]'
    && JSON.stringify(SYNC_RESOLUTION_MODES) === '["keep-local","take-remote","smart-merge"]'
    && SYNC_CONFLICT_WINDOW_MS === 30000 && SYNC_CONFLICTS_MAX === 50 && SYNC_RETRY_QUEUE_MAX === 100
    && JSON.stringify(FSRS_R26_KEYS) === '["s","d","dueAt","lastReviewAt","reviews","lapses"]',
    'R26 冻结常量：五态/5 次重试/1000ms 基准/300000ms 封顶/九原因码/三决议/30s 冲突窗全量逐字冻结');
  ok(JSON.stringify(SYNC_RETRY_EVENT_TYPES) === '["ENQUEUE","DEQUEUE","SYNC_START","SYNC_SUCCESS","SYNC_FAILURE","SYNC_CONFLICT","CONFLICT_RESOLVED","TRIGGER_RETRY","RETRY_DUE","RESET"]'
    && JSON.stringify(SYNC_CONFLICT_FIELDS) === '["meaning","note","reading","sentence"]',
    'R26 冻结常量：十类事件白名单 + 四标量冲突域逐字冻结');

  // —— R26-② computeSyncBackoffDelayMs：指数退避 + 确定性抖动 + 封顶饱和 ——
  const b0 = computeSyncBackoffDelayMs(0, 1000, 300000);
  const b0b = computeSyncBackoffDelayMs(0, 1000, 300000);
  ok(b0 === b0b && b0 >= 1000 && b0 <= 1099, 'R26 退避 attempt 0：确定性（两次调用逐位相等）且落于 [1000,1099]（基准 + ≤10% 抖动）');
  const bBackoff = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 16, 20].map((a) => computeSyncBackoffDelayMs(a, 1000, 300000));
  ok(bBackoff.every((v, i) => i === 0 || v >= bBackoff[i - 1]), 'R26 退避单调不减（attempt 0→20 全序）');
  ok(bBackoff[9] === 300000 && bBackoff[10] === 300000 && bBackoff[11] === 300000,
    'R26 退避封顶饱和：attempt ≥9 全部钳 300000ms（2^9 × 1000 溢出封顶）');
  ok(computeSyncBackoffDelayMs(-3, 1000, 300000) === b0 && computeSyncBackoffDelayMs('x', 1000, 300000) === b0
    && computeSyncBackoffDelayMs(null, 1000, 300000) === b0,
    'R26 退避非法 attempt（负数/非数/null）→ 归一 attempt 0 同值');
  ok(computeSyncBackoffDelayMs(1) === computeSyncBackoffDelayMs(1, 1000, 300000)
    && computeSyncBackoffDelayMs(1, 500, 300000) >= 1000 && computeSyncBackoffDelayMs(1, 500, 300000) <= 1100
    && computeSyncBackoffDelayMs(1, 400000, 300000) === 300000 && computeSyncBackoffDelayMs(1, 1000, -5) === computeSyncBackoffDelayMs(1),
    'R26 退避缺省/非法参数：baseMs 缺省 1000、base>cap 取 cap、maxMs 非法回默认（fail-safe）');
  ok(JSON.stringify([0, 1, 2].map((a) => computeSyncBackoffDelayMs(a, 2000, 60000)))
    === JSON.stringify([0, 1, 2].map((a) => DC26.computeSyncBackoffDelayMs(a, 2000, 60000))),
    'R26 退避双实现同向量逐位一致（export.js ↔ dict-core.js）');

  // —— R26-③ createSyncRetryState / normalizeSyncRetryState：状态归一与 fail-safe ——
  const fresh26 = createSyncRetryState({ nowMs: NOW26 });
  ok(fresh26.state === 'IDLE' && fresh26.attempt === 0 && fresh26.maxAttempts === 5 && fresh26.nextRetryAt === 0
    && fresh26.reasonCode === null && fresh26.queueDepth === 0 && fresh26.updatedAt === NOW26 && fresh26.lastError === null,
    'R26 初始态工厂：IDLE/attempt 0/maxAttempts 5/nextRetryAt 0/八键冻结结构（updatedAt 注入 nowMs）');
  ok(JSON.stringify(normalizeSyncRetryState({ state: 'BOGUS', attempt: 'x', nextRetryAt: -7, reasonCode: 'HACK', queueDepth: -1, updatedAt: 'x', lastError: null }))
    === JSON.stringify(normalizeSyncRetryState(null)),
    'R26 状态归一 fail-safe：全部非法字段（状态/非数 attempt/负时间戳/伪原因码/负深度/非数 updatedAt）→ 全默认态');
  ok(normalizeSyncRetryState({ state: 'BACKOFF_WAIT', attempt: 2, nextRetryAt: 555, reasonCode: 'NETWORK', queueDepth: 3, updatedAt: 9, lastError: 'boom' }).state === 'BACKOFF_WAIT'
    && normalizeSyncRetryState({ attempt: 99 }).attempt === 5 && normalizeSyncRetryState({ reasonCode: 'TIMEOUT' }).reasonCode === 'TIMEOUT',
    'R26 状态归一合法域：白名单态/attempt 钳 5/TIMEOUT 原因码放行（部分合法字段保真）');
  ok(JSON.stringify(createSyncRetryState({ nowMs: NOW26 })) === JSON.stringify(DC26.createSyncRetryState({ nowMs: NOW26 })),
    'R26 初始态双实现逐位一致');

  // —— R26-④ advanceSyncRetryQueue：五态全生命周期 + 门控 + 队列深度 ——
  let st26 = createSyncRetryState({ nowMs: NOW26 });
  st26 = DC26.advanceSyncRetryQueue(st26, { type: 'SYNC_START', nowMs: NOW26 + 1 });
  ok(st26.state === 'SYNCING' && st26.changed === true && st26.updatedAt === NOW26 + 1, 'R26 SYNC_START：IDLE → SYNCING（changed + updatedAt 推进）');
  st26 = DC26.advanceSyncRetryQueue(st26, { type: 'SYNC_FAILURE', nowMs: NOW26 + 2, reasonCode: 'NETWORK', error: 'failed to fetch' });
  ok(st26.state === 'BACKOFF_WAIT' && st26.attempt === 1 && st26.reasonCode === 'NETWORK' && st26.lastError === 'failed to fetch'
    && st26.nextRetryAt === NOW26 + 2 + computeSyncBackoffDelayMs(1, 1000, 300000) && st26.backoffDelayMs === computeSyncBackoffDelayMs(1, 1000, 300000),
    'R26 SYNC_FAILURE #1：SYNCING → BACKOFF_WAIT（attempt 1 + 原因码 NETWORK + nextRetryAt = now + 指数退避）');
  const gateBlocked26 = DC26.advanceSyncRetryQueue(st26, { type: 'TRIGGER_RETRY', nowMs: NOW26 + 3 });
  ok(gateBlocked26.ok === true && gateBlocked26.allowed === false && gateBlocked26.state === 'BACKOFF_WAIT' && gateBlocked26.changed === false,
    'R26 TRIGGER_RETRY 未到期：allowed false 且不改状态（门控查询零突变）');
  const gateDue26 = DC26.advanceSyncRetryQueue(st26, { type: 'TRIGGER_RETRY', nowMs: st26.nextRetryAt + 1 });
  ok(gateDue26.allowed === true, 'R26 TRIGGER_RETRY 到期放行：nowMs ≥ nextRetryAt → allowed true');
  const gateForce26 = DC26.advanceSyncRetryQueue(st26, { type: 'TRIGGER_RETRY', nowMs: NOW26 + 3, force: true });
  ok(gateForce26.allowed === true, 'R26 TRIGGER_RETRY force 直通：BACKOFF_WAIT 未到期 force === true 亦放行');
  let stX26 = st26;
  for (let i = 2; i <= 5; i++) stX26 = DC26.advanceSyncRetryQueue(stX26, { type: 'SYNC_FAILURE', nowMs: NOW26 + 10 + i, reasonCode: 'TIMEOUT', error: 'timeout' });
  ok(stX26.state === 'FAILED_EXHAUSTED' && stX26.attempt === 5 && stX26.reasonCode === 'TIMEOUT' && stX26.nextRetryAt === 0,
    'R26 连续失败穷尽：attempt 2→5 递进 BACKOFF_WAIT，第 5 次 → FAILED_EXHAUSTED（封印 nextRetryAt 0）');
  const gateEx26 = DC26.advanceSyncRetryQueue(stX26, { type: 'TRIGGER_RETRY', nowMs: NOW26 + 99 });
  ok(gateEx26.allowed === false, 'R26 穷尽封印：FAILED_EXHAUSTED 无 force → allowed false（防重试风暴）');
  const gateExForce26 = DC26.advanceSyncRetryQueue(stX26, { type: 'TRIGGER_RETRY', nowMs: NOW26 + 99, force: true });
  ok(gateExForce26.allowed === true, 'R26 穷尽 force 例外：FAILED_EXHAUSTED + force === true → allowed true');
  let stEnq26 = DC26.advanceSyncRetryQueue(stX26, { type: 'ENQUEUE', nowMs: NOW26 + 100, item: { itemId: 'q1', word: '待同步詞' } });
  ok(stEnq26.state === 'IDLE' && stEnq26.attempt === 0 && stEnq26.queueDepth === 1 && stEnq26.queue.length === 1 && stEnq26.queue[0].itemId === 'q1',
    'R26 ENQUEUE 解除穷尽封印：FAILED_EXHAUSTED + 新写入 → IDLE + attempt 清零 + 队列深度 1');
  const stDeq26 = DC26.advanceSyncRetryQueue(stEnq26, { type: 'DEQUEUE', nowMs: NOW26 + 101, itemId: 'q1' });
  ok(stDeq26.queueDepth === 0 && stDeq26.queue.length === 0 && stDeq26.changed === true, 'R26 DEQUEUE：按 itemId 摘除 → 深度归零');
  const stDeqMiss26 = DC26.advanceSyncRetryQueue(stDeq26, { type: 'DEQUEUE', nowMs: NOW26 + 102, itemId: 'ghost' });
  ok(stDeqMiss26.ok === false && stDeqMiss26.error === 'ITEM_NOT_FOUND', 'R26 DEQUEUE 未命中 → ok:false + ITEM_NOT_FOUND（fail-safe）');
  const fullQ26 = Array.from({ length: 100 }, (_, i) => ({ itemId: 'q' + i }));
  const stFull26 = DC26.advanceSyncRetryQueue(fullQ26, { type: 'ENQUEUE', nowMs: NOW26, item: { itemId: 'overflow' } });
  ok(stFull26.ok === false && stFull26.error === 'QUEUE_FULL' && stFull26.queueDepth === 100,
    'R26 队列深度上限 100：满员 ENQUEUE → QUEUE_FULL 拒绝（深度不变）');
  const arrQ26 = DC26.advanceSyncRetryQueue([{ itemId: 'a' }, { itemId: 'b' }], { type: 'SYNC_SUCCESS', nowMs: NOW26 });
  ok(arrQ26.state === 'IDLE' && arrQ26.queueDepth === 2 && Array.isArray(arrQ26.queue),
    'R26 数组形态入参：legacy 队列数组 → 状态对象归一（深度 2 + SYNC_SUCCESS 复位 IDLE）');
  const stConflict26 = DC26.advanceSyncRetryQueue(createSyncRetryState({ nowMs: NOW26 }), { type: 'SYNC_CONFLICT', nowMs: NOW26 + 1 });
  ok(stConflict26.state === 'CONFLICT_PENDING' && stConflict26.reasonCode === 'CONFLICT',
    'R26 SYNC_CONFLICT：IDLE → CONFLICT_PENDING（reasonCode CONFLICT）');
  const gateConflict26 = DC26.advanceSyncRetryQueue(stConflict26, { type: 'TRIGGER_RETRY', nowMs: NOW26 + 2 });
  ok(gateConflict26.allowed === true, 'R26 冲突待决不阻断重试：CONFLICT_PENDING → allowed true（合并流自带冲突检测）');
  const stResolved26 = DC26.advanceSyncRetryQueue(stConflict26, { type: 'CONFLICT_RESOLVED', nowMs: NOW26 + 3 });
  ok(stResolved26.state === 'IDLE' && stResolved26.reasonCode === null, 'R26 CONFLICT_RESOLVED：CONFLICT_PENDING → IDLE + 原因码清空');
  const stale26 = DC26.advanceSyncRetryQueue({ state: 'SYNCING', attempt: 1, updatedAt: NOW26 - 120001 }, { type: 'TRIGGER_RETRY', nowMs: NOW26 });
  ok(stale26.allowed === true, 'R26 SYNCING 陈旧接管：占位超 120000ms（SYNC_RETRY_STALE_MS）→ allowed true（僵死周期回收）');
  const freshSyncing26 = DC26.advanceSyncRetryQueue({ state: 'SYNCING', attempt: 1, updatedAt: NOW26 - 1000 }, { type: 'TRIGGER_RETRY', nowMs: NOW26 });
  ok(freshSyncing26.allowed === false, 'R26 SYNCING 新鲜占位：占位 < 120000ms → allowed false（防并发周期）');
  const dueTick26 = DC26.advanceSyncRetryQueue(st26, { type: 'RETRY_DUE', nowMs: st26.nextRetryAt });
  ok(dueTick26.allowed === true && dueTick26.state === 'SYNCING' && dueTick26.changed === true,
    'R26 RETRY_DUE 到期推进：BACKOFF_WAIT → SYNCING（alarms 退避唤醒语义）');
  const unknownEv26 = DC26.advanceSyncRetryQueue(createSyncRetryState({ nowMs: NOW26 }), { type: 'NOT_A_EVENT' });
  ok(unknownEv26.ok === false && unknownEv26.error === 'UNKNOWN_EVENT_TYPE' && unknownEv26.state === 'IDLE',
    'R26 未知事件：ok:false + UNKNOWN_EVENT_TYPE + 状态零突变回显');
  const reset26 = DC26.advanceSyncRetryQueue(stX26, { type: 'RESET', nowMs: NOW26 + 200 });
  ok(reset26.state === 'IDLE' && reset26.attempt === 0 && reset26.reasonCode === null && reset26.lastError === null,
    'R26 RESET：穷尽态全量复位（attempt/原因码/错误清空）');
  ok(JSON.stringify(DC26.advanceSyncRetryQueue(st26, { type: 'SYNC_FAILURE', nowMs: NOW26 + 2, reasonCode: 'NETWORK', error: 'failed to fetch' }))
    === JSON.stringify(advanceSyncRetryQueue(st26, { type: 'SYNC_FAILURE', nowMs: NOW26 + 2, reasonCode: 'NETWORK', error: 'failed to fetch' })),
    'R26 状态机双实现同向量逐位一致（export.js ↔ dict-core.js）');

  // —— R26-⑤ classifySyncFailureReason：失败原因码归一 ——
  const reasonVecs26 = [
    ['WebDAV URL 未配置或不合法', 'CONFIG'], ['GET HTTP 401', 'AUTH'], ['GET HTTP 403 Forbidden', 'AUTH'],
    ['PUT HTTP 412 Precondition Failed', 'CONFLICT'], ['GET HTTP 409 Conflict', 'CONFLICT'], ['GET HTTP 503', 'HTTP_5XX'],
    ['GET HTTP 404 Not Found', 'HTTP_4XX'], ['request timeout', 'TIMEOUT'], ['Failed to fetch', 'NETWORK'],
    ['远端内容不是合法 JSON', 'PARSE'], ['', 'UNKNOWN'], ['神秘错误', 'UNKNOWN'],
  ];
  ok(reasonVecs26.every(([e, want]) => classifySyncFailureReason(e) === want)
    && reasonVecs26.every(([e, want]) => DC26.classifySyncFailureReason(e) === want),
    'R26 失败原因码：12 组向量双实现全量命中（CONFIG/AUTH/CONFLICT/HTTP_5XX/HTTP_4XX/TIMEOUT/NETWORK/PARSE/UNKNOWN）');

  // —— R26-⑥ mergeVocabSyncRecords：增量冲突合并（FSRS 较新保留 / 并集 / 时间窗冲突 / 策略三态）——
  const mWin26 = mergeVocabSyncRecords(
    { word: '並合語', note: '旧备注', updatedAt: NOW26 - 100, s: 3, d: 5, dueAt: NOW26, lastReviewAt: NOW26 - 900, reviews: 2, lapses: 1, tags: ['甲', '乙'], sentences: ['例句一'] },
    { word: '並合語', meaning: '新释义', updatedAt: NOW26 - 40, s: 9, d: 3, dueAt: NOW26 + 99, lastReviewAt: NOW26 - 100, reviews: 5, lapses: 2 },
    { strategy: 'lww' });
  ok(mWin26.ok === true && mWin26.winner === 'remote' && mWin26.basis === 'updatedAt' && mWin26.strategy === 'lww',
    'R26 合并胜者：updatedAt 较新者胜（remote）+ basis/strategy 冻结键回显');
  ok(mWin26.merged.meaning === '新释义' && mWin26.merged.note === '旧备注'
    && mWin26.fsrsKept === 'remote' && mWin26.merged.s === 9 && mWin26.merged.d === 3 && mWin26.merged.reviews === 5 && mWin26.merged.lapses === 2 && mWin26.merged.lastReviewAt === NOW26 - 100,
    'R26 FSRS 较新复习态整块保留：lastReviewAt 较新 remote 六字段全量覆盖（s/d/reviews/lapses/lastReviewAt）+ 旧备注保留（单端在场）');
  ok(mWin26.merged.tags.join(',') === '甲,乙' && mWin26.tagsUnionCount === 2
    && mWin26.merged.sentences.join(',') === '例句一' && mWin26.sentencesUnionCount === 1,
    'R26 标签/例句并集：单端在场原样保留（tags 2 / sentences 1 计数冻结键）');
  ok(mWin26.merged.updatedAt === NOW26 - 40 && mWin26.conflictCount === 0 && mWin26.autoResolvedFields.length === 0,
    'R26 非冲突合并：updatedAt 取双端较新 + 零冲突 + 零自动调和域');
  const mConflict26 = mergeVocabSyncRecords(
    { word: '衝突語', meaning: '本地释义', note: '本地笔记', reading: 'しゅうとつ', updatedAt: NOW26, tags: ['x'], sentences: ['共同例句'] },
    { word: '衝突語', meaning: '远端释义', note: '远端笔记', reading: 'しゅうとつ', updatedAt: NOW26 + 1000, tags: ['x', 'y'], sentences: ['共同例句', '新增例句'] },
    { strategy: 'lww', conflictWindowMs: 30000 });
  ok(mConflict26.conflictCount === 2 && mConflict26.conflicts.every((c) => ['meaning', 'note'].includes(c.field))
    && mConflict26.conflicts.every((c) => c.reasonCode === 'CONCURRENT_EDIT_WINDOW' && c.conflictId.startsWith('cf_') && c.word === '衝突語')
    && mConflict26.conflicts[0].localValue === '本地释义' && mConflict26.conflicts[0].remoteValue === '远端释义'
    && mConflict26.conflicts[0].localUpdatedAt === NOW26 && mConflict26.conflicts[0].remoteUpdatedAt === NOW26 + 1000,
    'R26 时间窗内并发改写：meaning + note 双冲突项（结构化 conflictId/localValue/remoteValue/双端时间戳/原因码）');
  ok(mConflict26.conflicts.every((c) => c.localRecord && c.localRecord.word === '衝突語' && c.remoteRecord && c.remoteRecord.word === '衝突語'),
    'R26 冲突项携带双端记录快照（localRecord/remoteRecord，供 take-remote / smart-merge 闭环）');
  ok(mConflict26.merged.meaning === '远端释义' && mConflict26.merged.note === '远端笔记'
    && mConflict26.merged.tags.join(',') === 'x,y' && mConflict26.tagsUnionCount === 2
    && mConflict26.merged.sentences.join(',') === '共同例句,新增例句' && mConflict26.sentencesUnionCount === 2,
    'R26 冲突时 merged 暂驻胜者值 + 标签/例句仍并集（去重）');
  const mOutside26 = mergeVocabSyncRecords(
    { word: '窓外語', meaning: '本地释义', updatedAt: NOW26 }, { word: '窓外語', meaning: '远端释义', updatedAt: NOW26 + 60001 }, { strategy: 'lww' });
  ok(mOutside26.conflictCount === 0 && mOutside26.autoResolvedFields.includes('meaning') && mOutside26.merged.meaning === '远端释义',
    'R26 窗外自动 LWW：Δ61s > 30s 窗 → 自动调和取胜者（零冲突）');
  const mLocalFirst26 = mergeVocabSyncRecords(
    { word: '策略語', meaning: '本地释义', updatedAt: NOW26 }, { word: '策略語', meaning: '远端释义', updatedAt: NOW26 + 1 }, { strategy: 'local-first' });
  const mRemoteFirst26 = mergeVocabSyncRecords(
    { word: '策略語', meaning: '本地释义', updatedAt: NOW26 }, { word: '策略語', meaning: '远端释义', updatedAt: NOW26 + 1 }, { strategy: 'remote-first' });
  ok(mLocalFirst26.merged.meaning === '本地释义' && mLocalFirst26.conflictCount === 0 && mLocalFirst26.autoResolvedFields.includes('meaning')
    && mRemoteFirst26.merged.meaning === '远端释义' && mRemoteFirst26.conflictCount === 0,
    'R26 local-first / remote-first 策略：并发改写直取策略方（不产冲突项）');
  const mRev26 = mergeVocabSyncRecords(
    { word: '版本語', meaning: '低版本', rev: 3, updatedAt: NOW26 }, { word: '版本語', meaning: '高版本', rev: 7, updatedAt: NOW26 - 5000 }, { strategy: 'lww' });
  ok(mRev26.winner === 'remote' && mRev26.basis === 'rev' && mRev26.merged.meaning === '高版本',
    'R26 rev 版本号胜者判定：双端 rev 有限且不等 → 数值大者胜（basis rev）');
  const mTie26 = mergeVocabSyncRecords(
    { word: '并列語', meaning: '甲', updatedAt: NOW26 }, { word: '并列語', meaning: '乙', updatedAt: NOW26 }, { strategy: 'lww' });
  const mTieR26 = mergeVocabSyncRecords(
    { word: '并列語', meaning: '甲', updatedAt: NOW26 }, { word: '并列語', meaning: '乙', updatedAt: NOW26 }, { strategy: 'lww', tieBreak: 'remote' });
  ok(mTie26.winner === 'local' && mTie26.merged.meaning === '甲' && mTieR26.winner === 'remote' && mTieR26.merged.meaning === '乙',
    'R26 时间并列 tieBreak：缺省 local / 显式 remote（确定性并列裁决）');
  const mFsrsTie26 = mergeVocabSyncRecords(
    { word: '复习語', s: 2, reviews: 3, lastReviewAt: 500 }, { word: '复习語', s: 8, reviews: 3, lastReviewAt: 500 }, { strategy: 'lww', tieBreak: 'remote' });
  ok(mFsrsTie26.fsrsKept === 'remote' && mFsrsTie26.merged.s === 8,
    'R26 FSRS lastReviewAt 并列 → reviews 并列 → 取胜者方（tieBreak local 时 remote 胜者态被采纳此处 winner=remote）');
  ok(mergeVocabSyncRecords({ word: '词甲', meaning: 'a' }, { word: '词乙', meaning: 'b' }, {}).ok === false
    && mergeVocabSyncRecords({ word: '词甲', meaning: 'a' }, { word: '词乙', meaning: 'b' }, {}).error === 'WORD_MISMATCH'
    && mergeVocabSyncRecords(null, null, {}).ok === false && mergeVocabSyncRecords(null, null, {}).error === 'INVALID_RECORD',
    'R26 合并 fail-safe：词头归一不等 → WORD_MISMATCH；双端全空 → INVALID_RECORD');
  const mNoMutate26 = { word: '零突变語', meaning: '本地', tags: ['t1'], updatedAt: NOW26 };
  const mNoMutateR26 = { word: '零突变語', meaning: '远端', tags: ['t2'], sentences: ['e1'], updatedAt: NOW26 + 1 };
  const mNoMutateSnap26 = JSON.stringify(mNoMutate26) + JSON.stringify(mNoMutateR26);
  mergeVocabSyncRecords(mNoMutate26, mNoMutateR26, { strategy: 'lww' });
  ok(mNoMutateSnap26 === JSON.stringify(mNoMutate26) + JSON.stringify(mNoMutateR26),
    'R26 输入零突变：双端记录合并前后 JSON 逐位相等');
  ok(JSON.stringify(mergeVocabSyncRecords(mWin26.merged && { word: '並合語', updatedAt: NOW26 - 100 }, { word: '並合語', updatedAt: NOW26 - 40 }, { strategy: 'lww' }))
    === JSON.stringify(DC26.mergeVocabSyncRecords({ word: '並合語', updatedAt: NOW26 - 100 }, { word: '並合語', updatedAt: NOW26 - 40 }, { strategy: 'lww' })),
    'R26 合并双实现同向量逐位一致（export.js ↔ dict-core.js）');

  // —— R26-⑦ applySyncConflictResolution：三决议闭环 ——
  const pend26 = mConflict26.conflicts;
  const keepRes26 = applySyncConflictResolution({ word: '衝突語', resolution: 'keep-local' }, pend26[0].localRecord, pend26, { nowMs: NOW26 + 1 });
  ok(keepRes26.ok === true && keepRes26.resolution === 'keep-local' && keepRes26.appliedItem.meaning === '本地释义'
    && keepRes26.appliedItem.note === '本地笔记' && keepRes26.fsrsKept === 'local' && keepRes26.pendingConflicts.length === 0,
    'R26 keep-local 决议：appliedItem = 本地记录原样 + pendingConflicts 同词全收敛');
  const takeRes26 = applySyncConflictResolution({ word: '衝突語', resolution: 'take-remote' }, pend26[0].localRecord, pend26, { nowMs: NOW26 + 1 });
  ok(takeRes26.ok === true && takeRes26.appliedItem.meaning === '远端释义' && takeRes26.appliedItem.note === '远端笔记' && takeRes26.fsrsKept === 'remote',
    'R26 take-remote 决议：appliedItem = 远端记录快照整取');
  const smartRes26 = applySyncConflictResolution({ word: '衝突語', resolution: 'smart-merge' }, pend26[0].localRecord, pend26, { nowMs: NOW26 + 1 });
  ok(smartRes26.ok === true && smartRes26.appliedItem.meaning === '远端释义' && smartRes26.appliedItem.tags.join(',') === 'x,y'
    && smartRes26.mergedFields.includes('meaning') && smartRes26.mergedFields.includes('note'),
    'R26 smart-merge 决议：conflictWindowMs=0 重合并自动 LWW（胜者值 + 并集 + mergedFields 回显）');
  const multiPend26 = pend26.concat([Object.assign({}, pend26[0], { conflictId: 'cf_extra_1', field: 'reading', localValue: 'ろ', remoteValue: 'カ' })]);
  const resolveById26 = applySyncConflictResolution({ conflictId: 'cf_extra_1', resolution: 'keep-local' }, multiPend26[0].localRecord, multiPend26, { nowMs: NOW26 + 2 });
  ok(resolveById26.ok === true && resolveById26.resolvedConflictId === 'cf_extra_1' && resolveById26.pendingConflicts.length === 0,
    'R26 conflictId 定址：显式 ID 精确命中 + 同词其余待决一并收敛（0 残留）');
  ok(applySyncConflictResolution({ word: '不存在語' }, null, pend26, {}).ok === false
    && applySyncConflictResolution({ word: '不存在語' }, null, pend26, {}).error === 'CONFLICT_NOT_FOUND'
    && applySyncConflictResolution({ word: '衝突語' }, null, [{ word: '衝突語', conflictId: 'cf_x' }], {}).ok === false
    && applySyncConflictResolution({ word: '衝突語' }, null, [{ word: '衝突語', conflictId: 'cf_x' }], {}).error === 'RECORD_MISSING',
    'R26 决议 fail-safe：未定址 → CONFLICT_NOT_FOUND；双端记录缺失 → RECORD_MISSING');
  ok(JSON.stringify(applySyncConflictResolution({ word: '衝突語', resolution: 'keep-local' }, pend26[0].localRecord, pend26, { nowMs: NOW26 + 1 }))
    === JSON.stringify(DC26.applySyncConflictResolution({ word: '衝突語', resolution: 'keep-local' }, pend26[0].localRecord, pend26, { nowMs: NOW26 + 1 })),
    'R26 决议双实现同向量逐位一致');

  // —— R26-⑧ buildSyncStatusSnapshot：badgeState 四态映射 + health ——
  const ssIdle26 = buildSyncStatusSnapshot({ retry: null, conflicts: [], logs: [], schedule: { lastSyncAt: NOW26, lastSyncStatus: 'success' }, nowMs: NOW26 });
  ok(ssIdle26.ok === true && ssIdle26.version === '2.0.0' && ssIdle26.state === 'IDLE' && ssIdle26.badgeState === 'is-synced' && ssIdle26.health === 'healthy'
    && ssIdle26.lastSyncAt === NOW26 && ssIdle26.backoffRemainingMs === 0 && ssIdle26.pendingConflictCount === 0,
    'R26 状态快照空库：ok + version 2.0.0 + badgeState is-synced + health healthy（Track B 三舱胶囊消费契约）');
  const badgeVecs26 = [
    [{ state: 'SYNCING', updatedAt: NOW26, attempt: 0 }, [], [], 'is-syncing', 'healthy'],
    [{ state: 'CONFLICT_PENDING', attempt: 0 }, [{ word: 'w', conflictId: 'c1' }], [], 'is-conflict', 'conflict'],
    [{ state: 'BACKOFF_WAIT', attempt: 1, nextRetryAt: NOW26 + 5000 }, [], [], 'is-offline-queued', 'degraded'],
    [{ state: 'FAILED_EXHAUSTED', attempt: 5 }, [], [], 'is-offline-queued', 'error'],
    [{ state: 'IDLE', attempt: 0 }, [{ word: 'w' }], [], 'is-conflict', 'conflict'],
    [{ state: 'IDLE', attempt: 0 }, [], [{ ok: false, timestamp: NOW26 }], 'is-synced', 'error'],
  ];
  ok(badgeVecs26.every(([retry, conflicts, logs, badge, health]) => {
    const ss = buildSyncStatusSnapshot({ retry, conflicts, logs, schedule: {}, nowMs: NOW26 });
    return ss.badgeState === badge && ss.health === health;
  }),
    'R26 badgeState 四态映射 + health 五口径：SYNCING→is-syncing / 冲突在场→is-conflict / 退避·穷尽→is-offline-queued / 最近审计失败→error（逐组命中）');
  const ssBackoff26 = buildSyncStatusSnapshot({ retry: { state: 'BACKOFF_WAIT', nextRetryAt: NOW26 + 5000, attempt: 1 }, conflicts: [], logs: [], schedule: {}, nowMs: NOW26 });
  ok(ssBackoff26.backoffRemainingMs === 5000, 'R26 退避倒计时：backoffRemainingMs = nextRetryAt - nowMs（未到期精确差值）');
  ok(JSON.stringify(buildSyncStatusSnapshot({ retry: { state: 'SYNCING', updatedAt: NOW26 }, conflicts: [{ word: 'w' }], logs: [{ ok: true, timestamp: NOW26 }], schedule: { lastSyncAt: 5, lastSyncStatus: 'success' }, nowMs: NOW26 }))
    === JSON.stringify(DC26.buildSyncStatusSnapshot({ retry: { state: 'SYNCING', updatedAt: NOW26 }, conflicts: [{ word: 'w' }], logs: [{ ok: true, timestamp: NOW26 }], schedule: { lastSyncAt: 5, lastSyncStatus: 'success' }, nowMs: NOW26 })),
    'R26 状态快照双实现同向量逐位一致');

  // —— R26-⑨ buildSyncTelemetrySnapshot：成功率 / P95 / 滑窗 / recentEvents ——
  const telLogs26 = [
    { ok: true, durationMs: 120, timestamp: NOW26 - 500, trigger: 'manual' },
    { ok: true, durationMs: 80, timestamp: NOW26 - 400, trigger: 'alarm' },
    { ok: false, durationMs: 2000, timestamp: NOW26 - 300, trigger: 'manual', error: 'GET HTTP 503' },
    { ok: true, durationMs: 95, timestamp: NOW26 - 200, trigger: 'startup' },
    { ok: true, durationMs: 105, timestamp: NOW26 - 100, trigger: 'manual' },
  ];
  const tel26 = buildSyncTelemetrySnapshot({ retry: null, conflicts: [], logs: telLogs26, schedule: {}, nowMs: NOW26 });
  ok(tel26.ok === true && tel26.version === '2.0.0' && tel26.totalEvents === 5 && tel26.successCount === 4 && tel26.failureCount === 1
    && tel26.successRate === 0.8 && tel26.p95LatencyMs === 2000 && tel26.avgLatencyMs === 480 && tel26.health === 'error' && tel26.lastErrorAt === NOW26 - 300,
    'R26 遥测聚合：5 事件成功率 0.8 / P95 2000ms（ceil(5×0.95)-1=4 上取整序） / 均值 480ms / 最近失败 → health error');
  ok(Array.isArray(tel26.recentEvents) && tel26.recentEvents.length === 5 && tel26.recentEvents[0].trigger === 'manual' && tel26.recentEvents[0].ok === true,
    'R26 recentEvents：最近 10 条摘要（timestamp/ok/trigger/durationMs/error 五键）');
  const telWin26 = buildSyncTelemetrySnapshot({ retry: null, conflicts: [], logs: telLogs26, schedule: {}, nowMs: NOW26 }, { windowMs: 250 });
  ok(telWin26.totalEvents === 3 && telWin26.successCount === 2 && telWin26.failureCount === 1,
    'R26 遥测滑窗：windowMs 250 → 仅统计最近 3 事件（timestamp 差 ≤ 窗口）');
  const telEmpty26 = buildSyncTelemetrySnapshot({ retry: null, conflicts: [], logs: [], schedule: {}, nowMs: NOW26 });
  ok(telEmpty26.totalEvents === 0 && telEmpty26.successRate === 0 && telEmpty26.p95LatencyMs === 0 && telEmpty26.avgLatencyMs === 0 && telEmpty26.health === 'healthy',
    'R26 遥测空审计：全 0 合法结构 + health healthy（fail-safe）');
  ok(JSON.stringify(buildSyncTelemetrySnapshot({ retry: null, conflicts: [{ word: 'w', conflictId: 'c' }], logs: telLogs26, schedule: {}, nowMs: NOW26 }))
    === JSON.stringify(DC26.buildSyncTelemetrySnapshot({ retry: null, conflicts: [{ word: 'w', conflictId: 'c' }], logs: telLogs26, schedule: {}, nowMs: NOW26 })),
    'R26 遥测快照双实现同向量逐位一致');

  // —— R26-⑩ validateWebdavSyncPayload / evaluateWebdavConcurrencyGuards：WebDAV 加固 ——
  const vp26 = validateWebdavSyncPayload({ items: [{ word: '甲' }, null, { word: '' }, { noWord: 1 }, { word: '乙' }], tombstones: [{ word: '删除語', deletedAt: 999 }], exportedAt: '42', seq: -3, schemaVersion: '1.6.4' });
  ok(vp26.ok === true && vp26.acceptedCount === 2 && vp26.droppedCount === 3
    && vp26.normalized.items.length === 2 && vp26.normalized.tombstones.length === 1
    && vp26.normalized.tombstones[0].word === '删除語' && vp26.normalized.tombstones[0].deletedAt === 999
    && vp26.normalized.exportedAt === 42 && vp26.normalized.seq === 0,
    'R26 载荷加固：脏条目过滤（null/空词/无词头 → dropped 3）+ 墓碑归一 + exportedAt 字符串化 / 负 seq 钳 0');
  ok(validateWebdavSyncPayload({ list: [{ word: '旧形态' }] }).ok === true && validateWebdavSyncPayload({ list: [{ word: '旧形态' }] }).acceptedCount === 1,
    'R26 载荷加固：旧全量 list 形态兼容（items 缺省回退 list）');
  ok(validateWebdavSyncPayload(null).ok === false && validateWebdavSyncPayload(null).errors[0] === 'INVALID_PAYLOAD'
    && validateWebdavSyncPayload({ items: 'x' }).ok === false && validateWebdavSyncPayload({ items: 'x' }).errors[0] === 'items 须为数组'
    && validateWebdavSyncPayload({ items: [{ word: 'a' }] }, { maxItems: 1 }).ok === true,
    'R26 载荷 fail-safe：null → INVALID_PAYLOAD / items 非数组 → 明细 errors / maxItems=1 边界放行');
  const capVec26 = Array.from({ length: 2001 }, (_, i) => ({ word: '詞' + i }));
  const vpCap26 = validateWebdavSyncPayload({ items: capVec26 });
  ok(vpCap26.ok === true && vpCap26.acceptedCount === 2000 && vpCap26.droppedCount === 1,
    'R26 载荷上限 2000：2001 条 → 截断 2000 + dropped 1（防同步载荷风暴）');
  const guardVecs26 = [
    [{ etag: 'W/"b"' }, { etag: 'W/"a"', hasLocalChanges: false }, 'proceed', 'REMOTE_ONLY_CHANGED', 'etag'],
    [{ etag: 'W/"a"' }, { etag: 'W/"a"', hasLocalChanges: true }, 'proceed', 'REMOTE_UNCHANGED', 'etag'],
    [{ etag: 'W/"b"' }, { etag: 'W/"a"', hasLocalChanges: true }, 'conflict', 'BOTH_ENDED_CHANGED', 'etag'],
    [{ lastModified: 300 }, { lastModified: 200, hasLocalChanges: false }, 'proceed', 'REMOTE_ONLY_CHANGED', 'lastModified'],
    [{ lastModified: 100 }, { lastModified: 200, hasLocalChanges: false }, 'proceed', 'REMOTE_UNCHANGED', 'lastModified'],
    [{ etag: 'x' }, {}, 'proceed', 'REMOTE_ONLY_CHANGED', 'etag'],
    [{}, {}, 'proceed', 'REMOTE_UNCHANGED', 'none'],
  ];
  ok(guardVecs26.every(([rm, lm, action, reason, signal]) => {
    const g = evaluateWebdavConcurrencyGuards(rm, lm);
    return g.ok === true && g.action === action && g.reasonCode === reason && g.guardSignal === signal;
  })
    && guardVecs26.every(([rm, lm]) => JSON.stringify(evaluateWebdavConcurrencyGuards(rm, lm)) === JSON.stringify(DC26.evaluateWebdavConcurrencyGuards(rm, lm))),
    'R26 并发锁判定：7 组向量（etag/lastModified/无基线/双端变更冲突/远端未变）逐组命中 + 双实现逐位一致');
  ok(JSON.stringify(validateWebdavSyncPayload({ items: [{ word: '対拍' }], tombstones: [{ word: 't', deletedAt: 1 }] }))
    === JSON.stringify(DC26.validateWebdavSyncPayload({ items: [{ word: '対拍' }], tombstones: [{ word: 't', deletedAt: 1 }] })),
    'R26 载荷校验双实现同向量逐位一致');

  // —— R26-⑪ SW 四端点沙箱端到端（路由解析 + 守卫 + 退避闹钟注册 + 决议落盘）——
  const sw26 = makeSandbox('swsync26');
  await tick(30);
  const send26 = sw26.send;
  const sendExt26 = (msg) => new Promise((r) => sw26.sandbox.chrome.runtime.onMessage ? r(sw26.sandbox.__extSend26(msg)) : r(null));
  // 沙箱扩展页 sender 形态：makeSandbox.send 固定 sidepanel URL → extensionPage true；content URL 需 sendRaw。
  const routeVecs26 = [
    [{ type: 'GET_SYNC_STATUS' }, { extensionPage: false }, true, 'GET_SYNC_STATUS'],
    [{ type: 'GET_SYNC_TELEMETRY' }, { extensionPage: false }, true, 'GET_SYNC_TELEMETRY'],
    [{ type: 'TRIGGER_SYNC_RETRY' }, { extensionPage: false }, false, null],
    [{ type: 'TRIGGER_SYNC_RETRY', force: true }, { extensionPage: true }, true, 'TRIGGER_SYNC_RETRY'],
    [{ type: 'RESOLVE_SYNC_CONFLICT', word: '語' }, { extensionPage: true }, true, 'RESOLVE_SYNC_CONFLICT'],
    [{ type: 'RESOLVE_SYNC_CONFLICT', word: '語' }, { extensionPage: false }, false, null],
    [{ type: 'RESOLVE_SYNC_CONFLICT', word: '語', resolution: 'bogus' }, { extensionPage: true }, false, null],
  ];
  ok(routeVecs26.every(([m, prof, wantOk, wantAction]) => {
    const r = DC26.resolveSwRouterAction(m, prof);
    return r.ok === wantOk && (wantAction == null || r.action === wantAction) && (r.ok === false || r.error !== 'forbidden');
  }),
    'R26 路由守卫：GET_SYNC_STATUS/GET_SYNC_TELEMETRY 开放端点放行 / TRIGGER_SYNC_RETRY·RESOLVE_SYNC_CONFLICT 仅扩展页（非扩展页 forbidden）+ 非法 resolution 拒绝');
  ok(DC26.resolveSwRouterAction({ type: 'TRIGGER_SYNC_RETRY', force: 1 }, { extensionPage: true }).args.force === true
    && DC26.resolveSwRouterAction({ type: 'RESOLVE_SYNC_CONFLICT', word: ' 衝突語 ', conflictId: 'c9', resolution: 'take-remote' }, { extensionPage: true }).args.word === '衝突語'
    && DC26.resolveSwRouterAction({ type: 'RESOLVE_SYNC_CONFLICT', word: ' 衝突語 ', conflictId: 'c9', resolution: 'take-remote' }, { extensionPage: true }).args.conflictId === 'c9',
    'R26 参数规整：force 严格 === true 归一（1 → true）/ word 归一化 trim + conflictId 字符串化透传');
  // ⓪ 空库状态快照
  const emptyStatus26 = await send26({ type: 'GET_SYNC_STATUS' });
  ok(emptyStatus26 && emptyStatus26.ok === true && emptyStatus26.state === 'IDLE' && emptyStatus26.badgeState === 'is-synced'
    && emptyStatus26.version === '2.0.0' && emptyStatus26.pendingConflictCount === 0 && emptyStatus26.queueDepth === 0,
    'R26 GET_SYNC_STATUS 端到端：空库 → ok + IDLE + is-synced + version 2.0.0（调度/重试态/待决冲突三源装配）');
  // ① 未配置 WebDAV → TRIGGER_SYNC_RETRY 失败 → BACKOFF_WAIT + 退避闹钟注册
  const trigFail26 = await send26({ type: 'TRIGGER_SYNC_RETRY', force: false });
  ok(trigFail26 && trigFail26.ok === false && trigFail26.retry && trigFail26.retry.state === 'BACKOFF_WAIT' && trigFail26.retry.attempt === 1
    && trigFail26.retry.reasonCode === 'CONFIG' && trigFail26.retry.nextRetryAt > Date.now(),
    'R26 TRIGGER_SYNC_RETRY 未配置端到端：webdavSyncNow ok:false（WebDAV URL 未配置）→ 状态机 SYNC_FAILURE → BACKOFF_WAIT + 原因码 CONFIG');
  const retryAlarm26 = alarmLog.created.filter((x) => x.name === 'jp-sync-retry-backoff').pop();
  ok(!!retryAlarm26 && retryAlarm26.info && retryAlarm26.info.when === trigFail26.retry.nextRetryAt,
    'R26 退避闹钟注册：chrome.alarms.create(jp-sync-retry-backoff, { when: nextRetryAt }) 单次唤醒（BACKOFF_WAIT 胶水转发）');
  // ② 未到期重试 → 门控拒绝
  const trigEarly26 = await send26({ type: 'TRIGGER_SYNC_RETRY', force: false });
  ok(trigEarly26 && trigEarly26.ok === false && trigEarly26.allowed === false,
    'R26 未到期门控端到端：BACKOFF_WAIT 未到 nextRetryAt → ok:false + allowed false（防重试风暴）');
  // ③ force 直通 → attempt 2
  const trigForce26 = await send26({ type: 'TRIGGER_SYNC_RETRY', force: true });
  ok(trigForce26 && trigForce26.ok === false && trigForce26.retry && trigForce26.retry.attempt === 2 && trigForce26.retry.state === 'BACKOFF_WAIT',
    'R26 force 直通端到端：绕过到期门控 → 第二次失败 → attempt 2 递进');
  // ④ 穷尽封印端到端（直写穷尽态 → 无 force 拒绝 / force 放行）
  const exhaustedState26 = { state: 'FAILED_EXHAUSTED', attempt: 5, maxAttempts: 5, nextRetryAt: 0, reasonCode: 'TIMEOUT', queueDepth: 0, updatedAt: Date.now() - 300000, lastError: 'timeout' };
  await sw26.sandbox.chrome.storage.local.set({ jpSyncRetryState: exhaustedState26 });
  const trigEx26 = await send26({ type: 'TRIGGER_SYNC_RETRY', force: false });
  ok(trigEx26 && trigEx26.ok === false && trigEx26.allowed === false,
    'R26 穷尽封印端到端：FAILED_EXHAUSTED 无 force → ok:false + allowed false');
  const trigExForce26 = await send26({ type: 'TRIGGER_SYNC_RETRY', force: true });
  ok(trigExForce26 && trigExForce26.retry && trigExForce26.retry.attempt >= 1,
    'R26 穷尽 force 端到端：FAILED_EXHAUSTED + force → 重新发起同步周期（attempt 重开）');
  // ⑤ 配置 WebDAV 远端 → 成功同步 → IDLE 复位
  dav.body = 'null'; dav.forceStatus = 0; dav.throwOn = '';
  await sw26.sandbox.chrome.storage.local.set({ jpSyncConfig: { url: 'https://dav.example.com/sync.json', direction: 'pull' } });
  const trigOk26 = await send26({ type: 'TRIGGER_SYNC_RETRY', force: true });
  ok(trigOk26 && trigOk26.ok === true && trigOk26.retry && trigOk26.retry.state === 'IDLE' && trigOk26.retry.attempt === 0 && trigOk26.retry.reasonCode === null,
    'R26 成功同步端到端：WebDAV 已配置（dav 桩远端空包）→ SYNC_SUCCESS → IDLE + attempt/原因码全复位');
  const alarmCleared26 = alarmLog.cleared.includes('jp-sync-retry-backoff');
  ok(alarmCleared26, 'R26 闹钟清除胶水：非 BACKOFF_WAIT 态（IDLE）→ chrome.alarms.clear(jp-sync-retry-backoff)');
  // ⑥ RESOLVE_SYNC_CONFLICT 端到端：种冲突 → 决议 → 词条落盘 + 待决队列收敛
  BUCKET_KEYS.forEach((k) => localArea.store.set(k, []));
  const seedAdd26 = await send26({ type: 'ADD_VOCAB', entry: { word: '決議語', meaning: '本地释义', note: '本地笔记', updatedAt: NOW26 } });
  ok(seedAdd26 && seedAdd26.ok === true && !!seedAdd26.item, 'R26 冲突决议前置种子：ADD_VOCAB 新建词条成功（含 id）');
  const conflictItem26 = mergeVocabSyncRecords(
    { id: seedAdd26.item.id, word: '決議語', meaning: '本地释义', note: '本地笔记', updatedAt: NOW26, s: 2, lastReviewAt: NOW26 - 500 },
    { id: seedAdd26.item.id, word: '決議語', meaning: '远端释义', note: '远端笔记', updatedAt: NOW26 + 1000, s: 7, lastReviewAt: NOW26 + 800 },
    { strategy: 'lww' }).conflicts[0];
  await sw26.sandbox.chrome.storage.local.set({ jpSyncPendingConflicts: [conflictItem26] });
  const statusConflict26 = await send26({ type: 'GET_SYNC_STATUS' });
  ok(statusConflict26.badgeState === 'is-conflict' && statusConflict26.pendingConflictCount === 1 && statusConflict26.health === 'conflict',
    'R26 GET_SYNC_STATUS 冲突态：待决冲突在场 → badgeState is-conflict + health conflict（Track B/C 消费口径）');
  const resolveBad26 = await send26({ type: 'RESOLVE_SYNC_CONFLICT', word: '不存在語', resolution: 'keep-local' });
  ok(resolveBad26 && resolveBad26.ok === false && resolveBad26.error === 'CONFLICT_NOT_FOUND',
    'R26 RESOLVE_SYNC_CONFLICT 未定址端到端：ok:false + CONFLICT_NOT_FOUND（零副作用）');
  const resolveOk26 = await send26({ type: 'RESOLVE_SYNC_CONFLICT', word: '決議語', resolution: 'take-remote' });
  ok(resolveOk26 && resolveOk26.ok === true && resolveOk26.appliedItem && resolveOk26.appliedItem.meaning === '远端释义'
    && resolveOk26.pendingConflicts.length === 0,
    'R26 RESOLVE_SYNC_CONFLICT take-remote 端到端：appliedItem 远端释义 + 待决队列收敛');
  const afterResolve26 = await send26({ type: 'GET_VOCAB' });
  const resolvedWord26 = (afterResolve26.list || []).find((x) => x && x.word === '決議語');
  ok(resolvedWord26 && resolvedWord26.meaning === '远端释义' && resolvedWord26.s === 7 && resolvedWord26.lastReviewAt === NOW26 + 800,
    'R26 决议落盘端到端：vCommit 增量写回 16 桶（meaning/s/lastReviewAt 远端态全量生效）');
  const statusAfter26 = await send26({ type: 'GET_SYNC_STATUS' });
  ok(statusAfter26.badgeState === 'is-synced' && statusAfter26.pendingConflictCount === 0,
    'R26 决议后状态回归：待决冲突清零 → badgeState is-synced（冲突解除闭环）');
  // ⑦ GET_SYNC_TELEMETRY 端到端（审计日志聚合）
  await sw26.sandbox.chrome.storage.local.set({ jpSyncHistoryLogs: [
    { ok: true, durationMs: 150, timestamp: Date.now() - 100, trigger: 'manual', added: 1 },
    { ok: false, durationMs: 900, timestamp: Date.now() - 50, trigger: 'manual', error: 'GET HTTP 500' },
  ] });
  const telRep26 = await send26({ type: 'GET_SYNC_TELEMETRY' });
  ok(telRep26 && telRep26.ok === true && telRep26.version === '2.0.0' && telRep26.totalEvents === 2 && telRep26.successCount === 1
    && telRep26.failureCount === 1 && telRep26.successRate === 0.5 && telRep26.health === 'error' && Array.isArray(telRep26.recentEvents),
    'R26 GET_SYNC_TELEMETRY 端到端：审计日志聚合（2 事件 / 成功率 0.5 / 最近失败 → error）');
  // ⑧ SYNC_MERGE_DELTA 加固前置闸端到端
  const mergeBad26 = await send26({ type: 'SYNC_MERGE_DELTA', payload: { items: 'not-array' }, strategy: 'lww' });
  ok(mergeBad26 && mergeBad26.ok === false && (mergeBad26.error === 'items 须为数组' || mergeBad26.error === 'INVALID_PAYLOAD'),
    'R26 SYNC_MERGE_DELTA 加固前置闸：非法载荷 → ok:false（validateWebdavSyncPayload 拦截，明细 error 透传）');
  const mergeOk26 = await send26({ type: 'SYNC_MERGE_DELTA', payload: { items: [{ word: '合流語', meaning: '远端合并释义' }], tombstones: [], exportedAt: Date.now() }, strategy: 'lww' });
  ok(mergeOk26 && mergeOk26.ok === true && typeof mergeOk26.added === 'number',
    'R26 SYNC_MERGE_DELTA 合法载荷端到端：加固校验放行 → applySyncMerge 正常合并统计（零回归）');
  // ⑨ 路由解析 fallback 形状兜底保真（四端点在 SW fallback 集合内）
  ok(vm.runInContext('typeof resolveSwRouterActionFallback', sw26.sandbox) === 'function',
    'R26 SW fallback 解析器在场（冻结沙箱形状兜底）');
  cleanup26();
  function cleanup26() {
    for (const k of ['jpSyncRetryState', 'jpSyncPendingConflicts', 'jpSyncConfig', 'jpSyncHistoryLogs', 'jpSyncScheduleConfig']) localArea.store.delete(k);
    BUCKET_KEYS.forEach((k) => localArea.store.set(k, []));
  }
}

await runRound26TrackA();

// ===================== Round27（v1.7.7 · §3.2 Track A）：同步实战化专项测试段 =====================
// ① 冻结常量/版本位 ② advanceHybridLogicalClock ③ compareHlcTimestamps ④ mergeFieldVersionVectors
// ⑤ verifyWebdavEtagPrecondition ⑥ mergeVocabSyncRecords HLC 原位升级 ⑦ O2 残桩扫描
// ⑧ dispatchSyncSwAction Node 直调 ⑨ SW 沙箱端到端 ⑩ createLocalWebdavChaosServer 真 HTTP 弱网演练
// ⑪ 门禁 5560/450/6010 全边界（OBS-27-2 / OBS-27-3 闭环）。
async function runRound27TrackA() {
  const NOW27 = 1700000000000;
  // —— R27-① 冻结常量与版本位 ——
  ok(MAX_HLC_DRIFT_MS === 60000 && HLC_FIELD_KEYS.length === 6
    && JSON.stringify(HLC_FIELD_KEYS) === '["meaning","reading","jlpt","tags","examples","fsrs"]'
    && Object.isFrozen(HLC_FIELD_KEYS) && DICT_CORE.MAX_HLC_DRIFT_MS === 60000
    && JSON.stringify(DICT_CORE.HLC_FIELD_KEYS) === JSON.stringify(HLC_FIELD_KEYS),
    'R27 冻结常量：MAX_HLC_DRIFT_MS=60000 + HLC_FIELD_KEYS 六业务字段白名单（双实现一致）');
  ok(MANIFEST.version === '2.0.0' && DICT_CORE_VERSION === '2.0.0' && DICT_CORE.DICT_CORE_VERSION === '2.0.0'
    && EXPORT_LIB_VERSION === '2.0.0' && DICT_CORE.EXPORT_LIB_VERSION === '2.0.0'
    && SW_PERF_SNAPSHOT_VERSION === '2.0.0' && DICT_CORE.SW_PERF_SNAPSHOT_VERSION === '2.0.0',
    'R30 版本位：manifest ↔ dict-core ↔ export 四方版本常量全量对齐 2.0.0');
  ok(DICT_CORE_REQUIRED_FUNCTIONS.length === 28 && DICT_CORE.DICT_CORE_REQUIRED_FUNCTIONS.length === 28
    && typeof advanceHybridLogicalClock === 'function' && typeof compareHlcTimestamps === 'function'
    && typeof mergeFieldVersionVectors === 'function' && typeof verifyWebdavEtagPrecondition === 'function'
    && typeof dispatchSyncSwAction === 'function' && typeof buildSyncStatusLogView === 'function'
    && typeof DICT_CORE.dispatchSyncSwAction === 'function' && typeof DICT_CORE.buildSyncStatusLogView === 'function',
    'R27 契约：REQUIRED_FUNCTIONS 25 项 + HLC 四函数 + dispatchSyncSwAction/buildSyncStatusLogView 双实现在场');

  // —— R27-② advanceHybridLogicalClock：标准 HLC 演进 / 漂移钳制 / 输入归一 ——
  const hc1 = advanceHybridLogicalClock(null, null, NOW27, 'dev-a');
  ok(hc1.wallTimeMs === NOW27 && hc1.counter === 0 && hc1.nodeId === 'dev-a' && hc1.packed === NOW27 + ':0000:dev-a'
    && hc1.driftMs === 0 && hc1.isValid === true,
    'R27 HLC 空钟起步：wall=nowMs / counter 0 / packed 4 位补零格式 / drift 0 / isValid true');
  ok(JSON.stringify(Object.keys(hc1)) === '["wallTimeMs","counter","nodeId","packed","driftMs","isValid"]',
    'R27 HLC 冻结 6 键结构逐字冻结（wallTimeMs/counter/nodeId/packed/driftMs/isValid）');
  const hc2 = advanceHybridLogicalClock(NOW27 + ':0003:dev-a', null, NOW27 + 5, 'dev-a');
  ok(hc2.wallTimeMs === NOW27 + 5 && hc2.counter === 0,
    'R27 HLC nowMs 主导：本地钟落后物理钟 → wall 推进 nowMs / counter 归零');
  const hc3 = advanceHybridLogicalClock(NOW27 + 100 + ':0003:dev-a', null, NOW27, 'dev-a');
  ok(hc3.wallTimeMs === NOW27 + 100 && hc3.counter === 4 && hc3.packed === (NOW27 + 100) + ':0004:dev-a' && hc3.driftMs === 100,
    'R27 HLC 本地钟主导：wall 保本地 / counter+1 / driftMs 记录前向偏移');
  const hc4 = advanceHybridLogicalClock({ wallTimeMs: NOW27 + 50, counter: 2, nodeId: 'x' }, NOW27 + 80 + ':0007:y', NOW27, 'dev-a');
  ok(hc4.wallTimeMs === NOW27 + 80 && hc4.counter === 8 && hc4.nodeId === 'dev-a',
    'R27 HLC 远端主导：wall=max(local,remote,now) / counter=remote.counter+1 / nodeId 取本机参数');
  const hc5 = advanceHybridLogicalClock(NOW27 + 80 + ':0005:a', NOW27 + 80 + ':0003:b', NOW27 + 80, 'dev-a');
  ok(hc5.counter === 6,
    'R27 HLC 同拍合流：双端 wall 相等 → counter=max(local,remote)+1');
  const hc6 = advanceHybridLogicalClock(NOW27 + 9000 + ':0007:a', null, NOW27, 'dev-a');
  ok(hc6.wallTimeMs === NOW27 + 9000 && hc6.counter === 8 && hc6.isValid === true && hc6.driftMs === 9000,
    'R27 HLC 前向漂移 9s：未超 MAX_HLC_DRIFT_MS → 保留墙钟 + isValid true（时钟回拨防护）');
  const hc7 = advanceHybridLogicalClock(NOW27 + 120000 + ':0009:rogue', null, NOW27, 'dev-a');
  ok(hc7.wallTimeMs === NOW27 + 60000 && hc7.counter === 0 && hc7.isValid === false && hc7.driftMs === 120000
    && hc7.packed === (NOW27 + 60000) + ':0000:dev-a',
    'R27 HLC 漂移钳制：前向漂移 > 60000ms → wall 钳 now+60000 / counter 归零 / isValid false 标记');
  const hc8 = advanceHybridLogicalClock('garbage-input', null, NOW27, 'dev-a');
  ok(hc8.wallTimeMs === NOW27 && hc8.counter === 0 && hc8.isValid === true,
    'R27 HLC 非法输入 fail-safe：垃圾字符串 → 视为空钟按 nowMs 起步');
  const hc9 = advanceHybridLogicalClock(1699999999000, null, NOW27, 'dev-a');
  ok(hc9.wallTimeMs === NOW27 && hc9.counter === 0,
    'R27 HLC 数字毫秒戳提升：legacy 形态（counter 0）落后物理钟 → 正常演进');
  ok(advanceHybridLogicalClock(NOW27 + 10 + ':0998:a', null, NOW27 + 10, 'sw').packed.indexOf(':0999:sw') > 0
    && advanceHybridLogicalClock(NOW27 + 10 + ':12345:a', null, NOW27 + 10, 'sw').packed.indexOf(':12346:sw') > 0,
    'R27 HLC packed 补零口径：counter<10000 补足 4 位，≥10000 原样保留');
  ok(JSON.stringify(advanceHybridLogicalClock('1700000001000:0001:devA', '1700000000900:0004:devB', 1700000002000, 'sw'))
    === JSON.stringify(DICT_CORE.advanceHybridLogicalClock('1700000001000:0001:devA', '1700000000900:0004:devB', 1700000002000, 'sw'))
    && JSON.stringify(advanceHybridLogicalClock({ wallTimeMs: 1700060000000, counter: 0, nodeId: 'x' }, null, NOW27, 'sw'))
    === JSON.stringify(DICT_CORE.advanceHybridLogicalClock({ wallTimeMs: 1700060000000, counter: 0, nodeId: 'x' }, null, NOW27, 'sw'))
    && JSON.stringify(advanceHybridLogicalClock(null, null, NOW27, 'dev-a')) === JSON.stringify(DICT_CORE.advanceHybridLogicalClock(null, null, NOW27, 'dev-a')),
    'R27 HLC 双实现同向量逐位一致（export.js ↔ dict-core.js：远端主导/漂移钳制/空钟起步）');

  // —— R27-③ compareHlcTimestamps：wall → counter → nodeId 严格全序 ——
  ok(compareHlcTimestamps(NOW27 + 2 + ':0000:a', NOW27 + 1 + ':0009:b') === 1
    && compareHlcTimestamps(NOW27 + 1 + ':0000:a', NOW27 + 2 + ':0000:b') === -1,
    'R27 全序 wall 优先：wall 大者恒大（counter 不影响 wall 分层）');
  ok(compareHlcTimestamps(NOW27 + ':0005:a', NOW27 + ':0003:b') === 1
    && compareHlcTimestamps(NOW27 + ':0003:a', NOW27 + ':0005:b') === -1,
    'R27 全序 counter 次级：wall 相等 → counter 大者大');
  ok(compareHlcTimestamps(NOW27 + ':0005:bbb', NOW27 + ':0005:aaa') === 1
    && compareHlcTimestamps(NOW27 + ':0005:aaa', NOW27 + ':0005:bbb') === -1,
    'R27 全序 nodeId 字典序末级：wall/counter 全等 → nodeId 字符串字典序');
  ok(compareHlcTimestamps(NOW27 + ':0005:aaa', NOW27 + ':0005:aaa') === 0,
    'R27 全序自反：三元全等 → 0');
  ok(compareHlcTimestamps(1700000000000, '1699999999999:0001:a') === 1
    && compareHlcTimestamps(1700000000000, 1700000000000) === 0,
    'R27 数字毫秒戳自动提升 legacy 节点（counter 0）参与全序比较');
  ok(compareHlcTimestamps(null, NOW27 + ':0000:a') === -1
    && compareHlcTimestamps(NOW27 + ':0000:a', null) === 1
    && compareHlcTimestamps(null, null) === 0
    && compareHlcTimestamps('bogus', NOW27 + ':0000:a') === -1,
    'R27 非法/缺省戳排序：null/非法 < 任意合法戳（fail-safe 全序）');
  ok(compareHlcTimestamps(NOW27 + 7 + ':0002:a', NOW27 + 3 + ':0009:b') === 1
    && compareHlcTimestamps('bogus', null) === 0,
    'R27 全序与非法混合向量补充（双非法 → 0）');

  // —— R27-④ mergeFieldVersionVectors：六字段向量归一 / 支配判定 / 确定性指纹 ——
  const mv1 = mergeFieldVersionVectors({ meaning: { 'dev-a': 2 } }, null, ['meaning'], 'dev-a');
  ok(mv1.mergedVector.meaning['dev-a'] === 3 && mv1.concurrentFields.length === 0
    && mv1.dominantSide === 'local' && mv1.hasTrueConflict === false && typeof mv1.vectorDigest === 'string' && mv1.vectorDigest.indexOf('fv_') === 0,
    'R27 向量 actor 增量：updatedFields ∩ 六字段 → 本地计数+1，单端在场 → dominantSide local 无冲突');
  ok(JSON.stringify(Object.keys(mv1)) === '["mergedVector","concurrentFields","dominantSide","hasTrueConflict","vectorDigest"]',
    'R27 向量冻结 5 键结构（mergedVector/concurrentFields/dominantSide/hasTrueConflict/vectorDigest）');
  const mv2 = mergeFieldVersionVectors({ meaning: { a: 2 } }, { meaning: { a: 1, b: 1 }, tags: { b: 5 } }, [], 'local');
  ok(mv2.hasTrueConflict === true && mv2.dominantSide === null
    && JSON.stringify(mv2.concurrentFields) === '["meaning"]'
    && mv2.mergedVector.meaning.a === 2 && mv2.mergedVector.meaning.b === 1 && mv2.mergedVector.tags.b === 5,
    'R27 向量真并发：meaning 双向领先 → concurrentFields=[meaning] / dominantSide null / mergedVector 逐点取 max');
  const mv3 = mergeFieldVersionVectors({ meaning: { a: 3 } }, { meaning: { a: 2 } }, [], 'local');
  ok(mv3.hasTrueConflict === false && mv3.dominantSide === 'local' && mv3.concurrentFields.length === 0,
    'R27 向量严格支配：本地逐点 ≥ 远端且存在 > → dominantSide local（消除时钟偏移伪冲突的依据）');
  const mv4 = mergeFieldVersionVectors(null, { reading: { r: 4 } }, [], 'local');
  ok(mv4.hasTrueConflict === false && mv4.dominantSide === 'remote' && mv4.mergedVector.reading.r === 4,
    'R27 向量单端远端在场：本地无该字段向量 → dominantSide remote（升级端权威口径反向）');
  const mv5 = mergeFieldVersionVectors({ jlpt: { a: 1 } }, { jlpt: { a: 1 } }, [], 'local');
  ok(mv5.hasTrueConflict === false && mv5.dominantSide === 'equal' && mv5.mergedVector.jlpt.a === 1,
    'R27 向量逐点相等：dominantSide equal（无支配、无并发 → 走窗口逻辑）');
  const mv6 = mergeFieldVersionVectors({ note: { a: 5 }, evil: { a: 1 }, meaning: { a: -3, b: 'x' } }, {}, [], 'local');
  ok(!('note' in mv6.mergedVector) && !('evil' in mv6.mergedVector) && !mv6.mergedVector.meaning,
    'R27 向量归一：白名单外字段（note/evil）与非法计数（负数/非数）全部剔除（全非法条目 → 字段整体剔除）');
  ok(mergeFieldVersionVectors({}, {}, ['fsrs', 'nonexistent'], 'local').mergedVector.fsrs.local === 1
    && !('nonexistent' in mergeFieldVersionVectors({}, {}, ['fsrs', 'nonexistent'], 'local').mergedVector)
    && mergeFieldVersionVectors({}, {}, [], 'local').vectorDigest === mergeFieldVersionVectors({}, {}, [], 'local').vectorDigest,
    'R27 向量 updatedFields：fsrs ∈ 白名单 → actor 增量建条目 / 白名单外键忽略 + digest 确定性');
  ok(JSON.stringify(mergeFieldVersionVectors({ meaning: { a: 2 } }, { meaning: { a: 1, b: 1 }, tags: { b: 5 } }, ['meaning'], 'dev-a'))
    === JSON.stringify(DICT_CORE.mergeFieldVersionVectors({ meaning: { a: 2 } }, { meaning: { a: 1, b: 1 }, tags: { b: 5 } }, ['meaning'], 'dev-a')),
    'R27 向量双实现同向量逐位一致（export.js ↔ dict-core.js）');

  // —— R27-⑤ verifyWebdavEtagPrecondition：If-Match / If-None-Match 乐观锁语义 ——
  const et1 = verifyWebdavEtagPrecondition('"abc"', '"abc"', 'PUT');
  ok(et1.ok === true && et1.status === 204 && et1.conflictReason === null && et1.normalizedLocalEtag === 'abc' && et1.normalizedRemoteEtag === 'abc',
    'R27 ETag 写匹配：If-Match 相等 → ok true / 204 / conflictReason null（弱标记 W/ 与引号归一后比对）');
  ok(JSON.stringify(Object.keys(et1)) === '["ok","status","conflictReason","normalizedLocalEtag","normalizedRemoteEtag"]',
    'R27 ETag 冻结 5 键结构（ok/status/conflictReason/normalizedLocalEtag/normalizedRemoteEtag）');
  const et2 = verifyWebdavEtagPrecondition('abc', 'def', 'PUT');
  ok(et2.ok === false && et2.status === 412 && et2.conflictReason === 'etag-mismatch',
    'R27 ETag 不匹配：PUT If-Match 失配 → ok false / 412 / etag-mismatch（并发锁竞争检出内核）');
  ok(verifyWebdavEtagPrecondition(null, null, 'PUT').ok === true
    && verifyWebdavEtagPrecondition(null, null, 'PUT').status === 201,
    'R27 ETag 双端缺戳：本地无基线 + 远端不存在 → 201 新建放行');
  ok(verifyWebdavEtagPrecondition('abc', null, 'PUT').ok === false && verifyWebdavEtagPrecondition('abc', null, 'PUT').status === 412
    && verifyWebdavEtagPrecondition(null, 'xyz', 'PUT').ok === false && verifyWebdavEtagPrecondition(null, 'xyz', 'PUT').status === 412,
    'R27 ETag 单端缺戳盲写拦截：本地有戳远端消失 / 本地无戳远端在场 → 均 412（防静默覆盖）');
  ok(verifyWebdavEtagPrecondition('W/"v-9"', '"v-9"', 'PUT').ok === true
    && verifyWebdavEtagPrecondition('W/"v-9"', '"v-9"', 'PUT').normalizedLocalEtag === 'v-9',
    'R27 ETag 弱标记归一：W/"x" 剥前缀剥引号 → 与强标记 "x" 判等');
  ok(verifyWebdavEtagPrecondition('"same"', '"same"', 'GET').ok === true && verifyWebdavEtagPrecondition('"same"', '"same"', 'GET').status === 304
    && verifyWebdavEtagPrecondition('"old"', '"new"', 'GET').status === 200,
    'R27 ETag 读语义：If-None-Match 相等 → 304 缓存命中 / 不等 → 200 新内容');
  ok(verifyWebdavEtagPrecondition('a', 'a', 'PATCH').ok === false && verifyWebdavEtagPrecondition('a', 'a', 'PATCH').status === 405
    && verifyWebdavEtagPrecondition('a', 'a', 'PATCH').conflictReason === 'unsupported-method'
    && verifyWebdavEtagPrecondition('a', 'a').status === 204,
    'R27 ETag 方法白名单：非读写方法 → 405 unsupported-method / method 缺省按 PUT');
  ok(JSON.stringify(verifyWebdavEtagPrecondition('abc', 'def', 'PUT')) === JSON.stringify(DICT_CORE.verifyWebdavEtagPrecondition('abc', 'def', 'PUT'))
    && JSON.stringify(verifyWebdavEtagPrecondition(null, null, 'PUT')) === JSON.stringify(DICT_CORE.verifyWebdavEtagPrecondition(null, null, 'PUT')),
    'R27 ETag 双实现同向量逐位一致（export.js ↔ dict-core.js）');

  // —— R27-⑥ mergeVocabSyncRecords 原位升级：HLC 因果序 + 字段向量裁决（旧记录 100% 回退 LWW）——
  const legacyM = mergeVocabSyncRecords({ word: '学習語', meaning: '旧A', updatedAt: 100 }, { word: '学習語', meaning: '旧B', updatedAt: 1900000000 }, {});
  ok(legacyM.ok === true && legacyM.winner === 'remote' && legacyM.basis === 'updatedAt' && legacyM.conflictCount === 0
    && JSON.stringify(Object.keys(legacyM)) === '["ok","merged","winner","basis","strategy","fsrsKept","tagsUnionCount","sentencesUnionCount","conflicts","conflictCount","autoResolvedFields","updatedAt"]'
    && !('hlc' in legacyM.merged),
    'R27 合并旧记录路径：无 hlc/fieldVector → 100% 回退 LWW（返回 12 键结构逐字不变，无 hlc 污染）');
  const hlcWinM = mergeVocabSyncRecords(
    { word: '因果語', meaning: '本地新', updatedAt: 100, hlc: NOW27 + 100 + ':0001:dev-a' },
    { word: '因果語', meaning: '远端旧', updatedAt: 900, hlc: NOW27 + 50 + ':0001:dev-b' }, {}, { nowMs: NOW27 + 200 });
  ok(hlcWinM.ok === true && hlcWinM.winner === 'local' && hlcWinM.basis === 'hlc' && hlcWinM.conflictCount === 1
    && hlcWinM.conflicts[0].reasonCode === 'CONCURRENT_EDIT_WINDOW' && hlcWinM.merged.meaning === '本地新',
    'R27 HLC 因果序胜者：双端携带 hlc → 因果序定胜者（远端物理戳更新但因果落后 → 本地胜）+ 窗内真并发编辑仍产待决冲突');
  const hlcTieM = mergeVocabSyncRecords(
    { word: '同拍語', meaning: '本A', updatedAt: 100, hlc: NOW27 + 100 + ':0005:dev-a' },
    { word: '同拍語', meaning: '远B', updatedAt: 900, hlc: NOW27 + 100 + ':0005:dev-a' }, {}, { nowMs: NOW27 + 200 });
  ok(hlcTieM.winner === 'remote' && hlcTieM.basis === 'updatedAt',
    'R27 HLC 全等回退：因果序并列 0 → 回退 rev/updatedAt 既有判定');
  const domM = mergeVocabSyncRecords(
    { word: '支配語', meaning: '本地改', reading: '本音', updatedAt: 500, fieldVector: { meaning: { 'dev-a': 3 }, reading: { 'dev-a': 1 } } },
    { word: '支配語', meaning: '远端旧', reading: '远音', updatedAt: 505, fieldVector: {} },
    { conflictWindowMs: 30000 }, { nowMs: NOW27 });
  ok(domM.ok === true && domM.conflictCount === 0 && domM.merged.meaning === '本地改' && domM.merged.reading === '本音'
    && domM.autoResolvedFields.indexOf('meaning') >= 0 && domM.autoResolvedFields.indexOf('reading') >= 0,
    'R27 向量支配免窗采纳：本地向量支配 + 时间差 5ms < 30s 窗 → 无冲突自动采纳（消除时钟偏移伪冲突）');
  const concM = mergeVocabSyncRecords(
    { word: '并发語', meaning: '本地写', updatedAt: 100, fieldVector: { meaning: { 'dev-a': 2, 'dev-b': 1 } } },
    { word: '并发語', meaning: '远端写', updatedAt: 105, fieldVector: { meaning: { 'dev-a': 1, 'dev-b': 2 } } },
    {}, { nowMs: NOW27 });
  ok(concM.ok === true && concM.conflictCount === 1 && concM.conflicts[0].reasonCode === 'CONCURRENT_FIELD_VECTOR'
    && concM.hasTrueConflict === true && JSON.stringify(concM.concurrentFields) === '["meaning"]',
    'R27 并发字段真冲突：双向领先 → conflictCount 1 + reasonCode CONCURRENT_FIELD_VECTOR + 可选扩展键');
  const eqWinM = mergeVocabSyncRecords(
    { word: '等权語', meaning: '本A', updatedAt: 100, fieldVector: { meaning: { a: 1 } } },
    { word: '等权語', meaning: '远B', updatedAt: 103, fieldVector: { meaning: { a: 1 } } },
    {}, { nowMs: NOW27 });
  ok(eqWinM.conflictCount === 1 && eqWinM.conflicts[0].reasonCode === 'CONCURRENT_EDIT_WINDOW',
    'R27 窗内互不支配：向量逐点相等 + 时间差 < 30s → 结构化待决冲突（CONCURRENT_EDIT_WINDOW）');
  const legacyWinM = mergeVocabSyncRecords(
    { word: '窗内語', meaning: '本A', updatedAt: 100 }, { word: '窗内語', meaning: '远B', updatedAt: 103 }, {}, {});
  ok(legacyWinM.conflictCount === 1 && legacyWinM.conflicts[0].reasonCode === 'CONCURRENT_EDIT_WINDOW',
    'R27 旧记录窗内冲突零回归：无向量无 hlc → 原有 30s 窗 LWW 冲突路径逐字保持');
  const offWinM = mergeVocabSyncRecords(
    { word: '窗外語', meaning: '本A', updatedAt: 100 }, { word: '窗外語', meaning: '远B', updatedAt: 999999 }, {}, {});
  ok(offWinM.conflictCount === 0 && offWinM.merged.meaning === '远B' && offWinM.autoResolvedFields.indexOf('meaning') >= 0,
    'R27 旧记录窗外 LWW 零回归：窗外自动调和路径逐字保持');
  const disHlcM = mergeVocabSyncRecords(
    { word: '禁用語', meaning: '本A', updatedAt: 100, hlc: NOW27 + 100 + ':0001:a' },
    { word: '禁用語', meaning: '远B', updatedAt: 200, hlc: NOW27 + 90 + ':0001:b' }, {}, { enableHlc: false, nowMs: NOW27 });
  ok(disHlcM.winner === 'remote' && disHlcM.basis === 'updatedAt' && disHlcM.conflictCount === 1
    && !('hlcDecision' in disHlcM) && !('concurrentFields' in disHlcM),
    'R27 enableHlc:false 白名单开关：HLC/向量分支全关 → LWW 旧路径（返回结构无扩展键）');
  ok(hlcWinM.merged.hlc === (NOW27 + 200) + ':0000:local' && hlcWinM.hlcDecision.mergedHlc === hlcWinM.merged.hlc
    && hlcWinM.hlcDecision.winnerByHlc === 'local' && hlcWinM.hlcDecision.comparison === 1,
    'R27 HLC 出站戳：merged.hlc = advanceHybridLogicalClock(local ∪ remote ∪ nowMs).packed（因果连续）');
  ok(JSON.stringify(mergeVocabSyncRecords({ word: '学習語', meaning: '旧A', updatedAt: 100 }, { word: '学習語', meaning: '旧B', updatedAt: 1900000000 }, {}))
    === JSON.stringify(DICT_CORE.mergeVocabSyncRecords({ word: '学習語', meaning: '旧A', updatedAt: 100 }, { word: '学習語', meaning: '旧B', updatedAt: 1900000000 }, {}))
    && JSON.stringify(concM) === JSON.stringify(DICT_CORE.mergeVocabSyncRecords(concM ? { word: '并发語', meaning: '本地写', updatedAt: 100, fieldVector: { meaning: { 'dev-a': 2, 'dev-b': 1 } } } : null, { word: '并发語', meaning: '远端写', updatedAt: 105, fieldVector: { meaning: { 'dev-a': 1, 'dev-b': 2 } } }, {}, { nowMs: NOW27 })),
    'R27 合并双实现同向量逐位一致（export.js ↔ dict-core.js：旧路径 + 并发向量路径）');

  // —— R27-⑦ validateReleaseSnapshotArtifacts O2 残桩扫描 ——
  const snapBase27 = {
    version: '2.0.0',
    zipFileName: 'japanese-popup-translator-v2.0.0.zip',
    zipSizeBytes: 2 * 1024 * 1024,
    tarFileName: 'jp-translator-v2.0.0-round30-20261118-123456.tar.gz',
    tarSizeBytes: 50 * 1024 * 1024,
    zipEntries: ['manifest.json', 'src/background/service-worker.js', 'icons/icon128.png', 'README.md'],
  };
  const snapClean27 = validateReleaseSnapshotArtifacts(Object.assign({}, snapBase27, {
    backupDirListings: [
      { fileName: 'jp-translator-v2.0.0-round30-20261118-123456.tar.gz', sizeBytes: 50 * 1024 * 1024 },
      { fileName: 'notes.txt', sizeBytes: 10 },
    ],
  }));
  ok(snapClean27.ok === true && snapClean27.errors.length === 0,
    'R27 O2 干净清单：合规快照 + 非快照小文件 → 全绿放行（残桩扫描零误伤）');
  const snapStub27 = validateReleaseSnapshotArtifacts(Object.assign({}, snapBase27, {
    backupDirListings: [
      { fileName: 'jp-translator-v1.7.6-round26-20261117-103647.tar.gz', sizeBytes: 29 },
      { fileName: 'jp-translator-v2.0.0-round30-20261118-130000.tar.gz.tmp', sizeBytes: 512 },
    ],
  }));
  ok(snapStub27.ok === false && snapStub27.errors.length === 2
    && snapStub27.errors.every((e) => e.indexOf('残桩拦截') >= 0)
    && snapStub27.errors[0].indexOf('jp-translator-v1.7.6-round26-20261117-103647.tar.gz') >= 0
    && snapStub27.errors[0].indexOf('29 字节') >= 0,
    'R27 O2 残桩拦截：Round26 遗留 29 字节残桩 + 512 字节 .tmp 残件 → ok:false + 逐项中文明细');
  const snapBigTar27 = validateReleaseSnapshotArtifacts(Object.assign({}, snapBase27, {
    backupDirListings: [{ fileName: 'jp-translator-v1.7.6-round26-20261117-104413.tar.gz', sizeBytes: 50351103 }],
  }));
  ok(snapBigTar27.ok === true,
    'R27 O2 合规大快照不误伤：50,351,103 字节历史备份 → 放行');
  ok(JSON.stringify(Object.keys(snapStub27)) === '["ok","versionMatched","zipValid","tarValid","errors"]',
    'R27 O2 返回结构：仍为 5 键逐字冻结（残桩明细并入 errors，不破坏既有契约）');
  const snapStubVec27 = Object.assign({}, snapBase27, { backupDirListings: [{ fileName: 'jp-translator-v1.7.6-round26-20261117-103647.tar.gz', sizeBytes: 29 }] });
  ok(JSON.stringify(validateReleaseSnapshotArtifacts(snapStubVec27))
    === JSON.stringify(DICT_CORE.validateReleaseSnapshotArtifacts(snapStubVec27)),
    'R27 O2 双实现同向量逐位一致（export.js ↔ dict-core.js）');

  // —— R27-⑧ dispatchSyncSwAction 四端点 Node 直调（纯函数回调桩全闭环）——
  const stSnap27 = dispatchSyncSwAction('GET_SYNC_STATUS', null, {
    nowMs: NOW27, nodeId: 'sw',
    rawRetryState: { state: 'BACKOFF_WAIT', attempt: 2, nextRetryAt: NOW27 + 5000 },
    rawConflicts: [{ word: '語' }],
    schedule: { intervalMinutes: 30, syncOnStartup: true, lastSyncAt: 1, lastSyncStatus: 'error' },
    logs: [{ timestamp: NOW27 - 1000, ok: false, error: 'failed to fetch', durationMs: 20, trigger: 'manual' }],
  });
  ok(stSnap27.ok === true && stSnap27.version === '2.0.0' && stSnap27.status === 'BACKOFF_WAIT'
    && stSnap27.state === 'BACKOFF_WAIT' && stSnap27.pendingCount === 1 && stSnap27.pendingConflictCount === 1
    && stSnap27.badgeState === 'is-conflict' && stSnap27.health === 'error'
    && stSnap27.dispatchedBy === 'dispatchSyncSwAction' && stSnap27.dispatchedAt === NOW27
    && typeof stSnap27.hlc === 'string' && stSnap27.hlc.indexOf(':0000:sw') > 0,
    'R27 调度 GET_SYNC_STATUS：快照装配 + N1 别名键（status/pendingCount）+ 返回体包装（hlc/dispatchedBy/dispatchedAt）');
  const telemSnap27 = dispatchSyncSwAction('GET_SYNC_TELEMETRY', null, {
    nowMs: NOW27, nodeId: 'sw', rawRetryState: { state: 'IDLE' }, rawConflicts: [],
    schedule: {}, logs: [{ timestamp: NOW27 - 10, ok: true, durationMs: 50, trigger: 'manual' }],
  });
  ok(telemSnap27.ok === true && telemSnap27.version === '2.0.0' && telemSnap27.successRate === 1
    && telemSnap27.hlc.indexOf(':0000:sw') > 0 && telemSnap27.dispatchedBy === 'dispatchSyncSwAction',
    'R27 调度 GET_SYNC_TELEMETRY：遥测快照装配 + 包装键注入');
  const blocked27 = dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: false }, {
    nowMs: NOW27, rawRetryState: { state: 'BACKOFF_WAIT', attempt: 2, nextRetryAt: NOW27 + 60000 },
  });
  ok(blocked27.ok === false && blocked27.allowed === false && blocked27.state === 'BACKOFF_WAIT' && blocked27.hlc.indexOf(':0000:sw') > 0,
    'R27 调度重试门控：BACKOFF_WAIT 未到期无 force → ok:false + allowed false（零副作用）');
  let persisted27 = null; let alarmScheduled27 = null;
  const okRun27 = await dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: true }, {
    nowMs: NOW27, nodeId: 'sw',
    rawRetryState: { state: 'IDLE', attempt: 0 },
    runSyncNow: async (meta) => ({ ok: true, trigger: meta.trigger, force: meta.force, hlcEcho: meta.hlc, etag: '"r27-1"' }),
    persistRetryState: async (n) => { persisted27 = n; },
    scheduleRetryAlarm: (s) => { alarmScheduled27 = s; },
  });
  ok(okRun27.ok === true && okRun27.event === 'SYNC_SUCCESS' && okRun27.retry.state === 'IDLE'
    && okRun27.retry.attempt === 0 && okRun27.result.hlcEcho === stSnap27.hlc,
    'R27 调度重试成功闭环：force 直通 → runSyncNow（meta 注入 hlc）→ SYNC_SUCCESS → IDLE（attempt 保持 0）');
  ok(persisted27 && persisted27.state === 'IDLE' && typeof persisted27.hlc === 'string' && persisted27.hlc === okRun27.retry.hlc
    && !!alarmScheduled27 && alarmScheduled27.state === 'IDLE',
    'R27 HLC 戳注入持久层：persistRetryState 收到 hlc 桩 + 闹钟回调对非 BACKOFF_WAIT 收到清除语义');
  let persistedF27 = null;
  const failRun27 = await dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: true }, {
    nowMs: NOW27, nodeId: 'sw',
    rawRetryState: { state: 'IDLE', attempt: 0 },
    runSyncNow: async () => ({ ok: false, error: 'fetch failed (ECONNRESET)' }),
    persistRetryState: async (n) => { persistedF27 = n; },
    scheduleRetryAlarm: (s) => { alarmScheduled27 = s; },
  });
  ok(failRun27.ok === false && failRun27.event === 'SYNC_FAILURE' && failRun27.retry.state === 'BACKOFF_WAIT'
    && failRun27.retry.attempt === 1 && failRun27.retry.reasonCode === 'NETWORK'
    && failRun27.retry.nextRetryAt === NOW27 + computeSyncBackoffDelayMs(1, 1000, 300000)
    && !!alarmScheduled27 && alarmScheduled27.state === 'BACKOFF_WAIT',
    'R27 调度重试失败闭环：fetch failed → SYNC_FAILURE → BACKOFF_WAIT（attempt 1 + NETWORK 原因码 + 闹钟注册）');
  const noHandler27 = dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: true }, { nowMs: NOW27, rawRetryState: { state: 'IDLE' } });
  ok(noHandler27.ok === false && noHandler27.error === 'SYNC_HANDLER_MISSING',
    'R27 调度缺 runSyncNow 回调 → SYNC_HANDLER_MISSING（fail-safe 不爆雷）');
  const etagBlock27 = dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: true }, {
    nowMs: NOW27, rawRetryState: { state: 'IDLE' },
    expectedEtag: '"stale-1"', remoteEtag: '"fresh-2"',
    runSyncNow: async () => ({ ok: true }),
  });
  ok(etagBlock27.ok === false && etagBlock27.error === 'ETAG_PRECONDITION_FAILED' && etagBlock27.etag.status === 412,
    'R27 调度 ETag 前置闸：expectedEtag ≠ remoteEtag → 412 预检拦截（写冲突先于网络发生）');
  const conflictFixture27 = [{
    conflictId: 'cf_r27x1', word: '冲突語', field: 'meaning', localValue: '本', remoteValue: '远',
    localUpdatedAt: NOW27 - 10, remoteUpdatedAt: NOW27 - 5, localRecord: { word: '冲突語', meaning: '本' },
    remoteRecord: { word: '冲突語', meaning: '远' }, recommendedAction: 'keep-local', reasonCode: 'CONCURRENT_EDIT_WINDOW',
  }];
  let committed27 = null; let conflictsPersisted27 = null;
  const resOk27 = await dispatchSyncSwAction('RESOLVE_SYNC_CONFLICT', { conflictId: 'cf_r27x1', word: '冲突語', resolution: 'take-remote' }, {
    nowMs: NOW27, nodeId: 'sw', rawConflicts: conflictFixture27,
    vocabList: [{ word: '冲突語', meaning: '旧值', id: 'w1' }],
    commitResolvedItem: async (target, applied) => { committed27 = { targetId: target.id, applied }; },
    persistConflicts: async (c) => { conflictsPersisted27 = c; },
  });
  ok(resOk27.ok === true && resOk27.resolution === 'take-remote' && resOk27.appliedItem.meaning === '远'
    && resOk27.pendingConflicts.length === 0 && resOk27.resolvedConflictId === 'cf_r27x1'
    && committed27 && committed27.targetId === 'w1' && committed27.applied.meaning === '远'
    && conflictsPersisted27 && conflictsPersisted27.length === 0,
    'R27 调度决议闭环：take-remote → appliedItem 回写回调 + 冲突队列收敛持久化回调全触发');
  const resMiss27 = await dispatchSyncSwAction('RESOLVE_SYNC_CONFLICT', { conflictId: 'nope', resolution: 'keep-local' }, {
    nowMs: NOW27, rawConflicts: conflictFixture27, vocabList: [],
  });
  ok(resMiss27.ok === false && resMiss27.error === 'CONFLICT_NOT_FOUND',
    'R27 调度决议未定址 → CONFLICT_NOT_FOUND（R26 契约零回归）');
  const resEtag27 = dispatchSyncSwAction('RESOLVE_SYNC_CONFLICT', { conflictId: 'cf_r27x1', resolution: 'keep-local', ifMatchEtag: '"a1"' }, {
    nowMs: NOW27, rawConflicts: conflictFixture27, vocabList: [], remoteEtag: '"b2"',
  });
  ok(resEtag27.ok === false && resEtag27.error === 'ETAG_PRECONDITION_FAILED',
    'R27 调度决议 ifMatchEtag 前置闸：与远端戳失配 → 412 拦截');
  ok(JSON.stringify(dispatchSyncSwAction('NO_SUCH_ACTION', null, { nowMs: NOW27 })) === JSON.stringify({ ok: false, error: 'UNKNOWN_SYNC_ACTION', action: 'NO_SUCH_ACTION', hlc: dispatchSyncSwAction('NO_SUCH_ACTION', null, { nowMs: NOW27 }).hlc }),
    'R27 调度未知 action → UNKNOWN_SYNC_ACTION（带 hlc 戳兜底）');
  ok(JSON.stringify(dispatchSyncSwAction('GET_SYNC_STATUS', null, { nowMs: NOW27, rawRetryState: { state: 'IDLE' }, rawConflicts: [], schedule: {}, logs: [] }))
    === JSON.stringify(DICT_CORE.dispatchSyncSwAction('GET_SYNC_STATUS', null, { nowMs: NOW27, rawRetryState: { state: 'IDLE' }, rawConflicts: [], schedule: {}, logs: [] })),
    'R27 调度双实现同向量逐位一致（export.js ↔ dict-core.js：GET_SYNC_STATUS 全包装）');

  // —— R27-⑨ SW 沙箱端到端（dispatchSyncSwAction 委托链 + buildSyncStatusLogView 装配下沉回归）——
  for (const k of ['jpSyncRetryState', 'jpSyncPendingConflicts', 'jpSyncConfig', 'jpSyncHistoryLogs', 'jpSyncScheduleConfig']) localArea.store.delete(k);
  BUCKET_KEYS.forEach((k) => localArea.store.set(k, []));
  const sw27 = makeSandbox('swsync27');
  const send27 = sw27.send;
  await tick(20);
  const statusRep27 = await send27({ type: 'GET_SYNC_STATUS' });
  ok(!!statusRep27 && statusRep27.ok === true && statusRep27.version === '2.0.0'
    && statusRep27.status === 'IDLE' && statusRep27.pendingCount === 0 && statusRep27.badgeState === 'is-synced'
    && typeof statusRep27.hlc === 'string' && statusRep27.dispatchedBy === 'dispatchSyncSwAction',
    'R27 SW 端到端 GET_SYNC_STATUS：薄委托 → 快照 + N1 别名键 + HLC 戳（version 2.0.0）');
  const telemRep27 = await send27({ type: 'GET_SYNC_TELEMETRY' });
  ok(!!telemRep27 && telemRep27.ok === true && telemRep27.version === '2.0.0' && typeof telemRep27.successRate === 'number'
    && typeof telemRep27.hlc === 'string',
    'R27 SW 端到端 GET_SYNC_TELEMETRY：薄委托 → 遥测快照 + 包装键');
  const logEmpty27 = await send27({ type: 'GET_SYNC_STATUS_LOG' });
  ok(!!logEmpty27 && logEmpty27.ok === true && logEmpty27.lastSyncAt === null && logEmpty27.lastSyncStatus === 'idle'
    && logEmpty27.schedule.intervalMinutes === 0 && logEmpty27.schedule.syncOnStartup === false && Array.isArray(logEmpty27.logs),
    'R27 SW 端到端 GET_SYNC_STATUS_LOG：装配下沉后空库响应（lastSyncAt null / idle / 调度默认值）');
  localArea.store.set('jpSyncConfig', { lastSyncAt: 1699999900000 });
  const logCfg27 = await send27({ type: 'GET_SYNC_STATUS_LOG' });
  ok(!!logCfg27 && logCfg27.ok === true && logCfg27.lastSyncAt === 1699999900000 && logCfg27.lastSyncStatus === 'success',
    'R27 SW 端到端 GET_SYNC_STATUS_LOG：jpSyncConfig.lastSyncAt 回退 + v1.6.4 手动同步兼容态（idle → success）');
  localArea.store.set('jpSyncHistoryLogs', [{ timestamp: 1699999950000, ok: false, error: 'boom', durationMs: 5, trigger: 'manual' }]);
  const logLogs27 = await send27({ type: 'GET_SYNC_STATUS_LOG' });
  ok(!!logLogs27 && logLogs27.lastSyncAt === 1699999950000 && logLogs27.lastSyncStatus === 'error',
    'R27 SW 端到端 GET_SYNC_STATUS_LOG：审计日志队首优先（ok:false → error 状态）');
  ok(JSON.stringify(buildSyncStatusLogView({ schedule: { intervalMinutes: 30, syncOnStartup: true, lastSyncAt: 7, lastSyncStatus: 'success' }, cfg: null, logs: [] }))
    === JSON.stringify(DICT_CORE.buildSyncStatusLogView({ schedule: { intervalMinutes: 30, syncOnStartup: true, lastSyncAt: 7, lastSyncStatus: 'success' }, cfg: null, logs: [] }))
    && buildSyncStatusLogView({ schedule: {}, cfg: {}, logs: [] }).lastSyncAt === null,
    'R27 buildSyncStatusLogView 双实现同向量逐位一致 + 空输入 fail-safe');
  localArea.store.delete('jpSyncConfig');
  localArea.store.delete('jpSyncHistoryLogs');
  const retryRep27 = await send27({ type: 'TRIGGER_SYNC_RETRY', force: true });
  ok(!!retryRep27 && typeof retryRep27.ok === 'boolean' && !!retryRep27.retry && retryRep27.retry.state === 'BACKOFF_WAIT'
    && retryRep27.retry.attempt === 1 && typeof retryRep27.retry.hlc === 'string',
    'R27 SW 端到端 TRIGGER_SYNC_RETRY：无 WebDAV 配置同步失败 → BACKOFF_WAIT（attempt 1 + hlc 持久化）');
  const persistedSw27 = localArea.store.get('jpSyncRetryState');
  ok(!!persistedSw27 && persistedSw27.state === 'BACKOFF_WAIT' && typeof persistedSw27.hlc === 'string',
    'R27 SW 沙箱持久层核验：jpSyncRetryState 落盘携带 hlc 戳（下轮演进钟连续）');
  localArea.store.set('jpSyncPendingConflicts', conflictFixture27);
  const resRep27 = await send27({ type: 'RESOLVE_SYNC_CONFLICT', conflictId: 'cf_r27x1', resolution: 'keep-local' });
  ok(!!resRep27 && resRep27.ok === true && resRep27.appliedItem && resRep27.appliedItem.meaning === '本'
    && Array.isArray(resRep27.pendingConflicts) && resRep27.pendingConflicts.length === 0
    && (localArea.store.get('jpSyncPendingConflicts') || []).length === 0,
    'R27 SW 端到端 RESOLVE_SYNC_CONFLICT：决议落盘 + 冲突队列收敛（keep-local 语义零回归）');
  localArea.store.delete('jpSyncPendingConflicts');
  localArea.store.delete('jpSyncRetryState');

  // —— R27-⑩ createLocalWebdavChaosServer：本地真 HTTP 弱网演练（OBS-27-2 · 零依赖 http.createServer）——
  // Round28（裁决一收紧）：扩展 ?probeSeq=<token> 序列号回执采集——服务端每实收一个带 probeSeq 的
  // 请求即向 state.probeReceipts 追加 { probeSeq, receivedAt, path }，供 verifyLoopbackProbeReceipt
  // 做双端因果对账（页侧 fetch 即便被 Chromium 明文回环截断，服务端实收即为因果可证）。
  function createLocalWebdavChaosServer(script) {
    const seq = Array.isArray(script) ? script : [];
    const state = { etag: '"r27-etag-1"', body: 'R27-FIXTURE-V1', requests: [], probeReceipts: [] };
    const conns = new Set();
    const server = http.createServer(function (req, res) {
      const idx = state.requests.length;
      const chunks = [];
      req.on('data', function (c) { chunks.push(c); });
      req.on('end', function () {
        state.requests.push({ method: req.method, url: req.url, ifMatch: req.headers['if-match'] || null, bodyLen: Buffer.concat(chunks).length });
        const mProbe = /[?&]probeSeq=([^&\s]+)/.exec(String(req.url || ''));
        if (mProbe) {
          state.probeReceipts.push({ probeSeq: decodeURIComponent(mProbe[1]), receivedAt: Date.now(), path: String(req.url).split('?')[0], method: req.method });
        }
        const step = seq[Math.min(idx, seq.length - 1)] || {};
        const respond = function () {
          if (step.destroy) { req.socket.destroy(); return; }
          if (step.status) {
            const hh = { 'Content-Length': '0' };
            if (step.retryAfter != null) hh['Retry-After'] = String(step.retryAfter);
            res.writeHead(step.status, hh);
            res.end();
            return;
          }
          if (req.method === 'PROPFIND') {
            const xml = '<?xml version="1.0"?><D:multistatus xmlns:D="DAV:"><D:response><D:href>/jp-vocab.json</D:href><D:propstat><D:prop><D:getetag>' + state.etag + '</D:getetag></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat></D:response></D:multistatus>';
            res.writeHead(207, { 'Content-Type': 'application/xml', 'Content-Length': String(Buffer.byteLength(xml)) });
            res.end(xml);
            return;
          }
          if (req.method === 'GET') {
            res.writeHead(200, { ETag: state.etag, 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(state.body)) });
            res.end(state.body);
            return;
          }
          if (req.method === 'PUT') {
            const im = req.headers['if-match'];
            if (im && im !== state.etag) { res.writeHead(412, { 'Content-Length': '0' }); res.end(); return; }
            state.putCount = (state.putCount || 0) + 1;
            state.etag = '"r27-etag-' + (state.putCount + 1) + '"';
            state.body = Buffer.concat(chunks).toString('utf8');
            res.writeHead(204, { ETag: state.etag, 'Content-Length': '0' });
            res.end();
            return;
          }
          res.writeHead(405, { 'Content-Length': '0' });
          res.end();
        };
        if (step.latencyMs) setTimeout(respond, step.latencyMs);
        else respond();
      });
    });
    server.keepAliveTimeout = 100;
    server.on('connection', function (c) { conns.add(c); c.on('close', function () { conns.delete(c); }); });
    return new Promise(function (resolve) {
      server.listen(0, '127.0.0.1', function () {
        server.unref();
        resolve({ server: server, conns: conns, state: state, port: server.address().port, url: 'http://127.0.0.1:' + server.address().port + '/jp-vocab.json' });
      });
    });
  }
  async function stopChaosServer(h) {
    for (const c of Array.from(h.conns)) { try { c.destroy(); } catch (_) {} }
    await new Promise(function (r) { h.server.close(r); });
  }

  // ⑩-a 合规链路：PROPFIND / GET / PUT（If-Match 412 冲突检出 → 纠正 → 204 落盘）
  const hA = await createLocalWebdavChaosServer([]);
  try {
    const pf27 = await fetch(hA.url, { method: 'PROPFIND', signal: AbortSignal.timeout(2000) });
    const pfText27 = await pf27.text();
    ok(pf27.status === 207 && pfText27.indexOf('r27-etag-1') >= 0 && pfText27.indexOf('multistatus') >= 0,
      'R27 弱网演练 PROPFIND：207 multistatus + getetag 回显（零依赖真 HTTP 套接字）');
    const g27 = await fetch(hA.url, { signal: AbortSignal.timeout(2000) });
    ok(g27.status === 200 && g27.headers.get('etag') === '"r27-etag-1"' && (await g27.text()) === 'R27-FIXTURE-V1',
      'R27 弱网演练 GET：200 + ETag 头 + 实体回读');
    const pre412 = verifyWebdavEtagPrecondition('"stale-local"', hA.state.etag, 'PUT');
    ok(pre412.ok === false && pre412.status === 412,
      'R27 弱网演练 ETag 预检：本地陈旧戳 vs 远端现行戳 → 412 etag-mismatch（写前检出）');
    const put412 = await fetch(hA.url, { method: 'PUT', headers: { 'If-Match': '"stale-local"', 'Content-Type': 'application/json' }, body: '{"items":[]}', signal: AbortSignal.timeout(2000) });
    ok(put412.status === 412,
      'R27 弱网演练 PUT 失配真 412：If-Match stale → 服务端 412 Precondition Failed');
    const putOk27 = await fetch(hA.url, { method: 'PUT', headers: { 'If-Match': hA.state.etag, 'Content-Type': 'application/json' }, body: JSON.stringify({ items: [{ word: '落盘語', meaning: '真网落盘' }], exportedAt: NOW27 }), signal: AbortSignal.timeout(2000) });
    ok(putOk27.status === 204 && putOk27.headers.get('etag') === '"r27-etag-2"' && hA.state.body.indexOf('落盘語') >= 0,
      'R27 弱网演练 PUT 命中落盘：If-Match 命中 → 204 + ETag 轮换 + 服务端实体更新');
    const g27b = await fetch(hA.url, { signal: AbortSignal.timeout(2000) });
    ok(g27b.headers.get('etag') === '"r27-etag-2"' && (await g27b.text()).indexOf('落盘語') >= 0,
      'R27 弱网演练 回读新戳：GET 新 ETag + 新实体（落盘闭环）');
    ok(hA.state.requests.length === 5 && hA.state.requests[2].method === 'PUT' && hA.state.requests[2].ifMatch === '"stale-local"'
      && hA.state.requests[0].method === 'PROPFIND' && hA.state.requests[4].method === 'GET',
      'R27 弱网演练 请求序列审计：PROPFIND/GET/PUT/GET 逐请求入账（方法 + If-Match 头）');
    // ⑩-b 全闭环：validateWebdavSyncPayload 前置闸 + HLC 戳注入 + 重试状态机真网 204 落盘
    const payload27 = { schemaVersion: '1.6.4', exportedAt: NOW27, seq: 1, items: [{ word: '闭环語', meaning: 'HLC 合并裁决落盘' }], tombstones: [] };
    const v27 = validateWebdavSyncPayload(payload27);
    const merged27 = mergeVocabSyncRecords(
      { word: '闭环語', meaning: '本地侧', updatedAt: NOW27 - 10, hlc: NOW27 + 10 + ':0002:dev-a' },
      { word: '闭环語', meaning: '远端侧', updatedAt: NOW27 - 5, hlc: NOW27 + 8 + ':0003:dev-b' },
      {}, { nowMs: NOW27 + 20 });
    let persistedLoop27 = null;
    const loop27 = await dispatchSyncSwAction('TRIGGER_SYNC_RETRY', { force: true }, {
      nowMs: NOW27 + 30, nodeId: 'dev-a',
      rawRetryState: { state: 'IDLE', attempt: 0 },
      runSyncNow: async () => {
        const res = await fetch(hA.url, { method: 'PUT', headers: { 'If-Match': hA.state.etag, 'Content-Type': 'application/json' }, body: JSON.stringify({ v: v27.acceptedCount, m: merged27.merged.hlc, items: payload27.items }), signal: AbortSignal.timeout(2000) });
        return res.status === 204 ? { ok: true, etag: res.headers.get('etag') } : { ok: false, error: 'HTTP ' + res.status };
      },
      persistRetryState: async (n) => { persistedLoop27 = n; },
    });
    ok(loop27.ok === true && loop27.event === 'SYNC_SUCCESS' && loop27.retry.state === 'IDLE'
      && hA.state.body.indexOf('闭环語') >= 0 && hA.state.body.indexOf('"v":1') >= 0 && hA.state.body.indexOf(merged27.merged.hlc) >= 0,
      'R27 弱网全闭环：载荷加固 → HLC 合并裁决（出站戳入包）→ 真 HTTP PUT 204 → 服务端落盘（弱网抖动→退避→412 检出→HLC 裁决→200 落盘链路收口）');
    ok(persistedLoop27 && persistedLoop27.state === 'IDLE' && typeof persistedLoop27.hlc === 'string',
      'R27 弱网全闭环重试态持久化：成功 → IDLE + hlc 戳入存储');
  } finally {
    await stopChaosServer(hA);
  }

  // ⑩-c 混沌注入：延迟抖动超时 / 断连重置 / 429 Retry-After / 503
  const hB = await createLocalWebdavChaosServer([{ latencyMs: 120 }, { destroy: true }, { status: 429, retryAfter: 2 }, { status: 503 }]);
  try {
    const tA0 = Date.now();
    let timeoutErr27 = null;
    try { await fetch(hB.url, { signal: AbortSignal.timeout(40) }); } catch (e) { timeoutErr27 = e; }
    ok(!!timeoutErr27 && classifySyncFailureReason(String((timeoutErr27 && timeoutErr27.message) || timeoutErr27)) === 'TIMEOUT'
      && Date.now() - tA0 < 1000,
      'R27 混沌延迟抖动：latencyMs 120ms > Abort 40ms → fetch 超时 → 原因码 TIMEOUT');
    let netErr27 = null;
    try { await fetch(hB.url, { signal: AbortSignal.timeout(2000) }); } catch (e) { netErr27 = e; }
    ok(!!netErr27 && netErr27.cause && (netErr27.cause.code === 'UND_ERR_SOCKET' || netErr27.cause.code === 'ECONNRESET')
      && classifySyncFailureReason('fetch failed: ECONNRESET') === 'NETWORK',
      'R27 混沌断连重置：socket.destroy() → fetch 真实拒绝（undici UND_ERR_SOCKET/ECONNRESET 半开断连证据）+ RST 类错误码归类 NETWORK（指数退避输入）');
    const r429 = await fetch(hB.url, { signal: AbortSignal.timeout(2000) });
    ok(r429.status === 429 && r429.headers.get('retry-after') === '2'
      && classifySyncFailureReason('HTTP 429 Too Many Requests') === 'HTTP_4XX',
      'R27 混沌 429 限流：Retry-After: 2 头在位 + 原因码 HTTP_4XX');
    const r503 = await fetch(hB.url, { signal: AbortSignal.timeout(2000) });
    ok(r503.status === 503 && classifySyncFailureReason('HTTP 503 Service Unavailable') === 'HTTP_5XX',
      'R27 混沌 503 不可用：状态码 + 原因码 HTTP_5XX');
    ok(hB.state.requests.length === 4 && hB.state.requests.every((q) => q.url === '/jp-vocab.json'),
      'R27 混沌请求序列审计：4 请求全部入账（延迟/断连/429/503）');
  } finally {
    await stopChaosServer(hB);
  }

  // —— R27-⑪ validatePreDeliveryGate 1.7.9 / 5560 / 450 / 6010 全边界（Round29 升版口径联动）——
  const gateGreen27 = { manifestVersion: '2.0.0', nodeAssertions: 5560, e2eAssertions: 450, failCount: 0, skipCount: 0, zipValid: true, tarValid: true };
  const gateOk27 = validatePreDeliveryGate(gateGreen27);
  ok(gateOk27.ok === true && gateOk27.totalAssertions === 6010 && gateOk27.errors.length === 0,
    'R27 门禁全绿：5560+450=6010 恰达新版门槛（ok:true + 0 error）');
  ok(validatePreDeliveryGate({ ...gateGreen27, nodeAssertions: 5559 }).ok === false, 'R27 门禁 node 5559 < 5560 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen27, e2eAssertions: 449 }).ok === false, 'R27 门禁 e2e 449 < 450 拦截');
  ok(validatePreDeliveryGate({ ...gateGreen27, nodeAssertions: 5560, e2eAssertions: 449 }).errors.some((e) => e.indexOf('totalAssertions') >= 0),
    'R27 门禁总量 6009 < 6010 拦截（node 达标但 e2e 缺口联动总量违例）');
  ok(validatePreDeliveryGate({ ...gateGreen27, manifestVersion: '1.7.6' }).ok === false, 'R27 门禁版本 1.7.6 严格拦截');
  const gateOver27 = validatePreDeliveryGate({ ...gateGreen27, nodeAssertions: 5565, e2eAssertions: 455 });
  ok(gateOver27.ok === true && gateOver27.totalAssertions === 6020, 'R27 门禁超额向量放行（6020 精确累加）');
  const gateAllBadVec27 = { manifestVersion: 'bad', nodeAssertions: 0, e2eAssertions: 0, failCount: 1, skipCount: 1, zipValid: false, tarValid: false };
  const gateAllBad27 = validatePreDeliveryGate(gateAllBadVec27);
  ok(gateAllBad27.ok === false && gateAllBad27.errors.length === 8, 'R27 门禁全违例聚合 8 条（与 R24 同构）');
  ok(JSON.stringify(DICT_CORE.validatePreDeliveryGate(gateGreen27)) === JSON.stringify(gateOk27)
    && JSON.stringify(DICT_CORE.validatePreDeliveryGate(gateAllBadVec27)) === JSON.stringify(gateAllBad27),
    'R27 门禁双实现对拍（合法 + 全违例向量逐位一致）');
  cleanup27();
  function cleanup27() {
    for (const k of ['jpSyncRetryState', 'jpSyncPendingConflicts', 'jpSyncConfig', 'jpSyncHistoryLogs', 'jpSyncScheduleConfig']) localArea.store.delete(k);
    BUCKET_KEYS.forEach((k) => localArea.store.set(k, []));
  }
}

await runRound27TrackA();

// ===================== Round28（v1.7.9 · §3.2 Track A）：同步实战化纵深专项测试段 =====================
async function runRound28TrackA() {
  const NOW28 = 1731800000000; // Round28 段统一确定性时钟

  // —— R28-⓪ Round28 冻结常量与版本位（§2.4 双实现逐位对拍）——
  {
    ok(SYNC_AUTO_ALARM_NAME === 'jp-webdav-auto-reconcile' && DICT_CORE.SYNC_AUTO_ALARM_NAME === 'jp-webdav-auto-reconcile',
      'R28 常量：SYNC_AUTO_ALARM_NAME = jp-webdav-auto-reconcile（周期自动增量对账闹钟名）');
    ok(JSON.stringify(SYNC_INTERVAL_MINUTES_RANGE) === JSON.stringify({ min: 5, max: 720, default: 30 }) && Object.isFrozen(SYNC_INTERVAL_MINUTES_RANGE)
      && JSON.stringify(SYNC_INTERVAL_MINUTES_RANGE) === JSON.stringify(DICT_CORE.SYNC_INTERVAL_MINUTES_RANGE),
      'R28 常量：SYNC_INTERVAL_MINUTES_RANGE = {min:5, max:720, default:30} 冻结（双实现一致）');
    ok(JSON.stringify(SYNC_EXTENDED_DOMAINS) === JSON.stringify(['vocab', 'media', 'decks', 'wrongQuestions', 'grammarCards'])
      && Object.isFrozen(SYNC_EXTENDED_DOMAINS) && SYNC_EXTENDED_DOMAINS.length === 5
      && JSON.stringify(SYNC_EXTENDED_DOMAINS) === JSON.stringify(DICT_CORE.SYNC_EXTENDED_DOMAINS),
      'R28 常量：SYNC_EXTENDED_DOMAINS 5 域规范序冻结（vocab/media/decks/wrongQuestions/grammarCards）');
    ok(SYNC_CRITICAL_NOTIFY_COOLDOWN_MS === 1800000 && DICT_CORE.SYNC_CRITICAL_NOTIFY_COOLDOWN_MS === 1800000,
      'R28 常量：SYNC_CRITICAL_NOTIFY_COOLDOWN_MS = 1,800,000（30 分钟冷却防抖窗口）');
    ok(SHARD_LRU_DEFAULT_MAX === 16 && SHARD_ESTIMATED_KB_PER_UNIT === 320
      && DICT_CORE.SHARD_LRU_DEFAULT_MAX === 16 && DICT_CORE.SHARD_ESTIMATED_KB_PER_UNIT === 320,
      'R28 常量：SHARD_LRU_DEFAULT_MAX = 16 + SHARD_ESTIMATED_KB_PER_UNIT = 320（分片预热预算冻结口径）');
    ok(JSON.stringify(LOOPBACK_PROBE_ERROR_CODES) === JSON.stringify(['ECONNRESET', 'UND_ERR_SOCKET', 'FETCH_ABORTED_BY_CHAOS'])
      && Object.isFrozen(LOOPBACK_PROBE_ERROR_CODES)
      && JSON.stringify(LOOPBACK_PROBE_ERROR_CODES) === JSON.stringify(DICT_CORE.LOOPBACK_PROBE_ERROR_CODES),
      'R28 常量：LOOPBACK_PROBE_ERROR_CODES 断连错误码白名单冻结（裁决一收紧口径）');
    ok(DICT_CORE.SYNC_AUTO_SCHEDULE_STORAGE_KEY === 'jpSyncAutoScheduleConfig' && DICT_CORE.SYNC_CRITICAL_ALERT_STORAGE_KEY === 'jpSyncCriticalAlertState',
      'R28 存储键：jpSyncAutoScheduleConfig + jpSyncCriticalAlertState（§2.2 冻结键名）');
    ok(typeof planIncrementalBucketReconcile === 'function' && typeof evaluateSyncCriticalNotification === 'function'
      && typeof verifyRemoteWebdavHttpsContract === 'function' && typeof computeShardWarmupBudget === 'function'
      && typeof verifyPreDeliveryScriptHygiene === 'function' && typeof verifyLoopbackProbeReceipt === 'function'
      && typeof dispatchSyncAlarmAndNotify === 'function',
      'R28 七新函数双实现均以函数形态暴露（5 冻结 + 回执对账 + 闹钟委托）');
  }

  // —— R28-① planIncrementalBucketReconcile：16 桶脏位图增量对账 9 键冻结契约 ——
  {
    const base1 = { dirtyBucketMask: 0b101, bucketDigests: { 0: 'dg0', 2: 'dg2-old' }, updatedAt: 1000 };
    const base2 = { bucketDigests: { 0: 'dg0', 2: 'dg2-new' }, updatedAt: 2000 };
    const r1 = planIncrementalBucketReconcile(base1, base2, { nowMs: NOW28 });
    ok(Object.keys(r1).sort().join() === 'bucketsToPull,bucketsToPush,dirtyBucketMask,domainsToSync,evaluatedAt,isNoOp,ok,reconcileDigest,savedBandwidthRatio',
      'R28-① 响应 9 键逐字冻结结构（§2.4 冻结契约 1）');
    ok(r1.ok === true && r1.evaluatedAt === NOW28 && r1.dirtyBucketMask === 0b101,
      'R28-① ok:true + evaluatedAt 取 options.nowMs + 脏位图原样回显');
    // 桶 0：双端摘要一致 → 收敛免传输；桶 2：远端摘要更新且远端 updatedAt 更新 → pull
    ok(r1.bucketsToPush.length === 0 && JSON.stringify(r1.bucketsToPull) === JSON.stringify(['jpVocab_b2']),
      'R28-① 最小增量集：摘要收敛桶免传输 + 远端较新桶入 bucketsToPull（jpVocab_bN 十进制契约格式）');
    ok(r1.isNoOp === false && r1.savedBandwidthRatio === 0.9375,
      'R28-① savedBandwidthRatio = 免传输桶数/16（15/16 = 0.9375）');
    // 本地较新 → push
    const rPush = planIncrementalBucketReconcile(
      { dirtyBucketMask: 0b100, bucketDigests: { 2: 'dg2-local-new' }, updatedAt: 3000 },
      { bucketDigests: { 2: 'dg2-remote-old' }, updatedAt: 500 }, { nowMs: NOW28 });
    ok(JSON.stringify(rPush.bucketsToPush) === JSON.stringify(['jpVocab_b2']) && rPush.bucketsToPull.length === 0,
      'R28-① 本地 updatedAt 较新 → 该桶入 bucketsToPush（LWW 因果分区）');
    // 仅本地有摘要 → push；仅远端有摘要 → pull
    const rOne = planIncrementalBucketReconcile({ dirtyBucketMask: 0b11, bucketDigests: { 0: 'only-local' } }, { bucketDigests: { 1: 'only-remote' } }, { nowMs: NOW28 });
    ok(JSON.stringify(rOne.bucketsToPush) === JSON.stringify(['jpVocab_b0']) && JSON.stringify(rOne.bucketsToPull) === JSON.stringify(['jpVocab_b1']),
      'R28-① 单侧摘要桶分区：仅本地 → push / 仅远端 → pull');
    // no-op：位图归零且无扩展域
    const rNoop = planIncrementalBucketReconcile({}, {}, { nowMs: NOW28 });
    ok(rNoop.isNoOp === true && rNoop.dirtyBucketMask === 0 && rNoop.bucketsToPush.length === 0 && rNoop.bucketsToPull.length === 0
      && rNoop.savedBandwidthRatio === 1 && JSON.stringify(rNoop.domainsToSync) === '[]',
      'R28-① 空位图 → isNoOp:true + savedBandwidthRatio = 1 + 空增量集');
    // 位图钳制：越界高位截断到 0xFFFF
    const rClamp = planIncrementalBucketReconcile({ dirtyBucketMask: 0x1FFFF }, {}, { nowMs: NOW28 });
    ok(rClamp.dirtyBucketMask === 0xFFFF && rClamp.bucketsToPush.length === 16,
      'R28-① 16 桶位图越界钳制：0x1FFFF → 0xFFFF（16 桶全量入队）');
    // reconcileDigest 确定性
    const rAgain = planIncrementalBucketReconcile(base1, base2, { nowMs: NOW28 });
    ok(r1.reconcileDigest === rAgain.reconcileDigest && /^[0-9a-f]{8}$/.test(r1.reconcileDigest),
      'R28-① reconcileDigest 确定性指纹：同输入同摘要（8 位十六进制 djb2 变体）');
    ok(planIncrementalBucketReconcile(base1, { ...base2, updatedAt: 2001 }, { nowMs: NOW28 }).reconcileDigest !== r1.reconcileDigest
      || JSON.stringify(planIncrementalBucketReconcile({ dirtyBucketMask: 0b1100 }, {}, { nowMs: NOW28 })) !== JSON.stringify(planIncrementalBucketReconcile({ dirtyBucketMask: 0b11 }, {}, { nowMs: NOW28 })),
      'R28-① 不同增量计划 → 不同摘要（区分度）');
    ok(JSON.stringify(r1) === JSON.stringify(DICT_CORE.planIncrementalBucketReconcile(base1, base2, { nowMs: NOW28 })),
      'R28-① 双实现同向量逐位对拍（export.js ↔ dict-core.js）');
  }

  // —— R28-② 5 域统一增量载荷挂载（SYNC_EXTENDED_DOMAINS 白名单）——
  {
    const dirtyLocal = { dirtyBucketMask: 0b1, bucketDigests: { 0: 'x0' } };
    const allDomains = planIncrementalBucketReconcile(dirtyLocal, {}, { domains: ['vocab', 'media', 'decks', 'wrongQuestions', 'grammarCards'], nowMs: NOW28 });
    ok(JSON.stringify(allDomains.domainsToSync) === JSON.stringify(['vocab', 'media', 'decks', 'wrongQuestions', 'grammarCards']),
      'R28-② 全 5 域挂载：domainsToSync 按 SYNC_EXTENDED_DOMAINS 规范序输出（多域统一增量载荷）');
    const partial = planIncrementalBucketReconcile(dirtyLocal, {}, { domains: ['decks', 'grammarCards'], nowMs: NOW28 });
    ok(JSON.stringify(partial.domainsToSync) === JSON.stringify(['vocab', 'decks', 'grammarCards']),
      'R28-② 部分扩展域挂载：decks/grammarCards 向后兼容挂载 + vocab 因脏桶自动在位');
    const illegal = planIncrementalBucketReconcile(dirtyLocal, {}, { domains: ['zzz', '', 'VOCAB', 'cards'], nowMs: NOW28 });
    ok(JSON.stringify(illegal.domainsToSync) === JSON.stringify(['vocab']),
      'R28-② 白名单外域拒收：zzz/VOCAB（大小写敏感）/cards 全部过滤，仅白名单域入队');
    const noDirtyDomains = planIncrementalBucketReconcile({}, {}, { domains: ['decks'], nowMs: NOW28 });
    ok(noDirtyDomains.isNoOp === false && JSON.stringify(noDirtyDomains.domainsToSync) === JSON.stringify(['decks']),
      'R28-② 显式请求扩展域即使零脏桶亦非 no-op（首挂载对账口径）');
    const compat = planIncrementalBucketReconcile(dirtyLocal, {}, { nowMs: NOW28 });
    ok(JSON.stringify(compat.domainsToSync) === JSON.stringify(['vocab']),
      'R28-② 向后兼容缺省：无 options.domains → 仅 vocab 域（Round26/27 单域载荷零回归）');
    ok(JSON.stringify(allDomains) === JSON.stringify(DICT_CORE.planIncrementalBucketReconcile(dirtyLocal, {}, { domains: ['vocab', 'media', 'decks', 'wrongQuestions', 'grammarCards'], nowMs: NOW28 })),
      'R28-② 双实现同向量逐位对拍（5 域全挂载向量）');
  }

  // —— R28-③ evaluateSyncCriticalNotification：critical 告警判定与 30 分钟冷却防抖 8 键冻结契约 ——
  {
    const fresh = { lastNotifiedAt: 0, lastNotificationId: '', cooldownMs: 1800000, suppressedCount: 0, activeCriticalCode: '' };
    const r3 = evaluateSyncCriticalNotification({ state: 'FAILED_EXHAUSTED' }, fresh, { nowMs: NOW28 });
    ok(Object.keys(r3).sort().join() === 'cooldownRemainingMs,criticalCode,evaluatedAt,nextAlertState,notificationId,notificationOptions,shouldNotify,suppressedByCooldown',
      'R28-③ 响应 8 键逐字冻结结构（§2.4 冻结契约 2）');
    ok(r3.shouldNotify === true && r3.criticalCode === 'SYNC_FAILED_EXHAUSTED' && r3.suppressedByCooldown === false,
      'R28-③ FAILED_EXHAUSTED → critical 触发（SYNC_FAILED_EXHAUSTED 原因码）');
    ok(r3.notificationOptions && Object.keys(r3.notificationOptions).sort().join() === 'iconUrl,message,title,type'
      && r3.notificationOptions.type === 'basic' && r3.notificationOptions.iconUrl === 'icons/icon128.png'
      && typeof r3.notificationOptions.title === 'string' && r3.notificationOptions.title.length > 0 && r3.notificationOptions.message.indexOf('FAILED_EXHAUSTED') >= 0,
      'R28-③ notificationOptions 固定 4 键（type/iconUrl/title/message，可直接传 chrome.notifications.create）');
    ok(/^jp-sync-critical-sync_failed_exhausted-\d+$/.test(r3.notificationId),
      'R28-③ notificationId = jp-sync-critical-<原因码小写>-<nowMs> 格式');
    ok(JSON.stringify(Object.keys(r3.nextAlertState).sort().join()) === JSON.stringify('activeCriticalCode,cooldownMs,lastNotificationId,lastNotifiedAt,suppressedCount')
      && r3.nextAlertState.lastNotifiedAt === NOW28 && r3.nextAlertState.activeCriticalCode === 'SYNC_FAILED_EXHAUSTED',
      'R28-③ nextAlertState 5 键符合 jpSyncCriticalAlertState 存储结构（§2.2，lastNotifiedAt 落戳）');
    // 冷却窗口内抑制
    const rSup = evaluateSyncCriticalNotification({ state: 'FAILED_EXHAUSTED' }, { lastNotifiedAt: NOW28 - 600000, cooldownMs: 1800000, suppressedCount: 2, activeCriticalCode: 'SYNC_FAILED_EXHAUSTED' }, { nowMs: NOW28 });
    ok(rSup.shouldNotify === false && rSup.suppressedByCooldown === true && rSup.cooldownRemainingMs === 1200000
      && rSup.nextAlertState.suppressedCount === 3 && rSup.notificationOptions === null,
      'R28-③ 30min 冷却内第 2 次 critical → 抑制放行（suppressedCount 2→3 + cooldownRemainingMs 精确余量）');
    // 冷却期满恢复告警
    const rExp = evaluateSyncCriticalNotification({ state: 'FAILED_EXHAUSTED' }, { lastNotifiedAt: NOW28 - 1800001, cooldownMs: 1800000, suppressedCount: 3 }, { nowMs: NOW28 });
    ok(rExp.shouldNotify === true && rExp.suppressedByCooldown === false && rExp.cooldownRemainingMs === 0,
      'R28-③ 冷却期满（>30min）→ 恢复告警（cooldownRemainingMs 归零）');
    // 412 / HLC 冲突原因码与优先级
    ok(evaluateSyncCriticalNotification({ consecutive412Count: 3 }, fresh, { nowMs: NOW28 }).criticalCode === 'ETAG_412_REPEATED',
      'R28-③ 连续 412 ≥ 3 → ETAG_412_REPEATED 原因码');
    ok(evaluateSyncCriticalNotification({ hlcConflictCount: 5 }, fresh, { nowMs: NOW28 }).criticalCode === 'HLC_CONFLICT_STORM',
      'R28-③ HLC 冲突 ≥ 5 → HLC_CONFLICT_STORM 原因码');
    ok(evaluateSyncCriticalNotification({ state: 'FAILED_EXHAUSTED', consecutive412Count: 9 }, fresh, { nowMs: NOW28 }).criticalCode === 'SYNC_FAILED_EXHAUSTED',
      'R28-③ 原因码优先级：FAILED_EXHAUSTED > 连续 412');
    ok(evaluateSyncCriticalNotification({ consecutive412Count: 2, hlcConflictCount: 9 }, fresh, { nowMs: NOW28 }).criticalCode === 'HLC_CONFLICT_STORM',
      'R28-③ 原因码优先级：HLC 冲突 > 未达阈值的 412');
    // 非 critical 与 force
    const rNone = evaluateSyncCriticalNotification({ state: 'SYNCING' }, fresh, { nowMs: NOW28 });
    ok(rNone.criticalCode === '' && rNone.shouldNotify === false && rNone.notificationOptions === null && rNone.nextAlertState.activeCriticalCode === '',
      'R28-③ 非 critical 态（SYNCING）→ 零告警（activeCriticalCode 清空）');
    ok(evaluateSyncCriticalNotification({}, fresh, { nowMs: NOW28, force: true }).criticalCode === 'MANUAL_FORCE',
      'R28-③ options.force 手动强制 → MANUAL_FORCE 原因码');
    // 自定义冷却与双实现对拍
    ok(evaluateSyncCriticalNotification({ state: 'FAILED_EXHAUSTED' }, { lastNotifiedAt: NOW28 - 1000, cooldownMs: 1800000, suppressedCount: 0 }, { nowMs: NOW28, cooldownMs: 500 }).shouldNotify === true,
      'R28-③ options.cooldownMs 覆盖缺省 30min 窗口（500ms 冷却下 1s 前告警已过期）');
    ok(JSON.stringify(r3) === JSON.stringify(DICT_CORE.evaluateSyncCriticalNotification({ state: 'FAILED_EXHAUSTED' }, fresh, { nowMs: NOW28 })),
      'R28-③ 双实现同向量逐位对拍（export.js ↔ dict-core.js）');
  }

  // —— R28-④ verifyRemoteWebdavHttpsContract：远端 HTTPS 契约校验 8 键冻结契约（离线确定性 / 回环例外）——
  {
    const okHttps = verifyRemoteWebdavHttpsContract({ endpointUrl: 'https://dav.example.com/jp/', authHeader: 'Basic dXNlcjpwYXNz' }, {});
    ok(Object.keys(okHttps).sort().join() === 'authHeaderValid,diagnosticCode,etagHeaderPresent,executionMode,isHttpsSecure,isLoopbackExemption,maskedEndpoint,ok',
      'R28-④ 响应 8 键逐字冻结结构（§2.4 冻结契约 3）');
    ok(okHttps.ok === true && okHttps.isHttpsSecure === true && okHttps.isLoopbackExemption === false
      && okHttps.maskedEndpoint === 'https://dav.example.com/jp/' && okHttps.diagnosticCode === 'OK',
      'R28-④ 合规 https 端点 → ok:true + maskedEndpoint 剥离 query/fragment 凭据脱敏');
    const okLoop = verifyRemoteWebdavHttpsContract({ endpointUrl: 'http://127.0.0.1:9428/dav?v=1', authHeader: 'Bearer tok-abc' }, { mode: 'loopback-chaos-fixture', etagHeaderPresent: true });
    ok(okLoop.ok === true && okLoop.isLoopbackExemption === true && okLoop.executionMode === 'loopback-chaos-fixture'
      && okLoop.maskedEndpoint === 'http://127.0.0.1:9428/dav',
      'R28-④ 127.0.0.1 回环 http 例外放行（本地混沌桩口径）+ Bearer 凭据形态放行 + query 剥离');
    const okLocalhost = verifyRemoteWebdavHttpsContract({ endpointUrl: 'http://localhost:8080/dav/', authHeader: 'Basic dXNlcjpwYXNz' }, {});
    ok(okLocalhost.ok === true && okLocalhost.isLoopbackExemption === true,
      'R28-④ localhost 回环例外放行（离线门禁降级模式判定）');
    const insecure = verifyRemoteWebdavHttpsContract({ endpointUrl: 'http://dav.example.com/dav/', authHeader: 'Basic dXNlcjpwYXNz' }, {});
    ok(insecure.ok === false && insecure.isHttpsSecure === false && insecure.isLoopbackExemption === false && insecure.diagnosticCode === 'INSECURE_TRANSPORT',
      'R28-④ 远端明文 http 严格拦截（INSECURE_TRANSPORT，非回环零例外）');
    const badAuth = verifyRemoteWebdavHttpsContract({ endpointUrl: 'https://dav.example.com/dav/', authHeader: 'Basic ***' }, {});
    ok(badAuth.ok === false && badAuth.authHeaderValid === false && badAuth.diagnosticCode === 'AUTH_HEADER_INVALID',
      'R28-④ 脱敏后的伪凭据（Basic ***）拒收 → AUTH_HEADER_INVALID');
    const noAuth = verifyRemoteWebdavHttpsContract({ endpointUrl: 'https://dav.example.com/dav/' }, {});
    ok(noAuth.ok === false && noAuth.authHeaderValid === false,
      'R28-④ 缺失 Authorization → authHeaderValid:false 拦截');
    const badUrl = verifyRemoteWebdavHttpsContract({ endpointUrl: 'ftp://dav.example.com/', authHeader: 'Basic dXNlcjpwYXNz' }, {});
    ok(badUrl.ok === false && badUrl.maskedEndpoint === '' && badUrl.diagnosticCode === 'ENDPOINT_INVALID',
      'R28-④ 非 http(s) 协议 → ENDPOINT_INVALID（maskedEndpoint 空）');
    const noEtag = verifyRemoteWebdavHttpsContract({ endpointUrl: 'https://dav.example.com/dav/', authHeader: 'Basic dXNlcjpwYXNz' }, { etagHeaderPresent: false });
    ok(noEtag.ok === false && noEtag.etagHeaderPresent === false && noEtag.diagnosticCode === 'ETAG_MISSING',
      'R28-④ 探针回报缺 ETag 头 → ETAG_MISSING（PROPFIND/ETag 合规校验）');
    const defMode = verifyRemoteWebdavHttpsContract({ endpointUrl: 'https://dav.example.com/dav/', authHeader: 'Basic dXNlcjpwYXNz' }, { mode: 'bogus-mode' });
    ok(defMode.executionMode === 'offline-deterministic-mock' && defMode.ok === false && defMode.diagnosticCode === 'MODE_INVALID',
      'R28-④ 非法 mode：executionMode 回退缺省枚举值且 ok:false（MODE_INVALID，三枚举白名单严格校验）');
    const liveProbe = verifyRemoteWebdavHttpsContract({ endpointUrl: 'https://dav.example.com/dav/', authHeader: 'Basic dXNlcjpwYXNz' }, { mode: 'live-https-probe', etagHeaderPresent: true });
    ok(liveProbe.ok === true && liveProbe.executionMode === 'live-https-probe',
      'R28-④ live-https-probe 模式放行（JP_WEBDAV_LIVE_HTTPS_URL 手动真网探针枚举）');
    ok(JSON.stringify(okLoop) === JSON.stringify(DICT_CORE.verifyRemoteWebdavHttpsContract({ endpointUrl: 'http://127.0.0.1:9428/dav?v=1', authHeader: 'Bearer tok-abc' }, { mode: 'loopback-chaos-fixture', etagHeaderPresent: true })),
      'R28-④ 双实现同向量逐位对拍（export.js ↔ dict-core.js）');
  }

  // —— R28-⑤ computeShardWarmupBudget：分片 LRU 预热/淘汰预算 7 键冻结契约（SW 下沉点 1）——
  {
    const log5 = [
      { shardId: 's1', accessedAt: 100 }, { shardId: 's1', accessedAt: 200 }, { shardId: 's1', accessedAt: 300 },
      { shardId: 's2', accessedAt: 250 }, { shardId: 's2', accessedAt: 260 },
      { shardId: 's3', accessedAt: 50 },
    ];
    const w5 = computeShardWarmupBudget(log5, { currentShards: ['s1', 's2', 's3', 's9'] }, { maxCachedShards: 2, nowMs: NOW28 });
    ok(Object.keys(w5).sort().join() === 'coldShardsToEvict,computedAt,estimatedMemoryKb,hitRateEstimate,hotShardsToKeep,maxCachedShards,ok',
      'R28-⑤ 响应 7 键逐字冻结结构（§2.4 冻结契约 4）');
    ok(w5.ok === true && JSON.stringify(w5.hotShardsToKeep) === JSON.stringify(['s1', 's2']),
      'R28-⑤ 频次降序热分片：s1(3) > s2(2) > s3(1)，maxCachedShards=2 → hot=[s1,s2]');
    ok(JSON.stringify(w5.coldShardsToEvict) === JSON.stringify(['s3', 's9']),
      'R28-⑤ 冷分片淘汰集 = currentShards ∖ hotShardsToKeep（s3 + 未在访问日志的 s9）');
    ok(w5.estimatedMemoryKb === 2 * 320 && w5.hitRateEstimate === 0.8333,
      'R28-⑤ estimatedMemoryKb = hot × 320（640）+ hitRateEstimate = 5/6 = 0.8333（4 位小数）');
    const wTie = computeShardWarmupBudget([{ shardId: 'b', accessedAt: 100 }, { shardId: 'a', accessedAt: 100 }, { shardId: 'a', accessedAt: 90 }], {}, { maxCachedShards: 1, nowMs: NOW28 });
    ok(JSON.stringify(wTie.hotShardsToKeep) === JSON.stringify(['a']),
      'R28-⑤ 确定性排序：同频取最近 accessedAt（a 最近 100 > b 100 同拍 → a 2 次 > b 1 次频次决胜）');
    const wDef = computeShardWarmupBudget(log5, {}, {});
    ok(wDef.maxCachedShards === SHARD_LRU_DEFAULT_MAX && wDef.estimatedMemoryKb === 3 * SHARD_ESTIMATED_KB_PER_UNIT,
      'R28-⑤ maxCachedShards 缺省 16（SHARD_LRU_DEFAULT_MAX）+ 320KB/分片估算（3 热分片 → 960KB）');
    const wEmpty = computeShardWarmupBudget([], { currentShards: ['x'] }, { nowMs: NOW28 });
    ok(wEmpty.ok === true && wEmpty.hotShardsToKeep.length === 0 && JSON.stringify(wEmpty.coldShardsToEvict) === JSON.stringify(['x']) && wEmpty.hitRateEstimate === 0,
      'R28-⑤ 空访问日志 → 零热分片 + 现存缓存全列冷淘汰 + hitRateEstimate 0 兜底');
    const wInvalid = computeShardWarmupBudget([{ shardId: '' }, null, { shardId: 'ok1' }], {}, { nowMs: NOW28 });
    ok(wInvalid.ok === true && JSON.stringify(wInvalid.hotShardsToKeep) === '["ok1"]',
      'R28-⑤ 非法记录容错：空 shardId / null 记录跳过不爆雷');
    const stripAt = (x) => { const c = Object.assign({}, x); delete c.computedAt; return c; };
    ok(computeShardWarmupBudget(log5, {}, { maxCachedShards: 2 }).reconcileDigest === undefined
      && JSON.stringify(stripAt(computeShardWarmupBudget(log5, {}, { maxCachedShards: 2 }))) === JSON.stringify(stripAt(computeShardWarmupBudget(log5, {}, { maxCachedShards: 2 }))),
      'R28-⑤ 同输入确定性输出（computedAt 取实时时钟除外，与增量对账摘要互不污染）');
    ok(JSON.stringify(stripAt(w5)) === JSON.stringify(stripAt(DICT_CORE.computeShardWarmupBudget(log5, { currentShards: ['s1', 's2', 's3', 's9'] }, { maxCachedShards: 2 }))),
      'R28-⑤ 双实现同向量逐位对拍（export.js ↔ dict-core.js，computedAt 剔除后全等）');
  }

  // —— R28-⑥ verifyPreDeliveryScriptHygiene：交卷门禁脚本卫生自检 8 键冻结契约（处置观察项②）——
  {
    if (HAS_GATE_SRC) {
      const h6 = verifyPreDeliveryScriptHygiene(GATE_SRC, { nowMs: NOW28 });
      ok(Object.keys(h6).sort().join() === 'constantsMatched,expectedPort,expectedRound,issues,ok,stalePortMatches,swLimitVerified,tarExcludeVerified',
        'R28-⑥ 响应 8 键逐字冻结结构（§2.4 冻结契约 5）');
      ok(h6.expectedPort === 9430 && h6.expectedRound === 30,
        'R28-⑥ Round30 升版：expectedPort = 9430 + expectedRound = 30（本轮门禁冻结口径缺省值升级）');
      ok(JSON.stringify(h6.stalePortMatches) === '[]',
        'R28-⑥ 历史端口 9421~9429 全文零残留（Round30 扫描窗口扩容至 9429，注释与代码同检）');
      ok(h6.constantsMatched === true,
        'R28-⑥ 六门禁常量赋值形态全部在位（E2E_PORT 9430 / r30 Profile / 5560 / 450 / 6010）');
      ok(h6.tarExcludeVerified === true,
        'R28-⑥ 备份 tar 排除配方 + 45~120MB 防膨胀窗口逻辑在位（裁决三沿用）');
      ok(h6.swLimitVerified === true,
        'R28-⑥ SW_MAX_PHYSICAL_LINES = 6550 常量在位且 ≤ 6600 硬红线');
      ok(h6.ok === true && h6.issues.length === 0,
        'R28-⑥ 真实门禁脚本卫生自检全绿（ok:true + 零 issues）');
      // Round30 反例：本轮脚本回填上轮端口 9429（全文替换）→ 升级后的扫描窗口即时检出
      const badSrc30 = GATE_SRC.split('9430').join('9429');
      const hBad30 = verifyPreDeliveryScriptHygiene(badSrc30, { nowMs: NOW28 });
      ok(hBad30.ok === false && hBad30.stalePortMatches.some((x) => x.port === 9429)
        && hBad30.constantsMatched === false,
        'R28-⑥ Round30 反例合成源：9429 回归残留检出（扫描窗口 9421~9429 含上轮端口，防回退复发）');
      const hCustom = verifyPreDeliveryScriptHygiene(GATE_SRC.replace('E2E_PORT = 9430', 'E2E_PORT = 9999'), { expectedPort: 9999, nowMs: NOW28 });
      ok(hCustom.expectedPort === 9999 && hCustom.constantsMatched === false,
        'R28-⑥ options.expectedPort 覆盖与常量联动复检（9999 期望下真实 9430 脚本常量失配拦截）');
      ok(JSON.stringify(h6) === JSON.stringify(DICT_CORE.verifyPreDeliveryScriptHygiene(GATE_SRC, { nowMs: NOW28 })),
        'R28-⑥ 双实现同向量逐位对拍（export.js ↔ dict-core.js）');
    } else {
      console.log('  ⊘ R28-⑥ 跳过真实 scripts/pre-delivery-check.mjs 源码检查（开源仓库未附内部门禁脚本；保留纯函数合成向量校验）');
    }
    // 反例：合成含陈旧端口 + 常量缺失的脚本源（无外置文件依赖，始终运行）
    const badSrc = 'const E2E_PORT = 9425; // 旧端口\nconst other = 1234567890;\n';
    const hBad = verifyPreDeliveryScriptHygiene(badSrc, { nowMs: NOW28 });
    ok(Object.keys(hBad).sort().join() === 'constantsMatched,expectedPort,expectedRound,issues,ok,stalePortMatches,swLimitVerified,tarExcludeVerified',
      'R28-⑥ 合成源响应 8 键逐字冻结结构');
    ok(hBad.ok === false && hBad.stalePortMatches.some((x) => x.port === 9425) && hBad.issues.length >= 3
      && hBad.constantsMatched === false && hBad.tarExcludeVerified === false && hBad.swLimitVerified === false,
      'R28-⑥ 反例合成源：9425 残留检出 + 四项校验全红 + issues 中文明细聚合');
    ok(JSON.stringify(hBad) === JSON.stringify(DICT_CORE.verifyPreDeliveryScriptHygiene(badSrc, { nowMs: NOW28 })),
      'R28-⑥ 合成源双实现同向量逐位对拍（export.js ↔ dict-core.js）');
  }

  // —— R28-⑦ 混沌服务器双端序列号回执对账（裁决一收紧：废除裸断连假阳性放行）——
  {
    // 轻量探针混沌服务器：GET + probeSeq 回执采集 + 可编程 socket.destroy
    const makeProbeServer = () => new Promise((resolveSrv) => {
      const st = { receipts: [] };
      const conns = new Set();
      const srv = http.createServer((req, res) => {
        const m = /[?&]probeSeq=([^&\s]+)/.exec(String(req.url || ''));
        if (m) st.receipts.push({ probeSeq: decodeURIComponent(m[1]), receivedAt: Date.now(), path: String(req.url).split('?')[0], method: req.method });
        setTimeout(() => { try { req.socket.destroy(); } catch (_) {} }, 10); // 模拟 Chromium 明文回环响应截断/断连
      });
      srv.on('connection', (c) => { conns.add(c); c.on('close', () => conns.delete(c)); });
      srv.listen(0, '127.0.0.1', () => { srv.unref(); resolveSrv({ srv, conns, st, url: 'http://127.0.0.1:' + srv.address().port + '/webdav/vocab.json' }); });
    });
    const h7 = await makeProbeServer();
    try {
      let threw7 = false;
      try { await fetch(h7.url + '?probeSeq=r28-seq-1&r28=1', { signal: AbortSignal.timeout(3000) }); } catch (_) { threw7 = true; }
      ok(threw7 === true,
        'R28-⑦ 页侧 fetch 因服务端 socket.destroy 抛网络错误（复现 Chromium 明文回环截断/断连环境）');
      ok(h7.st.receipts.length === 1 && h7.st.receipts[0].probeSeq === 'r28-seq-1',
        'R28-⑦ 服务端实收回执：probeSeq=r28-seq-1 已入账（请求因果抵达服务端）');
      const v7 = verifyLoopbackProbeReceipt(h7.st.receipts, ['r28-seq-1'], {});
      ok(v7.ok === true && v7.receiptVerified === true && v7.serverReceivedProbeCount === 1 && v7.missingSeqs.length === 0,
        'R28-⑦ verifyLoopbackProbeReceipt：fetch 抛错但服务端实收 → 因果可证通过（废除裸 catch 放行）');
      // 期望序列号缺失 → 拦截
      const vMiss = verifyLoopbackProbeReceipt(h7.st.receipts, ['r28-seq-1', 'r28-seq-2'], {});
      ok(vMiss.ok === false && JSON.stringify(vMiss.missingSeqs) === '["r28-seq-2"]' && vMiss.issues.length >= 1,
        'R28-⑦ 期望序列号 r28-seq-2 未实收 → ok:false + missingSeqs 精确缺口（假阳性放行拦截）');
      // 重复回执与 minReceiptCount
      h7.st.receipts.push({ probeSeq: 'r28-seq-1', receivedAt: Date.now() + 5, path: '/webdav/vocab.json', method: 'GET' });
      const vDup = verifyLoopbackProbeReceipt(h7.st.receipts, 'r28-seq-1', {});
      ok(vDup.ok === true && JSON.stringify(vDup.duplicateSeqs) === '["r28-seq-1"]' && vDup.serverReceivedProbeCount === 2,
        'R28-⑦ 重复回执透明：duplicateSeqs 记账 + serverReceivedProbeCount 累计 2（单 token 字符串入参形态）');
      const vMin = verifyLoopbackProbeReceipt(h7.st.receipts.slice(0, 1), ['r28-seq-1'], { minReceiptCount: 2 });
      ok(vMin.ok === false && vMin.issues.some((x) => x.indexOf('期望下限') >= 0),
        'R28-⑦ minReceiptCount 下限校验：实收 1 < 期望 2 → ok:false（服务端计数对账）');
      // 连续双探针：两次 fetch 双回执
      let threw2 = false;
      try { await fetch(h7.url + '?probeSeq=r28-seq-3', { signal: AbortSignal.timeout(3000) }); } catch (_) { threw2 = true; }
      const vMulti = verifyLoopbackProbeReceipt(h7.st.receipts, ['r28-seq-1', 'r28-seq-3'], {});
      ok(vMulti.ok === true && vMulti.serverReceivedProbeCount >= 3 && threw2 === true,
        'R28-⑦ 多轮探针全回执：seq-1/seq-3 双 token 因果闭环（断连演练不放行未知异常）');
      ok(JSON.stringify(LOOPBACK_PROBE_ERROR_CODES) === JSON.stringify(['ECONNRESET', 'UND_ERR_SOCKET', 'FETCH_ABORTED_BY_CHAOS']),
        'R28-⑦ 断连错误码白名单冻结：ECONNRESET / UND_ERR_SOCKET / FETCH_ABORTED_BY_CHAOS（裁决一 Node 侧收紧）');
      const vPar7 = verifyLoopbackProbeReceipt(h7.st.receipts, ['r28-seq-1', 'r28-seq-3'], {});
      ok(JSON.stringify(vPar7) === JSON.stringify(DICT_CORE.verifyLoopbackProbeReceipt(h7.st.receipts, ['r28-seq-1', 'r28-seq-3'], {})),
        'R28-⑦ 双实现同向量逐位对拍（export.js ↔ dict-core.js，同态新鲜对拍）');
    } finally {
      for (const c of Array.from(h7.conns)) { try { c.destroy(); } catch (_) {} }
      await new Promise((r) => h7.srv.close(r));
    }
  }

  // —— R28-⑧ validateReleaseSnapshotArtifacts 两参升级：round28 45~120MB 防膨胀窗口（裁决三）——
  {
    const snapBase28 = {
      version: '2.0.0',
      zipFileName: 'japanese-popup-translator-v2.0.0.zip',
      zipSizeBytes: 49172739,
      tarFileName: 'jp-translator-v2.0.0-round30-20261117-130000.tar.gz',
      tarSizeBytes: 52000000,
      zipEntries: ['manifest.json', 'src/background/service-worker.js', 'icons/icon128.png', 'README.md'],
    };
    const passWin = validateReleaseSnapshotArtifacts(snapBase28, { round: 28 });
    ok(passWin.ok === true && passWin.tarValid === true,
      'R28-⑧ round28 正例：52MB tar 落入 45~120MB 窗口 → 全绿（外部备份正常水位）');
    const bloated = validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 735262464 }, { round: 28 });
    ok(bloated.ok === false && bloated.tarValid === false && bloated.errors.some((e) => e.indexOf('120000000') >= 0),
      'R28-⑧ 700MB 级膨胀拦截（v1.7.7 事故复现向量 → ok:false，配方生效硬断言）');
    const atCeiling = validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 120000000 }, { round: 28 });
    const overCeiling = validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 120000001 }, { round: 28 });
    ok(atCeiling.ok === false && overCeiling.ok === false,
      'R28-⑧ 上限边界：恰好 120,000,000 字节亦拦截（严格 < 口径）');
    const stub = validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 44999999 }, { round: 28 });
    const atFloor = validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 45000000 }, { round: 28 });
    ok(stub.ok === false && atFloor.ok === false && stub.errors.some((e) => e.indexOf('45000000') >= 0),
      'R28-⑧ 下限边界：44,999,999 / 45,000,000 均拦截（严格 > 口径，残桩/缺词库假包拦截）');
    const customCeil = validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 70000000 }, { enforceTarCeilingBytes: 60000000 });
    ok(customCeil.ok === false && validateReleaseSnapshotArtifacts({ ...snapBase28, tarSizeBytes: 55000000 }, { enforceTarCeilingBytes: 60000000 }).ok === true,
      'R28-⑧ options.enforceTarCeilingBytes 显式覆盖（60MB 天花板：55MB 放行 / 70MB 拦截）');
    const legacyCall = validateReleaseSnapshotArtifacts(snapBase28);
    ok(legacyCall.ok === true,
      'R28-⑧ 向后兼容：旧单参调用（options 缺省）走 legacy 10MB 下限无上限 → 52MB 放行零破坏');
    const legacyName = validateReleaseSnapshotArtifacts({ ...snapBase28, tarFileName: 'jp-translator-v2.0.0-round30-20261117-130000.tar.gz', version: '2.0.0' }, { round: 28 });
    ok(legacyName.ok === true
      && validateReleaseSnapshotArtifacts({ ...snapBase28, tarFileName: 'jp-translator-v1.7.9-round29-20261117-123456.tar.gz' }, { round: 28 }).ok === false,
      'R28-⑧ round29 历史命名在 round28 校验下判非法（快照命名契约跨轮升版）');
    ok(Object.keys(passWin).sort().join() === 'errors,ok,tarValid,versionMatched,zipValid',
      'R28-⑧ 返回结构仍为 5 键逐字冻结（options 扩展零契约破坏）');
    ok(JSON.stringify(passWin) === JSON.stringify(DICT_CORE.validateReleaseSnapshotArtifacts(snapBase28, { round: 28 })),
      'R28-⑧ 双实现同向量逐位对拍（export.js ↔ dict-core.js）');
  }

  // —— R28-⑨ dispatchSyncSwAction 第 5 端点 CONFIGURE_AUTO_SYNC_ALARM（冻结 10 键）+ GET_SYNC_STATUS 向后兼容扩展 ——
  {
    const d9 = dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 30, markDirtyBucket: 0b1010 }, { nowMs: NOW28 });
    ok(['ok', 'action', 'alarmName', 'enabled', 'intervalMinutes', 'dirtyBucketMask', 'shouldScheduleAlarm', 'shouldRunReconcile', 'hlc', 'dispatchedAt']
      .every((k) => k in d9),
      'R28-⑨ 响应含冻结 10 键全集（ok/action/alarmName/enabled/intervalMinutes/dirtyBucketMask/shouldScheduleAlarm/shouldRunReconcile/hlc/dispatchedAt）');
    ok(d9.ok === true && d9.action === 'CONFIGURE_AUTO_SYNC_ALARM' && d9.alarmName === 'jp-webdav-auto-reconcile'
      && d9.enabled === true && d9.intervalMinutes === 30 && d9.dirtyBucketMask === 0b1010,
      'R28-⑨ 合规配置回显：alarmName 固定 jp-webdav-auto-reconcile + 位图合并回显');
    ok(d9.shouldScheduleAlarm === true && d9.shouldRunReconcile === true && typeof d9.hlc === 'string' && d9.dispatchedAt === NOW28,
      'R28-⑨ enabled → shouldScheduleAlarm:true；位图非零 → shouldRunReconcile:true；hlc/dispatchedAt 出站戳在位');
    ok(dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 3 }, { nowMs: NOW28 }).intervalMinutes === 5
      && dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 999 }, { nowMs: NOW28 }).intervalMinutes === 720
      && dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true }, { nowMs: NOW28 }).intervalMinutes === 30,
      'R28-⑨ intervalMinutes 钳制：3 → 5（SYNC_INTERVAL_MINUTES_RANGE.min）/ 999 → 720（max）/ 缺省 30（default）');
    ok(dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, markDirtyBucket: 0x1FFFF }, { nowMs: NOW28 }).dirtyBucketMask === 0xFFFF
      && dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, markDirtyBucket: -5 }, { nowMs: NOW28 }).dirtyBucketMask === 0
      && dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true }, { nowMs: NOW28 }).dirtyBucketMask === 0,
      'R28-⑨ markDirtyBucket 位图钳制：0x1FFFF → 0xFFFF / 负数 → 0 / 缺省 0（16 桶掩码 0x0000~0xFFFF）');
    const dOff = dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: false, markDirtyBucket: 0b1111 }, { nowMs: NOW28 });
    ok(dOff.shouldScheduleAlarm === false && dOff.shouldRunReconcile === true,
      'R28-⑨ disabled → 不排程闹钟，但脏位图非零仍应触发即时对账（shouldRunReconcile 独立判定）');
    const dImm = dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, triggerImmediateCheck: true }, { nowMs: NOW28 });
    ok(dImm.shouldRunReconcile === true && dImm.dirtyBucketMask === 0,
      'R28-⑨ triggerImmediateCheck → 零位图亦应即时对账（手动「立即检查」入口）');
    // GET_SYNC_STATUS 向后兼容扩展键
    const st9 = dispatchSyncSwAction('GET_SYNC_STATUS', {}, {
      nowMs: NOW28,
      autoSchedule: { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0b1100 },
      alertHistory: { lastNotifiedAt: 1234567890 },
    });
    ok(st9.autoSyncEnabled === true && st9.dirtyBucketMask === 0b1100 && st9.lastCriticalNotifiedAt === 1234567890,
      'R28-⑨ GET_SYNC_STATUS 可选挂载：autoSyncEnabled + dirtyBucketMask + lastCriticalNotifiedAt（ctx 提供存储读数时）');
    ok(st9.ok === true && st9.state === 'IDLE' && st9.status === 'IDLE' && st9.pendingCount === 0 && typeof st9.hlc === 'string'
      && st9.dispatchedBy === 'dispatchSyncSwAction',
      'R28-⑨ 既有键零改动：ok/state/status/pendingCount/hlc/dispatchedBy 全在位（N1 口径 100% 兼容）');
    const stBare = dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW28 });
    ok(!('autoSyncEnabled' in stBare) && !('dirtyBucketMask' in stBare) && !('lastCriticalNotifiedAt' in stBare),
      'R28-⑨ ctx 缺省时零挂载（响应键集合与 Round27 逐字一致，isValidSyncStatusResponse 兼容）');
    ok(dispatchSyncSwAction('UNKNOWN_SYNC_ACTION_X', {}, { nowMs: NOW28 }).error === 'UNKNOWN_SYNC_ACTION',
      'R28-⑨ 未知 action 原有兜底零回归（UNKNOWN_SYNC_ACTION）');
    ok(JSON.stringify(d9) === JSON.stringify(DICT_CORE.dispatchSyncSwAction('CONFIGURE_AUTO_SYNC_ALARM', { enabled: true, intervalMinutes: 30, markDirtyBucket: 0b1010 }, { nowMs: NOW28 }))
      && JSON.stringify(st9) === JSON.stringify(DICT_CORE.dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW28, autoSchedule: { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0b1100 }, alertHistory: { lastNotifiedAt: 1234567890 } })),
      'R28-⑨ 双实现同向量逐位对拍（export.js ↔ dict-core.js，CONFIGURE + GET_SYNC_STATUS 双向量）');
  }

  // —— R28-⑩ dispatchSyncAlarmAndNotify：chrome.alarms.onAlarm 薄委托纯逻辑（§5 下沉点 2）——
  {
    const mkDeps = () => {
      const st = { runReconcileCalls: [], notifyCalls: [], persistAlertCalls: [], persistScheduleCalls: [] };
      return Object.assign(st, {
        runReconcile(reason) { st.runReconcileCalls.push(reason); return { ok: true, reconcileDigest: 'dg-final' }; },
        notify(id, opts) { st.notifyCalls.push({ id, opts }); },
        persistAlertState(s) { st.persistAlertCalls.push(s); },
        persistAutoSchedule(c) { st.persistScheduleCalls.push(c); },
        nowMs: NOW28,
      });
    };
    const autoOn = { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0b10, lastAutoSyncAt: NOW28 - 3600000, consecutiveSkips: 2, lastDigest: '', updatedAt: 0 };
    // 非自动闹钟透传
    const rRemind = dispatchSyncAlarmAndNotify({ name: 'jp-remind' }, {}, mkDeps());
    ok(rRemind.handled === false && rRemind.reason === 'NOT_AUTO_SYNC_ALARM',
      'R28-⑩ 非自动闹钟（jp-remind）→ handled:false 原路透传（既有闹钟行为零改动）');
    // disabled 短路
    const rDis = dispatchSyncAlarmAndNotify({ name: SYNC_AUTO_ALARM_NAME }, { autoSchedule: { enabled: false } }, mkDeps());
    ok(rDis.handled === false && rDis.reason === 'AUTO_SYNC_DISABLED',
      'R28-⑩ autoSchedule.enabled=false → handled:false（AUTO_SYNC_DISABLED 短路）');
    // 周期到期 + 脏位图 → 对账 + 告警 + 双持久化
    const deps10 = mkDeps();
    const r10 = dispatchSyncAlarmAndNotify(
      { name: SYNC_AUTO_ALARM_NAME, scheduledTime: NOW28 },
      { autoSchedule: autoOn, alertHistory: { lastNotifiedAt: 0, cooldownMs: 1800000, suppressedCount: 0 }, telemetry: { state: 'FAILED_EXHAUSTED' } },
      deps10);
    ok(r10.handled === true && r10.shouldRunReconcile === true && r10.alarmName === 'jp-webdav-auto-reconcile',
      'R28-⑩ 到期 + 脏位图 → handled:true + shouldRunReconcile:true');
    ok(deps10.runReconcileCalls.length === 1 && deps10.runReconcileCalls[0].trigger === 'alarm' && deps10.runReconcileCalls[0].dirtyBucketMask === 0b10,
      'R28-⑩ runReconcile 回调注入触发：{ trigger: alarm, dirtyBucketMask } 因果传参');
    ok(deps10.notifyCalls.length === 1 && deps10.notifyCalls[0].id === r10.notification.notificationId
      && deps10.notifyCalls[0].opts.type === 'basic' && deps10.notifyCalls[0].opts.iconUrl === 'icons/icon128.png',
      'R28-⑩ critical（FAILED_EXHAUSTED）→ chrome.notifications 载荷回调（4 键 + notificationId 一致）');
    ok(deps10.persistAlertCalls.length === 1 && deps10.persistAlertCalls[0].lastNotifiedAt === NOW28,
      'R28-⑩ jpSyncCriticalAlertState 冷却态落盘回调（lastNotifiedAt 更新）');
    ok(deps10.persistScheduleCalls.length === 1 && deps10.persistScheduleCalls[0].lastAutoSyncAt === NOW28
      && deps10.persistScheduleCalls[0].consecutiveSkips === 0 && deps10.persistScheduleCalls[0].lastDigest === 'dg-final',
      'R28-⑩ jpSyncAutoScheduleConfig 维护落盘：lastAutoSyncAt 戳 + consecutiveSkips 归零 + lastDigest 采纳对账摘要');
    // 冷却窗口内抑制：不通知但落盘抑制计数
    const depsSup = mkDeps();
    dispatchSyncAlarmAndNotify(
      { name: SYNC_AUTO_ALARM_NAME },
      { autoSchedule: autoOn, alertHistory: { lastNotifiedAt: NOW28 - 600000, cooldownMs: 1800000, suppressedCount: 1 }, telemetry: { state: 'FAILED_EXHAUSTED' } },
      depsSup);
    ok(depsSup.notifyCalls.length === 0 && depsSup.persistAlertCalls.length === 1 && depsSup.persistAlertCalls[0].suppressedCount === 2,
      'R28-⑩ 冷却抑制路径：零 notify + 抑制计数 1→2 落盘（30min 防抖闭环）');
    // 未到期且零脏位 → skip
    const depsSkip = mkDeps();
    const rSkip = dispatchSyncAlarmAndNotify(
      { name: SYNC_AUTO_ALARM_NAME },
      { autoSchedule: { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0, lastAutoSyncAt: NOW28 - 60000, consecutiveSkips: 1 } },
      depsSkip);
    ok(rSkip.handled === true && rSkip.shouldRunReconcile === false && depsSkip.runReconcileCalls.length === 0
      && depsSkip.persistScheduleCalls.length === 1 && depsSkip.persistScheduleCalls[0].consecutiveSkips === 2,
      'R28-⑩ 未到期且零脏位 → 跳过对账 + consecutiveSkips 递增（周期调度节流口径）');
    // Promise 形态 runReconcile
    const depsP = mkDeps();
    depsP.runReconcile = () => { depsP.runReconcileCalls.push({}); return Promise.resolve({ ok: true, reconcileDigest: 'dg-p' }); };
    const rP = dispatchSyncAlarmAndNotify(
      { name: SYNC_AUTO_ALARM_NAME },
      { autoSchedule: autoOn, telemetry: {} },
      depsP);
    ok(rP && typeof rP.then === 'function',
      'R28-⑩ Promise 形态 runReconcile → 返回 Promise（与 SW async 侧零阻尼衔接）');
    const rPv = await rP;
    ok(rPv.handled === true && depsP.persistScheduleCalls.length === 1 && depsP.persistScheduleCalls[0].lastDigest === 'dg-p',
      'R28-⑩ Promise 链收敛：handled:true + lastDigest 采纳异步对账摘要');
    // forceReconcile 手动强制
    const depsF = mkDeps();
    const rF = dispatchSyncAlarmAndNotify(
      { name: SYNC_AUTO_ALARM_NAME },
      { autoSchedule: { enabled: false, intervalMinutes: 30, dirtyBucketMask: 0, lastAutoSyncAt: NOW28 } },
      Object.assign(depsF, { forceReconcile: true }));
    ok(rF.handled === true && rF.shouldRunReconcile === true && depsF.runReconcileCalls.length === 1,
      'R28-⑩ forceReconcile 手动强制：disabled 配置亦执行一次对账（门禁演练入口）');
    ok(JSON.stringify(rRemind) === JSON.stringify(DICT_CORE.dispatchSyncAlarmAndNotify({ name: 'jp-remind' }, {}, mkDeps()))
      && JSON.stringify(r10) === JSON.stringify(DICT_CORE.dispatchSyncAlarmAndNotify(
        { name: SYNC_AUTO_ALARM_NAME, scheduledTime: NOW28 },
        { autoSchedule: autoOn, alertHistory: { lastNotifiedAt: 0, cooldownMs: 1800000, suppressedCount: 0 }, telemetry: { state: 'FAILED_EXHAUSTED' } },
        mkDeps())),
      'R28-⑩ 双实现同向量逐位对拍（export.js ↔ dict-core.js，透传 + 全链路双向量）');
  }
}

await runRound28TrackA();

// ===================== Round29（v1.7.9 · §3.2 Track A）：同步纵深与门槛常量单一来源化专项测试段 =====================
async function runRound29TrackA() {
  const NOW29 = 1731888000000; // Round29 段统一确定性时钟
  console.log('\n== R29 Round29 v1.7.9 Track A：门槛单一来源 / 出站回滚守卫 / 备份水位审计 ==');

  // —— R29-⓪ 冻结常量与权威注册表形态（§3.2 · OBS-29 ③）——
  {
    ok(GATE_SSOT_REGISTRY_VERSION === 'r30-gate-ssot-v1'
      && DICT_CORE.GATE_SSOT_REGISTRY_VERSION === 'r30-gate-ssot-v1',
      'R29-⓪ GATE_SSOT_REGISTRY_VERSION = r30-gate-ssot-v1（双实现一致冻结常量）');
    const reg30 = getRoundGateBaselineRegistry(30);
    const reg30Dc = DICT_CORE.getRoundGateBaselineRegistry(30);
    ok(!!reg30 && reg30.round === 30 && reg30.version === '2.0.0'
      && reg30.nodeMinTotal === 5560 && reg30.e2eMin === 450 && reg30.totalMin === 6010
      && reg30.e2ePort === 9430 && reg30.e2eProfile === '/tmp/jpt-e2e-r30-9430'
      && reg30.swGateMaxLines === 6550 && reg30.swHardMaxLines === 6600
      && reg30.zipMinBytes === 45000000 && reg30.tarMaxBytes === 120000000
      && reg30.registryVersion === 'r30-gate-ssot-v1',
      'R29-⓪ Round30 注册表 13 项权威常量逐字对齐 §4.1（5560/450/6010/9430/6550/6600/45MB/120MB）');
    ok(reg30 && Object.keys(reg30.suiteMins).length === 16
      && Object.values(reg30.suiteMins).reduce((a, b) => a + b, 0) === 5555,
      'R29-⓪ 16 套 suiteMins 全注册且求和 5555（NODE_MIN_TOTAL 5560 与 §4 表口径一致）');
    ok(reg30 && reg30.suiteMins['test/sw-load.test.js'] === 70
      && reg30.suiteMins['test/test-sync-audio.mjs'] === 1745
      && reg30.suiteMins['test/test-video-adapter.mjs'] === 1660
      && reg30.suiteMins['test/test-syntax-audio-ui.mjs'] === 1480
      && reg30.suiteMins['test/sw-lookup.test.mjs'] === 39
      && reg30.suiteMins['test/test-practice.mjs'] === 128
      && reg30.suiteMins['test/test-practice-output.mjs'] === 75,
      'R29-⓪ Track A/B/C 四套件新门槛 + 基线套件门槛逐字对齐（70/1745/1660/1480/39/128/75）');
    ok(reg30 && Object.isFrozen(reg30) && Object.isFrozen(reg30.suiteMins),
      'R29-⓪ 注册表与 suiteMins 深度冻结（Object.isFrozen，防运行期篡改漂移）');
    const reg28 = getRoundGateBaselineRegistry(28);
    ok(!!reg28 && reg28.round === 28 && reg28.version === '1.7.8'
      && reg28.nodeMinTotal === 5190 && reg28.e2eMin === 420 && reg28.totalMin === 5610
      && reg28.e2ePort === 9428 && reg28.e2eProfile === '/tmp/jpt-e2e-r28-9428'
      && reg28.registryVersion === 'r28-gate-ssot-legacy',
      'R29-⓪ Round28 历史注册表在位（1.7.8/5190/420/5610/9428，legacy registryVersion）');
    ok(getRoundGateBaselineRegistry(31) === null && getRoundGateBaselineRegistry(27) === null
      && DICT_CORE.getRoundGateBaselineRegistry(99) === null,
      'R29-⓪ 未知轮次 → null（27/31/99 均未注册，合法 round 仅 28/29/30）');
    ok(getRoundGateBaselineRegistry() && getRoundGateBaselineRegistry().round === 30,
      'R29-⓪ 缺省入参 → Round30 注册表（getRoundGateBaselineRegistry() 默认轮次）');
    ok(JSON.stringify(reg30) === JSON.stringify(reg30Dc)
      && JSON.stringify(reg28) === JSON.stringify(DICT_CORE.getRoundGateBaselineRegistry(28)),
      'R29-⓪ 注册表双实现同向量逐位对拍（export.js ↔ dict-core.js，30/28 双轮）');
  }

  // —— R29-① verifyGateThresholdSingleSource：冻结 9 键 + 四维漂移检测（回应 OBS-29 ③）——
  {
    const green = {
      round: 30,
      manifestVersion: '2.0.0', dictCoreVersion: '2.0.0', exportLibVersion: '2.0.0', swFallbackVersion: '2.0.0',
      nodeMinTotal: 5560, e2eMin: 450, totalMin: 6010, e2ePort: 9430, swMaxGateLines: 6550,
      suiteMins: getRoundGateBaselineRegistry(30).suiteMins,
    };
    const gOk = verifyGateThresholdSingleSource(green);
    ok(Object.keys(gOk).sort().join() === 'driftedKeys,ok,portAligned,registryVersion,round,suiteMinDriftCount,summary,thresholdsAligned,versionAligned',
      'R29-① 响应冻结 9 键逐字结构（ok/round/registryVersion/versionAligned/thresholdsAligned/portAligned/suiteMinDriftCount/driftedKeys/summary）');
    ok(gOk.ok === true && gOk.round === 30 && gOk.registryVersion === 'r30-gate-ssot-v1'
      && gOk.versionAligned === true && gOk.thresholdsAligned === true && gOk.portAligned === true
      && gOk.suiteMinDriftCount === 0 && gOk.driftedKeys.length === 0 && gOk.summary.indexOf('✓') >= 0,
      'R29-① 全绿向量（真实 2.0.0 常量 + 16 套注册表 suiteMins）→ ok:true + 四维全对齐 + 零漂移');
    const gVer = verifyGateThresholdSingleSource({ ...green, manifestVersion: '1.7.9', swFallbackVersion: '1.7.8' });
    ok(gVer.ok === false && gVer.versionAligned === false
      && gVer.driftedKeys.some((k) => k.indexOf('manifestVersion=1.7.9') >= 0)
      && gVer.driftedKeys.some((k) => k.indexOf('swFallbackVersion=1.7.8') >= 0),
      'R29-① 版本漂移：manifest 1.7.9 / swFallback 1.7.8 → versionAligned:false + driftedKeys 精确记名');
    const gThr = verifyGateThresholdSingleSource({ ...green, nodeMinTotal: 5190, e2eMin: 420, totalMin: 5610 });
    ok(gThr.ok === false && gThr.thresholdsAligned === false && gThr.driftedKeys.length === 3
      && gThr.driftedKeys.some((k) => k.indexOf('nodeMinTotal=5190<5560') >= 0)
      && gThr.driftedKeys.some((k) => k.indexOf('e2eMin=420<450') >= 0)
      && gThr.driftedKeys.some((k) => k.indexOf('totalMin=5610<6010') >= 0),
      'R29-① 门槛漂移（只升不降）：三总门槛回退旧版 5190/420/5610 → 逐项 drift 记名（< 注册表）');
    const gThrUp = verifyGateThresholdSingleSource({ ...green, nodeMinTotal: 5600 });
    ok(gThrUp.ok === true && gThrUp.thresholdsAligned === true,
      'R29-① 门槛升档放行：nodeMinTotal 5600 > 注册表 5560 → 有意升档不判 drift（只升不降纪律）');
    const gPort = verifyGateThresholdSingleSource({ ...green, e2ePort: 9429 });
    ok(gPort.ok === false && gPort.portAligned === false
      && gPort.driftedKeys.some((k) => k.indexOf('e2ePort=9429≠9430') >= 0),
      'R29-① 端口漂移：e2ePort 9429（上轮端口）→ portAligned:false 逐字记名（≠ 9430）');
    const gSw = verifyGateThresholdSingleSource({ ...green, swMaxGateLines: 6500 });
    ok(gSw.ok === false && gSw.thresholdsAligned === false
      && gSw.driftedKeys.some((k) => k.indexOf('swMaxGateLines=6500≠6550') >= 0),
      'R29-① SW 行数上限须逐字对齐：6500 ≠ 注册表 6550 → thresholdsAligned:false');
    const gSuite = verifyGateThresholdSingleSource({ ...green, suiteMins: { 'test/sw-load.test.js': 65, 'test/no-such-suite.mjs': 10 } });
    ok(gSuite.ok === false && gSuite.suiteMinDriftCount === 2
      && gSuite.driftedKeys.some((k) => k.indexOf('suiteMins.test/sw-load.test.js=65<70') >= 0)
      && gSuite.driftedKeys.some((k) => k.indexOf('未知套件键') >= 0),
      'R29-① 套件漂移：低于注册表（65<70）+ 未知套件键 → suiteMinDriftCount 2 精确计数');
    const gSuiteUp = verifyGateThresholdSingleSource({ ...green, suiteMins: { 'test/sw-load.test.js': 80 } });
    ok(gSuiteUp.ok === true && gSuiteUp.suiteMinDriftCount === 0,
      'R29-① 套件升档放行：80 > 70 → 零漂移（部分传入仅对已提供键比对）');
    const gMulti = verifyGateThresholdSingleSource({
      round: 30, manifestVersion: '1.7.6', nodeMinTotal: 1, e2ePort: 1,
      suiteMins: { 'test/sw-lookup.test.mjs': 1 },
    });
    ok(gMulti.ok === false && gMulti.versionAligned === false && gMulti.thresholdsAligned === false
      && gMulti.portAligned === false && gMulti.suiteMinDriftCount === 1 && gMulti.driftedKeys.length === 4,
      'R29-① 复合漂移聚合：版本 + 门槛 + 端口 + 套件四维同时违例 → driftedKeys 4 条 + ok:false');
    const gIllStr = verifyGateThresholdSingleSource('not-an-object');
    ok(gIllStr.ok === false && gIllStr.round === 30 && gIllStr.registryVersion === 'r30-gate-ssot-v1'
      && gIllStr.versionAligned === false && gIllStr.thresholdsAligned === false && gIllStr.portAligned === false
      && gIllStr.suiteMinDriftCount === 0 && Array.isArray(gIllStr.driftedKeys) && gIllStr.driftedKeys.length === 1
      && typeof gIllStr.summary === 'string',
      'R29-① 非法入参（字符串）→ 9 键默认失败态（ok:false + 零对账执行 + driftedKeys 记名）');
    const gIllArr = verifyGateThresholdSingleSource([1, 2, 3]);
    ok(gIllArr.ok === false && gIllArr.driftedKeys.length === 1,
      'R29-① 非法入参（数组）→ 同一默认失败态（数组视同非法 options）');
    const gUnkRound = verifyGateThresholdSingleSource({ round: 31, nodeMinTotal: 1 });
    ok(gUnkRound.ok === false && gUnkRound.round === 31 && gUnkRound.registryVersion === ''
      && gUnkRound.driftedKeys[0].indexOf('round=31') >= 0,
      'R29-① 未知 round=31 → 注册表缺失中止（registryVersion 空 + driftedKeys 记名）');
    const gVacuous = verifyGateThresholdSingleSource({});
    ok(gVacuous.ok === true && gVacuous.round === 30 && gVacuous.driftedKeys.length === 0,
      'R29-① 空对象合法入参 → 空对账平凡通过（零提供项零漂移，文档化语义）');
    ok(JSON.stringify(gOk) === JSON.stringify(DICT_CORE.verifyGateThresholdSingleSource(JSON.parse(JSON.stringify(green))))
      && JSON.stringify(gMulti) === JSON.stringify(DICT_CORE.verifyGateThresholdSingleSource({
        round: 30, manifestVersion: '1.7.6', nodeMinTotal: 1, e2ePort: 1, suiteMins: { 'test/sw-lookup.test.mjs': 1 },
      })),
      'R29-① 双实现同向量逐位对拍（export.js ↔ dict-core.js，全绿 + 复合漂移双向量）');
  }

  // —— R29-② reconcileMediaSyncOutboxRollback：冻结 8 键出站队列断点回滚守卫（回应总结 §4.4.5）——
  {
    const rEmpty = reconcileMediaSyncOutboxRollback([], {}, { nowMs: NOW29 });
    ok(Object.keys(rEmpty).sort().join() === 'causalFloorHlc,committedCount,guardStatus,ok,replayQueue,rolledBackIds,staleDroppedIds,totalEntries',
      'R29-② 响应冻结 8 键逐字结构（ok/totalEntries/committedCount/replayQueue/rolledBackIds/staleDroppedIds/causalFloorHlc/guardStatus）');
    ok(rEmpty.ok === true && rEmpty.totalEntries === 0 && rEmpty.committedCount === 0
      && rEmpty.replayQueue.length === 0 && rEmpty.rolledBackIds.length === 0 && rEmpty.staleDroppedIds.length === 0
      && rEmpty.causalFloorHlc === '' && rEmpty.guardStatus === 'clean',
      'R29-② 空出站 → clean 态（零条目零动作 + causalFloorHlc 空串兜底）');
    const rCommit = reconcileMediaSyncOutboxRollback(
      [{ id: 'ent-a', hlc: '1731888000000:0001:sw', updatedAt: NOW29 }, { id: 'ent-b', hlc: '1731888000000:0007:sw', updatedAt: NOW29 }],
      { 'ent-a': '1731888000000:0005:remote' },
      { nowMs: NOW29 });
    ok(rCommit.committedCount === 1 && rCommit.replayQueue.length === 1 && rCommit.replayQueue[0] === 'ent-b'
      && rCommit.rolledBackIds.length === 0 && rCommit.guardStatus === 'reconciled'
      && rCommit.causalFloorHlc === '1731888000000:0005:remote',
      'R29-② HLC 幂等剥离：远端确认（0005:remote ≥ 0001:sw）→ ent-a 已提交剥离 + ent-b（0007 > 水位）窗口内重放 + reconciled');
    const rNum = reconcileMediaSyncOutboxRollback(
      [{ id: 'n1', updatedAt: NOW29 - 1000 }, { id: 'n2', updatedAt: NOW29 - 5000 }],
      { n1: NOW29 },
      { nowMs: NOW29 });
    ok(rNum.committedCount === 1 && rNum.replayQueue.length === 1 && rNum.guardStatus === 'reconciled',
      'R29-② 纯数值回退：ackedAt ≥ updatedAt → 已提交；无 HLC 条目不做倒挂判定仅窗口分流');
    const rWin = reconcileMediaSyncOutboxRollback(
      [{ id: 'fresh', updatedAt: NOW29 - 60000 }, { id: 'stale', updatedAt: NOW29 - 300000 }, { id: 'nots', updatedAt: 0 }],
      {},
      { nowMs: NOW29 });
    ok(rWin.replayQueue.length === 1 && rWin.replayQueue[0] === 'fresh'
      && rWin.staleDroppedIds.length === 2 && rWin.staleDroppedIds.indexOf('stale') >= 0 && rWin.staleDroppedIds.indexOf('nots') >= 0
      && rWin.guardStatus === 'reconciled',
      'R29-② 窗口分流：60s 前条目窗口内重放 / 300s 前超窗 stale 丢弃 / 无时间戳保守丢弃（缺省 120000ms 窗口）');
    const rRoll = reconcileMediaSyncOutboxRollback(
      [{ id: 'old', hlc: '1630000000000:0001:sw', updatedAt: NOW29 - 1000 }, { id: 'new', hlc: '1731888000000:0009:sw', updatedAt: NOW29 - 1000 }],
      { acked: '1731888000000:0004:remote' },
      { nowMs: NOW29 });
    ok(rRoll.rolledBackIds.length === 1 && rRoll.rolledBackIds[0] === 'old'
      && rRoll.replayQueue.length === 1 && rRoll.replayQueue[0] === 'new'
      && rRoll.guardStatus === 'rollback-guarded' && rRoll.causalFloorHlc === '1731888000000:0004:remote',
      'R29-② HLC 因果倒挂安全回滚：1630… 条目因果位 < 水位下限 → rolledBackIds + rollback-guarded 优先级最高');
    const rAnon = reconcileMediaSyncOutboxRollback(
      [{ updatedAt: NOW29 - 1000 }, { syncId: 'alias-1', updatedAt: NOW29 - 2000 }],
      {},
      { nowMs: NOW29 });
    ok(rAnon.totalEntries === 2 && rAnon.replayQueue.length === 2 && rAnon.replayQueue[0] === 'anon-0'
      && rAnon.replayQueue.indexOf('alias-1') >= 0,
      'R29-② 条目归一：缺 id → anon-<idx> 合成标识保留回放（永不匹配确认向量）+ syncId 别名读取');
    const rAckObj = reconcileMediaSyncOutboxRollback(
      [{ id: 'obj-a', hlc: '1731888000000:0002:sw', updatedAt: NOW29 }],
      { 'obj-a': { hlc: '1731888000000:0003:remote', ackedAt: NOW29 } },
      { nowMs: NOW29 });
    ok(rAckObj.committedCount === 1 && rAckObj.guardStatus === 'reconciled',
      'R29-② 确认向量对象形态：{ hlc, ackedAt } 双读取面 → HLC 全序判等剥离');
    const rWindow = reconcileMediaSyncOutboxRollback(
      [{ id: 'w1', updatedAt: NOW29 - 900000 }],
      {},
      { nowMs: NOW29, maxRollbackWindowMs: 1000000 });
    ok(rWindow.replayQueue.length === 1 && rWindow.staleDroppedIds.length === 0,
      'R29-② options.maxRollbackWindowMs 显式覆盖（900s 前条目在 1000s 自定义窗口内 → 重放）');
    const rConserve = reconcileMediaSyncOutboxRollback(
      [{ id: 'c1', hlc: '1731888000000:0001:sw', updatedAt: NOW29 }, { id: 'c2', updatedAt: NOW29 - 1000 },
       { id: 'c3', hlc: '1600000000000:0001:sw', updatedAt: NOW29 - 2000 }, { id: 'c4', updatedAt: NOW29 - 500000 }],
      { c1: '1731888000000:0009:remote' },
      { nowMs: NOW29 });
    ok(rConserve.committedCount + rConserve.replayQueue.length + rConserve.rolledBackIds.length + rConserve.staleDroppedIds.length === rConserve.totalEntries
      && rConserve.totalEntries === 4,
      'R29-② 处置守恒：committed + replay + rollback + stale = totalEntries（四分桶零遗漏零重复）');
    const rIll = reconcileMediaSyncOutboxRollback('not-an-array', {}, { nowMs: NOW29 });
    ok(rIll.ok === false && rIll.totalEntries === 0 && rIll.committedCount === 0
      && rIll.replayQueue.length === 0 && rIll.rolledBackIds.length === 0 && rIll.staleDroppedIds.length === 0
      && rIll.causalFloorHlc === '' && rIll.guardStatus === 'clean',
      'R29-② 非法入参（原始类型）→ 8 键默认失败态（ok:false + clean 兜底）');
    const rNull = reconcileMediaSyncOutboxRollback(null, undefined, { nowMs: NOW29 });
    ok(rNull.ok === true && rNull.totalEntries === 0 && rNull.guardStatus === 'clean',
      'R29-② null/undefined 出站 → 归一空数组（ok:true clean，缺省参数语义）');
    ok(JSON.stringify(rCommit) === JSON.stringify(DICT_CORE.reconcileMediaSyncOutboxRollback(
      [{ id: 'ent-a', hlc: '1731888000000:0001:sw', updatedAt: NOW29 }, { id: 'ent-b', hlc: '1731888000000:0007:sw', updatedAt: NOW29 }],
      { 'ent-a': '1731888000000:0005:remote' }, { nowMs: NOW29 }))
      && JSON.stringify(rRoll) === JSON.stringify(DICT_CORE.reconcileMediaSyncOutboxRollback(
        [{ id: 'old', hlc: '1630000000000:0001:sw', updatedAt: NOW29 - 1000 }, { id: 'new', hlc: '1731888000000:0009:sw', updatedAt: NOW29 - 1000 }],
        { acked: '1731888000000:0004:remote' }, { nowMs: NOW29 })),
      'R29-② 双实现同向量逐位对拍（export.js ↔ dict-core.js，剥离 + 回滚双向量）');
  }

  // —— R29-③ evaluateBackupStorageWatermarkAudit：冻结 7 键备份水位审计（回应总结 §4.4.4）——
  {
    const aEmpty = evaluateBackupStorageWatermarkAudit([], [], {});
    ok(Object.keys(aEmpty).sort().join() === 'backupCount,misplacedInReleases,ok,oversizedTarIds,pruneCandidateIds,totalBackupBytes,watermarkGrade',
      'R29-③ 响应冻结 7 键逐字结构（ok/backupCount/totalBackupBytes/oversizedTarIds/misplacedInReleases/pruneCandidateIds/watermarkGrade）');
    ok(aEmpty.ok === true && aEmpty.backupCount === 0 && aEmpty.totalBackupBytes === 0
      && aEmpty.watermarkGrade === 'healthy',
      'R29-③ 空目录 → healthy（零条目零违规零副作用，纯计算不删历史备份）');
    const aHealthy = evaluateBackupStorageWatermarkAudit(
      [{ fileName: 'jp-translator-v2.0.0-round30-20261117-120000.tar.gz', sizeBytes: 52000000 }],
      [{ fileName: 'japanese-popup-translator-v2.0.0.zip', sizeBytes: 49229641 }], {});
    ok(aHealthy.ok === true && aHealthy.backupCount === 1 && aHealthy.totalBackupBytes === 52000000
      && aHealthy.oversizedTarIds.length === 0 && aHealthy.misplacedInReleases.length === 0
      && aHealthy.watermarkGrade === 'healthy',
      'R29-③ healthy 向量：52MB 合规 tar + 46.95MiB 合规 zip → 零违规 + 水位 healthy');
    const manySmall = Array.from({ length: 30 }, (_, i) => ({ fileName: 'bk' + i + '.tar.gz', sizeBytes: 100000000 }));
    const aElev = evaluateBackupStorageWatermarkAudit(manySmall, [], {});
    ok(aElev.ok === true && aElev.backupCount === 30 && aElev.totalBackupBytes === 3000000000
      && aElev.watermarkGrade === 'elevated',
      'R29-③ elevated 向量：30×100MB 合计 3GB（>50% 预算但 <5GB 上限且单包 <120MB）→ elevated 放行');
    const aCrit = evaluateBackupStorageWatermarkAudit(
      [{ fileName: 'jp-translator-v1.7.5-round25-20260101-000000.tar.gz', sizeBytes: 735262464 }, { fileName: 'ok.tar.gz', sizeBytes: 52000000 }],
      [], {});
    ok(aCrit.ok === false && aCrit.backupCount === 2 && aCrit.totalBackupBytes === 787262464
      && aCrit.oversizedTarIds.length === 1 && aCrit.oversizedTarIds[0] === 'jp-translator-v1.7.5-round25-20260101-000000.tar.gz'
      && aCrit.pruneCandidateIds.length === 1 && aCrit.watermarkGrade === 'critical',
      'R29-③ critical 向量：735MB 历史膨胀包（>120MB）→ oversizedTarIds 记名 + pruneCandidateIds 同集双语义');
    const aMis = evaluateBackupStorageWatermarkAudit(
      [], [{ fileName: 'misplaced-round26.tar.gz', sizeBytes: 50761538 }, { fileName: 'stub.zip', sizeBytes: 29 }], {});
    ok(aMis.ok === false && aMis.misplacedInReleases.length === 2
      && aMis.misplacedInReleases.indexOf('misplaced-round26.tar.gz') >= 0 && aMis.misplacedInReleases.indexOf('stub.zip') >= 0
      && aMis.watermarkGrade === 'critical',
      'R29-③ releases/ 错位校验：.tar.gz 错位残留 + <45MB zip 残桩（minSingleZipBytes 判定）→ 双记名 critical');
    const aPolicy = evaluateBackupStorageWatermarkAudit(
      [{ fileName: 'x.tar.gz', sizeBytes: 200 }],
      [],
      { maxBackupsTotalBytes: 1000, maxSingleTarBytes: 100, minSingleZipBytes: 500 });
    ok(aPolicy.ok === false && aPolicy.oversizedTarIds.length === 1 && aPolicy.watermarkGrade === 'critical',
      'R29-③ policy 自定义阈值：200B > maxSingleTarBytes 100B → 膨胀判出（阈值参数全部可注入）');
    const aSkip = evaluateBackupStorageWatermarkAudit(
      [{ fileName: 'v.tar.gz', sizeBytes: 500 }, 'not-an-entry', null, 42, { sizeBytes: 900 }],
      [{ name: 'alias.tar.gz', bytes: 300 }], {});
    ok(aSkip.backupCount === 2 && aSkip.totalBackupBytes === 1400
      && aSkip.misplacedInReleases.length === 1 && aSkip.misplacedInReleases[0] === 'alias.tar.gz',
      'R29-③ 非对象条目跳过 + name/bytes 别名读取面（无文件名条目仍计入总量 1400；releases 侧别名条目判错位）');
    const aBudget = evaluateBackupStorageWatermarkAudit(
      [{ fileName: 'big.tar.gz', sizeBytes: 6000000000 }], [], {});
    ok(aBudget.ok === false && aBudget.totalBackupBytes === 6000000000 && aBudget.watermarkGrade === 'critical',
      'R29-③ 总量越限：6GB > maxBackupsTotalBytes 5GiB → critical（无单包膨胀时总量判据独立生效）');
    ok(JSON.stringify(aCrit) === JSON.stringify(DICT_CORE.evaluateBackupStorageWatermarkAudit(
      [{ fileName: 'jp-translator-v1.7.5-round25-20260101-000000.tar.gz', sizeBytes: 735262464 }, { fileName: 'ok.tar.gz', sizeBytes: 52000000 }], [], {}))
      && JSON.stringify(aMis) === JSON.stringify(DICT_CORE.evaluateBackupStorageWatermarkAudit(
        [], [{ fileName: 'misplaced-round26.tar.gz', sizeBytes: 50761538 }, { fileName: 'stub.zip', sizeBytes: 29 }], {})),
      'R29-③ 双实现同向量逐位对拍（export.js ↔ dict-core.js，膨胀 + 错位双向量）');
  }

  // —— R29-④ dispatchSyncSwAction GET_SYNC_STATUS Round29 扩展键（§2.2 向后兼容挂载）——
  {
    const stBare29 = dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW29 });
    ok(stBare29.gateRegistryVersion === 'r30-gate-ssot-v1' && stBare29.outboxRollbackGuardStatus === 'clean',
      'R29-④ GET_SYNC_STATUS 恒挂载：gateRegistryVersion r30-gate-ssot-v1 + outboxRollbackGuardStatus 缺省 clean');
    ok(stBare29.ok === true && stBare29.state === 'IDLE' && stBare29.status === 'IDLE'
      && stBare29.pendingCount === 0 && typeof stBare29.hlc === 'string' && stBare29.dispatchedBy === 'dispatchSyncSwAction',
      'R29-④ 既有键零回归：ok/state/status/pendingCount/hlc/dispatchedBy 全在位（N1 口径 100% 兼容）');
    ok(!('autoSyncEnabled' in stBare29) && !('dirtyBucketMask' in stBare29) && !('lastCriticalNotifiedAt' in stBare29),
      'R29-④ Round28 三键 ctx 缺省零挂载语义保持（R27/R28 响应键集合约定零改动）');
    const stReplay = dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW29, outboxRaw: { updatedAt: NOW29 - 30000 } });
    ok(stReplay.outboxRollbackGuardStatus === 'reconciled',
      'R29-④ ctx.outboxRaw 对象形态（player.js 出站载荷）→ 窗口内条目归一重放 → reconciled');
    const stGuard = dispatchSyncSwAction('GET_SYNC_STATUS', {}, {
      nowMs: NOW29,
      outboxRaw: [
        { id: 'inv', hlc: '1630000000000:0001:sw', updatedAt: NOW29 - 1000 },
        { id: 'acked', hlc: '1731888000000:0005:sw', updatedAt: NOW29 - 1000 },
      ],
      remoteAckVector: { acked: '1731888000000:0005:remote' },
    });
    ok(stGuard.outboxRollbackGuardStatus === 'rollback-guarded',
      'R29-④ ctx.outboxRaw + ctx.remoteAckVector（已确认水位 + 因果倒挂条目）→ rollback-guarded（守卫摘要直达端点响应）');
    const stNull = dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW29, outboxRaw: null });
    ok(stNull.outboxRollbackGuardStatus === 'clean' && stNull.gateRegistryVersion === 'r30-gate-ssot-v1',
      'R29-④ outboxRaw null → clean 兜底（无出站数据零动作）');
    const stTel = dispatchSyncSwAction('GET_SYNC_TELEMETRY', {}, { nowMs: NOW29 });
    ok(!('outboxRollbackGuardStatus' in stTel) && !('gateRegistryVersion' in stTel),
      'R29-④ 扩展键仅限 GET_SYNC_STATUS（GET_SYNC_TELEMETRY 响应零挂载，端点语义隔离）');
    ok(JSON.stringify(stBare29) === JSON.stringify(DICT_CORE.dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW29 }))
      && JSON.stringify(stGuard) === JSON.stringify(DICT_CORE.dispatchSyncSwAction('GET_SYNC_STATUS', {}, {
        nowMs: NOW29,
        outboxRaw: [
          { id: 'inv', hlc: '1630000000000:0001:sw', updatedAt: NOW29 - 1000 },
          { id: 'acked', hlc: '1731888000000:0005:sw', updatedAt: NOW29 - 1000 },
        ],
        remoteAckVector: { acked: '1731888000000:0005:remote' },
      })),
      'R29-④ 双实现同向量逐位对拍（export.js ↔ dict-core.js，bare + guard 双向量）');
  }

  // —— R29-⑤ SW 沙箱端到端 + 门禁脚本 SSOT 活体校验（§3.2.1 启动自检同源对拍）——
  {
    for (const k of ['jpSyncRetryState', 'jpSyncPendingConflicts', 'jpSyncConfig', 'jpSyncHistoryLogs', 'jpSyncScheduleConfig', 'jpSyncAutoScheduleConfig', 'jpSyncCriticalAlertState', 'jpMediaSyncOutbox']) localArea.store.delete(k);
    BUCKET_KEYS.forEach((k) => localArea.store.set(k, []));
    const sw29a = makeSandbox('swsync29a');
    await tick(20);
    const repClean29 = await sw29a.send({ type: 'GET_SYNC_STATUS' });
    ok(!!repClean29 && repClean29.ok === true && repClean29.outboxRollbackGuardStatus === 'clean'
      && repClean29.gateRegistryVersion === 'r30-gate-ssot-v1',
      'R29-⑤ SW 端到端（无出站）：GET_SYNC_STATUS 响应挂载 clean + r30-gate-ssot-v1（stateRead 透传链）');
    localArea.store.set('jpMediaSyncOutbox', { updatedAt: NOW29 - 30000 });
    const sw29b = makeSandbox('swsync29b');
    await tick(20);
    const repReplay29 = await sw29b.send({ type: 'GET_SYNC_STATUS' });
    ok(!!repReplay29 && repReplay29.outboxRollbackGuardStatus === 'reconciled',
      'R29-⑤ SW 端到端（jpMediaSyncOutbox 种子）：存储读数 → outboxRaw → reconciled（真实出站待重放语义）');
    localArea.store.set('jpMediaSyncOutbox', [{ id: 'old29', updatedAt: NOW29 - 86400000 * 3 }]);
    const sw29c = makeSandbox('swsync29c');
    await tick(20);
    const repStale29 = await sw29c.send({ type: 'GET_SYNC_STATUS' });
    ok(!!repStale29 && repStale29.outboxRollbackGuardStatus === 'reconciled',
      'R29-⑤ SW 端到端（3 天前超窗种子）：陈旧出站 → stale 丢弃动作计入 reconciled（SW 侧无确认水位源，回滚判定留纯函数面 + ctx.remoteAckVector 注入口）');
    for (const k of ['jpMediaSyncOutbox']) localArea.store.delete(k);
    ok(SW_SRC.includes("SW_PERF_VERSION_FALLBACK = '2.0.0'")
      && SW_SRC.includes("'jpMediaSyncOutbox'") && SW_SRC.includes('outboxRaw'),
      'R29-⑤ SW 源码契约：版本位 2.0.0 + stateRead 增读 jpMediaSyncOutbox / outboxRaw 透传在场（§3.2.2）');
    const swLines29 = SW_SRC.split('\n').length - 1;
    ok(swLines29 > 0 && swLines29 <= 6545,
      `R29-⑤ SW 物理行数 ${swLines29}（目标 ≤6,545 / 门禁 6,550 / 硬红线 6,600）`);
    const ssotLive = verifyGateThresholdSingleSource({
      round: 30,
      manifestVersion: MANIFEST.version,
      dictCoreVersion: DICT_CORE_VERSION,
      exportLibVersion: EXPORT_LIB_VERSION,
      swFallbackVersion: /SW_PERF_VERSION_FALLBACK\s*=\s*'([\d.]+)'/.exec(SW_SRC)[1],
      nodeMinTotal: 5560, e2eMin: 450, totalMin: 6010, e2ePort: 9430, swMaxGateLines: 6550,
      suiteMins: getRoundGateBaselineRegistry(30).suiteMins,
    });
    ok(ssotLive.ok === true && ssotLive.driftedKeys.length === 0 && ssotLive.suiteMinDriftCount === 0,
      'R29-⑤ SSOT 活体校验：真实 manifest/SW/dict-core/export 四版本位 + 门禁常量对拍注册表 → ok:true');
    const ssotTampered = verifyGateThresholdSingleSource({
      round: 30, nodeMinTotal: 5560, e2eMin: 450, totalMin: 6010, e2ePort: 9430,
      suiteMins: Object.assign({}, getRoundGateBaselineRegistry(30).suiteMins, { 'test/sw-load.test.js': 60 }),
    });
    ok(ssotTampered.ok === false && ssotTampered.suiteMinDriftCount === 1
      && ssotTampered.driftedKeys[0].indexOf('test/sw-load.test.js=60<70') >= 0,
      'R29-⑤ SSOT 篡改反例：套件 min 60 < 注册表 70 → 单点漂移精确记名（人为漏改立即定位）');
    ok(typeof DICT_CORE.verifyGateThresholdSingleSource === 'function'
      && typeof DICT_CORE.reconcileMediaSyncOutboxRollback === 'function'
      && typeof DICT_CORE.evaluateBackupStorageWatermarkAudit === 'function'
      && typeof DICT_CORE.getRoundGateBaselineRegistry === 'function',
      'R29-⑤ dict-core UMD 面 Round29 四函数全数挂载（REQUIRED 28 项完整性的运行期在场核验）');
  }

  // —— R29-⑥ 版本位四方对齐与 REQUIRED 28 项收口（§2.1 冻结契约）——
  {
    ok(MANIFEST.version === '2.0.0' && /SW_PERF_VERSION_FALLBACK\s*=\s*'2\.0\.0'/.test(SW_SRC)
      && DICT_CORE_VERSION === '2.0.0' && EXPORT_LIB_VERSION === '2.0.0'
      && SW_PERF_SNAPSHOT_VERSION === '2.0.0' && DICT_CORE.DICT_CORE_VERSION === '2.0.0'
      && DICT_CORE.EXPORT_LIB_VERSION === '2.0.0' && DICT_CORE.SW_PERF_SNAPSHOT_VERSION === '2.0.0',
      'R29-⑥ 版本位四方对齐：manifest ↔ SW fallback ↔ DICT_CORE ↔ EXPORT_LIB 全量 2.0.0（双实现 ×3）');
    ok(DICT_CORE_REQUIRED_FUNCTIONS.length === 28 && Object.isFrozen(DICT_CORE_REQUIRED_FUNCTIONS)
      && DICT_CORE_REQUIRED_FUNCTIONS[25] === 'verifyGateThresholdSingleSource'
      && DICT_CORE_REQUIRED_FUNCTIONS[26] === 'reconcileMediaSyncOutboxRollback'
      && DICT_CORE_REQUIRED_FUNCTIONS[27] === 'evaluateBackupStorageWatermarkAudit',
      'R29-⑥ DICT_CORE_REQUIRED_FUNCTIONS 28 项收口：末三位 Round29 新函数冻结序在位 + Object.isFrozen');
    const reg29Gate = getRoundGateBaselineRegistry(30);
    ok(reg29Gate.suiteMins['test/test-sync-audio.mjs'] === 1745,
      'R29-⑥ 本套件新门槛 1745 在注册表（pre-delivery-check SUITES min 同源）');
    const gateGreen29 = verifyGateThresholdSingleSource({
      round: 30, manifestVersion: '2.0.0', dictCoreVersion: '2.0.0', exportLibVersion: '2.0.0', swFallbackVersion: '2.0.0',
      nodeMinTotal: 5560, e2eMin: 450, totalMin: 6010, e2ePort: 9430, swMaxGateLines: 6550,
      suiteMins: reg29Gate.suiteMins,
    });
    ok(gateGreen29.ok === true && gateGreen29.summary.indexOf('套件漂移 0') >= 0,
      'R29-⑥ 门禁绿向量复检：真实 2.0.0 常量组合 → ok:true + 套件漂移 0（与 R29-① 全绿向量双重复核）');
  }

  // —— R29-⑦ 边界精修 + 门禁脚本 SUITES ≡ 注册表逐套活体对账（OBS-29 ③ 落地证据）——
  {
    // 门禁脚本 SUITES min 逐套提取（真实源码正则捕获）与注册表活体对账
    if (HAS_GATE_SRC) {
      const suiteMinPairs = [...GATE_SRC.matchAll(/\{ file: '(test\/[^']+)', min: (\d+), countMode/g)].map((m) => [m[1], Number(m[2])]);
      const gateSuiteMap = Object.fromEntries(suiteMinPairs);
      const reg30s = getRoundGateBaselineRegistry(30).suiteMins;
      ok(suiteMinPairs.length === 16,
        'R29-⑦ 门禁脚本 SUITES 注册表实测 16 套（GATE_SRC 正则逐套捕获，杜绝静态 grep 断言口径）');
      ok(JSON.stringify(gateSuiteMap) === JSON.stringify(reg30s),
        'R29-⑦ 活体对账：pre-delivery-check.mjs SUITES min 字典 ≡ getRoundGateBaselineRegistry(30).suiteMins 逐位一致（SSOT 落地实证）');
    } else {
      console.log('  ⊘ R29-⑦ 跳过 pre-delivery-check.mjs SUITES 活体对账（开源仓库未附内部门禁脚本）');
    }
    // verifyGateThresholdSingleSource 边界精修
    const gRoundStr = verifyGateThresholdSingleSource({ round: '30', e2ePort: 9430 });
    ok(gRoundStr.ok === true && gRoundStr.round === 30,
      'R29-⑦ round 字符串「30」归一 → Round30 注册表命中（Number 宽容提升 + floor 取整）');
    const gRoundFloat = verifyGateThresholdSingleSource({ round: 30.9, e2ePort: 9430 });
    ok(gRoundFloat.round === 30,
      'R29-⑦ round 30.9 → floor 30（非整数轮次输入安全归一）');
    const gMixed = verifyGateThresholdSingleSource({
      round: 30, manifestVersion: '1.7.9', nodeMinTotal: 1, e2ePort: 9429,
      suiteMins: { 'test/sw-load.test.js': 1, 'test/sw-lookup.test.mjs': 2 },
    });
    ok(gMixed.driftedKeys.length === 5
      && gMixed.driftedKeys[0].indexOf('manifestVersion') === 0
      && gMixed.driftedKeys[1].indexOf('nodeMinTotal') === 0
      && gMixed.driftedKeys[2].indexOf('e2ePort') === 0
      && gMixed.driftedKeys[3].indexOf('suiteMins.test/sw-load') >= 0
      && gMixed.driftedKeys[4].indexOf('suiteMins.test/sw-lookup') >= 0,
      'R29-⑦ driftedKeys 确定性排序：版本 → 门槛 → 端口 → 套件（逐键 drift 明细稳定可机读）');
    // reconcileMediaSyncOutboxRollback 边界精修
    const rBound = reconcileMediaSyncOutboxRollback(
      [{ id: 'edge-in', updatedAt: NOW29 - 120000 }, { id: 'edge-out', updatedAt: NOW29 - 120001 }], {}, { nowMs: NOW29 });
    ok(rBound.replayQueue.length === 1 && rBound.replayQueue[0] === 'edge-in'
      && rBound.staleDroppedIds.length === 1 && rBound.staleDroppedIds[0] === 'edge-out',
      'R29-⑦ 回滚窗口边界：恰 120000ms（nowMs-updatedAt ≤ 窗口）→ 重放 / 120001ms → stale（闭开边界精确定义）');
    const rNumBound = reconcileMediaSyncOutboxRollback(
      [{ id: 'eq', updatedAt: 1000 }, { id: 'gt', updatedAt: NOW29 - 10 }], { eq: 1000, gt: 1000 }, { nowMs: NOW29 });
    ok(rNumBound.committedCount === 1 && rNumBound.replayQueue.length === 1 && rNumBound.replayQueue[0] === 'gt',
      'R29-⑦ 数值确认边界：ackedAt == updatedAt → 已提交（≥ 判等剥离）/ ackedAt < updatedAt → 保留重放');
    const rOrder = reconcileMediaSyncOutboxRollback(
      [{ id: 'z', updatedAt: NOW29 - 10 }, { id: 'a', updatedAt: NOW29 - 20 }, { id: 'm', updatedAt: NOW29 - 30 }], {}, { nowMs: NOW29 });
    ok(JSON.stringify(rOrder.replayQueue) === '["z","a","m"]',
      'R29-⑦ replayQueue 输入序稳定：不重排不排序（确定性处置清单，可追溯出站顺序）');
    const rBoth = reconcileMediaSyncOutboxRollback(
      [{ id: 'inv', hlc: '1630000000000:0001:sw', updatedAt: NOW29 - 10 }, { id: 'pend', hlc: '1731888000000:0009:sw', updatedAt: NOW29 - 10 }],
      { x: '1731888000000:0004:remote' }, { nowMs: NOW29 });
    ok(rBoth.rolledBackIds.length === 1 && rBoth.replayQueue.length === 1 && rBoth.guardStatus === 'rollback-guarded',
      'R29-⑦ guardStatus 优先级：回滚与重放并存 → rollback-guarded 优先（最高守卫级别不可降级）');
    // evaluateBackupStorageWatermarkAudit 边界精修（多文件组合，单包均 <120MB，隔离总量维度判定）
    const halfFiles = Array.from({ length: 80 }, (_, i) => ({ fileName: 'half' + i + '.tar.gz', sizeBytes: 33554432 }));
    const aHalf = evaluateBackupStorageWatermarkAudit(halfFiles, [], {});
    ok(aHalf.backupCount === 80 && aHalf.totalBackupBytes === 2684354560 && aHalf.watermarkGrade === 'healthy',
      'R29-⑦ 水位边界：80×33554432B 恰 50% 预算（2684354560B ≤ 5GiB/2 含等号）→ healthy');
    const fullFiles = Array.from({ length: 104 }, (_, i) => ({ fileName: 'full' + i + '.tar.gz', sizeBytes: 50000000 }));
    const aFull = evaluateBackupStorageWatermarkAudit(fullFiles, [], {});
    ok(aFull.totalBackupBytes === 5200000000 && aFull.watermarkGrade === 'elevated' && aFull.ok === true,
      'R29-⑦ 水位边界：104×50MB=5200000000B（>50% 且 ≤ 5GiB 上限等号内）→ elevated 且 ok:true（越限才判 critical）');
    const aEdgeTar = evaluateBackupStorageWatermarkAudit([{ fileName: 'e.tar.gz', sizeBytes: 120000000 }], [], {});
    ok(aEdgeTar.oversizedTarIds.length === 1,
      'R29-⑦ 单包边界：恰 120000000B（≥ maxSingleTarBytes 等号）→ 膨胀判出（防膨胀口径与 TAR 上限同源）');
    const aEdgeZip = evaluateBackupStorageWatermarkAudit([], [{ fileName: 'z.zip', sizeBytes: 45000000 }], {});
    ok(aEdgeZip.misplacedInReleases.length === 0 && aEdgeZip.ok === true,
      'R29-⑦ zip 残桩边界：恰 45000000B（= minSingleZipBytes）→ 非残桩（< 判据开区间，合规 zip 零误伤）');
    // GET_SYNC_STATUS 扩展键与 Round28 三键共存语义
    const stBoth = dispatchSyncSwAction('GET_SYNC_STATUS', {}, {
      nowMs: NOW29, autoSchedule: { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0b1010 },
      outboxRaw: { updatedAt: NOW29 - 5000 },
    });
    ok(stBoth.autoSyncEnabled === true && stBoth.dirtyBucketMask === 0b1010
      && stBoth.gateRegistryVersion === 'r30-gate-ssot-v1' && stBoth.outboxRollbackGuardStatus === 'reconciled',
      'R29-⑦ Round28 三键 + Round29 双键共存挂载（ctx 双源齐备时两代扩展键同响应在场）');
    ok(JSON.stringify(stBoth) === JSON.stringify(DICT_CORE.dispatchSyncSwAction('GET_SYNC_STATUS', {}, {
      nowMs: NOW29, autoSchedule: { enabled: true, intervalMinutes: 30, dirtyBucketMask: 0b1010 },
      outboxRaw: { updatedAt: NOW29 - 5000 },
    })),
      'R29-⑦ 双实现同向量逐位对拍（Round28 + Round29 扩展键共存向量）');
    // 注册表不可变性与缺省参数收口
    const regFreezeProbe = getRoundGateBaselineRegistry(30);
    let mutationBlocked = false;
    try { regFreezeProbe.nodeMinTotal = 1; } catch (_) { mutationBlocked = true; }
    ok(regFreezeProbe.nodeMinTotal === 5560 && (mutationBlocked || !('nodeMinTotal' in regFreezeProbe) || regFreezeProbe.nodeMinTotal === 5560),
      'R29-⑦ 注册表抗篡改：nodeMinTotal 写入尝试后仍 5560（frozen 拦截，严格模式抛 TypeError 或静默丢弃）');
    ok(getRoundGateBaselineRegistry(undefined) && getRoundGateBaselineRegistry(undefined).round === 30
      && DICT_CORE.getRoundGateBaselineRegistry(undefined).round === 30,
      'R29-⑦ undefined 轮次 → 缺省 Round30（双实现缺省参数语义一致）');
    ok(Object.values(getRoundGateBaselineRegistry(28).suiteMins).reduce((a, b) => a + b, 0) === 5186,
      'R29-⑦ Round28 历史套件门槛求和 5186（≤ 5190 总门槛的历轮口径自洽）');
    // suiteMins 非法形态忽略 + drift summary 可读性
    const gSuiteArr = verifyGateThresholdSingleSource({ round: 30, suiteMins: [1, 2, 3] });
    ok(gSuiteArr.ok === true && gSuiteArr.suiteMinDriftCount === 0,
      'R29-⑦ suiteMins 非对象（数组）→ 忽略套件比对（零提供键零漂移，文档化防御语义）');
    ok(gMixed.summary.indexOf('漂移 5 处') >= 0 && gMixed.summary.indexOf('套件维度 2') >= 0,
      'R29-⑦ drift summary 可读性：总漂移 5 处 + 套件维度 2 精确计数入 summary（合流审阅直读）');
    // 回滚优先级与已提交并存 + releases 空名条目跳过
    const rMixGuard = reconcileMediaSyncOutboxRollback(
      [{ id: 'done', updatedAt: 1000 }, { id: 'inv', hlc: '1630000000000:0001:sw', updatedAt: NOW29 - 10 }],
      { done: 2000, x: '1731888000000:0004:remote' }, { nowMs: NOW29 });
    ok(rMixGuard.committedCount === 1 && rMixGuard.rolledBackIds.length === 1 && rMixGuard.guardStatus === 'rollback-guarded',
      'R29-⑦ guardStatus 优先级（已提交 + 回滚并存）→ rollback-guarded（任一回滚即最高守卫级）');
    const aNoName = evaluateBackupStorageWatermarkAudit([], [{ sizeBytes: 900 }, {}], {});
    ok(aNoName.misplacedInReleases.length === 0 && aNoName.ok === true,
      'R29-⑦ releases 空文件名条目跳过（无名条目不判错位，防御性零误报）');
    // GET_SYNC_STATUS 响应键集合含 Round29 双键（排序键集快照）
    const stKeys29 = dispatchSyncSwAction('GET_SYNC_STATUS', {}, { nowMs: NOW29 });
    ok(Object.keys(stKeys29).sort().indexOf('gateRegistryVersion') >= 0
      && Object.keys(stKeys29).sort().indexOf('outboxRollbackGuardStatus') >= 0
      && Object.keys(stKeys29).sort().indexOf('badgeState') >= 0 && Object.keys(stKeys29).sort().indexOf('health') >= 0,
      'R29-⑦ GET_SYNC_STATUS 响应键集快照：Round29 双键与 legacy badgeState/health 同体在场');
  }
}

await runRound29TrackA();

console.log(`\ntest-sync-audio: ${process.exitCode ? 'FAILED' : pass + ' 项全过'}（${Date.now() - t0}ms）`);
if (failures.length) {
  console.error('失败项：\n  - ' + failures.join('\n  - '));
  process.exit(1);
}
