# Changelog

## [2.0.0]

100% free, zero-API-key major release upgrading translation speed & quality, pronunciation, X/article reading, YouTube/Twitch VOD & live subtitles, and FSRS vocabulary review:

- **Deinflection & Japanese Internet/X/VTuber Slang (`src/lib/dict-core.js`)**:
  - Rebuilt `DEINFLECT_RULES` + `localDictLookupInflected` with POS-class validation, complete 9-row godan conjugations, casual/spoken contractions, and frequency tie-breaking (eliminating false noun/numeral collisions).
  - Added ~200 curated Japanese Internet / X / VTuber / live-stream slang entries (`草`, `www`, `てぇてぇ`, `推し`, `ガチ`, `エモい`, `バズる`, `沼る`, `ワンチャン`, `8888`, etc.) and spoken elongation normalizer (`すげえええ` → `すごい`, `やばっ` → `やばい`).
- **Free Multi-Engine MT Cascade, Batching & L2 Cache (`src/background/sw-translate.js`)**:
  - 100% free cascade: Chrome on-device `Translator` (feature-detected) → Google `gtx` (forced `sl=ja` on Japanese text, POST for long text, `AbortController`) → Microsoft Edge Free Neural Translator (cached JWT + native JSON array batching) → 450ms staggered `clients5` hedge → MyMemory.
  - Added `BATCH_TRANSLATE_SENTENCES`, persistent IndexedDB L2 MT cache (`jp-mt-cache-v1`, 5,000-entry LRU, 14-day TTL), and in-flight single-flight deduplication; fixed `versions.json` IDB cache keys for `names2`/`namesKana2` & `loadReverseDict()`.
- **Free Neural TTS, Offscreen Playback, Auto-Pronounce & Pitch Accent (`src/background/sw-tts.js`, `src/background/offscreen.js`, `src/lib/tts.js`, `src/lib/romaji.js`)**:
  - Added 100% free TTS cascade (optional local VOICEVOX/AivisSpeech → Google Translate TTS MP3 → Web Speech fallback) with IndexedDB audio blob cache (`jp-tts-cache-v1`), CSP-safe Offscreen playback (`0.75x`/`1.0x`/`1.25x`), and `autoSpeakOnSelect` (default ON) auto-pronunciation on word selection.
  - Fixed Tokyo pitch accent rendering (`i > 0 && i < k` and independent `っ`/`ッ`/`ー` morae), kana-only pitch lookup fallback, and `romaji.js` (`nn`, `n'`, `tch`, `m`+`b/p`, Kunrei-shiki, `l`-small kana).
- **X (Twitter) & Web Reading UX (`src/content/content.js`, `src/content/content-news.js`, `src/popup/*`, `src/options/*`)**:
  - Added native X (`x.com`/`twitter.com`) `[data-testid="tweetText"]` bilingual engine with inline `訳` buttons, Light/Dim/Lights-Out theme detection, detached-node pruning, and instant `Shift+Hover` zero-click lookup (`CSS.highlights`), plus decluttered bubble, collapsible FAB dock, streamlined Popup quick toggles, and 4-tab dark-mode Options.
- **YouTube & Twitch VOD Dual Subtitles & Flicker-Free Live Overlay (`src/content/content-video.js`, `src/content/content-live.js`, `src/background/sw-live-asr.js`, `src/background/offscreen-asr.js`, `src/sidepanel/live-transcript.js`)**:
  - Added YouTube/Twitch VOD interactive dual-language subtitles with 30s batch prefetch, clickable word tokens, auto-pause/auto-resume, cue shortcuts (`Alt+Left`/`Right`/`R`/`L`/`T`), one-click `★ 存句`, and Side Panel transcript sync.
  - Made Live Overlay flicker-free, draggable/resizable, and default bilingual, with hardened ASR timeouts/reconnects and tab-close cleanup.
- **FSRS-4.5 & Study Loop (`src/lib/study.js`, `src/lib/export.js`, `src/sidepanel/*`)**:
  - Fixed FSRS-4.5 initial stability `S0(G)` / `D0(G)`, added live predicted interval labels (`1/2/3/4`), Anki-style 10m in-session relearning, `REVIEW_UNDO` persistence, `🎧 听音` audio-first review mode, 3-tab Side Panel navigation, and enriched pitch/JLPT/timestamped CSV/TSV/Markdown/AnkiConnect exports.

## v1.8.0

