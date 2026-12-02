// 日语划词翻译 - 本地音视频/播客沉浸学习舱（v1.6.6 Round 16 分工B）
// 零 CORS 限制的本地多媒体日语学习工作台：拖拽/选择本地 MP4/WebM/MP3/M4A/WAV 与
// SRT/VTT/LRC 字幕歌词，字幕时间轴同步高亮、A-B 复读、双击/划选取词（由 content.js 气泡
// 原生接管）、当前句 100% 无损 16-bit PCM WAV 原声切片入库（blob: 同源，fetch +
// decodeAudioData + __JP_VIDEO_KIT__.sliceAudioBufferToWavDataUrl）。
// 与 src/pdf/viewer.* / src/epub/viewer.* 同一独立扩展页面范式（无构建器，原生 ES5）。
// v1.6.6（Round 16 分工B）新增：
//   · computeWaveformAbDrag：Canvas 波形 A-B 区间拖拽纯函数（'start'|'end'|'range' 三模式，
//     最小间隔 0.3s，0 <= pointA < pointB <= durationSec）+ 波形手柄绘制与鼠标接线
//   · saveMediaProgress / loadMediaProgress：断点续听记忆（chrome.storage.local
//     'jpMediaProgress' 字典，按媒体文件名为键，LRU 最多 30 条），重开同名文件自动
//     恢复 currentTime / playbackRate / A-B 区间并提示「⏱️ 已恢复上次学习进度」
//   · renderUniversalHubNav / mountUniversalHubNav / HUB_NAV_CSS：三大学习舱统一导航
//     壳层（📚 本地沉浸学习中心 + 🎬 media / 📄 pdf / 📖 epub 胶囊切换 + Alt+1/2/3 快捷切舱）
//   · .lrc 歌词装载（input accept / 拖拽后缀识别，经 parseSubtitleText 自动路由 parseLrcText）
// v1.6.7（Round 17 分工B）新增：
//   · extractEpisodeSortKey / pairMediaAndSubtitleFiles：多集音视频+字幕文件名自然集数
//     排序键提取与智能配对（EP01/E02/第03話/第12集/[04]/- 05 编号、.ja.srt 语言后缀剥离）
//   · createPlaylistState / selectTrack / nextTrack / prevTrack / removeTrack /
//     toggleAutoNext / markTrackProgress：播放列表纯函数状态机（自动连播、末集边界
//     停留并标记 completed、loopPlaylist 回卷首集）
//   · mergePlaylistWithSavedProgress：jpMediaProgress（LRU 30 条）断点回填播放列表
//     每一集（currentTime/playbackRate/abStart/abEnd → progressPercent，≥95% 完播标记）
//   · hasHubNavCssLink：检测页面已规范引入 ../common/hub-nav.css 公共导航样式时，
//     viewer.js 跳过动态 <style id="jp-hub-nav-style"> 注入（HUB_NAV_CSS 常量保留，
//     向前兼容既有单元测试断言）
// v1.6.8（Round 18 分工B）新增：
//   · reorderPlaylistItems：播放列表手动重排纯函数（fromIndex → toIndex，新数组 +
//     orderIndex/index 重编号，原数组不可变，越界/同位原样返回）
//   · rebindPlaylistSubtitle：异名字幕手动重绑纯函数（按 id 或索引定位条目，写回
//     subtitleFile/subtitleName/subtitleExt/subtitleFormat/hasSubtitle/manualRebound）
//   · normalizeSubtitleStyleConfig：字幕样式与倍速偏好钳制（jpMediaSubtitleStyle
//     fontSizePx[16,36] / bgOpacity[0,0.95] / verticalOffsetPx[8,120] / 双语翻转 /
//     playbackRate 六档白名单）
//   · encodeAbLoopWavBlob：A-B 选区 16-bit PCM 单声道 WAV 编码纯函数（44 字节 RIFF/WAVE
//     头 + 区间采样截取；空采样按区间时长合成 440Hz 包络测试波形保底）
//   · buildAbSentenceFlashcard：裸句听力卡载荷组装（句首词提取 word / 释义兜底 /
//     audioWavBase64 挂载，isAbLoopCard: true）
//   · formatHubReaderShortcutHint / showHubShortcutToast：三舱统一快捷键状态提示
//     （.hub-shortcut-toast 轻量气泡，与 PDF/ePub 舱 viewer.js 同名实现共享样式）
//   · 控制器：常驻倍速胶囊（#playback-rate-select 六档 + #playback-rate-badge）、
//     「🎨 字幕样式」浮层实时微调（字号/遮罩/底边距/双语翻转，持久化 jpMediaSubtitleStyle）、
//     播放列表 ↑/↓/拖拽排序与「🔗 重绑字幕」（#rebind-subtitle-input）、
//     「💾 导出选区 WAV」（16kHz 降采样 + 浏览器下载）与「★ 存为裸句听力卡」
//     （ADD_VOCAB_WITH_AUDIO 协议）
// v1.6.9（Round 19 分工B）新增：
//   · normalizeSubtitleStyleConfig 扩展 timeOffsetSec（[-5,+5] 裁剪 1 位小数，默认 0）与
//     dualSubtitleEnabled（布尔，默认 true）两个新字段（jpMediaSubtitleStyle 同体持久化）
//   · formatSubtitleOffsetLabel：偏移徽标文案（'+0.0s' / '+1.5s' / '-0.8s'）
//   · applySubtitleTimeOffset / findActiveCuesWithOffset：字幕时间轴 ±5.0s 整体平移与
//     偏移口径活跃字幕检索（start 兼容 startTime 别名，rawStart/rawEnd 原始回执，纯函数）
//   · alignDualSubtitleCues：主副双字幕时间容差对齐（±450ms 起点差 或 重叠度 > 0.35，
//     一对一贪婪匹配，matched/timeDeltaMs 回执）
//   · renderDualSubtitleLines：双字幕同屏分层渲染结构（swapBilingualOrder 上下互换，
//     .subtitle-line-primary 主行 / .subtitle-line-secondary 副行）
//   · recordRecentMediaPlay / pruneRecentMediaHistory：最近播放 LRU（10 条，按 fileName
//     去重置顶 + 进度百分比 + 双字幕标记，chrome.storage.local 'jpMediaRecentHistory' 持久化）
//   · 控制器：「🎨 字幕样式」浮层新增时间轴偏移控制组（#subtitle-offset-slider ±5.0s 步长
//     0.1s、−/+0.1s 微调、0.0s 一键归零、实时徽标 #subtitle-offset-value）与双字幕开关
//     （#dual-subtitle-toggle）、「➕ 加载副字幕」（#secondary-subtitle-input → 主副同屏
//     #subtitle-overlay 分层渲染）、播放列表抽屉「当前列表 / 最近播放」页签
//     （#playlist-tab-current / #playlist-tab-recent + #recent-media-list + 清空历史）
// v1.7.0（Round 20 分工B）新增：
//   · extractMediaAudioTracks：video.audioTracks 类数组音轨归一化纯函数（index/id/label/
//     language/kind/enabled/isJapanese，language 匹配 /^ja|jpn/i 或 label 含
//     日本/Japanese/日語/日语/Original/原声 时标记日语原声轨）
//   · selectPreferredAudioTrack：多音轨优选纯函数（支持索引字符串 '0'/'1' 与语言码
//     'ja'/'zh'/'en'/'original'，'ja' 优先命中 isJapanese 轨；未命中回退当前 enabled 轨
//     或索引 0；tracksState 互斥——仅 selectedIndex 为 enabled: true）
//   · parseAssAlignmentTag：ASS/SSA 定位标签解析纯函数（{\an1}~{\an9} 九宫格 + 旧式
//     {\a1}~{\a3} + {\pos(x,y)} 坐标；剥离全部 {...} 控制块、\N/\n/\h 转换；冻结常量
//     ASS_ALIGNMENT_MAP 对齐映射，默认 alignment 2 / bottom-center / customPos null）
//   · dispatchMediaPlayerShortcut：影音舱全键盘快捷键分发纯函数（冻结常量
//     MEDIA_SHORTCUT_KEYS 白名单：Space 播放暂停 / A·B AB 打点 / R 重播当前句 /
//     S 双字幕互换 / [·] 倍速 ±0.1x 夹逼 0.5~2.0 / ←·→ 快退快进 5s / Alt+? 快捷键浮层；
//     INPUT/TEXTAREA/SELECT/isContentEditable 焦点与 Ctrl/Meta 修饰键屏蔽）
//   · 控制器：「🎧 音轨」#audio-track-select 多音轨下拉（loadedmetadata 自动枚举
//     video.audioTracks + jpMediaPreferredAudioLang 偏好记忆与互斥启用）、「⌨️ 快捷键」
//     #media-shortcuts-btn 触发 #media-shortcuts-modal 速查浮层（Alt+? 亦可开关）、
//     全局 keydown 接入 dispatchMediaPlayerShortcut 驱动播放/打点/重播/互换/调速/步进、
//     字幕装载管线接入 parseAssAlignmentTag（cue.assPreset → #subtitle-overlay
//     data-ass-pos 九宫格定位）
// v1.7.1（Round 21 分工B）新增：
//   · parseAssKaraokeTags：ASS/SSA 卡拉OK时间标签（\k/\K/\kf/\ko，厘秒单位）解析纯函数
//     （支持复合标签 {\an8\k30} 与同括号多标签 {\k30\k20}；输出音节 text/durationCs/
//     durationMs/startMs/endMs/tagType 与 totalDurationMs、剥 {...} cleanText）
//   · #subtitle-overlay 卡拉OK音节逐字高亮：字幕装载管线 cue.karaoke 回填 → 渲染周期拆分
//     <span class="karaoke-syllable" data-start-ms data-end-ms>，按
//     (currentTime - cueStartTime) * 1000 >= startMs 动态切换 .is-sung（金色填充+青色辉光）
//   · buildAbRepeatExportPayload：A-B 复读选区批量导出纯函数（TSV Anki 兼容 / JSON 双格式、
//     <0.3s 非法选区过滤、startSec 升序、制表符/换行清洗、mm:ss.S-mm:ss.S 时间戳）
//   · appendAbSavedSegment：选区收集册 FIFO 追加纯函数（jpMediaAbSavedSegments 上限 100 条，
//     冻结常量 MAX_AB_SAVED_SEGMENTS）；「📥 保存当前 A-B 选区」#ab-save-segment-btn 与
//     「📦 导出 A-B 选区」#ab-export-btn / #ab-export-status 状态微标
//   · mergeCustomMediaShortcuts：快捷键自定义重映射校验合并纯函数（10 合法动作白名单、
//     单键大小写规范化、键位冲突保留排前动作并记入 conflicts、customizedActions 生效清单）
//   · dispatchMediaPlayerShortcut 第三参 customBindings：按 DEFAULT 动作键序优先命中
//     （冲突键位排前者胜出），未传逐键回退 DEFAULT_MEDIA_SHORTCUT_BINDINGS 冻结默认
//   · 「⌨️ 快捷键」浮层扩展 #media-shortcuts-custom-list 重映射面板（10 动作行 +
//     键帽徽标自定义态 .is-customized + 按键捕获输入框）与 #media-shortcuts-reset-btn
//     一键恢复默认；jpMediaCustomShortcuts 持久化
// v1.7.2（Round 22 分工B）新增：
//   · findActiveKaraokeSyllableIndex：卡拉OK活跃音节二分定位纯函数（O(log n) 单调判据
//     替代 4K 高频 requestAnimationFrame 全量扫描；返回 { activeIndex, sungCount }）
//   · 主/副双轨卡拉OK同步逐字高亮：jpMediaDualKaraokeEnabled 开关（boolean 默认 true，
//     chrome.storage.local 持久化）+ 副字幕活跃 cue 含 \k 音节数据时拆分
//     <span class="karaoke-syllable-sub">，按二分定位同步点亮 .is-sung（青翠色 #38bdf8）
//   · synthesizeAbSegmentWavBuffer：A-B 选区真实 WAV 二进制合成纯函数（44 字节标准
//     RIFF/WAVE PCM 16-bit 头 + [-1,1] 钳位采样或 10ms 淡入淡出正弦引导波形保底，
//     时长封顶 30s、采样率钳制 8000..48000，文件名 jp-ab-<起ms>-<止ms>.wav）
//   · buildAbRepeatExportPayload 升级：options.includeAudioField === true 且输出 TSV 时
//     第 5 列追加 [sound:jp-ab-<startMs>-<endMs>.wav] Anki 音频引用（默认严格保持
//     4 列 TSV 不变，100% 兼容 Round 21 既有测试）
//   · exportMediaShortcutsProfile / importMediaShortcutsProfile：快捷键配置方案 JSON
//     导入导出纯函数（MEDIA_SHORTCUT_PROFILE_SCHEMA 'jp-media-shortcuts-v1'，非法
//     Schema/载荷拦截并回退默认键位，customizedCount 统计生效自定义项）
//   · 控制器：「🎵 合成选区 WAV」#ab-export-wav-btn（#ab-export-status 回显文件名与
//     字节数）与快捷键配置包「⬆️ 导出配置 / ⬇️ 导入配置」#media-shortcuts-export-btn /
//     #media-shortcuts-import-btn（.hub-shortcut-profile-bar 三舱通用布局栏）
// v1.7.3（Round 23 分工B）新增：
//   · buildAbCollectionZipArchive：A-B 收集册全量多媒体 ZIP 打包纯函数（纯 JS 标准
//     PKZIP：Local File Header + Central Directory + EOCD + CRC32 查表，STORE 模式
//     零外部依赖，Node 与浏览器通用；每条选区经 synthesizeAbSegmentWavBuffer 合成
//     jp-ab-<起ms>-<止ms>.wav，includeTsv 时写入 anki-ab-cards.tsv 5 列含 [sound:...]）
//   · snapAbSegmentToVoiceBounds：波形振幅静音边界智能吸附纯函数（windowMs 短时窗口
//     RMS 能量逐帧检测，选区 ±1s 邻域定位首/末发声帧并保留 paddingMs 安全余量；
//     全静音 / 过短 <300ms 安全回退原区间）；接入「🎵 合成选区 WAV」流程
//     （无真实 PCM 缓存时优雅降级为不偏移）
//   · applySubKaraokeTimingOffset：副字幕卡拉OK独立时序偏移纯函数（cue startMs/endMs
//     与 karaoke 音节时序同向平移、下限钳 0，offset 钳制 ±5000）；
//     SUB_KARAOKE_OFFSET_MIN_MS / SUB_KARAOKE_OFFSET_MAX_MS 冻结常量
//   · 控制器：「📦 打包媒体库 ZIP」#ab-export-zip-btn（收集册全部选区 WAV + 5 列
//     Anki TSV 单包 ZIP 下载）；副字幕卡拉OK独立偏移滑块 #sub-karaoke-offset-input
//     （-5000..5000 步长 100）+ #sub-karaoke-offset-value 毫秒回显 +
//     #sub-karaoke-offset-reset-btn 归零，持久化至 jpMediaSubKaraokeOffsetMs 并作用于
//     双轨卡拉OK渲染时钟（正值延后高亮、负值提前）
// v1.7.4（Round 24 分工B）新增：
//   · computeWaveformPeaks：波形峰值降采样纯函数（Float32Array/数值数组按桶均分
//     [floor(i*len/bc), floor((i+1)*len/bc))，桶内峰值 max(|v|) 归一化钳制 [0,1]；
//     桶数缺省 WAVEFORM_PEAK_DEFAULT_BUCKETS=120、钳制 [MIN=16, MAX=480]，
//     round 后 <= 0 返回 []，输入数组零突变、try/catch 兜底全 0 数组）
//   · computeWaveformSnapMarkers：A-B 吸附标线归一化纯函数（冻结 5 键
//     { origStartRatio, origEndRatio, snapStartRatio, snapEndRatio, snapped }，
//     视窗比值 clamp 0..1，snapResult 兼容 voiceDetected/snapped 双形态，
//     吸附值无效回退原边界并置 snapped=false）
//   · computeKaraokeTimelineMarkers：副字幕卡拉OK时间轴标记纯函数（复用
//     applySubKaraokeTimingOffset 偏移后按窗口交集 [en > ws && st < we] 过滤，
//     冻结形状 { index, startRatio, endRatio, text } 并保留原始下标）
//   · KARAOKE_TIMELINE_DRAG_MS_PER_PX：时序条拖拽灵敏度冻结常量（10 ms/像素）
//   · 控制器：「📊 波形」#ab-waveform-toggle-btn 面板（#ab-waveform-panel +
//     #ab-waveform-canvas 峰值柱状条 rgba(56,189,248,0.55) 居中对称 + 原选区边界
//     #38bdf8/#f59e0b 竖线 + 吸附发声边界 #34d399 竖线 + 60ms 安全余量区
//     rgba(52,211,153,0.18) 填充，#ab-waveform-meta 确定性回显桶数/视窗/选区/发声边界）；
//     副字幕卡拉OK时序条 #sub-karaoke-timeline-bar 指针拖拽（增量式 dx→ms 经
//     setSubKaraokeOffsetMs 钳制持久化，与 #sub-karaoke-offset-input 滑块双向联动闭环）
// v1.7.5（Round 25 分工B）新增：
//   · extractPitchContourYin：YIN 基频提取纯函数（滑窗差分 + 累计均值归一化 CMND +
//     绝对阈值 + 局部谷下降；RMS 静音门限 + minHz/maxHz 周期范围 + maxJumpSemitones
//     基频跳变噪点过滤；输出冻结 10 键 { sampleRate, frameMs, hopMs, frameCount,
//     voicedCount, pitches, semitones, voiced, meanHz, medianHz }）
//   · computeShadowingPitchMatch：跟读自动评分引擎纯函数（原声/跟读分别提取基频轮廓与
//     RMS 包络能量，Sakoe-Chiba 带宽约束轻量 DTW 双规整；返回冻结 9 键 { overallScore,
//     pitchScore, rhythmScore, syllableHitRate, hitRate, durationRatio, grade,
//     refVoicedCount, userVoicedCount }，overallScore 钳制 [0,100] 整数，hitRate 为
//     syllableHitRate 别名（与 Track C scoreShadowingWaveformSample 同 { overallScore,
//     pitchScore, rhythmScore, hitRate } 契约））
//   · computeShadowingWaveOverlay：双轨波形重叠归一化差分纯函数（冻结 5 键
//     { bucketCount, refPeaks, userPeaks, diffPeaks, diffAbsMax }，供 Canvas 半透明重叠渲染）
//   · synthesizeShadowingSimSamples：确定性模拟跟读信号纯函数（定种 LCG 噪声 + 时长拉伸
//     + 增益 + 延迟静音前缀，同参同字节；无麦克风/无头 E2E 环境离线降级保底）
//   · 控制器：「🎤 跟读录音 (Alt+M)」#media-shadow-record-btn（getUserMedia + Web Audio
//     ScriptProcessor 单声道 PCM 采集；无麦克风/无头环境自动降级为注入样本或确定性模拟
//     信号，绝不抛未捕获异常）+ #media-shadow-score-badge 评分结果徽章 +
//     #ab-shadow-overlay-canvas 原声/跟读双轨半透明重叠画布；副字幕卡拉OK时序条
//     双轨跟读进度光标 updateSubKaraokeCursors（青色播放 / 琥珀色跟读）；
//     API.version 严格保持 '1.7.1' 不变（Round 25 方案 §2.1 冻结契约）
// v1.7.6（Round 26 分工B）新增：
//   · calibrateShadowNoiseFloor：OBS-25-1 环境底噪自适应校准纯函数（最近 200ms 静音窗
//     RMS 底噪基线 × 余量系数 → 推荐 silenceRms 门限，钳制 [0.004, 0.06] 安全区间；
//     输入非法回退 SHADOW_YIN_DEFAULT_SILENCE_RMS，冻结 8 键结果契约，同参同字节确定性）
//   · synthesizeShadowAmbientSamples：确定性环境底噪降级样本纯函数（定种 LCG 低幅噪声，
//     无麦克风/无头测试环境离线可测，不依赖物理麦克风）
//   · computeMediaSyncFingerprint：媒体指纹 FNV-1a 32 位纯函数（mediaId|durationMs 摘要）
//   · buildMediaSyncPayload：媒体增量同步载荷构建纯函数（冻结 10 键 jp-media-sync-v1：
//     媒体指纹 + 播放断点 currentTime + A-B 复读收藏段 + 跟读评分历史 + 底噪校准配置）
//   · mergeMediaSyncProgress：多端续播合并纯函数（断点按 updatedAt 新者胜、A-B 段按 id
//     去重并集保留较新 createdAt、跟读历史按 scoredAt 去重并集、校准配置取较新 calibratedAt）
//   · normalizeHubSyncStatus / hubSyncBadgeText / hubSyncBadgeTitle：三舱同步状态胶囊
//     状态归一化与文案纯函数（is-synced / is-syncing / is-offline-queued / is-conflict 四态）
//   · 控制器：「🎚️ 底噪校准」#media-shadow-calibrate-btn（getUserMedia 200ms 环境采样，
//     无麦克风/无头环境自动降级确定性样本；校准门限注入 computeShadowingPitchMatch 的
//     YIN silenceRms 并持久化 jpMediaShadowCalibration）+ #media-shadow-calibrate-status
//     校准状态提示；媒体同步载荷出站队列（jpMediaSyncOutbox，暂停/跟读评分后 fire-and-forget）；
//     #hub-sync-badge 同步状态胶囊（启动与状态变更经 GET_SYNC_STATUS 防御式刷新）；
//     API.version 严格保持 '1.7.1' 不变（Round 26 方案 §2 冻结契约）
// v1.7.7（Round 27 分工B）新增：
//   · alignShadowMoraPitchContour：莫拉级音调核对齐纯函数（促音静音拍剔除/拗音归并/
//     长音拨音独立计拍；帧心时刻等拍分配映射；冻结 7 键 { ok, moraCount, voicedMoraCount,
//     medianHz, semitoneSpan, moraFrames, alignmentConfidence }）
//   · evaluateMoraAccentKernel：莫拉音调核逐拍评测纯函数（[0,1,1,0] 数组 / 'LHH L' 字符串 /
//     accentKernelIndex 三形态目标调型；頭高/中高/尾高/平板 pitchTypeLabel 判定；冻结 9 键）
//   · analyzeShadowRhythmAndPauses：节奏停顿分析纯函数（MPS 莫拉每秒 / tempoRatio 档位 /
//     静音游程停顿检出 / 异常停顿计数 / rhythmScore；冻结 8 键）
//   · manageShadowNoiseProfile：多环境底噪校准档案管理纯函数（quiet-room / normal-indoor /
//     noisy-commute 三档 + 7 天超期重校准判定；冻结 6 键）
//   · buildManualVoiceCheckManifest：真声半自动抽检清单生成器（六步固定清单，确定性输出）
//   · buildMediaSyncPayload / mergeMediaSyncProgress：向后兼容挂载莫拉指标（跟读记录可选
//     accentKernelMatchRate / moraPerSecond，校准配置可选 activeProfileId；仅在入参携带
//     合法值时追加，旧输入输出逐键不变，10 键顶层 jp-media-sync-v1 契约不破）
//   · 控制器：#shadow-mora-pitch-strip 莫拉音调核可视化条（逐拍假名 + 期望/实测 H/L +
//     ┐ 核位标记 + 失配拍高亮）/ #shadow-rhythm-metrics 节奏停顿徽章（MPS + 速度档 +
//     异常停顿）/ #shadow-noise-profile-select 底噪校准多环境档案选择器 + #shadow-recal-hint
//     7 天超期重校准提醒（jpMediaShadowNoiseProfile 持久化）；
//     API.version 严格保持 '1.7.1' 不变（Round 27 方案 §2.1 冻结契约）
// v1.7.8（Round 28 分工B）新增：
//   · evaluateSandhiAndPhraseIntonation：连读音变与词调核协同评测纯函数（复合词前项
//     去核化 / 10 助词附着音高落差（が/は/を/に/へ/で/と/の 单莫拉 + から/まで 二莫拉）/
//     句末升调降调边界判定；冻结 8 键 { ok, sandhiRulesApplied, particleTransitions,
//     boundaryToneType, boundaryToneMatched, sandhiScore, phraseNaturalnessGrade,
//     sandhiCoachingTip }；native-like ≥88 / fluent ≥72 / stiff ≥55 / choppy <55 四档）
//   · buildShadowAttemptProgressModel：多次跟读尝试趋势模型纯函数（滑动窗口最近 5 次 /
//     进步斜率 scoreDelta / 顽固失配弱拍连续 streak ≥2 检出 / sparklinePoints 微折线点；
//     冻结 8 键 { cueKey, attemptCount, latestScore, bestScore, scoreDelta, trendDirection,
//     persistentWeakMoraIndices, sparklinePoints }；improving/steady/regressing 三态）
//   · optimizeShadowAudioFramePool：YIN 帧缓冲池复用诊断纯函数（帧长 2048 / 池容量 16 /
//     命中率与零拷贝 GC 节省字节估算；冻结 7 键 { ok, frameSize, poolCapacity,
//     reusedBufferCount, allocatedNewCount, poolHitRatio, estimatedSavedBytes }）
//   · evaluatePlayerModuleSplitReadiness：模块拆分就绪度评估（回应现状总结观察项③，
//     四域拆分边界清单，评估先行不动刀；版本戳 r28-split-plan-v1）
//   · buildMediaSyncPayload / mergeMediaSyncProgress：向后兼容挂载连读指标（跟读记录
//     可选 sandhiScore / attemptCount；仅在入参携带合法值时追加，旧输入输出逐键不变）
//   · 控制器：#shadow-sandhi-intonation-badge 连读语调自然度徽章（is-grade-native/fluent/
//     stiff/choppy 四档）+ #shadow-attempt-sparkline 多次跟读进步趋势微折线（弱拍红标）+
//     #shadow-frame-pool-stat 帧池复用性能角标 + jpMediaShadowAttemptHistory 尝试历史
//     持久化（单句保留最近 5 次）；API.version 仍冻结 '1.7.1'
// v1.7.9（Round 29 分工B）新增：
//   · evaluateHumanVoiceFeedbackCalibration：人工听感反馈校准纯函数（回应 OBS-29 ⑦；样本
//     { expectedGrade, userPerceivedGrade, measuredPitchDeltaSt, measuredMps, snrDb }，异常
//     剔除；≥3 有效样本激活钳制微调（音高容差 ±0.35st / 语速边界 ±0.45MPS），3~9 条
//     moderate / ≥10 条 high / 1~2 条 low-sample / 0 条 uncalibrated；冻结 8 键 { ok,
//     schemaVersion, sampleCount, adjustedPitchToleranceSt, adjustedMpsBoundary,
//     falseNegativeRate, confidenceGrade, calibratedProfile }；schemaVersion r29-voice-cal-v1）
//   · evaluateCrossSentenceProsodyContinuity：跨句韵律连贯评测纯函数（2~10 句滑动窗口 /
//     句间停顿比目标带 0.8~1.35 / 句首基频重置 ±1.2st / 语速变异系数；冻结 8 键 { ok,
//     sentenceCount, interSentencePauseFit, pitchResetCoherence, speechRateStability,
//     continuityScore, bottleneckTransitionIdx, continuityGrade }；seamless ≥86 / coherent
//     ≥70 / segmented ≥52 / disjointed <52 四档）
//   · computeShadowFramePoolAdaptivePressure：帧池自适应压力纯函数（峰值并发驱动 8~32 槽位
//     动态容量推荐 / 低内存设备 ≤2GB 封顶 16 / GC 风险三态；冻结 7 键 { ok, utilizationRatio,
//     recommendedPoolCapacity, gcPauseRiskLevel, evictCount, estimatedSavedBytes,
//     adaptiveMode }；steady/expand/compact 三态）
//   · 同步载荷：跟读记录可选挂载 prosodyContinuityScore（0~100 取整）与
//     voiceCalibrationApplied（严格 boolean）；jp-media-sync-v1 顶层 10 键不破
//   · 控制器：#shadow-voice-calibration-pill 听感校准状态胶囊（is-confidence-* 四档）+
//     #shadow-prosody-continuity-meter 跨句韵律连贯量表（is-continuity-* 四档）+
//     #shadow-pool-adaptive-badge 帧池自适应压力角标（is-mode-*/is-gc-*）+
//     jpMediaVoiceCalibrationProfile 听感校准档案持久化（样本环形封顶 20 条）
//   · 双阅读舱：#pdf-prosody-continuity-badge / #epub-prosody-continuity-badge 跨句韵律
//     微标（.hub-prosody-continuity-badge 四档，样式收拢 ../common/hub-nav.css）
//   · API.version 严格保持 '1.7.1' 不变（Round 29 方案 §2.1 冻结契约，留待 v1.8.0）
// 兼容说明：本文件必须能在两种环境运行——
//   1) 扩展页面（player.html 经 <script> 加载，DOMContentLoaded 自动装配）
//   2) Node require() / vm 沙箱（module.exports 导出，供 test/test-video-adapter.mjs 直测）
(function (global) {
  'use strict';

  // —— 基础工具 ——

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtTime(sec) {
    const t = Number(sec);
    if (!isFinite(t) || t < 0) return '--:--';
    const s = Math.floor(t % 60);
    const m = Math.floor(t / 60) % 60;
    const h = Math.floor(t / 3600);
    const mm = (h > 0 ? String(m).padStart(2, '0') : String(m));
    const ss = String(s).padStart(2, '0');
    return (h > 0 ? h + ':' : '') + mm + ':' + ss;
  }

  // —— 纯函数：字幕时间轴二分定位 ——

  /**
   * findCueIndexAt(cues, t)
   * 二分查找命中当前播放秒数的字幕行（startTime <= t < endTime，句间空白返回 -1）。
   * 前提：cues 按 startTime 升序（parseSubtitleText 输出口径）。
   * @returns {number} cue 下标；未命中 -1
   */
  function findCueIndexAt(cues, t) {
    if (!Array.isArray(cues) || !cues.length) return -1;
    const x = Number(t);
    if (!isFinite(x)) return -1;
    let lo = 0;
    let hi = cues.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const c = cues[mid] || {};
      const st = Number(c.startTime);
      if (!isFinite(st)) break;
      if (x < st) {
        hi = mid - 1;
        continue;
      }
      const et = Number(c.endTime);
      // st <= x：命中当前句（x < endTime）或已越过句尾（句间空白/下一句）→ 右半区继续
      if (isFinite(et) && x < et) return mid;
      lo = mid + 1;
    }
    return -1;
  }

  /**
   * lastCueBefore(cues, t)
   * 二分查找最后一个 startTime <= t 的字幕行（单句循环锚点：t 越过该句末尾即回跳句首）。
   * @returns {number} cue 下标；全部 startTime > t 时 -1
   */
  function lastCueBefore(cues, t) {
    if (!Array.isArray(cues) || !cues.length) return -1;
    const x = Number(t);
    if (!isFinite(x)) return -1;
    let lo = 0;
    let hi = cues.length - 1;
    let ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const st = Number((cues[mid] || {}).startTime);
      if (!isFinite(st)) break;
      if (st <= x) {
        ans = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return ans;
  }

  // —— 纯函数：波形 A-B 拖拽 / 断点续听记忆 / 三舱统一导航（v1.6.6 Round 16 冻结协议 §2.2）——

  const WAVE_AB_MIN_SPAN = 0.3;   // A-B 最小间隔（秒）
  const JP_MEDIA_PROGRESS_KEY = 'jpMediaProgress';
  const JP_MEDIA_PROGRESS_MAX = 30; // LRU 最多保留 30 条媒体记忆
  // v1.6.8：字幕样式与倍速偏好（chrome.storage.local 'jpMediaSubtitleStyle'，localStorage 回退）
  const JP_MEDIA_SUBTITLE_STYLE_KEY = 'jpMediaSubtitleStyle';
  const PLAYBACK_RATES = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0]; // 六档白名单
  const PLAYBACK_RATE_DEFAULT = 1.0;
  // v1.6.9：字幕时间轴偏移量程（±5.0s，步长 0.1s）与最近播放 LRU（'jpMediaRecentHistory'）
  const SUBTITLE_TIME_OFFSET_MIN = -5;
  const SUBTITLE_TIME_OFFSET_MAX = 5;
  const JP_MEDIA_RECENT_HISTORY_KEY = 'jpMediaRecentHistory';
  const JP_MEDIA_RECENT_HISTORY_MAX = 10;
  // v1.7.0（Round 20 分工B）：多音轨偏好记忆键 / ASS 九宫格对齐映射（冻结契约 §2.1）/
  // 受控快捷键白名单（冻结契约 §2.1）/ 键盘倍速微调量程（0.5 ~ 2.0，步长 0.1）
  const JP_MEDIA_PREFERRED_AUDIO_LANG_KEY = 'jpMediaPreferredAudioLang';
  const MEDIA_PREFERRED_AUDIO_LANGS = ['ja', 'zh', 'en', 'original'];
  const ASS_ALIGNMENT_MAP = Object.freeze({
    1: 'bottom-left',
    2: 'bottom-center',
    3: 'bottom-right',
    4: 'middle-left',
    5: 'middle-center',
    6: 'middle-right',
    7: 'top-left',
    8: 'top-center',
    9: 'top-right',
  });
  const MEDIA_SHORTCUT_KEYS = Object.freeze([
    'Space', 'KeyA', 'KeyB', 'KeyR', 'KeyS', 'BracketLeft', 'BracketRight',
    'ArrowLeft', 'ArrowRight', 'Slash',
  ]);
  // v1.7.1（Round 21 分工B）：快捷键自定义重映射默认键位（Round 21 方案 §2.6 冻结契约，
  // 10 个标准动作 → 单字符按键或标准 Key 名；jpMediaCustomShortcuts 持久化覆盖）
  const DEFAULT_MEDIA_SHORTCUT_BINDINGS = Object.freeze({
    togglePlay: ' ',
    setPointA: 'a',
    setPointB: 'b',
    replayCue: 'r',
    swapSubtitles: 's',
    speedDown: '[',
    speedUp: ']',
    seekBack: 'ArrowLeft',
    seekForward: 'ArrowRight',
    toggleHelp: '?',
  });
  // 快捷键动作中文名（#media-shortcuts-custom-list 重映射面板行标签；冻结 10 键序）
  const MEDIA_SHORTCUT_ACTION_LABELS = Object.freeze({
    togglePlay: '播放 / 暂停',
    setPointA: '标记 A 点（复读起点）',
    setPointB: '标记 B 点（复读终点）',
    replayCue: '重播当前句',
    swapSubtitles: '双字幕上下互换',
    speedDown: '倍速 −0.1x',
    speedUp: '倍速 +0.1x',
    seekBack: '快退 5 秒',
    seekForward: '快进 5 秒',
    toggleHelp: '开关快捷键浮层',
  });
  // v1.7.1：A-B 复读选区收集册（'jpMediaAbSavedSegments'，FIFO 最多 100 条）与快捷键自定义持久化键
  const MAX_AB_SAVED_SEGMENTS = 100;
  const JP_MEDIA_CUSTOM_SHORTCUTS_KEY = 'jpMediaCustomShortcuts';
  const JP_MEDIA_AB_SAVED_SEGMENTS_KEY = 'jpMediaAbSavedSegments';
  const MEDIA_RATE_MIN = 0.5;
  const MEDIA_RATE_MAX = 2.0;
  const MEDIA_RATE_STEP = 0.1;
  // 音轨日语判定（冻结契约 §2.4：language 匹配 /^ja|jpn/i，label 含日语/原声标记）
  const MEDIA_AUDIO_TRACK_JA_LANG_RE = /^ja|jpn/i;
  const MEDIA_AUDIO_TRACK_JA_LABEL_RE = /日本|Japanese|日語|日语|Original|原声/i;
  // ASS/SSA 特效标签正则（\an 九宫格 / 旧式 \a 段位 / \pos(x,y) 坐标 / {...} 控制块）
  const ASS_AN_TAG_RE = /\\an\s*([0-9]+)/i;
  const ASS_A_LEGACY_RE = /\\a\s*([0-9]+)/i;
  const ASS_POS_TAG_RE = /\\pos\s*\(\s*([+-]?[0-9]*\.?[0-9]+)\s*,\s*([+-]?[0-9]*\.?[0-9]+)\s*\)/i;
  const ASS_BRACE_BLOCK_RE = /\{[^}]*\}/g;
  // v1.7.1：ASS/SSA 卡拉OK时间标签源正则（\k/\K/\kf/\ko，单位厘秒；交替顺序 kf|ko|K|k
  // 保证 \kf/\ko 优先于 \k 命中；实例化在函数体内进行，避免 /g lastIndex 复用污染）
  const ASS_KARAOKE_TAG_SOURCE = '\\\\(kf|ko|K|k)\\s*(\\d+(?:\\.\\d+)?)';
  // v1.7.1：单字符按键 → KeyboardEvent.code 等价映射（自定义键位命中判定用；
  // 字母走 'Key'+大写、数字走 'Digit'+d，此处仅收拢标点符号族）
  const MEDIA_KEY_CHAR_CODE_MAP = Object.freeze({
    '[': 'BracketLeft', ']': 'BracketRight', ',': 'Comma', '.': 'Period',
    '/': 'Slash', ';': 'Semicolon', "'": 'Quote', '-': 'Minus', '=': 'Equal',
  });
  // v1.7.2（Round 22 方案 §2.1 冻结契约）：快捷键配置方案导入导出 Schema 标识 / 配置包
  // 协议版本 / A-B 选区 WAV 导出默认采样率（Hz）/ 合成时长封顶（秒）与双轨卡拉OK开关存储键
  const MEDIA_SHORTCUT_PROFILE_SCHEMA = 'jp-media-shortcuts-v1';
  const MEDIA_SHORTCUT_PROFILE_VERSION = '1.7.2';
  const AB_WAV_DEFAULT_SAMPLE_RATE = 16000;
  const AB_WAV_MAX_DURATION_SEC = 30;
  const AB_WAV_MIN_DURATION_SEC = 0.3;
  const JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY = 'jpMediaDualKaraokeEnabled';
  // v1.7.3（Round 23 方案 §2.1 / §2.3 冻结契约）：副字幕卡拉OK独立时序偏移（毫秒）钳制区间
  // 与存储键、A-B 收集册 ZIP 归档文件名 / 默认 TSV 文件名、波形智能吸附默认参数与
  // 最小选区回退阈值（< 300ms 安全回退，与 WAVE_AB_MIN_SPAN 口径一致）
  const SUB_KARAOKE_OFFSET_MIN_MS = -5000;
  const SUB_KARAOKE_OFFSET_MAX_MS = 5000;
  const JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY = 'jpMediaSubKaraokeOffsetMs';
  const AB_ZIP_ARCHIVE_FILE_NAME = 'jp-ab-collection.zip';
  const AB_ZIP_DEFAULT_TSV_FILE_NAME = 'anki-ab-cards.tsv';
  const AB_SNAP_MIN_SPAN_MS = 300;
  const AB_SNAP_DEFAULT_THRESHOLD = 0.02;
  const AB_SNAP_DEFAULT_PADDING_MS = 60;
  const AB_SNAP_DEFAULT_WINDOW_MS = 20;
  const AB_SNAP_SEARCH_MARGIN_MS = 1000;
  // v1.7.4（Round 24 分工B）波形可视化冻结常量：峰值桶数钳制区间与默认值、
  // 卡拉OK时序条拖拽灵敏度（毫秒/像素）
  const WAVEFORM_PEAK_DEFAULT_BUCKETS = 120;
  const WAVEFORM_PEAK_MIN_BUCKETS = 16;
  const WAVEFORM_PEAK_MAX_BUCKETS = 480;
  const KARAOKE_TIMELINE_DRAG_MS_PER_PX = 10;
  // v1.7.5（Round 25 方案 §4.2 冻结契约）：YIN 基频提取默认参数（帧长/帧移毫秒、CMND
  // 绝对阈值、周期频率范围、静音 RMS 门限、基频跳变过滤半音上限、缺省采样率）
  const SHADOW_YIN_DEFAULT_FRAME_MS = 40;
  const SHADOW_YIN_DEFAULT_HOP_MS = 10;
  const SHADOW_YIN_DEFAULT_THRESHOLD = 0.15;
  const SHADOW_YIN_DEFAULT_MIN_HZ = 70;
  const SHADOW_YIN_DEFAULT_MAX_HZ = 800;
  const SHADOW_YIN_DEFAULT_SILENCE_RMS = 0.01;
  const SHADOW_YIN_DEFAULT_MAX_JUMP_SEMITONES = 36;
  const SHADOW_YIN_DEFAULT_SAMPLE_RATE = 16000;
  // v1.7.5：DTW 跟读评分冻结参数（Sakoe-Chiba 带宽毫秒、音高偏差封顶半音、综合分权重
  // 0.6/0.25/0.15 与评分档位阈值——与 Track C recommendFsrsRatingFromShadowScore 阈值口径一致）
  const SHADOW_MATCH_DTW_BAND_MS = 300;
  const SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES = 12;
  const SHADOW_MATCH_PITCH_WEIGHT = 0.6;
  const SHADOW_MATCH_RHYTHM_WEIGHT = 0.25;
  const SHADOW_MATCH_HIT_WEIGHT = 0.15;
  const SHADOW_GRADE_S_MIN = 85;
  const SHADOW_GRADE_A_MIN = 70;
  const SHADOW_GRADE_B_MIN = 50;
  // v1.7.5：确定性模拟跟读信号默认参数（时长拉伸/增益/噪声幅度/延迟静音前缀毫秒/LCG 种子）
  const SHADOW_SIM_DEFAULT_TIME_SCALE = 1.08;
  const SHADOW_SIM_DEFAULT_GAIN = 0.9;
  const SHADOW_SIM_DEFAULT_NOISE = 0.015;
  const SHADOW_SIM_DEFAULT_DELAY_MS = 120;
  const SHADOW_SIM_DEFAULT_SEED = 20261116;
  // v1.7.6（Round 26 方案 §3.2 冻结契约）：OBS-25-1 环境底噪自适应校准冻结参数——
  // 200ms 环境静音采样窗、推荐 silenceRms 钳制安全区间 [0.004, 0.06]、底噪余量放大系数、
  // getUserMedia 采集竞速超时（毫秒）、缺省采样率与确定性降级噪声样本参数（定种 LCG 低幅噪声）
  const SHADOW_CALIB_WINDOW_MS = 200;
  const SHADOW_CALIB_SILENCE_RMS_MIN = 0.004;
  const SHADOW_CALIB_SILENCE_RMS_MAX = 0.06;
  const SHADOW_CALIB_HEADROOM_FACTOR = 1.6;
  const SHADOW_CALIB_GUM_TIMEOUT_MS = 1500;
  const SHADOW_CALIB_DEFAULT_SAMPLE_RATE = 16000;
  const SHADOW_CALIB_SIM_NOISE_AMP = 0.008;
  const SHADOW_CALIB_SIM_SEED = 20261116;
  // v1.7.6：媒体增量同步载荷 Schema 标识 / 出站队列存储键 / 底噪校准配置存储键 /
  // 载荷内跟读评分历史条数上限（与 A-B 收集册 FIFO 上限 MAX_AB_SAVED_SEGMENTS 解耦）
  const MEDIA_SYNC_PAYLOAD_SCHEMA = 'jp-media-sync-v1';
  const JP_MEDIA_SYNC_OUTBOX_KEY = 'jpMediaSyncOutbox';
  const JP_MEDIA_SHADOW_CALIBRATION_KEY = 'jpMediaShadowCalibration';
  const MEDIA_SYNC_SHADOW_HISTORY_MAX = 20;
  // v1.7.6：三舱同步状态胶囊四态类名（GET_SYNC_STATUS 状态归一化白名单；顺序即清除序）
  const HUB_SYNC_BADGE_STATES = Object.freeze(['is-synced', 'is-syncing', 'is-offline-queued', 'is-conflict']);
  // v1.7.7（Round 27 方案 §2.3（2）冻结契约）：莫拉级音调核对齐 / 节奏停顿分析 / 多环境
  // 底噪校准档案 冻结参数——句首/句中高低相对中位数半音差阈值、语速档带宽、停顿检出
  // 最短毫秒、异常停顿时长上限、底噪档案白名单与 7 天超期重校准阈值
  const SHADOW_MORA_HIGH_THRESHOLD_SEMITONES = 1.2;
  const SHADOW_MORA_SOKON_SILENT_CHARS = Object.freeze(['っ', 'ッ']);
  const SHADOW_MORA_COMBINING_CHARS = Object.freeze(['ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ', 'ャ', 'ュ', 'ョ', 'ァ', 'ィ', 'ゥ', 'ェ', 'ォ']);
  const SHADOW_RHYTHM_SILENCE_RMS_DEFAULT = 0.01;
  const SHADOW_RHYTHM_MIN_PAUSE_MS = 120;
  const SHADOW_RHYTHM_MAX_PAUSE_MS = 300;
  const SHADOW_RHYTHM_TEMPO_BAND = 0.15;
  const SHADOW_NOISE_PROFILES = Object.freeze(['quiet-room', 'normal-indoor', 'noisy-commute']);
  const SHADOW_NOISE_PROFILE_LABELS = Object.freeze({
    'quiet-room': '🤫 安静房间',
    'normal-indoor': '🏠 普通室内',
    'noisy-commute': '🚃 通勤嘈杂',
  });
  const SHADOW_NOISE_PROFILE_DEFAULT_RMS = Object.freeze({
    'quiet-room': 0.004,
    'normal-indoor': 0.012,
    'noisy-commute': 0.045,
  });
  const SHADOW_NOISE_PROFILE_RMS_MIN = 0.001;
  const SHADOW_NOISE_PROFILE_RMS_MAX = 0.1;
  const SHADOW_NOISE_PROFILE_RECAL_MS = 7 * 24 * 60 * 60 * 1000;
  const SHADOW_NOISE_PROFILE_STORE_KEY = 'jpMediaShadowNoiseProfile';
  const SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE = 'normal-indoor';
  const SHADOW_VOICE_CHECK_MANIFEST_VERSION = 'shadow-voice-check-v1';
  // v1.7.8（Round 28 方案 §2.5 冻结契约）：连读音变评测 / 尝试趋势模型 / 帧缓冲池复用
  // 冻结参数——助词附着白名单、三分项权重、自然度四档阈值、尝试历史滑动窗口与存储键、
  // 顽固弱拍连续失配门槛、趋势判定 ε、帧长与池容量、句末升降调半音边界、拆分就绪度版本
  const SANDHI_PARTICLE_SET = Object.freeze(['が', 'は', 'を', 'に', 'へ', 'で', 'と', 'から', 'まで', 'の']);
  const SANDHI_SCORE_WEIGHTS = Object.freeze({ compoundDeaccent: 0.4, particleAttach: 0.35, boundaryTone: 0.25 });
  const PHRASE_NATURALNESS_THRESHOLDS = Object.freeze({ nativeLike: 88, fluent: 72, stiff: 55 });
  const SHADOW_HISTORY_MAX_ATTEMPTS = 5;
  const SHADOW_HISTORY_STORAGE_KEY = 'jpMediaShadowAttemptHistory';
  const SHADOW_WEAK_MORA_MIN_STREAK = 2;
  const SHADOW_TREND_DELTA_EPSILON = 3.0;
  const SHADOW_AUDIO_FRAME_SIZE = 2048;
  const SHADOW_FRAME_POOL_MAX_BUFFERS = 16;
  const SHADOW_BOUNDARY_RISE_SEMITONES = 2.0;
  const SHADOW_BOUNDARY_FALL_SEMITONES = -1.8;
  const PLAYER_SPLIT_READINESS_VERSION = 'r28-split-plan-v1';
  // v1.7.9（Round 29 方案 §2.3（2）Track B 冻结契约）：人工听感反馈校准 / 跨句韵律连贯 /
  // 帧池自适应压力——校准档案版本与存储键、样本环形封顶、激活与高置信样本门槛、
  // 音高容差与语速边界的基线与钳制幅度、跨句窗口与停顿比目标带、基频重置半音阈值、
  // 连贯性三分项权重与四档阈值、帧池自适应槽位上下限
  const VOICE_CALIBRATION_SCHEMA_VERSION = 'r29-voice-cal-v1';
  const VOICE_CALIBRATION_STORAGE_KEY = 'jpMediaVoiceCalibrationProfile';
  const VOICE_CAL_PROFILE_MAX_SAMPLES = 20;
  const VOICE_CAL_MIN_ACTIVE_SAMPLES = 3;
  const VOICE_CAL_HIGH_CONFIDENCE_SAMPLES = 10;
  const VOICE_CAL_BASE_PITCH_TOLERANCE_ST = 0.5;
  const VOICE_CAL_BASE_MPS_BOUNDARY = 1.0;
  const VOICE_CAL_PITCH_TOL_MAX_ADJ_ST = 0.35;
  const VOICE_CAL_MPS_BOUNDARY_MAX_ADJ = 0.45;
  const VOICE_PROSODY_WINDOW_MIN = 2;
  const VOICE_PROSODY_WINDOW_MAX = 10;
  const VOICE_PROSODY_PAUSE_RATIO_MIN = 0.8;
  const VOICE_PROSODY_PAUSE_RATIO_MAX = 1.35;
  const VOICE_PROSODY_PITCH_RESET_MAX_ST = 1.2;
  const VOICE_PROSODY_SCORE_WEIGHTS = Object.freeze({ pauseFit: 0.4, pitchReset: 0.3, rateStability: 0.3 });
  const VOICE_PROSODY_GRADE_THRESHOLDS = Object.freeze({ seamless: 86, coherent: 70, segmented: 52 });
  const SHADOW_POOL_ADAPTIVE_MIN_SLOTS = 8;
  const SHADOW_POOL_ADAPTIVE_MAX_SLOTS = 32;

  /**
   * computeWaveformAbDrag(canvasWidth, durationSec, dragType, clientX, currentLoop)
   * 波形图 A-B 循环区间拖拽纯函数（v1.6.6 冻结协议契约 5）。
   * @param {number} canvasWidth  画布像素宽度
   * @param {number} durationSec  媒体总时长（秒）
   * @param {'start'|'end'|'range'} dragType 拖拽类型：A 手柄 / B 手柄 / 整段平移
   * @param {number} clientX      当前鼠标相对画布 X 坐标（像素）
   * @param {{pointA:number, pointB:number}} currentLoop 当前循环状态
   * @returns {{pointA:number, pointB:number, active:boolean}}
   *   保证 0 <= pointA < pointB <= durationSec 且最小间隔 0.3 秒；
   *   'range' 模式保持跨度不变平移（区间中点跟随拖拽点），越界时贴边钳制。
   */
  function computeWaveformAbDrag(canvasWidth, durationSec, dragType, clientX, currentLoop) {
    const w = Number(canvasWidth);
    const dur = Number(durationSec);
    if (!isFinite(w) || w <= 0 || !isFinite(dur) || dur <= 0) {
      return { pointA: 0, pointB: 0, active: false };
    }
    if (dur < WAVE_AB_MIN_SPAN) {
      return { pointA: 0, pointB: Number(dur.toFixed(3)), active: false };
    }
    const loop = (currentLoop && typeof currentLoop === 'object') ? currentLoop : {};
    let a = Number(loop.pointA);
    let b = Number(loop.pointB);
    if (!isFinite(a) || a < 0) a = 0;
    if (!isFinite(b) || b <= a) b = Math.min(dur, a + WAVE_AB_MIN_SPAN);
    if (a > dur) a = dur;
    if (b > dur) b = dur;
    if (b - a < WAVE_AB_MIN_SPAN) b = Math.min(dur, a + WAVE_AB_MIN_SPAN);
    if (b - a < WAVE_AB_MIN_SPAN) a = Math.max(0, b - WAVE_AB_MIN_SPAN);
    const x = Number(clientX);
    const target = Math.max(0, Math.min(dur, (isFinite(x) ? x : 0) / Math.max(1, w) * dur));
    if (dragType === 'start') {
      a = Math.max(0, Math.min(target, b - WAVE_AB_MIN_SPAN));
    } else if (dragType === 'end') {
      b = Math.min(dur, Math.max(target, a + WAVE_AB_MIN_SPAN));
    } else {
      // 'range'（整段平移）：跨度不变，中点跟随拖拽点，越界贴边
      const span = b - a;
      let newA = target - span / 2;
      if (newA < 0) newA = 0;
      if (newA + span > dur) newA = Math.max(0, dur - span);
      a = newA;
      b = a + span;
    }
    return {
      pointA: Number(a.toFixed(3)),
      pointB: Number(b.toFixed(3)),
      active: true,
    };
  }

  // 浏览器环境 fire-and-forget 持久化（Node 沙箱无 chrome 时静默跳过）
  function persistJpMediaProgress(map) {
    try {
      if (typeof chrome === 'undefined' || !chrome || !chrome.storage ||
          !chrome.storage.local || typeof chrome.storage.local.set !== 'function') return;
      const bag = {};
      bag[JP_MEDIA_PROGRESS_KEY] = map;
      const r = chrome.storage.local.set(bag);
      if (r && typeof r.catch === 'function') r.catch(function () {});
    } catch (_) {}
  }

  // 记录字段标准化：{ fileName, currentTime, duration, pointA, pointB, playbackRate, subtitleCount, updatedAt }
  function normalizeMediaProgressRecord(fileName, rec) {
    const num = function (v, d) {
      const n = Number(v);
      return isFinite(n) ? n : d;
    };
    return {
      fileName: String(fileName == null ? '' : fileName),
      currentTime: Math.max(0, num(rec.currentTime, 0)),
      duration: Math.max(0, num(rec.duration, 0)),
      pointA: isFinite(Number(rec.pointA)) ? Number(rec.pointA) : null,
      pointB: isFinite(Number(rec.pointB)) ? Number(rec.pointB) : null,
      playbackRate: num(rec.playbackRate, 1) || 1,
      subtitleCount: Math.max(0, Math.round(num(rec.subtitleCount, 0))),
      updatedAt: num(rec.updatedAt, Date.now()) || Date.now(),
    };
  }

  /**
   * saveMediaProgress(fileName, progressRecord, existingMap = {})
   * 断点续听记忆写入（v1.6.6 冻结协议契约 5）：以媒体文件名 fileName 为主键合入字典，
   * 总条目超过 30 条时按 updatedAt 淘汰最旧；浏览器环境自动回写
   * chrome.storage.local('jpMediaProgress')（Node 沙箱静默跳过）。
   * @returns {{ok:boolean, map:object, record?:object, evicted?:string[], reason?:string}}（同步）
   */
  function saveMediaProgress(fileName, progressRecord, existingMap) {
    try {
      const key = String(fileName == null ? '' : fileName);
      const baseMap = (existingMap && typeof existingMap === 'object') ? existingMap : {};
      if (!key) return { ok: false, reason: 'NO_FILE_NAME', map: baseMap, evicted: [] };
      if (!progressRecord || typeof progressRecord !== 'object') {
        return { ok: false, reason: 'NO_RECORD', map: baseMap, evicted: [] };
      }
      const map = Object.assign({}, baseMap);
      const record = normalizeMediaProgressRecord(key, progressRecord);
      map[key] = record;
      const evicted = [];
      const keys = Object.keys(map);
      if (keys.length > JP_MEDIA_PROGRESS_MAX) {
        keys.sort(function (x, y) {
          const tx = Number(map[x] && map[x].updatedAt) || 0;
          const ty = Number(map[y] && map[y].updatedAt) || 0;
          return tx - ty || String(x).localeCompare(String(y));
        });
        while (keys.length > JP_MEDIA_PROGRESS_MAX) {
          const oldKey = keys.shift();
          delete map[oldKey];
          evicted.push(oldKey);
        }
      }
      persistJpMediaProgress(map);
      return { ok: true, map: map, record: record, evicted: evicted };
    } catch (_) {
      return { ok: false, reason: 'SAVE_FAILED', map: (existingMap && typeof existingMap === 'object') ? existingMap : {}, evicted: [] };
    }
  }

  /**
   * loadMediaProgress(fileName, existingMap = {})
   * 断点续听记忆读取（v1.6.6 冻结协议契约 5）。
   * - 传入 existingMap：同步返回其中 fileName 的记录（纯函数口径，Node 单测直测）。
   * - 未传 existingMap：浏览器环境异步读 chrome.storage.local('jpMediaProgress')，
   *   返回 Promise；无 storage 环境返回已 resolve 的 Promise({ ok:false, reason:'NO_STORAGE' })。
   * @returns {{ok:boolean, record?:object, reason?:string}|Promise<同结构>}
   */
  function loadMediaProgress(fileName, existingMap) {
    const key = String(fileName == null ? '' : fileName);
    const miss = function (reason) { return { ok: false, reason: reason, record: null }; };
    try {
      if (!key) return Promise.resolve(miss('NO_FILE_NAME'));
      if (existingMap && typeof existingMap === 'object') {
        const rec = existingMap[key];
        return (rec && typeof rec === 'object')
          ? { ok: true, record: rec }
          : miss('NOT_FOUND');
      }
      if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
          chrome.storage.local && typeof chrome.storage.local.get === 'function') {
        return Promise.resolve()
          .then(function () { return chrome.storage.local.get(JP_MEDIA_PROGRESS_KEY); })
          .then(function (bag) {
            const map = (bag && bag[JP_MEDIA_PROGRESS_KEY]) || {};
            const rec = map[key];
            return (rec && typeof rec === 'object') ? { ok: true, record: rec } : miss('NOT_FOUND');
          })
          .catch(function () { return miss('STORAGE_READ_FAILED'); });
      }
      return Promise.resolve(miss('NO_STORAGE'));
    } catch (_) {
      return Promise.resolve(miss('LOAD_FAILED'));
    }
  }

  // —— v1.6.7（Round 17 分工B）多集播放列表（Playlist）纯函数 ——

  const PLAYLIST_MEDIA_EXT_RE = /\.(mp4|webm|mkv|mp3|m4a|wav|ogg|aac)$/i;
  const PLAYLIST_SUB_EXT_RE = /\.(srt|vtt|ass|ssa|lrc)$/i;
  const PLAYLIST_SUB_FORMAT_MAP = { srt: 'srt', vtt: 'vtt', ass: 'ass', ssa: 'ass', lrc: 'lrc' };
  // 字幕语言后缀（.ja.srt / .jp.vtt / .zh-jp.ass / .zh-CN.vtt …）主干剥离
  const PLAYLIST_LANG_SUFFIX_RE = /\.(?:zh|en|ja|jp|ko|zhs|zht|zh-cn|zh-tw|zh-hans|zh-hant|zh-jp|chi|jpn)(?:[-_][a-z]{2,5})?$/i;

  function subtitleFormatOfName(name) {
    const m = /\.([a-z0-9]{1,5})$/i.exec(String(name || ''));
    return m ? (PLAYLIST_SUB_FORMAT_MAP[m[1].toLowerCase()] || null) : null;
  }

  // 反复剥离尾部语言标签（.ja / .zh-jp / .zh-CN …），供同名主干配对
  function stripLangSuffixes(stem) {
    let s = String(stem == null ? '' : stem);
    let prev = '';
    while (prev !== s) {
      prev = s;
      s = s.replace(PLAYLIST_LANG_SUFFIX_RE, '');
    }
    return s;
  }

  /**
   * extractEpisodeSortKey(filename)
   * 从文件名提取自然集数排序键：识别 EP01 / E02 / 第03話 / 第12集 / [04] / - 05 等
   * 常见日剧/播客编号格式（优先级：第N話/集 > EP/E + 数字 > [N]/(N) > 空格/连字符分隔数字）。
   * 确保第 2 集排在第 10 集前面（数值比较而非字典序）。
   * @returns {{stem:string, episodeNum:number|null, ext:string, normalizedBase:string}}
   *   stem：去扩展名主干；ext：小写扩展名；normalizedBase：剥离语言后缀并小写化的
   *   主干（播放列表与字幕智能配对的键）。
   */
  function extractEpisodeSortKey(filename) {
    const raw = String(filename == null ? '' : filename);
    let stem = raw;
    let ext = '';
    const dot = raw.lastIndexOf('.');
    if (dot > 0 && dot < raw.length - 1) {
      stem = raw.slice(0, dot);
      ext = raw.slice(dot + 1).toLowerCase();
    }
    let episodeNum = null;
    const patterns = [
      /第\s*(\d{1,4})\s*[話话集]/,
      /(?:^|[^0-9a-zA-Z])(?:ep|e)(\d{1,4})(?:$|[^0-9a-zA-Z])/i,
      /[\[\(](\d{1,4})[\]\)]/,
      /(?:^|[\s\-_.])(\d{1,4})(?:$|[\s\-_.])/,
    ];
    for (let i = 0; i < patterns.length; i++) {
      const m = patterns[i].exec(stem);
      if (m) {
        const n = parseInt(m[1], 10);
        if (isFinite(n) && n >= 0 && n <= 9999) { episodeNum = n; break; }
      }
    }
    return {
      stem: stem,
      episodeNum: episodeNum,
      ext: ext,
      normalizedBase: stripLangSuffixes(stem).replace(/\s+/g, ' ').trim().toLowerCase(),
    };
  }

  function makePlaylistItem(mediaFile, subtitleFile, subtitleFormat, index, sortKey) {
    const key = sortKey || extractEpisodeSortKey(mediaFile && mediaFile.name);
    const size = Number(mediaFile && mediaFile.size) || 0;
    return {
      id: String((mediaFile && mediaFile.name) || '') + '_' + String(size || 0),
      index: index,
      title: String((key && key.stem) || (mediaFile && mediaFile.name) || '無題').trim() || '無題',
      episodeNum: key.episodeNum,
      mediaFile: mediaFile,
      subtitleFile: subtitleFile || null,
      subtitleFormat: subtitleFormat || null,
      durationSec: 0,
      lastTimeSec: 0,
      completed: false,
      progressPercent: 0,
      normalizedBase: key.normalizedBase,
    };
  }

  // 自然集数升序：有编号按数值升序在前，无编号随后按 normalizedBase 字典序；
  // 同集数用 normalizedBase 决出先后，插入序兜底保证稳定。
  function comparePlaylistItems(a, b) {
    const an = (a && a.episodeNum != null && isFinite(Number(a.episodeNum))) ? Number(a.episodeNum) : null;
    const bn = (b && b.episodeNum != null && isFinite(Number(b.episodeNum))) ? Number(b.episodeNum) : null;
    if (an != null && bn != null && an !== bn) return an - bn;
    if (an != null && bn == null) return -1;
    if (an == null && bn != null) return 1;
    const ab = String((a && a.normalizedBase) || '');
    const bb = String((b && b.normalizedBase) || '');
    if (ab !== bb) return ab < bb ? -1 : 1;
    return (Number(a && a.index) || 0) - (Number(b && b.index) || 0);
  }

  /**
   * pairMediaAndSubtitleFiles(fileList = [])
   * 混合文件列表（浏览器 File 或 { name, size, type, path } 描述对象）→ 播放列表：
   * 自动区分媒体（.mp4/.webm/.mkv/.mp3/.m4a/.wav/.ogg/.aac）与字幕（.srt/.vtt/.ass/.ssa/.lrc），
   * 按剥离语言后缀后的同名主干（优先）或相同集数编号智能配对，再按自然集数升序排序。
   * 字幕文件不会单独成集；未被配对的字幕丢弃、媒体保持 subtitleFile: null。
   * @returns {Array<PlaylistItem>}
   */
  function pairMediaAndSubtitleFiles(fileList) {
    const files = (Array.isArray(fileList) ? fileList : []).filter(function (f) {
      return f && typeof f === 'object' && String(f.name || '');
    });
    const mediaFiles = [];
    const subFiles = [];
    for (let i = 0; i < files.length; i++) {
      const name = String(files[i].name || '');
      if (PLAYLIST_SUB_EXT_RE.test(name)) subFiles.push(files[i]);
      else if (PLAYLIST_MEDIA_EXT_RE.test(name)) mediaFiles.push(files[i]);
    }
    const subKeys = subFiles.map(function (f) {
      const k = extractEpisodeSortKey(f.name);
      return { file: f, key: k, base: k.normalizedBase, fmt: subtitleFormatOfName(f.name) };
    });
    const used = new Set();
    const items = [];
    for (let i = 0; i < mediaFiles.length; i++) {
      const mf = mediaFiles[i];
      const mk = extractEpisodeSortKey(mf.name);
      let best = null;
      // ① 同名主干配对（已剥离语言后缀 + 小写化）
      for (let j = 0; j < subKeys.length; j++) {
        const sk = subKeys[j];
        if (used.has(sk.file) || !sk.base) continue;
        if (sk.base === mk.normalizedBase) { best = sk; break; }
      }
      // ② 相同集数编号配对
      if (!best && mk.episodeNum != null) {
        for (let j = 0; j < subKeys.length; j++) {
          const sk = subKeys[j];
          if (used.has(sk.file)) continue;
          if (sk.key.episodeNum === mk.episodeNum) { best = sk; break; }
        }
      }
      if (best) used.add(best.file);
      items.push(makePlaylistItem(mf, best ? best.file : null, best ? best.fmt : null, i, mk));
    }
    items.sort(comparePlaylistItems);
    for (let i = 0; i < items.length; i++) items[i].index = i;
    return items;
  }

  function normalizePlaylistItem(it, i) {
    const src = (it && typeof it === 'object') ? it : {};
    const mediaFile = (src.mediaFile && typeof src.mediaFile === 'object') ? src.mediaFile : src;
    const key = extractEpisodeSortKey(mediaFile && mediaFile.name);
    const size = Number(mediaFile && mediaFile.size) || 0;
    return {
      id: String(src.id || (String((mediaFile && mediaFile.name) || '') + '_' + String(size || 0))),
      index: i,
      title: String(src.title || key.stem || (mediaFile && mediaFile.name) || '無題').trim() || '無題',
      episodeNum: (src.episodeNum != null && isFinite(Number(src.episodeNum))) ? Number(src.episodeNum) : key.episodeNum,
      mediaFile: mediaFile,
      subtitleFile: (src.subtitleFile && typeof src.subtitleFile === 'object') ? src.subtitleFile : null,
      subtitleFormat: src.subtitleFormat || null,
      durationSec: Math.max(0, Number(src.durationSec) || 0),
      lastTimeSec: Math.max(0, Number(src.lastTimeSec) || 0),
      completed: !!src.completed,
      progressPercent: Math.max(0, Math.min(100, Number(src.progressPercent) || 0)),
      normalizedBase: src.normalizedBase || key.normalizedBase,
    };
  }

  /**
   * createPlaylistState(items = [], options = {})
   * 播放列表状态机初态：{ items, currentIndex, autoNext, loopPlaylist, totalCount }。
   * 非空列表默认选中第 0 集；options.autoNext 默认 true（自动连播开）。
   */
  function createPlaylistState(items, options) {
    const opts = (options && typeof options === 'object') ? options : {};
    const list = (Array.isArray(items) ? items : []).map(normalizePlaylistItem);
    for (let i = 0; i < list.length; i++) list[i].index = i;
    return {
      items: list,
      currentIndex: list.length ? 0 : -1,
      autoNext: opts.autoNext !== false,
      loopPlaylist: !!opts.loopPlaylist,
      totalCount: list.length,
    };
  }

  /**
   * selectTrack(state, index) 选中集（纯函数，越界/非法入参原状态返回）。
   */
  function selectTrack(state, index) {
    if (!state || !Array.isArray(state.items) || !state.items.length) return state;
    const i = Math.floor(Number(index));
    if (!isFinite(i) || i < 0 || i >= state.items.length) return state;
    return Object.assign({}, state, { currentIndex: i });
  }

  /**
   * nextTrack(state, { autoPlay })
   * 推进到 currentIndex + 1（纯函数）。已到末集且 loopPlaylist !== true 时停留在末集
   * 并将末集标记 completed: true（atPlaylistEnd: true）；loopPlaylist 为真则回卷第 0 集。
   */
  function nextTrack(state, opts) {
    if (!state || !Array.isArray(state.items) || !state.items.length) return state;
    const o = (opts && typeof opts === 'object') ? opts : {};
    const items = state.items;
    const n = items.length;
    const cur = state.currentIndex;
    let nextIdx = cur;
    let atEnd = false;
    if (cur < n - 1) {
      nextIdx = cur + 1;
    } else if (state.loopPlaylist) {
      nextIdx = 0;
    } else {
      nextIdx = n - 1;
      atEnd = true;
    }
    let nextItems = items;
    if (atEnd) {
      nextItems = items.slice();
      nextItems[nextIdx] = Object.assign({}, nextItems[nextIdx], { completed: true });
    }
    return Object.assign({}, state, {
      items: nextItems,
      currentIndex: nextIdx,
      autoPlay: !!o.autoPlay,
      atPlaylistEnd: atEnd,
    });
  }

  /**
   * prevTrack(state) 回退到 currentIndex - 1（纯函数；首集停留 0，loopPlaylist 时回卷末集）。
   */
  function prevTrack(state) {
    if (!state || !Array.isArray(state.items) || !state.items.length) return state;
    const cur = state.currentIndex;
    let idx = cur - 1;
    if (idx < 0) idx = state.loopPlaylist ? state.items.length - 1 : 0;
    return Object.assign({}, state, { currentIndex: idx, autoPlay: true });
  }

  /**
   * removeTrack(state, index) 移除指定集并修正当前指针（纯函数；清空后 currentIndex = -1）。
   */
  function removeTrack(state, index) {
    if (!state || !Array.isArray(state.items)) return state;
    const i = Math.floor(Number(index));
    if (!isFinite(i) || i < 0 || i >= state.items.length) return state;
    const items = state.items.slice();
    items.splice(i, 1);
    let cur = state.currentIndex;
    if (!items.length) cur = -1;
    else if (i < cur) cur = cur - 1;
    else if (i === cur) cur = Math.min(cur, items.length - 1);
    return Object.assign({}, state, { items: items, currentIndex: cur, totalCount: items.length });
  }

  /**
   * toggleAutoNext(state) 翻转自动连播开关（纯函数）。
   */
  function toggleAutoNext(state) {
    if (!state || typeof state !== 'object') return state;
    return Object.assign({}, state, { autoNext: !state.autoNext });
  }

  /**
   * markTrackProgress(state, index, currentTime, duration)
   * 记录单集观看进度（纯函数）：lastTimeSec / durationSec / progressPercent，
   * 进度 ≥ 95% 自动标记 completed: true。
   */
  function markTrackProgress(state, index, currentTime, duration) {
    if (!state || !Array.isArray(state.items)) return state;
    const i = Math.floor(Number(index));
    if (!isFinite(i) || i < 0 || i >= state.items.length) return state;
    const ct = Math.max(0, Number(currentTime) || 0);
    const du = Math.max(0, Number(duration) || 0);
    const items = state.items.slice();
    const it = Object.assign({}, items[i]);
    it.lastTimeSec = ct;
    if (du > 0) it.durationSec = du;
    it.progressPercent = du > 0 ? Math.min(100, Math.round((ct / du) * 1000) / 10) : (it.progressPercent || 0);
    if (it.progressPercent >= 95) it.completed = true;
    items[i] = it;
    return Object.assign({}, state, { items: items });
  }

  /**
   * mergePlaylistWithSavedProgress(playlistItems, progressStore)
   * 将 jpMediaProgress（LRU 30 条，键为媒体文件名）已保存的 currentTime / playbackRate /
   * abStart(abStart=pointA) / abEnd(pointB) 回填到播放列表每一集，计算 progressPercent，
   * ≥ 95% 自动标记 completed: true。纯函数：返回新数组，不修改入参。
   * @returns {Array<PlaylistItem>}
   */
  function mergePlaylistWithSavedProgress(playlistItems, progressStore) {
    const list = Array.isArray(playlistItems) ? playlistItems : [];
    const store = (progressStore && typeof progressStore === 'object') ? progressStore : {};
    return list.map(function (it) {
      if (!it || typeof it !== 'object') return it;
      const out = Object.assign({}, it);
      const name = String((out.mediaFile && out.mediaFile.name) || '');
      const rec = name ? store[name] : null;
      if (!rec || typeof rec !== 'object') return out;
      out.lastTimeSec = Math.max(0, Number(rec.currentTime) || 0);
      const rate = Number(rec.playbackRate);
      if (isFinite(rate) && rate > 0) out.playbackRate = rate;
      const pa = Number(rec.pointA);
      const pb = Number(rec.pointB);
      if (isFinite(pa) && isFinite(pb) && pb > pa) { out.abStart = pa; out.abEnd = pb; }
      const dur = Number(out.durationSec) || Number(rec.duration) || 0;
      if (dur > 0) {
        out.durationSec = dur;
        out.progressPercent = Math.min(100, Math.round((out.lastTimeSec / dur) * 1000) / 10);
      }
      if (out.progressPercent >= 95) out.completed = true;
      return out;
    });
  }

  // —— v1.6.8（Round 18 分工B）播放列表重排 / 异名字幕重绑 / 字幕样式 / A-B WAV 导出纯函数 ——

  /**
   * reorderPlaylistItems(items, fromIndex, toIndex)
   * 播放列表手动重排纯函数：把 fromIndex 处条目移动到 toIndex（splice 语义），
   * 返回新数组（元素为浅拷贝）并重新赋予连续 orderIndex / index（0, 1, 2...）。
   * 入参非法（非数组 / 索引越界 / 非整数 / fromIndex === toIndex）时原数组原样返回，
   * 原数组与原条目永不被改写。
   * @returns {Array}
   */
  function reorderPlaylistItems(items, fromIndex, toIndex) {
    if (!Array.isArray(items) || !items.length) return items;
    const f = Math.floor(Number(fromIndex));
    const t = Math.floor(Number(toIndex));
    if (!isFinite(f) || !isFinite(t)) return items;
    if (f < 0 || f >= items.length || t < 0 || t >= items.length || f === t) return items;
    const next = items.slice();
    const moved = next.splice(f, 1)[0];
    next.splice(t, 0, moved);
    return next.map(function (it, i) {
      return Object.assign({}, it, { orderIndex: i, index: i });
    });
  }

  /**
   * rebindPlaylistSubtitle(playlistState, itemId, subtitleFileObj)
   * 异名字幕手动重绑纯函数：定位 items 中 id === itemId（itemId 为有限数字时按索引）的
   * 播放条目，写回 subtitleFile / subtitleName / subtitleExt / subtitleFormat /
   * hasSubtitle: true / manualRebound: true，返回新 playlistState（原状态不可变）。
   * 非字幕扩展名（.srt/.vtt/.ass/.ssa/.lrc 以外）、非法文件或定位失败时原状态返回。
   * @returns {Object}
   */
  function rebindPlaylistSubtitle(playlistState, itemId, subtitleFileObj) {
    if (!playlistState || !Array.isArray(playlistState.items)) return playlistState;
    if (!subtitleFileObj || typeof subtitleFileObj !== 'object') return playlistState;
    const name = String(subtitleFileObj.name || '');
    if (!name || !PLAYLIST_SUB_EXT_RE.test(name)) return playlistState;
    const extM = /\.([a-z0-9]{1,5})$/i.exec(name);
    const ext = extM ? extM[1].toLowerCase() : '';
    const fmt = PLAYLIST_SUB_FORMAT_MAP[ext] || null;
    let idx = -1;
    if (typeof itemId === 'number' && isFinite(itemId)) {
      idx = Math.floor(itemId);
    } else {
      const key = String(itemId == null ? '' : itemId);
      for (let i = 0; i < playlistState.items.length; i++) {
        if (playlistState.items[i] && String(playlistState.items[i].id) === key) { idx = i; break; }
      }
    }
    if (idx < 0 || idx >= playlistState.items.length) return playlistState;
    const items = playlistState.items.slice();
    items[idx] = Object.assign({}, items[idx], {
      subtitleFile: subtitleFileObj,
      subtitleName: name,
      subtitleExt: ext,
      subtitleFormat: fmt,
      hasSubtitle: true,
      manualRebound: true,
    });
    return Object.assign({}, playlistState, { items: items });
  }

  /**
   * normalizeSubtitleStyleConfig(rawConfig = {})
   * 字幕样式与倍速偏好钳制纯函数（冻结协议 §2.1 'jpMediaSubtitleStyle' 口径）：
   * fontSizePx 钳 [16,36]（默认 22）、bgOpacity 钳 [0,0.95] 两位小数（默认 0.65）、
   * verticalOffsetPx 钳 [8,120]（默认 24）、swapBilingualOrder 取 Boolean、
   * playbackRate 仅接受六档白名单（0.5/0.75/1.0/1.25/1.5/2.0，非法回退 1.0）。
   * v1.6.9 扩展：timeOffsetSec 钳 [-5,+5] 并保留 1 位小数（非法回退 0）、
   * dualSubtitleEnabled 取 Boolean（默认 true）。
   * @returns {{fontSizePx:number, bgOpacity:number, verticalOffsetPx:number,
   *            swapBilingualOrder:boolean, playbackRate:number,
   *            timeOffsetSec:number, dualSubtitleEnabled:boolean}}
   */
  function normalizeSubtitleStyleConfig(rawConfig) {
    const raw = (rawConfig && typeof rawConfig === 'object') ? rawConfig : {};
    const clampNum = function (v, min, max, dflt, roundFn) {
      const n = Number(v);
      if (!isFinite(n)) return dflt;
      const c = Math.max(min, Math.min(max, n));
      return roundFn ? roundFn(c) : c;
    };
    const round1 = function (x) { return Math.round(x); };
    const rate = Number(raw.playbackRate);
    const rateHit = PLAYBACK_RATES.filter(function (x) { return isFinite(rate) && Math.abs(x - rate) < 1e-9; })[0];
    const rawOffset = Number(raw.timeOffsetSec);
    const timeOffsetSec = isFinite(rawOffset)
      ? Math.max(SUBTITLE_TIME_OFFSET_MIN, Math.min(SUBTITLE_TIME_OFFSET_MAX, Math.round(rawOffset * 10) / 10))
      : 0;
    return {
      fontSizePx: clampNum(raw.fontSizePx, 16, 36, 22, round1),
      bgOpacity: clampNum(raw.bgOpacity, 0, 0.95, 0.65, function (x) { return Math.round(x * 100) / 100; }),
      verticalOffsetPx: clampNum(raw.verticalOffsetPx, 8, 120, 24, round1),
      swapBilingualOrder: !!raw.swapBilingualOrder,
      playbackRate: rateHit != null ? rateHit : PLAYBACK_RATE_DEFAULT,
      timeOffsetSec: timeOffsetSec,
      dualSubtitleEnabled: raw.dualSubtitleEnabled === undefined ? true : !!raw.dualSubtitleEnabled,
    };
  }

  // —— v1.6.9（Round 19 分工B）字幕时间轴偏移 / 双字幕同屏 / 最近播放 LRU 纯函数 ——

  /**
   * formatSubtitleOffsetLabel(offsetSec = 0)
   * 时间轴偏移徽标文案：带正负号 + 1 位小数（0 → '+0.0s'，1.5 → '+1.5s'，-0.8 → '-0.8s'），
   * 非法入参回退 0；越界数值裁剪至 [-5.0, +5.0]；-0 归一为 '+0.0s'。
   * @returns {string}
   */
  function formatSubtitleOffsetLabel(offsetSec) {
    const n = Number(offsetSec);
    const v = isFinite(n)
      ? Math.max(SUBTITLE_TIME_OFFSET_MIN, Math.min(SUBTITLE_TIME_OFFSET_MAX, Math.round(n * 10) / 10))
      : 0;
    return (v >= 0 ? '+' : '-') + Math.abs(v).toFixed(1) + 's';
  }

  // cue 起止时间统一读取（冻结契约键 start/end，兼容播放器内部 startTime/endTime 别名）
  function cueStartOf(c) { const v = Number(c.start != null ? c.start : c.startTime); return isFinite(v) ? v : NaN; }
  function cueEndOf(c) { const v = Number(c.end != null ? c.end : c.endTime); return isFinite(v) ? v : NaN; }

  /**
   * applySubtitleTimeOffset(cues, offsetSec = 0)
   * 字幕时间轴整体平移纯函数（冻结协议 §2.3 Track B 契约 1）：
   * - offsetSec 先经 [-5.0, +5.0] 裁剪（非法回退 0，方案 §4.2 契约仅裁剪不取整）；
   * - 返回新数组（不修改原数组），每条 cue：
   *   start = max(0, (rawStart + offset).toFixed(3))，end = max(start, (rawEnd + offset).toFixed(3))，
   *   并保留 rawStart / rawEnd 原始回执；start/end 与 startTime/endTime 双键同步写出
   *   （供冻结契约与播放器内部二分定位共用）；其余字段浅拷贝透传。
   * @returns {Array<{start:number, end:number, startTime:number, endTime:number,
   *                  rawStart:number, rawEnd:number}>}
   */
  function applySubtitleTimeOffset(cues, offsetSec) {
    const list = Array.isArray(cues) ? cues : [];
    const n = Number(offsetSec);
    const off = isFinite(n) ? Math.max(SUBTITLE_TIME_OFFSET_MIN, Math.min(SUBTITLE_TIME_OFFSET_MAX, n)) : 0;
    return list.map(function (cue) {
      const c = (cue && typeof cue === 'object') ? cue : {};
      const rawStart = cueStartOf(c);
      const rawEnd = cueEndOf(c);
      const rs = isFinite(rawStart) ? rawStart : 0;
      const re = isFinite(rawEnd) ? rawEnd : rs;
      const start = Math.max(0, Number((rs + off).toFixed(3)));
      const end = Math.max(start, Number((re + off).toFixed(3)));
      return Object.assign({}, c, {
        start: start,
        end: end,
        startTime: start,
        endTime: end,
        rawStart: rs,
        rawEnd: re,
      });
    });
  }

  /**
   * findActiveCuesWithOffset(cues, currentTimeSec, offsetSec = 0)
   * 偏移口径活跃字幕检索纯函数（冻结协议 §2.3 Track B 契约 2）：
   * 返回满足 effectiveStart <= currentTimeSec <= effectiveEnd 的活跃 cue 列表，
   * 其中 effectiveStart = start + offsetSec（offsetSec 经 [-5,+5] 裁剪，非法回退 0）。
   * start 兼容 startTime 别名；时间字段非法的 cue 永不命中。
   * @returns {Array}
   */
  function findActiveCuesWithOffset(cues, currentTimeSec, offsetSec) {
    const list = Array.isArray(cues) ? cues : [];
    const t = Number(currentTimeSec);
    if (!isFinite(t)) return [];
    const n = Number(offsetSec);
    const off = isFinite(n) ? Math.max(SUBTITLE_TIME_OFFSET_MIN, Math.min(SUBTITLE_TIME_OFFSET_MAX, n)) : 0;
    return list.filter(function (cue) {
      const c = (cue && typeof cue === 'object') ? cue : {};
      const s = cueStartOf(c);
      const e = cueEndOf(c);
      if (!isFinite(s) || !isFinite(e)) return false;
      return s + off <= t && t <= e + off;
    });
  }

  /**
   * alignDualSubtitleCues(primaryCues = [], secondaryCues = [], toleranceMs = 450)
   * 主副双字幕时间容差对齐纯函数（冻结协议 §2.3 Track B 契约 3）：
   * - 主字幕按 start 升序遍历，在副字幕中寻找最佳匹配：候选条件为
   *   |primary.start - secondary.start| * 1000 <= toleranceMs（起点差容差）
   *   或 区间重叠度 > 0.35（交集 / min(主时长, 副时长)）；
   *   候选中取起点差最小者（并列取重叠度更大者），一对一贪婪匹配（每条副字幕至多用一次）；
   * - 返回对齐数组（index 为主字幕原数组下标）：
   *   { index, start, end, primaryText, secondaryText, matched, timeDeltaMs }
   *   未匹配时 secondaryText = ''、matched = false、timeDeltaMs = null；
   *   timeDeltaMs 为副字幕起点 − 主字幕起点的符号毫秒差（四舍五入）。
   * @returns {Array<{index:number, start:number, end:number, primaryText:string,
   *                  secondaryText:string, matched:boolean, timeDeltaMs:number|null}>}
   */
  function alignDualSubtitleCues(primaryCues, secondaryCues, toleranceMs) {
    const prim = (Array.isArray(primaryCues) ? primaryCues : [])
      .filter(function (c) { return c && typeof c === 'object' && isFinite(cueStartOf(c)) && isFinite(cueEndOf(c)); });
    const sec = (Array.isArray(secondaryCues) ? secondaryCues : [])
      .filter(function (c) { return c && typeof c === 'object' && isFinite(cueStartOf(c)) && isFinite(cueEndOf(c)); });
    const tolN = Number(toleranceMs);
    const tol = (isFinite(tolN) && tolN > 0) ? tolN : 450;
    const primSorted = prim
      .map(function (c, i) { return { cue: c, origin: i }; })
      .sort(function (a, b) { return cueStartOf(a.cue) - cueStartOf(b.cue); });
    const secSorted = sec.slice().sort(function (a, b) { return cueStartOf(a) - cueStartOf(b); });
    const used = secSorted.map(function () { return false; });
    const out = [];
    for (let i = 0; i < primSorted.length; i++) {
      const p = primSorted[i].cue;
      const ps = cueStartOf(p);
      const pe = cueEndOf(p);
      const pDur = Math.max(1e-6, pe - ps);
      let bestIdx = -1;
      let bestDelta = Infinity;
      let bestOverlap = 0;
      for (let j = 0; j < secSorted.length; j++) {
        if (used[j]) continue;
        const s2 = secSorted[j];
        const ss = cueStartOf(s2);
        const se = cueEndOf(s2);
        const sDur = Math.max(1e-6, se - ss);
        const deltaMs = Math.abs(ps - ss) * 1000;
        const inter = Math.max(0, Math.min(pe, se) - Math.max(ps, ss));
        const overlap = inter / Math.min(pDur, sDur);
        if (deltaMs <= tol || overlap > 0.35) {
          if (deltaMs < bestDelta || (deltaMs === bestDelta && overlap > bestOverlap)) {
            bestIdx = j;
            bestDelta = deltaMs;
            bestOverlap = overlap;
          }
        }
      }
      const entry = {
        index: primSorted[i].origin,
        start: ps,
        end: pe,
        primaryText: String(p.text != null ? p.text : ''),
        secondaryText: '',
        matched: false,
        timeDeltaMs: null,
      };
      if (bestIdx >= 0) {
        used[bestIdx] = true;
        const s2 = secSorted[bestIdx];
        entry.secondaryText = String(s2.text != null ? s2.text : '');
        entry.matched = true;
        entry.timeDeltaMs = Math.round((cueStartOf(s2) - ps) * 1000);
      }
      out.push(entry);
    }
    return out;
  }

  /**
   * renderDualSubtitleLines(primaryActiveCues = [], secondaryActiveCues = [], styleConfig = {})
   * 双字幕同屏分层渲染结构纯函数（冻结协议 §2.3 Track B 契约 4）：
   * - 主/副活跃 cue 文本分别合并（非空行以换行连接）；
   * - styleConfig.swapBilingualOrder === true 时上下顺序为 [secondary, primary]，
   *   否则默认主字幕在上（主视觉）/ 副字幕在下；
   * - htmlClasses 固定为 ['.subtitle-line-primary', '.subtitle-line-secondary']，
   *   与 topRole/bottomRole 一一对应，供 #subtitle-overlay 分层渲染（主行保留点词查词交互）。
   * @returns {{topRole:'primary'|'secondary', bottomRole:'primary'|'secondary',
   *            primaryText:string, secondaryText:string, htmlClasses:string[]}}
   */
  function renderDualSubtitleLines(primaryActiveCues, secondaryActiveCues, styleConfig) {
    const primA = Array.isArray(primaryActiveCues) ? primaryActiveCues : [];
    const secA = Array.isArray(secondaryActiveCues) ? secondaryActiveCues : [];
    const cfg = (styleConfig && typeof styleConfig === 'object') ? styleConfig : {};
    const joinText = function (arr) {
      return arr.map(function (c) { return String((c && c.text) != null ? c.text : ''); })
        .map(function (s) { return s.trim(); })
        .filter(Boolean)
        .join('\n');
    };
    const swap = !!cfg.swapBilingualOrder;
    return {
      topRole: swap ? 'secondary' : 'primary',
      bottomRole: swap ? 'primary' : 'secondary',
      primaryText: joinText(primA),
      secondaryText: joinText(secA),
      htmlClasses: ['subtitle-line-primary', 'subtitle-line-secondary'],
    };
  }

  /**
   * recordRecentMediaPlay(historyList = [], mediaEntry = {}, maxItems = 10)
   * 最近播放 LRU 写入纯函数（冻结协议 §2.3 Track B 契约 5 + §2.4 'jpMediaRecentHistory'）：
   * - mediaEntry.fileName 非空字符串校验（空则原样返回克隆列表）；
   * - 构造标准历史项（id/fileName/durationSec/lastPositionSec/progressPercent/
   *   hasPrimarySub/hasSecondarySub/playedAt），按 fileName 去重并将最新项置顶，
   *   截断至 maxItems（默认 10 条）；返回新数组，不修改入参。
   * @returns {Array}
   */
  function recordRecentMediaPlay(historyList, mediaEntry, maxItems) {
    const base = Array.isArray(historyList) ? historyList.slice() : [];
    const capN = Number(maxItems);
    const cap = (isFinite(capN) && capN >= 1) ? Math.floor(capN) : JP_MEDIA_RECENT_HISTORY_MAX;
    const e = (mediaEntry && typeof mediaEntry === 'object') ? mediaEntry : {};
    const fileName = String(e.fileName == null ? '' : e.fileName).trim();
    if (!fileName) return base;
    const durationSec = Math.max(0, Number(e.durationSec) || 0);
    const lastPositionSec = Math.max(0, Number(e.lastPositionSec) || 0);
    const item = {
      id: String(e.id || fileName).trim() || fileName,
      fileName: fileName,
      durationSec: durationSec,
      lastPositionSec: lastPositionSec,
      progressPercent: durationSec > 0
        ? Math.min(100, Math.round((lastPositionSec / durationSec) * 100))
        : 0,
      hasPrimarySub: !!e.hasPrimarySub,
      hasSecondarySub: !!e.hasSecondarySub,
      playedAt: Number(e.playedAt) || Date.now(),
    };
    const next = base.filter(function (it) {
      return !(it && String(it.fileName) === fileName);
    });
    next.unshift(item);
    return next.slice(0, cap);
  }

  /**
   * pruneRecentMediaHistory(historyList = [], mode = 'clear_all', targetFileName = '')
   * 最近播放历史清理纯函数：
   * - 'clear_all'：清空返回 []；
   * - 'remove_one'：按 fileName 或 id 移除指定项（未命中/空键原样返回克隆列表）；
   * - 其余模式原样返回克隆列表。
   * @returns {Array}
   */
  function pruneRecentMediaHistory(historyList, mode, targetFileName) {
    const base = Array.isArray(historyList) ? historyList.slice() : [];
    const m = String(mode || 'clear_all');
    if (m === 'clear_all') return [];
    if (m === 'remove_one') {
      const key = String(targetFileName == null ? '' : targetFileName).trim();
      if (!key) return base;
      return base.filter(function (it) {
        return !(it && (String(it.fileName) === key || String(it.id) === key));
      });
    }
    return base;
  }

  // —— v1.7.0（Round 20 分工B）多音轨 / ASS 定位解析 / 全键盘快捷键分发 纯函数 ——

  /**
   * extractMediaAudioTracks(audioTracksLike)
   * video.audioTracks 类数组音轨归一化纯函数（冻结契约 §2.4 Track B 契约 1）：
   * 遍历类数组（兼容原生 AudioTrackList 与测试伪数组），逐条提取
   * { index, id, label, language, kind, enabled, isJapanese }；
   * language 匹配 /^ja|jpn/i 或 label 含 日本/Japanese/日語/日语/Original/原声
   * 时标记 isJapanese: true。空/非法入参返回 []；非对象条目占位空壳（保持
   * index 与 video.audioTracks[i].enabled 写回口径对齐）。
   * @returns {Array<{index:number, id:string, label:string, language:string,
   *                  kind:string, enabled:boolean, isJapanese:boolean}>}
   */
  function extractMediaAudioTracks(audioTracksLike) {
    const out = [];
    try {
      const src = audioTracksLike;
      if (!src || typeof src !== 'object' || typeof src.length !== 'number' ||
          !isFinite(src.length) || src.length <= 0) return out;
      const n = Math.floor(src.length);
      for (let i = 0; i < n; i++) {
        let t = null;
        try { t = src[i]; } catch (_) { t = null; }
        if (!t || typeof t !== 'object') {
          out.push({ index: i, id: '', label: '', language: '', kind: '', enabled: false, isJapanese: false });
          continue;
        }
        const language = String(t.language != null ? t.language : '');
        const label = String(t.label != null ? t.label : '');
        out.push({
          index: i,
          id: String(t.id != null ? t.id : ''),
          label: label,
          language: language,
          kind: String(t.kind != null ? t.kind : ''),
          enabled: !!t.enabled,
          isJapanese: MEDIA_AUDIO_TRACK_JA_LANG_RE.test(language) || MEDIA_AUDIO_TRACK_JA_LABEL_RE.test(label),
        });
      }
    } catch (_) {}
    return out;
  }

  /**
   * selectPreferredAudioTrack(tracks, preferredLang = 'ja')
   * 多音轨优选纯函数（冻结契约 §2.4 Track B 契约 2）：
   * - tracks 为空返回 { selectedIndex: -1, reason: 'empty', tracksState: [] }；
   * - preferredLang 支持数字索引字符串（'0'/'1'…）与语言码 'ja'/'zh'/'en'/'original'：
   *   'ja'/'original' 优先命中 isJapanese === true 的音轨；'zh'/'en'/任意语言码按
   *   language 前缀（zh-CN / en-US 等）匹配；
   * - 未命中回退当前 enabled 音轨，仍无则索引 0；
   * - tracksState 互斥：仅 selectedIndex 为 enabled: true，其余全 false。
   * @returns {{selectedIndex:number, reason:string,
   *            tracksState:Array<{index:number, enabled:boolean}>}}
   */
  function selectPreferredAudioTrack(tracks, preferredLang) {
    const emptyResult = { selectedIndex: -1, reason: 'empty', tracksState: [] };
    try {
      const list = Array.isArray(tracks) ? tracks : [];
      if (!list.length) return emptyResult;
      const pl = String(preferredLang == null || preferredLang === '' ? 'ja' : preferredLang).trim().toLowerCase();
      let picked = -1;
      let reason = '';
      if (/^[0-9]+$/.test(pl)) {
        const idx = parseInt(pl, 10);
        if (idx >= 0 && idx < list.length) { picked = idx; reason = 'preferred-index'; }
      } else if (pl === 'ja' || pl === 'original') {
        for (let i = 0; i < list.length; i++) {
          if (list[i] && list[i].isJapanese === true) { picked = i; reason = 'preferred-' + pl; break; }
        }
      } else {
        // 任意语言码：language 前缀匹配（zh → zh / zh-CN / zh-Hans…）
        const esc = pl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp('^' + esc + '(?:[-_]|$)', 'i');
        for (let i = 0; i < list.length; i++) {
          const lang = list[i] ? String(list[i].language || '') : '';
          if (lang && re.test(lang)) { picked = i; reason = 'preferred-language'; break; }
        }
      }
      if (picked < 0) {
        for (let i = 0; i < list.length; i++) {
          if (list[i] && list[i].enabled === true) { picked = i; reason = 'fallback-enabled'; break; }
        }
        if (picked < 0) { picked = 0; reason = 'fallback-first'; }
      }
      const tracksState = [];
      for (let i = 0; i < list.length; i++) tracksState.push({ index: i, enabled: i === picked });
      return { selectedIndex: picked, reason: reason, tracksState: tracksState };
    } catch (_) {
      return emptyResult;
    }
  }

  /**
   * parseAssAlignmentTag(rawText)
   * ASS/SSA 定位标签解析纯函数（冻结契约 §2.4 Track B 契约 3）：
   * - 解析 {...} 特效块中的 \an1~\an9（多块时后者覆盖）与旧式 \a1~\a3
   *   （兼容 SSA 5~7 中行 / 9~11 顶行段位）与 \pos(x,y) 整数/浮点坐标；
   * - 默认 alignment: 2、positionPreset: 'bottom-center'、customPos: null；
   * - 剥离全部 {...} 控制块，\N/\n 转换为换行符、\h 转换为空格，trim 后产出
   *   cleanText。非字符串/空入参安全返回默认形态。
   * @returns {{cleanText:string, alignment:number, positionPreset:string,
   *            customPos:{x:number, y:number}|null}}
   */
  function parseAssAlignmentTag(rawText) {
    const result = { cleanText: '', alignment: 2, positionPreset: 'bottom-center', customPos: null };
    try {
      const raw = String(rawText == null ? '' : rawText);
      let anVal = null;
      let posVal = null;
      const blocks = raw.match(ASS_BRACE_BLOCK_RE) || [];
      for (let i = 0; i < blocks.length; i++) {
        const block = blocks[i];
        const anM = ASS_AN_TAG_RE.exec(block);
        if (anM) {
          const n = parseInt(anM[1], 10);
          if (n >= 1 && n <= 9) anVal = n;
        } else {
          const aM = ASS_A_LEGACY_RE.exec(block);
          if (aM) {
            const n = parseInt(aM[1], 10);
            // 旧式 SSA \aN 段位：1~3 底行 / 5~7 中行 / 9~11 顶行
            const legacy = (n >= 9 && n <= 11) ? (n - 9 + 7) : (n >= 5 && n <= 7) ? (n - 5 + 4) : (n >= 1 && n <= 3) ? n : null;
            if (legacy) anVal = legacy;
          }
        }
        const posM = ASS_POS_TAG_RE.exec(block);
        if (posM) posVal = { x: Number(posM[1]), y: Number(posM[2]) };
      }
      const stripped = raw.replace(ASS_BRACE_BLOCK_RE, '');
      const withBreaks = stripped
        .replace(/\\N/g, '\n')
        .replace(/\\n/g, '\n')
        .replace(/\\h/g, ' ');
      result.cleanText = withBreaks.trim();
      if (anVal != null) {
        result.alignment = anVal;
        result.positionPreset = ASS_ALIGNMENT_MAP[anVal] || 'bottom-center';
      }
      if (posVal) result.customPos = posVal;
      return result;
    } catch (_) {
      return result;
    }
  }

  /**
   * parseAssKaraokeTags(rawAssLine)
   * ASS/SSA 卡拉OK时间标签解析纯函数（v1.7.1 Round 21 方案 §2.4 Track B 契约 1）：
   * - 识别 {\k<数字>} / {\K<数字>} / {\kf<数字>} / {\ko<数字>}（单位厘秒 centiseconds = 10ms），
   *   支持同一括号内复合标签（如 {\an8\k30}）与同括号多枚卡拉OK标签（如 {\k30\k20}）；
   * - 依次计算每个音节 durationCs / durationMs(=cs*10) / 累计 startMs / endMs，
   *   汇总 totalDurationMs；cleanText 为剥离全部 {...} 控制块并做 \N/\n/\h 转换后的纯文本；
   * - 首个卡拉OK标签之前的裸文本不产出音节（仅进 cleanText）；
   * - 输入非字符串或不含卡拉OK标签时：hasKaraoke false、syllables []、totalDurationMs 0。
   * @returns {{hasKaraoke:boolean, cleanText:string, totalDurationMs:number,
   *            syllables:Array<{text:string, durationCs:number, durationMs:number,
   *                            startMs:number, endMs:number,
   *                            tagType:'k'|'K'|'kf'|'ko'>}}}
   */
  function parseAssKaraokeTags(rawAssLine) {
    const empty = { hasKaraoke: false, cleanText: '', totalDurationMs: 0, syllables: [] };
    try {
      if (typeof rawAssLine !== 'string') return empty;
      const toText = function (s) {
        return String(s).replace(/\\N/g, '\n').replace(/\\n/g, '\n').replace(/\\h/g, ' ');
      };
      const blockRe = /\{([^}]*)\}/g;
      const tagScan = new RegExp(ASS_KARAOKE_TAG_SOURCE, 'g');
      const cleanParts = [];
      const syllables = [];
      let current = null;
      let lastIdx = 0;
      let m;
      const flush = function () {
        if (current) { syllables.push(current); current = null; }
      };
      while ((m = blockRe.exec(rawAssLine)) != null) {
        if (m.index > lastIdx) {
          const plain = toText(rawAssLine.slice(lastIdx, m.index));
          cleanParts.push(plain);
          if (current) current.text += plain;
        }
        lastIdx = blockRe.lastIndex;
        tagScan.lastIndex = 0;
        let tm;
        while ((tm = tagScan.exec(m[1])) != null) {
          flush();
          const cs = Number(tm[2]);
          current = {
            text: '',
            durationCs: isFinite(cs) ? cs : 0,
            durationMs: 0, startMs: 0, endMs: 0,
            tagType: tm[1],
          };
        }
      }
      if (lastIdx < rawAssLine.length) {
        const plain = toText(rawAssLine.slice(lastIdx));
        cleanParts.push(plain);
        if (current) current.text += plain;
      }
      flush();
      const cleanText = cleanParts.join('').trim();
      if (!syllables.length) {
        return { hasKaraoke: false, cleanText: cleanText, totalDurationMs: 0, syllables: [] };
      }
      let acc = 0;
      let total = 0;
      for (let i = 0; i < syllables.length; i++) {
        const s = syllables[i];
        const cs = Math.max(0, Number(s.durationCs) || 0);
        const ms = Math.round(cs * 10);
        s.durationCs = cs;
        s.durationMs = ms;
        s.startMs = acc;
        s.endMs = acc + ms;
        acc = s.endMs;
        total += ms;
      }
      return { hasKaraoke: true, cleanText: cleanText, totalDurationMs: total, syllables: syllables };
    } catch (_) {
      return empty;
    }
  }

  /**
   * findActiveKaraokeSyllableIndex(syllables, elapsedMs)
   * 卡拉OK活跃音节二分定位纯函数（v1.7.2 Round 22 方案 §2.4 Track B 契约 1）：
   * - 入参 syllables 为 parseAssKaraokeTags 产出的音节数组（startMs 单调递增），
   *   elapsedMs 为当前相对 cue 起点经过的毫秒数；
   * - 以 O(log n) 二分查找「最后一个 startMs <= elapsedMs」的音节（替代渲染周期内
   *   全量扫描，消除 4K 高频 requestAnimationFrame 重绘压力）；
   * - sungCount 为满足 elapsedMs >= s.startMs 的音节数量（0..syllables.length）；
   * - activeIndex 为满足 elapsedMs >= s.startMs && elapsedMs < s.endMs 的音节索引；
   *   已越过末音节 endMs 时归位 syllables.length - 1；尚未到达首个音节 startMs 时
   *   为 -1；非数组/空数组/elapsedMs < 0/非有限数值统一返回 { activeIndex: -1, sungCount: 0 }。
   * @returns {{activeIndex:number, sungCount:number}}
   */
  function findActiveKaraokeSyllableIndex(syllables, elapsedMs) {
    const miss = { activeIndex: -1, sungCount: 0 };
    try {
      if (!Array.isArray(syllables) || !syllables.length) return miss;
      const t = Number(elapsedMs);
      if (!Number.isFinite(t) || t < 0) return miss;
      // 清洗为有限数值音节窗口（解析器产出天然单调；非对象/非有限窗口条目剔除）
      const syl = [];
      for (let i = 0; i < syllables.length; i++) {
        const s = syllables[i];
        if (!s || typeof s !== 'object') continue;
        const st = Number(s.startMs);
        const en = Number(s.endMs);
        if (!Number.isFinite(st) || !Number.isFinite(en)) continue;
        syl.push({ startMs: st, endMs: en });
      }
      if (!syl.length) return miss;
      // 二分查找：最后一个 startMs <= elapsedMs 的音节下标（-1 表示全部未唱）
      let lo = 0;
      let hi = syl.length - 1;
      let found = -1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (syl[mid].startMs <= t) { found = mid; lo = mid + 1; } else { hi = mid - 1; }
      }
      if (found < 0) return miss;
      return {
        activeIndex: (t < syl[found].endMs) ? found : (syl.length - 1),
        sungCount: found + 1,
      };
    } catch (_) {
      return miss;
    }
  }

  /**
   * formatAbExportStamp(sec)（内部辅助）
   * 秒 → 'mm:ss.S' 导出时间戳（S 为十分之一秒一位；负值/非法钳 0；四舍五入到 0.1s）。
   * @returns {string}
   */
  function formatAbExportStamp(sec) {
    const tenths = Math.max(0, Math.round(Number(sec) * 10)) || 0;
    const mm = Math.floor(tenths / 600);
    const ss = Math.floor(tenths / 10) % 60;
    const s = tenths % 10;
    return (mm < 10 ? '0' + mm : String(mm)) + ':' +
      (ss < 10 ? '0' + ss : String(ss)) + '.' + s;
  }

  /**
   * buildAbRepeatExportPayload(segments, formatOrOptions, maybeOptions)
   * A-B 复读选区批量导出载荷纯函数（v1.7.1 Round 21 方案 §2.4 Track B 契约 2；
   * v1.7.2 升级 includeAudioField 音频引用列，第二参向后兼容多态）：
   * - 过滤无效区间（要求 startSec/endSec 均为有限数值且 endSec - startSec >= 0.3），
   *   按 startSec 升序排列；非对象项与无效区间剔除；
   * - 第二参可为格式字符串（'json' / 其他归一 'tsv'，Round 21 口径）或选项对象
   *   { format?: 'tsv'|'json', includeAudioField?: boolean }；第三参为选项对象
   *   （第二参传字符串时生效）；
   * - format 'tsv'（默认）：每行 `日语原句\t中文译文\t起止时间戳(mm:ss.S-mm:ss.S)\t媒体标题`
   *   的无表头 Anki 兼容 TSV（内部制表符/换行符统一清洗为空格）；
   *   v1.7.2：当 options.includeAudioField === true 且输出为 TSV 时，第 5 列追加
   *   `[sound:jp-ab-<startMs>-<endMs>.wav]` 音频引用（与 synthesizeAbSegmentWavBuffer
   *   文件名联动）；默认（无 includeAudioField）严格保持 4 列 TSV 不变；
   * - format 'json'：格式化 JSON 字符串（2 空格缩进，条目含 id/startSec/endSec/
   *   jpText/zhText/mediaTitle）；
   * - segments 非数组时 ok: false；空数组时 ok: true、count 0、content ''。
   * @returns {{ok:boolean, format:'tsv'|'json', count:number, content:string,
   *            mimeType:string, suggestedFilename:string}}
   */
  function buildAbRepeatExportPayload(segments, formatOrOptions, maybeOptions) {
    let fmt = 'tsv';
    let opts = null;
    if (typeof formatOrOptions === 'string') {
      fmt = formatOrOptions;
      if (maybeOptions && typeof maybeOptions === 'object' && !Array.isArray(maybeOptions)) {
        opts = maybeOptions;
      }
    } else if (formatOrOptions && typeof formatOrOptions === 'object' && !Array.isArray(formatOrOptions)) {
      opts = formatOrOptions;
      if (typeof opts.format === 'string') fmt = opts.format;
    }
    const fmtN = (fmt === 'json') ? 'json' : 'tsv';
    const includeAudio = !!(opts && opts.includeAudioField === true) && fmtN === 'tsv';
    const fail = {
      ok: false, format: fmtN, count: 0, content: '',
      mimeType: fmtN === 'json' ? 'application/json' : 'text/tab-separated-values',
      suggestedFilename: fmtN === 'json' ? 'jp-ab-segments.json' : 'jp-ab-segments.tsv',
    };
    try {
      if (!Array.isArray(segments)) return fail;
      const squash = function (v) {
        return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim();
      };
      const rows = segments
        .filter(function (s) { return s && typeof s === 'object'; })
        .filter(function (s) {
          const a = Number(s.startSec);
          const b = Number(s.endSec);
          return Number.isFinite(a) && Number.isFinite(b) && (b - a) >= WAVE_AB_MIN_SPAN;
        })
        .sort(function (x, y) { return Number(x.startSec) - Number(y.startSec); })
        .map(function (s, i) {
          const a = Number(s.startSec);
          const b = Number(s.endSec);
          return {
            id: String(s.id != null && s.id !== '' ? s.id : 'ab-' + (i + 1)),
            startSec: a,
            endSec: b,
            jpText: squash(s.jpText),
            zhText: squash(s.zhText),
            mediaTitle: squash(s.mediaTitle),
          };
        });
      let content = '';
      if (fmtN === 'tsv') {
        content = rows.map(function (r) {
          const base = r.jpText + '\t' + r.zhText + '\t' +
            formatAbExportStamp(r.startSec) + '-' + formatAbExportStamp(r.endSec) +
            '\t' + r.mediaTitle;
          if (includeAudio) {
            return base + '\t[sound:jp-ab-' + Math.round(r.startSec * 1000) + '-' +
              Math.round(r.endSec * 1000) + '.wav]';
          }
          return base;
        }).join('\n');
      } else {
        content = JSON.stringify(rows, null, 2);
      }
      return {
        ok: true,
        format: fmtN,
        count: rows.length,
        content: content,
        mimeType: fmtN === 'json' ? 'application/json' : 'text/tab-separated-values',
        suggestedFilename: fmtN === 'json' ? 'jp-ab-segments.json' : 'jp-ab-segments.tsv',
      };
    } catch (_) {
      return fail;
    }
  }

  /**
   * mergeCustomMediaShortcuts(customMap = {}, defaultMap = DEFAULT_MEDIA_SHORTCUT_BINDINGS)
   * 快捷键自定义重映射校验与合并纯函数（v1.7.1 Round 21 方案 §2.4 Track B 契约 3）：
   * - 仅接受 defaultMap 中已定义的 10 个合法动作键（未知动作/非法值静默忽略）；
   * - 单键绑定大小写规范化（单字符统一小写；多字符标准 Key 名原样保留）；
   * - 键位冲突检测：按 defaultMap 动作键序遍历，若某动作的生效键位与更早动作已占用
   *   键位相同（冲突），排在前面的动作保留，冲突动作回退其默认值（默认键位仍被占用时
   *   保持默认但同样记入冲突），冲突动作名记入 conflicts 数组；
   * - customizedActions 为最终绑定与默认键位不同（真正自定义生效）的动作名列表。
   * @returns {{bindings:Record<string,string>, conflicts:string[], customizedActions:string[]}}
   */
  function mergeCustomMediaShortcuts(customMap, defaultMap) {
    const base = (defaultMap && typeof defaultMap === 'object' && !Array.isArray(defaultMap))
      ? defaultMap : DEFAULT_MEDIA_SHORTCUT_BINDINGS;
    const custom = (customMap && typeof customMap === 'object' && !Array.isArray(customMap))
      ? customMap : {};
    const normKey = function (v) { return v.length === 1 ? v.toLowerCase() : v; };
    const normValue = function (v) {
      if (typeof v !== 'string') return '';
      if (v.length === 1) return v; // 单字符（含空格）原样，大小写规范统一在 normKey 步
      const t = v.trim();
      return (t && t.length <= 32) ? t : '';
    };
    const bindings = {};
    const conflicts = [];
    const claimed = {};
    const actions = Object.keys(base);
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      const dv = String(base[action] == null ? '' : base[action]);
      const cv = normValue(custom[action]);
      // 单键绑定大小写规范化：单字符统一小写（多字符标准 Key 名原样保留）
      let final = cv ? (cv.length === 1 ? cv.toLowerCase() : cv) : dv;
      const nk = normKey(final);
      if (claimed[nk] && claimed[nk] !== action) {
        // 键位冲突：保留排在前面的动作；当前动作有自定义值时回退其默认键位
        if (conflicts.indexOf(action) < 0) conflicts.push(action);
        if (cv) final = dv;
      }
      bindings[action] = final;
      const fk = normKey(final);
      if (!claimed[fk]) claimed[fk] = action;
    }
    const customizedActions = [];
    for (let i = 0; i < actions.length; i++) {
      if (bindings[actions[i]] !== String(base[actions[i]] == null ? '' : base[actions[i]])) {
        customizedActions.push(actions[i]);
      }
    }
    return { bindings: bindings, conflicts: conflicts, customizedActions: customizedActions };
  }

  /**
   * mediaBindingHit(bound, key, code)（内部辅助）
   * 自定义键位命中判定：单字符绑定命中 e.key（大小写不敏感）或等价 KeyboardEvent.code
   * （字母 KeyX / 数字 DigitX / MEDIA_KEY_CHAR_CODE_MAP 标点族）；' ' 命中 Space；
   * 多字符标准 Key 名与 e.key / e.code 全等比对。
   * @returns {boolean}
   */
  function mediaBindingHit(bound, key, code) {
    try {
      if (typeof bound !== 'string' || !bound.length) return false;
      if (bound === ' ') return code === 'Space' || key === ' ' || key === 'Spacebar';
      if (bound.length === 1) {
        const ch = bound.toLowerCase();
        if (key && key.length === 1 && key.toLowerCase() === ch) return true;
        if (ch >= 'a' && ch <= 'z' && code === 'Key' + ch.toUpperCase()) return true;
        if (ch >= '0' && ch <= '9' && code === 'Digit' + ch) return true;
        const mapped = MEDIA_KEY_CHAR_CODE_MAP[bound];
        return !!(mapped && code === mapped);
      }
      return key === bound || code === bound;
    } catch (_) {
      return false;
    }
  }

  /**
   * exportMediaShortcutsProfile(customBindings)
   * 快捷键配置方案 JSON 导出纯函数（v1.7.2 Round 22 方案 §2.4 Track B 契约 3）：
   * - 调用 mergeCustomMediaShortcuts 归一化获得合法 10 键映射 bindings；
   * - 组装 { schema: 'jp-media-shortcuts-v1', version: '1.7.2', exportedAt, bindings }
   *   配置包并以 2 空格缩进 JSON 序列化为 json 字段（落盘即该字符串）。
   * @returns {{schema:string, version:string, exportedAt:number, bindings:Object,
   *            json:string}}
   */
  function exportMediaShortcutsProfile(customBindings) {
    const merged = mergeCustomMediaShortcuts(customBindings, DEFAULT_MEDIA_SHORTCUT_BINDINGS);
    const profile = {
      schema: MEDIA_SHORTCUT_PROFILE_SCHEMA,
      version: MEDIA_SHORTCUT_PROFILE_VERSION,
      exportedAt: Date.now(),
      bindings: merged.bindings,
    };
    return {
      schema: profile.schema,
      version: profile.version,
      exportedAt: profile.exportedAt,
      bindings: profile.bindings,
      json: JSON.stringify(profile, null, 2),
    };
  }

  /**
   * importMediaShortcutsProfile(jsonStringOrObj)
   * 快捷键配置方案 JSON 导入纯函数（v1.7.2 Round 22 方案 §2.4 Track B 契约 3）：
   * - 接受 JSON 字符串或已解析对象；校验 schema === 'jp-media-shortcuts-v1' 且存在
   *   对象类型 bindings；
   * - 非法（解析失败 / schema 不匹配 / bindings 缺失 / 载荷非对象）→ ok: false 并回退
   *   内置默认键位克隆（error 携带机器可读原因）；
   * - 合法 → mergeCustomMediaShortcuts 归一化（未知动作过滤 + 冲突裁决）并统计与默认
   *   键位不同的 customizedCount。
   * @returns {{ok:boolean, bindings:Object, customizedCount:number, error:string}}
   */
  function importMediaShortcutsProfile(jsonStringOrObj) {
    const fail = function (reason) {
      return {
        ok: false,
        bindings: Object.assign({}, DEFAULT_MEDIA_SHORTCUT_BINDINGS),
        customizedCount: 0,
        error: reason,
      };
    };
    try {
      let parsed = jsonStringOrObj;
      if (typeof parsed === 'string') {
        const trimmed = parsed.trim();
        if (!trimmed) return fail('EMPTY_PAYLOAD');
        try { parsed = JSON.parse(trimmed); } catch (_) { return fail('JSON_PARSE_FAILED'); }
      }
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fail('INVALID_PROFILE');
      if (parsed.schema !== MEDIA_SHORTCUT_PROFILE_SCHEMA) return fail('SCHEMA_MISMATCH');
      if (!parsed.bindings || typeof parsed.bindings !== 'object' || Array.isArray(parsed.bindings)) {
        return fail('BINDINGS_MISSING');
      }
      const merged = mergeCustomMediaShortcuts(parsed.bindings, DEFAULT_MEDIA_SHORTCUT_BINDINGS);
      return {
        ok: true,
        bindings: merged.bindings,
        customizedCount: merged.customizedActions.length,
        error: '',
      };
    } catch (_) {
      return fail('IMPORT_FAILED');
    }
  }

  /**
   * appendAbSavedSegment(existing = [], segment = {}, max = MAX_AB_SAVED_SEGMENTS)
   * A-B 复读选区收集册追加纯函数（v1.7.1 Track B）：标准化选区记录
   * （id/startSec/endSec/jpText/zhText/mediaTitle/createdAt），FIFO 截断至 max 条；
   * 返回新数组，不修改入参。无效区间（非有限数值或跨度 < 0.3s）原样返回克隆列表。
   * @returns {Array<{id:string, startSec:number, endSec:number, jpText:string,
   *                  zhText:string, mediaTitle:string, createdAt:number}>}
   */
  function appendAbSavedSegment(existing, segment, max) {
    const base = Array.isArray(existing) ? existing.slice() : [];
    const capN = Number(max);
    const cap = (isFinite(capN) && capN >= 1) ? Math.floor(capN) : MAX_AB_SAVED_SEGMENTS;
    const s = (segment && typeof segment === 'object') ? segment : {};
    const a = Number(s.startSec);
    const b = Number(s.endSec);
    if (!isFinite(a) || !isFinite(b) || (b - a) < WAVE_AB_MIN_SPAN) return base;
    const entry = {
      id: String(s.id != null && s.id !== '' ? s.id : 'ab-' + Date.now().toString(36) + '-' + (base.length + 1)),
      startSec: a,
      endSec: b,
      jpText: String(s.jpText == null ? '' : s.jpText),
      zhText: String(s.zhText == null ? '' : s.zhText),
      mediaTitle: String(s.mediaTitle == null ? '' : s.mediaTitle),
      createdAt: Number(s.createdAt) || Date.now(),
    };
    base.push(entry);
    return base.length > cap ? base.slice(base.length - cap) : base;
  }

  /**
   * clearElementChildren(el)（内部辅助）
   * 清空元素子节点（真实 DOM 与 Node 沙箱元素桩双兼容；textContent 归 ''）。
   */
  function clearElementChildren(el) {
    if (!el) return;
    try {
      const kids = (el.children && typeof el.children.length === 'number') ? el.children
        : (el.childNodes && typeof el.childNodes.length === 'number') ? el.childNodes : null;
      if (kids) {
        while (kids.length) el.removeChild(kids[kids.length - 1]);
      }
    } catch (_) {}
    try { el.textContent = ''; } catch (_) {}
  }

  /**
   * dispatchMediaPlayerShortcut(keyEventLike, playerState, customBindings)
   * 影音舱全键盘快捷键分发纯函数（v1.7.0 契约 4；v1.7.1 扩展自定义键位）：
   * - 焦点在输入框（INPUT/TEXTAREA/SELECT 或 isContentEditable === true）或
   *   Ctrl/Meta 修饰键按下时返回 { handled: false, action: 'none', payload: {} }；
   * - customBindings（可选）：用户自定义键位映射（mergeCustomMediaShortcuts().bindings
   *   形态，动作名 → 单字符按键或标准 Key 名）；未传或缺项时逐键回退内置
   *   DEFAULT_MEDIA_SHORTCUT_BINDINGS；命中判定按 DEFAULT 动作键序优先
   *   （togglePlay → … → seekForward，最后 toggleHelp），同一按键多动作时
   *   排在前面的动作胜出；
   * - toggleHelp（默认 '?'）在 Alt 门之前判定（Alt+? 亦命中）；默认 '?' 键位下
   *   Shift+Slash 兜底命中；
   * - Space → 'toggle_play'；setPointA/setPointB → 'mark_point_a'/'mark_point_b'；
   *   replayCue → 'replay_current_cue'；swapSubtitles → 'swap_dual_subtitles'；
   *   speedDown/speedUp → 'step_rate_down'/'step_rate_up'
   *   （payload.nextRate 步进 ±0.1 且夹逼 [0.5, 2.0]）；
   *   seekBack/seekForward → 'seek_relative'（payload.deltaSec ∓5）。
   * @returns {{handled:boolean, action:string, payload:object}}
   */
  function dispatchMediaPlayerShortcut(keyEventLike, playerState, customBindings) {
    const miss = { handled: false, action: 'none', payload: {} };
    try {
      const e = (keyEventLike && typeof keyEventLike === 'object') ? keyEventLike : {};
      const ps = (playerState && typeof playerState === 'object') ? playerState : {};
      const bindings = (customBindings && typeof customBindings === 'object' && !Array.isArray(customBindings))
        ? customBindings : DEFAULT_MEDIA_SHORTCUT_BINDINGS;
      const tag = String(e.targetTagName == null ? '' : e.targetTagName).toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.isContentEditable === true) return miss;
      if (e.ctrlKey || e.metaKey) return miss;
      const key = String(e.key == null ? '' : e.key);
      const code = String(e.code == null ? '' : e.code);
      const hit = function (action) {
        const bound = bindings[action];
        if (typeof bound === 'string' && bound.length) return mediaBindingHit(bound, key, code);
        return mediaBindingHit(DEFAULT_MEDIA_SHORTCUT_BINDINGS[action], key, code);
      };
      // 非 Alt 修饰时按 DEFAULT 动作键序优先匹配（冲突键位排前者胜出）
      if (!e.altKey) {
        if (hit('togglePlay')) return { handled: true, action: 'toggle_play', payload: {} };
        if (hit('setPointA')) return { handled: true, action: 'mark_point_a', payload: {} };
        if (hit('setPointB')) return { handled: true, action: 'mark_point_b', payload: {} };
        if (hit('replayCue')) return { handled: true, action: 'replay_current_cue', payload: {} };
        if (hit('swapSubtitles')) return { handled: true, action: 'swap_dual_subtitles', payload: {} };
        if (hit('speedDown') || hit('speedUp')) {
          const down = hit('speedDown');
          const rawCur = Number(ps.playbackRate);
          const cur = (isFinite(rawCur) && rawCur > 0)
            ? Math.max(MEDIA_RATE_MIN, Math.min(MEDIA_RATE_MAX, rawCur))
            : 1;
          const next = Math.max(MEDIA_RATE_MIN, Math.min(MEDIA_RATE_MAX, Math.round((cur + (down ? -MEDIA_RATE_STEP : MEDIA_RATE_STEP)) * 10) / 10));
          const payload = down
            ? { delta: -MEDIA_RATE_STEP, minRate: MEDIA_RATE_MIN, currentRate: cur, nextRate: next }
            : { delta: MEDIA_RATE_STEP, maxRate: MEDIA_RATE_MAX, currentRate: cur, nextRate: next };
          return { handled: true, action: down ? 'step_rate_down' : 'step_rate_up', payload: payload };
        }
        if (hit('seekBack')) return { handled: true, action: 'seek_relative', payload: { deltaSec: -5 } };
        if (hit('seekForward')) return { handled: true, action: 'seek_relative', payload: { deltaSec: 5 } };
      }
      // toggleHelp（默认 '?'）最后判定：Alt+? 亦命中；默认 '?' 键位下 Shift+Slash 兜底
      if (hit('toggleHelp') ||
          (bindings.toggleHelp === '?' && e.shiftKey && code === 'Slash')) {
        return { handled: true, action: 'toggle_shortcuts_modal', payload: {} };
      }
      return miss;
    } catch (_) {
      return miss;
    }
  }

  /**
   * parseAssTimestampSec(str)
   * ASS/SSA 时间戳解析辅助纯函数（内部）：'0:00:01.00'（h:mm:ss.厘秒）→ 秒。
   * @returns {number} 非法返回 NaN
   */
  function parseAssTimestampSec(str) {
    try {
      const m = /(\d{1,3}):(\d{1,2}):(\d{1,2}(?:[.,]\d{1,3})?)/.exec(String(str == null ? '' : str));
      if (!m) return NaN;
      const tail = String(m[3]);
      const dot = tail.indexOf('.');
      const whole = dot >= 0 ? tail.slice(0, dot) : tail;
      const frac = dot >= 0 ? tail.slice(dot + 1) : '0';
      return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(whole) + Number(frac) / Math.pow(10, frac.length);
    } catch (_) {
      return NaN;
    }
  }

  /**
   * parseTimelineStartSec(line)
   * SRT/VTT 时间行起点秒解析辅助纯函数（内部）：兼容 hh:mm:ss,mmm 与 mm:ss.mmm。
   * @returns {number} 非法返回 NaN
   */
  function parseTimelineStartSec(line) {
    try {
      const s = String(line == null ? '' : line);
      let m = /(\d{1,3}):(\d{2}):(\d{2})[,.](\d{1,3})/.exec(s);
      if (m) return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / Math.pow(10, m[4].length);
      m = /(\d{1,3}):(\d{2})[,.](\d{1,3})/.exec(s);
      if (m) return Number(m[1]) * 60 + Number(m[2]) + Number(m[3]) / Math.pow(10, m[3].length);
      return NaN;
    } catch (_) {
      return NaN;
    }
  }

  /**
   * extractAssCueTagMap(rawText)
   * ASS/SSA 定位标签预提取纯函数（v1.7.0 字幕装载管线）：在通用清洗剥除 {...} 之前，
   * 从原始字幕文本逐 cue 提取 \an/\pos 标签与（v1.7.1）卡拉OK音节数据——ASS 按
   * Dialogue 行（第 10 字段起为文本），SRT/VTT 按 '-->' 时间行 + 后续文本行扫描。
   * 返回按文档顺序的标签表，装载管线以 startSec（±50ms 容差）与解析后的 cue 对齐
   * 回填 assPreset/assAlignment/assPos/karaoke。
   * @returns {Array<{startSec:number, alignment:number, positionPreset:string,
   *                  customPos:{x:number, y:number}|null,
   *                  karaoke:{hasKaraoke:boolean, cleanText:string, totalDurationMs:number,
   *                           syllables:Array<object>}}>}
   */
  function extractAssCueTagMap(rawText) {
    const out = [];
    try {
      const lines = String(rawText == null ? '' : rawText).split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^Dialogue:/i.test(line)) {
          const fields = line.replace(/^Dialogue:\s*/i, '').split(',');
          if (fields.length < 10) continue;
          const startSec = parseAssTimestampSec(fields[1]);
          const text = fields.slice(9).join(',');
          const parsed = parseAssAlignmentTag(text);
          // v1.7.1：卡拉OK音节解析与 \an/\pos 同源预提取（装载管线按 startSec 对齐回填）
          const karaoke = parseAssKaraokeTags(text);
          out.push({ startSec: startSec, alignment: parsed.alignment, positionPreset: parsed.positionPreset, customPos: parsed.customPos, karaoke: karaoke });
          continue;
        }
        if (line.indexOf('-->') >= 0) {
          const startSec = parseTimelineStartSec(line);
          if (!isFinite(startSec)) continue;
          const textLines = [];
          for (let j = i + 1; j < lines.length; j++) {
            const l2 = lines[j];
            if (!l2.trim() || l2.indexOf('-->') >= 0 || /^Dialogue:/i.test(l2)) break;
            textLines.push(l2);
          }
          if (!textLines.length) continue;
          const joined = textLines.join('\n');
          const parsed = parseAssAlignmentTag(joined);
          const karaoke = parseAssKaraokeTags(joined);
          out.push({ startSec: startSec, alignment: parsed.alignment, positionPreset: parsed.positionPreset, customPos: parsed.customPos, karaoke: karaoke });
        }
      }
    } catch (_) {}
    return out;
  }

  /**
   * findAssTagForCue(tagList, startSec)
   * 标签表与解析 cue 对齐辅助纯函数（内部）：按 startSec ±50ms 容差命中；
   * 未命中返回 null（保持 enrich 默认形态）。
   * @returns {object|null}
   */
  function findAssTagForCue(tagList, startSec) {
    try {
      if (!Array.isArray(tagList) || !tagList.length) return null;
      const t = Number(startSec);
      if (!isFinite(t)) return null;
      for (let i = 0; i < tagList.length; i++) {
        const s = Number(tagList[i] && tagList[i].startSec);
        if (isFinite(s) && Math.abs(s - t) <= 0.05) return tagList[i];
      }
    } catch (_) {}
    return null;
  }

  /**
   * normalizeAssTextForParsing(rawText)
   * ASS/SSA 文本预归一化纯函数（v1.7.0 字幕装载管线）：把裸 .ass/.ssa 的
   * 'Dialogue: layer,start,end,style,name,marginL,marginR,marginV,effect,text' 行
   * 转换为通用解析器（parseSubtitleText → parseWebVttText）可识别的
   * 'hh:mm:ss,mmm --> hh:mm:ss,mmm' + 文本块（文本字段含逗号时回拼；\N/\h 等标签
   * 原样保留交由渲染管线清洗）。无 Dialogue 行（SRT/VTT/LRC）原样透传。
   * @returns {string}
   */
  function normalizeAssTextForParsing(rawText) {
    const raw = String(rawText == null ? '' : rawText);
    try {
      if (!/^Dialogue:/im.test(raw)) return raw;
      const lines = raw.split(/\r?\n/);
      const blocks = [];
      const fmtClock = function (sec) {
        const totalMs = Math.max(0, Math.round(Number(sec) * 1000));
        const h = Math.floor(totalMs / 3600000);
        const m2 = Math.floor((totalMs % 3600000) / 60000);
        const s2 = Math.floor((totalMs % 60000) / 1000);
        const ms = totalMs % 1000;
        return String(h).padStart(2, '0') + ':' + String(m2).padStart(2, '0') + ':' +
          String(s2).padStart(2, '0') + ',' + String(ms).padStart(3, '0');
      };
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (!/^Dialogue:/i.test(line)) continue;
        const fields = line.replace(/^Dialogue:\s*/i, '').split(',');
        if (fields.length < 10) continue;
        const startSec = parseAssTimestampSec(fields[1]);
        const endSec = parseAssTimestampSec(fields[2]);
        if (!isFinite(startSec) || !isFinite(endSec) || endSec <= startSec) continue;
        const text = fields.slice(9).join(',');
        if (!String(text).trim()) continue;
        blocks.push(fmtClock(startSec) + ' --> ' + fmtClock(endSec) + '\n' + String(text));
      }
      if (!blocks.length) return raw;
      return blocks.join('\n\n');
    } catch (_) {
      return raw;
    }
  }

  /**
   * enrichCueAssMeta(cue)
   * 字幕 cue ASS 富集辅助纯函数（内部）：对 cue.text 跑 parseAssAlignmentTag，
   * 写回 cleanText 并附加 assPreset / assAlignment / assPos 元数据（渲染层据此
   * 将 positionPreset 写入 #subtitle-overlay data-ass-pos 九宫格定位）。
   * 文本剥离后为空时回退原文本；非对象 cue 原样透传。
   * @returns {object}
   */
  function enrichCueAssMeta(cue) {
    try {
      if (!cue || typeof cue !== 'object') return cue;
      const rawText = String(cue.text != null ? cue.text : '');
      const parsed = parseAssAlignmentTag(rawText);
      return Object.assign({}, cue, {
        text: parsed.cleanText !== '' ? parsed.cleanText : rawText.trim(),
        assPreset: parsed.positionPreset,
        assAlignment: parsed.alignment,
        assPos: parsed.customPos,
      });
    } catch (_) {
      return cue;
    }
  }

  // 数值采样钳制 int16 并写入 WAV 数据区
  function writeWavSamples(dv, samples, offset) {
    for (let i = 0; i < samples.length; i++) {
      let s = Number(samples[i]) || 0;
      if (s > 1) s = 1;
      if (s < -1) s = -1;
      dv.setInt16(offset + i * 2, s < 0 ? s * 32768 : s * 32767, true);
    }
  }

  /**
   * encodeAbLoopWavBlob(samplesFloat32, sampleRate = 16000, startSec = 0, endSec = 0)
   * A-B 选区 WAV 编码纯函数：按 startSec/endSec 截取采样区间，写入标准 44 字节
   * RIFF/WAVE PCM 16-bit 单声道头部与采样数据。
   * samples 未传/为空/区间无效时，按区间时长（非法时 1.0s 保底）合成 440Hz 淡入淡出
   * 包络测试波形，保证永远产出合法可播的 .wav 字节。
   * @returns {{wavBytes:Uint8Array, durationMs:number, sampleCount:number, mimeType:'audio/wav'}}
   */
  function encodeAbLoopWavBlob(samplesFloat32, sampleRate, startSec, endSec) {
    const sr = (isFinite(Number(sampleRate)) && Number(sampleRate) > 0) ? Math.floor(Number(sampleRate)) : 16000;
    const s0 = Math.max(0, Number(startSec) || 0);
    const e0 = Number(endSec);
    let samples = null;
    if (samplesFloat32 && typeof samplesFloat32.length === 'number' && samplesFloat32.length > 0) {
      const a = Math.min(samplesFloat32.length, Math.floor(s0 * sr));
      const b = Math.min(samplesFloat32.length, Math.ceil((isFinite(e0) ? e0 : 0) * sr));
      if (b > a) {
        samples = new Float32Array(b - a);
        for (let i = a; i < b; i++) samples[i - a] = samplesFloat32[i];
      }
    }
    if (!samples || !samples.length) {
      // 空采样 / 区间无效保底：按区间时长合成 440Hz 包络测试波形
      const spanSec = (isFinite(e0) && e0 > s0) ? (e0 - s0) : 1.0;
      const n = Math.max(1, Math.round(spanSec * sr));
      samples = new Float32Array(n);
      const fade = Math.min(Math.floor(n / 2), Math.round(sr * 0.05)) || 1;
      for (let i = 0; i < n; i++) {
        const env = Math.min(1, Math.min(i / fade, (n - 1 - i) / fade));
        samples[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.6 * Math.max(0, env);
      }
    }
    const sampleCount = samples.length;
    const dataLen = sampleCount * 2;
    const wavBytes = new Uint8Array(44 + dataLen);
    const dv = new DataView(wavBytes.buffer);
    const tag = function (off, str) {
      for (let i = 0; i < str.length; i++) wavBytes[off + i] = str.charCodeAt(i);
    };
    tag(0, 'RIFF');
    dv.setUint32(4, 36 + dataLen, true);
    tag(8, 'WAVE');
    tag(12, 'fmt ');
    dv.setUint32(16, 16, true);        // fmt 块长度
    dv.setUint16(20, 1, true);         // PCM
    dv.setUint16(22, 1, true);         // 单声道
    dv.setUint32(24, sr, true);        // 采样率
    dv.setUint32(28, sr * 2, true);    // 字节率
    dv.setUint16(32, 2, true);         // 块对齐
    dv.setUint16(34, 16, true);        // 位深
    tag(36, 'data');
    dv.setUint32(40, dataLen, true);
    writeWavSamples(dv, samples, 44);
    return {
      wavBytes: wavBytes,
      durationMs: Math.round((sampleCount / sr) * 1000),
      sampleCount: sampleCount,
      mimeType: 'audio/wav',
    };
  }

  /**
   * synthesizeAbSegmentWavBuffer(options)
   * A-B 选区真实 WAV 二进制合成纯函数（v1.7.2 Round 22 方案 §2.4 Track B 契约 2）：
   * - options = { startTime, endTime, sampleRate = 16000, frequencyHz = 440, pcmSamples = null }；
   * - durationSec = endTime - startTime，非有限或 < 0.3s → ok:false 全零载荷；
   * - 合成时长封顶 30s（maxDurationSec = Math.min(durationSec, 30)），采样率钳制
   *   8000..48000（默认 AB_WAV_DEFAULT_SAMPLE_RATE 16000）；
   * - pcmSamples（Float32Array / number[]）逐样本 [-1, 1] 钳位转 16-bit 小端有符号整数
   *   （长度不足补零、超长截断）；未传时生成首尾 10ms 淡入淡出包络的正弦引导波形
   *   （纯离线可复现，同参同字节）；
   * - 封装标准 44 字节 RIFF/WAVE PCM 头（RIFF/WAVE/fmt /data，AudioFormat=1、
   *   NumChannels=1、BitsPerSample=16）+ PCM 数据体；文件名规范
   *   jp-ab-<Math.round(startTime*1000)>-<Math.round(endTime*1000)>.wav。
   * @returns {{ok:boolean, byteLength:number, sampleCount:number, durationMs:number,
   *            fileName:string, wavBytes:Uint8Array}}
   */
  function synthesizeAbSegmentWavBuffer(options) {
    const empty = { ok: false, byteLength: 0, sampleCount: 0, durationMs: 0, fileName: '', wavBytes: new Uint8Array(0) };
    try {
      const o = (options && typeof options === 'object') ? options : {};
      const st = Number(o.startTime);
      const en = Number(o.endTime);
      const durationSec = en - st;
      if (!Number.isFinite(durationSec) || durationSec < AB_WAV_MIN_DURATION_SEC) return empty;
      const maxDurationSec = Math.min(durationSec, AB_WAV_MAX_DURATION_SEC);
      let sr = Number(o.sampleRate);
      if (!Number.isFinite(sr)) sr = AB_WAV_DEFAULT_SAMPLE_RATE;
      sr = Math.max(8000, Math.min(48000, Math.floor(sr)));
      let freq = Number(o.frequencyHz);
      if (!Number.isFinite(freq) || freq <= 0) freq = 440;
      const sampleCount = Math.max(1, Math.round(maxDurationSec * sr));
      const samples = new Float32Array(sampleCount);
      const src = o.pcmSamples;
      if (src && typeof src !== 'string' && typeof src.length === 'number' && src.length > 0) {
        // 真实采样路径：[-1, 1] 钳位 → 16-bit 有符号整数（长度不足补零、超长截断）
        const n = Math.min(sampleCount, src.length);
        for (let i = 0; i < n; i++) {
          let v = Number(src[i]);
          if (!Number.isFinite(v)) v = 0;
          samples[i] = Math.max(-1, Math.min(1, v));
        }
      } else {
        // 引导波形保底：440Hz 正弦 + 首尾 10ms 淡入淡出包络（纯离线可复现）
        const fade = Math.min(Math.floor(sampleCount / 2), Math.round(sr * 0.01)) || 1;
        const w = (2 * Math.PI * freq) / sr;
        for (let i = 0; i < sampleCount; i++) {
          const env = Math.min(1, Math.min(i / fade, (sampleCount - 1 - i) / fade));
          samples[i] = Math.sin(w * i) * 0.6 * Math.max(0, env);
        }
      }
      const dataLen = sampleCount * 2;
      const wavBytes = new Uint8Array(44 + dataLen);
      const dv = new DataView(wavBytes.buffer);
      const tag = function (off, str) {
        for (let i = 0; i < str.length; i++) wavBytes[off + i] = str.charCodeAt(i);
      };
      tag(0, 'RIFF');
      dv.setUint32(4, 36 + dataLen, true);
      tag(8, 'WAVE');
      tag(12, 'fmt ');
      dv.setUint32(16, 16, true);        // fmt 块长度
      dv.setUint16(20, 1, true);         // AudioFormat = PCM
      dv.setUint16(22, 1, true);         // NumChannels = 单声道
      dv.setUint32(24, sr, true);        // SampleRate
      dv.setUint32(28, sr * 2, true);    // ByteRate
      dv.setUint16(32, 2, true);         // BlockAlign
      dv.setUint16(34, 16, true);        // BitsPerSample
      tag(36, 'data');
      dv.setUint32(40, dataLen, true);
      writeWavSamples(dv, samples, 44);
      return {
        ok: true,
        byteLength: 44 + dataLen,
        sampleCount: sampleCount,
        durationMs: Math.round((sampleCount / sr) * 1000),
        fileName: 'jp-ab-' + Math.round(st * 1000) + '-' + Math.round(en * 1000) + '.wav',
        wavBytes: wavBytes,
      };
    } catch (_) {
      return empty;
    }
  }

  // —— v1.7.3（Round 23 分工B）A-B 收集册全量多媒体 ZIP 打包（纯 JS PKZIP STORE + CRC32）——

  // CRC32 查表（标准 PKZIP 多项式 0xEDB88320，模块级构建一次）
  const CRC32_TABLE = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  /**
   * crc32OfBytes(bytes)
   * 标准 CRC-32（PKZIP 多项式 0xEDB88320）查表计算纯函数；空 / 非法输入返回 0。
   * @param {Uint8Array|Array<number>} bytes
   * @returns {number} 无符号 32 位 CRC 值
   */
  function crc32OfBytes(bytes) {
    try {
      if (!bytes || typeof bytes.length !== 'number' || bytes.length <= 0) return 0;
      let c = 0xFFFFFFFF;
      for (let i = 0; i < bytes.length; i++) {
        c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
      }
      return (c ^ 0xFFFFFFFF) >>> 0;
    } catch (_) {
      return 0;
    }
  }

  // UTF-8 编码辅助（TextEncoder 全环境可用；异常回退 Latin-1 逐字节）
  function utf8BytesOf(str) {
    try {
      if (typeof TextEncoder === 'function') return new TextEncoder().encode(String(str == null ? '' : str));
    } catch (_) {}
    const s = String(str == null ? '' : str);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xFF;
    return out;
  }

  /**
   * buildAbCollectionZipArchive(segments, options)
   * A-B 收集册全量多媒体 ZIP 打包纯函数（v1.7.3 Round 23 方案 §2.3 Track B 契约 4）：
   * - segments：数组，每项 { startMs, endMs, text, translation?, pcmSamples?, mediaTitle? }；
   * - options = { includeTsv?: boolean = true, sampleRate?: number = 16000,
   *               tsvFileName?: string = 'anki-ab-cards.tsv' }；
   * - 纯 JS 构造标准 PKZIP 归档（Local File Header + Central Directory + End of Central
   *   Directory + CRC32 查表），STORE 模式（method 0）零外部依赖，Node 与浏览器通用；
   * - 每条有效选区（startMs/endMs 均为有限数值且 endMs - startMs >= 300ms，与
   *   synthesizeAbSegmentWavBuffer 0.3s 下限口径一致）调用 synthesizeAbSegmentWavBuffer
   *   合成 44 字节 RIFF/WAVE PCM 16-bit 音频，写入 `jp-ab-<Math.round(startMs)>-<Math.round(endMs)>.wav`；
   * - includeTsv === true 时写入 tsvFileName（5 列 Anki 兼容 TSV 无表头：
   *   日语原句 \t 中文译文 \t mm:ss.S-mm:ss.S 起止时间戳 \t 媒体标题 \t [sound:jp-ab-...wav]，
   *   单元格内制表符/换行符统一清洗为空格）；
   * - 空 segments / 非数组 / 全部无效时返回 ok:false、entryCount 0、byteLength 0、
   *   zipBytes 空 Uint8Array。
   * @returns {{ok:boolean, fileName:string, entryCount:number, byteLength:number,
   *            zipBytes:Uint8Array}}
   */
  function buildAbCollectionZipArchive(segments, options) {
    const emptyResult = { ok: false, fileName: '', entryCount: 0, byteLength: 0, zipBytes: new Uint8Array(0) };
    try {
      if (!Array.isArray(segments) || !segments.length) return emptyResult;
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      const includeTsv = o.includeTsv !== false;
      let sr = Number(o.sampleRate);
      if (!Number.isFinite(sr)) sr = AB_WAV_DEFAULT_SAMPLE_RATE;
      const tsvName = (typeof o.tsvFileName === 'string' && o.tsvFileName.trim())
        ? o.tsvFileName.trim() : AB_ZIP_DEFAULT_TSV_FILE_NAME;
      const squash = function (v) {
        return String(v == null ? '' : v).replace(/[\t\r\n]+/g, ' ').trim();
      };

      // 1) 逐条合成 WAV（无效选区静默剔除，与 buildAbRepeatExportPayload 0.3s 过滤口径一致）
      const entries = [];
      const tsvRows = [];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (!seg || typeof seg !== 'object') continue;
        const startMs = Number(seg.startMs);
        const endMs = Number(seg.endMs);
        if (!Number.isFinite(startMs) || !Number.isFinite(endMs) ||
            endMs - startMs < AB_SNAP_MIN_SPAN_MS) continue;
        const synth = synthesizeAbSegmentWavBuffer({
          startTime: startMs / 1000,
          endTime: endMs / 1000,
          sampleRate: sr,
          pcmSamples: seg.pcmSamples || null,
        });
        if (!synth || !synth.ok || !synth.wavBytes || !synth.wavBytes.length) continue;
        const wavName = 'jp-ab-' + Math.round(startMs) + '-' + Math.round(endMs) + '.wav';
        entries.push({ name: wavName, data: synth.wavBytes });
        tsvRows.push(squash(seg.text) + '\t' + squash(seg.translation) + '\t' +
          formatAbExportStamp(startMs / 1000) + '-' + formatAbExportStamp(endMs / 1000) + '\t' +
          squash(seg.mediaTitle) + '\t[sound:' + wavName + ']');
      }
      if (!entries.length) return emptyResult;
      if (includeTsv) {
        entries.push({ name: tsvName, data: utf8BytesOf(tsvRows.join('\n')) });
      }

      // 2) PKZIP 布局计算（STORE 模式：compressed size === uncompressed size）
      const layout = [];
      let cdOffset = 0;
      let total = 22; // End of Central Directory 固定 22 字节
      for (let i = 0; i < entries.length; i++) {
        const nameBytes = utf8BytesOf(entries[i].name);
        const localSize = 30 + nameBytes.length + entries[i].data.length;
        const centralSize = 46 + nameBytes.length;
        layout.push({
          nameBytes: nameBytes,
          data: entries[i].data,
          crc: crc32OfBytes(entries[i].data),
          localOffset: cdOffset,
        });
        cdOffset += localSize;
        total += localSize + centralSize;
      }

      // 3) 顺序写出 Local File Header → 文件数据 → Central Directory → EOCD（全部小端）
      const zipBytes = new Uint8Array(total);
      const dv = new DataView(zipBytes.buffer);
      let off = 0;
      for (let i = 0; i < layout.length; i++) {
        const e = layout[i];
        dv.setUint32(off, 0x04034b50, true);          // Local File Header 签名 PK\x03\x04
        dv.setUint16(off + 4, 20, true);              // version needed to extract
        dv.setUint16(off + 6, 0, true);               // general purpose flags（文件名纯 ASCII）
        dv.setUint16(off + 8, 0, true);               // compression method = STORE
        dv.setUint16(off + 10, 0, true);              // mod time
        dv.setUint16(off + 12, 0, true);              // mod date
        dv.setUint32(off + 14, e.crc, true);          // CRC-32
        dv.setUint32(off + 18, e.data.length, true);  // compressed size
        dv.setUint32(off + 22, e.data.length, true);  // uncompressed size
        dv.setUint16(off + 26, e.nameBytes.length, true);
        dv.setUint16(off + 28, 0, true);              // extra field length
        for (let j = 0; j < e.nameBytes.length; j++) zipBytes[off + 30 + j] = e.nameBytes[j];
        off += 30 + e.nameBytes.length;
        for (let j = 0; j < e.data.length; j++) zipBytes[off + j] = e.data[j];
        off += e.data.length;
      }
      const centralStart = off;
      for (let i = 0; i < layout.length; i++) {
        const e = layout[i];
        dv.setUint32(off, 0x02014b50, true);          // Central Directory 签名 PK\x01\x02
        dv.setUint16(off + 4, 20, true);              // version made by
        dv.setUint16(off + 6, 20, true);              // version needed
        dv.setUint16(off + 8, 0, true);               // flags
        dv.setUint16(off + 10, 0, true);              // method = STORE
        dv.setUint16(off + 12, 0, true);              // time
        dv.setUint16(off + 14, 0, true);              // date
        dv.setUint32(off + 16, e.crc, true);
        dv.setUint32(off + 20, e.data.length, true);
        dv.setUint32(off + 24, e.data.length, true);
        dv.setUint16(off + 28, e.nameBytes.length, true);
        dv.setUint16(off + 30, 0, true);              // extra
        dv.setUint16(off + 32, 0, true);              // comment
        dv.setUint16(off + 34, 0, true);              // disk number start
        dv.setUint16(off + 36, 0, true);              // internal attrs
        dv.setUint32(off + 38, 0, true);              // external attrs
        dv.setUint32(off + 42, e.localOffset, true);  // local header 偏移
        for (let j = 0; j < e.nameBytes.length; j++) zipBytes[off + 46 + j] = e.nameBytes[j];
        off += 46 + e.nameBytes.length;
      }
      const centralSize = off - centralStart;
      dv.setUint32(off, 0x06054b50, true);            // EOCD 签名 PK\x05\x06
      dv.setUint16(off + 4, 0, true);                 // disk number
      dv.setUint16(off + 6, 0, true);                 // central dir 起始盘
      dv.setUint16(off + 8, layout.length, true);     // 本盘条目数
      dv.setUint16(off + 10, layout.length, true);    // 总条目数
      dv.setUint32(off + 12, centralSize, true);
      dv.setUint32(off + 16, centralStart, true);
      dv.setUint16(off + 20, 0, true);                // comment length
      return {
        ok: true,
        fileName: AB_ZIP_ARCHIVE_FILE_NAME,
        entryCount: layout.length,
        byteLength: zipBytes.length,
        zipBytes: zipBytes,
      };
    } catch (_) {
      return emptyResult;
    }
  }

  /**
   * snapAbSegmentToVoiceBounds(pcmSamples, sampleRate, startMs, endMs, options)
   * 波形振幅静音边界智能吸附纯函数（v1.7.3 Round 23 方案 §2.3 Track B 契约 2）：
   * - pcmSamples（Float32Array | Array<number>）：绝对时间轴自 0 起的 PCM 采样
   *   （样本 i → i / sampleRate * 1000 ms，覆盖选区前后窗口）；
   * - 按 windowMs 短时窗口逐帧 RMS 能量检测有效发声（RMS > threshold），在选区
   *   ± AB_SNAP_SEARCH_MARGIN_MS 邻域内定位首个 / 末个发声帧；
   * - snappedStartMs = max(0, 首发声帧起点 - paddingMs)、
   *   snappedEndMs = min(样本时长, 末发声帧终点 + paddingMs)（前后保留 paddingMs 安全余量）；
   * - 边界规则：样本为空 / 非有限参数 / endMs <= startMs / 邻域全静音时返回
   *   voiceDetected: false 并保持原 startMs/endMs 不变（delta = 0）；
   *   吸附后 snappedEndMs - snappedStartMs < 300（AB_SNAP_MIN_SPAN_MS）时安全回退原
   *   起止时间（delta = 0，voiceDetected 保持 true）。
   * @returns {{snappedStartMs:number, snappedEndMs:number, adjustedStartDeltaMs:number,
   *            adjustedEndDeltaMs:number, voiceDetected:boolean}}
   */
  function snapAbSegmentToVoiceBounds(pcmSamples, sampleRate, startMs, endMs, options) {
    const st = Number(startMs);
    const en = Number(endMs);
    const identity = {
      snappedStartMs: st,
      snappedEndMs: en,
      adjustedStartDeltaMs: 0,
      adjustedEndDeltaMs: 0,
      voiceDetected: false,
    };
    try {
      if (!Number.isFinite(st) || !Number.isFinite(en) || en <= st) return identity;
      const src = (pcmSamples && typeof pcmSamples.length === 'number' && pcmSamples.length > 0)
        ? pcmSamples : null;
      if (!src) return identity;
      let sr = Number(sampleRate);
      if (!Number.isFinite(sr) || sr <= 0) sr = AB_WAV_DEFAULT_SAMPLE_RATE;
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      let threshold = Number(o.threshold);
      if (!Number.isFinite(threshold) || threshold <= 0) threshold = AB_SNAP_DEFAULT_THRESHOLD;
      let paddingMs = Math.round(Number(o.paddingMs));
      if (!Number.isFinite(paddingMs) || paddingMs < 0) paddingMs = AB_SNAP_DEFAULT_PADDING_MS;
      let windowMs = Math.round(Number(o.windowMs));
      if (!Number.isFinite(windowMs) || windowMs <= 0) windowMs = AB_SNAP_DEFAULT_WINDOW_MS;

      const durationMs = (src.length / sr) * 1000;
      // 扫描邻域：选区 ± AB_SNAP_SEARCH_MARGIN_MS（钳制到样本覆盖范围）；
      // 帧边界对齐 t=0 的 windowMs 网格，保证同参同字节可复现
      const scanFromMs = Math.max(0, st - AB_SNAP_SEARCH_MARGIN_MS);
      const scanToMs = Math.min(durationMs, en + AB_SNAP_SEARCH_MARGIN_MS);
      if (!(scanToMs > scanFromMs)) return identity;
      const winSamples = Math.max(1, Math.round((windowMs / 1000) * sr));
      const fromIdx = Math.floor((scanFromMs / 1000) * sr);
      const toIdx = Math.min(src.length, Math.ceil((scanToMs / 1000) * sr));
      const firstFrameIdx = Math.floor(fromIdx / winSamples) * winSamples;
      let firstVoiceStartMs = -1;
      let lastVoiceEndMs = -1;
      for (let s = firstFrameIdx; s < toIdx; s += winSamples) {
        const eIdx = Math.min(toIdx, s + winSamples);
        if (eIdx <= s) continue;
        let sum = 0;
        let count = 0;
        for (let i = s; i < eIdx; i++) {
          const v = Number(src[i]);
          if (Number.isFinite(v)) { sum += v * v; count++; }
        }
        if (count > 0 && Math.sqrt(sum / count) > threshold) {
          if (firstVoiceStartMs < 0) firstVoiceStartMs = (s / sr) * 1000;
          lastVoiceEndMs = (eIdx / sr) * 1000;
        }
      }
      if (firstVoiceStartMs < 0 || lastVoiceEndMs <= firstVoiceStartMs) return identity;
      const snappedStartMs = Math.max(0, firstVoiceStartMs - paddingMs);
      const snappedEndMs = Math.min(durationMs, lastVoiceEndMs + paddingMs);
      if (snappedEndMs - snappedStartMs < AB_SNAP_MIN_SPAN_MS) {
        // 吸附后过短安全回退原起止时间（delta = 0）
        return {
          snappedStartMs: st,
          snappedEndMs: en,
          adjustedStartDeltaMs: 0,
          adjustedEndDeltaMs: 0,
          voiceDetected: true,
        };
      }
      return {
        snappedStartMs: snappedStartMs,
        snappedEndMs: snappedEndMs,
        adjustedStartDeltaMs: snappedStartMs - st,
        adjustedEndDeltaMs: snappedEndMs - en,
        voiceDetected: true,
      };
    } catch (_) {
      return identity;
    }
  }

  /**
   * applySubKaraokeTimingOffset(cues, offsetMs)
   * 副字幕卡拉OK独立时序偏移纯函数（v1.7.3 Round 23 方案 §2.3 Track B 契约 3）：
   * - offsetMs 钳制至 [SUB_KARAOKE_OFFSET_MIN_MS, SUB_KARAOKE_OFFSET_MAX_MS]（±5000），
   *   非有限值按 0 处理；正值延后、负值提前（与主字幕时间轴偏移符号约定一致）；
   * - 返回新数组（不修改原数组）：每条 cue 的 startMs/endMs 叠加 clampedOffsetMs 并
   *   下限钳制 >= 0；cue.karaoke.syllables 音节 startMs/endMs 同步叠加同值并钳制 >= 0
   *   （音节时序是卡拉OK渲染时钟的直接驱动源，cue 级与音节级必须同向平移才能生效）；
   * - 非数组入参返回 []，非对象元素原样保留，其余字段浅拷贝透传。
   * @returns {Array}
   */
  function applySubKaraokeTimingOffset(cues, offsetMs) {
    const list = Array.isArray(cues) ? cues : [];
    const n = Number(offsetMs);
    const off = Number.isFinite(n)
      ? Math.max(SUB_KARAOKE_OFFSET_MIN_MS, Math.min(SUB_KARAOKE_OFFSET_MAX_MS, n)) : 0;
    return list.map(function (cue) {
      if (!cue || typeof cue !== 'object') return cue;
      const out = Object.assign({}, cue);
      const st = Number(cue.startMs);
      const en = Number(cue.endMs);
      if (Number.isFinite(st)) out.startMs = Math.max(0, st + off);
      if (Number.isFinite(en)) out.endMs = Math.max(0, en + off);
      const kar = cue.karaoke;
      if (kar && typeof kar === 'object' && Array.isArray(kar.syllables)) {
        const karOut = Object.assign({}, kar);
        karOut.syllables = kar.syllables.map(function (syl) {
          if (!syl || typeof syl !== 'object') return syl;
          const sOut = Object.assign({}, syl);
          const ss = Number(syl.startMs);
          const se = Number(syl.endMs);
          if (Number.isFinite(ss)) sOut.startMs = Math.max(0, ss + off);
          if (Number.isFinite(se)) sOut.endMs = Math.max(0, se + off);
          return sOut;
        });
        out.karaoke = karOut;
      }
      return out;
    });
  }

  /**
   * formatKaraokeOffsetLabel(ms)
   * 副字幕卡拉OK偏移徽标文案纯函数：钳制后带符号毫秒（'+300ms' / '0ms' / '-200ms'）。
   * @returns {string}
   */
  function formatKaraokeOffsetLabel(ms) {
    const v = Math.round(Number(ms));
    if (!Number.isFinite(v)) return '0ms';
    const c = Math.max(SUB_KARAOKE_OFFSET_MIN_MS, Math.min(SUB_KARAOKE_OFFSET_MAX_MS, v));
    return (c > 0 ? '+' : '') + c + 'ms';
  }

  /**
   * computeWaveformPeaks(samples, bucketCount)
   * 波形峰值降采样纯函数（v1.7.4 Round 24 方案 §2.3 Track B 契约 1）：
   * - bucketCount 缺省/非有限 → 默认 WAVEFORM_PEAK_DEFAULT_BUCKETS（120）；Math.round 取整；
   *   round 后 <= 0 返回 []（空数组）；其余钳制至 [WAVEFORM_PEAK_MIN_BUCKETS(16),
   *   WAVEFORM_PEAK_MAX_BUCKETS(480)]（冻结契约 §2.3：bucketCount 钳制 [16, 480]；
   *   canvas.width=600 → 480 桶；bc=8 → 16 桶；bc=1000 → 480 桶）；
   * - samples 接受 Float32Array 或普通数值数组（有 length 属性且 length > 0 即可用，
   *   Number(src[i]) 逐个取值）；否则（null / undefined / 非数组 / length 0）返回
   *   长度为钳制后桶数的全 0 数组；
   * - 分桶确定性：第 i 桶覆盖样本下标 [floor(i*len/bc), floor((i+1)*len/bc))；
   *   桶内峰值 = max(|v|)，非有限值按 0；最终每桶值 Math.min(1, peak) 钳制到 [0,1]
   *   （归一化）；len < bc 时部分桶无样本 → 峰值 0。
   * 输入数组零突变；try/catch 兜底返回全 0 数组（同参同输入恒同输出）。
   * @returns {Array<number>}
   */
  function computeWaveformPeaks(samples, bucketCount) {
    const makeZeros = function (n) {
      const z = new Array(n);
      for (let i = 0; i < n; i++) z[i] = 0;
      return z;
    };
    // 桶数钳制（缺省/非有限 → 默认 120；round 后 <= 0 → 空数组契约；其余钳 [16, 480]）
    let bc = WAVEFORM_PEAK_DEFAULT_BUCKETS;
    try {
      const r = Math.round(Number(bucketCount));
      if (!Number.isFinite(r)) {
        bc = WAVEFORM_PEAK_DEFAULT_BUCKETS;
      } else if (r <= 0) {
        return []; // 空数组契约
      } else {
        bc = Math.max(WAVEFORM_PEAK_MIN_BUCKETS, Math.min(WAVEFORM_PEAK_MAX_BUCKETS, r));
      }
    } catch (_) {
      bc = WAVEFORM_PEAK_DEFAULT_BUCKETS;
    }
    try {
      const src = (samples && typeof samples.length === 'number' && samples.length > 0)
        ? samples : null;
      if (!src) return makeZeros(bc);
      const len = src.length;
      const out = new Array(bc);
      for (let i = 0; i < bc; i++) {
        const from = Math.floor((i * len) / bc);
        const to = Math.floor(((i + 1) * len) / bc);
        let peak = 0;
        for (let j = from; j < to; j++) {
          const v = Math.abs(Number(src[j]));
          if (Number.isFinite(v) && v > peak) peak = v;
        }
        out[i] = Math.min(1, peak); // 归一化钳制 [0, 1]
      }
      return out;
    } catch (_) {
      return makeZeros(bc);
    }
  }

  /**
   * computeWaveformSnapMarkers(startMs, endMs, snapResult, viewStartMs, viewEndMs)
   * A-B 波形吸附标线归一化纯函数（v1.7.4 Round 24 方案 §2.3 Track B 契约 2）：
   * - 返回冻结 5 键 { origStartRatio, origEndRatio, snapStartRatio, snapEndRatio, snapped }；
   * - ratio(ms) = 视窗有效（viewStart/viewEnd 皆有限且 viewEnd > viewStart）时
   *   clamp((ms - viewStart) / (viewEnd - viewStart), 0, 1)，否则 0；
   * - st = 有限 Number(startMs) 否则 0；en = 有限 Number(endMs) 否则 0；
   * - snapResult 兼容两种形态：snapResult.voiceDetected === true 或
   *   snapResult.snapped === true 均视为已吸附；snapResult 非对象/无效时 snapped=false；
   * - snapStartRatio 用有限 Number(snapResult.snappedStartMs)，无效时回退 st；
   *   snapEndRatio 同理回退 en（吸附值回退时 snapped=false）；
   * try/catch 兜底返回 { 0,0,0,0,false }。
   * @returns {{origStartRatio:number, origEndRatio:number, snapStartRatio:number,
   *            snapEndRatio:number, snapped:boolean}}
   */
  function computeWaveformSnapMarkers(startMs, endMs, snapResult, viewStartMs, viewEndMs) {
    const emptyResult = {
      origStartRatio: 0,
      origEndRatio: 0,
      snapStartRatio: 0,
      snapEndRatio: 0,
      snapped: false,
    };
    try {
      const vs = Number(viewStartMs);
      const ve = Number(viewEndMs);
      const viewValid = Number.isFinite(vs) && Number.isFinite(ve) && ve > vs;
      const ratio = function (ms) {
        if (!viewValid) return 0;
        return Math.max(0, Math.min(1, (ms - vs) / (ve - vs)));
      };
      const st0 = Number(startMs);
      const en0 = Number(endMs);
      const st = Number.isFinite(st0) ? st0 : 0;
      const en = Number.isFinite(en0) ? en0 : 0;
      const snap = (snapResult && typeof snapResult === 'object') ? snapResult : null;
      // 双形态兼容：voiceDetected === true 或 snapped === true 均视为已吸附
      const detected = !!(snap && (snap.voiceDetected === true || snap.snapped === true));
      let snappedStart = st;
      let snappedEnd = en;
      let startOk = false;
      let endOk = false;
      if (snap) {
        const s0 = Number(snap.snappedStartMs);
        const e0 = Number(snap.snappedEndMs);
        startOk = Number.isFinite(s0);
        endOk = Number.isFinite(e0);
        if (startOk) snappedStart = s0;
        if (endOk) snappedEnd = e0;
      }
      return {
        origStartRatio: ratio(st),
        origEndRatio: ratio(en),
        snapStartRatio: ratio(snappedStart),
        snapEndRatio: ratio(snappedEnd),
        snapped: !!(detected && startOk && endOk),
      };
    } catch (_) {
      return emptyResult;
    }
  }

  /**
   * computeKaraokeTimelineMarkers(cues, offsetMs, windowStartMs, windowEndMs)
   * 副字幕卡拉OK时间轴标记归一化纯函数（v1.7.4 Round 24 方案 §2.3 Track B 契约 3）：
   * - ws = Number(windowStartMs)、we = Number(windowEndMs)；任一非有限或 we <= ws → []；
   * - 复用既有 applySubKaraokeTimingOffset 得到偏移后 cues（内部已钳制 ±5000、
   *   非有限按 0、下限钳 0）；
   * - 遍历偏移后 cues（保留原始下标 i）：st = Number(cue.startMs)、en = Number(cue.endMs)，
   *   任一非有限跳过；仅保留与窗口有交集者（en > ws && st < we，严格不等）；
   *   startRatio = clamp((st - ws)/(we - ws), 0, 1)、endRatio 同理；endRatio > startRatio
   *   才收录；
   * - 每项形状冻结：{ index, startRatio, endRatio, text }。
   * cues 非数组 → []；输入零突变；try/catch → []。
   * @returns {Array<{index:number, startRatio:number, endRatio:number, text:string}>}
   */
  function computeKaraokeTimelineMarkers(cues, offsetMs, windowStartMs, windowEndMs) {
    try {
      const ws = Number(windowStartMs);
      const we = Number(windowEndMs);
      if (!Number.isFinite(ws) || !Number.isFinite(we) || we <= ws) return [];
      const shifted = applySubKaraokeTimingOffset(Array.isArray(cues) ? cues : [], offsetMs);
      const out = [];
      for (let i = 0; i < shifted.length; i++) {
        const cue = shifted[i];
        const st = Number(cue && cue.startMs);
        const en = Number(cue && cue.endMs);
        if (!Number.isFinite(st) || !Number.isFinite(en)) continue;
        if (!(en > ws && st < we)) continue; // 与窗口无交集（严格不等口径）
        const startRatio = Math.max(0, Math.min(1, (st - ws) / (we - ws)));
        const endRatio = Math.max(0, Math.min(1, (en - ws) / (we - ws)));
        if (!(endRatio > startRatio)) continue;
        out.push({
          index: i,
          startRatio: startRatio,
          endRatio: endRatio,
          text: String(cue && cue.text || ''),
        });
      }
      return out;
    } catch (_) {
      return [];
    }
  }

  // —— v1.7.5（Round 25 分工B）YIN 基频提取 / DTW 跟读评分 / 双轨波形重叠 / 确定性模拟跟读 ——

  /**
   * resolveShadowYinConfig(options, sampleRate)（内部辅助）
   * YIN 提取参数解析与窗口换算（extractPitchContourYin 与 RMS 包络共用同一网格口径，
   * 保证 computeShadowingPitchMatch 双路 DTW 帧网格严格对齐）。
   * @returns {{frameMs:number, hopMs:number, threshold:number, minHz:number, maxHz:number,
   *            silenceRms:number, maxJumpSemitones:number, frameLen:number, hopLen:number,
   *            halfLen:number, tauMin:number, tauMax:number, degenerate:boolean}}
   */
  function resolveShadowYinConfig(options, sampleRate) {
    const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
    const posNum = function (v, d) {
      const n = Number(v);
      return (Number.isFinite(n) && n > 0) ? n : d;
    };
    const frameMs = posNum(o.frameMs, SHADOW_YIN_DEFAULT_FRAME_MS);
    const hopMs = posNum(o.hopMs, SHADOW_YIN_DEFAULT_HOP_MS);
    let threshold = Number(o.threshold);
    if (!Number.isFinite(threshold) || threshold <= 0) threshold = SHADOW_YIN_DEFAULT_THRESHOLD;
    let minHz = posNum(o.minHz, SHADOW_YIN_DEFAULT_MIN_HZ);
    let maxHz = posNum(o.maxHz, SHADOW_YIN_DEFAULT_MAX_HZ);
    if (maxHz < minHz) { const tmp = minHz; minHz = maxHz; maxHz = tmp; }
    let silenceRms = Number(o.silenceRms);
    if (!Number.isFinite(silenceRms) || silenceRms < 0) silenceRms = SHADOW_YIN_DEFAULT_SILENCE_RMS;
    let maxJumpSemitones = Number(o.maxJumpSemitones);
    if (!Number.isFinite(maxJumpSemitones) || maxJumpSemitones <= 0) {
      maxJumpSemitones = SHADOW_YIN_DEFAULT_MAX_JUMP_SEMITONES;
    }
    const frameLen = Math.max(2, Math.round((frameMs / 1000) * sampleRate));
    const hopLen = Math.max(1, Math.round((hopMs / 1000) * sampleRate));
    const halfLen = Math.floor(frameLen / 2);
    const tauMin = Math.max(2, Math.floor(sampleRate / maxHz));
    const tauMax = Math.min(halfLen, Math.ceil(sampleRate / minHz));
    return {
      frameMs: frameMs, hopMs: hopMs, threshold: threshold, minHz: minHz, maxHz: maxHz,
      silenceRms: silenceRms, maxJumpSemitones: maxJumpSemitones,
      frameLen: frameLen, hopLen: hopLen, halfLen: halfLen,
      tauMin: tauMin, tauMax: tauMax,
      degenerate: !(tauMax > tauMin && halfLen >= tauMin),
    };
  }

  // 半音换算（MIDI 口径：440Hz → 69）
  function shadowHzToSemitone(hz) {
    return 69 + 12 * Math.log2(hz / 440);
  }

  /**
   * extractPitchContourYin(samples, sampleRate, options)
   * YIN 基频提取纯函数（v1.7.5 Round 25 方案 §4.2 Track B 契约 1）：
   * - 滑窗（frameMs 缺省 40ms / hopMs 缺省 10ms）逐帧差分函数 d(τ) 与累计均值归一化
   *   CMND d'(τ)，绝对阈值（缺省 0.15）命中首个谷点后沿局部最小下降，Hz = sampleRate / τ；
   * - 逐帧过滤：帧 RMS < silenceRms（缺省 0.01）→ 静音帧不发声；τ 周期必须落在
   *   [sampleRate/maxHz, sampleRate/minHz]（缺省 70~800Hz）内；CMND 全程不低于阈值
   *   （纯噪声帧）同样不发声；与上一发声帧基频跳变 > maxJumpSemitones（缺省 36）的
   *   噪点帧不发声（且不更新跳变基准）；
   * - 返回冻结 10 键 { sampleRate, frameMs, hopMs, frameCount, voicedCount, pitches,
   *   semitones, voiced, meanHz, medianHz }：pitches/semitones 与 voiced 等长（发声帧
   *   Hz 与 MIDI 半音 69 + 12·log2(hz/440)，静音/噪点帧 null/false），meanHz/medianHz
   *   为发声帧 Hz 均值/中位数（两位小数，无发声帧 null）；
   * - samples 非法（null/空/length 0）或窗口配置退化（tauMax <= tauMin）→ 空轮廓
   *   （frameCount 0 / 三数组空 / meanHz·medianHz null）；输入数组零突变；
   *   try/catch 兜底空轮廓，同参同输入恒同输出（同参同字节确定性）。
   * @returns {{sampleRate:number, frameMs:number, hopMs:number, frameCount:number,
   *            voicedCount:number, pitches:Array<number|null>, semitones:Array<number|null>,
   *            voiced:Array<boolean>, meanHz:number|null, medianHz:number|null}}
   */
  function extractPitchContourYin(samples, sampleRate, options) {
    const mkEmpty = function (sr, fm, hm) {
      return {
        sampleRate: sr, frameMs: fm, hopMs: hm,
        frameCount: 0, voicedCount: 0,
        pitches: [], semitones: [], voiced: [],
        meanHz: null, medianHz: null,
      };
    };
    try {
      const src = (samples && typeof samples.length === 'number' && samples.length > 0) ? samples : null;
      let sr = Number(sampleRate);
      if (!Number.isFinite(sr) || sr <= 0) sr = SHADOW_YIN_DEFAULT_SAMPLE_RATE;
      const cfg = resolveShadowYinConfig(options, sr);
      if (!src) return mkEmpty(sr, cfg.frameMs, cfg.hopMs);
      if (cfg.degenerate) return mkEmpty(sr, cfg.frameMs, cfg.hopMs);
      const pitches = [];
      const semitones = [];
      const voiced = [];
      const voicedHz = [];
      let voicedCount = 0;
      let prevHz = null;
      const len = src.length;
      for (let start = 0; start + cfg.frameLen <= len; start += cfg.hopLen) {
        // 帧短时能量 RMS（静音门限前置过滤）
        let sum = 0;
        for (let j = start; j < start + cfg.frameLen; j++) {
          const v = Number(src[j]);
          if (Number.isFinite(v)) sum += v * v;
        }
        const rms = Math.sqrt(sum / cfg.frameLen);
        if (!(rms >= cfg.silenceRms)) {
          pitches.push(null); semitones.push(null); voiced.push(false);
          continue;
        }
        // 差分函数 d(τ) 与累计均值归一化 CMND d'(τ)（τ ∈ [1, tauMax]）
        const cmnd = new Array(cfg.tauMax + 1);
        cmnd[0] = 1;
        let dSum = 0;
        for (let tau = 1; tau <= cfg.tauMax; tau++) {
          let s2 = 0;
          const jEnd = start + cfg.halfLen;
          for (let j = start; j < jEnd; j++) {
            const a = Number(src[j]);
            const b = Number(src[j + tau]);
            const diff = (Number.isFinite(a) ? a : 0) - (Number.isFinite(b) ? b : 0);
            s2 += diff * diff;
          }
          dSum += s2;
          cmnd[tau] = dSum > 0 ? (s2 * tau) / dSum : 1;
        }
        // 绝对阈值命中 + 局部谷下降（YIN 论文 §2（B）口径）
        let picked = -1;
        for (let tau = cfg.tauMin; tau <= cfg.tauMax; tau++) {
          if (cmnd[tau] < cfg.threshold) {
            picked = tau;
            while (picked + 1 <= cfg.tauMax && cmnd[picked + 1] < cmnd[picked]) picked++;
            break;
          }
        }
        // 周期范围门 + 基频跳变噪点过滤（跳变帧不发声且不更新基准）
        let hz = picked > 0 ? sr / picked : null;
        if (hz != null) {
          const inRange = hz >= cfg.minHz && hz <= cfg.maxHz;
          const jumpOk = prevHz == null ||
            Math.abs(shadowHzToSemitone(hz) - shadowHzToSemitone(prevHz)) <= cfg.maxJumpSemitones;
          if (!inRange || !jumpOk) hz = null;
          else prevHz = hz;
        }
        if (hz != null) {
          pitches.push(hz);
          semitones.push(Math.round(shadowHzToSemitone(hz) * 1000) / 1000);
          voiced.push(true);
          voicedHz.push(hz);
          voicedCount++;
        } else {
          pitches.push(null); semitones.push(null); voiced.push(false);
        }
      }
      let meanHz = null;
      let medianHz = null;
      if (voicedCount > 0) {
        let acc = 0;
        for (let i = 0; i < voicedHz.length; i++) acc += voicedHz[i];
        meanHz = Math.round((acc / voicedCount) * 100) / 100;
        const sorted = voicedHz.slice().sort(function (a, b) { return a - b; });
        const mid = Math.floor(sorted.length / 2);
        medianHz = Math.round(((sorted.length % 2 === 1) ? sorted[mid]
          : (sorted[mid - 1] + sorted[mid]) / 2) * 100) / 100;
      }
      return {
        sampleRate: sr,
        frameMs: cfg.frameMs,
        hopMs: cfg.hopMs,
        frameCount: pitches.length,
        voicedCount: voicedCount,
        pitches: pitches,
        semitones: semitones,
        voiced: voiced,
        meanHz: meanHz,
        medianHz: medianHz,
      };
    } catch (_) {
      return mkEmpty(SHADOW_YIN_DEFAULT_SAMPLE_RATE, SHADOW_YIN_DEFAULT_FRAME_MS, SHADOW_YIN_DEFAULT_HOP_MS);
    }
  }

  /**
   * computeShadowingPitchMatch(refSamples, userSamples, options)
   * 跟读自动评分引擎纯函数（v1.7.5 Round 25 方案 §4.2 Track B 契约 1）：
   * - 对原声与跟读音频分别提取基频轮廓（extractPitchContourYin 同参配置）与逐帧 RMS
   *   包络能量（同一帧网格，各自按峰值归一化 [0,1]）；
   * - 音高序列（MIDI 半音，静音帧 null）执行 Sakoe-Chiba 带宽约束（dtwBandMs 缺省 300ms
   *   换算帧数）轻量 DTW：音高差半音 / SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES(12) 为步进
   *   代价（未发声对齐罚 1），规整均值偏差映射 pitchScore = round(100·(1 - dev/12))；
   * - 包络能量序列同带宽 DTW → rhythmScore = round(100·(1 - dist))；
   * - syllableHitRate = 路径上「原声发声帧被对齐到跟读发声帧」的唯一帧数 / 原声发声帧数
   *   （hitRate 为其别名，与 Track C { overallScore, pitchScore, rhythmScore, hitRate }
   *   契约同构）；durationRatio = 跟读时长 / 原声时长（三位小数）；
   * - overallScore = round(pitch·0.6 + rhythm·0.25 + hit·100·0.15) 钳制 [0,100] 整数；
   *   grade：>= 85 'S' / >= 70 'A' / >= 50 'B' / 其余 'C'（阈值与 Track C
   *   recommendFsrsRatingFromShadowScore 的 4/3/2/1 档位口径一致）；
   * - 任一侧发声帧 < 2 或入参非法 → 冻结全零形态（grade 'C'）；输入数组零突变；
   *   try/catch 兜底全零形态。
   * @returns {{overallScore:number, pitchScore:number, rhythmScore:number,
   *            syllableHitRate:number, hitRate:number, durationRatio:number, grade:string,
   *            refVoicedCount:number, userVoicedCount:number}}
   */
  function computeShadowingPitchMatch(refSamples, userSamples, options) {
    const mkZero = function () {
      return {
        overallScore: 0, pitchScore: 0, rhythmScore: 0,
        syllableHitRate: 0, hitRate: 0, durationRatio: 0, grade: 'C',
        refVoicedCount: 0, userVoicedCount: 0,
      };
    };
    try {
      const ref = (refSamples && typeof refSamples.length === 'number' && refSamples.length > 0) ? refSamples : null;
      const usr = (userSamples && typeof userSamples.length === 'number' && userSamples.length > 0) ? userSamples : null;
      if (!ref || !usr) return mkZero();
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      let sr = Number(o.sampleRate);
      if (!Number.isFinite(sr) || sr <= 0) sr = SHADOW_YIN_DEFAULT_SAMPLE_RATE;
      const yinOpts = (o.yin && typeof o.yin === 'object' && !Array.isArray(o.yin)) ? o.yin : {};
      let bandMs = Number(o.dtwBandMs);
      if (!Number.isFinite(bandMs) || bandMs <= 0) bandMs = SHADOW_MATCH_DTW_BAND_MS;
      const cfg = resolveShadowYinConfig(yinOpts, sr);
      const refC = extractPitchContourYin(ref, sr, yinOpts);
      const usrC = extractPitchContourYin(usr, sr, yinOpts);
      const refDur = ref.length / sr;
      const usrDur = usr.length / sr;
      const durationRatio = refDur > 0 ? Math.round((usrDur / refDur) * 1000) / 1000 : 0;
      if (refC.frameCount === 0 || usrC.frameCount === 0 ||
          refC.voicedCount < 2 || usrC.voicedCount < 2) {
        return mkZero();
      }
      const band = Math.max(1, Math.round(bandMs / cfg.hopMs)) + Math.abs(refC.frameCount - usrC.frameCount);

      // —— 音高 DTW（半音差代价；null 参与对齐罚 1，null-null 代价 0）——
      const pitchCost = function (a, b) {
        if (a == null && b == null) return 0;
        if (a == null || b == null) return 1;
        return Math.min(Math.abs(a - b), SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES) /
          SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES;
      };
      const pitchDtw = dtwCostPath(refC.semitones, usrC.semitones, band, pitchCost);

      // 路径统计：pitchDevMean（发声-发声对齐）与 syllableHitRate（唯一发声帧命中）
      let devSum = 0;
      let devCount = 0;
      const hitFlags = new Array(refC.frameCount);
      for (let i = 0; i < refC.frameCount; i++) hitFlags[i] = false;
      for (let p = 0; p < pitchDtw.path.length; p++) {
        const step = pitchDtw.path[p];
        const a = refC.semitones[step.i];
        const b = usrC.semitones[step.j];
        if (a != null && b != null) {
          devSum += Math.min(Math.abs(a - b), SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES);
          devCount++;
          hitFlags[step.i] = true;
        }
      }
      let hits = 0;
      for (let i = 0; i < refC.frameCount; i++) {
        if (hitFlags[i] && refC.semitones[i] != null) hits++;
      }
      const syllableHitRate = refC.voicedCount > 0
        ? Math.round((hits / refC.voicedCount) * 1000) / 1000 : 0;
      const pitchScore = devCount > 0
        ? Math.max(0, Math.min(100, Math.round(100 * (1 - (devSum / devCount) / SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES))))
        : 0;

      // —— 包络能量 DTW（逐帧 RMS 峰值归一化 [0,1]，|差| 代价）——
      const refEnv = rmsFrameSeries(ref, cfg);
      const usrEnv = rmsFrameSeries(usr, cfg);
      const envCost = function (a, b) { return Math.abs(a - b); };
      const envDtw = dtwCostPath(refEnv, usrEnv, band, envCost);
      const rhythmScore = Math.max(0, Math.min(100, Math.round(100 * (1 - envDtw.dist))));

      const overallRaw = pitchScore * SHADOW_MATCH_PITCH_WEIGHT +
        rhythmScore * SHADOW_MATCH_RHYTHM_WEIGHT +
        syllableHitRate * 100 * SHADOW_MATCH_HIT_WEIGHT;
      const overallScore = Math.max(0, Math.min(100, Math.round(overallRaw)));
      const grade = overallScore >= SHADOW_GRADE_S_MIN ? 'S'
        : overallScore >= SHADOW_GRADE_A_MIN ? 'A'
        : overallScore >= SHADOW_GRADE_B_MIN ? 'B' : 'C';
      return {
        overallScore: overallScore,
        pitchScore: pitchScore,
        rhythmScore: rhythmScore,
        syllableHitRate: syllableHitRate,
        hitRate: syllableHitRate,
        durationRatio: durationRatio,
        grade: grade,
        refVoicedCount: refC.voicedCount,
        userVoicedCount: usrC.voicedCount,
      };
    } catch (_) {
      return mkZero();
    }
  }

  /**
   * rmsFrameSeries(src, cfg)（内部辅助）
   * 逐帧 RMS 包络（与 YIN 提取同一帧网格），按峰值归一化 [0,1]（峰值 0 → 全 0 序列）。
   * @returns {Array<number>}
   */
  function rmsFrameSeries(src, cfg) {
    const out = [];
    try {
      const len = src.length;
      for (let start = 0; start + cfg.frameLen <= len; start += cfg.hopLen) {
        let sum = 0;
        for (let j = start; j < start + cfg.frameLen; j++) {
          const v = Number(src[j]);
          if (Number.isFinite(v)) sum += v * v;
        }
        out.push(Math.sqrt(sum / cfg.frameLen));
      }
      let peak = 0;
      for (let i = 0; i < out.length; i++) if (out[i] > peak) peak = out[i];
      if (peak > 0) {
        for (let i = 0; i < out.length; i++) out[i] = out[i] / peak;
      }
    } catch (_) {}
    return out;
  }

  /**
   * dtwCostPath(A, B, band, costFn)（内部辅助）
   * 通用代价函数版 Sakoe-Chiba 带宽 DTW（computeShadowingPitchMatch 音高/包络双路共用）：
   * dist = 累积代价 / 路径步数；path 回溯 diag → up → left 取首个最小（确定性）。
   * @returns {{dist:number, path:Array<{i:number, j:number}>}}
   */
  function dtwCostPath(A, B, band, costFn) {
    try {
      const nA = A.length;
      const nB = B.length;
      const INF = Infinity;
      const rowsD = [];
      const rowsL = [];
      for (let i = 0; i < nA; i++) {
        const j0 = Math.max(0, i - band);
        const j1 = Math.min(nB - 1, i + band);
        rowsD.push({ j0: j0, j1: j1, arr: new Float64Array(Math.max(1, j1 - j0 + 1)) });
        rowsL.push({ j0: j0, j1: j1, arr: new Float64Array(Math.max(1, j1 - j0 + 1)) });
      }
      const getD = function (row, j) {
        if (!row || j < row.j0 || j > row.j1) return INF;
        return row.arr[j - row.j0];
      };
      const getL = function (row, j) {
        if (!row || j < row.j0 || j > row.j1) return INF;
        return row.arr[j - row.j0];
      };
      for (let i = 0; i < nA; i++) {
        const rowD = rowsD[i];
        const rowL = rowsL[i];
        for (let j = rowD.j0; j <= rowD.j1; j++) {
          const c = costFn(A[i], B[j]);
          const upD = getD(i > 0 ? rowsD[i - 1] : null, j);
          const leftD = getD(rowD, j - 1);
          const diagD = getD(i > 0 ? rowsD[i - 1] : null, j - 1);
          let best;
          let bestLen;
          if (i === 0 && j === 0) {
            best = c;
            bestLen = 1;
          } else {
            const m = Math.min(upD, leftD, diagD);
            if (m === INF) {
              if (i === 0) { best = leftD + c; bestLen = getL(rowL, j - 1) + 1; }
              else if (j === 0) { best = upD + c; bestLen = getL(rowsL[i - 1], j) + 1; }
              else { best = c; bestLen = 1; } // 带宽内孤立可达点（理论不达，兜底不发散）
            } else {
              best = m + c;
              bestLen = (m === diagD ? getL(rowsL[i - 1], j - 1)
                : m === upD ? getL(rowsL[i - 1], j)
                : getL(rowL, j - 1)) + 1;
            }
          }
          rowD.arr[j - rowD.j0] = best;
          rowL.arr[j - rowL.j0] = bestLen;
        }
      }
      const total = getD(rowsD[nA - 1], nB - 1);
      const totalLen = getL(rowsL[nA - 1], nB - 1);
      if (!Number.isFinite(total) || !Number.isFinite(totalLen) || totalLen <= 0) {
        return { dist: 1, path: [{ i: 0, j: 0 }] };
      }
      const path = [];
      let i = nA - 1;
      let j = nB - 1;
      while (i >= 0 && j >= 0) {
        path.push({ i: i, j: j });
        if (i === 0 && j === 0) break;
        const diag = getD(i > 0 ? rowsD[i - 1] : null, j - 1);
        const up = getD(i > 0 ? rowsD[i - 1] : null, j);
        const left = getD(rowsD[i], j - 1);
        const m = Math.min(diag, up, left);
        if (m === INF) break;
        if (m === diag) { i--; j--; }
        else if (m === up) { i--; }
        else { j--; }
      }
      path.reverse();
      return { dist: total / totalLen, path: path };
    } catch (_) {
      return { dist: 1, path: [{ i: 0, j: 0 }] };
    }
  }

  /**
   * computeShadowingWaveOverlay(refPeaks, userPeaks)
   * 双轨波形重叠归一化差分纯函数（v1.7.5 Round 25 方案 §4.2 Track B 契约 1）：
   * - 桶数 bucketCount = clamp(max(refLen, userLen), 16, 480)（双输入皆非法 → 钳制下限
   *   16 桶全 0 形态，桶数口径与 computeWaveformPeaks 钳制区间一致）；长度不足/超出的一侧按
   *   out[i] = src[floor(i·srcLen/outLen)] 稀疏映射重采样（与 computeWaveformPeaks
   *   分桶公式同源，确定性）；
   * - refPeaks/userPeaks 逐值 clamp [0,1]（非有限按 0），diffPeaks = ref - user
   *   （带符号，三位小数，供 Canvas 半透明重叠差分渲染），diffAbsMax = max|diff|；
   * - 返回冻结 5 键 { bucketCount, refPeaks, userPeaks, diffPeaks, diffAbsMax }；
   *   输入数组零突变；try/catch 兜底 120 全 0 形态。
   * @returns {{bucketCount:number, refPeaks:number[], userPeaks:number[],
   *            diffPeaks:number[], diffAbsMax:number}}
   */
  function computeShadowingWaveOverlay(refPeaks, userPeaks) {
    const mkZeros = function (n) {
      const z = new Array(n);
      for (let i = 0; i < n; i++) z[i] = 0;
      return z;
    };
    try {
      const ref = (refPeaks && typeof refPeaks.length === 'number' && refPeaks.length > 0) ? refPeaks : null;
      const usr = (userPeaks && typeof userPeaks.length === 'number' && userPeaks.length > 0) ? userPeaks : null;
      let bc = Math.max(ref ? ref.length : 0, usr ? usr.length : 0);
      bc = Math.max(WAVEFORM_PEAK_MIN_BUCKETS, Math.min(WAVEFORM_PEAK_MAX_BUCKETS, Math.round(bc)));
      if (bc <= 0) bc = WAVEFORM_PEAK_DEFAULT_BUCKETS;
      const resample = function (src) {
        const out = new Array(bc);
        if (!src) {
          for (let i = 0; i < bc; i++) out[i] = 0;
          return out;
        }
        const n = src.length;
        for (let i = 0; i < bc; i++) {
          let v = Number(src[Math.min(n - 1, Math.floor((i * n) / bc))]);
          if (!Number.isFinite(v)) v = 0;
          out[i] = Math.max(0, Math.min(1, v));
        }
        return out;
      };
      const r = resample(ref);
      const u = resample(usr);
      const diff = new Array(bc);
      let diffAbsMax = 0;
      for (let i = 0; i < bc; i++) {
        const d = Math.round((r[i] - u[i]) * 1000) / 1000;
        diff[i] = d;
        const ad = Math.abs(d);
        if (ad > diffAbsMax) diffAbsMax = ad;
      }
      return {
        bucketCount: bc,
        refPeaks: r,
        userPeaks: u,
        diffPeaks: diff,
        diffAbsMax: diffAbsMax,
      };
    } catch (_) {
      return {
        bucketCount: WAVEFORM_PEAK_MIN_BUCKETS,
        refPeaks: mkZeros(WAVEFORM_PEAK_MIN_BUCKETS),
        userPeaks: mkZeros(WAVEFORM_PEAK_MIN_BUCKETS),
        diffPeaks: mkZeros(WAVEFORM_PEAK_MIN_BUCKETS),
        diffAbsMax: 0,
      };
    }
  }

  /**
   * synthesizeShadowingSimSamples(refSamples, options)
   * 确定性模拟跟读信号合成纯函数（v1.7.5 Round 25 方案 §4.2 Track B 契约 2 离线降级）：
   * - 输出 = 延迟静音前缀（delayMs 缺省 120）+ 时长拉伸（timeScale 缺省 1.08 线性插值
   *   重采样）× 增益（gain 缺省 0.9）+ 定种 LCG 伪随机噪声（noise 缺省 0.015，种子
   *   seed 缺省 20261116，乘接 1103515245+12345 mod 2^31），逐样本钳制 [-1,1]；
   * - 输出长度 = round(delayMs/1000·sr) + round(refLen·timeScale)；sr 缺省/非法 16000；
   * - refSamples 非法（null/空）→ 空 Float32Array(0)；同参同字节确定性；输入零突变。
   * @returns {Float32Array}
   */
  function synthesizeShadowingSimSamples(refSamples, options) {
    try {
      const src = (refSamples && typeof refSamples.length === 'number' && refSamples.length > 0) ? refSamples : null;
      if (!src) return new Float32Array(0);
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      let sr = Number(o.sampleRate);
      if (!Number.isFinite(sr) || sr <= 0) sr = SHADOW_YIN_DEFAULT_SAMPLE_RATE;
      let timeScale = Number(o.timeScale);
      if (!Number.isFinite(timeScale) || timeScale <= 0) timeScale = SHADOW_SIM_DEFAULT_TIME_SCALE;
      let gain = Number(o.gain);
      if (!Number.isFinite(gain) || gain < 0) gain = SHADOW_SIM_DEFAULT_GAIN;
      let noiseAmp = Number(o.noise);
      if (!Number.isFinite(noiseAmp) || noiseAmp < 0) noiseAmp = SHADOW_SIM_DEFAULT_NOISE;
      let delayMs = Number(o.delayMs);
      if (!Number.isFinite(delayMs) || delayMs < 0) delayMs = SHADOW_SIM_DEFAULT_DELAY_MS;
      let seed = Number(o.seed);
      if (!Number.isFinite(seed) || seed <= 0) seed = SHADOW_SIM_DEFAULT_SEED;
      const delayLen = Math.round((delayMs / 1000) * sr);
      const voiceLen = Math.round(src.length * timeScale);
      const outLen = Math.max(0, delayLen) + Math.max(0, voiceLen);
      const out = new Float32Array(outLen);
      let s = Math.floor(seed) % 2147483647;
      if (s <= 0) s = 1;
      const lcg = function () {
        s = (s * 1103515245 + 12345) % 2147483648;
        return s / 2147483648;
      };
      for (let k = 0; k < voiceLen; k++) {
        const pos = k / timeScale;
        const i0 = Math.floor(pos);
        const i1 = Math.min(src.length - 1, i0 + 1);
        const frac = pos - i0;
        const v = (Number(src[i0]) || 0) * (1 - frac) + (Number(src[i1]) || 0) * frac;
        const noise = (lcg() * 2 - 1) * noiseAmp;
        let val = v * gain + noise;
        if (val > 1) val = 1;
        if (val < -1) val = -1;
        out[delayLen + k] = val;
      }
      return out;
    } catch (_) {
      return new Float32Array(0);
    }
  }

  // —— v1.7.6（Round 26 分工B）OBS-25-1 底噪校准 / 媒体增量同步载荷 / 三舱同步胶囊 ——

  /**
   * rmsOfWindow(samples, start, len)（内部辅助）
   * 窗口 RMS（非有限样本按 0 计，分母恒 len；len<=0 返回 0）。
   */
  function rmsOfWindowV26(samples, start, len) {
    if (!len || len <= 0) return 0;
    let sum = 0;
    for (let j = start; j < start + len; j++) {
      const v = Number(samples[j]);
      if (Number.isFinite(v)) sum += v * v;
    }
    return Math.sqrt(sum / len);
  }

  /**
   * calibrateShadowNoiseFloor(ambientSamples, options)
   * OBS-25-1 环境底噪自适应校准纯函数（v1.7.6 Round 26 方案 §3.2 Track B 契约 3）：
   * - 取样本末尾最近 windowMs（缺省 200ms）窗口计算 RMS 底噪基线（环境底噪按
   *   「校准当时」口径取尾窗，前缀预热噪声不参与）；推荐 silenceRms =
   *   clamp(noiseFloorRms × headroom（缺省 1.6），[minRms（缺省 0.004）, maxRms（缺省 0.06）]）；
   * - 输出冻结 8 键 { ok, noiseFloorRms, recommendedSilenceRms, clamped, sampleCount,
   *   windowMs, sampleRate, source }（ok=false 兜底形态：noiseFloorRms null /
   *   recommendedSilenceRms = SHADOW_YIN_DEFAULT_SILENCE_RMS / source 'fallback'）；
   * - ambientSamples 非法（null/空/length 0）或 options 全非法 → 兜底形态，绝不抛异常；
   *   输入数组零突变；同参同输入恒同输出（同参同字节确定性），直接喂入
   *   extractPitchContourYin 的 silenceRms 门限提升真实人声识别鲁棒性。
   * @returns {{ok:boolean, noiseFloorRms:number|null, recommendedSilenceRms:number,
   *            clamped:boolean, sampleCount:number, windowMs:number, sampleRate:number,
   *            source:string}}
   */
  function calibrateShadowNoiseFloor(ambientSamples, options) {
    const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
    let sr = Number(o.sampleRate);
    if (!Number.isFinite(sr) || sr <= 0) sr = SHADOW_CALIB_DEFAULT_SAMPLE_RATE;
    let windowMs = Number(o.windowMs);
    if (!Number.isFinite(windowMs) || windowMs <= 0) windowMs = SHADOW_CALIB_WINDOW_MS;
    let headroom = Number(o.headroom);
    if (!Number.isFinite(headroom) || headroom <= 0) headroom = SHADOW_CALIB_HEADROOM_FACTOR;
    let minRms = Number(o.minSilenceRms);
    if (!Number.isFinite(minRms) || minRms < 0) minRms = SHADOW_CALIB_SILENCE_RMS_MIN;
    let maxRms = Number(o.maxSilenceRms);
    if (!Number.isFinite(maxRms) || maxRms <= 0) maxRms = SHADOW_CALIB_SILENCE_RMS_MAX;
    if (minRms > maxRms) { const t = minRms; minRms = maxRms; maxRms = t; }
    let fallbackRms = Number(o.fallbackSilenceRms);
    if (!Number.isFinite(fallbackRms) || fallbackRms < 0) fallbackRms = SHADOW_YIN_DEFAULT_SILENCE_RMS;
    const mkFallback = function () {
      return {
        ok: false, noiseFloorRms: null, recommendedSilenceRms: fallbackRms,
        clamped: false, sampleCount: 0, windowMs: windowMs, sampleRate: sr,
        source: 'fallback',
      };
    };
    try {
      const src = (ambientSamples && typeof ambientSamples.length === 'number' && ambientSamples.length > 0)
        ? ambientSamples : null;
      if (!src) return mkFallback();
      const windowLen = Math.max(1, Math.round((windowMs / 1000) * sr));
      const start = Math.max(0, src.length - windowLen);
      const used = Math.min(windowLen, src.length - start);
      const noiseFloor = Math.round(rmsOfWindowV26(src, start, used) * 100000) / 100000;
      const raw = noiseFloor * headroom;
      let recommended = Math.max(minRms, Math.min(maxRms, raw));
      const clamped = recommended !== raw;
      recommended = Math.round(recommended * 100000) / 100000;
      return {
        ok: true,
        noiseFloorRms: noiseFloor,
        recommendedSilenceRms: recommended,
        clamped: clamped,
        sampleCount: used,
        windowMs: windowMs,
        sampleRate: sr,
        source: 'ambient',
      };
    } catch (_) {
      return mkFallback();
    }
  }

  /**
   * synthesizeShadowAmbientSamples(options)
   * 确定性环境底噪降级样本纯函数（v1.7.6 Round 26 方案 §3.2 Track B 契约 3 无头可测）：
   * - 定种 LCG（乘接 1103515245+12345 mod 2^31）低幅均匀噪声，逐样本 (lcg()*2-1)*noiseAmp
   *   钳制 [-1,1]；输出长度 = round(windowMs/1000·sampleRate)（缺省 200ms @16kHz = 3200 样本）；
   * - options: { sampleRate（缺省 16000）, windowMs（缺省 200）, noiseAmp（缺省 0.008）,
   *   seed（缺省 20261116）}；同参同字节确定性；不依赖物理麦克风（OBS-25-1 无头测试口径）。
   * @returns {Float32Array}
   */
  function synthesizeShadowAmbientSamples(options) {
    try {
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      let sr = Number(o.sampleRate);
      if (!Number.isFinite(sr) || sr <= 0) sr = SHADOW_CALIB_DEFAULT_SAMPLE_RATE;
      let windowMs = Number(o.windowMs);
      if (!Number.isFinite(windowMs) || windowMs <= 0) windowMs = SHADOW_CALIB_WINDOW_MS;
      let noiseAmp = Number(o.noiseAmp);
      if (!Number.isFinite(noiseAmp) || noiseAmp < 0) noiseAmp = SHADOW_CALIB_SIM_NOISE_AMP;
      let seed = Number(o.seed);
      if (!Number.isFinite(seed) || seed <= 0) seed = SHADOW_CALIB_SIM_SEED;
      const len = Math.max(0, Math.round((windowMs / 1000) * sr));
      const out = new Float32Array(len);
      let s = Math.floor(seed) % 2147483647;
      if (s <= 0) s = 1;
      for (let i = 0; i < len; i++) {
        s = (s * 1103515245 + 12345) % 2147483648;
        let v = ((s / 2147483648) * 2 - 1) * noiseAmp;
        if (v > 1) v = 1;
        if (v < -1) v = -1;
        out[i] = v;
      }
      return out;
    } catch (_) {
      return new Float32Array(0);
    }
  }

  /**
   * moraMedianHzV27(values)（内部辅助）
   * 中位数（偶数长度取中间两值均值；结果两位小数；空数组 → null）。
   */
  function moraMedianHzV27(values) {
    const nums = [];
    for (let i = 0; i < values.length; i++) {
      const v = Number(values[i]);
      if (Number.isFinite(v) && v > 0) nums.push(v);
    }
    if (!nums.length) return null;
    nums.sort(function (a, b) { return a - b; });
    const mid = Math.floor(nums.length / 2);
    const m = (nums.length % 2 === 1) ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
    return Math.round(m * 100) / 100;
  }

  /**
   * splitMoraBeatsV27(tokensOrText)（内部辅助）
   * 日文假名/文本 → 莫拉拍列表（Round 27 方案 §5 风险 5 切分规则）：
   * - 拗音小书（ゃゅょぁぃぅぇぉ 及片假名变体）归并前拍（「きょ」1 拍）；促音 っ/ッ 标记
   *   静音拍（voiced=false，不参与基频统计但计入拍序）；长音 ー 与拨音 ん 独立计拍；
   * - 空白与常见标点（、。！？「」…・）剔除不入拍；其余字符（含汉字）每字符 1 有声拍；
   * - 输入 null/空 → 空数组；输出零突变、同参同字节确定性。
   * @returns {Array<{token:string, voiced:boolean, index:number}>}
   */
  function splitMoraBeatsV27(tokensOrText) {
    const beats = [];
    try {
      let chars;
      if (typeof tokensOrText === 'string') {
        chars = tokensOrText.split('');
      } else if (Array.isArray(tokensOrText)) {
        chars = tokensOrText.map(function (t) { return String(t == null ? '' : t); });
      } else return beats;
      const SKIP_RE = /[\s、。！？!?「」『』…・＿＿,.\-—]/;
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        if (!ch || !ch.length) continue;
        if (SKIP_RE.test(ch)) continue;
        const isSilent = SHADOW_MORA_SOKON_SILENT_CHARS.indexOf(ch) >= 0;
        const isCombining = SHADOW_MORA_COMBINING_CHARS.indexOf(ch) >= 0;
        if (isCombining && beats.length) {
          const prev = beats[beats.length - 1];
          prev.token += ch;
          prev.voiced = prev.voiced && !isSilent;
          continue;
        }
        if (isCombining) continue; // 无前拍可归并 → 丢弃（确定性防御）
        beats.push({ token: ch, voiced: !isSilent, index: beats.length });
      }
    } catch (_) {
      return [];
    }
    for (let i = 0; i < beats.length; i++) beats[i].index = i;
    return beats;
  }

  /**
   * alignShadowMoraPitchContour(frameContourHz, moraTokens, totalDurationMs, options)
   * 莫拉级音调核对齐纯函数（v1.7.7 Round 27 方案 §2.3（2）Track B 契约 1）：
   * - 将帧级 YIN 基频序列映射到莫拉拍序列（splitMoraBeatsV27 切分：促音 っ 静音拍剔除、
   *   拗音归并、长音/拨音独立计拍）；帧 i 中心时刻 = i·hopMs + frameMs/2，拍 j 时段 =
   *   [j/moraCount·totalDurationMs, (j+1)/moraCount·totalDurationMs)（等拍分配近似）；
   * - 逐拍取落入时段的发声帧 Hz 中位数 → 全体有声拍中位数 → 每拍实测高低调
   *   actualHigh（拍中位半音 - 全体中位半音 ≥ SHADOW_MORA_HIGH_THRESHOLD_SEMITONES
   *   (1.2) → 1，否则 0；静音拍/无发声帧拍 → null）；
   * - 返回冻结 7 键 { ok, moraCount, voicedMoraCount, medianHz, semitoneSpan, moraFrames,
   *   alignmentConfidence }：medianHz 为全体有声拍中位数（两位小数，无 → null）；
   *   semitoneSpan = 有声拍中位半音极差（两位小数，有声拍 < 2 → null）；moraFrames 与拍
   *   等长，条目 { index, token, voiced, frameCount, medianHz, actualHigh }；
   *   alignmentConfidence = 落入有声拍的发声帧数 / 全体发声帧数（三位小数）；
   * - 输入非法（frameContourHz 非数组 / moraTokens 切分后 0 拍 / totalDurationMs 非法且
   *   帧序列空）→ ok=false 兜底形态（moraCount 0 / moraFrames [] / medianHz null /
   *   semitoneSpan null / alignmentConfidence 0）；输入数组零突变；同参同字节确定性。
   * @returns {{ok:boolean, moraCount:number, voicedMoraCount:number, medianHz:number|null,
   *            semitoneSpan:number|null, moraFrames:Array, alignmentConfidence:number}}
   */
  function alignShadowMoraPitchContour(frameContourHz, moraTokens, totalDurationMs, options) {
    const mkFail = function () {
      return { ok: false, moraCount: 0, voicedMoraCount: 0, medianHz: null,
        semitoneSpan: null, moraFrames: [], alignmentConfidence: 0 };
    };
    try {
      if (!Array.isArray(frameContourHz)) return mkFail();
      const beats = splitMoraBeatsV27(moraTokens);
      if (!beats.length) return mkFail();
      let durMs = Number(totalDurationMs);
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      let hopMs = Number(o.hopMs);
      if (!Number.isFinite(hopMs) || hopMs <= 0) hopMs = SHADOW_YIN_DEFAULT_HOP_MS;
      let frameMs = Number(o.frameMs);
      if (!Number.isFinite(frameMs) || frameMs <= 0) frameMs = SHADOW_YIN_DEFAULT_FRAME_MS;
      if (!Number.isFinite(durMs) || durMs <= 0) {
        durMs = frameContourHz.length * hopMs;
      }
      if (!(durMs > 0)) return mkFail();
      const moraCount = beats.length;
      // 帧 → 拍映射（等拍分配）：仅记录发声帧
      const beatVoicedHz = [];
      for (let j = 0; j < moraCount; j++) beatVoicedHz.push([]);
      let totalVoicedFrames = 0;
      for (let i = 0; i < frameContourHz.length; i++) {
        const hz = Number(frameContourHz[i]);
        if (!Number.isFinite(hz) || hz <= 0) continue;
        totalVoicedFrames++;
        const center = i * hopMs + frameMs / 2;
        let bj = Math.floor((center / durMs) * moraCount);
        if (bj < 0) bj = 0;
        if (bj > moraCount - 1) bj = moraCount - 1;
        beatVoicedHz[bj].push(hz);
      }
      const moraFrames = [];
      const voicedMoraSemitones = [];
      let voicedMoraCount = 0;
      for (let j = 0; j < moraCount; j++) {
        const beat = beats[j];
        const hzs = beatVoicedHz[j];
        const median = beat.voiced ? moraMedianHzV27(hzs) : null;
        const frameCount = beat.voiced ? hzs.length : 0;
        let actualHigh = null;
        if (beat.voiced && median != null) {
          voicedMoraCount++;
          voicedMoraSemitones.push(shadowHzToSemitone(median));
        }
        moraFrames.push({
          index: j, token: beat.token, voiced: beat.voiced === true,
          frameCount: frameCount, medianHz: median, actualHigh: actualHigh,
        });
      }
      // 全体有声拍中位数（Hz 域：拍中位 Hz 集合的中位数）
      const voicedMediansHz = [];
      for (let j = 0; j < moraFrames.length; j++) {
        if (moraFrames[j].medianHz != null) voicedMediansHz.push(moraFrames[j].medianHz);
      }
      const globalMedianHz = moraMedianHzV27(voicedMediansHz);
      const globalMedianSt = (globalMedianHz != null) ? shadowHzToSemitone(globalMedianHz) : null;
      let span = null;
      if (voicedMoraSemitones.length >= 2) {
        let mn = Infinity, mx = -Infinity;
        for (let i = 0; i < voicedMoraSemitones.length; i++) {
          if (voicedMoraSemitones[i] < mn) mn = voicedMoraSemitones[i];
          if (voicedMoraSemitones[i] > mx) mx = voicedMoraSemitones[i];
        }
        span = Math.round((mx - mn) * 100) / 100;
      }
      // 逐拍 actualHigh（相对全体拍中位数 ±1.2 半音阈值）
      for (let j = 0; j < moraFrames.length; j++) {
        const mf = moraFrames[j];
        if (!mf.voiced || mf.medianHz == null || globalMedianSt == null) continue;
        const diff = shadowHzToSemitone(mf.medianHz) - globalMedianSt;
        mf.actualHigh = (diff >= SHADOW_MORA_HIGH_THRESHOLD_SEMITONES) ? 1 : 0;
      }
      let confidence = 0;
      if (totalVoicedFrames > 0) {
        let mapped = 0;
        for (let j = 0; j < moraCount; j++) mapped += beatVoicedHz[j].length;
        confidence = Math.round((mapped / totalVoicedFrames) * 1000) / 1000;
      }
      return {
        ok: true, moraCount: moraCount, voicedMoraCount: voicedMoraCount,
        medianHz: globalMedianHz, semitoneSpan: span, moraFrames: moraFrames,
        alignmentConfidence: confidence,
      };
    } catch (_) {
      return mkFail();
    }
  }

  /**
   * deriveAccentKernelIndexV27(highSeq)（内部辅助）
   * 高低序列 → 音调核下がり目位置（首个 H→L 下落点前的高拍下标；无下落 → null）。
   */
  function deriveAccentKernelIndexV27(highSeq) {
    for (let i = 0; i < highSeq.length - 1; i++) {
      if (highSeq[i] === 1 && highSeq[i + 1] === 0) return i;
    }
    return null;
  }

  /**
   * evaluateMoraAccentKernel(moraAlignment, expectedPitchPattern, accentKernelIndex)
   * 莫拉音调核逐拍评测纯函数（v1.7.7 Round 27 方案 §2.3（2）Track B 契约 2）：
   * - expectedPitchPattern 支持 [0,1,1,0] 数组（0 低 1 高）、'LHH L' 字符串（H/L，空格
   *   标记下がり目位置）、或直接给 accentKernelIndex 下がり目下标（优先级最高）；
   * - expectedKernelIndex：显式入参 > 字符串空格标记 > 高低序列首个 H→L 下落点推导
   *   （无下落 → null，平板/尾高口径）；pitchTypeLabel：kernel 0 → 'atamadaka'，
   *   0<kernel<末拍 → 'nakadaka'，kernel=末拍 → 'odaka'，无核且 L 起步有高拍 → 'heiban'，
   *   其余 → 'unknown'；尾高特判：期望核位=末拍且实际词内无下落但末拍保持高 →
   *   kernelMatched=true（下がり目落在后续助词，词内无下落属正确实现）；
   * - actualKernelIndex：对齐结果实际高低序列同法推导；patternAccuracy = 可比拍
   *   （有声拍且 actualHigh 与期望均有值且拍序 < 期望序列长）命中占比（三位小数）；
   * - 返回冻结 9 键 { ok, patternAccuracy, kernelMatched, expectedKernelIndex,
   *   actualKernelIndex, pitchTypeLabel, moraDiagnostics, errorMoraIndices, coachingTip }；
   *   moraDiagnostics 条目 { index, token, voiced, expected, actual, match }；
   * - moraAlignment 非法/ok=false/无拍 → ok=false 兜底形态（accuracy 0 / 双核 null /
   *   'unknown' / 空诊断 / 空错误表 / 提示文案）；同参同字节确定性。
   * @returns {{ok:boolean, patternAccuracy:number, kernelMatched:boolean,
   *            expectedKernelIndex:number|null, actualKernelIndex:number|null,
   *            pitchTypeLabel:string, moraDiagnostics:Array, errorMoraIndices:number[],
   *            coachingTip:string}}
   */
  function evaluateMoraAccentKernel(moraAlignment, expectedPitchPattern, accentKernelIndex) {
    const mkFail = function (tip) {
      return { ok: false, patternAccuracy: 0, kernelMatched: false,
        expectedKernelIndex: null, actualKernelIndex: null, pitchTypeLabel: 'unknown',
        moraDiagnostics: [], errorMoraIndices: [], coachingTip: tip || '⚠️ 对齐结果无效：请先完成跟读音调核对齐' };
    };
    try {
      const al = (moraAlignment && typeof moraAlignment === 'object' && !Array.isArray(moraAlignment))
        ? moraAlignment : null;
      if (!al || al.ok !== true || !Array.isArray(al.moraFrames) || !al.moraFrames.length) {
        return mkFail();
      }
      // —— 期望调型解析 ——
      const highSeq = [];
      let spaceDownstep = null;
      if (typeof expectedPitchPattern === 'string') {
        const parts = expectedPitchPattern.split('');
        let idx = 0;
        for (let i = 0; i < parts.length; i++) {
          const c = parts[i];
          if (c === ' ') { if (idx > 0) spaceDownstep = idx - 1; continue; }
          if (c === 'H' || c === 'h' || c === '1') { highSeq.push(1); idx++; }
          else if (c === 'L' || c === 'l' || c === '0') { highSeq.push(0); idx++; }
        }
      } else if (Array.isArray(expectedPitchPattern)) {
        for (let i = 0; i < expectedPitchPattern.length; i++) {
          const v = expectedPitchPattern[i];
          if (v === 1 || v === 'H' || v === 'h') highSeq.push(1);
          else if (v === 0 || v === 'L' || v === 'l') highSeq.push(0);
        }
      }
      if (!highSeq.length) return mkFail('⚠️ 目标调型无效：请提供 [0,1,1,0] 数组、\'LHH L\' 字符串或 accentKernelIndex');
      let expectedKernelIndex = null;
      const kIdx = Number(accentKernelIndex);
      if (Number.isInteger(kIdx) && kIdx >= 0 && kIdx < highSeq.length) {
        expectedKernelIndex = kIdx;
      } else if (spaceDownstep != null) {
        expectedKernelIndex = spaceDownstep;
      } else {
        expectedKernelIndex = deriveAccentKernelIndexV27(highSeq);
      }
      let pitchTypeLabel = 'unknown';
      const lastIdx = highSeq.length - 1;
      if (expectedKernelIndex != null) {
        pitchTypeLabel = expectedKernelIndex === 0 ? 'atamadaka'
          : expectedKernelIndex === lastIdx ? 'odaka' : 'nakadaka';
      } else if (highSeq[0] === 0 && highSeq.indexOf(1) >= 0) {
        pitchTypeLabel = 'heiban';
      }
      // —— 实际高低序列与实际核位 ——
      const actualSeq = [];
      const beatTokens = [];
      for (let j = 0; j < al.moraFrames.length; j++) {
        const mf = al.moraFrames[j];
        beatTokens.push(String(mf.token == null ? '' : mf.token));
        actualSeq.push((mf.voiced && mf.actualHigh === 1) ? 1
          : (mf.voiced && mf.actualHigh === 0) ? 0 : null);
      }
      const comparableIdx = [];
      for (let j = 0; j < actualSeq.length; j++) {
        if (j < highSeq.length && actualSeq[j] != null) comparableIdx.push(j);
      }
      let matches = 0;
      const errorMoraIndices = [];
      const moraDiagnostics = [];
      for (let j = 0; j < actualSeq.length; j++) {
        const expected = (j < highSeq.length) ? highSeq[j] : null;
        const actual = actualSeq[j];
        const match = (expected != null && actual != null) ? (expected === actual) : null;
        if (match === true) matches++;
        if (match === false) errorMoraIndices.push(j);
        moraDiagnostics.push({
          index: j, token: beatTokens[j], voiced: actual != null,
          expected: expected, actual: actual, match: match,
        });
      }
      const patternAccuracy = comparableIdx.length
        ? Math.round((matches / comparableIdx.length) * 1000) / 1000 : 0;
      // 实际核位推导（null 拍视为中断屏障，不参与 H→L 判定；下标保持拍序口径）
      const actualKernelIndex = deriveAccentKernelIndexV27(actualSeq);
      // 尾高特判：期望核位=末拍（odaka，下がり目落在后续助词）且实际词内无下落但末拍
      // 保持高 → 视为命中（actualKernelIndex 保持 null 原始推导值）
      const lastComparable = comparableIdx.length ? comparableIdx[comparableIdx.length - 1] : -1;
      const odakaRealized = expectedKernelIndex != null && expectedKernelIndex === lastIdx &&
        actualKernelIndex == null && lastComparable >= 0 && actualSeq[lastComparable] === 1;
      const kernelMatched = (expectedKernelIndex === actualKernelIndex) || odakaRealized;
      // —— 确定性跟读建议 ——
      let coachingTip;
      if (!comparableIdx.length) {
        coachingTip = '⚠️ 有效对比拍不足：请在安静环境下重新录音或注入跟读样本';
      } else if (kernelMatched && patternAccuracy >= 0.85) {
        coachingTip = '✅ 音调核命中（' + pitchTypeLabel + '）：保持当前高低走势，注意拍间衔接';
      } else if (expectedKernelIndex != null && actualKernelIndex == null) {
        coachingTip = '⤵️ 目标调型存在下がり目（第 ' + (expectedKernelIndex + 1) +
          ' 拍后下落），实际读成无核走势——核位后要果断降调';
      } else if (expectedKernelIndex == null && actualKernelIndex != null) {
        coachingTip = '⤴️ 实际在第 ' + (actualKernelIndex + 1) +
          ' 拍后多出下落，目标为无核调型（' + pitchTypeLabel + '）——不要中途降调';
      } else {
        const firstErr = errorMoraIndices.length ? errorMoraIndices[0] : 0;
        const exp = moraDiagnostics[firstErr] ? moraDiagnostics[firstErr].expected : null;
        const act = moraDiagnostics[firstErr] ? moraDiagnostics[firstErr].actual : null;
        coachingTip = '🎯 第 ' + (firstErr + 1) + ' 拍「' + (beatTokens[firstErr] || '') +
          '」高低不符：期望' + (exp === 1 ? '高' : '低') + '实读' + (act === 1 ? '高' : '低') +
          '，建议放慢逐拍跟读';
      }
      return {
        ok: true, patternAccuracy: patternAccuracy, kernelMatched: kernelMatched,
        expectedKernelIndex: expectedKernelIndex, actualKernelIndex: actualKernelIndex,
        pitchTypeLabel: pitchTypeLabel, moraDiagnostics: moraDiagnostics,
        errorMoraIndices: errorMoraIndices, coachingTip: coachingTip,
      };
    } catch (_) {
      return mkFail();
    }
  }

  /**
   * analyzeShadowRhythmAndPauses(rmsEnvelope, moraCount, referenceDurationMs, actualDurationMs, options)
   * 跟读节奏与停顿分析纯函数（v1.7.7 Round 27 方案 §2.3（2）Track B 契约 3）：
   * - moraPerSecond = moraCount / actualDurationMs·1000（三位小数）；referenceMps 同法；
   *   tempoRatio = moraPerSecond / referenceMps（<1 偏慢 / >1 偏快；参照时长非法 → null）；
   *   tempoGrade：ratio ∈ [1-0.15, 1+0.15] → 'on-tempo'，> 上界 'fast'，< 下界 'slow'，
   *   null → 'unknown'；
   * - 停顿检出：包络逐帧 < silenceRms（缺省 0.01）的连续游程，游程时长 ≥ minPauseMs
   *   （缺省 120）记为一次停顿 { index, startMs, endMs, durationMs }（帧宽 frameMs 缺省
   *   40ms）；durationMs > maxPauseMs（缺省 300）计为异常停顿（unexpectedPauseCount）；
   * - rhythmScore = 100 - 语速偏差惩罚（|ratio-1|×200，封顶 60；ratio 未知不扣）-
   *   异常停顿惩罚（每处 15，封顶 40），钳 [0,100] 整数；
   * - 返回冻结 8 键 { ok, moraPerSecond, referenceMps, tempoRatio, tempoGrade,
   *   detectedPauses, unexpectedPauseCount, rhythmScore }；输入非法（rmsEnvelope 非数组/
   *   moraCount ≤ 0 / actualDurationMs 非法）→ ok=false 兜底形态；同参同字节确定性。
   * @returns {{ok:boolean, moraPerSecond:number, referenceMps:number, tempoRatio:number|null,
   *            tempoGrade:string, detectedPauses:Array, unexpectedPauseCount:number,
   *            rhythmScore:number}}
   */
  function analyzeShadowRhythmAndPauses(rmsEnvelope, moraCount, referenceDurationMs, actualDurationMs, options) {
    const mkFail = function () {
      return { ok: false, moraPerSecond: 0, referenceMps: 0, tempoRatio: null,
        tempoGrade: 'unknown', detectedPauses: [], unexpectedPauseCount: 0, rhythmScore: 0 };
    };
    try {
      if (!Array.isArray(rmsEnvelope) || !rmsEnvelope.length) return mkFail();
      const mc = Number(moraCount);
      if (!Number.isFinite(mc) || mc <= 0) return mkFail();
      const actMs = Number(actualDurationMs);
      if (!Number.isFinite(actMs) || actMs <= 0) return mkFail();
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      let silenceRms = Number(o.silenceRms);
      if (!Number.isFinite(silenceRms) || silenceRms < 0) silenceRms = SHADOW_RHYTHM_SILENCE_RMS_DEFAULT;
      let frameMs = Number(o.frameMs);
      if (!Number.isFinite(frameMs) || frameMs <= 0) frameMs = SHADOW_YIN_DEFAULT_FRAME_MS;
      let minPauseMs = Number(o.minPauseMs);
      if (!Number.isFinite(minPauseMs) || minPauseMs < 0) minPauseMs = SHADOW_RHYTHM_MIN_PAUSE_MS;
      let maxPauseMs = Number(o.maxPauseMs);
      if (!Number.isFinite(maxPauseMs) || maxPauseMs < 0) maxPauseMs = SHADOW_RHYTHM_MAX_PAUSE_MS;
      const moraPerSecond = Math.round((mc / (actMs / 1000)) * 1000) / 1000;
      const refMs = Number(referenceDurationMs);
      const referenceMps = (Number.isFinite(refMs) && refMs > 0)
        ? Math.round((mc / (refMs / 1000)) * 1000) / 1000 : 0;
      const tempoRatio = referenceMps > 0 ? Math.round((moraPerSecond / referenceMps) * 1000) / 1000 : null;
      let tempoGrade = 'unknown';
      if (tempoRatio != null) {
        tempoGrade = (tempoRatio >= 1 + SHADOW_RHYTHM_TEMPO_BAND) ? 'fast'
          : (tempoRatio <= 1 - SHADOW_RHYTHM_TEMPO_BAND) ? 'slow' : 'on-tempo';
      }
      // —— 停顿游程检出 ——
      const detectedPauses = [];
      let runStart = -1;
      for (let i = 0; i <= rmsEnvelope.length; i++) {
        const v = (i < rmsEnvelope.length) ? Number(rmsEnvelope[i]) : 1;
        const silent = !Number.isFinite(v) || v < silenceRms;
        if (silent && runStart < 0) { runStart = i; continue; }
        if (!silent && runStart >= 0) {
          const runLen = i - runStart;
          const durMs = Math.round(runLen * frameMs);
          if (durMs >= minPauseMs) {
            detectedPauses.push({
              index: detectedPauses.length,
              startMs: Math.round(runStart * frameMs),
              endMs: Math.round(i * frameMs),
              durationMs: durMs,
            });
          }
          runStart = -1;
        }
      }
      let unexpectedPauseCount = 0;
      for (let i = 0; i < detectedPauses.length; i++) {
        if (detectedPauses[i].durationMs > maxPauseMs) unexpectedPauseCount++;
      }
      let rhythmScore = 100;
      if (tempoRatio != null) {
        rhythmScore -= Math.min(60, Math.round(Math.abs(tempoRatio - 1) * 200));
      }
      rhythmScore -= Math.min(40, unexpectedPauseCount * 15);
      rhythmScore = Math.max(0, Math.min(100, rhythmScore));
      return {
        ok: true, moraPerSecond: moraPerSecond, referenceMps: referenceMps,
        tempoRatio: tempoRatio, tempoGrade: tempoGrade, detectedPauses: detectedPauses,
        unexpectedPauseCount: unexpectedPauseCount, rhythmScore: rhythmScore,
      };
    } catch (_) {
      return mkFail();
    }
  }

  /**
   * manageShadowNoiseProfile(action, profileStore, payload)
   * 多环境底噪校准档案管理纯函数（v1.7.7 Round 27 方案 §2.3（2）Track B 契约 4）：
   * - 三档环境档案 'quiet-room' / 'normal-indoor' / 'noisy-commute'（白名单
   *   SHADOW_NOISE_PROFILES），缺省静音门限 0.004 / 0.012 / 0.045；档案项
   *   { silenceRms, calibratedAt }，silenceRms 钳 [0.001, 0.1]；
   * - action：'get'（透传归一化）| 'set'/'calibrate'（payload.profileId 必须白名单内；
   *   silenceRms 合法更新、否则沿用；calibratedAt 取 payload.calibratedAt > payload.nowMs
   *   > 沿用；并置为活跃档案）| 'switch'（payload.profileId 白名单切换活跃档案）|
   *   'reset'（恢复三档缺省与缺省活跃档）；未知/参数缺失 → ok=false 透传形态；
   * - recalibrationNeeded：活跃档 calibratedAt ≤ 0 → true；payload.nowMs 有效且
   *   nowMs - calibratedAt > SHADOW_NOISE_PROFILE_RECAL_MS（7 天）→ true；否则 false；
   * - 返回冻结 6 键 { ok, activeProfileId, activeSilenceRms, profiles,
   *   recalibrationNeeded, updatedAt }；输入 profileStore 零突变（深拷贝输出）；
   *   同参同字节确定性。
   * @returns {{ok:boolean, activeProfileId:string, activeSilenceRms:number|null,
   *            profiles:Object, recalibrationNeeded:boolean, updatedAt:number}}
   */
  function manageShadowNoiseProfile(action, profileStore, payload) {
    const normalizeStore = function (store) {
      const src = (store && typeof store === 'object' && !Array.isArray(store)) ? store : {};
      const profiles = {};
      for (let i = 0; i < SHADOW_NOISE_PROFILES.length; i++) {
        const pid = SHADOW_NOISE_PROFILES[i];
        const p = (src.profiles && typeof src.profiles === 'object') ? src.profiles[pid] : null;
        let rms = Number(p && p.silenceRms);
        if (!Number.isFinite(rms) || rms <= 0) {
          rms = SHADOW_NOISE_PROFILE_DEFAULT_RMS[pid];
        }
        rms = Math.max(SHADOW_NOISE_PROFILE_RMS_MIN,
          Math.min(SHADOW_NOISE_PROFILE_RMS_MAX, rms));
        const at = Number(p && p.calibratedAt);
        profiles[pid] = {
          silenceRms: Math.round(rms * 1000000) / 1000000,
          calibratedAt: (Number.isFinite(at) && at > 0) ? Math.floor(at) : 0,
        };
      }
      let active = String(src.activeProfileId == null ? '' : src.activeProfileId);
      if (SHADOW_NOISE_PROFILES.indexOf(active) < 0) active = SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE;
      const upd = Number(src.updatedAt);
      return {
        activeProfileId: active,
        profiles: profiles,
        updatedAt: (Number.isFinite(upd) && upd > 0) ? Math.floor(upd) : 0,
      };
    };
    try {
      const act = String(action == null ? '' : action);
      const p = (payload && typeof payload === 'object' && !Array.isArray(payload)) ? payload : {};
      let norm = normalizeStore(profileStore);
      const nowMs = Number(p.nowMs);
      const hasNow = Number.isFinite(nowMs) && nowMs > 0;
      let ok = true;
      const mutating = (act === 'set' || act === 'calibrate' || act === 'switch' || act === 'reset');
      if (act === 'set' || act === 'calibrate') {
        const pid = String(p.profileId == null ? '' : p.profileId);
        if (SHADOW_NOISE_PROFILES.indexOf(pid) < 0) {
          ok = false;
        } else {
          const rms = Number(p.silenceRms);
          if (Number.isFinite(rms) && rms > 0) {
            norm.profiles[pid].silenceRms = Math.round(
              Math.max(SHADOW_NOISE_PROFILE_RMS_MIN,
                Math.min(SHADOW_NOISE_PROFILE_RMS_MAX, rms)) * 1000000) / 1000000;
          }
          const at = Number(p.calibratedAt);
          if (Number.isFinite(at) && at > 0) norm.profiles[pid].calibratedAt = Math.floor(at);
          else if (hasNow) norm.profiles[pid].calibratedAt = Math.floor(nowMs);
          norm.activeProfileId = pid;
        }
      } else if (act === 'switch') {
        const pid = String(p.profileId == null ? '' : p.profileId);
        if (SHADOW_NOISE_PROFILES.indexOf(pid) < 0) ok = false;
        else norm.activeProfileId = pid;
      } else if (act === 'reset') {
        norm = normalizeStore(null);
      } else if (act !== 'get') {
        ok = false;
      }
      const activeProfile = norm.profiles[norm.activeProfileId];
      let recalibrationNeeded = !(activeProfile && activeProfile.calibratedAt > 0);
      if (!recalibrationNeeded && hasNow &&
          (nowMs - activeProfile.calibratedAt) > SHADOW_NOISE_PROFILE_RECAL_MS) {
        recalibrationNeeded = true;
      }
      const updatedAt = mutating ? (hasNow ? Math.floor(nowMs) : norm.updatedAt) : norm.updatedAt;
      const profilesOut = {};
      for (let i = 0; i < SHADOW_NOISE_PROFILES.length; i++) {
        const pid = SHADOW_NOISE_PROFILES[i];
        profilesOut[pid] = {
          silenceRms: norm.profiles[pid].silenceRms,
          calibratedAt: norm.profiles[pid].calibratedAt,
        };
      }
      return {
        ok: ok,
        activeProfileId: norm.activeProfileId,
        activeSilenceRms: activeProfile ? activeProfile.silenceRms : null,
        profiles: profilesOut,
        recalibrationNeeded: recalibrationNeeded,
        updatedAt: updatedAt,
      };
    } catch (_) {
      return {
        ok: false, activeProfileId: SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE,
        activeSilenceRms: null, profiles: {},
        recalibrationNeeded: true, updatedAt: 0,
      };
    }
  }

  /**
   * buildManualVoiceCheckManifest(options)
   * 真声半自动抽检清单生成器纯函数（v1.7.7 Round 27 方案 §3.3 B.1 契约）：
   * - 固定六步清单（麦克风权限 → 环境底噪校准 → 頭高/平板/尾高三类最小对立词抽检 →
   *   节奏停顿对照），每项 { id, title, detail, passCriteria }；options.environment
   *   白名单（三档档案 ID）外一律落 'general'；options.nowMs 非法 → generatedAt 0；
   * - 返回 { ok, count, items, environment, generatedAt, version }（version 恒
   *   'shadow-voice-check-v1'）；输入零突变；同参同字节确定性。
   * @returns {{ok:boolean, count:number, items:Array, environment:string,
   *            generatedAt:number, version:string}}
   */
  function buildManualVoiceCheckManifest(options) {
    try {
      const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      const env = String(o.environment == null ? '' : o.environment);
      const environment = SHADOW_NOISE_PROFILES.indexOf(env) >= 0 ? env : 'general';
      const nowMs = Number(o.nowMs);
      const items = [
        {
          id: 'mic-permission',
          title: '① 麦克风权限与设备自检',
          detail: '浏览器地址栏授予麦克风权限，确认输入设备为预期麦克风（非显示器/虚拟设备）',
          passCriteria: '跟读录音按钮进入 is-recording 态且状态栏提示「录音中」',
        },
        {
          id: 'ambient-calibration',
          title: '② 环境底噪校准（' +
            (SHADOW_NOISE_PROFILE_LABELS[environment] || '通用环境') + '）',
          detail: '保持环境安静 1 秒后点击「🎚️ 底噪校准」，记录推荐静音门限',
          passCriteria: '校准状态提示显示门限数值且位于 [0.004, 0.06] 区间',
        },
        {
          id: 'mora-kernel-atamadaka',
          title: '③ 頭高抽检：箸（はし，H-L-L）',
          detail: '跟读「はし」并检查莫拉音调核条第 1 拍高亮、第 2 拍起下落',
          passCriteria: 'kernelMatched=true 且 pitchTypeLabel=atamadaka',
        },
        {
          id: 'mora-kernel-heiban',
          title: '④ 平板抽检：雨（あめ，L-H-H）',
          detail: '跟读「あめ」并检查莫拉音调核条尾音保持高位、无下落',
          passCriteria: 'kernelMatched=true 且 pitchTypeLabel=heiban',
        },
        {
          id: 'mora-kernel-odaka',
          title: '⑤ 尾高抽检：橋（はし，L-H-H＋助词下落）',
          detail: '跟读「はしが」并检查第 3 拍（し）为核位、助词 が 下落',
          passCriteria: 'kernelMatched=true 且 pitchTypeLabel=odaka',
        },
        {
          id: 'rhythm-pause',
          title: '⑥ 节奏停顿对照',
          detail: '对照参考句时长跟读，观察 MPS 语速徽章与异常停顿提示',
          passCriteria: 'tempoGrade=on-tempo 且 unexpectedPauseCount=0',
        },
      ];
      return {
        ok: true,
        count: items.length,
        items: items,
        environment: environment,
        generatedAt: (Number.isFinite(nowMs) && nowMs > 0) ? Math.floor(nowMs) : 0,
        version: SHADOW_VOICE_CHECK_MANIFEST_VERSION,
      };
    } catch (_) {
      return { ok: false, count: 0, items: [], environment: 'general',
        generatedAt: 0, version: SHADOW_VOICE_CHECK_MANIFEST_VERSION };
    }
  }

  // —— v1.7.8（Round 28 分工B）连读音变评测 / 多次尝试趋势模型 / YIN 帧缓冲池 / 拆分就绪度 ——
  // 契约来源：Round28-架构方案-v1.7.8.md §2.5（Track B 冻结契约：返回键集合与 12 常量逐字冻结）

  /**
   * evaluateSandhiAndPhraseIntonation(moraTokens, pitchContour, phraseMeta)
   * 连读音变与词调核协同评测纯函数（v1.7.8 方案 §2.5 冻结 8 键）：
   * - pitchContour 为与 moraTokens 等长的相对半音值数组（可负）；归一 s_i = v_i − median(有限值)，
   *   high 判定复用 SHADOW_MORA_HIGH_THRESHOLD_SEMITONES(1.2)；
   * - 复合词前项去核化：phraseMeta.compounds[] 条目 { startIndex, endIndex } 为前项闭区间
   *   （后项自 endIndex+1 起），前项尾拍持高 → 去核化失配；越界或 endIndex 为末拍（无后项）→ 跳过；
   * - 助词附着：二莫拉序列 か+ら / ま+で 优先判定（token 记 'から'/'まで'，附着点记末拍），
   *   其余单莫拉 が/は/を/に/へ/で/と/の（i≥1，词首起拍不计），delta = s[p] − s[p−1]，
   *   matched = delta < 0.5；
   * - 句末语调：末两个有效值差 ≥ SHADOW_BOUNDARY_RISE_SEMITONES(2.0) → 'rising'、
   *   ≤ SHADOW_BOUNDARY_FALL_SEMITONES(−1.8) → 'falling'、否则 'flat'、有效值 <2 → 'unknown'；
   *   expectedBoundaryTone == null → boundaryToneMatched true；
   * - sandhiScore = Math.round(0.4·compound + 0.35·particle + 0.25·boundary)（SANDHI_SCORE_WEIGHTS）；
   *   phraseNaturalnessGrade 四档（PHRASE_NATURALNESS_THRESHOLDS）：native-like ≥88 /
   *   fluent ≥72 / stiff ≥55 / choppy <55；
   * - 输入非法（tokens/contour 非数组或空、无有效音高值）→ ok:false 兜底 8 键；
   *   输入零突变；同参同字节确定性。
   * @returns {{ok:boolean, sandhiRulesApplied:Array, particleTransitions:Array,
   *            boundaryToneType:string, boundaryToneMatched:boolean, sandhiScore:number,
   *            phraseNaturalnessGrade:string, sandhiCoachingTip:string}}
   */
  function evaluateSandhiAndPhraseIntonation(moraTokens, pitchContour, phraseMeta) {
    const fallback = () => ({
      ok: false,
      sandhiRulesApplied: [],
      particleTransitions: [],
      boundaryToneType: 'unknown',
      boundaryToneMatched: false,
      sandhiScore: 0,
      phraseNaturalnessGrade: 'choppy',
      sandhiCoachingTip: '连读音变数据不足：请先完成参考与跟读的音调核对齐，再评测连读自然度',
    });
    try {
      const tokens = Array.isArray(moraTokens) ? moraTokens : [];
      const contour = Array.isArray(pitchContour) ? pitchContour : [];
      if (!tokens.length || !contour.length) return fallback();
      const meta = (phraseMeta && typeof phraseMeta === 'object' && !Array.isArray(phraseMeta)) ? phraseMeta : {};
      const voiced = [];
      for (let i = 0; i < contour.length; i++) {
        const raw = contour[i];
        if (raw == null) continue; // null/undefined 一律无效（Number(null) === 0 的强转坑）
        const v = Number(raw);
        if (Number.isFinite(v)) voiced.push(v);
      }
      if (!voiced.length) return fallback();
      const sorted = voiced.slice().sort((a, b) => a - b);
      const mid = sorted.length >> 1;
      const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      const semis = contour.map((v) => {
        if (v == null) return null;
        const n = Number(v);
        return Number.isFinite(n) ? n - median : null;
      });
      const isHigh = (i) => semis[i] != null && semis[i] >= SHADOW_MORA_HIGH_THRESHOLD_SEMITONES;
      const r2 = (v) => Math.round(v * 100) / 100;
      const rules = [];
      // ① 复合词前项去核化（前项尾拍高音应平滑过渡落低）
      let compoundApplied = 0;
      let compoundMatched = 0;
      const compounds = Array.isArray(meta.compounds) ? meta.compounds : [];
      for (let c = 0; c < compounds.length; c++) {
        const cp = (compounds[c] && typeof compounds[c] === 'object') ? compounds[c] : {};
        const si = Number(cp.startIndex);
        const ei = Number(cp.endIndex);
        if (!Number.isInteger(si) || !Number.isInteger(ei)) continue;
        if (si < 0 || ei < si || ei >= tokens.length - 1) continue;
        const matched = !isHigh(ei);
        compoundApplied++;
        if (matched) compoundMatched++;
        rules.push({
          type: 'compound-deaccent',
          index: ei,
          matched: matched,
          detail: matched ? '前项尾拍未持高，去核化平滑过渡成立'
            : '前项尾拍持高，复合词前项应去核化（尾拍落低）',
        });
      }
      const compoundScore = compoundApplied > 0
        ? Math.round((compoundMatched / compoundApplied) * 100) : 100;
      // ② 助词附着音高落差（10 助词白名单；二莫拉 から/まで 以末拍为附着点）
      const transitions = [];
      let particleApplied = 0;
      let particleMatched = 0;
      for (let i = 1; i < tokens.length; i++) {
        const one = String(tokens[i] == null ? '' : tokens[i]);
        const prevOne = String(tokens[i - 1] == null ? '' : tokens[i - 1]);
        let attachToken = '';
        // 二莫拉序列（か+ら / ま+で）优先判定：末拍 ら/で 不再回落单莫拉 で/ら 分支
        if ((one === 'ら' && prevOne === 'か') || (one === 'で' && prevOne === 'ま')) {
          attachToken = one === 'ら' ? 'から' : 'まで';
        } else if (one.length === 1 && SANDHI_PARTICLE_SET.indexOf(one) >= 0) {
          attachToken = one;
        }
        if (!attachToken) continue;
        if (semis[i] == null || semis[i - 1] == null) continue;
        const delta = semis[i] - semis[i - 1];
        const matched = delta < 0.5;
        particleApplied++;
        if (matched) particleMatched++;
        transitions.push({
          index: i,
          token: attachToken,
          prevSemitone: r2(semis[i - 1]),
          semitone: r2(semis[i]),
          delta: r2(delta),
          matched: matched,
        });
        rules.push({
          type: 'particle-attach',
          index: i,
          matched: matched,
          detail: matched ? '助词「' + attachToken + '」附着平滑，无异常扬起'
            : '助词「' + attachToken + '」异常扬起，附着拍应平滑承接',
        });
      }
      const particleScore = particleApplied > 0
        ? Math.round((particleMatched / particleApplied) * 100) : 100;
      // ③ 句末升调/降调边界判定
      let lastVoiced = -1;
      let prevVoiced = -1;
      for (let i = 0; i < semis.length; i++) {
        if (semis[i] != null) { prevVoiced = lastVoiced; lastVoiced = i; }
      }
      let boundaryType = 'unknown';
      let boundaryDelta = null;
      if (lastVoiced >= 0 && prevVoiced >= 0) {
        boundaryDelta = semis[lastVoiced] - semis[prevVoiced];
        boundaryType = boundaryDelta >= SHADOW_BOUNDARY_RISE_SEMITONES ? 'rising'
          : boundaryDelta <= SHADOW_BOUNDARY_FALL_SEMITONES ? 'falling' : 'flat';
      }
      const boundaryMatched = (meta.expectedBoundaryTone == null)
        ? true : (boundaryType === meta.expectedBoundaryTone);
      const boundaryScore = boundaryMatched ? 100 : 0;
      rules.push({
        type: 'boundary-tone',
        index: lastVoiced,
        matched: boundaryMatched,
        detail: '句末语调 ' + boundaryType +
          (boundaryDelta != null ? '（' + r2(boundaryDelta) + ' 半音）' : ''),
      });
      const score = Math.round(
        SANDHI_SCORE_WEIGHTS.compoundDeaccent * compoundScore +
        SANDHI_SCORE_WEIGHTS.particleAttach * particleScore +
        SANDHI_SCORE_WEIGHTS.boundaryTone * boundaryScore);
      const th = PHRASE_NATURALNESS_THRESHOLDS;
      const grade = score >= th.nativeLike ? 'native-like'
        : score >= th.fluent ? 'fluent' : score >= th.stiff ? 'stiff' : 'choppy';
      let tip;
      if (compoundScore < 60) {
        tip = '复合词前项去核化不足：前项尾拍应落低平滑过渡到后项，先分词慢读再连读';
      } else if (particleScore < 60) {
        tip = '助词附着生硬：が/は/を 等助词应轻附于前项，避免在助词上额外扬起';
      } else if (!boundaryMatched) {
        tip = '句末语调不符：疑问句末拍升（≥+' + SHADOW_BOUNDARY_RISE_SEMITONES +
          ' 半音），陈述句末拍降（≤' + SHADOW_BOUNDARY_FALL_SEMITONES + ' 半音）';
      } else if (grade === 'native-like') {
        tip = '连读自然度接近母语者：保持前项去核化与助词附着的平滑衔接';
      } else if (grade === 'fluent') {
        tip = '连读基本自然：留意个别拍位的衔接平滑度，向 native-like 冲刺';
      } else if (grade === 'stiff') {
        tip = '连读偏生硬：按莫拉音调核条逐拍对照，先修正持高拍再整句连读';
      } else {
        tip = '连读破碎明显：放慢至 0.75 倍速逐拍跟读，先达成单拍高低调一致再提速';
      }
      return {
        ok: true,
        sandhiRulesApplied: rules,
        particleTransitions: transitions,
        boundaryToneType: boundaryType,
        boundaryToneMatched: boundaryMatched,
        sandhiScore: score,
        phraseNaturalnessGrade: grade,
        sandhiCoachingTip: tip,
      };
    } catch (_) {
      return fallback();
    }
  }

  /**
   * shadowAttemptScoreV28(item)（内部辅助）
   * 尝试条目评分取值链：kernelMatchRate(0..1) → round(×100)；否则 sandhiScore(0..100) →
   * round；否则 rhythmScore(0..100) → round；否则 0。
   */
  function shadowAttemptScoreV28(item) {
    const kr = Number(item.kernelMatchRate);
    if (Number.isFinite(kr) && kr >= 0 && kr <= 1) return Math.round(kr * 100);
    const ss = Number(item.sandhiScore);
    if (Number.isFinite(ss) && ss >= 0 && ss <= 100) return Math.round(ss);
    const rs = Number(item.rhythmScore);
    if (Number.isFinite(rs) && rs >= 0 && rs <= 100) return Math.round(rs);
    return 0;
  }

  /**
   * buildShadowAttemptProgressModel(attemptList, options)
   * 多次跟读尝试趋势模型纯函数（v1.7.8 方案 §2.5 冻结 8 键、无 ok 键）：
   * - 条目过滤非对象后按 ts 升序稳定排序（ts 缺失按 0），取末 options.maxAttempts
   *   （缺省 SHADOW_HISTORY_MAX_ATTEMPTS=5，钳 [1,50]）条为滑动窗口；
   * - 条目评分取值链见 shadowAttemptScoreV28；latestScore/bestScore/scoreDelta
   *   （r2 = round((latest−first)×100)/100）；
   * - trendDirection：单条或 |delta| ≤ SHADOW_TREND_DELTA_EPSILON(3.0) → 'steady'，
   *   delta > ε → 'improving'，delta < −ε → 'regressing'；
   * - persistentWeakMoraIndices：按时间序统计每拍位最大连续失配 streak，
   *   streak ≥ SHADOW_WEAK_MORA_MIN_STREAK(2) 的索引升序去重；
   * - sparklinePoints = [{ seq: 1..n, score, mps: moraPerSecond 合法 ? r2 : null }]；
   * - 空输入/全非法 → 8 键零值 steady 形态；输入零突变；同参同字节确定性。
   */
  function buildShadowAttemptProgressModel(attemptList, options) {
    const empty = (cueKey) => ({
      cueKey: cueKey || '',
      attemptCount: 0,
      latestScore: 0,
      bestScore: 0,
      scoreDelta: 0,
      trendDirection: 'steady',
      persistentWeakMoraIndices: [],
      sparklinePoints: [],
    });
    try {
      const list = Array.isArray(attemptList)
        ? attemptList.filter((it) => it && typeof it === 'object' && !Array.isArray(it)) : [];
      const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      if (!list.length) {
        return empty(String(opts.cueKey == null ? '' : opts.cueKey));
      }
      const maxRaw = Number(opts.maxAttempts);
      const maxAttempts = (Number.isFinite(maxRaw) && maxRaw >= 1)
        ? Math.min(50, Math.floor(maxRaw)) : SHADOW_HISTORY_MAX_ATTEMPTS;
      const sorted = list.slice().sort((a, b) => {
        const ta = Number(a.ts);
        const tb = Number(b.ts);
        return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
      });
      const window = sorted.slice(Math.max(0, sorted.length - maxAttempts));
      const scores = window.map(shadowAttemptScoreV28);
      const latestScore = scores[scores.length - 1];
      const bestScore = Math.max.apply(null, scores);
      const scoreDelta = Math.round((latestScore - scores[0]) * 100) / 100;
      const eps = SHADOW_TREND_DELTA_EPSILON;
      const trendDirection = (scores.length <= 1 || Math.abs(scoreDelta) <= eps) ? 'steady'
        : (scoreDelta > eps ? 'improving' : 'regressing');
      const curStreaks = {};
      const maxStreaks = {};
      window.forEach((it) => {
        const mm = Array.isArray(it.mismatchedMoraIndices)
          ? it.mismatchedMoraIndices.filter((n) => Number.isInteger(n) && n >= 0) : [];
        const hit = {};
        mm.forEach((n) => { hit[n] = true; });
        Object.keys(hit).forEach((k) => {
          curStreaks[k] = (curStreaks[k] || 0) + 1;
          if (curStreaks[k] > (maxStreaks[k] || 0)) maxStreaks[k] = curStreaks[k];
        });
        Object.keys(curStreaks).forEach((k) => {
          if (!hit[k]) curStreaks[k] = 0;
        });
      });
      const weak = Object.keys(maxStreaks)
        .filter((k) => maxStreaks[k] >= SHADOW_WEAK_MORA_MIN_STREAK)
        .map(Number)
        .sort((a, b) => a - b);
      const sparklinePoints = window.map((it, i) => {
        const mps = Number(it.moraPerSecond);
        return {
          seq: i + 1,
          score: scores[i],
          mps: (Number.isFinite(mps) && mps > 0) ? Math.round(mps * 100) / 100 : null,
        };
      });
      return {
        cueKey: String(opts.cueKey != null ? opts.cueKey
          : (window[0] && window[0].cueKey != null ? window[0].cueKey : '')),
        attemptCount: window.length,
        latestScore: latestScore,
        bestScore: bestScore,
        scoreDelta: scoreDelta,
        trendDirection: trendDirection,
        persistentWeakMoraIndices: weak,
        sparklinePoints: sparklinePoints,
      };
    } catch (_) {
      return empty('');
    }
  }

  /**
   * optimizeShadowAudioFramePool(frameRequest, poolState)
   * YIN 帧缓冲池复用诊断纯函数（v1.7.8 方案 §2.5 冻结 7 键）：
   * - frameSize = frameRequest.frameSize（≥1 整数生效，否则回退 SHADOW_AUDIO_FRAME_SIZE=2048）；
   * - poolCapacity = poolState.capacity（≥1 整数生效，否则 SHADOW_FRAME_POOL_MAX_BUFFERS=16）；
   *   free = clamp(poolState.freeBufferCount ?? capacity, 0, capacity)；
   * - requestedBuffers 缺省 1；提供且非 ≥0 整数 → ok:false 七键兜底形态；
   * - reused = min(requested, free)；allocated = requested − reused；
   *   poolHitRatio = requested > 0 ? round3(reused/requested) : 0；
   *   estimatedSavedBytes = reused × frameSize × 4（Float32Array 4 字节/样本）；
   * - 零拷贝切片偏移在内部反映于复用计数与节省字节估算（不做显式内存分配——
   *   本函数为确定性池预算诊断，真实缓冲复用在 YIN/RMS 采集链路消费该预算）；
   *   输入零突变；同参同字节确定性。
   */
  function optimizeShadowAudioFramePool(frameRequest, poolState) {
    const fallback = () => ({
      ok: false,
      frameSize: SHADOW_AUDIO_FRAME_SIZE,
      poolCapacity: SHADOW_FRAME_POOL_MAX_BUFFERS,
      reusedBufferCount: 0,
      allocatedNewCount: 0,
      poolHitRatio: 0,
      estimatedSavedBytes: 0,
    });
    try {
      const req = (frameRequest && typeof frameRequest === 'object' && !Array.isArray(frameRequest)) ? frameRequest : {};
      const pool = (poolState && typeof poolState === 'object' && !Array.isArray(poolState)) ? poolState : {};
      const fsRaw = Number(req.frameSize);
      const frameSize = (Number.isInteger(fsRaw) && fsRaw >= 1) ? fsRaw : SHADOW_AUDIO_FRAME_SIZE;
      const capRaw = Number(pool.capacity);
      const capacity = (Number.isInteger(capRaw) && capRaw >= 1) ? capRaw : SHADOW_FRAME_POOL_MAX_BUFFERS;
      const freeRaw = pool.freeBufferCount;
      const free = (freeRaw == null || !Number.isFinite(Number(freeRaw)))
        ? capacity
        : Math.max(0, Math.min(capacity, Math.floor(Number(freeRaw))));
      let requested = 1;
      if (req.requestedBuffers != null) {
        const r = Number(req.requestedBuffers);
        if (!(Number.isInteger(r) && r >= 0)) return fallback();
        requested = r;
      }
      const reused = Math.min(requested, free);
      const allocated = requested - reused;
      return {
        ok: true,
        frameSize: frameSize,
        poolCapacity: capacity,
        reusedBufferCount: reused,
        allocatedNewCount: allocated,
        poolHitRatio: requested > 0 ? Math.round((reused / requested) * 1000) / 1000 : 0,
        estimatedSavedBytes: reused * frameSize * 4,
      };
    } catch (_) {
      return fallback();
    }
  }

  /**
   * evaluatePlayerModuleSplitReadiness()
   * player.js 模块拆分就绪度评估（v1.7.8 回应现状总结观察项③「评估先行不动刀」）：
   * 按四域（莫拉评分内核 / 校准档案 / 控制器接线 / 同步载荷）给出零破坏拆分边界清单
   * 与阻断项说明；纯静态常量形态，零时钟依赖，同参同字节确定性。
   * 版本戳冻结 PLAYER_SPLIT_READINESS_VERSION = 'r28-split-plan-v1'。
   */
  function evaluatePlayerModuleSplitReadiness() {
    return {
      ok: true,
      version: PLAYER_SPLIT_READINESS_VERSION,
      domains: ['shadow-mora-core', 'shadow-calibration', 'controller-wiring', 'media-sync-payload'],
      safeSplitBoundaries: [
        { domain: 'shadow-mora-core', startMarker: 'function alignShadowMoraPitchContour',
          endMarker: 'function buildManualVoiceCheckManifest', dependencyFree: true },
        { domain: 'shadow-calibration', startMarker: 'function calibrateShadowNoiseFloor',
          endMarker: 'function manageShadowNoiseProfile', dependencyFree: true },
        { domain: 'media-sync-payload', startMarker: 'function buildMediaSyncPayload',
          endMarker: 'function normalizeMediaSyncCalibration', dependencyFree: true },
        { domain: 'controller-wiring', startMarker: 'function initLocalMediaPlayer',
          endMarker: 'function autoInit', dependencyFree: false },
      ],
      blockedSplitBoundaries: [
        { domain: 'controller-wiring',
          reason: '控制器接线依赖 DOM 元素收集、state 闭包与事件监听，无法零破坏拆分；评估先行，留待 v1.8.0 跨代架构轮与 API.version 升级一并实施' },
      ],
      notes: '四域中三个纯函数域具备零破坏拆分条件，控制器接线域暂缓；API 表面冻结键全部保留；v1.7.9 三新纯函数（evaluateHumanVoiceFeedbackCalibration / evaluateCrossSentenceProsodyContinuity / computeShadowFramePoolAdaptivePressure）登记于纯函数域，零控制器接线依赖',
    };
  }

  // —— v1.7.9（Round 29 分工B）人工听感反馈校准 / 跨句韵律连贯 / 帧池自适应压力 ——
  // 契约来源：Round29-架构方案-v1.7.9.md §2.3（2）（Track B 冻结契约：返回键集合逐字冻结）
  // API.version frozen at '1.7.1' until v1.8.0

  /**
   * evaluateHumanVoiceFeedbackCalibration(feedbackSamples, currentProfile, options)
   * 人工听感反馈校准纯函数（v1.7.9 回应 OBS-29 ⑦「跟读真机人声反馈微调通道」）：
   * 接收半自动听感反馈样本数组（条目形态 { expectedGrade, userPerceivedGrade,
   * measuredPitchDeltaSt, measuredMps, snrDb }），在安全钳制区间内计算零破坏校准档案。
   * - 有效样本判定：对象形态 + expectedGrade/userPerceivedGrade ∈ 四档枚举
   *   ('native-like'|'fluent'|'stiff'|'choppy') + measuredPitchDeltaSt / measuredMps /
   *   snrDb 均 Number.isFinite（异常样本一律剔除，不计入 sampleCount）；
   * - falseNegativeRate = r3(感知档位比预期档位更弱的条数 / sampleCount)（n=0 → 0）；
   * - 有效样本 < VOICE_CAL_MIN_ACTIVE_SAMPLES(3)：保持基线参数（音高容差 0.5st /
   *   语速边界 1.0，来自 currentProfile 既有档案字段优先），confidenceGrade：
   *   0 条 'uncalibrated' / 1~2 条 'low-sample'，calibratedProfile = null；
   * - ≥3 条激活钳制微调：adjustedPitchToleranceSt = clamp(base + mean(音高差),
   *   base±VOICE_CAL_PITCH_TOL_MAX_ADJ_ST(0.35))；adjustedMpsBoundary =
   *   clamp(base + mean(measuredMps − base), base±VOICE_CAL_MPS_BOUNDARY_MAX_ADJ(0.45))；
   *   confidenceGrade：3~9 条 'moderate' / ≥VOICE_CAL_HIGH_CONFIDENCE_SAMPLES(10) 条 'high'；
   * - calibratedProfile = { schemaVersion, pitchToleranceSt, mpsBoundary, sampleCount,
   *   confidenceGrade }（纯确定性形态，无时钟字段；updatedAt 仅由持久层追加）；
   * - 输入零突变、同参同字节确定性；任何异常 ok:false 八键兜底不抛异常。
   * @returns {{ok:boolean, schemaVersion:string, sampleCount:number,
   *   adjustedPitchToleranceSt:number, adjustedMpsBoundary:number, falseNegativeRate:number,
   *   confidenceGrade:string, calibratedProfile:(Object|null)}}
   */
  function evaluateHumanVoiceFeedbackCalibration(feedbackSamples, currentProfile, options) {
    const fallback = () => ({
      ok: false,
      schemaVersion: VOICE_CALIBRATION_SCHEMA_VERSION,
      sampleCount: 0,
      adjustedPitchToleranceSt: VOICE_CAL_BASE_PITCH_TOLERANCE_ST,
      adjustedMpsBoundary: VOICE_CAL_BASE_MPS_BOUNDARY,
      falseNegativeRate: 0,
      confidenceGrade: 'uncalibrated',
      calibratedProfile: null,
    });
    try {
      const list = Array.isArray(feedbackSamples) ? feedbackSamples : [];
      const GRADES = ['native-like', 'fluent', 'stiff', 'choppy'];
      const gradeRank = (g) => GRADES.indexOf(g);
      const prof = (currentProfile && typeof currentProfile === 'object' && !Array.isArray(currentProfile)) ? currentProfile : {};
      const profPitch = Number(prof.pitchToleranceSt);
      const profMps = Number(prof.mpsBoundary);
      const basePitch = Number.isFinite(profPitch) && profPitch > 0
        ? Math.min(VOICE_CAL_BASE_PITCH_TOLERANCE_ST + VOICE_CAL_PITCH_TOL_MAX_ADJ_ST,
            Math.max(VOICE_CAL_BASE_PITCH_TOLERANCE_ST - VOICE_CAL_PITCH_TOL_MAX_ADJ_ST, profPitch))
        : VOICE_CAL_BASE_PITCH_TOLERANCE_ST;
      const baseMps = Number.isFinite(profMps) && profMps > 0
        ? Math.min(VOICE_CAL_BASE_MPS_BOUNDARY + VOICE_CAL_MPS_BOUNDARY_MAX_ADJ,
            Math.max(VOICE_CAL_BASE_MPS_BOUNDARY - VOICE_CAL_MPS_BOUNDARY_MAX_ADJ, profMps))
        : VOICE_CAL_BASE_MPS_BOUNDARY;
      const valid = [];
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (!s || typeof s !== 'object' || Array.isArray(s)) continue;
        const pd = Number(s.measuredPitchDeltaSt);
        const mps = Number(s.measuredMps);
        const snr = Number(s.snrDb);
        if (!GRADES.includes(s.expectedGrade) || !GRADES.includes(s.userPerceivedGrade)) continue;
        if (!Number.isFinite(pd) || !Number.isFinite(mps) || !Number.isFinite(snr)) continue;
        valid.push({ eg: s.expectedGrade, ug: s.userPerceivedGrade, pd: pd, mps: mps });
      }
      const n = valid.length;
      const r3 = (v) => Math.round(v * 1000) / 1000;
      const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
      let worseCount = 0;
      let pitchSum = 0;
      let mpsSum = 0;
      for (let j = 0; j < n; j++) {
        if (gradeRank(valid[j].ug) > gradeRank(valid[j].eg)) worseCount++;
        pitchSum += valid[j].pd;
        mpsSum += (valid[j].mps - baseMps);
      }
      if (n < VOICE_CAL_MIN_ACTIVE_SAMPLES) {
        return {
          ok: true,
          schemaVersion: VOICE_CALIBRATION_SCHEMA_VERSION,
          sampleCount: n,
          adjustedPitchToleranceSt: basePitch,
          adjustedMpsBoundary: baseMps,
          falseNegativeRate: n > 0 ? r3(worseCount / n) : 0,
          confidenceGrade: n === 0 ? 'uncalibrated' : 'low-sample',
          calibratedProfile: null,
        };
      }
      const pitchTol = r3(clamp(basePitch + (pitchSum / n),
        basePitch - VOICE_CAL_PITCH_TOL_MAX_ADJ_ST, basePitch + VOICE_CAL_PITCH_TOL_MAX_ADJ_ST));
      const mpsBoundary = r3(clamp(baseMps + (mpsSum / n),
        baseMps - VOICE_CAL_MPS_BOUNDARY_MAX_ADJ, baseMps + VOICE_CAL_MPS_BOUNDARY_MAX_ADJ));
      const confidence = n >= VOICE_CAL_HIGH_CONFIDENCE_SAMPLES ? 'high' : 'moderate';
      const fnr = r3(worseCount / n);
      return {
        ok: true,
        schemaVersion: VOICE_CALIBRATION_SCHEMA_VERSION,
        sampleCount: n,
        adjustedPitchToleranceSt: pitchTol,
        adjustedMpsBoundary: mpsBoundary,
        falseNegativeRate: fnr,
        confidenceGrade: confidence,
        calibratedProfile: {
          schemaVersion: VOICE_CALIBRATION_SCHEMA_VERSION,
          pitchToleranceSt: pitchTol,
          mpsBoundary: mpsBoundary,
          sampleCount: n,
          confidenceGrade: confidence,
        },
      };
    } catch (_) {
      return fallback();
    }
  }

  /**
   * evaluateCrossSentenceProsodyContinuity(sentenceMetricsList, options)
   * 跨句韵律连贯性评测纯函数（v1.7.9 深化：单句连读音变之上评估连续多句跟读的句间接续）：
   * 接收逐句韵律指标数组（条目形态 { pauseRatio, pitchResetDeltaSt, mps }——句间呼吸停顿比、
   * 句首基频重置半音差、实测语速 mora/s），在 2~VOICE_PROSODY_WINDOW_MAX(10) 句滑动窗口上评测。
   * - 有效条目判定：对象形态 + pauseRatio/mps 为正有限数 + pitchResetDeltaSt 有限数
   *   （异常条目剔除；窗口自最新条目回看，最多取 VOICE_PROSODY_WINDOW_MAX(10) 条）；
   * - 有效句 < VOICE_PROSODY_WINDOW_MIN(2)：ok:false 兜底（sentenceCount 如实带回）；
   * - interSentencePauseFit = round(100 × 相邻过渡 pauseRatio ∈
   *   [VOICE_PROSODY_PAUSE_RATIO_MIN(0.8), VOICE_PROSODY_PAUSE_RATIO_MAX(1.35)] 占比)；
   * - pitchResetCoherence = round(100 × 相邻过渡 |pitchResetDeltaSt| ≤
   *   VOICE_PROSODY_PITCH_RESET_MAX_ST(1.2) 占比)；
   * - speechRateStability = round(100 − min(100, mps 变异系数 × 400))；
   * - continuityScore = round(0.4·pauseFit + 0.3·pitchReset + 0.3·rateStability)
   *   （VOICE_PROSODY_SCORE_WEIGHTS 冻结权重）；
   * - bottleneckTransitionIdx = 首个存在失配（停顿出带或基频重置越界）的过渡索引；
   *   全部过渡双优 → −1；
   * - continuityGrade 四档（VOICE_PROSODY_GRADE_THRESHOLDS 冻结阈值）：
   *   'seamless' ≥86 / 'coherent' ≥70 / 'segmented' ≥52 / 'disjointed' <52；
   * - options 可选覆盖 { pauseRatioMin, pauseRatioMax, pitchResetMaxSt }（非法/缺省用冻结常量）；
   * - 输入零突变、同参同字节确定性；任何异常 ok:false 八键兜底不抛异常。
   * @returns {{ok:boolean, sentenceCount:number, interSentencePauseFit:number,
   *   pitchResetCoherence:number, speechRateStability:number, continuityScore:number,
   *   bottleneckTransitionIdx:number, continuityGrade:string}}
   */
  function evaluateCrossSentenceProsodyContinuity(sentenceMetricsList, options) {
    const fallback = () => ({
      ok: false,
      sentenceCount: 0,
      interSentencePauseFit: 0,
      pitchResetCoherence: 0,
      speechRateStability: 0,
      continuityScore: 0,
      bottleneckTransitionIdx: -1,
      continuityGrade: 'disjointed',
    });
    try {
      const list = Array.isArray(sentenceMetricsList) ? sentenceMetricsList : [];
      const opt = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
      const optNum = (v, dft) => (Number.isFinite(Number(v)) ? Number(v) : dft);
      const pauseMin = Math.max(0.01, optNum(opt.pauseRatioMin, VOICE_PROSODY_PAUSE_RATIO_MIN));
      const pauseMax = Math.max(pauseMin, optNum(opt.pauseRatioMax, VOICE_PROSODY_PAUSE_RATIO_MAX));
      const resetMax = Math.max(0.01, optNum(opt.pitchResetMaxSt, VOICE_PROSODY_PITCH_RESET_MAX_ST));
      const window = [];
      for (let i = list.length - 1; i >= 0 && window.length < VOICE_PROSODY_WINDOW_MAX; i--) {
        const m = list[i];
        if (!m || typeof m !== 'object' || Array.isArray(m)) continue;
        const pr = Number(m.pauseRatio);
        const px = Number(m.pitchResetDeltaSt);
        const mps = Number(m.mps);
        if (!Number.isFinite(pr) || pr <= 0 || !Number.isFinite(px) ||
            !Number.isFinite(mps) || mps <= 0) continue;
        window.unshift({ pauseRatio: pr, pitchResetDeltaSt: px, mps: mps });
      }
      const n = window.length;
      if (n < VOICE_PROSODY_WINDOW_MIN) {
        return Object.assign(fallback(), { sentenceCount: n });
      }
      const r3 = (v) => Math.round(v * 1000) / 1000;
      const tCount = n - 1;
      let pauseFitCount = 0;
      let resetOkCount = 0;
      let worstIdx = -1;
      let worstScore = 2;
      for (let t = 0; t < tCount; t++) {
        const cur = window[t + 1];
        const pauseOk = cur.pauseRatio >= pauseMin && cur.pauseRatio <= pauseMax;
        const resetOk = Math.abs(cur.pitchResetDeltaSt) <= resetMax;
        if (pauseOk) pauseFitCount++;
        if (resetOk) resetOkCount++;
        const score = (pauseOk ? 1 : 0) + (resetOk ? 1 : 0);
        if (score < worstScore) { worstScore = score; worstIdx = t; }
      }
      const pauseFit = Math.round((pauseFitCount / tCount) * 100);
      const resetCoherence = Math.round((resetOkCount / tCount) * 100);
      let meanMps = 0;
      for (let k = 0; k < n; k++) meanMps += window[k].mps;
      meanMps /= n;
      let varAcc = 0;
      for (let k = 0; k < n; k++) { const d = window[k].mps - meanMps; varAcc += d * d; }
      const cv = meanMps > 0 ? Math.sqrt(varAcc / n) / meanMps : 0;
      const rateStability = Math.round(100 - Math.min(100, cv * 400));
      const W = VOICE_PROSODY_SCORE_WEIGHTS;
      const score = Math.round(W.pauseFit * pauseFit + W.pitchReset * resetCoherence + W.rateStability * rateStability);
      const T = VOICE_PROSODY_GRADE_THRESHOLDS;
      const grade = score >= T.seamless ? 'seamless' : score >= T.coherent ? 'coherent'
        : score >= T.segmented ? 'segmented' : 'disjointed';
      return {
        ok: true,
        sentenceCount: n,
        interSentencePauseFit: pauseFit,
        pitchResetCoherence: resetCoherence,
        speechRateStability: rateStability,
        continuityScore: score,
        bottleneckTransitionIdx: worstIdx,
        continuityGrade: grade,
      };
    } catch (_) {
      return fallback();
    }
  }

  /**
   * computeShadowFramePoolAdaptivePressure(poolTelemetry, deviceHint)
   * 帧缓冲池自适应压力纯函数（v1.7.9 深化：Round 28 optimizeShadowAudioFramePool 固定 16 槽位
   * 之上的动态容量推荐）：根据实时帧池命中率/活跃缓冲与峰值并发、设备内存提示，推荐
   * SHADOW_POOL_ADAPTIVE_MIN_SLOTS(8)~SHADOW_POOL_ADAPTIVE_MAX_SLOTS(32) 槽位容量
   * （2048 Float32 帧/槽，SHADOW_AUDIO_FRAME_SIZE 复用）。
   * - poolTelemetry 形态 { activeBuffers, poolCapacity, peakConcurrent }（非对象 → ok:false
   *   七键兜底；字段非法缺省回退：capacity→16、active→0、peak→active）；
   * - utilizationRatio = r3(clamp(active / capacity, 0, 1))；
   * - recommendedPoolCapacity = clamp(round(clamp(peak × 1.5, 8, 32)), 8, 32)；
   *   deviceHint.deviceMemoryGb 为 ≤2 的正数时封顶 16（低内存设备收敛池规模）；
   * - adaptiveMode 三态：target > capacity → 'expand' / target < capacity → 'compact' /
   *   相等 → 'steady'；
   * - gcPauseRiskLevel 三态：target ≥24 且 util ≥0.8 → 'high' / target ≥16 且 util ≥0.6 →
   *   'medium' / 否则 'low'；
   * - evictCount = max(0, active − target)；estimatedSavedBytes = evictCount × 2048 × 4
   *   （Float32Array 4 字节/样本）；
   * - 输入零突变、同参同字节确定性；任何异常 ok:false 七键兜底不抛异常。
   * @returns {{ok:boolean, utilizationRatio:number, recommendedPoolCapacity:number,
   *   gcPauseRiskLevel:string, evictCount:number, estimatedSavedBytes:number,
   *   adaptiveMode:string}}
   */
  function computeShadowFramePoolAdaptivePressure(poolTelemetry, deviceHint) {
    const fallback = () => ({
      ok: false,
      utilizationRatio: 0,
      recommendedPoolCapacity: SHADOW_FRAME_POOL_MAX_BUFFERS,
      gcPauseRiskLevel: 'low',
      evictCount: 0,
      estimatedSavedBytes: 0,
      adaptiveMode: 'steady',
    });
    try {
      if (!poolTelemetry || typeof poolTelemetry !== 'object' || Array.isArray(poolTelemetry)) {
        return fallback();
      }
      const tel = poolTelemetry;
      const hint = (deviceHint && typeof deviceHint === 'object' && !Array.isArray(deviceHint)) ? deviceHint : {};
      const r3 = (v) => Math.round(v * 1000) / 1000;
      const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(Number(v))));
      const cap = Number.isInteger(tel.poolCapacity) && tel.poolCapacity > 0
        ? tel.poolCapacity : SHADOW_FRAME_POOL_MAX_BUFFERS;
      const activeRaw = Number(tel.activeBuffers);
      const active = Number.isFinite(activeRaw) && activeRaw >= 0 ? Math.floor(activeRaw) : 0;
      const peakRaw = Number(tel.peakConcurrent);
      const peak = Number.isFinite(peakRaw) && peakRaw >= 0 ? Math.floor(peakRaw) : active;
      const util = r3(Math.min(1, Math.max(0, cap > 0 ? active / cap : 0)));
      let target = clampInt(Math.min(SHADOW_POOL_ADAPTIVE_MAX_SLOTS,
        Math.max(SHADOW_POOL_ADAPTIVE_MIN_SLOTS, peak * 1.5)),
        SHADOW_POOL_ADAPTIVE_MIN_SLOTS, SHADOW_POOL_ADAPTIVE_MAX_SLOTS);
      const memGb = Number(hint.deviceMemoryGb);
      if (Number.isFinite(memGb) && memGb > 0 && memGb <= 2) {
        target = Math.min(target, SHADOW_FRAME_POOL_MAX_BUFFERS);
      }
      const mode = target > cap ? 'expand' : target < cap ? 'compact' : 'steady';
      const gc = (target >= 24 && util >= 0.8) ? 'high'
        : (target >= 16 && util >= 0.6) ? 'medium' : 'low';
      const evict = Math.max(0, active - target);
      const saved = evict * SHADOW_AUDIO_FRAME_SIZE * 4;
      return {
        ok: true,
        utilizationRatio: util,
        recommendedPoolCapacity: target,
        gcPauseRiskLevel: gc,
        evictCount: evict,
        estimatedSavedBytes: saved,
        adaptiveMode: mode,
      };
    } catch (_) {
      return fallback();
    }
  }

  /**
   * computeMediaSyncFingerprint(mediaId, durationSec)
   * 媒体指纹纯函数（v1.7.6 契约：FNV-1a 32 位摘要，'jpmedia:' 前缀 hex）：
   * 摘要输入 = mediaId + '|' + round(durationSec*1000)（毫秒口径）；任一输入非法 → ''。
   * @returns {string}
   */
  function computeMediaSyncFingerprint(mediaId, durationSec) {
    try {
      const id = String(mediaId == null ? '' : mediaId);
      const durMs = Number(durationSec);
      if (!id || !Number.isFinite(durMs) || durMs < 0) return '';
      const text = id + '|' + String(Math.round(durMs * 1000));
      let h = 0x811c9dc5;
      for (let i = 0; i < text.length; i++) {
        h ^= text.charCodeAt(i) & 0xff;
        h = (h * 0x01000193) >>> 0;
        h ^= (text.charCodeAt(i) >>> 8) & 0xff;
        h = (h * 0x01000193) >>> 0;
      }
      return 'jpmedia:' + ('0000000' + h.toString(16)).slice(-8);
    } catch (_) {
      return '';
    }
  }

  /**
   * normalizeShadowRecordForSync(record)（内部辅助）
   * 跟读评分记录载荷归一化（冻结 8 键 { scoredAt, overallScore, grade, pitchScore,
   * rhythmScore, syllableHitRate, source, mediaId }）：overallScore 整数钳 [0,100]，
   * grade 白名单 S/A/B/C（非法按阈值 85/70/50 重算），scoredAt 非法 → null（剔除）。
   */
  function normalizeShadowRecordForSync(record, mediaId) {
    try {
      const r = (record && typeof record === 'object' && !Array.isArray(record)) ? record : {};
      const scoredAt = Number(r.scoredAt);
      if (!Number.isFinite(scoredAt) || scoredAt <= 0) return null;
      let score = Math.round(Number(r.overallScore));
      if (!Number.isFinite(score)) return null;
      score = Math.max(0, Math.min(100, score));
      const gradeWhitelist = { S: 1, A: 1, B: 1, C: 1 };
      let grade = String(r.grade == null ? '' : r.grade).toUpperCase();
      if (!gradeWhitelist[grade]) {
        grade = score >= SHADOW_GRADE_S_MIN ? 'S' : score >= SHADOW_GRADE_A_MIN ? 'A'
          : score >= SHADOW_GRADE_B_MIN ? 'B' : 'C';
      }
      const pct = function (v) {
        const n = Number(v);
        return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
      };
      const base = {
        scoredAt: Math.floor(scoredAt),
        overallScore: score,
        grade: grade,
        pitchScore: pct(r.pitchScore),
        rhythmScore: pct(r.rhythmScore),
        syllableHitRate: Number.isFinite(Number(r.syllableHitRate))
          ? Math.max(0, Math.min(1, Math.round(Number(r.syllableHitRate) * 1000) / 1000)) : 0,
        source: String(r.source == null ? '' : r.source),
        mediaId: String(r.mediaId == null ? (mediaId == null ? '' : mediaId) : r.mediaId),
      };
      // v1.7.7（Round 27 方案 §3.3 B.1 契约 2）：向后兼容挂载莫拉指标（可选键——仅当
      // 入参携带合法值时追加，旧输入输出保持逐键不变，10 键顶层与 8 键条目冻结契约不破）
      const ak = Number(r.accentKernelMatchRate);
      if (Number.isFinite(ak)) {
        base.accentKernelMatchRate = Math.max(0, Math.min(1, Math.round(ak * 1000) / 1000));
      }
      const mps = Number(r.moraPerSecond);
      if (Number.isFinite(mps) && mps > 0) {
        base.moraPerSecond = Math.round(mps * 1000) / 1000;
      }
      // v1.7.8（Round 28 分工B）：连读评分与尝试次数可选挂载（仅入参携带合法值时追加，
      // 旧输入输出保持逐键不变，10 键顶层与 8 键条目冻结契约不破）
      const ss = Number(r.sandhiScore);
      if (Number.isFinite(ss) && ss >= 0 && ss <= 100) {
        base.sandhiScore = Math.round(ss);
      }
      // attemptCount 严格正整数（不做字符串强转；非整数字段一律缺席）
      if (Number.isInteger(r.attemptCount) && r.attemptCount >= 1) {
        base.attemptCount = r.attemptCount;
      }
      // v1.7.9（Round 29 分工B）：跨句韵律连贯得分与听感校准应用标记可选挂载
      // （方案 §2.2.3：jp-media-sync-v1 顶层 10 键不破，仅条目可选键向后兼容追加）
      const pcs = Number(r.prosodyContinuityScore);
      if (Number.isFinite(pcs) && pcs >= 0 && pcs <= 100) {
        base.prosodyContinuityScore = Math.round(pcs);
      }
      // voiceCalibrationApplied 严格 boolean（不做真值强转；非布尔一律缺席）
      if (typeof r.voiceCalibrationApplied === 'boolean') {
        base.voiceCalibrationApplied = r.voiceCalibrationApplied;
      }
      return base;
    } catch (_) {
      return null;
    }
  }

  /**
   * normalizeAbSegmentForSync(segment)（内部辅助）
   * A-B 复读选区载荷归一化（与 appendAbSavedSegment 七字段收集册契约同构）：
   * { id, startSec, endSec, jpText, zhText, mediaTitle, createdAt }；endSec-startSec
   * < WAVE_AB_MIN_SPAN(0.3s) 或时间非法 → null（剔除）。
   */
  function normalizeAbSegmentForSync(segment) {
    try {
      const s = (segment && typeof segment === 'object') ? segment : {};
      const a = Number(s.startSec);
      const b = Number(s.endSec);
      if (!Number.isFinite(a) || !Number.isFinite(b) || (b - a) < WAVE_AB_MIN_SPAN) return null;
      const created = Number(s.createdAt);
      return {
        id: String(s.id != null && s.id !== '' ? s.id : ''),
        startSec: a,
        endSec: b,
        jpText: String(s.jpText == null ? '' : s.jpText),
        zhText: String(s.zhText == null ? '' : s.zhText),
        mediaTitle: String(s.mediaTitle == null ? '' : s.mediaTitle),
        createdAt: (Number.isFinite(created) && created > 0) ? Math.floor(created) : 0,
      };
    } catch (_) {
      return null;
    }
  }

  /**
   * normalizeMediaSyncCalibration(calibration)（内部辅助）
   * 底噪校准配置载荷归一化（冻结 5 键 { noiseFloorRms, recommendedSilenceRms,
   * clamped, windowMs, calibratedAt }）；recommendedSilenceRms 非法 → null（整体剔除）。
   */
  function normalizeMediaSyncCalibration(calibration) {
    try {
      const c = (calibration && typeof calibration === 'object' && !Array.isArray(calibration))
        ? calibration : {};
      const rec = Number(c.recommendedSilenceRms);
      if (!Number.isFinite(rec) || rec <= 0) return null;
      const at = Number(c.calibratedAt);
      const nf = Number(c.noiseFloorRms);
      const base = {
        noiseFloorRms: Number.isFinite(nf) && nf >= 0 ? Math.round(nf * 100000) / 100000 : null,
        recommendedSilenceRms: Math.round(rec * 100000) / 100000,
        clamped: c.clamped === true,
        windowMs: (Number.isFinite(Number(c.windowMs)) && Number(c.windowMs) > 0)
          ? Number(c.windowMs) : SHADOW_CALIB_WINDOW_MS,
        calibratedAt: (Number.isFinite(at) && at > 0) ? Math.floor(at) : 0,
      };
      // v1.7.7（Round 27 方案 §3.3 B.1 契约 2）：可选挂载活跃底噪档案 ID（白名单内才追加，
      // 旧输入输出保持逐键不变，5 键冻结契约不破）
      const apid = String(c.activeProfileId == null ? '' : c.activeProfileId);
      if (SHADOW_NOISE_PROFILES.indexOf(apid) >= 0) base.activeProfileId = apid;
      return base;
    } catch (_) {
      return null;
    }
  }

  /**
   * buildMediaSyncPayload(mediaState)
   * 媒体增量同步载荷构建纯函数（v1.7.6 Round 26 方案 §3.2 Track B 契约 2）：
   * - 将当前媒体指纹（computeMediaSyncFingerprint）、播放断点 currentTime、A-B 复读
   *   收藏段、最新跟读评分记录与底噪校准配置纳入增量同步载荷，支持多端续播；
   * - 输出冻结 10 键 { schema, mediaId, fingerprint, currentTime, duration, abSegments,
   *   shadowRecords, calibration, updatedAt, progressSource }（schema 恒
   *   'jp-media-sync-v1'，progressSource 恒 'local'；currentTime 钳 [0, duration] 且
   *   两位小数；abSegments/shadowRecords 非法项剔除 + 排序 + 条数封顶
   *   MAX_AB_SAVED_SEGMENTS / MEDIA_SYNC_SHADOW_HISTORY_MAX）；
   * - mediaState 非法（null/非对象）→ 空载荷形态（mediaId '' / 数组空 / 数值 0）；
   *   输入对象零突变；同参同输入恒同输出（updatedAt 除外——透传入参）。
   * @returns {{schema:string, mediaId:string, fingerprint:string, currentTime:number,
   *            duration:number, abSegments:Array, shadowRecords:Array, calibration:object|null,
   *            updatedAt:number, progressSource:string}}
   */
  function buildMediaSyncPayload(mediaState) {
    const mkEmpty = function () {
      return {
        schema: MEDIA_SYNC_PAYLOAD_SCHEMA,
        mediaId: '',
        fingerprint: '',
        currentTime: 0,
        duration: 0,
        abSegments: [],
        shadowRecords: [],
        calibration: null,
        updatedAt: 0,
        progressSource: 'local',
      };
    };
    try {
      const ms = (mediaState && typeof mediaState === 'object' && !Array.isArray(mediaState))
        ? mediaState : null;
      if (!ms) return mkEmpty();
      const mediaId = String(ms.mediaId == null ? '' : ms.mediaId);
      const duration = Number(ms.duration);
      const dur = (Number.isFinite(duration) && duration > 0) ? Math.round(duration * 1000) / 1000 : 0;
      const curRaw = Number(ms.currentTime);
      const cur = (Number.isFinite(curRaw) && curRaw > 0)
        ? Math.min(dur, Math.round(curRaw * 1000) / 1000) : 0;
      const updatedAt = Number(ms.updatedAt);
      // 全量归一化 → 排序 → 封顶（保证封顶保留的是最新段/最新记录，而非输入序前 N 条）
      const segsIn = Array.isArray(ms.abSegments) ? ms.abSegments : [];
      const abSegAll = [];
      for (let i = 0; i < segsIn.length; i++) {
        const seg = normalizeAbSegmentForSync(segsIn[i]);
        if (seg) abSegAll.push(seg);
      }
      abSegAll.sort(function (a, b) {
        return (a.startSec - b.startSec) || (a.createdAt - b.createdAt) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
      });
      const abSegments = abSegAll.slice(0, MAX_AB_SAVED_SEGMENTS);
      const recsIn = Array.isArray(ms.shadowRecords) ? ms.shadowRecords : [];
      const recsAll = [];
      for (let i = 0; i < recsIn.length; i++) {
        const rec = normalizeShadowRecordForSync(recsIn[i], mediaId);
        if (rec) recsAll.push(rec);
      }
      recsAll.sort(function (a, b) {
        return (b.scoredAt - a.scoredAt) || (b.overallScore - a.overallScore);
      });
      const shadowRecords = recsAll.slice(0, MEDIA_SYNC_SHADOW_HISTORY_MAX);
      const fingerprintIn = String(ms.fingerprint == null ? '' : ms.fingerprint);
      return {
        schema: MEDIA_SYNC_PAYLOAD_SCHEMA,
        mediaId: mediaId,
        fingerprint: fingerprintIn || computeMediaSyncFingerprint(mediaId, dur),
        currentTime: cur,
        duration: dur,
        abSegments: abSegments,
        shadowRecords: shadowRecords,
        calibration: normalizeMediaSyncCalibration(ms.calibration),
        updatedAt: (Number.isFinite(updatedAt) && updatedAt > 0) ? Math.floor(updatedAt) : 0,
        progressSource: 'local',
      };
    } catch (_) {
      return mkEmpty();
    }
  }

  /**
   * mergeMediaSyncProgress(localState, remoteState)
   * 多端续播合并纯函数（v1.7.6 Round 26 方案 §3.2 Track B 契约 2）：
   * - 双侧先经 buildMediaSyncPayload 归一化，再按字段级确定性策略合并：
   *   ① 播放断点（currentTime/duration）按 updatedAt 新者胜（同刻或同侧缺失回退
   *      另一侧，全缺失 → 0 与 progressSource 'none'）；② mediaId/fingerprint 取
   *      本地非空否则远端；③ A-B 收藏段按 id 去重并集，重复 id 保留较新 createdAt，
   *      按 startSec 升序重排并封顶 MAX_AB_SAVED_SEGMENTS；④ 跟读评分历史按
   *      scoredAt 去重并集（同刻保留高分），scoredAt 降序封顶
   *      MEDIA_SYNC_SHADOW_HISTORY_MAX；⑤ 底噪校准配置取较新 calibratedAt
   *      （同刻本地优先）；⑥ updatedAt = 双侧较大值；
   * - 输出与 buildMediaSyncPayload 同构 10 键（progressSource ∈ 'local'|'remote'|'none'）；
   *   双侧全非法 → 空载荷形态；输入对象零突变；同参同输入恒同输出。
   * @returns {{schema:string, mediaId:string, fingerprint:string, currentTime:number,
   *            duration:number, abSegments:Array, shadowRecords:Array, calibration:object|null,
   *            updatedAt:number, progressSource:string}}
   */
  function mergeMediaSyncProgress(localState, remoteState) {
    try {
      const local = buildMediaSyncPayload(localState);
      const remote = buildMediaSyncPayload(remoteState);
      const hasLocal = !!(localState && typeof localState === 'object');
      const hasRemote = !!(remoteState && typeof remoteState === 'object');
      if (!hasLocal && !hasRemote) {
        return Object.assign(local, { progressSource: 'none' });
      }
      // ① 播放断点：updatedAt 新者胜（同刻本地优先；仅单侧有时取有值侧）
      let progressSource = 'none';
      let currentTime = 0;
      let duration = 0;
      let updatedAt = Math.max(local.updatedAt, remote.updatedAt);
      if (hasLocal && hasRemote) {
        const lu = local.updatedAt;
        const ru = remote.updatedAt;
        if (lu > ru) { currentTime = local.currentTime; duration = local.duration; progressSource = 'local'; }
        else if (ru > lu) { currentTime = remote.currentTime; duration = remote.duration; progressSource = 'remote'; }
        else if (lu > 0) { currentTime = local.currentTime; duration = local.duration; progressSource = 'local'; }
        else { currentTime = local.currentTime || remote.currentTime;
          duration = local.duration || remote.duration;
          progressSource = (local.currentTime || local.duration) ? 'local'
            : (remote.currentTime || remote.duration) ? 'remote' : 'none'; }
      } else if (hasLocal) {
        currentTime = local.currentTime; duration = local.duration;
        progressSource = (local.updatedAt > 0 || local.currentTime > 0 || local.duration > 0) ? 'local' : 'none';
      } else {
        currentTime = remote.currentTime; duration = remote.duration;
        progressSource = (remote.updatedAt > 0 || remote.currentTime > 0 || remote.duration > 0) ? 'remote' : 'none';
      }
      // ② mediaId / fingerprint：本地非空否则远端
      const mediaId = local.mediaId || remote.mediaId;
      const fingerprint = local.fingerprint || remote.fingerprint;
      // ③ A-B 收藏段：按 id 去重并集（重复 id 保留较新 createdAt），startSec 升序封顶
      const segMap = {};
      const segIds = [];
      const feedSegs = function (list) {
        for (let i = 0; i < list.length; i++) {
          const s = list[i];
          const key = s.id || ('auto:' + i + ':' + s.startSec + ':' + s.endSec);
          if (segMap[key]) {
            if (s.createdAt > segMap[key].createdAt) segMap[key] = s;
          } else {
            segMap[key] = s;
            segIds.push(key);
          }
        }
      };
      feedSegs(local.abSegments);
      feedSegs(remote.abSegments);
      const abSegments = segIds.map(function (k) { return segMap[k]; })
        .sort(function (a, b) {
          return (a.startSec - b.startSec) || (a.createdAt - b.createdAt) ||
            (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
        })
        .slice(0, MAX_AB_SAVED_SEGMENTS);
      // ④ 跟读评分历史：按 scoredAt 去重并集（同刻保留高分），降序封顶
      const recMap = {};
      const feedRecs = function (list) {
        for (let i = 0; i < list.length; i++) {
          const r = list[i];
          const key = String(r.scoredAt);
          const prev = recMap[key];
          if (!prev || r.overallScore > prev.overallScore ||
            (r.overallScore === prev.overallScore && r.grade === 'S' && prev.grade !== 'S')) {
            recMap[key] = r;
          }
        }
      };
      feedRecs(local.shadowRecords);
      feedRecs(remote.shadowRecords);
      const shadowRecords = Object.keys(recMap)
        .map(function (k) { return recMap[k]; })
        .sort(function (a, b) { return (b.scoredAt - a.scoredAt) || (b.overallScore - a.overallScore); })
        .slice(0, MEDIA_SYNC_SHADOW_HISTORY_MAX);
      // ⑤ 校准配置：较新 calibratedAt 胜（同刻本地优先）
      let calibration = local.calibration;
      if (remote.calibration &&
        (!local.calibration || remote.calibration.calibratedAt > local.calibration.calibratedAt)) {
        calibration = remote.calibration;
      }
      return {
        schema: MEDIA_SYNC_PAYLOAD_SCHEMA,
        mediaId: mediaId,
        fingerprint: fingerprint,
        currentTime: currentTime,
        duration: duration,
        abSegments: abSegments,
        shadowRecords: shadowRecords,
        calibration: calibration,
        updatedAt: updatedAt,
        progressSource: progressSource,
      };
    } catch (_) {
      const empty = buildMediaSyncPayload(null);
      return Object.assign(empty, { progressSource: 'none' });
    }
  }

  /**
   * normalizeHubSyncStatus(raw)
   * 三舱同步状态胶囊状态归一化纯函数（v1.7.6 契约）：
   * 接受 GET_SYNC_STATUS 响应中的状态原语（大小写不敏感），白名单映射到四态类名：
   * 'synced'/'ok'/'done' → 'is-synced'；'syncing'/'pending' → 'is-syncing'；
   * 'offline_queued'/'queued'/'offline' → 'is-offline-queued'；'conflict' → 'is-conflict'；
   * 亦接受已是类名的输入（'is-synced' 等恒等回返）。未知/空/无响应（null/undefined）→ ''
   * （中性隐藏态，胶囊不渲染，避免对未配置同步用户误导）。
   * @returns {string} '' | 'is-synced' | 'is-syncing' | 'is-offline-queued' | 'is-conflict'
   */
  function normalizeHubSyncStatus(raw) {
    try {
      if (raw == null) return '';
      const s = String(raw).trim().toLowerCase();
      if (!s) return '';
      if (HUB_SYNC_BADGE_STATES.indexOf(s) >= 0) return s;
      if (s === 'synced' || s === 'ok' || s === 'done') return 'is-synced';
      if (s === 'syncing' || s === 'pending') return 'is-syncing';
      if (s === 'offline_queued' || s === 'offline-queued' || s === 'queued' || s === 'offline') {
        return 'is-offline-queued';
      }
      if (s === 'conflict') return 'is-conflict';
      return '';
    } catch (_) {
      return '';
    }
  }

  /**
   * hubSyncBadgeText(state) / hubSyncBadgeTitle(state)
   * 同步状态胶囊文案与悬浮提示纯函数（四态 + 中性态 ''；未知回退中性空文案）。
   */
  function hubSyncBadgeText(state) {
    switch (state) {
      case 'is-synced': return '☁️ 已同步';
      case 'is-syncing': return '🔄 同步中…';
      case 'is-offline-queued': return '⏳ 离线待同步';
      case 'is-conflict': return '⚠️ 同步冲突';
      default: return '';
    }
  }
  function hubSyncBadgeTitle(state) {
    switch (state) {
      case 'is-synced': return '本地学习数据已同步至云端（WebDAV）';
      case 'is-syncing': return '增量同步进行中，请稍候…';
      case 'is-offline-queued': return '当前离线：变更已入待同步队列，恢复联网后自动重试';
      case 'is-conflict': return '检测到多端并发冲突，请到扩展设置页解决';
      default: return '';
    }
  }

  // 句首词提取：取首个标点/空白前的片段，再于首个助词处截断（词干限 16 字符）
  function extractLeadingWord(sentence) {
    const s = String(sentence == null ? '' : sentence).replace(/\s+/g, ' ').trim();
    if (!s) return '';
    const chunk = (s.split(/[、。，．！？!?「」『』（）()\s]/)[0]) || '';
    if (!chunk) return '';
    const m = chunk.match(/^(.{1,16}?)(は|が|を|に|で|と|も|へ|の|から|まで|より)/);
    const stem = m ? m[1] : chunk;
    const cut = stem.slice(0, 16);
    return /^[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf々ー]+$/.test(cut) ? cut : '';
  }

  // Uint8Array → Base64（btoa 可用则分块转，否则内置编码器兜底）
  function bytesToBase64(bytes) {
    try {
      if (!bytes || !bytes.length) return '';
      if (typeof btoa === 'function') {
        let bin = '';
        const CH = 0x8000;
        for (let i = 0; i < bytes.length; i += CH) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + CH)));
        }
        return btoa(bin);
      }
      const TBL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
      let out = '';
      for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i];
        const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
        out += TBL[b0 >> 2] + TBL[((b0 & 3) << 4) | (b1 >> 4)];
        out += (i + 1 < bytes.length) ? TBL[((b1 & 15) << 2) | (b2 >> 6)] : '=';
        out += (i + 2 < bytes.length) ? TBL[b2 & 63] : '=';
      }
      return out;
    } catch (_) {
      return '';
    }
  }

  /**
   * buildAbSentenceFlashcard({ subtitleText, translationText, mediaTitle, startSec, endSec, wavBytes })
   * 裸句听力卡载荷组装纯函数：从 subtitleText 提取句首词作 word（提取失败回退
   * 【聴解】+ 前 12 字），translationText 缺省兜底 'A-B 选区原声听力卡'，
   * wavBytes 转 Base64 挂载 audioWavBase64（无 WAV 时为空串）。
   * @returns {{word, reading, romaji, meaning, sentence, sourceTitle, startSec, endSec,
   *            timestampSec, isAbLoopCard: true, audioWavBase64}}
   */
  function buildAbSentenceFlashcard(params) {
    const p = (params && typeof params === 'object') ? params : {};
    const sentence = String(p.subtitleText == null ? '' : p.subtitleText).replace(/\s+/g, ' ').trim();
    const translation = String(p.translationText == null ? '' : p.translationText).trim();
    const startSec = Math.max(0, Number(p.startSec) || 0);
    const endSec = Math.max(0, Number(p.endSec) || 0);
    const leading = extractLeadingWord(sentence);
    return {
      word: leading || ('【聴解】' + sentence.slice(0, 12)),
      reading: /^[\u3040-\u309fー]+$/.test(sentence) ? sentence : '',
      romaji: '',
      meaning: translation || 'A-B 选区原声听力卡',
      sentence: sentence,
      sourceTitle: String(p.mediaTitle == null ? '' : p.mediaTitle),
      startSec: startSec,
      endSec: endSec,
      timestampSec: startSec,
      isAbLoopCard: true,
      audioWavBase64: p.wavBytes ? bytesToBase64(p.wavBytes) : '',
    };
  }

  /**
   * formatHubReaderShortcutHint(action, value)
   * 三舱统一阅读器/播放器快捷键状态提示文案纯函数（PDF/ePub viewer.js 同名实现共享样式）：
   * 'zoom'/'zoom-in'/'zoom-out' → 🔍 缩放 N%；'font-size' → 🔤 字号 Npx；
   * 'theme' → 🌗 深色主题 / ☀️ 浅色主题；'rate' → ⏩ 倍速 Nx；其余 ⚙️ 透传。
   * @returns {string}
   */
  function formatHubReaderShortcutHint(action, value) {
    const act = String(action == null ? '' : action);
    const hasVal = !(value === null || value === undefined);
    if (act === 'zoom' || act === 'zoom-in' || act === 'zoom-out') {
      return '🔍 缩放 ' + Math.round(Number(hasVal ? value : 1) * 100) + '%';
    }
    if (act === 'font-size') {
      return '🔤 字号 ' + Math.round(Number(hasVal ? value : 17)) + 'px';
    }
    if (act === 'theme') {
      return String(value) === 'dark' ? '🌗 深色主题' : '☀️ 浅色主题';
    }
    if (act === 'rate') {
      return '⏩ 倍速 ' + (hasVal ? value : '1.0') + 'x';
    }
    return '⚙️ ' + act + (hasVal ? ' ' + value : '');
  }

  /**
   * showHubShortcutToast(text, hostDoc)
   * 三舱统一轻量快捷键状态气泡（.hub-shortcut-toast）：复用 #hub-shortcut-toast 元素，
   * 写入文案后加 .show，1.4s 后自动淡出。无 DOM 环境返回 ''。
   * @returns {string} 已展示的文案
   */
  function showHubShortcutToast(text, hostDoc) {
    try {
      const d = hostDoc || (typeof document !== 'undefined' ? document : null);
      if (!d || !d.body || typeof d.createElement !== 'function') return '';
      let toast = null;
      try { toast = d.getElementById('hub-shortcut-toast'); } catch (_) { toast = null; }
      if (!toast) {
        toast = d.createElement('div');
        toast.id = 'hub-shortcut-toast';
        toast.className = 'hub-shortcut-toast';
        d.body.appendChild(toast);
      }
      toast.textContent = String(text == null ? '' : text);
      if (toast.classList && typeof toast.classList.add === 'function') toast.classList.add('show');
      try {
        if (typeof setTimeout === 'function') {
          setTimeout(function () {
            try { if (toast && toast.classList) toast.classList.remove('show'); } catch (_) {}
          }, 1400);
        }
      } catch (_) {}
      return toast.textContent;
    } catch (_) {
      return '';
    }
  }

  // 倍速数值 → select option value / 徽标文案（1 → '1.0'，1.25 → '1.25'）
  function formatRateValue(r) {
    const n = Number(r);
    if (!isFinite(n) || n <= 0) return '1.0';
    return Math.abs(n - Math.round(n)) < 1e-9 ? n.toFixed(1) : String(n);
  }

  // 高采样率声道线性插值降采样至 16kHz（导出 WAV 用；≤16kHz 原样返回）
  function downsampleChannelTo16k(samples, srcRate) {
    const src = (samples && typeof samples.length === 'number') ? samples : null;
    const rate = Number(srcRate) || 0;
    if (!src || !src.length) return { samples: new Float32Array(0), sampleRate: 16000 };
    if (rate <= 16000) return { samples: src, sampleRate: rate > 0 ? rate : 16000 };
    const ratio = rate / 16000;
    const outLen = Math.max(1, Math.floor(src.length / ratio));
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(src.length - 1, i0 + 1);
      const frac = pos - i0;
      out[i] = (src[i0] || 0) * (1 - frac) + (src[i1] || 0) * frac;
    }
    return { samples: out, sampleRate: 16000 };
  }

  // —— 三大学习舱统一导航壳层（Universal Learning Hub，v1.6.6 Round 16 冻结协议契约 5）——

  /**
   * renderUniversalHubNav(activeModule = 'media')
   * 生成三舱顶部统一导航条 HTML 字符串（class="universal-hub-nav"）：
   * 左侧品牌「📚 本地沉浸学习中心」，右侧 🎬 media / 📄 pdf / 📖 epub 胶囊切换链接，
   * 当前激活项带 .hub-nav-item.active 高亮。相对路径对 src/<module>/*.html 三舱通用。
   */
  function renderUniversalHubNav(activeModule) {
    const act = String(activeModule || 'media');
    const item = function (mod, href, label) {
      return '<a href="' + href + '" class="hub-nav-item' + (act === mod ? ' active' : '') +
        '" data-hub="' + mod + '">' + label + '</a>';
    };
    return '<nav id="universal-hub-nav" class="universal-hub-nav" aria-label="本地学习中心导航">' +
      '<span class="hub-nav-brand">📚 本地沉浸学习中心</span>' +
      '<span class="hub-nav-links">' +
      item('media', '../media/player.html', '🎬 影音与播客舱') +
      item('pdf', '../pdf/viewer.html', '📄 PDF 阅读舱') +
      item('epub', '../epub/viewer.html', '📖 ePub 电子书舱') +
      '</span>' +
      '<span class="hub-nav-hint">Alt+1 / 2 / 3 快速切舱</span>' +
      '</nav>';
  }

  // 统一导航深色剧院胶囊样式（player.css 同款静态规则；pdf/epub 舱由 viewer.js 注入本串）
  const HUB_NAV_CSS =
    '.universal-hub-nav{display:flex;align-items:center;gap:12px;padding:8px 16px;' +
    'background:linear-gradient(90deg,rgba(15,23,42,0.97),rgba(30,41,59,0.92));' +
    'border-bottom:1px solid #2c3a52;flex:none;box-sizing:border-box;width:100%;}' +
    '.universal-hub-nav .hub-nav-brand{font-size:13.5px;font-weight:700;color:#e2e8f0;' +
    'letter-spacing:.3px;white-space:nowrap;}' +
    '.universal-hub-nav .hub-nav-links{display:flex;gap:8px;flex-wrap:wrap;}' +
    '.universal-hub-nav .hub-nav-item{all:unset;box-sizing:border-box;cursor:pointer;' +
    'padding:4px 12px;font-size:12.5px;color:#94a3b8;background:rgba(30,41,59,0.85);' +
    'border:1px solid #2c3a52;border-radius:999px;transition:background .15s,color .15s,' +
    'border-color .15s;white-space:nowrap;}' +
    '.universal-hub-nav .hub-nav-item:hover{color:#e2e8f0;border-color:#3d4f70;' +
    'background:#26334a;}' +
    '.universal-hub-nav .hub-nav-item.active{color:#bae6fd;border-color:#38bdf8;' +
    'background:rgba(56,189,248,0.14);font-weight:600;}' +
    '.universal-hub-nav .hub-nav-hint{margin-left:auto;font-size:11px;color:#64748b;' +
    'white-space:nowrap;}';

  /**
   * mountUniversalHubNav(activeModule)
   * 将统一导航挂载到当前页面（幂等）：#universal-hub-nav 存在则整元素替换，
   * 否则插入 body 顶部。扩展页面（pdf/epub viewer）与影音舱 autoInit 共用。
   * @returns {string} 渲染的导航 HTML（无 DOM 环境返回 ''）
   */
  function mountUniversalHubNav(activeModule) {
    try {
      const d = typeof document !== 'undefined' ? document : null;
      if (!d) return '';
      const html = renderUniversalHubNav(activeModule);
      let nav = null;
      try { nav = d.getElementById('universal-hub-nav'); } catch (_) { nav = null; }
      if (nav && typeof nav.outerHTML === 'string') {
        try { nav.outerHTML = html; return html; } catch (_) {}
      }
      try {
        if (d.body && typeof d.body.insertAdjacentHTML === 'function') {
          d.body.insertAdjacentHTML('afterbegin', html);
          return html;
        }
      } catch (_) {}
      return html;
    } catch (_) { return ''; }
  }

  /**
   * hasHubNavCssLink(doc)
   * v1.6.7（Round 17 分工B）：检测当前页面是否已通过
   * <link rel="stylesheet" href="../common/hub-nav.css"> 规范引入三舱公共导航样式。
   * 命中时 pdf/epub viewer.js 跳过动态 <style id="jp-hub-nav-style"> 注入，
   * 消除样式双处维护（player.css 冗余块已同步收拢至 ../common/hub-nav.css）。
   * @returns {boolean}
   */
  function hasHubNavCssLink(doc) {
    try {
      const d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d || typeof d.querySelectorAll !== 'function') return false;
      const links = d.querySelectorAll('link[rel="stylesheet"]');
      if (!links || typeof links.length !== 'number') return false;
      for (let i = 0; i < links.length; i++) {
        const lk = links[i];
        if (!lk) continue;
        const attr = typeof lk.getAttribute === 'function' ? lk.getAttribute('href') : '';
        const href = String(attr || lk.href || '');
        if (href.indexOf('hub-nav.css') >= 0) return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  /**
   * sliceCueFromAudioBuffer(audioBuffer, cue, opts)
   * 纯函数：从已解码的 AudioBuffer（{ sampleRate, getChannelData(ch) }）精确裁切字幕行
   * [startTime, endTime] 的 16-bit PCM WAV DataURL（经 __JP_VIDEO_KIT__.sliceAudioBufferToWavDataUrl）。
   * @returns {{ok:boolean, dataUrl?:string, durationMs?:number, reason?:string}}
   */
  function sliceCueFromAudioBuffer(audioBuffer, cue, opts) {
    try {
      const o = opts || {};
      const kit = o.kit || (global.__JP_VIDEO_KIT__ || null);
      if (!kit || typeof kit.sliceAudioBufferToWavDataUrl !== 'function') {
        return { ok: false, reason: 'NO_KIT' };
      }
      if (!audioBuffer || typeof audioBuffer.getChannelData !== 'function' || !cue) {
        return { ok: false, reason: 'INVALID_BUFFER' };
      }
      const sr = Number(audioBuffer.sampleRate);
      if (!isFinite(sr) || sr <= 0) return { ok: false, reason: 'INVALID_BUFFER' };
      const start = Math.max(0, Number(cue.startTime) || 0);
      const end = Number(cue.endTime);
      const dur = isFinite(end) && end > start ? end - start : 0;
      if (dur <= 0) return { ok: false, reason: 'INVALID_CUE' };
      const ch0 = audioBuffer.getChannelData(0);
      const dataUrl = kit.sliceAudioBufferToWavDataUrl(ch0, sr, start, Math.min(dur, 5), o.targetSampleRate || 16000);
      if (!dataUrl) return { ok: false, reason: 'SLICE_FAILED' };
      return { ok: true, dataUrl: dataUrl, durationMs: Math.round(Math.min(dur, 5) * 1000) };
    } catch (_) {
      return { ok: false, reason: 'SLICE_FAILED' };
    }
  }

  // —— 控制器：initLocalMediaPlayer(env) ——

  /**
   * initLocalMediaPlayer(env)
   * env: { document, window, kit, sendMessage }（缺省回落真实全局，供 Node 沙箱注入桩）。
   * 返回控制器（loadMediaFile / loadSubtitleText / handleTimeUpdate / toggleAbLoop /
   * captureCurrentCueAudio / seekToCue / setSpeed / state）。
   */
  function initLocalMediaPlayer(env) {
    const E = env || {};
    const doc = E.document || (typeof document !== 'undefined' ? document : null);
    const win = E.window || (typeof window !== 'undefined' ? window : global);
    const kit = E.kit || (global.__JP_VIDEO_KIT__ || null);
    const sendMsg = E.sendMessage || function (msg) {
      try { return chrome.runtime.sendMessage(msg); } catch (_) { return Promise.resolve(null); }
    };
    if (!doc) return null;

    const $ = function (id) { try { return doc.getElementById(id) || null; } catch (_) { return null; } };
    const els = {
      player: $('media-player'),
      list: $('subtitle-timeline-list'),
      stage: $('current-subtitle-stage'),
      status: $('media-status'),
      wave: $('wave-canvas'),
      abBtn: $('btn-ab-loop'),
      capBtn: $('btn-capture-current'),
      drop: $('drop-zone'),
      fileInput: $('input-media-file'),
      subInput: $('input-sub-file'),
      subLabel: $('btn-pick-sub'),
      mediaLabel: $('btn-pick-media'),
      speedBtns: [$('btn-speed-075'), $('btn-speed-100'), $('btn-speed-125')],
      // v1.6.7：多集播放列表（Playlist Drawer）元素（缺失时全部防御式降级）
      importBtn: $('btn-import-playlist'),
      playlistInput: $('input-playlist-files'),
      prevBtn: $('btn-prev-track'),
      nextBtn: $('btn-next-track'),
      togglePlaylistBtn: $('btn-toggle-playlist'),
      playlistBadge: $('playlist-count-badge'),
      drawer: $('playlist-drawer'),
      autonextToggle: $('playlist-autonext-toggle'),
      clearBtn: $('btn-clear-playlist'),
      closePlaylistBtn: $('btn-close-playlist'),
      playlistList: $('playlist-items'),
      // v1.6.8：常驻倍速胶囊 / 字幕样式浮层 / A-B 导出 / 异名字幕重绑（缺失时防御式降级）
      playbackRateSelect: $('playback-rate-select'),
      playbackRateBadge: $('playback-rate-badge'),
      subtitleStyleBtn: $('btn-subtitle-style'),
      subtitleStylePopover: $('subtitle-style-popover'),
      subFontSizeSlider: $('sub-font-size-slider'),
      subFontSizeValue: $('sub-font-size-value'),
      subBgOpacitySlider: $('sub-bg-opacity-slider'),
      subBgOpacityValue: $('sub-bg-opacity-value'),
      subOffsetSlider: $('sub-offset-slider'),
      subOffsetValue: $('sub-offset-value'),
      subSwapBilingual: $('sub-swap-bilingual'),
      exportAbWavBtn: $('btn-export-ab-wav'),
      saveAbCardBtn: $('btn-save-ab-card'),
      rebindSubtitleInput: $('rebind-subtitle-input'),
      // v1.6.9：时间轴偏移 / 双字幕同屏 / 最近播放历史（缺失时防御式降级）
      subtitleOffsetSlider: $('subtitle-offset-slider'),
      subtitleOffsetMinus: $('subtitle-offset-minus'),
      subtitleOffsetPlus: $('subtitle-offset-plus'),
      subtitleOffsetReset: $('subtitle-offset-reset'),
      subtitleOffsetValue: $('subtitle-offset-value'),
      dualSubtitleToggle: $('dual-subtitle-toggle'),
      subtitleOverlay: $('subtitle-overlay'),
      secondarySubtitleInput: $('secondary-subtitle-input'),
      loadSecondarySubtitleBtn: $('load-secondary-subtitle-btn'),
      playlistTabCurrent: $('playlist-tab-current'),
      playlistTabRecent: $('playlist-tab-recent'),
      recentMediaList: $('recent-media-list'),
      clearRecentMediaBtn: $('clear-recent-media-btn'),
      // v1.7.0：多音轨切换下拉 / 快捷键速查按钮与浮层（缺失时防御式降级）
      audioTrackSelect: $('audio-track-select'),
      mediaShortcutsBtn: $('media-shortcuts-btn'),
      mediaShortcutsModal: $('media-shortcuts-modal'),
      // v1.7.1：A-B 选区保存/导出 / 快捷键自定义重映射面板（缺失时防御式降级）
      abSaveSegmentBtn: $('ab-save-segment-btn'),
      abExportBtn: $('ab-export-btn'),
      abExportStatus: $('ab-export-status'),
      mediaShortcutsCustomList: $('media-shortcuts-custom-list'),
      mediaShortcutsResetBtn: $('media-shortcuts-reset-btn'),
      // v1.7.2：A-B 选区 WAV 合成导出 / 快捷键配置包导入导出按钮（缺失时防御式降级）
      abExportWavBtn: $('ab-export-wav-btn'),
      mediaShortcutsExportBtn: $('media-shortcuts-export-btn'),
      mediaShortcutsImportBtn: $('media-shortcuts-import-btn'),
      // v1.7.3：A-B 收集册 ZIP 打包按钮 / 副字幕卡拉OK独立偏移控件（缺失时防御式降级）
      abExportZipBtn: $('ab-export-zip-btn'),
      subKaraokeOffsetInput: $('sub-karaoke-offset-input'),
      subKaraokeOffsetValue: $('sub-karaoke-offset-value'),
      subKaraokeOffsetResetBtn: $('sub-karaoke-offset-reset-btn'),
      // v1.7.4：A-B 波形可视化面板 / 副字幕卡拉OK时序条（缺失时防御式降级）
      abWaveformPanel: $('ab-waveform-panel'),
      abWaveformCanvas: $('ab-waveform-canvas'),
      abWaveformToggleBtn: $('ab-waveform-toggle-btn'),
      abWaveformMeta: $('ab-waveform-meta'),
      subKaraokeTimelineBar: $('sub-karaoke-timeline-bar'),
      // v1.7.5：跟读录音按钮 / 评分结果徽章 / 原声-跟读双轨重叠画布（缺失时防御式降级）
      mediaShadowRecordBtn: $('media-shadow-record-btn'),
      mediaShadowScoreBadge: $('media-shadow-score-badge'),
      abShadowOverlayCanvas: $('ab-shadow-overlay-canvas'),
      // v1.7.6：底噪校准按钮与状态提示 / 三舱同步状态胶囊（缺失时防御式降级）
      mediaShadowCalibrateBtn: $('media-shadow-calibrate-btn'),
      mediaShadowCalibrateStatus: $('media-shadow-calibrate-status'),
      hubSyncBadge: $('hub-sync-badge'),
      // v1.7.7：莫拉音调核可视化条 / 节奏停顿徽章 / 底噪校准档案选择器与重校准提醒（缺失时防御式降级）
      shadowMoraPitchStrip: $('shadow-mora-pitch-strip'),
      shadowRhythmMetrics: $('shadow-rhythm-metrics'),
      shadowNoiseProfileSelect: $('shadow-noise-profile-select'),
      shadowRecalHint: $('shadow-recal-hint'),
      // v1.7.8：连读语调自然度徽章 / 多次跟读趋势微折线 / 帧池复用性能角标（缺失时防御式降级）
      shadowSandhiIntonationBadge: $('shadow-sandhi-intonation-badge'),
      shadowAttemptSparkline: $('shadow-attempt-sparkline'),
      shadowFramePoolStat: $('shadow-frame-pool-stat'),
      // v1.7.9：听感校准状态胶囊 / 跨句韵律连贯量表 / 帧池自适应压力角标（缺失时防御式降级）
      shadowVoiceCalibrationPill: $('shadow-voice-calibration-pill'),
      shadowProsodyContinuityMeter: $('shadow-prosody-continuity-meter'),
      shadowPoolAdaptiveBadge: $('shadow-pool-adaptive-badge'),
    };
    if (!els.player) return null;

    const state = {
      cues: [],
      rowEls: [],
      audioBuffer: null,
      audioBufferName: '',
      objectUrl: '',
      abLoop: false,
      activeCueIndex: -1,
      captureBusy: false,
      speed: 1,
      loopJumps: 0,
      decodeBusy: false,
      // v1.6.6：显式 A-B 区间（波形拖拽设置，active 时优先于单句锚点循环）
      abPoints: { pointA: 0, pointB: 0, active: false },
      // v1.6.6：断点续听记忆（jpMediaProgress）
      mediaFileName: '',
      progressMap: {},
      lastProgressSaveAt: 0,
      // v1.6.6：波形拖拽进行中的手柄（'start' | 'end' | 'range' | null）
      waveDragType: null,
      // v1.6.7：多集播放列表状态机（createPlaylistState 形状）与抽屉开合
      playlist: createPlaylistState([], { autoNext: true }),
      playlistOpen: false,
      // v1.6.8：字幕样式与倍速偏好（jpMediaSubtitleStyle 钳制后形态）
      subtitleStyle: normalizeSubtitleStyleConfig(),
      subtitleStyleOpen: false,
      // v1.6.8：播放列表拖拽中来源索引 / 重绑目标索引 / 导出忙标记
      playlistDragIndex: -1,
      rebindTargetIndex: -1,
      abExportBusy: false,
      // v1.6.9：副字幕（双字幕同屏）/ 主副对齐缓存 / 最近播放 LRU / 抽屉页签
      secondaryCues: [],
      dualAlign: [],
      recentHistory: [],
      recentTab: 'current',
      overlayPrimEl: null,
      overlaySecEl: null,
      // v1.7.0：多音轨归一化列表 / 语言偏好记忆 / 快捷键速查浮层开合
      audioTracks: [],
      preferredAudioLang: 'ja',
      shortcutsModalOpen: false,
      // v1.7.1：A-B 选区收集册（jpMediaAbSavedSegments）/ 快捷键自定义原始映射与合并结果
      abSavedSegments: [],
      customShortcuts: {},
      customShortcutBindings: null,
      // v1.7.2：主/副双轨卡拉OK同步逐字高亮开关（jpMediaDualKaraokeEnabled，默认 true）
      // 与副字幕卡拉OK可用性缓存（loadSecondarySubtitleText 时计算，避免渲染周期全量扫描）
      dualKaraokeEnabled: true,
      hasSecondaryKaraoke: false,
      // v1.7.3：副字幕卡拉OK独立时序偏移（jpMediaSubKaraokeOffsetMs，[-5000,5000] ms，默认 0）
      subKaraokeOffsetMs: 0,
      // v1.7.4：A-B 波形可视化面板显隐 / 最近一次 snapAbSegmentToVoiceBounds 结果缓存
      abWaveformVisible: false,
      lastAbSnapResult: null,
      // v1.7.5：跟读录音与自动评分状态（session 级，无持久化）
      shadowRecording: false,
      shadowSource: '',            // 'mic' | 'injected' | 'sim' | ''
      shadowRecordStartAt: 0,
      shadowUserSamples: null,     // 评分/渲染用 PCM（Float32Array，注入或采集后填充）
      shadowSampleRate: 0,
      shadowScore: null,           // 最近一次 computeShadowingPitchMatch 结果
      shadowStream: null,
      shadowAudioCtx: null,
      shadowAudioCtxSampleRate: 0,
      shadowProcessor: null,
      shadowChunks: [],
      // v1.7.6：OBS-25-1 底噪校准状态（最近一次 calibrateShadowNoiseFloor 结果，持久化
      // jpMediaShadowCalibration）/ 同步胶囊当前状态类 / 最近一次媒体同步出站载荷缓存
      shadowNoiseFloorCalibration: null,
      hubSyncStatus: '',
      mediaSyncOutbox: null,
      // v1.7.7：最近一次莫拉对齐/音调核评测/节奏分析结果（评分链路写入，随同步载荷出站）
      shadowMoraAlignment: null,
      shadowMoraKernelEval: null,
      shadowRhythm: null,
      // v1.7.7：多环境底噪校准档案（jpMediaShadowNoiseProfile 持久化回灌缓存）
      shadowNoiseProfileStore: null,
      // v1.7.8：最近一次连读音变评测结果 / 尝试历史回灌缓存（jpMediaShadowAttemptHistory）/
      // 帧缓冲池运行态（确定性池预算诊断：容量与空闲缓冲数）
      shadowSandhiEval: null,
      shadowAttemptHistory: null,
      shadowFramePool: { capacity: SHADOW_FRAME_POOL_MAX_BUFFERS, freeBufferCount: SHADOW_FRAME_POOL_MAX_BUFFERS },
      // v1.7.9：听感校准档案回灌缓存（jpMediaVoiceCalibrationProfile）/ 跨句韵律指标滑动
      // 窗口（会话内累计，每句 { pauseRatio, pitchResetDeltaSt, mps }，cap 10）/ 最近一次
      // 跨句韵律连贯评测结果（同步载荷挂载 prosodyContinuityScore）
      voiceCalibrationProfile: null,
      sentenceMetricsWindow: [],
      shadowProsodyEval: null,
    };

    function setStatusText(t) {
      try { if (els.status) els.status.textContent = String(t == null ? '' : t); } catch (_) {}
    }

    function updateStage(cue) {
      try {
        if (els.stage && cue) {
          els.stage.textContent = String(cue.text || '');
          els.stage.dataset.startTime = String(cue.startTime);
          els.stage.dataset.endTime = String(cue.endTime);
        }
      } catch (_) {}
    }

    function renderTimeline() {
      if (!els.list) return state.cues.length;
      try { els.list.innerHTML = ''; } catch (_) {}
      state.rowEls = [];
      for (let i = 0; i < state.cues.length; i++) {
        const c = state.cues[i];
        const row = doc.createElement('div');
        row.className = 'sub-row';
        row.dataset.idx = String(i);
        const t = doc.createElement('span');
        t.className = 'sub-time';
        t.textContent = fmtTime(c.startTime);
        const tx = doc.createElement('span');
        tx.className = 'sub-text';
        tx.textContent = String(c.text || '');
        row.appendChild(t);
        row.appendChild(tx);
        try { els.list.appendChild(row); } catch (_) {}
        state.rowEls.push(row);
      }
      return state.cues.length;
    }

    function highlightActiveCue(idx) {
      try {
        for (let i = 0; i < state.rowEls.length; i++) {
          const row = state.rowEls[i];
          if (!row) continue;
          row.classList.toggle('jp-sub-active', i === idx);
          if (i === idx && typeof row.scrollIntoView === 'function') {
            row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }
      } catch (_) {}
    }

    // 波形（解码成功时）：降采样峰值绘制，无 canvas/2d 环境静默跳过
    function drawWaveform(audioBuffer) {
      try {
        if (!els.wave || typeof els.wave.getContext !== 'function' || !audioBuffer) return;
        const ctx2d = els.wave.getContext('2d');
        if (!ctx2d || typeof ctx2d.clearRect !== 'function') return;
        const w = Number(els.wave.width) || 600;
        const h = Number(els.wave.height) || 64;
        const ch = audioBuffer.getChannelData(0);
        const step = Math.max(1, Math.floor(ch.length / w));
        ctx2d.clearRect(0, 0, w, h);
        ctx2d.fillStyle = 'rgba(56, 189, 248, 0.55)';
        for (let x = 0; x < w; x++) {
          let peak = 0;
          const base = x * step;
          for (let i = 0; i < step; i += 8) {
            const v = Math.abs(ch[base + i] || 0);
            if (v > peak) peak = v;
          }
          const bar = Math.max(1, Math.round(peak * (h / 2)));
          ctx2d.fillRect(x, h / 2 - bar, 1, bar * 2);
        }
        drawWaveAbHandles(ctx2d, w, h);
      } catch (_) {}
    }

    // v1.6.6：波形上绘制 A/B 两个可视拖拽手柄（#38bdf8 / #f59e0b 竖线标记）
    function drawWaveAbHandles(ctx2d, w, h) {
      try {
        if (!ctx2d || typeof ctx2d.fillRect !== 'function') return;
        const ab = state.abPoints;
        if (!ab || !ab.active) return;
        const dur = Number(els.player.duration) ||
          (state.audioBuffer && Number(state.audioBuffer.duration)) || 0;
        if (!isFinite(dur) || dur <= 0) return;
        const width = Number(w) || Number(els.wave && els.wave.width) || 600;
        const pxPerSec = width / dur;
        ctx2d.fillStyle = '#38bdf8'; // A 手柄
        ctx2d.fillRect(Math.round(ab.pointA * pxPerSec), 0, 2, Number(h) || 64);
        ctx2d.fillStyle = '#f59e0b'; // B 手柄
        ctx2d.fillRect(Math.round(ab.pointB * pxPerSec), 0, 2, Number(h) || 64);
      } catch (_) {}
    }

    // v1.6.6：波形 A-B 拖拽处理（mousedown/mousemove 接线与单测共用同一入口）
    function handleWaveDrag(dragType, clientX) {
      try {
        const dt = String(dragType || '');
        if (dt !== 'start' && dt !== 'end' && dt !== 'range') {
          return { pointA: 0, pointB: 0, active: false };
        }
        const dur = Number(els.player.duration) ||
          (state.audioBuffer && Number(state.audioBuffer.duration)) || 0;
        if (!isFinite(dur) || dur <= 0) {
          return { pointA: 0, pointB: 0, active: false };
        }
        const w = Number(els.wave && els.wave.width) || 600;
        const next = computeWaveformAbDrag(w, dur, dt, clientX, state.abPoints);
        if (next && next.active) {
          state.abPoints = { pointA: next.pointA, pointB: next.pointB, active: true };
          const ctx2d = (els.wave && typeof els.wave.getContext === 'function') ? els.wave.getContext('2d') : null;
          if (ctx2d) drawWaveAbHandles(ctx2d, w, Number(els.wave && els.wave.height) || 64);
          if (state.abLoop) {
            setStatusText('🔁 A-B 区间 ' + fmtTime(next.pointA) + ' ~ ' + fmtTime(next.pointB));
          }
        }
        return next;
      } catch (_) {
        return { pointA: 0, pointB: 0, active: false };
      }
    }

    // 本地 blob: 媒体解码全量 PCM（供无损切片与波形；失败静默——播放/字幕不受影响）
    function decodeBufferForWave(url, name) {
      try {
        if (state.decodeBusy) return;
        const AC = win && (win.AudioContext || win.webkitAudioContext);
        if (!AC || typeof fetch !== 'function') return;
        state.decodeBusy = true;
        Promise.resolve()
          .then(function () { return fetch(url); })
          .then(function (res) {
            if (!res || !res.ok) throw new Error('fetch failed');
            return res.arrayBuffer();
          })
          .then(function (buf) {
            const ctx = new AC();
            return new Promise(function (resolve, reject) {
              let settled = false;
              try {
                const p = ctx.decodeAudioData(buf, function (a) { if (!settled) { settled = true; resolve(a); } },
                  function (e) { if (!settled) { settled = true; reject(e || new Error('decode failed')); } });
                if (p && typeof p.then === 'function') p.then(function (a) { if (!settled) { settled = true; resolve(a); } },
                  function (e) { if (!settled) { settled = true; reject(e || new Error('decode failed')); } });
              } catch (e) { if (!settled) { settled = true; reject(e); } }
            }).then(function (audio) { try { ctx.close(); } catch (_) {} return audio; }, function (e) { try { ctx.close(); } catch (_) {} throw e; });
          })
          .then(function (audio) {
            state.audioBuffer = audio;
            state.audioBufferName = name || '';
            drawWaveform(audio);
            // v1.7.4：波形可视化面板可见时解码完成即自动重绘（否则留待展开时绘制）
            try { if (state.abWaveformVisible) renderAbWaveformView(); } catch (_) {}
            setStatusText('🎬 已解码音频（无损原声切片就绪）· ' + state.cues.length + ' 条字幕');
          })
          .catch(function () {
            state.audioBuffer = null;
            setStatusText('⚠️ 音频解码暂不可用（原声切片降级，播放与字幕不受影响）');
          })
          .then(function () { state.decodeBusy = false; });
      } catch (_) {
        state.decodeBusy = false;
      }
    }

    // —— v1.6.6 断点续听：进度持久化与同名媒体恢复 ——

    // 当前播放现场 → saveMediaProgress（内存 map 合入 + chrome.storage 回写）
    function persistCurrentProgress() {
      try {
        const name = state.mediaFileName;
        if (!name) return { ok: false, reason: 'NO_MEDIA' };
        const ab = state.abPoints;
        const rec = {
          fileName: name,
          currentTime: Number(els.player.currentTime) || 0,
          duration: Number(els.player.duration) || 0,
          pointA: ab && ab.active ? ab.pointA : null,
          pointB: ab && ab.active ? ab.pointB : null,
          playbackRate: Number(els.player.playbackRate) || 1,
          subtitleCount: state.cues.length,
          updatedAt: Date.now(),
        };
        const res = saveMediaProgress(name, rec, state.progressMap);
        if (res && res.ok && res.map) state.progressMap = res.map;
        return res;
      } catch (_) {
        return { ok: false, reason: 'PERSIST_FAILED' };
      }
    }

    // 同名媒体重新拖入 → 自动恢复 currentTime / playbackRate / A-B 区间
    function restoreMediaProgress(name) {
      try {
        const key = String(name || '');
        if (!key) return Promise.resolve({ ok: false, reason: 'NO_FILE_NAME' });
        const hasMem = state.progressMap && Object.keys(state.progressMap).length > 0;
        return Promise.resolve(loadMediaProgress(key, hasMem ? state.progressMap : undefined))
          .then(function (res) {
            const rec = (res && res.ok && res.record) || null;
            if (!rec) return res;
            try {
              const ct = Number(rec.currentTime);
              if (isFinite(ct) && ct > 0) els.player.currentTime = ct;
            } catch (_) {}
            try {
              const rate = Number(rec.playbackRate);
              if (isFinite(rate) && rate > 0) {
                els.player.playbackRate = rate;
                state.speed = rate;
              }
            } catch (_) {}
            try {
              const pa = Number(rec.pointA);
              const pb = Number(rec.pointB);
              if (isFinite(pa) && isFinite(pb) && pb > pa) {
                state.abPoints = { pointA: pa, pointB: pb, active: true };
                drawWaveform(state.audioBuffer); // 重绘含手柄
              }
            } catch (_) {}
            setStatusText('⏱️ 已恢复上次学习进度');
            return { ok: true, record: rec, restored: true };
          });
      } catch (_) {
        return Promise.resolve({ ok: false, reason: 'RESTORE_FAILED' });
      }
    }

    function loadMediaFile(file) {
      try {
        if (!file) return { ok: false, reason: 'NO_FILE' };
        const URLc = win && win.URL ? win.URL : (typeof URL !== 'undefined' ? URL : null);
        if (!URLc || typeof URLc.createObjectURL !== 'function') return { ok: false, reason: 'NO_BLOB_SUPPORT' };
        if (state.objectUrl) { try { URLc.revokeObjectURL(state.objectUrl); } catch (_) {} }
        const url = URLc.createObjectURL(file);
        state.objectUrl = url;
        try { els.player.src = url; } catch (_) {}
        const name = String(file.name || '本地媒体');
        state.mediaFileName = name;
        setStatusText('📂 已加载 ' + name + (state.cues.length ? ' · ' + state.cues.length + ' 条字幕' : '，可继续导入字幕'));
        recordCurrentMediaPlay({ lastPositionSec: 0 }); // v1.6.9：装载即写入最近播放 LRU
        decodeBufferForWave(url, name);
        restoreMediaProgress(name); // 异步恢复，不阻塞装载
        return { ok: true, url: url, name: name };
      } catch (_) {
        return { ok: false, reason: 'LOAD_FAILED' };
      }
    }

    function loadSubtitleText(rawText) {
      try {
        if (!kit || typeof kit.parseSubtitleText !== 'function') return { ok: false, reason: 'NO_KIT' };
        const raw = String(rawText == null ? '' : rawText);
        // v1.7.0：ASS/SSA 定位标签清洗前预提取 + Dialogue 行预归一化（裸 .ass 亦可装载）
        const assTags = extractAssCueTagMap(raw);
        let cues = [];
        try { cues = kit.parseSubtitleText(normalizeAssTextForParsing(raw)) || []; } catch (_) { cues = []; }
        if (!cues.length) return { ok: false, reason: 'NO_CUES' };
        // v1.7.0：ASS/SSA 定位标签解析接入装载管线（cue.text 清洗 + assPreset 元数据）
        // v1.7.1：卡拉OK音节数据同步回填（cue.karaoke → #subtitle-overlay 逐字高亮渲染）
        state.cues = cues.map(function (c, i) {
          const enriched = enrichCueAssMeta(c);
          const tag = findAssTagForCue(assTags, enriched.startTime);
          if (tag) {
            enriched.assAlignment = tag.alignment;
            enriched.assPreset = tag.positionPreset;
            enriched.assPos = tag.customPos;
            if (tag.karaoke && tag.karaoke.hasKaraoke) enriched.karaoke = tag.karaoke;
          }
          return enriched;
        });
        state.activeCueIndex = -1;
        refreshDualAlignment();
        renderTimeline();
        setStatusText('📜 已加载 ' + cues.length + ' 条字幕' + (state.objectUrl ? ' · 拖入媒体即可开学' : '，可继续导入媒体'));
        if (state.audioBuffer) setStatusText('🎬 已解码音频（无损原声切片就绪）· ' + cues.length + ' 条字幕');
        return { ok: true, count: cues.length };
      } catch (_) {
        return { ok: false, reason: 'PARSE_FAILED' };
      }
    }

    function setSpeed(rate) {
      let r = Number(rate);
      if (!isFinite(r) || r <= 0) r = 1;
      if (r < 0.25) r = 0.25;
      if (r > 4) r = 4;
      try { els.player.playbackRate = r; } catch (_) {}
      state.speed = r;
      setStatusText('⏩ 倍速 ' + r + 'x');
      return r;
    }

    function toggleAbLoop() {
      state.abLoop = !state.abLoop;
      try { if (els.abBtn) els.abBtn.classList.toggle('jp-ab-on', state.abLoop); } catch (_) {}
      setStatusText(state.abLoop ? '🔁 单句循环已开启' : '🔁 单句循环已关闭');
      return state.abLoop;
    }

    function seekToCue(idx) {
      const cue = state.cues[Number(idx)];
      if (!cue) return null;
      try { els.player.currentTime = cue.startTime; } catch (_) {}
      state.activeCueIndex = Number(idx);
      updateStage(cue);
      return cue.startTime;
    }

    // timeupdate 主循环：二分定位当前句 → 高亮/滚动/大字舞台 → AB 循环边界回跳
    // v1.6.6：显式 A-B 区间（波形拖拽）优先于单句锚点；断点续听节流持久化（≥3s 一次）
    function handleTimeUpdate(tSec) {
      const t = Number(tSec);
      if (!isFinite(t)) return null;
      const idx = findCueIndexAt(state.cues, t);
      state.activeCueIndex = idx;
      if (idx >= 0) {
        highlightActiveCue(idx);
        updateStage(state.cues[idx]);
      }
      // v1.6.9：双字幕同屏分层渲染（副字幕 + 时间轴偏移均在此层生效）
      renderSubtitleOverlay(t);
      // v1.7.5：副字幕卡拉OK时序条双轨光标跟随播放进度（防御式，无条/无副字幕静默）
      try { updateSubKaraokeCursors(); } catch (_) {}
      const ab = state.abPoints;
      if (state.abLoop && ab && ab.active && isFinite(Number(ab.pointB)) && t >= Number(ab.pointB)) {
        try { els.player.currentTime = Number(ab.pointA) || 0; } catch (_) {}
        state.loopJumps++;
        persistCurrentProgress();
        return { cue: null, looped: true, jumpedTo: Number(ab.pointA) || 0, abRange: true };
      }
      const anchorIdx = lastCueBefore(state.cues, t);
      const anchor = anchorIdx >= 0 ? state.cues[anchorIdx] : null;
      if (state.abLoop && anchor && isFinite(Number(anchor.endTime)) && t >= Number(anchor.endTime)) {
        try { els.player.currentTime = anchor.startTime; } catch (_) {}
        state.loopJumps++;
        return { cue: anchor, looped: true, jumpedTo: anchor.startTime };
      }
      if (state.mediaFileName && Date.now() - state.lastProgressSaveAt >= 3000) {
        state.lastProgressSaveAt = Date.now();
        persistCurrentProgress();
      }
      return { cue: idx >= 0 ? state.cues[idx] : null, looped: false };
    }

    // 台词中划选的日语词优先作为收藏词头（无划选取字幕整句截断）
    function selectedWordOnStage() {
      try {
        const sel = win && typeof win.getSelection === 'function' ? win.getSelection() : null;
        const t = sel ? String(sel.toString() || '').trim() : '';
        if (t && t.length <= 24 && /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9faf]/.test(t)) return t;
      } catch (_) {}
      return '';
    }

    function sourceInfo() {
      let href = '';
      let title = '';
      try { href = (win && win.location && win.location.href) || ''; } catch (_) {}
      try { title = doc.title || ''; } catch (_) {}
      return { sourceUrl: href, sourceTitle: title };
    }

    // 「🎙️ 截取当前句原声入库」：无损 WAV 切片 → SAVE_AUDIO_CLIP → ADD_VOCAB/UPDATE_VOCAB
    // 绑定 audioClipId + 原句（Round 15 冻结协议 §2.1 / §2.2）。解码不可用时优雅降级。
    async function captureCurrentCueAudio() {
      if (state.captureBusy) return { ok: false, reason: 'BUSY' };
      const t = Number(els.player.currentTime) || 0;
      const anchorIdx = lastCueBefore(state.cues, t);
      const cue = anchorIdx >= 0 ? state.cues[anchorIdx] : null;
      const sentence = cue ? String(cue.text || '') : String((els.stage && els.stage.textContent) || '');
      const word = selectedWordOnStage() || sentence.slice(0, 24) || '無題';
      state.captureBusy = true;
      try {
        setStatusText('🎙️ 正在截取当前句原声…');
        const sliced = sliceCueFromAudioBuffer(state.audioBuffer, cue, { kit: kit });
        if (!sliced.ok) {
          setStatusText('⚠️ 原声切片不可用（' + (sliced.reason || 'UNKNOWN') + '）· 已收藏字幕原句（复习回退 TTS）');
          const bound = await ensureVocabBound(word, null, sentence);
          return { ok: false, reason: sliced.reason || 'SLICE_FAILED', fallbackTts: true, sentence: sentence, bound: bound };
        }
        const src = sourceInfo();
        let clipId = null;
        try {
          const saveRes = await Promise.resolve(sendMsg({
            type: 'SAVE_AUDIO_CLIP',
            dataUrl: sliced.dataUrl,
            word: word,
            sentence: sentence,
            sourceUrl: src.sourceUrl,
            sourceTitle: src.sourceTitle,
            durationMs: sliced.durationMs,
            mime: 'audio/wav',
          }));
          clipId = (saveRes && saveRes.clipId) || null;
        } catch (_) {}
        const bound = await ensureVocabBound(word, clipId, sentence);
        setStatusText('✅ 原声已入库「' + word + '」（复习卡可播放无损原声）');
        return { ok: true, clipId: clipId, word: word, sentence: sentence, durationMs: sliced.durationMs, bound: bound };
      } catch (_) {
        setStatusText('原声收藏失败，请重试');
        return { ok: false, reason: 'CAPTURE_FAILED' };
      } finally {
        state.captureBusy = false;
      }
    }

    async function ensureVocabBound(word, clipId, sentence) {
      try {
        const fw = await Promise.resolve(sendMsg({ type: 'FIND_WORD', word: word }));
        if (!fw || !fw.found) {
          await Promise.resolve(sendMsg({ type: 'ADD_VOCAB', entry: { word: word, sentence: sentence || '', type: 'word' } }));
        }
        const patch = { sentence: sentence || '' };
        if (clipId) patch.audioClipId = clipId;
        const up = await Promise.resolve(sendMsg({ type: 'UPDATE_VOCAB', word: word, patch: patch }));
        return !!(up && up.ok);
      } catch (_) {
        return false;
      }
    }

    // —— v1.6.7 多集播放列表（Playlist Drawer）控制器 ——

    // 浏览器启动时把 chrome.storage('jpMediaProgress') LRU 记忆灌入内存 map，
    // 供 mergePlaylistWithSavedProgress 断点回填与同名重开恢复共用（Node 沙箱静默跳过）。
    function hydrateProgressMap() {
      try {
        if (typeof chrome === 'undefined' || !chrome || !chrome.storage ||
            !chrome.storage.local || typeof chrome.storage.local.get !== 'function') {
          return Promise.resolve({ ok: false, reason: 'NO_STORAGE' });
        }
        return Promise.resolve(chrome.storage.local.get(JP_MEDIA_PROGRESS_KEY))
          .then(function (bag) {
            const map = (bag && bag[JP_MEDIA_PROGRESS_KEY]) || {};
            if (map && typeof map === 'object') state.progressMap = map;
            return { ok: true, map: state.progressMap };
          })
          .catch(function () { return { ok: false, reason: 'STORAGE_READ_FAILED' }; });
      } catch (_) {
        return Promise.resolve({ ok: false, reason: 'HYDRATE_FAILED' });
      }
    }

    function updatePlaylistBadge() {
      try {
        if (!els.playlistBadge) return;
        const n = state.playlist.items.length;
        els.playlistBadge.textContent = String(n);
        els.playlistBadge.hidden = n === 0;
      } catch (_) {}
    }

    // 播放列表抽屉渲染：集数徽标 / 标题 / 已配对字幕翠绿徽标（CC/LRC 等）/
    // 观看进度条（progressPercent）与当前集 .active 高亮（全部防御式）
    function renderPlaylist() {
      updatePlaylistBadge();
      if (!els.playlistList) return state.playlist.items.length;
      try {
        els.playlistList.innerHTML = '';
        const items = state.playlist.items;
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          const li = doc.createElement('li');
          li.className = 'playlist-item' + (i === state.playlist.currentIndex ? ' active' : '');
          li.dataset.idx = String(i);
          if (it.episodeNum != null) {
            const ep = doc.createElement('span');
            ep.className = 'playlist-ep-badge';
            ep.textContent = '第' + it.episodeNum + '集';
            li.appendChild(ep);
          }
          const title = doc.createElement('span');
          title.className = 'playlist-title';
          title.textContent = String(it.title || '無題');
          li.appendChild(title);
          if (it.subtitleFile) {
            const sub = doc.createElement('span');
            sub.className = 'playlist-sub-badge';
            sub.textContent = String(it.subtitleFormat || 'sub').toUpperCase();
            sub.title = (it.manualRebound ? '手动重绑字幕：' : '已配对字幕：') + String(it.subtitleFile.name || '');
            li.appendChild(sub);
          }
          const done = doc.createElement('span');
          done.className = 'playlist-done-mark';
          done.textContent = it.completed ? '✅' : '';
          li.appendChild(done);
          const bar = doc.createElement('div');
          bar.className = 'playlist-progress-bar';
          const fill = doc.createElement('div');
          fill.className = 'playlist-progress-fill';
          try { fill.style.width = (Number(it.progressPercent) || 0) + '%'; } catch (_) {}
          bar.appendChild(fill);
          li.appendChild(bar);
          // v1.6.8：手动排序（↑/↓ + 拖拽 draggable）与「🔗 重绑字幕」工具行
          const tools = doc.createElement('span');
          tools.className = 'playlist-item-tools';
          const upBtn = doc.createElement('button');
          upBtn.type = 'button';
          upBtn.className = 'tbtn btn-playlist-move-up';
          upBtn.title = '上移该集';
          upBtn.textContent = '↑';
          const downBtn = doc.createElement('button');
          downBtn.type = 'button';
          downBtn.className = 'tbtn btn-playlist-move-down';
          downBtn.title = '下移该集';
          downBtn.textContent = '↓';
          const rebindBtn = doc.createElement('button');
          rebindBtn.type = 'button';
          rebindBtn.className = 'tbtn btn-rebind-subtitle';
          rebindBtn.title = '手动重绑异名字幕（.srt/.vtt/.ass/.lrc）';
          rebindBtn.textContent = '🔗 重绑字幕';
          tools.appendChild(upBtn);
          tools.appendChild(downBtn);
          tools.appendChild(rebindBtn);
          li.appendChild(tools);
          try { li.setAttribute('draggable', 'true'); } catch (_) {}
          try { els.playlistList.appendChild(li); } catch (_) {}
        }
      } catch (_) {}
      return state.playlist.items.length;
    }

    // 挂载播放列表条目自动配对的字幕（File.text() 可调用时）
    function mountItemSubtitle(item) {
      try {
        const sf = item && item.subtitleFile;
        if (!sf || typeof sf.text !== 'function') {
          return Promise.resolve({ ok: false, reason: 'NO_SUBTITLE' });
        }
        return Promise.resolve(sf.text()).then(function (text) {
          return loadSubtitleText(text);
        }).catch(function () { return { ok: false, reason: 'SUB_LOAD_FAILED' }; });
      } catch (_) {
        return Promise.resolve({ ok: false, reason: 'SUB_LOAD_FAILED' });
      }
    }

    // 装载单集媒体 + 自动挂字幕 + 开始播放（ended 连播 / 点击切集共用）
    function playItem(item) {
      if (!item) return { ok: false, reason: 'NO_ITEM' };
      const lm = loadMediaFile(item.mediaFile);
      mountItemSubtitle(item);
      try {
        if (typeof els.player.play === 'function') {
          const p = els.player.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } catch (_) {}
      return lm;
    }

    // 点击播放列表条目 / 程序化选集：selectTrack 纯函数推进 → 装载播放 → 重渲染
    function selectPlaylistTrack(index) {
      const before = state.playlist;
      const next = selectTrack(before, index);
      if (next === before) return Promise.resolve({ ok: false, reason: 'BAD_INDEX' });
      state.playlist = next;
      const item = next.items[next.currentIndex];
      if (!item) { renderPlaylist(); return Promise.resolve({ ok: false, reason: 'NO_ITEM' }); }
      const lm = playItem(item);
      renderPlaylist();
      setStatusText('▶️ 第 ' + (next.currentIndex + 1) + ' / ' + next.items.length + ' 集 · ' + item.title);
      return Promise.resolve({ ok: !!lm.ok, item: item });
    }

    function playNextTrack(opts) {
      const o = (opts && typeof opts === 'object') ? opts : {};
      const next = nextTrack(state.playlist, { autoPlay: true });
      state.playlist = next;
      renderPlaylist();
      const item = next.items[next.currentIndex];
      if (!item) return { ok: false, reason: 'EMPTY_PLAYLIST' };
      playItem(item);
      if (next.atPlaylistEnd) setStatusText('🏁 已到最后一集（播放列表连播结束）');
      return { ok: true, item: item, atPlaylistEnd: !!next.atPlaylistEnd };
    }

    function playPrevTrack() {
      const next = prevTrack(state.playlist);
      state.playlist = next;
      renderPlaylist();
      const item = next.items[next.currentIndex];
      if (!item) return { ok: false, reason: 'EMPTY_PLAYLIST' };
      playItem(item);
      return { ok: true, item: item };
    }

    // 媒体 ended → autoNext 开启时自动连播下一集（单集列表不空转）
    function handlePlaylistEnded() {
      try {
        const st = state.playlist;
        if (!st || !st.autoNext) return null;
        if (st.items.length < 2 && !st.loopPlaylist) return null;
        return playNextTrack({ autoPlay: true });
      } catch (_) {
        return null;
      }
    }

    // 批量导入入口：多文件（媒体+字幕混合）→ 智能配对 → 去重合并 → 断点回填 →
    // 首次导入自动装载第一集（autoPlay 时直接开播）；纯字幕拖入保持 v1.6.6 旧行为。
    async function importPlaylistFiles(fileList, opts) {
      const o = (opts && typeof opts === 'object') ? opts : {};
      const files = Array.prototype.slice.call(fileList || []).filter(function (f) {
        return f && typeof f === 'object' && String(f.name || '');
      });
      if (!files.length) return { ok: false, reason: 'NO_FILES' };
      const paired = pairMediaAndSubtitleFiles(files);
      if (!paired.length) {
        // 无媒体文件：把字幕文件直接装载为当前字幕（兼容单字幕拖入/选择旧行为）
        for (let i = 0; i < files.length; i++) {
          if (PLAYLIST_SUB_EXT_RE.test(String(files[i].name || ''))) {
            let text = '';
            try { text = await Promise.resolve(files[i].text()); } catch (_) { text = ''; }
            const r = loadSubtitleText(text);
            return r.ok ? { ok: true, subtitleOnly: true, count: r.count } : { ok: false, reason: 'NO_MEDIA' };
          }
        }
        return { ok: false, reason: 'NO_MEDIA' };
      }
      // 断点回填（jpMediaProgress LRU 记忆 → 每集 lastTimeSec/progressPercent/completed）
      const withProgress = mergePlaylistWithSavedProgress(paired, state.progressMap);
      const st = state.playlist;
      const existIds = {};
      for (let i = 0; i < st.items.length; i++) existIds[st.items[i].id] = true;
      const additions = withProgress.filter(function (it) { return !existIds[it.id]; });
      if (!additions.length) {
        setStatusText('📃 播放列表已包含所选 ' + withProgress.length + ' 集（跳过重复导入）');
        renderPlaylist();
        return { ok: true, added: 0, total: st.items.length, duplicate: true };
      }
      const allItems = st.items.concat(additions).map(normalizePlaylistItem);
      for (let i = 0; i < allItems.length; i++) allItems[i].index = i;
      const prevCur = st.currentIndex;
      const newCur = (prevCur >= 0 && prevCur < allItems.length) ? prevCur : (allItems.length ? 0 : -1);
      state.playlist = {
        items: allItems,
        currentIndex: newCur,
        autoNext: st.autoNext,
        loopPlaylist: st.loopPlaylist,
        totalCount: allItems.length,
      };
      renderPlaylist();
      setStatusText('📃 已加入 ' + additions.length + ' 集（共 ' + allItems.length + ' 集）');
      if (o.autoPlay || prevCur < 0) {
        const first = state.playlist.items[newCur];
        if (first) {
          // 首次导入自动装载第一集（含自动挂配对字幕）；autoPlay 时直接开播
          loadMediaFile(first.mediaFile);
          mountItemSubtitle(first);
          if (o.autoPlay) {
            try {
              if (typeof els.player.play === 'function') {
                const p = els.player.play();
                if (p && typeof p.catch === 'function') p.catch(function () {});
              }
            } catch (_) {}
          }
        }
      }
      return { ok: true, added: additions.length, total: allItems.length };
    }

    function togglePlaylistDrawer(force) {
      const open = (typeof force === 'boolean') ? force : !state.playlistOpen;
      state.playlistOpen = open;
      try { if (els.drawer) els.drawer.classList.toggle('open', open); } catch (_) {}
      return open;
    }

    function clearPlaylist() {
      const st = state.playlist;
      state.playlist = createPlaylistState([], { autoNext: st.autoNext, loopPlaylist: st.loopPlaylist });
      renderPlaylist();
      setStatusText('🗑 播放列表已清空（当前播放不受影响）');
      return state.playlist;
    }

    // —— v1.6.8 常驻倍速胶囊 / 字幕样式浮层（jpMediaSubtitleStyle 持久化）——

    // 应用字幕样式：写 CSS 变量 + stage 类切换 + 滑块/徽标同步（全部防御式）
    function applySubtitleStyle(cfg) {
      const conf = normalizeSubtitleStyleConfig(cfg || state.subtitleStyle);
      state.subtitleStyle = conf;
      try {
        const rootEl = doc.documentElement;
        if (rootEl && rootEl.style && typeof rootEl.style.setProperty === 'function') {
          rootEl.style.setProperty('--sub-font-size', conf.fontSizePx + 'px');
          rootEl.style.setProperty('--sub-bg-opacity', String(conf.bgOpacity));
          rootEl.style.setProperty('--sub-bottom-offset', conf.verticalOffsetPx + 'px');
        }
      } catch (_) {}
      try {
        const stage = els.stage;
        if (stage) {
          if (stage.style && typeof stage.style.setProperty === 'function') {
            stage.style.setProperty('--sub-font-size', conf.fontSizePx + 'px');
            stage.style.setProperty('--sub-bg-opacity', String(conf.bgOpacity));
            stage.style.setProperty('--sub-bottom-offset', conf.verticalOffsetPx + 'px');
          }
          if (stage.classList && typeof stage.classList.toggle === 'function') {
            stage.classList.toggle('sub-swap', !!conf.swapBilingualOrder);
          }
        }
      } catch (_) {}
      try {
        if (els.subFontSizeSlider) els.subFontSizeSlider.value = String(conf.fontSizePx);
        if (els.subFontSizeValue) els.subFontSizeValue.textContent = conf.fontSizePx + 'px';
        if (els.subBgOpacitySlider) els.subBgOpacitySlider.value = String(conf.bgOpacity);
        if (els.subBgOpacityValue) els.subBgOpacityValue.textContent = String(conf.bgOpacity);
        if (els.subOffsetSlider) els.subOffsetSlider.value = String(conf.verticalOffsetPx);
        if (els.subOffsetValue) els.subOffsetValue.textContent = conf.verticalOffsetPx + 'px';
        if (els.subSwapBilingual) els.subSwapBilingual.checked = conf.swapBilingualOrder;
        // v1.6.9：时间轴偏移滑块 / 实时徽标 / 双字幕开关同步（防御式）
        if (els.subtitleOffsetSlider) els.subtitleOffsetSlider.value = String(conf.timeOffsetSec);
        if (els.subtitleOffsetValue) els.subtitleOffsetValue.textContent = formatSubtitleOffsetLabel(conf.timeOffsetSec);
        if (els.dualSubtitleToggle) els.dualSubtitleToggle.checked = conf.dualSubtitleEnabled !== false;
        if (state.overlaySecEl) {
          try { state.overlaySecEl.hidden = conf.dualSubtitleEnabled === false; } catch (_) {}
        }
      } catch (_) {}
      return conf;
    }

    // localStorage 回退读取（chrome.storage.local 不可用时）
    function readLocalSubtitleStyleFallback() {
      try {
        const ls = win && win.localStorage;
        if (ls && typeof ls.getItem === 'function') {
          const raw = ls.getItem(JP_MEDIA_SUBTITLE_STYLE_KEY);
          if (raw) return JSON.parse(raw);
        }
      } catch (_) {}
      return {};
    }

    // 启动装载：chrome.storage.local 'jpMediaSubtitleStyle' → localStorage 回退 → 默认；
    // 同时把已存 playbackRate 应用到 video.playbackRate 与倍速徽标（方案 §4.2 契约）
    function loadSubtitleStylePrefs() {
      const apply = function (raw) {
        const conf = applySubtitleStyle(raw);
        try {
          if (raw && typeof raw === 'object' && raw.playbackRate !== undefined) {
            handleRateSelect(conf.playbackRate);
          } else {
            state.subtitleStyle = Object.assign({}, state.subtitleStyle, { playbackRate: conf.playbackRate });
            try { setSpeed(conf.playbackRate); } catch (_) {}
            try {
              if (els.playbackRateSelect) els.playbackRateSelect.value = formatRateValue(conf.playbackRate);
              if (els.playbackRateBadge) els.playbackRateBadge.textContent = formatRateValue(conf.playbackRate) + 'x';
            } catch (_) {}
          }
        } catch (_) {}
        return conf;
      };
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.get === 'function') {
          return Promise.resolve(chrome.storage.local.get(JP_MEDIA_SUBTITLE_STYLE_KEY))
            .then(function (bag) {
              const raw = (bag && bag[JP_MEDIA_SUBTITLE_STYLE_KEY]) || readLocalSubtitleStyleFallback();
              return apply(raw);
            })
            .catch(function () { return apply(readLocalSubtitleStyleFallback()); });
        }
      } catch (_) {}
      return Promise.resolve(apply(readLocalSubtitleStyleFallback()));
    }

    // 持久化：chrome.storage.local 优先 + localStorage 回退（fire-and-forget）
    function persistSubtitleStyle() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_SUBTITLE_STYLE_KEY] = state.subtitleStyle;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
      try {
        const ls = win && win.localStorage;
        if (ls && typeof ls.setItem === 'function') {
          ls.setItem(JP_MEDIA_SUBTITLE_STYLE_KEY, JSON.stringify(state.subtitleStyle));
        }
      } catch (_) {}
    }

    // 常驻倍速胶囊切换：六档白名单钳制 → setSpeed → 徽标/滑块同步 → 持久化
    function handleRateSelect(rawRate) {
      const conf = normalizeSubtitleStyleConfig({ playbackRate: rawRate });
      const r = setSpeed(conf.playbackRate);
      state.subtitleStyle = Object.assign({}, state.subtitleStyle, { playbackRate: r });
      try {
        if (els.playbackRateSelect) els.playbackRateSelect.value = formatRateValue(r);
        if (els.playbackRateBadge) els.playbackRateBadge.textContent = formatRateValue(r) + 'x';
      } catch (_) {}
      persistSubtitleStyle();
      return r;
    }

    // 「🎨 字幕样式」浮层开合（幂等；force 可选）
    function toggleSubtitleStylePopover(force) {
      const open = (typeof force === 'boolean') ? force : !state.subtitleStyleOpen;
      state.subtitleStyleOpen = open;
      try {
        if (els.subtitleStylePopover) {
          els.subtitleStylePopover.hidden = !open;
          if (els.subtitleStylePopover.classList && typeof els.subtitleStylePopover.classList.toggle === 'function') {
            els.subtitleStylePopover.classList.toggle('open', open);
          }
        }
      } catch (_) {}
      return open;
    }

    // —— v1.6.8 播放列表手动重排（↑/↓ 按钮 + 拖拽 drop 共用入口）——

    // 从节点向上找最近带 data-idx 的列表行（桩环境无 closest 的兜底实现）
    function closestPlaylistRow(node) {
      let n = node;
      const root = els.playlistList;
      while (n && n !== root) {
        if (n.dataset && n.dataset.idx != null) return n;
        n = n.parentElement || null;
      }
      return null;
    }

    // 重排控制器：纯函数推进 → 当前播放集跟随 → 重渲染
    function reorderPlaylist(fromIndex, toIndex) {
      const before = state.playlist;
      const items = reorderPlaylistItems(before.items, fromIndex, toIndex);
      if (items === before.items) return { ok: false, reason: 'BAD_INDEX', playlist: before };
      const curId = (before.items[before.currentIndex] || {}).id;
      let newCur = before.currentIndex;
      if (curId != null) {
        for (let i = 0; i < items.length; i++) {
          if (items[i] && items[i].id === curId) { newCur = i; break; }
        }
      }
      state.playlist = Object.assign({}, before, {
        items: items,
        currentIndex: newCur,
        totalCount: items.length,
      });
      renderPlaylist();
      return { ok: true, playlist: state.playlist, fromIndex: Math.floor(Number(fromIndex)), toIndex: Math.floor(Number(toIndex)) };
    }

    // 异名字幕重绑控制器：rebindPlaylistSubtitle 纯函数推进 → 当前集立即挂载新字幕
    function rebindSubtitleForItem(index, fileObj) {
      const before = state.playlist;
      const i = Math.floor(Number(index));
      if (!before || !Array.isArray(before.items) || i < 0 || i >= before.items.length) {
        return { ok: false, reason: 'BAD_INDEX' };
      }
      const next = rebindPlaylistSubtitle(before, before.items[i].id, fileObj);
      if (next === before) return { ok: false, reason: 'BAD_SUBTITLE_FILE' };
      state.playlist = next;
      renderPlaylist();
      if (i === before.currentIndex) mountItemSubtitle(next.items[i]);
      return { ok: true, playlist: next, item: next.items[i] };
    }

    // —— v1.6.8 A-B 选区无损 WAV 导出与裸句听力卡 ——

    // 当前 A-B 选区秒数：显式波形区间优先，未拖拽时回退当前字幕句区间
    function currentAbRangeSec() {
      const ab = state.abPoints;
      if (ab && ab.active && isFinite(Number(ab.pointB)) && Number(ab.pointB) > Number(ab.pointA)) {
        return { startSec: Number(ab.pointA), endSec: Number(ab.pointB), source: 'ab' };
      }
      const t = Number(els.player.currentTime) || 0;
      const idx = lastCueBefore(state.cues, t);
      const cue = idx >= 0 ? state.cues[idx] : null;
      if (cue && isFinite(Number(cue.endTime)) && Number(cue.endTime) > Number(cue.startTime)) {
        return { startSec: Number(cue.startTime), endSec: Number(cue.endTime), source: 'cue' };
      }
      return null;
    }

    // 导出文件名：AB_<媒体去扩展名>_<起>-<止>.wav（清洗非法文件名字符）
    function buildAbWavFileName(range) {
      const base = String(state.mediaFileName || '选区').replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[\\/:*?"<>|]/g, '_') || '选区';
      const a = Number(range && range.startSec) || 0;
      const b = Number(range && range.endSec) || 0;
      return 'AB_' + base + '_' + a.toFixed(2) + '-' + b.toFixed(2) + '.wav';
    }

    // 「💾 导出选区 WAV」：16kHz 降采样 → encodeAbLoopWavBlob → Blob 下载
    function exportAbLoopWav() {
      try {
        if (state.abExportBusy) return { ok: false, reason: 'BUSY' };
        const range = currentAbRangeSec();
        if (!range) {
          setStatusText('⚠️ 请先在波形上拖出 A-B 选区（或播放到字幕句内）再导出');
          return { ok: false, reason: 'NO_AB_RANGE' };
        }
        const buf = state.audioBuffer;
        if (!buf || typeof buf.getChannelData !== 'function') {
          setStatusText('⚠️ 音频尚未解码，无法导出 WAV（播放与字幕不受影响）');
          return { ok: false, reason: 'NO_AUDIO_BUFFER' };
        }
        const BlobC = win && win.Blob ? win.Blob : (typeof Blob !== 'undefined' ? Blob : null);
        const URLc = win && win.URL ? win.URL : (typeof URL !== 'undefined' ? URL : null);
        if (!BlobC || !URLc || typeof URLc.createObjectURL !== 'function') {
          setStatusText('⚠️ 当前环境不支持 Blob 下载');
          return { ok: false, reason: 'NO_BLOB_SUPPORT' };
        }
        state.abExportBusy = true;
        setStatusText('💾 正在导出 A-B 选区 WAV…');
        const ds = downsampleChannelTo16k(buf.getChannelData(0), buf.sampleRate);
        const enc = encodeAbLoopWavBlob(ds.samples, ds.sampleRate || 16000, range.startSec, range.endSec);
        const blob = new BlobC([enc.wavBytes], { type: 'audio/wav' });
        const url = URLc.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url;
        a.download = buildAbWavFileName(range);
        try { if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(a); } catch (_) {}
        try { if (typeof a.click === 'function') a.click(); } catch (_) {}
        try { if (doc.body && typeof doc.body.removeChild === 'function') doc.body.removeChild(a); } catch (_) {}
        setTimeout(function () { try { URLc.revokeObjectURL(url); } catch (_) {} }, 800);
        const fileName = a.download;
        setStatusText('💾 已导出 ' + fileName + '（' + fmtTime(range.startSec) + ' ~ ' + fmtTime(range.endSec) + '，16kHz WAV）');
        return { ok: true, fileName: fileName, durationMs: enc.durationMs, sampleCount: enc.sampleCount, range: range };
      } catch (_) {
        return { ok: false, reason: 'EXPORT_FAILED' };
      } finally {
        state.abExportBusy = false;
      }
    }

    // 「★ 存为裸句听力卡」：A-B 区间 WAV 切片 + 字幕句 → ADD_VOCAB_WITH_AUDIO
    async function saveAbLoopCard() {
      try {
        if (state.abExportBusy) return { ok: false, reason: 'BUSY' };
        const range = currentAbRangeSec();
        if (!range) {
          setStatusText('⚠️ 请先拖出 A-B 选区（或播放到字幕句内）再存裸句听力卡');
          return { ok: false, reason: 'NO_AB_RANGE' };
        }
        const anchorIdx = lastCueBefore(state.cues, range.startSec + 0.05);
        const cue = anchorIdx >= 0 ? state.cues[anchorIdx] : null;
        const sentence = (cue && String(cue.text || '').trim()) || String((els.stage && els.stage.textContent) || '');
        const src = sourceInfo();
        let wavBytes = null;
        if (state.audioBuffer && typeof state.audioBuffer.getChannelData === 'function') {
          const ds = downsampleChannelTo16k(state.audioBuffer.getChannelData(0), state.audioBuffer.sampleRate);
          wavBytes = encodeAbLoopWavBlob(ds.samples, ds.sampleRate || 16000, range.startSec, range.endSec).wavBytes;
        }
        const card = buildAbSentenceFlashcard({
          subtitleText: sentence,
          translationText: '',
          mediaTitle: state.mediaFileName || src.sourceTitle || '本地影音舱',
          startSec: range.startSec,
          endSec: range.endSec,
          wavBytes: wavBytes,
        });
        const saveRes = await Promise.resolve(sendMsg({
          type: 'ADD_VOCAB_WITH_AUDIO',
          entry: card,
          audioWavBase64: card.audioWavBase64,
          mime: 'audio/wav',
          durationMs: Math.round((range.endSec - range.startSec) * 1000),
          sourceUrl: src.sourceUrl,
          sourceTitle: src.sourceTitle,
        }));
        setStatusText('★ 裸句听力卡已入库「' + card.word + '」（' + fmtTime(range.startSec) + ' ~ ' + fmtTime(range.endSec) + '）');
        return { ok: true, card: card, response: saveRes, range: range };
      } catch (_) {
        return { ok: false, reason: 'SAVE_CARD_FAILED' };
      }
    }

    // —— v1.6.9（Round 19 分工B）时间轴偏移 / 双字幕同屏 / 最近播放 LRU 控制器 ——

    // 主副字幕任一装载后重算对齐缓存（alignDualSubtitleCues ±450ms 容差，index 对齐 state.cues）
    function refreshDualAlignment() {
      try {
        state.dualAlign = state.secondaryCues.length
          ? alignDualSubtitleCues(state.cues, state.secondaryCues, 450)
          : [];
      } catch (_) {
        state.dualAlign = [];
      }
      return state.dualAlign;
    }

    // 懒创建浮层双行（.subtitle-line-primary / .subtitle-line-secondary）
    function ensureOverlayLines() {
      if (!els.subtitleOverlay) return null;
      if (!state.overlayPrimEl || !state.overlaySecEl) {
        try {
          els.subtitleOverlay.innerHTML = '';
          const p = doc.createElement('div');
          p.className = 'subtitle-line-primary';
          const s = doc.createElement('div');
          s.className = 'subtitle-line-secondary';
          els.subtitleOverlay.appendChild(p);
          els.subtitleOverlay.appendChild(s);
          state.overlayPrimEl = p;
          state.overlaySecEl = s;
        } catch (_) {
          return null;
        }
      }
      return { p: state.overlayPrimEl, s: state.overlaySecEl };
    }

    // 双字幕同屏分层渲染：主行日文（时间轴偏移口径检索），副行译文（对齐命中优先 /
    // 副字幕时间轴检索兜底）；swapBilingualOrder 上下互换，dualSubtitleEnabled 关闭时
    // 副行隐藏；无活跃主字幕时整层隐藏。
    function renderSubtitleOverlay(tSec) {
      try {
        if (!els.subtitleOverlay) return null;
        const lines = ensureOverlayLines();
        if (!lines) return null;
        const conf = state.subtitleStyle;
        const dualOn = conf.dualSubtitleEnabled !== false;
        const t = Number(tSec);
        const primActive = isFinite(t) ? findActiveCuesWithOffset(state.cues, t, conf.timeOffsetSec) : [];
        let secActive = [];
        if (dualOn && state.secondaryCues.length && primActive.length && isFinite(t)) {
          const primIdx = state.cues.indexOf(primActive[0]);
          const aligned = (primIdx >= 0 && state.dualAlign[primIdx] && state.dualAlign[primIdx].matched)
            ? String(state.dualAlign[primIdx].secondaryText || '')
            : '';
          secActive = aligned ? [{ text: aligned }] : findActiveCuesWithOffset(state.secondaryCues, t, conf.timeOffsetSec);
        }
        const view = renderDualSubtitleLines(primActive, dualOn ? secActive : [], conf);
        // v1.7.1：卡拉OK逐字高亮——活跃主字幕含音节数据时拆分 .karaoke-syllable span，
        // 按 (currentTime - cueStartTime) * 1000 >= startMs 动态切换 .is-sung
        const primCueK = (primActive.length && primActive[0] && primActive[0].karaoke &&
          primActive[0].karaoke.hasKaraoke && Array.isArray(primActive[0].karaoke.syllables) &&
          primActive[0].karaoke.syllables.length) ? primActive[0].karaoke : null;
        let karaokeSungCount = 0;
        try {
          // v1.7.0：ASS 九宫格定位——活跃主字幕 assPreset → #subtitle-overlay data-ass-pos
          const primPreset = (primActive.length && primActive[0] && primActive[0].assPreset)
            ? String(primActive[0].assPreset)
            : 'bottom-center';
          if (els.subtitleOverlay.dataset && typeof els.subtitleOverlay.dataset === 'object') {
            els.subtitleOverlay.dataset.assPos = view.primaryText ? primPreset : 'bottom-center';
          }
          if (primCueK) {
            const offN = Number(conf.timeOffsetSec);
            const off = isFinite(offN)
              ? Math.max(SUBTITLE_TIME_OFFSET_MIN, Math.min(SUBTITLE_TIME_OFFSET_MAX, offN)) : 0;
            const cueStart = cueStartOf(primActive[0]);
            const elapsedMs = isFinite(cueStart) ? (t - (cueStart + off)) * 1000 : NaN;
            clearElementChildren(lines.p);
            const syllTexts = [];
            for (let i = 0; i < primCueK.syllables.length; i++) {
              const syl = primCueK.syllables[i];
              const span = doc.createElement('span');
              span.className = 'karaoke-syllable';
              if (span.dataset && typeof span.dataset === 'object') {
                span.dataset.startMs = String(syl.startMs);
                span.dataset.endMs = String(syl.endMs);
              }
              span.textContent = String(syl.text == null ? '' : syl.text);
              if (isFinite(elapsedMs) && elapsedMs >= syl.startMs) {
                if (span.classList && typeof span.classList.add === 'function') span.classList.add('is-sung');
                karaokeSungCount++;
              }
              lines.p.appendChild(span);
              syllTexts.push(String(syl.text == null ? '' : syl.text));
            }
            view.primaryText = syllTexts.join('');
            view.karaokeSyllableCount = primCueK.syllables.length;
            view.karaokeSungCount = karaokeSungCount;
          } else {
            view.karaokeSyllableCount = 0;
            view.karaokeSungCount = 0;
            clearElementChildren(lines.p);
            lines.p.textContent = view.primaryText;
          }
          lines.p.hidden = !view.primaryText;
          // v1.7.2：副字幕双轨卡拉OK——jpMediaDualKaraokeEnabled !== false 且活跃副 cue
          // 含 \k 音节数据时拆分 .karaoke-syllable-sub span，按 findActiveKaraokeSyllableIndex
          // 二分定位同步点亮 .is-sung（青翠色 #38bdf8）；对齐命中路径（secondaryText 为纯文本）
          // 需按时间回查 state.secondaryCues 取真实副 cue 的 karaoke 数据
          const secKaraokeOn = dualOn && state.dualKaraokeEnabled !== false;
          let secCueKar = (secKaraokeOn && secActive.length && secActive[0] &&
            secActive[0].karaoke && secActive[0].karaoke.hasKaraoke &&
            Array.isArray(secActive[0].karaoke.syllables) &&
            secActive[0].karaoke.syllables.length) ? secActive[0].karaoke : null;
          let secCueKarStart = secCueKar ? cueStartOf(secActive[0]) : NaN;
          if (secKaraokeOn && !secCueKar && state.secondaryCues.length &&
              state.hasSecondaryKaraoke && isFinite(t) && primActive.length) {
            const secHit = findActiveCuesWithOffset(state.secondaryCues, t, conf.timeOffsetSec);
            if (secHit.length && secHit[0] && secHit[0].karaoke && secHit[0].karaoke.hasKaraoke &&
                Array.isArray(secHit[0].karaoke.syllables) && secHit[0].karaoke.syllables.length) {
              secCueKar = secHit[0].karaoke;
              secCueKarStart = cueStartOf(secHit[0]);
            }
          }
          if (secCueKar) {
            const offN2 = Number(conf.timeOffsetSec);
            const off2 = isFinite(offN2)
              ? Math.max(SUBTITLE_TIME_OFFSET_MIN, Math.min(SUBTITLE_TIME_OFFSET_MAX, offN2)) : 0;
            // v1.7.3：副字幕卡拉OK独立时序偏移（jpMediaSubKaraokeOffsetMs）作用于双轨渲染时钟——
            // 正值延后高亮、负值提前（等价于 applySubKaraokeTimingOffset 对音节时序的整体平移）
            const subKarRawMs = isFinite(secCueKarStart) ? (t - (secCueKarStart + off2)) * 1000 : NaN;
            const secElapsedMs = isFinite(subKarRawMs) ? subKarRawMs - (state.subKaraokeOffsetMs || 0) : NaN;
            const secPos = findActiveKaraokeSyllableIndex(secCueKar.syllables, secElapsedMs);
            const secSung = (secPos && typeof secPos.sungCount === 'number') ? secPos.sungCount : 0;
            let secSungCount = 0;
            clearElementChildren(lines.s);
            const secSyllTexts = [];
            for (let i = 0; i < secCueKar.syllables.length; i++) {
              const syl = secCueKar.syllables[i];
              const span = doc.createElement('span');
              span.className = 'karaoke-syllable-sub';
              if (span.dataset && typeof span.dataset === 'object') {
                span.dataset.startMs = String(syl.startMs);
                span.dataset.endMs = String(syl.endMs);
              }
              span.textContent = String(syl.text == null ? '' : syl.text);
              if (i < secSung) {
                if (span.classList && typeof span.classList.add === 'function') span.classList.add('is-sung');
                secSungCount++;
              }
              lines.s.appendChild(span);
              secSyllTexts.push(String(syl.text == null ? '' : syl.text));
            }
            view.secondaryText = secSyllTexts.join('');
            view.secondaryKaraokeSyllableCount = secCueKar.syllables.length;
            view.secondaryKaraokeSungCount = secSungCount;
          } else {
            view.secondaryKaraokeSyllableCount = 0;
            view.secondaryKaraokeSungCount = 0;
            clearElementChildren(lines.s);
            lines.s.textContent = view.secondaryText;
          }
          lines.s.hidden = !dualOn || !view.secondaryText;
          els.subtitleOverlay.hidden = !view.primaryText;
          if (els.subtitleOverlay.classList && typeof els.subtitleOverlay.classList.toggle === 'function') {
            els.subtitleOverlay.classList.toggle('dual-on', dualOn && !!view.secondaryText);
          }
        } catch (_) {}
        return view;
      } catch (_) {
        return null;
      }
    }

    // 时间轴偏移统一入口：normalize 钳制 → 浮层/滑块/徽标同步 → 持久化 → 立即重渲染
    function setSubtitleTimeOffset(nextSec) {
      const conf = applySubtitleStyle(Object.assign({}, state.subtitleStyle, { timeOffsetSec: nextSec }));
      persistSubtitleStyle();
      try {
        if (els.player) renderSubtitleOverlay(Number(els.player.currentTime) || 0);
      } catch (_) {}
      return conf.timeOffsetSec;
    }

    // 「➕ 加载副字幕」：第二份 SRT/VTT/ASS/SSA/LRC 解析入列 → 重算主副对齐 → 刷新浮层
    function loadSecondarySubtitleText(rawText) {
      try {
        if (!kit || typeof kit.parseSubtitleText !== 'function') return { ok: false, reason: 'NO_KIT' };
        const raw = String(rawText == null ? '' : rawText);
        const assTags = extractAssCueTagMap(raw);
        let cues = [];
        try { cues = kit.parseSubtitleText(normalizeAssTextForParsing(raw)) || []; } catch (_) { cues = []; }
        if (!cues.length) return { ok: false, reason: 'NO_CUES' };
        // v1.7.0：副字幕同样接入 ASS 富集（文本清洗对齐主字幕口径）
        // v1.7.1：副字幕卡拉OK音节数据同口径回填
        state.secondaryCues = cues.map(function (c) {
          const enriched = enrichCueAssMeta(c);
          const tag = findAssTagForCue(assTags, enriched.startTime);
          if (tag) {
            enriched.assAlignment = tag.alignment;
            enriched.assPreset = tag.positionPreset;
            enriched.assPos = tag.customPos;
            if (tag.karaoke && tag.karaoke.hasKaraoke) enriched.karaoke = tag.karaoke;
          }
          return enriched;
        });
        refreshDualAlignment();
        // v1.7.2：副字幕卡拉OK可用性缓存（对齐命中路径渲染周期免全量扫描）
        state.hasSecondaryKaraoke = state.secondaryCues.some(function (c) {
          return !!(c && c.karaoke && c.karaoke.hasKaraoke &&
            Array.isArray(c.karaoke.syllables) && c.karaoke.syllables.length);
        });
        try {
          if (els.player) renderSubtitleOverlay(Number(els.player.currentTime) || 0);
        } catch (_) {}
        return { ok: true, count: cues.length };
      } catch (_) {
        return { ok: false, reason: 'PARSE_FAILED' };
      }
    }

    // chrome.storage.local('jpMediaRecentHistory') fire-and-forget 回写
    function persistRecentHistory() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_RECENT_HISTORY_KEY] = state.recentHistory;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
    }

    // 最近播放列表渲染：文件名 + 进度百分比徽标 + 日/译双字幕标记（防御式）
    function renderRecentMediaList() {
      if (!els.recentMediaList) return state.recentHistory.length;
      try {
        els.recentMediaList.innerHTML = '';
        const list = state.recentHistory;
        for (let i = 0; i < list.length; i++) {
          const it = list[i];
          if (!it) continue;
          const li = doc.createElement('li');
          li.className = 'recent-media-item';
          li.dataset.fileName = String(it.fileName || '');
          const name = doc.createElement('span');
          name.className = 'recent-media-name';
          name.textContent = String(it.fileName || '無題');
          li.appendChild(name);
          if (it.hasPrimarySub) {
            const subP = doc.createElement('span');
            subP.className = 'recent-media-sub-badge primary';
            subP.textContent = '日';
            li.appendChild(subP);
          }
          if (it.hasSecondarySub) {
            const subS = doc.createElement('span');
            subS.className = 'recent-media-sub-badge secondary';
            subS.textContent = '译';
            li.appendChild(subS);
          }
          const prog = doc.createElement('span');
          prog.className = 'recent-media-progress';
          prog.textContent = Math.max(0, Math.min(100, Number(it.progressPercent) || 0)) + '%';
          li.appendChild(prog);
          try { els.recentMediaList.appendChild(li); } catch (_) {}
        }
      } catch (_) {}
      return state.recentHistory.length;
    }

    // 当前播放现场 → recordRecentMediaPlay（LRU 去重置顶 + 持久化 + 渲染）
    function recordCurrentMediaPlay(opts) {
      try {
        const o = (opts && typeof opts === 'object') ? opts : {};
        const name = String(o.fileName || state.mediaFileName || '').trim();
        if (!name) return { ok: false, reason: 'NO_MEDIA' };
        const entry = {
          id: o.id || name,
          fileName: name,
          durationSec: (o.durationSec != null) ? Number(o.durationSec) : (Number(els.player && els.player.duration) || 0),
          lastPositionSec: (o.lastPositionSec != null) ? Number(o.lastPositionSec) : (Number(els.player && els.player.currentTime) || 0),
          hasPrimarySub: state.cues.length > 0,
          hasSecondarySub: state.secondaryCues.length > 0,
          playedAt: Date.now(),
        };
        state.recentHistory = recordRecentMediaPlay(state.recentHistory, entry, JP_MEDIA_RECENT_HISTORY_MAX);
        persistRecentHistory();
        renderRecentMediaList();
        return { ok: true, history: state.recentHistory };
      } catch (_) {
        return { ok: false, reason: 'RECORD_FAILED' };
      }
    }

    // 启动回灌：chrome.storage.local('jpMediaRecentHistory') → state.recentHistory（LRU 10 条）
    function hydrateRecentHistory() {
      try {
        if (typeof chrome === 'undefined' || !chrome || !chrome.storage ||
            !chrome.storage.local || typeof chrome.storage.local.get !== 'function') {
          return Promise.resolve({ ok: false, reason: 'NO_STORAGE' });
        }
        return Promise.resolve(chrome.storage.local.get(JP_MEDIA_RECENT_HISTORY_KEY))
          .then(function (bag) {
            const list = (bag && bag[JP_MEDIA_RECENT_HISTORY_KEY]);
            state.recentHistory = Array.isArray(list) ? list : [];
            renderRecentMediaList();
            return { ok: true, history: state.recentHistory };
          })
          .catch(function () { return { ok: false, reason: 'STORAGE_READ_FAILED' }; });
      } catch (_) {
        return Promise.resolve({ ok: false, reason: 'HYDRATE_FAILED' });
      }
    }

    // 「🗑 清空历史」：pruneRecentMediaHistory('clear_all') → 持久化 → 渲染
    function clearRecentMediaHistory() {
      state.recentHistory = pruneRecentMediaHistory(state.recentHistory, 'clear_all');
      persistRecentHistory();
      renderRecentMediaList();
      setStatusText('🗑 最近播放历史已清空');
      return state.recentHistory;
    }

    // 抽屉页签切换：'current'（当前列表） / 'recent'（最近播放，含清空按钮）
    function switchPlaylistTab(tab) {
      const t = (tab === 'recent') ? 'recent' : 'current';
      state.recentTab = t;
      try {
        if (els.playlistTabCurrent) els.playlistTabCurrent.classList.toggle('active', t === 'current');
        if (els.playlistTabRecent) els.playlistTabRecent.classList.toggle('active', t === 'recent');
        if (els.playlistList) els.playlistList.hidden = t !== 'current';
        if (els.recentMediaList) els.recentMediaList.hidden = t !== 'recent';
        if (els.clearRecentMediaBtn) els.clearRecentMediaBtn.hidden = t !== 'recent';
      } catch (_) {}
      return t;
    }

    // —— v1.7.0（Round 20 分工B）多音轨切换 / 快捷键速查浮层 / 全键盘流控制器 ——

    // #audio-track-select 渲染：有 audioTracks API 时按归一化音轨重建 options
    // （日语原声 🔊 高亮），无 API / 单轨时保留静态默认 option（value 'ja'）
    function renderAudioTrackSelect() {
      try {
        if (!els.audioTrackSelect) return 0;
        const tracks = state.audioTracks;
        if (!tracks.length) {
          if (!els.audioTrackSelect.value) els.audioTrackSelect.value = state.preferredAudioLang || 'ja';
          return 0;
        }
        if (typeof els.audioTrackSelect.innerHTML !== 'undefined') els.audioTrackSelect.innerHTML = '';
        for (let i = 0; i < tracks.length; i++) {
          const tr = tracks[i] || {};
          const opt = doc.createElement('option');
          opt.value = String(tr.index);
          const langTag = tr.language ? ' [' + tr.language + ']' : '';
          opt.textContent = (tr.isJapanese ? '🔊 ' : '🎵 ') +
            (tr.label || ('音轨 ' + (tr.index + 1))) + langTag + (tr.isJapanese ? '（日语原声）' : '');
          try { els.audioTrackSelect.appendChild(opt); } catch (_) {}
        }
        return tracks.length;
      } catch (_) {
        return 0;
      }
    }

    // 偏好音轨应用：selectPreferredAudioTrack 优选 → video.audioTracks[i].enabled
    // 互斥写回 → select.value 同步；opts.persist 时写 chrome.storage.local
    // 'jpMediaPreferredAudioLang'
    function applyAudioTrackPreference(lang, opts) {
      const o = (opts && typeof opts === 'object') ? opts : {};
      const pref = String(lang == null ? 'ja' : lang);
      state.preferredAudioLang = pref;
      const sel = selectPreferredAudioTrack(state.audioTracks, pref);
      try {
        if (sel.selectedIndex >= 0 && els.player && els.player.audioTracks) {
          const atl = els.player.audioTracks;
          for (let i = 0; i < atl.length; i++) {
            try { atl[i].enabled = (i === sel.selectedIndex); } catch (_) {}
          }
        }
      } catch (_) {}
      try {
        if (els.audioTrackSelect) {
          els.audioTrackSelect.value = (state.audioTracks.length && sel.selectedIndex >= 0)
            ? String(sel.selectedIndex)
            : pref;
        }
      } catch (_) {}
      if (o.persist) persistPreferredAudioLang(pref);
      return sel;
    }

    // chrome.storage.local('jpMediaPreferredAudioLang') fire-and-forget 回写
    function persistPreferredAudioLang(lang) {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_PREFERRED_AUDIO_LANG_KEY] = String(lang);
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
    }

    // 启动回灌：jpMediaPreferredAudioLang（白名单 'ja'/'zh'/'en'/'original' 或数字索引）
    function hydratePreferredAudioLang() {
      try {
        if (typeof chrome === 'undefined' || !chrome || !chrome.storage ||
            !chrome.storage.local || typeof chrome.storage.local.get !== 'function') {
          return Promise.resolve({ ok: false, reason: 'NO_STORAGE' });
        }
        return Promise.resolve(chrome.storage.local.get(JP_MEDIA_PREFERRED_AUDIO_LANG_KEY))
          .then(function (bag) {
            const raw = bag && bag[JP_MEDIA_PREFERRED_AUDIO_LANG_KEY];
            const v = String(raw == null ? '' : raw).trim().toLowerCase();
            if (MEDIA_PREFERRED_AUDIO_LANGS.indexOf(v) >= 0 || /^[0-9]+$/.test(v)) {
              state.preferredAudioLang = v;
              applyAudioTrackPreference(v, { persist: false });
              return { ok: true, preferredAudioLang: v };
            }
            return { ok: false, reason: 'NO_PREFERENCE' };
          })
          .catch(function () { return { ok: false, reason: 'STORAGE_READ_FAILED' }; });
      } catch (_) {
        return Promise.resolve({ ok: false, reason: 'HYDRATE_FAILED' });
      }
    }

    // loadedmetadata：video.audioTracks 归一化 → 渲染 select → 应用偏好（不落盘）
    function refreshAudioTracks() {
      try {
        const list = extractMediaAudioTracks(els.player && els.player.audioTracks);
        state.audioTracks = list;
        renderAudioTrackSelect();
        applyAudioTrackPreference(state.preferredAudioLang, { persist: false });
        return list.length;
      } catch (_) {
        return 0;
      }
    }

    // 「🎧 音轨」下拉 change：索引 / 语言码偏好 → 互斥启用 → 状态提示 → 持久化
    function handleAudioTrackChange(value) {
      const v = String(value == null ? 'ja' : value);
      const sel = applyAudioTrackPreference(v, { persist: true });
      try {
        const hit = state.audioTracks[sel.selectedIndex];
        setStatusText('🎧 音轨已切换 → ' + (hit ? (hit.label || '音轨 ' + (sel.selectedIndex + 1)) : v));
      } catch (_) {}
      return sel;
    }

    // 「⌨️ 快捷键」浮层开合（幂等；force 可选；Alt+? 与按钮共用入口；
    // v1.7.1：打开时同步重建 #media-shortcuts-custom-list 自定义重映射面板行）
    function toggleShortcutsModal(force) {
      const open = (typeof force === 'boolean') ? force : !state.shortcutsModalOpen;
      state.shortcutsModalOpen = open;
      try { if (els.mediaShortcutsModal) els.mediaShortcutsModal.hidden = !open; } catch (_) {}
      if (open) {
        try { renderShortcutsCustomList(); } catch (_) {}
      }
      return open;
    }

    // —— v1.7.1 A-B 复读选区收集册（jpMediaAbSavedSegments，FIFO 100 条）——

    // #ab-export-status 状态微标回显（防御式）
    function setAbExportStatus(text) {
      const t = String(text == null ? '' : text);
      try {
        if (els.abExportStatus) {
          els.abExportStatus.textContent = t;
          els.abExportStatus.hidden = !t;
        }
      } catch (_) {}
      return t;
    }

    // chrome.storage.local('jpMediaAbSavedSegments') fire-and-forget 回写
    function persistAbSavedSegments() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_AB_SAVED_SEGMENTS_KEY] = state.abSavedSegments;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
    }

    // 启动回灌 jpMediaAbSavedSegments（非法区间过滤 + FIFO 截断至 100 条）
    async function hydrateAbSavedSegments() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.get === 'function') {
          const bag = await chrome.storage.local.get(JP_MEDIA_AB_SAVED_SEGMENTS_KEY);
          const stored = bag && bag[JP_MEDIA_AB_SAVED_SEGMENTS_KEY];
          if (Array.isArray(stored)) {
            state.abSavedSegments = stored
              .filter(function (s) { return s && typeof s === 'object'; })
              .filter(function (s) {
                const a = Number(s.startSec);
                const b = Number(s.endSec);
                return isFinite(a) && isFinite(b) && (b - a) >= WAVE_AB_MIN_SPAN;
              })
              .slice(-MAX_AB_SAVED_SEGMENTS);
          }
        }
      } catch (_) {}
      return state.abSavedSegments.slice();
    }

    // 「📥 保存当前 A-B 选区」：当前有效区间（显式 A-B 优先，字幕句回退）+ 主/副字幕文本
    // + 媒体标题入收集册（appendAbSavedSegment 纯函数推进），更新 #ab-export-status
    function saveCurrentAbSegment() {
      try {
        const range = currentAbRangeSec();
        if (!range) {
          setAbExportStatus('⚠️ 尚无有效 A-B 选区（🅰🅱 打点或播放到字幕句内后再保存）');
          return { ok: false, reason: 'NO_AB_RANGE' };
        }
        const anchorIdx = lastCueBefore(state.cues, range.startSec + 0.05);
        const cue = anchorIdx >= 0 ? state.cues[anchorIdx] : null;
        let zhText = '';
        if (cue) {
          const cueIdx = state.cues.indexOf(cue);
          for (let i = 0; i < state.dualAlign.length; i++) {
            const al = state.dualAlign[i];
            if (al && al.index === cueIdx && al.matched && al.secondaryText) {
              zhText = String(al.secondaryText);
              break;
            }
          }
        }
        state.abSavedSegments = appendAbSavedSegment(state.abSavedSegments, {
          startSec: range.startSec,
          endSec: range.endSec,
          jpText: String((cue && cue.text) || (els.stage && els.stage.textContent) || ''),
          zhText: zhText,
          mediaTitle: String(state.mediaFileName || ''),
          createdAt: Date.now(),
        });
        persistAbSavedSegments();
        setAbExportStatus('📥 已保存 ' + state.abSavedSegments.length + '/' + MAX_AB_SAVED_SEGMENTS +
          ' 条选区（' + fmtTime(range.startSec) + ' ~ ' + fmtTime(range.endSec) + '）');
        setStatusText('📥 A-B 选区已入收集册（' + state.abSavedSegments.length + '/' + MAX_AB_SAVED_SEGMENTS + '）');
        return { ok: true, segments: state.abSavedSegments.slice(), count: state.abSavedSegments.length };
      } catch (_) {
        return { ok: false, reason: 'SAVE_FAILED' };
      }
    }

    // 「📦 导出 A-B 选区」：buildAbRepeatExportPayload 生成 TSV（默认）/ JSON → Blob 下载，
    // #ab-export-status 回显导出条数与文件名
    function exportAbSegments(format) {
      try {
        const payload = buildAbRepeatExportPayload(state.abSavedSegments, format);
        if (!payload.ok) {
          setAbExportStatus('⚠️ 导出失败：选区列表不可用');
          return payload;
        }
        if (!payload.count) {
          setAbExportStatus('⚠️ 收集册为空（先用「📥 保存当前 A-B 选区」收集）');
          return Object.assign({}, payload, { downloaded: false });
        }
        const BlobC = win && win.Blob ? win.Blob : (typeof Blob !== 'undefined' ? Blob : null);
        const URLc = win && win.URL ? win.URL : (typeof URL !== 'undefined' ? URL : null);
        if (!BlobC || !URLc || typeof URLc.createObjectURL !== 'function') {
          setAbExportStatus('⚠️ 当前环境不支持 Blob 下载');
          return Object.assign({}, payload, { downloaded: false });
        }
        const blob = new BlobC([payload.content], { type: payload.mimeType });
        const url = URLc.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url;
        a.download = payload.suggestedFilename;
        try { if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(a); } catch (_) {}
        try { if (typeof a.click === 'function') a.click(); } catch (_) {}
        try { if (doc.body && typeof doc.body.removeChild === 'function') doc.body.removeChild(a); } catch (_) {}
        setTimeout(function () { try { URLc.revokeObjectURL(url); } catch (_) {} }, 800);
        setAbExportStatus('📦 已导出 ' + payload.count + ' 条选区 → ' + payload.suggestedFilename);
        return Object.assign({}, payload, { downloaded: true });
      } catch (_) {
        return { ok: false, reason: 'EXPORT_FAILED' };
      }
    }

    // —— v1.7.1 快捷键自定义重映射（jpMediaCustomShortcuts 持久化）——

    // 当前生效键位：合并结果未就绪时回退内置默认（dispatch 第三参口径）
    function getCustomShortcutBindings() {
      return state.customShortcutBindings || DEFAULT_MEDIA_SHORTCUT_BINDINGS;
    }

    // chrome.storage.local('jpMediaCustomShortcuts') fire-and-forget 回写
    function persistCustomShortcuts() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_CUSTOM_SHORTCUTS_KEY] = state.customShortcuts;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
    }

    // 应用自定义映射：mergeCustomMediaShortcuts 校验合并 → 生效键位切换 → 面板行重建
    function applyCustomShortcuts(customMap, opts) {
      const merged = mergeCustomMediaShortcuts(customMap, DEFAULT_MEDIA_SHORTCUT_BINDINGS);
      state.customShortcuts = Object.assign({}, (customMap && typeof customMap === 'object' && !Array.isArray(customMap)) ? customMap : {});
      state.customShortcutBindings = merged.bindings;
      if (opts && opts.persist) persistCustomShortcuts();
      try { renderShortcutsCustomList(); } catch (_) {}
      return merged;
    }

    // 启动回灌 jpMediaCustomShortcuts（空/缺省时全部沿用内置默认键位）
    async function hydrateCustomShortcuts() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.get === 'function') {
          const bag = await chrome.storage.local.get(JP_MEDIA_CUSTOM_SHORTCUTS_KEY);
          const stored = bag && bag[JP_MEDIA_CUSTOM_SHORTCUTS_KEY];
          if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
            return applyCustomShortcuts(stored, { persist: false });
          }
        }
      } catch (_) {}
      return applyCustomShortcuts({}, { persist: false });
    }

    // 「♻️ 恢复默认键位」：清空自定义映射并持久化（{} 代表全部沿用内置默认）
    function resetCustomShortcuts() {
      const merged = applyCustomShortcuts({}, { persist: true });
      setStatusText('♻️ 快捷键已恢复默认键位');
      return merged;
    }

    // —— v1.7.2 主/副双轨卡拉OK开关（jpMediaDualKaraokeEnabled，boolean 默认 true）——

    // chrome.storage.local('jpMediaDualKaraokeEnabled') fire-and-forget 回写
    function persistDualKaraokeEnabled() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY] = state.dualKaraokeEnabled === true;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
    }

    // 开关双轨卡拉OK（持久化 + 立即重渲染浮层）
    function setDualKaraokeEnabled(enabled) {
      state.dualKaraokeEnabled = enabled === true;
      persistDualKaraokeEnabled();
      try {
        if (els.player) renderSubtitleOverlay(Number(els.player.currentTime) || 0);
      } catch (_) {}
      return state.dualKaraokeEnabled;
    }

    // 启动回灌 jpMediaDualKaraokeEnabled（非布尔存储值沿用默认 true）
    async function hydrateDualKaraokeEnabled() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.get === 'function') {
          const bag = await chrome.storage.local.get(JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY);
          const stored = bag && bag[JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY];
          if (typeof stored === 'boolean') state.dualKaraokeEnabled = stored;
        }
      } catch (_) {}
      return state.dualKaraokeEnabled;
    }

    // —— v1.7.3 副字幕卡拉OK独立时序偏移（jpMediaSubKaraokeOffsetMs，[-5000,5000] ms）——

    // chrome.storage.local('jpMediaSubKaraokeOffsetMs') fire-and-forget 回写
    function persistSubKaraokeOffsetMs() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY] = state.subKaraokeOffsetMs;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        }
      } catch (_) {}
    }

    // #sub-karaoke-offset-value 回显 + 滑块值同步（防御式）
    function renderSubKaraokeOffsetControls() {
      try {
        if (els.subKaraokeOffsetValue) {
          els.subKaraokeOffsetValue.textContent = formatKaraokeOffsetLabel(state.subKaraokeOffsetMs);
        }
        if (els.subKaraokeOffsetInput) {
          const v = String(Math.round(state.subKaraokeOffsetMs));
          if (els.subKaraokeOffsetInput.value !== v) els.subKaraokeOffsetInput.value = v;
        }
      } catch (_) {}
      return state.subKaraokeOffsetMs;
    }

    // 设置副字幕卡拉OK偏移（钳制 ±5000 + 持久化 + 立即重渲染浮层）
    function setSubKaraokeOffsetMs(ms) {
      const n = Math.round(Number(ms));
      state.subKaraokeOffsetMs = Number.isFinite(n)
        ? Math.max(SUB_KARAOKE_OFFSET_MIN_MS, Math.min(SUB_KARAOKE_OFFSET_MAX_MS, n)) : 0;
      persistSubKaraokeOffsetMs();
      renderSubKaraokeOffsetControls();
      try {
        if (els.player) renderSubtitleOverlay(Number(els.player.currentTime) || 0);
      } catch (_) {}
      // v1.7.4：滑块 → 时序条正向联动（拖拽 → setSubKaraokeOffsetMs → 滑块同步为反向联动，
      // 双向闭环；无 DOM 时 renderSubKaraokeTimelineBar 内部静默返回 null）
      try { renderSubKaraokeTimelineBar(); } catch (_) {}
      return state.subKaraokeOffsetMs;
    }

    // 启动回灌 jpMediaSubKaraokeOffsetMs（非有限存储值沿用默认 0）+ 控件回显
    async function hydrateSubKaraokeOffsetMs() {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.get === 'function') {
          const bag = await chrome.storage.local.get(JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY);
          const stored = bag && bag[JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY];
          const n = Number(stored);
          if (Number.isFinite(n)) {
            state.subKaraokeOffsetMs = Math.max(SUB_KARAOKE_OFFSET_MIN_MS,
              Math.min(SUB_KARAOKE_OFFSET_MAX_MS, Math.round(n)));
          }
        }
      } catch (_) {}
      renderSubKaraokeOffsetControls();
      // v1.7.4：时序条首渲（hydrate 覆盖，初始化装配处不重复加）
      try { renderSubKaraokeTimelineBar(); } catch (_) {}
      return state.subKaraokeOffsetMs;
    }

    // 「0ms 重置」：归零并持久化
    function resetSubKaraokeOffsetMs() {
      setSubKaraokeOffsetMs(0);
      setStatusText('🎤 副字幕卡拉OK偏移已归零');
      return 0;
    }

    // —— v1.7.4 A-B 波形可视化面板 + 副字幕卡拉OK时序条（防御式降级，无 DOM 静默）——

    // 渲染 A-B 波形可视化面板（#ab-waveform-canvas）：无 canvas → null；无解码缓冲 →
    // 画居中确定性提示文案 + meta 回显；有缓冲 → 全程 16k 降采样经 computeWaveformPeaks
    // 画峰值柱状条（rgba(56,189,248,0.55) 居中对称）+ 原选区边界竖线（#38bdf8 A /
    // #f59e0b B，与 drawWaveAbHandles 色语系一致）+ 吸附发声边界竖线 #34d399 +
    // 原边界与吸附边界之间安全余量区填充 rgba(52,211,153,0.18)（60ms padding 视觉区），
    // #ab-waveform-meta 确定性回显桶数/视窗/选区/发声边界
    function renderAbWaveformView() {
      try {
        const canvas = els.abWaveformCanvas;
        if (!canvas) return null;
        const meta = els.abWaveformMeta;
        const buf = state.audioBuffer;
        if (!buf || typeof buf.getChannelData !== 'function') {
          // 无解码音频缓冲：确定性提示文案（getContext 不可用则跳过绘制不报错）
          try {
            if (meta) meta.textContent = '未解码——加载本地媒体后自动绘制波形';
            const ctx0 = (typeof canvas.getContext === 'function') ? canvas.getContext('2d') : null;
            if (ctx0 && typeof ctx0.clearRect === 'function' && typeof ctx0.fillText === 'function') {
              const w0 = Number(canvas.width) || 600;
              const h0 = Number(canvas.height) || 120;
              ctx0.clearRect(0, 0, w0, h0);
              ctx0.fillStyle = '#64748b';
              ctx0.font = '13px sans-serif';
              ctx0.textAlign = 'center';
              ctx0.textBaseline = 'middle';
              ctx0.fillText('🔇 暂无解码音频缓冲', w0 / 2, h0 / 2);
            }
          } catch (_) {}
          return { ok: false, reason: 'NO_BUFFER' };
        }
        // 视窗：A-B 选区激活时 [max(0, A*1000-2000), min(durMs, B*1000+2000)]，否则全程
        const ab = state.abPoints;
        const abActive = !!(ab && ab.active && Number.isFinite(Number(ab.pointA)) &&
          Number.isFinite(Number(ab.pointB)) && Number(ab.pointB) > Number(ab.pointA));
        // 采样：16kHz 降采样（失败回退原始 getChannelData(0)）
        const sr0 = Number(buf.sampleRate);
        let sampleRate = (Number.isFinite(sr0) && sr0 > 0) ? sr0 : AB_WAV_DEFAULT_SAMPLE_RATE;
        let channel = null;
        try {
          const raw = buf.getChannelData(0);
          const ds = downsampleChannelTo16k(raw, sampleRate);
          if (ds && ds.samples && ds.samples.length) {
            channel = ds.samples;
            if (Number(ds.sampleRate) > 0) sampleRate = Number(ds.sampleRate);
          } else {
            channel = raw;
          }
        } catch (_) {
          try { channel = buf.getChannelData(0); } catch (_e) { channel = null; }
        }
        const durRaw = Number(buf.duration);
        let durationMs = (Number.isFinite(durRaw) && durRaw > 0) ? durRaw * 1000 : 0;
        if (durationMs <= 0 && channel && sampleRate > 0) {
          durationMs = (channel.length / sampleRate) * 1000; // buffer.duration 缺失时按样本推导
        }
        let selStartMs = 0;
        let selEndMs = 0;
        let viewStartMs = 0;
        let viewEndMs = 0;
        if (abActive) {
          selStartMs = Number(ab.pointA) * 1000;
          selEndMs = Number(ab.pointB) * 1000;
          viewStartMs = Math.max(0, selStartMs - 2000);
          viewEndMs = durationMs > 0 ? Math.min(durationMs, selEndMs + 2000) : selEndMs + 2000;
        } else {
          viewEndMs = durationMs > 0 ? durationMs : 0;
        }
        const canvasW = Number(canvas.width) || 600;
        const peaks = computeWaveformPeaks(channel, canvasW); // 600 经钳制得 480 桶
        // 名义选区：无 A-B 选区时以 [0, durMs] 全程（吸附大概率无发声，仅画波形）
        const nomStartMs = abActive ? selStartMs : 0;
        const nomEndMs = abActive ? selEndMs : durationMs;
        const snap = snapAbSegmentToVoiceBounds(
          channel, sampleRate, Math.round(nomStartMs), Math.round(nomEndMs), {});
        const markers = computeWaveformSnapMarkers(nomStartMs, nomEndMs, snap, viewStartMs, viewEndMs);
        const ctx2d = (typeof canvas.getContext === 'function') ? canvas.getContext('2d') : null;
        const h = Number(canvas.height) || 120;
        if (ctx2d && typeof ctx2d.clearRect === 'function' && typeof ctx2d.fillRect === 'function') {
          try {
            ctx2d.clearRect(0, 0, canvasW, h);
            // 峰值柱状条（居中对称）
            ctx2d.fillStyle = 'rgba(56,189,248,0.55)';
            const bc = peaks.length;
            for (let i = 0; i < bc; i++) {
              const bar = Math.round(peaks[i] * (h / 2));
              if (bar <= 0) continue;
              const x0 = Math.floor((i * canvasW) / bc);
              const x1 = Math.floor(((i + 1) * canvasW) / bc);
              ctx2d.fillRect(x0, h / 2 - bar, Math.max(1, x1 - x0), bar * 2);
            }
            // 安全余量区：原选区边界与吸附发声边界之间（60ms padding 视觉区）
            if (markers && markers.snapped) {
              ctx2d.fillStyle = 'rgba(52,211,153,0.18)';
              const loS = Math.min(markers.origStartRatio, markers.snapStartRatio);
              const hiS = Math.max(markers.origStartRatio, markers.snapStartRatio);
              if (hiS > loS) {
                ctx2d.fillRect(Math.round(loS * canvasW), 0,
                  Math.max(1, Math.round((hiS - loS) * canvasW)), h);
              }
              const loE = Math.min(markers.origEndRatio, markers.snapEndRatio);
              const hiE = Math.max(markers.origEndRatio, markers.snapEndRatio);
              if (hiE > loE) {
                ctx2d.fillRect(Math.round(loE * canvasW), 0,
                  Math.max(1, Math.round((hiE - loE) * canvasW)), h);
              }
            }
            // 原选区边界竖线（A #38bdf8 / B #f59e0b，与 drawWaveAbHandles 色语系一致）
            ctx2d.fillStyle = '#38bdf8'; // A 手柄
            ctx2d.fillRect(Math.max(0, Math.round(markers.origStartRatio * canvasW) - 1), 0, 2, h);
            ctx2d.fillStyle = '#f59e0b'; // B 手柄
            ctx2d.fillRect(Math.max(0, Math.round(markers.origEndRatio * canvasW) - 1), 0, 2, h);
            // 吸附发声边界竖线（#34d399，仅已吸附时绘制）
            if (markers && markers.snapped) {
              ctx2d.fillStyle = '#34d399';
              ctx2d.fillRect(Math.max(0, Math.round(markers.snapStartRatio * canvasW) - 1), 0, 2, h);
              ctx2d.fillRect(Math.max(0, Math.round(markers.snapEndRatio * canvasW) - 1), 0, 2, h);
            }
          } catch (_) {}
        }
        state.lastAbSnapResult = snap;
        if (meta) {
          const fmtPair = function (a, b) {
            return String(Math.round(Number(a) || 0)) + '–' + String(Math.round(Number(b) || 0));
          };
          const selSeg = abActive ? fmtPair(selStartMs, selEndMs) + 'ms' : '--';
          const voiceSeg = (markers && markers.snapped)
            ? fmtPair(snap.snappedStartMs, snap.snappedEndMs) + 'ms' : '--';
          meta.textContent = '波形 ' + peaks.length + ' 桶 · 视窗 ' + fmtPair(viewStartMs, viewEndMs) +
            'ms · 选区 ' + selSeg + ' · 发声边界 ' + voiceSeg +
            ' · 余量 ' + AB_SNAP_DEFAULT_PADDING_MS + 'ms';
        }
        return {
          ok: true,
          buckets: peaks.length,
          viewStartMs: Math.round(viewStartMs),
          viewEndMs: Math.round(viewEndMs),
          snap: snap,
        };
      } catch (_) {
        return null;
      }
    }

    // 「波形」面板显隐切换：翻转 state.abWaveformVisible 并同步 canvas hidden
    //（面板工具条与切换按钮常驻可见，只收放画布本体——若连面板一起 hidden，
    // 切换按钮自身将不可再点击）；展开时立即渲染一次（返回可见态）
    function toggleAbWaveformPanel() {
      state.abWaveformVisible = !state.abWaveformVisible;
      try {
        if (els.abWaveformCanvas) els.abWaveformCanvas.hidden = !state.abWaveformVisible;
      } catch (_) {}
      if (state.abWaveformVisible) {
        try { renderAbWaveformView(); } catch (_) {}
      }
      return state.abWaveformVisible;
    }

    // 副字幕卡拉OK时序条渲染（#sub-karaoke-timeline-bar）：窗口 [0, 副字幕 cues 最大
    // endMs（缺省 1）]，经 computeKaraokeTimelineMarkers 归一化后逐 marker 建
    // div.karaoke-timeline-marker（left/width 百分比 + title 文案）；无 marker 清空即可
    function renderSubKaraokeTimelineBar() {
      try {
        const bar = els.subKaraokeTimelineBar;
        if (!bar) return null;
        const cues = Array.isArray(state.secondaryCues) ? state.secondaryCues : [];
        let maxEnd = 0;
        for (let i = 0; i < cues.length; i++) {
          const e = Number(cues[i] && cues[i].endMs);
          if (Number.isFinite(e) && e > maxEnd) maxEnd = e;
        }
        const windowEnd = maxEnd > 0 ? maxEnd : 1;
        const markers = computeKaraokeTimelineMarkers(
          cues, state.subKaraokeOffsetMs, 0, windowEnd);
        try { bar.innerHTML = ''; } catch (_) {}
        for (let i = 0; i < markers.length; i++) {
          const m = markers[i];
          const node = doc.createElement('div');
          node.className = 'karaoke-timeline-marker';
          node.style.left = (m.startRatio * 100) + '%';
          node.style.width = ((m.endRatio - m.startRatio) * 100) + '%';
          node.title = m.text;
          try { if (typeof bar.appendChild === 'function') bar.appendChild(node); } catch (_) {}
        }
        return markers.length;
      } catch (_) {
        return null;
      }
    }

    // 时序条拖拽增量（KARAOKE_TIMELINE_DRAG_MS_PER_PX=10 ms/px）：经
    // setSubKaraokeOffsetMs 钳制与持久化并反向联动滑块/徽标
    //（滑块 → 时序条正向联动由 setSubKaraokeOffsetMs 末尾统一触发，双向闭环）
    function applyKaraokeTimelineDragDelta(dxPx) {
      try {
        const dx = Number(dxPx);
        const deltaMs = Math.round((Number.isFinite(dx) ? dx : 0) * KARAOKE_TIMELINE_DRAG_MS_PER_PX);
        const newOff = setSubKaraokeOffsetMs((state.subKaraokeOffsetMs || 0) + deltaMs);
        try { renderSubKaraokeTimelineBar(); } catch (_) {}
        return newOff;
      } catch (_) {
        return state.subKaraokeOffsetMs || 0;
      }
    }

    // —— v1.7.5（Round 25 分工B）跟读录音采集 / 离线确定性降级 / 双轨重叠比对 / 评分渲染 ——

    // #media-shadow-score-badge 回显（防御式；空文案时隐藏徽章）
    function setShadowScoreBadge(text) {
      const t = String(text == null ? '' : text);
      try {
        if (els.mediaShadowScoreBadge) {
          els.mediaShadowScoreBadge.textContent = t;
          els.mediaShadowScoreBadge.hidden = !t;
        }
      } catch (_) {}
      return t;
    }

    // 评分徽章文案（冻结格式：🎤 87分·S｜音高92 节奏80 命中85%）
    function formatShadowScoreBadgeText(res) {
      try {
        if (!res || typeof res !== 'object') return '';
        const hit = Math.round((Number(res.hitRate) || 0) * 100);
        return '🎤 ' + Math.round(Number(res.overallScore) || 0) + '分·' + String(res.grade || 'C') +
          '｜音高' + Math.round(Number(res.pitchScore) || 0) +
          ' 节奏' + Math.round(Number(res.rhythmScore) || 0) +
          ' 命中' + hit + '%';
      } catch (_) {
        return '';
      }
    }

    // 副字幕卡拉OK时序条双轨跟读进度光标（幂等；v1.7.5 Round 25 方案 §4.2 契约 2）：
    // · .karaoke-timeline-cursor（青色播放光标）：left = clamp(当前播放 ms / 副字幕窗口 ms)；
    // · .karaoke-timeline-shadow-cursor（琥珀色跟读光标）：优先已捕获跟读 PCM 时长，
    //   录音进行中按起始时间差推算；无跟读会话时隐藏。
    // 只增删/更新光标元素，不重建 markers（renderSubKaraokeTimelineBar 保持 v1.7.4 契约不变）。
    function updateSubKaraokeCursors() {
      try {
        const bar = els.subKaraokeTimelineBar;
        if (!bar || typeof bar.appendChild !== 'function') return null;
        const cues = Array.isArray(state.secondaryCues) ? state.secondaryCues : [];
        if (!cues.length) return null;
        let maxEnd = 0;
        for (let i = 0; i < cues.length; i++) {
          const e = Number(cues[i] && cues[i].endMs);
          if (Number.isFinite(e) && e > maxEnd) maxEnd = e;
        }
        const windowEnd = maxEnd > 0 ? maxEnd : 1;
        const tMs = (Number(els.player && els.player.currentTime) || 0) * 1000;
        const playRatio = Math.max(0, Math.min(1, tMs / windowEnd));
        let shadowDurMs = 0;
        if (state.shadowUserSamples && state.shadowUserSamples.length && state.shadowSampleRate > 0) {
          shadowDurMs = (state.shadowUserSamples.length / state.shadowSampleRate) * 1000;
        } else if (state.shadowRecording && state.shadowRecordStartAt > 0) {
          shadowDurMs = Math.max(0, Date.now() - state.shadowRecordStartAt);
        }
        const shadowRatio = Math.max(0, Math.min(1, shadowDurMs / windowEnd));
        const shadowActive = !!(state.shadowRecording ||
          (state.shadowUserSamples && state.shadowUserSamples.length));
        let cursor = null;
        let shadowCursor = null;
        const kids = (bar.children && typeof bar.children.length === 'number') ? bar.children : [];
        for (let i = 0; i < kids.length; i++) {
          const cn = String((kids[i] && kids[i].className) || '');
          if (cn === 'karaoke-timeline-cursor') cursor = kids[i];
          else if (cn === 'karaoke-timeline-shadow-cursor') shadowCursor = kids[i];
        }
        if (!cursor) {
          cursor = doc.createElement('div');
          cursor.className = 'karaoke-timeline-cursor';
          try { bar.appendChild(cursor); } catch (_) {}
        }
        try { cursor.style.left = (playRatio * 100) + '%'; } catch (_) {}
        if (!shadowCursor && shadowActive) {
          shadowCursor = doc.createElement('div');
          shadowCursor.className = 'karaoke-timeline-shadow-cursor';
          try { bar.appendChild(shadowCursor); } catch (_) {}
        }
        if (shadowCursor) {
          try { shadowCursor.style.left = (shadowRatio * 100) + '%'; } catch (_) {}
          try { shadowCursor.hidden = !shadowActive; } catch (_) {}
        }
        return { playRatio: playRatio, shadowRatio: shadowRatio, shadowActive: shadowActive };
      } catch (_) {
        return null;
      }
    }

    // 注入测试/无头 E2E 跟读样本（Float32Array；非 16k 自动降采样，与导出 WAV 同管线）
    function injectShadowRecordingSamples(samples, sampleRate) {
      try {
        const src = (samples && typeof samples.length === 'number' && samples.length > 0) ? samples : null;
        if (!src) return { ok: false, reason: 'INVALID_SAMPLES' };
        let sr = Number(sampleRate);
        if (!Number.isFinite(sr) || sr <= 0) sr = AB_WAV_DEFAULT_SAMPLE_RATE;
        const ds = downsampleChannelTo16k(src, sr);
        state.shadowUserSamples = ds.samples;
        state.shadowSampleRate = ds.sampleRate || AB_WAV_DEFAULT_SAMPLE_RATE;
        state.shadowSource = 'injected';
        return { ok: true, sampleCount: state.shadowUserSamples.length, sampleRate: state.shadowSampleRate };
      } catch (_) {
        return { ok: false, reason: 'INJECT_FAILED' };
      }
    }

    // 评分参考 PCM：解码音频 16k 降采样；A-B 选区/当前句区间在场时切片为跟读对象
    function getShadowRefSamples() {
      try {
        if (!state.audioBuffer || typeof state.audioBuffer.getChannelData !== 'function') return null;
        const ds = downsampleChannelTo16k(state.audioBuffer.getChannelData(0), state.audioBuffer.sampleRate);
        let samples = (ds && ds.samples && ds.samples.length) ? ds.samples : null;
        if (!samples) return null;
        const sr = ds.sampleRate || AB_WAV_DEFAULT_SAMPLE_RATE;
        const range = currentAbRangeSec();
        if (range) {
          const a = Math.max(0, Math.floor(range.startSec * sr));
          const b = Math.min(samples.length, Math.ceil(range.endSec * sr));
          if (b > a) samples = samples.slice(a, b);
        }
        return { samples: samples, sampleRate: sr, range: range };
      } catch (_) {
        return null;
      }
    }

    // 开始跟读录音：getUserMedia + Web Audio ScriptProcessor 单声道 PCM 采集；
    // 无麦克风 API / 权限拒绝 / 无头环境 → 确定性降级（注入样本优先，否则 sim 标记，
    // 停止时经 synthesizeShadowingSimSamples 合成），绝不抛未捕获异常
    async function startShadowRecording() {
      if (state.shadowRecording) return { ok: false, reason: 'ALREADY_RECORDING' };
      state.shadowRecording = true;
      state.shadowRecordStartAt = Date.now();
      state.shadowChunks = [];
      try {
        if (els.mediaShadowRecordBtn && els.mediaShadowRecordBtn.classList) {
          els.mediaShadowRecordBtn.classList.add('is-recording');
        }
      } catch (_) {}
      try {
        const nav = (win && win.navigator) || (typeof navigator !== 'undefined' ? navigator : null);
        const gUM = (nav && nav.mediaDevices && typeof nav.mediaDevices.getUserMedia === 'function')
          ? nav.mediaDevices.getUserMedia.bind(nav.mediaDevices) : null;
        const AC = win && (win.AudioContext || win.webkitAudioContext);
        if (!gUM || !AC || typeof AC !== 'function') throw new Error('NO_MIC_API');
        const stream = await Promise.race([
          Promise.resolve(gUM({
            audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          })),
          new Promise(function (_, reject) {
            try {
              if (typeof setTimeout === 'function') {
                setTimeout(function () { reject(new Error('GUM_TIMEOUT')); }, 3000);
              } else reject(new Error('GUM_TIMEOUT'));
            } catch (_) { reject(new Error('GUM_TIMEOUT')); }
          }),
        ]);
        if (!stream) throw new Error('NO_STREAM');
        state.shadowStream = stream;
        state.shadowSource = 'mic';
        const ctx = new AC();
        state.shadowAudioCtx = ctx;
        state.shadowAudioCtxSampleRate = Number(ctx.sampleRate) || AB_WAV_DEFAULT_SAMPLE_RATE;
        const srcNode = ctx.createMediaStreamSource(stream);
        const proc = (typeof ctx.createScriptProcessor === 'function')
          ? ctx.createScriptProcessor(4096, 1, 1) : null;
        if (proc) {
          proc.onaudioprocess = function (ev) {
            try {
              const buf = ev && ev.inputBuffer;
              const ch = (buf && typeof buf.getChannelData === 'function') ? buf.getChannelData(0) : null;
              if (ch && ch.length) state.shadowChunks.push(new Float32Array(ch));
            } catch (_) {}
          };
          srcNode.connect(proc);
          try {
            const sink = (typeof ctx.createGain === 'function') ? ctx.createGain() : null;
            if (sink) { sink.gain.value = 0; proc.connect(sink); sink.connect(ctx.destination); }
            else proc.connect(ctx.destination);
          } catch (_) {}
          state.shadowProcessor = proc;
        }
        setStatusText('🎤 跟读录音中…（对齐 A-B 选区或当前句，再次点击 / Alt+M 结束并自动评分）');
        return { ok: true, source: 'mic' };
      } catch (_) {
        // 离线确定性降级：注入样本在场 → injected；否则标记 sim（停止时合成模拟信号）
        state.shadowStream = null;
        state.shadowAudioCtx = null;
        state.shadowProcessor = null;
        state.shadowSource = (state.shadowUserSamples && state.shadowUserSamples.length)
          ? 'injected' : 'sim';
        setStatusText('🎤 跟读录音中（离线确定性降级：' +
          (state.shadowSource === 'injected' ? '注入测试样本' : '确定性模拟信号') +
          '）· 再次点击 / Alt+M 结束并自动评分');
        return { ok: true, source: state.shadowSource, degraded: true };
      }
    }

    // 结束跟读录音：收尾麦克风 → 取 PCM（mic 聚合 / injected / sim 合成保底）→ 自动评分
    async function stopShadowRecording() {
      if (!state.shadowRecording) return { ok: false, reason: 'NOT_RECORDING' };
      state.shadowRecording = false;
      try {
        if (els.mediaShadowRecordBtn && els.mediaShadowRecordBtn.classList) {
          els.mediaShadowRecordBtn.classList.remove('is-recording');
        }
      } catch (_) {}
      try {
        if (state.shadowProcessor) {
          try { state.shadowProcessor.disconnect(); } catch (_) {}
          state.shadowProcessor.onaudioprocess = null;
          state.shadowProcessor = null;
        }
        if (state.shadowAudioCtx) { try { state.shadowAudioCtx.close(); } catch (_) {} state.shadowAudioCtx = null; }
        if (state.shadowStream && typeof state.shadowStream.getTracks === 'function') {
          const tracks = state.shadowStream.getTracks();
          for (let i = 0; i < tracks.length; i++) {
            try { if (typeof tracks[i].stop === 'function') tracks[i].stop(); } catch (_) {}
          }
        }
        state.shadowStream = null;
      } catch (_) {}
      let userSamples = null;
      let userRate = AB_WAV_DEFAULT_SAMPLE_RATE;
      if (state.shadowSource === 'mic' && state.shadowChunks.length) {
        try {
          let total = 0;
          for (let i = 0; i < state.shadowChunks.length; i++) {
            total += state.shadowChunks[i].length;
          }
          if (total > 0) {
            const merged = new Float32Array(total);
            let off = 0;
            for (let i = 0; i < state.shadowChunks.length; i++) {
              merged.set(state.shadowChunks[i], off);
              off += state.shadowChunks[i].length;
            }
            const ds = downsampleChannelTo16k(merged, state.shadowAudioCtxSampleRate || AB_WAV_DEFAULT_SAMPLE_RATE);
            userSamples = ds.samples;
            userRate = ds.sampleRate || AB_WAV_DEFAULT_SAMPLE_RATE;
          }
        } catch (_) { userSamples = null; }
      } else if (state.shadowSource === 'injected' && state.shadowUserSamples && state.shadowUserSamples.length) {
        userSamples = state.shadowUserSamples;
        userRate = state.shadowSampleRate || AB_WAV_DEFAULT_SAMPLE_RATE;
      }
      state.shadowChunks = [];
      if (!userSamples || !userSamples.length) {
        // 确定性模拟跟读信号保底（离线端到端评分渲染）
        const ref = getShadowRefSamples();
        if (ref && ref.samples && ref.samples.length) {
          userSamples = synthesizeShadowingSimSamples(ref.samples, {});
          userRate = AB_WAV_DEFAULT_SAMPLE_RATE;
          state.shadowSource = 'sim';
        }
      }
      if (!userSamples || !userSamples.length) {
        state.shadowSource = '';
        setStatusText('⚠️ 未捕获跟读音频（请装载本地媒体解码或注入测试样本后重试）');
        return { ok: false, reason: 'NO_USER_AUDIO' };
      }
      state.shadowUserSamples = userSamples;
      state.shadowSampleRate = userRate;
      const res = scoreShadowRecording();
      return Object.assign({ ok: true, source: state.shadowSource }, res || {});
    }

    // 跟读录音开关（按钮 click 与 Alt+M 共用入口）
    async function toggleShadowRecording() {
      if (state.shadowRecording) return stopShadowRecording();
      return startShadowRecording();
    }

    // 自动评分：computeShadowingPitchMatch（参考 PCM = A-B 选区/当前句切片）→
    // 徽章文案 + 双轨重叠画布 + 时序条双轨光标刷新
    // v1.7.6：已执行底噪校准时，YIN 静音门限改用校准推荐值（recommendedSilenceRms，
    // OBS-25-1 真实人声环境鲁棒性）；未校准/校准无效 → 缺省 SHADOW_YIN_DEFAULT_SILENCE_RMS
    function scoreShadowRecording() {
      try {
        const ref = getShadowRefSamples();
        const user = state.shadowUserSamples;
        if (!ref || !ref.samples || !ref.samples.length || !user || !user.length) {
          setShadowScoreBadge('⚠️ 无法评分（缺参考或跟读音频）');
          return { ok: false, reason: 'MISSING_AUDIO' };
        }
        const yinOpts = { sampleRate: AB_WAV_DEFAULT_SAMPLE_RATE };
        try {
          const cal = state.shadowNoiseFloorCalibration;
          const rec = cal ? Number(cal.recommendedSilenceRms) : NaN;
          // v1.7.5 冻结契约：computeShadowingPitchMatch 的 YIN 参数走 options.yin 子对象
          if (Number.isFinite(rec) && rec > 0) yinOpts.yin = { silenceRms: rec };
        } catch (_) {}
        const res = computeShadowingPitchMatch(ref.samples, user, yinOpts);
        state.shadowScore = res;
        setShadowScoreBadge(formatShadowScoreBadgeText(res));
        try { renderShadowOverlayCanvas(); } catch (_) {}
        try { updateSubKaraokeCursors(); } catch (_) {}
        // v1.7.7：莫拉音调核对齐 + 音调核评测（可选目标调型）+ 节奏停顿分析 → 可视化条/
        // 徽章渲染；指标随评分记录纳入媒体增量同步出站载荷（accentKernelMatchRate /
        // moraPerSecond 可选挂载）。任一环节失败静默跳过（不影响整体评分链路）。
        try {
          const jpText = getCurrentShadowJpTextV27();
          const srMora = Number(yinOpts.sampleRate) || AB_WAV_DEFAULT_SAMPLE_RATE;
          const actualDurMs = (user.length / srMora) * 1000;
          if (jpText && user.length > 0) {
            const userContour = extractPitchContourYin(user, srMora, yinOpts);
            const alignment = alignShadowMoraPitchContour(userContour.pitches, jpText, actualDurMs, {});
            state.shadowMoraAlignment = alignment;
            let kernelEval = null;
            try {
              if (state.shadowExpectedPitchPattern != null) {
                kernelEval = evaluateMoraAccentKernel(alignment, state.shadowExpectedPitchPattern);
              }
            } catch (_) { kernelEval = null; }
            state.shadowMoraKernelEval = kernelEval;
            const envelope = computeRmsEnvelopeV27(user, { sampleRate: srMora });
            const refDurMs = (ref.samples.length / srMora) * 1000;
            state.shadowRhythm = analyzeShadowRhythmAndPauses(
              envelope, alignment.voicedMoraCount || alignment.moraCount, refDurMs, actualDurMs, {});
            try { renderMoraPitchStrip(alignment, kernelEval); } catch (_) {}
            try { renderRhythmMetrics(state.shadowRhythm); } catch (_) {}
          } else {
            try { renderMoraPitchStrip(null, null); } catch (_) {}
            try { renderRhythmMetrics(null); } catch (_) {}
          }
        } catch (_) {}
        // v1.7.8（Round 28 分工B）：连读音变评测 + 帧池诊断 + 尝试历史写入（由莫拉对齐
        // 结果推导 tokens/medianHz 对；失败静默跳过，不影响评分主链路）
        try {
          const mFrames = state.shadowMoraAlignment && Array.isArray(state.shadowMoraAlignment.moraFrames)
            ? state.shadowMoraAlignment.moraFrames : [];
          const sPairs = mFrames.filter((f) => f && f.token && Number.isFinite(f.medianHz));
          if (sPairs.length >= 2) {
            const sandhiRes = evaluateSandhiAndPhraseIntonation(
              sPairs.map((f) => f.token),
              sPairs.map((f) => f.medianHz),
              { expectedBoundaryTone: null });
            state.shadowSandhiEval = sandhiRes;
            renderShadowSandhiBadgeV28(sandhiRes);
          } else {
            state.shadowSandhiEval = null;
            renderShadowSandhiBadgeV28(null);
          }
          updateShadowFramePoolV28();
          recordShadowAttemptV28().catch(() => {});
        } catch (_) {}
        // v1.7.9（Round 29 分工B）：跨句韵律连贯指标入窗 + 帧池自适应压力推进（由参考/用户
        // 双侧对齐推导句间停顿比与句首基频重置半音差；任一环节失败静默跳过，不影响评分主链路）
        try {
          const jpText29 = getCurrentShadowJpTextV27();
          const srMora29 = Number(yinOpts.sampleRate) || AB_WAV_DEFAULT_SAMPLE_RATE;
          let refPairs29 = [];
          let refPausesMs29 = 0;
          if (ref && ref.samples && ref.samples.length && jpText29) {
            const refDurMs29 = (ref.samples.length / srMora29) * 1000;
            const refContour29 = extractPitchContourYin(ref.samples, srMora29, yinOpts);
            const refAlign29 = alignShadowMoraPitchContour(refContour29.pitches, jpText29, refDurMs29, {});
            refPairs29 = (refAlign29 && Array.isArray(refAlign29.moraFrames))
              ? refAlign29.moraFrames.filter((f) => f && f.token && Number.isFinite(f.medianHz)) : [];
            const refEnvelope29 = computeRmsEnvelopeV27(ref.samples, { sampleRate: srMora29 });
            const refRhythm29 = analyzeShadowRhythmAndPauses(
              refEnvelope29, refPairs29.length || 1, refDurMs29, refDurMs29, {});
            refPausesMs29 = (refRhythm29 && refRhythm29.ok === true && Array.isArray(refRhythm29.detectedPauses))
              ? refRhythm29.detectedPauses.reduce(
                  (acc, p) => acc + (p && Number.isFinite(Number(p.durationMs)) ? Number(p.durationMs) : 0), 0)
              : 0;
          }
          const userPairs29 = (state.shadowMoraAlignment && Array.isArray(state.shadowMoraAlignment.moraFrames))
            ? state.shadowMoraAlignment.moraFrames.filter((f) => f && f.token && Number.isFinite(f.medianHz)) : [];
          const rh29 = state.shadowRhythm;
          const mps29 = (rh29 && rh29.ok === true && Number.isFinite(Number(rh29.moraPerSecond)) &&
            Number(rh29.moraPerSecond) > 0) ? Number(rh29.moraPerSecond) : null;
          const userPausesMs29 = (rh29 && rh29.ok === true && Array.isArray(rh29.detectedPauses))
            ? rh29.detectedPauses.reduce(
                (acc, p) => acc + (p && Number.isFinite(Number(p.durationMs)) ? Number(p.durationMs) : 0), 0)
            : 0;
          // 句间停顿比 = 用户停顿总时长 / 参考停顿总时长（双侧同款停顿检出；任一侧无停顿 → 跳过）；
          // 句首基频重置 = 12·log2(用户首莫拉中位Hz / 参考首莫拉中位Hz)
          if (mps29 != null && userPausesMs29 > 0 && refPausesMs29 > 0 &&
              userPairs29.length >= 1 && refPairs29.length >= 1 &&
              Number.isFinite(Number(userPairs29[0].medianHz)) && Number(refPairs29[0].medianHz) > 0) {
            const resetSt29 = 12 * Math.log2(Number(userPairs29[0].medianHz) / Number(refPairs29[0].medianHz));
            pushShadowSentenceMetricsV29({
              pauseRatio: Math.round((userPausesMs29 / refPausesMs29) * 1000) / 1000,
              pitchResetDeltaSt: Math.round(resetSt29 * 1000) / 1000,
              mps: mps29,
            });
          }
          updateShadowProsodyContinuityV29();
          updateShadowPoolAdaptiveV29();
        } catch (_) {}
        // v1.7.6：最新跟读评分记录纳入媒体增量同步出站载荷（fire-and-forget）
        fireQueueMediaSyncV26();
        setStatusText('🏆 跟读评分 ' + res.overallScore + ' 分（' + res.grade + ' 档）· 音高 ' +
          res.pitchScore + ' / 节奏 ' + res.rhythmScore + ' / 命中 ' +
          Math.round(res.hitRate * 100) + '%');
        return { ok: true, result: res, source: state.shadowSource };
      } catch (_) {
        return { ok: false, reason: 'SCORE_FAILED' };
      }
    }

    // 原声/跟读双轨半透明重叠画布（#ab-shadow-overlay-canvas）：computeWaveformPeaks 120 桶
    // × computeShadowingWaveOverlay 归一化差分 → 原声青色 rgba(56,189,248,0.55) +
    // 跟读琥珀 rgba(251,191,36,0.45) 同屏居中对称重叠；无音频时确定性提示文案
    function renderShadowOverlayCanvas() {
      try {
        const canvas = els.abShadowOverlayCanvas;
        if (!canvas) return null;
        const ref = getShadowRefSamples();
        const user = state.shadowUserSamples;
        const ctx2d = (typeof canvas.getContext === 'function') ? canvas.getContext('2d') : null;
        const w = Number(canvas.width) || 600;
        const h = Number(canvas.height) || 120;
        if (!ref || !ref.samples || !ref.samples.length || !user || !user.length) {
          try {
            if (ctx2d && typeof ctx2d.clearRect === 'function' && typeof ctx2d.fillText === 'function') {
              ctx2d.clearRect(0, 0, w, h);
              ctx2d.fillStyle = '#64748b';
              ctx2d.font = '13px sans-serif';
              ctx2d.textAlign = 'center';
              ctx2d.textBaseline = 'middle';
              ctx2d.fillText('🔇 暂无跟读音频（录音或注入样本后自动绘制）', w / 2, h / 2);
            }
          } catch (_) {}
          return { ok: false, reason: 'NO_AUDIO' };
        }
        if (!ctx2d || typeof ctx2d.clearRect !== 'function' || typeof ctx2d.fillRect !== 'function') {
          return { ok: false, reason: 'NO_CANVAS_2D' };
        }
        const refPeaks = computeWaveformPeaks(ref.samples, WAVEFORM_PEAK_DEFAULT_BUCKETS);
        const userPeaks = computeWaveformPeaks(user, WAVEFORM_PEAK_DEFAULT_BUCKETS);
        const overlay = computeShadowingWaveOverlay(refPeaks, userPeaks);
        ctx2d.clearRect(0, 0, w, h);
        const drawTrack = function (peaks, color) {
          ctx2d.fillStyle = color;
          const bc = peaks.length;
          for (let i = 0; i < bc; i++) {
            const bar = Math.round(peaks[i] * (h / 2 - 2));
            if (bar <= 0) continue;
            const x0 = Math.floor((i * w) / bc);
            const x1 = Math.floor(((i + 1) * w) / bc);
            ctx2d.fillRect(x0, h / 2 - bar, Math.max(1, x1 - x0), bar * 2);
          }
        };
        drawTrack(overlay.refPeaks, 'rgba(56,189,248,0.55)');   // 原声轨（青）
        drawTrack(overlay.userPeaks, 'rgba(251,191,36,0.45)');  // 跟读轨（琥珀）
        return {
          ok: true,
          bucketCount: overlay.bucketCount,
          diffAbsMax: overlay.diffAbsMax,
          refSampleRate: ref.sampleRate,
        };
      } catch (_) {
        return null;
      }
    }

    // —— v1.7.6（Round 26 分工B）OBS-25-1 底噪校准 / 媒体同步载荷出站 / 三舱同步胶囊 ——

    // chrome.storage.local 优先 + localStorage 回退的轻量读写（校准配置 / 出站载荷共用；
    // Node 沙箱两者皆缺 → resolve null / 静默跳过，绝不抛异常）
    function storageGetV26(key) {
      return new Promise(function (resolve) {
        try {
          if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
              chrome.storage.local && typeof chrome.storage.local.get === 'function') {
            Promise.resolve(chrome.storage.local.get(key))
              .then(function (bag) { resolve((bag && bag[key] != null) ? bag[key] : null); },
                    function () { resolve(null); });
            return;
          }
          const ls = win && win.localStorage;
          if (ls && typeof ls.getItem === 'function') {
            const raw = ls.getItem(String(key));
            resolve(raw ? JSON.parse(raw) : null);
            return;
          }
        } catch (_) {}
        resolve(null);
      });
    }
    function storageSetV26(key, value) {
      try {
        if (typeof chrome !== 'undefined' && chrome && chrome.storage &&
            chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          const bag = {};
          bag[key] = value;
          const r = chrome.storage.local.set(bag);
          if (r && typeof r.catch === 'function') r.catch(function () {});
          return true;
        }
        const ls = win && win.localStorage;
        if (ls && typeof ls.setItem === 'function') {
          ls.setItem(String(key), JSON.stringify(value));
          return true;
        }
      } catch (_) {}
      return false;
    }

    // getUserMedia 竞速（SHADOW_CALIB_GUM_TIMEOUT_MS 超时即拒绝；无 API → NO_MIC_API）
    function gumCalibV26(constraints) {
      return new Promise(function (resolve, reject) {
        let done = false;
        const finish = function (ok, val) {
          if (done) return;
          done = true;
          if (ok) resolve(val);
          else reject(val);
        };
        const timer = setTimeout(function () { finish(false, new Error('CALIB_GUM_TIMEOUT')); },
          SHADOW_CALIB_GUM_TIMEOUT_MS);
        try {
          const nav = win.navigator;
          if (!nav || !nav.mediaDevices || typeof nav.mediaDevices.getUserMedia !== 'function') {
            clearTimeout(timer);
            finish(false, new Error('NO_MIC_API'));
            return;
          }
          nav.mediaDevices.getUserMedia(constraints).then(function (stream) {
            clearTimeout(timer);
            finish(true, stream);
          }, function (err) {
            clearTimeout(timer);
            finish(false, err || new Error('CALIB_GUM_FAILED'));
          });
        } catch (e) {
          clearTimeout(timer);
          finish(false, e || new Error('CALIB_GUM_FAILED'));
        }
      });
    }

    // 真机环境采样：getUserMedia 拿流 → ScriptProcessor 聚合至 ≥200ms 窗口（600ms 兜底）；
    // 任一环节异常一律静默清理后向上抛（由 calibrateAmbientNoiseFloor 统一降级）
    async function captureAmbientMicSamplesV26() {
      const stream = await gumCalibV26({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      let ctx = null;
      let srcNode = null;
      let proc = null;
      const cleanup = function () {
        try { if (proc) { proc.disconnect(); proc.onaudioprocess = null; } } catch (_) {}
        try { if (srcNode && typeof srcNode.disconnect === 'function') srcNode.disconnect(); } catch (_) {}
        try { if (ctx && typeof ctx.close === 'function') ctx.close(); } catch (_) {}
        try {
          if (stream && typeof stream.getTracks === 'function') {
            const tracks = stream.getTracks();
            for (let i = 0; i < tracks.length; i++) {
              try { if (typeof tracks[i].stop === 'function') tracks[i].stop(); } catch (_) {}
            }
          }
        } catch (_) {}
      };
      try {
        const Ctx = win.AudioContext || win.webkitAudioContext;
        if (!Ctx) throw new Error('NO_AUDIO_CTX');
        ctx = new Ctx();
        const sr0 = (Number(ctx.sampleRate) > 0) ? Number(ctx.sampleRate) : SHADOW_CALIB_DEFAULT_SAMPLE_RATE;
        srcNode = ctx.createMediaStreamSource(stream);
        proc = (typeof ctx.createScriptProcessor === 'function') ? ctx.createScriptProcessor(1024, 1, 1) : null;
        if (!proc) throw new Error('NO_SCRIPT_PROCESSOR');
        const windowLen = Math.max(1, Math.round((SHADOW_CALIB_WINDOW_MS / 1000) * sr0));
        const chunks = [];
        let total = 0;
        const merged = await new Promise(function (resolve, reject) {
          let settled = false;
          const finishOk = function () {
            if (settled) return;
            settled = true;
            const m = new Float32Array(total);
            let off = 0;
            for (let i = 0; i < chunks.length; i++) { m.set(chunks[i], off); off += chunks[i].length; }
            cleanup();
            resolve(m);
          };
          const timer = setTimeout(finishOk, 600); // 采集不足 200ms 的兜底收口（600ms 上限）
          try {
            proc.onaudioprocess = function (ev) {
              try {
                const d = (ev && ev.inputBuffer && typeof ev.inputBuffer.getChannelData === 'function')
                  ? ev.inputBuffer.getChannelData(0) : null;
                if (d && d.length) { chunks.push(new Float32Array(d)); total += d.length; }
                if (!settled && total >= windowLen) {
                  settled = true;
                  clearTimeout(timer);
                  finishOk();
                }
              } catch (_) {}
            };
            srcNode.connect(proc);
            proc.connect(ctx.destination);
          } catch (e) {
            settled = true;
            clearTimeout(timer);
            cleanup();
            reject(e || new Error('CALIB_CAPTURE_FAILED'));
          }
        });
        return { samples: merged, sampleRate: sr0 };
      } catch (e) {
        cleanup();
        throw e;
      }
    }

    // 「🎚️ 底噪校准」入口（按钮 click 专用）：真机 getUserMedia 200ms 环境采样 →
    // calibrateShadowNoiseFloor；无麦克风/无头环境自动降级确定性样本
    // （synthesizeShadowAmbientSamples），校准结果持久化 jpMediaShadowCalibration 并
    // 纳入媒体同步出站载荷；绝不抛未捕获异常
    async function calibrateAmbientNoiseFloor() {
      let samples = null;
      let rate = SHADOW_CALIB_DEFAULT_SAMPLE_RATE;
      let source = 'deterministic';
      let sourceLabel = '确定性降级样本';
      try {
        if (els.mediaShadowCalibrateBtn && els.mediaShadowCalibrateBtn.classList) {
          els.mediaShadowCalibrateBtn.classList.add('is-calibrating');
        }
      } catch (_) {}
      try {
        const mic = await captureAmbientMicSamplesV26();
        if (mic && mic.samples && mic.samples.length) {
          samples = mic.samples;
          rate = mic.sampleRate || rate;
          source = 'mic';
          sourceLabel = '真实麦克风采样';
        }
      } catch (_) { samples = null; }
      try {
        if (els.mediaShadowCalibrateBtn && els.mediaShadowCalibrateBtn.classList) {
          els.mediaShadowCalibrateBtn.classList.remove('is-calibrating');
        }
      } catch (_) {}
      if (!samples || !samples.length) {
        samples = synthesizeShadowAmbientSamples({ sampleRate: rate });
        source = 'deterministic';
        sourceLabel = '确定性降级样本';
      }
      const res = calibrateShadowNoiseFloor(samples, { sampleRate: rate });
      const out = Object.assign({}, res, {
        source: source,
        calibratedAt: Date.now(),
      });
      if (out.ok) {
        state.shadowNoiseFloorCalibration = out;
        try { storageSetV26(JP_MEDIA_SHADOW_CALIBRATION_KEY, out); } catch (_) {}
        // v1.7.7：校准结果同步写入当前活跃底噪档案（silenceRms + calibratedAt 刷新，
        // 重校准提醒随之解除；档案管理失败静默跳过，不影响校准主链路）
        try {
          const profRes = manageShadowNoiseProfile('set', state.shadowNoiseProfileStore, {
            profileId: (state.shadowNoiseProfileStore &&
              state.shadowNoiseProfileStore.activeProfileId) || SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE,
            silenceRms: out.recommendedSilenceRms,
            calibratedAt: out.calibratedAt,
            nowMs: out.calibratedAt,
          });
          if (profRes && profRes.ok) {
            state.shadowNoiseProfileStore = {
              activeProfileId: profRes.activeProfileId,
              profiles: profRes.profiles,
              updatedAt: profRes.updatedAt,
            };
            try { storageSetV26(SHADOW_NOISE_PROFILE_STORE_KEY, state.shadowNoiseProfileStore); } catch (_) {}
          }
        } catch (_) {}
        try { updateShadowRecalHintV27(); } catch (_) {}
        try {
          if (els.mediaShadowCalibrateStatus) {
            els.mediaShadowCalibrateStatus.hidden = false;
            els.mediaShadowCalibrateStatus.textContent = '🎚️ 门限 ' + out.recommendedSilenceRms +
              '（底噪 ' + out.noiseFloorRms + (out.clamped ? ' · 已钳制' : '') + '）';
          }
        } catch (_) {}
        try {
          setStatusText('🎚️ 底噪校准完成（' + sourceLabel + '）：推荐静音门限 ' +
            out.recommendedSilenceRms + '（钳制区间 [' + SHADOW_CALIB_SILENCE_RMS_MIN + ', ' +
            SHADOW_CALIB_SILENCE_RMS_MAX + ']' + (out.clamped ? '，已钳制' : '') + '）');
        } catch (_) {}
        fireQueueMediaSyncV26();
      } else {
        try {
          setStatusText('⚠️ 底噪校准失败（沿用默认静音门限 ' + SHADOW_YIN_DEFAULT_SILENCE_RMS + '）');
        } catch (_) {}
      }
      return out;
    }

    // 启动回灌：jpMediaShadowCalibration → state.shadowNoiseFloorCalibration（跨会话沿用门限）
    function hydrateShadowNoiseFloorCalibration() {
      return Promise.resolve().then(function () { return storageGetV26(JP_MEDIA_SHADOW_CALIBRATION_KEY); })
        .then(function (saved) {
          try {
            const norm = normalizeMediaSyncCalibration(saved);
            if (norm && saved) {
              state.shadowNoiseFloorCalibration = Object.assign({}, saved, norm, {
                ok: true,
                source: saved.source || 'ambient',
              });
            }
            return state.shadowNoiseFloorCalibration;
          } catch (_) {
            return null;
          }
        });
    }

    // —— v1.7.7（Round 27 分工B）莫拉音调核可视化 / 节奏停顿徽章 / 多环境底噪档案 ——

    // 当前跟读目标句日文文本：活跃字幕句优先，其次 A-B 收集册最近选区 jpText（纯字符串；
    // 无任何来源 → ''，调用方据此跳过莫拉分析）
    function getCurrentShadowJpTextV27() {
      try {
        const cue = state.cues && state.cues[state.activeCueIndex];
        if (cue && cue.text && String(cue.text).trim()) return String(cue.text).trim();
        const segs = Array.isArray(state.abSavedSegments) ? state.abSavedSegments : [];
        for (let i = segs.length - 1; i >= 0; i--) {
          const t = String(segs[i] && segs[i].jpText || '').trim();
          if (t) return t;
        }
      } catch (_) {}
      return '';
    }

    // 与 extractPitchContourYin 同网格口径（frameMs 40 / hopMs 10）的逐帧 RMS 包络
    // （供 analyzeShadowRhythmAndPauses 停顿游程检出；输入零突变）
    function computeRmsEnvelopeV27(samples, options) {
      try {
        const src = (samples && typeof samples.length === 'number' && samples.length > 0) ? samples : null;
        if (!src) return [];
        const o = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
        let sr = Number(o.sampleRate);
        if (!Number.isFinite(sr) || sr <= 0) sr = AB_WAV_DEFAULT_SAMPLE_RATE;
        let frameMs = Number(o.frameMs);
        if (!Number.isFinite(frameMs) || frameMs <= 0) frameMs = SHADOW_YIN_DEFAULT_FRAME_MS;
        let hopMs = Number(o.hopMs);
        if (!Number.isFinite(hopMs) || hopMs <= 0) hopMs = SHADOW_YIN_DEFAULT_HOP_MS;
        const frameLen = Math.max(1, Math.round((frameMs / 1000) * sr));
        const hopLen = Math.max(1, Math.round((hopMs / 1000) * sr));
        const envelope = [];
        for (let start = 0; start + frameLen <= src.length; start += hopLen) {
          envelope.push(rmsOfWindowV26(src, start, frameLen));
        }
        return envelope;
      } catch (_) {
        return [];
      }
    }

    // 莫拉音调核可视化条渲染（#shadow-mora-pitch-strip）：逐拍 .mora-cell（假名 + 期望
    // H/L + 实测高低调 + ┐核位标记 + .is-mora-mismatch 失配高亮）；alignment/kernelEval
    // 任一缺失 → hidden 兜底；元素缺失静默跳过（Node 沙箱无 DOM）
    function renderMoraPitchStrip(alignment, kernelEval) {
      try {
        const strip = els.shadowMoraPitchStrip;
        if (!strip) return null;
        if (!alignment || alignment.ok !== true || !Array.isArray(alignment.moraFrames) ||
            !alignment.moraFrames.length) {
          try { strip.hidden = true; strip.innerHTML = ''; } catch (_) {}
          return { ok: false, reason: 'NO_ALIGNMENT' };
        }
        const diag = (kernelEval && kernelEval.ok === true && Array.isArray(kernelEval.moraDiagnostics))
          ? kernelEval.moraDiagnostics : null;
        const kernelIdx = (kernelEval && kernelEval.ok === true &&
            Number.isInteger(kernelEval.expectedKernelIndex)) ? kernelEval.expectedKernelIndex : null;
        const cells = [];
        for (let j = 0; j < alignment.moraFrames.length; j++) {
          const mf = alignment.moraFrames[j];
          const dg = diag && diag[j] ? diag[j] : null;
          const token = String(mf.token == null ? '' : mf.token);
          const expHigh = dg ? dg.expected : null;
          const actHigh = (mf.voiced && mf.actualHigh != null) ? mf.actualHigh : null;
          const matchCls = (dg && dg.match === false) ? ' is-mora-mismatch' : '';
          const silentCls = mf.voiced ? '' : ' is-silent';
          const kernelCls = (kernelIdx != null && j === kernelIdx) ? ' is-kernel' : '';
          cells.push('<span class="mora-cell' + silentCls + matchCls + kernelCls + '">' +
            '<span class="mora-expected">' + (expHigh === 1 ? 'H' : expHigh === 0 ? 'L' : '·') + '</span>' +
            '<span class="mora-token">' + token + '</span>' +
            '<span class="mora-actual">' + (actHigh === 1 ? '高' : actHigh === 0 ? '低' : '·') + '</span>' +
            '</span>');
        }
        try { strip.innerHTML = cells.join(''); strip.hidden = false; } catch (_) {}
        return { ok: true, cellCount: cells.length, kernelIndex: kernelIdx };
      } catch (_) {
        return null;
      }
    }

    // 节奏停顿指标徽章渲染（#shadow-rhythm-metrics）：MPS + 速度档 + 异常停顿；偏速档
    // 追加 .is-tempo-off 高亮；数据缺失 → hidden 兜底
    function renderRhythmMetrics(rhythm) {
      try {
        const el = els.shadowRhythmMetrics;
        if (!el) return null;
        if (!rhythm || rhythm.ok !== true) {
          try { el.hidden = true; el.textContent = ''; } catch (_) {}
          return { ok: false, reason: 'NO_RHYTHM' };
        }
        const gradeLabel = rhythm.tempoGrade === 'fast' ? '偏快'
          : rhythm.tempoGrade === 'slow' ? '偏慢'
          : rhythm.tempoGrade === 'on-tempo' ? '合速' : '未知';
        try {
          el.textContent = '⏱ MPS ' + rhythm.moraPerSecond + ' · ' + gradeLabel +
            ' · 停顿 ' + rhythm.detectedPauses.length + '（异常 ' + rhythm.unexpectedPauseCount + '）';
          el.hidden = false;
          if (el.classList && typeof el.classList.toggle === 'function') {
            el.classList.toggle('is-tempo-off',
              rhythm.tempoGrade === 'fast' || rhythm.tempoGrade === 'slow');
          }
        } catch (_) {}
        return { ok: true, gradeLabel: gradeLabel };
      } catch (_) {
        return null;
      }
    }

    // 底噪校准档案选择器 → manageShadowNoiseProfile('switch') 持久化 + 重校准提醒刷新
    function applyShadowNoiseProfileSelection() {
      try {
        const sel = els.shadowNoiseProfileSelect;
        const pid = (sel && typeof sel.value === 'string' && sel.value)
          ? sel.value : SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE;
        const res = manageShadowNoiseProfile('switch', state.shadowNoiseProfileStore, {
          profileId: pid,
          nowMs: Date.now(),
        });
        if (res && res.ok) {
          state.shadowNoiseProfileStore = {
            activeProfileId: res.activeProfileId,
            profiles: res.profiles,
            updatedAt: res.updatedAt,
          };
          try { storageSetV26(SHADOW_NOISE_PROFILE_STORE_KEY, state.shadowNoiseProfileStore); } catch (_) {}
          try { setStatusText('🎚️ 底噪档案切换：' + (SHADOW_NOISE_PROFILE_LABELS[pid] || pid) +
            '（推荐静音门限 ' + res.activeSilenceRms + '）'); } catch (_) {}
        }
        updateShadowRecalHintV27();
        return res || { ok: false };
      } catch (_) {
        return { ok: false };
      }
    }

    // 重校准提醒微标刷新（#shadow-recal-hint）：活跃档 7 天超期 / 从未校准 → 显示
    function updateShadowRecalHintV27() {
      try {
        const hint = els.shadowRecalHint;
        if (!hint) return false;
        const res = manageShadowNoiseProfile('get', state.shadowNoiseProfileStore, { nowMs: Date.now() });
        const need = !!(res && res.ok && res.recalibrationNeeded);
        try { hint.hidden = !need; } catch (_) {}
        return need;
      } catch (_) {
        return false;
      }
    }

    // 启动回灌：jpMediaShadowNoiseProfile → manageShadowNoiseProfile 归一化缓存 + 选择器
    // 回显 + 重校准提醒（档案切换伴随的校准配置迁移不覆盖 shadowNoiseFloorCalibration）
    function hydrateShadowNoiseProfile() {
      return Promise.resolve().then(function () { return storageGetV26(SHADOW_NOISE_PROFILE_STORE_KEY); })
        .then(function (saved) {
          try {
            const res = manageShadowNoiseProfile('get', saved, { nowMs: Date.now() });
            if (res && res.ok) {
              state.shadowNoiseProfileStore = {
                activeProfileId: res.activeProfileId,
                profiles: res.profiles,
                updatedAt: res.updatedAt,
              };
            }
            const sel = els.shadowNoiseProfileSelect;
            if (sel && state.shadowNoiseProfileStore) {
              try { sel.value = state.shadowNoiseProfileStore.activeProfileId; } catch (_) {}
            }
            updateShadowRecalHintV27();
            return state.shadowNoiseProfileStore;
          } catch (_) {
            return null;
          }
        });
    }

    // —— v1.7.8（Round 28 分工B）连读徽章 / 尝试趋势微折线 / 帧池诊断 / 尝试历史 ——

    // jpMediaShadowAttemptHistory 归一化（version / maxPerCue / itemsByCueKey / updatedAt
    // 四键形态；itemsByCueKey 仅保留条目为含有限 ts 对象的数组，每键封顶
    // SHADOW_HISTORY_MAX_ATTEMPTS；非法输入返回缺省形态）
    function normalizeShadowAttemptHistoryV28(raw) {
      const store = { version: 'r28-shadow-history-v1', maxPerCue: SHADOW_HISTORY_MAX_ATTEMPTS,
        itemsByCueKey: {}, updatedAt: 0 };
      try {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return store;
        if (raw.version === 'r28-shadow-history-v1') store.version = raw.version;
        const at = Number(raw.updatedAt);
        if (Number.isFinite(at) && at > 0) store.updatedAt = Math.floor(at);
        const byKey = (raw.itemsByCueKey && typeof raw.itemsByCueKey === 'object' && !Array.isArray(raw.itemsByCueKey))
          ? raw.itemsByCueKey : {};
        const keys = Object.keys(byKey);
        for (let i = 0; i < keys.length; i++) {
          const arr = byKey[keys[i]];
          if (!Array.isArray(arr)) continue;
          const items = arr.filter((it) => it && typeof it === 'object' && !Array.isArray(it) &&
            Number.isFinite(Number(it.ts)));
          if (items.length) store.itemsByCueKey[keys[i]] = items.slice(-SHADOW_HISTORY_MAX_ATTEMPTS);
        }
        return store;
      } catch (_) {
        return store;
      }
    }

    // 连读语调自然度徽章渲染（#shadow-sandhi-intonation-badge）：文案 '🔗 连读 <档> <分>'，
    // is-grade-native/fluent/stiff/choppy 四档状态类（先清旧档再落新档）；非法 → hidden 兜底
    function renderShadowSandhiBadgeV28(sandhiEval) {
      try {
        const badge = els.shadowSandhiIntonationBadge;
        if (!badge) return { ok: false, reason: 'NO_ELEMENT' };
        const grades = ['is-grade-native', 'is-grade-fluent', 'is-grade-stiff', 'is-grade-choppy'];
        if (!sandhiEval || sandhiEval.ok !== true || !Number.isFinite(Number(sandhiEval.sandhiScore)) ||
            !sandhiEval.phraseNaturalnessGrade) {
          try {
            badge.hidden = true;
            badge.textContent = '';
            grades.forEach((g) => { if (badge.classList) badge.classList.remove(g); });
          } catch (_) {}
          return { ok: false, reason: 'NO_SANDHI_EVAL' };
        }
        const score = Math.max(0, Math.min(100, Math.round(Number(sandhiEval.sandhiScore))));
        const grade = String(sandhiEval.phraseNaturalnessGrade);
        const zh = { 'native-like': '地道', 'fluent': '流畅', 'stiff': '生硬', 'choppy': '破碎' }[grade] || '—';
        const gradeCls = 'is-grade-' + ({ 'native-like': 'native', 'fluent': 'fluent',
          'stiff': 'stiff', 'choppy': 'choppy' }[grade] || 'choppy');
        try {
          grades.forEach((g) => { if (badge.classList) badge.classList.remove(g); });
          if (badge.classList) badge.classList.add(gradeCls);
          badge.textContent = '🔗 连读 ' + zh + ' ' + score;
          badge.hidden = false;
        } catch (_) {}
        return { ok: true, grade: grade, score: score };
      } catch (_) {
        return { ok: false, reason: 'RENDER_FAILED' };
      }
    }

    // 多次跟读进步趋势微折线渲染（#shadow-attempt-sparkline）：每尝试一颗 .spark-dot
    // （data-seq/data-score），顽固弱拍追加 .spark-weak > em.is-persistent-weak-mora 红标；
    // model 缺失 → hidden 兜底
    function renderShadowAttemptSparklineV28(model) {
      try {
        const box = els.shadowAttemptSparkline;
        if (!box) return { ok: false, reason: 'NO_ELEMENT' };
        if (!model || !Array.isArray(model.sparklinePoints) || !model.sparklinePoints.length) {
          try { box.hidden = true; box.innerHTML = ''; } catch (_) {}
          return { ok: false, reason: 'NO_MODEL' };
        }
        const dots = model.sparklinePoints.map((p) =>
          '<i class="spark-dot" data-seq="' + p.seq + '" data-score="' + p.score + '"></i>').join('');
        const weak = (Array.isArray(model.persistentWeakMoraIndices) && model.persistentWeakMoraIndices.length)
          ? '<span class="spark-weak">' + model.persistentWeakMoraIndices.map((w) =>
              '<em class="is-persistent-weak-mora" data-mora="' + w + '">拍' + (w + 1) + '</em>').join('') + '</span>'
          : '';
        try { box.innerHTML = dots + weak; box.hidden = false; } catch (_) {}
        return { ok: true, pointCount: model.sparklinePoints.length,
          weakCount: Array.isArray(model.persistentWeakMoraIndices) ? model.persistentWeakMoraIndices.length : 0 };
      } catch (_) {
        return { ok: false, reason: 'RENDER_FAILED' };
      }
    }

    // 帧池复用性能角标渲染（#shadow-frame-pool-stat）：文案 '🧩 帧池 <命中率%>%（复用 n/新 m ·
    // 省 KB）'；poolResult 缺失 → hidden 兜底
    function renderShadowFramePoolStatV28(poolResult) {
      try {
        const stat = els.shadowFramePoolStat;
        if (!stat) return { ok: false, reason: 'NO_ELEMENT' };
        if (!poolResult || poolResult.ok !== true || !Number.isFinite(Number(poolResult.poolHitRatio))) {
          try { stat.hidden = true; stat.textContent = ''; } catch (_) {}
          return { ok: false, reason: 'NO_POOL_RESULT' };
        }
        try {
          stat.textContent = '🧩 帧池 ' + Math.round(Number(poolResult.poolHitRatio) * 100) + '%（复用 ' +
            poolResult.reusedBufferCount + '/新 ' + poolResult.allocatedNewCount + ' · 省 ' +
            Math.round(Number(poolResult.estimatedSavedBytes) / 1024) + 'KB）';
          stat.hidden = false;
        } catch (_) {}
        return { ok: true, poolHitRatio: Number(poolResult.poolHitRatio),
          reusedBufferCount: poolResult.reusedBufferCount,
          allocatedNewCount: poolResult.allocatedNewCount,
          estimatedSavedBytes: poolResult.estimatedSavedBytes };
      } catch (_) {
        return { ok: false, reason: 'RENDER_FAILED' };
      }
    }

    // 帧池预算诊断推进：按当前跟读样本长度换算请求数（clamp [1,16]），推进池空闲缓冲数
    // 并刷新性能角标（确定性池预算模型，供长音频连续跟读 GC 抖动诊断）
    function updateShadowFramePoolV28() {
      try {
        const len = (state.shadowUserSamples && state.shadowUserSamples.length) ? state.shadowUserSamples.length : 0;
        const requested = Math.min(SHADOW_FRAME_POOL_MAX_BUFFERS,
          Math.max(1, Math.ceil(len / SHADOW_AUDIO_FRAME_SIZE)));
        const pool = (state.shadowFramePool && typeof state.shadowFramePool === 'object')
          ? state.shadowFramePool : {};
        const res = optimizeShadowAudioFramePool(
          { requestedBuffers: requested, frameSize: SHADOW_AUDIO_FRAME_SIZE }, pool);
        try {
          const freeNow = Number.isFinite(Number(pool.freeBufferCount))
            ? Number(pool.freeBufferCount) : SHADOW_FRAME_POOL_MAX_BUFFERS;
          pool.freeBufferCount = Math.max(0, freeNow - res.allocatedNewCount);
          state.shadowFramePool = pool;
        } catch (_) {}
        renderShadowFramePoolStatV28(res);
        return res;
      } catch (_) {
        return { ok: false, reason: 'POOL_FAILED' };
      }
    }

    // 跟读尝试历史写入：由音调核评测/节奏/连读评分组一条记录（ts / kernelMatchRate /
    // moraPerSecond / rhythmScore / sandhiScore / mismatchedMoraIndices），读改写
    // jpMediaShadowAttemptHistory（单句封顶 SHADOW_HISTORY_MAX_ATTEMPTS 条），建模并刷新微折线
    function recordShadowAttemptV28() {
      return Promise.resolve().then(function () { return storageGetV26(SHADOW_HISTORY_STORAGE_KEY); })
        .then(function (raw) {
          try {
            const kernel = state.shadowMoraKernelEval;
            if (!kernel || kernel.ok !== true || !Number.isFinite(Number(kernel.patternAccuracy))) {
              return { ok: false, reason: 'NO_KERNEL_EVAL' };
            }
            const rhythm = state.shadowRhythm;
            const sandhi = state.shadowSandhiEval;
            const mps = (rhythm && Number.isFinite(Number(rhythm.moraPerSecond)) && Number(rhythm.moraPerSecond) > 0)
              ? Math.round(Number(rhythm.moraPerSecond) * 1000) / 1000 : null;
            const rs = (rhythm && Number.isFinite(Number(rhythm.rhythmScore)))
              ? Math.max(0, Math.min(100, Math.round(Number(rhythm.rhythmScore)))) : null;
            const ss = (sandhi && Number.isFinite(Number(sandhi.sandhiScore)))
              ? Math.max(0, Math.min(100, Math.round(Number(sandhi.sandhiScore)))) : null;
            const mm = (kernel && Array.isArray(kernel.errorMoraIndices))
              ? kernel.errorMoraIndices.filter((n) => Number.isInteger(n) && n >= 0) : [];
            const record = {
              ts: Date.now(),
              kernelMatchRate: Math.round(Number(kernel.patternAccuracy) * 1000) / 1000,
              moraPerSecond: mps,
              rhythmScore: rs,
              sandhiScore: ss,
              mismatchedMoraIndices: mm,
            };
            const store = normalizeShadowAttemptHistoryV28(raw);
            const cueKey = getCurrentShadowJpTextV27() || state.mediaFileName || '';
            if (!cueKey) return { ok: false, reason: 'NO_CUE_KEY' };
            const list = Array.isArray(store.itemsByCueKey[cueKey]) ? store.itemsByCueKey[cueKey] : [];
            list.push(record);
            store.itemsByCueKey[cueKey] = list.slice(-SHADOW_HISTORY_MAX_ATTEMPTS);
            store.updatedAt = record.ts;
            state.shadowAttemptHistory = store;
            return Promise.resolve(storageSetV26(SHADOW_HISTORY_STORAGE_KEY, store)).then(function () {
              try {
                const model = buildShadowAttemptProgressModel(store.itemsByCueKey[cueKey], { cueKey: cueKey });
                renderShadowAttemptSparklineV28(model);
                return { ok: true, cueKey: cueKey, attemptCount: model.attemptCount };
              } catch (_) {
                return { ok: true, cueKey: cueKey, attemptCount: 0 };
              }
            });
          } catch (_) {
            return { ok: false, reason: 'RECORD_FAILED' };
          }
        });
    }

    // 启动回灌：jpMediaShadowAttemptHistory → 归一化缓存（供载荷挂载 attemptCount 与微折线首绘）
    function hydrateShadowAttemptHistoryV28() {
      return Promise.resolve().then(function () { return storageGetV26(SHADOW_HISTORY_STORAGE_KEY); })
        .then(function (raw) {
          try {
            state.shadowAttemptHistory = normalizeShadowAttemptHistoryV28(raw);
            return state.shadowAttemptHistory;
          } catch (_) {
            return null;
          }
        });
    }

    // —— v1.7.9（Round 29 分工B）：人工听感反馈校准 / 跨句韵律连贯 / 帧池自适应压力 ——
    // API.version frozen at '1.7.1' until v1.8.0

    // 听感校准档案归一化（jpMediaVoiceCalibrationProfile）：{ version, maxSamples, samples,
    // calibratedProfile, updatedAt }，样本环形封顶 VOICE_CAL_PROFILE_MAX_SAMPLES(20) 条；
    // 任何异常返回默认空形态（零破坏兜底）
    function normalizeVoiceCalibrationProfileV29(raw) {
      const store = {
        version: VOICE_CALIBRATION_SCHEMA_VERSION,
        maxSamples: VOICE_CAL_PROFILE_MAX_SAMPLES,
        samples: [],
        calibratedProfile: null,
        updatedAt: 0,
      };
      try {
        const src = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
        const list = Array.isArray(src.samples) ? src.samples : [];
        const valid = [];
        for (let i = 0; i < list.length && valid.length < VOICE_CAL_PROFILE_MAX_SAMPLES; i++) {
          const s = list[i];
          if (!s || typeof s !== 'object' || Array.isArray(s)) continue;
          const ts = Number(s.ts);
          if (!Number.isFinite(ts) || ts <= 0) continue;
          valid.push({
            ts: Math.floor(ts),
            expectedGrade: String(s.expectedGrade == null ? '' : s.expectedGrade),
            userPerceivedGrade: String(s.userPerceivedGrade == null ? '' : s.userPerceivedGrade),
            measuredPitchDeltaSt: Number.isFinite(Number(s.measuredPitchDeltaSt)) ? Number(s.measuredPitchDeltaSt) : null,
            measuredMps: Number.isFinite(Number(s.measuredMps)) ? Number(s.measuredMps) : null,
            snrDb: Number.isFinite(Number(s.snrDb)) ? Number(s.snrDb) : null,
          });
        }
        store.samples = valid.slice(-VOICE_CAL_PROFILE_MAX_SAMPLES);
        const cp = src.calibratedProfile;
        if (cp && typeof cp === 'object' && !Array.isArray(cp) &&
            cp.schemaVersion === VOICE_CALIBRATION_SCHEMA_VERSION) {
          store.calibratedProfile = {
            schemaVersion: VOICE_CALIBRATION_SCHEMA_VERSION,
            pitchToleranceSt: Number.isFinite(Number(cp.pitchToleranceSt)) ? Number(cp.pitchToleranceSt) : VOICE_CAL_BASE_PITCH_TOLERANCE_ST,
            mpsBoundary: Number.isFinite(Number(cp.mpsBoundary)) ? Number(cp.mpsBoundary) : VOICE_CAL_BASE_MPS_BOUNDARY,
            sampleCount: Number.isFinite(Number(cp.sampleCount)) ? Math.max(0, Math.floor(Number(cp.sampleCount))) : 0,
            confidenceGrade: String(cp.confidenceGrade == null ? '' : cp.confidenceGrade),
          };
        }
        const up = Number(src.updatedAt);
        store.updatedAt = Number.isFinite(up) && up > 0 ? Math.floor(up) : 0;
        return store;
      } catch (_) {
        return store;
      }
    }

    // 听感校准状态胶囊渲染（#shadow-voice-calibration-pill）：文案 '🎤 校准 <档> · n条'，
    // is-confidence-high/moderate/low-sample/uncalibrated 四档状态类；无有效校准档案 →
    // hidden 兜底（未校准不占位）
    function renderShadowVoiceCalibrationPillV29(calibEval) {
      try {
        const pill = els.shadowVoiceCalibrationPill;
        if (!pill) return { ok: false, reason: 'NO_ELEMENT' };
        const confCls = ['is-confidence-high', 'is-confidence-moderate',
          'is-confidence-low-sample', 'is-confidence-uncalibrated'];
        if (!calibEval || calibEval.ok !== true || !calibEval.calibratedProfile ||
            !calibEval.calibratedProfile.schemaVersion) {
          try {
            pill.hidden = true;
            pill.textContent = '';
            confCls.forEach((g) => { if (pill.classList) pill.classList.remove(g); });
          } catch (_) {}
          return { ok: false, reason: 'NO_CALIBRATED_PROFILE' };
        }
        const cp = calibEval.calibratedProfile;
        const zh = { 'high': '高置信', 'moderate': '中置信', 'low-sample': '样本不足',
          'uncalibrated': '未校准' }[cp.confidenceGrade] || '—';
        const confClass = 'is-confidence-' + ({ 'high': 'high', 'moderate': 'moderate',
          'low-sample': 'low-sample', 'uncalibrated': 'uncalibrated' }[cp.confidenceGrade] || 'uncalibrated');
        try {
          confCls.forEach((g) => { if (pill.classList) pill.classList.remove(g); });
          if (pill.classList) pill.classList.add(confClass);
          pill.textContent = '🎤 校准 ' + zh + ' · ' + Math.max(0, Math.round(Number(cp.sampleCount) || 0)) + '条';
          pill.hidden = false;
        } catch (_) {}
        return { ok: true, confidenceGrade: cp.confidenceGrade, sampleCount: cp.sampleCount };
      } catch (_) {
        return { ok: false, reason: 'RENDER_FAILED' };
      }
    }

    // 跨句韵律连贯量表渲染（#shadow-prosody-continuity-meter）：文案 '🌀 跨句 <分> <档> ·
    // 停顿 <契合%>%（n句）'，is-continuity-seamless/coherent/segmented/disjointed 四档状态类；
    // 评测不可用（有效句 <2）→ hidden 兜底
    function renderShadowProsodyContinuityMeterV29(prosodyEval) {
      try {
        const meter = els.shadowProsodyContinuityMeter;
        if (!meter) return { ok: false, reason: 'NO_ELEMENT' };
        const contCls = ['is-continuity-seamless', 'is-continuity-coherent',
          'is-continuity-segmented', 'is-continuity-disjointed'];
        if (!prosodyEval || prosodyEval.ok !== true || !Number.isFinite(Number(prosodyEval.continuityScore))) {
          try {
            meter.hidden = true;
            meter.textContent = '';
            contCls.forEach((g) => { if (meter.classList) meter.classList.remove(g); });
          } catch (_) {}
          return { ok: false, reason: 'NO_PROSODY_EVAL' };
        }
        const score = Math.max(0, Math.min(100, Math.round(Number(prosodyEval.continuityScore))));
        const grade = String(prosodyEval.continuityGrade || 'disjointed');
        const zh = { 'seamless': '连贯', 'coherent': '顺畅', 'segmented': '断续',
          'disjointed': '破碎' }[grade] || '—';
        const gradeCls = 'is-continuity-' + ({ 'seamless': 'seamless', 'coherent': 'coherent',
          'segmented': 'segmented', 'disjointed': 'disjointed' }[grade] || 'disjointed');
        try {
          contCls.forEach((g) => { if (meter.classList) meter.classList.remove(g); });
          if (meter.classList) meter.classList.add(gradeCls);
          meter.textContent = '🌀 跨句 ' + score + ' ' + zh + ' · 停顿 ' +
            Math.max(0, Math.min(100, Math.round(Number(prosodyEval.interSentencePauseFit) || 0))) + '%（' +
            Math.max(0, Math.round(Number(prosodyEval.sentenceCount) || 0)) + '句）';
          meter.hidden = false;
        } catch (_) {}
        return { ok: true, continuityScore: score, continuityGrade: grade };
      } catch (_) {
        return { ok: false, reason: 'RENDER_FAILED' };
      }
    }

    // 帧池自适应压力角标渲染（#shadow-pool-adaptive-badge）：文案 '🧠 帧池 <槽位>槽 · <模式>（GC
    // <风险>）'，is-mode-steady/expand/compact 与 is-gc-low/medium/high 状态类；压力结果缺失 →
    // hidden 兜底
    function renderShadowPoolAdaptiveBadgeV29(poolPressure) {
      try {
        const badge = els.shadowPoolAdaptiveBadge;
        if (!badge) return { ok: false, reason: 'NO_ELEMENT' };
        const modeCls = ['is-mode-steady', 'is-mode-expand', 'is-mode-compact'];
        const gcCls = ['is-gc-low', 'is-gc-medium', 'is-gc-high'];
        if (!poolPressure || poolPressure.ok !== true ||
            !Number.isInteger(poolPressure.recommendedPoolCapacity)) {
          try {
            badge.hidden = true;
            badge.textContent = '';
            modeCls.forEach((g) => { if (badge.classList) badge.classList.remove(g); });
            gcCls.forEach((g) => { if (badge.classList) badge.classList.remove(g); });
          } catch (_) {}
          return { ok: false, reason: 'NO_POOL_PRESSURE' };
        }
        const modeZh = { 'steady': '稳定', 'expand': '扩容', 'compact': '收缩' }[poolPressure.adaptiveMode] || '—';
        const gcZh = { 'low': '低', 'medium': '中', 'high': '高' }[poolPressure.gcPauseRiskLevel] || '—';
        try {
          modeCls.forEach((g) => { if (badge.classList) badge.classList.remove(g); });
          gcCls.forEach((g) => { if (badge.classList) badge.classList.remove(g); });
          if (badge.classList) {
            badge.classList.add('is-mode-' + ({ 'steady': 'steady', 'expand': 'expand',
              'compact': 'compact' }[poolPressure.adaptiveMode] || 'steady'));
            badge.classList.add('is-gc-' + ({ 'low': 'low', 'medium': 'medium',
              'high': 'high' }[poolPressure.gcPauseRiskLevel] || 'low'));
          }
          badge.textContent = '🧠 帧池 ' + poolPressure.recommendedPoolCapacity + '槽 · ' + modeZh +
            '（GC ' + gcZh + '）';
          badge.hidden = false;
        } catch (_) {}
        return { ok: true, recommendedPoolCapacity: poolPressure.recommendedPoolCapacity,
          adaptiveMode: poolPressure.adaptiveMode, gcPauseRiskLevel: poolPressure.gcPauseRiskLevel };
      } catch (_) {
        return { ok: false, reason: 'RENDER_FAILED' };
      }
    }

    // 跨句韵律指标入窗：校验 { pauseRatio, pitchResetDeltaSt, mps }（正有限数 + 有限数）后
    // 追加至 state.sentenceMetricsWindow（滑动窗口封顶 VOICE_PROSODY_WINDOW_MAX(10) 条）
    function pushShadowSentenceMetricsV29(entry) {
      try {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
          return { ok: false, reason: 'NO_ENTRY' };
        }
        const pr = Number(entry.pauseRatio);
        const px = Number(entry.pitchResetDeltaSt);
        const mps = Number(entry.mps);
        if (!Number.isFinite(pr) || pr <= 0 || !Number.isFinite(px) ||
            !Number.isFinite(mps) || mps <= 0) {
          return { ok: false, reason: 'INVALID_METRICS' };
        }
        const list = Array.isArray(state.sentenceMetricsWindow) ? state.sentenceMetricsWindow : [];
        list.push({ pauseRatio: pr, pitchResetDeltaSt: px, mps: mps });
        state.sentenceMetricsWindow = list.slice(-VOICE_PROSODY_WINDOW_MAX);
        return { ok: true, windowSize: state.sentenceMetricsWindow.length };
      } catch (_) {
        return { ok: false, reason: 'PUSH_FAILED' };
      }
    }

    // 跨句韵律连贯评测推进：滑动窗口 → evaluateCrossSentenceProsodyContinuity → 缓存 + 量表渲染
    function updateShadowProsodyContinuityV29() {
      try {
        const evalRes = evaluateCrossSentenceProsodyContinuity(
          Array.isArray(state.sentenceMetricsWindow) ? state.sentenceMetricsWindow : [], {});
        state.shadowProsodyEval = evalRes;
        renderShadowProsodyContinuityMeterV29(evalRes);
        return evalRes;
      } catch (_) {
        return { ok: false, reason: 'PROSODY_FAILED' };
      }
    }

    // 帧池自适应压力推进：当前池运行态（容量/活跃/峰值并发）+ 设备内存提示 →
    // computeShadowFramePoolAdaptivePressure → 角标渲染（推荐槽位写回运行态供后续复用诊断）
    function updateShadowPoolAdaptiveV29() {
      try {
        const pool = (state.shadowFramePool && typeof state.shadowFramePool === 'object')
          ? state.shadowFramePool : {};
        const cap = Number.isFinite(Number(pool.capacity)) && Number(pool.capacity) > 0
          ? Math.floor(Number(pool.capacity)) : SHADOW_FRAME_POOL_MAX_BUFFERS;
        const free = Number.isFinite(Number(pool.freeBufferCount))
          ? Math.max(0, Math.floor(Number(pool.freeBufferCount))) : cap;
        const len = (state.shadowUserSamples && state.shadowUserSamples.length) ? state.shadowUserSamples.length : 0;
        const peak = Math.min(SHADOW_POOL_ADAPTIVE_MAX_SLOTS, Math.max(0, Math.ceil(len / SHADOW_AUDIO_FRAME_SIZE)));
        let memGb = null;
        try {
          if (typeof navigator !== 'undefined' && navigator &&
              Number.isFinite(Number(navigator.deviceMemory)) && Number(navigator.deviceMemory) > 0) {
            memGb = Number(navigator.deviceMemory);
          }
        } catch (_) {}
        const pressure = computeShadowFramePoolAdaptivePressure(
          { activeBuffers: Math.max(0, cap - free), poolCapacity: cap, peakConcurrent: peak },
          memGb != null ? { deviceMemoryGb: memGb } : {});
        renderShadowPoolAdaptiveBadgeV29(pressure);
        return pressure;
      } catch (_) {
        return { ok: false, reason: 'POOL_ADAPTIVE_FAILED' };
      }
    }

    // 听感反馈样本写入：校验形态后追加至 jpMediaVoiceCalibrationProfile（环形封顶
    // VOICE_CAL_PROFILE_MAX_SAMPLES(20) 条）→ evaluateHumanVoiceFeedbackCalibration 重算校准
    // 档案 → 持久化 + 胶囊渲染（读改写与尝试历史同款 storageGetV26/storageSetV26 链）
    function recordVoiceFeedbackSampleV29(sample) {
      return Promise.resolve().then(function () { return storageGetV26(VOICE_CALIBRATION_STORAGE_KEY); })
        .then(function (raw) {
          try {
            if (!sample || typeof sample !== 'object' || Array.isArray(sample)) {
              return { ok: false, reason: 'NO_SAMPLE' };
            }
            const now = Date.now();
            const store = normalizeVoiceCalibrationProfileV29(raw);
            store.samples.push({
              ts: now,
              expectedGrade: String(sample.expectedGrade == null ? '' : sample.expectedGrade),
              userPerceivedGrade: String(sample.userPerceivedGrade == null ? '' : sample.userPerceivedGrade),
              measuredPitchDeltaSt: Number.isFinite(Number(sample.measuredPitchDeltaSt)) ? Number(sample.measuredPitchDeltaSt) : null,
              measuredMps: Number.isFinite(Number(sample.measuredMps)) ? Number(sample.measuredMps) : null,
              snrDb: Number.isFinite(Number(sample.snrDb)) ? Number(sample.snrDb) : null,
            });
            store.samples = store.samples.slice(-VOICE_CAL_PROFILE_MAX_SAMPLES);
            const evalRes = evaluateHumanVoiceFeedbackCalibration(store.samples, store.calibratedProfile || {}, {});
            if (evalRes && evalRes.ok === true && evalRes.calibratedProfile) {
              store.calibratedProfile = evalRes.calibratedProfile;
            }
            store.updatedAt = now;
            state.voiceCalibrationProfile = store;
            return Promise.resolve(storageSetV26(VOICE_CALIBRATION_STORAGE_KEY, store)).then(function () {
              renderShadowVoiceCalibrationPillV29(evalRes);
              return { ok: true, sampleCount: store.samples.length,
                confidenceGrade: evalRes ? evalRes.confidenceGrade : 'uncalibrated' };
            });
          } catch (_) {
            return { ok: false, reason: 'RECORD_FAILED' };
          }
        });
    }

    // 启动回灌：jpMediaVoiceCalibrationProfile → 归一化缓存 + 存档样本重评 + 胶囊首绘
    // （无有效校准档案时胶囊保持 hidden，不占位）
    function hydrateVoiceCalibrationProfileV29() {
      return Promise.resolve().then(function () { return storageGetV26(VOICE_CALIBRATION_STORAGE_KEY); })
        .then(function (raw) {
          try {
            const store = normalizeVoiceCalibrationProfileV29(raw);
            state.voiceCalibrationProfile = store;
            const evalRes = (store.samples.length >= 1)
              ? evaluateHumanVoiceFeedbackCalibration(store.samples, {}, {})
              : null;
            renderShadowVoiceCalibrationPillV29(evalRes);
            return store;
          } catch (_) {
            return null;
          }
        });
    }

    // 当前播放现场 → 媒体增量同步载荷（媒体指纹 + 播放断点 + A-B 收藏段 + 最新跟读评分 +
    // 底噪校准配置；updatedAt 取当下——载荷出站前的最后一次变更时刻）
    function buildCurrentMediaSyncPayload() {
      try {
        const dur = els.player ? Number(els.player.duration) : 0;
        const cur = els.player ? Number(els.player.currentTime) : 0;
        const mediaId = state.mediaFileName || state.audioBufferName || '';
        const records = [];
        try {
          const sc = state.shadowScore;
          if (sc && state.shadowUserSamples) {
            const recOut = {
              scoredAt: Date.now(),
              overallScore: sc.overallScore,
              grade: sc.grade,
              pitchScore: sc.pitchScore,
              rhythmScore: sc.rhythmScore,
              syllableHitRate: sc.syllableHitRate,
              source: state.shadowSource || '',
              mediaId: mediaId,
            };
            // v1.7.7：莫拉指标可选挂载（音调核命中率 + MPS 语速；仅在有值时追加）
            const ke = state.shadowMoraKernelEval;
            const rh = state.shadowRhythm;
            if (ke && ke.ok === true && Number.isFinite(Number(ke.patternAccuracy))) {
              recOut.accentKernelMatchRate = Number(ke.patternAccuracy);
            }
            if (rh && rh.ok === true && Number.isFinite(Number(rh.moraPerSecond))) {
              recOut.moraPerSecond = Number(rh.moraPerSecond);
            }
            // v1.7.8（Round 28 分工B）：连读评分与尝试次数可选挂载（仅在有值时追加；
            // buildMediaSyncPayload → normalizeShadowRecordForSync 统一二次校验）
            const se28 = state.shadowSandhiEval;
            if (se28 && se28.ok === true && Number.isFinite(Number(se28.sandhiScore))) {
              recOut.sandhiScore = Math.max(0, Math.min(100, Math.round(Number(se28.sandhiScore))));
            }
            const cueKeyNow28 = getCurrentShadowJpTextV27();
            const histList28 = (state.shadowAttemptHistory && state.shadowAttemptHistory.itemsByCueKey &&
                Array.isArray(state.shadowAttemptHistory.itemsByCueKey[cueKeyNow28]))
              ? state.shadowAttemptHistory.itemsByCueKey[cueKeyNow28] : null;
            if (histList28 && histList28.length >= 1) {
              recOut.attemptCount = histList28.length;
            }
            // v1.7.9（Round 29 分工B）：跨句韵律连贯得分与听感校准应用标记可选挂载
            // （仅在有值时追加；buildMediaSyncPayload → normalizeShadowRecordForSync 统一二次校验）
            const pe29 = state.shadowProsodyEval;
            if (pe29 && pe29.ok === true && Number.isFinite(Number(pe29.continuityScore))) {
              recOut.prosodyContinuityScore = Math.max(0, Math.min(100, Math.round(Number(pe29.continuityScore))));
            }
            const cp29 = state.voiceCalibrationProfile && state.voiceCalibrationProfile.calibratedProfile;
            if (cp29 && (cp29.confidenceGrade === 'high' || cp29.confidenceGrade === 'moderate')) {
              recOut.voiceCalibrationApplied = true;
            }
            records.push(recOut);
          }
        } catch (_) {}
        // v1.7.7：底噪校准配置附带活跃环境档案 ID（仅档案缓存存在时）
        let calib = state.shadowNoiseFloorCalibration;
        try {
          if (state.shadowNoiseProfileStore && calib && typeof calib === 'object') {
            calib = Object.assign({}, calib, {
              activeProfileId: state.shadowNoiseProfileStore.activeProfileId,
            });
          }
        } catch (_) {}
        return buildMediaSyncPayload({
          mediaId: mediaId,
          currentTime: cur,
          duration: dur,
          abSegments: state.abSavedSegments || [],
          shadowRecords: records,
          calibration: calib,
          updatedAt: Date.now(),
        });
      } catch (_) {
        return buildMediaSyncPayload(null);
      }
    }

    // 出站队列：当前载荷（local 位）与既有出站态（jpMediaSyncOutbox，remote 位）按
    // mergeMediaSyncProgress 合并后回写持久化（fire-and-forget；Node 沙箱无存储时
    // 合并基准为 null → 返回本地载荷，progressSource 'local'）
    async function queueMediaSyncPayload() {
      const current = buildCurrentMediaSyncPayload();
      let stored = null;
      try { stored = await storageGetV26(JP_MEDIA_SYNC_OUTBOX_KEY); } catch (_) { stored = null; }
      const merged = mergeMediaSyncProgress(current, stored);
      state.mediaSyncOutbox = merged;
      try { storageSetV26(JP_MEDIA_SYNC_OUTBOX_KEY, merged); } catch (_) {}
      return merged;
    }
    function fireQueueMediaSyncV26() {
      try {
        const p = queueMediaSyncPayload();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (_) {}
    }

    // 三舱同步状态胶囊渲染：先清四态类再落单一状态类（'' 中性态 → hidden 隐藏，
    // 避免对未配置同步用户误导）；返回归一化状态类名
    function renderHubSyncBadge(status) {
      const st = normalizeHubSyncStatus(status);
      try { state.hubSyncStatus = st; } catch (_) {}
      try {
        const b = els.hubSyncBadge;
        if (b && b.classList) {
          for (let i = 0; i < HUB_SYNC_BADGE_STATES.length; i++) {
            try { b.classList.remove(HUB_SYNC_BADGE_STATES[i]); } catch (_) {}
          }
          if (st) {
            b.classList.add(st);
            try { b.hidden = false; } catch (_) {}
            try { b.textContent = hubSyncBadgeText(st); } catch (_) {}
            try { b.title = hubSyncBadgeTitle(st); } catch (_) {}
          } else {
            try { b.hidden = true; } catch (_) {}
            try { b.textContent = ''; } catch (_) {}
            try { b.title = ''; } catch (_) {}
          }
        }
      } catch (_) {}
      return st;
    }

    // GET_SYNC_STATUS 防御式刷新（响应形态不依赖 Track A 细节实现：status/state 字段
    // 或裸字符串均可；无响应/未知状态 → 中性隐藏态）
    async function refreshHubSyncBadge() {
      let res = null;
      try { res = await Promise.resolve(sendMsg({ type: 'GET_SYNC_STATUS' })); } catch (_) { res = null; }
      let raw = '';
      try {
        if (res && typeof res === 'object') {
          raw = (res.status != null) ? res.status : ((res.state != null) ? res.state : '');
        } else if (typeof res === 'string') {
          raw = res;
        }
      } catch (_) { raw = ''; }
      return renderHubSyncBadge(raw);
    }

    // —— v1.7.2 A-B 选区 WAV 合成导出（synthesizeAbSegmentWavBuffer；v1.7.3 接入波形吸附）——

    // 「🎵 合成选区 WAV」：当前 A-B 选区（解码音频时取 16kHz 真实采样切片，未解码时
    // 正弦引导波形保底）→ 44 字节 RIFF/WAVE 二进制 → Blob 下载，
    // #ab-export-status 回显文件名（jp-ab-<起ms>-<止ms>.wav）与字节数；
    // v1.7.3：解码 PCM 在场时先经 snapAbSegmentToVoiceBounds 波形智能吸附首尾发声边界
    //（保留 paddingMs 安全余量），无真实 PCM 时优雅降级为不偏移
    function exportCurrentAbWav() {
      try {
        const range = currentAbRangeSec();
        if (!range) {
          setAbExportStatus('⚠️ 尚无有效 A-B 选区（🅰🅱 打点或播放到字幕句内后再合成 WAV）');
          return { ok: false, reason: 'NO_AB_RANGE' };
        }
        let pcmSamples = null;
        let sampleRate = AB_WAV_DEFAULT_SAMPLE_RATE;
        let dsSamples = null;
        try {
          if (state.audioBuffer && typeof state.audioBuffer.getChannelData === 'function') {
            const ds = downsampleChannelTo16k(state.audioBuffer.getChannelData(0), state.audioBuffer.sampleRate);
            if (ds && ds.samples && ds.samples.length) {
              dsSamples = ds;
              sampleRate = ds.sampleRate || AB_WAV_DEFAULT_SAMPLE_RATE;
            }
          }
        } catch (_) { dsSamples = null; pcmSamples = null; }
        let effectiveRange = range;
        let snapAdjustedMs = 0;
        if (dsSamples) {
          // v1.7.3：波形端点智能吸附（Snap-to-Voice）——按短时能量探测首尾发声边界；
          // 吸附结果过短（< 300ms）或全静音时纯函数内部已回退原区间
          const snap = snapAbSegmentToVoiceBounds(
            dsSamples.samples, sampleRate,
            Math.round(range.startSec * 1000), Math.round(range.endSec * 1000), {});
          if (snap && snap.voiceDetected) {
            // v1.7.4：缓存最近吸附结果并联动波形面板重绘（面板可见时才重绘）
            state.lastAbSnapResult = snap;
            try { if (state.abWaveformVisible) renderAbWaveformView(); } catch (_) {}
            const sSec = snap.snappedStartMs / 1000;
            const eSec = snap.snappedEndMs / 1000;
            if (Number.isFinite(sSec) && Number.isFinite(eSec) && (eSec - sSec) >= WAVE_AB_MIN_SPAN) {
              effectiveRange = { startSec: sSec, endSec: eSec };
              snapAdjustedMs = Math.round(Math.abs(snap.adjustedStartDeltaMs) + Math.abs(snap.adjustedEndDeltaMs));
            }
          }
          const sr = sampleRate;
          const a = Math.max(0, Math.floor(effectiveRange.startSec * sr));
          const b = Math.min(dsSamples.samples.length, Math.ceil(effectiveRange.endSec * sr));
          if (b > a) pcmSamples = dsSamples.samples.slice(a, b);
        }
        const synth = synthesizeAbSegmentWavBuffer({
          startTime: effectiveRange.startSec,
          endTime: effectiveRange.endSec,
          sampleRate: sampleRate,
          pcmSamples: pcmSamples,
        });
        if (!synth.ok) {
          setAbExportStatus('⚠️ A-B 选区 WAV 合成失败（选区时长需 ≥ 0.3 秒）');
          return Object.assign({}, synth, { ok: false, reason: 'SYNTH_FAILED' });
        }
        const BlobC = win && win.Blob ? win.Blob : (typeof Blob !== 'undefined' ? Blob : null);
        const URLc = win && win.URL ? win.URL : (typeof URL !== 'undefined' ? URL : null);
        if (!BlobC || !URLc || typeof URLc.createObjectURL !== 'function') {
          setAbExportStatus('⚠️ 当前环境不支持 Blob 下载');
          return Object.assign({}, synth, { downloaded: false, reason: 'NO_BLOB_SUPPORT' });
        }
        const blob = new BlobC([synth.wavBytes], { type: 'audio/wav' });
        const url = URLc.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url;
        a.download = synth.fileName;
        try { if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(a); } catch (_) {}
        try { if (typeof a.click === 'function') a.click(); } catch (_) {}
        try { if (doc.body && typeof doc.body.removeChild === 'function') doc.body.removeChild(a); } catch (_) {}
        setTimeout(function () { try { URLc.revokeObjectURL(url); } catch (_) {} }, 800);
        setAbExportStatus('🎵 已合成 ' + synth.fileName + '（' + synth.byteLength + ' 字节）' +
          (snapAdjustedMs > 0 ? ' · 🎚️ 波形吸附 ' + snapAdjustedMs + 'ms' : ''));
        return Object.assign({}, synth, { downloaded: true, range: effectiveRange, snapAdjustedMs: snapAdjustedMs });
      } catch (_) {
        return { ok: false, reason: 'EXPORT_FAILED' };
      }
    }

    // —— v1.7.3 A-B 收集册全量多媒体 ZIP 打包（buildAbCollectionZipArchive）——

    // 「📦 打包媒体库 ZIP」：收集册全部选区逐条合成 WAV（当前解码音频可覆盖该区间时取
    // 真实采样切片，否则 440Hz 引导波形保底）+ 5 列 Anki TSV（[sound:...] 引用联动）
    // 打包为单个 jp-ab-collection.zip → Blob 下载，#ab-export-status 回显条数与字节数
    function exportAbCollectionZip() {
      try {
        const segs = Array.isArray(state.abSavedSegments) ? state.abSavedSegments : [];
        if (!segs.length) {
          setAbExportStatus('⚠️ 收集册为空（先用「📥 保存当前 A-B 选区」收集）');
          return { ok: false, reason: 'EMPTY_COLLECTION' };
        }
        let dsSamples = null;
        try {
          if (state.audioBuffer && typeof state.audioBuffer.getChannelData === 'function') {
            const ds = downsampleChannelTo16k(state.audioBuffer.getChannelData(0), state.audioBuffer.sampleRate);
            if (ds && ds.samples && ds.samples.length) dsSamples = ds;
          }
        } catch (_) { dsSamples = null; }
        const archive = buildAbCollectionZipArchive(segs.map(function (s) {
          const startMs = Math.round(Number(s.startSec) * 1000);
          const endMs = Math.round(Number(s.endSec) * 1000);
          const item = {
            startMs: startMs,
            endMs: endMs,
            text: String(s.jpText == null ? '' : s.jpText),
            translation: String(s.zhText == null ? '' : s.zhText),
            mediaTitle: String(s.mediaTitle == null ? '' : s.mediaTitle),
          };
          if (dsSamples) {
            const sr = dsSamples.sampleRate || AB_WAV_DEFAULT_SAMPLE_RATE;
            const a = Math.max(0, Math.floor((startMs / 1000) * sr));
            const b = Math.min(dsSamples.samples.length, Math.ceil((endMs / 1000) * sr));
            if (b > a) item.pcmSamples = dsSamples.samples.slice(a, b);
          }
          return item;
        }), { includeTsv: true });
        if (!archive.ok || !archive.entryCount) {
          setAbExportStatus('⚠️ ZIP 打包失败（收集册选区均无效，选区时长需 ≥ 0.3 秒）');
          return Object.assign({}, archive, { ok: false, reason: 'ARCHIVE_FAILED' });
        }
        const BlobC = win && win.Blob ? win.Blob : (typeof Blob !== 'undefined' ? Blob : null);
        const URLc = win && win.URL ? win.URL : (typeof URL !== 'undefined' ? URL : null);
        if (!BlobC || !URLc || typeof URLc.createObjectURL !== 'function') {
          setAbExportStatus('⚠️ 当前环境不支持 Blob 下载');
          return Object.assign({}, archive, { downloaded: false, reason: 'NO_BLOB_SUPPORT' });
        }
        const blob = new BlobC([archive.zipBytes], { type: 'application/zip' });
        const url = URLc.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url;
        a.download = archive.fileName;
        try { if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(a); } catch (_) {}
        try { if (typeof a.click === 'function') a.click(); } catch (_) {}
        try { if (doc.body && typeof doc.body.removeChild === 'function') doc.body.removeChild(a); } catch (_) {}
        setTimeout(function () { try { URLc.revokeObjectURL(url); } catch (_) {} }, 800);
        setAbExportStatus('📦 已打包 ' + segs.length + ' 条选区 / ' + archive.entryCount + ' 个文件 → ' +
          archive.fileName + '（' + archive.byteLength + ' 字节）');
        return Object.assign({}, archive, { downloaded: true, segments: segs.length });
      } catch (_) {
        return { ok: false, reason: 'ZIP_EXPORT_FAILED' };
      }
    }

    // —— v1.7.2 快捷键配置方案导入/导出（jp-media-shortcuts-v1 JSON 配置包）——

    // 「⬆️ 导出配置」：exportMediaShortcutsProfile 组包 → JSON Blob 下载
    function exportShortcutsProfile() {
      try {
        const profile = exportMediaShortcutsProfile(state.customShortcuts);
        const BlobC = win && win.Blob ? win.Blob : (typeof Blob !== 'undefined' ? Blob : null);
        const URLc = win && win.URL ? win.URL : (typeof URL !== 'undefined' ? URL : null);
        if (!BlobC || !URLc || typeof URLc.createObjectURL !== 'function') {
          setStatusText('⚠️ 当前环境不支持 Blob 下载');
          return Object.assign({}, profile, { downloaded: false, reason: 'NO_BLOB_SUPPORT' });
        }
        const fileName = 'jp-media-shortcuts-profile.json';
        const blob = new BlobC([profile.json], { type: 'application/json' });
        const url = URLc.createObjectURL(blob);
        const a = doc.createElement('a');
        a.href = url;
        a.download = fileName;
        try { if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(a); } catch (_) {}
        try { if (typeof a.click === 'function') a.click(); } catch (_) {}
        try { if (doc.body && typeof doc.body.removeChild === 'function') doc.body.removeChild(a); } catch (_) {}
        setTimeout(function () { try { URLc.revokeObjectURL(url); } catch (_) {} }, 800);
        setStatusText('⬆️ 快捷键配置已导出 → ' + fileName +
          '（自定义 ' + mergeCustomMediaShortcuts(state.customShortcuts).customizedActions.length + ' 项）');
        return Object.assign({}, profile, { downloaded: true, fileName: fileName });
      } catch (_) {
        return { ok: false, reason: 'EXPORT_FAILED' };
      }
    }

    // 配置包文本导入内核：importMediaShortcutsProfile 校验归一 → 生效键位切换 + 持久化
    // （非法包回退默认并保持当前键位不变）
    function importShortcutsProfileFromText(text) {
      try {
        const res = importMediaShortcutsProfile(text);
        if (!res.ok) {
          setStatusText('⚠️ 配置包导入失败：' + (res.error || '格式非法') + '（已保持当前键位）');
          return res;
        }
        const applied = applyCustomShortcuts(res.bindings, { persist: true });
        setStatusText('⬇️ 配置包已导入（自定义 ' + applied.customizedActions.length + ' 项' +
          (applied.conflicts.length ? '，冲突 ' + applied.conflicts.length + ' 项已回退默认键位' : '') + '）');
        return Object.assign({}, res, { applied: applied });
      } catch (_) {
        return { ok: false, bindings: Object.assign({}, DEFAULT_MEDIA_SHORTCUT_BINDINGS), customizedCount: 0, error: 'IMPORT_FAILED' };
      }
    }

    // 「⬇️ 导入配置」：动态创建隐藏 <input type="file"> 选择 JSON 配置包 → FileReader
    // 读取全文 → importShortcutsProfileFromText 校验生效（环境不支持时优雅降级提示）
    function pickShortcutsProfileFile() {
      try {
        if (typeof FileReader === 'undefined' || typeof FileReader.prototype.readAsText !== 'function') {
          setStatusText('⚠️ 当前环境不支持文件导入（可直接粘贴配置包内容到控制台调用）');
          return false;
        }
        const input = doc.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        try { if (input.style && typeof input.style === 'object') input.style.display = 'none'; } catch (_) {}
        input.addEventListener('change', function () {
          try {
            const file = input.files && input.files.length ? input.files[0] : null;
            if (!file) return;
            const reader = new FileReader();
            reader.onload = function () {
              try { importShortcutsProfileFromText(String(reader.result == null ? '' : reader.result)); } catch (_) {}
            };
            reader.onerror = function () { try { setStatusText('⚠️ 配置包文件读取失败'); } catch (_) {} };
            reader.readAsText(file);
          } catch (_) {}
        });
        if (doc.body && typeof doc.body.appendChild === 'function') doc.body.appendChild(input);
        if (typeof input.click === 'function') input.click();
        setTimeout(function () {
          try { if (doc.body && typeof doc.body.removeChild === 'function') doc.body.removeChild(input); } catch (_) {}
        }, 3000);
        return true;
      } catch (_) {
        return false;
      }
    }

    // #media-shortcuts-custom-list 行构建：10 个标准动作 × 动作名 + 当前键帽徽标
    // （自定义生效 → .hub-kbd-badge.is-customized）+ 捕获输入框
    function renderShortcutsCustomList() {
      try {
        if (!els.mediaShortcutsCustomList) return 0;
        clearElementChildren(els.mediaShortcutsCustomList);
        const mergedBindings = getCustomShortcutBindings();
        const defaults = DEFAULT_MEDIA_SHORTCUT_BINDINGS;
        const actions = Object.keys(defaults);
        for (let i = 0; i < actions.length; i++) {
          const action = actions[i];
          const bound = String(mergedBindings[action] != null ? mergedBindings[action] : defaults[action]);
          const row = doc.createElement('div');
          row.className = 'media-shortcut-custom-row';
          if (row.dataset && typeof row.dataset === 'object') row.dataset.action = action;
          const label = doc.createElement('span');
          label.className = 'media-shortcut-action-label';
          label.textContent = MEDIA_SHORTCUT_ACTION_LABELS[action] || action;
          const badge = doc.createElement('span');
          badge.className = 'hub-kbd-badge' +
            (bound !== defaults[action] ? ' is-customized' : '');
          badge.textContent = bound === ' ' ? 'Space' : bound;
          const input = doc.createElement('input');
          input.className = 'media-shortcut-key-input';
          input.readOnly = true;
          input.value = bound === ' ' ? 'Space' : bound;
          if (input.dataset && typeof input.dataset === 'object') input.dataset.action = action;
          try { if (typeof input.setAttribute === 'function') input.setAttribute('placeholder', '点击后按新按键'); } catch (_) {}
          input.addEventListener('keydown', function (ev) {
            try { return captureShortcutKeydown(action, ev); } catch (_) { return null; }
          });
          row.appendChild(label);
          row.appendChild(badge);
          row.appendChild(input);
          els.mediaShortcutsCustomList.appendChild(row);
        }
        return actions.length;
      } catch (_) {
        return 0;
      }
    }

    // 重映射捕获：输入框内按下新按键 → 规范化（Space/单字符小写/标准 Key 名）→
    // mergeCustomMediaShortcuts 校验合并 → 持久化 jpMediaCustomShortcuts；Esc 取消捕获
    function captureShortcutKeydown(action, ev) {
      try {
        if (!ev || typeof ev !== 'object') return null;
        if (ev.key === 'Escape') return null;
        if (ev.ctrlKey || ev.metaKey || ev.altKey) return null;
        let k = String(ev.key == null ? '' : ev.key);
        if (k === 'Spacebar' || (ev.code === 'Space' && !k)) k = ' ';
        if (!k) return null;
        if (k.length === 1 && k !== ' ') k = k.toLowerCase();
        const nextCustom = Object.assign({}, state.customShortcuts);
        nextCustom[action] = k;
        const merged = applyCustomShortcuts(nextCustom, { persist: true });
        setStatusText('⌨️ 「' + (MEDIA_SHORTCUT_ACTION_LABELS[action] || action) +
          '」已映射到 ' + (k === ' ' ? 'Space' : k) +
          (merged.conflicts.indexOf(action) >= 0 ? '（键位冲突，已回退默认）' : ''));
        return merged;
      } catch (_) {
        return null;
      }
    }

    // 分发快照：playerState 形状（冻结契约 §2.4 入参口径）
    function buildMediaPlayerShortcutState() {
      return {
        paused: !!(els.player && els.player.paused),
        currentTime: Number(els.player && els.player.currentTime) || 0,
        duration: Number(els.player && els.player.duration) || 0,
        playbackRate: Number(els.player && els.player.playbackRate) || 1,
        dualSubSwapped: !!(state.subtitleStyle && state.subtitleStyle.swapBilingualOrder),
        shortcutsModalOpen: !!state.shortcutsModalOpen,
      };
    }

    // 键盘 A/B 打点：标记当前秒 → 波形手柄重绘（跨度 ≥0.3s 时激活区间循环）
    function markAbPointKeyboard(which) {
      try {
        const t = Number(els.player && els.player.currentTime) || 0;
        const dur = Number(els.player && els.player.duration) || 0;
        const sec = dur > 0 ? Math.max(0, Math.min(dur, t)) : Math.max(0, t);
        if (which === 'a') {
          state.abPoints.pointA = sec;
          if (state.abPoints.active && state.abPoints.pointB <= sec) state.abPoints.active = false;
          drawWaveform(state.audioBuffer);
          setStatusText('🅰 A 点已标记 ' + fmtTime(sec) + '（再按 B 标记终点）');
          return sec;
        }
        state.abPoints.pointB = sec;
        const a = Number(state.abPoints.pointA) || 0;
        if (sec - a >= WAVE_AB_MIN_SPAN) {
          state.abPoints.active = true;
          state.abLoop = true;
          try { if (els.abBtn) els.abBtn.classList.add('jp-ab-on'); } catch (_) {}
          drawWaveform(state.audioBuffer);
          setStatusText('🅱 B 点已标记 ' + fmtTime(sec) + '（A-B 区间循环生效）');
        } else {
          drawWaveform(state.audioBuffer);
          setStatusText('⚠️ B 点需在 A 点之后至少 ' + WAVE_AB_MIN_SPAN + 's（键盘打点）');
        }
        return sec;
      } catch (_) {
        return null;
      }
    }

    // 键盘 R：重播当前句（句首锚点跳转 + paused 自动续播）
    function replayCurrentCueKeyboard() {
      try {
        const t = Number(els.player && els.player.currentTime) || 0;
        const idx = lastCueBefore(state.cues, t);
        if (idx >= 0) seekToCue(idx);
        else { try { els.player.currentTime = 0; } catch (_) {} }
        try {
          if (els.player.paused) {
            const pr = els.player.play && els.player.play();
            if (pr && typeof pr.catch === 'function') pr.catch(function () {});
          }
        } catch (_) {}
        setStatusText('🔁 已重播当前句（R）');
        return true;
      } catch (_) {
        return false;
      }
    }

    // 键盘 S：双字幕上下互换（jpMediaSubtitleStyle.swapBilingualOrder 翻转 + 持久化）
    function swapDualSubtitlesKeyboard() {
      try {
        const next = !(state.subtitleStyle && state.subtitleStyle.swapBilingualOrder);
        applySubtitleStyle(Object.assign({}, state.subtitleStyle, { swapBilingualOrder: next }));
        persistSubtitleStyle();
        setStatusText(next ? '🔄 双字幕已互换（中上日下）' : '🔄 双字幕已复原（日上中下）');
        return next;
      } catch (_) {
        return false;
      }
    }

    // 键盘 [ / ]：倍速步进 ±0.1x（0.5~2.0 夹逼；徽标/胶囊同步 + 持久化）
    function stepPlaybackRate(delta) {
      try {
        const d = Number(delta);
        const curRaw = Number(els.player && els.player.playbackRate) || 1;
        if (!isFinite(d) || d === 0) return curRaw;
        const cur = Math.max(MEDIA_RATE_MIN, Math.min(MEDIA_RATE_MAX, curRaw));
        const next = Math.max(MEDIA_RATE_MIN, Math.min(MEDIA_RATE_MAX, Math.round((cur + d) * 10) / 10));
        try { els.player.playbackRate = next; } catch (_) {}
        state.speed = next;
        state.subtitleStyle = Object.assign({}, state.subtitleStyle, { playbackRate: next });
        try {
          if (els.playbackRateBadge) els.playbackRateBadge.textContent = formatRateValue(next) + 'x';
          if (els.playbackRateSelect) els.playbackRateSelect.value = formatRateValue(next);
        } catch (_) {}
        persistSubtitleStyle();
        setStatusText('⏩ 倍速 ' + formatRateValue(next) + 'x（[ / ] 微调）');
        return next;
      } catch (_) {
        return Number(els.player && els.player.playbackRate) || 1;
      }
    }

    // 键盘 ← / →：快退/快进 5s（0 ~ duration 夹逼 + timeupdate 立即重渲）
    function seekRelativeKeyboard(deltaSec) {
      try {
        const d = Number(deltaSec);
        if (!isFinite(d) || d === 0) return Number(els.player && els.player.currentTime) || 0;
        const dur = Number(els.player && els.player.duration) || 0;
        let t = (Number(els.player && els.player.currentTime) || 0) + d;
        if (t < 0) t = 0;
        if (dur > 0 && t > dur) t = dur;
        try { els.player.currentTime = t; } catch (_) {}
        handleTimeUpdate(t);
        setStatusText((d < 0 ? '⏪ 快退 ' : '⏩ 快进 ') + Math.abs(d) + 's → ' + fmtTime(t));
        return t;
      } catch (_) {
        return 0;
      }
    }

    // dispatchMediaPlayerShortcut 结果执行器（Space/AB/R/S/[]/←→/Alt+? → 控制器动作）
    function executeMediaPlayerShortcutAction(d) {
      try {
        const res = (d && typeof d === 'object') ? d : { action: 'none' };
        const pay = (res.payload && typeof res.payload === 'object') ? res.payload : {};
        switch (res.action) {
          case 'toggle_play':
            try {
              if (els.player.paused) {
                const pr = els.player.play && els.player.play();
                if (pr && typeof pr.catch === 'function') pr.catch(function () {});
                setStatusText('▶️ 播放（Space）');
              } else {
                els.player.pause();
                setStatusText('⏸ 已暂停（Space）');
              }
            } catch (_) {}
            return 'toggle_play';
          case 'mark_point_a': return markAbPointKeyboard('a');
          case 'mark_point_b': return markAbPointKeyboard('b');
          case 'replay_current_cue': return replayCurrentCueKeyboard();
          case 'swap_dual_subtitles': return swapDualSubtitlesKeyboard();
          case 'step_rate_down': return stepPlaybackRate(pay.delta != null ? pay.delta : -MEDIA_RATE_STEP);
          case 'step_rate_up': return stepPlaybackRate(pay.delta != null ? pay.delta : MEDIA_RATE_STEP);
          case 'seek_relative': return seekRelativeKeyboard(pay.deltaSec || 0);
          case 'toggle_shortcuts_modal': return toggleShortcutsModal();
          default: return null;
        }
      } catch (_) {
        return null;
      }
    }

    // 测试/程序化入口：dispatchMediaPlayerShortcut 分发（v1.7.1 携带自定义键位）+ 执行器直通
    function handleMediaPlayerShortcut(keyEventLike) {
      let d = null;
      try {
        d = dispatchMediaPlayerShortcut(keyEventLike, buildMediaPlayerShortcutState(), getCustomShortcutBindings());
      } catch (_) { d = null; }
      if (d && d.handled) executeMediaPlayerShortcutAction(d);
      return d;
    }

    // —— 事件接线（全部防御式：沙箱/无头环境缺失桩不炸）——
    function wire() {
      try {
        els.player.addEventListener('timeupdate', function () {
          handleTimeUpdate(Number(els.player.currentTime) || 0);
        });
        els.player.addEventListener('seeked', function () {
          handleTimeUpdate(Number(els.player.currentTime) || 0);
        });
      } catch (_) {}
      try {
        els.list.addEventListener('click', function (e) {
          let n = e && e.target;
          while (n && n !== els.list) {
            if (n.dataset && n.dataset.idx != null) {
              seekToCue(Number(n.dataset.idx));
              return;
            }
            n = n.parentElement;
          }
        });
      } catch (_) {}
      const speedMap = [[els.speedBtns[0], 0.75], [els.speedBtns[1], 1], [els.speedBtns[2], 1.25]];
      for (let i = 0; i < speedMap.length; i++) {
        try {
          (function (btn, rate) {
            if (!btn) return;
            btn.addEventListener('click', function () { setSpeed(rate); });
          })(speedMap[i][0], speedMap[i][1]);
        } catch (_) {}
      }
      try { if (els.abBtn) els.abBtn.addEventListener('click', function () { toggleAbLoop(); }); } catch (_) {}
      try { if (els.capBtn) els.capBtn.addEventListener('click', function () { captureCurrentCueAudio(); }); } catch (_) {}
      try {
        // v1.6.7：媒体/字幕选择器均 multiple，统一走批量导入（智能配对 + 播放列表合并）；
        // 纯字幕导入自动保持 v1.6.6 单字幕装载旧行为。
        if (els.fileInput) {
          els.fileInput.addEventListener('change', function () {
            importPlaylistFiles(els.fileInput.files);
          });
        }
        if (els.mediaLabel && els.fileInput) {
          els.mediaLabel.addEventListener('click', function () { try { els.fileInput.click(); } catch (_) {} });
        }
        if (els.subInput) {
          els.subInput.addEventListener('change', function () {
            importPlaylistFiles(els.subInput.files);
          });
        }
        if (els.subLabel && els.subInput) {
          els.subLabel.addEventListener('click', function () { try { els.subInput.click(); } catch (_) {} });
        }
        if (els.playlistInput) {
          els.playlistInput.addEventListener('change', function () {
            importPlaylistFiles(els.playlistInput.files);
          });
        }
        if (els.importBtn && els.playlistInput) {
          els.importBtn.addEventListener('click', function () { try { els.playlistInput.click(); } catch (_) {} });
        }
      } catch (_) {}
      try {
        if (els.drop) {
          const stop = function (e) { try { e.preventDefault(); } catch (_) {} };
          els.drop.addEventListener('dragover', function (e) {
            stop(e);
            try { els.drop.classList.add('jp-drop-hot'); } catch (_) {}
          });
          els.drop.addEventListener('dragleave', function () {
            try { els.drop.classList.remove('jp-drop-hot'); } catch (_) {}
          });
          els.drop.addEventListener('drop', function (e) {
            stop(e);
            try { els.drop.classList.remove('jp-drop-hot'); } catch (_) {}
            const files = e && e.dataTransfer && e.dataTransfer.files;
            if (!files || !files.length) return;
            // v1.6.7：整批拖入统一走播放列表导入（媒体+字幕智能配对、自然连播）；
            // 纯字幕拖入自动降级为 v1.6.6 单字幕装载（.lrc 经 parseSubtitleText 路由）
            importPlaylistFiles(files);
          });
        }
      } catch (_) {}
      try {
        // v1.6.6：波形 Canvas A-B 手柄拖拽（mousedown 命中 ±8px 手柄 → mousemove 连续微调
        // → mouseup 结束并持久化断点）
        if (els.wave) {
          const hitHandle = function (e) {
            const ab = state.abPoints;
            if (!ab || !ab.active) return null;
            const dur = Number(els.player.duration) ||
              (state.audioBuffer && Number(state.audioBuffer.duration)) || 0;
            if (!isFinite(dur) || dur <= 0) return null;
            const w = Number(els.wave.width) || 600;
            let x = Number(e && e.clientX);
            if (!isFinite(x)) return null;
            try {
              if (typeof els.wave.getBoundingClientRect === 'function') {
                const rect = els.wave.getBoundingClientRect();
                x = x - (Number(rect && rect.left) || 0);
              }
            } catch (_) {}
            const pxPerSec = w / dur;
            if (Math.abs(x - ab.pointA * pxPerSec) <= 8) return 'start';
            if (Math.abs(x - ab.pointB * pxPerSec) <= 8) return 'end';
            return null;
          };
          els.wave.addEventListener('mousedown', function (e) {
            const t = hitHandle(e);
            if (!t) return;
            try { e.preventDefault(); } catch (_) {}
            state.waveDragType = t;
            handleWaveDrag(t, e && e.clientX);
          });
          els.wave.addEventListener('mousemove', function (e) {
            if (!state.waveDragType) return;
            handleWaveDrag(state.waveDragType, e && e.clientX);
          });
          els.wave.addEventListener('mouseup', function () {
            if (!state.waveDragType) return;
            state.waveDragType = null;
            persistCurrentProgress(); // 拖拽结束固化断点
          });
        }
      } catch (_) {}
      try {
        // v1.6.7：播放列表抽屉与切集按钮接线（元素缺失时全部静默跳过）
        if (els.prevBtn) els.prevBtn.addEventListener('click', function () { playPrevTrack(); });
        if (els.nextBtn) els.nextBtn.addEventListener('click', function () { playNextTrack({ autoPlay: true }); });
        if (els.togglePlaylistBtn) {
          els.togglePlaylistBtn.addEventListener('click', function () { togglePlaylistDrawer(); });
        }
        if (els.closePlaylistBtn) {
          els.closePlaylistBtn.addEventListener('click', function () { togglePlaylistDrawer(false); });
        }
        if (els.clearBtn) els.clearBtn.addEventListener('click', function () { clearPlaylist(); });
        if (els.autonextToggle) {
          els.autonextToggle.addEventListener('change', function () {
            state.playlist = toggleAutoNext(state.playlist);
            setStatusText(state.playlist.autoNext ? '▶️ 自动连播已开启' : '⏸ 自动连播已关闭');
          });
        }
        if (els.playlistList) {
          // 事件委托：v1.6.8 排序/重绑按钮优先拦截，其余点击任意播放列表行 → 切集装载播放
          els.playlistList.addEventListener('click', function (e) {
            let n = e && e.target;
            while (n && n !== els.playlistList) {
              if (n.classList && typeof n.classList.contains === 'function') {
                if (n.classList.contains('btn-playlist-move-up') || n.classList.contains('btn-playlist-move-down')) {
                  const row = closestPlaylistRow(n);
                  if (row && row.dataset && row.dataset.idx != null) {
                    const from = Number(row.dataset.idx);
                    reorderPlaylist(from, n.classList.contains('btn-playlist-move-up') ? from - 1 : from + 1);
                  }
                  return;
                }
                if (n.classList.contains('btn-rebind-subtitle')) {
                  const row = closestPlaylistRow(n);
                  if (row && row.dataset && row.dataset.idx != null) {
                    state.rebindTargetIndex = Number(row.dataset.idx);
                    try {
                      if (els.rebindSubtitleInput && typeof els.rebindSubtitleInput.click === 'function') {
                        els.rebindSubtitleInput.click();
                      }
                    } catch (_) {}
                  }
                  return;
                }
              }
              if (n.dataset && n.dataset.idx != null) {
                selectPlaylistTrack(Number(n.dataset.idx));
                return;
              }
              n = n.parentElement;
            }
          });
          // v1.6.8：播放列表拖拽排序（dragstart 记录来源行 → dragover 允许落点 → drop 重排）
          els.playlistList.addEventListener('dragstart', function (e) {
            const row = closestPlaylistRow(e && e.target);
            if (!row || !row.dataset || row.dataset.idx == null) return;
            state.playlistDragIndex = Number(row.dataset.idx);
            try { row.classList.add('playlist-item-dragging'); } catch (_) {}
            try {
              if (e && e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'move';
                if (typeof e.dataTransfer.setData === 'function') e.dataTransfer.setData('text/plain', row.dataset.idx);
              }
            } catch (_) {}
          });
          els.playlistList.addEventListener('dragover', function (e) {
            try { if (e) e.preventDefault(); } catch (_) {}
          });
          els.playlistList.addEventListener('drop', function (e) {
            try { if (e && e.preventDefault) e.preventDefault(); } catch (_) {}
            const row = closestPlaylistRow(e && e.target);
            const from = state.playlistDragIndex;
            state.playlistDragIndex = -1;
            if (!row || !row.dataset || row.dataset.idx == null || !isFinite(from) || from < 0) return;
            const to = Number(row.dataset.idx);
            if (isFinite(to)) reorderPlaylist(from, to);
          });
          els.playlistList.addEventListener('dragend', function () {
            state.playlistDragIndex = -1;
            try {
              const rows = els.playlistList.children || [];
              for (let i = 0; i < rows.length; i++) {
                if (rows[i] && rows[i].classList && typeof rows[i].classList.remove === 'function') {
                  rows[i].classList.remove('playlist-item-dragging');
                }
              }
            } catch (_) {}
          });
        }
      } catch (_) {}
      try {
        // v1.6.8：常驻倍速胶囊 / 字幕样式浮层 / A-B 导出 / 重绑输入（元素缺失时静默跳过）
        if (els.playbackRateSelect) {
          els.playbackRateSelect.addEventListener('change', function () {
            handleRateSelect(els.playbackRateSelect.value);
          });
        }
        if (els.subtitleStyleBtn) {
          els.subtitleStyleBtn.addEventListener('click', function () {
            toggleSubtitleStylePopover();
          });
        }
        const bindStyleSlider = function (el, key) {
          if (!el || typeof el.addEventListener !== 'function') return;
          el.addEventListener('input', function () {
            try {
              applySubtitleStyle(Object.assign({}, state.subtitleStyle, { [key]: Number(el.value) }));
              persistSubtitleStyle();
            } catch (_) {}
          });
        };
        bindStyleSlider(els.subFontSizeSlider, 'fontSizePx');
        bindStyleSlider(els.subBgOpacitySlider, 'bgOpacity');
        bindStyleSlider(els.subOffsetSlider, 'verticalOffsetPx');
        if (els.subSwapBilingual) {
          els.subSwapBilingual.addEventListener('change', function () {
            try {
              applySubtitleStyle(Object.assign({}, state.subtitleStyle,
                { swapBilingualOrder: !!(els.subSwapBilingual && els.subSwapBilingual.checked) }));
              persistSubtitleStyle();
            } catch (_) {}
          });
        }
        if (els.exportAbWavBtn) {
          els.exportAbWavBtn.addEventListener('click', function () { exportAbLoopWav(); });
        }
        if (els.saveAbCardBtn) {
          els.saveAbCardBtn.addEventListener('click', function () { saveAbLoopCard(); });
        }
        if (els.rebindSubtitleInput) {
          els.rebindSubtitleInput.addEventListener('change', function () {
            try {
              const files = els.rebindSubtitleInput.files;
              const f = files && files[0];
              try { els.rebindSubtitleInput.value = ''; } catch (_) {}
              if (!f) return;
              const idx = state.rebindTargetIndex;
              state.rebindTargetIndex = -1;
              if (!isFinite(idx) || idx < 0) return;
              const res = rebindSubtitleForItem(idx, f);
              if (res.ok) setStatusText('🔗 已重绑字幕「' + String(f.name || '') + '」');
              else setStatusText('⚠️ 字幕重绑失败（仅支持 .srt/.vtt/.ass/.lrc 文件）');
            } catch (_) {}
          });
        }
      } catch (_) {}
      try {
        // v1.6.9：时间轴偏移控制组（滑块 / −+0.1s 微调 / 一键归零）与双字幕开关
        if (els.subtitleOffsetSlider) {
          els.subtitleOffsetSlider.addEventListener('input', function () {
            try { setSubtitleTimeOffset(Number(els.subtitleOffsetSlider.value)); } catch (_) {}
          });
        }
        if (els.subtitleOffsetMinus) {
          els.subtitleOffsetMinus.addEventListener('click', function () {
            setSubtitleTimeOffset((state.subtitleStyle.timeOffsetSec || 0) - 0.1);
          });
        }
        if (els.subtitleOffsetPlus) {
          els.subtitleOffsetPlus.addEventListener('click', function () {
            setSubtitleTimeOffset((state.subtitleStyle.timeOffsetSec || 0) + 0.1);
          });
        }
        if (els.subtitleOffsetReset) {
          els.subtitleOffsetReset.addEventListener('click', function () {
            setSubtitleTimeOffset(0);
            setStatusText('⏱️ 字幕时间轴偏移已归零');
          });
        }
        if (els.dualSubtitleToggle) {
          els.dualSubtitleToggle.addEventListener('change', function () {
            try {
              applySubtitleStyle(Object.assign({}, state.subtitleStyle,
                { dualSubtitleEnabled: !!(els.dualSubtitleToggle && els.dualSubtitleToggle.checked) }));
              persistSubtitleStyle();
              try {
                if (els.player) renderSubtitleOverlay(Number(els.player.currentTime) || 0);
              } catch (_) {}
            } catch (_) {}
          });
        }
        // v1.6.9：「➕ 加载副字幕」与第二份字幕文件装载（SRT/VTT/ASS/SSA/LRC）
        if (els.loadSecondarySubtitleBtn && els.secondarySubtitleInput) {
          els.loadSecondarySubtitleBtn.addEventListener('click', function () {
            try { els.secondarySubtitleInput.click(); } catch (_) {}
          });
        }
        if (els.secondarySubtitleInput) {
          els.secondarySubtitleInput.addEventListener('change', async function () {
            try {
              const files = els.secondarySubtitleInput.files;
              const f = files && files[0];
              try { els.secondarySubtitleInput.value = ''; } catch (_) {}
              if (!f) return;
              let text = '';
              try { text = await f.text(); } catch (_) { text = ''; }
              const r = loadSecondarySubtitleText(text);
              if (r.ok) setStatusText('➕ 已加载副字幕「' + String(f.name || '') + '」· ' + r.count + ' 条（双字幕同屏）');
              else setStatusText('⚠️ 副字幕解析失败（支持 .srt/.vtt/.ass/.ssa/.lrc）');
            } catch (_) {}
          });
        }
        // v1.6.9：播放列表抽屉页签（当前列表 / 最近播放）与清空历史
        if (els.playlistTabCurrent) {
          els.playlistTabCurrent.addEventListener('click', function () { switchPlaylistTab('current'); });
        }
        if (els.playlistTabRecent) {
          els.playlistTabRecent.addEventListener('click', function () {
            switchPlaylistTab('recent');
            renderRecentMediaList();
          });
        }
        if (els.clearRecentMediaBtn) {
          els.clearRecentMediaBtn.addEventListener('click', function () { clearRecentMediaHistory(); });
        }
      } catch (_) {}
      try {
        // v1.7.0：多音轨切换（loadedmetadata 枚举 video.audioTracks + 下拉互斥切换）
        if (els.player && typeof els.player.addEventListener === 'function') {
          els.player.addEventListener('loadedmetadata', function () {
            refreshAudioTracks();
          });
        }
        if (els.audioTrackSelect) {
          els.audioTrackSelect.addEventListener('change', function () {
            try { handleAudioTrackChange(els.audioTrackSelect.value); } catch (_) {}
          });
        }
        // v1.7.0：「⌨️ 快捷键」速查浮层按钮（Alt+? 亦可开关）
        if (els.mediaShortcutsBtn) {
          els.mediaShortcutsBtn.addEventListener('click', function () {
            try { toggleShortcutsModal(); } catch (_) {}
          });
        }
        // v1.7.1：A-B 选区保存/导出按钮 + 快捷键恢复默认按钮
        if (els.abSaveSegmentBtn) {
          els.abSaveSegmentBtn.addEventListener('click', function () {
            try { saveCurrentAbSegment(); } catch (_) {}
          });
        }
        if (els.abExportBtn) {
          els.abExportBtn.addEventListener('click', function () {
            try { exportAbSegments('tsv'); } catch (_) {}
          });
        }
        // v1.7.2：A-B 选区 WAV 合成导出 / 快捷键配置包导入导出按钮
        if (els.abExportWavBtn) {
          els.abExportWavBtn.addEventListener('click', function () {
            try { exportCurrentAbWav(); } catch (_) {}
          });
        }
        if (els.mediaShortcutsResetBtn) {
          els.mediaShortcutsResetBtn.addEventListener('click', function () {
            try { resetCustomShortcuts(); } catch (_) {}
          });
        }
        if (els.mediaShortcutsExportBtn) {
          els.mediaShortcutsExportBtn.addEventListener('click', function () {
            try { exportShortcutsProfile(); } catch (_) {}
          });
        }
        if (els.mediaShortcutsImportBtn) {
          els.mediaShortcutsImportBtn.addEventListener('click', function () {
            try { pickShortcutsProfileFile(); } catch (_) {}
          });
        }
        // v1.7.3：A-B 收集册 ZIP 打包按钮 / 副字幕卡拉OK偏移滑块与归零按钮
        if (els.abExportZipBtn) {
          els.abExportZipBtn.addEventListener('click', function () {
            try { exportAbCollectionZip(); } catch (_) {}
          });
        }
        if (els.subKaraokeOffsetInput) {
          els.subKaraokeOffsetInput.addEventListener('input', function () {
            try { setSubKaraokeOffsetMs(Number(els.subKaraokeOffsetInput.value)); } catch (_) {}
          });
        }
        if (els.subKaraokeOffsetResetBtn) {
          els.subKaraokeOffsetResetBtn.addEventListener('click', function () {
            try { resetSubKaraokeOffsetMs(); } catch (_) {}
          });
        }
        // v1.7.4：A-B 波形面板显隐切换 / 副字幕卡拉OK时序条指针拖拽（缺失时防御式降级）
        if (els.abWaveformToggleBtn) {
          els.abWaveformToggleBtn.addEventListener('click', function () {
            try { toggleAbWaveformPanel(); } catch (_) {}
          });
        }
        // v1.7.5：跟读录音按钮（click 与 Alt+M 共用 toggleShadowRecording 入口）
        if (els.mediaShadowRecordBtn) {
          els.mediaShadowRecordBtn.addEventListener('click', function () {
            try { toggleShadowRecording(); } catch (_) {}
          });
        }
        // v1.7.6：底噪校准按钮（200ms 环境采样 → calibrateShadowNoiseFloor；无麦克风/无头
        // 环境自动降级确定性样本，校准门限注入后续跟读评分）
        if (els.mediaShadowCalibrateBtn) {
          els.mediaShadowCalibrateBtn.addEventListener('click', function () {
            try {
              const p = calibrateAmbientNoiseFloor();
              if (p && typeof p.catch === 'function') p.catch(function () {});
            } catch (_) {}
          });
        }
        // v1.7.7：底噪校准多环境档案选择器（switch 持久化 + 重校准提醒刷新）
        if (els.shadowNoiseProfileSelect) {
          els.shadowNoiseProfileSelect.addEventListener('change', function () {
            try { applyShadowNoiseProfileSelection(); } catch (_) {}
          });
        }
        if (els.subKaraokeTimelineBar) {
          const karaokeBarEl = els.subKaraokeTimelineBar;
          let karaokeDragging = false;
          let karaokeDragStartX = 0;
          const setKaraokeBarDragging = function (on) {
            try {
              if (!karaokeBarEl.classList || typeof karaokeBarEl.classList.add !== 'function') return;
              if (on) karaokeBarEl.classList.add('is-dragging');
              else karaokeBarEl.classList.remove('is-dragging');
            } catch (_) {}
          };
          try {
            karaokeBarEl.addEventListener('pointerdown', function (e) {
              try {
                karaokeDragging = true;
                karaokeDragStartX = Number(e && e.clientX) || 0;
                setKaraokeBarDragging(true);
                if (e && typeof e.pointerId === 'number' &&
                    typeof karaokeBarEl.setPointerCapture === 'function') {
                  try { karaokeBarEl.setPointerCapture(e.pointerId); } catch (_) {}
                }
                if (e && typeof e.preventDefault === 'function') e.preventDefault();
              } catch (_) {}
            });
            karaokeBarEl.addEventListener('pointermove', function (e) {
              try {
                if (!karaokeDragging) return; // 仅拖拽进行中生效（增量式）
                const x = Number(e && e.clientX);
                if (!Number.isFinite(x)) return;
                const dx = x - karaokeDragStartX;
                karaokeDragStartX = x; // 起点更新为当前 clientX（增量式）
                if (dx !== 0) applyKaraokeTimelineDragDelta(dx);
              } catch (_) {}
            });
            const endKaraokeBarDrag = function () {
              karaokeDragging = false;
              setKaraokeBarDragging(false);
              try {
                if (typeof karaokeBarEl.releasePointerCapture === 'function') {
                  // 无活动捕获时静默忽略异常
                  karaokeBarEl.releasePointerCapture(0);
                }
              } catch (_) {}
            };
            karaokeBarEl.addEventListener('pointerup', endKaraokeBarDrag);
            karaokeBarEl.addEventListener('pointercancel', endKaraokeBarDrag);
            karaokeBarEl.addEventListener('pointerleave', endKaraokeBarDrag);
          } catch (_) {}
        }
      } catch (_) {}
      try {
        // 播放暂停/结束时固化断点（jpMediaProgress）
        // v1.6.7：ended 额外触发播放列表自动连播（autoNext 开启时推进下一集并自动挂字幕）
        // v1.6.9：暂停/播毕同时把当前媒体写入最近播放 LRU（jpMediaRecentHistory）
        els.player.addEventListener('pause', function () {
          persistCurrentProgress();
          recordCurrentMediaPlay({});
          // v1.7.6：播放断点纳入媒体增量同步出站载荷（fire-and-forget）
          fireQueueMediaSyncV26();
        });
        els.player.addEventListener('ended', function () {
          persistCurrentProgress();
          recordCurrentMediaPlay({});
          handlePlaylistEnded();
        });
      } catch (_) {}
      try {
        win.addEventListener('keydown', function (e) {
          // v1.7.0：影音舱全键盘快捷键流（dispatchMediaPlayerShortcut 冻结契约分发：
          // Space 播放暂停 / A·B 打点 / R 重播 / S 互换 / [·] 调速 / ←·→ 步进 / Alt+? 浮层；
          // v1.7.1：第三参传入 jpMediaCustomShortcuts 合并后的自定义键位映射；
          // 输入框焦点与 Ctrl/Meta 修饰键由纯函数内部屏蔽）
          try {
            const shortcut = dispatchMediaPlayerShortcut({
              code: (e && e.code) || '',
              key: (e && e.key) || '',
              altKey: !!(e && e.altKey),
              ctrlKey: !!(e && e.ctrlKey),
              metaKey: !!(e && e.metaKey),
              shiftKey: !!(e && e.shiftKey),
              targetTagName: ((e && e.target && e.target.tagName) || ''),
              isContentEditable: !!(e && e.target && e.target.isContentEditable),
            }, buildMediaPlayerShortcutState(), getCustomShortcutBindings());
            if (shortcut && shortcut.handled) {
              try { if (e && typeof e.preventDefault === 'function') e.preventDefault(); } catch (_) {}
              executeMediaPlayerShortcutAction(shortcut);
              return;
            }
          } catch (_) {}
          // v1.7.0：Esc 关闭快捷键速查浮层（不与其他快捷键冲突）
          try {
            if (e && e.key === 'Escape' && state.shortcutsModalOpen) toggleShortcutsModal(false);
          } catch (_) {}
          // v1.6.6：Alt+1/2/3 三舱快速切换（📚 本地学习中心统一壳层）
          if (e && e.altKey && !e.metaKey && !e.ctrlKey) {
            const HUB_TARGETS = {
              Digit1: '../media/player.html',
              Digit2: '../pdf/viewer.html',
              Digit3: '../epub/viewer.html',
            };
            const hubTarget = HUB_TARGETS[e.code];
            if (hubTarget) {
              try { e.preventDefault(); } catch (_) {}
              try { win.location.href = hubTarget; } catch (_) {}
              return;
            }
          }
          // v1.6.7：Alt+N / Alt+P 播放列表下一集 / 上一集
          if (e && e.altKey && !e.metaKey && !e.ctrlKey && (e.code === 'KeyN' || e.key === 'n' || e.key === 'N')) {
            try { e.preventDefault(); } catch (_) {}
            playNextTrack({ autoPlay: true });
            return;
          }
          if (e && e.altKey && !e.metaKey && !e.ctrlKey && (e.code === 'KeyP' || e.key === 'p' || e.key === 'P')) {
            try { e.preventDefault(); } catch (_) {}
            playPrevTrack();
            return;
          }
          // Alt+V 快捷截取当前句原声（与气泡同键位）
          if (e && e.altKey && !e.metaKey && !e.ctrlKey && (e.code === 'KeyV' || e.key === 'v' || e.key === 'V')) {
            try { e.preventDefault(); } catch (_) {}
            captureCurrentCueAudio();
            return;
          }
          // v1.7.5：Alt+M 跟读录音开关（开始/结束 + 自动评分，与「🎤 跟读录音」按钮同入口）
          if (e && e.altKey && !e.metaKey && !e.ctrlKey && (e.code === 'KeyM' || e.key === 'm' || e.key === 'M')) {
            try { e.preventDefault(); } catch (_) {}
            try { toggleShadowRecording(); } catch (_) {}
            return;
          }
        });
      } catch (_) {}
    }
    wire();
    // v1.6.8：启动装载字幕样式与倍速偏好（jpMediaSubtitleStyle → CSS 变量 + playbackRate）
    try { loadSubtitleStylePrefs(); } catch (_) {}

    return {
      state: state,
      els: els,
      loadMediaFile: loadMediaFile,
      loadSubtitleText: loadSubtitleText,
      renderTimeline: renderTimeline,
      handleTimeUpdate: handleTimeUpdate,
      toggleAbLoop: toggleAbLoop,
      seekToCue: seekToCue,
      setSpeed: setSpeed,
      captureCurrentCueAudio: captureCurrentCueAudio,
      updateStage: updateStage,
      highlightActiveCue: highlightActiveCue,
      // v1.6.6：波形 A-B 拖拽 / 断点续听
      handleWaveDrag: handleWaveDrag,
      persistCurrentProgress: persistCurrentProgress,
      restoreMediaProgress: restoreMediaProgress,
      mountHubNav: function () { return mountUniversalHubNav('media'); },
      // v1.6.7：多集播放列表（Playlist Drawer）
      importPlaylistFiles: importPlaylistFiles,
      selectPlaylistTrack: selectPlaylistTrack,
      playNextTrack: playNextTrack,
      playPrevTrack: playPrevTrack,
      handlePlaylistEnded: handlePlaylistEnded,
      renderPlaylist: renderPlaylist,
      togglePlaylistDrawer: togglePlaylistDrawer,
      clearPlaylist: clearPlaylist,
      toggleAutoNext: function () {
        state.playlist = toggleAutoNext(state.playlist);
        return state.playlist.autoNext;
      },
      hydrateProgressMap: hydrateProgressMap,
      markTrackProgress: function (index, currentTime, duration) {
        state.playlist = markTrackProgress(state.playlist, index, currentTime, duration);
        renderPlaylist();
        return state.playlist;
      },
      // v1.6.8：常驻倍速胶囊 / 字幕样式浮层 / 播放列表重排重绑 / A-B 导出与制卡
      applySubtitleStyle: applySubtitleStyle,
      loadSubtitleStylePrefs: loadSubtitleStylePrefs,
      handleRateSelect: handleRateSelect,
      toggleSubtitleStylePopover: toggleSubtitleStylePopover,
      reorderPlaylist: reorderPlaylist,
      rebindSubtitleForItem: rebindSubtitleForItem,
      exportAbLoopWav: exportAbLoopWav,
      saveAbLoopCard: saveAbLoopCard,
      currentAbRangeSec: currentAbRangeSec,
      downsampleChannelTo16k: downsampleChannelTo16k,
      // v1.6.9：时间轴偏移 / 双字幕同屏 / 最近播放 LRU / 抽屉页签
      setSubtitleTimeOffset: setSubtitleTimeOffset,
      loadSecondarySubtitleText: loadSecondarySubtitleText,
      renderSubtitleOverlay: renderSubtitleOverlay,
      refreshDualAlignment: refreshDualAlignment,
      recordCurrentMediaPlay: recordCurrentMediaPlay,
      hydrateRecentHistory: hydrateRecentHistory,
      clearRecentMediaHistory: clearRecentMediaHistory,
      renderRecentMediaList: renderRecentMediaList,
      switchPlaylistTab: switchPlaylistTab,
      // v1.7.0：多音轨 / 快捷键速查浮层 / 全键盘流
      refreshAudioTracks: refreshAudioTracks,
      applyAudioTrackPreference: applyAudioTrackPreference,
      handleAudioTrackChange: handleAudioTrackChange,
      renderAudioTrackSelect: renderAudioTrackSelect,
      hydratePreferredAudioLang: hydratePreferredAudioLang,
      toggleShortcutsModal: toggleShortcutsModal,
      buildMediaPlayerShortcutState: buildMediaPlayerShortcutState,
      handleMediaPlayerShortcut: handleMediaPlayerShortcut,
      executeMediaPlayerShortcutAction: executeMediaPlayerShortcutAction,
      stepPlaybackRate: stepPlaybackRate,
      // v1.7.1：A-B 选区收集册 / 快捷键自定义重映射 / 卡拉OK渲染直通
      saveCurrentAbSegment: saveCurrentAbSegment,
      exportAbSegments: exportAbSegments,
      hydrateAbSavedSegments: hydrateAbSavedSegments,
      setAbExportStatus: setAbExportStatus,
      applyCustomShortcuts: applyCustomShortcuts,
      hydrateCustomShortcuts: hydrateCustomShortcuts,
      resetCustomShortcuts: resetCustomShortcuts,
      renderShortcutsCustomList: renderShortcutsCustomList,
      captureShortcutKeydown: captureShortcutKeydown,
      getCustomShortcutBindings: getCustomShortcutBindings,
      // v1.7.2：双轨卡拉OK开关 / A-B 选区 WAV 合成导出 / 快捷键配置包导入导出
      hydrateDualKaraokeEnabled: hydrateDualKaraokeEnabled,
      setDualKaraokeEnabled: setDualKaraokeEnabled,
      exportCurrentAbWav: exportCurrentAbWav,
      exportShortcutsProfile: exportShortcutsProfile,
      importShortcutsProfileFromText: importShortcutsProfileFromText,
      pickShortcutsProfileFile: pickShortcutsProfileFile,
      // v1.7.3：A-B 收集册 ZIP 打包 / 副字幕卡拉OK独立偏移控制器与回灌
      exportAbCollectionZip: exportAbCollectionZip,
      hydrateSubKaraokeOffsetMs: hydrateSubKaraokeOffsetMs,
      setSubKaraokeOffsetMs: setSubKaraokeOffsetMs,
      resetSubKaraokeOffsetMs: resetSubKaraokeOffsetMs,
      renderSubKaraokeOffsetControls: renderSubKaraokeOffsetControls,
      // v1.7.4：A-B 波形可视化面板 / 副字幕卡拉OK时序条控制器（供沙箱测试调用）
      toggleAbWaveformPanel: toggleAbWaveformPanel,
      renderAbWaveformView: renderAbWaveformView,
      applyKaraokeTimelineDragDelta: applyKaraokeTimelineDragDelta,
      renderSubKaraokeTimelineBar: renderSubKaraokeTimelineBar,
      // v1.7.5：跟读录音采集 / 离线确定性降级 / 自动评分 / 双轨重叠画布 / 时序条光标
      startShadowRecording: startShadowRecording,
      stopShadowRecording: stopShadowRecording,
      toggleShadowRecording: toggleShadowRecording,
      injectShadowRecordingSamples: injectShadowRecordingSamples,
      scoreShadowRecording: scoreShadowRecording,
      getShadowRefSamples: getShadowRefSamples,
      renderShadowOverlayCanvas: renderShadowOverlayCanvas,
      setShadowScoreBadge: setShadowScoreBadge,
      updateSubKaraokeCursors: updateSubKaraokeCursors,
      // v1.7.6：OBS-25-1 底噪校准 / 媒体同步载荷出站 / 三舱同步胶囊（供沙箱测试调用）
      calibrateAmbientNoiseFloor: calibrateAmbientNoiseFloor,
      hydrateShadowNoiseFloorCalibration: hydrateShadowNoiseFloorCalibration,
      buildCurrentMediaSyncPayload: buildCurrentMediaSyncPayload,
      queueMediaSyncPayload: queueMediaSyncPayload,
      renderHubSyncBadge: renderHubSyncBadge,
      refreshHubSyncBadge: refreshHubSyncBadge,
      // v1.7.7：莫拉音调核可视化条 / 节奏停顿徽章 / 多环境底噪档案（供沙箱测试调用）
      renderMoraPitchStrip: renderMoraPitchStrip,
      renderRhythmMetrics: renderRhythmMetrics,
      applyShadowNoiseProfileSelection: applyShadowNoiseProfileSelection,
      hydrateShadowNoiseProfile: hydrateShadowNoiseProfile,
      updateShadowRecalHint: updateShadowRecalHintV27,
      getCurrentShadowJpText: getCurrentShadowJpTextV27,
      computeRmsEnvelope: computeRmsEnvelopeV27,
      // v1.7.8：连读语调徽章 / 趋势微折线 / 帧池角标 / 尝试历史（供沙箱测试调用）
      renderShadowSandhiBadgeV28: renderShadowSandhiBadgeV28,
      renderShadowAttemptSparklineV28: renderShadowAttemptSparklineV28,
      renderShadowFramePoolStatV28: renderShadowFramePoolStatV28,
      updateShadowFramePoolV28: updateShadowFramePoolV28,
      recordShadowAttemptV28: recordShadowAttemptV28,
      hydrateShadowAttemptHistoryV28: hydrateShadowAttemptHistoryV28,
      // v1.7.9：听感校准胶囊 / 跨句韵律量表 / 帧池自适应角标 / 校准档案持久化（供沙箱测试调用）
      renderShadowVoiceCalibrationPillV29: renderShadowVoiceCalibrationPillV29,
      renderShadowProsodyContinuityMeterV29: renderShadowProsodyContinuityMeterV29,
      renderShadowPoolAdaptiveBadgeV29: renderShadowPoolAdaptiveBadgeV29,
      pushShadowSentenceMetricsV29: pushShadowSentenceMetricsV29,
      updateShadowProsodyContinuityV29: updateShadowProsodyContinuityV29,
      updateShadowPoolAdaptiveV29: updateShadowPoolAdaptiveV29,
      recordVoiceFeedbackSampleV29: recordVoiceFeedbackSampleV29,
      hydrateVoiceCalibrationProfileV29: hydrateVoiceCalibrationProfileV29,
    };
  }

  // —— 自动装配（仅扩展页面；Node require / 沙箱无 DOM 时静默跳过）——
  function autoInit() {
    try {
      if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return null;
      if (!document.getElementById('media-player')) return null; // 仅影音舱装配（pdf/epub 舱由各自 viewer.js 挂载）
      mountUniversalHubNav('media'); // v1.6.6：统一导航幂等挂载（静态直出时为一致性重写）
      const kit = global.__JP_VIDEO_KIT__ || null;
      const ctrl = initLocalMediaPlayer({
        document: document,
        window: typeof window !== 'undefined' ? window : global,
        kit: kit,
      });
      // v1.6.7：启动时回灌 jpMediaProgress LRU 记忆（播放列表断点回填/同名续听共用）
      try { if (ctrl && typeof ctrl.hydrateProgressMap === 'function') ctrl.hydrateProgressMap(); } catch (_) {}
      // v1.6.9：启动时回灌 jpMediaRecentHistory 最近播放 LRU（抽屉「最近播放」页签共用）
      try { if (ctrl && typeof ctrl.hydrateRecentHistory === 'function') ctrl.hydrateRecentHistory(); } catch (_) {}
      // v1.7.0：启动时回灌 jpMediaPreferredAudioLang 多音轨语言偏好（loadedmetadata 应用）
      try { if (ctrl && typeof ctrl.hydratePreferredAudioLang === 'function') ctrl.hydratePreferredAudioLang(); } catch (_) {}
      // v1.7.1：启动时回灌 jpMediaCustomShortcuts 自定义键位与 jpMediaAbSavedSegments 选区收集册
      try { if (ctrl && typeof ctrl.hydrateCustomShortcuts === 'function') ctrl.hydrateCustomShortcuts(); } catch (_) {}
      try { if (ctrl && typeof ctrl.hydrateAbSavedSegments === 'function') ctrl.hydrateAbSavedSegments(); } catch (_) {}
      // v1.7.2：启动时回灌 jpMediaDualKaraokeEnabled 主/副双轨卡拉OK开关
      try { if (ctrl && typeof ctrl.hydrateDualKaraokeEnabled === 'function') ctrl.hydrateDualKaraokeEnabled(); } catch (_) {}
      // v1.7.3：启动时回灌 jpMediaSubKaraokeOffsetMs 副字幕卡拉OK独立时序偏移
      try { if (ctrl && typeof ctrl.hydrateSubKaraokeOffsetMs === 'function') ctrl.hydrateSubKaraokeOffsetMs(); } catch (_) {}
      // v1.7.6：启动回灌 jpMediaShadowCalibration 底噪校准配置 + GET_SYNC_STATUS 刷新同步胶囊
      try { if (ctrl && typeof ctrl.hydrateShadowNoiseFloorCalibration === 'function') ctrl.hydrateShadowNoiseFloorCalibration(); } catch (_) {}
      // v1.7.7：启动回灌 jpMediaShadowNoiseProfile 底噪校准多环境档案（选择器回显 + 重校准提醒）
      try { if (ctrl && typeof ctrl.hydrateShadowNoiseProfile === 'function') ctrl.hydrateShadowNoiseProfile(); } catch (_) {}
      // v1.7.8：启动回灌 jpMediaShadowAttemptHistory 跟读尝试历史（载荷挂载 attemptCount + 微折线首绘）
      try { if (ctrl && typeof ctrl.hydrateShadowAttemptHistoryV28 === 'function') ctrl.hydrateShadowAttemptHistoryV28(); } catch (_) {}
      // v1.7.9：启动回灌 jpMediaVoiceCalibrationProfile 听感校准档案（胶囊首绘 + 载荷挂载 voiceCalibrationApplied）
      try { if (ctrl && typeof ctrl.hydrateVoiceCalibrationProfileV29 === 'function') ctrl.hydrateVoiceCalibrationProfileV29(); } catch (_) {}
      try { if (ctrl && typeof ctrl.refreshHubSyncBadge === 'function') ctrl.refreshHubSyncBadge(); } catch (_) {}
      return ctrl;
    } catch (_) {
      return null;
    }
  }
  try {
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
        document.addEventListener('DOMContentLoaded', function () { autoInit(); });
      } else {
        autoInit();
      }
    }
  } catch (_) {}

  // —— 导出（globalThis + Node module.exports 双通道）——
  const API = {
    version: '1.7.1',
    initLocalMediaPlayer: initLocalMediaPlayer,
    sliceCueFromAudioBuffer: sliceCueFromAudioBuffer,
    findCueIndexAt: findCueIndexAt,
    lastCueBefore: lastCueBefore,
    fmtTime: fmtTime,
    // v1.6.6（Round 16 分工B）：波形拖拽 / 断点续听 / 三舱统一导航
    computeWaveformAbDrag: computeWaveformAbDrag,
    saveMediaProgress: saveMediaProgress,
    loadMediaProgress: loadMediaProgress,
    renderUniversalHubNav: renderUniversalHubNav,
    mountUniversalHubNav: mountUniversalHubNav,
    HUB_NAV_CSS: HUB_NAV_CSS,
    JP_MEDIA_PROGRESS_KEY: JP_MEDIA_PROGRESS_KEY,
    JP_MEDIA_PROGRESS_MAX: JP_MEDIA_PROGRESS_MAX,
    // v1.6.7（Round 17 分工B）：多集播放列表纯函数 / 三舱公共样式检测
    extractEpisodeSortKey: extractEpisodeSortKey,
    pairMediaAndSubtitleFiles: pairMediaAndSubtitleFiles,
    createPlaylistState: createPlaylistState,
    selectTrack: selectTrack,
    nextTrack: nextTrack,
    prevTrack: prevTrack,
    removeTrack: removeTrack,
    toggleAutoNext: toggleAutoNext,
    markTrackProgress: markTrackProgress,
    mergePlaylistWithSavedProgress: mergePlaylistWithSavedProgress,
    hasHubNavCssLink: hasHubNavCssLink,
    // v1.6.8（Round 18 分工B）：倍速/字幕样式/播放列表重排重绑/A-B WAV 导出与裸句制卡
    reorderPlaylistItems: reorderPlaylistItems,
    rebindPlaylistSubtitle: rebindPlaylistSubtitle,
    normalizeSubtitleStyleConfig: normalizeSubtitleStyleConfig,
    encodeAbLoopWavBlob: encodeAbLoopWavBlob,
    buildAbSentenceFlashcard: buildAbSentenceFlashcard,
    formatHubReaderShortcutHint: formatHubReaderShortcutHint,
    showHubShortcutToast: showHubShortcutToast,
    downsampleChannelTo16k: downsampleChannelTo16k,
    JP_MEDIA_SUBTITLE_STYLE_KEY: JP_MEDIA_SUBTITLE_STYLE_KEY,
    PLAYBACK_RATES: PLAYBACK_RATES,
    // v1.6.9（Round 19 分工B）：时间轴偏移 / 双字幕同屏 / 最近播放 LRU 纯函数与键名
    formatSubtitleOffsetLabel: formatSubtitleOffsetLabel,
    applySubtitleTimeOffset: applySubtitleTimeOffset,
    findActiveCuesWithOffset: findActiveCuesWithOffset,
    alignDualSubtitleCues: alignDualSubtitleCues,
    renderDualSubtitleLines: renderDualSubtitleLines,
    recordRecentMediaPlay: recordRecentMediaPlay,
    pruneRecentMediaHistory: pruneRecentMediaHistory,
    JP_MEDIA_RECENT_HISTORY_KEY: JP_MEDIA_RECENT_HISTORY_KEY,
    JP_MEDIA_RECENT_HISTORY_MAX: JP_MEDIA_RECENT_HISTORY_MAX,
    SUBTITLE_TIME_OFFSET_MIN: SUBTITLE_TIME_OFFSET_MIN,
    SUBTITLE_TIME_OFFSET_MAX: SUBTITLE_TIME_OFFSET_MAX,
    // v1.7.0（Round 20 分工B）：多音轨 / ASS 定位解析 / 全键盘快捷键分发 纯函数与常量
    extractMediaAudioTracks: extractMediaAudioTracks,
    selectPreferredAudioTrack: selectPreferredAudioTrack,
    parseAssAlignmentTag: parseAssAlignmentTag,
    dispatchMediaPlayerShortcut: dispatchMediaPlayerShortcut,
    ASS_ALIGNMENT_MAP: ASS_ALIGNMENT_MAP,
    MEDIA_SHORTCUT_KEYS: MEDIA_SHORTCUT_KEYS,
    JP_MEDIA_PREFERRED_AUDIO_LANG_KEY: JP_MEDIA_PREFERRED_AUDIO_LANG_KEY,
    MEDIA_PREFERRED_AUDIO_LANGS: MEDIA_PREFERRED_AUDIO_LANGS,
    MEDIA_RATE_MIN: MEDIA_RATE_MIN,
    MEDIA_RATE_MAX: MEDIA_RATE_MAX,
    MEDIA_RATE_STEP: MEDIA_RATE_STEP,
    normalizeAssTextForParsing: normalizeAssTextForParsing,
    extractAssCueTagMap: extractAssCueTagMap,
    // v1.7.1（Round 21 分工B）：ASS 卡拉OK解析 / A-B 选区导出 / 快捷键自定义重映射 纯函数与常量
    parseAssKaraokeTags: parseAssKaraokeTags,
    buildAbRepeatExportPayload: buildAbRepeatExportPayload,
    mergeCustomMediaShortcuts: mergeCustomMediaShortcuts,
    appendAbSavedSegment: appendAbSavedSegment,
    DEFAULT_MEDIA_SHORTCUT_BINDINGS: DEFAULT_MEDIA_SHORTCUT_BINDINGS,
    MEDIA_SHORTCUT_ACTION_LABELS: MEDIA_SHORTCUT_ACTION_LABELS,
    MAX_AB_SAVED_SEGMENTS: MAX_AB_SAVED_SEGMENTS,
    JP_MEDIA_CUSTOM_SHORTCUTS_KEY: JP_MEDIA_CUSTOM_SHORTCUTS_KEY,
    JP_MEDIA_AB_SAVED_SEGMENTS_KEY: JP_MEDIA_AB_SAVED_SEGMENTS_KEY,
    MEDIA_KEY_CHAR_CODE_MAP: MEDIA_KEY_CHAR_CODE_MAP,
    // v1.7.2（Round 22 分工B）：卡拉OK音节二分定位 / A-B 选区 WAV 合成 / 快捷键配置包
    // 导入导出纯函数与冻结常量（Round 22 方案 §2.1 / §2.4 Track B 契约）
    findActiveKaraokeSyllableIndex: findActiveKaraokeSyllableIndex,
    synthesizeAbSegmentWavBuffer: synthesizeAbSegmentWavBuffer,
    exportMediaShortcutsProfile: exportMediaShortcutsProfile,
    importMediaShortcutsProfile: importMediaShortcutsProfile,
    MEDIA_SHORTCUT_PROFILE_SCHEMA: MEDIA_SHORTCUT_PROFILE_SCHEMA,
    MEDIA_SHORTCUT_PROFILE_VERSION: MEDIA_SHORTCUT_PROFILE_VERSION,
    AB_WAV_DEFAULT_SAMPLE_RATE: AB_WAV_DEFAULT_SAMPLE_RATE,
    JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY: JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY,
    // v1.7.3（Round 23 分工B）：A-B 收集册 ZIP 打包 / 波形智能吸附 / 副字幕卡拉OK独立偏移
    // 纯函数与冻结常量（Round 23 方案 §2.1 / §2.3 Track B 契约）
    buildAbCollectionZipArchive: buildAbCollectionZipArchive,
    snapAbSegmentToVoiceBounds: snapAbSegmentToVoiceBounds,
    applySubKaraokeTimingOffset: applySubKaraokeTimingOffset,
    formatKaraokeOffsetLabel: formatKaraokeOffsetLabel,
    crc32OfBytes: crc32OfBytes,
    SUB_KARAOKE_OFFSET_MIN_MS: SUB_KARAOKE_OFFSET_MIN_MS,
    SUB_KARAOKE_OFFSET_MAX_MS: SUB_KARAOKE_OFFSET_MAX_MS,
    JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY: JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY,
    AB_ZIP_ARCHIVE_FILE_NAME: AB_ZIP_ARCHIVE_FILE_NAME,
    AB_ZIP_DEFAULT_TSV_FILE_NAME: AB_ZIP_DEFAULT_TSV_FILE_NAME,
    // v1.7.4（Round 24 分工B）：A-B 波形峰值降采样 / 吸附标线归一化 / 副字幕卡拉OK时间轴
    // 标记 纯函数与冻结常量（Round 24 方案 §2.3 Track B 契约）
    computeWaveformPeaks: computeWaveformPeaks,
    computeWaveformSnapMarkers: computeWaveformSnapMarkers,
    computeKaraokeTimelineMarkers: computeKaraokeTimelineMarkers,
    WAVEFORM_PEAK_DEFAULT_BUCKETS: WAVEFORM_PEAK_DEFAULT_BUCKETS,
    WAVEFORM_PEAK_MIN_BUCKETS: WAVEFORM_PEAK_MIN_BUCKETS,
    WAVEFORM_PEAK_MAX_BUCKETS: WAVEFORM_PEAK_MAX_BUCKETS,
    KARAOKE_TIMELINE_DRAG_MS_PER_PX: KARAOKE_TIMELINE_DRAG_MS_PER_PX,
    // v1.7.5（Round 25 分工B）：YIN 基频提取 / DTW 跟读评分 / 双轨波形重叠 / 确定性模拟
    // 跟读 纯函数与冻结常量（Round 25 方案 §4.2 Track B 契约；hitRate 别名与 Track C 同契约）
    extractPitchContourYin: extractPitchContourYin,
    computeShadowingPitchMatch: computeShadowingPitchMatch,
    computeShadowingWaveOverlay: computeShadowingWaveOverlay,
    synthesizeShadowingSimSamples: synthesizeShadowingSimSamples,
    SHADOW_YIN_DEFAULT_FRAME_MS: SHADOW_YIN_DEFAULT_FRAME_MS,
    SHADOW_YIN_DEFAULT_HOP_MS: SHADOW_YIN_DEFAULT_HOP_MS,
    SHADOW_YIN_DEFAULT_THRESHOLD: SHADOW_YIN_DEFAULT_THRESHOLD,
    SHADOW_YIN_DEFAULT_MIN_HZ: SHADOW_YIN_DEFAULT_MIN_HZ,
    SHADOW_YIN_DEFAULT_MAX_HZ: SHADOW_YIN_DEFAULT_MAX_HZ,
    SHADOW_YIN_DEFAULT_SILENCE_RMS: SHADOW_YIN_DEFAULT_SILENCE_RMS,
    SHADOW_YIN_DEFAULT_MAX_JUMP_SEMITONES: SHADOW_YIN_DEFAULT_MAX_JUMP_SEMITONES,
    SHADOW_YIN_DEFAULT_SAMPLE_RATE: SHADOW_YIN_DEFAULT_SAMPLE_RATE,
    SHADOW_MATCH_DTW_BAND_MS: SHADOW_MATCH_DTW_BAND_MS,
    SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES: SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES,
    SHADOW_MATCH_PITCH_WEIGHT: SHADOW_MATCH_PITCH_WEIGHT,
    SHADOW_MATCH_RHYTHM_WEIGHT: SHADOW_MATCH_RHYTHM_WEIGHT,
    SHADOW_MATCH_HIT_WEIGHT: SHADOW_MATCH_HIT_WEIGHT,
    SHADOW_GRADE_S_MIN: SHADOW_GRADE_S_MIN,
    SHADOW_GRADE_A_MIN: SHADOW_GRADE_A_MIN,
    SHADOW_GRADE_B_MIN: SHADOW_GRADE_B_MIN,
    SHADOW_SIM_DEFAULT_TIME_SCALE: SHADOW_SIM_DEFAULT_TIME_SCALE,
    SHADOW_SIM_DEFAULT_GAIN: SHADOW_SIM_DEFAULT_GAIN,
    SHADOW_SIM_DEFAULT_NOISE: SHADOW_SIM_DEFAULT_NOISE,
    SHADOW_SIM_DEFAULT_DELAY_MS: SHADOW_SIM_DEFAULT_DELAY_MS,
    SHADOW_SIM_DEFAULT_SEED: SHADOW_SIM_DEFAULT_SEED,
    // v1.7.6（Round 26 分工B）：OBS-25-1 底噪校准 / 媒体增量同步载荷 / 三舱同步胶囊
    // 纯函数与冻结常量（Round 26 方案 §3.2 Track B 契约；API.version 仍冻结 '1.7.1'）
    calibrateShadowNoiseFloor: calibrateShadowNoiseFloor,
    synthesizeShadowAmbientSamples: synthesizeShadowAmbientSamples,
    computeMediaSyncFingerprint: computeMediaSyncFingerprint,
    buildMediaSyncPayload: buildMediaSyncPayload,
    mergeMediaSyncProgress: mergeMediaSyncProgress,
    normalizeHubSyncStatus: normalizeHubSyncStatus,
    hubSyncBadgeText: hubSyncBadgeText,
    hubSyncBadgeTitle: hubSyncBadgeTitle,
    SHADOW_CALIB_WINDOW_MS: SHADOW_CALIB_WINDOW_MS,
    SHADOW_CALIB_SILENCE_RMS_MIN: SHADOW_CALIB_SILENCE_RMS_MIN,
    SHADOW_CALIB_SILENCE_RMS_MAX: SHADOW_CALIB_SILENCE_RMS_MAX,
    SHADOW_CALIB_HEADROOM_FACTOR: SHADOW_CALIB_HEADROOM_FACTOR,
    SHADOW_CALIB_GUM_TIMEOUT_MS: SHADOW_CALIB_GUM_TIMEOUT_MS,
    SHADOW_CALIB_DEFAULT_SAMPLE_RATE: SHADOW_CALIB_DEFAULT_SAMPLE_RATE,
    SHADOW_CALIB_SIM_NOISE_AMP: SHADOW_CALIB_SIM_NOISE_AMP,
    SHADOW_CALIB_SIM_SEED: SHADOW_CALIB_SIM_SEED,
    MEDIA_SYNC_PAYLOAD_SCHEMA: MEDIA_SYNC_PAYLOAD_SCHEMA,
    JP_MEDIA_SYNC_OUTBOX_KEY: JP_MEDIA_SYNC_OUTBOX_KEY,
    JP_MEDIA_SHADOW_CALIBRATION_KEY: JP_MEDIA_SHADOW_CALIBRATION_KEY,
    MEDIA_SYNC_SHADOW_HISTORY_MAX: MEDIA_SYNC_SHADOW_HISTORY_MAX,
    HUB_SYNC_BADGE_STATES: HUB_SYNC_BADGE_STATES,
    // v1.7.7（Round 27 分工B）：莫拉音调核对齐 / 音调核评测 / 节奏停顿 / 多环境底噪档案 /
    // 真声抽检清单 纯函数与冻结常量（Round 27 方案 §2.3（2）Track B 契约；API.version 仍冻结 '1.7.1'）
    alignShadowMoraPitchContour: alignShadowMoraPitchContour,
    evaluateMoraAccentKernel: evaluateMoraAccentKernel,
    analyzeShadowRhythmAndPauses: analyzeShadowRhythmAndPauses,
    manageShadowNoiseProfile: manageShadowNoiseProfile,
    buildManualVoiceCheckManifest: buildManualVoiceCheckManifest,
    SHADOW_MORA_HIGH_THRESHOLD_SEMITONES: SHADOW_MORA_HIGH_THRESHOLD_SEMITONES,
    SHADOW_RHYTHM_SILENCE_RMS_DEFAULT: SHADOW_RHYTHM_SILENCE_RMS_DEFAULT,
    SHADOW_RHYTHM_MIN_PAUSE_MS: SHADOW_RHYTHM_MIN_PAUSE_MS,
    SHADOW_RHYTHM_MAX_PAUSE_MS: SHADOW_RHYTHM_MAX_PAUSE_MS,
    SHADOW_RHYTHM_TEMPO_BAND: SHADOW_RHYTHM_TEMPO_BAND,
    SHADOW_NOISE_PROFILES: SHADOW_NOISE_PROFILES,
    SHADOW_NOISE_PROFILE_LABELS: SHADOW_NOISE_PROFILE_LABELS,
    SHADOW_NOISE_PROFILE_DEFAULT_RMS: SHADOW_NOISE_PROFILE_DEFAULT_RMS,
    SHADOW_NOISE_PROFILE_RECAL_MS: SHADOW_NOISE_PROFILE_RECAL_MS,
    SHADOW_NOISE_PROFILE_STORE_KEY: SHADOW_NOISE_PROFILE_STORE_KEY,
    SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE: SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE,
    SHADOW_VOICE_CHECK_MANIFEST_VERSION: SHADOW_VOICE_CHECK_MANIFEST_VERSION,
    // v1.7.8（Round 28 分工B）：连读音变评测 / 多次尝试趋势模型 / YIN 帧缓冲池 /
    // 模块拆分就绪度评估 纯函数与冻结常量（Round 28 方案 §2.5 Track B 契约；API.version 仍冻结 '1.7.1'）
    evaluateSandhiAndPhraseIntonation: evaluateSandhiAndPhraseIntonation,
    buildShadowAttemptProgressModel: buildShadowAttemptProgressModel,
    optimizeShadowAudioFramePool: optimizeShadowAudioFramePool,
    evaluatePlayerModuleSplitReadiness: evaluatePlayerModuleSplitReadiness,
    SANDHI_PARTICLE_SET: SANDHI_PARTICLE_SET,
    SANDHI_SCORE_WEIGHTS: SANDHI_SCORE_WEIGHTS,
    PHRASE_NATURALNESS_THRESHOLDS: PHRASE_NATURALNESS_THRESHOLDS,
    SHADOW_HISTORY_MAX_ATTEMPTS: SHADOW_HISTORY_MAX_ATTEMPTS,
    SHADOW_HISTORY_STORAGE_KEY: SHADOW_HISTORY_STORAGE_KEY,
    SHADOW_WEAK_MORA_MIN_STREAK: SHADOW_WEAK_MORA_MIN_STREAK,
    SHADOW_TREND_DELTA_EPSILON: SHADOW_TREND_DELTA_EPSILON,
    SHADOW_AUDIO_FRAME_SIZE: SHADOW_AUDIO_FRAME_SIZE,
    SHADOW_FRAME_POOL_MAX_BUFFERS: SHADOW_FRAME_POOL_MAX_BUFFERS,
    SHADOW_BOUNDARY_RISE_SEMITONES: SHADOW_BOUNDARY_RISE_SEMITONES,
    SHADOW_BOUNDARY_FALL_SEMITONES: SHADOW_BOUNDARY_FALL_SEMITONES,
    PLAYER_SPLIT_READINESS_VERSION: PLAYER_SPLIT_READINESS_VERSION,
    // v1.7.9（Round 29 分工B）：人工听感反馈校准 / 跨句韵律连贯 / 帧池自适应压力
    // 纯函数与冻结常量（Round 29 方案 §2.3（2）Track B 契约；API.version 仍冻结 '1.7.1'）
    evaluateHumanVoiceFeedbackCalibration: evaluateHumanVoiceFeedbackCalibration,
    evaluateCrossSentenceProsodyContinuity: evaluateCrossSentenceProsodyContinuity,
    computeShadowFramePoolAdaptivePressure: computeShadowFramePoolAdaptivePressure,
    VOICE_CALIBRATION_SCHEMA_VERSION: VOICE_CALIBRATION_SCHEMA_VERSION,
    VOICE_CALIBRATION_STORAGE_KEY: VOICE_CALIBRATION_STORAGE_KEY,
    VOICE_CAL_PROFILE_MAX_SAMPLES: VOICE_CAL_PROFILE_MAX_SAMPLES,
    VOICE_CAL_MIN_ACTIVE_SAMPLES: VOICE_CAL_MIN_ACTIVE_SAMPLES,
    VOICE_CAL_HIGH_CONFIDENCE_SAMPLES: VOICE_CAL_HIGH_CONFIDENCE_SAMPLES,
    VOICE_CAL_BASE_PITCH_TOLERANCE_ST: VOICE_CAL_BASE_PITCH_TOLERANCE_ST,
    VOICE_CAL_BASE_MPS_BOUNDARY: VOICE_CAL_BASE_MPS_BOUNDARY,
    VOICE_CAL_PITCH_TOL_MAX_ADJ_ST: VOICE_CAL_PITCH_TOL_MAX_ADJ_ST,
    VOICE_CAL_MPS_BOUNDARY_MAX_ADJ: VOICE_CAL_MPS_BOUNDARY_MAX_ADJ,
    VOICE_PROSODY_WINDOW_MIN: VOICE_PROSODY_WINDOW_MIN,
    VOICE_PROSODY_WINDOW_MAX: VOICE_PROSODY_WINDOW_MAX,
    VOICE_PROSODY_PAUSE_RATIO_MIN: VOICE_PROSODY_PAUSE_RATIO_MIN,
    VOICE_PROSODY_PAUSE_RATIO_MAX: VOICE_PROSODY_PAUSE_RATIO_MAX,
    VOICE_PROSODY_PITCH_RESET_MAX_ST: VOICE_PROSODY_PITCH_RESET_MAX_ST,
    VOICE_PROSODY_SCORE_WEIGHTS: VOICE_PROSODY_SCORE_WEIGHTS,
    VOICE_PROSODY_GRADE_THRESHOLDS: VOICE_PROSODY_GRADE_THRESHOLDS,
    SHADOW_POOL_ADAPTIVE_MIN_SLOTS: SHADOW_POOL_ADAPTIVE_MIN_SLOTS,
    SHADOW_POOL_ADAPTIVE_MAX_SLOTS: SHADOW_POOL_ADAPTIVE_MAX_SLOTS,
  };
  try { global.__JP_MEDIA_PLAYER__ = API; } catch (_) {}
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
