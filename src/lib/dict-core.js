// 日语划词翻译 · 词典核心纯函数库（Round20 v1.7.0 → Round21 v1.7.1 → Round22 v1.7.2 → Round23 v1.7.3 → Round24 v1.7.4 → Round25 v1.7.5 → Round26 v1.7.6 · Track A）
//
// 定位：经典脚本（Service Worker importScripts / Options <script>）与 Node 测试环境
// 共用的非 ESM 纯函数内核。零依赖、零副作用（除 globalThis 挂载），全部函数可独立单测。
//
// 承载内容：
//   1. BATCH_SAVE_WORDS 批量入库四件套（Round20）：
//      computeVocabBucketKey / normalizeBatchSaveWordsPayload /
//      mergeVocabEntriesIntoBuckets / buildBatchSaveSummary
//   2. WebDAV 207 Multi-Status XML 多状态解析：parseWebDavMultistatusXml
//   3. 分片桶读取效率统计：summarizeShardLookupEfficiency
//   4. Round21（v1.7.1）契约勘误新增：normalizeVocabBucketKeyFormat（桶键 contract/legacy
//      双射转换）+ auditSwDecouplingHealth（SW 解耦健康度校验）+ DICT_CORE_REQUIRED_FUNCTIONS
//      与 SW_MAX_ALLOWED_PHYSICAL_LINES 冻结常量
//   5. Round21 SW 物理瘦身收拢：同步增量合并 / 同步前快照环形队列 / 分片键值归一化等 23 个
//      纯函数自 service-worker.js 内嵌副本收拢至本库（与 src/lib/export.js 同名 ESM 权威实现
//      跑同一组向量对拍防漂移；classic SW 无法 import ESM，本库即生产环境运行实现）。
//   6. Round22（v1.7.2）新增：computeSwPerfTelemetrySummary（SW 分片/批量事务遥测滑窗摘要）
//      与 validateReleaseSnapshotArtifacts（发布包/备份包快照元数据校验）+ DICT_CORE_VERSION /
//      SW_PERF_MAX_SAMPLES / RELEASE_REQUIRED_ZIP_ENTRIES 冻结常量（§2.1/§2.4 Track A）。
//   7. Round23（v1.7.3）新增（§2.3 Track A）：错题本全局治理纯函数
//      buildMistakeGovernanceSummary（冻结 5 键摘要）/ filterMistakeGovernanceEntries
//      （检索·最低频次过滤·三模式排序）/ validatePreDeliveryGate（交卷门禁冻结 3 键结论）
//      + SW_PERF_SNAPSHOT_VERSION / MISTAKE_GOV_SORT_MODES / EXPORT_LIB_VERSION 冻结常量。
//   8. Round24（v1.7.4）新增（§2.2 Track A）：formatBytesMb（1024 进制 MiB 字节显示）+
//      buildUnifiedFsrsReviewQueue（生词/错题统一 FSRS 复习队列，条目 11 键冻结）+
//      computeFsrsSchedulerMetrics（排程指标摘要，返回冻结 10 键）+ PRE_DELIVERY 交卷门禁
//      常量升版（'1.7.4' / 3820 / 280 / 4100）。
//   9. Round25（v1.7.5）新增（§4.1 Track A · SW 结构化瘦身）：resolveSwRouterAction（SW 消息
//      路由解析注册表：别名归一 / 守卫分级 / 参数规整，响应错误文案与原分支逐字同构）+
//      sanitizeVocabPatchPayload（UPDATE_VOCAB 白名单补丁规整，fsrs 子字段白名单安全扩充至
//      { s, d, dueAt, lastReviewAt, reviews, lapses } 六字段，闭环 OBS-24-2）双权威实现（本库
//      classic 运行实现 ↔ src/lib/export.js ESM 镜像，同向量对拍防漂移）+ 路由统计类配套纯函数
//      （computeVocabTagSummary / computeTodayVocabStats / resolvePersonalCandidateWindow /
//      resolveTrimWordCandidate / collectForwardLookupCandidates / collectReverseLookupCandidates /
//      findVocabItemIndex / filterVocabTargets / mergeHistoryBuffer / buildGraduationStatePatch /
//      collectVocabBucketsFromSnapshot / buildEnrichedWordPayload / isValidLlmBaseUrlCore /
//      kataToHiraCore）+ SW_MAX_ALLOWED_PHYSICAL_LINES 收口至 6,600 + 三版本常量升版 '1.7.5'。
//  10. Round26（v1.7.6）新增（§3.1 Track A · 同步健壮性深化，闭环 OBS-25-2 胶水层原则）：离线同步
//      重试队列与指数退避状态机（createSyncRetryState / normalizeSyncRetryState /
//      computeSyncBackoffDelayMs / advanceSyncRetryQueue 五态流转：IDLE / SYNCING / BACKOFF_WAIT /
//      CONFLICT_PENDING / FAILED_EXHAUSTED，记录失败原因码、下次重试时间戳与队列深度）+
//      classifySyncFailureReason（失败原因码白名单归一）+ 增量分桶原子冲突合并引擎
//      mergeVocabSyncRecords（16 桶生词/错题记录：rev/updatedAt 胜者判定、FSRS 六字段保留较新复习态、
//      标签与例句去重并集、双端并发改写时间窗内输出结构化冲突项）+ applySyncConflictResolution
//      （RESOLVE_SYNC_CONFLICT 决议闭环：keep-local / take-remote / smart-merge）+
//      buildSyncStatusSnapshot / buildSyncTelemetrySnapshot（GET_SYNC_STATUS / GET_SYNC_TELEMETRY
//      响应装配，badgeState 四态供 Track B 三舱胶囊消费）+ validateWebdavSyncPayload /
//      evaluateWebdavConcurrencyGuards（WebDAV 载荷加固校验与 ETag/Last-Modified 并发锁判定）+
//      SW 消息路由表扩充四同步端点 + DICT_CORE_REQUIRED_FUNCTIONS 12→16 项 + 四版本常量升版 '1.7.6'。
//  1.7.7 Round27（§3.2 Track A · 同步实战化）：HLC 混合逻辑时钟三件套（advanceHybridLogicalClock /
//      compareHlcTimestamps / mergeFieldVersionVectors）+ verifyWebdavEtagPrecondition（If-Match /
//      If-None-Match 乐观锁语义）+ mergeVocabSyncRecords 原位升级（HLC 因果偏序 + 逐字段版本向量裁决，
//      无 HLC 旧记录 100% 回退 30s 窗口 LWW）+ dispatchSyncSwAction（SW 同步四端点统一调度纯函数：
//      入参归一 / HLC 戳注入 / ETag 头部校验 / 返回体包装）+ validateReleaseSnapshotArtifacts O2 残桩扫描
//      + DICT_CORE_REQUIRED_FUNCTIONS 16→20 项 + 四版本常量升版 '1.7.7'。
//  1.7.8 Round28（§2.4 Track A · 同步实战化纵深）：16 桶脏位图周期增量对账 planIncrementalBucketReconcile
//      （最小 push/pull 桶集合 + 5 域扩展挂载 SYNC_EXTENDED_DOMAINS）+ 同步 critical 桌面告警防抖
//      evaluateSyncCriticalNotification（30min 冷却 SYNC_CRITICAL_NOTIFY_COOLDOWN_MS）+ 远端 WebDAV
//      HTTPS 契约校验 verifyRemoteWebdavHttpsContract（离线门禁确定性桩 / 回环例外）+ 分片 LRU 预热预算
//      computeShardWarmupBudget（SW 内联下沉）+ 交卷门禁脚本卫生自检 verifyPreDeliveryScriptHygiene
//      （历史端口零残留静态扫描）+ dispatchSyncSwAction 第 5 动作 CONFIGURE_AUTO_SYNC_ALARM（周期对账
//      调度冻结 10 键）+ dispatchSyncAlarmAndNotify（chrome.alarms.onAlarm 薄委托）+
//      verifyLoopbackProbeReceipt（混沌演练双端序列号回执对账，裁决一收紧）+
//      validateReleaseSnapshotArtifacts 两参升级（round≥28 时 tar 45~120MB 防膨胀窗口）+
//      DICT_CORE_REQUIRED_FUNCTIONS 20→25 项 + 四版本常量升版 '1.7.8'。
//  1.7.9 Round29（§3.2 Track A · 同步纵深与门槛常量单一来源化）：门槛常量单一来源注册表
//      getRoundGateBaselineRegistry(round)（Round 28/29 双注册深度冻结，含 16 套 suiteMins 权威
//      字典）+ 一致性校验纯函数 verifyGateThresholdSingleSource（冻结 9 键：version/thresholds/
//      port/suiteMin 四维漂移检测，driftedKeys 精确定位，回应 OBS-29 ③ 终结人工漏改漂移）+
//      媒体出站队列断点回滚守卫 reconcileMediaSyncOutboxRollback（冻结 8 键：远端确认水位剥离
//      已提交项 + 回滚窗口内重放队列 + HLC 因果倒挂安全回滚 + 超窗 stale 丢弃，guardStatus 三态
//      'clean'/'reconciled'/'rollback-guarded'，回应总结 §4.4.5）+ 备份存量水位审计
//      evaluateBackupStorageWatermarkAudit（冻结 7 键：≥120MB 膨胀包 / releases/ 错位残留 /
//      prune 候选清单 / watermarkGrade 三档，回应总结 §4.4.4）+ dispatchSyncSwAction GET_SYNC_STATUS
//      向后兼容挂载 outboxRollbackGuardStatus（缺省 'clean'）与 gateRegistryVersion
//      （'r29-gate-ssot-v1'）+ verifyPreDeliveryScriptHygiene 升版（陈旧端口扫描 9421~9428、
//      期望端口 9429）+ DICT_CORE_REQUIRED_FUNCTIONS 25→28 项 + 四版本常量升版 '1.7.9'。
//
// 双模挂载：浏览器经典脚本 → globalThis.__JP_DICT_CORE__；
//          Node（CJS require / 测试 createRequire）→ module.exports。
// ESM 权威同逻辑实现位于 src/lib/export.js（同名导出），test-sync-audio.mjs 对两份实现
// 跑同一组向量对拍防漂移（kataToHira / groupWordsByShardKey 既有先例）。
//
// —— Round 21 契约勘误权威口径（架构方案 §2.1 逐字冻结，全库唯一表述，严禁摇摆）——
//   1. 桶键哈希唯一口径：djb2 变体（初始种子 5381；逐字符步进 h = (h << 5) + h 再与字符码
//      合成，末尾 (h >>> 0) % bucketCount 收敛），与引擎 vBucketIdx 逐位同构；严禁在任何
//      文档或注释中混称为 FNV-1a。实现取勘误自身前提「实际代码与引擎同构」为准（加法步进），
//      保证批量入库词条与单条 SAVE_WORD 落入完全相同的物理存储桶（jpVocab_b0~bf）。
//   2. 桶键命名双射：契约标准格式 jpVocab_b0 ~ jpVocab_b15（十进制带 b 前缀）；legacy 格式
//      jpVocab_0 ~ jpVocab_15（十进制无前缀）；物理存储键 jpVocab_b0 ~ jpVocab_bf（引擎
//      十六进制命名，存量数据零迁移）由引擎层独立承接，契约层统一经 normalizeVocabBucketKeyFormat
//      无损双向转换。
//   3. buildBatchSaveSummary 固定输出 8 字段：{ ok, requestedCount, acceptedCount, addedCount,
//      updatedCount, touchedBuckets, elapsedMs, timestamp }；touchedBuckets 元素统一为
//      jpVocab_bN 十进制契约格式；不再携带 source 字段（三参签名保留兼容）。
//   4. requestedCount 口径：words 为数组时恒等于 words.length（截断/过滤不篡改）；
//      words 非数组（null / undefined / 原始类型）时为 0。
(function (global) {
  'use strict';

  // —— §2.1 / §2.6 冻结常量 ——
  const BATCH_SAVE_MAX_WORDS = 50; // 单次 BATCH_SAVE_WORDS 允许写入的最大词条数
  const VOCAB_BUCKET_COUNT = 16; // 生词本 16 桶哈希分桶数量（契约键 jpVocab_b0 ~ jpVocab_b15）
  const BUCKET_KEY_PREFIX = 'jpVocab_b'; // 契约桶键前缀（Round21 勘误口径：jpVocab_b0 ~ jpVocab_b15）
  const BATCH_TAG_MAX = 12; // §2.3(1) 载荷契约：单词条标签数组最多 12 个（其余写路径仍按 1.6.3 的 10 个收敛）
  // Round21 §2.6 冻结常量：SW 解耦审计权威函数清单与 service-worker.js 物理行数上限
  const DICT_CORE_REQUIRED_FUNCTIONS = Object.freeze([
    'computeVocabBucketKey',
    'normalizeVocabBucketKeyFormat',
    'normalizeBatchSaveWordsPayload',
    'mergeVocabEntriesIntoBuckets',
    'buildBatchSaveSummary',
    'parseWebDavMultistatusXml',
    'summarizeShardLookupEfficiency',
    'auditSwDecouplingHealth',
    // Round22（§2.4 Track A）：SW 性能遥测摘要与发布快照校验（追加 2 项，冻结顺序稳定）
    'computeSwPerfTelemetrySummary',
    'validateReleaseSnapshotArtifacts',
    // Round25（§4.1 Track A）：SW 消息路由解析与 UPDATE_VOCAB 白名单补丁规整（追加 2 项，冻结顺序稳定）
    'resolveSwRouterAction',
    'sanitizeVocabPatchPayload',
    // Round26（§3.1 Track A · 同步健壮性深化）：重试状态机三件套 + 增量冲突合并引擎（追加 4 项，冻结顺序稳定）
    'createSyncRetryState',
    'computeSyncBackoffDelayMs',
    'advanceSyncRetryQueue',
    'mergeVocabSyncRecords',
    // Round27（§3.2 Track A · 同步实战化）：HLC 混合逻辑时钟与逐字段版本向量 + ETag 乐观锁（追加 4 项，冻结顺序稳定）
    'advanceHybridLogicalClock',
    'compareHlcTimestamps',
    'mergeFieldVersionVectors',
    'verifyWebdavEtagPrecondition',
    // Round28（§2.4 Track A · 同步实战化纵深）：周期增量对账 / critical 告警防抖 / HTTPS 契约 / 分片预热预算 / 门禁脚本卫生（追加 5 项，冻结顺序稳定）
    'planIncrementalBucketReconcile',
    'evaluateSyncCriticalNotification',
    'verifyRemoteWebdavHttpsContract',
    'computeShardWarmupBudget',
    'verifyPreDeliveryScriptHygiene',
    // Round29（§3.2 Track A · 同步纵深与门槛常量单一来源化）：门槛单一来源校验 / 出站队列回滚守卫 / 备份水位审计（追加 3 项，冻结顺序稳定）
    'verifyGateThresholdSingleSource',
    'reconcileMediaSyncOutboxRollback',
    'evaluateBackupStorageWatermarkAudit',
  ]);
  // Round25（§4.1 Track A）：SW 物理行数上限收口至 6,600（结构化瘦身路由器/补丁规整下沉后的新预算；
  // 硬红线 7,000 由 pre-delivery-check 双重把关，此处预算从紧不放宽）
  const SW_MAX_ALLOWED_PHYSICAL_LINES = 6600;
  // Round22 §2.1 冻结常量：核心纯函数库协议版本 / SW 性能遥测滑窗上限 / 发布包必需顶层条目
  // （legacy 字段 version 保持 v1.7.1 既有口径：smoke-decks-ui 等基线沙箱按 v1.7.1 冻结断言，
  //   协议版本权威标识自本常量起改由 DICT_CORE_VERSION 承担）
  const DICT_CORE_VERSION = '2.0.0';
  const SW_PERF_MAX_SAMPLES = 50;
  const RELEASE_REQUIRED_ZIP_ENTRIES = Object.freeze(['manifest.json', 'src/', 'icons/', 'README.md']);
  // Round23 §2.3 Track A 冻结常量：SW 遥测快照协议版本 / 错题治理排序模式白名单 / 导出库协议版本
  const SW_PERF_SNAPSHOT_VERSION = '2.0.0';
  const MISTAKE_GOV_SORT_MODES = Object.freeze(['wrongCount_desc', 'lastWrongAt_desc', 'word_asc']);
  const EXPORT_LIB_VERSION = '2.0.0';
  // Round21 收拢自 service-worker.js 的冻结域常量（与 SW / export.js 同值镜像，纯函数依赖）
  const SYNC_STRATEGIES = ['lww', 'local-first', 'remote-first'];
  const SYNC_TRIGGERS = ['manual', 'alarm', 'startup', 'rollback', 'prune-snapshots'];
  const VTOMB_MAX = 500; // 合并墓碑上限（与 SW 引擎 vCommit 同口径）
  const SYNC_SNAPSHOT_MAX_DEFAULT = 3; // jpSyncSnapshotHistory 环形队列默认保留份数

  // —— 词头归一（与 service-worker.js normalizeWord 同构副本；对拍向量保证零漂移）——
  // trim → 剥离首尾非字母/数字/ー々〆字符 → 截断 80 字符。空串归一后仍为空串。
  function normalizeVocabWordCore(w) {
    return String(w || '')
      .trim()
      .replace(/^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu, '')
      .slice(0, 80);
  }

  // —— djb2 变体无符号哈希内核（勘误 §2.1(1) 唯一口径；与引擎 vBucketIdx 逐位同构）——
  // 种子 5381；逐字符 h = ((h << 5) + h + charCode) | 0；返回 >>> 0 无符号值（调用方自选桶数收敛）。
  function djb2UnsignedHash(word) {
    const s = String(word || '');
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h >>> 0;
  }

  // 引擎口径桶序号（0~15；createSyncPreMergeSnapshot 等收拢纯函数与对拍测试共用）
  function vocabBucketIndexOf(word) {
    return djb2UnsignedHash(String(word || '')) % VOCAB_BUCKET_COUNT;
  }

  // 物理存储桶键（引擎 vBucketKeyOf 口径：jpVocab_b + 桶号十六进制，jpVocab_b0 ~ jpVocab_bf）
  function vocabBucketKeyOfIndex(idx) {
    return 'jpVocab_b' + Number(idx).toString(16);
  }

  // —— §2.4 冻结契约 1：computeVocabBucketKey(word, bucketCount = 16)（Round21 勘误口径）——
  // djb2 变体（种子 5381，步进 (h<<5)+h 与字符码合成，(h>>>0) % bucketCount 收敛），与引擎
  // vBucketIdx 逐位同构；契约键返回十进制 b 前缀格式 jpVocab_b0 ~ jpVocab_b15（勘误 §2.1(2)）。
  // 空串或非字符串安全返回 'jpVocab_b0'（冻结兜底语义；批量入库空词头在 normalize 层已过滤）。
  function computeVocabBucketKey(word, bucketCount) {
    const bcRaw = Number(bucketCount);
    const bc = Number.isFinite(bcRaw) && bcRaw >= 1 ? Math.floor(bcRaw) : VOCAB_BUCKET_COUNT;
    if (typeof word !== 'string' || !word) return BUCKET_KEY_PREFIX + '0';
    return BUCKET_KEY_PREFIX + (djb2UnsignedHash(word) % bc).toString(10);
  }

  // —— Round21 §2.4 新增冻结契约：normalizeVocabBucketKeyFormat(bucketKey, style = 'contract') ——
  // 桶序号提取：数字（0~15 整数）或字符串（正则 /^(?:jpVocab_b?)?(\d{1,2})$/）；
  // 非法或超出 0..15 一律回退桶 0。style === 'legacy' → 'jpVocab_<idx>'；其余一律 'jpVocab_b<idx>'。
  function normalizeVocabBucketKeyFormat(bucketKey, style) {
    let idx = -1;
    if (typeof bucketKey === 'number' && Number.isFinite(bucketKey) && Number.isInteger(bucketKey)) {
      idx = bucketKey;
    } else {
      const m = /^(?:jpVocab_b?)?(\d{1,2})$/.exec(String(bucketKey == null ? '' : bucketKey));
      if (m) idx = parseInt(m[1], 10);
    }
    if (!(idx >= 0 && idx <= 15)) idx = 0;
    return (style === 'legacy' ? 'jpVocab_' : BUCKET_KEY_PREFIX) + idx;
  }

  // —— 标签清洗（与 SW normalizeTags 同口径：trim → 滤空 → 去重 → 单标签 ≤24 字符；上限可调）——
  function cleanTagListCore(raw, maxTags) {
    const arr = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\s,，、]+/) : [];
    const out = [];
    for (const t0 of arr) {
      const t = String(t0 == null ? '' : t0).trim().slice(0, 24);
      if (!t || out.indexOf(t) >= 0) continue;
      out.push(t);
      if (out.length >= maxTags) break;
    }
    return out;
  }

  function unionTagsCore(base, extra, maxTags) {
    const union = cleanTagListCore(base, maxTags);
    for (const t of cleanTagListCore(extra, maxTags)) {
      if (union.indexOf(t) < 0) {
        union.push(t);
        if (union.length >= maxTags) break;
      }
    }
    return union;
  }

  // —— §2.4 冻结契约 2：normalizeBatchSaveWordsPayload(rawPayload, maxCount = 50) ——
  // 校验 rawPayload.words，白名单清洗 word/reading/romaji/meaning/jlpt/pos/contextSentence/
  // sourceTitle/sourceUrl/tags，合并 defaultTags；同批内按归一词头去重（tags 并集、非空字段
  // 优先保留首见），空词头过滤计入 droppedCount，超过 maxCount 截断并置 truncated: true。
  // 容错：words 元素允许直接是字符串（等价 { word: s }）；words 非数组 → valid: false。
  function normalizeBatchSaveWordsPayload(rawPayload, maxCount) {
    const cap = Number(maxCount) > 0 ? Math.min(1000, Math.floor(Number(maxCount))) : BATCH_SAVE_MAX_WORDS;
    const p = rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload) ? rawPayload : null;
    const words = p && Array.isArray(p.words) ? p.words : null;
    const source = p && p.source != null
      ? String(p.source).trim().slice(0, 40) || 'sidepanel-radar'
      : 'sidepanel-radar';
    const defaultTags = cleanTagListCore(p ? p.defaultTags : [], BATCH_TAG_MAX);
    const out = { valid: !!words, source: source, defaultTags: defaultTags, items: [], droppedCount: 0, truncated: false };
    if (!words) return out;
    const byKey = new Map();
    for (const raw of words) {
      const entry = typeof raw === 'string'
        ? { word: raw }
        : raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null;
      const w = normalizeVocabWordCore(entry ? entry.word : '');
      if (!w) { out.droppedCount++; continue; }
      const jlptRaw = String(entry.jlpt == null ? '' : entry.jlpt).trim().toUpperCase();
      const item = {
        word: w,
        reading: typeof entry.reading === 'string' ? entry.reading.trim().slice(0, 120) : '',
        romaji: typeof entry.romaji === 'string' ? entry.romaji.trim().slice(0, 120) : '',
        meaning: typeof entry.meaning === 'string' ? entry.meaning.trim().slice(0, 1000) : '',
        jlpt: /^N[1-5]$/.test(jlptRaw) ? jlptRaw : '',
        pos: typeof entry.pos === 'string' ? entry.pos.trim().slice(0, 60) : '',
        contextSentence: typeof entry.contextSentence === 'string' ? entry.contextSentence.trim().slice(0, 500) : '',
        sourceTitle: typeof entry.sourceTitle === 'string' ? entry.sourceTitle.trim().slice(0, 200) : '',
        sourceUrl: typeof entry.sourceUrl === 'string' ? entry.sourceUrl.trim().slice(0, 500) : '',
        tags: cleanTagListCore(entry.tags, BATCH_TAG_MAX),
      };
      const prev = byKey.get(w);
      if (prev) {
        // 同批重复词头：tags 并集去重；非空字段优先保留首见（首见为空时被后续非空补齐）
        for (const t of item.tags) {
          if (prev.tags.indexOf(t) < 0 && prev.tags.length < BATCH_TAG_MAX) prev.tags.push(t);
        }
        for (const f of ['reading', 'romaji', 'meaning', 'pos', 'contextSentence', 'sourceTitle', 'sourceUrl']) {
          if (!prev[f] && item[f]) prev[f] = item[f];
        }
        if (!prev.jlpt && item.jlpt) prev.jlpt = item.jlpt;
        continue;
      }
      for (const t of defaultTags) {
        if (item.tags.indexOf(t) < 0) item.tags.push(t);
      }
      item.tags = unionTagsCore(item.tags, [], BATCH_TAG_MAX); // 并集后重收敛（去重 + 12 上限）
      byKey.set(w, item);
    }
    out.items = Array.from(byKey.values());
    if (out.items.length > cap) {
      out.items = out.items.slice(0, cap);
      out.truncated = true;
    }
    return out;
  }

  // —— 桶数据解包：兼容「词条对象数组」「{ s, it } 引擎包装数组」「word → entry 字典」三形态 ——
  function unwrapEntryCore(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (raw.it && typeof raw.it === 'object' && !Array.isArray(raw.it) && raw.it.word != null) return raw.it;
    if (raw.word != null) return raw;
    return null;
  }

  // 桶内按归一词头定位既有词条（首见优先；桶可为 undefined/数组/字典）
  function findExistingEntryCore(bucket, wordKey) {
    if (!bucket) return null;
    if (Array.isArray(bucket)) {
      for (const raw of bucket) {
        const e = unwrapEntryCore(raw);
        if (e && normalizeVocabWordCore(e.word) === wordKey) return e;
      }
      return null;
    }
    if (typeof bucket === 'object') {
      for (const k of Object.keys(bucket)) {
        const e = unwrapEntryCore(bucket[k]);
        if (e && normalizeVocabWordCore(e.word) === wordKey) return e;
      }
    }
    return null;
  }

  function shallowCopyCore(entry) {
    const out = {};
    const src = entry && typeof entry === 'object' ? entry : {};
    for (const k of Object.keys(src)) out[k] = src[k];
    return out;
  }

  // —— §2.4 冻结契约 3：mergeVocabEntriesIntoBuckets(existingBucketsMap, normalizedItems, nowTs) ——
  // 按桶归并词条；命中既有词条：保留其全部既有字段（fsrs/s/d/stability/difficulty/reps/lapses/
  // dueAt/graduated/audioClipId/shadowingBestScore/createdAt 等，浅拷贝天然保留），仅做非空字段
  // 增量补齐（reading→kana / meaning / contextSentence→sentence / jlpt，另含 pos/romaji/title/url）
  // + tags 并集去重 + savedCount+1 + updatedAt=nowTs；未命中：初始化标准新词卡计入 addedCount。
  // 输入不突变（既有词条走浅拷贝克隆）；仅输出发生变更的 updatedBuckets 与升序 touchedBuckets。
  function mergeVocabEntriesIntoBuckets(existingBucketsMap, normalizedItems, nowTs) {
    const now = Number(nowTs) > 0 ? Math.floor(Number(nowTs)) : Date.now();
    const src = existingBucketsMap && typeof existingBucketsMap === 'object' && !Array.isArray(existingBucketsMap)
      ? existingBucketsMap
      : {};
    const items = Array.isArray(normalizedItems) ? normalizedItems : [];
    const updatedBuckets = {};
    const touchedSet = new Set();
    let addedCount = 0;
    let updatedCount = 0;
    for (const item of items) {
      if (!item || typeof item !== 'object' || Array.isArray(item) || !item.word) continue;
      const w = normalizeVocabWordCore(item.word);
      if (!w) continue;
      const ck = computeVocabBucketKey(w);
      const existingEntry = findExistingEntryCore(src[ck], w);
      let merged;
      if (existingEntry) {
        merged = shallowCopyCore(existingEntry);
        applyBatchMergeCore(merged, item, now);
        updatedCount++;
      } else {
        merged = buildBatchVocabItemCore(item, now);
        addedCount++;
      }
      if (!updatedBuckets[ck]) updatedBuckets[ck] = {};
      updatedBuckets[ck][w] = merged;
      touchedSet.add(ck);
    }
    const touchedBuckets = Array.from(touchedSet).sort();
    return { updatedBuckets: updatedBuckets, touchedBuckets: touchedBuckets, addedCount: addedCount, updatedCount: updatedCount };
  }

  // 既有词条增量合并（契约语义：非空补齐 + tags 并集 + 时钟/计数刷新；FSRS 等既有字段不动）
  function applyBatchMergeCore(merged, item, now) {
    merged.savedCount = (Number(merged.savedCount) || 1) + 1;
    merged.updatedAt = now;
    if (!merged.kana && item.reading) merged.kana = item.reading;
    if (!merged.meaning && item.meaning) merged.meaning = item.meaning;
    if (!merged.sentence && item.contextSentence) {
      merged.sentence = item.contextSentence;
      merged.sentences = [item.contextSentence];
    }
    if (!merged.jlpt && item.jlpt) merged.jlpt = item.jlpt;
    if (!merged.pos && item.pos) merged.pos = item.pos;
    if (!merged.romaji && item.romaji) merged.romaji = item.romaji;
    if (!merged.title && item.sourceTitle) merged.title = item.sourceTitle;
    if (!merged.url && item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl)) merged.url = item.sourceUrl;
    merged.tags = unionTagsCore(merged.tags, item.tags, BATCH_TAG_MAX);
    return merged;
  }

  // 标准新词卡（与 SW buildVocabItem 同形态 + jlpt/romaji 扩展字段；type 句卡口径一致：词头 > 30 字）
  function buildBatchVocabItemCore(item, now) {
    const isSentence = String(item.word || '').length > 30;
    return {
      id: 'jw_' + now + '_' + Math.random().toString(36).slice(2, 8),
      word: item.word,
      kana: item.reading || '',
      romaji: item.romaji || '',
      pos: item.pos || '',
      meaning: item.meaning || '',
      jlpt: item.jlpt || '',
      senses: [],
      sentence: item.contextSentence || '',
      sentences: item.contextSentence ? [item.contextSentence] : [],
      title: item.sourceTitle || '',
      url: item.sourceUrl && /^https?:\/\//i.test(item.sourceUrl) ? item.sourceUrl : '',
      type: isSentence ? 'sentence' : 'word',
      createdAt: now,
      updatedAt: now,
      savedCount: 1,
      tags: unionTagsCore(item.tags, [], BATCH_TAG_MAX),
      stage: 0,
      dueAt: now,
      reviews: 0,
      lapses: 0,
    };
  }

  // —— §2.4 冻结契约 4：buildBatchSaveSummary(result, startTimeMs, source)（Round21 勘误 8 字段口径）——
  // 固定输出 { ok, requestedCount, acceptedCount, addedCount, updatedCount, touchedBuckets,
  // elapsedMs, timestamp }；touchedBuckets 元素统一经 normalizeVocabBucketKeyFormat(b, 'contract')
  // 规范化为 jpVocab_bN 十进制契约格式。三参签名保留兼容（source 不再入摘要，勘误 §2.1(3)）。
  function buildBatchSaveSummary(result, startTimeMs, source) {
    const r = result && typeof result === 'object' && !Array.isArray(result) ? result : {};
    const num = function (v) {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
    };
    const startN = Number(startTimeMs);
    const buckets = Array.isArray(r.touchedBuckets)
      ? r.touchedBuckets.map(function (b) { return normalizeVocabBucketKeyFormat(b, 'contract'); })
      : [];
    return {
      ok: !(r && r.ok === false),
      requestedCount: num(r.requestedCount),
      acceptedCount: num(r.acceptedCount),
      addedCount: num(r.addedCount),
      updatedCount: num(r.updatedCount),
      touchedBuckets: buckets,
      elapsedMs: Number.isFinite(startN) && startN > 0 ? Math.max(0, Date.now() - startN) : 0,
      timestamp: Date.now(),
    };
  }

  // —— Round21 §2.4 新增冻结契约：auditSwDecouplingHealth(options = {}) ——
  // SW 解耦健康度校验：① swSourceText 物理行数（wc -l 口径）≤ maxAllowedLines（默认
  // SW_MAX_ALLOWED_PHYSICAL_LINES = 6600）；② dictCoreObj 完整具备 DICT_CORE_REQUIRED_FUNCTIONS
  // 全部 20 个函数；③ swSourceText 已移除 /* [LEGACY_INLINE_FALLBACK_BLOCK] */ 标记与
  // inline* 完整内嵌算法体。swSourceText 缺省/不可得（沙箱）时行数计 0、体检测 false（预算放行）。
  function auditSwDecouplingHealth(options) {
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const maxRaw = Number(opts.maxAllowedLines);
    const maxAllowedLines = Number.isFinite(maxRaw) && maxRaw > 0 ? Math.floor(maxRaw) : SW_MAX_ALLOWED_PHYSICAL_LINES;
    const src = typeof opts.swSourceText === 'string' ? opts.swSourceText : '';
    const nl = (src.match(/\n/g) || []).length;
    const swLineCount = src.length > 0 && !/\n$/.test(src) ? nl + 1 : nl; // wc -l 口径（无尾换行补 1）
    const lineBudgetPassed = swLineCount <= maxAllowedLines;
    const dc = opts.dictCoreObj && typeof opts.dictCoreObj === 'object' && !Array.isArray(opts.dictCoreObj)
      ? opts.dictCoreObj
      : null;
    const delegatedFunctions = DICT_CORE_REQUIRED_FUNCTIONS.filter(function (fn) {
      return !!dc && typeof dc[fn] === 'function';
    });
    const missingFunctions = DICT_CORE_REQUIRED_FUNCTIONS.filter(function (fn) {
      return delegatedFunctions.indexOf(fn) < 0;
    });
    const dictCoreLoaded = !!dc;
    const hasLegacyInlineBodies = /\/\*\s*\[LEGACY_INLINE_FALLBACK_BLOCK\]\s*\*\//.test(src)
      || /function\s+inline(ComputeVocabBucketKey|NormalizeBatchSaveWordsPayload|MergeVocabEntriesIntoBuckets|BuildBatchSaveSummary|ParseWebDavMultistatusXml)\s*\(/.test(src);
    const ok = lineBudgetPassed && dictCoreLoaded && missingFunctions.length === 0 && !hasLegacyInlineBodies;
    return {
      ok: ok,
      swLineCount: swLineCount,
      maxAllowedLines: maxAllowedLines,
      lineBudgetPassed: lineBudgetPassed,
      dictCoreLoaded: dictCoreLoaded,
      delegatedFunctions: delegatedFunctions,
      missingFunctions: missingFunctions,
      hasLegacyInlineBodies: hasLegacyInlineBodies,
    };
  }

  // ===================== Round22（v1.7.2 · Track A）SW 性能遥测与发布快照校验冻结契约（§2.4） =====================

  // 定点舍入内核（round2 / round4 共用：Math.round(v * 10^d) / 10^d）
  function roundFixed(v, digits) {
    const m = Math.pow(10, digits);
    return Math.round(v * m) / m;
  }

  // 样本清洗：仅保留有限非负数值（Number.isFinite(n) && n >= 0），取尾部至多 SW_PERF_MAX_SAMPLES（50）条
  function cleanSwPerfSamples(list) {
    const src = Array.isArray(list) ? list : [];
    const clean = [];
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) clean.push(v);
    }
    return clean.length > SW_PERF_MAX_SAMPLES ? clean.slice(clean.length - SW_PERF_MAX_SAMPLES) : clean;
  }

  // —— §2.4 Track A 冻结契约 1：computeSwPerfTelemetrySummary(rawLog) ——
  // rawLog 任意对象或空值（含可选 shardLoadSamplesMs / batchSaveSamplesMs / cacheHits / cacheMisses）。
  // avgShardLoadMs：有效分片样本算术平均 round2（空数组 → 0）；p95BatchSaveMs：有效批量样本升序后取
  // 索引 Math.min(len - 1, Math.floor(len * 0.95)) 处的值 round2（空数组 → 0）；cacheHitRate =
  // hits / (hits + misses) round4（分母 0 → 0）。返回 7 键逐字冻结结构。
  function computeSwPerfTelemetrySummary(rawLog) {
    const log = rawLog && typeof rawLog === 'object' && !Array.isArray(rawLog) ? rawLog : {};
    const shard = cleanSwPerfSamples(log.shardLoadSamplesMs);
    const batch = cleanSwPerfSamples(log.batchSaveSamplesMs);
    let sum = 0;
    for (let i = 0; i < shard.length; i++) sum += shard[i];
    const batchSorted = batch.slice().sort(function (a, b) { return a - b; });
    const p95Idx = batchSorted.length ? Math.min(batchSorted.length - 1, Math.floor(batchSorted.length * 0.95)) : -1;
    const hitsRaw = Number(log.cacheHits);
    const missRaw = Number(log.cacheMisses);
    const hits = Number.isFinite(hitsRaw) && hitsRaw >= 0 ? Math.floor(hitsRaw) : 0;
    const misses = Number.isFinite(missRaw) && missRaw >= 0 ? Math.floor(missRaw) : 0;
    const denom = hits + misses;
    return {
      shardSampleCount: shard.length,
      batchSampleCount: batch.length,
      avgShardLoadMs: shard.length ? roundFixed(sum / shard.length, 2) : 0,
      p95BatchSaveMs: p95Idx >= 0 ? roundFixed(batchSorted[p95Idx], 2) : 0,
      cacheHits: hits,
      cacheMisses: misses,
      cacheHitRate: denom > 0 ? roundFixed(hits / denom, 4) : 0,
    };
  }

  // —— §2.4 Track A 冻结契约 2：validateReleaseSnapshotArtifacts(snapshotMeta, options) ——
  // 入参 snapshotMeta = { version, zipFileName, zipSizeBytes, tarFileName, tarSizeBytes, zipEntries,
  //   backupDirListings? }；options（Round28 新增第 2 参，缺省/null 完全兼容旧单参调用）=
  //   { round?: number, enforceTarCeilingBytes?: number }。校验：① version === DICT_CORE_VERSION
  // （'1.7.9'）；② zipFileName 精确为 japanese-popup-translator-v1.7.9.zip 且 zipSizeBytes > 1024 * 1024；
  // ③ tarFileName 匹配 /^jp-translator-v1\.7\.9-round29-\d{8}-\d{6}\.tar\.gz$/ 且 tarSizeBytes >
  // 10 * 1024 * 1024；④ 传入 zipEntries 数组时须前缀/精确匹配覆盖 RELEASE_REQUIRED_ZIP_ENTRIES 全部
  // 4 项且不含 'assets/'（zipEntries 缺省或非数组时跳过条目校验）；⑤ Round27 O2 残桩拦截：传入
  // backupDirListings 数组（调用方注入的备份目录文件清单 [{ fileName, sizeBytes }]，纯函数零 fs 依赖）
  // 时，凡备份快照命名（jp-translator-v*-round*-*.tar.gz）或 .tmp 残件字节数 < 1,048,576（1 MiB）即判
  // 损坏残桩 → errors 记入 corruptedStub 明细并 ok:false（含 Round26 遗留 29 字节残桩）；⑥ Round28
  // 防膨胀窗口（裁决三）：options.round >= 28 或显式传入 options.enforceTarCeilingBytes 时，tarSizeBytes
  // 须 > 45,000,000 且 < enforceTarCeilingBytes（缺省 120,000,000）——既拦截缺词库残桩假包，又硬断言
  // 外部备份 tar 已排除 releases/*.zip 与 releases/*.tar.gz（终结 700 MB 级膨胀）。
  // 返回 5 键逐字冻结结构 { ok, versionMatched, zipValid, tarValid, errors }。
  const RELEASE_ZIP_FILE_NAME = 'japanese-popup-translator-v2.0.0.zip';
  const RELEASE_TAR_NAME_RE = /^jp-translator-v2\.0\.0-round30-\d{8}-\d{6}\.tar\.gz$/;
  // Round27 O2（§3.2 A.3.2）：残桩判定阈值（1 MiB）与备份快照命名模式（历史遗留残桩一并拦截）
  const SNAPSHOT_STUB_SIZE_MAX = 1048576;
  const BACKUP_TAR_NAME_ANY_RE = /^jp-translator-v[\d.]+-round[\w]+-.+\.tar\.gz$/;
  // Round28（§2.4 裁决三）：外部备份 tar 防膨胀窗口（floor 45 MB / ceiling 120 MB）
  const SNAPSHOT_TAR_FLOOR_BYTES_R28 = 45000000;
  const SNAPSHOT_TAR_CEILING_BYTES_DEFAULT = 120000000;

  function validateReleaseSnapshotArtifacts(snapshotMeta, options) {
    const meta = snapshotMeta && typeof snapshotMeta === 'object' && !Array.isArray(snapshotMeta) ? snapshotMeta : null;
    const errors = [];
    const versionMatched = !!meta && meta.version === DICT_CORE_VERSION;
    if (!versionMatched) errors.push('version 须为 ' + DICT_CORE_VERSION + '（实际 ' + (meta ? String(meta.version) : '元数据缺失') + '）');
    const zipNameOk = !!meta && meta.zipFileName === RELEASE_ZIP_FILE_NAME;
    const zipSize = Number(meta ? meta.zipSizeBytes : NaN);
    const zipSizeOk = Number.isFinite(zipSize) && zipSize > 1024 * 1024;
    if (!zipNameOk) errors.push('zipFileName 须精确为 ' + RELEASE_ZIP_FILE_NAME);
    if (!zipSizeOk) errors.push('zipSizeBytes 须大于 1048576 字节（>1MB）');
    const tarName = String(meta ? meta.tarFileName : '');
    const tarNameOk = RELEASE_TAR_NAME_RE.test(tarName);
    const tarSize = Number(meta ? meta.tarSizeBytes : NaN);
    // Round28（裁决三）：options.round >= 28 或显式传入 enforceTarCeilingBytes 时启用 45~120MB 防膨胀
    // 窗口；旧单参调用（options 缺省）保持 legacy 下限 10MB、无上限，向后兼容零破坏。
    const optRound = Number(options && options.round);
    const optCeiling = Number(options && options.enforceTarCeilingBytes);
    const r28WindowActive = (Number.isFinite(optRound) && optRound >= 28)
      || (options != null && options.enforceTarCeilingBytes != null && Number.isFinite(optCeiling) && optCeiling > 0);
    const tarFloorBytes = r28WindowActive ? SNAPSHOT_TAR_FLOOR_BYTES_R28 : 10 * 1024 * 1024;
    const tarCeilingBytes = r28WindowActive
      ? (Number.isFinite(optCeiling) && optCeiling > 0 ? optCeiling : SNAPSHOT_TAR_CEILING_BYTES_DEFAULT)
      : Infinity;
    const tarSizeOk = Number.isFinite(tarSize) && tarSize > tarFloorBytes && tarSize < tarCeilingBytes;
    if (!tarNameOk) errors.push('tarFileName 须匹配 jp-translator-v2.0.0-round30-YYYYMMDD-HHMMSS.tar.gz');
    if (!tarSizeOk) errors.push('tarSizeBytes 须大于 ' + tarFloorBytes + ' 字节'
      + (r28WindowActive ? ' 且小于 ' + tarCeilingBytes + ' 字节（round28 45~120MB 防膨胀窗口）' : '（>10MB）'));
    let entriesValid = true;
    if (meta && Array.isArray(meta.zipEntries)) {
      const names = [];
      for (const e of meta.zipEntries) {
        const s = String(e == null ? '' : e);
        if (s) names.push(s);
      }
      for (const req of RELEASE_REQUIRED_ZIP_ENTRIES) {
        const covered = names.some(function (n) { return n === req || n.slice(0, req.length) === req; });
        if (!covered) { entriesValid = false; errors.push('zipEntries 缺少必需条目 ' + req); }
      }
      const hasAssets = names.some(function (n) { return n === 'assets/' || n.slice(0, 'assets/'.length) === 'assets/'; });
      if (hasAssets) { entriesValid = false; errors.push('zipEntries 含禁入条目 assets/'); }
    }
    // Round27 O2：备份目录损坏残桩扫描（< 1,048,576 字节的 tar.gz 快照或 .tmp 残件 → ok:false）
    let corruptedStubs = [];
    if (meta && Array.isArray(meta.backupDirListings)) {
      for (const item of meta.backupDirListings) {
        const name = String(item && item.fileName ? item.fileName : '');
        const size = Number(item && item.sizeBytes);
        if (!name || !Number.isFinite(size)) continue;
        const isSnapshotLike = BACKUP_TAR_NAME_ANY_RE.test(name) || /\.tmp$/.test(name);
        if (isSnapshotLike && size < SNAPSHOT_STUB_SIZE_MAX) corruptedStubs.push({ fileName: name, sizeBytes: Math.floor(size) });
      }
      for (const stub of corruptedStubs) {
        errors.push('残桩拦截：' + stub.fileName + '（' + stub.sizeBytes + ' 字节 < ' + SNAPSHOT_STUB_SIZE_MAX + '，快照中断残件须清理后重打包）');
      }
    }
    return {
      ok: versionMatched && zipNameOk && zipSizeOk && tarNameOk && tarSizeOk && entriesValid && corruptedStubs.length === 0,
      versionMatched: versionMatched,
      zipValid: zipNameOk && zipSizeOk,
      tarValid: tarNameOk && tarSizeOk,
      errors: errors,
    };
  }

  // ===================== Round23（v1.7.3 · Track A）错题本全局治理与交卷门禁冻结契约（§2.3） =====================

  // 错题条目 wrongCount 归一（有限非负整数，非法回退 0）
  function mistakeGovWrongCountOf(entry) {
    const n = Number(entry && entry.wrongCount);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  // 错题条目 lastWrongAt 归一（有限正整数毫秒时间戳，非法回退 0）
  function mistakeGovLastWrongAtOf(entry) {
    const n = Number(entry && entry.lastWrongAt);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  // —— §2.3 Track A 冻结契约 1：buildMistakeGovernanceSummary(entries) ——
  // entries 任意输入（非数组按 [] 处理；元素仅认对象）。返回冻结 5 键对象：
  // { totalCount, totalWrongHits, highRiskCount, latestWrongAt, topWords }；
  // totalCount = 有效对象条目数；totalWrongHits = Σ wrongCount（非法计 0）；highRiskCount =
  // wrongCount >= 3 条目数；latestWrongAt = max(lastWrongAt)（无则 0）；topWords = 按 wrongCount
  // 降序（同频按原顺序稳定）取前 5 个 word（无 word 条目跳过）。
  function buildMistakeGovernanceSummary(entries) {
    const list = Array.isArray(entries) ? entries.filter(function (e) {
      return !!e && typeof e === 'object' && !Array.isArray(e);
    }) : [];
    let totalWrongHits = 0;
    let highRiskCount = 0;
    let latestWrongAt = 0;
    const wordCandidates = [];
    for (const e of list) {
      const wc = mistakeGovWrongCountOf(e);
      totalWrongHits += wc;
      if (wc >= 3) highRiskCount++;
      const lw = mistakeGovLastWrongAtOf(e);
      if (lw > latestWrongAt) latestWrongAt = lw;
      const w = String(e.word == null ? '' : e.word).trim();
      if (w) wordCandidates.push({ word: w, wrongCount: wc });
    }
    wordCandidates.sort(function (a, b) { return b.wrongCount - a.wrongCount; });
    const topWords = wordCandidates.slice(0, 5).map(function (c) { return c.word; });
    return {
      totalCount: list.length,
      totalWrongHits: totalWrongHits,
      highRiskCount: highRiskCount,
      latestWrongAt: latestWrongAt,
      topWords: topWords,
    };
  }

  // —— §2.3 Track A 冻结契约 2：filterMistakeGovernanceEntries(entries, options) ——
  // options = { query?: string, minWrongCount?: number, sortBy?: 'wrongCount_desc' | 'lastWrongAt_desc' | 'word_asc' }。
  // query 对 word / reading / meaning 做大小写不敏感子串匹配（空/非串跳过该过滤）；
  // minWrongCount 仅保留 wrongCount >= minWrongCount 的条目（非法/≤0 跳过该过滤）；
  // sortBy 白名单见 MISTAKE_GOV_SORT_MODES（非法回退 'wrongCount_desc'）；
  // 排序 tie-break：wrongCount_desc → word 升序；lastWrongAt_desc → wrongCount 降序；word_asc → wrongCount 降序。
  // 返回过滤排序后的新数组，不修改原数组（sort 在副本上进行）。
  function filterMistakeGovernanceEntries(entries, options) {
    const list = Array.isArray(entries) ? entries : [];
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const query = typeof opts.query === 'string' ? opts.query.trim().toLowerCase() : '';
    const minRaw = Number(opts.minWrongCount);
    const minWrongCount = Number.isFinite(minRaw) && minRaw > 0 ? Math.floor(minRaw) : 0;
    const sortBy = MISTAKE_GOV_SORT_MODES.indexOf(opts.sortBy) >= 0 ? opts.sortBy : 'wrongCount_desc';
    const out = list.filter(function (e) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
      if (minWrongCount > 0 && mistakeGovWrongCountOf(e) < minWrongCount) return false;
      if (query) {
        const haystacks = [e.word, e.reading, e.meaning].map(function (v) {
          return String(v == null ? '' : v).toLowerCase();
        });
        if (!haystacks.some(function (h) { return h.indexOf(query) >= 0; })) return false;
      }
      return true;
    });
    const wordAsc = function (a, b) {
      const wa = String(a && a.word == null ? '' : a.word);
      const wb = String(b && b.word == null ? '' : b.word);
      return wa < wb ? -1 : wa > wb ? 1 : 0;
    };
    const wcDesc = function (a, b) {
      return mistakeGovWrongCountOf(b) - mistakeGovWrongCountOf(a);
    };
    const lwDesc = function (a, b) {
      return mistakeGovLastWrongAtOf(b) - mistakeGovLastWrongAtOf(a);
    };
    let cmp = wcDesc;
    if (sortBy === 'lastWrongAt_desc') {
      cmp = function (a, b) { return lwDesc(a, b) || wcDesc(a, b) || wordAsc(a, b); };
    } else if (sortBy === 'word_asc') {
      cmp = function (a, b) { return wordAsc(a, b) || wcDesc(a, b); };
    } else {
      cmp = function (a, b) { return wcDesc(a, b) || wordAsc(a, b); };
    }
    return out.slice().sort(cmp);
  }

  // —— §2.3 Track A 冻结契约 3：validatePreDeliveryGate(report) ——
  // report = { manifestVersion, nodeAssertions, e2eAssertions, failCount, skipCount, zipValid, tarValid }。
  // 硬门禁规则（§2.3 Track A 冻结，Round29 v1.7.9 升版）：manifestVersion === '1.7.9'、failCount === 0、
  // skipCount === 0、nodeAssertions >= 5560、e2eAssertions >= 450、totalAssertions >= 6010、
  // zipValid === true、tarValid === true。
  // 返回冻结 3 键对象 { ok, totalAssertions, errors }；totalAssertions = node + e2e（非法计 0）；
  // 每条违例以中文明细字符串推入 errors；非法输入 fail-safe（ok:false + 全量违例明细）。
  const PRE_DELIVERY_MANIFEST_VERSION = '2.0.0';
  const PRE_DELIVERY_MIN_NODE_ASSERTIONS = 5560;
  const PRE_DELIVERY_MIN_E2E_ASSERTIONS = 450;
  const PRE_DELIVERY_MIN_TOTAL_ASSERTIONS = 6010;

  function validatePreDeliveryGate(report) {
    const r = report && typeof report === 'object' && !Array.isArray(report) ? report : {};
    const errors = [];
    const versionOk = r.manifestVersion === PRE_DELIVERY_MANIFEST_VERSION;
    if (!versionOk) {
      errors.push('manifestVersion 须为 ' + PRE_DELIVERY_MANIFEST_VERSION
        + '（实际 ' + (r.manifestVersion == null ? '缺省' : String(r.manifestVersion)) + '）');
    }
    const numOf = function (v) {
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    };
    const nodeAssertions = numOf(r.nodeAssertions);
    const e2eAssertions = numOf(r.e2eAssertions);
    const totalAssertions = nodeAssertions + e2eAssertions;
    const failCount = numOf(r.failCount);
    if (failCount !== 0) errors.push('failCount 须为 0（实际 ' + failCount + '）');
    const skipCount = numOf(r.skipCount);
    if (skipCount !== 0) errors.push('skipCount 须为 0（实际 ' + skipCount + '）');
    if (nodeAssertions < PRE_DELIVERY_MIN_NODE_ASSERTIONS) {
      errors.push('nodeAssertions 须 >= ' + PRE_DELIVERY_MIN_NODE_ASSERTIONS + '（实际 ' + nodeAssertions + '）');
    }
    if (e2eAssertions < PRE_DELIVERY_MIN_E2E_ASSERTIONS) {
      errors.push('e2eAssertions 须 >= ' + PRE_DELIVERY_MIN_E2E_ASSERTIONS + '（实际 ' + e2eAssertions + '）');
    }
    if (totalAssertions < PRE_DELIVERY_MIN_TOTAL_ASSERTIONS) {
      errors.push('totalAssertions 须 >= ' + PRE_DELIVERY_MIN_TOTAL_ASSERTIONS + '（实际 ' + totalAssertions + '）');
    }
    const zipValid = r.zipValid === true;
    if (!zipValid) errors.push('zipValid 须为 true（发布包快照未通过校验）');
    const tarValid = r.tarValid === true;
    if (!tarValid) errors.push('tarValid 须为 true（外部备份快照未通过校验）');
    return {
      ok: versionOk && failCount === 0 && skipCount === 0
        && nodeAssertions >= PRE_DELIVERY_MIN_NODE_ASSERTIONS
        && e2eAssertions >= PRE_DELIVERY_MIN_E2E_ASSERTIONS
        && totalAssertions >= PRE_DELIVERY_MIN_TOTAL_ASSERTIONS
        && zipValid && tarValid,
      totalAssertions: totalAssertions,
      errors: errors,
    };
  }

  // ===================== Round24（v1.7.4 · §2.2 Track A）：FSRS 全局统合排程 / 可提取性 / 字节显示 =====================
  // 与 export.js 同名权威 ESM 实现同逻辑双实现对拍（JSON.stringify 逐位一致），行为零漂移。

  // —— Round24 冻结契约 1：formatBytesMb(bytes) ——
  // 字节显示统一口径：严格 1024 进制 MiB。Number(bytes) 非有限或 < 0 → '0.00 MiB'；
  // 否则 (n / 1048576).toFixed(2) + ' MiB'（零依赖纯函数，供 SW 遥测/设置页字节展示共用）。
  function formatBytesMb(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n < 0) return '0.00 MiB';
    return (n / 1048576).toFixed(2) + ' MiB';
  }

  // —— Round24 内部辅助：FSRS 字段解析统一口径（buildUnifiedFsrsReviewQueue /
  // computeFsrsSchedulerMetrics 共用；解析优先级逐字冻结，两文件同向量严禁摇摆）：
  //   stability：entry.fsrs.stability（有限数）→ entry.stability → entry.s → 缺失取 1；
  //              最终 S = Math.max(0.1, 解析值)
  //   difficulty：entry.fsrs.difficulty → entry.difficulty → entry.d → 缺失 null
  //   lastReviewMs：entry.lastReviewMs → entry.lastReviewAt → entry.lastWrongAt（错题条目）→
  //                 缺失 null（要求有限数且 > 0）
  //   dueMs：entry.fsrs.nextReviewAt → entry.nextReviewAt → entry.dueAt → 缺失 null
  //   wrongCount：Math.floor(Number(entry.wrongCount))，非有限或 <= 0 取 0
  //   jlpt：String(entry.jlpt || '').toUpperCase() 后 /N([1-5])/ 提取 → 'N1'..'N5'，否则 'other'
  //   R（可提取性）：缺 lastReviewMs（null）→ 0（契约：视作新/到期条目）；否则
  //      elapsedDays = Math.max(0, (nowMs - lastReviewMs) / 86400000)，
  //      R = Math.pow(1 + (19/81) * (elapsedDays / S), -0.5)，S = Math.max(0.1, stability 解析值)
  //   isDue：dueMs 有限 → dueMs <= nowMs；缺失 → 无 lastReviewMs 时 true（到期），
  //          有 lastReviewMs 但无排程信息时 false ——
  function fsrsFirstFiniteOf(candidates) {
    for (let i = 0; i < candidates.length; i++) {
      const v = candidates[i];
      if (v == null) continue; // 显式 null/undefined 视作缺省，跳至下一优先级
      const n = Number(v);
      if (Number.isFinite(n)) return n;
    }
    return null;
  }

  function fsrsEntryFieldsOf(entry, nowMs) {
    const e = entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : {};
    const fsrs = e.fsrs && typeof e.fsrs === 'object' && !Array.isArray(e.fsrs) ? e.fsrs : {};
    const stabilityRaw = fsrsFirstFiniteOf([fsrs.stability, e.stability, e.s]);
    const stability = Math.max(0.1, stabilityRaw == null ? 1 : stabilityRaw);
    const difficulty = fsrsFirstFiniteOf([fsrs.difficulty, e.difficulty, e.d]);
    let lastReviewMs = null;
    const lastCandidates = [e.lastReviewMs, e.lastReviewAt, e.lastWrongAt];
    for (let i = 0; i < lastCandidates.length; i++) {
      const v = lastCandidates[i];
      if (v == null) continue;
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) { lastReviewMs = n; break; }
    }
    const dueMs = fsrsFirstFiniteOf([fsrs.nextReviewAt, e.nextReviewAt, e.dueAt]);
    const wcRaw = Number(e.wrongCount);
    const wrongCount = Number.isFinite(wcRaw) && wcRaw > 0 ? Math.floor(wcRaw) : 0;
    const jlptMatch = String(e.jlpt || '').toUpperCase().match(/N([1-5])/);
    const jlpt = jlptMatch ? 'N' + jlptMatch[1] : 'other';
    let retrievability = 0;
    let isDue;
    if (lastReviewMs == null) {
      retrievability = 0; // 契约：缺 lastReviewMs 视作新/到期条目
      isDue = dueMs == null ? true : dueMs <= nowMs;
    } else {
      const elapsedDays = Math.max(0, (nowMs - lastReviewMs) / 86400000);
      retrievability = Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);
      isDue = dueMs == null ? false : dueMs <= nowMs;
    }
    return {
      stability: stability,
      difficulty: difficulty,
      lastReviewMs: lastReviewMs,
      dueMs: dueMs,
      wrongCount: wrongCount,
      jlpt: jlpt,
      retrievability: retrievability,
      isDue: isDue,
    };
  }

  // —— Round24 内部辅助：输入清洗（生词/错题两册共用）。数组直接用；普通对象（16 桶对象
  // jpVocab_b0 ~ bf 展开形态）收集所有值为数组的属性并 concat（键序确定性）；其余按空数组。——
  function fsrsCollectEntryArrays(input) {
    if (Array.isArray(input)) return input;
    if (input && typeof input === 'object') {
      const out = [];
      const keys = Object.keys(input);
      for (let i = 0; i < keys.length; i++) {
        const bucket = input[keys[i]];
        if (Array.isArray(bucket)) {
          for (let j = 0; j < bucket.length; j++) out.push(bucket[j]);
        }
      }
      return out;
    }
    return [];
  }

  // —— Round24 内部辅助：word 归并（String(word || '').trim() 为键，空词跳过；词库在前、
  // 错题在后，同词归并入同一记录；零突变：只读输入，归并记录为全新对象）。——
  function fsrsMergeByWord(vocabEntries, mistakeEntries) {
    const merged = new Map();
    const put = function (e, slot) {
      if (!e || typeof e !== 'object' || Array.isArray(e)) return;
      const w = String(e.word || '').trim();
      if (!w) return;
      let rec = merged.get(w);
      if (!rec) {
        rec = { word: w, vocab: null, mistake: null };
        merged.set(w, rec);
      }
      rec[slot] = e;
    };
    const vocabList = fsrsCollectEntryArrays(vocabEntries);
    for (let i = 0; i < vocabList.length; i++) put(vocabList[i], 'vocab');
    const mistakeList = fsrsCollectEntryArrays(mistakeEntries);
    for (let i = 0; i < mistakeList.length; i++) put(mistakeList[i], 'mistake');
    return merged;
  }

  // —— Round24 内部辅助：options 清洗（非法取默认：nowMs 非有限正数 → Date.now()；
  // limit 非有限正数 → 50；threshold 非有限 → 0.9；includeFuture === true 才放行全部）。——
  function fsrsQueueOptionsOf(options) {
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const nowRaw = Number(opts.nowMs);
    const nowMs = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
    const limitRaw = Number(opts.limit);
    const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.floor(limitRaw) : 50;
    const thresholdRaw = Number(opts.retrievabilityThreshold);
    const threshold = Number.isFinite(thresholdRaw) ? thresholdRaw : 0.9;
    return { nowMs: nowMs, limit: limit, threshold: threshold, includeFuture: opts.includeFuture === true };
  }

  // —— Round24 冻结契约 2：buildUnifiedFsrsReviewQueue(vocabEntries, mistakeEntries, options) ——
  // 生词册 + 错题册按 word 归并的统一 FSRS 复习队列。记忆状态与展示字段（reading/meaning/jlpt/
  // S/D/lastReviewMs/dueMs/isDue/R）优先取词库条目（both/vocab 时），无词库条目才取错题条目；
  // wrongCount 取两册解析值最大值（不重复计错）。priorityScore = Number(((1 - R)*100 +
  // wrongCount*12 + (isDue ? 20 : 0)).toFixed(4))。默认过滤（includeFuture !== true）仅保留
  // (R < retrievabilityThreshold) || isDue || wrongCount >= 2 的词条；排序 priorityScore 降序、
  // tie-break word 升序（确定性），截断至 limit。输出条目 11 键固定：
  // { word, reading, meaning, source, wrongCount, retrievability, priorityScore, isDue, jlpt,
  //   lastReviewMs, dueMs }（retrievability = Number(R.toFixed(4))）。纯函数零突变：不修改任何
  // 输入数组/对象，输出全新对象；非法/空输入安全返回 []。
  function buildUnifiedFsrsReviewQueue(vocabEntries, mistakeEntries, options) {
    const opt = fsrsQueueOptionsOf(options);
    const merged = fsrsMergeByWord(vocabEntries, mistakeEntries);
    const items = [];
    merged.forEach(function (rec) {
      const fv = rec.vocab ? fsrsEntryFieldsOf(rec.vocab, opt.nowMs) : null;
      const fm = rec.mistake ? fsrsEntryFieldsOf(rec.mistake, opt.nowMs) : null;
      const auth = fv || fm; // 权威条目：词库优先
      const authRaw = rec.vocab || rec.mistake;
      const wrongCount = Math.max(fv ? fv.wrongCount : 0, fm ? fm.wrongCount : 0);
      const priorityScore = Number(((1 - auth.retrievability) * 100 + wrongCount * 12 + (auth.isDue ? 20 : 0)).toFixed(4));
      if (!opt.includeFuture && !(auth.retrievability < opt.threshold || auth.isDue || wrongCount >= 2)) return;
      items.push({
        word: rec.word,
        reading: authRaw.reading != null ? authRaw.reading : '',
        meaning: authRaw.meaning != null ? authRaw.meaning : '',
        source: rec.vocab && rec.mistake ? 'both' : rec.vocab ? 'vocab' : 'mistake',
        wrongCount: wrongCount,
        priorityScore: priorityScore,
        retrievability: auth.retrievability,
        isDue: auth.isDue,
        jlpt: auth.jlpt,
        lastReviewMs: auth.lastReviewMs,
        dueMs: auth.dueMs,
      });
    });
    items.sort(function (a, b) {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      if (a.word !== b.word) return a.word < b.word ? -1 : 1;
      return 0;
    });
    return items.slice(0, opt.limit).map(function (it) {
      return {
        word: it.word,
        reading: it.reading,
        meaning: it.meaning,
        source: it.source,
        wrongCount: it.wrongCount,
        retrievability: Number(it.retrievability.toFixed(4)),
        priorityScore: it.priorityScore,
        isDue: it.isDue,
        jlpt: it.jlpt,
        lastReviewMs: it.lastReviewMs,
        dueMs: it.dueMs,
      };
    });
  }

  // —— Round24 冻结契约 3：computeFsrsSchedulerMetrics(vocabEntries, mistakeEntries, options) ——
  // 全局 FSRS 排程指标摘要（输入清洗与 word 归并口径与 buildUnifiedFsrsReviewQueue 完全一致，
  // 同一套字段解析）。对去重后每个 word：R/isDue 取权威条目（词库优先）；S 参与平均（缺失按 1）；
  // difficulty 仅对解析成功子集求均值。返回冻结 10 键：
  // { ok, version, totalTracked, dueCount, highRiskCount（R < 0.9 去重词数，阈值 0.9 冻结）,
  //   avgStability（全部去重词 S 均值）, avgDifficulty（可解析子集均值，无则 0）,
  //   avgRetrievability（全部去重词 R 均值）, jlptRiskBreakdown: { N1..N5, other }
  //   （各等级 isDue || R < 0.9 的去重词计数）, timestamp（= options.nowMs 注入值，非法回退 Date.now()） }。
  // 数值一律 Number(v.toFixed(4))；空/非法输入返回全 0 合法结构（ok 仍为 true）。
  function computeFsrsSchedulerMetrics(vocabEntries, mistakeEntries, options) {
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const nowRaw = Number(opts.nowMs);
    const nowMs = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
    const merged = fsrsMergeByWord(vocabEntries, mistakeEntries);
    let totalTracked = 0;
    let dueCount = 0;
    let highRiskCount = 0;
    let stabilitySum = 0;
    let retrievabilitySum = 0;
    let difficultySum = 0;
    let difficultyCount = 0;
    const jlptRiskBreakdown = { N1: 0, N2: 0, N3: 0, N4: 0, N5: 0, other: 0 };
    merged.forEach(function (rec) {
      const f = fsrsEntryFieldsOf(rec.vocab || rec.mistake, nowMs);
      totalTracked++;
      stabilitySum += f.stability;
      retrievabilitySum += f.retrievability;
      if (f.difficulty != null) {
        difficultySum += f.difficulty;
        difficultyCount++;
      }
      if (f.isDue) dueCount++;
      if (f.retrievability < 0.9) highRiskCount++; // highRisk 阈值 0.9 冻结
      if (f.isDue || f.retrievability < 0.9) jlptRiskBreakdown[f.jlpt]++;
    });
    return Object.freeze({
      ok: true,
      version: DICT_CORE_VERSION,
      totalTracked: totalTracked,
      dueCount: dueCount,
      highRiskCount: highRiskCount,
      avgStability: totalTracked > 0 ? Number((stabilitySum / totalTracked).toFixed(4)) : 0,
      avgDifficulty: difficultyCount > 0 ? Number((difficultySum / difficultyCount).toFixed(4)) : 0,
      avgRetrievability: totalTracked > 0 ? Number((retrievabilitySum / totalTracked).toFixed(4)) : 0,
      jlptRiskBreakdown: jlptRiskBreakdown,
      timestamp: nowMs,
    });
  }

  // —— WebDAV 207 Multi-Status XML 多状态解析（namespace 无关：d:/D:/自定义前缀/无前缀通吃）——
  // 返回 { ok, error, responseCount, responses: [{ href, status, statusCode, contentLength,
  // lastModified, isCollection, displayName }] }。SW 同步失败诊断用：错误体为 multistatus XML
  // 时提取逐响应 href/status 作为 remoteDetail 附加字段（error 原串不变，兼容既有审计断言）。
  const XML_NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

  function xmlDecodeCore(s) {
    return String(s || '')
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, h) {
        try { return String.fromCodePoint(parseInt(h, 16)); } catch (_) { return ''; }
      })
      .replace(/&#([0-9]+);/g, function (_, d) {
        try { return String.fromCodePoint(parseInt(d, 10)); } catch (_) { return ''; }
      })
      .replace(/&(amp|lt|gt|quot|apos);/g, function (_, n) { return XML_NAMED_ENTITIES[n]; });
  }

  function xmlTagTextCore(block, localName) {
    const re = new RegExp(
      '<\\s*(?:[\\w.-]+:)?' + localName + '(\\s[^>]*)?>([\\s\\S]*?)<\\s*/\\s*(?:[\\w.-]+:)?' + localName + '\\s*>',
      'i'
    );
    const m = block.match(re);
    return m ? xmlDecodeCore(m[2].trim()) : '';
  }

  function parseWebDavMultistatusXml(xmlText) {
    const out = { ok: false, error: null, responseCount: 0, responses: [] };
    if (typeof xmlText !== 'string' || !xmlText.trim()) {
      out.error = typeof xmlText !== 'string' ? 'INVALID_XML_INPUT' : 'EMPTY_XML_INPUT';
      return out;
    }
    const reResponse = /<\s*(?:[\w.-]+:)?response\s*(?:[^>]*)>([\s\S]*?)<\s*\/\s*(?:[\w.-]+:)?response\s*>/gi;
    const blocks = [];
    let m;
    while ((m = reResponse.exec(xmlText)) != null) {
      blocks.push(m[1]);
      if (blocks.length >= 1000) break; // 防御上限：异常巨型错误体不拖垮 SW
    }
    for (const block of blocks) {
      const status = xmlTagTextCore(block, 'status');
      const sm = status.match(/(\d{3})/);
      const lenStr = xmlTagTextCore(block, 'getcontentlength');
      out.responses.push({
        href: xmlTagTextCore(block, 'href'),
        status: status,
        statusCode: sm ? parseInt(sm[1], 10) : null,
        contentLength: /^\d+$/.test(lenStr) ? parseInt(lenStr, 10) : null,
        lastModified: xmlTagTextCore(block, 'getlastmodified'),
        isCollection: /<\s*(?:[\w.-]+:)?collection\s*\/?\s*>/i.test(block),
        displayName: xmlTagTextCore(block, 'displayname'),
      });
    }
    out.responseCount = out.responses.length;
    out.ok = true; // 解析级成功（responseCount 可为 0：非 multistatus 文本如 JSON/纯文本错误体）
    return out;
  }

  // —— 分片桶读取效率统计：summarizeShardLookupEfficiency(shardGroups, hitCount) ——
  // shardGroups 兼容三形态：Record<分片键, string[] 词表>（groupWordsByShardKey().groups 原生形态）
  // / Record<分片键, number 词数> / Array（元素为分片键字符串或词表数组）。
  // ioSavingsPercent 与 buildBatchLookupSummary.shardMergeRatio 同口径：(1 - 分片数/词数) × 100。
  function summarizeShardLookupEfficiency(shardGroups, hitCount) {
    let shardCount = 0;
    let totalWords = 0;
    if (shardGroups && typeof shardGroups === 'object') {
      if (Array.isArray(shardGroups)) {
        for (const g of shardGroups) {
          shardCount++;
          totalWords += Array.isArray(g) ? g.length : 1;
        }
      } else {
        for (const k of Object.keys(shardGroups)) {
          const g = shardGroups[k];
          shardCount++;
          totalWords += Array.isArray(g) ? g.length : Number(g) > 0 ? Math.floor(Number(g)) : 0;
        }
      }
    }
    const hit = Number(hitCount) > 0 ? Math.floor(Number(hitCount)) : 0;
    const hitRatePercent = totalWords > 0 ? Math.round((Math.min(hit, totalWords) / totalWords) * 100) : 0;
    const ioSavingsPercent = totalWords > 0
      ? Math.max(0, Math.min(100, Number(((1 - shardCount / totalWords) * 100).toFixed(1))))
      : 0;
    const avgWordsPerShard = shardCount > 0 ? Number((totalWords / shardCount).toFixed(1)) : 0;
    return {
      shardCount: shardCount,
      totalWords: totalWords,
      avgWordsPerShard: avgWordsPerShard,
      hitCount: hit,
      hitRatePercent: hitRatePercent,
      ioSavingsPercent: ioSavingsPercent,
    };
  }

  // ===================== Round21（v1.7.1 · Track A）SW 内嵌副本收拢 §4.1.2(4)：分片键值归一化家族 =====================
  // hashCode：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function hashCode(str) {
    const s = String(str == null ? '' : str);
    let h = 0;
    for (let i = 0; i < s.length; i++) {
      h = ((h << 5) - h + s.charCodeAt(i)) | 0;
    }
    return h;
  }
  // defaultShardKeyOf：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function defaultShardKeyOf(word) {
    const cp = String(word || '').codePointAt(0);
    return Number.isFinite(cp) ? cp.toString(16).padStart(4, '0').slice(0, 2) : 'x00';
  }
  // normalizeAddVocabWithAudioPayload：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function normalizeAddVocabWithAudioPayload(rawPayload, nowMs) {
    const p = rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload) ? rawPayload : null;
    const entry = p && p.entry && typeof p.entry === 'object' && !Array.isArray(p.entry) ? p.entry : null;
    const wordOk = !!(entry && typeof entry.word === 'string' && entry.word.trim());
    const audioOk = !!(p && typeof p.audioWavBase64 === 'string' && p.audioWavBase64.trim());
    if (!wordOk || !audioOk) return { valid: false, error: 'INVALID_WORD_OR_AUDIO' };
    const rawAudio = String(p.audioWavBase64).trim();
    const cleanBase64 = /^data:audio\/[a-z0-9.+-]+;base64,/i.test(rawAudio)
      ? rawAudio.replace(/^data:audio\/[a-z0-9.+-]+;base64,/i, '')
      : rawAudio;
    if (!cleanBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64)) {
      return { valid: false, error: 'INVALID_WORD_OR_AUDIO' };
    }
    const byteLength = Math.floor((cleanBase64.replace(/=+$/, '').length * 3) / 4);
    if (byteLength === 0 || byteLength > 10 * 1024 * 1024) {
      return { valid: false, error: 'AUDIO_PAYLOAD_OUT_OF_RANGE' };
    }
    const ts = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    const audioClipId = (typeof p.audioClipId === 'string' && p.audioClipId.trim())
      ? p.audioClipId.trim()
      : 'clip_ab_' + ts + '_' + Math.abs(hashCode(entry.word + '_' + cleanBase64.slice(0, 64))).toString(16).slice(0, 8);
    const tags = Array.isArray(entry.tags) && entry.tags.length > 0
      ? Array.from(new Set(entry.tags.map((t) => String(t == null ? '' : t).trim()).filter(Boolean)))
      : ['听力裸句', 'AB复读'];
    return {
      valid: true,
      audioClipId: audioClipId,
      cleanBase64: cleanBase64,
      audioMimeType: String(p.audioMimeType || 'audio/wav'),
      byteLength: byteLength,
      normalizedEntry: {
        word: String(entry.word).trim(),
        reading: String(entry.reading == null ? '' : entry.reading).trim(),
        meaning: String(entry.meaning == null ? '' : entry.meaning).trim(),
        JLPT: String(entry.JLPT || entry.jlpt || 'N/A').trim(),
        contextSentence: String(entry.contextSentence || entry.sentence || entry.word).trim(),
        sourceTitle: String(entry.sourceTitle || 'Media Player AB Loop').trim(),
        sourceType: String(entry.sourceType || 'ab-loop-sentence').trim(),
        tags: tags,
        audioClipId: audioClipId,
        hasNativeAudio: true,
        audioDurationMs: Math.max(0, Number(p.durationMs) || 0),
        addedAt: Number(entry.addedAt) || ts,
        updatedAt: ts,
      },
    };
  }
  // groupWordsByShardKey：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function groupWordsByShardKey(words, shardKeyResolver, maxWords) {
    const cap = Math.max(1, Math.min(200, Number(maxWords) > 0 ? Math.floor(Number(maxWords)) : 100));
    const seen = new Set();
    const clean = [];
    const list = Array.isArray(words) ? words : [];
    for (const raw of list) {
      const w = String(raw == null ? '' : raw).trim();
      if (!w || seen.has(w)) continue;
      seen.add(w);
      clean.push(w);
    }
    const truncatedCount = Math.max(0, clean.length - cap);
    const uniqueWords = clean.slice(0, cap);
    const groups = {};
    for (const w of uniqueWords) {
      const key = typeof shardKeyResolver === 'function' ? String(shardKeyResolver(w)) : defaultShardKeyOf(w);
      if (!Object.prototype.hasOwnProperty.call(groups, key)) groups[key] = [];
      groups[key].push(w);
    }
    return { uniqueWords: uniqueWords, groups: groups, truncatedCount: truncatedCount, groupCount: Object.keys(groups).length };
  }
  // ===================== Round21 SW 内嵌副本收拢：增量同步纯函数家族（1.6.4~1.6.6 权威实现在 export.js） =====================
  // syncTouchOf：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function syncTouchOf(x) {
    return (Number.isFinite(Number(x && x.updatedAt)) && Number(x.updatedAt)) ||
      (Number.isFinite(Number(x && x.createdAt)) && Number(x.createdAt)) || 0;
  }
  // buildSyncDeltaPayload：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function buildSyncDeltaPayload(vocabList, tombstones, options) {
    options = options || {};
    const since = Math.max(0, Number(options.since) || 0);
    const src = Array.isArray(vocabList) ? vocabList : [];
    const items = [];
    for (const x of src) {
      if (!x || !x.word || x.deletedAt != null) continue;
      if (since !== 0 && syncTouchOf(x) <= since) continue;
      try { items.push(JSON.parse(JSON.stringify(x))); } catch (_) { items.push(x); }
    }
    const tombs = [];
    for (const t of Array.isArray(tombstones) ? tombstones : []) {
      if (!t || !t.word) continue;
      const d = Number(t.deletedAt);
      if (Number.isFinite(d) && d > since) tombs.push({ word: String(t.word).trim().slice(0, 120), deletedAt: d });
    }
    const payload = {
      schemaVersion: '1.6.4',
      exportedAt: Date.now(),
      since: since,
      items: items,
      tombstones: tombs,
    };
    if (options.includeAudio && options.audioClips && typeof options.audioClips === 'object') {
      const wanted = new Set();
      for (const x of items) if (x && x.audioClipId) wanted.add(x.audioClipId);
      const audioClips = {};
      for (const k of Object.keys(options.audioClips)) {
        const v = options.audioClips[k];
        if (wanted.has(k) && v && typeof v.dataUrl === 'string') {
          audioClips[k] = { dataUrl: v.dataUrl, meta: v.meta || null };
        }
      }
      payload.audioClips = audioClips;
    }
    return payload;
  }
  // syncUnionTags：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function syncUnionTags(a, b) {
    const out = [];
    const src = [].concat(Array.isArray(a) ? a : [], Array.isArray(b) ? b : []);
    for (const t of src) {
      const s = String(t == null ? '' : t).trim();
      if (s && out.indexOf(s) < 0 && out.length < 10) out.push(s);
    }
    return out;
  }
  // syncRichnessOf：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function syncRichnessOf(x) {
    let n = 0;
    const fields = ['meaning', 'kana', 'reading', 'sentence', 'sentenceTrans', 'note', 'jlpt', 'pos'];
    for (const k of fields) if (x && x[k]) n++;
    if (x && Array.isArray(x.senses)) n += Math.min(x.senses.length, 4);
    if (x && Array.isArray(x.tags)) n += Math.min(x.tags.length, 5);
    return n;
  }
  // mergeVocabFieldLevel：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function mergeVocabFieldLevel(localItem, remoteItem) {
    const lOk = localItem && typeof localItem === 'object' && !Array.isArray(localItem);
    const rOk = remoteItem && typeof remoteItem === 'object' && !Array.isArray(remoteItem);
    if (!lOk && !rOk) return { mergedItem: null, fieldMerged: false, mergedFields: [] };
    if (!lOk) return { mergedItem: remoteItem, fieldMerged: false, mergedFields: [] };
    if (!rOk) return { mergedItem: localItem, fieldMerged: false, mergedFields: [] };
    const localTime = Number(localItem.updatedAt || localItem.addedAt || 0) || 0;
    const remoteTime = Number(remoteItem.updatedAt || remoteItem.addedAt || 0) || 0;
    const primary = remoteTime >= localTime ? remoteItem : localItem;
    const secondary = primary === remoteItem ? localItem : remoteItem;
    const mergedItem = Object.assign({}, secondary, primary);
    const mergedFields = [];
    if (Array.isArray(primary.tags) && Array.isArray(secondary.tags)) {
      const union = [];
      const src = [].concat(primary.tags, secondary.tags);
      for (const t of src) {
        const s = String(t == null ? '' : t).trim();
        if (s && union.indexOf(s) < 0) union.push(s);
      }
      mergedItem.tags = union;
      if (union.length > primary.tags.length) mergedFields.push('tags');
    }
    const pNotes = String(primary.notes || '').trim();
    const sNotes = String(secondary.notes || '').trim();
    if (pNotes && sNotes && pNotes !== sNotes && !pNotes.includes(sNotes)) {
      mergedItem.notes = sNotes.includes(pNotes) ? sNotes : pNotes + '\n---\n' + sNotes;
      mergedFields.push('notes');
    } else if (!pNotes && sNotes) {
      mergedItem.notes = sNotes; // primary.notes 可能为 ''（显式覆盖 spread 结果），显式回填较旧笔记
      mergedFields.push('notes');
    }
    if (!primary.audioClipId && secondary.audioClipId) {
      mergedItem.audioClipId = secondary.audioClipId;
      mergedFields.push('audioClipId');
    }
    // 1.6.8 Round18（契约2.1(4)）：跟读字段跨端保高合并（与 export.js 权威实现逐字段同逻辑）
    const lBest = Math.max(Number(localItem.bestShadowingScore) || Number(localItem.shadowingScore) || 0, 0);
    const rBest = Math.max(Number(remoteItem.bestShadowingScore) || Number(remoteItem.shadowingScore) || 0, 0);
    if (lBest > 0 || rBest > 0) {
      const bestScore = Math.max(lBest, rBest);
      const bestSrc = rBest > lBest ? remoteItem : localItem;
      mergedItem.bestShadowingScore = bestScore;
      const srcGrade = String((bestSrc && bestSrc.bestShadowingGrade) || (bestSrc && bestSrc.shadowingGrade) || '').trim().toUpperCase();
      mergedItem.bestShadowingGrade = ['S', 'A', 'B', 'C'].indexOf(srcGrade) >= 0 ? srcGrade : 'C';
      mergedFields.push('bestShadowingScore');
    }
    const lAtt = Math.max(Number(localItem.shadowingAttempts) || 0, 0);
    const rAtt = Math.max(Number(remoteItem.shadowingAttempts) || 0, 0);
    if (lAtt > 0 || rAtt > 0) {
      mergedItem.shadowingAttempts = Math.max(lAtt, rAtt);
      mergedFields.push('shadowingAttempts');
    }
    const lTs = Math.max(Number(localItem.shadowingTimestamp) || 0, 0);
    const rTs = Math.max(Number(remoteItem.shadowingTimestamp) || 0, 0);
    if (lTs > 0 || rTs > 0) {
      const recent = rTs > lTs ? remoteItem : localItem;
      mergedItem.shadowingTimestamp = Math.max(lTs, rTs);
      if (recent && recent.shadowingScore != null) mergedItem.shadowingScore = Math.max(Number(recent.shadowingScore) || 0, 0);
      const recGrade = String((recent && recent.shadowingGrade) || '').trim().toUpperCase();
      if (['S', 'A', 'B', 'C'].indexOf(recGrade) >= 0) mergedItem.shadowingGrade = recGrade;
      mergedFields.push('shadowingScore');
    }
    return { mergedItem: mergedItem, fieldMerged: mergedFields.length > 0, mergedFields: mergedFields };
  }
  // mergeVocabDelta：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function mergeVocabDelta(localItems, localTombstones, remotePayload, strategy, options) {
    const strat = SYNC_STRATEGIES.indexOf(strategy) >= 0 ? strategy : 'lww';
    const locals = (Array.isArray(localItems) ? localItems : []).filter(function (x) { return x && x.word; });
    const rp = remotePayload && typeof remotePayload === 'object' ? remotePayload : {};
    const remoteTombs = [];
    const remoteItems = [];
    for (const x of Array.isArray(rp.items) ? rp.items : []) {
      if (!x || !x.word) continue;
      if (x.deletedAt != null) remoteTombs.push({ word: String(x.word).trim().slice(0, 120), deletedAt: Number(x.deletedAt) || 0 });
      else remoteItems.push(x);
    }
    for (const t of Array.isArray(rp.tombstones) ? rp.tombstones : []) {
      if (t && t.word) remoteTombs.push({ word: String(t.word).trim().slice(0, 120), deletedAt: Number(t.deletedAt) || 0 });
    }
    const remoteTsMax = new Map();
    for (const t of remoteTombs) {
      remoteTsMax.set(t.word, Math.max(remoteTsMax.get(t.word) || 0, t.deletedAt));
    }
    const localTsMax = new Map();
    for (const t of Array.isArray(localTombstones) ? localTombstones : []) {
      if (t && t.word) {
        const k = String(t.word).trim().slice(0, 120);
        localTsMax.set(k, Math.max(localTsMax.get(k) || 0, Number(t.deletedAt) || 0));
      }
    }
    const keyOf = function (w) { return String(w).trim().slice(0, 120); };

    const localMap = new Map(); // key -> 规范本地条目（首个）
    for (const x of locals) { const k = keyOf(x.word); if (!localMap.has(k)) localMap.set(k, x); }

    const addedItems = []; // updatedAt 降序（前插队首用）
    const updatedItems = [];
    const dirtyWords = [];
    const deletedIds = [];
    let updated = 0;
    let deleted = 0;
    let keptLocal = 0;
    // 1.6.6：字段级智能合并统计（fieldMergedCount 全量计数，明细最多保留前 50 条）
    const fieldMergeEnabled = !(options && typeof options === 'object' && options.enableFieldMerge === false);
    let fieldMergedCount = 0;
    const fieldMergeDetails = [];
    const replaced = new Map(); // key -> true（该 key 已被远端替换）

    // 远端按 updatedAt 降序处理：重复词首条（最新）为准，新增前插保持「最新在前」
    const sorted = remoteItems.slice().sort(function (a, b) { return syncTouchOf(b) - syncTouchOf(a); });
    for (const r of sorted) {
      const k = keyOf(r.word);
      if (replaced.has(k)) continue;
      const l = localMap.get(k);
      const rt = syncTouchOf(r);
      if (!l) {
        const lt = Math.max(localTsMax.get(k) || 0, remoteTsMax.get(k) || 0);
        if (lt > 0 && lt >= rt) continue; // 存在墓碑且不早于远端条目 → 保持删除（防复活；无墓碑时 0 恒放行）
        let copy;
        try { copy = JSON.parse(JSON.stringify(r)); } catch (_) { copy = r; }
        // 防御：远端条目缺 id（手编同步包）→ 派生确定性 id，保证分桶落盘与 LWW 身份稳定
        if (!copy.id) copy.id = 'jw_sync_' + k + '_' + rt;
        replaced.set(k, true);
        localMap.set(k, copy);
        addedItems.push(copy);
        dirtyWords.push(k);
        continue;
      }
      const lu = syncTouchOf(l);
      let takeRemote = false;
      let tie = false;
      if (strat === 'remote-first') takeRemote = true;
      else if (strat === 'local-first') takeRemote = false;
      else if (rt > lu) takeRemote = true;
      else if (rt < lu) takeRemote = false;
      else tie = true;
      if (tie && strat === 'lww') {
        const lr = Math.max(Number(l.reviews) || 0, Number(l.reps) || 0);
        const rr = Math.max(Number(r.reviews) || 0, Number(r.reps) || 0);
        if (rr > lr) takeRemote = true;
        else if (rr < lr) takeRemote = false;
        else takeRemote = syncRichnessOf(r) > syncRichnessOf(l);
      }
      // 1.6.6：lww 严格胜负（非同戳平局）→ 字段级三方合并。仅当跨端字段真正互补
      //（mergedFields 非空）时才计 updated 并落盘；否则维持 v1.6.5 行级行为（takeRemote/keptLocal）。
      const canFieldMerge = !tie && strat === 'lww' && fieldMergeEnabled;
      const fm = canFieldMerge ? mergeVocabFieldLevel(l, r) : null;
      if (fm && fm.fieldMerged) {
        fieldMergedCount++;
        if (fieldMergeDetails.length < 50) {
          fieldMergeDetails.push({ word: k, mergedFields: fm.mergedFields.slice(), updatedAt: Math.max(lu, rt) });
        }
        let copy;
        try { copy = JSON.parse(JSON.stringify(fm.mergedItem)); } catch (_) { copy = fm.mergedItem; }
        if (!copy.id && l.id) copy.id = l.id; // 防御：合并产物缺 id 时沿用本地 id（同一词身份）
        replaced.set(k, true);
        localMap.set(k, copy);
        updatedItems.push(copy);
        dirtyWords.push(k);
        updated++;
      } else if (takeRemote) {
        let copy;
        try { copy = JSON.parse(JSON.stringify(r)); } catch (_) { copy = r; }
        copy.tags = syncUnionTags(l.tags, r.tags); // 并集去重（本地标签在前）
        if (!copy.id && l.id) copy.id = l.id; // 防御：远端缺 id 时沿用本地 id（同一词身份）
        replaced.set(k, true);
        localMap.set(k, copy);
        updatedItems.push(copy);
        dirtyWords.push(k);
        updated++;
      } else if (tie) {
        const mergedTags = syncUnionTags(l.tags, r.tags);
        const cur = Array.isArray(l.tags) ? l.tags : [];
        if (mergedTags.length > cur.length) {
          let copy;
          try { copy = JSON.parse(JSON.stringify(l)); } catch (_) { copy = l; }
          copy.tags = mergedTags;
          replaced.set(k, true);
          localMap.set(k, copy);
          updatedItems.push(copy);
          dirtyWords.push(k);
        }
        keptLocal++;
      } else {
        keptLocal++;
      }
    }

    // 远端墓碑删除本地条目（比较合并后该词的最终 updatedAt；local-first 下墓碑需严格更新）
    for (const entry of remoteTsMax) {
      const k = entry[0];
      const d = entry[1];
      const cur = localMap.get(k);
      if (!cur) continue;
      const tu = syncTouchOf(cur);
      const win = strat === 'local-first' ? d > tu : d >= tu;
      if (!win) continue;
      if (cur.id) deletedIds.push(cur.id);
      deleted++;
      localMap.set(k, null); // 标记移除（含同词非规范重复项一并出清）
    }

    // 组装合并视图：新增（desc）在队首 + 本地存活条目（被替换者换新引用）
    const mergedItems = addedItems.slice();
    for (const x of locals) {
      const k = keyOf(x.word);
      const cur = localMap.get(k);
      if (cur === null) continue; // 已被墓碑删除
      mergedItems.push(cur === x ? x : cur); // 非规范重复项原样保留
    }

    // 合并墓碑：本地 ∪ 远端按词取最大 deletedAt；复活压制（存活条目晚于墓碑 → 丢弃墓碑）；上限 500
    const tombMax = new Map();
    for (const e of localTsMax) tombMax.set(e[0], e[1]);
    for (const e of remoteTsMax) tombMax.set(e[0], Math.max(tombMax.get(e[0]) || 0, e[1]));
    const tombList = [];
    for (const e of tombMax) {
      const alive = localMap.get(e[0]);
      if (alive && syncTouchOf(alive) > e[1]) continue;
      tombList.push({ word: e[0], deletedAt: e[1] });
    }
    const mergedTombstones = tombList
      .sort(function (a, b) { return b.deletedAt - a.deletedAt; })
      .slice(0, VTOMB_MAX);

    // vCommit seq 顺序：新增按 updatedAt 升序在前（最后处理者 seq 最大 → 恢复时居队首）+ 更新在后
    const dirtyItems = addedItems.slice().reverse().concat(updatedItems);
    return {
      mergedItems: mergedItems,
      mergedTombstones: mergedTombstones,
      addedItems: addedItems,
      updatedItems: updatedItems,
      dirtyItems: dirtyItems,
      dirtyWords: dirtyWords,
      deletedIds: deletedIds,
      stats: {
        added: addedItems.length,
        updated: updated,
        deleted: deleted,
        keptLocal: keptLocal,
        total: mergedItems.length,
      },
      // 1.6.6：字段级智能合并审计（count 全量、details 截前 50 条）
      fieldMergedCount: fieldMergedCount,
      fieldMergeDetails: fieldMergeDetails,
    };
  }
  // computeOrphanAudioClipIds：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function computeOrphanAudioClipIds(audioMetaList, vocabItems) {
    const metas = Array.isArray(audioMetaList) ? audioMetaList : [];
    const vocabs = Array.isArray(vocabItems) ? vocabItems : [];
    const activeSet = new Set();
    for (const v of vocabs) {
      const id = v && v.audioClipId;
      if (typeof id === 'string' && id) activeSet.add(id);
    }
    const orphanClipIds = [];
    const activeClipIds = [];
    const seen = new Set();
    let freedBytes = 0;
    for (const m of metas) {
      const id = m && m.clipId;
      if (typeof id !== 'string' || !id || seen.has(id)) continue;
      seen.add(id);
      if (activeSet.has(id)) activeClipIds.push(id);
      else {
        orphanClipIds.push(id);
        const size = Number(m && m.sizeBytes);
        freedBytes += Number.isFinite(size) && size > 0 ? size : 0;
      }
    }
    return { orphanClipIds, activeClipIds, freedBytes };
  }
  // appendSyncAuditLog：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function appendSyncAuditLog(rawResult, existingLogs, maxEntries) {
    const r = rawResult && typeof rawResult === 'object' && !Array.isArray(rawResult) ? rawResult : {};
    const ts = Number(r.timestamp);
    const n = function (v) { const x = Number(v); return Number.isFinite(x) ? x : 0; };
    const cap = Math.max(1, Number(maxEntries) || 20);
    const entry = {
      id: r.id || ('sync_' + (ts || Date.now()) + '_' + Math.random().toString(36).slice(2, 6)),
      timestamp: ts || Date.now(),
      trigger: SYNC_TRIGGERS.indexOf(r.trigger) >= 0 ? r.trigger : 'manual',
      ok: Boolean(r.ok),
      added: n(r.added),
      updated: n(r.updated),
      skipped: n(r.skipped),
      conflictsResolved: n(r.conflictsResolved),
      // 1.6.6 Round16（契约3）：字段级智能合并审计（明细最多保留 10 条，完整明细由调用方自行落盘）
      fieldMergedCount: n(r.fieldMergedCount),
      fieldMergeDetails: Array.isArray(r.fieldMergeDetails) ? r.fieldMergeDetails.slice(0, 10) : [],
      remoteSeq: n(r.remoteSeq),
      durationMs: n(r.durationMs),
      // 1.6.7 Round17（契约1）：回滚链路审计字段（非回滚调用缺省 snapshotId=null / rolledBack=false）
      snapshotId: r.snapshotId || null,
      rolledBack: Boolean(r.rolledBack),
      restoredCount: n(r.restoredCount),
      error: r.ok ? null : String(r.error || 'UNKNOWN_SYNC_ERROR'),
    };
    const logs = [entry].concat(Array.isArray(existingLogs) ? existingLogs : []).slice(0, cap);
    return { entry, logs };
  }
  // ===================== Round21 SW 内嵌副本收拢：同步前快照与环形队列家族（1.6.7~1.6.9 权威实现在 export.js） =====================
  // snapNormalizeVocabRow：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function snapNormalizeVocabRow(row) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return { entry: null, wrapper: null };
    if (row.it && typeof row.it === 'object' && !Array.isArray(row.it) && (row.it.word || row.it.id)) {
      return { entry: row.it, wrapper: row };
    }
    return { entry: row, wrapper: null };
  }
  // snapDeepClone：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function snapDeepClone(x) {
    try { return JSON.parse(JSON.stringify(x)); } catch (_) { return x; }
  }
  // createSyncPreMergeSnapshot：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function createSyncPreMergeSnapshot(vocabMapOrBuckets, meta) {
    const m = meta && typeof meta === 'object' && !Array.isArray(meta) ? meta : {};
    const snapBuckets = {};
    for (let i = 0; i < VOCAB_BUCKET_COUNT; i++) snapBuckets[vocabBucketKeyOfIndex(i)] = [];
    const flatWords = {};
    const seenWords = new Set();
    const src = vocabMapOrBuckets;
    const pushEntry = function (entry, wrapper, bucketKey) {
      if (!entry || typeof entry !== 'object') return;
      const key = String(entry.word == null ? '' : entry.word).trim().slice(0, 120);
      if (!key) return;
      const bucketVal = wrapper ? snapDeepClone(wrapper) : snapDeepClone(entry);
      if (bucketKey && Object.prototype.hasOwnProperty.call(snapBuckets, bucketKey)) {
        snapBuckets[bucketKey].push(bucketVal);
      } else {
        snapBuckets[vocabBucketKeyOfIndex(vocabBucketIndexOf(key))].push(bucketVal);
      }
      if (!seenWords.has(key)) {
        seenWords.add(key);
        flatWords[key] = snapDeepClone(entry);
      }
    };
    if (Array.isArray(src)) {
      for (const row of src) {
        const nx = snapNormalizeVocabRow(row);
        if (nx.entry) pushEntry(nx.entry, nx.wrapper, null);
      }
    } else if (src && typeof src === 'object') {
      const isBucketShaped = Object.keys(src).some(function (k) { return /^jpVocab_b[0-9a-f]$/.test(k); });
      if (src instanceof Map) {
        for (const [k, v] of src.entries()) {
          const nx = snapNormalizeVocabRow(v);
          if (nx.entry) pushEntry(nx.entry, nx.wrapper, null);
          else if (k && !seenWords.has(String(k))) {
            seenWords.add(String(k));
            flatWords[String(k)] = null;
          }
        }
      } else if (isBucketShaped) {
        for (const [k, arr] of Object.entries(src)) {
          if (!Object.prototype.hasOwnProperty.call(snapBuckets, k)) continue;
          for (const row of Array.isArray(arr) ? arr : []) {
            const nx = snapNormalizeVocabRow(row);
            if (nx.entry) pushEntry(nx.entry, nx.wrapper, k);
          }
        }
      } else {
        for (const v of Object.values(src)) {
          const nx = snapNormalizeVocabRow(v);
          if (nx.entry) pushEntry(nx.entry, nx.wrapper, null);
        }
      }
    }
    const ts = Number(m.timestamp);
    const createdAt = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
    return {
      version: '1.6.8',
      snapshotId: 'snap_' + createdAt + '_' + Math.random().toString(36).slice(2, 8),
      createdAt: createdAt,
      trigger: ['manual', 'scheduled', 'alarm', 'startup', 'rollback'].indexOf(m.trigger) >= 0 ? m.trigger : 'manual',
      totalWords: seenWords.size,
      buckets: snapBuckets,
      flatWords: flatWords,
      fieldMergeDetails: Array.isArray(m.fieldMergeDetails) ? snapDeepClone(m.fieldMergeDetails) : [],
    };
  }
  // validateSyncSnapshotRollback：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function validateSyncSnapshotRollback(snapshot) {
    if (snapshot == null || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
      return { valid: false, reason: 'NO_SNAPSHOT', wordCount: 0, createdAt: 0 };
    }
    const createdAt = Number(snapshot.createdAt);
    if (!Number.isFinite(createdAt) || createdAt <= 0) {
      return { valid: false, reason: 'CORRUPTED_SNAPSHOT', wordCount: 0, createdAt: 0 };
    }
    const hasBuckets = !!(snapshot.buckets && typeof snapshot.buckets === 'object' && !Array.isArray(snapshot.buckets));
    const hasFlat = !!(snapshot.flatWords && typeof snapshot.flatWords === 'object' && !Array.isArray(snapshot.flatWords));
    if (!hasBuckets && !hasFlat) {
      return { valid: false, reason: 'CORRUPTED_SNAPSHOT', wordCount: 0, createdAt: 0 };
    }
    let wordCount = 0;
    if (hasFlat) {
      wordCount = Object.keys(snapshot.flatWords).filter(Boolean).length;
    } else if (hasBuckets) {
      const seen = new Set();
      for (const arr of Object.values(snapshot.buckets)) {
        for (const row of Array.isArray(arr) ? arr : []) {
          const nx = snapNormalizeVocabRow(row);
          const w = nx.entry && nx.entry.word != null ? String(nx.entry.word).trim() : '';
          if (w && !seen.has(w)) { seen.add(w); wordCount++; }
        }
      }
    }
    return { valid: true, reason: 'OK', wordCount: wordCount, createdAt: createdAt };
  }
  // buildMergeInspectionDiff：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function buildMergeInspectionDiff(fieldMergeDetails, preSnapshot, currentVocabMap) {
    const details = Array.isArray(fieldMergeDetails) ? fieldMergeDetails : [];
    const curMap = currentVocabMap instanceof Map
      ? currentVocabMap
      : (currentVocabMap && typeof currentVocabMap === 'object' && !Array.isArray(currentVocabMap) ? currentVocabMap : {});
    const flat = preSnapshot && typeof preSnapshot === 'object' && preSnapshot.flatWords && typeof preSnapshot.flatWords === 'object'
      ? preSnapshot.flatWords
      : {};
    const curOf = function (word) { return curMap instanceof Map ? curMap.get(word) : curMap[word]; };
    const tagsOf = function (x) {
      return x && Array.isArray(x.tags) ? x.tags.map(function (t) { return String(t == null ? '' : t); }).filter(Boolean) : [];
    };
    const strOf = function (x) { return String(x == null ? '' : x); };
    const out = [];
    for (const d of details) {
      if (!d || typeof d !== 'object' || !d.word) continue;
      const word = String(d.word).trim().slice(0, 120);
      if (!word) continue;
      const richLocal = d.localBefore && typeof d.localBefore === 'object' ? d.localBefore : null;
      const richRemote = d.remoteEntry && typeof d.remoteEntry === 'object' ? d.remoteEntry : null;
      const richMerged = d.mergedEntry && typeof d.mergedEntry === 'object' ? d.mergedEntry : null;
      const before = richLocal || flat[word] || null;
      const after = richMerged || curOf(word) || null;
      const tagsBefore = tagsOf(before);
      const tagsRemote = tagsOf(richRemote);
      const tagsAfter = tagsOf(after);
      const tagsAdded = tagsAfter.filter(function (t) { return tagsBefore.indexOf(t) < 0; });
      const updatedAt = Number(d.updatedAt) || Number(after && after.updatedAt) || Number(before && before.updatedAt) || 0;
      // 1.6.8 Round18（契约2.1(4)）：bestShadowingScore 变化记入字段变更明细（与 export.js 权威实现同逻辑）
      const bestOf = function (x) {
        const b = Number(x && (x.bestShadowingScore != null ? x.bestShadowingScore : x.shadowingScore));
        return Number.isFinite(b) && b > 0 ? b : null;
      };
      out.push({
        word: word,
        reading: strOf((after && (after.kana || after.reading)) || (before && (before.kana || before.reading)) || ''),
        mergedFields: Array.isArray(d.mergedFields) ? d.mergedFields.map(function (f) { return String(f); }).filter(Boolean) : [],
        tagsBefore: tagsBefore,
        tagsRemote: tagsRemote,
        tagsAfter: tagsAfter,
        tagsAdded: tagsAdded,
        notesBefore: strOf(before && before.notes),
        notesRemote: strOf(richRemote && richRemote.notes),
        notesAfter: strOf(after && after.notes),
        audioClipBefore: (before && before.audioClipId) || null,
        audioClipAfter: (after && after.audioClipId) || null,
        bestShadowingBefore: bestOf(before),
        bestShadowingAfter: bestOf(after),
        updatedAt: updatedAt,
      });
    }
    return out;
  }
  // snapEstimateByteSize：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function estimateSnapshotByteSize(snapshotObj) {
    let json = '';
    try { json = JSON.stringify(snapshotObj || {}); } catch (_) { json = '{}'; }
    try {
      if (typeof TextEncoder === 'function') return new TextEncoder().encode(json).length;
    } catch (_) {}
    try {
      if (typeof Buffer === 'function' && Buffer.byteLength) return Math.max(0, Buffer.byteLength(json, 'utf8'));
    } catch (_) {}
    let n = 0;
    for (const ch of json) n += ch.codePointAt(0) > 0x7f ? 3 : 1;
    return Math.max(0, n);
  }
  // appendSnapshotToHistory：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function appendSnapshotToHistory(historyState, newSnapshot, maxSnapshots) {
    const hs = historyState && typeof historyState === 'object' && !Array.isArray(historyState) ? historyState : {};
    const limitRaw = Number(maxSnapshots) || Number(hs.maxSnapshots) || SYNC_SNAPSHOT_MAX_DEFAULT;
    const limit = Math.max(1, Math.min(10, Math.round(limitRaw) || SYNC_SNAPSHOT_MAX_DEFAULT));
    const src = newSnapshot && typeof newSnapshot === 'object' && !Array.isArray(newSnapshot) ? newSnapshot : {};
    const createdAt = Number(src.createdAt) > 0 ? Number(src.createdAt) : Date.now();
    // 词条计数：buckets 16 桶行数（兼容 { s, it } 包装）；无 buckets 回退 flatWords 键数 / totalWords
    let vocabCount = 0;
    const buckets = src.buckets && typeof src.buckets === 'object' && !Array.isArray(src.buckets) ? src.buckets : null;
    if (buckets) {
      for (const arr of Object.values(buckets)) {
        for (const row of Array.isArray(arr) ? arr : []) {
          const nx = snapNormalizeVocabRow(row);
          if (nx.entry && (nx.entry.word != null || nx.entry.id)) vocabCount++;
        }
      }
    } else if (src.flatWords && typeof src.flatWords === 'object') {
      vocabCount = Object.keys(src.flatWords).filter(Boolean).length;
    } else {
      vocabCount = Math.max(Number(src.totalWords) || 0, 0);
    }
    // 入参已带显式 vocabCount（无 buckets/flatWords 的手工向量）且自算为 0 → 沿用显式值
    if (!(vocabCount > 0) && Number(src.vocabCount) > 0) vocabCount = Math.max(Math.round(Number(src.vocabCount)), 0);
    const reason = ['pre-webdav-merge', 'manual-backup'].indexOf(src.reason) >= 0 ? src.reason : 'pre-webdav-merge';
    const entry = Object.assign({}, src, {
      snapshotId: src.snapshotId || ('snap_' + createdAt + '_' + Math.random().toString(36).slice(2, 6)),
      createdAt: createdAt,
      version: src.version || '1.6.8',
      reason: reason,
      vocabCount: vocabCount,
      byteSize: Math.max(0, Number(src.byteSize) > 0 ? Number(src.byteSize) : snapEstimateByteSize(src.buckets || src)),
    });
    const prev = Array.isArray(hs.snapshots) ? hs.snapshots : [];
    const seen = new Set([entry.snapshotId]);
    const rest = [];
    for (const s of prev) {
      if (!s || typeof s !== 'object' || Array.isArray(s)) continue;
      const id = s.snapshotId;
      if (id && seen.has(id)) continue;
      if (id) seen.add(id);
      rest.push(s);
    }
    const snapshots = [entry].concat(rest)
      .sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); })
      .slice(0, limit);
    let totalBytes = 0;
    for (const s of snapshots) totalBytes += Math.max(0, Number(s.byteSize) || 0);
    return { maxSnapshots: limit, totalBytes: totalBytes, snapshots: snapshots };
  }
  // pruneSnapshotHistory：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function pruneSnapshotHistory(historyState, options) {
    const hs = historyState && typeof historyState === 'object' && !Array.isArray(historyState) ? historyState : {};
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    let snapshots = (Array.isArray(hs.snapshots) ? hs.snapshots : []).slice();
    const before = snapshots.length;
    const deleteId = opts.deleteSnapshotId != null ? String(opts.deleteSnapshotId) : null;
    if (deleteId) snapshots = snapshots.filter(function (s) { return !s || String(s.snapshotId) !== deleteId; });
    if (opts.keepLatestOnly === true) snapshots = snapshots.slice(0, 1);
    const maxRaw = Number(opts.maxSnapshots);
    let limit = Math.max(1, Math.min(10, Math.round(Number(hs.maxSnapshots) || SYNC_SNAPSHOT_MAX_DEFAULT) || SYNC_SNAPSHOT_MAX_DEFAULT));
    if (Number.isFinite(maxRaw) && maxRaw > 0) {
      limit = Math.max(1, Math.min(10, Math.round(maxRaw)));
      snapshots = snapshots.slice(0, limit);
    }
    let totalBytes = 0;
    for (const s of snapshots) totalBytes += Math.max(0, Number(s && s.byteSize) || 0);
    return {
      history: { maxSnapshots: limit, totalBytes: totalBytes, snapshots: snapshots },
      removedCount: Math.max(0, before - snapshots.length),
    };
  }
  // validateCustomGrammarChunk：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function validateCustomGrammarChunk(rawChunk) {
    const errors = [];
    const raw = rawChunk && typeof rawChunk === 'object' && !Array.isArray(rawChunk) ? rawChunk : {};
    const pattern = String(raw.pattern == null ? '' : raw.pattern).trim();
    if (pattern.length < 2 || pattern.length > 40) errors.push('pattern 长度须为 2~40 字符（当前 ' + pattern.length + '）');
    const meaning = String(raw.meaning == null ? '' : raw.meaning).trim();
    if (!meaning) errors.push('meaning 不能为空');
    if (errors.length) return { valid: false, normalized: null, errors: errors };
    const svSeen = new Set();
    const svList = Array.isArray(raw.surfaceVariants)
      ? raw.surfaceVariants
        .map(function (v) { return String(v == null ? '' : v).trim(); })
        .filter(function (v) {
          if (!v || svSeen.has(v)) return false;
          svSeen.add(v);
          return true;
        })
      : [];
    const surfaceVariants = svList.length ? svList : [pattern];
    const jlpt = ['N1', 'N2', 'N3', 'N4', 'N5', 'CUSTOM'].indexOf(String(raw.jlpt || '').trim().toUpperCase()) >= 0
      ? String(raw.jlpt).trim().toUpperCase()
      : 'CUSTOM';
    const derivedId = 'custom_' + encodeURIComponent(pattern).replace(/%/g, '').slice(0, 24).toLowerCase();
    const normalized = {
      id: String(raw.id || '').trim() || derivedId,
      pattern: pattern,
      surfaceVariants: surfaceVariants,
      jlpt: jlpt,
      meaning: meaning,
      pos: String(raw.pos == null ? '' : raw.pos).trim() || '連語・文型',
      example: String(raw.example == null ? '' : raw.example).trim(),
      enabled: raw.enabled !== false,
      createdAt: Number(raw.createdAt) > 0 ? Number(raw.createdAt) : Date.now(),
    };
    return { valid: true, normalized: normalized, errors: [] };
  }
  // buildSyncSnapshotRecord：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function buildSyncSnapshotRecord(vocabMap, reason, nowMs) {
    const ts = Number.isFinite(Number(nowMs)) && Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    const snap = createSyncPreMergeSnapshot(vocabMap, { timestamp: ts });
    const r = String(reason == null ? '' : reason).trim().slice(0, 40);
    snap.reason = r || 'pre-webdav-merge';
    snap.recordedAt = ts;
    return snap;
  }
  // resolveRollbackTargetSnapshot：与 export.js 同名权威 ESM 实现跑同一组向量对拍防漂移
  function resolveRollbackTargetSnapshot(historyList, legacySnapshot, targetSnapshotId) {
    const hist = Array.isArray(historyList) ? historyList : [];
    const wantId = targetSnapshotId != null ? String(targetSnapshotId).trim() : '';
    if (wantId) {
      for (let i = 0; i < hist.length; i++) {
        const s = hist[i];
        if (s && typeof s === 'object' && !Array.isArray(s) && String(s.snapshotId) === wantId) {
          return { snapshot: s, source: 'history', index: i };
        }
      }
      return { snapshot: null, source: null, index: -1 };
    }
    if (legacySnapshot && typeof legacySnapshot === 'object' && !Array.isArray(legacySnapshot)) {
      return { snapshot: legacySnapshot, source: 'legacy', index: -1 };
    }
    return { snapshot: null, source: null, index: -1 };
  }

  // ==============================================================================
  // Round25（v1.7.5 · §4.1 Track A）：SW 消息路由解析注册表 + UPDATE_VOCAB 白名单补丁规整
  //   （SW 结构化瘦身下沉：service-worker.js 仅保留 Chrome Runtime I/O 胶水与状态读写调用；
  //    本节为唯一运行实现，src/lib/export.js 同向量镜像对拍防漂移。）
  // ==============================================================================

  // —— SW 同构副本内核（与 service-worker.js 对应函数逐字同构；对拍向量防漂移）——
  // GRAM_SCAN 扫描限额（与 SW GRAM_SCAN_MAX_PARAS/GRAM_SCAN_TEXT_MAX 同值镜像）
  const GRAM_SCAN_MAX_PARAS_CORE = 60;
  const GRAM_SCAN_TEXT_MAX_CORE = 1200;
  // 片假名判定与折算（与 SW KATA_RE/kataToHira 同构）
  const KATA_RE_CORE = /[\u30A0-\u30FF]/;
  const JP_CHAR_RE_CORE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u3005\u3006\u30FC\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
  function kataToHiraCore(s) {
    return String(s || '').replace(/[\u30A1-\u30F6]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    });
  }
  // 标签归一（与 SW normalizeTags 同构：数组或「空格/逗号分隔」字符串 → trim/24 字符/去重/≤10 个）
  function normalizeTagsCore(raw) {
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
  // URL 安全化（与 SW safeHttpUrl 同构：仅 https/http 可解析 → href，否则空串）
  function safeHttpUrlCore(u) {
    try {
      const parsed = new URL(String(u || ''));
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch (_) {}
    return '';
  }
  // 视频时间戳合法域（与 SW validVocabT 同构：0-86400 秒，域外/非数值 → null）
  function validVocabTCore(t) {
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 && n <= 86400 ? Math.round(n) : null;
  }
  // audioMeta 轻量消毒（与 SW sanitizeAudioMeta 同构：只保留冻结协议四字段）
  function sanitizeAudioMetaCore(m) {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
    const out = {};
    if (Number.isFinite(Number(m.durationMs))) out.durationMs = Math.max(0, Math.round(Number(m.durationMs)));
    if (m.mime != null) out.mime = String(m.mime).slice(0, 80);
    if (m.sourceType != null) out.sourceType = String(m.sourceType).slice(0, 16);
    if (Number.isFinite(Number(m.videoTime))) out.videoTime = Number(m.videoTime);
    return out;
  }
  // LLM Base URL 校验（与 SW isValidLlmBaseUrl 同构：https 全放行；http 仅本机回环；空串放行）
  function isValidLlmBaseUrlCore(url) {
    const u = String(url || '').trim();
    if (!u) return true;
    try {
      const parsed = new URL(u);
      if (parsed.protocol === 'https:') return true;
      if (parsed.protocol === 'http:') {
        const h = parsed.hostname;
        return h === '127.0.0.1' || h === 'localhost' || h === '::1';
      }
      return false;
    } catch (_) {
      return false;
    }
  }
  // 英文释义词边界截断（与 SW truncEnWords 同构：整词累积不超 n 字符）
  function truncEnWordsCore(s, n) {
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

  // —— §4.1 Track A 冻结契约 1：sanitizeVocabPatchPayload(patch, options) ——
  // UPDATE_VOCAB 白名单补丁规整唯一权威实现（SW applyVocabPatch 为消费方；export.js 同向量镜像）。
  // 未知字段一律忽略（防整包注入）；reading 映射既有 kana 字段；videoTime 映射既有 item.t
  //（合法域 0-86400 秒；null 产出 fields.t = null 由消费方删除既有值）；state 映射毕业/打回语义；
  // fsrs 子字段白名单自 { s, d } 安全扩充至 { s, d, dueAt, lastReviewAt, reviews, lapses }
  //（Round25 §4.1(2) 闭环 OBS-24-2：气泡 1~4 快速评分与侧栏复习卡落库状态完全同构）。
  // 数值边界：s ∈ (0, 3650] 钳制 [0.3, 3650]；d ∈ (0, 10] 钳制 [1, 10]；dueAt/lastReviewAt 为
  // 有限非负毫秒时间戳（上限 4102444800000 = 2100-01-01 防荒谬值）；reviews/lapses 为有限非负
  // 整数（≥0，上限 1e9 防溢出）。
  // 返回 { ok:true, fields, keys }：fields 为「目标字段名 → 规整值」（仅白名单在场字段；键名沿用
  // 词条生产字段）；keys 为被应用字段名数组（原 changed 布尔的展开口径，keys.length > 0 ⇔ 有字段
  // 被应用）；patch 非对象返回 { ok:false, reason:'INVALID_PATCH' }。fsrs 子字段全非法时不产出
  // fields.fsrs（与原 applyVocabPatch changed 语义一致）。零副作用（不读写输入）。
  function sanitizeVocabPatchPayload(patch, options) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { ok: false, reason: 'INVALID_PATCH' };
    const fields = {};
    const keys = [];
    const put = function (key, val) { fields[key] = val; keys.push(key); };
    if (patch.meaning !== undefined && typeof patch.meaning === 'string') put('meaning', patch.meaning.slice(0, 1000));
    if (patch.reading !== undefined && typeof patch.reading === 'string') put('kana', patch.reading.slice(0, 120));
    if (patch.kana !== undefined && typeof patch.kana === 'string') put('kana', patch.kana.slice(0, 120));
    if (patch.jlpt !== undefined && patch.jlpt != null) {
      const j = String(patch.jlpt).toUpperCase();
      if (/^N[1-5]$/.test(j)) put('jlpt', j);
    }
    if (patch.tags !== undefined) put('tags', normalizeTagsCore(patch.tags));
    if (patch.sentence !== undefined && typeof patch.sentence === 'string') put('sentence', patch.sentence.slice(0, 1500));
    if (patch.sentenceTrans !== undefined && typeof patch.sentenceTrans === 'string') put('sentenceTrans', patch.sentenceTrans.slice(0, 1000));
    if (patch.note !== undefined && typeof patch.note === 'string') put('note', patch.note.slice(0, 1000));
    if (patch.url !== undefined && typeof patch.url === 'string') put('url', safeHttpUrlCore(patch.url));
    if (patch.videoTime !== undefined) {
      if (patch.videoTime === null) put('t', null); // null → 消费方删除既有 item.t
      else {
        const t = validVocabTCore(patch.videoTime);
        if (t != null) put('t', t);
      }
    }
    if (patch.audioClipId !== undefined) {
      if (patch.audioClipId === null) put('audioClipId', null);
      else if (typeof patch.audioClipId === 'string' && /^[\w-]{1,80}$/.test(patch.audioClipId)) put('audioClipId', patch.audioClipId);
    }
    if (patch.audioMeta !== undefined) put('audioMeta', sanitizeAudioMetaCore(patch.audioMeta));
    if (patch.state !== undefined && patch.state != null) {
      const st = String(patch.state);
      if (st === 'mastered' || st === 'active' || st === 'learning' || st === 'review' || st === 'resume' || st === 'new') put('state', st);
    }
    if (patch.fsrs !== undefined && patch.fsrs && typeof patch.fsrs === 'object' && !Array.isArray(patch.fsrs)) {
      const fs = {};
      const s = Number(patch.fsrs.s);
      const d = Number(patch.fsrs.d);
      if (Number.isFinite(s) && s > 0) fs.s = Math.min(Math.max(s, 0.3), 3650);
      if (Number.isFinite(d) && d > 0) fs.d = Math.min(Math.max(d, 1), 10);
      const stampKeys = ['dueAt', 'lastReviewAt'];
      for (let si = 0; si < stampKeys.length; si++) {
        const sv = Number(patch.fsrs[stampKeys[si]]);
        if (Number.isFinite(sv) && sv >= 0 && sv <= 4102444800000) fs[stampKeys[si]] = Math.round(sv);
      }
      const countKeys = ['reviews', 'lapses'];
      for (let ci = 0; ci < countKeys.length; ci++) {
        const cv = Number(patch.fsrs[countKeys[ci]]);
        if (Number.isFinite(cv) && cv >= 0 && cv <= 1000000000) fs[countKeys[ci]] = Math.floor(cv);
      }
      if (Object.keys(fs).length) put('fsrs', fs);
    }
    return { ok: true, fields: fields, keys: keys };
  }

  // —— §4.1 Track A 冻结契约 2：resolveSwRouterAction(msg, senderProfile, options) ——
  // SW 消息路由解析唯一权威实现（SW handle 顶部消费方；export.js 同向量镜像）。只读解析、零副作用、
  // 不做任何 I/O。职责三件事：
  //   ① 别名归一：SAVE_WORD → ADD_VOCAB（1.6.3 冻结别名）；
  //   ② 守卫分级：'extensionPage'（仅扩展页可调，与原 isOurExtensionPage 分支逐一同构）/ 'open'
  //     （有意开放的跨上下文读写入口与只读端点）；senderProfile.extensionPage 由 SW 预计算注入
  //     （isOurExtensionPage 依赖 chrome.runtime.id，留在 SW 胶水层）；
  //   ③ 参数规整：带校验动作的入参归一与错误文案（与原分支逐字同构；错误文案为冻结契约面）。
  // 返回 { ok:true, action, args }（无规整需求动作 args = null，SW 用原始 msg）或 { ok:false, error }。
  // 未知 type 错误文案 'unknown type ' + (msg && msg.type) 与原 default 分支逐字一致。
  // 校验顺序敏感面审计结论：全部下沉校验在原分支中均位于「守卫之后、任何 I/O 之前」，下沉后可观测
  // 行为（错误文案与触发顺序）逐字不变；CONTEXT_SENSE/SET_VOCAB_STATE 等含状态依赖校验的分支不下沉。

  // —— 路由动作注册表（守卫分级；动作全集与原 handle switch 分支一一对应）——
  const GUARD_EXT_PAGE = 'extensionPage';
  const GUARD_OPEN = 'open';
  const SW_ROUTE_TABLE = {
    // 开放端点（只读 / 有意开放的跨上下文写入口，与原分支守卫口径逐一同构）
    GET_SETTINGS: GUARD_OPEN,
    LOOKUP: GUARD_OPEN,
    GRAMMAR_SCAN: GUARD_OPEN,
    GET_HISTORY: GUARD_OPEN,
    TRIM_WORD: GUARD_OPEN,
    KANJI_LOOKUP: GUARD_OPEN,
    SEGMENT_SENTENCE: GUARD_OPEN,
    FORWARD_LOOKUP: GUARD_OPEN,
    REVERSE_LOOKUP: GUARD_OPEN,
    TRANSLATE_SENTENCE: GUARD_OPEN,
    CONTEXT_SENSE: GUARD_OPEN,
    ENRICH_WORD: GUARD_OPEN,
    ADD_VOCAB: GUARD_OPEN, // 含 SAVE_WORD 别名（气泡收藏，有意不做扩展页校验）
    ADD_VOCAB_WITH_AUDIO: GUARD_OPEN,
    BATCH_LOOKUP_WORDS: GUARD_OPEN,
    VERIFY_SW_DECOUPLING_STATE: GUARD_OPEN,
    BATCH_SAVE_WORDS: GUARD_OPEN,
    GET_SW_PERF_METRICS: GUARD_OPEN,
    GET_FSRS_SCHEDULER_METRICS: GUARD_OPEN,
    FIND_WORD: GUARD_OPEN,
    GET_VOCAB: GUARD_OPEN,
    LIST_VOCAB_TAGS: GUARD_OPEN,
    UPDATE_VOCAB: GUARD_OPEN,
    SAVE_AUDIO_CLIP: GUARD_OPEN,
    GET_AUDIO_CLIP: GUARD_OPEN,
    GET_SYNC_STATUS_LOG: GUARD_OPEN,
    GET_SYNC_MERGE_SNAPSHOT: GUARD_OPEN,
    LIST_SYNC_SNAPSHOTS: GUARD_OPEN,
    GET_CUSTOM_GRAMMAR_CHUNKS: GUARD_OPEN,
    CAPTURE_TAB_AUDIO_OFFSCREEN: GUARD_OPEN,
    GET_DECKS: GUARD_OPEN,
    GET_TODAY_COUNT: GUARD_OPEN,
    GET_USER_SITES: GUARD_OPEN,
    OPEN_SIDEPANEL: GUARD_OPEN,
    // 扩展页专属端点（写数据 / 破坏性操作，与原 isOurExtensionPage 守卫分支逐一同构）
    SAVE_SETTINGS: GUARD_EXT_PAGE,
    CLEAR_HISTORY: GUARD_EXT_PAGE,
    IMPORT_WORDS: GUARD_EXT_PAGE,
    SET_VOCAB_TAGS: GUARD_EXT_PAGE,
    RATE_VOCAB: GUARD_EXT_PAGE,
    SET_VOCAB_STATE: GUARD_EXT_PAGE,
    DELETE_VOCAB: GUARD_EXT_PAGE,
    DELETE_AUDIO_CLIP: GUARD_EXT_PAGE,
    SYNC_EXPORT_DELTA: GUARD_EXT_PAGE,
    SYNC_MERGE_DELTA: GUARD_EXT_PAGE,
    WEBDAV_SYNC_NOW: GUARD_EXT_PAGE,
    CONFIGURE_SYNC_SCHEDULE: GUARD_EXT_PAGE,
    ROLLBACK_LAST_SYNC_MERGE: GUARD_EXT_PAGE,
    PRUNE_SYNC_SNAPSHOTS: GUARD_EXT_PAGE,
    SAVE_CUSTOM_GRAMMAR_CHUNKS: GUARD_EXT_PAGE,
    RECORD_SHADOWING_RESULT: GUARD_EXT_PAGE,
    LIST_AUDIO_CLIPS: GUARD_EXT_PAGE,
    GC_ORPHAN_AUDIO_CLIPS: GUARD_EXT_PAGE,
    WORD_KNOWN: GUARD_EXT_PAGE,
    WORD_UNKNOWN: GUARD_EXT_PAGE,
    REVIEW_GRADE: GUARD_EXT_PAGE,
    WORD_MASTER: GUARD_EXT_PAGE,
    WORD_RESUME: GUARD_EXT_PAGE,
    PRACTICE_GEN: GUARD_EXT_PAGE,
    GET_DAILY_STATS: GUARD_EXT_PAGE,
    CARD_DETAIL: GUARD_EXT_PAGE,
    GET_PERSONAL_CANDIDATES: GUARD_EXT_PAGE,
    DELETE_WORD: GUARD_EXT_PAGE,
    CLEAR_VOCAB: GUARD_EXT_PAGE,
    CLEAR_PERSONAL: GUARD_EXT_PAGE,
    REGISTER_SITE: GUARD_EXT_PAGE,
    UNREGISTER_SITE: GUARD_EXT_PAGE,
    TEST_LLM: GUARD_EXT_PAGE,
    // Round26（§3.1 Track A · 同步健壮性深化）：同步状态感知 / 重试 / 冲突决议 / 遥测四端点
    //（读取双端 GUARD_OPEN 与 GET_SYNC_STATUS_LOG 同口径；重试与决议为写路径仅扩展页）
    GET_SYNC_STATUS: GUARD_OPEN,
    GET_SYNC_TELEMETRY: GUARD_OPEN,
    TRIGGER_SYNC_RETRY: GUARD_EXT_PAGE,
    RESOLVE_SYNC_CONFLICT: GUARD_EXT_PAGE,
    CONFIGURE_AUTO_SYNC_ALARM: GUARD_EXT_PAGE,
    // Round30（v1.8.0）：四态注音 / 气泡标熟词 / 新闻精讲 / 跨域视频截图兜底 / 双引擎直播 ASR 与台词本 / Anki 富制卡
    FURIGANA_ANNOTATE_BATCH: GUARD_OPEN,
    BUBBLE_MARK_KNOWN: GUARD_OPEN,
    NEWS_AI_EXPLAIN: GUARD_OPEN,
    CAPTURE_VIDEO_FRAME_FALLBACK: GUARD_OPEN,
    LIVE_ASR_START: GUARD_EXT_PAGE,
    LIVE_ASR_STOP: GUARD_EXT_PAGE,
    LIVE_ASR_STATUS: GUARD_OPEN,
    LIVE_ASR_STATUS_UPDATE: GUARD_OPEN,
    LIVE_RING_SLICE_WAV: GUARD_OPEN,
    LIVE_CUE_INGEST: GUARD_OPEN,
    ANKI_PUSH_MINING_CARD: GUARD_OPEN,
    // v1.9.0：批量翻译 / 免费神经 TTS / 复习真撤销 / VOD 台词本同步
    BATCH_TRANSLATE_SENTENCES: GUARD_OPEN,
    SPEAK_TTS: GUARD_OPEN,
    STOP_TTS: GUARD_OPEN,
    VOD_TRANSCRIPT_LOAD: GUARD_OPEN,
    REVIEW_UNDO: GUARD_EXT_PAGE,
  };
  // 1.6.3 冻结别名：SAVE_WORD 与 ADD_VOCAB 同入口
  const SW_ROUTE_ALIASES = { SAVE_WORD: 'ADD_VOCAB' };

  // —— 参数规整构建器（错误文案与原分支逐字同构；返回 { args } 或 { error }）——
  const SW_ROUTE_ARGS = {
    SAVE_SETTINGS: function (msg) {
      const patch = msg.patch || {};
      if (patch.llmBaseUrl != null && !isValidLlmBaseUrlCore(patch.llmBaseUrl)) {
        return { error: 'LLM Base URL 须为 https，或本机 http://127.0.0.1' };
      }
      return { args: { patch: patch } };
    },
    GRAMMAR_SCAN: function (msg) {
      const texts = Array.isArray(msg.texts) ? msg.texts : [];
      if (!texts.length) return { error: 'texts 为空' };
      if (texts.length > GRAM_SCAN_MAX_PARAS_CORE) return { error: 'texts 超过 ' + GRAM_SCAN_MAX_PARAS_CORE + ' 段上限' };
      return { args: { texts: texts } };
    },
    CONTEXT_SENSE: function (msg) {
      // 仅透传（LLM 启用判定与参数不足校验依赖 SW settings，留在胶水层保序）
      return { args: { word: msg.word, sentence: msg.sentence, senses: Array.isArray(msg.senses) ? msg.senses : [] } };
    },
    IMPORT_WORDS: function (msg) {
      const rows = Array.isArray(msg.list) ? msg.list : [];
      if (!rows.length) return { error: '没有可导入的条目' };
      return { args: { list: rows } };
    },
    SET_VOCAB_TAGS: function (msg) {
      return { args: { key: normalizeVocabWordCore(msg.word), reading: String(msg.reading || '').trim(), tags: msg.tags } };
    },
    UPDATE_VOCAB: function (msg) {
      const patch = msg ? msg.patch : null;
      if (!msg || msg.word == null || !patch || typeof patch !== 'object' || Array.isArray(patch)) {
        return { error: 'INVALID_PATCH' };
      }
      return { args: { word: msg.word, patch: patch } };
    },
    RATE_VOCAB: function (msg) {
      return { args: { id: msg.id, key: msg.word != null ? normalizeVocabWordCore(msg.word) : '', grade: msg.grade || 'good' } };
    },
    SET_VOCAB_STATE: function (msg) {
      // state 合法性校验留在 SW 状态分支（原语义：先定位词条再判 INVALID_STATE）
      return { args: { id: msg.id, key: msg.word != null ? normalizeVocabWordCore(msg.word) : '', state: msg.state } };
    },
    DELETE_VOCAB: function (msg) {
      return { args: { id: msg.id ? String(msg.id) : null, key: msg.word != null ? normalizeVocabWordCore(msg.word) : '' } };
    },
    SYNC_EXPORT_DELTA: function (msg) {
      return { args: { since: Math.max(0, Number(msg.since) || 0), includeAudio: msg.includeAudio === true } };
    },
    SYNC_MERGE_DELTA: function (msg) {
      const payload = msg.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !Array.isArray(payload.items)) {
        return { error: 'INVALID_PAYLOAD' };
      }
      const strategy = SYNC_STRATEGIES.indexOf(msg.strategy) >= 0 ? msg.strategy : 'lww';
      return { args: { payload: payload, strategy: strategy } };
    },
    CARD_DETAIL: function (msg) {
      const w = normalizeVocabWordCore(msg.word);
      if (!w || w.length > 40) return { error: '参数不足' };
      return { args: { word: w, kana: msg.kana } };
    },
    GET_PERSONAL_CANDIDATES: function (msg) {
      return { args: { offset: Math.max(0, Number(msg.offset) || 0), limit: Math.min(60, Math.max(1, Number(msg.limit) || 30)) } };
    },
    REGISTER_SITE: function (msg) {
      const origin = String(msg.origin || '');
      const pattern = String(msg.pattern || '');
      if (!/^https?:\/\/[^/]+$/.test(origin) || pattern !== origin + '/*') return { error: 'origin 不合法' };
      return { args: { origin: origin, pattern: pattern } };
    },
    UNREGISTER_SITE: function (msg) {
      return { args: { origin: String(msg.origin || '') } };
    },
    TEST_LLM: function (msg) {
      const baseUrl = String(msg.llmBaseUrl || '').trim().replace(/\/$/, '');
      if (!isValidLlmBaseUrlCore(baseUrl)) return { error: 'Base URL 须为 https，或本机 http://127.0.0.1' };
      return { args: { baseUrl: baseUrl, apiKey: msg.llmApiKey, model: msg.llmModel } };
    },
    // Round26（§3.1 Track A）：TRIGGER_SYNC_RETRY 参数规整（force 严格 === true）/ RESOLVE_SYNC_CONFLICT
    // 决议参数规整（conflictId|word 至少一项；resolution 白名单校验；remoteRecord 仅收对象形态）
    TRIGGER_SYNC_RETRY: function (msg) {
      return { args: { force: Boolean(msg && (msg.force === true || msg.force === 1 || msg.force === 'true')) } };
    },
    RESOLVE_SYNC_CONFLICT: function (msg) {
      if (!msg || (msg.word == null && msg.conflictId == null)) return { error: '参数不足' };
      if (msg.resolution != null && SYNC_RESOLUTION_MODES.indexOf(msg.resolution) < 0) return { error: 'INVALID_RESOLUTION' };
      return {
        args: {
          conflictId: msg.conflictId != null ? String(msg.conflictId) : null,
          word: msg.word != null ? normalizeVocabWordCore(msg.word) : null,
          resolution: SYNC_RESOLUTION_MODES.indexOf(msg.resolution) >= 0 ? msg.resolution : 'smart-merge',
          remoteRecord: (msg.remoteRecord && typeof msg.remoteRecord === 'object' && !Array.isArray(msg.remoteRecord)) ? msg.remoteRecord : null,
        },
      };
    },
    // Round30（v1.8.0）：新端点参数规整与安全校验
    FURIGANA_ANNOTATE_BATCH: function (msg) {
      const texts = Array.isArray(msg && msg.texts) ? msg.texts : [];
      if (!texts.length) return { error: 'texts 为空' };
      if (texts.length > 80) return { error: 'texts 超过 80 段上限' };
      return {
        args: {
          texts: texts,
          levelFilter: msg.levelFilter != null ? String(msg.levelFilter).trim() : null,
          includePitch: msg.includePitch != null ? Boolean(msg.includePitch) : null,
        },
      };
    },
    BUBBLE_MARK_KNOWN: function (msg) {
      const w = normalizeVocabWordCore(msg && msg.word);
      if (!w || w.length < 1 || w.length > 40 || !JP_CHAR_RE_CORE.test(w)) return { error: 'INVALID_WORD' };
      return { args: { word: w, known: msg && msg.known != null ? Boolean(msg.known) : true } };
    },
    NEWS_AI_EXPLAIN: function (msg) {
      const sentence = String((msg && (msg.sentence || msg.text)) || '').trim().slice(0, 1200);
      if (!sentence) return { error: 'sentence 为空' };
      return {
        args: {
          sentence: sentence,
          word: normalizeVocabWordCore(msg && msg.word),
          title: String((msg && msg.title) || '').trim().slice(0, 200),
        },
      };
    },
    CAPTURE_VIDEO_FRAME_FALLBACK: function (msg) {
      const hasRect = msg && msg.rect != null;
      const r = hasRect && typeof msg.rect === 'object' && !Array.isArray(msg.rect) ? msg.rect : null;
      if (hasRect && (!r || !(Number(r.width) > 0) || !(Number(r.height) > 0))) return { error: 'INVALID_RECT' };
      return {
        args: {
          tabId: msg && msg.tabId != null && Number.isFinite(Number(msg.tabId)) ? Math.floor(Number(msg.tabId)) : null,
          rect: r ? {
            x: Number(r.left != null ? r.left : r.x) || 0,
            y: Number(r.top != null ? r.top : r.y) || 0,
            width: Math.max(1, Math.round(Number(r.width))),
            height: Math.max(1, Math.round(Number(r.height))),
          } : null,
          dpr: Math.max(0.5, Math.min(4, Number(msg && msg.dpr) || 1)),
          maxWidth: Math.max(160, Math.min(1280, Math.round(Number(msg && msg.maxWidth) || 640))),
        },
      };
    },
    LIVE_ASR_START: function (msg) {
      return {
        args: {
          tabId: msg && msg.tabId != null && Number.isFinite(Number(msg.tabId)) ? Math.floor(Number(msg.tabId)) : null,
          engine: msg && msg.engine != null ? String(msg.engine).trim() : null,
          asrBaseUrl: msg && msg.asrBaseUrl != null ? String(msg.asrBaseUrl).trim() : null,
        },
      };
    },
    LIVE_ASR_STOP: function (msg) {
      return { args: { tabId: msg && msg.tabId != null && Number.isFinite(Number(msg.tabId)) ? Math.floor(Number(msg.tabId)) : null } };
    },
    LIVE_ASR_STATUS: function (msg) {
      return { args: { tabId: msg && msg.tabId != null && Number.isFinite(Number(msg.tabId)) ? Math.floor(Number(msg.tabId)) : null } };
    },
    LIVE_ASR_STATUS_UPDATE: function (msg) {
      return {
        args: {
          tabId: msg && msg.tabId != null && Number.isFinite(Number(msg.tabId)) ? Math.floor(Number(msg.tabId)) : null,
          activeEngine: msg && msg.activeEngine != null ? String(msg.activeEngine).trim() : null,
          fallbackToVisibleHost: Boolean(msg && msg.fallbackToVisibleHost),
          error: msg && msg.error != null ? String(msg.error) : '',
        },
      };
    },
    LIVE_RING_SLICE_WAV: function (msg) {
      return {
        args: {
          tabId: msg && msg.tabId != null && Number.isFinite(Number(msg.tabId)) ? Math.floor(Number(msg.tabId)) : null,
          sampleStart: msg && msg.sampleStart != null && Number.isFinite(Number(msg.sampleStart)) ? Math.max(0, Math.floor(Number(msg.sampleStart))) : null,
          sampleEnd: msg && msg.sampleEnd != null && Number.isFinite(Number(msg.sampleEnd)) ? Math.max(0, Math.floor(Number(msg.sampleEnd))) : null,
          durationMs: Math.max(300, Math.min(30000, Math.round(Number(msg && msg.durationMs) || 4000))),
        },
      };
    },
    LIVE_CUE_INGEST: function (msg) {
      const cue = msg && msg.cue && typeof msg.cue === 'object' && !Array.isArray(msg.cue) ? msg.cue : null;
      if (!cue || !String(cue.text || '').trim()) return { error: 'INVALID_CUE' };
      return { args: { cue: cue, translate: Boolean(msg && msg.translate) } };
    },
    ANKI_PUSH_MINING_CARD: function (msg) {
      const card = msg && msg.card && typeof msg.card === 'object' && !Array.isArray(msg.card) ? msg.card : (msg && (msg.word || msg.expression || msg.sentence) ? msg : null);
      if (!card || (!String(card.word || card.expression || card.surface || '').trim() && !String(card.sentence || card.sentenceHtml || card.sentencePlain || '').trim())) return { error: 'INVALID_CARD' };
      return {
        args: {
          card: card,
          deckName: msg && msg.deckName ? String(msg.deckName).trim() : null,
          modelName: msg && msg.modelName ? String(msg.modelName).trim() : null,
          fieldMap: msg && msg.fieldMap && typeof msg.fieldMap === 'object' && !Array.isArray(msg.fieldMap) ? msg.fieldMap : null,
          alsoSaveVocab: Boolean(msg && msg.alsoSaveVocab),
        },
      };
    },
    BATCH_TRANSLATE_SENTENCES: function (msg) {
      const texts = Array.isArray(msg && msg.texts) ? msg.texts : [];
      if (!texts.length) return { error: 'texts 为空' };
      return { args: { texts: texts.slice(0, 60) } };
    },
    SPEAK_TTS: function (msg) {
      const text = String((msg && msg.text) || '').trim();
      if (!text) return { error: 'text 为空' };
      return {
        args: {
          text: text.slice(0, 1200),
          kana: typeof (msg && msg.kana) === 'string' ? msg.kana.trim().slice(0, 200) : '',
          rate: msg && msg.rate != null ? Number(msg.rate) : null,
          slow: Boolean(msg && msg.slow),
          engine: msg && msg.engine != null ? String(msg.engine).trim() : null,
          voiceName: msg && msg.voiceName != null ? String(msg.voiceName).trim() : '',
        },
      };
    },
    STOP_TTS: function () { return { args: {} }; },
    REVIEW_UNDO: function (msg) {
      const id = String((msg && msg.id) || '').trim();
      const prev = msg && msg.prev && typeof msg.prev === 'object' && !Array.isArray(msg.prev) ? msg.prev : null;
      if (!id || !prev) return { error: '参数不足' };
      return { args: { id: id, prev: prev } };
    },
  };

  function resolveSwRouterAction(msg, senderProfile, options) {
    const type = msg && typeof msg === 'object' && !Array.isArray(msg) ? msg.type : undefined;
    const action = SW_ROUTE_ALIASES[type] || (typeof type === 'string' ? type : '');
    const guard = SW_ROUTE_TABLE[action];
    if (!guard) return { ok: false, error: 'unknown type ' + (msg && msg.type) };
    const prof = senderProfile && typeof senderProfile === 'object' && !Array.isArray(senderProfile) ? senderProfile : {};
    if (guard === GUARD_EXT_PAGE && prof.extensionPage !== true) return { ok: false, error: 'forbidden' };
    const builder = SW_ROUTE_ARGS[action];
    if (builder) {
      const built = builder(msg);
      if (built.error != null) return { ok: false, error: built.error };
      return { ok: true, action: action, args: built.args };
    }
    return { ok: true, action: action, args: null };
  }

  // —— §4.1 Track A 配套纯函数：路由统计/查询类下沉实现（SW 薄胶水消费方）——

  // LIST_VOCAB_TAGS 统计：{ name, count } 数组，按词数降序（同数按名稳定升序）。
  function computeVocabTagSummary(list) {
    const src = Array.isArray(list) ? list : [];
    const counts = new Map();
    for (const x of src) {
      const tags = Array.isArray(x && x.tags) ? x.tags : [];
      for (const t of tags) if (t) counts.set(t, (counts.get(t) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(function (e) { return { name: e[0], count: e[1] }; })
      .sort(function (a, b) {
        return b.count - a.count || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      });
  }

  // GET_TODAY_COUNT 统计：今日新增/更新词条数（updatedAt||createdAt ≥ 本地零点）与全库总数。
  // due 计数依赖引擎 isDueItem 状态函数，由 SW 消费方自行补算。
  function computeTodayVocabStats(list, nowMs) {
    const src = Array.isArray(list) ? list : [];
    const d = new Date(Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now());
    d.setHours(0, 0, 0, 0);
    const t0 = d.getTime();
    let count = 0;
    for (const x of src) {
      if (((x && (x.updatedAt || x.createdAt)) || 0) >= t0) count++;
    }
    return { count: count, total: src.length, todayStartMs: t0 };
  }

  // GET_PERSONAL_CANDIDATES 窗口解析：索引按 ts 降序（同 ts 词名码位升序）→ 过滤已收藏/已知
  //（hasOwnProperty 判定与原一致）→ 窗口切片。返回 { words, total }。
  function resolvePersonalCandidateWindow(index, savedKeys, knownMap, offset, limit) {
    const idx = index && typeof index === 'object' && !Array.isArray(index) ? index : {};
    const saved = savedKeys instanceof Set ? savedKeys : new Set();
    const known = knownMap && typeof knownMap === 'object' && !Array.isArray(knownMap) ? knownMap : {};
    const words = Object.keys(idx)
      .filter(function (w) {
        return !saved.has(w) && !Object.prototype.hasOwnProperty.call(known, w);
      })
      .sort(function (a, b) {
        return (idx[b] || 0) - (idx[a] || 0) || (a < b ? -1 : a > b ? 1 : 0);
      });
    const off = Math.max(0, Math.floor(Number(offset) || 0));
    const lim = Math.max(1, Math.floor(Number(limit) || 30));
    return { words: words.slice(off, off + lim), total: words.length };
  }

  // TRIM_WORD 候选解析：取词修剪算法内核（词典命中回调 lookup 注入，truthy 即命中）。
  // 语义与原分支逐字同构：≤24 字符才修剪；剥首尾非字母/数字/ー々〆 → <2 回原串；先查整词；
  // anchor 锚定（字幕点词，含 anchor 的最长词典词，len 到 1）→ 兜底起点 0~3 最长命中
  //（越长越好，开头偏移扣分 0.6/字符）。raw 须由调用方先行 trim。
  function resolveTrimWordCandidate(raw, anchor, lookup) {
    const text = String(raw == null ? '' : raw);
    const hitOf = typeof lookup === 'function' ? lookup : function () { return null; };
    if (!text || text.length > 24) return { word: text };
    const t = text.replace(/^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu, '');
    if (!t || t.length < 2) return { word: text };
    const hit = function (x) { return !!hitOf(x); };
    if (hit(t)) return { word: t, start: text.indexOf(t) };
    const a = Number.isInteger(anchor) ? anchor : -1;
    if (a >= 0 && a < t.length) {
      for (let len = t.length; len >= 1; len--) {
        const stMin = Math.max(0, a - len + 1);
        const stMax = Math.min(a, t.length - len);
        for (let st = stMin; st <= stMax; st++) {
          if (hit(t.substr(st, len))) return { word: t.substr(st, len), start: st };
        }
      }
    }
    let best = null;
    for (let start = 0; start <= Math.min(3, t.length - 2); start++) {
      for (let len = t.length - start; len >= 2; len--) {
        if (hit(t.substr(start, len))) {
          const score = len - start * 0.6; // 越长越好，开头偏移扣分
          if (!best || score > best.score) best = { word: t.substr(start, len), score: score };
          break; // 该起点下最长命中即止
        }
      }
    }
    return { word: best ? best.word : t };
  }

  // FORWARD_LOOKUP 候选收集：q 已折算平假名；sources = [{ dict, src, forwardIndex? }]
  //（常用层传 forwardIndex 走 1.5.3 二分段优化路径，扩展层不传走线性遍历；两种路径命中集与
  // push 序逐位等价）。options.preList 传入既有收集列表则增量追加（常用层→不足再扩展层的
  // 两段式调用与原单次收集完全等价：命中集/去重/统一排序/limit 截断口径一致）。
  // 前缀匹配（含片假名键折算）→ limit 截断 → 频率降序/词长升序/常用层优先。
  function collectForwardLookupCandidates(q, sources, options) {
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const limit = Math.max(1, Math.min(30, Math.floor(Number(opts.limit)) || 30));
    const list = Array.isArray(opts.preList) ? opts.preList : [];
    const seen = opts.__seenSet instanceof Set ? opts.__seenSet : new Set();
    const push = function (key, e, src) {
      if (list.length >= limit || seen.has(e)) return;
      const k = String(key);
      if (!k.startsWith(q) && !(KATA_RE_CORE.test(k) && kataToHiraCore(k).startsWith(q))) return;
      seen.add(e);
      const first = (e.s && e.s[0]) || '';
      list.push({
        word: (e.w && e.w[0]) || String(key),
        kana: (e.k && e.k[0]) || '',
        pos: e.p || '',
        meaning: String(typeof first === 'string' ? first : first.t || '').split(/[；;]/)[0].slice(0, 40),
        src: src,
        frq: e.r || 0, // 频率档（1.4.3 排序权重；词条详情可显示星级）
      });
    };
    const srcs = Array.isArray(sources) ? sources : [];
    for (const s of srcs) {
      if (!s || !s.dict || typeof s.dict.forEach !== 'function') continue;
      const fidx = Array.isArray(s.forwardIndex) && s.forwardIndex.length ? s.forwardIndex : null;
      if (fidx) {
        // 二分段收集（1.5.3 优化路径）：lowerBound 定位归一键 ≥ q 的连续命中段，段内恢复插入序
        let lo = 0;
        let hi = fidx.length;
        while (lo < hi) {
          const mid = (lo + hi) >> 1;
          if (fidx[mid][0] < q) lo = mid + 1;
          else hi = mid;
        }
        const seg = [];
        for (let i = lo; i < fidx.length && fidx[i][0].startsWith(q); i++) seg.push(fidx[i]);
        seg.sort(function (a, b) { return a[2] - b[2]; }); // 段内恢复 Map 插入序
        for (const t of seg) {
          if (list.length >= limit) break; // 与 push 上限同口径，凑满即停
          push(t[1], s.dict.get(t[1]), s.src);
        }
      } else {
        for (const [key, e] of s.dict) push(key, e, s.src); // 索引未建兜底走线性
      }
    }
    if (opts.preList) return list; // 增量模式：排序与截断由最终一次调用统一完成
    list.sort(function (a, b) {
      const d = (b.frq || 0) - (a.frq || 0);
      if (d) return d;
      const d2 = a.word.length - b.word.length;
      if (d2) return d2;
      return a.src === b.src ? 0 : a.src === 'common' ? -1 : 1;
    });
    return list.slice(0, limit);
  }

  // REVERSE_LOOKUP 候选收集骨架：遍历反查词典（常用层在前）→ term 前缀匹配 → 逐词异步解析
  //（resolveEntry 由 SW 注入，内含扩展层分片懒加载）→ 去重 → limit 截断。
  async function collectReverseLookupCandidates(q, dicts, resolveEntry, options) {
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const limit = Math.max(1, Math.min(30, Math.floor(Number(opts.limit)) || 30));
    const list = [];
    const seen = new Set();
    const srcs = Array.isArray(dicts) ? dicts : [];
    for (const dict of srcs) {
      if (!dict || !dict.size || list.length >= limit) continue;
      for (const [term, words] of dict) {
        if (term.startsWith(q)) {
          for (const wd of words) {
            if (list.length >= limit) break;
            if (seen.has(wd)) continue;
            const item = await resolveEntry(wd);
            if (item) {
              seen.add(wd);
              list.push(item);
            }
          }
        }
        if (list.length >= limit) break;
      }
    }
    return list;
  }

  // 词条定位：id 优先精确匹配；无 id（或 id 未命中）用归一词匹配；reading 在场时优先 kana 精确
  // 匹配（首个归一匹配为兜底候选）。返回命中下标（-1 无）。SET_VOCAB_TAGS / RATE_VOCAB /
  // SET_VOCAB_STATE 共用（与原分支查找语义逐字同构）。
  function findVocabItemIndex(list, selector) {
    const src = Array.isArray(list) ? list : [];
    const sel = selector && typeof selector === 'object' && !Array.isArray(selector) ? selector : {};
    if (sel.id) {
      const byId = src.findIndex(function (x) { return x && x.id === sel.id; });
      if (byId >= 0) return byId;
    }
    if (sel.key) {
      let first = -1;
      for (let i = 0; i < src.length; i++) {
        const x = src[i];
        if (!x || normalizeVocabWordCore(x.word) !== sel.key) continue;
        if (!sel.reading) return i;
        if (first < 0) first = i;
        if (String(x.kana || '') === sel.reading) return i;
      }
      return first;
    }
    return -1;
  }

  // DELETE_VOCAB 目标收集：id 存在按 id 精确（不回退按词，与原 filter 语义一致）；否则按归一词
  // 匹配全部同词条目。
  function filterVocabTargets(list, selector) {
    const src = Array.isArray(list) ? list : [];
    const sel = selector && typeof selector === 'object' && !Array.isArray(selector) ? selector : {};
    if (sel.id) return src.filter(function (x) { return x && x.id === sel.id; });
    if (sel.key) return src.filter(function (x) { return x && normalizeVocabWordCore(x.word) === sel.key; });
    return [];
  }

  // GET_HISTORY 缓冲合并：内存防抖条目较新在前，同词（x.w）覆盖落盘旧条目，上限 max 截断
  //（仅缓冲非空时截断，与原分支一致）。
  function mergeHistoryBuffer(diskList, buffer, max) {
    const disk = Array.isArray(diskList) ? diskList : [];
    const buf = Array.isArray(buffer) ? buffer : [];
    const cap = Math.max(0, Math.floor(Number(max)) || 0);
    if (!buf.length) return disk;
    const memWords = new Set(buf.map(function (x) { return x.w; }));
    const list = buf.concat(disk.filter(function (x) { return !memWords.has(x.w); }));
    if (list.length > cap) list.length = cap;
    return list;
  }

  // 状态设置补丁构造：'mastered' 毕业 / 'active'|'learning'|'review'|'resume'|'new' 打回
  //（review/resume 立即到期 dueAt=now）。返回 patch 对象或 null（非法状态）。
  // SET_VOCAB_STATE 分支与 sanitizeVocabPatchPayload state 字段消费方共用。
  function buildGraduationStatePatch(state, nowMs) {
    const st = String(state == null ? '' : state);
    const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : 0;
    if (st === 'mastered') return { graduated: true, graduatedAt: now, manualGraduated: true };
    if (st === 'active' || st === 'learning' || st === 'review' || st === 'resume' || st === 'new') {
      const p = { graduated: false, manualGraduated: false };
      if (st === 'review' || st === 'resume') p.dueAt = now;
      return p;
    }
    return null;
  }

  // 存储快照 16 桶生词收集：逐桶展开数组词条（非数组桶跳过）。GET_FSRS_SCHEDULER_METRICS 消费。
  function collectVocabBucketsFromSnapshot(snap, bucketKeys) {
    const data = snap && typeof snap === 'object' && !Array.isArray(snap) ? snap : {};
    const keys = Array.isArray(bucketKeys) ? bucketKeys : [];
    const vocab = [];
    for (const k of keys) if (Array.isArray(data[k])) vocab.push(...data[k]);
    return vocab;
  }

  // ENRICH_WORD 载荷装配：音调核 + 词头汉字读音（deps 注入 pitchFor/kanjiInfo，词典由 SW 预载）。
  // 汉字去重上限 3、英文释义词边界截断 12（与原分支逐字同构）。
  function buildEnrichedWordPayload(word, kana, deps) {
    const w = String(word == null ? '' : word);
    const k = String(kana == null ? '' : kana);
    const pitchFor = deps && typeof deps.pitchFor === 'function' ? deps.pitchFor : function () { return ''; };
    const kanjiInfo = deps && typeof deps.kanjiInfo === 'function' ? deps.kanjiInfo : function () { return null; };
    const out = { pitch: pitchFor(w, k, '', '') || '', kanji: [] };
    const seen = new Set();
    for (const ch of w) {
      if (!/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(ch) || seen.has(ch) || seen.size >= 3) continue;
      seen.add(ch);
      const info = kanjiInfo(ch);
      if (info) {
        out.kanji.push({
          ch: ch,
          rd: (info.on.slice(0, 1)[0] || '') + '/' + (info.kun.slice(0, 1)[0] || ''),
          meaning: truncEnWordsCore((info.meaning || '').split('；')[0], 12), // 词边界截断
        });
      }
    }
    return out;
  }

  // ===================== Round26（v1.7.6 · §3.1 Track A）：同步重试状态机 / 指数退避 / 增量冲突合并 =====================
  // SW 仅保留四端点胶水（GET_SYNC_STATUS / TRIGGER_SYNC_RETRY / RESOLVE_SYNC_CONFLICT / GET_SYNC_TELEMETRY）
  // 与 chrome.alarms 退避唤醒转发；状态机、退避调度、冲突合并 100% 下沉本库（OBS-25-2 胶水层原则）。
  // src/lib/export.js 持同逻辑 ESM 镜像（同向量 JSON.stringify 逐位一致对拍防漂移），
  // 生产 classic SW 运行实现为本库（importScripts 必载）。

  // —— Round26 冻结常量（与 export.js 同值镜像）——
  const SYNC_RETRY_STATE_MACHINE_STATES = Object.freeze(['IDLE', 'SYNCING', 'BACKOFF_WAIT', 'CONFLICT_PENDING', 'FAILED_EXHAUSTED']);
  const SYNC_RETRY_MAX_ATTEMPTS = 5; // §3.1：默认最大重试 5 次
  const SYNC_BACKOFF_BASE_MS = 1000; // 指数退避基准间隔（base × 2^attempt）
  const SYNC_BACKOFF_MAX_MS = 300000; // §3.1：退避封顶 300,000ms
  const SYNC_RETRY_STALE_MS = 120000; // SYNCING 占位态陈旧阈值（超时视为僵死周期，TRIGGER_RETRY 放行接管）
  const SYNC_RETRY_EVENT_TYPES = Object.freeze(['ENQUEUE', 'DEQUEUE', 'SYNC_START', 'SYNC_SUCCESS', 'SYNC_FAILURE', 'SYNC_CONFLICT', 'CONFLICT_RESOLVED', 'TRIGGER_RETRY', 'RETRY_DUE', 'RESET']);
  const SYNC_FAILURE_REASON_CODES = Object.freeze(['NETWORK', 'AUTH', 'HTTP_4XX', 'HTTP_5XX', 'TIMEOUT', 'PARSE', 'CONFIG', 'CONFLICT', 'UNKNOWN']);
  const SYNC_RESOLUTION_MODES = Object.freeze(['keep-local', 'take-remote', 'smart-merge']);
  const SYNC_CONFLICT_FIELDS = Object.freeze(['meaning', 'note', 'reading', 'sentence']);
  const FSRS_R26_KEYS = Object.freeze(['s', 'd', 'dueAt', 'lastReviewAt', 'reviews', 'lapses']); // 与 sanitizeVocabPatchPayload fsrs 白名单同序
  const SYNC_CONFLICT_WINDOW_MS = 30000; // 双端并发改写时间窗（窗内判定不可自动调和 → 输出待决冲突项）
  const SYNC_CONFLICTS_MAX = 50; // 待决冲突队列上限（RESOLVE 逐条收敛）
  const SYNC_RETRY_QUEUE_MAX = 100; // 离线待同步队列深度上限

  // —— Round26 内部辅助（与 export.js 镜像逐字一致；JSON 深拷贝失败回退 null，消费方 fail-safe）——
  function syncR26Clone(x) {
    try { return JSON.parse(JSON.stringify(x)); } catch (_) { return null; }
  }
  function cleanR26Tags(raw, maxTags) {
    const arr = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\s,，、]+/) : [];
    const out = [];
    for (const t0 of arr) {
      const t = String(t0 == null ? '' : t0).trim().slice(0, 24);
      if (!t || out.indexOf(t) >= 0) continue;
      out.push(t);
      if (out.length >= maxTags) break;
    }
    return out;
  }
  function unionR26Tags(base, extra, maxTags) {
    const union = cleanR26Tags(base, maxTags);
    for (const t of cleanR26Tags(extra, maxTags)) {
      if (union.indexOf(t) < 0 && union.length < maxTags) union.push(t);
    }
    return union;
  }
  function unionR26Strings(base, extra, maxItems) {
    const collect = function (v) {
      if (Array.isArray(v)) return v.map(function (x) { return String(x == null ? '' : x).slice(0, 500); });
      if (v != null && String(v).trim()) return [String(v).slice(0, 500)];
      return [];
    };
    const out = [];
    for (const s of collect(base).concat(collect(extra))) {
      if (!s || out.indexOf(s) >= 0) continue;
      out.push(s);
      if (out.length >= maxItems) break;
    }
    return out;
  }

  // —— Round26 冻结契约 1：computeSyncBackoffDelayMs(attempt, baseMs, maxMs) ——
  // 指数退避 delay = base × 2^attempt 叠加确定性抖动（djb2('jp-sync-backoff#attempt') 派生，
  // 幅值 ≤ 名义间隔 10%，无随机源全确定），封顶 maxMs。attempt 非法/负 → 0，≥16 按 16
  //（2^16 × base 必然饱和封顶）；baseMs/maxMs 非有限或 ≤ 0 → 默认 1000 / 300000；base > cap 取 cap。
  function computeSyncBackoffDelayMs(attempt, baseMs, maxMs) {
    const a = Math.max(0, Math.min(16, Math.floor(Number(attempt) || 0)));
    const base = Number.isFinite(Number(baseMs)) && Number(baseMs) > 0 ? Number(baseMs) : SYNC_BACKOFF_BASE_MS;
    const cap = Number.isFinite(Number(maxMs)) && Number(maxMs) > 0 ? Number(maxMs) : SYNC_BACKOFF_MAX_MS;
    let nominal = Math.min(base, cap);
    for (let i = 0; i < a && nominal < cap; i++) nominal = Math.min(cap, nominal * 2);
    const jitter = Math.floor((nominal / 10) * ((djb2UnsignedHash('jp-sync-backoff#' + a) % 100) / 100));
    return Math.min(nominal + jitter, cap);
  }

  // —— Round26 冻结契约 2：createSyncRetryState(overrides) / normalizeSyncRetryState(raw) ——
  // 重试状态机初始态工厂与存储态归一：状态白名单外一律回退 'IDLE'；attempt 钳 [0, maxAttempts]；
  // 时间戳/队列深度非负整数化；reasonCode 白名单外回 null；lastError 截 200 字符。
  function normalizeSyncRetryState(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const st = SYNC_RETRY_STATE_MACHINE_STATES.indexOf(src.state) >= 0 ? src.state : 'IDLE';
    const attempt = Math.max(0, Math.min(SYNC_RETRY_MAX_ATTEMPTS, Math.floor(Number(src.attempt) || 0)));
    const nextRetryAt = Math.max(0, Math.floor(Number(src.nextRetryAt) || 0));
    const reasonCode = SYNC_FAILURE_REASON_CODES.indexOf(src.reasonCode) >= 0 ? src.reasonCode : null;
    const queueDepth = Math.max(0, Math.floor(Number(src.queueDepth) || 0));
    const updatedAt = Math.max(0, Math.floor(Number(src.updatedAt) || 0));
    const lastError = src.lastError == null ? null : String(src.lastError).slice(0, 200);
    return { state: st, attempt: attempt, maxAttempts: SYNC_RETRY_MAX_ATTEMPTS, nextRetryAt: nextRetryAt, reasonCode: reasonCode, queueDepth: queueDepth, updatedAt: updatedAt, lastError: lastError };
  }
  function createSyncRetryState(overrides) {
    const ov = overrides && typeof overrides === 'object' && !Array.isArray(overrides) ? overrides : {};
    const merged = normalizeSyncRetryState(Object.assign(normalizeSyncRetryState(null), ov));
    if (!merged.updatedAt) merged.updatedAt = Math.max(0, Math.floor(Number(ov.nowMs) || Date.now()));
    return merged;
  }

  // —— Round26 冻结契约 3：advanceSyncRetryQueue(queue, event) ——
  // 五态流转（IDLE / SYNCING / BACKOFF_WAIT / CONFLICT_PENDING / FAILED_EXHAUSTED）+ 离线队列增减；
  // queue 接受状态对象或条目数组两种形态；记录失败原因码（白名单归一）、下次重试时间戳与队列深度。
  // TRIGGER_RETRY / RETRY_DUE 为门控事件：TRIGGER_RETRY 不改状态仅输出 allowed（force 直通 / BACKOFF_WAIT
  // 到期放行 / SYNCING 占位拒绝（陈旧 > SYNC_RETRY_STALE_MS 或 force 例外）/ FAILED_EXHAUSTED 仅 force），
  // RETRY_DUE 到期则推进 SYNCING。未知事件 ok:false + error 'UNKNOWN_EVENT_TYPE' 全字段回显。
  function advanceSyncRetryQueue(queue, event) {
    const prevState = Array.isArray(queue) ? createSyncRetryState({ queueDepth: queue.length, nowMs: 0 }) : normalizeSyncRetryState(queue);
    const items = Array.isArray(queue) ? queue.slice() : (queue && Array.isArray(queue.queue) ? queue.queue.slice() : []);
    const ev = event && typeof event === 'object' && !Array.isArray(event) ? event : {};
    const type = SYNC_RETRY_EVENT_TYPES.indexOf(ev.type) >= 0 ? ev.type : '';
    const nowMs = Math.max(0, Math.floor(Number(ev.nowMs) || Date.now()));
    const out = {
      ok: true, allowed: false, changed: false,
      state: prevState.state, attempt: prevState.attempt, maxAttempts: prevState.maxAttempts,
      nextRetryAt: prevState.nextRetryAt, reasonCode: prevState.reasonCode,
      queueDepth: prevState.queueDepth, queue: items,
      backoffDelayMs: null, lastError: prevState.lastError, updatedAt: prevState.updatedAt, error: null,
    };
    if (!type) { out.ok = false; out.error = 'UNKNOWN_EVENT_TYPE'; return out; }
    if (type === 'TRIGGER_RETRY' || type === 'RETRY_DUE') {
      const force = ev.force === true;
      if (prevState.state === 'SYNCING') out.allowed = force || (prevState.updatedAt > 0 && nowMs - prevState.updatedAt > SYNC_RETRY_STALE_MS);
      else if (prevState.state === 'FAILED_EXHAUSTED') out.allowed = force;
      else if (prevState.state === 'BACKOFF_WAIT') out.allowed = force || nowMs >= prevState.nextRetryAt;
      else out.allowed = true; // IDLE / CONFLICT_PENDING：可发起（冲突待决不阻断重试，合并流自带冲突检测）
      if (type === 'RETRY_DUE' && out.allowed && prevState.state === 'BACKOFF_WAIT') {
        out.state = 'SYNCING'; out.changed = true; out.updatedAt = nowMs;
      }
      return out;
    }
    if (type === 'ENQUEUE' || type === 'DEQUEUE') {
      if (type === 'ENQUEUE') {
        if (items.length >= SYNC_RETRY_QUEUE_MAX) { out.ok = false; out.error = 'QUEUE_FULL'; return out; }
        const it = ev.item && typeof ev.item === 'object' && !Array.isArray(ev.item) ? ev.item : { word: String(ev.item == null ? '' : ev.item), enqueuedAt: nowMs };
        items.push(it);
        // 新写入解除穷尽封印（本地已有新数据 → 重开有限重试）
        if (prevState.state === 'FAILED_EXHAUSTED') {
          out.state = 'IDLE'; out.attempt = 0; out.reasonCode = null; out.nextRetryAt = 0;
        }
      } else {
        const wantId = ev.itemId != null ? String(ev.itemId) : '';
        const idx = items.findIndex(function (x) { return x && (String(x.itemId) === wantId || String(x.word) === wantId); });
        if (idx < 0) { out.ok = false; out.error = 'ITEM_NOT_FOUND'; return out; }
        items.splice(idx, 1);
      }
      out.queue = items; out.queueDepth = items.length; out.changed = true; out.updatedAt = nowMs;
      return out;
    }
    if (type === 'SYNC_START') {
      out.state = 'SYNCING'; out.changed = true; out.updatedAt = nowMs;
      return out;
    }
    if (type === 'SYNC_SUCCESS') {
      out.state = 'IDLE'; out.attempt = 0; out.nextRetryAt = 0; out.reasonCode = null; out.backoffDelayMs = null; out.lastError = null;
      out.changed = true; out.updatedAt = nowMs;
      return out;
    }
    if (type === 'SYNC_FAILURE') {
      const attempt = Math.min(SYNC_RETRY_MAX_ATTEMPTS, prevState.attempt + 1);
      out.attempt = attempt;
      out.reasonCode = SYNC_FAILURE_REASON_CODES.indexOf(ev.reasonCode) >= 0 ? ev.reasonCode : 'UNKNOWN';
      out.lastError = ev.error == null ? null : String(ev.error).slice(0, 200);
      if (attempt >= SYNC_RETRY_MAX_ATTEMPTS) {
        out.state = 'FAILED_EXHAUSTED'; out.nextRetryAt = 0;
      } else {
        const delay = computeSyncBackoffDelayMs(attempt, Number(ev.baseMs) || SYNC_BACKOFF_BASE_MS, Number(ev.maxMs) || SYNC_BACKOFF_MAX_MS);
        out.state = 'BACKOFF_WAIT'; out.nextRetryAt = nowMs + delay; out.backoffDelayMs = delay;
      }
      out.changed = true; out.updatedAt = nowMs;
      return out;
    }
    if (type === 'SYNC_CONFLICT') {
      out.state = 'CONFLICT_PENDING'; out.reasonCode = 'CONFLICT';
      out.changed = true; out.updatedAt = nowMs;
      return out;
    }
    if (type === 'CONFLICT_RESOLVED') {
      out.state = 'IDLE'; out.reasonCode = null;
      out.changed = true; out.updatedAt = nowMs;
      return out;
    }
    // 剩余白名单事件 type === 'RESET'：全量复位（attempt 清零、退避/原因码/错误清空）
    out.state = 'IDLE'; out.attempt = 0; out.nextRetryAt = 0; out.reasonCode = null; out.backoffDelayMs = null; out.lastError = null;
    out.changed = true; out.updatedAt = nowMs;
    return out;
  }

  // —— Round26 配套：classifySyncFailureReason(error) ——
  // 错误文案 → 失败原因码白名单归一（判定序冻结：TIMEOUT → NETWORK → AUTH → CONFLICT → PARSE →
  // CONFIG → HTTP_5XX → HTTP_4XX；空串/无匹配 → 'UNKNOWN'）。
  function classifySyncFailureReason(error) {
    const s = String(error == null ? '' : error);
    if (!s) return 'UNKNOWN';
    if (/timeout|timed|abort/i.test(s)) return 'TIMEOUT';
    if (/failed to fetch|network|unreachable|offline|enotfound|econn|dns/i.test(s)) return 'NETWORK';
    if (/401|403|auth|credential|password/i.test(s)) return 'AUTH';
    if (/conflict|\b4(?:09|12)\b|etag|precondition/i.test(s)) return 'CONFLICT';
    if (/parse|json|xml|invalid payload/i.test(s)) return 'PARSE';
    if (/config|未配置|url/i.test(s)) return 'CONFIG';
    if (/\b5\d\d\b/.test(s)) return 'HTTP_5XX';
    if (/\b4\d\d\b/.test(s)) return 'HTTP_4XX';
    return 'UNKNOWN';
  }

  // —— Round26 冻结契约 4 + Round27 原位升级：mergeVocabSyncRecords(localRecord, remoteRecord, policy, options) ——
  // 16 桶生词/错题记录增量冲突合并（零突变：输出全新对象，输入只读）：
  //   ① 胜者判定 basis：Round27 HLC 因果序优先（双端携带 hlc 且 enableHlc !== false →
  //      compareHlcTimestamps 定序，basis 'hlc'；并列 0 → 回退既有逻辑）；双端 rev/version 有限且不等 →
  //      数值大者；否则 updatedAt（回退 lastReviewAt / createdAt）较新者；并列 → policy.tieBreak（默认 'local'）。
  //   ② Round27 逐字段版本向量裁决（渐进增强：仅当任一端携带 hlc 或 fieldVector 时启用）：
  //      mergeFieldVersionVectors 识别真正并发写冲突字段 concurrentFields；字段 ∈ concurrentFields 或
  //      （物理时间差 < conflictWindowMs 且该字段版本向量互不支配）→ 结构化待决冲突；字段受一方支配 →
  //      无冲突自动采纳支配方值（消除跨设备时钟偏移伪冲突）；仅单端携带 fieldVector → 该端权威自动采纳。
  //      无 hlc/fieldVector 的旧记录 100% 回退既有 30s 窗口 LWW 路径（返回 12 键结构逐字不变）。
  //   ③ FSRS 六字段块（s/d/dueAt/lastReviewAt/reviews/lapses，兼容嵌套 fsrs 与顶层平铺两种存储形态）：
  //      按 lastReviewAt 较新者整块保留（缺方取在场方；lastReviewAt 并列取 reviews 大者；再并列取胜者方）
  //      → fsrsKept: 'local'|'remote'|null。
  //   ④ tags：双端清洗去重并集（上限 policy.maxTags 默认 12）；sentences：去重并集（上限 maxSentences 默认 10）。
  //   ⑤ lww 策略下标量冲突域判定（见 ②；窗外自动 LWW）。local-first / remote-first 策略不产冲突。
  //   ⑥ Round27 HLC 出站戳：hlc 分支激活时 merged.hlc = advanceHybridLogicalClock(local, remote,
  //      options.nowMs ?? max(updatedAt)).packed（紧凑字符串 'wallTimeMs:counter:nodeId'，counter 4 位补零）。
  //   返回：既有 14 键冻结结构 + hlc 分支激活时追加 hlcDecision / concurrentFields / hasTrueConflict /
  //   fieldVectorMerged 4 个可选扩展键（向后兼容演进模式）；词头双端均非空且归一不等 → ok:false 'WORD_MISMATCH'。
  //   options：{ conflictWindowMs?（优先于 policy.conflictWindowMs，默认 30000）, enableHlc?（默认 true）,
  //   nowMs?, actorNodeId? }。
  function mergeVocabSyncRecords(localRecord, remoteRecord, policy, options) {
    const pol = policy && typeof policy === 'object' && !Array.isArray(policy) ? policy : {};
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const L = localRecord && typeof localRecord === 'object' && !Array.isArray(localRecord) ? localRecord : null;
    const R = remoteRecord && typeof remoteRecord === 'object' && !Array.isArray(remoteRecord) ? remoteRecord : null;
    const failEcho = function (err) {
      return { ok: false, error: err, merged: null, winner: null, basis: null, strategy: null, fsrsKept: null, tagsUnionCount: 0, sentencesUnionCount: 0, conflicts: [], conflictCount: 0, autoResolvedFields: [], updatedAt: 0 };
    };
    if (!L && !R) return failEcho('INVALID_RECORD');
    const strategy = SYNC_STRATEGIES.indexOf(pol.strategy) >= 0 ? pol.strategy : 'lww';
    const tieBreak = pol.tieBreak === 'remote' ? 'remote' : 'local';
    const windowMs = Number.isFinite(Number(opts.conflictWindowMs)) && Number(opts.conflictWindowMs) >= 0
      ? Math.floor(Number(opts.conflictWindowMs))
      : (Number.isFinite(Number(pol.conflictWindowMs)) && Number(pol.conflictWindowMs) >= 0 ? Math.floor(Number(pol.conflictWindowMs)) : SYNC_CONFLICT_WINDOW_MS);
    const l = L || R;
    const r = R || L;
    const wordL = normalizeVocabWordCore(l.word);
    const wordR = normalizeVocabWordCore(r.word);
    if (wordL && wordR && wordL !== wordR) return failEcho('WORD_MISMATCH');
    const word = wordL || wordR;
    // Round27：HLC 渐进增强检测（enableHlc 白名单开关 + 任一端携带 hlc / fieldVector → 激活升级分支）
    const hlcEnabled = opts.enableHlc !== false;
    const lHlcRaw = hlcEnabled ? l.hlc : null;
    const rHlcRaw = hlcEnabled ? r.hlc : null;
    const hlcBranch = !!(lHlcRaw || rHlcRaw || l.fieldVector || r.fieldVector);
    const revOf = function (rec) {
      const n = Number(rec.rev != null ? rec.rev : rec.version);
      return Number.isFinite(n) ? n : null;
    };
    const touchOf = function (rec) {
      return Math.max(Number(rec.updatedAt) || 0, Number(rec.lastReviewAt) || 0, Number(rec.createdAt) || 0);
    };
    const revL = revOf(l); const revR = revOf(r);
    let winner; let basis; let hlcCompare = null;
    if (hlcBranch && lHlcRaw && rHlcRaw) {
      hlcCompare = compareHlcTimestamps(lHlcRaw, rHlcRaw);
      if (hlcCompare !== 0) { winner = hlcCompare > 0 ? 'local' : 'remote'; basis = 'hlc'; }
    }
    if (!winner) {
      if (revL != null && revR != null && revL !== revR) {
        winner = revL > revR ? 'local' : 'remote'; basis = 'rev';
      } else {
        const tl = touchOf(l); const tr = touchOf(r);
        if (tl !== tr) { winner = tl > tr ? 'local' : 'remote'; basis = 'updatedAt'; }
        else { winner = tieBreak; basis = revL != null && revR != null ? 'rev' : 'updatedAt'; }
      }
    }
    const win = winner === 'local' ? l : r;
    const lose = winner === 'local' ? r : l;
    const merged = syncR26Clone(win) || Object.assign({}, win);
    for (const k of Object.keys(lose)) {
      if (merged[k] == null && lose[k] != null) merged[k] = syncR26Clone(lose[k]);
    }
    // ① FSRS 六字段块：视图归一（嵌套 fsrs 优先，顶层平铺回退）→ 较新复习态整块保留
    const fsrsViewOf = function (rec) {
      const nested = rec.fsrs && typeof rec.fsrs === 'object' && !Array.isArray(rec.fsrs) ? rec.fsrs : null;
      const view = {};
      for (const k of FSRS_R26_KEYS) {
        const raw = (nested && nested[k] != null) ? nested[k] : rec[k];
        const n = Number(raw);
        if (raw != null && Number.isFinite(n)) view[k] = n;
      }
      return view;
    };
    const lv6 = fsrsViewOf(l); const rv6 = fsrsViewOf(r);
    let fsrsKept = null;
    if (Object.keys(lv6).length || Object.keys(rv6).length) {
      let pickView; let pickSide;
      if (!Object.keys(rv6).length) { pickView = lv6; pickSide = 'local'; }
      else if (!Object.keys(lv6).length) { pickView = rv6; pickSide = 'remote'; }
      else {
        const llr = lv6.lastReviewAt || 0; const rlr = rv6.lastReviewAt || 0;
        if (llr !== rlr) { pickView = llr > rlr ? lv6 : rv6; pickSide = llr > rlr ? 'local' : 'remote'; }
        else {
          const lrev = lv6.reviews || 0; const rrev = rv6.reviews || 0;
          if (lrev !== rrev) { pickView = lrev > rrev ? lv6 : rv6; pickSide = lrev > rrev ? 'local' : 'remote'; }
          else { pickView = winner === 'local' ? lv6 : rv6; pickSide = winner; }
        }
      }
      for (const k of FSRS_R26_KEYS) {
        if (pickView[k] != null) merged[k] = pickView[k];
        else delete merged[k];
      }
      if ((l.fsrs && typeof l.fsrs === 'object' && !Array.isArray(l.fsrs)) || (r.fsrs && typeof r.fsrs === 'object' && !Array.isArray(r.fsrs))) {
        const nestedOut = {};
        for (const k of FSRS_R26_KEYS) if (pickView[k] != null) nestedOut[k] = pickView[k];
        if (Object.keys(nestedOut).length) merged.fsrs = nestedOut;
        else delete merged.fsrs;
      }
      fsrsKept = pickSide;
    }
    // ② 标签与例句：去重并集（任一端在场即输出并集结果）
    const maxTags = Math.max(1, Math.min(12, Math.floor(Number(pol.maxTags) || 12)));
    const maxSentences = Math.max(1, Math.min(20, Math.floor(Number(pol.maxSentences) || 10)));
    const tagUnion = unionR26Tags(l.tags, r.tags, maxTags);
    const sentUnion = unionR26Strings(l.sentences, r.sentences, maxSentences);
    let tagsUnionCount = 0; let sentencesUnionCount = 0;
    if (l.tags != null || r.tags != null) { merged.tags = tagUnion; tagsUnionCount = tagUnion.length; }
    if (l.sentences != null || r.sentences != null) { merged.sentences = sentUnion; sentencesUnionCount = sentUnion.length; }
    // ③ Round27 逐字段版本向量裁决信息（仅 fieldVector 在场时启用；updatedFields 留空 = 纯对拍不计数）
    const vecInfo = hlcBranch && (l.fieldVector || r.fieldVector)
      ? mergeFieldVersionVectors(l.fieldVector, r.fieldVector, [], opts.actorNodeId || winner)
      : null;
    // ④ 标量冲突域（lww 时间窗内并发改写 → 结构化待决冲突；窗外/策略策略 → 自动调和；
    //    Round27：版本向量支配字段免窗自动采纳，并发字段/互不支配窗内字段 → 结构化待决冲突）
    const conflicts = [];
    const autoResolvedFields = [];
    const maxTs = Math.max(Number(l.updatedAt) || 0, Number(r.updatedAt) || 0);
    for (const f of SYNC_CONFLICT_FIELDS) {
      const lv = l[f]; const rv = r[f];
      const lvOk = lv != null && String(lv) !== '';
      const rvOk = rv != null && String(rv) !== '';
      if (!lvOk || !rvOk || String(lv) === String(rv)) continue;
      if (strategy !== 'lww') {
        merged[f] = strategy === 'local-first' ? lv : rv;
        autoResolvedFields.push(f);
        continue;
      }
      const dt = Math.abs((Number(l.updatedAt) || 0) - (Number(r.updatedAt) || 0));
      // Round27 向量裁决：字段 ∈ concurrentFields → 真冲突（reasonCode 升级 CONCURRENT_FIELD_VECTOR）
      const fieldConcurrent = !!(vecInfo && vecInfo.concurrentFields.indexOf(f) >= 0);
      // 字段级支配判定（concurrentFields 之外）：'local' | 'remote' 支配 → 免窗自动采纳消除伪冲突
      const fieldDominance = vecInfo
        ? r27FieldDominance(l.fieldVector && l.fieldVector[f], r.fieldVector && r.fieldVector[f])
        : 'none';
      if (fieldConcurrent || (fieldDominance === 'none' && windowMs > 0 && dt <= windowMs) || (vecInfo && fieldDominance === 'equal' && windowMs > 0 && dt <= windowMs)) {
        conflicts.push({
          conflictId: 'cf_' + djb2UnsignedHash(word + '|' + f).toString(16) + '_' + maxTs,
          word: word, field: f,
          localValue: String(lv).slice(0, 1000), remoteValue: String(rv).slice(0, 1000),
          localUpdatedAt: Number(l.updatedAt) || 0, remoteUpdatedAt: Number(r.updatedAt) || 0,
          localRecord: syncR26Clone(L), remoteRecord: syncR26Clone(R),
          recommendedAction: f === 'sentence' ? 'smart-merge' : 'keep-local',
          reasonCode: fieldConcurrent ? 'CONCURRENT_FIELD_VECTOR' : 'CONCURRENT_EDIT_WINDOW',
        });
        // merged 暂驻胜者值（浅拷贝基准已带），待 RESOLVE_SYNC_CONFLICT 决议落定
      } else if (fieldDominance === 'local' || fieldDominance === 'remote') {
        merged[f] = fieldDominance === 'local' ? lv : rv;
        autoResolvedFields.push(f);
      } else {
        merged[f] = winner === 'local' ? lv : rv;
        autoResolvedFields.push(f);
      }
    }
    const outUpdatedAt = Math.max(Number(l.updatedAt) || 0, Number(r.updatedAt) || 0);
    if (outUpdatedAt > 0) merged.updatedAt = outUpdatedAt;
    // ⑤ Round27 HLC 出站戳：hlc 分支激活时合并钟演进（local ∪ remote ∪ nowMs，nodeId 取 actorNodeId/winner）
    if (hlcBranch) {
      const stampNowMs = Number.isFinite(Number(opts.nowMs)) && Number(opts.nowMs) > 0 ? Math.floor(Number(opts.nowMs)) : (outUpdatedAt || Date.now());
      merged.hlc = advanceHybridLogicalClock(lHlcRaw, rHlcRaw, stampNowMs, opts.actorNodeId || winner).packed;
    }
    const baseResult = {
      ok: true, merged: merged, winner: winner, basis: basis, strategy: strategy,
      fsrsKept: fsrsKept, tagsUnionCount: tagsUnionCount, sentencesUnionCount: sentencesUnionCount,
      conflicts: conflicts, conflictCount: conflicts.length, autoResolvedFields: autoResolvedFields,
      updatedAt: outUpdatedAt,
    };
    // Round27 可选扩展键（仅 hlc 分支激活时追加；旧记录路径返回结构逐字不变）
    if (!hlcBranch) return baseResult;
    return Object.assign(baseResult, {
      hlcDecision: {
        enabled: hlcEnabled, comparison: hlcCompare,
        winnerByHlc: basis === 'hlc' ? winner : null,
        mergedHlc: merged.hlc, conflictWindowMs: windowMs,
      },
      concurrentFields: vecInfo ? vecInfo.concurrentFields : [],
      hasTrueConflict: vecInfo ? vecInfo.hasTrueConflict : false,
      fieldVectorMerged: vecInfo ? vecInfo.mergedVector : null,
    });
  }

  // —— Round26 冻结契约 5：applySyncConflictResolution(args, currentRecord, pendingConflicts, options) ——
  // RESOLVE_SYNC_CONFLICT 决议闭环内核：conflictId（缺省按 word 首条）定址待决冲突 → 三种决议
  //（keep-local / take-remote / smart-merge：conflictWindowMs=0 的自动 LWW 重合并，FSRS 保留较新复习态）
  // → 输出 appliedItem 与收敛后 pendingConflicts 新数组（同词其余待决冲突一并收敛；零突变）。
  function applySyncConflictResolution(args, currentRecord, pendingConflicts, options) {
    const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
    const list = Array.isArray(pendingConflicts) ? pendingConflicts.slice() : [];
    const failEcho = function (err) {
      return { ok: false, error: err, resolution: SYNC_RESOLUTION_MODES.indexOf(a.resolution) >= 0 ? a.resolution : 'smart-merge', appliedItem: null, pendingConflicts: list, resolvedConflictId: null, word: a.word != null ? normalizeVocabWordCore(a.word) : null, fsrsKept: null, mergedFields: [], updatedAt: 0 };
    };
    const wantId = a.conflictId != null ? String(a.conflictId) : null;
    const wantWord = a.word != null ? normalizeVocabWordCore(a.word) : '';
    let idx = -1;
    if (wantId) idx = list.findIndex(function (c) { return c && String(c.conflictId) === wantId; });
    if (idx < 0 && wantWord) idx = list.findIndex(function (c) { return c && normalizeVocabWordCore(c.word) === wantWord; });
    if (idx < 0) return failEcho('CONFLICT_NOT_FOUND');
    const conflict = list[idx];
    const resolution = SYNC_RESOLUTION_MODES.indexOf(a.resolution) >= 0 ? a.resolution : 'smart-merge';
    const local = (currentRecord && typeof currentRecord === 'object' && !Array.isArray(currentRecord)) ? currentRecord : (conflict.localRecord || null);
    const remote = (a.remoteRecord && typeof a.remoteRecord === 'object' && !Array.isArray(a.remoteRecord)) ? a.remoteRecord : (conflict.remoteRecord || null);
    if (!local || !remote) return failEcho('RECORD_MISSING');
    let applied = null; let fsrsKept = null; let mergedFields = [];
    if (resolution === 'keep-local') {
      applied = syncR26Clone(local);
      fsrsKept = 'local';
    } else if (resolution === 'take-remote') {
      applied = syncR26Clone(remote);
      fsrsKept = 'remote';
    } else {
      const m = mergeVocabSyncRecords(local, remote, { strategy: 'lww', conflictWindowMs: 0, tieBreak: 'local' });
      if (!m.ok) return failEcho(m.error || 'MERGE_FAILED');
      applied = m.merged;
      fsrsKept = m.fsrsKept;
      mergedFields = m.autoResolvedFields.slice();
    }
    const appliedWord = applied && applied.word != null ? normalizeVocabWordCore(applied.word) : '';
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] && normalizeVocabWordCore(list[i].word) === appliedWord) list.splice(i, 1);
    }
    return {
      ok: true, resolution: resolution, appliedItem: applied, pendingConflicts: list,
      resolvedConflictId: conflict.conflictId != null ? String(conflict.conflictId) : null,
      word: appliedWord, fsrsKept: fsrsKept, mergedFields: mergedFields,
      updatedAt: Math.max(0, Math.floor(Number(options && options.nowMs) || Date.now())),
    };
  }

  // —— Round26 冻结契约 6：buildSyncStatusSnapshot(ctx) ——
  // GET_SYNC_STATUS 响应装配（Track B 三舱胶囊 badgeState 四态 + Track C Options 面板共用）：
  // badgeState 映射：SYNCING → 'is-syncing'；CONFLICT_PENDING 或存在待决冲突 → 'is-conflict'；
  // BACKOFF_WAIT / FAILED_EXHAUSTED → 'is-offline-queued'；其余 → 'is-synced'。
  // health：FAILED_EXHAUSTED 或最近审计失败 → 'error'；冲突在场 → 'conflict'；BACKOFF_WAIT → 'degraded'；
  // 否则 'healthy'。
  function buildSyncStatusSnapshot(ctx) {
    const c = ctx && typeof ctx === 'object' && !Array.isArray(ctx) ? ctx : {};
    const retry = normalizeSyncRetryState(c.retry);
    const conflicts = Array.isArray(c.conflicts) ? c.conflicts : [];
    const logs = Array.isArray(c.logs) ? c.logs : [];
    const schedule = c.schedule && typeof c.schedule === 'object' && !Array.isArray(c.schedule) ? c.schedule : {};
    const nowMs = Math.max(0, Math.floor(Number(c.nowMs) || Date.now()));
    let badgeState = 'is-synced';
    if (retry.state === 'SYNCING') badgeState = 'is-syncing';
    else if (retry.state === 'CONFLICT_PENDING' || conflicts.length > 0) badgeState = 'is-conflict';
    else if (retry.state === 'BACKOFF_WAIT' || retry.state === 'FAILED_EXHAUSTED') badgeState = 'is-offline-queued';
    let health = 'healthy';
    if (retry.state === 'FAILED_EXHAUSTED' || (logs.length && logs[0].ok === false)) health = 'error';
    else if (retry.state === 'CONFLICT_PENDING' || conflicts.length > 0) health = 'conflict';
    else if (retry.state === 'BACKOFF_WAIT') health = 'degraded';
    return {
      ok: true, version: DICT_CORE_VERSION,
      state: retry.state, attempt: retry.attempt, maxAttempts: retry.maxAttempts,
      nextRetryAt: retry.nextRetryAt, backoffRemainingMs: retry.nextRetryAt > nowMs ? retry.nextRetryAt - nowMs : 0,
      queueDepth: retry.queueDepth, pendingConflictCount: conflicts.length,
      lastSyncAt: Number(schedule.lastSyncAt) || 0, lastSyncStatus: schedule.lastSyncStatus || 'idle',
      lastError: retry.lastError || (logs.length && logs[0].error != null ? String(logs[0].error).slice(0, 200) : null),
      health: health, badgeState: badgeState, nowMs: nowMs,
    };
  }

  // —— Round26 冻结契约 7：buildSyncTelemetrySnapshot(ctx, options) ——
  // GET_SYNC_TELEMETRY 响应装配：审计滑窗（options.windowMs > 0 时按 timestamp 过滤，缺省全量）+
  // 成功率（roundFixed 4 位）/ P95 与平均延迟 / 队列深度 / 待决冲突 / 退避倒计时 / 健康度 /
  // recentEvents 最近 10 条摘要。health 口径与 buildSyncStatusSnapshot 一致。
  function buildSyncTelemetrySnapshot(ctx, options) {
    const c = ctx && typeof ctx === 'object' && !Array.isArray(ctx) ? ctx : {};
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const retry = normalizeSyncRetryState(c.retry);
    const conflicts = Array.isArray(c.conflicts) ? c.conflicts : [];
    const allLogs = Array.isArray(c.logs) ? c.logs : [];
    const windowMs = Math.max(0, Math.floor(Number(opts.windowMs) || 0));
    const nowMs = Math.max(0, Math.floor(Number(c.nowMs) || Date.now()));
    const anchorMs = allLogs.length
      ? allLogs.reduce(function (max, e) {
          const t = Number(e && e.timestamp) || 0;
          return t > max ? t : max;
        }, 0)
      : nowMs;
    const logs = windowMs > 0 ? allLogs.filter(function (e) { return e && anchorMs - (Number(e.timestamp) || 0) <= windowMs; }) : allLogs;
    let successCount = 0; let failureCount = 0; let durationSum = 0; let lastErrorAt = 0;
    const durations = [];
    for (const e of logs) {
      const d = Number(e.durationMs);
      if (Number.isFinite(d) && d >= 0) { durations.push(d); durationSum += d; }
      if (e && e.ok === true) successCount++;
      else {
        failureCount++;
        const ts = Number(e.timestamp) || 0;
        if (!lastErrorAt || ts > lastErrorAt) { lastErrorAt = ts; }
      }
    }
    durations.sort(function (a, b) { return a - b; });
    const p95Idx = durations.length ? Math.max(0, Math.ceil(durations.length * 0.95) - 1) : -1;
    const denom = successCount + failureCount;
    const recentEvents = logs.slice(0, 10).map(function (e) {
      return { timestamp: Number(e.timestamp) || 0, ok: e.ok === true, trigger: String((e && e.trigger) || 'manual').slice(0, 20), durationMs: Number(e.durationMs) || 0, error: (e && e.error) == null ? null : String(e.error).slice(0, 120) };
    });
    let health = 'healthy';
    if (retry.state === 'FAILED_EXHAUSTED' || failureCount > 0 || (logs.length && logs[0].ok === false)) health = 'error';
    else if (retry.state === 'CONFLICT_PENDING' || conflicts.length > 0) health = 'conflict';
    else if (retry.state === 'BACKOFF_WAIT') health = 'degraded';
    return {
      ok: true, version: DICT_CORE_VERSION,
      state: retry.state, attempt: retry.attempt, maxAttempts: retry.maxAttempts,
      nextRetryAt: retry.nextRetryAt, backoffRemainingMs: retry.nextRetryAt > nowMs ? retry.nextRetryAt - nowMs : 0,
      queueDepth: retry.queueDepth, pendingConflictCount: conflicts.length,
      totalEvents: logs.length, successCount: successCount, failureCount: failureCount,
      successRate: denom > 0 ? roundFixed(successCount / denom, 4) : 0,
      p95LatencyMs: p95Idx >= 0 ? durations[p95Idx] : 0,
      avgLatencyMs: durations.length ? roundFixed(durationSum / durations.length, 2) : 0,
      lastErrorAt: lastErrorAt, lastError: retry.lastError || null,
      health: health, recentEvents: recentEvents, nowMs: nowMs,
    };
  }

  // —— Round26 冻结契约 8：validateWebdavSyncPayload(payload, options) ——
  // WebDAV 增量载荷加固校验（SYNC_MERGE_DELTA 前置闸）：items 必需数组（兼容旧全量 list 形态）且
  // 条目须为含词头对象，超出 options.maxItems（默认 2000）截断计 droppedCount；tombstones 可选数组
  //（{ word, deletedAt } 归一）；exportedAt/seq 归一非负整数。返回 5 键冻结结构。
  function validateWebdavSyncPayload(payload, options) {
    const opts = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const maxItems = Math.max(1, Math.floor(Number(opts.maxItems) || 2000));
    const p = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : null;
    if (!p) return { ok: false, errors: ['INVALID_PAYLOAD'], acceptedCount: 0, droppedCount: 0, normalized: null };
    const errors = [];
    const rawItems = Array.isArray(p.items) ? p.items : (Array.isArray(p.list) ? p.list : null);
    if (!rawItems) errors.push('items 须为数组');
    const items = [];
    let dropped = 0;
    if (rawItems) {
      for (const it of rawItems) {
        if (items.length >= maxItems) { dropped++; continue; }
        if (it && typeof it === 'object' && !Array.isArray(it) && String(it.word || '').trim()) items.push(it);
        else dropped++;
      }
    }
    const tombstones = [];
    for (const t of Array.isArray(p.tombstones) ? p.tombstones : []) {
      if (t && typeof t === 'object' && String(t.word || '').trim()) {
        const d = Number(t.deletedAt);
        tombstones.push({ word: String(t.word).trim().slice(0, 120), deletedAt: Number.isFinite(d) && d > 0 ? Math.floor(d) : 0 });
      }
    }
    if (errors.length) return { ok: false, errors: errors, acceptedCount: 0, droppedCount: dropped, normalized: null };
    return {
      ok: true, errors: [], acceptedCount: items.length, droppedCount: dropped,
      normalized: {
        schemaVersion: String(p.schemaVersion || '1.6.4').slice(0, 20),
        exportedAt: Math.max(0, Math.floor(Number(p.exportedAt) || 0)),
        seq: Math.max(0, Math.floor(Number(p.seq) || 0)),
        items: items, tombstones: tombstones,
      },
    };
  }

  // —— Round26 冻结契约 9：evaluateWebdavConcurrencyGuards(remoteMeta, localMeta) ——
  // ETag / Last-Modified 并发锁判定（拉取合并前预检）：
  //   remoteChanged：双端 etag 均在场 → etag 不等；否则双端 lastModified 均在场 → 远端较新；
  //   否则远端任一元数据在场 → true（无对拍基线）；全缺 → false（guardSignal 'none'）。
  //   判定表：!remoteChanged → proceed / REMOTE_UNCHANGED；changed 且本地有未同步变更（hasLocalChanges
  //   === true）→ conflict / BOTH_ENDED_CHANGED（转冲突待决流）；仅远端变更 → proceed / REMOTE_ONLY_CHANGED。
  function evaluateWebdavConcurrencyGuards(remoteMeta, localMeta) {
    const rm = remoteMeta && typeof remoteMeta === 'object' && !Array.isArray(remoteMeta) ? remoteMeta : {};
    const lm = localMeta && typeof localMeta === 'object' && !Array.isArray(localMeta) ? localMeta : {};
    const etagOf = function (v) { const s = String(v == null ? '' : v).trim(); return s ? s.slice(0, 128) : null; };
    const stampOf = function (v) { const n = Number(v); return Number.isFinite(n) && n > 0 ? Math.floor(n) : null; };
    const rEtag = etagOf(rm.etag); const rStamp = stampOf(rm.lastModified);
    const lEtag = etagOf(lm.etag); const lStamp = stampOf(lm.lastModified);
    const hasRemoteMeta = !!(rEtag || rStamp);
    let remoteChanged = false; let guardSignal = 'none';
    if (rEtag && lEtag) { remoteChanged = rEtag !== lEtag; guardSignal = 'etag'; }
    else if (rStamp && lStamp) { remoteChanged = rStamp > lStamp; guardSignal = 'lastModified'; }
    else { remoteChanged = hasRemoteMeta; guardSignal = rEtag ? 'etag' : (rStamp ? 'lastModified' : 'none'); }
    let action = 'proceed'; let reasonCode = 'REMOTE_UNCHANGED';
    if (remoteChanged && lm.hasLocalChanges === true) { action = 'conflict'; reasonCode = 'BOTH_ENDED_CHANGED'; }
    else if (remoteChanged) reasonCode = 'REMOTE_ONLY_CHANGED';
    return { ok: true, action: action, reasonCode: reasonCode, guardSignal: guardSignal, remoteChanged: remoteChanged, hasRemoteMeta: hasRemoteMeta };
  }

  // ===================== Round27（v1.7.7 · §3.2 Track A）：同步实战化冻结契约（HLC / 字段版本向量 / ETag 锁 / SW 四端点统一调度） =====================

  // Round27 §2.3 冻结常量：HLC 最大允许前向时钟漂移（超限钳制并标记 isValid:false）与六大业务字段白名单
  const MAX_HLC_DRIFT_MS = 60000;
  const HLC_FIELD_KEYS = Object.freeze(['meaning', 'reading', 'jlpt', 'tags', 'examples', 'fsrs']);

  // —— HLC 入参归一（内部辅助）：接受 { wallTimeMs, counter, nodeId } 对象 / 'wall:counter:nodeId'
  // 紧凑字符串 / 纯数字毫秒戳（自动提升 legacy 节点）/ null；非法 → null。counter 非负整数钳制，nodeId 截 64。
  function r27NormalizeHlcInput(hlc, fallbackNodeId) {
    if (typeof hlc === 'string') {
      const s = hlc.trim();
      if (/^\d+$/.test(s)) return { wallTimeMs: Number(s), counter: 0, nodeId: 'legacy' };
      const m = /^(\d+):(\d+):(.+)$/.exec(s);
      if (!m) return null;
      return { wallTimeMs: Number(m[1]), counter: Number(m[2]), nodeId: String(m[3]).slice(0, 64) };
    }
    if (hlc && typeof hlc === 'object' && !Array.isArray(hlc)) {
      const w = Number(hlc.wallTimeMs);
      const ct = Number(hlc.counter);
      if (!Number.isFinite(w) || w < 0 || !Number.isFinite(ct) || ct < 0) return null;
      const nid = hlc.nodeId != null && String(hlc.nodeId).trim() !== '' ? String(hlc.nodeId).trim().slice(0, 64) : String(fallbackNodeId || 'local').slice(0, 64);
      return { wallTimeMs: Math.floor(w), counter: Math.floor(ct), nodeId: nid };
    }
    if (typeof hlc === 'number' && Number.isFinite(hlc) && hlc >= 0) return { wallTimeMs: Math.floor(hlc), counter: 0, nodeId: 'legacy' };
    return null;
  }

  // —— Round27 冻结契约 1：advanceHybridLogicalClock(localHlc, remoteHlc, nowMs, nodeId = 'local') ——
  // 混合逻辑时钟演进（标准 HLC）：wall = max(local.wall, remote.wall?, nowMs)；counter 按
  // 「wall 由谁主导」规则推进（remote 更新 → remote.counter+1；同拍 → max+1；本地主导 → local+1；
  // nowMs 主导 → 0）。前向漂移（wall - nowMs）超 MAX_HLC_DRIFT_MS 时钳制至 nowMs + MAX_HLC_DRIFT_MS、
  // counter 归零并标记 isValid:false。返回冻结 6 键：{ wallTimeMs, counter, nodeId, packed, driftMs, isValid }，
  // packed = `${wallTimeMs}:${String(counter).padStart(4, '0')}:${nodeId}`（紧凑可排序字符串戳）。
  function advanceHybridLogicalClock(localHlc, remoteHlc, nowMs, nodeId) {
    const rawNow = Math.floor(Number(nowMs));
    const now = Number.isFinite(rawNow) && rawNow > 0 ? rawNow : Date.now();
    const nidArg = String(nodeId == null ? '' : nodeId).trim().slice(0, 64);
    const loc = r27NormalizeHlcInput(localHlc, 'local');
    const nid = nidArg || (loc && loc.nodeId) || 'local';
    const rem = r27NormalizeHlcInput(remoteHlc, nid);
    let wall; let counter;
    if (loc && rem) {
      // 标准 HLC：wall = max(local.wall, remote.wall, nowMs)，counter 按 wall 主导方推进
      const maxWall = Math.max(loc.wallTimeMs, rem.wallTimeMs, now);
      if (maxWall === loc.wallTimeMs && maxWall === rem.wallTimeMs) { wall = maxWall; counter = Math.max(loc.counter, rem.counter) + 1; }
      else if (maxWall === loc.wallTimeMs) { wall = maxWall; counter = loc.counter + 1; }
      else if (maxWall === rem.wallTimeMs) { wall = maxWall; counter = rem.counter + 1; }
      else { wall = maxWall; counter = 0; }
    } else if (loc) {
      if (now > loc.wallTimeMs) { wall = now; counter = 0; }
      else { wall = loc.wallTimeMs; counter = loc.counter + 1; }
    } else if (rem) {
      if (rem.wallTimeMs > now) { wall = rem.wallTimeMs; counter = rem.counter + 1; }
      else if (rem.wallTimeMs === now) { wall = now; counter = rem.counter + 1; }
      else { wall = now; counter = 0; }
    } else {
      wall = now; counter = 0;
    }
    const driftMs = Math.max(0, wall - now);
    let isValid = true;
    if (wall - now > MAX_HLC_DRIFT_MS) { wall = now + MAX_HLC_DRIFT_MS; counter = 0; isValid = false; }
    const packed = wall + ':' + String(counter).padStart(4, '0') + ':' + nid;
    return { wallTimeMs: wall, counter: counter, nodeId: nid, packed: packed, driftMs: driftMs, isValid: isValid };
  }

  // —— Round27 冻结契约 2：compareHlcTimestamps(hlcA, hlcB) ——
  // HLC 全序比较：wallTimeMs → counter → nodeId（字符串字典序）严格三级定序，返回 -1 | 0 | 1。
  // 数字毫秒戳自动提升 legacy 节点；单侧非法/缺省 → 在场方较大（null < 任意合法戳；双非法 → 0）。
  function compareHlcTimestamps(hlcA, hlcB) {
    const a = r27NormalizeHlcInput(hlcA, 'cmp-a');
    const b = r27NormalizeHlcInput(hlcB, 'cmp-b');
    if (!a && !b) return 0;
    if (!a) return -1;
    if (!b) return 1;
    if (a.wallTimeMs !== b.wallTimeMs) return a.wallTimeMs < b.wallTimeMs ? -1 : 1;
    if (a.counter !== b.counter) return a.counter < b.counter ? -1 : 1;
    if (a.nodeId !== b.nodeId) return a.nodeId < b.nodeId ? -1 : 1;
    return 0;
  }

  // —— 字段版本向量归一与单字段支配判定（内部辅助）——
  // r27NormalizeFieldVector：仅保留 HLC_FIELD_KEYS 六字段，条目须为 { nodeId: 非负有限数 } 映射。
  // r27FieldDominance：'local'/'remote' 严格支配 | 'concurrent'（互不支配、双向领先）| 'equal'（逐点相等）
  // | 'none'（双端无该字段条目）；单端在场 → 在场方支配（升级端权威口径）。
  function r27NormalizeFieldVector(vec) {
    const out = {};
    if (!vec || typeof vec !== 'object' || Array.isArray(vec)) return out;
    for (const f of HLC_FIELD_KEYS) {
      const entry = vec[f];
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const nodeMap = {};
      for (const nid of Object.keys(entry)) {
        const v = Number(entry[nid]);
        if (!Number.isFinite(v) || v < 0) continue;
        nodeMap[String(nid).trim().slice(0, 64) || 'unknown'] = Math.floor(v);
      }
      if (Object.keys(nodeMap).length) out[f] = nodeMap;
    }
    return out;
  }
  function r27FieldDominance(localEntry, remoteEntry) {
    const lHas = !!(localEntry && typeof localEntry === 'object' && Object.keys(localEntry).length);
    const rHas = !!(remoteEntry && typeof remoteEntry === 'object' && Object.keys(remoteEntry).length);
    if (!lHas && !rHas) return 'none';
    if (lHas && !rHas) return 'local';
    if (!lHas && rHas) return 'remote';
    let localAhead = false; let remoteAhead = false;
    for (const nid of Object.keys(localEntry)) {
      const lv = Number(localEntry[nid]); const rv = Number(remoteEntry[nid]);
      if (!Number.isFinite(rv) || lv > rv) localAhead = true;
      else if (lv < rv) remoteAhead = true;
    }
    for (const nid of Object.keys(remoteEntry)) {
      if (!(nid in localEntry)) remoteAhead = true;
    }
    if (localAhead && remoteAhead) return 'concurrent';
    if (localAhead) return 'local';
    if (remoteAhead) return 'remote';
    return 'equal';
  }

  // —— Round27 冻结契约 3：mergeFieldVersionVectors(localVec, remoteVec, updatedFields = [], actorNodeId = 'local') ——
  // 六大业务字段（meaning/reading/jlpt/tags/examples/fsrs）逐字段节点版本计数向量合并：
  //   ① updatedFields ∩ 六字段 → actorNodeId 计数 +1（本地刚写字段先并入本地视图，再与远端对拍）；
  //   ② 逐字段支配判定（r27FieldDominance）→ concurrentFields（真并发字段列表）与 dominantSide：
  //      有真并发 → null；仅本地支配 → 'local'；仅远端支配 → 'remote'；混合支配/逐点相等/全空 → 'equal'；
  //   ③ mergedVector = 逐 (字段, nodeId) 取 max 的合并视图；
  //   ④ vectorDigest = djb2 确定性指纹（六字段规范串 '字段=node@版本,…' 排序拼接）。
  // 返回冻结 5 键：{ mergedVector, concurrentFields, dominantSide, hasTrueConflict, vectorDigest }。
  function mergeFieldVersionVectors(localVec, remoteVec, updatedFields, actorNodeId) {
    const lv = r27NormalizeFieldVector(localVec);
    const rv = r27NormalizeFieldVector(remoteVec);
    const actor = String(actorNodeId == null || actorNodeId === '' ? 'local' : actorNodeId).trim().slice(0, 64) || 'local';
    const fields = Array.isArray(updatedFields) ? updatedFields : [];
    const mergedVector = {};
    const concurrentFields = [];
    let localDominatesAny = false; let remoteDominatesAny = false;
    for (const f of HLC_FIELD_KEYS) {
      let effLe = lv[f] || null;
      if (fields.indexOf(f) >= 0) {
        effLe = Object.assign({}, effLe || {});
        effLe[actor] = (Number(effLe[actor]) || 0) + 1;
      }
      const re = rv[f] || null;
      const dominance = r27FieldDominance(effLe, re);
      if (dominance === 'concurrent') concurrentFields.push(f);
      else if (dominance === 'local') localDominatesAny = true;
      else if (dominance === 'remote') remoteDominatesAny = true;
      if (effLe || re) {
        const m = Object.assign({}, effLe || {});
        for (const nid of Object.keys(re || {})) {
          if (!(nid in m) || re[nid] > m[nid]) m[nid] = re[nid];
        }
        mergedVector[f] = m;
      }
    }
    const hasTrueConflict = concurrentFields.length > 0;
    const dominantSide = hasTrueConflict ? null
      : (localDominatesAny && !remoteDominatesAny ? 'local'
        : (remoteDominatesAny && !localDominatesAny ? 'remote' : 'equal'));
    const canon = HLC_FIELD_KEYS.map(function (f) {
      const e = mergedVector[f];
      if (!e) return f + '=';
      return f + '=' + Object.keys(e).sort().map(function (n) { return n + '@' + e[n]; }).join(',');
    }).join('|');
    const vectorDigest = 'fv_' + djb2UnsignedHash(canon).toString(16);
    return { mergedVector: mergedVector, concurrentFields: concurrentFields, dominantSide: dominantSide, hasTrueConflict: hasTrueConflict, vectorDigest: vectorDigest };
  }

  // —— Round27 冻结契约 4：verifyWebdavEtagPrecondition(localExpectedEtag, remoteCurrentEtag, method = 'PUT') ——
  // WebDAV 乐观锁语义仿真（弱网演练 ETag 412 检出内核）：
  //   写方法（PUT/DELETE/PROPPATCH/MKCOL）按 If-Match：双端归一相等 → ok:true 204；双端皆空 → ok:true 201
  //   （新建）；其余任一组合（不等 / 单端缺戳）→ ok:false 412 'etag-mismatch'（含远端存在而本地无基线的
  //   盲写拦截）。读方法（GET/HEAD/PROPFIND）按 If-None-Match：相等 → 304（缓存命中）；不等 → 200 新内容。
  //   其余方法 → 405 'unsupported-method'。弱标记 W/"x" 与引号包裹归一剥离后比对，normalized* 截 128。
  // 返回冻结 5 键：{ ok, status, conflictReason, normalizedLocalEtag, normalizedRemoteEtag }。
  function r27NormalizeEtag(v) {
    let s = String(v == null ? '' : v).trim();
    if (!s) return null;
    if (/^w\//i.test(s)) s = s.slice(2);
    if (s.length >= 2 && s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') s = s.slice(1, -1);
    s = s.trim().slice(0, 128);
    return s || null;
  }
  function verifyWebdavEtagPrecondition(localExpectedEtag, remoteCurrentEtag, method) {
    const m = String(method == null || method === '' ? 'PUT' : method).trim().toUpperCase();
    const local = r27NormalizeEtag(localExpectedEtag);
    const remote = r27NormalizeEtag(remoteCurrentEtag);
    if (m === 'GET' || m === 'HEAD' || m === 'PROPFIND') {
      const equal = local != null && remote != null && local === remote;
      return { ok: true, status: equal ? 304 : 200, conflictReason: null, normalizedLocalEtag: local, normalizedRemoteEtag: remote };
    }
    if (m === 'PUT' || m === 'DELETE' || m === 'PROPPATCH' || m === 'MKCOL') {
      if (local != null && remote != null && local === remote) return { ok: true, status: 204, conflictReason: null, normalizedLocalEtag: local, normalizedRemoteEtag: remote };
      if (local == null && remote == null) return { ok: true, status: 201, conflictReason: null, normalizedLocalEtag: null, normalizedRemoteEtag: null };
      return { ok: false, status: 412, conflictReason: 'etag-mismatch', normalizedLocalEtag: local, normalizedRemoteEtag: remote };
    }
    return { ok: false, status: 405, conflictReason: 'unsupported-method', normalizedLocalEtag: local, normalizedRemoteEtag: remote };
  }

  // —— Round27（§3.2 A.2 Track A）：GET_SYNC_STATUS_LOG 装配下沉（OBS-27-1 SW 瘦身组成部分）——
  // 入参 ctx = { schedule, cfg, logs }（SW 侧仅剩 chrome.storage 三读取回调）；装配逻辑与 v1.7.6 SW
  // 内联实现逐字一致（lastSyncAt 回退 jpSyncConfig → 审计日志队首 → v1.6.4 手动同步兼容态）。
  // 输出 5 键冻结结构：{ ok, schedule:{intervalMinutes, syncOnStartup}, lastSyncAt, lastSyncStatus, logs }。
  function buildSyncStatusLogView(ctx) {
    const c = ctx && typeof ctx === 'object' && !Array.isArray(ctx) ? ctx : {};
    const schedule = c.schedule && typeof c.schedule === 'object' && !Array.isArray(c.schedule) ? c.schedule : {};
    const cfg = c.cfg && typeof c.cfg === 'object' && !Array.isArray(c.cfg) ? c.cfg : {};
    const logs = Array.isArray(c.logs) ? c.logs : [];
    let lastSyncAt = Number(schedule.lastSyncAt) || 0;
    let lastSyncStatus = schedule.lastSyncStatus || 'idle';
    if (!lastSyncAt && Number(cfg.lastSyncAt) > 0) lastSyncAt = Number(cfg.lastSyncAt);
    if (logs.length) {
      lastSyncAt = Number(logs[0].timestamp) || lastSyncAt;
      lastSyncStatus = logs[0].ok ? 'success' : 'error';
    } else if (lastSyncAt && lastSyncStatus === 'idle') {
      lastSyncStatus = 'success'; // v1.6.4 时代经 jpSyncConfig.lastSyncAt 手动同步过、尚无审计日志
    }
    return {
      ok: true,
      schedule: { intervalMinutes: schedule.intervalMinutes, syncOnStartup: schedule.syncOnStartup },
      lastSyncAt: lastSyncAt > 0 ? lastSyncAt : null,
      lastSyncStatus: lastSyncAt > 0 ? lastSyncStatus : 'idle',
      logs: logs,
    };
  }

  // —— Round27（§3.2 A.2 Track A）：dispatchSyncSwAction(action, msg, ctx) —— SW 同步端点统一调度纯函数
  // 统一接管 GET_SYNC_STATUS / GET_SYNC_TELEMETRY / TRIGGER_SYNC_RETRY / RESOLVE_SYNC_CONFLICT 四端点
  // （Round28 §2.3 原位扩展第 5 端点 CONFIGURE_AUTO_SYNC_ALARM：周期自动增量对账调度，返回冻结 10 键，
  // alarmName 固定 SYNC_AUTO_ALARM_NAME、intervalMinutes 钳制 SYNC_INTERVAL_MINUTES_RANGE、
  // markDirtyBucket 合并 16 桶脏位图 0x0000~0xFFFF、triggerImmediateCheck 置 shouldRunReconcile）的
  // 入参归一化、HLC 戳注入（advanceHybridLogicalClock 演进钟 → packed 出站戳）、ETag 头部校验
  //（verifyWebdavEtagPrecondition 前置闸）及返回体包装（hlc/dispatchedBy/dispatchedAt 追加键，既有键零改动）。
  // Round28 GET_SYNC_STATUS 向后兼容扩展：ctx.autoSchedule（jpSyncAutoScheduleConfig 存储读数）与
  // ctx.alertHistory（jpSyncCriticalAlertState 存储读数）存在时，响应可选挂载 autoSyncEnabled /
  // dirtyBucketMask / lastCriticalNotifiedAt 三键；缺省时不挂载，N1 口径 isValidSyncStatusResponse 100% 兼容。
  // Round29 GET_SYNC_STATUS 向后兼容扩展（§2.2/§3.2 Track A）：响应恒挂载 gateRegistryVersion
  // （GATE_SSOT_REGISTRY_VERSION = 'r29-gate-ssot-v1'）与 outboxRollbackGuardStatus——后者由
  // ctx.outboxRaw（SW 透传的 jpMediaSyncOutbox 存储读数，任意形态）经 r29NormalizeOutboxEntries
  // 归一后交 reconcileMediaSyncOutboxRollback 求摘要，缺省/无出站数据时 'clean'（顶层既有键零改动）。
  // 宿主副作用一律经 ctx 回调注入（runSyncNow / persistRetryState / persistConflicts /
  // commitResolvedItem / scheduleRetryAlarm），纯函数零 chrome 依赖（Node 沙箱可用回调桩全闭环演练）。
  // ctx = { nowMs?, nodeId?, localHlc?, remoteHlc?, rawRetryState?, rawConflicts?, schedule?, logs?,
  //         vocabList?, remoteEtag?, runSyncNow?, persistRetryState?, persistConflicts?,
  //         commitResolvedItem?, autoSchedule?, alertHistory?, outboxRaw? }。
  // 未知 action → { ok:false, error:'UNKNOWN_SYNC_ACTION' }。
  function dispatchSyncSwAction(action, msg, ctx) {
    const A = String(action == null ? '' : action).trim();
    const c = ctx && typeof ctx === 'object' && !Array.isArray(ctx) ? ctx : {};
    const m = msg && typeof msg === 'object' && !Array.isArray(msg) ? msg : {};
    const nowMs = Math.max(0, Math.floor(Number(c.nowMs) || Date.now()));
    const rawRetry = c.rawRetryState && typeof c.rawRetryState === 'object' && !Array.isArray(c.rawRetryState) ? c.rawRetryState : null;
    const localHlc = c.localHlc != null ? c.localHlc : (rawRetry && rawRetry.hlc != null ? rawRetry.hlc : null);
    const hlc = advanceHybridLogicalClock(localHlc, c.remoteHlc || null, nowMs, c.nodeId || 'sw');
    const wrap = function (payload) {
      return Object.assign({}, payload, { hlc: hlc.packed, dispatchedBy: 'dispatchSyncSwAction', dispatchedAt: nowMs });
    };
    if (A === 'GET_SYNC_STATUS' || A === 'GET_SYNC_TELEMETRY') {
      const st = { retry: rawRetry, conflicts: Array.isArray(c.rawConflicts) ? c.rawConflicts : [], schedule: c.schedule, logs: Array.isArray(c.logs) ? c.logs : [] };
      const withNow = Object.assign({}, st, { nowMs: nowMs });
      const snap = A === 'GET_SYNC_STATUS' ? buildSyncStatusSnapshot(withNow) : buildSyncTelemetrySnapshot(withNow);
      // Round27 返回体包装：GET_SYNC_STATUS 追加 N1 实质校验对齐别名键（status ← state / pendingCount ← pendingConflictCount）
      const out = wrap(snap);
      if (A === 'GET_SYNC_STATUS') {
        out.status = snap.state;
        out.pendingCount = snap.pendingConflictCount;
        // Round28 §2.3：周期对账与告警状态摘要可选挂载（ctx 提供存储读数时；缺省零挂载 100% 向后兼容）
        if (c.autoSchedule && typeof c.autoSchedule === 'object' && !Array.isArray(c.autoSchedule)) {
          out.autoSyncEnabled = c.autoSchedule.enabled === true;
          out.dirtyBucketMask = Math.min(0xFFFF, Math.max(0, Math.floor(Number(c.autoSchedule.dirtyBucketMask) || 0)));
        }
        if (c.alertHistory && typeof c.alertHistory === 'object' && !Array.isArray(c.alertHistory)) {
          out.lastCriticalNotifiedAt = Math.max(0, Math.floor(Number(c.alertHistory.lastNotifiedAt) || 0));
        }
        // Round29 §2.2/§3.2：出站回滚守卫摘要与门槛单一来源版本标识向后兼容挂载（顶层 10 键零改动）
        out.gateRegistryVersion = GATE_SSOT_REGISTRY_VERSION;
        out.outboxRollbackGuardStatus = reconcileMediaSyncOutboxRollback(
          r29NormalizeOutboxEntries(c.outboxRaw),
          c.remoteAckVector && typeof c.remoteAckVector === 'object' && !Array.isArray(c.remoteAckVector) ? c.remoteAckVector : {},
          { nowMs: nowMs }
        ).guardStatus;
      }
      return out;
    }
    if (A === 'CONFIGURE_AUTO_SYNC_ALARM') {
      // Round28 §2.3 冻结 10 键：enabled / intervalMinutes（SYNC_INTERVAL_MINUTES_RANGE 钳制，缺省 30）/
      // dirtyBucketMask（msg.markDirtyBucket 合并位图，0x0000~0xFFFF）/ shouldScheduleAlarm（enabled 才排程）/
      // shouldRunReconcile（triggerImmediateCheck 或位图非零）。纯决策零副作用：chrome.alarms.create 与
      // 对账执行由 SW 宿主按返回值落盘（§5 下沉点 3 零膨胀接入）。
      const prev = c.autoSchedule && typeof c.autoSchedule === 'object' && !Array.isArray(c.autoSchedule) ? c.autoSchedule : {};
      const enabled = m.enabled == null ? prev.enabled === true : m.enabled === true;
      const range = SYNC_INTERVAL_MINUTES_RANGE;
      let intervalMinutes = Math.floor(Number(m.intervalMinutes != null ? m.intervalMinutes : prev.intervalMinutes));
      if (!Number.isFinite(intervalMinutes)) intervalMinutes = range.default;
      if (intervalMinutes < range.min) intervalMinutes = range.min;
      if (intervalMinutes > range.max) intervalMinutes = range.max;
      const prevMask = Math.floor(Number(prev.dirtyBucketMask));
      let dirtyBucketMask = Math.floor(Number(m.markDirtyBucket));
      if (!Number.isFinite(dirtyBucketMask)) dirtyBucketMask = Number.isFinite(prevMask) ? prevMask : 0;
      if (dirtyBucketMask < 0) dirtyBucketMask = 0;
      if (dirtyBucketMask > 0xFFFF) dirtyBucketMask = 0xFFFF;
      const shouldScheduleAlarm = enabled === true;
      const shouldRunReconcile = m.triggerImmediateCheck === true || dirtyBucketMask !== 0;
      return wrap({
        ok: true,
        action: A,
        alarmName: SYNC_AUTO_ALARM_NAME,
        enabled: enabled,
        intervalMinutes: intervalMinutes,
        dirtyBucketMask: dirtyBucketMask,
        shouldScheduleAlarm: shouldScheduleAlarm,
        shouldRunReconcile: shouldRunReconcile,
      });
    }
    if (A === 'TRIGGER_SYNC_RETRY') {
      const force = m.force === true;
      const retry0 = normalizeSyncRetryState(rawRetry);
      const gate = advanceSyncRetryQueue(retry0, { type: 'TRIGGER_RETRY', force: force, nowMs: nowMs });
      if (!gate.allowed) return wrap(Object.assign({}, gate, { ok: false }));
      if (c.expectedEtag != null || c.remoteEtag != null) {
        const etagChk = verifyWebdavEtagPrecondition(c.expectedEtag, c.remoteEtag, 'PUT');
        if (!etagChk.ok) return wrap({ ok: false, error: 'ETAG_PRECONDITION_FAILED', gate: gate, etag: etagChk });
      }
      if (typeof c.runSyncNow !== 'function') return wrap({ ok: false, error: 'SYNC_HANDLER_MISSING', gate: gate });
      // 副作用回调由宿主（SW/测试桩）注入：真实 HTTP 同步一次（Promise/同步双形态）→ 成败事件推进状态机
      const handleOutcome = function (syncResult) {
        const ev2 = syncResult && syncResult.ok === true
          ? { type: 'SYNC_SUCCESS', nowMs: nowMs }
          : { type: 'SYNC_FAILURE', nowMs: nowMs, reasonCode: classifySyncFailureReason(syncResult && syncResult.error), error: syncResult && syncResult.error };
        const next2 = advanceSyncRetryQueue(retry0, ev2);
        const nextForPersist = Object.assign({}, next2, { hlc: hlc.packed }); // HLC 戳注入持久层（下轮演进钟连续）
        const persistPost = typeof c.persistRetryState === 'function' ? c.persistRetryState(nextForPersist) : null;
        const finish = function () {
          if (typeof c.scheduleRetryAlarm === 'function') { try { c.scheduleRetryAlarm(nextForPersist); } catch (_) {} }
          return wrap({ ok: !!(syncResult && syncResult.ok === true), result: syncResult, retry: nextForPersist, event: ev2.type });
        };
        return (persistPost && typeof persistPost.then === 'function') ? persistPost.then(finish, finish) : finish();
      };
      const syncOutcome = c.runSyncNow({ trigger: 'retry', force: force, hlc: hlc.packed });
      if (syncOutcome && typeof syncOutcome.then === 'function') {
        return syncOutcome.then(handleOutcome, function (err) {
          return handleOutcome({ ok: false, error: String((err && err.message) || err) });
        });
      }
      return handleOutcome(syncOutcome);
    }
    if (A === 'RESOLVE_SYNC_CONFLICT') {
      if (m.ifMatchEtag != null) {
        const etagChk = verifyWebdavEtagPrecondition(m.ifMatchEtag, c.remoteEtag == null ? m.ifMatchEtag : c.remoteEtag, 'PUT');
        if (!etagChk.ok) return wrap({ ok: false, error: 'ETAG_PRECONDITION_FAILED', etag: etagChk });
      }
      const vocabList = Array.isArray(c.vocabList) ? c.vocabList : [];
      const target = (m.word || m.conflictId) ? filterVocabTargets(vocabList, { key: m.word ? normalizeVocabWordCore(m.word) : '' }) : [];
      const r = applySyncConflictResolution(m, target[0] || null, Array.isArray(c.rawConflicts) ? c.rawConflicts : [], { nowMs: nowMs });
      const commitPost = (r.ok && typeof c.commitResolvedItem === 'function' && r.appliedItem && target[0]) ? c.commitResolvedItem(target[0], r.appliedItem) : null;
      const persistPost = (r.ok && typeof c.persistConflicts === 'function') ? c.persistConflicts(r.pendingConflicts) : null;
      const finish = function () { return wrap(r); };
      if (commitPost && typeof commitPost.then === 'function') {
        return (persistPost && typeof persistPost.then === 'function')
          ? commitPost.then(function () { return persistPost; }).then(finish, finish)
          : commitPost.then(finish, finish);
      }
      if (persistPost && typeof persistPost.then === 'function') return persistPost.then(finish, finish);
      return finish();
    }
    return { ok: false, error: 'UNKNOWN_SYNC_ACTION', action: A, hlc: hlc.packed };
  }

  // ===================== Round28（v1.7.8 · Track A §2.4）同步实战化纵深与 SW 下沉瘦身冻结契约 =====================

  // —— Round28 §2.4 冻结常量 ——
  const SYNC_AUTO_ALARM_NAME = 'jp-webdav-auto-reconcile'; // 周期自动增量对账闹钟名（chrome.alarms）
  const SYNC_INTERVAL_MINUTES_RANGE = Object.freeze({ min: 5, max: 720, default: 30 }); // 合法间隔范围（分钟）
  const SYNC_EXTENDED_DOMAINS = Object.freeze(['vocab', 'media', 'decks', 'wrongQuestions', 'grammarCards']); // 多域统一增量载荷白名单
  const SYNC_CRITICAL_NOTIFY_COOLDOWN_MS = 1800000; // critical 桌面告警冷却防抖窗口（30 分钟）
  const SYNC_AUTO_SCHEDULE_STORAGE_KEY = 'jpSyncAutoScheduleConfig'; // 周期对账配置存储键（§2.2）
  const SYNC_CRITICAL_ALERT_STORAGE_KEY = 'jpSyncCriticalAlertState'; // critical 告警状态存储键（§2.2）
  const SHARD_LRU_DEFAULT_MAX = 16; // 分片缓存默认保留上限（SW 侧实际以 EXT_SHARD_LRU_MAX 覆盖传入）
  const SHARD_ESTIMATED_KB_PER_UNIT = 320; // 单分片内存估算（KB）
  const LOOPBACK_PROBE_ERROR_CODES = Object.freeze(['ECONNRESET', 'UND_ERR_SOCKET', 'FETCH_ABORTED_BY_CHAOS']); // 裁决一：断连演练错误码白名单
  const LOOPBACK_PROBE_SERVER_ACTIONS = Object.freeze(['RECEIPT_OK', 'RECEIPT_MISSING', 'RECEIPT_UNKNOWN_ERROR']); // 回执对账结论枚举

  // Round28 内部辅助：jpSyncAutoScheduleConfig 存储读数归一（非法字段逐项回退缺省；intervalMinutes 钳制 / 位图 0x0000~0xFFFF）
  function r28NormalizeAutoScheduleConfig(raw) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    let intervalMinutes = Math.floor(Number(src.intervalMinutes));
    if (!Number.isFinite(intervalMinutes)) intervalMinutes = SYNC_INTERVAL_MINUTES_RANGE.default;
    if (intervalMinutes < SYNC_INTERVAL_MINUTES_RANGE.min) intervalMinutes = SYNC_INTERVAL_MINUTES_RANGE.min;
    if (intervalMinutes > SYNC_INTERVAL_MINUTES_RANGE.max) intervalMinutes = SYNC_INTERVAL_MINUTES_RANGE.max;
    let mask = Math.floor(Number(src.dirtyBucketMask));
    if (!Number.isFinite(mask) || mask < 0) mask = 0;
    if (mask > 0xFFFF) mask = 0xFFFF;
    return {
      enabled: src.enabled === true,
      intervalMinutes: intervalMinutes,
      dirtyBucketMask: mask,
      lastAutoSyncAt: Math.max(0, Math.floor(Number(src.lastAutoSyncAt) || 0)),
      lastDigest: String(src.lastDigest == null ? '' : src.lastDigest),
      consecutiveSkips: Math.max(0, Math.floor(Number(src.consecutiveSkips) || 0)),
      updatedAt: Math.max(0, Math.floor(Number(src.updatedAt) || 0)),
    };
  }

  // Round28 内部辅助：jpSyncCriticalAlertState 存储读数归一（cooldownMs 回退入参缺省）
  function r28NormalizeAlertHistory(raw, defaultCooldownMs) {
    const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    let cooldownMs = Math.floor(Number(src.cooldownMs));
    if (!Number.isFinite(cooldownMs) || cooldownMs < 0) cooldownMs = Math.max(0, Math.floor(Number(defaultCooldownMs) || SYNC_CRITICAL_NOTIFY_COOLDOWN_MS));
    return {
      lastNotifiedAt: Math.max(0, Math.floor(Number(src.lastNotifiedAt) || 0)),
      lastNotificationId: String(src.lastNotificationId == null ? '' : src.lastNotificationId),
      cooldownMs: cooldownMs,
      suppressedCount: Math.max(0, Math.floor(Number(src.suppressedCount) || 0)),
      activeCriticalCode: String(src.activeCriticalCode == null ? '' : src.activeCriticalCode),
    };
  }

  // Round28 内部辅助：djb2 变体确定性指纹（与 hashCode 同构口径，输出 8 位十六进制摘要）
  function r28DigestOf(str) {
    const s = String(str == null ? '' : str);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = (((h << 5) + h) + s.charCodeAt(i)) >>> 0;
    return ('00000000' + h.toString(16)).slice(-8);
  }

  // —— §2.4 Track A 冻结契约 1：planIncrementalBucketReconcile(localMeta, remoteMeta, options) ——
  // 基于 16 桶脏位图（dirtyBucketMask）与各桶 HLC/摘要指纹（bucketDigests），计算最小需上传/下载的
  // 增量桶集合，并支持多域统一增量载荷扩展域挂载（decks / wrongQuestions / grammarCards 向后兼容）。
  // localMeta / remoteMeta = { dirtyBucketMask?, bucketDigests?: Record<bucketIdx|bucketKey, digest>,
  //   updatedAt? }；options = { domains?: string[], nowMs? }。
  // 判定规则（确定性、零随机）：脏位 b 处 localDigest === remoteDigest → 已收敛双不入队；仅本地有摘要
  // 或本地 updatedAt >= 远端 → push；仅远端有摘要或远端 updatedAt 更新 → pull。bucket 元素统一为
  // jpVocab_bN 十进制契约格式（与 buildBatchSaveSummary touchedBuckets 同口径）。domainsToSync 按
  // SYNC_EXTENDED_DOMAINS 规范序输出：'vocab' 仅在存在脏桶时纳入；扩展域经白名单过滤去重。
  // savedBandwidthRatio = 收敛桶数 / 16（四舍五入 4 位小数）；isNoOp = 位图为零且无扩展域。
  // reconcileDigest = push/pull 计划 djb2 变体 8 位十六进制确定性指纹。
  // 返回冻结 9 键：{ ok, dirtyBucketMask, bucketsToPush, bucketsToPull, domainsToSync,
  //   savedBandwidthRatio, isNoOp, reconcileDigest, evaluatedAt }。
  function planIncrementalBucketReconcile(localMeta, remoteMeta, options) {
    const lm = localMeta && typeof localMeta === 'object' && !Array.isArray(localMeta) ? localMeta : {};
    const rm = remoteMeta && typeof remoteMeta === 'object' && !Array.isArray(remoteMeta) ? remoteMeta : {};
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const nowMs = Math.max(0, Math.floor(Number(op.nowMs) || Date.now()));
    let mask = Math.floor(Number(lm.dirtyBucketMask));
    if (!Number.isFinite(mask) || mask < 0) mask = 0;
    if (mask > 0xFFFF) mask = 0xFFFF;
    const localDigests = lm.bucketDigests && typeof lm.bucketDigests === 'object' && !Array.isArray(lm.bucketDigests) ? lm.bucketDigests : {};
    const remoteDigests = rm.bucketDigests && typeof rm.bucketDigests === 'object' && !Array.isArray(rm.bucketDigests) ? rm.bucketDigests : {};
    const localUpdatedAt = Math.max(0, Math.floor(Number(lm.updatedAt) || 0));
    const remoteUpdatedAt = Math.max(0, Math.floor(Number(rm.updatedAt) || 0));
    const bucketsToPush = [];
    const bucketsToPull = [];
    for (let b = 0; b < 16; b++) {
      const bit = 1 << b;
      if ((mask & bit) === 0) continue;
      const bucketKey = BUCKET_KEY_PREFIX + String(b); // jpVocab_bN 十进制契约格式
      const ld = String(localDigests[b] != null ? localDigests[b] : (localDigests[bucketKey] != null ? localDigests[bucketKey] : ''));
      const rd = String(remoteDigests[b] != null ? remoteDigests[b] : (remoteDigests[bucketKey] != null ? remoteDigests[bucketKey] : ''));
      if (ld && rd && ld === rd) continue; // 双端摘要一致 → 已收敛，免传输
      if (ld && (!rd || localUpdatedAt >= remoteUpdatedAt)) { bucketsToPush.push(bucketKey); continue; }
      if (rd && (!ld || remoteUpdatedAt > localUpdatedAt)) { bucketsToPull.push(bucketKey); continue; }
      bucketsToPush.push(bucketKey); // 双端均无摘要兜底 push（本地权威）
    }
    // 扩展域挂载：options.domains ∩ SYNC_EXTENDED_DOMAINS 白名单（去重 + 规范序）；存在脏桶时 'vocab' 必在
    const requestedDomains = Array.isArray(op.domains) ? op.domains : [];
    const domainsToSync = [];
    for (const d of SYNC_EXTENDED_DOMAINS) {
      if (d === 'vocab') {
        if (bucketsToPush.length + bucketsToPull.length > 0) domainsToSync.push(d);
      } else if (requestedDomains.indexOf(d) !== -1 && (bucketsToPush.length + bucketsToPull.length > 0 || requestedDomains.length > 0)) {
        domainsToSync.push(d);
      }
    }
    const isNoOp = mask === 0 && domainsToSync.length === 0;
    const savedBandwidthRatio = Math.round(((16 - bucketsToPush.length - bucketsToPull.length) / 16) * 10000) / 10000;
    const reconcileDigest = r28DigestOf('r28recon|push=' + bucketsToPush.join(',') + '|pull=' + bucketsToPull.join(',') + '|domains=' + domainsToSync.join(','));
    return {
      ok: true,
      dirtyBucketMask: mask,
      bucketsToPush: bucketsToPush,
      bucketsToPull: bucketsToPull,
      domainsToSync: domainsToSync,
      savedBandwidthRatio: savedBandwidthRatio,
      isNoOp: isNoOp,
      reconcileDigest: reconcileDigest,
      evaluatedAt: nowMs,
    };
  }

  // —— §2.4 Track A 冻结契约 2：evaluateSyncCriticalNotification(telemetryState, alertHistory, options) ——
  // 同步处于 FAILED_EXHAUSTED 或连续 412 / HLC 严重冲突达到 critical 级别时，判定是否触发
  // chrome.notifications.create，执行 30 分钟冷却防抖（SYNC_CRITICAL_NOTIFY_COOLDOWN_MS）。
  // telemetryState = { state?, consecutive412Count?, hlcConflictCount?, lastError?, lastSyncAt? }；
  // alertHistory = jpSyncCriticalAlertState 存储读数（§2.2）；options = { nowMs?, cooldownMs?, force? }。
  // criticalCode 判定（优先级从高到低）：state === 'FAILED_EXHAUSTED' → 'SYNC_FAILED_EXHAUSTED'；
  // consecutive412Count >= 3 → 'ETAG_412_REPEATED'；hlcConflictCount >= 5 → 'HLC_CONFLICT_STORM'；
  // options.force === true → 'MANUAL_FORCE'；其余 → ''（非 critical，不告警）。
  // 冷却防抖：lastNotifiedAt 起算 cooldownMs 内的后续 critical → suppressedByCooldown:true、
  // shouldNotify:false、nextAlertState.suppressedCount 递增；冷却期满 → 正常告警。
  // notificationId = 'jp-sync-critical-<criticalCode 小写>-<nowMs>'；notificationOptions 固定 4 键
  // { type:'basic', iconUrl:'icons/icon128.png', title, message }。
  // 返回冻结 8 键：{ shouldNotify, suppressedByCooldown, notificationId, notificationOptions,
  //   criticalCode, cooldownRemainingMs, nextAlertState, evaluatedAt }。
  function evaluateSyncCriticalNotification(telemetryState, alertHistory, options) {
    const ts = telemetryState && typeof telemetryState === 'object' && !Array.isArray(telemetryState) ? telemetryState : {};
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const nowMs = Math.max(0, Math.floor(Number(op.nowMs) || Date.now()));
    const cooldownMs = Number.isFinite(Number(op.cooldownMs)) && Number(op.cooldownMs) >= 0
      ? Math.floor(Number(op.cooldownMs)) : SYNC_CRITICAL_NOTIFY_COOLDOWN_MS;
    const hist = r28NormalizeAlertHistory(alertHistory, cooldownMs);
    if (Number.isFinite(Number(op.cooldownMs)) && Number(op.cooldownMs) >= 0) hist.cooldownMs = cooldownMs; // options.cooldownMs 显式覆盖持久态口径
    let criticalCode = '';
    if (String(ts.state || '') === 'FAILED_EXHAUSTED') criticalCode = 'SYNC_FAILED_EXHAUSTED';
    else if (Number(ts.consecutive412Count) >= 3) criticalCode = 'ETAG_412_REPEATED';
    else if (Number(ts.hlcConflictCount) >= 5) criticalCode = 'HLC_CONFLICT_STORM';
    else if (op.force === true) criticalCode = 'MANUAL_FORCE';
    const isCritical = criticalCode !== '';
    const elapsed = hist.lastNotifiedAt > 0 ? Math.max(0, nowMs - hist.lastNotifiedAt) : Infinity;
    const withinCooldown = hist.lastNotifiedAt > 0 && elapsed < hist.cooldownMs;
    const suppressedByCooldown = isCritical && withinCooldown;
    const shouldNotify = isCritical && !suppressedByCooldown;
    const cooldownRemainingMs = isCritical && withinCooldown ? hist.cooldownMs - elapsed : 0;
    const notificationId = shouldNotify ? 'jp-sync-critical-' + criticalCode.toLowerCase() + '-' + String(nowMs) : '';
    const CRITICAL_MESSAGES = {
      SYNC_FAILED_EXHAUSTED: 'WebDAV 同步重试已耗尽（FAILED_EXHAUSTED），请检查网络与远端凭据后手动重试',
      ETAG_412_REPEATED: 'WebDAV 连续并发冲突（ETag 412 ≥ 3 次），建议稍后手动同步以合并双侧改动',
      HLC_CONFLICT_STORM: '跨端时钟冲突风暴（HLC 冲突 ≥ 5 次），请校准设备时间后重新同步',
      MANUAL_FORCE: '手动触发同步 critical 自检告警',
    };
    const notificationOptions = shouldNotify ? {
      type: 'basic',
      iconUrl: 'icons/icon128.png',
      title: '生词本同步异常',
      message: CRITICAL_MESSAGES[criticalCode] || '同步进入 critical 状态',
    } : null;
    const nextAlertState = {
      lastNotifiedAt: shouldNotify ? nowMs : hist.lastNotifiedAt,
      lastNotificationId: shouldNotify ? notificationId : hist.lastNotificationId,
      cooldownMs: hist.cooldownMs,
      suppressedCount: suppressedByCooldown ? hist.suppressedCount + 1 : hist.suppressedCount,
      activeCriticalCode: criticalCode,
    };
    return {
      shouldNotify: shouldNotify,
      suppressedByCooldown: suppressedByCooldown,
      notificationId: notificationId,
      notificationOptions: notificationOptions,
      criticalCode: criticalCode,
      cooldownRemainingMs: cooldownRemainingMs,
      nextAlertState: nextAlertState,
      evaluatedAt: nowMs,
    };
  }

  // —— §2.4 Track A 冻结契约 3：verifyRemoteWebdavHttpsContract(endpointConfig, probeResult) ——
  // 校验远端 WebDAV HTTPS 端点协议安全性（强制 https://，仅允许 127.0.0.1 / localhost / [::1] 例外走
  // http:// 供本地测试）、Basic/Bearer 凭据脱敏掩码、CORS/PROPFIND/ETag 响应头合规性及离线门禁降级
  // 模式判定。endpointConfig = { endpointUrl?, authHeader? }；probeResult = { mode?, statusCode?,
  //   etagHeaderPresent? }（probeResult 缺省 = 纯静态契约预检，etagHeaderPresent 判 true 免检）。
  // executionMode 枚举：'offline-deterministic-mock'（缺省）| 'live-https-probe'（env
  // JP_WEBDAV_LIVE_HTTPS_URL 手动真网探针）| 'loopback-chaos-fixture'（本地混沌桩）。
  // maskedEndpoint：scheme://host<:port>/path（query/fragment 剥离）；authHeaderValid 要求
  // Authorization 值匹配 Basic b64 / Bearer token 形态；diagnosticCode = 'OK' | 'ENDPOINT_INVALID' |
  // 'INSECURE_TRANSPORT' | 'AUTH_HEADER_INVALID' | 'ETAG_MISSING' | 'MODE_INVALID'。
  // 返回冻结 8 键：{ ok, isHttpsSecure, isLoopbackExemption, maskedEndpoint, authHeaderValid,
  //   etagHeaderPresent, executionMode, diagnosticCode }。
  function verifyRemoteWebdavHttpsContract(endpointConfig, probeResult) {
    const ec = endpointConfig && typeof endpointConfig === 'object' && !Array.isArray(endpointConfig) ? endpointConfig : {};
    const pr = probeResult && typeof probeResult === 'object' && !Array.isArray(probeResult) ? probeResult : {};
    let parsedUrl = null;
    try { parsedUrl = new URL(String(ec.endpointUrl || '')); } catch (_) { parsedUrl = null; }
    const isHttpFamily = !!parsedUrl && (parsedUrl.protocol === 'https:' || parsedUrl.protocol === 'http:');
    const isHttpsSecure = isHttpFamily && parsedUrl.protocol === 'https:';
    const isLoopbackExemption = isHttpFamily && parsedUrl.protocol === 'http:'
      && ['127.0.0.1', 'localhost', '[::1]', '::1'].indexOf(parsedUrl.hostname) !== -1;
    const transportOk = isHttpsSecure || isLoopbackExemption;
    const authRaw = String(ec.authHeader == null ? '' : ec.authHeader).trim();
    const authHeaderValid = /^Basic [A-Za-z0-9+/=_-]+$/.test(authRaw) || /^Bearer [^\s]+$/.test(authRaw);
    const etagHeaderPresent = pr.etagHeaderPresent === undefined ? true : pr.etagHeaderPresent === true;
    const MODES = ['offline-deterministic-mock', 'live-https-probe', 'loopback-chaos-fixture'];
    const executionMode = MODES.indexOf(pr.mode) !== -1 ? pr.mode : 'offline-deterministic-mock';
    const modeValid = !pr.mode || MODES.indexOf(pr.mode) !== -1;
    let maskedEndpoint = '';
    if (parsedUrl && isHttpFamily) {
      maskedEndpoint = parsedUrl.protocol + '//' + parsedUrl.host + parsedUrl.pathname;
    }
    let diagnosticCode = 'OK';
    if (!parsedUrl || !isHttpFamily) diagnosticCode = 'ENDPOINT_INVALID';
    else if (!transportOk) diagnosticCode = 'INSECURE_TRANSPORT';
    else if (!authHeaderValid) diagnosticCode = 'AUTH_HEADER_INVALID';
    else if (!modeValid) diagnosticCode = 'MODE_INVALID';
    else if (!etagHeaderPresent) diagnosticCode = 'ETAG_MISSING';
    const ok = !!parsedUrl && transportOk && authHeaderValid && modeValid && etagHeaderPresent;
    return {
      ok: ok,
      isHttpsSecure: isHttpsSecure,
      isLoopbackExemption: isLoopbackExemption,
      maskedEndpoint: maskedEndpoint,
      authHeaderValid: authHeaderValid,
      etagHeaderPresent: etagHeaderPresent,
      executionMode: executionMode,
      diagnosticCode: diagnosticCode,
    };
  }

  // —— §2.4 Track A 冻结契约 4：computeShardWarmupBudget(shardAccessLog, memoryState, options) ——
  // 针对 src/data/full-shards/ 138 个离线词库分片，根据高频查词 prefix 访问统计与 SW 内存水位，
  // 计算 LRU 预热与淘汰分片列表（自 SW 内联循环下沉，§5 下沉点 1）。shardAccessLog = [{ shardId?,
  //   accessedAt?, ms? }]（每次分片访问一条）；memoryState = { currentShards?: string[] }（当前缓存
  // 中的分片集合）；options = { maxCachedShards? }（缺省 SHARD_LRU_DEFAULT_MAX = 16）。
  // 排序（确定性）：命中频次降序 → 最近 accessedAt 降序 → shardId 字典序升序；hotShardsToKeep 取前
  // maxCachedShards 个；coldShardsToEvict = currentShards ∖ hotShardsToKeep（currentShards 缺省时空）。
  // estimatedMemoryKb = hotShardsToKeep.length * SHARD_ESTIMATED_KB_PER_UNIT (320)；hitRateEstimate =
  // Σhot 命中 / Σ全量命中（4 位小数，无访问记录 → 0）。
  // 返回冻结 7 键：{ ok, hotShardsToKeep, coldShardsToEvict, maxCachedShards, estimatedMemoryKb,
  //   hitRateEstimate, computedAt }。
  function computeShardWarmupBudget(shardAccessLog, memoryState, options) {
    const log = Array.isArray(shardAccessLog) ? shardAccessLog : [];
    const mem = memoryState && typeof memoryState === 'object' && !Array.isArray(memoryState) ? memoryState : {};
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const nowMs = Date.now();
    let maxCachedShards = Math.floor(Number(op.maxCachedShards));
    if (!Number.isFinite(maxCachedShards) || maxCachedShards <= 0) maxCachedShards = SHARD_LRU_DEFAULT_MAX;
    const freq = {}; const latestAt = {};
    let totalHits = 0;
    for (const rec of log) {
      if (!rec || typeof rec !== 'object') continue;
      const id = String(rec.shardId == null ? '' : rec.shardId).trim();
      if (!id) continue;
      freq[id] = (freq[id] || 0) + 1;
      totalHits++;
      const at = Math.max(0, Math.floor(Number(rec.accessedAt) || 0));
      if (!(id in latestAt) || at > latestAt[id]) latestAt[id] = at;
    }
    const ranked = Object.keys(freq).sort(function (a, b) {
      if (freq[b] !== freq[a]) return freq[b] - freq[a];
      if ((latestAt[b] || 0) !== (latestAt[a] || 0)) return (latestAt[b] || 0) - (latestAt[a] || 0);
      return a < b ? -1 : (a > b ? 1 : 0);
    });
    const hotShardsToKeep = ranked.slice(0, maxCachedShards);
    const currentShards = Array.isArray(mem.currentShards) ? mem.currentShards.map(function (s) { return String(s == null ? '' : s); }).filter(Boolean) : [];
    const hotSet = {};
    for (const h of hotShardsToKeep) hotSet[h] = true;
    const coldShardsToEvict = currentShards.filter(function (s) { return !hotSet[s]; });
    let hotHits = 0;
    for (const h of hotShardsToKeep) hotHits += freq[h];
    const hitRateEstimate = totalHits > 0 ? Math.round((hotHits / totalHits) * 10000) / 10000 : 0;
    return {
      ok: true,
      hotShardsToKeep: hotShardsToKeep,
      coldShardsToEvict: coldShardsToEvict,
      maxCachedShards: maxCachedShards,
      estimatedMemoryKb: hotShardsToKeep.length * SHARD_ESTIMATED_KB_PER_UNIT,
      hitRateEstimate: hitRateEstimate,
      computedAt: nowMs,
    };
  }

  // —— §2.4 Track A 冻结契约 5：verifyPreDeliveryScriptHygiene(scriptSource, options) ——
  // 静态扫描 scripts/pre-delivery-check.mjs 文本（处置观察项②）：核验 E2E_PORT / E2E_PROFILE /
  // NODE_MIN_TOTAL / E2E_MIN / TOTAL_MIN / SW_MAX_PHYSICAL_LINES 与代码注释中零历史陈旧端口
  // （9421~9428）残留，并核验外部备份 tar 排除配方在位。注释与代码同检（全文扫描）。
  // options = { expectedPort?（缺省 9429）, expectedRound?（缺省 29）, minTotals?（缺省
  //   { node: 5560, e2e: 450, total: 6010 }）, swMaxLines?（缺省 6550）}。
  // stalePortMatches = [{ port, count }]（9421~9428 每个出现端口的全文命中计数，零残留时为 []）；
  // constantsMatched = 六常量全部以「赋值形态」在位；tarExcludeVerified = 脚本含 releases/ 错位
  // .tar.gz 清理与 tarBytes 45~120MB 窗口逻辑；swLimitVerified = SW 行数上限常量在位且 ≤ 6600。
  // 返回冻结 8 键：{ ok, expectedPort, expectedRound, stalePortMatches, constantsMatched,
  //   tarExcludeVerified, swLimitVerified, issues }。
  function verifyPreDeliveryScriptHygiene(scriptSource, options) {
    const src = String(scriptSource == null ? '' : scriptSource);
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const expectedPort = Math.floor(Number(op.expectedPort)) > 0 ? Math.floor(Number(op.expectedPort)) : 9430;
    const expectedRound = Math.floor(Number(op.expectedRound)) > 0 ? Math.floor(Number(op.expectedRound)) : 30;
    const minTotals = op.minTotals && typeof op.minTotals === 'object' && !Array.isArray(op.minTotals)
      ? op.minTotals : { node: 5560, e2e: 450, total: 6010 };
    const swMaxLines = Math.floor(Number(op.swMaxLines)) > 0 ? Math.floor(Number(op.swMaxLines)) : 6550;
    const stalePortMatches = [];
    for (let p = 9421; p <= 9429; p++) {
      const re = new RegExp('(^|[^0-9])' + p + '([^0-9]|$)', 'g');
      const count = (src.match(re) || []).length;
      if (count > 0) stalePortMatches.push({ port: p, count: count });
    }
    const issues = [];
    for (const sp of stalePortMatches) {
      issues.push('陈旧端口残留 ' + sp.port + '（全文命中 ' + sp.count + ' 处，含注释），须全量清除并升至 ' + expectedPort);
    }
    const expectStr = {
      port: 'E2E_PORT = ' + expectedPort,
      profile: '/tmp/jpt-e2e-r' + expectedRound + '-' + expectedPort,
      node: 'NODE_MIN_TOTAL = ' + minTotals.node,
      e2e: 'E2E_MIN = ' + minTotals.e2e,
      total: 'TOTAL_MIN = ' + minTotals.total,
      sw: 'SW_MAX_PHYSICAL_LINES = ' + swMaxLines,
    };
    const constantsMatched = src.indexOf(expectStr.port) !== -1
      && src.indexOf(expectStr.profile) !== -1
      && src.indexOf(expectStr.node) !== -1
      && src.indexOf(expectStr.e2e) !== -1
      && src.indexOf(expectStr.total) !== -1;
    if (!constantsMatched) {
      for (const k of Object.keys(expectStr)) {
        if (src.indexOf(expectStr[k]) === -1) issues.push('门禁常量缺失：' + expectStr[k]);
      }
    }
    const tarExcludeVerified = src.indexOf('releases/') !== -1
      && /\.tar\.gz/.test(src)
      && (src.indexOf('45000000') !== -1 || src.indexOf('45_000_000') !== -1)
      && (src.indexOf('120000000') !== -1 || src.indexOf('120_000_000') !== -1);
    if (!tarExcludeVerified) issues.push('外部备份 tar 排除配方/45~120MB 防膨胀窗口校验逻辑未在位');
    const swLimitValue = src.match(/SW_MAX_PHYSICAL_LINES\s*=\s*(\d+)/);
    const swLimitVerified = !!swLimitValue && Number(swLimitValue[1]) === swMaxLines && Number(swLimitValue[1]) <= 6600;
    if (!swLimitVerified) issues.push('SW 行数上限常量 SW_MAX_PHYSICAL_LINES 缺失或不等于 ' + swMaxLines);
    return {
      ok: stalePortMatches.length === 0 && constantsMatched && tarExcludeVerified && swLimitVerified,
      expectedPort: expectedPort,
      expectedRound: expectedRound,
      stalePortMatches: stalePortMatches,
      constantsMatched: constantsMatched,
      tarExcludeVerified: tarExcludeVerified,
      swLimitVerified: swLimitVerified,
      issues: issues,
    };
  }

  // —— Round28 裁决一收紧：verifyLoopbackProbeReceipt(receipts, expectedSeqs, options) ——
  // 混沌演练双端因果对账：页面内 fetch('http://127.0.0.1:<port>/webdav/vocab.json?probeSeq=<token>')
  // 即便被 Chromium 明文回环截断抛网络错误，本地混沌服务器必须实收该 <token> 请求并递增计数。
  // receipts = [{ probeSeq, receivedAt?, path? }]（服务端实收回执，由混沌服务器采集）；
  // expectedSeqs = string | number | Array（页侧发出的序列号 token 集合）；options = { minReceiptCount? }。
  // receiptVerified = 每个期望序列号均有 ≥1 条实收回执；ok = receiptVerified && 服务端实收总数 ≥
  // minReceiptCount（缺省 = expectedSeqs 数量）。missingSeqs / duplicateSeqs 输出缺口与重复 token。
  // 返回 6 键：{ ok, serverReceivedProbeCount, missingSeqs, duplicateSeqs, receiptVerified, issues }。
  function verifyLoopbackProbeReceipt(receipts, expectedSeqs, options) {
    const rc = Array.isArray(receipts) ? receipts : [];
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    const expected = Array.isArray(expectedSeqs) ? expectedSeqs : [expectedSeqs];
    const expectedTokens = expected.map(function (s) { return String(s == null ? '' : s); }).filter(Boolean);
    const receivedBySeq = {};
    let serverReceivedProbeCount = 0;
    for (const r of rc) {
      if (!r || typeof r !== 'object') continue;
      const seq = String(r.probeSeq == null ? '' : r.probeSeq);
      if (!seq) continue;
      receivedBySeq[seq] = (receivedBySeq[seq] || 0) + 1;
      serverReceivedProbeCount++;
    }
    const missingSeqs = expectedTokens.filter(function (t) { return !(t in receivedBySeq); });
    const duplicateSeqs = expectedTokens.filter(function (t) { return (receivedBySeq[t] || 0) > 1; });
    const minReceiptCount = Math.max(1, Math.floor(Number(op.minReceiptCount) || expectedTokens.length));
    const receiptVerified = missingSeqs.length === 0 && expectedTokens.length > 0;
    const issues = [];
    for (const m of missingSeqs) issues.push('序列号回执缺失：' + m + '（服务端未实收该 probeSeq，断连假阳性放行拦截）');
    if (serverReceivedProbeCount < minReceiptCount) {
      issues.push('服务端实收请求数 ' + serverReceivedProbeCount + ' < 期望下限 ' + minReceiptCount);
    }
    return {
      ok: receiptVerified && serverReceivedProbeCount >= minReceiptCount,
      serverReceivedProbeCount: serverReceivedProbeCount,
      missingSeqs: missingSeqs,
      duplicateSeqs: duplicateSeqs,
      receiptVerified: receiptVerified,
      issues: issues,
    };
  }

  // —— §2.4 Track A：dispatchSyncAlarmAndNotify(alarmEvent, stateSnapshot, deps) ——
  // chrome.alarms.onAlarm 薄委托纯逻辑（§5 下沉点 2）：SW 侧 1 行调用，传入 chrome.alarms /
  // chrome.notifications / chrome.storage.local 回调。处理范围：
  //   ① alarm.name !== SYNC_AUTO_ALARM_NAME → { handled:false }（'jp-remind' / 'jp-webdav-auto-sync' /
  //      'jp-sync-retry-backoff' 等既有闹钟原路透传，行为零改动）；
  //   ② autoSchedule.enabled !== true → { handled:false, reason:'AUTO_SYNC_DISABLED' }；
  //   ③ 判定 shouldRunReconcile：位图非零或距 lastAutoSyncAt 超过 intervalMinutes（或 deps.forceReconcile）
  //      → 调 deps.runReconcile({ trigger:'alarm', dirtyBucketMask })（同步/Promise 双形态透传）；
  //   ④ 对账后按 telemetry 评估 critical 告警（evaluateSyncCriticalNotification）：shouldNotify →
  //      deps.notify(notificationId, notificationOptions)；suppressedByCooldown 或已告警 →
  //      deps.persistAlertState(nextAlertState)（30min 冷却防抖落盘）；
  //   ⑤ 维护 autoSchedule：lastAutoSyncAt / consecutiveSkips / lastDigest / updatedAt →
  //      deps.persistAutoSchedule(nextConfig)。
  // deps = { runReconcile?, notify?, persistAlertState?, persistAutoSchedule?, nowMs?, forceReconcile? }。
  // 返回（非冻结，测试面）：{ handled, alarmName?, reason?, shouldRunReconcile?, reconcileOutcome?,
  //   notification?, nextAlertState?, nextAutoSchedule?, dispatchedAt? }；Promise 入参 → Promise 返回。
  function dispatchSyncAlarmAndNotify(alarmEvent, stateSnapshot, deps) {
    const alarm = alarmEvent && typeof alarmEvent === 'object' ? alarmEvent : {};
    const snap = stateSnapshot && typeof stateSnapshot === 'object' && !Array.isArray(stateSnapshot) ? stateSnapshot : {};
    const d = deps && typeof deps === 'object' && !Array.isArray(deps) ? deps : {};
    const nowMs = Math.max(0, Math.floor(Number(d.nowMs) || Date.now()));
    const dispatchedAt = nowMs;
    if (String(alarm.name || '') !== SYNC_AUTO_ALARM_NAME) {
      return { handled: false, reason: 'NOT_AUTO_SYNC_ALARM', dispatchedAt: dispatchedAt };
    }
    const autoSchedule = r28NormalizeAutoScheduleConfig(snap.autoSchedule);
    if (autoSchedule.enabled !== true && d.forceReconcile !== true) {
      return { handled: false, reason: 'AUTO_SYNC_DISABLED', dispatchedAt: dispatchedAt };
    }
    const intervalMs = autoSchedule.intervalMinutes * 60 * 1000;
    const dueByInterval = autoSchedule.lastAutoSyncAt <= 0 || (nowMs - autoSchedule.lastAutoSyncAt) >= intervalMs;
    const shouldRunReconcile = autoSchedule.dirtyBucketMask !== 0 || dueByInterval || d.forceReconcile === true;
    const safeCall = function (fn) {
      if (typeof fn !== 'function') return null;
      try { return fn.apply(null, Array.prototype.slice.call(arguments, 1)); } catch (_) { return null; }
    };
    const finishWith = function (reconcileOutcome, telemetry) {
      const crit = evaluateSyncCriticalNotification(telemetry || snap.telemetry || {}, snap.alertHistory, { nowMs: nowMs });
      let notified = false;
      if (crit.shouldNotify) {
        safeCall(d.notify, crit.notificationId, crit.notificationOptions);
        notified = true;
        safeCall(d.persistAlertState, crit.nextAlertState);
      } else if (crit.suppressedByCooldown) {
        safeCall(d.persistAlertState, crit.nextAlertState);
      }
      const nextAutoSchedule = Object.assign({}, autoSchedule, {
        lastAutoSyncAt: shouldRunReconcile ? nowMs : autoSchedule.lastAutoSyncAt,
        consecutiveSkips: shouldRunReconcile ? 0 : autoSchedule.consecutiveSkips + 1,
        lastDigest: reconcileOutcome && reconcileOutcome.reconcileDigest != null ? String(reconcileOutcome.reconcileDigest) : autoSchedule.lastDigest,
        updatedAt: nowMs,
      });
      safeCall(d.persistAutoSchedule, nextAutoSchedule);
      return {
        handled: true,
        alarmName: SYNC_AUTO_ALARM_NAME,
        shouldRunReconcile: shouldRunReconcile,
        reconcileOutcome: reconcileOutcome,
        notification: crit,
        notified: notified,
        nextAlertState: crit.nextAlertState,
        nextAutoSchedule: nextAutoSchedule,
        dispatchedAt: dispatchedAt,
      };
    };
    if (!shouldRunReconcile) return finishWith(null, snap.telemetry || {});
    const reconcileResult = safeCall(d.runReconcile, { trigger: 'alarm', dirtyBucketMask: autoSchedule.dirtyBucketMask });
    if (reconcileResult && typeof reconcileResult.then === 'function') {
      return reconcileResult.then(function (res) {
        return finishWith(res || null, (res && res.telemetry) || snap.telemetry || {});
      }, function () {
        return finishWith({ ok: false }, snap.telemetry || {});
      });
    }
    return finishWith(reconcileResult || null, (reconcileResult && reconcileResult.telemetry) || snap.telemetry || {});
  }

  // ===================== Round29（v1.7.9 · Track A §3.2）同步纵深与门槛常量单一来源化冻结契约 =====================

  // —— Round29/30 §3.2 冻结常量 ——
  // 门槛单一来源协议版本（GET_SYNC_STATUS 响应 gateRegistryVersion 与注册表 registryVersion 共用）
  const GATE_SSOT_REGISTRY_VERSION = 'r30-gate-ssot-v1';

  // Round29 内部辅助：深度冻结（注册表一次性构建后不可变，防运行期篡改漂移）
  function r29DeepFreeze(obj) {
    if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
      Object.freeze(obj);
      for (const k of Object.keys(obj)) r29DeepFreeze(obj[k]);
    }
    return obj;
  }

  // Round29 内部辅助：逐轮权威套件门槛字典（与架构方案 §4.1 逐套递增门槛表逐字对齐；
  // 键 = 套件相对路径，值 = 该轮 pre-delivery-check SUITES min 冻结口径）
  const R28_SUITE_MINS = Object.freeze({
    'test/sw-lookup.test.mjs': 39,
    'test/sw-load.test.js': 65,
    'test/smoke-real.mjs': 13,
    'test/smoke-study.mjs': 36,
    'test/smoke-decks-ui.mjs': 54,
    'test/test-study.mjs': 68,
    'test/test-decks.mjs': 25,
    'test/test-practice.mjs': 128,
    'test/test-reminder.mjs': 19,
    'test/test-romaji.mjs': 34,
    'test/test-storage-tags.mjs': 55,
    'test/test-content-vertical.mjs': 54,
    'test/test-practice-output.mjs': 75,
    'test/test-sync-audio.mjs': 1635,
    'test/test-video-adapter.mjs': 1530,
    'test/test-syntax-audio-ui.mjs': 1356,
  });
  const R29_SUITE_MINS = Object.freeze({
    'test/sw-lookup.test.mjs': 39,
    'test/sw-load.test.js': 70,
    'test/smoke-real.mjs': 13,
    'test/smoke-study.mjs': 36,
    'test/smoke-decks-ui.mjs': 54,
    'test/test-study.mjs': 68,
    'test/test-decks.mjs': 25,
    'test/test-practice.mjs': 128,
    'test/test-reminder.mjs': 19,
    'test/test-romaji.mjs': 34,
    'test/test-storage-tags.mjs': 55,
    'test/test-content-vertical.mjs': 54,
    'test/test-practice-output.mjs': 75,
    'test/test-sync-audio.mjs': 1745,
    'test/test-video-adapter.mjs': 1660,
    'test/test-syntax-audio-ui.mjs': 1480,
  });

  const R30_GATE_SSOT_REGISTRY_VERSION = 'r30-gate-ssot-v1';
  const R30_SUITE_MINS = Object.freeze({
    'test/sw-lookup.test.mjs': 39,
    'test/sw-load.test.js': 70,
    'test/smoke-real.mjs': 13,
    'test/smoke-study.mjs': 36,
    'test/smoke-decks-ui.mjs': 54,
    'test/test-study.mjs': 68,
    'test/test-decks.mjs': 25,
    'test/test-practice.mjs': 128,
    'test/test-reminder.mjs': 19,
    'test/test-romaji.mjs': 34,
    'test/test-storage-tags.mjs': 55,
    'test/test-content-vertical.mjs': 54,
    'test/test-practice-output.mjs': 75,
    'test/test-sync-audio.mjs': 1745,
    'test/test-video-adapter.mjs': 1660,
    'test/test-syntax-audio-ui.mjs': 1480,
  });

  // Round29/30 权威门槛基线注册表（Round 28/29 历史轮 + Round 30 v1.8.0 本轮注册；deep-freeze 后只读）
  const ROUND_GATE_BASELINE_REGISTRIES = r29DeepFreeze({
    28: {
      round: 28,
      version: '1.7.8',
      registryVersion: 'r28-gate-ssot-legacy',
      nodeMinTotal: 5190,
      e2eMin: 420,
      totalMin: 5610,
      e2ePort: 9428,
      e2eProfile: '/tmp/jpt-e2e-r28-9428',
      swGateMaxLines: 6550,
      swHardMaxLines: 6600,
      zipMinBytes: 45000000,
      tarMaxBytes: 120000000,
      suiteMins: R28_SUITE_MINS,
    },
    29: {
      round: 29,
      version: '1.7.9',
      registryVersion: 'r29-gate-ssot-v1',
      nodeMinTotal: 5560,
      e2eMin: 450,
      totalMin: 6010,
      e2ePort: 9429,
      e2eProfile: '/tmp/jpt-e2e-r29-9429',
      swGateMaxLines: 6550,
      swHardMaxLines: 6600,
      zipMinBytes: 45000000,
      tarMaxBytes: 120000000,
      suiteMins: R29_SUITE_MINS,
    },
    30: {
      round: 30,
      version: '2.0.0',
      registryVersion: GATE_SSOT_REGISTRY_VERSION,
      nodeMinTotal: 5560,
      e2eMin: 450,
      totalMin: 6010,
      e2ePort: 9430,
      e2eProfile: '/tmp/jpt-e2e-r30-9430',
      swGateMaxLines: 6550,
      swHardMaxLines: 6600,
      zipMinBytes: 45000000,
      tarMaxBytes: 120000000,
      suiteMins: R30_SUITE_MINS,
    },
  });

  // —— §3.2 Track A 冻结契约辅助：getRoundGateBaselineRegistry(round = 30) ——
  // 返回该轮权威门槛常量字典（深度冻结只读），供 scripts/pre-delivery-check.mjs 与各测试套件
  // 直接读取或对拍；round 仅支持 28（v1.7.8 历史基线）、29（v1.7.9）与 30（v1.8.0 本轮），未知轮次返回 null。
  function getRoundGateBaselineRegistry(round) {
    const r = Math.floor(Number(round));
    if (!Number.isFinite(r)) return ROUND_GATE_BASELINE_REGISTRIES[30] || null;
    return ROUND_GATE_BASELINE_REGISTRIES[r] || null;
  }

  // —— §3.2 Track A 冻结契约 1：verifyGateThresholdSingleSource(options)（回应 OBS-29 ③）——
  // 门槛常量单一来源一致性校验：逐项比对传入配置与 getRoundGateBaselineRegistry 权威注册表，
  // 终结历轮「门禁常量多处人工同步遗漏」漂移。options = { round?=30, manifestVersion?,
  //   dictCoreVersion?, exportLibVersion?, swFallbackVersion?, nodeMinTotal?, e2eMin?, totalMin?,
  //   e2ePort?, swMaxGateLines?, suiteMins? }。
  // 判定纪律（只升不降）：① versionAligned —— 任一已提供版本位（manifest/dictCore/exportLib/swFallback）
  // 不等于注册表 version 即 false；② thresholdsAligned —— nodeMinTotal/e2eMin/totalMin 任一已提供且
  // 低于注册表（或非法非数值）即 false；swMaxGateLines 已提供且 ≠ 注册表 swGateMaxLines 亦 false
  //（行数上限须逐字对齐）；③ portAligned —— e2ePort 已提供且 ≠ 注册表 e2ePort 即 false；④ 套件门槛
  // —— suiteMins 逐键比对：低于注册表或未知套件键计 drift（高于注册表视为有意升档放行），
  // suiteMinDriftCount = 套件维度漂移键数。全部违规明细字符串推入 driftedKeys；ok = 四维全对齐。
  // options 非对象（含数组/null）→ 安全返回 9 键默认失败态（ok:false，零对账执行）。
  // 返回冻结 9 键：{ ok, round, registryVersion, versionAligned, thresholdsAligned, portAligned,
  //   suiteMinDriftCount, driftedKeys, summary }。
  function verifyGateThresholdSingleSource(options) {
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : null;
    if (!op) {
      return {
        ok: false,
        round: 30,
        registryVersion: GATE_SSOT_REGISTRY_VERSION,
        versionAligned: false,
        thresholdsAligned: false,
        portAligned: false,
        suiteMinDriftCount: 0,
        driftedKeys: ['options 非法（须为对账配置对象）'],
        summary: '非法入参安全兜底：未执行任何对账（ok:false 默认态）',
      };
    }
    const reqRound = Math.floor(Number(op.round)) > 0 ? Math.floor(Number(op.round)) : 30;
    const reg = getRoundGateBaselineRegistry(reqRound);
    if (!reg) {
      return {
        ok: false,
        round: reqRound,
        registryVersion: '',
        versionAligned: false,
        thresholdsAligned: false,
        portAligned: false,
        suiteMinDriftCount: 0,
        driftedKeys: ['round=' + reqRound + ' 无权威门槛注册表（合法 round：28/29/30）'],
        summary: 'Round ' + reqRound + ' 未注册权威门槛基线，单一来源对账中止（ok:false）',
      };
    }
    const driftedKeys = [];
    // ① 版本位对齐（任一已提供版本 ≠ 注册表 version → drift）
    let versionAligned = true;
    const VERSION_KEYS = ['manifestVersion', 'dictCoreVersion', 'exportLibVersion', 'swFallbackVersion'];
    let versionChecked = 0;
    for (const vk of VERSION_KEYS) {
      if (op[vk] == null) continue;
      versionChecked++;
      if (String(op[vk]) !== reg.version) {
        versionAligned = false;
        driftedKeys.push(vk + '=' + String(op[vk]) + '≠' + reg.version);
      }
    }
    // ② 门槛对齐（只升不降：已提供且低于注册表 / 非法 → drift；行数上限须逐字相等）
    let thresholdsAligned = true;
    const THRESHOLD_KEYS = ['nodeMinTotal', 'e2eMin', 'totalMin'];
    for (const tk of THRESHOLD_KEYS) {
      if (op[tk] == null) continue;
      const n = Number(op[tk]);
      if (!Number.isFinite(n) || n < reg[tk]) {
        thresholdsAligned = false;
        driftedKeys.push(tk + '=' + String(op[tk]) + '<' + reg[tk]);
      }
    }
    if (op.swMaxGateLines != null) {
      const n = Number(op.swMaxGateLines);
      if (!Number.isFinite(n) || Math.floor(n) !== reg.swGateMaxLines) {
        thresholdsAligned = false;
        driftedKeys.push('swMaxGateLines=' + String(op.swMaxGateLines) + '≠' + reg.swGateMaxLines);
      }
    }
    // ③ 端口对齐（须逐字相等）
    let portAligned = true;
    if (op.e2ePort != null) {
      const n = Number(op.e2ePort);
      if (!Number.isFinite(n) || Math.floor(n) !== reg.e2ePort) {
        portAligned = false;
        driftedKeys.push('e2ePort=' + String(op.e2ePort) + '≠' + reg.e2ePort);
      }
    }
    // ④ 套件门槛逐键对齐（低于注册表或未知键 → drift；高于注册表视为有意升档放行）
    let suiteMinDriftCount = 0;
    const suiteMins = op.suiteMins && typeof op.suiteMins === 'object' && !Array.isArray(op.suiteMins) ? op.suiteMins : null;
    if (suiteMins) {
      for (const k of Object.keys(suiteMins)) {
        const v = Number(suiteMins[k]);
        if (!(k in reg.suiteMins)) {
          suiteMinDriftCount++;
          driftedKeys.push('suiteMins.' + k + '=未知套件键（不在 Round' + reqRound + ' 注册表）');
        } else if (!Number.isFinite(v) || v < reg.suiteMins[k]) {
          suiteMinDriftCount++;
          driftedKeys.push('suiteMins.' + k + '=' + String(suiteMins[k]) + '<' + reg.suiteMins[k]);
        }
      }
    }
    const ok = versionAligned && thresholdsAligned && portAligned && suiteMinDriftCount === 0;
    const summary = ok
      ? 'Round' + reqRound + ' 门槛单一来源对账：版本 ✓（' + versionChecked + ' 位） / 门槛 ✓ / 端口 ✓ / 套件漂移 0'
      : 'Round' + reqRound + ' 门槛单一来源对账：漂移 ' + driftedKeys.length + ' 处（套件维度 ' + suiteMinDriftCount + '），须对齐注册表后重试';
    return {
      ok: ok,
      round: reqRound,
      registryVersion: reg.registryVersion,
      versionAligned: versionAligned,
      thresholdsAligned: thresholdsAligned,
      portAligned: portAligned,
      suiteMinDriftCount: suiteMinDriftCount,
      driftedKeys: driftedKeys,
      summary: summary,
    };
  }

  // Round29 内部辅助：jpMediaSyncOutbox 存储读数归一（任意形态 → 条目数组）。
  // 数组 → 逐元素保留对象条目；单个对象（player.js 持久化的出站载荷形态）→ 单元素数组；
  // 其余（null / 原始类型）→ []。不抛错、不修改原对象。
  function r29NormalizeOutboxEntries(raw) {
    if (Array.isArray(raw)) {
      return raw.filter(function (e) { return !!e && typeof e === 'object' && !Array.isArray(e); });
    }
    if (raw && typeof raw === 'object') return [raw];
    return [];
  }

  // Round29 内部辅助：出站条目归一（id / hlc / updatedAt 三读取面；缺 id 条目以 anon-<idx> 合成
  // 标识保证可回放可追踪，永不匹配远端确认向量）
  function r29NormalizeOutboxEntry(e, idx) {
    const id = String(e.id != null ? e.id : (e.syncId != null ? e.syncId : '')).trim() || ('anon-' + idx);
    const hlcRaw = e.hlc != null ? e.hlc : (e.outboundHlc != null ? e.outboundHlc : null);
    const hlc = (typeof hlcRaw === 'string' && hlcRaw.trim()) ? hlcRaw.trim() : (typeof hlcRaw === 'number' && Number.isFinite(hlcRaw) ? hlcRaw : null);
    const updatedAt = Math.max(0, Math.floor(Number(e.updatedAt) || 0));
    return { id: id, hlc: hlc, updatedAt: updatedAt };
  }

  // Round29 内部辅助：远端确认向量取值归一（数值时间戳 / HLC packed 字符串 / { hlc?|ackHlc?, ackedAt?|at? } 对象）
  function r29AckValueOf(v) {
    if (v == null) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (v && typeof v === 'object') {
      const h = v.hlc != null ? v.hlc : (v.ackHlc != null ? v.ackHlc : null);
      if (typeof h === 'string' && h.trim()) return h.trim();
      if (typeof h === 'number' && Number.isFinite(h)) return h;
      const at = v.ackedAt != null ? v.ackedAt : (v.at != null ? v.at : null);
      if (typeof at === 'number' && Number.isFinite(at)) return at;
    }
    return null;
  }

  // —— §3.2 Track A 冻结契约 2：reconcileMediaSyncOutboxRollback(outboxEntries, remoteAckVector, options)
  // （回应总结 §4.4.5：jpMediaSyncOutbox fire-and-forget 断连回滚窗口防护）——
  // 对断连重连后的媒体同步出站条目执行基于远端确认水位（remoteAckVector）与 updatedAt + HLC 因果序的
  // 幂等去重与回滚保护，纯计算零副作用（不写存储、不删条目，只产出处置清单）。outboxEntries =
  // [{ id?|syncId?, hlc?|outboundHlc?, updatedAt? }]（数组；缺 id 条目以 anon-<idx> 合成标识保留回放）；
  // remoteAckVector = Record<id, number | 'wall:counter:node' | { hlc?|ackHlc?, ackedAt?|at? }>（远端
  // 已确认水位）；options = { maxRollbackWindowMs?（缺省 120000）, nowMs?（缺省 Date.now()） }。
  // 处置规则（确定性）：① 远端确认 ≥ 条目因果位（compareHlcTimestamps 双 HLC 全序；纯数值回退
  // ackedAt ≥ updatedAt）→ 已提交剥离（committedCount）；② 未提交且因果低于已确认全局水位下限
  //（双端均携带 HLC 时才判因果倒挂；纯数值模式不做倒挂判定）→ 安全回滚（rolledBackIds）；
  // ③ 未提交且窗口内（nowMs - updatedAt ≤ maxRollbackWindowMs）→ 待重放（replayQueue）；
  // ④ 未提交且超窗或无时间戳 → 陈旧丢弃（staleDroppedIds）。causalFloorHlc = 已确认全局水位下限
  //（无确认时 ''）；guardStatus 三态：rolledBackIds 非空 → 'rollback-guarded'；有任一处置动作
  //（committed/replay/stale）→ 'reconciled'；空出站 → 'clean'。
  // 返回冻结 8 键：{ ok, totalEntries, committedCount, replayQueue, rolledBackIds, staleDroppedIds,
  //   causalFloorHlc, guardStatus }。
  function reconcileMediaSyncOutboxRollback(outboxEntries, remoteAckVector, options) {
    const entriesRaw = r29NormalizeOutboxEntries(outboxEntries);
    const op = options && typeof options === 'object' && !Array.isArray(options) ? options : {};
    if (outboxEntries != null && !Array.isArray(outboxEntries) && typeof outboxEntries !== 'object') {
      // 非法入参（原始类型）安全兜底：8 键默认失败态
      return { ok: false, totalEntries: 0, committedCount: 0, replayQueue: [], rolledBackIds: [], staleDroppedIds: [], causalFloorHlc: '', guardStatus: 'clean' };
    }
    const ackVector = remoteAckVector && typeof remoteAckVector === 'object' && !Array.isArray(remoteAckVector) ? remoteAckVector : {};
    const nowMs = Math.max(0, Math.floor(Number(op.nowMs) || Date.now()));
    let maxRollbackWindowMs = Math.floor(Number(op.maxRollbackWindowMs));
    if (!Number.isFinite(maxRollbackWindowMs) || maxRollbackWindowMs < 0) maxRollbackWindowMs = 120000;
    const entries = entriesRaw.map(function (e, i) { return r29NormalizeOutboxEntry(e, i); });
    // 已确认全局水位下限（取确认向量中因果序最大者；HLC 与纯数值不可共比时数值退化处理）
    let floorHlc = null;
    let floorNum = null;
    for (const k of Object.keys(ackVector)) {
      const v = r29AckValueOf(ackVector[k]);
      if (v == null) continue;
      if (typeof v === 'number') {
        floorNum = floorNum == null ? v : Math.max(floorNum, v);
      } else if (floorHlc == null || compareHlcTimestamps(v, floorHlc) > 0) {
        floorHlc = v;
      }
    }
    const causalFloorHlc = floorHlc != null ? String(floorHlc) : (floorNum != null ? String(floorNum) : '');
    let committed = 0;
    const replayQueue = [];
    const rolledBackIds = [];
    const staleDroppedIds = [];
    for (const en of entries) {
      const ack = Object.prototype.hasOwnProperty.call(ackVector, en.id) ? r29AckValueOf(ackVector[en.id]) : null;
      // ① 幂等剥离：远端确认因果位 ≥ 条目因果位（HLC 全序优先；缺 HLC 回退 updatedAt 数值序）
      let isCommitted = false;
      if (ack != null && en.hlc != null && typeof ack === 'string' && typeof en.hlc === 'string') {
        isCommitted = compareHlcTimestamps(ack, en.hlc) >= 0;
      } else if (ack != null && typeof ack === 'number' && en.updatedAt > 0) {
        isCommitted = ack >= en.updatedAt;
      }
      if (isCommitted) { committed++; continue; }
      // ② 因果倒挂安全回滚：双端均携带 HLC 字符串且条目因果位严格低于已确认全局水位下限
      if (floorHlc != null && typeof en.hlc === 'string' && compareHlcTimestamps(en.hlc, floorHlc) < 0) {
        rolledBackIds.push(en.id);
        continue;
      }
      // ③/④ 窗口内待重放 / 超窗（或无时间戳）陈旧丢弃
      if (en.updatedAt > 0 && (nowMs - en.updatedAt) <= maxRollbackWindowMs) {
        replayQueue.push(en.id);
      } else {
        staleDroppedIds.push(en.id);
      }
    }
    const guardStatus = rolledBackIds.length > 0 ? 'rollback-guarded'
      : (committed > 0 || replayQueue.length > 0 || staleDroppedIds.length > 0) ? 'reconciled' : 'clean';
    return {
      ok: true,
      totalEntries: entries.length,
      committedCount: committed,
      replayQueue: replayQueue,
      rolledBackIds: rolledBackIds,
      staleDroppedIds: staleDroppedIds,
      causalFloorHlc: causalFloorHlc,
      guardStatus: guardStatus,
    };
  }

  // —— §3.2 Track A 冻结契约 3：evaluateBackupStorageWatermarkAudit(backupEntries, releaseEntries, policy)
  // （回应总结 §4.4.4：备份磁盘水位审计评估）——
  // 对外部备份目录与 releases/ 目录条目做纯计算水位分级，零副作用（绝不删除任何历史合规备份）。
  // backupEntries / releaseEntries = [{ fileName?|name?, sizeBytes?|bytes? }]（非对象条目跳过）；
  // policy = { maxBackupsTotalBytes?（缺省 5368709120 = 5 GiB）, maxSingleTarBytes?（缺省
  //   120000000 = 120 MB）, minSingleZipBytes?（缺省 45000000 = 45 MB） }。
  // 判定规则：① oversizedTarIds —— 备份目录中 .tar.gz 且 sizeBytes ≥ maxSingleTarBytes 的膨胀包；
  // ② misplacedInReleases —— releases/ 目录中的 .tar.gz 错位残留，以及 < minSingleZipBytes 的
  // .zip 残桩（合规命名 zip 体积异常同样判残留）；③ pruneCandidateIds —— oversizedTarIds 全集
  //（同集双语义：violation 明细 + 供 v1.8.0 人工确认清理的候选清单）；④ watermarkGrade 三档 ——
  // critical = 总量超 maxBackupsTotalBytes 或存在膨胀包 / 错位残留；healthy = 零违规且总量
  // ≤ 50% 预算；elevated = 其余（总量偏高但未越限且零违规）。ok = 零违规且总量未越限。
  // 返回冻结 7 键：{ ok, backupCount, totalBackupBytes, oversizedTarIds, misplacedInReleases,
  //   pruneCandidateIds, watermarkGrade }。
  function evaluateBackupStorageWatermarkAudit(backupEntries, releaseEntries, policy) {
    const pl = policy && typeof policy === 'object' && !Array.isArray(policy) ? policy : {};
    const backupList = (Array.isArray(backupEntries) ? backupEntries : []).filter(function (e) {
      return !!e && typeof e === 'object' && !Array.isArray(e);
    });
    const releaseList = (Array.isArray(releaseEntries) ? releaseEntries : []).filter(function (e) {
      return !!e && typeof e === 'object' && !Array.isArray(e);
    });
    let maxBackupsTotalBytes = Math.floor(Number(pl.maxBackupsTotalBytes));
    if (!Number.isFinite(maxBackupsTotalBytes) || maxBackupsTotalBytes <= 0) maxBackupsTotalBytes = 5368709120;
    let maxSingleTarBytes = Math.floor(Number(pl.maxSingleTarBytes));
    if (!Number.isFinite(maxSingleTarBytes) || maxSingleTarBytes <= 0) maxSingleTarBytes = 120000000;
    let minSingleZipBytes = Math.floor(Number(pl.minSingleZipBytes));
    if (!Number.isFinite(minSingleZipBytes) || minSingleZipBytes <= 0) minSingleZipBytes = 45000000;
    const nameOf = function (e) { return String(e.fileName != null ? e.fileName : (e.name != null ? e.name : '')).trim(); };
    const sizeOf = function (e) { const n = Number(e.sizeBytes != null ? e.sizeBytes : e.bytes); return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0; };
    let totalBackupBytes = 0;
    const oversizedTarIds = [];
    for (const e of backupList) {
      const size = sizeOf(e);
      totalBackupBytes += size;
      const name = nameOf(e);
      if (/\.tar\.gz$/.test(name) && size >= maxSingleTarBytes) oversizedTarIds.push(name);
    }
    const misplacedInReleases = [];
    for (const e of releaseList) {
      const name = nameOf(e);
      const size = sizeOf(e);
      if (!name) continue;
      if (/\.tar\.gz$/.test(name) || (/\.zip$/.test(name) && size < minSingleZipBytes)) misplacedInReleases.push(name);
    }
    const pruneCandidateIds = oversizedTarIds.slice();
    const overBudget = totalBackupBytes > maxBackupsTotalBytes;
    const hasViolation = oversizedTarIds.length > 0 || misplacedInReleases.length > 0 || overBudget;
    const watermarkGrade = hasViolation ? 'critical'
      : (totalBackupBytes <= Math.floor(maxBackupsTotalBytes / 2) ? 'healthy' : 'elevated');
    return {
      ok: !hasViolation,
      backupCount: backupList.length,
      totalBackupBytes: totalBackupBytes,
      oversizedTarIds: oversizedTarIds,
      misplacedInReleases: misplacedInReleases,
      pruneCandidateIds: pruneCandidateIds,
      watermarkGrade: watermarkGrade,
    };
  }

  // ===================== Round30（v1.8.0）紧凑形态学分词 · 五段文语/直播约音还原 · 送假名剥离 · 四态注音 · Roll-up 增量对齐 · Anki 富制卡 =====================

  // —— 1. 活用形还原规则表（v1.9.0 重构：带词性类别校验 + 完整五段连用/意志/假定/口语约音 + 频率择优）——
  // 规则元祖：[suffix, replacements[], reqPos?]；reqPos 防止活用还原误撞名词/数词（如 します→知る、してる→質、やっとく→八つ）
  // reqPos 取值：'v1'(一段) | 'v5'(五段) | 'vs'(サ变/动名) | 'vk'(カ变) | 'v'(任意动词) | 'adj-i'(い形) | 'adj-na'(な形/名) | 'v-adj' | 'any'
  const GODAN_RENYO_COLS = [
    ['き', 'く'], ['ぎ', 'ぐ'], ['し', 'す'], ['ち', 'つ'],
    ['に', 'ぬ'], ['び', 'ぶ'], ['み', 'む'], ['り', 'る'], ['い', 'う'],
  ];
  const GODAN_RENYO_TAILS = [
    'ませんでした', 'ません', 'ました', 'ましょう', 'ます', 'なさい',
    'たくなかった', 'たくない', 'たかった', 'たく', 'たい',
    'すぎなかった', 'すぎる', 'すぎた', 'すぎて', 'すぎ',
    'そうだった', 'そうで', 'そうに', 'そうな', 'そうだ', 'そう',
    'ながらも', 'ながら', 'つつ',
  ];
  const _deinflectRaw = [
    // 特殊高优：行く（唯一促音便 く 动词）+ 来る + する
    ['行っちゃった', ['行く'], 'v5'], ['行っちゃう', ['行く'], 'v5'],
    ['いっちゃった', ['いく'], 'v5'], ['いっちゃう', ['いく'], 'v5'],
    ['行っといた', ['行く'], 'v5'], ['行っとく', ['行く'], 'v5'], ['行っといて', ['行く'], 'v5'], ['行っとけ', ['行く'], 'v5'],
    ['行ってた', ['行く'], 'v5'], ['行ってる', ['行く'], 'v5'], ['行ってない', ['行く'], 'v5'],
    ['行って', ['行く'], 'v5'], ['行った', ['行く'], 'v5'], ['行ったり', ['行く'], 'v5'],
    ['来ませんでした', ['来る'], 'vk'], ['来ません', ['来る'], 'vk'], ['来ました', ['来る'], 'vk'], ['来ましょう', ['来る'], 'vk'], ['来ます', ['来る'], 'vk'],
    ['来なかった', ['来る'], 'vk'], ['来ない', ['来る'], 'vk'], ['来なきゃ', ['来る'], 'vk'], ['来なくちゃ', ['来る'], 'vk'],
    ['来られる', ['来る'], 'vk'], ['来させる', ['来る'], 'vk'], ['来よう', ['来る'], 'vk'], ['来れば', ['来る'], 'vk'], ['来い', ['来る'], 'vk'],
    ['来ず', ['来る'], 'vk'], ['来ざる', ['来る'], 'vk'], ['来ずに', ['来る'], 'vk'], ['来ん', ['来る'], 'vk'],
    ['きませんでした', ['くる'], 'vk'], ['きません', ['くる'], 'vk'], ['きました', ['くる'], 'vk'], ['きましょう', ['くる'], 'vk'], ['きます', ['くる'], 'vk'],
    ['こなかった', ['くる'], 'vk'], ['こない', ['くる'], 'vk'], ['こなきゃ', ['くる'], 'vk'], ['こなくちゃ', ['くる'], 'vk'],
    ['こられる', ['くる'], 'vk'], ['こさせる', ['くる'], 'vk'], ['こよう', ['くる'], 'vk'], ['くれば', ['くる'], 'vk'],
    ['こず', ['くる'], 'vk'], ['こざる', ['くる'], 'vk'], ['こずに', ['くる'], 'vk'], ['こん', ['くる'], 'vk'],
    ['しませんでした', ['する', ''], 'vs'], ['しません', ['する', ''], 'vs'], ['しました', ['する', ''], 'vs'], ['しましょう', ['する', ''], 'vs'], ['します', ['する', ''], 'vs'],
    ['しなかった', ['する', ''], 'vs'], ['しない', ['する', ''], 'vs'], ['しなきゃ', ['する', ''], 'vs'], ['しなくちゃ', ['する', ''], 'vs'], ['しねえ', ['する', ''], 'vs'], ['しねー', ['する', ''], 'vs'],
    ['しよう', ['する', ''], 'vs'], ['すれば', ['する', ''], 'vs'], ['しろ', ['する', ''], 'vs'], ['せよ', ['する', ''], 'vs'],
    ['していた', ['する', ''], 'vs'], ['している', ['する', ''], 'vs'], ['していなかった', ['する', ''], 'vs'], ['していない', ['する', ''], 'vs'],
    ['してた', ['する', ''], 'vs'], ['してる', ['する', ''], 'vs'], ['してなかった', ['する', ''], 'vs'], ['してない', ['する', ''], 'vs'],
    ['しちゃった', ['する', 'す', ''], 'vs'], ['しちゃう', ['する', 'す', ''], 'vs'], ['しちゃって', ['する', 'す', ''], 'vs'],
    ['しといた', ['する', 'す', ''], 'vs'], ['しとく', ['する', 'す', ''], 'vs'], ['しといて', ['する', 'す', ''], 'vs'], ['しとけ', ['する', 'す', ''], 'vs'],
    ['してった', ['する', 'す', ''], 'vs'], ['してく', ['する', 'す', ''], 'vs'],
    ['しとった', ['する', 'す', ''], 'vs'], ['しとる', ['する', 'す', ''], 'vs'],
    ['せずに', ['する', ''], 'vs'], ['せざる', ['する', ''], 'vs'], ['せねば', ['する', ''], 'vs'], ['せぬ', ['する', ''], 'vs'], ['せず', ['する', ''], 'vs'], ['せん', ['する', ''], 'vs'],
    ['せえへん', ['する', ''], 'vs'], ['しいひん', ['する', ''], 'vs'], ['けえへん', ['くる', '来る'], 'vk'],
    // 使役被动（长尾优先）
    ['させられる', ['る', 'す'], 'v'], ['させられた', ['る', 'す'], 'v'], ['させられない', ['る', 'す'], 'v'],
    ['かせられる', ['く'], 'v5'], ['がせられる', ['ぐ'], 'v5'], ['たせられる', ['つ'], 'v5'],
    ['なせられる', ['ぬ'], 'v5'], ['ばせられる', ['ぶ'], 'v5'], ['ませられる', ['む'], 'v5'],
    ['わせられる', ['う'], 'v5'], ['らせられる', ['る'], 'v5'],
    // 被动/使役/可能（长尾优先）
    ['せられる', ['る', 'する'], 'v'],
    ['させる', ['る', 'する', ''], 'v'], ['される', ['する', 'る', ''], 'v'],
    ['られる', ['る', 'くる', '来る'], 'v'],
    ['かれる', ['く'], 'v5'], ['がれる', ['ぐ'], 'v5'], ['される', ['す'], 'v5'], ['たれる', ['つ'], 'v5'],
    ['なれる', ['ぬ'], 'v5'], ['ばれる', ['ぶ'], 'v5'], ['まれる', ['む'], 'v5'], ['われる', ['う'], 'v5'], ['られる', ['る'], 'v5'],
    ['かせる', ['く'], 'v5'], ['がせる', ['ぐ'], 'v5'], ['させる', ['す'], 'v5'], ['たせる', ['つ'], 'v5'],
    ['なせる', ['ぬ'], 'v5'], ['ばせる', ['ぶ'], 'v5'], ['ませる', ['む'], 'v5'], ['わせる', ['う'], 'v5'], ['らせる', ['る'], 'v5'],
    ['れる', ['る'], 'v1'], ['せる', ['す'], 'v5'],
    // 直播口语可能否定约音（〜らんない / 〜んない，仅源自 る 动词）
    ['らんなかった', ['る'], 'v'], ['らんかった', ['る'], 'v'], ['らんない', ['る', 'くる', '来る'], 'v'],
    ['んない', ['る'], 'v'], ['んなかった', ['る'], 'v'],
    // 辅助动词剥离（〜てみる / 〜ている / 〜ておく / 〜てくる / 〜ていく）
    ['てみなかった', ['て'], 'te'], ['でみなかった', ['で'], 'te'],
    ['てみない', ['て'], 'te'], ['でない', ['で'], 'te'],
    ['てみた', ['て'], 'te'], ['でみた', ['で'], 'te'],
    ['てみて', ['て'], 'te'], ['でみて', ['で'], 'te'],
    ['てみる', ['て'], 'te'], ['でみる', ['で'], 'te'],
    ['ていなかった', ['て'], 'te'], ['でいなかった', ['で'], 'te'],
    ['ていない', ['て'], 'te'], ['でいない', ['で'], 'te'],
    ['てなかった', ['て'], 'te'], ['でなかった', ['で'], 'te'],
    ['ていた', ['て'], 'te'], ['でいた', ['で'], 'te'],
    ['ている', ['て'], 'te'], ['でいる', ['で'], 'te'],
    ['てない', ['て'], 'te'], ['てた', ['て'], 'te'], ['でた', ['で'], 'te'],
    ['てて', ['て'], 'te'], ['でて', ['で'], 'te'],
    ['てる', ['て'], 'te'], ['でる', ['で'], 'te'],
    ['てへん', ['て'], 'te'], ['でへん', ['で'], 'te'],
    ['ておく', ['て'], 'te'], ['でおく', ['で'], 'te'], ['ておいた', ['て'], 'te'], ['でおいた', ['で'], 'te'],
    ['ておいて', ['て'], 'te'], ['でおいて', ['で'], 'te'], ['ておけ', ['て'], 'te'], ['でおけ', ['で'], 'te'],
    ['てくる', ['て'], 'te'], ['でくる', ['で'], 'te'], ['てきた', ['て'], 'te'], ['できた', ['で'], 'te'],
    ['ていく', ['て'], 'te'], ['でいく', ['で'], 'te'], ['ていった', ['て'], 'te'], ['でいった', ['で'], 'te'],
    // 五段+ちゃう/じゃう/とく/どく/てく/でく/とる/どる（一轮直达；不含普通 く 促音，防 行っちゃう→行う 误撞）
    ['っちゃった', ['う', 'つ', 'る'], 'v5'], ['っちゃう', ['う', 'つ', 'る'], 'v5'], ['っちゃって', ['う', 'つ', 'る'], 'v5'],
    ['いちゃった', ['く'], 'v5'], ['いちゃう', ['く'], 'v5'], ['いちゃって', ['く'], 'v5'],
    ['いじゃった', ['ぐ'], 'v5'], ['いじゃう', ['ぐ'], 'v5'], ['いじゃって', ['ぐ'], 'v5'],
    ['んじゃった', ['む', 'ぶ', 'ぬ'], 'v5'], ['んじゃう', ['む', 'ぶ', 'ぬ'], 'v5'], ['んじゃって', ['む', 'ぶ', 'ぬ'], 'v5'],
    ['ちゃった', ['る'], 'v1'], ['ちゃう', ['る'], 'v1'], ['ちゃって', ['る'], 'v1'],
    ['じゃった', ['る'], 'v'], ['じゃう', ['る'], 'v'],
    ['っといた', ['う', 'つ', 'る'], 'v5'], ['っとく', ['う', 'つ', 'る'], 'v5'], ['っといて', ['う', 'つ', 'る'], 'v5'], ['っとけ', ['う', 'つ', 'る'], 'v5'],
    ['いといた', ['く'], 'v5'], ['いとく', ['く'], 'v5'], ['いといて', ['く'], 'v5'], ['いとけ', ['く'], 'v5'],
    ['いどいた', ['ぐ'], 'v5'], ['いどく', ['ぐ'], 'v5'], ['いどいて', ['ぐ'], 'v5'], ['いどけ', ['ぐ'], 'v5'],
    ['んどいた', ['む', 'ぶ', 'ぬ'], 'v5'], ['んどく', ['む', 'ぶ', 'ぬ'], 'v5'], ['んどいて', ['む', 'ぶ', 'ぬ'], 'v5'], ['んどけ', ['む', 'ぶ', 'ぬ'], 'v5'],
    ['といた', ['る', 'て'], 'v1'], ['とく', ['る', 'て'], 'v1'], ['といて', ['る', 'て'], 'v1'], ['とけ', ['る', 'て'], 'v1'],
    ['どいた', ['で'], 'te'], ['どく', ['で'], 'te'], ['どいて', ['で'], 'te'], ['どけ', ['で'], 'te'],
    ['ってった', ['う', 'つ', 'る'], 'v5'], ['ってく', ['う', 'つ', 'る'], 'v5'],
    ['いてった', ['く'], 'v5'], ['いてく', ['く'], 'v5'],
    ['いでった', ['ぐ'], 'v5'], ['いでく', ['ぐ'], 'v5'],
    ['んでった', ['む', 'ぶ', 'ぬ'], 'v5'], ['んでく', ['む', 'ぶ', 'ぬ'], 'v5'],
    ['てった', ['る', 'て'], 'v1'], ['てく', ['る', 'て'], 'v1'],
    ['でった', ['で'], 'te'], ['でく', ['で'], 'te'],
    ['っとった', ['う', 'つ', 'る'], 'v5'], ['っとる', ['う', 'つ', 'る'], 'v5'],
    ['いとった', ['く'], 'v5'], ['いとる', ['く'], 'v5'],
    ['んどった', ['む', 'ぶ', 'ぬ'], 'v5'], ['んどる', ['む', 'ぶ', 'ぬ'], 'v5'],
    ['とった', ['る'], 'v1'], ['とる', ['る'], 'v1'],
    ['どった', ['で'], 'te'], ['どる', ['で'], 'te'],
    // て/た 五段音便 + 一段 + する动词词干 + 問う/請う ウ音便
    ['うて', ['う'], 'v5'], ['うた', ['う'], 'v5'],
    ['いて', ['く', 'る'], 'v'], ['いで', ['ぐ'], 'v5'], ['いだ', ['ぐ'], 'v5'], ['いた', ['く', 'る'], 'v'],
    ['んで', ['む', 'ぶ', 'ぬ'], 'v5'], ['んだ', ['む', 'ぶ', 'ぬ'], 'v5'],
    ['って', ['う', 'つ', 'る'], 'v5'], ['った', ['う', 'つ', 'る'], 'v5'],
    ['して', ['する', 'す', ''], 'vs'], ['した', ['する', 'す', ''], 'vs'],
    ['て', ['る'], 'v1'], ['で', ['る', 'だ'], 'v'],
    ['た', ['る'], 'v1'], ['だ', [''], 'adj-na'],
    // 口语义务约音（〜なきゃ / 〜なくちゃ / 〜なけりゃ）
    ['くなきゃ', ['い'], 'adj-i'], ['くなくちゃ', ['い'], 'adj-i'], ['くなけりゃ', ['い'], 'adj-i'],
    ['わなきゃ', ['う'], 'v5'], ['わなくちゃ', ['う'], 'v5'],
    ['かなきゃ', ['く'], 'v5'], ['かなくちゃ', ['く'], 'v5'],
    ['がなきゃ', ['ぐ'], 'v5'], ['がなくちゃ', ['ぐ'], 'v5'],
    ['さなきゃ', ['す'], 'v5'], ['さなくちゃ', ['す'], 'v5'],
    ['たなきゃ', ['つ'], 'v5'], ['たなくちゃ', ['つ'], 'v5'],
    ['ななきゃ', ['ぬ'], 'v5'], ['ななくちゃ', ['ぬ'], 'v5'],
    ['ばなきゃ', ['ぶ'], 'v5'], ['ばなくちゃ', ['ぶ'], 'v5'],
    ['まなきゃ', ['む'], 'v5'], ['まなくちゃ', ['む'], 'v5'],
    ['らなきゃ', ['る'], 'v5'], ['らなくちゃ', ['る'], 'v5'],
    ['なきゃ', ['る'], 'v1'], ['なくちゃ', ['る'], 'v1'], ['なけりゃ', ['る'], 'v1'],
    // 否定（现代 + 口语 ねー/ねえ + 文语 ず/ずに/ざる/ぬ/ねば/ん + 关西 へん）
    ['くなかった', ['い'], 'adj-i'], ['くない', ['い'], 'adj-i'], ['くねえ', ['い'], 'adj-i'], ['くねー', ['い'], 'adj-i'],
    ['わなかった', ['う'], 'v5'], ['かなかった', ['く'], 'v5'], ['がなかった', ['ぐ'], 'v5'], ['さなかった', ['す'], 'v5'],
    ['たなかった', ['つ'], 'v5'], ['ななかった', ['ぬ'], 'v5'], ['ばなかった', ['ぶ'], 'v5'], ['まなかった', ['む'], 'v5'], ['らなかった', ['る'], 'v5'],
    ['わない', ['う'], 'v5'], ['かない', ['く'], 'v5'], ['がない', ['ぐ'], 'v5'], ['さない', ['す'], 'v5'],
    ['たない', ['つ'], 'v5'], ['なない', ['ぬ'], 'v5'], ['ばない', ['ぶ'], 'v5'], ['まない', ['む'], 'v5'], ['らない', ['る'], 'v5'],
    ['わねえ', ['う'], 'v5'], ['かねえ', ['く'], 'v5'], ['がねえ', ['ぐ'], 'v5'], ['さねえ', ['す'], 'v5'],
    ['たねえ', ['つ'], 'v5'], ['ばねえ', ['ぶ'], 'v5'], ['まねえ', ['む'], 'v5'], ['らねえ', ['る'], 'v5'],
    ['わねー', ['う'], 'v5'], ['かねー', ['く'], 'v5'], ['がねー', ['ぐ'], 'v5'], ['さねー', ['す'], 'v5'],
    ['たねー', ['つ'], 'v5'], ['ばねー', ['ぶ'], 'v5'], ['まねー', ['む'], 'v5'], ['らねー', ['る'], 'v5'],
    ['わずに', ['う'], 'v5'], ['わざる', ['う'], 'v5'], ['わねば', ['う'], 'v5'], ['わぬ', ['う'], 'v5'], ['わず', ['う'], 'v5'], ['わん', ['う'], 'v5'],
    ['かずに', ['く'], 'v5'], ['かざる', ['く'], 'v5'], ['かねば', ['く'], 'v5'], ['かぬ', ['く'], 'v5'], ['かず', ['く'], 'v5'], ['かん', ['く'], 'v5'],
    ['がずに', ['ぐ'], 'v5'], ['がざる', ['ぐ'], 'v5'], ['がねば', ['ぐ'], 'v5'], ['がぬ', ['ぐ'], 'v5'], ['がず', ['ぐ'], 'v5'], ['がん', ['ぐ'], 'v5'],
    ['さずに', ['す'], 'v5'], ['さざる', ['す'], 'v5'], ['さねば', ['す'], 'v5'], ['さぬ', ['す'], 'v5'], ['さず', ['す'], 'v5'], ['さん', ['す'], 'v5'],
    ['たずに', ['つ'], 'v5'], ['たざる', ['つ'], 'v5'], ['たねば', ['つ'], 'v5'], ['たぬ', ['つ'], 'v5'], ['たず', ['つ'], 'v5'], ['たん', ['つ'], 'v5'],
    ['なずに', ['ぬ'], 'v5'], ['なざる', ['ぬ'], 'v5'], ['なねば', ['ぬ'], 'v5'], ['なぬ', ['ぬ'], 'v5'], ['なず', ['ぬ'], 'v5'], ['なん', ['ぬ'], 'v5'],
    ['ばずに', ['ぶ'], 'v5'], ['ばざる', ['ぶ'], 'v5'], ['ばねば', ['ぶ'], 'v5'], ['ばぬ', ['ぶ'], 'v5'], ['ばず', ['ぶ'], 'v5'], ['ばん', ['ぶ'], 'v5'],
    ['まずに', ['む'], 'v5'], ['まざる', ['む'], 'v5'], ['まねば', ['む'], 'v5'], ['まぬ', ['む'], 'v5'], ['まず', ['む'], 'v5'], ['まん', ['む'], 'v5'],
    ['らずに', ['る'], 'v5'], ['らざる', ['る'], 'v5'], ['らねば', ['る'], 'v5'], ['らぬ', ['る'], 'v5'], ['らず', ['る'], 'v5'], ['らん', ['る'], 'v5'],
    ['わへん', ['う'], 'v5'], ['かへん', ['く'], 'v5'], ['がへん', ['ぐ'], 'v5'], ['さへん', ['す'], 'v5'],
    ['たへん', ['つ'], 'v5'], ['ばへん', ['ぶ'], 'v5'], ['まへん', ['む'], 'v5'], ['らへん', ['る'], 'v5'],
    ['やへん', ['る', 'だ', ''], 'any'], ['へん', ['る', 'する'], 'v'],
    ['ずに', ['る'], 'v1'], ['ず', ['る'], 'v1'], ['ぬ', ['る'], 'v1'], ['ねば', ['る'], 'v1'], ['ざる', ['る'], 'v1'],
    ['ない', ['る'], 'v1'], ['ねえ', ['る'], 'v1'], ['ねー', ['る'], 'v1'], ['ん', ['る'], 'v1'],
    // 完整五段意志形（こう/ごう/そう/とう/のう/ぼう/もう/ろう/おう）与一段 よう
    ['こう', ['く'], 'v5'], ['ごう', ['ぐ'], 'v5'], ['そう', ['す'], 'v5'], ['とう', ['つ'], 'v5'],
    ['のう', ['ぬ'], 'v5'], ['ぼう', ['ぶ'], 'v5'], ['もう', ['む'], 'v5'], ['ろう', ['る'], 'v5'], ['おう', ['う'], 'v5'],
    ['よう', ['る', 'くる', '来る'], 'v'],
    // 完整五段假定形（けば/げば/せば/てば/ねば/べば/めば/れば/えば）与一段 れば / い形 ければ
    ['けば', ['く'], 'v5'], ['げば', ['ぐ'], 'v5'], ['せば', ['す'], 'v5'], ['てば', ['つ'], 'v5'],
    ['ねば', ['ぬ'], 'v5'], ['べば', ['ぶ'], 'v5'], ['めば', ['む'], 'v5'], ['えば', ['う'], 'v5'],
    ['れば', ['る'], 'v'], ['ければ', ['い'], 'adj-i'],
    // 并列 たり/だり
    ['ったり', ['う', 'つ', 'る'], 'v5'], ['いたり', ['く'], 'v5'], ['いだり', ['ぐ'], 'v5'],
    ['んだり', ['む', 'ぶ', 'ぬ'], 'v5'], ['したり', ['する', 'す', ''], 'vs'], ['たり', ['る'], 'v1'],
    // 命令形 / 可能形（严格限定动词类，消除 してる→質 误撞）
    ['ろ', ['る'], 'v1'], ['れ', ['る'], 'v5'],
    ['える', ['う'], 'v5'], ['ける', ['く'], 'v5'], ['げる', ['ぐ'], 'v5'], ['せる', ['す'], 'v5'],
    ['てる', ['つ'], 'v5'], ['ねる', ['ぬ'], 'v5'], ['べる', ['ぶ'], 'v5'], ['める', ['む'], 'v5'],
    // 一段 ます/たい/すぎる/そう/べき/つつ/ながら
    ['ませんでした', ['る'], 'v1'], ['ません', ['る'], 'v1'], ['ました', ['る'], 'v1'], ['ましょう', ['る'], 'v1'], ['ます', ['る'], 'v1'], ['なさい', ['る'], 'v1'],
    ['たくなかった', ['る'], 'v1'], ['たくない', ['る'], 'v1'], ['たかった', ['る'], 'v1'], ['たく', ['る'], 'v1'], ['たい', ['る'], 'v1'],
    ['すぎなかった', ['る', 'い'], 'v-adj'], ['すぎる', ['る', 'い'], 'v-adj'], ['すぎて', ['る', 'い'], 'v-adj'], ['すぎた', ['る', 'い'], 'v-adj'], ['すぎ', ['る', 'い'], 'v-adj'],
    ['そうだった', ['る', 'い'], 'v-adj'], ['そうで', ['る', 'い'], 'v-adj'], ['そうに', ['る', 'い'], 'v-adj'], ['そうな', ['る', 'い'], 'v-adj'], ['そうだ', ['る', 'い'], 'v-adj'], ['そう', ['る', 'い'], 'v-adj'],
    ['べき', ['る', 'する'], 'v'], ['つつ', ['る'], 'v1'], ['ながらも', ['る'], 'v1'], ['ながら', ['る'], 'v1'],
    ['やんか', ['い', 'る', 'だ', ''], 'any'], ['やん', ['い', 'る', 'だ', ''], 'any'],
    // い形容词 + 口语约音（すげー/やべー/うめー/たけー/あぶねー/こえー/つえー/うまー）
    ['くて', ['い'], 'adj-i'], ['かった', ['い'], 'adj-i'], ['く', ['い'], 'adj-i'], ['さ', ['い'], 'adj-i'],
    ['げー', ['ごい', 'がい'], 'adj-i'], ['げえ', ['ごい', 'がい'], 'adj-i'], ['げぇ', ['ごい', 'がい'], 'adj-i'],
    ['べー', ['ばい'], 'adj-i'], ['べえ', ['ばい'], 'adj-i'], ['べぇ', ['ばい'], 'adj-i'],
    ['めー', ['まい'], 'adj-i'], ['めえ', ['まい'], 'adj-i'], ['めぇ', ['まい'], 'adj-i'],
    ['けー', ['かい'], 'adj-i'], ['けえ', ['かい'], 'adj-i'], ['せー', ['さい'], 'adj-i'], ['せえ', ['さい'], 'adj-i'],
    ['てー', ['たい'], 'adj-i'], ['てえ', ['たい'], 'adj-i'], ['ねー', ['ない'], 'adj-i'], ['ねえ', ['ない'], 'adj-i'],
    ['れー', ['らい'], 'adj-i'], ['れえ', ['らい'], 'adj-i'], ['えー', ['わい', 'よい', 'い'], 'adj-i'], ['ええ', ['わい', 'よい', 'い'], 'adj-i'],
    ['ー', ['い'], 'adj-i'], ['っ', ['い'], 'adj-i'],
    // です
    ['でした', ['だ', ''], 'adj-na'], ['です', ['だ', ''], 'adj-na'],
  ];
  // 展开全部 9 行五段连用形 × 24 种后缀（書きます/飲みました/話しません/買いたい/泳ぎます/書きすぎる 等）
  for (let gi = 0; gi < GODAN_RENYO_COLS.length; gi++) {
    const col = GODAN_RENYO_COLS[gi];
    for (let ti = 0; ti < GODAN_RENYO_TAILS.length; ti++) {
      _deinflectRaw.push([col[0] + GODAN_RENYO_TAILS[ti], [col[1]], 'v5']);
    }
  }
  const DEINFLECT_RULES = Object.freeze(_deinflectRaw);

  const CORE_SURU_ENTRY = Object.freeze({
    w: ['する'],
    k: ['する'],
    p: 'サ变动词',
    j: 5,
    r: 3,
    s: [{ t: '做；干；进行；从事；使成为', p: 'サ变动词', m: ['通常假名'], f: [], x: '核心基础动词' }],
  });

  function entryMatchesDeinflectPos(entry, reqPos) {
    if (!reqPos || reqPos === 'any' || reqPos === 'te') return true;
    const p = String((entry && entry.p) || '');
    if (!p) return true; // 兼容极简单测夹具（无 p 字段）与 JMdict 缺 p 词条（如 行く）
    if (reqPos === 'v5') return p.indexOf('五段动词') >= 0 || p === '动词';
    if (reqPos === 'v1') return p.indexOf('一段动词') >= 0 || p === '动词';
    if (reqPos === 'vs') return p.indexOf('サ变动词') >= 0 || p.indexOf('名词·动词') >= 0 || p === '动词' || p.indexOf('名词') >= 0;
    if (reqPos === 'vk') return p.indexOf('カ变动词') >= 0 || p.indexOf('动词') >= 0;
    if (reqPos === 'v') return p.indexOf('动词') >= 0;
    if (reqPos === 'adj-i') return p.indexOf('い形容词') >= 0 || p === '形容词';
    if (reqPos === 'adj-na') return p.indexOf('な形容词') >= 0 || p.indexOf('名词') >= 0 || p.indexOf('助动词') >= 0;
    if (reqPos === 'v-adj') return p.indexOf('动词') >= 0 || p.indexOf('い形容词') >= 0 || p === '形容词';
    return true;
  }

  function deinflectCandidatesDetailed(word) {
    const w = String(word || '');
    const rounds = [];
    if (w.length < 2 || w.length > 40) return rounds;
    let frontier = [{ w: w, reqPos: 'any', sufLen: 0 }];
    const visited = new Set([w]);
    for (let round = 0; round < 3 && frontier.length; round++) {
      const next = [];
      const seenRound = new Map();
      for (let fi = 0; fi < frontier.length; fi++) {
        const cur = frontier[fi].w;
        for (let ri = 0; ri < DEINFLECT_RULES.length; ri++) {
          const rule = DEINFLECT_RULES[ri];
          const suf = rule[0];
          const reqPos = rule[2] || 'any';
          if (cur.length < suf.length || !cur.endsWith(suf)) continue;
          const reps = rule[1];
          for (let j = 0; j < reps.length; j++) {
            const rep = reps[j];
            if (cur.length === suf.length && !rep) continue;
            const cand = cur.slice(0, cur.length - suf.length) + rep;
            if (!cand || cand === cur) continue;
            const k = cand + '|' + reqPos;
            if (!seenRound.has(k) && next.length < 48) {
              seenRound.set(k, true);
              next.push({ w: cand, reqPos: reqPos, sufLen: suf.length });
            }
          }
        }
      }
      if (!next.length) break;
      rounds.push(next);
      frontier = next.filter(function (x) {
        if (visited.has(x.w)) return false;
        visited.add(x.w);
        return true;
      });
    }
    return rounds;
  }

  function deinflectCandidates(word) {
    const det = deinflectCandidatesDetailed(word);
    return det.map(function (round) {
      const out = [];
      for (let i = 0; i < round.length; i++) {
        if (out.indexOf(round[i].w) < 0) out.push(round[i].w);
      }
      return out;
    });
  }

  function jpContainsWord(jp, targets) {
    const t = [];
    for (const x of targets || []) {
      const s = String(x || '').trim();
      if (s.length >= 2 && t.indexOf(s) < 0) t.push(s);
    }
    if (!t.length) return false;
    for (const k of t) {
      if (jp.indexOf(k) >= 0) return true;
    }
    let maxLen = 0;
    let minLen = 99;
    for (const k of t) {
      if (k.length > maxLen) maxLen = k.length;
      if (k.length < minLen) minLen = k.length;
    }
    maxLen = Math.min(22, maxLen + 6);
    minLen = Math.max(2, minLen - 1);
    for (let start = 0; start < jp.length; start++) {
      for (let len = minLen; len <= maxLen && start + len <= jp.length; len++) {
        const rounds = deinflectCandidates(jp.slice(start, start + len));
        for (const round of rounds) {
          for (const cand of round) {
            if (t.indexOf(cand) >= 0) return true;
          }
        }
      }
    }
    return false;
  }

  function localDictLookupInflected(word, map) {
    if (!map || typeof map.get !== 'function') return { entry: null, lemma: null };
    const w = String(word || '').trim();
    if (!w) return { entry: null, lemma: null };
    const direct = map.get(w) || map.get(kataToHiraCore(w).toLowerCase()) || null;
    if (direct) return { entry: direct, lemma: null };
    const rounds = deinflectCandidatesDetailed(w);
    let deferred = null;
    for (let ri = 0; ri < rounds.length; ri++) {
      let bestHit = null;
      let bestScore = -1;
      const round = rounds[ri];
      for (let ci = 0; ci < round.length; ci++) {
        const item = round[ci];
        const cand = item.w;
        const reqPos = item.reqPos;
        if (reqPos === 'te') continue; // 中间 て/で 态只继续下轮展开，不作为终态词头
        let hit = map.get(cand) || map.get(kataToHiraCore(cand).toLowerCase());
        // 核心基础动词 する（做）在精简常用表中可能被 刷る 覆盖：vs 规则命中 する 时提供权威兜底
        if (cand === 'する' && reqPos === 'vs' && (!hit || String(hit.p || '').indexOf('サ变动词') < 0)) {
          hit = CORE_SURU_ENTRY;
        }
        if (!hit || !Array.isArray(hit.s) || !hit.s.length) continue;
        // 规则含 五段す 与 サ变する 双候选（如 話した/勉強した）时，放行 五段す 词头匹配
        const posOk = entryMatchesDeinflectPos(hit, reqPos)
          || (reqPos === 'vs' && cand.endsWith('す') && entryMatchesDeinflectPos(hit, 'v5'));
        if (!posOk) continue;
        if (/[てたでだ]$/.test(cand) && ri < rounds.length - 1) {
          if (!deferred) deferred = { entry: hit, lemma: cand };
          continue;
        }
        // 同轮多候选按「长后缀精确规则优先 + 高频词优先 + 精确词性优先」打分
        const p = String(hit.p || '');
        const exactVerb = (reqPos === 'vs' && p.indexOf('サ变动词') >= 0) ? 20
          : (reqPos === 'v5' && p.indexOf('五段动词') >= 0) ? 12
          : (reqPos === 'v1' && p.indexOf('一段动词') >= 0) ? 12
          : (reqPos === 'adj-i' && p.indexOf('い形容词') >= 0) ? 12 : 0;
        const score = (item.sufLen || 0) * 15 + (Number(hit.r) || 0) * 10 + exactVerb + (hit.j ? 3 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestHit = { entry: hit, lemma: cand };
        }
      }
      if (bestHit) return bestHit;
    }
    return deferred || { entry: null, lemma: null };
  }

  // —— 1b. 内置日文网络/X/VTuber/口语俚语精选词典（v1.9.0，100% 离线零延迟，覆盖 JMdict 缺失或过时释义）——
  // 格式：[词头, 读音, 词性, 中文释义, 语境/备注]
  const JP_SLANG_RAW = [
    ['草', 'くさ', '网络用语', '笑死；哈哈哈（源自 www 像草地）', 'X/弹幕高频，取代传统“草”义'],
    ['草生える', 'くさはえる', '网络用语', '笑死人了；让人发笑', '弹幕/X常用'],
    ['大草原', 'だいそうげん', '网络用语', '爆笑；笑喷了（比“草”更强烈）', '弹幕/X常用'],
    ['草不可避', 'くさふかひ', '网络用语', '忍不住笑；必笑无疑', '弹幕/X常用'],
    ['大草', 'おおくさ', '网络用语', '大笑；爆笑', '直播弹幕'],
    ['小草', 'しょうくさ', '网络用语', '微微一笑；有点好笑', '直播弹幕'],
    ['草ァ', 'くさぁ', '网络用语', '笑死啦！（拉长强调）', '直播弹幕'],
    ['www', 'わらわら', '网络用语', '哈哈哈；笑（笑う 的首字母连打）', '等同于“草”'],
    ['ｗｗｗ', 'わらわら', '网络用语', '哈哈哈；笑', '全角版 www'],
    ['w', 'わら', '网络用语', '笑；哈哈', '句尾表示发笑'],
    ['ｗ', 'わら', '网络用语', '笑；哈哈', '句尾全角'],
    ['ワロタ', 'わろた', '网络用语', '笑死我了（笑った 的变形）', '旧2ch/X常用'],
    ['わろた', 'わろた', '网络用语', '笑死我了', '口语/网络'],
    ['クソワロタ', 'くそわろた', '网络用语', '笑到肚子疼；爆笑', '强语气'],
    ['てぇてぇ', 'てぇてぇ', '网络用语', '好磕；太美好了；尊到哭（尊い 的口语变音）', 'VTuber/二次元高频'],
    ['てえてえ', 'てえてえ', '网络用语', '好磕；太美好了；太有爱了', '同 てぇてぇ'],
    ['尊い', 'とうとい', '网络用语', '太美好了；神圣不可侵犯；好磕（推/CP让人感动）', '二次元/追星高频'],
    ['尊死', 'とうとし', '网络用语', '甜死了；磕到昏厥；太美好受不了', '二次元/追星'],
    ['推し', 'おし', '网络用语', '本命；主推；最喜欢支持的偶像/角色/主播', '追星/VTuber核心词'],
    ['推す', 'おす', '网络用语', '安利；支持；粉（某个偶像/角色）', '动词'],
    ['推し活', 'おしかつ', '网络用语', '追星活动；为推应援（买周边/看直播/圣地巡礼）', '流行语'],
    ['箱推し', 'はこおし', '网络用语', '团推；全员推（喜欢整个团体/社团）', 'VTuber/偶像'],
    ['単推し', 'たんおし', '网络用语', '唯粉；只推一个人', 'VTuber/偶像'],
    ['同担拒否', 'どうたんきょひ', '网络用语', '拒同担（不想和推同一人的人交集）', '追星用语'],
    ['限界オタク', 'げんかいおたく', '网络用语', '语无伦次的狂热粉丝；激动到失语的阿宅', 'X/直播'],
    ['限界化', 'げんかいか', '网络用语', '激动到失去语言能力；发疯式夸夸', 'X/直播'],
    ['ガチ', 'がち', '口语·俗语', '认真的；动真格的；真的（源自相扑“ガチンコ”）', '远比“雅致”常用'],
    ['ガチで', 'がちで', '口语·俗语', '说真的；真的假的；非常', '副词用法'],
    ['ガチ恋', 'がちこい', '网络用语', '真爱粉；动真感情想和偶像/主播恋爱', '追星/VTuber'],
    ['ガチ勢', 'がちぜい', '网络用语', '硬核玩家；重度钻研派', '游戏/兴趣圈'],
    ['エンジョイ勢', 'えんじょいぜい', '网络用语', '休闲玩家；图一乐派', '游戏圈'],
    ['エモい', 'えもい', '口语·俗语', '很有氛围感；令人感慨/怀旧/戳心（emotional）', '年轻人高频'],
    ['バズる', 'ばずる', '网络用语', '爆火；刷屏；登上热搜（buzz）', 'X/SNS高频'],
    ['万バズ', 'まんばず', '网络用语', '破万赞/破万转发的爆款推文', 'X/Twitter'],
    ['沼る', 'ぬまる', '网络用语', '入坑；沉迷其中无法自拔', '动词'],
    ['沼', 'ぬま', '网络用语', '大坑；让人沉迷到出不来的领域', '追星/兴趣圈'],
    ['ワンチャン', 'わんちゃん', '口语·俗语', '说不定有机会；没准儿；万一（one chance）', '年轻人高频，非“小狗”'],
    ['それな', 'それな', '口语·俗语', '就是说啊；太同意了；确实如此', 'X/聊天高频'],
    ['ほんまそれ', 'ほんまそれ', '口语·俗语', '真的就是这样；太有道理了（关西口语）', '聊天高频'],
    ['わかりみ', 'わかりみ', '网络用语', '太懂了；深有同感（わかる + み）', 'SNS'],
    ['わかるみ', 'わかるみ', '网络用语', '太懂了；非常有共鸣', 'SNS'],
    ['つらみ', 'つらみ', '网络用语', '好难受；有点惨（つらい + み）', 'SNS'],
    ['りょ', 'りょ', '网络用语', '收到；了解（了解 的极简缩写）', '聊天缩写'],
    ['りょかい', 'りょかい', '网络用语', '收到；明白（了解）', '聊天缩写'],
    ['あざす', 'あざす', '口语·俗语', '谢啦；多谢（ありがとうございます 的缩写）', '口语/直播'],
    ['あざます', 'あざます', '口语·俗语', '谢谢啦；多谢（ありがとうございます 缩写）', '口语/直播'],
    ['あざっす', 'あざっす', '口语·俗语', '谢了！多谢！（体育系/随性感谢）', '口语'],
    ['ありがてえ', 'ありがてえ', '口语·俗语', '太感谢了；求之不得（ありがたい 口语）', '口语'],
    ['ありがてぇ', 'ありがてぇ', '口语·俗语', '太感谢了；太棒了', '口语'],
    ['おつ', 'おつ', '网络用语', '辛苦了（お疲れ様 缩写，直播结束常用）', '直播/聊天'],
    ['おつー', 'おつー', '网络用语', '辛苦啦～', '直播结束弹幕'],
    ['うぽつ', 'うぽつ', '网络用语', '投稿辛苦了（うp主お疲れ様）', '视频弹幕'],
    ['こん', 'こん', '网络用语', '晚上好/你好（こんばんは/こんにちは 缩写）', '直播开场弹幕'],
    ['待機', 'たいき', '网络用语', '蹲守开播；前排等待直播开始', 'YouTube/Twitch直播'],
    ['初見', 'しょけん', '网络用语', '初次观看；新观众；初见（第一次玩/看）', '直播/游戏高频'],
    ['配信', 'はいしん', '网络用语', '直播；线上放送（YouTube/Twitch开播）', '直播核心词'],
    ['切り抜き', 'きりぬき', '网络用语', '直播切片；精彩剪辑视频', 'YouTube/VTuber'],
    ['切り抜き師', 'きりぬきし', '网络用语', '切片佬；专门做直播剪辑的UP主', 'YouTube/VTuber'],
    ['スパチャ', 'すぱちゃ', '网络用语', 'SC；超级留言；打赏（Super Chat）', 'YouTube直播'],
    ['ナイスパ', 'ないすぱ', '网络用语', '感谢大佬打赏！（Nice Super Chat）', 'YouTube弹幕'],
    ['ナイパ', 'ないぱ', '网络用语', '感谢打赏！（ナイスパ 缩写）', 'YouTube弹幕'],
    ['同接', 'どうせつ', '网络用语', '同时在线观看人数（同時接続数）', '直播数据'],
    ['メン限', 'めんげん', '网络用语', '会员限定直播/内容（メンバーシップ限定）', 'YouTube'],
    ['歌枠', 'うたわく', '网络用语', '歌回；唱歌直播场次', 'VTuber/直播'],
    ['雑談枠', 'ざつだんわく', '网络用语', '杂谈回；聊天直播场次', 'VTuber/直播'],
    ['耐久配信', 'たいきゅうはいしん', '网络用语', '耐久直播（达成某目标前不停播）', 'VTuber/游戏直播'],
    ['8888', 'ぱちぱち', '网络用语', '鼓掌；啪啪啪（谐音 パチパチ）', '直播/弹幕高频'],
    ['８８８８', 'ぱちぱち', '网络用语', '鼓掌；啪啪啪', '全角弹幕'],
    ['助かる', 'たすかる', '网络用语', '太好了；得救了；大饱眼福/耳福（夸赞可爱/福利）', '直播弹幕高频'],
    ['たすかる', 'たすかる', '网络用语', '太爽了；得救了；感谢发糖', '直播弹幕'],
    ['かわよ', 'かわよ', '网络用语', '好可爱（かわいいよ 缩写）', 'X/弹幕'],
    ['ぴえん', 'ぴえん', '网络用语', '呜呜；委屈哭哭（🥺表情拟声）', '年轻人流行语'],
    ['ぱおん', 'ぱおん', '网络用语', '大哭；比 ぴえん 更委屈（谐音象鸣）', '流行语'],
    ['きゅん', 'きゅん', '口语·俗语', '心动；怦然心动', '口语/SNS'],
    ['キュン', 'きゅん', '口语·俗语', '心动；戳中少女心', '口语/SNS'],
    ['しか勝たん', 'しかかたん', '网络用语', '永远的神；天下第一；只有…最棒', '句型：Xしか勝たん'],
    ['パない', 'ぱない', '口语·俗语', '不得了；超厉害；非同寻常（半端ない 缩写）', '口语'],
    ['エグい', 'えぐい', '口语·俗语', '离谱；太狠了；太厉害/太夸张', '年轻人高频'],
    ['えぐい', 'えぐい', '口语·俗语', '离谱；猛得吓人；太夸张了', '口语'],
    ['ヤバい', 'やばい', '口语·俗语', '绝了；太棒了；糟了；不得了（褒贬皆可）', '全场景高频'],
    ['やばい', 'やばい', '口语·俗语', '绝了；太厉害了；糟糕；完蛋', '全场景高频'],
    ['やばっ', 'やばっ', '口语·俗语', '哇塞；糟糕！；太绝了！（やばい 感叹截断）', '口语/弹幕'],
    ['やべー', 'やべー', '口语·俗语', '牛逼；糟糕；太绝了（やばい 粗放口语）', '口语'],
    ['やべえ', 'やべえ', '口语·俗语', '太绝了；完蛋了（やばい 口语）', '口语'],
    ['すげー', 'すげー', '口语·俗语', '超厉害；牛啊（すごい 口语）', '口语'],
    ['すげえ', 'すげえ', '口语·俗语', '好厉害；太强了（すごい 口语）', '口语'],
    ['すごっ', 'すごっ', '口语·俗语', '好强！太厉害了！（すごい 感叹截断）', '口语/弹幕'],
    ['うめー', 'うめー', '口语·俗语', '太好吃了；操作太溜了（うまい 口语）', '口语/游戏'],
    ['うまー', 'うまー', '口语·俗语', '真香！真厉害！（うまい 拉长）', '口语/弹幕'],
    ['つえー', 'つえー', '口语·俗语', '好强啊（つよい 口语）', '游戏/口语'],
    ['まじ', 'まじ', '口语·俗语', '真的；认真的；非常（本気 的口语）', '口语高频'],
    ['マジ', 'まじ', '口语·俗语', '真的；认真的；非常', '口语高频'],
    ['まじで', 'まじで', '口语·俗语', '真的吗；说真的；超级', '口语高频'],
    ['マジで', 'まじで', '口语·俗语', '真的吗；说真的；非常', '口语高频'],
    ['マジか', 'まじか', '口语·俗语', '真的假的？！不会吧！', '口语高频'],
    ['ガチか', 'がちか', '口语·俗语', '认真的吗？！真的假的？！', '口语'],
    ['めっちゃ', 'めっちゃ', '口语·俗语', '超级；非常；特别（关西出身的全国高频副词）', '口语高频'],
    ['地雷', 'じらい', '网络用语', '雷点；踩雷对象；情绪不稳定的病娇风格', 'X/二次元'],
    ['地雷系', 'じらいけい', '网络用语', '地雷系穿搭/风格（黑粉蕾丝、病娇感妆容）', '时尚/SNS'],
    ['陽キャ', 'ようきゃ', '网络用语', '现充；社牛；外向开朗的人（陽気なキャラクター）', 'SNS高频'],
    ['陰キャ', 'いんきゃ', '网络用语', '社恐；宅男宅女；内向阴郁型人格', 'SNS高频'],
    ['コミュ障', 'こみゅしょう', '网络用语', '社恐；沟通障碍', 'SNS'],
    ['リア充', 'りあじゅう', '网络用语', '现充（现实生活充实、有对象朋友的人）', '网络用语'],
    ['ぼっち', 'ぼっち', '口语·俗语', '孤身一人；独行侠（ひとりぼっち 缩写）', '口语/动漫'],
    ['パリピ', 'ぱりぴ', '网络用语', '派对达人；爱玩爱闹的潮人（party people）', '流行语'],
    ['メンヘラ', 'めんへら', '网络用语', '情绪不稳定/缺爱粘人的人（mental health）', 'SNS'],
    ['タイパ', 'たいぱ', '流行语', '时间性价比（タイムパフォーマンス，如倍速看剧）', '新闻/X高频'],
    ['コスパ', 'こすぱ', '流行语', '性价比（コストパフォーマンス）', '高频词'],
    ['映え', 'ばえ', '网络用语', '出片；好看上镜（インスタ映え 缩写）', 'SNS'],
    ['チル', 'ちる', '网络用语', '放松；惬意；chill', '流行语'],
    ['チルい', 'ちるい', '网络用语', '很放松；很有松弛感；惬意', '流行语'],
    ['社畜', 'しゃちく', '网络用语', '社畜；被公司压榨的打工人', 'X高频'],
    ['親ガチャ', 'おやがちゃ', '网络用语', '投胎抽卡（指无法选择原生家庭贫富）', '社会流行语'],
    ['既読スルー', 'きどくするー', '网络用语', '已读不回', 'LINE/聊天'],
    ['既読無視', 'きどくむし', '网络用语', '已读不回；故意不理', 'LINE/聊天'],
    ['レスバ', 'れすば', '网络用语', '网上对线；互喷撕逼（レスポンスバトル）', 'X高频'],
    ['クソリプ', 'くそりぷ', '网络用语', '垃圾回复；ky/引战的恶心评论', 'X高频'],
    ['エアプ', 'えあぷ', '网络用语', '云玩家（没实际玩过/用过却瞎评价）', '游戏/X'],
    ['FF外', 'えふえふがい', '网络用语', '非互关路人（FF外から失礼します＝打扰了，虽未互关）', 'X礼仪高频'],
    ['鍵垢', 'かぎあか', '网络用语', '锁推小号；私密账号', 'X/Twitter'],
    ['裏垢', 'うらあか', '网络用语', '小号；里号（发私密吐槽的账号）', 'X/Twitter'],
    ['サブ垢', 'さぶあか', '网络用语', '副号；小号（サブアカウント）', 'X/游戏'],
    ['垢バン', 'あかばん', '网络用语', '封号（アカウントBAN）', 'X/游戏'],
    ['シャドウバン', 'しゃどうばん', '网络用语', '限流；隐形封禁（搜索不到推文）', 'X高频'],
    ['インプレゾンビ', 'いんぷれぞんび', '网络用语', '流量僵尸；蹭热推刷回复赚分成的水军号', 'X特有高频'],
    ['リプ', 'りぷ', '网络用语', '回复；评论（reply）', 'X高频'],
    ['リプ欄', 'りぷらん', '网络用语', '评论区；回复栏', 'X高频'],
    ['プロフ', 'ぷろふ', '网络用语', '个人简介（プロフィール）', 'X/SNS'],
    ['固定ツイ', 'こていつい', '网络用语', '置顶推文', 'X/Twitter'],
    ['炎上', 'えんじょう', '网络用语', '炎上；塌房；在网上引发众怒和围攻', 'X/新闻高频'],
    ['アンチ', 'あんち', '网络用语', '黑粉；喷子（anti）', 'X/直播'],
    ['マウント', 'まうんと', '网络用语', '秀优越感；居高临下压人一头', 'X/职场高频'],
    ['承認欲求', 'しょうにんよっきゅう', '常用·网络', '求关注欲；渴望被认可/点赞的心理', 'X高频'],
    ['かまってちゃん', 'かまってちゃん', '网络用语', '戏精；拼命求关注的玻璃心', 'SNS'],
    ['老害', 'ろうがい', '网络用语', '老顽固；倚老卖老碍事的人', 'X/社会'],
    ['荒らし', 'あらし', '网络用语', '捣乱者；刷屏引战的键盘侠', '直播/论坛'],
    ['釣り', 'つり', '网络用语', '钓鱼贴；标题党；故意引战骗点击', 'X/视频'],
    ['ネタ', 'ねた', '口语·网络', '梗；段子；素材；开玩笑', '全场景高频'],
    ['マジレス', 'まじれす', '网络用语', '认真回复（常指对玩笑/段子过于较真）', 'X/论坛'],
    ['論破', 'ろんぱ', '网络用语', '驳倒；怼得哑口无言', 'X/辩论'],
    ['ブーメラン', 'ぶーめらん', '网络用语', '回旋镖；打自己脸（骂别人结果自己也是）', 'X高频'],
    ['手のひら返し', 'てのひらがえし', '常用·网络', '光速变脸；墙头草（态度180度大转弯）', 'X/动漫'],
    ['オワコン', 'おわこん', '网络用语', '过气玩意儿；凉了（終わったコンテンツ）', 'X/游戏'],
    ['覇権', 'はけん', '网络用语', '霸权番/霸权作品（当季人气绝对第一）', '动漫/游戏'],
    ['人権', 'じんけん', '网络用语', '人权卡/必备角色（没有就很难玩的强力角色）', '手游高频'],
    ['ぶっ壊れ', 'ぶっこわれ', '网络用语', '数值崩坏；超模强无敌的装备/角色', '游戏高频'],
    ['ガチャ', 'がちゃ', '网络用语', '抽卡；扭蛋', '手游高频'],
    ['爆死', 'ばくし', '网络用语', '抽卡沉船；大暴死（血本无归）', '手游高频'],
    ['神引き', 'かみびき', '网络用语', '欧皇附体；神抽（一发入魂抽出SSR）', '手游'],
    ['天井', 'てんじょう', '网络用语', '保底；吃井（抽满次数强娶）', '手游高频'],
    ['リセマラ', 'りせまら', '网络用语', '刷初始（リセットマラソン）', '手游'],
    ['課金', 'かきん', '网络用语', '氪金；充值', '游戏/应用'],
    ['廃課金', 'はいかきん', '网络用语', '重氪大佬；氪金成瘾者', '手游'],
    ['無課金', 'むかきん', '网络用语', '零氪；白嫖玩家', '手游'],
    ['ナーフ', 'なーふ', '网络用语', '削弱（nerf，调低角色/武器强度）', '游戏'],
    ['バフ', 'ばふ', '网络用语', '增益；加强（buff）', '游戏'],
    ['ラグい', 'らぐい', '网络用语', '很卡；网络延迟高（lag + い）', '游戏/直播'],
    ['鯖落ち', 'さばおち', '网络用语', '服务器崩了；炸服（サーバー落ち）', '游戏/X'],
    ['メンテ', 'めんて', '网络用语', '维护；停服检修（メンテナンス）', '游戏/网站'],
    ['アプデ', 'あぷで', '网络用语', '更新；版本升级（アップデート）', '游戏/软件'],
    ['ネタバレ', 'ねたばれ', '网络用语', '剧透', '动漫/电影高频'],
    ['伏線回収', 'ふくせんかいしゅう', '网络用语', '回收伏笔；填坑', '动漫/影视'],
    ['フラグ', 'ふらぐ', '网络用语', 'Flag；立旗（某种展开的前兆，如死亡Flag）', '动漫/游戏'],
    ['厨二病', 'ちゅうにびょう', '网络用语', '中二病', '二次元'],
    ['厨二', 'ちゅうに', '网络用语', '中二；中二病', '二次元'],
    ['ポンコツ', 'ぽんこつ', '口语·网络', '笨手笨脚；小迷糊；废柴（常带可爱意味）', 'VTuber/动漫高频'],
    ['解釈一致', 'かいしゃくいっち', '网络用语', '完全符合人设/我的理解；太对味了', '二次元/同人'],
    ['お気持ち', 'おきもち', '网络用语', '发长文抒发不满/控诉；小作文（多带调侃）', 'X高频'],
    ['お気持ち表明', 'おきもちひょうめい', '网络用语', '发表长文控诉/个人声明（小作文）', 'X高频'],
    ['解像度', 'かいぞうど', '网络用语', '理解深度；刻画细腻程度（解像度が高い＝懂行/写实）', 'X/文艺'],
    ['ブッ刺さる', 'ぶっささる', '网络用语', '直击心灵；狠狠戳中XP/痛点', 'X/二次元'],
    ['優勝', 'ゆうしょう', '网络用语', '赢麻了；爽到了；今日最佳（吃完美食/看推后常用）', 'X高频'],
    ['実質', 'じっしつ', '网络用语', '四舍五入等于；相当于（实质免费＝四舍五入不要钱）', 'X梗'],
    ['定期', 'ていき', '网络用语', '日常保留节目；每隔一阵就出现的老梗', 'X/论坛'],
    ['知らんけど', 'しらんけど', '口语·网络', '虽然我也不确定/瞎说的别当真（关西免责句尾）', 'X高频流行语'],
    ['詰んだ', 'つんだ', '口语·网络', '完蛋了；走投无路了；寄了（源自将棋“将死”）', '游戏/日常'],
    ['しんどい', 'しんどい', '口语·网络', '好累；受不了；（二次元语境：太甜/太虐让人心脏受不了）', '口语/二次元'],
    ['神回', 'かみかい', '网络用语', '神回；神仙一集；名场面拉满的一期', '动漫/直播'],
    ['神対応', 'かみたいおう', '常用·网络', '神仙售后；极其周到体贴的回应', '新闻/X'],
    ['作画崩壊', 'さくがほうかい', '网络用语', '作画崩坏（动画画面画崩了）', '动漫'],
    ['鳥肌', 'とりはだ', '常用·口语', '起鸡皮疙瘩（常指震撼、感动到浑身战栗）', '动漫/音乐'],
    ['胸熱', 'むねあつ', '网络用语', '热血沸腾；燃起来了；令人激动', '动漫/体育'],
    ['wktk', 'わくてか', '网络用语', '满怀期待；搓手期待（ワクワクテカテカ）', '弹幕/论坛'],
    ['ktkr', 'きたこれ', '网络用语', '来了来了！（キタコレ）', '弹幕/论坛'],
    ['orz', 'おるず', '网络用语', '跪了；崩溃；五体投地（象形文字）', '网络表情'],
    ['ステマ', 'すてま', '网络用语', '软广；暗广；水军营销（ステルスマーケティング）', 'X/新闻'],
    ['案件', 'あんけん', '网络用语', '恰饭；商单；赞助推广', 'YouTube/VTuber'],
    ['成仏', 'じょうぶつ', '网络用语', '安详升天；此生无憾（看到太美好的事物时）', '二次元/X'],
    ['脳死', 'のうし', '网络用语', '无脑；不带脑子直接冲/挂机', '游戏/X'],
    ['それガーチャー', 'それがーちゃー', '网络用语', '真的假的？！（それガチ？的搞怪谐音）', '流行梗'],
    ['しか勝たん', 'しかかたん', '网络用语', '永远的神；唯独…无敌', '追星'],
    ['草ｗ', 'くさわら', '网络用语', '笑死哈哈', '弹幕'],
    ['きもい', 'きもい', '口语·俗语', '恶心；膈应；辣眼睛（気持ち悪い 缩写）', '口语'],
    ['キモい', 'きもい', '口语·俗语', '恶心；膈应；让人不适', '口语'],
    ['うざい', 'うざい', '口语·俗语', '烦死了；讨厌；碍眼', '口语'],
    ['ウザい', 'うざい', '口语·俗语', '烦人；讨厌', '口语'],
    ['だるい', 'だるい', '口语·俗语', '好麻烦；提不起劲；累死了', '口语'],
    ['ダルい', 'だるい', '口语·俗语', '好烦；懒得动；麻烦死了', '口语'],
    ['オタク', 'おたく', '常用·网络', '阿宅；死忠粉；某领域深度爱好者', '全场景'],
    ['にわか', 'にわか', '网络用语', '跟风粉；半吊子；伪粉丝', '体育/动漫'],
    ['古参', 'こさん', '网络用语', '老粉；元老级粉丝', '追星/圈子'],
    ['新規', 'しんき', '网络用语', '新粉；刚入坑的新人', '追星/圈子'],
    ['聖地巡礼', 'せいちじゅんれい', '网络用语', '圣地巡礼（打卡动漫/影视作品的现实取景地）', '二次元/旅游'],
    ['痛バ', 'いたば', '网络用语', '痛包（挂满角色徽章/挂件的应援包）', '追星/二次元'],
    ['アクスタ', 'あくすた', '网络用语', '亚克力立牌（アクリルスタンド）', '周边高频'],
    ['全通', 'ぜんつう', '网络用语', '全勤；巡演/活动场场都去', '追星'],
    ['現場', 'げんば', '网络用语', '线下活动现场（演唱会/握手会/漫展）', '追星'],
    ['参戦', 'さんせん', '网络用语', '去现场看演唱会/参加活动', '追星'],
    ['炎上商法', 'えんじょうしょうほう', '网络用语', '黑红营销；故意引战博流量', 'X/新闻'],
  ];
  const JP_SLANG_MAP = new Map();
  for (let si = 0; si < JP_SLANG_RAW.length; si++) {
    const row = JP_SLANG_RAW[si];
    const obj = { word: row[0], kana: row[1], pos: row[2], meaning: row[3], ctx: row[4] || '' };
    if (!JP_SLANG_MAP.has(row[0])) JP_SLANG_MAP.set(row[0], obj);
    const low = row[0].toLowerCase();
    if (!JP_SLANG_MAP.has(low)) JP_SLANG_MAP.set(low, obj);
    const hira = kataToHiraCore(row[0]);
    if (hira && !JP_SLANG_MAP.has(hira)) JP_SLANG_MAP.set(hira, obj);
  }
  const JP_SLANG_LEXICON = Object.freeze(JP_SLANG_RAW);

  function lookupSlangEntry(word) {
    const w = String(word || '').trim();
    if (!w || w.length > 24) return null;
    if (/^[wｗ]{2,}$/i.test(w)) return JP_SLANG_MAP.get('www');
    if (/^[8８]{3,}$/.test(w)) return JP_SLANG_MAP.get('8888');
    return JP_SLANG_MAP.get(w) || JP_SLANG_MAP.get(w.toLowerCase()) || JP_SLANG_MAP.get(kataToHiraCore(w)) || null;
  }

  // 日文口语拉长音与常见约音规整（供词典二次查找与 MT 预处理；保留正常词汇不误改）
  const SPOKEN_EXACT_REPLACE = [
    [/すげ[えぇー]+/g, 'すごい'],
    [/やべ[えぇー]+/g, 'やばい'],
    [/うめ[えぇー]+/g, 'うまい'],
    [/つえ[えぇー]+/g, 'つよい'],
    [/こえ[えぇー]+/g, 'こわい'],
    [/あぶね[えぇー]+/g, 'あぶない'],
    [/うるせ[えぇー]+/g, 'うるさい'],
    [/ありがて[えぇー]+/g, 'ありがたい'],
    [/やば[ぁーっッ]+い?/g, 'やばい'],
    [/すご[ぉーっッ]+い?/g, 'すごい'],
    [/うま[ぁーっッ]+い?/g, 'うまい'],
    [/ありがと[ぉー]+う?/g, 'ありがとう'],
    [/おはよう?ご?ざ?い?ま?[ぁー]+す/g, 'おはようございます'],
    [/じゃね[？?]?$/g, 'じゃない？'],
    [/っしょ([。！？!?]?)$/g, 'でしょう$1'],
    [/っす([。！？!?]?)$/g, 'です$1'],
  ];
  function normalizeSpokenJapanese(text) {
    let s = String(text || '').trim();
    if (!s) return s;
    // 连续重复小假名/长音拉长（例：やばーーーい → やばい，かわいいいいい → かわいい）
    s = s.replace(/([ぁぃぅぇぉァィゥェォー〜～])\1{1,}/g, '$1');
    s = s.replace(/([あいうえお])\1{2,}/g, '$1');
    for (let i = 0; i < SPOKEN_EXACT_REPLACE.length; i++) {
      s = s.replace(SPOKEN_EXACT_REPLACE[i][0], SPOKEN_EXACT_REPLACE[i][1]);
    }
    return s;
  }

  // —— 2. 复合语法词块聚合（自 SW 下沉 dict-core 托管，保持 CORE_PATTERNS 兼容）——
  const SW_CORE_GRAMMAR_CHUNKS = [
    { pattern: 'に違いない', jlpt: 'N2', meaning: '一定是；肯定是' },
    { pattern: 'わけにはいかない', jlpt: 'N2', meaning: '不能；不可以' },
    { pattern: 'わけがない', jlpt: 'N3', meaning: '不可能；不会有' },
    { pattern: 'てたまらない', jlpt: 'N2', meaning: '…得不得了；…得受不了' },
    { pattern: 'てしょうがない', jlpt: 'N2', meaning: '…得没办法；…得不行' },
    { pattern: 'ざるを得ない', jlpt: 'N2', meaning: '不得不…' },
    { pattern: 'かねない', jlpt: 'N2', meaning: '很可能（发生坏结果）' },
    { pattern: 'っこない', jlpt: 'N2', meaning: '绝不会…' },
    { pattern: 'っぱなし', jlpt: 'N2', meaning: '一直…着；放任不管' },
    { pattern: 'ことはない', jlpt: 'N3', meaning: '不必…；用不着…' },
    { pattern: 'にほかならない', jlpt: 'N1', meaning: '无非是…；正是…' },
    { pattern: 'からには', jlpt: 'N2', meaning: '既然…就…' },
    { pattern: 'あげく', jlpt: 'N2', meaning: '…的结果；到最后' },
  ];
  const _grammarChunkMap = new Map();
  for (const c of SW_CORE_GRAMMAR_CHUNKS) _grammarChunkMap.set(c.pattern, c);
  let _grammarChunkMaxLen = Math.max.apply(null, SW_CORE_GRAMMAR_CHUNKS.map(function (c) { return c.pattern.length; }));
  const _customChunkMap = new Map();
  let _customChunkMaxLen = 0;

  function registerGrammarChunkPatterns(grammarList) {
    for (const g of Array.isArray(grammarList) ? grammarList : []) {
      if (!g) continue;
      const lv = String(g.level || '').toUpperCase();
      const meaning = String(g.mean || '');
      for (const f of Array.isArray(g._forms) ? g._forms : []) {
        const p = String(f || '');
        if (p.length < 2 || p.length > 24) continue;
        if (!/[\u3041-\u3096\u30FC\u3400-\u4DBF\u4E00-\u9FFF]/.test(p)) continue;
        if (_grammarChunkMap.has(p)) continue;
        _grammarChunkMap.set(p, { pattern: p, jlpt: /^N[1-5]$/.test(lv) ? lv : '', meaning: meaning });
        if (p.length > _grammarChunkMaxLen) _grammarChunkMaxLen = p.length;
      }
    }
  }

  function registerCustomGrammarChunkPatterns(chunks) {
    _customChunkMap.clear();
    _customChunkMaxLen = 0;
    for (const c of Array.isArray(chunks) ? chunks : []) {
      if (!c || typeof c !== 'object' || c.enabled === false) continue;
      const lv = String(c.jlpt || '').toUpperCase();
      const meaning = String(c.meaning || '');
      const surfaces = (Array.isArray(c.surfaceVariants) && c.surfaceVariants.length ? c.surfaceVariants : [c.pattern]);
      for (const svRaw of surfaces) {
        const p = String(svRaw == null ? '' : svRaw).trim();
        if (p.length < 2 || p.length > 40) continue;
        if (_grammarChunkMap.has(p)) continue;
        _customChunkMap.set(p, { pattern: p, jlpt: /^N[1-5]$/.test(lv) ? lv : 'CUSTOM', meaning: meaning });
        if (p.length > _customChunkMaxLen) _customChunkMaxLen = p.length;
      }
    }
  }

  function coalesceGrammarChunkTokens(tokens, rawText) {
    if (!Array.isArray(tokens) || !tokens.length) return Array.isArray(tokens) ? tokens : [];
    const isSep = function (w) { return !w || /^[、。，,；;：:！!？?\s\u3000「」『』（）()・…‥\-\－]+$/.test(w); };
    const effMaxLen = Math.max(_grammarChunkMaxLen, _customChunkMaxLen);
    const out = [];
    let i = 0;
    while (i < tokens.length) {
      const head = tokens[i];
      const headW = String((head && head.w) || '');
      const single = !isSep(headW) ? (_grammarChunkMap.get(headW) || _customChunkMap.get(headW) || null) : null;
      if (single) {
        out.push(Object.assign({}, head, {
          isGrammarChunk: true,
          pos: '連語・文型',
          jlpt: single.jlpt || '',
          grammarMeaning: single.meaning || '',
          chunkPattern: single.pattern,
          constituentTokens: [head],
        }));
        i++;
        continue;
      }
      let acc = headW;
      let hit = null;
      let hitEnd = -1;
      let hitAcc = '';
      let j = i + 1;
      while (j < tokens.length && acc.length < effMaxLen) {
        const wj = String((tokens[j] && tokens[j].w) || '');
        if (isSep(wj)) break;
        acc += wj;
        const m = _grammarChunkMap.get(acc) || _customChunkMap.get(acc) || null;
        if (m) { hit = m; hitEnd = j; hitAcc = acc; }
        j++;
      }
      if (hit && hitEnd > i) {
        const covered = tokens.slice(i, hitEnd + 1);
        out.push(Object.assign({}, head, {
          w: hitAcc,
          kana: covered.map(function (t) { return String((t && t.kana) || ''); }).join(''),
          m: hit.meaning || '',
          isGrammarChunk: true,
          pos: '連語・文型',
          jlpt: hit.jlpt || '',
          grammarMeaning: hit.meaning || '',
          chunkPattern: hit.pattern,
          constituentTokens: covered,
        }));
        i = hitEnd + 1;
      } else {
        out.push(head);
        i++;
      }
    }
    return out;
  }
  coalesceGrammarChunkTokens.CORE_PATTERNS = SW_CORE_GRAMMAR_CHUNKS;

  // —— 3. 紧凑形态学二进制解析器 (morph-grammar.bin JPMG v1) 与 Viterbi 连接成本分词 ——
  const MPOS = {
    BOS_EOS: 0, NOUN: 1, NOUN_SAHEN: 2, NOUN_PROPER: 3, PRON: 4, NUM: 5, NOUN_ADV: 6,
    ADJ_NA: 7, ADJ_NO: 8, PREFIX: 9, SUFFIX: 10, ADV: 11, CONJ: 12, RENTAI: 13, INTJ: 14, HOTWORD: 15,
    V1_FULL: 20, V5_FULL: 21, VS_FULL: 22, VK_FULL: 23, ADJ_I_FULL: 24,
    V1_STEM: 40, V1_KATEI: 41, V5_MIZEN_A: 42, V5_VOL_O: 43, V5_RENYO_I: 44, V5S_RENYO_SHI: 45,
    V5_ONBIN_ITE: 46, V5_ONBIN_IDE: 47, V5_ONBIN_NDE: 48, V5_ONBIN_TTE: 49, V5_ONBIN_UTE: 50,
    V5_KATEI_E: 51, VS_STEM_SHI: 52, VS_STEM_SE: 53, VS_STEM_SA: 54, VK_STEM_KI: 55, VK_STEM_KO: 56,
    ADJ_I_KU: 60, ADJ_I_KATT: 61, ADJ_I_KERE: 62, ADJ_I_ROOT: 63,
    PRT_CASE: 90, PRT_TOPIC: 91, PRT_NO: 92, PRT_CONJ: 93, PRT_FINAL: 94, PRT_ADV: 95,
    AUX_MIZEN_NEG: 100, AUX_MIZEN_CLASSICAL: 101, AUX_RENYO_MASU: 102, AUX_TE_VOICELESS: 103,
    AUX_DE_VOICED: 104, AUX_VOL_U: 105, AUX_VOL_YOU: 106, AUX_BA: 107, AUX_PASS_V1: 108,
    AUX_PASS_V5: 109, AUX_COPULA: 110, AUX_ADJ_KATA: 111, AUX_ADJ_KUNEG: 112, AUX_STEM_DERIV: 113,
    INFLECTED_END: 120, PUNCT: 150, UNK_KANJI: 155, UNK_KATA: 156, UNK_HIRA: 157, UNK_OTHER: 158,
  };

  const POS_LABEL_BY_CODE = [
    '', '名词', 'サ変名词', '专有名词', '五段动词', '一段动词', 'サ变动词', 'カ变动词',
    'い形容词', 'な形容词', '副词', '感叹词', '后缀', '前缀', '连语',
  ];

  const KANJI_CHAR_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF々〆ヶ]/;
  const HIRA_ONLY_RE = /^[\u3041-\u3096\u30FC]+$/;
  const KATA_ONLY_RE = /^[\u30A1-\u30FA\u30FC]+$/;
  const SEG_PUNCT_RE = /^[。、，,．・：:；;！？!?「」『』（）()［］\[\]｛｝{}〈〉《》【】“”"'\s\u3000]+$/;

  let _defaultMorphIndex = null;
  function setDefaultMorphIndex(idx) { _defaultMorphIndex = idx || null; return _defaultMorphIndex; }
  function getDefaultMorphIndex() { return _defaultMorphIndex; }

  function decodeUtf8Slice(u8, offset, len) {
    if (len <= 0) return '';
    if (typeof TextDecoder === 'function') {
      return new TextDecoder('utf-8').decode(u8.subarray(offset, offset + len));
    }
    let out = '';
    let i = offset;
    const end = offset + len;
    while (i < end) {
      const c = u8[i++];
      if (c < 0x80) out += String.fromCharCode(c);
      else if (c < 0xe0) out += String.fromCharCode(((c & 0x1f) << 6) | (u8[i++] & 0x3f));
      else if (c < 0xf0) out += String.fromCharCode(((c & 0x0f) << 12) | ((u8[i++] & 0x3f) << 6) | (u8[i++] & 0x3f));
      else {
        const cp = ((c & 0x07) << 18) | ((u8[i++] & 0x3f) << 12) | ((u8[i++] & 0x3f) << 6) | (u8[i++] & 0x3f);
        const adj = cp - 0x10000;
        out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 0x3ff));
      }
    }
    return out;
  }

  function parseMorphGrammarBin(buffer) {
    if (!buffer) return null;
    const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (u8.byteLength < 40) return null;
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (u8[0] !== 0x4a || u8[1] !== 0x50 || u8[2] !== 0x4d || u8[3] !== 0x47) return null; // 'JPMG'
    const version = dv.getUint16(4, true);
    const posCount = dv.getUint16(6, true);
    const secAOffset = dv.getUint32(8, true);
    const secACount = dv.getUint32(12, true);
    const secBOffset = dv.getUint32(16, true);
    const secBLength = dv.getUint32(20, true);
    const lemmaOffset = dv.getUint32(24, true);
    const lemmaCount = dv.getUint32(28, true);
    const secCOffset = dv.getUint32(32, true);
    const secCCount = dv.getUint32(36, true);

    // 1. 解析 Section A 功能语 Map<surf, item[]>
    const funcMap = new Map();
    let maxFuncLen = 1;
    let p = secAOffset;
    for (let i = 0; i < secACount && p < u8.byteLength; i++) {
      const sLen = u8[p++]; const surf = decodeUtf8Slice(u8, p, sLen); p += sLen;
      const lLen = u8[p++]; const lemma = decodeUtf8Slice(u8, p, lLen); p += lLen;
      const rLen = u8[p++]; const read = decodeUtf8Slice(u8, p, rLen); p += rLen;
      const gLen = u8[p++]; const gloss = decodeUtf8Slice(u8, p, gLen); p += gLen;
      const leftId = u8[p++];
      const rightId = u8[p++];
      const cost = dv.getInt16(p, true); p += 2;
      const flags = u8[p++];
      if (surf.length > maxFuncLen) maxFuncLen = surf.length;
      let arr = funcMap.get(surf);
      if (!arr) { arr = []; funcMap.set(surf, arr); }
      arr.push({ surf: surf, lemma: lemma, read: read, gloss: gloss, leftId: leftId, rightId: rightId, cost: cost, flags: flags });
    }

    // 2. Section B 160x160 Int16 矩阵
    const matrix = new Int16Array(posCount * posCount);
    for (let i = 0; i < posCount * posCount && (secBOffset + i * 2 + 1) < u8.byteLength; i++) {
      matrix[i] = dv.getInt16(secBOffset + i * 2, true);
    }

    // 3. Lemma 表
    const lemmas = new Array(lemmaCount);
    p = lemmaOffset;
    for (let i = 0; i < lemmaCount && p < u8.byteLength; i++) {
      const lLen = u8[p++]; const lemma = decodeUtf8Slice(u8, p, lLen); p += lLen;
      const kLen = u8[p++]; const kana = decodeUtf8Slice(u8, p, kLen); p += kLen;
      const gLen = u8[p++]; const gloss = decodeUtf8Slice(u8, p, gLen); p += gLen;
      const posCode = u8[p++];
      const jlpt = u8[p++];
      lemmas[i] = { lemma: lemma, kana: kana, gloss: gloss, pos: POS_LABEL_BY_CODE[posCode] || '名词', jlpt: jlpt };
    }

    // 4. Section C 零拷贝二分索引视图
    const cDataBase = secCOffset + secCCount * 4;
    const readStemSurfAt = function (idx) {
      const rel = dv.getUint32(secCOffset + idx * 4, true);
      const pos = cDataBase + rel;
      const sLen = u8[pos];
      return decodeUtf8Slice(u8, pos + 1, sLen);
    };
    const readStemFullAt = function (idx) {
      const rel = dv.getUint32(secCOffset + idx * 4, true);
      let pos = cDataBase + rel;
      const sLen = u8[pos++]; const surf = decodeUtf8Slice(u8, pos, sLen); pos += sLen;
      const rLen = u8[pos++]; const read = decodeUtf8Slice(u8, pos, rLen); pos += rLen;
      const lemmaIdx = dv.getUint16(pos, true); pos += 2;
      const leftId = u8[pos++];
      const rightId = u8[pos++];
      const cost = dv.getInt16(pos, true); pos += 2;
      const flags = u8[pos++];
      const lm = lemmas[lemmaIdx] || { lemma: surf, kana: read, gloss: '', pos: '', jlpt: 0 };
      return {
        surf: surf,
        read: read,
        lemma: lm.lemma,
        lemmaKana: lm.kana,
        gloss: lm.gloss,
        pos: lm.pos,
        jlpt: lm.jlpt,
        leftId: leftId,
        rightId: rightId,
        cost: cost,
        flags: flags,
      };
    };
    const lookupStems = function (target) {
      if (!target || secCCount === 0) return null;
      let lo = 0;
      let hi = secCCount - 1;
      let hit = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >>> 1;
        const s = readStemSurfAt(mid);
        if (s === target) { hit = mid; hi = mid - 1; }
        else if (s < target) lo = mid + 1;
        else hi = mid - 1;
      }
      if (hit < 0) return null;
      const out = [];
      for (let k = hit; k < secCCount; k++) {
        if (readStemSurfAt(k) !== target) break;
        out.push(readStemFullAt(k));
      }
      return out;
    };

    return {
      version: version,
      posCount: posCount,
      funcMap: funcMap,
      maxFuncLen: maxFuncLen,
      matrix: matrix,
      secCCount: secCCount,
      lemmaCount: lemmaCount,
      lookupStems: lookupStems,
    };
  }

  // 内置轻量兜底功能表（当未传入 morph-grammar.bin 的纯单测沙箱中仍保证精准词界与防 かな 劫持）
  const FALLBACK_FUNC_ENTRIES = [
    ['は', MPOS.PRT_TOPIC, 190, 2], ['が', MPOS.PRT_CASE, 220, 2], ['を', MPOS.PRT_CASE, 200, 2],
    ['に', MPOS.PRT_CASE, 220, 2], ['で', MPOS.PRT_CASE, 240, 2], ['と', MPOS.PRT_CASE, 250, 2],
    ['へ', MPOS.PRT_CASE, 260, 2], ['の', MPOS.PRT_NO, 180, 2], ['も', MPOS.PRT_TOPIC, 230, 2],
    ['から', MPOS.PRT_CASE, 260, 2], ['まで', MPOS.PRT_CASE, 280, 2], ['より', MPOS.PRT_CASE, 300, 2],
    ['だけ', MPOS.PRT_ADV, 280, 2], ['など', MPOS.PRT_ADV, 280, 2], ['しか', MPOS.PRT_TOPIC, 320, 2],
    ['でも', MPOS.PRT_TOPIC, 280, 2], ['けど', MPOS.PRT_CONJ, 260, 2], ['ので', MPOS.PRT_CONJ, 260, 2],
    ['のに', MPOS.PRT_CONJ, 280, 2], ['か', MPOS.PRT_FINAL, 280, 2], ['ね', MPOS.PRT_FINAL, 280, 2],
    ['よ', MPOS.PRT_FINAL, 280, 2], ['かな', MPOS.PRT_FINAL, 950, 2],
    ['です', MPOS.AUX_COPULA, 250, 4], ['でした', MPOS.AUX_COPULA, 260, 4],
    ['だ', MPOS.AUX_COPULA, 280, 4], ['だった', MPOS.AUX_COPULA, 280, 4],
    ['である', MPOS.AUX_COPULA, 280, 4], ['ではない', MPOS.AUX_COPULA, 280, 4],
  ];
  const FALLBACK_FUNC_MAP = new Map();
  for (const r of FALLBACK_FUNC_ENTRIES) {
    FALLBACK_FUNC_MAP.set(r[0], [{ surf: r[0], lemma: r[0], read: r[0], gloss: '', leftId: r[1], rightId: r[1], cost: r[2], flags: r[3] }]);
  }

  function inferLocalDictMpos(entry) {
    const p = String((entry && entry.p) || '');
    if (!p) return MPOS.NOUN;
    if (p.indexOf('一段动词') >= 0) return MPOS.V1_FULL;
    if (p.indexOf('五段动词') >= 0) return MPOS.V5_FULL;
    if (p.indexOf('サ变动词') >= 0) return p.indexOf('名词') >= 0 ? MPOS.NOUN_SAHEN : MPOS.VS_FULL;
    if (p.indexOf('い形容词') >= 0) return MPOS.ADJ_I_FULL;
    if (p.indexOf('な形容词') >= 0) return MPOS.ADJ_NA;
    if (p.indexOf('の形容词') >= 0) return MPOS.ADJ_NO;
    if (p.indexOf('代词') >= 0) return MPOS.PRON;
    if (p.indexOf('数词') >= 0) return MPOS.NUM;
    if (p.indexOf('后缀') >= 0) return MPOS.SUFFIX;
    if (p.indexOf('前缀') >= 0) return MPOS.PREFIX;
    if (p.indexOf('副词') >= 0) return p.indexOf('名词') >= 0 ? MPOS.NOUN_ADV : MPOS.ADV;
    if (p.indexOf('接续词') >= 0) return MPOS.CONJ;
    if (p.indexOf('连体') >= 0) return MPOS.RENTAI;
    if (p.indexOf('感叹词') >= 0) return MPOS.INTJ;
    if (p.indexOf('助词') >= 0) return (entry.k && entry.k[0] === 'かな') ? MPOS.PRT_FINAL : MPOS.PRT_CASE;
    if (p.indexOf('助动词') >= 0) return MPOS.AUX_COPULA;
    return MPOS.NOUN;
  }

  function extractEntryGloss(entry) {
    if (!entry || !Array.isArray(entry.s) || !entry.s.length) return '';
    const first = entry.s[0];
    return (typeof first === 'string' ? first : (first && first.t) || '').split(/[；;]/)[0];
  }

  function entryUsuallyKana(entry) {
    if (!entry || !Array.isArray(entry.s) || !entry.s.length) return false;
    const s0 = entry.s[0];
    return !!(s0 && Array.isArray(s0.m) && s0.m.indexOf('通常假名') >= 0);
  }

  function namesBinaryLookup(namesList, word) {
    if (!Array.isArray(namesList) || !namesList.length || !word) return null;
    let lo = 0;
    let hi = namesList.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const row = namesList[mid];
      const k = row && row[0];
      if (k === word) return row;
      if (k < word) lo = mid + 1;
      else hi = mid - 1;
    }
    return null;
  }

  function deriveInflectedSurfaceReading(surface, lemma, lemmaReading) {
    const k = kataToHiraCore(lemmaReading || '');
    if (!k || !lemma || surface === lemma) return k;
    let p = 0;
    const minL = Math.min(surface.length, lemma.length);
    while (p < minL && surface.charCodeAt(p) === lemma.charCodeAt(p)) p++;
    const lemmaTail = lemma.slice(p);
    const surfTail = surface.slice(p);
    if (lemmaTail && HIRA_ONLY_RE.test(lemmaTail) && k.endsWith(lemmaTail)) {
      return k.slice(0, k.length - lemmaTail.length) + kataToHiraCore(surfTail);
    }
    return k;
  }

  function fallbackTransitionCost(prevRight, nextLeft) {
    if (prevRight === MPOS.PRT_FINAL && nextLeft !== MPOS.BOS_EOS && nextLeft !== MPOS.PUNCT && nextLeft !== MPOS.PRT_FINAL) return 6500;
    if (prevRight === MPOS.UNK_KANJI && nextLeft === MPOS.PRT_FINAL) return 4800;
    if (prevRight >= 1 && prevRight <= 8 && (nextLeft === MPOS.PRT_CASE || nextLeft === MPOS.PRT_TOPIC || nextLeft === MPOS.PRT_NO)) return -260;
    if (prevRight >= 1 && prevRight <= 8 && nextLeft === MPOS.SUFFIX) return -320;
    return 300;
  }

  function segmentSentenceMorph(text, localDict, namesList, morphIndex, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const maxChars = Math.max(50, Math.floor(Number(opts.maxChars) || 300));
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, maxChars);
    if (!t) return [];
    const dict = localDict && typeof localDict.get === 'function' ? localDict : null;
    const morph = morphIndex || _defaultMorphIndex;
    const hasDict = !!(dict && dict.size > 0);
    if (!hasDict && !morph) return [];

    const n = t.length;
    const lattice = Array.from({ length: n }, function () { return []; });
    const transCost = function (l, r) {
      if (morph && morph.matrix && l < morph.posCount && r < morph.posCount) {
        return morph.matrix[l * morph.posCount + r];
      }
      return fallbackTransitionCost(l, r);
    };

    const maxLexLen = 12;
    const funcMap = morph ? morph.funcMap : FALLBACK_FUNC_MAP;
    const maxFuncLen = morph ? morph.maxFuncLen : 4;

    for (let i = 0; i < n; i++) {
      const ch = t[i];
      // 1) 标点与空白单步切分
      if (SEG_PUNCT_RE.test(ch)) {
        let j = i + 1;
        while (j < n && t[j] === ' ') j++;
        const pSurf = t.slice(i, j);
        lattice[i].push({
          end: j, w: pSurf, kana: '', m: '', lemma: pSurf, lemmaKana: '', pos: '', jlpt: 0,
          leftId: MPOS.PUNCT, rightId: MPOS.PUNCT, cost: 100, flags: 0, isName: false,
        });
        continue;
      }

      // 2) 功能语（助词 / 助动词 / 活用语尾链）
      const fMax = Math.min(maxFuncLen, n - i);
      for (let len = fMax; len >= 1; len--) {
        const sub = t.slice(i, i + len);
        const fItems = funcMap.get(sub);
        if (!fItems) continue;
        for (let fi = 0; fi < fItems.length; fi++) {
          const fn = fItems[fi];
          const isPrt = (fn.flags & 2) !== 0;
          lattice[i].push({
            end: i + len,
            w: sub,
            kana: fn.read || sub,
            m: isPrt ? '' : (fn.gloss || ''),
            lemma: fn.lemma || sub,
            lemmaKana: fn.read || sub,
            pos: isPrt ? '助词' : '助动词',
            jlpt: 0,
            leftId: fn.leftId,
            rightId: fn.rightId,
            cost: fn.cost,
            flags: fn.flags,
            isName: false,
          });
        }
      }

      // 3) morph-grammar.bin Section C（活用词干 + 新闻热词 + 直播俚语二分检索）
      if (morph && typeof morph.lookupStems === 'function') {
        const sMax = Math.min(maxLexLen, n - i);
        for (let len = sMax; len >= 1; len--) {
          const sub = t.slice(i, i + len);
          const stems = morph.lookupStems(sub);
          if (!stems) continue;
          for (let si = 0; si < stems.length; si++) {
            const st = stems[si];
            let mGloss = st.gloss || '';
            let jlptVal = st.jlpt || 0;
            // 若原形命中常驻 LOCAL_DICT，优先沿用权威首义项（保持 食べる -> '吃' 等完全一致）
            if (hasDict && st.lemma) {
              const de = dict.get(st.lemma);
              if (de && Array.isArray(de.s) && de.s.length) {
                mGloss = extractEntryGloss(de) || mGloss;
                if (de.j) jlptVal = de.j;
              }
            }
            lattice[i].push({
              end: i + len,
              w: sub,
              kana: st.read || sub,
              m: mGloss,
              lemma: st.lemma || sub,
              lemmaKana: st.lemmaKana || st.read || sub,
              pos: st.pos || '',
              jlpt: jlptVal,
              leftId: st.leftId,
              rightId: st.rightId,
              cost: st.cost,
              flags: st.flags,
              isName: st.leftId === MPOS.NOUN_PROPER,
            });
          }
        }
      }

      // 4) 常驻 LOCAL_DICT 实词查找（支持 1..12 字，含单字后缀如 相[しょう]、省[しょう]）
      if (hasDict) {
        const dMax = Math.min(maxLexLen, n - i);
        for (let len = dMax; len >= 1; len--) {
          const sub = t.slice(i, i + len);
          const hasKanji = KANJI_CHAR_RE.test(sub);
          // 单字纯假名交由功能语表处理，防 1 字假名词条乱撞助词
          if (len === 1 && !hasKanji) continue;
          const e = dict.get(sub) || (!hasKanji ? dict.get(kataToHiraCore(sub)) : null);
          if (e && Array.isArray(e.s) && e.s.length) {
            const mpos = inferLocalDictMpos(e);
            const hasKanjiHead = Array.isArray(e.w) && e.w.length > 0;
            const exactKanjiMatch = hasKanjiHead && e.w.indexOf(sub) >= 0;
            const uk = entryUsuallyKana(e);
            // 关键消歧：本该写汉字的词以纯平假名在句中碰撞（如 金[かな] 撞 かなかった）施加高惩罚！
            let wordCost = 2250 - Math.min(6, len) * 340 - ((e.j ? (6 - e.j) * 25 : 0));
            if (!hasKanji && hasKanjiHead && !exactKanjiMatch && !uk) {
              wordCost += 3400;
            } else if (hasKanji && uk && len <= 2) {
              // 如 人参（通常假名）在新闻汉字复合串 外国人参政権 中适当抬高成本
              wordCost += 520;
            }
            if (len === 1 && mpos !== MPOS.SUFFIX && mpos !== MPOS.PREFIX && mpos !== MPOS.NUM) {
              wordCost += 480;
            }
            const k0 = (e.k && e.k[0]) || '';
            const lemma0 = (exactKanjiMatch ? sub : (e.w && e.w[0]) || k0 || sub);
            lattice[i].push({
              end: i + len,
              w: sub,
              kana: hasKanji ? kataToHiraCore(k0) : (KATA_ONLY_RE.test(sub) ? kataToHiraCore(sub) : ''),
              m: mpos === MPOS.PRT_CASE || mpos === MPOS.PRT_FINAL ? '' : extractEntryGloss(e),
              lemma: lemma0,
              lemmaKana: kataToHiraCore(k0),
              pos: e.p || '名词',
              jlpt: e.j || 0,
              leftId: mpos,
              rightId: mpos,
              cost: wordCost,
              flags: 0,
              isName: false,
            });
          }
        }

        // 4b) 若未加载 morph-grammar.bin（或遇罕见复合活用），用 deinflectCandidates 兜底整块活用词
        if (!morph && KANJI_CHAR_RE.test(ch)) {
          const infMax = Math.min(10, n - i);
          for (let len = infMax; len >= 2; len--) {
            const sub = t.slice(i, i + len);
            if (dict.has(sub)) continue;
            const inf = localDictLookupInflected(sub, dict);
            if (inf.entry && inf.lemma) {
              const k0 = (inf.entry.k && inf.entry.k[0]) || '';
              const mpos = inferLocalDictMpos(inf.entry);
              lattice[i].push({
                end: i + len,
                w: sub,
                kana: deriveInflectedSurfaceReading(sub, inf.lemma, k0),
                m: extractEntryGloss(inf.entry),
                lemma: inf.lemma,
                lemmaKana: kataToHiraCore(k0),
                pos: inf.entry.p || '动词',
                jlpt: inf.entry.j || 0,
                leftId: mpos,
                rightId: MPOS.INFLECTED_END,
                cost: 2100 - Math.min(6, len) * 280,
                flags: 0,
                isName: false,
              });
            }
          }
        }
      }

      // 5) 专有名词库 NAMES_LIST 二分查找（长度 2..8 含汉字词，支撑新闻人名/地名/机构青色微标）
      if (Array.isArray(namesList) && namesList.length > 0 && KANJI_CHAR_RE.test(ch)) {
        const nMax = Math.min(8, n - i);
        for (let len = nMax; len >= 2; len--) {
          const sub = t.slice(i, i + len);
          if (hasDict && dict.has(sub)) continue; // 常用普通词优先于同形人名
          const nrow = namesBinaryLookup(namesList, sub);
          if (nrow) {
            const reb = kataToHiraCore(nrow[1] || '');
            const cat = String(nrow[2] || '专有名');
            lattice[i].push({
              end: i + len,
              w: sub,
              kana: reb,
              m: cat,
              lemma: sub,
              lemmaKana: reb,
              pos: '专有名词',
              jlpt: 0,
              leftId: MPOS.NOUN_PROPER,
              rightId: MPOS.NOUN_PROPER,
              cost: 2350 - Math.min(6, len) * 310,
              flags: 0,
              isName: true,
            });
          }
        }
      }

      // 6) 未知词保底节点（片假名外来语连续成块，单字保底确保图恒连通）
      if (KATA_ONLY_RE.test(ch)) {
        let j = i + 1;
        while (j < n && KATA_ONLY_RE.test(t[j]) && j - i < 16) j++;
        const kataRun = t.slice(i, j);
        lattice[i].push({
          end: j, w: kataRun, kana: kataToHiraCore(kataRun), m: '', lemma: kataRun,
          lemmaKana: kataToHiraCore(kataRun), pos: '名词', jlpt: 0,
          leftId: MPOS.UNK_KATA, rightId: MPOS.NOUN, cost: 3400, flags: 0, isName: false,
        });
      }
      const unkPos = KANJI_CHAR_RE.test(ch) ? MPOS.UNK_KANJI : HIRA_ONLY_RE.test(ch) ? MPOS.UNK_HIRA : MPOS.UNK_OTHER;
      lattice[i].push({
        end: i + 1, w: ch, kana: '', m: '', lemma: ch, lemmaKana: '', pos: '', jlpt: 0,
        leftId: unkPos, rightId: unkPos, cost: 5200, flags: 0, isName: false,
      });
    }

    // —— Viterbi 前向动态规划 ——
    const INF = 1e15;
    // 每个字符偏移维护各候选的最小累计成本与回溯指针
    const endBuckets = Array.from({ length: n + 1 }, function () { return []; });
    endBuckets[0].push({ rightId: MPOS.BOS_EOS, totalCost: 0, prevBucketIdx: -1, edge: null, startPos: 0 });

    for (let i = 0; i < n; i++) {
      const prevs = endBuckets[i];
      if (!prevs.length) continue;
      const edges = lattice[i];
      for (let ei = 0; ei < edges.length; ei++) {
        const edge = edges[ei];
        let bestCost = INF;
        let bestPrev = -1;
        for (let pi = 0; pi < prevs.length; pi++) {
          const candCost = prevs[pi].totalCost + transCost(prevs[pi].rightId, edge.leftId) + edge.cost;
          if (candCost < bestCost) {
            bestCost = candCost;
            bestPrev = pi;
          }
        }
        if (bestPrev >= 0) {
          endBuckets[edge.end].push({
            rightId: edge.rightId,
            totalCost: bestCost,
            prevBucketIdx: bestPrev,
            edge: edge,
            startPos: i,
          });
        }
      }
    }

    const finals = endBuckets[n];
    if (!finals.length) return [{ w: t, kana: '', m: '' }];
    let bestFinalIdx = 0;
    let bestFinalScore = INF;
    for (let fi = 0; fi < finals.length; fi++) {
      const sc = finals[fi].totalCost + transCost(finals[fi].rightId, MPOS.BOS_EOS);
      if (sc < bestFinalScore) {
        bestFinalScore = sc;
        bestFinalIdx = fi;
      }
    }

    // 回溯最优路径
    const rawEdges = [];
    let curPos = n;
    let curIdx = bestFinalIdx;
    while (curPos > 0 && curIdx >= 0) {
      const node = endBuckets[curPos][curIdx];
      if (!node || !node.edge) break;
      rawEdges.push(node.edge);
      curPos = node.startPos;
      curIdx = node.prevBucketIdx;
    }
    rawEdges.reverse();

    // 后处理：合并「拘束词干 (flags&1) + 紧随活用语尾 (flags&1)」为单一完整活用词 token，
    // 并合并连续未知单字，保持点词粒度与送假名剥离 100% 精准！
    const tokens = [];
    let k = 0;
    while (k < rawEdges.length) {
      const cur = rawEdges[k];
      if ((cur.flags & 1) !== 0 && cur.leftId >= 20 && cur.leftId <= 65) {
        let wAcc = cur.w;
        let kanaAcc = cur.kana;
        let j = k + 1;
        while (j < rawEdges.length && (rawEdges[j].flags & 1) !== 0 && rawEdges[j].leftId >= 100) {
          // 保留「ざるを得ない」完整句型词块机会
          if (rawEdges[j].w === 'ざる' && rawEdges[j + 1] && rawEdges[j + 1].w === 'を') break;
          wAcc += rawEdges[j].w;
          kanaAcc += rawEdges[j].kana;
          j++;
        }
        tokens.push({
          w: wAcc,
          kana: KANJI_CHAR_RE.test(wAcc) ? kanaAcc : '',
          m: cur.m || '',
          lemma: cur.lemma || wAcc,
          lemmaKana: cur.lemmaKana || kanaAcc,
          pos: cur.pos || '',
          jlpt: cur.jlpt || 0,
          isName: false,
        });
        k = j;
        continue;
      }
      // 连续未知假名/拉丁残片合并（与原 flushPlain 一致）
      if (cur.leftId >= MPOS.UNK_KANJI && !cur.m) {
        let wUnk = cur.w;
        let j = k + 1;
        while (j < rawEdges.length && rawEdges[j].leftId >= MPOS.UNK_KANJI && !rawEdges[j].m && wUnk.length < 24) {
          wUnk += rawEdges[j].w;
          j++;
        }
        let kanaUnk = '';
        let mUnk = '';
        let lemmaUnk = wUnk;
        if (hasDict && wUnk.length >= 2 && wUnk.length <= 24) {
          const inf = localDictLookupInflected(wUnk, dict);
          if (inf.entry && Array.isArray(inf.entry.s) && inf.entry.s.length) {
            const k0 = (inf.entry.k && inf.entry.k[0]) || '';
            lemmaUnk = inf.lemma || (inf.entry.w && inf.entry.w[0]) || wUnk;
            kanaUnk = deriveInflectedSurfaceReading(wUnk, lemmaUnk, k0);
            mUnk = extractEntryGloss(inf.entry);
          }
        }
        tokens.push({ w: wUnk, kana: kanaUnk, m: mUnk, lemma: lemmaUnk, lemmaKana: kanaUnk, pos: '', jlpt: 0, isName: false });
        k = j;
        continue;
      }
      tokens.push({
        w: cur.w,
        kana: KANJI_CHAR_RE.test(cur.w) ? (cur.kana || '') : '',
        m: cur.m || '',
        lemma: cur.lemma || cur.w,
        lemmaKana: cur.lemmaKana || cur.kana || '',
        pos: cur.pos || '',
        jlpt: cur.jlpt || 0,
        isName: Boolean(cur.isName),
      });
      k++;
    }
    return tokens.slice(0, 160);
  }

  function segmentSentenceWithDict(text, localDict, namesList, morphIndex, options) {
    return segmentSentenceMorph(text, localDict, namesList, morphIndex, options);
  }

  // —— 4. 送假名精准剥离纯函数 splitOkuriganaSegments(surface, reading) ——
  // 保证 segments.map(s => s.text).join('') === surface 恒成立！
  // 示例：'見送った' + 'みおくった' → [{ text: '見送', ruby: 'みおく' }, { text: 'った' }]
  //       '切り抜き' + 'きりぬき'   → [{ text: '切', ruby: 'き' }, { text: 'り' }, { text: '抜', ruby: 'ぬ' }, { text: 'き' }]
  //       '相'       + 'しょう'     → [{ text: '相', ruby: 'しょう' }]
  function splitOkuriganaSegments(surface, reading) {
    const surf = String(surface || '');
    if (!surf) return [];
    const readHira = kataToHiraCore(String(reading || '').trim());
    if (!readHira || !KANJI_CHAR_RE.test(surf) || kataToHiraCore(surf) === readHira) {
      return [{ text: surf }];
    }

    const surfHira = kataToHiraCore(surf);
    let sStart = 0;
    let rStart = 0;
    while (sStart < surf.length && rStart < readHira.length && !KANJI_CHAR_RE.test(surf[sStart]) && surfHira[sStart] === readHira[rStart]) {
      sStart++;
      rStart++;
    }

    let sEnd = surf.length;
    let rEnd = readHira.length;
    while (sEnd > sStart && rEnd > rStart && !KANJI_CHAR_RE.test(surf[sEnd - 1]) && surfHira[sEnd - 1] === readHira[rEnd - 1]) {
      sEnd--;
      rEnd--;
    }

    const out = [];
    if (sStart > 0) out.push({ text: surf.slice(0, sStart) });

    const midSurf = surf.slice(sStart, sEnd);
    const midRead = readHira.slice(rStart, rEnd);

    if (midSurf) {
      if (!midRead) {
        out.push({ text: midSurf });
      } else {
        // 将中间段拆为交替的 [KanjiBlock, KanaBlock, KanjiBlock, ...] 以精准剥离中置送假名（如 切り抜き / 朝ご飯）
        const blocks = [];
        let bi = 0;
        while (bi < midSurf.length) {
          const isK = KANJI_CHAR_RE.test(midSurf[bi]);
          let bj = bi + 1;
          while (bj < midSurf.length && KANJI_CHAR_RE.test(midSurf[bj]) === isK) bj++;
          blocks.push({ text: midSurf.slice(bi, bj), isKanji: isK, hira: kataToHiraCore(midSurf.slice(bi, bj)) });
          bi = bj;
        }
        if (blocks.length === 1 && blocks[0].isKanji) {
          out.push({ text: midSurf, ruby: midRead });
        } else {
          // 递归锚定中置假名块，要求每个汉字块至少分得 1 个假名拍
          const matchBlocks = function (bIdx, rPos) {
            if (bIdx >= blocks.length) return rPos === midRead.length ? [] : null;
            const blk = blocks[bIdx];
            if (!blk.isKanji) {
              if (midRead.slice(rPos, rPos + blk.hira.length) !== blk.hira) return null;
              const tail = matchBlocks(bIdx + 1, rPos + blk.hira.length);
              return tail ? [{ text: blk.text }].concat(tail) : null;
            }
            if (bIdx === blocks.length - 1) {
              const rem = midRead.slice(rPos);
              return rem.length >= 1 ? [{ text: blk.text, ruby: rem }] : null;
            }
            const nextKanaBlk = blocks[bIdx + 1];
            const minNextPos = rPos + 1;
            let searchFrom = minNextPos;
            while (searchFrom <= midRead.length - nextKanaBlk.hira.length) {
              const found = midRead.indexOf(nextKanaBlk.hira, searchFrom);
              if (found < 0) break;
              const subTail = matchBlocks(bIdx + 1, found);
              if (subTail) {
                return [{ text: blk.text, ruby: midRead.slice(rPos, found) }].concat(subTail);
              }
              searchFrom = found + 1;
            }
            return null;
          };
          const aligned = matchBlocks(0, 0);
          if (aligned && aligned.length) {
            for (let ai = 0; ai < aligned.length; ai++) out.push(aligned[ai]);
          } else {
            out.push({ text: midSurf, ruby: midRead });
          }
        }
      }
    }

    if (sEnd < surf.length) out.push({ text: surf.slice(sEnd) });
    return out;
  }

  // —— 5. 四态智能注音与高低声调批处理纯函数 annotateFuriganaParagraphs(texts, options) ——
  function normalizeJlptTag(j) {
    if (typeof j === 'string') {
      const m = /^N([1-5])$/i.exec(j.trim());
      if (m) return { tag: 'N' + m[1], num: Number(m[1]) };
    }
    const n = Number(j);
    if (n >= 1 && n <= 5) return { tag: 'N' + Math.floor(n), num: Math.floor(n) };
    return { tag: '', num: 0 };
  }

  function shouldAnnotateForLevel(levelFilter, jlptNum) {
    const lf = String(levelFilter || 'all').trim();
    if (lf === 'vocab_only') return false;
    if (lf === 'N1_only' || lf === 'N1') return jlptNum === 0 || jlptNum === 1;
    if (lf === 'N2+') return jlptNum === 0 || jlptNum <= 2;
    if (lf === 'N3+') return jlptNum === 0 || jlptNum <= 3;
    if (lf === 'N4+') return jlptNum === 0 || jlptNum <= 4;
    return true; // 'all'
  }

  function lookupPitchCore(pitchDict, word, reading, lemma, lemmaKana, altWords) {
    if (!pitchDict || typeof pitchDict.get !== 'function' || !pitchDict.size) return '';
    const r = kataToHiraCore(reading || '');
    if (word && r) {
      const direct = pitchDict.get(word + '\t' + r);
      if (direct) return direct;
    }
    const lk = kataToHiraCore(lemmaKana || '');
    if (lemma && lk) {
      const base = pitchDict.get(lemma + '\t' + lk);
      if (base) return base;
    }
    // 兜底：纯假名查词（如 たべる/ありがとう/はし）经词条主汉字词头（hit.w）反查音调核
    if (Array.isArray(altWords) && (r || lk)) {
      const rk = r || lk;
      for (let i = 0; i < altWords.length; i++) {
        const aw = String(altWords[i] || '').trim();
        if (!aw) continue;
        const hit = pitchDict.get(aw + '\t' + rk);
        if (hit) return hit;
      }
    }
    return '';
  }

  function splitLongTextForMorph(text, chunkLimit) {
    const lim = chunkLimit || 280;
    const s = String(text || '');
    if (s.length <= lim) return [s];
    const chunks = [];
    let rest = s;
    while (rest.length > lim) {
      let cut = -1;
      for (let i = lim - 1; i >= Math.floor(lim / 2); i--) {
        if ('。．！？!?…」』\n、，'.indexOf(rest.charAt(i)) >= 0) { cut = i + 1; break; }
      }
      if (cut < 0) cut = lim;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    if (rest) chunks.push(rest);
    return chunks;
  }

  function annotateFuriganaParagraphs(texts, options) {
    const srcTexts = Array.isArray(texts) ? texts : [];
    const opts = options && typeof options === 'object' ? options : {};
    const levelFilter = String(opts.levelFilter || 'all').trim() || 'all';
    const includePitch = opts.includePitch !== false;
    const localDict = opts.localDict || null;
    const namesList = opts.namesList || null;
    const pitchDict = includePitch ? (opts.pitchDict || null) : null;
    const morphIndex = opts.morphIndex || _defaultMorphIndex;

    const knownMap = opts.knownMap && typeof opts.knownMap === 'object' ? opts.knownMap : {};
    const vocabSet = new Set();
    if (opts.vocabSet instanceof Set) {
      for (const v of opts.vocabSet) vocabSet.add(normalizeVocabWordCore(v));
    } else if (Array.isArray(opts.vocabList)) {
      for (let i = 0; i < opts.vocabList.length; i++) {
        const it = opts.vocabList[i];
        if (!it) continue;
        const wKey = normalizeVocabWordCore(typeof it === 'string' ? it : it.word);
        if (wKey) vocabSet.add(wKey);
      }
    }

    const isKnownWord = function (w, lemma) {
      const kw = normalizeVocabWordCore(w);
      const kl = normalizeVocabWordCore(lemma);
      return (kw && Object.prototype.hasOwnProperty.call(knownMap, kw))
        || (kl && Object.prototype.hasOwnProperty.call(knownMap, kl));
    };
    const isInVocab = function (w, lemma) {
      const kw = normalizeVocabWordCore(w);
      const kl = normalizeVocabWordCore(lemma);
      return (kw && vocabSet.has(kw)) || (kl && vocabSet.has(kl));
    };

    const paragraphs = [];
    for (let pi = 0; pi < srcTexts.length; pi++) {
      const raw = String(srcTexts[pi] == null ? '' : srcTexts[pi]).slice(0, 1800);
      if (!raw.trim()) {
        paragraphs.push({ pi: pi, items: [], tokens: [] });
        continue;
      }
      const chunks = splitLongTextForMorph(raw, 280);
      const items = [];
      for (let ci = 0; ci < chunks.length; ci++) {
        const toks = segmentSentenceMorph(chunks[ci], localDict, namesList, morphIndex, { maxChars: 300 });
        for (let ti = 0; ti < toks.length; ti++) {
          const tk = toks[ti];
          const w = String((tk && tk.w) || '');
          const reading = kataToHiraCore(String((tk && tk.kana) || ''));
          if (!w || !reading || !KANJI_CHAR_RE.test(w) || kataToHiraCore(w) === reading) continue;

          const lemma = String(tk.lemma || w);
          const lemmaKana = String(tk.lemmaKana || reading);
          const jlptInfo = normalizeJlptTag(tk.jlpt);
          let state = 'annotate';
          if (isKnownWord(w, lemma)) {
            state = 'hidden';
          } else if (isInVocab(w, lemma)) {
            state = 'vocab';
          } else if (tk.isName) {
            state = levelFilter === 'vocab_only' ? 'hidden' : 'name';
          } else if (!shouldAnnotateForLevel(levelFilter, jlptInfo.num)) {
            state = 'hidden';
          }

          const segments = splitOkuriganaSegments(w, reading);
          const pitch = includePitch ? lookupPitchCore(pitchDict, w, reading, lemma, lemmaKana) : '';
          items.push({
            w: w,
            surface: w,
            reading: reading,
            lemma: lemma,
            jlpt: jlptInfo.tag,
            jlptNum: jlptInfo.num,
            state: state,
            pitch: pitch,
            m: tk.m || '',
            segments: segments,
          });
        }
      }
      paragraphs.push({ pi: pi, items: items, tokens: items });
    }

    return {
      ok: true,
      levelFilter: levelFilter,
      includePitch: includePitch,
      paragraphs: paragraphs,
      results: paragraphs,
    };
  }

  // —— 6. YouTube 直播 Roll-up 字幕行级 LCS / 前缀延续增量对齐器 diffRollupCaptionLines ——
  function normalizeRollupLines(input) {
    if (Array.isArray(input)) {
      return input.map(function (s) { return String(s == null ? '' : s).trim(); }).filter(Boolean);
    }
    if (typeof input === 'string') {
      return input.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    }
    return [];
  }

  function rollupLineMatchesOrGrew(prevLine, nextLine) {
    if (!prevLine || !nextLine) return false;
    if (prevLine === nextLine) return true;
    // 流式字幕同一行继续追加词尾（如 '岸田首相は' → '岸田首相は会見で'）
    if (prevLine.length >= 2 && nextLine.indexOf(prevLine) === 0) return true;
    return false;
  }

  function diffRollupCaptionLines(prevLines, nextLines) {
    const prev = normalizeRollupLines(prevLines);
    const next = normalizeRollupLines(nextLines);
    if (!prev.length && !next.length) {
      return { committedLines: [], retainedLines: [], addedLines: [], activeLine: '', activeDelta: '', lcsCount: 0, changed: false };
    }
    if (!prev.length) {
      const last = next[next.length - 1] || '';
      return { committedLines: [], retainedLines: [], addedLines: next.slice(), activeLine: last, activeDelta: last, lcsCount: 0, changed: true };
    }
    if (!next.length) {
      return { committedLines: prev.slice(), retainedLines: [], addedLines: [], activeLine: '', activeDelta: '', lcsCount: 0, changed: true };
    }
    if (prev.length === next.length && prev.every(function (v, idx) { return v === next[idx]; })) {
      return { committedLines: [], retainedLines: next.slice(), addedLines: [], activeLine: next[next.length - 1], activeDelta: '', lcsCount: next.length, changed: false };
    }

    // 1) 优先检测标准 Roll-up 滑窗重叠：prev 的后缀 === next 的前缀（支持末行生长）
    const maxOverlap = Math.min(prev.length, next.length);
    let bestOverlap = 0;
    for (let k = maxOverlap; k >= 1; k--) {
      let ok = true;
      for (let idx = 0; idx < k; idx++) {
        const pLine = prev[prev.length - k + idx];
        const nLine = next[idx];
        const isLastPrev = (idx === k - 1);
        if (isLastPrev ? !rollupLineMatchesOrGrew(pLine, nLine) : pLine !== nLine) {
          ok = false;
          break;
        }
      }
      if (ok) { bestOverlap = k; break; }
    }

    if (bestOverlap > 0) {
      const committed = prev.slice(0, prev.length - bestOverlap);
      const retained = next.slice(0, bestOverlap);
      const added = next.slice(bestOverlap);
      const activeLine = next[next.length - 1] || '';
      let activeDelta = activeLine;
      if (added.length === 0) {
        const matchedPrev = prev[prev.length - 1] || '';
        activeDelta = activeLine.indexOf(matchedPrev) === 0 ? activeLine.slice(matchedPrev.length) : activeLine;
      }
      return {
        committedLines: committed,
        retainedLines: retained,
        addedLines: added,
        activeLine: activeLine,
        activeDelta: activeDelta,
        lcsCount: bestOverlap,
        changed: true,
      };
    }

    // 2) 通用行级 LCS 对齐（应对 YouTube 中间空行抖动或重排）
    const m = prev.length;
    const n = next.length;
    const dp = Array.from({ length: m + 1 }, function () { return new Array(n + 1).fill(0); });
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (rollupLineMatchesOrGrew(prev[i], next[j])) dp[i][j] = 1 + dp[i + 1][j + 1];
        else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const matchedPrevIdx = new Set();
    const matchedNextIdx = new Set();
    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (rollupLineMatchesOrGrew(prev[i], next[j])) {
        matchedPrevIdx.add(i);
        matchedNextIdx.add(j);
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i++;
      } else {
        j++;
      }
    }

    const committed = [];
    for (let pi = 0; pi < m; pi++) {
      if (!matchedPrevIdx.has(pi)) committed.push(prev[pi]);
    }
    const retained = [];
    const added = [];
    for (let nj = 0; nj < n; nj++) {
      if (matchedNextIdx.has(nj)) retained.push(next[nj]);
      else added.push(next[nj]);
    }
    const activeLine = next[n - 1] || '';
    return {
      committedLines: committed,
      retainedLines: retained,
      addedLines: added,
      activeLine: activeLine,
      activeDelta: matchedNextIdx.has(n - 1) ? '' : activeLine,
      lcsCount: dp[0][0],
      changed: true,
    };
  }

  // —— 7. Sentence Mining 2.0 富媒体直推 AnkiConnect (ankiConnectPushMiningCard) ——
  const JP_MINING_V2_FIELDS = Object.freeze([
    'Word', 'Reading', 'Meaning', 'Sentence', 'SentenceTranslation',
    'Audio', 'Image', 'Pitch', 'Etymology', 'Source',
  ]);
  const BASIC_MODEL_CANDIDATES = Object.freeze(['Basic', '问答题', '基本', 'ベーシック']);
  const JP_MINING_V2_CSS = '.card { font-family: "Hiragino Sans", "Yu Gothic", "Meiryo", sans-serif; font-size: 20px; text-align: center; color: #1f2328; background: #ffffff; line-height: 1.6; }\n.jpt-word { font-size: 32px; font-weight: 700; margin-bottom: 6px; }\n.jpt-reading { font-size: 18px; color: #57606a; margin-bottom: 12px; }\n.jpt-sentence { font-size: 20px; margin: 14px 0; }\n.jpt-hl { color: #4f46e5; font-weight: 700; }\n.jpt-img img { max-width: 480px; border-radius: 8px; margin-top: 10px; }\n.jpt-meta { font-size: 13px; color: #6e7781; margin-top: 12px; }';

  function stripDataUrlBase64(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    const idx = s.indexOf(';base64,');
    if (s.indexOf('data:') === 0 && idx > 0) return s.slice(idx + 8).trim();
    const comma = s.indexOf(',');
    if (s.indexOf('data:') === 0 && comma > 0) return s.slice(comma + 1).trim();
    return s;
  }

  function escapeHtmlForAnki(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function highlightTargetInSentence(sentence, word) {
    const s = String(sentence == null ? '' : sentence).trim();
    const w = String(word == null ? '' : word).trim();
    if (!s) return '';
    const escS = escapeHtmlForAnki(s);
    const escW = escapeHtmlForAnki(w);
    if (!escW || escS.indexOf(escW) < 0) return escS;
    return escS.split(escW).join('<b class="jpt-hl">' + escW + '</b>');
  }

  async function ankiInvokeRich(action, params, options) {
    const opts = options && typeof options === 'object' ? options : {};
    const endpoint = String(opts.endpoint || 'http://127.0.0.1:8765').replace(/\/$/, '');
    const fetchFn = typeof opts.fetchImpl === 'function' ? opts.fetchImpl : (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) throw Object.assign(new Error('fetch unavailable'), { net: true });
    let res;
    try {
      res = await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: action, version: 6, params: params || {} }),
      });
    } catch (_) {
      throw Object.assign(new Error('Anki 未运行或 AnkiConnect 未安装'), { net: true, errorCode: 'ANKI_UNREACHABLE' });
    }
    if (res && res.status === 403) {
      throw Object.assign(
        new Error('AnkiConnect CORS Origin 被拒（HTTP 403），请在 AnkiConnect webCorsOriginList 添加扩展源或重载扩展'),
        { cors: true, errorCode: 'ANKI_CORS_BLOCKED' }
      );
    }
    const text = res && typeof res.text === 'function' ? await res.text().catch(function () { return ''; }) : '';
    let data = null;
    try {
      data = text ? JSON.parse(text) : (res && typeof res.json === 'function' ? await res.json() : null);
    } catch (_) {
      if (res && res.status >= 400) {
        throw Object.assign(new Error('AnkiConnect HTTP ' + res.status), { cors: res.status === 403, errorCode: res.status === 403 ? 'ANKI_CORS_BLOCKED' : 'ANKI_HTTP_ERROR' });
      }
    }
    if (!data || data.error) {
      const msg = String((data && data.error) || 'AnkiConnect 响应异常');
      const isCors = /origin|cors|403/i.test(msg);
      throw Object.assign(new Error(msg), { anki: true, cors: isCors, errorCode: isCors ? 'ANKI_CORS_BLOCKED' : 'ANKI_API_ERROR' });
    }
    return data.result;
  }

  async function ankiConnectPushMiningCard(card, cfg) {
    const c = card && typeof card === 'object' ? card : {};
    const conf = cfg && typeof cfg === 'object' ? cfg : {};
    const deck = String(conf.deckName || c.deckName || '日语生词本').trim() || '日语生词本';
    const wantModel = String(conf.modelName || c.modelName || 'JP-Mining-v2').trim() || 'JP-Mining-v2';
    const invokeOpts = { endpoint: conf.endpoint, fetchImpl: conf.fetchImpl };

    const word = String(c.word || c.expression || c.surface || '').trim();
    const reading = String(c.reading || c.kana || '').trim();
    const meaning = String(c.meaning || '').trim();
    const sentence = String(c.sentenceHtml || c.sentence || c.contextSentence || c.sentencePlain || '').trim();
    const sentenceTrans = String(c.sentenceTranslation || c.sentenceTrans || c.sentenceZh || c.translation || c.zh || '').trim();
    const pitch = String(c.pitch || '').trim();
    const etymon = String(c.etymology || c.etymon || c.notes || '').trim();
    const source = String(c.sourceTitle || c.title || c.sourceUrl || c.url || '').trim();
    if (!word && !sentence) {
      return { ok: false, code: 'INVALID_CARD', errorCode: 'INVALID_CARD', error: '制卡内容为空（需包含单词或句子）' };
    }

    try {
      // 1) 牌组存在性保障
      const decks = await ankiInvokeRich('deckNames', {}, invokeOpts);
      if (Array.isArray(decks) && decks.indexOf(deck) < 0) {
        await ankiInvokeRich('createDeck', { deck: deck }, invokeOpts);
      }

      // 2) 媒体文件纯 Base64 写入 Anki 媒体库 (storeMediaFile)
      const mediaId = String(c.id || (Date.now().toString(36) + '_' + djb2UnsignedHash(word + '|' + sentence).toString(36).slice(0, 6))).replace(/[^a-zA-Z0-9_-]/g, '');
      let audioFilename = '';
      let audioTag = '';
      const rawAudio = c.audioDataUrl || c.audioBase64 || '';
      if (rawAudio) {
        const audioB64 = stripDataUrlBase64(rawAudio);
        if (audioB64) {
          const audExt = /^data:audio\/webm/i.test(String(rawAudio)) ? 'webm' : /^data:audio\/mpeg/i.test(String(rawAudio)) ? 'mp3' : 'wav';
          audioFilename = 'jpt_aud_' + mediaId + '.' + audExt;
          await ankiInvokeRich('storeMediaFile', { filename: audioFilename, data: audioB64 }, invokeOpts);
          audioTag = '[sound:' + audioFilename + ']';
        }
      }

      let imageFilename = '';
      let imageTag = '';
      const rawImage = c.imageDataUrl || c.screenshotDataUrl || c.imageBase64 || c.screenshotBase64 || '';
      if (rawImage) {
        const imgB64 = stripDataUrlBase64(rawImage);
        if (imgB64) {
          const imgExt = /^data:image\/png/i.test(String(rawImage)) ? 'png' : /^data:image\/jpeg/i.test(String(rawImage)) ? 'jpg' : 'webp';
          imageFilename = 'jpt_img_' + mediaId + '.' + imgExt;
          await ankiInvokeRich('storeMediaFile', { filename: imageFilename, data: imgB64 }, invokeOpts);
          imageTag = '<img src="' + imageFilename + '">';
        }
      }

      // 3) 模板解析：优先 JP-Mining-v2 十字段富模板（不存在则自动 createModel），失败或多语言基础模式动态探测字段
      const models = await ankiInvokeRich('modelNames', {}, invokeOpts);
      const modelList = Array.isArray(models) ? models : [];
      let chosenModel = wantModel;
      let modelFields = null;

      if (wantModel === 'JP-Mining-v2') {
        if (modelList.indexOf('JP-Mining-v2') < 0) {
          try {
            await ankiInvokeRich('createModel', {
              modelName: 'JP-Mining-v2',
              inOrderFields: Array.from(JP_MINING_V2_FIELDS),
              css: JP_MINING_V2_CSS,
              cardTemplates: [{
                Name: 'JP Mining Card',
                Front: '<div class="jpt-word">{{Word}}</div><div class="jpt-sentence">{{Sentence}}</div>',
                Back: '{{FrontSide}}<hr id="answer"><div class="jpt-reading">{{Reading}} {{#Pitch}}· [{{Pitch}}]{{/Pitch}}</div><div class="jpt-meaning">{{Meaning}}</div>{{#SentenceTranslation}}<div class="jpt-trans">{{SentenceTranslation}}</div>{{/SentenceTranslation}}<div class="jpt-aud">{{Audio}}</div><div class="jpt-img">{{Image}}</div><div class="jpt-meta">{{Etymology}} {{Source}}</div>',
              }],
            }, invokeOpts);
            modelFields = Array.from(JP_MINING_V2_FIELDS);
          } catch (_) {
            chosenModel = '';
          }
        }
        if (chosenModel === 'JP-Mining-v2' && !modelFields) {
          const mf = await ankiInvokeRich('modelFieldNames', { modelName: 'JP-Mining-v2' }, invokeOpts).catch(function () { return null; });
          modelFields = Array.isArray(mf) && mf.length ? mf : Array.from(JP_MINING_V2_FIELDS);
        }
      }

      if (!chosenModel || (chosenModel !== 'JP-Mining-v2' && modelList.length && modelList.indexOf(chosenModel) < 0)) {
        chosenModel = '';
        for (let bi = 0; bi < BASIC_MODEL_CANDIDATES.length; bi++) {
          if (modelList.indexOf(BASIC_MODEL_CANDIDATES[bi]) >= 0) {
            chosenModel = BASIC_MODEL_CANDIDATES[bi];
            break;
          }
        }
        if (!chosenModel) chosenModel = modelList[0] || 'Basic';
      }

      if (!modelFields) {
        const mf = await ankiInvokeRich('modelFieldNames', { modelName: chosenModel }, invokeOpts).catch(function () { return null; });
        modelFields = Array.isArray(mf) && mf.length ? mf : ['Front', 'Back'];
      }

      // 4) 组装字段映射
      const hlSentence = highlightTargetInSentence(sentence, word);
      const richValues = {
        Word: escapeHtmlForAnki(word || sentence.slice(0, 30)),
        Reading: escapeHtmlForAnki(reading),
        Meaning: escapeHtmlForAnki(meaning),
        Sentence: hlSentence,
        SentenceTranslation: escapeHtmlForAnki(sentenceTrans),
        Audio: audioTag,
        Image: imageTag,
        Pitch: escapeHtmlForAnki(pitch),
        Etymology: escapeHtmlForAnki(etymon),
        Source: escapeHtmlForAnki(source),
      };

      const fields = {};
      const customMap = conf.fieldMap && typeof conf.fieldMap === 'object' ? conf.fieldMap : null;
      if (customMap && Object.keys(customMap).length > 0) {
        for (const srcKey of Object.keys(customMap)) {
          const dstField = customMap[srcKey];
          if (dstField && modelFields.indexOf(dstField) >= 0 && richValues[srcKey] != null) {
            fields[dstField] = richValues[srcKey];
          }
        }
      }

      if (Object.keys(fields).length === 0) {
        if (modelFields.indexOf('Word') >= 0 && modelFields.indexOf('Meaning') >= 0) {
          for (let fi = 0; fi < modelFields.length; fi++) {
            const fn = modelFields[fi];
            if (richValues[fn] != null) fields[fn] = richValues[fn];
          }
        } else {
          // 双字段多语言基础模板（Front/Back, 正面/背面, 表面/裏面）
          const frontField = modelFields[0] || 'Front';
          const backField = modelFields[1] || modelFields[0] || 'Back';
          const frontHtml = escapeHtmlForAnki(word || sentence) + (reading ? '（' + escapeHtmlForAnki(reading) + '）' : '')
            + (hlSentence && word ? '<br>' + hlSentence : '');
          const backParts = [];
          if (meaning) backParts.push(escapeHtmlForAnki(meaning));
          if (pitch) backParts.push('音调：' + escapeHtmlForAnki(pitch));
          if (sentenceTrans) backParts.push(escapeHtmlForAnki(sentenceTrans));
          if (etymon) backParts.push('词源：' + escapeHtmlForAnki(etymon));
          if (source) backParts.push('来源：' + escapeHtmlForAnki(source));
          if (audioTag) backParts.push(audioTag);
          if (imageTag) backParts.push(imageTag);
          fields[frontField] = frontHtml;
          fields[backField] = backParts.join('<br>');
        }
      }

      const rawTags = ['japanese', 'jpt-mining-v2'].concat(Array.isArray(c.tags) ? c.tags.filter(Boolean) : []);
      const noteId = await ankiInvokeRich('addNote', {
        note: {
          deckName: deck,
          modelName: chosenModel,
          fields: fields,
          tags: rawTags,
          options: { allowDuplicate: Boolean(conf.allowDuplicate) },
        },
      }, invokeOpts);

      return {
        ok: true,
        noteId: noteId,
        deckName: deck,
        modelName: chosenModel,
        audioFilename: audioFilename,
        imageFilename: imageFilename,
        fields: fields,
      };
    } catch (err) {
      const errorCode = (err && err.errorCode) || (err && err.cors ? 'ANKI_CORS_BLOCKED' : err && err.net ? 'ANKI_UNREACHABLE' : 'ANKI_ERROR');
      const errorMsg = err && err.net
        ? 'Anki 未运行或 AnkiConnect 未安装'
        : String((err && err.message) || 'Anki 推送失败');
      return {
        ok: false,
        code: errorCode,
        errorCode: errorCode,
        error: errorMsg,
      };
    }
  }

  // —— 8. 新闻三维度精讲流式请求内核与直播台词富化组装（自 SW 下沉 dict-core）——
  async function runNewsAiExplainCore(args, settings, onChunk, fetchImpl) {
    const sentence = String((args && args.sentence) || '').trim().slice(0, 1200);
    const word = String((args && args.word) || '').trim();
    const title = String((args && args.title) || '').trim();
    if (!sentence) return { ok: false, error: 'sentence 为空' };
    const st = settings && typeof settings === 'object' ? settings : {};
    const base = String(st.llmBaseUrl || 'http://127.0.0.1:8080/v1').trim().replace(/\/$/, '');
    const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(base);
    if (!isLocal && !st.llmApiKey) return { ok: false, error: 'LLM 未配置或缺少 API Key' };
    const fetchFn = typeof fetchImpl === 'function' ? fetchImpl : (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) return { ok: false, error: 'fetch unavailable' };
    const headers = { 'Content-Type': 'application/json' };
    if (st.llmApiKey) headers.Authorization = 'Bearer ' + st.llmApiKey;
    const sysPrompt = '/no_think 你是资深日语新闻精读导师。请用简洁中文按以下三段解析用户给出的日媒原句：\n1.【省略还原】补全标题/导语省略的主语、助词与谓语骨架，并给地道译文；\n2.【政经略语与背景】解释句中关键政经略语、职衔或新闻用语' + (word ? '（重点剖析「' + word + '」）' : '') + '；\n3.【敬语与授受关系】指出敬语/被动/授受动词方向（无则点出核心句型）。';
    const userPrompt = '/no_think ' + (title ? '标题：' + title + '\n' : '') + '原句：' + sentence;
    const wantStream = typeof onChunk === 'function';
    const makeBody = function (includeKwargs) {
      const b = {
        model: st.llmModel || 'qwen3.5-4b-mlx-4bit',
        temperature: 0.2,
        max_tokens: 520,
        stream: wantStream,
        messages: [{ role: 'system', content: sysPrompt }, { role: 'user', content: userPrompt }],
      };
      if (includeKwargs) b.chat_template_kwargs = { enable_thinking: false };
      return JSON.stringify(b);
    };
    let res = await fetchFn(base + '/chat/completions', { method: 'POST', headers: headers, body: makeBody(true) });
    if (res && res.status === 400 && !isLocal) {
      res = await fetchFn(base + '/chat/completions', { method: 'POST', headers: headers, body: makeBody(false) });
    }
    if (!res || !res.ok) return { ok: false, error: 'HTTP ' + (res ? res.status : 0) };
    let raw = '';
    if (wantStream && res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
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
          if (line.indexOf('data:') !== 0) continue;
          const p = line.slice(5).trim();
          if (p === '[DONE]') { done = true; break; }
          try {
            const j = JSON.parse(p);
            const d = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
            if (d) {
              raw += d;
              let safe = raw.replace(/<think>[\s\S]*?<\/think>/g, '');
              const op = safe.indexOf('<think>');
              if (op >= 0) safe = safe.slice(0, op);
              if (safe.length > 8) onChunk(safe.slice(0, safe.length - 8));
            }
          } catch (_) {}
        }
      }
    } else {
      const data = await res.json();
      raw = String((data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '');
    }
    const finalText = raw.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (!finalText) return { ok: false, error: 'empty' };
    if (wantStream) onChunk(finalText);
    return { ok: true, text: finalText, explanation: finalText, cached: false };
  }

  function buildEnrichedLiveCueCore(rawCue, tabId, zh, options) {
    const c = rawCue && typeof rawCue === 'object' ? rawCue : {};
    const opts = options && typeof options === 'object' ? options : {};
    const text = String(c.text || '').trim().slice(0, 600);
    const vocabList = Array.isArray(opts.vocabList) ? opts.vocabList : [];
    const knownMap = opts.knownMap && typeof opts.knownMap === 'object' ? opts.knownMap : {};
    const vocabSet = new Set();
    for (let i = 0; i < vocabList.length; i++) {
      const w = normalizeVocabWordCore(vocabList[i] && vocabList[i].word);
      if (w) vocabSet.add(w);
    }
    const rawTokens = segmentSentenceMorph(text, opts.localDict || null, opts.namesList || null, opts.morphIndex || _defaultMorphIndex);
    const tokens = coalesceGrammarChunkTokens(rawTokens, text).map(function (tk) {
      const kw = normalizeVocabWordCore(tk.w);
      const kl = normalizeVocabWordCore(tk.lemma || tk.w);
      return Object.assign({}, tk, {
        inVocab: Boolean((kw && vocabSet.has(kw)) || (kl && vocabSet.has(kl))),
        isKnown: Boolean((kw && knownMap[kw]) || (kl && knownMap[kl])),
      });
    });
    const trans = String(zh || c.translation || c.zh || '').trim();
    const ts = Number(c.ts || c.timestamp) || Date.now();
    return Object.assign({}, c, {
      id: c.id || ('cue_' + ts + '_' + Math.random().toString(36).slice(2, 6)),
      text: text,
      zh: trans,
      translation: trans,
      tokens: tokens,
      tabId: Number(tabId) || 0,
      isFinal: c.isFinal !== false,
      ts: ts,
      timestamp: ts,
    });
  }

  // —— Round 30 P1：默认配置单一真相源（SSOT）与跨模块消息/载荷统一规整 ——
  const JP_VALID_FURI_LEVELS = Object.freeze(['all', 'N3+', 'N2+', 'N1_only', 'vocab_only']);
  const JP_VALID_ASR_ENGINES = Object.freeze(['auto', 'local-mlx', 'browser-soda']);
  const JP_DEFAULT_ASR_BASE_URL = 'http://127.0.0.1:8090';
  const JP_DEFAULT_SETTINGS_V180 = Object.freeze({
    jpFuriLevel: 'all',
    jpFuriPitch: true,
    jpAsrEngine: 'auto',
    jpAsrBaseUrl: JP_DEFAULT_ASR_BASE_URL,
    jpAnkiDeck: '日语生词本',
    jpAnkiMiningModel: 'JP-Mining-v2',
    jpAnkiFieldMap: null,
  });

  function normalizeV180SettingsPrefsCore(raw) {
    const r = raw && typeof raw === 'object' ? raw : {};
    const furiLevel = JP_VALID_FURI_LEVELS.indexOf(r.jpFuriLevel) >= 0 ? r.jpFuriLevel : JP_DEFAULT_SETTINGS_V180.jpFuriLevel;
    const furiPitch = r.jpFuriPitch == null ? JP_DEFAULT_SETTINGS_V180.jpFuriPitch : Boolean(r.jpFuriPitch);
    const asrEngine = JP_VALID_ASR_ENGINES.indexOf(r.jpAsrEngine) >= 0 ? r.jpAsrEngine : JP_DEFAULT_SETTINGS_V180.jpAsrEngine;
    const asrBaseUrl = String(r.jpAsrBaseUrl || JP_DEFAULT_ASR_BASE_URL).trim().replace(/\/+$/, '') || JP_DEFAULT_ASR_BASE_URL;
    const ankiDeck = String(r.jpAnkiDeck || JP_DEFAULT_SETTINGS_V180.jpAnkiDeck).trim() || JP_DEFAULT_SETTINGS_V180.jpAnkiDeck;
    const ankiModel = String(r.jpAnkiMiningModel || JP_DEFAULT_SETTINGS_V180.jpAnkiMiningModel).trim() || JP_DEFAULT_SETTINGS_V180.jpAnkiMiningModel;
    let fieldMap = null;
    if (r.jpAnkiFieldMap && typeof r.jpAnkiFieldMap === 'object' && !Array.isArray(r.jpAnkiFieldMap)) {
      fieldMap = r.jpAnkiFieldMap;
    } else if (typeof r.jpAnkiFieldMap === 'string' && r.jpAnkiFieldMap.trim()) {
      try {
        const parsed = JSON.parse(r.jpAnkiFieldMap.trim());
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) fieldMap = parsed;
      } catch (_) { fieldMap = null; }
    }
    return {
      jpFuriLevel: furiLevel,
      jpFuriPitch: furiPitch,
      jpAsrEngine: asrEngine,
      jpAsrBaseUrl: asrBaseUrl,
      jpAnkiDeck: ankiDeck,
      jpAnkiMiningModel: ankiModel,
      jpAnkiFieldMap: fieldMap,
    };
  }

  function normalizeLookupMessageCore(msg) {
    const m = msg && typeof msg === 'object' ? msg : {};
    return {
      word: String(m.word != null ? m.word : (m.text != null ? m.text : '')),
      sentence: String(m.sentence || ''),
    };
  }

  function normalizeLiveCueSampleRangeCore(cue) {
    const c = cue && typeof cue === 'object' ? cue : {};
    const sStart = c.ringSampleStart != null ? c.ringSampleStart : c.sampleStart;
    const sEnd = c.ringSampleEnd != null ? c.ringSampleEnd : c.sampleEnd;
    return {
      sampleStart: sStart != null && Number.isFinite(Number(sStart)) ? Number(sStart) : undefined,
      sampleEnd: sEnd != null && Number.isFinite(Number(sEnd)) ? Number(sEnd) : undefined,
      durationMs: Number(c.durationMs) || 3500,
    };
  }

  function normalizeMiningVocabPayloadCore(card) {
    const c = card && typeof card === 'object' ? card : {};
    return {
      entry: {
        word: String(c.word || '').trim(),
        kana: String(c.reading || c.kana || '').trim(),
        pos: String(c.pos || '').trim(),
        meaning: String(c.meaning || '').trim(),
        sentence: String(c.sentencePlain || c.sentence || '').trim(),
        title: String(c.sourceTitle || c.title || '').trim(),
        type: 'word',
        tags: Array.isArray(c.tags) ? c.tags : [],
      },
      audioWavBase64: String(c.audioWavBase64 || c.audioDataUrl || c.audioBase64 || ''),
      durationMs: Number(c.durationMs) || 3500,
    };
  }

  const API = {
    version: '1.7.1',
    // §2.6 / Round22 §2.1 冻结常量
    BATCH_SAVE_MAX_WORDS: BATCH_SAVE_MAX_WORDS,
    VOCAB_BUCKET_COUNT: VOCAB_BUCKET_COUNT,
    DICT_CORE_REQUIRED_FUNCTIONS: DICT_CORE_REQUIRED_FUNCTIONS,
    SW_MAX_ALLOWED_PHYSICAL_LINES: SW_MAX_ALLOWED_PHYSICAL_LINES,
    DICT_CORE_VERSION: DICT_CORE_VERSION,
    SW_PERF_MAX_SAMPLES: SW_PERF_MAX_SAMPLES,
    RELEASE_REQUIRED_ZIP_ENTRIES: RELEASE_REQUIRED_ZIP_ENTRIES,
    // Round23（§2.3 Track A）：错题治理与交卷门禁冻结常量
    SW_PERF_SNAPSHOT_VERSION: SW_PERF_SNAPSHOT_VERSION,
    MISTAKE_GOV_SORT_MODES: MISTAKE_GOV_SORT_MODES,
    EXPORT_LIB_VERSION: EXPORT_LIB_VERSION,
    // 桶键与哈希（Round21 勘误口径：契约键 jpVocab_b0 ~ jpVocab_b15 十进制 b 前缀）
    normalizeVocabWordCore: normalizeVocabWordCore,
    computeVocabBucketKey: computeVocabBucketKey,
    normalizeVocabBucketKeyFormat: normalizeVocabBucketKeyFormat,
    vocabBucketIndexOf: vocabBucketIndexOf,
    vocabBucketKeyOfIndex: vocabBucketKeyOfIndex,
    // BATCH_SAVE_WORDS 批量入库四件套
    normalizeBatchSaveWordsPayload: normalizeBatchSaveWordsPayload,
    mergeVocabEntriesIntoBuckets: mergeVocabEntriesIntoBuckets,
    buildBatchSaveSummary: buildBatchSaveSummary,
    // WebDAV 多状态解析 / 分片效率统计 / SW 解耦审计
    parseWebDavMultistatusXml: parseWebDavMultistatusXml,
    summarizeShardLookupEfficiency: summarizeShardLookupEfficiency,
    auditSwDecouplingHealth: auditSwDecouplingHealth,
    // Round22（§2.4 Track A）：SW 性能遥测摘要 / 发布快照校验
    computeSwPerfTelemetrySummary: computeSwPerfTelemetrySummary,
    validateReleaseSnapshotArtifacts: validateReleaseSnapshotArtifacts,
    // Round23（§2.3 Track A）：错题本全局治理摘要 / 检索排序 / 交卷门禁
    buildMistakeGovernanceSummary: buildMistakeGovernanceSummary,
    filterMistakeGovernanceEntries: filterMistakeGovernanceEntries,
    validatePreDeliveryGate: validatePreDeliveryGate,
    // Round24（§2.2 Track A）：FSRS 全局统合排程 / 可提取性 / 字节显示
    formatBytesMb: formatBytesMb,
    buildUnifiedFsrsReviewQueue: buildUnifiedFsrsReviewQueue,
    computeFsrsSchedulerMetrics: computeFsrsSchedulerMetrics,
    // Round25（§4.1 Track A）：SW 消息路由解析 / UPDATE_VOCAB 白名单补丁规整（含 fsrs 六字段扩充）
    resolveSwRouterAction: resolveSwRouterAction,
    sanitizeVocabPatchPayload: sanitizeVocabPatchPayload,
    // Round25（§4.1 Track A）：路由统计/查询类配套下沉纯函数
    computeVocabTagSummary: computeVocabTagSummary,
    computeTodayVocabStats: computeTodayVocabStats,
    resolvePersonalCandidateWindow: resolvePersonalCandidateWindow,
    resolveTrimWordCandidate: resolveTrimWordCandidate,
    collectForwardLookupCandidates: collectForwardLookupCandidates,
    collectReverseLookupCandidates: collectReverseLookupCandidates,
    findVocabItemIndex: findVocabItemIndex,
    filterVocabTargets: filterVocabTargets,
    mergeHistoryBuffer: mergeHistoryBuffer,
    buildGraduationStatePatch: buildGraduationStatePatch,
    collectVocabBucketsFromSnapshot: collectVocabBucketsFromSnapshot,
    buildEnrichedWordPayload: buildEnrichedWordPayload,
    // Round25（§4.1 Track A）：SW 同构副本内核（对拍防漂移暴露面）
    kataToHiraCore: kataToHiraCore,
    normalizeTagsCore: normalizeTagsCore,
    safeHttpUrlCore: safeHttpUrlCore,
    validVocabTCore: validVocabTCore,
    sanitizeAudioMetaCore: sanitizeAudioMetaCore,
    isValidLlmBaseUrlCore: isValidLlmBaseUrlCore,
    truncEnWordsCore: truncEnWordsCore,
    GRAM_SCAN_MAX_PARAS_CORE: GRAM_SCAN_MAX_PARAS_CORE,
    GRAM_SCAN_TEXT_MAX_CORE: GRAM_SCAN_TEXT_MAX_CORE,
    JP_CHAR_RE_CORE: JP_CHAR_RE_CORE,
    KATA_RE_CORE: KATA_RE_CORE,
    // Round21 收拢：分片键值归一化
    hashCode: hashCode,
    defaultShardKeyOf: defaultShardKeyOf,
    groupWordsByShardKey: groupWordsByShardKey,
    normalizeAddVocabWithAudioPayload: normalizeAddVocabWithAudioPayload,
    // Round21 收拢：增量同步
    syncTouchOf: syncTouchOf,
    buildSyncDeltaPayload: buildSyncDeltaPayload,
    syncUnionTags: syncUnionTags,
    syncRichnessOf: syncRichnessOf,
    mergeVocabFieldLevel: mergeVocabFieldLevel,
    mergeVocabDelta: mergeVocabDelta,
    computeOrphanAudioClipIds: computeOrphanAudioClipIds,
    appendSyncAuditLog: appendSyncAuditLog,
    // Round21 收拢：同步前快照与环形队列
    snapNormalizeVocabRow: snapNormalizeVocabRow,
    snapDeepClone: snapDeepClone,
    createSyncPreMergeSnapshot: createSyncPreMergeSnapshot,
    validateSyncSnapshotRollback: validateSyncSnapshotRollback,
    buildMergeInspectionDiff: buildMergeInspectionDiff,
    estimateSnapshotByteSize: estimateSnapshotByteSize,
    appendSnapshotToHistory: appendSnapshotToHistory,
    pruneSnapshotHistory: pruneSnapshotHistory,
    validateCustomGrammarChunk: validateCustomGrammarChunk,
    buildSyncSnapshotRecord: buildSyncSnapshotRecord,
    resolveRollbackTargetSnapshot: resolveRollbackTargetSnapshot,
    // Round26（§3.1 Track A）：同步重试状态机 / 指数退避 / 增量冲突合并 / 快照装配 / WebDAV 加固
    SYNC_RETRY_STATE_MACHINE_STATES: SYNC_RETRY_STATE_MACHINE_STATES,
    SYNC_RETRY_MAX_ATTEMPTS: SYNC_RETRY_MAX_ATTEMPTS,
    SYNC_BACKOFF_BASE_MS: SYNC_BACKOFF_BASE_MS,
    SYNC_BACKOFF_MAX_MS: SYNC_BACKOFF_MAX_MS,
    SYNC_RETRY_STALE_MS: SYNC_RETRY_STALE_MS,
    SYNC_RETRY_EVENT_TYPES: SYNC_RETRY_EVENT_TYPES,
    SYNC_FAILURE_REASON_CODES: SYNC_FAILURE_REASON_CODES,
    SYNC_RESOLUTION_MODES: SYNC_RESOLUTION_MODES,
    SYNC_CONFLICT_FIELDS: SYNC_CONFLICT_FIELDS,
    FSRS_R26_KEYS: FSRS_R26_KEYS,
    SYNC_CONFLICT_WINDOW_MS: SYNC_CONFLICT_WINDOW_MS,
    SYNC_CONFLICTS_MAX: SYNC_CONFLICTS_MAX,
    SYNC_RETRY_QUEUE_MAX: SYNC_RETRY_QUEUE_MAX,
    createSyncRetryState: createSyncRetryState,
    normalizeSyncRetryState: normalizeSyncRetryState,
    computeSyncBackoffDelayMs: computeSyncBackoffDelayMs,
    advanceSyncRetryQueue: advanceSyncRetryQueue,
    classifySyncFailureReason: classifySyncFailureReason,
    mergeVocabSyncRecords: mergeVocabSyncRecords,
    applySyncConflictResolution: applySyncConflictResolution,
    buildSyncStatusSnapshot: buildSyncStatusSnapshot,
    buildSyncTelemetrySnapshot: buildSyncTelemetrySnapshot,
    validateWebdavSyncPayload: validateWebdavSyncPayload,
    evaluateWebdavConcurrencyGuards: evaluateWebdavConcurrencyGuards,
    // Round27（§3.2 Track A · 同步实战化）：HLC 混合逻辑时钟 / 字段版本向量 / ETag 乐观锁 / SW 四端点统一调度
    MAX_HLC_DRIFT_MS: MAX_HLC_DRIFT_MS,
    HLC_FIELD_KEYS: HLC_FIELD_KEYS,
    advanceHybridLogicalClock: advanceHybridLogicalClock,
    compareHlcTimestamps: compareHlcTimestamps,
    mergeFieldVersionVectors: mergeFieldVersionVectors,
    verifyWebdavEtagPrecondition: verifyWebdavEtagPrecondition,
    buildSyncStatusLogView: buildSyncStatusLogView,
    dispatchSyncSwAction: dispatchSyncSwAction,
    // Round28（§2.4 Track A · 同步实战化纵深）：周期增量对账 / critical 告警防抖 / HTTPS 契约 / 分片预热预算 / 门禁脚本卫生
    SYNC_AUTO_ALARM_NAME: SYNC_AUTO_ALARM_NAME,
    SYNC_INTERVAL_MINUTES_RANGE: SYNC_INTERVAL_MINUTES_RANGE,
    SYNC_EXTENDED_DOMAINS: SYNC_EXTENDED_DOMAINS,
    SYNC_CRITICAL_NOTIFY_COOLDOWN_MS: SYNC_CRITICAL_NOTIFY_COOLDOWN_MS,
    SYNC_AUTO_SCHEDULE_STORAGE_KEY: SYNC_AUTO_SCHEDULE_STORAGE_KEY,
    SYNC_CRITICAL_ALERT_STORAGE_KEY: SYNC_CRITICAL_ALERT_STORAGE_KEY,
    SHARD_LRU_DEFAULT_MAX: SHARD_LRU_DEFAULT_MAX,
    SHARD_ESTIMATED_KB_PER_UNIT: SHARD_ESTIMATED_KB_PER_UNIT,
    LOOPBACK_PROBE_ERROR_CODES: LOOPBACK_PROBE_ERROR_CODES,
    LOOPBACK_PROBE_SERVER_ACTIONS: LOOPBACK_PROBE_SERVER_ACTIONS,
    SNAPSHOT_TAR_FLOOR_BYTES_R28: SNAPSHOT_TAR_FLOOR_BYTES_R28,
    SNAPSHOT_TAR_CEILING_BYTES_DEFAULT: SNAPSHOT_TAR_CEILING_BYTES_DEFAULT,
    planIncrementalBucketReconcile: planIncrementalBucketReconcile,
    evaluateSyncCriticalNotification: evaluateSyncCriticalNotification,
    verifyRemoteWebdavHttpsContract: verifyRemoteWebdavHttpsContract,
    computeShardWarmupBudget: computeShardWarmupBudget,
    verifyPreDeliveryScriptHygiene: verifyPreDeliveryScriptHygiene,
    verifyLoopbackProbeReceipt: verifyLoopbackProbeReceipt,
    dispatchSyncAlarmAndNotify: dispatchSyncAlarmAndNotify,
    // Round29（§3.2 Track A · 同步纵深与门槛常量单一来源化）：门槛单一来源注册表 / 出站回滚守卫 / 备份水位审计
    GATE_SSOT_REGISTRY_VERSION: GATE_SSOT_REGISTRY_VERSION,
    R30_GATE_SSOT_REGISTRY_VERSION: R30_GATE_SSOT_REGISTRY_VERSION,
    getRoundGateBaselineRegistry: getRoundGateBaselineRegistry,
    verifyGateThresholdSingleSource: verifyGateThresholdSingleSource,
    reconcileMediaSyncOutboxRollback: reconcileMediaSyncOutboxRollback,
    evaluateBackupStorageWatermarkAudit: evaluateBackupStorageWatermarkAudit,
    // Round30（v1.8.0）：紧凑形态学分词 / 活用还原 / 句型词块聚合 / 送假名剥离 / 四态注音 / Roll-up 增量对齐 / Anki 富制卡
    DEINFLECT_RULES: DEINFLECT_RULES,
    deinflectCandidates: deinflectCandidates,
    jpContainsWord: jpContainsWord,
    localDictLookupInflected: localDictLookupInflected,
    JP_SLANG_LEXICON: JP_SLANG_LEXICON,
    lookupSlangEntry: lookupSlangEntry,
    normalizeSpokenJapanese: normalizeSpokenJapanese,
    lookupPitchCore: lookupPitchCore,
    SW_CORE_GRAMMAR_CHUNKS: SW_CORE_GRAMMAR_CHUNKS,
    registerGrammarChunkPatterns: registerGrammarChunkPatterns,
    registerCustomGrammarChunkPatterns: registerCustomGrammarChunkPatterns,
    coalesceGrammarChunkTokens: coalesceGrammarChunkTokens,
    parseMorphGrammarBin: parseMorphGrammarBin,
    setDefaultMorphIndex: setDefaultMorphIndex,
    getDefaultMorphIndex: getDefaultMorphIndex,
    segmentSentenceMorph: segmentSentenceMorph,
    segmentSentenceWithDict: segmentSentenceWithDict,
    splitOkuriganaSegments: splitOkuriganaSegments,
    annotateFuriganaParagraphs: annotateFuriganaParagraphs,
    diffRollupCaptionLines: diffRollupCaptionLines,
    stripDataUrlBase64: stripDataUrlBase64,
    ankiConnectPushMiningCard: ankiConnectPushMiningCard,
    runNewsAiExplainCore: runNewsAiExplainCore,
    buildEnrichedLiveCueCore: buildEnrichedLiveCueCore,
    // Round 30 P1：默认配置 SSOT 与跨模块消息/载荷规整
    JP_VALID_FURI_LEVELS: JP_VALID_FURI_LEVELS,
    JP_VALID_ASR_ENGINES: JP_VALID_ASR_ENGINES,
    JP_DEFAULT_ASR_BASE_URL: JP_DEFAULT_ASR_BASE_URL,
    JP_DEFAULT_SETTINGS_V180: JP_DEFAULT_SETTINGS_V180,
    normalizeV180SettingsPrefsCore: normalizeV180SettingsPrefsCore,
    normalizeLookupMessageCore: normalizeLookupMessageCore,
    normalizeLiveCueSampleRangeCore: normalizeLiveCueSampleRangeCore,
    normalizeMiningVocabPayloadCore: normalizeMiningVocabPayloadCore,
  };

  global.__JP_DICT_CORE__ = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : typeof self !== 'undefined' ? self : typeof window !== 'undefined' ? window : this);