- First open-source release of 日语划词翻译 (Japanese Reading Assistant).
- Source snapshot: binary assets (icons, morph-grammar.bin, pdf.js CMaps) omitted — see docs/BINARY-ASSETS.md.
- Proper-noun tables split into two files each for GitHub push limits; merged at runtime.

## Earlier releases (1.4.8 → 1.7.3, pre-open-source)

- **v1.7.3（Round 23）影音舱 A-B 收集册一键 ZIP 多媒体打包、波形智能吸附与副字幕卡拉OK独立偏移**：
  - **A-B 收集册全量多媒体 ZIP 打包**：「📦 打包媒体库 ZIP」一键将收集册内全部 A-B 选区合成 WAV 音频切片（当前媒体已解码时逐段取真实 16kHz 采样切片，否则 440Hz 引导波形保底）并连同 5 列 Anki TSV（含 `[sound:jp-ab-<起ms>-<止ms>.wav]` 音频引用）打包为单个 `jp-ab-collection.zip` 下载，导入 Anki 一步到位；归档由零依赖纯 JS 生成标准 PKZIP（Local File Header + Central Directory + EOCD + CRC32 查表，STORE 模式），Node 与浏览器通用；
  - **波形端点智能吸附（Snap-to-Voice）**：「🎵 合成选区 WAV」接入 `snapAbSegmentToVoiceBounds` 波形振幅吸附——按 20ms 短时窗口 RMS 能量在选区 ±1s 邻域探测首尾有效发声边界并保留 60ms 安全余量，避免 A-B 打点偏移导致的切音截断；全静音或吸附后不足 300ms 自动安全回退原区间，无解码 PCM 时优雅降级为不偏移；
  - **副字幕卡拉OK独立时序偏移微调**：控制栏新增「🎤 副卡拉OK偏移」滑块（±5000ms、步长 100、`0ms 重置` 一键归零，`jpMediaSubKaraokeOffsetMs` 持久化记忆），独立于主字幕时间轴偏移作用于双轨卡拉OK渲染时钟（正值延后高亮、负值提前），修正外挂双语副行字幕的微小音节延迟；
  - **专项测试扩容**：`test/test-video-adapter.mjs` 突破千项断言大关（**1,009 项全绿**，净增 72 项），覆盖 ZIP 归档逐字节交叉验证（独立 CRC32 实现与 PKZIP 结构解析器）、吸附正负钳制与回退边界、偏移渲染时钟同屏高亮联动。
- **v1.6.8（Round 18）快照环形队列与自定义词块、影音舱多维控制与选区导出、AudioWorklet 跟读闭环与从句树**：
  - **快照环形队列 GC 与自定义句型扩展**：构建 `jpSyncSnapshotHistory` 多槽位环形快照队列（默认保留 3 份）与 UTF-8 字节空间审计；新增 `LIST_SYNC_SNAPSHOTS`、`PRUNE_SYNC_SNAPSHOTS`、`ROLLBACK_LAST_SYNC_MERGE`（支持按快照 ID 精准回滚）端点；新增 `jpCustomGrammarChunks` 持久化与 JSON/CSV 批量导入导出，SW 分词与语法剖析自动并入用户自定义语法词块；
  - **影音舱多维控制与 A-B 选区导出**：影音舱新增常驻倍速胶囊（0.5x~2.0x）与实时字幕样式微调浮层（字体大小、背景透明度、双语上下层颠倒）；播放列表抽屉支持拖拽重排与非标准命名异名字幕手动重新关联；A-B 选区支持「💾 导出选区 WAV」无损音频切片与「★ 存为无词例句回忆卡」；
  - **AudioWorklet 跟读引擎与历史评分闭环**：升级现代 `AudioWorkletNode` 采样引擎（自动降级 `ScriptProcessorNode` 与合成波形），实现零丢帧音频采集；跟读评分沉淀回写生词条目（`shadowingGrade`、`bestShadowingScore` 等），跨端同步支持跟读最高分保高合并；生词列表行与复习卡正面展示 `🎙️ S` 徽标，侧栏统计面板新增跟读达成率仪表盘；
  - **长难句主从从句嵌套树（Clause Tree）**：纯算法构建三层主从从句嵌套树 `buildSentenceClauseTree`（条件/原因/让步/修饰 → 主句核心），内置句型词块保护区防误切；划词气泡与侧栏长难句剖析卡片支持直观可视化树节点展示；
  - **全量测试防线扩容**：全局 17 套自动化测试套件总断言数攀升至 **2,333 项全绿（0 失败，0 SKIP）**，生成 `releases/japanese-popup-translator-v1.6.8.zip` 与备份快照。
