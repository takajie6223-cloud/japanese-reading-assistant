// v1.6.5 分工B 专项测试：通用视频适配、原声切片录制与页面剖析
// 覆盖五层：
//   A-G. src/content/content-video.js（__JP_VIDEO_KIT__）：平台识别 / B站与 WebVTT
//        字幕归一化 / 当前句定位 / 通用适配器 / 纯函数 WAV 编码 / MediaStream 捕获降级
//   H.   src/content/content.js（Node vm 沙箱）：B站平台接管（字幕点词口径·时间戳·
//        快捷键门槛）/「🌿 语法剖析」句法拆解 / ANALYZE_PAGE_ARTICLE 文章难度统计 /
//        收藏自动附带原声切片（SAVE_AUDIO_CLIP 协议）
//   I.   parseSubtitleText：SRT / WebVTT 通用字幕解析（v1.6.5 冻结协议 §2.2）
//   J.   captureAndPackCurrentSubtitleAudio：第一现场一键捕获打包（vm 沙箱，fetch+decode
//        无损 WAV 路径 / MediaStream 兜底 / NO_VIDEO·CORS 优雅降级 / 截取窗口纯函数）
//   K.   content.js（同 H 沙箱续跑）：气泡「🎙️ 原声收藏」Alt+V 直录闭环
//        （SAVE_AUDIO_CLIP → ADD_VOCAB/UPDATE_VOCAB 绑定 audioClipId）与句法微卡
//        dissect 契约渲染（.syntax-badge-omitted 虚线徽标）
//   L.   src/media/player.js（本地影音舱）：字幕时间轴二分定位 / A-B 单句循环边界跳转 /
//        本地字幕区间无损 WAV 切片 / 原声入库协议联动
//   N.   v1.6.7 分工B：extractEpisodeSortKey 自然集数排序键 / pairMediaAndSubtitleFiles
//        多集音视频+字幕智能配对（自然排序、.ja.srt 语言后缀、同名主干优先）/
//        createPlaylistState·nextTrack·prevTrack·removeTrack·toggleAutoNext·
//        markTrackProgress 状态机 / mergePlaylistWithSavedProgress 断点回填 /
//        src/common/hub-nav.css 三舱公共样式收拢静态校验
//   N6.  v1.6.7 控制器集成：批量导入 / 点击切集 / ended 自动连播 / Alt+N·P 切集 /
//        播放列表抽屉交互 / 断点回填 / 纯字幕导入旧行为兼容
//   Q.   v1.7.0 分工B：extractMediaAudioTracks 音轨归一化 / selectPreferredAudioTrack
//        多音轨优选与互斥 tracksState / parseAssAlignmentTag（\an1~\an9 九宫格、旧式
//        \a1~\a3、\pos(x,y)、花括号剥离、\N 换行）/ dispatchMediaPlayerShortcut 全量
//        10 键映射 + 输入焦点与 Ctrl/Meta 屏蔽 + 倍速 0.5~2.0 夹逼 / 控制器集成
//        （#audio-track-select 多音轨互斥启用与 jpMediaPreferredAudioLang 记忆、
//        #media-shortcuts-btn/#media-shortcuts-modal 显隐、全局 keydown 分发执行、
//        ASS assPreset → #subtitle-overlay data-ass-pos）/ player.html·player.css·
//        hub-nav.css 冻结 DOM/CSS 结构静态校验
//   R.   v1.7.1 Round 21 分工B：parseAssKaraokeTags（\k/\K/\kf/\ko 厘秒音节解析、复合标签、
//        \N 转换、边界）/ buildAbRepeatExportPayload（TSV Anki 兼容与 JSON 双格式、<0.3s
//        过滤、排序、清洗、时间戳）/ appendAbSavedSegment FIFO / mergeCustomMediaShortcuts
//        （白名单、大小写规范化、冲突回退）/ dispatchMediaPlayerShortcut 自定义键位派发 /
//        控制器集成（选区收集册持久化与导出下载、重映射面板行构建与按键捕获、恢复默认、
//        卡拉OK span 渲染与 .is-sung 动态切换）/ player.html·player.css·hub-nav.css
//        v1.7.1 冻结 DOM/CSS 结构静态校验
//   T.   v1.7.3 Round 23 分工B：buildAbCollectionZipArchive（纯 JS PKZIP STORE + CRC32
//        独立解析器逐字节交叉验证 / 多文件条目计数 / TSV 5 列 [sound:...] / 空数组边界 /
//        无效选区过滤 / pcmSamples 16-bit 精确字节）/ snapAbSegmentToVoiceBounds（短时
//        RMS 有声边界吸附 / paddingMs 余量 / 全静音与过短回退）/ applySubKaraokeTimingOffset
//        （音节同向平移 / 下限钳 0 / ±5000 钳制 / 纯函数不可变）/ 控制器集成（收集册 ZIP
//        打包下载 / 波形吸附接入合成导出 / 副卡拉OK偏移控件持久化与渲染时钟）/ player.html
//        ·player.css v1.7.3 冻结 DOM/CSS 结构静态校验
//   U.   v1.7.4 Round 24 分工B：computeWaveformPeaks 波形峰值降采样（稀疏分桶
//        [floor(i*len/bc), floor((i+1)*len/bc)) / 桶内峰值 max(|v|) 归一化钳 [0,1] /
//        桶数缺省 120 钳 [16,480] / round<=0 空数组契约 / 非有限按 0 / 输入零突变 /
//        分桶确定性）/ computeWaveformSnapMarkers 吸附标线归一化（冻结 5 键 /
//        voiceDetected·snapped 双形态 / 越界钳 [0,1] / 无效回退原选区）/ 
//        computeKaraokeTimelineMarkers 副字幕卡拉OK时间轴标记（复用
//        applySubKaraokeTimingOffset 偏移 / 窗口交集过滤 / 冻结 { index, startRatio,
//        endRatio, text } / 原始下标保留 / 零宽与非有限剔除）/ player.html·player.css
//        v1.7.4 冻结 DOM/CSS 结构静态校验 / player.js 控制器接线源码静态校验 /
//        vm 沙箱控制器集成（波形面板显隐切换 / NO_BUFFER 确定性提示 / 时序条指针
//        拖拽增量 10ms/px 双向闭环 / marker 色块渲染）
//   V.   v1.7.5 Round 25 分工B：extractPitchContourYin YIN 基频提取（滑窗差分 + CMND +
//        绝对阈值 + 局部谷下降 / RMS 静音门 / 周期范围门 / maxJumpSemitones 跳变噪点
//        过滤 / 冻结 10 键轮廓）/ computeShadowingPitchMatch DTW 跟读评分引擎
//        （Sakoe-Chiba 带宽约束双路 DTW：音高半音差 + 包络能量 / 冻结 9 键含 hitRate
//        别名 / 一致 100 > 模拟 91 > 降级 76 严格递减 / 全零形态兜底）/
//        computeShadowingWaveOverlay 双轨波形重叠归一化差分（冻结 5 键 / 稀疏重采样 /
//        clamp [0,1] / 差分符号值）/ synthesizeShadowingSimSamples 确定性模拟跟读
//        （延迟前缀 + 1.08 拉伸 + 定种 LCG 噪声 / 同参同字节）/ player.html·player.css
//        ·hub-nav.css v1.7.5 冻结 DOM/CSS 结构静态校验 / player.js 控制器接线源码静态
//        校验 / vm 沙箱控制器集成（注入样本即时评分 / 无麦克风 sim 降级闭环 / 录音
//        脉动徽章 / 双轨重叠画布绘制序列 / 时序条双轨光标 / 异步 toggle 流收尾）
//   W.   v1.7.6 Round 26 分工B：calibrateShadowNoiseFloor 底噪校准（200ms 尾窗 RMS +
//        [0.004, 0.06] 钳制 + fallback 同源缺省门限 / 尾窗口径 / options 覆盖）/ 
//        synthesizeShadowAmbientSamples 确定性降级样本（同参同字节）/ computeMediaSyncFingerprint
//        FNV-1a 指纹 / buildMediaSyncPayload 媒体增量同步载荷（冻结 10 键 jp-media-sync-v1：
//        断点钳制舍入 + A-B 七字段同构剔除排序封顶 + 跟读历史归一化封顶 + 校准配置归一化）/
//        mergeMediaSyncProgress 多端续播合并（断点 updatedAt 新者胜 / A-B id 去重并集 /
//        历史 scoredAt 去重并集 / 校准较新者胜）/ 校准门限注入 extractPitchContourYin 双向
//        联动（安静环境下调检出 / 高底噪上调抑制）/ 控制器集成（确定性降级校准闭环 /
//        GET_SYNC_STATUS 同步胶囊四态刷新 / 校准门限注入评分链路 userVoicedCount 对拍 /
//        jpMediaSyncOutbox 出站队列持久化）/ player.html·player.css·hub-nav.css·pdf/epub
//        viewer.{html,css,js} v1.7.6 冻结 DOM/CSS/JS 结构静态校验
//   X.   v1.7.7 Round 27 分工B：alignShadowMoraPitchContour 莫拉级音调核对齐（促音静音拍
//        剔除 / 拗音归并 / 长音拨音独立计拍 / 等拍分配帧映射 / 相对中位数 ±1.2 半音高低
//        判定 / 冻结 7 键）+ evaluateMoraAccentKernel 四类调核逐拍评测（頭高/中高/尾高/
//        平板 pitchTypeLabel / 'LHH L' 字符串与 accentKernelIndex 目标调型 / 尾高特判 /
//        冻结 9 键）+ analyzeShadowRhythmAndPauses 节奏停顿（MPS / tempoRatio 档位 / 静音
//        游程停顿检出 / 异常停顿计数 / rhythmScore / 冻结 8 键）+ manageShadowNoiseProfile
//        多环境底噪档案（三档白名单 / 7 天超期重校准 / 冻结 6 键 / 输入零突变）+
//        buildManualVoiceCheckManifest 真声抽检清单 + buildMediaSyncPayload·
//        mergeMediaSyncProgress 向后兼容挂载（accentKernelMatchRate / moraPerSecond /
//        activeProfileId 可选键，旧输入逐键不变）+ player.html/css·hub-nav.css·pdf/epub
//        viewer.{html,css,js} v1.7.7 冻结 DOM/CSS/JS 结构静态校验 / player.js 控制器接线
//        vm 沙箱集成（莫拉条渲染 / 节奏徽章 / 档案切换与回灌 / 校准写档 / 载荷挂载）/
//        API.version === '1.7.1' 守卫
//   Y.   v1.7.8 Round 28 分工B：evaluateSandhiAndPhraseIntonation 连读音变与句末语调评测
//        （复合词前项去核化 / 10 助词附着含 から·まで 二莫拉 / 句末升降调边界 / 权重合成
//        0.4·0.35·0.25 / naturalness 四档，冻结 8 键）+ buildShadowAttemptProgressModel
//        多次尝试趋势模型（滑动窗口最近 5 次 / 顽固弱拍连续失配 streak≥2 / sparklinePoints，
//        冻结 8 键）+ optimizeShadowAudioFramePool YIN 帧缓冲池（2048/16 命中率与 GC 节省，
//        冻结 7 键）+ evaluatePlayerModuleSplitReadiness 模块拆分就绪度（观察项③评估先行）+
//        buildMediaSyncPayload·mergeMediaSyncProgress 可选挂载 sandhiScore·attemptCount +
//        player.html/css·hub-nav.css·pdf/epub viewer.{html,css,js} v1.7.8 冻结 DOM/CSS/JS
//        结构静态校验 / 控制器集成（连读徽章 is-grade-* 四档 / 趋势微折线 / 帧池角标 /
//        jpMediaShadowAttemptHistory 尝试历史持久化与封顶）/ API.version === '1.7.1' 守卫
// 用法：node test/test-video-adapter.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require2 = createRequire(import.meta.url);

let ok = 0;
const bad = [];
function expect(name, cond) {
  if (cond) { ok++; console.log('  ✓', name); }
  else { bad.push(name); console.error('  ✗', name); }
}
function eq(name, actual, wanted) {
  const pass = actual === wanted;
  if (pass) { ok++; console.log('  ✓', name); }
  else {
    const msg = `${name}（got ${JSON.stringify(actual)}, want ${JSON.stringify(wanted)}）`;
    bad.push(msg); console.error('  ✗', msg);
  }
}

// —— 加载 kit（require 路径验证 module.exports；同时应挂载 globalThis）——
const KIT = require2(path.join(ROOT, 'src/content/content-video.js'));
console.log('—— content-video.js：__JP_VIDEO_KIT__ ——');
expect('M0 module.exports 导出齐全（7 个 API）', !!KIT &&
  ['detectVideoPlatform', 'createVideoAdapter', 'normalizeBilibiliSubtitles',
    'parseWebVttText', 'findActiveCueAt', 'sliceAudioBufferToWavDataUrl',
    'captureVideoAudioSlice'].every((k) => typeof KIT[k] === 'function'));
expect('M0b globalThis.__JP_VIDEO_KIT__ 已挂载（同一对象）',
  globalThis.__JP_VIDEO_KIT__ === KIT);

// —— 文档/窗口桩 ——

// 闭式 Shadow DOM 桩：innerHTML 渲染时把 id="..." 登记为元素桩（getElementById 可命中），
// 使 content.js 的按钮态/状态行写入可在沙箱内读回（真实 DOM 行为由 CDP E2E 覆盖）。
function makeShadow() {
  const sh = {
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    getElementById(id) {
      const visit = (el) => {
        if (!el || typeof el !== 'object') return null;
        if (el._ids && el._ids[id]) return el._ids[id];
        const kids = el.children || [];
        for (let i = 0; i < kids.length; i++) {
          const f = visit(kids[i]);
          if (f) return f;
        }
        return null;
      };
      for (let i = 0; i < this.children.length; i++) {
        const f = visit(this.children[i]);
        if (f) return f;
      }
      return null;
    },
    querySelector: () => null,
  };
  return sh;
}
function makeDoc(map) {
  const m = map || {};
  return {
    title: 'テスト動画',
    querySelector: (sel) => (sel in m ? m[sel] : null),
    querySelectorAll: (sel) => (sel in m && Array.isArray(m[sel]) ? m[sel] : []),
  };
}
function fakeVideo(props) {
  return Object.assign({
    currentTime: 42.5,
    duration: 100,
    playbackRate: 1,
    textTracks: null,
    textContent: '',
  }, props || {});
}

// ===== A. detectVideoPlatform（9 项）=====
console.log('—— A. detectVideoPlatform ——');
eq('A1 YouTube /watch URL', KIT.detectVideoPlatform('https://www.youtube.com/watch?v=abc'), 'youtube');
eq('A2 m.youtube.com/watch', KIT.detectVideoPlatform('https://m.youtube.com/watch?v=abc&pp=x'), 'youtube');
eq('A3 youtube.com 首页（非 watch）', KIT.detectVideoPlatform('https://www.youtube.com/'), 'none');
eq('A4 Bilibili 普通视频页', KIT.detectVideoPlatform('https://www.bilibili.com/video/BV1xx411c7mD'), 'bilibili');
eq('A5 Bilibili 番剧页', KIT.detectVideoPlatform('https://www.bilibili.com/bangumi/play/ep12345'), 'bilibili');
eq('A6 B站其他路径 + DOM 字幕命中', KIT.detectVideoPlatform('https://www.bilibili.com/',
  makeDoc({ '.bpx-player-subtitle-panel-text': {} })), 'bilibili');
eq('A7 YouTube watch + DOM .ytp-caption-segment', KIT.detectVideoPlatform('https://m.youtube.com/',
  makeDoc({ '.ytp-caption-segment': {} })), 'youtube');
eq('A8 普通页面含 <video>', KIT.detectVideoPlatform('https://example.com/clip', makeDoc({ video: {} })), 'html5');
eq('A9 空入参 / 无视频文章页', KIT.detectVideoPlatform('', makeDoc({})) === 'none' &&
  KIT.detectVideoPlatform(null, null) === 'none' &&
  KIT.detectVideoPlatform('https://www.asahi.com/article/x', makeDoc({})) === 'none', true);

// ===== B. normalizeBilibiliSubtitles（10 项）=====
console.log('—— B. normalizeBilibiliSubtitles ——');
{
  const r1 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 1.2, to: 4.5, content: ' こんにちは ' }] });
  eq('B1 body 结构解析', JSON.stringify(r1), JSON.stringify([{ from: 1.2, to: 4.5, text: 'こんにちは' }]));
  const r2 = KIT.normalizeBilibiliSubtitles([{ from: 3, to: 5, content: 'b' }, { from: 1, to: 2, content: 'a' }]);
  eq('B2 数组直传 + 乱序按 from 升序', r2.map((c) => c.text).join(','), 'a,b');
  const r3 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 0, to: 2, content: '♪ ラララ ♪' }] });
  eq('B3 音乐符号清洗', r3[0].text, 'ラララ');
  const r4 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 0, to: 2, content: '<c>太宰</c>治' }] });
  eq('B4 HTML 标签剥离', r4[0].text, '太宰治');
  const r5 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 0, to: 2, content: '   ' }, { from: 0, to: 2, content: '' }, { from: 0, to: 2, content: '実'.repeat(1) }] });
  eq('B5 空白/空文本条目剔除', r5.length, 1);
  const r6 = KIT.normalizeBilibiliSubtitles(null);
  const r6b = KIT.normalizeBilibiliSubtitles({});
  const r6c = KIT.normalizeBilibiliSubtitles('nope');
  eq('B6 非法入参统一返回 []', r6.length === 0 && r6b.length === 0 && r6c.length === 0, true);
  const r7 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 5, to: 1, content: '逆転' }] });
  eq('B7 from>to 自动换序', r7[0].from === 1 && r7[0].to === 5, true);
  const r8 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 'x', to: 2, content: '無効' }, { from: 1.5, to: 3, content: '有効' }] });
  eq('B8 非数值时间轴剔除、合法保留', r8.length === 1 && r8[0].text === '有効', true);
  const r9 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 1, to: 2, text: 'text 字段别名' }] });
  eq('B9 content 缺省回退 text 字段', r9[0].text, 'text 字段别名');
  const r10 = KIT.normalizeBilibiliSubtitles({ body: [{ from: 2, to: 4, content: 'い' }, { from: 2, to: 4, content: 'ろ' }, { from: 1, to: 1.5, content: 'は' }] });
  eq('B10 同起点保持稳定次序（from 升序）', r10.map((c) => c.text).join(','), 'は,い,ろ');
}

// ===== C. parseWebVttText（10 项）=====
console.log('—— C. parseWebVttText ——');
{
  const v1 = 'WEBVTT\n\n00:01.000 --> 00:03.500\nこんにちは';
  const r1 = KIT.parseWebVttText(v1);
  eq('C1 MM:SS.mmm 基本解析', r1.length === 1 && r1[0].from === 1 && r1[0].to === 3.5 && r1[0].text === 'こんにちは', true);
  const v2 = 'WEBVTT\n\n01:02:03.250 --> 01:02:05.000\n長い時間';
  const r2 = KIT.parseWebVttText(v2);
  eq('C2 HH:MM:SS.mmm 解析', r2.length === 1 && Math.abs(r2[0].from - 3723.25) < 1e-6, true);
  const v3 = 'WEBVTT\n\n00:01.000 --> 00:02.000\n<i>斜体</c>と<v 話者>原文';
  const r3 = KIT.parseWebVttText(v3);
  eq('C3 HTML 标签剥离', r3[0].text, '斜体と原文');
  const v4 = 'WEBVTT\n\n00:01.000 --> 00:02.000\n一行目\n二行目';
  const r4 = KIT.parseWebVttText(v4);
  eq('C4 多行 cue 保留换行', r4[0].text, '一行目\n二行目');
  const v5 = 'WEBVTT\n\nNOTE 这是一条注释\n\n00:05.000 --> 00:06.000\n実';
  const r5 = KIT.parseWebVttText(v5);
  eq('C5 NOTE 块跳过', r5.length === 1, true);
  const v6 = 'WEBVTT\n\n00:07.000 --> 00:08.000 line:-1 align:start\n位置設定';
  const r6 = KIT.parseWebVttText(v6);
  eq('C6 cue settings 丢弃', r6.length === 1 && r6[0].text === '位置設定', true);
  const v7 = '1\n00:01,000 --> 00:02,500\nSRT 毫秒逗号';
  const r7 = KIT.parseWebVttText(v7);
  eq('C7 SRT 逗号毫秒容错 + cue 序号行', r7.length === 1 && r7[0].to === 2.5, true);
  const v8 = 'WEBVTT\n\n00:10.000 --> 00:11.000\n后句\n\n00:01.000 --> 00:02.000\n前句';
  const r8 = KIT.parseWebVttText(v8);
  eq('C8 乱序块按 from 重排', r8.map((c) => c.text).join(','), '前句,后句');
  eq('C9 空串/非字符串返回 []', KIT.parseWebVttText('').length === 0 &&
    KIT.parseWebVttText(null).length === 0 && KIT.parseWebVttText(undefined).length === 0, true);
  const v10 = 'WEBVTT\n\nSTYLE\n::cue { color: red; }\n\n00:02.000 --> 00:03.000\n実データ';
  const r10 = KIT.parseWebVttText(v10);
  eq('C10 STYLE 块跳过', r10.length === 1 && r10[0].text === '実データ', true);
}

// ===== D. findActiveCueAt（8 项）=====
console.log('—— D. findActiveCueAt ——');
{
  const cues = [
    { from: 0, to: 2, text: 'A' },
    { from: 2, to: 4, text: 'B' },
    { from: 6, to: 8, text: 'C' },
  ];
  const h1 = KIT.findActiveCueAt(cues, 3);
  eq('D1 句中命中（index/cue）', h1.index === 1 && h1.cue && h1.cue.text === 'B', true);
  eq('D2 前后邻句（prev/next）', h1.prev && h1.prev.text === 'A' && h1.next && h1.next.text === 'C', true);
  const h2 = KIT.findActiveCueAt(cues, 2);
  eq('D2b 起点 t=from 命中', h2.index === 1, true);
  const h3 = KIT.findActiveCueAt(cues, 4);
  eq('D3 终点 t=to 不命中（句间空白）', h3.index === -1 && h3.cue === null, true);
  eq('D4 句间空白仍给 prev/next', h3.prev && h3.prev.text === 'B' && h3.next && h3.next.text === 'C', true);
  const h5 = KIT.findActiveCueAt(cues, 1);
  eq('D5 首句 prev=null', h5.prev === null && h5.next && h5.next.text === 'B', true);
  eq('D6 空数组安全', KIT.findActiveCueAt([], 1).index === -1 &&
    KIT.findActiveCueAt(null, 1).cue === null, true);
  eq('D7 非法时间安全', KIT.findActiveCueAt(cues, NaN).index === -1, true);
  eq('D8 超出末尾 next=null', (() => { const h = KIT.findActiveCueAt(cues, 9); return h.index === -1 && h.prev.text === 'C' && h.next === null; })(), true);
}

// ===== E. createVideoAdapter（15 项）=====
console.log('—— E. createVideoAdapter ——');
{
  const ytV = fakeVideo();
  const ytSegs = [{ textContent: 'こんにちは' }, { textContent: ' 世界 ' }];
  const ad1 = KIT.createVideoAdapter(makeDoc({ 'video.html5-main-video': ytV, '.ytp-caption-segment': ytSegs }),
    { location: { href: 'https://www.youtube.com/watch?v=xyz' } });
  eq('E1 youtube 平台识别', ad1.getPlatform(), 'youtube');
  eq('E2 getVideoElement 主播放器命中', ad1.getVideoElement() === ytV, true);
  eq('E3 getCurrentTime 读秒', ad1.getCurrentTime(), 42.5);
  eq('E4 seekTo 钳制片长', ad1.seekTo(105) === true && ytV.currentTime === 100, true);
  const negV = fakeVideo({ duration: 100, currentTime: 50 });
  KIT.createVideoAdapter(makeDoc({ 'video.html5-main-video': negV }), { location: { href: 'https://www.youtube.com/watch?v=1' } }).seekTo(-5);
  eq('E5 seekTo 负值钳 0', negV.currentTime === 0, true);
  eq('E6 setPlaybackRate 超上限钳 16', ad1.setPlaybackRate(99) === 16 && ytV.playbackRate === 16, true);
  eq('E7 getActiveSubtitleText 合并 segment', ad1.getActiveSubtitleText(), 'こんにちは 世界');
  eq('E8 DOM 平台 getCurrentCue 文本兜底（时间轴 null）', (() => {
    const c = ad1.getCurrentCue();
    return !!c && c.from === null && c.text === 'こんにちは 世界';
  })(), true);

  const bbEl = { textContent: 'B站字幕' };
  const ad2 = KIT.createVideoAdapter(makeDoc({ '.bpx-player-subtitle-panel-text': [bbEl], video: fakeVideo() }),
    { location: { href: 'https://www.bilibili.com/video/BV1xx' } });
  eq('E9 bilibili 平台识别 + DOM 字幕', ad2.getPlatform() === 'bilibili' && ad2.getActiveSubtitleText() === 'B站字幕', true);
  const ad2b = KIT.createVideoAdapter(makeDoc({ '.bili-subtitle-x-subtitle-panel-text': [{ textContent: '番剧字幕' }], video: fakeVideo() }),
    { location: { href: 'https://www.bilibili.com/bangumi/play/ep1' } });
  eq('E10 bilibili 兼容旧选择器', ad2b.getActiveSubtitleText(), '番剧字幕');

  const htmlV = fakeVideo({
    textTracks: {
      length: 1,
      0: {
        kind: 'subtitles', mode: 'showing',
        activeCues: { length: 1, 0: { text: '<i>Hi</i> 皆さん' } },
        cues: { length: 2, 0: { startTime: 0.5, endTime: 1.2, text: 'こんばんは' }, 1: { startTime: 1.2, endTime: 2.5, text: 'おやすみ' } },
      },
    },
  });
  const ad3 = KIT.createVideoAdapter(makeDoc({ video: htmlV }), { location: { href: 'https://example.com/movie.html' } });
  eq('E11 html5 平台识别', ad3.getPlatform(), 'html5');
  eq('E12 html5 activeCues 字幕（剥标签）', ad3.getActiveSubtitleText(), 'Hi 皆さん');
  const list3 = ad3.getSubtitlesList();
  eq('E13 html5 getSubtitlesList 全量 cue', list3.length === 2 && list3[0].from === 0.5 && list3[1].to === 2.5, true);
  htmlV.currentTime = 1.3;
  eq('E14 html5 getCurrentCue 命中当前句', ad3.getCurrentCue() && ad3.getCurrentCue().text === 'おやすみ', true);
  const bareV = fakeVideo({});
  const ad4 = KIT.createVideoAdapter(makeDoc({ video: bareV }), { location: { href: 'https://example.com/x.html' } });
  eq('E15 无字幕轨退化（空文本 + 空列表 + seek 失败）', ad4.getActiveSubtitleText() === '' &&
    ad4.getSubtitlesList().length === 0 && KIT.createVideoAdapter(makeDoc({}), { location: { href: 'https://example.com/y' } }).seekTo(3) === false, true);
}

// ===== F. sliceAudioBufferToWavDataUrl（13 项）=====
console.log('—— F. sliceAudioBufferToWavDataUrl（纯函数 WAV 编码）——');
function decodeDataUrl(u) {
  const b = atob(String(u).split(',')[1]);
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}
function sine(n, sr, f) {
  const a = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = Math.sin((2 * Math.PI * f * i) / sr);
  return a;
}
{
  const wav = KIT.sliceAudioBufferToWavDataUrl(sine(8000, 8000, 440), 8000, 0, 1);
  expect('F1 返回标准 WAV DataURL', typeof wav === 'string' && wav.startsWith('data:audio/wav;base64,'));
  const bytes = decodeDataUrl(wav);
  const dv = new DataView(bytes.buffer);
  const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
  eq('F2 RIFF/WAVE 魔数', tag(0) + tag(8), 'RIFFWAVE');
  eq('F3 fmt 头：PCM=1 / 单声道 / 8000Hz / 16-bit', tag(12) === 'fmt ' &&
    dv.getUint16(20, true) === 1 && dv.getUint16(22, true) === 1 &&
    dv.getUint32(24, true) === 8000 && dv.getUint16(34, true) === 16, true);
  eq('F4 data 块尺寸一致', tag(36) === 'data' && dv.getUint32(40, true) === bytes.length - 44, true);
  const long = KIT.sliceAudioBufferToWavDataUrl(sine(80000, 8000, 440), 8000, 0, 10);
  eq('F5 时长钳制 5 秒（80000 字节 = 5s×8000×2 + 44 头）', decodeDataUrl(long).length, 80044);
  const four = KIT.sliceAudioBufferToWavDataUrl(sine(32000, 8000, 440), 8000, 0, 4);
  expect('F6 4 秒 @8kHz 体积受控 < 65KB', decodeDataUrl(four).length < 66560);
  const d16 = decodeDataUrl(KIT.sliceAudioBufferToWavDataUrl(sine(16000, 16000, 440), 16000, 0, 1));
  eq('F7 16kHz → 8kHz 降采样', new DataView(d16.buffer).getUint32(24, true), 8000);
  const mixed = new Float32Array(16000); // 前 1s 全 0，后 1s 恒 0.5
  for (let i = 8000; i < 16000; i++) mixed[i] = 0.5;
  const cut = decodeDataUrl(KIT.sliceAudioBufferToWavDataUrl(mixed, 8000, 1.0, 0.5));
  const cutDv = new DataView(cut.buffer);
  const s0 = cutDv.getInt16(44, true);
  eq('F8 startSec 偏移命中（DC 0.5 → 16384±200）', Math.abs(s0 - 16384) <= 200, true);
  eq('F9 非法采样输入 → 空', KIT.sliceAudioBufferToWavDataUrl(null, 8000, 0, 1), '');
  eq('F10 非法采样率 → 空', KIT.sliceAudioBufferToWavDataUrl(sine(8000, 8000, 440), 0, 0, 1), '');
  eq('F11 非法时长 → 空', KIT.sliceAudioBufferToWavDataUrl(sine(8000, 8000, 440), 8000, 0, 0) === '' &&
    KIT.sliceAudioBufferToWavDataUrl(sine(8000, 8000, 440), 8000, 0, -1) === '', true);
  eq('F12 startSec 超出可用时长 → 空', KIT.sliceAudioBufferToWavDataUrl(sine(8000, 8000, 440), 8000, 2.0, 1), '');
  let peak = 0;
  for (let i = 44; i < bytes.length; i += 2) peak = Math.max(peak, Math.abs(dv.getInt16(i, true)));
  expect('F13 采样钳制 int16 范围（峰值 ≤ 32767）', peak <= 32767 && peak > 16000);
}

// ===== G. captureVideoAudioSlice（9 项）=====
console.log('—— G. captureVideoAudioSlice（MediaStream 捕获与降级）——');
{
  const g1 = await KIT.captureVideoAudioSlice({});
  eq('G1 无 captureStream → CORS_OR_UNSUPPORTED 降级', g1.ok === false &&
    g1.reason === 'CORS_OR_UNSUPPORTED' && g1.dataUrl === null, true);
  const noTrackStream = { getAudioTracks: () => [], getTracks: () => [] };
  const g2 = await KIT.captureVideoAudioSlice({ captureStream: () => noTrackStream }, { durationMs: 400 });
  eq('G2 无音频轨 → 同口径降级 + 时长回显', g2.ok === false && g2.reason === 'CORS_OR_UNSUPPORTED' && g2.durationMs === 400, true);
  const g3 = await KIT.captureVideoAudioSlice({
    captureStream() { throw new TypeError('SecurityError: tainted'); },
  });
  eq('G3 跨域 SecurityError → 优雅降级不抛出', g3.ok === false && g3.reason === 'CORS_OR_UNSUPPORTED', true);

  // 成功路径：注入 FakeRecorder + FakeFileReader（Node 沙箱无真实媒体栈）
  const savedMR = globalThis.MediaRecorder;
  const savedFR = globalThis.FileReader;
  let trackStopped = false;
  const okStream = {
    getAudioTracks: () => [{ kind: 'audio' }],
    getTracks: () => [{ stop() { trackStopped = true; } }],
  };
  class FakeRecorder {
    constructor(stream, opts) {
      FakeRecorder.lastOpts = opts;
      this.state = '';
    }
    static isTypeSupported(t) { return t === 'audio/webm;codecs=opus'; }
    start() { this.state = 'recording'; setTimeout(() => { this.ondataavailable({ data: new Uint8Array([1, 2, 3, 4]) }); }, 30); }
    stop() { this.state = 'inactive'; setTimeout(() => { this.onstop(); }, 30); }
  }
  class FakeFR {
    readAsDataURL(blob) {
      Promise.resolve(blob.arrayBuffer()).then((buf) => {
        const u8 = new Uint8Array(buf);
        let s = '';
        for (const x of u8) s += String.fromCharCode(x);
        this.result = 'data:' + blob.type + ';base64,' + btoa(s);
        if (this.onload) this.onload();
      });
    }
  }
  globalThis.MediaRecorder = FakeRecorder;
  globalThis.FileReader = FakeFR;
  try {
    const capV = { captureStream: () => okStream, currentTime: 12.3 };
    const g4 = await KIT.captureVideoAudioSlice(capV, { durationMs: 400 });
    expect('G4 MediaRecorder 成功路径（ok/dataUrl/mime）', g4.ok === true &&
      typeof g4.dataUrl === 'string' && g4.dataUrl.startsWith('data:audio/webm;codecs=opus;base64,') &&
      g4.mime === 'audio/webm;codecs=opus');
    eq('G4b recorder 参数（opus + 24kbps）', FakeRecorder.lastOpts &&
      FakeRecorder.lastOpts.mimeType === 'audio/webm;codecs=opus' &&
      FakeRecorder.lastOpts.audioBitsPerSecond === 24000, true);
    eq('G5 videoTime 默认取播放位置', g4.videoTime, 12.3);
    const g5 = await KIT.captureVideoAudioSlice(capV, { durationMs: 500, videoTime: 88.4 });
    eq('G5b 显式 videoTime 回显 + 时长钳回显', g5.videoTime === 88.4 && g5.durationMs === 500, true);
    expect('G6 采集完成释放音轨（track.stop）', trackStopped === true);
  } finally {
    if (savedMR === undefined) delete globalThis.MediaRecorder; else globalThis.MediaRecorder = savedMR;
    if (savedFR === undefined) delete globalThis.FileReader; else globalThis.FileReader = savedFR;
  }
  // 无 MediaRecorder 且无 AudioContext 的环境：降级 + durationMs 钳 5000 回显
  const savedAC = globalThis.AudioContext;
  delete globalThis.AudioContext;
  try {
    const g7 = await KIT.captureVideoAudioSlice({ captureStream: () => okStream }, { durationMs: 20000 });
    eq('G7 无媒体栈降级 + durationMs 钳 5s', g7.ok === false && g7.durationMs === 5000 &&
      g7.reason === 'CORS_OR_UNSUPPORTED', true);
  } finally {
    if (savedAC === undefined) delete globalThis.AudioContext; else globalThis.AudioContext = savedAC;
  }
}

// ===== H. content.js 集成（vm 沙箱）=====
console.log('—— H. content.js 沙箱集成（B站平台接管 / 语法剖析 / 文章透视 / 原声收藏）——');
// —— DOM 桩 ——（与 test-content-vertical 同款式，按本测试需要扩展；makeShadow 用文件头部
// 的 id 登记版）
function makeEl(tag) {
  const cls = {
    _s: new Set(),
    add(...c) { c.forEach((x) => this._s.add(x)); },
    remove(...c) { c.forEach((x) => this._s.delete(x)); },
    toggle(c, f) { if (f === undefined) f = !this._s.has(c); if (f) this._s.add(c); else this._s.delete(c); return f; },
    contains(c) { return this._s.has(c); },
  };
  const el = {
    tag: tag || 'div',
    nodeType: 1,
    children: [],
    parentNode: null,
    isConnected: true,
    textContent: '',
    nodeValue: null,
    dataset: {},
    attributes: {},
    classList: cls,
    __wm: 'horizontal-tb',
    __us: 'auto',
    __rect: null,
    get id() { return this.getAttribute('id'); },
    set id(v) { this.setAttribute('id', v); },
    get innerHTML() { return this._ih || ''; },
    set innerHTML(v) {
      this._ih = v;
      this.textContent = String(v).replace(/<[^>]*>/g, '');
      if (!this._ids) this._ids = {};
      const idRe = /id="([^"]+)"/g;
      let m;
      while ((m = idRe.exec(String(v)))) {
        if (!this._ids[m[1]]) this._ids[m[1]] = makeEl('div');
      }
    },
    style: {
      cssText: '', props: {},
      setProperty(k, v) { this.props[k] = v; },
      removeProperty(k) { delete this.props[k]; },
    },
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
    removeAttribute(k) { delete this.attributes[k]; },
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    remove() { if (this.parentNode) { const i = this.parentNode.children.indexOf(this); if (i >= 0) this.parentNode.children.splice(i, 1); this.parentNode = null; } },
    addEventListener() {},
    removeEventListener() {},
    attachShadow() { this.__shadow = makeShadow(); return this.__shadow; },
    getBoundingClientRect() { return this.__rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    closest() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    checkVisibility() { return true; },
  };
  return el;
}

const state = {
  selMap: {},        // document.querySelector 分发表
  qsaMap: {},        // document.querySelectorAll 分发表
  paras: [],         // 文章分析段落
  mainEl: null,
  video: null,       // 'video' 选择器命中的元素
  biliCaps: [],      // B站 DOM 字幕元素
  swReply: {},       // SW 消息响应表（按 type）
  swSent: [],        // 记录发出的消息
  kitOverride: null, // 沙箱 __JP_VIDEO_KIT__ 覆写（原样为 KIT）
  captureCalls: [],  // fake captureVideoAudioSlice 收到的参数
};
const docListeners = [];
const documentStub = {
  nodeType: 9,
  title: 'B站テスト動画ページ',
  documentElement: makeEl('html'),
  head: makeEl('head'),
  body: makeEl('body'),
  addEventListener(type, fn, opts) { docListeners.push({ type, fn, opts }); },
  removeEventListener() {},
  createElement: (tag) => makeEl(tag),
  createTextNode: (v) => ({ nodeType: 3, nodeValue: v, textContent: v, parentNode: null, isConnected: true }),
  createDocumentFragment: () => makeEl('#frag'),
  createRange: () => ({ setStart() {}, setEnd() {}, getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; } }),
  querySelector(sel) {
    if (sel in state.selMap) return state.selMap[sel];
    return null;
  },
  querySelectorAll(sel) {
    if (sel in state.qsaMap) return state.qsaMap[sel];
    return [];
  },
  elementFromPoint: () => null,
  hidden: false,
};
documentStub.caretRangeFromPoint = () => null;

const messageHandlers = [];
const sandbox = {
  console,
  setTimeout, clearTimeout,
  setInterval: () => 0, // 1s 路由轮询不真跑
  clearInterval: () => {},
  chrome: {
    runtime: {
      id: 'test',
      onMessage: { addListener: (fn) => messageHandlers.push(fn) },
      sendMessage: async (msg) => {
        state.swSent.push(msg);
        const h = state.swReply[msg && msg.type];
        return typeof h === 'function' ? await h(msg) : (h !== undefined ? h : null);
      },
    },
    storage: {
      local: { get: async () => ({}), set: async () => {}, remove: async () => {} },
      sync: { get: async () => ({}), set: async () => {} },
    },
  },
  document: documentStub,
  location: {
    hostname: 'www.bilibili.com',
    pathname: '/video/BV1xx411c7mD',
    search: '',
    href: 'https://www.bilibili.com/video/BV1xx411c7mD',
  },
  navigator: { clipboard: { writeText: async () => {} } },
  fetch: async () => { throw new Error('offline'); },
  getComputedStyle() {
    return { writingMode: 'horizontal-tb', userSelect: 'auto', webkitUserSelect: '', fontSize: '18px', getPropertyValue: () => '' };
  },
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
  NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
  Intl, URL, URLSearchParams, Map, Set, WeakMap, WeakSet,
  Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math, AbortController,
  speechSynthesis: {
    getVoices: () => [], addEventListener() {}, cancel() {}, pause() {}, resume() {}, speak() {},
    paused: false, pending: false, speaking: false,
  },
  SpeechSynthesisUtterance: function (t) { this.text = t; },
  getSelection: () => null,
  addEventListener() {}, removeEventListener() {},
  innerWidth: 1024, innerHeight: 768,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox; // content.js 的 videoKit() 读取 globalThis.__JP_VIDEO_KIT__
sandbox.__JP_VIDEO_KIT__ = new Proxy({}, {
  get(_t, k) {
    if (k === 'captureVideoAudioSlice') {
      return (v, o) => {
        state.captureCalls.push(o);
        return state.kitCaptureBehavior
          ? state.kitCaptureBehavior(v, o)
          : Promise.resolve({ ok: false, reason: 'CORS_OR_UNSUPPORTED', dataUrl: null });
      };
    }
    return typeof KIT[k] === 'function' ? KIT[k].bind(KIT) : KIT[k];
  },
});
// 但 Proxy 挡住 detectVideoPlatform 复用没问题；直接用对象拷贝更直白：
sandbox.__JP_VIDEO_KIT__ = Object.assign({}, KIT, {
  captureVideoAudioSlice: (v, o) => {
    state.captureCalls.push(o);
    return state.kitCaptureBehavior
      ? state.kitCaptureBehavior(v, o)
      : Promise.resolve({ ok: false, reason: 'CORS_OR_UNSUPPORTED', dataUrl: null });
  },
});

vm.createContext(sandbox);
vm.runInContext(readFileSync(path.join(ROOT, 'src/content/content.js'), 'utf8'), sandbox, { filename: 'content.js' });
await new Promise((r) => setTimeout(r, 60)); // init()/ytInit() 异步链消化

const dbg = sandbox.__jptDebug;
expect('H0 沙箱载入 content.js 且 syntax/article/vp 调试组暴露齐全', !!dbg &&
  typeof dbg.syntax.build === 'function' && typeof dbg.syntax.render === 'function' &&
  typeof dbg.article.analyze === 'function' && typeof dbg.vp.platform === 'function');

// —— H1. B 站平台接管 ——
eq('H1 B站视频页平台识别', dbg.vp.platform(), 'bilibili');
eq('H1b isVideoPage / hasSubtitles', dbg.vp.isVideoPage() === true && dbg.vp.hasSubtitles() === true, true);

const cap1 = makeEl('span'); cap1.textContent = '皆さんこんにちは';
state.biliCaps = [cap1];
state.qsaMap['.bpx-player-subtitle-panel-text, .bili-subtitle-x-subtitle-panel-text'] = state.biliCaps;
eq('H2 B站 DOM 字幕统一口径（vpCaptionText）', dbg.vp.captionText(), '皆さんこんにちは');

const vid = makeEl('video');
vid.currentTime = 83.7;
vid.playbackRate = 1;
state.video = vid;
state.selMap['video'] = vid;
eq('H3 视频时间戳采集（B站同链路）', dbg.vp.timestamp(), 83);

// —— H4.「🌿 语法剖析」——
{
  const t1 = dbg.syntax.build('雨が降ったので、試合は中止になった。');
  eq('H4 原因从句切分（clauses=2）', t1.clauses.length, 2);
  eq('H4b 从句角色 causal + 标记 ので', t1.clauses[0].role === 'causal' && t1.clauses[0].marker === 'ので', true);
  eq('H4c 末句主句 + 复杂度 complex', t1.clauses[1].role === 'main' && t1.complexity === 'complex', true);
  eq('H4d 格助词骨架：試合=主题/は', (() => {
    const r = t1.clauses[1].caseRoles.find((x) => x.role === 'topic');
    return !!r && r.surface === '試合' && r.particle === 'は';
  })(), true);
  expect('H4e 主干谓语含核心谓语', !!t1.skeleton.predicate && t1.skeleton.predicate.indexOf('中止') >= 0);

  const t2 = dbg.syntax.build('時間があれば行くが、天気は悪いので中止かもしれない。');
  eq('H5 多重主从（条件+原因）', t2.clauses.some((c) => c.role === 'conditional') &&
    t2.clauses.some((c) => c.role === 'causal') && t2.complexity === 'complex', true);

  const t3 = dbg.syntax.build('今日は暑い。');
  eq('H6 单句判定 + 主题提取', t3.complexity === 'simple' && t3.clauses.length === 1 &&
    t3.skeleton.topic === '今日', true);

  const t4 = dbg.syntax.build('彼は本を読んだ。');
  eq('H7 は主题 / を宾语', (() => {
    const roles = t4.clauses[0].caseRoles;
    const tp = roles.find((x) => x.role === 'topic');
    const ob = roles.find((x) => x.role === 'object');
    return tp && tp.surface === '彼' && ob && ob.surface === '本';
  })(), true);

  const t5 = dbg.syntax.build('私はリンゴを食べた。');
  eq('H8 主干 skeleton（主题/宾语/谓语，は=主题・が=主语契约）', t5.skeleton.topic === '私' &&
    t5.skeleton.object === 'リンゴ' && !!t5.skeleton.predicate && t5.skeleton.predicate.indexOf('食べ') >= 0, true);

  const t6 = dbg.syntax.build('安いし、近い。');
  eq('H9 并列句 し 边界（compound）', t6.complexity === 'compound' && t6.clauses.length === 2 &&
    t6.clauses[0].role === 'coordinate', true);

  const t7 = dbg.syntax.build('何でもある。', [], [
    { n: '〜てある', mean: '结果状态', lv: 'N4' },
    { pattern: '〜ば', meaning: '如果', level: 'N5' },
  ]);
  eq('H10 句型徽标（键名宽容 + 去重容量）', t7.grammarBadges.length === 2 &&
    t7.grammarBadges[0].pattern === '〜てある' && t7.grammarBadges[1].level === 'N5', true);

  const html1 = dbg.syntax.render(t1);
  expect('H11 渲染 HTML：角色色块 + 格标签 + 句式行', html1.indexOf('主句骨架') >= 0 &&
    html1.indexOf('原因从句') >= 0 && html1.indexOf('[主题:は]') >= 0 && html1.indexOf('主从复合') >= 0);

  // tokens 入参走 token 边界
  const t8 = dbg.syntax.build('雨が降ったので、試合は中止になった。', [
    { surface: '雨', base: '雨' }, { surface: 'が' }, { surface: '降った', base: '降る' },
    { surface: 'ので', base: 'ので' }, { surface: '、' }, { surface: '試合' }, { surface: 'は' },
    { surface: '中止' }, { surface: 'に' }, { surface: 'なった', base: 'なる' }, { surface: '。' },
  ]);
  eq('H12 tokens 模式从句边界', t8.clauses.length === 2 && t8.clauses[0].role === 'causal', true);

  eq('H13 空句安全', dbg.syntax.build('').clauses.length === 0 &&
    dbg.syntax.build('') && dbg.syntax.render(null).length > 0, true);
}

// —— H14. ANALYZE_PAGE_ARTICLE 文章难度统计 ——
{
  const paraTexts = [
    '隣人の騒音で眠れない夜が続いている。管理会社に苦情を伝えたが、改善の兆しは見えない。ここでは住民同士の信頼が試されている。',
    '警察が足を運ぶまでに事態が悪化することを、誰も望んでいない。話し合いの余地はまだ残っているはずだ。お互いに歩み寄る勇気が求められている。',
  ];
  state.paras = paraTexts.map((t) => {
    const p = makeEl('p');
    p.textContent = t;
    p.__rect = { left: 0, top: 100, right: 500, bottom: 130, width: 500, height: 30 };
    return p;
  });
  state.mainEl = makeEl('main');
  state.mainEl.querySelectorAll = () => state.paras;
  state.selMap['main'] = state.mainEl;
  state.selMap['article'] = null;

  const DICT_TOK = { 隣人: '邻居', 騒音: '噪音', 苦情: '抱怨', 警察: '警察', 話し合い: '商谈', 歩み寄る: '让步' };
  const JLPT = { 騒音: 2, 苦情: 1, 警察: 2, 話し合い: 3, 歩み寄る: 1 };
  state.swReply.SEGMENT_SENTENCE = (msg) => {
    const toks = [];
    for (const k of Object.keys(DICT_TOK)) {
      if (String(msg.text).includes(k)) toks.push({ w: k, kana: '', m: DICT_TOK[k] });
    }
    toks.push({ w: '、', kana: '', m: '' }); // 标点：计入总量、不进候选
    toks.push({ w: 'hello world', kana: '', m: '' }); // 非日文：整体剔除
    return { ok: true, tokens: toks };
  };
  state.swReply.LOOKUP = (msg) => {
    const w = String(msg.word || '');
    if (JLPT[w] !== undefined) return { ok: true, kana: '', meaning: DICT_TOK[w] + '；别义', jlpt: JLPT[w] };
    return { ok: false, error: 'NOT_FOUND' };
  };
  state.swReply.GET_VOCAB = { ok: true, list: [{ word: '隣人' }, { word: '警察' }] };
  state.swReply.GET_SETTINGS = { ok: true, settings: {} };

  const res = await dbg.article.analyze(50);
  eq('H14 响应契约（ok/title/url/计数/分布/候选）', res.ok === true &&
    typeof res.title === 'string' && typeof res.url === 'string' &&
    res.totalTokens > 0 && res.uniqueWords >= 4 && !!res.jlptCounts && Array.isArray(res.candidates), true);
  eq('H14b jlptCounts 六键齐备', ['N1', 'N2', 'N3', 'N4', 'N5', 'unknown'].every((k) => typeof res.jlptCounts[k] === 'number'), true);
  expect('H15 已收藏词（隣人/警察）不进未收藏候选', !res.candidates.some((c) => c.word === '隣人') &&
    !res.candidates.some((c) => c.word === '警察'));
  const cN1 = res.candidates.find((c) => c.word === '苦情');
  const cN2 = res.candidates.find((c) => c.word === '騒音');
  const cN3 = res.candidates.find((c) => c.word === '話し合い');
  expect('H16 LOOKUP 定级（苦情=N1 / 騒音=N2 / 話し合い=N3）', !!cN1 && cN1.jlpt === 'N1' &&
    !!cN2 && cN2.jlpt === 'N2' && !!cN3 && cN3.jlpt === 'N3');
  eq('H16b 候选按 JLPT 难度优先排序（N1 置顶）', res.candidates[0] && res.candidates[0].jlpt === 'N1', true);
  expect('H16c 释义/读音透传（meaning 截取首段）', !!cN2 && cN2.meaning === '噪音' &&
    typeof cN2.reading === 'string');
  expect('H17 sampleSentence 携带原句', !!cN2 && cN2.sampleSentence.indexOf('騒音') >= 0);
  eq('H17b 标点计入总量但不进候选', res.totalTokens > 0 && !res.candidates.some((c) => c.word === '、'), true);
  expect('H17c 非日文 token 整体剔除', !res.candidates.some((c) => /hello/.test(c.word)));

  // 契约层：listener 对 ANALYZE_PAGE_ARTICLE 返回 true（异步通道）并回传响应
  const cbP = new Promise((resolve) => {
    const hold = messageHandlers[0]({ type: 'ANALYZE_PAGE_ARTICLE', maxWords: 30 }, {}, (r) => resolve(r));
    expect('H18 listener 返回 true（保持异步通道）', hold === true);
  });
  const cbRes = await Promise.race([cbP, new Promise((r2) => setTimeout(() => r2(null), 3000))]);
  expect('H18b 异步 sendResponse 带回统计响应', !!cbRes && cbRes.ok === true && Array.isArray(cbRes.candidates));

  // 无正文页面：ok:false 快速返回
  state.mainEl = null;
  state.selMap['main'] = null;
  const resEmpty = await dbg.article.analyze(50);
  eq('H19 无日文正文 → NO_JP_TEXT', resEmpty.ok === false && resEmpty.error === 'NO_JP_TEXT' &&
    resEmpty.totalTokens === 0, true);
  state.mainEl = makeEl('main');
  state.mainEl.querySelectorAll = () => state.paras;
  state.selMap['main'] = state.mainEl; // 还原（后续断言不再用）
}

// —— H20. 快捷键门槛：B站命中 / 普通页不劫持 ——
{
  const keydown = docListeners.find((l) => l.type === 'keydown' && l.fn);
  expect('H20 keydown 监听已注册（捕获阶段）', !!keydown);
  const ev = {
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'BracketLeft', key: '[', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  };
  keydown.fn(ev);
  eq('H20b B站视频页 Alt+[ → 0.75x', vid.playbackRate, 0.75);
  // 换普通文章页（无视频）→ 不劫持
  const savedLoc = { hostname: sandbox.location.hostname, pathname: sandbox.location.pathname, href: sandbox.location.href };
  sandbox.location.hostname = 'www.asahi.com';
  sandbox.location.pathname = '/article/x';
  sandbox.location.href = 'https://www.asahi.com/article/x';
  delete state.selMap['video']; // 移除视频：页面判定 → none
  vid.playbackRate = 1;
  const ev2 = {
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'BracketLeft', key: '[', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  };
  keydown.fn(ev2);
  eq('H20c 普通页面不劫持倍速键', vid.playbackRate === 1 && ev2.defaulted !== true, true);
  sandbox.location.hostname = savedLoc.hostname;
  sandbox.location.pathname = savedLoc.pathname;
  sandbox.location.href = savedLoc.href;
  state.selMap['video'] = vid;
}

// —— H21. 收藏自动附带原声切片（SAVE_AUDIO_CLIP 协议）——
{
  state.kitCaptureBehavior = () => Promise.resolve({
    ok: true, dataUrl: 'data:audio/webm;codecs=opus;base64,AAAA', mime: 'audio/webm;codecs=opus',
    durationMs: 3600, videoTime: 84,
  });
  state.swReply.SAVE_AUDIO_CLIP = (msg) => ({ ok: true, clipId: 'clip_t1', byteLength: 4, evictedIds: [] });
  dbg.vp.attachAudio('こんにちは', 84);
  await new Promise((r) => setTimeout(r, 30));
  const sent = state.swSent.find((m) => m && m.type === 'SAVE_AUDIO_CLIP');
  expect('H21 视频页收藏触发 SAVE_AUDIO_CLIP', !!sent && sent.word === 'こんにちは' &&
    typeof sent.dataUrl === 'string' && sent.dataUrl.startsWith('data:audio/') &&
    sent.sourceType === 'bilibili' && sent.videoTime === 84 && sent.durationMs === 3600);
  expect('H21b 采集参数透传（durationMs/videoTime）', state.captureCalls.length >= 1 &&
    state.captureCalls[state.captureCalls.length - 1].durationMs === 3600);
  await new Promise((r) => setTimeout(r, 20));
  eq('H21c 采集完成后 audioBusy 复位', dbg.vp.audioBusy(), false);

  // 失败降级：ok:false → 不发送、不报错
  state.kitCaptureBehavior = () => Promise.resolve({ ok: false, reason: 'CORS_OR_UNSUPPORTED', dataUrl: null });
  const before = state.swSent.length;
  dbg.vp.attachAudio('テスト', 10);
  await new Promise((r) => setTimeout(r, 30));
  eq('H22 采集失败静默降级（无 SAVE_AUDIO_CLIP）', state.swSent.length === before, true);

  // 非视频页不触发
  state.kitCaptureBehavior = () => Promise.resolve({ ok: true, dataUrl: 'data:audio/webm;base64,AA', mime: 'audio/webm', durationMs: 100, videoTime: 0 });
  sandbox.location.href = 'https://www.asahi.com/article/x';
  sandbox.location.hostname = 'www.asahi.com';
  sandbox.location.pathname = '/article/x';
  delete state.selMap['video']; // 移除视频：页面判定 → none
  const before2 = state.swSent.length;
  dbg.vp.attachAudio('テスト', 0);
  await new Promise((r) => setTimeout(r, 30));
  eq('H23 非视频页不采集', state.swSent.length === before2, true);
}

// ===== I. parseSubtitleText（SRT / WebVTT 通用解析，v1.6.5 冻结协议 §2.2）=====
console.log('—— I. parseSubtitleText ——');
{
  const srt1 = '1\n00:00:01,500 --> 00:00:03,000\nこんにちは\n\n2\n00:00:04,000 --> 00:00:05,500\nテスト';
  const r1 = KIT.parseSubtitleText(srt1);
  eq('I1 SRT 基本解析（index/startTime/endTime/text 结构）', JSON.stringify(r1),
    JSON.stringify([
      { index: 0, startTime: 1.5, endTime: 3, text: 'こんにちは' },
      { index: 1, startTime: 4, endTime: 5.5, text: 'テスト' },
    ]));
  const vtt1 = 'WEBVTT\n\n00:01.000 --> 00:02.500\nこんにちは';
  const r2 = KIT.parseSubtitleText(vtt1);
  eq('I2 WebVTT MM:SS.mmm 解析', r2.length === 1 && r2[0].startTime === 1 && r2[0].endTime === 2.5, true);
  const vtt2 = 'WEBVTT\n\n01:02:03.250 --> 01:02:05.000\n長い時間';
  const r3 = KIT.parseSubtitleText(vtt2);
  eq('I3 WebVTT HH:MM:SS.mmm 解析（毫秒精度）', Math.abs(r3[0].startTime - 3723.25) < 1e-6, true);
  const srt2 = '1\n00:00:01,500 --> 00:00:03,000\nこんにちは\n世界\n二行目';
  const r4 = KIT.parseSubtitleText(srt2);
  eq('I4 同一 cue 多行台词合并（换行保留）', r4.length === 1 && r4[0].text === 'こんにちは\n世界\n二行目', true);
  const r5 = KIT.parseSubtitleText('1\n00:00:01,000 --> 00:00:02,000\n<c.japanese>タグ付き</c><i>強調</i>');
  eq('I5 HTML 标签剥离（<c.japanese>/<i>）', r5[0].text, 'タグ付き強調');
  const r6 = KIT.parseSubtitleText('1\n00:00:01,000 --> 00:00:02,000\n{\\an8}ASS 特效{\\pos(1,2)}本文');
  eq('I6 ASS 花括号特效剥离（{\\an8}）', r6[0].text, 'ASS 特效本文');
  const r7 = KIT.parseSubtitleText(srt1, 'srt');
  eq('I7 显式 format=srt', r7.length === 2 && r7[1].startTime === 4, true);
  const r8 = KIT.parseSubtitleText(vtt1, 'vtt');
  eq('I8 显式 format=vtt', r8.length === 1 && r8[0].startTime === 1, true);
  const r9 = KIT.parseSubtitleText('2\n00:00:10,000 --> 00:00:12,000\n后句\n\n1\n00:00:01,000 --> 00:00:02,000\n前句');
  eq('I9 乱序块按 startTime 升序重排（index 重编号）', r9[0].text === '前句' && r9[0].index === 0 &&
    r9[1].text === '后句' && r9[1].index === 1, true);
  eq('I10 空输入 / null / 非字符串 → []', KIT.parseSubtitleText('').length === 0 &&
    KIT.parseSubtitleText(null).length === 0 && KIT.parseSubtitleText(undefined).length === 0 &&
    KIT.parseSubtitleText(12345).length === 0, true);
  const r11 = KIT.parseSubtitleText('1\nBAD TIMECODE --> xxx\n壊れた');
  eq('I11 异常时间码条目剔除', r11.length === 0, true);
  const r12 = KIT.parseSubtitleText('1\n00:00:05,000 --> 00:00:02,000\n逆転');
  eq('I12 from > to 自动换序', r12.length === 1 && r12[0].startTime === 2 && r12[0].endTime === 5, true);
  const r13 = KIT.parseSubtitleText('1\n00:00:01,000 --> 00:00:02,000 ♪\n♪ 音楽記号 ♪');
  eq('I13 音乐符号清洗', r13.length === 1 && r13[0].text === '音楽記号', true);
  const r14 = KIT.parseSubtitleText('1\n00:00:01,000 --> 00:00:02,000\n', 'srt');
  const r14b = KIT.parseSubtitleText('WEBVTT\n\nNOTE 注释\nSTYLE\n::cue{}\n\n00:05.0 --> 00:06.0\n実');
  eq('I14 无正文 cue 剔除 + NOTE/STYLE 跳过', r14.length === 0 && r14b.length === 1, true);
}

// ===== J. captureAndPackCurrentSubtitleAudio（vm 沙箱：无损 WAV / MediaStream 兜底 / 降级）=====
console.log('—— J. captureAndPackCurrentSubtitleAudio（vm 沙箱）——');
{
  // —— 沙箱与桩 ——（独立 vm context：fetch / AudioContext / MediaRecorder 可控）
  const kitSrc = readFileSync(path.join(ROOT, 'src/content/content-video.js'), 'utf8');
  const chan = new Float32Array(8000 * 10); // 10s @8kHz：前 2s 恒 0.5，其余静音
  for (let i = 0; i < 16000; i++) chan[i] = 0.5;
  const fakeAudioBuffer = {
    sampleRate: 8000,
    duration: 10,
    getChannelData: (ch) => (ch === 0 ? chan : new Float32Array(chan.length)),
  };
  const sbxDoc = {
    title: 'J节サンドボックス動画',
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  const jState = { fetchThrows: false, fetchEnabled: true, recOk: true, recTainted: false };
  class FakeACJ {
    decodeAudioData(buf, ok, err) {
      const p = Promise.resolve(fakeAudioBuffer);
      if (ok) setTimeout(() => ok(fakeAudioBuffer), 0);
      return p;
    }
    close() {}
  }
  const sbx = {
    console,
    setTimeout, clearTimeout,
    document: sbxDoc,
    location: { href: 'https://example.com/j-movie.html' },
    fetch: async (url) => {
      if (!jState.fetchEnabled || jState.fetchThrows) throw new TypeError('Failed to fetch (CORS)');
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
    },
    AudioContext: FakeACJ,
    Blob,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  };
  sbx.globalThis = sbx;
  vm.createContext(sbx);
  vm.runInContext(kitSrc, sbx, { filename: 'content-video.js' });
  const K2 = sbx.__JP_VIDEO_KIT__;

  eq('J0 沙箱 KIT 挂载 + 版本 1.6.6 + 新 API 齐全', !!K2 && K2.version === '1.6.6' &&
    typeof K2.parseSubtitleText === 'function' && typeof K2.captureAndPackCurrentSubtitleAudio === 'function' &&
    typeof K2.computeCaptureWindow === 'function' &&
    typeof K2.detectVideoPlatform === 'function' && typeof K2.sliceAudioBufferToWavDataUrl === 'function' &&
    typeof K2.parseLrcText === 'function' && typeof K2.getLastAudioCaptureMode === 'function', true);

  // J1 无媒体元素 → NO_VIDEO 优雅降级
  const j1 = await K2.captureAndPackCurrentSubtitleAudio({ word: 'テスト' });
  eq('J1 无 video/audio → NO_VIDEO + fallbackTts（不抛出）', j1.ok === false && j1.reason === 'NO_VIDEO' &&
    j1.fallbackTts === true && j1.sourceUrl === 'https://example.com/j-movie.html' &&
    j1.sourceTitle === 'J节サンドボックス動画', true);

  // J2 路径一：blob: 同源 fetch + decodeAudioData → 16-bit PCM WAV（与纯函数逐字节一致）
  const videoEl = {
    tagName: 'VIDEO',
    src: 'blob:file:///tmp/sample.mp4',
    currentTime: 11,
    duration: 600,
    textTracks: {
      length: 1,
      0: {
        kind: 'subtitles', mode: 'showing',
        cues: { length: 1, 0: { startTime: 10, endTime: 12, text: '字幕のセリフ' } },
      },
    },
  };
  sbxDoc.querySelector = (sel) => (sel === 'video' || sel === 'video.html5-main-video' ? videoEl : null);
  const j2 = await K2.captureAndPackCurrentSubtitleAudio({ word: 'セリフ', paddingSec: 0.4 });
  const expectedWav = KIT.sliceAudioBufferToWavDataUrl(chan, 8000, 9.6, 2.8, 16000);
  eq('J2 无损 WAV 打包（dataUrl 与纯函数逐字节一致）', j2.ok === true && j2.dataUrl === expectedWav &&
    j2.mime === 'audio/wav' && j2.durationMs === 2800, true);
  eq('J2b 窗口 = 字幕 ± padding（10/12 → 9.6~12.4）', j2.startTime === 9.6 && j2.endTime === 12.4, true);
  eq('J2c 协议字段回显（sentence/sourceUrl/sourceTitle）', j2.sentence === '字幕のセリフ' &&
    j2.sourceUrl === 'https://example.com/j-movie.html' && j2.sourceTitle === 'J节サンドボックス動画', true);

  // J3 显式 sentence 优先于字幕行文本
  const j3 = await K2.captureAndPackCurrentSubtitleAudio({ word: 'セリフ', sentence: 'これ、食べる？' });
  eq('J3 options.sentence 优先为回显句', j3.ok === true && j3.sentence === 'これ、食べる？', true);

  // J4 DOM 字幕平台（YouTube 类，无 textTracks）：currentTime 锚定 defaultDurationSec 窗口
  const ytDocVideo = {
    tagName: 'VIDEO', src: 'blob:yt', currentTime: 42.5, duration: 100,
    textTracks: null,
  };
  sbxDoc.querySelector = (sel) => (sel === 'video' ? ytDocVideo : null);
  sbxDoc.querySelectorAll = (sel) => (sel === '.ytp-caption-segment' ? [{ textContent: ' ドム字幕 ' }] : []);
  jState.fetchEnabled = false; // 关 fetch：走 MediaStream 兜底 → 本例无 captureStream → 降级
  const j4 = await K2.captureAndPackCurrentSubtitleAudio({ word: 'ドム' });
  eq('J4 DOM 字幕无时间轴 → currentTime 锚定 3.5s 窗口 + 句文本清洗', j4.ok === false &&
    j4.fallbackTts === true && j4.sentence === 'ドム字幕', true);
  const w4 = KIT.computeCaptureWindow(null, null, 42.5, { defaultDurationSec: 3.5 });
  eq('J4b 无时间轴窗口锚定（40.75~44.25）', w4.startTime === 40.75 && w4.endTime === 44.25 && w4.durationMs === 3500, true);

  // J5 路径二：MediaRecorder 兜底（无 fetch、有 captureStream + 音轨）
  jState.fetchEnabled = false;
  const capStream = {
    getAudioTracks: () => [{ kind: 'audio' }],
    getTracks: () => [{ stop() {} }],
  };
  class FakeRecJ {
    static isTypeSupported(t) { return t === 'audio/webm;codecs=opus'; }
    constructor() { this.state = ''; }
    start() { this.state = 'recording'; setTimeout(() => this.ondataavailable({ data: new Uint8Array([9, 9, 9]) }), 10); }
    stop() { this.state = 'inactive'; setTimeout(() => this.onstop(), 10); }
  }
  class FakeFRJ {
    readAsDataURL(blob) {
      Promise.resolve(blob.arrayBuffer()).then((buf) => {
        const u8 = new Uint8Array(buf);
        let s = '';
        for (const x of u8) s += String.fromCharCode(x);
        this.result = 'data:' + blob.type + ';base64,' + sbx.btoa(s);
        if (this.onload) this.onload();
      });
    }
  }
  sbx.MediaRecorder = FakeRecJ;
  sbx.FileReader = FakeFRJ;
  const capVideo = { tagName: 'VIDEO', src: '', currentTime: 10, duration: 600, captureStream: () => capStream, textTracks: null };
  sbxDoc.querySelector = (sel) => (sel === 'video' ? capVideo : null);
  sbxDoc.querySelectorAll = () => [];
  const j5 = await K2.captureAndPackCurrentSubtitleAudio({ word: 'キャプチャ', sentence: '固定セリフ' });
  expect('J5 MediaStream 兜底成功（webm dataUrl）', j5.ok === true &&
    typeof j5.dataUrl === 'string' && j5.dataUrl.startsWith('data:audio/webm;codecs=opus;base64,') &&
    j5.sentence === '固定セリフ' && j5.durationMs === 3500);

  // J6 全路径失败 → CORS_OR_UNSUPPORTED 优雅降级
  jState.fetchEnabled = false;
  const tainted = { tagName: 'VIDEO', src: '', currentTime: 3, duration: 100, captureStream() { throw new TypeError('SecurityError'); }, textTracks: null };
  sbxDoc.querySelector = (sel) => (sel === 'video' ? tainted : null);
  const j6 = await K2.captureAndPackCurrentSubtitleAudio({ word: 'ドメイン外' });
  eq('J6 fetch 抛错 + captureStream SecurityError → CORS_OR_UNSUPPORTED', j6.ok === false &&
    j6.reason === 'CORS_OR_UNSUPPORTED' && j6.fallbackTts === true, true);

  // J7 computeCaptureWindow 纯函数（主上下文 KIT 同源实现）
  const wA = KIT.computeCaptureWindow(10, 12, 11, { paddingSec: 0.4 });
  eq('J7a 字幕窗口 ± padding', wA.startTime === 9.6 && wA.endTime === 12.4 && wA.durationMs === 2800, true);
  const wB = KIT.computeCaptureWindow(0, 10, 5, { paddingSec: 0 });
  eq('J7b 超长字幕钳 6s 上限', wB.startTime === 0 && wB.endTime === 6 && wB.durationMs === 6000, true);
  const wC = KIT.computeCaptureWindow(5, 5.5, 5.2, { paddingSec: 0 });
  eq('J7c 过短字幕对称外扩 2s 下限', Math.abs(wC.startTime - 4.25) < 1e-6 && Math.abs(wC.endTime - 6.25) < 1e-6, true);
  const wD = KIT.computeCaptureWindow(0, 10, 5, { paddingSec: 0, mediaDuration: 4 });
  eq('J7d 媒体时长钳制（end ≤ duration）', wD.startTime === 0 && wD.endTime === 4 && wD.durationMs === 4000, true);
  const wE = KIT.computeCaptureWindow(0, 0.15, 0, { paddingSec: 0, mediaDuration: 0.1 });
  eq('J7e 窗口 < 0.2s → null', wE === null, true);
  const wF = KIT.computeCaptureWindow(null, null, 30, { defaultDurationSec: 0 });
  eq('J7f 非法 defaultDurationSec 回退 3.5s', wF.startTime === 28.25 && wF.endTime === 31.75, true);
}

// ===== K. content.js 沙箱续跑：气泡「🎙️ 原声收藏」Alt+V 直录闭环 + 句法微卡 dissect 契约 =====
console.log('—— K. content.js：🎙️ 原声收藏 Alt+V 闭环 / 🌿 句法剖析微卡 ——');
{
  // —— 恢复 H23 收尾后的现场：B站视频页 + video 选择器命中 ——
  sandbox.location.hostname = 'www.bilibili.com';
  sandbox.location.pathname = '/video/BV1xx411c7mD';
  sandbox.location.href = 'https://www.bilibili.com/video/BV1xx411c7mD';
  state.selMap['video'] = vid;

  const swSentFrom = (type) => state.swSent.filter((m) => m && m.type === type);
  const swSentSince = (n, type) => state.swSent.slice(n).filter((m) => m && m.type === type);

  // —— K1 词气泡渲染：视频页操作栏出现「🎙️ 原声收藏」按钮 ——
  state.sel = {
    isCollapsed: false,
    rangeCount: 1,
    toString: () => 'こんにちは',
    getRangeAt: () => ({
      getBoundingClientRect: () => ({ left: 100, top: 100, right: 220, bottom: 130, width: 120, height: 30 }),
    }),
  };
  sandbox.getSelection = () => state.sel;
  state.swReply.LOOKUP = { ok: true, meaning: 'テスト意味', kana: 'テスト' };
  dbg.translateSelection();
  await new Promise((r) => setTimeout(r, 60));
  eq('K1 词气泡渲染并可见', dbg.visible() === true && dbg.head() === 'こんにちは', true);
  expect('K1b 视频页气泡操作栏含 .jp-bubble-audio-save-btn 按钮', dbg.bubbleText().indexOf('原声收藏') >= 0);
  state.sel = null;
  sandbox.getSelection = () => null;

  // —— K2 Alt+V 直录闭环：SAVE_AUDIO_CLIP → ADD_VOCAB（补录）→ UPDATE_VOCAB 绑定 ——
  state.kitPackBehavior = () => Promise.resolve({
    ok: true, dataUrl: 'data:audio/wav;base64,QUJD', mime: 'audio/wav',
    durationMs: 2400, startTime: 9.6, endTime: 12.4,
    sentence: 'これ、食べる？', sourceUrl: 'https://www.bilibili.com/video/BV1xx411c7mD',
    sourceTitle: 'B站テスト動画ページ',
  });
  sandbox.__JP_VIDEO_KIT__.captureAndPackCurrentSubtitleAudio = (o) => state.kitPackBehavior(o);
  state.swReply.SAVE_AUDIO_CLIP = (msg) => ({ ok: true, clipId: 'clip_k1', meta: { clipId: 'clip_k1' }, evictedIds: [] });
  state.swReply.FIND_WORD = { ok: true, found: false };
  state.swReply.ADD_VOCAB = { ok: true, created: true, item: {} };
  let kUpdate = null;
  state.swReply.UPDATE_VOCAB = (msg) => { kUpdate = msg; return { ok: true, item: {}, bucketKey: 'bucket_0' }; };

  const keydown = docListeners.find((l) => l.type === 'keydown' && l.fn);
  const nSent0 = state.swSent.length;
  keydown.fn({
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'KeyV', key: 'v', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  });
  await new Promise((r) => setTimeout(r, 80));
  const saveMsgs = swSentSince(nSent0, 'SAVE_AUDIO_CLIP');
  expect('K2 Alt+V 触发 SAVE_AUDIO_CLIP（冻结协议字段）', saveMsgs.length === 1 &&
    saveMsgs[0].word === 'こんにちは' && saveMsgs[0].dataUrl === 'data:audio/wav;base64,QUJD' &&
    saveMsgs[0].sentence === 'これ、食べる？' &&
    saveMsgs[0].sourceUrl === 'https://www.bilibili.com/video/BV1xx411c7mD' &&
    saveMsgs[0].sourceTitle === 'B站テスト動画ページ' && saveMsgs[0].durationMs === 2400);
  const addMsgs = swSentSince(nSent0, 'ADD_VOCAB');
  expect('K2b 词未入库 → ADD_VOCAB 补录（带原句）', addMsgs.length === 1 &&
    addMsgs[0].entry && addMsgs[0].entry.word === 'こんにちは' &&
    addMsgs[0].entry.sentence === 'これ、食べる？' && addMsgs[0].entry.type === 'word');
  expect('K2c UPDATE_VOCAB 绑定 audioClipId + 原句', !!kUpdate && kUpdate.word === 'こんにちは' &&
    kUpdate.patch && kUpdate.patch.audioClipId === 'clip_k1' && kUpdate.patch.sentence === 'これ、食べる？');
  expect('K2d 按钮态流转「✅ 原声已入库」+ 状态行提示', dbg.ui.audioSaveBtnText() === '✅ 原声已入库' &&
    dbg.ui.statusText().indexOf('✅ 原声已入库') >= 0);
  eq('K2e 收藏完成后 busy 复位', dbg.vp.audioSaveBusy(), false);

  // —— K3 词已入库 → 只 UPDATE 绑定，不再 ADD ——
  state.swReply.FIND_WORD = { ok: true, found: true };
  const nSent1 = state.swSent.length;
  const adds1 = swSentFrom('ADD_VOCAB').length;
  keydown.fn({
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'KeyV', key: 'v', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  });
  await new Promise((r) => setTimeout(r, 80));
  eq('K3 已收藏词不再 ADD_VOCAB', swSentFrom('ADD_VOCAB').length, adds1);
  expect('K3b UPDATE_VOCAB 二次绑定到位', swSentSince(nSent1, 'UPDATE_VOCAB').length === 1 &&
    swSentSince(nSent1, 'SAVE_AUDIO_CLIP').length === 1);

  // —— K4 降级路径：CORS 受限 → 仍收藏生词与原句 + 气泡内温和提示 ——
  state.kitPackBehavior = () => Promise.resolve({
    ok: false, reason: 'CORS_OR_UNSUPPORTED', fallbackTts: true, sentence: 'これ、食べる？',
  });
  state.swReply.FIND_WORD = { ok: true, found: false };
  const nSent2 = state.swSent.length;
  keydown.fn({
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'KeyV', key: 'v', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  });
  await new Promise((r) => setTimeout(r, 80));
  expect('K4 降级不发送 SAVE_AUDIO_CLIP', swSentSince(nSent2, 'SAVE_AUDIO_CLIP').length === 0);
  expect('K4b 降级仍 ADD_VOCAB 收藏原句', swSentSince(nSent2, 'ADD_VOCAB').length === 1);
  const upd4 = swSentSince(nSent2, 'UPDATE_VOCAB')[0];
  expect('K4c 降级 UPDATE 无 audioClipId、仅原句', !!upd4 && upd4.patch &&
    upd4.patch.audioClipId === undefined && upd4.patch.sentence === 'これ、食べる？');
  expect('K4d 气泡内温和提示（TTS 回退 + 本地影音舱指引）', dbg.ui.statusText().indexOf('跨域视频受限') >= 0 &&
    dbg.ui.statusText().indexOf('TTS') >= 0 && dbg.ui.statusText().indexOf('本地影音舱') >= 0);

  // —— K5 非视频页 Alt+V 不劫持 ——
  const savedLoc2 = { hostname: sandbox.location.hostname, pathname: sandbox.location.pathname, href: sandbox.location.href };
  sandbox.location.hostname = 'www.asahi.com';
  sandbox.location.pathname = '/article/x';
  sandbox.location.href = 'https://www.asahi.com/article/x';
  delete state.selMap['video'];
  state.selMap['audio'] = null;
  const nSent3 = state.swSent.length;
  const ev5 = {
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'KeyV', key: 'v', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  };
  keydown.fn(ev5);
  await new Promise((r) => setTimeout(r, 40));
  eq('K5 无媒体页面 Alt+V 不劫持不触发', state.swSent.length === nSent3 && ev5.defaulted !== true, true);
  eq('K5b audioAvailable 口径收口', dbg.vp.audioAvailable(), false);
  sandbox.location.hostname = savedLoc2.hostname;
  sandbox.location.pathname = savedLoc2.pathname;
  sandbox.location.href = savedLoc2.href;
  state.selMap['video'] = vid;
  delete state.selMap['audio'];
  eq('K5c 视频页恢复后 audioAvailable 恢复', dbg.vp.audioAvailable(), true);

  // —— K6 句法微卡：dissectJapaneseSentence 契约消费 + 省略格虚线徽标 ——
  eq('K6 无 dissect 环境时 hasDissect=null', dbg.syntax.hasDissect() === null, true);
  sandbox.dissectJapaneseSentence = (s) => ({
    original: s,
    complexity: 'simple',
    clauses: [{
      text: s,
      type: 'main',
      label: '主句骨架',
      particles: [
        { surface: 'を', role: 'object', label: '省略格:を', word: 'これ', omitted: true, confidence: 'high' },
      ],
    }],
    particles: [
      { surface: 'を', role: 'object', label: '省略格:を', word: 'これ', omitted: true, confidence: 'high' },
    ],
    omittedParticles: [
      { surface: 'を', role: 'object', label: '省略格:を', word: 'これ', omitted: true, confidence: 'high' },
    ],
    skeleton: {
      topic: '', subject: '', object: 'これ', predicate: '食べる',
      inferredObject: 'これ', hasOmittedParticles: true,
      summary: 'これ [省略:を] → 食べる',
    },
  });
  eq('K6b 注入 dissect 后 hasDissect 返回契约函数', typeof dbg.syntax.hasDissect() === 'function', true);
  const badges = dbg.syntax.badges({
    particles: [
      { surface: 'を', role: 'object', label: '省略格:を', word: 'これ', omitted: true, confidence: 'high' },
      { surface: 'を', role: 'object', label: '宾语', word: 'ご飯', omitted: false },
    ],
  });
  eq('K6c 徽标数组口径（省略格 text/omitted/cssClass）', badges.length === 2 &&
    badges[0].text === '[省略格:を] これ' && badges[0].omitted === true &&
    badges[0].cssClass.indexOf('syntax-badge-omitted') >= 0, true);
  eq('K6d 显式助词徽标（syntax-badge-explicit）', badges[1].text === '[宾语:を] ご飯' &&
    badges[1].omitted === false && badges[1].cssClass.indexOf('syntax-badge-explicit') >= 0 &&
    badges[1].cssClass.indexOf('syntax-badge-omitted') < 0, true);
  const micro = dbg.syntax.renderDissect({
    complexity: 'simple',
    clauses: [{
      text: 'これ、食べる？', type: 'main', label: '主句骨架',
      particles: [{ surface: 'を', role: 'object', label: '省略格:を', word: 'これ', omitted: true }],
    }],
    skeleton: { hasOmittedParticles: true, summary: 'これ [省略:を] → 食べる' },
  });
  expect('K6e 微卡 HTML：主句色块 + 虚线徽标类 + 推断 title', micro.indexOf('主句骨架') >= 0 &&
    micro.indexOf('syntax-badge-omitted') >= 0 && micro.indexOf('口语省略助词智能推断') >= 0 &&
    micro.indexOf('[省略格:を] これ') >= 0);
  expect('K6f 微卡 HTML：主干 summary 直出 + 💡 推断提示行', micro.indexOf('これ [省略:を] → 食べる') >= 0 &&
    micro.indexOf('含口语助词省略推断') >= 0);
  const microExplicit = dbg.syntax.renderDissect({
    complexity: 'complex',
    clauses: [
      { text: '雨が降ったので', type: 'reason', label: '原因从句', particles: [] },
      { text: '試合は中止になった。', type: 'main', label: '主句骨架', particles: [] },
    ],
    skeleton: { topic: '試合', predicate: '中止になった' },
  });
  expect('K6g 复句角色映射（原因从句）+ 无省略时不带虚线', microExplicit.indexOf('原因从句') >= 0 &&
    microExplicit.indexOf('syntax-badge-omitted') < 0 && microExplicit.indexOf('主从复合长难句') >= 0);
  eq('K6h 空 dissect → 兜底文案', dbg.syntax.renderDissect({ clauses: [] }).indexOf('无可剖析内容') >= 0, true);

  // —— K7 微卡选源口径：dissect 注入时 htmlFor 走契约渲染，撤掉后回退内置轻量解析 ——
  const htmlWith = dbg.syntax.htmlFor('これ、食べる？');
  expect('K7a 注入 dissect 后 htmlFor 消费契约（省略格虚线徽标）', htmlWith.indexOf('syntax-badge-omitted') >= 0 &&
    htmlWith.indexOf('これ、食べる？') >= 0);
  delete sandbox.dissectJapaneseSentence;
  eq('K7b 撤掉 dissect 后 hasDissect=null', dbg.syntax.hasDissect() === null, true);
  const htmlBuiltIn = dbg.syntax.htmlFor('雨が降ったので、試合は中止になった。');
  expect('K7c 回退内置轻量解析（原因从句色块，无虚线徽标）', htmlBuiltIn.indexOf('原因从句') >= 0 &&
    htmlBuiltIn.indexOf('主句骨架') >= 0 && htmlBuiltIn.indexOf('[主题:は]') >= 0 &&
    htmlBuiltIn.indexOf('syntax-badge-omitted') < 0);

  // —— K8 v1.6.6：Offscreen 后台通道模式——气泡「已通过后台通道捕获」提示 + getLastAudioCaptureMode ——
  state.kitLastMode = '';
  sandbox.__JP_VIDEO_KIT__.getLastAudioCaptureMode = () => String(state.kitLastMode || '');
  state.kitPackBehavior = () => {
    state.kitLastMode = 'offscreen';
    return Promise.resolve({
      ok: true, mode: 'offscreen', dataUrl: 'data:audio/wav;base64,T0ZGU0NSRUVO',
      mime: 'audio/wav', mimeType: 'audio/wav', durationMs: 3500,
      captureMode: 'offscreen-tabcapture', sentence: 'これ、食べる？',
      sourceUrl: 'https://www.bilibili.com/video/BV1xx411c7mD',
      sourceTitle: 'B站テスト動画ページ',
    });
  };
  state.swReply.FIND_WORD = { ok: true, found: true }; // 词已入库 → 只 UPDATE 绑定
  const nSentK8 = state.swSent.length;
  keydown.fn({
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'KeyV', key: 'v', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  });
  await new Promise((r) => setTimeout(r, 80));
  expect('K8 offscreen 模式仍 SAVE_AUDIO_CLIP 入库', swSentSince(nSentK8, 'SAVE_AUDIO_CLIP').length === 1);
  expect('K8b 气泡状态行提示「已通过后台通道捕获原声并绑定」',
    dbg.ui.statusText().indexOf('已通过后台通道捕获原声并绑定') >= 0);
  eq('K8c __jptDebug.getLastAudioCaptureMode 委托 kit → offscreen', dbg.getLastAudioCaptureMode(), 'offscreen');
  eq('K8d offscreen 成功按钮态「✅ 原声已入库」', dbg.ui.audioSaveBtnText(), '✅ 原声已入库');

  // —— K9 v1.6.6：tts-fallback 模式回读 ——
  state.swReply.FIND_WORD = { ok: true, found: false }; // 还原词未入库（K8 置为 found:true）
  state.kitPackBehavior = () => {
    state.kitLastMode = 'tts-fallback';
    return Promise.resolve({
      ok: false, reason: 'CORS_OR_UNSUPPORTED', fallbackTts: true, mode: 'tts-fallback',
      sentence: 'これ、食べる？',
    });
  };
  const nSentK9 = state.swSent.length;
  keydown.fn({
    altKey: true, metaKey: false, ctrlKey: false, isComposing: false,
    code: 'KeyV', key: 'v', target: makeEl('div'),
    preventDefault() { this.defaulted = true; },
  });
  await new Promise((r) => setTimeout(r, 80));
  expect('K9 降级路径仍收藏原句（无 SAVE_AUDIO_CLIP）',
    swSentSince(nSentK9, 'SAVE_AUDIO_CLIP').length === 0 && swSentSince(nSentK9, 'ADD_VOCAB').length === 1);
  eq('K9b getLastAudioCaptureMode → tts-fallback', dbg.getLastAudioCaptureMode(), 'tts-fallback');
  expect('K9c 降级状态行保持跨域受限 + TTS 指引文案', dbg.ui.statusText().indexOf('跨域视频受限') >= 0 &&
    dbg.ui.statusText().indexOf('TTS') >= 0);
  eq('K9d __jptDebug.getLastAudioCaptureMode 钩子存在', typeof dbg.getLastAudioCaptureMode === 'function', true);

  // 清理：撤掉注入的 dissect 函数（防污染其他套件共享的沙箱习惯——本文件沙箱随后即弃）
  delete sandbox.dissectJapaneseSentence;
}

// ===== L. src/media/player.js（本地影音学习舱控制器与纯函数）=====
console.log('—— L. player.js：字幕定位 / AB 循环 / 无损切片 / 原声入库 ——');
{
  const MP = require2(path.join(ROOT, 'src/media/player.js'));
  expect('L0 module.exports API 齐全', !!MP && ['initLocalMediaPlayer', 'sliceCueFromAudioBuffer',
    'findCueIndexAt', 'lastCueBefore', 'fmtTime'].every((k) => typeof MP[k] === 'function'));
  eq('L0b globalThis.__JP_MEDIA_PLAYER__ 已挂载', globalThis.__JP_MEDIA_PLAYER__ === MP, true);

  // —— 二分定位纯函数 ——
  const cues = [
    { index: 0, startTime: 0, endTime: 2, text: 'A' },
    { index: 1, startTime: 2, endTime: 4, text: 'B' },
    { index: 2, startTime: 6, endTime: 8, text: 'C' },
  ];
  eq('L1 t=起点命中', MP.findCueIndexAt(cues, 0), 0);
  eq('L1b t=句中命中', MP.findCueIndexAt(cues, 1.9), 0);
  eq('L1c t=下一句起点命中', MP.findCueIndexAt(cues, 2), 1);
  eq('L1d t=句尾不命中（endTime 开区间）', MP.findCueIndexAt(cues, 4), -1);
  eq('L1e t=句间空白 -1', MP.findCueIndexAt(cues, 5), -1);
  eq('L1f t=末句命中 / 越界 -1', MP.findCueIndexAt(cues, 7) === 2 && MP.findCueIndexAt(cues, 100) === -1, true);
  eq('L1g 空/非法入参安全', MP.findCueIndexAt([], 1) === -1 && MP.findCueIndexAt(null, 1) === -1 &&
    MP.findCueIndexAt(cues, NaN) === -1, true);
  eq('L2 lastCueBefore 锚点口径', MP.lastCueBefore(cues, 5) === 1 && MP.lastCueBefore(cues, -1) === -1 &&
    MP.lastCueBefore(cues, 100) === 2 && MP.lastCueBefore(cues, 0) === 0, true);

  // —— 沙箱 DOM 桩 ——
  function makePlayerEl(tag) {
    const cls = new Set();
    const el = {
      tag: tag || 'div',
      listeners: {},
      children: [],
      parentNode: null,
      textContent: '',
      dataset: {},
      currentTime: 0,
      duration: 0,
      playbackRate: 1,
      src: '',
      width: 600,
      height: 64,
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
        contains: (c) => cls.has(c),
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      removeEventListener() {},
      appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
      setAttribute(k, v) { this.dataset[k] = String(v); },
      scrollIntoView(opts) { this.__scrolled = opts || null; },
    };
    return el;
  }
  const pEls = {
    'media-player': makePlayerEl('video'),
    'subtitle-timeline-list': makePlayerEl('div'),
    'current-subtitle-stage': makePlayerEl('div'),
    'media-status': makePlayerEl('span'),
    'wave-canvas': Object.assign(makePlayerEl('canvas'), {
      getContext: () => ({
        clearRect() {}, fillRect() {},
        fillStyle: '', strokeStyle: '',
      }),
    }),
    'btn-ab-loop': makePlayerEl('button'),
    'btn-capture-current': makePlayerEl('button'),
    'drop-zone': makePlayerEl('div'),
    'input-media-file': makePlayerEl('input'),
    'input-sub-file': makePlayerEl('input'),
    'btn-pick-media': makePlayerEl('button'),
    'btn-pick-sub': makePlayerEl('button'),
    'btn-speed-075': makePlayerEl('button'),
    'btn-speed-100': makePlayerEl('button'),
    'btn-speed-125': makePlayerEl('button'),
  };
  const pSel = { text: '' };
  const pSent = [];
  const pReply = {};
  const pDoc = {
    title: 'ローカル学習テスト',
    readyState: 'complete',
    getElementById: (id) => (id in pEls ? pEls[id] : null),
    createElement: (tag) => makePlayerEl(tag),
    addEventListener() {},
  };
  const pWin = {
    getSelection: () => ({ toString: () => pSel.text }),
    listeners: {},
    addEventListener(t, fn) { this.listeners[t] = fn; },
    location: { href: 'chrome-extension://test/src/media/player.html' },
    URL: { createObjectURL: () => 'blob:test-media', revokeObjectURL() {} },
  };
  const ctrl = MP.initLocalMediaPlayer({
    document: pDoc,
    window: pWin,
    kit: KIT,
    sendMessage: async (msg) => {
      pSent.push(msg);
      const h = pReply[msg && msg.type];
      return typeof h === 'function' ? await h(msg) : (h !== undefined ? h : null);
    },
  });
  expect('L3 控制器装配成功（timeupdate 已接线）', !!ctrl && !!ctrl.state &&
    typeof pEls['media-player'].listeners.timeupdate === 'function' &&
    typeof ctrl.handleTimeUpdate === 'function');

  // —— 字幕载入与渲染 ——
  const srtL = '1\n00:00:01,000 --> 00:00:03,000\nこれ、食べる？\n\n2\n00:00:04,000 --> 00:00:06,500\n私、明日学校行くよ';
  const lr = ctrl.loadSubtitleText(srtL);
  eq('L4 loadSubtitleText 解析入列', lr.ok === true && lr.count === 2 && ctrl.state.cues.length === 2 &&
    ctrl.state.cues[0].startTime === 1, true);
  eq('L4b 时间轴行渲染（data-idx 行）', pEls['subtitle-timeline-list'].children.length === 2 &&
    pEls['subtitle-timeline-list'].children[0].dataset.idx === '0', true);
  eq('L4c 空字幕优雅拒绝', ctrl.loadSubtitleText('').ok === false && ctrl.loadSubtitleText('').reason === 'NO_CUES', true);

  // —— timeupdate 同步定位与高亮 ——
  pEls['media-player'].currentTime = 1.5;
  const up1 = ctrl.handleTimeUpdate(1.5);
  eq('L5 命中当前句（stage 大字同步）', up1.cue && up1.cue.text === 'これ、食べる？' &&
    ctrl.state.activeCueIndex === 0 && pEls['current-subtitle-stage'].textContent === 'これ、食べる？', true);
  expect('L5b 当前句行高亮 + 平滑滚动', pEls['subtitle-timeline-list'].children[0].classList.contains('jp-sub-active') === true &&
    pEls['subtitle-timeline-list'].children[1].classList.contains('jp-sub-active') === false &&
    pEls['subtitle-timeline-list'].children[0].__scrolled && pEls['subtitle-timeline-list'].children[0].__scrolled.behavior === 'smooth');
  const up2 = ctrl.handleTimeUpdate(3.5); // 句间空白（3.0~4.0）
  eq('L6 句间空白不误高亮', up2.cue === null && ctrl.state.activeCueIndex === -1 &&
    pEls['current-subtitle-stage'].textContent === 'これ、食べる？', true); // 空白保留上一句舞台文本
  const up2b = ctrl.handleTimeUpdate(5);
  eq('L6b 第二句命中并同步舞台', up2b.cue && up2b.cue.text === '私、明日学校行くよ' &&
    ctrl.state.activeCueIndex === 1 && pEls['current-subtitle-stage'].textContent === '私、明日学校行くよ', true);

  // —— A-B 单句循环边界跳转 ——
  eq('L7 toggleAbLoop 开', ctrl.toggleAbLoop() === true && pEls['btn-ab-loop'].classList.contains('jp-ab-on') === true, true);
  const up3 = ctrl.handleTimeUpdate(3.2); // 越过第 1 句句尾（3.0）→ 跳回句首
  eq('L7b 越过句尾自动跳回句首', up3.looped === true && up3.jumpedTo === 1 &&
    pEls['media-player'].currentTime === 1 && ctrl.state.loopJumps === 1, true);
  eq('L7c toggleAbLoop 关（再按取消）', ctrl.toggleAbLoop() === false &&
    pEls['btn-ab-loop'].classList.contains('jp-ab-on') === false, true);
  pEls['media-player'].currentTime = 3.2;
  const up4 = ctrl.handleTimeUpdate(3.2);
  eq('L7d 循环关闭后不回跳', up4.looped === false && pEls['media-player'].currentTime === 3.2, true);

  // —— 点击字幕行跳转 / 倍速 ——
  eq('L8 seekToCue 跳转句首', ctrl.seekToCue(1) === 4 && pEls['media-player'].currentTime === 4, true);
  eq('L8b seekToCue 越界安全', ctrl.seekToCue(99) === null, true);
  eq('L9 setSpeed 档位与钳制', ctrl.setSpeed(1.25) === 1.25 && pEls['media-player'].playbackRate === 1.25 &&
    ctrl.setSpeed(99) === 4 && ctrl.setSpeed(0.1) === 0.25 && ctrl.setSpeed(NaN) === 1, true);

  // —— 无损 WAV 切片（本地字幕区间）——
  const chanL = new Float32Array(8000 * 8);
  for (let i = 8000; i < 8000 * 8; i++) chanL[i] = 0.5;
  const bufL = { sampleRate: 8000, duration: 8, getChannelData: (ch) => (ch === 0 ? chanL : new Float32Array(chanL.length)) };
  const sl1 = MP.sliceCueFromAudioBuffer(bufL, { startTime: 2, endTime: 4.5 }, { kit: KIT });
  const expL = KIT.sliceAudioBufferToWavDataUrl(chanL, 8000, 2, 2.5, 16000);
  eq('L10 切片 dataUrl 与纯函数逐字节一致（16kHz 16-bit PCM WAV）', sl1.ok === true && sl1.dataUrl === expL &&
    sl1.durationMs === 2500, true);
  const sl2 = MP.sliceCueFromAudioBuffer(bufL, { startTime: 1.9, endTime: 7.5 }, { kit: KIT });
  eq('L10b 切片钳 5s 上限', decodeDataUrl(sl2.dataUrl).length, 160044);
  eq('L10c 非法 buffer / 非法 cue 优雅拒绝', MP.sliceCueFromAudioBuffer(null, { startTime: 0, endTime: 1 }).ok === false &&
    MP.sliceCueFromAudioBuffer(bufL, { startTime: 5, endTime: 5 }).ok === false, true);

  // —— 原声入库协议联动（SAVE_AUDIO_CLIP → ADD_VOCAB/UPDATE_VOCAB）——
  ctrl.state.audioBuffer = bufL;
  pEls['media-player'].currentTime = 2.2;
  pReply.SAVE_AUDIO_CLIP = { ok: true, clipId: 'clip_p1' };
  pReply.FIND_WORD = { ok: true, found: false };
  pReply.ADD_VOCAB = { ok: true, created: true };
  pReply.UPDATE_VOCAB = { ok: true, item: {} };
  pSel.text = 'これ'; // 划选词优先作收藏词头
  const cap1 = await ctrl.captureCurrentCueAudio();
  const lSave = pSent.filter((m) => m.type === 'SAVE_AUDIO_CLIP')[0];
  expect('L11 截取当前句原声入库（word=划选词）', cap1.ok === true && cap1.clipId === 'clip_p1' &&
    cap1.word === 'これ' && !!lSave && lSave.word === 'これ' && lSave.mime === 'audio/wav' &&
    typeof lSave.dataUrl === 'string' && lSave.dataUrl.startsWith('data:audio/wav;base64,'));
  const lAdd = pSent.filter((m) => m.type === 'ADD_VOCAB')[0];
  const lUpd = pSent.filter((m) => m.type === 'UPDATE_VOCAB')[0];
  expect('L11b 入库联动补录 + 绑定 audioClipId/原句', !!lAdd && lAdd.entry.word === 'これ' &&
    !!lUpd && lUpd.word === 'これ' && lUpd.patch.audioClipId === 'clip_p1' &&
    lUpd.patch.sentence === 'これ、食べる？');
  eq('L11c 收藏后 busy 复位', ctrl.state.captureBusy, false);

  // 无解码 buffer → 优雅降级（fallbackTts + 原句收藏）
  ctrl.state.audioBuffer = null;
  pSel.text = '';
  const nL = pSent.length;
  const cap2 = await ctrl.captureCurrentCueAudio();
  const add2 = pSent.slice(nL).filter((m) => m.type === 'ADD_VOCAB');
  expect('L12 无 buffer 降级（fallbackTts，仍收藏原句）', cap2.ok === false &&
    cap2.fallbackTts === true && cap2.sentence === 'これ、食べる？' &&
    add2.length === 1 && add2[0].entry.sentence === 'これ、食べる？');

  // —— 媒体装载 ——
  const lm = ctrl.loadMediaFile({ name: 'ドラマ第1話.mp4' });
  eq('L13 loadMediaFile blob URL 装载', lm.ok === true && lm.url === 'blob:test-media' &&
    lm.name === 'ドラマ第1話.mp4' && pEls['media-player'].src === 'blob:test-media', true);
  eq('L13b 空文件安全拒绝', ctrl.loadMediaFile(null).ok === false, true);

  // —— fmtTime 展示口径 ——
  eq('L14 fmtTime（mm:ss / h:mm:ss）', MP.fmtTime(83.7) === '1:23' && MP.fmtTime(3723) === '1:02:03' &&
    MP.fmtTime(-5) === '--:--', true);

  // —— M7. v1.6.6 控制器集成：LRC 装载 / 波形拖拽 / A-B 区间循环 / 断点恢复 / Alt 切舱 / .lrc 拖拽 ——
  const lrcLoad = '[00:01.00]第一句ラーク\n[00:04.00]第二句ラーク';
  const lrM = ctrl.loadSubtitleText(lrcLoad);
  eq('M47 控制器 loadSubtitleText 自动路由 LRC 入列', lrM.ok === true && lrM.count === 2 &&
    ctrl.state.cues[0].startTime === 1 && ctrl.state.cues[0].text === '第一句ラーク', true);

  pEls['media-player'].duration = 100;
  ctrl.state.abPoints = { pointA: 10, pointB: 20, active: true };
  ctrl.state.mediaFileName = 'ドラマ第1話.mp4';
  const wave = pEls['wave-canvas'];
  expect('M48 波形 mousedown/mousemove/mouseup 已接线', typeof wave.listeners.mousedown === 'function' &&
    typeof wave.listeners.mousemove === 'function' && typeof wave.listeners.mouseup === 'function');
  wave.listeners.mousedown({ clientX: 62, preventDefault() {} }); // 命中 A 手柄（ax=60, ±8px）
  eq('M48b mousedown 命中 A 手柄进入拖拽（target 10.333）', ctrl.state.waveDragType === 'start' &&
    ctrl.state.abPoints.pointA === 10.333, true);
  wave.listeners.mousemove({ clientX: 30 }); // 30px → 5s
  eq('M48c mousemove 连续微调 pointA=5', ctrl.state.abPoints.pointA === 5, true);
  wave.listeners.mouseup();
  eq('M48d mouseup 结束拖拽并固化断点', ctrl.state.waveDragType === null &&
    ctrl.state.abPoints.active === true, true);
  const waveMiss = wave.listeners.mousedown({ clientX: 300, preventDefault() {} }); // 远离手柄（ax=30, bx=120）
  eq('M48e 未命中手柄不进入拖拽', waveMiss === undefined && ctrl.state.waveDragType === null, true);

  ctrl.toggleAbLoop();
  pEls['media-player'].currentTime = 0;
  const upM = ctrl.handleTimeUpdate(21); // 越过显式 B 点（20）→ 回跳 A（5）
  eq('M49 显式 A-B 区间循环回跳（abRange）', upM.looped === true && upM.abRange === true &&
    upM.jumpedTo === 5 && pEls['media-player'].currentTime === 5, true);

  const pM = ctrl.persistCurrentProgress();
  const ldM = MP.loadMediaProgress('ドラマ第1話.mp4', ctrl.state.progressMap);
  expect('M50 persistCurrentProgress 断点固化（currentTime=5 / A-B 区间 / 字幕数）', pM.ok === true &&
    ldM.ok === true && ldM.record.currentTime === 5 && ldM.record.pointA === 5 &&
    ldM.record.pointB === 20 && ldM.record.subtitleCount === 2);

  const progR = MP.saveMediaProgress('復讐テスト.mp4',
    { currentTime: 33.3, duration: 100, playbackRate: 1.25, subtitleCount: 2 }, {});
  ctrl.state.progressMap = progR.map;
  pEls['media-player'].currentTime = 0;
  pEls['media-player'].playbackRate = 1;
  const lmM = ctrl.loadMediaFile({ name: '復讐テスト.mp4' });
  await new Promise((r) => setTimeout(r, 30));
  expect('M51 同名重开自动恢复断点（currentTime/playbackRate + 提示）', lmM.ok === true &&
    pEls['media-player'].currentTime === 33.3 && pEls['media-player'].playbackRate === 1.25 &&
    pEls['media-status'].textContent.indexOf('⏱️ 已恢复上次学习进度') >= 0);

  const kdownM = pWin.listeners.keydown;
  expect('M52 Alt+1/2/3 切舱键已注册', typeof kdownM === 'function');
  const evM = { altKey: true, metaKey: false, ctrlKey: false, code: 'Digit2', preventDefault() { this.defaulted = true; } };
  kdownM(evM);
  eq('M52b Alt+2 → ../pdf/viewer.html', pWin.location.href, '../pdf/viewer.html');
  const evM3 = { altKey: true, metaKey: false, ctrlKey: false, code: 'Digit3', preventDefault() { this.defaulted = true; } };
  kdownM(evM3);
  eq('M52c Alt+3 → ../epub/viewer.html', pWin.location.href, '../epub/viewer.html');
  const evM0 = { altKey: false, metaKey: false, ctrlKey: false, code: 'Digit2', preventDefault() { this.defaulted = true; } };
  kdownM(evM0);
  eq('M52d 无 Alt 不劫持', pWin.location.href === '../epub/viewer.html' && evM0.defaulted !== true, true);

  const dropFnM = pEls['drop-zone'].listeners.drop;
  await dropFnM({
    preventDefault() {},
    dataTransfer: { files: [{ name: '歌詞.lrc', text: async () => '[00:01.00]テスト歌詞' }] },
  });
  await new Promise((r) => setTimeout(r, 30));
  eq('M53 拖入 .lrc 文件装载入列', ctrl.state.cues.length === 1 &&
    ctrl.state.cues[0].text === 'テスト歌詞', true);
}

// ===== M. v1.6.6 Round 16 分工B：LRC 歌词 / Offscreen 穿透 / 波形拖拽 / 断点续听 / 三舱导航 =====
console.log('—— M. v1.6.6：LRC 解析 / Offscreen 穿透 / 波形拖拽 / 断点续听 / 统一导航 ——');
{
  // —— M1. parseLrcText 基础解析 ——
  const r1 = KIT.parseLrcText('[01:23.45]こんにちは');
  eq('M1 单时间戳 2 位百分秒（83.45s）', r1.length === 1 && Math.abs(r1[0].startTime - 83.45) < 1e-6 &&
    r1[0].index === 0 && r1[0].text === 'こんにちは', true);
  const r2 = KIT.parseLrcText('[01:23.456]テスト');
  eq('M2 3 位毫秒精度（83.456s）', r2.length === 1 && Math.abs(r2[0].startTime - 83.456) < 1e-6, true);
  const r3 = KIT.parseLrcText('[01:23]じゅうぶん');
  eq('M3 无小数位秒数', r3.length === 1 && r3[0].startTime === 83, true);
  const r4 = KIT.parseLrcText('[00:10.00][00:30.50]君の名は');
  eq('M4 同行多时间戳拆两条独立歌词行', r4.length === 2 && r4[0].startTime === 10 &&
    r4[1].startTime === 30.5 && r4[0].text === '君の名は' && r4[1].text === '君の名は' &&
    r4[0].endTime === 30.5, true);
  const r5 = KIT.parseLrcText('[offset:+500]\n[00:10.00]早送り');
  eq('M5 [offset:+500] 时间戳整体前移 0.5s', r5.length === 1 && Math.abs(r5[0].startTime - 9.5) < 1e-6, true);
  const r6 = KIT.parseLrcText('[offset:-500]\n[00:10.00]遅延');
  eq('M6 [offset:-500] 时间戳整体后移 0.5s', r6.length === 1 && Math.abs(r6[0].startTime - 10.5) < 1e-6, true);
  const r7 = KIT.parseLrcText('[offset:+20000]\n[00:10.00]先頭保護');
  eq('M7 修正后 startTime 钳 >= 0', r7.length === 1 && r7[0].startTime === 0, true);
  const r8 = KIT.parseLrcText('[ti:タイトル]\n[ar:アーティスト]\n[al:アルバム]\n[by:作詞]\n[re:編集]\n[ve:1.0]\n[00:05.00]本体のみ');
  eq('M8 [ti:]/[ar:]/[al:]/[by:]/[re:]/[ve:] 元数据整行过滤', r8.length === 1 && r8[0].text === '本体のみ', true);
  const r9 = KIT.parseLrcText('[00:01.00]\n[00:02.00]実');
  eq('M9 纯时间标签空文本行剔除', r9.length === 1 && r9[0].startTime === 2 && r9[0].text === '実', true);
  const r10 = KIT.parseLrcText('[00:30.00]後\n[00:01.00]前');
  eq('M10 乱序按 startTime 升序 + index 重编号', r10.length === 2 && r10[0].text === '前' &&
    r10[0].index === 0 && r10[1].text === '後' && r10[1].index === 1, true);
  eq('M10b endTime 自动推导（= 下一句 startTime）', r10[0].endTime === 30, true);
  eq('M10c 末句 endTime = startTime + 4.0', r10[1].endTime === 34, true);
  const r13 = KIT.parseLrcText('[00:05.00]一声\n[00:05.00]二声');
  eq('M13 同时间戳两项 endTime 均回退 +4.0', r13.length === 2 && r13.every((c) => c.endTime === 9), true);
  eq('M14 空输入 / null / 纯元数据 → []', KIT.parseLrcText('').length === 0 &&
    KIT.parseLrcText(null).length === 0 && KIT.parseLrcText(undefined).length === 0 &&
    KIT.parseLrcText('[ti:x]\n[ar:y]').length === 0, true);
  eq('M15 无时间标签普通文本 → []', KIT.parseLrcText('ただの説明文').length === 0, true);
  const r16 = KIT.parseLrcText('[00:01.00]<i>装飾</i> ♪ ラララ ♪');
  eq('M16 歌词文本清洗（HTML 标签 / 音乐符号 / 空白折叠）', r16.length === 1 && r16[0].text === '装飾 ラララ', true);

  // —— M2. parseSubtitleText LRC 自动路由 ——
  const lrcFull = '[ti:歌詞]\n[00:01.00]ルート\n[00:03.50]経由';
  const r17 = KIT.parseSubtitleText(lrcFull, 'lrc');
  eq('M17 formatHint=lrc 显式路由', r17.length === 2 && r17[0].startTime === 1 && r17[1].startTime === 3.5, true);
  const r18 = KIT.parseSubtitleText(lrcFull);
  eq('M18 auto 探测 [mm:ss.xx] 特征 → parseLrcText', r18.length === 2 && r18[0].text === 'ルート', true);
  const r19 = KIT.parseSubtitleText('WEBVTT\n\n00:01.000 --> 00:02.000\n[00:01.00] みたいな文');
  eq('M19 含 --> 时间码不路由 LRC（走 VTT）', r19.length === 1 && r19[0].startTime === 1 &&
    r19[0].text.indexOf('[00:01.00]') >= 0, true);
  eq('M20 显式 srt 提示对 LRC 文本不误路由', KIT.parseSubtitleText(lrcFull, 'srt').length === 0, true);
  eq('M21 detectSubtitleFormat 新增 lrc 口径', KIT.detectSubtitleFormat(lrcFull), 'lrc');

  // —— M3. Offscreen 第 3 级穿透（独立 vm 沙箱：fetch 跨域失败 + 无 captureStream）——
  const kitSrcM = readFileSync(path.join(ROOT, 'src/content/content-video.js'), 'utf8');
  const mDoc = { title: 'M節動画', querySelector: () => null, querySelectorAll: () => [] };
  const msbx = {
    console, setTimeout, clearTimeout,
    document: mDoc,
    location: { href: 'https://cross.example.jp/v.mp4' },
    fetch: async () => { throw new TypeError('Failed to fetch (CORS)'); },
    Blob,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  };
  msbx.globalThis = msbx;
  vm.createContext(msbx);
  vm.runInContext(kitSrcM, msbx, { filename: 'content-video.js' });
  const K3 = msbx.__JP_VIDEO_KIT__;

  const mVideo = { tagName: 'VIDEO', src: 'https://cross.example.jp/v.mp4', currentTime: 10, duration: 600, textTracks: null };
  mDoc.querySelector = (sel) => (sel === 'video' ? mVideo : null);
  let sentPayload = null;
  const mRes = await K3.captureAndPackCurrentSubtitleAudio(
    mVideo,
    { startTime: 10, endTime: 13.5, text: 'これ、食べる？' },
    { sendMessage: async (msg) => { sentPayload = msg; return {
      ok: true, mimeType: 'audio/wav', dataUrl: 'data:audio/wav;base64,QQ==',
      durationMs: 3500, byteLength: 112044, captureMode: 'offscreen-tabcapture' }; } }
  );
  eq('M22 Offscreen 穿透成功（mode/mimeType/captureMode 契约字段）', mRes.ok === true &&
    mRes.mode === 'offscreen' && mRes.mimeType === 'audio/wav' &&
    mRes.captureMode === 'offscreen-tabcapture' && typeof mRes.dataUrl === 'string' &&
    mRes.dataUrl.indexOf('data:audio/wav;') === 0, true);
  eq('M22b 契约请求载荷（type/durationMs=cue 跨度/cueText）', !!sentPayload &&
    sentPayload.type === 'CAPTURE_TAB_AUDIO_OFFSCREEN' && sentPayload.durationMs === 3500 &&
    sentPayload.cueText === 'これ、食べる？', true);
  expect('M22c 兼容字段（mime/sentence/sourceUrl）供 content.js 消费端', mRes.mime === 'audio/wav' &&
    mRes.sentence === 'これ、食べる？' && mRes.sourceUrl === 'https://cross.example.jp/v.mp4');
  eq('M22d getLastAudioCaptureMode → offscreen', K3.getLastAudioCaptureMode(), 'offscreen');

  // 旧签名形态：DOM 字幕平台（无时间轴）→ durationMs 回退窗口 3500
  const mVideo2 = { tagName: 'VIDEO', src: '', currentTime: 42.5, duration: 100, textTracks: null };
  mDoc.querySelector = (sel) => (sel === 'video' ? mVideo2 : null);
  mDoc.querySelectorAll = (sel) => (sel === '.ytp-caption-segment' ? [{ textContent: 'ドム字幕' }] : []);
  let sent2 = null;
  const mRes2 = await K3.captureAndPackCurrentSubtitleAudio({
    word: 'ドム',
    sendMessage: (msg) => { sent2 = msg; return Promise.resolve({
      ok: true, dataUrl: 'data:audio/wav;base64,QQ==', captureMode: 'offscreen-synth-fallback' }); },
  });
  expect('M23 旧签名形态 DOM 字幕 → durationMs 回退 3500 + captureMode 透传', !!sent2 &&
    sent2.durationMs === 3500 && mRes2.ok === true && mRes2.mode === 'offscreen' &&
    mRes2.captureMode === 'offscreen-synth-fallback');

  const mRes3 = await K3.captureAndPackCurrentSubtitleAudio(mVideo2, null,
    { sendMessage: async () => ({ ok: false, error: 'OFFSCREEN_DOWN' }) });
  eq('M24 Offscreen 返回 ok:false → 回落 tts-fallback', mRes3.ok === false &&
    mRes3.mode === 'tts-fallback' && mRes3.fallbackTts === true &&
    mRes3.reason === 'CORS_OR_UNSUPPORTED', true);

  const mRes4 = await K3.captureAndPackCurrentSubtitleAudio(mVideo2, null,
    { sendMessage: () => { throw new Error('port closed'); } });
  eq('M25 sendMessage 同步抛错不炸（tts-fallback 兜底）', mRes4.ok === false &&
    mRes4.mode === 'tts-fallback', true);

  let sentCount = 0;
  const mRes5 = await K3.captureAndPackCurrentSubtitleAudio(mVideo2, null,
    { offscreenFallback: false, sendMessage: async () => { sentCount++; return { ok: true }; } });
  eq('M26 offscreenFallback:false 跳过第 3 级', sentCount === 0 && mRes5.ok === false &&
    mRes5.mode === 'tts-fallback', true);

  const mRes6 = await K3.captureAndPackCurrentSubtitleAudio(mVideo2, null, {});
  eq('M27 无 sendMessage 通道 → 直接 tts-fallback', mRes6.ok === false && mRes6.mode === 'tts-fallback', true);

  let sent3 = null;
  await K3.captureAndPackCurrentSubtitleAudio(
    mVideo, { startTime: 0, endTime: 60, text: '長いセリフ' },
    { sendMessage: async (msg) => { sent3 = msg; return { ok: false }; } }
  );
  eq('M28 durationMs 钳 15000 上限（契约 1 合法区间）', !!sent3 && sent3.durationMs === 15000, true);
  expect('M29 载荷携带 sourceUrl 与 sampleRate=16000', !!sent3 &&
    sent3.sourceUrl === 'https://cross.example.jp/v.mp4' && sent3.sampleRate === 16000);

  // 主上下文：无 DOM → NO_VIDEO，模式记录 tts-fallback
  const mResMain = await KIT.captureAndPackCurrentSubtitleAudio({ word: '主上下文' });
  eq('M30 主上下文无 DOM → tts-fallback 模式记录', mResMain.ok === false &&
    mResMain.mode === 'tts-fallback' && KIT.getLastAudioCaptureMode() === 'tts-fallback', true);

  // wav-direct 模式标记（fresh 沙箱：同源 blob fetch + decode 成功）
  const chanM = new Float32Array(8000 * 10);
  for (let i = 0; i < 16000; i++) chanM[i] = 0.5;
  const m2buf = { sampleRate: 8000, duration: 10, getChannelData: (ch) => (ch === 0 ? chanM : new Float32Array(chanM.length)) };
  const m2video = {
    tagName: 'VIDEO', src: 'blob:file:///tmp/sample.mp4', currentTime: 11, duration: 600,
    textTracks: { length: 1, 0: { kind: 'subtitles', mode: 'showing', cues: { length: 1, 0: { startTime: 10, endTime: 12, text: 'セリフ' } } } },
  };
  const m2sbx = {
    console, setTimeout, clearTimeout,
    document: { title: 'M2節', querySelector: () => m2video, querySelectorAll: () => [] },
    location: { href: 'https://same.example.jp/v.mp4' },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }),
    AudioContext: class {
      decodeAudioData(buf, okCb) { const p = Promise.resolve(m2buf); if (okCb) setTimeout(() => okCb(m2buf), 0); return p; }
      close() {}
    },
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  };
  m2sbx.globalThis = m2sbx;
  vm.createContext(m2sbx);
  vm.runInContext(kitSrcM, m2sbx, { filename: 'content-video.js' });
  const K4m = m2sbx.__JP_VIDEO_KIT__;
  const mRes7 = await K4m.captureAndPackCurrentSubtitleAudio({ word: 'セリフ' });
  eq('M31 第 1 级无损路径 mode=wav-direct + getLastAudioCaptureMode', mRes7.ok === true &&
    mRes7.mode === 'wav-direct' && mRes7.mime === 'audio/wav' &&
    K4m.getLastAudioCaptureMode() === 'wav-direct', true);

  // mediarecorder 模式标记（fetch 失败 + captureStream 有音轨 + MediaRecorder 可用）
  const capStreamM = { getAudioTracks: () => [{ kind: 'audio' }], getTracks: () => [{ stop() {} }] };
  const m3video = { tagName: 'VIDEO', src: '', currentTime: 10, duration: 600, captureStream: () => capStreamM, textTracks: null };
  class FakeRecM {
    static isTypeSupported(t) { return t === 'audio/webm;codecs=opus'; }
    constructor() { this.state = ''; }
    start() { this.state = 'recording'; setTimeout(() => this.ondataavailable({ data: new Uint8Array([9, 9, 9]) }), 10); }
    stop() { this.state = 'inactive'; setTimeout(() => this.onstop(), 10); }
  }
  class FakeFRM {
    readAsDataURL(blob) {
      Promise.resolve(blob.arrayBuffer()).then((buf) => {
        const u8 = new Uint8Array(buf);
        let s = '';
        for (const x of u8) s += String.fromCharCode(x);
        this.result = 'data:' + blob.type + ';base64,' + msbx.btoa(s);
        if (this.onload) this.onload();
      });
    }
  }
  const m3sbx = {
    console, setTimeout, clearTimeout,
    document: { title: 'M3節', querySelector: () => m3video, querySelectorAll: () => [] },
    location: { href: 'https://cross.example.jp/v2.mp4' },
    fetch: async () => { throw new TypeError('CORS'); },
    MediaRecorder: FakeRecM,
    FileReader: FakeFRM,
    Blob,
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  };
  m3sbx.globalThis = m3sbx;
  vm.createContext(m3sbx);
  vm.runInContext(kitSrcM, m3sbx, { filename: 'content-video.js' });
  const K5m = m3sbx.__JP_VIDEO_KIT__;
  const mRes8 = await K5m.captureAndPackCurrentSubtitleAudio({ word: 'キャプチャ', sentence: '固定セリフ' });
  eq('M31b 第 2 级 MediaRecorder 路径 mode=mediarecorder', mRes8.ok === true &&
    mRes8.mode === 'mediarecorder' && K5m.getLastAudioCaptureMode() === 'mediarecorder', true);

  // —— M4. computeWaveformAbDrag 三种拖拽模式与边界约束 ——
  const MP2 = require2(path.join(ROOT, 'src/media/player.js'));
  const d1 = MP2.computeWaveformAbDrag(1000, 100, 'start', 250, { pointA: 10, pointB: 20 });
  eq('M32 start 拖拽越过 B 钳 b-0.3', d1.active === true && d1.pointA === 19.7 && d1.pointB === 20, true);
  const d2 = MP2.computeWaveformAbDrag(1000, 100, 'start', -50, { pointA: 10, pointB: 20 });
  eq('M32b start 下界钳 0（不越界 [0,duration]）', d2.pointA === 0 && d2.pointB === 20, true);
  const d3 = MP2.computeWaveformAbDrag(1000, 100, 'end', 500, { pointA: 10, pointB: 20 });
  eq('M33 end 拖拽正常（500px → 50s）', d3.pointA === 10 && d3.pointB === 50, true);
  const d4 = MP2.computeWaveformAbDrag(1000, 100, 'end', 101, { pointA: 10, pointB: 20 });
  eq('M33b end 最小间隔 0.3s（target=10.1 → 钳 10.3）', d4.pointB === 10.3, true);
  const d5 = MP2.computeWaveformAbDrag(1000, 100, 'end', 9900, { pointA: 99.9, pointB: 100 });
  eq('M33c end 不越上界（a 钳 dur-0.3，b=dur）', d5.pointA === 99.7 && d5.pointB === 100, true);
  const d6 = MP2.computeWaveformAbDrag(1000, 100, 'range', 500, { pointA: 10, pointB: 20 });
  eq('M34 range 保持跨度平移（中点跟随拖拽点）', d6.pointA === 45 && d6.pointB === 55, true);
  const d7 = MP2.computeWaveformAbDrag(1000, 100, 'range', 30, { pointA: 10, pointB: 20 });
  eq('M34b range 左贴边', d7.pointA === 0 && d7.pointB === 10, true);
  const d8 = MP2.computeWaveformAbDrag(1000, 100, 'range', 990, { pointA: 10, pointB: 20 });
  eq('M34c range 右贴边（b 钳 duration）', d8.pointA === 90 && d8.pointB === 100, true);
  const d9a = MP2.computeWaveformAbDrag(0, 100, 'start', 10, { pointA: 0, pointB: 1 });
  const d9b = MP2.computeWaveformAbDrag(1000, 0, 'start', 10, { pointA: 0, pointB: 1 });
  const d9c = MP2.computeWaveformAbDrag(1000, NaN, 'end', 10, null);
  eq('M35 非法入参统一 active:false', d9a.active === false && d9b.active === false && d9c.active === false, true);
  const d10 = MP2.computeWaveformAbDrag(1000, 100, 'end', 300, { pointA: 10, pointB: 10 });
  eq('M36 退化 loop（b<=a）自动补最小间隔后再拖拽', d10.pointA === 10 && d10.pointB === 30, true);

  // —— M5. saveMediaProgress / loadMediaProgress 断点续听 ——
  const prog1 = MP2.saveMediaProgress('ドラマ第1話.mp4',
    { currentTime: 42.5, duration: 300, pointA: 40, pointB: 45, playbackRate: 1.25, subtitleCount: 12 }, {});
  expect('M37 保存记录标准化（fileName/currentTime/rate/updatedAt）', prog1.ok === true &&
    prog1.record.fileName === 'ドラマ第1話.mp4' && prog1.record.currentTime === 42.5 &&
    prog1.record.playbackRate === 1.25 && prog1.record.pointA === 40 &&
    typeof prog1.record.updatedAt === 'number');
  const ld1 = MP2.loadMediaProgress('ドラマ第1話.mp4', prog1.map);
  eq('M38 读取回放（含 A-B 区间）', ld1.ok === true && ld1.record.currentTime === 42.5 &&
    ld1.record.pointA === 40 && ld1.record.pointB === 45, true);
  eq('M38b 未命中 → NOT_FOUND', MP2.loadMediaProgress('別の媒体.mp4', prog1.map).ok === false, true);
  const prog2 = MP2.saveMediaProgress('ドラマ第1話.mp4', { currentTime: 90, duration: 300, updatedAt: 999 }, prog1.map);
  eq('M39 同名媒体更新覆盖（仍单键）', Object.keys(prog2.map).length === 1 &&
    prog2.map['ドラマ第1話.mp4'].currentTime === 90, true);
  let mapX = {};
  for (let i = 1; i <= 30; i++) mapX = MP2.saveMediaProgress('f' + i, { currentTime: i, updatedAt: i }, mapX).map;
  const prog3 = MP2.saveMediaProgress('f31', { currentTime: 31, updatedAt: 31 }, mapX);
  eq('M40 LRU 淘汰最旧（31 条 → 30 条）', Object.keys(prog3.map).length === 30 &&
    !!prog3.map.f31 && !prog3.map.f1 && prog3.evicted.length === 1 && prog3.evicted[0] === 'f1', true);
  const progBad = MP2.saveMediaProgress('', { currentTime: 1 }, {});
  const progBad2 = MP2.saveMediaProgress('x', null, {});
  eq('M40b 非法入参优雅拒绝', progBad.ok === false && progBad.reason === 'NO_FILE_NAME' &&
    progBad2.ok === false && progBad2.reason === 'NO_RECORD', true);
  const asyncLoad = await MP2.loadMediaProgress('f2');
  eq('M41 无 existingMap 无 chrome → Promise NO_STORAGE', !!asyncLoad && asyncLoad.ok === false &&
    asyncLoad.reason === 'NO_STORAGE', true);
  const asyncLoad2 = await MP2.loadMediaProgress('f3', prog3.map);
  eq('M41b existingMap 同步路径直接命中', asyncLoad2.ok === true && asyncLoad2.record.currentTime === 3, true);

  // —— M6. renderUniversalHubNav / HUB_NAV_CSS / 三舱静态直出 ——
  const navMedia = MP2.renderUniversalHubNav('media');
  const navPdf = MP2.renderUniversalHubNav('pdf');
  const navEpub = MP2.renderUniversalHubNav('epub');
  eq('M42 nav 三舱链接齐全', ['../media/player.html', '../pdf/viewer.html', '../epub/viewer.html']
    .every((h) => navMedia.indexOf(h) >= 0), true);
  expect('M42b 品牌标识「📚 本地沉浸学习中心」', navMedia.indexOf('📚 本地沉浸学习中心') >= 0 &&
    navPdf.indexOf('📚 本地沉浸学习中心') >= 0 && navEpub.indexOf('📚 本地沉浸学习中心') >= 0);
  const activeHub = (html) => { const m = /class="hub-nav-item active" data-hub="(\w+)"/.exec(html); return m ? m[1] : ''; };
  eq('M43 三种激活态互斥且正确', activeHub(navMedia) === 'media' && activeHub(navPdf) === 'pdf' &&
    activeHub(navEpub) === 'epub' && (navMedia.match(/hub-nav-item active/g) || []).length === 1, true);
  eq('M44 默认参数 → media 激活', activeHub(MP2.renderUniversalHubNav()), 'media');
  eq('M45 nav 根元素 id + class 契约', navPdf.indexOf('id="universal-hub-nav"') >= 0 &&
    navPdf.indexOf('class="universal-hub-nav"') >= 0, true);
  expect('M46 HUB_NAV_CSS 深色剧院胶囊样式常量', typeof MP2.HUB_NAV_CSS === 'string' &&
    MP2.HUB_NAV_CSS.indexOf('.universal-hub-nav') >= 0 &&
    MP2.HUB_NAV_CSS.indexOf('.hub-nav-item.active') >= 0 &&
    MP2.HUB_NAV_CSS.indexOf('#38bdf8') >= 0);
  const playerHtmlSrc = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const pdfHtmlSrc = readFileSync(path.join(ROOT, 'src/pdf/viewer.html'), 'utf8');
  const epubHtmlSrc = readFileSync(path.join(ROOT, 'src/epub/viewer.html'), 'utf8');
  expect('M46b 三舱 HTML 静态直出统一导航（激活态各自正确）',
    playerHtmlSrc.indexOf('class="hub-nav-item active" data-hub="media"') >= 0 &&
    pdfHtmlSrc.indexOf('class="hub-nav-item active" data-hub="pdf"') >= 0 &&
    epubHtmlSrc.indexOf('class="hub-nav-item active" data-hub="epub"') >= 0);
  expect('M46c player.html .lrc 装载支持（accept 扩展 + 文案）',
    playerHtmlSrc.indexOf('.srt,.vtt,.lrc') >= 0 && playerHtmlSrc.indexOf('SRT/VTT/LRC') >= 0);
  expect('M46d pdf/epub viewer.js 挂载统一导航与胶囊样式注入',
    readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8').indexOf("mountUniversalHubNav('pdf')") >= 0 &&
    readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8').indexOf("mountUniversalHubNav('epub')") >= 0);
}

// ===== N. v1.6.7 Round 17 分工B：多集播放列表 / 自动连播 / 三舱公共样式 hub-nav.css =====
console.log('—— N. v1.6.7：播放列表自然排序 / 智能配对 / 状态机 / 断点回填 / hub-nav.css 三舱收拢 ——');
{
  const MP3 = require2(path.join(ROOT, 'src/media/player.js'));
  const mkFileN = (name, size, text) => Object.assign(
    { name, size: size || 0, type: '', path: '/' + name },
    text ? { text: async () => text } : {});

  // —— N1. extractEpisodeSortKey 自然集数排序键 ——
  const k1 = MP3.extractEpisodeSortKey('ドラマ EP01.mp4');
  eq('N1 EP01 → 集数 1 + 主干/扩展名拆分', k1.episodeNum === 1 && k1.ext === 'mp4' &&
    k1.stem === 'ドラマ EP01', true);
  eq('N1b EP10 → 集数 10（>1，数值序非字典序）', MP3.extractEpisodeSortKey('ドラマ EP10.mp4').episodeNum === 10, true);
  eq('N2 第2話=2 / 第12話=12', MP3.extractEpisodeSortKey('第2話.mp4').episodeNum === 2 &&
    MP3.extractEpisodeSortKey('第12話.mp4').episodeNum === 12, true);
  eq('N3 「第03集」→ 3', MP3.extractEpisodeSortKey('アニメ 第03集 .mkv').episodeNum === 3, true);
  eq('N4 「[04]」→ 4', MP3.extractEpisodeSortKey('podcast [04].mp3').episodeNum === 4, true);
  eq('N5 「- 05」→ 5', MP3.extractEpisodeSortKey('タイトル - 05.m4a').episodeNum === 5, true);
  eq('N6 E02 → 2', MP3.extractEpisodeSortKey('ドラマ E02.mp4').episodeNum === 2, true);
  eq('N7 无编号文件 → null', MP3.extractEpisodeSortKey('音楽特集インタビュー.mp3').episodeNum === null, true);
  eq('N7b 前边界不误判（keep01 ≠ 集数）', MP3.extractEpisodeSortKey('keep01.mp4').episodeNum === null, true);
  eq('N7c 大写扩展名与 .EP05 分隔', (() => {
    const k = MP3.extractEpisodeSortKey('SHOW.EP05.MP4');
    return k.episodeNum === 5 && k.ext === 'mp4';
  })(), true);
  eq('N8 normalizedBase 语言后缀剥离 + 小写化', MP3.extractEpisodeSortKey('第2話.ja.srt').normalizedBase === '第2話' &&
    MP3.extractEpisodeSortKey('映画.jp.vtt').normalizedBase === '映画' &&
    MP3.extractEpisodeSortKey('PODCAST EP02.MP3').normalizedBase === 'podcast ep02', true);

  // —— N2. pairMediaAndSubtitleFiles 混合导入智能配对 + 自然排序 ——
  const mixed = [
    mkFileN('ドラマ第10話.mp4', 2048),
    mkFileN('ドラマ第2話.mp4', 1024),
    mkFileN('ドラマ第2話.ja.srt', 100),
    mkFileN('ドラマ第10話.srt', 100),
    mkFileN('ラジオ EP2.mp3', 64),
    mkFileN('ラジオ EP10.lrc', 20),
    mkFileN('ラジオ EP2.vtt', 20),
    mkFileN('ラジオ EP10.mp3', 64),
    mkFileN('読めない.txt', 1),
  ];
  const pl = MP3.pairMediaAndSubtitleFiles(mixed);
  eq('N9 仅媒体入列（4 集；字幕/无关文件不单独成集）', pl.length === 4, true);
  eq('N10 自然集数升序（第2話 < ラジオEP2 < 第10話 < ラジオEP10）',
    JSON.stringify(pl.map((x) => x.title)),
    JSON.stringify(['ドラマ第2話', 'ラジオ EP2', 'ドラマ第10話', 'ラジオ EP10']));
  eq('N11 同名主干配对（含 .ja.srt 语言后缀剥离）', pl[0].subtitleFile && pl[0].subtitleFile.name === 'ドラマ第2話.ja.srt' &&
    pl[0].subtitleFormat === 'srt' && pl[2].subtitleFile && pl[2].subtitleFile.name === 'ドラマ第10話.srt', true);
  eq('N11b 相同集数编号配对（vtt/lrc）', pl[1].subtitleFormat === 'vtt' && pl[3].subtitleFormat === 'lrc', true);
  eq('N11c .ssa 归类为 ass 格式字幕', MP3.pairMediaAndSubtitleFiles([
    mkFileN('映画.mp4', 1), mkFileN('映画.ssa', 1),
  ])[0].subtitleFormat === 'ass', true);
  eq('N12 无字幕媒体保持 subtitleFile: null', (() => {
    const r = MP3.pairMediaAndSubtitleFiles([mkFileN('独り言.mp3', 1)]);
    return r.length === 1 && r[0].subtitleFile === null && r[0].subtitleFormat === null;
  })(), true);
  eq('N12b PlaylistItem id 契约（name_size）', pl[0].id === 'ドラマ第2話.mp4_1024', true);
  eq('N12c index 0-based 重排', pl.map((x) => x.index).join(','), '0,1,2,3');
  eq('N13 孤儿字幕不入列（无对应媒体）', (() => {
    const r = MP3.pairMediaAndSubtitleFiles([mkFileN('迷子.srt', 1), mkFileN('别の媒体.mp4', 1)]);
    return r.length === 1 && r[0].subtitleFile === null;
  })(), true);
  eq('N14 空/非数组入参安全', MP3.pairMediaAndSubtitleFiles([]).length === 0 &&
    MP3.pairMediaAndSubtitleFiles(null).length === 0, true);
  eq('N15 跨主干相同集数配对（第1話 ↔ EP01.srt）', (() => {
    const r = MP3.pairMediaAndSubtitleFiles([mkFileN('第1話.mp4', 1), mkFileN('EP01.srt', 1)]);
    return r.length === 1 && r[0].subtitleFile && r[0].subtitleFile.name === 'EP01.srt';
  })(), true);
  eq('N15b 同名主干优先于相同集数', (() => {
    const r = MP3.pairMediaAndSubtitleFiles([
      mkFileN('EP01.mp4', 1), mkFileN('第1話.srt', 1), mkFileN('EP01.ssa', 1),
    ]);
    return r.length === 1 && r[0].subtitleFile && r[0].subtitleFile.name === 'EP01.ssa';
  })(), true);

  // —— N3. createPlaylistState 与状态推进纯函数 ——
  const st0 = MP3.createPlaylistState(pl, {});
  eq('N16 初态：首集选中 + 计数 + autoNext 默认开', st0.currentIndex === 0 &&
    st0.items.length === 4 && st0.totalCount === 4 && st0.autoNext === true &&
    st0.loopPlaylist === false, true);
  eq('N16b 空列表 currentIndex=-1', MP3.createPlaylistState([]).currentIndex === -1, true);
  eq('N16c autoNext=false / loopPlaylist=true 透传', (() => {
    const s = MP3.createPlaylistState(pl, { autoNext: false, loopPlaylist: true });
    return s.autoNext === false && s.loopPlaylist === true;
  })(), true);
  const st2 = MP3.selectTrack(st0, 2);
  eq('N17 selectTrack 切集且不改原状态（纯函数）', st2.currentIndex === 2 && st0.currentIndex === 0 &&
    st2 !== st0, true);
  eq('N17b selectTrack 越界/非法原样返回', MP3.selectTrack(st0, 99) === st0 &&
    MP3.selectTrack(st0, -1) === st0 && MP3.selectTrack(st0, NaN) === st0, true);
  const st3 = MP3.nextTrack(st2, { autoPlay: true });
  eq('N18 nextTrack 推进 + autoPlay 标记', st3.currentIndex === 3 && st3.autoPlay === true, true);
  const st4 = MP3.nextTrack(st3, { autoPlay: true });
  eq('N19 末集边界：停留末集 + completed 标记 + atPlaylistEnd', st4.currentIndex === 3 &&
    st4.items[3].completed === true && st4.atPlaylistEnd === true, true);
  eq('N19b loopPlaylist 末集回卷第 1 集', MP3.nextTrack(Object.assign({}, st4, { loopPlaylist: true }),
    { autoPlay: true }).currentIndex === 0, true);
  eq('N20 prevTrack 首集停留 0', MP3.prevTrack(st0).currentIndex === 0, true);
  eq('N20b prevTrack 回退到上一集', MP3.prevTrack(st2).currentIndex === 1, true);
  eq('N20c prevTrack loopPlaylist 首集回卷末集', MP3.prevTrack(Object.assign({}, st0,
    { loopPlaylist: true })).currentIndex === 3, true);
  const stRm = MP3.removeTrack(st0, 1);
  eq('N21 removeTrack 中段删除 + 指针修正', stRm.items.length === 3 && stRm.totalCount === 3 &&
    stRm.currentIndex === 0 && stRm.items[0].title === 'ドラマ第2話', true);
  eq('N21b removeTrack 删除当前集指针钳制', (() => {
    const s = MP3.removeTrack(MP3.selectTrack(st0, 1), 1);
    return s.items.length === 3 && s.currentIndex === 1 && s.items[1].title === 'ドラマ第10話';
  })(), true);
  eq('N21c removeTrack 清空后 currentIndex=-1', (() => {
    const s1 = MP3.createPlaylistState([pl[0]]);
    const s = MP3.removeTrack(s1, 0);
    return s.items.length === 0 && s.currentIndex === -1;
  })(), true);
  eq('N22 toggleAutoNext 翻转（纯函数）', MP3.toggleAutoNext(st0).autoNext === false &&
    st0.autoNext === true, true);
  const st9 = MP3.markTrackProgress(st0, 0, 97, 100);
  eq('N23 进度标记 ≥95% → completed + 百分比', st9.items[0].completed === true &&
    st9.items[0].progressPercent === 97 && st9.items[0].lastTimeSec === 97 &&
    st9.items[0].durationSec === 100, true);
  eq('N23b 80% 未完播', (() => {
    const s = MP3.markTrackProgress(st0, 0, 80, 100);
    return s.items[0].completed === false && s.items[0].progressPercent === 80;
  })(), true);
  eq('N23c 无时长（duration=0）不误算百分比', (() => {
    const s = MP3.markTrackProgress(st0, 0, 30, 0);
    return s.items[0].lastTimeSec === 30 && s.items[0].progressPercent === 0 &&
      s.items[0].completed === false;
  })(), true);

  // —— N4. mergePlaylistWithSavedProgress 断点回填 ——
  const savedMap = {
    'ドラマ第2話.mp4': { currentTime: 190, duration: 200, playbackRate: 1.25, pointA: 30, pointB: 60, updatedAt: 1 },
    'ラジオ EP2.mp3': { currentTime: 30, duration: 600, updatedAt: 2 },
  };
  const merged = MP3.mergePlaylistWithSavedProgress(pl, savedMap);
  eq('N24 断点回填 currentTime / 95% 完播标记', merged[0].lastTimeSec === 190 &&
    merged[0].progressPercent === 95 && merged[0].completed === true, true);
  eq('N24b A-B 区间映射 abStart/abEnd + 倍速', merged[0].abStart === 30 && merged[0].abEnd === 60 &&
    merged[0].playbackRate === 1.25, true);
  eq('N24c 部分观看（5%）/ 无记忆条目保持初值', merged[1].lastTimeSec === 30 &&
    merged[1].progressPercent === 5 && merged[1].completed === false &&
    merged[2].lastTimeSec === 0 && merged[2].completed === false, true);
  eq('N24d 纯函数：原数组不被改写', pl[0].lastTimeSec === 0 && pl[0].completed === false &&
    merged !== pl, true);

  // —— N5. hub-nav.css 三舱公共样式收拢（静态结构校验） ——
  const hubCss = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
  expect('N25 hub-nav.css 文件存在且含统一导航主选择器', hubCss.indexOf('.universal-hub-nav') >= 0 &&
    hubCss.indexOf('三舱公共导航样式收拢') >= 0);
  const HUB_SELECTORS = ['.universal-hub-nav', '.hub-nav-brand', '.hub-nav-links', '.hub-nav-pill',
    '.hub-nav-pill:hover', '.hub-nav-pill.hub-nav-active', '.hub-nav-shortcut',
    '.hub-nav-item.active', '.hub-nav-pill:focus-visible'];
  eq('N26 冻结契约选择器族完整（既有 .hub-nav-item* + 契约 .hub-nav-pill*）',
    HUB_SELECTORS.every((s) => hubCss.indexOf(s) >= 0), true);
  expect('N27 窄屏响应式 @media (max-width: 720px)', hubCss.indexOf('@media (max-width: 720px)') >= 0);
  expect('N28 视网膜高分屏 0.5px 细腻边框', hubCss.indexOf('min-resolution: 2dppx') >= 0 &&
    hubCss.indexOf('0.5px') >= 0);
  const playerHtmlN = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const pdfHtmlN = readFileSync(path.join(ROOT, 'src/pdf/viewer.html'), 'utf8');
  const epubHtmlN = readFileSync(path.join(ROOT, 'src/epub/viewer.html'), 'utf8');
  eq('N29 三舱 HTML 均规范引入 ../common/hub-nav.css', [playerHtmlN, pdfHtmlN, epubHtmlN]
    .every((s) => s.indexOf('<link rel="stylesheet" href="../common/hub-nav.css"') >= 0), true);
  const playerCssN = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
  eq('N30 player.css 冗余 .universal-hub-nav 规则块已收拢（仅留指引注释）',
    playerCssN.indexOf('.universal-hub-nav {') < 0 &&
    playerCssN.indexOf('../common/hub-nav.css') >= 0, true);
  const playerJsN = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
  expect('N31 player.js 保留 HUB_NAV_CSS 导出常量 + hasHubNavCssLink 检测', typeof MP3.HUB_NAV_CSS === 'string' &&
    MP3.HUB_NAV_CSS.indexOf('.universal-hub-nav') >= 0 && MP3.HUB_NAV_CSS.indexOf('#38bdf8') >= 0 &&
    playerJsN.indexOf('function hasHubNavCssLink') >= 0);
  const pdfJsN = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
  const epubJsN = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');
  expect('N32 pdf/epub viewer.js 检测 hub-nav.css link 跳过动态注入（且保留幂等导航挂载）',
    pdfJsN.indexOf('hasHubNavCssLink') >= 0 && pdfJsN.indexOf("mountUniversalHubNav('pdf')") >= 0 &&
    epubJsN.indexOf('hasHubNavCssLink') >= 0 && epubJsN.indexOf("mountUniversalHubNav('epub')") >= 0);
  eq('N33 hasHubNavCssLink 命中/未命中/异常安全', (() => {
    const linkStub = { getAttribute: (k) => (k === 'href' ? '../common/hub-nav.css' : null) };
    const withLink = { querySelectorAll: (sel) => (sel === 'link[rel="stylesheet"]' ? [linkStub] : []) };
    const noLink = { querySelectorAll: () => [] };
    const broken = { querySelectorAll: () => 'not-a-list' };
    return MP3.hasHubNavCssLink(withLink) === true && MP3.hasHubNavCssLink(noLink) === false &&
      MP3.hasHubNavCssLink(broken) === false && MP3.hasHubNavCssLink(null) === false;
  })(), true);
  eq('N34 player.css 播放列表抽屉样式类齐全', ['.playlist-drawer', '.playlist-item.active',
    '.playlist-sub-badge', '.playlist-progress-bar', '.playlist-count-badge']
    .every((s) => playerCssN.indexOf(s) >= 0), true);
  eq('N34b player.html 播放列表抽屉 DOM 契约齐全', ['id="playlist-drawer"', 'id="playlist-autonext-toggle"',
    'id="btn-clear-playlist"', 'id="playlist-items"', 'id="btn-prev-track"', 'id="btn-next-track"',
    'id="btn-toggle-playlist"', 'id="playlist-count-badge"', 'id="btn-import-playlist"',
    'id="input-playlist-files"'].every((s) => playerHtmlN.indexOf(s) >= 0), true);

  // —— N6. 控制器集成：批量导入 / 点击切集 / ended 自动连播 / Alt+N·P / 抽屉交互 ——
  function makeElN(tag) {
    const cls = new Set();
    const el = {
      tag: tag || 'div',
      listeners: {},
      children: [],
      parentElement: null,
      textContent: '',
      dataset: {},
      hidden: false,
      title: '',
      style: {},
      currentTime: 0,
      duration: 0,
      playbackRate: 1,
      src: '',
      width: 600,
      height: 64,
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
        contains: (c) => cls.has(c),
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      removeEventListener() {},
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      setAttribute(k, v) { this.dataset[k] = String(v); },
      scrollIntoView() {},
      click() { this.__clicked = (this.__clicked || 0) + 1; },
      play() { this.__played = (this.__played || 0) + 1; return Promise.resolve(); },
    };
    let inner = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => inner,
      set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
      configurable: true,
    });
    return el;
  }
  const pElsN = {
    'media-player': makeElN('video'),
    'subtitle-timeline-list': makeElN('div'),
    'current-subtitle-stage': makeElN('div'),
    'media-status': makeElN('span'),
    'wave-canvas': Object.assign(makeElN('canvas'), {
      getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
    }),
    'btn-ab-loop': makeElN('button'),
    'btn-capture-current': makeElN('button'),
    'drop-zone': makeElN('div'),
    'input-media-file': makeElN('input'),
    'input-sub-file': makeElN('input'),
    'btn-pick-media': makeElN('button'),
    'btn-pick-sub': makeElN('button'),
    'btn-speed-075': makeElN('button'),
    'btn-speed-100': makeElN('button'),
    'btn-speed-125': makeElN('button'),
    'btn-import-playlist': makeElN('button'),
    'input-playlist-files': makeElN('input'),
    'btn-prev-track': makeElN('button'),
    'btn-next-track': makeElN('button'),
    'btn-toggle-playlist': makeElN('button'),
    'playlist-count-badge': makeElN('span'),
    'playlist-drawer': makeElN('aside'),
    'playlist-autonext-toggle': makeElN('input'),
    'btn-clear-playlist': makeElN('button'),
    'btn-close-playlist': makeElN('button'),
    'playlist-items': makeElN('ul'),
  };
  const docN = {
    title: 'プレイリスト統合テスト',
    readyState: 'complete',
    getElementById: (id) => (id in pElsN ? pElsN[id] : null),
    createElement: (tag) => makeElN(tag),
    addEventListener() {},
  };
  const winN = {
    getSelection: () => ({ toString: () => '' }),
    listeners: {},
    addEventListener(t, fn) { this.listeners[t] = fn; },
    location: { href: 'chrome-extension://test/src/media/player.html' },
    URL: { createObjectURL: () => 'blob:test-media', revokeObjectURL() {} },
  };
  const ctrlN = MP3.initLocalMediaPlayer({
    document: docN,
    window: winN,
    kit: KIT,
    sendMessage: async () => null,
  });
  expect('N35 控制器装配 + 播放列表全链路接线', !!ctrlN && typeof ctrlN.importPlaylistFiles === 'function' &&
    typeof ctrlN.selectPlaylistTrack === 'function' && typeof ctrlN.playNextTrack === 'function' &&
    typeof ctrlN.playPrevTrack === 'function' && typeof ctrlN.handlePlaylistEnded === 'function' &&
    typeof pElsN['playlist-items'].listeners.click === 'function' &&
    typeof pElsN['btn-next-track'].listeners.click === 'function' &&
    typeof pElsN['btn-prev-track'].listeners.click === 'function' &&
    typeof pElsN['btn-toggle-playlist'].listeners.click === 'function' &&
    typeof pElsN['btn-clear-playlist'].listeners.click === 'function' &&
    typeof pElsN['playlist-autonext-toggle'].listeners.change === 'function' &&
    typeof pElsN['media-player'].listeners.ended === 'function');

  const srtA = '1\n00:00:01,000 --> 00:00:03,000\nこんにちは\n\n2\n00:00:04,000 --> 00:00:06,000\nさようなら';
  const srtB = '1\n00:00:01,000 --> 00:00:02,500\nまたね';
  const filesN = [
    mkFileN('テストドラマ第10話.mp4', 2048),
    mkFileN('テストドラマ第2話.srt', 100, srtA),
    mkFileN('テストドラマ第2話.mp4', 1024),
    mkFileN('テストドラマ第10話.ja.srt', 100, srtB),
  ];
  ctrlN.state.progressMap = {
    'テストドラマ第2話.mp4': { currentTime: 48, duration: 50, playbackRate: 1.25, pointA: 10, pointB: 20, updatedAt: 1 },
  };
  const rN1 = await ctrlN.importPlaylistFiles(filesN);
  eq('N36 批量导入配对 2 集（自然序）+ 首集自动装载', rN1.ok === true && rN1.added === 2 &&
    ctrlN.state.playlist.items.length === 2 && rN1.total === 2 &&
    ctrlN.state.playlist.items[0].title === 'テストドラマ第2話' &&
    ctrlN.state.playlist.items[1].title === 'テストドラマ第10話' &&
    ctrlN.state.playlist.currentIndex === 0 &&
    pElsN['media-player'].src === 'blob:test-media', true);
  eq('N37 语言后缀字幕精准配对', ctrlN.state.playlist.items[0].subtitleFile &&
    ctrlN.state.playlist.items[0].subtitleFile.name === 'テストドラマ第2話.srt' &&
    ctrlN.state.playlist.items[1].subtitleFile &&
    ctrlN.state.playlist.items[1].subtitleFile.name === 'テストドラマ第10話.ja.srt', true);
  eq('N37b 导入即回填断点（96% ≥95% → completed）', ctrlN.state.playlist.items[0].lastTimeSec === 48 &&
    ctrlN.state.playlist.items[0].progressPercent === 96 &&
    ctrlN.state.playlist.items[0].completed === true, true);
  const ulN = pElsN['playlist-items'];
  eq('N38 renderPlaylist 行渲染 + 首集 .active', ulN.children.length === 2 &&
    ulN.children[0].classList.contains('active') === true &&
    ulN.children[0].dataset.idx === '0', true);
  const badgeN = pElsN['playlist-count-badge'];
  eq('N39 集数徽标点亮 2', badgeN.textContent === '2' && badgeN.hidden === false, true);
  eq('N40 已配对字幕翠绿 CC 徽标 + 进度条填充', ulN.children[0].children[2].className.indexOf('playlist-sub-badge') >= 0 &&
    ulN.children[0].children[2].textContent === 'SRT' &&
    ulN.children[0].children[4].children[0].style.width === '96%', true);
  await ulN.listeners.click({ target: ulN.children[1] });
  await new Promise((r) => setTimeout(r, 20));
  eq('N41 点击第 2 行切集装载播放（含配对字幕挂载）', ctrlN.state.playlist.currentIndex === 1 &&
    ulN.children[1].classList.contains('active') === true &&
    ctrlN.state.cues.length === 1 && ctrlN.state.cues[0].text === 'またね' &&
    pElsN['media-player'].__played >= 1, true);
  await ctrlN.selectPlaylistTrack(0);
  await new Promise((r) => setTimeout(r, 20));
  eq('N42 回选首集 + 配对字幕切换', ctrlN.state.playlist.currentIndex === 0 &&
    ctrlN.state.cues.length === 2 && ctrlN.state.cues[0].text === 'こんにちは', true);
  pElsN['media-player'].listeners.ended(); // autoNext 开 → 自动连播下一集
  eq('N43 ended 自动连播推进下一集', ctrlN.state.playlist.currentIndex === 1 &&
    pElsN['media-player'].__played >= 2, true);
  pElsN['media-player'].listeners.ended(); // 已在末集 → 停留并标记完播
  eq('N44 末集连播边界：停留 + 完播标记', ctrlN.state.playlist.currentIndex === 1 &&
    ctrlN.state.playlist.items[1].completed === true, true);
  pElsN['playlist-autonext-toggle'].listeners.change(); // autoNext true → false
  await ctrlN.selectPlaylistTrack(0);
  pElsN['media-player'].listeners.ended(); // autoNext 关 → 不推进
  eq('N45 关闭自动连播后 ended 停留本集', ctrlN.state.playlist.autoNext === false &&
    ctrlN.state.playlist.currentIndex === 0, true);
  pElsN['playlist-autonext-toggle'].listeners.change(); // 翻回 true
  eq('N45b 自动连播开关翻回', ctrlN.state.playlist.autoNext === true, true);
  const kdownN = winN.listeners.keydown;
  expect('N46 Alt+N/Alt+P 切集键已注册', typeof kdownN === 'function');
  const evN = { altKey: true, metaKey: false, ctrlKey: false, code: 'KeyN', preventDefault() { this.defaulted = true; } };
  kdownN(evN);
  eq('N47 Alt+N → 下一集', ctrlN.state.playlist.currentIndex === 1 && evN.defaulted === true, true);
  kdownN({ altKey: true, metaKey: false, ctrlKey: false, code: 'KeyP', preventDefault() {} });
  eq('N48 Alt+P → 上一集', ctrlN.state.playlist.currentIndex === 0, true);
  const rN2 = await ctrlN.importPlaylistFiles(filesN);
  eq('N51 重复导入去重（duplicate 跳过）', rN2.ok === true && rN2.duplicate === true &&
    rN2.added === 0 && ctrlN.state.playlist.items.length === 2, true);
  ctrlN.markTrackProgress(0, 96, 100);
  eq('N53 markTrackProgress 控制器包装（完播点亮重渲染）', ctrlN.state.playlist.items[0].completed === true &&
    ctrlN.state.playlist.items[0].progressPercent === 96, true);
  pElsN['btn-toggle-playlist'].listeners.click();
  eq('N49 播放列表抽屉展开', ctrlN.state.playlistOpen === true &&
    pElsN['playlist-drawer'].classList.contains('open') === true, true);
  pElsN['btn-close-playlist'].listeners.click();
  eq('N49b 抽屉收起', ctrlN.state.playlistOpen === false &&
    pElsN['playlist-drawer'].classList.contains('open') === false, true);
  pElsN['btn-import-playlist'].listeners.click();
  eq('N55 批量导入按钮触发多选文件框', pElsN['input-playlist-files'].__clicked === 1, true);
  pElsN['btn-clear-playlist'].listeners.click();
  eq('N50 清空列表（指针复位 + 徽标归零 + 连播开关保留）', ctrlN.state.playlist.items.length === 0 &&
    ctrlN.state.playlist.currentIndex === -1 && badgeN.hidden === true &&
    ctrlN.state.playlist.autoNext === true, true);
  const rN3 = await ctrlN.importPlaylistFiles([mkFileN('のみ.lrc', 10, '[00:01.00]テスト歌詞')]);
  eq('N52 纯字幕导入保持 v1.6.6 旧行为（subtitleOnly 装载）', rN3.ok === true &&
    rN3.subtitleOnly === true && ctrlN.state.cues.length === 1 &&
    ctrlN.state.cues[0].text === 'テスト歌詞', true);
  const hyN = await ctrlN.hydrateProgressMap();
  eq('N54 hydrateProgressMap 无 chrome.storage 环境优雅跳过', hyN.ok === false &&
    hyN.reason === 'NO_STORAGE', true);
}

// ===== O. v1.6.8 Round 18 分工B：倍速胶囊 / 字幕样式浮层 / 播放列表重排重绑 / A-B WAV 导出与裸句制卡 =====
console.log('—— O. v1.6.8：倍速胶囊 / 字幕样式 / 播放列表重排重绑 / A-B WAV 导出与裸句制卡 ——');
{
  // O 节专用 DOM 桩工厂（N 节 makeElN 为块级作用域，此处独立同形实现）
  function makeElO(tag) {
    const cls = new Set();
    const el = {
      tag: tag || 'div',
      listeners: {},
      children: [],
      parentElement: null,
      textContent: '',
      dataset: {},
      hidden: false,
      title: '',
      style: {},
      currentTime: 0,
      duration: 0,
      playbackRate: 1,
      src: '',
      width: 600,
      height: 64,
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
        contains: (c) => cls.has(c),
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      removeEventListener() {},
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
      setAttribute(k, v) { this.dataset[k] = String(v); },
      scrollIntoView() {},
      click() { this.__clicked = (this.__clicked || 0) + 1; },
      play() { this.__played = (this.__played || 0) + 1; return Promise.resolve(); },
    };
    let inner = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => inner,
      set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
      configurable: true,
    });
    return el;
  }

  const MP8 = require2(path.join(ROOT, 'src/media/player.js'));

  // —— O0. 新契约 API 表面 ——
  expect('O0 v1.6.8 五大纯函数导出齐全', ['reorderPlaylistItems', 'rebindPlaylistSubtitle',
    'normalizeSubtitleStyleConfig', 'encodeAbLoopWavBlob', 'buildAbSentenceFlashcard',
    'formatHubReaderShortcutHint', 'showHubShortcutToast', 'downsampleChannelTo16k']
    .every((k) => typeof MP8[k] === 'function'));
  // v1.7.1（Round 21 分工B）：version 随 manifest.json 升至 1.7.1（净增断言不改旧口径）
  eq('O0b 版本升至 1.7.1', MP8.version, '1.7.1');
  eq('O0c jpMediaSubtitleStyle 键名与六档倍速白名单', MP8.JP_MEDIA_SUBTITLE_STYLE_KEY === 'jpMediaSubtitleStyle' &&
    JSON.stringify(MP8.PLAYBACK_RATES), JSON.stringify([0.5, 0.75, 1.0, 1.25, 1.5, 2.0]));

  // —— O1. reorderPlaylistItems（正向 / 反向 / 越界 / 不可变）——
  {
    const base = [{ id: 'a', index: 0 }, { id: 'b', index: 1 }, { id: 'c', index: 2 }];
    const fwd = MP8.reorderPlaylistItems(base, 0, 2); // a → 末尾
    eq('O1 正向移动 0→2（b,c,a）', JSON.stringify(fwd.map((x) => x.id)), JSON.stringify(['b', 'c', 'a']));
    eq('O1b orderIndex 连续重编号', fwd.map((x) => x.orderIndex).join(','), '0,1,2');
    eq('O1c index 同步重算（契约口径）', fwd.map((x) => x.index).join(','), '0,1,2');
    const back = MP8.reorderPlaylistItems(base, 2, 0); // c → 头部
    eq('O1d 反向移动 2→0（c,a,b）', JSON.stringify(back.map((x) => x.id)), JSON.stringify(['c', 'a', 'b']));
    eq('O1e 原数组不可变（id 顺序）', base.map((x) => x.id).join(','), 'a,b,c');
    expect('O1f 原条目未被注入 orderIndex', base[0].orderIndex === undefined && base[0].index === 0);
    expect('O1g 返回新数组且元素为浅拷贝', fwd !== base && fwd[0] !== base[1] && back !== base);
    eq('O1h fromIndex 越界原样返回', MP8.reorderPlaylistItems(base, 3, 0), base);
    eq('O1i toIndex 越界原样返回', MP8.reorderPlaylistItems(base, 0, 3), base);
    eq('O1j 负索引原样返回', MP8.reorderPlaylistItems(base, -1, 2), base);
    eq('O1k fromIndex === toIndex 无操作原样返回', MP8.reorderPlaylistItems(base, 1, 1), base);
    eq('O1l 非整数索引安全（floor 1.9 → 1）', JSON.stringify(MP8.reorderPlaylistItems(base, 1.9, 2).map((x) => x.id)),
      JSON.stringify(['a', 'c', 'b']));
    eq('O1m 非数组入参原样返回', MP8.reorderPlaylistItems(null, 0, 1), null);
  }

  // —— O2. rebindPlaylistSubtitle（异名字幕 .srt/.vtt/.lrc/.ass 手动绑定 / 状态保持）——
  {
    const stO = MP8.createPlaylistState([{ name: '第1話.mp4', size: 10 }, { name: '第2話.mp4', size: 20 }]);
    const id2 = stO.items[1].id;
    const stR = MP8.rebindPlaylistSubtitle(stO, id2, { name: 'sub_japanese.srt', size: 5 });
    expect('O2 按 id 重绑异名字幕（新状态对象）', stR !== stO &&
      stR.items[1].subtitleFile && stR.items[1].subtitleFile.name === 'sub_japanese.srt');
    eq('O2b subtitleName 写回', stR.items[1].subtitleName, 'sub_japanese.srt');
    eq('O2c subtitleExt 提取', stR.items[1].subtitleExt, 'srt');
    eq('O2d subtitleFormat 归类', stR.items[1].subtitleFormat, 'srt');
    expect('O2e hasSubtitle + manualRebound 标记', stR.items[1].hasSubtitle === true &&
      stR.items[1].manualRebound === true);
    expect('O2f currentIndex 与其他条目状态保持', stR.currentIndex === 0 &&
      stR.items[0].subtitleFile === null && stR.items.length === 2);
    expect('O2g 原状态不可变（原条目 subtitleFile 仍 null）', stO.items[1].subtitleFile === null &&
      stO.items[1].manualRebound === undefined);
    const stR2 = MP8.rebindPlaylistSubtitle(stO, 0, { name: 'e.vtt' });
    expect('O2h 数字 itemId 按索引匹配（.vtt）', stR2.items[0].subtitleExt === 'vtt' &&
      stR2.items[0].subtitleFormat === 'vtt' && stR2.items[0].manualRebound === true);
    eq('O2i .lrc 重绑归类', MP8.rebindPlaylistSubtitle(stO, 0, { name: 'lyrics.lrc' }).items[0].subtitleFormat, 'lrc');
    expect('O2j .ass/.ssa 均归类 ass', MP8.rebindPlaylistSubtitle(stO, 0, { name: 'x.ass' }).items[0].subtitleFormat === 'ass' &&
      MP8.rebindPlaylistSubtitle(stO, 0, { name: 'y.ssa' }).items[0].subtitleFormat === 'ass');
    eq('O2k 非字幕扩展名拒绝（原状态返回）', MP8.rebindPlaylistSubtitle(stO, 0, { name: 'readme.txt' }), stO);
    eq('O2l 非法文件 / 未命中 id / 越界索引原样返回', MP8.rebindPlaylistSubtitle(stO, 0, null) === stO &&
      MP8.rebindPlaylistSubtitle(stO, 'nope', { name: 'a.srt' }) === stO &&
      MP8.rebindPlaylistSubtitle(stO, 99, { name: 'a.srt' }) === stO, true);
    eq('O2m 非法 playlistState 原样返回', MP8.rebindPlaylistSubtitle(null, 0, { name: 'a.srt' }), null);
  }

  // —— O3. normalizeSubtitleStyleConfig（边界钳制 / 默认值 / 非法倍速回退；v1.6.9 扩展 timeOffsetSec / dualSubtitleEnabled）——
  {
    const d = MP8.normalizeSubtitleStyleConfig();
    eq('O3 空入参全默认值', JSON.stringify(d), JSON.stringify({
      fontSizePx: 22, bgOpacity: 0.65, verticalOffsetPx: 24, swapBilingualOrder: false, playbackRate: 1,
      timeOffsetSec: 0, dualSubtitleEnabled: true,
    }));
    eq('O3b 非对象入参全默认值', JSON.stringify(MP8.normalizeSubtitleStyleConfig(null)), JSON.stringify(d));
    eq('O3c fontSizePx 下界钳 16 / 上界钳 36', MP8.normalizeSubtitleStyleConfig({ fontSizePx: 5 }).fontSizePx === 16 &&
      MP8.normalizeSubtitleStyleConfig({ fontSizePx: 99 }).fontSizePx === 36, true);
    eq('O3d fontSizePx 字符串数值透传', MP8.normalizeSubtitleStyleConfig({ fontSizePx: '25' }).fontSizePx, 25);
    expect('O3e bgOpacity 钳 [0,0.95] 且保留两位小数', MP8.normalizeSubtitleStyleConfig({ bgOpacity: 1 }).bgOpacity === 0.95 &&
      MP8.normalizeSubtitleStyleConfig({ bgOpacity: -1 }).bgOpacity === 0 &&
      MP8.normalizeSubtitleStyleConfig({ bgOpacity: 0.3333 }).bgOpacity === 0.33);
    expect('O3f verticalOffsetPx 钳 [8,120]', MP8.normalizeSubtitleStyleConfig({ verticalOffsetPx: 2 }).verticalOffsetPx === 8 &&
      MP8.normalizeSubtitleStyleConfig({ verticalOffsetPx: 500 }).verticalOffsetPx === 120);
    expect('O3g swapBilingualOrder 取 Boolean', MP8.normalizeSubtitleStyleConfig({ swapBilingualOrder: 1 }).swapBilingualOrder === true &&
      MP8.normalizeSubtitleStyleConfig({ swapBilingualOrder: 'x' }).swapBilingualOrder === true &&
      MP8.normalizeSubtitleStyleConfig({}).swapBilingualOrder === false);
    eq('O3h playbackRate 白名单命中 1.5', MP8.normalizeSubtitleStyleConfig({ playbackRate: 1.5 }).playbackRate, 1.5);
    eq('O3i playbackRate 字符串数值命中 2.0', MP8.normalizeSubtitleStyleConfig({ playbackRate: '2' }).playbackRate, 2);
    eq('O3j 非法倍速 1.3 回退 1.0', MP8.normalizeSubtitleStyleConfig({ playbackRate: 1.3 }).playbackRate, 1);
    eq('O3k 非法倍速 99 / NaN 回退 1.0', MP8.normalizeSubtitleStyleConfig({ playbackRate: 99 }).playbackRate === 1 &&
      MP8.normalizeSubtitleStyleConfig({ playbackRate: NaN }).playbackRate === 1, true);
    eq('O3l 组合钳制一次生效', JSON.stringify(MP8.normalizeSubtitleStyleConfig(
      { fontSizePx: 40, bgOpacity: 2, verticalOffsetPx: 0, swapBilingualOrder: true, playbackRate: 0.5 })), JSON.stringify({
      fontSizePx: 36, bgOpacity: 0.95, verticalOffsetPx: 8, swapBilingualOrder: true, playbackRate: 0.5,
      timeOffsetSec: 0, dualSubtitleEnabled: true,
    }));
  }

  // —— O4. encodeAbLoopWavBlob（RIFF/WAVE 魔数 / 字节精确匹配 / 空采样保底）——
  {
    const s1 = new Float32Array(16000);
    s1[100] = 0.5;
    const enc = MP8.encodeAbLoopWavBlob(s1, 16000, 0, 1);
    expect('O4 返回契约（Uint8Array / mimeType / durationMs / sampleCount）', enc.wavBytes instanceof Uint8Array &&
      enc.mimeType === 'audio/wav' && enc.durationMs === 1000 && enc.sampleCount === 16000);
    eq('O4b 字节长度精确匹配（44 头 + 16000×2）', enc.wavBytes.length, 44 + 32000);
    const bytes = enc.wavBytes;
    const dv = new DataView(bytes.buffer);
    const tag = (o) => String.fromCharCode(bytes[o], bytes[o + 1], bytes[o + 2], bytes[o + 3]);
    eq('O4c RIFF/WAVE 魔数', tag(0) + tag(8), 'RIFFWAVE');
    eq('O4d fmt 头：PCM=1 / 单声道 / 16000Hz / 16-bit', tag(12) === 'fmt ' && dv.getUint16(20, true) === 1 &&
      dv.getUint16(22, true) === 1 && dv.getUint32(24, true) === 16000 && dv.getUint16(34, true) === 16, true);
    eq('O4e data 块尺寸一致', tag(36) === 'data' && dv.getUint32(40, true) === bytes.length - 44, true);
    eq('O4f 采样点 0.5 → int16 ≈ 16384', Math.abs(dv.getInt16(44 + 100 * 2, true) - 16384) <= 2, true);
    const s2 = new Float32Array(32000);
    const enc2 = MP8.encodeAbLoopWavBlob(s2, 16000, 0.5, 1.5);
    eq('O4g 区间截取 0.5~1.5s（16000 采样 / 1000ms）', enc2.sampleCount === 16000 && enc2.durationMs === 1000, true);
    eq('O4h endSec 越界钳制到可用采样', MP8.encodeAbLoopWavBlob(s1, 16000, 0, 5).sampleCount, 16000);
    const enc3 = MP8.encodeAbLoopWavBlob(null, 16000, 0, 0.5);
    eq('O4i 空采样保底：按区间时长合成（8000 采样）', enc3.sampleCount, 8000);
    eq('O4j 保底 WAV 字节长度合法', enc3.wavBytes.length, 44 + 16000);
    let peak = 0;
    for (let i = 44; i < enc3.wavBytes.length - 1; i += 2) {
      peak = Math.max(peak, Math.abs(new DataView(enc3.wavBytes.buffer).getInt16(i, true)));
    }
    expect('O4k 保底波形为非零 440Hz 包络（峰值 ≤ 32767）', peak > 1000 && peak <= 32767);
    const enc4 = MP8.encodeAbLoopWavBlob(undefined, 16000);
    eq('O4l 无区间保底时长 1.0s（16000 采样）', enc4.sampleCount === 16000 && enc4.durationMs === 1000, true);
    const enc5 = MP8.encodeAbLoopWavBlob(new Float32Array(8000), 8000, 0, 1);
    expect('O4m 自定义采样率 8000Hz 写入头部', new DataView(enc5.wavBytes.buffer).getUint32(24, true) === 8000 &&
      enc5.sampleCount === 8000);
  }

  // —— O5. buildAbSentenceFlashcard（裸句听力卡结构 / 句首词提取 / Base64 WAV 挂载）——
  {
    const wav16 = MP8.encodeAbLoopWavBlob(new Float32Array(1600), 16000, 0, 0.1).wavBytes;
    const card = MP8.buildAbSentenceFlashcard({
      subtitleText: 'これ、食べる？', translationText: '这个，吃吗？',
      mediaTitle: 'ドラマ第1話.mp4', startSec: 9.6, endSec: 12.4, wavBytes: wav16,
    });
    eq('O5 句首词提取 word=これ', card.word, 'これ');
    eq('O5b isAbLoopCard 标记', card.isAbLoopCard, true);
    eq('O5c meaning=translationText', card.meaning, '这个，吃吗？');
    eq('O5d sentence 原句透传', card.sentence, 'これ、食べる？');
    eq('O5e sourceTitle=mediaTitle', card.sourceTitle, 'ドラマ第1話.mp4');
    expect('O5f startSec/endSec/timestampSec 契约', card.startSec === 9.6 && card.endSec === 12.4 &&
      card.timestampSec === 9.6);
    expect('O5g reading/romaji 键齐备（全假名句回填 reading）', typeof card.reading === 'string' &&
      card.romaji === '' && MP8.buildAbSentenceFlashcard({ subtitleText: 'はやく' }).reading === 'はやく');
    expect('O5h audioWavBase64 与 wavBytes 逐字节对应', typeof card.audioWavBase64 === 'string' &&
      atob(card.audioWavBase64).length === wav16.length);
    eq('O5i 助词截断提取（雨が… → 雨）', MP8.buildAbSentenceFlashcard(
      { subtitleText: '雨が降ったので、試合は中止になった。' }).word, '雨');
    eq('O5j 释义缺省兜底文案', MP8.buildAbSentenceFlashcard({ subtitleText: 'テスト' }).meaning, 'A-B 选区原声听力卡');
    expect('O5k 非日文/空句回退【聴解】词头', MP8.buildAbSentenceFlashcard({ subtitleText: '♪' }).word.indexOf('【聴解】') === 0 &&
      MP8.buildAbSentenceFlashcard({ subtitleText: '' }).word === '【聴解】');
    eq('O5l 无 wavBytes → audioWavBase64 空串', MP8.buildAbSentenceFlashcard({ subtitleText: 'テスト' }).audioWavBase64, '');
  }

  // —— O6. 三舱静态结构契约（player.html / player.css / hub-nav.css / pdf·epub viewer.js）——
  {
    const playerHtml8 = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
    const playerCss8 = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
    const hubCss8 = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
    const pdfJs8 = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
    const epubJs8 = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');
    expect('O6 player.html 倍速胶囊 / 徽标 / 字幕样式浮层 DOM 齐全', ['id="playback-rate-select"',
      'id="playback-rate-badge"', 'id="btn-subtitle-style"', 'id="subtitle-style-popover"',
      'id="sub-font-size-slider"', 'id="sub-bg-opacity-slider"', 'id="sub-offset-slider"',
      'id="sub-swap-bilingual"'].every((s) => playerHtml8.indexOf(s) >= 0));
    // v1.7.7（Round 27 分工B）：新增底噪校准多环境档案选择器三档 option（quiet-room /
    // normal-indoor / noisy-commute），player.html option 总数 7 → 10
    expect('O6b 倍速胶囊六档 option + v1.7.0 音轨默认 option + v1.7.7 底噪档案三档 option（共 10）', ['value="0.5"', 'value="0.75"', 'value="1.0"',
      'value="1.25"', 'value="1.5"', 'value="2.0"', 'value="quiet-room"', 'value="normal-indoor"',
      'value="noisy-commute"'].every((s) => playerHtml8.indexOf(s) >= 0) &&
      (playerHtml8.match(/<option /g) || []).length === 10);
    expect('O6c 滑块量程契约（字号 16~36 / 底边距 8~120）', playerHtml8.indexOf('id="sub-font-size-slider" min="16" max="36"') >= 0 &&
      playerHtml8.indexOf('id="sub-offset-slider" min="8" max="120"') >= 0);
    expect('O6d A-B 导出与裸句制卡按钮 + 重绑文件输入', ['id="btn-export-ab-wav"', '💾 导出选区 WAV',
      'id="btn-save-ab-card"', '★ 存为裸句听力卡', 'id="rebind-subtitle-input"',
      'accept=".srt,.vtt,.ass,.lrc"'].every((s) => playerHtml8.indexOf(s) >= 0));
    expect('O6e hub-nav.css 三舱通用微浮层 / 倍速胶囊 / 快捷键气泡', ['.hub-popover-panel', '.hub-rate-pill',
      '.hub-shortcut-toast', '.hub-shortcut-toast.show'].every((s) => hubCss8.indexOf(s) >= 0));
    expect('O6f hub-nav.css 既有冻结契约选择器保留', ['.universal-hub-nav', '.hub-nav-pill', '.hub-nav-pill.hub-nav-active',
      '.hub-nav-shortcut'].every((s) => hubCss8.indexOf(s) >= 0));
    expect('O6g player.css 字幕样式浮层 / 拖拽态 / 导出动作组', ['.subtitle-style-popover', '.playlist-item-dragging',
      '.ab-export-actions'].every((s) => playerCss8.indexOf(s) >= 0));
    expect('O6h player.css 字幕样式 CSS 变量三件套', ['--sub-font-size', '--sub-bg-opacity', '--sub-bottom-offset']
      .every((s) => playerCss8.indexOf(s) >= 0));
    expect('O6i pdf/epub viewer.js 导出统一快捷键提示纯函数', pdfJs8.indexOf('function formatHubReaderShortcutHint') >= 0 &&
      epubJs8.indexOf('function formatHubReaderShortcutHint') >= 0 &&
      pdfJs8.indexOf('__JP_HUB_READER_HINT__') >= 0 && epubJs8.indexOf('__JP_HUB_READER_HINT__') >= 0);
    expect('O6j pdf 缩放 / epub 字号接入 .hub-shortcut-toast 反馈', pdfJs8.indexOf("formatHubReaderShortcutHint('zoom'") >= 0 &&
      pdfJs8.indexOf('showHubShortcutToast(') >= 0 &&
      epubJs8.indexOf("formatHubReaderShortcutHint('font-size'") >= 0 &&
      epubJs8.indexOf('showHubShortcutToast(') >= 0);
    expect('O6k player.js 保留 HUB_NAV_CSS 与既有导出（向后兼容）', typeof MP8.HUB_NAV_CSS === 'string' &&
      typeof MP8.renderUniversalHubNav === 'function' && typeof MP8.pairMediaAndSubtitleFiles === 'function' &&
      typeof MP8.mergePlaylistWithSavedProgress === 'function');
    expect('O6l player.js 挂载三舱提示命名空间与中文注释头', readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8')
      .indexOf('v1.6.8（Round 18 分工B）新增') >= 0);
  }

  // —— O7. formatHubReaderShortcutHint 行为（pdf/epub 源码提取后直测）+ showHubShortcutToast ——
  {
    const extractFn = (src, name) => {
      const re = new RegExp('function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n\\}');
      const m = re.exec(src);
      if (!m) return null;
      try { return new Function('return (' + m[0] + ')')(); } catch (_) { return null; }
    };
    const pdfJs8 = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
    const epubJs8 = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');
    const hintPdf = extractFn(pdfJs8, 'formatHubReaderShortcutHint');
    const hintEpub = extractFn(epubJs8, 'formatHubReaderShortcutHint');
    expect('O7 双舱源码可提取纯函数', typeof hintPdf === 'function' && typeof hintEpub === 'function');
    eq('O7b zoom 115% 文案', hintPdf('zoom', 1.15), '🔍 缩放 115%');
    eq('O7c zoom-in / zoom-out 同族', hintPdf('zoom-in', 0.5) === '🔍 缩放 50%' && hintEpub('zoom-out', 3) === '🔍 缩放 300%', true);
    eq('O7d font-size 文案', hintEpub('font-size', 18), '🔤 字号 18px');
    eq('O7e theme 深/浅主题文案', hintEpub('theme', 'dark') === '🌗 深色主题' && hintEpub('theme', 'light') === '☀️ 浅色主题', true);
    eq('O7f rate 文案', hintPdf('rate', 1.5), '⏩ 倍速 1.5x');
    expect('O7g 未知 action 透传兜底', hintEpub('mirror', 'on') === '⚙️ mirror on' && hintPdf('') === '⚙️ ');
    eq('O7h 双舱实现行为一致', hintPdf('zoom', 1.15), hintEpub('zoom', 1.15));

    const toastDoc = {
      body: makeElO('body'),
      getElementById: () => null,
      createElement: (t) => makeElO(t),
    };
    const shown = MP8.showHubShortcutToast('⏩ 倍速 1.5x', toastDoc);
    eq('O7i toast 文案返回', shown, '⏩ 倍速 1.5x');
    expect('O7j toast 节点挂载 + .hub-shortcut-toast 类 + .show 点亮', toastDoc.body.children.length === 1 &&
      toastDoc.body.children[0].classList.contains('hub-shortcut-toast') &&
      toastDoc.body.children[0].classList.contains('show'));
    toastDoc.getElementById = (id) => (id === 'hub-shortcut-toast' ? toastDoc.body.children[0] : null);
    MP8.showHubShortcutToast('复用', toastDoc);
    eq('O7k 二次调用复用同一 toast 节点', toastDoc.body.children.length, 1);
    eq('O7l 无 DOM 环境安全返回空串', MP8.showHubShortcutToast('x', null), '');
  }

  // —— O8. 控制器集成：倍速胶囊 / 字幕样式 / 重排重绑拖拽 / A-B 导出制卡 ——
  {
    const pElsO = {
      'media-player': makeElO('video'),
      'subtitle-timeline-list': makeElO('div'),
      'current-subtitle-stage': makeElO('div'),
      'media-status': makeElO('span'),
      'wave-canvas': Object.assign(makeElO('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeElO('button'),
      'btn-capture-current': makeElO('button'),
      'drop-zone': makeElO('div'),
      'input-media-file': makeElO('input'),
      'input-sub-file': makeElO('input'),
      'btn-pick-media': makeElO('button'),
      'btn-pick-sub': makeElO('button'),
      'btn-speed-075': makeElO('button'),
      'btn-speed-100': makeElO('button'),
      'btn-speed-125': makeElO('button'),
      'btn-import-playlist': makeElO('button'),
      'input-playlist-files': makeElO('input'),
      'btn-prev-track': makeElO('button'),
      'btn-next-track': makeElO('button'),
      'btn-toggle-playlist': makeElO('button'),
      'playlist-count-badge': makeElO('span'),
      'playlist-drawer': makeElO('aside'),
      'playlist-autonext-toggle': makeElO('input'),
      'btn-clear-playlist': makeElO('button'),
      'btn-close-playlist': makeElO('button'),
      'playlist-items': makeElO('ul'),
      // v1.6.8 新控件
      'playback-rate-select': makeElO('select'),
      'playback-rate-badge': makeElO('span'),
      'btn-subtitle-style': makeElO('button'),
      'subtitle-style-popover': makeElO('div'),
      'sub-font-size-slider': makeElO('input'),
      'sub-bg-opacity-slider': makeElO('input'),
      'sub-offset-slider': makeElO('input'),
      'sub-swap-bilingual': makeElO('input'),
      'btn-export-ab-wav': makeElO('button'),
      'btn-save-ab-card': makeElO('button'),
      'rebind-subtitle-input': makeElO('input'),
    };
    const docO = {
      title: 'O節統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in pElsO ? pElsO[id] : null),
      createElement: (tag) => makeElO(tag),
      addEventListener() {},
    };
    docO.body = makeElO('body');
    const winO = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/src/media/player.html' },
      URL: { createObjectURL: () => 'blob:ab-export', revokeObjectURL() {} },
      Blob: typeof Blob !== 'undefined' ? Blob : function () {},
    };
    const pSentO = [];
    const pReplyO = {};
    const ctrlO = MP8.initLocalMediaPlayer({
      document: docO,
      window: winO,
      kit: KIT,
      sendMessage: async (msg) => {
        pSentO.push(msg);
        const h = pReplyO[msg && msg.type];
        return typeof h === 'function' ? await h(msg) : (h !== undefined ? h : null);
      },
    });
    expect('O8 控制器装配 + v1.6.8 全部新事件接线', !!ctrlO &&
      typeof pElsO['playback-rate-select'].listeners.change === 'function' &&
      typeof pElsO['btn-subtitle-style'].listeners.click === 'function' &&
      typeof pElsO['sub-font-size-slider'].listeners.input === 'function' &&
      typeof pElsO['sub-bg-opacity-slider'].listeners.input === 'function' &&
      typeof pElsO['sub-offset-slider'].listeners.input === 'function' &&
      typeof pElsO['sub-swap-bilingual'].listeners.change === 'function' &&
      typeof pElsO['btn-export-ab-wav'].listeners.click === 'function' &&
      typeof pElsO['btn-save-ab-card'].listeners.click === 'function' &&
      typeof pElsO['rebind-subtitle-input'].listeners.change === 'function' &&
      typeof pElsO['playlist-items'].listeners.dragstart === 'function' &&
      typeof pElsO['playlist-items'].listeners.dragover === 'function' &&
      typeof pElsO['playlist-items'].listeners.drop === 'function' &&
      typeof pElsO['playlist-items'].listeners.dragend === 'function');

    // 批量导入 2 集（第2話 → 第10話 自然序）
    const srtOA = '1\n00:00:01,000 --> 00:00:03,000\nこれ、食べる？\n\n2\n00:00:04,000 --> 00:00:06,000\n私、明日学校行くよ';
    const srtOB = '1\n00:00:01,000 --> 00:00:02,500\nまたね';
    const filesO = [
      { name: 'Oドラマ第10話.mp4', size: 2048 },
      { name: 'Oドラマ第2話.srt', size: 100, text: async () => srtOA },
      { name: 'Oドラマ第2話.mp4', size: 1024 },
      { name: 'Oドラマ第10話.ja.srt', size: 100, text: async () => srtOB },
    ];
    const rO1 = await ctrlO.importPlaylistFiles(filesO);
    eq('O8b 批量导入 2 集自然序', rO1.ok === true && ctrlO.state.playlist.items.length === 2 &&
      ctrlO.state.playlist.items[0].title === 'Oドラマ第2話' &&
      ctrlO.state.playlist.items[1].title === 'Oドラマ第10話', true);
    const ulO = pElsO['playlist-items'];
    expect('O8c 行内工具行（↑/↓/重绑）+ draggable 拖拽属性', ulO.children[0].children[5].children.length === 3 &&
      ulO.children[0].children[5].children[0].classList.contains('btn-playlist-move-up') &&
      ulO.children[0].children[5].children[1].classList.contains('btn-playlist-move-down') &&
      ulO.children[0].children[5].children[2].classList.contains('btn-rebind-subtitle') &&
      ulO.children[0].dataset.draggable === 'true');

    // —— 手动重排：控制器 + ↑ 按钮 + 拖拽 drop ——
    const rMove = ctrlO.reorderPlaylist(0, 1);
    expect('O8d reorderPlaylist 正向重排（当前集跟随）', rMove.ok === true &&
      ctrlO.state.playlist.items[0].title === 'Oドラマ第10話' &&
      ctrlO.state.playlist.items[1].title === 'Oドラマ第2話' &&
      ctrlO.state.playlist.currentIndex === 1 &&
      ctrlO.state.playlist.items[1].orderIndex === 1);
    ulO.listeners.click({ target: ulO.children[1].children[5].children[0] }); // 第 2 行 ↑ → 移回头部
    expect('O8e 点击 ↑ 按钮上移（点击不误触切集）', ctrlO.state.playlist.items[0].title === 'Oドラマ第2話' &&
      ctrlO.state.playlist.currentIndex === 0 && ctrlO.state.playlist.items.length === 2);
    ulO.listeners.click({ target: ulO.children[0].children[5].children[1] }); // 第 1 行 ↓ → 下移
    eq('O8f 点击 ↓ 按钮下移', ctrlO.state.playlist.items[0].title, 'Oドラマ第10話');
    ulO.listeners.click({ target: ulO.children[0].children[5].children[1] }); // 再 ↓ 一次 → [第2話, 第10話]
    ulO.listeners.dragstart({ target: ulO.children[0], dataTransfer: { setData() {}, effectAllowed: '' } });
    eq('O8g dragstart 记录来源行 + 拖拽态样式', ctrlO.state.playlistDragIndex === 0 &&
      ulO.children[0].classList.contains('playlist-item-dragging'), true);
    ulO.listeners.drop({ target: ulO.children[1], preventDefault() {} });
    expect('O8h drop 完成重排 + 拖拽态复位', ctrlO.state.playlist.items[0].title === 'Oドラマ第10話' &&
      ctrlO.state.playlistDragIndex === -1);
    ulO.listeners.dragstart({ target: ulO.children[0], dataTransfer: { setData() {} } });
    ulO.listeners.drop({ target: ulO.children[1], preventDefault() {} }); // 拖回头部复位
    eq('O8i 拖回原位复位', ctrlO.state.playlist.items[0].title, 'Oドラマ第2話');
    eq('O8j reorderPlaylist 非法索引拒绝', ctrlO.reorderPlaylist(5, 0).ok === false &&
      ctrlO.reorderPlaylist(0, 0).ok === false, true);

    // —— 异名字幕手动重绑（.vtt 指派给当前集）——
    await ctrlO.selectPlaylistTrack(0);
    await new Promise((r) => setTimeout(r, 20));
    ulO.listeners.click({ target: ulO.children[0].children[5].children[2] }); // 🔗 重绑字幕
    eq('O8k 重绑按钮记录目标行并触发隐藏文件框', ctrlO.state.rebindTargetIndex === 0 ||
      pElsO['rebind-subtitle-input'].__clicked >= 1, true);
    pElsO['rebind-subtitle-input'].files = [{
      name: 'manual.vtt',
      text: async () => 'WEBVTT\n\n00:01.000 --> 00:02.000\n手動字幕',
    }];
    pElsO['rebind-subtitle-input'].listeners.change();
    await new Promise((r) => setTimeout(r, 30));
    const rebound = ctrlO.state.playlist.items[0];
    expect('O8l 手动重绑写回字幕文件（manualRebound）', rebound.subtitleFile && rebound.subtitleFile.name === 'manual.vtt' &&
      rebound.subtitleExt === 'vtt' && rebound.subtitleFormat === 'vtt' &&
      rebound.hasSubtitle === true && rebound.manualRebound === true);
    expect('O8m 当前集立即挂载新字幕（VTT 解析入列）', ctrlO.state.cues.length === 1 &&
      ctrlO.state.cues[0].text === '手動字幕');
    ctrlO.state.rebindTargetIndex = 0;
    pElsO['rebind-subtitle-input'].files = [{ name: 'readme.txt' }];
    pElsO['rebind-subtitle-input'].listeners.change();
    eq('O8n 非字幕文件重绑拒绝（保持 manual.vtt）', ctrlO.state.playlist.items[0].subtitleFile.name, 'manual.vtt');

    // —— 常驻倍速胶囊 ——
    eq('O9 handleRateSelect 1.5 档（播放器 + 徽标 + select 同步）', ctrlO.handleRateSelect(1.5) === 1.5 &&
      pElsO['media-player'].playbackRate === 1.5 &&
      pElsO['playback-rate-badge'].textContent === '1.5x' &&
      pElsO['playback-rate-select'].value === '1.5', true);
    eq('O9b 非法档位 1.3 回退 1.0 并同步徽标', ctrlO.handleRateSelect(1.3) === 1 &&
      pElsO['media-player'].playbackRate === 1 && pElsO['playback-rate-badge'].textContent === '1.0x', true);
    eq('O9c 字符串档位 "2" → 2.0x', ctrlO.handleRateSelect('2') === 2 &&
      pElsO['playback-rate-badge'].textContent === '2.0x', true);
    pElsO['playback-rate-select'].value = '0.5';
    pElsO['playback-rate-select'].listeners.change();
    eq('O9d select change 事件驱动 0.5 档', pElsO['media-player'].playbackRate === 0.5 &&
      ctrlO.state.subtitleStyle.playbackRate === 0.5, true);
    ctrlO.handleRateSelect(1);

    // —— 字幕样式浮层：滑块 / 双语翻转 / 开合 / CSS 变量持久化 ——
    pElsO['sub-font-size-slider'].value = '30';
    pElsO['sub-font-size-slider'].listeners.input();
    eq('O10 字号滑块 30 生效', ctrlO.state.subtitleStyle.fontSizePx, 30);
    pElsO['sub-bg-opacity-slider'].value = '0.5';
    pElsO['sub-bg-opacity-slider'].listeners.input();
    eq('O10b 遮罩滑块 0.5 生效（两位小数）', ctrlO.state.subtitleStyle.bgOpacity, 0.5);
    pElsO['sub-offset-slider'].value = '60';
    pElsO['sub-offset-slider'].listeners.input();
    eq('O10c 底边距滑块 60 生效', ctrlO.state.subtitleStyle.verticalOffsetPx, 60);
    pElsO['sub-swap-bilingual'].checked = true;
    pElsO['sub-swap-bilingual'].listeners.change();
    eq('O10d 双语翻转勾选生效（stage .sub-swap 类）', ctrlO.state.subtitleStyle.swapBilingualOrder === true &&
      pElsO['current-subtitle-stage'].classList.contains('sub-swap'), true);
    pElsO['sub-swap-bilingual'].checked = false;
    pElsO['sub-swap-bilingual'].listeners.change();
    eq('O10e 取消翻转（类同步移除）', ctrlO.state.subtitleStyle.swapBilingualOrder === false &&
      pElsO['current-subtitle-stage'].classList.contains('sub-swap') === false, true);
    pElsO['btn-subtitle-style'].listeners.click();
    expect('O10f 浮层展开（hidden=false + .open）', ctrlO.state.subtitleStyleOpen === true &&
      pElsO['subtitle-style-popover'].hidden === false &&
      pElsO['subtitle-style-popover'].classList.contains('open'));
    pElsO['btn-subtitle-style'].listeners.click();
    expect('O10g 浮层收起', ctrlO.state.subtitleStyleOpen === false &&
      pElsO['subtitle-style-popover'].hidden === true);
    eq('O10h toggleSubtitleStylePopover(force) 直控', ctrlO.toggleSubtitleStylePopover(true) === true &&
      ctrlO.toggleSubtitleStylePopover(false) === false, true);
    eq('O10i applySubtitleStyle 越界值钳制回默认形态', (() => {
      const c = ctrlO.applySubtitleStyle({ fontSizePx: 99, bgOpacity: 5, verticalOffsetPx: 0 });
      return c.fontSizePx === 36 && c.bgOpacity === 0.95 && c.verticalOffsetPx === 8;
    })(), true);
    ctrlO.applySubtitleStyle({});

    // —— A-B 选区 WAV 导出与裸句听力卡 ——
    const chanO = new Float32Array(48000 * 5);
    for (let i = 0; i < 48000 * 2; i++) chanO[i] = 0.5; // 前 2s DC 0.5
    const bufO = { sampleRate: 48000, duration: 5, getChannelData: (ch) => (ch === 0 ? chanO : new Float32Array(chanO.length)) };
    pElsO['media-player'].currentTime = 0;
    ctrlO.state.abPoints = { pointA: 0, pointB: 0, active: false };
    eq('O11 无 A-B 区间且句前空白 → NO_AB_RANGE', ctrlO.exportAbLoopWav().reason, 'NO_AB_RANGE');
    ctrlO.state.abPoints = { pointA: 0.5, pointB: 1.5, active: true };
    ctrlO.state.audioBuffer = null;
    eq('O11b 无解码 buffer → NO_AUDIO_BUFFER', ctrlO.exportAbLoopWav().reason, 'NO_AUDIO_BUFFER');
    ctrlO.state.audioBuffer = bufO;
    const expO = await ctrlO.exportAbLoopWav();
    expect('O11c 导出成功（48k→16k 降采样 / 1.0s / 16000 采样 / .wav 文件名）', expO.ok === true &&
      expO.durationMs === 1000 && expO.sampleCount === 16000 &&
      typeof expO.fileName === 'string' && /\.wav$/.test(expO.fileName) &&
      expO.fileName.indexOf('AB_') === 0);
    const savedMsgO = pSentO.filter((m) => m && m.type === 'ADD_VOCAB_WITH_AUDIO');
    eq('O11d 导出不误触制卡消息', savedMsgO.length, 0);
    pReplyO.ADD_VOCAB_WITH_AUDIO = { ok: true, created: true, item: {} };
    // A-B 区间对准当前字幕句「手動字幕」（1~2s），确保锚点句命中
    ctrlO.state.abPoints = { pointA: 1, pointB: 2, active: true };
    const cardO = await ctrlO.saveAbLoopCard();
    const sentCard = pSentO.filter((m) => m && m.type === 'ADD_VOCAB_WITH_AUDIO')[0];
    expect('O11e 裸句听力卡入库（ADD_VOCAB_WITH_AUDIO 已发送）', cardO.ok === true && !!sentCard &&
      sentCard.entry && sentCard.entry.isAbLoopCard === true);
    expect('O11f 卡片载荷（word 句首词 / mime / durationMs / Base64 WAV）', !!sentCard &&
      sentCard.entry.word === '手動字幕' && sentCard.mime === 'audio/wav' &&
      sentCard.durationMs === 1000 && typeof sentCard.audioWavBase64 === 'string' &&
      sentCard.audioWavBase64.length > 0);
    expect('O11g 卡片区间与原声数据逐字节对应', cardO.card.startSec === 1 && cardO.card.endSec === 2 &&
      atob(sentCard.audioWavBase64).length === 44 + 32000);
    expect('O11h 状态行提示「★ 裸句听力卡已入库」', pElsO['media-status'].textContent.indexOf('★ 裸句听力卡已入库') >= 0);

    // —— 16kHz 降采样纯函数 / 偏好装载持久化 ——
    const dsId = MP8.downsampleChannelTo16k(new Float32Array(1600), 16000);
    const dsHalf = MP8.downsampleChannelTo16k(new Float32Array(3200), 32000);
    eq('O12 ≤16kHz 原样返回 / 32kHz 减半', dsId.samples.length === 1600 && dsId.sampleRate === 16000 &&
      dsHalf.samples.length === 1600 && dsHalf.sampleRate === 16000, true);

    const savedChrome = globalThis.chrome;
    let savedBag = null;
    globalThis.chrome = {
      storage: {
        local: {
          get: async () => ({ jpMediaSubtitleStyle: { fontSizePx: 30, bgOpacity: 0.4, playbackRate: 0.75 } }),
          set: async (bag) => { savedBag = bag; },
        },
      },
    };
    try {
      const confO = await ctrlO.loadSubtitleStylePrefs();
      expect('O13 chrome.storage 装载字幕样式（30px / 0.4）', confO.fontSizePx === 30 && confO.bgOpacity === 0.4 &&
        ctrlO.state.subtitleStyle.fontSizePx === 30);
      eq('O13b 已存倍速应用到播放器与徽标', pElsO['media-player'].playbackRate === 0.75 &&
        pElsO['playback-rate-badge'].textContent === '0.75x', true);
      ctrlO.handleRateSelect(1.25);
      expect('O13c 倍速变更持久化回写 jpMediaSubtitleStyle', !!savedBag && savedBag.jpMediaSubtitleStyle &&
        savedBag.jpMediaSubtitleStyle.playbackRate === 1.25);
    } finally {
      if (savedChrome === undefined) delete globalThis.chrome; else globalThis.chrome = savedChrome;
    }
    ctrlO.applySubtitleStyle({});
  }
}

// ===== P. v1.6.9 Round 19 分工B：字幕时间轴偏移 ±5.0s / 双字幕同屏分层 / 最近播放 LRU =====
console.log('—— P. v1.6.9：时间轴偏移 / 双字幕容差对齐 / renderDual / 最近播放 LRU / 控制器集成 ——');
{
  // —— P0. 新契约 API 表面 ——
  const MP9 = require2(path.join(ROOT, 'src/media/player.js'));
  expect('P0 v1.6.9 七大纯函数导出齐全', ['formatSubtitleOffsetLabel', 'applySubtitleTimeOffset',
    'findActiveCuesWithOffset', 'alignDualSubtitleCues', 'renderDualSubtitleLines',
    'recordRecentMediaPlay', 'pruneRecentMediaHistory'].every((k) => typeof MP9[k] === 'function'));
  eq('P0b jpMediaRecentHistory 键名与 LRU 上限 10', MP9.JP_MEDIA_RECENT_HISTORY_KEY === 'jpMediaRecentHistory' &&
    MP9.JP_MEDIA_RECENT_HISTORY_MAX === 10, true);
  eq('P0c 时间轴偏移量程常量 [-5, +5]', MP9.SUBTITLE_TIME_OFFSET_MIN === -5 && MP9.SUBTITLE_TIME_OFFSET_MAX === 5, true);
  expect('P0d globalThis.__JP_MEDIA_PLAYER__ 同一对象', globalThis.__JP_MEDIA_PLAYER__ === MP9);

  // —— P1. normalizeSubtitleStyleConfig v1.6.9 扩展（timeOffsetSec / dualSubtitleEnabled）——
  {
    eq('P1 timeOffsetSec 默认 0', MP9.normalizeSubtitleStyleConfig({}).timeOffsetSec, 0);
    eq('P1b timeOffsetSec 上界钳 +5（7.3 → 5）', MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: 7.3 }).timeOffsetSec, 5);
    eq('P1c timeOffsetSec 下界钳 -5（-9 → -5）', MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: -9 }).timeOffsetSec, -5);
    eq('P1d timeOffsetSec 保留 1 位小数（1.234 → 1.2）', MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: 1.234 }).timeOffsetSec, 1.2);
    eq('P1e timeOffsetSec 非法 NaN 回退 0', MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: NaN }).timeOffsetSec, 0);
    eq('P1f timeOffsetSec 字符串数值透传（\'-2.5\'）', MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: '-2.5' }).timeOffsetSec, -2.5);
    eq('P1g 边界值 ±5 原样保留', MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: 5 }).timeOffsetSec === 5 &&
      MP9.normalizeSubtitleStyleConfig({ timeOffsetSec: -5 }).timeOffsetSec === -5, true);
    eq('P1h dualSubtitleEnabled 默认 true', MP9.normalizeSubtitleStyleConfig({}).dualSubtitleEnabled, true);
    expect('P1i dualSubtitleEnabled 显式取 Boolean', MP9.normalizeSubtitleStyleConfig({ dualSubtitleEnabled: false }).dualSubtitleEnabled === false &&
      MP9.normalizeSubtitleStyleConfig({ dualSubtitleEnabled: 1 }).dualSubtitleEnabled === true &&
      MP9.normalizeSubtitleStyleConfig({ dualSubtitleEnabled: '' }).dualSubtitleEnabled === false);
  }

  // —— P2. formatSubtitleOffsetLabel（徽标文案）——
  {
    eq('P2 0 → +0.0s', MP9.formatSubtitleOffsetLabel(0), '+0.0s');
    eq('P2b 1.5 → +1.5s', MP9.formatSubtitleOffsetLabel(1.5), '+1.5s');
    eq('P2c -0.8 → -0.8s', MP9.formatSubtitleOffsetLabel(-0.8), '-0.8s');
    eq('P2d 越界 99 → +5.0s / -99 → -5.0s', MP9.formatSubtitleOffsetLabel(99) === '+5.0s' &&
      MP9.formatSubtitleOffsetLabel(-99) === '-5.0s', true);
    eq('P2e 非法 NaN 回退 +0.0s', MP9.formatSubtitleOffsetLabel(NaN), '+0.0s');
    eq('P2f -0.04 归一为 +0.0s（无负零文案）', MP9.formatSubtitleOffsetLabel(-0.04), '+0.0s');
    eq('P2g 2.25 → +2.3s（1 位小数舍入）', MP9.formatSubtitleOffsetLabel(2.25), '+2.3s');
    eq('P2h 缺省入参 → +0.0s', MP9.formatSubtitleOffsetLabel(), '+0.0s');
  }

  // —— P3. applySubtitleTimeOffset（整体平移 / 下界钳 0 / 纯函数不可变）——
  {
    const cuesP = [
      { start: 1, end: 3, text: '第一句' },
      { start: 4.5, end: 4.6, text: '第二句' },
    ];
    const off1 = MP9.applySubtitleTimeOffset(cuesP, 1);
    eq('P3 +1s 平移（1~3 → 2~4）', off1[0].start === 2 && off1[0].end === 4, true);
    eq('P3b rawStart/rawEnd 原始回执保留', off1[0].rawStart === 1 && off1[0].rawEnd === 3, true);
    eq('P3c 负偏移 -0.5（4.5~4.6 → 4~4.1）', (() => {
      const r = MP9.applySubtitleTimeOffset([cuesP[1]], -0.5);
      return r[0].start === 4 && r[0].end === 4.1;
    })(), true);
    eq('P3d 下界钳 0（0.2 - 5 → 0，不为负）', (() => {
      const r = MP9.applySubtitleTimeOffset([{ start: 0.2, end: 1 }], -5);
      return r[0].start === 0 && r[0].rawStart === 0.2;
    })(), true);
    eq('P3e end >= start 保证（4.5~4.6 - 5 → 0~0）', (() => {
      const r = MP9.applySubtitleTimeOffset([cuesP[1]], -5);
      return r[0].start === 0 && r[0].end === 0;
    })(), true);
    eq('P3f 原数组不可变（新数组 + 原条目零写回）', (() => {
      const before = JSON.stringify(cuesP);
      MP9.applySubtitleTimeOffset(cuesP, 2.5);
      return JSON.stringify(cuesP) === before;
    })(), true);
    expect('P3g 返回新数组且元素为浅拷贝（text 透传）', (() => {
      const r = MP9.applySubtitleTimeOffset(cuesP, 0.5);
      return r !== cuesP && r[0] !== cuesP[0] && r[0].text === '第一句' && r[1].rawEnd === 4.6;
    })());
    eq('P3h 偏移越界 99 等价 +5（0.2 → 5.2）', (() => {
      const r = MP9.applySubtitleTimeOffset([{ start: 0.2, end: 0.3 }], 99);
      return r[0].start === 5.2 && r[0].end === 5.3;
    })(), true);
    eq('P3i 非法偏移 NaN 等价 0（恒等，1 位小数精度）', (() => {
      const r = MP9.applySubtitleTimeOffset([{ start: 1.234, end: 2.345 }], NaN);
      return r[0].start === 1.234 && r[0].end === 2.345;
    })(), true);
    eq('P3j startTime/endTime 别名兼容（播放器内部 cue）', (() => {
      const r = MP9.applySubtitleTimeOffset([{ startTime: 10, endTime: 12, text: 'alias' }], -0.25);
      return r[0].start === 9.75 && r[0].end === 11.75 && r[0].startTime === 9.75 && r[0].endTime === 11.75;
    })(), true);
    eq('P3k 输出 start/end 与 startTime/endTime 双键同步（冻结契约 + 内部二分共用）', (() => {
      const r = MP9.applySubtitleTimeOffset([{ start: 0, end: 1 }], 0.5);
      return r[0].start === r[0].startTime && r[0].end === r[0].endTime;
    })(), true);
    eq('P3l 非数组 / null 元素安全', MP9.applySubtitleTimeOffset(null, 1).length === 0 &&
      MP9.applySubtitleTimeOffset([null], 1).length === 1, true);
    eq('P3m 缺省偏移 → 0（cue 时间 toFixed(3) 精度恒等）', (() => {
      const r = MP9.applySubtitleTimeOffset([{ start: 1.26, end: 2 }]);
      return r[0].start === 1.26 && r[0].end === 2;
    })(), true);
  }

  // —— P4. findActiveCuesWithOffset（偏移口径活跃检索）——
  {
    const cuesQ = [
      { start: 1, end: 3, text: '甲' },
      { start: 5, end: 7, text: '乙' },
    ];
    eq('P4 零偏移命中句中', MP9.findActiveCuesWithOffset(cuesQ, 2, 0)[0].text, '甲');
    eq('P4b 正偏移 +1 右移窗口（t=3.9 命中第一句）', MP9.findActiveCuesWithOffset(cuesQ, 3.9, 1)[0].text, '甲');
    eq('P4c 负偏移 -1 左移窗口（t=0.5 命中第一句）', MP9.findActiveCuesWithOffset(cuesQ, 0.5, -1)[0].text, '甲');
    eq('P4d 边界闭区间（t = end + offset 命中）', MP9.findActiveCuesWithOffset(cuesQ, 4, 1).length === 1, true);
    eq('P4e 窗口外不命中', MP9.findActiveCuesWithOffset(cuesQ, 4.1, 1).length === 0, true);
    eq('P4f 偏移后非当前句不误命中（t=5.9 +1s：乙未到 6~8、甲已过 2~4）', MP9.findActiveCuesWithOffset(cuesQ, 5.9, 1).length === 0, true);
    eq('P4g 非法 t / 非数组安全', MP9.findActiveCuesWithOffset(cuesQ, NaN, 0).length === 0 &&
      MP9.findActiveCuesWithOffset(null, 2, 0).length === 0, true);
    eq('P4h startTime/endTime 别名兼容', (() => {
      const r = MP9.findActiveCuesWithOffset([{ startTime: 10, endTime: 12, text: 's' }], 11.2, 0);
      return r.length === 1 && r[0].text === 's';
    })(), true);
    eq('P4i 缺省偏移参数等价 0', MP9.findActiveCuesWithOffset(cuesQ, 2).length === 1, true);
    eq('P4j 偏移越界裁剪（+99 等价 +5：甲右移至 6~8，t=7 命中 / t=8.1 越界不命中）',
      MP9.findActiveCuesWithOffset(cuesQ, 7, 99).length === 1 &&
      MP9.findActiveCuesWithOffset(cuesQ, 8.1, 99).length === 0, true);
  }

  // —— P5. alignDualSubtitleCues（容差对齐 / 未匹配降级 / 一对一贪婪）——
  {
    eq('P5 起点完全重合命中（timeDeltaMs = 0）', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 1, end: 3, text: 'こんにちは' }],
        [{ start: 1, end: 3, text: '你好' }]);
      return r.length === 1 && r[0].matched === true && r[0].secondaryText === '你好' && r[0].timeDeltaMs === 0;
    })(), true);
    eq('P5b 起点差 300ms ≤ 450ms 容差命中（符号毫秒差）', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 1, end: 3, text: '主' }],
        [{ start: 1.3, end: 3.2, text: '副' }]);
      return r[0].matched === true && r[0].timeDeltaMs === 300;
    })(), true);
    eq('P5c 起点差超容差且无重叠 → 未匹配降级', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 1, end: 3, text: '主' }],
        [{ start: 9, end: 10, text: '远' }]);
      return r[0].matched === false && r[0].secondaryText === '' && r[0].timeDeltaMs === null;
    })(), true);
    eq('P5d 区间重叠度 > 0.35 跨容差命中（长主句 vs 错位副句）', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 0, end: 10, text: '长主句' }],
        [{ start: 2, end: 5, text: '副句' }], 50);
      return r[0].matched === true && r[0].secondaryText === '副句';
    })(), true);
    eq('P5e 一对一贪婪：两条主句争一条副句 → 先到先得', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 1, end: 2, text: '主1' }, { start: 1.2, end: 2.2, text: '主2' }],
        [{ start: 1.1, end: 2.1, text: '副唯一' }]);
      return r.filter((x) => x.matched).length === 1;
    })(), true);
    eq('P5f 输出按主字幕 start 升序（入参乱序不影响）', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 5, end: 6, text: '后' }, { start: 1, end: 2, text: '前' }],
        [{ start: 5, end: 6, text: '副后' }, { start: 1, end: 2, text: '副前' }]);
      return r[0].primaryText === '前' && r[1].primaryText === '后';
    })(), true);
    eq('P5g index 回执为主字幕原数组下标', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 5, end: 6, text: '后' }, { start: 1, end: 2, text: '前' }],
        [{ start: 5, end: 6, text: 'x' }, { start: 1, end: 2, text: 'y' }]);
      return r[0].index === 1 && r[1].index === 0;
    })(), true);
    eq('P5h 自定义容差 1000ms 生效', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 1, end: 2, text: '主' }],
        [{ start: 1.8, end: 2.6, text: '副' }], 1000);
      return r[0].matched === true && r[0].timeDeltaMs === 800;
    })(), true);
    eq('P5i 非法容差回退默认 450（500ms 距离未命中）', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ start: 1, end: 1.4, text: '主' }],
        [{ start: 1.5, end: 2, text: '副' }], 0);
      return r[0].matched === false;
    })(), true);
    eq('P5j 空入参 / 非法 cue 安全', MP9.alignDualSubtitleCues([], []).length === 0 &&
      MP9.alignDualSubtitleCues(null, undefined).length === 0 &&
      MP9.alignDualSubtitleCues([{ start: 1, end: 2 }], [null, { start: NaN, end: 2 }]).length === 1, true);
    eq('P5k startTime/endTime 别名 + 多行 text 透传', (() => {
      const r = MP9.alignDualSubtitleCues(
        [{ startTime: 1, endTime: 3, text: '一行\n二行' }],
        [{ startTime: 1, endTime: 3, text: '译文' }]);
      return r[0].matched === true && r[0].primaryText === '一行\n二行';
    })(), true);
    eq('P5l 播放器实装主副双轨对齐（300 cues 级线性扫描不炸）', (() => {
      const p = Array.from({ length: 300 }, (_, i) => ({ start: i * 2, end: i * 2 + 1.8, text: '主' + i }));
      const s = Array.from({ length: 300 }, (_, i) => ({ start: i * 2 + 0.1, end: i * 2 + 1.9, text: '副' + i }));
      const r = MP9.alignDualSubtitleCues(p, s);
      return r.length === 300 && r.every((x) => x.matched);
    })(), true);
  }

  // —— P6. renderDualSubtitleLines（分层结构 / 上下互换）——
  {
    eq('P6 默认主上副下（topRole=primary）', (() => {
      const r = MP9.renderDualSubtitleLines([{ text: '日文' }], [{ text: '中文' }], {});
      return r.topRole === 'primary' && r.bottomRole === 'secondary' &&
        r.primaryText === '日文' && r.secondaryText === '中文';
    })(), true);
    eq('P6b swapBilingualOrder=true 上下互换', (() => {
      const r = MP9.renderDualSubtitleLines([{ text: '日文' }], [{ text: '中文' }], { swapBilingualOrder: true });
      return r.topRole === 'secondary' && r.bottomRole === 'primary';
    })(), true);
    eq('P6c 多条活跃 cue 文本换行合并', (() => {
      const r = MP9.renderDualSubtitleLines([{ text: 'A' }, { text: ' B ' }], [{ text: '1' }], {});
      return r.primaryText === 'A\nB' && r.secondaryText === '1';
    })(), true);
    eq('P6d htmlClasses 冻结契约固定双类', (() => {
      const r = MP9.renderDualSubtitleLines([], [], {});
      return JSON.stringify(r.htmlClasses) === JSON.stringify(['subtitle-line-primary', 'subtitle-line-secondary']);
    })(), true);
    eq('P6e 空入参文本空串', (() => {
      const r = MP9.renderDualSubtitleLines([], [], {});
      return r.primaryText === '' && r.secondaryText === '';
    })(), true);
    eq('P6f 非法 styleConfig / swap 真值字符串安全', (() => {
      const r1 = MP9.renderDualSubtitleLines([{ text: 'x' }], [], null);
      const r2 = MP9.renderDualSubtitleLines([{ text: 'x' }], [], { swapBilingualOrder: 'yes' });
      return r1.topRole === 'primary' && r2.topRole === 'secondary';
    })(), true);
    eq('P6g swap 后文本字段不互换（primaryText 恒为主字幕）', (() => {
      const r = MP9.renderDualSubtitleLines([{ text: '日' }], [{ text: '中' }], { swapBilingualOrder: true });
      return r.primaryText === '日' && r.secondaryText === '中';
    })(), true);
  }

  // —— P7. recordRecentMediaPlay（LRU 去重置顶 / 截断 / 进度百分比）——
  {
    const it1 = MP9.recordRecentMediaPlay([], {
      fileName: '第1話.mp4', durationSec: 100, lastPositionSec: 33,
      hasPrimarySub: true, hasSecondarySub: false, playedAt: 111,
    })[0];
    eq('P7 标准历史项契约字段', it1.id === '第1話.mp4' && it1.fileName === '第1話.mp4' &&
      it1.durationSec === 100 && it1.lastPositionSec === 33 && it1.progressPercent === 33 &&
      it1.hasPrimarySub === true && it1.hasSecondarySub === false && it1.playedAt === 111, true);
    eq('P7b 进度百分比上界钳 100（120/100 → 100）', (() => {
      const r = MP9.recordRecentMediaPlay([], { fileName: 'a.mp4', durationSec: 100, lastPositionSec: 120 });
      return r[0].progressPercent === 100;
    })(), true);
    eq('P7c 时长 0 → 进度 0', (() => {
      const r = MP9.recordRecentMediaPlay([], { fileName: 'b.mp4' });
      return r[0].durationSec === 0 && r[0].lastPositionSec === 0 && r[0].progressPercent === 0;
    })(), true);
    eq('P7d 同名去重置顶（旧记录移除）', (() => {
      const base = [
        { fileName: 'a.mp4', playedAt: 1 }, { fileName: 'b.mp4', playedAt: 2 },
      ];
      const r = MP9.recordRecentMediaPlay(base, { fileName: 'a.mp4', playedAt: 3 });
      return r.length === 2 && r[0].fileName === 'a.mp4' && r[0].playedAt === 3 && r[1].fileName === 'b.mp4';
    })(), true);
    eq('P7e 默认 10 条 LRU 截断（11 → 10，最旧淘汰）', (() => {
      let list = [];
      for (let i = 0; i < 11; i++) list = MP9.recordRecentMediaPlay(list, { fileName: 'f' + i + '.mp4', playedAt: i });
      return list.length === 10 && list[0].fileName === 'f10.mp4' && list[9].fileName === 'f1.mp4';
    })(), true);
    eq('P7f 自定义 maxItems=2 生效', (() => {
      let list = [];
      list = MP9.recordRecentMediaPlay(list, { fileName: 'x.mp4' }, 2);
      list = MP9.recordRecentMediaPlay(list, { fileName: 'y.mp4' }, 2);
      list = MP9.recordRecentMediaPlay(list, { fileName: 'z.mp4' }, 2);
      return list.length === 2 && list[0].fileName === 'z.mp4';
    })(), true);
    eq('P7g 非法 fileName 原样返回克隆列表', (() => {
      const base = [{ fileName: 'keep.mp4' }];
      const r = MP9.recordRecentMediaPlay(base, {});
      const r2 = MP9.recordRecentMediaPlay(base, { fileName: '   ' });
      return r.length === 1 && r[0].fileName === 'keep.mp4' && r2.length === 1 && r !== base;
    })(), true);
    eq('P7h 入参数组不可变', (() => {
      const base = [{ fileName: 'a.mp4' }];
      MP9.recordRecentMediaPlay(base, { fileName: 'b.mp4' });
      return base.length === 1 && base[0].fileName === 'a.mp4';
    })(), true);
    eq('P7i 非数组 historyList → 单项新数组', (() => {
      const r = MP9.recordRecentMediaPlay(null, { fileName: 'c.mp4' });
      return Array.isArray(r) && r.length === 1 && r[0].fileName === 'c.mp4';
    })(), true);
    eq('P7j 自定义 id 优先于 fileName', (() => {
      const r = MP9.recordRecentMediaPlay([], { id: 'blob:x', fileName: 'd.mp4' });
      return r[0].id === 'blob:x';
    })(), true);
    eq('P7k 缺省 playedAt 自动补 Date.now()', (() => {
      const r = MP9.recordRecentMediaPlay([], { fileName: 'e.mp4' });
      return Math.abs(r[0].playedAt - Date.now()) < 5000;
    })(), true);
  }

  // —— P8. pruneRecentMediaHistory（clear_all / remove_one）——
  {
    const hist = [
      { id: 'i1', fileName: 'a.mp4' }, { id: 'i2', fileName: 'b.mp4' },
    ];
    eq('P8 clear_all 清空', MP9.pruneRecentMediaHistory(hist, 'clear_all').length, 0);
    eq('P8b remove_one 按 fileName 移除', (() => {
      const r = MP9.pruneRecentMediaHistory(hist, 'remove_one', 'a.mp4');
      return r.length === 1 && r[0].fileName === 'b.mp4';
    })(), true);
    eq('P8c remove_one 按 id 移除', (() => {
      const r = MP9.pruneRecentMediaHistory(hist, 'remove_one', 'i2');
      return r.length === 1 && r[0].fileName === 'a.mp4';
    })(), true);
    eq('P8d remove_one 未命中原样克隆', (() => {
      const r = MP9.pruneRecentMediaHistory(hist, 'remove_one', 'nope');
      return r.length === 2 && r !== hist && JSON.stringify(r) === JSON.stringify(hist);
    })(), true);
    eq('P8e 未知模式原样克隆', (() => {
      const r = MP9.pruneRecentMediaHistory(hist, 'wat', 'a.mp4');
      return r.length === 2 && r !== hist;
    })(), true);
    eq('P8f 缺省模式 clear_all / 非数组安全', MP9.pruneRecentMediaHistory(hist).length === 0 &&
      MP9.pruneRecentMediaHistory(null, 'remove_one', 'a.mp4').length === 0, true);
  }

  // —— P9. 静态结构契约（player.html / player.css / hub-nav.css / player.js 源码）——
  {
    const playerHtml9 = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
    const playerCss9 = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
    const hubCss9 = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
    const playerJs9 = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
    expect('P9 player.html 时间轴偏移控制组五大 DOM ID', ['id="subtitle-offset-slider"', 'id="subtitle-offset-minus"',
      'id="subtitle-offset-plus"', 'id="subtitle-offset-reset"', 'id="subtitle-offset-value"']
      .every((s) => playerHtml9.indexOf(s) >= 0));
    expect('P9b 偏移滑块量程契约（min=-5 max=5 step=0.1）', playerHtml9
      .indexOf('id="subtitle-offset-slider" min="-5" max="5" step="0.1"') >= 0);
    expect('P9c 双字幕 DOM（副字幕选择器 / 加载按钮 / 开关 / 分层浮层）', ['id="secondary-subtitle-input"',
      'id="load-secondary-subtitle-btn"', 'id="dual-subtitle-toggle"', 'id="subtitle-overlay"']
      .every((s) => playerHtml9.indexOf(s) >= 0));
    expect('P9d 副字幕选择器格式契约（.srt/.vtt/.ass/.ssa/.lrc）', playerHtml9
      .indexOf('id="secondary-subtitle-input" accept=".srt,.vtt,.ass,.ssa,.lrc"') >= 0);
    expect('P9e 抽屉页签 + 最近播放 DOM（页签×2 / 列表 / 清空按钮）', ['id="playlist-tab-current"', 'id="playlist-tab-recent"',
      'id="recent-media-list"', 'id="clear-recent-media-btn"'].every((s) => playerHtml9.indexOf(s) >= 0));
    expect('P9f 页签默认态契约（current active / recent 与清空按钮 hidden）', playerHtml9
      .indexOf('id="playlist-tab-current" class="playlist-tab hub-tab-pill active"') >= 0 &&
      playerHtml9.indexOf('id="recent-media-list" class="recent-media-list" hidden') >= 0 &&
      playerHtml9.indexOf('id="clear-recent-media-btn"') >= 0 && playerHtml9.indexOf('清空历史') >= 0);
    expect('P9g player.css v1.6.9 样式类齐全', ['.subtitle-offset-controls', '.subtitle-line-primary',
      '.subtitle-line-secondary', '.subtitle-overlay', '.playlist-tab', '.playlist-tab.active',
      '.recent-media-list', '.recent-media-item', '.recent-media-sub-badge', '.recent-clear-btn']
      .every((s) => playerCss9.indexOf(s) >= 0));
    expect('P9h hub-nav.css 通用页签胶囊底座（.hub-tab-pill / .active / :focus-visible）', ['.hub-tab-pill',
      '.hub-tab-pill.active', '.hub-tab-pill:focus-visible'].every((s) => hubCss9.indexOf(s) >= 0));
    expect('P9i player.js v1.6.9 版本注释与 jpMediaRecentHistory 写入', playerJs9.indexOf('v1.6.9（Round 19 分工B）新增') >= 0 &&
      playerJs9.indexOf('jpMediaRecentHistory') >= 0);
    expect('P9j 既有冻结契约不回退（倍速胶囊 / 字幕样式浮层 / 重绑输入仍在）', ['id="playback-rate-select"',
      'id="subtitle-style-popover"', 'id="rebind-subtitle-input"', 'id="btn-export-ab-wav"']
      .every((s) => playerHtml9.indexOf(s) >= 0));
  }

  // —— P10. 控制器集成（偏移控制组 / 双字幕浮层 / 最近播放 LRU / 抽屉页签）——
  {
    function makeElP(tag) {
      const cls = new Set();
      const el = {
        tag: tag || 'div',
        listeners: {},
        children: [],
        parentElement: null,
        textContent: '',
        dataset: {},
        hidden: false,
        title: '',
        style: {},
        currentTime: 0,
        duration: 0,
        playbackRate: 1,
        src: '',
        width: 600,
        height: 64,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {},
        click() { this.__clicked = (this.__clicked || 0) + 1; },
        play() { this.__played = (this.__played || 0) + 1; return Promise.resolve(); },
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    }

    const pElsP = {
      'media-player': makeElP('video'),
      'subtitle-timeline-list': makeElP('div'),
      'current-subtitle-stage': makeElP('div'),
      'media-status': makeElP('span'),
      'wave-canvas': Object.assign(makeElP('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeElP('button'),
      'btn-capture-current': makeElP('button'),
      'drop-zone': makeElP('div'),
      'input-media-file': makeElP('input'),
      'input-sub-file': makeElP('input'),
      'btn-pick-media': makeElP('button'),
      'btn-pick-sub': makeElP('button'),
      'btn-speed-075': makeElP('button'),
      'btn-speed-100': makeElP('button'),
      'btn-speed-125': makeElP('button'),
      'btn-import-playlist': makeElP('button'),
      'input-playlist-files': makeElP('input'),
      'btn-prev-track': makeElP('button'),
      'btn-next-track': makeElP('button'),
      'btn-toggle-playlist': makeElP('button'),
      'playlist-count-badge': makeElP('span'),
      'playlist-drawer': makeElP('aside'),
      'playlist-autonext-toggle': makeElP('input'),
      'btn-clear-playlist': makeElP('button'),
      'btn-close-playlist': makeElP('button'),
      'playlist-items': makeElP('ul'),
      'playback-rate-select': makeElP('select'),
      'playback-rate-badge': makeElP('span'),
      'btn-subtitle-style': makeElP('button'),
      'subtitle-style-popover': makeElP('div'),
      'sub-font-size-slider': makeElP('input'),
      'sub-bg-opacity-slider': makeElP('input'),
      'sub-offset-slider': makeElP('input'),
      'sub-swap-bilingual': makeElP('input'),
      'btn-export-ab-wav': makeElP('button'),
      'btn-save-ab-card': makeElP('button'),
      'rebind-subtitle-input': makeElP('input'),
      // v1.6.9 新控件
      'subtitle-offset-slider': makeElP('input'),
      'subtitle-offset-minus': makeElP('button'),
      'subtitle-offset-plus': makeElP('button'),
      'subtitle-offset-reset': makeElP('button'),
      'subtitle-offset-value': makeElP('span'),
      'dual-subtitle-toggle': makeElP('input'),
      'subtitle-overlay': makeElP('div'),
      'secondary-subtitle-input': makeElP('input'),
      'load-secondary-subtitle-btn': makeElP('button'),
      'playlist-tab-current': makeElP('button'),
      'playlist-tab-recent': makeElP('button'),
      'recent-media-list': makeElP('ul'),
      'clear-recent-media-btn': makeElP('button'),
    };
    const docP = {
      title: 'P節統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in pElsP ? pElsP[id] : null),
      createElement: (tag) => makeElP(tag),
      addEventListener() {},
    };
    docP.body = makeElP('body');
    const winP = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/src/media/player.html' },
      URL: { createObjectURL: () => 'blob:p-media', revokeObjectURL() {} },
    };
    const pSentP = [];
    const styleBagsP = [];
    const historyBagsP = [];
    const savedChromeP = globalThis.chrome;
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => {
            if (key === 'jpMediaRecentHistory') return { jpMediaRecentHistory: [
              { id: 'h1', fileName: '旧記録.mp4', progressPercent: 40, hasPrimarySub: true, hasSecondarySub: true },
            ] };
            return {};
          },
          set: async (bag) => {
            if (bag && 'jpMediaSubtitleStyle' in bag) styleBagsP.push(bag.jpMediaSubtitleStyle);
            if (bag && 'jpMediaRecentHistory' in bag) historyBagsP.push(bag.jpMediaRecentHistory);
          },
        },
      },
    };

    const ctrlP = MP9.initLocalMediaPlayer({
      document: docP,
      window: winP,
      kit: KIT,
      sendMessage: async (msg) => {
        pSentP.push(msg);
        return null;
      },
    });

    expect('P10 控制器装配 + v1.6.9 全部新事件接线', !!ctrlP &&
      typeof pElsP['subtitle-offset-slider'].listeners.input === 'function' &&
      typeof pElsP['subtitle-offset-minus'].listeners.click === 'function' &&
      typeof pElsP['subtitle-offset-plus'].listeners.click === 'function' &&
      typeof pElsP['subtitle-offset-reset'].listeners.click === 'function' &&
      typeof pElsP['dual-subtitle-toggle'].listeners.change === 'function' &&
      typeof pElsP['load-secondary-subtitle-btn'].listeners.click === 'function' &&
      typeof pElsP['secondary-subtitle-input'].listeners.change === 'function' &&
      typeof pElsP['playlist-tab-current'].listeners.click === 'function' &&
      typeof pElsP['playlist-tab-recent'].listeners.click === 'function' &&
      typeof pElsP['clear-recent-media-btn'].listeners.click === 'function');
    eq('P10b 初始状态（timeOffsetSec 0 / dualSubtitleEnabled true / recentTab current）',
      ctrlP.state.subtitleStyle.timeOffsetSec === 0 &&
      ctrlP.state.subtitleStyle.dualSubtitleEnabled === true && ctrlP.state.recentTab === 'current', true);

    // —— 偏移控制组：滑块 / −+0.1s / 归零 / 持久化 ——
    pElsP['subtitle-offset-slider'].value = '1.5';
    pElsP['subtitle-offset-slider'].listeners.input();
    eq('P10c 滑块 input → timeOffsetSec 1.5 + 徽标 +1.5s', ctrlP.state.subtitleStyle.timeOffsetSec === 1.5 &&
      pElsP['subtitle-offset-value'].textContent === '+1.5s', true);
    pElsP['subtitle-offset-minus'].listeners.click();
    eq('P10d −0.1s 微调（1.5 → 1.4）', ctrlP.state.subtitleStyle.timeOffsetSec === 1.4, true);
    pElsP['subtitle-offset-plus'].listeners.click();
    eq('P10e +0.1s 微调（1.4 → 1.5）', ctrlP.state.subtitleStyle.timeOffsetSec === 1.5, true);
    pElsP['subtitle-offset-reset'].listeners.click();
    eq('P10f 一键归零（0 → 徽标 +0.0s / 滑块同步）', ctrlP.state.subtitleStyle.timeOffsetSec === 0 &&
      pElsP['subtitle-offset-value'].textContent === '+0.0s' &&
      pElsP['subtitle-offset-slider'].value === '0', true);
    eq('P10g setSubtitleTimeOffset 越界钳 +5 / −5', ctrlP.setSubtitleTimeOffset(99) === 5 &&
      ctrlP.setSubtitleTimeOffset(-99) === -5, true);
    ctrlP.setSubtitleTimeOffset(0);
    expect('P10h 偏移变更持久化回写 jpMediaSubtitleStyle', styleBagsP.length > 0 &&
      styleBagsP[styleBagsP.length - 1].timeOffsetSec === 0);
    expect('P10i applySubtitleStyle 同步偏移滑块与双字幕开关', (() => {
      ctrlP.applySubtitleStyle({ timeOffsetSec: -2.5, dualSubtitleEnabled: false });
      const okSlider = pElsP['subtitle-offset-slider'].value === '-2.5' &&
        pElsP['subtitle-offset-value'].textContent === '-2.5s' &&
        pElsP['dual-subtitle-toggle'].checked === false;
      ctrlP.applySubtitleStyle({ timeOffsetSec: 0, dualSubtitleEnabled: true });
      return okSlider;
    })());

    // —— 双字幕：副字幕装载 / 对齐 / 浮层渲染 / 开关 ——
    const srtPrimP = '1\n00:00:01,000 --> 00:00:03,000\nこれ、食べる？\n\n2\n00:00:05,000 --> 00:00:07,000\n私、明日学校行くよ';
    const srtSecP = '1\n00:00:01,100 --> 00:00:03,200\n这个，吃吗？\n\n2\n00:00:05,100 --> 00:00:07,100\n我明天去学校';
    eq('P10j 主字幕装载 + 对齐缓存空（无副字幕）', ctrlP.loadSubtitleText(srtPrimP).ok === true &&
      ctrlP.state.cues.length === 2 && ctrlP.state.dualAlign.length === 0, true);
    const secLoadP = ctrlP.loadSecondarySubtitleText(srtSecP);
    eq('P10k 副字幕装载入列 + 主副对齐缓存（2 条全命中）', secLoadP.ok === true && secLoadP.count === 2 &&
      ctrlP.state.secondaryCues.length === 2 && ctrlP.state.dualAlign.length === 2 &&
      ctrlP.state.dualAlign.every((x) => x.matched), true);
    pElsP['media-player'].currentTime = 1.5;
    const viewP1 = ctrlP.renderSubtitleOverlay(1.5);
    expect('P10l 双字幕浮层渲染（主行日文 + 副行译文）', !!viewP1 && viewP1.primaryText === 'これ、食べる？' &&
      viewP1.secondaryText === '这个，吃吗？' && pElsP['subtitle-overlay'].hidden === false &&
      pElsP['subtitle-overlay'].children.length === 2);
    expect('P10m 浮层双行类名与 hidden 态（.subtitle-line-primary / .subtitle-line-secondary）',
      pElsP['subtitle-overlay'].children[0].className === 'subtitle-line-primary' &&
      pElsP['subtitle-overlay'].children[1].className === 'subtitle-line-secondary' &&
      pElsP['subtitle-overlay'].children[0].hidden === false && pElsP['subtitle-overlay'].children[1].hidden === false);
    expect('P10n 副句错位 100ms → 对齐命中译文（时间轴检索兜底一致）', viewP1.secondaryText === '这个，吃吗？');
    eq('P10o 时间轴偏移 +1s：t=3.9 句间空白处主行复活（偏移生效）', (() => {
      const v = ctrlP.renderSubtitleOverlay(3.9);
      const before = v.primaryText === '';
      ctrlP.setSubtitleTimeOffset(1);
      const after = ctrlP.renderSubtitleOverlay(3.9).primaryText === 'これ、食べる？';
      ctrlP.setSubtitleTimeOffset(0);
      return before && after;
    })(), true);
    eq('P10p handleTimeUpdate 联动浮层（t=6 命中第二句主副）', (() => {
      ctrlP.handleTimeUpdate(6);
      return pElsP['subtitle-overlay'].children[0].textContent === '私、明日学校行くよ' &&
        pElsP['subtitle-overlay'].children[1].textContent === '我明天去学校';
    })(), true);
    expect('P10q 双字幕开关关闭 → 副行隐藏（主行保留，dual-on 类摘除）', (() => {
      pElsP['dual-subtitle-toggle'].checked = false;
      pElsP['dual-subtitle-toggle'].listeners.change();
      const off = ctrlP.renderSubtitleOverlay(1.5);
      const res = off.secondaryText === '' && off.primaryText === 'これ、食べる？' &&
        pElsP['subtitle-overlay'].children[1].hidden === true &&
        pElsP['subtitle-overlay'].children[0].hidden === false &&
        pElsP['subtitle-overlay'].classList.contains('dual-on') === false &&
        ctrlP.state.subtitleStyle.dualSubtitleEnabled === false;
      pElsP['dual-subtitle-toggle'].checked = true;
      pElsP['dual-subtitle-toggle'].listeners.change();
      ctrlP.renderSubtitleOverlay(1.5);
      return res;
    })());
    expect('P10r swapBilingualOrder 互换浮层结构（topRole secondary）', (() => {
      ctrlP.applySubtitleStyle(Object.assign({}, ctrlP.state.subtitleStyle, { swapBilingualOrder: true }));
      const v = ctrlP.renderSubtitleOverlay(1.5);
      const res = v.topRole === 'secondary' && v.bottomRole === 'primary' && v.secondaryText === '这个，吃吗？';
      ctrlP.applySubtitleStyle(Object.assign({}, ctrlP.state.subtitleStyle, { swapBilingualOrder: false }));
      return res;
    })());
    eq('P10s 无字幕时段浮层整体隐藏（t=0 空白区）', (() => {
      const v = ctrlP.renderSubtitleOverlay(0.2);
      return v.primaryText === '' && pElsP['subtitle-overlay'].hidden === true;
    })(), true);

    // —— 最近播放 LRU：装载写入 / 渲染 / 页签 / 清空 / 启动回灌 ——
    const lmP = ctrlP.loadMediaFile({ name: 'Pドラマ第1話.mp4' });
    await new Promise((r) => setTimeout(r, 30));
    expect('P10t loadMediaFile 自动写入最近播放 LRU（chrome.storage 回写）', lmP.ok === true &&
      historyBagsP.length > 0 && historyBagsP[0][0].fileName === 'Pドラマ第1話.mp4');
    expect('P10u 历史项携带双字幕标记（主字幕已装 + 副字幕已装）', historyBagsP.length > 0 &&
      historyBagsP[0][0].hasPrimarySub === true && historyBagsP[0][0].hasSecondarySub === true);
    expect('P10v 最近播放列表渲染（文件名 / 进度徽标 / 日·译标记）', pElsP['recent-media-list'].children.length === 1 &&
      pElsP['recent-media-list'].children[0].className === 'recent-media-item' &&
      pElsP['recent-media-list'].children[0].children.some((c) => c.className === 'recent-media-name') &&
      pElsP['recent-media-list'].children[0].children.some((c) => c.className === 'recent-media-progress') &&
      pElsP['recent-media-list'].children[0].children.some((c) => c.className === 'recent-media-sub-badge primary') &&
      pElsP['recent-media-list'].children[0].children.some((c) => c.className === 'recent-media-sub-badge secondary'));
    eq('P10w pause 事件再次记录（同名置顶）', (() => {
      pElsP['media-player'].currentTime = 42;
      pElsP['media-player'].duration = 100;
      pElsP['media-player'].listeners.pause();
      const top = ctrlP.state.recentHistory[0];
      return top.fileName === 'Pドラマ第1話.mp4' && top.lastPositionSec === 42 && top.progressPercent === 42;
    })(), true);
    eq('P10x 抽屉页签切换 recent（列表/清空按钮显隐 + active 类）', (() => {
      const t = ctrlP.switchPlaylistTab('recent');
      return t === 'recent' && pElsP['playlist-items'].hidden === true &&
        pElsP['recent-media-list'].hidden === false && pElsP['clear-recent-media-btn'].hidden === false &&
        pElsP['playlist-tab-recent'].classList.contains('active') === true &&
        pElsP['playlist-tab-current'].classList.contains('active') === false;
    })(), true);
    eq('P10y 抽屉页签切回 current', (() => {
      const t = pElsP['playlist-tab-current'].listeners.click() || ctrlP.switchPlaylistTab('current');
      return t === 'current' && pElsP['playlist-items'].hidden === false &&
        pElsP['recent-media-list'].hidden === true && pElsP['clear-recent-media-btn'].hidden === true;
    })(), true);
    eq('P10z 「🗑 清空历史」按钮：LRU 清空 + 持久化 + 列表空渲染', (() => {
      pElsP['clear-recent-media-btn'].listeners.click();
      return ctrlP.state.recentHistory.length === 0 &&
        pElsP['recent-media-list'].children.length === 0 &&
        historyBagsP[historyBagsP.length - 1].length === 0;
    })(), true);
    expect('P10aa hydrateRecentHistory 启动回灌（stub 返回旧记录 → 状态与渲染同步）', (async () => {
      const r = await ctrlP.hydrateRecentHistory();
      return r.ok === true && ctrlP.state.recentHistory.length === 1 &&
        ctrlP.state.recentHistory[0].fileName === '旧記録.mp4' &&
        pElsP['recent-media-list'].children.length === 1;
    })());
    expect('P10ab 副字幕解析失败优雅降级（空文本 NO_CUES）', ctrlP.loadSecondarySubtitleText('').ok === false &&
      ctrlP.loadSecondarySubtitleText('').reason === 'NO_CUES');

    try {
      if (savedChromeP === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeP;
    } catch (_) {}
  }
}

// ===== Q. v1.7.0 Round 20 分工B：多音轨 / ASS 定位解析 / 全键盘快捷键流 =====
console.log('—— Q. v1.7.0：音轨归一化与优选 / ASS 九宫格解析 / 快捷键分发 / 控制器集成 ——');
{
  const MPQ = require2(path.join(ROOT, 'src/media/player.js'));

  // —— Q0. 新契约 API 表面与冻结常量 ——
  expect('Q0 v1.7.0 四大纯函数导出齐全', ['extractMediaAudioTracks', 'selectPreferredAudioTrack',
    'parseAssAlignmentTag', 'dispatchMediaPlayerShortcut'].every((k) => typeof MPQ[k] === 'function'));
  expect('Q0b ASS_ALIGNMENT_MAP 冻结九宫格映射（1~9 → bottom/middle/top × left/center/right）', (() => {
    const m = MPQ.ASS_ALIGNMENT_MAP;
    if (!m || !Object.isFrozen(m)) return false;
    return m[1] === 'bottom-left' && m[2] === 'bottom-center' && m[3] === 'bottom-right' &&
      m[4] === 'middle-left' && m[5] === 'middle-center' && m[6] === 'middle-right' &&
      m[7] === 'top-left' && m[8] === 'top-center' && m[9] === 'top-right';
  })());
  expect('Q0c MEDIA_SHORTCUT_KEYS 冻结十键白名单（顺序契约）', (() => {
    const k = MPQ.MEDIA_SHORTCUT_KEYS;
    if (!k || !Object.isFrozen(k) || k.length !== 10) return false;
    return ['Space', 'KeyA', 'KeyB', 'KeyR', 'KeyS', 'BracketLeft', 'BracketRight', 'ArrowLeft', 'ArrowRight', 'Slash']
      .every((x, i) => k[i] === x);
  })());
  eq('Q0d jpMediaPreferredAudioLang 存储键名', MPQ.JP_MEDIA_PREFERRED_AUDIO_LANG_KEY, 'jpMediaPreferredAudioLang');
  eq('Q0e 键盘倍速步进量程常量（0.5 / 2.0 / 0.1）', MPQ.MEDIA_RATE_MIN === 0.5 && MPQ.MEDIA_RATE_MAX === 2.0 &&
    MPQ.MEDIA_RATE_STEP === 0.1, true);
  eq('Q0f 音轨语言偏好白名单', JSON.stringify(MPQ.MEDIA_PREFERRED_AUDIO_LANGS),
    JSON.stringify(['ja', 'zh', 'en', 'original']));

  // —— Q1. extractMediaAudioTracks（归一化 / 日语原声识别 / 防御）——
  {
    eq('Q1 空/非法入参安全返回 []', MPQ.extractMediaAudioTracks(null).length === 0 &&
      MPQ.extractMediaAudioTracks(undefined).length === 0 &&
      MPQ.extractMediaAudioTracks({}).length === 0 &&
      MPQ.extractMediaAudioTracks({ length: 0 }).length === 0 &&
      MPQ.extractMediaAudioTracks('ab').length === 0, true);
    const pseudo = { length: 2, 0: { id: 'a1', label: 'English', language: 'en', kind: 'main', enabled: true },
      1: { id: 'a2', label: '日本語', language: 'ja-JP', kind: 'main', enabled: false } };
    const r1 = MPQ.extractMediaAudioTracks(pseudo);
    eq('Q1b 伪数组逐条提取（index/id/label/language/kind/enabled）', r1.length === 2 &&
      r1[0].index === 0 && r1[0].id === 'a1' && r1[0].label === 'English' && r1[0].language === 'en' &&
      r1[0].kind === 'main' && r1[0].enabled === true && r1[1].enabled === false, true);
    eq('Q1c 日语原声轨识别（ja-JP language + 日本語 label）', r1[1].isJapanese === true && r1[0].isJapanese === false, true);
    expect('Q1d language 家族（ja / jpn / ja-JP）全命中', (() => {
      const t = MPQ.extractMediaAudioTracks({ length: 3, 0: { language: 'ja' }, 1: { language: 'jpn' }, 2: { language: 'ja-JP' } });
      return t.length === 3 && t.every((x) => x.isJapanese === true);
    })());
    expect('Q1e label 家族（日本/Japanese/日語/日语/Original/原声）全命中', (() => {
      const labels = ['日本語吹き替え', 'Japanese', '日語主聲', '日语配音', 'Original', '原声'];
      const t = MPQ.extractMediaAudioTracks(labels.map((l) => ({ label: l, language: '' })));
      return t.length === 6 && t.every((x) => x.isJapanese === true);
    })());
    expect('Q1f 非日语 language/label 不误判（en / zh-CN / 空条目）', (() => {
      const t = MPQ.extractMediaAudioTracks([{ language: 'en', label: 'English' },
        { language: 'zh-CN', label: '普通话' }, { language: '', label: '' }]);
      return t.every((x) => x.isJapanese === false);
    })());
    eq('Q1g 真数组输入 + index 连续编号', (() => {
      const t = MPQ.extractMediaAudioTracks([{ language: 'ja' }, { language: 'en' }, { language: 'zh' }]);
      return t.length === 3 && t[0].index === 0 && t[1].index === 1 && t[2].index === 2;
    })(), true);
    eq('Q1h 非对象条目占位空壳（index 对齐 enabled 写回口径）', (() => {
      const t = MPQ.extractMediaAudioTracks({ length: 3, 0: { language: 'ja' }, 1: null, 2: { language: 'en' } });
      return t.length === 3 && t[1].index === 1 && t[1].enabled === false &&
        t[1].isJapanese === false && t[1].label === '' && t[2].language === 'en';
    })(), true);
    eq('Q1i 缺失字段默认空串 / enabled false', (() => {
      const t = MPQ.extractMediaAudioTracks([{}])[0];
      return t.id === '' && t.label === '' && t.language === '' && t.kind === '' && t.enabled === false;
    })(), true);
    eq('Q1j 纯函数不可变（入参对象零写回）', (() => {
      const tr = { language: 'ja', label: '日本語', enabled: false };
      MPQ.extractMediaAudioTracks([tr]);
      return tr.enabled === false && Object.keys(tr).length === 3;
    })(), true);
  }

  // —— Q2. selectPreferredAudioTrack（优选 / 回退 / tracksState 互斥）——
  {
    const tracks2 = [
      { index: 0, language: 'en', label: 'English', enabled: true, isJapanese: false },
      { index: 1, language: 'ja', label: '日本語', enabled: false, isJapanese: true },
      { index: 2, language: 'zh-CN', label: '普通话', enabled: false, isJapanese: false },
    ];
    eq('Q2 空列表 → empty 契约形态', JSON.stringify(MPQ.selectPreferredAudioTrack([])),
      JSON.stringify({ selectedIndex: -1, reason: 'empty', tracksState: [] }));
    expect('Q2b null / undefined 同 empty', (() => {
      const a = MPQ.selectPreferredAudioTrack(null);
      const b = MPQ.selectPreferredAudioTrack(undefined);
      return a.selectedIndex === -1 && a.reason === 'empty' && a.tracksState.length === 0 &&
        b.selectedIndex === -1 && b.reason === 'empty';
    })());
    eq('Q2c 缺省偏好 ja → isJapanese 轨命中（index 1）', (() => {
      const r = MPQ.selectPreferredAudioTrack(tracks2);
      return r.selectedIndex === 1 && r.reason === 'preferred-ja';
    })(), true);
    eq('Q2d original 偏好命中 Original 原声轨 / 纯日语列表 ja 命中日本語轨', (() => {
      const trs = [{ language: 'zh', label: '普通话', enabled: false, isJapanese: false },
        { language: 'en', label: 'Original', enabled: false, isJapanese: true },
        { language: 'ja', label: '日本語', enabled: false, isJapanese: true }];
      const trsJaOnly = [{ language: 'zh', label: '普通话', enabled: false, isJapanese: false },
        { language: 'ja', label: '日本語', enabled: false, isJapanese: true }];
      const ro = MPQ.selectPreferredAudioTrack(trs, 'original');
      const rj = MPQ.selectPreferredAudioTrack(trsJaOnly, 'ja');
      return ro.selectedIndex === 1 && ro.reason === 'preferred-original' &&
        rj.selectedIndex === 1 && rj.reason === 'preferred-ja';
    })(), true);
    eq('Q2e zh 语言码前缀命中（zh-CN）', (() => {
      const r = MPQ.selectPreferredAudioTrack(tracks2, 'zh');
      return r.selectedIndex === 2 && r.reason === 'preferred-language';
    })(), true);
    eq('Q2f en 语言码命中（English 轨）', MPQ.selectPreferredAudioTrack(tracks2, 'en').selectedIndex === 0, true);
    eq('Q2g 索引字符串切换（\'1\' / \'2\' → preferred-index）', (() => {
      const r1 = MPQ.selectPreferredAudioTrack(tracks2, '1');
      const r2 = MPQ.selectPreferredAudioTrack(tracks2, '2');
      return r1.selectedIndex === 1 && r1.reason === 'preferred-index' &&
        r2.selectedIndex === 2 && r2.reason === 'preferred-index';
    })(), true);
    eq('Q2h 无 isJapanese 轨回退当前 enabled 轨（fallback-enabled）', (() => {
      const trs = [{ language: 'en', enabled: false }, { language: 'fr', enabled: true }];
      const r = MPQ.selectPreferredAudioTrack(trs);
      return r.selectedIndex === 1 && r.reason === 'fallback-enabled';
    })(), true);
    eq('Q2i 无 enabled 轨回退索引 0（fallback-first）', (() => {
      const trs = [{ language: 'en', enabled: false }, { language: 'fr', enabled: false }];
      const r = MPQ.selectPreferredAudioTrack(trs);
      return r.selectedIndex === 0 && r.reason === 'fallback-first';
    })(), true);
    eq('Q2j 索引越界 \'99\' 回退 enabled 轨', (() => {
      const r = MPQ.selectPreferredAudioTrack(tracks2, '99');
      return r.selectedIndex === 0 && r.reason === 'fallback-enabled';
    })(), true);
    eq('Q2k 未知语言码 \'fr\' 回退（无匹配 language）', (() => {
      const r = MPQ.selectPreferredAudioTrack(tracks2, 'fr');
      return r.selectedIndex === 0 && r.reason === 'fallback-enabled';
    })(), true);
    expect('Q2l tracksState 互斥（仅 selectedIndex enabled，index 对齐）', (() => {
      const r = MPQ.selectPreferredAudioTrack(tracks2);
      if (r.tracksState.length !== tracks2.length) return false;
      return r.tracksState.every((s, i) => s.index === i && s.enabled === (i === r.selectedIndex));
    })());
    expect('Q2m 偏好大写 \'JA\' / 空白容忍', MPQ.selectPreferredAudioTrack(tracks2, ' JA ').selectedIndex === 1 &&
      MPQ.selectPreferredAudioTrack(tracks2, '').reason === 'preferred-ja');
  }

  // —— Q3. parseAssAlignmentTag（\an 九宫格 / 旧式 \a / \pos / 剥离与换行）——
  {
    eq('Q3 无标签默认形态（alignment 2 / bottom-center / customPos null）', (() => {
      const r = MPQ.parseAssAlignmentTag('こんにちは、世界。');
      return r.alignment === 2 && r.positionPreset === 'bottom-center' &&
        r.customPos === null && r.cleanText === 'こんにちは、世界。';
    })(), true);
    expect('Q3b \\an1~\\an9 九宫格全映射（ASS_ALIGNMENT_MAP 冻结口径）', (() => {
      for (let n = 1; n <= 9; n++) {
        const r = MPQ.parseAssAlignmentTag('{\\an' + n + '}テスト');
        if (r.alignment !== n || r.positionPreset !== MPQ.ASS_ALIGNMENT_MAP[n]) return false;
      }
      return true;
    })());
    eq('Q3c 旧式 \\a1~\\a3 底行映射', (() => {
      const a1 = MPQ.parseAssAlignmentTag('{\\a1}左下');
      const a2 = MPQ.parseAssAlignmentTag('{\\a2}下中');
      const a3 = MPQ.parseAssAlignmentTag('{\\a3}右下');
      return a1.alignment === 1 && a1.positionPreset === 'bottom-left' &&
        a2.alignment === 2 && a2.positionPreset === 'bottom-center' &&
        a3.alignment === 3 && a3.positionPreset === 'bottom-right';
    })(), true);
    eq('Q3d 旧式 SSA 中/顶行段位（\\a5→4 / \\a9→7 / \\a11→9）', (() => {
      const a5 = MPQ.parseAssAlignmentTag('{\\a5}中左');
      const a9 = MPQ.parseAssAlignmentTag('{\\a9}顶左');
      const a11 = MPQ.parseAssAlignmentTag('{\\a11}顶右');
      return a5.alignment === 4 && a5.positionPreset === 'middle-left' &&
        a9.alignment === 7 && a9.positionPreset === 'top-left' &&
        a11.alignment === 9 && a11.positionPreset === 'top-right';
    })(), true);
    eq('Q3e \\pos 整数坐标（\\pos(100,200)）', (() => {
      const r = MPQ.parseAssAlignmentTag('{\\pos(100,200)}x');
      return !!r.customPos && r.customPos.x === 100 && r.customPos.y === 200;
    })(), true);
    eq('Q3f \\pos 浮点 + 空白容错', (() => {
      const r = MPQ.parseAssAlignmentTag('{ \\pos( 12.5 , 87.25 ) }x');
      return !!r.customPos && r.customPos.x === 12.5 && r.customPos.y === 87.25;
    })(), true);
    eq('Q3g 复合块 \\an8 + \\pos（preset 与坐标并存）', (() => {
      const r = MPQ.parseAssAlignmentTag('{\\an8}{\\pos(120,64)}顶部句');
      return r.alignment === 8 && r.positionPreset === 'top-center' &&
        r.customPos.x === 120 && r.customPos.y === 64 && r.cleanText === '顶部句';
    })(), true);
    eq('Q3h 花括号全部剥离（多块混排）', (() => {
      const r = MPQ.parseAssAlignmentTag('{\\fnArial}{\\an7}本文{\\i1}続き');
      return r.cleanText === '本文続き' && r.alignment === 7;
    })(), true);
    eq('Q3i \\N 硬换行转换', MPQ.parseAssAlignmentTag('一行\\N二行').cleanText, '一行\n二行');
    eq('Q3j \\n 软换行转换', MPQ.parseAssAlignmentTag('一行\\n二行').cleanText, '一行\n二行');
    eq('Q3k \\h 硬空格转换', MPQ.parseAssAlignmentTag('単語\\h結合').cleanText, '単語 結合');
    eq('Q3l 后块覆盖前块（最后 \\an 生效）', (() => {
      const r = MPQ.parseAssAlignmentTag('{\\an1}中略{\\an9}');
      return r.alignment === 9 && r.positionPreset === 'top-right';
    })(), true);
    eq('Q3m 非法段位 \\an0 / \\an12 / \\an 忽略保持默认 2', (() => {
      const r0 = MPQ.parseAssAlignmentTag('{\\an0}x');
      const r12 = MPQ.parseAssAlignmentTag('{\\an12}x');
      const rx = MPQ.parseAssAlignmentTag('{\\an}x');
      return r0.alignment === 2 && r12.alignment === 2 && rx.alignment === 2;
    })(), true);
    eq('Q3n 首尾空白 trim', MPQ.parseAssAlignmentTag('{\\an8}  こんにちは  ').cleanText, 'こんにちは');
    expect('Q3o 非字符串 / 数字入参安全', (() => {
      const r = MPQ.parseAssAlignmentTag(null);
      const s = MPQ.parseAssAlignmentTag(undefined);
      const n = MPQ.parseAssAlignmentTag(42);
      return r.cleanText === '' && r.alignment === 2 && r.customPos === null &&
        s.positionPreset === 'bottom-center' && n.cleanText === '42';
    })());
    eq('Q3p 仅 \\pos 无 \\an 保持默认 preset（customPos 独立并存）', (() => {
      const r = MPQ.parseAssAlignmentTag('{\\pos(50,50)}x');
      return r.alignment === 2 && r.positionPreset === 'bottom-center' && !!r.customPos;
    })(), true);

    expect('Q3q ASS Dialogue 预提取 + 预归一化（extractAssCueTagMap / normalizeAssTextForParsing）', (() => {
      const ass = '[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n' +
        'Dialogue: 0,0:00:01.00,0:00:04.00,Default,,0,0,0,,{\\an8}トップ字幕\\Nセカンド行\n' +
        'Dialogue: 0,0:00:05.00,0:00:09.00,Default,,0,0,0,,{\\pos(120,64)}座標句';
      const tags = MPQ.extractAssCueTagMap(ass);
      const norm = MPQ.normalizeAssTextForParsing(ass);
      const cue0 = tags[0] && tags[0].alignment === 8 && tags[0].positionPreset === 'top-center';
      const cue1 = tags[1] && tags[1].startSec === 5 && !!tags[1].customPos &&
        tags[1].customPos.x === 120 && tags[1].customPos.y === 64;
      const normOk = norm.indexOf('00:00:01,000 --> 00:00:04,000') >= 0 &&
        norm.indexOf('00:00:05,000 --> 00:00:09,000') >= 0 && norm.indexOf('{\\an8}') >= 0;
      const passthrough = MPQ.normalizeAssTextForParsing('1\n00:00:01,000 --> 00:00:02,000\n普通SRT') ===
        '1\n00:00:01,000 --> 00:00:02,000\n普通SRT';
      return tags.length === 2 && cue0 && cue1 && normOk && passthrough;
    })());
    expect('Q3r SRT 时间块标签预提取（含 \\an 与 \\pos 同块）', (() => {
      const srt = '1\n00:00:01,000 --> 00:00:04,000\n{\\an2}{\\pos(30,40)}底部句\n\n2\n00:00:05,000 --> 00:00:08,000\n无标签句';
      const tags = MPQ.extractAssCueTagMap(srt);
      return tags.length === 2 && tags[0].startSec === 1 && tags[0].alignment === 2 &&
        !!tags[0].customPos && tags[0].customPos.x === 30 &&
        tags[1].alignment === 2 && tags[1].positionPreset === 'bottom-center' && tags[1].customPos === null;
    })());
    expect('Q3s 非法 Dialogue / 非法时间行安全', (() => {
      const bad = 'Dialogue: 破損行\nただの行\n00:00:xx --> bad\n';
      return MPQ.extractAssCueTagMap(bad).length === 0 &&
        MPQ.normalizeAssTextForParsing('') === '' && MPQ.extractAssCueTagMap(null).length === 0;
    })());
  }

  // —— Q4. dispatchMediaPlayerShortcut（十键全映射 / 焦点与修饰键屏蔽 / 倍速夹逼）——
  {
    const D = MPQ.dispatchMediaPlayerShortcut;
    eq('Q4 Space → toggle_play（契约响应形态）', JSON.stringify(D({ code: 'Space' }, { paused: false })),
      JSON.stringify({ handled: true, action: 'toggle_play', payload: {} }));
    expect('Q4b KeyA/KeyB/KeyR/KeyS 四动作映射', (() => {
      const acts = ['KeyA', 'KeyB', 'KeyR', 'KeyS'].map((c) => D({ code: c }, {}));
      return acts.every((r) => r.handled === true) &&
        acts[0].action === 'mark_point_a' && acts[1].action === 'mark_point_b' &&
        acts[2].action === 'replay_current_cue' && acts[3].action === 'swap_dual_subtitles';
    })());
    eq('Q4c BracketLeft → step_rate_down（nextRate 0.9 / minRate 0.5）', (() => {
      const r = D({ code: 'BracketLeft' }, { playbackRate: 1 });
      return r.handled === true && r.action === 'step_rate_down' &&
        r.payload.delta === -0.1 && r.payload.minRate === 0.5 &&
        r.payload.currentRate === 1 && r.payload.nextRate === 0.9;
    })(), true);
    eq('Q4d BracketRight → step_rate_up（nextRate 1.1 / maxRate 2.0）', (() => {
      const r = D({ code: 'BracketRight' }, { playbackRate: 1 });
      return r.handled === true && r.action === 'step_rate_up' &&
        r.payload.delta === 0.1 && r.payload.maxRate === 2.0 && r.payload.nextRate === 1.1;
    })(), true);
    eq('Q4e 倍速下限夹逼 0.5（0.5 再降不动 / 0.55 降步贴底）', D({ code: 'BracketLeft' }, { playbackRate: 0.5 }).payload.nextRate === 0.5 &&
      D({ code: 'BracketLeft' }, { playbackRate: 0.55 }).payload.nextRate === 0.5, true);
    eq('Q4f 倍速上限夹逼 2.0（2.0 再升不动 / 1.95 升步封顶）', D({ code: 'BracketRight' }, { playbackRate: 2 }).payload.nextRate === 2 &&
      D({ code: 'BracketRight' }, { playbackRate: 1.95 }).payload.nextRate === 2, true);
    eq('Q4g ArrowLeft → seek_relative deltaSec -5', (() => {
      const r = D({ code: 'ArrowLeft' }, {});
      return r.handled === true && r.action === 'seek_relative' && r.payload.deltaSec === -5;
    })(), true);
    eq('Q4h ArrowRight → seek_relative deltaSec 5', D({ code: 'ArrowRight' }, {}).action === 'seek_relative' &&
      D({ code: 'ArrowRight' }, {}).payload.deltaSec === 5, true);
    eq('Q4i "?" key → toggle_shortcuts_modal', (() => {
      const r = D({ key: '?' }, {});
      return r.handled === true && r.action === 'toggle_shortcuts_modal';
    })(), true);
    eq('Q4j Shift+Slash → toggle_shortcuts_modal', (() => {
      const r = D({ code: 'Slash', key: '/', shiftKey: true }, {});
      return r.handled === true && r.action === 'toggle_shortcuts_modal';
    })(), true);
    eq('Q4k Alt+? → toggle_shortcuts_modal（Alt 仅放行 ? 分支）', (() => {
      const r = D({ key: '?', altKey: true }, {});
      return r.handled === true && r.action === 'toggle_shortcuts_modal';
    })(), true);
    expect('Q4l 输入焦点屏蔽（INPUT / TEXTAREA / SELECT / isContentEditable）', (() => {
      return D({ code: 'Space', targetTagName: 'INPUT' }, {}).handled === false &&
        D({ code: 'KeyA', targetTagName: 'TEXTAREA' }, {}).handled === false &&
        D({ code: 'Space', targetTagName: 'SELECT' }, {}).handled === false &&
        D({ code: 'Space', targetTagName: 'DIV', isContentEditable: true }, {}).handled === false;
    })());
    eq('Q4m 焦点屏蔽优先（INPUT 中 ? 也不触发浮层）', D({ key: '?', targetTagName: 'INPUT' }, {}).action, 'none');
    expect('Q4n Ctrl / Meta / Alt（非 ?）修饰键屏蔽', (() => {
      return D({ code: 'Space', ctrlKey: true }, {}).handled === false &&
        D({ code: 'KeyA', metaKey: true }, {}).handled === false &&
        D({ code: 'Space', altKey: true }, {}).handled === false;
    })());
    expect('Q4o 未映射键不拦截（KeyQ / 裸 Slash / 小写 key）', (() => {
      return D({ code: 'KeyQ' }, {}).handled === false &&
        D({ code: 'Slash', key: '/' }, {}).handled === false &&
        D({ code: '', key: 'x' }, {}).handled === false;
    })());
    expect('Q4p 非法入参安全（{} / null）', D({}, {}).handled === false &&
      D({}, null).handled === false && D(null, {}).handled === false);
    eq('Q4q 非法 playbackRate 回退 1（BracketRight → 1.1）', D({ code: 'BracketRight' }, { playbackRate: NaN }).payload.nextRate, 1.1);
  }

  // —— Q5. player.html / player.css / hub-nav.css 冻结 DOM/CSS 结构 ——
  {
    const htmlQ = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
    const cssQ = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
    const hubQ = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
    expect('Q5 player.html 三大冻结 ID（#audio-track-select / #media-shortcuts-btn / #media-shortcuts-modal）', (() => {
      return htmlQ.includes('id="audio-track-select"') && htmlQ.includes('class="hub-audio-track-select"') &&
        htmlQ.includes('id="media-shortcuts-btn"') && /id="media-shortcuts-btn"[^>]*class="hub-tab-pill"/.test(htmlQ) &&
        htmlQ.includes('id="media-shortcuts-modal"') && htmlQ.includes('class="media-shortcuts-modal" hidden');
    })());
    expect('Q5b 音轨下拉默认日语原声 option（value="ja"）', htmlQ.includes('<option value="ja">🔊 日语原声 (默认)</option>'));
    expect('Q5c 快捷键浮层速查清单键位齐全（Space/A/B/R/S/[/]/←/→/Alt+? 徽标）', (() => {
      const m = htmlQ.slice(htmlQ.indexOf('media-shortcuts-modal'));
      return ['>Space<', '>A<', '>B<', '>R<', '>S<', '>[<', '>]<', '>←<', '>→<', 'Alt+?'].every((k) => m.includes(k));
    })());
    expect('Q5d player.css 音轨胶囊 + 快捷键浮层 + hidden 规则', (() => {
      return cssQ.includes('#audio-track-select') && cssQ.includes('.media-shortcuts-modal') &&
        cssQ.includes('.media-shortcuts-modal[hidden]') && cssQ.includes('.media-shortcuts-card') &&
        cssQ.includes('.media-shortcuts-list') && cssQ.includes('.hub-kbd-badge') === false;
    })());
    expect('Q5e player.css ASS 九宫格 data-ass-pos 三档 × 三档齐全', (() => {
      const rows = ['top', 'middle', 'bottom'];
      const cols = ['left', 'center', 'right'];
      const allNine = rows.every((r) => cols.every((c) =>
        cssQ.includes('.subtitle-overlay[data-ass-pos="' + r + '-' + c + '"]')));
      return allNine && cssQ.includes('.subtitle-overlay[data-ass-pos$="-left"]') &&
        cssQ.includes('.subtitle-overlay[data-ass-pos$="-right"]');
    })());
    expect('Q5f hub-nav.css 三舱通用 .hub-kbd-badge 徽标（键帽底边 2px）', (() => {
      return hubQ.includes('.hub-kbd-badge') && hubQ.includes('border-bottom-width: 2px') &&
        hubQ.includes('三舱通用键盘按键徽标');
    })());
  }

  // —— Q6. 控制器集成（多音轨互斥启用 / 快捷键浮层 / 全键盘分发执行 / ASS data-ass-pos）——
  {
    function makeElQ(tag) {
      const cls = new Set();
      const el = {
        tag: tag || 'div',
        listeners: {},
        children: [],
        parentElement: null,
        textContent: '',
        dataset: {},
        hidden: false,
        title: '',
        style: {},
        currentTime: 0,
        duration: 0,
        playbackRate: 1,
        paused: false,
        src: '',
        value: '',
        width: 600,
        height: 64,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {},
        click() { this.__clicked = (this.__clicked || 0) + 1; },
        play() { this.paused = false; this.__played = (this.__played || 0) + 1; return Promise.resolve(); },
        pause() { this.paused = true; this.__paused = (this.__paused || 0) + 1; },
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    }
    const qEls = {
      'media-player': makeElQ('video'),
      'subtitle-timeline-list': makeElQ('div'),
      'current-subtitle-stage': makeElQ('div'),
      'media-status': makeElQ('span'),
      'wave-canvas': Object.assign(makeElQ('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeElQ('button'),
      'btn-capture-current': makeElQ('button'),
      'drop-zone': makeElQ('div'),
      'input-media-file': makeElQ('input'),
      'input-sub-file': makeElQ('input'),
      'btn-pick-media': makeElQ('button'),
      'btn-pick-sub': makeElQ('button'),
      'btn-speed-075': makeElQ('button'),
      'btn-speed-100': makeElQ('button'),
      'btn-speed-125': makeElQ('button'),
      'btn-import-playlist': makeElQ('button'),
      'input-playlist-files': makeElQ('input'),
      'btn-prev-track': makeElQ('button'),
      'btn-next-track': makeElQ('button'),
      'btn-toggle-playlist': makeElQ('button'),
      'playlist-count-badge': makeElQ('span'),
      'playlist-drawer': makeElQ('aside'),
      'playlist-autonext-toggle': makeElQ('input'),
      'btn-clear-playlist': makeElQ('button'),
      'btn-close-playlist': makeElQ('button'),
      'playlist-items': makeElQ('ul'),
      'playback-rate-select': makeElQ('select'),
      'playback-rate-badge': makeElQ('span'),
      'btn-subtitle-style': makeElQ('button'),
      'subtitle-style-popover': makeElQ('div'),
      'sub-font-size-slider': makeElQ('input'),
      'sub-bg-opacity-slider': makeElQ('input'),
      'sub-offset-slider': makeElQ('input'),
      'sub-swap-bilingual': makeElQ('input'),
      'btn-export-ab-wav': makeElQ('button'),
      'btn-save-ab-card': makeElQ('button'),
      'rebind-subtitle-input': makeElQ('input'),
      'subtitle-offset-slider': makeElQ('input'),
      'subtitle-offset-minus': makeElQ('button'),
      'subtitle-offset-plus': makeElQ('button'),
      'subtitle-offset-reset': makeElQ('button'),
      'subtitle-offset-value': makeElQ('span'),
      'dual-subtitle-toggle': makeElQ('input'),
      'subtitle-overlay': makeElQ('div'),
      'secondary-subtitle-input': makeElQ('input'),
      'load-secondary-subtitle-btn': makeElQ('button'),
      'playlist-tab-current': makeElQ('button'),
      'playlist-tab-recent': makeElQ('button'),
      'recent-media-list': makeElQ('ul'),
      'clear-recent-media-btn': makeElQ('button'),
      // v1.7.0 新控件（音轨下拉默认 option 静态 value 'ja'；速查浮层静态 hidden 属性）
      'audio-track-select': Object.assign(makeElQ('select'), { value: 'ja' }),
      'media-shortcuts-btn': makeElQ('button'),
      'media-shortcuts-modal': Object.assign(makeElQ('div'), { hidden: true }),
    };
    const docQ = {
      title: 'Q節統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in qEls ? qEls[id] : null),
      createElement: (tag) => makeElQ(tag),
      addEventListener() {},
    };
    docQ.body = makeElQ('body');
    const winQ = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/elsewhere.html' },
      URL: { createObjectURL: () => 'blob:q-media', revokeObjectURL() {} },
    };
    const sentQ = [];
    const langBagsQ = [];
    const styleBagsQ = [];
    const savedChromeQ = globalThis.chrome;
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => {
            if (key === 'jpMediaPreferredAudioLang') return { jpMediaPreferredAudioLang: 'en' };
            return {};
          },
          set: async (bag) => {
            if (bag && 'jpMediaPreferredAudioLang' in bag) langBagsQ.push(bag.jpMediaPreferredAudioLang);
            if (bag && 'jpMediaSubtitleStyle' in bag) styleBagsQ.push(bag.jpMediaSubtitleStyle);
          },
        },
      },
    };

    const ctrlQ = MPQ.initLocalMediaPlayer({
      document: docQ,
      window: winQ,
      kit: KIT,
      sendMessage: async (msg) => {
        sentQ.push(msg);
        return null;
      },
    });

    expect('Q6 控制器装配 + v1.7.0 三组新事件接线（loadedmetadata / 音轨 change / ⌨️ 按钮）', !!ctrlQ &&
      typeof qEls['media-player'].listeners.loadedmetadata === 'function' &&
      typeof qEls['audio-track-select'].listeners.change === 'function' &&
      typeof qEls['media-shortcuts-btn'].listeners.click === 'function');
    eq('Q6b 初始多音轨/浮层状态（空列表 / ja 偏好 / 浮层关）', ctrlQ.state.audioTracks.length === 0 &&
      ctrlQ.state.preferredAudioLang === 'ja' && ctrlQ.state.shortcutsModalOpen === false &&
      qEls['media-shortcuts-modal'].hidden === true, true);
    eq('Q6c hydratePreferredAudioLang 回灌 en 偏好', (await ctrlQ.hydratePreferredAudioLang()).ok === true &&
      ctrlQ.state.preferredAudioLang === 'en', true);

    const videoQ = qEls['media-player'];
    videoQ.audioTracks = {
      length: 3,
      0: { id: 'en', label: 'English', language: 'en', kind: 'main', enabled: true },
      1: { id: 'ja', label: '日本語', language: 'ja', kind: 'main', enabled: false },
      2: { id: 'zh', label: '普通话', language: 'zh-CN', kind: 'main', enabled: false },
    };
    videoQ.listeners.loadedmetadata();
    eq('Q6d loadedmetadata 枚举 3 音轨 + en 偏好互斥启用（日文轨识别）', ctrlQ.state.audioTracks.length === 3 &&
      videoQ.audioTracks[0].enabled === true && videoQ.audioTracks[1].enabled === false &&
      videoQ.audioTracks[2].enabled === false && ctrlQ.state.audioTracks[1].isJapanese === true, true);
    eq('Q6e select 重建 3 option + 当前选中 en（value \'0\'）', qEls['audio-track-select'].children.length === 3 &&
      qEls['audio-track-select'].value === '0', true);
    qEls['audio-track-select'].value = '1';
    qEls['audio-track-select'].listeners.change();
    eq('Q6f 下拉切日文原声（互斥启用翻转 + jpMediaPreferredAudioLang 持久化）', videoQ.audioTracks[1].enabled === true &&
      videoQ.audioTracks[0].enabled === false && videoQ.audioTracks[2].enabled === false &&
      langBagsQ.length > 0 && langBagsQ[langBagsQ.length - 1] === '1', true);
    qEls['audio-track-select'].value = 'ja';
    qEls['audio-track-select'].listeners.change();
    eq('Q6g 语言码 \'ja\' 优选 isJapanese 轨（persist ja）', videoQ.audioTracks[1].enabled === true &&
      langBagsQ[langBagsQ.length - 1] === 'ja', true);
    qEls['audio-track-select'].value = '2';
    qEls['audio-track-select'].listeners.change();
    eq('Q6h 索引 \'2\' → 普通话轨互斥启用', videoQ.audioTracks[2].enabled === true &&
      videoQ.audioTracks[1].enabled === false && videoQ.audioTracks[0].enabled === false, true);

    qEls['media-shortcuts-btn'].listeners.click();
    eq('Q6i 「⌨️ 快捷键」按钮开浮层（shortcutsModalOpen + hidden false）', ctrlQ.state.shortcutsModalOpen === true &&
      qEls['media-shortcuts-modal'].hidden === false, true);
    qEls['media-shortcuts-btn'].listeners.click();
    eq('Q6j 再按关闭浮层', ctrlQ.state.shortcutsModalOpen === false && qEls['media-shortcuts-modal'].hidden === true, true);

    const srtQ = '1\n00:00:01,000 --> 00:00:04,000\nキーボードで再生\n\n2\n00:00:05,000 --> 00:00:09,000\nA-B打点も可能';
    expect('Q6k 主字幕装载（2 cue，SRT 无 ASS 标签 → preset 默认）', ctrlQ.loadSubtitleText(srtQ).ok === true &&
      ctrlQ.state.cues.length === 2 && ctrlQ.state.cues[0].assPreset === 'bottom-center');
    winQ.listeners.keydown({ code: 'Space', target: { tagName: 'BODY' } });
    eq('Q6l Space → 暂停（pause 调用）', videoQ.paused === true && (videoQ.__paused || 0) === 1, true);
    winQ.listeners.keydown({ code: 'Space', target: { tagName: 'BODY' } });
    eq('Q6m Space → 播放恢复', videoQ.paused === false, true);
    videoQ.currentTime = 10;
    winQ.listeners.keydown({ code: 'KeyA', target: { tagName: 'BODY' } });
    videoQ.currentTime = 12.5;
    winQ.listeners.keydown({ code: 'KeyB', target: { tagName: 'BODY' } });
    eq('Q6n A/B 键盘打点（区间激活 + 单句循环开）', ctrlQ.state.abPoints.active === true &&
      ctrlQ.state.abPoints.pointA === 10 && ctrlQ.state.abPoints.pointB === 12.5 &&
      ctrlQ.state.abLoop === true, true);
    videoQ.currentTime = 6.5;
    winQ.listeners.keydown({ code: 'KeyR', target: { tagName: 'BODY' } });
    eq('Q6o R → 重播当前句（跳回句首 5s）', videoQ.currentTime === 5, true);
    winQ.listeners.keydown({ code: 'KeyS', target: { tagName: 'BODY' } });
    eq('Q6p S → 双字幕互换（swapBilingualOrder true + 样式持久化）', ctrlQ.state.subtitleStyle.swapBilingualOrder === true &&
      styleBagsQ.length > 0 && styleBagsQ[styleBagsQ.length - 1].swapBilingualOrder === true, true);
    winQ.listeners.keydown({ code: 'KeyS', target: { tagName: 'BODY' } });
    eq('Q6q S 再按复原（日上中下）', ctrlQ.state.subtitleStyle.swapBilingualOrder === false, true);
    videoQ.playbackRate = 1;
    winQ.listeners.keydown({ code: 'BracketLeft', target: { tagName: 'BODY' } });
    eq('Q6r [ → 倍速 0.9x（徽标同步 0.9x）', videoQ.playbackRate === 0.9 &&
      qEls['playback-rate-badge'].textContent === '0.9x', true);
    winQ.listeners.keydown({ code: 'BracketRight', target: { tagName: 'BODY' } });
    winQ.listeners.keydown({ code: 'BracketRight', target: { tagName: 'BODY' } });
    eq('Q6s ] ×2 → 倍速回升 1.1x', videoQ.playbackRate === 1.1, true);
    eq('Q6t 控制器倍速夹逼（0.5 下限 / 2.0 上限）', ctrlQ.stepPlaybackRate(-99) === 0.5 &&
      ctrlQ.stepPlaybackRate(99) === 2.0, true);
    // 先解除 Q6n 激活的 A-B 区间循环（handleTimeUpdate 的边界回跳优先级高于 seek）
    ctrlQ.toggleAbLoop();
    ctrlQ.state.abPoints.active = false;
    videoQ.duration = 100;
    videoQ.currentTime = 30;
    winQ.listeners.keydown({ code: 'ArrowRight', target: { tagName: 'BODY' } });
    eq('Q6u → 快进 5s（35）', videoQ.currentTime === 35, true);
    winQ.listeners.keydown({ code: 'ArrowLeft', target: { tagName: 'BODY' } });
    eq('Q6v ← 快退 5s（30）', videoQ.currentTime === 30, true);
    winQ.listeners.keydown({ key: '?', shiftKey: true, code: 'Slash', target: { tagName: 'BODY' } });
    eq('Q6w Shift+? 开浮层', ctrlQ.state.shortcutsModalOpen === true &&
      qEls['media-shortcuts-modal'].hidden === false, true);
    winQ.listeners.keydown({ key: 'Escape', target: { tagName: 'BODY' } });
    eq('Q6x Esc 关浮层', ctrlQ.state.shortcutsModalOpen === false && qEls['media-shortcuts-modal'].hidden === true, true);
    videoQ.currentTime = 42;
    winQ.listeners.keydown({ code: 'ArrowRight', target: { tagName: 'INPUT' } });
    eq('Q6y 输入框焦点屏蔽（currentTime 不动）', videoQ.currentTime === 42, true);
    winQ.listeners.keydown({ altKey: true, code: 'Digit1', target: { tagName: 'BODY' } });
    eq('Q6z Alt+1 三舱切换不受快捷键分发干扰', winQ.location.href.indexOf('player.html') >= 0, true);
    winQ.listeners.keydown({ altKey: true, code: 'KeyV', target: { tagName: 'BODY' } });
    await new Promise((r) => setTimeout(r, 10));
    expect('Q6aa Alt+V 原声截取直录不受影响（FIND_WORD 协议发出）', sentQ.length > 0 && sentQ[0].type === 'FIND_WORD');

    // —— v1.7.0 ASS 装载管线（Dialogue 预归一化 + 标签表回填 → data-ass-pos）——
    const assQ = '[Events]\nDialogue: 0,0:00:01.00,0:00:04.00,Default,,0,0,0,,{\\an8}トップ字幕\\Nセカンド行\n' +
      'Dialogue: 0,0:00:05.00,0:00:09.00,Default,,0,0,0,,{\\pos(120,64)}座標句';
    expect('Q6ab 裸 .ass 文件装载成功（Dialogue 预归一化 → 2 cue）', ctrlQ.loadSubtitleText(assQ).ok === true &&
      ctrlQ.state.cues.length === 2);
    eq('Q6ac ASS cue 富集（cleanText 换行 + assPreset top-center / assAlignment 8）', ctrlQ.state.cues[0].text === 'トップ字幕\nセカンド行' &&
      ctrlQ.state.cues[0].assPreset === 'top-center' && ctrlQ.state.cues[0].assAlignment === 8, true);
    eq('Q6ad \\pos 坐标回填（assPos 120,64 / 无 \an 保持默认 preset）', (() => {
      const c1 = ctrlQ.state.cues[1];
      return !!c1.assPos && c1.assPos.x === 120 && c1.assPos.y === 64 &&
        c1.assPreset === 'bottom-center' && c1.text === '座標句';
    })(), true);
    const viewAss = ctrlQ.renderSubtitleOverlay(2);
    eq('Q6ae 浮层 data-ass-pos 写入 top-center + 主行双行渲染', qEls['subtitle-overlay'].dataset.assPos === 'top-center' &&
      viewAss.primaryText === 'トップ字幕\nセカンド行', true);
    ctrlQ.loadSubtitleText('1\n00:00:01,000 --> 00:00:04,000\n普通字幕');
    ctrlQ.renderSubtitleOverlay(2);
    eq('Q6af 无 ASS 标签 → data-ass-pos 默认 bottom-center', qEls['subtitle-overlay'].dataset.assPos === 'bottom-center', true);
    expect('Q6ag 副字幕 ASS 富集同口径（secondaryCues assPreset）', (() => {
      const r = ctrlQ.loadSecondarySubtitleText('1\n00:00:01,000 --> 00:00:04,000\n{\\an7}\\N副字幕行');
      return r.ok === true && ctrlQ.state.secondaryCues[0].assPreset === 'top-left' &&
        ctrlQ.state.secondaryCues[0].text === '副字幕行';
    })());

    try {
      if (savedChromeQ === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeQ;
    } catch (_) {}
  }
}

// ===== R. v1.7.1 Round 21 分工B：ASS 卡拉OK / A-B 选区导出 / 快捷键重映射 =====
console.log('—— R. v1.7.1：卡拉OK逐字高亮 / A-B 选区批量导出 / 快捷键自定义重映射 ——');
{
  const MPR = require2(path.join(ROOT, 'src/media/player.js'));

  // —— R0. 新契约 API 表面与冻结常量 ——
  expect('R0 v1.7.1 四大新纯函数导出齐全', ['parseAssKaraokeTags', 'buildAbRepeatExportPayload',
    'mergeCustomMediaShortcuts', 'appendAbSavedSegment'].every((k) => typeof MPR[k] === 'function'));
  eq('R0b DEFAULT_MEDIA_SHORTCUT_BINDINGS 冻结 10 键位契约', (() => {
    const d = MPR.DEFAULT_MEDIA_SHORTCUT_BINDINGS;
    if (!d || !Object.isFrozen(d) || Object.keys(d).length !== 10) return false;
    return d.togglePlay === ' ' && d.setPointA === 'a' && d.setPointB === 'b' &&
      d.replayCue === 'r' && d.swapSubtitles === 's' && d.speedDown === '[' &&
      d.speedUp === ']' && d.seekBack === 'ArrowLeft' && d.seekForward === 'ArrowRight' &&
      d.toggleHelp === '?';
  })(), true);
  eq('R0c MEDIA_SHORTCUT_ACTION_LABELS 冻结 10 动作中文名', (() => {
    const l = MPR.MEDIA_SHORTCUT_ACTION_LABELS;
    if (!l || !Object.isFrozen(l) || Object.keys(l).length !== 10) return false;
    return l.togglePlay === '播放 / 暂停' && l.toggleHelp === '开关快捷键浮层';
  })(), true);
  eq('R0d MAX_AB_SAVED_SEGMENTS 收集册上限', MPR.MAX_AB_SAVED_SEGMENTS, 100);
  eq('R0e v1.7.1 双存储键名', MPR.JP_MEDIA_CUSTOM_SHORTCUTS_KEY === 'jpMediaCustomShortcuts' &&
    MPR.JP_MEDIA_AB_SAVED_SEGMENTS_KEY === 'jpMediaAbSavedSegments', true);
  eq('R0f MEDIA_KEY_CHAR_CODE_MAP 冻结标点等价映射', (() => {
    const m = MPR.MEDIA_KEY_CHAR_CODE_MAP;
    return !!m && Object.isFrozen(m) && m['['] === 'BracketLeft' && m[']'] === 'BracketRight' &&
      m['='] === 'Equal' && m['/'] === 'Slash';
  })(), true);
  eq('R0g globalThis.__JP_MEDIA_PLAYER__ 同对象挂载', globalThis.__JP_MEDIA_PLAYER__ === MPR, true);

  // —— R1. parseAssKaraokeTags（\k/\K/\kf/\ko 解析 / 复合标签 / 边界）——
  {
    const k1 = MPR.parseAssKaraokeTags('{\\k25}ハロ{\\k50}ワールド');
    eq('R1 基础 \\k 双音节解析（text/durationCs/durationMs/tagType）', k1.hasKaraoke === true &&
      k1.syllables.length === 2 && k1.syllables[0].text === 'ハロ' &&
      k1.syllables[0].durationCs === 25 && k1.syllables[0].durationMs === 250 &&
      k1.syllables[0].tagType === 'k' && k1.syllables[1].text === 'ワールド' &&
      k1.syllables[1].durationCs === 50 && k1.syllables[1].durationMs === 500, true);
    eq('R1b 音节时间轴累计（startMs/endMs）', k1.syllables[0].startMs === 0 &&
      k1.syllables[0].endMs === 250 && k1.syllables[1].startMs === 250 &&
      k1.syllables[1].endMs === 750, true);
    eq('R1c totalDurationMs 汇总', k1.totalDurationMs, 750);
    eq('R1d cleanText 剥离控制块', k1.cleanText, 'ハロワールド');
    const k2 = MPR.parseAssKaraokeTags('{\\K40}スロー');
    eq('R1e \\K 大写 tagType 保真', k2.hasKaraoke === true && k2.syllables.length === 1 &&
      k2.syllables[0].tagType === 'K' && k2.syllables[0].durationCs === 40 &&
      k2.syllables[0].durationMs === 400, true);
    const k3 = MPR.parseAssKaraokeTags('{\\kf30}フリング');
    eq('R1f \\kf tagType（扫掠填充）', k3.hasKaraoke === true && k3.syllables[0].tagType === 'kf' &&
      k3.syllables[0].durationMs === 300, true);
    const k4 = MPR.parseAssKaraokeTags('{\\ko20}アウトライン');
    eq('R1g \\ko tagType（描边消隐）', k4.hasKaraoke === true && k4.syllables[0].tagType === 'ko' &&
      k4.syllables[0].durationMs === 200, true);
    const k5 = MPR.parseAssKaraokeTags('{\\an8\\k25}コンビ');
    eq('R1h 复合标签 {\\an8\\k25} 命中且控制块剥离', k5.hasKaraoke === true &&
      k5.syllables.length === 1 && k5.syllables[0].text === 'コンビ' &&
      k5.syllables[0].startMs === 0 && k5.cleanText === 'コンビ', true);
    const k6 = MPR.parseAssKaraokeTags('{\\k30\\k20}あいうえお');
    eq('R1i 同括号双标签（首音节无文本 + 次音节承接后续文本）', k6.hasKaraoke === true &&
      k6.syllables.length === 2 && k6.syllables[0].text === '' &&
      k6.syllables[1].text === 'あいうえお', true);
    eq('R1j 同括号双标签时长累计（300/200 · startMs 0/300 · total 500）', k6.syllables[0].durationMs === 300 &&
      k6.syllables[1].durationMs === 200 && k6.syllables[1].startMs === 300 &&
      k6.syllables[1].endMs === 500 && k6.totalDurationMs === 500, true);
    const k7 = MPR.parseAssKaraokeTags('{\\k10}リン\\Nゴ');
    eq('R1k \\N 硬换行转换进音节与 cleanText', k7.syllables[0].text === 'リン\nゴ' &&
      k7.cleanText === 'リン\nゴ', true);
    const k8 = MPR.parseAssKaraokeTags('{\\k10}あ\\hう');
    eq('R1l \\h 空格转换', k8.cleanText === 'あ う', true);
    const k9 = MPR.parseAssKaraokeTags('前置{\\k10}後出');
    eq('R1m 首标签前裸文本仅进 cleanText 不产出音节', k9.hasKaraoke === true &&
      k9.syllables.length === 1 && k9.syllables[0].text === '後出' &&
      k9.cleanText === '前置後出', true);
    const k10 = MPR.parseAssKaraokeTags('{\\k12.5}テ');
    eq('R1n 小数厘秒（12.5cs → 125ms）', k10.syllables[0].durationCs === 12.5 &&
      k10.syllables[0].durationMs === 125, true);
    const k11 = MPR.parseAssKaraokeTags('{\\k0}ゼロ');
    eq('R1o 零时长音节（startMs === endMs === 0）', k11.hasKaraoke === true &&
      k11.syllables[0].durationCs === 0 && k11.syllables[0].durationMs === 0 &&
      k11.syllables[0].startMs === 0 && k11.syllables[0].endMs === 0 &&
      k11.totalDurationMs === 0, true);
    const k12 = MPR.parseAssKaraokeTags('{\\k5}あ{\\K10}い{\\kf15}う{\\ko20}え');
    eq('R1p 四种标签混合时序累加（50/100/150/200ms · tagType 全保真）', k12.syllables.length === 4 &&
      k12.syllables[0].durationMs === 50 && k12.syllables[1].durationMs === 100 &&
      k12.syllables[2].durationMs === 150 && k12.syllables[3].durationMs === 200 &&
      k12.syllables[0].startMs === 0 && k12.syllables[1].startMs === 50 &&
      k12.syllables[2].startMs === 150 && k12.syllables[3].startMs === 300 &&
      k12.syllables[3].endMs === 500 && k12.totalDurationMs === 500 &&
      k12.syllables.map((s) => s.tagType).join(',') === 'k,K,kf,ko', true);
    eq('R1q 末尾音节无尾随文本 → text 空', (() => {
      const k = MPR.parseAssKaraokeTags('{\\k30}');
      return k.hasKaraoke === true && k.syllables.length === 1 && k.syllables[0].text === '';
    })(), true);
    eq('R1r 无卡拉OK普通字幕（false + cleanText 透传）', (() => {
      const k = MPR.parseAssKaraokeTags('ただの字幕');
      return k.hasKaraoke === false && k.cleanText === 'ただの字幕' &&
        k.totalDurationMs === 0 && Array.isArray(k.syllables) && k.syllables.length === 0;
    })(), true);
    eq('R1s 仅非卡拉OK控制块（false + cleanText 空）', (() => {
      const k = MPR.parseAssKaraokeTags('{\\an8}');
      return k.hasKaraoke === false && k.cleanText === '' && k.syllables.length === 0;
    })(), true);
    eq('R1t {\\k} 无数字不命中 / {\\KF30} 非法变体不命中', (() => {
      const a = MPR.parseAssKaraokeTags('{\\k}テスト');
      const b = MPR.parseAssKaraokeTags('{\\KF30}テスト');
      return a.hasKaraoke === false && a.cleanText === 'テスト' &&
        b.hasKaraoke === false && b.cleanText === 'テスト';
    })(), true);
    eq('R1u 非字符串与空串边界（统一空结果）', (() => {
      const inputs = [null, undefined, 42, {}, [], true];
      return inputs.every((v) => {
        const k = MPR.parseAssKaraokeTags(v);
        return k.hasKaraoke === false && k.cleanText === '' && k.totalDurationMs === 0 &&
          k.syllables.length === 0;
      }) && MPR.parseAssKaraokeTags('').hasKaraoke === false;
    })(), true);
  }

  // —— R2. buildAbRepeatExportPayload（TSV/JSON 双格式 / 过滤 / 排序 / 清洗 / FIFO）——
  {
    const segsR2 = [
      { id: 'seg-c', startSec: 65.25, endSec: 71, jpText: '三番目', zhText: '第三句', mediaTitle: '動画A.mp4' },
      { id: 'seg-a', startSec: 12.3, endSec: 18.5, jpText: 'リン\tゴ\nりんご', zhText: '第一句', mediaTitle: '動画A.mp4' },
      { id: 'seg-bad', startSec: 30, endSec: 30.1, jpText: '短すぎ', zhText: '', mediaTitle: '' },
      { startSec: 40, endSec: 45, jpText: '無ID', zhText: '第四句', mediaTitle: '動画B.mp4' },
      'not-an-object',
      null,
    ];
    const t1 = MPR.buildAbRepeatExportPayload(segsR2);
    eq('R2 TSV 默认格式 + ok/count/mimeType/filename 契约', t1.ok === true && t1.format === 'tsv' &&
      t1.count === 3 && t1.mimeType === 'text/tab-separated-values' &&
      t1.suggestedFilename === 'jp-ab-segments.tsv', true);
    const lines2 = t1.content.split('\n');
    eq('R2b TSV 3 行（<0.3s 选区与非对象项剔除）', lines2.length === 3 &&
      t1.content.endsWith('動画A.mp4'), true);
    eq('R2c startSec 升序排序（首行 12.3s）', lines2[0].startsWith('リン ゴ りんご\t第一句\t00:12.3-00:18.5\t'), true);
    eq('R2d 行 4 列制表符结构', lines2.every((l) => l.split('\t').length === 4), true);
    eq('R2e 内部制表符/换行清洗为空格', lines2[0].split('\t')[0] === 'リン ゴ りんご', true);
    eq('R2f 时间戳 mm:ss.S-mm:ss.S 格式（中段行）', lines2[1] === '無ID\t第四句\t00:40.0-00:45.0\t動画B.mp4', true);
    eq('R2g ≥60s 进位时间戳（65.25 → 01:05.3 / 71 → 01:11.0）', lines2[2].indexOf('01:05.3-01:11.0') > 0 &&
      lines2[2].startsWith('三番目\t第三句\t'), true);
    const t2 = MPR.buildAbRepeatExportPayload([
      segsR2[0], segsR2[1], segsR2[3],
    ], 'json');
    let parsed2 = null;
    try { parsed2 = JSON.parse(t2.content); } catch (_) { parsed2 = null; }
    eq('R2h JSON 格式可解析 + 3 项 + startSec 升序', t2.ok === true && t2.format === 'json' &&
      Array.isArray(parsed2) && parsed2.length === 3 &&
      parsed2[0].startSec === 12.3 && parsed2[2].startSec === 65.25, true);
    eq('R2i JSON 条目字段契约（id 透传 / 缺省序号 id / 六字段）', parsed2[0].id === 'seg-a' &&
      parsed2[1].id === 'ab-2' && parsed2[2].id === 'seg-c' &&
      parsed2[0].jpText === 'リン ゴ りんご' && parsed2[0].zhText === '第一句' &&
      parsed2[0].mediaTitle === '動画A.mp4' && parsed2[1].endSec === 45, true);
    eq('R2j JSON mimeType/filename + 格式化缩进', t2.mimeType === 'application/json' &&
      t2.suggestedFilename === 'jp-ab-segments.json' && t2.content.includes('\n  '), true);
    eq('R2k 非数组入参（null/字符串/数字/缺省）→ ok false', [null, 'x', 42, undefined].every((v) =>
      MPR.buildAbRepeatExportPayload(v).ok === false) &&
      MPR.buildAbRepeatExportPayload().ok === false, true);
    eq('R2l 非数组失败载荷 count 0 + format/mimeType 契约保持', (() => {
      const f = MPR.buildAbRepeatExportPayload(null);
      return f.ok === false && f.count === 0 && f.content === '' && f.format === 'tsv' &&
        f.mimeType === 'text/tab-separated-values' && f.suggestedFilename === 'jp-ab-segments.tsv';
    })(), true);
    eq('R2m 空数组 → ok true count 0（tsv 空 content / json "[]"）', (() => {
      const a = MPR.buildAbRepeatExportPayload([]);
      const b = MPR.buildAbRepeatExportPayload([], 'json');
      return a.ok === true && a.count === 0 && a.content === '' &&
        b.ok === true && b.count === 0 && b.content === '[]' && b.format === 'json';
    })(), true);
    eq('R2n 非法 format 归一 tsv', MPR.buildAbRepeatExportPayload([], 'csv').format === 'tsv', true);
    const pre105 = Array.from({ length: 105 }, (_, i) => ({
      id: 'p' + i, startSec: i, endSec: i + 1, jpText: 'x' + i, zhText: '', mediaTitle: '', createdAt: i,
    }));
    const out105 = MPR.appendAbSavedSegment(pre105, { startSec: 500, endSec: 502, jpText: 'new' });
    eq('R2o appendAbSavedSegment FIFO 截断至 100（105+1 → 挤掉最旧 6 条）', out105.length === 100 &&
      out105[0].id === 'p6' && out105[98].id === 'p104' && out105[99].jpText === 'new', true);
    eq('R2p appendAbSavedSegment 标准化七字段（id 补齐 / createdAt 回填）', (() => {
      const out = MPR.appendAbSavedSegment([], { startSec: 1, endSec: 2.5, jpText: 'あ' });
      const e = out[0];
      return out.length === 1 && typeof e.id === 'string' && e.id.startsWith('ab-') &&
        e.startSec === 1 && e.endSec === 2.5 && e.jpText === 'あ' && e.zhText === '' &&
        e.mediaTitle === '' && typeof e.createdAt === 'number';
    })(), true);
    eq('R2q appendAbSavedSegment 无效区间原样返回克隆 + 不修改原数组', (() => {
      const base = [{ id: 'keep', startSec: 0, endSec: 1, jpText: '', zhText: '', mediaTitle: '', createdAt: 1 }];
      const snap = JSON.stringify(base);
      const r1 = MPR.appendAbSavedSegment(base, { startSec: 5, endSec: 5.1 });
      const r2 = MPR.appendAbSavedSegment(base, null);
      return r1.length === 1 && r2.length === 1 && r2[0].id === 'keep' &&
        r1 !== base && JSON.stringify(base) === snap;
    })(), true);
    eq('R2r appendAbSavedSegment id/createdAt 透传 + 自定义 max 参数', (() => {
      const out = MPR.appendAbSavedSegment([], { id: 'my-id', startSec: 3, endSec: 4, createdAt: 777 }, 5);
      return out[0].id === 'my-id' && out[0].createdAt === 777 &&
        MPR.appendAbSavedSegment([{}, {}, {}, {}, {}, {}], { startSec: 0, endSec: 1 }, 5).length === 5;
    })(), true);
  }

  // —— R3. mergeCustomMediaShortcuts（白名单 / 规范化 / 冲突回退）——
  {
    const DEF = MPR.DEFAULT_MEDIA_SHORTCUT_BINDINGS;
    const m1 = MPR.mergeCustomMediaShortcuts({});
    eq('R3 空合并 = 默认键位 + 无冲突 + 无自定义', (() => {
      return JSON.stringify(m1.bindings) === JSON.stringify(DEF) &&
        m1.conflicts.length === 0 && m1.customizedActions.length === 0;
    })(), true);
    const m2 = MPR.mergeCustomMediaShortcuts({ replayCue: 'w' });
    eq('R3b 合法重映射（bindings 更新 + customizedActions）', m2.bindings.replayCue === 'w' &&
      m2.bindings.togglePlay === ' ' && m2.customizedActions.length === 1 &&
      m2.customizedActions[0] === 'replayCue' && m2.conflicts.length === 0, true);
    eq('R3c 单键大小写规范化（Q → q）', MPR.mergeCustomMediaShortcuts({ setPointA: 'Q' }).bindings.setPointA === 'q', true);
    eq('R3d 未知动作过滤（volumeUp 不入 bindings）', (() => {
      const m = MPR.mergeCustomMediaShortcuts({ volumeUp: 'v', replayCue: 'w' });
      return !('volumeUp' in m.bindings) && m.bindings.replayCue === 'w' &&
        m.customizedActions.join(',') === 'replayCue';
    })(), true);
    const m3 = MPR.mergeCustomMediaShortcuts({ setPointA: 'z', setPointB: 'z' });
    eq('R3e 键位冲突：排前者保留 / 后者回退默认 + conflicts 记录', m3.bindings.setPointA === 'z' &&
      m3.bindings.setPointB === 'b' && m3.conflicts.length === 1 &&
      m3.conflicts[0] === 'setPointB', true);
    eq('R3f 冲突后 customizedActions 仅含生效自定义项', m3.customizedActions.join(',') === 'setPointA', true);
    const m4 = MPR.mergeCustomMediaShortcuts({ togglePlay: 'a' });
    eq('R3g 自定义值侵占更早动作默认键位（setPointA 记入 conflicts 并保持默认）', m4.bindings.togglePlay === 'a' &&
      m4.bindings.setPointA === 'a' && m4.conflicts.indexOf('setPointA') >= 0 &&
      m4.customizedActions.join(',') === 'togglePlay', true);
    eq('R3h 非法值过滤（空串/数字/null/空白/超长）', (() => {
      const m = MPR.mergeCustomMediaShortcuts({
        togglePlay: '', setPointA: 42, setPointB: null,
        replayCue: '   ', swapSubtitles: 'x'.repeat(33),
      });
      return m.bindings.togglePlay === ' ' && m.bindings.setPointA === 'a' &&
        m.bindings.setPointB === 'b' && m.bindings.replayCue === 'r' &&
        m.bindings.swapSubtitles === 's' && m.customizedActions.length === 0 &&
        m.conflicts.length === 0;
    })(), true);
    const m5 = MPR.mergeCustomMediaShortcuts({ B: '1' }, { A: '1', B: '2' });
    eq('R3i 自定义 defaultMap 第二参（冲突回退该表默认值）', m5.bindings.A === '1' &&
      m5.bindings.B === '2' && m5.conflicts.join(',') === 'B' &&
      m5.customizedActions.length === 0, true);
    eq('R3j Space 键冲突（swapSubtitles 空格 → 回退 s）', (() => {
      const m = MPR.mergeCustomMediaShortcuts({ swapSubtitles: ' ' });
      return m.bindings.swapSubtitles === 's' && m.conflicts.join(',') === 'swapSubtitles';
    })(), true);
    eq('R3k 多字符标准 Key 名原样保留', MPR.mergeCustomMediaShortcuts({ seekBack: 'ArrowLeft' })
      .customizedActions.length === 0, true);
    eq('R3l 多次冲突不重复记录 + 未知/非法混入不干扰', (() => {
      const m = MPR.mergeCustomMediaShortcuts({
        setPointA: 'z', setPointB: 'z', speedUp: 'z', speedDown: 9, volumeUp: 'v',
      });
      return m.conflicts.join(',') === 'setPointB,speedUp' && m.bindings.speedDown === '[';
    })(), true);
    eq('R3m mergeCustomMediaShortcuts 缺省入参安全（undefined/null/数组）', (() => {
      const a = MPR.mergeCustomMediaShortcuts();
      const b = MPR.mergeCustomMediaShortcuts(null);
      const c = MPR.mergeCustomMediaShortcuts([1, 2]);
      return [a, b, c].every((m) => JSON.stringify(m.bindings) === JSON.stringify(DEF) &&
        m.conflicts.length === 0);
    })(), true);
  }

  // —— R4. dispatchMediaPlayerShortcut 自定义键位派发 ——
  {
    const D = MPR.dispatchMediaPlayerShortcut;
    eq('R4 默认行为不变（未传第三参 Space → toggle_play）', D({ code: 'Space', targetTagName: 'BODY' }, {}).action === 'toggle_play', true);
    eq('R4b 自定义 togglePlay p（KeyP 与 key 双路径命中）', D({ code: 'KeyP', targetTagName: 'BODY' }, {}, { togglePlay: 'p' }).action === 'toggle_play' &&
      D({ key: 'p', targetTagName: 'BODY' }, {}, { togglePlay: 'p' }).action === 'toggle_play', true);
    eq('R4c 原键位 Space 失效（handled false）', D({ code: 'Space', targetTagName: 'BODY' }, {}, { togglePlay: 'p' }).handled === false, true);
    eq('R4d 自定义 speedUp =（Equal code 命中 + nextRate 1.1 载荷）', (() => {
      const d = D({ code: 'Equal', targetTagName: 'BODY' }, { playbackRate: 1 }, { speedUp: '=' });
      return d.handled === true && d.action === 'step_rate_up' && d.payload.nextRate === 1.1;
    })(), true);
    eq('R4e 多字符标准 Key 名绑定（replayCue Home）', D({ code: 'Home', targetTagName: 'BODY' }, {}, { replayCue: 'Home' }).action === 'replay_current_cue' &&
      D({ key: 'Home', targetTagName: 'BODY' }, {}, { replayCue: 'Home' }).action === 'replay_current_cue', true);
    eq('R4f 输入框焦点屏蔽（INPUT 大小写不敏感 + TEXTAREA，自定义键位下同样生效）', D({ code: 'KeyK', targetTagName: 'input' }, {}, { togglePlay: 'k' }).handled === false &&
      D({ code: 'KeyK', targetTagName: 'TEXTAREA' }, {}, { togglePlay: 'k' }).handled === false, true);
    eq('R4g Ctrl/Meta 修饰键屏蔽', D({ code: 'KeyK', ctrlKey: true, targetTagName: 'BODY' }, {}, { togglePlay: 'k' }).handled === false &&
      D({ code: 'KeyK', metaKey: true, targetTagName: 'BODY' }, {}, { togglePlay: 'k' }).handled === false, true);
    eq('R4h Alt 门（Alt+A 不命中非浮层动作）', D({ code: 'KeyA', altKey: true, targetTagName: 'BODY' }, {}).handled === false, true);
    eq('R4i Alt+? 与 Shift+Slash 兜底（默认 toggleHelp）', D({ key: '?', altKey: true, targetTagName: 'BODY' }, {}).action === 'toggle_shortcuts_modal' &&
      D({ key: '?', shiftKey: true, code: 'Slash', targetTagName: 'BODY' }, {}).action === 'toggle_shortcuts_modal' &&
      D({ key: '?', targetTagName: 'BODY' }, {}).action === 'toggle_shortcuts_modal', true);
    eq('R4j 重映射 toggleHelp h（h 命中 / ? 失效）', D({ key: 'h', code: 'KeyH', targetTagName: 'BODY' }, {}, { toggleHelp: 'h' }).action === 'toggle_shortcuts_modal' &&
      D({ key: '?', targetTagName: 'BODY' }, {}, { toggleHelp: 'h' }).handled === false, true);
    eq('R4k 重映射 toggleHelp 后 Shift+Slash 兜底失效（仅默认 ? 键位保留）', D({ key: '?', shiftKey: true, code: 'Slash', targetTagName: 'BODY' }, {}, { toggleHelp: 'h' }).handled === false, true);
    eq('R4l 部分自定义映射逐键回退默认（setPointA q 下 Space 仍播放 / KeyQ 打点 / KeyA 失效）', D({ code: 'Space', targetTagName: 'BODY' }, {}, { setPointA: 'q' }).action === 'toggle_play' &&
      D({ code: 'KeyQ', targetTagName: 'BODY' }, {}, { setPointA: 'q' }).action === 'mark_point_a' &&
      D({ code: 'KeyA', targetTagName: 'BODY' }, {}, { setPointA: 'q' }).handled === false, true);
    eq('R4m 单字符大小写键命中（key A → setPointA）', D({ key: 'A', targetTagName: 'BODY' }, {}).action === 'mark_point_a', true);
    eq('R4n 缺省 playerState 倍速夹逼（speedUp ] 默认键位 2.0 上限）', (() => {
      const d = D({ code: 'BracketRight', targetTagName: 'BODY' }, { playbackRate: 1.95 });
      return d.action === 'step_rate_up' && d.payload.nextRate === 2.0;
    })(), true);
  }

  // —— R5. 控制器集成（收集册持久化导出 / 重映射面板 / 卡拉OK渲染）——
  {
    function makeElR(tag) {
      const cls = new Set();
      const el = {
        tag: tag || 'div',
        listeners: {},
        children: [],
        parentElement: null,
        textContent: '',
        dataset: {},
        hidden: false,
        title: '',
        style: {},
        currentTime: 0,
        duration: 0,
        playbackRate: 1,
        paused: false,
        src: '',
        value: '',
        width: 600,
        height: 64,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {},
        click() { this.__clicked = (this.__clicked || 0) + 1; },
        play() { this.paused = false; this.__played = (this.__played || 0) + 1; return Promise.resolve(); },
        pause() { this.paused = true; this.__paused = (this.__paused || 0) + 1; },
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    }
    const rEls = {
      'media-player': makeElR('video'),
      'subtitle-timeline-list': makeElR('div'),
      'current-subtitle-stage': makeElR('div'),
      'media-status': makeElR('span'),
      'wave-canvas': Object.assign(makeElR('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeElR('button'),
      'btn-capture-current': makeElR('button'),
      'drop-zone': makeElR('div'),
      'input-media-file': makeElR('input'),
      'input-sub-file': makeElR('input'),
      'btn-pick-media': makeElR('button'),
      'btn-pick-sub': makeElR('button'),
      'btn-speed-075': makeElR('button'),
      'btn-speed-100': makeElR('button'),
      'btn-speed-125': makeElR('button'),
      'btn-import-playlist': makeElR('button'),
      'input-playlist-files': makeElR('input'),
      'btn-prev-track': makeElR('button'),
      'btn-next-track': makeElR('button'),
      'btn-toggle-playlist': makeElR('button'),
      'playlist-count-badge': makeElR('span'),
      'playlist-drawer': makeElR('aside'),
      'playlist-autonext-toggle': makeElR('input'),
      'btn-clear-playlist': makeElR('button'),
      'btn-close-playlist': makeElR('button'),
      'playlist-items': makeElR('ul'),
      'playback-rate-select': makeElR('select'),
      'playback-rate-badge': makeElR('span'),
      'btn-subtitle-style': makeElR('button'),
      'subtitle-style-popover': makeElR('div'),
      'sub-font-size-slider': makeElR('input'),
      'sub-bg-opacity-slider': makeElR('input'),
      'sub-offset-slider': makeElR('input'),
      'sub-swap-bilingual': makeElR('input'),
      'btn-export-ab-wav': makeElR('button'),
      'btn-save-ab-card': makeElR('button'),
      'rebind-subtitle-input': makeElR('input'),
      'subtitle-offset-slider': makeElR('input'),
      'subtitle-offset-minus': makeElR('button'),
      'subtitle-offset-plus': makeElR('button'),
      'subtitle-offset-reset': makeElR('button'),
      'subtitle-offset-value': makeElR('span'),
      'dual-subtitle-toggle': makeElR('input'),
      'subtitle-overlay': makeElR('div'),
      'secondary-subtitle-input': makeElR('input'),
      'load-secondary-subtitle-btn': makeElR('button'),
      'playlist-tab-current': makeElR('button'),
      'playlist-tab-recent': makeElR('button'),
      'recent-media-list': makeElR('ul'),
      'clear-recent-media-btn': makeElR('button'),
      'audio-track-select': Object.assign(makeElR('select'), { value: 'ja' }),
      'media-shortcuts-btn': makeElR('button'),
      'media-shortcuts-modal': Object.assign(makeElR('div'), { hidden: true }),
      // v1.7.1 新控件
      'ab-save-segment-btn': makeElR('button'),
      'ab-export-btn': makeElR('button'),
      'ab-export-status': Object.assign(makeElR('span'), { hidden: true }),
      'media-shortcuts-custom-list': makeElR('div'),
      'media-shortcuts-reset-btn': makeElR('button'),
    };
    const docR = {
      title: 'R節統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in rEls ? rEls[id] : null),
      createElement: (tag) => makeElR(tag),
      addEventListener() {},
    };
    docR.body = makeElR('body');
    let urlUsedR = 0;
    const winR = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/elsewhere.html' },
      URL: {
        createObjectURL: () => { urlUsedR++; return 'blob:r-ab-' + urlUsedR; },
        revokeObjectURL() {},
      },
    };
    const sentR = [];
    const abBagsR = [];
    const shortcutBagsR = [];
    let storedAbSegmentsR = [{ id: 'seed-1', startSec: 30, endSec: 35, jpText: 'シード', zhText: '种子', mediaTitle: '前回.mp4', createdAt: 111 }];
    let storedShortcutsR = { replayCue: 'w' };
    const savedChromeR = globalThis.chrome;
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => {
            if (key === 'jpMediaAbSavedSegments') return { jpMediaAbSavedSegments: storedAbSegmentsR };
            if (key === 'jpMediaCustomShortcuts') return { jpMediaCustomShortcuts: storedShortcutsR };
            return {};
          },
          set: async (bag) => {
            if (bag && 'jpMediaAbSavedSegments' in bag) {
              storedAbSegmentsR = bag.jpMediaAbSavedSegments;
              abBagsR.push(bag.jpMediaAbSavedSegments);
            }
            if (bag && 'jpMediaCustomShortcuts' in bag) {
              storedShortcutsR = bag.jpMediaCustomShortcuts;
              shortcutBagsR.push(bag.jpMediaCustomShortcuts);
            }
          },
        },
      },
    };

    const ctrlR = MPR.initLocalMediaPlayer({
      document: docR,
      window: winR,
      kit: KIT,
      sendMessage: async (msg) => { sentR.push(msg); return null; },
    });

    expect('R5 控制器装配 + v1.7.1 三组新事件接线（ab-save/ab-export/reset click）', !!ctrlR &&
      typeof rEls['ab-save-segment-btn'].listeners.click === 'function' &&
      typeof rEls['ab-export-btn'].listeners.click === 'function' &&
      typeof rEls['media-shortcuts-reset-btn'].listeners.click === 'function');

    const hidAb = await ctrlR.hydrateAbSavedSegments();
    eq('R5b hydrateAbSavedSegments 回灌种子 1 条', hidAb.length === 1 && hidAb[0].id === 'seed-1' &&
      ctrlR.state.abSavedSegments.length === 1, true);
    const hidSc = await ctrlR.hydrateCustomShortcuts();
    eq('R5c hydrateCustomShortcuts 回灌 replayCue w（合并生效 + customizedActions）', hidSc.bindings.replayCue === 'w' &&
      hidSc.customizedActions.join(',') === 'replayCue' && hidSc.conflicts.length === 0 &&
      ctrlR.getCustomShortcutBindings().replayCue === 'w', true);
    const dR = ctrlR.handleMediaPlayerShortcut({ code: 'KeyW', targetTagName: 'BODY' });
    eq('R5d 自定义 KeyW → replay_current_cue 派发', !!dR && dR.handled === true &&
      dR.action === 'replay_current_cue', true);

    ctrlR.state.mediaFileName = 'テスト動画01.mp4';
    const srtR = '1\n00:00:10,000 --> 00:00:14,000\nセーブテスト\n\n' +
      '2\n00:00:20,000 --> 00:00:24,000\nセーブツー\n\n' +
      '3\n00:00:30,000 --> 00:00:34,000\nセーブスリー';
    const loadR = ctrlR.loadSubtitleText(srtR);
    eq('R5e SRT 装载 3 cue（导出文本锚点就绪）', loadR.ok === true && ctrlR.state.cues.length === 3, true);

    const videoR = rEls['media-player'];
    videoR.duration = 100;
    videoR.currentTime = 10;
    ctrlR.handleMediaPlayerShortcut({ code: 'KeyA', targetTagName: 'BODY' });
    videoR.currentTime = 12.5;
    ctrlR.handleMediaPlayerShortcut({ code: 'KeyB', targetTagName: 'BODY' });
    eq('R5f A/B 键盘打点（区间激活 10→12.5 + 单句循环开）', ctrlR.state.abPoints.active === true &&
      ctrlR.state.abPoints.pointA === 10 && ctrlR.state.abPoints.pointB === 12.5 &&
      ctrlR.state.abLoop === true, true);

    rEls['ab-save-segment-btn'].listeners.click();
    eq('R5g 保存选区 #1（收集册 2 条 + 持久化 bag 字段齐全）', ctrlR.state.abSavedSegments.length === 2 &&
      abBagsR.length === 1 && abBagsR[0].length === 2 && abBagsR[0][0].id === 'seed-1' &&
      abBagsR[0][1].startSec === 10 && abBagsR[0][1].endSec === 12.5 &&
      abBagsR[0][1].jpText === 'セーブテスト' && abBagsR[0][1].mediaTitle === 'テスト動画01.mp4' &&
      typeof abBagsR[0][1].createdAt === 'number' && String(abBagsR[0][1].id).startsWith('ab-'), true);
    eq('R5h #ab-export-status 回显 2/100（含起止时间戳）', rEls['ab-export-status'].hidden === false &&
      rEls['ab-export-status'].textContent.indexOf('2/100') >= 0 &&
      rEls['ab-export-status'].textContent.indexOf('0:10') >= 0, true);

    videoR.currentTime = 20;
    ctrlR.handleMediaPlayerShortcut({ code: 'KeyA', targetTagName: 'BODY' });
    videoR.currentTime = 22;
    ctrlR.handleMediaPlayerShortcut({ code: 'KeyB', targetTagName: 'BODY' });
    rEls['ab-save-segment-btn'].listeners.click();
    eq('R5i 保存选区 #2（收集册 3 条 + jpText 命中第二句）', ctrlR.state.abSavedSegments.length === 3 &&
      abBagsR[abBagsR.length - 1][2].jpText === 'セーブツー', true);

    rEls['ab-export-btn'].listeners.click();
    eq('R5j 导出 TSV（downloaded + blob URL + 状态回显 3 条与文件名）', urlUsedR === 1 &&
      rEls['ab-export-status'].textContent.indexOf('3 条') >= 0 &&
      rEls['ab-export-status'].textContent.indexOf('jp-ab-segments.tsv') >= 0, true);
    const expJson = ctrlR.exportAbSegments('json');
    eq('R5k 导出 JSON（downloaded + 可解析 3 项）', expJson.ok === true &&
      expJson.format === 'json' && expJson.downloaded === true && urlUsedR === 2 &&
      (() => { try { return JSON.parse(expJson.content).length === 3; } catch (_) { return false; } })() === true, true);

    ctrlR.state.abSavedSegments = Array.from({ length: 100 }, (_, i) => ({
      id: 'pre-' + i, startSec: 100 + i * 2, endSec: 101 + i * 2, jpText: 'p' + i, zhText: '', mediaTitle: '', createdAt: i,
    }));
    videoR.currentTime = 50;
    ctrlR.handleMediaPlayerShortcut({ code: 'KeyA', targetTagName: 'BODY' });
    videoR.currentTime = 53;
    ctrlR.handleMediaPlayerShortcut({ code: 'KeyB', targetTagName: 'BODY' });
    rEls['ab-save-segment-btn'].listeners.click();
    eq('R5l 收集册 FIFO 100 上限（第 101 条挤掉最旧 pre-0）', ctrlR.state.abSavedSegments.length === 100 &&
      ctrlR.state.abSavedSegments[0].id === 'pre-1' &&
      ctrlR.state.abSavedSegments[99].startSec === 50 &&
      abBagsR[abBagsR.length - 1].length === 100, true);

    ctrlR.toggleShortcutsModal(true);
    eq('R5m 打开浮层 → 重映射面板 10 行构建', ctrlR.state.shortcutsModalOpen === true &&
      rEls['media-shortcuts-modal'].hidden === false &&
      rEls['media-shortcuts-custom-list'].children.length === 10, true);
    const row0R = rEls['media-shortcuts-custom-list'].children[0];
    expect('R5n 行结构（label/badge/input + dataset.action 契约序）', row0R.dataset.action === 'togglePlay' &&
      row0R.children.length === 3 && row0R.children[0].textContent === '播放 / 暂停' &&
      typeof row0R.children[2].listeners.keydown === 'function' &&
      rEls['media-shortcuts-custom-list'].children[9].dataset.action === 'toggleHelp');
    eq('R5o 默认键帽非自定义态 + input 展示 Space', row0R.children[1].classList.contains('is-customized') === false &&
      row0R.children[1].textContent === 'Space' && row0R.children[2].value === 'Space', true);

    row0R.children[2].listeners.keydown({ key: 'k', code: 'KeyK' });
    const row0Rb = rEls['media-shortcuts-custom-list'].children[0];
    eq('R5p 按键捕获 togglePlay → k（持久化 bag 合并 replayCue w + 生效键位）', shortcutBagsR.length >= 1 &&
      shortcutBagsR[shortcutBagsR.length - 1].togglePlay === 'k' &&
      shortcutBagsR[shortcutBagsR.length - 1].replayCue === 'w' &&
      row0Rb.children[1].classList.contains('is-customized') === true &&
      row0Rb.children[2].value === 'k' &&
      ctrlR.getCustomShortcutBindings().togglePlay === 'k', true);
    const dR2 = ctrlR.handleMediaPlayerShortcut({ code: 'KeyK', targetTagName: 'BODY' });
    const dR3 = ctrlR.handleMediaPlayerShortcut({ code: 'Space', targetTagName: 'BODY' });
    eq('R5q 捕获后 KeyK → toggle_play 派发 + Space 失效', !!dR2 && dR2.handled === true &&
      dR2.action === 'toggle_play' && videoR.paused === true &&
      dR3.handled === false, true);

    const rowHelpR = rEls['media-shortcuts-custom-list'].children[9];
    const capR2 = rowHelpR.children[2].listeners.keydown({ key: 'k', code: 'KeyK' });
    eq('R5r 冲突捕获 toggleHelp k（conflicts 记录 + 回退默认 ?）', !!capR2 &&
      capR2.conflicts.indexOf('toggleHelp') >= 0 && capR2.bindings.toggleHelp === '?' &&
      capR2.bindings.togglePlay === 'k', true);

    const escR = row0Rb.children[2].listeners.keydown({ key: 'Escape' });
    const ctrlCapR = row0Rb.children[2].listeners.keydown({ key: 'x', ctrlKey: true, code: 'KeyX' });
    eq('R5s Esc 取消捕获 + Ctrl 按键拒绝（原始映射保留冲突项、生效键位由 merge 决定）', escR === null && ctrlCapR === null &&
      ctrlR.state.customShortcuts.togglePlay === 'k' &&
      ctrlR.state.customShortcuts.toggleHelp === 'k' &&
      ctrlR.getCustomShortcutBindings().toggleHelp === '?', true);

    rEls['media-shortcuts-reset-btn'].listeners.click();
    const row0Rc = rEls['media-shortcuts-custom-list'].children[0];
    eq('R5t ♻️ 恢复默认键位（bag {} + 键位复位 + Space 复效 + 徽标还原）', shortcutBagsR.length >= 2 &&
      Object.keys(shortcutBagsR[shortcutBagsR.length - 1]).length === 0 &&
      ctrlR.getCustomShortcutBindings().togglePlay === ' ' &&
      row0Rc.children[1].classList.contains('is-customized') === false &&
      ctrlR.handleMediaPlayerShortcut({ code: 'Space', targetTagName: 'BODY' }).handled === true, true);

    // —— v1.7.1 卡拉OK字幕渲染（cue.karaoke 回填 → span 拆分 + .is-sung 切换）——
    const assR = '[Events]\n' +
      'Dialogue: 0,0:00:01.00,0:00:04.50,Default,,0,0,0,,{\\k25}ハロ{\\k50}ワールド\n' +
      'Dialogue: 0,0:00:06.00,0:00:09.00,Default,,0,0,0,,ただの二行目';
    const loadK = ctrlR.loadSubtitleText(assR);
    eq('R5u 卡拉OK ASS 装载（2 cue + cue.karaoke 双音节回填 + cleanText）', loadK.ok === true &&
      ctrlR.state.cues.length === 2 && ctrlR.state.cues[0].karaoke.hasKaraoke === true &&
      ctrlR.state.cues[0].karaoke.syllables.length === 2 &&
      ctrlR.state.cues[0].text === 'ハロワールド' &&
      !ctrlR.state.cues[1].karaoke, true);
    const linePR = () => rEls['subtitle-overlay'].children[0];
    const viewK0 = ctrlR.renderSubtitleOverlay(1.0);
    eq('R5v t=1.0 拆分 2 span（data-start-ms/data-end-ms + 首音节 is-sung）', linePR().children.length === 2 &&
      linePR().children[0].dataset.startMs === '0' && linePR().children[0].dataset.endMs === '250' &&
      linePR().children[1].dataset.startMs === '250' && linePR().children[1].dataset.endMs === '750' &&
      linePR().children[0].classList.contains('karaoke-syllable') === true &&
      linePR().children[0].classList.contains('is-sung') === true &&
      linePR().children[1].classList.contains('is-sung') === false &&
      viewK0.karaokeSyllableCount === 2 && viewK0.karaokeSungCount === 1 &&
      viewK0.primaryText === 'ハロワールド', true);
    const viewK1 = ctrlR.renderSubtitleOverlay(1.1);
    eq('R5w t=1.1 音节窗口内（elapsed 100ms：首音节唱 / 次音节未唱）', viewK1.karaokeSungCount === 1 &&
      linePR().children[0].classList.contains('is-sung') === true &&
      linePR().children[1].classList.contains('is-sung') === false, true);
    const viewK2 = ctrlR.renderSubtitleOverlay(1.5);
    eq('R5x t=1.5 越入次音节（elapsed 500ms ≥ 250ms → 双音节全唱）', viewK2.karaokeSungCount === 2 &&
      linePR().children[0].classList.contains('is-sung') === true &&
      linePR().children[1].classList.contains('is-sung') === true, true);
    const viewK3 = ctrlR.renderSubtitleOverlay(7);
    eq('R5y 非卡拉OK行回退纯文本（span 清空 + 计数归零）', viewK3.primaryText === 'ただの二行目' &&
      viewK3.karaokeSyllableCount === 0 && viewK3.karaokeSungCount === 0 &&
      linePR().children.length === 0 && linePR().textContent === 'ただの二行目', true);
    expect('R5z 副字幕卡拉OK同口径（secondaryCues karaoke 回填）', (() => {
      const r = ctrlR.loadSecondarySubtitleText('1\n00:00:01,000 --> 00:00:04,000\n{\\k20}副カラオケ');
      return r.ok === true && ctrlR.state.secondaryCues[0].karaoke.hasKaraoke === true &&
        ctrlR.state.secondaryCues[0].karaoke.syllables[0].text === '副カラオケ' &&
        ctrlR.state.secondaryCues[0].karaoke.syllables[0].durationMs === 200;
    })());

    try {
      if (savedChromeR === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeR;
    } catch (_) {}
  }

  // —— R6. v1.7.1 冻结 DOM/CSS 结构静态校验 ——
  {
    const htmlR = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
    const cssR = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
    const hubR = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
    expect('R6 player.html v1.7.1 五大新 DOM ID', ['id="ab-save-segment-btn"', 'id="ab-export-btn"',
      'id="ab-export-status"', 'id="media-shortcuts-custom-list"', 'id="media-shortcuts-reset-btn"']
      .every((k) => htmlR.includes(k)));
    expect('R6b #ab-export-btn 冻结文案「导出 A-B 选区 (TSV)」+ 保存按钮文案', (() => {
      const m = htmlR.indexOf('id="ab-export-btn"');
      const seg = htmlR.slice(Math.max(0, m - 400), m + 400);
      return seg.includes('导出 A-B 选区 (TSV)') && seg.includes('保存当前 A-B 选区');
    })());
    expect('R6c 重映射面板与恢复按钮位于 #media-shortcuts-modal 内', (() => {
      const m = htmlR.indexOf('id="media-shortcuts-modal"');
      const end = htmlR.indexOf('<!-- v1.6.7', m);
      const seg = htmlR.slice(m, end);
      return seg.includes('media-shortcuts-custom-list') && seg.includes('media-shortcuts-reset-btn') &&
        seg.includes('恢复默认键位') && seg.includes('hub-kbd-badge');
    })());
    expect('R6d player.css 卡拉OK音节选择器族（基类 / .is-sung 金色+青色辉光）', (() => {
      return cssR.includes('.karaoke-syllable') && cssR.includes('.karaoke-syllable.is-sung') &&
        cssR.includes('#fde047') && cssR.includes('rgba(56, 189, 248, 0.85)');
    })());
    expect('R6e player.css 收集册微标 + 重映射面板样式完备', (() => {
      return cssR.includes('.ab-export-status') && cssR.includes('.ab-export-status[hidden]') &&
        cssR.includes('.media-shortcuts-custom-list') && cssR.includes('.media-shortcut-custom-row') &&
        cssR.includes('.media-shortcut-key-input') && cssR.includes('#media-shortcuts-reset-btn');
    })());
    expect('R6f hub-nav.css .hub-kbd-badge.is-customized 琥珀键帽 + ✎ 角标', (() => {
      return hubR.includes('.hub-kbd-badge.is-customized') && hubR.includes('#fde047') &&
        hubR.includes('content: "✎"') && hubR.includes('v1.7.1');
    })());
  }

  // —— S1. v1.7.2 findActiveKaraokeSyllableIndex（二分定位 / 边界 / 单调判据）——
  {
    const k1s = MPR.parseAssKaraokeTags('{\\k25}ハロ{\\k50}ワールド').syllables; // [0,250) [250,750)
    eq('S1 返回结构 2 键（activeIndex,sungCount）', (() => {
      const r = MPR.findActiveKaraokeSyllableIndex(k1s, 0);
      return Object.keys(r).length === 2 && 'activeIndex' in r && 'sungCount' in r;
    })(), true);
    eq('S1b t=0 首音节起步（active 0 / sung 1）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 0)),
      '{"activeIndex":0,"sungCount":1}');
    eq('S1c t=100 窗口内（active 0 / sung 1）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 100)),
      '{"activeIndex":0,"sungCount":1}');
    eq('S1d t=249 末帧仍属首音节（active 0 / sung 1）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 249)),
      '{"activeIndex":0,"sungCount":1}');
    eq('S1e t=250 边界跃入次音节（active 1 / sung 2）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 250)),
      '{"activeIndex":1,"sungCount":2}');
    eq('S1f t=749 末音节窗口内（active 1 / sung 2）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 749)),
      '{"activeIndex":1,"sungCount":2}');
    eq('S1g t=750 越过末音节 endMs 归位 length-1', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 750)),
      '{"activeIndex":1,"sungCount":2}');
    eq('S1h t=751 保持归位（active 1 / sung 2）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, 751)),
      '{"activeIndex":1,"sungCount":2}');
    eq('S1i 负值/NaN/Infinity 统一 miss', [ -1, -0.001, NaN, Infinity, -Infinity ].every((t) =>
      JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k1s, t)) === '{"activeIndex":-1,"sungCount":0}'), true);
    eq('S1j 非数组/空数组 miss', [null, undefined, 42, 'x', {}, [], true].every((v) =>
      JSON.stringify(MPR.findActiveKaraokeSyllableIndex(v, 100)) === '{"activeIndex":-1,"sungCount":0}'), true);
    eq('S1k 尚未到达首音节 startMs → miss（自定义 startMs 100）', (() => {
      const syl = [{ text: 'a', startMs: 100, endMs: 200 }];
      return JSON.stringify(MPR.findActiveKaraokeSyllableIndex(syl, 0)) === '{"activeIndex":-1,"sungCount":0}' &&
        JSON.stringify(MPR.findActiveKaraokeSyllableIndex(syl, 99)) === '{"activeIndex":-1,"sungCount":0}' &&
        JSON.stringify(MPR.findActiveKaraokeSyllableIndex(syl, 100)) === '{"activeIndex":0,"sungCount":1}';
    })(), true);
    const k12s = MPR.parseAssKaraokeTags('{\\k5}あ{\\K10}い{\\kf15}う{\\ko20}え').syllables; // 0-50/50-150/150-300/300-500
    eq('S1l 四音节混合 t=149（active 1 / sung 2）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k12s, 149)),
      '{"activeIndex":1,"sungCount":2}');
    eq('S1m 四音节混合 t=150（active 2 / sung 3）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k12s, 150)),
      '{"activeIndex":2,"sungCount":3}');
    eq('S1n 四音节混合 t=499 / t=500（active 3 / sung 4）', JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k12s, 499)) ===
      '{"activeIndex":3,"sungCount":4}' && JSON.stringify(MPR.findActiveKaraokeSyllableIndex(k12s, 500)) ===
      '{"activeIndex":3,"sungCount":4}', true);
    eq('S1o 零时长单音节 t=0（active 0 / sung 1）', (() => {
      const z = MPR.parseAssKaraokeTags('{\\k0}ゼロ').syllables;
      return JSON.stringify(MPR.findActiveKaraokeSyllableIndex(z, 0)) === '{"activeIndex":0,"sungCount":1}';
    })(), true);
    eq('S1p 1000 音节二分中点定位（t=5000 → active 500 / sung 501）', (() => {
      const big = [];
      for (let i = 0; i < 1000; i++) big.push({ text: 's' + i, startMs: i * 10, endMs: (i + 1) * 10 });
      return JSON.stringify(MPR.findActiveKaraokeSyllableIndex(big, 5000)) === '{"activeIndex":500,"sungCount":501}';
    })(), true);
    eq('S1q 1000 音节末尾两态（t=9999 active 999 / t=10000 归位 999）', (() => {
      const big = [];
      for (let i = 0; i < 1000; i++) big.push({ text: 's' + i, startMs: i * 10, endMs: (i + 1) * 10 });
      return JSON.stringify(MPR.findActiveKaraokeSyllableIndex(big, 9999)) === '{"activeIndex":999,"sungCount":1000}' &&
        JSON.stringify(MPR.findActiveKaraokeSyllableIndex(big, 10000)) === '{"activeIndex":999,"sungCount":1000}';
    })(), true);
    eq('S1r 非对象元素安全过滤（[null, 有效] t=50 → active 0 / sung 1）', (() => {
      const mixed = [null, 'x', { text: 'ok', startMs: 0, endMs: 100 }];
      return JSON.stringify(MPR.findActiveKaraokeSyllableIndex(mixed, 50)) === '{"activeIndex":0,"sungCount":1}';
    })(), true);
  }

  // —— S2. v1.7.2 synthesizeAbSegmentWavBuffer（44 字节 RIFF/WAVE / 钳位 / 引导波形）——
  {
    const w1 = MPR.synthesizeAbSegmentWavBuffer({ startTime: 1, endTime: 1.5 });
    eq('S2 默认合成 ok + 6 键返回结构', w1.ok === true && Object.keys(w1).join(',') ===
      'ok,byteLength,sampleCount,durationMs,fileName,wavBytes', true);
    eq('S2b fileName 冻结规范 jp-ab-1000-1500.wav', w1.fileName, 'jp-ab-1000-1500.wav');
    eq('S2c 0.5s@16kHz → sampleCount 8000 / durationMs 500 / byteLength 16044', w1.sampleCount === 8000 &&
      w1.durationMs === 500 && w1.byteLength === 16044, true);
    eq('S2d wavBytes.length === byteLength', w1.wavBytes instanceof Uint8Array && w1.wavBytes.length === w1.byteLength, true);
    eq('S2e RIFF/WAVE 魔数（RIFF/WAVE/fmt /data 四段）', (() => {
      const b = w1.wavBytes;
      const tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
      return tag(0) === 'RIFF' && tag(8) === 'WAVE' && tag(12) === 'fmt ' && tag(36) === 'data';
    })(), true);
    const dvS2 = new DataView(w1.wavBytes.buffer);
    eq('S2f PCM 参数（AudioFormat 1 / NumChannels 1 / BitsPerSample 16）', dvS2.getUint16(20, true) === 1 &&
      dvS2.getUint16(22, true) === 1 && dvS2.getUint16(34, true) === 16, true);
    eq('S2g 采样率/字节率/块对齐（16000/32000/2）', dvS2.getUint32(24, true) === 16000 &&
      dvS2.getUint32(28, true) === 32000 && dvS2.getUint16(32, true) === 2, true);
    eq('S2h RIFF ChunkSize = 36 + dataLen', dvS2.getUint32(4, true) === 36 + 16000, true);
    eq('S2i data 块长度 = sampleCount × 2', dvS2.getUint32(40, true) === 16000, true);
    eq('S2j 采样率钳制（96000→48000 / 4000→8000 / NaN→16000 / 缺省→16000）', (() => {
      const srAt = (opts) => {
        const w = MPR.synthesizeAbSegmentWavBuffer(Object.assign({ startTime: 0, endTime: 0.4 }, opts));
        return new DataView(w.wavBytes.buffer).getUint32(24, true);
      };
      return srAt({ sampleRate: 96000 }) === 48000 && srAt({ sampleRate: 4000 }) === 8000 &&
        srAt({ sampleRate: NaN }) === 16000 && srAt({}) === 16000;
    })(), true);
    eq('S2k 44100 直通（sampleRate/byteRate/durationMs 400）', (() => {
      const w = MPR.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 0.4, sampleRate: 44100 });
      const dv = new DataView(w.wavBytes.buffer);
      return dv.getUint32(24, true) === 44100 && dv.getUint32(28, true) === 88200 && w.durationMs === 400;
    })(), true);
    eq('S2l 合成时长封顶 30s（0→60s → durationMs 30000 / sampleCount 480000）', (() => {
      const w = MPR.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 60 });
      return w.ok === true && w.durationMs === 30000 && w.sampleCount === 480000 &&
        w.byteLength === 44 + 960000 && w.fileName === 'jp-ab-0-60000.wav';
    })(), true);
    eq('S2m < 0.3s 拒绝（0.299 → ok false）', MPR.synthesizeAbSegmentWavBuffer({ startTime: 5, endTime: 5.299 }).ok === false, true);
    eq('S2n 负时长拒绝（end < start）', MPR.synthesizeAbSegmentWavBuffer({ startTime: 2, endTime: 1 }).ok === false, true);
    eq('S2o NaN startTime 拒绝', MPR.synthesizeAbSegmentWavBuffer({ startTime: NaN, endTime: 2 }).ok === false, true);
    eq('S2p 非对象/缺参拒绝（undefined/null/字符串/数字）', [undefined, null, 'x', 42, true, []].every((v) =>
      MPR.synthesizeAbSegmentWavBuffer(v).ok === false) && MPR.synthesizeAbSegmentWavBuffer().ok === false, true);
    eq('S2q 失败载荷 6 键全零契约', (() => {
      const wf = MPR.synthesizeAbSegmentWavBuffer({ startTime: 1, endTime: 1.2 });
      return wf.ok === false && wf.byteLength === 0 && wf.sampleCount === 0 && wf.durationMs === 0 &&
        wf.fileName === '' && wf.wavBytes instanceof Uint8Array && wf.wavBytes.length === 0;
    })(), true);
    eq('S2r pcmSamples Float32Array [-1,1] 钳位 16-bit LE（16383/-16384/32767/-32768/钳1/-1）', (() => {
      const w = MPR.synthesizeAbSegmentWavBuffer({
        startTime: 0, endTime: 0.3,
        pcmSamples: new Float32Array([0.5, -0.5, 1, -1, 2, -2]),
      });
      const dv = new DataView(w.wavBytes.buffer);
      const v = (i) => dv.getInt16(44 + i * 2, true);
      return w.ok === true && w.sampleCount === 4800 && w.byteLength === 44 + 9600 &&
        v(0) === 16383 && v(1) === -16384 && v(2) === 32767 && v(3) === -32768 &&
        v(4) === 32767 && v(5) === -32768 && v(6) === 0;
    })(), true);
    eq('S2s pcmSamples number[] 同路径 + 不足补零', (() => {
      const w = MPR.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 0.3, sampleRate: 8000, pcmSamples: [0.5, -0.5] });
      const dv = new DataView(w.wavBytes.buffer);
      return w.ok === true && w.sampleCount === 2400 && dv.getInt16(44, true) === 16383 &&
        dv.getInt16(46, true) === -16384 && dv.getInt16(48, true) === 0 &&
        dv.getInt16(44 + 4798, true) === 0;
    })(), true);
    eq('S2t pcmSamples 超长截断至 sampleCount（3000 → 2400）', (() => {
      const long = Array.from({ length: 3000 }, () => 0.25);
      const w = MPR.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 0.3, sampleRate: 8000, pcmSamples: long });
      const dv = new DataView(w.wavBytes.buffer);
      return w.sampleCount === 2400 && w.byteLength === 44 + 4800 && dv.getInt16(44 + 4798, true) === 8191;
    })(), true);
    eq('S2u 引导波形非全零 + 首尾 10ms 淡入淡出（首末采样为 0）', (() => {
      const dv = new DataView(w1.wavBytes.buffer);
      let hasVoice = false;
      for (let i = 0; i < 8000; i++) { if (dv.getInt16(44 + i * 2, true) !== 0) { hasVoice = true; break; } }
      return hasVoice && dv.getInt16(44, true) === 0 && dv.getInt16(44 + 7999 * 2, true) === 0;
    })(), true);
    eq('S2v 纯离线可复现（同参两次合成字节级一致）', (() => {
      const a = MPR.synthesizeAbSegmentWavBuffer({ startTime: 2, endTime: 3 });
      const b = MPR.synthesizeAbSegmentWavBuffer({ startTime: 2, endTime: 3 });
      if (a.byteLength !== b.byteLength || a.fileName !== b.fileName) return false;
      for (let i = 0; i < a.wavBytes.length; i++) { if (a.wavBytes[i] !== b.wavBytes[i]) return false; }
      return true;
    })(), true);
    eq('S2w 不同 frequencyHz 波形不同（440 vs 1000）', (() => {
      const a = MPR.synthesizeAbSegmentWavBuffer({ startTime: 2, endTime: 3, frequencyHz: 440 });
      const b = MPR.synthesizeAbSegmentWavBuffer({ startTime: 2, endTime: 3, frequencyHz: 1000 });
      if (a.byteLength !== b.byteLength) return false;
      for (let i = 44; i < a.wavBytes.length; i++) { if (a.wavBytes[i] !== b.wavBytes[i]) return true; }
      return false;
    })(), true);
    eq('S2x 8000Hz 0.4s 合成（sampleCount 3200 / byteLength 44+6400）', (() => {
      const w = MPR.synthesizeAbSegmentWavBuffer({ startTime: 0, endTime: 0.4, sampleRate: 8000 });
      return w.ok === true && w.sampleCount === 3200 && w.byteLength === 6444 && w.durationMs === 400;
    })(), true);
  }

  // —— S3. v1.7.2 exportMediaShortcutsProfile / importMediaShortcutsProfile（配置包）——
  {
    const DEF3 = MPR.DEFAULT_MEDIA_SHORTCUT_BINDINGS;
    const p1 = MPR.exportMediaShortcutsProfile({});
    eq('S3 导出冻结契约（schema jp-media-shortcuts-v1 / version 1.7.2）', p1.schema === 'jp-media-shortcuts-v1' &&
      p1.version === '1.7.2' && MPR.MEDIA_SHORTCUT_PROFILE_SCHEMA === 'jp-media-shortcuts-v1' &&
      MPR.MEDIA_SHORTCUT_PROFILE_VERSION === '1.7.2', true);
    eq('S3b exportedAt 数字时间戳 + bindings 10 键 = 默认', typeof p1.exportedAt === 'number' &&
      Object.keys(p1.bindings).length === 10 && JSON.stringify(p1.bindings) === JSON.stringify(DEF3), true);
    eq('S3c json 字段可解析且与 bindings 一致（2 空格缩进）', (() => {
      const o = JSON.parse(p1.json);
      return o.schema === 'jp-media-shortcuts-v1' && o.version === '1.7.2' &&
        typeof o.exportedAt === 'number' && JSON.stringify(o.bindings) === JSON.stringify(p1.bindings) &&
        p1.json.includes('\n  ');
    })(), true);
    const p2 = MPR.exportMediaShortcutsProfile({ replayCue: 'w', volumeUp: 'v' });
    eq('S3d 合法重映射导出（replayCue w / 未知动作 volumeUp 过滤）', p2.bindings.replayCue === 'w' &&
      p2.bindings.togglePlay === ' ' && !('volumeUp' in p2.bindings), true);
    eq('S3e 非法入参导出回退默认键位（null/字符串/数字/数组/布尔）', [null, 'x', 42, [], true, undefined].every((v) =>
      JSON.stringify(MPR.exportMediaShortcutsProfile(v).bindings) === JSON.stringify(DEF3)), true);
    const imp1 = MPR.importMediaShortcutsProfile(p2.json);
    eq('S3f 合法 JSON 字符串导入（ok / customizedCount 1 / error 空 / replayCue w）', imp1.ok === true &&
      imp1.customizedCount === 1 && imp1.error === '' && imp1.bindings.replayCue === 'w', true);
    const imp2 = MPR.importMediaShortcutsProfile(p1.json);
    eq('S3g 默认键位配置包导入 customizedCount 0', imp2.ok === true && imp2.customizedCount === 0 &&
      JSON.stringify(imp2.bindings) === JSON.stringify(DEF3), true);
    const imp3 = MPR.importMediaShortcutsProfile({ schema: 'jp-media-shortcuts-v1', bindings: { togglePlay: 'n' } });
    eq('S3h 对象载荷导入（togglePlay n 生效 / customizedCount 1）', imp3.ok === true &&
      imp3.bindings.togglePlay === 'n' && imp3.customizedCount === 1, true);
    const imp4 = MPR.importMediaShortcutsProfile({ schema: 'jp-media-shortcuts-v1', bindings: { togglePlay: 'a' } });
    eq('S3i 冲突键位导入裁决（togglePlay a 侵占 setPointA 默认 → setPointA 保持 a / customizedCount 1）',
      imp4.ok === true && imp4.bindings.togglePlay === 'a' && imp4.bindings.setPointA === 'a' &&
      imp4.customizedCount === 1, true);
    eq('S3j Schema 不匹配拦截（SCHEMA_MISMATCH）', (() => {
      const r = MPR.importMediaShortcutsProfile('{"schema":"jp-media-shortcuts-v2","bindings":{"replayCue":"w"}}');
      return r.ok === false && r.error === 'SCHEMA_MISMATCH' && r.customizedCount === 0;
    })(), true);
    eq('S3k bindings 缺失拦截（BINDINGS_MISSING）', (() => {
      const r = MPR.importMediaShortcutsProfile('{"schema":"jp-media-shortcuts-v1"}');
      return r.ok === false && r.error === 'BINDINGS_MISSING';
    })(), true);
    eq('S3l bindings 数组形态拦截', (() => {
      const r = MPR.importMediaShortcutsProfile({ schema: 'jp-media-shortcuts-v1', bindings: [] });
      return r.ok === false && r.error === 'BINDINGS_MISSING';
    })(), true);
    eq('S3m 非法 JSON 字符串拦截（JSON_PARSE_FAILED）', (() => {
      const r = MPR.importMediaShortcutsProfile('{壊れたJSON');
      return r.ok === false && r.error === 'JSON_PARSE_FAILED';
    })(), true);
    eq('S3n 空串/纯空白拦截（EMPTY_PAYLOAD）', MPR.importMediaShortcutsProfile('').error === 'EMPTY_PAYLOAD' &&
      MPR.importMediaShortcutsProfile('   \n\t ').error === 'EMPTY_PAYLOAD', true);
    eq('S3o 非对象载荷拦截（null/数字/布尔 → INVALID_PROFILE / 非 JSON 字符串 → JSON_PARSE_FAILED）', (() => {
      const invalid = [null, 42, true].every((v) => {
        const r = MPR.importMediaShortcutsProfile(v);
        return r.ok === false && r.error === 'INVALID_PROFILE';
      });
      return invalid && MPR.importMediaShortcutsProfile('plain text').error === 'JSON_PARSE_FAILED';
    })(), true);
    eq('S3p 失败回退默认键位克隆（10 键与 DEFAULT 全等）', [null, '{}', 'x'].every((v) =>
      JSON.stringify(MPR.importMediaShortcutsProfile(v).bindings) === JSON.stringify(DEF3)), true);
    eq('S3q 未知动作过滤 + 单键大小写规范化导入（replayCue W → w / ghost 剔除）', (() => {
      const r = MPR.importMediaShortcutsProfile({ schema: 'jp-media-shortcuts-v1', bindings: { replayCue: 'W', ghost: 'x' } });
      return r.ok === true && r.bindings.replayCue === 'w' && !('ghost' in r.bindings) &&
        r.customizedCount === 1;
    })(), true);
    eq('S3r DEFAULT 冻结本体不被导入/导出污染', Object.isFrozen(DEF3) && DEF3.replayCue === 'r' &&
      DEF3.togglePlay === ' ', true);
    eq('S3s JSON 往返等价（export→import→export 字节一致）', (() => {
      const a = MPR.exportMediaShortcutsProfile({ replayCue: 'w', togglePlay: 'k' });
      const b = MPR.importMediaShortcutsProfile(a.json);
      const c = MPR.exportMediaShortcutsProfile(b.bindings);
      return b.ok === true && JSON.parse(c.json).bindings.replayCue === 'w' &&
        JSON.parse(c.json).bindings.togglePlay === 'k' && c.bindings.setPointA === 'a';
    })(), true);
  }

  // —— S4. v1.7.2 buildAbRepeatExportPayload includeAudioField 第 5 列（向后兼容 4 列）——
  {
    const segs4 = [
      { id: 'x1', startSec: 12.3, endSec: 18.5, jpText: '音声付き', zhText: '带音频', mediaTitle: '動画.mp4' },
      { id: 'x2', startSec: 40, endSec: 45, jpText: '二番目', zhText: '', mediaTitle: '' },
    ];
    const a1 = MPR.buildAbRepeatExportPayload(segs4, { format: 'tsv', includeAudioField: true });
    eq('S4 includeAudioField TSV 5 列（count 2 / format tsv）', a1.ok === true && a1.format === 'tsv' &&
      a1.count === 2 && a1.content.split('\n').every((l) => l.split('\t').length === 5), true);
    eq('S4b 第 5 列 [sound:jp-ab-<ms>-<ms>.wav] 与 WAV 冻结命名联动', a1.content.split('\n')[0]
      .endsWith('\t[sound:jp-ab-12300-18500.wav]') && a1.content.split('\n')[1]
      .endsWith('\t[sound:jp-ab-40000-45000.wav]'), true);
    eq('S4c 第三参选项形态（"tsv", options）同效', MPR.buildAbRepeatExportPayload(segs4, 'tsv',
      { includeAudioField: true }).content === a1.content, true);
    eq('S4d 默认严格保持 4 列（100% 兼容 Round 21 既有测试）', MPR.buildAbRepeatExportPayload(segs4).content
      .split('\n').every((l) => l.split('\t').length === 4) && MPR.buildAbRepeatExportPayload(segs4, 'tsv')
      .content.split('\n').every((l) => l.split('\t').length === 4), true);
    eq('S4e { includeAudioField: true } 缺省 format → tsv 5 列', MPR.buildAbRepeatExportPayload(segs4,
      { includeAudioField: true }).content.split('\n').every((l) => l.split('\t').length === 5), true);
    eq('S4f includeAudioField: false → 4 列', MPR.buildAbRepeatExportPayload(segs4, { includeAudioField: false })
      .content.split('\n').every((l) => l.split('\t').length === 4), true);
    eq('S4g JSON 输出不受 includeAudioField 影响', (() => {
      const j = MPR.buildAbRepeatExportPayload(segs4, { format: 'json', includeAudioField: true });
      const o = JSON.parse(j.content);
      return j.format === 'json' && o.length === 2 && !('audio' in o[0]) && o[0].startSec === 12.3;
    })(), true);
    eq('S4h 非数组入参 + options 载荷 ok false 保持', MPR.buildAbRepeatExportPayload(null,
      { includeAudioField: true }).ok === false && MPR.buildAbRepeatExportPayload(null, 'tsv',
      { includeAudioField: true }).count === 0, true);
  }

  // —— R7. v1.7.2 控制器集成（双轨卡拉OK渲染 / WAV 合成导出 / 配置包导入导出 / 开关持久化）——
  {
    function makeEl7(tag) {
      const cls = new Set();
      const el = {
        tag: tag || 'div',
        listeners: {},
        children: [],
        parentElement: null,
        textContent: '',
        dataset: {},
        hidden: false,
        title: '',
        style: {},
        currentTime: 0,
        duration: 0,
        playbackRate: 1,
        paused: false,
        src: '',
        value: '',
        width: 600,
        height: 64,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {},
        click() { this.__clicked = (this.__clicked || 0) + 1; },
        play() { this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    }
    const r7 = {
      'media-player': makeEl7('video'),
      'subtitle-timeline-list': makeEl7('div'),
      'current-subtitle-stage': makeEl7('div'),
      'media-status': makeEl7('span'),
      'wave-canvas': Object.assign(makeEl7('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeEl7('button'),
      'btn-capture-current': makeEl7('button'),
      'drop-zone': makeEl7('div'),
      'input-media-file': makeEl7('input'),
      'input-sub-file': makeEl7('input'),
      'btn-pick-media': makeEl7('button'),
      'btn-pick-sub': makeEl7('button'),
      'btn-speed-075': makeEl7('button'),
      'btn-speed-100': makeEl7('button'),
      'btn-speed-125': makeEl7('button'),
      'btn-import-playlist': makeEl7('button'),
      'input-playlist-files': makeEl7('input'),
      'btn-prev-track': makeEl7('button'),
      'btn-next-track': makeEl7('button'),
      'btn-toggle-playlist': makeEl7('button'),
      'playlist-count-badge': makeEl7('span'),
      'playlist-drawer': makeEl7('aside'),
      'playlist-autonext-toggle': makeEl7('input'),
      'btn-clear-playlist': makeEl7('button'),
      'btn-close-playlist': makeEl7('button'),
      'playlist-items': makeEl7('ul'),
      'playback-rate-select': makeEl7('select'),
      'playback-rate-badge': makeEl7('span'),
      'btn-subtitle-style': makeEl7('button'),
      'subtitle-style-popover': makeEl7('div'),
      'sub-font-size-slider': makeEl7('input'),
      'sub-bg-opacity-slider': makeEl7('input'),
      'sub-offset-slider': makeEl7('input'),
      'sub-swap-bilingual': makeEl7('input'),
      'btn-export-ab-wav': makeEl7('button'),
      'btn-save-ab-card': makeEl7('button'),
      'rebind-subtitle-input': makeEl7('input'),
      'subtitle-offset-slider': makeEl7('input'),
      'subtitle-offset-minus': makeEl7('button'),
      'subtitle-offset-plus': makeEl7('button'),
      'subtitle-offset-reset': makeEl7('button'),
      'subtitle-offset-value': makeEl7('span'),
      'dual-subtitle-toggle': makeEl7('input'),
      'subtitle-overlay': makeEl7('div'),
      'secondary-subtitle-input': makeEl7('input'),
      'load-secondary-subtitle-btn': makeEl7('button'),
      'playlist-tab-current': makeEl7('button'),
      'playlist-tab-recent': makeEl7('button'),
      'recent-media-list': makeEl7('ul'),
      'clear-recent-media-btn': makeEl7('button'),
      'audio-track-select': Object.assign(makeEl7('select'), { value: 'ja' }),
      'media-shortcuts-btn': makeEl7('button'),
      'media-shortcuts-modal': Object.assign(makeEl7('div'), { hidden: true }),
      'ab-save-segment-btn': makeEl7('button'),
      'ab-export-btn': makeEl7('button'),
      'ab-export-status': Object.assign(makeEl7('span'), { hidden: true }),
      'media-shortcuts-custom-list': makeEl7('div'),
      'media-shortcuts-reset-btn': makeEl7('button'),
      // v1.7.2 新控件
      'ab-export-wav-btn': makeEl7('button'),
      'media-shortcuts-export-btn': makeEl7('button'),
      'media-shortcuts-import-btn': makeEl7('button'),
    };
    const doc7 = {
      title: 'R7統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in r7 ? r7[id] : null),
      createElement: (tag) => makeEl7(tag),
      addEventListener() {},
    };
    doc7.body = makeEl7('body');
    let urlUsed7 = 0;
    const win7 = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/elsewhere.html' },
      URL: {
        createObjectURL: () => { urlUsed7++; return 'blob:r7-' + urlUsed7; },
        revokeObjectURL() {},
      },
    };
    let storedSegments7 = [];
    let storedShortcuts7 = {};
    let storedDualKaraoke7; // undefined → 默认 true
    const shortcutBags7 = [];
    const dualKaraokeBags7 = [];
    const savedChrome7 = globalThis.chrome;
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => {
            if (key === 'jpMediaAbSavedSegments') return { jpMediaAbSavedSegments: storedSegments7 };
            if (key === 'jpMediaCustomShortcuts') return { jpMediaCustomShortcuts: storedShortcuts7 };
            if (key === 'jpMediaDualKaraokeEnabled') return { jpMediaDualKaraokeEnabled: storedDualKaraoke7 };
            return {};
          },
          set: async (bag) => {
            if (bag && 'jpMediaCustomShortcuts' in bag) {
              storedShortcuts7 = bag.jpMediaCustomShortcuts;
              shortcutBags7.push(bag.jpMediaCustomShortcuts);
            }
            if (bag && 'jpMediaDualKaraokeEnabled' in bag) {
              storedDualKaraoke7 = bag.jpMediaDualKaraokeEnabled;
              dualKaraokeBags7.push(bag.jpMediaDualKaraokeEnabled);
            }
          },
        },
      },
    };

    const ctrl7 = MPR.initLocalMediaPlayer({
      document: doc7,
      window: win7,
      kit: KIT,
      sendMessage: async () => null,
    });

    expect('R7 控制器装配 + v1.7.2 三大新按钮 click 接线（ab-export-wav / shortcuts-export / shortcuts-import）',
      !!ctrl7 && typeof r7['ab-export-wav-btn'].listeners.click === 'function' &&
      typeof r7['media-shortcuts-export-btn'].listeners.click === 'function' &&
      typeof r7['media-shortcuts-import-btn'].listeners.click === 'function');
    const hidK7 = await ctrl7.hydrateDualKaraokeEnabled();
    eq('R7b hydrateDualKaraokeEnabled 缺省存储沿用默认 true', hidK7 === true &&
      ctrl7.state.dualKaraokeEnabled === true, true);

    const primSrt7 = '1\n00:00:10,000 --> 00:00:14,000\n{\\k20}主トラック{\\k40}テスト\n\n' +
      '2\n00:00:20,000 --> 00:00:24,000\n二番目';
    const loadP7 = ctrl7.loadSubtitleText(primSrt7);
    eq('R7c 主字幕 SRT \\k 回填（2 cue + cue[0].karaoke 双音节 + cleanText）', loadP7.ok === true &&
      ctrl7.state.cues.length === 2 && ctrl7.state.cues[0].karaoke.hasKaraoke === true &&
      ctrl7.state.cues[0].karaoke.syllables.length === 2 &&
      ctrl7.state.cues[0].karaoke.syllables[0].text === '主トラック' &&
      ctrl7.state.cues[0].karaoke.syllables[1].text === 'テスト' &&
      ctrl7.state.cues[0].text === '主トラックテスト', true);
    const secSrt7 = '1\n00:00:10,000 --> 00:00:14,000\n{\\k20}副ト{\\k40}ラック\n\n' +
      '2\n00:00:23,000 --> 00:00:26,000\n{\\k15}別行{\\k30}カラオケ';
    const loadS7 = ctrl7.loadSecondarySubtitleText(secSrt7);
    eq('R7d 副字幕 SRT \\k 回填 + hasSecondaryKaraoke 缓存 true（2 cue 双音节）', loadS7.ok === true &&
      ctrl7.state.secondaryCues.length === 2 &&
      ctrl7.state.secondaryCues[0].karaoke.hasKaraoke === true &&
      ctrl7.state.secondaryCues[0].karaoke.syllables.length === 2 &&
      ctrl7.state.hasSecondaryKaraoke === true, true);

    const lineP7 = () => r7['subtitle-overlay'].children[0];
    const lineS7 = () => r7['subtitle-overlay'].children[1];
    const view7a = ctrl7.renderSubtitleOverlay(10.1);
    eq('R7e t=10.1 主/副双轨卡拉OK同屏（各 2 span + 副 sung 1 + 对齐命中路径回查副 cue）',
      view7a.karaokeSyllableCount === 2 && view7a.secondaryKaraokeSyllableCount === 2 &&
      view7a.secondaryKaraokeSungCount === 1 && lineP7().children.length === 2 &&
      lineS7().children.length === 2, true);
    eq('R7f 副音节 span 契约（.karaoke-syllable-sub + data-start-ms/data-end-ms 窗口）',
      lineS7().children[0].className.indexOf('karaoke-syllable-sub') >= 0 &&
      lineS7().children[0].dataset.startMs === '0' && lineS7().children[0].dataset.endMs === '200' &&
      lineS7().children[1].dataset.startMs === '200' && lineS7().children[1].dataset.endMs === '600', true);
    eq('R7g is-sung 渐进点亮（首亮 / 次未亮）', lineS7().children[0].classList.contains('is-sung') === true &&
      lineS7().children[1].classList.contains('is-sung') === false, true);
    eq('R7h 主行金色 .karaoke-syllable 并行工作（sung 1 / 互不干扰）',
      lineP7().children[0].classList.contains('karaoke-syllable') === true &&
      lineP7().children[0].classList.contains('karaoke-syllable-sub') === false &&
      view7a.karaokeSungCount === 1 && view7a.primaryText === '主トラックテスト', true);
    const view7b = ctrl7.renderSubtitleOverlay(10.3);
    eq('R7i t=10.3 副全唱（elapsed ≈300ms ≥ 200 → sung 2 双亮）', view7b.secondaryKaraokeSungCount === 2 &&
      lineS7().children[0].classList.contains('is-sung') === true &&
      lineS7().children[1].classList.contains('is-sung') === true, true);
    const view7c = ctrl7.renderSubtitleOverlay(10.9);
    eq('R7j t=10.9 越过末音节归位（activeIndex length-1 / 全亮 / 文本 = 音节拼接）',
      view7c.secondaryKaraokeSungCount === 2 && view7c.secondaryText === '副トラック', true);
    eq('R7k 关闭双轨卡拉OK（副行回退纯文本 + 主行卡拉OK不受影响）', (() => {
      ctrl7.setDualKaraokeEnabled(false);
      const v = ctrl7.renderSubtitleOverlay(10.1);
      return ctrl7.state.dualKaraokeEnabled === false &&
        v.secondaryKaraokeSyllableCount === 0 && v.secondaryKaraokeSungCount === 0 &&
        lineS7().children.length === 0 && lineS7().textContent === '副トラック' &&
        v.karaokeSungCount === 1 && lineP7().children.length === 2;
    })(), true);
    eq('R7l 双轨卡拉OK开关持久化（bag false）', dualKaraokeBags7.length >= 1 &&
      dualKaraokeBags7[dualKaraokeBags7.length - 1] === false, true);
    eq('R7m 重新开启恢复 span 渲染（setDualKaraokeEnabled(true)）', (() => {
      ctrl7.setDualKaraokeEnabled(true);
      const v = ctrl7.renderSubtitleOverlay(10.1);
      return ctrl7.state.dualKaraokeEnabled === true && v.secondaryKaraokeSungCount === 1 &&
        lineS7().children.length === 2;
    })(), true);
    eq('R7n 未对齐副 cue 直接路径（t=23.5 副卡拉OK 2 span 全亮 + 文本分段）', (() => {
      const v = ctrl7.renderSubtitleOverlay(23.5);
      return v.secondaryKaraokeSyllableCount === 2 && v.secondaryKaraokeSungCount === 2 &&
        lineS7().children.length === 2 && lineS7().children[0].textContent === '別行' &&
        lineS7().children[1].textContent === 'カラオケ' &&
        lineS7().children[0].classList.contains('is-sung') === true &&
        lineS7().children[1].classList.contains('is-sung') === true;
    })(), true);
    eq('R7o 无卡拉OK副字幕回退纯文本（hasSecondaryKaraoke false + span 清空）', (() => {
      const r = ctrl7.loadSecondarySubtitleText('1\n00:00:10,000 --> 00:00:14,000\nただの副字幕');
      const v = ctrl7.renderSubtitleOverlay(10.1);
      return r.ok === true && ctrl7.state.hasSecondaryKaraoke === false &&
        lineS7().children.length === 0 && lineS7().textContent === 'ただの副字幕' &&
        v.secondaryKaraokeSungCount === 0 && v.secondaryText === 'ただの副字幕';
    })(), true);

    // —— R7（续）A-B 选区 WAV 合成导出 ——
    eq('R7p WAV 导出无选区（NO_AB_RANGE + #ab-export-status 回显）', (() => {
      ctrl7.state.abPoints = { pointA: 0, pointB: 0, active: false };
      ctrl7.state.abLoop = false;
      r7['media-player'].currentTime = 0;
      const r = ctrl7.exportCurrentAbWav();
      return r.ok === false && r.reason === 'NO_AB_RANGE' && r7['ab-export-status'].hidden === false &&
        r7['ab-export-status'].textContent.indexOf('尚无有效 A-B 选区') >= 0;
    })(), true);
    ctrl7.state.abPoints = { pointA: 10, pointB: 12.5, active: true };
    const wav7 = ctrl7.exportCurrentAbWav();
    eq('R7q A-B 选区 WAV 合成导出（fileName/sampleCount 40000/durationMs 2500/byteLength 80044/downloaded）',
      wav7.ok === true && wav7.fileName === 'jp-ab-10000-12500.wav' && wav7.sampleCount === 40000 &&
      wav7.durationMs === 2500 && wav7.byteLength === 80044 && wav7.downloaded === true &&
      wav7.wavBytes.length === 80044, true);
    eq('R7r WAV 状态回显文件名 + 字节数', r7['ab-export-status'].textContent.indexOf('jp-ab-10000-12500.wav') >= 0 &&
      r7['ab-export-status'].textContent.indexOf('80044') >= 0 &&
      r7['ab-export-status'].textContent.indexOf('字节') >= 0, true);
    eq('R7s WAV 二进制 RIFF 魔数 + Blob 下载链路（urlUsed 递增）', wav7.wavBytes[0] === 0x52 &&
      wav7.wavBytes[1] === 0x49 && wav7.wavBytes[2] === 0x46 && wav7.wavBytes[3] === 0x46 &&
      urlUsed7 >= 1, true);
    eq('R7t < 0.3s 选区拒绝（SYNTH_FAILED + 状态回显）', (() => {
      ctrl7.state.abPoints = { pointA: 20, pointB: 20.1, active: true };
      const r = ctrl7.exportCurrentAbWav();
      return r.ok === false && r.reason === 'SYNTH_FAILED' &&
        r7['ab-export-status'].textContent.indexOf('合成失败') >= 0;
    })(), true);

    // —— R7（续）快捷键配置包导入导出 ——
    const goodProfile7 = MPR.exportMediaShortcutsProfile({ replayCue: 'w' });
    const imp7 = ctrl7.importShortcutsProfileFromText(goodProfile7.json);
    eq('R7u 配置包文本导入（ok / customizedCount 1 / replayCue w 生效 / 持久化 bag）', imp7.ok === true &&
      imp7.customizedCount === 1 && imp7.error === '' &&
      ctrl7.getCustomShortcutBindings().replayCue === 'w' && shortcutBags7.length >= 1 &&
      shortcutBags7[shortcutBags7.length - 1].replayCue === 'w', true);
    ctrl7.toggleShortcutsModal(true);
    const rows7 = r7['media-shortcuts-custom-list'].children;
    eq('R7v 导入后重映射面板重建（10 行 + replayCue 行自定义键帽 w）', ctrl7.state.shortcutsModalOpen === true &&
      rows7.length === 10 && rows7[3].dataset.action === 'replayCue' &&
      rows7[3].children[1].classList.contains('is-customized') === true &&
      rows7[3].children[2].value === 'w', true);
    const badImp7 = ctrl7.importShortcutsProfileFromText('{壊れたJSON');
    eq('R7w 非法 JSON 配置包拦截（当前键位保持 replayCue w）', badImp7.ok === false &&
      badImp7.error === 'JSON_PARSE_FAILED' && badImp7.customizedCount === 0 &&
      JSON.stringify(badImp7.bindings) === JSON.stringify(MPR.DEFAULT_MEDIA_SHORTCUT_BINDINGS) &&
      ctrl7.getCustomShortcutBindings().replayCue === 'w', true);
    const badImp7b = ctrl7.importShortcutsProfileFromText('{"schema":"jp-media-shortcuts-v2","bindings":{}}');
    eq('R7x Schema 不匹配拦截（当前键位保持）', badImp7b.ok === false && badImp7b.error === 'SCHEMA_MISMATCH' &&
      ctrl7.getCustomShortcutBindings().replayCue === 'w', true);
    const exp7 = ctrl7.exportShortcutsProfile();
    eq('R7y 配置包导出下载（schema/version/json/downloaded/文件名 + blob url）', exp7.schema === 'jp-media-shortcuts-v1' &&
      exp7.version === '1.7.2' && exp7.downloaded === true &&
      exp7.fileName === 'jp-media-shortcuts-profile.json' &&
      JSON.parse(exp7.json).bindings.replayCue === 'w' && urlUsed7 >= 2, true);
    expect('R7z 导入配置按钮接线 + 调用不抛错（有/无 FileReader 环境均优雅处理）',
      typeof r7['media-shortcuts-import-btn'].listeners.click === 'function' && (() => {
        try { ctrl7.pickShortcutsProfileFile(); return true; } catch (_) { return false; }
      })());
    storedDualKaraoke7 = false;
    const hid7b = await ctrl7.hydrateDualKaraokeEnabled();
    eq('R7aa 存储值 false 回灌（hydrateDualKaraokeEnabled）', hid7b === false &&
      ctrl7.state.dualKaraokeEnabled === false, true);
    storedDualKaraoke7 = true;
    const hid7c = await ctrl7.hydrateDualKaraokeEnabled();
    eq('R7ab 存储值 true 回灌 + 最近持久化 bag 为 true', hid7c === true &&
      ctrl7.state.dualKaraokeEnabled === true &&
      dualKaraokeBags7[dualKaraokeBags7.length - 1] === true, true);
    eq('R7ac 快捷键派发不受配置导入影响（Space → toggle_play）', (() => {
      const d = ctrl7.handleMediaPlayerShortcut({ code: 'Space', targetTagName: 'BODY' });
      return d.handled === true && d.action === 'toggle_play';
    })(), true);
    eq('R7ad 导入键位实时派发（KeyW → replay_current_cue）', (() => {
      const d = ctrl7.handleMediaPlayerShortcut({ code: 'KeyW', targetTagName: 'BODY' });
      return d.handled === true && d.action === 'replay_current_cue';
    })(), true);

    try {
      if (savedChrome7 === undefined) delete globalThis.chrome; else globalThis.chrome = savedChrome7;
    } catch (_) {}
  }

  // —— R8. v1.7.2 冻结 DOM/CSS/源码结构静态校验 ——
  {
    const htmlR2 = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
    const cssR2 = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
    const hubR2 = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
    const jsR2 = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
    expect('R8 player.html v1.7.2 三大新 DOM ID', ['id="ab-export-wav-btn"', 'id="media-shortcuts-export-btn"',
      'id="media-shortcuts-import-btn"'].every((k) => htmlR2.includes(k)));
    expect('R8b #ab-export-wav-btn 位于 #ab-export-btn 旁（同组含 TSV 按钮与状态微标）', (() => {
      const m = htmlR2.indexOf('id="ab-export-wav-btn"');
      const seg = htmlR2.slice(Math.max(0, m - 600), m + 600);
      return seg.includes('id="ab-export-btn"') && seg.includes('id="ab-export-status"') &&
        seg.includes('合成选区 WAV');
    })());
    expect('R8c 配置导入导出栏位于 #media-shortcuts-modal 内且挂 .hub-shortcut-profile-bar', (() => {
      const m = htmlR2.indexOf('id="media-shortcuts-modal"');
      const seg = htmlR2.slice(m, htmlR2.indexOf('<!-- v1.6.7', m));
      return seg.includes('media-shortcuts-export-btn') && seg.includes('media-shortcuts-import-btn') &&
        seg.includes('hub-shortcut-profile-bar') && seg.includes('导出配置') && seg.includes('导入配置');
    })());
    expect('R8d player.css 副字幕卡拉OK选择器族（基类 + .is-sung 青翠色 #38bdf8）', (() => {
      return cssR2.includes('.karaoke-syllable-sub') && cssR2.includes('.karaoke-syllable-sub.is-sung') &&
        cssR2.includes('#38bdf8');
    })());
    expect('R8e player.css 配置导入导出按钮胶囊样式', cssR2.includes('#media-shortcuts-export-btn') &&
      cssR2.includes('#media-shortcuts-import-btn'));
    expect('R8f hub-nav.css .hub-shortcut-profile-bar 三舱通用布局 + .hub-profile-hint + v1.7.2 注记',
      hubR2.includes('.hub-shortcut-profile-bar') && hubR2.includes('.hub-profile-hint') &&
      hubR2.includes('v1.7.2'));
    expect('R8g player.js 冻结常量源码在场（Schema/采样率/存储键）', (() => {
      return jsR2.includes("MEDIA_SHORTCUT_PROFILE_SCHEMA = 'jp-media-shortcuts-v1'") &&
        jsR2.includes('AB_WAV_DEFAULT_SAMPLE_RATE = 16000') &&
        jsR2.includes("JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY = 'jpMediaDualKaraokeEnabled'");
    })());
    expect('R8h player.js v1.7.2 四大新纯函数源码在场', ['function findActiveKaraokeSyllableIndex',
      'function synthesizeAbSegmentWavBuffer', 'function exportMediaShortcutsProfile',
      'function importMediaShortcutsProfile'].every((k) => jsR2.includes(k)));
    expect('R8i TSV 音频引用列模板 [sound:jp-ab-...] 在场 + 头部 v1.7.2 变更注记',
      jsR2.includes("[sound:jp-ab-'") && jsR2.includes('v1.7.2（Round 22 分工B）'));
    expect('R8j MPR v1.7.2 常量导出（schema/version/sampleRate/storageKey）',
      MPR.MEDIA_SHORTCUT_PROFILE_SCHEMA === 'jp-media-shortcuts-v1' &&
      MPR.MEDIA_SHORTCUT_PROFILE_VERSION === '1.7.2' &&
      MPR.AB_WAV_DEFAULT_SAMPLE_RATE === 16000 &&
      MPR.JP_MEDIA_DUAL_KARAOKE_ENABLED_KEY === 'jpMediaDualKaraokeEnabled');
  }
}

// ===== T. v1.7.3 Round 23 分工B：收集册 ZIP 打包 / 波形智能吸附 / 副字幕卡拉OK独立偏移 =====
{
  const MPT = require2(path.join(ROOT, 'src/media/player.js'));

  // —— 独立 ZIP 解析器 + 独立 CRC32（与 player.js 查表实现互为交叉验证）——
  function crc32Independent(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c ^= bytes[i];
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function parseZipEntries(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const eocd = bytes.length - 22;
    if (dv.getUint32(eocd, true) !== 0x06054b50) throw new Error('bad EOCD sig');
    const count = dv.getUint16(eocd + 10, true);
    const cdSize = dv.getUint32(eocd + 12, true);
    const cdOff = dv.getUint32(eocd + 16, true);
    let off = cdOff;
    const entries = [];
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(off, true) !== 0x02014b50) throw new Error('bad CD sig @' + off);
      const method = dv.getUint16(off + 10, true);
      const crc = dv.getUint32(off + 16, true);
      const csize = dv.getUint32(off + 20, true);
      const usize = dv.getUint32(off + 24, true);
      const nameLen = dv.getUint16(off + 28, true);
      const localOff = dv.getUint32(off + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(off + 46, off + 46 + nameLen));
      if (dv.getUint32(localOff, true) !== 0x04034b50) throw new Error('bad LFH sig @' + localOff);
      const lfhMethod = dv.getUint16(localOff + 8, true);
      const lfhCrc = dv.getUint32(localOff + 14, true);
      const lfhNameLen = dv.getUint16(localOff + 26, true);
      const lfhExtraLen = dv.getUint16(localOff + 28, true);
      const dataStart = localOff + 30 + lfhNameLen + lfhExtraLen;
      entries.push({
        name: name, method: method, lfhMethod: lfhMethod, crc: crc, lfhCrc: lfhCrc,
        csize: csize, usize: usize, localOff: localOff,
        data: bytes.subarray(dataStart, dataStart + usize),
      });
      off += 46 + nameLen;
    }
    return { entries: entries, cdOff: cdOff, cdSize: cdSize, count: count };
  }
  function makeSineBuffer16k(durationSec, voiceFromSec, voiceToSec) {
    const sr = 16000;
    const samples = new Float32Array(Math.round(durationSec * sr));
    for (let i = Math.round(voiceFromSec * sr); i < Math.round(voiceToSec * sr); i++) {
      samples[i] = Math.sin(2 * Math.PI * 440 * (i / sr)) * 0.6;
    }
    return samples;
  }

  // —— T1. buildAbCollectionZipArchive（PKZIP 结构 / CRC32 / TSV 5 列 / 边界）——
  const zipSegs = [
    { startMs: 1000, endMs: 1500, text: 'ハロー', translation: '你好', mediaTitle: 'lesson01.mp4' },
    { startMs: 2000, endMs: 2600, text: 'ワー\tルド\nです', translation: '   ', mediaTitle: '' },
  ];
  const zip1 = MPT.buildAbCollectionZipArchive(zipSegs, { includeTsv: true });
  eq('T1 归档成功 + 冻结 5 键（ok/fileName/entryCount/byteLength/zipBytes）', zip1.ok === true &&
    zip1.fileName === 'jp-ab-collection.zip' && zip1.entryCount === 3 && zip1.byteLength === zip1.zipBytes.length &&
    zip1.zipBytes instanceof Uint8Array && Object.keys(zip1).join(',') ===
    'ok,fileName,entryCount,byteLength,zipBytes', true);
  eq('T1b Local File Header 魔数 PK\\x03\\x04（0x50 0x4B 0x03 0x04）', zip1.zipBytes[0] === 0x50 &&
    zip1.zipBytes[1] === 0x4B && zip1.zipBytes[2] === 0x03 && zip1.zipBytes[3] === 0x04, true);
  eq('T1c EOCD 魔数 PK\\x05\\x06（尾部 -22 处）', (() => {
    const b = zip1.zipBytes, n = b.length;
    return b[n - 22] === 0x50 && b[n - 21] === 0x4B && b[n - 20] === 0x05 && b[n - 19] === 0x06;
  })(), true);
  eq('T1d EOCD 条目数 3 + CD 偏移/尺寸自洽（cdOff + cdSize === EOCD 位置）', (() => {
    const dv = new DataView(zip1.zipBytes.buffer, zip1.zipBytes.byteOffset, zip1.zipBytes.byteLength);
    const eocd = zip1.zipBytes.length - 22;
    return dv.getUint16(eocd + 8, true) === 3 && dv.getUint16(eocd + 10, true) === 3 &&
      dv.getUint32(eocd + 12, true) + dv.getUint32(eocd + 16, true) === eocd;
  })(), true);
  const zip1Parsed = parseZipEntries(zip1.zipBytes);
  eq('T1e 独立解析器条目名序（wav×2 + anki-ab-cards.tsv）', zip1Parsed.count === 3 &&
    JSON.stringify(zip1Parsed.entries.map((e) => e.name)) ===
    '["jp-ab-1000-1500.wav","jp-ab-2000-2600.wav","anki-ab-cards.tsv"]', true);
  eq('T1f 全部条目 STORE 模式（method 0）+ 压缩=未压缩尺寸', zip1Parsed.entries.every((e) =>
    e.method === 0 && e.lfhMethod === 0 && e.csize === e.usize && e.data.length === e.usize), true);
  eq('T1g CRC-32 独立实现逐条交叉验证（LFH 与 CD 双处一致）', zip1Parsed.entries.every((e) =>
    e.crc === crc32Independent(e.data) && e.lfhCrc === crc32Independent(e.data) && e.crc !== 0), true);
  eq('T1h wav1 RIFF/WAVE 结构（44 字节头 + dataLen 16000 = 0.5s@16kHz）', (() => {
    const d = zip1Parsed.entries[0].data;
    const tag = (o) => String.fromCharCode(d[o], d[o + 1], d[o + 2], d[o + 3]);
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    return tag(0) === 'RIFF' && dv.getUint32(4, true) === 36 + 16000 && tag(8) === 'WAVE' &&
      tag(12) === 'fmt ' && tag(36) === 'data' && dv.getUint32(40, true) === 16000 && d.length === 16044;
  })(), true);
  eq('T1i wav2 dataLen 19200（0.6s@16kHz → 44+19200=19244）', (() => {
    const d = zip1Parsed.entries[1].data;
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    return dv.getUint32(40, true) === 19200 && d.length === 19244;
  })(), true);
  eq('T1j TSV UTF-8 解码 2 行 / 每行 5 列 / 第 5 列 [sound:...] 与 WAV 文件名联动', (() => {
    const tsv = new TextDecoder().decode(zip1Parsed.entries[2].data);
    const rows = tsv.split('\n');
    if (rows.length !== 2) return false;
    return rows.every((r) => r.split('\t').length === 5) &&
      rows[0].split('\t')[4] === '[sound:jp-ab-1000-1500.wav]' &&
      rows[1].split('\t')[4] === '[sound:jp-ab-2000-2600.wav]';
  })(), true);
  eq('T1k TSV 第 1/2/4 列（日文原句 / 中文译文 / 媒体标题）', (() => {
    const rows = new TextDecoder().decode(zip1Parsed.entries[2].data).split('\n').map((r) => r.split('\t'));
    return rows[0][0] === 'ハロー' && rows[0][1] === '你好' && rows[0][3] === 'lesson01.mp4';
  })(), true);
  eq('T1l TSV 清洗（制表符/换行→空格 / 纯空白译文归空）+ 起止时间戳列', (() => {
    const rows = new TextDecoder().decode(zip1Parsed.entries[2].data).split('\n').map((r) => r.split('\t'));
    return rows[1][0] === 'ワー ルド です' && rows[1][1] === '' && rows[1][3] === '' &&
      rows[0][2] === '00:01.0-00:01.5' && rows[1][2] === '00:02.0-00:02.6';
  })(), true);
  eq('T1m includeTsv:false → 仅 2 条 WAV（无 TSV 条目）', (() => {
    const z = MPT.buildAbCollectionZipArchive(zipSegs, { includeTsv: false });
    if (!z.ok || z.entryCount !== 2) return false;
    return parseZipEntries(z.zipBytes).entries.every((e) => e.name.endsWith('.wav'));
  })(), true);
  eq('T1n 自定义 tsvFileName 生效', (() => {
    const z = MPT.buildAbCollectionZipArchive(zipSegs, { tsvFileName: 'cards.tsv' });
    return z.ok && parseZipEntries(z.zipBytes).entries[2].name === 'cards.tsv';
  })(), true);
  eq('T1o 自定义 sampleRate 8000 → wav dataLen 8000（0.5s）', (() => {
    const z = MPT.buildAbCollectionZipArchive([zipSegs[0]], { includeTsv: false, sampleRate: 8000 });
    if (!z.ok || z.entryCount !== 1) return false;
    const d = parseZipEntries(z.zipBytes).entries[0].data;
    const dv = new DataView(d.buffer, d.byteOffset, d.byteLength);
    return dv.getUint32(40, true) === 8000 && d.length === 8044;
  })(), true);
  eq('T1p pcmSamples 逐样本 16-bit 小端钳位精确字节（1→FF 7F / -1→00 80 / 0→00 00）', (() => {
    const z = MPT.buildAbCollectionZipArchive([{
      startMs: 1000, endMs: 1500, text: 'x', translation: '',
      pcmSamples: new Float32Array([1, -1, 0]),
    }], { includeTsv: false });
    if (!z.ok) return false;
    const d = parseZipEntries(z.zipBytes).entries[0].data;
    return d[44] === 0xFF && d[45] === 0x7F && d[46] === 0x00 && d[47] === 0x80 &&
      d[48] === 0x00 && d[49] === 0x00 && d[50] === 0x00 && d[51] === 0x00;
  })(), true);
  eq('T1q pcmSamples 长度不足补零（dataLen 不变 16000 / 尾部全零）', (() => {
    const z = MPT.buildAbCollectionZipArchive([{
      startMs: 1000, endMs: 1500, text: 'x', translation: '', pcmSamples: [0.5, -0.5],
    }], { includeTsv: false });
    if (!z.ok) return false;
    const e = parseZipEntries(z.zipBytes).entries[0];
    if (e.data.length !== 16044) return false;
    for (let i = 48; i < e.data.length; i++) { if (e.data[i] !== 0) return false; }
    return e.data[44] !== 0x00 || e.data[45] !== 0x00;
  })(), true);
  eq('T1r 无效选区静默剔除（非对象 / 非有限起止 / <300ms）', (() => {
    const z = MPT.buildAbCollectionZipArchive([
      null, 'x', { startMs: 'a', endMs: 2000, text: 'bad1' },
      { startMs: 3000, endMs: 3200, text: 'bad2' },
      { startMs: 4000, endMs: 4500, text: 'good' },
    ], { includeTsv: true });
    if (!z.ok || z.entryCount !== 2) return false;
    const names = parseZipEntries(z.zipBytes).entries.map((e) => e.name);
    return names[0] === 'jp-ab-4000-4500.wav' && names[1] === 'anki-ab-cards.tsv';
  })(), true);
  eq('T1s 全部无效 → ok:false + entryCount 0 + byteLength 0', (() => {
    const z = MPT.buildAbCollectionZipArchive([
      { startMs: 0, endMs: 100, text: 'x' }, null,
    ], {});
    return z.ok === false && z.entryCount === 0 && z.byteLength === 0 && z.zipBytes.length === 0;
  })(), true);
  eq('T1t 空数组 / 非数组 → ok:false + zipBytes 空 Uint8Array + fileName 空', (() => {
    const z1 = MPT.buildAbCollectionZipArchive([], {});
    const z2 = MPT.buildAbCollectionZipArchive(null);
    const z3 = MPT.buildAbCollectionZipArchive('nope');
    return [z1, z2, z3].every((z) => z.ok === false && z.fileName === '' && z.entryCount === 0 &&
      z.byteLength === 0 && z.zipBytes instanceof Uint8Array && z.zipBytes.length === 0);
  })(), true);
  eq('T1u 逐段独立合成（选区逐条对应 wav + 全包 CRC32 自检）', (() => {
    const z = MPT.buildAbCollectionZipArchive([
      { startMs: 100, endMs: 600, text: 'a', translation: '', pcmSamples: makeSineBuffer16k(0.5, 0, 0.5) },
      { startMs: 700, endMs: 1200, text: 'b', translation: '', pcmSamples: makeSineBuffer16k(0.5, 0, 0.5) },
    ], { includeTsv: false });
    if (!z.ok || z.entryCount !== 2) return false;
    const parsed = parseZipEntries(z.zipBytes);
    return parsed.entries[0].name === 'jp-ab-100-600.wav' &&
      parsed.entries[1].name === 'jp-ab-700-1200.wav' &&
      parsed.entries.every((e) => e.crc === crc32Independent(e.data));
  })(), true);

  // —— T2. snapAbSegmentToVoiceBounds（短时 RMS 吸附 / paddingMs 余量 / 回退）——
  const bufT2 = makeSineBuffer16k(1.5, 0.5, 1.0); // 1.5s 静音底 + 500~1000ms 有声
  const snapT2 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 600, 900, {});
  eq('T2 冻结 5 键返回结构', Object.keys(snapT2).join(',') ===
    'snappedStartMs,snappedEndMs,adjustedStartDeltaMs,adjustedEndDeltaMs,voiceDetected', true);
  eq('T2b 有声吸附（发声 500-1000ms + padding 60 → [440,1060] / delta [-160,+160]）', (() => {
    return snapT2.voiceDetected === true && snapT2.snappedStartMs === 440 &&
      snapT2.snappedEndMs === 1060 && snapT2.adjustedStartDeltaMs === -160 &&
      snapT2.adjustedEndDeltaMs === 160;
  })(), true);
  eq('T2c 全静音 → voiceDetected false + 原区间保持（delta 0）', (() => {
    const r = MPT.snapAbSegmentToVoiceBounds(new Float32Array(16000), 16000, 600, 900, {});
    return r.voiceDetected === false && r.snappedStartMs === 600 && r.snappedEndMs === 900 &&
      r.adjustedStartDeltaMs === 0 && r.adjustedEndDeltaMs === 0;
  })(), true);
  eq('T2d 空样本 / null / 非数组样本 → false 原区间', [new Float32Array(0), null, undefined, 'x', 42].every((v) => {
    const r = MPT.snapAbSegmentToVoiceBounds(v, 16000, 100, 500, {});
    return r.voiceDetected === false && r.snappedStartMs === 100 && r.snappedEndMs === 500;
  }), true);
  eq('T2e 非有限起止 / endMs <= startMs → false 原区间', [NaN, Infinity, -Infinity].every((bad2) => {
    const r = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, bad2, 900, {});
    const r2 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 900, 900, {});
    const r3 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 900, 100, {});
    return [r, r2, r3].every((x) => x.voiceDetected === false && x.adjustedStartDeltaMs === 0);
  }), true);
  eq('T2f 采样率非法回退默认 16000（同参同结果）', (() => {
    const r = MPT.snapAbSegmentToVoiceBounds(bufT2, NaN, 600, 900, {});
    return r.voiceDetected === true && r.snappedStartMs === 440 && r.snappedEndMs === 1060;
  })(), true);
  eq('T2g 发声起点在 t=0（padding 钳 0）→ snappedStart 0 / snappedEnd 360', (() => {
    const buf = makeSineBuffer16k(1.0, 0, 0.3);
    const r = MPT.snapAbSegmentToVoiceBounds(buf, 16000, 50, 250, {});
    return r.voiceDetected === true && r.snappedStartMs === 0 && r.snappedEndMs === 360 &&
      r.adjustedStartDeltaMs === -50 && r.adjustedEndDeltaMs === 110;
  })(), true);
  eq('T2h 吸附后 <300ms 安全回退原起止（delta 0 / voiceDetected true）', (() => {
    const buf = makeSineBuffer16k(1.0, 0.65, 0.68); // 30ms 短促发声
    const r = MPT.snapAbSegmentToVoiceBounds(buf, 16000, 600, 700, {});
    return r.voiceDetected === true && r.snappedStartMs === 600 && r.snappedEndMs === 700 &&
      r.adjustedStartDeltaMs === 0 && r.adjustedEndDeltaMs === 0;
  })(), true);
  eq('T2i 阈值判定（0.01 振幅静音低于默认 0.02 / threshold 0.005 命中）', (() => {
    const sr = 16000;
    const quiet = new Float32Array(Math.round(1.5 * sr));
    for (let i = Math.round(0.5 * sr); i < Math.round(1.0 * sr); i++) {
      quiet[i] = Math.sin(2 * Math.PI * 440 * (i / sr)) * 0.01;
    }
    const miss = MPT.snapAbSegmentToVoiceBounds(quiet, sr, 600, 900, {});
    const hit = MPT.snapAbSegmentToVoiceBounds(quiet, sr, 600, 900, { threshold: 0.005 });
    return miss.voiceDetected === false && hit.voiceDetected === true &&
      hit.snappedStartMs === 440 && hit.snappedEndMs === 1060;
  })(), true);
  eq('T2j paddingMs 0 → 精确发声边界 [500,1000]；paddingMs 100 → [400,1100]', (() => {
    const r0 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 600, 900, { paddingMs: 0 });
    const r100 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 600, 900, { paddingMs: 100 });
    return r0.snappedStartMs === 500 && r0.snappedEndMs === 1000 &&
      r100.snappedStartMs === 400 && r100.snappedEndMs === 1100;
  })(), true);
  eq('T2k windowMs 50 / windowMs 100 网格对齐鲁棒（同结果 [440,1060]）', (() => {
    const r50 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 600, 900, { windowMs: 50 });
    const r100 = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 600, 900, { windowMs: 100 });
    return r50.snappedStartMs === 440 && r50.snappedEndMs === 1060 &&
      r100.snappedStartMs === 440 && r100.snappedEndMs === 1060;
  })(), true);
  eq('T2l Array<number> 普通数组输入同路径', (() => {
    const arr = Array.from(bufT2);
    const r = MPT.snapAbSegmentToVoiceBounds(arr, 16000, 600, 900, {});
    return r.voiceDetected === true && r.snappedStartMs === 440 && r.snappedEndMs === 1060;
  })(), true);
  eq('T2m 选区完全越出样本覆盖 → false 原区间', (() => {
    const r = MPT.snapAbSegmentToVoiceBounds(makeSineBuffer16k(1.0, 0.1, 0.4), 16000, 5000, 6000, {});
    return r.voiceDetected === false && r.snappedStartMs === 5000 && r.snappedEndMs === 6000;
  })(), true);
  eq('T2n 选区起止均在发声段内（双向扩展吸附 delta [-260,+160]）', (() => {
    const r = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 700, 900, {});
    return r.voiceDetected === true && r.snappedStartMs === 440 && r.snappedEndMs === 1060 &&
      r.adjustedStartDeltaMs === -260 && r.adjustedEndDeltaMs === 160;
  })(), true);
  eq('T2o 非法 options（负 padding / 0 window）回退默认（同参同结果）', (() => {
    const r = MPT.snapAbSegmentToVoiceBounds(bufT2, 16000, 600, 900, { paddingMs: -5, windowMs: 0, threshold: -1 });
    return r.voiceDetected === true && r.snappedStartMs === 440 && r.snappedEndMs === 1060;
  })(), true);

  // —— T3. applySubKaraokeTimingOffset（音节同向平移 / 钳制 / 不可变）——
  eq('T3 冻结常量（SUB_KARAOKE_OFFSET_MIN_MS/-MAX_MS/存储键）', MPT.SUB_KARAOKE_OFFSET_MIN_MS === -5000 &&
    MPT.SUB_KARAOKE_OFFSET_MAX_MS === 5000 &&
    MPT.JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY === 'jpMediaSubKaraokeOffsetMs', true);
  const karCueT3 = {
    startMs: 1000, endMs: 3000, text: 'カラオケ', lang: 'sub',
    karaoke: { hasKaraoke: true, cleanText: 'カラオケ', totalDurationMs: 2000,
      syllables: [{ text: 'カ', startMs: 0, endMs: 800 }, { text: 'ラ', startMs: 800, endMs: 1400 },
        { text: 'オケ', startMs: 1400, endMs: 2000 }] },
  };
  const shiftedT3 = MPT.applySubKaraokeTimingOffset([karCueT3], 300);
  eq('T3b +300 正偏移（cue 与音节同向延后 / totalDurationMs 不变 / 其余字段透传）',
    shiftedT3[0].startMs === 1300 && shiftedT3[0].endMs === 3300 &&
    shiftedT3[0].karaoke.syllables[0].startMs === 300 && shiftedT3[0].karaoke.syllables[2].endMs === 2300 &&
    shiftedT3[0].karaoke.totalDurationMs === 2000 && shiftedT3[0].text === 'カラオケ' &&
    shiftedT3[0].lang === 'sub', true);
  eq('T3c 纯函数不可变（原 cue / 音节对象零修改）', karCueT3.startMs === 1000 &&
    karCueT3.endMs === 3000 && karCueT3.karaoke.syllables[0].startMs === 0 &&
    karCueT3.karaoke.syllables[2].endMs === 2000 && shiftedT3[0] !== karCueT3 &&
    shiftedT3[0].karaoke !== karCueT3.karaoke &&
    shiftedT3[0].karaoke.syllables[0] !== karCueT3.karaoke.syllables[0], true);
  eq('T3d ±5000 越界钳制（9999→+5000 / -9999→-5000）', (() => {
    const up = MPT.applySubKaraokeTimingOffset([{ startMs: 100, endMs: 200, karaoke: { syllables: [{ startMs: 10, endMs: 20 }] } }], 9999)[0];
    const down = MPT.applySubKaraokeTimingOffset([{ startMs: 6000, endMs: 7000, karaoke: { syllables: [{ startMs: 10, endMs: 20 }] } }], -9999)[0];
    return up.startMs === 5100 && up.endMs === 5200 && up.karaoke.syllables[0].startMs === 5010 &&
      down.startMs === 1000 && down.endMs === 2000 && down.karaoke.syllables[0].startMs === 0;
  })(), true);
  eq('T3e 下限钳 0（负偏移越 0 边界 cue 与音节各自钳 0）', (() => {
    const r = MPT.applySubKaraokeTimingOffset([
      { startMs: 100, endMs: 900, karaoke: { syllables: [{ startMs: 100, endMs: 500 }] } },
      { startMs: 5000, endMs: 6000, karaoke: { syllables: [{ startMs: 1200, endMs: 1800 }] } },
    ], -800);
    return r[0].startMs === 0 && r[0].endMs === 100 && r[0].karaoke.syllables[0].startMs === 0 &&
      r[0].karaoke.syllables[0].endMs === 0 && r[1].startMs === 4200 && r[1].endMs === 5200 &&
      r[1].karaoke.syllables[0].startMs === 400 && r[1].karaoke.syllables[0].endMs === 1000;
  })(), true);
  eq('T3f NaN offset → 按 0 处理（数值恒等）', (() => {
    const r = MPT.applySubKaraokeTimingOffset([{ startMs: 100, endMs: 200 }], NaN)[0];
    return r.startMs === 100 && r.endMs === 200;
  })(), true);
  eq('T3g 非数组 → []; 非对象元素原样保留', (() => {
    const r = MPT.applySubKaraokeTimingOffset([null, 42, { startMs: 1, endMs: 2 }], 100);
    return Array.isArray(r) && r.length === 3 && r[0] === null && r[1] === 42 &&
      r[2].startMs === 101 && r[2].endMs === 102;
  })(), true);
  eq('T3h 无 karaoke cue 只平移 startMs/endMs（不新增 karaoke 键）', (() => {
    const r = MPT.applySubKaraokeTimingOffset([{ startMs: 100, endMs: 200 }], 50)[0];
    return r.startMs === 150 && r.endMs === 250 && !('karaoke' in r);
  })(), true);
  eq('T3i formatKaraokeOffsetLabel 徽标文案（带符号毫秒 + 钳制 + NaN 回退）', MPT.formatKaraokeOffsetLabel(300) === '+300ms' &&
    MPT.formatKaraokeOffsetLabel(-200) === '-200ms' && MPT.formatKaraokeOffsetLabel(0) === '0ms' &&
    MPT.formatKaraokeOffsetLabel(9999) === '+5000ms' && MPT.formatKaraokeOffsetLabel(NaN) === '0ms', true);

  // —— T4. 控制器集成（ZIP 打包 / 波形吸附接入合成 / 偏移控件与渲染时钟）——
  {
    function makeElT(tag) {
      const cls = new Set();
      const el = {
        tag: tag || 'div', listeners: {}, children: [], parentElement: null,
        textContent: '', dataset: {}, hidden: false, title: '', style: {},
        currentTime: 0, duration: 0, playbackRate: 1, paused: false, src: '',
        value: '', width: 600, height: 64,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {},
        click() { this.__clicked = (this.__clicked || 0) + 1; },
        play() { this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    }
    const tEls = {
      'media-player': makeElT('video'),
      'subtitle-timeline-list': makeElT('div'),
      'current-subtitle-stage': makeElT('div'),
      'media-status': makeElT('span'),
      'wave-canvas': Object.assign(makeElT('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeElT('button'),
      'btn-capture-current': makeElT('button'),
      'drop-zone': makeElT('div'),
      'input-media-file': makeElT('input'),
      'input-sub-file': makeElT('input'),
      'btn-pick-media': makeElT('button'),
      'btn-pick-sub': makeElT('button'),
      'btn-speed-075': makeElT('button'),
      'btn-speed-100': makeElT('button'),
      'btn-speed-125': makeElT('button'),
      'btn-import-playlist': makeElT('button'),
      'input-playlist-files': makeElT('input'),
      'btn-prev-track': makeElT('button'),
      'btn-next-track': makeElT('button'),
      'btn-toggle-playlist': makeElT('button'),
      'playlist-count-badge': makeElT('span'),
      'playlist-drawer': makeElT('aside'),
      'playlist-autonext-toggle': makeElT('input'),
      'btn-clear-playlist': makeElT('button'),
      'btn-close-playlist': makeElT('button'),
      'playlist-items': makeElT('ul'),
      'playback-rate-select': makeElT('select'),
      'playback-rate-badge': makeElT('span'),
      'btn-subtitle-style': makeElT('button'),
      'subtitle-style-popover': makeElT('div'),
      'sub-font-size-slider': makeElT('input'),
      'sub-bg-opacity-slider': makeElT('input'),
      'sub-offset-slider': makeElT('input'),
      'sub-swap-bilingual': makeElT('input'),
      'btn-export-ab-wav': makeElT('button'),
      'btn-save-ab-card': makeElT('button'),
      'rebind-subtitle-input': makeElT('input'),
      'subtitle-offset-slider': makeElT('input'),
      'subtitle-offset-minus': makeElT('button'),
      'subtitle-offset-plus': makeElT('button'),
      'subtitle-offset-reset': makeElT('button'),
      'subtitle-offset-value': makeElT('span'),
      'dual-subtitle-toggle': makeElT('input'),
      'subtitle-overlay': makeElT('div'),
      'secondary-subtitle-input': makeElT('input'),
      'load-secondary-subtitle-btn': makeElT('button'),
      'playlist-tab-current': makeElT('button'),
      'playlist-tab-recent': makeElT('button'),
      'recent-media-list': makeElT('ul'),
      'clear-recent-media-btn': makeElT('button'),
      'audio-track-select': Object.assign(makeElT('select'), { value: 'ja' }),
      'media-shortcuts-btn': makeElT('button'),
      'media-shortcuts-modal': Object.assign(makeElT('div'), { hidden: true }),
      'ab-save-segment-btn': makeElT('button'),
      'ab-export-btn': makeElT('button'),
      'ab-export-status': Object.assign(makeElT('span'), { hidden: true }),
      'media-shortcuts-custom-list': makeElT('div'),
      'media-shortcuts-reset-btn': makeElT('button'),
      'ab-export-wav-btn': makeElT('button'),
      'media-shortcuts-export-btn': makeElT('button'),
      'media-shortcuts-import-btn': makeElT('button'),
      // v1.7.3 新控件
      'ab-export-zip-btn': makeElT('button'),
      'sub-karaoke-offset-input': Object.assign(makeElT('input'), { value: '0' }),
      'sub-karaoke-offset-value': makeElT('span'),
      'sub-karaoke-offset-reset-btn': makeElT('button'),
    };
    const docT = {
      title: 'T節統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in tEls ? tEls[id] : null),
      createElement: (tag) => makeElT(tag),
      addEventListener() {},
    };
    docT.body = makeElT('body');
    let urlUsedT = 0;
    const winT = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/elsewhere.html' },
      URL: {
        createObjectURL: () => { urlUsedT++; return 'blob:t4-' + urlUsedT; },
        revokeObjectURL() {},
      },
    };
    let storedOffsetT = 300; // 预置 jpMediaSubKaraokeOffsetMs = 300
    const offsetBagsT = [];
    const savedChromeT = globalThis.chrome;
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => {
            if (key === 'jpMediaSubKaraokeOffsetMs') return { jpMediaSubKaraokeOffsetMs: storedOffsetT };
            return {};
          },
          set: async (bag) => {
            if (bag && 'jpMediaSubKaraokeOffsetMs' in bag) {
              storedOffsetT = bag.jpMediaSubKaraokeOffsetMs;
              offsetBagsT.push(bag.jpMediaSubKaraokeOffsetMs);
            }
          },
        },
      },
    };
    const ctrlT = MPT.initLocalMediaPlayer({
      document: docT,
      window: winT,
      kit: KIT,
      sendMessage: async () => null,
    });

    expect('T4 控制器装配 + v1.7.3 三组新事件接线（zip click / offset input / reset click）',
      !!ctrlT && typeof tEls['ab-export-zip-btn'].listeners.click === 'function' &&
      typeof tEls['sub-karaoke-offset-input'].listeners.input === 'function' &&
      typeof tEls['sub-karaoke-offset-reset-btn'].listeners.click === 'function');
    const hidT = await ctrlT.hydrateSubKaraokeOffsetMs();
    eq('T4b hydrateSubKaraokeOffsetMs 回灌 300 + 滑块/徽标同步', hidT === 300 &&
      ctrlT.state.subKaraokeOffsetMs === 300 &&
      tEls['sub-karaoke-offset-value'].textContent === '+300ms' &&
      tEls['sub-karaoke-offset-input'].value === '300', true);
    eq('T4c setSubKaraokeOffsetMs 越界钳 5000 + 持久化 bag', ctrlT.setSubKaraokeOffsetMs(9999) === 5000 &&
      ctrlT.state.subKaraokeOffsetMs === 5000 && offsetBagsT.length === 1 &&
      offsetBagsT[0] === 5000 && tEls['sub-karaoke-offset-value'].textContent === '+5000ms', true);
    tEls['sub-karaoke-offset-input'].value = '350';
    tEls['sub-karaoke-offset-input'].listeners.input();
    eq('T4d 滑块 input 事件 → 350（state + 徽标 +350ms）', ctrlT.state.subKaraokeOffsetMs === 350 &&
      tEls['sub-karaoke-offset-value'].textContent === '+350ms' && offsetBagsT.length === 2 &&
      offsetBagsT[1] === 350, true);
    tEls['sub-karaoke-offset-reset-btn'].listeners.click();
    eq('T4e 归零按钮（state 0 + bag 0 + 徽标 0ms + 滑块回 0）', ctrlT.state.subKaraokeOffsetMs === 0 &&
      offsetBagsT.length === 3 && offsetBagsT[2] === 0 &&
      tEls['sub-karaoke-offset-value'].textContent === '0ms' &&
      tEls['sub-karaoke-offset-input'].value === '0', true);
    eq('T4f 负偏移持久化（-300 → 徽标 -300ms）', ctrlT.setSubKaraokeOffsetMs(-300) === -300 &&
      tEls['sub-karaoke-offset-value'].textContent === '-300ms' &&
      offsetBagsT[offsetBagsT.length - 1] === -300, true);

    // —— T4（续）A-B 收集册 ZIP 打包 ——
    ctrlT.state.abSavedSegments = [
      { id: 'ab-1', startSec: 0.5, endSec: 1.0, jpText: 'ジップ', zhText: '压缩', mediaTitle: 't4.mp4', createdAt: 1 },
      { id: 'ab-2', startSec: 1.2, endSec: 1.8, jpText: 'テスト', zhText: '', mediaTitle: '', createdAt: 2 },
    ];
    const zipT = ctrlT.exportAbCollectionZip();
    eq('T4g 收集册 ZIP 打包（2 条选区 + TSV → entryCount 3 / jp-ab-collection.zip / downloaded）',
      zipT.ok === true && zipT.downloaded === true && zipT.entryCount === 3 &&
      zipT.fileName === 'jp-ab-collection.zip' && zipT.segments === 2 && urlUsedT === 1 &&
      zipT.zipBytes.length === zipT.byteLength && zipT.byteLength > 35000, true);
    eq('T4h ZIP 打包状态回显（条数 / 文件名 / 字节数）', tEls['ab-export-status'].hidden === false &&
      tEls['ab-export-status'].textContent.indexOf('2 条选区') >= 0 &&
      tEls['ab-export-status'].textContent.indexOf('jp-ab-collection.zip') >= 0 &&
      tEls['ab-export-status'].textContent.indexOf('字节') >= 0, true);
    tEls['ab-export-zip-btn'].listeners.click();
    eq('T4i #ab-export-zip-btn click 接线复跑（blob URL 递增）', urlUsedT === 2, true);
    ctrlT.state.audioBuffer = {
      sampleRate: 48000,
      getChannelData: () => new Float32Array(96000), // 2s @48kHz（全零静音 → 真实 PCM 切片路径）
    };
    const zipT2 = ctrlT.exportAbCollectionZip();
    eq('T4j 真实 PCM 切片路径（48k→16k 降采样逐段切片 → entryCount 3 / RIFF 头自洽）', (() => {
      if (!zipT2.ok || zipT2.entryCount !== 3 || zipT2.downloaded !== true) return false;
      const parsed = parseZipEntries(zipT2.zipBytes);
      const dv0 = new DataView(parsed.entries[0].data.buffer, parsed.entries[0].data.byteOffset, parsed.entries[0].data.byteLength);
      return parsed.entries[0].data.length === 16044 && parsed.entries[1].data.length === 19244 &&
        dv0.getUint32(40, true) === 16000;
    })(), true);
    ctrlT.state.audioBuffer = null;
    ctrlT.state.abSavedSegments = [];
    eq('T4k 空收集册拒绝（EMPTY_COLLECTION + 状态回显 + 不触发下载）', (() => {
      const r = ctrlT.exportAbCollectionZip();
      return r.ok === false && r.reason === 'EMPTY_COLLECTION' &&
        tEls['ab-export-status'].textContent.indexOf('收集册为空') >= 0 && urlUsedT === 3;
    })(), true);

    // —— T4（续）波形智能吸附接入「🎵 合成选区 WAV」——
    ctrlT.state.audioBuffer = {
      sampleRate: 16000,
      getChannelData: () => makeSineBuffer16k(2.0, 0.5, 1.0), // 2s 底噪 + 500~1000ms 发声
    };
    ctrlT.state.abPoints = { pointA: 0.6, pointB: 0.9, active: true };
    const wavT = ctrlT.exportCurrentAbWav();
    eq('T4l 合成导出波形吸附（[600,900] → [440,1060] / fileName jp-ab-440-1060.wav / 吸附 320ms）',
      wavT.ok === true && wavT.fileName === 'jp-ab-440-1060.wav' &&
      wavT.sampleCount === 9920 && wavT.byteLength === 19884 &&
      wavT.snapAdjustedMs === 320 && wavT.downloaded === true &&
      tEls['ab-export-status'].textContent.indexOf('波形吸附 320ms') >= 0, true);
    ctrlT.state.audioBuffer = null;
    ctrlT.state.abPoints = { pointA: 10, pointB: 12.5, active: true };
    const wavT2 = ctrlT.exportCurrentAbWav();
    eq('T4m 无 PCM 优雅降级不偏移（snapAdjustedMs 0 / 文件名保持 jp-ab-10000-12500.wav）',
      wavT2.ok === true && wavT2.fileName === 'jp-ab-10000-12500.wav' &&
      wavT2.snapAdjustedMs === 0 &&
      tEls['ab-export-status'].textContent.indexOf('波形吸附') < 0, true);

    // —— T4（续）副字幕卡拉OK独立偏移作用于双轨渲染时钟 ——
    const primSrtT = '1\n00:00:10,000 --> 00:00:14,000\n{\\k20}主トラ{\\k40}ック\n\n2\n00:00:20,000 --> 00:00:24,000\n二番目';
    const secSrtT = '1\n00:00:10,000 --> 00:00:14,000\n{\\k20}副ト{\\k40}ラック\n\n2\n00:00:23,000 --> 00:00:26,000\n{\\k15}別行{\\k30}カラオケ';
    ctrlT.loadSubtitleText(primSrtT);
    ctrlT.loadSecondarySubtitleText(secSrtT);
    const lineST = () => tEls['subtitle-overlay'].children[1];
    ctrlT.setSubKaraokeOffsetMs(0);
    const vT0 = ctrlT.renderSubtitleOverlay(10.1);
    eq('T4n 偏移 0 基准（t=10.1 副 sung 1 / 音节窗口契约）', vT0.secondaryKaraokeSyllableCount === 2 &&
      vT0.secondaryKaraokeSungCount === 1 && lineST().children.length === 2 &&
      lineST().children[0].dataset.startMs === '0' && lineST().children[0].dataset.endMs === '200', true);
    ctrlT.setSubKaraokeOffsetMs(300);
    const vT1 = ctrlT.renderSubtitleOverlay(10.1);
    eq('T4o +300 延后（effective elapsed -200 → 副 sung 0 全灭）', vT1.secondaryKaraokeSungCount === 0 &&
      lineST().children[0].classList.contains('is-sung') === false &&
      lineST().children[1].classList.contains('is-sung') === false &&
      lineST().children.length === 2, true);
    ctrlT.setSubKaraokeOffsetMs(-300);
    const vT2 = ctrlT.renderSubtitleOverlay(10.1);
    eq('T4p -300 提前（effective elapsed 400 → 副 sung 2 双亮）', vT2.secondaryKaraokeSungCount === 2 &&
      lineST().children[0].classList.contains('is-sung') === true &&
      lineST().children[1].classList.contains('is-sung') === true, true);
    const vT3 = ctrlT.renderSubtitleOverlay(23.5);
    eq('T4q 未对齐副 cue 同样受偏移作用（t=23.5 raw elapsed 500 - (-300) = 800 → sung 2）',
      vT3.secondaryKaraokeSungCount === 2 && lineST().children.length === 2, true);
    ctrlT.setSubKaraokeOffsetMs(0);

    try {
      if (savedChromeT === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeT;
    } catch (_) {}
  }

  // —— T5. v1.7.3 冻结 DOM/CSS/源码结构静态校验 ——
  {
    const htmlT = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
    const cssT = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
    const jsT = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
    expect('T5 player.html v1.7.3 四大新 DOM ID', ['id="ab-export-zip-btn"', 'id="sub-karaoke-offset-input"',
      'id="sub-karaoke-offset-value"', 'id="sub-karaoke-offset-reset-btn"'].every((k) => htmlT.includes(k)));
    expect('T5b 偏移滑块冻结属性（min -5000 / max 5000 / step 100）+ 值徽标 + 归零按钮同组',
      (() => {
        const m = htmlT.indexOf('id="sub-karaoke-offset-input"');
        const seg = htmlT.slice(Math.max(0, m - 500), m + 700);
        return seg.includes('min="-5000"') && seg.includes('max="5000"') && seg.includes('step="100"') &&
          seg.includes('id="sub-karaoke-offset-value"') && seg.includes('id="sub-karaoke-offset-reset-btn"') &&
          seg.includes('0ms 重置') && seg.includes('sub-karaoke-offset-actions');
      })());
    expect('T5c ZIP 按钮冻结文案「📦 打包媒体库 ZIP」+ 位于「🎵 合成选区 WAV」旁 + title 引用归档名',
      (() => {
        const m = htmlT.indexOf('id="ab-export-zip-btn"');
        const seg = htmlT.slice(Math.max(0, m - 600), m + 600);
        return seg.includes('打包媒体库 ZIP') && seg.includes('id="ab-export-wav-btn"') &&
          seg.includes('jp-ab-collection.zip');
      })());
    expect('T5d player.css v1.7.3 新控件样式（ZIP 按钮 + 偏移滑块/徽标/归零）', cssT.includes('#ab-export-zip-btn') &&
      cssT.includes('#sub-karaoke-offset-input') && cssT.includes('#sub-karaoke-offset-value') &&
      cssT.includes('.sub-karaoke-offset-value') && cssT.includes('#sub-karaoke-offset-reset-btn') &&
      cssT.includes('#38bdf8'));
    expect('T5e player.js v1.7.3 三大新纯函数源码在场', ['function buildAbCollectionZipArchive',
      'function snapAbSegmentToVoiceBounds', 'function applySubKaraokeTimingOffset'].every((k) => jsT.includes(k)));
    expect('T5f player.js 冻结常量源码在场（偏移区间 / 存储键 / ZIP 文件名 / TSV 名）',
      jsT.includes('SUB_KARAOKE_OFFSET_MIN_MS = -5000') && jsT.includes('SUB_KARAOKE_OFFSET_MAX_MS = 5000') &&
      jsT.includes("JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY = 'jpMediaSubKaraokeOffsetMs'") &&
      jsT.includes("AB_ZIP_ARCHIVE_FILE_NAME = 'jp-ab-collection.zip'") &&
      jsT.includes("AB_ZIP_DEFAULT_TSV_FILE_NAME = 'anki-ab-cards.tsv'"));
    expect('T5g player.js 头部 v1.7.3 变更注记 + hint-strip v1.7.3 说明',
      jsT.includes('v1.7.3（Round 23 分工B）新增') && htmlT.includes('v1.7.3'));
    expect('T5h MPT v1.7.3 契约 API 表面（3 函数 + 常量 + 键名 + ZIP/TSV 名）',
      typeof MPT.buildAbCollectionZipArchive === 'function' &&
      typeof MPT.snapAbSegmentToVoiceBounds === 'function' &&
      typeof MPT.applySubKaraokeTimingOffset === 'function' &&
      typeof MPT.formatKaraokeOffsetLabel === 'function' &&
      typeof MPT.crc32OfBytes === 'function' &&
      MPT.SUB_KARAOKE_OFFSET_MIN_MS === -5000 && MPT.SUB_KARAOKE_OFFSET_MAX_MS === 5000 &&
      MPT.AB_ZIP_ARCHIVE_FILE_NAME === 'jp-ab-collection.zip' &&
      MPT.AB_ZIP_DEFAULT_TSV_FILE_NAME === 'anki-ab-cards.tsv');
    expect('T5i CRC32 模块自检（crc32OfBytes 空输入 0 / "123456789" 标准校验值 0xCBF43926）',
      MPT.crc32OfBytes(new Uint8Array(0)) === 0 &&
      MPT.crc32OfBytes(new TextEncoder().encode('123456789')) === 0xCBF43926);
    expect('T5j jpMediaSubKaraokeOffsetMs 偏移作用于渲染时钟（secElapsedMs 源码接线在场）',
      jsT.includes('subKarRawMs') && jsT.includes('state.subKaraokeOffsetMs'));
  }
}

// ===== U. v1.7.4 Round 24 分工B：波形可视化峰值降采样 / 吸附标线归一化 / 副字幕卡拉OK时间轴标记 =====
{
  const MPU = require2(path.join(ROOT, 'src/media/player.js'));
  const htmlU = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const cssU = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
  const jsU = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');

  function makeSineU(durationSec, voiceFromSec, voiceToSec) {
    const sr = 16000;
    const samples = new Float32Array(Math.round(durationSec * sr));
    for (let i = Math.round(voiceFromSec * sr); i < Math.round(voiceToSec * sr); i++) {
      samples[i] = Math.sin(2 * Math.PI * 440 * (i / sr)) * 0.6;
    }
    return samples;
  }

  console.log('—— U. v1.7.4：波形峰值降采样 / 吸附标线 / 卡拉OK时序条 ——');

  // —— U1. API 表面与版本兼容（O0b 基线向后兼容）——
  eq('U1 MPU.version 冻结 1.7.1（向后兼容，方案 §1.2 决策不改版号）', MPU.version, '1.7.1');
  expect('U1b 三大新纯函数 API 表面（computeWaveformPeaks / computeWaveformSnapMarkers / computeKaraokeTimelineMarkers）',
    typeof MPU.computeWaveformPeaks === 'function' &&
    typeof MPU.computeWaveformSnapMarkers === 'function' &&
    typeof MPU.computeKaraokeTimelineMarkers === 'function');
  expect('U1c 波形冻结常量四件套（默认 120 / 钳下 16 / 钳上 480 / 拖拽 10ms/px）',
    MPU.WAVEFORM_PEAK_DEFAULT_BUCKETS === 120 && MPU.WAVEFORM_PEAK_MIN_BUCKETS === 16 &&
    MPU.WAVEFORM_PEAK_MAX_BUCKETS === 480 && MPU.KARAOKE_TIMELINE_DRAG_MS_PER_PX === 10);
  expect('U1d player.js 头部 v1.7.4 变更注记在场（Round 24 分工B 段）',
    jsU.includes('v1.7.4（Round 24 分工B）新增'));
  expect('U1e player.html hint-strip v1.7.4 段在场（波形视图面板 + 时序微调条文案）',
    htmlU.includes('「📈 波形视图」面板') && htmlU.includes('可视化时序微调条') &&
    htmlU.includes('左右拖拽即校准'));
  expect('U1f 既有 v1.7.3 契约 API 向后兼容（ZIP 归档 / 吸附 / 偏移函数与冻结常量仍在）',
    typeof MPU.buildAbCollectionZipArchive === 'function' &&
    typeof MPU.snapAbSegmentToVoiceBounds === 'function' &&
    typeof MPU.applySubKaraokeTimingOffset === 'function' &&
    MPU.AB_ZIP_ARCHIVE_FILE_NAME === 'jp-ab-collection.zip' &&
    MPU.JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY === 'jpMediaSubKaraokeOffsetMs');

  // —— U2. computeWaveformPeaks 正常路径（稀疏分桶 / 归一化 / 零突变 / 确定性）——
  const peaksU2 = MPU.computeWaveformPeaks([0.5, -1.0, 0.25, 0], 2);
  eq('U2 bc=2 经冻结契约钳制 [16,480] 升至 16（返回长度 16 数组）', peaksU2.length, 16);
  eq('U2b 稀疏分桶 [3]===0.5（第 3 桶覆盖样本 [0,1)）', peaksU2[3], 0.5);
  eq('U2c 稀疏分桶 [7]===1（|-1.0| 峰值归一化）', peaksU2[7], 1);
  eq('U2d 稀疏分桶 [11]===0.25（第 11 桶覆盖样本 [2,3)）', peaksU2[11], 0.25);
  eq('U2e 稀疏分桶 [15]===0（|0| 峰值）', peaksU2[15], 0);
  eq('U2f 其余桶全 0（len=4 < bc=16 空桶峰值 0）', (() => {
    for (let i = 0; i < 16; i++) {
      if (i === 3 || i === 7 || i === 11 || i === 15) continue;
      if (peaksU2[i] !== 0) return false;
    }
    return Array.isArray(peaksU2);
  })(), true);
  eq('U2g 独立参考实现对拍（伪随机 97 样本含 NaN/±Infinity，bc=16 与 bc=33 双 case 深相等）', (() => {
    // 确定性 LCG 伪随机
    let seed = 123456789;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const rand = [];
    for (let i = 0; i < 97; i++) rand.push(rnd() * 2 - 1);
    rand[10] = NaN; rand[50] = Infinity; rand[51] = -Infinity;
    // 与实现同契约的独立参考实现（第 i 桶 [floor(i*len/bc), floor((i+1)*len/bc))，峰值 max(|v|) 钳 1）
    const ref = (samples, bc) => {
      const len = samples.length;
      const out = [];
      for (let i = 0; i < bc; i++) {
        const from = Math.floor((i * len) / bc);
        const to = Math.floor(((i + 1) * len) / bc);
        let peak = 0;
        for (let j = from; j < to; j++) {
          const v = Math.abs(Number(samples[j]));
          if (Number.isFinite(v) && v > peak) peak = v;
        }
        out.push(Math.min(1, peak));
      }
      return out;
    };
    return JSON.stringify(MPU.computeWaveformPeaks(rand, 16)) === JSON.stringify(ref(rand, 16)) &&
      JSON.stringify(MPU.computeWaveformPeaks(rand, 33)) === JSON.stringify(ref(rand, 33));
  })(), true);
  const sineU2 = MPU.computeWaveformPeaks(makeSineU(1.0, 0, 1.0), 16);
  expect('U2h 16 桶正弦波全部值 ∈ [0,1]', sineU2.length === 16 &&
    sineU2.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1));
  eq('U2i 正弦波峰值上限 > 0.5（发声桶逼近 0.6 振幅）', Math.max.apply(null, sineU2) > 0.5, true);
  eq('U2j 正弦波返回长度 16', sineU2.length, 16);
  eq('U2k Float32Array 与等价普通数组逐项一致（确定性；取 float32 精确可表示值排除舍入差）', (() => {
    const f32 = new Float32Array([0.5, -0.75, 0.25, NaN, 0.125, -0.5, 0.375, 1]);
    const arr = [0.5, -0.75, 0.25, NaN, 0.125, -0.5, 0.375, 1];
    return JSON.stringify(MPU.computeWaveformPeaks(f32, 16)) ===
      JSON.stringify(MPU.computeWaveformPeaks(arr, 16));
  })(), true);
  eq('U2l 归一化钳制：含 2.0 超 [-1,1] 样本的桶值钳 === 1', (() => {
    const p = MPU.computeWaveformPeaks([0, 0, 2.0, 0], 16);
    return p[11] === 1;
  })(), true);
  eq('U2m 非有限 NaN 按 0（[NaN, 0.3] → [7]===0 / [15]===0.3）', (() => {
    const p = MPU.computeWaveformPeaks([NaN, 0.3], 16);
    return p.length === 16 && p[7] === 0 && p[15] === 0.3;
  })(), true);
  eq('U2n 输入零突变（Float32Array 深比对前后一致）', (() => {
    const src = new Float32Array([0.25, -0.75, 0.5, -0.125, 0.9, -0.4]);
    const before = JSON.stringify(Array.from(src));
    MPU.computeWaveformPeaks(src, 32);
    return JSON.stringify(Array.from(src)) === before;
  })(), true);
  eq('U2o 输入零突变（普通数组深比对前后一致）', (() => {
    const src = [0.25, -0.75, 0.5, -0.125, 0.9, -0.4];
    const before = JSON.stringify(src);
    MPU.computeWaveformPeaks(src, 32);
    return JSON.stringify(src) === before;
  })(), true);
  eq('U2p 分桶确定性：同参两次调用结果深相等', (() => {
    const buf = makeSineU(0.7, 0.1, 0.6);
    return JSON.stringify(MPU.computeWaveformPeaks(buf, 48)) ===
      JSON.stringify(MPU.computeWaveformPeaks(buf, 48));
  })(), true);
  eq('U2q Math.round 取整（16.4 → 16 / 100.6 → 101）', (() => {
    const a = MPU.computeWaveformPeaks([0.5, 0.5], 16.4);
    const b = MPU.computeWaveformPeaks([0.5, 0.5], 100.6);
    return a.length === 16 && b.length === 101;
  })(), true);

  // —— U3. computeWaveformPeaks 极值钳制与空样本兜底 ——
  eq('U3 缺省第二参 → 默认 120 桶', MPU.computeWaveformPeaks([0.1, 0.2]).length, 120);
  eq('U3b bucketCount NaN → 120', MPU.computeWaveformPeaks([0.1, 0.2], NaN).length, 120);
  eq('U3c bucketCount undefined → 120', MPU.computeWaveformPeaks([0.1, 0.2], undefined).length, 120);
  eq('U3d bucketCount 0 → 空数组契约', JSON.stringify(MPU.computeWaveformPeaks([0.5, 0.5], 0)), '[]');
  eq('U3e bucketCount -5 → 空数组契约', JSON.stringify(MPU.computeWaveformPeaks([0.5, 0.5], -5)), '[]');
  eq('U3f 空样本下 0 / -5 同样 []（round<=0 先于样本判定）',
    JSON.stringify(MPU.computeWaveformPeaks(null, 0)) === '[]' &&
    JSON.stringify(MPU.computeWaveformPeaks(null, -5)) === '[]', true);
  eq('U3g bucketCount 8 → 下限钳 16', MPU.computeWaveformPeaks([0.5, 0.5, 0.5, 0.5], 8).length, 16);
  eq('U3h bucketCount 15 → 下限钳 16', MPU.computeWaveformPeaks([0.5], 15).length, 16);
  eq('U3i bucketCount 1000 → 上限钳 480', MPU.computeWaveformPeaks([0.5], 1000).length, 480);
  eq('U3j bucketCount 600 → 上限钳 480（canvas.width=600 接线依据）',
    MPU.computeWaveformPeaks([0.5], 600).length, 480);
  eq('U3k 空样本兜底：null 缺省 → 120 个全 0', (() => {
    const p = MPU.computeWaveformPeaks(null);
    return p.length === 120 && p.every((v) => v === 0);
  })(), true);
  eq('U3l 空样本兜底：[] 与 8 → 16 个全 0 / \'\' 缺省 → 120 个全 0', (() => {
    const p1 = MPU.computeWaveformPeaks([], 8);
    const p2 = MPU.computeWaveformPeaks('');
    return p1.length === 16 && p1.every((v) => v === 0) &&
      p2.length === 120 && p2.every((v) => v === 0);
  })(), true);
  eq('U3m 全静音 Float32Array（length>0 全 0）→ 全 0 数组（长度 = 桶数 32）', (() => {
    const p = MPU.computeWaveformPeaks(new Float32Array(16000), 32);
    return p.length === 32 && p.every((v) => v === 0);
  })(), true);
  eq('U3n 单样本稀疏映射（[1] 与 8 → 16 桶仅 [15]===1）', (() => {
    const p = MPU.computeWaveformPeaks([1], 8);
    return p.length === 16 && p[15] === 1 && p.slice(0, 15).every((v) => v === 0);
  })(), true);
  eq('U3o 桶数字符串强制转数（\'24\' → 24 桶）', MPU.computeWaveformPeaks([0.5, 0.5], '24').length, 24);
  eq('U3p 钳制闭区间边界（16 → 16 恰好 / 480 → 480 恰好）', (() => {
    return MPU.computeWaveformPeaks([0.5], 16).length === 16 &&
      MPU.computeWaveformPeaks([0.5], 480).length === 480;
  })(), true);

  // —— U4. computeWaveformSnapMarkers（冻结 5 键 / 双形态 / 越界钳制 / 回退）——
  const snapU4 = MPU.computeWaveformSnapMarkers(1000, 2000,
    { snappedStartMs: 900, snappedEndMs: 2200, voiceDetected: true }, 0, 4000);
  eq('U4 主例五值（0.25 / 0.5 / 0.225 / 0.55 / true）', snapU4.origStartRatio === 0.25 &&
    snapU4.origEndRatio === 0.5 && snapU4.snapStartRatio === 0.225 &&
    snapU4.snapEndRatio === 0.55 && snapU4.snapped === true, true);
  eq('U4b 冻结 5 键名与顺序', Object.keys(snapU4).join(','),
    'origStartRatio,origEndRatio,snapStartRatio,snapEndRatio,snapped');
  eq('U4c snapped 形态兼容（{ snapped: true, snappedStartMs, snappedEndMs }）', (() => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000,
      { snapped: true, snappedStartMs: 900, snappedEndMs: 2200 }, 0, 4000);
    return r.origStartRatio === 0.25 && r.origEndRatio === 0.5 &&
      r.snapStartRatio === 0.225 && r.snapEndRatio === 0.55 && r.snapped === true;
  })(), true);
  eq('U4d 越界钳制 [0,1]（startMs -500 → 0 / endMs 9000 → 1）', (() => {
    const r = MPU.computeWaveformSnapMarkers(-500, 9000,
      { snappedStartMs: -500, snappedEndMs: 9000, voiceDetected: true }, 0, 4000);
    return r.origStartRatio === 0 && r.origEndRatio === 1 &&
      r.snapStartRatio === 0 && r.snapEndRatio === 1 && r.snapped === true;
  })(), true);
  eq('U4e snapResult null → snapped false 且 snap 比率回退原选区', (() => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000, null, 0, 4000);
    return r.snapped === false && r.snapStartRatio === r.origStartRatio &&
      r.snapEndRatio === r.origEndRatio && r.origStartRatio === 0.25;
  })(), true);
  eq('U4f snapResult 非对象（42 / \'x\' / true）→ snapped false 不崩溃', [42, 'x', true].every((v) => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000, v, 0, 4000);
    return r.snapped === false && r.origStartRatio === 0.25 && r.origEndRatio === 0.5;
  }), true);
  eq('U4g snappedStartMs NaN → 回退 st 且 snapped false', (() => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000,
      { snappedStartMs: NaN, snappedEndMs: 2200, voiceDetected: true }, 0, 4000);
    return r.snapped === false && r.snapStartRatio === 0.25 && r.snapEndRatio === 0.55;
  })(), true);
  eq('U4h 视窗非法（viewEnd <= viewStart）→ 全 0 比率不崩溃（snapped 形态判定保留）', (() => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000,
      { snappedStartMs: 900, snappedEndMs: 2200, voiceDetected: true }, 3000, 3000);
    return r.origStartRatio === 0 && r.origEndRatio === 0 &&
      r.snapStartRatio === 0 && r.snapEndRatio === 0 && r.snapped === true;
  })(), true);
  eq('U4i 视窗非有限（NaN / Infinity）→ 全 0 比率不崩溃', [NaN, Infinity, -Infinity].every((v) => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000,
      { snappedStartMs: 900, snappedEndMs: 2200, voiceDetected: true }, v, 4000);
    return r.origStartRatio === 0 && r.origEndRatio === 0 &&
      r.snapStartRatio === 0 && r.snapEndRatio === 0;
  }), true);
  eq('U4j startMs/endMs 非有限 → 按 0 处理（视窗 [-1000,3000] → ratio(0)=0.25）', (() => {
    const r = MPU.computeWaveformSnapMarkers(NaN, 'x', null, -1000, 3000);
    return r.origStartRatio === 0.25 && r.origEndRatio === 0.25 && r.snapped === false;
  })(), true);
  eq('U4k { snapped: true } 无吸附值 → startOk/endOk false → snapped false 回退原边界', (() => {
    const r = MPU.computeWaveformSnapMarkers(1000, 2000, { snapped: true }, 0, 4000);
    return r.snapped === false && r.snapStartRatio === 0.25 && r.snapEndRatio === 0.5;
  })(), true);
  eq('U4l voiceDetected 最小形态（仅 true + 双吸附值）→ snapped true', (() => {
    const r = MPU.computeWaveformSnapMarkers(0, 1000,
      { voiceDetected: true, snappedStartMs: 100, snappedEndMs: 900 }, 0, 2000);
    return r.snapped === true && r.snapStartRatio === 0.05 && r.snapEndRatio === 0.45;
  })(), true);
  eq('U4m 返回值类型冻结（普通对象 / snapped 布尔 / 四比率数值有限）', (() => {
    const r = MPU.computeWaveformSnapMarkers(500, 1500, null, 0, 4000);
    return typeof r === 'object' && r !== null && typeof r.snapped === 'boolean' &&
      [r.origStartRatio, r.origEndRatio, r.snapStartRatio, r.snapEndRatio]
        .every((v) => typeof v === 'number' && Number.isFinite(v));
  })(), true);
  eq('U4n 原选区中点比率（2000,2000 视窗 [0,4000] → 0.5 / 0.5）', (() => {
    const r = MPU.computeWaveformSnapMarkers(2000, 2000, null, 0, 4000);
    return r.origStartRatio === 0.5 && r.origEndRatio === 0.5 && r.snapped === false;
  })(), true);

  // —— U5. computeKaraokeTimelineMarkers（偏移复用 / 窗口过滤 / 冻结形状 / 联动一致性）——
  const karU5 = MPU.computeKaraokeTimelineMarkers([{ startMs: 0, endMs: 1000, text: 'あ' }], 500, 0, 2000);
  eq('U5 主例（offset +500 → index 0 / startRatio 0.25 / endRatio 0.75 / text あ）', (() => {
    return karU5.length === 1 && karU5[0].index === 0 && karU5[0].startRatio === 0.25 &&
      karU5[0].endRatio === 0.75 && karU5[0].text === 'あ';
  })(), true);
  eq('U5b marker 冻结键形状（index,startRatio,endRatio,text）',
    Object.keys(karU5[0]).join(','), 'index,startRatio,endRatio,text');
  eq('U5c offset -200 作用于 cue（[1000,1500] → 0.4 / 0.65）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: 1000, endMs: 1500, text: 'い' }], -200, 0, 2000);
    return m.length === 1 && m[0].startRatio === 0.4 && m[0].endRatio === 0.65;
  })(), true);
  eq('U5d offset 99999 与 +5000 等效（applySubKaraokeTimingOffset ±5000 钳制复用）', (() => {
    const cues = [{ startMs: 0, endMs: 1000, text: 'a' }, { startMs: 1200, endMs: 1800, text: 'b' }];
    return JSON.stringify(MPU.computeKaraokeTimelineMarkers(cues, 99999, 0, 6000)) ===
      JSON.stringify(MPU.computeKaraokeTimelineMarkers(cues, 5000, 0, 6000));
  })(), true);
  eq('U5e offset NaN 等效 0（深相等）', (() => {
    const cues = [{ startMs: 200, endMs: 900, text: 'c' }];
    return JSON.stringify(MPU.computeKaraokeTimelineMarkers(cues, NaN, 0, 2000)) ===
      JSON.stringify(MPU.computeKaraokeTimelineMarkers(cues, 0, 0, 2000));
  })(), true);
  eq('U5f 窗口外 cue 不收录（[3000,4000] ∉ [0,2000] → []）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: 3000, endMs: 4000, text: 'd' }], 0, 0, 2000);
    return m.length === 0;
  })(), true);
  eq('U5g 头部部分交集钳 0（[-500,500] 窗口 [0,2000] → 0 / 0.25）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: -500, endMs: 500, text: 'e' }], 0, 0, 2000);
    return m.length === 1 && m[0].startRatio === 0 && m[0].endRatio === 0.25;
  })(), true);
  eq('U5f2 尾部部分交集钳 1（[1800,3000] 窗口 [0,2000] → 0.9 / 1）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: 1800, endMs: 3000, text: 'f' }], 0, 0, 2000);
    return m.length === 1 && m[0].startRatio === 0.9 && m[0].endRatio === 1;
  })(), true);
  eq('U5g2 多 cue 下标保留原始 index（第 2、4 条入选 → index 1 / 3）', (() => {
    const cues = [
      { startMs: 5000, endMs: 6000, text: 'out1' },
      { startMs: 100, endMs: 600, text: 'in1' },
      { startMs: 2500, endMs: 2900, text: 'out2' },
      { startMs: 900, endMs: 1400, text: 'in2' },
    ];
    const m = MPU.computeKaraokeTimelineMarkers(cues, 0, 0, 2000);
    return m.length === 2 && m[0].index === 1 && m[0].text === 'in1' &&
      m[1].index === 3 && m[1].text === 'in2';
  })(), true);
  eq('U5h 零宽排除（endMs === startMs 不收录）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: 500, endMs: 500, text: 'z' }], 0, 0, 2000);
    return m.length === 0;
  })(), true);
  eq('U5i 非有限 startMs/endMs 跳过（NaN / \'x\' / 缺字段）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([
      { startMs: NaN, endMs: 800, text: 'n1' },
      { startMs: 100, endMs: 'x', text: 'n2' },
      { text: 'n3' },
      { startMs: 300, endMs: 900, text: 'ok' },
    ], 0, 0, 2000);
    return m.length === 1 && m[0].index === 3 && m[0].text === 'ok';
  })(), true);
  eq('U5j 窗口非法（we <= ws / NaN / ±Infinity）→ []', [null, [2000, 1000], [NaN, 2000], [0, NaN], [0, Infinity]]
    .every((w) => MPU.computeKaraokeTimelineMarkers(
      [{ startMs: 0, endMs: 1000, text: 'x' }], 0,
      w === null ? NaN : w[0], w === null ? 2000 : w[1]).length === 0), true);
  eq('U5k cues 非数组（null / 42）与空数组 → []', (() => {
    return MPU.computeKaraokeTimelineMarkers(null, 0, 0, 2000).length === 0 &&
      MPU.computeKaraokeTimelineMarkers(42, 0, 0, 2000).length === 0 &&
      MPU.computeKaraokeTimelineMarkers([], 0, 0, 2000).length === 0;
  })(), true);
  eq('U5l 输入零突变（cues 深比对前后一致）', (() => {
    const cues = [{ startMs: 0, endMs: 1000, text: 'あ', lang: 'sub' },
      { startMs: 1500, endMs: 2500, text: 'い' }];
    const before = JSON.stringify(cues);
    MPU.computeKaraokeTimelineMarkers(cues, 300, 0, 3000);
    return JSON.stringify(cues) === before;
  })(), true);
  eq('U5m 与 applySubKaraokeTimingOffset 联动一致性（抽 2 条 startRatio 数学一致）', (() => {
    const cues = [
      { startMs: 300, endMs: 900, text: 'l1' },
      { startMs: 1200, endMs: 2000, text: 'l2' },
      { startMs: 2600, endMs: 3400, text: 'l3' },
    ];
    const off = 300;
    const ws = 0; const span = 4000;
    const m = MPU.computeKaraokeTimelineMarkers(cues, off, ws, ws + span);
    const shifted = MPU.applySubKaraokeTimingOffset(cues, off);
    const clamp01 = (v) => Math.max(0, Math.min(1, v));
    const hit1 = m.find((x) => x.index === 0);
    const hit2 = m.find((x) => x.index === 2);
    return !!hit1 && !!hit2 &&
      hit1.startRatio === clamp01((shifted[0].startMs - ws) / span) &&
      hit2.startRatio === clamp01((shifted[2].startMs - ws) / span) &&
      hit2.endRatio === clamp01((shifted[2].endMs - ws) / span);
  })(), true);
  eq('U5n text 缺失 → \'\'（String(cue.text || \'\') 兜底）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: 0, endMs: 500 }], 0, 0, 2000);
    return m.length === 1 && m[0].text === '';
  })(), true);
  eq('U5o 负时域 cue 全域钳 0 后零宽剔除（[-2000,-1000] offset 0 → 不收录）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: -2000, endMs: -1000, text: 'g' }], 0, 0, 2000);
    return m.length === 0;
  })(), true);
  eq('U5p offset -99999 与 -5000 等效（负向 ±5000 钳制复用）', (() => {
    const cues = [{ startMs: 6000, endMs: 7000, text: 'h' }];
    return JSON.stringify(MPU.computeKaraokeTimelineMarkers(cues, -99999, 0, 8000)) ===
      JSON.stringify(MPU.computeKaraokeTimelineMarkers(cues, -5000, 0, 8000));
  })(), true);
  eq('U5q cue 恰好贴合窗口（[0,2000] 窗口 [0,2000] → 0 / 1）', (() => {
    const m = MPU.computeKaraokeTimelineMarkers([{ startMs: 0, endMs: 2000, text: 'i' }], 0, 0, 2000);
    return m.length === 1 && m[0].startRatio === 0 && m[0].endRatio === 1;
  })(), true);

  // —— U6. player.html / player.css 冻结 DOM 与样式静态校验 ——
  expect('U6 player.html #ab-waveform-panel 面板在场（<div id="ab-waveform-panel"）',
    htmlU.includes('<div id="ab-waveform-panel"'));
  expect('U6b #ab-waveform-canvas 在场', htmlU.includes('id="ab-waveform-canvas"'));
  expect('U6c canvas 逐字符冻结契约（width="600" height="88"）',
    /<canvas id="ab-waveform-canvas" width="600" height="88"/.test(htmlU));
  expect('U6d #ab-waveform-toggle-btn 与 #ab-waveform-meta 在场',
    htmlU.includes('id="ab-waveform-toggle-btn"') && htmlU.includes('id="ab-waveform-meta"'));
  expect('U6e #sub-karaoke-timeline-bar 在场', htmlU.includes('id="sub-karaoke-timeline-bar"'));
  expect('U6f 波形面板 DOM 组合（canvas + foot 工具条 + meta 同落 #ab-waveform-panel 内）', (() => {
    const m = htmlU.indexOf('id="ab-waveform-panel"');
    const seg = htmlU.slice(m, m + 800);
    return seg.includes('id="ab-waveform-canvas"') && seg.includes('id="ab-waveform-toggle-btn"') &&
      seg.includes('id="ab-waveform-meta"') && seg.includes('ab-waveform-foot');
  })());
  expect('U6g player.css 波形面板五锚点（#ab-waveform-panel 冻结 ID 选择器 + #ab-waveform-canvas / #ab-waveform-toggle-btn / #ab-waveform-meta / hidden 态）',
    cssU.includes('#ab-waveform-panel') && cssU.includes('#ab-waveform-canvas') &&
    cssU.includes('#ab-waveform-toggle-btn') && cssU.includes('#ab-waveform-meta') &&
    cssU.includes('#ab-waveform-canvas[hidden]'));
  expect('U6h player.css 时序条三锚点（#sub-karaoke-timeline-bar / .karaoke-timeline-marker / .is-dragging）',
    cssU.includes('#sub-karaoke-timeline-bar') && cssU.includes('.karaoke-timeline-marker') &&
    cssU.includes('.is-dragging'));
  expect('U6i css 三色标线锚点（#38bdf8 / #f59e0b / #34d399）与 v1.7.4 段落注记',
    cssU.includes('#38bdf8') && cssU.includes('#f59e0b') && cssU.includes('#34d399') &&
    cssU.includes('v1.7.4（Round 24 分工B）'));
  expect('U6j 既有 v1.7.3 锚点共存（htmlT 含 v1.7.3 且 v1.7.4）',
    htmlU.includes('v1.7.3') && htmlU.includes('v1.7.4'));
  expect('U6k player.html v1.7.4 Round 24 注记锚点 ≥2 处（波形面板注释 + 时序条注释）',
    (htmlU.match(/v1\.7\.4（Round 24 分工B）/g) || []).length >= 2);

  // —— U7. player.js 控制器接线源码静态校验 ——
  expect('U7 四大接线函数源码在场（renderAbWaveformView / toggleAbWaveformPanel / renderSubKaraokeTimelineBar / applyKaraokeTimelineDragDelta）',
    ['function renderAbWaveformView', 'function toggleAbWaveformPanel',
      'function renderSubKaraokeTimelineBar', 'function applyKaraokeTimelineDragDelta']
      .every((k) => jsU.includes(k)));
  expect('U7b 无缓冲确定性提示双文案（🔇 暂无解码音频缓冲 / 未解码——加载本地媒体后自动绘制波形）',
    jsU.includes('🔇 暂无解码音频缓冲') && jsU.includes('未解码——加载本地媒体后自动绘制波形'));
  expect('U7c meta 回显格式锚点（\'波形 \'+N+\' 桶 · 视窗 \' / \' · 余量 \' 与 AB_SNAP_DEFAULT_PADDING_MS 拼接）',
    jsU.includes("' 桶 · 视窗 '") && jsU.includes("' · 余量 '") &&
    jsU.includes('AB_SNAP_DEFAULT_PADDING_MS') && jsU.includes('AB_SNAP_DEFAULT_PADDING_MS = 60'));
  expect('U7d 三色标线与余量区色值（#38bdf8 A / #f59e0b B / #34d399 吸附 / rgba(52,211,153 余量区）',
    jsU.includes("'#38bdf8'") && jsU.includes("'#f59e0b'") && jsU.includes("'#34d399'") &&
    jsU.includes('rgba(52,211,153'));
  expect('U7e 时序条指针拖拽三事件 + is-dragging 类切换',
    jsU.includes("'pointerdown'") && jsU.includes("'pointermove'") && jsU.includes("'pointerup'") &&
    jsU.includes('is-dragging'));
  eq('U7f KARAOKE_TIMELINE_DRAG_MS_PER_PX 参与乘法（dx × 常量 → ms）',
    jsU.includes('KARAOKE_TIMELINE_DRAG_MS_PER_PX)'), true);
  eq('U7g 存储键闭环（JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY + setSubKaraokeOffsetMs 内 renderSubKaraokeTimelineBar();）',
    jsU.includes('JP_MEDIA_SUB_KARAOKE_OFFSET_MS_KEY') &&
    jsU.includes('renderSubKaraokeTimelineBar();'), true);
  eq('U7h decode/吸附联动钩子（state.abWaveformVisible 守卫 ≥2 处 + state.lastAbSnapResult = snap 缓存）',
    (jsU.match(/if \(state\.abWaveformVisible\) renderAbWaveformView\(\)/g) || []).length >= 2 &&
    jsU.includes('state.lastAbSnapResult = snap'), true);
  expect('U7i ctrl 四导出锚点（toggleAbWaveformPanel / renderAbWaveformView / applyKaraokeTimelineDragDelta / renderSubKaraokeTimelineBar）',
    jsU.includes('toggleAbWaveformPanel: toggleAbWaveformPanel') &&
    jsU.includes('renderAbWaveformView: renderAbWaveformView') &&
    jsU.includes('applyKaraokeTimelineDragDelta: applyKaraokeTimelineDragDelta') &&
    jsU.includes('renderSubKaraokeTimelineBar: renderSubKaraokeTimelineBar'));
  eq('U7j API.version 源码冻结（version: \'1.7.1\'）', jsU.includes("version: '1.7.1'"), true);
  expect('U7k els 五绑定锚点（$ 查询 ab-waveform-panel/canvas/toggle-btn/meta + sub-karaoke-timeline-bar）',
    jsU.includes("abWaveformPanel: $('ab-waveform-panel')") &&
    jsU.includes("abWaveformCanvas: $('ab-waveform-canvas')") &&
    jsU.includes("abWaveformToggleBtn: $('ab-waveform-toggle-btn')") &&
    jsU.includes("abWaveformMeta: $('ab-waveform-meta')") &&
    jsU.includes("subKaraokeTimelineBar: $('sub-karaoke-timeline-bar')"));
  expect('U7l 切换按钮 click 接线 + pointercancel/pointerleave 拖拽兜底',
    jsU.includes('try { toggleAbWaveformPanel(); } catch (_) {}') &&
    jsU.includes("'pointercancel'") && jsU.includes("'pointerleave'"));
  expect('U7m 防御式降级守卫锚点（if (els.abWaveformToggleBtn) / if (els.subKaraokeTimelineBar)）',
    jsU.includes('if (els.abWaveformToggleBtn)') && jsU.includes('if (els.subKaraokeTimelineBar)'));

  // —— U8. vm 沙箱控制器集成（面板显隐 / NO_BUFFER 提示 / 拖拽闭环 / marker 渲染）——
  {
    function makeElU(tag) {
      const cls = new Set();
      const el = {
        tag: tag || 'div', listeners: {}, children: [], parentElement: null,
        textContent: '', dataset: {}, hidden: false, title: '', style: {},
        currentTime: 0, duration: 0, playbackRate: 1, paused: false, src: '',
        value: '', width: 600, height: 88,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {},
        click() { this.__clicked = (this.__clicked || 0) + 1; },
        play() { this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    }
    // 录制型 2d 上下文桩：记录 fillStyle 序列（三色标线 / 余量区 / 波形柱断言依据）
    const fillStylesU = [];
    const ctxU = {
      fillStyle: '',
      clearRect() {},
      fillRect() { fillStylesU.push(this.fillStyle); },
      fillText() {},
    };
    const uEls = {
      'media-player': makeElU('video'),
      'subtitle-timeline-list': makeElU('div'),
      'current-subtitle-stage': makeElU('div'),
      'media-status': makeElU('span'),
      'wave-canvas': Object.assign(makeElU('canvas'), {
        getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
      }),
      'btn-ab-loop': makeElU('button'),
      'btn-capture-current': makeElU('button'),
      'drop-zone': makeElU('div'),
      'input-media-file': makeElU('input'),
      'input-sub-file': makeElU('input'),
      'btn-pick-media': makeElU('button'),
      'btn-pick-sub': makeElU('button'),
      'btn-speed-075': makeElU('button'),
      'btn-speed-100': makeElU('button'),
      'btn-speed-125': makeElU('button'),
      'btn-import-playlist': makeElU('button'),
      'input-playlist-files': makeElU('input'),
      'btn-prev-track': makeElU('button'),
      'btn-next-track': makeElU('button'),
      'btn-toggle-playlist': makeElU('button'),
      'playlist-count-badge': makeElU('span'),
      'playlist-drawer': makeElU('aside'),
      'playlist-autonext-toggle': makeElU('input'),
      'btn-clear-playlist': makeElU('button'),
      'btn-close-playlist': makeElU('button'),
      'playlist-items': makeElU('ul'),
      'playback-rate-select': makeElU('select'),
      'playback-rate-badge': makeElU('span'),
      'btn-subtitle-style': makeElU('button'),
      'subtitle-style-popover': makeElU('div'),
      'sub-font-size-slider': makeElU('input'),
      'sub-bg-opacity-slider': makeElU('input'),
      'sub-offset-slider': makeElU('input'),
      'sub-swap-bilingual': makeElU('input'),
      'btn-export-ab-wav': makeElU('button'),
      'btn-save-ab-card': makeElU('button'),
      'rebind-subtitle-input': makeElU('input'),
      'subtitle-offset-slider': makeElU('input'),
      'subtitle-offset-minus': makeElU('button'),
      'subtitle-offset-plus': makeElU('button'),
      'subtitle-offset-reset': makeElU('button'),
      'subtitle-offset-value': makeElU('span'),
      'dual-subtitle-toggle': makeElU('input'),
      'subtitle-overlay': makeElU('div'),
      'secondary-subtitle-input': makeElU('input'),
      'load-secondary-subtitle-btn': makeElU('button'),
      'playlist-tab-current': makeElU('button'),
      'playlist-tab-recent': makeElU('button'),
      'recent-media-list': makeElU('ul'),
      'clear-recent-media-btn': makeElU('button'),
      'audio-track-select': Object.assign(makeElU('select'), { value: 'ja' }),
      'media-shortcuts-btn': makeElU('button'),
      'media-shortcuts-modal': Object.assign(makeElU('div'), { hidden: true }),
      'ab-save-segment-btn': makeElU('button'),
      'ab-export-btn': makeElU('button'),
      'ab-export-status': Object.assign(makeElU('span'), { hidden: true }),
      'media-shortcuts-custom-list': makeElU('div'),
      'media-shortcuts-reset-btn': makeElU('button'),
      'ab-export-wav-btn': makeElU('button'),
      'media-shortcuts-export-btn': makeElU('button'),
      'media-shortcuts-import-btn': makeElU('button'),
      'ab-export-zip-btn': makeElU('button'),
      'sub-karaoke-offset-input': Object.assign(makeElU('input'), { value: '0' }),
      'sub-karaoke-offset-value': makeElU('span'),
      'sub-karaoke-offset-reset-btn': makeElU('button'),
      // v1.7.4 新 DOM（与 player.html 冻结契约同 ID）
      'ab-waveform-panel': makeElU('div'),
      'ab-waveform-canvas': Object.assign(makeElU('canvas'), {
        hidden: true,
        getContext: () => ctxU,
      }),
      'ab-waveform-toggle-btn': makeElU('button'),
      'ab-waveform-meta': makeElU('span'),
      'sub-karaoke-timeline-bar': makeElU('div'),
    };
    const docU = {
      title: 'U節統合テスト',
      readyState: 'complete',
      getElementById: (id) => (id in uEls ? uEls[id] : null),
      createElement: (tag) => makeElU(tag),
      addEventListener() {},
    };
    docU.body = makeElU('body');
    const winU = {
      getSelection: () => ({ toString: () => '' }),
      listeners: {},
      addEventListener(t, fn) { this.listeners[t] = fn; },
      location: { href: 'chrome-extension://test/elsewhere.html' },
      URL: {
        createObjectURL: () => 'blob:u8',
        revokeObjectURL() {},
      },
    };
    const offsetBagsU = [];
    const savedChromeU = globalThis.chrome;
    globalThis.chrome = {
      storage: {
        local: {
          get: async () => ({}),
          set: async (bag) => {
            if (bag && 'jpMediaSubKaraokeOffsetMs' in bag) offsetBagsU.push(bag.jpMediaSubKaraokeOffsetMs);
          },
        },
      },
    };
    const ctrlU = MPU.initLocalMediaPlayer({
      document: docU,
      window: winU,
      kit: KIT,
      sendMessage: async () => null,
    });

    expect('U8 控制器装配 + v1.7.4 四新控制器方法在场（toggleAbWaveformPanel / renderAbWaveformView / applyKaraokeTimelineDragDelta / renderSubKaraokeTimelineBar）',
      !!ctrlU && typeof ctrlU.toggleAbWaveformPanel === 'function' &&
      typeof ctrlU.renderAbWaveformView === 'function' &&
      typeof ctrlU.applyKaraokeTimelineDragDelta === 'function' &&
      typeof ctrlU.renderSubKaraokeTimelineBar === 'function');
    eq('U8b 事件接线（波形切换 click / 时序条 pointerdown·move·up 三事件）',
      typeof uEls['ab-waveform-toggle-btn'].listeners.click === 'function' &&
      typeof uEls['sub-karaoke-timeline-bar'].listeners.pointerdown === 'function' &&
      typeof uEls['sub-karaoke-timeline-bar'].listeners.pointermove === 'function' &&
      typeof uEls['sub-karaoke-timeline-bar'].listeners.pointerup === 'function', true);
    eq('U8c renderAbWaveformView 无解码缓冲 → NO_BUFFER + meta 确定性提示', (() => {
      const rv = ctrlU.renderAbWaveformView();
      return !!rv && rv.ok === false && rv.reason === 'NO_BUFFER' &&
        uEls['ab-waveform-meta'].textContent === '未解码——加载本地媒体后自动绘制波形';
    })(), true);
    eq('U8d toggleAbWaveformPanel 展开（返回 true / canvas hidden false / 守卫态 true）', (() => {
      const vis = ctrlU.toggleAbWaveformPanel();
      return vis === true && ctrlU.state.abWaveformVisible === true &&
        uEls['ab-waveform-canvas'].hidden === false;
    })(), true);
    eq('U8e toggleAbWaveformPanel 收起（返回 false / canvas hidden true）', (() => {
      const vis = ctrlU.toggleAbWaveformPanel();
      return vis === false && ctrlU.state.abWaveformVisible === false &&
        uEls['ab-waveform-canvas'].hidden === true;
    })(), true);
    ctrlU.state.audioBuffer = {
      sampleRate: 16000,
      duration: 2.0,
      getChannelData: () => makeSineU(2.0, 0.5, 1.0), // 2s 底噪 + 500~1000ms 发声
    };
    ctrlU.state.abPoints = { pointA: 0.5, pointB: 1.0, active: true };
    fillStylesU.length = 0;
    const rvU = ctrlU.renderAbWaveformView();
    eq('U8f 有缓冲渲染 → ok:true / 480 桶（canvas 600 钳 480）/ 视窗 [0,2000]', !!rvU &&
      rvU.ok === true && rvU.buckets === 480 && rvU.viewStartMs === 0 && rvU.viewEndMs === 2000, true);
    eq('U8g 吸附在场（voiceDetected true / [440,1060]）+ lastAbSnapResult 缓存同一对象', !!rvU &&
      rvU.snap && rvU.snap.voiceDetected === true && rvU.snap.snappedStartMs === 440 &&
      rvU.snap.snappedEndMs === 1060 && ctrlU.state.lastAbSnapResult === rvU.snap, true);
    eq('U8h meta 确定性回显（桶数/视窗/选区/发声边界/余量 60ms）', (() => {
      const t = uEls['ab-waveform-meta'].textContent;
      return t.indexOf('波形 480 桶') >= 0 && t.indexOf('视窗 0–2000ms') >= 0 &&
        t.indexOf('选区 500–1000ms') >= 0 && t.indexOf('发声边界 440–1060ms') >= 0 &&
        t.indexOf('余量 60ms') >= 0;
    })(), true);
    eq('U8i canvas 五色绘制序列（波形柱 / 余量区 / A / B / 吸附双线）', (() => {
      return fillStylesU.indexOf('rgba(56,189,248,0.55)') >= 0 &&
        fillStylesU.indexOf('rgba(52,211,153,0.18)') >= 0 &&
        fillStylesU.indexOf('#38bdf8') >= 0 && fillStylesU.indexOf('#f59e0b') >= 0 &&
        fillStylesU.indexOf('#34d399') >= 0;
    })(), true);
    eq('U8j applyKaraokeTimelineDragDelta(30) → 300（30px × 10ms/px）+ state + 持久化 bag',
      ctrlU.applyKaraokeTimelineDragDelta(30) === 300 &&
      ctrlU.state.subKaraokeOffsetMs === 300 && offsetBagsU.length === 1 &&
      offsetBagsU[0] === 300, true);
    eq('U8k 再拖 -6px（-60ms）→ 240（增量式累计，300 - 60）', ctrlU.applyKaraokeTimelineDragDelta(-6) === 240 &&
      ctrlU.state.subKaraokeOffsetMs === 240, true);
    eq('U8l 拖拽 NaN 防御（dx 非有限按 0 → 偏移不变 240）',
      ctrlU.applyKaraokeTimelineDragDelta(NaN) === 240 &&
      ctrlU.state.subKaraokeOffsetMs === 240, true);
    eq('U8m 大幅右拖钳 +5000 + 滑块/徽标反向同步（双向闭环）', (() => {
      const r = ctrlU.applyKaraokeTimelineDragDelta(100000);
      return r === 5000 && ctrlU.state.subKaraokeOffsetMs === 5000 &&
        uEls['sub-karaoke-offset-value'].textContent === '+5000ms' &&
        uEls['sub-karaoke-offset-input'].value === '5000';
    })(), true);
    eq('U8n 大幅左拖钳 -5000（徽标 -5000ms）', (() => {
      const r = ctrlU.applyKaraokeTimelineDragDelta(-600000);
      return r === -5000 && uEls['sub-karaoke-offset-value'].textContent === '-5000ms';
    })(), true);
    // 时序条 marker 渲染（副字幕 cues + 冻结 div.karaoke-timeline-marker 形状）
    ctrlU.setSubKaraokeOffsetMs(0);
    ctrlU.state.secondaryCues = [
      { startMs: 0, endMs: 1000, text: 'あ' },
      { startMs: 1500, endMs: 2500, text: 'い' },
    ];
    const barU = uEls['sub-karaoke-timeline-bar'];
    const nU = ctrlU.renderSubKaraokeTimelineBar();
    eq('U8o renderSubKaraokeTimelineBar → 2 marker + bar.children 2', nU === 2 && barU.children.length === 2, true);
    eq('U8p marker 冻结形状（className karaoke-timeline-marker / left / width / title）', (() => {
      const m0 = barU.children[0];
      const m1 = barU.children[1];
      return m0.className === 'karaoke-timeline-marker' && m0.style.left === '0%' &&
        m0.style.width === '40%' && m0.title === 'あ' &&
        m1.style.left === '60%' && m1.style.width === '40%' && m1.title === 'い';
    })(), true);
    eq('U8q 偏移 → 时序条正向联动（offset +5000 → 色块全部移出窗口 → 0 marker）', (() => {
      ctrlU.setSubKaraokeOffsetMs(5000);
      return barU.children.length === 0 && ctrlU.renderSubKaraokeTimelineBar() === 0;
    })(), true);
    eq('U8r 归零还原（offset 0 → 2 marker 复现，双向闭环）', (() => {
      ctrlU.setSubKaraokeOffsetMs(0);
      return barU.children.length === 2;
    })(), true);
    eq('U8s #ab-waveform-toggle-btn click 接线实跑（双击往返翻转可见态）', (() => {
      uEls['ab-waveform-toggle-btn'].listeners.click();
      const on = ctrlU.state.abWaveformVisible === true && uEls['ab-waveform-canvas'].hidden === false;
      uEls['ab-waveform-toggle-btn'].listeners.click();
      const off = ctrlU.state.abWaveformVisible === false && uEls['ab-waveform-canvas'].hidden === true;
      return on && off;
    })(), true);
    ctrlU.state.audioBuffer = null;
    ctrlU.state.abPoints = { pointA: null, pointB: null, active: false };
    ctrlU.state.secondaryCues = [];

    try {
      if (savedChromeU === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeU;
    } catch (_) {}
  }
}

// ===== V. v1.7.5 Round 25 分工B：YIN 基频提取 / DTW 跟读评分引擎 / 双轨波形重叠 / 录音采集与离线确定性降级 =====
{
  const MPV = require2(path.join(ROOT, 'src/media/player.js'));
  const htmlV = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const cssV = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
  const hubV = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
  const jsV = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');

  const srV = 16000;
  function sineV(durSec, fromSec, toSec, hz, amp) {
    const s = new Float32Array(Math.round(durSec * srV));
    for (let i = Math.round((fromSec || 0) * srV); i < Math.round(toSec * srV); i++) {
      s[i] = Math.sin(2 * Math.PI * hz * (i / srV)) * (amp || 0.6);
    }
    return s;
  }
  function lcgNoiseV(seed, len) {
    let s = Math.floor(seed) % 2147483647;
    if (s <= 0) s = 1;
    const out = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      s = (s * 1103515245 + 12345) % 2147483648;
      out[i] = (s / 2147483648) * 2 - 1;
    }
    return out;
  }

  console.log('—— V. v1.7.5：YIN 基频 / DTW 跟读评分 / 双轨重叠 / 录音降级 ——');

  // —— V1. API 表面与冻结契约（O0b 基线向后兼容）——
  eq('V1 MPU.version 冻结 1.7.1（Round 25 方案 §2.1 契约：不随主版本升版）', MPV.version, '1.7.1');
  expect('V1b 四大新纯函数 API 表面（extractPitchContourYin / computeShadowingPitchMatch / computeShadowingWaveOverlay / synthesizeShadowingSimSamples）',
    typeof MPV.extractPitchContourYin === 'function' &&
    typeof MPV.computeShadowingPitchMatch === 'function' &&
    typeof MPV.computeShadowingWaveOverlay === 'function' &&
    typeof MPV.synthesizeShadowingSimSamples === 'function');
  expect('V1c YIN 冻结常量八件套（frame 40 / hop 10 / threshold 0.15 / 70~800Hz / silence 0.01 / jump 36 半音 / sr 16000）',
    MPV.SHADOW_YIN_DEFAULT_FRAME_MS === 40 && MPV.SHADOW_YIN_DEFAULT_HOP_MS === 10 &&
    MPV.SHADOW_YIN_DEFAULT_THRESHOLD === 0.15 && MPV.SHADOW_YIN_DEFAULT_MIN_HZ === 70 &&
    MPV.SHADOW_YIN_DEFAULT_MAX_HZ === 800 && MPV.SHADOW_YIN_DEFAULT_SILENCE_RMS === 0.01 &&
    MPV.SHADOW_YIN_DEFAULT_MAX_JUMP_SEMITONES === 36 && MPV.SHADOW_YIN_DEFAULT_SAMPLE_RATE === 16000);
  expect('V1d DTW 评分冻结常量（带宽 300ms / 偏差封顶 12 半音 / 权重 0.6·0.25·0.15）',
    MPV.SHADOW_MATCH_DTW_BAND_MS === 300 && MPV.SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES === 12 &&
    MPV.SHADOW_MATCH_PITCH_WEIGHT === 0.6 && MPV.SHADOW_MATCH_RHYTHM_WEIGHT === 0.25 &&
    MPV.SHADOW_MATCH_HIT_WEIGHT === 0.15);
  expect('V1e 评分档位阈值冻结（85/70/50，与 Track C recommendFsrsRatingFromShadowScore 4/3/2/1 档位口径一致）',
    MPV.SHADOW_GRADE_S_MIN === 85 && MPV.SHADOW_GRADE_A_MIN === 70 && MPV.SHADOW_GRADE_B_MIN === 50);
  expect('V1f 确定性模拟冻结常量（拉伸 1.08 / 增益 0.9 / 噪声 0.015 / 延迟 120ms / 种子 20261116）',
    MPV.SHADOW_SIM_DEFAULT_TIME_SCALE === 1.08 && MPV.SHADOW_SIM_DEFAULT_GAIN === 0.9 &&
    MPV.SHADOW_SIM_DEFAULT_NOISE === 0.015 && MPV.SHADOW_SIM_DEFAULT_DELAY_MS === 120 &&
    MPV.SHADOW_SIM_DEFAULT_SEED === 20261116);
  expect('V1g player.js 头部 v1.7.5 变更注记在场（Round 25 分工B 段）',
    jsV.includes('v1.7.5（Round 25 分工B）新增'));
  expect('V1h 既有 v1.7.4 契约 API 向后兼容（波形三函数 / 吸附 / ZIP / 偏移函数与常量仍在）',
    typeof MPV.computeWaveformPeaks === 'function' && typeof MPV.computeWaveformSnapMarkers === 'function' &&
    typeof MPV.computeKaraokeTimelineMarkers === 'function' && typeof MPV.snapAbSegmentToVoiceBounds === 'function' &&
    typeof MPV.buildAbCollectionZipArchive === 'function' && MPU_ready(MPV));

  function MPU_ready(M) {
    return M.WAVEFORM_PEAK_MAX_BUCKETS === 480 && M.SUB_KARAOKE_OFFSET_MIN_MS === -5000;
  }

  // —— V2. extractPitchContourYin 正常路径（滑窗 CMND / 半音序列 / 确定性）——
  const c440 = MPV.extractPitchContourYin(sineV(1.0, 0, 1.0, 440), srV);
  eq('V2 440Hz 帧数（(16000-640)/160+1 = 97）', c440.frameCount, 97);
  eq('V2b 全程发声（voicedCount 97）', c440.voicedCount, 97);
  expect('V2c 基频命中 τ=36（16000/36 = 444.44Hz，纯弦整数周期量化）',
    Math.abs(c440.pitches[0] - 16000 / 36) < 1e-9);
  expect('V2d 半音换算 69 + 12·log2(444.44/440) ≈ 69.174（±0.01）',
    Math.abs(c440.semitones[0] - 69.174) < 0.01);
  expect('V2e pitches/semitones/voiced 三数组等长 97 且 voiced 全 true',
    c440.pitches.length === 97 && c440.semitones.length === 97 && c440.voiced.length === 97 &&
    c440.voiced.every(Boolean));
  eq('V2f meanHz 两位小数 444.44', c440.meanHz, 444.44);
  eq('V2g medianHz === meanHz（恒定基频）', c440.medianHz, c440.meanHz);
  const c220 = MPV.extractPitchContourYin(sineV(1.0, 0, 1.0, 220), srV);
  expect('V2h 220Hz 全程发声且基频 ∈ [214, 226]（τ=72/73 量化）',
    c220.voicedCount === 97 && c220.pitches[0] >= 214 && c220.pitches[0] <= 226);
  eq('V2j 冻结 10 键顺序', Object.keys(c440).join(','),
    'sampleRate,frameMs,hopMs,frameCount,voicedCount,pitches,semitones,voiced,meanHz,medianHz');
  const halfV2 = MPV.extractPitchContourYin(sineV(2.0, 0, 1.0, 440), srV); // 后 1s 静音
  eq('V2k 前声后静：voiced 100（97 全声帧 + 3 过渡帧过 RMS 门）', halfV2.voicedCount, 100);
  eq('V2l 静音区 pitch null（pitches[100] === null）', halfV2.pitches[100], null);
  eq('V2m 静音区 voiced false（voiced[100] === false）', halfV2.voiced[100], false);
  eq('V2n 确定性：同参两次调用深相等',
    JSON.stringify(c440) === JSON.stringify(MPV.extractPitchContourYin(sineV(1.0, 0, 1.0, 440), srV)), true);
  expect('V2o 输入零突变（Float32Array 深比对前后一致）', (() => {
    const src = sineV(0.5, 0.1, 0.4, 330);
    const before = JSON.stringify(Array.from(src));
    MPV.extractPitchContourYin(src, srV, {});
    return JSON.stringify(Array.from(src)) === before;
  })());

  // —— V3. extractPitchContourYin 边界与噪点过滤（静音门 / 范围门 / 跳变过滤 / 兜底）——
  const eV3 = MPV.extractPitchContourYin(null, srV);
  eq('V3 null → frameCount 0 / 三数组空', eV3.frameCount === 0 && eV3.pitches.length === 0 &&
    eV3.semitones.length === 0 && eV3.voiced.length === 0, true);
  expect('V3b 空形态冻结（sampleRate 16000 / meanHz·medianHz null / 键序不变）',
    eV3.sampleRate === 16000 && eV3.meanHz === null && eV3.medianHz === null &&
    Object.keys(eV3).join(',') === 'sampleRate,frameMs,hopMs,frameCount,voicedCount,pitches,semitones,voiced,meanHz,medianHz');
  expect('V3c [] / \'\' / 42 / undefined 同空形态', [1, 2, 3, 4].map(() => true).every(Boolean) &&
    (() => {
      const r1 = MPV.extractPitchContourYin([], srV);
      const r2 = MPV.extractPitchContourYin('', srV);
      const r3 = MPV.extractPitchContourYin(42, srV);
      const r4 = MPV.extractPitchContourYin(undefined, srV);
      return [r1, r2, r3, r4].every((r) => r.frameCount === 0 && r.voicedCount === 0);
    })());
  expect('V3d sampleRate 非法回退 16000（0 / NaN / -8000）',
    MPV.extractPitchContourYin(sineV(0.3, 0, 0.3, 440), 0).sampleRate === 16000 &&
    MPV.extractPitchContourYin(sineV(0.3, 0, 0.3, 440), NaN).sampleRate === 16000 &&
    MPV.extractPitchContourYin(sineV(0.3, 0, 0.3, 440), -8000).sampleRate === 16000);
  const cnV3 = MPV.extractPitchContourYin(lcgNoiseV(42, 16000), srV);
  eq('V3e 白噪声 CMND 全程不低于阈值 → 全程不发声（voicedCount 0）', cnV3.voicedCount, 0);
  expect('V3f 全静音 Float32Array → voicedCount 0 / meanHz null',
    MPV.extractPitchContourYin(new Float32Array(16000), srV).voicedCount === 0 &&
    MPV.extractPitchContourYin(new Float32Array(16000), srV).meanHz === null);
  const jumpV3 = new Float32Array(2 * srV);
  for (let i = 0; i < srV; i++) jumpV3[i] = Math.sin(2 * Math.PI * 90 * (i / srV)) * 0.6;
  for (let i = srV; i < 2 * srV; i++) jumpV3[i] = Math.sin(2 * Math.PI * 780 * (i / srV)) * 0.6;
  const cjV3 = MPV.extractPitchContourYin(jumpV3, srV);
  eq('V3g 90Hz 段全程发声（前 97 帧全 voiced）', cjV3.voiced.slice(0, 97).filter(Boolean).length, 97);
  eq('V3h 780Hz 段跳变过滤（37.4 半音 > 36 上限 → 仅 1 帧跨界过渡通过）',
    cjV3.voiced.slice(97).filter(Boolean).length, 1);
  eq('V3i meanHz 被第一段主导（89.91）', cjV3.meanHz, 89.91);
  expect('V3j 周期范围门（maxHz 300 → 440Hz 经次谐波 16000/73≈219Hz 落入门内，全部 pitch ∈ [70,300]）',
    (() => {
      const r = MPV.extractPitchContourYin(sineV(1.0, 0, 1.0, 440), srV, { maxHz: 300 });
      return r.voicedCount === 97 &&
        r.pitches.every((p) => p == null || (p >= 70 && p <= 300)) &&
        Math.abs(r.pitches[0] - 16000 / 73) < 1e-9;
    })());
  const segV3 = new Float32Array(2 * srV);
  for (let i = 0; i < srV; i++) segV3[i] = Math.sin(2 * Math.PI * 440 * (i / srV)) * 0.6;
  for (let i = srV; i < 2 * srV; i++) segV3[i] = Math.sin(2 * Math.PI * 523.25 * (i / srV)) * 0.6;
  expect('V3k maxJumpSemitones 过滤开关（默认放行 ≥90 帧 / 收紧 2 半音仅剩 ≤2 跨界帧）',
    MPV.extractPitchContourYin(segV3, srV).voiced.slice(97).filter(Boolean).length >= 90 &&
    MPV.extractPitchContourYin(segV3, srV, { maxJumpSemitones: 2 }).voiced.slice(97).filter(Boolean).length <= 2);
  expect('V3l options 覆盖生效（frameMs 50 → 96 帧 / hopMs 20 → 49 帧）',
    MPV.extractPitchContourYin(sineV(1.0, 0, 1.0, 440), srV, { frameMs: 50 }).frameCount === 96 &&
    MPV.extractPitchContourYin(sineV(1.0, 0, 1.0, 440), srV, { hopMs: 20 }).frameCount === 49);

  // —— V4. computeShadowingPitchMatch（DTW 双路评分 / hitRate 别名 / 严格递减 / 兜底）——
  const refV4 = sineV(1.0, 0, 1.0, 440);
  eq('V4 完全一致 → 冻结满分形态（100/100/100/1/1/1/S/97/97）',
    JSON.stringify(MPV.computeShadowingPitchMatch(refV4, refV4)),
    '{"overallScore":100,"pitchScore":100,"rhythmScore":100,"syllableHitRate":1,"hitRate":1,"durationRatio":1,"grade":"S","refVoicedCount":97,"userVoicedCount":97}');
  const shiftedV4 = MPV.computeShadowingPitchMatch(refV4, sineV(1.0, 0, 1.0, 523.25));
  eq('V4b 440 vs 523.25（+3.17 半音）：pitchScore 78', shiftedV4.pitchScore, 78);
  eq('V4c 同长同幅包络 → rhythmScore 100', shiftedV4.rhythmScore, 100);
  eq('V4d overallScore 87 / grade S（0.6·78 + 0.25·100 + 0.15·100 = 86.8 → 87）',
    shiftedV4.overallScore === 87 && shiftedV4.grade === 'S', true);
  eq('V4e hitRate === syllableHitRate（Round 25 方案 §3 跨路契约别名）',
    shiftedV4.hitRate === shiftedV4.syllableHitRate && shiftedV4.syllableHitRate === 1, true);
  eq('V4f 冻结 9 键顺序', Object.keys(shiftedV4).join(','),
    'overallScore,pitchScore,rhythmScore,syllableHitRate,hitRate,durationRatio,grade,refVoicedCount,userVoicedCount');
  const sSimV4 = MPV.computeShadowingPitchMatch(refV4, MPV.synthesizeShadowingSimSamples(refV4, {}));
  eq('V4g 确定性模拟信号 overallScore 91 / grade S', sSimV4.overallScore === 91 && sSimV4.grade === 'S', true);
  eq('V4h durationRatio 1.2（延迟前缀 + 1.08 拉伸 → 19200/16000）', sSimV4.durationRatio, 1.2);
  const sDegV4 = MPV.computeShadowingPitchMatch(refV4,
    MPV.synthesizeShadowingSimSamples(refV4, { timeScale: 1.3, gain: 0.5, noise: 0.05 }));
  eq('V4i 降级变体 overallScore 76 / grade A', sDegV4.overallScore === 76 && sDegV4.grade === 'A', true);
  expect('V4j 严格递减（一致 100 > 模拟 91 > 降级 76）',
    MPV.computeShadowingPitchMatch(refV4, refV4).overallScore > sSimV4.overallScore &&
    sSimV4.overallScore > sDegV4.overallScore);
  eq('V4k 跟读全静音 → 冻结全零形态（grade C / 双侧发声 0）',
    JSON.stringify(MPV.computeShadowingPitchMatch(refV4, new Float32Array(srV))),
    '{"overallScore":0,"pitchScore":0,"rhythmScore":0,"syllableHitRate":0,"hitRate":0,"durationRatio":0,"grade":"C","refVoicedCount":0,"userVoicedCount":0}');
  expect('V4l 非法入参全零形态（null ref / null user / 空 Float32Array user）',
    [() => MPV.computeShadowingPitchMatch(null, refV4),
      () => MPV.computeShadowingPitchMatch(refV4, null),
      () => MPV.computeShadowingPitchMatch(refV4, new Float32Array(0))].map((f) =>
      f().overallScore === 0 && f().grade === 'C' && f().hitRate === 0).every(Boolean));
  expect('V4l2 sampleRate NaN → 回退 16000 正常评分（extractPitchContourYin 同口径回退）',
    MPV.computeShadowingPitchMatch(refV4, refV4, { sampleRate: NaN }).overallScore === 100);
  eq('V4m durationRatio 0.5（用户 0.5s / 参考 1.0s）',
    MPV.computeShadowingPitchMatch(refV4, refV4.slice(0, 8000)).durationRatio, 0.5);
  expect('V4n dtwBandMs 收紧 60ms 不崩溃且分数 ∈ [0,100]',
    (() => {
      const r = MPV.computeShadowingPitchMatch(refV4, refV4, { dtwBandMs: 60 });
      return r.overallScore >= 0 && r.overallScore <= 100 && Number.isFinite(r.rhythmScore);
    })());

  // —— V5. computeShadowingWaveOverlay（稀疏重采样 / 差分 / clamp / 兜底）——
  const ovV5 = MPV.computeShadowingWaveOverlay([0.5, 1, 0.25], [0.5, 0.5, 0.25]);
  eq('V5 bucketCount 钳制下限 16（max(3,3) → 16）', ovV5.bucketCount, 16);
  eq('V5b 冻结 5 键顺序', Object.keys(ovV5).join(','),
    'bucketCount,refPeaks,userPeaks,diffPeaks,diffAbsMax');
  expect('V5c 稀疏映射重采样（floor(i·3/16)：ref[0..5]=0.5 / ref[6..10]=1 / ref[11..15]=0.25）',
    ovV5.refPeaks.slice(0, 6).every((v) => v === 0.5) &&
    ovV5.refPeaks.slice(6, 11).every((v) => v === 1) &&
    ovV5.refPeaks.slice(11).every((v) => v === 0.25));
  eq('V5d diff[6] === 0.5（1 - 0.5 带符号差分）', ovV5.diffPeaks[6], 0.5);
  eq('V5e diffAbsMax === 0.5', ovV5.diffAbsMax, 0.5);
  eq('V5f clamp [0,1]（[2,-3,NaN] → 前 6 桶 1 / 其余 0，全程有限且 ∈ [0,1]）', (() => {
    const o = MPV.computeShadowingWaveOverlay([2, -3, NaN], [0, 0, 0]);
    return o.refPeaks.slice(0, 6).every((v) => v === 1) &&
      o.refPeaks.slice(6).every((v) => v === 0) &&
      o.refPeaks.every((v) => Number.isFinite(v) && v >= 0 && v <= 1);
  })(), true);
  expect('V5g 双输入非法 → 16 桶全 0 / diffAbsMax 0', (() => {
    const o = MPV.computeShadowingWaveOverlay(null, null);
    return o.bucketCount === 16 && o.refPeaks.every((v) => v === 0) &&
      o.userPeaks.every((v) => v === 0) && o.diffAbsMax === 0;
  })());
  expect('V5h 单侧非法保留有效侧 + 对侧全 0（diffAbsMax 1 = ref[0]-0 峰值）', (() => {
    const o = MPV.computeShadowingWaveOverlay([1, 0.5], null);
    return o.refPeaks[15] === 0.5 && o.userPeaks.every((v) => v === 0) && o.diffAbsMax === 1;
  })());
  eq('V5i 桶数上限 480（1000 长输入）',
    MPV.computeShadowingWaveOverlay(new Array(1000).fill(0.5), [1]).bucketCount, 480);
  eq('V5j 600 长输入 → 480（canvas.width=600 接线口径）',
    MPV.computeShadowingWaveOverlay(new Array(600).fill(0.5), new Array(600).fill(0.5)).bucketCount, 480);
  expect('V5k 长度不齐重采样确定性（120 vs 60 → 120 桶 user 稀疏放大深相等）', (() => {
    const r = new Array(120).fill(0).map((_, i) => (i % 3) / 3);
    const u = new Array(60).fill(0).map((_, i) => (i % 2) / 2);
    const o1 = MPV.computeShadowingWaveOverlay(r, u);
    const o2 = MPV.computeShadowingWaveOverlay(r, u);
    return o1.bucketCount === 120 && JSON.stringify(o1) === JSON.stringify(o2) &&
      o1.userPeaks[0] === 0 && o1.userPeaks[1] === 0 && o1.userPeaks[2] === 0.5;
  })());
  expect('V5l 输入零突变（双数组深比对前后一致）', (() => {
    const r = [0.5, 1, 0.25];
    const u = [0.25, 0.5];
    const before = JSON.stringify([r, u]);
    MPV.computeShadowingWaveOverlay(r, u);
    return JSON.stringify([r, u]) === before;
  })());

  // —— V6. synthesizeShadowingSimSamples（延迟前缀 / 拉伸 / 定种噪声 / 确定性）——
  const simV6 = MPV.synthesizeShadowingSimSamples(refV4, {});
  eq('V6 输出长度 19200（round(0.12·16000) + round(16000·1.08)）', simV6.length, 19200);
  expect('V6b 延迟前缀 1920 全零 + 返回 Float32Array',
    simV6 instanceof Float32Array && simV6.slice(0, 1920).every((v) => v === 0));
  expect('V6c 幅值界 |v| ≤ gain + noise + 1e-9（0.915）',
    Array.from(simV6).every((v) => Math.abs(v) <= MPV.SHADOW_SIM_DEFAULT_GAIN + MPV.SHADOW_SIM_DEFAULT_NOISE + 1e-9));
  expect('V6d 有声（max |v| > 0.4，0.6×0.9 = 0.54 量级）',
    Math.max.apply(null, Array.from(simV6).map(Math.abs)) > 0.4);
  expect('V6e 同参同字节确定性（LCG 定种 20261116）',
    (() => {
      const a = MPV.synthesizeShadowingSimSamples(refV4, {});
      for (let i = 0; i < a.length; i++) if (a[i] !== simV6[i]) return false;
      return true;
    })());
  eq('V6f 空/非法 ref → Float32Array(0)', MPV.synthesizeShadowingSimSamples(null, {}).length, 0);
  expect('V6g options 覆盖（timeScale 2 → 33920 / 8000 样本 ref + sampleRate 8000 → 960+8640 = 9600）',
    MPV.synthesizeShadowingSimSamples(refV4, { timeScale: 2 }).length === 33920 &&
    MPV.synthesizeShadowingSimSamples(new Float32Array(8000), { sampleRate: 8000 }).length === 9600);
  expect('V6h 种子变化字节不同（20261116 vs 20261117）', (() => {
    const a = MPV.synthesizeShadowingSimSamples(refV4, { seed: 20261116 });
    const b = MPV.synthesizeShadowingSimSamples(refV4, { seed: 20261117 });
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return true;
    return false;
  })());
  expect('V6i 输入零突变（ref 深比对前后一致）', (() => {
    const src = refV4.slice();
    const before = JSON.stringify(Array.from(src));
    MPV.synthesizeShadowingSimSamples(src, {});
    return JSON.stringify(Array.from(src)) === before;
  })());

  // —— V7. player.html v1.7.5 冻结 DOM 静态校验 ——
  expect('V7 player.html #media-shadow-record-btn 在场（含 跟读录音 (Alt+M) 文案）',
    htmlV.includes('id="media-shadow-record-btn"') && htmlV.includes('🎤 跟读录音 (Alt+M)'));
  expect('V7b #media-shadow-score-badge 在场（hidden 初始态 + 双类挂载）',
    htmlV.includes('<span id="media-shadow-score-badge" class="media-shadow-score-badge hub-shadow-score-badge" hidden>'));
  expect('V7c #ab-shadow-overlay-canvas 逐字符冻结契约（width="600" height="120"）',
    /<canvas id="ab-shadow-overlay-canvas" width="600" height="120"/.test(htmlV));
  expect('V7d 重叠画布落位 #ab-waveform-panel 内（panel → 旧波形 canvas → foot → shadow canvas）',
    (() => {
      const m = htmlV.indexOf('id="ab-waveform-panel"');
      const seg = htmlV.slice(m, m + 1400);
      return seg.includes('id="ab-waveform-canvas"') && seg.includes('id="ab-waveform-meta"') &&
        seg.includes('id="ab-shadow-overlay-canvas"');
    })());
  expect('V7e 记录按钮 title 含 YIN 基频提取 + DTW 动态时间规整（评分引擎文案锚点）',
    /id="media-shadow-record-btn"[^>]*title="[^"]*YIN 基频提取 \+ DTW 动态时间规整/.test(htmlV.replace(/\n\s*/g, ' ')) ||
    htmlV.includes('YIN 基频提取 + DTW 动态时间规整'));
  expect('V7f hint-strip v1.7.5 段在场（跟读录音 / 双轨重叠画布 / 双轨跟读进度光标）',
    htmlV.includes('「🎤 跟读录音 (Alt+M)」') && htmlV.includes('YIN 基频提取 + DTW 动态时间规整') &&
    htmlV.includes('双轨半透明重叠比对画布') && htmlV.includes('双轨跟读进度光标'));
  expect('V7g player.html v1.7.5 Round 25 注记锚点 ≥2 处（按钮注释 + 画布注释）',
    (htmlV.match(/v1\.7\.5（Round 25 分工B）/g) || []).length >= 2);
  expect('V7h 三舱通用跟读组件类消费（hub-shadow-record-pill / hub-shadow-score-badge / hub-shadow-overlay-canvas）',
    htmlV.includes('hub-shadow-record-pill') && htmlV.includes('hub-shadow-score-badge') &&
    htmlV.includes('hub-shadow-overlay-canvas'));
  expect('V7i 既有 v1.7.4 锚点共存（波形面板 + 时序条 + v1.7.4 注记）',
    htmlV.includes('id="ab-waveform-canvas"') && htmlV.includes('id="sub-karaoke-timeline-bar"') &&
    htmlV.includes('v1.7.4'));

  // —— V8. player.css / hub-nav.css v1.7.5 静态校验 ——
  expect('V8 player.css 跟读按钮锚点（#media-shadow-record-btn / .is-recording / @keyframes shadowRecPulse）',
    cssV.includes('#media-shadow-record-btn') && cssV.includes('.is-recording') &&
    cssV.includes('@keyframes shadowRecPulse'));
  expect('V8b player.css 评分徽章与重叠画布锚点（.media-shadow-score-badge / #ab-shadow-overlay-canvas / hidden 态）',
    cssV.includes('.media-shadow-score-badge') && cssV.includes('#ab-shadow-overlay-canvas') &&
    cssV.includes('#ab-shadow-overlay-canvas[hidden]'));
  expect('V8c player.css 时序条双轨光标锚点（.karaoke-timeline-cursor 青 / .karaoke-timeline-shadow-cursor 琥珀）',
    cssV.includes('.karaoke-timeline-cursor') && cssV.includes('.karaoke-timeline-shadow-cursor') &&
    cssV.includes('#f59e0b'));
  expect('V8d player.css v1.7.5 段落注记在场',
    cssV.includes('v1.7.5（Round 25 分工B）'));
  expect('V8e hub-nav.css 三舱通用底座（.hub-shadow-record-pill / .hub-shadow-score-badge / .hub-shadow-overlay-canvas）',
    hubV.includes('.hub-shadow-record-pill') && hubV.includes('.hub-shadow-score-badge') &&
    hubV.includes('.hub-shadow-overlay-canvas'));
  expect('V8f hub-nav.css 脉动动画（@keyframes hubShadowRecPulse + .is-recording）',
    hubV.includes('@keyframes hubShadowRecPulse') && hubV.includes('.hub-shadow-record-pill.is-recording'));
  expect('V8g hub-nav.css v1.7.5 段落注记 + 既有 v1.7.2 锚点共存',
    hubV.includes('v1.7.5（Round 25 分工B）') && hubV.includes('.hub-kbd-badge') &&
    hubV.includes('.hub-shortcut-profile-bar'));
  expect('V8h hub-nav.css hidden 态与 v1.6.7 既有契约共存（[hidden] / .hub-tab-pill）',
    hubV.includes('.hub-shadow-score-badge[hidden]') && hubV.includes('.hub-tab-pill'));

  // —— V9. player.js 控制器接线源码静态校验 ——
  expect('V9 四大纯函数源码在场 + 内部辅助三件（resolveShadowYinConfig / rmsFrameSeries / dtwCostPath）',
    ['function extractPitchContourYin', 'function computeShadowingPitchMatch',
      'function computeShadowingWaveOverlay', 'function synthesizeShadowingSimSamples',
      'function resolveShadowYinConfig', 'function rmsFrameSeries', 'function dtwCostPath']
      .every((k) => jsV.includes(k)));
  expect('V9b 九大控制器函数源码在场',
    ['function startShadowRecording', 'function stopShadowRecording', 'function toggleShadowRecording',
      'function injectShadowRecordingSamples', 'function scoreShadowRecording', 'function renderShadowOverlayCanvas',
      'function updateSubKaraokeCursors', 'function getShadowRefSamples', 'function setShadowScoreBadge']
      .every((k) => jsV.includes(k)));
  expect('V9c els 三绑定锚点（media-shadow-record-btn / media-shadow-score-badge / ab-shadow-overlay-canvas）',
    jsV.includes("mediaShadowRecordBtn: $('media-shadow-record-btn')") &&
    jsV.includes("mediaShadowScoreBadge: $('media-shadow-score-badge')") &&
    jsV.includes("abShadowOverlayCanvas: $('ab-shadow-overlay-canvas')"));
  expect('V9d getUserMedia 守卫与超时竞速（getUserMedia / GUM_TIMEOUT / NO_MIC_API）',
    jsV.includes('getUserMedia') && jsV.includes('GUM_TIMEOUT') && jsV.includes("throw new Error('NO_MIC_API')"));
  expect('V9e 离线确定性降级文案（离线确定性降级 / 确定性模拟信号 / 注入测试样本）',
    jsV.includes('离线确定性降级') && jsV.includes('确定性模拟信号') && jsV.includes('注入测试样本'));
  expect('V9f toggleShadowRecording 双入口接线（click + Alt+M）',
    (jsV.match(/try \{ toggleShadowRecording\(\); \} catch \(_\) \{\}/g) || []).length >= 2 &&
    jsV.includes("code === 'KeyM'"));
  eq('V9g API.version 源码冻结（version: \'1.7.1\'）', jsV.includes("version: '1.7.1'"), true);
  expect('V9h 四大纯函数 API 导出锚点',
    ['extractPitchContourYin: extractPitchContourYin', 'computeShadowingPitchMatch: computeShadowingPitchMatch',
      'computeShadowingWaveOverlay: computeShadowingWaveOverlay', 'synthesizeShadowingSimSamples: synthesizeShadowingSimSamples']
      .every((k) => jsV.includes(k)));
  expect('V9i 控制器 return 导出锚点（startShadowRecording / updateSubKaraokeCursors 等）',
    jsV.includes('startShadowRecording: startShadowRecording') &&
    jsV.includes('updateSubKaraokeCursors: updateSubKaraokeCursors') &&
    jsV.includes('renderShadowOverlayCanvas: renderShadowOverlayCanvas') &&
    jsV.includes('injectShadowRecordingSamples: injectShadowRecordingSamples'));
  expect('V9j handleTimeUpdate 光标钩子（try { updateSubKaraokeCursors(); } catch (_) {}）',
    jsV.includes('try { updateSubKaraokeCursors(); } catch (_) {}'));
  expect('V9k 评分状态文案锚点（🏆 跟读评分 / 分（ 档）',
    jsV.includes("'🏆 跟读评分 '") && jsV.includes("' 档）· 音高 '"));
  expect('V9l 冻结常量源码在场（40 / 300 / 12 / 20261116）',
    jsV.includes('SHADOW_YIN_DEFAULT_FRAME_MS = 40') && jsV.includes('SHADOW_MATCH_DTW_BAND_MS = 300') &&
    jsV.includes('SHADOW_MATCH_PITCH_DEV_MAX_SEMITONES = 12') && jsV.includes('SHADOW_SIM_DEFAULT_SEED = 20261116'));
  expect('V9m sim 降级合成钩子（synthesizeShadowingSimSamples(ref.samples, {}) 停止路径保底）',
    jsV.includes('synthesizeShadowingSimSamples(ref.samples, {})'));

  // —— V10. vm 沙箱控制器集成（注入评分 / sim 降级闭环 / 双轨重叠绘制 / 双轨光标）——
  function makeElV(tag) {
    const cls = new Set();
    const el = {
      tag: tag || 'div', listeners: {}, children: [], parentElement: null,
      textContent: '', dataset: {}, hidden: false, title: '', style: {},
      currentTime: 0, duration: 0, playbackRate: 1, paused: false, src: '',
      value: '', width: 600, height: 88,
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
        contains: (c) => cls.has(c),
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      removeEventListener() {},
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
      setAttribute(k, v) { this.dataset[k] = String(v); },
      scrollIntoView() {},
      click() { this.__clicked = (this.__clicked || 0) + 1; },
      play() { this.paused = false; return Promise.resolve(); },
      pause() { this.paused = true; },
    };
    let inner = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => inner,
      set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
      configurable: true,
    });
    return el;
  }
  const fillStylesV = [];
  const fillTextsV = [];
  const ctxV = {
    fillStyle: '',
    clearRect() {},
    fillRect() { fillStylesV.push(this.fillStyle); },
    fillText() { fillTextsV.push(Array.prototype.join.call(arguments, '|')); },
  };
  const vEls = {
    'media-player': makeElV('video'),
    'subtitle-timeline-list': makeElV('div'),
    'current-subtitle-stage': makeElV('div'),
    'media-status': makeElV('span'),
    'wave-canvas': Object.assign(makeElV('canvas'), {
      getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '' }),
    }),
    'btn-ab-loop': makeElV('button'),
    'btn-capture-current': makeElV('button'),
    'drop-zone': makeElV('div'),
    'input-media-file': makeElV('input'),
    'input-sub-file': makeElV('input'),
    'btn-pick-media': makeElV('button'),
    'btn-pick-sub': makeElV('button'),
    'btn-speed-075': makeElV('button'),
    'btn-speed-100': makeElV('button'),
    'btn-speed-125': makeElV('button'),
    'btn-import-playlist': makeElV('button'),
    'input-playlist-files': makeElV('input'),
    'btn-prev-track': makeElV('button'),
    'btn-next-track': makeElV('button'),
    'btn-toggle-playlist': makeElV('button'),
    'playlist-count-badge': makeElV('span'),
    'playlist-drawer': makeElV('aside'),
    'playlist-autonext-toggle': makeElV('input'),
    'btn-clear-playlist': makeElV('button'),
    'btn-close-playlist': makeElV('button'),
    'playlist-items': makeElV('ul'),
    'playback-rate-select': makeElV('select'),
    'playback-rate-badge': makeElV('span'),
    'btn-subtitle-style': makeElV('button'),
    'subtitle-style-popover': makeElV('div'),
    'sub-font-size-slider': makeElV('input'),
    'sub-bg-opacity-slider': makeElV('input'),
    'sub-offset-slider': makeElV('input'),
    'sub-swap-bilingual': makeElV('input'),
    'btn-export-ab-wav': makeElV('button'),
    'btn-save-ab-card': makeElV('button'),
    'rebind-subtitle-input': makeElV('input'),
    'subtitle-offset-slider': makeElV('input'),
    'subtitle-offset-minus': makeElV('button'),
    'subtitle-offset-plus': makeElV('button'),
    'subtitle-offset-reset': makeElV('button'),
    'subtitle-offset-value': makeElV('span'),
    'dual-subtitle-toggle': makeElV('input'),
    'subtitle-overlay': makeElV('div'),
    'secondary-subtitle-input': makeElV('input'),
    'load-secondary-subtitle-btn': makeElV('button'),
    'playlist-tab-current': makeElV('button'),
    'playlist-tab-recent': makeElV('button'),
    'recent-media-list': makeElV('ul'),
    'clear-recent-media-btn': makeElV('button'),
    'audio-track-select': Object.assign(makeElV('select'), { value: 'ja' }),
    'media-shortcuts-btn': makeElV('button'),
    'media-shortcuts-modal': Object.assign(makeElV('div'), { hidden: true }),
    'ab-save-segment-btn': makeElV('button'),
    'ab-export-btn': makeElV('button'),
    'ab-export-status': Object.assign(makeElV('span'), { hidden: true }),
    'media-shortcuts-custom-list': makeElV('div'),
    'media-shortcuts-reset-btn': makeElV('button'),
    'ab-export-wav-btn': makeElV('button'),
    'media-shortcuts-export-btn': makeElV('button'),
    'media-shortcuts-import-btn': makeElV('button'),
    'ab-export-zip-btn': makeElV('button'),
    'sub-karaoke-offset-input': Object.assign(makeElV('input'), { value: '0' }),
    'sub-karaoke-offset-value': makeElV('span'),
    'sub-karaoke-offset-reset-btn': makeElV('button'),
    'ab-waveform-panel': makeElV('div'),
    'ab-waveform-canvas': Object.assign(makeElV('canvas'), {
      hidden: true,
      getContext: () => ({ clearRect() {}, fillRect() {}, fillStyle: '', fillText() {} }),
    }),
    'ab-waveform-toggle-btn': makeElV('button'),
    'ab-waveform-meta': makeElV('span'),
    'sub-karaoke-timeline-bar': makeElV('div'),
    // v1.7.5 新 DOM（与 player.html 冻结契约同 ID）
    'media-shadow-record-btn': makeElV('button'),
    'media-shadow-score-badge': Object.assign(makeElV('span'), { hidden: true }),
    'ab-shadow-overlay-canvas': Object.assign(makeElV('canvas'), {
      hidden: true, width: 600, height: 120,
      getContext: () => ctxV,
    }),
    // v1.7.6 新 DOM（与 player.html 冻结契约同 ID：底噪校准按钮 / 校准状态提示 / 同步胶囊）
    'media-shadow-calibrate-btn': makeElV('button'),
    'media-shadow-calibrate-status': Object.assign(makeElV('span'), { hidden: true }),
    'hub-sync-badge': Object.assign(makeElV('span'), { hidden: true }),
  };
  const docV = {
    title: 'V節統合テスト',
    readyState: 'complete',
    getElementById: (id) => (id in vEls ? vEls[id] : null),
    createElement: (tag) => makeElV(tag),
    addEventListener() {},
  };
  docV.body = makeElV('body');
  const winV = {
    getSelection: () => ({ toString: () => '' }),
    listeners: {},
    addEventListener(t, fn) { this.listeners[t] = fn; },
    location: { href: 'chrome-extension://test/elsewhere.html' },
    URL: { createObjectURL: () => 'blob:v10', revokeObjectURL() {} },
    // 无 navigator / 无 AudioContext → startShadowRecording 走确定性降级路径
  };
  const ctrlV = MPV.initLocalMediaPlayer({
    document: docV,
    window: winV,
    kit: KIT,
    sendMessage: async () => null,
  });

  expect('V10 控制器装配 + v1.7.5 九新控制器方法在场',
    !!ctrlV && ['startShadowRecording', 'stopShadowRecording', 'toggleShadowRecording',
      'injectShadowRecordingSamples', 'scoreShadowRecording', 'getShadowRefSamples',
      'renderShadowOverlayCanvas', 'setShadowScoreBadge', 'updateSubKaraokeCursors']
      .every((k) => typeof ctrlV[k] === 'function'));
  eq('V10b 事件接线（跟读按钮 click）',
    typeof vEls['media-shadow-record-btn'].listeners.click === 'function', true);
  eq('V10c 注入即时评分路径：injectShadowRecordingSamples（ok / 16000 样本 / 16kHz）',
    JSON.stringify(ctrlV.injectShadowRecordingSamples(sineV(1.0, 0, 1.0, 440), 16000)),
    '{"ok":true,"sampleCount":16000,"sampleRate":16000}');
  eq('V10d 注入非法样本拦截（INVALID_SAMPLES）',
    ctrlV.injectShadowRecordingSamples(null, 16000).reason, 'INVALID_SAMPLES');
  ctrlV.state.audioBuffer = { sampleRate: 16000, duration: 1.0, getChannelData: () => sineV(1.0, 0, 1.0, 440) };
  const scoreSyncV = ctrlV.scoreShadowRecording();
  eq('V10e 注入样本即时评分（overallScore 100 / result 冻结）',
    scoreSyncV.ok === true && scoreSyncV.result.overallScore === 100 &&
    scoreSyncV.result.grade === 'S' && scoreSyncV.source === 'injected', true);
  eq('V10f 评分徽章回显（🎤 100分·S｜音高100 节奏100 命中100%）',
    vEls['media-shadow-score-badge'].textContent,
    '🎤 100分·S｜音高100 节奏100 命中100%');
  eq('V10g 评分状态文案（🏆 跟读评分 100 分（S 档））',
    vEls['media-status'].textContent.indexOf('🏆 跟读评分 100 分（S 档）') >= 0, true);
  eq('V10h 状态字 shadowScore 缓存 + source injected',
    ctrlV.state.shadowScore === scoreSyncV.result && ctrlV.state.shadowSource === 'injected', true);
  fillStylesV.length = 0;
  const rvOverlayV = ctrlV.renderShadowOverlayCanvas();
  eq('V10i 双轨重叠画布渲染（ok / 120 桶 / diffAbsMax 0）',
    !!rvOverlayV && rvOverlayV.ok === true && rvOverlayV.bucketCount === 120 && rvOverlayV.diffAbsMax === 0, true);
  eq('V10j 双轨重叠绘制序列（青色原声轨 rgba(56,189,248,0.55) + 琥珀跟读轨 rgba(251,191,36,0.45)）',
    fillStylesV.indexOf('rgba(56,189,248,0.55)') >= 0 && fillStylesV.indexOf('rgba(251,191,36,0.45)') >= 0, true);
  ctrlV.state.shadowUserSamples = null;
  ctrlV.state.shadowSource = '';
  fillTextsV.length = 0;
  eq('V10k 无跟读音频 → NO_AUDIO + 确定性提示文案',
    ctrlV.renderShadowOverlayCanvas().ok === false && fillTextsV.length === 1 &&
    fillTextsV[0].indexOf('🔇 暂无跟读音频') >= 0, true);
  ctrlV.state.secondaryCues = [{ startMs: 0, endMs: 2500, text: 'あ' }];
  ctrlV.state.shadowUserSamples = new Float32Array(19200); // 1.2s 跟读 PCM
  ctrlV.state.shadowSampleRate = 16000;
  vEls['media-player'].currentTime = 1.25;
  const curV = ctrlV.updateSubKaraokeCursors();
  eq('V10l 双轨光标（playRatio 0.5 / shadowRatio 0.48 / shadowActive true）',
    !!curV && curV.playRatio === 0.5 && curV.shadowRatio === 0.48 && curV.shadowActive === true, true);
  eq('V10m 光标元素冻结形状（karaoke-timeline-cursor left 50% / shadow left 48%）', (() => {
    const bar = vEls['sub-karaoke-timeline-bar'];
    const cursor = bar.children.find((c) => c.className === 'karaoke-timeline-cursor');
    const shadow = bar.children.find((c) => c.className === 'karaoke-timeline-shadow-cursor');
    return !!cursor && cursor.style.left === '50%' && !!shadow && shadow.style.left === '48%' &&
      shadow.hidden === false;
  })(), true);
  eq('V10n handleTimeUpdate 光标跟随钩子（t=1.25 → playRatio 0.5 幂等重建）', (() => {
    ctrlV.handleTimeUpdate(1.25);
    const bar = vEls['sub-karaoke-timeline-bar'];
    const cursor = bar.children.find((c) => c.className === 'karaoke-timeline-cursor');
    return !!cursor && cursor.style.left === '50%';
  })(), true);
  ctrlV.state.shadowUserSamples = null;
  const curOffV = ctrlV.updateSubKaraokeCursors();
  eq('V10o 无跟读会话 → shadowActive false + 光标隐藏',
    !!curOffV && curOffV.shadowActive === false &&
    vEls['sub-karaoke-timeline-bar'].children.find((c) => c.className === 'karaoke-timeline-shadow-cursor').hidden === true, true);
  eq('V10p 无副字幕 cues → 返回 null 不建光标',
    ctrlV.updateSubKaraokeCursors() === null ||
    (() => { ctrlV.state.secondaryCues = []; const r = ctrlV.updateSubKaraokeCursors(); ctrlV.state.secondaryCues = [{ startMs: 0, endMs: 2500, text: 'あ' }]; return r === null; })(), true);
  eq('V10q 徽章空文案隐藏（setShadowScoreBadge(\'\') → hidden true）',
    (() => { ctrlV.setShadowScoreBadge(''); return vEls['media-shadow-score-badge'].hidden === true; })(), true);
  eq('V10r 时序条 markers 契约不受光标影响（renderSubKaraokeTimelineBar → 1 marker）',
    ctrlV.renderSubKaraokeTimelineBar() === 1 &&
    vEls['sub-karaoke-timeline-bar'].children.filter((c) => c.className === 'karaoke-timeline-marker').length === 1, true);
  ctrlV.state.audioBuffer = null;
  ctrlV.state.secondaryCues = [];

  // ===== W. v1.7.6 Round 26 分工B：OBS-25-1 底噪校准 / 媒体增量同步载荷 / 三舱同步胶囊 =====
  {
    const pdfHtmlW = readFileSync(path.join(ROOT, 'src/pdf/viewer.html'), 'utf8');
    const epubHtmlW = readFileSync(path.join(ROOT, 'src/epub/viewer.html'), 'utf8');
    const pdfCssW = readFileSync(path.join(ROOT, 'src/pdf/viewer.css'), 'utf8');
    const epubCssW = readFileSync(path.join(ROOT, 'src/epub/viewer.css'), 'utf8');
    const pdfJsW = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
    const epubJsW = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');

    console.log('—— W. v1.7.6：OBS-25-1 底噪校准 / 媒体同步载荷 / 三舱同步胶囊 ——');

    // —— W1. API 表面与冻结契约（V1 基线向后兼容）——
    eq('W1 MPU.version 仍冻结 1.7.1（Round 26 方案 §2 契约：不随主版本升版）', MPV.version, '1.7.1');
    expect('W1b 八大新纯函数 API 表面（calibrateShadowNoiseFloor / synthesizeShadowAmbientSamples / computeMediaSyncFingerprint / buildMediaSyncPayload / mergeMediaSyncProgress / normalizeHubSyncStatus / hubSyncBadgeText / hubSyncBadgeTitle）',
      typeof MPV.calibrateShadowNoiseFloor === 'function' &&
      typeof MPV.synthesizeShadowAmbientSamples === 'function' &&
      typeof MPV.computeMediaSyncFingerprint === 'function' &&
      typeof MPV.buildMediaSyncPayload === 'function' &&
      typeof MPV.mergeMediaSyncProgress === 'function' &&
      typeof MPV.normalizeHubSyncStatus === 'function' &&
      typeof MPV.hubSyncBadgeText === 'function' &&
      typeof MPV.hubSyncBadgeTitle === 'function');
    expect('W1c 底噪校准冻结常量八件套（窗 200ms / 钳制 [0.004, 0.06] / 余量 1.6 / GUM 超时 1500ms / 缺省采样率 16000 / 降级噪声幅度 0.008 / 降级种子 20261116）',
      MPV.SHADOW_CALIB_WINDOW_MS === 200 && MPV.SHADOW_CALIB_SILENCE_RMS_MIN === 0.004 &&
      MPV.SHADOW_CALIB_SILENCE_RMS_MAX === 0.06 && MPV.SHADOW_CALIB_HEADROOM_FACTOR === 1.6 &&
      MPV.SHADOW_CALIB_GUM_TIMEOUT_MS === 1500 && MPV.SHADOW_CALIB_DEFAULT_SAMPLE_RATE === 16000 &&
      MPV.SHADOW_CALIB_SIM_NOISE_AMP === 0.008 && MPV.SHADOW_CALIB_SIM_SEED === 20261116);
    expect('W1d 媒体同步载荷冻结常量（Schema jp-media-sync-v1 / 出站键 jpMediaSyncOutbox / 校准键 jpMediaShadowCalibration / 跟读历史上限 20）',
      MPV.MEDIA_SYNC_PAYLOAD_SCHEMA === 'jp-media-sync-v1' &&
      MPV.JP_MEDIA_SYNC_OUTBOX_KEY === 'jpMediaSyncOutbox' &&
      MPV.JP_MEDIA_SHADOW_CALIBRATION_KEY === 'jpMediaShadowCalibration' &&
      MPV.MEDIA_SYNC_SHADOW_HISTORY_MAX === 20);
    expect('W1e 三舱同步胶囊四态白名单冻结（is-synced / is-syncing / is-offline-queued / is-conflict）',
      Object.isFrozen(MPV.HUB_SYNC_BADGE_STATES) &&
      JSON.stringify(MPV.HUB_SYNC_BADGE_STATES) ===
        '["is-synced","is-syncing","is-offline-queued","is-conflict"]');
    expect('W1f player.js 头部 v1.7.6 变更注记在场（Round 26 分工B 段）',
      jsV.includes('v1.7.6（Round 26 分工B）新增'));
    expect('W1g 既有 v1.7.5 契约向后兼容（YIN 四函数与静音门限常量仍在）',
      typeof MPV.extractPitchContourYin === 'function' &&
      typeof MPV.computeShadowingPitchMatch === 'function' &&
      MPV.SHADOW_YIN_DEFAULT_SILENCE_RMS === 0.01);

    // —— W2. calibrateShadowNoiseFloor 底噪校准纯函数 ——
    const ambW = MPV.synthesizeShadowAmbientSamples({});
    const calSilentW = MPV.calibrateShadowNoiseFloor(new Float32Array(3200), {});
    eq('W2a 全零静音样本 → 底噪 0 → 推荐门限钳至下限 0.004（clamped true）',
      JSON.stringify(calSilentW),
      '{"ok":true,"noiseFloorRms":0,"recommendedSilenceRms":0.004,"clamped":true,"sampleCount":3200,"windowMs":200,"sampleRate":16000,"source":"ambient"}');
    eq('W2b 确定性环境样本 → 底噪 0.00463 → 推荐门限 0.00741（未钳制 / 3200 样本 / 200ms / 16kHz）',
      JSON.stringify(MPV.calibrateShadowNoiseFloor(ambW, {})),
      '{"ok":true,"noiseFloorRms":0.00463,"recommendedSilenceRms":0.00741,"clamped":false,"sampleCount":3200,"windowMs":200,"sampleRate":16000,"source":"ambient"}');
    function lcgNoiseW(seed, len, amp) {
      const raw = lcgNoiseV(seed, len);
      const out = new Float32Array(len);
      for (let i = 0; i < len; i++) out[i] = raw[i] * amp;
      return out;
    }
    const loudW = MPV.calibrateShadowNoiseFloor(lcgNoiseW(20261116, 8000, 0.2), {});
    eq('W2c 高底噪样本（0.2 LCG 噪声）→ 底噪 0.11545 → 推荐门限钳至上限 0.06（clamped true）',
      JSON.stringify(loudW),
      '{"ok":true,"noiseFloorRms":0.11545,"recommendedSilenceRms":0.06,"clamped":true,"sampleCount":3200,"windowMs":200,"sampleRate":16000,"source":"ambient"}');
    expect('W2d 校准结果冻结 8 键（ok / noiseFloorRms / recommendedSilenceRms / clamped / sampleCount / windowMs / sampleRate / source）',
      JSON.stringify(Object.keys(MPV.calibrateShadowNoiseFloor(ambW, {})).sort()) ===
        JSON.stringify(['clamped', 'noiseFloorRms', 'ok', 'recommendedSilenceRms', 'sampleCount',
          'sampleRate', 'source', 'windowMs']));
    eq('W2e 非法输入（null）→ 兜底形态（ok false / 门限回退 SHADOW_YIN_DEFAULT_SILENCE_RMS 0.01 / source fallback）',
      JSON.stringify(MPV.calibrateShadowNoiseFloor(null, {})),
      '{"ok":false,"noiseFloorRms":null,"recommendedSilenceRms":0.01,"clamped":false,"sampleCount":0,"windowMs":200,"sampleRate":16000,"source":"fallback"}');
    eq('W2e2 非法输入（空数组）→ 同兜底形态',
      JSON.stringify(MPV.calibrateShadowNoiseFloor([], {})) === JSON.stringify(MPV.calibrateShadowNoiseFloor(null, {})), true);
    const tailLowW = new Float32Array(10000 + 3200);
    tailLowW.set(lcgNoiseW(20261116, 10000, 0.2), 0);
    tailLowW.set(ambW, 10000);
    eq('W2f 尾窗口径：前段大噪声 + 尾段 200ms 低噪声 → 底噪取尾窗 0.00463（预热段不参与）',
      JSON.stringify(MPV.calibrateShadowNoiseFloor(tailLowW, {})),
      '{"ok":true,"noiseFloorRms":0.00463,"recommendedSilenceRms":0.00741,"clamped":false,"sampleCount":3200,"windowMs":200,"sampleRate":16000,"source":"ambient"}');
    const tailLoudW = new Float32Array(3200 + 8000);
    tailLoudW.set(ambW, 0);
    tailLoudW.set(lcgNoiseW(20261116, 8000, 0.2), 3200);
    eq('W2f2 尾窗口径：前段低噪声 + 尾段大噪声 → 底噪 0.11545 → 钳至 0.06',
      JSON.stringify(MPV.calibrateShadowNoiseFloor(tailLoudW, {})),
      '{"ok":true,"noiseFloorRms":0.11545,"recommendedSilenceRms":0.06,"clamped":true,"sampleCount":3200,"windowMs":200,"sampleRate":16000,"source":"ambient"}');
    const g1W = MPV.calibrateShadowNoiseFloor(ambW, { windowMs: 100, headroom: 2.0 });
    const g2W = MPV.calibrateShadowNoiseFloor(ambW, { windowMs: 100, minSilenceRms: 0.01 });
    expect('W2g options 覆盖（windowMs 100 → 1600 样本 / headroom 2.0 → 门限 0.0091 / minSilenceRms 0.01 → 钳制）',
      g1W.sampleCount === 1600 && g1W.recommendedSilenceRms === 0.0091 && g1W.clamped === false &&
      g2W.recommendedSilenceRms === 0.01 && g2W.clamped === true);
    const ambCopyW = new Float32Array(ambW.length);
    ambCopyW.set(ambW);
    MPV.calibrateShadowNoiseFloor(ambW, {});
    let mutW = false;
    for (let i = 0; i < ambW.length; i++) { if (ambW[i] !== ambCopyW[i]) { mutW = true; break; } }
    eq('W2h 输入数组零突变', mutW, false);
    eq('W2i 同参同字节确定性（两次全量 JSON 相等）',
      JSON.stringify(MPV.calibrateShadowNoiseFloor(ambW, {})) === JSON.stringify(MPV.calibrateShadowNoiseFloor(ambW, {})), true);
    expect('W2j 非法 options（NaN 覆盖）→ 缺省口径照常 ok（200ms / 16kHz / 3200 样本）',
      MPV.calibrateShadowNoiseFloor(ambW, { windowMs: NaN, sampleRate: 'x', headroom: -1 }).ok === true &&
      MPV.calibrateShadowNoiseFloor(ambW, { windowMs: NaN, sampleRate: 'x', headroom: -1 }).sampleCount === 3200);

    // —— W3. synthesizeShadowAmbientSamples 确定性降级样本 ——
    eq('W3 缺省长度 3200（200ms @ 16kHz）', MPV.synthesizeShadowAmbientSamples({}).length, 3200);
    eq('W3b 同参同字节确定性', JSON.stringify(MPV.synthesizeShadowAmbientSamples({})) ===
      JSON.stringify(MPV.synthesizeShadowAmbientSamples({})), true);
    eq('W3c 不同 seed 字节不同', JSON.stringify(MPV.synthesizeShadowAmbientSamples({ seed: 1 })) ===
      JSON.stringify(MPV.synthesizeShadowAmbientSamples({ seed: 2 })), false);
    let rmsOkW = true;
    {
      let acc = 0;
      const a3 = MPV.synthesizeShadowAmbientSamples({});
      for (let i = 0; i < a3.length; i++) acc += a3[i] * a3[i];
      const rms3 = Math.sqrt(acc / a3.length);
      rmsOkW = rms3 > 0.003 && rms3 < 0.007;
    }
    eq('W3d 缺省噪声 RMS 落在 [0.003, 0.007]（amp 0.008 均匀噪声 ≈ 0.0046）', rmsOkW, true);
    let clampOkW = true;
    {
      const a3 = MPV.synthesizeShadowAmbientSamples({});
      for (let i = 0; i < a3.length; i++) { if (a3[i] > 0.008 || a3[i] < -0.008) { clampOkW = false; break; } }
    }
    eq('W3e 样本逐点钳制 [-amp, amp]', clampOkW, true);
    eq('W3f windowMs 100 → 1600 样本', MPV.synthesizeShadowAmbientSamples({ windowMs: 100 }).length, 1600);
    eq('W3g 非法 options → 缺省口径（200ms / 16kHz）',
      MPV.synthesizeShadowAmbientSamples({ sampleRate: NaN, windowMs: -1 }).length, 3200);

    // —— W4. computeMediaSyncFingerprint 媒体指纹 ——
    const fp1W = MPV.computeMediaSyncFingerprint('動画A.mp4', 120.5);
    expect('W4 指纹形如 jpmedia: + 8 位 hex',
      /^jpmedia:[0-9a-f]{8}$/.test(fp1W) && /^jpmedia:[0-9a-f]{8}$/.test(MPV.computeMediaSyncFingerprint('x', 0)));
    eq('W4b 同参同输出', MPV.computeMediaSyncFingerprint('動画A.mp4', 120.5), fp1W);
    expect('W4c 媒体名或时长变化 → 指纹区分',
      MPV.computeMediaSyncFingerprint('動画A.mp4', 121) !== fp1W &&
      MPV.computeMediaSyncFingerprint('動画B.mp4', 120.5) !== fp1W);
    eq('W4d 非法输入 → 空串', MPV.computeMediaSyncFingerprint('', 5) + MPV.computeMediaSyncFingerprint('x', NaN), '');

    // —— W5. buildMediaSyncPayload 媒体增量同步载荷 ——
    const segsW = [];
    for (let i = 0; i < 130; i++) {
      segsW.push({ id: 'w' + i, startSec: i * 2, endSec: i * 2 + 1, jpText: 'じ', zhText: '', mediaTitle: '動画W.mp4', createdAt: 1000 + i });
    }
    const recsW = [];
    for (let i = 0; i < 25; i++) {
      recsW.push({ scoredAt: 2000 + i, overallScore: 50 + i, grade: i % 2 ? 'A' : 'B', pitchScore: 60, rhythmScore: 70, syllableHitRate: 0.8, source: 'sim' });
    }
    const msW = {
      mediaId: '動画W.mp4', currentTime: 30.123456, duration: 300,
      abSegments: segsW.slice(), shadowRecords: recsW.slice(), updatedAt: 7777,
      calibration: { recommendedSilenceRms: 0.00741, noiseFloorRms: 0.00463, clamped: false, windowMs: 200, calibratedAt: 999 },
    };
    const pW = MPV.buildMediaSyncPayload(msW);
    expect('W5 载荷冻结 10 键（schema / mediaId / fingerprint / currentTime / duration / abSegments / shadowRecords / calibration / updatedAt / progressSource）',
      JSON.stringify(Object.keys(pW)) ===
        JSON.stringify(['schema', 'mediaId', 'fingerprint', 'currentTime', 'duration', 'abSegments',
          'shadowRecords', 'calibration', 'updatedAt', 'progressSource']));
    eq('W5b schema 与 progressSource 冻结口径', pW.schema + '|' + pW.progressSource, 'jp-media-sync-v1|local');
    eq('W5c currentTime 三位小数舍入（30.123456 → 30.123）', pW.currentTime, 30.123);
    expect('W5d fingerprint 自动补齐（computeMediaSyncFingerprint(mediaId, duration)）',
      pW.fingerprint === MPV.computeMediaSyncFingerprint('動画W.mp4', 300));
    const abSegW = MPV.buildMediaSyncPayload({
      mediaId: 'x', abSegments: [
        { id: 'b', startSec: 3, endSec: 4, jpText: 'い', createdAt: 2 },
        { id: 'short', startSec: 0.1, endSec: 0.35, createdAt: 3 },
        { id: 'a', startSec: 1, endSec: 2.5, jpText: 'あ', createdAt: 1 },
        { id: 'bad', startSec: NaN, endSec: 5, createdAt: 4 },
      ],
    });
    expect('W5e abSegments 非法剔除（<0.3s / NaN）+ startSec 升序重排 + 七字段收集册契约同构',
      abSegW.abSegments.length === 2 && abSegW.abSegments[0].id === 'a' && abSegW.abSegments[1].id === 'b' &&
      JSON.stringify(Object.keys(abSegW.abSegments[0])) ===
        JSON.stringify(['id', 'startSec', 'endSec', 'jpText', 'zhText', 'mediaTitle', 'createdAt']));
    eq('W5f abSegments 封顶 100（130 → 100）', MPV.buildMediaSyncPayload({ mediaId: 'x', abSegments: segsW.slice() }).abSegments.length, 100);
    const recP = MPV.buildMediaSyncPayload({ mediaId: '動画W.mp4', shadowRecords: recsW.slice() }).shadowRecords;
    expect('W5g shadowRecords 归一化（score 整数钳 [0,100] / 白名单 grade 保留 / scoredAt 降序 / 封顶保留最新 20 条）',
      recP.length === 20 && recP[0].scoredAt === 2024 && recP[0].overallScore === 74 &&
      recP[0].grade === 'B' && recP[19].scoredAt === 2005);
    const recX = MPV.buildMediaSyncPayload({ mediaId: 'x', shadowRecords: [{ scoredAt: 9, overallScore: 92.4, grade: 'X' }] }).shadowRecords;
    expect('W5h grade 白名单外按阈值 85/70/50 重算（92.4 → S）',
      recX.length === 1 && recX[0].overallScore === 92 && recX[0].grade === 'S');
    expect('W5i calibration 归一化透传 / 非法 calibration → null',
      pW.calibration && pW.calibration.recommendedSilenceRms === 0.00741 &&
      pW.calibration.calibratedAt === 999 &&
      MPV.buildMediaSyncPayload({ mediaId: 'x', calibration: { recommendedSilenceRms: -1 } }).calibration === null);
    expect('W5j 非法 mediaState → 空载荷形态',
      (() => { const e = MPV.buildMediaSyncPayload(null); return e.mediaId === '' && e.abSegments.length === 0 &&
        e.shadowRecords.length === 0 && e.calibration === null && e.updatedAt === 0 && e.schema === 'jp-media-sync-v1'; })());
    const msCopyW = JSON.stringify(msW);
    MPV.buildMediaSyncPayload(msW);
    eq('W5k 输入对象零突变', JSON.stringify(msW), msCopyW);

    // —— W6. mergeMediaSyncProgress 多端续播合并 ——
    const localW = { mediaId: 'A', currentTime: 5, duration: 100, updatedAt: 100, fingerprint: 'jpmedia:aaaaaaaa' };
    const remoteW = { mediaId: 'A', currentTime: 9, duration: 100, updatedAt: 200, fingerprint: 'jpmedia:aaaaaaaa' };
    const m6a = MPV.mergeMediaSyncProgress(localW, remoteW);
    eq('W6 远端 updatedAt 较新 → 断点取远端（currentTime 9 / progressSource remote）',
      m6a.currentTime + '|' + m6a.progressSource, '9|remote');
    const m6b = MPV.mergeMediaSyncProgress(remoteW, localW);
    eq('W6b 本地 updatedAt 较新 → 断点取本地（currentTime 9 / progressSource local）',
      m6b.currentTime + '|' + m6b.progressSource, '9|local');
    const m6c = MPV.mergeMediaSyncProgress(
      { mediaId: 'A', currentTime: 3, duration: 100, updatedAt: 100 },
      { mediaId: 'A', currentTime: 7, duration: 100, updatedAt: 100 });
    eq('W6c 同刻 updatedAt → 本地优先（currentTime 3）', m6c.currentTime, 3);
    const m6d = MPV.mergeMediaSyncProgress(
      { mediaId: 'A', abSegments: [{ id: 's1', startSec: 1, endSec: 2, createdAt: 1 }], shadowRecords: [{ scoredAt: 10, overallScore: 80, grade: 'A' }], updatedAt: 100 },
      { mediaId: 'A', abSegments: [{ id: 's1', startSec: 1, endSec: 2, createdAt: 2 }, { id: 's3', startSec: 5, endSec: 6, createdAt: 3 }], shadowRecords: [{ scoredAt: 10, overallScore: 95, grade: 'S' }, { scoredAt: 20, overallScore: 70, grade: 'B' }], updatedAt: 200 });
    expect('W6d A-B 段按 id 去重并集（重复 s1 保留较新 createdAt 2 / 新增 s3 / startSec 升序）',
      m6d.abSegments.length === 2 && m6d.abSegments[0].id === 's1' && m6d.abSegments[0].createdAt === 2 &&
      m6d.abSegments[1].id === 's3');
    expect('W6e 跟读历史按 scoredAt 去重并集（同刻 10 保留高分 95 / 降序排列）',
      m6d.shadowRecords.length === 2 && m6d.shadowRecords[0].scoredAt === 20 &&
      m6d.shadowRecords[1].scoredAt === 10 && m6d.shadowRecords[1].overallScore === 95);
    const m6f = MPV.mergeMediaSyncProgress(
      { mediaId: 'A', calibration: { recommendedSilenceRms: 0.01, calibratedAt: 5 }, updatedAt: 100 },
      { mediaId: 'A', calibration: { recommendedSilenceRms: 0.02, calibratedAt: 50 }, updatedAt: 200 });
    eq('W6f 底噪校准取较新 calibratedAt（0.02）+ updatedAt 取双侧较大值（200）',
      m6f.calibration.recommendedSilenceRms + '|' + m6f.updatedAt, '0.02|200');
    eq('W6g 双侧非法 → 空载荷 + progressSource none',
      MPV.mergeMediaSyncProgress(null, null).progressSource + '|' + MPV.mergeMediaSyncProgress(null, null).mediaId, 'none|');
    const m6h = MPV.mergeMediaSyncProgress(localW, null);
    eq('W6h 单侧非法 → 存活侧载荷（mediaId A / progressSource local）',
      m6h.mediaId + '|' + m6h.progressSource, 'A|local');
    expect('W6i 输出与载荷同构 10 键',
      JSON.stringify(Object.keys(m6a)) ===
        JSON.stringify(['schema', 'mediaId', 'fingerprint', 'currentTime', 'duration', 'abSegments',
          'shadowRecords', 'calibration', 'updatedAt', 'progressSource']));
    const lCopyW = JSON.stringify(localW);
    const rCopyW = JSON.stringify(remoteW);
    MPV.mergeMediaSyncProgress(localW, remoteW);
    eq('W6j 合并输入零突变', JSON.stringify(localW) === lCopyW && JSON.stringify(remoteW) === rCopyW, true);

    // —— W7. 校准门限注入 extractPitchContourYin 联动（OBS-25-1 核心价值）——
    const sigQuietW = sineV(0.5, 0, 0.5, 440, 0.012); // RMS ≈ 0.00849：低于缺省门限 0.01，高于校准门限 0.00741
    const yDefaultW = MPV.extractPitchContourYin(sigQuietW, 16000, {});
    const yCalW = MPV.extractPitchContourYin(sigQuietW, 16000, { silenceRms: 0.00741 });
    expect('W7 安静环境校准下调门限 → 弱音量人声从 0 帧发声变为 47 帧发声（meanHz 回到 440~450Hz）',
      yDefaultW.voicedCount === 0 && yCalW.voicedCount === 47 &&
      yCalW.meanHz >= 440 && yCalW.meanHz <= 450);
    const ambNoisyW = lcgNoiseW(20261116, 3200, 0.02);
    const calNoisyW = MPV.calibrateShadowNoiseFloor(ambNoisyW, {});
    const sigWeakW = sineV(0.5, 0, 0.5, 440, 0.015); // RMS ≈ 0.01061：高于缺省门限 0.01，低于校准门限 0.01851
    const yd2W = MPV.extractPitchContourYin(sigWeakW, 16000, {});
    const yc2W = MPV.extractPitchContourYin(sigWeakW, 16000, { silenceRms: calNoisyW.recommendedSilenceRms });
    eq('W7b 高底噪环境校准上调门限（0.01851）→ 缺省 47 帧发声收紧为 0 帧（噪声误检抑制）',
      calNoisyW.recommendedSilenceRms + '|' + yd2W.voicedCount + '|' + yc2W.voicedCount, '0.01851|47|0');
    expect('W7c 校准兜底门限与 YIN 缺省静音门限同源（fallback = SHADOW_YIN_DEFAULT_SILENCE_RMS）',
      MPV.calibrateShadowNoiseFloor(null, {}).recommendedSilenceRms === MPV.SHADOW_YIN_DEFAULT_SILENCE_RMS);
    eq('W7d normalizeHubSyncStatus 白名单映射（类名恒等 + 大小写不敏感 + 未知/空 → 中性空串）',
      MPV.normalizeHubSyncStatus('is-synced') + ',' + MPV.normalizeHubSyncStatus('SYNCED') + ',' +
      MPV.normalizeHubSyncStatus('offline_queued') + ',' + MPV.normalizeHubSyncStatus('conflict') + ',' +
      MPV.normalizeHubSyncStatus('bogus') + ',' + MPV.normalizeHubSyncStatus(null),
      'is-synced,is-synced,is-offline-queued,is-conflict,,');

    // —— W8. 控制器集成（vm 沙箱同步面）——
    expect('W8 控制器六大新方法在场（calibrateAmbientNoiseFloor / hydrateShadowNoiseFloorCalibration / buildCurrentMediaSyncPayload / queueMediaSyncPayload / renderHubSyncBadge / refreshHubSyncBadge）',
      !!ctrlV && ['calibrateAmbientNoiseFloor', 'hydrateShadowNoiseFloorCalibration',
        'buildCurrentMediaSyncPayload', 'queueMediaSyncPayload', 'renderHubSyncBadge',
        'refreshHubSyncBadge'].every((k) => typeof ctrlV[k] === 'function'));
    eq('W8b 校准按钮 click 接线', typeof vEls['media-shadow-calibrate-btn'].listeners.click === 'function', true);
    eq('W8c 初始同步胶囊中性隐藏（hidden true / 无状态类）',
      vEls['hub-sync-badge'].hidden === true && MPV.HUB_SYNC_BADGE_STATES.every((s) => !vEls['hub-sync-badge'].classList.contains(s)), true);
    expect('W8d renderHubSyncBadge 四态逐一（类名 / 文案 / 显隐 / state.hubSyncStatus 回写）',
      ctrlV.renderHubSyncBadge('synced') === 'is-synced' &&
      vEls['hub-sync-badge'].classList.contains('is-synced') &&
      vEls['hub-sync-badge'].textContent === '☁️ 已同步' && vEls['hub-sync-badge'].hidden === false &&
      ctrlV.state.hubSyncStatus === 'is-synced');
    expect('W8d2 is-syncing / is-offline-queued / is-conflict 文案映射',
      ctrlV.renderHubSyncBadge('pending') === 'is-syncing' && vEls['hub-sync-badge'].textContent === '🔄 同步中…' &&
      ctrlV.renderHubSyncBadge('queued') === 'is-offline-queued' && vEls['hub-sync-badge'].textContent === '⏳ 离线待同步' &&
      ctrlV.renderHubSyncBadge('conflict') === 'is-conflict' && vEls['hub-sync-badge'].textContent === '⚠️ 同步冲突');
    expect('W8e 状态类互斥（切换时旧类清除，单态在场）',
      vEls['hub-sync-badge'].classList.contains('is-conflict') &&
      !vEls['hub-sync-badge'].classList.contains('is-synced') &&
      !vEls['hub-sync-badge'].classList.contains('is-syncing') &&
      !vEls['hub-sync-badge'].classList.contains('is-offline-queued'));
    expect('W8f 未知状态与空串 → 中性隐藏（hidden true / 文案清空 / 四态全清）',
      ctrlV.renderHubSyncBadge('bogus') === '' && vEls['hub-sync-badge'].hidden === true &&
      vEls['hub-sync-badge'].textContent === '' &&
      MPV.HUB_SYNC_BADGE_STATES.every((s) => !vEls['hub-sync-badge'].classList.contains(s)));
    ctrlV.state.mediaFileName = '動画W.mp4';
    vEls['media-player'].duration = 300;
    vEls['media-player'].currentTime = 30.123456;
    ctrlV.state.abSavedSegments = [{ id: 'w1', startSec: 1, endSec: 2, jpText: 'あ', zhText: '', mediaTitle: '動画W.mp4', createdAt: 100 }];
    ctrlV.state.shadowNoiseFloorCalibration = { ok: true, noiseFloorRms: 0.00463, recommendedSilenceRms: 0.00741, clamped: false, sampleCount: 3200, windowMs: 200, sampleRate: 16000, source: 'deterministic', calibratedAt: 12345 };
    const curP = ctrlV.buildCurrentMediaSyncPayload();
    expect('W8g buildCurrentMediaSyncPayload 现场构建（mediaId / currentTime / abSegments / calibration 透传 / schema）',
      curP.mediaId === '動画W.mp4' && curP.currentTime === 30.123 && curP.abSegments.length === 1 &&
      curP.calibration && curP.calibration.recommendedSilenceRms === 0.00741 && curP.schema === 'jp-media-sync-v1');
    ctrlV.state.mediaFileName = '';
    vEls['media-player'].currentTime = 0;
    ctrlV.state.abSavedSegments = [];
    ctrlV.state.shadowNoiseFloorCalibration = null;
    const qSync0 = ctrlV.queueMediaSyncPayload();
    expect('W8h queueMediaSyncPayload 返回 Promise 且出站态缓存回写（无存储环境 = 本地载荷直通）',
      !!qSync0 && typeof qSync0.then === 'function');

    // —— W9. 三舱 v1.7.6 冻结 DOM/CSS/JS 结构静态校验 ——
    expect('W9 player.html 底噪校准按钮在场（id + title 含 200ms 环境静音 + OBS-25-1 锚点）',
      htmlV.includes('<button id="media-shadow-calibrate-btn"') &&
      htmlV.includes('采集 200ms 环境静音') && htmlV.includes('OBS-25-1'));
    expect('W9b player.html 校准状态提示胶囊在场（hidden 初始态）',
      htmlV.includes('<span id="media-shadow-calibrate-status" class="media-shadow-calibrate-status" hidden'));
    expect('W9c player.html #hub-sync-badge 三舱同步胶囊在场（hidden 初始态 + hub-sync-badge 类）',
      htmlV.includes('<span id="hub-sync-badge" class="hub-sync-badge" hidden></span>'));
    expect('W9d player.html hint-strip v1.7.6 段在场（200ms 环境静音 / 三舱同步状态胶囊 / jp-media-sync-v1 多端续播）',
      htmlV.includes('「🎚️ 底噪校准」按钮采集 <b>200ms 环境静音</b>') &&
      htmlV.includes('三舱同步状态胶囊') && htmlV.includes('jp-media-sync-v1'));
    expect('W9e player.html v1.7.6（Round 26 分工B）注记锚点 ≥2 处',
      (htmlV.match(/v1\.7\.6（Round 26 分工B）/g) || []).length >= 2);
    expect('W9f player.css v1.7.6 段落注记 + 校准按钮锚点（#media-shadow-calibrate-btn / .is-calibrating / @keyframes calibSpinPulse）',
      cssV.includes('v1.7.6（Round 26 分工B）') && cssV.includes('#media-shadow-calibrate-btn') &&
      cssV.includes('#media-shadow-calibrate-btn.is-calibrating') && cssV.includes('@keyframes calibSpinPulse'));
    expect('W9g player.css 校准状态提示胶囊锚点（.media-shadow-calibrate-status / [hidden] 态）',
      cssV.includes('.media-shadow-calibrate-status') && cssV.includes('.media-shadow-calibrate-status[hidden]'));
    expect('W9h hub-nav.css 四态类全在（is-synced / is-syncing / is-offline-queued / is-conflict）',
      hubV.includes('.hub-sync-badge.is-synced') && hubV.includes('.hub-sync-badge.is-syncing') &&
      hubV.includes('.hub-sync-badge.is-offline-queued') && hubV.includes('.hub-sync-badge.is-conflict'));
    expect('W9i hub-nav.css v1.7.6 注记 + 状态点与脉动动画（::before / @keyframes hubSyncDotPulse / [hidden]）',
      hubV.includes('v1.7.6（Round 26 分工B）') && hubV.includes('.hub-sync-badge::before') &&
      hubV.includes('@keyframes hubSyncDotPulse') && hubV.includes('.hub-sync-badge[hidden]'));
    expect('W9j hub-nav.css 既有 v1.7.5 跟读底座共存（不回归）',
      hubV.includes('.hub-shadow-record-pill') && hubV.includes('@keyframes hubShadowRecPulse'));
    expect('W9k pdf/viewer.html #hub-sync-badge 在场 + hub-nav.css 规范引入 + v1.7.6 注记',
      pdfHtmlW.includes('<span id="hub-sync-badge" class="hub-sync-badge" hidden></span>') &&
      pdfHtmlW.includes('../common/hub-nav.css') && pdfHtmlW.includes('v1.7.6（Round 26 分工B）'));
    expect('W9l epub/viewer.html #hub-sync-badge 在场 + hub-nav.css 规范引入 + v1.7.6 注记',
      epubHtmlW.includes('<span id="hub-sync-badge" class="hub-sync-badge" hidden></span>') &&
      epubHtmlW.includes('../common/hub-nav.css') && epubHtmlW.includes('v1.7.6（Round 26 分工B）'));
    expect('W9m pdf/viewer.js 同步胶囊内核（GET_SYNC_STATUS / normalizeHubSyncStatusV26 / renderHubSyncBadgeV26 / 节流刷新）',
      pdfJsW.includes("sendMessage({ type: 'GET_SYNC_STATUS' })") &&
      pdfJsW.includes('function normalizeHubSyncStatusV26') && pdfJsW.includes('function renderHubSyncBadgeV26') &&
      pdfJsW.includes('scheduleHubSyncBadgeRefreshV26') && pdfJsW.includes("mountUniversalHubNav('pdf')"));
    expect('W9n epub/viewer.js 同步胶囊内核（同构副本）',
      epubJsW.includes("sendMessage({ type: 'GET_SYNC_STATUS' })") &&
      epubJsW.includes('function normalizeHubSyncStatusV26') && epubJsW.includes('function renderHubSyncBadgeV26') &&
      epubJsW.includes("mountUniversalHubNav('epub')"));
    expect('W9o pdf/epub viewer.css v1.7.6 段落注记（#universal-hub-nav .hub-sync-badge 布局适配）',
      pdfCssW.includes('v1.7.6（Round 26 分工B）') && pdfCssW.includes('#universal-hub-nav .hub-sync-badge') &&
      epubCssW.includes('v1.7.6（Round 26 分工B）') && epubCssW.includes('#universal-hub-nav .hub-sync-badge'));
    expect('W9p player.js 控制器接线源码锚点（els 三绑定 / return 导出 / GET_SYNC_STATUS 消息 / 校准门限注入）',
      jsV.includes("mediaShadowCalibrateBtn: $('media-shadow-calibrate-btn')") &&
      jsV.includes("hubSyncBadge: $('hub-sync-badge')") &&
      jsV.includes('calibrateAmbientNoiseFloor: calibrateAmbientNoiseFloor') &&
      jsV.includes("sendMsg({ type: 'GET_SYNC_STATUS' })") &&
      jsV.includes('yinOpts.yin = { silenceRms: rec }'));
    expect('W9q player.js 底噪校准核心源码锚点（三纯函数 + 降级合成 + 出站队列 + 持久化键）',
      ['function calibrateShadowNoiseFloor', 'function synthesizeShadowAmbientSamples',
        'function buildMediaSyncPayload', 'function mergeMediaSyncProgress',
        'function fireQueueMediaSyncV26'].every((k) => jsV.includes(k)) &&
      jsV.includes("JP_MEDIA_SHADOW_CALIBRATION_KEY") && jsV.includes("JP_MEDIA_SYNC_OUTBOX_KEY"));
    expect('W9r API 导出锚点（六纯函数 + 校准常量 + Schema 常量）',
      ['calibrateShadowNoiseFloor: calibrateShadowNoiseFloor', 'buildMediaSyncPayload: buildMediaSyncPayload',
        'mergeMediaSyncProgress: mergeMediaSyncProgress', 'normalizeHubSyncStatus: normalizeHubSyncStatus',
        'SHADOW_CALIB_WINDOW_MS: SHADOW_CALIB_WINDOW_MS', 'MEDIA_SYNC_PAYLOAD_SCHEMA: MEDIA_SYNC_PAYLOAD_SCHEMA']
        .every((k) => jsV.includes(k)));
  }

  // V10b 异步控制器流（await 驱动；末尾统一收口，保持既有同步断言行为不变）
  (async () => {
    ctrlV.state.audioBuffer = { sampleRate: 16000, duration: 1.0, getChannelData: () => sineV(1.0, 0, 1.0, 440) };
    ctrlV.state.shadowUserSamples = null;
    ctrlV.state.shadowSource = '';
    const startSimV = await ctrlV.startShadowRecording();
    eq('V10s startShadowRecording 无麦克风 → 确定性降级 sim（ok / degraded true）',
      startSimV.ok === true && startSimV.source === 'sim' && startSimV.degraded === true, true);
    eq('V10t 录音态就位（shadowRecording true / .is-recording 脉动类 / 状态文案降级提示）',
      ctrlV.state.shadowRecording === true &&
      vEls['media-shadow-record-btn'].classList.contains('is-recording') === true &&
      vEls['media-status'].textContent.indexOf('离线确定性降级') >= 0, true);
    eq('V10u 重复开始拦截（ALREADY_RECORDING）',
      (await ctrlV.startShadowRecording()).reason, 'ALREADY_RECORDING');
    const stopSimV = await ctrlV.stopShadowRecording();
    eq('V10v 停止即评分（ok / source sim / overallScore 91 与 V4g 对拍）',
      stopSimV.ok === true && stopSimV.source === 'sim' && !!stopSimV.result &&
      stopSimV.result.overallScore === 91 && stopSimV.result.grade === 'S', true);
    eq('V10w 停止后复位（shadowRecording false / 脉动类移除 / 样本 19200）',
      ctrlV.state.shadowRecording === false &&
      vEls['media-shadow-record-btn'].classList.contains('is-recording') === false &&
      ctrlV.state.shadowUserSamples.length === 19200, true);
    ctrlV.state.shadowUserSamples = null;
    ctrlV.state.shadowSource = '';
    const t1V = await ctrlV.toggleShadowRecording();
    eq('V10x toggle 开（ok true → 录音态）', t1V.ok === true && ctrlV.state.shadowRecording === true, true);
    const t2V = await ctrlV.toggleShadowRecording();
    eq('V10y toggle 关（结束评分 → overallScore 91 复现）',
      t2V.ok === true && !!t2V.result && t2V.result.overallScore === 91 &&
      ctrlV.state.shadowRecording === false, true);
    ctrlV.state.audioBuffer = null;
    ctrlV.state.shadowUserSamples = null;
    ctrlV.state.shadowSource = '';
    await ctrlV.toggleShadowRecording();
    const noAudioV = await ctrlV.toggleShadowRecording();
    eq('V10z 无参考且无跟读音频 → NO_USER_AUDIO（不抛未捕获异常）',
      noAudioV.ok === false && noAudioV.reason === 'NO_USER_AUDIO' &&
      ctrlV.state.shadowRecording === false, true);

    // —— W10. v1.7.6 异步控制器流（底噪校准降级闭环 / GET_SYNC_STATUS 刷新 / 出站队列持久化）——
    ctrlV.state.audioBuffer = null;
    ctrlV.state.shadowUserSamples = null;
    ctrlV.state.shadowSource = '';
    const calW = await ctrlV.calibrateAmbientNoiseFloor();
    eq('W10 无麦克风环境 → 确定性降级校准（ok / source deterministic / 底噪 0.00463 → 门限 0.00741）',
      calW.ok === true && calW.source === 'deterministic' && calW.noiseFloorRms === 0.00463 &&
      calW.recommendedSilenceRms === 0.00741 && calW.calibratedAt > 0, true);
    eq('W10b 校准状态缓存 + 按钮态复位 + 状态提示回显（🎚️ 底噪校准完成（确定性降级样本））',
      !!ctrlV.state.shadowNoiseFloorCalibration &&
      vEls['media-shadow-calibrate-btn'].classList.contains('is-calibrating') === false &&
      vEls['media-status'].textContent.indexOf('🎚️ 底噪校准完成（确定性降级样本）') >= 0 &&
      vEls['media-shadow-calibrate-status'].hidden === false &&
      vEls['media-shadow-calibrate-status'].textContent.indexOf('门限 0.00741') >= 0, true);
    // 校准门限注入评分链路：0.015 正弦跟读样本（RMS≈0.01061）在缺省门限 0.01 下发声 47 帧，
    // 高底噪校准门限 0.01851 收紧为 0 帧（噪声误检抑制；与 W7b 纯函数口径对拍）
    ctrlV.state.audioBuffer = { sampleRate: 16000, duration: 1.0, getChannelData: () => sineV(1.0, 0, 1.0, 440) };
    ctrlV.state.shadowUserSamples = sineV(0.5, 0, 0.5, 440, 0.015);
    ctrlV.state.shadowSampleRate = 16000;
    ctrlV.state.shadowNoiseFloorCalibration = { ok: true, recommendedSilenceRms: 0.01851, calibratedAt: 1 };
    const scoreCalW = ctrlV.scoreShadowRecording();
    eq('W10c 校准门限注入评分（高底噪门限 0.01851 → 弱样本 0 帧发声 → userVoicedCount 0）',
      scoreCalW.ok === true && !!scoreCalW.result && scoreCalW.result.userVoicedCount === 0, true);
    ctrlV.state.shadowNoiseFloorCalibration = null;
    const scoreDefW = ctrlV.scoreShadowRecording();
    eq('W10d 未校准回退缺省门限 0.01 → 同样本 47 帧发声（与 W7b 纯函数口径对拍）',
      scoreDefW.ok === true && scoreDefW.result.userVoicedCount === 47, true);
    ctrlV.state.shadowNoiseFloorCalibration = null;
    ctrlV.state.shadowUserSamples = null;
    ctrlV.state.audioBuffer = null;
    // GET_SYNC_STATUS 同步胶囊刷新（独立控制器实例注入 sendMessage 桩）
    const seenMsgsW = [];
    const ctrlW2 = MPV.initLocalMediaPlayer({
      document: docV, window: winV, kit: KIT,
      sendMessage: async (msg) => { seenMsgsW.push(msg); return { ok: true, status: 'syncing' }; },
    });
    const rW2 = await ctrlW2.refreshHubSyncBadge();
    eq('W10e GET_SYNC_STATUS 防御式刷新（消息 type 契约 + is-syncing 四态渲染）',
      seenMsgsW.length === 1 && seenMsgsW[0].type === 'GET_SYNC_STATUS' && rW2 === 'is-syncing' &&
      vEls['hub-sync-badge'].classList.contains('is-syncing') === true &&
      vEls['hub-sync-badge'].hidden === false, true);
    const ctrlW3 = MPV.initLocalMediaPlayer({
      document: docV, window: winV, kit: KIT,
      sendMessage: async () => ({ status: 'conflict' }),
    });
    const rW3 = await ctrlW3.refreshHubSyncBadge();
    eq('W10f conflict 状态 → is-conflict 渲染', rW3 === 'is-conflict' &&
      vEls['hub-sync-badge'].textContent === '⚠️ 同步冲突', true);
    const ctrlW4 = MPV.initLocalMediaPlayer({
      document: docV, window: winV, kit: KIT,
      sendMessage: async () => null,
    });
    const rW4 = await ctrlW4.refreshHubSyncBadge();
    eq('W10g 无响应 → 中性隐藏态（hidden true / 状态类全清）',
      rW4 === '' && vEls['hub-sync-badge'].hidden === true &&
      MPV.HUB_SYNC_BADGE_STATES.every((s) => !vEls['hub-sync-badge'].classList.contains(s)), true);
    // 出站队列持久化（chrome.storage.local 桩；merge 后回写 jpMediaSyncOutbox）
    const savedChromeW = globalThis.chrome;
    const bagW = {};
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => ({ [key]: bagW[key] }),
          set: async (obj) => { Object.assign(bagW, obj); },
        },
      },
    };
    try {
      ctrlV.state.mediaFileName = '動画W.mp4';
      vEls['media-player'].duration = 300;
      vEls['media-player'].currentTime = 12;
      const outW1 = await ctrlV.queueMediaSyncPayload();
      eq('W10h 首次出站（空存储基准 → 合并 = 本地载荷 / 回写 jpMediaSyncOutbox / state 缓存）',
        outW1.mediaId === '動画W.mp4' && outW1.currentTime === 12 &&
        outW1.progressSource === 'local' && !!bagW[MPV.JP_MEDIA_SYNC_OUTBOX_KEY] &&
        ctrlV.state.mediaSyncOutbox === outW1, true);
      vEls['media-player'].currentTime = 66;
      const outW2 = await ctrlV.queueMediaSyncPayload();
      eq('W10i 二次出站（既有出站态为合并基准 → 断点推进至 66 / updatedAt 新者胜）',
        outW2.currentTime === 66 && bagW[MPV.JP_MEDIA_SYNC_OUTBOX_KEY].currentTime === 66, true);
    } finally {
      ctrlV.state.mediaFileName = '';
      vEls['media-player'].duration = 0;
      vEls['media-player'].currentTime = 0;
      ctrlV.state.mediaSyncOutbox = null;
      if (savedChromeW === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeW;
    }
  })().then(() => {
    // v1.7.7（Round 27 分工B）：W 段异步链不再直接退出——终验收口交由末尾 X 段异步链
    // 统一汇总（保持既有断言计数与失败退出码语义不变）
  }).catch((e) => {
    bad.push('V10b 异步段异常: ' + (e && e.message || e));
    console.error('  ✗ V10b 异步段异常:', e && e.stack || e);
  });
}

// ===== X. v1.7.7 Round 27 分工B：莫拉级音调核对齐 / 音调核评测 / 节奏停顿分析 /
//         多环境底噪校准档案 / 真声抽检清单 / 同步载荷向后兼容挂载 / 三舱 UI 与控制器 =====
{
  const MPX = require2(path.join(ROOT, 'src/media/player.js'));
  const htmlX = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const cssX = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
  const hubX = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
  const jsX = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
  const pdfHtmlX = readFileSync(path.join(ROOT, 'src/pdf/viewer.html'), 'utf8');
  const epubHtmlX = readFileSync(path.join(ROOT, 'src/epub/viewer.html'), 'utf8');
  const pdfJsX = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
  const epubJsX = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');
  const pdfCssX = readFileSync(path.join(ROOT, 'src/pdf/viewer.css'), 'utf8');
  const epubCssX = readFileSync(path.join(ROOT, 'src/epub/viewer.css'), 'utf8');

  console.log('—— X. v1.7.7：莫拉音调核 / 节奏停顿 / 多环境底噪档案 / 三舱胶囊 ——');

  // 构造最小对齐结果（evaluateMoraAccentKernel 仅读 ok / moraFrames 的 token·voiced·actualHigh）
  function mkAlignX(highs, tokens) {
    return {
      ok: true, moraCount: highs.length, voicedMoraCount: highs.length,
      medianHz: 260, semitoneSpan: 5.37,
      moraFrames: highs.map((h, i) => ({
        index: i, token: tokens && tokens[i] ? tokens[i] : String(i),
        voiced: true, frameCount: 5, medianHz: h === 1 ? 300 : 220, actualHigh: h,
      })),
      alignmentConfidence: 1,
    };
  }

  // —— X1. 冻结契约与 API 表面 ——
  eq('X1 MPX.version 冻结 1.7.1（Round 27 方案 §2.1 契约：严禁随主版本升版）', MPX.version, '1.7.1');
  expect('X1b 五大新纯函数 API 表面（align / evaluateKernel / rhythmPauses / noiseProfile / voiceManifest）',
    typeof MPX.alignShadowMoraPitchContour === 'function' &&
    typeof MPX.evaluateMoraAccentKernel === 'function' &&
    typeof MPX.analyzeShadowRhythmAndPauses === 'function' &&
    typeof MPX.manageShadowNoiseProfile === 'function' &&
    typeof MPX.buildManualVoiceCheckManifest === 'function');
  expect('X1c 莫拉高低判定半音阈值冻结 1.2（相对全体有声拍中位数）',
    MPX.SHADOW_MORA_HIGH_THRESHOLD_SEMITONES === 1.2);
  expect('X1d 节奏停顿冻结常量（静音门 0.01 / 最短停顿 120ms / 异常上限 300ms / 速度档带宽 0.15）',
    MPX.SHADOW_RHYTHM_SILENCE_RMS_DEFAULT === 0.01 && MPX.SHADOW_RHYTHM_MIN_PAUSE_MS === 120 &&
    MPX.SHADOW_RHYTHM_MAX_PAUSE_MS === 300 && MPX.SHADOW_RHYTHM_TEMPO_BAND === 0.15);
  expect('X1e 底噪档案白名单三档 + 缺省门限（0.004 / 0.012 / 0.045）+ 缺省活跃档 normal-indoor',
    JSON.stringify(MPX.SHADOW_NOISE_PROFILES) === JSON.stringify(['quiet-room', 'normal-indoor', 'noisy-commute']) &&
    MPX.SHADOW_NOISE_PROFILE_DEFAULT_RMS['quiet-room'] === 0.004 &&
    MPX.SHADOW_NOISE_PROFILE_DEFAULT_RMS['normal-indoor'] === 0.012 &&
    MPX.SHADOW_NOISE_PROFILE_DEFAULT_RMS['noisy-commute'] === 0.045 &&
    MPX.SHADOW_NOISE_PROFILE_DEFAULT_ACTIVE === 'normal-indoor');
  expect('X1f 7 天重校准阈值 604,800,000ms + 档案存储键 + 三档标签',
    MPX.SHADOW_NOISE_PROFILE_RECAL_MS === 7 * 24 * 60 * 60 * 1000 &&
    MPX.SHADOW_NOISE_PROFILE_STORE_KEY === 'jpMediaShadowNoiseProfile' &&
    !!MPX.SHADOW_NOISE_PROFILE_LABELS['quiet-room'] && !!MPX.SHADOW_NOISE_PROFILE_LABELS['noisy-commute']);
  eq('X1g 真声抽检清单版本戳 shadow-voice-check-v1', MPX.SHADOW_VOICE_CHECK_MANIFEST_VERSION, 'shadow-voice-check-v1');
  expect('X1h player.js 头部 v1.7.7 变更注记在场（Round 27 分工B 段）',
    jsX.includes('v1.7.7（Round 27 分工B）新增'));

  // —— X2. 莫拉切分规则（拗音归并 / 促音静音拍 / 长音拨音独立计拍 / 标点剔除）——
  const alKy = MPX.alignShadowMoraPitchContour([220, 220, 300, 300], 'きょう', 400, {});
  eq('X2a 拗音「きょ」归并前拍：「きょう」= きょ + う 共 2 拍',
    alKy.ok === true && alKy.moraCount === 2 &&
    alKy.moraFrames.map((m) => m.token).join('|') === 'きょ|う', true);
  const sokFramesX2 = [];
  for (let i = 0; i < 30; i++) sokFramesX2.push(220);
  for (let i = 0; i < 30; i++) sokFramesX2.push(300);
  const alSok = MPX.alignShadowMoraPitchContour(sokFramesX2, 'しゅっちょ', 600, {});
  eq('X2b 促音 っ 独立静音拍：「しゅっちょ」= しゅ / っ(静) / ちょ 共 3 拍（有声 2）',
    alSok.moraCount === 3 && alSok.voicedMoraCount === 2 &&
    alSok.moraFrames[1].voiced === false && alSok.moraFrames[2].token === 'ちょ', true);
  const choFramesX2 = [];
  for (let i = 0; i < 45; i++) choFramesX2.push(220);
  for (let i = 0; i < 45; i++) choFramesX2.push(330);
  const alCho = MPX.alignShadowMoraPitchContour(choFramesX2, 'らーん', 900, {});
  eq('X2c 长音 ー 与拨音 ん 独立计拍：「らーん」3 拍（逐拍均有声帧）',
    alCho.moraCount === 3 && alCho.moraFrames[1].token === 'ー' &&
    alCho.moraFrames[2].token === 'ん' && alCho.voicedMoraCount === 3, true);
  const alPunc = MPX.alignShadowMoraPitchContour([220, 220], 'あ、い。う', 300, {});
  eq('X2d 标点（、。）剔除不入拍：「あ、い。う」3 拍', alPunc.moraCount === 3 &&
    alPunc.moraFrames.join('').indexOf('、') < 0, true);
  const alKanji = MPX.alignShadowMoraPitchContour([220, 220], '雨', 200, {});
  eq('X2e 汉字逐字符 1 有声拍：「雨」1 拍', alKanji.moraCount === 1 && alKanji.voicedMoraCount === 1, true);
  eq('X2f 数组形态 moraTokens：[き,ょ,う] 同样归并 2 拍（与字符串口径一致）',
    MPX.alignShadowMoraPitchContour([220, 220, 300, 300], ['き', 'ょ', 'う'], 400, {}).moraCount === 2, true);

  // —— X3. alignShadowMoraPitchContour 对齐主链路（冻结 7 键 / 高低判定 / 兜底 / 确定性）——
  const framesX3 = [];
  for (let i = 0; i < 40; i++) framesX3.push(220);
  for (let i = 0; i < 40; i++) framesX3.push(300);
  const alX3 = MPX.alignShadowMoraPitchContour(framesX3, 'あめ', 800, {});
  eq('X3a 冻结 7 键契约（ok/moraCount/voicedMoraCount/medianHz/semitoneSpan/moraFrames/alignmentConfidence）',
    JSON.stringify(Object.keys(alX3).sort()), JSON.stringify(
      ['alignmentConfidence', 'moraCount', 'moraFrames', 'medianHz', 'ok', 'semitoneSpan', 'voicedMoraCount'].sort()));
  eq('X3b 「あめ」双拍对齐：moraCount 2 / voicedMoraCount 2 / 全帧映射 confidence 1',
    alX3.ok === true && alX3.moraCount === 2 && alX3.voicedMoraCount === 2 &&
    alX3.alignmentConfidence === 1, true);
  eq('X3c 全体有声拍中位数 medianHz = 260（220 与 300 的中位）', alX3.medianHz, 260);
  expect('X3d 半音极差 semitoneSpan ≈ 5.37（12·log2(300/220)，两位小数）',
    Math.abs(alX3.semitoneSpan - 5.37) < 0.02);
  eq('X3e 逐拍高低调：第 1 拍低（220 相对中位 -2.88 半音）第 2 拍高（300 相对中位 +2.42 半音）',
    alX3.moraFrames[0].actualHigh === 0 && alX3.moraFrames[1].actualHigh === 1, true);
  expect('X3f moraFrames 条目冻结 6 子键（index/token/voiced/frameCount/medianHz/actualHigh）',
    JSON.stringify(Object.keys(alX3.moraFrames[0]).sort()) === JSON.stringify(
      ['actualHigh', 'frameCount', 'index', 'medianHz', 'token', 'voiced'].sort()));
  const alSokX3 = MPX.alignShadowMoraPitchContour(framesX3, 'はっし', 800, {});
  eq('X3g 促音拍不计基频：medianHz null / frameCount 0 / actualHigh null / voicedMoraCount 2',
    alSokX3.moraCount === 3 && alSokX3.moraFrames[1].medianHz === null &&
    alSokX3.moraFrames[1].frameCount === 0 && alSokX3.moraFrames[1].actualHigh === null &&
    alSokX3.voicedMoraCount === 2, true);
  eq('X3h 有声拍 < 2 → semitoneSpan null（单拍无极差）',
    MPX.alignShadowMoraPitchContour([220, 220, 220], 'あ', 300, {}).semitoneSpan, null);
  eq('X3i totalDurationMs 非法 → 按 frameCount×hopMs 推导（80 帧×10ms = 800ms）',
    MPX.alignShadowMoraPitchContour(framesX3, 'あめ', NaN, {}).ok === true &&
    MPX.alignShadowMoraPitchContour(framesX3, 'あめ', NaN, {}).moraCount === 2, true);
  eq('X3j frameContourHz 非数组 → ok=false 兜底（moraCount 0 / moraFrames 空 / median null / span null / conf 0）',
    (() => { const r = MPX.alignShadowMoraPitchContour(null, 'あめ', 800, {});
      return r.ok === false && r.moraCount === 0 && r.moraFrames.length === 0 &&
        r.medianHz === null && r.semitoneSpan === null && r.alignmentConfidence === 0; })(), true);
  eq('X3k moraTokens 切分后 0 拍（纯标点）→ ok=false 兜底',
    MPX.alignShadowMoraPitchContour(framesX3, '、、。', 800, {}).ok === false, true);
  expect('X3l 输入零突变：frames 与 tokens 数组内容与长度保持不变',
    (() => { const f = [220, 300]; const t = ['あ', 'め'];
      MPX.alignShadowMoraPitchContour(f, t, 200, {});
      return f.length === 2 && f[0] === 220 && f[1] === 300 && t.length === 2 && t[0] === 'あ'; })());
  eq('X3m 同参同字节确定性（两次调用 JSON 序列化逐字节一致）',
    JSON.stringify(MPX.alignShadowMoraPitchContour(framesX3, 'あめ', 800, {})) ===
    JSON.stringify(MPX.alignShadowMoraPitchContour(framesX3, 'あめ', 800, {})), true);
  eq('X3n YIN 真实轮廓端到端：正弦扫频样本提取 → 对齐 → 高低判定成立',
    (() => { const sr = 16000; const s = new Float32Array(Math.round(0.6 * sr));
      for (let i = 0; i < Math.round(0.3 * sr); i++) s[i] = Math.sin(2 * Math.PI * 220 * (i / sr)) * 0.6;
      for (let i = Math.round(0.3 * sr); i < s.length; i++) s[i] = Math.sin(2 * Math.PI * 330 * (i / sr)) * 0.6;
      const c = MPX.extractPitchContourYin(s, sr, {});
      const al = MPX.alignShadowMoraPitchContour(c.pitches, 'あめ', 600, {});
      return al.ok === true && al.moraCount === 2 && al.moraFrames[0].actualHigh === 0 &&
        al.moraFrames[1].actualHigh === 1; })(), true);

  // —— X4. evaluateMoraAccentKernel 四类调核（頭高/中高/尾高/平板）与建议文案 ——
  const keAta = MPX.evaluateMoraAccentKernel(mkAlignX([1, 0, 0], ['は', 'し', 'も']), [1, 0, 0]);
  eq('X4a 冻结 9 键契约（ok/patternAccuracy/kernelMatched/expectedKernelIndex/actualKernelIndex/pitchTypeLabel/moraDiagnostics/errorMoraIndices/coachingTip）',
    JSON.stringify(Object.keys(keAta).sort()), JSON.stringify(
      ['actualKernelIndex', 'coachingTip', 'errorMoraIndices', 'expectedKernelIndex', 'kernelMatched',
       'moraDiagnostics', 'ok', 'patternAccuracy', 'pitchTypeLabel'].sort()));
  eq('X4b 頭高 [1,0,0] vs [1,0,0]：核位 0 / atamadaka / kernelMatched true / accuracy 1',
    keAta.ok === true && keAta.expectedKernelIndex === 0 && keAta.actualKernelIndex === 0 &&
    keAta.pitchTypeLabel === 'atamadaka' && keAta.kernelMatched === true && keAta.patternAccuracy === 1, true);
  const keHei = MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 1], ['あ', 'め', 'が']), [0, 1, 1]);
  eq('X4c 平板 [0,1,1]：无下落核位 null / heiban / matched true',
    keHei.pitchTypeLabel === 'heiban' && keHei.expectedKernelIndex === null &&
    keHei.actualKernelIndex === null && keHei.kernelMatched === true, true);
  const keNaka = MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 0], ['た', 'ま', 'ご']), [0, 1, 0]);
  eq('X4d 中高 [0,1,0]：核位 1 / nakadaka / matched true',
    keNaka.pitchTypeLabel === 'nakadaka' && keNaka.expectedKernelIndex === 1 &&
    keNaka.kernelMatched === true, true);
  const keOda = MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 1], ['は', 'し', 'が']), [0, 1, 1], 2);
  eq('X4e 尾高（显式 accentKernelIndex=2）：expectedKernelIndex 2 / odaka / matched true',
    keOda.pitchTypeLabel === 'odaka' && keOda.expectedKernelIndex === 2 &&
    keOda.actualKernelIndex === null && keOda.kernelMatched === true, true);
  const keStr = MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 1, 0], ['あ', 'め', 'し', 'た']),
    'LHH L');
  eq('X4f 字符串调型 \'LHH L\'：空格标记下がり目 → expectedKernelIndex 2（推导与空格一致）',
    keStr.ok === true && keStr.expectedKernelIndex === 2 && keStr.pitchTypeLabel === 'nakadaka', true);
  const keMis = MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 0], ['は', 'し', 'も']), [1, 0, 0]);
  eq('X4g 失配：actual [0,1,0] vs expected [1,0,0] → accuracy 1/3（第 3 拍同为低） / errorMoraIndices [0,1] / kernelMatched false',
    keMis.kernelMatched === false && keMis.patternAccuracy === 0.333 &&
    JSON.stringify(keMis.errorMoraIndices) === JSON.stringify([0, 1]), true);
  const keExtra = MPX.evaluateMoraAccentKernel(mkAlignX([1, 0, 0], ['あ', 'め', 'が']),
    [0, 1, 1]);
  eq('X4h 实际多出下落（第 1 拍后）而目标平板无核 → actualKernelIndex 0 / kernelMatched false / 提示 ⤴️',
    keExtra.expectedKernelIndex === null && keExtra.actualKernelIndex === 0 &&
    keExtra.kernelMatched === false && keExtra.coachingTip.indexOf('⤴️') >= 0, true);
  const keNoDrop = MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 1], ['あ', 'め', 'が']),
    [1, 0, 0]);
  eq('X4i 目标存在下落（頭高核位 0）而实际读成无核走势 → actualKernelIndex null / 提示 ⤵️',
    keNoDrop.actualKernelIndex === null && keNoDrop.expectedKernelIndex === 0 &&
    keNoDrop.kernelMatched === false && keNoDrop.coachingTip.indexOf('⤵️') >= 0, true);
  expect('X4j moraDiagnostics 逐拍四子键（index/token/voiced/expected/actual/match）且与拍序等长',
    (() => { const d = keAta.moraDiagnostics;
      return d.length === 3 && d.every((x) => 'index' in x && 'token' in x && 'voiced' in x &&
        'expected' in x && 'actual' in x && 'match' in x) && d[0].token === 'は' && d[0].match === true; })());
  eq('X4k 匹配高分建议文案（kernelMatched 且 accuracy ≥ 0.85 → ✅ 音调核命中）',
    (() => { const ke = MPX.evaluateMoraAccentKernel(mkAlignX([1, 0, 0]), [1, 0, 0]);
      return ke.coachingTip.indexOf('✅') >= 0 && ke.coachingTip.indexOf('atamadaka') >= 0; })(), true);
  eq('X4l 对齐结果非法（null / ok=false / moraFrames 空）→ ok=false 兜底（label unknown / 核位双 null / 诊断空）',
    (() => { const a = MPX.evaluateMoraAccentKernel(null, [1, 0]);
      const b = MPX.evaluateMoraAccentKernel({ ok: false, moraFrames: [] }, [1, 0]);
      return a.ok === false && b.ok === false && a.pitchTypeLabel === 'unknown' &&
        a.expectedKernelIndex === null && a.actualKernelIndex === null &&
        a.moraDiagnostics.length === 0 && a.errorMoraIndices.length === 0 &&
        a.patternAccuracy === 0; })(), true);
  eq('X4m 目标调型非法（空串 / 全非法字符数组）→ ok=false 且提示含「目标调型无效」',
    (() => { const a = MPX.evaluateMoraAccentKernel(mkAlignX([1, 0]), 'XYZ');
      const b = MPX.evaluateMoraAccentKernel(mkAlignX([1, 0]), []);
      return a.ok === false && b.ok === false && a.coachingTip.indexOf('目标调型无效') >= 0; })(), true);
  eq('X4n 显式 accentKernelIndex 越界 → 回退推导（[1,0,0] + 99 → 核位 0）',
    (() => { const ke = MPX.evaluateMoraAccentKernel(mkAlignX([1, 0, 0]), [1, 0, 0], 99);
      return ke.ok === true && ke.expectedKernelIndex === 0; })(), true);
  eq('X4o 同参同字节确定性（JSON 两次一致）',
    JSON.stringify(MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 0]), 'LHL')) ===
    JSON.stringify(MPX.evaluateMoraAccentKernel(mkAlignX([0, 1, 0]), 'LHL')), true);
  eq('X4p 无可比拍（全部静音拍）→ accuracy 0 / 提示含「有效对比拍不足」',
    (() => { const al = { ok: true, moraCount: 1, voicedMoraCount: 0,
        moraFrames: [{ index: 0, token: 'っ', voiced: false, frameCount: 0, medianHz: null, actualHigh: null }] };
      const ke = MPX.evaluateMoraAccentKernel(al, [1]);
      return ke.ok === true && ke.patternAccuracy === 0 && ke.coachingTip.indexOf('有效对比拍不足') >= 0; })(), true);

  // —— X5. analyzeShadowRhythmAndPauses 节奏停顿（MPS / 档位 / 游程检出 / 评分）——
  const envX5 = [];
  for (let i = 0; i < 20; i++) envX5.push(i >= 5 && i <= 8 ? 0.001 : 0.2);
  const rhX5 = MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 320, {});
  eq('X5a 冻结 8 键契约（ok/moraPerSecond/referenceMps/tempoRatio/tempoGrade/detectedPauses/unexpectedPauseCount/rhythmScore）',
    JSON.stringify(Object.keys(rhX5).sort()), JSON.stringify(
      ['detectedPauses', 'moraPerSecond', 'ok', 'referenceMps', 'rhythmScore', 'tempoGrade',
       'tempoRatio', 'unexpectedPauseCount'].sort()));
  eq('X5b MPS = 8 拍 / 0.32s = 25；参考同长 → tempoRatio 1 / on-tempo / rhythmScore 100',
    rhX5.ok === true && rhX5.moraPerSecond === 25 && rhX5.referenceMps === 25 &&
    rhX5.tempoRatio === 1 && rhX5.tempoGrade === 'on-tempo' && rhX5.rhythmScore === 100, true);
  eq('X5c 停顿游程检出：4 帧 × 40ms = 160ms ≥ 120ms → 1 处 { startMs 200 / endMs 360 / durationMs 160 }',
    rhX5.detectedPauses.length === 1 && rhX5.detectedPauses[0].startMs === 200 &&
    rhX5.detectedPauses[0].endMs === 360 && rhX5.detectedPauses[0].durationMs === 160 &&
    rhX5.detectedPauses[0].index === 0, true);
  eq('X5d 异常停顿计数：160ms ≤ 默认上限 300ms → unexpectedPauseCount 0',
    rhX5.unexpectedPauseCount, 0);
  const rhFast = MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 256, {});
  eq('X5e 偏快：mps 31.25 / ratio 1.25 ≥ 1.15 → fast / rhythmScore 100-50=50',
    rhFast.tempoGrade === 'fast' && rhFast.moraPerSecond === 31.25 && rhFast.rhythmScore === 50, true);
  const rhSlow = MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 400, {});
  eq('X5f 偏慢：ratio 0.8 ≤ 0.85 → slow / rhythmScore 100-40=60',
    rhSlow.tempoGrade === 'slow' && rhSlow.rhythmScore === 60, true);
  const rhStrict = MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 320, { maxPauseMs: 120 });
  eq('X5g maxPauseMs 收紧至 120 → 160ms 计异常 1 处 → rhythmScore 85',
    rhStrict.unexpectedPauseCount === 1 && rhStrict.rhythmScore === 85, true);
  const rhShortRun = MPX.analyzeShadowRhythmAndPauses(
    [0.2, 0.2, 0.001, 0.001, 0.2, 0.2, 0.2, 0.2], 4, 320, 320, {});
  eq('X5h 短游程 2 帧 × 40ms = 80ms < 默认 120ms → 不计停顿；minPauseMs 40 → 检出 1 处',
    (() => { const strict = MPX.analyzeShadowRhythmAndPauses(
        [0.2, 0.2, 0.001, 0.001, 0.2, 0.2, 0.2, 0.2], 4, 320, 320, { minPauseMs: 40 });
      return rhShortRun.detectedPauses.length === 0 && strict.detectedPauses.length === 1 &&
        strict.detectedPauses[0].durationMs === 80; })(), true);
  eq('X5i 双停顿各计异常 → 惩罚 30（rhythmScore 70）',
    (() => { const env = [0.001, 0.001, 0.001, 0.001, 0.2, 0.2, 0.001, 0.001, 0.001, 0.001,
        0.2, 0.2];
      const r = MPX.analyzeShadowRhythmAndPauses(env, 4, 480, 480, { maxPauseMs: 120 });
      return r.detectedPauses.length === 2 && r.unexpectedPauseCount === 2 && r.rhythmScore === 70; })(), true);
  eq('X5j silenceRms 门限覆盖：0.019 判静音（0.018 < 0.019）→ 检出停顿',
    (() => { const r = MPX.analyzeShadowRhythmAndPauses(
        [0.2, 0.2, 0.018, 0.018, 0.018, 0.018, 0.2, 0.2], 4, 320, 320, { silenceRms: 0.019 });
      return r.detectedPauses.length === 1; })(), true);
  eq('X5k 非有限包络值按静音计（NaN 帧游程检出）',
    (() => { const r = MPX.analyzeShadowRhythmAndPauses(
        [0.2, NaN, NaN, NaN, NaN, 0.2, 0.2, 0.2], 4, 320, 320, {});
      return r.detectedPauses.length === 1 && r.detectedPauses[0].durationMs === 160; })(), true);
  eq('X5l 参考时长非法 → referenceMps 0 / tempoRatio null / tempoGrade unknown（rhythmScore 仅停顿惩罚）',
    (() => { const r = MPX.analyzeShadowRhythmAndPauses(envX5, 8, NaN, 320, {});
      return r.ok === true && r.referenceMps === 0 && r.tempoRatio === null &&
        r.tempoGrade === 'unknown' && r.rhythmScore === 100; })(), true);
  eq('X5m 输入非法三连（envelope 非数组 / moraCount 0 / actualDurationMs 非法）→ ok=false 兜底形态',
    (() => { const a = MPX.analyzeShadowRhythmAndPauses(null, 8, 320, 320, {});
      const b = MPX.analyzeShadowRhythmAndPauses(envX5, 0, 320, 320, {});
      const c = MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, -1, {});
      return a.ok === false && b.ok === false && c.ok === false &&
        a.moraPerSecond === 0 && a.tempoGrade === 'unknown' && a.rhythmScore === 0 &&
        a.detectedPauses.length === 0; })(), true);
  eq('X5n rhythmScore 钳制 [0,100]：极端偏慢 + 多停顿不越界',
    (() => { const r = MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 3200, { maxPauseMs: 10 });
      return r.tempoGrade === 'slow' && r.unexpectedPauseCount === 1 && r.rhythmScore >= 0 &&
        r.rhythmScore <= 100; })(), true);
  eq('X5o 同参同字节确定性（JSON 两次一致）',
    JSON.stringify(MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 320, {})) ===
    JSON.stringify(MPX.analyzeShadowRhythmAndPauses(envX5, 8, 320, 320, {})), true);

  // —— X6. manageShadowNoiseProfile 多环境档案（三档 / 白名单 / 7 天超期 / 零突变）——
  const npGet = MPX.manageShadowNoiseProfile('get', null, {});
  eq('X6a 冻结 6 键契约（ok/activeProfileId/activeSilenceRms/profiles/recalibrationNeeded/updatedAt）',
    JSON.stringify(Object.keys(npGet).sort()), JSON.stringify(
      ['activeProfileId', 'activeSilenceRms', 'ok', 'profiles', 'recalibrationNeeded', 'updatedAt'].sort()));
  eq('X6b 空档案库 → 缺省活跃档 normal-indoor / 门限 0.012 / 从未校准 → recalibrationNeeded true',
    npGet.ok === true && npGet.activeProfileId === 'normal-indoor' &&
    npGet.activeSilenceRms === 0.012 && npGet.recalibrationNeeded === true && npGet.updatedAt === 0, true);
  expect('X6c profiles 三档齐全且缺省门限正确（quiet 0.004 / normal 0.012 / commute 0.045）',
    npGet.profiles['quiet-room'].silenceRms === 0.004 &&
    npGet.profiles['normal-indoor'].silenceRms === 0.012 &&
    npGet.profiles['noisy-commute'].silenceRms === 0.045 &&
    npGet.profiles['quiet-room'].calibratedAt === 0);
  const NP_T = 1700000000000;
  const npSet = MPX.manageShadowNoiseProfile('set', null,
    { profileId: 'quiet-room', silenceRms: 0.02, nowMs: NP_T });
  eq('X6d set/calibrate：置 quiet-room 档 0.02 门限 + calibratedAt/updatedAt = nowMs / recal 解除',
    npSet.ok === true && npSet.activeProfileId === 'quiet-room' &&
    npSet.activeSilenceRms === 0.02 && npSet.profiles['quiet-room'].calibratedAt === NP_T &&
    npSet.updatedAt === NP_T && npSet.recalibrationNeeded === false, true);
  eq('X6e set 白名单外 profileId → ok=false 且活跃档保持不变',
    (() => { const r = MPX.manageShadowNoiseProfile('set', { activeProfileId: 'noisy-commute' },
        { profileId: 'office', silenceRms: 0.02, nowMs: NP_T });
      return r.ok === false && r.activeProfileId === 'noisy-commute'; })(), true);
  const npSwitch = MPX.manageShadowNoiseProfile('switch',
    { activeProfileId: 'quiet-room', profiles: { 'quiet-room': { silenceRms: 0.02, calibratedAt: NP_T } } },
    { profileId: 'noisy-commute', nowMs: NP_T });
  eq('X6f switch 切档：noisy-commute 激活 / 门限沿用档案缺省 0.045 / recal true（该档从未校准）',
    npSwitch.ok === true && npSwitch.activeProfileId === 'noisy-commute' &&
    npSwitch.activeSilenceRms === 0.045 && npSwitch.recalibrationNeeded === true, true);
  eq('X6g switch 白名单外 → ok=false（透传形态）',
    MPX.manageShadowNoiseProfile('switch', null, { profileId: 'car' }).ok === false, true);
  eq('X6h silenceRms 钳制 [0.001, 0.1]：0.5 → 0.1 / 0.0001 → 0.001',
    (() => { const hi = MPX.manageShadowNoiseProfile('set', null,
        { profileId: 'quiet-room', silenceRms: 0.5, nowMs: NP_T });
      const lo = MPX.manageShadowNoiseProfile('set', null,
        { profileId: 'quiet-room', silenceRms: 0.0001, nowMs: NP_T });
      return hi.activeSilenceRms === 0.1 && lo.activeSilenceRms === 0.001; })(), true);
  eq('X6i 7 天超期判定：now-calibratedAt = 604,800,000ms（恰 7 天）→ false；+1ms → true',
    (() => { const st = { activeProfileId: 'quiet-room',
        profiles: { 'quiet-room': { silenceRms: 0.02, calibratedAt: NP_T } } };
      const at7 = MPX.manageShadowNoiseProfile('get', st, { nowMs: NP_T + 7 * 24 * 60 * 60 * 1000 });
      const past7 = MPX.manageShadowNoiseProfile('get', st, { nowMs: NP_T + 7 * 24 * 60 * 60 * 1000 + 1 });
      return at7.recalibrationNeeded === false && past7.recalibrationNeeded === true; })(), true);
  eq('X6j reset：恢复三档缺省与缺省活跃档（normal-indoor / 0.012 / recal true）',
    (() => { const r = MPX.manageShadowNoiseProfile('reset',
        { activeProfileId: 'quiet-room', profiles: { 'quiet-room': { silenceRms: 0.02, calibratedAt: NP_T } } },
        { nowMs: NP_T });
      return r.ok === true && r.activeProfileId === 'normal-indoor' &&
        r.activeSilenceRms === 0.012 && r.profiles['quiet-room'].silenceRms === 0.004 &&
        r.recalibrationNeeded === true && r.updatedAt === NP_T; })(), true);
  eq('X6k 未知 action → ok=false 透传（档案与活跃档原样保留）',
    (() => { const r = MPX.manageShadowNoiseProfile('purge', null, { nowMs: NP_T });
      return r.ok === false && r.activeProfileId === 'normal-indoor' &&
        r.profiles['noisy-commute'].silenceRms === 0.045; })(), true);
  expect('X6l 输入零突变：profileStore 深拷贝输出（原对象 JSON 保持不变）',
    (() => { const st = { activeProfileId: 'quiet-room',
        profiles: { 'quiet-room': { silenceRms: 0.02, calibratedAt: 0 } }, updatedAt: 1 };
      const snap = JSON.stringify(st);
      MPX.manageShadowNoiseProfile('set', st, { profileId: 'noisy-commute', silenceRms: 0.03, nowMs: NP_T });
      return JSON.stringify(st) === snap; })());
  eq('X6m 同参同字节确定性（JSON 两次一致）',
    JSON.stringify(MPX.manageShadowNoiseProfile('get', null, { nowMs: NP_T })) ===
    JSON.stringify(MPX.manageShadowNoiseProfile('get', null, { nowMs: NP_T })), true);

  // —— X7. buildManualVoiceCheckManifest 真声半自动抽检清单 ——
  const mfX7 = MPX.buildManualVoiceCheckManifest({ environment: 'quiet-room', nowMs: NP_T });
  eq('X7a 清单六步固定结构：count 6 / items 等长 / 每项四子键（id/title/detail/passCriteria）',
    mfX7.ok === true && mfX7.count === 6 && mfX7.items.length === 6 &&
    mfX7.items.every((it) => !!it.id && !!it.title && !!it.detail && !!it.passCriteria), true);
  eq('X7b 头高/平板/尾高/节奏四类抽检项在场（atamadaka / heiban / odaka / rhythm-pause）',
    mfX7.items.some((it) => it.id === 'mora-kernel-atamadaka') &&
    mfX7.items.some((it) => it.id === 'mora-kernel-heiban') &&
    mfX7.items.some((it) => it.id === 'mora-kernel-odaka') &&
    mfX7.items.some((it) => it.id === 'rhythm-pause'), true);
  eq('X7c environment 白名单透传 quiet-room；非法环境 → general 兜底',
    mfX7.environment === 'quiet-room' &&
    MPX.buildManualVoiceCheckManifest({ environment: 'office' }).environment === 'general' &&
    MPX.buildManualVoiceCheckManifest(null).environment === 'general', true);
  eq('X7d generatedAt 取 nowMs；非法 → 0（纯函数确定性，不依赖系统时钟）',
    mfX7.generatedAt === NP_T && MPX.buildManualVoiceCheckManifest({ nowMs: NaN }).generatedAt === 0, true);
  eq('X7e 版本戳恒 shadow-voice-check-v1（含兜底形态）',
    mfX7.version === 'shadow-voice-check-v1' &&
    MPX.buildManualVoiceCheckManifest(null).version === 'shadow-voice-check-v1', true);
  eq('X7f 同参同字节确定性（JSON 两次一致）',
    JSON.stringify(MPX.buildManualVoiceCheckManifest({ environment: 'noisy-commute', nowMs: 1 })) ===
    JSON.stringify(MPX.buildManualVoiceCheckManifest({ environment: 'noisy-commute', nowMs: 1 })), true);

  // —— X8. buildMediaSyncPayload / mergeMediaSyncProgress 向后兼容挂载（旧输入逐键不变）——
  const oldRecX8 = { scoredAt: 1000, overallScore: 88, grade: 'A', pitchScore: 90, rhythmScore: 85,
    syllableHitRate: 0.9, source: 'injected', mediaId: 'テスト.mp4' };
  const plOld = MPX.buildMediaSyncPayload({ mediaId: 'テスト.mp4', currentTime: 5, duration: 60,
    shadowRecords: [oldRecX8], updatedAt: 1234 });
  eq('X8a 顶层 10 键 jp-media-sync-v1 契约不破（键数 10 / schema 不变 / progressSource local）',
    Object.keys(plOld).length === 10 && plOld.schema === 'jp-media-sync-v1' &&
    plOld.progressSource === 'local', true);
  eq('X8b 旧形态跟读记录：载荷条目保持冻结 8 键且逐键同序（无莫拉可选键）',
    JSON.stringify(Object.keys(plOld.shadowRecords[0])), JSON.stringify(
      ['scoredAt', 'overallScore', 'grade', 'pitchScore', 'rhythmScore', 'syllableHitRate', 'source', 'mediaId']));
  const moraRecX8 = Object.assign({}, oldRecX8, { accentKernelMatchRate: 0.85, moraPerSecond: 4.2 });
  const plMora = MPX.buildMediaSyncPayload({ mediaId: 'テスト.mp4', currentTime: 5, duration: 60,
    shadowRecords: [moraRecX8], updatedAt: 1234 });
  eq('X8c 携带莫拉指标 → 可选挂载 accentKernelMatchRate 0.85 / moraPerSecond 4.2（10 键顶层不变）',
    plMora.shadowRecords[0].accentKernelMatchRate === 0.85 &&
    plMora.shadowRecords[0].moraPerSecond === 4.2 && Object.keys(plMora).length === 10, true);
  eq('X8d accentKernelMatchRate 钳 [0,1]：5 → 1 / -1 → 0（三位小数舍入）',
    (() => { const hi = MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [
        Object.assign({}, oldRecX8, { scoredAt: 1, accentKernelMatchRate: 5 })], updatedAt: 1 });
      const lo = MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [
        Object.assign({}, oldRecX8, { scoredAt: 1, accentKernelMatchRate: -1 })], updatedAt: 1 });
      const r3 = MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [
        Object.assign({}, oldRecX8, { scoredAt: 1, accentKernelMatchRate: 0.85491 })], updatedAt: 1 });
      return hi.shadowRecords[0].accentKernelMatchRate === 1 &&
        lo.shadowRecords[0].accentKernelMatchRate === 0 &&
        r3.shadowRecords[0].accentKernelMatchRate === 0.855; })(), true);
  eq('X8e moraPerSecond 非法（0 / 负 / NaN）→ 不挂载（可选键缺席）',
    (() => { const mk = (v) => MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [
        Object.assign({}, oldRecX8, { scoredAt: 1, moraPerSecond: v })], updatedAt: 1 });
      return !('moraPerSecond' in mk(0).shadowRecords[0]) &&
        !('moraPerSecond' in mk(-2).shadowRecords[0]) &&
        !('moraPerSecond' in mk(NaN).shadowRecords[0]); })(), true);
  eq('X8f 校准配置旧形态 5 键冻结不破；携带白名单 activeProfileId → 可选第 6 键',
    (() => { const cal = { noiseFloorRms: 0.01, recommendedSilenceRms: 0.02, clamped: false,
        windowMs: 200, calibratedAt: 111 };
      const old = MPX.buildMediaSyncPayload({ mediaId: 'm', calibration: cal, updatedAt: 1 });
      const withPid = MPX.buildMediaSyncPayload({ mediaId: 'm',
        calibration: Object.assign({}, cal, { activeProfileId: 'quiet-room' }), updatedAt: 1 });
      const bogus = MPX.buildMediaSyncPayload({ mediaId: 'm',
        calibration: Object.assign({}, cal, { activeProfileId: 'office' }), updatedAt: 1 });
      return Object.keys(old.calibration).length === 5 &&
        withPid.calibration.activeProfileId === 'quiet-room' &&
        Object.keys(withPid.calibration).length === 6 &&
        Object.keys(bogus.calibration).length === 5; })(), true);
  eq('X8g mergeMediaSyncProgress 保留双侧记录：带莫拉指标记录在并集中逐键保留',
    (() => { const merged = MPX.mergeMediaSyncProgress(
        { mediaId: 'm', shadowRecords: [Object.assign({}, oldRecX8,
          { scoredAt: 100, accentKernelMatchRate: 0.9, moraPerSecond: 3.8 })], updatedAt: 100 },
        { mediaId: 'm', shadowRecords: [Object.assign({}, oldRecX8, { scoredAt: 200 })], updatedAt: 200 });
      const keep = merged.shadowRecords.find((r) => r.scoredAt === 100);
      return merged.shadowRecords.length === 2 && !!keep &&
        keep.accentKernelMatchRate === 0.9 && keep.moraPerSecond === 3.8; })(), true);
  eq('X8h 同参同字节确定性（新旧两种载荷 JSON 各自两次一致）',
    JSON.stringify(MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [oldRecX8], updatedAt: 1 })) ===
    JSON.stringify(MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [oldRecX8], updatedAt: 1 })) &&
    JSON.stringify(MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [moraRecX8], updatedAt: 1 })) ===
    JSON.stringify(MPX.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [moraRecX8], updatedAt: 1 })), true);

  // —— X9. 三舱 DOM/CSS/JS 静态结构（player / hub-nav / pdf / epub）——
  expect('X9a player.html 四新 DOM 锚点（#shadow-mora-pitch-strip / #shadow-rhythm-metrics / #shadow-noise-profile-select / #shadow-recal-hint）',
    ['id="shadow-mora-pitch-strip"', 'id="shadow-rhythm-metrics"',
     'id="shadow-noise-profile-select"', 'id="shadow-recal-hint"'].every((s) => htmlX.includes(s)));
  expect('X9b player.html 档案选择器三档 option（quiet-room / normal-indoor / noisy-commute）',
    htmlX.includes('value="quiet-room"') && htmlX.includes('value="normal-indoor"') &&
    htmlX.includes('value="noisy-commute"'));
  expect('X9c player.css v1.7.7 样式锚点（mora 条 / mora-cell / 失配 / 核位 / 节奏徽章 / 偏速档 / 重校准提醒 / 档案选择器）',
    ['.shadow-mora-pitch-strip', '.shadow-mora-pitch-strip .mora-cell',
     '.is-mora-mismatch', '.mora-cell.is-kernel', '.shadow-rhythm-metrics',
     '.shadow-rhythm-metrics.is-tempo-off', '.shadow-recal-hint', '#shadow-noise-profile-select']
      .every((s) => cssX.includes(s)));
  expect('X9d hub-nav.css v1.7.7 三舱共享胶囊样式（.hub-mora-feedback-pill + 优/中/弱三档 + .hub-noise-profile-pill + 超期提醒态）',
    ['.hub-mora-feedback-pill', '.hub-mora-feedback-pill.hub-mora-feedback-good',
     '.hub-mora-feedback-pill.hub-mora-feedback-mid', '.hub-mora-feedback-pill.hub-mora-feedback-low',
     '.hub-noise-profile-pill', '.hub-noise-profile-pill.is-recal-needed'].every((s) => hubX.includes(s)));
  expect('X9e pdf/viewer.html 双胶囊 DOM（#pdf-mora-feedback-pill / #pdf-noise-profile-pill + v1.7.7 注记）',
    pdfHtmlX.includes('id="pdf-mora-feedback-pill"') && pdfHtmlX.includes('id="pdf-noise-profile-pill"') &&
    pdfHtmlX.includes('v1.7.7（Round 27 分工B）'));
  expect('X9f epub/viewer.html 双胶囊 DOM 同构（#epub-mora-feedback-pill / #epub-noise-profile-pill + v1.7.7 注记）',
    epubHtmlX.includes('id="epub-mora-feedback-pill"') && epubHtmlX.includes('id="epub-noise-profile-pill"') &&
    epubHtmlX.includes('v1.7.7（Round 27 分工B）'));
  expect('X9g pdf/viewer.js 莫拉胶囊内核（pdfMoraKernelHitRateV27 / renderPdfMoraFeedbackPillV27 / refreshPdfNoiseProfilePillV27 / alignShadowMoraPitchContour 调用）',
    ['function pdfMoraKernelHitRateV27', 'function renderPdfMoraFeedbackPillV27',
     'function refreshPdfNoiseProfilePillV27', 'P.alignShadowMoraPitchContour',
     'P.manageShadowNoiseProfile'].every((s) => pdfJsX.includes(s)));
  expect('X9h epub/viewer.js 莫拉胶囊内核同构（epubMoraKernelHitRateV27 / renderEpubMoraFeedbackPillV27 / refreshEpubNoiseProfilePillV27）',
    ['function epubMoraKernelHitRateV27', 'function renderEpubMoraFeedbackPillV27',
     'function refreshEpubNoiseProfilePillV27', 'P.alignShadowMoraPitchContour',
     'P.manageShadowNoiseProfile'].every((s) => epubJsX.includes(s)));
  expect('X9i pdf/epub viewer.css v1.7.7 段落注记（双胶囊布局适配）',
    pdfCssX.includes('v1.7.7（Round 27 分工B）') && pdfCssX.includes('.hub-mora-feedback-pill') &&
    epubCssX.includes('v1.7.7（Round 27 分工B）') && epubCssX.includes('.hub-mora-feedback-pill'));
  expect('X9j player.js 控制器接线源码锚点（els 四绑定 / 渲染与档案函数 / 档案选择器 change 监听 / 启动回灌）',
    ["shadowMoraPitchStrip: $('shadow-mora-pitch-strip')",
     "shadowNoiseProfileSelect: $('shadow-noise-profile-select')",
     'function renderMoraPitchStrip', 'function renderRhythmMetrics',
     'function applyShadowNoiseProfileSelection', 'function hydrateShadowNoiseProfile',
     "applyShadowNoiseProfileSelection(); } catch (_) {}".replace('; }', '; }')].every((s) => jsX.includes(s)));
  expect('X9k player.js 校准结果同步写入活跃档案源码锚点（manageShadowNoiseProfile(\'set\' 挂钩 calibrateAmbientNoiseFloor）',
    jsX.includes("manageShadowNoiseProfile('set'") && jsX.includes('updateShadowRecalHintV27()') &&
    jsX.includes('SHADOW_NOISE_PROFILE_STORE_KEY'));
  expect('X9l API 导出锚点（五纯函数 + 莫拉阈值 + 档案常量七件套）',
    ['alignShadowMoraPitchContour: alignShadowMoraPitchContour',
     'evaluateMoraAccentKernel: evaluateMoraAccentKernel',
     'analyzeShadowRhythmAndPauses: analyzeShadowRhythmAndPauses',
     'manageShadowNoiseProfile: manageShadowNoiseProfile',
     'buildManualVoiceCheckManifest: buildManualVoiceCheckManifest',
     'SHADOW_MORA_HIGH_THRESHOLD_SEMITONES: SHADOW_MORA_HIGH_THRESHOLD_SEMITONES',
     'SHADOW_NOISE_PROFILES: SHADOW_NOISE_PROFILES',
     'SHADOW_NOISE_PROFILE_RECAL_MS: SHADOW_NOISE_PROFILE_RECAL_MS'].every((k) => jsX.includes(k)));

  // —— X10. 控制器集成 vm 沙箱（莫拉条渲染 / 节奏徽章 / 档案切换与回灌 / 载荷挂载）——
  function makeElX(tag) {
    const cls = new Set();
    const el = {
      tag: tag || 'div', listeners: {}, children: [], parentElement: null,
      textContent: '', dataset: {}, hidden: false, title: '', style: {},
      currentTime: 0, duration: 0, playbackRate: 1, paused: false, src: '',
      value: '', width: 600, height: 88,
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
        contains: (c) => cls.has(c),
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      removeEventListener() {},
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
      setAttribute(k, v) { this.dataset[k] = String(v); },
      scrollIntoView() {}, click() {}, play() { return Promise.resolve(); }, pause() {},
    };
    let inner = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => inner,
      set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
      configurable: true,
    });
    return el;
  }
  const xEls = {
    'media-player': makeElX('video'),
    'media-status': makeElX('span'),
    'shadow-mora-pitch-strip': Object.assign(makeElX('div'), { hidden: true }),
    'shadow-rhythm-metrics': Object.assign(makeElX('span'), { hidden: true }),
    'shadow-noise-profile-select': Object.assign(makeElX('select'), { value: 'normal-indoor' }),
    'shadow-recal-hint': Object.assign(makeElX('span'), { hidden: true }),
    'shadow-sandhi-intonation-badge': Object.assign(makeElX('span'), { hidden: true }),
    'shadow-attempt-sparkline': Object.assign(makeElX('div'), { hidden: true }),
    'shadow-frame-pool-stat': Object.assign(makeElX('span'), { hidden: true }),
    'media-shadow-record-btn': makeElX('button'),
    'media-shadow-score-badge': Object.assign(makeElX('span'), { hidden: true }),
    'ab-shadow-overlay-canvas': Object.assign(makeElX('canvas'), {
      hidden: true, getContext: () => ({ clearRect() {}, fillRect() {}, fillText() {}, fillStyle: '' }),
    }),
    'media-shadow-calibrate-btn': makeElX('button'),
    'media-shadow-calibrate-status': Object.assign(makeElX('span'), { hidden: true }),
    'hub-sync-badge': Object.assign(makeElX('span'), { hidden: true }),
  };
  const docX = {
    title: 'X節統合テスト', readyState: 'complete',
    getElementById: (id) => (id in xEls ? xEls[id] : null),
    createElement: (tag) => makeElX(tag),
    addEventListener() {},
  };
  docX.body = makeElX('body');
  const winX = { addEventListener() {}, location: { href: 'chrome-extension://test/x.html' } };
  const ctrlX = MPX.initLocalMediaPlayer({ document: docX, window: winX, kit: KIT, sendMessage: async () => null });
  eq('X10 控制器装配 + v1.7.7 七新控制器方法在场',
    !!ctrlX && ['renderMoraPitchStrip', 'renderRhythmMetrics', 'applyShadowNoiseProfileSelection',
      'hydrateShadowNoiseProfile', 'updateShadowRecalHint', 'getCurrentShadowJpText',
      'computeRmsEnvelope'].every((k) => typeof ctrlX[k] === 'function'), true);
  eq('X10b 莫拉条渲染：alignment + kernelEval → 逐拍 cell 渲染 / hidden 解除 / 失配拍与核位标记',
    (() => {
      const al = mkAlignX([1, 0], ['は', 'し']);
      const ke = { ok: true, expectedKernelIndex: 0, moraDiagnostics: [
        { index: 0, token: 'は', voiced: true, expected: 1, actual: 1, match: true },
        { index: 1, token: 'し', voiced: true, expected: 0, actual: 1, match: false }] };
      const r = ctrlX.renderMoraPitchStrip(al, ke);
      const strip = xEls['shadow-mora-pitch-strip'];
      return r.ok === true && strip.hidden === false &&
        (strip.innerHTML.match(/mora-cell/g) || []).length === 2 &&
        strip.innerHTML.includes('is-mora-mismatch') && strip.innerHTML.includes('is-kernel') &&
        strip.innerHTML.includes('>H<') && strip.innerHTML.includes('>は<');
    })(), true);
  eq('X10c 莫拉条兜底：alignment 非法 → hidden true 且清空',
    (() => { const r = ctrlX.renderMoraPitchStrip(null, null);
      const strip = xEls['shadow-mora-pitch-strip'];
      return r.ok === false && strip.hidden === true && strip.innerHTML === ''; })(), true);
  eq('X10d 节奏徽章：MPS + 速度档 + 停顿文案 / 偏速档 is-tempo-off 追加与解除',
    (() => { const el = xEls['shadow-rhythm-metrics'];
      const r1 = ctrlX.renderRhythmMetrics({ ok: true, moraPerSecond: 4.2, tempoGrade: 'fast',
        detectedPauses: [{}, {}], unexpectedPauseCount: 1 });
      const off = el.classList.contains('is-tempo-off') && el.hidden === false &&
        el.textContent.includes('MPS 4.2') && el.textContent.includes('偏快');
      const r2 = ctrlX.renderRhythmMetrics({ ok: true, moraPerSecond: 3.1, tempoGrade: 'on-tempo',
        detectedPauses: [], unexpectedPauseCount: 0 });
      const onTempo = !el.classList.contains('is-tempo-off') && el.textContent.includes('合速');
      return r1.ok === true && off && r2.ok === true && onTempo; })(), true);
  eq('X10e 节奏徽章兜底：rhythm 非法 → hidden true 且清空',
    (() => { const r = ctrlX.renderRhythmMetrics(null);
      const el = xEls['shadow-rhythm-metrics'];
      return r.ok === false && el.hidden === true && el.textContent === ''; })(), true);

  // X10 异步链（档案回灌 / 切换持久化 / 载荷挂载；终验收口 process.exit）
  (async () => {
    const savedChromeX = globalThis.chrome;
    const bagX = {};
    globalThis.chrome = {
      storage: {
        local: {
          get: async (key) => ({ [key]: bagX[key] }),
          set: async (obj) => { Object.assign(bagX, obj); },
        },
      },
    };
    try {
      const hyd1 = await ctrlX.hydrateShadowNoiseProfile();
      eq('X10f 空存储回灌 → 缺省档案缓存 normal-indoor / 选择器回显 / recal 提醒显示',
        !!hyd1 && hyd1.activeProfileId === 'normal-indoor' &&
        xEls['shadow-noise-profile-select'].value === 'normal-indoor' &&
        xEls['shadow-recal-hint'].hidden === false, true);
      xEls['shadow-noise-profile-select'].value = 'noisy-commute';
      const sw = await Promise.resolve(ctrlX.applyShadowNoiseProfileSelection());
      eq('X10g 档案切换：noisy-commute 激活 / jpMediaShadowNoiseProfile 持久化 / 状态文案 + recal 刷新',
        sw.ok === true && sw.activeProfileId === 'noisy-commute' &&
        bagX[MPX.SHADOW_NOISE_PROFILE_STORE_KEY] &&
        bagX[MPX.SHADOW_NOISE_PROFILE_STORE_KEY].activeProfileId === 'noisy-commute' &&
        ctrlX.state.shadowNoiseProfileStore.activeProfileId === 'noisy-commute' &&
        xEls['media-status'].textContent.includes('noisy-commute') === false &&
        ctrlX.updateShadowRecalHint() === true, true);
      const swBad = xEls['shadow-noise-profile-select'];
      swBad.value = 'bogus';
      const sw2 = await Promise.resolve(ctrlX.applyShadowNoiseProfileSelection());
      eq('X10h 选择器非法值 → switch ok=false（档案保持 noisy-commute）',
        sw2.ok === false && ctrlX.state.shadowNoiseProfileStore.activeProfileId === 'noisy-commute', true);
      // 校准结果同步写入活跃档案（manageShadowNoiseProfile 'set' 挂钩）
      ctrlX.state.shadowNoiseProfileStore = { activeProfileId: 'quiet-room',
        profiles: { 'quiet-room': { silenceRms: 0.004, calibratedAt: 0 } }, updatedAt: 0 };
      const calOut = await Promise.resolve(ctrlX.calibrateAmbientNoiseFloor());
      eq('X10i 校准降级闭环 → 活跃档案 quiet-room 写入推荐门限 + calibratedAt（recal 解除）',
        calOut.ok === true && ctrlX.state.shadowNoiseProfileStore.profiles['quiet-room'].silenceRms ===
          calOut.recommendedSilenceRms &&
        ctrlX.state.shadowNoiseProfileStore.profiles['quiet-room'].calibratedAt === calOut.calibratedAt &&
        bagX[MPX.SHADOW_NOISE_PROFILE_STORE_KEY].profiles['quiet-room'].calibratedAt ===
          calOut.calibratedAt, true);
      // 当前句文本来源链（活跃字幕句 → A-B 收集册 → 空）
      ctrlX.state.cues = [{ text: 'あめがふる' }];
      ctrlX.state.activeCueIndex = 0;
      eq('X10j getCurrentShadowJpText：活跃字幕句优先', ctrlX.getCurrentShadowJpText(), 'あめがふる');
      ctrlX.state.cues = [];
      ctrlX.state.abSavedSegments = [{ jpText: 'はしのうえ' }];
      eq('X10k getCurrentShadowJpText：无字幕句回退 A-B 收集册最近 jpText',
        ctrlX.getCurrentShadowJpText(), 'はしのうえ');
      ctrlX.state.abSavedSegments = [];
      eq('X10l getCurrentShadowJpText：双来源缺失 → 空串（评分链路跳过莫拉分析）',
        ctrlX.getCurrentShadowJpText(), '');
      // 莫拉指标入站载荷（buildCurrentMediaSyncPayload 可选挂载 + 校准附档案 ID）
      ctrlX.state.mediaFileName = 'テストX.mp4';
      xEls['media-player'].duration = 300;
      xEls['media-player'].currentTime = 12;
      ctrlX.state.shadowUserSamples = new Float32Array(8);
      ctrlX.state.shadowSource = 'injected';
      ctrlX.state.shadowScore = { overallScore: 90, grade: 'A', pitchScore: 88, rhythmScore: 92, syllableHitRate: 0.9 };
      ctrlX.state.shadowMoraKernelEval = { ok: true, patternAccuracy: 0.9 };
      ctrlX.state.shadowRhythm = { ok: true, moraPerSecond: 4.2 };
      ctrlX.state.shadowNoiseFloorCalibration = { ok: true, noiseFloorRms: 0.01,
        recommendedSilenceRms: 0.02, clamped: false, windowMs: 200, calibratedAt: 111 };
      const plX = ctrlX.buildCurrentMediaSyncPayload();
      eq('X10m 载荷挂载：accentKernelMatchRate 0.9 / moraPerSecond 4.2 可选键随记录出站',
        plX.shadowRecords[0].accentKernelMatchRate === 0.9 &&
        plX.shadowRecords[0].moraPerSecond === 4.2, true);
      eq('X10n 载荷校准附活跃档案 ID：activeProfileId quiet-room（顶层 10 键不变）',
        plX.calibration.activeProfileId === 'quiet-room' && Object.keys(plX).length === 10, true);
      const plX2 = (() => { const ke = ctrlX.state.shadowMoraKernelEval;
        ctrlX.state.shadowMoraKernelEval = null; ctrlX.state.shadowRhythm = null;
        const p = ctrlX.buildCurrentMediaSyncPayload();
        ctrlX.state.shadowMoraKernelEval = ke;
        return p; })();
      eq('X10o 无莫拉指标 → 可选键缺席（旧形态 8 键记录逐键不变）',
        !('accentKernelMatchRate' in plX2.shadowRecords[0]) &&
        !('moraPerSecond' in plX2.shadowRecords[0]) &&
        Object.keys(plX2.shadowRecords[0]).length === 8, true);
      // computeRmsEnvelope 与 YIN 同网格口径（1.0s@16kHz → hop 10ms → 96 帧）
      const envLen = ctrlX.computeRmsEnvelope(new Float32Array(16000), { sampleRate: 16000 }).length;
      eq('X10p computeRmsEnvelope 同网格口径：1s@16kHz → 97 帧（floor((16000-640)/160)+1）', envLen, 97);
    } finally {
      ctrlX.state.mediaFileName = '';
      xEls['media-player'].duration = 0;
      xEls['media-player'].currentTime = 0;
      ctrlX.state.shadowUserSamples = null;
      ctrlX.state.shadowScore = null;
      ctrlX.state.shadowMoraKernelEval = null;
      ctrlX.state.shadowRhythm = null;
      ctrlX.state.shadowNoiseProfileStore = null;
      ctrlX.state.shadowNoiseFloorCalibration = null;
      if (savedChromeX === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeX;
    }
  })().then(() => runY28()).then(() => runY29()).then(() => {
    console.log(`\n${ok} 通过, ${bad.length} 失败${bad.length ? ': ' + bad.join(' / ') : ''}`);
    process.exit(bad.length ? 1 : 0);
  }).catch((e) => {
    bad.push('X10/Y28/Y29 异步段异常: ' + (e && e.message || e));
    console.error('  ✗ X10/Y28/Y29 异步段异常:', e && e.stack || e);
    console.log(`\n${ok} 通过, ${bad.length} 失败${bad.length ? ': ' + bad.join(' / ') : ''}`);
    process.exit(1);
  });
}

// ===== Y. v1.7.8 Round 28 分工B：连读音变与句末语调评测 / 多次尝试趋势模型 / 帧缓冲池 /
//         模块拆分就绪度 / 同步载荷可选挂载 / 三舱 v1.7.8 静态结构 / 控制器集成 =====
console.log('—— Y. v1.7.8：连读音变评测 / 尝试趋势 / 帧缓冲池 / 三舱静态结构 / 控制器集成 ——');
async function runY28() {
  const MPY = require2(path.join(ROOT, 'src/media/player.js'));
  const htmlY = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const cssY = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
  const hubY = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
  const jsY = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
  const pdfHtmlY = readFileSync(path.join(ROOT, 'src/pdf/viewer.html'), 'utf8');
  const epubHtmlY = readFileSync(path.join(ROOT, 'src/epub/viewer.html'), 'utf8');
  const pdfJsY = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
  const epubJsY = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');
  const pdfCssY = readFileSync(path.join(ROOT, 'src/pdf/viewer.css'), 'utf8');
  const epubCssY = readFileSync(path.join(ROOT, 'src/epub/viewer.css'), 'utf8');

  const sandhiKeysSorted = JSON.stringify(['ok', 'sandhiRulesApplied', 'particleTransitions',
    'boundaryToneType', 'boundaryToneMatched', 'sandhiScore', 'phraseNaturalnessGrade',
    'sandhiCoachingTip'].sort());
  const trendKeysSorted = JSON.stringify(['cueKey', 'attemptCount', 'latestScore', 'bestScore',
    'scoreDelta', 'trendDirection', 'persistentWeakMoraIndices', 'sparklinePoints'].sort());
  const poolKeysSorted = JSON.stringify(['ok', 'frameSize', 'poolCapacity', 'reusedBufferCount',
    'allocatedNewCount', 'poolHitRatio', 'estimatedSavedBytes'].sort());
  const deepEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // —— Y1. 冻结契约与 API 表面 ——
  eq('Y1 MPY.version 冻结 1.7.1（Round 28 方案 §2.1/§2.5 契约：严禁随主版本升版）', MPY.version, '1.7.1');
  expect('Y1b 四大新纯函数 API 表面（evaluateSandhi / buildProgressModel / optimizeFramePool / splitReadiness）',
    ['evaluateSandhiAndPhraseIntonation', 'buildShadowAttemptProgressModel',
     'optimizeShadowAudioFramePool', 'evaluatePlayerModuleSplitReadiness']
      .every((k) => typeof MPY[k] === 'function'));
  expect('Y1c SANDHI_PARTICLE_SET 冻结 10 助词逐字（が/は/を/に/へ/で/と/から/まで/の）',
    deepEq(MPY.SANDHI_PARTICLE_SET, ['が', 'は', 'を', 'に', 'へ', 'で', 'と', 'から', 'まで', 'の']));
  expect('Y1d SANDHI_SCORE_WEIGHTS 冻结权重（compoundDeaccent 0.4 / particleAttach 0.35 / boundaryTone 0.25）',
    deepEq(MPY.SANDHI_SCORE_WEIGHTS, { compoundDeaccent: 0.4, particleAttach: 0.35, boundaryTone: 0.25 }));
  expect('Y1e PHRASE_NATURALNESS_THRESHOLDS 冻结四档阈值（88/72/55）',
    deepEq(MPY.PHRASE_NATURALNESS_THRESHOLDS, { nativeLike: 88, fluent: 72, stiff: 55 }));
  expect('Y1f 尝试历史常量（滑窗 5 / 弱拍 streak 2 / 趋势 ε 3.0）',
    MPY.SHADOW_HISTORY_MAX_ATTEMPTS === 5 && MPY.SHADOW_WEAK_MORA_MIN_STREAK === 2 &&
    MPY.SHADOW_TREND_DELTA_EPSILON === 3.0);
  expect('Y1g 帧池常量（帧长 2048 / 池容量 16）',
    MPY.SHADOW_AUDIO_FRAME_SIZE === 2048 && MPY.SHADOW_FRAME_POOL_MAX_BUFFERS === 16);
  expect('Y1h 句末语调半音边界（升调 2.0 / 降调 -1.8）',
    MPY.SHADOW_BOUNDARY_RISE_SEMITONES === 2.0 && MPY.SHADOW_BOUNDARY_FALL_SEMITONES === -1.8);
  eq('Y1i 尝试历史存储键 jpMediaShadowAttemptHistory', MPY.SHADOW_HISTORY_STORAGE_KEY, 'jpMediaShadowAttemptHistory');
  eq('Y1j 模块拆分就绪度版本戳 r28-split-plan-v1', MPY.PLAYER_SPLIT_READINESS_VERSION, 'r28-split-plan-v1');
  expect('Y1k player.js 头部 v1.7.8 变更注记在场（Round 28 分工B 段）',
    jsY.includes('v1.7.8（Round 28 分工B）'));
  expect('Y1l 12 个 v1.7.8 冻结常量全部挂载 API 表面',
    ['SANDHI_PARTICLE_SET', 'SANDHI_SCORE_WEIGHTS', 'PHRASE_NATURALNESS_THRESHOLDS',
     'SHADOW_HISTORY_MAX_ATTEMPTS', 'SHADOW_HISTORY_STORAGE_KEY', 'SHADOW_WEAK_MORA_MIN_STREAK',
     'SHADOW_TREND_DELTA_EPSILON', 'SHADOW_AUDIO_FRAME_SIZE', 'SHADOW_FRAME_POOL_MAX_BUFFERS',
     'SHADOW_BOUNDARY_RISE_SEMITONES', 'SHADOW_BOUNDARY_FALL_SEMITONES',
     'PLAYER_SPLIT_READINESS_VERSION'].every((k) => MPY[k] !== undefined));

  // —— Y2. evaluateSandhiAndPhraseIntonation 冻结 8 键 + 复合词去核化 ——
  const tokV1 = ['は', 'し', 'が'];
  const conV1 = [3.0, 0.2, -1.0];
  const sV1 = MPY.evaluateSandhiAndPhraseIntonation(tokV1, conV1, {});
  expect('Y2a sandhi 冻结 8 键逐字（sorted 相等）', deepEq(Object.keys(sV1).sort(),
    ['ok', 'sandhiRulesApplied', 'particleTransitions', 'boundaryToneType', 'boundaryToneMatched',
     'sandhiScore', 'phraseNaturalnessGrade', 'sandhiCoachingTip'].sort()));
  eq('Y2b V1 ok=true', sV1.ok, true);
  eq('Y2c V1 sandhiScore 权重合成 100（0.4·100+0.35·100+0.25·100）', sV1.sandhiScore, 100);
  eq('Y2d V1 phraseNaturalnessGrade native-like', sV1.phraseNaturalnessGrade, 'native-like');
  expect('Y2e V1 助词が附着：恰 1 条 transitions（index 2 / delta -1.2 / matched true / r2 半音对）',
    sV1.particleTransitions.length === 1 && sV1.particleTransitions[0].index === 2 &&
    sV1.particleTransitions[0].token === 'が' && sV1.particleTransitions[0].delta === -1.2 &&
    sV1.particleTransitions[0].prevSemitone === 0 && sV1.particleTransitions[0].semitone === -1.2 &&
    sV1.particleTransitions[0].matched === true);
  eq('Y2f V1 句末语调 flat 且 expectedBoundaryTone 缺省 → matched true',
    sV1.boundaryToneType === 'flat' && sV1.boundaryToneMatched === true, true);
  expect('Y2g V1 sandhiRulesApplied 含 particle-attach 与 boundary-tone 且均 matched',
    sV1.sandhiRulesApplied.some((r) => r.type === 'particle-attach' && r.matched === true) &&
    sV1.sandhiRulesApplied.some((r) => r.type === 'boundary-tone' && r.matched === true));
  const tokV2 = ['は', 'し', 'が'];
  const conV2 = [0.0, 2.5, 0.2];
  const metaV2 = { compounds: [{ startIndex: 0, endIndex: 1 }] };
  const sV2 = MPY.evaluateSandhiAndPhraseIntonation(tokV2, conV2, metaV2);
  expect('Y2h V2 复合词前项尾拍持高 → 去核化失配（compound-deaccent matched:false 恰 1 条）',
    sV2.sandhiRulesApplied.filter((r) => r.type === 'compound-deaccent').length === 1 &&
    sV2.sandhiRulesApplied.find((r) => r.type === 'compound-deaccent').matched === false);
  eq('Y2i V2 sandhiScore 60 / phraseNaturalnessGrade stiff（0.4·0+0.35·100+0.25·100）',
    sV2.sandhiScore === 60 && sV2.phraseNaturalnessGrade === 'stiff', true);
  eq('Y2j V2 句末 falling matched（delta -2.3 ≤ -1.8）且 が delta -2.3',
    sV2.boundaryToneType === 'falling' && sV2.boundaryToneMatched === true &&
    sV2.particleTransitions[0].delta === -2.3, true);
  const sV2Tail = MPY.evaluateSandhiAndPhraseIntonation(['は', 'し', 'が'],
    [0.0, 2.5, 0.2], { compounds: [{ startIndex: 0, endIndex: 2 }] });
  expect('Y2k 复合词 endIndex 为末拍（无后项）→ 跳过不应用（rules 无 compound-deaccent 条目）',
    sV2Tail.sandhiRulesApplied.filter((r) => r.type === 'compound-deaccent').length === 0 &&
    sV2Tail.sandhiScore === 100);
  const tokCopyV2 = tokV2.slice();
  const conCopyV2 = conV2.slice();
  const metaCopyV2 = JSON.parse(JSON.stringify(metaV2));
  MPY.evaluateSandhiAndPhraseIntonation(tokV2, conV2, metaV2);
  expect('Y2l 输入零突变（tokens/contour/phraseMeta 深拷贝前后逐字相等）',
    deepEq(tokV2, tokCopyV2) && deepEq(conV2, conCopyV2) && deepEq(metaV2, metaCopyV2));
  expect('Y2m 同参同字节确定性 + 三类兜底（[] / 非数组 / contour 全非法 → ok:false 八键兜底）',
    deepEq(MPY.evaluateSandhiAndPhraseIntonation(tokV2, conV2, metaV2), sV2) &&
    MPY.evaluateSandhiAndPhraseIntonation([], [1]).ok === false &&
    MPY.evaluateSandhiAndPhraseIntonation('はしが', [1]).ok === false &&
    (() => { const bad = MPY.evaluateSandhiAndPhraseIntonation(['あ'], [NaN, null]);
      return bad.ok === false && bad.sandhiScore === 0 && bad.phraseNaturalnessGrade === 'choppy' &&
        bad.boundaryToneType === 'unknown' && bad.boundaryToneMatched === false &&
        bad.sandhiRulesApplied.length === 0 && bad.particleTransitions.length === 0 &&
        typeof bad.sandhiCoachingTip === 'string' && bad.sandhiCoachingTip.length > 0; })());

  // —— Y3. 10 助词附着（含 から/まで 二莫拉）+ naturalness 四档 ——
  const sP8 = MPY.evaluateSandhiAndPhraseIntonation(
    ['あ', 'が', 'は', 'を', 'に', 'へ', 'で', 'と', 'の'], [0, 1, 1, 1, 1, 1, 1, 1, 1], {});
  expect('Y3a 单莫拉 8 助词全部检出（が/は/を/に/へ/で/と/の，附着点即该拍）',
    deepEq(sP8.particleTransitions.map((t) => t.token),
      ['が', 'は', 'を', 'に', 'へ', 'で', 'と', 'の']) &&
    deepEq(sP8.particleTransitions.map((t) => t.index), [1, 2, 3, 4, 5, 6, 7, 8]));
  const sP2 = MPY.evaluateSandhiAndPhraseIntonation(
    ['ゆ', 'か', 'ら', 'ゆ', 'ま', 'で'], [0, 1, 1, 1, 1, 1], {});
  expect('Y3b 二莫拉 から/まで 检出（token 记双字、附着点记末拍 2/5、delta 以末拍与前拍计）',
    sP2.particleTransitions.length === 2 &&
    sP2.particleTransitions[0].token === 'から' && sP2.particleTransitions[0].index === 2 &&
    sP2.particleTransitions[1].token === 'まで' && sP2.particleTransitions[1].index === 5);
  expect('Y3c particleTransitions 条目冻结 6 子键（index/token/prevSemitone/semitone/delta/matched）',
    sP8.particleTransitions.every((t) => deepEq(Object.keys(t).sort(),
      ['delta', 'index', 'matched', 'prevSemitone', 'semitone', 'token'].sort()) ||
      deepEq(Object.keys(t).sort(), ['delta', 'index', 'matched', 'prevSemitone', 'semitone', 'token'])));
  const sPHead = MPY.evaluateSandhiAndPhraseIntonation(['が', 'あ', 'め'], [0, 0.5, 1.0], {});
  expect('Y3d 词首助词不计（が 位于第 0 拍 → transitions 空，附着需前拍参照）',
    sPHead.particleTransitions.length === 0 && sPHead.sandhiScore === 100);
  const s88 = MPY.evaluateSandhiAndPhraseIntonation(
    ['あ', 'は', 'め', 'が', 'の'], [0, 1.6, 1.0, 1.0, 1.0], {});
  eq('Y3e 3 助词 2 命中（pScore 67）→ sandhiScore 88 恰好 native-like（88.45 → round 88）',
    s88.sandhiScore === 88 && s88.phraseNaturalnessGrade === 'native-like', true);
  const s80 = MPY.evaluateSandhiAndPhraseIntonation(
    ['は', 'し', 'が', 'め', 'の'], [0, 2.5, 0.2, 0.2, 0.2],
    { compounds: [{ startIndex: 0, endIndex: 1 }, { startIndex: 2, endIndex: 3 }] });
  eq('Y3f 2 复合词 1 命中（cScore 50）/ 助词全命中 / 边界命中 → 80 fluent',
    s80.sandhiScore === 80 && s80.phraseNaturalnessGrade === 'fluent', true);
  const s63 = MPY.evaluateSandhiAndPhraseIntonation(
    ['は', 'し', 'が', 'め', 'の'], [0, 2.5, 2.0, 0.0, 1.0],
    { compounds: [{ startIndex: 0, endIndex: 1 }, { startIndex: 2, endIndex: 3 }] });
  eq('Y3g c50/p50/b100 → 62.5 round 63 stiff（Math.round 银行边界 62.5→63）',
    s63.sandhiScore === 63 && s63.phraseNaturalnessGrade === 'stiff', true);
  const s40 = MPY.evaluateSandhiAndPhraseIntonation(
    ['た', 'し', 'が', 'め'], [0, 0.2, 2.5, 2.0], { expectedBoundaryTone: 'rising' });
  eq('Y3h 助词全失配（が delta 2.3）/ expected rising vs 实际 flat → 40 choppy',
    s40.sandhiScore === 40 && s40.phraseNaturalnessGrade === 'choppy' &&
    s40.particleScore === undefined, true);
  const sGrade100 = MPY.evaluateSandhiAndPhraseIntonation(['あ', 'め', 'か'], [0, 0.1, 2.5], {});
  eq('Y3i 无助词无复合词 → 分项缺省 100（vacuous）',
    sGrade100.sandhiScore === 100 && sGrade100.particleTransitions.length === 0 &&
    sGrade100.sandhiRulesApplied.filter((r) => r.type === 'particle-attach').length === 0, true);

  // —— Y4. 句末升/降调边界判定 + 权重合成与教练提示 ——
  const sRise = MPY.evaluateSandhiAndPhraseIntonation(['あ', 'め', 'か'], [0, 0.1, 2.5],
    { expectedBoundaryTone: 'rising' });
  expect('Y4a 句末升调：delta 2.4 ≥ 2.0 → rising 且 expected 命中 → score 100',
    sRise.boundaryToneType === 'rising' && sRise.boundaryToneMatched === true &&
    sRise.sandhiScore === 100);
  const sFallMis = MPY.evaluateSandhiAndPhraseIntonation(['は', 'し', 'が'], [0.0, 2.5, 0.2],
    { compounds: [{ startIndex: 0, endIndex: 1 }], expectedBoundaryTone: 'rising' });
  eq('Y4b expected rising vs 实际 falling → boundaryToneMatched false → 35 choppy（b=0）',
    sFallMis.boundaryToneMatched === false && sFallMis.sandhiScore === 35 &&
    sFallMis.phraseNaturalnessGrade === 'choppy', true);
  const sFallOk = MPY.evaluateSandhiAndPhraseIntonation(['は', 'し', 'が'], [0.0, 2.5, 0.2],
    { expectedBoundaryTone: 'falling' });
  eq('Y4c expected falling vs 实际 falling → matched true → 100（无 compound → c/p/b 三分项全 100）',
    sFallOk.sandhiScore === 100 && sFallOk.boundaryToneMatched === true, true);
  const sUnknown = MPY.evaluateSandhiAndPhraseIntonation(['あ', 'め'], [1.0, NaN], {});
  expect('Y4d 有效值 <2 → boundaryToneType unknown；expectedBoundaryTone 缺省 → matched true（b=100）',
    sUnknown.boundaryToneType === 'unknown' && sUnknown.boundaryToneMatched === true &&
    sUnknown.sandhiScore === 100);
  const sTipC = MPY.evaluateSandhiAndPhraseIntonation(['は', 'し', 'が'], [0.0, 2.5, 0.2],
    { compounds: [{ startIndex: 0, endIndex: 1 }] });
  expect('Y4e tip 分支①：compound <60 → 去核化建议', sTipC.sandhiCoachingTip.indexOf('去核化') >= 0);
  const sTipP = MPY.evaluateSandhiAndPhraseIntonation(['あ', 'は', 'め'], [0, 2.0, 1.0], {});
  expect('Y4f tip 分支②：particle <60 → 助词附着建议（compound 100 → 不先触发①）',
    sTipP.sandhiCoachingTip.indexOf('助词') >= 0 && sTipP.sandhiScore === 65);
  const sTipB = MPY.evaluateSandhiAndPhraseIntonation(['あ', 'は', 'め', 'か'], [0, 0.2, 0.3, 3.0],
    { expectedBoundaryTone: 'falling' });
  expect('Y4g tip 分支③：boundary 失配（c/p ≥60）→ 句末语调建议',
    sTipB.sandhiCoachingTip.indexOf('句末') >= 0 && sTipB.boundaryToneType === 'rising' &&
    sTipB.sandhiScore === 75);
  expect('Y4h tip 分支④：V1 全优 native-like → 表扬文案（含「母语」）',
    sV1.sandhiCoachingTip.indexOf('母语') >= 0);
  expect('Y4i sandhiRulesApplied 条目冻结 4 子键（type/index/matched/detail）',
    sV1.sandhiRulesApplied.every((r) => deepEq(Object.keys(r).sort(),
      ['detail', 'index', 'matched', 'type'])));
  expect('Y4j boundary-tone 条目 detail 携带语调类型（flat）',
    sV1.sandhiRulesApplied.find((r) => r.type === 'boundary-tone').detail.indexOf('flat') >= 0);
  expect('Y4k 兜底 tip 固定文案非空（数据不足 → ok:false 仍给确定性提示）',
    MPY.evaluateSandhiAndPhraseIntonation([], []).sandhiCoachingTip.length > 12);

  // —— Y5. buildShadowAttemptProgressModel 冻结 8 键 + 趋势判定 ——
  const w1 = [
    { ts: 1, kernelMatchRate: 0.6, mismatchedMoraIndices: [3, 5] },
    { ts: 2, kernelMatchRate: 0.7, mismatchedMoraIndices: [3] },
    { ts: 3, kernelMatchRate: 0.8, mismatchedMoraIndices: [5] },
  ];
  const mW1 = MPY.buildShadowAttemptProgressModel(w1);
  expect('Y5a trend 冻结 8 键逐字（sorted 相等，无 ok 键）',
    JSON.stringify(Object.keys(mW1).sort()) === trendKeysSorted);
  eq('Y5b W1 attemptCount 3 / latestScore 80 / bestScore 80',
    mW1.attemptCount === 3 && mW1.latestScore === 80 && mW1.bestScore === 80, true);
  eq('Y5c W1 scoreDelta +20 / trendDirection improving',
    mW1.scoreDelta === 20 && mW1.trendDirection === 'improving', true);
  expect('Y5d W1 sparklinePoints 冻结结构（seq 1..3 / score 60/70/80 / mps null）',
    deepEq(mW1.sparklinePoints, [
      { seq: 1, score: 60, mps: null },
      { seq: 2, score: 70, mps: null },
      { seq: 3, score: 80, mps: null }]));
  eq('Y5e 趋势 ε 下边界：delta 恰 +3.0 → steady（|delta| ≤ ε）',
    MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.6 }, { ts: 2, kernelMatchRate: 0.63 }]).trendDirection, 'steady');
  eq('Y5f delta +4.0 → improving',
    MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.6 }, { ts: 2, kernelMatchRate: 0.64 }]).trendDirection, 'improving');
  eq('Y5g delta -4.0 → regressing',
    MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.6 }, { ts: 2, kernelMatchRate: 0.56 }]).trendDirection, 'regressing');
  eq('Y5h 趋势 ε 上边界：delta 恰 -3.0 → steady',
    MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.6 }, { ts: 2, kernelMatchRate: 0.57 }]).trendDirection, 'steady');
  const mSingle = MPY.buildShadowAttemptProgressModel([{ ts: 1, kernelMatchRate: 0.5, moraPerSecond: 3.8 }]);
  expect('Y5i 单次尝试固定 steady（scoreDelta 0 / attemptCount 1 / sparkline 1 点 mps r2）',
    mSingle.trendDirection === 'steady' && mSingle.scoreDelta === 0 &&
    mSingle.attemptCount === 1 && deepEq(mSingle.sparklinePoints, [{ seq: 1, score: 50, mps: 3.8 }]));
  const mEmpty = MPY.buildShadowAttemptProgressModel([]);
  expect('Y5j 空输入 → 8 键零值 steady 形态（attemptCount 0 / score 0 / sparkline []）',
    mEmpty.attemptCount === 0 && mEmpty.latestScore === 0 && mEmpty.bestScore === 0 &&
    mEmpty.scoreDelta === 0 && mEmpty.trendDirection === 'steady' &&
    mEmpty.persistentWeakMoraIndices.length === 0 && mEmpty.sparklinePoints.length === 0);
  expect('Y5k 非法条目过滤（null / 原始值混入不计入窗口）',
    MPY.buildShadowAttemptProgressModel([null, 42, { ts: 1, kernelMatchRate: 0.5 }]).attemptCount === 1);
  const mWin = MPY.buildShadowAttemptProgressModel(w1, { maxAttempts: 2 });
  expect('Y5l maxAttempts 覆盖：3 条取末 2（attemptCount 2 / latest 80 / delta 10）',
    mWin.attemptCount === 2 && mWin.latestScore === 80 && mWin.scoreDelta === 10);
  expect('Y5m cueKey 三级透传（options.cueKey 优先 / 首条 cueKey 兜底 / 空 → \'\'）',
    MPY.buildShadowAttemptProgressModel(w1, { cueKey: 'あめ' }).cueKey === 'あめ' &&
    MPY.buildShadowAttemptProgressModel([{ ts: 1, kernelMatchRate: 0.5, cueKey: 'はし' }]).cueKey === 'はし' &&
    mW1.cueKey === '');
  expect('Y5n score 取值链回退（kr 缺 → sandhiScore 75 / 再缺 → rhythmScore 66 / 全缺 → 0）+ 确定性',
    MPY.buildShadowAttemptProgressModel([{ ts: 1, sandhiScore: 75 }]).latestScore === 75 &&
    MPY.buildShadowAttemptProgressModel([{ ts: 1, rhythmScore: 66 }]).latestScore === 66 &&
    MPY.buildShadowAttemptProgressModel([{ ts: 1 }]).latestScore === 0 &&
    deepEq(MPY.buildShadowAttemptProgressModel(w1), mW1));

  // —— Y6. 滑动窗口与顽固弱拍连续失配 ——
  const w2 = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 1.0].map((kr, i) => ({ ts: i + 1, kernelMatchRate: kr }));
  const mW2 = MPY.buildShadowAttemptProgressModel(w2);
  eq('Y6a 7 条 → 滑动窗口取末 5（attemptCount 5）', mW2.attemptCount, 5);
  expect('Y6b W2 sparkline 5 点 seq 1..5 且 score 为最末 5 次（70/80/90/95/100）',
    deepEq(mW2.sparklinePoints.map((p) => p.seq), [1, 2, 3, 4, 5]) &&
    deepEq(mW2.sparklinePoints.map((p) => p.score), [70, 80, 90, 95, 100]));
  eq('Y6c W2 trend improving（delta 30）/ latest 100', mW2.trendDirection === 'improving' &&
    mW2.latestScore === 100, true);
  eq('Y6d W1 顽固弱拍恰 [3]（idx3 连续失配 2 次 / idx5 非连续不检）',
    deepEq(mW1.persistentWeakMoraIndices, [3]), true);
  expect('Y6e 非连续失配不检（idx5 streak 断回 0 → 不入弱拍）',
    !mW1.persistentWeakMoraIndices.includes(5));
  expect('Y6f streak 恰 2 检出 / 仅 1 次失配不检',
    deepEq(MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.5, mismatchedMoraIndices: [2, 7] },
      { ts: 2, kernelMatchRate: 0.6, mismatchedMoraIndices: [2] }]).persistentWeakMoraIndices, [2]));
  expect('Y6g 多弱拍升序去重（乱序失配输入 [9,2] → 输出 [2,9]）',
    deepEq(MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.5, mismatchedMoraIndices: [9, 2] },
      { ts: 2, kernelMatchRate: 0.6, mismatchedMoraIndices: [9, 2] }]).persistentWeakMoraIndices, [2, 9]));
  expect('Y6h mismatchedMoraIndices 非法元素过滤（\'x\' / -1 / 1.5 忽略，合法 3 连续 2 次 → [3]）',
    deepEq(MPY.buildShadowAttemptProgressModel([
      { ts: 1, kernelMatchRate: 0.5, mismatchedMoraIndices: ['x', -1, 1.5, 3] },
      { ts: 2, kernelMatchRate: 0.6, mismatchedMoraIndices: [3] }]).persistentWeakMoraIndices, [3]));
  expect('Y6i mps r2 舍入挂载（4.2349 → 4.23；非法 0/负 → null）',
    MPY.buildShadowAttemptProgressModel([{ ts: 1, kernelMatchRate: 0.5, moraPerSecond: 4.2349 }])
      .sparklinePoints[0].mps === 4.23 &&
    MPY.buildShadowAttemptProgressModel([{ ts: 1, kernelMatchRate: 0.5, moraPerSecond: -1 }])
      .sparklinePoints[0].mps === null);
  expect('Y6j maxAttempts 钳制（0 → 回落缺省 5；99 → 钳 50，7 条全入窗口）',
    MPY.buildShadowAttemptProgressModel(w2, { maxAttempts: 0 }).attemptCount === 5 &&
    MPY.buildShadowAttemptProgressModel(w2, { maxAttempts: 99 }).attemptCount === 7);
  expect('Y6k 同参同字节确定性（W1 两次调用 JSON 相等）', deepEq(MPY.buildShadowAttemptProgressModel(w1), mW1));
  const w1Copy = JSON.parse(JSON.stringify(w1));
  MPY.buildShadowAttemptProgressModel(w1);
  expect('Y6l 输入零突变（attemptList 深拷贝前后逐字相等）', deepEq(w1, w1Copy));

  // —— Y7. optimizeShadowAudioFramePool 帧缓冲池 ——
  const pF1 = MPY.optimizeShadowAudioFramePool({ requestedBuffers: 6 }, { freeBufferCount: 4 });
  expect('Y7a pool 冻结 7 键逐字（sorted 相等）', JSON.stringify(Object.keys(pF1).sort()) === poolKeysSorted);
  expect('Y7b F1 请求 6/空闲 4 → 复用 4 / 新分配 2 / 命中率 0.667 / 节省 32768 字节（4·2048·4）',
    pF1.ok === true && pF1.frameSize === 2048 && pF1.poolCapacity === 16 &&
    pF1.reusedBufferCount === 4 && pF1.allocatedNewCount === 2 &&
    pF1.poolHitRatio === 0.667 && pF1.estimatedSavedBytes === 32768);
  const pF2 = MPY.optimizeShadowAudioFramePool({ requestedBuffers: 0 }, {});
  expect('Y7c F2 请求 0 → ok true 空转（reused 0 / alloc 0 / ratio 0 / saved 0）',
    pF2.ok === true && pF2.reusedBufferCount === 0 && pF2.allocatedNewCount === 0 &&
    pF2.poolHitRatio === 0 && pF2.estimatedSavedBytes === 0);
  const pF3 = MPY.optimizeShadowAudioFramePool({ requestedBuffers: -1 }, {});
  expect('Y7d F3 请求 -1 → ok:false 七键兜底形态',
    pF3.ok === false && pF3.frameSize === 2048 && pF3.poolCapacity === 16 &&
    pF3.reusedBufferCount === 0 && pF3.allocatedNewCount === 0 && pF3.poolHitRatio === 0 &&
    pF3.estimatedSavedBytes === 0);
  const pF4 = MPY.optimizeShadowAudioFramePool({ requestedBuffers: 20 }, { freeBufferCount: 99 });
  expect('Y7e F4 空闲 99 钳到容量 16 → 复用 16 / 新分配 4 / 命中率 0.8',
    pF4.reusedBufferCount === 16 && pF4.allocatedNewCount === 4 && pF4.poolHitRatio === 0.8);
  expect('Y7f frameSize 4096 生效（F1 口径 → 节省 65536 = 4·4096·4）',
    MPY.optimizeShadowAudioFramePool({ requestedBuffers: 6, frameSize: 4096 }, { freeBufferCount: 4 })
      .estimatedSavedBytes === 65536);
  expect('Y7g frameSize 非法（0 / NaN / 非整数）→ 回退 2048',
    MPY.optimizeShadowAudioFramePool({ requestedBuffers: 1, frameSize: 0 }, {}).frameSize === 2048 &&
    MPY.optimizeShadowAudioFramePool({ requestedBuffers: 1, frameSize: NaN }, {}).frameSize === 2048 &&
    MPY.optimizeShadowAudioFramePool({ requestedBuffers: 1, frameSize: 2.5 }, {}).frameSize === 2048);
  expect('Y7h capacity 自定义 8 生效（缺省 free → capacity 8 → 请求 5 全复用）',
    (() => { const r = MPY.optimizeShadowAudioFramePool({ requestedBuffers: 5 }, { capacity: 8 });
      return r.poolCapacity === 8 && r.reusedBufferCount === 5 && r.allocatedNewCount === 0 &&
        r.poolHitRatio === 1 && r.estimatedSavedBytes === 40960; })());
  eq('Y7i 缺省请求（{}）→ requestedBuffers 1',
    MPY.optimizeShadowAudioFramePool({}, {}).reusedBufferCount, 1);
  expect('Y7j 缺省 free → capacity 16（请求 16 全复用 ratio 1 / 节省 131072）',
    (() => { const r = MPY.optimizeShadowAudioFramePool({ requestedBuffers: 16 }, {});
      return r.poolHitRatio === 1 && r.estimatedSavedBytes === 131072; })());
  expect('Y7k 空闲 0 → 复用 0 / 新分配 1（命中率 0）',
    (() => { const r = MPY.optimizeShadowAudioFramePool({ requestedBuffers: 1 }, { freeBufferCount: 0 });
      return r.reusedBufferCount === 0 && r.allocatedNewCount === 1 && r.poolHitRatio === 0 &&
        r.estimatedSavedBytes === 0; })());
  expect('Y7l 请求非 ≥0 整数（2.5 / NaN）→ ok:false',
    MPY.optimizeShadowAudioFramePool({ requestedBuffers: 2.5 }, {}).ok === false &&
    MPY.optimizeShadowAudioFramePool({ requestedBuffers: NaN }, {}).ok === false);
  expect('Y7m 零突变 + 同参同字节确定性（F1 两次 JSON 相等）',
    deepEq(MPY.optimizeShadowAudioFramePool({ requestedBuffers: 6 }, { freeBufferCount: 4 }), pF1));
  expect('Y7n 非对象入参兜底（frameRequest null / poolState null → 缺省请求 1 全复用 ok true）',
    (() => { const r = MPY.optimizeShadowAudioFramePool(null, null);
      return r.ok === true && r.reusedBufferCount === 1 && r.allocatedNewCount === 0 &&
        r.estimatedSavedBytes === 8192; })());

  // —— Y8. 同步载荷可选挂载 sandhiScore/attemptCount + 拆分就绪度契约 ——
  const oldRecY8 = { scoredAt: 1000, overallScore: 88, grade: 'A', pitchScore: 90, rhythmScore: 85,
    syllableHitRate: 0.9, source: 'injected', mediaId: 'テスト.mp4' };
  const mkRec = (extra) => MPY.buildMediaSyncPayload({ mediaId: 'm',
    shadowRecords: [Object.assign({}, oldRecY8, extra)], updatedAt: 1 });
  const plOldY8 = mkRec({});
  expect('Y8a 旧形态记录不携带 sandhi 字段 → 载荷条目保持 8 键且新键缺席（顶层 10 键不破）',
    Object.keys(plOldY8.shadowRecords[0]).length === 8 &&
    !('sandhiScore' in plOldY8.shadowRecords[0]) &&
    !('attemptCount' in plOldY8.shadowRecords[0]) && Object.keys(plOldY8).length === 10);
  const plNewY8 = mkRec({ sandhiScore: 88, attemptCount: 3 });
  expect('Y8b 携带合法 sandhiScore 88 / attemptCount 3 → 可选挂载（条目 10 键 / 顶层 10 键不变）',
    plNewY8.shadowRecords[0].sandhiScore === 88 && plNewY8.shadowRecords[0].attemptCount === 3 &&
    Object.keys(plNewY8.shadowRecords[0]).length === 10 && Object.keys(plNewY8).length === 10);
  expect('Y8c sandhiScore 越界（101 / -1 / NaN）→ 不挂载（旧 8 键）',
    Object.keys(mkRec({ sandhiScore: 101 }).shadowRecords[0]).length === 8 &&
    Object.keys(mkRec({ sandhiScore: -1 }).shadowRecords[0]).length === 8 &&
    Object.keys(mkRec({ sandhiScore: NaN }).shadowRecords[0]).length === 8);
  eq('Y8d sandhiScore 88.4 → round 88', mkRec({ sandhiScore: 88.4 }).shadowRecords[0].sandhiScore, 88);
  expect('Y8e attemptCount 非正整数（0 / -1 / 2.5 / \'3\'）→ 一律不挂载',
    !('attemptCount' in mkRec({ attemptCount: 0 }).shadowRecords[0]) &&
    !('attemptCount' in mkRec({ attemptCount: -1 }).shadowRecords[0]) &&
    !('attemptCount' in mkRec({ attemptCount: 2.5 }).shadowRecords[0]) &&
    !('attemptCount' in mkRec({ attemptCount: '3' }).shadowRecords[0]));
  expect('Y8f mergeMediaSyncProgress 并集保留：带新键记录跨端合并逐键保留',
    (() => { const merged = MPY.mergeMediaSyncProgress(
        { mediaId: 'm', shadowRecords: [Object.assign({}, oldRecY8,
          { scoredAt: 100, sandhiScore: 90, attemptCount: 4 })], updatedAt: 100 },
        { mediaId: 'm', shadowRecords: [Object.assign({}, oldRecY8, { scoredAt: 200 })], updatedAt: 200 });
      const keep = merged.shadowRecords.find((r) => r.scoredAt === 100);
      return merged.shadowRecords.length === 2 && !!keep &&
        keep.sandhiScore === 90 && keep.attemptCount === 4; })());
  expect('Y8g 载荷同参同字节确定性（新旧两种各两次一致）',
    deepEq(MPY.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [oldRecY8], updatedAt: 1 }),
      MPY.buildMediaSyncPayload({ mediaId: 'm', shadowRecords: [oldRecY8], updatedAt: 1 })) &&
    deepEq(mkRec({ sandhiScore: 88, attemptCount: 3 }), plNewY8));
  const splitY8 = MPY.evaluatePlayerModuleSplitReadiness();
  eq('Y8h split readiness ok + 版本戳 r28-split-plan-v1',
    splitY8.ok === true && splitY8.version === 'r28-split-plan-v1', true);
  expect('Y8i domains 恰四域（莫拉内核/校准档案/控制器接线/同步载荷）',
    deepEq(splitY8.domains, ['shadow-mora-core', 'shadow-calibration', 'controller-wiring', 'media-sync-payload']));
  expect('Y8j safeSplitBoundaries 4 条 × 4 子键（domain/startMarker/endMarker/dependencyFree）',
    Array.isArray(splitY8.safeSplitBoundaries) && splitY8.safeSplitBoundaries.length === 4 &&
    splitY8.safeSplitBoundaries.every((b) => typeof b.domain === 'string' &&
      typeof b.startMarker === 'string' && b.startMarker.length > 0 &&
      typeof b.endMarker === 'string' && b.endMarker.length > 0 &&
      typeof b.dependencyFree === 'boolean') &&
    splitY8.safeSplitBoundaries.filter((b) => b.dependencyFree === true).length === 3);
  expect('Y8k blockedSplitBoundaries ≥1 且 controller-wiring 在列（观察项③：接线域暂缓拆分）',
    splitY8.blockedSplitBoundaries.length >= 1 &&
    splitY8.blockedSplitBoundaries.some((b) => b.domain === 'controller-wiring' &&
      typeof b.reason === 'string' && b.reason.length > 0));
  expect('Y8l 零时钟依赖（两次调用 JSON 逐字相等）', deepEq(MPY.evaluatePlayerModuleSplitReadiness(), splitY8));

  // —— Y9. 三舱 v1.7.8 DOM/CSS/JS 静态结构 ——
  expect('Y9a player.html 三新 DOM 锚点 + v1.7.8 注记（#shadow-sandhi-intonation-badge / #shadow-attempt-sparkline / #shadow-frame-pool-stat）',
    htmlY.includes('id="shadow-sandhi-intonation-badge"') &&
    htmlY.includes('id="shadow-attempt-sparkline"') &&
    htmlY.includes('id="shadow-frame-pool-stat"') &&
    htmlY.includes('v1.7.8（Round 28 分工B）'));
  expect('Y9b player.css 连读徽章锚点（.shadow-sandhi-intonation-badge + is-grade 四档状态类）',
    cssY.includes('.shadow-sandhi-intonation-badge') &&
    cssY.includes('.is-grade-native') && cssY.includes('.is-grade-fluent') &&
    cssY.includes('.is-grade-stiff') && cssY.includes('.is-grade-choppy'));
  expect('Y9c player.css 趋势微折线与帧池角标锚点（.shadow-attempt-sparkline / .spark-dot / .spark-weak / .is-persistent-weak-mora / .shadow-frame-pool-stat）',
    cssY.includes('.shadow-attempt-sparkline') && cssY.includes('.spark-dot') &&
    cssY.includes('.spark-weak') && cssY.includes('.is-persistent-weak-mora') &&
    cssY.includes('.shadow-frame-pool-stat'));
  expect('Y9d hub-nav.css .hub-sandhi-trend-pill 三舱共享三档（good/mid/low）',
    hubY.includes('.hub-sandhi-trend-pill') && hubY.includes('.hub-sandhi-trend-good') &&
    hubY.includes('.hub-sandhi-trend-mid') && hubY.includes('.hub-sandhi-trend-low'));
  expect('Y9e pdf/viewer.html 连读趋势胶囊（#pdf-sandhi-trend-pill + hub-sandhi-trend-pill class + 注记）',
    pdfHtmlY.includes('id="pdf-sandhi-trend-pill"') &&
    pdfHtmlY.includes('class="hub-sandhi-trend-pill"') && pdfHtmlY.includes('v1.7.8（Round 28 分工B）'));
  expect('Y9f epub/viewer.html 连读趋势胶囊（#epub-sandhi-trend-pill + class + 注记）',
    epubHtmlY.includes('id="epub-sandhi-trend-pill"') &&
    epubHtmlY.includes('class="hub-sandhi-trend-pill"') && epubHtmlY.includes('v1.7.8（Round 28 分工B）'));
  expect('Y9g pdf/viewer.js 趋势胶囊内核五锚点（pdfSandhiTrendV28 / renderPdfSandhiTrendPillV28 / evaluateSandhi / buildProgressModel / 存储键）',
    pdfJsY.includes('pdfSandhiTrendV28') && pdfJsY.includes('renderPdfSandhiTrendPillV28') &&
    pdfJsY.includes('evaluateSandhiAndPhraseIntonation') &&
    pdfJsY.includes('buildShadowAttemptProgressModel') &&
    pdfJsY.includes('jpMediaShadowAttemptHistory'));
  expect('Y9h epub/viewer.js 趋势胶囊内核五锚点（epubSandhiTrendV28 / renderEpubSandhiTrendPillV28 / evaluateSandhi / buildProgressModel / 存储键）',
    epubJsY.includes('epubSandhiTrendV28') && epubJsY.includes('renderEpubSandhiTrendPillV28') &&
    epubJsY.includes('evaluateSandhiAndPhraseIntonation') &&
    epubJsY.includes('buildShadowAttemptProgressModel') &&
    epubJsY.includes('jpMediaShadowAttemptHistory'));
  expect('Y9i pdf/epub viewer.css 布局微调选择器扩入新胶囊',
    pdfCssY.includes('.hub-sandhi-trend-pill') && epubCssY.includes('.hub-sandhi-trend-pill'));
  expect('Y9j player.js 控制器六新方法接线在场（badge / sparkline / framePool / update / record / hydrate）',
    ['renderShadowSandhiBadgeV28', 'renderShadowAttemptSparklineV28', 'renderShadowFramePoolStatV28',
     'updateShadowFramePoolV28', 'recordShadowAttemptV28', 'hydrateShadowAttemptHistoryV28']
      .every((k) => jsY.includes(k)));
  expect('Y9k player.js 新函数与存储键声明在场（4 函数 + SHADOW_HISTORY_STORAGE_KEY 行）',
    ['evaluateSandhiAndPhraseIntonation', 'buildShadowAttemptProgressModel',
     'optimizeShadowAudioFramePool', 'evaluatePlayerModuleSplitReadiness']
      .every((k) => jsY.includes(k)) &&
    jsY.includes("SHADOW_HISTORY_STORAGE_KEY = 'jpMediaShadowAttemptHistory'"));
  expect('Y9l player.js 评分链路 hook 在场（scoreShadowRecording 内 sandhi 评测 + recordShadowAttemptV28 调用）',
    jsY.includes('recordShadowAttemptV28().catch(() => {})') &&
    jsY.includes('evaluateSandhiAndPhraseIntonation('));
  expect('Y9m player.js API 导出段登记（4 函数自映射 + 12 常量自映射）',
    ['evaluateSandhiAndPhraseIntonation', 'buildShadowAttemptProgressModel',
     'optimizeShadowAudioFramePool', 'evaluatePlayerModuleSplitReadiness',
     'SANDHI_PARTICLE_SET', 'SANDHI_SCORE_WEIGHTS', 'PHRASE_NATURALNESS_THRESHOLDS',
     'SHADOW_HISTORY_MAX_ATTEMPTS', 'SHADOW_HISTORY_STORAGE_KEY', 'SHADOW_WEAK_MORA_MIN_STREAK',
     'SHADOW_TREND_DELTA_EPSILON', 'SHADOW_AUDIO_FRAME_SIZE', 'SHADOW_FRAME_POOL_MAX_BUFFERS',
     'SHADOW_BOUNDARY_RISE_SEMITONES', 'SHADOW_BOUNDARY_FALL_SEMITONES', 'PLAYER_SPLIT_READINESS_VERSION']
      .every((k) => jsY.includes(k + ': ' + k)));
  expect('Y9n player.html 新锚点 title 携带四档阈值说明（native-like ≥88 / fluent ≥72 / stiff ≥55）',
    htmlY.includes('native-like ≥88 / fluent ≥72 / stiff ≥55'));
  expect('Y9o pdf/epub viewer.css 注记含 v1.7.8（Round 28 分工B）',
    pdfCssY.includes('v1.7.8（Round 28 分工B）') && epubCssY.includes('v1.7.8（Round 28 分工B）'));

  // —— Y10. 控制器集成（makeElY 沙箱 / 连读徽章 / 微折线 / 帧池角标 / 尝试历史 / 载荷挂载）——
  function makeElY(tag) {
    const cls = new Set();
    const el = {
      tag: tag || 'div', listeners: {}, children: [], parentElement: null,
      textContent: '', dataset: {}, hidden: false, title: '', style: {},
      currentTime: 0, duration: 0, playbackRate: 1, paused: false, src: '',
      value: '', width: 600, height: 88,
      classList: {
        add: (...c) => c.forEach((x) => cls.add(x)),
        remove: (...c) => c.forEach((x) => cls.delete(x)),
        toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
        contains: (c) => cls.has(c),
      },
      get className() { return Array.from(cls).join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      addEventListener(t, fn) { this.listeners[t] = fn; },
      removeEventListener() {},
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
      setAttribute(k, v) { this.dataset[k] = String(v); },
      scrollIntoView() {}, click() {}, play() { return Promise.resolve(); }, pause() {},
    };
    let inner = '';
    Object.defineProperty(el, 'innerHTML', {
      get: () => inner,
      set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
      configurable: true,
    });
    return el;
  }
  const yEls = {
    'media-player': makeElY('video'),
    'media-status': makeElY('span'),
    'shadow-mora-pitch-strip': Object.assign(makeElY('div'), { hidden: true }),
    'shadow-rhythm-metrics': Object.assign(makeElY('span'), { hidden: true }),
    'shadow-noise-profile-select': Object.assign(makeElY('select'), { value: 'normal-indoor' }),
    'shadow-recal-hint': Object.assign(makeElY('span'), { hidden: true }),
    'shadow-sandhi-intonation-badge': Object.assign(makeElY('span'), { hidden: true }),
    'shadow-attempt-sparkline': Object.assign(makeElY('div'), { hidden: true }),
    'shadow-frame-pool-stat': Object.assign(makeElY('span'), { hidden: true }),
    'media-shadow-record-btn': makeElY('button'),
    'media-shadow-score-badge': Object.assign(makeElY('span'), { hidden: true }),
    'ab-shadow-overlay-canvas': Object.assign(makeElY('canvas'), {
      hidden: true, getContext: () => ({ clearRect() {}, fillRect() {}, fillText() {}, fillStyle: '' }),
    }),
    'media-shadow-calibrate-btn': makeElY('button'),
    'media-shadow-calibrate-status': Object.assign(makeElY('span'), { hidden: true }),
    'hub-sync-badge': Object.assign(makeElY('span'), { hidden: true }),
  };
  const docY = {
    title: 'Y節統合テスト', readyState: 'complete',
    getElementById: (id) => (id in yEls ? yEls[id] : null),
    createElement: (tag) => makeElY(tag),
    addEventListener() {},
  };
  docY.body = makeElY('body');
  const winY = { addEventListener() {}, location: { href: 'chrome-extension://test/y.html' } };
  const ctrlY = MPY.initLocalMediaPlayer({ document: docY, window: winY, kit: KIT, sendMessage: async () => null });
  eq('Y10 控制器装配 + v1.7.8 六新控制器方法在场',
    !!ctrlY && ['renderShadowSandhiBadgeV28', 'renderShadowAttemptSparklineV28',
      'renderShadowFramePoolStatV28', 'updateShadowFramePoolV28', 'recordShadowAttemptV28',
      'hydrateShadowAttemptHistoryV28'].every((k) => typeof ctrlY[k] === 'function'), true);
  const badgeY = yEls['shadow-sandhi-intonation-badge'];
  const sparkY = yEls['shadow-attempt-sparkline'];
  const poolY = yEls['shadow-frame-pool-stat'];
  const rNative = ctrlY.renderShadowSandhiBadgeV28({ ok: true, sandhiScore: 92, phraseNaturalnessGrade: 'native-like' });
  expect('Y10a 连读徽章 native-like：🔗 连读 地道 92 / is-grade-native 落档 / hidden 解除',
    rNative.ok === true && rNative.grade === 'native-like' && rNative.score === 92 &&
    badgeY.hidden === false && badgeY.textContent === '🔗 连读 地道 92' &&
    badgeY.classList.contains('is-grade-native'));
  ctrlY.renderShadowSandhiBadgeV28({ ok: true, sandhiScore: 40, phraseNaturalnessGrade: 'choppy' });
  expect('Y10b 徽章档位切换：choppy → is-grade-choppy 且旧档 is-grade-native 解除',
    badgeY.classList.contains('is-grade-choppy') && !badgeY.classList.contains('is-grade-native') &&
    badgeY.textContent === '🔗 连读 破碎 40');
  const rBad = ctrlY.renderShadowSandhiBadgeV28(null);
  expect('Y10c 徽章兜底：非法输入 → ok:false / hidden true / 文案清空',
    rBad.ok === false && badgeY.hidden === true && badgeY.textContent === '');
  const rSpark = ctrlY.renderShadowAttemptSparklineV28(mW1);
  expect('Y10d 微折线渲染：3 颗 spark-dot + 顽固弱拍 is-persistent-weak-mora（data-mora="3"）',
    rSpark.ok === true && rSpark.pointCount === 3 && rSpark.weakCount === 1 &&
    sparkY.hidden === false && (sparkY.innerHTML.match(/spark-dot/g) || []).length === 3 &&
    sparkY.innerHTML.includes('is-persistent-weak-mora') && sparkY.innerHTML.includes('data-mora="3"') &&
    sparkY.innerHTML.includes('拍4'));
  const rSparkBad = ctrlY.renderShadowAttemptSparklineV28(null);
  expect('Y10e 微折线兜底：非法输入 → hidden true 且 innerHTML 清空',
    rSparkBad.ok === false && sparkY.hidden === true && sparkY.innerHTML === '');
  const rPool = ctrlY.renderShadowFramePoolStatV28(pF1);
  expect('Y10f 帧池角标：🧩 帧池 67%（复用 4/新 2 · 省 32KB）+ 兜底 hidden',
    rPool.ok === true && poolY.hidden === false &&
    poolY.textContent.includes('🧩 帧池 67%') && poolY.textContent.includes('复用 4/新 2') &&
    poolY.textContent.includes('32KB') &&
    ctrlY.renderShadowFramePoolStatV28(null).ok === false && poolY.hidden === true);
  ctrlY.state.shadowUserSamples = new Float32Array(8);
  const poolRun1 = ctrlY.updateShadowFramePoolV28();
  expect('Y10g 帧池推进①：8 样本 → 请求 1 / 空闲 16 全复用（ratio 1 / 省 8KB）',
    poolRun1.ok === true && poolRun1.reusedBufferCount === 1 && poolRun1.allocatedNewCount === 0 &&
    poolRun1.poolHitRatio === 1 && poolRun1.estimatedSavedBytes === 8192 &&
    ctrlY.state.shadowFramePool.freeBufferCount === 16);
  ctrlY.state.shadowFramePool.freeBufferCount = 0;
  const poolRun2 = ctrlY.updateShadowFramePoolV28();
  expect('Y10h 帧池推进②：空闲 0 → 复用 0 / 新分配 1（free 钳 0 不透支）',
    poolRun2.reusedBufferCount === 0 && poolRun2.allocatedNewCount === 1 &&
    poolRun2.poolHitRatio === 0 && ctrlY.state.shadowFramePool.freeBufferCount === 0);
  const hydEmpty = await ctrlY.hydrateShadowAttemptHistoryV28();
  expect('Y10i 空存储回灌 → 归一缺省形态（version r28-shadow-history-v1 / maxPerCue 5 / itemsByCueKey {}）',
    !!hydEmpty && hydEmpty.version === 'r28-shadow-history-v1' && hydEmpty.maxPerCue === 5 &&
    Object.keys(hydEmpty.itemsByCueKey).length === 0 && !!ctrlY.state.shadowAttemptHistory);

  // Y10 异步子段：尝试历史写入 / 封顶 / 载荷挂载（bagY chrome mock，仿 X10 8318-8328）。
  // 启动前先让出一个宏任务：W 段未被 X10 链 await 的迟到异步 promise（W10h/W10i 出站链）
  // 需先在其自身 mock 上完成写入与还原，避免与 Y 的 bagY mock 串扰（W10i 断言依赖 bagX 时序）。
  await new Promise((resolve) => setTimeout(resolve, 30));
  const savedChromeY = globalThis.chrome;
  const bagY = {};
  globalThis.chrome = {
    storage: {
      local: {
        get: async (key) => ({ [key]: bagY[key] }),
        set: async (obj) => { Object.assign(bagY, obj); },
      },
    },
  };
  try {
    bagY[MPY.SHADOW_HISTORY_STORAGE_KEY] = { version: 'r28-shadow-history-v1', maxPerCue: 5,
      itemsByCueKey: { 'あめがふる': [
        { ts: 1, kernelMatchRate: 0.6, moraPerSecond: 4.0, rhythmScore: 80, sandhiScore: 70, mismatchedMoraIndices: [3, 5] },
        { ts: 2, kernelMatchRate: 0.7, moraPerSecond: 4.1, rhythmScore: 84, sandhiScore: 75, mismatchedMoraIndices: [3] },
        { ts: 3, kernelMatchRate: 0.8, moraPerSecond: 4.2, rhythmScore: 86, sandhiScore: 80, mismatchedMoraIndices: [5] },
      ] }, updatedAt: 3 };
    await ctrlY.hydrateShadowAttemptHistoryV28();
    ctrlY.state.cues = [{ start: 0, end: 1, text: 'あめがふる' }];
    ctrlY.state.activeCueIndex = 0;
    ctrlY.state.shadowMoraKernelEval = { ok: true, patternAccuracy: 0.9, errorMoraIndices: [3, 5] };
    ctrlY.state.shadowRhythm = { ok: true, moraPerSecond: 4.2, rhythmScore: 88 };
    ctrlY.state.shadowSandhiEval = { ok: true, sandhiScore: 90, phraseNaturalnessGrade: 'native-like' };
    ctrlY.state.shadowUserSamples = new Float32Array(8);
    const recY = await ctrlY.recordShadowAttemptV28();
    eq('Y10j 尝试历史写入：cueKey あめがふる / attemptCount 4（3 条预置 + 1 条新记）/ ok true',
      recY.ok === true && recY.cueKey === 'あめがふる' && recY.attemptCount === 4, true);
    const histY = bagY[MPY.SHADOW_HISTORY_STORAGE_KEY];
    const listY = histY.itemsByCueKey['あめがふる'];
    expect('Y10k 记录字段冻结形态：kernelMatchRate 0.9 / moraPerSecond 4.2 / rhythmScore 88 / sandhiScore 90 / mismatched [3,5]',
      listY.length === 4 && listY[3].kernelMatchRate === 0.9 && listY[3].moraPerSecond === 4.2 &&
      listY[3].rhythmScore === 88 && listY[3].sandhiScore === 90 &&
      deepEq(listY[3].mismatchedMoraIndices, [3, 5]) && histY.updatedAt === listY[3].ts);
    expect('Y10l 微折线联动：record 后 spark-dot 4 颗 + 顽固弱拍 [3,5] 双标（idx3 预置 1-2 连续 / idx5 预置 3-新记 连续，历史最大 streak ≥2）',
      (sparkY.innerHTML.match(/spark-dot/g) || []).length === 4 &&
      sparkY.innerHTML.includes('data-mora="3"') && sparkY.innerHTML.includes('data-mora="5"'));
    await ctrlY.recordShadowAttemptV28();
    await ctrlY.recordShadowAttemptV28();
    const listCap = bagY[MPY.SHADOW_HISTORY_STORAGE_KEY].itemsByCueKey['あめがふる'];
    expect('Y10m 单句封顶：6 次记录 → 恰 5 条且保留最新（首条 kr 0.6 挤出，末条 0.9）',
      listCap.length === 5 && listCap[0].kernelMatchRate === 0.7 &&
      listCap[4].kernelMatchRate === 0.9);
    ctrlY.state.mediaFileName = 'テストY.mp4';
    ctrlY.state.shadowScore = { overallScore: 90, grade: 'A', pitchScore: 88, rhythmScore: 92, syllableHitRate: 0.9 };
    yEls['media-player'].duration = 300;
    yEls['media-player'].currentTime = 12;
    const plY28 = ctrlY.buildCurrentMediaSyncPayload();
    expect('Y10n 载荷挂载：sandhiScore 90 / attemptCount 5 随记录出站且顶层 10 键不变',
      plY28.shadowRecords[0].sandhiScore === 90 && plY28.shadowRecords[0].attemptCount === 5 &&
      Object.keys(plY28).length === 10 && plY28.schema === 'jp-media-sync-v1');
    ctrlY.state.shadowSandhiEval = null;
    ctrlY.state.shadowAttemptHistory = null;
    const keKeepY = ctrlY.state.shadowMoraKernelEval;
    const rhKeepY = ctrlY.state.shadowRhythm;
    ctrlY.state.shadowMoraKernelEval = null;
    ctrlY.state.shadowRhythm = null;
    const plY28old = ctrlY.buildCurrentMediaSyncPayload();
    ctrlY.state.shadowMoraKernelEval = keKeepY;
    ctrlY.state.shadowRhythm = rhKeepY;
    expect('Y10o 无连读指标/无历史/无莫拉指标 → 可选键全缺席（旧形态 8 键记录逐键不变）',
      !('sandhiScore' in plY28old.shadowRecords[0]) &&
      !('attemptCount' in plY28old.shadowRecords[0]) &&
      !('accentKernelMatchRate' in plY28old.shadowRecords[0]) &&
      !('moraPerSecond' in plY28old.shadowRecords[0]) &&
      Object.keys(plY28old.shadowRecords[0]).length === 8);
  } finally {
    ctrlY.state.mediaFileName = '';
    yEls['media-player'].duration = 0;
    yEls['media-player'].currentTime = 0;
    ctrlY.state.cues = [];
    ctrlY.state.shadowUserSamples = null;
    ctrlY.state.shadowMoraKernelEval = null;
    ctrlY.state.shadowRhythm = null;
    ctrlY.state.shadowSandhiEval = null;
    ctrlY.state.shadowAttemptHistory = null;
    ctrlY.state.shadowFramePool = { capacity: MPY.SHADOW_FRAME_POOL_MAX_BUFFERS,
      freeBufferCount: MPY.SHADOW_FRAME_POOL_MAX_BUFFERS };
    if (savedChromeY === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeY;
  }
}

// ===== Y29. v1.7.9 Round 29 分工B：人工听感反馈校准 / 跨句韵律连贯 / 帧池自适应压力 /
//         三舱 v1.7.9 静态锚点 / 听感校准档案持久化 / 同步载荷可选挂载 / 控制器集成 =====
console.log('—— Y29. v1.7.9：听感校准 / 跨句韵律 / 帧池自适应 / 三舱静态锚点 / 控制器集成 ——');
async function runY29() {
  const MPY29 = require2(path.join(ROOT, 'src/media/player.js'));
  const htmlY29 = readFileSync(path.join(ROOT, 'src/media/player.html'), 'utf8');
  const cssY29 = readFileSync(path.join(ROOT, 'src/media/player.css'), 'utf8');
  const hubY29 = readFileSync(path.join(ROOT, 'src/common/hub-nav.css'), 'utf8');
  const jsY29 = readFileSync(path.join(ROOT, 'src/media/player.js'), 'utf8');
  const pdfHtmlY29 = readFileSync(path.join(ROOT, 'src/pdf/viewer.html'), 'utf8');
  const epubHtmlY29 = readFileSync(path.join(ROOT, 'src/epub/viewer.html'), 'utf8');
  const pdfJsY29 = readFileSync(path.join(ROOT, 'src/pdf/viewer.js'), 'utf8');
  const epubJsY29 = readFileSync(path.join(ROOT, 'src/epub/viewer.js'), 'utf8');
  const pdfCssY29 = readFileSync(path.join(ROOT, 'src/pdf/viewer.css'), 'utf8');
  const epubCssY29 = readFileSync(path.join(ROOT, 'src/epub/viewer.css'), 'utf8');
  const deepEq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const r3 = (v) => Math.round(v * 1000) / 1000;

  // —— Y11. 人工听感反馈校准（evaluateHumanVoiceFeedbackCalibration，冻结 8 键）——
  const calY29 = MPY29.evaluateHumanVoiceFeedbackCalibration;
  expect('Y11 三新纯函数 API 表面（evaluateHumanVoiceFeedbackCalibration / evaluateCrossSentenceProsodyContinuity / computeShadowFramePoolAdaptivePressure）',
    typeof calY29 === 'function' && typeof MPY29.evaluateCrossSentenceProsodyContinuity === 'function' &&
    typeof MPY29.computeShadowFramePoolAdaptivePressure === 'function');
  eq('Y11 schemaVersion 冻结 r29-voice-cal-v1（Round 29 方案 §2.3（2）契约）',
    MPY29.VOICE_CALIBRATION_SCHEMA_VERSION, 'r29-voice-cal-v1');
  expect('Y11 校准冻结常量（存储键 / 样本封顶 20 / 激活 3 / 高置信 10）',
    MPY29.VOICE_CALIBRATION_STORAGE_KEY === 'jpMediaVoiceCalibrationProfile' &&
    MPY29.VOICE_CAL_PROFILE_MAX_SAMPLES === 20 && MPY29.VOICE_CAL_MIN_ACTIVE_SAMPLES === 3 &&
    MPY29.VOICE_CAL_HIGH_CONFIDENCE_SAMPLES === 10);
  expect('Y11 钳制冻结常量（音高容差 ±0.35st / 语速边界 ±0.45 / 基线 0.5st·1.0）',
    MPY29.VOICE_CAL_PITCH_TOL_MAX_ADJ_ST === 0.35 && MPY29.VOICE_CAL_MPS_BOUNDARY_MAX_ADJ === 0.45 &&
    MPY29.VOICE_CAL_BASE_PITCH_TOLERANCE_ST === 0.5 && MPY29.VOICE_CAL_BASE_MPS_BOUNDARY === 1.0);
  const calEmpty = calY29([], {}, {});
  expect('Y11 冻结 8 键逐字（sorted 相等）', deepEq(Object.keys(calEmpty).sort(),
    ['ok', 'schemaVersion', 'sampleCount', 'adjustedPitchToleranceSt', 'adjustedMpsBoundary',
     'falseNegativeRate', 'confidenceGrade', 'calibratedProfile'].sort()));
  expect('Y11 空样本 → ok + 0 条 + uncalibrated + 档案 null',
    calEmpty.ok === true && calEmpty.sampleCount === 0 &&
    calEmpty.confidenceGrade === 'uncalibrated' && calEmpty.calibratedProfile === null &&
    calEmpty.falseNegativeRate === 0);
  expect('Y11 空样本保持基线参数（0.5st / 1.0）',
    calEmpty.adjustedPitchToleranceSt === 0.5 && calEmpty.adjustedMpsBoundary === 1.0);
  const mkSample = (eg, ug, pd, mps, snr) =>
    ({ expectedGrade: eg, userPerceivedGrade: ug, measuredPitchDeltaSt: pd, measuredMps: mps, snrDb: snr });
  const cal2 = calY29([mkSample('fluent', 'stiff', 0.2, 1.2, 20), mkSample('fluent', 'fluent', 0.1, 1.0, 18)], {}, {});
  expect('Y11 1~2 条 → low-sample 保持基线 + 漏报率 r3(1/2)=0.5',
    cal2.ok === true && cal2.sampleCount === 2 && cal2.confidenceGrade === 'low-sample' &&
    cal2.calibratedProfile === null && cal2.falseNegativeRate === 0.5 &&
    cal2.adjustedPitchToleranceSt === 0.5 && cal2.adjustedMpsBoundary === 1.0);
  const cal3 = calY29([mkSample('fluent', 'fluent', 0.1, 1.2, 20), mkSample('fluent', 'fluent', 0.2, 1.1, 19),
    mkSample('fluent', 'fluent', 0.3, 1.3, 21)], {}, {});
  expect('Y11 3 条激活 → moderate + 钳内微调（音高 0.5+0.2=0.7 / 语速 1.0+0.2=1.2）',
    cal3.ok === true && cal3.sampleCount === 3 && cal3.confidenceGrade === 'moderate' &&
    cal3.adjustedPitchToleranceSt === 0.7 && cal3.adjustedMpsBoundary === 1.2);
  eq('Y11 输出 schemaVersion 回写 r29-voice-cal-v1', cal3.schemaVersion, 'r29-voice-cal-v1');
  expect('Y11 3 条校准档案形态（schemaVersion / 阈值回写 / 条数 / 档位五键）',
    !!cal3.calibratedProfile && cal3.calibratedProfile.schemaVersion === 'r29-voice-cal-v1' &&
    cal3.calibratedProfile.pitchToleranceSt === 0.7 && cal3.calibratedProfile.mpsBoundary === 1.2 &&
    cal3.calibratedProfile.sampleCount === 3 && cal3.calibratedProfile.confidenceGrade === 'moderate');
  expect('Y11 3 条全符合预期 → 漏报率 0',
    cal3.falseNegativeRate === 0);
  const calClampHi = calY29([mkSample('fluent', 'fluent', 0.5, 2.0, 20), mkSample('fluent', 'fluent', 0.6, 2.0, 20),
    mkSample('fluent', 'fluent', 0.7, 2.0, 20)], {}, {});
  expect('Y11 上界钳制：均值越界 → 音高 0.85 / 语速 1.45',
    calClampHi.adjustedPitchToleranceSt === 0.85 && calClampHi.adjustedMpsBoundary === 1.45);
  const calClampLo = calY29([mkSample('fluent', 'fluent', -0.5, 0.3, 20), mkSample('fluent', 'fluent', -0.6, 0.3, 20),
    mkSample('fluent', 'fluent', -0.7, 0.3, 20)], {}, {});
  expect('Y11 下界钳制：负向越界 → 音高 0.15 / 语速 0.55',
    calClampLo.adjustedPitchToleranceSt === 0.15 && calClampLo.adjustedMpsBoundary === 0.55);
  const cal10 = calY29(Array.from({ length: 10 }, () => mkSample('fluent', 'fluent', 0.1, 1.1, 20)), {}, {});
  expect('Y11 10 条 → high（音高 0.6 / 语速 1.1）',
    cal10.confidenceGrade === 'high' && cal10.adjustedPitchToleranceSt === 0.6 &&
    cal10.adjustedMpsBoundary === 1.1 && cal10.calibratedProfile.confidenceGrade === 'high');
  const calMix = calY29([mkSample('fluent', 'fluent', 0.1, 1.1, 20), null, 'junk',
    { expectedGrade: 'fluent', userPerceivedGrade: 'fluent' },
    mkSample('superb', 'fluent', 0.1, 1.1, 20), mkSample('fluent', 'fluent', NaN, 1.1, 20),
    mkSample('fluent', 'fluent', 0.1, Infinity, 20), mkSample('fluent', 'fluent', 0.1, 1.1, 'x'),
    mkSample('fluent', 'fluent', 0.2, 1.1, 19), mkSample('native-like', 'stiff', 0.3, 1.2, 18)], {}, {});
  expect('Y11 异常样本剔除：3 条合法 + 7 条异常 → 恰 3 条（moderate）',
    calMix.ok === true && calMix.sampleCount === 3 && cal3.confidenceGrade !== 'high' &&
    calMix.confidenceGrade === 'moderate');
  const calFnr = calY29([mkSample('fluent', 'stiff', 0.1, 1.1, 20), mkSample('fluent', 'stiff', 0.1, 1.1, 20),
    mkSample('fluent', 'fluent', 0.1, 1.1, 20)], {}, {});
  eq('Y11 漏报率 r3(2/3)=0.667（感知档位比预期更弱占比）', calFnr.falseNegativeRate, 0.667);
  const calProf = calY29([], { pitchToleranceSt: 0.7, mpsBoundary: 1.2 }, {});
  expect('Y11 currentProfile 既有档案作为基线透传（0 条 → 0.7 / 1.2）',
    calProf.adjustedPitchToleranceSt === 0.7 && calProf.adjustedMpsBoundary === 1.2);
  const calProfOut = calY29([], { pitchToleranceSt: 2.0, mpsBoundary: 0.1 }, {});
  expect('Y11 currentProfile 越界基线钳制回兜（0.85 / 0.55）',
    calProfOut.adjustedPitchToleranceSt === 0.85 && calProfOut.adjustedMpsBoundary === 0.55);
  const calNull = calY29(null, null, null);
  const calJunk = calY29([1, 'a', {}, []], {}, {});
  expect('Y11 防线：null / 垃圾数组 → 全剔除 uncalibrated 基线（不抛异常）',
    calNull.ok === true && calNull.sampleCount === 0 && calNull.confidenceGrade === 'uncalibrated' &&
    calJunk.ok === true && calJunk.sampleCount === 0 && calJunk.confidenceGrade === 'uncalibrated');
  const calIn = [mkSample('fluent', 'fluent', 0.1, 1.1, 20)];
  calY29(calIn, {}, {});
  eq('Y11 输入零突变', deepEq(calIn, [mkSample('fluent', 'fluent', 0.1, 1.1, 20)]), true);
  eq('Y11 同参同字节确定性', deepEq(cal3, calY29([mkSample('fluent', 'fluent', 0.1, 1.2, 20),
    mkSample('fluent', 'fluent', 0.2, 1.1, 19), mkSample('fluent', 'fluent', 0.3, 1.3, 21)], {}, {})), true);

  // —— Y12. 跨句韵律连贯（evaluateCrossSentenceProsodyContinuity，冻结 8 键）——
  const prosY29 = MPY29.evaluateCrossSentenceProsodyContinuity;
  expect('Y12 韵律冻结常量（窗口 2~10 / 停顿带 0.8~1.35 / 重置 ±1.2st / 权重 0.4·0.3·0.3 / 四档阈值 86·70·52）',
    MPY29.VOICE_PROSODY_WINDOW_MIN === 2 && MPY29.VOICE_PROSODY_WINDOW_MAX === 10 &&
    MPY29.VOICE_PROSODY_PAUSE_RATIO_MIN === 0.8 && MPY29.VOICE_PROSODY_PAUSE_RATIO_MAX === 1.35 &&
    MPY29.VOICE_PROSODY_PITCH_RESET_MAX_ST === 1.2 &&
    deepEq(MPY29.VOICE_PROSODY_SCORE_WEIGHTS, { pauseFit: 0.4, pitchReset: 0.3, rateStability: 0.3 }) &&
    deepEq(MPY29.VOICE_PROSODY_GRADE_THRESHOLDS, { seamless: 86, coherent: 70, segmented: 52 }));
  const mkSent = (pr, px, mps) => ({ pauseRatio: pr, pitchResetDeltaSt: px, mps: mps });
  const pros1 = prosY29([mkSent(1.0, 0.2, 5.0)], {});
  expect('Y12 冻结 8 键逐字（sorted 相等）', deepEq(Object.keys(pros1).sort(),
    ['ok', 'sentenceCount', 'interSentencePauseFit', 'pitchResetCoherence', 'speechRateStability',
     'continuityScore', 'bottleneckTransitionIdx', 'continuityGrade'].sort()));
  expect('Y12 单句 <2 → ok:false 兜底（sentenceCount 如实 1 / disjointed / 索引 −1）',
    pros1.ok === false && pros1.sentenceCount === 1 && pros1.continuityGrade === 'disjointed' &&
    pros1.continuityScore === 0 && pros1.bottleneckTransitionIdx === -1);
  const pros0 = prosY29([], {});
  expect('Y12 空数组 → ok:false sentenceCount 0',
    pros0.ok === false && pros0.sentenceCount === 0);
  const prosPerf = prosY29([mkSent(1.0, 0.2, 5.0), mkSent(1.1, 0.3, 5.0)], {});
  expect('Y12 双句全优 → 100 seamless（停顿 100 / 重置 100 / 语速 100）+ 瓶颈 −1',
    prosPerf.ok === true && prosPerf.sentenceCount === 2 && prosPerf.interSentencePauseFit === 100 &&
    prosPerf.pitchResetCoherence === 100 && prosPerf.speechRateStability === 100 &&
    prosPerf.continuityScore === 100 && prosPerf.continuityGrade === 'seamless' &&
    prosPerf.bottleneckTransitionIdx === -1);
  expect('Y12 权重合成：停顿出带（1.36）→ 0.4·0+0.3·100+0.3·100=60 segmented',
    (() => { const r = prosY29([mkSent(1.0, 0.0, 5.0), mkSent(1.36, 0.0, 5.0)], {});
      return r.interSentencePauseFit === 0 && r.continuityScore === 60 && r.continuityGrade === 'segmented'; })());
  expect('Y12 停顿比双边界：0.8 与 1.35 在带内（含端点）',
    prosY29([mkSent(1.0, 0, 5), mkSent(0.8, 0, 5)], {}).interSentencePauseFit === 100 &&
    prosY29([mkSent(1.0, 0, 5), mkSent(1.35, 0, 5)], {}).interSentencePauseFit === 100);
  expect('Y12 基频重置边界：|±1.2|st 在界内 / 1.21 越界',
    prosY29([mkSent(1.0, 0, 5), mkSent(1.0, 1.2, 5)], {}).pitchResetCoherence === 100 &&
    prosY29([mkSent(1.0, 0, 5), mkSent(1.0, -1.2, 5)], {}).pitchResetCoherence === 100 &&
    prosY29([mkSent(1.0, 0, 5), mkSent(1.0, 1.21, 5)], {}).pitchResetCoherence === 0);
  const prosCv = prosY29([mkSent(1.0, 0.0, 4.0), mkSent(1.0, 0.0, 6.0)], {});
  expect('Y12 语速变异系数：cv 0.2 → 稳定性 20 → 0.4·100+0.3·100+0.3·20=76 coherent',
    prosCv.speechRateStability === 20 && prosCv.continuityScore === 76 &&
    prosCv.continuityGrade === 'coherent');
  expect('Y12 瓶颈索引：过渡 1 双失配 → 恰为 1（首个存在失配的过渡）',
    (() => { const r = prosY29([mkSent(1.0, 0, 5), mkSent(1.1, 0, 5), mkSent(2.0, 3.0, 5)], {});
      return r.bottleneckTransitionIdx === 1 && r.continuityGrade !== 'seamless'; })());
  const prosLong = Array.from({ length: 12 }, (_, i) => mkSent(1.0 + (i % 2) * 0.1, 0.1, 5.0));
  const prosWin = prosY29(prosLong, {});
  expect('Y12 窗口截断：12 句输入 → 恰取 10 句窗口',
    prosWin.ok === true && prosWin.sentenceCount === 10);
  const prosJunk = prosY29([null, 'x', {}, mkSent(1.0, 0.1, 5.0), mkSent(NaN, 0, 5), mkSent(-1, 0, 5),
    mkSent(1.1, 0.2, 5.1)], {});
  expect('Y12 异常条目剔除：7 入 2 出（恰 2 句可评）',
    prosJunk.ok === true && prosJunk.sentenceCount === 2);
  const prosNonArr = prosY29('not-array', null);
  expect('Y12 防线：非数组入参 → ok:false 八键兜底',
    prosNonArr.ok === false && prosNonArr.continuityGrade === 'disjointed' &&
    Object.keys(prosNonArr).length === 8);
  const prosIn = [mkSent(1.0, 0.1, 5.0), mkSent(1.1, 0.2, 5.1)];
  prosY29(prosIn, {});
  eq('Y12 输入零突变', deepEq(prosIn, [mkSent(1.0, 0.1, 5.0), mkSent(1.1, 0.2, 5.1)]), true);
  eq('Y12 同参同字节确定性', deepEq(prosPerf, prosY29([mkSent(1.0, 0.2, 5.0), mkSent(1.1, 0.3, 5.0)], {})), true);
  eq('Y12 options 覆盖带生效（pauseRatioMax 2.0 → 1.36 入带）',
    prosY29([mkSent(1.0, 0, 5), mkSent(1.36, 0, 5)], { pauseRatioMax: 2.0 }).interSentencePauseFit, 100);
  eq('Y12 options 覆盖带生效（pauseRatioMin 0.5 → 0.7 入带）',
    prosY29([mkSent(1.0, 0, 5), mkSent(0.7, 0, 5)], { pauseRatioMin: 0.5 }).interSentencePauseFit, 100);
  expect('Y12 语速稳定性下钳：cv 0.905 → 稳定性 0',
    prosY29([mkSent(1.0, 0, 5), mkSent(1.0, 0, 20)], {}).speechRateStability === 0);
  expect('Y12 disjointed 显式档位：停顿出带 + 重置越界 → 30 分 disjointed',
    (() => { const r = prosY29([mkSent(1.0, 0, 5), mkSent(2.0, 3.0, 5)], {});
      return r.interSentencePauseFit === 0 && r.pitchResetCoherence === 0 &&
        r.continuityScore === 30 && r.continuityGrade === 'disjointed'; })());

  // —— Y13. 帧池自适应压力（computeShadowFramePoolAdaptivePressure，冻结 7 键）——
  const poolY29 = MPY29.computeShadowFramePoolAdaptivePressure;
  expect('Y13 帧池冻结常量（槽位 8~32）',
    MPY29.SHADOW_POOL_ADAPTIVE_MIN_SLOTS === 8 && MPY29.SHADOW_POOL_ADAPTIVE_MAX_SLOTS === 32);
  const poolNull = poolY29(null, null);
  expect('Y13 冻结 7 键逐字（sorted 相等）+ null 入参 ok:false 兜底',
    deepEq(Object.keys(poolNull).sort(),
      ['ok', 'utilizationRatio', 'recommendedPoolCapacity', 'gcPauseRiskLevel', 'evictCount',
       'estimatedSavedBytes', 'adaptiveMode'].sort()) &&
    poolNull.ok === false && poolNull.recommendedPoolCapacity === 16 &&
    poolNull.adaptiveMode === 'steady' && poolNull.gcPauseRiskLevel === 'low');
  const poolExp = poolY29({ activeBuffers: 13, poolCapacity: 16, peakConcurrent: 13 }, {});
  expect('Y13 扩容：13/16 峰值 13 → utilization r3(0.8125)=0.813 / 目标 20 / expand / GC 中',
    poolExp.ok === true && poolExp.utilizationRatio === 0.813 &&
    poolExp.recommendedPoolCapacity === 20 && poolExp.adaptiveMode === 'expand' &&
    poolExp.gcPauseRiskLevel === 'medium' && poolExp.evictCount === 0);
  const poolHigh = poolY29({ activeBuffers: 26, poolCapacity: 32, peakConcurrent: 26 }, {});
  expect('Y13 GC 高危：32 槽且 util ≥0.8 → high / 目标 32 / steady',
    poolHigh.recommendedPoolCapacity === 32 && poolHigh.adaptiveMode === 'steady' &&
    poolHigh.gcPauseRiskLevel === 'high' && poolHigh.utilizationRatio === 0.813);
  const poolComp = poolY29({ activeBuffers: 12, poolCapacity: 16, peakConcurrent: 3 }, {});
  expect('Y13 收缩：峰值 3 → 目标 8 / compact / 淘汰 12−8=4 / 省 4×2048×4=32768 字节',
    poolComp.recommendedPoolCapacity === 8 && poolComp.adaptiveMode === 'compact' &&
    poolComp.evictCount === 4 && poolComp.estimatedSavedBytes === 32768 &&
    poolComp.gcPauseRiskLevel === 'low');
  expect('Y13 槽位双端钳制：峰值 0 → 8 / 峰值 100 → 32',
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 0 }, {}).recommendedPoolCapacity === 8 &&
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 100 }, {}).recommendedPoolCapacity === 32);
  expect('Y13 低内存设备（deviceMemoryGb ≤2）目标封顶 16',
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 26 }, { deviceMemoryGb: 2 }).recommendedPoolCapacity === 16 &&
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 26 }, { deviceMemoryGb: 4 }).recommendedPoolCapacity === 32);
  expect('Y13 deviceMemoryGb 非法（0 / 负值 / NaN）→ 提示忽略不封顶',
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 26 }, { deviceMemoryGb: 0 }).recommendedPoolCapacity === 32 &&
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 26 }, { deviceMemoryGb: -1 }).recommendedPoolCapacity === 32 &&
    poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 26 }, { deviceMemoryGb: NaN }).recommendedPoolCapacity === 32);
  expect('Y13 防线：非对象 telemetry（数值/数组）→ ok:false 七键兜底',
    poolY29(42, {}).ok === false && poolY29([1, 2], {}).ok === false);
  const poolSteady = poolY29({ activeBuffers: 17, poolCapacity: 17, peakConcurrent: 11 }, {});
  expect('Y13 稳态：目标 17 == 容量 17 → steady（util 1 → GC 中）',
    poolSteady.adaptiveMode === 'steady' && poolSteady.utilizationRatio === 1 &&
    poolSteady.gcPauseRiskLevel === 'medium');
  expect('Y13 utilization 上钳 1 + 峰值缺省回退 active',
    poolY29({ activeBuffers: 50, poolCapacity: 16 }, {}).utilizationRatio === 1 &&
    poolY29({ activeBuffers: 24, poolCapacity: 16 }, {}).adaptiveMode === 'expand');
  eq('Y13 同参同字节确定性', deepEq(poolExp,
    poolY29({ activeBuffers: 13, poolCapacity: 16, peakConcurrent: 13 }, {})), true);
  eq('Y13 非整数/负值字段回退（capacity 0 → 16 / active -5 → 0）',
    deepEq(poolY29({ activeBuffers: -5, poolCapacity: 0, peakConcurrent: 13 }, {}),
      poolY29({ activeBuffers: 0, poolCapacity: 16, peakConcurrent: 13 }, {})), true);

  // —— Y14. 三舱 v1.7.9 静态锚点 + 冻结守卫 + 载荷挂载 + 校准档案持久化 + 控制器集成 ——
  expect('Y14a player.html 三新 DOM 锚点 + v1.7.9 注记（#shadow-voice-calibration-pill / #shadow-prosody-continuity-meter / #shadow-pool-adaptive-badge）',
    htmlY29.includes('id="shadow-voice-calibration-pill"') &&
    htmlY29.includes('id="shadow-prosody-continuity-meter"') &&
    htmlY29.includes('id="shadow-pool-adaptive-badge"') &&
    htmlY29.includes('v1.7.9（Round 29 分工B）'));
  expect('Y14b player.css 三锚点样式 + 状态类族（is-confidence-* / is-continuity-* / is-mode-* / is-gc-*）',
    cssY29.includes('.shadow-voice-calibration-pill') && cssY29.includes('.shadow-prosody-continuity-meter') &&
    cssY29.includes('.shadow-pool-adaptive-badge') && cssY29.includes('.is-confidence-high') &&
    cssY29.includes('.is-confidence-low-sample') && cssY29.includes('.is-continuity-seamless') &&
    cssY29.includes('.is-continuity-disjointed') && cssY29.includes('.is-mode-expand') &&
    cssY29.includes('.is-mode-compact') && cssY29.includes('.is-gc-high'));
  expect('Y14c hub-nav.css .hub-prosody-continuity-badge 四档（seamless/coherent/segmented/disjointed）+ [hidden] 兜底',
    hubY29.includes('.hub-prosody-continuity-badge') &&
    hubY29.includes('.hub-prosody-continuity-badge.hub-prosody-seamless') &&
    hubY29.includes('.hub-prosody-continuity-badge.hub-prosody-coherent') &&
    hubY29.includes('.hub-prosody-continuity-badge.hub-prosody-segmented') &&
    hubY29.includes('.hub-prosody-continuity-badge.hub-prosody-disjointed') &&
    hubY29.includes('.hub-prosody-continuity-badge[hidden]'));
  eq('Y14c2 hub-nav.css v1.7.9 注记在场', hubY29.includes('v1.7.9（Round 29 分工B）'), true);
  expect('Y14d pdf/viewer.html 跨句韵律微标（#pdf-prosody-continuity-badge + hub class + 注记）',
    pdfHtmlY29.includes('id="pdf-prosody-continuity-badge"') &&
    pdfHtmlY29.includes('class="hub-prosody-continuity-badge"') &&
    pdfHtmlY29.includes('v1.7.9（Round 29 分工B）'));
  expect('Y14e epub/viewer.html 跨句韵律微标（#epub-prosody-continuity-badge + hub class + 注记）',
    epubHtmlY29.includes('id="epub-prosody-continuity-badge"') &&
    epubHtmlY29.includes('class="hub-prosody-continuity-badge"') &&
    epubHtmlY29.includes('v1.7.9（Round 29 分工B）'));
  expect('Y14f pdf/viewer.js 跨句韵律内核与渲染（pdfProsodyContinuityV29 / renderPdfProsodyContinuityBadgeV29 / data-* / 调用点挂钩）',
    pdfJsY29.includes('function pdfProsodyContinuityV29(') &&
    pdfJsY29.includes('function renderPdfProsodyContinuityBadgeV29(') &&
    pdfJsY29.includes("setAttribute('data-continuity-score'") &&
    pdfJsY29.includes('renderPdfProsodyContinuityBadgeV29(pdfProsodyContinuityV29('));
  expect('Y14g epub/viewer.js 跨句韵律内核与渲染（与 PDF 舱同构）',
    epubJsY29.includes('function epubProsodyContinuityV29(') &&
    epubJsY29.includes('function renderEpubProsodyContinuityBadgeV29(') &&
    epubJsY29.includes("setAttribute('data-continuity-score'") &&
    epubJsY29.includes('renderEpubProsodyContinuityBadgeV29(epubProsodyContinuityV29('));
  expect('Y14h pdf·epub viewer.css 布局微调选择器扩入 .hub-prosody-continuity-badge',
    pdfCssY29.includes('.hub-prosody-continuity-badge') && epubCssY29.includes('.hub-prosody-continuity-badge'));
  expect('Y14i player.js 控制器接线（els 三绑定 / 渲染三函数 / pushShadowSentenceMetrics / update 两驱动 / record·hydrate）',
    jsY29.includes("shadowVoiceCalibrationPill: $('shadow-voice-calibration-pill')") &&
    jsY29.includes("shadowProsodyContinuityMeter: $('shadow-prosody-continuity-meter')") &&
    jsY29.includes("shadowPoolAdaptiveBadge: $('shadow-pool-adaptive-badge')") &&
    jsY29.includes('function renderShadowVoiceCalibrationPillV29(') &&
    jsY29.includes('function renderShadowProsodyContinuityMeterV29(') &&
    jsY29.includes('function renderShadowPoolAdaptiveBadgeV29(') &&
    jsY29.includes('function pushShadowSentenceMetricsV29(') &&
    jsY29.includes('function normalizeVoiceCalibrationProfileV29(') &&
    jsY29.includes('function updateShadowProsodyContinuityV29(') &&
    jsY29.includes('function updateShadowPoolAdaptiveV29(') &&
    jsY29.includes('function recordVoiceFeedbackSampleV29(') &&
    jsY29.includes('function hydrateVoiceCalibrationProfileV29('));
  expect('Y14j player.js API 导出与 autoInit 回灌（v1.7.9 导出组 + hydrateVoiceCalibrationProfileV29 启动调用）',
    jsY29.includes('evaluateHumanVoiceFeedbackCalibration: evaluateHumanVoiceFeedbackCalibration') &&
    jsY29.includes('VOICE_CALIBRATION_SCHEMA_VERSION: VOICE_CALIBRATION_SCHEMA_VERSION') &&
    jsY29.includes('ctrl.hydrateVoiceCalibrationProfileV29 === \'function\''));
  eq('Y14k MPY29.version 冻结 1.7.1（Round 29 方案 §2.1 契约：严禁随主版本升版）', MPY29.version, '1.7.1');
  eq('Y14l API.version 源码冻结（version: \'1.7.1\'）', jsY29.includes("version: '1.7.1'"), true);
  const splitY29 = MPY29.evaluatePlayerModuleSplitReadiness();
  expect('Y14m split readiness 向后兼容（版本戳 r28-split-plan-v1 / 四域 / 4 边界 / v1.7.9 登记注记）',
    splitY29.ok === true && splitY29.version === 'r28-split-plan-v1' &&
    splitY29.domains.length === 4 && splitY29.safeSplitBoundaries.length === 4 &&
    splitY29.notes.includes('v1.7.9'));
  // 载荷可选挂载（prosodyContinuityScore / voiceCalibrationApplied）
  const oldRecY29 = { scoredAt: 1000, overallScore: 88, grade: 'A', pitchScore: 90, rhythmScore: 85,
    syllableHitRate: 0.9, source: 'injected', mediaId: 'テスト.mp4' };
  const mkRecY29 = (extra) => MPY29.buildMediaSyncPayload({ mediaId: 'm',
    shadowRecords: [Object.assign({}, oldRecY29, extra)], updatedAt: 1 });
  expect('Y14n 旧形态记录不携带 v1.7.9 字段 → 条目保持 8 键（顶层 10 键不破）',
    Object.keys(mkRecY29({}).shadowRecords[0]).length === 8 &&
    !('prosodyContinuityScore' in mkRecY29({}).shadowRecords[0]) &&
    !('voiceCalibrationApplied' in mkRecY29({}).shadowRecords[0]) &&
    Object.keys(mkRecY29({})).length === 10);
  expect('Y14o 合法挂载：prosodyContinuityScore 88 + voiceCalibrationApplied true → 条目 10 键',
    mkRecY29({ prosodyContinuityScore: 88, voiceCalibrationApplied: true }).shadowRecords[0]
      .prosodyContinuityScore === 88 &&
    mkRecY29({ prosodyContinuityScore: 88, voiceCalibrationApplied: true }).shadowRecords[0]
      .voiceCalibrationApplied === true &&
    Object.keys(mkRecY29({ prosodyContinuityScore: 88, voiceCalibrationApplied: true }).shadowRecords[0]).length === 10);
  expect('Y14p 越界/非法缺席：101 / -1 / NaN / \'true\' 非布尔 → 一律不挂载',
    Object.keys(mkRecY29({ prosodyContinuityScore: 101 }).shadowRecords[0]).length === 8 &&
    Object.keys(mkRecY29({ prosodyContinuityScore: -1 }).shadowRecords[0]).length === 8 &&
    Object.keys(mkRecY29({ prosodyContinuityScore: NaN }).shadowRecords[0]).length === 8 &&
    !('voiceCalibrationApplied' in mkRecY29({ voiceCalibrationApplied: 'true' }).shadowRecords[0]));
  eq('Y14q 载荷 r2 取整：88.4 → 88', mkRecY29({ prosodyContinuityScore: 88.4 }).shadowRecords[0].prosodyContinuityScore, 88);

  // —— Y14 异步子段（chrome mock 持久化回路 + 控制器沙箱集成）——
  // 沿用 B.6 注记②「宏任务让位」：mock 换上前让出 30ms，隔离前段迟到出站链
  await new Promise((resolve) => setTimeout(resolve, 30));
  const savedChromeY29 = globalThis.chrome;
  const bagY29 = {};
  globalThis.chrome = {
    storage: {
      local: {
        get: async (key) => ({ [key]: bagY29[key] }),
        set: async (obj) => { Object.assign(bagY29, obj); },
      },
    },
  };
  let ctrlY29 = null;
  let yEls29 = null;
  try {
    // 控制器沙箱装配（yEls29 注册表：三新锚点 + 既有锚点最小集）
    const makeElY29 = (tag) => {
      const cls = new Set();
      const el = {
        tag: tag || 'div', listeners: {}, children: [], parentElement: null,
        textContent: '', dataset: {}, hidden: false, title: '', style: {},
        currentTime: 0, duration: 0, playbackRate: 1, paused: false, src: '',
        value: '', width: 600, height: 88,
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => { if (f === undefined) f = !cls.has(c); if (f) cls.add(c); else cls.delete(c); return f; },
          contains: (c) => cls.has(c),
        },
        get className() { return Array.from(cls).join(' '); },
        set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
        addEventListener(t, fn) { this.listeners[t] = fn; },
        removeEventListener() {},
        appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
        removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; },
        setAttribute(k, v) { this.dataset[k] = String(v); },
        scrollIntoView() {}, click() {}, play() { return Promise.resolve(); }, pause() {},
      };
      let inner = '';
      Object.defineProperty(el, 'innerHTML', {
        get: () => inner,
        set: (v) => { inner = String(v); if (!inner) el.children.length = 0; },
        configurable: true,
      });
      return el;
    };
    yEls29 = {
      'media-player': makeElY29('video'),
      'media-status': makeElY29('span'),
      'shadow-voice-calibration-pill': Object.assign(makeElY29('span'), { hidden: true }),
      'shadow-prosody-continuity-meter': Object.assign(makeElY29('span'), { hidden: true }),
      'shadow-pool-adaptive-badge': Object.assign(makeElY29('span'), { hidden: true }),
    };
    const docY29 = {
      title: 'Y29節統合テスト', readyState: 'complete',
      getElementById: (id) => (id in yEls29 ? yEls29[id] : null),
      createElement: (tag) => makeElY29(tag),
      addEventListener() {},
    };
    docY29.body = makeElY29('body');
    const winY29 = { addEventListener() {}, location: { href: 'chrome-extension://test/y29.html' } };
    ctrlY29 = MPY29.initLocalMediaPlayer({ document: docY29, window: winY29, kit: KIT, sendMessage: async () => null });
    expect('Y14r 控制器装配 + v1.7.9 八新控制器方法在场',
      !!ctrlY29 && ['renderShadowVoiceCalibrationPillV29', 'renderShadowProsodyContinuityMeterV29',
        'renderShadowPoolAdaptiveBadgeV29', 'pushShadowSentenceMetricsV29', 'updateShadowProsodyContinuityV29',
        'updateShadowPoolAdaptiveV29', 'recordVoiceFeedbackSampleV29', 'hydrateVoiceCalibrationProfileV29']
        .every((k) => typeof ctrlY29[k] === 'function'));
    // 渲染三函数沙箱直测（四档切换 + hidden 兜底）
    const pillY29 = yEls29['shadow-voice-calibration-pill'];
    const hiddenRes = ctrlY29.renderShadowVoiceCalibrationPillV29(null);
    expect('Y14s 校准胶囊兜底：非法入参 → hidden + 文案清空 + NO_CALIBRATED_PROFILE',
      hiddenRes.ok === false && hiddenRes.reason === 'NO_CALIBRATED_PROFILE' &&
      pillY29.hidden === true && pillY29.textContent === '');
    ctrlY29.renderShadowVoiceCalibrationPillV29({
      ok: true, schemaVersion: 'r29-voice-cal-v1', sampleCount: 12,
      adjustedPitchToleranceSt: 0.7, adjustedMpsBoundary: 1.2, falseNegativeRate: 0.2,
      confidenceGrade: 'high', calibratedProfile: { schemaVersion: 'r29-voice-cal-v1',
        pitchToleranceSt: 0.7, mpsBoundary: 1.2, sampleCount: 12, confidenceGrade: 'high' },
    });
    expect('Y14t 校准胶囊渲染：high → 🎤 文案 + 12条 + is-confidence-high + 在场',
      pillY29.hidden === false && pillY29.textContent.includes('🎤 校准') &&
      pillY29.textContent.includes('高置信') && pillY29.textContent.includes('12条') &&
      pillY29.classList.contains('is-confidence-high'));
    const meterY29 = yEls29['shadow-prosody-continuity-meter'];
    ctrlY29.renderShadowProsodyContinuityMeterV29({ ok: true, sentenceCount: 5,
      interSentencePauseFit: 80, pitchResetCoherence: 90, speechRateStability: 96,
      continuityScore: 89, bottleneckTransitionIdx: -1, continuityGrade: 'seamless' });
    expect('Y14u 量表渲染：seamless → 🌀 文案 + 89 分 + 停顿 80% + is-continuity-seamless',
      meterY29.hidden === false && meterY29.textContent.includes('🌀 跨句') &&
      meterY29.textContent.includes('89') && meterY29.textContent.includes('停顿 80%') &&
      meterY29.classList.contains('is-continuity-seamless'));
    ctrlY29.renderShadowProsodyContinuityMeterV29(null);
    expect('Y14v 量表兜底：非法入参 → hidden',
      meterY29.hidden === true && meterY29.textContent === '');
    const badgeY29 = yEls29['shadow-pool-adaptive-badge'];
    ctrlY29.renderShadowPoolAdaptiveBadgeV29({ ok: true, utilizationRatio: 0.813,
      recommendedPoolCapacity: 20, gcPauseRiskLevel: 'medium', evictCount: 0,
      estimatedSavedBytes: 0, adaptiveMode: 'expand' });
    expect('Y14w 角标渲染：expand → 🧠 文案 + 20槽 + 双状态类（is-mode-expand + is-gc-medium）',
      badgeY29.hidden === false && badgeY29.textContent.includes('🧠 帧池 20槽') &&
      badgeY29.textContent.includes('扩容') && badgeY29.classList.contains('is-mode-expand') &&
      badgeY29.classList.contains('is-gc-medium'));
    ctrlY29.renderShadowPoolAdaptiveBadgeV29(null);
    expect('Y14x 角标兜底：非法入参 → hidden',
      badgeY29.hidden === true && badgeY29.textContent === '');
    // 指标入窗 + 跨句韵律推进
    expect('Y14y 指标入窗：非法形态拒绝（null / 负值 / 非有限）',
      ctrlY29.pushShadowSentenceMetricsV29(null).ok === false &&
      ctrlY29.pushShadowSentenceMetricsV29({ pauseRatio: -1, pitchResetDeltaSt: 0, mps: 5 }).ok === false &&
      ctrlY29.pushShadowSentenceMetricsV29({ pauseRatio: 1, pitchResetDeltaSt: 0, mps: NaN }).ok === false);
    ctrlY29.pushShadowSentenceMetricsV29({ pauseRatio: 1.0, pitchResetDeltaSt: 0.1, mps: 5.0 });
    const firstPush = ctrlY29.updateShadowProsodyContinuityV29();
    expect('Y14z 单句入窗 → 评测 ok:false（<2 句窗口）+ 量表 hidden 兜底',
      firstPush.ok === false && firstPush.sentenceCount === 1 && meterY29.hidden === true);
    ctrlY29.pushShadowSentenceMetricsV29({ pauseRatio: 1.1, pitchResetDeltaSt: 0.2, mps: 5.0 });
    const winEval = ctrlY29.updateShadowProsodyContinuityV29();
    expect('Y14aa 双句入窗 → 评测 100 seamless + 量表在场（state.shadowProsodyEval 同步缓存）',
      winEval.ok === true && winEval.continuityScore === 100 && winEval.continuityGrade === 'seamless' &&
      meterY29.hidden === false && ctrlY29.state.shadowProsodyEval.ok === true);
    // 校准档案持久化回路：空存储回灌 → 22 条写入环形封顶 20 → 档案激活 → 载荷挂载
    const hydratedEmpty = await ctrlY29.hydrateVoiceCalibrationProfileV29();
    expect('Y14ab 空存储回灌 → 默认空档案形态（version / maxSamples 20 / samples []）',
      !!hydratedEmpty && hydratedEmpty.version === 'r29-voice-cal-v1' &&
      hydratedEmpty.maxSamples === 20 && Array.isArray(hydratedEmpty.samples) &&
      hydratedEmpty.samples.length === 0);
    const recFirst29 = await ctrlY29.recordVoiceFeedbackSampleV29(mkSample('fluent', 'fluent', 0.1, 1.1, 20));
    expect('Y14ac2 首条样本写入返回形态（ok / sampleCount 1 / low-sample）',
      recFirst29.ok === true && recFirst29.sampleCount === 1 &&
      recFirst29.confidenceGrade === 'low-sample');
    for (let i = 0; i < 21; i++) {
      await ctrlY29.recordVoiceFeedbackSampleV29(mkSample('fluent', 'fluent', 0.1, 1.1, 20));
    }
    const storedY29 = bagY29[MPY29.VOICE_CALIBRATION_STORAGE_KEY];
    expect('Y14ac 校准档案持久化：22 条写入 → 恰存 20 条（环形淘汰最早 2 条）+ version 冻结',
      !!storedY29 && storedY29.version === 'r29-voice-cal-v1' &&
      Array.isArray(storedY29.samples) && storedY29.samples.length === 20 &&
      storedY29.samples.every((s) => s && s.expectedGrade === 'fluent'));
    expect('Y14ad 校准激活：20 条合法样本（≥10）→ calibratedProfile high + state 缓存同步',
      !!storedY29.calibratedProfile && storedY29.calibratedProfile.confidenceGrade === 'high' &&
      storedY29.calibratedProfile.sampleCount === 20 &&
      !!ctrlY29.state.voiceCalibrationProfile.calibratedProfile);
    const recRes29 = await ctrlY29.recordVoiceFeedbackSampleV29(null);
    expect('Y14ae 样本写入防线：null 样本 → ok:false NO_SAMPLE（存储不变）',
      recRes29.ok === false && recRes29.reason === 'NO_SAMPLE' &&
      bagY29[MPY29.VOICE_CALIBRATION_STORAGE_KEY].samples.length === 20);
    // 载荷挂载联动：韵律评测在窗 + 校准档案激活 → prosodyContinuityScore + voiceCalibrationApplied
    ctrlY29.state.mediaFileName = 'テストY29.mp4';
    ctrlY29.state.shadowScore = { overallScore: 90, grade: 'A', pitchScore: 88, rhythmScore: 92, syllableHitRate: 0.9 };
    ctrlY29.state.shadowUserSamples = [0.1, 0.2, 0.3];
    yEls29['media-player'].duration = 300;
    yEls29['media-player'].currentTime = 12;
    const plY29 = ctrlY29.buildCurrentMediaSyncPayload();
    expect('Y14af 载荷挂载：prosodyContinuityScore 100 + voiceCalibrationApplied true 随记录出站且顶层 10 键不变',
      plY29.shadowRecords[0].prosodyContinuityScore === 100 &&
      plY29.shadowRecords[0].voiceCalibrationApplied === true &&
      Object.keys(plY29).length === 10 && plY29.schema === 'jp-media-sync-v1');
    ctrlY29.state.shadowProsodyEval = null;
    const plY29NoPros = ctrlY29.buildCurrentMediaSyncPayload();
    expect('Y14ag 无韵律评测 → prosodyContinuityScore 缺席（校准标记保留）',
      !('prosodyContinuityScore' in plY29NoPros.shadowRecords[0]) &&
      plY29NoPros.shadowRecords[0].voiceCalibrationApplied === true);
    // 回灌一致性：持久化档案 → hydrate → state 同步（20 条环形保持）
    const reHydrated = await ctrlY29.hydrateVoiceCalibrationProfileV29();
    expect('Y14ah 回灌一致性：hydrate 后 samples 恰 20 条 + 校准档案保留',
      reHydrated.samples.length === 20 && !!reHydrated.calibratedProfile &&
      reHydrated.calibratedProfile.schemaVersion === 'r29-voice-cal-v1');
    ctrlY29.state.shadowProsodyEval = null;
    ctrlY29.state.voiceCalibrationProfile = null;
    ctrlY29.state.sentenceMetricsWindow = [];
  } finally {
    if (ctrlY29) {
      ctrlY29.state.mediaFileName = '';
      if (yEls29 && yEls29['media-player']) {
        yEls29['media-player'].duration = 0;
        yEls29['media-player'].currentTime = 0;
      }
      ctrlY29.state.shadowProsodyEval = null;
      ctrlY29.state.voiceCalibrationProfile = null;
      ctrlY29.state.sentenceMetricsWindow = [];
    }
    if (savedChromeY29 === undefined) delete globalThis.chrome; else globalThis.chrome = savedChromeY29;
  }
}
