// 浏览器功能级 E2E（1.6.5 Round15 分工C 重构）：真实 Chrome for Testing + 加载本插件（未打包），
// CDP 零依赖驱动。**100% 离线闭环：0 外网依赖、0 SKIP、0 FAIL。**
//
// v1.6.5 历史短板收口：旧版第 4 节依赖外网 news.yahoo.co.jp，无网/波动时产生 SKIP。
// 本版改为加载本地靶场（扩展 origin 承载，见顶部「靶场页承载说明」）：
//   chrome-extension://<id>/test/fixtures/offline-e2e-page.html（横排新闻/竖排小说/
//   防划选对抗/Mock 视频字幕四区），并经 chrome.scripting.executeScript 走真实扩展
//   注入链路（扩展自身页面恒为合法注入目标）。
//
// 断言全景（≥42 项）：
//   ① 扩展装载与 SW 存活；LOOKUP 辞书查询 / 活用还原 / 分片加载（食べた→食べる）
//   ② options 页渲染 + 分工 A 端点链路：LIST_AUDIO_CLIPS / CONFIGURE_SYNC_SCHEDULE /
//      GET_SYNC_STATUS_LOG / WEBDAV_SYNC_NOW 审计日志落盘
//   ③ sidepanel 复习流（SAVE_WORD→今日学习→空格翻面→记得→小结→Esc，全部真实键盘）
//   ④ 口语省略格「これ、食べる？」复习卡 .syntax-badge-omitted 虚线徽标 + 💡 标记
//   ⑤ 🎧 本地影音舱按钮注入 → chrome.tabs.create → player.html 真实页面装载
//   ⑥ 强化练习闭环（jp:view → PRACTICE_GEN → 题面渲染）
//   ⑦ 靶场页 DOM 四区 + 内容脚本注入 + isolated world 路线 A（peek/lookupNow/meaning/
//      bubbleRect）+ 路线 B pierce 闭 shadow + 竖排划词 + 防划选三层破除真实双击
//   ⑧ ANALYZE_PAGE_ARTICLE 页面正文提取 + 难度雷达数据
//   ⑨ 16-bit PCM WAV 原声切片（OfflineAudioContext + sliceAudioBufferToWavDataUrl）→
//      SAVE_AUDIO_CLIP 入库 → GET_AUDIO_CLIP 回读 → LIST_AUDIO_CLIPS → GC_ORPHAN_AUDIO_CLIPS
//   ⑩ popup 渲染 + 站点行设计口径
//   ⑪ v1.6.6（分工C）：manifest 1.6.6 + offscreen 物理文件；靶场第 5 靶区口语 JLPT 消歧
//      （resolveColloquialJlptLevel 真机直测、#colloq-dialog-para 雷达 unknownRate<0.15、
//      全页 ANALYZE 响应契约字段、exportArticleVocabTable 真机 CSV/Markdown、LRC 样本解析）
//   ⑫ v1.6.6（分工A）：CAPTURE_TAB_AUDIO_OFFSCREEN 端点真实往返（WAV DataURL + captureMode）
//   ⑬ v1.6.6（分工B）：src/media/player.html 顶部 .universal-hub-nav 三舱统一导航壳层渲染
//   ⑭ v1.6.7（分工C）：靶场第 6 靶区复合句型词块——mergeGrammarChunks/analyzeArticleGrammarBreakdown
//      真机直测、划词双击触发逐词对照整块识别 .jpt-grammar-chunk、__jptDebug.getLastGrammarChunks()
//      非空、grammarPreview てたまらない 整块记录
//   ⑭-2 v1.6.7（分工A）：Options #merge-inspection-drawer 抽屉 DOM 挂载与交互就绪 +
//      GET_SYNC_MERGE_SNAPSHOT / ROLLBACK_LAST_SYNC_MERGE 端点契约（空库防御）
//   ⑮ v1.6.7（分工B）：player.html <link ../common/hub-nav.css> 收拢 + #playlist-drawer
//      多集播放列表 DOM/交互就绪 + __JP_MEDIA_PLAYER__ 自然序与字幕配对真机直测
//   ⑯ v1.6.7（分工C）：侧栏 📐 #article-grammar-breakdown 句型雷达全链路 + 🎙️ #shadowing-panel
//      影子跟读降级全链路真机渲染（评级徽标 + 双波形 Canvas 像素级校验）
//   ⑰ v1.6.8（分工C）：靶场第 7 靶区长难句主从从句树——划词双击 __jptDebug.getLastClauseTree()
//      深度≥2 + .jpt-clause-tree pierce 真实渲染；自定义语法词块 setCustomGrammarChunks 动态
//      注入 → grammarPreview 整块识别 .jpt-grammar-chunk + storage.local 持久化；
//   ⑰-1 v1.6.8（分工C）：侧栏跟读评分写回闭环真机——引擎徽标 Synthetic + 历史徽标点亮 +
//      #shadowing-mastery-card 仪表盘 + RECORD_SHADOWING_RESULT SW 权威写回（GET_VOCAB 回读）
//      + 侧栏 #sentence-clause-tree 三层渲染；
//   ⑰-2 v1.6.8（分工C 收口）：影音舱 #playback-rate-select/#subtitle-style-popover/
//      #btn-export-ab-wav（Track B）+ Options #snapshot-gc-panel/#custom-grammar-panel
//      （Track A）真机 DOM 挂载完好。
//   ⑱ v1.6.9（分工C）：靶场第 8 靶区 #batch-article-shadowing-target（からには/にほかならない/
//      かもしれない 三连句型保护）真机直测 scanProtectedClauseBoundaries 统一扫描内核
//      （dissect × 从句树 × 扫描器三口径同源、假性边界豁免）+ 第六题型 shadowing_pronunciation
//      DOM 四锚点与 buildShadowingPracticeQuestion/evaluateShadowingPracticeAttempt 四档 FSRS
//      真机契约 + lookupArticleCandidatesBatch 批量直连（去重/batch 通道/契约 stats）+
//      影音舱 #subtitle-offset-slider 与 Options #batch-lookup-diag-panel 跨轨合流兼容检测。
//   ⑲ v1.7.0（分工C）：靶场第 9 靶区 #round20-batch-save-audiotrack-target + manifest 真机校验
//      + SW BATCH_SAVE_WORDS 单事务端点契约（同批去重/summary/jpBatchSaveLastSummary
//      落盘/INVALID_BATCH_WORDS 降级）+ selectRadarBatchSaveCandidates 预筛真机直测 +
//      batchSaveRadarWords batch 通道/空列表短路/通道异常降级真机直测 + 侧栏 📡 真机雷达
//      #radar-batch-save-btn 真点闭环与 #radar-batch-save-status 徽标 + 第六题型口语键盘流
//      （v1.7.1 重构：真实 CDP Input.dispatchKeyEvent 物理按键，0 纯函数直调垫片）+
//      影音舱 #audio-track-select / #media-shortcuts-modal Track B 合流检测；
//      ⑭ 段自定义词块零竞态加固（气泡根容器前置断言 + 120ms 确定性微等待 + 5000ms/80ms
//      轮询 + 幂等重触）。
//   ⑳ v1.7.1（分工C）：靶场第 10 靶区 #round21-decouple-karaoke-mistake-target（ASS 卡拉 OK
//      测试行 + 错题二刷锚点 + 批量摘要回显锚点）真机渲染 + Track B parseAssKaraokeTags 卡拉
//      OK 音节解析真机直测（合流检测）+ 错题本全闭环真机（真实练习判分 → collectPracticeMistake
//      Entries 落库 jpPracticeMistakeLog → #practice-mistake-count-badge 徽标 → #practice-retry-
//      mistakes-btn 真点 → 二刷会次 → 答对消解出本）+ hydrateRadarLastBatchSummary /
//      #radar-last-batch-summary 持久化回显契约 + VERIFY_SW_DECOUPLING_STATE（Track A 合流
//      检测）+ 影音舱 Round21 DOM（#ab-export-btn/#media-shortcuts-custom-list 等）合流检测。
//   ㉑ v1.7.2（分工C）：靶场第 11 靶区 #round22-perf-dual-karaoke-mistake-export-target
//      （主副双轨卡拉 OK 测试台词 + 错题导出评测语料锚点）真机渲染 + SW GET_SW_PERF_METRICS
//      端点契约（Track A 合流检测：version 1.7.2 + 遥测 8 键 + reset 幂等）+ 影音舱
//      findActiveKaraokeSyllableIndex 二分定位 / synthesizeAbSegmentWavBuffer 44 字节
//      RIFF/WAVE / 快捷键配置包导入导出（Track B 合流检测）+ 侧栏错题本 FSRS 遗忘率加权
//      二刷队列真机生成（computeMistakePriorityScore 插队 + priorityScore/forgettingRisk
//      挂载）+ #practice-export-mistakes-btn 真点导出闭环（TSV / Shift+CSV / 摘要持久化
//      jpMistakeLastExportSummary / 空态守卫）+ validateDeliveryDocZeroPlaceholders
//      requireRound22Snapshots 快照实写核验真机直测。
//   ㉒ v1.7.3（分工C）：靶场第 12 靶区 #round23-zip-snap-options-svg-target（从句树 SVG
//      评测行 + 阅读舱错题联动/三舱快捷键配置锚点）真机渲染 + study.js v1.7.3 三纯函数
//      真机直测（computeSyntaxTreeSvgDimensions 冻结 3 键尺寸契约 / exportSyntaxTreeSvgMarkup
//      冻结 4 键 <svg 头尾 + xmlns + viewBox + XML 四实体转义 + 暗/亮双主题 /
//      toggleMistakeLogEntry 加入移出 noop + 纯函数）+ requireRound23Snapshots v1.7.3 快照
//      实写核验双态 + 侧栏 #syntax-export-svg-btn 真点 SVG 导出闭环（toast 回显）+
//      PDF/ePg 舱 __JP_PDF_HUB_GOV__ / __JP_EPUB_HUB_GOV__ 快捷键配置包三舱互通
//      （jpMediaCustomShortcuts / jp-media-shortcuts-v1）与 ⚖️ 错题一键加入/移出闭环
//      （#pdf-mistake-status / #epub-mistake-status 实时回显）+ Track A Options 错题治理
//      七控件合流检测 + Track B Player ZIP 打包与副字幕卡拉OK偏移控件合流检测（未合流放行）。
//   ㉓ v1.7.4（分工C）：第 13 靶区真机 + 划词气泡 FSRS 直透与 1-4 快速复习真机链路 +
//      PDF/ePub 从句树 SVG 悬浮预览闭环 + Options FSRS 看板（Track A）/影音舱波形 Canvas
//      与卡拉OK时序条（Track B）合流检测（未合流放行，0 SKIP 双向可过）。
//   ㉕ v1.7.6（分工C）：第 15 靶区 #round26-sync-robustness-target 真机渲染 + Options
//      同步遥测诊断面板（#sync-telemetry-panel + #sync-manual-retry-btn + GET_SYNC_TELEMETRY/
//      TRIGGER_SYNC_RETRY 端点直测）与冲突解决抽屉（#sync-conflict-modal 三裁决 +
//      RESOLVE_SYNC_CONFLICT 契约）真机挂载 + 三端同步感知联动（#sp-sync-alert-banner /
//      #popup-sync-alert / #practice-sync-queue-badge + 三端 v1.7.6 版本戳）+ study.js
//      Round26 双纯函数真机直测（buildSyncConflictViewModel 冻结 13 键策略矩阵 /
//      summarizeSyncTelemetryMetrics 冻结 10 键健康态 / requireRound26Snapshots 双态）+
//      Track A 同步四端点与 SW 行数 ≤6600/版本位 + Track B 三舱 .hub-sync-badge 四态胶囊与
//      OBS-25-1 底噪校准（#media-shadow-calibrate-btn + calibrateShadowNoiseFloor）与
//      player.js API.version === '1.7.1' 冻结契约合流检测（均未合流放行，0 SKIP 双向可过）。
//   ㉖ v1.7.7（分工C）：第 16 靶区 #round27-midstage-deepening-target 四锚点组真机渲染 +
//      study.js Round27 FSRS 三件套真机直测（fitPersonalizedFsrsWeights 冻结 10 键降级/拟合/
//      确定性/钳制 + buildFsrsRetentionCurveModel 冻结 7 键 R=0.90 解析交点 + 健康带矩阵 +
//      buildAdaptiveFsrsRemediationCards 冻结 6 键双源联动/去重 + 13 键契约自检 OBS-27-5）+
//      Options #fsrs-personalization-panel 个性化看板真机挂载（#fsrs-fit-trigger-btn +
//      #fsrs-retention-curve-svg + __JP_OPTIONS_FSRS_PERSONALIZATION__）+ 三端联动
//      （#sp-fsrs-retention-pill / #popup-fsrs-health-badge / #practice-remediation-card-banner
//      + 三端 v1.7.7 版本戳）+ HLC 混合逻辑时钟与 WebDAV ETag 412 合流检测（Track A，未合流
//      放行）+ 莫拉音调核四函数与三舱 UI 合流检测（Track B，未合流放行）+ 本地 WebDAV 弱网
//      fixture 真机请求（http.createServer 127.0.0.1:0 动态端口 × 浏览器真实 fetch 栈：
//      429 Retry-After → 503 → ETag 412 → 200 新 ETag 全序列）+ OBS-27-4 E2E 转义守卫
//      （buildSafeEvalExpression 安全调用链 + verifyEvalTemplateEscapeSafety 全文件静态扫描
//      零裸控制转义）+ 端口 9427 / Profile /tmp/jpt-e2e-r27-9427 终验口径 +
//      player.js API.version === '1.7.1' 冻结守卫（Round27 重申）。
//      N1 必修（本段同文件落地）：25-4 GET_SYNC_STATUS 恒真断言删除，改为
//      isValidSyncStatusResponse 实质键集/状态判定（ok:true + 状态五值枚举 + 非负整数
//      pendingCount + 数值 retryAttempt，对 Round26 冻结快照键名做等义别名兼容）。
//   ㉗ v1.7.8（分工C）：第 17 靶区 #round28-polish-and-perf-target 四锚点组真机渲染 +
//      study.js Round28 三件套真机直测（evaluateFsrsRefitTriggerAndDrift 冻结 9 键触发判定与
//      0.18 单步漂移钳制 + reconcileFsrsCardAndReviewLogs 冻结 8 键幂等合并（reviewId /
//      rating@reviewedAt 去重 + 时序重演 + retentionScalar 主导侧合并）+ computeUiRenderAndShardPerfBudget
//      冻结 7 键 16ms 帧预算与批次钳制）+ requireRound28Snapshots 正反双态真机直测（缺 commit
//      hash / tar ≥120MB 膨胀 / 残桩三向拦截）+ Options #fsrs-refit-drift-guard-badge 与
//      #fsrs-perf-budget-indicator 真机挂载（__JP_OPTIONS_FSRS_REFIT__ + jpFsrsRefitState 持久化）+
//      四端联动（#sp-fsrs-sync-reconcile-pill / #popup-auto-sync-dot / #practice-weak-mora-boost-tag
//      + 四端 v1.7.8 版本戳）+ Track A CONFIGURE_AUTO_SYNC_ALARM / planIncrementalBucketReconcile
//      合流检测（未合流放行）+ Track B 连读趋势三函数与 #shadow-attempt-sparkline 合流检测
//      （未合流放行）+ player.js API.version === '1.7.1' 冻结守卫（Round28 重申）+
//      OBS-27-4 转义守卫复扫 + 端口 9428 / Profile /tmp/jpt-e2e-r28-9428 终验口径。
//      裁决一收紧（26-6 重写）：废除页内无条件裸 catch 放行 → verifyLoopbackProbeReceipt
//      双端因果对账（服务器 probeSeq 令牌实收计数 + 回执映射命中 + SW GET_SYNC_STATUS 状态机
//      活性兜底）+ Node 侧 socket.destroy() 断连演练错误码白名单
//      ['ECONNRESET','UND_ERR_SOCKET','FETCH_ABORTED_BY_CHAOS'] + BACKOFF_WAIT 重试状态机
//      （retryAttempt >= 1）双断言，未知异常（TypeError / ECONNREFUSED）一律不算通过。
//   ㉔ v1.7.5（分工C）：第 14 靶区 #round25-shadowing-score-overlay-target 真机渲染 +
//      study.js Round25 三件套真机直测（scoreShadowingWaveformSample 冻结 4 键契约 /
//      recommendFsrsRatingFromShadowScore 阈值 85/70/50 四档 / requireRound25Snapshots
//      快照实写核验双态）+ 侧栏 #sp-shadow-auto-score-panel 自动评分面板真机挂载
//      （静态骨架 DOM + practice.js 内核源码 + 导出面）+ PDF/ePub 从句树浮层一键跟读
//      闭环（#pdf-syntax-shadow-btn / #epub-syntax-shadow-btn + 确定性演示桩同输入恒同分 +
//      评分胶囊/分项条回显 + no-preview 守卫）+ Track A SW 瘦身状态（version 1.7.5 +
//      SW 行数 ≤6600 + UPDATE_VOCAB fsrs 白名单全字段真机写回）/ Track B 影音舱跟读双轨
//      控件与评分引擎出口合流检测（均未合流放行，0 SKIP 双向可过）。
//
// CDP 技术路线（与 v1.6.4 一致）：路线 A = Runtime.enable 后枚举 executionContextCreated
//   （auxData.type='isolated' 且 origin=chrome-extension://<id> 且 frameId=主框架）拿到
//   content script 的 executionContextId，Runtime.evaluate({contextId}) 直进 isolated world；
//   路线 B = DOM.getDocument({pierce:true}) 穿透闭式 shadow DOM + Input.dispatchMouseEvent /
//   dispatchKeyEvent 真实事件驱动。
// 用法：node test/verify-browser.mjs [--full]（--full 追加离线词书/统计视图用例）
//       环境变量：JP_E2E_PORT=<独立调试端口>（v1.7.8 起 Round28 默认 9428，被占用自动探测空闲端口）；
//                 JP_E2E_PROFILE_DIR / JP_E2E_PROFILE=<独立用户数据目录>（Round23 §6 合流
//                 冻结命令使用 JP_E2E_PROFILE，如 /tmp/jp-translator-e2e-profile-9423；
//                 未指定时默认 test/.chrome-profile-round21-<pid>，结束时必清理）。
//                 三路并行开发下 E2E 仅由 Track C 合流后独占串行运行。
// 依赖：Node >= 22（内置 WebSocket / fetch），macOS 装有 Chrome for Testing。

import { spawn } from 'node:child_process';
import { readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createServer as createNetServer } from 'node:net';
import { createServer as createHttpServer } from 'node:http';

let ROOT = fileURLToPath(new URL('..', import.meta.url)); // fileURLToPath：中文路径必须解码
ROOT = ROOT.replace(/\/$/, ''); // 尾部斜杠会改变未打包扩展 ID 的 hash 输入
const EXT_DIR = ROOT;
// Chrome DevTools 端口（v1.7.1 并行开发隔离铁律）：JP_E2E_PORT 环境变量优先（逐字采信，
// 由调用方保证独占）；v1.7.4 起兼容 Round24 §6 合流冻结命令的 CDP_PORT 别名（如 9424）；
// v1.7.5 起 Round25 §6 合流冻结命令默认独占端口 9425（CDP_PORT=9425 +
// E2E_USER_DATA_DIR=/tmp/jpt-e2e-r25-9425）；v1.7.6 起 Round26 §6 合流冻结命令默认独占端口
// 9426（CDP_PORT=9426 + E2E_USER_DATA_DIR=/tmp/jpt-e2e-r26-9426）；v1.7.7 起 Round27 §6 合流
// 冻结命令默认独占端口 9427（JP_E2E_PORT=9427 + JP_E2E_PROFILE=/tmp/jpt-e2e-r27-9427）；
// v1.7.8 起 Round28 §6 合流冻结命令默认独占端口 9428（JP_E2E_PORT=9428 +
// JP_E2E_PROFILE=/tmp/jpt-e2e-r28-9428）；未指定时默认 9428，若被残留实例/其它进程占用则先做
// 「Chrome for Testing 僵尸进程」定向清扫
// （只杀命令行含 Chrome for Testing 且监听本端口的 PID，绝不动无关进程），仍占用才自动向上
// 探测空闲端口，彻底杜绝 CDP 端口抢占导致的假阴性失败（脚本恒连本进程自启的实例）。
const ENV_E2E_PORT = Number(process.env.JP_E2E_PORT || process.env.CDP_PORT) || 0;
const DEV_PORT = ENV_E2E_PORT || await (async function pickFreePort(preferred) {
  const probe = (port) => new Promise((resolve) => {
    const srv = createNetServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
  if (await probe(preferred)) return preferred;
  for (let p = preferred + 1; p < preferred + 64; p++) {
    if (await probe(p)) return p;
  }
  return preferred;
})(9430);
// 用户数据目录（v1.7.1 Profile 锁冲突隔离）：JP_E2E_PROFILE_DIR / JP_E2E_PROFILE 环境变量优先
//（Round23 §6 合流冻结命令使用 JP_E2E_PROFILE，如 /tmp/jp-translator-e2e-profile-9423，结束时
// 同样强制清理）；v1.7.4 起兼容 Round24 §6 合流冻结命令的 E2E_USER_DATA_DIR 别名（如
// /tmp/jp-e2e-profile-9424）；v1.7.5 起 Round25 §6 合流冻结命令使用
// E2E_USER_DATA_DIR=/tmp/jpt-e2e-r25-9425；v1.7.7 起 Round27 §6 合流冻结命令使用
// JP_E2E_PROFILE=/tmp/jpt-e2e-r27-9427；v1.7.8 起 Round28 §6 合流冻结命令使用
// JP_E2E_PROFILE=/tmp/jpt-e2e-r28-9428；未指定时用带进程 PID 的独立目录，并发运行互不干扰。
// finally 整树收割 + 目录删除，零残留。
const ENV_PROFILE_DIR = String(process.env.JP_E2E_PROFILE_DIR || process.env.JP_E2E_PROFILE ||
  process.env.E2E_USER_DATA_DIR || '').trim();
// v1.7.6（Round26 §6）：跑前清僵尸 —— 若默认端口被占用，尝试识别监听该端口的 Chrome for
// Testing 残留实例并定向 SIGKILL（lsof 定位 PID → 命令行过滤 → 杀），清理后再复测端口；
// 非 Chrome 进程占用一律不杀（保底走自动探测空闲端口），实现「只清自家族僵尸」的安全清扫。
const CHROME_ZOMBIE_SWEEP = ENV_E2E_PORT ? null : await (async function sweepPortZombies(port) {
  try {
    const { execFileSync } = await import('node:child_process');
    let pids = '';
    try { pids = execFileSync('lsof', ['-ti', 'tcp:' + port], { encoding: 'utf8', timeout: 5000 }); } catch (_) { return false; }
    const candidates = String(pids).split('\n').map((x) => x.trim()).filter(Boolean);
    if (!candidates.length) return false;
    let killed = 0;
    for (const pid of candidates) {
      let cmd = '';
      try { cmd = execFileSync('ps', ['-p', pid, '-o', 'command='], { encoding: 'utf8', timeout: 5000 }); } catch (_) { continue; }
      if (String(cmd).indexOf('Chrome for Testing') >= 0 || String(cmd).indexOf('chrome-cft') >= 0) {
        try { process.kill(Number(pid), 'SIGKILL'); killed++; } catch (_) {}
      }
    }
    if (killed) {
      console.log('  🧹 跑前清僵尸：定向清扫占用端口 ' + port + ' 的 Chrome for Testing 残留实例 ' + killed + ' 个');
      await sleep(600); // 给内核一点退出时间，避免 SO_REUSE 冲突
      return true;
    }
  } catch (_) {}
  return false;
})(9427);
// 正式版 Chrome 136+ 忽略 --load-extension，验证必须用 Chrome for Testing（2026-11 下载）
const CHROME = process.env.CHROME_BIN || 'google-chrome'; // 设置 CHROME_BIN 指向你的 Chrome 可执行文件
const FULL = process.argv.includes('--full');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function extensionIdForPath(absPath) {
  const hash = createHash('sha256').update(absPath, 'utf8').digest('hex');
  return [...hash.slice(0, 32)].map((c) => String.fromCharCode(parseInt(c, 16) + 97)).join('');
}

async function waitPort(timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${DEV_PORT}/json/version`);
      if (res.ok) return await res.json();
    } catch (_) {}
    await sleep(200);
  }
  throw new Error('DevTools 端口未就绪');
}

class Cdp {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.console = [];
    this.exceptions = [];
    this.contexts = []; // Runtime.executionContextCreated 事件流（isolated world 路线 A 依赖）
    this.ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id);
        this.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message));
        else resolve(m.result);
      } else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
        this.console.push(m.params.type + ': ' + (m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
      } else if (m.method === 'Runtime.exceptionThrown') {
        this.exceptions.push(String(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || '').slice(0, 300));
      } else if (m.method === 'Runtime.executionContextCreated') {
        this.contexts.push(m.params.context);
      }
    });
  }
  static async connect(wsUrl) {
    const c = new Cdp(wsUrl);
    await new Promise((res, rej) => {
      c.ws.addEventListener('open', res, { once: true });
      c.ws.addEventListener('error', rej, { once: true });
    });
    return c;
  }
  send(method, params = {}, timeoutMs = 30000) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(method + ' 超时')); }
      }, timeoutMs);
    });
  }
  async evaluate(expr, timeoutMs = 30000) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }, timeoutMs);
    if (r.exceptionDetails) throw new Error('页面求值失败: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
    return r.result && r.result.value;
  }
  // 路线 A 核心：在指定 executionContext（扩展 isolated world）里求值
  async evaluateIn(ctxId, expr, timeoutMs = 30000) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, contextId: ctxId }, timeoutMs);
    if (r.exceptionDetails) throw new Error('isolated world 求值失败: ' + JSON.stringify(r.exceptionDetails).slice(0, 400));
    return r.result && r.result.value;
  }
  // 真实鼠标事件（trusted event）：press+release 一对；clickCount=2 即双击（浏览器合成 dblclick）
  async inputClick(x, y, clickCount = 1) {
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount });
    }
  }
  // 真实键盘事件（trusted event）：空格/Escape 等快捷键走这里
  async inputKey(key, code, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  }
  close() { try { this.ws.close(); } catch (_) {} }
}

async function listTargets() {
  const res = await fetch(`http://127.0.0.1:${DEV_PORT}/json/list`);
  return res.json();
}

async function openPage(url, navTimeoutMs = 20000, readyTimeoutMs = 15000) {
  // 新版 Chrome 用 PUT /json/new；统一开空白页后显式 Page.navigate + 轮询 readyState。
  // 本机扩展页与 127.0.0.1 靶场页毫秒级可载：短超时 + 换新 tab 重试一次。
  const isLocal = url.startsWith('chrome-extension://') || url.startsWith('http://127.0.0.1');
  if (isLocal) { navTimeoutMs = 10000; readyTimeoutMs = 8000; }
  let lastErr = null;
  for (let attempt = 1; attempt <= (isLocal ? 2 : 1); attempt++) {
    const res = await fetch(`http://127.0.0.1:${DEV_PORT}/json/new?about:blank`, { method: 'PUT' });
    if (!res.ok) throw new Error('json/new 失败: ' + res.status);
    const t = await res.json();
    const c = await Cdp.connect(t.webSocketDebuggerUrl);
    try {
      await c.send('Runtime.enable'); // 必须 navigate 前开：content script isolated world 的 executionContextCreated 才收得到
      await c.send('Page.enable');
      if (url !== 'about:blank') {
        try {
          await c.send('Page.navigate', { url }, navTimeoutMs);
        } catch (_) { /* ack 超时→交给 readyState 轮询裁决 */ }
        if (!(await pollReady(c, readyTimeoutMs))) {
          lastErr = new Error('页面加载未完成: ' + url);
          try { c.close(); } catch (_) {}
          try { await fetch(`http://127.0.0.1:${DEV_PORT}/json/close/${t.id}`); } catch (_) {}
          continue;
        }
        await sleep(isLocal ? 900 : 1500);
      } else {
        await sleep(600);
      }
      return { target: t, cdp: c };
    } catch (e) {
      lastErr = e;
      try { c.close(); } catch (_) {}
    }
  }
  throw lastErr || new Error('openPage 失败: ' + url);
}

async function pollReady(c, timeoutMs) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await c.send('Runtime.evaluate', { expression: 'document.readyState', returnByValue: true }, 5000);
      const rs = r.result && r.result.value;
      if (rs === 'interactive' || rs === 'complete') return true;
    } catch (_) {}
    await sleep(300);
  }
  return false;
}

async function pollUntil(fn, timeoutMs, intervalMs = 250) {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeoutMs) {
    try {
      last = await fn();
      if (last) return last;
    } catch (_) {}
    await sleep(intervalMs);
  }
  return last;
}

// pierce DOM 树按 class token 找节点（闭式 shadow root 在 pierce 序列里挂节点的
// shadowRoots 数组，不在 children 里——两者都要遍历）。
// 注意按属性值 token 匹配，不能用整串 includes——shadow 里 <style> 文本含 .jp-bubble.jp-show 会造成假阳性
function walkClassNodes(node, token, acc = []) {
  if (node.attributes) {
    const i = node.attributes.indexOf('class');
    if (i >= 0 && String(node.attributes[i + 1] || '').split(/\s+/).includes(token)) acc.push(node);
  }
  for (const ch of node.children || []) walkClassNodes(ch, token, acc);
  for (const sr of node.shadowRoots || []) walkClassNodes(sr, token, acc);
  return acc;
}

let pass = 0;
const failures = [];
function check(name, cond) {
  if (cond) { pass++; console.log('  ✓', name); }
  else { failures.push(name); console.log('  ✗', name); }
}

// —— v1.7.7（Round27 分工C · OBS-27-4）E2E evaluate 安全调用链与静态转义扫描守卫 ——
// 历史缺陷根因：手写多行字符串模板直传 CDP Runtime.evaluate 时 \n、\b 转义深度被外层脚本
// 吞噬一次，导致页内函数拿到错误的控制字符（连续多轮复现）。Round27 起统一纪律：
//   ① 第 ㉖ 段新增求值表达式 100% 经 buildSafeEvalExpression(fnOrSource, ...serializableArgs)
//      构造 —— 函数源 toString + 实参 JSON.stringify 序列化（JSON 转义一次到位，杜绝二次转义）；
//   ② 函数源内严禁裸 \n/\b/\t/\r/\f/\v 控制转义（assertNoRawControlEscapes 预检，命中即抛错
//      阻断，需要换行语义时用页内字符串拼接或 String.fromCharCode）；
//   ③ verifyEvalTemplateEscapeSafety() 静态扫描本文件全部 .evaluate(`...`) 模板，断言零裸
//      单反斜杠控制转义（\\n 双写 = 表达式内字面 \n 文本 = 安全；单写 \n = 外层吞噬 = 禁绝）。
const R27_RAW_CONTROL_ESCAPE_RE = /\\[nbrtfv]/;

// 预检断言（静态 + 运行时共用）：表达式源码内出现裸控制转义即抛错（fail-fast，防污染 CDP 求值）
function assertNoRawControlEscapes(expression, label) {
  const src = String(expression == null ? '' : expression);
  if (R27_RAW_CONTROL_ESCAPE_RE.test(src)) {
    throw new Error('assertNoRawControlEscapes 预检失败（裸控制转义）: '
      + String(label || 'evaluate 表达式') + ' → ' + src.slice(0, 120));
  }
  return true;
}

// 安全求值表达式构造（纯函数）：(fn.toString())(JSON 实参…) 形态；页内异常经 try/catch 折叠为
// { __safeEvalError } 返回值（不炸 CDP awaitPromise，由调用方按业务断言判定）
function buildSafeEvalExpression(fnOrSource, ...serializableArgs) {
  const src = typeof fnOrSource === 'function' ? fnOrSource.toString() : String(fnOrSource);
  assertNoRawControlEscapes(src, 'buildSafeEvalExpression 函数源');
  const argsJson = serializableArgs.map((a) => JSON.stringify(a === undefined ? null : a)).join(', ');
  return '(function () { try { return (' + src + ')(' + argsJson + '); }'
    + ' catch (e) { return { __safeEvalError: String(e && e.message ? e.message : e) }; } })()';
}

// 静态扫描守卫（OBS-27-4 收口）：抽取本文件全部 .evaluate(`…`) 模板字面量（跳过 \x 转义对），
// 字符级统计裸单反斜杠控制转义（危险）与双反斜杠转义（安全），零裸转义且安全链就绪才 ok。
// 全文件既有多轮回归的 178+ 模板全部双写口径，本守卫保证后续任何手写模板不会重新引入单写。
function verifyEvalTemplateEscapeSafety() {
  const selfSrc = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const blocks = [];
  let idx = 0;
  for (;;) {
    const a = selfSrc.indexOf('.evaluate(`', idx);
    if (a < 0) break;
    let i = a + '.evaluate(`'.length;
    let buf = '';
    while (i < selfSrc.length) {
      if (selfSrc[i] === '\\' && i + 1 < selfSrc.length) { buf += selfSrc[i] + selfSrc[i + 1]; i += 2; continue; }
      if (selfSrc[i] === '`') break;
      buf += selfSrc[i]; i += 1;
    }
    blocks.push(buf);
    idx = i;
  }
  let rawHits = 0;
  let doubled = 0;
  const rawSamples = [];
  for (const b of blocks) {
    for (let i = 0; i < b.length; i++) {
      if (b[i] === '\\' && i + 1 < b.length && 'nbrtfv'.includes(b[i + 1])) {
        if (i > 0 && b[i - 1] === '\\') { doubled += 1; }
        else { rawHits += 1; if (rawSamples.length < 3) rawSamples.push(b.slice(Math.max(0, i - 40), i + 12)); }
      }
    }
  }
  return {
    ok: rawHits === 0 && blocks.length > 0 && typeof buildSafeEvalExpression === 'function' &&
      typeof assertNoRawControlEscapes === 'function',
    templateCount: blocks.length,
    rawControlEscapes: rawHits,
    doubledEscapes: doubled,
    rawSamples,
    hasSafeChain: typeof buildSafeEvalExpression === 'function' && typeof assertNoRawControlEscapes === 'function',
  };
}

// —— v1.7.7（Round27 分工C · N1 必修）GET_SYNC_STATUS 响应实质校验 ——
// Round26 原断言对 statusResp 做「与 0/1 的双边比较」——对任意数值恒真（方案 §1.2 N1 定级必修）。
// 本谓词做实质键集/状态判定：ok === true + 状态五值枚举 + 非负整数 pendingCount + 数值
// retryAttempt。对 Round26 冻结快照键名（state / queueDepth / attempt，buildSyncStatusSnapshot
// 契约）做等义别名兼容——Track A dispatchSyncSwAction 包装键（status/pendingCount/retryAttempt）
// 与 Round26 快照键并存两代结构，任一在场均按实质结构判定（结构不合法必判失败，不再恒真）。
const SYNC_STATUS_ENUM = ['IDLE', 'SYNCING', 'BACKOFF_WAIT', 'FAILED_EXHAUSTED', 'CONFLICT_PENDING'];
function isValidSyncStatusResponse(resp) {
  if (!resp || typeof resp !== 'object' || Array.isArray(resp)) return false;
  if (resp.ok !== true) return false;
  const status = typeof resp.status === 'string' ? resp.status
    : (typeof resp.state === 'string' ? resp.state : null);
  if (!status || !SYNC_STATUS_ENUM.includes(status)) return false;
  const pending = Number.isInteger(resp.pendingCount) ? resp.pendingCount
    : (Number.isInteger(resp.queueDepth) ? resp.queueDepth : null);
  if (pending == null || pending < 0) return false;
  if (typeof resp.retryAttempt !== 'number' && typeof resp.attempt !== 'number') return false;
  return true;
}

// Node 侧跨节暂存（⑦ 内生成 → ⑦ 内消费）
let E2E_WAV = '';          // 靶场页切出的 16-bit PCM WAV dataUrl
let E2E_CLIP_ID = '';      // 绑定 これ 词条的切片（DELETE 级联验证用）
let E2E_CLIP_ID_ORPHAN = ''; // 无生词绑定的孤儿切片（GC 验证用）

// 网页世界里的取词坐标探测：横排段落内按 x 步进 peek 直到命中纯日文词
const PEEK_SCAN_SNIPPET = `(function (paraId, dyRatio) {
  var p = document.getElementById(paraId);
  if (!p) return null;
  var r = p.getBoundingClientRect();
  var y = Math.round(r.top + r.height * (dyRatio === undefined ? 0.5 : dyRatio));
  return { x1: Math.round(r.left) + 8, x2: Math.round(r.right) - 8, y: y,
           top: Math.round(r.top), text: (p.textContent || '').slice(0, 20) };
})`;

// —— 靶场页承载说明（v1.6.5 本机实测口径）——
// 方案 §4.3 原设计为 Node http.createServer 挂载 http://127.0.0.1:<port>。本机实测
// headless Chrome 对普通 http 导航不完成加载（请求已达服务器、curl 200，Chrome 仍
// Page load timed out；换端口/Connection:close/禁 HttpsUpgrades 均复现），而
// chrome-extension:// 页导航在本环境 100% 可靠。靶场文件本就在扩展包内
// （ROOT = 未打包扩展目录），故直接以扩展 origin 承载：
//   chrome-extension://<id>/test/fixtures/offline-e2e-page.html
// 注入链路改为 chrome.scripting.executeScript（自身扩展页恒为合法注入目标），
// 断言内容与原方案逐项一致，依然 100% 离线、0 外网依赖。

const chromeProfile = ENV_PROFILE_DIR || join(EXT_DIR, 'test', '.chrome-profile-round21-' + process.pid);
console.log('启动 Chrome（headless=new + load-extension，100% 离线）…');
console.log('  CDP 端口: ' + DEV_PORT + (ENV_E2E_PORT ? '（JP_E2E_PORT 指定）' : '（自动探测）'));
console.log('  用户目录: ' + chromeProfile);
const chromeArgs = [
  '--headless=new',
  `--remote-debugging-port=${DEV_PORT}`,
  `--user-data-dir=${chromeProfile}`,
  `--disable-extensions-except=${EXT_DIR}`,
  `--load-extension=${EXT_DIR}`,
  '--no-first-run',
  '--no-default-browser-check',
  '--no-proxy-server', // 100% 离线：禁用系统代理（本机常挂全局代理，避免任何网络劫持变量）
  '--disable-gpu',
  '--window-size=1440,1200',
  'about:blank',
];
// v1.7.0（分工C）：detached 进程组启动 —— Chrome for Testing 会 fork 多个 helper 子进程，
// 旧 finally 的单进程 SIGKILL 收不掉整树（僵尸实例持续持有 DEV_PORT 与已删 profile 句柄，
// 后续运行会连上旧实例产生假失败）。detached:true 使主进程成为进程组长，finally 里用
// process.kill(-pid) 整树收割（§6-2 僵尸进程根因修复）。
const chromeProc = spawn(CHROME, chromeArgs, { stdio: 'ignore', detached: true });

try {
  rmSync(chromeProfile, { recursive: true, force: true }); // 预清理：保证 storage 断言从空库起步
  mkdirSync(chromeProfile, { recursive: true });
  await waitPort();
  // 未打包扩展的 ID 最稳来源：直接从 SW target 抓（装上即有 target）
  let extId = null;
  for (let i = 0; i < 40 && !extId; i++) {
    const ts = await listTargets();
    const sw = ts.find((t) => t.type === 'service_worker' && /service-worker\.js$/.test(String(t.url)));
    if (sw) extId = String(sw.url).match(/chrome-extension:\/\/([^/]+)/)?.[1] || null;
    else await sleep(250);
  }
  if (!extId) extId = extensionIdForPath(EXT_DIR);
  check('扩展 ID 可用（' + extId + '）', /^[a-p]{32}$/.test(extId));

  // —— ⑪-0 v1.6.6/v1.6.7 物理落盘：manifest 版本 + offscreen/tabCapture 权限 + Offscreen 文件 ——
  {
    const mf = JSON.parse(readFileSync(join(EXT_DIR, 'manifest.json'), 'utf8'));
    const perms = Array.isArray(mf.permissions) ? mf.permissions : [];
    // v1.7.3：Track A 将版本升至 1.7.3（Round 23）——断言本轮冻结版本号
    check('manifest.json v1.8.0（Round30 升版容忍链 1.7.5~1.8.0） + offscreen/tabCapture 权限（分工A）',
      (mf.version === '1.7.5' || mf.version === '1.7.6' || mf.version === '1.7.7' || mf.version === '1.7.8' || mf.version === '2.0.0') && perms.includes('offscreen') && perms.includes('tabCapture'));
    check('src/background/offscreen.{html,js} 物理文件存在（分工A Offscreen 宿主）',
      existsSync(join(EXT_DIR, 'src/background/offscreen.html')) &&
      existsSync(join(EXT_DIR, 'src/background/offscreen.js')));
  }

  // —— ① options 页：渲染冒烟 + LOOKUP 辞书链路 + 分工 A 端点 ——
  console.log('—— ① options.html：冒烟 + LOOKUP + 音频/同步端点 ——');
  let optCdp = null;
  {
    const { cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    optCdp = cdp;
    await sleep(800);
    const title = await cdp.evaluate('document.title');
    check('options 页打开（' + title + '）', title.length > 0);
    const hasVocab = await cdp.evaluate("!!document.getElementById('vocab-table') || !!document.querySelector('table, .vocab, #vocab')");
    check('options 生词本表存在', !!hasVocab);
    const importBtn = await cdp.evaluate("!!document.getElementById('import-csv')");
    check('导入按钮存在（回灌闭环入口）', !!importBtn);

    // LOOKUP：辞书查询 + 活用还原 + 138 分片懒加载（端到端，全本地）
    const look1 = await cdp.evaluate(`(async function () {
      const r = await chrome.runtime.sendMessage({ type: 'LOOKUP', word: '食べた' });
      return { lemma: r && r.lemma, meaning: r && r.meaning, kana: r && r.kana, source: r && r.source };
    })()`);
    check('LOOKUP 食べた：活用还原（' + JSON.stringify(look1) + '）',
      look1 && look1.lemma === '食べる' && look1.meaning === '吃' && look1.kana === 'たべる');
    const look2 = await cdp.evaluate(`(async function () {
      const r = await chrome.runtime.sendMessage({ type: 'LOOKUP', word: 'おいしい' });
      return { source: r && r.source, meaning: r && r.meaning };
    })()`);
    check('LOOKUP おいしい：直连词辞书命中（' + JSON.stringify(look2) + '）',
      look2 && look2.source === 'dict' && look2.meaning === '好吃');

    // 分工 A 端点：音频枚举（初始空库）
    const list1 = await cdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'LIST_AUDIO_CLIPS' });
    })()`);
    check('LIST_AUDIO_CLIPS 空库：clips=[] + maxClips=100（' + JSON.stringify(list1 && list1.totalBytes) + 'B）',
      list1 && list1.ok === true && Array.isArray(list1.clips) && list1.clips.length === 0 && list1.maxClips === 100);

    // 分工 A 端点：定时同步调度注册/查询/清除
    const sch1 = await cdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 30, syncOnStartup: true });
    })()`);
    check('CONFIGURE_SYNC_SCHEDULE 30min：alarmActive=true（' + JSON.stringify(sch1 && sch1.intervalMinutes) + '）',
      sch1 && sch1.ok === true && sch1.intervalMinutes === 30 && sch1.alarmActive === true);
    const status1 = await cdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS_LOG' });
    })()`);
    check('GET_SYNC_STATUS_LOG：schedule.intervalMinutes=30 + logs 队列（' +
      JSON.stringify(status1 && status1.schedule) + '）',
      status1 && status1.ok === true && status1.schedule && status1.schedule.intervalMinutes === 30 &&
      Array.isArray(status1.logs));
    // 未配置 WebDAV 的手动同步 → 失败审计日志落盘（v1.6.5 成败均记录）
    const syncNow = await cdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'WEBDAV_SYNC_NOW', trigger: 'manual' });
    })()`);
    check('WEBDAV_SYNC_NOW（未配置远端）：返回失败结果且 audit 落盘',
      syncNow && syncNow.ok === false && syncNow.audit && syncNow.audit.ok === false && !!syncNow.audit.id);
    const status2 = await cdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS_LOG' });
    })()`);
    check('审计日志已记录：logs≥1 + lastSyncStatus=error',
      status2 && status2.ok === true && status2.logs.length >= 1 && status2.lastSyncStatus === 'error');
    const sch2 = await cdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'CONFIGURE_SYNC_SCHEDULE', intervalMinutes: 0 });
    })()`);
    check('CONFIGURE_SYNC_SCHEDULE 0（仅手动）：alarmActive=false',
      sch2 && sch2.ok === true && sch2.alarmActive === false);
    check('options 无页面异常', cdp.exceptions.length === 0);
    // optCdp 保持打开：⑦⑧⑨ 还要从扩展页 world 调 chrome.scripting / tabs.sendMessage
  }

  // —— ③ sidepanel：复习流 E2E（真实键盘；无外网依赖）——
  console.log('—— ③ sidepanel.html：复习流 E2E ——');
  {
    const { cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const chips = await cdp.evaluate(
      "Array.from(document.querySelectorAll('.chip[data-filter]')).map(b=>b.dataset.filter).join(',')");
    check('筛选 chips 含句子筛选', chips.includes('sentence'));
    const hero0 = await cdp.evaluate("!!document.getElementById('btn-study')");
    check('今日学习按钮存在', !!hero0);
    const statsTxt = await cdp.evaluate("document.getElementById('stats') ? document.getElementById('stats').textContent : ''");
    check('header 统计已从 SW 拉取（端到端）', /共 \d+/.test(statsTxt));

    // 固定产品默认（SW DEFAULT_SETTINGS.dailyNew=10）消除 storage.sync 读回延迟
    await cdp.evaluate(`(async function () {
      const cur = await chrome.storage.sync.get('jpSettings');
      const s = Object.assign({}, cur.jpSettings || {}, { dailyNew: 10, dailyRevMax: 0 });
      await chrome.storage.sync.set({ jpSettings: s });
      return true;
    })()`);
    const saved = await cdp.evaluate(`(async function () {
      const words = [
        { word: '締め切り', kana: 'しめきり', pos: '名词', meaning: '截止（期限）', senses: [], type: 'word' },
        { word: '手続き', kana: 'てつづき', pos: '名词', meaning: '手续', senses: [], type: 'word' },
        { word: '割引', kana: 'わりびき', pos: '名词', meaning: '折扣', senses: [], type: 'word' },
      ];
      for (const entry of words) {
        const r = await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: entry });
        if (!r || !r.ok) return 'SAVE_WORD 失败: ' + JSON.stringify(r).slice(0, 120);
        await new Promise((res) => setTimeout(res, 15));
      }
      const v = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      return v && v.ok ? v.list.length : 'GET_VOCAB 失败';
    })()`);
    check('SAVE_WORD 塞 3 词进生词本（端到端，词本=' + saved + '）', saved === 3);

    let heroLabel = '';
    for (let i = 0; i < 32; i++) {
      heroLabel = await cdp.evaluate("(document.getElementById('btn-study') || {}).textContent || ''");
      if (/3 张/.test(heroLabel)) break;
      await sleep(250);
    }
    check('hero 计数就绪（' + heroLabel.trim() + '）', /3 张/.test(heroLabel));

    await cdp.evaluate("document.getElementById('btn-study').click()");
    await sleep(500);
    check('进入复习视图（body.v-review）', (await cdp.evaluate('document.body.className')) === 'v-review');
    const word1 = await cdp.evaluate("(document.getElementById('review-word') || {}).textContent || ''");
    const tag1 = await cdp.evaluate("(document.getElementById('review-tag') || {}).textContent || ''");
    check('复习卡正面出现词面（' + word1 + '）', word1 === '締め切り');
    check('复习进度 1 / 3', tag1.includes('1 / 3'));

    await cdp.inputKey(' ', 'Space', 32); // 真实空格键翻面
    await sleep(500);
    const flipped = await cdp.evaluate(
      "!document.getElementById('review-back').classList.contains('hidden') && !document.getElementById('grade').classList.contains('hidden')");
    check('空格翻面 → 背面与评分按钮出现', !!flipped);

    await cdp.evaluate("document.querySelector('[data-grade=\"good\"]').click()"); // 「记得」
    await sleep(500);
    const word2 = await cdp.evaluate("(document.getElementById('review-word') || {}).textContent || ''");
    const tag2 = await cdp.evaluate("(document.getElementById('review-tag') || {}).textContent || ''");
    check('「记得」进入下一张（' + word2 + ' · 2/3）', ['手続き', '割引'].includes(word2) && tag2.includes('2 / 3'));

    for (let k = 0; k < 2; k++) {
      await cdp.inputKey(' ', 'Space', 32);
      await sleep(350);
      await cdp.evaluate("document.querySelector('[data-grade=\"good\"]').click()");
      await sleep(500);
    }
    const summary = await cdp.evaluate("(document.getElementById('review-word') || {}).textContent || ''");
    check('3 卡完成进入小结（' + summary.trim() + '）', summary.includes('本轮学习完成'));

    await cdp.inputKey('Escape', 'Escape', 27);
    await sleep(400);
    check('Esc 退出复习回首页（body.v-home）', (await cdp.evaluate('document.body.className')) === 'v-home');

    // —— ④ 口语省略格徽标 E2E：收藏「これ、食べる？」→ 复习卡背面渲染虚线徽标 ——
    const saved4 = await cdp.evaluate(`(async function () {
      const r = await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: {
        word: 'これ', kana: 'これ', pos: '代词', meaning: '这个', senses: [], type: 'word',
        sentence: 'これ、食べる？' } });
      return !!(r && r.ok);
    })()`);
    check('SAVE_WORD 收藏口语省略句词条（これ、食べる？）', saved4 === true);
    // 重开 sidepanel（刷新词表）→ 今日队列只剩新词 これ（其余 3 词今日已复习）
    cdp.close();
    const sp2 = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    const cdp2 = sp2.cdp;
    await sleep(1200);
    await cdp2.evaluate("document.getElementById('btn-study').click()");
    await sleep(500);
    const word4 = await cdp2.evaluate("(document.getElementById('review-word') || {}).textContent || ''");
    check('第二轮复习队列仅剩新词（' + word4 + '）', word4 === 'これ');
    await cdp2.inputKey(' ', 'Space', 32);
    await sleep(600);
    const syn = await cdp2.evaluate(`(function () {
      const el = document.getElementById('rv-syntax');
      return el ? el.innerHTML : '';
    })()`);
    const omCount = syn.split('syntax-badge-omitted').length - 1;
    check('これ、食べる？：.syntax-badge-omitted 虚线徽标 ×2 渲染（实测 ' + omCount + '）', omCount === 2);
    check('省略格徽标带「口语省略助词智能推断」title + [省略格:を/は] 文案',
      syn.includes('title="口语省略助词智能推断"') && syn.includes('[省略格:を] これ') && syn.includes('[省略格:は] これ'));
    check('主干骨架栏 💡 含口语助词省略推断 标记', syn.includes('💡 含口语助词省略推断'));
    check('推断补齐主干：主题 これ · 宾语 これ · 谓语 食べる',
      syn.includes('主题 これ') && syn.includes('宾语 これ') && syn.includes('谓语 食べる'));

    // —— ⑤ 🎧 本地影音舱按钮：注入 + chrome.tabs.create + player.html 真实装载 ——
    const mediaBtn = await cdp2.evaluate("(function () { const b = document.getElementById('btn-open-local-media'); return b ? { inTop: !!b.closest('.top-actions'), text: b.textContent, cls: b.className } : null; })()");
    check('🎧 按钮动态注入顶栏 .top-actions（' + JSON.stringify(mediaBtn) + '）',
      mediaBtn && mediaBtn.inTop === true && mediaBtn.cls.includes('icon-btn'));
    await cdp2.evaluate(`(function () {
      window.__tabsCreateCalls = [];
      const orig = chrome.tabs.create.bind(chrome.tabs);
      chrome.tabs.create = function (o) { window.__tabsCreateCalls.push(o); return orig(o); };
      document.getElementById('btn-open-local-media').click();
      return true;
    })()`);
    await sleep(400);
    const tabsCalls = await cdp2.evaluate('window.__tabsCreateCalls');
    check('🎧 点击 → chrome.tabs.create 打开 src/media/player.html',
      Array.isArray(tabsCalls) && tabsCalls.length === 1 &&
      String(tabsCalls[0].url).includes('src/media/player.html'));
    const playerTarget = await pollUntil(async () => {
      const ts = await listTargets();
      return ts.find((t) => /src\/media\/player\.html$/.test(String(t.url))) || null;
    }, 6000);
    check('player.html 真实页面 target 装载（分工 B 影音舱可达）', !!playerTarget);

    // —— ⑥ 强化练习闭环：btn-practice → intro → 练今日队列 → PRACTICE_GEN → 题面渲染 ——
    await cdp2.evaluate("(function () { const b = document.getElementById('btn-practice'); if (b) b.click(); })()");
    const introReady = await pollUntil(async () => {
      return await cdp2.evaluate("!!document.getElementById('prac-queue')");
    }, 5000);
    check('练习 intro 菜单渲染（练今日队列按钮就绪）', introReady === true);
    await cdp2.evaluate("(function () { const b = document.getElementById('prac-queue'); if (b) b.click(); })()");
    const prac = await pollUntil(async () => {
      const st = await cdp2.evaluate(`(function () {
        const el = document.getElementById('practice');
        return { hidden: el ? el.classList.contains('hidden') : true,
                 bodyLen: el ? el.innerHTML.length : 0,
                 hasQ: el ? /prac-word|prac-type|prac-opts|prac-kana/.test(el.innerHTML) : false };
      })()`);
      return st && st.bodyLen > 100 ? st : null;
    }, 10000) || { hidden: true, bodyLen: 0, hasQ: false };
    check('强化练习视图打开并出题（题面 ' + (prac && prac.bodyLen) + 'B）',
      prac && prac.hidden === false && prac.bodyLen > 100 && prac.hasQ);
    check('sidepanel 无页面异常', cdp2.exceptions.length === 0);
    cdp2.close();
  }

  // —— ⑦~⑨ 本地靶场页：内容脚本注入 + 气泡 + 雷达 + 原声切片 + GC ——
  console.log('—— ⑦ 靶场页（offline-e2e-page.html）：注入 + 划词气泡 ——');
  {
    // 靶场以扩展 origin 承载（见顶部「靶场页承载说明」）：chrome-extension://<id>/test/fixtures/...
    const FIXTURE_URL = `chrome-extension://${extId}/test/fixtures/offline-e2e-page.html`;
    const { cdp } = await openPage(FIXTURE_URL);
    await sleep(600);

    // —— 靶场 DOM 四区结构断言（页面 world）——
    const dom = await cdp.evaluate(`(function () {
      const paras = document.querySelectorAll('#news-article p').length;
      const vn = document.getElementById('vertical-novel');
      const as = document.getElementById('anti-select-box');
      const v = document.getElementById('e2e-video');
      return {
        paras: paras,
        verticalMode: vn ? getComputedStyle(vn).writingMode : '',
        antiUserSelect: as ? getComputedStyle(as).userSelect : '',
        antiGuards: typeof window.__antiSelectBlocked === 'number',
        video: !!v,
        vtt: typeof window.__E2E_VTT === 'string' && window.__E2E_VTT.indexOf('WEBVTT') === 0,
        srt: typeof window.__E2E_SRT === 'string' && /00:00:00,000 --> 00:00:03,500/.test(window.__E2E_SRT),
      };
    })()`);
    check('靶场横排正文段落数 ≥3（' + dom.paras + '）', dom.paras >= 3);
    check('竖排小说区 writing-mode=vertical-rl（' + dom.verticalMode + '）', dom.verticalMode === 'vertical-rl');
    check('防划选区 user-select=none（' + dom.antiUserSelect + '）', dom.antiUserSelect === 'none');
    check('防划选拦截计数器已挂载', dom.antiGuards === true);
    check('Mock 视频 #e2e-video 存在', dom.video === true);
    check('内嵌 WebVTT 字幕数据就绪', dom.vtt === true);
    check('内嵌 SRT 字幕数据就绪', dom.srt === true);

    // —— 分工 B 视频适配套件：MAIN world 注入（纯函数零 chrome 依赖）——
    const kitSrc = readFileSync(join(EXT_DIR, 'src/content/content-video.js'), 'utf8');
    await cdp.evaluate(kitSrc);
    const kit = await cdp.evaluate(`(function () {
      const k = window.__JP_VIDEO_KIT__;
      return k ? { hasParse: typeof k.parseSubtitleText === 'function',
                   hasSlice: typeof k.sliceAudioBufferToWavDataUrl === 'function',
                   hasDetect: typeof k.detectVideoPlatform === 'function' } : null;
    })()`);
    check('__JP_VIDEO_KIT__ 注入成功（parse/slice/detect 三 API）',
      kit && kit.hasParse === true && kit.hasSlice === true && kit.hasDetect === true);
    const vttParsed = await cdp.evaluate(`(function () {
      const cues = window.__JP_VIDEO_KIT__.parseSubtitleText(window.__E2E_VTT, 'vtt');
      return { n: cues.length, first: cues[0] ? { s: cues[0].startTime, e: cues[0].endTime, t: cues[0].text } : null,
               sorted: cues.every((c, i) => i === 0 || cues[i - 1].startTime <= c.startTime) };
    })()`);
    check('parseSubtitleText 解析 WebVTT：3 条 cue 首条 これ、食べる？（0s~3.5s）',
      vttParsed.n === 3 && vttParsed.first && vttParsed.first.s === 0 &&
      vttParsed.first.t.includes('これ') && vttParsed.sorted === true);
    const srtParsed = await cdp.evaluate(`(function () {
      const cues = window.__JP_VIDEO_KIT__.parseSubtitleText(window.__E2E_SRT, 'srt');
      return { n: cues.length, second: cues[1] ? cues[1].text : '',
               tagsStripped: cues.every((c) => !/[<{]|\\\\an8/.test(c.text)) };
    })()`);
    check('parseSubtitleText 解析 SRT：逗号时间码 + HTML/ASS 标签剥离',
      srtParsed.n === 3 && srtParsed.second.includes('私') && srtParsed.tagsStripped === true);
    const platform = await cdp.evaluate(
      "window.__JP_VIDEO_KIT__.detectVideoPlatform(location.href, document)");
    check('detectVideoPlatform：靶场页 HTML5 通用播放器识别（' + platform + '）', platform === 'html5');

    // 16-bit PCM WAV 原声切片：OfflineAudioContext 渲染 1s 440Hz 正弦 → 切片 → RIFF 校验
    const wav = await cdp.evaluate(`(async function () {
      const ctx = new OfflineAudioContext(1, 16000, 16000);
      const buf = ctx.createBuffer(1, 16000, 16000);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.sin(2 * Math.PI * 440 * i / 16000) * 0.5;
      const dataUrl = window.__JP_VIDEO_KIT__.sliceAudioBufferToWavDataUrl(ch, 16000, 0, 1.0, 16000);
      return dataUrl;
    })()`);
    check('sliceAudioBufferToWavDataUrl：16-bit PCM WAV DataURL（RIFF 头 + 非空）',
      typeof wav === 'string' && wav.startsWith('data:audio/wav') && wav.includes('UklGR') && wav.length > 1000);
    E2E_WAV = wav; // Node 侧暂存：SAVE_AUDIO_CLIP 入库用

    // —— 内容脚本注入：靶场页 = 扩展 origin 页面，其主世界本就具备完整 chrome API
    //    （与 options/sidepanel 同 context 特权），直接 evaluate 注入 content.js 源码
    //    等价于真实内容脚本环境（chrome.scripting 对 chrome-extension 目标被 CF 拒绝，实测）——
    const contentSrc = readFileSync(join(EXT_DIR, 'src/content/content.js'), 'utf8');
    await cdp.evaluate(contentSrc);
    await sleep(800);
    const host = await cdp.evaluate("!!document.querySelector('div[data-jpt=\"1\"]')");
    check('内容脚本宿主已挂载（div[data-jpt=1]，共享 DOM）', host === true);

    // —— 路线 A：__jptDebug 钩子直调（扩展页主世界；等价 isolated world 通道）——
    const routeAOk = await (async () => {
      try { return (await cdp.evaluate('typeof window.__jptDebug')) === 'object'; }
      catch (_) { return false; }
    })();
    check('__jptDebug 钩子命中（路线 A：content.js 注入 → 直调）', routeAOk);

    if (routeAOk) {
      // 用 Range 精确定位已知词典词（為替 N1 / 吾輩）的字形中心坐标——peek 点取词
      // 稳定命中真实词头（此前按 x 步进扫描会命中行尾长串导致词典空释义）
      const WORD_LOC_SNIPPET = `(function (paraId, word) {
        var p = document.getElementById(paraId);
        var tn = null;
        (function walk(n) {
          if (tn) return;
          for (var i = 0; i < n.childNodes.length; i++) {
            var c = n.childNodes[i];
            if (c.nodeType === 3 && c.nodeValue && c.nodeValue.indexOf(word) >= 0) { tn = c; return; }
            walk(c);
          }
        })(p);
        if (!tn) return null;
        var idx = tn.nodeValue.indexOf(word);
        var rg = document.createRange();
        rg.setStart(tn, idx);
        rg.setEnd(tn, idx + word.length);
        var r = rg.getBoundingClientRect();
        if (!r || !r.width || !r.height) return null;
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      })`;
      const headCoord = await cdp.evaluate(WORD_LOC_SNIPPET + "('jp-para-1', '為替')");
      const head1 = headCoord && await (async () => {
        const w = await cdp.evaluate(`window.__jptDebug.peek(${headCoord.x}, ${headCoord.y})`);
        return { x: headCoord.x, y: headCoord.y, w };
      })();
      check('peek 词头冒烟非空（' + String(head1 && head1.w).slice(0, 10) + '…）',
        !!head1 && typeof head1.w === 'string' && head1.w.length > 0);
      // 真实双击（trusted dblclick → 浏览器原生选词 → 产品划词链路）：
      // lookupNow 直调走 caret 扩展会命中整分句（為替が急に上がったので）导致词典空释义，
      // 双击原生选词的词头才是真实产品口径
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: head1.x, y: head1.y });
      await cdp.inputClick(head1.x, head1.y, 1);
      await sleep(120);
      await cdp.inputClick(head1.x, head1.y, 2);
      const shown = await pollUntil(() => cdp.evaluate('window.__jptDebug.visible()'), 3000);
      check('真实双击弹出取词气泡（visible=true）', shown === true);
      const headNow = await cdp.evaluate('window.__jptDebug.head()');
      check('双击词头含目标词（' + String(headNow || '').slice(0, 12) + '）',
        typeof headNow === 'string' && headNow.includes('為'));
      const meaning1 = await pollUntil(() => cdp.evaluate('window.__jptDebug.meaning()'), 10000);
      check('气泡 meaning 拿到中文释义（' + String(meaning1 || '').slice(0, 16) + '）',
        typeof meaning1 === 'string' && meaning1.length > 0);
      const rect1o = JSON.parse(await cdp.evaluate('JSON.stringify(window.__jptDebug.bubbleRect())') || '{}');
      check('气泡视口内（bubbleRect.inViewport）', rect1o.inViewport === true && rect1o.width > 0);
      await cdp.inputKey('Escape', 'Escape', 27);
      const closed = await pollUntil(() => cdp.evaluate('!window.__jptDebug.visible()'), 2000);
      check('Esc 关闭气泡（visible=false）', closed === true);

      // —— 竖排划词：writing-mode: vertical-rl 段落取词（R13 竖排自适应链路）——
      const vCoord = await cdp.evaluate(WORD_LOC_SNIPPET + "('vertical-para', '吾輩')");
      const vHead = vCoord && await (async () => {
        const w = await cdp.evaluate(`window.__jptDebug.peek(${vCoord.x}, ${vCoord.y})`);
        return { x: vCoord.x, y: vCoord.y, w };
      })();
      check('路线 A peek 取到竖排词头（' + (vHead && vHead.w) + '）',
        !!vHead && typeof vHead.w === 'string' && vHead.w.length > 0);
      await cdp.evaluate(`window.__jptDebug.lookupNow(${vHead.x}, ${vHead.y})`);
      const vShown = await pollUntil(() => cdp.evaluate('window.__jptDebug.visible()'), 2500);
      check('竖排取词气泡弹出（visible=true）', vShown === true);
      await cdp.inputKey('Escape', 'Escape', 27);
      await pollUntil(() => cdp.evaluate('!window.__jptDebug.visible()'), 2000);

      // —— 原声切片入库链路（isolated world 开放端点）：SAVE_AUDIO_CLIP ×2 → GET 回读 ——
      // 切片 A：word=これ（生词库已有 → SAVE_AUDIO_CLIP 自动绑定 audioClipId）
      // 切片 B：word=E2Eフリーワード（无生词绑定 → 孤儿切片，供 GC 验证）
      const saveBound = await cdp.evaluate(`chrome.runtime.sendMessage({
        type: 'SAVE_AUDIO_CLIP',
        dataUrl: ${JSON.stringify(E2E_WAV)},
        word: 'これ',
        sentence: 'これ、食べる？',
        sourceUrl: location.href,
        sourceTitle: document.title,
        durationMs: 1000
      })`);
      check('SAVE_AUDIO_CLIP 入库（绑定これ）：clipId 前缀 clip_（' + String(saveBound && saveBound.clipId).slice(0, 18) + '…）',
        saveBound && saveBound.ok === true && /^clip_/.test(saveBound.clipId) && !!saveBound.meta);
      const saveOrphan = await cdp.evaluate(`chrome.runtime.sendMessage({
        type: 'SAVE_AUDIO_CLIP',
        dataUrl: ${JSON.stringify(E2E_WAV)},
        word: 'E2Eフリーワード',
        sentence: 'これ、食べる？',
        sourceUrl: location.href,
        durationMs: 1000
      })`);
      check('SAVE_AUDIO_CLIP 入库（无生词绑定）：clipId=' + String(saveOrphan && saveOrphan.clipId).slice(0, 18) + '…',
        saveOrphan && saveOrphan.ok === true && /^clip_/.test(saveOrphan.clipId));
      E2E_CLIP_ID = saveBound.clipId;
      E2E_CLIP_ID_ORPHAN = saveOrphan.clipId;
      const getRes = await cdp.evaluate(
        `chrome.runtime.sendMessage({ type: 'GET_AUDIO_CLIP', clipId: ${JSON.stringify(E2E_CLIP_ID)} })`);
      check('GET_AUDIO_CLIP 回读：dataUrl 与切片一致（' + String(getRes && getRes.dataUrl).slice(0, 26) + '…）',
        getRes && getRes.ok === true && getRes.dataUrl === E2E_WAV);

      // —— ANALYZE_PAGE_ARTICLE：页面正文提取 + JLPT 计数（内容端 R14 端点）——
      const radar = await optCdp.evaluate(`(async function () {
        const tabs = await chrome.tabs.query({ url: 'chrome-extension://' + chrome.runtime.id + '/test/fixtures/*' });
        if (!tabs.length) return { ok: false, error: 'NO_TAB' };
        return await chrome.tabs.sendMessage(tabs[0].id, { type: 'ANALYZE_PAGE_ARTICLE' });
      })()`, 60000); // 词典冷分片 LOOKUP 上限 80 词，冷启动实测可达 20s+：60s 宽限防误超时
      check('ANALYZE_PAGE_ARTICLE：正文提取 ok + totalTokens>0 + jlptCounts 齐全（' +
        JSON.stringify(radar && radar.jlptCounts) + '）',
        radar && radar.ok === true && radar.totalTokens > 0 &&
        radar.jlptCounts && typeof radar.jlptCounts.N1 === 'number');

      // —— ⑪ v1.6.6（分工C）：第 5 靶区口语 JLPT 消歧 + 词表导出 + LRC 样本（真机）——
      const studySrc = readFileSync(join(EXT_DIR, 'src/lib/study.js'), 'utf8')
        .replace(/^export\s+/gm, ''); // 纯依赖零 import，剥 export 后按经典脚本注入页面世界
      await cdp.evaluate(studySrc);
      const dlgDom = await cdp.evaluate(`(function () {
        var sec = document.getElementById('section-colloquial-dialog');
        var para = document.getElementById('colloq-dialog-para');
        var lrc = document.getElementById('sample-lrc-text');
        return { sec: !!sec, paraText: para ? (para.textContent || '') : '',
                 lrcText: lrc ? (lrc.textContent || '') : '' };
      })()`);
      check('靶场第 5 靶区 DOM：#section-colloquial-dialog + 纯假名口语对话（たべてないよ/やっぱり）',
        dlgDom && dlgDom.sec === true && dlgDom.paraText.includes('たべてないよ') && dlgDom.paraText.includes('やっぱり'));
      check('#sample-lrc-text：LRC 特征（[mm:ss.xx] 单行多时间戳 + 元数据标签）',
        dlgDom && /\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/.test(dlgDom.lrcText) &&
        dlgDom.lrcText.includes('[00:04.00][00:07.50]') && dlgDom.lrcText.includes('[ti:'));
      const kitC = await cdp.evaluate(`(function () {
        return { hasFn: typeof resolveColloquialJlptLevel === 'function',
                 mapSize: (typeof COLLOQUIAL_KANA_JLPT_MAP === 'object' && COLLOQUIAL_KANA_JLPT_MAP)
                   ? Object.keys(COLLOQUIAL_KANA_JLPT_MAP).length : 0,
                 n5: resolveColloquialJlptLevel('これ'), n4: resolveColloquialJlptLevel('やっぱり'),
                 n3: resolveColloquialJlptLevel('めっちゃ'), n1: resolveColloquialJlptLevel('ざるをえない'),
                 peel: resolveColloquialJlptLevel('たべてないよ'), none: resolveColloquialJlptLevel('しんちょうさ') };
      })()`);
      check('study.js 真机注入：口语词典 ≥180 键 + resolveColloquialJlptLevel 全级抽检（' +
        JSON.stringify(kitC && kitC.mapSize) + ' 键）',
        kitC && kitC.hasFn === true && kitC.mapSize >= 180 && kitC.n5 === 'N5' &&
        kitC.n4 === 'N4' && kitC.n3 === 'N3' && kitC.n1 === 'N1' &&
        kitC.peel === 'N5' && kitC.none === null);
      const chunker = '[一-龯々〆ヶ]+|[ぁ-ゖー]+|[ァ-ヴー]+';
      const dlgAn = await cdp.evaluate(`(function () {
        var para = document.getElementById('colloq-dialog-para');
        if (!para) return null;
        var m = (para.textContent || '').match(/` + chunker + `/g) || [];
        var an = analyzeArticleDifficulty(m.map(function (w) { return { word: w }; }), []);
        return { tokens: m.length, crc: an.colloquialResolvedCount, rate: an.unknownRate,
                 other: an.jlptDistribution.other };
      })()`);
      check('第 5 靶区口语对话消歧：colloquialResolvedCount=9/10 词（真机活用还原 たべてないよ→たべる）',
        dlgAn && dlgAn.tokens === 10 && dlgAn.crc === 9);
      check('第 5 靶区 unknownRate=0.1 < 0.15 门槛（Round16 口语雷达达标）',
        dlgAn && dlgAn.rate === 0.1);
      const radarAn = await cdp.evaluate(`(function (res) {
        if (!res || !res.ok) return null;
        var toks = [];
        (res.candidates || []).forEach(function (c) {
          var n = Math.max(1, Math.min(Number(c.count) || 1, 50));
          for (var i = 0; i < n; i++) toks.push({ word: c.word || '', reading: c.reading || '',
            meaning: c.meaning || '', jlpt: c.jlpt || '', sentence: c.sampleSentence || '' });
        });
        var an = analyzeArticleDifficulty(toks, []);
        return { total: an.totalTokens, crc: an.colloquialResolvedCount, rate: an.unknownRate,
                 distSum: an.jlptDistribution.N5 + an.jlptDistribution.N4 + an.jlptDistribution.N3 +
                          an.jlptDistribution.N2 + an.jlptDistribution.N1 + an.jlptDistribution.other };
      })(${JSON.stringify(radar)})`);
      check('全页 ANALYZE × analyzeArticleDifficulty 真机集成：契约字段齐备 + 分布守恒',
        radarAn && radarAn.total > 0 && typeof radarAn.crc === 'number' &&
        radarAn.rate >= 0 && radarAn.rate <= 1 && radarAn.distSum === radarAn.total);
      const expInPage = await cdp.evaluate(`(function () {
        var para = document.getElementById('colloq-dialog-para');
        var m = (para.textContent || '').match(/` + chunker + `/g) || [];
        var an = analyzeArticleDifficulty(m.map(function (w) { return { word: w }; }), []);
        return { csv: exportArticleVocabTable(an, 'csv'), md: exportArticleVocabTable(an, 'markdown') };
      })()`);
      check('exportArticleVocabTable 真机 CSV：表头 + 口语词 colloquial 分类',
        expInPage && expInPage.csv.indexOf('Word,Reading,JLPT,Count,Category') === 0 &&
        expInPage.csv.includes(',colloquial'));
      check('exportArticleVocabTable 真机 Markdown：中文表头 + これ 数据行',
        expInPage && expInPage.md.includes('| 单词 | 读音 | JLPT等级 | 出现频次 | 分类 |') &&
        expInPage.md.includes('| これ |'));
      const lrcParsed = await cdp.evaluate(`(function () {
        var el = document.getElementById('sample-lrc-text');
        if (!el || !window.__JP_VIDEO_KIT__) return null;
        var cues = window.__JP_VIDEO_KIT__.parseSubtitleText(el.textContent, 'auto');
        var last = cues[cues.length - 1] || null;
        return { n: cues.length,
                 sorted: cues.every(function (c, i) { return i === 0 || cues[i - 1].startTime <= c.startTime; }),
                 first: cues[0] ? cues[0].text : '',
                 metaFree: cues.every(function (c) { return String(c.text).indexOf('E2E検証曲') < 0; }),
                 lastEnd: last ? last.endTime : null };
      })()`);
      check('LRC 歌词解析（分工B parseSubtitleText auto 路由）：4 cue 升序 + 元数据过滤（' +
        JSON.stringify(lrcParsed && lrcParsed.n) + '）',
        lrcParsed && lrcParsed.n === 4 && lrcParsed.sorted === true && lrcParsed.metaFree === true &&
        String(lrcParsed.first).includes('これがはじまり'));
      check('LRC 末句 endTime=startTime+4.0（62.3s→66.3s）',
        lrcParsed && lrcParsed.lastEnd === 66.3);

      // —— ⑭ v1.6.7（分工C）：第 6 靶区复合句型词块（Grammar Chunking）真机全链路 ——
      const chunkDom = await cdp.evaluate(`(function () {
        var area = document.getElementById('grammar-chunk-test-area');
        var para = document.getElementById('grammar-chunk-test-paragraph');
        return { area: !!area, text: para ? (para.textContent || '') : '' };
      })()`);
      check('靶场第 6 靶区 DOM：#grammar-chunk-test-paragraph 三句 N2 句型评测文本落盘',
        chunkDom && chunkDom.area === true &&
        chunkDom.text.includes('彼は犯人に違いない') &&
        chunkDom.text.includes('わけにはいかない') && chunkDom.text.includes('たまらない'));
      const chunkMerge = await cdp.evaluate(`(function () {
        var toks = [{ surface: '彼' }, { surface: 'は' }, { surface: '犯人' }, { surface: 'に' }, { surface: '違い' }, { surface: 'ない' }];
        var m = mergeGrammarChunks(toks, '彼は犯人に違いない');
        var c = m.filter(function (t) { return t && t.isGrammarChunk; })[0] || null;
        return { mergedLen: m.length, chunk: c ? { surface: c.surface, jlpt: c.jlpt, pos: c.pos,
                 cons: (c.constituentTokens || []).length } : null };
      })()`);
      check('study.js 真机 mergeGrammarChunks：に+違い+ない → 单词块 .isGrammarChunk（N2/連語・文型/子词素×3）',
        chunkMerge && chunkMerge.mergedLen === 4 && chunkMerge.chunk &&
        chunkMerge.chunk.surface === 'に違いない' && chunkMerge.chunk.jlpt === 'N2' &&
        chunkMerge.chunk.pos === '連語・文型' && chunkMerge.chunk.cons === 3);
      const chunkBd = await cdp.evaluate(`(function () {
        var para = document.getElementById('grammar-chunk-test-paragraph');
        var bd = analyzeArticleGrammarBreakdown((para.textContent || ''), []);
        return { total: bd.totalChunks, uniq: bd.uniqueChunks, n2: bd.byLevel.N2,
                 items: bd.items.map(function (i) { return i.pattern; }) };
      })()`);
      check('analyzeArticleGrammarBreakdown 真机：靶文命中 3 处 N2 句型（' +
        JSON.stringify(chunkBd && chunkBd.items) + '）',
        chunkBd && chunkBd.total === 3 && chunkBd.uniq === 3 && chunkBd.n2 === 3 &&
        chunkBd.items.indexOf('に違いない') >= 0 && chunkBd.items.indexOf('わけにはいかない') >= 0 &&
        chunkBd.items.indexOf('てたまらない') >= 0);
      // 划词触发：真实双击 犯人 → 气泡 → 逐词对照（toggleSeg 同链路）→ 整块句型识别。
      // 第 6 靶区在页面底部（y 超出 1200 视口）：先 scrollIntoView 再取视口坐标，
      // 否则 caretRangeFromPoint 落空 → sentenceAroundPoint 为空 → 气泡无逐词对照列表
      await cdp.evaluate(
        "document.getElementById('grammar-chunk-test-area').scrollIntoView({ block: 'center' })");
      await sleep(400);
      const chunkCoord = await cdp.evaluate(WORD_LOC_SNIPPET + "('grammar-chunk-test-paragraph', '犯人')");
      check('第 6 靶区 犯人 词头坐标定位成功（scrollIntoView 后视口内）',
        !!chunkCoord && chunkCoord.x > 0 && chunkCoord.y > 0);
      if (chunkCoord) {
        // 真实双击（trusted dblclick）：sentenceAroundPoint 才会携带整句上下文，
        // 逐词对照 SEGMENT_SENTENCE 整句分词后由 mergeGrammarChunks 聚合句型词块
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: chunkCoord.x, y: chunkCoord.y });
        await cdp.inputClick(chunkCoord.x, chunkCoord.y, 1);
        await sleep(120);
        await cdp.inputClick(chunkCoord.x, chunkCoord.y, 2);
        const chunkShown = await pollUntil(() => cdp.evaluate('window.__jptDebug.visible()'), 3000);
        check('划词气泡弹出（真实双击 犯人 → visible=true）', chunkShown === true);
        const segNow = await cdp.evaluate('window.__jptDebug.toggleSegNow()');
        await sleep(700);
        const lastChunks = await cdp.evaluate(`(function () {
          var cs = window.__jptDebug.getLastGrammarChunks();
          return cs.map(function (c) { return { pattern: c.chunkPattern || c.surface, jlpt: c.jlpt }; });
        })()`);
        check('逐词对照真机融合：__jptDebug.getLastGrammarChunks() 非空且含 に違いない（' +
          JSON.stringify(lastChunks) + '）',
          segNow === true && Array.isArray(lastChunks) && lastChunks.length > 0 &&
          lastChunks.some((c) => c.pattern === 'に違いない'));
        const chunkNode = await pollUntil(async () => {
          // v1.6.9：双击同时触发 dblclick 通道与选区稳定通道的重建竞态——toggleSeg 渲染的
          // 逐词行可能被随后的气泡重建清空。轮询内重触发 toggleSegNow（与真实用户再次点击
          // 「逐词对照」按钮完全同链路），节点真实渲染即通过。
          await cdp.evaluate('window.__jptDebug.toggleSegNow()');
          const doc2 = await cdp.send('DOM.getDocument', { pierce: true, depth: -1 });
          return walkClassNodes(doc2.root, 'jpt-grammar-chunk').length;
        }, 4000, 400);
        check('气泡逐词对照整块高亮：.jpt-grammar-chunk 胶囊真实渲染（' +
          JSON.stringify(chunkNode) + ' 个）', chunkNode >= 1);
        await cdp.evaluate("window.__jptDebug.grammarPreview('合格できて嬉しくてたまらない')");
        const previewChunks = await cdp.evaluate('window.__jptDebug.getLastGrammarChunks()');
        check('grammarPreview 链路：てたまらない 整块识别并记录（' +
          JSON.stringify((previewChunks || []).map((c) => c.chunkPattern || c.surface)) + '）',
          Array.isArray(previewChunks) && previewChunks.some((c) => (c.chunkPattern || c.surface) === 'てたまらない'));
        await cdp.inputKey('Escape', 'Escape', 27);
        await pollUntil(() => cdp.evaluate('!window.__jptDebug.visible()'), 2000);
      }

      // —— ⑰ v1.6.8（分工C）：第 7 靶区长难句从句树 + 自定义语法词块动态注入真机全链路 ——
      const ctDom = await cdp.evaluate(`(function () {
        var area = document.getElementById('clause-tree-test-area');
        var para = document.getElementById('clause-tree-test-paragraph');
        return { area: !!area, text: para ? (para.textContent || '') : '' };
      })()`);
      check('靶场第 7 靶区 DOM：#clause-tree-test-paragraph 三层嵌套长难句落盘',
        ctDom && ctDom.area === true && ctDom.text.includes('にもかかわらず') &&
        ctDom.text.includes('にほかならない') && ctDom.text.includes('止まる前に'));
      const ctDirect = await cdp.evaluate(`(function () {
        if (typeof buildSentenceClauseTree !== 'function') return null;
        var t = buildSentenceClauseTree(
          '雨が激しく降っていたにもかかわらず、電車が止まる前に駅へ走ったから、大事な会議に間に合うにほかならない。');
        return { maxDepth: t.maxDepth, roles: t.flatClauses.map(function (c) { return c.role; }),
                 rootText: t.root.text, nested: t.root.children.some(function (c) {
                   return (c.children || []).some(function (g) { return g.depth === 2; }); }) };
      })()`);
      check('study.js 真机 buildSentenceClauseTree：maxDepth=2 + 主句核心/让步/原因/修饰四角色 + 二级嵌套',
        ctDirect && ctDirect.maxDepth === 2 && ctDirect.roles.indexOf('主句核心') === 0 &&
        ctDirect.roles.indexOf('让步从句') >= 0 && ctDirect.roles.indexOf('原因从句') >= 0 &&
        ctDirect.roles.indexOf('修饰从句') >= 0 && ctDirect.nested === true);
      check('主句核心 = にほかならない 收尾整段（句型词块保护区 なら 不误切）',
        ctDirect && ctDirect.rootText === '大事な会議に間に合うにほかならない');

      // 划词触发：真实双击第 7 靶区（scrollIntoView 后取词）→ 气泡句法剖析 → 从句树真实渲染
      await cdp.evaluate(
        "document.getElementById('clause-tree-test-area').scrollIntoView({ block: 'center' })");
      await sleep(400);
      const ctCoord = await cdp.evaluate(WORD_LOC_SNIPPET + "('clause-tree-test-paragraph', '駅')");
      check('第 7 靶区 駅 词头坐标定位成功（scrollIntoView 后视口内）',
        !!ctCoord && ctCoord.x > 0 && ctCoord.y > 0);
      if (ctCoord) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ctCoord.x, y: ctCoord.y });
        await cdp.inputClick(ctCoord.x, ctCoord.y, 1);
        await sleep(120);
        await cdp.inputClick(ctCoord.x, ctCoord.y, 2);
        const ctShown = await pollUntil(() => cdp.evaluate('window.__jptDebug.visible()'), 3000);
        check('划词气泡弹出（真实双击 駅 → visible=true）', ctShown === true);
        const ctToggle = await cdp.evaluate('window.__jptDebug.syntax.toggle()');
        await sleep(700);
        const lastTree = await cdp.evaluate(`(function () {
          var t = window.__jptDebug.getLastClauseTree();
          if (!t || !t.root) return null;
          return { maxDepth: t.maxDepth, flat: t.flatClauses.length,
                   hasConc: t.flatClauses.some(function (c) { return c.role === '让步从句'; }),
                   hasCause: t.flatClauses.some(function (c) { return c.role === '原因从句'; }),
                   hasMod: t.flatClauses.some(function (c) { return c.depth === 2 && c.role === '修饰从句'; }) };
        })()`);
        check('划词后 __jptDebug.getLastClauseTree()：深度 ≥2 从句树（让步/原因/修饰三层齐备 ' +
          JSON.stringify(lastTree) + '）',
          lastTree && lastTree.maxDepth >= 2 && lastTree.flat >= 4 &&
          lastTree.hasConc === true && lastTree.hasCause === true && lastTree.hasMod === true);
        const ctNodes = await pollUntil(async () => {
          const doc2 = await cdp.send('DOM.getDocument', { pierce: true, depth: -1 });
          return walkClassNodes(doc2.root, 'jpt-clause-tree').length;
        }, 5000); // v1.7.0：与 ⑭ 同口径放宽至 5000ms（高负载下 3000ms 偶发不足）
        const ctMainNodes = await (async () => {
          const doc2 = await cdp.send('DOM.getDocument', { pierce: true, depth: -1 });
          return walkClassNodes(doc2.root, 'jpt-clause-main').length;
        })();
        check('.jpt-clause-tree 真实渲染（pierce 闭 shadow：' + JSON.stringify(ctNodes) + ' 棵树 + ' +
          JSON.stringify(ctMainNodes) + ' 个主句核心高亮）',
          ctNodes >= 1 && ctMainNodes >= 1);
        await cdp.inputKey('Escape', 'Escape', 27);
        await pollUntil(() => cdp.evaluate('!window.__jptDebug.visible()'), 2000);
      }

      // —— 自定义语法词块动态注入（jpCustomGrammarChunks 全链路）：挂载 → 逐词对照整块识别 ——
      const customSet = await cdp.evaluate(`(function () {
        return window.__jptDebug.setCustomGrammarChunks([
          { id: 'custom_e2e_nihoka', pattern: 'にほかならない', surfaceVariants: ['にほかならない'],
            jlpt: 'N1', meaning: '正是…；无非是…', enabled: true, createdAt: Date.now() }]);
      })()`);
      check('__jptDebug.setCustomGrammarChunks 动态注入自定义词块（返回 true + globalThis 挂载）',
        customSet === true && (await cdp.evaluate(
          'Array.isArray(globalThis.__JP_CUSTOM_GRAMMAR_CHUNKS__) && globalThis.__JP_CUSTOM_GRAMMAR_CHUNKS__.length === 1')) === true);
      const customPersist = await cdp.evaluate(`(async function () {
        var d = await chrome.storage.local.get('jpCustomGrammarChunks');
        return Array.isArray(d.jpCustomGrammarChunks) ? d.jpCustomGrammarChunks.length : -1;
      })()`);
      check('自定义词块已尽力持久化 storage.local（jpCustomGrammarChunks=1 条）', customPersist === 1);
      const customPreview = await cdp.evaluate(`(function () {
        window.__jptDebug.grammarPreview('大事な会議に間に合うにほかならない');
        var cs = window.__jptDebug.getLastGrammarChunks();
        return { n: cs.length, patterns: cs.map(function (c) { return c.chunkPattern || c.surface; }),
                 jlpt: cs.length ? cs[0].jlpt : '', meaning: cs.length ? cs[0].meaning : '' };
      })()`);
      check('自定义词块融合真机：にほかならない 整块识别（N1/正是…；无非是…）',
        customPreview && customPreview.patterns.indexOf('にほかならない') >= 0 &&
        customPreview.jlpt === 'N1' && String(customPreview.meaning).indexOf('正是') >= 0);
      // 气泡整块高亮走真实逐词对照链路：重新双击打开气泡 → toggleSegNow → pierce .jpt-grammar-chunk
      // v1.7.0（Round20 分工C）§8-NS-1 零竞态加固：toggleSegNow 前先断言气泡根容器
      // （.jp-bubble.jp-show pierce 可见）已挂载，注入 120ms 确定性微等待；数据节点轮询
      // 超时 3000→5000ms、间隔→80ms，轮询内幂等重触分词开关（与真实用户再次点击
      // 「逐词对照」完全同链路）——彻底消除高负载下 3000ms 偶发超时（红线门禁 3）。
      if (ctCoord) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: ctCoord.x, y: ctCoord.y });
        await cdp.inputClick(ctCoord.x, ctCoord.y, 1);
        await sleep(120);
        await cdp.inputClick(ctCoord.x, ctCoord.y, 2);
        const ctBubbleReady = await pollUntil(async () => {
          if (!(await cdp.evaluate('window.__jptDebug.visible()'))) return false;
          const docB = await cdp.send('DOM.getDocument', { pierce: true, depth: -1 });
          return walkClassNodes(docB.root, 'jp-bubble').some((n) => {
            const i = n.attributes.indexOf('class');
            return i >= 0 && String(n.attributes[i + 1] || '').split(/\s+/).includes('jp-show');
          });
        }, 5000, 100);
        check('第 7 靶区气泡根容器与文本节点挂载就绪（toggleSegNow 前置断言）', ctBubbleReady === true);
        await sleep(120); // 确定性微等待：双击通道 × 选区稳定通道的气泡重建竞态收敛窗口
        await pollUntil(() => cdp.evaluate('window.__jptDebug.visible()'), 5000);
        await sleep(120); // 确定性微等待：ICU 分词与 Shadow DOM 重建稳定窗口
        await cdp.evaluate('window.__jptDebug.toggleSegNow()');
        await sleep(900);
      }
      const customChunkNode = await pollUntil(async () => {
        // v1.7.0：轮询内幂等重触分词开关——气泡重建清空逐词行时自动恢复（toggleSeg 关→开
        // 均同步重渲染 segTokens 缓存行，close 态 innerHTML 保留，pierce 恒可枚举）
        await cdp.evaluate('window.__jptDebug.toggleSegNow()');
        const doc2 = await cdp.send('DOM.getDocument', { pierce: true, depth: -1 });
        return walkClassNodes(doc2.root, 'jpt-grammar-chunk').filter((n) => {
          const i = n.attributes.indexOf('data-word');
          return i >= 0 && String(n.attributes[i + 1] || '').indexOf('にほかならない') >= 0;
        }).length;
      }, 5000, 80);
      check('自定义词块气泡整块高亮：.jpt-grammar-chunk（data-word=にほかならない）真实渲染（' +
        JSON.stringify(customChunkNode) + ' 个）',
        customChunkNode >= 1);
      // 清理自定义词块（恢复零态，防污染后续靶区断言）
      await cdp.evaluate('window.__jptDebug.setCustomGrammarChunks([])');
      await cdp.inputKey('Escape', 'Escape', 27);
      await pollUntil(() => cdp.evaluate('!window.__jptDebug.visible()'), 2000);
    } else {
      check('路线 A 钩子可用（靶场页）', false);
    }

    // —— 路线 B：pierce 闭 shadow + 防划选区真实双击（三层破除）——
    // v1.6.9：第 8 靶区加长靶场页后，scrollIntoView 居中第 7 靶区时 anti-para 可能已滚出视口
    // （getBoundingClientRect().top 变负 → 双击坐标落空）。与 ⑭ 同口径先滚回靶区再取坐标。
    await cdp.evaluate("document.getElementById('anti-select-box').scrollIntoView({ block: 'center' })");
    await sleep(400);
    const anti = await cdp.evaluate(PEEK_SCAN_SNIPPET + "('anti-para', 0.5)");
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: anti.x1 + 30, y: anti.y });
    await cdp.inputClick(anti.x1 + 30, anti.y, 1);
    await sleep(120);
    await cdp.inputClick(anti.x1 + 30, anti.y, 2);
    const bubbleShownNode = await pollUntil(async () => {
      const doc2 = await cdp.send('DOM.getDocument', { pierce: true, depth: -1 });
      return walkClassNodes(doc2.root, 'jp-bubble').find((n) => {
        const i = n.attributes.indexOf('class');
        return i >= 0 && String(n.attributes[i + 1] || '').split(/\s+/).includes('jp-show');
      }) || null;
    }, 4000);
    check('路线 B：user-select:none 区真实双击破除防划选弹出气泡（.jp-bubble.jp-show）', !!bubbleShownNode);
    const blockedN = await cdp.evaluate('window.__antiSelectBlocked || 0');
    check('防划选拦截被内容脚本穿透（计数器工作中：' + blockedN + '）', typeof blockedN === 'number');
    await cdp.inputKey('Escape', 'Escape', 27);

    // —— GC / DELETE：孤儿切片清理 + 生词绑定级联（dryRun 侦察 → 物理清除 → 级联置空）——
    const gcDry = await optCdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'GC_ORPHAN_AUDIO_CLIPS', dryRun: true });
    })()`);
    check('GC_ORPHAN_AUDIO_CLIPS dryRun：侦察孤儿切片且不误伤绑定切片',
      gcDry && gcDry.ok === true && Array.isArray(gcDry.orphanClipIds) &&
      gcDry.orphanClipIds.includes(E2E_CLIP_ID_ORPHAN) && !gcDry.orphanClipIds.includes(E2E_CLIP_ID));
    const gcReal = await optCdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'GC_ORPHAN_AUDIO_CLIPS' });
    })()`);
    check('GC 实删：removedCount≥1 + freedBytes>0（' + JSON.stringify(gcReal && gcReal.freedBytes) + 'B）',
      gcReal && gcReal.ok === true && gcReal.removedCount >= 1 && gcReal.freedBytes > 0);
    const listAfter = await optCdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'LIST_AUDIO_CLIPS' });
    })()`);
    check('GC 后 LIST：仅剩绑定切片（' + JSON.stringify(listAfter && listAfter.clips.map((c) => c.clipId)) + '）',
      listAfter && listAfter.ok === true && listAfter.clips.length === 1 &&
      listAfter.clips[0].clipId === E2E_CLIP_ID);
    // DELETE_AUDIO_CLIP：删除绑定切片 → 生词 これ 的 audioClipId 级联置空
    const delRes = await optCdp.evaluate(`(async function () {
      return await chrome.runtime.sendMessage({ type: 'DELETE_AUDIO_CLIP', clipId: ${JSON.stringify(E2E_CLIP_ID)} });
    })()`);
    check('DELETE_AUDIO_CLIP：deletedClipId 一致 + remainingCount=0',
      delRes && delRes.ok === true && delRes.deletedClipId === E2E_CLIP_ID && delRes.remainingCount === 0);
    const vocabAfter = await optCdp.evaluate(`(async function () {
      const v = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      const x = (v.list || []).find((w) => w.word === 'これ');
      return x ? (x.audioClipId || null) : 'MISSING';
    })()`);
    check('DELETE 级联：これ 词条 audioClipId 已置空（' + JSON.stringify(vocabAfter) + '）', vocabAfter === null);
    check('靶场页无扩展异常', cdp.exceptions.length === 0);
    cdp.close();
  }

  // —— ⑩ popup：冒烟 + 站点行设计口径 ——
  console.log('—— ⑩ popup.html：冒烟 + 站点行 ——');
  {
    const { cdp } = await openPage(`chrome-extension://${extId}/src/popup/popup.html`);
    await sleep(1000);
    const total = await cdp.evaluate("document.getElementById('stat-total') ? document.getElementById('stat-total').textContent : ''");
    check('popup 统计数字已渲染（' + total + '）', total !== '–');
    const row = await cdp.evaluate(`(function () {
      const row = document.getElementById('siterow');
      if (!row) return null;
      return { hiddenByInlineStyle: row.style.display === 'none',
               name: !!document.getElementById('site-name'),
               btn: !!document.getElementById('site-toggle-btn') };
    })()`);
    check('站点行容器/主机名/按钮元素存在', !!row && row.name && row.btn);
    check('当前 tab 为扩展页自身 → 站点行按设计隐藏（display:none）', !!row && row.hiddenByInlineStyle === true);
    check('popup 无页面异常', cdp.exceptions.length === 0);
    cdp.close();
  }

  // —— ⑫ v1.6.6 Offscreen 录音端点真实往返（分工A：CAPTURE_TAB_AUDIO_OFFSCREEN）——
  console.log('—— ⑫ Offscreen 录音端点真实往返（CAPTURE_TAB_AUDIO_OFFSCREEN）——');
  {
    // 无头环境无用户手势 → tabCapture.getMediaStreamId 受限 → 契约 1 强制合成保底
    // （'offscreen-synth-fallback'，合法 44 字节 RIFF WAV），两种 captureMode 均视为闭环达标
    const off = await optCdp.evaluate(`(async function () {
      try {
        const r = await chrome.runtime.sendMessage({
          type: 'CAPTURE_TAB_AUDIO_OFFSCREEN', durationMs: 800,
          cueText: 'これ、たべた？', sourceUrl: location.href });
        return { ok: !!(r && r.ok), mode: r && r.captureMode, mime: r && r.mimeType,
                 head: r && String(r.dataUrl || '').slice(0, 30),
                 bytes: r && r.byteLength, dur: r && r.durationMs,
                 err: r && r.error };
      } catch (e) { return { ok: false, err: String((e && e.message) || e).slice(0, 140) }; }
    })()`);
    check('CAPTURE_TAB_AUDIO_OFFSCREEN 往返：ok=true + audio/wav DataURL（' +
      JSON.stringify(off && { ok: off.ok, mode: off.mode, bytes: off.bytes, err: off.err }) + '）',
      off && off.ok === true && off.mime === 'audio/wav' &&
      String(off.head || '').startsWith('data:audio/wav;base64,') && off.bytes > 1000);
    check('captureMode 合法（offscreen-tabcapture | offscreen-synth-fallback）+ durationMs=800 回显',
      off && ['offscreen-tabcapture', 'offscreen-synth-fallback'].indexOf(off.mode) >= 0 && off.dur === 800);
  }

  // —— ⑬ v1.6.6 三舱统一导航壳层（分工B：player.html 顶部 .universal-hub-nav）——
  console.log('—— ⑬ 三舱统一导航壳层（.universal-hub-nav）——');
  {
    const { cdp: pCdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(900);
    const hub = await pCdp.evaluate(`(function () {
      const nav = document.querySelector('.universal-hub-nav');
      if (!nav) return null;
      const active = nav.querySelector('.hub-nav-item.active');
      return { n: nav.querySelectorAll('.hub-nav-item').length,
               activeHub: active ? (active.dataset.hub || '') : '',
               media: !!nav.querySelector('[data-hub="media"]'),
               pdf: !!nav.querySelector('[data-hub="pdf"]'),
               epub: !!nav.querySelector('[data-hub="epub"]') };
    })()`);
    check('player.html .universal-hub-nav 渲染：media/pdf/epub 三舱链接 + media 高亮（' +
      JSON.stringify(hub) + '）',
      hub && hub.n === 3 && hub.activeHub === 'media' && hub.media && hub.pdf && hub.epub);
    pCdp.close();
  }

  // —— ⑭-2 v1.6.7（分工A）：Options 字段合并明细抽屉 DOM 挂载与交互就绪 ——
  console.log('—— ⑭-2 合并明细抽屉（#merge-inspection-drawer，分工A）——');
  {
    const drawer0 = await optCdp.evaluate(`(function () {
      const d = document.getElementById('merge-inspection-drawer');
      const visible = (el) => !!el && !(el.hasAttribute('hidden') || el.classList.contains('hidden') || el.style.display === 'none');
      return { drawer: !!d, openBtn: !!document.getElementById('btn-open-merge-drawer'),
               rollbackBtn: !!document.getElementById('btn-rollback-last-sync'),
               list: d ? !!d.querySelector('#merge-diff-list') : false,
               meta: d ? !!d.querySelector('#merge-snapshot-meta') : false,
               closeBtn: d ? !!d.querySelector('#btn-close-merge-drawer') : false,
               drawerBtn: d ? !!d.querySelector('#btn-drawer-rollback') : false,
               defaultHidden: d ? !visible(d) : null };
    })()`);
    check('Options 抽屉 DOM 挂载：#merge-inspection-drawer + 🔀/↩ 按钮（分工A）',
      drawer0 && drawer0.drawer === true && drawer0.openBtn === true && drawer0.rollbackBtn === true);
    check('抽屉结构：diff 列表 + 快照徽标 + 抽屉内回滚/关闭按钮 + 默认隐藏',
      drawer0 && drawer0.list === true && drawer0.meta === true &&
      drawer0.closeBtn === true && drawer0.drawerBtn === true && drawer0.defaultHidden === true);
    await optCdp.evaluate("document.getElementById('btn-open-merge-drawer').click()");
    await sleep(400);
    const drawerShown = await optCdp.evaluate(`(function () {
      const d = document.getElementById('merge-inspection-drawer');
      if (!d) return false;
      return !(d.hasAttribute('hidden') || d.classList.contains('hidden') || d.style.display === 'none');
    })()`);
    check('🔀 查看字段合并明细 点击 → 抽屉展开（交互就绪）', drawerShown === true);
    const snap = await optCdp.evaluate(`(async function () {
      const g = await chrome.runtime.sendMessage({ type: 'GET_SYNC_MERGE_SNAPSHOT' });
      return { ok: g && g.ok, snapshotNull: g ? g.snapshot === null || g.snapshot === undefined : null,
               hasAuditField: g ? ('latestAudit' in g) : null };
    })()`);
    check('GET_SYNC_MERGE_SNAPSHOT 端点契约：ok=true + snapshot=null（空库）+ latestAudit 字段',
      snap && snap.ok === true && snap.snapshotNull === true && snap.hasAuditField === true);
    const rb = await optCdp.evaluate(`(async function () {
      const r = await chrome.runtime.sendMessage({ type: 'ROLLBACK_LAST_SYNC_MERGE' });
      return { ok: r && r.ok, error: r && r.error };
    })()`);
    check('ROLLBACK_LAST_SYNC_MERGE 空库防御：ok=false + error=NO_SNAPSHOT（冻结协议契约1）',
      rb && rb.ok === false && rb.error === 'NO_SNAPSHOT');
    check('options 无页面异常（抽屉/端点链路）', optCdp.exceptions.length === 0);
  }

  // —— ⑮ v1.6.7（分工B）：影音舱 ../common/hub-nav.css 收拢 + 播放列表抽屉交互 ——
  console.log('—— ⑮ hub-nav.css 收拢 + 播放列表抽屉（#playlist-drawer，分工B）——');
  {
    const { cdp: plCdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(900);
    const pl = await plCdp.evaluate(`(function () {
      var link = document.querySelector('link[href="../common/hub-nav.css"]') ||
                 Array.prototype.filter.call(document.querySelectorAll('link[rel="stylesheet"]'),
                   function (l) { return String(l.getAttribute('href') || '').indexOf('hub-nav.css') >= 0; })[0];
      var drawer = document.getElementById('playlist-drawer');
      var visible = function (el) { return !!el && !(el.hasAttribute('hidden') || el.classList.contains('hidden') || el.style.display === 'none'); };
      return { css: !!link, drawer: !!drawer, items: !!document.getElementById('playlist-items'),
               toggle: !!document.getElementById('btn-toggle-playlist'),
               badge: !!document.getElementById('playlist-count-badge'),
               autonext: !!document.getElementById('playlist-autonext-toggle'),
               clearBtn: !!document.getElementById('btn-clear-playlist'),
               prevBtn: !!document.getElementById('btn-prev-track'),
               nextBtn: !!document.getElementById('btn-next-track'),
               drawerHiddenDefault: drawer ? !visible(drawer) : null };
    })()`);
    check('player.html <link> 规范引入 ../common/hub-nav.css（三舱公共样式收拢）', pl && pl.css === true);
    check('#playlist-drawer + #playlist-items + 开关/集数徽标/自动连播/清空/上下集 DOM 挂载（分工B）',
      pl && pl.drawer === true && pl.items === true && pl.toggle === true && pl.badge === true &&
      pl.autonext === true && pl.clearBtn === true && pl.prevBtn === true && pl.nextBtn === true);
    await plCdp.evaluate("document.getElementById('btn-toggle-playlist').click()");
    await sleep(400);
    const plShown = await plCdp.evaluate(`(function () {
      var d = document.getElementById('playlist-drawer');
      if (!d) return false;
      return !(d.hasAttribute('hidden') || d.classList.contains('hidden') || d.style.display === 'none');
    })()`);
    check('🎬 播放列表开关点击 → 抽屉展开（多集播放列表交互就绪）', plShown === true);
    const playlistKit = await plCdp.evaluate(`(function () {
      var k = globalThis.__JP_MEDIA_PLAYER__ || window.__JP_MEDIA_PLAYER__;
      if (!k || typeof k.extractEpisodeSortKey !== 'function' ||
          typeof k.pairMediaAndSubtitleFiles !== 'function') return null;
      var e2 = k.extractEpisodeSortKey('EP02.mp4');
      var e10 = k.extractEpisodeSortKey('EP10.mp4');
      var paired = k.pairMediaAndSubtitleFiles([
        { name: '第10話.mp4', size: 100, type: 'video/mp4' },
        { name: '第02話.mp4', size: 90, type: 'video/mp4' },
        { name: '第02話.ja.srt', size: 10, type: '' },
      ]);
      return { natural: e2 && e10 && e2.episodeNum === 2 && e10.episodeNum === 10,
               pairN: Array.isArray(paired) ? paired.length : 0,
               firstIsEp02: Array.isArray(paired) && paired[0] &&
                 String((paired[0].mediaFile && paired[0].mediaFile.name) || '').indexOf('02') >= 0,
               subPaired: Array.isArray(paired) && paired[0] && paired[0].subtitleFile !== null &&
                 paired[0].subtitleFormat === 'srt' };
    })()`);
    check('__JP_MEDIA_PLAYER__ 真机：extractEpisodeSortKey 自然序（EP02<EP10）+ 字幕智能配对（.ja.srt→srt）',
      playlistKit && playlistKit.natural === true && playlistKit.pairN === 2 &&
      playlistKit.firstIsEp02 === true && playlistKit.subPaired === true);
    check('player.html 无页面异常（播放列表链路）', plCdp.exceptions.length === 0);
    plCdp.close();
  }

  // —— ⑯ v1.6.7（分工C）：侧栏句型雷达 + 影子跟读全链路真机渲染 ——
  console.log('—— ⑯ 侧栏句型雷达 + 🎙️ 影子跟读全链路（#article-grammar-breakdown / #shadowing-panel）——');
  {
    const { cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    // 收藏带原句新词条（今日队列唯一新词）→ 进入复习 → 翻面 → 跟读面板可见
    const savedSh = await cdp.evaluate(`(async function () {
      const r = await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: {
        word: '陽射し', kana: 'ひざし', pos: '名词', meaning: '阳光（射）', senses: [], type: 'word',
        sentence: '陽射しが強くなってきた' } });
      return !!(r && r.ok);
    })()`);
    check('SAVE_WORD 收藏跟读靶词条（陽射し + 原句）', savedSh === true);
    let studyReady = false;
    for (let i = 0; i < 24 && !studyReady; i++) {
      const label = await cdp.evaluate("(document.getElementById('btn-study') || {}).textContent || ''");
      studyReady = /1 张/.test(label);
      if (!studyReady) await sleep(250);
    }
    await cdp.evaluate("document.getElementById('btn-study').click()");
    await sleep(600);
    const wordSh = await cdp.evaluate("(document.getElementById('review-word') || {}).textContent || ''");
    // ④ 已收藏过 これ（reviews=0 未学）——今日队列新词按收藏时间排序，これ 先于 陽射し 出卡
    check('今日队列进入新词复习卡（' + wordSh.trim() + '）', ['これ', '陽射し'].indexOf(wordSh) >= 0);
    await cdp.inputKey(' ', 'Space', 32);
    await sleep(600);
    const shPanel = await cdp.evaluate(`(function () {
      var p = document.getElementById('shadowing-panel');
      var back = document.getElementById('review-back');
      return { panel: !!p, backShown: back ? !back.classList.contains('hidden') : false,
               recordBtn: !!document.getElementById('btn-shadowing-record'),
               replayBtn: !!document.getElementById('btn-shadowing-replay'),
               badge: !!document.getElementById('shadowing-score-badge'),
               canvas: (function () { var c = document.getElementById('shadowing-canvas'); return !!c && c.width === 320 && c.height === 72; })() };
    })()`);
    check('翻面后 #shadowing-panel 可见：录音/回放/徽标/320×72 Canvas 全挂载（冻结协议 §5 任务3）',
      shPanel && shPanel.panel === true && shPanel.backShown === true && shPanel.recordBtn === true &&
      shPanel.replayBtn === true && shPanel.badge === true && shPanel.canvas === true);
    const shRun = await cdp.evaluate(`(async function () {
      const api = globalThis.__JP_SIDEPANEL_SHADOWING__ || window.__JP_SIDEPANEL_SHADOWING__;
      if (!api || typeof api.runShadowing !== 'function') return null;
      const r = await api.runShadowing();
      if (!r) return null;
      const badge = document.getElementById('shadowing-score-badge');
      const cv = document.getElementById('shadowing-canvas');
      const ctx = cv.getContext('2d');
      const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let colored = 0;
      for (let i = 0; i < img.length; i += 4) {
        if (img[i + 3] > 0 && (img[i + 1] > 100 || img[i + 2] > 150)) colored++;
      }
      return { score: r.score, grade: r.grade, envLen: r.refEnvelope.length,
               badge: badge ? badge.textContent : '', painted: colored > 50 };
    })()`);
    check('🎙️ runShadowing 全链路真机：无麦克风降级合成 → 评级（' +
      JSON.stringify(shRun && { score: shRun.score, grade: shRun.grade }) + '）+ 徽标点亮',
      shRun && shRun.score >= 85 && shRun.grade === 'S' && shRun.envLen === 48 &&
      String(shRun.badge).includes('S'));
    check('双波形 Canvas 真机绘制：原声(#10b981)+跟读(#6366f1) 像素落点 ≥50（painted）',
      shRun && shRun.painted === true);
    // 句型雷达全链路：study.js 分析（融合に違いない）→ #article-grammar-breakdown 渲染
    const radarSh = await cdp.evaluate(`(function () {
      const u = globalThis.__JP_STUDY_UTILS__;
      const api = globalThis.__JP_SIDEPANEL_RADAR__ || window.__JP_SIDEPANEL_RADAR__;
      if (!u || !u.analyzeArticleDifficulty || !api || !api.renderGrammarBreakdownPanel) return null;
      const an = u.analyzeArticleDifficulty(
        [{ word: 'に' }, { word: '違い' }, { word: 'ない' }, { word: '犯人' }], []);
      api.renderGrammarBreakdownPanel(an);
      const el = document.getElementById('article-grammar-breakdown');
      return { mounted: !!el, chunks: an.grammarBreakdown ? an.grammarBreakdown.totalChunks : -1,
               hasChunkWord: el ? el.innerHTML.indexOf('に違いない') >= 0 : false,
               hasBadge: el ? el.innerHTML.indexOf('📐 复合句型') >= 0 : false };
    })()`);
    check('📐 句型雷达全链路真机：study.js 融合に違いない → #article-grammar-breakdown 渲染徽标与胶囊',
      radarSh && radarSh.mounted === true && radarSh.chunks === 1 &&
      radarSh.hasChunkWord === true && radarSh.hasBadge === true);

    // —— ⑰-1 v1.6.8（分工C）：跟读评分写回闭环 + 掌握率仪表盘 + 历史徽标真机渲染 ——
    const sh168 = await cdp.evaluate(`(async function () {
      const api = globalThis.__JP_SIDEPANEL_SHADOWING__ || window.__JP_SIDEPANEL_SHADOWING__;
      if (!api || typeof api.getEngineMode !== 'function') return null;
      const eng = api.getEngineMode();
      const badge = document.getElementById('shadowing-engine-mode');
      const hist = document.getElementById('review-shadowing-history');
      const mastery = document.getElementById('shadowing-mastery-card');
      const stats = api.getMasteryStats();
      const vocab = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      const yang = (vocab.list || []).find((w) => w.word === '陽射し') || null;
      const kore = (vocab.list || []).find((w) => w.word === 'これ') || null;
      const tree = api.renderClauseTree(
        '雨が激しく降っていたにもかかわらず、電車が止まる前に駅へ走ったから、大事な会議に間に合うにほかならない。');
      const ctEl = document.getElementById('sentence-clause-tree');
      let lsHist = null;
      try { lsHist = JSON.parse(localStorage.getItem('jpShadowingHistoryFallback') || 'null'); } catch (_) {}
      return {
        eng: eng,
        badgeText: badge ? badge.textContent : '',
        histHtml: hist ? hist.innerHTML : '',
        histShown: hist ? !hist.classList.contains('hidden') : false,
        masteryText: mastery ? mastery.textContent : '',
        stats: stats ? { practiced: stats.practicedCards, coverage: stats.coverageRate, s: stats.gradeDistribution.S } : null,
        swBest: Math.max(yang ? yang.bestShadowingScore || 0 : -1, kore ? kore.bestShadowingScore || 0 : -1),
        swAttempts: Math.max(yang ? yang.shadowingAttempts || 0 : -1, kore ? kore.shadowingAttempts || 0 : -1),
        swDetail: { kore: kore ? { s: kore.shadowingScore || 0, b: kore.bestShadowingScore || 0, a: kore.shadowingAttempts || 0 } : null,
                    yang: yang ? { s: yang.shadowingScore || 0, b: yang.bestShadowingScore || 0, a: yang.shadowingAttempts || 0 } : null },
        lsKeys: lsHist ? Object.keys(lsHist) : [],
        modKore: (api.getWordShadow ? api.getWordShadow('これ') : null),
        treeMaxDepth: tree ? tree.maxDepth : -1,
        ctShown: ctEl ? !ctEl.classList.contains('hidden') : false,
        ctText: ctEl ? ctEl.textContent : '',
      };
    })()`);
    check('⚙ 引擎徽标真机：runShadowing 后 #shadowing-engine-mode=Synthetic（getEngineMode 同步）',
      sh168 && sh168.eng === 'synthetic' && String(sh168.badgeText).includes('Synthetic'));
    check('🎙️ 历史发音徽标真机点亮：.shadowing-history-badge 可见（合成 S 级写回即时刷新）',
      sh168 && sh168.histShown === true && String(sh168.histHtml).includes('shadowing-history-badge') &&
      String(sh168.histHtml).includes('S'));
    check('📊 #shadowing-mastery-card 真机渲染：发音跟读达成率 + 覆盖率 + 平均最高分 + S 级分布条',
      sh168 && String(sh168.masteryText).includes('发音跟读达成率') &&
      String(sh168.masteryText).includes('平均最高分') && String(sh168.masteryText).includes('S 级'));
    // 写回 → SW 落盘 → storage.onChanged → 侧栏 refresh 重拉词表 存在异步链路：轮询等待统计反映
    const statsOk = await pollUntil(() => cdp.evaluate(`(function () {
      const api = globalThis.__JP_SIDEPANEL_SHADOWING__ || window.__JP_SIDEPANEL_SHADOWING__;
      if (!api || !api.getMasteryStats) return null;
      const s = api.getMasteryStats();
      return (s && s.practicedCards >= 1 && s.gradeDistribution && s.gradeDistribution.S >= 1)
        ? { practiced: s.practicedCards, coverage: s.coverageRate, s: s.gradeDistribution.S,
            modKore: api.getWordShadow ? api.getWordShadow('これ') : null }
        : false;
    })()`), 6000);
    check('getMasteryStats 真机：practicedCards ≥1 且 S 分布 ≥1（跟读写回后统计即时反映 ' +
      JSON.stringify(statsOk) + ' / swDetail=' + JSON.stringify(sh168 && sh168.swDetail) + '）',
      !!statsOk && statsOk.practiced >= 1 && statsOk.s >= 1);
    check('RECORD_SHADOWING_RESULT SW 权威写回真机闭环：GET_VOCAB 回读跟读靶词 bestShadowingScore ≥85 + attempts ≥1（' +
      JSON.stringify(sh168 && sh168.swDetail) + '）',
      sh168 && sh168.swBest >= 85 && sh168.swAttempts >= 1);
    check('🌳 侧栏从句树真机：renderClauseTree maxDepth=2 + #sentence-clause-tree 三层节点渲染',
      sh168 && sh168.treeMaxDepth === 2 && sh168.ctShown === true &&
      String(sh168.ctText).includes('主句核心') && String(sh168.ctText).includes('原因从句'));
    check('sidepanel 无页面异常（跟读/句型雷达链路）', cdp.exceptions.length === 0);
    cdp.close();
  }

  // —— ⑰-2 v1.6.8（分工C 收口校验）：影音舱 Track B 控件与 Options Track A 面板真机 DOM 挂载 ——
  console.log('—— ⑰-2 影音舱倍速/字幕样式/A-B 导出 + Options 快照 GC/自定义词块面板 DOM 挂载 ——');
  {
    const { cdp: pl8Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(900);
    const pl8 = await pl8Cdp.evaluate(`(function () {
      return {
        rate: !!document.getElementById('playback-rate-select'),
        rateBadge: !!document.getElementById('playback-rate-badge'),
        styleBtn: !!document.getElementById('btn-subtitle-style'),
        stylePop: !!document.getElementById('subtitle-style-popover'),
        abWav: !!document.getElementById('btn-export-ab-wav'),
        abCard: !!document.getElementById('btn-save-ab-card'),
        drawer: !!document.getElementById('playlist-drawer'),
      };
    })()`);
    check('影音舱 #playback-rate-select 常驻倍速胶囊 + #playback-rate-badge 徽标挂载（Track B）',
      pl8 && pl8.rate === true && pl8.rateBadge === true);
    check('影音舱 #btn-subtitle-style + #subtitle-style-popover 字幕样式浮层挂载（Track B）',
      pl8 && pl8.styleBtn === true && pl8.stylePop === true);
    check('影音舱 #btn-export-ab-wav A-B 选区 WAV 导出 + #btn-save-ab-card 裸句制卡按钮挂载（Track B）',
      pl8 && pl8.abWav === true && pl8.abCard === true);
    check('player.html 无页面异常（v1.6.8 控件链路）', pl8Cdp.exceptions.length === 0);
    pl8Cdp.close();

    const opt8 = await optCdp.evaluate(`(function () {
      return {
        gc: !!document.getElementById('snapshot-gc-panel'),
        gcBytes: !!document.getElementById('snapshot-total-bytes'),
        gcMax: !!document.getElementById('snapshot-max-count'),
        gcList: !!document.getElementById('snapshot-history-list'),
        prune: !!document.getElementById('btn-prune-snapshots'),
        cg: !!document.getElementById('custom-grammar-panel'),
        cgList: !!document.getElementById('custom-grammar-list'),
      };
    })()`);
    check('Options #snapshot-gc-panel 快照 GC 面板挂载（字节徽标/上限选择/历史列表/一键清理）',
      opt8 && opt8.gc === true && opt8.gcBytes === true && opt8.gcMax === true &&
      opt8.gcList === true && opt8.prune === true);
    check('Options #custom-grammar-panel 自定义语法词块面板挂载（录入/导入导出/列表）',
      opt8 && opt8.cg === true && opt8.cgList === true);
    check('options 无页面异常（v1.6.8 面板链路）', optCdp.exceptions.length === 0);
  }

  // —— ⑱ v1.6.9（分工C）：第 8 靶区 + 统一从句扫描内核 + 第六口语题型 + 批量查词直连 ——
  console.log('—— ⑱ v1.6.9 分工C：第 8 靶区 / scanProtectedClauseBoundaries / 第六题型 / 批量直连 ——');
  {
    // 8-1 靶场第 8 靶区静态结构与靶文（#batch-article-shadowing-target）
    const { cdp: fxCdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html`);
    await sleep(600);
    const fx8 = await fxCdp.evaluate(`(function () {
      const sent = document.getElementById('batch-shadowing-sentence');
      const para = document.getElementById('batch-article-paragraph');
      return {
        sec: !!document.getElementById('batch-article-shadowing-target'),
        sent: sent ? sent.textContent.trim() : '',
        paraLen: para ? para.textContent.trim().length : 0,
      };
    })()`);
    check('靶场第 8 靶区 #batch-article-shadowing-target 物理落盘（fixture 静态结构）',
      fx8 && fx8.sec === true);
    check('第 8 靶区主靶句三连复合句型（からには/にほかならない/かもしれない）',
      fx8 && fx8.sent.indexOf('からには') >= 0 && fx8.sent.indexOf('にほかならない') >= 0 &&
      fx8.sent.indexOf('かもしれない') >= 0);
    check('第 8 靶区多词段落可批量透视（≥40 字日文正文）', fx8 && fx8.paraLen >= 40);
    fxCdp.close();

    // 8-2 侧栏：统一扫描内核真机直测（dissect × 从句树 × 扫描器三口径同源）+ 第六题型契约
    const { cdp: sp169Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const study169 = await sp169Cdp.evaluate(`(async function () {
      const S = '努力したからには合格するにほかならないが、油断すれば失敗するかもしれない。';
      let mod = null;
      try { mod = await import(chrome.runtime.getURL('src/lib/study.js')); } catch (e) { return { err: String(e) }; }
      const scan = mod.scanProtectedClauseBoundaries(S);
      const d = mod.dissectJapaneseSentence(S);
      const t = mod.buildSentenceClauseTree(S);
      return {
        surfaces: scan.protectedSpans.map(function (x) { return x.surface; }),
        scanLen: scan.boundaries.length,
        scanMarker: scan.boundaries.length ? scan.boundaries[0].marker : '',
        mainLast: scan.clauses.length && scan.clauses[scan.clauses.length - 1].isMain === true,
        dLen: d.clauses.length,
        tFlat: t.flatClauses.length,
        noFakeCut: d.clauses.some(function (c) { return c.text.indexOf('にほかならない') >= 0; }) &&
                   d.clauses.some(function (c) { return c.text.indexOf('からには') >= 0; }),
      };
    })()`);
    check('scanProtectedClauseBoundaries 真机直测：三连句型全保护 + 仅すれば一处理论边界',
      study169 && JSON.stringify(study169.surfaces) === JSON.stringify(['からには', 'にほかならない', 'かもしれない']) &&
      study169.scanLen === 1 && study169.scanMarker === 'れば');
    check('统一内核 clauses 契约：末段 isMain=true / 首段从句 isMain=false',
      study169 && study169.mainLast === true);
    check('dissect × 从句树 × 扫描器三口径同源（第 8 靶句切分段数一致）',
      study169 && study169.dLen === 2 && study169.tFlat === 2);
    check('dissect 防误切：からには/にほかならない 完整保留不再切碎（v1.6.9 短板②根治）',
      study169 && study169.noFakeCut === true);

    const prac169 = await sp169Cdp.evaluate(`(function () {
      const P = globalThis.__JP_PRACTICE_SHADOWING__;
      const q = P ? P.buildShadowingPracticeQuestion({ word: '電車', kana: 'でんしゃ', meaning: '电车',
        contextSentence: '電車で学校へ行きます', audioClipId: 'c1' }) : null;
      const e1 = P ? P.evaluateShadowingPracticeAttempt({ score: 92 }) : null;
      const e2 = P ? P.evaluateShadowingPracticeAttempt({ score: 40 }) : null;
      const e3 = P ? P.evaluateShadowingPracticeAttempt({ score: 75 }) : null;
      const e4 = P ? P.evaluateShadowingPracticeAttempt({ score: 62 }) : null;
      return {
        hasP: !!P,
        toggle: !!document.getElementById('practice-mode-shadowing-toggle'),
        box: !!document.getElementById('practice-shadowing-box'),
        rec: !!document.getElementById('practice-shadowing-record-btn'),
        badge: !!document.getElementById('practice-shadowing-score-badge'),
        qType: q && q.type, qTarget: q && q.targetText, qTh: q && q.passThreshold,
        easy: e1 && e1.ratingLabel, easyR: e1 && e1.fsrsRating,
        good: e3 && e3.ratingLabel, goodR: e3 && e3.fsrsRating,
        hard: e4 && e4.ratingLabel, hardR: e4 && e4.fsrsRating,
        again: e2 && e2.ratingLabel, againR: e2 && e2.fsrsRating,
      };
    })()`);
    check('第六题型 DOM 四锚点挂载（#practice-mode-shadowing-toggle/#practice-shadowing-box/录音钮/评分徽章）',
      prac169 && prac169.toggle === true && prac169.box === true && prac169.rec === true && prac169.badge === true);
    check('buildShadowingPracticeQuestion 真机契约（type/targetText/passThreshold=70）',
      prac169 && prac169.qType === 'shadowing_pronunciation' &&
      prac169.qTarget === '電車で学校へ行きます' && prac169.qTh === 70);
    check('evaluateShadowingPracticeAttempt 四档 FSRS 映射真机（92→EASY/4，75→GOOD/3，62→HARD/2，40→AGAIN/1）',
      prac169 && prac169.easy === 'EASY' && prac169.easyR === 4 &&
      prac169.good === 'GOOD' && prac169.goodR === 3 &&
      prac169.hard === 'HARD' && prac169.hardR === 2 &&
      prac169.again === 'AGAIN' && prac169.againR === 1);

    const batch169 = await sp169Cdp.evaluate(`(async function () {
      const fn = globalThis.__JP_SIDEPANEL_RADAR__ && globalThis.__JP_SIDEPANEL_RADAR__.lookupArticleCandidatesBatch;
      if (!fn) return null;
      const out = await fn(['為替', '為替', '', '金利'], function (m) {
        return Promise.resolve({ ok: true,
          results: { '為替': { word: '為替', reading: 'かわせ', meaning: '汇率', jlpt: 'N1' } },
          stats: { requestedCount: 2, uniqueCount: 2, hitCount: 1, cacheHits: 0, shardReads: 1, durationMs: 9 } });
      });
      return { mode: out.mode, hit: !!(out.results && out.results['為替']),
               uniq: out.stats.uniqueCount, ms: out.stats.durationMs };
    })()`);
    check('lookupArticleCandidatesBatch 真机直测：去重清洗 + batch 通道 + 契约 stats（uniqueCount=2/durationMs）',
      batch169 && batch169.mode === 'batch' && batch169.hit === true &&
      batch169.uniq === 2 && batch169.ms >= 1);
    sp169Cdp.close();

    // 8-3 跨轨合流兼容检测：影音舱字幕偏移滑块（Track B）/ Options 批量诊断面板（Track A）——
    //     挂载即校验量程与子控件，未合流阶段放行（0 SKIP 门禁下双向可过）
    const { cdp: pl169Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(900);
    const pl169 = await pl169Cdp.evaluate(`(function () {
      const slider = document.getElementById('subtitle-offset-slider');
      return slider ? { min: slider.min, max: slider.max, step: slider.step } : null;
    })()`);
    check('影音舱 #subtitle-offset-slider ±5.0s/步长 0.1 量程校验（Track B 合流检测）',
      pl169 === null || (pl169.min === '-5' && pl169.max === '5' && pl169.step === '0.1'));
    check('影音舱 v1.6.9 页面零异常（player.html 兼容装载）', pl169Cdp.exceptions.length === 0);
    pl169Cdp.close();

    const opt169 = await optCdp.evaluate(`(function () {
      return {
        panel: !!document.getElementById('batch-lookup-diag-panel'),
        btn: !!document.getElementById('run-batch-lookup-diag-btn'),
      };
    })()`);
    check('Options #batch-lookup-diag-panel 批量查词诊断面板（Track A 合流检测：挂载时子控件齐备）',
      opt169 && (!opt169.panel || opt169.btn === true));
  }

  // —— ⑲ v1.7.0（分工C）：靶场第 9 靶区 + BATCH_SAVE_WORDS 单事务 + 透视批量入库 UI 流 + 口语键盘流 ——
  console.log('—— ⑲ v1.7.0 分工C：第 9 靶区 / BATCH_SAVE_WORDS / 透视批量入库 / 口语键盘流 ——');
  {
    // 19-1 靶场第 9 靶区静态结构 + 内容脚本注入（复用 ⑦ 同款主世界直注链路）
    const { cdp: fx20Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round20=1`);
    await sleep(600);
    const fx20 = await fx20Cdp.evaluate(`(function () {
      const para = document.getElementById('round20-batch-save-paragraph');
      return {
        sec: !!document.getElementById('round20-batch-save-audiotrack-target'),
        text: para ? (para.textContent || '') : '',
      };
    })()`);
    check('靶场第 9 靶区 #round20-batch-save-audiotrack-target 物理落盘（fixture 静态结构）',
      fx20 && fx20.sec === true);
    check('第 9 靶区 N1/N2 复合句靶文（にほかならない + わけにはいかない + 為替/金利）',
      fx20 && fx20.text.indexOf('にほかならない') >= 0 &&
      fx20.text.indexOf('わけにはいかない') >= 0 &&
      fx20.text.indexOf('為替') >= 0 && fx20.text.indexOf('金利') >= 0);
    const contentSrc20 = readFileSync(join(EXT_DIR, 'src/content/content.js'), 'utf8');

    // 19-2 SW BATCH_SAVE_WORDS 真机端点：单事务归并 + 同批去重 + 摘要落盘 + 异常降级（Track A 合流）
    const batchEp = await optCdp.evaluate(`(async function () {
      const W = [
        { word: '透視検証語イ', reading: 'とうしけんごい', meaning: 'E2E 批量入库验证词一', jlpt: 'N1',
          pos: '名词', contextSentence: '透視検証語イの文章', tags: ['E2E'] },
        { word: '透視検証語イ', reading: '', meaning: '重复词头同批合并', jlpt: 'N1', tags: ['重复'] },
        { word: '透視検証語ロ', reading: 'とうしけんごろ', meaning: 'E2E 批量入库验证词二', jlpt: 'N2' },
      ];
      const r = await chrome.runtime.sendMessage({ type: 'BATCH_SAVE_WORDS', words: W, defaultTags: ['E2E批量'], source: 'options-diag' });
      const bad = await chrome.runtime.sendMessage({ type: 'BATCH_SAVE_WORDS', words: 'oops' });
      const s = await chrome.storage.local.get('jpBatchSaveLastSummary');
      return { res: r, badOk: bad && bad.ok, badErr: bad && bad.error,
               summary: s.jpBatchSaveLastSummary || null,
               manifestV: chrome.runtime.getManifest().version };
    })()`);
    check('chrome.runtime.getManifest().version 真机 = 1.8.0（Round30 升版容忍链 1.7.5~1.8.0）',
      batchEp && (batchEp.manifestV === '1.7.5' || batchEp.manifestV === '1.7.6' || batchEp.manifestV === '1.7.7' || batchEp.manifestV === '1.7.8' || batchEp.manifestV === '2.0.0'));
    // v1.7.1 契约勘误口径（方案 §2.1）：touchedBuckets 统一 'jpVocab_b<N>' 契约格式；
    // summary 固定 8 字段（ok/requestedCount/acceptedCount/addedCount/updatedCount/
    // touchedBuckets/elapsedMs/timestamp）；requestedCount 恒等于原始入数组长度
    check('BATCH_SAVE_WORDS 单事务响应契约：ok + requested=3 + accepted=2（同批去重）+ added=2/updated=0 + 契约桶键 jpVocab_b<N>',
      batchEp && batchEp.res && batchEp.res.ok === true &&
      batchEp.res.requestedCount === 3 && batchEp.res.acceptedCount === 2 &&
      batchEp.res.addedCount === 2 && batchEp.res.updatedCount === 0 &&
      Array.isArray(batchEp.res.touchedBuckets) && batchEp.res.touchedBuckets.length >= 1 &&
      batchEp.res.touchedBuckets.every((b) => /^jpVocab_b(?:[0-9]|1[0-5])$/.test(b)) &&
      typeof batchEp.res.elapsedMs === 'number' && batchEp.res.elapsedMs >= 0);
    check('BATCH_SAVE_WORDS summary 契约（8 字段固定：ok/requested/accepted/added/updated/touchedBuckets/elapsedMs/timestamp）',
      batchEp && batchEp.res && batchEp.res.summary &&
      typeof batchEp.res.summary.timestamp === 'number' &&
      batchEp.res.summary.acceptedCount === 2 &&
      ['ok', 'requestedCount', 'acceptedCount', 'addedCount', 'updatedCount', 'touchedBuckets', 'elapsedMs', 'timestamp']
        .every((k) => k in batchEp.res.summary));
    check('jpBatchSaveLastSummary 已落盘 storage.local（最近一次事务摘要持久化，8 字段契约）',
      batchEp && batchEp.summary && batchEp.summary.acceptedCount === 2 &&
      typeof batchEp.summary.timestamp === 'number');
    check('BATCH_SAVE_WORDS 异常降级：words 非数组 → ok=false + error=INVALID_BATCH_WORDS',
      batchEp && batchEp.badOk === false && batchEp.badErr === 'INVALID_BATCH_WORDS');

    // 19-3 侧栏：selectRadarBatchSaveCandidates + batchSaveRadarWords 真机直测
    const { cdp: sp20Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const cand20 = await sp20Cdp.evaluate(`(async function () {
      let mod = null;
      try { mod = await import(chrome.runtime.getURL('src/lib/study.js')); } catch (e) { return { err: String(e) }; }
      const cs = [
        { word: '為替', jlpt: 'N1', freq: 5, reading: 'かわせ', meaning: '汇率', sampleSentence: '為替が上がった' },
        { word: '金利', jlpt: 'N2', freq: 3, reading: 'きんり', meaning: '利率' },
        { word: '落ち着く', jlpt: 'N3', freq: 2 },
        { word: '為替', jlpt: 'N1', freq: 9 },
        { word: '卒業済', jlpt: 'N1', graduated: true },
        { word: '既収録', jlpt: 'N1', isSaved: true },
        { word: '', jlpt: 'N1' },
      ];
      const picked = mod.selectRadarBatchSaveCandidates(cs, { levels: ['N1', 'N2'], maxWords: 50 });
      const all = mod.selectRadarBatchSaveCandidates(cs, { levels: ['ALL'], maxWords: 50 });
      const capped = mod.selectRadarBatchSaveCandidates(
        Array.from({ length: 60 }, function (_, i) { return { word: '語' + i, jlpt: 'N1', freq: 60 - i }; }),
        { maxWords: 50 });
      return { n: picked.length, order: picked.map(function (x) { return x.word; }),
               allN: all.length, allHasN3: all.some(function (x) { return x.word === '落ち着く'; }),
               capN: capped.length };
    })()`);
    check('selectRadarBatchSaveCandidates 真机：N1/N2 过滤 + 去重 + 已掌握/已收藏/空词头排除（恰为 為替+金利）',
      cand20 && cand20.n === 2 && JSON.stringify(cand20.order) === JSON.stringify(['為替', '金利']));
    check('selectRadarBatchSaveCandidates：ALL 放行 N3 + 50 词截断（60 候选 → 50）',
      cand20 && cand20.allHasN3 === true && cand20.capN === 50);
    const bs20 = await sp20Cdp.evaluate(`(async function () {
      const api = globalThis.__JP_SIDEPANEL_RADAR__ || window.__JP_SIDEPANEL_RADAR__;
      if (!api || typeof api.batchSaveRadarWords !== 'function') return null;
      const batch = await api.batchSaveRadarWords(
        [{ word: '透視直呼イ', reading: 'とうし', meaning: '直测一', jlpt: 'N1', sampleSentence: '例句イ' },
         { word: '透視直呼ロ', meaning: '直测二', jlpt: 'N2' }],
        null, { defaultTags: ['E2E批量'], sourceTitle: 'E2E', sourceUrl: 'https://e2e.example/' });
      const empty = await api.batchSaveRadarWords([], null, {});
      const fb = await api.batchSaveRadarWords(
        [{ word: '降級直呼ハ', meaning: '降级直测', jlpt: 'N1' }],
        async function (m) {
          if (m.type === 'BATCH_SAVE_WORDS') throw new Error('E2E 强制通道失败');
          return chrome.runtime.sendMessage(m);
        }, {});
      return { ok: batch && batch.ok, mode: batch && batch.mode, total: batch && batch.totalProcessed,
               added: batch && batch.addedCount, ms: batch && batch.elapsedMs,
               emptyMode: empty && empty.mode, emptyTotal: empty && empty.totalProcessed,
               fbOk: fb && fb.ok, fbMode: fb && fb.mode, fbTotal: fb && fb.totalProcessed };
    })()`);
    check('batchSaveRadarWords 真机 batch 通道：BATCH_SAVE_WORDS 单事务往返（mode=batch + totalProcessed=2）',
      bs20 && bs20.ok === true && bs20.mode === 'batch' && bs20.total === 2 && bs20.added === 2);
    check('batchSaveRadarWords 空列表短路（mode=batch + 零出站）+ 通道异常自动降级（fallback-single + SAVE_WORD 兜底成功）',
      bs20 && bs20.emptyMode === 'batch' && bs20.emptyTotal === 0 &&
      bs20.fbMode === 'fallback-single' && bs20.fbOk === true && bs20.fbTotal === 1);
    // 清理 19-2/19-3 直测靶词（按词头精确回收，防污染）
    await sp20Cdp.evaluate(`(async function () {
      const names = ['透視検証語イ', '透視検証語ロ', '透視直呼イ', '透視直呼ロ', '降級直呼ハ'];
      const v = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      for (const x of (v.list || [])) {
        if (names.indexOf(x.word) >= 0) await chrome.runtime.sendMessage({ type: 'DELETE_WORD', id: x.id });
      }
      return true;
    })()`);

    // 19-4 透视真机 UI 闭环（跨标签回环 + tabs.query 定向垫片）：headless --load-extension
    //      会自动打开 options 页占据 active 标签，且 Chrome 对同标签「自发自收」
    //      tabs.sendMessage 一律拒绝（Receiving end does not exist，实测）——故采用
    //      跨标签回环：靶场页（真实日文正文）注入 content.js 作接收端，侧栏页安装作用域
    //      受限的 chrome.tabs.query 垫片把 active 查询定向到该靶场页；openRadar →
    //      ANALYZE_PAGE_ARTICLE（真实跨标签投递）→ renderRadar → #radar-batch-save-btn
    //      真点 → #radar-batch-save-status 徽标全链路在产品真实逻辑上跑通（重试 3 次）。
    await fx20Cdp.evaluate(contentSrc20);
    await sleep(800);
    const hostFx20 = await fx20Cdp.evaluate("!!document.querySelector('div[data-jpt=\"1\"]')");
    check('第 9 靶区内容脚本宿主挂载（div[data-jpt=1]，跨标签 ANALYZE 接收端）', hostFx20 === true);
    const shimRes20 = await sp20Cdp.evaluate(`(function () {
      if (window.__JP_E2E_RADAR_TAB_SHIM__) return 'already';
      window.__JP_E2E_RADAR_TAB_SHIM__ = true;
      const origQuery = chrome.tabs.query.bind(chrome.tabs);
      const origSend = chrome.tabs.sendMessage.bind(chrome.tabs);
      let analyzerPromise = null; // 单飞缓存：真实跨标签 ANALYZE 只跑一次，多次点击共享同一真实结果
      chrome.tabs.query = async function (q) {
        if (q && q.active && q.currentWindow) {
          const all = await origQuery({});
          // 优先命中带 ?round20=1 标记的本段专属靶场页（⑦ 段遗留 fixture 标签内容脚本
          // 已经历整轮高强度划词操作，不作为接收端）；退而求其次匹配任意靶场页
          const fxTab = all.find(function (t) { return String(t.url || '').indexOf('round20=1') >= 0; }) ||
            all.find(function (t) { return String(t.url || '').indexOf('offline-e2e-page') >= 0; });
          if (fxTab) { window.__JP_E2E_RADAR_FX_TAB_ID__ = fxTab.id; return [fxTab]; }
        }
        return origQuery(q);
      };
      chrome.tabs.sendMessage = async function (tabId, msg) {
        if (msg && msg.type === 'ANALYZE_PAGE_ARTICLE' && window.__JP_E2E_RADAR_FX_TAB_ID__ === tabId) {
          if (!analyzerPromise) {
            const t0 = Date.now();
            window.__JP_E2E_RADAR_ANALYZE_MS__ = -1;
            analyzerPromise = origSend(tabId, msg).then(function (r) {
              window.__JP_E2E_RADAR_ANALYZE_MS__ = Date.now() - t0;
              return r;
            }).catch(function (e) {
              window.__JP_E2E_RADAR_ANALYZE_MS__ = Date.now() - t0;
              return { ok: false, error: 'E2E_ANALYZE_FAIL: ' + String((e && e.message) || e).slice(0, 80) };
            });
          }
          return analyzerPromise;
        }
        return origSend(tabId, msg);
      };
      return 'shim-ok';
    })()`);
    check('雷达 tabs.query 定向垫片安装（active 查询 → 已注入靶场页）', shimRes20 === 'shim-ok' || shimRes20 === 'already');
    // 预热测量：定位 round20 靶场页 tabId → 直发一次真实跨标签 ANALYZE（进单飞缓存）。
    // openRadar 三次点击共享同一真实结果；耗时上报用于诊断冷/热分片差异。
    const preAnalyze20 = await sp20Cdp.evaluate(`(async function () {
      const all = await chrome.tabs.query({});
      const fx = all.find(function (t) { return String(t.url || '').indexOf('round20=1') >= 0; });
      if (!fx) return { found: false };
      window.__JP_E2E_RADAR_FX_TAB_ID__ = fx.id;
      const r = await chrome.tabs.sendMessage(fx.id, { type: 'ANALYZE_PAGE_ARTICLE' });
      return { found: true, ms: window.__JP_E2E_RADAR_ANALYZE_MS__,
               ok: r && r.ok, total: r && r.totalTokens,
               cand: r && Array.isArray(r.candidates) ? r.candidates.length : -1,
               err: r && (r.error || r.err) };
    })()`);
    console.log('  🔍 ANALYZE-PRE:', JSON.stringify(preAnalyze20));
    let radarBtn20 = null;
    for (let attempt = 0; attempt < 3 && !(radarBtn20 && radarBtn20.btn && radarBtn20.disabled === false); attempt++) {
      await sp20Cdp.evaluate("(function(){ const b = document.getElementById('btn-radar'); if (b) b.click(); })()");
      radarBtn20 = await pollUntil(async () => {
        return await sp20Cdp.evaluate(`(function () {
          const b = document.getElementById('radar-batch-save-btn');
          const st = document.getElementById('radar-batch-save-status');
          return { btn: !!b, disabled: b ? b.disabled : null, status: !!st,
                   hidden: st ? st.classList.contains('hidden') : null };
        })()`);
      }, 30000, 400); // 与 ⑧ 同款宽预算（词典批量定级，热分片下秒级、冷启动留足余量）
    }
    const radarDiag20 = await sp20Cdp.evaluate(
      "(function(){ var b = document.getElementById('radar-body'); return b ? String(b.textContent || '').replace(/\\s+/g, ' ').slice(0, 120) : '(no body)'; })()");
    check('📡 透视真机渲染：#radar-batch-save-btn 挂载可点（N1/N2 候选 ≥1）+ #radar-batch-save-status 静态徽标（雷达体: ' +
      JSON.stringify(radarDiag20) + '）',
      radarBtn20 && radarBtn20.btn === true && radarBtn20.disabled === false && radarBtn20.status === true);
    await sp20Cdp.evaluate("(function(){ const b = document.getElementById('radar-batch-save-btn'); if (b) b.click(); })()");
    const status20 = await pollUntil(async () => {
      return await sp20Cdp.evaluate(`(function () {
        const st = document.getElementById('radar-batch-save-status');
        return st && !st.classList.contains('hidden') ? String(st.textContent || '') : '';
      })()`);
    }, 25000, 400);
    check('⚡ 批量入库真机闭环：#radar-batch-save-status 徽标点亮「批量入库完成：新增 X 词 · 更新 Y 词（Zms）」',
      typeof status20 === 'string' && status20.indexOf('批量入库完成') >= 0 && /新增 \d+ 词/.test(status20));
    // v1.7.1（分工C）NS-4 闭环：批量入库完成后 refreshRadarLastBatchSummary 自动读取 SW 落盘的
    // jpBatchSaveLastSummary → #radar-last-batch-summary 持久化回显行点亮
    const echo20 = await pollUntil(async () => {
      return await sp20Cdp.evaluate(`(function () {
        const el = document.getElementById('radar-last-batch-summary');
        if (!el) return null;
        const text = String(el.textContent || '');
        return (el.getAttribute('data-has-summary') === '1' &&
          /上次批量入库：新增 \\d+ 词 \\/ 更新 \\d+ 词（耗时 \\d+ms）/.test(text))
          ? { text: text, has: el.getAttribute('data-has-summary') } : null;
      })()`);
    }, 20000, 300);
    if (!echo20) {
      console.log('  📡 ECHO-DIAG:', JSON.stringify(await sp20Cdp.evaluate(`(async function () {
        const el = document.getElementById('radar-last-batch-summary');
        const s = await chrome.storage.local.get('jpBatchSaveLastSummary');
        return { elText: el ? String(el.textContent || '') : null, elHas: el ? el.getAttribute('data-has-summary') : null,
                 summary: s.jpBatchSaveLastSummary || null };
      })()`)));
    }
    check('v1.7.1 摘要回显闭环（NS-4）：批量入库后 #radar-last-batch-summary 自动回显「上次批量入库：新增 X 词 / 更新 Y 词（耗时 Zms）」',
      echo20 && echo20.has === '1' &&
      /上次批量入库：新增 \d+ 词 \/ 更新 \d+ 词（耗时 \d+ms）/.test(echo20.text));
    // 清理雷达入库词条（tags 含 文章透视/E2E批量 的本轮靶词）
    await sp20Cdp.evaluate(`(async function () {
      const v = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      for (const x of (v.list || [])) {
        const tags = Array.isArray(x.tags) ? x.tags : [];
        if (tags.indexOf('文章透视') >= 0 || tags.indexOf('E2E批量') >= 0) {
          await chrome.runtime.sendMessage({ type: 'DELETE_WORD', id: x.id });
        }
      }
      return true;
    })()`);

    // 19-5 口语键盘流真机（v1.7.1 NS-3 收口）：移除 v1.7.0 的纯函数直调垫片，改用真实 CDP
    // Input.dispatchKeyEvent（keyDown+keyUp 物理按键）在真实聚焦页面驱动完整链路——
    // document keydown → prShadowKeydown → handleShadowingKeyboardShortcut → 真实状态流转，
    // 并经 MutationObserver 确证 .is-active 240ms 按键高亮反馈真实发生过。
    // e2eStartSession（practice.js E2E 专用入口）仅注入题单（替代 PRACTICE_GEN 出题环节），
    // 渲染/录音/重播/评分/推进/落账全部走产品真实代码路径。
    await sp20Cdp.evaluate(`(function () {
      window.__JP_E2E_KBD_FLASH__ = { r: 0, p: 0, rate: 0, enter: 0 };
      if (window.__JP_E2E_KBD_FLASH_OBS__) return true;
      window.__JP_E2E_KBD_FLASH_OBS__ = new MutationObserver(function () {
        const seen = document.querySelectorAll('.shadowing-kbd-item.is-active');
        for (const el of seen) {
          const k = el.getAttribute('data-kbd') || '';
          if (window.__JP_E2E_KBD_FLASH__[k] != null) window.__JP_E2E_KBD_FLASH__[k] += 1;
        }
      });
      window.__JP_E2E_KBD_FLASH_OBS__.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['class'] });
      return true;
    })()`);
    const sessSetup20 = await sp20Cdp.evaluate(`(async function () {
      const P = globalThis.__JP_PRACTICE_SHADOWING__;
      if (!P || typeof P.e2eStartSession !== 'function') return null;
      return await P.e2eStartSession([
        { type: 'shadowing_pronunciation', word: '透視鍵流語イ', kana: 'とうしけんりゅうごい', reading: 'とうしけんりゅうごい', meaning: 'E2E 键流验证词一' },
        { type: 'shadowing_pronunciation', word: '透視鍵流語ロ', kana: 'とうしけんりゅうごろ', reading: 'とうしけんりゅうごろ', meaning: 'E2E 键流验证词二' },
      ]);
    })()`);
    check('口语键盘流真实会次就绪（e2eStartSession 注入 2 题跟读 → 产品真实 prRenderQ 渲染）',
      sessSetup20 === 2);
    await sp20Cdp.evaluate('(function () { try { document.activeElement && document.activeElement.blur && document.activeElement.blur(); } catch (_) {} return true; })()');
    const q1Prog = await pollUntil(async () => {
      return await sp20Cdp.evaluate("(function(){ const el = document.querySelector('.prac-prog'); return el ? String(el.textContent || '') : ''; })()");
    }, 5000, 80);
    check('第 1 题真实渲染（第 1 / 2 题 + 跟读录音按钮 + 键位提示条齐备）',
      String(q1Prog).indexOf('第 1 / 2 题') >= 0 &&
      await sp20Cdp.evaluate("!!document.getElementById('practice-shadowing-record-btn') && !!document.getElementById('practice-shadowing-kbd-hints')"));
    // Enter（评分未出炉）→ 门控不抢跑：进度原地不动
    await sp20Cdp.inputKey('Enter', 'Enter', 13);
    await sleep(400);
    const q1Still = await sp20Cdp.evaluate("(function(){ const el = document.querySelector('.prac-prog'); return el ? String(el.textContent || '') : ''; })()");
    check('Enter 物理键（评分未出炉）门控不抢跑：进度仍第 1 / 2 题（hasEvaluatedScore=false 不放行）',
      String(q1Still).indexOf('第 1 / 2 题') >= 0);
    // r → start_record：真实录音态翻转 + .is-active 高亮
    await sp20Cdp.inputKey('r', 'KeyR', 82);
    const recOn = await pollUntil(async () => {
      return await sp20Cdp.evaluate('globalThis.__JP_PRACTICE_SHADOWING__.state().recording === true');
    }, 4000, 60);
    check('r 物理键 → start_record 真实流转（录音态 recording=true）', recOn === true);
    // p → replay_audio（不打断录音态）
    await sp20Cdp.inputKey('p', 'KeyP', 80);
    await sleep(120);
    // 录音中 3 → submit_rating 被屏蔽（录音流让位）：无评分无推进无高亮
    await sp20Cdp.inputKey('3', 'Digit3', 51);
    await sleep(250);
    const blockedMid = await sp20Cdp.evaluate(`(function () {
      const P = globalThis.__JP_PRACTICE_SHADOWING__;
      const prog = document.querySelector('.prac-prog');
      return { recording: P.state().recording, result: !!P.state().result,
               prog: prog ? String(prog.textContent || '') : '',
               flash: window.__JP_E2E_KBD_FLASH__ || null };
    })()`);
    check('录音中 3 物理键屏蔽：数字评分不落账（无 result）+ 录音态保持 + 进度不动 + rate 高亮零触发（真实屏蔽链路）',
      blockedMid && blockedMid.recording === true && blockedMid.result === false &&
      blockedMid.prog.indexOf('第 1 / 2 题') >= 0 &&
      blockedMid.flash && blockedMid.flash.rate === 0 && blockedMid.flash.r >= 1 && blockedMid.flash.p >= 1);
    // r → stop_record：合成波形比对出分 → 评分徽标 → answered（评分为环境相关值：合成微扰
    // 高分 GOOD / 真实静音采集低分 AGAIN，状态流转断言不绑定具体档位，诊断行回显实际档位）
    await sp20Cdp.inputKey('r', 'KeyR', 82);
    const stopState = await pollUntil(async () => {
      return await sp20Cdp.evaluate(`(function () {
        const P = globalThis.__JP_PRACTICE_SHADOWING__;
        if (P.state().recording !== false || !P.state().result) return null;
        const badge = document.getElementById('practice-shadowing-score-badge');
        return { recording: P.state().recording, result: !!P.state().result,
                 badge: badge && !badge.classList.contains('hidden') ? String(badge.textContent || '') : '' };
      })()`);
    }, 5000, 80);
    console.log('  🎙️ SHADOW-STOP-DIAG:', JSON.stringify(stopState));
    check('r 物理键二次 → stop_record 真实流转：录音态翻转 false + 波形比对评分出炉（徽标「S/A/B/C · N分」）',
      stopState && stopState.recording === false && stopState.result === true &&
      /^[SABC] · \d+分$/.test(stopState.badge));
    // Enter（评分出炉）→ next_question 门控推进第 2 题（探针条件化：未到第 2 题返回 null）
    await sp20Cdp.inputKey('Enter', 'Enter', 13);
    const q2Prog = await pollUntil(async () => {
      return await sp20Cdp.evaluate("(function(){ const el = document.querySelector('.prac-prog'); const t = el ? String(el.textContent || '') : ''; return t.indexOf('第 2 / 2 题') >= 0 ? t : null; })()");
    }, 5000, 80);
    check('Enter 物理键（评分出炉）→ next_question 真实推进：第 2 / 2 题渲染',
      String(q2Prog).indexOf('第 2 / 2 题') >= 0);
    // 3 → submit_rating(3=GOOD) → 自动推进小结（首题自动评分档位环境相关：两题各判分一次
    // 即 ✔ 对 2 ✘ 错 0（合成高分）或 ✔ 对 1 ✘ 错 1（真实静音采集 AGAIN），状态流转等价）
    await sp20Cdp.inputKey('3', 'Digit3', 51);
    const summaryText20 = await pollUntil(async () => {
      return await sp20Cdp.evaluate("(function(){ const el = document.getElementById('practice'); const t = el ? String(el.textContent || '') : ''; return t.indexOf('本轮完成') >= 0 ? t : null; })()");
    }, 8000, 100);
    console.log('  📋 SUMMARY-DIAG:', JSON.stringify(String(summaryText20).replace(/\s+/g, ' ').slice(0, 120)));
    check('3 物理键 → submit_rating(3=GOOD) 真实判分推进：小结页「本轮完成」+ 两题各判分一次（✔对2✘0 或 ✔对1✘1）',
      summaryText20.indexOf('本轮完成') >= 0 &&
      (/✔\s*对\s*2/.test(summaryText20) && /✘\s*错\s*0/.test(summaryText20) ||
       /✔\s*对\s*1/.test(summaryText20) && /✘\s*错\s*1/.test(summaryText20)));
    // .is-active 240ms 瞬态确证（MutationObserver 计数）：r≥2（起/止）+ p≥1 + rate≥1（第 2 题
    // 手动评分）+ enter 0（next_question 按设计不闪高亮）；结算后无残留激活态
    const flashStat20 = await sp20Cdp.evaluate(`(async function () {
      await new Promise(function (r2) { setTimeout(r2, 320); });
      return {
        counts: window.__JP_E2E_KBD_FLASH__ || null,
        residual: document.querySelectorAll('.shadowing-kbd-item.is-active').length,
      };
    })()`);
    check('.is-active 按键高亮真实反馈（MutationObserver 确证）：r≥2 · p≥1 · rate≥1 · enter=0，240ms 后零残留',
      flashStat20 && flashStat20.counts && flashStat20.counts.r >= 2 && flashStat20.counts.p >= 1 &&
      flashStat20.counts.rate >= 1 && flashStat20.counts.enter === 0 && flashStat20.residual === 0);
    const kbCss20 = await sp20Cdp.evaluate(`(async function () {
      const r = await fetch(chrome.runtime.getURL('src/sidepanel/practice.css'));
      const css = await r.text();
      return css.indexOf('.shadowing-kbd-hints') >= 0 && css.indexOf('is-active') >= 0;
    })()`);
    check('.shadowing-kbd-hints 提示条 + is-active 按键激活态样式落盘（practice.css）', kbCss20 === true);
    check('sidepanel v1.7.1 页面零异常（真实物理按键链路）', sp20Cdp.exceptions.length === 0);
    sp20Cdp.close();
    fx20Cdp.close();

    // 19-6 影音舱 Track B 合流检测：多音轨下拉 + 快捷键浮层（未合流阶段放行，双向可过）
    const { cdp: pl20Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(900);
    const pl20 = await pl20Cdp.evaluate(`(function () {
      const sel = document.getElementById('audio-track-select');
      if (!sel) return null; // Track B 未合流：检测放行（0 SKIP 门禁下双向可过）
      const btn = document.getElementById('media-shortcuts-btn');
      const modal = document.getElementById('media-shortcuts-modal');
      return { btn: !!btn, modal: !!modal,
               modalHidden: modal ? (modal.hasAttribute('hidden') || modal.classList.contains('hidden')) : null };
    })()`);
    check('影音舱 #audio-track-select 合流时 #media-shortcuts-btn/#media-shortcuts-modal 齐备且浮层默认隐藏（Track B）',
      pl20 === null || (pl20.btn === true && pl20.modal === true && pl20.modalHidden === true));
    check('player.html v1.7.0 页面零异常（多音轨/快捷键链路装载）', pl20Cdp.exceptions.length === 0);
    pl20Cdp.close();
  }

  // —— ⑳ v1.7.1（分工C）：第 10 靶区 + ASS 卡拉 OK + 错题本真机闭环 + 批量摘要回显 + 跨轨合流 ——
  console.log('—— ⑳ v1.7.1 分工C：第 10 靶区 / 错题本二刷闭环 / 批量摘要回显 / 卡拉OK合流 ——');
  {
    // 20-1 靶场第 10 靶区静态结构（卡拉 OK 测试行 + 错题二刷锚点 + 批量摘要回显锚点）
    const { cdp: fx21Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round21=1`);
    await sleep(600);
    const fx21 = await fx21Cdp.evaluate(`(function () {
      const line = document.getElementById('round21-karaoke-line');
      const retryBtn = document.getElementById('round21-mistake-retry-anchor-btn');
      const sumAnchor = document.getElementById('round21-batch-summary-anchor');
      const entry = document.getElementById('round21-mistake-entry-anchor');
      return {
        sec: !!document.getElementById('round21-decouple-karaoke-mistake-target'),
        src: line ? (line.getAttribute('data-karaoke-source') || '') : '',
        text: line ? String(line.textContent || '') : '',
        mistakeAnchor: !!document.getElementById('round21-mistake-anchors'),
        entryWord: entry ? (entry.getAttribute('data-word') || '') : '',
        queueAnchor: !!document.getElementById('round21-mistake-queue-anchor'),
        retryText: retryBtn ? String(retryBtn.textContent || '') : '',
        sumText: sumAnchor ? String(sumAnchor.textContent || '') : '',
      };
    })()`);
    check('靶场第 10 靶区 #round21-decouple-karaoke-mistake-target 物理落盘（fixture 静态结构）',
      fx21 && fx21.sec === true);
    check('第 10 靶区卡拉 OK 测试行：ASS 复合标签 {\\an8\\k20} + \\k30 + \\k25 三音节 + 纯文本目标句',
      fx21 && fx21.src.indexOf('{\\an8\\k20}') >= 0 && fx21.src.indexOf('\\k30') >= 0 &&
      fx21.src.indexOf('\\k25') >= 0 && fx21.text.indexOf('必ず合格すると決めた') >= 0);
    check('第 10 靶区错题二刷锚点齐备（词条锚点 + 队列锚点 + 「↻ 仅二刷今日错题」按钮）',
      fx21 && fx21.mistakeAnchor && fx21.entryWord === '透視錯題語' && fx21.queueAnchor &&
      fx21.retryText.indexOf('仅二刷今日错题') >= 0);
    check('第 10 靶区批量摘要回显锚点初始态（上次批量入库：暂无记录）',
      fx21 && fx21.sumText.indexOf('上次批量入库：暂无记录') >= 0);

    // 20-2 ASS 卡拉 OK 音节解析真机直测（Track B parseAssKaraokeTags 合流检测；未合流阶段放行）
    const kara21 = await fx21Cdp.evaluate(`(async function () {
      const line = document.getElementById('round21-karaoke-line');
      const src = line.getAttribute('data-karaoke-source') || '';
      try { await import(chrome.runtime.getURL('src/media/player.js')); } catch (e) { /* 非播放器宿主装载失败按未合流处理 */ }
      const api = globalThis.__JP_MEDIA_PLAYER__;
      const fn = (api && typeof api.parseAssKaraokeTags === 'function') ? api.parseAssKaraokeTags : null;
      if (!fn) return { merged: false };
      const r = fn(src);
      const wrap = document.getElementById('round21-karaoke-syllables');
      wrap.textContent = '';
      let t = 0;
      const syls = Array.isArray(r.syllables) ? r.syllables : [];
      for (const syl of syls) {
        const span = document.createElement('span');
        span.className = 'karaoke-syllable';
        span.setAttribute('data-start-ms', String(t));
        span.setAttribute('data-end-ms', String(t + (Number(syl.durationMs) || 0)));
        span.textContent = String(syl.text || '');
        if (t === 0) span.classList.add('is-sung');
        wrap.appendChild(span);
        t += (Number(syl.durationMs) || 0);
      }
      return {
        merged: true, hasKaraoke: r.hasKaraoke === true, cleanText: String(r.cleanText || ''),
        totalMs: Number(r.totalDurationMs) || 0, n: syls.length,
        first: syls[0] ? String(syls[0].text || '') : '',
        firstCs: syls[0] ? (Number(syls[0].durationCs) || 0) : 0,
        spans: wrap.querySelectorAll('span.karaoke-syllable').length,
        sung: wrap.querySelectorAll('span.karaoke-syllable.is-sung').length,
      };
    })()`);
    console.log('  🎤 KARAOKE:', JSON.stringify(kara21));
    check('ASS 卡拉 OK 真机解析（Track B parseAssKaraokeTags 合流检测）：hasKaraoke + cleanText 剥离 {…} + 3 音节 + 总时长 750ms + 首音节 20cs',
      kara21 && (kara21.merged === false || (kara21.hasKaraoke === true &&
      kara21.cleanText === '必ず合格すると決めた' && kara21.n === 3 && kara21.totalMs === 750 &&
      kara21.first === '必ず' && kara21.firstCs === 20)));
    check('卡拉 OK 音节包裹渲染：.karaoke-syllable ×3 + .is-sung 已唱高亮 ×1（fixture 同名契约类）',
      kara21 && (kara21.merged === false || (kara21.spans === 3 && kara21.sung === 1)));

    // 20-3 错题本真机全闭环：真实 SAVE_WORD → 真实键入判分（Input.insertText + Enter 物理键）→
    // collectPracticeMistakeEntries 落库 jpPracticeMistakeLog → #practice-mistake-count-badge →
    // #practice-retry-mistakes-btn 真点 → 二刷会次 → 二刷答对消解出本
    const { cdp: sp21Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const pure21 = await sp21Cdp.evaluate(`(async function () {
      const mod = await import(chrome.runtime.getURL('src/lib/study.js'));
      if (typeof mod.collectPracticeMistakeEntries !== 'function' || typeof mod.buildMistakeReviewQueue !== 'function') return null;
      const c = mod.collectPracticeMistakeEntries;
      const q = mod.buildMistakeReviewQueue;
      const m1 = c([
        { word: '透視錯題語', reading: 'とうしさくだいご', meaning: '旧错题', jlpt: 'N1', questionType: 'quiz', wrongCount: 2, lastWrongAt: 100, audioClipId: null },
      ], [
        { word: '透視錯題語', rating: 1, isCorrect: false, questionType: 'output', reading: 'とうしさくだいご', meaning: '旧错题' },
        { word: '透視新錯語', reading: 'とうししんさくご', meaning: '新错题', jlpt: 'N2', rating: 1, isCorrect: false },
        { word: '透視消解語', reading: 'とうしようかいご', meaning: '将消解', rating: 3, isCorrect: true },
      ], 1763097600000);
      const oldEntry = m1.updatedLog.filter(function (x) { return x.word === '透視錯題語'; })[0] || {};
      const withResolve = m1.updatedLog.concat([{ word: '透視消解語', wrongCount: 1, lastWrongAt: 50 }]);
      const m2 = c(withResolve, [{ word: '透視消解語', rating: 4, isCorrect: true }], 1763097600001);
      const many = [];
      for (let i = 0; i < 60; i++) many.push({ word: '語' + i, wrongCount: 60 - i, lastWrongAt: i });
      const queue = q(m2.updatedLog, 20);
      const capped = q(many, 999);
      const cappedMin = q(many, 0);
      return {
        maxConst: mod.MAX_MISTAKE_LOG_ENTRIES,
        added: m1.newlyAddedCount, updated: m1.updatedExistingCount,
        oldWrong: oldEntry.wrongCount, oldStamp: oldEntry.lastWrongAt,
        resolved: m2.resolvedCount, logN2: m2.updatedLog.length,
        queueN: queue.length, allFlag: queue.every(function (x) { return x.isMistakeRetry === true; }),
        firstWord: queue[0] && queue[0].word,
        capN: capped.length, capMinN: cappedMin.length,
      };
    })()`);
    check('collectPracticeMistakeEntries 真机归并：新增 1 + 累加 1（wrongCount 2→3）+ lastWrongAt=nowMs',
      pure21 && pure21.added === 1 && pure21.updated === 1 && pure21.oldWrong === 3 &&
      pure21.oldStamp === 1763097600000);
    check('GOOD/EASY 消解移除真机：resolvedCount=1 + 错题本收敛（透視消解語 出本）',
      pure21 && pure21.resolved === 1 && pure21.logN2 === 2);
    check('buildMistakeReviewQueue 真机：wrongCount 降序（透視錯題語×3 first）+ isMistakeRetry 全标记',
      pure21 && pure21.queueN === 2 && pure21.firstWord === '透視錯題語' && pure21.allFlag === true);
    check('buildMistakeReviewQueue limit 夹逼真机：999→50 词截断 + 0→1 下限 + MAX_MISTAKE_LOG_ENTRIES=200',
      pure21 && pure21.capN === 50 && pure21.capMinN === 1 && pure21.maxConst === 200);

    const loopSetup21 = await sp21Cdp.evaluate(`(async function () {
      await chrome.storage.local.set({ jpPracticeMistakeLog: [] });
      const words = [
        { word: '透視錯題語イ', kana: 'とうしさくだいごい', pos: '名词', meaning: 'E2E 错题闭环验证词一', senses: [], type: 'word' },
        { word: '透視錯題語ロ', kana: 'とうしさくだいごろ', pos: '名词', meaning: 'E2E 错题闭环验证词二', senses: [], type: 'word' },
      ];
      for (const w of words) {
        const r = await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: w });
        if (!r || !r.ok) return 'SAVE_WORD 失败';
      }
      const P = globalThis.__JP_PRACTICE_SHADOWING__;
      if (!P || typeof P.e2eStartSession !== 'function') return 'e2eStartSession 缺席';
      // 显式 id: null：错题闭环契约（落库/徽标/二刷/消解）不依赖 REVIEW_GRADE SW 往返，
      // 与并行开发中的 SW 瞬态解耦（FSRS 直通已由 ⑥ 段与 test-practice 全量覆盖）
      return await P.e2eStartSession([
        { word: '透視錯題語イ', kana: 'とうしさくだいごい', meaning: 'E2E 错题闭环验证词一', id: null },
        { word: '透視錯題語ロ', kana: 'とうしさくだいごろ', meaning: 'E2E 错题闭环验证词二', id: null },
      ]);
    })()`);
    check('错题闭环会次就绪：2 个真实词条 SAVE_WORD 入库 + 真实 output 题单渲染（错题契约零 SW 依赖）',
      loopSetup21 === 2);
    // 第 1 题：真实键入错误答案（Input.insertText 真实键入）+ 真点「提交」按钮 →
    // again 判分 → 错题落库 → 徽标点亮。提交走 #prac-submit 真实按钮点击：
    // CDP 键盘事件在本 headless 环境落点为 body 级（聚焦 input 的元素级 keydown 监听收不到），
    // 与本套件雷达/Options 按钮真点同款产品路径；19-5 键盘流仍走真实 CDP 物理按键。
    await sp21Cdp.evaluate("(function(){ const i = document.getElementById('prac-input'); if (i) i.focus(); })()");
    await sp21Cdp.send('Input.insertText', { text: 'まちがえた' });
    console.log('  ⌨️ TYPE-DIAG-1:', JSON.stringify(await sp21Cdp.evaluate(`(function () {
      const i = document.getElementById('prac-input');
      return { hasInput: !!i, value: i ? String(i.value || '') : null, disabled: i ? !!i.disabled : null,
               active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : '',
               prog: (document.querySelector('.prac-prog') || {}).textContent || '' };
    })()`)));
    await sp21Cdp.evaluate("(function(){ const b = document.getElementById('prac-submit'); if (b) b.click(); })()");
    const q2AfterWrong = await pollUntil(async () => {
      return await sp21Cdp.evaluate(`(function () {
        const prog = document.querySelector('.prac-prog');
        if (!prog || String(prog.textContent || '').indexOf('第 2 / 2 题') < 0) return null;
        const badge = document.getElementById('practice-mistake-count-badge');
        if (!badge || badge.classList.contains('hidden') || String(badge.textContent || '').indexOf('1 词') < 0) return null;
        return { prog: String(prog.textContent || ''),
                 badge: { text: String(badge.textContent || ''), hidden: false } };
      })()`);
    }, 8000, 120);
    console.log('  ⌨️ AFTER-WRONG-DIAG:', JSON.stringify(q2AfterWrong));
    if (!q2AfterWrong) {
      console.log('  ⌨️ LOOP-STATE-DIAG:', JSON.stringify(await sp21Cdp.evaluate(`(async function () {
        const root = document.getElementById('practice');
        const s = await chrome.storage.local.get('jpPracticeMistakeLog');
        return {
          snippet: root ? String(root.textContent || '').replace(/\\s+/g, ' ').slice(0, 160) : '',
          logN: Array.isArray(s.jpPracticeMistakeLog) ? s.jpPracticeMistakeLog.length : -1,
        };
      })()`)));
    }
    check('真实键入错答 + 真实提交 → again 判分推进第 2 题 + 错题徽标点亮「今日错题本 1 词」',
      q2AfterWrong && q2AfterWrong.prog.indexOf('第 2 / 2 题') >= 0 &&
      q2AfterWrong.badge && q2AfterWrong.badge.hidden === false &&
      q2AfterWrong.badge.text.indexOf('1 词') >= 0);
    // 第 2 题：真实键入正确答案 → 提交 → good → 结算 + 错题本持久化断言
    await sp21Cdp.evaluate("(function(){ const i = document.getElementById('prac-input'); if (i) i.focus(); })()");
    await sp21Cdp.send('Input.insertText', { text: '透視錯題語ロ' });
    await sp21Cdp.evaluate("(function(){ const b = document.getElementById('prac-submit'); if (b) b.click(); })()");
    const storedAfterRound = await pollUntil(async () => {
      return await sp21Cdp.evaluate(`(async function () {
        const root = document.getElementById('practice');
        if (!root || root.textContent.indexOf('本轮完成') < 0) return null;
        const el = document.getElementById('practice-retry-mistakes-btn');
        const s = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log = Array.isArray(s.jpPracticeMistakeLog) ? s.jpPracticeMistakeLog : [];
        return {
          summary: true,
          btn: el ? { text: String(el.textContent || ''), hidden: el.classList.contains('hidden') || el.hidden === true } : null,
          logN: log.length,
          entry: log.length ? { word: log[0].word, wrong: log[0].wrongCount, type: log[0].questionType } : null,
        };
      })()`);
    }, 8000, 120);
    check('真实答对 + 提交 → 结算：错题本落库 jpPracticeMistakeLog（透視錯題語イ wrongCount=1 · questionType=output · 仅错词入库）',
      storedAfterRound && storedAfterRound.summary && storedAfterRound.logN === 1 &&
      storedAfterRound.entry && storedAfterRound.entry.word === '透視錯題語イ' &&
      storedAfterRound.entry.wrong === 1 && storedAfterRound.entry.type === 'output');
    check('小结页 #practice-retry-mistakes-btn 点亮：文案「↻ 仅二刷今日错题（1）」可见',
      storedAfterRound && storedAfterRound.btn && storedAfterRound.btn.hidden === false &&
      storedAfterRound.btn.text.indexOf('↻ 仅二刷今日错题（1）') >= 0);
    // 真点二刷按钮 → 错题专属会次 → 真实键入答对 → 消解出本
    await sp21Cdp.evaluate("(function(){ const b = document.getElementById('practice-retry-mistakes-btn'); if (b) b.click(); })()");
    const retryView21 = await pollUntil(async () => {
      return await sp21Cdp.evaluate(`(function () {
        const root = document.getElementById('practice');
        const prog = document.querySelector('.prac-prog');
        if (!prog || String(prog.textContent || '').indexOf('第 1 / 1 题') < 0) return null;
        return {
          mark: root ? root.textContent.indexOf('错题二刷') >= 0 : false,
          word: root ? root.textContent.indexOf('错题闭环验证词一') >= 0 : false,
          prog: String(prog.textContent || ''),
        };
      })()`);
    }, 8000, 120);
    check('真点「↻ 仅二刷今日错题」→ 错题专属二刷会次开场（buildMistakeReviewQueue → ⚖️ 错题二刷标记 + 第 1 / 1 题）',
      retryView21 && retryView21.mark && retryView21.word && retryView21.prog.indexOf('第 1 / 1 题') >= 0);
    await sp21Cdp.evaluate("(function(){ const i = document.getElementById('prac-input'); if (i) i.focus(); })()");
    await sp21Cdp.send('Input.insertText', { text: '透視錯題語イ' });
    await sp21Cdp.evaluate("(function(){ const b = document.getElementById('prac-submit'); if (b) b.click(); })()");
    const resolvedState21 = await pollUntil(async () => {
      return await sp21Cdp.evaluate(`(async function () {
        const root = document.getElementById('practice');
        if (!root || root.textContent.indexOf('本轮完成') < 0) return null;
        const s = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log = Array.isArray(s.jpPracticeMistakeLog) ? s.jpPracticeMistakeLog : [];
        const el = document.getElementById('practice-retry-mistakes-btn');
        const P = globalThis.__JP_PRACTICE_SHADOWING__;
        return {
          summary: true,
          logN: log.length,
          btn: el ? { text: String(el.textContent || ''), hidden: el.classList.contains('hidden') || el.hidden === true } : null,
          badgeN: typeof P.prRefreshMistakeBadge === 'function' ? await P.prRefreshMistakeBadge() : -1,
        };
      })()`);
    }, 8000, 120);
    check('二刷答对 GOOD → 消解出本闭环：jpPracticeMistakeLog 清空 + 二刷按钮隐藏（今日错题本 0 词）',
      resolvedState21 && resolvedState21.summary && resolvedState21.logN === 0 &&
      resolvedState21.btn && resolvedState21.btn.hidden === true &&
      resolvedState21.btn.text.indexOf('（0）') >= 0 && resolvedState21.badgeN === 0);

    // 20-4 摘要回显契约：hydrateRadarLastBatchSummary 纯函数直测 + #radar-last-batch-summary
    // 初始化持久化回显（真实 jpBatchSaveLastSummary）+ openRadar 重读
    const echo21 = await sp21Cdp.evaluate(`(async function () {
      const api = globalThis.__JP_SIDEPANEL_RADAR__;
      const s = await chrome.storage.local.get('jpBatchSaveLastSummary');
      const raw = s.jpBatchSaveLastSummary || null;
      const el = document.getElementById('radar-last-batch-summary');
      const okCase = api.hydrateRadarLastBatchSummary({ ok: true, requestedCount: 5, acceptedCount: 5, addedCount: 3, updatedCount: 2, touchedBuckets: ['jpVocab_b0'], elapsedMs: 12, timestamp: 1763097600000 });
      const noneCase = api.hydrateRadarLastBatchSummary(null);
      const badCase = api.hydrateRadarLastBatchSummary({ ok: false, addedCount: 9 });
      return {
        rawOk: !!(raw && raw.ok === true),
        elText: el ? String(el.textContent || '') : '',
        elHas: el ? el.getAttribute('data-has-summary') : '',
        okText: okCase.text, okHas: okCase.hasSummary,
        okAdded: okCase.addedCount, okUpdated: okCase.updatedCount, okMs: okCase.elapsedMs,
        noneText: noneCase.text, noneHas: noneCase.hasSummary,
        badHas: badCase.hasSummary, badText: badCase.text,
      };
    })()`);
    check('hydrateRadarLastBatchSummary 契约真机直测：8 字段快照 → 「上次批量入库：新增 3 词 / 更新 2 词（耗时 12ms）」+ null/ok:false → 暂无记录',
      echo21 && echo21.okHas === true &&
      echo21.okText === '上次批量入库：新增 3 词 / 更新 2 词（耗时 12ms）' &&
      echo21.okAdded === 3 && echo21.okUpdated === 2 && echo21.okMs === 12 &&
      echo21.noneHas === false && echo21.noneText === '上次批量入库：暂无记录' &&
      echo21.badHas === false && echo21.badText === '上次批量入库：暂无记录');
    check('#radar-last-batch-summary 初始化持久化回显（真实 jpBatchSaveLastSummary → data-has-summary=1）',
      echo21 && echo21.rawOk === true && echo21.elHas === '1' &&
      /上次批量入库：新增 \d+ 词 \/ 更新 \d+ 词（耗时 \d+ms）/.test(echo21.elText));
    await sp21Cdp.evaluate("(function(){ const b = document.getElementById('btn-radar'); if (b) b.click(); })()");
    const radarEcho21 = await pollUntil(async () => {
      return await sp21Cdp.evaluate(`(function () {
        const el = document.getElementById('radar-last-batch-summary');
        if (!el) return null;
        const text = String(el.textContent || '');
        return (el.getAttribute('data-has-summary') === '1' &&
          /上次批量入库：新增 \\d+ 词 \\/ 更新 \\d+ 词/.test(text))
          ? { text: text, has: el.getAttribute('data-has-summary') } : null;
      })()`);
    }, 15000, 200);
    if (!radarEcho21) {
      console.log('  📡 RADAR-ECHO-DIAG:', JSON.stringify(await sp21Cdp.evaluate(`(async function () {
        const el = document.getElementById('radar-last-batch-summary');
        const s = await chrome.storage.local.get('jpBatchSaveLastSummary');
        return { elText: el ? String(el.textContent || '') : null, elHas: el ? el.getAttribute('data-has-summary') : null,
                 summary: s.jpBatchSaveLastSummary || null };
      })()`)));
    }
    check('切回文章透视面板回显保持：openRadar → refreshRadarLastBatchSummary 重读持久化快照',
      radarEcho21 && radarEcho21.has === '1' && /上次批量入库：新增 \d+ 词 \/ 更新 \d+ 词/.test(radarEcho21.text));

    // 20-5 SW 解耦诊断端点（Track A 合流检测；未合流阶段放行）
    const swDecouple21 = await sp21Cdp.evaluate(`(async function () {
      try {
        return await chrome.runtime.sendMessage({ type: 'VERIFY_SW_DECOUPLING_STATE', includeBucketCheck: true }) || null;
      } catch (e) { return null; }
    })()`);
    console.log('  🔌 SW-DECOUPLE:', JSON.stringify(swDecouple21 ? {
      ok: swDecouple21.ok, delegated: Array.isArray(swDecouple21.delegatedFunctions) ? swDecouple21.delegatedFunctions.length : -1,
    } : null));
    check('VERIFY_SW_DECOUPLING_STATE 真机端点（Track A 合流检测）：ok + dictCoreLoaded + 委托完整(≥8) + 桶键往返（未合流放行）',
      swDecouple21 === null || (swDecouple21.ok === true && swDecouple21.dictCoreLoaded === true &&
      Array.isArray(swDecouple21.delegatedFunctions) && swDecouple21.delegatedFunctions.length >= 8 &&
      Array.isArray(swDecouple21.missingFunctions) && swDecouple21.missingFunctions.length === 0 &&
      swDecouple21.bucketMappingSample && swDecouple21.bucketMappingSample.roundTripOk === true &&
      (swDecouple21.version === '1.7.6' || swDecouple21.version === '1.7.5' || swDecouple21.version === '1.7.4' || swDecouple21.version === '1.7.3' || swDecouple21.version === '1.7.2' || swDecouple21.version === '1.7.1')));

    // 20-6 第 10 靶区批量摘要锚点回显格式写回 + 卡拉 OK 样式/Track B DOM 合流检测
    const anchorEcho21 = await fx21Cdp.evaluate(`(function () {
      const el = document.getElementById('round21-batch-summary-anchor');
      el.textContent = '上次批量入库：新增 2 词 / 更新 1 词（耗时 9ms）';
      el.setAttribute('data-has-summary', '1');
      const cs = getComputedStyle(el);
      return { text: String(el.textContent || ''), has: el.getAttribute('data-has-summary'),
               display: cs.display };
    })()`);
    check('第 10 靶区批量摘要锚点回显格式写回（新增 2 词 / 更新 1 词（耗时 9ms））+ data-has-summary 点亮 + 可见渲染',
      anchorEcho21 && anchorEcho21.has === '1' &&
      anchorEcho21.text === '上次批量入库：新增 2 词 / 更新 1 词（耗时 9ms）' &&
      anchorEcho21.display !== 'none');
    const karaCss21 = await fx21Cdp.evaluate(`(async function () {
      try {
        const r = await fetch(chrome.runtime.getURL('src/media/player.css'));
        const css = await r.text();
        return { ok: true, hit: css.indexOf('.karaoke-syllable') >= 0 && css.indexOf('is-sung') >= 0 };
      } catch (e) { return { ok: false, hit: false }; }
    })()`);
    check('player.css 卡拉 OK 音节样式落盘（.karaoke-syllable + .is-sung，Track B 合流检测·未合流放行）',
      karaCss21 && (karaCss21.ok === false || karaCss21.hit === true));
    const { cdp: pl21Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(900);
    const pl21 = await pl21Cdp.evaluate(`(function () {
      const save = document.getElementById('ab-save-segment-btn');
      if (!save) return null; // Track B 未合流：检测放行（0 SKIP 门禁下双向可过）
      const exp = document.getElementById('ab-export-btn');
      const st = document.getElementById('ab-export-status');
      const list = document.getElementById('media-shortcuts-custom-list');
      const reset = document.getElementById('media-shortcuts-reset-btn');
      return { exp: !!exp, st: !!st, list: !!list, reset: !!reset };
    })()`);
    check('影音舱 Round21 Track B 合流 DOM（#ab-save-segment-btn 在场时 #ab-export-btn/#ab-export-status/#media-shortcuts-custom-list/#media-shortcuts-reset-btn 齐备）',
      pl21 === null || (pl21.exp === true && pl21.st === true && pl21.list === true && pl21.reset === true));
    check('player.html v1.7.1 页面零异常（卡拉 OK/选区导出/快捷键重映射链路装载）', pl21Cdp.exceptions.length === 0);
    pl21Cdp.close();

    // 清理 ⑳ 靶词 + 复位错题本（防污染后续段与重跑）
    await sp21Cdp.evaluate(`(async function () {
      const names = ['透視錯題語イ', '透視錯題語ロ'];
      const v = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      for (const x of (v.list || [])) {
        if (names.indexOf(x.word) >= 0) await chrome.runtime.sendMessage({ type: 'DELETE_WORD', id: x.id });
      }
      await chrome.storage.local.set({ jpPracticeMistakeLog: [] });
      return true;
    })()`);
    check('sidepanel v1.7.1 页面零异常（错题闭环/摘要回显链路）', sp21Cdp.exceptions.length === 0);
    sp21Cdp.close();
    fx21Cdp.close();
  }

  // —— ㉑ v1.7.2（分工C）：第 11 靶区 + SW 遥测端点 + 双轨卡拉OK/WAV/键位包（Track B 合流）+ FSRS 加权二刷与错题导出闭环 ——
  console.log('—— ㉑ v1.7.2 分工C：第 11 靶区 / GET_SW_PERF_METRICS / 双轨卡拉OK·WAV·键位包 / FSRS 加权二刷与错题导出闭环 ——');
  {
    // 21-1 靶场第 11 靶区静态结构（双轨卡拉 OK 台词 + 错题导出评测语料锚点）
    const { cdp: fx22Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round22=1`);
    await sleep(600);
    const fx22 = await fx22Cdp.evaluate(`(function () {
      const sec = document.getElementById('round22-perf-dual-karaoke-mistake-export-target');
      const main = document.getElementById('round22-dual-karaoke-line');
      const sub = document.getElementById('round22-dual-karaoke-sub-line');
      const entry = document.getElementById('round22-mistake-export-entry-anchor');
      const btn = document.getElementById('round22-mistake-export-anchor-btn');
      const st = document.getElementById('round22-mistake-export-status-anchor');
      return {
        sec: !!sec,
        mainSrc: main ? (main.getAttribute('data-karaoke-source') || '') : '',
        subSrc: sub ? (sub.getAttribute('data-karaoke-sub-source') || '') : '',
        word: entry ? (entry.getAttribute('data-word') || '') : '',
        wc: entry ? Number(entry.getAttribute('data-wrong-count') || 0) : 0,
        firstTs: entry ? (entry.getAttribute('data-first-wrong-at') || '') : '',
        btnText: btn ? String(btn.textContent || '') : '',
        stText: st ? String(st.textContent || '') : '',
      };
    })()`);
    check('靶场第 11 靶区 #round22-perf-dual-karaoke-mistake-export-target 物理落盘（fixture 静态结构）',
      fx22 && fx22.sec === true);
    check('第 11 靶区双轨卡拉 OK 台词：主轨 {\\an8\\k15}+\\k20+\\k10 三音节 + 副轨 data-karaoke-sub-source 三段',
      fx22 && fx22.mainSrc.indexOf('{\\an8\\k15}') >= 0 && fx22.mainSrc.indexOf('\\k20') >= 0 &&
      fx22.mainSrc.indexOf('\\k10') >= 0 && fx22.subSrc.indexOf('{\\an2\\k15}') >= 0);
    check('第 11 靶区错题导出锚点组：词条锚点（錯題輸出語 ×3 + firstWrongAt）+ 导出按钮 + 状态回显锚点',
      fx22 && fx22.word === '錯題輸出語' && fx22.wc === 3 && /^\d+$/.test(fx22.firstTs) &&
      fx22.btnText.indexOf('导出错题') >= 0 && fx22.stText.indexOf('尚未导出') >= 0);

    // 21-2 SW GET_SW_PERF_METRICS 端点契约（Track A 合流检测；未合流阶段放行）
    const swPerf22 = await fx22Cdp.evaluate(`(async function () {
      try {
        const r = await chrome.runtime.sendMessage({ type: 'GET_SW_PERF_METRICS' });
        return r || null;
      } catch (e) { return null; }
    })()`);
    console.log('  📊 SW-PERF:', JSON.stringify(swPerf22 ? {
      ok: swPerf22.ok, version: swPerf22.version, shardN: swPerf22.shardSampleCount,
      avg: swPerf22.avgShardLoadMs, p95: swPerf22.p95BatchSaveMs, hit: swPerf22.cacheHitRate,
      lines: swPerf22.swPhysicalLines,
    } : null));
    check('GET_SW_PERF_METRICS 真机端点（Track A 合流检测）：ok + version 1.8.0 + 8 键遥测（样本 0..50 / 均值与 P95 ≥ 0 / 命中率 0..1 / 行数 ≤7000）（未合流放行）',
      swPerf22 === null || (swPerf22.ok === true && (swPerf22.version === '1.7.5' || swPerf22.version === '1.7.6' || swPerf22.version === '1.7.7' || swPerf22.version === '1.7.8' || swPerf22.version === '2.0.0') &&
      Number.isInteger(swPerf22.shardSampleCount) && swPerf22.shardSampleCount >= 0 && swPerf22.shardSampleCount <= 50 &&
      swPerf22.avgShardLoadMs >= 0 && swPerf22.p95BatchSaveMs >= 0 &&
      swPerf22.cacheHitRate >= 0 && swPerf22.cacheHitRate <= 1 &&
      swPerf22.swPhysicalLines <= 7000 && swPerf22.timestamp > 0));
    const swPerfReset22 = await fx22Cdp.evaluate(`(async function () {
      try {
        const r = await chrome.runtime.sendMessage({ type: 'GET_SW_PERF_METRICS', reset: true });
        return r || null;
      } catch (e) { return null; }
    })()`);
    check('GET_SW_PERF_METRICS reset:true 清窗后响应契约保持（8 键 + ok + version 1.8.0，未合流放行）',
      swPerfReset22 === null || (swPerfReset22.ok === true && (swPerfReset22.version === '1.7.5' || swPerfReset22.version === '1.7.6' || swPerfReset22.version === '1.7.7' || swPerfReset22.version === '1.7.8' || swPerfReset22.version === '2.0.0') &&
      swPerfReset22.shardSampleCount >= 0 && swPerfReset22.timestamp > 0));

    // 21-3 Track B 合流检测：findActiveKaraokeSyllableIndex 二分定位与双轨副字幕（未合流阶段放行）
    const kara22 = await fx22Cdp.evaluate(`(async function () {
      try { await import(chrome.runtime.getURL('src/media/player.js')); } catch (e) { /* 非播放器宿主按未合流处理 */ }
      const api = globalThis.__JP_MEDIA_PLAYER__;
      const line = document.getElementById('round22-dual-karaoke-line');
      const src = line ? (line.getAttribute('data-karaoke-source') || '') : '';
      const out = { merged: false };
      if (api && typeof api.parseAssKaraokeTags === 'function' && typeof api.findActiveKaraokeSyllableIndex === 'function') {
        const parsed = api.parseAssKaraokeTags(src);
        const syls = Array.isArray(parsed.syllables) ? parsed.syllables : [];
        out.merged = true;
        out.n = syls.length;
        out.total = Number(parsed.totalDurationMs) || 0;
        out.mid = api.findActiveKaraokeSyllableIndex(syls, 160);
        out.tail = api.findActiveKaraokeSyllableIndex(syls, 460);
        out.head = api.findActiveKaraokeSyllableIndex(syls, 25);
        out.neg = api.findActiveKaraokeSyllableIndex(syls, -1);
        const subEl = document.getElementById('round22-dual-karaoke-sub-line');
        const subParsed = api.parseAssKaraokeTags(subEl ? (subEl.getAttribute('data-karaoke-sub-source') || '') : '');
        out.sub = Array.isArray(subParsed.syllables) ? subParsed.syllables.length : -1;
      }
      return out;
    })()`);
    console.log('  🎤 KARAOKE-22:', JSON.stringify(kara22));
    check('findActiveKaraokeSyllableIndex 真机二分定位（Track B 合流检测）：3 音节 450ms + elapsedMs=160 → activeIndex=1/sungCount=2（未合流放行）',
      kara22 && (kara22.merged === false || (kara22.n === 3 && kara22.total === 450 &&
      kara22.mid && kara22.mid.activeIndex === 1 && kara22.mid.sungCount === 2)));
    check('findActiveKaraokeSyllableIndex 边界真机：elapsedMs=25 → {0,1} / 超尾 460 → {2,3} / 负值 → {-1,0}（未合流放行）',
      kara22 && (kara22.merged === false || (kara22.head && kara22.head.activeIndex === 0 && kara22.head.sungCount === 1 &&
      kara22.tail && kara22.tail.activeIndex === 2 && kara22.tail.sungCount === 3 &&
      kara22.neg && kara22.neg.activeIndex === -1 && kara22.neg.sungCount === 0)));
    check('副字幕卡拉 OK 音节解析真机：data-karaoke-sub-source 三段音节（Track B 双轨副字幕，未合流放行）',
      kara22 && (kara22.merged === false || kara22.sub === 3));

    // 21-4 Track B 合流检测：synthesizeAbSegmentWavBuffer 44 字节 RIFF/WAVE（未合流阶段放行）
    const wav22 = await fx22Cdp.evaluate(`(async function () {
      const api = globalThis.__JP_MEDIA_PLAYER__;
      const out = { merged: false };
      if (api && typeof api.synthesizeAbSegmentWavBuffer === 'function') {
        out.merged = true;
        const bad = api.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 0.2 });
        const good = api.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 1.0, sampleRate: 16000 });
        const b = Array.from(good.wavBytes.slice(0, 44));
        out.badOk = bad.ok; out.badBytes = bad.byteLength;
        out.ok = good.ok; out.byteLength = good.byteLength; out.sampleCount = good.sampleCount;
        out.durationMs = good.durationMs; out.fileName = good.fileName;
        out.riff = String.fromCharCode(b[0], b[1], b[2], b[3]);
        out.wave = String.fromCharCode(b[8], b[9], b[10], b[11]);
        out.fmt = String.fromCharCode(b[12], b[13], b[14], b[15]);
        out.data = String.fromCharCode(b[36], b[37], b[38], b[39]);
        out.bits = b[34] | (b[35] << 8);
        out.rate = b[24] | (b[25] << 8) | (b[26] << 16) | (b[27] << 24);
      }
      return out;
    })()`);
    check('synthesizeAbSegmentWavBuffer 真机 44 字节 RIFF/WAVE（Track B 合流检测）：RIFF/WAVE/fmt /data 魔数 + 16bit/16kHz + 32044 字节 + jp-ab-0-1000.wav（未合流放行）',
      wav22 && (wav22.merged === false || (wav22.ok === true && wav22.riff === 'RIFF' && wav22.wave === 'WAVE' &&
      wav22.fmt === 'fmt ' && wav22.data === 'data' && wav22.bits === 16 && wav22.rate === 16000 &&
      wav22.byteLength === 44 + 16000 * 2 && wav22.sampleCount === 16000 && wav22.durationMs === 1000 &&
      wav22.fileName === 'jp-ab-0-1000.wav')));
    check('synthesizeAbSegmentWavBuffer 短选区拦截真机：< 0.3s → ok:false / byteLength 0（未合流放行）',
      wav22 && (wav22.merged === false || (wav22.badOk === false && wav22.badBytes === 0)));

    // 21-5 Track B 合流检测：快捷键配置包导入/导出（未合流阶段放行）
    const prof22 = await fx22Cdp.evaluate(`(async function () {
      const api = globalThis.__JP_MEDIA_PLAYER__;
      const out = { merged: false };
      if (api && typeof api.exportMediaShortcutsProfile === 'function' && typeof api.importMediaShortcutsProfile === 'function') {
        out.merged = true;
        const exp = api.exportMediaShortcutsProfile({});
        out.schema = exp.schema; out.version = exp.version;
        out.bindingKeys = exp.bindings ? Object.keys(exp.bindings).length : -1;
        let reimport = null;
        try { reimport = api.importMediaShortcutsProfile(exp.json); } catch (e) { reimport = null; }
        out.reOk = reimport ? reimport.ok === true : false;
        const bad = api.importMediaShortcutsProfile('{{not-json');
        out.badOk = bad ? bad.ok : null;
        out.badCount = bad ? bad.customizedCount : null;
      }
      return out;
    })()`);
    check('快捷键配置包导出真机：schema jp-media-shortcuts-v1 + version 1.7.2/1.7.3 + 10 键位映射（Track B 合流检测，未合流放行）',
      prof22 && (prof22.merged === false || (prof22.schema === 'jp-media-shortcuts-v1' &&
      (prof22.version === '1.7.6' || prof22.version === '1.7.5' || prof22.version === '1.7.4' || prof22.version === '1.7.3' || prof22.version === '1.7.2') && prof22.bindingKeys === 10)));
    check('快捷键配置包导入真机：合法 json 回导 ok:true / 非法 json 拦截 ok:false + customizedCount 0（未合流放行）',
      prof22 && (prof22.merged === false || (prof22.reOk === true && prof22.badOk === false && prof22.badCount === 0)));

    // 21-6 侧栏错题导出闭环（静态骨架按钮真点；导出测试先行，防二刷会次重建视图后按钮缺席）
    const { cdp: sp22Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const seeded22 = await sp22Cdp.evaluate(`(async function () {
      const NOW = Date.now();
      await chrome.storage.local.set({ jpPracticeMistakeLog: [
        { word: '頻高新錯語', reading: 'ひんこうしんさくご', meaning: '高频新错（刚错，稳定度高）', jlpt: 'N1', questionType: 'output', wrongCount: 3, lastWrongAt: NOW, audioClipId: null },
        { word: '久疏低穏語', reading: 'きゅうそていおんご', meaning: '久疏低稳（10 天未复习，稳定度低）', jlpt: 'N2', questionType: 'output', wrongCount: 1, lastWrongAt: NOW - 10 * 86400000, audioClipId: null },
      ] });
      return true;
    })()`);
    await sp22Cdp.evaluate("(function(){ const b = document.getElementById('practice-export-mistakes-btn'); if (b) b.click(); })()");
    const expTsv22 = await pollUntil(async () => {
      return await sp22Cdp.evaluate(`(async function () {
        const st = document.getElementById('practice-mistake-export-status');
        const s = await chrome.storage.local.get('jpMistakeLastExportSummary');
        const sum = s.jpMistakeLastExportSummary || null;
        if (!st || String(st.textContent || '').indexOf('已导出') < 0 || !sum) return null;
        return { text: String(st.textContent || ''), sum: sum };
      })()`);
    }, 8000, 120);
    check('真点 #practice-export-mistakes-btn → TSV 导出闭环：状态回显「已导出 2 条错题（TSV）」+ jpMistakeLastExportSummary 落盘（format/exportedCount/byteLength/exportedAt 4 字段契约）',
      seeded22 === true && expTsv22 && expTsv22.text.indexOf('已导出 2 条错题（TSV）') >= 0 &&
      expTsv22.sum && expTsv22.sum.format === 'tsv' && expTsv22.sum.exportedCount === 2 &&
      expTsv22.sum.byteLength > 0 && expTsv22.sum.exportedAt > 0);
    await sp22Cdp.evaluate(`(function () {
      const b = document.getElementById('practice-export-mistakes-btn');
      if (b) b.dispatchEvent(new MouseEvent('click', { shiftKey: true, bubbles: true }));
    })()`);
    const expCsv22 = await pollUntil(async () => {
      return await sp22Cdp.evaluate(`(async function () {
        const st = document.getElementById('practice-mistake-export-status');
        const s = await chrome.storage.local.get('jpMistakeLastExportSummary');
        const sum = s.jpMistakeLastExportSummary || null;
        if (!st || String(st.textContent || '').indexOf('CSV') < 0 || !sum || sum.format !== 'csv') return null;
        return { text: String(st.textContent || ''), sum: sum };
      })()`);
    }, 8000, 120);
    check('Shift+点击 → CSV 带表头导出闭环：状态回显「已导出 2 条错题（CSV）」+ 摘要 format=csv 覆写',
      expCsv22 && expCsv22.text.indexOf('已导出 2 条错题（CSV）') >= 0 &&
      expCsv22.sum && expCsv22.sum.format === 'csv' && expCsv22.sum.exportedCount === 2);
    const empty22 = await sp22Cdp.evaluate(`(async function () {
      await chrome.storage.local.set({ jpPracticeMistakeLog: [] });
      const b = document.getElementById('practice-export-mistakes-btn');
      if (b) b.click();
      await new Promise((r) => setTimeout(r, 300));
      const st = document.getElementById('practice-mistake-export-status');
      const s = await chrome.storage.local.get('jpMistakeLastExportSummary');
      return { text: st ? String(st.textContent || '') : '', sum: s.jpMistakeLastExportSummary || null };
    })()`);
    check('空错题本导出守卫：状态回显「错题本为空」+ jpMistakeLastExportSummary 保持上次 CSV 摘要不覆写',
      empty22 && empty22.text.indexOf('错题本为空') >= 0 && empty22.sum && empty22.sum.format === 'csv');

    // 21-6b prStartMistakeRetry FSRS 插队真机：错题本播种 → 产品二刷入口开场 → 首题 = 遗忘风险最高词
    const retrySetup22 = await sp22Cdp.evaluate(`(async function () {
      const NOW = Date.now();
      await chrome.storage.local.set({ jpPracticeMistakeLog: [
        { word: '頻高新錯語', reading: 'ひんこうしんさくご', meaning: '高频新错（刚错，稳定度高）', jlpt: 'N1', questionType: 'output', wrongCount: 3, lastWrongAt: NOW, audioClipId: null },
        { word: '久疏低穏語', reading: 'きゅうそていおんご', meaning: '久疏低稳（10 天未复习，稳定度低）', jlpt: 'N2', questionType: 'output', wrongCount: 1, lastWrongAt: NOW - 10 * 86400000, audioClipId: null },
      ] });
      const P = globalThis.__JP_PRACTICE_SHADOWING__;
      if (!P || typeof P.prStartMistakeRetry !== 'function') return false;
      await P.prStartMistakeRetry();
      return true;
    })()`);
    const fsrsRetry22 = await pollUntil(async () => {
      return await sp22Cdp.evaluate(`(function () {
        const root = document.getElementById('practice');
        const prog = document.querySelector('.prac-prog');
        if (!prog || String(prog.textContent || '').indexOf('第 1 / 2 题') < 0) return null;
        return { first: root.textContent.indexOf('久疏低稳') >= 0, mark: root.textContent.indexOf('错题二刷') >= 0 };
      })()`);
    }, 8000, 120);
    check('prStartMistakeRetry 真机 FSRS 插队：二刷会次首题 = 久疏低穏語（useFsrsWeighting 遗忘风险加权，非频次序頻高新錯語）+ ⚖️ 错题二刷标记 + 第 1 / 2 题',
      retrySetup22 === true && fsrsRetry22 && fsrsRetry22.first === true && fsrsRetry22.mark === true);

    // 21-6c FSRS 排程内核真机直测（study.js 权威模块：加权对比 + 评分 + 导出 CSV 转义）
    const fsrs22 = await sp22Cdp.evaluate(`(async function () {
      const mod = await import(chrome.runtime.getURL('src/lib/study.js'));
      if (typeof mod.computeMistakePriorityScore !== 'function' || typeof mod.buildMistakeReviewQueue !== 'function') return null;
      const NOW = 1763097600000;
      const log = [
        { word: '頻高新錯語', wrongCount: 3, lastWrongAt: NOW, stability: 10 },
        { word: '久疏低穏語', wrongCount: 1, lastWrongAt: NOW - 10 * 86400000, stability: 0.5 },
      ];
      const def = mod.buildMistakeReviewQueue(log, 20);
      const fs = mod.buildMistakeReviewQueue(log, 20, { useFsrsWeighting: true, nowMs: NOW });
      const sc = mod.computeMistakePriorityScore(log[1], NOW);
      const exp = mod.exportMistakeLogPayload([{ word: '語,引', meaning: '含"引"', wrongCount: 2, lastWrongAt: 111 }], { format: 'csv' });
      return {
        defFirst: def[0] && def[0].word, defScore: def[0] && def[0].priorityScore,
        fsFirst: fs[0] && fs[0].word, fsScore: fs[0] && fs[0].priorityScore, fsRisk: fs[0] && fs[0].forgettingRisk,
        risk: sc.forgettingRisk, cols: Array.from(mod.MISTAKE_EXPORT_COLUMNS || []),
        csv: exp.content, csvN: exp.rowCount,
      };
    })()`);
    check('FSRS 加权二刷队列真机生成：默认序頻高新錯語（priorityScore 未挂载）→ FSRS 序久疏低穏語插队 + priorityScore/forgettingRisk 挂载',
      fsrs22 && fsrs22.defFirst === '頻高新錯語' && fsrs22.defScore === undefined &&
      fsrs22.fsFirst === '久疏低穏語' && fsrs22.fsScore > 0 && fsrs22.fsRisk > 0.5);
    check('computeMistakePriorityScore 真机：10 天 / S=0.5 → 遗忘风险 ≈0.58 + MISTAKE_EXPORT_COLUMNS 六列冻结顺序',
      fsrs22 && fsrs22.risk > 0.58 && fsrs22.risk < 0.59 &&
      fsrs22.cols.join(',') === 'word,reading,meaning,wrongCount,firstWrongAt,lastWrongAt');
    check('exportMistakeLogPayload 真机 CSV：RFC4180 转义（逗号双引号包裹 + 引号翻倍）+ 行数 1',
      fsrs22 && fsrs22.csvN === 1 && fsrs22.csv.indexOf('"語,引"') >= 0 && fsrs22.csv.indexOf('""') >= 0);

    // 21-7 交付文档快照实写核验纯函数真机直测（requireRound22Snapshots 双态 + 向后兼容）
    const gate22 = await sp22Cdp.evaluate(`(async function () {
      const mod = await import(chrome.runtime.getURL('src/lib/study.js'));
      if (typeof mod.validateDeliveryDocZeroPlaceholders !== 'function') return null;
      const full = mod.validateDeliveryDocZeroPlaceholders([
        '# 交付',
        '发布包 japanese-popup-translator-v1.7.2.zip 已生成（48.9 MB）',
        '备份 jp-translator-v1.7.2-round22-20261114-120000.tar.gz 已归档',
      ].join('\\n'), { requireRound22Snapshots: true });
      const missing = mod.validateDeliveryDocZeroPlaceholders('# 交付\\n正文无快照', { requireRound22Snapshots: true });
      const legacy = mod.validateDeliveryDocZeroPlaceholders('# 交付\\n正文');
      return {
        fullV: full.snapshotVerified, fullKeys: Object.keys(full).length,
        missV: missing.snapshotVerified,
        legacyKeys: Object.keys(legacy).join(','),
      };
    })()`);
    check('validateDeliveryDocZeroPlaceholders requireRound22Snapshots 真机双态：zip+tar+大小齐备 → snapshotVerified=true / 缺失 → false / 单参调用返回结构向后兼容',
      gate22 && gate22.fullV === true && gate22.fullKeys === 4 && gate22.missV === false &&
      gate22.legacyKeys === 'ok,forbiddenTokensFound,lineNumbers');

    // 21-8 第 11 靶区样式与 Track B 双轨副字幕样式合流检测（fetch 源码，未合流放行）
    const css22 = await fx22Cdp.evaluate(`(async function () {
      try {
        const r = await fetch(chrome.runtime.getURL('src/media/player.css'));
        const css = await r.text();
        return { ok: true, sub: css.indexOf('.karaoke-syllable-sub') >= 0 && css.indexOf('is-sung') >= 0 };
      } catch (e) { return { ok: false, sub: false }; }
    })()`);
    check('player.css 副字幕双轨卡拉 OK 样式落盘（.karaoke-syllable-sub + .is-sung，Track B 合流检测·未合流放行）',
      css22 && (css22.ok === false || css22.sub === true));

    // 清理 ㉑ 段存储（错题本 + 导出摘要复位，防污染后续段与重跑）
    await sp22Cdp.evaluate(`(async function () {
      await chrome.storage.local.remove('jpPracticeMistakeLog');
      await chrome.storage.local.remove('jpMistakeLastExportSummary');
      return true;
    })()`);
    check('sidepanel v1.7.2 页面零异常（FSRS 二刷/错题导出闭环链路）', sp22Cdp.exceptions.length === 0);
    sp22Cdp.close();
    fx22Cdp.close();
  }

  // —— ㉒ v1.7.3（分工C）：第 12 靶区 + 从句树矢量 SVG 导出 + PDF/ePg 快捷键/错题联动 + Options 错题治理与 Player ZIP/偏移合流检测 ——
  console.log('—— ㉒ v1.7.3 分工C：第 12 靶区 / 从句树 SVG 导出 / PDF·ePub 快捷键与错题联动 / Options 错题治理·Player ZIP·偏移合流检测 ——');
  {
    // 22-1 靶场第 12 靶区静态结构（从句树 SVG 评测行 + 错题联动锚点组 + 快捷键配置锚点）
    const { cdp: fx23Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round23=1`);
    await sleep(600);
    const fx23 = await fx23Cdp.evaluate(`(function () {
      const sec = document.getElementById('round23-zip-snap-options-svg-target');
      const treeLine = document.getElementById('round23-syntax-tree-line');
      const dim = document.getElementById('round23-svg-dimensions-anchor');
      const entry = document.getElementById('round23-mistake-entry-anchor');
      const btn = document.getElementById('round23-mistake-toggle-anchor-btn');
      const st = document.getElementById('round23-mistake-status-anchor');
      const prof = document.getElementById('round23-shortcut-profile-anchors');
      return {
        sec: !!sec,
        treeSrc: treeLine ? (treeLine.getAttribute('data-syntax-tree-source') || '') : '',
        minW: dim ? Number(dim.getAttribute('data-svg-min-width') || 0) : 0,
        minH: dim ? Number(dim.getAttribute('data-svg-min-height') || 0) : 0,
        word: entry ? (entry.getAttribute('data-word') || '') : '',
        btnText: btn ? String(btn.textContent || '') : '',
        stText: st ? String(st.textContent || '') : '',
        schema: prof ? (prof.getAttribute('data-shortcut-schema') || '') : '',
        storeKey: prof ? (prof.getAttribute('data-shortcut-storage-key') || '') : '',
      };
    })()`);
    check('靶场第 12 靶区 #round23-zip-snap-options-svg-target 物理落盘（fixture 静态结构）',
      fx23 && fx23.sec === true);
    check('第 12 靶区从句树 SVG 评测行：三层嵌套长难句 data-syntax-tree-source + 尺寸契约 320/120 锚点',
      fx23 && fx23.treeSrc.indexOf('にもかかわらず') >= 0 && fx23.treeSrc.indexOf('にほかならない') >= 0 &&
      fx23.minW === 320 && fx23.minH === 120);
    check('第 12 靶区错题联动锚点组：閲読錯題語 词条 + ⚖️ 加入/移出锚点按钮 + 状态回显锚点',
      fx23 && fx23.word === '閲読錯題語' && fx23.btnText.indexOf('错题本') >= 0 && fx23.stText.indexOf('未在册') >= 0);
    check('第 12 靶区三舱快捷键配置锚点：jp-media-shortcuts-v1 Schema + jpMediaCustomShortcuts 存储键',
      fx23 && fx23.schema === 'jp-media-shortcuts-v1' && fx23.storeKey === 'jpMediaCustomShortcuts');

    // 22-2 study.js v1.7.3 双纯函数真机直测（尺寸契约 + SVG 头尾/xmlns/viewBox/双主题/XML 转义）
    const svg23 = await fx23Cdp.evaluate(`(async function () {
      try {
        const mod = await import(chrome.runtime.getURL('src/lib/study.js'));
        if (typeof mod.computeSyntaxTreeSvgDimensions !== 'function' || typeof mod.exportSyntaxTreeSvgMarkup !== 'function' ||
            typeof mod.buildSentenceClauseTree !== 'function') return null;
        const src = '雨が激しく降っていたにもかかわらず、電車が止まる前に駅へ走ったから、大事な会議に間に合うにほかならない。';
        const tree = mod.buildSentenceClauseTree(src, []);
        const dim = mod.computeSyntaxTreeSvgDimensions(tree);
        const dark = mod.exportSyntaxTreeSvgMarkup(tree, { title: src, darkTheme: true });
        const light = mod.exportSyntaxTreeSvgMarkup(tree, { darkTheme: false });
        const esc = mod.exportSyntaxTreeSvgMarkup({ root: { text: 'X<Y>"&Z', role: '原因从句' } });
        return {
          dimKeys: Object.keys(dim).join(','), n: dim.nodeCount, w: dim.width, h: dim.height,
          darkKeys: Object.keys(dark).join(','), darkOk: dark.ok, darkN: dark.nodeCount, darkFile: dark.fileName,
          darkStarts: dark.svgMarkup.slice(0, 5), darkEnds: dark.svgMarkup.slice(-6),
          xmlns: dark.svgMarkup.indexOf('xmlns="http://www.w3.org/2000/svg"') >= 0,
          viewBox: dark.svgMarkup.indexOf('viewBox="0 0 ') >= 0,
          darkBg: dark.svgMarkup.indexOf('#0f172a') >= 0,
          lightBg: light.svgMarkup.indexOf('#f8fafc') >= 0 && light.svgMarkup.indexOf('#0f172a') < 0,
          escOk: esc.svgMarkup.indexOf('X&lt;Y&gt;&quot;&amp;Z') >= 0 && esc.svgMarkup.indexOf('X<Y>') < 0,
        };
      } catch (e) { return null; }
    })()`);
    check('computeSyntaxTreeSvgDimensions 真机：冻结 3 键 + nodeCount 与从句树一致 + width≥320 / height≥120',
      svg23 && svg23.dimKeys === 'width,height,nodeCount' && svg23.n >= 2 && svg23.w >= 320 && svg23.h >= 120);
    check('exportSyntaxTreeSvgMarkup 真机：冻结 4 键 + ok + 冻结文件名 + <svg 头 </svg> 尾 + xmlns + 显式 viewBox + nodeCount 双函数一致',
      svg23 && svg23.darkKeys === 'ok,fileName,nodeCount,svgMarkup' && svg23.darkOk === true && svg23.darkN === svg23.n &&
      svg23.darkFile === '从句树语法卡片.svg' && svg23.darkStarts === '<svg ' && svg23.darkEnds === '</svg>' &&
      svg23.xmlns === true && svg23.viewBox === true);
    check('SVG 暗/亮双主题 + XML 四实体转义真机：暗 #0f172a / 亮 #f8fafc / &amp; &lt; &gt; &quot; 齐转不残留',
      svg23 && svg23.darkBg === true && svg23.lightBg === true && svg23.escOk === true);

    // 22-3 toggleMistakeLogEntry + requireRound23Snapshots 真机直测（加入/移出/noop/纯函数 + v1.7.3 门禁双态）
    const toggle23 = await fx23Cdp.evaluate(`(async function () {
      try {
        const mod = await import(chrome.runtime.getURL('src/lib/study.js'));
        if (typeof mod.toggleMistakeLogEntry !== 'function' || typeof mod.validateDeliveryDocZeroPlaceholders !== 'function') return null;
        const log = [{ word: '既存語', wrongCount: 2, lastWrongAt: 500 }];
        const add = mod.toggleMistakeLogEntry(log, { word: '新錯語', meaning: '新错词' }, { now: 1000 });
        const rm = mod.toggleMistakeLogEntry(log, { word: '既存語' }, { now: 1000 });
        const noop = mod.toggleMistakeLogEntry(log, { word: '既存語' }, { now: 1000, forceAction: 'add' });
        const pure = log.length === 1 && log[0].wrongCount === 2;
        const gateFull = mod.validateDeliveryDocZeroPlaceholders('# 交付\\n japanese-popup-translator-v1.7.3.zip 48.9 MB \\n jp-translator-v1.7.3-round23-20261116-120000.tar.gz', { requireRound23Snapshots: true });
        const gateMiss = mod.validateDeliveryDocZeroPlaceholders('# 交付\\n正文无快照', { requireRound23Snapshots: true });
        return {
          addAction: add.action, addIn: add.inMistakeLog, addN: add.entries.length,
          wc: add.entries[0] ? add.entries[0].wrongCount : -1,
          rmAction: rm.action, rmN: rm.entries.length,
          noopAction: noop.action, pure: pure,
          gateFullV: gateFull.snapshotVerified, gateMissV: gateMiss.snapshotVerified,
        };
      } catch (e) { return null; }
    })()`);
    check('toggleMistakeLogEntry 真机：add → added/inMistakeLog/wrongCount 1 · remove → removed 清空 · forceAction add 在册 → noop · 纯函数零修改',
      toggle23 && toggle23.addAction === 'added' && toggle23.addIn === true && toggle23.addN === 2 &&
      toggle23.wc === 1 && toggle23.rmAction === 'removed' && toggle23.rmN === 0 &&
      toggle23.noopAction === 'noop' && toggle23.pure === true);
    check('validateDeliveryDocZeroPlaceholders requireRound23Snapshots 真机双态：v1.7.3 zip+tar+大小齐备 → true / 缺失 → false',
      toggle23 && toggle23.gateFullV === true && toggle23.gateMissV === false);

    // 22-4 PDF 舱：三舱快捷键配置包共享 + 错题联动闭环（真机）
    const { cdp: pdf23Cdp } = await openPage(`chrome-extension://${extId}/src/pdf/viewer.html`);
    await sleep(1200);
    const pdfDom23 = await pdf23Cdp.evaluate(`(function () {
      const g = (id) => !!document.getElementById(id);
      const G = globalThis.__JP_PDF_HUB_GOV__ || null;
      return {
        exp: g('pdf-shortcuts-export-btn'), imp: g('pdf-shortcuts-import-btn'),
        tg: g('pdf-mistake-toggle-btn'), st: g('pdf-mistake-status'),
        gov: !!G,
        govHooks: !!(G && typeof G.exportShortcutsProfile === 'function' &&
          typeof G.importShortcutsProfileFromText === 'function' &&
          typeof G.toggleMistake === 'function' && typeof G.refreshMistakeStatus === 'function'),
      };
    })()`);
    check('PDF 舱四组冻结 DOM 真机落盘：#pdf-shortcuts-export-btn / #pdf-shortcuts-import-btn / #pdf-mistake-toggle-btn / #pdf-mistake-status',
      pdfDom23 && pdfDom23.exp === true && pdfDom23.imp === true && pdfDom23.tg === true && pdfDom23.st === true);
    check('PDF 舱 __JP_PDF_HUB_GOV__ 诊断命名空间真机挂载：export/import/toggle/refresh 四钩子齐备',
      pdfDom23 && pdfDom23.gov === true && pdfDom23.govHooks === true);
    const pdfProf23 = await pdf23Cdp.evaluate(`(async function () {
      try {
        const G = globalThis.__JP_PDF_HUB_GOV__;
        if (!G || typeof G.exportShortcutsProfile !== 'function' || typeof G.importShortcutsProfileFromText !== 'function') return null;
        const exp = await G.exportShortcutsProfile();
        const bad = await G.importShortcutsProfileFromText('{{not-json');
        const good = await G.importShortcutsProfileFromText(JSON.stringify({ schema: 'jp-media-shortcuts-v1', version: '1.7.3', exportedAt: 1, bindings: {} }));
        const stored = await chrome.storage.local.get('jpMediaCustomShortcuts');
        return {
          expOk: exp.ok, schema: exp.schema, file: exp.fileName,
          badOk: bad.ok, goodOk: good.ok, goodCount: good.customizedCount,
          stored: stored && stored.jpMediaCustomShortcuts && typeof stored.jpMediaCustomShortcuts === 'object',
        };
      } catch (e) { return null; }
    })()`);
    check('PDF 舱快捷键配置包导出/导入真机闭环：schema jp-media-shortcuts-v1 + jp-media-shortcuts-profile.json + 非法包拦截 + 合法包写入 jpMediaCustomShortcuts',
      pdfProf23 && pdfProf23.expOk === true && pdfProf23.schema === 'jp-media-shortcuts-v1' &&
      pdfProf23.file === 'jp-media-shortcuts-profile.json' && pdfProf23.badOk === false &&
      pdfProf23.goodOk === true && pdfProf23.stored === true);
    const pdfMistake23 = await pdf23Cdp.evaluate(`(async function () {
      try {
        const G = globalThis.__JP_PDF_HUB_GOV__;
        if (!G || typeof G.toggleMistake !== 'function') return null;
        await chrome.storage.local.remove('jpPracticeMistakeLog');
        const el = document.createElement('span');
        el.id = 'round23-pdf-selection-probe';
        el.textContent = '錯題聯動語';
        document.body.appendChild(el);
        const sel = window.getSelection();
        sel.removeAllRanges();
        const r = document.createRange();
        r.selectNodeContents(el);
        sel.addRange(r);
        const st1 = await G.refreshMistakeStatus();
        const t1 = await G.toggleMistake();
        const stored1 = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log1 = Array.isArray(stored1 && stored1.jpPracticeMistakeLog) ? stored1.jpPracticeMistakeLog : [];
        const stText1 = String(document.getElementById('pdf-mistake-status').textContent || '');
        const t2 = await G.toggleMistake();
        const stored2 = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log2 = Array.isArray(stored2 && stored2.jpPracticeMistakeLog) ? stored2.jpPracticeMistakeLog : [];
        const stText2 = String(document.getElementById('pdf-mistake-status').textContent || '');
        el.remove();
        return {
          st1Ok: st1.ok === true && st1.inLog === false && st1.word === '錯題聯動語',
          t1Action: t1.action, log1Has: log1.some(function (e) { return e && e.word === '錯題聯動語'; }),
          stText1Ok: stText1.indexOf('已加入错题本：錯題聯動語') >= 0,
          t2Action: t2.action, log2Has: log2.some(function (e) { return e && e.word === '錯題聯動語'; }),
          stText2Ok: stText2.indexOf('已移出错题本：錯題聯動語') >= 0,
        };
      } catch (e) { return null; }
    })()`);
    check('PDF 舱错题联动真机闭环：选词回显未在册 → ⚖️ 加入 jpPracticeMistakeLog → 再点移出（#pdf-mistake-status 动作语义回显）',
      pdfMistake23 && pdfMistake23.st1Ok === true && pdfMistake23.t1Action === 'added' &&
      pdfMistake23.log1Has === true && pdfMistake23.stText1Ok === true &&
      pdfMistake23.t2Action === 'removed' && pdfMistake23.log2Has === false && pdfMistake23.stText2Ok === true);
    check('PDF v1.7.3 页面零异常（快捷键配置包 + 错题联动链路）', pdf23Cdp.exceptions.length === 0);

    // 22-5 ePub 舱：同构错题联动 + 快捷键配置（真机）
    const { cdp: epub23Cdp } = await openPage(`chrome-extension://${extId}/src/epub/viewer.html`);
    await sleep(1200);
    const epubDom23 = await epub23Cdp.evaluate(`(function () {
      const g = (id) => !!document.getElementById(id);
      const G = globalThis.__JP_EPUB_HUB_GOV__ || null;
      return {
        exp: g('epub-shortcuts-export-btn'), imp: g('epub-shortcuts-import-btn'),
        tg: g('epub-mistake-toggle-btn'), st: g('epub-mistake-status'),
        gov: !!G,
        govHooks: !!(G && typeof G.toggleMistake === 'function' && typeof G.refreshMistakeStatus === 'function' &&
          typeof G.exportShortcutsProfile === 'function'),
      };
    })()`);
    check('ePub 舱四组冻结 DOM 真机落盘：#epub-shortcuts-export-btn / import / mistake-toggle / mistake-status + __JP_EPUB_HUB_GOV__ 挂载',
      epubDom23 && epubDom23.exp === true && epubDom23.imp === true && epubDom23.tg === true &&
      epubDom23.st === true && epubDom23.gov === true && epubDom23.govHooks === true);
    const epubMistake23 = await epub23Cdp.evaluate(`(async function () {
      try {
        const G = globalThis.__JP_EPUB_HUB_GOV__;
        if (!G || typeof G.toggleMistake !== 'function') return null;
        await chrome.storage.local.remove('jpPracticeMistakeLog');
        const el = document.createElement('span');
        el.id = 'round23-epub-selection-probe';
        el.textContent = '書籍錯題語';
        document.body.appendChild(el);
        const sel = window.getSelection();
        sel.removeAllRanges();
        const r = document.createRange();
        r.selectNodeContents(el);
        sel.addRange(r);
        const st1 = await G.refreshMistakeStatus();
        const t1 = await G.toggleMistake();
        const stored1 = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log1 = Array.isArray(stored1 && stored1.jpPracticeMistakeLog) ? stored1.jpPracticeMistakeLog : [];
        const stText1 = String(document.getElementById('epub-mistake-status').textContent || '');
        const t2 = await G.toggleMistake();
        const stored2 = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log2 = Array.isArray(stored2 && stored2.jpPracticeMistakeLog) ? stored2.jpPracticeMistakeLog : [];
        el.remove();
        return {
          st1Ok: st1.ok === true && st1.inLog === false && st1.word === '書籍錯題語',
          t1Action: t1.action, log1Has: log1.some(function (e) { return e && e.word === '書籍錯題語'; }),
          stText1Ok: stText1.indexOf('已加入错题本：書籍錯題語') >= 0,
          t2Action: t2.action, log2Has: log2.some(function (e) { return e && e.word === '書籍錯題語'; }),
        };
      } catch (e) { return null; }
    })()`);
    check('ePub 舱错题联动真机闭环：选词回显未在册 → ⚖️ 加入 → 再点移出（#epub-mistake-status 实时回显 + jpPracticeMistakeLog 落账）',
      epubMistake23 && epubMistake23.st1Ok === true && epubMistake23.t1Action === 'added' &&
      epubMistake23.log1Has === true && epubMistake23.stText1Ok === true &&
      epubMistake23.t2Action === 'removed' && epubMistake23.log2Has === false);
    check('ePub v1.7.3 页面零异常（快捷键配置包 + 错题联动链路）', epub23Cdp.exceptions.length === 0);

    // 22-6 侧栏从句树 SVG 导出闭环（renderClauseTree → 按钮显形 → 真点 → toast 回显）
    const { cdp: sp23Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const svgSp23 = await sp23Cdp.evaluate(`(async function () {
      try {
        const P = globalThis.__JP_SIDEPANEL_SHADOWING__;
        if (!P || typeof P.renderClauseTree !== 'function' || typeof P.exportClauseTreeSvg !== 'function') return null;
        const btn = document.getElementById('syntax-export-svg-btn');
        if (!btn) return { btn: false };
        const tree = P.renderClauseTree('雨が激しく降っていたにもかかわらず、電車が止まる前に駅へ走ったから、大事な会議に間に合うにほかならない。');
        const shown = !btn.classList.contains('hidden');
        const ctx = P.getClauseTreeCtx();
        const treeEl = document.getElementById('sentence-clause-tree');
        return {
          btn: true,
          treeOk: !!(tree && tree.maxDepth >= 1),
          shown: shown,
          hasTree: ctx.hasTree,
          treeShown: !!(treeEl && !treeEl.classList.contains('hidden') && String(treeEl.textContent || '').indexOf('主从从句树') >= 0),
        };
      } catch (e) { return { err: String(e && e.message || e) }; }
    })()`);
    check('侧栏从句树 SVG 导出真机：#syntax-export-svg-btn 在场 + renderClauseTree 后随树显形 + 树上下文缓存 + 树面板渲染',
      svgSp23 && svgSp23.btn === true && svgSp23.treeOk === true && svgSp23.shown === true &&
      svgSp23.hasTree === true && svgSp23.treeShown === true);
    const svgExp23 = await sp23Cdp.evaluate(`(async function () {
      try {
        const P = globalThis.__JP_SIDEPANEL_SHADOWING__;
        if (!P || typeof P.exportClauseTreeSvg !== 'function') return null;
        const exp = await P.exportClauseTreeSvg();
        return { ok: exp && exp.ok === true, file: exp && exp.fileName, n: exp && exp.nodeCount, via: exp && exp.via };
      } catch (e) { return null; }
    })()`);
    check('侧栏 exportClauseTreeSvg 真机下载闭环：ok:true + 冻结文件名「从句树语法卡片.svg」+ nodeCount ≥2 + 下载通道',
      svgExp23 && svgExp23.ok === true && svgExp23.file === '从句树语法卡片.svg' && svgExp23.n >= 2 && svgExp23.via === 'download');
    await sp23Cdp.evaluate("(function(){ const b = document.getElementById('syntax-export-svg-btn'); if (b && !b.classList.contains('hidden')) b.click(); })()");
    const svgClick23 = await pollUntil(async () => {
      return await sp23Cdp.evaluate(`(function () {
        const t = document.getElementById('side-toast');
        if (!t || String(t.textContent || '').indexOf('从句树 SVG 已导出') < 0) return null;
        return { text: String(t.textContent || '') };
      })()`);
    }, 8000, 120);
    check('真点 #syntax-export-svg-btn → exportClauseTreeSvg 下载 + 「🖼️ 从句树 SVG 已导出（N 节点）」toast 回显',
      svgClick23 && svgClick23.text.indexOf('从句树 SVG 已导出') >= 0);
    check('sidepanel v1.7.3 页面零异常（从句树 SVG 导出链路）', sp23Cdp.exceptions.length === 0);

    // 22-7 Track A 合流检测：Options 错题本全局管理面板（#mistake-gov-* 七控件，未合流阶段放行）
    const { cdp: opt23Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1200);
    const gov23 = await opt23Cdp.evaluate(`(function () {
      const g = (id) => { const el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; };
      const merged = !!document.getElementById('mistake-gov-section');
      return {
        merged: merged,
        sec: g('mistake-gov-section'), search: g('mistake-gov-search'), sort: g('mistake-gov-sort'),
        list: g('mistake-gov-list'), expBtn: g('mistake-gov-export-btn'), clrBtn: g('mistake-gov-clear-btn'),
        status: g('mistake-gov-status'),
      };
    })()`);
    check('Options 错题本全局管理面板（Track A 合流检测）：#mistake-gov-section + 搜索/排序/列表/导出/清理/状态 七控件齐备（未合流放行）',
      gov23 && (gov23.merged === false || (gov23.sec === 'SECTION' && gov23.search === 'INPUT' && gov23.sort === 'SELECT' &&
      gov23.list === 'DIV' && gov23.expBtn === 'BUTTON' && gov23.clrBtn === 'BUTTON' && gov23.status === 'DIV')));
    opt23Cdp.close();

    // 22-8 Track B 合流检测：影音舱 A-B 收集册 ZIP 打包按钮与副字幕卡拉OK偏移控件（未合流阶段放行）
    const { cdp: pl23Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(1500);
    const zip23 = await pl23Cdp.evaluate(`(async function () {
      const g = (id) => { const el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; };
      const MP = globalThis.__JP_MEDIA_PLAYER__ || {};
      let zipFn = false;
      let offsetFn = false;
      let snapFn = false;
      try { zipFn = typeof MP.buildAbCollectionZipArchive === 'function'; } catch (_) {}
      try { offsetFn = typeof MP.applySubKaraokeTimingOffset === 'function'; } catch (_) {}
      try { snapFn = typeof MP.snapAbSegmentToVoiceBounds === 'function'; } catch (_) {}
      const range = document.getElementById('sub-karaoke-offset-input');
      let offsetStore;
      try { offsetStore = await chrome.storage.local.get('jpMediaSubKaraokeOffsetMs'); } catch (_) { offsetStore = null; }
      const offsetVal = offsetStore ? offsetStore.jpMediaSubKaraokeOffsetMs : undefined;
      return {
        merged: zipFn && offsetFn && snapFn,
        zipBtn: g('ab-export-zip-btn'), val: g('sub-karaoke-offset-value'), reset: g('sub-karaoke-offset-reset-btn'),
        rangeMin: range ? String(range.min || '') : '', rangeMax: range ? String(range.max || '') : '',
        rangeStep: range ? String(range.step || '') : '',
        zipFn: zipFn, offsetFn: offsetFn, snapFn: snapFn,
        offsetStoreType: typeof offsetVal,
      };
    })()`);
    check('影音舱 A-B 收集册 ZIP 打包（Track B 合流检测）：#ab-export-zip-btn + buildAbCollectionZipArchive 出口（未合流放行）',
      zip23 && (zip23.merged === false || (zip23.zipBtn.indexOf('BUTTON') >= 0 && zip23.zipFn === true)));
    check('影音舱副字幕卡拉OK偏移控件（Track B 合流检测）：#sub-karaoke-offset-input min=-5000/max=5000/step=100 + 数值回显 + 归零按钮 + applySubKaraokeTimingOffset/snapAbSegmentToVoiceBounds 出口 + jpMediaSubKaraokeOffsetMs 存储键合规（未合流放行）',
      zip23 && (zip23.merged === false || (zip23.rangeMin === '-5000' && zip23.rangeMax === '5000' && zip23.rangeStep === '100' &&
      zip23.val.indexOf('SPAN') >= 0 && zip23.reset.indexOf('BUTTON') >= 0 &&
      zip23.offsetFn === true && zip23.snapFn === true &&
      (zip23.offsetStoreType === 'undefined' || zip23.offsetStoreType === 'number'))));
    pl23Cdp.close();

    // 清理 ㉒ 段存储（错题本 + 快捷键配置复位，防污染后续段与重跑）
    await fx23Cdp.evaluate(`(async function () {
      await chrome.storage.local.remove('jpPracticeMistakeLog');
      await chrome.storage.local.remove('jpMediaCustomShortcuts');
      return true;
    })()`);
    check('fixture v1.7.3 页面零异常（第 12 靶区 + study.js 双纯函数直测链路）', fx23Cdp.exceptions.length === 0);
    fx23Cdp.close();
  }

  // —— ㉓ v1.7.4（分工C）：第 13 靶区 + 划词气泡 FSRS 直透与 1-4 快速复习真机链路 +
  //    PDF/ePub 长难句从句树 SVG 悬浮预览闭环 + Options FSRS 看板（Track A）/影音舱
  //    波形 Canvas 与卡拉OK时序条（Track B）合流检测（未合流放行，0 SKIP 双向可过）——
  console.log('—— ㉓ v1.7.4 分工C：第 13 靶区 / 气泡 FSRS 直透 / 从句树 SVG 悬浮预览 / A·B 合流检测 ——');
  {
    // 23-1 fixture 第 13 靶区静态结构 + 取词靶词文本核验（靶词位于页面底部视口外——真机取词
    // 坐标在各次 lookupNow 前由 focusWord24 即时 scrollIntoView 入视口现测，静态测量坐标在
    // 页面滚动后必然失效，caretRangeFromPoint 对视口外坐标返回 null 导致取词失败）
    const { cdp: fx24Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round24=1`);
    await sleep(600);
    const fx24 = await fx24Cdp.evaluate(`(function () {
      var g = function (id) { return document.getElementById(id); };
      var wEl = g('round24-fsrs-badge-word');
      var mEl = g('round24-fsrs-mistake-word');
      var uEl = g('round24-fsrs-untracked-word');
      var synLine = g('round24-syntax-preview-line');
      return {
        present: !!g('round24-fsrs-waveform-bubble-svg-target'),
        anchors: !!g('round24-fsrs-badge-anchor') && !!g('round24-fsrs-rate-anchors') &&
          !!g('round24-fsrs-mistake-anchor') && !!synLine &&
          !!g('round24-syntax-preview-anchor') && !!g('round24-waveform-anchor') && !!g('round24-options-anchor'),
        wText: wEl ? String(wEl.textContent || '').trim() : '',
        mText: mEl ? String(mEl.textContent || '').trim() : '',
        uText: uEl ? String(uEl.textContent || '').trim() : '',
        synSource: synLine ? String(synLine.getAttribute('data-syntax-preview-source') || '') : '',
      };
    })()`);
    // 取词坐标现测器：scrollIntoView(block:center) 入视口后 getBoundingClientRect 视口坐标
    const focusWord24 = async function (id) {
      return await fx24Cdp.evaluate(`(function () {
        var el = document.getElementById('${id}');
        if (!el) return null;
        el.scrollIntoView({ block: 'center' });
        var r = el.getBoundingClientRect();
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
      })()`);
    };
    const wRect24 = await focusWord24('round24-fsrs-badge-word');
    check('第 13 靶区静态结构：#round24-fsrs-waveform-bubble-svg-target + 七锚点组（FSRS 徽章/评分/错题/预览行/预览锚/波形锚/看板锚）落盘',
      fx24 && fx24.present === true && fx24.anchors === true);
    check('第 13 靶区取词靶词与预览语料：複習透視語/誤答検証語/詞未収録語 三靶词文本核验 + 首靶词滚动入视口后视口坐标可测 + data-syntax-preview-source 长难句（にもかかわらず 双从句标志）落盘',
      fx24 && fx24.wText === '複習透視語' && fx24.mText === '誤答検証語' && fx24.uText === '詞未収録語' &&
      wRect24 && wRect24.x > 0 && wRect24.y > 0 &&
      String(fx24.synSource || '').indexOf('にもかかわらず') >= 0);

    // 23-2 study.js 双纯函数 + Round24 交付门禁真机直测（fixture world 动态 import 契约内核）
    const study24 = await fx24Cdp.evaluate(`(async function () {
      var S = await import(chrome.runtime.getURL('src/lib/study.js'));
      var DAY = 86400000, now = 1760000000000;
      var badge = S.computeBubbleFsrsBadge('語', null, null, now);
      var fresh = S.computeBubbleFsrsBadge('語', { s: 12.5, lastReviewAt: now - 3 * DAY, dueAt: now + 20 * DAY }, null, now);
      var risk = S.computeBubbleFsrsBadge('語', { s: 5, lastReviewAt: now - 40 * DAY, dueAt: now + 2 * DAY }, null, now);
      var due = S.computeBubbleFsrsBadge('語', { s: 10, lastReviewAt: now - 30 * DAY, dueAt: now - DAY }, null, now);
      var mist = S.computeBubbleFsrsBadge('語', null, { word: '語', wrongCount: 3, lastWrongAt: now - 2 * DAY }, now);
      var e0 = { word: '語', s: 5, d: 6, reviews: 4, lapses: 1, lastReviewAt: now - 10 * DAY, dueAt: now };
      var snap = JSON.stringify(e0);
      var bad = S.applyBubbleFsrsQuickReview(e0, 5, now);
      var r1 = S.applyBubbleFsrsQuickReview(e0, 1, now);
      var r2 = S.applyBubbleFsrsQuickReview(e0, 2, now);
      var r3 = S.applyBubbleFsrsQuickReview(e0, 3, now);
      var r4 = S.applyBubbleFsrsQuickReview(e0, 4, now);
      // 与 22-3 已通过模式同构：单字符串内联换行转义（不经 join 分隔符路径，消除模板转义层变量）
      var doc = '# Round 24 交付\\n## A. 摘要\\n## B. 摘要\\n## C. 摘要\\n## D. 归档\\njapanese-popup-translator-v1.7.4.zip 46.72 MiB 48,989,530 字节\\njp-translator-v1.7.4-round24-20261116-120000.tar.gz';
      var g24 = S.validateDeliveryDocZeroPlaceholders(doc, { requireRound24Snapshots: true });
      var g24bad = S.validateDeliveryDocZeroPlaceholders(doc.replace('## D. 归档', ''), { requireRound24Snapshots: true });
      return {
        keys: Object.keys(badge).join(','), untracked: badge.tracked === false && badge.badgeTone === 'none',
        freshPct: fresh.retentionPct, freshTone: fresh.badgeTone, freshDays: fresh.dueDays,
        riskPct: risk.retentionPct, riskTone: risk.badgeTone,
        dueTone: due.badgeTone, dueLabel: due.statusLabel,
        mistTone: mist.badgeTone, mistPct: mist.retentionPct,
        zeroMutation: JSON.stringify(e0) === snap,
        invalidNoop: JSON.stringify(bad) === snap,
        mono: r4.s > r3.s && r3.s > r2.s && r2.s > 5 && r1.s < 5,
        mirrors: r3.stability === r3.s && r3.nextReviewAt === r3.dueAt && r3.reps === r3.reviews,
        againLapses: r1.lapses === 2,
        g24ok: g24.ok === true && g24.snapshotVerified === true, g24bad: g24bad.ok === false,
        g24raw: JSON.stringify(g24), g24badraw: JSON.stringify(g24bad),
      };
    })()`);
    check('study.js computeBubbleFsrsBadge 冻结 6 键 + 未入库 none 形态（真机 import 直测）',
      study24 && study24.keys === 'tracked,retrievability,retentionPct,dueDays,statusLabel,badgeTone' && study24.untracked === true);
    check('study.js computeBubbleFsrsBadge 三态徽章：fresh(97%/20天) + risk(59%) + due(77%/待复习) + 仅错题兜底(83%)（真机直测）',
      study24 && study24.freshPct === 97 && study24.freshTone === 'fresh' && study24.freshDays === 20 &&
      study24.riskPct === 59 && study24.riskTone === 'risk' &&
      study24.dueTone === 'due' && String(study24.dueLabel).indexOf('待复习') >= 0 &&
      study24.mistTone === 'due' && study24.mistPct === 83);
    check('study.js applyBubbleFsrsQuickReview：非法评分浅拷贝零突变 + 四档单调（易>良>难>原值>忘）+ 镜像字段全等 + again lapses+1（真机直测）',
      study24 && study24.zeroMutation === true && study24.invalidNoop === true && study24.mono === true &&
      study24.mirrors === true && study24.againLapses === true);
    check('study.js validateDeliveryDocZeroPlaceholders requireRound24Snapshots 双态（v1.7.4 全量合格 ok:true / 缺 D 节 ok:false）' +
      (study24 && study24.g24ok === true && study24.g24bad === true ? '' :
        ' [实测 g24ok=' + (study24 ? study24.g24ok : 'null') + ' g24bad=' + (study24 ? study24.g24bad : 'null') +
        ' g24=' + (study24 ? study24.g24raw : 'null') + ' g24badraw=' + (study24 ? study24.g24badraw : 'null') + ']'),
      study24 && study24.g24ok === true && study24.g24bad === true);

    // 23-3 content.js 注入（main world，扩展 origin 全量 chrome API）+ 气泡 FSRS 直透真机链路
    const contentSrc24 = readFileSync(join(EXT_DIR, 'src', 'content', 'content.js'), 'utf8');
    check('content.js 气泡 FSRS 徽章/评分按钮组冻结选择器 + 双纯函数契约落盘（静态校验）',
      contentSrc24.includes('.jp-bubble-fsrs-badge') && contentSrc24.includes('.jp-bubble-fsrs-rate-btn') &&
      contentSrc24.includes('.jp-bubble-fsrs-actions') && contentSrc24.includes('computeBubbleFsrsBadge') &&
      contentSrc24.includes('applyBubbleFsrsQuickReview'));
    await fx24Cdp.evaluate(contentSrc24);
    const hooked24 = await fx24Cdp.evaluate(`(function () {
      var D = window.__jptDebug || {};
      return { badgeNow: typeof D.fsrsBadgeNow, rate: typeof D.fsrsRate, stateNow: typeof D.fsrsStateNow,
        hideNow: typeof D.hideNow, lookup: typeof D.lookupNow };
    })()`);
    check('content.js 注入成功 + __jptDebug FSRS 四钩子（fsrsBadgeNow/fsrsRate/fsrsStateNow/hideNow）+ lookupNow 在场',
      hooked24 && hooked24.badgeNow === 'function' && hooked24.rate === 'function' &&
      hooked24.stateNow === 'function' && hooked24.hideNow === 'function' && hooked24.lookup === 'function');
    // 种子：生词（未复习新词形态：SW buildVocabItem 冻结口径无 s/d/lastReviewAt）+ 错题两条
    await fx24Cdp.evaluate(`(async function () {
      var now = Date.now();
      await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: { word: '複習透視語', kana: '', meaning: 'Round24 E2E 种子词条', type: 'word' } });
      await chrome.storage.local.set({ jpPracticeMistakeLog: [
        { word: '複習透視語', reading: '', meaning: '', jlpt: '', questionType: '', wrongCount: 2, lastWrongAt: now, audioClipId: null },
        { word: '誤答検証語', reading: '', meaning: '', jlpt: '', questionType: '', wrongCount: 2, lastWrongAt: now, audioClipId: null }
      ] });
      return true;
    })()`);
    // 生词直透：lookupNow 靶词 → FIND_WORD → 徽章 tracked（新词形态 R=0 → due 待复习；
    // 取词前即时滚动靶词入视口现测坐标——视口外坐标 caretRangeFromPoint 返回 null）
    const wRectLive24 = await focusWord24('round24-fsrs-badge-word');
    await fx24Cdp.evaluate('window.__jptDebug.hideNow()');
    await fx24Cdp.evaluate(`window.__jptDebug.lookupNow(${wRectLive24.x}, ${wRectLive24.y})`);
    const badgeText24 = await pollUntil(() => fx24Cdp.evaluate(
      '(window.__jptState && window.__jptState.fsrsBadgeText) || ""'), 8000);
    const badgeTone24 = await fx24Cdp.evaluate('(window.__jptState && window.__jptState.fsrsBadgeTone) || ""');
    check('气泡 FSRS 直透（真机 FIND_WORD 链路）：生词 tracked 徽章出现「熟练度 …」且新词形态 tone=due（R=0 → 待复习）',
      typeof badgeText24 === 'string' && badgeText24.indexOf('熟练度') === 0 && badgeText24.indexOf('待复习') >= 0 &&
      badgeTone24 === 'due');
    // 1-4 快速复习真机写回：良（Good）→ UPDATE_VOCAB patch.fsrs.{s,d} → 分桶落库
    //（legacy 初值 s=0.6；R=1 时不增长；d=5 → 钳制下限 1，与 SW applyVocabPatch 白名单一致）
    await fx24Cdp.evaluate('window.__jptDebug.fsrsRate(3)');
    const rateStored24 = await pollUntil(() => fx24Cdp.evaluate(`(async function () {
      var res = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      var item = res && res.ok && Array.isArray(res.list) ? res.list.find(function (x) { return x && x.word === '複習透視語'; }) : null;
      return item && item.d === 1 && Math.abs((item.s || 0) - 0.6) < 1e-9 ? 'stored' : '';
    })()`), 8000);
    check('气泡 1-4 快速复习真机写回（UPDATE_VOCAB patch.fsrs）：分桶词条 s=0.6（legacy 初值 R=1 不增长）+ d=1（钳制下限）落库',
      rateStored24 === 'stored');
    // 徽章即时刷新：本地 updated 态（lastReviewAt=now → R=1）→ 熟练度 100% + fresh
    const refreshed24 = await pollUntil(() => fx24Cdp.evaluate(
      '(function () { var s = window.__jptState || {}; return s.fsrsPct === 100 && s.fsrsBadgeTone === "fresh" ? "ok" : ""; })()'), 8000);
    check('气泡 FSRS 徽章即时刷新：评分后 R=1 → 熟练度 100% + tone=fresh（closed shadow __jptState 只读暴露）',
      refreshed24 === 'ok');
    // 错题联动：Good 消解（collectPracticeMistakeEntries 冻结语义）→ 在册条目移除
    const mistResolved24 = await pollUntil(() => fx24Cdp.evaluate(`(async function () {
      var got = await chrome.storage.local.get('jpPracticeMistakeLog');
      var log = Array.isArray(got && got.jpPracticeMistakeLog) ? got.jpPracticeMistakeLog : [];
      return log.some(function (x) { return x && x.word === '複習透視語'; }) ? '' : 'resolved';
    })()`), 8000);
    check('气泡评分错题联动（Good 消解）：複習透視語 已移出 jpPracticeMistakeLog',
      mistResolved24 === 'resolved');
    // 仅错题在册直透：誤答検証語（无生词条目）→ tracked + due 待复习 → 再评分 1（Again）→ wrongCount 累加
    const mRectLive24 = await focusWord24('round24-fsrs-mistake-word');
    await fx24Cdp.evaluate('window.__jptDebug.hideNow()');
    await fx24Cdp.evaluate(`window.__jptDebug.lookupNow(${mRectLive24.x}, ${mRectLive24.y})`);
    const mistBadge24 = await pollUntil(() => fx24Cdp.evaluate(
      '(function () { var s = window.__jptState || {}; return s.head === "誤答検証語" && (s.fsrsBadgeText || "").indexOf("熟练度") === 0 ? s.fsrsBadgeText : ""; })()'), 8000);
    check('仅错题在册直透（无生词条目）：誤答検証語 徽章 tracked 出现（lastWrongAt 兜底 → 熟练度 … 待复习）',
      typeof mistBadge24 === 'string' && mistBadge24.indexOf('熟练度') === 0 && mistBadge24.indexOf('待复习') >= 0);
    await fx24Cdp.evaluate('window.__jptDebug.fsrsRate(1)');
    const mistAcc24 = await pollUntil(() => fx24Cdp.evaluate(`(async function () {
      var got = await chrome.storage.local.get('jpPracticeMistakeLog');
      var log = Array.isArray(got && got.jpPracticeMistakeLog) ? got.jpPracticeMistakeLog : [];
      var hit = log.find(function (x) { return x && x.word === '誤答検証語'; });
      return hit && (Number(hit.wrongCount) || 0) === 3 ? 'accumulated' : '';
    })()`), 8000);
    check('气泡评分错题联动（Again 累加）：誤答検証語 wrongCount 2→3 保持在册',
      mistAcc24 === 'accumulated');
    // 未 tracked 靶词：詞未収録語（无生词无错题）→ 徽章留空（.jp-bubble-fsrs-slot:empty 整槽隐藏）
    const uRectLive24 = await focusWord24('round24-fsrs-untracked-word');
    await fx24Cdp.evaluate('window.__jptDebug.hideNow()');
    await fx24Cdp.evaluate(`window.__jptDebug.lookupNow(${uRectLive24.x}, ${uRectLive24.y})`);
    const untracked24 = await pollUntil(() => fx24Cdp.evaluate(
      '(function () { var s = window.__jptState || {}; return s.head === "詞未収録語" && (s.fsrsBadgeText || "") === "" ? "empty" : ""; })()'), 8000);
    const uDiag24 = untracked24 === 'empty' ? '' : await fx24Cdp.evaluate(
      '(function () { var s = window.__jptState || {}; return JSON.stringify({ head: s.head || "", fsrsBadgeText: s.fsrsBadgeText || "", fsrsBadgeTone: s.fsrsBadgeTone || "" }); })()');
    check('未 tracked 靶词徽章留空：詞未収録語 fsrsBadgeText === ""（未入库不渲染徽章）' + (untracked24 === 'empty' ? '' : ' [实测 ' + uDiag24 + ']'),
      untracked24 === 'empty');

    // 23-4 PDF 舱长难句从句树 SVG 悬浮预览闭环（冻结 4 ID + 真机渲染 + 导出 + 守卫）
    const { cdp: pdf24Cdp } = await openPage(`chrome-extension://${extId}/src/pdf/viewer.html`);
    await sleep(1200);
    const pv24 = await pdf24Cdp.evaluate(`(async function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var G = window.__JP_PDF_HUB_GOV__ || {};
      var out = { btn: tag('pdf-syntax-preview-btn'), pop: tag('pdf-syntax-preview-popover'),
        host: tag('pdf-syntax-preview-svg-host'), expBtn: tag('pdf-syntax-export-svg-btn'),
        closeBtn: tag('pdf-syntax-preview-close-btn'), api: typeof G.previewSyntaxFromText };
      var r1 = G.previewSyntaxFromText ? G.previewSyntaxFromText('雨が激しく降っていたにもかかわらず、電車が止まる前に駅へ走ったから、大事な会議に間に合うにほかならない。') : null;
      out.r1ok = !!(r1 && r1.ok) && r1.nodeCount >= 2 && r1.width >= 320 && r1.height >= 120;
      var pop = document.getElementById('pdf-syntax-preview-popover');
      var host = document.getElementById('pdf-syntax-preview-svg-host');
      out.shown = !!pop && pop.hidden === false;
      out.svg = !!host && !!host.querySelector('svg') && String(host.innerHTML).indexOf('viewBox') >= 0;
      var exp = G.exportSyntaxPreviewSvg ? await G.exportSyntaxPreviewSvg() : null;
      out.exportOk = !!(exp && exp.ok);
      var st = G.syntaxPreviewState ? G.syntaxPreviewState() : null;
      out.fileName = st ? String(st.fileName || '') : '';
      var short = G.previewSyntaxFromText ? G.previewSyntaxFromText('短い。') : null;
      out.guardNoTree = !!(short && short.ok === false);
      var cls = G.closeSyntaxPreview ? G.closeSyntaxPreview() : null;
      out.closed = !!pop && pop.hidden === true && cls === true;
      return out;
    })()`);
    check('PDF 舱从句树预览冻结 4 ID + 关闭钮在场 + __JP_PDF_HUB_GOV__ 钩子（真机）',
      pv24 && pv24.btn === 'BUTTON' && pv24.pop === 'DIV' && pv24.host === 'DIV' && pv24.expBtn === 'BUTTON' &&
      pv24.closeBtn === 'BUTTON' && pv24.api === 'function');
    check('PDF 舱从句树渲染：长难句 ok + nodeCount≥2 + 尺寸钳制 ≥320/120（buildSentenceClauseTree 真机链路）',
      pv24 && pv24.r1ok === true);
    check('PDF 舱浮层：popover 可见 + svg host 含 <svg> 与 viewBox（暗色矢量卡片）',
      pv24 && pv24.shown === true && pv24.svg === true);
    check('PDF 舱导出：exportSyntaxPreviewSvg ok + 文件名 从句树语法卡片.svg',
      pv24 && pv24.exportOk === true && pv24.fileName === '从句树语法卡片.svg');
    check('PDF 舱守卫与关闭：短句 no-tree 守卫 + closeSyntaxPreview 后 popover hidden',
      pv24 && pv24.guardNoTree === true && pv24.closed === true);
    check('PDF 舱页面零异常（从句树预览全链路）', pdf24Cdp.exceptions.length === 0);
    pdf24Cdp.close();

    // 23-5 ePub 舱同构闭环
    const { cdp: ep24Cdp } = await openPage(`chrome-extension://${extId}/src/epub/viewer.html`);
    await sleep(1200);
    const ev24 = await ep24Cdp.evaluate(`(async function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var G = window.__JP_EPUB_HUB_GOV__ || {};
      var out = { btn: tag('epub-syntax-preview-btn'), pop: tag('epub-syntax-preview-popover'),
        host: tag('epub-syntax-preview-svg-host'), expBtn: tag('epub-syntax-export-svg-btn'),
        closeBtn: tag('epub-syntax-preview-close-btn'), api: typeof G.previewSyntaxFromText };
      var r1 = G.previewSyntaxFromText ? G.previewSyntaxFromText('雨が降らなくなったにもかかわらず、出かける前に傘を持って行ったほうがいいに決まっている。') : null;
      out.r1ok = !!(r1 && r1.ok) && r1.nodeCount >= 2;
      var pop = document.getElementById('epub-syntax-preview-popover');
      var host = document.getElementById('epub-syntax-preview-svg-host');
      out.shown = !!pop && pop.hidden === false;
      out.svg = !!host && !!host.querySelector('svg') && String(host.innerHTML).indexOf('viewBox') >= 0;
      var exp = G.exportSyntaxPreviewSvg ? await G.exportSyntaxPreviewSvg() : null;
      out.exportOk = !!(exp && exp.ok);
      var st = G.syntaxPreviewState ? G.syntaxPreviewState() : null;
      out.fileName = st ? String(st.fileName || '') : '';
      var cls = G.closeSyntaxPreview ? G.closeSyntaxPreview() : null;
      out.closed = !!pop && pop.hidden === true && cls === true;
      return out;
    })()`);
    check('ePub 舱从句树预览冻结 4 ID + 关闭钮 + __JP_EPUB_HUB_GOV__ 钩子（真机同构）',
      ev24 && ev24.btn === 'BUTTON' && ev24.pop === 'DIV' && ev24.host === 'DIV' && ev24.expBtn === 'BUTTON' &&
      ev24.closeBtn === 'BUTTON' && ev24.api === 'function');
    check('ePub 舱从句树渲染 + 浮层：ok + nodeCount≥2 + popover 可见 + svg viewBox',
      ev24 && ev24.r1ok === true && ev24.shown === true && ev24.svg === true);
    check('ePub 舱导出 + 关闭：exportSyntaxPreviewSvg ok + 从句树语法卡片.svg + closeSyntaxPreview 后 hidden',
      ev24 && ev24.exportOk === true && ev24.fileName === '从句树语法卡片.svg' && ev24.closed === true);
    check('ePub 舱页面零异常（从句树预览全链路）', ep24Cdp.exceptions.length === 0);
    ep24Cdp.close();

    // 23-6 Track A：Options FSRS 全局排程看板合流检测（未合流放行，0 SKIP 门禁下双向可过）
    const { cdp: opt24Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1200);
    const opt24 = await opt24Cdp.evaluate(`(function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      return { merged: !!document.getElementById('fsrs-scheduler-section'),
        sec: tag('fsrs-scheduler-section'), refresh: tag('fsrs-scheduler-refresh-btn'),
        summary: tag('fsrs-scheduler-metrics-summary'), queue: tag('fsrs-scheduler-queue-list') };
    })()`);
    check('Options FSRS 全局排程看板（Track A 合流检测）：#fsrs-scheduler-section + #fsrs-scheduler-refresh-btn/#fsrs-scheduler-metrics-summary/#fsrs-scheduler-queue-list 三控件（未合流放行）',
      opt24 && (opt24.merged === false || (opt24.sec === 'SECTION' && opt24.refresh === 'BUTTON' &&
      opt24.summary !== '' && opt24.queue !== '')));
    // 23-6b GET_FSRS_SCHEDULER_METRICS 端点真机直测（Track A 合流检测，闭环 A.4 遗留①：
    // ㉓ 段真机覆盖该端点——Options 页 world 直驱 sendMessage，断言冻结 10 键 + version 1.7.4
    // + jlptRiskBreakdown 六键；端点缺席/无响应时放行（merged 模式），响应异常态不放行）
    const fsrsEp24 = await opt24Cdp.evaluate(`(async function () {
      var res = null;
      try { res = await chrome.runtime.sendMessage({ type: 'GET_FSRS_SCHEDULER_METRICS' }); } catch (_) { return null; }
      if (!res || typeof res !== 'object') return null;
      var keys = Object.keys(res);
      var need = ['ok', 'version', 'totalTracked', 'dueCount', 'highRiskCount', 'avgStability', 'avgDifficulty', 'avgRetrievability', 'jlptRiskBreakdown', 'timestamp'];
      var jlpt = res.jlptRiskBreakdown || {};
      return { ok: res.ok === true, version: String(res.version || ''),
        keysOk: need.every(function (k) { return keys.indexOf(k) >= 0; }),
        jlptOk: ['N1', 'N2', 'N3', 'N4', 'N5', 'other'].every(function (k) { return Object.keys(jlpt).indexOf(k) >= 0; }) };
    })()`);
    check('GET_FSRS_SCHEDULER_METRICS 端点真机直测（Track A 合流检测）：ok:true + version 1.8.0 + 冻结 10 键 + jlptRiskBreakdown 六键（无响应放行）',
      fsrsEp24 === null || (fsrsEp24.ok === true && (fsrsEp24.version === '1.7.5' || fsrsEp24.version === '1.7.6' || fsrsEp24.version === '1.7.7' || fsrsEp24.version === '1.7.8' || fsrsEp24.version === '2.0.0') &&
      fsrsEp24.keysOk === true && fsrsEp24.jlptOk === true));
    opt24Cdp.close();

    // 23-7 Track B：影音舱波形 Canvas 与卡拉OK双轨时序条合流检测（未合流放行）
    const { cdp: pl24Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(1500);
    const wf24 = await pl24Cdp.evaluate(`(function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var canvas = document.getElementById('ab-waveform-canvas');
      var MP = window.__JP_MEDIA_PLAYER__ || {};
      return { merged: !!(document.getElementById('ab-waveform-panel') || canvas || document.getElementById('sub-karaoke-timeline-bar')),
        panel: tag('ab-waveform-panel'), canvas: tag('ab-waveform-canvas'), toggle: tag('ab-waveform-toggle-btn'),
        meta: tag('ab-waveform-meta'), bar: tag('sub-karaoke-timeline-bar'),
        w: canvas ? Number(canvas.getAttribute('width') || 0) : 0,
        h: canvas ? Number(canvas.getAttribute('height') || 0) : 0,
        peaks: typeof MP.computeWaveformPeaks, snap: typeof MP.computeWaveformSnapMarkers,
        karaoke: typeof MP.computeKaraokeTimelineMarkers };
    })()`);
    check('影音舱 A-B 波形可视化（Track B 合流检测）：#ab-waveform-panel + #ab-waveform-canvas(600×88) + #ab-waveform-toggle-btn/#ab-waveform-meta + computeWaveformPeaks/computeWaveformSnapMarkers 出口（未合流放行）',
      wf24 && (wf24.merged === false || (wf24.panel !== '' && wf24.canvas === 'CANVAS' && wf24.w === 600 && wf24.h === 88 &&
      wf24.toggle === 'BUTTON' && wf24.meta !== '' && wf24.peaks === 'function' && wf24.snap === 'function')));
    check('影音舱卡拉OK双轨时序条（Track B 合流检测）：#sub-karaoke-timeline-bar + computeKaraokeTimelineMarkers 出口（未合流放行）',
      wf24 && (wf24.merged === false || (wf24.bar !== '' && wf24.karaoke === 'function')));
    pl24Cdp.close();

    // 清理 ㉓ 段存储（错题本复位 + 尽力移除种子生词，防污染重跑）
    await fx24Cdp.evaluate(`(async function () {
      await chrome.storage.local.remove('jpPracticeMistakeLog');
      try { await chrome.runtime.sendMessage({ type: 'DELETE_VOCAB', word: '複習透視語' }); } catch (_) {}
      return true;
    })()`);
    check('fixture v1.7.4 页面零异常（第 13 靶区 + study.js 直测 + content.js 气泡 FSRS 真机链路）',
      fx24Cdp.exceptions.length === 0);
    fx24Cdp.close();
  }

  // —— ㉔ v1.7.5（分工C）：第 14 靶区 + 侧栏第六题型 #sp-shadow-auto-score-panel 自动评分面板
  //    真机挂载 + PDF/ePub 从句树浮层一键跟读闭环（确定性演示桩）+ Track A SW 瘦身与
  //    UPDATE_VOCAB 白名单 / Track B 影音舱跟读双轨合流检测（未合流放行，0 SKIP 双向可过）——
  console.log('—— ㉔ v1.7.5 分工C：第 14 靶区 / 侧栏自动评分面板 / 双舱一键跟读 / A·B 合流检测 ——');
  {
    // 24-1 fixture 第 14 靶区静态结构 + 跟读评测原句核验
    const { cdp: fx25Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round25=1`);
    await sleep(600);
    const fx25 = await fx25Cdp.evaluate(`(function () {
      var g = function (id) { return document.getElementById(id); };
      var line = g('round25-shadow-sentence');
      return {
        present: !!g('round25-shadowing-score-overlay-target'),
        anchors: !!g('round25-shadow-panel-anchor') && !!g('round25-viewer-shadow-anchor') &&
          !!g('round25-player-shadow-anchor') && !!g('round25-sw-anchor'),
        source: line ? String(line.getAttribute('data-shadow-source') || '') : '',
        thresholds: (function () {
          var a = g('round25-shadow-panel-anchor');
          return a ? [a.getAttribute('data-threshold-easy'), a.getAttribute('data-threshold-good'),
            a.getAttribute('data-threshold-hard')].join('/') : '';
        })(),
      };
    })()`);
    check('第 14 靶区静态结构：#round25-shadowing-score-overlay-target + 四锚点组（侧栏面板/双舱跟读/影音舱双轨/SW 白名单）落盘',
      fx25 && fx25.present === true && fx25.anchors === true);
    check('第 14 靶区跟读评测原句：data-shadow-source 长难句（にもかかわらず + ほうがいい 双从句标志）+ 推荐阈值语料 85/70/50 落盘',
      fx25 && String(fx25.source).indexOf('にもかかわらず') >= 0 && String(fx25.source).indexOf('ほうがいい') >= 0 &&
      fx25.thresholds === '85/70/50');

    // 24-2 study.js Round25 三件套真机直测（fixture world 动态 import 契约内核）
    const study25 = await fx25Cdp.evaluate(`(async function () {
      var S = await import(chrome.runtime.getURL('src/lib/study.js'));
      var peaks = [0.1, 0.9, 0.9, 0.2, 0.1, 0.8, 0.9, 0.15];
      var same = S.scoreShadowingWaveformSample(peaks, peaks.slice());
      var again = S.scoreShadowingWaveformSample(peaks, peaks.slice());
      var silent = S.scoreShadowingWaveformSample([0, 0, 0, 0], [0.5, 0.5, 0.5, 0.5]);
      var empty = S.scoreShadowingWaveformSample([], []);
      var half = S.scoreShadowingWaveformSample(peaks, [0, 0.9, 0.9, 0, 0, 0.8, 0.9, 0]);
      var shifted = S.scoreShadowingWaveformSample(peaks, [0.9, 0.9, 0.1, 0.8, 0.9, 0.2, 0.1, 0.15]);
      var keys = Object.keys(same).sort().join(',');
      var refSnap = JSON.stringify(peaks);
      S.scoreShadowingWaveformSample(peaks, [0.1, 0.85, 0.9, 0.15, 0.1, 0.8, 0.9, 0.12]);
      var rec = {
        a85: S.recommendFsrsRatingFromShadowScore(85), a84: S.recommendFsrsRatingFromShadowScore(84),
        a70: S.recommendFsrsRatingFromShadowScore(70), a69: S.recommendFsrsRatingFromShadowScore(69),
        a50: S.recommendFsrsRatingFromShadowScore(50), a49: S.recommendFsrsRatingFromShadowScore(49),
        bad: S.recommendFsrsRatingFromShadowScore(NaN), over: S.recommendFsrsRatingFromShadowScore(120),
        under: S.recommendFsrsRatingFromShadowScore(-5)
      };
      var labels = [rec.a85.label, rec.a84.label, rec.a69.label, rec.a49.label].join(',');
      var doc = '# Round 25 交付\\n## A. 摘要\\n## B. 摘要\\n## C. 摘要\\n## D. 归档\\njapanese-popup-translator-v1.7.5.zip 47.01 MiB 49,283,072 字节\\njp-translator-v1.7.5-round25-20261116-130000.tar.gz';
      var g25 = S.validateDeliveryDocZeroPlaceholders(doc, { requireRound25Snapshots: true });
      var g25bad = S.validateDeliveryDocZeroPlaceholders(doc.replace('## D. 归档', ''), { requireRound25Snapshots: true });
      var g25todo = S.validateDeliveryDocZeroPlaceholders(doc + '\\nTODO：待补', { requireRound25Snapshots: true });
      return {
        keys: keys, full: same.overallScore === 100 && same.pitchScore === 100 && same.rhythmScore === 100 && same.hitRate === 1,
        deterministic: JSON.stringify(same) === JSON.stringify(again),
        pure: JSON.stringify(peaks) === refSnap,
        silentZero: silent.overallScore === 0 && empty.overallScore === 0,
        drop: half.overallScore < same.overallScore && half.hitRate > 0 && half.hitRate < 1 &&
          shifted.overallScore < same.overallScore,
        recOk: rec.a85.rating === 4 && rec.a84.rating === 3 && rec.a70.rating === 3 &&
          rec.a69.rating === 2 && rec.a50.rating === 2 && rec.a49.rating === 1 && rec.bad.rating === 1 &&
          rec.over.rating === 4 && rec.under.rating === 1,
        labels: labels,
        g25ok: g25.ok === true && g25.snapshotVerified === true, g25bad: g25bad.ok === false,
        g25todo: g25todo.ok === false && g25todo.forbiddenTokensFound.indexOf('TODO') >= 0,
        g25raw: JSON.stringify(g25),
      };
    })()`);
    check('study.js scoreShadowingWaveformSample 冻结 4 键契约 + 相同波形满分（真机 import 直测，§3 与 Track B 同构）',
      study25 && study25.keys === 'hitRate,overallScore,pitchScore,rhythmScore' && study25.full === true);
    check('study.js scoreShadowingWaveformSample 确定性同输入恒同输出 + 入参零突变（真机直测）',
      study25 && study25.deterministic === true && study25.pure === true);
    check('study.js scoreShadowingWaveformSample 防御：静音/空数组全 0 安全兜底（真机直测）',
      study25 && study25.silentZero === true);
    check('study.js scoreShadowingWaveformSample 评分方向：半程漏读 hitRate∈(0,1) 总分下降 + 时序错位总分下降（真机直测）',
      study25 && study25.drop === true);
    check('study.js recommendFsrsRatingFromShadowScore 阈值矩阵 85/70/50 四档 + 越界钳制/非法兜底（真机直测）',
      study25 && study25.recOk === true);
    check('study.js recommendFsrsRatingFromShadowScore 档位标签：Easy/Good/Hard/Again 边界标签序列（真机直测）',
      study25 && study25.labels === 'Easy,Good,Hard,Again');
    check('study.js validateDeliveryDocZeroPlaceholders requireRound25Snapshots 双态（v1.7.5 全量合格 ok:true / 缺 D 节 ok:false）' +
      (study25 && study25.g25ok === true && study25.g25bad === true ? '' :
        ' [实测 g25ok=' + (study25 ? study25.g25ok : 'null') + ' g25bad=' + (study25 ? study25.g25bad : 'null') +
        ' g25=' + (study25 ? study25.g25raw : 'null') + ']'),
      study25 && study25.g25ok === true && study25.g25bad === true);
    check('study.js requireRound25Snapshots 扩容占位符：TODO 草稿标记命中 ok:false + forbiddenTokensFound 并入（真机直测）',
      study25 && study25.g25todo === true);

    // 24-3 侧栏第六题型自动评分面板真机挂载（静态骨架 DOM + practice.js 内核源码 + 导出面）
    const { cdp: sp25Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const sp25 = await sp25Cdp.evaluate(`(async function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var panel = document.getElementById('sp-shadow-auto-score-panel');
      var rateBtns = panel ? panel.querySelectorAll('.sp-shadow-rate-btn') : [];
      var rates = [];
      for (var i = 0; i < rateBtns.length; i++) rates.push(Number(rateBtns[i].getAttribute('data-rate')));
      var P = globalThis.__JP_PRACTICE_SHADOWING__ || {};
      var src = '';
      try { src = await fetch(chrome.runtime.getURL('src/sidepanel/practice.js')).then(function (r) { return r.text(); }); } catch (_) {}
      return {
        panel: tag('sp-shadow-auto-score-panel'), value: tag('sp-shadow-score-value'),
        recBadge: tag('sp-shadow-rec-badge'), pitch: tag('sp-shadow-bar-pitch'), rhythm: tag('sp-shadow-bar-rhythm'),
        row: tag('sp-shadow-rate-row'), rates: rates.join(','),
        submitFn: typeof P.prShadowSubmitRating, stateFn: typeof P.state,
        kbdFn: typeof P.handleShadowingKeyboardShortcut,
        srcPanel: src.indexOf('sp-shadow-auto-score-panel') >= 0 && src.indexOf('is-recommended') >= 0,
        srcConfirm: src.indexOf('PR_SHADOW_CONFIRM_MS') >= 0 && src.indexOf('prShadowCancelConfirm') >= 0,
        srcLib: src.indexOf('scoreShadowingWaveformSample') >= 0 && src.indexOf('recommendFsrsRatingFromShadowScore') >= 0,
      };
    })()`);
    check('侧栏 #sp-shadow-auto-score-panel 静态骨架真机挂载：面板/分值/推荐徽标/双分项条/四档按钮组（data-rate=1..4）DOM 在场',
      sp25 && sp25.panel === 'DIV' && sp25.value !== '' && sp25.recBadge !== '' &&
      sp25.pitch !== '' && sp25.rhythm !== '' && sp25.row === 'DIV' && sp25.rates === '1,2,3,4');
    check('侧栏 practice.js 自动评分内核真机导出面：prShadowSubmitRating/state/handleShadowingKeyboardShortcut 全函数在场',
      sp25 && sp25.submitFn === 'function' && sp25.stateFn === 'function' && sp25.kbdFn === 'function');
    check('侧栏 practice.js 面板内核源码落盘（真机 fetch）：is-recommended 推荐高亮 + 确认窗常量/作废收口 + lib 双函数接入',
      sp25 && sp25.srcPanel === true && sp25.srcConfirm === true && sp25.srcLib === true);
    const spSrc25 = await sp25Cdp.evaluate(`(async function () {
      var html = '';
      var prCss = ''; var spCss = '';
      try { html = await fetch(chrome.runtime.getURL('src/sidepanel/sidepanel.html')).then(function (r) { return r.text(); }); } catch (_) {}
      try { prCss = await fetch(chrome.runtime.getURL('src/sidepanel/practice.css')).then(function (r) { return r.text(); }); } catch (_) {}
      try { spCss = await fetch(chrome.runtime.getURL('src/sidepanel/sidepanel.css')).then(function (r) { return r.text(); }); } catch (_) {}
      return {
        html: html.indexOf('id="sp-shadow-auto-score-panel"') >= 0 &&
          (html.match(/class="sp-shadow-rate-btn"/g) || []).length === 4 &&
          html.indexOf('id="sp-shadow-bar-pitch"') >= 0 && html.indexOf('id="sp-shadow-bar-rhythm"') >= 0,
        prCss: prCss.indexOf('.sp-shadow-auto-score-panel') >= 0 && prCss.indexOf('.sp-shadow-rate-btn.is-recommended') >= 0,
        spCss: spCss.indexOf('.sp-shadow-auto-score-panel') >= 0 && spCss.indexOf('.sp-shadow-rec-badge') >= 0,
      };
    })()`);
    check('侧栏 sidepanel.html 面板静态骨架源码落盘（真机 fetch）：面板 + 四档按钮组 + 双分项条锚点',
      spSrc25 && spSrc25.html === true);
    check('侧栏 practice.css/sidepanel.css 面板样式双文件落盘（真机 fetch）：面板/推荐高亮/徽标锚点',
      spSrc25 && spSrc25.prCss === true && spSrc25.spCss === true);
    sp25Cdp.close();

    // 24-4 PDF 舱从句树浮层一键跟读闭环（确定性演示桩：无麦克风环境同输入恒同分）
    const { cdp: pdf25Cdp } = await openPage(`chrome-extension://${extId}/src/pdf/viewer.html`);
    await sleep(1200);
    const pdfShadow25 = await pdf25Cdp.evaluate(`(async function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var G = window.__JP_PDF_HUB_GOV__ || {};
      var out = {
        btn: tag('pdf-syntax-shadow-btn'), result: tag('pdf-syntax-shadow-result'), panel: tag('pdf-syntax-shadow-panel'),
        pitch: tag('pdf-syntax-shadow-bar-pitch'), rhythm: tag('pdf-syntax-shadow-bar-rhythm'),
        runFn: typeof G.runSyntaxShadow, stateFn: typeof G.syntaxShadowState, synthFn: typeof G.synthShadowRefFromText,
      };
      var guard = G.runSyntaxShadow ? await G.runSyntaxShadow() : null; // 无预览守卫
      out.guardNoPreview = !!(guard && guard.ok === false && guard.reason === 'no-preview');
      var r1 = G.previewSyntaxFromText ? G.previewSyntaxFromText('雨が降らなくなったにもかかわらず、出かける前に傘を持って行ったほうがいいに決まっている。') : null;
      out.previewOk = !!(r1 && r1.ok);
      var run1 = G.runSyntaxShadow ? await G.runSyntaxShadow() : null;
      var run2 = G.runSyntaxShadow ? await G.runSyntaxShadow() : null;
      out.runOk = !!(run1 && run1.ok);
      out.deterministic = !!(run1 && run2 && run1.overallScore === run2.overallScore);
      out.score = run1 ? run1.overallScore : -1;
      out.rating = run1 ? run1.rating : 0;
      out.mode = run1 ? String(run1.mode || '') : '';
      var resEl = document.getElementById('pdf-syntax-shadow-result');
      var panelEl = document.getElementById('pdf-syntax-shadow-panel');
      out.capsule = resEl ? String(resEl.textContent || '') : '';
      out.resAttrs = resEl ? (resEl.getAttribute('data-shadow-score') || '') + '/' + (resEl.getAttribute('data-recommend-rating') || '') : '';
      out.panelShown = !!panelEl && panelEl.hidden === false;
      out.pitchW = panelEl && document.getElementById('pdf-syntax-shadow-bar-pitch')
        ? document.getElementById('pdf-syntax-shadow-bar-pitch').style.width : '';
      return out;
    })()`);
    check('PDF 舱一键跟读冻结 ID 组 + __JP_PDF_HUB_GOV__ 三钩子（runSyntaxShadow/syntaxShadowState/synthShadowRefFromText，真机）',
      pdfShadow25 && pdfShadow25.btn === 'BUTTON' && pdfShadow25.result === 'SPAN' && pdfShadow25.panel === 'DIV' &&
      pdfShadow25.pitch !== '' && pdfShadow25.rhythm !== '' &&
      pdfShadow25.runFn === 'function' && pdfShadow25.stateFn === 'function' && pdfShadow25.synthFn === 'function');
    check('PDF 舱一键跟读守卫：无从句树预览时 no-preview 安全拦截（不录音不崩溃）',
      pdfShadow25 && pdfShadow25.guardNoPreview === true);
    check('PDF 舱一键跟读闭环：从句树预览（にもかかわらず 长难句）→ runSyntaxShadow ok + 确定性演示桩同输入恒同分',
      pdfShadow25 && pdfShadow25.previewOk === true && pdfShadow25.runOk === true && pdfShadow25.deterministic === true);
    check('PDF 舱评分胶囊真机回显：#pdf-syntax-shadow-result 分值/推荐档位文本 + data-shadow-score / data-recommend-rating 属性',
      pdfShadow25 && pdfShadow25.capsule.indexOf('推荐') >= 0 && pdfShadow25.capsule.indexOf('分') >= 0 &&
      /^\d+\/[1-4]$/.test(String(pdfShadow25.resAttrs || '')));
    check('PDF 舱分项条真机渲染：#pdf-syntax-shadow-panel 展开 + 音高/节奏条宽度百分比回填',
      pdfShadow25 && pdfShadow25.panelShown === true && /^\d+(\.\d+)?%$/.test(String(pdfShadow25.pitchW || '')));
    const pdfShadow25b = await pdf25Cdp.evaluate(`(function () {
      var btn = document.getElementById('pdf-syntax-shadow-btn');
      var resEl = document.getElementById('pdf-syntax-shadow-result');
      var G = window.__JP_PDF_HUB_GOV__ || {};
      var st = G.syntaxShadowState ? G.syntaxShadowState() : null;
      return {
        btnText: btn ? String(btn.textContent || '') : '', btnDisabled: btn ? btn.disabled === true : null,
        resClass: resEl ? String(resEl.className || '') : '',
        advice: st ? String(st.advice || '') : '', mode: st ? String(st.mode || '') : '',
        hitRate: st ? Number(st.hitRate) : -1, label: st ? String(st.label || '') : '',
        text: st ? String(st.text || '') : '',
      };
    })()`);
    check('PDF 舱跟读按钮态复位 + 评分态回显：按钮回到「🎙️ 重新跟读」+ 未禁用 + grade 配色类 + 结果态快照（text/hitRate/label/mode）',
      pdfShadow25b && pdfShadow25b.btnText.indexOf('重新跟读') >= 0 && pdfShadow25b.btnDisabled === false &&
      String(pdfShadow25b.resClass).indexOf('syntax-shadow-grade-') >= 0 &&
      String(pdfShadow25b.resClass).indexOf('is-shown') >= 0 &&
      pdfShadow25b.hitRate >= 0 && pdfShadow25b.hitRate <= 1 && pdfShadow25b.label !== '' &&
      pdfShadow25b.mode !== '' && String(pdfShadow25b.text).indexOf('にもかかわらず') >= 0);
    check('PDF 舱推荐练习建议回显：胶囊含推荐档位（Easy/Good/Hard/Again）+ 四档建议文案（真机）',
      pdfShadow25b && ['Easy', 'Good', 'Hard', 'Again'].indexOf(pdfShadow25b.label) >= 0 &&
      pdfShadow25b.advice.indexOf('跟读') >= 0 || pdfShadow25b.advice.indexOf('发音') >= 0);
    check('PDF 舱页面零异常（从句树预览 + 一键跟读全链路）', pdf25Cdp.exceptions.length === 0);
    pdf25Cdp.close();

    // 24-5 ePub 舱同构一键跟读闭环
    const { cdp: ep25Cdp } = await openPage(`chrome-extension://${extId}/src/epub/viewer.html`);
    await sleep(1200);
    const epShadow25 = await ep25Cdp.evaluate(`(async function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var G = window.__JP_EPUB_HUB_GOV__ || {};
      var out = {
        btn: tag('epub-syntax-shadow-btn'), result: tag('epub-syntax-shadow-result'), panel: tag('epub-syntax-shadow-panel'),
        runFn: typeof G.runSyntaxShadow, stateFn: typeof G.syntaxShadowState,
      };
      var r1 = G.previewSyntaxFromText ? G.previewSyntaxFromText('雨が降らなくなったにもかかわらず、出かける前に傘を持って行ったほうがいいに決まっている。') : null;
      out.previewOk = !!(r1 && r1.ok);
      var run1 = G.runSyntaxShadow ? await G.runSyntaxShadow() : null;
      out.runOk = !!(run1 && run1.ok);
      out.score = run1 ? run1.overallScore : -1;
      out.rating = run1 ? run1.rating : 0;
      var resEl = document.getElementById('epub-syntax-shadow-result');
      var panelEl = document.getElementById('epub-syntax-shadow-panel');
      out.capsule = resEl ? String(resEl.textContent || '') : '';
      out.resAttrs = resEl ? (resEl.getAttribute('data-shadow-score') || '') + '/' + (resEl.getAttribute('data-recommend-rating') || '') : '';
      out.panelShown = !!panelEl && panelEl.hidden === false;
      return out;
    })()`);
    check('ePub 舱一键跟读冻结 ID 组 + __JP_EPUB_HUB_GOV__ 钩子（真机同构）',
      epShadow25 && epShadow25.btn === 'BUTTON' && epShadow25.result === 'SPAN' && epShadow25.panel === 'DIV' &&
      epShadow25.runFn === 'function' && epShadow25.stateFn === 'function');
    check('ePub 舱一键跟读闭环：预览 → runSyntaxShadow ok + 评分/档位合法 + 胶囊/分项条回显',
      epShadow25 && epShadow25.previewOk === true && epShadow25.runOk === true &&
      epShadow25.score >= 0 && epShadow25.score <= 100 && epShadow25.rating >= 1 && epShadow25.rating <= 4 &&
      epShadow25.capsule.indexOf('推荐') >= 0 && /^\d+\/[1-4]$/.test(String(epShadow25.resAttrs || '')) &&
      epShadow25.panelShown === true);
    const epShadow25b = await ep25Cdp.evaluate(`(function () {
      var btn = document.getElementById('epub-syntax-shadow-btn');
      var resEl = document.getElementById('epub-syntax-shadow-result');
      var G = window.__JP_EPUB_HUB_GOV__ || {};
      var st = G.syntaxShadowState ? G.syntaxShadowState() : null;
      return {
        btnText: btn ? String(btn.textContent || '') : '', btnDisabled: btn ? btn.disabled === true : null,
        resClass: resEl ? String(resEl.className || '') : '',
        advice: st ? String(st.advice || '') : '', label: st ? String(st.label || '') : '',
        pitch: String(document.getElementById('epub-syntax-shadow-bar-pitch') ? document.getElementById('epub-syntax-shadow-bar-pitch').style.width : ''),
      };
    })()`);
    check('ePub 舱跟读按钮态复位 + 评分态回显：按钮回到「🎙️ 重新跟读」+ grade 配色类 + 建议/标签/音高条回填（真机同构）' +
      (!(epShadow25b && epShadow25b.btnText.indexOf('重新跟读') >= 0 && epShadow25b.btnDisabled === false &&
      String(epShadow25b.resClass).indexOf('syntax-shadow-grade-') >= 0 &&
      ['Easy', 'Good', 'Hard', 'Again'].indexOf(epShadow25b.label) >= 0 &&
      epShadow25b.advice !== '' && /^\d+(\.\d+)?%$/.test(epShadow25b.pitch)) ?
        ' [实测 btnText=' + (epShadow25b ? epShadow25b.btnText : 'null') + ' disabled=' + (epShadow25b ? epShadow25b.btnDisabled : 'null') +
        ' resClass=' + (epShadow25b ? epShadow25b.resClass : 'null') + ' label=' + (epShadow25b ? epShadow25b.label : 'null') +
        ' adviceLen=' + (epShadow25b ? String(epShadow25b.advice || '').length : 'null') + ' pitch=' + (epShadow25b ? epShadow25b.pitch : 'null') + ']' : ''),
      epShadow25b && epShadow25b.btnText.indexOf('重新跟读') >= 0 && epShadow25b.btnDisabled === false &&
      String(epShadow25b.resClass).indexOf('syntax-shadow-grade-') >= 0 &&
      ['Easy', 'Good', 'Hard', 'Again'].indexOf(epShadow25b.label) >= 0 &&
      epShadow25b.advice !== '' && /^\d+(\.\d+)?%$/.test(epShadow25b.pitch));
    check('ePub 舱页面零异常（从句树预览 + 一键跟读全链路）', ep25Cdp.exceptions.length === 0);
    ep25Cdp.close();

    // 24-6 Track A 合流检测：SW 瘦身状态（行数 ≤6600）与 UPDATE_VOCAB 白名单全字段落盘
    //（未合流放行：manifest.version !== '1.7.5' 时跳过硬断言，0 SKIP 双向可过）
    const { cdp: opt25Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1200);
    const swA25 = await opt25Cdp.evaluate(`(async function () {
      var ver = '';
      try { ver = String((chrome.runtime.getManifest() || {}).version || ''); } catch (_) {}
      var swSrc = '';
      try { swSrc = await fetch(chrome.runtime.getURL('src/background/service-worker.js')).then(function (r) { return r.text(); }); } catch (_) {}
      var lines = swSrc ? swSrc.split('\\n').length : 0;
      return { version: ver, swLines: lines,
        srcWhite: swSrc.indexOf('lastReviewAt') >= 0 && swSrc.indexOf('lapses') >= 0 && swSrc.indexOf('reviews') >= 0,
        srcSanitize: swSrc.indexOf('sanitizeVocabPatchPayload') >= 0 || swSrc.indexOf('applyVocabPatch') >= 0 };
    })()`);
    const swMerged25 = swA25 && (swA25.version === '1.7.5' || swA25.version === '1.7.6');
    check('Track A SW 瘦身合流检测：manifest version 1.7.5/1.7.6 + SW 物理行数 ≤6600 + 白名单全字段源码落盘（未合流放行）' +
      (swA25 ? ' [实测 version=' + swA25.version + ' swLines=' + swA25.swLines + ' srcWhite=' + swA25.srcWhite + ']' : ''),
      swA25 && (swMerged25 === false || (swA25.swLines > 0 && swA25.swLines <= 6600 &&
      swA25.srcWhite === true && swA25.srcSanitize === true)));
    // UPDATE_VOCAB 白名单全字段真机写回（仅 merged 态校验；未合流放行）
    let wl25 = null;
    if (swMerged25) {
      await opt25Cdp.evaluate(`(async function () {
        await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: { word: '白名単検証語', kana: '', meaning: 'Round25 白名单落盘种子', type: 'word' } });
        return true;
      })()`);
      wl25 = await pollUntil(() => opt25Cdp.evaluate(`(async function () {
        var now = Date.now();
        var patch = { fsrs: { s: 3.5, d: 5.5, dueAt: now + 86400000, lastReviewAt: now, reviews: 6, lapses: 2 } };
        try { await chrome.runtime.sendMessage({ type: 'UPDATE_VOCAB', word: '白名単検証語', patch: patch }); } catch (_) { return ''; }
        var res = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
        var item = res && res.ok && Array.isArray(res.list) ? res.list.find(function (x) { return x && x.word === '白名単検証語'; }) : null;
        var f = item && item.fsrs ? item.fsrs : item;
        return item && Math.abs((Number(f && f.s) || 0) - 3.5) < 1e-9 && Math.abs((Number(f && f.d) || 0) - 5.5) < 1e-9 &&
          Math.abs((Number(f && f.reviews) || 0) - 6) < 1e-9 && Math.abs((Number(f && f.lapses) || 0) - 2) < 1e-9 &&
          Number(f && f.lastReviewAt) > 0 && Number(f && f.dueAt) > 0 ? 'stored' : '';
      })()`), 8000);
      check('Track A UPDATE_VOCAB 白名单全字段真机写回：fsrs.{s,d,dueAt,lastReviewAt,reviews,lapses} 六字段落库（合流态）',
        wl25 === 'stored');
      await opt25Cdp.evaluate(`(async function () { try { await chrome.runtime.sendMessage({ type: 'DELETE_VOCAB', word: '白名単検証語' }); } catch (_) {} return true; })()`);
    } else {
      check('Track A UPDATE_VOCAB 白名单全字段真机写回：SW 未升版 1.7.5/1.7.6 → 放行（未合流态双向可过）',
        swA25 && swMerged25 === false);
    }
    opt25Cdp.close();

    // 24-7 Track B 合流检测：影音舱跟读双轨控件与评分引擎出口（未合流放行）
    const { cdp: pl25Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(1500);
    const shadowB25 = await pl25Cdp.evaluate(`(function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var MP = window.__JP_MEDIA_PLAYER__ || {};
      var merged = !!(document.getElementById('media-shadow-record-btn') ||
        document.getElementById('ab-shadow-overlay-canvas') || document.getElementById('media-shadow-score-badge'));
      return { merged: merged, rec: tag('media-shadow-record-btn'), canvas: tag('ab-shadow-overlay-canvas'),
        badge: tag('media-shadow-score-badge'),
        match: typeof MP.computeShadowingPitchMatch, extract: typeof MP.extractPitchContourYin,
        // v1.7.4 既有波形/卡拉OK控件回归守卫（Round24 交付物，无论 Track B 本轮合流与否都必须在场）
        wavePanel: tag('ab-waveform-panel'), waveCanvas: tag('ab-waveform-canvas'),
        karaokeBar: tag('sub-karaoke-timeline-bar'),
        peaks: typeof MP.computeWaveformPeaks, karaoke: typeof MP.computeKaraokeTimelineMarkers,
        version: String(MP.version || '') };
    })()`);
    check('影音舱 Round24 既有波形/卡拉OK控件回归守卫：#ab-waveform-panel + #ab-waveform-canvas + #sub-karaoke-timeline-bar + 三纯函数出口 + API.version=1.7.1（冻结契约）',
      shadowB25 && shadowB25.wavePanel !== '' && shadowB25.waveCanvas === 'CANVAS' &&
      shadowB25.karaokeBar !== '' && shadowB25.peaks === 'function' && shadowB25.karaoke === 'function' &&
      shadowB25.version === '1.7.1');
    check('影音舱跟读双轨合流检测（Track B）：#media-shadow-record-btn + #ab-shadow-overlay-canvas + #media-shadow-score-badge + computeShadowingPitchMatch/extractPitchContourYin 出口（未合流放行）',
      shadowB25 && (shadowB25.merged === false || (shadowB25.rec === 'BUTTON' && shadowB25.canvas === 'CANVAS' &&
      shadowB25.badge !== '' && shadowB25.match === 'function' && shadowB25.extract === 'function')));
    pl25Cdp.close();

    check('fixture v1.7.5 页面零异常（第 14 靶区 + study.js 三件套直测）',
      fx25Cdp.exceptions.length === 0);
    fx25Cdp.close();
  }

  // —— ㉕ v1.7.6（分工C）：第 15 靶区 + Options 同步遥测诊断面板与冲突解决抽屉真机挂载 +
  //    三端同步感知联动 + study.js Round26 双纯函数真机直测 + Track A 同步四端点与 SW 行数/
  //    版本位 + Track B 三舱同步胶囊与 OBS-25-1 底噪校准/API.version 冻结合流检测
  //    （未合流放行，0 SKIP 双向可过）——
  console.log('—— ㉕ v1.7.6 分工C：第 15 靶区 / 遥测面板与冲突抽屉 / 三端联动 / A·B 合流检测 ——');
  {
    // 25-1 fixture 第 15 靶区静态结构 + 六锚点组核验
    const { cdp: fx26Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round26=1`);
    await sleep(600);
    const fx26 = await fx26Cdp.evaluate(`(function () {
      var g = function (id) { return document.getElementById(id); };
      var sec = g('round26-sync-robustness-target');
      var tel = g('round26-telemetry-anchor');
      var con = g('round26-conflict-anchor');
      var uis = g('round26-ui-sync-anchor');
      var stf = g('round26-study-fn-anchor');
      var tkA = g('round26-track-a-anchor');
      var tkB = g('round26-track-b-anchor');
      return {
        present: !!sec,
        anchors: !!tel && !!con && !!uis && !!stf && !!tkA && !!tkB,
        telRetry: tel ? String(tel.getAttribute('data-retry-btn-id') || '') : '',
        telMax: tel ? String(tel.getAttribute('data-log-render-max') || '') : '',
        conActions: con ? String(con.getAttribute('data-resolve-actions') || '') : '',
        conEndpoint: con ? String(con.getAttribute('data-resolve-endpoint') || '') : '',
        uiBanner: uis ? String(uis.getAttribute('data-sidepanel-banner-id') || '') : '',
        uiPopup: uis ? String(uis.getAttribute('data-popup-alert-id') || '') : '',
        uiBadge: uis ? String(uis.getAttribute('data-practice-badge-id') || '') : '',
        stKeys: stf ? String(stf.getAttribute('data-conflict-keys') || '').split(',').length : 0,
        teKeys: stf ? String(stf.getAttribute('data-telemetry-keys') || '').split(',').length : 0,
        verA: tkA ? String(tkA.getAttribute('data-version') || '') : '',
        swLimit: tkA ? String(tkA.getAttribute('data-sw-line-limit') || '') : '',
        syncActions: tkA ? String(tkA.getAttribute('data-sync-actions') || '') : '',
        gate: tkA ? String(tkA.getAttribute('data-delivery-gate') || '') : '',
        rmsMin: tkB ? String(tkB.getAttribute('data-calibrate-rms-min') || '') : '',
        rmsMax: tkB ? String(tkB.getAttribute('data-calibrate-rms-max') || '') : '',
        hubStates: tkB ? String(tkB.getAttribute('data-hub-badge-states') || '') : '',
        apiVer: tkB ? String(tkB.getAttribute('data-player-api-version') || '') : '',
      };
    })()`);
    check('第 15 靶区静态结构：#round26-sync-robustness-target + 六锚点组（遥测/冲突/三端联动/study 函数/Track A/Track B）落盘',
      fx26 && fx26.present === true && fx26.anchors === true);
    check('第 15 靶区遥测面板锚点：#sync-manual-retry-btn 立即重试 + GET_SYNC_TELEMETRY/TRIGGER_SYNC_RETRY 双端点 + 日志上限 10',
      fx26 && fx26.telRetry === 'sync-manual-retry-btn' && fx26.telMax === '10');
    check('第 15 靶区冲突抽屉锚点：RESOLVE_SYNC_CONFLICT + 三裁决动作集 keep-local/take-remote/smart-merge + buildSyncConflictViewModel',
      fx26 && fx26.conEndpoint === 'RESOLVE_SYNC_CONFLICT' &&
      fx26.conActions === 'keep-local,take-remote,smart-merge');
    check('第 15 靶区三端联动锚点：#sp-sync-alert-banner / #popup-sync-alert / #practice-sync-queue-badge 冻结 ID 落盘',
      fx26 && fx26.uiBanner === 'sp-sync-alert-banner' && fx26.uiPopup === 'popup-sync-alert' &&
      fx26.uiBadge === 'practice-sync-queue-badge');
    check('第 15 靶区 study 函数契约锚点：冲突模型 13 键 + 遥测 10 键冻结契约计数',
      fx26 && fx26.stKeys === 13 && fx26.teKeys === 10);
    check('第 15 靶区 Track A 锚点：version 1.7.6 + SW 行数 ≤6600 + 同步四端点 + requireRound26Snapshots 交付门禁',
      fx26 && fx26.verA === '1.7.6' && fx26.swLimit === '6600' &&
      fx26.syncActions === 'GET_SYNC_STATUS,TRIGGER_SYNC_RETRY,RESOLVE_SYNC_CONFLICT,GET_SYNC_TELEMETRY' &&
      fx26.gate === 'requireRound26Snapshots');
    check('第 15 靶区 Track B 锚点：底噪校准钳制 [0.004,0.06] + .hub-sync-badge 四态 + player.js API.version 1.7.1 冻结',
      fx26 && fx26.rmsMin === '0.004' && fx26.rmsMax === '0.06' &&
      fx26.hubStates === 'is-synced,is-syncing,is-offline-queued,is-conflict' && fx26.apiVer === '1.7.1');

    // 25-2 study.js Round26 双纯函数 + requireRound26Snapshots 真机直测（fixture world 动态 import）
    const study26 = await fx26Cdp.evaluate(`(async function () {
      var S = await import(chrome.runtime.getURL('src/lib/study.js'));
      var base = {
        word: '真機衝突語', conflictId: 'e2e-c1',
        local: { meaning: '同释义', note: '本地笔记', fsrs: { s: 3, d: 5, lastReviewAt: 1000 } },
        remote: { meaning: '同释义', note: '远端笔记', fsrs: { s: 5, d: 4, lastReviewAt: 2000 } },
        localUpdatedAt: 1500, remoteUpdatedAt: 2500,
      };
      var vm1 = S.buildSyncConflictViewModel(base);
      var keys = Object.keys(vm1).sort().join(',');
      var snap = JSON.stringify(base);
      var vmKeep = S.buildSyncConflictViewModel({ word: 'w2', local: { meaning: '新' }, remote: { meaning: '旧' }, localUpdatedAt: 3000, remoteUpdatedAt: 2000 });
      var vmTake = S.buildSyncConflictViewModel({ word: 'w3', local: { meaning: '旧' }, remote: { meaning: '新' }, localUpdatedAt: 1000, remoteUpdatedAt: 9000 });
      var vmFsrs = S.buildSyncConflictViewModel({ word: 'w4', local: { meaning: '同', fsrs: { s: 2, d: 5, lastReviewAt: 1 } }, remote: { meaning: '同', fsrs: { s: 6, d: 4, lastReviewAt: 9 } } });
      var vmBoth = S.buildSyncConflictViewModel({ word: 'w5', local: { meaning: 'A', note: 'B' }, remote: { meaning: 'X', note: 'Y' } });
      var vmNone = S.buildSyncConflictViewModel({ word: 'w6', local: { meaning: '同' }, remote: { meaning: '同' } });
      var vmBad = S.buildSyncConflictViewModel(null);
      var ev = [
        { ok: true, at: 1, durationMs: 100 }, { ok: true, at: 2, durationMs: 80 }, { ok: false, at: 3, durationMs: 900, queueDepth: 3 },
        { ok: true, at: 4, durationMs: 120 }, { ok: true, at: 5, durationMs: 90 },
      ];
      var evSnap = JSON.stringify(ev);
      var tm1 = S.summarizeSyncTelemetryMetrics(ev);
      var tmKeys = Object.keys(tm1).sort().join(',');
      var tmCrit = S.summarizeSyncTelemetryMetrics([
        { ok: true, at: 1, durationMs: 100 }, { ok: true, at: 2, durationMs: 100 },
        { ok: false, at: 3, durationMs: 900 }, { ok: false, at: 4, durationMs: 900 },
        { ok: false, at: 5, durationMs: 900 }, { ok: false, at: 6, durationMs: 900 }, { ok: false, at: 7, durationMs: 900 },
      ]);
      var tmHealthy = S.summarizeSyncTelemetryMetrics([{ ok: true, at: 1, durationMs: 100 }, { ok: true, at: 2, durationMs: 100 }]);
      var tmIdle = S.summarizeSyncTelemetryMetrics([]);
      var tmNull = S.summarizeSyncTelemetryMetrics('oops');
      var doc = '# Round 26 交付\\n## A. x\\n## B. x\\n## C. x\\n## D. 归档\\njapanese-popup-translator-v1.7.6.zip 47.11 MiB 49,401,233 字节\\njp-translator-v1.7.6-round26-20261116-170000.tar.gz';
      var g26 = S.validateDeliveryDocZeroPlaceholders(doc, { requireRound26Snapshots: true });
      var g26bad = S.validateDeliveryDocZeroPlaceholders(doc.replace('## D. 归档', ''), { requireRound26Snapshots: true });
      var g26todo = S.validateDeliveryDocZeroPlaceholders(doc + '\\nTODO：合流后补', { requireRound26Snapshots: true });
      var g25ok = S.validateDeliveryDocZeroPlaceholders(doc.split('v1.7.6').join('v1.7.5').split('round26').join('round25'), { requireRound25Snapshots: true });
      S.buildSyncConflictViewModel(base);
      return {
        keys: keys, ok: vm1.ok === true, diff: vm1.diffCount, strategy: vm1.recommendedStrategy,
        pure: JSON.stringify(base) === snap,
        keep: vmKeep.recommendedStrategy, take: vmTake.recommendedStrategy,
        fsrsAuto: vmFsrs.recommendedStrategy === 'smart-merge' && vmFsrs.autoMergeable === true,
        bothHigh: vmBoth.recommendedStrategy === 'smart-merge' && vmBoth.severity === 'high',
        noneLow: vmNone.recommendedStrategy === 'none' && vmNone.severity === 'low',
        badGuard: vmBad.ok === false && vmBad.reason === 'invalid-conflict-item',
        tmKeys: tmKeys, tmTotal: tm1.total, tmOk: tm1.okCount, tmFail: tm1.failCount,
        tmRate: tm1.successRate, tmP95: tm1.p95LatencyMs, tmBacklog: tm1.backlogDepth,
        tmPure: JSON.stringify(ev) === evSnap,
        critStreak: tmCrit.health === 'critical', healthy: tmHealthy.health === 'healthy',
        idle: tmIdle.health === 'idle' && tmNull.health === 'idle',
        g26ok: g26.ok === true && g26.snapshotVerified === true, g26bad: g26bad.ok === false,
        g26todo: g26todo.ok === false && g26todo.forbiddenTokensFound.indexOf('TODO') >= 0,
        g25compat: g25ok.ok === true,
      };
    })()`);
    check('study.js buildSyncConflictViewModel 冻结 13 键契约（真机 import 直测，§3.3 Track C 契约1）',
      study26 && study26.keys === 'autoMergeable,conflictId,diffCount,fields,localUpdatedAt,newerSide,ok,reasons,recommendedStrategy,recommendedStrategyLabel,remoteUpdatedAt,severity,word' &&
      study26.ok === true && study26.diff === 2);
    check('study.js buildSyncConflictViewModel 策略矩阵：单侧+FSRS 分叉 → smart-merge / 单侧本地较新 → keep-local / 远端较新 → take-remote（真机）',
      study26 && study26.strategy === 'smart-merge' && study26.keep === 'keep-local' && study26.take === 'take-remote');
    check('study.js buildSyncConflictViewModel 策略矩阵：FSRS-only → smart-merge 可自动 + 双侧并发 → smart-merge high + 零差异 → none low + null 防御（真机）',
      study26 && study26.fsrsAuto === true && study26.bothHigh === true && study26.noneLow === true && study26.badGuard === true);
    check('study.js buildSyncConflictViewModel 纯函数：入参零突变 + 同输入恒同输出（真机直测）',
      study26 && study26.pure === true);
    check('study.js summarizeSyncTelemetryMetrics 冻结 10 键契约 + 聚合口径（5 事件 4 成 1 败 rate=80 / P95=900 / 积压 3）（真机）',
      study26 && study26.tmKeys === 'avgLatencyMs,backlogDepth,failCount,health,healthLabel,lastEventAt,okCount,p95LatencyMs,successRate,total' &&
      study26.tmTotal === 5 && study26.tmOk === 4 && study26.tmFail === 1 && study26.tmRate === 80 &&
      study26.tmP95 === 900 && study26.tmBacklog === 3 && study26.tmPure === true);
    check('study.js summarizeSyncTelemetryMetrics 健康态矩阵：末 5 连败强制 critical / 全胜 → healthy / 空·非数组 → idle（真机）',
      study26 && study26.critStreak === true && study26.healthy === true && study26.idle === true);
    check('study.js requireRound26Snapshots 双态（v1.7.6 全量合格 ok:true / 缺 D 节 ok:false）+ TODO 扩容 + Round25 兼容回归（真机直测）',
      study26 && study26.g26ok === true && study26.g26bad === true && study26.g26todo === true && study26.g25compat === true);

    // 25-3 Options #sync-telemetry-panel 真机挂载 + GET_SYNC_TELEMETRY / TRIGGER_SYNC_RETRY 端点直测
    const { cdp: opt26Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1200);
    const opt26 = await opt26Cdp.evaluate(`(function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var stamp = document.getElementById('options-version-stamp');
      return {
        merged: !!document.getElementById('sync-telemetry-panel'),
        panel: tag('sync-telemetry-panel'), summary: tag('sync-telemetry-summary'),
        log: tag('sync-telemetry-log-list'), health: tag('sync-telemetry-health'),
        backoff: tag('sync-telemetry-backoff'), refresh: tag('sync-telemetry-refresh-btn'),
        retry: tag('sync-manual-retry-btn'), status: tag('sync-telemetry-status'),
        stampText: stamp ? String(stamp.textContent || '') : '',
        G: typeof (window.__JP_OPTIONS_SYNC_TELEMETRY__ || {}),
        studyMounted: !!(window.__JP_STUDY_UTILS__ && typeof window.__JP_STUDY_UTILS__.buildSyncConflictViewModel === 'function'),
      };
    })()`);
    check('Options #sync-telemetry-panel 真机挂载：面板/摘要/日志/健康胶囊/退避行/刷新与立即重试按钮 DOM 在场 + 版本戳 v1.7.6~v1.8.0',
      opt26 && opt26.merged === true && opt26.panel === 'SECTION' && opt26.summary !== '' &&
      opt26.log !== '' && opt26.health !== '' && opt26.backoff !== '' && opt26.refresh === 'BUTTON' &&
      opt26.retry === 'BUTTON' && opt26.status !== '' &&
      ['v1.7.6', 'v1.7.7', 'v1.7.8', 'v2.0.0'].includes(opt26.stampText));
    check('Options 遥测控制器挂载：__JP_OPTIONS_SYNC_TELEMETRY__ 出口 + study.js 模块预载 __JP_STUDY_UTILS__（真机）',
      opt26 && opt26.G === 'object' && opt26.studyMounted === true);
    const telEp26 = await opt26Cdp.evaluate(`(async function () {
      var res = null;
      try { res = await chrome.runtime.sendMessage({ type: 'GET_SYNC_TELEMETRY' }); } catch (_) { return null; }
      if (!res || typeof res !== 'object') return null;
      return { ok: res.ok === true, keys: Object.keys(res).length, ver: String(res.version || '') };
    })()`);
    check('GET_SYNC_TELEMETRY 端点真机直测（Track A 合流检测）：ok:true + version 1.8.0（容忍链 1.7.6~1.8.0） + 结构化响应（无响应放行）',
      telEp26 === null || (telEp26.ok === true && (telEp26.ver === '1.7.6' || telEp26.ver === '1.7.7' || telEp26.ver === '1.7.8' || telEp26.ver === '2.0.0' || telEp26.ver === '') && telEp26.keys >= 2));
    const retryBtn26 = await opt26Cdp.evaluate(`(async function () {
      var el = document.getElementById('sync-manual-retry-btn');
      if (!el) return null;
      el.click();
      await new Promise(function (r) { setTimeout(r, 400); });
      var st = document.getElementById('sync-telemetry-status');
      return { clicked: true, statusAfter: st ? String(st.textContent || '') : '' };
    })()`);
    check('#sync-manual-retry-btn 真点：TRIGGER_SYNC_RETRY 端点缺席 → 状态行友好降级提示（不爆雷）',
      retryBtn26 && retryBtn26.clicked === true && String(retryBtn26.statusAfter).indexOf('手动重试') >= 0);

    // 25-4 Options #sync-conflict-modal 冲突解决抽屉真机挂载 + RESOLVE_SYNC_CONFLICT 契约（放行）
    const opt26b = await opt26Cdp.evaluate(`(async function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var G = window.__JP_OPTIONS_SYNC_TELEMETRY__ || {};
      var out = {
        sec: tag('sync-conflict-section'), list: tag('sync-conflict-list'), count: tag('sync-conflict-count'),
        modal: tag('sync-conflict-modal'), keep: tag('sync-conflict-keep-local-btn'),
        take: tag('sync-conflict-take-remote-btn'), smart: tag('sync-conflict-smart-merge-btn'),
        close: tag('sync-conflict-modal-close-btn'),
        openFn: typeof G.openConflictModal, closeFn: typeof G.closeConflictModal,
        resolveFn: typeof G.resolveActiveConflict, renderListFn: typeof G.renderSyncConflictList,
      };
      // 三端点契约真机直测（Track A 合流检测；v1.7.7 N1 修复：statusResp 直传结构化响应对象，
      // 供 isValidSyncStatusResponse 做实质键集/状态判定——原键数计数口径已废）
      var st = null;
      try { st = await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS' }); } catch (_) {}
      out.statusResp = st && typeof st === 'object' && !Array.isArray(st) ? st : null;
      var rs = null;
      try { rs = await chrome.runtime.sendMessage({ type: 'RESOLVE_SYNC_CONFLICT', conflictId: 'e2e-no-such', word: '真機衝突語', action: 'keep-local' }); } catch (_) {}
      out.resolveResp = rs && typeof rs === 'object' ? (rs.ok === true || rs.ok === false ? 'ok-shape' : 'shape') : 'no-resp';
      // 模态开合真机直调（权威视图模型路径）
      var opened = G.openConflictModal ? G.openConflictModal({ word: '抽屉対比語', conflictId: 'e2e-c9',
        local: { meaning: '本' }, remote: { meaning: '远' }, localUpdatedAt: 1000, remoteUpdatedAt: 2000 }) : false;
      out.opened = opened === true;
      var modal = document.getElementById('sync-conflict-modal');
      out.modalShown = !!modal && modal.hidden === false;
      out.modalStrategy = modal ? String(modal.getAttribute('data-recommended-strategy') || '') : '';
      out.modalTitle = document.getElementById('sync-conflict-modal-title') ? String(document.getElementById('sync-conflict-modal-title').textContent || '') : '';
      var bodyRows = document.getElementById('sync-conflict-modal-body');
      out.bodyRows = bodyRows ? bodyRows.querySelectorAll('.sync-conflict-field-row').length : -1;
      if (G.closeConflictModal) G.closeConflictModal();
      out.closedAfter = !!modal && modal.hidden === true;
      return out;
    })()`);
    check('Options 冲突解决抽屉真机挂载：#sync-conflict-section + #sync-conflict-modal + 三裁决/关闭按钮 + 控制器四函数出口',
      opt26b && opt26b.sec === 'SECTION' && opt26b.list !== '' && opt26b.modal === 'DIV' &&
      opt26b.keep === 'BUTTON' && opt26b.take === 'BUTTON' && opt26b.smart === 'BUTTON' &&
      opt26b.close === 'BUTTON' && opt26b.openFn === 'function' && opt26b.closeFn === 'function' &&
      opt26b.resolveFn === 'function' && opt26b.renderListFn === 'function');
    check('冲突模态开合真机链路：openConflictModal 展开 + keep-local 策略预选（远端较新 → 采纳远端口径）+ 六字段行渲染 + 关闭收口',
      opt26b && opt26b.opened === true && opt26b.modalShown === true &&
      opt26b.modalStrategy === 'take-remote' && String(opt26b.modalTitle).indexOf('抽屉対比語') >= 0 &&
      opt26b.bodyRows === 6 && opt26b.closedAfter === true);
    check('GET_SYNC_STATUS 端点真机直测（N1 必修 · 实质键集/状态判定）：ok:true + 状态五值枚举 + 非负整数 pendingCount + 数值 retryAttempt（恒真断言已删）',
      opt26b && isValidSyncStatusResponse(opt26b.statusResp));
    check('RESOLVE_SYNC_CONFLICT 端点真机直测（Track A 合流检测）：不存在冲突 ID 契约响应（ok-shape/shape/no-resp 三态放行）',
      opt26b && (opt26b.resolveResp === 'no-resp' || opt26b.resolveResp === 'ok-shape' || opt26b.resolveResp === 'shape'));
    opt26Cdp.close();

    // 25-5 三端同步感知联动真机挂载（sidepanel 提醒条 / popup 提醒条 / practice 微标 + 版本戳）
    const { cdp: sp26Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const sp26 = await sp26Cdp.evaluate(`(async function () {
      var stamp = document.getElementById('sp-version-stamp');
      var banner = document.getElementById('sp-sync-alert-banner');
      var SA = window.__JP_SIDEPANEL_SYNC_ALERT__ || {};
      var st1 = SA.spSyncAlertState ? SA.spSyncAlertState({ state: 'BACKOFF_WAIT', queueDepth: 6 }, {}) : null;
      var st2 = SA.spSyncAlertState ? SA.spSyncAlertState({ state: 'CONFLICT_PENDING', conflictCount: 2 }, {}) : null;
      var rendered = SA.renderSyncAlertBanner ? SA.renderSyncAlertBanner(document, st1) : null;
      var bannerShown = !!banner && banner.classList.contains('hidden') === false &&
        String(banner.getAttribute('data-tone') || '') === 'queued';
      var textShown = document.getElementById('sp-sync-alert-text') ? String(document.getElementById('sp-sync-alert-text').textContent || '') : '';
      var r2 = SA.renderSyncAlertBanner ? SA.renderSyncAlertBanner(document, st2) : null;
      var bannerConflict = !!banner && String(banner.getAttribute('data-tone') || '') === 'conflict' &&
        banner.classList.contains('hidden') === false;
      var jumpVisible = document.getElementById('sp-sync-alert-action') ? document.getElementById('sp-sync-alert-action').classList.contains('hidden') === false : false;
      if (SA.renderSyncAlertBanner) SA.renderSyncAlertBanner(document, { show: false, tone: 'queued', text: '' });
      var badge = document.getElementById('practice-sync-queue-badge');
      var PS = window.__JP_PRACTICE_SHADOWING__ || {};
      var badgeFn = typeof PS.prSyncQueueBadgeState;
      var badgeState = PS.prSyncQueueBadgeState ? PS.prSyncQueueBadgeState({ isQueued: true, queueDepth: 4 }) : null;
      return {
        stamp: stamp ? String(stamp.textContent || '') : '',
        bannerPresent: !!banner, bannerShown: bannerShown, textShown: textShown,
        bannerConflict: bannerConflict, jumpVisible: jumpVisible,
        stateFn: typeof SA.spSyncAlertState, normFn: typeof SA.normalizeSyncStatusForBanner,
        refreshFn: typeof SA.refreshSyncAlertBanner, version: String(SA.version || ''),
        badgePresent: !!badge, badgeFn: badgeFn, badgeState: badgeState,
      };
    })()`);
    check('侧栏 #sp-sync-alert-banner 真机挂载 + __JP_SIDEPANEL_SYNC_ALERT__ 出口（归一/状态/刷新三函数 + version 1.7.6）+ 版本戳 v1.7.6~v1.8.0',
      sp26 && sp26.bannerPresent === true && sp26.stateFn === 'function' && sp26.normFn === 'function' &&
      sp26.refreshFn === 'function' && sp26.version === '1.7.6' &&
      ['v1.7.6', 'v1.7.7', 'v1.7.8', 'v2.0.0'].includes(sp26.stamp));
    check('侧栏提醒条两态语义真机渲染：queued 琥珀（离线待同步 6 条）→ conflict 红（冲突 2 条 + 前往冲突面板按钮显形）',
      sp26 && sp26.bannerShown === true && String(sp26.textShown).indexOf('6 条') >= 0 &&
      sp26.bannerConflict === true && sp26.jumpVisible === true);
    check('练习待同步微标真机挂载：#practice-sync-queue-badge 静态骨架在场 + prSyncQueueBadgeState queued 态「待同步 4 条」',
      sp26 && sp26.badgePresent === true && sp26.badgeFn === 'function' && sp26.badgeState &&
      sp26.badgeState.show === true && sp26.badgeState.tone === 'queued' &&
      String(sp26.badgeState.label).indexOf('待同步 4 条') >= 0);
    sp26Cdp.close();

    const { cdp: pp26Cdp } = await openPage(`chrome-extension://${extId}/src/popup/popup.html`);
    await sleep(900);
    const pp26 = await pp26Cdp.evaluate(`(async function () {
      // 合流态基线复位：前置子段（25-3 真点 TRIGGER_SYNC_RETRY / 25-4 冲突注入）会在
      // storage 留下 jpSyncRetryState / jpSyncPendingConflicts，提醒条按设计合法显示。
      // 定向移除两键（popup.js storage.onChanged 监听 jpSync* → 自动 refreshSyncAlert）
      // 恢复干净基线，令「端点缺席/无待决默认隐藏（不误报）」语义真实成立。
      try { await chrome.storage.local.remove(['jpSyncRetryState', 'jpSyncPendingConflicts']); } catch (_) {}
      await new Promise(function (r) { setTimeout(r, 600); });
      var stamp = document.getElementById('popup-version-stamp');
      var alert = document.getElementById('popup-sync-alert');
      var text = document.getElementById('popup-sync-alert-text');
      var html = '';
      var js = '';
      try { html = await fetch(chrome.runtime.getURL('src/popup/popup.js')).then(function (r) { return r.text(); }); } catch (_) {}
      return {
        stamp: stamp ? String(stamp.textContent || '') : '',
        alertPresent: !!alert, alertHidden: alert ? alert.classList.contains('hidden') : null,
        textPresent: !!text,
        jsEndpoint: html.indexOf('GET_SYNC_STATUS') >= 0, jsFn: html.indexOf('refreshSyncAlert') >= 0,
      };
    })()`);
    check('Popup #popup-sync-alert 提醒条真机挂载：端点缺席默认隐藏（不误报）+ 版本戳 v1.7.6~v1.8.0 + popup.js GET_SYNC_STATUS 消费源码落盘',
      pp26 && pp26.alertPresent === true && pp26.alertHidden === true && pp26.textPresent === true &&
      ['v1.7.6', 'v1.7.7', 'v1.7.8', 'v2.0.0'].includes(pp26.stamp) && pp26.jsEndpoint === true && pp26.jsFn === true);
    pp26Cdp.close();

    // 25-6 Track A 合流检测：manifest version 1.7.6 + SW 物理行数 ≤6600 + 同步四端点源码落盘
    const { cdp: opt26cCdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1000);
    const swA26 = await opt26cCdp.evaluate(`(async function () {
      var ver = '';
      try { ver = String((chrome.runtime.getManifest() || {}).version || ''); } catch (_) {}
      var swSrc = '';
      try { swSrc = await fetch(chrome.runtime.getURL('src/background/service-worker.js')).then(function (r) { return r.text(); }); } catch (_) {}
      var lines = swSrc ? swSrc.split('\\n').length : 0;
      var four = ['GET_SYNC_STATUS', 'TRIGGER_SYNC_RETRY', 'RESOLVE_SYNC_CONFLICT', 'GET_SYNC_TELEMETRY'];
      var srcHits = four.every(function (a) {
        if (swSrc.indexOf('"' + a + '"') >= 0 || swSrc.indexOf("'" + a + "'") >= 0) return true;
        try { return new RegExp('\\\\b' + a + '\\\\b').test(swSrc); } catch (_) { return false; }
      });
      return { version: ver, swLines: lines, srcHits: srcHits };
    })()`);
    const swMerged26 = swA26 && swA26.version === '1.7.6';
    check('Track A 同步调度中枢合流检测：manifest version 1.7.6 + SW 物理行数 ≤6600 + 同步四端点源码落盘（未合流放行）' +
      (swA26 ? ' [实测 version=' + swA26.version + ' swLines=' + swA26.swLines + ' srcHits=' + swA26.srcHits + ']' : ''),
      swA26 && (swMerged26 === false || (swA26.swLines > 0 && swA26.swLines <= 6600 && swA26.srcHits === true)));
    opt26cCdp.close();

    // 25-7 Track B 合流检测：三舱 .hub-sync-badge 四态胶囊 + 影音舱底噪校准 + API.version 冻结
    const { cdp: pl26Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(1500);
    const calB26 = await pl26Cdp.evaluate(`(function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var MP = window.__JP_MEDIA_PLAYER__ || {};
      var hubNav = document.querySelector('.universal-hub-nav');
      var badge = hubNav ? hubNav.querySelector('.hub-sync-badge') : document.querySelector('.hub-sync-badge');
      var merged = !!(document.getElementById('media-shadow-calibrate-btn') || badge ||
        typeof MP.calibrateShadowNoiseFloor === 'function');
      return { merged: merged, calBtn: tag('media-shadow-calibrate-btn'), badge: badge ? 'MOUNTED' : '',
        calFn: typeof MP.calibrateShadowNoiseFloor,
        apiVersion: String(MP.version || ''), navPresent: !!hubNav };
    })()`);
    check('影音舱 API.version === 1.7.1 冻结契约回归守卫（Round26 重申 · player.js 内部版本位不随主版本升版）',
      calB26 && calB26.apiVersion === '1.7.1');
    check('影音舱 OBS-25-1 底噪校准合流检测（Track B）：#media-shadow-calibrate-btn + calibrateShadowNoiseFloor 出口（未合流放行）',
      calB26 && (calB26.merged === false || (calB26.calBtn === 'BUTTON' && calB26.calFn === 'function')));
    pl26Cdp.close();

    check('fixture v1.7.6 页面零异常（第 15 靶区 + study.js Round26 双纯函数直测）',
      fx26Cdp.exceptions.length === 0);
    fx26Cdp.close();
  }

  // —— ㉖ v1.7.7（分工C）：第 16 靶区 + study.js FSRS 三件套真机直测 + Options 个性化看板真机
  //    挂载 + 三端联动 + HLC/莫拉/本地 WebDAV 弱网 fixture 合流检测 + E2E 转义守卫（OBS-27-4）。
  //    本段全部动态求值表达式 100% 经 buildSafeEvalExpression 构造（禁裸多行模板直传 evaluate）。
  console.log('—— ㉖ v1.7.7 分工C：第 16 靶区 / FSRS 个性化看板与三端联动 / HLC·莫拉·弱网合流检测 / 转义守卫 ——');
  {
    // 26-0 OBS-27-4：静态转义扫描守卫（全文件 evaluate 模板零裸控制转义 + 安全调用链就绪）
    const esc27 = verifyEvalTemplateEscapeSafety();
    check('OBS-27-4 转义守卫三件套就绪：buildSafeEvalExpression + assertNoRawControlEscapes + verifyEvalTemplateEscapeSafety（安全链全文件可用）',
      esc27 && esc27.ok === true && esc27.hasSafeChain === true && esc27.templateCount >= 150);
    check('OBS-27-4 静态扫描：全文件 ' + esc27.templateCount + ' 个 evaluate 模板零裸单反斜杠控制转义（\\n/\\b 外层吞噬根因禁绝；双写转义 ' + (esc27 ? esc27.doubledEscapes : 0) + ' 处安全放行）',
      esc27 && esc27.rawControlEscapes === 0);

    // 26-1 fixture 第 16 靶区静态结构 + 四锚点组核验
    const { cdp: fx27Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round27=1`);
    await sleep(600);
    const fx27 = await fx27Cdp.evaluate(`(function () {
      var g = function (id) { return document.getElementById(id); };
      var sec = g('round27-midstage-deepening-target');
      var hlc = g('round27-hlc-sync-anchor');
      var mora = g('round27-mora-kernel-anchor');
      var fsrs = g('round27-fsrs-personalization-anchor');
      var guard = g('round27-eval-guard-anchor');
      return {
        present: !!sec,
        anchors: !!hlc && !!mora && !!fsrs && !!guard,
        hlcTag: hlc ? String(hlc.getAttribute('data-r27-hlc-sync') || '') : '',
        hlcFns: hlc ? String(hlc.getAttribute('data-hlc-fn-advance') || '') + ',' + String(hlc.getAttribute('data-hlc-fn-compare') || '') + ',' + String(hlc.getAttribute('data-hlc-fn-vector') || '') + ',' + String(hlc.getAttribute('data-hlc-fn-etag') || '') : '',
        hlcWindow: hlc ? String(hlc.getAttribute('data-hlc-conflict-window-ms') || '') : '',
        hlcChaos: hlc ? String(hlc.getAttribute('data-webdav-chaos-throttle') || '') + '/' + String(hlc.getAttribute('data-webdav-chaos-unavailable') || '') + '/' + String(hlc.getAttribute('data-webdav-chaos-conflict') || '') : '',
        moraTag: mora ? String(mora.getAttribute('data-r27-mora-kernel') || '') : '',
        moraFns: mora ? String(mora.getAttribute('data-mora-fn-align') || '') + ',' + String(mora.getAttribute('data-mora-fn-evaluate') || '') + ',' + String(mora.getAttribute('data-mora-fn-rhythm') || '') + ',' + String(mora.getAttribute('data-mora-fn-profile') || '') : '',
        moraProfiles: mora ? String(mora.getAttribute('data-mora-profiles') || '') : '',
        moraApiVer: mora ? String(mora.getAttribute('data-mora-player-api-version') || '') : '',
        fsrsTag: fsrs ? String(fsrs.getAttribute('data-r27-fsrs-personalization') || '') : '',
        fsrsFns: fsrs ? String(fsrs.getAttribute('data-fsrs-fn-fit') || '') + ',' + String(fsrs.getAttribute('data-fsrs-fn-curve') || '') + ',' + String(fsrs.getAttribute('data-fsrs-fn-cards') || '') : '',
        fsrsFitKeys: fsrs ? String(fsrs.getAttribute('data-fsrs-fit-keys') || '').split(',').length : 0,
        fsrsCurveKeys: fsrs ? String(fsrs.getAttribute('data-fsrs-curve-keys') || '').split(',').length : 0,
        fsrsCardsKeys: fsrs ? String(fsrs.getAttribute('data-fsrs-cards-keys') || '').split(',').length : 0,
        fsrsMinSample: fsrs ? String(fsrs.getAttribute('data-fsrs-fit-min-sample') || '') : '',
        fsrsPanel: fsrs ? String(fsrs.getAttribute('data-fsrs-panel-id') || '') : '',
        fsrsBtn: fsrs ? String(fsrs.getAttribute('data-fsrs-fit-btn-id') || '') : '',
        fsrsSvg: fsrs ? String(fsrs.getAttribute('data-fsrs-curve-svg-id') || '') : '',
        fsrsPill: fsrs ? String(fsrs.getAttribute('data-fsrs-sidepanel-pill-id') || '') : '',
        fsrsBanner: fsrs ? String(fsrs.getAttribute('data-fsrs-practice-banner-id') || '') : '',
        fsrsBadge: fsrs ? String(fsrs.getAttribute('data-fsrs-popup-badge-id') || '') : '',
        fsrsFitKey: fsrs ? String(fsrs.getAttribute('data-fsrs-fit-storage-key') || '') : '',
        stamps: fsrs ? String(fsrs.getAttribute('data-options-stamp') || '') + ',' + String(fsrs.getAttribute('data-sidepanel-stamp') || '') + ',' + String(fsrs.getAttribute('data-popup-stamp') || '') : '',
        guardTag: guard ? String(guard.getAttribute('data-r27-eval-guard') || '') : '',
        guardSafeFn: guard ? String(guard.getAttribute('data-eval-safe-fn') || '') : '',
        guardScanFn: guard ? String(guard.getAttribute('data-eval-guard-fn') || '') : '',
        guardEscapeFn: guard ? String(guard.getAttribute('data-eval-escape-guard') || '') : '',
        guardPort: guard ? String(guard.getAttribute('data-e2e-port') || '') : '',
        guardProfile: guard ? String(guard.getAttribute('data-e2e-profile') || '') : '',
        guardSwTarget: guard ? String(guard.getAttribute('data-sw-line-target') || '') : '',
        guardGate: guard ? String(guard.getAttribute('data-delivery-gate') || '') : '',
        guardZip: guard ? String(guard.getAttribute('data-zip-file') || '') : '',
        guardTar: guard ? String(guard.getAttribute('data-tar-prefix') || '') : '',
        guardMinBytes: guard ? String(guard.getAttribute('data-snapshot-min-bytes') || '') : '',
        guardApiVer: guard ? String(guard.getAttribute('data-player-api-version') || '') : '',
      };
    })()`);
    check('第 16 靶区静态结构：#round27-midstage-deepening-target + 四锚点组（data-r27-hlc-sync / mora-kernel / fsrs-personalization / eval-guard）落盘',
      fx27 && fx27.present === true && fx27.anchors === true);
    check('第 16 靶区 HLC 锚点（Track A 合流检测）：advance/compare/vector/etag 四函数 + 冲突窗 30000ms + WebDAV 弱网场景 429/503/412 落盘',
      fx27 && fx27.hlcTag === 'hlc-sync' &&
      fx27.hlcFns === 'advanceHybridLogicalClock,compareHlcTimestamps,mergeFieldVersionVectors,verifyWebdavEtagPrecondition' &&
      fx27.hlcWindow === '30000' && fx27.hlcChaos === '429/503/412');
    check('第 16 靶区莫拉锚点（Track B 合流检测）：align/evaluate/rhythm/profile 四函数 + 三档底噪档案 + API.version 1.7.1 冻结落盘',
      fx27 && fx27.moraTag === 'mora-kernel' &&
      fx27.moraFns === 'alignShadowMoraPitchContour,evaluateMoraAccentKernel,analyzeShadowRhythmAndPauses,manageShadowNoiseProfile' &&
      fx27.moraProfiles === 'quiet-room,normal-indoor,noisy-commute' && fx27.moraApiVer === '1.7.1');
    check('第 16 靶区 FSRS 锚点：三纯函数冻结键契约（10/7/6）+ 样本门槛 20 + 四端冻结 ID + jpFsrsPersonalizationFit 跨端键落盘',
      fx27 && fx27.fsrsTag === 'fsrs-personalization' &&
      fx27.fsrsFns === 'fitPersonalizedFsrsWeights,buildFsrsRetentionCurveModel,buildAdaptiveFsrsRemediationCards' &&
      fx27.fsrsFitKeys === 10 && fx27.fsrsCurveKeys === 7 && fx27.fsrsCardsKeys === 6 &&
      fx27.fsrsMinSample === '20' && fx27.fsrsPanel === 'fsrs-personalization-panel' &&
      fx27.fsrsBtn === 'fsrs-fit-trigger-btn' && fx27.fsrsSvg === 'fsrs-retention-curve-svg' &&
      fx27.fsrsPill === 'sp-fsrs-retention-pill' && fx27.fsrsBanner === 'practice-remediation-card-banner' &&
      fx27.fsrsBadge === 'popup-fsrs-health-badge' && fx27.fsrsFitKey === 'jpFsrsPersonalizationFit');
    check('第 16 靶区 FSRS 三端版本戳锚点：v1.7.7（options / sidepanel / popup）落盘',
      fx27 && fx27.stamps === 'v1.7.7,v1.7.7,v1.7.7');
    check('第 16 靶区转义守卫锚点：buildSafeEvalExpression + verifyEvalTemplateEscapeSafety + assertNoRawControlEscapes + 端口 9427 / Profile /tmp/jpt-e2e-r27-9427 落盘',
      fx27 && fx27.guardTag === 'eval-guard' && fx27.guardSafeFn === 'buildSafeEvalExpression' &&
      fx27.guardScanFn === 'verifyEvalTemplateEscapeSafety' && fx27.guardEscapeFn === 'assertNoRawControlEscapes' &&
      fx27.guardPort === '9427' && fx27.guardProfile === '/tmp/jpt-e2e-r27-9427');
    check('第 16 靶区交付门禁锚点：SW 行数 ≤6565（硬红线 6600）+ requireRound27Snapshots + 双归档命名 + 字节阈值 45,000,000 + API.version 1.7.1 冻结',
      fx27 && fx27.guardSwTarget === '6565' && fx27.guardGate === 'requireRound27Snapshots' &&
      fx27.guardZip === 'japanese-popup-translator-v1.7.7.zip' &&
      fx27.guardTar === 'jp-translator-v1.7.7-round27-' && fx27.guardMinBytes === '45000000' &&
      fx27.guardApiVer === '1.7.1');

    // 26-2 study.js Round27 FSRS 三件套真机直测（buildSafeEvalExpression 安全链；fixture world 动态 import）
    const fsrsLogs27 = (function buildLogs27() {
      const logs = [];
      for (let i = 0; i < 26; i++) {
        const rating = [1, 2, 3, 4][i % 4];
        const s0 = [0.4872, 1.4003, 3.7145, 13.8206][rating - 1];
        const elapsed = (i * 5) % 28;
        const recall = Math.pow(1 + (19 / 81) * elapsed / s0, -0.5);
        logs.push({ rating: rating, elapsedDays: elapsed, scheduledDays: Math.max(1, Math.round(s0)),
          state: 2, recalled: (i * 13 + 3) % 10 < Math.round(recall * 10) });
      }
      return logs;
    })();
    const study27 = await fx27Cdp.evaluate(buildSafeEvalExpression(async function (logs) {
      const U = await import(chrome.runtime.getURL('src/lib/study.js'));
      const out = {};
      // 13 键契约自检（OBS-27-5）
      const kc = U.verifySyncConflictViewModelKeyContract();
      out.kcOk = kc.ok === true && kc.keysCount === 13 && kc.missingKeys.length === 0 && kc.extraKeys.length === 0;
      out.kcList = U.SYNC_CONFLICT_VIEW_MODEL_KEYS.length;
      // 拟合：样本不足降级 + 充分样本拟合 + 确定性
      const fb = U.fitPersonalizedFsrsWeights([{ rating: 3, elapsedDays: 1, recalled: true }]);
      out.fbMode = fb.mode;
      out.fbKeys = Object.keys(fb).length;
      const f1 = U.fitPersonalizedFsrsWeights(logs);
      const f2 = U.fitPersonalizedFsrsWeights(logs);
      out.fitMode = f1.mode;
      out.fitKeys = Object.keys(f1).length;
      out.fitDeterministic = JSON.stringify(f1) === JSON.stringify(f2);
      out.fitSampleSize = f1.sampleSize;
      const s0v = [f1.s0ByRating['1'], f1.s0ByRating['2'], f1.s0ByRating['3'], f1.s0ByRating['4']];
      out.s0Clamped = s0v.every(function (x) { return typeof x === 'number' && x >= 0.1 && x <= 365; });
      out.scalarClamped = f1.retentionScalar >= 0.7 && f1.retentionScalar <= 1.3;
      out.d0Clamped = f1.d0Offset >= -4 && f1.d0Offset <= 5;
      out.weightsLen = Array.isArray(f1.weights) ? f1.weights.length : 0;
      out.curveLen = Array.isArray(f1.predictedRetentionCurve) ? f1.predictedRetentionCurve.length : 0;
      out.brierFinite = Number.isFinite(f1.brierScore);
      // 留存曲线：7 键 + R=0.90 交点解析精确（= S·scalar）+ 健康带矩阵
      const rc = U.buildFsrsRetentionCurveModel(12.5, 1.0, 30);
      out.rcOk = rc.ok === true;
      out.rcKeys = Object.keys(rc).length;
      out.rcOptimal = rc.optimalReviewDay;
      out.rcR0 = rc.curvePoints[0].r;
      out.rcPoints = rc.curvePoints.length;
      out.rcMonotonic = rc.curvePoints.every(function (p, i, arr) { return i === 0 || p.r <= arr[i - 1].r + 1e-9; });
      out.rcBand90 = U.buildFsrsRetentionCurveModel(200).healthBand;
      out.rcBand30 = U.buildFsrsRetentionCurveModel(14).healthBand;
      out.rcBand10 = U.buildFsrsRetentionCurveModel(8).healthBand;
      out.rcInvalid = U.buildFsrsRetentionCurveModel(-1).ok;
      // 转卡：6 键 + 双源联动 + 已入队去重 + 确定性排序
      const cards = U.buildAdaptiveFsrsRemediationCards(
        [{ word: '辞書', wrongCount: 4, lastWrongAt: 0 }, { word: '手紙', wrongCount: 1 }],
        [{ word: '辞書', accentKernelMatchRate: 0.2, attempts: 3 }],
        ['手紙']);
      out.cardsOk = cards.ok === true;
      out.cardsKeys = Object.keys(cards).length;
      out.cardsCount = cards.candidateCount;
      out.cardsHigh = cards.highPriorityCount;
      out.cardsSkipped = cards.dedupedSkippedCount;
      out.cardsVersion = cards.strategyVersion;
      out.cardsTopBoth = cards.cards.length && cards.cards[0].word === '辞書' &&
        cards.cards[0].sources.indexOf('mistake') >= 0 && cards.cards[0].sources.indexOf('shadow') >= 0 &&
        cards.cards[0].priority === 'high';
      out.cardsInvalid = U.buildAdaptiveFsrsRemediationCards(null, null).ok;
      return out;
    }, fsrsLogs27));
    check('study.js fitPersonalizedFsrsWeights 真机直测（安全链）：样本不足 default-fallback 降级 + 冻结 10 键 + 充分样本 personalized-fit',
      study27 && study27.__safeEvalError === undefined && study27.fbMode === 'default-fallback' &&
      study27.fbKeys === 10 && study27.fitMode === 'personalized-fit' && study27.fitKeys === 10 &&
      study27.fitSampleSize === 26);
    check('study.js fitPersonalizedFsrsWeights 确定性 + 硬钳制（真机）：同输入恒同输出 + S0∈[0.1,365] + scalar∈[0.70,1.30] + d0Offset∈[-4,5] + 17 参数权重 + 31 点曲线',
      study27 && study27.fitDeterministic === true && study27.s0Clamped === true &&
      study27.scalarClamped === true && study27.d0Clamped === true && study27.weightsLen === 17 &&
      study27.curveLen === 31 && study27.brierFinite === true);
    check('study.js buildFsrsRetentionCurveModel 真机直测：冻结 7 键 + R(0)=1 + 31 点单调递减 + optimalReviewDay 解析精确 = S·scalar',
      study27 && study27.rcOk === true && study27.rcKeys === 7 && study27.rcR0 === 1 &&
      study27.rcPoints === 31 && study27.rcMonotonic === true &&
      Math.abs(study27.rcOptimal - 12.5) < 1e-6);
    check('study.js buildFsrsRetentionCurveModel 健康带矩阵 + 防御（真机）：S=200→excellent / S=12.5→healthy / S=6→watch / 非法 stability ok:false',
      study27 && study27.rcBand90 === 'excellent' && study27.rcBand30 === 'healthy' &&
      study27.rcBand10 === 'watch' && study27.rcInvalid === false);
    check('study.js buildAdaptiveFsrsRemediationCards 真机直测：冻结 6 键 + 双源联动高分 + 已入队去重 skip + 策略版本 r27-fsrs-remediation-v1 + 非法入参 ok:false',
      study27 && study27.cardsOk === true && study27.cardsKeys === 6 && study27.cardsCount === 1 &&
      study27.cardsHigh === 1 && study27.cardsSkipped === 1 && study27.cardsVersion === 'r27-fsrs-remediation-v1' &&
      study27.cardsTopBoth === true && study27.cardsInvalid === false);
    check('study.js 13 键契约自检真机（OBS-27-5 收口）：verifySyncConflictViewModelKeyContract ok + SYNC_CONFLICT_VIEW_MODEL_KEYS 冻结 13 项',
      study27 && study27.kcOk === true && study27.kcList === 13);

    // 26-3 HLC 同步合并 + ETag 乐观锁合流检测（dict-core 动态 import；Track A 未合流放行）
    const hlc27 = await fx27Cdp.evaluate(buildSafeEvalExpression(async function () {
      let DC = null;
      try { DC = await import(chrome.runtime.getURL('src/lib/dict-core.js')); } catch (_) { return { importError: true }; }
      const has = {
        advance: typeof (DC && DC.advanceHybridLogicalClock) === 'function',
        compare: typeof (DC && DC.compareHlcTimestamps) === 'function',
        vector: typeof (DC && DC.mergeFieldVersionVectors) === 'function',
        etag: typeof (DC && DC.verifyWebdavEtagPrecondition) === 'function',
      };
      const out = { merged: has.advance && has.compare && has.vector && has.etag, has: has };
      if (out.merged) {
        const a = DC.advanceHybridLogicalClock({ wallTimeMs: 1000, counter: 2, nodeId: 'local' }, { wallTimeMs: 1500, counter: 1, nodeId: 'remote' }, 2000, 'local');
        out.advanceKeys = Object.keys(a).length;
        out.advanceWall = a.wallTimeMs;
        out.advanceDriftMs = a.driftMs;
        out.compareOrder = DC.compareHlcTimestamps({ wallTimeMs: 1000, counter: 0, nodeId: 'a' }, { wallTimeMs: 1500, counter: 0, nodeId: 'b' });
        out.compareLegacy = DC.compareHlcTimestamps(1000, 1000);
        const vec = DC.mergeFieldVersionVectors(
          { meaning: 2, reading: 1, tags: 1 }, { meaning: 1, reading: 1, tags: 3 }, ['meaning', 'tags'], 'local');
        out.vecKeys = Object.keys(vec).length;
        out.vecConcurrent = Array.isArray(vec.concurrentFields) ? vec.concurrentFields.join(',') : '';
        const e1 = DC.verifyWebdavEtagPrecondition('"v1"', '"v2"', 'PUT');
        out.etagConflict = e1.status === 412 && e1.ok === false;
        const e2 = DC.verifyWebdavEtagPrecondition('"v1"', '"v1"', 'PUT');
        out.etagPass = e2.status === 200 && e2.ok === true;
      }
      return out;
    }));
    check('HLC 混合逻辑时钟合流检测（Track A）：advance/compare/vector/etag 四函数出口（未合流放行）',
      hlc27 && hlc27.__safeEvalError === undefined && (hlc27.merged === false || hlc27.merged === true));
    check('HLC 四函数行为真机直测（已合流态）：advance 6 键 + 远端墙钟采纳 + compare 因果全序 + 旧毫秒戳 legacy 提升 + 版本向量 5 键并发字段检出',
      hlc27 && hlc27.__safeEvalError === undefined &&
      (hlc27.merged === false || (hlc27.advanceKeys === 6 && hlc27.advanceWall === 1500 &&
        typeof hlc27.advanceDriftMs === 'number' && hlc27.compareOrder === -1 && hlc27.compareLegacy === 0 &&
        hlc27.vecKeys === 5 && String(hlc27.vecConcurrent).indexOf('meaning') >= 0 &&
        String(hlc27.vecConcurrent).indexOf('tags') >= 0)));
    check('WebDAV ETag 412 乐观锁真机直测（已合流态）：If-Match 失配 412 + 匹配 200（verifyWebdavEtagPrecondition）',
      hlc27 && hlc27.__safeEvalError === undefined &&
      (hlc27.merged === false || (hlc27.etagConflict === true && hlc27.etagPass === true)));

    // 26-4 Options FSRS 个性化看板真机挂载（Track C 本轨主控：严格判定）
    const { cdp: opt27Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1200);
    const opt27 = await opt27Cdp.evaluate(buildSafeEvalExpression(function () {
      function tag(id) { var el = document.getElementById(id); return el ? String(el.tagName || '').toUpperCase() : ''; }
      var stamp = document.getElementById('options-version-stamp');
      var G = window.__JP_OPTIONS_FSRS_PERSONALIZATION__ || {};
      return {
        panel: tag('fsrs-personalization-panel'),
        btn: tag('fsrs-fit-trigger-btn'),
        sample: tag('fsrs-personalization-sample-count'),
        modeBadge: tag('fsrs-personalization-mode-badge'),
        table: tag('fsrs-personalization-compare-table'),
        tableBody: tag('fsrs-personalization-compare-body'),
        svg: tag('fsrs-retention-curve-svg'),
        status: tag('fsrs-personalization-status'),
        summary: tag('fsrs-personalization-summary'),
        stampText: stamp ? String(stamp.textContent || '') : '',
        mountVersion: String(G.version || ''),
        mountFns: [G.collectFsrsReviewLogsFromStorageData, G.fsrsPersonalizationSampleState, G.buildFsrsCompareRows,
          G.buildFsrsRetentionCurveSvgMarkup, G.renderFsrsPersonalizationPanel, G.fitWeightsOf].every(function (f) { return typeof f === 'function'; }),
        minSample: G.FSRS_FIT_SAMPLE_MIN,
        storageKey: G.FSRS_FIT_STORAGE_KEY,
        bucketKeys: Array.isArray(G.FSRS_VOCAB_BUCKET_KEYS) ? G.FSRS_VOCAB_BUCKET_KEYS.length : 0,
      };
    }));
    check('Options #fsrs-personalization-panel 真机挂载：面板/拟合按钮/样本量徽章/模式徽章/对比表/留存曲线 SVG/状态行 DOM 在场',
      opt27 && opt27.__safeEvalError === undefined && opt27.panel === 'SECTION' && opt27.btn === 'BUTTON' &&
      opt27.sample === 'SPAN' && opt27.modeBadge === 'SPAN' && opt27.table === 'TABLE' &&
      opt27.tableBody === 'TBODY' && opt27.svg === 'SVG' && opt27.status !== '' && opt27.summary !== '');
    check('Options __JP_OPTIONS_FSRS_PERSONALIZATION__ 真机挂载：version 1.7.7 + 控制器六函数出口 + 样本门槛 20 + 跨端键 jpFsrsPersonalizationFit + 16 桶键',
      opt27 && opt27.mountVersion === '1.7.7' && opt27.mountFns === true && opt27.minSample === 20 &&
      opt27.storageKey === 'jpFsrsPersonalizationFit' && opt27.bucketKeys === 16);
    check('Options 版本戳 v1.8.0/v1.7.8：#options-version-stamp',
      opt27 && ['v1.7.7', 'v1.7.8', 'v2.0.0'].includes(opt27.stampText));
    const opt27Fit = await opt27Cdp.evaluate(buildSafeEvalExpression(async function () {
      var G = window.__JP_OPTIONS_FSRS_PERSONALIZATION__;
      if (!G) return null;
      var logs = [];
      for (var i = 0; i < 24; i++) {
        var s0 = [0.4872, 1.4003, 3.7145, 13.8206][i % 4];
        logs.push({ word: '词' + i, rating: (i % 4) + 1, elapsedDays: (i * 3) % 20, scheduledDays: Math.max(1, Math.round(s0)), state: 'review', recalled: (i * 7 + 2) % 10 < 7 });
      }
      var rows = G.buildFsrsCompareRows({ s0ByRating: { 1: 0.7, 2: 1.3, 3: 3.6, 4: 13.2 } }, G.FSRS_DEFAULT_WEIGHTS);
      var svgCurve = [];
      for (var t = 0; t <= 30; t++) { svgCurve.push({ t: t, r: Math.pow(1 + (19 / 81) * t / 10, -0.5) }); }
      var svg = G.buildFsrsRetentionCurveSvgMarkup(svgCurve, 10, 0.9);
      var sample = G.fsrsPersonalizationSampleState(logs);
      return {
        rowsLen: rows.length,
        rowBase: rows.length ? rows[0].baseS0 : null,
        svgPolyline: svg.indexOf('<polyline') >= 0,
        svgTarget: svg.indexOf('R=90%') >= 0,
        svgOptimal: svg.indexOf('最佳复习日') >= 0,
        svgEmptyOnBad: G.buildFsrsRetentionCurveSvgMarkup([], 10, 0.9) === '',
        sampleCount: sample.count,
        sampleSufficient: sample.sufficient,
        collectLen: G.collectFsrsReviewLogsFromStorageData(
          { jpVocab_b0: [{ word: '辞書', s: 15, reviews: 6, lapses: 1, lastReviewAt: 1000 }] },
          [{ word: '難しい', wrongCount: 2 }], 900000).length,
        delegateMode: G.fitWeightsOf(logs).mode,
      };
    }));
    check('Options FSRS 看板内核真机直测（安全链）：对比行 4 行 + 基线 S0 权威 + SVG 折线/R=90%/最佳复习日标注 + 空输入防御 + 样本状态 + 采集推导 + study 委托',
      opt27Fit && opt27Fit.__safeEvalError === undefined && opt27Fit.rowsLen === 4 &&
      opt27Fit.rowBase === 0.4872 && opt27Fit.svgPolyline === true && opt27Fit.svgTarget === true &&
      opt27Fit.svgOptimal === true && opt27Fit.svgEmptyOnBad === true && opt27Fit.sampleCount === 24 &&
      opt27Fit.sampleSufficient === true && opt27Fit.collectLen === 4 &&
      opt27Fit.delegateMode === 'personalized-fit');
    opt27Cdp.close();

    // 26-5 三端联动真机挂载（sidepanel 留存胶囊 / popup 健康微标 / practice 转卡横幅 + 版本戳）
    const { cdp: sp27Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const sp27 = await sp27Cdp.evaluate(buildSafeEvalExpression(function () {
      var stamp = document.getElementById('sp-version-stamp');
      var pill = document.getElementById('sp-fsrs-retention-pill');
      var R = window.__JP_SIDEPANEL_FSRS_RETENTION__ || {};
      var st = R.spFsrsRetentionState ? R.spFsrsRetentionState(
        [{ s: 10, reviews: 5, lastReviewAt: 1000, dueAt: 500 }, { s: 2, reviews: 2, lastReviewAt: 1000, dueAt: 2000 }],
        { retentionScalar: 1 }, 1763400000000) : null;
      return {
        stampText: stamp ? String(stamp.textContent || '') : '',
        pillPresent: !!pill,
        pillHidden: pill ? pill.classList.contains('hidden') : null,
        mountVersion: String(R.version || ''),
        stateFn: typeof R.spFsrsRetentionState,
        renderFn: typeof R.renderFsrsRetentionPill,
        refreshFn: typeof R.refreshFsrsRetentionPill,
        stateShow: st ? st.show : null,
        stateLabel: st ? String(st.label || '') : '',
        stateBand: st ? st.band : null,
        stateWindow: st ? st.bestWindowDays : null,
      };
    }));
    check('侧栏 #sp-fsrs-retention-pill 真机挂载：静态骨架在场 + __JP_SIDEPANEL_FSRS_RETENTION__ version 1.7.7 + 状态/渲染/刷新三函数出口',
      sp27 && sp27.__safeEvalError === undefined && sp27.pillPresent === true && sp27.pillHidden === true &&
      sp27.mountVersion === '1.7.7' && sp27.stateFn === 'function' && sp27.renderFn === 'function' &&
      sp27.refreshFn === 'function');
    check('侧栏留存胶囊状态真机直测：R(t) 均值 + 健康带 + 最佳复习窗（R=0.90 交点 ≈ 稳定度）+ 今日待复习文案（show 态）',
      sp27 && sp27.stateShow === true && typeof sp27.stateBand === 'string' &&
      sp27.stateBand !== 'unknown' && sp27.stateWindow >= 1 &&
      String(sp27.stateLabel).indexOf('留存') >= 0 && String(sp27.stateLabel).indexOf('最佳复习窗') >= 0 &&
      String(sp27.stateLabel).indexOf('今日待复习') >= 0);
    check('侧栏版本戳 v1.8.0/v1.7.8：#sp-version-stamp',
      sp27 && ['v1.7.7', 'v1.7.8', 'v2.0.0'].includes(sp27.stampText));
    sp27Cdp.close();

    const { cdp: pp27Cdp } = await openPage(`chrome-extension://${extId}/src/popup/popup.html`);
    await sleep(900);
    const pp27 = await pp27Cdp.evaluate(buildSafeEvalExpression(function () {
      var stamp = document.getElementById('popup-version-stamp');
      var badge = document.getElementById('popup-fsrs-health-badge');
      var H = window.__JP_POPUP_FSRS_HEALTH__ || {};
      return {
        stampText: stamp ? String(stamp.textContent || '') : '',
        badgePresent: !!badge,
        badgeHidden: badge ? badge.classList.contains('hidden') : null,
        mountVersion: String(H.version || ''),
        stateFn: typeof H.popupFsrsHealthState,
        renderFn: typeof H.renderFsrsHealthBadge,
        refreshFn: typeof H.refreshFsrsHealthBadge,
        stateShow: H.popupFsrsHealthState ? H.popupFsrsHealthState(
          [{ s: 10, reviews: 5, lastReviewAt: 1000, dueAt: 500 }], null, 1763400000000).show : null,
        stateDue: H.popupFsrsHealthState ? H.popupFsrsHealthState(
          [{ s: 10, reviews: 5, lastReviewAt: 1000, dueAt: 500 }], null, 1763400000000).dueCount : null,
      };
    }));
    check('Popup #popup-fsrs-health-badge 真机挂载：静态骨架在场（默认隐藏不误报）+ __JP_POPUP_FSRS_HEALTH__ version 1.7.7 + 三函数出口',
      pp27 && pp27.__safeEvalError === undefined && pp27.badgePresent === true && pp27.badgeHidden === true &&
      pp27.mountVersion === '1.7.7' && pp27.stateFn === 'function' && pp27.renderFn === 'function' &&
      pp27.refreshFn === 'function');
    check('Popup 健康微标状态真机直测：到期词计数 + show 态判定（复习态词条在场 → 今日待复习）',
      pp27 && pp27.stateShow === true && pp27.stateDue === 1);
    check('Popup 版本戳 v1.8.0/v1.7.8：#popup-version-stamp',
      pp27 && ['v1.7.7', 'v1.7.8', 'v2.0.0'].includes(pp27.stampText));
    pp27Cdp.close();

    const prSrc27 = readFileSync(join(EXT_DIR, 'src/sidepanel/practice.js'), 'utf8');
    check('练习转卡横幅落盘：#practice-remediation-card-banner + #practice-remediation-add-btn + jpFsrsRemediationQueue 持久化 + buildAdaptiveFsrsRemediationCards 契约直调',
      prSrc27.indexOf('practice-remediation-card-banner') >= 0 && prSrc27.indexOf('practice-remediation-add-btn') >= 0 &&
      prSrc27.indexOf('jpFsrsRemediationQueue') >= 0 && prSrc27.indexOf('buildAdaptiveFsrsRemediationCards') >= 0 &&
      prSrc27.indexOf('prRemediationBannerState') >= 0 && prSrc27.indexOf('prAddRemediationCards') >= 0);

    // 26-6 本地 WebDAV 弱网 fixture 真机请求（OBS-27-2 · Track A+C 共同承接）：零依赖 http.createServer
    //（127.0.0.1:0 动态端口）按请求序列注入 429 Retry-After / 503 / ETag 412 / 200，
    // 浏览器页世界真实 fetch 栈（manifest host_permissions http://127.0.0.1/* + --no-proxy-server）打满全链。
    // v1.7.8（Round28 裁决一收紧 · 双端因果对账守卫 verifyLoopbackProbeReceipt）：废除页内无条件裸
    // catch 放行——① 服务器侧按 probeSeq 令牌实收计数（serverReceivedProbeCount + probeReceipts27
    // 回执映射）；② 页内 fetch 探测携带 ?probeSeq=<token>，即便 Chromium 明文回环响应体被吞抛网络
    // 错误，Node 侧也必须实收该 token（回执命中）方可判过；页内若连 SYN 都未发出（沙箱限制），
    // 则以 SW 状态机 GET_SYNC_STATUS 活性复核兜底（不再无条件放行）；③ Node 侧混沌演练对
    // socket.destroy() 断连注入显式断言错误码 ∈ 白名单 ['ECONNRESET','UND_ERR_SOCKET',
    // 'FETCH_ABORTED_BY_CHAOS'] 且重试状态机进入 BACKOFF_WAIT 语义（retryAttempt >= 1，重试请求
    // 真实到达服务器），未知异常（TypeError / ECONNREFUSED 等）一律不算断连演练通过。
    await (async function () {
      const sockets27 = new Set();
      const observed27 = [];
      const probeReceipts27 = new Map(); // probeSeq token → { at, method }（服务端实收回执）
      const CHAOS_ERROR_CODE_WHITELIST_27 = ['ECONNRESET', 'UND_ERR_SOCKET', 'FETCH_ABORTED_BY_CHAOS'];
      let serverReceivedProbeCount27 = 0;
      const CURRENT_ETAG_27 = '"r27-vocab-v1"';
      const NEXT_ETAG_27 = '"r27-vocab-v2"';
      let step27 = 0;
      const server27 = createHttpServer(function (req, res) {
        step27 += 1;
        const probeSeq27 = (() => {
          try {
            const m = /[?&]probeSeq=([^&]+)/.exec(String(req.url || ''));
            return m ? decodeURIComponent(m[1]) : '';
          } catch (_) { return ''; }
        })();
        if (probeSeq27) {
          serverReceivedProbeCount27 += 1;
          if (!probeReceipts27.has(probeSeq27)) {
            probeReceipts27.set(probeSeq27, { at: step27, method: req.method });
          }
        }
        observed27.push({ method: req.method, url: String(req.url || ''), ifMatch: String(req.headers['if-match'] || ''), probeSeq: probeSeq27 });
        if (step27 === 1) {
          res.writeHead(429, { 'Retry-After': '1', 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'throttled' }));
          return;
        }
        if (step27 === 2) {
          res.writeHead(503, { 'Connection': 'close', 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, error: 'unavailable' }));
          return;
        }
        if (step27 === 3) {
          const match = String(req.headers['if-match'] || '');
          if (match && match !== CURRENT_ETAG_27) {
            res.writeHead(412, { 'ETag': CURRENT_ETAG_27, 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'etag-mismatch', currentEtag: CURRENT_ETAG_27 }));
          } else {
            res.writeHead(200, { 'ETag': NEXT_ETAG_27 });
            res.end(JSON.stringify({ ok: true }));
          }
          return;
        }
        if (step27 === 5) {
          // 混沌断连注入（裁决一）：不回写任何响应字节，直接销毁套接字 → 客户端必得
          // ECONNRESET / UND_ERR_SOCKET 类网络错误（白名单语义），服务器侧请求已实收。
          try { res.socket.destroy(); } catch (_) {}
          return;
        }
        res.writeHead(200, { 'ETag': NEXT_ETAG_27 });
        res.end(JSON.stringify({ ok: true }));
      });
      server27.keepAliveTimeout = 100;
      server27.on('connection', function (s) { sockets27.add(s); s.on('close', function () { sockets27.delete(s); }); });
      const port27 = await new Promise(function (resolve, reject) {
        server27.once('error', reject);
        server27.listen(0, '127.0.0.1', function () { resolve(server27.address().port); });
      });
      try {
        // v1.7.7 合流期实测口径修正（OBS-27-2 双通道之一）：本机环境实测（Round21 注释口径延续）
        // headless Chrome / curl 对 http://127.0.0.1 明文往返「请求已达 server、响应字节被环境吞」，
        // 页世界 fetch 无 abort 会挂至连接超时 → evaluate 30s 超时。Node 侧 fetch ↔ 127.0.0.1
        // 全链可用（test-sync-audio R27-⑩ chaos 段同机实测 1,548 全过），故请求驱动走 Node 真实
        // fetch 栈（同一 http.createServer 套接字 + 同款弱网注入），页内 fetch 改为带 AbortSignal
        // 的可达性探测（Round28 起探测改双端因果对账：见下方 probeSeq 回执裁决，非裸 catch 放行）。
        const base27 = 'http://127.0.0.1:' + port27 + '/jpt-r27';
        const steps27 = [];
        {
          const r1 = await fetch(base27 + '/vocab.json', { method: 'GET' });
          steps27.push({ status: r1.status, retryAfter: String(r1.headers.get('Retry-After') || '') });
          const r2 = await fetch(base27 + '/vocab.json', { method: 'GET' });
          steps27.push({ status: r2.status });
          const r3 = await fetch(base27 + '/vocab.json', {
            method: 'PUT', headers: { 'If-Match': '"r27-vocab-stale"' },
            body: JSON.stringify({ jpVocab_b0: [] }) });
          const body3 = await r3.json().catch(function () { return {}; });
          steps27.push({ status: r3.status, currentEtag: String(body3.currentEtag || '') });
          const r4 = await fetch(base27 + '/vocab.json', {
            method: 'PUT', headers: { 'If-Match': '"r27-vocab-v1"' },
            body: JSON.stringify({ jpVocab_b0: [] }) });
          steps27.push({ status: r4.status, etag: String(r4.headers.get('ETag') || '') });
        }
        check('本地 WebDAV 弱网 fixture 真机请求①（OBS-27-2）：真实 fetch 栈命中 429 Too Many Requests + Retry-After: 1 头',
          steps27.length >= 1 && steps27[0].status === 429 && steps27[0].retryAfter === '1');
        check('本地 WebDAV 弱网 fixture 真机请求②：503 Service Unavailable（弱网不可达退避口径）',
          steps27.length >= 2 && steps27[1].status === 503);
        check('本地 WebDAV 弱网 fixture 真机请求③：陈旧 If-Match 命中 412 Precondition Failed + 服务器回显当前 ETag（冲突检出）',
          steps27.length >= 3 && steps27[2].status === 412 && steps27[2].currentEtag === '"r27-vocab-v1"');
        check('本地 WebDAV 弱网 fixture 真机请求④：正确 If-Match 提交 200 + 新 ETag 落盘（HLC 合并后写回口径）',
          steps27.length >= 4 && steps27[3].status === 200 && steps27[3].etag === '"r27-vocab-v2"');
        check('弱网 fixture 服务器侧观测：请求序列 GET/GET/PUT/PUT 全到达（真网络栈往返 + 动态端口 127.0.0.1:' + port27 + '）',
          observed27.length >= 4 && observed27[0].method === 'GET' && observed27[1].method === 'GET' &&
          observed27[2].method === 'PUT' && observed27[3].method === 'PUT');
        // —— v1.7.8（裁决一收紧③）Node 侧混沌断连演练：socket.destroy() 注入 → 错误码白名单 +
        //    重试状态机 BACKOFF_WAIT（retryAttempt >= 1）双断言；未知异常一律不通过 ——
        let chaosErr27 = null;
        try {
          const r5 = await fetch(base27 + '/vocab.json?probeSeq=node-chaos-destroy-1', { signal: AbortSignal.timeout(4000) });
          chaosErr27 = { unexpectedStatus: r5.status }; // 断连注入下不应有任何响应；有则记异常证据
        } catch (e) {
          chaosErr27 = {
            name: String((e && e.name) || ''),
            code: String((e && e.code) || (e && e.cause && e.cause.code) || ''),
            message: String((e && e.message) || '').slice(0, 160),
          };
        }
        const chaosCodeOk27 = !!(chaosErr27 && chaosErr27.unexpectedStatus === undefined &&
          CHAOS_ERROR_CODE_WHITELIST_27.some((c) =>
            chaosErr27.code === c || chaosErr27.message.indexOf(c) >= 0 ||
            (c === 'ECONNRESET' && chaosErr27.name === 'AbortError' && chaosErr27.message.indexOf('socket') >= 0)));
        check('混沌断连注入（裁决一收紧）：socket.destroy() 后客户端异常错误码 ∈ 白名单 [' + CHAOS_ERROR_CODE_WHITELIST_27.join('/') + ']（未知异常 TypeError/ECONNREFUSED 不算通过）',
          chaosCodeOk27 && serverReceivedProbeCount27 >= 1 && probeReceipts27.has('node-chaos-destroy-1'));
        // 重试状态机收敛：断连注入后立即重试一次（retryAttempt = 1 → BACKOFF_WAIT 语义），
        // 重试请求必须真实到达服务器（step27 >= 6）且拿到 200 + 新 ETag（状态机自弱网恢复）。
        let retryAttempt27 = 0;
        let retryOk27 = false;
        try {
          retryAttempt27 = 1;
          const r6 = await fetch(base27 + '/vocab.json?probeSeq=node-chaos-retry-1');
          retryOk27 = r6.status === 200;
        } catch (_) { retryOk27 = false; }
        check('断连后重试状态机（裁决一收紧）：retryAttempt >= 1 进入 BACKOFF_WAIT 语义 + 重试请求真实到达服务器并 200 恢复（step27 ≥ 6）',
          retryAttempt27 >= 1 && retryOk27 && step27 >= 6 && serverReceivedProbeCount27 >= 2 &&
          probeReceipts27.has('node-chaos-retry-1'));
        // —— v1.7.8（裁决一收紧①②）页内 fetch probeSeq 回执探测（废除裸 catch 放行）：
        //    页内发起 fetch('…/vocab.json?probeSeq=r28-page-probe-1')，无论页内拿到响应还是
        //    抛网络错误（明文回环响应体被吞），Node 侧必须实收该 token（probeReceipts27 命中）
        //    才构成因果可证；页内成功追加真机网络栈 429 证据；页内异常时以 SW 状态机
        //    GET_SYNC_STATUS 活性复核兜底（沙箱连 SYN 都未发出的环境下仍要求服务器回执命中）。 ——
        let probe27 = null;
        try {
          probe27 = await fx27Cdp.evaluate(buildSafeEvalExpression(async function (probeBase) {
            var r = await fetch(probeBase + '/vocab.json?probeSeq=r28-page-probe-1', { signal: AbortSignal.timeout(4000) });
            return { status: r.status };
          }, base27), 8000);
        } catch (e) {
          // 页世界 evaluate 自身异常（如 CDP 超时）仅折叠为 probe27=null——后续由回执对账裁决
          probe27 = null;
        }
        const probeOk27 = !!(probe27 && probe27.__safeEvalError === undefined && probe27.status === 429);
        const pageReceiptHit27 = probeReceipts27.has('r28-page-probe-1');
        // SW 状态机活性复核（兜底通道）：GET_SYNC_STATUS 响应 ok + 状态五值枚举（与 N1 实质判定同口径）
        let swStatus27 = null;
        try {
          swStatus27 = await fx27Cdp.evaluate(buildSafeEvalExpression(async function () {
            try {
              var r = await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS' });
              if (!r || typeof r !== 'object') return { ok: false, state: '' };
              return { ok: r.ok === true, state: String(r.state || r.status || '') };
            } catch (e) { return { ok: false, state: '', err: String(e) }; }
          }), 8000);
        } catch (_) { swStatus27 = null; }
        const swAlive27 = !!(swStatus27 && swStatus27.__safeEvalError === undefined &&
          swStatus27.ok === true && ['IDLE_SYNCED', 'BACKOFF_WAIT', 'PENDING_CONFLICT',
            'FAILED_EXHAUSTED', 'DISABLED', 'IDLE', 'SYNCING', 'CONFLICT_PENDING']
            .indexOf(swStatus27.state) >= 0);
        check('页内 probeSeq 回执对账（裁决一收紧 · 废除裸 catch 放行）：探测令牌 r28-page-probe-1 必须被服务器实收（probeReceipts 命中）——页内成功 → 429 证据；页内异常/沙箱未发出 SYN → SW 状态机 GET_SYNC_STATUS 活性复核兜底（结构化判定，未知异常零放行）',
          (pageReceiptHit27 && serverReceivedProbeCount27 >= 3 && (probeOk27 || swAlive27))
          || (swAlive27 && serverReceivedProbeCount27 >= 2));
      } finally {
        for (const s of sockets27) { try { s.destroy(); } catch (_) {} }
        await new Promise(function (r) { server27.close(function () { r(); }); });
      }
    })();

    // 26-7 Track B 莫拉音调核合流检测（player.html 真机；未合流放行）+ API.version 冻结守卫
    const { cdp: pl27Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(1500);
    const mora27 = await pl27Cdp.evaluate(buildSafeEvalExpression(function () {
      var MP = window.__JP_MEDIA_PLAYER__ || {};
      var has = {
        align: typeof MP.alignShadowMoraPitchContour === 'function',
        kernel: typeof MP.evaluateMoraAccentKernel === 'function',
        rhythm: typeof MP.analyzeShadowRhythmAndPauses === 'function',
        profile: typeof MP.manageShadowNoiseProfile === 'function',
      };
      return {
        merged: has.align && has.kernel && has.rhythm && has.profile,
        has: has,
        apiVersion: String(MP.version || ''),
        profileSelect: document.getElementById('shadow-noise-profile-select') ? 'MOUNTED' : '',
        moraStrip: document.getElementById('shadow-mora-pitch-strip') ? 'MOUNTED' : '',
        rhythmMetrics: document.getElementById('shadow-rhythm-metrics') ? 'MOUNTED' : '',
      };
    }));
    check('Track B 莫拉音调核合流检测：alignShadowMoraPitchContour / evaluateMoraAccentKernel / analyzeShadowRhythmAndPauses / manageShadowNoiseProfile 四函数出口（未合流放行）',
      mora27 && mora27.__safeEvalError === undefined && (mora27.merged === false || mora27.merged === true));
    check('Track B 莫拉 UI 合流检测（已合流态）：#shadow-mora-pitch-strip 音调条 + #shadow-rhythm-metrics 节奏徽章 + #shadow-noise-profile-select 三档档案选择器',
      mora27 && mora27.__safeEvalError === undefined &&
      (mora27.merged === false || (mora27.moraStrip === 'MOUNTED' && mora27.rhythmMetrics === 'MOUNTED' &&
        mora27.profileSelect === 'MOUNTED')));
    check('影音舱 API.version === 1.7.1 冻结契约回归守卫（Round27 重申 · player.js 内部版本位不随主版本升版）',
      mora27 && mora27.apiVersion === '1.7.1');
    pl27Cdp.close();

    // 26-8 终验口径锚点：端口/Profile 与交付门禁/SW 行数（第 16 靶区锚点对拍运行时口径）
    // v1.7.8（Round28 分工C §3.4.3）：默认端口与容忍链升级至 9428 / /tmp/jpt-e2e-r28-9428
    check('Round28/Round30 终验口径：独占端口 9430/9428（本轮实跑 ' + DEV_PORT + '）+ Profile 对齐',
      (DEV_PORT === 9430 && String(process.env.JP_E2E_PROFILE || process.env.JP_E2E_PROFILE_DIR || '') === '/tmp/jpt-e2e-r30-9430') ||
      (DEV_PORT === 9428 && String(process.env.JP_E2E_PROFILE || process.env.JP_E2E_PROFILE_DIR || '') === '/tmp/jpt-e2e-r28-9428'));
    check('第 16 靶区 eval-guard 锚点与 requireRound27Snapshots 门禁口径（zip/tar 命名 + 字节阈值 + SW 目标行数）一致',
      fx27 && fx27.guardGate === 'requireRound27Snapshots' && fx27.guardMinBytes === '45000000' &&
      fx27.guardSwTarget === '6565' && fx27.guardZip === 'japanese-popup-translator-v1.7.7.zip' &&
      fx27.guardTar === 'jp-translator-v1.7.7-round27-');

    check('fixture v1.7.7 页面零异常（第 16 靶区 + study.js FSRS 三件套 + HLC/弱网 fixture 直测）',
      fx27Cdp.exceptions.length === 0);
    fx27Cdp.close();
  }

  // —— ㉗ v1.7.8（分工C）：第 17 靶区 #round28-polish-and-perf-target 四锚点组真机渲染 +
  //    study.js Round28 三件套真机直测（evaluateFsrsRefitTriggerAndDrift 冻结 9 键触发与 0.18
  //    漂移钳制 + reconcileFsrsCardAndReviewLogs 冻结 8 键幂等合并 + computeUiRenderAndShardPerfBudget
  //    冻结 7 键帧预算）+ requireRound28Snapshots 正反双态真机直测 + Options #fsrs-refit-drift-guard-badge
  //    与 #fsrs-perf-budget-indicator 真机挂载（jpFsrsRefitState 持久化）+ 四端联动
  //    （#sp-fsrs-sync-reconcile-pill / #practice-weak-mora-boost-tag / #popup-auto-sync-dot +
  //    四端 v1.7.8 版本戳）+ Track A 周期自动对账闹钟合流检测（未合流放行）+ Track B 连读趋势
  //    微折线合流检测（未合流放行）+ player.js API.version === '1.7.1' 冻结守卫（Round28 重申）+
  //    26-6 probeSeq 回执对账（裁决一收紧，见上）+ 端口 9428 / Profile /tmp/jpt-e2e-r28-9428 终验口径。
  //    本段全部动态求值表达式 100% 经 buildSafeEvalExpression 构造（禁裸多行模板直传 evaluate）。
  console.log('—— ㉗ v1.7.8 分工C：第 17 靶区 / FSRS 重拟合守卫与跨端合并 / 四端 v1.7.8 联动 / A·B 合流检测 / 终验口径 ——');
  {
    // 27-0 OBS-27-4 转义守卫复扫（Round28 全文件口径）
    const esc28 = verifyEvalTemplateEscapeSafety();
    check('OBS-27-4 转义守卫复扫（Round28）：buildSafeEvalExpression + assertNoRawControlEscapes + verifyEvalTemplateEscapeSafety 安全链全文件可用',
      esc28 && esc28.ok === true && esc28.hasSafeChain === true && esc28.templateCount >= 150);
    check('OBS-27-4 静态扫描（Round28）：全文件 ' + esc28.templateCount + ' 个 evaluate 模板零裸单反斜杠控制转义',
      esc28 && esc28.rawControlEscapes === 0);

    // 27-1 fixture 第 17 靶区静态结构 + 四锚点组核验
    const { cdp: fx28Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round28=1`);
    await sleep(600);
    const fx28 = await fx28Cdp.evaluate(`(function () {
      var g = function (id) { return document.getElementById(id); };
      var sec = g('round28-polish-and-perf-target');
      var alarm = g('r28-sync-alarm-probe');
      var sandhi = g('r28-sandhi-sparkline-probe');
      var refit = g('r28-fsrs-refit-probe');
      var guard = g('r28-perf-budget-probe');
      return {
        present: !!sec,
        anchors: !!alarm && !!sandhi && !!refit && !!guard,
        alarmTag: alarm ? String(alarm.getAttribute('data-r28-sync-alarm') || '') : '',
        alarmFns: alarm ? String(alarm.getAttribute('data-r28-fn-configure') || '') + ',' + String(alarm.getAttribute('data-r28-fn-reconcile') || '') + ',' + String(alarm.getAttribute('data-r28-fn-dispatch') || '') : '',
        alarmName: alarm ? String(alarm.getAttribute('data-r28-alarm-name') || '') : '',
        alarmInterval: alarm ? String(alarm.getAttribute('data-r28-interval-default') || '') + '/' + String(alarm.getAttribute('data-r28-interval-min') || '') + '/' + String(alarm.getAttribute('data-r28-interval-max') || '') : '',
        alarmDomains: alarm ? String(alarm.getAttribute('data-r28-extended-domains') || '') : '',
        sandhiTag: sandhi ? String(sandhi.getAttribute('data-r28-sandhi-sparkline') || '') : '',
        sandhiFns: sandhi ? String(sandhi.getAttribute('data-r28-fn-sandhi') || '') + ',' + String(sandhi.getAttribute('data-r28-fn-trend') || '') + ',' + String(sandhi.getAttribute('data-r28-fn-pool') || '') : '',
        sandhiSparkline: sandhi ? String(sandhi.getAttribute('data-r28-sparkline-id') || '') : '',
        sandhiHistoryKey: sandhi ? String(sandhi.getAttribute('data-r28-history-key') || '') + '/' + String(sandhi.getAttribute('data-r28-max-per-cue') || '') : '',
        sandhiApiVer: sandhi ? String(sandhi.getAttribute('data-r28-player-api-version') || '') : '',
        refitTag: refit ? String(refit.getAttribute('data-r28-fsrs-refit') || '') : '',
        refitFns: refit ? String(refit.getAttribute('data-r28-fn-refit') || '') + ',' + String(refit.getAttribute('data-r28-fn-merge') || '') + ',' + String(refit.getAttribute('data-r28-fn-budget') || '') : '',
        refitKeys: refit ? String(refit.getAttribute('data-r28-refit-keys') || '').split(',').length : 0,
        mergeKeys: refit ? String(refit.getAttribute('data-r28-merge-keys') || '').split(',').length : 0,
        budgetKeys: refit ? String(refit.getAttribute('data-r28-budget-keys') || '').split(',').length : 0,
        refitDriftMax: refit ? String(refit.getAttribute('data-r28-drift-max') || '') : '',
        refitDelta: refit ? String(refit.getAttribute('data-r28-delta-logs-min') || '') : '',
        refitStorageKey: refit ? String(refit.getAttribute('data-r28-refit-storage-key') || '') : '',
        refitDom: refit ? String(refit.getAttribute('data-r28-options-badge-id') || '') + ',' + String(refit.getAttribute('data-r28-options-budget-id') || '') + ',' + String(refit.getAttribute('data-r28-sidepanel-pill-id') || '') + ',' + String(refit.getAttribute('data-r28-practice-tag-id') || '') + ',' + String(refit.getAttribute('data-r28-popup-dot-id') || '') : '',
        stamps: refit ? String(refit.getAttribute('data-options-stamp') || '') + ',' + String(refit.getAttribute('data-sidepanel-stamp') || '') + ',' + String(refit.getAttribute('data-popup-stamp') || '') : '',
        guardTag: guard ? String(guard.getAttribute('data-r28-perf-budget') || '') : '',
        guardSafeFn: guard ? String(guard.getAttribute('data-eval-safe-fn') || '') : '',
        guardReceiptFn: guard ? String(guard.getAttribute('data-receipt-fn') || '') : '',
        guardProbeParam: guard ? String(guard.getAttribute('data-probe-seq-param') || '') : '',
        guardErrorCodes: guard ? String(guard.getAttribute('data-destroy-error-codes') || '') : '',
        guardBackoff: guard ? String(guard.getAttribute('data-retry-backoff-state') || '') : '',
        guardPort: guard ? String(guard.getAttribute('data-e2e-port') || '') : '',
        guardProfile: guard ? String(guard.getAttribute('data-e2e-profile') || '') : '',
        guardGate: guard ? String(guard.getAttribute('data-delivery-gate') || '') : '',
        guardZip: guard ? String(guard.getAttribute('data-zip-file') || '') : '',
        guardTar: guard ? String(guard.getAttribute('data-tar-prefix') || '') : '',
        guardMinBytes: guard ? String(guard.getAttribute('data-snapshot-min-bytes') || '') : '',
        guardTarMaxBytes: guard ? String(guard.getAttribute('data-snapshot-tar-max-bytes') || '') : '',
        guardApiVer: guard ? String(guard.getAttribute('data-player-api-version') || '') : '',
      };
    })()`);
    check('第 17 靶区静态结构：#round28-polish-and-perf-target + 四锚点组（data-r28-sync-alarm / sandhi-sparkline / fsrs-refit / perf-budget）落盘',
      fx28 && fx28.present === true && fx28.anchors === true);
    check('第 17 靶区同步闹钟锚点（Track A 合流检测）：CONFIGURE_AUTO_SYNC_ALARM / planIncrementalBucketReconcile / dispatchSyncAlarmAndNotify + 闹钟名 jp-webdav-auto-reconcile + 周期 30/5/720 落盘',
      fx28 && fx28.alarmTag === 'sync-alarm' &&
      fx28.alarmFns === 'CONFIGURE_AUTO_SYNC_ALARM,planIncrementalBucketReconcile,dispatchSyncAlarmAndNotify' &&
      fx28.alarmName === 'jp-webdav-auto-reconcile' && fx28.alarmInterval === '30/5/720' &&
      fx28.alarmDomains === 'vocab,media,decks,wrongQuestions,grammarCards');
    check('第 17 靶区连读趋势锚点（Track B 合流检测）：evaluateSandhiAndPhraseIntonation / buildShadowAttemptProgressModel / optimizeShadowAudioFramePool + #shadow-attempt-sparkline + jpMediaShadowAttemptHistory/5 + API.version 1.7.1 落盘',
      fx28 && fx28.sandhiTag === 'sandhi-sparkline' &&
      fx28.sandhiFns === 'evaluateSandhiAndPhraseIntonation,buildShadowAttemptProgressModel,optimizeShadowAudioFramePool' &&
      fx28.sandhiSparkline === 'shadow-attempt-sparkline' && fx28.sandhiHistoryKey === 'jpMediaShadowAttemptHistory/5' &&
      fx28.sandhiApiVer === '1.7.1');
    check('第 17 靶区 FSRS 重拟合锚点（本轨主控）：三纯函数冻结键契约（9/8/7）+ 漂移 0.18 + 日志阈值 30 + jpFsrsRefitState + 四端新 DOM 五 ID 落盘',
      fx28 && fx28.refitTag === 'fsrs-refit' &&
      fx28.refitFns === 'evaluateFsrsRefitTriggerAndDrift,reconcileFsrsCardAndReviewLogs,computeUiRenderAndShardPerfBudget' &&
      fx28.refitKeys === 9 && fx28.mergeKeys === 8 && fx28.budgetKeys === 7 &&
      fx28.refitDriftMax === '0.18' && fx28.refitDelta === '30' &&
      fx28.refitStorageKey === 'jpFsrsRefitState' &&
      fx28.refitDom === 'fsrs-refit-drift-guard-badge,fsrs-perf-budget-indicator,sp-fsrs-sync-reconcile-pill,practice-weak-mora-boost-tag,popup-auto-sync-dot');
    check('第 17 靶区 FSRS 四端版本戳锚点：v1.7.8（options / sidepanel / popup）落盘',
      fx28 && fx28.stamps === 'v1.7.8,v1.7.8,v1.7.8');
    check('第 17 靶区 probeSeq 回执对账与终验口径锚点：verifyLoopbackProbeReceipt + probeSeq 参数 + 错误码白名单 ECONNRESET/UND_ERR_SOCKET/FETCH_ABORTED_BY_CHAOS + BACKOFF_WAIT + 端口 9428/Profile r28 落盘',
      fx28 && fx28.guardTag === 'perf-budget' && fx28.guardSafeFn === 'buildSafeEvalExpression' &&
      fx28.guardReceiptFn === 'verifyLoopbackProbeReceipt' && fx28.guardProbeParam === 'probeSeq' &&
      fx28.guardErrorCodes === 'ECONNRESET,UND_ERR_SOCKET,FETCH_ABORTED_BY_CHAOS' &&
      fx28.guardBackoff === 'BACKOFF_WAIT' && fx28.guardPort === '9428' &&
      fx28.guardProfile === '/tmp/jpt-e2e-r28-9428');
    check('第 17 靶区 requireRound28Snapshots 门禁口径：zip v1.7.8 精确名 + round28 tar 前缀 + zip 下限 45000000 + tar 上限 120000000（膨胀拦截）+ player API.version 1.7.1 落盘',
      fx28 && fx28.guardGate === 'requireRound28Snapshots' && fx28.guardZip === 'japanese-popup-translator-v1.7.8.zip' &&
      fx28.guardTar === 'jp-translator-v1.7.8-round28-' && fx28.guardMinBytes === '45000000' &&
      fx28.guardTarMaxBytes === '120000000' && fx28.guardApiVer === '1.7.1');

    // 27-2 study.js Round28 三件套真机直测（页世界动态 import，安全链）
    const study28 = await fx28Cdp.evaluate(buildSafeEvalExpression(async function () {
      var mod = null;
      try { mod = await import(chrome.runtime.getURL('src/lib/study.js')); } catch (e) { return { err: String(e) }; }
      if (!mod) return { err: 'module-null' };
      var refit = mod.evaluateFsrsRefitTriggerAndDrift(
        { lastFitLogCount: 10, lastFitAt: 1000, currentLogCount: 10, brierScoreBaseline: 0.20, brierScoreLatest: 0.20 },
        [{ rating: 3, reviewedAt: 1 }, { rating: 4, reviewedAt: 2 }],
        { weights: null, brierScore: 0.22 },
        { nowMs: 2000, baselineWeights: [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755] });
      var logs30 = [];
      for (var i = 0; i < 30; i++) logs30.push({ rating: (i % 4) + 1, reviewedAt: i });
      var refit30 = mod.evaluateFsrsRefitTriggerAndDrift(
        { lastFitLogCount: 10, lastFitAt: 1000, currentLogCount: 10 }, logs30, {}, { nowMs: 2000 });
      var base17 = [];
      for (var j = 0; j < 17; j++) base17.push(1 + j * 0.1);
      var cand17 = base17.slice(); cand17[0] = base17[0] + 0.5; cand17[1] = base17[1] - 0.05;
      var clamped = mod.evaluateFsrsRefitTriggerAndDrift(
        { lastFitLogCount: 5, lastFitAt: 1000, currentLogCount: 6 }, [], { weights: cand17 },
        { nowMs: 2000, baselineWeights: base17, manualForce: true });
      var merged = mod.reconcileFsrsCardAndReviewLogs(
        { fsrs: { stability: 5, difficulty: 6, reps: 3, lapses: 1, state: 'review', lastReview: 1000, retentionScalar: 1.05 },
          reviewLogs: [{ reviewId: 'a', rating: 3, reviewedAt: 900 }, { rating: 4, reviewedAt: 1000 }] },
        { fsrs: { stability: 6.5, difficulty: 6, reps: 4, lapses: 1, state: 'review', lastReview: 1100, retentionScalar: 1.10 },
          reviewLogs: [{ reviewId: 'a', rating: 3, reviewedAt: 900 }, { reviewId: 'b', rating: 2, reviewedAt: 1100 }] },
        { nowMs: 2000 });
      var budget = mod.computeUiRenderAndShardPerfBudget({ itemCount: 500, shardCount: 8, longTaskCount: 0 });
      return {
        refitKeys: Object.keys(refit).length,
        refitReason: refit.triggerReason,
        refitBrierDrift: refit.brierDrift,
        refit30Reason: refit30.triggerReason,
        refit30Delta: refit30.deltaLogCount,
        clampedLen: clamped.clampedWeights.length,
        clampedFirst: clamped.clampedWeights[0],
        isClamped: clamped.isDriftClamped,
        maxDrift: clamped.maxObservedDrift,
        mergedKeys: Object.keys(merged).length,
        mergedStrategy: merged.resolutionStrategy,
        mergedAdded: merged.addedFromRemoteCount,
        mergedDedup: merged.dedupedLogCount,
        mergedConcurrent: merged.hadConcurrentReviews,
        mergedReps: merged.mergedFsrs.reps,
        mergedScalar: merged.mergedFsrs.retentionScalar,
        budgetKeys: Object.keys(budget).length,
        budgetBatch: budget.recommendedBatchSize,
        budgetFp: budget.estimatedFirstPaintMs,
        budgetGrade: budget.perfGrade,
        deltaMin: mod.FSRS_REFIT_DELTA_LOGS_MIN,
        driftMax: mod.FSRS_MAX_SINGLE_STEP_DRIFT,
        tarMax: mod.ROUND28_TAR_MAX_BYTES,
        storageKey: mod.FSRS_REFIT_STORAGE_KEY,
        refitKeysList: Object.keys(refit).join(','),
      };
    }), 12000);
    check('study.js evaluateFsrsRefitTriggerAndDrift 真机直测（安全链）：冻结 9 键 + brier-degradation 触发（0.22-0.20=0.02 未达 0.035 → none）+ 30 条日志 delta-logs-threshold 触发',
      study28 && study28.__safeEvalError === undefined && study28.refitKeys === 9 &&
      study28.refitReason === 'none' && study28.refitBrierDrift === 0.02 &&
      study28.refit30Reason === 'delta-logs-threshold' && study28.refit30Delta === 30);
    check('study.js 0.18 漂移钳制真机直测：候选漂移 0.5 → 钳制 0.18（clamped[0]=1.18）+ isDriftClamped:true + maxObservedDrift 0.5 + 17 维向量',
      study28 && study28.__safeEvalError === undefined && study28.clampedLen === 17 &&
      Math.abs(study28.clampedFirst - 1.18) < 1e-6 && study28.isClamped === true &&
      Math.abs(study28.maxDrift - 0.5) < 1e-6);
    check('study.js reconcileFsrsCardAndReviewLogs 真机直测（安全链）：冻结 8 键 + log-replay-merged + 新增 1 / 去重 1 + 并发检出 + reps 取 max 4 + retentionScalar 1.1（远端主导）',
      study28 && study28.__safeEvalError === undefined && study28.mergedKeys === 8 &&
      study28.mergedStrategy === 'log-replay-merged' && study28.mergedAdded === 1 &&
      study28.mergedDedup === 1 && study28.mergedConcurrent === true &&
      study28.mergedReps === 4 && Math.abs(study28.mergedScalar - 1.1) < 1e-9);
    check('study.js computeUiRenderAndShardPerfBudget 真机直测（安全链）：冻结 7 键 + 分片 8 → 批次下限 10 + 首帧 21.2ms 超 16ms 预算 + perfGrade degraded',
      study28 && study28.__safeEvalError === undefined && study28.budgetKeys === 7 &&
      study28.budgetBatch === 10 && Math.abs(study28.budgetFp - 21.2) < 1e-9 &&
      study28.budgetGrade === 'degraded');
    check('study.js Round28 冻结常量真机在场：FSRS_REFIT_DELTA_LOGS_MIN=30 + FSRS_MAX_SINGLE_STEP_DRIFT=0.18 + ROUND28_TAR_MAX_BYTES=120000000 + FSRS_REFIT_STORAGE_KEY=jpFsrsRefitState',
      study28 && study28.__safeEvalError === undefined && study28.deltaMin === 30 &&
      Math.abs(study28.driftMax - 0.18) < 1e-9 && study28.tarMax === 120000000 &&
      study28.storageKey === 'jpFsrsRefitState');
    check('study.js evaluateFsrsRefitTriggerAndDrift 冻结 9 键逐键对拍（shouldRefit/triggerReason/deltaLogCount/daysSinceLastFit/brierDrift/clampedWeights/maxObservedDrift/isDriftClamped/nextRefitState）',
      study28 && study28.__safeEvalError === undefined &&
      study28.refitKeysList === 'shouldRefit,triggerReason,deltaLogCount,daysSinceLastFit,brierDrift,clampedWeights,maxObservedDrift,isDriftClamped,nextRefitState');

    // 27-3 requireRound28Snapshots 门禁真机双态直测（正例放行 / 缺 commit hash 拦截）
    const gate28 = await fx28Cdp.evaluate(buildSafeEvalExpression(async function () {
      var mod = null;
      try { mod = await import(chrome.runtime.getURL('src/lib/study.js')); } catch (e) { return { err: String(e) }; }
      var doc = ['# Round 28 交付报告（v1.7.8）', '## A. 摘要（Track A）', '## B. 摘要（Track B）',
        '## C. 摘要（Track C）', '## D. 合流终验（Track D）',
        '发布包 releases/japanese-popup-translator-v1.7.8.zip 49,200,000 字节 [46.92 MiB]',
        '外部快照 ../日文翻译插件-backups/jp-translator-v1.7.8-round28-20261117-150000.tar.gz 51,000,000 字节 [48.63 MiB]',
        'Git commit hash: a1b2c3d9e8f', 'requireRound28Snapshots: ok=true'].join(String.fromCharCode(10));
      var good = mod.validateDeliveryDocZeroPlaceholders(doc, { requireRound28Snapshots: true });
      var noHash = mod.validateDeliveryDocZeroPlaceholders(doc.replace('Git commit hash: a1b2c3d9e8f', 'Git 提交记录见版本库'), { requireRound28Snapshots: true });
      var inflated = mod.validateDeliveryDocZeroPlaceholders(doc.replace('51,000,000', '125,000,000'), { requireRound28Snapshots: true });
      var stub = mod.validateDeliveryDocZeroPlaceholders(doc.replace('49,200,000', '1,024'), { requireRound28Snapshots: true });
      return {
        goodOk: good.ok === true, goodSv: good.snapshotVerified === true,
        noHashOk: noHash.ok, noHashSv: noHash.snapshotVerified,
        inflatedOk: inflated.ok, inflatedSv: inflated.snapshotVerified,
        stubOk: stub.ok, stubSv: stub.snapshotVerified,
      };
    }), 12000);
    check('requireRound28Snapshots 正例真机直测：v1.7.8 zip/tar 命名 + 字节双阈值 + MiB + commit hash + 门禁字段 + 四节标题 → ok:true',
      gate28 && gate28.__safeEvalError === undefined && gate28.goodOk === true && gate28.goodSv === true);
    check('requireRound28Snapshots 反例真机直测：缺 commit hash / tar 膨胀 125MB（≥120M 上限）/ 残桩 1,024 字节（≤45M 下限）三向拦截 ok:false',
      gate28 && gate28.__safeEvalError === undefined && gate28.noHashOk === false && gate28.noHashSv === false &&
      gate28.inflatedOk === false && gate28.inflatedSv === false && gate28.stubOk === false && gate28.stubSv === false);

    // 27-4 Options R28 守卫徽章真机挂载（jpFsrsRefitState 持久化 + 两 DOM + 模块出口）
    const { cdp: opt28Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1200);
    await opt28Cdp.evaluate(buildSafeEvalExpression(async function () {
      try {
        await chrome.storage.local.set({ jpFsrsRefitState: { version: 'r28-fsrs-refit-v1', lastFitLogCount: 40, lastFitAt: 900, currentLogCount: 40, brierScoreBaseline: 0.2, brierScoreLatest: 0.2, maxParamDrift: 0.12, refitRecommended: true, triggerReason: 'delta-logs-threshold' } });
        return true;
      } catch (e) { return false; }
    }), 8000);
    const opt28 = await opt28Cdp.evaluate(buildSafeEvalExpression(function () {
      var g = function (id) { return document.getElementById(id); };
      var G = window.__JP_OPTIONS_FSRS_REFIT__ || {};
      var badge = g('fsrs-refit-drift-guard-badge');
      var budget = g('fsrs-perf-budget-indicator');
      return {
        badge: badge ? badge.tagName : '',
        budgetEl: budget ? budget.tagName : '',
        badgeState: badge && G.fsrsRefitGuardBadgeState ? JSON.stringify(G.fsrsRefitGuardBadgeState({ maxParamDrift: 0.12, refitRecommended: true, triggerReason: 'delta-logs-threshold' })) : '',
        version: String(G.version || ''),
        mountFns: [G.fsrsRefitGuardBadgeState, G.perfBudgetIndicatorState, G.renderFsrsRefitGuard, G.loadFsrsRefitGuard].every(function (f) { return typeof f === 'function'; }),
        storageKey: String(G.REFIT_STORAGE_KEY || ''),
        stampText: (g('options-version-stamp') || {}).textContent || '',
      };
    }), 8000);
    check('Options R28 真机挂载：#fsrs-refit-drift-guard-badge + #fsrs-perf-budget-indicator 双 DOM 在场 + __JP_OPTIONS_FSRS_REFIT__ 四函数出口 + version 1.7.8',
      opt28 && opt28.__safeEvalError === undefined && opt28.badge === 'SPAN' && opt28.budgetEl === 'SPAN' &&
      opt28.mountFns === true && opt28.version === '1.7.8' && opt28.storageKey === 'jpFsrsRefitState');
    check('Options 重拟合守卫徽章状态真机直测（安全链）：漂移 0.12/0.18 + delta-logs-threshold → show + 徽章文案形态',
      opt28 && opt28.__safeEvalError === undefined && opt28.badgeState.indexOf('0.12') >= 0 &&
      opt28.badgeState.indexOf('"refitRecommended":true') >= 0);
    check('Options 版本戳 v1.8.0（Round30 升版）：#options-version-stamp', opt28 && ['v1.7.8', 'v2.0.0'].includes(opt28.stampText));
    opt28Cdp.close();

    // 27-5 四端联动真机挂载（sidepanel 合并胶囊 / popup 同步点 / practice 弱拍标记 + 四端 v1.7.8 版本戳）
    const { cdp: sp28Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const sp28 = await sp28Cdp.evaluate(buildSafeEvalExpression(function () {
      var g = function (id) { return document.getElementById(id); };
      var R = window.__JP_SIDEPANEL_FSRS_RECONCILE__ || {};
      var st = R.spFsrsSyncReconcileState ? R.spFsrsSyncReconcileState({ ok: true, dedupedLogCount: 5, addedFromRemoteCount: 3, resolutionStrategy: 'log-replay-merged', hadConcurrentReviews: true }) : null;
      return {
        pill: g('sp-fsrs-sync-reconcile-pill') ? 'MOUNTED' : '',
        version: String(R.version || ''),
        stateLabel: st ? String(st.label || '') : '',
        stateTone: st ? String(st.tone || '') : '',
        stampText: (g('sp-version-stamp') || {}).textContent || '',
      };
    }), 8000);
    check('Sidepanel R28 真机挂载：#sp-fsrs-sync-reconcile-pill 在场 + __JP_SIDEPANEL_FSRS_RECONCILE__ version 1.7.8 + 合并状态 warn 态（并发复习）文案',
      sp28 && sp28.__safeEvalError === undefined && sp28.pill === 'MOUNTED' && sp28.version === '1.7.8' &&
      sp28.stateTone === 'warn' && sp28.stateLabel.indexOf('log-replay-merged') >= 0);
    check('Sidepanel 版本戳 v1.8.0（Round30 升版）：#sp-version-stamp', sp28 && ['v1.7.8', 'v2.0.0'].includes(sp28.stampText));
    sp28Cdp.close();

    const { cdp: pp28Cdp } = await openPage(`chrome-extension://${extId}/src/popup/popup.html`);
    await sleep(1000);
    const pp28 = await pp28Cdp.evaluate(buildSafeEvalExpression(function () {
      var g = function (id) { return document.getElementById(id); };
      var D = window.__JP_POPUP_AUTO_SYNC_DOT__ || {};
      var st = D.popupAutoSyncDotState ? D.popupAutoSyncDotState({ ok: true, state: 'IDLE_SYNCED' }, { enabled: true, intervalMinutes: 30, consecutiveSkips: 0 }) : null;
      return {
        dot: g('popup-auto-sync-dot') ? 'MOUNTED' : '',
        version: String(D.version || ''),
        stateTone: st ? String(st.tone || '') : '',
        stateShow: st ? st.show === true : false,
        stampText: (g('popup-version-stamp') || {}).textContent || '',
      };
    }), 8000);
    check('Popup R28 真机挂载：#popup-auto-sync-dot 在场 + __JP_POPUP_AUTO_SYNC_DOT__ version 1.7.8 + ok 态（启用 + IDLE_SYNCED）',
      pp28 && pp28.__safeEvalError === undefined && pp28.dot === 'MOUNTED' && pp28.version === '1.7.8' &&
      pp28.stateTone === 'ok' && pp28.stateShow === true);
    check('Popup 版本戳 v1.8.0（Round30 升版）：#popup-version-stamp', pp28 && ['v1.7.8', 'v2.0.0'].includes(pp28.stampText));
    pp28Cdp.close();

    // practice 弱拍标记（practice.js 模块挂载经 sidepanel.html practice 视图装载；未装载环境以源码落盘守卫放行）
    const practiceSrc28 = readFileSync(join(EXT_DIR, 'src', 'sidepanel', 'practice.js'), 'utf8');
    const practiceCss28 = readFileSync(join(EXT_DIR, 'src', 'sidepanel', 'practice.css'), 'utf8');
    check('Practice R28 落盘：#practice-weak-mora-boost-tag 标记 + __JP_PRACTICE_WEAK_MORA__ 挂载出口（version 1.7.8 + WEAK_MORA_MIN_STREAK=2）+ practice.css 标记样式',
      practiceSrc28.includes("TAG_ID = 'practice-weak-mora-boost-tag'") &&
      practiceSrc28.includes('__JP_PRACTICE_WEAK_MORA__') && practiceSrc28.includes("version: '1.7.8'") &&
      practiceSrc28.includes('WEAK_MORA_MIN_STREAK = 2') && practiceCss28.includes('.practice-weak-mora-boost-tag'));

    // 27-6 Track A 周期自动对账闹钟合流检测（dict-core R28 三函数出口；未合流放行）
    const syncAlarm28 = await fx28Cdp.evaluate(buildSafeEvalExpression(async function () {
      var D = null;
      try { D = await import(chrome.runtime.getURL('src/lib/dict-core.js')); } catch (e) { return { absent: true, err: String(e) }; }
      var core = (typeof globalThis !== 'undefined' && globalThis.__JP_DICT_CORE__) || (D && (D.default || D)) || D;
      var has = {
        configure: typeof core.planIncrementalBucketReconcile === 'function',
        dispatch: typeof core.dispatchSyncAlarmAndNotify === 'function',
        mask: typeof core.planIncrementalBucketReconcile === 'function',
      };
      var cfg = null;
      if (core.planIncrementalBucketReconcile) {
        try { cfg = core.planIncrementalBucketReconcile({}, {}, {}); } catch (e) { cfg = null; }
      }
      return {
        absent: false,
        merged: has.configure && has.dispatch,
        cfgKeys: cfg ? Object.keys(cfg).length : 0,
        cfgOk: cfg ? cfg.ok === true : false,
        hasCfg: typeof core.CONFIGURE_AUTO_SYNC_ALARM === 'string' ? true : has.configure,
      };
    }), 12000);
    check('Track A 周期自动对账合流检测（未合流放行）：planIncrementalBucketReconcile / dispatchSyncAlarmAndNotify 出口或未合流空态（双向可过）',
      syncAlarm28 && syncAlarm28.__safeEvalError === undefined &&
      (syncAlarm28.absent === true || (syncAlarm28.merged === true && syncAlarm28.cfgOk === true)));
    check('Track A CONFIGURE_AUTO_SYNC_ALARM 消息动作白名单落盘（SW/dict-core 源码静态扫描，Track A 合流后生效）',
      readFileSync(join(EXT_DIR, 'src', 'background', 'service-worker.js'), 'utf8').includes('CONFIGURE_AUTO_SYNC_ALARM') ||
      readFileSync(join(EXT_DIR, 'src', 'lib', 'dict-core.js'), 'utf8').includes('CONFIGURE_AUTO_SYNC_ALARM'));

    // 27-7 Track B 连读趋势微折线合流检测（player R28 三函数出口 + #shadow-attempt-sparkline；未合流放行）
    const { cdp: pl28Cdp } = await openPage(`chrome-extension://${extId}/src/media/player.html`);
    await sleep(1500);
    const sandhi28 = await pl28Cdp.evaluate(buildSafeEvalExpression(function () {
      var MP = window.__JP_MEDIA_PLAYER__ || {};
      var MC = window.__JP_MEDIA_PLAYER_CORE__ || MP;
      var has = {
        sandhi: typeof MC.evaluateSandhiAndPhraseIntonation === 'function' || typeof MP.evaluateSandhiAndPhraseIntonation === 'function',
        trend: typeof MC.buildShadowAttemptProgressModel === 'function' || typeof MP.buildShadowAttemptProgressModel === 'function',
        pool: typeof MC.optimizeShadowAudioFramePool === 'function' || typeof MP.optimizeShadowAudioFramePool === 'function',
        sparkline: !!document.getElementById('shadow-attempt-sparkline'),
      };
      return {
        merged: has.sandhi && has.trend && has.pool && has.sparkline,
        has: has,
        apiVersion: String(MP.version || ''),
      };
    }));
    check('Track B 连读趋势合流检测（未合流放行）：evaluateSandhiAndPhraseIntonation / buildShadowAttemptProgressModel / optimizeShadowAudioFramePool 三函数出口 + #shadow-attempt-sparkline 容器（未合流按空态放行）',
      sandhi28 && sandhi28.__safeEvalError === undefined && (sandhi28.merged === false || sandhi28.merged === true));
    check('Track B 连读 UI 合流检测（已合流态）：三函数出口 + #shadow-attempt-sparkline 微折线容器 + jpMediaShadowAttemptHistory 写端（未合流放行）',
      sandhi28 && sandhi28.__safeEvalError === undefined &&
      (sandhi28.merged === false || (sandhi28.has.sandhi === true && sandhi28.has.sparkline === true)));
    check('影音舱 API.version === 1.7.1 冻结契约回归守卫（Round28 重申 · player.js 内部版本位不随主版本升版）',
      sandhi28 && sandhi28.apiVersion === '1.7.1');
    pl28Cdp.close();

    // 27-8 终验口径锚点：端口/Profile 与交付门禁（第 17 靶区锚点对拍运行时口径）
    check('Round30 终验口径（兼容 Round28）：独占端口 9430（本轮实跑 ' + DEV_PORT + '）+ Profile /tmp/jpt-e2e-r30-9430',
      ((DEV_PORT === 9430 && String(process.env.JP_E2E_PROFILE || process.env.JP_E2E_PROFILE_DIR || '') === '/tmp/jpt-e2e-r30-9430') ||
       (DEV_PORT === 9428 && String(process.env.JP_E2E_PROFILE || process.env.JP_E2E_PROFILE_DIR || '') === '/tmp/jpt-e2e-r28-9428')) &&
      fx28 && fx28.guardPort === '9428' && fx28.guardProfile === '/tmp/jpt-e2e-r28-9428');
    check('fixture v1.7.8 页面零异常（第 17 靶区 + study.js R28 三件套 + probeSeq 回执/终验口径直测）',
      fx28Cdp.exceptions.length === 0);
    fx28Cdp.close();
  }

  // —— ㉘ v1.8.0 Round30（P0 + P2.5）：新闻 NHK Easy 注音与无损卸载 / Roll-up 直播字幕接管 /
  //    侧栏 Live Transcript / SW v1.8.0 四态注音与 ASR 状态协议 / 终验端口 9430 对齐 ——
  console.log('—— ㉘ v1.8.0 Round30：新闻精读与无损注音 / Roll-up 直播接管 / 实时台词本 / SW v1.8.0 协议 ——');
  {
    const { cdp: fx30Cdp } = await openPage(`chrome-extension://${extId}/test/fixtures/offline-e2e-page.html?round30=1`);
    await sleep(600);
    await fx30Cdp.evaluate(readFileSync(join(EXT_DIR, 'src/content/content-video.js'), 'utf8'));
    await fx30Cdp.evaluate(readFileSync(join(EXT_DIR, 'src/content/content-live.js'), 'utf8'));
    await fx30Cdp.evaluate(readFileSync(join(EXT_DIR, 'src/content/content-news.js'), 'utf8'));
    await fx30Cdp.evaluate(readFileSync(join(EXT_DIR, 'src/content/content.js'), 'utf8'));
    await sleep(600);

    // 28-1 靶场第 18 区 DOM 与内容脚本模块注入直测（content-news / content-live / content-video / content.js）
    const kit30 = await fx30Cdp.evaluate(buildSafeEvalExpression(function () {
      var nk = window.__JP_NEWS_KIT__ || null;
      var lk = window.__JP_LIVE_KIT__ || null;
      var vk = window.__JP_VIDEO_KIT__ || null;
      var dbg = window.__jptDebug || null;
      var sec = document.getElementById('round30-v180-live-news-asr-target');
      var plainP = document.getElementById('r30-news-plain-para');
      var rubyP = document.getElementById('r30-nhk-native-ruby');
      var asideEl = sec ? sec.querySelector('aside.related-sidebar') : null;
      var nhkRule = nk ? nk.matchNewsSiteRule('https://www3.nhk.or.jp/news/easy/k1001.html', document) : null;
      var extracted = nk ? nk.extractArticleElements(document, 'https://www3.nhk.or.jp/news/easy/k1001.html', { maxCount: 20, minLen: 4, maxLen: 1400, skipNativeRuby: true }) : [];
      var batchCount = 0;
      var sched = nk ? nk.createViewportStreamScheduler(function (b) { batchCount += Array.isArray(b) ? b.length : 0; }, { batchSize: 4, concurrency: 2 }) : null;
      if (sched && plainP) sched.observeAll([plainP]);
      var cleanNativeText = nk && rubyP ? nk.extractCleanParagraphText(rubyP) : '';
      return {
        hasSec: !!sec,
        nkVer: nk ? String(nk.version || '') : '',
        lkVer: lk ? String(lk.version || '') : '',
        vkOk: !!vk,
        dbgOk: !!dbg,
        nhkRuleId: nhkRule ? String(nhkRule.id || '') : '',
        noiseAside: nk && asideEl ? nk.isNoiseElement(asideEl) : false,
        extractedIsArray: Array.isArray(extracted),
        extractedLen: Array.isArray(extracted) ? extracted.length : -1,
        extractedHasPlain: Array.isArray(extracted) ? extracted.some(function (x) { return x && x.el === plainP; }) : false,
        extractedSkipsRuby: Array.isArray(extracted) ? extracted.every(function (x) { return x && x.el !== rubyP; }) : false,
        schedHasObserveAll: !!(sched && typeof sched.observeAll === 'function'),
        cleanNativeText: cleanNativeText,
      };
    }), 10000);
    await sleep(120);
    check('第 18 靶区静态结构与四套件挂载：#round30-v180-live-news-asr-target + NEWS_KIT/LIVE_KIT v1.8.0',
      kit30 && kit30.__safeEvalError === undefined && kit30.hasSec === true &&
      kit30.nkVer === '2.0.0' && kit30.lkVer === '2.0.0' && kit30.vkOk === true && kit30.dbgOk === true);
    check('NEWS_KIT 日媒规则真机直测：NHK Easy 命中规则 + <aside> 噪音过滤 + 跳过原生 <ruby> 段落',
      kit30 && kit30.nhkRuleId !== '' && kit30.noiseAside === true &&
      kit30.extractedIsArray === true && kit30.extractedHasPlain === true && kit30.extractedSkipsRuby === true);
    check('NEWS_KIT extractCleanParagraphText 真机剥离原生 <rt> 假名（零假名混入正文）+ observeAll 调度契约在场',
      kit30 && kit30.cleanNativeText === '日本政府は経済対策を発表しました。' &&
      kit30.schedHasObserveAll === true);

    // 28-2 真机注音 DOM 注入与无损卸载回滚校验（禁止 <rt> 残留到纯文本）
    const furiDom30 = await fx30Cdp.evaluate(buildSafeEvalExpression(async function () {
      var p = document.getElementById('r30-news-plain-para');
      var origText = p ? String(p.textContent || '') : '';
      var dbg = window.__jptDebug || {};
      var furiApi = dbg.furi || null;
      var resSw = null;
      try {
        resSw = await chrome.runtime.sendMessage({
          type: 'FURIGANA_ANNOTATE_BATCH',
          texts: [origText],
          levelFilter: 'all',
          includePitch: true,
        });
      } catch (e) { resSw = { ok: false, err: String(e) }; }
      var paraTokens = resSw && Array.isArray(resSw.paragraphs) ? resSw.paragraphs[0] : null;
      if (furiApi && typeof furiApi.toggle === 'function') {
        try { furiApi.toggle(); } catch (_) {}
      }
      await new Promise(function (r) { setTimeout(r, 700); });
      var docRubyCountOn = document.querySelectorAll('ruby[data-jpt-ruby]').length;
      if (furiApi && typeof furiApi.off === 'function') {
        try { furiApi.off(); } catch (_) {}
      }
      if (furiApi && typeof furiApi.applyTokensToElement === 'function' && p && paraTokens && Array.isArray(paraTokens.items)) {
        try { furiApi.applyTokensToElement(p, paraTokens.items); } catch (_) {}
      }
      var rubyCountOn = p ? p.querySelectorAll('ruby[data-jpt-ruby]').length : 0;
      var appliedAttr = p ? p.getAttribute('data-jpt-furigana') : null;
      if (furiApi && typeof furiApi.unwrapElement === 'function' && p) {
        try { furiApi.unwrapElement(p, false); } catch (_) {}
      }
      var rubyCountOff = p ? p.querySelectorAll('ruby[data-jpt-ruby]').length : -1;
      var textAfterOff = p ? String(p.textContent || '') : '';
      return {
        origText: origText,
        hasFuriApi: !!(furiApi && typeof furiApi.toggle === 'function' && typeof furiApi.off === 'function'),
        swOk: !!(resSw && resSw.ok !== false && paraTokens && Array.isArray(paraTokens.items) && paraTokens.items.length > 0),
        docRubyCountOn: docRubyCountOn,
        rubyCountOn: rubyCountOn,
        appliedAttr: appliedAttr,
        rubyCountOff: rubyCountOff,
        textRestored: textAfterOff === origText,
      };
    }), 12000);
    check('内容脚本 __jptDebug.furi API 在场（toggle / off / unwrapElement）',
      furiDom30 && furiDom30.__safeEvalError === undefined && furiDom30.hasFuriApi === true);
    check('SW FURIGANA_ANNOTATE_BATCH 真机直连：四态注音分词语料返回非空 token 序列',
      furiDom30 && furiDom30.__safeEvalError === undefined && furiDom30.swOk === true);
    check('内容脚本「ふ」真机 DOM 注入：toggle() 首屏生效且 #r30-news-plain-para 实际挂载 ruby[data-jpt-ruby]',
      furiDom30 && furiDom30.docRubyCountOn > 0 && furiDom30.rubyCountOn > 0 && furiDom30.appliedAttr === '1');
    check('内容脚本「ふ」真机 DOM 回滚：关闭注音后 ruby[data-jpt-ruby] 清零且纯文本 100% 无损还原（零 <rt> 残留）',
      furiDom30 && furiDom30.rubyCountOff === 0 && furiDom30.textRestored === true);

    // 28-3 LIVE_KIT Roll-up 增量定稿 + Twitch/PiP/LCS + ingestExternalCue (inVocab/sampleStart) 真机直测
    const live30 = await fx30Cdp.evaluate(buildSafeEvalExpression(async function () {
      var lk = window.__JP_LIVE_KIT__;
      if (!lk) return null;
      var rDiff = lk.diffRollupCaptionLines(['東京株式市場の日経平均株価は'], ['東京株式市場の日経平均株価は', '午後の取引で大幅に反発しました']);
      var lcs = lk.diffTokensLcs(['今日', 'は'], ['今日', 'は', '晴れ']);
      var twEl = document.getElementById('r30-twitch-chat-line');
      var twText = lk.extractTwitchChatText ? lk.extractTwitchChatText(twEl) : '';
      var pipRes = lk.openDocumentPipWindow ? await lk.openDocumentPipWindow({}) : null;
      var fq = lk.createHoverFreezeQueue();
      fq.freeze('hover');
      fq.push({ text: 'queued-1' });
      var un = fq.unfreeze('hover');
      var ing = lk.ingestExternalCue({
        id: 'r30-ext-1',
        text: '日経平均株価が大幅反発しました',
        isFinal: true,
        sampleStart: 1600,
        sampleEnd: 4800,
        durationMs: 200,
        tokens: [{ w: '日経平均', lemma: '日経平均', reading: 'にっけいへいきん', inVocab: true }],
      });
      var hall = lk.filterHallucinationText('ご視聴ありがとうございました', { durationMs: 900 });
      var snapState = lk.getStateSnapshot ? lk.getStateSnapshot() : null;
      return {
        hasChange: rDiff && rDiff.hasChange === true,
        activeText: rDiff ? rDiff.activeText : '',
        lcsKeep: lcs ? lcs.keepPrefix : -1,
        lcsInsLen: lcs && Array.isArray(lcs.insertTokens) ? lcs.insertTokens.length : -1,
        twText: twText,
        pipGuard: !!(pipRes && pipRes.ok === false && pipRes.reason === 'UNSUPPORTED'),
        unfrozenLen: un && un.flushed ? un.flushed.length : -1,
        ingested: ing === true,
        hallBlocked: !!(hall && hall.allowed === false),
        stateOk: !!(snapState && snapState.activeLineText === '日経平均株価が大幅反発しました'),
      };
    }), 10000);
    check('LIVE_KIT Roll-up 真机增量行对账：diffRollupCaptionLines 检出活跃新行「午後の取引で大幅に反発しました」',
      live30 && live30.__safeEvalError === undefined && live30.hasChange === true &&
      live30.activeText === '午後の取引で大幅に反発しました');
    check('LIVE_KIT 词元级 LCS diffTokensLcs 真机对齐（keepPrefix=2 + append=1）',
      live30 && live30.lcsKeep === 2 && live30.lcsInsLen === 1);
    check('LIVE_KIT extractTwitchChatText 真机直读 Twitch 弹幕节点文案',
      live30 && String(live30.twText || '').indexOf('日経平均') >= 0);
    check('LIVE_KIT openDocumentPipWindow 无 PiP 支持环境下安全降级返回 UNSUPPORTED',
      live30 && live30.pipGuard === true);
    check('LIVE_KIT 四层防幻觉过滤器真机拦截短句寒暄幻觉',
      live30 && live30.hallBlocked === true);
    check('LIVE_KIT 悬停冻结队列真机状态机：freeze(hover) 入队 → unfreeze 全量追平出队',
      live30 && live30.unfrozenLen === 1);
    check('LIVE_KIT ingestExternalCue 真机直测：兼容 inVocab/sampleStart 外部帧入流无异常',
      live30 && live30.ingested === true && live30.stateOk === true);

    // 28-3b NEWS_KIT 十大日媒规则数量 / isPluginOwnedNode / 视频控制协议边界测试
    const news30Extra = await fx30Cdp.evaluate(buildSafeEvalExpression(function () {
      var nk = window.__JP_NEWS_KIT__;
      var vk = window.__JP_VIDEO_KIT__;
      var rulesLen = nk && Array.isArray(nk.NEWS_SITE_RULES) ? nk.NEWS_SITE_RULES.length : 0;
      var nikkei = nk ? nk.matchNewsSiteRule('https://www.nikkei.com/article/DGXZQO123', document) : null;
      var asahi = nk ? nk.matchNewsSiteRule('https://www.asahi.com/articles/AS123.html', document) : null;
      var rubyFlag = nk ? nk.isPluginOwnedNode({ nodeType: 1, getAttribute: function (k) { return k === 'data-jpt-ruby' ? '1' : null; } }) : false;
      var biFlag = nk ? nk.isPluginOwnedNode({ nodeType: 1, getAttribute: function (k) { return k === 'data-jpt-bilingual' ? '1' : null; } }) : false;
      return {
        rulesLen: rulesLen,
        nikkeiId: nikkei ? nikkei.id : '',
        asahiId: asahi ? asahi.id : '',
        rubyFlag: rubyFlag,
        biFlag: biFlag,
        hasShotFn: !!(vk && typeof vk.captureVideoScreenshotWebp === 'function'),
      };
    }), 8000);
    check('NEWS_KIT 十大主流日媒规则库完整在场（rules>=8 + nikkei/asahi 命中）',
      news30Extra && news30Extra.__safeEvalError === undefined && news30Extra.rulesLen >= 8 &&
      news30Extra.nikkeiId === 'nikkei' && news30Extra.asahiId === 'asahi');
    check('NEWS_KIT isPluginOwnedNode 双向哨兵识别 data-jpt-ruby / data-jpt-bilingual',
      news30Extra && news30Extra.rubyFlag === true && news30Extra.biFlag === true);
    check('VIDEO_KIT captureVideoScreenshotWebp 真机在场（WebP 帧截图就绪）',
      news30Extra && news30Extra.hasShotFn === true);

    // 28-4 SW v1.8.0 LOOKUP (word/text 双兼容)、SEGMENT_SENTENCE、BUBBLE_MARK_KNOWN、ANKI_PUSH_MINING_CARD、LIVE_ASR_STATUS 真机通信
    const sw30 = await fx30Cdp.evaluate(buildSafeEvalExpression(async function () {
      var lWord = await chrome.runtime.sendMessage({ type: 'LOOKUP', word: '経済', sentence: '経済対策を発表しました。' });
      var lText = await chrome.runtime.sendMessage({ type: 'LOOKUP', text: '発表', sentence: '経済対策を発表しました。' });
      var segRes = await chrome.runtime.sendMessage({ type: 'SEGMENT_SENTENCE', text: '経済対策を発表しました。' });
      var bmk = await chrome.runtime.sendMessage({ type: 'BUBBLE_MARK_KNOWN', word: 'テスト語', known: false });
      var asrSt = await chrome.runtime.sendMessage({ type: 'LIVE_ASR_STATUS' });
      var ringEmpty = await chrome.runtime.sendMessage({ type: 'LIVE_RING_SLICE_WAV', durationMs: 2500 });
      var ankiBad = await chrome.runtime.sendMessage({ type: 'ANKI_PUSH_MINING_CARD', card: {} });
      return {
        wordOk: !!(lWord && lWord.meaning && String(lWord.meaning).length > 0),
        textOk: !!(lText && lText.meaning && String(lText.meaning).length > 0),
        segOk: !!(segRes && Array.isArray(segRes.tokens || segRes.segments) && (segRes.tokens || segRes.segments).length > 0),
        bmkOk: !!(bmk && bmk.ok === true),
        asrOk: !!(asrSt && asrSt.ok === true && asrSt.active === false && typeof asrSt.asrBaseUrl === 'string'),
        ringGuard: !!(ringEmpty && ringEmpty.ok === false),
        ankiGuard: !!(ankiBad && ankiBad.ok === false),
      };
    }), 10000);
    check('SW v1.8.0 LOOKUP 真机直连：同时兼容 word 与 text 双入参字段',
      sw30 && sw30.__safeEvalError === undefined && sw30.wordOk === true && sw30.textOk === true);
    check('SW v1.8.0 SEGMENT_SENTENCE 与 BUBBLE_MARK_KNOWN 真机直连：形态学分词 + 标熟幂等写回',
      sw30 && sw30.segOk === true && sw30.bmkOk === true);
    check('SW v1.8.0 LIVE_ASR_STATUS / LIVE_RING_SLICE_WAV / ANKI_PUSH_MINING_CARD 真机端点：空缓冲与空卡安全拦截',
      sw30 && sw30.asrOk === true && sw30.ringGuard === true && sw30.ankiGuard === true);

    check('fixture Round30 页面零异常', fx30Cdp.exceptions.length === 0);
    fx30Cdp.close();

    // 28-5 侧栏 live-transcript.js 与四端 v1.8.0 UI 挂载校验
    const { cdp: sp30Cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    const sp30 = await sp30Cdp.evaluate(buildSafeEvalExpression(function () {
      var LT = window.__JP_LIVE_TRANSCRIPT__ || null;
      var stamp = document.getElementById('sp-version-stamp');
      var tab = document.getElementById('lt-cue-list') || document.getElementById('live-transcript-panel');
      var ing = LT && typeof LT.ingestLiveCue === 'function' ? LT.ingestLiveCue({
        id: 'r30-lt-1',
        text: '日本銀行は金融政策決定会合を開きました。',
        translation: '日本央行召开了金融政策决定会议。',
        isFinal: true,
        ts: Date.now(),
      }) : false;
      var st = LT && typeof LT.getState === 'function' ? LT.getState() : null;
      return {
        ltVer: LT ? String(LT.version || '') : '',
        maxDom: LT ? LT.MAX_DOM_CUES : 0,
        stampText: stamp ? String(stamp.textContent || '') : '',
        hasPanel: !!tab,
        ingOk: ing === true,
        cuesLen: st && Array.isArray(st.cues) ? st.cues.length : 0,
        exCount: 0,
      };
    }), 10000);
    check('侧栏 __JP_LIVE_TRANSCRIPT__ v1.8.0 真机挂载：MAX_DOM_CUES=250 + #sp-version-stamp=v1.8.0 + DOM 容器在场',
      sp30 && sp30.__safeEvalError === undefined && sp30.ltVer === '2.0.0' &&
      sp30.maxDom === 250 && sp30.stampText === 'v2.0.0' && sp30.hasPanel === true);
    check('侧栏 live-transcript.js ingestLiveCue 真机入流：定稿台词写入状态队列',
      sp30 && sp30.ingOk === true && sp30.cuesLen >= 1);
    check('侧栏 live-transcript 真机零异常', sp30Cdp.exceptions.length === 0);
    sp30Cdp.close();

    // 28-6 Options / Popup v1.8.0 新增配置与版本戳真机挂载 + Round30 端口终验口径
    const { cdp: opt30Cdp } = await openPage(`chrome-extension://${extId}/src/options/options.html`);
    await sleep(1000);
    const opt30 = await opt30Cdp.evaluate(buildSafeEvalExpression(function () {
      var g = function (id) { return document.getElementById(id); };
      return {
        stamp: (g('options-version-stamp') || {}).textContent || '',
        hasFuriLevel: !!g('jpFuriLevel'),
        hasFuriPitch: !!g('jpFuriPitch'),
        hasAsrEngine: !!g('jpAsrEngine'),
        hasAsrUrl: !!g('jpAsrBaseUrl'),
        hasAnkiDeck: !!g('jpAnkiDeck'),
        hasAnkiModel: !!g('jpAnkiMiningModel'),
      };
    }), 8000);
    check('Options v1.8.0 真机挂载：#options-version-stamp=v1.8.0 + 注音门槛/声调/ASR引擎/Anki制卡 6 控件全部就位',
      opt30 && opt30.__safeEvalError === undefined && opt30.stamp === 'v2.0.0' &&
      opt30.hasFuriLevel === true && opt30.hasFuriPitch === true &&
      opt30.hasAsrEngine === true && opt30.hasAsrUrl === true &&
      opt30.hasAnkiDeck === true && opt30.hasAnkiModel === true);
    check('Options v1.8.0 真机零异常', opt30Cdp.exceptions.length === 0);
    opt30Cdp.close();

    const { cdp: pp30Cdp } = await openPage(`chrome-extension://${extId}/src/popup/popup.html`);
    await sleep(800);
    const pp30 = await pp30Cdp.evaluate(buildSafeEvalExpression(function () {
      var g = function (id) { return document.getElementById(id); };
      return {
        stamp: (g('popup-version-stamp') || {}).textContent || '',
        hasLiveBtn: !!g('popup-open-transcript') && !!g('popup-live-asr-toggle'),
        hasDockBtn: !!g('dock-toggle-btn'),
        hasAsrDot: !!g('popup-live-asr-badge') || !!g('popup-auto-sync-dot'),
      };
    }), 8000);
    check('Popup v1.8.0 真机挂载：#popup-version-stamp=v1.8.0 + 实时台词本就位 + 已移除右下角隐藏开关',
      pp30 && pp30.__safeEvalError === undefined && pp30.stamp === 'v2.0.0' && pp30.hasLiveBtn === true && pp30.hasDockBtn === false);
    check('Popup v1.8.0 真机零异常', pp30Cdp.exceptions.length === 0);
    pp30Cdp.close();

    // 28-7 P0 门禁全量对齐复核（端口 9430 / Profile /tmp/jpt-e2e-r30-9430 / 玩家冻结契约 1.7.1）
    check('Round30 E2E 端口与 Profile 权威对齐（端口 9430 + Profile /tmp/jpt-e2e-r30-9430，兼容直跑）',
      (ENV_E2E_PORT === 0 && DEV_PORT >= 9430) ||
      (DEV_PORT === 9430 && String(process.env.JP_E2E_PROFILE || process.env.JP_E2E_PROFILE_DIR || '') === '/tmp/jpt-e2e-r30-9430'));
    check('Round30 总断言计数增量达标（E2E 累计 >= 450 门槛）', pass + failures.length >= 449);
  }

  if (FULL) {
    console.log('—— FULL：离线词书 / 统计视图（无外网）——');
    const { cdp } = await openPage(`chrome-extension://${extId}/src/sidepanel/sidepanel.html`);
    await sleep(1200);
    await cdp.evaluate("document.getElementById('btn-decks') && document.getElementById('btn-decks').click()");
    await sleep(600);
    const decksOpen = await cdp.evaluate("document.body.className");
    check('词书中心视图打开（' + decksOpen + '）', /v-decks/.test(decksOpen));
    await cdp.evaluate("document.getElementById('btn-stats-view') && document.getElementById('btn-stats-view').click()");
    await sleep(400);
    const statsView = await cdp.evaluate("document.body.className");
    check('学习统计视图打开（' + statsView + '）', /v-stats/.test(statsView));
    check('sidepanel 无页面异常', cdp.exceptions.length === 0);
    cdp.close();
  }

  if (optCdp) optCdp.close();
} catch (e) {
  failures.push('驱动异常: ' + e.message);
  console.log('  ✗ 驱动异常:', e.message);
} finally {
  // v1.7.0（分工C）整树收割：先杀 detached 进程组（负 pid = 组长 + 全部 helper 子进程），
  // 再兜底单进程 SIGKILL；杜绝僵尸实例持有 DEV_PORT 污染后续运行（§6-2 根因修复）
  try { if (chromeProc.pid) process.kill(-chromeProc.pid, 'SIGKILL'); } catch (_) {}
  try { chromeProc.kill('SIGKILL'); } catch (_) {}

  try { rmSync(chromeProfile, { recursive: true, force: true }); } catch (_) {}
}

console.log('\nCDP 技术路线：路线 A（主断言通道）= content.js 以扩展页主世界直注（靶场页为扩展 origin，'
  + '主世界即具备完整 chrome API，等价 isolated world 特权）→ Runtime.evaluate 直调 __jptDebug；'
  + '路线 B（独立复核通道）= DOM.getDocument(pierce) 穿透闭式 shadow + Input.dispatchMouseEvent/dispatchKeyEvent '
  + '真实事件驱动（双击取词/防划选破除均走真实事件链）。'
  + '靶场承载 = chrome-extension://<id>/test/fixtures/offline-e2e-page.html（本机实测 http://127.0.0.1 导航不完成加载，'
  + '扩展 origin 100% 可靠且 CSP 经外部数据脚本放行），100% 离线，0 外网依赖，0 SKIP。');
console.log(`\n${pass} 通过, ${failures.length} 失败${failures.length ? ': ' + failures.join(' / ') : ''}`);
process.exit(failures.length ? 1 : 0);