- **v1.6.7（Round 17）复合短语/句型词块融合、WebDAV快照回滚明细抽屉、本地影音多集播放连播与原声跟读双波形**：
  - **复合短语与固定句型分词融合（Grammar Chunks）**：内置 71 条高频 N1~N4 复合句型词典 `CORE_GRAMMAR_CHUNKS`，实现最长匹配跨 token 融合算法 `mergeGrammarChunks`，将碎片词素融合为连语/文型词块并保留子词素展开；气泡与整句剖析支持 `.jpt-grammar-chunk` 整块高亮与释义悬停；
  - **WebDAV 同步前轻量快照与一键回滚**：Service Worker 在 WebDAV 合并写入前自动持久化 16 桶生词全量轻量快照 `jpSyncPreMergeSnapshot`，暴露 `GET_SYNC_MERGE_SNAPSHOT` 与 `ROLLBACK_LAST_SYNC_MERGE` 端点；`export.js` 提供逐字段 Diff 构建器 `buildMergeInspectionDiff`；设置页新增「🔀 合并明细与快照回滚」抽屉，支持逐词字段级 Diff 检视与一键安全回滚；
  - **本地影音舱多集播放列表抽屉与自动连播**：新建三舱共享样式 `src/common/hub-nav.css` 并统一样式接入；影音舱新增 `#playlist-drawer` 抽屉，支持拖拽批量载入多集音视频与字幕，基于文件名数字/话数智能自然排序，音视频与字幕同名智能自动配对，单集播毕自动平滑连播下一集；
  - **复习卡原声影子跟读（Shadowing）与双波形比对**：`src/lib/study.js` 新增 `computeWaveformEnvelope` 归一化均方根能量包络与 `compareShadowingWaveforms` 动态时间规整评分算法；复习卡背面新增 `#shadowing-panel`，支持麦克风采集与 Headless 环境自动合成微扰降级，320×72 Canvas 双色彩绘原声与用户波形对比，给出 S/A/B/C 四级评价与针对性节奏反馈；
  - **文章难度雷达句型分布统计**：侧栏透视面板新增 `#article-grammar-breakdown`，全自动统计文章中 N1~N4 复合句型出现频次与等级分布并渲染分类胶囊；
  - **自动化测试防线扩容**：全局 17 套测试套件总断言达 **1,880 项全绿**（16 套单测 1,764 项 + 离线 CDP E2E 116 项，0 失败，0 SKIP），生成 `releases/japanese-popup-translator-v1.6.7.zip` 与备份快照。
- **v1.6.6（Round 16）Offscreen 外部视频伴音录制、LRC歌词/断点续听、WebDAV字段级三方合并与口语消歧导出**：
  - **chrome.offscreen 外部视频零 CORS 原声录制突破**：在 manifest 声明 `offscreen` 与 `tabCapture` 权限，新增后台 `src/background/offscreen.{html,js}` 宿主与 SW `CAPTURE_TAB_AUDIO_OFFSCREEN` 端点；构建全网视频四级伴音录制管线（同源无损 WAV → MediaStream 录制 → Offscreen 后台内录 → TTS 保底），彻底解决外站无 CORS 视频源在 DOM 层跨域报错的问题；
  - **本地影音舱进阶与三舱统一导航壳层**：`content-video.js` 扩展支持 .lrc 歌词解析（三精度时间戳、多标签拆分、offset 修正）；`src/media/player.js` 支持波形 Canvas 拖拽微调 A-B 循环区间与 `jpMediaProgress` 断点续听（LRU 30 条）；并在影音舱、PDF、ePub 顶部注入统一的「📚 本地沉浸学习中心（Universal Learning Hub）」深色剧院导航栏（Alt+1/2/3 快速切舱）；
  - **WebDAV 字段级智能三方合并与未配置强引导**：`mergeVocabDelta` 引入字段级合并（tags 并集去重、notes 跨端非空差异自动换行拼接、audioClipId 跨端保活），Options 页面新增字段级合并统计徽章；新增 `validateWebdavConfig` 状态横幅，开启定时同步但未填 URL 时展示显式琥珀色引导条；
  - **文章难度雷达口语消歧与生词一键导出**：内置 230 键高频纯假名口语词典 `COLLOQUIAL_KANA_JLPT_MAP` 与词尾启发式还原引擎，将纯假名口语对话篇章的 unknownRate 压降至 <15%；新增 `exportArticleVocabTable`（CSV/Markdown 双格式），侧栏文章透视面板支持一键导出或复制本篇生词表；
  - **自动化测试防线扩容**：全局 17 套测试套件总断言达 **1,561 项全绿**（单测 1,471 项 + 离线 CDP E2E 90 项，0 失败，0 SKIP），生成 `releases/japanese-popup-translator-v1.6.6.zip` 与备份快照。
- **v1.6.5（Round 15）第一现场原声直录、本地影音舱、WebDAV定时同步与口语省略格推断**：
  - **气泡第一现场原声入库**：页面划词气泡操作栏新增「🎙️ 原声收藏（`Alt+V`）」直录按钮，结合 `content-video.js` 无损音频切片，一键录制当前字幕原声切片并绑定生词；气泡新增「🌿 句法剖析」微卡展开；
  - **本地影音/播客沉浸学习舱（`src/media/player.html`）**：独立本地播放器，支持用户拖拽本地日文 MP4/WebM/MP3/WAV 与 SRT/VTT 字幕，100% 绕开第三方站点跨域 CORS 限制，支持大字字幕跟随、A-B 单句复读、无损 16-bit PCM 原声切片入库与双击取词；
  - **后台定时 WebDAV 同步与媒体资产 GC 治理**：接入 `chrome.alarms` 定时静默云同步（`CONFIGURE_SYNC_SCHEDULE` / `GET_SYNC_STATUS_LOG`），持久化最近 20 条同步审计日志并在设置页提供监控大盘；`AudioClipStore` 引入孤儿音频垃圾回收（`GC_ORPHAN_AUDIO_CLIPS`），支持在设置页枚举、试听与单项删除；
  - **口语省略助词次级语法推断**：升级 `dissectJapaneseSentence`（`inferOmittedParticles`），自动启发式识别日常口语省略的格助词（`[省略格:は/が/を/へ]`），并在侧栏与气泡中渲染淡灰虚线徽标 `.syntax-badge-omitted` 与 `💡 含口语助词省略推断` 提示；
  - **100% 全离线 CDP 端到端测试闭环**：新建本地离线验收靶场 `test/fixtures/offline-e2e-page.html`，彻底替换外部 Yahoo 依赖，`test/verify-browser.mjs` 扩容至 75 项断言且 0 失败、0 SKIP；全局 17 套测试套件总断言达 1,299 项全绿。
- **v1.6.4（Round 14）长难句语法剖析与文章难度雷达**：侧栏复习卡背面与生词行详情新增「🌿 语法剖析」——纯算法句法拆解（`src/lib/study.js` `dissectJapaneseSentence`，零外部依赖）识别原因（ので/から/ため）/条件（たら/ば/なら/と）/逆接（ても/のに）/时间（とき/ながら）/引用（という/と思）从句与并列结构，从句按角色彩色色块分层展示（主句骨架/原因从句/条件从句/逆接让步…），逐从句标注格助词角色（[主题:は]/[主语:が]/[宾语:を]…）并汇总主干（主题/主语/宾语/谓语）与句式复杂度（简单句/并列句/主从复合句）；侧栏新增「📡 文章透视」面板——向当前激活标签页发 `ANALYZE_PAGE_ARTICLE`，渲染 N5~N1 彩色词频比例条、综合难度分（0~100）与定级徽章（入门 N5-N4 → 高级原刊 N1+）、本篇高频未学生词表（已掌握词自动过滤、已收藏词打标），⚡ 一键将本篇 N1/N2 生词批量加入生词本（`analyzeArticleDifficulty` 纯函数支撑）。
- **v1.6.4（Round 14）多媒体真人原声复习卡**：视频页收藏的词自动附带 3~5 秒真人原声切片（内容端捕获 + 后台 `SAVE_AUDIO_CLIP` 独立分桶存储，生词条目仅挂轻量 `audioClipId`/`audioMeta` 引用防分桶膨胀）；侧栏复习卡正面/背面亮「🎙️ 原声 (m.s)」按钮（快捷键 `v`），生词列表行渲染 🎙️ 原声徽标一键试听，听音辨词题与通勤连播优先播真人原声（`GET_AUDIO_CLIP` 出站 + `new Audio` 播放），未命中或播放失败全部无缝回退 TTS 合成语音，绝不静音卡死；练习听音题带「🎙️ 真人原声」徽标提示。
- **v1.6.4（Round 14）Bilibili / HTML5 通用视频适配与原声切片录制**：通用视频适配器（`src/content/content-video.js`，`globalThis.__JP_VIDEO_KIT__`）把 YouTube 专享的字幕点词、双语字幕浮层、AB 循环、逐句面板扩展到 Bilibili（`/video/BV` 与番剧页，B 站字幕 JSON 归一化）与通用 HTML5 `<video>`（WebVTT 解析、`textTracks` 读取）；视频收藏时经 `captureStream`/`MediaRecorder` 录制当前句原声切片（CORS 受限自动降级只存时间戳，不中断收藏主流程）；气泡整句卡同步新增「🌿 语法剖析」折叠区。
- **v1.6.4（Round 14）原声独立分桶存储与跨端增量同步**：`UPDATE_VOCAB` 通用更新端点收口（字段白名单 + updatedAt 自动刷新 + 单桶增量落盘）；音频 DataURL 独立存储于 `jpAudio_<clipId>` 键 + `jpAudio_meta` 索引（单条 ≤120KB、总量 100 条按 lastAccessedAt LRU 淘汰）；基于 16 桶引擎的 LWW 增量同步协议——`buildSyncDeltaPayload` / `mergeVocabDelta`（updatedAt+deletedAt 墓碑防死灰复燃、同时间戳 tags 并集与 reps 择优）、`SYNC_EXPORT_DELTA` / `SYNC_MERGE_DELTA` / `WEBDAV_SYNC_NOW` 端点与设置页「☁️ 跨端增量同步」卡片（WebDAV Basic Auth GET/PUT、LWW/本地优先/云端优先三策略、增量同步包导入导出）。
- **v1.6.4（Round 14）测试防护网扩容**：新增 `test/test-syntax-audio-ui.mjs`（句法剖析/难度雷达/侧栏原声 UI/听音题原声优先）、`test/test-video-adapter.mjs`（平台识别/字幕归一/WAV 切片编码）、`test/test-sync-audio.mjs`（UPDATE_VOCAB/音频分桶/LRW 淘汰/增量合并/WebDAV 模拟），全量 17 套件 ≥821 断言回归门槛。
- **v1.6.3 生词本分桶存储与多标签底座（后台）**：16 桶生词增量持久化引擎（生词按词头哈希落 `jpVocab_b0~bf` 16 桶 + `jpVocab_meta` 元数据，单次收藏/评分/打标只增量写目标桶，万级词本仅 1 桶落盘替代旧单数组整包序列化；旧 `jpVocab` 单数组转镜像双轨兼容，外部覆写指纹探测自动重算分桶，存量测试与旧版数据零修改兼容）；多标签底座——`SET_VOCAB_TAGS` / `LIST_VOCAB_TAGS` 消息端点（标签归一：去空白去重、单标签 24 字、单条最多 10 个）、`ADD_VOCAB` 别名携 tags；MV3 热查询 LRU 快照持久化（IndexedDB 队尾 200 条、SW 唤醒预热回灌、缓存命中零词典 IO）；CSV / TSV / Markdown / AnkiConnect 导出并入用户自定义标签列，设置页导入回灌「标签」列与标签检索；新增 `test/test-storage-tags.mjs` 55 项沙箱断言。
- **v1.6.3 竖排排版（縦書き）自适应与防划选破除**：青空文库/传统报刊等竖排（`writing-mode: vertical-rl/lr`）页面全链路适配——划词/双击取词竖排轴向容差修正（Y 阅读主轴放宽、X 换行轴收紧防误命中邻列）、气泡与句型 mini 卡竖排左右侧智能贴靠（左侧优先、不足翻右侧、视窗钳制）、整页注音「ふ」与句型标注「文」竖排样式（ruby 保持 over 位、rt 继承书写方向、句型虚线傍线自动切右侧 border-right）；防划选站点破除引擎（检测 body/main/article `user-select:none` 自动注入高优先级覆盖样式，selectstart/copy/mousedown 捕获阶段守卫在页面拦截后接力取词与剪贴板回写，按住 Alt 划词为显式放行通道）；新增 `test/test-content-vertical.mjs` 54 项沙箱断言。
- **v1.6.3 多标签交互闭环与第五题型主动输出（侧栏）**：生词本标签胶囊过滤栏（「全部」+ 动态标签胶囊、与状态筛选叠加，🎯 仅刷此标签按标签编排今日队列、✏ 练习此标签直达输出练习）、`t` 键快捷打标与行内标签小标、行详情与复习卡打标入口（保存走 `SET_VOCAB_TAGS`，响应后仅局部重绘该行、不丢滚动位置）；第五题型「助词/活用主动输出」——每轮第 3/6/9… 题按位混入三模式出题（① 例句助词格填空 ② 动词/形容词活用形还原 ③ 无例句降级中译日默写），判分接受汉字/假名/罗马字等价形态，good/hard/again 直通 FSRS 调度；新增 `test/test-practice-output.mjs` 75 项沙箱断言。
- **v1.6.2 句型预标注与学习流提效**：整页句型预标注「文」按钮（非 YouTube 页面一键扫描整页正文，已收录句型虚线下划线包裹、悬停 mini 卡展示句型名/接续/意味/近义/一键查词典，支持无损撤销与重复开启）；侧栏首页列表 `j/k` 键盘导航（`Enter` 展开详情、`d` 快速删除、`m` 标记已掌握）、分组头点击一键过滤「只看该组」；复习小结页「↻ 重刷本轮忘了的词（N）」精准二刷与同日重刷弱提示；集成功能级 E2E 与 GRAMMAR_SCAN 单元测试。
- **v1.6.1 收尾打磨**：popup 深化（当前站点一键启停/今日进度条/暗色适配）、练习通勤听力模式（连续播放今日队列、无释义防剧透、切后台自动暂停）、练习已知词角标；SW 个人词库 jpIndex 索引（挑新词推荐不再全量读 storage）、冷启动预热分级（kanji/pitch 延后 3s）。
- **v1.6.0 功能收官**：字幕面板已收藏词琥珀色标注（打开即见生词在句中的位置）、Alt+A/B AB 循环听写/精听、新闻段落 ▶ 悬浮朗读条（逐句朗读+进度提示）、气泡 Shift+点击复制 Markdown；消息协议瘦身（评分/删除响应从 MB 级降到 KB 级）、Alt+N 冷启动竞态消除（意向键替代 450ms 魔法延时）、LLM 流式 SW 回收心跳、词典缓存去句子维度（同词不同句共享缓存）。
- **v1.5.3 词典质量**：专名实体类别中文映射、Google 义项词性 33 项中文映射、汉字卡英释词边界截断、正向搜索二分检索（11.1ms→0.2ms 行为等价）、分片失败负缓存；扩展层无例句占位、本句义弱提示。
- **v1.5.2 新闻阅读核心**：整页 ruby 注音（「ふ」开关，300 字长段分块、限流渐进、一键撤销）、视频收藏带时间戳并回跳「回视频 m:ss」、已知词 UI（挑词减噪/列表灰标）、评分撤销（Ctrl/Cmd+Z）、FIND 迟到补查。
- **v1.5.1 视频学习核心**：字幕逐句面板（点句跳转/高亮跟随/SPA 自动重拉）、单句重播、Alt+[ Alt+] 语速、字幕整句一键收藏；侧栏「原句回忆」挖空卡面、AnkiConnect 一键同步、统计页来源 Top10；已知词标记端点 + 挑词减噪、词书裸词收藏自动回填。
- **v1.5.0 管线专业化**：生词本写串行化（并发收藏/评分不再丢数据）、LLM 兜底 15/20s 超时、词典附件并行加载（首查提速）、Google 熔断补挂起场景、片假名键正向搜索修复、跨节点选区/双击剪词/字幕浮层几何跟随等 19 项审计修复。
- **v1.4.9 视频可靠性**：YouTube SPA 路由切换后双语字幕/开关自愈（P0）、字幕 MO 精准观察、翻译链路 5s 超时兜底、拖选途中不再逐段出窗、IME 守卫、选区过长提示。
- **v1.4.8 学习系统**：键盘流全面修复（空格停留态/Enter 守卫/1-4 评分/Esc//）、删除可撤销 toast、评分免全量刷新卡顿、TTS 语速嗓音接设置页、Anki 导出 BOM+文件头+FSRS 状态 tags、句子筛选、词书跳单元不再误标完成。
- 工程资产：test/verify-browser.mjs 零依赖 CDP 浏览器验证（Chrome for Testing + 代理）；docs/迭代/ 逐轮审计与交付报告；每版本 tar 快照于 日文翻译插件-backups/。

