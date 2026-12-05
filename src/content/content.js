// 日语划词翻译 - content script
// 与「新闻取词生词本」完全独立：独立的 Shadow DOM 宿主（window.__jptHost）、
// jp- 前缀类名、独立消息协议，互不干扰。
// 触发方式：划词 / 双击取词 / YouTube 字幕点词 / 右键菜单 / 复制触发。
// 仅处理日文内容（判定门）；英文交给「新闻取词生词本 1.4.7」。
// 1.5.2：整页 ruby 注音（右下角「ふ」开关）/ FIND_WORD 竞态迟到补查（P2-8）/ 收藏带视频时间戳。
// 1.6.0：视频/新闻功能批次——字幕面板收藏词高亮 / watch 页 AB 循环（Alt+A·Alt+B）/
//        新闻段落朗读条（hover 段首「▶」逐句朗读）/ 「复制译文」Shift+点击复制 Markdown。
// 1.6.3：竖排排版（縦書き）自适应与防划选破除——writing-mode 检测与竖排选区坐标修正 /
//        气泡·mini 卡竖排左右侧智能贴靠 / 注音「ふ」与句型「文」竖排样式 /
//        user-select:none 破除样式与 selectstart·copy·mousedown 捕获阶段事件放行。
// 1.6.4（Round 14 分工B）：视频套件通用化——经 globalThis.__JP_VIDEO_KIT__
//        （src/content/content-video.js，manifest 顺序注入）把 YouTube 专属的
//        字幕点词/双语浮层/逐句面板/AB 循环/倍速快捷键扩展到 Bilibili（视频+番剧）
//        与带字幕轨的通用 HTML5 <video> 页；收藏自动附带 3~5s 原声切片
//        （SAVE_AUDIO_CLIP）；气泡整句卡「🌿 语法剖析」折叠面板
//        （buildBubbleSyntaxTree 轻量句法拆解）；页面消息 ANALYZE_PAGE_ARTICLE
//        全文分词与 JLPT 分布统计（供侧栏「📊 文章透视」）。
// 1.6.5（Round 15 分工B）：第一现场原声直录闭环——气泡「🎙️ 原声收藏 (Alt+V)」按钮
//        （.jp-bubble-audio-save-btn）调用 __JP_VIDEO_KIT__.captureAndPackCurrentSubtitleAudio
//        一键截取当前字幕句伴音 → SAVE_AUDIO_CLIP 入库 → ADD_VOCAB/UPDATE_VOCAB 绑定
//        audioClipId 与原句；「🌿 句法剖析」微卡（.jp-bubble-syntax-toggle）优先消费
//        分工C dissectJapaneseSentence 冻结契约，渲染口语省略格虚线徽标
//        .syntax-badge-omitted（无 dissect 环境时回退内置轻量解析）。
// 1.6.6（Round 16 分工B）：四级录音管线 Offscreen 穿透接入——气泡直录回调识别
//        captureResult.mode === 'offscreen'（CAPTURE_TAB_AUDIO_OFFSCREEN 后台通道），
//        状态提示「🎙️ 已通过后台通道捕获原声并绑定」；__jptDebug 新增
//        getLastAudioCaptureMode()（'wav-direct'|'mediarecorder'|'offscreen'|
//        'tts-fallback'），供 CDP E2E 与单测断言录音链路走向。
(() => {
  if (window.__jptHost || window.__jptLoaded) return;
  window.__jptLoaded = true; // 双注入防护：内置匹配与动态注册同时命中同一页面时只跑一份

  const settings = {
    fontSize: 15,
    enableSelection: true,
    enableDblclick: true,
    captionClick: true,
    hotkeysHint: true,
    compactMode: false,
    sentenceEngine: 'fast',
    disabledSites: [],
    // 1.4.9：扩展级开关进默认表——GET_SETTINGS 失败/旧版漏发时不再静默降级
    enableLLM: false,
    ttsEngine: 'auto',
    ttsVoiceName: '',
    ttsRate: 1.0,
    ttsSlowRate: 0.75,
    // v1.9.0：零点击悬停查词修饰键（'shift' | 'alt' | 'none'，默认 'shift'）
    hoverModifier: 'shift',
    // v2.0.0：选中/点查/悬停单词时自动发音（默认开启，100% 免费）
    autoSpeakOnSelect: true,
    // v1.9.0：视频查词自动暂停/恢复 & 网页生词复现微标（100% 免费零配置）
    autoPauseVideo: true,
    vocabRecallGlow: false,
    // 1.5.2：整页注音默认关——本版开关只在页面右下角「ふ」按钮（不进设置页 UI），
    // 设置项预留，GET_SETTINGS 覆盖后可作为全局默认值
    furiganaOn: false,
  };

  let host = null;
  let shadow = null;
  let bubble = null;
  let current = null;
  let lookupSeq = 0;
  let lastAutoSpokenSeq = 0;
  let autoSpeakHoverTimer = 0;
  let saving = false;
  let justShownAt = 0;
  let ignoreSelectUntil = 0;
  let selDebounce = null;
  let scrollHideTimer = null;
  let downX = 0;
  let downY = 0;
  let downAt = 0;
  let maxDrag = 0;
  let lastCopyText = '';
  let lastCopyAt = 0;
  let pointerDown = false; // 1.4.9：拖选途中 selectionchange 不逐段出窗（松手后由 mouseup 路径统一出）
  // 最近一次按下的动作（页面吞掉 click 时的兜底执行）
  let lastAction = null;
  // 1.6.0：「复制译文」点击时的 Shift 修饰——Shift+点击复制 Markdown（词/假名/释义/例句/来源），
  // 默认（不带 Shift）复制行为不变；主 click 通道与 pointerup 兜底通道都要在 runAction 前捕获
  let copyShift = false;

  // YouTube 自带字幕(.ytp-caption-segment) 与 Google Meet 网页字幕(.a4cQT)：
  // 按下时记录，click/dblclick 时拦下播放器的暂停/全屏反应
  // 1.6.4：补入 Bilibili 字幕文本节点（.bpx-player-subtitle-panel-text），B 站字幕点词同链路
  // 1.8.0：补入直播可点词块（.jp-live-tok）与 Twitch 原生字幕（[data-a-target="player-captions-container"]）
  const CAPTION_SEL = '.ytp-caption-segment, .a4cQT, .bpx-player-subtitle-panel-text, .jp-live-tok, [data-a-target="player-captions-container"]';
  // 字幕窗口容器：几何取词/几何识别的锚点（segment 类名变了它也在）
  // 1.6.4：补入 B 站字幕面板容器；1.8.0：补入 Twitch 播放器字幕容器
  const YT_CAPTION_WIN_SEL = '.ytp-caption-window-container, .bpx-player-subtitle-panel-wrap, .bilibili-player-video-subtitle, [data-a-target="player-captions-container"]';
  let ytCaptionPress = null;

  function ytCaptionHit(t) {
    try {
      return !!(t && t.closest && t.closest(CAPTION_SEL));
    } catch (_) {
      return false;
    }
  }

  // 几何兜底识别字幕按下：YouTube 改字幕 segment 类名导致 ytCaptionHit 失配时，
  // 只要点击点落在字幕窗口矩形 ±6px 内仍视为字幕按下（后续由 captionWordAt 几何裁决有无文字）
  function ytCaptionPointHit(x, y) {
    try {
      const el = document.querySelector(YT_CAPTION_WIN_SEL);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (!r || (!r.width && !r.height)) return false;
      return x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6;
    } catch (_) {
      return false;
    }
  }

  // —— v1.6.4 / v1.8.0 通用视频与直播/新闻模块访问器 ——
  function videoKit() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      return (g && g.__JP_VIDEO_KIT__) || null;
    } catch (_) { return null; }
  }
  function liveKit() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      return (g && g.__JP_LIVE_KIT__) || null;
    } catch (_) { return null; }
  }
  function newsKit() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      return (g && g.__JP_NEWS_KIT__) || null;
    } catch (_) { return null; }
  }

  function vpPlatform() {
    const kit = videoKit();
    if (kit && typeof kit.detectVideoPlatform === 'function') {
      try { return kit.detectVideoPlatform(location.href, document) || 'none'; } catch (_) {}
    }
    return ytIsWatch() ? 'youtube' : 'none';
  }

  function vpIsVideoPage() { return vpPlatform() !== 'none'; }

  function vpIsLivestream() {
    const kit = videoKit();
    if (kit && typeof kit.isLivestream === 'function') {
      try { return !!kit.isLivestream(location.href, document); } catch (_) {}
    }
    return false;
  }

  // HTML5 页快捷键门槛：页面必须带字幕（<track> 声明或 textTracks 有字幕轨）才劫持
  // Alt 快捷键——普通带 <video> 的页面（视频博客等）不劫持按键
  function vpHasSubtitles(platform) {
    const p = platform || vpPlatform();
    if (p === 'youtube' || p === 'twitch' || p === 'bilibili') return true;
    if (p !== 'html5') return false;
    try {
      const v = document.querySelector('video');
      if (!v) return false;
      if (v.textTracks && v.textTracks.length) {
        for (let i = 0; i < v.textTracks.length; i++) {
          const t = v.textTracks[i];
          if (t && (t.mode === 'showing' || t.mode === 'hidden' || /^subtit|^capt/i.test(String(t.kind || '')))) return true;
        }
      }
      return !!v.querySelector('track');
    } catch (_) { return false; }
  }

  // 视频元素（各平台选择器殊途同归：主播放器优先，任一 <video> 兜底）
  function vpVideoEl() {
    return document.querySelector('video.html5-main-video') ||
      document.querySelector('[data-a-target="video-player"] video') ||
      document.querySelector('.bpx-player-video-wrap video') ||
      document.querySelector('video');
  }

  // 浮层/字幕监听锚定的播放器容器：双语字幕 overlay 以 position:absolute 挂其下
  function vpPlayerEl() {
    const p = vpPlatform();
    try {
      if (p === 'twitch') {
        return document.querySelector('[data-a-target="video-player"] .video-player__container') ||
          document.querySelector('[data-a-target="video-player"]') ||
          document.querySelector('.video-player__container') || document.body;
      }
      if (p === 'bilibili') {
        return document.querySelector('.bpx-player-container') ||
          document.querySelector('#bilibili-player') ||
          document.querySelector('.bpx-player-video-area') || document.body;
      }
      if (p === 'html5') {
        const v = document.querySelector('video');
        return (v && v.parentElement) || document.body;
      }
      return document.querySelector('.html5-video-player') || document.body;
    } catch (_) { return document.body; }
  }

  // 当前字幕文本统一口径：html5 走 textTracks.activeCues（浏览器渲染字幕不在 DOM），
  // YouTube/B站走 DOM 字幕选择器
  function vpCaptionText() {
    try {
      if (vpPlatform() === 'html5') {
        const v = document.querySelector('video');
        const tt = v && v.textTracks;
        if (tt && tt.length) {
          for (let pass = 0; pass < 2; pass++) {
            for (let i = 0; i < tt.length; i++) {
              const tr = tt[i];
              if (!tr || !/^subtit|^capt/i.test(String(tr.kind || ''))) continue;
              if (pass === 0 && tr.mode !== 'showing' && tr.mode !== 'hidden') continue;
              const cues = tr.activeCues;
              if (cues && cues.length) {
                let t = '';
                for (let k = 0; k < cues.length; k++) t += String((cues[k] && cues[k].text) || '') + ' ';
                return t.replace(/\s+/g, ' ').trim();
              }
            }
          }
        }
        return '';
      }
    } catch (_) {}
    return ytCaptionText();
  }

  // v1.6.4：视频页收藏自动附带 3~5s 原声切片（SAVE_AUDIO_CLIP，SW 端按 word 绑定
  // audioClipId/audioMeta）。捕获失败（CORS/无音轨）静默降级——收藏主流程已成功，
  // 原声只是增益，绝不报错打扰；vpAudioBusy 防连点重复采集。
  let vpAudioBusy = false;
  function vpAttachAudioClip(word, videoTime) {
    try {
      const kit = videoKit();
      if (!kit || typeof kit.captureVideoAudioSlice !== 'function' || vpAudioBusy) return;
      if (!vpIsVideoPage()) return;
      // v1.8.0：直播页优先尝试从 Offscreen 30s 环形缓冲回溯刚说完的真实 WAV（走 3MB ADD_VOCAB_WITH_AUDIO 通道，
      // 严守 SAVE_AUDIO_CLIP 160KB 原配额不动，且过滤 440Hz synth 假音频）
      if (vpIsLivestream()) {
        vpAudioBusy = true;
        const cueMeta = current && current.liveCueMeta;
        chrome.runtime.sendMessage({
          type: 'LIVE_RING_SLICE_WAV',
          durationMs: 4200,
          sampleStart: cueMeta ? (cueMeta.ringSampleStart != null ? cueMeta.ringSampleStart : cueMeta.sampleStart) : undefined,
          sampleEnd: cueMeta ? (cueMeta.ringSampleEnd != null ? cueMeta.ringSampleEnd : cueMeta.sampleEnd) : undefined,
        }).then(function (ringRes) {
          if (ringRes && ringRes.ok && ringRes.dataUrl && ringRes.captureMode !== 'offscreen-synth-fallback') {
            vpAudioBusy = false;
            return chrome.runtime.sendMessage({
              type: 'ADD_VOCAB_WITH_AUDIO',
              entry: {
                word: String(word || ''),
                type: 'word',
                pitch: (current && current.result && current.result.pitch) || '',
                jlpt: (current && current.result && current.result.jlpt) || '',
                sourceUrl: (current && current.url) || location.href,
                sourceTitle: (current && current.title) || document.title || '',
                sourceType: vpPlatform(),
                videoTime: typeof videoTime === 'number' && isFinite(videoTime) ? videoTime : ytVideoTimestamp(),
              },
              audioWavBase64: ringRes.dataUrl,
              audio: {
                dataUrl: ringRes.dataUrl,
                mimeType: 'audio/wav',
                durationMs: Number(ringRes.durationMs) || 4200,
                sourceType: vpPlatform(),
              },
            }).then(function (r2) {
              if (r2 && r2.ok) showHint('🎙️ 已回溯绑定直播原声');
            }).catch(function () {});
          }
          vpAudioBusy = false;
          vpAttachVodSlice(kit, word, videoTime);
        }).catch(function () {
          vpAudioBusy = false;
          vpAttachVodSlice(kit, word, videoTime);
        });
        return;
      }
      vpAttachVodSlice(kit, word, videoTime);
    } catch (_) { vpAudioBusy = false; }
  }

  function vpAttachVodSlice(kit, word, videoTime) {
    try {
      if (vpAudioBusy) return;
      const v = vpVideoEl();
      if (!v) return;
      vpAudioBusy = true;
      kit.captureVideoAudioSlice(v, {
        durationMs: 3600,
        videoTime: typeof videoTime === 'number' && isFinite(videoTime) ? videoTime : undefined,
      }).then(function (res) {
        vpAudioBusy = false;
        if (!res || !res.ok || !res.dataUrl) return; // 降级：只留文字与时间戳，不打扰
        try {
          chrome.runtime.sendMessage({
            type: 'SAVE_AUDIO_CLIP',
            word: String(word || ''),
            dataUrl: res.dataUrl,
            mime: res.mime || 'audio/webm;codecs=opus',
            durationMs: res.durationMs,
            sourceType: vpPlatform(),
            videoTime: res.videoTime,
          }).then(function (r) {
            if (r && r.ok) showHint('🎙️ 已附带原声');
          }).catch(function () {});
        } catch (_) {}
      }).catch(function () { vpAudioBusy = false; });
    } catch (_) { vpAudioBusy = false; }
  }

  // —— v1.6.5 气泡「🎙️ 原声收藏 (Alt+V)」第一现场一键直录（Round 15 分工B）——
  // 气泡操作栏按钮（.jp-bubble-audio-save-btn）与快捷键 Alt+V 共用本流程：
  //   captureAndPackCurrentSubtitleAudio 打包字幕句伴音（无损 WAV 优先 / MediaStream 兜底）
  //   → SAVE_AUDIO_CLIP（Round15 冻结协议 §2.1 字段）取 clipId
  //   → 生词不存在则 ADD_VOCAB 补录 → UPDATE_VOCAB 绑定 audioClipId + 原句
  // 降级（NO_VIDEO / CORS 污染）：仍正常收藏生词与原句，气泡内温和提示 + TTS 回退。
  let bubbleAudioSaveBusy = false;

  // 页面是否存在可录原声的媒体（视频站点 / 任意 <video> 或 <audio> 元素）
  function bubbleAudioAvailable() {
    try {
      if (vpIsVideoPage()) return true;
      if (document.querySelector('video') || document.querySelector('audio')) return true;
    } catch (_) {}
    return false;
  }

  function bubbleAudioSaveBtn() {
    return shadow && shadow.getElementById('jp-audio-save');
  }

  function bubbleAudioSaveBtnState(btn, text, busy) {
    try {
      if (!btn) return;
      btn.textContent = text;
      btn.classList.toggle('jp-audio-busy', !!busy);
    } catch (_) {}
  }

  // 收藏/更新生词条目并绑定切片（word 必在库：先补录再绑定，两级 SW 版本都兼容）
  async function bubbleBindAudioToVocab(word, entryBase, clipId, sentence) {
    try {
      const fw = await chrome.runtime.sendMessage({ type: 'FIND_WORD', word: word });
      if (!fw || !fw.found) {
        await chrome.runtime.sendMessage({
          type: 'ADD_VOCAB',
          entry: Object.assign({
            word: word,
            sentence: sentence || '',
            type: 'word',
          }, entryBase || {}),
        });
      }
      const patch = { sentence: sentence || '' };
      if (clipId) patch.audioClipId = clipId;
      const up = await chrome.runtime.sendMessage({ type: 'UPDATE_VOCAB', word: word, patch: patch });
      return !!(up && up.ok);
    } catch (_) {
      return false;
    }
  }

  // ===== v1.7.4（Round24 分工C）划词气泡 FSRS 直透徽章 + 1-4 快速复习 =====
  // 冻结协议 §2.4 Track C：气泡顶部 .jp-bubble-fsrs-badge 直透 FSRS 4.5 瞬时可提取性
  // R 与到期状态徽章，1~4 评分按钮（.jp-bubble-fsrs-rate-btn[data-rating="1..4"]）气泡内
  // 快速复习。契约函数优先（E2E/沙箱注入 __JP_STUDY_UTILS__ 时直调 study.js 同向量内核），
  // 缺席时走本地兜底（与 chunkMergeFn/clauseTreeFn 同一模式，内容脚本离线独立可用）。
  // 写回通道：生词分桶经 UPDATE_VOCAB patch.fsrs.{s,d}（SW 权威托管开放端点，白名单钳制
  // s∈[0.3,3650]/d∈[1,10]）；错题本 jpPracticeMistakeLog 直读直写（与 PDF/ePub 阅读舱惯例
  // 一致），语义复用 collectPracticeMistakeEntries 冻结契约：again 累加、good/easy 消解。
  function bubbleFsrsBadgeFn() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      const u = g && g.__JP_STUDY_UTILS__;
      if (u && typeof u.computeBubbleFsrsBadge === 'function') return u.computeBubbleFsrsBadge;
    } catch (_) {}
    return localComputeBubbleFsrsBadge;
  }
  function bubbleFsrsReviewFn() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      const u = g && g.__JP_STUDY_UTILS__;
      if (u && typeof u.applyBubbleFsrsQuickReview === 'function') return u.applyBubbleFsrsQuickReview;
    } catch (_) {}
    return localApplyBubbleFsrsQuickReview;
  }

  // 本地兜底 FSRS-4.5 内核（17 维权重冻结表与 SW FSRS_W / study.js BUBBLE_FSRS_W 同向量）
  const LOCAL_FSRS_W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
    1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
  const LOCAL_FSRS_FACTOR = 19 / 81;
  const LOCAL_FSRS_DAY_MS = 24 * 3600 * 1000;
  function localFsrsFieldOf(entry, contractKey, legacyKey) {
    if (!entry || typeof entry !== 'object') return undefined;
    const f = (entry.fsrs && typeof entry.fsrs === 'object') ? entry.fsrs[contractKey] : undefined;
    if (f != null) return f;
    if (entry[contractKey] != null) return entry[contractKey];
    return legacyKey ? entry[legacyKey] : undefined;
  }
  function localComputeBubbleFsrsBadge(word, vocabEntry, mistakeEntry, nowMs) {
    const nowRaw = Number(nowMs);
    const now = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
    const hasVocab = !!(vocabEntry && typeof vocabEntry === 'object' && !Array.isArray(vocabEntry));
    const hasMistake = !!(mistakeEntry && typeof mistakeEntry === 'object' && !Array.isArray(mistakeEntry));
    if (!hasVocab && !hasMistake) {
      return { tracked: false, retrievability: 0, retentionPct: 0, dueDays: 0, statusLabel: '', badgeTone: 'none' };
    }
    const src = hasVocab ? vocabEntry : mistakeEntry;
    const lastReviewRaw = localFsrsFieldOf(src, 'lastReviewAt', null);
    const lastReviewMs = (!hasVocab && (lastReviewRaw == null || !(Number(lastReviewRaw) > 0)) &&
      mistakeEntry && typeof mistakeEntry === 'object') ? mistakeEntry.lastWrongAt : lastReviewRaw;
    const lrNum = Number(lastReviewMs);
    const sNum = Number(localFsrsFieldOf(src, 'stability', 's'));
    let R = 0; // 缺失复习时点 → 新/到期条目（与 study.js / Track A 同口径）
    if (Number.isFinite(lrNum) && lrNum > 0) {
      const S = Math.max(0.1, Number.isFinite(sNum) && sNum > 0 ? sNum : 1);
      const tDays = Math.max(0, (now - lrNum) / LOCAL_FSRS_DAY_MS);
      R = Math.pow(1 + LOCAL_FSRS_FACTOR * (tDays / S), -0.5);
    }
    const dueMsRaw = Number(localFsrsFieldOf(src, 'nextReviewAt', 'dueAt'));
    const dueMs = Number.isFinite(dueMsRaw) && dueMsRaw > 0 ? dueMsRaw : null;
    const dueDays = dueMs == null ? 0 : Math.ceil((dueMs - now) / LOCAL_FSRS_DAY_MS);
    const isDue = dueMs == null || dueMs <= now;
    const retentionPct = Math.round(R * 100);
    const badgeTone = isDue ? 'due' : (R < 0.9 ? 'risk' : 'fresh');
    const statusLabel = badgeTone === 'due'
      ? '熟练度 ' + retentionPct + '% · 待复习'
      : '熟练度 ' + retentionPct + '% · ' + dueDays + '天后复习' + (badgeTone === 'risk' ? '（衰减）' : '');
    return { tracked: true, retrievability: R, retentionPct: retentionPct, dueDays: dueDays, statusLabel: statusLabel, badgeTone: badgeTone };
  }
  function localApplyBubbleFsrsQuickReview(entry, rating, nowMs) {
    const nowRaw = Number(nowMs);
    const now = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
    const base = (entry && typeof entry === 'object' && !Array.isArray(entry)) ? entry : {};
    if (!(typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 4)) {
      return Object.assign({}, base); // 非法评分：原样浅拷贝，不崩溃零突变
    }
    let s = Number(localFsrsFieldOf(base, 'stability', 's'));
    let d = Number(localFsrsFieldOf(base, 'difficulty', 'd'));
    if (!Number.isFinite(s) || s <= 0 || !Number.isFinite(d) || d <= 0) {
      const stage = Math.min(Math.max(Math.floor(Number(base.stage) || 0), 0), 5);
      const legacyBase = [0.6, 1, 2, 4, 8, 15][stage];
      s = legacyBase * (stage > 4 ? Math.pow(1.5, stage - 4) : 1);
      d = Math.min(10, Math.max(1, 5 + (Number(base.lapses) || 0) * 0.6));
    }
    const lr = Number(localFsrsFieldOf(base, 'lastReviewAt', null));
    const tDays = (Number.isFinite(lr) && lr > 0) ? Math.max(0, (now - lr) / LOCAL_FSRS_DAY_MS) : 0;
    const R = Math.pow(1 + LOCAL_FSRS_FACTOR * (tDays / Math.max(s, 0.1)), -0.5);
    const w = LOCAL_FSRS_W;
    let s1;
    if (rating === 1) {
      s1 = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - R));
    } else {
      const inc = Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) *
        (Math.exp(w[10] * (1 - R)) - 1) *
        (rating === 2 ? w[15] : 1) * (rating === 4 ? w[16] : 1);
      s1 = s * (1 + inc);
    }
    const d0 = w[4] - Math.exp(w[5] * (rating - 1)) + 1;
    let d1 = w[6] * d0 + (1 - w[6]) * (d - w[7] * (rating - 3));
    s1 = Math.min(Math.max(s1, 0.3), 3650);
    d1 = Math.min(Math.max(d1, 1), 10);
    const intervalDays = Math.min(Math.max(Math.round(s1 * (Math.pow(0.9, 1 / -0.5) - 1) / LOCAL_FSRS_FACTOR), 1), 365);
    const reps = (Number(localFsrsFieldOf(base, 'reps', 'reviews')) || 0) + 1;
    const lapses = (Number(localFsrsFieldOf(base, 'lapses', 'lapses')) || 0) + (rating === 1 ? 1 : 0);
    const nextMs = now + intervalDays * LOCAL_FSRS_DAY_MS;
    const patch = {
      stability: s1, difficulty: d1, reps: reps, lapses: lapses,
      lastReviewAt: now, nextReviewAt: nextMs,
      s: s1, d: d1, dueAt: nextMs, reviews: reps,
    };
    const out = Object.assign({}, base, patch);
    if (base.fsrs && typeof base.fsrs === 'object' && !Array.isArray(base.fsrs)) {
      out.fsrs = Object.assign({}, base.fsrs, patch);
    }
    return out;
  }
  // 本地兜底：单条评分结果并入错题本（与 study.js collectPracticeMistakeEntries 语义同向量：
  // again → 写入/累加 wrongCount+1、lastWrongAt=now；good/easy → 在册即消解移除；其余 noop）
  function localMergeMistakeRate(existingLog, word, rating, nowMs) {
    const base = Array.isArray(existingLog) ? existingLog.slice() : [];
    const w = String(word == null ? '' : word).trim();
    if (!w) return { changed: false, log: base };
    const idx = base.findIndex(function (x) { return x && typeof x === 'object' && String(x.word || '').trim() === w; });
    let changed = false;
    if (rating === 1) {
      if (idx >= 0) {
        const e = Object.assign({}, base[idx]);
        e.wrongCount = Math.max(1, (Number(e.wrongCount) || 1) + 1);
        e.lastWrongAt = nowMs;
        base[idx] = e;
      } else {
        base.push({ word: w, reading: '', meaning: '', jlpt: '', questionType: '', wrongCount: 1, lastWrongAt: nowMs, audioClipId: null });
      }
      changed = true;
    } else if (rating >= 3 && idx >= 0) {
      base.splice(idx, 1);
      changed = true;
    }
    if (changed) {
      base.sort(function (a, b) { return (Number(b && b.lastWrongAt) || 0) - (Number(a && a.lastWrongAt) || 0); });
      if (base.length > 200) base.length = 200;
    }
    return { changed: changed, log: base };
  }
  // 错题本评分并入（契约 collectPracticeMistakeEntries 优先，返回统一 { changed, log }）
  function mergeBubbleMistakeRate(existingLog, word, rating, nowMs) {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      const u = g && g.__JP_STUDY_UTILS__;
      if (u && typeof u.collectPracticeMistakeEntries === 'function') {
        const res = u.collectPracticeMistakeEntries(existingLog, [{ word: word, rating: rating }], nowMs);
        return { changed: (res.newlyAddedCount + res.updatedExistingCount + res.resolvedCount) > 0, log: res.updatedLog };
      }
    } catch (_) {}
    return localMergeMistakeRate(existingLog, word, rating, nowMs);
  }

  // FSRS 徽章 + 1-4 评分按钮 HTML（冻结选择器：.jp-bubble-fsrs-badge / .jp-bubble-fsrs-actions /
  // .jp-bubble-fsrs-rate-btn[data-rating="1..4"]；未 tracked 返回空串整槽隐藏）
  function bubbleFsrsBadgeHtml(badge) {
    if (!badge || !badge.tracked) return '';
    return '<span class="jp-bubble-fsrs-badge jp-fsrs-tone-' + badge.badgeTone + '"' +
      ' data-fsrs-tone="' + badge.badgeTone + '" data-fsrs-pct="' + badge.retentionPct + '"' +
      ' data-fsrs-due-days="' + badge.dueDays + '">' + escapeHtml(badge.statusLabel) + '</span>' +
      '<span class="jp-bubble-fsrs-actions" data-fsrs-actions="1">' +
      '<button type="button" class="jp-bubble-fsrs-rate-btn" data-act="fsrs-rate" data-rating="1" title="Again 忘了">忘</button>' +
      '<button type="button" class="jp-bubble-fsrs-rate-btn" data-act="fsrs-rate" data-rating="2" title="Hard 困难">难</button>' +
      '<button type="button" class="jp-bubble-fsrs-rate-btn" data-act="fsrs-rate" data-rating="3" title="Good 良好">良</button>' +
      '<button type="button" class="jp-bubble-fsrs-rate-btn" data-act="fsrs-rate" data-rating="4" title="Easy 轻松">易</button>' +
      '</span>';
  }

  function applyBubbleFsrsBadgeToSlot() {
    try {
      if (!current || !bubble) return;
      const badge = bubbleFsrsBadgeFn()(current.head, current.fsrsItem || null, current.fsrsMistake || null, Date.now());
      current.fsrsBadge = badge;
      const slot = shadow && shadow.getElementById('jp-fsrs-slot');
      if (slot) slot.innerHTML = bubbleFsrsBadgeHtml(badge);
      syncDebug();
    } catch (_) {}
  }

  // 徽章调度：词模式划词时异步读分桶词条（FIND_WORD）+ 错题本（直读），命中任一即渲染
  // 徽章；同词重画（展开义项/返回词条）走 current 缓存零重复请求；翻词后旧响应按 seq 丢弃
  let fsrsBadgeSeq = 0;
  async function scheduleBubbleFsrsBadge(word) {
    const seq = ++fsrsBadgeSeq;
    const w = String(word || '').trim();
    if (!w) return;
    try {
      if (current && current.fsrsWord === w && current.fsrsItem !== undefined) {
        applyBubbleFsrsBadgeToSlot();
        return;
      }
      let item = null;
      try {
        const fw = await chrome.runtime.sendMessage({ type: 'FIND_WORD', word: w });
        if (fw && fw.found && fw.item) item = fw.item;
      } catch (_) {}
      let mistake = null;
      try {
        const st = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log = Array.isArray(st && st.jpPracticeMistakeLog) ? st.jpPracticeMistakeLog : [];
        mistake = log.find(function (x) { return x && String(x.word || '').trim() === w; }) || null;
      } catch (_) {}
      if (seq !== fsrsBadgeSeq || !current || String(current.head || '').trim() !== w) return;
      current.fsrsWord = w;
      current.fsrsItem = item;
      current.fsrsMistake = mistake;
      applyBubbleFsrsBadgeToSlot();
    } catch (_) {}
  }

  // 1-4 快速复习：applyBubbleFsrsQuickReview → UPDATE_VOCAB patch.fsrs.{s,d} 回写分桶（SW
  // applyVocabPatch 白名单本轮冻结 s/d 两字段）→ 错题本语义同步（again 累加 / good·easy 消解）
  // → 就地刷新徽章（本地态先行 updated 全量字段，R 重算即「熟练度 100% · N 天后复习」）
  let fsrsRateBusy = false;
  async function applyBubbleFsrsRate(rating) {
    if (fsrsRateBusy || !current || !current.head) return false;
    const r = Number(rating);
    if (!(r === 1 || r === 2 || r === 3 || r === 4)) return false;
    const word = current.head;
    const entry = current.fsrsItem || null;
    if (!entry && !current.fsrsMistake) return false;
    fsrsRateBusy = true;
    try {
      const now = Date.now();
      let updated = null;
      if (entry) {
        updated = bubbleFsrsReviewFn()(entry, r, now) || null;
        try {
          const up = await chrome.runtime.sendMessage({
            type: 'UPDATE_VOCAB',
            word: word,
            patch: { fsrs: { s: updated.s, d: updated.d } },
          });
          if (up && up.ok) current.fsrsItem = updated;
        } catch (_) {}
      }
      try {
        const st = await chrome.storage.local.get('jpPracticeMistakeLog');
        const log = Array.isArray(st && st.jpPracticeMistakeLog) ? st.jpPracticeMistakeLog : [];
        const merged = mergeBubbleMistakeRate(log, word, r, now);
        if (merged && merged.changed) {
          await chrome.storage.local.set({ jpPracticeMistakeLog: merged.log });
        }
      } catch (_) {}
      try {
        const st2 = await chrome.storage.local.get('jpPracticeMistakeLog');
        const arr2 = Array.isArray(st2 && st2.jpPracticeMistakeLog) ? st2.jpPracticeMistakeLog : [];
        current.fsrsMistake = arr2.find(function (x) { return x && String(x.word || '').trim() === word; }) || null;
      } catch (_) {}
      applyBubbleFsrsBadgeToSlot();
      const RATE_NAME = { 1: '忘（Again）', 2: '难（Hard）', 3: '良（Good）', 4: '易（Easy）' };
      const ivl = updated ? Math.max(0, Math.round((updated.dueAt - now) / LOCAL_FSRS_DAY_MS)) : null;
      setStatus('已记录复习评分：' + RATE_NAME[r] + (ivl != null ? ' · 下次 ' + ivl + ' 天后复习' : ''));
      return true;
    } catch (_) {
      return false;
    } finally {
      fsrsRateBusy = false;
    }
  }

  async function bubbleCaptureAudioSave() {
    if (!current || bubbleAudioSaveBusy) return;
    const kit = videoKit();
    if (!kit || typeof kit.captureAndPackCurrentSubtitleAudio !== 'function') return;
    if (!bubbleAudioAvailable()) return;
    const btn = bubbleAudioSaveBtn();
    const word = String(current.head || '');
    if (!word) return;
    bubbleAudioSaveBusy = true;
    bubbleAudioSaveBtnState(btn, '🎙️ 录制中…', true);
    const entryBase = {
      kana: (current.result && current.result.kana) || '',
      meaning: (current.result && current.result.meaning) || '',
      title: current.title || '',
      url: current.url || location.href,
    };
    const reqSentence = current.sentence || current.head || '';
    try {
      const res = await kit.captureAndPackCurrentSubtitleAudio({
        word: word,
        sentence: reqSentence,
      });
      if (res && res.ok && res.dataUrl) {
        let clipId = null;
        try {
          const saveRes = await chrome.runtime.sendMessage({
            type: 'SAVE_AUDIO_CLIP',
            dataUrl: res.dataUrl,
            word: word,
            sentence: res.sentence || '',
            sourceUrl: res.sourceUrl || location.href,
            sourceTitle: res.sourceTitle || document.title || '',
            durationMs: res.durationMs,
            mime: res.mime || undefined,
          });
          clipId = (saveRes && saveRes.clipId) || null;
        } catch (_) {}
        const bound = await bubbleBindAudioToVocab(word, entryBase, clipId, res.sentence || reqSentence);
        bubbleAudioSaveBtnState(btn, '✅ 原声已入库', false);
        // v1.6.6：Offscreen 后台通道（CAPTURE_TAB_AUDIO_OFFSCREEN）成功——独立提示，
        // 区别于同源无损 WAV 与 TTS 降级文案
        if (res.mode === 'offscreen') {
          setStatus(bound || clipId
            ? '🎙️ 已通过后台通道捕获原声并绑定（复习卡可播放真人原声）'
            : '🎙️ 已通过后台通道捕获原声，词条绑定待收藏后生效');
        } else {
          setStatus(bound || clipId ? '✅ 原声已入库（复习卡可播放真人原声）' : '原声已录制入库，词条绑定待收藏后生效');
        }
        try { syncDebug(); } catch (_) {}
      } else {
        // 降级：CORS / 无媒体可录——仍正常收藏生词与原句，复习时回退 TTS
        const bound = await bubbleBindAudioToVocab(word, entryBase, null, (res && res.sentence) || reqSentence);
        bubbleAudioSaveBtnState(btn, '🎙️ 原声收藏', false);
        setStatus('⚠️ 跨域视频受限，已为您收藏原句（复习时自动使用TTS，本地影音舱可100%录原声）', true);
      }
    } catch (_) {
      bubbleAudioSaveBtnState(btn, '🎙️ 原声收藏', false);
      setStatus('原声收藏失败，请重试', true);
    } finally {
      bubbleAudioSaveBusy = false;
    }
  }

  function siteDisabled() {
    try {
      const h = location.hostname.toLowerCase();
      const list = settings.disabledSites || [];
      for (let i = 0; i < list.length; i++) {
        const d = String(list[i] || '').toLowerCase().trim();
        if (d && (h === d || h.endsWith('.' + d))) return true;
      }
    } catch (_) {}
    return false;
  }

  // —— 输入区域排除 ——
  // 搜索框/文本域/可编辑区内取词、划词会打断正常输入，一律不触发
  const EDITABLE_SEL = 'input, textarea, select, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]';

  function inEditable(t) {
    try { return !!(t && t.closest && t.closest(EDITABLE_SEL)); } catch (_) { return false; }
  }

  function selectionInEditable() {
    try {
      const sel = window.getSelection();
      if (!sel || !sel.anchorNode) return false;
      // 1.5.0 P2-5：跨节点选区时只查 anchorNode 会漏掉 focus 端落在输入框内的情况
      // （从正文一路划进 contenteditable），anchorNode 或 focusNode 任一在 editable 内都算
      const nodes = [sel.anchorNode, sel.focusNode];
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (!n) continue;
        const el = n.nodeType === 1 ? n : n.parentElement;
        if (el && el.closest && el.closest(EDITABLE_SEL)) return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  // —— 日文判定门 ——
  // 本插件只负责日文：文本须含假名或汉字才触发；
  // 英文/数字交给「新闻取词生词本 1.4.7」处理，中文（含简体专用字）不触发。
  const KANA_ONLY_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\uFF66-\uFF9F]/;
  const KANJI_ANY_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3006]/;
  // 简体字专用字形（日本汉字不使用这些代码点；与日语新字体同码的「体声号区医万当」等不在列）
  const SIMPLIFIED_CN_RE = /[们个这说门问闪间闷闻闲队阳阴阵阶隐难车轨转轮轻软轴载输东贝财货质贵费资购贯贴贸易赢员见观视览规觉宽话语请读讲认识议论记访证评译试诗词该设许讨计订让谢谈谊谋调诺课详误诉讽训针钉钢钟钥钱铁铜银锁错锅镜丝红纸级纪纯纲线练组细织终绍经结绕绘给络统继绩续维综绿缓编缘缩罗罚罢联聪节艺苹荐药获营叶蓝藏虑补负赶飞风饭饮馆马驱验骗鸟鸡鸣龙龟业亚严历压厅县发变团园圆图块坏处备复够头买实亲满电无净凉减决几凤凭凯击划刘则刚剂剑办务动劳势协单卫厂库应开异弃张弯归录从众优伙伪伤价亿偿兰兴养习举义乐书长两妈妇宁宫导层岁币帅帮干阁阅郑赵铸镀盏监盖瞄睁瞒瞎砚码础碰碱祸窃窍窗窜窝窥竖竞笔笼筛简签篷篱簇纠约纬绅庞废這們對會來嗎麼閱灭灯炉炼烂爱牵环现疗疯钠涨渐渗溃递谜谱询龄额颈颜骑骄钻铺铃铅锋陈险韩页颅领伞仪伦斋产债倾儿辙蘸]/;

  function looksJapanese(text) {
    const s = String(text || '');
    if (!s) return false;
    if (KANA_ONLY_RE.test(s)) return true;   // 有假名：日文
    if (!KANJI_ANY_RE.test(s)) return false; // 无假名无汉字：英文/数字等
    return !SIMPLIFIED_CN_RE.test(s);        // 纯汉字：不含简体专用字才视为日文
  }

  // 统计日文字符（假名+汉字）与英文字母数
  function jpCharRatio(text) {
    let jp = 0;
    let latin = 0;
    const s = String(text || '');
    for (let i = 0; i < s.length; i++) {
      const c = s.codePointAt(i);
      if (c > 0xffff) continue; // 低代理项
      if ((c >= 0x3040 && c <= 0x30ff) || (c >= 0xff66 && c <= 0xff9f) ||
          (c >= 0x3400 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff) ||
          c === 0x3005 || c === 0x3006) jp++;
      else if ((c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)) latin++;
      if (c > 0xffff) i++; // 跳过代理对后半
    }
    return { jp: jp, latin: latin };
  }

  /**
   * 长选区（段落）加权判定：日英对照推文等场景，整段英文里常混入零星汉字
   * （原文标题/人名），逐字判定会误触发。这里要求日文字符占全部字母的
   * 比例 ≥ 0.2——正常日文段落（大量假名+汉字）远高于此，纯英文段落趋近 0。
   */
  function looksJapaneseLong(text) {
    if (!looksJapanese(text)) return false;
    const r = jpCharRatio(text);
    if (r.latin === 0) return true;
    return r.jp / (r.jp + r.latin) >= 0.2;
  }

  /**
   * 单词级判定：中日同形词（支持/会议/调查…）单看词无法分辨，
   * 借助上下文句——有假名视为日文；上下文含简体专用字且无假名视为中文，不触发。
   */
  function gateWord(head, sentence) {
    if (!looksJapanese(head)) return false;
    if (KANA_ONLY_RE.test(head)) return true;          // 词含假名：日文确定
    if (!KANJI_ANY_RE.test(head)) return false;        // 非汉字词（英文等）
    if (!sentence) return true;                        // 无上下文：维持词级判定
    if (KANA_ONLY_RE.test(sentence)) return true;      // 上下文有假名：日文
    if (SIMPLIFIED_CN_RE.test(sentence)) return false; // 上下文是简体中文
    return true;
  }

  // —— 与「新闻取词生词本 1.4.7」的气泡去重 ——
  // 日文选区两家的气泡都会弹（对方无语言过滤）。本插件气泡显示期间临时隐藏
  // 其宿主（div[data-rv]，运行时样式，不写入对方任何文件与存储），关闭后立即恢复；
  // 英文选区本插件不显示气泡，因此不抑制，对方英文气泡不受影响。
  let rivalHidden = false;
  function suppressRival() {
    if (rivalHidden) return;
    try {
      const el = document.querySelector('div[data-rv]');
      if (el) {
        el.style.setProperty('display', 'none', 'important');
        rivalHidden = true;
      }
    } catch (_) {}
  }
  function restoreRival() {
    if (!rivalHidden) return;
    rivalHidden = false;
    try {
      const el = document.querySelector('div[data-rv]');
      if (el) el.style.removeProperty('display');
    } catch (_) {}
  }
  // 安全网：扩展重载/页面卸载时若仍在抑制状态，立即恢复对方显示
  try {
    if (chrome.runtime.onContextInvalidated) {
      chrome.runtime.onContextInvalidated.addListener(function () { restoreRival(); });
    }
  } catch (_) {}
  window.addEventListener('pagehide', function () { restoreRival(); });

  const CSS = `
:host { all: initial; position: fixed; inset: 0; width: 0; height: 0; z-index: 2147483000; overflow: visible; pointer-events: none; cursor: auto; }
.jp-bubble {
  position: absolute;
  z-index: 2147483000;
  min-width: 260px;
  width: min(430px, 90vw);
  max-width: 470px;
  /* 高度上限（1.3.0）：满血卡（本句义+全部义项+例句+逐词对照）可能超过视口，
     旧定位兜底在 bh>vh 时失效会把底部顶出屏幕；从这里兜住 + 内部滚动 */
  max-height: calc(100vh - 24px);
  overflow-y: auto;
  background: #ffffff;
  color: #1c1b22;
  border: 1px solid #e4e4ec;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(20, 20, 35, 0.14);
  padding: 12px 14px;
  font-size: 14px;
  line-height: 1.5;
  opacity: 0;
  transform: translate3d(0, 4px, 0) scale(0.985);
  transition: opacity 0.12s ease, transform 0.12s cubic-bezier(0.2, 0.8, 0.2, 1);
  will-change: opacity, transform;
  pointer-events: none;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans', 'Microsoft YaHei', sans-serif;
}
.jp-bubble.jp-show { opacity: 1; transform: translate3d(0, 0, 0) scale(1); pointer-events: auto; }
.jp-head {
  font-size: 17px;
  font-weight: 600;
  color: #1c1b22;
  margin: 0 0 2px;
  word-break: break-word;
}
.jp-head-row { display: flex; align-items: flex-start; gap: 14px; margin: 0 0 2px; }
.jp-head-row .jp-head { flex: none; min-width: 0; margin: 0; }
.jp-head-row .jp-head.jp-long { flex: 1 1 auto; }
.jp-kchar {
  cursor: pointer;
  border-bottom: 1px dashed #b6b6c2;
  padding-bottom: 1px;
}
.jp-kchar:hover { color: #4f46e5; border-bottom-color: #4f46e5; }
.jp-speak-btn {
  all: unset; box-sizing: border-box; flex: none; cursor: pointer;
  border-radius: 8px; padding: 4px 5px; margin-top: 2px;
  color: #7d7d88; line-height: 0;
  transition: color 0.15s ease, transform 0.15s ease, background 0.15s ease;
}
.jp-speak-btn:hover { color: #1c1b22; background: #f1f1f6; transform: scale(1.08); }
.jp-speak-btn svg { display: block; width: 16px; height: 16px; }
.jp-speak-slow-btn {
  all: unset; box-sizing: border-box; flex: none; cursor: pointer;
  border-radius: 7px; padding: 3px 6px; margin-top: 2px;
  font-size: 11px; font-weight: 600; color: #7d7d88; background: #f3f3f8;
  border: 1px solid #e4e4ec; line-height: 1.3;
  transition: color 0.14s ease, background 0.14s ease, border-color 0.14s ease;
}
.jp-speak-slow-btn:hover { color: #4f46e5; background: #eef0ff; border-color: #c7cbff; }
.jp-head.jp-long { font-size: 13.5px; font-weight: 500; line-height: 1.45; max-height: 110px; overflow: auto; }
.jp-reading { color: #7d7d88; font-size: 12px; margin: 0 0 6px; }
.jp-pitch { color: #8a6d1a; margin-left: 6px; }
/* 音调可视化（1.3.2）：红=高音莫拉，灰=低音莫拉，↘=核后降调 */
.jp-pv { margin-left: 6px; white-space: nowrap; }
.jp-pv .jp-pv-h { color: #e53935; font-weight: 600; }
.jp-pv .jp-pv-l { color: #8b8b96; font-weight: 500; }
.jp-pv .jp-pv-drop { color: #e53935; font-size: 10px; margin: 0 1px; vertical-align: 1px; }
/* 词头构成分解（1.3.2）：電·电 車·车，点字可开汉字卡 */
.jp-comp { margin: 0 0 6px; font-size: 11.5px; color: #8b8b96; }
.jp-comp .jp-comp-ch {
  cursor: pointer; color: #1c1b22; font-weight: 600;
  border-bottom: 1px dashed #b6b6c2; padding-bottom: 1px; margin-right: 1px;
}
.jp-comp .jp-comp-ch:hover { color: #4f46e5; border-bottom-color: #4f46e5; }
/* 逐词对照可点击（1.3.2） */
.jp-seg-row .jp-seg-w.jp-seg-link { cursor: pointer; }
.jp-seg-row .jp-seg-w.jp-seg-link:hover { color: #4f46e5; text-decoration: underline; }
.jp-etymon { margin-left: 3em; color: #8b8b96; }
.jp-badges { display: flex; gap: 5px; flex-wrap: wrap; margin: 0 0 6px; }
.jp-badge {
  display: inline-block; background: #eef0ff; color: #4f46e5;
  border-radius: 4px; padding: 0 6px; font-size: 11px; line-height: 1.7;
}
.jp-badge.jp-frq { background: #fdf3d8; color: #8a6d1a; }
.jp-badge.jp-lemma { background: #eef7f0; color: #2b6e3f; cursor: pointer; }
.jp-badge.jp-lemma:hover { background: #dff0e4; }
/* v1.7.4（分工C）气泡 FSRS 直透徽章与 1-4 快速复习按钮（冻结选择器） */
.jp-bubble-fsrs-slot { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 0 0 6px; }
.jp-bubble-fsrs-slot:empty { display: none; margin: 0; }
.jp-bubble-fsrs-badge {
  display: inline-block; background: #eef7f0; color: #2b6e3f; border: 1px solid #cde8d6;
  border-radius: 999px; padding: 1px 9px; font-size: 11px; line-height: 1.8; font-weight: 500;
}
.jp-bubble-fsrs-badge.jp-fsrs-tone-due { background: #fdf3d8; color: #8a6d1a; border-color: #f0dfae; }
.jp-bubble-fsrs-badge.jp-fsrs-tone-risk { background: #fdeae0; color: #b45309; border-color: #f5d0b8; }
.jp-bubble-fsrs-badge.jp-fsrs-tone-none { background: #ececf1; color: #6a6a80; border-color: #dddde6; }
.jp-bubble-fsrs-actions { display: inline-flex; gap: 4px; align-items: center; }
.jp-bubble-fsrs-rate-btn {
  appearance: none; border: 1px solid #d8d8e2; background: #f7f7fa; color: #55555f;
  border-radius: 999px; padding: 0 8px; font-size: 11px; line-height: 1.8; cursor: pointer;
}
.jp-bubble-fsrs-rate-btn:hover { background: #5757e8; border-color: #5757e8; color: #fff; }
.jp-bubble-fsrs-rate-btn.jp-fsrs-rated { background: #eef0ff; border-color: #5757e8; color: #4f46e5; }
.jp-meaning { font-size: 15px; color: #1c1b22; margin: 0 0 6px; white-space: pre-wrap; }
.jp-senses { margin: 0 0 8px; padding: 0; list-style: none; max-height: 220px; overflow: auto; }
.jp-senses li { font-size: 13px; color: #3d3d48; margin: 0 0 5px; line-height: 1.55; }
/* 义项卡片（1.4.4 任务A）：词典式卡片 + 词性配色 */
.jp-senses li.jp-sense-card {
  display: flex; align-items: flex-start;
  background: #f7f8fb; border: 1px solid #e8e8f0; border-radius: 8px;
  margin: 0 0 6px; padding: 6px 9px;
}
.jp-sense-body { flex: 1; min-width: 0; }
.jp-num-badge {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 18px; height: 18px; border-radius: 50%; margin-right: 7px; margin-top: 1px;
  font-size: 11px; font-weight: 600;
}
.jp-pc-v { color: #2563eb; }
.jp-pc-n { color: #7c3aed; }
.jp-pc-adj { color: #d97706; }
.jp-pc-adv { color: #059669; }
.jp-pc-x { color: #6b7280; }
.jp-num-badge.jp-pc-v { background: rgba(37, 99, 235, 0.12); }
.jp-num-badge.jp-pc-n { background: rgba(124, 58, 237, 0.12); }
.jp-num-badge.jp-pc-adj { background: rgba(217, 119, 6, 0.12); }
.jp-num-badge.jp-pc-adv { background: rgba(5, 150, 105, 0.12); }
.jp-num-badge.jp-pc-x { background: rgba(107, 114, 128, 0.12); }
.jp-sense-card .jp-pos { font-weight: 600; font-size: 12px; }
.jp-pos-chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 0 0 7px; }
.jp-pos-chip {
  border: 1px solid #e2e2ea; background: #f7f7fb; color: #55555f;
  border-radius: 999px; padding: 2px 10px; font-size: 12px; cursor: pointer; line-height: 1.5;
}
.jp-pos-chip:hover { border-color: #b9b9ff; }
.jp-pos-chip.jp-chip-on { background: #5757e8; border-color: #5757e8; color: #fff; }
.jp-num { color: #b6b6c2; margin-right: 4px; font-size: 12px; }
.jp-pos {
  display: inline-block; background: #f1f1f6; border-radius: 4px;
  padding: 0 6px; margin-right: 6px; font-size: 11px; color: #6a6a76;
}
.jp-tag {
  display: inline-block; border: 1px solid #e4c9c9; color: #a04040; border-radius: 4px;
  padding: 0 4px; margin: 0 3px 0 2px; font-size: 10.5px; line-height: 1.6;
  vertical-align: 1px;
}
.jp-tag.jp-field { border-color: #c9d4e4; color: #40679f; }
.jp-ctx { color: #9b9ba6; font-size: 11px; margin-left: 4px; }
.jp-expand {
  all: unset; box-sizing: border-box; cursor: pointer; color: #4f46e5;
  font-size: 12px; padding: 1px 2px; margin: 0 0 6px;
}
.jp-expand:hover { text-decoration: underline; }
.jp-examples { margin: 0 0 8px; border-top: 1px dashed #e4e4ec; padding-top: 6px; }
.jp-sense-ex { margin: 3px 0 2px 14px; padding: 1px 0 1px 7px; border-left: 2px solid #d9e6dd; }
.jp-sense-ex-j { margin: 0; font-size: 12px; color: #2c6e49; }
.jp-sense-ex-j u { text-decoration-color: #2c6e49; }
.jp-sense-ex-z { margin: 0 0 3px; font-size: 11.5px; color: #7a8a80; }
.jp-gram { margin: 2px 0 6px; }
.jp-gram-chip { display: inline-block; margin: 2px 5px 2px 0; padding: 2px 9px; border: 1px solid #cfe0d4; border-radius: 10px; background: #f2f7f3; color: #2c6e49; cursor: pointer; font-size: 12px; line-height: 1.5; }
.jp-gram-chip:hover { background: #e2efe6; }
.jp-gram-card { margin-top: 4px; padding: 7px 9px; border: 1px solid #e3e3ee; border-radius: 9px; background: #fafafc; }
.jp-gram-t { margin: 0 0 5px; font-weight: 600; font-size: 13px; }
.jp-gram-t .jp-badge { margin-left: 6px; }
.jp-gram-row { margin: 2px 0; font-size: 12.5px; }
.jp-gram-row b { color: #666a70; margin-right: 4px; font-weight: 600; }
.jp-gram-ex { margin: 5px 0 2px; font-size: 12.5px; color: #2c6e49; }
.jp-gram-note { margin: 3px 0 0; font-size: 11.5px; color: #8a8a96; }
.jp-syn { margin: 2px 0 6px; }
.jp-syn-chip { display: inline-block; margin: 2px 5px 2px 0; padding: 2px 9px; border: 1px solid #e3d5b8; border-radius: 10px; background: #faf5e9; color: #8a6d1a; cursor: pointer; font-size: 12px; line-height: 1.5; }
.jp-idiom-chip { border-color: #bfe3c8; background: #eefaf1; color: #2b7a4b; }
.jp-syn-chip:hover { background: #f3e9d2; }
.jp-example { font-size: 12.5px; margin: 0 0 5px; }
.jp-ex-speak { all: unset; cursor: pointer; font-size: 11px; margin-left: 5px; opacity: .55; }
.jp-ex-speak:hover { opacity: 1; }
.jp-xref { margin: 2px 0 6px; font-size: 12px; line-height: 1.8; }
.jp-xref-lab { color: #8a8a96; margin-right: 4px; margin-left: 8px; }
.jp-xref-lab:first-child { margin-left: 0; }
.jp-xref-w { color: #4f46e5; cursor: pointer; margin-right: 8px; border-bottom: 1px dotted #b9b9e8; }
.jp-example .jp-ex-jp { color: #3d3d48; }
.jp-example .jp-ex-jp u { text-decoration-color: #4f46e5; text-underline-offset: 2px; }
.jp-example .jp-ex-zh { color: #7d7d88; margin: 1px 0 0; }
.jp-sentence-box { background: #f7f7fb; border-radius: 8px; padding: 8px 10px; margin: 0 0 8px; }
.jp-sentence-orig { font-size: 13px; color: #3d3d48; margin: 0 0 4px; max-height: 96px; overflow: auto; }
.jp-sentence-zh { font-size: 13px; color: #1c1b22; margin: 0; }
.jp-seg-toggle {
  all: unset; box-sizing: border-box; cursor: pointer; color: #4f46e5;
  font-size: 11.5px; margin-top: 6px; display: inline-block;
}
.jp-seg-list { margin: 6px 0 0; max-height: 150px; overflow: auto; }
.jp-seg-row { font-size: 12px; color: #3d3d48; margin: 0 0 3px; }
.jp-seg-row .jp-seg-w { color: #1c1b22; font-weight: 600; margin-right: 6px; }
.jp-seg-row .jp-seg-k { color: #8b8b96; margin-right: 6px; font-size: 11px; }
.jp-seg-row .jp-seg-m { color: #6a6a76; }
/* v1.6.7 复合句型词块整块高亮（Round17 分工C）：整块胶囊 + [文型·N] 徽标 + 展开明细 */
.jp-seg-row.jp-grammar-chunk-row {
  background: rgba(16, 185, 129, 0.07);
  border: 1px solid rgba(16, 185, 129, 0.25);
  border-radius: 6px;
  padding: 2px 6px;
  margin: 0 0 4px;
}
.jp-seg-row .jp-seg-w.jpt-grammar-chunk {
  color: #0d9488; cursor: pointer;
  border-bottom: 1px dashed #34d399;
}
.jp-seg-row .jp-seg-w.jpt-grammar-chunk:hover { color: #4f46e5; }
.jp-gram-chunk-badge {
  display: inline-block; font-size: 10px; color: #0d9488;
  background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 4px; padding: 0 4px; margin-right: 6px; vertical-align: 1px;
}
.jp-gram-chunk-detail {
  display: block; font-size: 11px; color: #6a6a76;
  background: #f1f1f7; border-radius: 4px; padding: 2px 6px; margin-top: 3px;
}
/* v1.6.4「🌿 语法剖析」折叠区：主从句分层色块 + 格助词标签 */
.jp-syntax-tree { margin: 6px 0 0; }
.jp-syn-cx { font-size: 12px; color: #6a6a76; margin: 0 0 4px; }
.jp-syn-clause { font-size: 12px; line-height: 1.6; margin: 0 0 5px; padding: 4px 6px; background: #f1f1f7; border-radius: 6px; }
.jp-syn-role { display: inline-block; font-size: 10px; color: #fff; border-radius: 4px; padding: 1px 5px; margin-right: 5px; vertical-align: 1px; }
.jp-syn-marker { color: #8b8b96; font-size: 11px; margin-left: 3px; }
.jp-syn-case { display: inline-block; font-size: 10px; color: #55555f; background: #fff; border: 1px solid #dddde5; border-radius: 4px; padding: 0 4px; margin: 2px 4px 0 0; }
.jp-syn-skel { font-size: 12px; color: #1c1b22; margin: 4px 0 0; font-weight: 600; }
.jp-syn-gram { margin: 4px 0 0; }
.jp-syn-gbadge { display: inline-block; font-size: 10px; color: #4f46e5; background: #eceafd; border-radius: 4px; padding: 1px 5px; margin: 0 4px 2px 0; }
/* v1.6.5 口语省略格虚线徽标（分工C dissectJapaneseSentence 契约）：与实线显式助词视觉区分 */
.jp-syn-case.syntax-badge-omitted {
  color: #64748b; background: rgba(148, 163, 184, 0.12);
  border: 1px dashed #94a3b8; font-style: italic;
}
.jp-syn-omitted-hint { font-size: 11px; color: #8a94a6; margin: 3px 0 0; }
/* v1.6.8 长难句主从从句嵌套树（Round18 分工C）：嵌套胶囊视图 + 角色标签 + 层级缩进 + 主句高亮 */
.jpt-clause-tree { margin: 6px 0 0; padding: 6px 8px; background: rgba(79, 70, 229, 0.05); border: 1px solid rgba(79, 70, 229, 0.18); border-radius: 8px; }
.jpt-clause-tree-title { font-size: 11.5px; font-weight: 600; color: #4f46e5; margin: 0 0 5px; }
.jpt-clause-node { border-radius: 6px; padding: 3px 6px; margin: 0 0 4px; background: rgba(255, 255, 255, 0.72); border: 1px solid rgba(120, 120, 140, 0.22); }
.jpt-clause-depth-0 { background: rgba(37, 99, 235, 0.10); border-color: rgba(37, 99, 235, 0.45); }
.jpt-clause-depth-1 { margin-left: 12px; background: rgba(255, 255, 255, 0.72); }
.jpt-clause-depth-2 { margin-left: 24px; background: rgba(241, 241, 247, 0.85); }
.jpt-clause-node.jpt-clause-main { border-color: rgba(37, 99, 235, 0.45); background: rgba(37, 99, 235, 0.10); }
.jpt-clause-role { display: inline-block; font-size: 10px; color: #fff; border-radius: 4px; padding: 1px 5px; margin-right: 5px; vertical-align: 1px; }
.jpt-clause-marker { font-size: 10.5px; color: #8b8b96; margin-right: 5px; }
.jpt-clause-text { font-size: 12px; color: #3d3d48; }
.jpt-clause-depth-0 .jpt-clause-text { color: #1c1b22; font-weight: 600; }
.jp-bubble-audio-save-btn.jp-audio-busy { opacity: 0.55; pointer-events: none; }
.jp-kanji-card { margin: 0 0 8px; }
.jp-kanji-big {
  font-size: 44px; line-height: 1.15; font-weight: 600; color: #1c1b22;
  display: inline-block; vertical-align: middle; margin-right: 12px;
}
.jp-kanji-meta { display: inline-block; vertical-align: middle; }
.jp-kanji-meta p { margin: 0 0 2px; font-size: 12.5px; color: #3d3d48; }
.jp-kanji-meta .jp-k-label { color: #9b9ba6; font-size: 11px; margin-right: 4px; }
.jp-kanji-readings { margin: 6px 0 0; font-size: 13px; color: #3d3d48; }
.jp-kanji-readings p { margin: 0 0 3px; }
.jp-kanji-meaning { font-size: 13px; color: #1c1b22; margin: 6px 0 0; }
/* 含此字的词（1.4.4 任务B）：chip 风，与 jp-xref-w 同气质 */
.jp-kanji-words { margin: 8px 0 0; line-height: 2; }
.jp-kanji-word {
  all: unset; box-sizing: border-box; cursor: pointer;
  color: #4f46e5; border-bottom: 1px dotted #b9b9e8;
  margin-right: 8px; font-size: 12.5px;
}
.jp-kanji-word:hover { color: #4338ca; border-bottom-style: solid; }
.jp-back {
  all: unset; box-sizing: border-box; cursor: pointer; color: #4f46e5;
  font-size: 12.5px; padding: 2px 0; margin: 0 0 4px; display: inline-block;
}
.jp-back:hover { text-decoration: underline; }
.jp-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.jp-btn {
  all: unset; box-sizing: border-box; cursor: pointer; border-radius: 8px;
  padding: 6px 10px; font-size: 13px; background: #f1f1f6; color: #1c1b22;
}
.jp-btn:hover { background: #e6e6ee; }
.jp-btn.jp-primary { background: #4f46e5; color: #fff; }
.jp-btn.jp-primary:hover { background: #4338ca; }
.jp-btn.jp-saved { background: #eef0ff; color: #4f46e5; border: 1px solid #c7cbff; }
.jp-btn.jp-star { font-size: 15px; padding: 4px 10px; line-height: 1.2; }
.jp-btn.jp-star.jp-pop { animation: jp-pop 0.28s ease; }
@keyframes jp-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.18); }
  100% { transform: scale(1); }
}
.jp-hint { margin-left: auto; font-size: 11px; color: #b6b6c2; }
.jp-status { font-size: 12px; color: #7d7d88; margin: 6px 0 0; }
.jp-error { color: #c92a2a; }
.jp-loading::after { content: '…'; }
.jp-deep-wrap { position: relative; display: inline-flex; }
.jp-menu {
  position: absolute; bottom: calc(100% + 6px); right: 0; min-width: 158px; z-index: 2;
  background: #ffffff; border: 1px solid #e4e4ec; border-radius: 10px;
  box-shadow: 0 6px 20px rgba(20, 20, 35, 0.16); overflow: hidden; padding: 3px 0;
}
.jp-menu a, .jp-menu .jp-menu-btn {
  display: block; width: 100%; box-sizing: border-box; text-align: left;
  padding: 7px 12px; font-size: 12.5px; color: #1c1b22; text-decoration: none;
  background: transparent; border: none; cursor: pointer; font-family: inherit;
}
.jp-menu a:hover, .jp-menu .jp-menu-btn:hover { background: #f1f1f6; color: #4f46e5; }
.jp-menu-sep { height: 1px; background: #ececf2; margin: 3px 0; }
/* 本句义（1.3.0）：LLM 语境消歧高亮行，置于义项列表上方 */
.jp-ctx-sense {
  font-size: 14px; line-height: 1.5; color: #1c1b22;
  background: #fff4ec; border-left: 3px solid #fa6400;
  border-radius: 4px; padding: 5px 9px; margin: 0 0 8px;
}
.jp-ctx-sense b { color: #fa6400; margin-right: 6px; }
/* 本句义弱提示（1.5.3）：未开 LLM 时前 3 次多义词查询展示，弱灰不抢焦点 */
.jp-ctx-hint { font-size: 12px; color: #9a9aa4; margin: 0 0 6px; }
/* 收藏选义项（1.3.0）：★ 后弹出的义项选择列表 */
.jp-picker { margin: 0 0 8px; border: 1px solid #d9d9f0; border-radius: 8px; padding: 8px; background: #f8f8ff; }
.jp-picker-t { font-size: 12px; color: #4f46e5; margin: 0 0 6px; font-weight: 600; }
.jp-pick { display: block; width: 100%; box-sizing: border-box; text-align: left; margin: 0 0 5px; font-size: 13px; }
.jp-pick:last-child { margin-bottom: 0; }
.jp-pick-rec { border: 1px solid #c7cbff; background: #eef0ff; }
/* 可折叠悬浮条容器（v1.9.0）：将「ふ」「文」「対」收拢为右侧紧凑边缘胶囊，避免遮挡 X 右下角抽屉 */
.jp-fab-dock {
  position: fixed; right: 14px; bottom: 96px; z-index: 2147482999;
  display: flex; flex-direction: column-reverse; align-items: center; gap: 7px;
  pointer-events: auto;
}
.jp-fab-dock.jp-fab-on-x { bottom: 132px; right: 12px; }
.jp-fab-items {
  display: flex; flex-direction: column-reverse; align-items: center; gap: 7px;
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.jp-fab-dock.jp-fab-collapsed .jp-fab-items {
  opacity: 0; pointer-events: none; transform: translateY(8px) scale(0.92);
  max-height: 0; overflow: hidden;
}
.jp-fab-dock.jp-fab-collapsed:hover .jp-fab-items,
.jp-fab-dock.jp-fab-collapsed:focus-within .jp-fab-items {
  opacity: 1; pointer-events: auto; transform: translateY(0) scale(1);
  max-height: 160px; overflow: visible;
}
.jp-fab-handle {
  width: 30px; height: 30px; border-radius: 50%;
  background: rgba(255, 255, 255, 0.92); border: 1px solid #e4e4ec;
  box-shadow: 0 3px 10px rgba(20, 20, 35, 0.12);
  display: flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; color: #4f46e5;
  cursor: pointer; user-select: none; opacity: 0.72;
  transition: opacity 0.15s ease, transform 0.15s ease, background 0.15s ease;
}
.jp-fab-dock:hover .jp-fab-handle, .jp-fab-dock:not(.jp-fab-collapsed) .jp-fab-handle { opacity: 1; }
.jp-fab-handle:hover { transform: scale(1.06); background: #eef0ff; }
/* 悬浮圆钮（保留 .jp-yt-toggle / .jp-furi / .jp-gram / .jp-bilingual 既有类名，供测试与状态高亮兼容） */
.jp-yt-toggle {
  position: relative; z-index: 2147482999;
  width: 34px; height: 34px; border-radius: 50%;
  background: #ffffff; border: 1px solid #e4e4ec;
  box-shadow: 0 4px 14px rgba(20, 20, 35, 0.14);
  display: flex; align-items: center; justify-content: center;
  font-size: 14px; font-weight: 600; color: #55555f;
  cursor: pointer; user-select: none; pointer-events: auto;
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}
.jp-yt-toggle.jp-on { background: #4f46e5; border-color: #4f46e5; color: #fff; }
.jp-furi { font-size: 15px; }
.jp-furi:hover, .jp-yt-toggle:hover { filter: brightness(1.06); box-shadow: 0 4px 18px rgba(20, 20, 35, 0.22); transform: scale(1.05); }
.jp-yt-toggle.jp-gram { font-size: 13px; }
.jp-yt-toggle.jp-bilingual { font-size: 13px; }
/* 生词复现轻量悬停胶囊（v1.9.0：不开启整页注音时也可对已收藏生词进行快速回顾与 1 键自评） */
.jp-recall-pill {
  position: fixed; z-index: 2147482998; max-width: 280px; box-sizing: border-box;
  display: none; padding: 7px 10px; border-radius: 10px;
  background: rgba(20, 20, 30, 0.94); border: 1px solid rgba(245, 158, 11, 0.45);
  color: #f1f5f9; font-size: 12px; line-height: 1.5;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.4); pointer-events: auto;
}
.jp-recall-pill-head { display: flex; align-items: baseline; gap: 6px; margin-bottom: 3px; }
.jp-recall-pill-w { font-weight: 700; color: #fde68a; font-size: 13px; }
.jp-recall-pill-k { color: #94a3b8; font-size: 11px; }
.jp-recall-pill-r { margin-left: auto; font-size: 10.5px; color: #fbbf24; }
.jp-recall-pill-m { color: #e2e8f0; margin: 0 0 6px; }
.jp-recall-pill-acts { display: flex; gap: 6px; }
.jp-recall-pill-acts button {
  all: unset; cursor: pointer; padding: 2px 9px; border-radius: 999px; font-size: 11px;
  background: rgba(255, 255, 255, 0.1); color: #e2e8f0; border: 1px solid rgba(255, 255, 255, 0.18);
}
.jp-recall-pill-acts button:hover { background: #4f46e5; border-color: #6366f1; color: #fff; }
/* v1.8.0 新闻 AI 三段精讲卡片与体言止め徽标 */
.jp-news-ai-box {
  margin: 6px 0 8px; padding: 8px 10px; border-radius: 8px;
  background: #f5f7ff; border: 1px solid #d7ddff; color: #1e293b;
  font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; word-break: break-word;
}
.jp-news-ai-title { font-weight: 600; color: #4338ca; margin: 0 0 4px; font-size: 12px; }
.jp-known-btn.jp-known-done { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
.jp-mining-btn.jp-mining-busy { opacity: 0.6; pointer-events: none; }
.jpt-clause-taigendome {
  display: inline-block; font-size: 10px; color: #b45309; background: #fef3c7;
  border: 1px solid #fcd34d; border-radius: 4px; padding: 0 5px; margin-left: 5px;
}
/* 句型 mini 卡（1.6.2）：hover 虚线下划 span 浮现的单例卡，深色半透明与字幕面板（jp-tr-panel）
   同气质；面板体不用媒体查询双主题（本身即深色，浅深两色页面下均可读），同 jp-tr-panel 口径。
   注意必须 position:fixed + 显式宽度：host 是 0×0 定位锚（气泡/提示条同款），absolute 子元素
   会按宿主 0 宽做 shrink-to-fit 塌缩成窄条（jp-read-btn 有固定尺寸才幸免） */
.jp-gmini {
  position: fixed; z-index: 2147482996; width: 320px; box-sizing: border-box;
  display: none; padding: 9px 11px; border-radius: 10px;
  background: rgba(12, 12, 18, 0.9); border: 1px solid rgba(127, 127, 160, 0.35);
  color: #e8e8f2; font-size: 12px; line-height: 1.55;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
  pointer-events: auto; cursor: default; user-select: none;
}
.jp-gmini-t { margin: 0 0 4px; font-size: 13px; font-weight: 600; color: #fff; word-break: break-word; }
.jp-gmini-t .jp-badge { margin-left: 6px; }
.jp-gmini-row { margin: 0 0 3px; color: #c4c4d6; word-break: break-word; }
.jp-gmini-row b { color: #8f8fa8; font-weight: 400; margin-right: 5px; }
.jp-gmini-look { display: block; margin-top: 6px; width: 100%; font-size: 12px; }
/* 新闻段落朗读条（1.6.0）：hover 日文段落时段首左侧浮现的「▶/■」单例圆钮。
   在 closed shadow 内 absolute 定位（host 钉在视口原点，子元素坐标即视口坐标），
   默认 display:none，由 JS 控制显隐；pointer-events:auto 不挡段落文本选择 */
.jp-read-btn {
  position: absolute; z-index: 2147482997;
  width: 22px; height: 22px; border-radius: 50%;
  background: rgba(20, 20, 28, 0.85); color: #fff;
  display: none; align-items: center; justify-content: center;
  font-size: 10px; line-height: 1; cursor: pointer; user-select: none;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
  pointer-events: auto;
}
.jp-read-btn:hover { background: #4f46e5; }
/* 竖排（縦書き）ruby 适配（v1.6.3）：注入竖排容器的内容（data-jpt-vt 标记段）或宿主
   [writing-mode^="vertical"] 容器内，注音 ruby 保持 over 位（字右侧上方）居中对齐、
   rt 继承竖排书写方向——防竖排下假名注音横向挤压正文列。气泡/mini 卡自身恒为横排，
   规则只作用于未来注入竖排容器的 shadow 内容，横排页面零影响 */
[data-jpt-vt] ruby, [writing-mode^="vertical"] ruby {
  ruby-position: over; ruby-align: center;
}
[data-jpt-vt] rt, [writing-mode^="vertical"] ruby rt {
  writing-mode: inherit; font-size: 0.55em;
}
@media (prefers-color-scheme: dark) {
  .jp-bubble { background: #1c1c26; color: #e8e8f2; border-color: #343444; box-shadow: 0 8px 28px rgba(0, 0, 0, 0.55); }
  .jp-head, .jp-meaning, .jp-sentence-zh, .jp-kanji-meaning { color: #e8e8f2; }
  .jp-reading, .jp-status { color: #9a9aae; }
  .jp-etymon, .jp-ctx { color: #8b8ba0; }
  .jp-kchar { border-bottom-color: #55556e; }
  .jp-kchar:hover { color: #9a9aff; border-bottom-color: #9a9aff; }
  .jp-speak-btn { color: #9a9aae; }
  .jp-speak-btn:hover { color: #e8e8f2; background: #2b2b3a; }
  .jp-speak-slow-btn { color: #a8a8c0; background: #2b2b3a; border-color: #3c3c4e; }
  .jp-speak-slow-btn:hover { color: #a5b4fc; background: #2a2d52; border-color: #4f46e5; }
  .jp-fab-handle { background: rgba(28, 28, 38, 0.92); border-color: #343444; color: #a5b4fc; }
  .jp-fab-handle:hover { background: #2a2d52; }
  .jp-menu .jp-menu-btn { color: #e8e8f2; }
  .jp-menu .jp-menu-btn:hover { background: #2b2b3a; color: #9fa5ff; }
  .jp-menu-sep { background: #343444; }
  .jp-badge { background: #2a2d52; color: #9fa5ff; }
  .jp-badge.jp-frq { background: #3d3520; color: #d6b45e; }
  .jp-badge.jp-lemma { background: #1f3627; color: #77c78a; }
  .jp-bubble-fsrs-badge { background: #1f3627; color: #77c78a; border-color: #2c4a38; }
  .jp-bubble-fsrs-badge.jp-fsrs-tone-due { background: #3d3520; color: #d6b45e; border-color: #55481f; }
  .jp-bubble-fsrs-badge.jp-fsrs-tone-risk { background: #4a2c17; color: #f0a868; border-color: #66391a; }
  .jp-bubble-fsrs-badge.jp-fsrs-tone-none { background: #2b2b3a; color: #8b8ba0; border-color: #3c3c4e; }
  .jp-bubble-fsrs-rate-btn { border-color: #3c3c4e; background: #2b2b3a; color: #a8a8c0; }
  .jp-bubble-fsrs-rate-btn:hover { background: #5757e8; border-color: #5757e8; color: #fff; }
  .jp-pos { background: #2b2b3a; color: #a8a8c0; }
  .jp-tag { border-color: #5c4545; color: #d69595; }
  .jp-tag.jp-field { border-color: #45526b; color: #8fa9d6; }
  .jp-num, .jp-hint { color: #6a6a80; }
  .jp-senses li { color: #c9c9da; }
  .jp-senses li.jp-sense-card { background: #23232e; border-color: #2c2c38; }
  .jp-pc-v { color: #6ea8fe; }
  .jp-pc-n { color: #a78bfa; }
  .jp-pc-adj { color: #fbbf24; }
  .jp-pc-adv { color: #34d399; }
  .jp-pc-x { color: #9ca3af; }
  .jp-num-badge.jp-pc-v { background: rgba(110, 168, 254, 0.12); }
  .jp-num-badge.jp-pc-n { background: rgba(167, 139, 250, 0.12); }
  .jp-num-badge.jp-pc-adj { background: rgba(251, 191, 36, 0.12); }
  .jp-num-badge.jp-pc-adv { background: rgba(52, 211, 153, 0.12); }
  .jp-num-badge.jp-pc-x { background: rgba(156, 163, 175, 0.12); }
  .jp-pos-chip { border-color: #3c3c4e; background: #2b2b3a; color: #a8a8c0; }
  .jp-pos-chip.jp-chip-on { background: #5757e8; border-color: #5757e8; color: #fff; }
  .jp-expand, .jp-back, .jp-seg-toggle { color: #9fa5ff; }
  .jp-examples { border-top-color: #343444; }
  .jp-sense-ex { border-left-color: #33443a; }
  .jp-sense-ex-j { color: #9dc7ab; }
  .jp-sense-ex-j u { text-decoration-color: #9dc7ab; }
  .jp-sense-ex-z { color: #7f8f85; }
  .jp-gram-chip { border-color: #33443a; background: #232a26; color: #9dc7ab; }
  .jp-gram-chip:hover { background: #2b3630; }
  .jp-gram-card { border-color: #34344a; background: #1e1e2a; }
  .jp-gram-t { color: #d9d9e8; }
  .jp-gram-row { color: #c4c4d6; }
  .jp-gram-row b { color: #8f8fa8; }
  .jp-gram-ex { color: #9dc7ab; }
  .jp-gram-note { color: #71717f; }
  .jp-syn-chip { border-color: #463f2a; background: #26241c; color: #cdb87e; }
  .jp-idiom-chip { border-color: #234730; background: #16241b; color: #8fd4a4; }
  .jp-syn-chip:hover { background: #302d22; }
  .jp-ex-speak { opacity: .45; }
  .jp-xref { color: #9a9aac; }
  .jp-xref-w { color: #9fa5ff; border-bottom-color: #4a4a6e; }
  .jp-example .jp-ex-jp { color: #c0c0d4; }
  .jp-example .jp-ex-zh { color: #8b8ba0; }
  .jp-example .jp-ex-jp u { text-decoration-color: #9fa5ff; }
  .jp-sentence-box { background: #232330; }
  .jp-sentence-orig { color: #bfbfd2; }
  .jp-seg-row { color: #c0c0d4; }
  .jp-seg-row.jp-grammar-chunk-row { background: rgba(16, 185, 129, 0.10); border-color: rgba(16, 185, 129, 0.35); }
  .jp-seg-row .jp-seg-w.jpt-grammar-chunk { color: #34d399; border-bottom-color: #10b981; }
  .jp-gram-chunk-badge { color: #34d399; background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.45); }
  .jp-gram-chunk-detail { color: #b8b8cc; background: #2b2b3a; }
  .jp-syn-clause { background: #2b2b3a; }
  .jp-syn-case { color: #b8b8cc; background: #1c1c26; border-color: #3a3a4c; }
  .jp-syn-case.syntax-badge-omitted { color: #94a3b8; background: rgba(148, 163, 184, 0.10); border-color: #64748b; }
  .jp-syn-skel { color: #e8e8f2; }
  .jp-syn-gbadge { color: #9fa5ff; background: #2b2b45; }
  .jpt-clause-tree { background: rgba(79, 70, 229, 0.12); border-color: rgba(129, 140, 248, 0.35); }
  .jpt-clause-node { background: rgba(43, 43, 58, 0.85); border-color: rgba(90, 90, 120, 0.45); }
  .jpt-clause-depth-0 { background: rgba(37, 99, 235, 0.18); border-color: rgba(129, 140, 248, 0.55); }
  .jpt-clause-depth-1 { background: rgba(43, 43, 58, 0.85); }
  .jpt-clause-depth-2 { background: rgba(35, 35, 48, 0.9); }
  .jpt-clause-text { color: #c0c0d4; }
  .jpt-clause-depth-0 .jpt-clause-text { color: #e8e8f2; }
  .jp-seg-row .jp-seg-w { color: #e8e8f2; }
  .jp-seg-row .jp-seg-k { color: #8b8ba0; }
  .jp-seg-row .jp-seg-m { color: #9fa0b6; }
  .jp-kanji-meta p { color: #bfbfd2; }
  .jp-kanji-meta .jp-k-label { color: #8b8ba0; }
  .jp-kanji-readings { color: #bfbfd2; }
  .jp-kanji-word { color: #9fa5ff; border-bottom-color: #4a4a6e; }
  .jp-kanji-word:hover { color: #b9baff; }
  .jp-btn { background: #2b2b3a; color: #dcdce8; }
  .jp-btn:hover { background: #353548; }
  .jp-btn.jp-primary { background: #4f46e5; color: #fff; }
  .jp-btn.jp-primary:hover { background: #4338ca; }
  .jp-btn.jp-saved { background: #2a2d52; color: #9fa5ff; border-color: #41417e; }
  .jp-menu { background: #1c1c26; border-color: #343444; box-shadow: 0 4px 16px rgba(0, 0, 0, 0.55); }
  .jp-menu a { color: #e8e8f2; }
  .jp-menu a:hover { background: #2b2b3a; color: #9fa5ff; }
  .jp-ctx-sense { background: #3d2f1e; color: #e8e8f2; }
  .jp-ctx-sense b { color: #ffa25e; }
  .jp-ctx-hint { color: #8b8ba0; }
  .jp-picker { border-color: #41417e; background: #23233c; }
  .jp-picker-t { color: #9fa5ff; }
  .jp-pick-rec { border-color: #41417e; background: #2a2d52; }
  .jp-yt-toggle { background: #1c1c26; border-color: #343444; color: #a8a8c0; }
  .jp-yt-toggle.jp-on { background: #4f46e5; border-color: #4f46e5; color: #fff; }
  .jp-news-ai-box { background: #1f2238; border-color: #3c4270; color: #e2e8f0; }
  .jp-news-ai-title { color: #a5b4fc; }
  .jp-known-btn.jp-known-done { background: #143524; color: #86efac; border-color: #22543d; }
  .jpt-clause-taigendome { background: #3b2f13; color: #fcd34d; border-color: #78350f; }
  .jp-pv .jp-pv-h { color: #ff8a80; }
  .jp-pv .jp-pv-l { color: #8b8ba0; }
  .jp-comp { color: #8b8ba0; }
  .jp-comp .jp-comp-ch { color: #e8e8f2; border-bottom-color: #55556e; }
  .jp-comp .jp-comp-ch:hover { color: #9a9aff; border-bottom-color: #9a9aff; }
  .jp-seg-row .jp-seg-w.jp-seg-link:hover { color: #9a9aff; }
}
`;

  // —— v1.8.0 全屏 Top Layer 无损重挂载与冒泡穿透屏障 ——
  const SHIELD_EVENTS = ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'wheel', 'contextmenu', 'keydown'];
  function attachPlayerEventShield(el) {
    if (!el || el.__jptShielded) return el;
    el.__jptShielded = true;
    for (let i = 0; i < SHIELD_EVENTS.length; i++) {
      const evName = SHIELD_EVENTS[i];
      try {
        el.addEventListener(evName, function (e) {
          if (evName === 'keydown' && e && e.key === 'Escape' && bubble && bubble.classList.contains('jp-show')) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            hideBubble();
          }
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        }, false); // 冒泡阶段阻断全屏滚轮/双击/点击穿透至 YouTube/Twitch 播放器
      } catch (_) {}
    }
    return el;
  }

  function getFullscreenMountTarget() {
    try {
      return document.fullscreenElement || document.webkitFullscreenElement || document.documentElement;
    } catch (_) {
      return document.documentElement;
    }
  }

  function syncHostFullscreenMount() {
    try {
      if (!host) return false;
      const target = getFullscreenMountTarget();
      if (target && host.parentNode !== target) {
        target.appendChild(host);
      }
      if (bubble && bubble.classList.contains('jp-show') && current && current.rect) {
        positionBubble(current.rect);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  try {
    document.addEventListener('fullscreenchange', syncHostFullscreenMount, true);
    document.addEventListener('webkitfullscreenchange', syncHostFullscreenMount, true);
  } catch (_) {}

  function ensureUi() {
    if (host && bubble) {
      syncHostFullscreenMount();
      return;
    }
    host = document.createElement('div');
    host.setAttribute('data-jpt', '1');
    // 钉在视口原点：子元素 absolute 的 left/top = 视口坐标
    host.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:0;' +
      'z-index:2147483000;overflow:visible;pointer-events:none;cursor:auto;';

    shadow = host.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    bubble = document.createElement('div');
    bubble.className = 'jp-bubble';
    attachPlayerEventShield(bubble);
    shadow.appendChild(bubble);

    wireActionDelegation();

    const mountTarget = getFullscreenMountTarget();
    if (mountTarget && typeof mountTarget.appendChild === 'function') {
      mountTarget.appendChild(host);
    }
    window.__jptHost = host;
  }

  // —— 文本提取 ——

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  const CLICK_HIT_TOL = 10;

  // —— 竖排排版（縦書き）自适应（v1.6.3）——
  // 青空文库/传统报刊用 writing-mode: vertical-rl 竖排：横排坐标计算（上下锚定、X 轴
  // 主轴容差）整链失准。这里集中放置竖排判定与坐标纯函数（经 __jptDebug.vt 暴露给沙箱单测）：
  // · isVerticalWritingMode(el)：沿祖先链探测 writing-mode ∈ vertical-rl/lr、sideways-rl/lr
  // · rectNearPoint(rect,x,y,isVertical)：竖排轴向容差——Y 轴为阅读主轴（放宽到 18px，
  //   字形沿列纵向排列），X 轴为换行轴（收紧到 6px，防误命中邻列）
  // · computeBubblePosition(...)：横排保持原上下锚定口径不变；竖排切换左右侧贴靠
  //   （左侧优先，不足翻右侧，极端贴边钳制 [12, viewport-12]）
  const VT_WM_RE = /(?:^|\s)(?:vertical-(?:rl|lr)|sideways-(?:rl|lr))(?=\s|$)/;
  const VT_HIT_TOL_MAIN = 18; // 竖排主轴（Y，阅读方向）命中容差
  const VT_HIT_TOL_LINE = 6;  // 竖排换行轴（X，列间）命中容差

  // 竖排书写模式判定（带 WeakMap 缓存以消除重复 getComputedStyle 祖先遍历；仅对 isConnected 真实节点缓存）
  const vtModeCache = new WeakMap();
  function isVerticalWritingMode(el) {
    try {
      let node = el || null;
      const cacheKey = (node && node.nodeType === 1 && node.isConnected === true) ? node : null;
      if (cacheKey && vtModeCache.has(cacheKey)) return vtModeCache.get(cacheKey);
      let res = false;
      while (node) {
        if (node.nodeType === 1) {
          const cs = typeof getComputedStyle === 'function' ? getComputedStyle(node) : null;
          const wm = String((cs && cs.writingMode) || '').toLowerCase();
          if (VT_WM_RE.test(wm)) { res = true; break; }
        }
        node = node.parentElement || node.parentNode || null;
      }
      if (cacheKey) vtModeCache.set(cacheKey, res);
      return res;
    } catch (_) {}
    return false;
  }

  // positionBubble 竖排判定锚：优先当前选区锚点元素，退化用选区矩形中心的命中元素
  function vtDetectFromRect(rect) {
    try {
      const sel = window.getSelection();
      if (sel && sel.anchorNode) {
        const el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
        if (el) return isVerticalWritingMode(el);
      }
    } catch (_) {}
    try {
      if (rect && document.elementFromPoint) {
        const cx = Math.round(((Number(rect.left) || 0) + (Number(rect.right) || 0)) / 2);
        const cy = Math.round(((Number(rect.top) || 0) + (Number(rect.bottom) || 0)) / 2);
        const el = document.elementFromPoint(cx, cy);
        if (el) return isVerticalWritingMode(el);
      }
    } catch (_) {}
    return false;
  }

  // 最近指针位置：竖排气泡 y 锚定（鼠标释放点）与防划选守卫接力取词用
  const vtLastPointer = { x: 0, y: 0 };

  function rectNearPoint(rect, x, y, isVertical) {
    if (!rect) return false;
    if (isVertical) {
      return (
        x >= rect.left - VT_HIT_TOL_LINE &&
        x <= rect.right + VT_HIT_TOL_LINE &&
        y >= rect.top - VT_HIT_TOL_MAIN &&
        y <= rect.bottom + VT_HIT_TOL_MAIN
      );
    }
    return (
      x >= rect.left - CLICK_HIT_TOL &&
      x <= rect.right + CLICK_HIT_TOL &&
      y >= rect.top - CLICK_HIT_TOL &&
      y <= rect.bottom + CLICK_HIT_TOL
    );
  }

  /**
   * 气泡坐标计算（v1.6.3 从 positionBubble 抽离为纯函数，供沙箱单测与气泡/mini 卡共用）：
   * - 横排（isVertical=false）：保持 v1.6.2 口径不变——x 以选区中心对齐（先钳 [12, vw-12]），
   *   y 置选区上缘上方 10px；顶部放不下（y<8）翻到选区下方 10px。
   * - 竖排（isVertical=true）：左右侧贴靠——默认贴选区左侧 rect.left-w-12；左侧放不下
   *   贴右侧 rect.right+12；两侧都放不下按可用空间较大侧贴边钳制；y 对齐鼠标释放点
   *   anchorY（无则选区顶部），钳制 [12, vh-h-12]。
   * 返回 { x, y, side, ay }（side 仅竖排有意义：'left'|'right'，横排为 null；ay 为横排
   * 锚点 y，供 positionBubble 的竞品气泡让位逻辑复用）。
   */
  function computeBubblePosition(rect, bubbleSize, viewport, isVertical, anchorY) {
    const bw = Number(bubbleSize && bubbleSize.w) || 240;
    const bh = Number(bubbleSize && bubbleSize.h) || 120;
    const vw = Number(viewport && viewport.w) || 1024;
    const vh = Number(viewport && viewport.h) || 768;
    if (!isVertical) {
      let ax = Number(rect && rect.left) || 40;
      let ay = Number(rect && rect.top) || 40;
      if (rect && rect.width != null) ax = Number(rect.left) + Number(rect.width) / 2;
      ax = Math.min(Math.max(ax, 12), Math.max(12, vw - 12));
      ay = Math.min(Math.max(ay, 12), Math.max(12, vh - 12));
      let x = ax - 12;
      let y = ay - bh - 10;
      if (y < 8) y = (Number(rect && rect.bottom) || ay + 24) + 10;
      return { x: x, y: y, side: null, ay: ay };
    }
    const M = 12;
    const rl = Number(rect && rect.left) || 0;
    const rt = Number(rect && rect.top) || 0;
    const rr = rect && rect.right != null ? Number(rect.right) : rl + 100;
    const leftAvail = rl - M;
    const rightAvail = vw - M - rr;
    let x;
    let side;
    if (leftAvail >= bw + M) {
      x = rl - bw - M;
      side = 'left';
    } else if (rightAvail >= bw + M) {
      x = rr + M;
      side = 'right';
    } else if (leftAvail >= rightAvail) {
      x = Math.max(M, rl - bw - M);
      side = 'left';
    } else {
      x = Math.min(rr + M, Math.max(M, vw - bw - M));
      side = 'right';
    }
    let y = Number.isFinite(anchorY) && anchorY != null ? Number(anchorY) : rt;
    y = Math.min(Math.max(y, M), Math.max(M, vh - bh - M));
    return { x: x, y: y, side: side, ay: null };
  }

  function rangeFromPoint(x, y) {
    if (document.caretRangeFromPoint) {
      return document.caretRangeFromPoint(x, y);
    }
    if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(x, y);
      if (pos && pos.offsetNode) {
        const r = document.createRange();
        const off = Math.min(pos.offset, (pos.offsetNode.textContent || '').length);
        r.setStart(pos.offsetNode, off);
        r.setEnd(pos.offsetNode, off);
        return r;
      }
    }
    return null;
  }

  /** 划词：选了多少显示多少（只压空白，不砍内容） */
  function exactSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return '';
    return String(sel.toString() || '').replace(/\s+/g, ' ').trim();
  }

  // 日语字符（假名/汉字/半角片假名/长音符/々〆）
  const JP_WORD_RE = /[0-9A-Za-z\u00C0-\u024F\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u3005\u3006\u30FC\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
  const TRIM_PUNCT_RE = /^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu;

  function trimWordLike(s) {
    return String(s || '').replace(TRIM_PUNCT_RE, '');
  }

  /**
   * 双击取词：
   * ① 首选浏览器双击选区 —— Chrome 对日文用 ICU 分词，质量最高；
   * ② 选区为空/离点击点太远时，caret 周边按字符扩展兜底（可能带助词，质量次之）。
   */
  // 1.5.0 P2-6：标记最近一次 headFromDblclick 的词头是否来自 caret 字符扩展兜底
  //（ICU 分词不可用时的产物，可能带助词如「猫は」）——供 dblclick 异步收尾补 TRIM_WORD
  let headFromCharExpand = false;

  // v1.6.3：isVertical 可选参——竖排页面选区/双击取词的矩形校验改用竖排轴向容差
  //（Y 主轴放宽、X 换行轴收紧），不传时与 v1.6.2 横排行为逐行等价
  function headFromDblclick(x, y, isVertical) {
    headFromCharExpand = false;
    const sel = window.getSelection();
    const selText = sel && !sel.isCollapsed ? String(sel.toString() || '').replace(/\s+/g, ' ').trim() : '';
    if (selText && selText.length <= 40) {
      try {
        const r = sel.getRangeAt(0).getBoundingClientRect();
        if (rectNearPoint(r, x, y, isVertical)) return trimWordLike(selText) || selText;
      } catch (_) {
        return trimWordLike(selText) || selText;
      }
    }
    const w = manualWordAt(x, y, isVertical);
    headFromCharExpand = !!w;
    return w;
  }

  /** caret 周边字符扩展（兜底路径）；isVertical 语义同 headFromDblclick */
  function manualWordAt(x, y, isVertical) {
    const range = rangeFromPoint(x, y);
    if (!range || !range.startContainer || range.startContainer.nodeType !== Node.TEXT_NODE) return '';
    const node = range.startContainer;
    const text = node.textContent || '';
    let start = range.startOffset;
    let end = range.startOffset;
    while (start > 0 && JP_WORD_RE.test(text.charAt(start - 1))) start--;
    while (end < text.length && JP_WORD_RE.test(text.charAt(end))) end++;
    if (end <= start) return '';
    const wr = document.createRange();
    wr.setStart(node, start);
    wr.setEnd(node, end);
    const rr = wr.getBoundingClientRect();
    if (rr && (rr.width || rr.height) && !rectNearPoint(rr, x, y, isVertical)) return '';
    return text.slice(start, end).replace(/^-+|-+$/g, '');
  }

  /**
   * ICU 词边界取词（YouTube 字幕用）：把选区折叠到 caret 后用 Selection.modify
   * 按 word 粒度扩展。返回 { text, node, start, end }（选区原文与范围，供
   * 「是否盖住点击字符」的位置校验），失败返回 null。
   */
  function icuWordRangeAt(x, y) {
    try {
      const range = rangeFromPoint(x, y);
      if (!range || !range.startContainer || range.startContainer.nodeType !== Node.TEXT_NODE) return null;
      const sel = window.getSelection();
      if (!sel || typeof sel.modify !== 'function') return null;
      // 1.5.0 P2-10：操作前先保存用户现有选区，取词完成后原样恢复——
      // 旧版直接 removeAllRanges 会把用户已划出的选区清掉（字幕单击取词破坏划词）
      let saved = null;
      try {
        if (sel.rangeCount) saved = sel.getRangeAt(0);
      } catch (_) {
        saved = null;
      }
      try {
        sel.removeAllRanges();
        const r2 = document.createRange();
        r2.setStart(range.startContainer, range.startOffset);
        r2.setEnd(range.startContainer, range.startOffset);
        sel.addRange(r2);
        sel.modify('extend', 'backward', 'word');
        sel.modify('extend', 'forward', 'word');
        const text = String(sel.toString() || '');
        if (text && sel.rangeCount) {
          const sr = sel.getRangeAt(0);
          return { text: text, node: sr.startContainer, start: sr.startOffset, end: sr.endOffset };
        }
        return null;
      } finally {
        // 无论成败都收尾：无原选区时清空临时选区（与旧行为一致），有则原样恢复
        try {
          sel.removeAllRanges();
          if (saved) sel.addRange(saved);
        } catch (_) {}
      }
    } catch (_) {
      return null;
    }
  }

  function icuWordAt(x, y) {
    const r = icuWordRangeAt(x, y);
    if (r) return trimWordAtCaption(r.text);
    return manualWordAt(x, y);
  }

  // 字幕里手动扩展会连带助词，截到合理长度即可
  function trimWordAtCaption(s) {
    const w = String(s || '').trim();
    if (!w) return '';
    if (w.length <= 14) return trimWordLike(w) || w;
    return trimWordLike(w.slice(0, 14)) || w.slice(0, 14);
  }

  // —— YouTube 字幕几何取词（治本）——
  // 背景：字幕上 icuWordAt（Selection.modify）返回垃圾、manualWordAt 依赖 caret 几何吸附
  //（点击微偏/字幕 user-select:none 即失效），字幕区识别又依赖 .ytp-caption-segment 类名
  // 精确匹配——任一失手整体哑火。captionWordAt 不依赖 caret/ICU/选区：在字幕窗口容器内
  // 用 TreeWalker 收集文本节点，用手工 Range 定位点击字符（caret 矩形二分出 y 所在行，
  // 再按 x 二分插入偏移），最后按日文字符规则向两侧扩展连续日文串。
  // 对 user-select:none、微偏点击、行内元素嵌套免疫；segment 类名改变也不受影响。
  const CAPTION_RUN_MAX = 24; // 连续串截窗上限（对齐 SW TRIM_WORD 的输入上限）

  function captionCaretRect(node, off) {
    try {
      const r = document.createRange();
      r.setStart(node, off);
      r.setEnd(node, off);
      const b = r.getBoundingClientRect();
      return b && (b.width || b.height) ? b : null;
    } catch (_) {
      return null;
    }
  }

  function captionWordAt(x, y) {
    try {
      const win = document.querySelector(YT_CAPTION_WIN_SEL);
      if (!win) return '';
      let walker;
      try {
        walker = document.createTreeWalker(win, NodeFilter.SHOW_TEXT, {
          acceptNode: function (n) {
            return n.nodeValue && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          },
        });
      } catch (_) {
        return '';
      }
      const nodes = [];
      let cur;
      while ((cur = walker.nextNode())) {
        nodes.push(cur);
        if (nodes.length >= 200) break; // 保险丝
      }
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const v = node.nodeValue || '';
        const full = document.createRange();
        full.selectNodeContents(node);
        const fr = full.getBoundingClientRect();
        if (!fr || (!fr.width && !fr.height)) continue;
        if (x < fr.left - 4 || x > fr.right + 4 || y < fr.top - 4 || y > fr.bottom + 4) continue;
        // ① y 所在行：caret.top/bottom 沿偏移单调，两段二分出该行的偏移范围 [ls, le)
        let lo = 0;
        let hi = v.length;
        let mid = 0;
        let b = null;
        while (lo < hi) {
          mid = (lo + hi) >> 1;
          b = captionCaretRect(node, mid);
          if (b && b.bottom >= y) hi = mid;
          else lo = mid + 1;
        }
        const ls = lo;
        lo = ls;
        hi = v.length;
        while (lo < hi) {
          mid = (lo + hi) >> 1;
          b = captionCaretRect(node, mid);
          if (b && b.top > y) hi = mid;
          else lo = mid + 1;
        }
        let le = lo;
        if (le <= ls) le = Math.min(ls + 1, v.length); // 点击贴行上缘的保底
        if (ls >= v.length || le <= ls) continue;
        // ② 行内按 x 二分插入偏移：最后一个 caret.left <= x 的位置
        lo = ls;
        hi = le;
        while (lo < hi) {
          mid = (lo + hi) >> 1;
          b = captionCaretRect(node, mid);
          if (b && b.left <= x) lo = mid + 1;
          else hi = mid;
        }
        const ins = lo;
        // ③ 从插入点向两侧扩展连续日文串（行内截断）；三候选覆盖贴字边界的点击
        for (let t = 0; t < 3; t++) {
          const off = t === 0 ? ins : t === 1 ? ins - 1 : ins + 1;
          if (off < ls || off > le) continue;
          let s = off;
          let e = off;
          while (s > ls && JP_WORD_RE.test(v.charAt(s - 1))) s--;
          while (e < le && JP_WORD_RE.test(v.charAt(e))) e++;
          if (e <= s) continue;
          const wr = document.createRange();
          wr.setStart(node, s);
          wr.setEnd(node, e);
          const rr = wr.getBoundingClientRect();
          if (rr && (rr.width || rr.height) && rectNearPoint(rr, x, y)) {
            const k = Math.min(Math.max(ins - 1, s), e - 1); // 点击字符（贴行缘时取行首/行尾字）
            let run = v.slice(s, e);
            let anchor = k - s; // 点击字符在 run 内的位置（TRIM_WORD 点字锚定用）
            if (run.length > CAPTION_RUN_MAX) {
              // 无标点长句：以点击位为中心截窗，保证 TRIM_WORD 能做词典修剪
              const c0 = ins - s;
              const a = Math.max(0, Math.min(c0 - 8, run.length - CAPTION_RUN_MAX));
              run = run.slice(a, a + CAPTION_RUN_MAX);
              anchor = Math.max(0, Math.min(anchor - a, run.length - 1));
            }
            // 修剪主窗口（锚定失手时的旧版回退用）：点击字符 ±（前2后3）字，
            // 缩小 TRIM_WORD 串首偏好的「抢占」面。主路径已改为 anchor 锚定选词。
            const win = v.slice(Math.max(s, k - 2), Math.min(e, k + 4));
            return { run: run, win: win, anchor: anchor, node: node, k: k };
          }
        }
      }
    } catch (_) {}
    return '';
  }

  /** 字幕取词链（单击/双击共用）：点字锚定选词为主（三层词法见 finishCaptionLookup）。
   *  返回 { word, needTrim, fullRun, anchor, win } / null（字幕窗口内空白处——不出词，
   *  同时拦掉 caret 吸附垃圾）/ undefined（非字幕语境，走原链）。 */
  function captionChainAt(x, y) {
    if (!ytCaptionPointHit(x, y)) return undefined;
    const hit = captionWordAt(x, y);
    if (!hit || !hit.win) return null;
    return { word: hit.run, needTrim: true, fullRun: hit.run, anchor: hit.anchor, win: hit.win };
  }

  /** 发 SW「TRIM_WORD」修剪；带 anchor 时为点字锚定模式（包含点击位的最长词典词），
   *  返回 { word, start }（start=词在串内位置，供内容侧位置校验）；失败返回 null */
  async function trimWordViaSW(text, anchor) {
    const raw = String(text || '').trim();
    if (!raw) return null;
    try {
      const msg = { type: 'TRIM_WORD', text: raw };
      if (Number.isInteger(anchor) && anchor >= 0) msg.anchor = anchor;
      const res = await Promise.race([
        chrome.runtime.sendMessage(msg).catch(function () { return null; }),
        new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 1200); }),
      ]);
      const w = res && res.ok ? String(res.word || '').trim() : '';
      if (w) return { word: w, start: Number.isInteger(res.start) ? res.start : -1 };
    } catch (_) {}
    return null;
  }

  // ICU 词法段（Chrome 日文分词，与双击选词同源）：返回包含 anchor 的 word 段
  const KATA_RUN_RE = /[\u30A1-\u30FA\u30FC]/; // ァ-ヶ + 长音ー（・为词间分隔符，不含）
  let jpSegmenter = null;
  function icuSegmentAt(text, anchor) {
    try {
      if (!jpSegmenter) jpSegmenter = new Intl.Segmenter('ja', { granularity: 'word' });
      for (const s of jpSegmenter.segment(text)) {
        if (s.index <= anchor && anchor < s.index + s.segment.length) {
          return s.isWordLike && looksJapanese(s.segment) ? s.segment : '';
        }
      }
    } catch (_) {}
    return '';
  }

  /** 字幕取词的异步收尾：三层词法各取「包含点击位的完整单词」，再过语言门/去重后查询出泡 */
  async function finishCaptionLookup(cc, x, y) {
    try {
      let word = cc.word;
      if (cc.needTrim) {
        let t = '';
        // ① 片假名整块（正字法词界）：连续片假名串本身就是词——词典没收录的
        //    ユニバ/新词/缩略语/品牌名也能整词取出。超 20 字（ASR 异常）降级
        if (cc.fullRun && Number.isInteger(cc.anchor) && cc.anchor >= 0 &&
            KATA_RUN_RE.test(cc.fullRun.charAt(cc.anchor))) {
          let ks = cc.anchor;
          let ke = cc.anchor + 1;
          while (ks > 0 && KATA_RUN_RE.test(cc.fullRun.charAt(ks - 1))) ks--;
          while (ke < cc.fullRun.length && KATA_RUN_RE.test(cc.fullRun.charAt(ke))) ke++;
          if (ke - ks <= 20) t = cc.fullRun.slice(ks, ke);
        }
        // ② 点字锚定（词典词界）：包含点击位的最长词典词（含单字词/活用还原）
        if (!t && cc.fullRun && Number.isInteger(cc.anchor) && cc.anchor >= 0) {
          const r1 = await trimWordViaSW(cc.fullRun, cc.anchor);
          // 位置校验：返回词必须真实盖住点击位——旧版 SW（无视 anchor）或
          // 锚定失手回退旧评分时，会返回串首词（点「雨女」得「でも」那类错法）
          if (r1 && r1.start >= 0 &&
              cc.fullRun.substr(r1.start, r1.word.length) === r1.word &&
              r1.start <= cc.anchor && cc.anchor < r1.start + r1.word.length) {
            t = r1.word;
          }
        }
        // ③ ICU 词法兜底（词典词界之外的平假名变形/口语词）
        if (!t && cc.fullRun && Number.isInteger(cc.anchor) && cc.anchor >= 0) {
          t = icuSegmentAt(cc.fullRun, cc.anchor);
        }
        // ④ 6 字窗旧评分回退（SW 为旧版本时的主要落点）
        if (!t && cc.win && cc.win !== cc.fullRun) {
          const r2 = await trimWordViaSW(cc.win);
          if (r2 && r2.word !== cc.win.replace(TRIM_PUNCT_RE, '')) t = r2.word;
        }
        // ⑤ 本地兜底：点击字符本身（单字词场景），否则窗口截断
        if (!t) {
          const c1 = cc.fullRun && cc.anchor >= 0 ? cc.fullRun.charAt(cc.anchor) : '';
          t = looksJapanese(c1) ? c1 : trimWordAtCaption(cc.win || cc.word || '');
        }
        word = t;
      }
      if (!word || !looksJapanese(word)) return;
      const sentence = sentenceAroundPoint(x, y);
      if (!gateWord(word, sentence)) return;
      if (current && current.head === word && Date.now() - justShownAt < 800) return;
      lookupAndShow(word, sentence && sentence !== word ? sentence : '', rectForPoint(x, y), 'word').catch(function () {});
    } catch (_) {}
  }

  /** 跨节点取句（1.3.0）：以 (node, offset) 为锚，在块级容器内用 TreeWalker 拼接
   *  全部文本节点后按句边界扩展——句中含 <a>/<b>/<em> 等行内元素不再截断。
   *  边界锚定到最近的块级祖先（p、li、标题、blockquote、td、div…），防止跨段落漫延。 */
  function sentenceTextAround(node, offset) {
    if (!node || node.nodeType !== Node.TEXT_NODE) return '';
    const el = node.parentElement;
    if (!el) return '';
    let root = el.closest('p,li,h1,h2,h3,h4,h5,h6,blockquote,figcaption,td,th,dd,dt') ||
               el.closest('div,section,article') || document.body;
    let walker;
    try {
      walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          return n.nodeValue && n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        },
      });
    } catch (_) {
      return '';
    }
    let full = '';
    const segs = [];
    let cur;
    while ((cur = walker.nextNode())) {
      const v = cur.nodeValue || '';
      segs.push({ node: cur, start: full.length, end: full.length + v.length });
      full += v;
      if (full.length > 20000) break; // 超长容器保险丝
    }
    const seg = segs.find(function (m) { return m.node === node; });
    if (!seg) return '';
    const pos = seg.start + Math.min(Math.max(offset || 0, 0), (node.nodeValue || '').length);
    let s = pos;
    let e = pos;
    // 日语断句：。！？!?
    while (s > 0 && !/[。！？!?]/.test(full[s - 1])) s--;
    while (e < full.length && !/[。！？!?]/.test(full[e])) e++;
    if (e < full.length) e++;
    return full.slice(s, e).replace(/\s+/g, ' ').trim();
  }

  function sentenceAroundPoint(x, y) {
    const range = rangeFromPoint(x, y);
    const node = range && range.startContainer;
    if (!node || node.nodeType !== Node.TEXT_NODE) return '';
    return sentenceTextAround(node, range.startOffset);
  }

  function sentenceAroundSelection() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.anchorNode) return '';
    // 1.5.0 P2-4：跨节点选区（划过 <b>/<a> 等行内元素边界）时 anchorNode≠focusNode，
    // anchorOffset 与 focusOffset 各属自己节点的坐标系，直接取平均会把锚点算到错误
    // 位置——改用 range 的 startContainer/startOffset 定位锚点；同节点时保持原中点逻辑
    let node = sel.anchorNode;
    let mid = Math.floor(((sel.anchorOffset || 0) + (sel.focusOffset || 0)) / 2);
    if (sel.focusNode && sel.focusNode !== node) {
      if (!sel.rangeCount) return '';
      const r0 = sel.getRangeAt(0);
      if (!r0 || !r0.startContainer || r0.startContainer.nodeType !== Node.TEXT_NODE) return '';
      node = r0.startContainer;
      mid = r0.startOffset;
    }
    if (node.nodeType !== Node.TEXT_NODE) return '';
    return sentenceTextAround(node, mid);
  }

  function rectForPoint(x, y) {
    const range = rangeFromPoint(x, y);
    if (range && range.startContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
      try {
        const r = range.getBoundingClientRect();
        if (r && (r.width || r.height)) return r;
      } catch (_) {}
    }
    return { left: x, top: y, bottom: y + 24, right: x + 24, width: 24, height: 24 };
  }

  function rectFromSelection() {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      return { left: 120, top: 120, bottom: 150, right: 220, width: 100, height: 30 };
    }
    let rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      const p = sel.getRangeAt(0).startContainer && sel.getRangeAt(0).startContainer.parentElement;
      if (p && p.getBoundingClientRect) rect = p.getBoundingClientRect();
    }
    return rect || { left: 120, top: 120, bottom: 150, right: 220, width: 100, height: 30 };
  }

  // —— 气泡 ——

  function positionBubble(rect) {
    if (!bubble) return;
    bubble.classList.add('jp-show');
    bubble.style.visibility = 'hidden';
    const bw = bubble.offsetWidth || 240;
    const bh = bubble.offsetHeight || 120;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // v1.6.3：竖排（縦書き）页面切换左右侧贴靠锚定（y 锚鼠标释放点，无则选区顶部）；
    // 横排保持原上下锚定口径（纯函数 computeBubblePosition 内部与 v1.6.2 逐行等价）
    const isV = vtDetectFromRect(rect);
    const pos = computeBubblePosition(rect, { w: bw, h: bh }, { w: vw, h: vh }, isV, vtLastPointer.y || null);
    let x = pos.x;
    let y = pos.y;

    // 与「新闻取词生词本 1.4.7」共存：其气泡惯例出现在选区上方。
    // 检测到它的宿主（div[data-rv]）时，本气泡改放到选区下方，避免两个气泡重叠。
    // 竖排下本气泡贴左右侧、对方在上下，天然不重叠——让位逻辑保持横排专属
    if (!isV) {
      try {
        if (document.querySelector('div[data-rv]')) {
          y = (Number(rect.bottom) || pos.ay + 24) + 12;
        }
      } catch (_) {}
    }

    x = Math.min(Math.max(x, 8), Math.max(8, vw - bw - 8));
    y = Math.min(Math.max(y, 8), Math.max(8, vh - bh - 8));
    // v1.8.0 全屏包含块原点校准：减去 host.getBoundingClientRect() 的 (left, top) 偏移
    let ox = 0;
    let oy = 0;
    try {
      if (host && typeof host.getBoundingClientRect === 'function') {
        const hr = host.getBoundingClientRect();
        if (hr && Number.isFinite(Number(hr.left))) ox = Number(hr.left);
        if (hr && Number.isFinite(Number(hr.top))) oy = Number(hr.top);
      }
    } catch (_) {}
    bubble.style.left = Math.round(x - ox) + 'px';
    bubble.style.top = Math.round(y - oy) + 'px';
    bubble.style.visibility = 'visible';
    justShownAt = Date.now();
    try {
      const lk = liveKit();
      if (lk && typeof lk.notifyBubbleState === 'function') lk.notifyBubbleState(true);
    } catch (_) {}
    try {
      const vk = videoKit();
      if (vk && typeof vk.notifyVodBubbleState === 'function') vk.notifyVodBubbleState(true);
      else if (vk && typeof vk.notifyBubbleState === 'function') vk.notifyBubbleState(true);
    } catch (_) {}
    if (scrollHideTimer) {
      clearTimeout(scrollHideTimer);
      scrollHideTimer = null;
    }
  }

  function hideBubble() {
    // 气泡隐藏 = 朗读终止（音频不脱离气泡成孤儿）
    if (ttsActive()) {
      ttsStop();
      ttsState = 'idle';
    }
    try { clearHoverHighlight(); } catch (_) {}
    restoreRival();
    try {
      const lk = liveKit();
      if (lk && typeof lk.notifyBubbleState === 'function') lk.notifyBubbleState(false);
    } catch (_) {}
    try {
      const vk = videoKit();
      if (vk && typeof vk.notifyVodBubbleState === 'function') vk.notifyVodBubbleState(false);
      else if (vk && typeof vk.notifyBubbleState === 'function') vk.notifyBubbleState(false);
    } catch (_) {}
    if (!bubble) return;
    bubble.classList.remove('jp-show');
    current = null;
    syncDebug();
  }

  function setStatus(msg, isError) {
    const el = shadow && shadow.getElementById('jp-status');
    if (!el) return;
    el.textContent = msg;
    el.className = isError ? 'jp-status jp-error' : 'jp-status';
  }

  // 轻提示条（1.4.9）：不出完整气泡的中性反馈（选区过长等），1.8s 自动消失
  let hintEl = null;
  let hintTimer = null;
  function showHint(msg) {
    try {
      if (!shadow) return;
      if (!hintEl) {
        hintEl = document.createElement('div');
        hintEl.className = 'jp-hint';
        hintEl.style.cssText =
          'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483646;' +
          'background:rgba(20,20,24,0.88);color:#fff;font-size:13px;line-height:1.4;' +
          'padding:7px 14px;border-radius:8px;pointer-events:none;transition:opacity .18s;';
        shadow.appendChild(hintEl);
      }
      hintEl.textContent = msg;
      hintEl.style.display = 'block';
      hintEl.style.opacity = '1';
      clearTimeout(hintTimer);
      hintTimer = setTimeout(function () {
        if (hintEl) hintEl.style.opacity = '0';
      }, 1800);
    } catch (_) {}
  }

  function renderBubble(payload) {
    try {
      if (current) current.lastPayload = payload;
      renderBubbleInner(payload);
    } catch (_) {
      // 气泡渲染失败不抛给全局
    }
  }

  // 渲染态切换后按最近一次 payload 重画（展开义项/返回词条等）
  function rerenderCurrent() {
    if (!current || !current.lastPayload) return;
    try {
      renderBubbleInner(current.lastPayload);
    } catch (_) {}
  }

  // 义项默认展示条数（「展开全部」可看完整义项）
  const SENSES_PREVIEW = 4;

  function gradeLabel(g) {
    if (!g) return '';
    if (g >= 1 && g <= 6) return g + '学年';
    if (g === 8) return '常用汉字';
    if (g === 9 || g === 10) return '人名汉字';
    return '';
  }

  // 词头汉字逐字可点（data-kj），非汉字原样输出
  function renderHead(head) {
    let out = '';
    for (const ch of String(head)) {
      if (/[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/.test(ch)) {
        out += `<span class="jp-kchar" data-kj="${escapeHtml(ch)}" title="查「${escapeHtml(ch)}」字">${escapeHtml(ch)}</span>`;
      } else {
        out += escapeHtml(ch);
      }
    }
    return out;
  }

  // 词性 → 配色类别（1.4.4 任务A）：v=动词系 n=名词系 adj=形容词系 adv=副词 x=其他
  // 复合词性（「名词·副词」等）取「·」第一段判定；判定顺序按高频命中排列
  function posClass(pos) {
    const p = String(pos || '').trim().split('·')[0];
    if (/动词|サ変|カ変|サ变|カ变/.test(p)) return 'v';
    if (/名词|数词|代词/.test(p)) return 'n';
    if (/形容词/.test(p)) return 'adj';
    if (/副词/.test(p)) return 'adv';
    return 'x';
  }

  function senseExampleHtml(exs, head) {
    if (!exs || !exs.length) return '';
    return `<div class="jp-sense-ex">` + exs.map(function (ex) {
      const jp = String(ex.jp || ex.j || '');
      const marked = head && jp.includes(head)
        ? escapeHtml(jp).replace(escapeHtml(head), `<u>${escapeHtml(head)}</u>`)
        : escapeHtml(jp);
      return `<p class="jp-sense-ex-j">${marked}<button class="jp-ex-speak" data-act="exsay" data-say="${escapeHtml(jp)}" title="朗读例句">🔊</button></p><p class="jp-sense-ex-z">${escapeHtml(ex.zh || ex.z || '')}</p>`;
    }).join('') + `</div>`;
  }

  function renderSenseItem(s, idx, exs, head) {
    const tags = (s.tags || []).map((t) => `<span class="jp-tag">${escapeHtml(t)}</span>`).join('');
    const field = (s.field || []).map((t) => `<span class="jp-tag jp-field">${escapeHtml(t)}</span>`).join('');
    const ctx = s.ctx ? `<span class="jp-ctx">〔${escapeHtml(s.ctx)}〕</span>` : '';
    const pc = posClass(s.pos);
    return (
      `<li class="jp-sense-card">` +
      `<span class="jp-num-badge jp-pc-${pc}">${idx + 1}</span>` +
      `<span class="jp-sense-body">` +
      (s.pos ? `<span class="jp-pos jp-pc-${pc}">${escapeHtml(s.pos)}</span>` : '') +
      `${tags}${field}${escapeHtml(s.terms.join('、'))}${ctx}` +
      senseExampleHtml(exs, head) +
      `</span></li>`
    );
  }

  function renderExamples(examples, head) {
    if (!examples || !examples.length) return '';
    const rows = examples
      .map((ex) => {
        // 兼容 {j,z}（词典/LLM 产出）与 {jp,zh} 两套键——1.3.3 前气泡只读 jp/zh，
        // 内置词典例句实际一直渲染为空（存量 bug），此处统一兼容修复
        const jp = String(ex.jp || ex.j || '');
        const marked = head && jp.includes(head)
          ? escapeHtml(jp).replace(
              escapeHtml(head),
              `<u>${escapeHtml(head)}</u>`
            )
          : escapeHtml(jp);
        return `<div class="jp-example"><p class="jp-ex-jp">${marked}<button class="jp-ex-speak" data-act="exsay" data-say="${escapeHtml(jp)}" title="朗读例句">🔊</button></p><p class="jp-ex-zh">${escapeHtml(ex.zh || ex.z || '')}</p></div>`;
      })
      .join('');
    return `<div class="jp-examples">${rows}</div>`;
  }

  // —— 音调可视化（1.3.2 / v1.9.0 修正）：东京标准音调规则，っ/ッ/ー 均为独立莫拉 ——
  // 莫拉切分：仅拗音小假名（ぁぃぅぇぉゃゅょゎァィゥェォャュョヮヵヶ）并入前一莫拉；促音っ/ッ与长音ー独立占一拍
  const MORA_TAIL = /[\u3041\u3043\u3045\u3047\u3049\u3083\u3085\u3087\u308E\u30A1\u30A3\u30A5\u30A7\u30A9\u30E3\u30E5\u30E7\u30EE\u30F5\u30F6]/;
  // 惯用语类型标签（1.4.1）：ty 数字（1慣用句/2ことわざ/3四字熟語）→ chip 前缀
  const IDIOM_TYPE = { 1: '惯', 2: '谚', 3: '四' };
  function morae(kana) {
    const out = [];
    for (const ch of String(kana || '')) {
      if (out.length && MORA_TAIL.test(ch)) out[out.length - 1] += ch;
      else out.push(ch);
    }
    return out;
  }
  // 「平板 / 頭高 / 中高N / 尾高N」（可多解斜杠分隔）→ 核位置数字；解析不了返回 null
  function pitchKernel(label) {
    const first = String(label || '').split('/')[0].trim();
    if (first === '平板') return 0;
    if (first === '頭高') return 1;
    const m = first.match(/^(?:中高|尾高)(\d+)$/);
    return m ? Number(m[1]) : null;
  }
  function pitchVisual(kana, label) {
    const k = pitchKernel(label);
    if (k == null || !kana) return '';
    const ms = morae(kana);
    if (!ms.length || k > ms.length) return '';
    let html = `<span class="jp-pv" title="音调 ${escapeHtml(String(label))}">`;
    for (let i = 0; i < ms.length; i++) {
      // 东京标准高低规则：平板(0)=首拍低后续全高；頭高(1)=仅首拍高；中高/尾高(k>=2)=首拍低、第2~k拍高、k拍后降
      const high = k === 0 ? i > 0 : (k === 1 ? i === 0 : (i > 0 && i < k));
      html += `<span class="jp-pv-${high ? 'h' : 'l'}">${escapeHtml(ms[i])}</span>`;
      if (k >= 1 && i === k - 1) html += '<span class="jp-pv-drop">↘</span>';
    }
    return html + '</span>';
  }

  function renderBubbleInner(payload) {
    ensureUi();
    suppressRival();
    bubble.style.fontSize = (settings.fontSize || 15) + 'px';
    const r = payload.result || {};
    const head = String(payload.head || '');
    const isLong = payload.mode === 'selection' || head.length > 30;
    const preview = isLong && head.length > 200 ? head.slice(0, 200) + '…' : head;
    const allSenses = (Array.isArray(r.senses)
      ? r.senses.filter(function (s) { return s && Array.isArray(s.terms) && s.terms.length; })
      : []
    );
    // 义项按词性筛选（≥5 条义项且出现 ≥2 种词性时给筛选片）
    let posChips = [];
    if (allSenses.length >= 5) {
      const m = new Map();
      for (const s of allSenses) {
        const p = String(s.pos || '').trim();
        if (p) m.set(p, (m.get(p) || 0) + 1);
      }
      if (m.size >= 2) posChips = Array.from(m, function (pc) { return { p: pc[0], c: pc[1] }; });
    }
    const filterPos = (current && current.filterPos) || '';
    const chipHtml = posChips.length
      ? `<div class="jp-pos-chips">` +
        `<button class="jp-pos-chip${filterPos ? '' : ' jp-chip-on'}" data-act="pos" data-pos="">全部 ${allSenses.length}</button>` +
        posChips.map(function (pc) {
          return `<button class="jp-pos-chip${filterPos === pc.p ? ' jp-chip-on' : ''}" data-act="pos" data-pos="${escapeHtml(pc.p)}">${escapeHtml(pc.p)} ${pc.c}</button>`;
        }).join('') +
        `</div>`
      : '';
    const activeSenses = filterPos
      ? allSenses.filter(function (s) { return String(s.pos || '').trim() === filterPos; })
      : allSenses;
    const showAll = (current && current.showAllSenses) || !!filterPos; // 筛选时直接展示该词性全部义项
    // 简洁模式：默认只显 1 条义项，例句一并隐藏，点「展开全部」看完整内容
    const previewN = settings.compactMode ? 1 : SENSES_PREVIEW;
    const senses = activeSenses.slice(0, showAll ? activeSenses.length : previewN);
    // 义项挂接例句（1.3.3）：si=义项号(1起)的例句渲染到对应义项下。
    // 词性筛选时不挂（显示序号与 si 对不上），全部归入集中区。
    const exBySense = {};
    const exGeneral = [];
    for (const ex of (Array.isArray(r.examples) ? r.examples : [])) {
      const si = (ex && ex.si) | 0;
      if (si >= 1 && !filterPos && si <= allSenses.length) {
        (exBySense[si] = exBySense[si] || []).push(ex);
      } else {
        exGeneral.push(ex);
      }
    }
    // 1.5.0 P2-7：集中例句区封顶 6 条，超出以占位行提示（收敛超长词条的渲染开销）
    const EX_GENERAL_MAX = 6;
    const exGeneralShow = exGeneral.slice(0, EX_GENERAL_MAX);
    const exMore = exGeneral.length - exGeneralShow.length;
    const senseHtml = senses.length
      ? chipHtml +
        `<ul class="jp-senses">${senses.map(function (s, i) { return renderSenseItem(s, i, exBySense[i + 1], head); }).join('')}</ul>` +
        (!filterPos && activeSenses.length > previewN && !showAll
          ? `<button class="jp-expand" data-act="expand">展开全部 ${activeSenses.length} 条义项</button>`
          : (!filterPos && showAll && activeSenses.length > previewN
              ? `<button class="jp-expand" data-act="collapse">收起义项</button>` : ''))
      : chipHtml + `<p class="jp-hint" style="margin:4px 0;">该词性下暂无义项</p>`;
    const showExamples = !settings.compactMode || showAll;
    // 1.5.3：扩展层低频词（source 以 ext 开头，ext+原形 亦算）整词无例句时渲染弱灰占位行，
    // 例句区不再整块缺失造成气泡高度跳变；紧凑模式收起态例句区整体隐藏，无需占位
    const extNoExHtml = (!isLong && showExamples && /^ext/.test(String(r.source || '')) &&
      !(Array.isArray(r.examples) && r.examples.length))
      ? '<p class="jp-ex-none" style="margin:2px 0 8px;color:#8a8a93;font-size:12px;">💡 该词暂无例句（低频词）</p>'
      : '';
    // 参见/反义行（1.3.5）：⇔ 反义、→ 参见，词可点跳词条
    const xr = r.xref || null;
    const xrefRow = (!isLong && xr && ((xr.ant && xr.ant.length) || (xr.see && xr.see.length)))
      ? `<p class="jp-xref">` +
        ((xr.ant && xr.ant.length)
          ? `<span class="jp-xref-lab">⇔ 反义</span>` + xr.ant.map(function (w2) {
              return `<span class="jp-xref-w" data-act="xw" data-word="${escapeHtml(w2)}">${escapeHtml(w2)}</span>`;
            }).join('') : '') +
        ((xr.see && xr.see.length)
          ? `<span class="jp-xref-lab">→ 参见</span>` + xr.see.map(function (w2) {
              return `<span class="jp-xref-w" data-act="xw" data-word="${escapeHtml(w2)}">${escapeHtml(w2)}</span>`;
            }).join('') : '') +
        `</p>`
      : '';
    const showSentenceBox = payload.sentence && payload.sentence !== head;
    // 失败判定（提前算：失败态要在操作行渲染「重试」按钮）
    const isFail = !r.meaning || /^查询失败|^扩展已更新/.test(String(r.meaning));
    // 徽章行：JLPT / 频率星级 / 原形（活用词还原命中时）/ 中文同形（日→中同形词）
    const badges = [];
    if (r.jlpt) badges.push(`<span class="jp-badge">N${r.jlpt}</span>`);
    if (r.frq) badges.push(`<span class="jp-badge jp-frq">${'★'.repeat(r.frq)}</span>`);
    if (r.sameGlyph && !isLong) badges.push(`<span class="jp-badge" title="日语与中文同形，字形即词义">中文同形</span>`);
    if (r.lemma && r.lemma !== head) {
      badges.push(`<span class="jp-badge jp-lemma" data-act="lemma" data-word="${escapeHtml(r.lemma)}" title="查看原形词条">原形 ${escapeHtml(r.lemma)}</span>`);
    }
    const badgeHtml = badges.length ? `<div class="jp-badges">${badges.join('')}</div>` : '';
    // 单词模式假名行必显：内置词典未收录的生僻词显示 —
    // 外来语（词源表命中）在假名后空 3 格标注英文原词；音调命中时随行展示
    const etymonSpan = r.etymon ? `<span class="jp-etymon">${escapeHtml(r.etymon)}</span>` : '';
    // 音调可视化（1.3.2）：可解析核位置时画莫拉高低线，否则退回文字标签。
    // 1.5.3 口径：r.pitch 缺失时不输出任何占位框（pitchSpan 为空串即整块不渲染，行高不留洞）；
    // 「词非新词但缺音调数据」属词典数据缺口，不在 UI 加文字弱提示（保持干净，有意为之）
    const pitchSpan = r.pitch
      ? (pitchVisual(r.kana, r.pitch) || `<span class="jp-pitch">⟨音调 ${escapeHtml(r.pitch)}⟩</span>`)
      : '';
    // 构成分解（1.3.2）：≥2 个汉字的词头给「電·电 車·车」行，点字开汉字卡
    const compRow = (!isLong && Array.isArray(r.kanjiList) && r.kanjiList.length >= 2)
      ? `<p class="jp-comp">${r.kanjiList.map(function (k) {
          return `<span class="jp-comp-ch" data-kj="${escapeHtml(k.ch)}" title="查「${escapeHtml(k.ch)}」字">${escapeHtml(k.ch)}</span>${k.m ? '·' + escapeHtml(k.m) : ''}`;
        }).join('　')}</p>`
      : '';
    const kanaLine = isLong
      ? (r.kana ? `<p class="jp-reading">假名 ${escapeHtml(r.kana)}${pitchSpan}${etymonSpan}</p>` : '')
      : `<p class="jp-reading">假名 ${escapeHtml(r.kana || '—')}${pitchSpan}${etymonSpan}</p>`;

    // 渐进式「⋯ 更多」菜单：收拢 Anki 制卡、外部词典（及未开 LLM 时的精讲入口），主操作行保持极简清爽
    const showNewsAiInline = !!(settings.enableLLM && (isLong || showSentenceBox));
    const showMiningInline = bubbleAudioAvailable();
    const moreMenu = `<span class="jp-deep-wrap"><button class="jp-btn" data-act="deepmenu" title="更多操作与外部词典">⋯</button>` +
      `<span class="jp-menu" id="jp-deep-menu" style="display:none;">` +
      (!showMiningInline ? `<button type="button" class="jp-menu-btn jp-mining-btn" id="jp-mining-card" title="一键推入 Anki（Alt+M）">🃏 推入 Anki (Alt+M)</button>` : '') +
      ((!showNewsAiInline && (isLong || showSentenceBox)) ? `<button type="button" class="jp-menu-btn jp-news-ai-btn" id="jp-news-ai" title="需在设置页开启本机/自建 LLM">📰 新闻精讲（需本机 LLM）</button>` : '') +
      (!isLong
        ? `<div class="jp-menu-sep"></div>` +
          `<a href="https://jisho.org/search/${encodeURIComponent(head)}" target="_blank" rel="noreferrer">Jisho（英释）</a>` +
          `<a href="https://dictionary.goo.ne.jp/search/${encodeURIComponent(head)}/jn/" target="_blank" rel="noreferrer">Goo辞書</a>` +
          `<a href="https://www.weblio.jp/content/${encodeURIComponent(head)}" target="_blank" rel="noreferrer">Weblio</a>`
        : '') +
      `</span></span>`;

    // 1.5.0 P2-7：.jp-senses 是滚动容器（max-height:220px），innerHTML 整体重建会丢
    // 滚动位置——重建前记录 scrollTop，重建后恢复，展开/筛选义项时不再跳回顶部
    let sensesTop = 0;
    try {
      const oldSenses = bubble.querySelector('.jp-senses');
      if (oldSenses) sensesTop = oldSenses.scrollTop || 0;
    } catch (_) {}
    bubble.innerHTML = `
      <div class="jp-head-row" style="display:flex;align-items:flex-start;gap:8px;margin:0 0 2px;">
        <p class="jp-head${isLong ? ' jp-long' : ''}" style="${isLong ? 'flex:1 1 auto;min-width:0;' : ''}margin:0;">${isLong ? escapeHtml(preview) : renderHead(preview)}</p>
        <button class="jp-speak-btn" id="jp-speak" title="朗读 (R)" aria-label="朗读" style="display:inline-flex;align-items:center;justify-content:center;flex:none;padding:4px 5px;margin-top:2px;border-radius:8px;cursor:pointer;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.5 8.5a5 5 0 0 1 0 7"></path><path d="M18.5 5.5a9 9 0 0 1 0 13"></path></svg>
        </button>
        <button class="jp-speak-slow-btn" id="jp-speak-slow" title="0.75x 慢速朗读 (Shift+R)" aria-label="慢速朗读">🐢 0.75×</button>
      </div>
      <div class="jp-bubble-fsrs-slot" id="jp-fsrs-slot"></div>
      ${kanaLine}
      ${compRow}
      ${badgeHtml}
      <p class="jp-meaning" id="jp-meaning">${r.meaning ? escapeHtml(r.meaning) : '<span class="jp-loading">翻译中</span>'}</p>
      ${(current && current.ctxSense && !isLong) ? `<p class="jp-ctx-sense"><b>本句</b>${escapeHtml(current.ctxSense)}</p>` : ''}
      ${senseHtml}
      ${xrefRow}
      ${!isLong ? renderExamples(showExamples ? exGeneralShow : null, head) + extNoExHtml +
        (showExamples && exMore > 0
          ? `<p class="jp-ex-more" style="margin:2px 0 8px;color:#8a8a93;font-size:12px;">…还有 ${exMore} 条例句</p>`
          : '')
      : ''}
      ${showSentenceBox
        ? `<div class="jp-sentence-box">
            <p class="jp-sentence-orig">${escapeHtml(payload.sentence)}</p>
            <p class="jp-sentence-zh" id="jp-sentence-zh"></p>
            ${(!isLong && String(payload.sentence || '').trim().length >= 4) ? '<button class="jp-seg-toggle" data-act="seg">逐词对照</button><div class="jp-seg-list" id="jp-seg-list" style="display:none;"></div>' +
              '<button class="jp-seg-toggle jp-bubble-syntax-toggle" data-act="syntax">🌿 句法剖析</button><div class="jp-syntax-tree" id="jp-syntax-tree" style="display:none;"></div>' : ''}
          </div>`
        : ''}
      ${(Array.isArray(r.grammar) && r.grammar.length && !isLong)
        ? `<div class="jp-gram">` + r.grammar.map(function (g, i) {
            return `<button class="jp-gram-chip" data-act="gram" data-gi="${i}" title="${escapeHtml(g.m)}">${escapeHtml(g.lv)} ${escapeHtml(g.n)}</button>`;
          }).join('') + `<div class="jp-gram-card" id="jp-gram-card" style="display:none;"></div></div>`
        : ''}
      ${(Array.isArray(r.syn) && r.syn.length && !isLong)
        ? `<div class="jp-syn">` + r.syn.map(function (s2, i) {
            return `<button class="jp-syn-chip" data-act="syn" data-si="${i}" title="${escapeHtml(s2.t)}">辨 ${escapeHtml(s2.g.join(' ⁄ '))}</button>`;
          }).join('') + `<div class="jp-gram-card" id="jp-syn-card" style="display:none;"></div></div>`
        : ''}
      ${(Array.isArray(r.idiom) && r.idiom.length && !isLong)
        ? `<div class="jp-syn">` + r.idiom.map(function (d, i) {
            return `<button class="jp-syn-chip jp-idiom-chip" data-act="idiom" data-ii="${i}" title="${escapeHtml(d.m)}">${escapeHtml(IDIOM_TYPE[d.ty] || '惯')} ${escapeHtml(d.p)}</button>`;
          }).join('') + `<div class="jp-gram-card" id="jp-idiom-card" style="display:none;"></div></div>`
        : ''}
      <div id="jp-picker"></div>
      <div class="jp-news-ai-box" id="jp-news-ai-box" style="display:none;"></div>
      <div class="jp-actions">
        <button class="jp-btn jp-star ${payload.alreadySaved ? 'jp-saved' : 'jp-primary'}" id="jp-save" title="收藏生词 (S / Alt+J)">★ ${payload.alreadySaved ? '已藏' : '收藏'}</button>
        ${!isLong ? `<button class="jp-btn jp-known-btn${current && current.markedKnown ? ' jp-known-done' : ''}" id="jp-mark-known" title="标记熟词并隐藏本页假名 (K)">${current && current.markedKnown ? '✓ 熟词' : '✓ 熟词'}</button>` : ''}
        ${showMiningInline ? '<button class="jp-btn jp-bubble-audio-save-btn" id="jp-audio-save" title="截取当前字幕句原声一并入库（Alt+V）">🎙️ 原声收藏</button>' : ''}
        ${showMiningInline ? '<button class="jp-btn jp-mining-btn" id="jp-mining-card" title="一键抓视频WebP截图+原声切片+高亮例句直推 Anki（Alt+M）">🃏 制卡</button>' : ''}
        ${showNewsAiInline ? '<button class="jp-btn jp-news-ai-btn" id="jp-news-ai" title="对本句执行新闻三段精讲">📰 精讲</button>' : ''}
        ${showSentenceBox && !isLong ? '<button class="jp-btn" id="jp-sent">译整句</button>' : ''}
        <button class="jp-btn" id="jp-copy" title="复制译文（Shift+点击复制 Markdown）">复制</button>
        ${isFail ? '<button class="jp-btn" id="jp-retry">重试</button>' : ''}
        ${moreMenu}
        ${settings.hotkeysHint ? '<span class="jp-hint">R 朗读 · S 收藏 · K 熟词 · Esc 关</span>' : ''}
      </div>
      <p class="jp-status" id="jp-status"></p>
    `;
    // 1.5.0 P2-7：义项列表重建完成后恢复原滚动位置（列表内容没变时不跳顶）
    try {
      if (sensesTop > 0) {
        const newSenses = bubble.querySelector('.jp-senses');
        if (newSenses) newSenses.scrollTop = sensesTop;
      }
    } catch (_) {}

    // 失败明细：各翻译源的具体错误（如 google: HTTP 429），展示在气泡底部便于自查
    const failDetail = isFail && Array.isArray(r.errors) && r.errors.length
      ? r.errors.map(String).join(' · ').slice(0, 140)
      : '';
    if (failDetail) setStatus(failDetail, true);
    positionBubble(payload.rect);
    if (showSentenceBox && isLong) {
      runSentenceTranslation(payload.sentence);
    }
    syncDebug();
    // v1.7.4（分工C）：词模式气泡异步直透 FSRS 徽章（未 tracked 留空，整卡零干扰）
    if (!isLong && head) scheduleBubbleFsrsBadge(head);
  }

  // —— 汉字卡（点词头汉字或独立汉字查询）——
  function renderKanjiCard(info, backPayload) {
    ensureUi();
    suppressRival();
    bubble.style.fontSize = '15px';
    const meta = [];
    if (info.radical) meta.push(`部首 <b>${escapeHtml(info.radical)}</b>`);
    if (info.strokes) meta.push(`${info.strokes}画`);
    const gl = gradeLabel(info.grade);
    if (gl) meta.push(gl);
    if (info.jlpt) meta.push('N' + info.jlpt);
    if (info.freq) meta.push('频率第' + info.freq + '位');
    const onRow = info.on && info.on.length ? `<p><span class="jp-k-label">音読み</span>${escapeHtml(info.on.join('、'))}</p>` : '';
    const kunRow = info.kun && info.kun.length ? `<p><span class="jp-k-label">訓読み</span>${escapeHtml(info.kun.join('、'))}</p>` : '';
    const nanoriRow = info.nanori && info.nanori.length ? `<p><span class="jp-k-label">名のり</span>${escapeHtml(info.nanori.join('、'))}</p>` : '';
    // 含此字的常用词（1.4.4 任务B）：复用 xw 词跳转机制，点词回词条气泡
    const wordsRow = (info.words && info.words.length)
      ? `<p class="jp-kanji-words"><span class="jp-k-label">含此字的词</span>` +
        info.words.map(function (wd) {
          return `<button class="jp-kanji-word" data-act="xw" data-word="${escapeHtml(wd[0])}" title="查询 ${escapeHtml(wd[0])}">${escapeHtml(wd[0])}</button>`;
        }).join('') + `</p>`
      : '';
    bubble.innerHTML = `
      <button class="jp-back" data-act="back">← 返回词条</button>
      <div class="jp-kanji-card">
        <span class="jp-kanji-big">${escapeHtml(info.ch)}</span>
        <span class="jp-kanji-meta">${meta.map((m) => `<p>${m}</p>`).join('') || '<p>—</p>'}</span>
        <div class="jp-kanji-readings">${onRow}${kunRow}${nanoriRow}</div>
        ${info.meaning ? `<p class="jp-kanji-meaning">${escapeHtml(info.meaning)}</p>` : ''}
        ${wordsRow}
      </div>
      <p class="jp-status" id="jp-status"></p>
    `;
    positionBubble((backPayload && backPayload.rect) || (current && current.rect));
  }

  async function showKanjiCard(ch) {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'KANJI_LOOKUP', ch: ch });
      if (res && res.ok && res.kanji) {
        renderKanjiCard(res.kanji, { rect: current && current.rect });
      } else {
        setStatus((res && res.error) || '未收录该汉字', true);
      }
    } catch (e) {
      setStatus(isInvalidContext(e) ? '扩展已更新，请刷新本页（Cmd+R）后再试' : '查询失败，请重试', true);
    }
  }

  // —— v1.6.7 复合句型词块融合（Round17 分工C，冻结协议 §1 契约3）——
  // 逐词对照/句法剖析接入 mergeGrammarChunks：全局已注入 study.js（E2E / 沙箱）时直接
  // 消费冻结契约；否则用内置高频句型子集做本地兜底合并（零外链、零依赖，气泡独立可用）。
  let lastGrammarChunks = []; // 最近一次剖析识别出的复合句型数组（__jptDebug.getLastGrammarChunks 读回）
  const GRAM_CHUNK_FALLBACK = [
    ['に違いない', 'N2', '一定是…（确信推断）'],
    ['わけにはいかない', 'N2', '不能…（受情理限制）'],
    ['ざるを得ない', 'N2', '不得不…'],
    ['てたまらない', 'N2', '…得不得了'],
    ['てしょうがない', 'N2', '…得没办法'],
    ['っこない', 'N2', '绝不会…'],
    ['かねない', 'N2', '很可能…；难免'],
    ['っぱなし', 'N2', '一直…着'],
    ['からには', 'N2', '既然…就'],
    ['にもかかわらず', 'N2', '尽管…'],
    ['わけがない', 'N3', '不可能…'],
    ['ことはない', 'N3', '用不着…'],
    ['おかげで', 'N3', '多亏…'],
    ['せいで', 'N3', '都怪…'],
    ['について', 'N3', '关于…'],
    ['に対して', 'N3', '对于…'],
    ['によって', 'N3', '根据…；由于…'],
    ['に関して', 'N3', '有关…'],
    ['かもしれない', 'N4', '也许…'],
    ['なければならない', 'N4', '必须…'],
    ['たことがある', 'N4', '曾经…过'],
    ['たほうがいい', 'N4', '最好…'],
    ['ようになる', 'N4', '变得…'],
  ]
    .sort((a, b) => b[0].length - a[0].length)
    .map(([pattern, jlpt, meaning]) => ({ pattern, canonical: pattern, jlpt, meaning, category: 'grammar_chunk' }));

  // —— v1.6.8 自定义语法词块动态挂载（Round18 分工C，冻结协议 §2.1 契约2）——
  // jpCustomGrammarChunks（chrome.storage.local，分工A Options 面板维护）→ 挂载
  // globalThis.__JP_CUSTOM_GRAMMAR_CHUNKS__；study.js mergeGrammarChunks 第三参未显式传入
  // 时自动并入（enabled !== false），分词与逐词对照即刻识别自定义句型。
  async function loadCustomGrammarChunks() {
    try {
      const d = await chrome.storage.local.get('jpCustomGrammarChunks');
      const arr = (d && Array.isArray(d.jpCustomGrammarChunks)) ? d.jpCustomGrammarChunks : [];
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      g.__JP_CUSTOM_GRAMMAR_CHUNKS__ = arr;
      return arr;
    } catch (_) {
      return [];
    }
  }
  loadCustomGrammarChunks().catch(function () {});
  try {
    if (chrome.storage && chrome.storage.onChanged && chrome.storage.onChanged.addListener) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'local' || !changes || !('jpCustomGrammarChunks' in changes)) return;
        loadCustomGrammarChunks().catch(function () {});
      });
    }
  } catch (_) {}

  function chunkMergeFn() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      if (g && typeof g.mergeGrammarChunks === 'function') return g.mergeGrammarChunks;
      const u = g && g.__JP_STUDY_UTILS__;
      if (u && typeof u.mergeGrammarChunks === 'function') return u.mergeGrammarChunks;
    } catch (_) {}
    return null;
  }

  // 本地兜底合并（与 mergeGrammarChunks 同算法口径：最长优先 + 区间占位 +
  // ≥2 token 命中或单 token 完整等于句型）
  function localMergeGrammarChunks(tokens) {
    const src = Array.isArray(tokens) ? tokens : [];
    if (!src.length) return src.slice();
    const spans = [];
    let pos = 0;
    for (let i = 0; i < src.length; i++) {
      const s = String((src[i] && (src[i].surface || src[i].word || src[i].term || src[i].w)) || '');
      if (!s) continue;
      spans.push({ start: pos, end: pos + s.length, idx: i });
      pos += s.length;
    }
    let joined = '';
    for (const sp of spans) {
      joined += String(src[sp.idx].surface || src[sp.idx].word || src[sp.idx].term || src[sp.idx].w);
    }
    if (!joined) return src.slice();
    const occupied = [];
    const hits = [];
    for (const p of GRAM_CHUNK_FALLBACK) {
      let from = 0;
      for (;;) {
        const at = joined.indexOf(p.pattern, from);
        if (at < 0) break;
        from = at + 1;
        const end = at + p.pattern.length;
        if (occupied.some(([x, y]) => at < y && x < end)) continue;
        let i0 = -1;
        let i1 = -1;
        for (let k = 0; k < spans.length; k++) {
          if (spans[k].start <= at && at < spans[k].end) i0 = k;
          if (spans[k].start < end && end <= spans[k].end) i1 = k;
        }
        if (i0 < 0 || i1 < i0) continue;
        const tokCount = i1 - i0 + 1;
        const singleExact = tokCount === 1 && joined.slice(spans[i0].start, spans[i0].end) === p.pattern;
        if (tokCount < 2 && !singleExact) continue;
        occupied.push([at, end]);
        hits.push({ at, end, i0, i1, pattern: p });
      }
    }
    if (!hits.length) return src.slice();
    hits.sort((a, b) => a.at - b.at);
    const out = [];
    let spanIdx = 0;
    let hitIdx = 0;
    for (let i = 0; i < src.length; i++) {
      const sp = (spanIdx < spans.length && spans[spanIdx].idx === i) ? spans[spanIdx] : null;
      if (!sp) { out.push(src[i]); continue; }
      const hit = (hitIdx < hits.length && hits[hitIdx].i0 === spanIdx) ? hits[hitIdx] : null;
      if (!hit) { out.push(src[i]); spanIdx += 1; continue; }
      const sliced = src.slice(spans[hit.i0].idx, spans[hit.i1].idx + 1);
      const surface = joined.slice(hit.at, hit.end);
      out.push({
        surface,
        word: hit.pattern.canonical || surface,
        reading: sliced.map((x) => String((x && (x.reading || x.kana || x.k)) || '')).filter(Boolean).join(''),
        pos: '連語・文型',
        jlpt: hit.pattern.jlpt,
        meaning: hit.pattern.meaning,
        isGrammarChunk: true,
        chunkPattern: hit.pattern.pattern,
        constituentTokens: sliced,
      });
      i += spans[hit.i1].idx - i;
      spanIdx = hit.i1 + 1;
      hitIdx += 1;
    }
    return out;
  }

  function mergeSegTokens(tokens) {
    const fn = chunkMergeFn();
    if (fn) {
      try {
        const r = fn(Array.isArray(tokens) ? tokens : [], '');
        if (Array.isArray(r)) return r;
      } catch (_) { /* 落本地兜底 */ }
    }
    try {
      const r2 = localMergeGrammarChunks(tokens);
      if (Array.isArray(r2)) return r2;
    } catch (_) {}
    return Array.isArray(tokens) ? tokens.slice() : [];
  }

  // —— v1.6.8 长难句主从从句嵌套树（Round18 分工C，冻结协议 §2.3 契约5 消费端）——
  // 上下文已注入 study.js（E2E/沙箱）时直调 buildSentenceClauseTree 契约；否则用内置
  // SYN_MARKERS 走同口径本地兜底（三级嵌套启发式一致，气泡离线独立可用）。
  let lastClauseTree = null; // 最近一次生成的从句树对象（__jptDebug.getLastClauseTree 读回）

  function clauseTreeFn() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      if (g && typeof g.buildSentenceClauseTree === 'function') return g.buildSentenceClauseTree;
      const u = g && g.__JP_STUDY_UTILS__;
      if (u && typeof u.buildSentenceClauseTree === 'function') return u.buildSentenceClauseTree;
    } catch (_) {}
    return null;
  }

  const CLAUSE_TREE_ROLE_LABEL = {
    main: '主句核心',
    conditional: '条件从句',
    causal: '原因从句',
    concessive: '让步从句',
    adversative: '转折从句',
    coordinate: '并列/中顿',
    temporal: '修饰从句',
    relative: '修饰从句',
    quotative: '修饰从句',
  };
  const CLAUSE_TREE_NEST_ROLES = ['temporal', 'relative', 'quotative'];

  // v1.8.0 内置句型词块保护区与新闻标题「体言止め」识别（study.js ESM 未注入真实网页时独立生效）
  const PROTECTED_CLAUSE_CHUNKS = [
    'にほかならない', '他ならない', 'ほかならない', 'なければならない', 'なければいけない',
    'なくてはならない', 'わけにはいかない', 'ざるを得ない', 'にはあたらない', 'にもかかわらず',
    'かもしれない', 'に違いない', 'にちがいない', 'たほうがいい', 'たことがある',
    'ことはない', 'わけがない', 'かねない', 'からには', 'てたまらない', 'てしょうがない',
    'ないことはない', 'ないではいられない', 'ずにはいられない',
  ];

  function computeProtectedSpans(text) {
    const s = String(text || '');
    const pool = PROTECTED_CLAUSE_CHUNKS.slice();
    try {
      for (let i = 0; i < GRAM_CHUNK_FALLBACK.length; i++) {
        if (GRAM_CHUNK_FALLBACK[i] && GRAM_CHUNK_FALLBACK[i].pattern) pool.push(GRAM_CHUNK_FALLBACK[i].pattern);
      }
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      const custom = g && Array.isArray(g.__JP_CUSTOM_GRAMMAR_CHUNKS__) ? g.__JP_CUSTOM_GRAMMAR_CHUNKS__ : [];
      for (let k = 0; k < custom.length; k++) {
        const c = custom[k];
        if (typeof c === 'string' && c) pool.push(c);
        else if (c && c.enabled !== false && c.pattern) pool.push(String(c.pattern));
      }
    } catch (_) {}
    pool.sort(function (a, b) { return b.length - a.length; });
    const spans = [];
    for (let p = 0; p < pool.length; p++) {
      const pat = pool[p];
      if (!pat || pat.length < 2) continue;
      let from = 0;
      for (;;) {
        const at = s.indexOf(pat, from);
        if (at < 0) break;
        from = at + 1;
        const end = at + pat.length;
        let overlap = false;
        for (let m = 0; m < spans.length; m++) {
          if (at < spans[m].end && spans[m].start < end) { overlap = true; break; }
        }
        if (!overlap) spans.push({ start: at, end: end, pattern: pat });
      }
    }
    return spans;
  }

  function isMarkerProtected(spans, start, end) {
    for (let i = 0; i < spans.length; i++) {
      const sp = spans[i];
      if (sp.start <= start && end <= sp.end && (sp.end - sp.start) > (end - start)) return true;
    }
    return false;
  }

  // 新闻标题「体言止め」判定：句末以 2 字以上纯汉字词/片假名词或典型政经体言结尾（且无平假名活用尾/助动词）
  const TAIGENDOME_TAIL_RE = /(?:[一-龯々〆ヶ]{2,}|[ァ-ヴー]{2,})(?:へ|か)?$/;
  const VERBAL_TAIL_RE = /(?:ます|ました|ません|です|でした|だ|である|だった|ない|なかった|たい|れる|られる|せる|させる|ている|てある|ておく|いく|くる|する|した|いる|いた|ある|あった|なる|なった|しい|かった)$/;
  function detectTaigendome(mainClauseText) {
    const clean = String(mainClauseText || '').replace(/[。．！？!?”』）)\s]+$/, '').trim();
    if (clean.length < 2) return false;
    if (VERBAL_TAIL_RE.test(clean)) return false;
    return TAIGENDOME_TAIL_RE.test(clean);
  }

  // 本地兜底建树（study.js 契约缺席时）：句型保护区豁免 + 新闻正式连词 + 体言止め识别
  function localClauseTree(text) {
    const s = String(text || '').trim();
    const root = { id: 'clause_root', text: s, role: '主句核心', particle: '', depth: 0, children: [] };
    if (!s) return { sentence: '', maxDepth: 0, root, flatClauses: [], taigendome: false };
    const cleanText = (t) => String(t || '').replace(/^[、，。．！？\s]+/, '').replace(/[、，。．！？\s]+$/, '').trim();
    const protectedSpans = computeProtectedSpans(s);
    const cuts = [];
    let i = 0;
    while (i < s.length) {
      let best = null;
      for (const mk of SYN_MARKERS) {
        if (!s.startsWith(mk.m, i)) continue;
        const mEnd = i + mk.m.length;
        if (isMarkerProtected(protectedSpans, i, mEnd)) continue;
        if (mk.m === 'し') {
          const nx = s.charAt(mEnd);
          if (!(nx === '' || nx === '、' || nx === '，' || nx === '。' || nx === '！' || nx === '？' || nx === 'な')) continue;
        }
        if (mk.m === 'ず') {
          const nxz = s.charAt(mEnd);
          if (!(nxz === '、' || nxz === '，')) continue;
        }
        if (!best || mk.m.length > best.m.length) best = mk;
      }
      if (best) {
        let cutEnd = i + best.m.length;
        const tailCh = s.charAt(cutEnd);
        if (tailCh === 'は' || tailCh === 'も') cutEnd += 1;
        cuts.push({ end: cutEnd, role: best.role, marker: best.m });
        i = cutEnd;
      } else {
        i += 1;
      }
    }
    if (!cuts.length && s.indexOf('、') >= 0) {
      const parts = s.split('、');
      let pos = 0;
      for (let k = 0; k < parts.length; k++) {
        if (k < parts.length - 1 && parts[k]) {
          cuts.push({ end: pos + parts[k].length, role: 'coordinate', marker: '、' });
        }
        pos += parts[k].length + 1;
      }
    }
    const segs = [];
    let prevEnd = 0;
    for (const c of cuts) {
      const seg = s.slice(prevEnd, c.end);
      prevEnd = c.end;
      if (seg) segs.push({ text: seg, role: c.role, marker: c.marker });
    }
    const mainText = cleanText(s.slice(prevEnd)) || cleanText(s);
    if (mainText) segs.push({ text: mainText, role: 'main', marker: '' });
    const taigendome = detectTaigendome(mainText);
    let seq = 0;
    const mkNode = (seg, depth) => {
      seq += 1;
      return {
        id: 'clause_' + seq,
        text: cleanText(seg.text),
        role: CLAUSE_TREE_ROLE_LABEL[seg.role] || '修饰从句',
        particle: String(seg.marker || ''),
        depth,
        children: [],
      };
    };
    let mainIdx = -1;
    for (let k = segs.length - 1; k >= 0; k--) {
      if (segs[k].role === 'main') { mainIdx = k; break; }
    }
    if (mainIdx >= 0) root.text = mainText || s;
    root.taigendome = taigendome;
    const nodes = segs
      .map((seg, k) => ({ seg, isMain: k === mainIdx }))
      .filter((x) => !x.isMain)
      .map((x) => ({ seg: x.seg, node: mkNode(x.seg, 1) }));
    for (let k = 0; k < nodes.length; k++) {
      const cur = nodes[k];
      if (CLAUSE_TREE_NEST_ROLES.indexOf(cur.seg.role) >= 0 && k + 1 < nodes.length) {
        cur.node.depth = 2;
        nodes[k + 1].node.children.push(cur.node);
      } else {
        root.children.push(cur.node);
      }
    }
    const normalize = (node, depth) => {
      node.depth = Math.min(depth, 2);
      for (const ch of node.children) normalize(ch, node.depth + 1);
    };
    normalize(root, 0);
    const flatClauses = [];
    const walk = (node) => {
      flatClauses.push({ id: node.id, text: node.text, role: node.role, particle: node.particle, depth: node.depth });
      for (const ch of node.children) walk(ch);
    };
    walk(root);
    let maxDepth = 0;
    for (const f of flatClauses) maxDepth = Math.max(maxDepth, f.depth);
    return { sentence: s, maxDepth, root, flatClauses, taigendome };
  }

  function buildClauseTreeFor(sent) {
    const fn = clauseTreeFn();
    let tree = null;
    try { tree = fn ? fn(sent, []) : localClauseTree(sent); } catch (_) { tree = null; }
    return tree;
  }

  const CLAUSE_TREE_ROLE_COLOR = {
    '主句核心': '#2563eb',
    '原因从句': '#b45309',
    '条件从句': '#0f766e',
    '让步从句': '#9d174d',
    '转折从句': '#7c2d12',
    '并列/中顿': '#4d7c0f',
    '修饰从句': '#6d28d9',
  };

  // 从句树 → 嵌套胶囊 HTML：角色标签 .jpt-clause-role + 层级缩进 .jpt-clause-depth-0/1/2
  // + 主句核心高亮（.jpt-clause-main）；children 递归嵌套在父节点胶囊内。
  function clauseTreeHtml(tree) {
    if (!tree || !tree.root) return '';
    const parts = [];
    const walk = (node) => {
      if (!node) return;
      const depth = Math.max(0, Math.min(2, node.depth || 0));
      const color = CLAUSE_TREE_ROLE_COLOR[node.role] || '#6b7280';
      const isMain = node.role === '主句核心';
      let h = '<div class="jpt-clause-node jpt-clause-depth-' + depth + (isMain ? ' jpt-clause-main' : '') + '">' +
        '<span class="jpt-clause-role" style="background:' + color + '">' + escapeHtml(String(node.role || '')) + '</span>';
      if (node.particle) h += '<span class="jpt-clause-marker">' + escapeHtml(String(node.particle)) + '</span>';
      h += '<span class="jpt-clause-text">' + escapeHtml(String(node.text || '')) + '</span>';
      parts.push(h);
      for (const ch of (node.children || [])) walk(ch);
      parts.push('</div>');
    };
    walk(tree.root);
    const subN = Math.max(0, (tree.flatClauses || []).length - 1);
    return '<div class="jpt-clause-tree" data-maxdepth="' + Number(tree.maxDepth || 0) + '">' +
      '<p class="jpt-clause-tree-title">🌳 主从从句树（' + subN + ' 从句 · 嵌套深度 ' + Number(tree.maxDepth || 0) + '）</p>' +
      parts.join('') + '</div>';
  }

  // 逐词对照行渲染：复合句型词块（isGrammarChunk）渲染整块胶囊 + [文型·N] 徽标 +
  // 释义/子词素 title（悬停）与 data-*（点击展开）；普通 token 保持 1.3.2 既有口径逐字不变。
  function segRowsHtml(tokens) {
    return (Array.isArray(tokens) ? tokens : [])
      .filter((t) => t && (t.isGrammarChunk || t.m))
      .map((t) => {
        if (t.isGrammarChunk) {
          const word = String(t.word || t.surface || '');
          const cons = (Array.isArray(t.constituentTokens) ? t.constituentTokens : [])
            .map((c) => String((c && (c.w || c.surface || c.word)) || ''))
            .filter(Boolean).join(' / ');
          return '<p class="jp-seg-row jp-grammar-chunk-row" data-gramchunk="1">' +
            '<span class="jp-seg-w jpt-grammar-chunk" data-act="gramchunk" data-word="' + escapeHtml(word) + '"' +
            ' data-meaning="' + escapeHtml(String(t.meaning || '')) + '" data-cons="' + escapeHtml(cons) + '"' +
            ' title="句型释义：' + escapeHtml(String(t.meaning || '')) + ' · 子词素：' + escapeHtml(cons) + '">' +
            escapeHtml(String(t.surface || word)) + '</span>' +
            '<span class="jp-gram-chunk-badge">[文型·' + escapeHtml(String(t.jlpt || '')) + ']</span>' +
            '<span class="jp-seg-k">' + escapeHtml(String(t.reading || '')) + '</span>' +
            '<span class="jp-seg-m">' + escapeHtml(String(t.meaning || '复合句型')) + '</span></p>';
        }
        // 逐词可点击（1.3.2）：点词直接跳词条卡（既有口径零改动）
        const link = looksJapanese(t.w)
          ? ' jp-seg-link" data-act="segword" data-word="' + escapeHtml(t.w) + '"'
          : '';
        return `<p class="jp-seg-row"><span class="jp-seg-w${link}">${escapeHtml(t.w)}</span><span class="jp-seg-k">${escapeHtml(t.kana)}</span><span class="jp-seg-m">${escapeHtml(t.m)}</span></p>`;
      })
      .join('');
  }

  // —— 逐词对照 ——
  async function toggleSeg() {
    const listEl = shadow && shadow.getElementById('jp-seg-list');
    if (!listEl || !current) return;
    if (listEl.style.display !== 'none') {
      listEl.style.display = 'none';
      return;
    }
    if (!current.segTokens) {
      try {
        const res = await chrome.runtime.sendMessage({ type: 'SEGMENT_SENTENCE', text: current.sentence || current.head });
        current.segTokens = (res && res.tokens) || [];
      } catch (_) {
        current.segTokens = [];
      }
    }
    // v1.6.7：复合句型词块融合——SW 端已带 isGrammarChunk 的沿用，零散 token 由
    // mergeGrammarChunks（或内置兜底）二次聚合为整块句型
    current.segTokens = mergeSegTokens(current.segTokens);
    const chunkTokens = current.segTokens.filter((t) => t && t.isGrammarChunk);
    if (chunkTokens.length) lastGrammarChunks = chunkTokens;
    const rows = segRowsHtml(current.segTokens);
    listEl.innerHTML = rows || '<p class="jp-seg-row">（无逐词结果）</p>';
    listEl.style.display = 'block';
    repositionBubble(); // 逐词对照撑高气泡后重定位（1.3.0）
  }

  // —— v1.6.4「🌿 语法剖析」轻量句法拆解（气泡整句卡折叠面板）——
  // 与分工C src/lib/study.js 的 dissectJapaneseSentence 各司其职：这里是 content
  // 端零依赖轻量版（从句分界 + 格助词骨架，服务于气泡秒开展示），不做深度句法树。
  // 纯函数：经 __jptDebug.syntax 暴露给 test/test-video-adapter.mjs 沙箱断言。
  const SYN_MARKERS = [
    { m: 'にもかかわらず', role: 'concessive' },
    { m: 'とした上で', role: 'coordinate' },
    { m: 'としたうえで', role: 'coordinate' },
    { m: 'をめぐって', role: 'quotative' },
    { m: 'をめぐり', role: 'quotative' },
    { m: 'に伴って', role: 'causal' },
    { m: 'に伴い', role: 'causal' },
    { m: 'を受けて', role: 'causal' },
    { m: 'を受け', role: 'causal' },
    { m: 'に対して', role: 'concessive' },
    { m: 'に対し', role: 'concessive' },
    { m: 'について', role: 'quotative' },
    { m: 'けれども', role: 'concessive' },
    { m: 'ものの', role: 'concessive' },
    { m: 'ながら', role: 'temporal' },
    { m: 'という', role: 'quotative' },
    { m: 'おかげで', role: 'causal' },
    { m: 'せいで', role: 'causal' },
    { m: 'ために', role: 'causal' },
    { m: 'うちに', role: 'temporal' },
    { m: 'あとで', role: 'temporal' },
    { m: '後で', role: 'temporal' },
    { m: 'まえに', role: 'temporal' },
    { m: '前に', role: 'temporal' },
    { m: 'けれど', role: 'concessive' },
    { m: 'けど', role: 'concessive' },
    { m: 'とき', role: 'temporal' },
    { m: 'ため', role: 'causal' },
    { m: 'たら', role: 'conditional' },
    { m: 'れば', role: 'conditional' },
    { m: 'なら', role: 'conditional' },
    { m: 'ても', role: 'concessive' },
    { m: 'でも', role: 'concessive' },
    { m: 'のに', role: 'concessive' },
    { m: 'ので', role: 'causal' },
    { m: 'から', role: 'causal' },
    { m: 'つつ', role: 'temporal' },
    { m: 'ずに', role: 'coordinate' },
    { m: 'たり', role: 'coordinate' },
    { m: 'し', role: 'coordinate' },
  ];
  const SYN_ROLE_LABEL = {
    main: '主句骨架',
    relative: '连体修饰',
    conditional: '条件从句',
    causal: '原因从句',
    concessive: '逆接让步',
    temporal: '时间从句',
    quotative: '引用从句',
    coordinate: '并列从句',
  };
  // 格助词捕获排除助词字符本身（防「彼は本を读」把 を 的表面形捕成「彼は本」）
  const SYN_CASE_PAT = [
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)は/g, particle: 'は', role: 'topic', label: '主题' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)が/g, particle: 'が', role: 'subject', label: '主语' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)を/g, particle: 'を', role: 'object', label: '宾语' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)に/g, particle: 'に', role: 'indirect', label: '对象' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)へ/g, particle: 'へ', role: 'indirect', label: '方向' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)で/g, particle: 'で', role: 'means', label: '手段' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)から/g, particle: 'から', role: 'time_place', label: '起点' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)まで/g, particle: 'まで', role: 'time_place', label: '终点' },
    { re: /([^、。！？\s「」はがをにへでとの]{1,8}?)の(?![ゃゅょ])/g, particle: 'の', role: 'modifier', label: '定语' },
  ];

  // 纯函数：句子 → { sentence, complexity, clauses[], skeleton, grammarBadges[] }
  function buildBubbleSyntaxTree(sentence, tokens, grammarHits) {
    const out = {
      sentence: String(sentence || ''),
      complexity: 'simple',
      clauses: [],
      skeleton: { topic: null, subject: null, object: null, predicate: null },
      grammarBadges: [],
    };
    let s = String(sentence || '').trim();
    if (!s) return out;
    // tokens 可选：提供时以 token 表面形拼接文本（活用还原 base 精确对齐标记词）
    const toks = Array.isArray(tokens) ? tokens.filter(function (t) { return t && (t.surface || t.w); }) : [];
    if (toks.length) s = toks.map(function (t) { return String(t.surface || t.w); }).join('');

    // 1) 从句分界：句型词块保护区豁免 + token 边界精确命中 + 字符串兜底扫描
    const protectedSpans = computeProtectedSpans(s);
    const hits = [];
    let pos = 0;
    for (let i = 0; i < toks.length; i++) {
      const surf = String(toks[i].surface || toks[i].w || '');
      const base = String(toks[i].base || toks[i].w || '');
      for (let k = 0; k < SYN_MARKERS.length; k++) {
        if ((surf === SYN_MARKERS[k].m || base === SYN_MARKERS[k].m) && surf.length) {
          if (!isMarkerProtected(protectedSpans, pos, pos + surf.length)) {
            hits.push({ idx: pos, end: pos + surf.length, m: SYN_MARKERS[k].m, role: SYN_MARKERS[k].role });
          }
          break;
        }
      }
      pos += surf.length;
    }
    const overlaps = function (idx, end) {
      for (let i = 0; i < hits.length; i++) {
        if (idx < hits[i].end && hits[i].idx < end) return true;
      }
      return false;
    };
    for (let k = 0; k < SYN_MARKERS.length; k++) {
      const mk = SYN_MARKERS[k];
      let idx = 0;
      while ((idx = s.indexOf(mk.m, idx)) >= 0) {
        const end = idx + mk.m.length;
        let ok = !overlaps(idx, end) && !isMarkerProtected(protectedSpans, idx, end);
        if (ok && mk.m === 'し') { // 单字 し 仅作并列边界：须紧跟顿号/句尾/な，防「した」误切
          const nx = s.charAt(end);
          ok = nx === '' || nx === '、' || nx === '，' || nx === '。' || nx === '！' || nx === '？' || nx === 'な';
        }
        if (ok) hits.push({ idx: idx, end: end, m: mk.m, role: mk.role });
        idx = end;
      }
    }
    hits.sort(function (a, b) { return a.idx - b.idx || (b.end - b.idx) - (a.end - a.idx); });
    // 包含/重叠去重（けれども 胜 けれど）
    const kept = [];
    for (let i = 0; i < hits.length; i++) {
      let dup = false;
      for (let j = 0; j < kept.length; j++) {
        if (hits[i].idx < kept[j].end && kept[j].idx < hits[i].end) { dup = true; break; }
      }
      if (!dup) kept.push(hits[i]);
    }

    // 2) 切分与角色
    const segs = [];
    let start = 0;
    for (let i = 0; i < kept.length; i++) {
      segs.push({ text: s.slice(start, kept[i].end), marker: kept[i].m, role: kept[i].role });
      start = kept[i].end;
    }
    const rest = s.slice(start);
    if (rest.trim()) segs.push({ text: rest, marker: null, role: null });
    if (!segs.length) segs.push({ text: s, marker: null, role: null });
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const text = seg.text.replace(/^[、，。\s]+/, '').trim();
      let role = seg.role;
      if (!role) role = (i === segs.length - 1) ? 'main' : 'coordinate';
      else if (i === segs.length - 1 && seg.role && segs.length === 1) role = 'main';
      out.clauses.push({
        id: i,
        text: text,
        role: role,
        roleLabel: SYN_ROLE_LABEL[role] || role,
        marker: seg.marker,
        caseRoles: clauseCaseRoles(text),
      });
    }

    // 3) 复杂度：单句 / 并列 / 主从复合
    if (out.clauses.length === 1) out.complexity = 'simple';
    else if (out.clauses.every(function (c) { return c.role === 'main' || c.role === 'coordinate'; })) out.complexity = 'compound';
    else out.complexity = 'complex';

    // 4) 主干：取主句（无主句取末句）的格角色，谓语取主句剥除格成分后的尾部
    const mainC = out.clauses.filter(function (c) { return c.role === 'main'; })[0] || out.clauses[out.clauses.length - 1];
    const pickCase = function (role, preferMain) {
      if (preferMain && mainC) {
        const r = (mainC.caseRoles || []).filter(function (x) { return x.role === role; })[0];
        if (r) return r.surface;
      }
      for (let i = out.clauses.length - 1; i >= 0; i--) {
        const r = (out.clauses[i].caseRoles || []).filter(function (x) { return x.role === role; })[0];
        if (r) return r.surface;
      }
      return null;
    };
    out.skeleton.topic = pickCase('topic', true);
    out.skeleton.subject = pickCase('subject', true);
    out.skeleton.object = pickCase('object', true);
    if (mainC) {
      let pred = mainC.text;
      (mainC.caseRoles || []).forEach(function (r) {
        // 只剥离论元（主题/主语/宾语/定语）——に/で/から 等补语成分留在谓语尾部，
        // 防止「中止になった」的接续に被误当格助词剥掉
        if (r.role === 'topic' || r.role === 'subject' || r.role === 'object' || r.role === 'modifier') {
          pred = pred.replace(r.surface + r.particle, '');
        }
      });
      if (mainC.marker) pred = pred.replace(mainC.marker, '');
      pred = pred.replace(/^[、，。！？\s]+/, '').replace(/[。！？]+$/, '').trim();
      out.skeleton.predicate = pred || mainC.text.slice(-8);
      out.taigendome = detectTaigendome(mainC.text);
    }

    // 5) 句型徽标（grammarHits 键名宽容：pattern/n/name · meaning/m/mean · level/lv）
    const gh = Array.isArray(grammarHits) ? grammarHits : [];
    const seenPat = new Set();
    for (let i = 0; i < gh.length && out.grammarBadges.length < 8; i++) {
      const g = gh[i] || {};
      const pat = String(g.pattern || g.n || g.name || '').trim();
      if (!pat || seenPat.has(pat)) continue;
      seenPat.add(pat);
      out.grammarBadges.push({
        pattern: pat,
        meaning: String(g.meaning || g.m || g.mean || ''),
        level: String(g.level || g.lv || ''),
      });
    }
    return out;
  }

  // 子句内格助词角色提取：は→主题 / が→主语 / を→宾语 / に·へ→对象 / で→手段 / から·まで→起止 / の→定语
  // 捕获组排除助词字符（彼は本を → を 的表面形是 本 而非 彼は本；惰性量词只会扩展不会换锚点）
  function clauseCaseRoles(text) {
    const out = [];
    const seen = new Set();
    for (let i = 0; i < SYN_CASE_PAT.length; i++) {
      const p = SYN_CASE_PAT[i];
      const re = new RegExp(p.re.source, 'g');
      let m;
      while ((m = re.exec(text)) && out.length < 8) {
        let surface = m[1] || '';
        // 表面形去掉误吞的其他助词尾巴（ここで→は 命中 → ここ）
        while (surface.length > 1 && /^[はがをにへでとの]$/.test(surface.slice(-1))) surface = surface.slice(0, -1);
        if (!surface || /^[、，。！？\s]+$/.test(surface)) continue;
        const key = surface + '|' + p.particle;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ surface: surface, particle: p.particle, role: p.role, label: p.label });
      }
    }
    return out;
  }

  // 语法剖析树 HTML（全部经 escapeHtml，安全注入 shadow DOM）
  const SYN_ROLE_COLOR = {
    main: '#4f46e5',
    causal: '#d97706',
    conditional: '#0d9488',
    concessive: '#dc2626',
    temporal: '#2563eb',
    quotative: '#9333ea',
    coordinate: '#6b7280',
    relative: '#7c3aed',
  };
  function syntaxTreeHtml(tree) {
    if (!tree || !tree.clauses || !tree.clauses.length) return '<p class="jp-syn-cx">（无可剖析内容）</p>';
    const cxLabel = { simple: '单句', compound: '并列句', complex: '主从复合长难句' }[tree.complexity] || tree.complexity;
    let html = '<p class="jp-syn-cx">句式：<b>' + escapeHtml(cxLabel) + '</b>';
    if (tree.clauses.length > 1) html += ' · ' + tree.clauses.length + ' 个子句';
    if (tree.taigendome) html += '<span class="jpt-clause-taigendome">体言止め·标题省略</span>';
    html += '</p><div class="jp-syn-clauses">';
    for (let i = 0; i < tree.clauses.length; i++) {
      const c = tree.clauses[i];
      const color = SYN_ROLE_COLOR[c.role] || '#6b7280';
      html += '<p class="jp-syn-clause"><span class="jp-syn-role" style="background:' + color + '">' +
        escapeHtml(c.roleLabel) + '</span>' + escapeHtml(c.text);
      if (c.marker) html += '<span class="jp-syn-marker">（' + escapeHtml(c.marker) + '）</span>';
      const cr = c.caseRoles || [];
      for (let k = 0; k < cr.length; k++) {
        html += '<span class="jp-syn-case">[' + escapeHtml(cr[k].label) + ':' + escapeHtml(cr[k].particle) + '] ' +
          escapeHtml(cr[k].surface) + '</span>';
      }
      html += '</p>';
    }
    html += '</div>';
    const sk = tree.skeleton || {};
    const skParts = [];
    if (sk.topic) skParts.push('主题 ' + sk.topic);
    if (sk.subject) skParts.push('主语 ' + sk.subject);
    if (sk.object) skParts.push('宾语 ' + sk.object);
    if (sk.predicate) skParts.push('谓语 ' + sk.predicate);
    if (skParts.length) html += '<p class="jp-syn-skel">主干：' + escapeHtml(skParts.join(' · ')) + '</p>';
    const gb = tree.grammarBadges || [];
    if (gb.length) {
      html += '<p class="jp-syn-gram">' + gb.map(function (g) {
        return '<span class="jp-syn-gbadge">' + escapeHtml((g.level ? g.level + ' ' : '') + g.pattern) + '</span>';
      }).join('') + '</p>';
    }
    return html;
  }

  // —— v1.6.5 口语省略格虚线徽标（分工C dissectJapaneseSentence 冻结契约消费端）——
  // 上下文已加载 dissectJapaneseSentence（globalThis）时直接调用；否则回退内置轻量解析。
  // C 契约 clause.type → 气泡既有主从句色板映射（label 优先用 C 侧自带文案）
  const DISSECT_ROLE_MAP = {
    main: { label: '主句骨架', color: SYN_ROLE_COLOR.main },
    reason: { label: '原因从句', color: SYN_ROLE_COLOR.causal },
    condition: { label: '条件从句', color: SYN_ROLE_COLOR.conditional },
    concession: { label: '逆接从句', color: SYN_ROLE_COLOR.concessive },
    time: { label: '时间从句', color: SYN_ROLE_COLOR.temporal },
    quote: { label: '引用从句', color: SYN_ROLE_COLOR.quotative },
    parallel: { label: '并列从句', color: SYN_ROLE_COLOR.coordinate },
  };

  function currentDissectFn() {
    try {
      const g = typeof globalThis !== 'undefined' ? globalThis : window;
      if (g && typeof g.dissectJapaneseSentence === 'function') return g.dissectJapaneseSentence;
    } catch (_) {}
    return null;
  }

  // dissectResult.particles → 标准化徽标数组（供渲染与单测断言；omitted 项 cssClass 固定含
  // syntax-badge-omitted，与侧栏 formatSyntaxBadgeList 同口径）
  function bubbleBadgeListFromDissect(dissectResult) {
    const out = [];
    const parts = dissectResult && Array.isArray(dissectResult.particles) ? dissectResult.particles : [];
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i] || {};
      const omitted = !!p.omitted;
      const surface = String(p.surface || '');
      const word = String(p.word || '');
      const label = String(p.label || '') || (omitted ? '省略格' : String(p.role || '格'));
      const text = '[' + label + (label.indexOf(':') >= 0 ? '' : ':' + surface) + '] ' + word;
      out.push({
        text: text,
        word: word,
        surface: surface,
        role: String(p.role || ''),
        omitted: omitted,
        cssClass: 'jp-syn-case' + (omitted ? ' syntax-badge-omitted' : ' syntax-badge-explicit'),
      });
    }
    return out;
  }

  // dissectResult → 句法微卡 HTML：主从句角色色块 + 格助词徽标（省略格虚线）+ 主干摘要
  function bubbleDissectHtml(dissectResult) {
    const d = dissectResult || {};
    const clauses = Array.isArray(d.clauses) ? d.clauses : [];
    if (!clauses.length) return '<p class="jp-syn-cx">（无可剖析内容）</p>';
    const cxLabel = { simple: '单句', compound: '并列句', complex: '主从复合长难句' }[d.complexity] || d.complexity || '';
    let html = '<p class="jp-syn-cx">句式：<b>' + escapeHtml(cxLabel) + '</b>';
    if (clauses.length > 1) html += ' · ' + clauses.length + ' 个子句';
    html += '</p><div class="jp-syn-clauses">';
    for (let i = 0; i < clauses.length; i++) {
      const c = clauses[i] || {};
      const rl = DISSECT_ROLE_MAP[c.type] || null;
      const roleLabel = String(c.label || (rl && rl.label) || c.type || '');
      const color = (rl && rl.color) || '#6b7280';
      html += '<p class="jp-syn-clause"><span class="jp-syn-role" style="background:' + color + '">' +
        escapeHtml(roleLabel) + '</span>' + escapeHtml(String(c.text || ''));
      const ps = Array.isArray(c.particles) ? c.particles : [];
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k] || {};
        const omitted = !!p.omitted;
        const label = String(p.label || '') || (omitted ? '省略格' : String(p.role || '格'));
        const text = '[' + label + (label.indexOf(':') >= 0 ? '' : ':' + String(p.surface || '')) + '] ' + String(p.word || '');
        html += omitted
          ? '<span class="jp-syn-case syntax-badge-omitted" title="口语省略助词智能推断">' + escapeHtml(text) + '</span>'
          : '<span class="jp-syn-case">' + escapeHtml(text) + '</span>';
      }
      html += '</p>';
    }
    html += '</div>';
    const sk = d.skeleton || {};
    if (sk.summary) {
      html += '<p class="jp-syn-skel">主干：' + escapeHtml(String(sk.summary)) + '</p>';
    } else {
      const skParts = [];
      if (sk.topic) skParts.push('主题 ' + sk.topic);
      if (sk.subject) skParts.push('主语 ' + sk.subject);
      if (sk.object) skParts.push('宾语 ' + sk.object);
      if (sk.predicate) skParts.push('谓语 ' + sk.predicate);
      if (skParts.length) html += '<p class="jp-syn-skel">主干：' + escapeHtml(skParts.join(' · ')) + '</p>';
    }
    if (sk.hasOmittedParticles) html += '<p class="jp-syn-omitted-hint">💡 含口语助词省略推断（虚线徽标为智能补全）</p>';
    return html;
  }

  // 句法微卡 HTML 选源：上下文已加载 dissectJapaneseSentence（分工C 契约）时直接消费
  //（含口语省略格虚线徽标），否则回退内置轻量解析。纯函数，经 __jptDebug.syntax 暴露断言。
  // v1.6.8：句子 ≥2 子句且从句树可用时，追加 .jpt-clause-tree 主从嵌套胶囊视图并记录
  // lastClauseTree（__jptDebug.getLastClauseTree 读回，E2E 深度断言）。
  function syntaxTreeHtmlFor(sent) {
    const s = String(sent || '');
    const dFn = currentDissectFn();
    let dres = null;
    if (dFn) {
      try { dres = dFn(s); } catch (_) { dres = null; }
    }
    const hasClauses = dres && Array.isArray(dres.clauses) && dres.clauses.length > 0;
    let html = hasClauses ? bubbleDissectHtml(dres) : syntaxTreeHtml(buildBubbleSyntaxTree(s, [], []));
    if (hasClauses && dres.clauses.length >= 2) {
      const tree = buildClauseTreeFor(s);
      if (tree && tree.root && Array.isArray(tree.flatClauses) && tree.flatClauses.length >= 2) {
        lastClauseTree = tree;
        html += clauseTreeHtml(tree);
      }
    }
    return html;
  }

  // 折叠开合：点「🌿 句法剖析」展开主从句色块与格关系标签，再点收起
  function toggleSyntaxTree() {
    const treeEl = shadow && shadow.getElementById('jp-syntax-tree');
    if (!treeEl || !current) return;
    if (treeEl.style.display !== 'none') {
      treeEl.style.display = 'none';
      return;
    }
    const sent = current.sentence || current.head || '';
    treeEl.innerHTML = syntaxTreeHtmlFor(sent);
    treeEl.style.display = 'block';
    repositionBubble(); // 展开撑高气泡后重定位（同逐词对照口径）
  }

  /** 从指针事件里识别动作按钮（按钮随渲染重建，委托到气泡容器上） */
  function actionFromEvent(e) {
    const path = e.composedPath ? e.composedPath() : [];
    for (let i = 0; i < path.length; i++) {
      const n = path[i];
      if (n && (n.id === 'jp-save' || n.id === 'jp-mark-known' || n.id === 'jp-audio-save' ||
        n.id === 'jp-mining-card' || n.id === 'jp-news-ai' || n.id === 'jp-copy' ||
        n.id === 'jp-sent' || n.id === 'jp-speak' || n.id === 'jp-retry' ||
        (typeof n.id === 'string' && n.id.indexOf('jp-pick') === 0))) return n.id;
    }
    return null;
  }

  /** data-act 元素（展开义项/原形/汉字/逐词/返回）——渲染态切换类动作 */
  function actFromEvent(e) {
    let n = e.target;
    while (n && n !== bubble) {
      if (n.dataset && n.dataset.act) return n;
      n = n.parentElement;
    }
    return null;
  }

  // —— v1.8.0 气泡「✓ 我认识」（调 BUBBLE_MARK_KNOWN 并即时无损隐藏当前页面对应假名）——
  function hideWordFuriganaInDom(wordsSet, docOverride) {
    const d = docOverride || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.querySelectorAll !== 'function' || !wordsSet || !wordsSet.size) return 0;
    let removed = 0;
    const nk = newsKit();
    const wrapMut = function (fn) {
      return (nk && typeof nk.runWithGlobalSelfMutation === 'function')
        ? nk.runWithGlobalSelfMutation(fn, furi.articleMo)
        : fn();
    };
    wrapMut(function () {
      try {
        const rubies = d.querySelectorAll('ruby[data-jpt-ruby="1"]');
        for (let i = 0; i < rubies.length; i++) {
          const rb = rubies[i];
          const lemma = String(rb.getAttribute('data-lemma') || '');
          const orig = String(rb.getAttribute('data-orig') || '');
          const wordAttr = String(rb.getAttribute('data-word') || '');
          if (wordsSet.has(lemma) || wordsSet.has(orig) || wordsSet.has(wordAttr)) {
            const parent = rb.parentNode;
            const pure = orig || Array.prototype.slice.call(rb.childNodes || [])
              .filter(function (n) { return n && n.nodeType === 3; })
              .map(function (n) { return n.nodeValue || ''; })
              .join('');
            rb.replaceWith(d.createTextNode(pure));
            if (parent && typeof parent.normalize === 'function') parent.normalize();
            removed++;
          }
        }
        const glows = d.querySelectorAll('span[data-jpt-vocab="1"]');
        for (let k = 0; k < glows.length; k++) {
          const sp = glows[k];
          const w2 = String(sp.getAttribute('data-word') || '');
          const l2 = String(sp.getAttribute('data-lemma') || '');
          if (wordsSet.has(w2) || wordsSet.has(l2)) {
            const p2 = sp.parentNode;
            const kids = Array.prototype.slice.call(sp.childNodes || []);
            sp.replaceWith.apply(sp, kids);
            if (p2 && typeof p2.normalize === 'function') p2.normalize();
          }
        }
      } catch (_) {}
    });
    return removed;
  }

  let markKnownBusy = false;
  async function markCurrentWordKnown() {
    if (!current || markKnownBusy) return false;
    const head = String(current.head || '').trim();
    const lemma = String((current.result && current.result.lemma) || head).trim();
    const targetWord = lemma || head;
    if (!targetWord) return false;
    const nextKnown = !current.markedKnown;
    markKnownBusy = true;
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'BUBBLE_MARK_KNOWN',
        word: targetWord,
        known: nextKnown,
      });
      if (res && res.ok !== false) {
        current.markedKnown = nextKnown;
        const btn = shadow && shadow.getElementById('jp-mark-known');
        if (btn) {
          btn.textContent = nextKnown ? '✓ 已标熟词' : '✓ 我认识';
          btn.classList.toggle('jp-known-done', nextKnown);
        }
        if (nextKnown) {
          const matchSet = new Set([targetWord, head].filter(Boolean));
          const hiddenCount = hideWordFuriganaInDom(matchSet);
          setStatus('✓ 已标记为熟词' + (hiddenCount > 0 ? '（本页已隐藏 ' + hiddenCount + ' 处注音）' : ''));
        } else {
          setStatus('已取消熟词标记');
        }
        return true;
      }
      setStatus((res && res.error) || '标记失败', true);
      return false;
    } catch (_) {
      setStatus('标记失败，请重试', true);
      return false;
    } finally {
      markKnownBusy = false;
    }
  }

  // —— v1.8.0 气泡「📰 新闻精讲」（Port jpt-news-ai 流式三段解析 + NEWS_AI_EXPLAIN 兜底）——
  let newsAiBusy = false;
  async function runNewsAiExplain() {
    if (!current || newsAiBusy) return false;
    const box = shadow && shadow.getElementById('jp-news-ai-box');
    if (!box) return false;
    const targetText = String(current.sentence || current.head || '').trim();
    if (!targetText) return false;
    const pageTitle = String(current.title || document.title || '').trim().slice(0, 120);
    newsAiBusy = true;
    box.style.display = 'block';
    box.innerHTML = '<p class="jp-news-ai-title">📰 新闻三段精讲</p><div id="jp-news-ai-body" class="jp-loading">解析中</div>';
    repositionBubble();

    const setBody = function (txt, done) {
      const b = shadow && shadow.getElementById('jp-news-ai-body');
      if (!b) return;
      if (done) b.classList.remove('jp-loading');
      b.textContent = String(txt || '');
      repositionBubble();
    };

    let streamedOk = false;
    if (ctxAlive() && typeof chrome.runtime.connect === 'function') {
      streamedOk = await new Promise(function (resolve) {
        let settled = false;
        let port = null;
        let acc = '';
        try {
          port = chrome.runtime.connect({ name: 'jpt-news-ai' });
        } catch (_) {
          resolve(false);
          return;
        }
        const finish = function (ok) {
          if (settled) return;
          settled = true;
          clearTimeout(guard);
          try { port.disconnect(); } catch (_) {}
          resolve(ok);
        };
        const guard = setTimeout(function () { finish(!!acc); }, 25000);
        port.onMessage.addListener(function (msg) {
          if (!msg || !msg.type) return;
          if ((msg.type === 'delta' || msg.type === 'chunk') && typeof msg.text === 'string') {
            acc = msg.append ? (acc + msg.text) : msg.text;
            if (acc) setBody(acc, false);
          } else if (msg.type === 'done') {
            const finalTxt = String(msg.text || msg.explanation || acc || '');
            if (finalTxt) {
              setBody(finalTxt, true);
              finish(true);
            } else {
              finish(false);
            }
          } else if (msg.type === 'error') {
            finish(false);
          }
        });
        port.onDisconnect.addListener(function () { finish(!!acc); });
        try {
          port.postMessage({
            type: 'explain',
            text: targetText,
            sentence: targetText,
            word: current.mode === 'selection' ? '' : String(current.head || ''),
            pageTitle: pageTitle,
            title: pageTitle,
            url: current.url || location.href,
          });
        } catch (_) { finish(false); }
      });
    }

    if (!streamedOk) {
      try {
        const res = await chrome.runtime.sendMessage({
          type: 'NEWS_AI_EXPLAIN',
          text: targetText,
          sentence: targetText,
          word: current.mode === 'selection' ? '' : String(current.head || ''),
          pageTitle: pageTitle,
          title: pageTitle,
          url: current.url || location.href,
        });
        const exp = res && (res.explanation || res.text || res.result);
        if (res && res.ok !== false && exp) {
          setBody(String(exp), true);
          streamedOk = true;
        } else {
          setBody((res && res.error) || '新闻精讲暂不可用（请确认设置页已开启本机/远程 LLM）', true);
        }
      } catch (_) {
        setBody('新闻精讲请求失败，请检查本机 127.0.0.1:8080 或网络设置', true);
      }
    }
    newsAiBusy = false;
    return streamedOk;
  }

  // —— v1.8.0 气泡「🃏 沉浸制卡」（Alt+M / 按钮：WebP 截图 + 30s 环形缓冲/点播原声 + 高亮句直推 Anki）——
  let miningBusy = false;
  function buildHighlightedSentenceHtml(sentence, surface, lemma) {
    const raw = String(sentence || '').trim();
    if (!raw) return '';
    const escSent = escapeHtml(raw);
    const targets = [String(surface || '').trim(), String(lemma || '').trim()].filter(Boolean);
    for (let i = 0; i < targets.length; i++) {
      const escT = escapeHtml(targets[i]);
      if (escT && escSent.indexOf(escT) >= 0) {
        return escSent.replace(escT, '<b>' + escT + '</b>');
      }
    }
    return escSent;
  }

  async function bubblePushMiningCard() {
    if (!current || miningBusy) return { ok: false, reason: 'BUSY_OR_EMPTY' };
    const btn = shadow && shadow.getElementById('jp-mining-card');
    miningBusy = true;
    if (btn) {
      btn.textContent = '🃏 制卡中…';
      btn.classList.add('jp-mining-busy');
    }
    setStatus('正在抓取媒体与上下文并推送至 Anki…');

    try {
      const r = current.result || {};
      const surface = String(current.head || '').trim();
      const word = String(r.lemma || surface).trim();
      const reading = String(r.kana || '').trim();
      const meaning = String(current.ctxSense || r.meaning || '').trim();
      const pitch = String(r.pitch || '').trim();
      const etymon = String(r.etymon || '').trim();
      const jlpt = r.jlpt ? ('N' + r.jlpt) : '';
      const rawSent = String(current.sentence || (vpIsVideoPage() ? vpCaptionText() : '') || surface).trim();
      const sentenceHtml = buildHighlightedSentenceHtml(rawSent, surface, word);

      let sentenceZh = '';
      const zhDom = shadow && shadow.getElementById('jp-sentence-zh');
      if (zhDom && zhDom.textContent && !zhDom.classList.contains('jp-loading')) {
        sentenceZh = String(zhDom.textContent || '').trim();
      } else if (rawSent && rawSent !== surface) {
        try {
          const trRes = await Promise.race([
            chrome.runtime.sendMessage({ type: 'TRANSLATE_SENTENCE', text: rawSent }).catch(function () { return null; }),
            new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 2500); }),
          ]);
          if (trRes && trRes.text) sentenceZh = String(trRes.text).trim();
        } catch (_) {}
      }

      // 1. 视频画面 WebP 截图（跨域 Tainted Canvas 自动回退 SW captureVisibleTab 裁切）
      let imageDataUrl = '';
      const vKit = videoKit();
      const vEl = vpVideoEl();
      if (vKit && typeof vKit.captureVideoScreenshotWebp === 'function' && vEl) {
        try {
          const shot = await vKit.captureVideoScreenshotWebp(vEl, 640);
          if (shot && shot.ok && shot.dataUrl) imageDataUrl = String(shot.dataUrl);
        } catch (_) {}
      }

      // 2. 原声获取：直播/Offscreen 30s 环形缓冲回溯 WAV 优先 → 点播字幕区间切片兜底（绝不混入 440Hz 假正弦波）
      let audioDataUrl = '';
      let audioDurationMs = 0;
      const cueMeta = current.liveCueMeta || null;
      if (vpIsLivestream() || cueMeta) {
        try {
          const ring = await chrome.runtime.sendMessage({
            type: 'LIVE_RING_SLICE_WAV',
            durationMs: (cueMeta && Number(cueMeta.durationMs)) || 4500,
            sampleStart: cueMeta ? (cueMeta.ringSampleStart != null ? cueMeta.ringSampleStart : cueMeta.sampleStart) : undefined,
            sampleEnd: cueMeta ? (cueMeta.ringSampleEnd != null ? cueMeta.ringSampleEnd : cueMeta.sampleEnd) : undefined,
          });
          if (ring && ring.ok && ring.dataUrl && ring.captureMode !== 'offscreen-synth-fallback') {
            audioDataUrl = String(ring.dataUrl);
            audioDurationMs = Number(ring.durationMs) || 4500;
          }
        } catch (_) {}
      }
      if (!audioDataUrl && vKit && typeof vKit.captureAndPackCurrentSubtitleAudio === 'function' && bubbleAudioAvailable()) {
        try {
          const cap = await vKit.captureAndPackCurrentSubtitleAudio({ word: word, sentence: rawSent });
          if (cap && cap.ok && cap.dataUrl && cap.captureMode !== 'offscreen-synth-fallback') {
            audioDataUrl = String(cap.dataUrl);
            audioDurationMs = Number(cap.durationMs) || 3500;
          }
        } catch (_) {}
      }

      // 3. 同步沉淀本地生词本（有 WAV 大切片时走既有 3MB ADD_VOCAB_WITH_AUDIO 通道，严守 SAVE_AUDIO_CLIP 160KB 配额零回归）
      try {
        if (audioDataUrl) {
          await chrome.runtime.sendMessage({
            type: 'ADD_VOCAB_WITH_AUDIO',
            entry: {
              word: word,
              kana: reading,
              pitch: pitch,
              jlpt: jlpt,
              meaning: meaning,
              sentence: rawSent,
              title: current.title || document.title || '',
              url: current.url || location.href,
              sourceUrl: current.url || location.href,
              sourceTitle: current.title || document.title || '',
              sourceType: vpPlatform(),
              videoTime: ytVideoTimestamp(),
              type: 'word',
            },
            audioWavBase64: audioDataUrl,
            audio: {
              dataUrl: audioDataUrl,
              mimeType: audioDataUrl.indexOf('data:audio/wav') === 0 ? 'audio/wav' : 'audio/webm;codecs=opus',
              durationMs: audioDurationMs || 3500,
              sourceType: vpPlatform(),
            },
          });
        }
      } catch (_) {}

      // 4. 直推 AnkiConnect 富媒体制卡（JP-Mining-v2 / Basic 多语言动态字段兼容）
      let deckName = '';
      let modelName = '';
      try {
        const st = await chrome.storage.local.get(['jpAnkiDeck', 'jpAnkiMiningModel']);
        if (st && st.jpAnkiDeck) deckName = String(st.jpAnkiDeck).trim();
        if (st && st.jpAnkiMiningModel) modelName = String(st.jpAnkiMiningModel).trim();
      } catch (_) {}

      const card = {
        id: 'jpt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
        word: word,
        surface: surface,
        reading: reading,
        kana: reading,
        pitch: pitch,
        jlpt: jlpt,
        meaning: meaning,
        sentence: rawSent,
        sentenceHtml: sentenceHtml,
        sentenceZh: sentenceZh,
        audioDataUrl: audioDataUrl,
        imageDataUrl: imageDataUrl,
        screenshotDataUrl: imageDataUrl,
        etymon: etymon,
        notes: etymon,
        sourceTitle: String(current.title || document.title || '').slice(0, 140),
        sourceUrl: current.url || location.href,
        timestamp: ytVideoTimestamp(),
      };

      const pushRes = await chrome.runtime.sendMessage({
        type: 'ANKI_PUSH_MINING_CARD',
        card: card,
        deckName: deckName || undefined,
        modelName: modelName || undefined,
      });

      if (pushRes && pushRes.ok) {
        if (btn) btn.textContent = '✅ 已推 Anki';
        const tags = [];
        if (imageDataUrl) tags.push('截图');
        if (audioDataUrl) tags.push('原声');
        setStatus('✅ 沉浸卡片已推入 Anki' + (tags.length ? '（含' + tags.join('+') + '）' : ''));
        return { ok: true, noteId: pushRes.noteId, card: card };
      }
      const errCode = (pushRes && (pushRes.code || pushRes.error)) || '';
      if (btn) btn.textContent = '🃏 沉浸制卡';
      if (/CORS|403/i.test(String(errCode))) {
        setStatus('⚠️ AnkiConnect Origin 被拦截，请在设置页复制扩展 Origin 加入 webCorsOriginList', true);
      } else {
        setStatus('⚠️ Anki 推送未完成：' + (errCode || '请确认 Anki 已打开并安装 AnkiConnect(2055492159)'), true);
      }
      return { ok: false, error: errCode };
    } catch (err) {
      if (btn) btn.textContent = '🃏 沉浸制卡';
      setStatus('制卡失败：' + String((err && err.message) || '请检查 Anki 连接'), true);
      return { ok: false, error: 'EXCEPTION' };
    } finally {
      miningBusy = false;
      if (btn) btn.classList.remove('jp-mining-busy');
    }
  }

  function runAction(id) {
    if (!current || !bubble) return;
    if (id === 'jp-save') {
      // 选义项收藏（1.3.0）：多义词先弹义项选择（本句义推荐置顶），长选区/单义项直接存
      const r0 = current.result || {};
      const headText0 = String(current.head || '');
      const isLong0 = current.mode === 'selection' || headText0.length > 30;
      const senseCount = Array.isArray(r0.senses) ? r0.senses.filter(function (s) { return s && Array.isArray(s.terms) && s.terms.length; }).length : 0;
      if (!isLong0 && senseCount > 1) {
        showSensePicker();
      } else {
        saveCurrent(null, shadow.getElementById('jp-save'));
      }
    } else if (id === 'jp-mark-known') {
      markCurrentWordKnown();
    } else if (id === 'jp-news-ai') {
      runNewsAiExplain();
    } else if (id === 'jp-mining-card') {
      bubblePushMiningCard();
    } else if (id.indexOf('jp-pick') === 0) {
      // 义项选择器：ctx=本句义 / all=全部义项 / N=第N条义项
      const r2 = current.result || {};
      let meaning = r2.meaning || '';
      if (id === 'jp-pick-ctx' && current.ctxSense) meaning = current.ctxSense;
      else if (id !== 'jp-pick-all') {
        const idx = parseInt(id.slice(8), 10);
        const s = Array.isArray(r2.senses) ? r2.senses.filter(function (x) { return x && Array.isArray(x.terms) && x.terms.length; })[idx] : null;
        if (s) meaning = s.terms.join('、');
      }
      const picker = shadow.getElementById('jp-picker');
      if (picker) picker.innerHTML = '';
      saveCurrent({ meaning: meaning, forceMeaning: true }, shadow.getElementById('jp-save'));
    } else if (id === 'jp-copy') {
      // 1.6.0：Shift+点击复制 Markdown（词/假名/释义/例句/来源），默认复制行为不变
      if (copyShift) {
        navigator.clipboard.writeText(buildMarkdownCopy()).then(
          () => setStatus('已复制 Markdown'),
          () => setStatus('复制失败', true)
        );
      } else {
        const text = `${current.head} ${(current.result && current.result.meaning) || ''}`.trim();
        navigator.clipboard.writeText(text).then(
          () => setStatus('已复制'),
          () => setStatus('复制失败', true)
        );
      }
    } else if (id === 'jp-sent') {
      if (current.sentence) runSentenceTranslation(current.sentence);
    } else if (id === 'jp-retry') {
      // 失败重试：清掉失败结果重新查询（SW 只缓存成功结果，重试是真重试）
      current.result = null;
      lookupAndShow(current.head, current.sentence || '', current.rect || rectFromSelection(), current.mode || 'word').catch(function () {});
    } else if (id === 'jp-audio-save') {
      // v1.6.5「🎙️ 原声收藏」：第一现场一键截取当前字幕句伴音入库（Alt+V 同链路）
      bubbleCaptureAudioSave();
    } else if (id === 'jp-speak') {
      speakText(current.head, { kana: (current.result && current.result.kana) || '' });
    } else if (id === 'jp-speak-slow') {
      speakText(current.head, { slow: true, kana: (current.result && current.result.kana) || '' });
    }
  }

  // 1.6.0：Shift+点击「复制译文」导出 Markdown——词/假名/释义/例句/来源 五段。
  // 例句取集中例句区前 2 条（{j,z} 与 {jp,zh} 两套键兼容，同 renderExamples 口径）；
  // 来源 = 页面标题（压空白截 120 字）+ 当前 URL，便于回原文复习
  function buildMarkdownCopy() {
    const r = (current && current.result) || {};
    const head = String((current && current.head) || '');
    const lines = [];
    lines.push('**' + head + '**' + (r.kana ? '（' + r.kana + '）' : ''));
    if (r.meaning) lines.push(String(r.meaning));
    const exs = Array.isArray(r.examples) ? r.examples.slice(0, 2) : [];
    for (const ex of exs) {
      const jp = String((ex && (ex.jp || ex.j)) || '');
      const zh = String((ex && (ex.zh || ex.z)) || '');
      if (jp) lines.push('> ' + jp + (zh ? '\n> ' + zh : ''));
    }
    const src = String((current && current.title) || document.title || '')
      .replace(/\s+/g, ' ').trim().slice(0, 120);
    lines.push('—— ' + src + ' ' + ((current && current.url) || location.href));
    return lines.filter(function (x) { return x && String(x).trim(); }).join('\n');
  }

  // 浏览器内置语音合成（TTS）：仅在点击「朗读」时调用，不做自动朗读。日语 ja-JP 嗓音。
  // macOS 自带一批恶搞嗓音（Albert/Bahh/Zarvox…），按字母序常排最前——「沙哑感」的元凶，
  // 因此打分择优：高品质/增强 > Google > 公认自然的标准嗓音（Kyoko/Otoya 等）> 系统默认。
  const TTS_BAD_VOICE = /albert|bad news|good news|bahh|bells|boing|bubbles|cellos|jester|junior|kathy|organ|superstar|trinoids|whisper|wobble|zarvox|fred|ralph|rocko|sandy|shelley|flo|grandma|grandpa|eddy/i;
  function pickTtsVoice() {
    try {
      const voices = speechSynthesis.getVoices().filter((v) => /^ja([-_]|$)/i.test(v.lang));
      if (!voices.length) return null;
      const score = (v) => {
        const n = (v.name || '').toLowerCase();
        let s = 0;
        if (/premium|enhanced/.test(n)) s += 100;
        if (/google/.test(n)) s += 90;
        if (/kyoko|otoya|mizuki|yuri/.test(n)) s += 60;
        if (v.default) s += 20;
        if (TTS_BAD_VOICE.test(n)) s -= 100;
        return s;
      };
      return voices.slice().sort((a, b) => score(b) - score(a))[0] || null;
    } catch (_) {
      return null;
    }
  }
  function ttsActive() {
    return ttsState !== 'idle';
  }
  let ttsVoice = null;
  let ttsState = 'idle'; // idle | playing | paused（自维护状态：Chrome 的 paused/speaking 标志有已知 bug，不可信）
  let ttsGen = 0;        // 朗读代次：每次停止/重开 +1，被取消的旧 utterance 事件不许改动状态
  let lastSpoken = null;
  let lastSpeakClick = 0;
  let swTtsPlaying = false;
  let swTtsEndTimer = 0;

  // 清空朗读队列（同时通知 SW 停止免费神经语音播放，并解除 Chrome 的 paused 残留）
  function ttsStop() {
    ttsGen++;
    if (swTtsEndTimer) { clearTimeout(swTtsEndTimer); swTtsEndTimer = 0; }
    if (swTtsPlaying) {
      swTtsPlaying = false;
      try { if (ctxAlive()) chrome.runtime.sendMessage({ type: 'STOP_TTS' }).catch(function () {}); } catch (_) {}
    }
    try {
      if (typeof speechSynthesis !== 'undefined') {
        if (speechSynthesis.paused) speechSynthesis.resume();
        speechSynthesis.cancel();
      }
    } catch (_) {}
  }

  // 按句子切分（日文句读。！？，超长句再按顿号、二次切分），规避长文本中途掐断
  function splitSpeechChunks(text) {
    const raw = text.match(/[^。！？!?]+[。！？!?]+[”』）)]*\s*|[^。！？!?]+$/g) || [text];
    const chunks = [];
    for (const part of raw) {
      const s = part.trim();
      if (!s) continue;
      if (s.length <= 220) { chunks.push(s); continue; }
      let buf = '';
      for (const piece of s.split(/(?<=[、，])\s*/)) {
        buf = (buf + piece).trim();
        if (buf.length > 160) { chunks.push(buf); buf = ''; }
      }
      if (buf) chunks.push(buf);
    }
    return chunks.length ? chunks : [text];
  }

  function effectiveTtsRate(opts) {
    const base = Math.max(0.5, Math.min(2.0, Number(settings && settings.ttsRate) || 1.0));
    if (opts && typeof opts.rate === 'number' && isFinite(opts.rate)) {
      return Math.max(0.5, Math.min(2.0, opts.rate));
    }
    if (opts && opts.slow) {
      const slowMul = Math.max(0.5, Math.min(0.95, Number(settings && settings.ttsSlowRate) || 0.75));
      return Math.max(0.5, Math.round(base * slowMul * 100) / 100);
    }
    return base;
  }

  function speakNow(text, opts) {
    if (!ttsVoice) ttsVoice = pickTtsVoice();
    let voice = ttsVoice;
    const pref = settings && settings.ttsVoiceName;
    if (pref) {
      const hit = speechSynthesis.getVoices().find((v) => v.name === pref);
      if (hit) voice = hit; // 用户在设置页指定的嗓音优先
    }
    const gen = ttsGen;
    const rate = effectiveTtsRate(opts);
    const chunks = splitSpeechChunks(text);
    let remaining = chunks.length;
    for (const chunk of chunks) {
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || 'ja-JP';
      u.rate = rate;
      u.onend = u.onerror = function () {
        if (gen !== ttsGen || u.__done) return;
        u.__done = true;
        if (--remaining === 0) ttsState = 'idle'; // 全部播完自动回空闲
      };
      speechSynthesis.speak(u);
    }
  }

  function speakText(text, opts) {
    try {
      const o = (opts && typeof opts === 'object') ? opts : {};
      if (paraRead.reading) readParagraphStop(false);
      // 上限约 2000 字符，覆盖整段划选（防失控超长）
      const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 2000);
      if (!clean) return;
      const effRate = effectiveTtsRate(o);
      const isSlow = !!o.slow;
      const speakKey = clean + '@' + effRate;
      const isDouble = Date.now() - lastSpeakClick < 300;
      lastSpeakClick = Date.now();

      const startPlayback = function (target) {
        ttsStop();
        lastSpoken = target;
        ttsState = 'playing';
        const gen = ttsGen;
        const canUseSwTts = ctxAlive() && (settings.ttsEngine || 'auto') !== 'webspeech' &&
          chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function';
        if (canUseSwTts) {
          swTtsPlaying = true;
          chrome.runtime.sendMessage({
            type: 'SPEAK_TTS',
            text: target,
            kana: o.kana || '',
            rate: effRate,
            slow: isSlow,
            engine: settings.ttsEngine || 'auto',
            voiceName: settings.ttsVoiceName || '',
          }).then(function (res) {
            if (gen !== ttsGen) return;
            if (res && res.ok && res.engine) {
              // 估算结束时机自动复位 idle（同时允许随时 STOP_TTS 打断）
              const estMs = Math.max(1200, Math.min(25000, Math.round((target.length * 190) / Math.max(0.5, effRate)) + 600));
              if (swTtsEndTimer) clearTimeout(swTtsEndTimer);
              swTtsEndTimer = setTimeout(function () {
                if (gen === ttsGen) { swTtsPlaying = false; ttsState = 'idle'; }
              }, estMs);
              return;
            }
            swTtsPlaying = false;
            if (typeof speechSynthesis !== 'undefined') speakNow(target, o);
            else ttsState = 'idle';
          }).catch(function () {
            if (gen !== ttsGen) return;
            swTtsPlaying = false;
            if (typeof speechSynthesis !== 'undefined') speakNow(target, o);
            else ttsState = 'idle';
          });
          return;
        }
        if (typeof speechSynthesis === 'undefined') {
          ttsState = 'idle';
          setStatus('当前浏览器不支持发音', true);
          return;
        }
        speakNow(target, o);
      };

      // 慢速按钮或双击：立即从头重读
      if (isSlow || isDouble) {
        startPlayback(clean);
        return;
      }
      // 划选了新内容：停掉旧的直接读新的
      if (speakKey !== lastSpoken && ttsState !== 'idle') {
        startPlayback(clean);
        lastSpoken = speakKey;
        return;
      }
      // 正在走 SW 神经语音时再点一次：停止播放
      if (swTtsPlaying && ttsState === 'playing') {
        ttsStop();
        ttsState = 'idle';
        return;
      }
      // 朗读中 → 暂停（Web Speech 模式）
      if (ttsState === 'playing' && typeof speechSynthesis !== 'undefined') {
        try { speechSynthesis.pause(); } catch (_) {}
        ttsState = 'paused';
        return;
      }
      // 暂停中 → 续读
      if (ttsState === 'paused' && typeof speechSynthesis !== 'undefined') {
        if (!speechSynthesis.speaking && !speechSynthesis.pending && !speechSynthesis.paused) {
          startPlayback(clean);
          lastSpoken = speakKey;
          return;
        }
        try { speechSynthesis.resume(); } catch (_) {}
        ttsState = 'playing';
        return;
      }
      // 空闲 → 开始新朗读
      startPlayback(clean);
      lastSpoken = speakKey;
    } catch (_) {
      // 发音失败静默，不打扰页面
    }
  }

  // 页面加载即预热嗓音列表：getVoices 首次常返回空列表，等 voiceschanged 才齐全；
  // 不预热的话，每个页面第一次点击会落到系统默认的怪嗓音上，第二次才正常。
  try {
    if (typeof speechSynthesis !== 'undefined') {
      pickTtsVoice();
      speechSynthesis.addEventListener('voiceschanged', function () {
        ttsVoice = pickTtsVoice();
      });
    }
  } catch (_) {}

  function wireActionDelegation() {
    if (!bubble) return;
    bubble.addEventListener('click', async (e) => {
      // data-act 元素：展开/收起义项、原形跳转、逐词对照、汉字卡返回
      const actEl = actFromEvent(e);
      if (actEl) {
        e.preventDefault();
        e.stopPropagation();
        const act = actEl.dataset.act;
        if (act === 'expand' || act === 'collapse') {
          if (current) current.showAllSenses = act === 'expand';
          rerenderCurrent();
        } else if (act === 'pos') {
          if (current) current.filterPos = actEl.dataset.pos || '';
          rerenderCurrent();
        } else if (act === 'lemma') {
          const w2 = actEl.dataset.word;
          if (w2 && current) {
            current.showAllSenses = false;
            lookupAndShow(w2, current.sentence || '', current.rect || rectFromSelection(), 'word').catch(function () {});
          }
        } else if (act === 'fsrs-rate') {
          // v1.7.4（分工C）气泡内 FSRS 1-4 快速复习：写回分桶 + 错题同步 + 徽章即时刷新
          applyBubbleFsrsRate(Number(actEl.dataset.rating));
        } else if (act === 'segword') {
          // 逐词对照点词（1.3.2）：以被点词自身的矩形为锚跳词条
          const w2 = actEl.dataset.word;
          if (w2 && looksJapanese(w2)) {
            const rb = actEl.getBoundingClientRect();
            lookupAndShow(w2, (current && current.sentence) || '', {
              left: rb.left, top: rb.top, bottom: rb.bottom, right: rb.right,
              width: rb.width || 24, height: rb.height || 24,
            }, 'word').catch(function () {});
          }
        } else if (act === 'gramchunk') {
          // v1.6.7 复合句型词块点击：展开句型释义与子词素构成（再点收起）
          const row = actEl.closest ? actEl.closest('[data-gramchunk]') : null;
          if (row) {
            const old = row.querySelector('.jp-gram-chunk-detail');
            if (old) old.remove();
            else {
              const d = document.createElement('span');
              d.className = 'jp-gram-chunk-detail';
              d.textContent = '📐 ' + (actEl.dataset.meaning || '复合句型') +
                (actEl.dataset.cons ? ' · 构成：' + actEl.dataset.cons : '');
              row.appendChild(d);
            }
          }
        } else if (act === 'seg') {
          toggleSeg();
        } else if (act === 'syntax') {
          // v1.6.4「🌿 语法剖析」：整句卡展开主从句分层色块与格助词骨架
          toggleSyntaxTree();
        } else if (act === 'deepmenu') {
          // 深查外链下拉：点按钮开合，点其他动作时收起
          const menu = shadow && shadow.getElementById('jp-deep-menu');
          if (menu) menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
        } else if (act === 'gram') {
          // 语法卡开合（1.3.3）：点句型 chip 展开/收起接続・意味・例文卡
          const card = shadow && shadow.getElementById('jp-gram-card');
          const gs = (current && current.result && current.result.grammar) || [];
          const g = gs[Number((actEl.dataset && actEl.dataset.gi) || 0)];
          if (card && g) {
            if (card.style.display === 'none') {
              card.innerHTML =
                `<p class="jp-gram-t">${escapeHtml(g.n)}<span class="jp-badge">${escapeHtml(g.lv)}</span></p>` +
                `<p class="jp-gram-row"><b>接続</b>${escapeHtml(g.c)}</p>` +
                `<p class="jp-gram-row"><b>意味</b>${escapeHtml(g.m)}</p>` +
                (g.j ? `<p class="jp-gram-ex">${escapeHtml(g.j)}<br/>${escapeHtml(g.z)}</p>` : '') +
                ((g.s && g.s !== '无') ? `<p class="jp-gram-row"><b>近义</b>${escapeHtml(g.s)}</p>` : '') +
                (g.x ? `<p class="jp-gram-note">${escapeHtml(g.x)}</p>` : '');
              card.style.display = 'block';
            } else {
              card.style.display = 'none';
            }
          }
        } else if (act === 'syn') {
          // 辨析卡开合（1.3.4）：点「辨 A ⁄ B」chip 展开区别/对比例句/速记
          const card = shadow && shadow.getElementById('jp-syn-card');
          const ss = (current && current.result && current.result.syn) || [];
          const s2 = ss[Number((actEl.dataset && actEl.dataset.si) || 0)];
          if (card && s2) {
            if (card.style.display === 'none') {
              card.innerHTML =
                `<p class="jp-gram-t">${escapeHtml(s2.g.join(' ・ '))}</p>` +
                `<p class="jp-gram-row">${escapeHtml(s2.d)}</p>` +
                s2.x.map(function (e) {
                  return `<p class="jp-gram-ex"><b>${escapeHtml(e.w)}</b> ${escapeHtml(e.j)}<br/>${escapeHtml(e.z)}</p>`;
                }).join('') +
                (s2.t ? `<p class="jp-gram-note">💡 ${escapeHtml(s2.t)}</p>` : '');
              card.style.display = 'block';
            } else {
              card.style.display = 'none';
            }
          }
        } else if (act === 'idiom') {
          // 惯用语卡开合（1.4.1）：表记/读音/释义/字面/例句(可听)/注/收藏
          const card = shadow && shadow.getElementById('jp-idiom-card');
          const ds = (current && current.result && current.result.idiom) || [];
          const d = ds[Number((actEl.dataset && actEl.dataset.ii) || 0)];
          if (card && d) {
            if (card.style.display === 'none') {
              card.innerHTML =
                `<p class="jp-gram-t">${escapeHtml(d.p)}<span class="jp-badge">${escapeHtml(IDIOM_TYPE[d.ty] || '慣用句')}</span></p>` +
                (d.k ? `<p class="jp-gram-row"><b>読み</b>${escapeHtml(d.k)}</p>` : '') +
                `<p class="jp-gram-row"><b>意味</b>${escapeHtml(d.m)}</p>` +
                (d.lit ? `<p class="jp-gram-row"><b>直译</b>${escapeHtml(d.lit)}</p>` : '') +
                (d.ex || []).map(function (e) {
                  return `<p class="jp-gram-ex">${escapeHtml(e.j)} <button class="jp-ex-say" data-act="exsay" data-say="${escapeHtml(e.j)}" title="朗读例句">🔊</button><br/>${escapeHtml(e.z)}</p>`;
                }).join('') +
                (d.note ? `<p class="jp-gram-note">${escapeHtml(d.note)}</p>` : '') +
                `<button class="jp-btn jp-primary" data-act="idiomsave" data-ii="${Number((actEl.dataset && actEl.dataset.ii) || 0)}">★ 收藏惯用语</button>`;
              card.style.display = 'block';
            } else {
              card.style.display = 'none';
            }
          }
        } else if (act === 'idiomsave') {
          // 收藏惯用语（1.4.1）：按词组入生词本，例句作原句（情境记忆），走今日队列复习
          const ds = (current && current.result && current.result.idiom) || [];
          const d = ds[Number((actEl.dataset && actEl.dataset.ii) || 0)];
          if (d && !saving) {
            saving = true;
            const ex0 = (d.ex && d.ex[0]) || {};
            try {
              const res = await chrome.runtime.sendMessage({
                type: 'SAVE_WORD',
                entry: {
                  word: d.p,
                  kana: d.k || '',
                  pos: IDIOM_TYPE[d.ty] || '慣用句',
                  meaning: d.m || '',
                  senses: [],
                  sentence: ex0.j || current.sentence || '',
                  title: current.title || '',
                  url: current.url || '',
                  type: 'word',
                },
              });
              if (res && res.ok) {
                actEl.classList.add('jp-saved');
                actEl.textContent = res.created ? '★ 已藏' : '★ 已更新';
                actEl.disabled = true;
                setStatus(res.created ? '惯用语已加入生词本' : '已更新该惯用语');
              } else {
                setStatus((res && res.error) || '收藏失败', true);
              }
            } catch (e) {
              setStatus(isInvalidContext(e) ? '扩展已更新，请刷新本页（Cmd+R）后再收藏' : '收藏失败，请重试', true);
            } finally {
              saving = false;
            }
          }
        } else if (act === 'xw') {
          // 参见/反义词跳转（1.3.5）：以被点词自身位置为锚查词条
          const w2 = actEl.dataset.word;
          if (w2 && looksJapanese(w2) && current) {
            const rb2 = actEl.getBoundingClientRect();
            lookupAndShow(w2, current.sentence || '', {
              left: rb2.left, top: rb2.top, bottom: rb2.bottom, right: rb2.right,
              width: rb2.width || 24, height: rb2.height || 24,
            }, 'word').catch(function () {});
          }
        } else if (act === 'exsay') {
          // 例句朗读（1.3.5）
          const say = actEl.dataset.say;
          if (say) speakText(say);
        } else if (act === 'back') {
          rerenderCurrent();
        }
        return;
      }
      // 词头汉字点查
      let n = e.target;
      while (n && n !== bubble) {
        if (n.dataset && n.dataset.kj) {
          e.preventDefault();
          e.stopPropagation();
          showKanjiCard(n.dataset.kj);
          return;
        }
        n = n.parentElement;
      }
      const id = actionFromEvent(e);
      if (!id) return;
      e.preventDefault();
      e.stopPropagation();
      if (lastAction && lastAction.id === id) lastAction.done = true;
      copyShift = !!e.shiftKey; // 1.6.0：捕获 jp-copy 的 Shift 修饰（Markdown 复制）
      runAction(id);
    });
    // 兜底：个别站点把气泡按钮的真实 click 吞在页面层
    bubble.addEventListener(
      'pointerdown',
      (e) => {
      if (e.target === bubble) return;
      const id = actionFromEvent(e);
      // 1.6.0：pointerdown 记下 shift，页面吞掉 click 时 pointerup 兜底通道同样能复制 Markdown
      lastAction = id ? { id, t: Date.now(), done: false, shift: !!e.shiftKey } : null;
      },
      true
    );
    bubble.addEventListener(
      'pointerup',
      (e) => {
        if (!lastAction || lastAction.done) return;
        const id = actionFromEvent(e);
        if (!id || id !== lastAction.id) {
          lastAction = null;
          return;
        }
        setTimeout(() => {
          if (!lastAction || lastAction.id !== id || lastAction.done) return;
          lastAction.done = true;
          copyShift = !!lastAction.shift; // 1.6.0：兜底通道同样恢复 Shift 修饰
          runAction(id);
        }, 150);
      },
      true
    );
  }

  // —— 查询 ——

  function ctxAlive() {
    try {
      return !!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id);
    } catch (_) {
      return false;
    }
  }

  function isInvalidContext(e) {
    const msg = String((e && e.message) || e || '');
    return /Extension context invalidated|message port closed|Extension is reloading|Receiving end does not exist/i.test(msg);
  }

  /** SW 不可用时 content 直接请求翻译兜底（两个接口都允许跨域）。
   *  1.4.9：5 秒 AbortController 总时限——LOOKUP 已等 8s，兜底 fetch 不再无限等。 */
  async function webTranslate(text) {
    const q = String(text || '').trim();
    if (!q) return '';
    const ctl = new AbortController();
    const timer = setTimeout(function () { try { ctl.abort(); } catch (_) {} }, 5000);
    try {
      // ① Chrome 词典接口：国内直连可用
      try {
        const res5 = await fetch(
          'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=ja&tl=zh-CN&q=' +
            encodeURIComponent(q.slice(0, 1200)),
          { signal: ctl.signal }
        );
        if (res5.ok) {
          const data5 = await res5.json();
          let out5 = '';
          if (Array.isArray(data5)) {
            for (const item of data5) {
              if (typeof item === 'string') out5 += item;
              else if (Array.isArray(item) && typeof item[0] === 'string') out5 += item[0];
            }
          }
          if (out5) return out5;
        }
      } catch (_) {}
      // ② translate_a/single
      const url =
        'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&dj=1&q=' +
        encodeURIComponent(q.slice(0, 1800));
      const res = await fetch(url, { signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      return (data.sentences || []).map(function (s) { return s.trans || ''; }).join('');
    } finally {
      clearTimeout(timer);
    }
  }

  async function lookupAndShow(head, sentence, rect, mode, opts) {
    try {
      await lookupAndShowInner(head, sentence, rect, mode, opts);
    } catch (e) {
      try {
        const msg = isInvalidContext(e) ? '扩展已更新，请刷新本页（Cmd+R）后再翻译' : '查询失败，请重试';
        if (shadow && shadow.getElementById('jp-status')) {
          setStatus(msg, true);
        } else if (head && rect) {
          renderBubble({
            head,
            sentence: '',
            result: { meaning: msg },
            rect,
            alreadySaved: false,
            mode: mode || 'word',
          });
          setStatus(msg, true);
        }
      } catch (_) {}
    }
  }

  function shouldAutoSpeakWord(word, opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    if (settings.autoSpeakOnSelect === false) return false;
    const w = String(word || '').trim();
    if (!w || !looksJapanese(w)) return false;
    const isSentMode = o.mode === 'selection' || o.isSentenceMode === true;
    if (isSentMode) return false;
    if (w.length > 24) return false;
    // 多句或带句末标点的整句不自动朗读
    if (/[。！？!?]/.test(w.slice(0, -1))) return false;
    return true;
  }

  function scheduleAutoSpeakForLookup(seq, word, kana, mode, trigger) {
    if (autoSpeakHoverTimer) {
      clearTimeout(autoSpeakHoverTimer);
      autoSpeakHoverTimer = 0;
    }
    if (seq === lastAutoSpokenSeq) return false;
    if (!shouldAutoSpeakWord(word, { mode: mode })) return false;
    const isHover = trigger === 'hover';
    const fire = function () {
      if (seq !== lookupSeq || seq === lastAutoSpokenSeq) return;
      if (!current || current.head !== word) return;
      if (!bubble || !bubble.classList.contains('jp-show')) return;
      lastAutoSpokenSeq = seq;
      speakText(word, { kana: kana || '' });
    };
    if (isHover) {
      autoSpeakHoverTimer = setTimeout(function () {
        autoSpeakHoverTimer = 0;
        fire();
      }, 160);
    } else {
      fire();
    }
    return true;
  }

  async function lookupAndShowInner(head, sentence, rect, mode, opts) {
    if (!head || siteDisabled()) return;
    ensureUi();
    const seq = ++lookupSeq;
    const trigger = (opts && opts.trigger) || 'select';
    if (autoSpeakHoverTimer) {
      clearTimeout(autoSpeakHoverTimer);
      autoSpeakHoverTimer = 0;
    }

    const meta = {
      title: (document.querySelector('h1') && document.querySelector('h1').innerText.trim()) || document.title || '',
      url: location.href,
    };

    current = {
      head,
      sentence: sentence || '',
      title: meta.title,
      url: meta.url,
      mode: mode || 'word',
      rect: rect,
      segTokens: null,
      showAllSenses: false,
      result: current && current.head === head && current.result ? current.result : null,
    };

    if (!ctxAlive()) {
      renderBubble({
        head,
        sentence: sentence || '',
        result: { meaning: '' },
        rect,
        alreadySaved: false,
        mode: mode || 'word',
      });
      setStatus('扩展已更新或已重载，请刷新本页后再试', true);
      return;
    }

    renderBubble({
      head,
      sentence: current.sentence,
      result: current.result || { meaning: '' },
      rect,
      alreadySaved: false,
      mode: mode || 'word',
    });

    // 1.5.2（P2-8）：FIND_WORD 800ms 竞速超时先按未收藏渲染（原行为）；真响应若迟到且命中
    // 已收藏，把收藏按钮原地转为已藏态——修复「已收藏词先显示『收藏』、再点变『已更新』」的误导。
    // 迟到监听挂在未竞速的原始 promise 上（竞速超时的 null 不影响它继续等真响应）
    const pFindRaw = chrome.runtime
      .sendMessage({ type: 'FIND_WORD', word: head })
      .catch(function () { return null; });
    const pFind = Promise.race([
      pFindRaw,
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 800); }),
    ]);
    pFindRaw.then(function (late) {
      if (!late || !late.found) return;      // 未收藏 / 请求失败：按钮保持「收藏」不动
      if (seq !== lookupSeq) return;         // 气泡已切词发起新一轮查询：丢弃迟到响应
      if (!current || current.head !== head) return; // 气泡已关闭或已换成别的词：丢弃
      if (current.lastPayload) current.lastPayload.alreadySaved = true; // 重渲染态（展开义项/返回）保持已藏
      const btn = shadow && shadow.getElementById('jp-save');
      if (btn && !btn.classList.contains('jp-saved')) {
        btn.classList.add('jp-saved');
        btn.classList.remove('jp-primary');
        btn.textContent = '★ 已藏';
      }
    });

    const pLook = Promise.race([
      chrome.runtime
        .sendMessage({ type: 'LOOKUP', word: head, sentence: current.sentence || '' })
        .catch(function () { return null; }),
      new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 8000); }),
    ]);

    const results = await Promise.all([pFind, pLook]);
    if (seq !== lookupSeq) return;

    const findRes = results[0];
    const lookRes = results[1];
    const alreadySaved = !!(findRes && findRes.found);
    let result = lookRes;
    if (!result || !result.meaning) {
      // 失败明细：后台各翻译源的具体错误，展示在气泡底部便于自查
      const detail = [];
      if (!result) detail.push('后台查询超时/无响应');
      else if (result.error) detail.push(String(result.error).slice(0, 80));
      else if (Array.isArray(result.errors)) detail.push(...result.errors.filter(Boolean));
      try {
        const zh = await webTranslate(head);
        result = { word: head, meaning: zh || '' };
      } catch (e2) {
        detail.push('网页直连: ' + String((e2 && e2.message) || e2).slice(0, 80));
        result = {
          word: head,
          errors: detail,
          meaning: isInvalidContext(e2) ? '扩展已更新，请刷新本页（Cmd+R）后再翻译' : '查询失败，请检查网络后重试',
        };
      }
      if (result && !result.meaning && detail.length) result.errors = detail;
    }
    current.result = result;
    renderBubble({
      head,
      sentence: current.sentence,
      result,
      rect,
      alreadySaved,
      mode: mode || 'word',
    });
    // v2.0.0：选中/点查/悬停单词后自动发音（长句跳过；Shift+Hover 160ms 防抖；按 lookupSeq 去重）
    scheduleAutoSpeakForLookup(seq, head, (result && result.kana) || '', mode || 'word', trigger);
    // 「本句义」：多义词 + 有句子上下文 + 已开 LLM 时异步触发（不阻塞首答，1.3.0）
    if ((mode || 'word') === 'word' && current.sentence && current.sentence !== head) {
      fetchContextSense(seq, head, current.sentence);
    }
  }

  // 质量模式：本机 LLM 流式整句（SW 端口逐段推送「当前全量前缀」，整体覆盖渲染）。
  // 返回 true = 成功出稿；false = LLM 不可用/失败/超时，调用方回退快速路径。
  function streamSentenceLlm(sentence, zh) {
    return new Promise(function (resolve) {
      let settled = false;
      let port;
      try {
        port = chrome.runtime.connect({ name: 'jpt-sentence' });
      } catch (e) {
        resolve(false);
        return;
      }
      const finish = function (ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { port.disconnect(); } catch (_) {}
        resolve(ok);
      };
      const timer = setTimeout(function () { finish(false); }, 30000);
      port.onMessage.addListener(function (msg) {
        if (!msg || !msg.type) return;
        if (msg.type === 'delta' && typeof msg.text === 'string' && msg.text) {
          zh.classList.remove('jp-loading');
          zh.textContent = msg.text;
        } else if (msg.type === 'done') {
          zh.classList.remove('jp-loading');
          zh.textContent = msg.text || '（无译文）';
          finish(true);
        } else if (msg.type === 'error') {
          finish(false);
        }
      });
      port.onDisconnect.addListener(function () { finish(false); });
      port.postMessage({ type: 'translate', text: sentence });
    });
  }

  // 气泡重定位（1.3.0 / v1.9.0 rAF 节流）：流式输出期间每帧至多测量重排一次，消除布局抖动
  let repositionRaf = 0;
  function repositionBubble() {
    if (!current || !current.rect) return;
    if (typeof requestAnimationFrame === 'function') {
      if (repositionRaf) return;
      repositionRaf = requestAnimationFrame(function () {
        repositionRaf = 0;
        if (current && current.rect) positionBubble(current.rect);
      });
    } else {
      positionBubble(current.rect);
    }
  }

  // v1.9.0：100% 免费零配置体验——未开 LLM 时不再向用户弹出 LLM 推销提示
  async function showCtxHintOnce() {
    return;
  }

  /** 「本句义」LLM 语境消歧（1.3.0）：多义词带句子查询时异步拉取，
   *  LLM 从词典候选义项中挑出本句含义。不阻塞首答、失败静默、SW 端带缓存。 */
  async function fetchContextSense(seq, head, sentence) {
    const r = current && current.result;
    if (!r || !Array.isArray(r.senses) || r.senses.length < 2 || !sentence) return;
    if (!settings.enableLLM) { showCtxHintOnce(seq); return; } // 1.5.3：弱提示口径见 showCtxHintOnce
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'CONTEXT_SENSE',
        word: head,
        sentence: sentence,
        senses: r.senses.map(function (s) { return (s && s.pos ? s.pos + '：' : '') + (s.terms || []).join('、'); }),
      }).catch(function () { return null; });
      if (seq !== lookupSeq || !res || !res.ok || !res.meaning) return;
      if (!current || current.head !== head) return;
      current.ctxSense = res.meaning;
      const box = shadow.querySelector('.jp-senses');
      if (box && !shadow.querySelector('.jp-ctx-sense')) {
        box.insertAdjacentHTML('beforebegin', `<p class="jp-ctx-sense"><b>本句</b>${escapeHtml(res.meaning)}</p>`);
        repositionBubble();
      }
    } catch (_) {}
  }

  async function runSentenceTranslation(sentence) {
    let zh = shadow && shadow.getElementById('jp-sentence-zh');
    if (!zh) return;
    zh.classList.add('jp-loading');
    zh.textContent = '翻译中';
    // 整句引擎 = 质量（设置页）：走本机 LLM 流式；不可用/失败自动回退下面的快速路径
    if (settings.sentenceEngine === 'llm' && settings.enableLLM && ctxAlive() && typeof chrome.runtime.connect === 'function') {
      const ok = await streamSentenceLlm(sentence, zh);
      zh = shadow && shadow.getElementById('jp-sentence-zh'); // 流式期间气泡可能已重渲染
      if (!zh) return;
      if (ok) {
        repositionBubble(); // 流式逐段变高，收尾按原锚点重定位（1.3.0）
        return;
      }
      zh.classList.add('jp-loading');
      zh.textContent = '翻译中';
    }
    try {
      const res = await chrome.runtime.sendMessage({ type: 'TRANSLATE_SENTENCE', text: sentence });
      // 1.4.9：await 期间气泡可能重渲染（展开义项/热更新），旧 zh 引用已游离——重取，
      // 否则译文写进游离节点、气泡永远停在「翻译中」
      zh = shadow && shadow.getElementById('jp-sentence-zh');
      if (!zh) return;
      if (res && res.text) {
        zh.classList.remove('jp-loading');
        zh.textContent = res.text;
        repositionBubble(); // 句译填入后重定位（1.3.0）
        return;
      }
      throw new Error((res && res.error) || 'empty');
    } catch (e) {
      try {
        const text = await webTranslate(sentence);
        zh = shadow && shadow.getElementById('jp-sentence-zh'); // 1.4.9：同上，防游离节点
        if (!zh) return;
        zh.classList.remove('jp-loading');
        zh.textContent = text || '（无译文）';
        repositionBubble(); // 句译填入后重定位（1.3.0）
      } catch (e2) {
        zh = shadow && shadow.getElementById('jp-sentence-zh'); // 1.4.9：同上
        if (!zh) return;
        zh.classList.remove('jp-loading');
        if (isInvalidContext(e) || isInvalidContext(e2)) {
          zh.textContent = '扩展已更新，请刷新本页（Cmd+R）后再翻译';
        } else {
          zh.textContent = '翻译失败，请检查网络';
        }
      }
    }
  }

  // —— 收藏 ——

  /** 收藏选义项（1.3.0）：多义词点 ★ 先弹义项选择，选中即存（本句义优先推荐置顶） */
  function showSensePicker() {
    const holder = shadow.getElementById('jp-picker');
    if (!holder || holder.childElementCount) return;
    const r = (current && current.result) || {};
    const all = Array.isArray(r.senses) ? r.senses.filter(function (s) { return s && Array.isArray(s.terms) && s.terms.length; }) : [];
    const opts = [];
    if (current.ctxSense) opts.push({ id: 'jp-pick-ctx', label: '本句义：' + current.ctxSense, rec: true });
    all.slice(0, 6).forEach(function (s, i) {
      const label = (s.pos ? s.pos + ' · ' : '') + s.terms.join('、');
      opts.push({ id: 'jp-pick-' + i, label: label.length > 46 ? label.slice(0, 46) + '…' : label });
    });
    opts.push({ id: 'jp-pick-all', label: '全部义项（' + String(r.meaning || '').slice(0, 30) + '…）' });
    holder.innerHTML = '<div class="jp-picker">' +
      '<p class="jp-picker-t">收藏哪条义项？</p>' +
      opts.map(function (o) {
        return `<button class="jp-btn jp-pick${o.rec ? ' jp-pick-rec' : ''}" id="${o.id}">${escapeHtml(o.label)}</button>`;
      }).join('') +
      '</div>';
    repositionBubble(); // 选择列表撑高气泡后按原锚点重定位（1.3.0）
  }

  // 从当前选区或指针锚点提取来源上下文（X 推文永久链接 + @handle / 普通网页）
  function resolveCaptureSourceMeta(anchorNode) {
    let url = (current && current.url) || location.href;
    let title = (current && current.title) || document.title || '';
    let sourceType = vpPlatform();
    const nk = newsKit();
    try {
      let el = anchorNode || null;
      if (!el) {
        const sel = window.getSelection();
        if (sel && sel.anchorNode) el = sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement;
      }
      if (!el && current && current.sourceEl) el = current.sourceEl;
      if (!el && document.elementFromPoint && vtLastPointer && (vtLastPointer.x || vtLastPointer.y)) {
        el = document.elementFromPoint(vtLastPointer.x, vtLastPointer.y);
      }
      if (nk && typeof nk.isXSite === 'function' && nk.isXSite(location.href)) {
        sourceType = 'x';
        if (el && typeof nk.extractXTweetContext === 'function') {
          const xctx = nk.extractXTweetContext(el, url, title);
          if (xctx && xctx.isX) {
            if (xctx.url) url = xctx.url;
            if (xctx.title) title = xctx.title;
          }
        }
      } else if (sourceType === 'none') {
        sourceType = (nk && typeof nk.matchNewsSiteRule === 'function' && nk.matchNewsSiteRule(location.href, document)) ? 'news' : 'web';
      }
    } catch (_) {}
    return { url: url, title: title, sourceType: sourceType };
  }

  async function saveCurrent(override, btn) {
    if (!current || saving) return;
    saving = true;
    const headText = String(current.head || '');
    const isLong = current.mode === 'selection' || headText.length > 30;
    const srcMeta = resolveCaptureSourceMeta(current.sourceEl || null);
    const r = current.result || {};
    const payload = {
      word: isLong ? headText.slice(0, 60) + (headText.length > 60 ? '…' : '') : headText,
      kana: r.kana || '',
      pos: r.pos || '',
      pitch: r.pitch || '',
      jlpt: r.jlpt || '',
      meaning: (override && override.meaning) || r.meaning || '',
      senses: r.senses || [],
      sentence: isLong ? headText.slice(0, 1500) : current.sentence || '',
      title: srcMeta.title || current.title || '',
      url: srcMeta.url || current.url || '',
      sourceTitle: srcMeta.title || current.title || '',
      sourceUrl: srcMeta.url || current.url || '',
      sourceType: srcMeta.sourceType || 'web',
      type: isLong ? 'sentence' : 'word',
    };
    // 1.5.2：watch 页收藏带视频时间戳（秒）；其余站点 entry 不加 t——字段名 t 由 SW 侧落 item.t
    const vt = ytVideoTimestamp();
    if (vt != null) {
      payload.t = vt;
      payload.videoTime = vt;
    }
    if (override && override.forceMeaning) payload.forceMeaning = true;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'SAVE_WORD', entry: payload });
      if (res && res.ok) {
        if (btn) {
          btn.classList.add('jp-saved', 'jp-pop');
          btn.classList.remove('jp-primary');
          btn.textContent = res.created ? '★ 已藏' : '★ 已更新';
          setTimeout(function () { btn.classList.remove('jp-pop'); }, 300);
        }
        setStatus(res.created ? '已加入生词本' : '已更新该词条');
        // 1.6.4：视频页收藏自动附带 3~5s 原声切片（异步采集→SAVE_AUDIO_CLIP 绑定词条；
        // 失败/CORS 静默降级，不影响已成功的收藏）
        vpAttachAudioClip(payload.word, vt);
      } else {
        setStatus((res && res.error) || '收藏失败', true);
      }
    } catch (e) {
      setStatus(isInvalidContext(e) ? '扩展已更新，请刷新本页（Cmd+R）后再收藏' : '收藏失败，请重试', true);
    } finally {
      saving = false;
      syncDebug();
    }
  }

  // —— 事件 ——

  function fromUi(target) {
    // 闭式 shadow root：文档层拿到的 target 就是 host 本身
    return !!host && target === host;
  }

  // 双击：优先用浏览器 ICU 分词选区
  document.addEventListener(
    'dblclick',
    async (e) => {
      if (siteDisabled()) return;
      if (fromUi(e.target)) return;
      if (inEditable(e.target)) return; // 输入框内双击是编辑操作，不取词
      // 字幕窗口内→几何取词链裁决（icu → captionWordAt；窗口内空白处不出词）；
      // 窗口外（普通网页正文/实时字幕）→ 原 headFromDblclick 路径不动
      // 双开关全关时不进字幕分支（1.3.1：旧版字幕双击绕过设置，关了照弹）
      const cc = (settings.captionClick || settings.enableDblclick)
        ? captionChainAt(e.clientX, e.clientY)
        : undefined;
      if (cc !== undefined) {
        // 字幕文字上（取到词或类命中）拦下播放器的全屏切换；空白区放行
        if (cc || ytCaptionHit(e.target)) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (cc) {
          ignoreSelectUntil = Date.now() + 300;
          if (selDebounce) {
            clearTimeout(selDebounce);
            selDebounce = null;
          }
          finishCaptionLookup(cc, e.clientX, e.clientY).catch(function () {});
        }
        return;
      }
      // 非字幕窗口语境（实时字幕 .a4cQT 等）：保持 v1.3.0 原行为
      if (ytCaptionPress) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (!settings.enableDblclick && !ytCaptionPress) return;
      ignoreSelectUntil = Date.now() + 300;
      if (selDebounce) {
        clearTimeout(selDebounce);
        selDebounce = null;
      }

      // v1.6.3：竖排页面取词坐标修正——以事件目标所在容器判定书写模式，选区矩形校验
      // 与 caret 字符扩展兜底改用竖排轴向容差（Y 主轴放宽 / X 换行轴收紧防误命中邻列）
      const vtCtx = isVerticalWritingMode(e.target);
      vtLastPointer.x = e.clientX || 0;
      vtLastPointer.y = e.clientY || 0;
      const head0 = headFromDblclick(e.clientX, e.clientY, vtCtx);
      if (!head0) return;
      const rect = rectForPoint(e.clientX, e.clientY);
      const sentence = sentenceAroundPoint(e.clientX, e.clientY);
      if (!gateWord(head0, sentence)) return;
      // 1.5.0 P2-6：caret 字符扩展兜底出的词头串（「猫は」类，ICU 分词不可用时的产物）
      // 异步补一次 TRIM_WORD 词典修剪；修剪失败/超时保持原词出泡（同步兜底逻辑不劣化）
      let head = head0;
      if (headFromCharExpand) {
        const tr = await trimWordViaSW(head0);
        if (tr && tr.word && tr.word !== head0 && looksJapanese(tr.word) && gateWord(tr.word, sentence)) {
          head = tr.word;
        }
      }
      if (current && current.head === head && Date.now() - justShownAt < 800) return;
      lookupAndShow(head, sentence && sentence !== head ? sentence : '', rect, 'word').catch(function () {});
    },
    true
  );

  // YouTube 字幕单击：取词并拦下播放器的暂停反应（没取到词则放行）。
  // 抢占判定必须同步完成（await 后再 preventDefault 拦不住播放器已执行的监听器），
  // 故 captionChainAt 全同步；仅 TRIM_WORD 修剪放在异步收尾 finishCaptionLookup。
  document.addEventListener(
    'click',
    (e) => {
      if (siteDisabled()) return;
      if (fromUi(e.target)) return;
      if (ytCaptionPress && maxDrag < 3 && settings.captionClick) {
        const x = e.clientX;
        const y = e.clientY;
        const cc = captionChainAt(x, y);
        let word = '';
        if (cc === undefined) word = icuWordAt(x, y) || headFromDblclick(x, y); // 非字幕语境：原链
        else if (cc) word = cc.word; // 字幕窗口内空白（cc=null）不出词：放行播放器
        if (word && looksJapanese(word)) {
          e.preventDefault();
          e.stopPropagation();
          ignoreSelectUntil = Date.now() + 300;
          if (selDebounce) {
            clearTimeout(selDebounce);
            selDebounce = null;
          }
          finishCaptionLookup(cc || { word: word, needTrim: false, fullRun: '', anchor: -1, win: '' }, x, y).catch(function () {});
          return;
        }
      }
      ytCaptionPress = null;
    },
    true
  );

  // 松开鼠标：划词兜底（主通道是 selectionchange）
  document.addEventListener(
    'mouseup',
    (e) => {
      pointerDown = false; // 任何松手都复位（含气泡 UI 上的松手）
      if (fromUi(e.target)) return;
      if (e.button !== 0 || siteDisabled()) return;
      if (!settings.enableSelection) return;
      if (inEditable(e.target) || selectionInEditable()) return;
      const x = e.clientX;
      const y = e.clientY;
      vtLastPointer.x = x; // v1.6.3：记录释放点（竖排气泡 y 锚定用）
      vtLastPointer.y = y;
      setTimeout(() => {
        try {
          if (Date.now() < ignoreSelectUntil) return;
          const dist = Math.max(maxDrag, Math.hypot(x - downX, y - downY));
          if (dist <= 2) return; // 没拖拽：交给 dblclick / caption click
          const selText = exactSelection();
          if (!selText || selText.length < 2) return;
          if (selText.length > 2000) {
            showHint('选区过长（2000 字上限），请缩小范围'); // 1.4.9：不再静默无反馈
            return;
          }
          // 拖选路径自己出窗：抑制随后 selectionchange 的重复查询
          ignoreSelectUntil = Date.now() + 350;
          const gateOk = selText.length > 30 ? looksJapaneseLong(selText) : looksJapanese(selText);
          if (!gateOk) {
            if (!ttsActive()) hideBubble(); // 朗读中不因非日文拖选而藏气泡
            return;
          }
          if (current && current.head === selText && Date.now() - justShownAt < 800) return;
          const mode = selText.length > 30 ? 'selection' : 'word';
          const sentence = mode === 'selection' ? selText : sentenceAroundSelection();
          if (mode === 'word' && !gateWord(selText, sentence)) return;
          lookupAndShow(selText, sentence && sentence !== selText ? sentence : '', rectFromSelection(), mode).catch(function () {});
        } catch (_) {}
      }, 120);
    },
    true
  );

  document.addEventListener(
    'mousedown',
    (e) => {
      if (fromUi(e.target)) return;
      // 1.5.0 P2-11：不再在此提前 restoreRival——气泡刚显示（justShownAt<300ms）时
      // 本监听会提前 return 跳过 hideBubble，竞品气泡被恢复而本气泡仍在显示，
      // 造成两套气泡同屏。restoreRival 改由 hideBubble 内部同一时机执行（关泡即还原）
      pointerDown = true;
      // 字幕按下：类命中之外加几何兜底（点击点落在字幕窗口矩形 ±6px 内也算），
      // 有无文字由 click 时的 captionChainAt 几何裁决，空白处照常放行。
      // 1.4.9：双开关全关时不再置位——否则字幕双击仍被拦截取词（1.3.1 修复回归）
      ytCaptionPress =
        (settings.captionClick || settings.enableDblclick) &&
        (ytCaptionHit(e.target) || ytCaptionPointHit(e.clientX, e.clientY));
      downX = e.clientX;
      downY = e.clientY;
      downAt = Date.now();
      maxDrag = 0;
      vtLastPointer.x = e.clientX || 0; // v1.6.3：最近指针位置（竖排锚定/防划选接力取词）
      vtLastPointer.y = e.clientY || 0;
      const onMove = (ev) => {
        const d = Math.hypot(ev.clientX - downX, ev.clientY - downY);
        if (d > maxDrag) maxDrag = d;
      };
      document.addEventListener('mousemove', onMove, { capture: true, passive: true });
      const stopMove = function () {
        document.removeEventListener('mousemove', onMove, true);
      };
      document.addEventListener('mouseup', stopMove, { capture: true, once: true });
      setTimeout(stopMove, 4000);
      if (Date.now() - justShownAt < 300) return;
      hideBubble(); // 点页面其他位置：立即关闭气泡（hideBubble 会同步终止朗读）
    },
    true
  );

  // 划词主通道：选区稳定后出窗
  document.addEventListener(
    'selectionchange',
    () => {
      // 1.4.9：拖选途中（鼠标未松）不逐段出窗——慢速拖选时每停顿 140ms 就对中间选区
      // 跑一次完整查询（含整句机翻/LLM 流式），气泡闪烁 + 白耗网络；松手由 mouseup 统一出
      if (pointerDown) return;
      if (selDebounce) clearTimeout(selDebounce);
      selDebounce = setTimeout(() => {
        try {
          if (siteDisabled() || !settings.enableSelection) return;
          if (selectionInEditable()) return; // 输入框内选词不弹气泡
          if (Date.now() < ignoreSelectUntil) return;
          const text = exactSelection();
          if (!text || text.length < 2) return;
          if (text.length > 2000) {
            showHint('选区过长（2000 字上限），请缩小范围');
            return;
          }
          const gateOk = text.length > 30 ? looksJapaneseLong(text) : looksJapanese(text);
          if (!gateOk) {
            // 非日文选区：顺手关掉拖选途中误弹的残留气泡（朗读中保留气泡+声音）
            if (!ttsActive()) hideBubble();
            return;
          }
          if (current && current.head === text && Date.now() - justShownAt < 800) return;
          const rect = rectFromSelection();
          const mode = text.length > 30 ? 'selection' : 'word';
          const sentence = mode === 'selection' ? text : sentenceAroundSelection();
          if (mode === 'word' && !gateWord(text, sentence)) return;
          lookupAndShow(text, sentence && sentence !== text ? sentence : '', rect, mode).catch(function () {});
        } catch (_) {}
      }, 140);
    },
    true
  );

  // 复制触发整句翻译：不影响复制本身
  document.addEventListener('copy', () => {
    try {
      if (siteDisabled() || !settings.enableSelection) return;
      if (selectionInEditable()) return; // 复制自己输入的内容不触发翻译
      const text = exactSelection();
      if (!text || text.length < 4 || text.length > 2000) return;
      if (!(text.length > 30 ? looksJapaneseLong(text) : looksJapanese(text))) {
        if (!ttsActive()) hideBubble(); // 朗读中不因复制非日文而藏气泡
        return;
      }
      const now = Date.now();
      if (text === lastCopyText && now - lastCopyAt < 800) return;
      lastCopyText = text;
      lastCopyAt = now;
      lookupAndShow(text, text, rectFromSelection(), 'selection').catch(function () {});
    } catch (_) {}
  });

  // —— v1.6.4 / v1.8.0「📊 文章透视」页面分析引擎（ANALYZE_PAGE_ARTICLE，接入 __JP_NEWS_KIT__ 去噪）——
  function collectArticleParagraphs() {
    const nk = newsKit();
    if (nk && typeof nk.collectCleanParagraphs === 'function') {
      try {
        const clean = nk.collectCleanParagraphs(document, location.href, { minLen: 8, maxLen: 1200, maxCount: 400 });
        if (Array.isArray(clean) && clean.length) {
          return clean.map(function (it) { return { text: it.text }; });
        }
      } catch (_) {}
    }
    const out = [];
    try {
      const root = document.querySelector('main') || document.querySelector('article') || document.body;
      if (!root || typeof root.querySelectorAll !== 'function') return out;
      const els = root.querySelectorAll('h1, h2, h3, p, li, dd, td, blockquote, figcaption');
      for (let i = 0; i < els.length && out.length < 400; i++) {
        const el = els[i];
        if (!el) continue;
        if (el.getAttribute && el.getAttribute('data-jpt-bilingual') === '1') continue;
        if (el.closest && el.closest('[data-jpt-bilingual="1"], aside, nav, footer')) continue;
        if (el.querySelector && el.querySelector('p')) continue; // 嵌套容器段落剔除（取最内层）
        const t = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t.length < 8 || t.length > 1200) continue;
        if (!looksJapanese(t)) continue;
        const r = typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
        if (r && (r.width <= 0 || r.height <= 0)) continue; // 隐藏节点（display:none 等）
        out.push({ text: t });
      }
    } catch (_) {}
    return out;
  }

  // 页面全文分析：分块送后台 SEGMENT_SENTENCE 分词，按 lemma 归并词频，过滤已收藏与 jpKnown 熟词；
  // v1.8.0 彻底移除 rec.hasDictMeaning 短路门禁，未命中常用词表的扩展低频难词全部进入 BATCH_LOOKUP_WORDS（上限 100）！
  async function analyzePageArticle(maxWords) {
    const limit = Math.max(10, Math.min(Number(maxWords) || 120, 300));
    const paras = collectArticleParagraphs();
    const title = String((document && document.title) || '').slice(0, 300);
    if (!paras.length) return { ok: false, error: 'NO_JP_TEXT', title: title, url: location.href, totalTokens: 0, uniqueWords: 0, jlptCounts: emptyJlptCounts(), candidates: [] };
    // 分块：段落优先为块（带原句上下文），超 280 字再切
    const chunks = [];
    for (let i = 0; i < paras.length && chunks.length < 200; i++) {
      const t = paras[i].text;
      for (let off = 0; off < t.length; off += 280) {
        chunks.push({ text: t.slice(off, off + 280), sample: t });
        if (chunks.length >= 200) break;
      }
    }
    let totalTokens = 0;
    const freq = new Map(); // lemma -> { count, sampleSentence, hasDictMeaning, seedReading, seedMeaning }
    for (let i = 0; i < chunks.length; i++) {
      let res = null;
      try {
        res = await chrome.runtime.sendMessage({ type: 'SEGMENT_SENTENCE', text: chunks[i].text });
      } catch (_) { res = null; }
      const toks = res && res.ok && Array.isArray(res.tokens) ? res.tokens : [];
      for (let k = 0; k < toks.length; k++) {
        const tok = toks[k];
        const surface = String((tok && (tok.w || tok.surface)) || '').trim();
        if (!surface || !looksJapanese(surface)) continue; // 日文词才计入统计（标点/英文剔除）
        totalTokens++;
        const key = String((tok && (tok.lemma || tok.base)) || surface).trim() || surface;
        if (key.length < 2) continue; // 单字助词不进候选
        const rec = freq.get(key);
        if (rec) {
          rec.count++;
          if (!rec.hasDictMeaning && tok && tok.m) rec.hasDictMeaning = true;
          if (!rec.seedReading && tok && (tok.lemmaReading || tok.kana)) rec.seedReading = String(tok.lemmaReading || tok.kana);
          if (!rec.seedMeaning && tok && tok.m) rec.seedMeaning = String(tok.m);
        } else {
          freq.set(key, {
            count: 1,
            sampleSentence: chunks[i].sample,
            hasDictMeaning: !!(tok && tok.m),
            seedReading: String((tok && (tok.lemmaReading || tok.kana)) || ''),
            seedMeaning: String((tok && tok.m) || ''),
          });
        }
      }
    }
    if (!totalTokens) return { ok: false, error: 'NO_JP_TEXT', title: title, url: location.href, totalTokens: 0, uniqueWords: 0, jlptCounts: emptyJlptCounts(), candidates: [] };

    // 已收藏词与已掌握熟词集合（GET_VOCAB 一次拉取 list + known，双集合同时剔除）
    const excludedWords = new Set();
    try {
      const v = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' });
      const list = v && v.ok && Array.isArray(v.list) ? v.list : [];
      for (let i = 0; i < list.length; i++) {
        const w = String((list[i] && list[i].word) || '').trim();
        if (w) excludedWords.add(w);
      }
      const known = v && v.known;
      if (Array.isArray(known)) {
        for (let j = 0; j < known.length; j++) {
          const kw = String(known[j] || '').trim();
          if (kw) excludedWords.add(kw);
        }
      } else if (known && typeof known === 'object') {
        const kKeys = Object.keys(known);
        for (let m = 0; m < kKeys.length; m++) {
          if (known[kKeys[m]]) excludedWords.add(String(kKeys[m]).trim());
        }
      }
    } catch (_) {}

    // 候选排序：按出现频次优先 → 词长降序（不以 hasDictMeaning 排挤未命中常用词表的 N1/新闻专词！）
    const uniq = Array.from(freq.entries());
    uniq.sort(function (a, b) {
      const dc = b[1].count - a[1].count;
      if (dc) return dc;
      return b[0].length - a[0].length;
    });

    const jlptCounts = emptyJlptCounts();
    const candidates = [];
    const slots = [];
    const lookupWords = [];
    const sampleByWord = new Map();
    for (let i = 0; i < uniq.length && slots.length < limit; i++) {
      const w = uniq[i][0];
      const rec = uniq[i][1];
      if (excludedWords.has(w)) { continue; } // 已收藏词或已标「我认识」熟词均不进候选
      const willLookup = lookupWords.length < 100;
      if (willLookup) {
        lookupWords.push(w);
        sampleByWord.set(w, rec.sampleSentence);
      }
      slots.push({ w: w, rec: rec, willLookup: willLookup });
    }
    // 批量条目 → LOOKUP 同构形态（jlpt 兼容 数字 1~5 / 'N2' 字符串两种口径）
    function batchEntryShape(entry) {
      if (!entry || typeof entry !== 'object') return null;
      const rawJlpt = entry.jlpt != null ? entry.jlpt : entry.JLPT;
      let jlpt = 0;
      if (typeof rawJlpt === 'number') { jlpt = rawJlpt >= 1 && rawJlpt <= 5 ? rawJlpt : 0; }
      else { const mn = String(rawJlpt || '').match(/[1-5]/); jlpt = mn ? Number(mn[0]) : 0; }
      return {
        jlpt: jlpt,
        reading: String(entry.reading || entry.kana || ''),
        meaning: String(entry.meaning || '').split(/[；;]/)[0].slice(0, 40),
      };
    }
    const lookupResults = {}; // word -> { jlpt, reading, meaning } | null（未命中）
    let batchStats = null;
    if (lookupWords.length) {
      const t0 = Date.now();
      let res = null;
      try { res = await chrome.runtime.sendMessage({ type: 'BATCH_LOOKUP_WORDS', words: lookupWords, includeExamples: false }); } catch (_) { res = null; }
      if (res && res.ok && res.results && typeof res.results === 'object') {
        for (let i = 0; i < lookupWords.length; i++) {
          lookupResults[lookupWords[i]] = batchEntryShape(res.results[lookupWords[i]]);
        }
        batchStats = Object.assign({
          requestedCount: lookupWords.length, uniqueCount: lookupWords.length, hitCount: 0,
          cacheHits: 0, shardReads: lookupWords.length, durationMs: Math.max(1, Date.now() - t0),
        }, (res.stats && typeof res.stats === 'object') ? res.stats : {});
        let hitCount = 0;
        for (let i = 0; i < lookupWords.length; i++) { if (lookupResults[lookupWords[i]]) hitCount++; }
        batchStats.hitCount = hitCount;
      } else {
        // 优雅降级兜底：逐词 LOOKUP（既有链路，零行为变化）
        for (let i = 0; i < lookupWords.length; i++) {
          const w = lookupWords[i];
          try {
            const r = await chrome.runtime.sendMessage({ type: 'LOOKUP', word: w, sentence: sampleByWord.get(w) });
            lookupResults[w] = (r && r.ok)
              ? { jlpt: Number(r.jlpt) || 0, reading: String(r.kana || ''), meaning: String(r.meaning || '').split(/[；;]/)[0].slice(0, 40) }
              : null;
          } catch (_) { lookupResults[w] = null; }
        }
      }
    }
    for (let i = 0; i < slots.length; i++) {
      const w = slots[i].w;
      const rec = slots[i].rec;
      let jlpt = 0;
      let reading = rec.seedReading || '';
      let meaning = rec.seedMeaning ? String(rec.seedMeaning).split(/[；;]/)[0].slice(0, 40) : '';
      if (slots[i].willLookup) {
        const hit = lookupResults[w];
        if (hit) {
          jlpt = hit.jlpt;
          if (hit.reading) reading = hit.reading;
          if (hit.meaning) meaning = hit.meaning;
        }
      }
      const jlptStr = jlpt >= 1 && jlpt <= 5 ? 'N' + jlpt : 'unknown';
      jlptCounts[jlptStr === 'unknown' ? 'unknown' : jlptStr]++;
      candidates.push({
        word: w,
        reading: reading,
        meaning: meaning,
        jlpt: jlptStr,
        count: rec.count,
        sampleSentence: String(rec.sampleSentence || '').slice(0, 100),
      });
    }
    // 候选排序：JLPT 难词优先（N1→N5），同级按频次
    candidates.sort(function (a, b) {
      const la = jlptRank(a.jlpt);
      const lb = jlptRank(b.jlpt);
      if (la !== lb) return la - lb;
      return b.count - a.count;
    });
    return {
      ok: true,
      title: title,
      url: location.href,
      totalTokens: totalTokens,
      uniqueWords: freq.size,
      jlptCounts: jlptCounts,
      candidates: candidates,
      ...(batchStats ? { batchStats: batchStats } : {}),
    };
  }
  function emptyJlptCounts() {
    return { N1: 0, N2: 0, N3: 0, N4: 0, N5: 0, unknown: 0 };
  }
  function jlptRank(j) {
    return j === 'N1' ? 0 : j === 'N2' ? 1 : j === 'N3' ? 2 : j === 'N4' ? 3 : j === 'N5' ? 4 : 9;
  }

  // 右键菜单触发：显式操作，豁免语言门（选什么翻什么）
  if (chrome && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg && msg.type === 'SETTINGS_UPDATED' && msg.settings) {
        Object.assign(settings, msg.settings);
        if (!Array.isArray(settings.disabledSites)) settings.disabledSites = [];
      }
      if (msg && msg.type === 'EXAMPLES_READY' && msg.word && Array.isArray(msg.examples) && msg.examples.length) {
        // LLM 后台例句生成完成：当前气泡正是这个词且未跳去汉字卡时，原地热更新
        if (current && current.head === msg.word) {
          current.result = current.result || {};
          if (!Array.isArray(current.result.examples) || !current.result.examples.length) {
            current.result.examples = msg.examples.slice(0, 2);
            if (!(shadow && shadow.querySelector('.jp-kanji-card'))) rerenderCurrent();
          }
        }
      }
      if (msg && msg.type === 'CMD_SAVE') {
        const btn = shadow && shadow.getElementById('jp-save');
        if (btn) btn.click();
      }
      if (msg && msg.type === 'JP_TRANSLATE_REQUEST') {
        const text = exactSelection();
        if (text) {
          const mode = text.length > 30 ? 'selection' : 'word';
          lookupAndShow(text, mode === 'selection' ? text : '', rectFromSelection(), mode).catch(function () {});
        }
      }
      if (msg && msg.type === 'ANALYZE_PAGE_ARTICLE') {
        // v1.6.4：侧栏「文章透视」→ 页面全文分词与 JLPT 难度统计（异步 sendResponse）
        analyzePageArticle(msg.maxWords).then(function (res) {
          try { if (typeof sendResponse === 'function') sendResponse(res); } catch (_) {}
        }).catch(function () {
          try { if (typeof sendResponse === 'function') sendResponse({ ok: false, error: 'ANALYZE_FAILED' }); } catch (_) {}
        });
        return true; // 保持消息通道开启，等待异步响应
      }
      if (msg && msg.type === 'CAPTURE_VIDEO_SCREENSHOT') {
        (async function () {
          const vKit = videoKit();
          const vEl = vpVideoEl();
          if (vKit && typeof vKit.captureVideoScreenshotWebp === 'function' && vEl) {
            const shot = await vKit.captureVideoScreenshotWebp(vEl, msg.maxWidth || 640);
            if (shot && shot.ok && shot.dataUrl) {
              if (typeof sendResponse === 'function') {
                sendResponse({
                  ok: true,
                  dataUrl: shot.dataUrl,
                  imageDataUrl: shot.dataUrl,
                  mime: shot.mime || 'image/webp',
                  width: shot.width || 0,
                  height: shot.height || 0,
                  mode: shot.mode || 'canvas-webp',
                });
              }
              return;
            }
          }
          if (typeof sendResponse === 'function') sendResponse({ ok: false, error: 'SCREENSHOT_UNAVAILABLE' });
        })().catch(function () {
          try { if (typeof sendResponse === 'function') sendResponse({ ok: false, error: 'SCREENSHOT_FAILED' }); } catch (_) {}
        });
        return true;
      }
      if (msg && msg.type === 'CAPTURE_PAGE_MINING_MEDIA') {
        // v1.8.0：侧栏「🃏 制卡」请求当前页视频 WebP 截图与点播原声切片
        (async function () {
          const vKit = videoKit();
          const vEl = vpVideoEl();
          let imageDataUrl = '';
          let audioDataUrl = '';
          if (vKit && typeof vKit.captureVideoScreenshotWebp === 'function' && vEl) {
            const shot = await vKit.captureVideoScreenshotWebp(vEl, 640);
            if (shot && shot.ok && shot.dataUrl) imageDataUrl = shot.dataUrl;
          }
          if (msg.includeAudio && vKit && typeof vKit.captureAndPackCurrentSubtitleAudio === 'function' && vEl && !vpIsLivestream()) {
            const cap = await vKit.captureAndPackCurrentSubtitleAudio({ word: msg.word || '', sentence: msg.sentence || '' });
            if (cap && cap.ok && cap.dataUrl && cap.captureMode !== 'offscreen-synth-fallback') audioDataUrl = cap.dataUrl;
          }
          if (typeof sendResponse === 'function') {
            sendResponse({ ok: true, imageDataUrl: imageDataUrl, audioDataUrl: audioDataUrl, timestamp: ytVideoTimestamp() });
          }
        })().catch(function () {
          try { if (typeof sendResponse === 'function') sendResponse({ ok: false }); } catch (_) {}
        });
        return true;
      }
      if (msg && (msg.type === 'VIDEO_CONTROL' || msg.type === 'VIDEO_SEEK_TO' || msg.type === 'VIDEO_AB_LOOP')) {
        // v1.8.0：侧栏台词本远程控制点播跳转与高精度 AB 循环（兼容 VIDEO_CONTROL / VIDEO_SEEK_TO / VIDEO_AB_LOOP）
        const v = vpVideoEl();
        if (!v) {
          try { if (typeof sendResponse === 'function') sendResponse({ ok: false, error: 'NO_VIDEO' }); } catch (_) {}
          return false;
        }
        const action = msg.type === 'VIDEO_SEEK_TO'
          ? 'seek'
          : (msg.type === 'VIDEO_AB_LOOP' ? (msg.enabled === false ? 'ab-clear' : 'ab-loop') : msg.action);
        try {
          if (action === 'seek' && Number.isFinite(Number(msg.timeSec != null ? msg.timeSec : msg.startMs / 1000))) {
            const targetSec = msg.timeSec != null ? Number(msg.timeSec) : (Number(msg.startMs) / 1000);
            v.currentTime = Math.max(0, targetSec);
            if (v.paused && v.play) { try { v.play().catch(function () {}); } catch (_) {} }
          } else if (action === 'ab-loop') {
            const rawA = msg.aSec != null ? msg.aSec : (msg.startSec != null ? msg.startSec : ((Number(msg.startMs) - 120) / 1000));
            const rawB = msg.bSec != null ? msg.bSec : (msg.endSec != null ? msg.endSec : ((Number(msg.endMs) + 150) / 1000));
            const aSec = Math.max(0, Number(rawA) || 0);
            const bSec = Math.max(aSec + 0.3, Number(rawB) || (aSec + 3));
            ytAb.a = aSec;
            ytAb.b = bSec;
            ytAbAttach(v);
            v.currentTime = aSec;
            if (v.paused && v.play) { try { v.play().catch(function () {}); } catch (_) {} }
            showHint('AB 循环 ' + ytFmtTime(aSec * 1000) + '-' + ytFmtTime(bSec * 1000));
          } else if (action === 'ab-clear') {
            ytAbCancel(true);
          } else if (action === 'rate' && Number.isFinite(Number(msg.rate))) {
            v.playbackRate = Math.max(0.25, Math.min(4, Number(msg.rate)));
          }
          if (typeof sendResponse === 'function') sendResponse({ ok: true, currentTime: v.currentTime });
        } catch (_) {
          try { if (typeof sendResponse === 'function') sendResponse({ ok: false }); } catch (_) {}
        }
        return false;
      }
      if (msg && msg.type === 'BUBBLE_WORD_KNOWN_SYNC' && msg.word) {
        hideWordFuriganaInDom(new Set([String(msg.word).trim()]));
      }
      if (msg && (msg.type === 'TOGGLE_LIVE_CAPTION' || msg.type === 'CMD_TOGGLE_LIVE_CAPTION')) {
        const lk = liveKit();
        if (lk && vpIsLivestream()) {
          if (lk.isActive()) {
            lk.stop();
            showHint('已关闭直播可交互字幕');
          } else {
            lk.start({
              isBubbleOpen: function () { return !!(bubble && bubble.classList.contains('jp-show')); },
              onWordLookup: handleLiveWordLookup,
            });
            showHint('已开启直播可交互字幕');
          }
          if (typeof sendResponse === 'function') sendResponse({ ok: true, active: lk.isActive() });
          return false;
        }
        if (typeof sendResponse === 'function') sendResponse({ ok: true, active: false });
        return false;
      }
      if (msg && msg.type === 'PAGE_QUICK_STATE') {
        try {
          if (typeof sendResponse === 'function') {
            sendResponse({
              ok: true,
              hoverModifier: settings.hoverModifier || 'shift',
              autoSpeakOnSelect: settings.autoSpeakOnSelect !== false,
              furiganaOn: !!furi.on,
              bilingualOn: !!bilingual.on,
              recallGlowOn: !!vocabRecall.on,
              isVideo: vpIsVideoPage(),
              isLive: vpIsLivestream(),
              isX: !!(newsKit() && newsKit().isXSite && newsKit().isXSite(location.href)),
            });
          }
        } catch (_) {}
        return false;
      }
      if (msg && msg.type === 'PAGE_QUICK_TOGGLE') {
        (async function () {
          const target = String(msg.feature || '');
          let state = false;
          if (target === 'furigana') {
            furiToggle();
            state = !!furi.on;
          } else if (target === 'bilingual') {
            await bilingualToggle();
            state = !!bilingual.on;
          } else if (target === 'hover') {
            settings.hoverModifier = (settings.hoverModifier || 'shift') === 'none' ? 'shift' : 'none';
            state = settings.hoverModifier !== 'none';
            showHint(state ? '已开启 Shift+悬停极速查词' : '已暂停悬停查词');
          } else if (target === 'autoSpeak') {
            settings.autoSpeakOnSelect = settings.autoSpeakOnSelect === false;
            state = settings.autoSpeakOnSelect !== false;
            showHint(state ? '已开启选中单词自动发音' : '已静音选中自动发音');
          } else if (target === 'recall') {
            if (vocabRecall.on) vocabRecallStop();
            else vocabRecallStart().catch(function () {});
            state = !!vocabRecall.on;
          }
          if (typeof sendResponse === 'function') {
            sendResponse({ ok: true, feature: target, state: state });
          }
        })().catch(function () {
          try { if (typeof sendResponse === 'function') sendResponse({ ok: false }); } catch (_) {}
        });
        return true;
      }
    });
  }

  // —— v1.9.0 零点击修饰键悬停查词（Shift / Alt + Hover，CSS Custom Highlight API 零 DOM 污染）——
  const HOVER_HL_NAME = 'jpt-hover-word';
  const HOVER_HL_STYLE_ID = 'jpt-hover-hl-style';
  const hoverState = {
    raf: 0,
    lastX: 0,
    lastY: 0,
    lastKey: '',
    styleEl: null,
  };

  function ensureHoverHighlightStyle() {
    if (hoverState.styleEl && hoverState.styleEl.isConnected) return;
    try {
      const existing = document.getElementById && document.getElementById(HOVER_HL_STYLE_ID);
      if (existing) { hoverState.styleEl = existing; return; }
      const st = document.createElement('style');
      st.id = HOVER_HL_STYLE_ID;
      st.textContent = '::highlight(jpt-hover-word) { background-color: rgba(99, 102, 241, 0.24); color: inherit; }';
      (document.head || document.documentElement).appendChild(st);
      hoverState.styleEl = st;
    } catch (_) {}
  }

  function clearHoverHighlight() {
    hoverState.lastKey = '';
    try {
      if (typeof CSS !== 'undefined' && CSS.highlights && typeof CSS.highlights.delete === 'function') {
        CSS.highlights.delete(HOVER_HL_NAME);
      }
    } catch (_) {}
  }

  function setHoverHighlightRange(node, start, end) {
    try {
      if (typeof CSS === 'undefined' || !CSS.highlights || typeof Highlight !== 'function') return false;
      ensureHoverHighlightStyle();
      const r = document.createRange();
      r.setStart(node, start);
      r.setEnd(node, end);
      CSS.highlights.set(HOVER_HL_NAME, new Highlight(r));
      return true;
    } catch (_) {
      return false;
    }
  }

  // 从 (x, y) 精确切分光标下的单个日文词（零 DOM 突变，优先片假名整词 / Intl.Segmenter / JP_WORD_RE）
  function extractHoverWordAt(x, y) {
    try {
      const range = rangeFromPoint(x, y);
      if (!range || !range.startContainer || range.startContainer.nodeType !== Node.TEXT_NODE) return null;
      const node = range.startContainer;
      const parentEl = node.parentElement;
      if (!parentEl || inEditable(parentEl)) return null;
      if (parentEl.closest && parentEl.closest('rt, rp, [data-jpt-bilingual="1"], [data-jpt-x-btn="1"], [data-jpt="1"]')) return null;
      const text = node.nodeValue || '';
      if (!text) return null;
      let off = Math.min(Math.max(0, range.startOffset), text.length - 1);
      if (!JP_WORD_RE.test(text.charAt(off)) && off > 0 && JP_WORD_RE.test(text.charAt(off - 1))) {
        off = off - 1;
      }
      if (!JP_WORD_RE.test(text.charAt(off))) return null;

      // 先取包含光标的连续日文串
      let runS = off;
      let runE = off + 1;
      while (runS > 0 && JP_WORD_RE.test(text.charAt(runS - 1))) runS--;
      while (runE < text.length && JP_WORD_RE.test(text.charAt(runE))) runE++;
      const run = text.slice(runS, runE);
      const localOff = off - runS;
      let wStart = runS;
      let wEnd = runE;
      let word = run;

      // ① 连续片假名整词
      if (KATA_RUN_RE.test(run.charAt(localOff))) {
        let ks = localOff;
        let ke = localOff + 1;
        while (ks > 0 && KATA_RUN_RE.test(run.charAt(ks - 1))) ks--;
        while (ke < run.length && KATA_RUN_RE.test(run.charAt(ke))) ke++;
        if (ke - ks <= 20) {
          wStart = runS + ks;
          wEnd = runS + ke;
          word = run.slice(ks, ke);
        }
      } else {
        // ② Chrome Intl.Segmenter('ja') 词边界
        try {
          if (!jpSegmenter) jpSegmenter = new Intl.Segmenter('ja', { granularity: 'word' });
          for (const seg of jpSegmenter.segment(run)) {
            if (seg.index <= localOff && localOff < seg.index + seg.segment.length) {
              if (seg.isWordLike && looksJapanese(seg.segment)) {
                wStart = runS + seg.index;
                wEnd = wStart + seg.segment.length;
                word = seg.segment;
              }
              break;
            }
          }
        } catch (_) {}
      }

      word = trimWordLike(word);
      if (!word || !looksJapanese(word)) return null;
      const wr = document.createRange();
      wr.setStart(node, wStart);
      wr.setEnd(node, wEnd);
      const rr = wr.getBoundingClientRect();
      if (!rr || (!rr.width && !rr.height)) return null;
      const isV = isVerticalWritingMode(parentEl);
      if (!rectNearPoint(rr, x, y, isV)) return null;
      return { word: word, node: node, start: wStart, end: wEnd, rect: rr, parentEl: parentEl };
    } catch (_) {
      return null;
    }
  }

  function hoverModifierMatches(e) {
    const mod = String((settings && settings.hoverModifier) || 'shift').toLowerCase();
    if (mod === 'none' || mod === 'off') return false;
    if (mod === 'alt') return !!(e.altKey && !e.ctrlKey && !e.metaKey);
    return !!(e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey);
  }

  function runHoverLookupAt(x, y) {
    if (siteDisabled() || pointerDown || document.hidden) return;
    const hit = extractHoverWordAt(x, y);
    if (!hit) return;
    const key = hit.word + '@' + hit.start + ':' + hit.end;
    if (key === hoverState.lastKey && bubble && bubble.classList.contains('jp-show')) return;
    const sentence = sentenceTextAround(hit.node, hit.start);
    if (!gateWord(hit.word, sentence)) return;
    hoverState.lastKey = key;
    vtLastPointer.x = x;
    vtLastPointer.y = y;
    setHoverHighlightRange(hit.node, hit.start, hit.end);
    lookupAndShow(hit.word, sentence && sentence !== hit.word ? sentence : '', hit.rect, 'word', { trigger: 'hover' }).then(function () {
      if (current) current.sourceEl = hit.parentEl;
    }).catch(function () {});
  }

  document.addEventListener('mousemove', function (e) {
    if (siteDisabled() || pointerDown || document.hidden) return;
    if (fromUi(e.target)) return; // 光标进入气泡本体：保持气泡开启不重扫
    if (!hoverModifierMatches(e)) return;
    if (inEditable(e.target)) return;
    hoverState.lastX = e.clientX;
    hoverState.lastY = e.clientY;
    if (hoverState.raf) return;
    const sched = typeof requestAnimationFrame === 'function'
      ? requestAnimationFrame
      : function (fn) { return setTimeout(fn, 16); };
    hoverState.raf = sched(function () {
      hoverState.raf = 0;
      runHoverLookupAt(hoverState.lastX, hoverState.lastY);
    });
  }, { capture: true, passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // 1.4.9：IME 组词中（日文输入法 Esc 取消变换）不关气泡、不触发快捷键
    const bubbleOpen = !!(bubble && bubble.classList.contains('jp-show'));
    if (e.key === 'Escape' && bubbleOpen) {
      e.preventDefault(); // 1.4.9：仅气泡可见时拦截 Esc，不再吞掉页面自己的 Esc 语义
      hideBubble();
      return;
    }
    // 1.6.0：段落朗读中 Esc 停止朗读（不 preventDefault，不吞页面自己的 Esc 语义）
    if (e.key === 'Escape' && paraRead.reading) {
      readParagraphStop(true);
    }

    // v1.9.0：气泡打开时的极速单键学习流（R 朗读 / Shift+R 0.75x慢速 / S 收藏 / K 熟词 / 1-4 FSRS快速复习）
    if (bubbleOpen && current && !inEditable(e.target) && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const code = e.code || '';
      if (code === 'KeyR' || e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        speakText(current.head, { slow: !!e.shiftKey, kana: (current.result && current.result.kana) || '' });
        return;
      }
      if (!e.shiftKey && (code === 'KeyS' || e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        runAction('jp-save');
        return;
      }
      if (!e.shiftKey && (code === 'KeyK' || e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        markCurrentWordKnown();
        return;
      }
      if (!e.shiftKey && current.fsrsBadge && current.fsrsBadge.tracked &&
          (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4')) {
        e.preventDefault();
        applyBubbleFsrsRate(Number(code.slice(5)));
        return;
      }
    }

    // v1.9.0：视频页 VOD 句级快捷键统一转发给 __JP_VIDEO_KIT__.handleVodShortcut（Alt+Left/Right/R/L/T）
    if (vpIsVideoPage() && !inEditable(e.target)) {
      const vKit = videoKit();
      if (vKit && typeof vKit.handleVodShortcut === 'function') {
        try {
          const vr = vKit.handleVodShortcut(e);
          if (vr === true || (vr && vr.handled)) return;
        } catch (_) {}
      }
    }

    // v1.9.0：文章 / X 页级快捷键（Alt+T 开关双语「対」，Alt+F 开关智能注音「ふ」）
    if (!vpIsVideoPage() && !siteDisabled() && e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && !inEditable(e.target)) {
      if (e.code === 'KeyT' || e.key === 't' || e.key === 'T') {
        e.preventDefault();
        bilingualToggle().catch(function () {});
        return;
      }
      if (e.code === 'KeyF' || e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        furiToggle();
        return;
      }
    }

    // 1.5.1 / 1.6.4 通用视频页语速快捷键：Alt+[ → 0.75x、Alt+] → 1.0x
    if (vpIsVideoPage() && vpHasSubtitles() && e.altKey && !e.metaKey && !e.ctrlKey &&
        (e.code === 'BracketLeft' || e.code === 'BracketRight' || e.key === '[' || e.key === ']')) {
      e.preventDefault();
      const v = vpVideoEl();
      if (v) {
        const restore = e.code === 'BracketRight' || e.key === ']';
        v.playbackRate = restore ? 1.0 : 0.75;
        showHint(restore ? '语速 1.0x' : '语速 0.75x');
      }
    }
    // 手动 AB 循环（v1.9.0 消除 Alt+B 与 manifest open-panel 冲突：Alt+A 设/清 A 点，Alt+Shift+B 设/清 B 点）
    if (vpIsVideoPage() && vpHasSubtitles() && e.altKey && !e.metaKey && !e.ctrlKey && !inEditable(e.target) &&
        ((!e.shiftKey && (e.code === 'KeyA' || e.key === 'a' || e.key === 'A')) ||
         (e.shiftKey && (e.code === 'KeyB' || e.key === 'b' || e.key === 'B')))) {
      e.preventDefault();
      const v = vpVideoEl();
      if (!v) return;
      if (e.code === 'KeyB' || e.key === 'b' || e.key === 'B') {
        if (ytAb.onTime) { ytAbCancel(true); return; }
        let bTime = v.currentTime;
        try { if (v.duration && bTime > v.duration) bTime = v.duration; } catch (_) {}
        const aTime = ytAb.a >= 0 && ytAb.a < bTime ? ytAb.a : 0;
        ytAb.a = aTime;
        ytAb.b = bTime;
        ytAbAttach(v);
        showHint('AB 循环 ' + ytFmtTime(aTime * 1000) + '-' + ytFmtTime(bTime * 1000));
      } else {
        if (ytAb.a >= 0) {
          ytAbCancel(false);
          showHint('已清除 A 点');
        } else {
          ytAb.a = v.currentTime;
          showHint('A 点 ' + ytFmtTime(ytAb.a * 1000));
        }
      }
    }
    // v1.6.5：气泡内 Alt+V「🎙️ 原声收藏」一键直录
    if (e.altKey && !e.metaKey && !e.ctrlKey &&
        (e.code === 'KeyV' || e.key === 'v' || e.key === 'V') &&
        bubbleOpen && current && bubbleAudioAvailable()) {
      e.preventDefault();
      bubbleCaptureAudioSave();
    }
    // v1.8.0：气泡内 Alt+M「🃏 沉浸制卡」快捷键
    if (e.altKey && !e.metaKey && !e.ctrlKey &&
        (e.code === 'KeyM' || e.key === 'm' || e.key === 'M') &&
        bubbleOpen && current) {
      e.preventDefault();
      bubblePushMiningCard();
    }
  }, true); // 捕获阶段（1.3.1）：页面脚本 stopPropagation 后 Esc 仍可关气泡

  // 捕获阶段监听（1.3.1）：scroll 事件不冒泡，捕获才能覆盖页面内层滚动容器
  // （Twitter 时间线等）；气泡自身的内部滚动（义项列表/逐词对照）不触发隐藏。
  window.addEventListener(
    'scroll',
    (e) => {
      if (e.target === host) return; // 气泡 Shadow DOM 内部滚动：不藏
      if (Date.now() - justShownAt < 350) return;
      if (scrollHideTimer) clearTimeout(scrollHideTimer);
      scrollHideTimer = setTimeout(() => {
        if (Date.now() - justShownAt < 350) return;
        if (ttsActive()) return; // 朗读中滚动不藏气泡（气泡 fixed 原地不动，Esc 可关+停）
        hideBubble();
      }, 120);
    },
    { passive: true, capture: true }
  );

  // —— 视频页辅助函数（保留开 CC 点击字幕取词、时间戳收藏与侧栏 AB 循环/跳转；已移除右下角 📌/↻/句/译 悬浮按钮与侧栏/双语浮层）——
  const YT_WATCH_OR_LIVE_RE = /^\/(?:watch\b|live(?:\/|$)|@[^/]+\/live(?:\/|$)|channel\/[^/]+\/live(?:\/|$)|c\/[^/]+\/live(?:\/|$))/i;
  function ytIsWatch() {
    return /(^|\.)youtube\.com$/i.test(location.hostname) && YT_WATCH_OR_LIVE_RE.test(location.pathname || '');
  }

  // watch / 视频页收藏带视频时间戳（秒）——SW 端 validVocabT 校验 0-86400 后落 item.t
  function ytVideoTimestamp() {
    if (!vpIsVideoPage()) return null;
    try {
      const v = vpVideoEl();
      if (v && typeof v.currentTime === 'number' && isFinite(v.currentTime) && v.currentTime >= 0) {
        return Math.floor(v.currentTime);
      }
    } catch (_) {}
    return null;
  }

  function ytCaptionText() {
    let t = '';
    try {
      const plat = vpPlatform();
      if (plat === 'twitch') {
        const tw = document.querySelectorAll('[data-a-target="player-captions-container"], .player-captions-container');
        tw.forEach(function (s) { t += (s.textContent || '') + ' '; });
      } else if (plat === 'bilibili') {
        const bs = document.querySelectorAll('.bpx-player-subtitle-panel-text, .bili-subtitle-x-subtitle-panel-text');
        bs.forEach(function (s) { t += (s.textContent || '') + ' '; });
      } else {
        const segs = document.querySelectorAll('.ytp-caption-window-container .ytp-caption-segment');
        segs.forEach(function (s) { t += (s.textContent || '') + ' '; });
      }
    } catch (_) {}
    return t.replace(/\s+/g, ' ').trim();
  }

  function ytFmtTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(total / 60);
    const ss = String(total % 60).padStart(2, '0');
    return (m >= 60 ? Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') : m) + ':' + ss;
  }

  // —— AB 循环（1.6.0）：watch 页 Alt+A / Alt+B 反复听某一段（见上方 keydown 注释）——
  // 页面级变量 + timeupdate 监听：随页面卸载自然消失，无常驻泄漏；换视频（ytInit 重入）
  // 与离开 watch 页时主动 ytAbCancel。播放器按钮区不加按钮（保持极简），快捷键即可。
  // 循环精度随 timeupdate（~4Hz）：B 点回跳最多晚约 250ms，反复听句场景可接受
  // —— AB 循环（1.6.0 / v1.8.0 升级 40ms 高精度定时器循环，杜绝 timeupdate ~250ms 截尾或串句）——
  const ytAb = { a: -1, b: -1, video: null, onTime: null, timer: null };

  function ytAbAttach(v) {
    ytAbDetach(); // 换 B 点重开时先解旧监听（换 <video> 节点同样兜住）
    ytAb.video = v;
    ytAb.onTime = function () { ytAbTick(); };
    try { v.addEventListener('timeupdate', ytAb.onTime); } catch (_) { ytAbDetach(); return; }
    try {
      ytAb.timer = setInterval(ytAbTick, 40);
    } catch (_) { ytAb.timer = null; }
  }

  function ytAbDetach() {
    if (ytAb.timer != null) {
      try { clearInterval(ytAb.timer); } catch (_) {}
      ytAb.timer = null;
    }
    if (ytAb.video && ytAb.onTime) {
      try { ytAb.video.removeEventListener('timeupdate', ytAb.onTime); } catch (_) {}
    }
    ytAb.video = null;
    ytAb.onTime = null;
  }

  // 取消循环：清 A/B 点 + 解 timeupdate。showMsg 且确有循环在跑时才提示（避免纯清 A 点误报「循环已取消」）
  function ytAbCancel(showMsg) {
    const wasLooping = ytAb.onTime != null;
    ytAbDetach();
    ytAb.a = -1;
    ytAb.b = -1;
    if (showMsg && wasLooping) showHint('循环已取消');
  }

  // timeupdate 循环体：≥B 回跳 A（A<B 已在设 B 点时保证）；seek 异常静默
  function ytAbTick() {
    if (ytAb.b < 0) { ytAbCancel(false); return; } // 状态被外力清掉（双保险）：自愈解绑
    const v = ytAb.video;
    if (!v || !v.isConnected) { ytAbCancel(false); return; } // 换视频换节点：监听自解，不留游离引用
    try {
      if (v.currentTime >= ytAb.b) v.currentTime = Math.max(0, ytAb.a);
    } catch (_) {}
  }

  // —— v1.8.0 四态智能注音 + 声调拍节折线 + 「ふ / 文 / 対」双向无损协调器 ——
  // 设计要点：
  // · 四态渲染（对接 SW FURIGANA_ANNOTATE_BATCH + SEGMENT_SENTENCE 兜底）：
  //   1) 'hidden'（已掌握/高频熟词/低于 jpFuriLevel 门槛）：不包 <ruby>，纯文本原样保留；
  //   2) 'vocab'（生词本在学词）：琥珀底纹微光 <span class="jpt-vocab-glow" data-jpt-vocab="1">，
  //      假名 <rt class="jpt-rt-hover"> 默认隐藏逼迫主动回忆，鼠标悬停即时浮现；
  //   3) 'annotate'（未掌握难词）：标准 <ruby class="jpt-ruby" data-jpt-ruby="1" data-orig="...">
  //      + 可选拍节级东京高低音调折线（.jpt-mora-h / .jpt-mora-drop / .jpt-mora-l）；
  //   4) 'name'（新闻人名/地名/机构专名）：青色微标 <ruby class="jpt-ruby jpt-ruby-name" ...>。
  // · 废除破坏性的 el.innerHTML = html 快照回滚：卸载时严格按 data-orig（兜底仅拼 nodeType===3
  //   直接子文本节点，绝不读 ruby.textContent！）还原纯文本节点并 el.normalize()，杜绝 <rt> 混入正文。
  // · 「ふ」与「文」双向无损同开：统一外层 <span class="jp-gram">、内层 <ruby data-jpt-ruby="1">；
  //   先「文」后「ふ」直入 .jp-gram 内注音；先「ふ」后「文」在单次 mutatingSelf 事务内局部无损摘除
  //   ruby → 连续文本 100% 命中完整含汉字句型 → 立即重贴段级缓存注音；关「文」展开保留子节点不伤「ふ」。
  const FURI_MAX_PARAS = 400;
  const FURI_BATCH_SIZE = 14;
  const FURI_PARA_SEL = 'h1, h2, h3, p, li, dd, td, blockquote, figcaption';
  const furiLim = { n: 3, gap: 160, active: 0, winStart: 0, winCount: 0, queue: [] };
  const furi = {
    on: false,
    btnEl: null,
    gen: 0,
    levelFilter: 'all',       // 'all' | 'N3+' | 'N2+' | 'N1_only' | 'vocab_only'
    pitchOn: true,            // jpFuriPitch（默认开启拍节音调折线）
    annotated: [],            // 已注音段落元素列表
    paraSet: new WeakSet(),   // 段落去重集
    paraTokens: new WeakMap(),// 段落 → 最近一次归一化注音 token 数组（供「先ふ后文」秒级重贴）
    scheduler: null,          // IntersectionObserver 首屏流式调度器
    articleMo: null,          // 正文局部防死循环 MutationObserver
  };

  function withPluginSelfMutation(fn) {
    const nk = newsKit();
    if (nk && typeof nk.runWithGlobalSelfMutation === 'function') {
      return nk.runWithGlobalSelfMutation(fn, furi.articleMo);
    }
    if (furi.articleMo && typeof furi.articleMo.withSelfMutation === 'function') {
      return furi.articleMo.withSelfMutation(fn);
    }
    return fn();
  }

  function replaceElementWithNodes(targetEl, replacementNodes) {
    if (!targetEl) return;
    const list = Array.isArray(replacementNodes) ? replacementNodes : [replacementNodes];
    if (typeof targetEl.replaceWith === 'function') {
      targetEl.replaceWith.apply(targetEl, list);
      return;
    }
    const parent = targetEl.parentNode;
    if (!parent) return;
    if (typeof parent.insertBefore === 'function' && typeof parent.removeChild === 'function') {
      for (let i = 0; i < list.length; i++) {
        if (list[i]) parent.insertBefore(list[i], targetEl);
      }
      parent.removeChild(targetEl);
      return;
    }
    if (Array.isArray(parent.children)) {
      const idx = parent.children.indexOf(targetEl);
      if (idx >= 0) {
        for (let i = 0; i < list.length; i++) {
          if (list[i]) list[i].parentNode = parent;
        }
        parent.children.splice.apply(parent.children, [idx, 1].concat(list.filter(Boolean)));
        targetEl.parentNode = null;
      }
    }
  }

  function normalizeElementTextNodes(el) {
    if (!el) return;
    try {
      if (typeof el.normalize === 'function') {
        el.normalize();
        return;
      }
    } catch (_) {}
    // 轻量 DOM 桩兜底：合并相邻 nodeType===3 文本节点
    const kids = el.childNodes || el.children;
    if (!Array.isArray(kids) || kids.length < 2) return;
    for (let i = kids.length - 1; i > 0; i--) {
      const cur = kids[i];
      const prev = kids[i - 1];
      if (cur && prev && cur.nodeType === 3 && prev.nodeType === 3) {
        const merged = String(prev.nodeValue || prev.textContent || '') + String(cur.nodeValue || cur.textContent || '');
        prev.nodeValue = merged;
        prev.textContent = merged;
        kids.splice(i, 1);
        cur.parentNode = null;
      }
    }
  }

  function furiLimiterPump(lim) {
    if (!lim.queue.length) return;
    const now = Date.now();
    if (now - lim.winStart >= lim.gap) { lim.winStart = now; lim.winCount = 0; }
    if (lim.active >= lim.n || lim.winCount >= lim.n) {
      const wait = Math.max(0, lim.winStart + lim.gap - now);
      setTimeout(function () { furiLimiterPump(lim); }, wait);
      return;
    }
    while (lim.queue.length && lim.active < lim.n && lim.winCount < lim.n) {
      const job = lim.queue.shift();
      lim.active++;
      lim.winCount++;
      try { job(); } catch (_) { lim.active--; }
    }
  }
  function furiLimiterRun(fn) {
    return new Promise(function (resolve) {
      furiLim.queue.push(function () {
        Promise.resolve()
          .then(fn)
          .then(function (v) { furiLim.active--; furiLimiterPump(furiLim); resolve(v); },
                function () { furiLim.active--; furiLimiterPump(furiLim); resolve(null); });
      });
      furiLimiterPump(furiLim);
    });
  }

  // P1.2：优先复用 __JP_NEWS_KIT__ 统一假名/送假名/拍节/音调纯函数（单测沙箱未预载 content-news.js 时保留极简兜底）
  function kataToHira(s) {
    const nk = newsKit();
    if (nk && typeof nk.kataToHira === 'function') return nk.kataToHira(s);
    return String(s || '').replace(/[\u30A1-\u30F6]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0x60); });
  }

  const KANJI_SINGLE_RE = /[一-龯々〆ヶ]/;
  function splitOkuriganaSegments(surface, reading) {
    const nk = newsKit();
    if (nk && typeof nk.splitOkuriganaSegments === 'function') return nk.splitOkuriganaSegments(surface, reading);
    const surf = String(surface || ''), readHira = kataToHira(reading || '');
    if (!surf) return [];
    if (!readHira || surf === String(reading || '') || !KANJI_ANY_RE.test(surf) || kataToHira(surf) === readHira) return [{ text: surf }];
    let pLen = 0, sLen = 0;
    while (pLen < surf.length && pLen < readHira.length && !KANJI_SINGLE_RE.test(surf.charAt(pLen)) && kataToHira(surf.charAt(pLen)) === readHira.charAt(pLen)) pLen++;
    while (sLen < surf.length - pLen && sLen < readHira.length - pLen - 1 && !KANJI_SINGLE_RE.test(surf.charAt(surf.length - 1 - sLen)) && kataToHira(surf.charAt(surf.length - 1 - sLen)) === readHira.charAt(readHira.length - 1 - sLen)) sLen++;
    const out = [];
    if (pLen) out.push({ text: surf.slice(0, pLen) });
    const midSurf = surf.slice(pLen, surf.length - sLen), midRead = readHira.slice(pLen, readHira.length - sLen);
    if (midSurf) out.push(KANJI_ANY_RE.test(midSurf) && midRead ? { text: midSurf, ruby: midRead } : { text: midSurf });
    if (sLen) out.push({ text: surf.slice(surf.length - sLen) });
    return out;
  }

  function splitKanaMorae(kana) {
    const nk = newsKit();
    if (nk && typeof nk.splitKanaMorae === 'function') return nk.splitKanaMorae(kana);
    const morae = [], s = String(kana || '');
    for (let i = 0; i < s.length; i++) {
      if (morae.length > 0 && /^[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]$/.test(s.charAt(i))) morae[morae.length - 1] += s.charAt(i);
      else morae.push(s.charAt(i));
    }
    return morae;
  }

  function parsePitchAccentNumber(pitch) {
    const nk = newsKit();
    if (nk && typeof nk.parsePitchAccentNumber === 'function') return nk.parsePitchAccentNumber(pitch);
    if (typeof pitch === 'number' && Number.isFinite(pitch) && pitch >= 0) return Math.floor(pitch);
    if (typeof pitch === 'string') { const m = pitch.match(/\d+/); if (m) return parseInt(m[0], 10); }
    return null;
  }

  // 在 <rt> 内用纯 DOM API 构建拍节声调折线（严禁 innerHTML，且 rt.textContent 恒等于原假名）
  function appendPitchMoraSpans(rt, kana, accentNum) {
    const morae = splitKanaMorae(kana);
    if (!morae.length || accentNum == null || accentNum < 0) {
      rt.textContent = kana;
      return;
    }
    for (let i = 0; i < morae.length; i++) {
      let isHigh = false;
      let isDrop = false;
      if (accentNum === 0) {
        isHigh = morae.length === 1 ? true : (i >= 1);
      } else if (accentNum === 1) {
        isHigh = (i === 0);
        isDrop = (i === 0);
      } else {
        isHigh = (i >= 1 && i < accentNum);
        isDrop = (i === accentNum - 1);
      }
      const sp = document.createElement('span');
      sp.className = isHigh ? (isDrop ? 'jpt-mora-h jpt-mora-drop' : 'jpt-mora-h') : 'jpt-mora-l';
      sp.textContent = morae[i];
      rt.appendChild(sp);
    }
  }

  // 页面级四态注音 + 拍节声调样式（懒注入：仅在真正开启注音时挂载一次，避免初始化污染 head 计数）
  const FURI_PAGE_STYLE_ID = 'jpt-furi-style';
  let furiPageStyleEl = null;
  function furiEnsurePageStyle() {
    if (furiPageStyleEl && furiPageStyleEl.isConnected) return furiPageStyleEl;
    try {
      const existing = document.getElementById ? document.getElementById(FURI_PAGE_STYLE_ID) : null;
      if (existing) { furiPageStyleEl = existing; return existing; }
      const st = document.createElement('style');
      st.id = FURI_PAGE_STYLE_ID;
      st.textContent = [
        'ruby.jpt-ruby > rt { user-select: none; -webkit-user-select: none; }',
        'ruby.jpt-ruby-name > rt { color: #0d9488 !important; }',
        'span.jpt-vocab-glow { background: rgba(245, 158, 11, 0.14); border-bottom: 1.5px solid rgba(245, 158, 11, 0.68); border-radius: 2px; padding: 0 1px; transition: background 0.15s ease; }',
        'span.jpt-vocab-glow ruby.jpt-ruby-vocab > rt.jpt-rt-hover { opacity: 0; transition: opacity 0.14s ease; color: #d97706 !important; }',
        'span.jpt-vocab-glow:hover ruby.jpt-ruby-vocab > rt.jpt-rt-hover { opacity: 1; }',
        'ruby.jpt-ruby rt .jpt-mora-h { border-top: 1.5px solid rgba(239, 68, 68, 0.78); padding-top: 0.5px; }',
        'ruby.jpt-ruby rt .jpt-mora-drop { border-right: 1.5px solid rgba(239, 68, 68, 0.85); padding-right: 1px; margin-right: 0.5px; }',
        'ruby.jpt-ruby rt .jpt-mora-l { border-top: 1.5px solid transparent; padding-top: 0.5px; }',
      ].join('\n');
      (document.head || document.documentElement).appendChild(st);
      furiPageStyleEl = st;
    } catch (_) {
      furiPageStyleEl = null;
    }
    return furiPageStyleEl;
  }

  // 竖排页 Ruby 页面级样式（v1.6.3 保留，与 E3/E3b 100% 兼容）
  const VT_PAGE_STYLE_ID = 'jpt-vt-style';
  let vtPageStyleEl = null;
  function vtEnsurePageStyle() {
    if (vtPageStyleEl && vtPageStyleEl.isConnected) return vtPageStyleEl;
    try {
      vtPageStyleEl = document.createElement('style');
      vtPageStyleEl.id = VT_PAGE_STYLE_ID;
      vtPageStyleEl.textContent =
        '[writing-mode^="vertical"] ruby { ruby-position: over; ruby-align: center; }' +
        '[writing-mode^="vertical"] ruby rt { writing-mode: inherit; font-size: 0.55em; }';
      (document.head || document.documentElement).appendChild(vtPageStyleEl);
    } catch (_) {
      vtPageStyleEl = null;
    }
    return vtPageStyleEl;
  }

  // 构建 <ruby class="jpt-ruby" data-jpt-ruby="1" data-orig="词">词<rt>假名</rt></ruby>：
  // 纯 DOM API 组装，完全兼容 v1.6.3 furiBuildRuby(w, kana, isVertical) 三参调用及 E1/E2 断言！
  function furiBuildRuby(w, kana, isVertical, opts) {
    const o = (opts && typeof opts === 'object') ? opts : null;
    const state = o && o.state ? String(o.state) : 'annotate';
    const ruby = document.createElement('ruby');
    ruby.className = 'jpt-ruby' +
      (state === 'name' ? ' jpt-ruby-name' : '') +
      (state === 'vocab' ? ' jpt-ruby-vocab' : '');
    ruby.setAttribute('data-jpt-ruby', '1');
    ruby.setAttribute('data-orig', String(w));
    if (o && o.lemma) ruby.setAttribute('data-lemma', String(o.lemma));
    if (o && o.word) ruby.setAttribute('data-word', String(o.word));
    if (o && o.jlpt) ruby.setAttribute('data-jlpt', String(o.jlpt));
    ruby.appendChild(document.createTextNode(w));

    const rt = document.createElement('rt');
    if (state === 'vocab') rt.className = 'jpt-rt-hover';
    const color = state === 'name' ? '#0d9488' : (state === 'vocab' ? '#d97706' : '#8a8a97');
    rt.style.cssText = isVertical
      ? ('writing-mode:inherit;font-size:0.55em;color:' + color + ';font-weight:400;line-height:1;')
      : ('font-size:0.45em;color:' + color + ';font-weight:400;line-height:1;');

    const accentNum = (o && o.pitch != null && furi.pitchOn !== false) ? parsePitchAccentNumber(o.pitch) : null;
    if (accentNum != null) {
      ruby.setAttribute('data-pitch', String(accentNum));
      appendPitchMoraSpans(rt, kana, accentNum);
    } else {
      rt.textContent = kana;
    }

    if (isVertical) {
      try { ruby.style.setProperty('ruby-position', 'over'); } catch (_) {}
    }
    ruby.appendChild(rt);
    return ruby;
  }

  // 根据归一化四态 token 直接向目标容器追加 DOM 节点（零嵌套 DocumentFragment，既省分配又兼容轻量 DOM 桩）
  function furiAppendTokenTo(container, tok, isVertical) {
    const surface = String(tok.w || tok.surface || tok.text || '');
    const kana = String(tok.kana || tok.reading || '');
    const state = String(tok.state || 'annotate');
    const lemma = String(tok.lemma || surface);
    if (!surface) return;
    if (state === 'hidden' || !kana || kana === surface || !KANJI_ANY_RE.test(surface)) {
      container.appendChild(document.createTextNode(surface));
      return;
    }
    let segs = null;
    if (Array.isArray(tok.segments) && tok.segments.length) {
      const joined = tok.segments.map(function (s) { return String((s && s.text) || ''); }).join('');
      if (joined === surface) segs = tok.segments;
    }
    if (!segs) segs = splitOkuriganaSegments(surface, kana);
    const kanjiRubySegs = segs.filter(function (s) { return s && s.ruby; });
    const passPitch = kanjiRubySegs.length === 1 ? tok.pitch : null;

    const buildInner = function (targetContainer) {
      for (let i = 0; i < segs.length; i++) {
        const seg = segs[i];
        if (!seg || !seg.text) continue;
        if (seg.ruby && seg.ruby !== seg.text && KANJI_ANY_RE.test(seg.text)) {
          targetContainer.appendChild(furiBuildRuby(seg.text, seg.ruby, isVertical, {
            state: state,
            lemma: lemma,
            word: surface,
            jlpt: tok.jlpt || '',
            pitch: passPitch != null ? passPitch : seg.pitch,
          }));
        } else {
          targetContainer.appendChild(document.createTextNode(seg.text));
        }
      }
    };

    if (state === 'vocab') {
      const wrap = document.createElement('span');
      wrap.className = 'jpt-vocab-glow';
      wrap.setAttribute('data-jpt-vocab', '1');
      wrap.setAttribute('data-word', surface);
      wrap.setAttribute('data-lemma', lemma);
      buildInner(wrap);
      container.appendChild(wrap);
      return;
    }
    buildInner(container);
  }

  function furiBuildTokenFragment(tok, isVertical) {
    const frag = document.createDocumentFragment();
    furiAppendTokenTo(frag, tok, isVertical);
    return frag;
  }

  // 兼容旧式单块分词兜底（当 SW 尚未提供 FURIGANA_ANNOTATE_BATCH 时平滑退化）
  function furiSegmentChunk(text) {
    return furiLimiterRun(function () {
      if (!ctxAlive()) return Promise.resolve(null);
      return chrome.runtime.sendMessage({ type: 'SEGMENT_SENTENCE', text: text }).catch(function () { return null; });
    }).then(function (res) {
      return res && res.ok && Array.isArray(res.tokens) ? res.tokens : [];
    });
  }

  function furiSplitChunks(text) {
    const s = String(text || '');
    if (s.length <= 280) return [s];
    const chunks = [];
    let rest = s;
    while (rest.length > 280) {
      let cut = -1;
      for (let i = 279; i >= 140; i--) {
        if ('。．！？!?…」』\n'.indexOf(rest.charAt(i)) >= 0) { cut = i + 1; break; }
      }
      if (cut < 0) cut = 280;
      chunks.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    if (rest) chunks.push(rest);
    return chunks;
  }

  function normalizeBatchTokenList(rawParaItem) {
    const rawList = Array.isArray(rawParaItem)
      ? rawParaItem
      : (rawParaItem && Array.isArray(rawParaItem.tokens) ? rawParaItem.tokens
        : (rawParaItem && Array.isArray(rawParaItem.items) ? rawParaItem.items
          : (rawParaItem && Array.isArray(rawParaItem.annotations) ? rawParaItem.annotations : [])));
    const out = [];
    for (let i = 0; i < rawList.length; i++) {
      const t = rawList[i];
      if (!t) continue;
      const w = String(t.surface || t.w || t.word || t.text || '');
      const kana = String(t.reading || t.kana || '');
      if (!w) continue;
      const state = String(t.state || 'annotate');
      if (state === 'hidden') continue;
      if (!kana || kana === w || !KANJI_ANY_RE.test(w)) continue;
      out.push({
        w: w,
        kana: kana,
        lemma: String(t.lemma || t.base || w),
        jlpt: t.jlpt || t.level || '',
        state: state,
        pitch: t.pitch != null ? t.pitch : null,
        segments: Array.isArray(t.segments) ? t.segments : null,
      });
    }
    return out;
  }

  // tokens → 首字索引：支持单字汉字词（如「相[しょう]」「案[あん]」）及长词优先匹配
  function furiTokenMap(tokens) {
    const map = new Map();
    const seenKey = new Set();
    for (const t of tokens || []) {
      const w = t && typeof (t.w || t.surface) === 'string' ? String(t.w || t.surface) : '';
      const kana = t && typeof (t.kana || t.reading) === 'string' ? String(t.kana || t.reading) : '';
      const state = (t && t.state) ? String(t.state) : 'annotate';
      if (!w || state === 'hidden' || !kana || kana === w) continue;
      if (!KANJI_ANY_RE.test(w)) continue;
      if (seenKey.has(w)) continue;
      seenKey.add(w);
      const key = w.charAt(0);
      let arr = map.get(key);
      if (!arr) { arr = []; map.set(key, arr); }
      arr.push({
        w: w,
        kana: kana,
        lemma: String((t && t.lemma) || w),
        jlpt: (t && t.jlpt) || '',
        state: state,
        pitch: t && t.pitch != null ? t.pitch : null,
        segments: (t && Array.isArray(t.segments)) ? t.segments : null,
      });
    }
    for (const arr of map.values()) arr.sort(function (a, b) { return b.w.length - a.w.length; });
    return map;
  }

  function furiAnnotateTextNode(node, map, isVertical) {
    const text = node.nodeValue || '';
    if (!text) return false;
    let i = 0;
    let changed = false;
    let plain = '';
    const frag = document.createDocumentFragment();
    const flushPlain = function () {
      if (plain) { frag.appendChild(document.createTextNode(plain)); plain = ''; }
    };
    while (i < text.length) {
      const cands = map.get(text.charAt(i));
      let hit = null;
      if (cands) {
        for (let k = 0; k < cands.length; k++) {
          if (text.startsWith(cands[k].w, i)) { hit = cands[k]; break; }
        }
      }
      if (hit) {
        flushPlain();
        furiAppendTokenTo(frag, hit, isVertical);
        i += hit.w.length;
        changed = true;
      } else {
        plain += text.charAt(i);
        i++;
      }
    }
    if (!changed) return false;
    flushPlain();
    const parent = node.parentNode;
    if (!parent) return false;
    parent.replaceChild(frag, node);
    return true;
  }

  // 收集段内可注音纯文本节点：
  // 关键升级（#14 §4.2）：放开对 .jp-gram 的排斥（仅排斥 ruby, rt, rp, [data-jpt-bilingual] 等），
  // 使「先开『文』再开『ふ』」时 .jp-gram 内部的汉字词正常获得 <ruby> 注音，外层虚线下划线不中断！
  function furiCollectTextNodesInPara(el) {
    const nodes = [];
    try {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          try {
            const v = n.nodeValue || '';
            if (!v.trim()) return NodeFilter.FILTER_REJECT;
            const p = n.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            if (p.closest && p.closest('ruby, rt, rp, script, style, noscript, template, textarea, svg, [data-jpt-bilingual], ' + EDITABLE_SEL)) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          } catch (_) { return NodeFilter.FILTER_REJECT; }
        },
      });
      let cur = null;
      while ((cur = walker.nextNode())) nodes.push(cur);
    } catch (_) {
      // 轻量 DOM 桩递归回退
      const walkFallback = function (rootNode) {
        const kids = rootNode && (rootNode.childNodes || rootNode.children);
        if (!Array.isArray(kids)) return;
        for (let i = 0; i < kids.length; i++) {
          const ch = kids[i];
          if (!ch) continue;
          if (ch.nodeType === 3) {
            if (String(ch.nodeValue || '').trim()) nodes.push(ch);
          } else if (ch.nodeType === 1) {
            const tag = String(ch.tagName || ch.tag || '').toLowerCase();
            if (tag === 'ruby' || tag === 'rt' || tag === 'rp' || tag === 'script' || tag === 'style') continue;
            if (ch.getAttribute && ch.getAttribute('data-jpt-bilingual') === '1') continue;
            walkFallback(ch);
          }
        }
      };
      walkFallback(el);
    }
    return nodes;
  }

  function furiApplyTokensToElement(el, tokens, isVertical) {
    if (!el || !tokens || !tokens.length) return false;
    const map = furiTokenMap(tokens);
    if (!map.size) return false;
    const isV = isVertical != null ? !!isVertical : isVerticalWritingMode(el);
    if (isV) vtEnsurePageStyle();
    furiEnsurePageStyle();
    const nodes = furiCollectTextNodesInPara(el);
    if (!nodes.length) return false;
    let any = false;
    withPluginSelfMutation(function () {
      for (let i = 0; i < nodes.length; i++) {
        try { if (furiAnnotateTextNode(nodes[i], map, isV)) any = true; } catch (_) {}
      }
      if (any) {
        el.setAttribute('data-jpt-furigana', '1');
        if (isV) el.setAttribute('data-jpt-vt', '1');
        furi.paraTokens.set(el, tokens);
        if (!furi.paraSet.has(el)) {
          furi.paraSet.add(el);
          furi.annotated.push(el);
          // 防止 X 无限滚动虚拟化卸载节点内存泄漏：定期清理已脱离 DOM 的引用
          if (furi.annotated.length > 160) {
            furi.annotated = furi.annotated.filter(function (n) { return n && n.isConnected !== false; });
          }
        }
      }
    });
    return any;
  }

  // 无损卸载单段注音（#14 §4.1）：严禁读取 ruby.textContent 或回滚 innerHTML！
  // 严格读取 data-orig（兜底仅拼 nodeType===3 直接子文本节点），还原纯文本后 normalize()，
  // 100% 保护同段外层的 .jp-gram 句型高亮与宿主页面事件绑定！
  function collectElementsByAttr(rootEl, tagLower, attrName) {
    const found = [];
    if (!rootEl) return found;
    try {
      if (typeof rootEl.querySelectorAll === 'function') {
        const qs = rootEl.querySelectorAll(tagLower + '[' + attrName + '="1"]');
        if (qs && qs.length) return Array.prototype.slice.call(qs);
      }
    } catch (_) {}
    const walk = function (node) {
      const kids = node && (node.childNodes || node.children);
      if (!Array.isArray(kids)) return;
      for (let i = 0; i < kids.length; i++) {
        const ch = kids[i];
        if (!ch || ch.nodeType !== 1) continue;
        walk(ch);
        const tg = String(ch.tagName || ch.tag || '').toLowerCase();
        if (tg === tagLower && ch.getAttribute && ch.getAttribute(attrName) === '1') {
          found.push(ch);
        }
      }
    };
    walk(rootEl);
    return found;
  }

  function snapshotTokensFromExistingRubies(el) {
    const rubies = collectElementsByAttr(el, 'ruby', 'data-jpt-ruby');
    const tokens = [];
    for (let i = 0; i < rubies.length; i++) {
      const rb = rubies[i];
      const orig = rb.getAttribute('data-orig') || '';
      const rt = (rb.querySelector && rb.querySelector('rt')) || (rb.children && rb.children[1]) || null;
      const kana = rt ? String(rt.textContent || '') : '';
      if (!orig || !kana) continue;
      const cls = String(rb.className || '');
      const state = cls.indexOf('jpt-ruby-name') >= 0 ? 'name' : (cls.indexOf('jpt-ruby-vocab') >= 0 ? 'vocab' : 'annotate');
      const pitchAttr = rb.getAttribute('data-pitch');
      tokens.push({
        w: orig,
        kana: kana,
        lemma: rb.getAttribute('data-lemma') || orig,
        state: state,
        pitch: pitchAttr != null && pitchAttr !== '' ? Number(pitchAttr) : null,
      });
    }
    return tokens;
  }

  function furiUnwrapElement(el, keepTokenCache) {
    if (!el) return false;
    let changed = false;
    withPluginSelfMutation(function () {
      const rubies = collectElementsByAttr(el, 'ruby', 'data-jpt-ruby');
      const parentsToNorm = new Set();
      for (let i = 0; i < rubies.length; i++) {
        const rb = rubies[i];
        const p = rb.parentNode;
        const orig = rb.getAttribute('data-orig') ||
          Array.prototype.slice.call(rb.childNodes || rb.children || [])
            .filter(function (n) { return n && n.nodeType === 3; })
            .map(function (n) { return n.nodeValue || n.textContent || ''; })
            .join('');
        replaceElementWithNodes(rb, [document.createTextNode(orig)]);
        if (p) parentsToNorm.add(p);
        changed = true;
      }
      const glows = collectElementsByAttr(el, 'span', 'data-jpt-vocab');
      for (let k = 0; k < glows.length; k++) {
        const sp = glows[k];
        const p2 = sp.parentNode;
        const kids = Array.prototype.slice.call(sp.childNodes || sp.children || []);
        replaceElementWithNodes(sp, kids);
        if (p2) parentsToNorm.add(p2);
        changed = true;
      }
      parentsToNorm.add(el);
      for (const pn of parentsToNorm) normalizeElementTextNodes(pn);
      try {
        el.removeAttribute('data-jpt-furigana');
        el.removeAttribute('data-jpt-vt');
      } catch (_) {}
      if (!keepTokenCache) {
        furi.paraTokens.delete(el);
        furi.paraSet.delete(el);
      }
    });
    return changed;
  }

  async function furiLoadPrefs() {
    try {
      if (chrome && chrome.storage && chrome.storage.local && chrome.storage.local.get) {
        const d = await chrome.storage.local.get(['jpFuriLevel', 'jpFuriPitch']);
        if (d && typeof d.jpFuriLevel === 'string' && d.jpFuriLevel) {
          furi.levelFilter = d.jpFuriLevel;
        }
        if (d && typeof d.jpFuriPitch === 'boolean') {
          furi.pitchOn = d.jpFuriPitch;
        }
      }
    } catch (_) {}
  }

  function extractCleanTextForFuri(el) {
    const nk = newsKit();
    if (nk && typeof nk.extractCleanParagraphText === 'function') {
      return nk.extractCleanParagraphText(el);
    }
    return readParaText(el);
  }

  // 批量请求 SW FURIGANA_ANNOTATE_BATCH（若 SW 返回不支持/空，平滑降级 SEGMENT_SENTENCE）
  async function furiAnnotateBatchElements(elements, gen) {
    if (!elements || !elements.length || gen !== furi.gen) return 0;
    const validEls = [];
    const texts = [];
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      if (!el || !el.isConnected) continue;
      if (el.getAttribute && el.getAttribute('data-jpt-furigana') === '1') continue;
      const t = extractCleanTextForFuri(el);
      if (!t || t.length < 2 || !looksJapanese(t)) continue;
      validEls.push(el);
      texts.push(t.slice(0, 1200));
    }
    if (!validEls.length) return 0;

    let batchRes = null;
    try {
      if (ctxAlive()) {
        batchRes = await furiLimiterRun(function () {
          return chrome.runtime.sendMessage({
            type: 'FURIGANA_ANNOTATE_BATCH',
            texts: texts,
            levelFilter: furi.levelFilter || 'all',
            includePitch: furi.pitchOn !== false,
          }).catch(function () { return null; });
        });
      }
    } catch (_) { batchRes = null; }
    if (gen !== furi.gen) return 0;

    const batchArr = batchRes && batchRes.ok !== false
      ? (batchRes.paragraphs || batchRes.results || batchRes.items || batchRes.annotations || batchRes.data || null)
      : null;

    let count = 0;
    if (Array.isArray(batchArr) && batchArr.length === validEls.length) {
      for (let i = 0; i < validEls.length; i++) {
        if (gen !== furi.gen) break;
        const toks = normalizeBatchTokenList(batchArr[i]);
        if (toks.length && furiApplyTokensToElement(validEls[i], toks)) count++;
      }
      return count;
    }

    // 兜底路径：逐段调 SEGMENT_SENTENCE + 本地送假名剥离
    for (let i = 0; i < validEls.length; i++) {
      if (gen !== furi.gen) break;
      const el = validEls[i];
      const chunks = furiSplitChunks(texts[i]);
      const lists = await Promise.all(chunks.map(function (c) { return furiSegmentChunk(c); }));
      if (gen !== furi.gen || !el.isConnected) continue;
      const flat = [].concat.apply([], lists);
      if (flat.length && furiApplyTokensToElement(el, flat)) count++;
    }
    return count;
  }

  // 收集正文段落（接入 __JP_NEWS_KIT__ 十大日媒规则 + 文本密度退避 + 自动跳过 NHK Easy 原生 <ruby>）
  function furiCollectParagraphs() {
    const nk = newsKit();
    if (nk && typeof nk.extractArticleElements === 'function') {
      try {
        const raw = nk.extractArticleElements(document, location.href, {
          maxCount: FURI_MAX_PARAS,
          minLen: 4,
          maxLen: 1400,
          skipNativeRuby: true,
        });
        const items = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.elements) ? raw.elements : []);
        if (items.length > 0) {
          const filtered = items
            .map(function (item) { return (item && item.el) ? item.el : item; })
            .filter(function (el) {
              return el && !inEditable(el) && !(el.closest && el.closest('[data-jpt-furigana],[data-jpt-bilingual]'));
            });
          let container = (raw && raw.container) || null;
          if (!container && typeof nk.findBestContainerByDensity === 'function') {
            const rule = typeof nk.matchNewsSiteRule === 'function' ? nk.matchNewsSiteRule(location.href, document) : null;
            container = nk.findBestContainerByDensity(document, rule);
          }
          return { list: filtered.slice(0, FURI_MAX_PARAS), capped: filtered.length >= FURI_MAX_PARAS, container: container };
        }
      } catch (_) {}
    }

    let root = null;
    try { root = document.querySelector('main') || document.querySelector('article') || document.body; } catch (_) {}
    if (!root) return { list: [], capped: false, container: null };
    let raw = [];
    try { raw = Array.prototype.slice.call(root.querySelectorAll(FURI_PARA_SEL)); } catch (_) {}
    const rawSet = new Set(raw);
    const list = [];
    for (const el of raw) {
      if (list.length >= FURI_MAX_PARAS) return { list: list, capped: true, container: root };
      try {
        if (inEditable(el)) continue;
        if (el.closest && el.closest('[data-jpt-furigana],[data-jpt-bilingual]')) continue;
        if (nk && typeof nk.hasNativeRuby === 'function' && nk.hasNativeRuby(el)) continue;
        let nested = false;
        for (let anc = el.parentElement; anc && anc !== root; anc = anc.parentElement) {
          if (rawSet.has(anc)) { nested = true; break; }
        }
        if (nested) continue;
        if (el.checkVisibility && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: false })) continue;
        const text = extractCleanTextForFuri(el);
        if (text.length < 4 || text.length > 1400) continue;
        if (!looksJapanese(text)) continue;
        list.push(el);
      } catch (_) {}
    }
    return { list: list, capped: false, container: root };
  }

  function furiDisconnectObservers() {
    if (furi.scheduler && typeof furi.scheduler.disconnect === 'function') {
      try { furi.scheduler.disconnect(); } catch (_) {}
    }
    furi.scheduler = null;
    if (furi.articleMo && typeof furi.articleMo.disconnect === 'function') {
      try { furi.articleMo.disconnect(); } catch (_) {}
    }
    furi.articleMo = null;
  }

  // 开启：IntersectionObserver(rootMargin:'600px 0px') 首屏极速批量调度 + 正文局部三重防死循环 MO
  async function furiRun() {
    const gen = ++furi.gen;
    furiDisconnectObservers();
    await furiLoadPrefs();
    if (gen !== furi.gen) return;

    showHint('智能注音中…');
    const coll = furiCollectParagraphs();
    const paras = coll.list;
    if (!paras.length) {
      showHint('未检测到可注音日文段落');
      return;
    }

    const nk = newsKit();
    let firstWaveHinted = false;
    let totalDone = 0;

    if (nk && typeof nk.createViewportStreamScheduler === 'function') {
      furi.scheduler = nk.createViewportStreamScheduler(function (batch) {
        if (gen !== furi.gen || !batch || !batch.length) return Promise.resolve(0);
        return furiAnnotateBatchElements(batch, gen).then(function (n) {
          if (gen !== furi.gen) return 0;
          totalDone += n;
          if (!firstWaveHinted) {
            firstWaveHinted = true;
            showHint('首屏注音已就绪' + (totalDone ? '（' + totalDone + ' 段）' : ''));
          }
          return n;
        }).catch(function () { return 0; });
      }, {
        rootMargin: '600px 0px',
        batchSize: FURI_BATCH_SIZE,
        concurrency: 2,
      });
      furi.scheduler.observeAll(paras);
    } else {
      for (let i = 0; i < paras.length; i += FURI_BATCH_SIZE) {
        if (gen !== furi.gen) return;
        totalDone += await furiAnnotateBatchElements(paras.slice(i, i + FURI_BATCH_SIZE), gen);
      }
      if (gen === furi.gen) {
        showHint('注音完成 ' + totalDone + ' 段' + (coll.capped ? '（已注音前 ' + FURI_MAX_PARAS + ' 段）' : ''));
      }
    }

    // 挂载正文容器局部三重防死循环 MutationObserver（SPA 懒加载/展开全文/X 无限滚动自动补注音）
    if (gen === furi.gen && nk && typeof nk.createSafeArticleObserver === 'function') {
      const targetRoot = coll.container || document.querySelector('article') || document.querySelector('main') || document.body;
      const siteRule = typeof nk.matchNewsSiteRule === 'function' ? nk.matchNewsSiteRule(location.href, document) : null;
      if (targetRoot) {
        furi.articleMo = nk.createSafeArticleObserver(targetRoot, function (addedParas) {
          if (!furi.on || gen !== furi.gen || !addedParas || !addedParas.length) return;
          if (furi.scheduler && typeof furi.scheduler.observeAll === 'function') furi.scheduler.observeAll(addedParas);
          else furiAnnotateBatchElements(addedParas, gen).catch(function () {});
        }, { debounceMs: 300, paraSelector: (siteRule && siteRule.paraSelector) || undefined });
      }
    }
  }

  function furiOff() {
    furi.gen++;
    furiDisconnectObservers();
    for (let i = 0; i < furi.annotated.length; i++) {
      const el = furi.annotated[i];
      try { if (el) furiUnwrapElement(el, false); } catch (_) {}
    }
    furi.annotated.length = 0;
    furi.paraSet = new WeakSet();
    furi.paraTokens = new WeakMap();
    furiLim.queue.length = 0;
  }

  function furiRefresh() {
    if (!furi.on) return;
    furiOff();
    furiRun().catch(function () {});
  }

  function furiToggle() {
    if (furi.on) {
      furi.on = false;
      if (furi.btnEl) furi.btnEl.classList.remove('jp-on');
      furiOff();
      showHint('已撤销注音');
    } else {
      furi.on = true;
      if (furi.btnEl) furi.btnEl.classList.add('jp-on');
      furiRun().catch(function () {
        furi.on = false;
        if (furi.btnEl) furi.btnEl.classList.remove('jp-on');
      });
    }
  }

  // 监听设置页 jpFuriLevel / jpFuriPitch 实时变更，无需刷新网页即时生效
  try {
    if (chrome && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area && area !== 'local') return;
        let dirty = false;
        if (changes && changes.jpFuriLevel) {
          furi.levelFilter = String(changes.jpFuriLevel.newValue || 'all');
          dirty = true;
        }
        if (changes && changes.jpFuriPitch) {
          furi.pitchOn = changes.jpFuriPitch.newValue !== false;
          dirty = true;
        }
        if (dirty && furi.on) furiRefresh();
      });
    }
  } catch (_) {}

  function isDedicatedVideoReadingExcluded() {
    const plat = vpPlatform();
    return ytIsWatch() || plat === 'bilibili' || plat === 'twitch' || siteDisabled();
  }

  // —— 可折叠边缘悬浮条（v1.9.0）：将「ふ」「文」「対」收拢为紧凑胶囊，自动避让 X 右下角抽屉 ——
  const FAB_COLLAPSED_KEY = 'jpFabCollapsed';
  const fabDock = { root: null, items: null, handle: null, collapsed: true };
  function ensureFabDock() {
    if (!shadow) return null;
    if (fabDock.root && fabDock.root.isConnected) return fabDock.items;
    const dock = document.createElement('div');
    dock.className = 'jp-fab-dock' + (fabDock.collapsed ? ' jp-fab-collapsed' : '');
    const nk = newsKit();
    if (nk && typeof nk.isXSite === 'function' && nk.isXSite(location.href)) {
      dock.classList.add('jp-fab-on-x');
    }
    const handle = document.createElement('div');
    handle.className = 'jp-fab-handle';
    handle.textContent = 'あ';
    handle.title = '展开/收起日语阅读工具（ふ 注音 · 文 句型 · 対 双语）';
    handle.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      fabDock.collapsed = !fabDock.collapsed;
      dock.classList.toggle('jp-fab-collapsed', fabDock.collapsed);
      try {
        if (chrome && chrome.storage && chrome.storage.local && chrome.storage.local.set) {
          chrome.storage.local.set({ [FAB_COLLAPSED_KEY]: fabDock.collapsed }).catch(function () {});
        }
      } catch (_) {}
    });
    const items = document.createElement('div');
    items.className = 'jp-fab-items';
    dock.appendChild(handle);
    dock.appendChild(items);
    shadow.appendChild(dock);
    fabDock.root = dock;
    fabDock.items = items;
    fabDock.handle = handle;
    try {
      if (chrome && chrome.storage && chrome.storage.local && chrome.storage.local.get) {
        chrome.storage.local.get(FAB_COLLAPSED_KEY).then(function (d) {
          if (d && typeof d[FAB_COLLAPSED_KEY] === 'boolean') {
            fabDock.collapsed = d[FAB_COLLAPSED_KEY];
            dock.classList.toggle('jp-fab-collapsed', fabDock.collapsed);
          }
        }).catch(function () {});
      }
    } catch (_) {}
    return items;
  }
  function updateFabDockVisibility() {
    if (!fabDock.root) return;
    const show = !isDedicatedVideoReadingExcluded();
    fabDock.root.style.display = show ? '' : 'none';
    const nk = newsKit();
    if (nk && typeof nk.isXSite === 'function') {
      fabDock.root.classList.toggle('jp-fab-on-x', !!nk.isXSite(location.href));
    }
  }

  function furiBuildToggle() {
    if (!shadow || furi.btnEl) return;
    const container = ensureFabDock() || shadow;
    const b = document.createElement('div');
    b.className = 'jp-yt-toggle jp-furi';
    b.textContent = 'ふ';
    b.title = '四态智能注音 (Alt+F)：难词声调注音 / 生词琥珀微光 / 专名青标 / 熟词隐藏';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      furiToggle();
    });
    container.appendChild(b);
    furi.btnEl = b;
  }
  function furiUpdateVisibility() {
    try { ensureUi(); } catch (_) { return; }
    if (!shadow) return;
    furiBuildToggle();
    if (!furi.btnEl) return;
    const show = !isDedicatedVideoReadingExcluded();
    furi.btnEl.style.display = show ? '' : 'none';
    updateFabDockVisibility();
  }

  // —— 整页句型预标注（1.6.2 / v1.8.0 升级「先ふ后文」无损协调 + 按可视屏段去重 + 全屏防穿透）——
  const GRAM_BATCH = 20;
  const GRAM_BATCH_GAP = 160;
  const GRAM_MAX_PARAS = 400;
  const GRAM_PARA_SEL = 'h1, h2, h3, p, li, dd, td, blockquote, figcaption';
  const GRAM_TEXT_MAX = 1200;
  const GRAM_MOVE_MS = 200;
  const GRAM_SHOW_MS = 300;
  const GRAM_HIDE_MS = 400;
  const GRAM_MEAN_MAX = 80;
  const gram = {
    on: false,
    btnEl: null,
    gen: 0,
    spans: [],
    marked: new WeakSet(),
    itemByEl: new WeakMap(),
    seenNames: new Set(),    // v1.8.0：按「可视屏段桶::句型名」去重（同屏清爽不刷屏，滚到下屏仍可复现学习）
    cardEl: null,
    lastMove: 0,
    hoverEl: null,
    showTimer: 0,
    hideTimer: 0,
    enabled: false,
  };

  function gramScreenBucket(el) {
    try {
      const vh = Math.max(480, Number(window.innerHeight) || 800);
      const sy = Number(window.scrollY || window.pageYOffset || 0) || 0;
      const r = el && typeof el.getBoundingClientRect === 'function' ? el.getBoundingClientRect() : null;
      const absTop = sy + (r ? (Number(r.top) || 0) : 0);
      return Math.max(0, Math.floor(absTop / vh));
    } catch (_) {
      return 0;
    }
  }

  // 文本节点收集：跳过 rt / rp / [data-jpt-bilingual] / .jp-gram，但不跳过 ruby 基底汉字！
  // 这样即使该段先开了「ふ」，gramParaText 也能拿到 100% 完整连续的真实日文正文发给 GRAMMAR_SCAN。
  function gramTextNodes(el) {
    const nodes = [];
    try {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          try {
            const v = n.nodeValue || '';
            if (!v.trim()) return NodeFilter.FILTER_REJECT;
            const p = n.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            if (p.closest && p.closest('rt, rp, .jp-gram, [data-jpt-bilingual], script, style, noscript, template, textarea, svg, ' + EDITABLE_SEL)) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          } catch (_) { return NodeFilter.FILTER_REJECT; }
        },
      });
      let cur = null;
      while ((cur = walker.nextNode())) nodes.push({ node: cur, text: cur.nodeValue || '' });
    } catch (_) {
      const walkFallback = function (rootNode) {
        const kids = rootNode && (rootNode.childNodes || rootNode.children);
        if (!Array.isArray(kids)) return;
        for (let i = 0; i < kids.length; i++) {
          const ch = kids[i];
          if (!ch) continue;
          if (ch.nodeType === 3) {
            if (String(ch.nodeValue || '').trim()) nodes.push({ node: ch, text: ch.nodeValue || '' });
          } else if (ch.nodeType === 1) {
            const tg = String(ch.tagName || ch.tag || '').toLowerCase();
            if (tg === 'rt' || tg === 'rp' || tg === 'script' || tg === 'style') continue;
            if (ch.classList && ch.classList.contains('jp-gram')) continue;
            if (ch.getAttribute && ch.getAttribute('data-jpt-bilingual') === '1') continue;
            walkFallback(ch);
          }
        }
      };
      walkFallback(el);
    }
    return nodes;
  }
  function gramParaText(el) {
    let out = '';
    for (const x of gramTextNodes(el)) out += x.text;
    return out;
  }

  function gramCollectParagraphs() {
    const nk = newsKit();
    if (nk && typeof nk.extractArticleElements === 'function') {
      try {
        const raw = nk.extractArticleElements(document, location.href, {
          maxCount: GRAM_MAX_PARAS,
          minLen: 5,
          maxLen: GRAM_TEXT_MAX,
          skipNativeRuby: false,
        });
        const items = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.elements) ? raw.elements : []);
        if (items.length > 0) {
          const filtered = items
            .map(function (item) { return (item && item.el) ? item.el : item; })
            .filter(function (el) {
              return el && !inEditable(el) && !gram.marked.has(el);
            });
          return { list: filtered.slice(0, GRAM_MAX_PARAS), capped: filtered.length >= GRAM_MAX_PARAS };
        }
      } catch (_) {}
    }

    let root = null;
    try { root = document.querySelector('main') || document.querySelector('article') || document.body; } catch (_) {}
    if (!root) return { list: [], capped: false };
    let raw = [];
    try { raw = Array.prototype.slice.call(root.querySelectorAll(GRAM_PARA_SEL)); } catch (_) {}
    const rawSet = new Set(raw);
    const list = [];
    for (const el of raw) {
      if (list.length >= GRAM_MAX_PARAS) return { list: list, capped: true };
      try {
        if (inEditable(el)) continue;
        if (gram.marked.has(el)) continue;
        if (el.closest && el.closest('[data-jpt-bilingual]')) continue;
        let nested = false;
        for (let anc = el.parentElement; anc && anc !== root; anc = anc.parentElement) {
          if (rawSet.has(anc)) { nested = true; break; }
        }
        if (nested) continue;
        if (el.checkVisibility && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: false })) continue;
        const text = gramParaText(el);
        if (text.length < 5 || text.length > GRAM_TEXT_MAX) continue;
        if (!looksJapanese(text)) continue;
        list.push(el);
      } catch (_) {}
    }
    return { list: list, capped: false };
  }

  // 单段纯节点包裹（保留 vt.gramWrap(nodes, items) 签名，100% 兼容 test-content-vertical G1/G2）
  function gramWrapParagraph(nodes, items) {
    let wrapped = 0;
    const byNode = [];
    let ni = 0;
    let nodeStart = 0;
    for (const it of items) {
      const len = String(it.f || '').length;
      if (!len) continue;
      while (ni < nodes.length && nodeStart + nodes[ni].text.length <= it.pos) {
        nodeStart += nodes[ni].text.length;
        ni++;
      }
      if (ni >= nodes.length) break;
      const local = it.pos - nodeStart;
      if (local + len > nodes[ni].text.length) continue;
      const cur = byNode[ni] || (byNode[ni] = []);
      if (cur.length && it.pos < cur[cur.length - 1].end) continue;
      cur.push({ local: local, len: len, name: String(it.name || ''), it: it, end: it.pos + len });
    }
    for (let k = 0; k < byNode.length; k++) {
      const group = byNode[k];
      if (!group || !group.length) continue;
      const x = nodes[k];
      if (!x || !x.node || !x.node.isConnected) continue;
      const parent = x.node.parentNode;
      if (!parent) continue;
      try { if (parent.closest && parent.closest('.jp-gram')) continue; } catch (_) { continue; }
      for (let j = group.length - 1; j >= 0; j--) {
        const w = group[j];
        try {
          const v = x.node.nodeValue || '';
          if (v.length < w.local + w.len) continue;
          if (v.substr(w.local, w.len) !== String(w.it.f)) continue;
          const range = document.createRange();
          range.setStart(x.node, w.local);
          range.setEnd(x.node, w.local + w.len);
          const span = document.createElement('span');
          span.className = 'jp-gram';
          span.setAttribute('data-gram', w.name);
          span.style.cssText = isVerticalWritingMode(parent)
            ? 'border-right:2px dotted #7a7ae0;cursor:help;'
            : 'border-bottom:2px dotted #7a7ae0;cursor:help;';
          span.appendChild(range.extractContents());
          range.insertNode(span);
          gram.spans.push(span);
          if (gram.spans.length > 260) {
            gram.spans = gram.spans.filter(function (sp) { return sp && sp.isConnected !== false; });
          }
          gram.itemByEl.set(span, w.it);
          wrapped++;
        } catch (_) {}
      }
    }
    return wrapped;
  }

  // 「先开『ふ』再开『文』」单事务无损协调包裹（#14 §4.2）：
  // 若该段已挂载 [data-jpt-furigana="1"]，在单次 mutatingSelf 事务内：
  // ① 暂存段级注音表 → ② 局部无损摘除 ruby 并 normalize 恢复完整连续文本节点 →
  // ③ 执行 gramWrapParagraph（100% 命中「に違いない」「ざるを得ない」等含汉字句型，零跨节点漏标！）→
  // ④ 立即将段级注音表重新贴入外层 .jp-gram 内部（外层 .jp-gram，内层 ruby[data-jpt-ruby="1"]）！
  function gramCoordinateWrapParagraph(el, snapNodes, items) {
    if (!el || !items || !items.length) return 0;
    const hasPluginFuri = (el.getAttribute && el.getAttribute('data-jpt-furigana') === '1') ||
      collectElementsByAttr(el, 'ruby', 'data-jpt-ruby').length > 0;
    if (!hasPluginFuri) {
      return withPluginSelfMutation(function () {
        return gramWrapParagraph(snapNodes || gramTextNodes(el), items);
      });
    }
    let wrapped = 0;
    withPluginSelfMutation(function () {
      const cachedTokens = furi.paraTokens.get(el) || snapshotTokensFromExistingRubies(el);
      const isV = isVerticalWritingMode(el);
      furiUnwrapElement(el, true);
      const cleanNodes = gramTextNodes(el);
      wrapped = gramWrapParagraph(cleanNodes, items);
      if (cachedTokens && cachedTokens.length) {
        furiApplyTokensToElement(el, cachedTokens, isV);
      }
    });
    return wrapped;
  }

  async function gramRun() {
    const gen = ++gram.gen;
    showHint('句型标注中…');
    const coll = gramCollectParagraphs();
    const paras = coll.list;
    let wrapped = 0;
    for (let i = 0; i < paras.length; i += GRAM_BATCH) {
      if (gen !== gram.gen) return;
      const batch = paras.slice(i, i + GRAM_BATCH);
      const snaps = batch.map(function (el) { return gramTextNodes(el); });
      const texts = snaps.map(function (ns) { return ns.map(function (x) { return x.text; }).join(''); });
      let res = null;
      try {
        res = await chrome.runtime.sendMessage({ type: 'GRAMMAR_SCAN', texts: texts });
      } catch (_) { res = null; }
      if (gen !== gram.gen) return;
      if (res && res.ok && Array.isArray(res.hits)) {
        for (let b = 0; b < batch.length; b++) {
          const el = batch[b];
          if (!el.isConnected) continue;
          const arr = res.hits[b] && Array.isArray(res.hits[b].items) ? res.hits[b].items : [];
          const bucket = gramScreenBucket(el);
          const fresh = [];
          for (const it of arr) {
            if (!it || typeof it.pos !== 'number' || it.pos < 0 || !it.f || !it.name) continue;
            const dedupeKey = bucket + '::' + it.name;
            if (gram.seenNames.has(dedupeKey)) continue;
            fresh.push(it);
          }
          if (fresh.length) {
            const n = gramCoordinateWrapParagraph(el, snaps[b], fresh);
            if (n) {
              wrapped += n;
              gram.marked.add(el);
              for (const it of fresh) gram.seenNames.add(bucket + '::' + it.name);
            }
          }
        }
      }
      if (i + GRAM_BATCH < paras.length) {
        await new Promise(function (r) { setTimeout(r, GRAM_BATCH_GAP); });
      }
    }
    if (gen !== gram.gen) return;
    showHint(wrapped ? '句型标注完成 ' + wrapped + ' 处' + (coll.capped ? '（已扫前 ' + GRAM_MAX_PARAS + ' 段）' : '') : '未发现已收录句型');
  }

  // 独立无损关闭「文」（#14 §4.2）：展开保留全部子节点（绝不用 span.textContent 吞毁内层 <ruby>！）
  function gramOff() {
    gram.gen++;
    withPluginSelfMutation(function () {
      const parents = new Set();
      for (const span of gram.spans) {
        try {
          if (span && (span.isConnected || span.parentNode)) {
            const p = span.parentNode;
            const kids = Array.prototype.slice.call(span.childNodes || span.children || []);
            if (kids.length) {
              replaceElementWithNodes(span, kids);
            } else {
              replaceElementWithNodes(span, [document.createTextNode(span.textContent || '')]);
            }
            if (p) parents.add(p);
          }
        } catch (_) {}
      }
      for (const pn of parents) normalizeElementTextNodes(pn);
    });
    gram.spans.length = 0;
    gram.marked = new WeakSet();
    gram.itemByEl = new WeakMap();
    gram.seenNames = new Set();
    gramDisableHover();
  }

  // —— mini 卡（shadow 内单例，挂载冒泡防穿透屏障 + 全屏包含块原点校准）——
  function gramHideCard() {
    if (gram.cardEl) gram.cardEl.style.display = 'none';
    syncDebug();
  }
  function gramCardEnsure() {
    try { ensureUi(); } catch (_) { return null; }
    if (!shadow) return null;
    if (gram.cardEl && gram.cardEl.isConnected) return gram.cardEl;
    const card = document.createElement('div');
    card.className = 'jp-gmini';
    attachPlayerEventShield(card);
    card.addEventListener('click', function (e) {
      try {
        const t = e.target && e.target.closest ? e.target.closest('[data-gact]') : null;
        if (!t || t.getAttribute('data-gact') !== 'look') return;
        e.preventDefault();
        e.stopPropagation();
        const el = gram.hoverEl;
        gramHideCard();
        gram.hoverEl = null;
        if (!el || !el.isConnected) return;
        const head = el.getAttribute('data-gram') || (gram.itemByEl.get(el) || {}).name || '';
        if (!head) return;
        const para = el.closest(GRAM_PARA_SEL) || el.parentElement;
        const sent = para ? gramParaText(para).replace(/\s+/g, ' ').trim().slice(0, 500) : '';
        const r = el.getBoundingClientRect();
        hideBubble();
        lookupAndShow(head, sent, {
          left: r.left, top: r.top, right: r.right, bottom: r.bottom,
          width: r.width || 24, height: r.height || 24,
        }, 'word').catch(function () {});
      } catch (_) {}
    });
    shadow.appendChild(card);
    gram.cardEl = card;
    return card;
  }
  function gramShowCard(el) {
    const it = gram.itemByEl.get(el);
    if (!it) return;
    const card = gramCardEnsure();
    if (!card) return;
    const mean = String(it.mean || '');
    card.innerHTML =
      '<p class="jp-gmini-t">' + escapeHtml(it.name || '') +
      (it.level ? '<span class="jp-badge">' + escapeHtml(it.level) + '</span>' : '') + '</p>' +
      (it.conn ? '<p class="jp-gmini-row"><b>接続</b>' + escapeHtml(it.conn) + '</p>' : '') +
      (mean ? '<p class="jp-gmini-row"><b>意味</b>' + escapeHtml(mean.length > GRAM_MEAN_MAX ? mean.slice(0, GRAM_MEAN_MAX) + '…' : mean) + '</p>' : '') +
      (it.sim && it.sim !== '无' ? '<p class="jp-gmini-row"><b>近义</b>' + escapeHtml(it.sim) + '</p>' : '') +
      '<button class="jp-btn jp-primary jp-gmini-look" data-gact="look">查词典</button>';
    try {
      const r = el.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
      const vh = window.innerHeight || document.documentElement.clientHeight || 768;
      card.style.display = 'block';
      const cw = card.offsetWidth || 300;
      const ch = card.offsetHeight || 120;
      let x;
      let y;
      if (isVerticalWritingMode(el)) {
        const pos = computeBubblePosition(r, { w: cw, h: ch }, { w: vw, h: vh }, true, r.top);
        x = Math.min(Math.max(Math.round(pos.x), 8), Math.max(8, vw - cw - 8));
        y = Math.min(Math.max(Math.round(pos.y), 8), Math.max(8, vh - ch - 8));
      } else {
        x = Math.min(Math.max(Math.round(r.left), 8), Math.max(8, vw - cw - 8));
        y = Math.round(r.bottom) + 8;
        if (y + ch > vh - 8) y = Math.max(8, Math.round(r.top) - ch - 8);
      }
      let ox = 0;
      let oy = 0;
      try {
        if (host && typeof host.getBoundingClientRect === 'function') {
          const hr = host.getBoundingClientRect();
          if (hr && Number.isFinite(Number(hr.left))) ox = Number(hr.left);
          if (hr && Number.isFinite(Number(hr.top))) oy = Number(hr.top);
        }
      } catch (_) {}
      card.style.left = Math.round(x - ox) + 'px';
      card.style.top = Math.round(y - oy) + 'px';
    } catch (_) {}
    syncDebug();
  }

  function gramHoverTick(e) {
    if (!gram.on || document.hidden) return;
    const now = Date.now();
    if (now - gram.lastMove < GRAM_MOVE_MS) return;
    gram.lastMove = now;
    let el = null;
    try {
      const t = e.target;
      if (fromUi(t)) {
        if (gram.hideTimer) { clearTimeout(gram.hideTimer); gram.hideTimer = 0; }
        return;
      }
      if (!inEditable(t) && t && t.closest) el = t.closest('.jp-gram');
    } catch (_) { el = null; }
    try { if (bubble && bubble.classList.contains('jp-show')) el = null; } catch (_) {}
    if (el && el === gram.hoverEl && el.isConnected) {
      if (gram.hideTimer) { clearTimeout(gram.hideTimer); gram.hideTimer = 0; }
      return;
    }
    if (el) {
      if (gram.hideTimer) { clearTimeout(gram.hideTimer); gram.hideTimer = 0; }
      if (gram.showTimer) clearTimeout(gram.showTimer);
      gram.hoverEl = el;
      gram.showTimer = setTimeout(function () {
        gram.showTimer = 0;
        if (gram.on && gram.hoverEl && gram.hoverEl.isConnected) gramShowCard(gram.hoverEl);
      }, GRAM_SHOW_MS);
      return;
    }
    if (gram.showTimer) { clearTimeout(gram.showTimer); gram.showTimer = 0; }
    if (!gram.hideTimer && gram.hoverEl) {
      gram.hideTimer = setTimeout(function () {
        gram.hideTimer = 0;
        gram.hoverEl = null;
        gramHideCard();
      }, GRAM_HIDE_MS);
    }
  }
  function gramOnScroll() {
    if (gram.showTimer) { clearTimeout(gram.showTimer); gram.showTimer = 0; }
    if (gram.hideTimer) { clearTimeout(gram.hideTimer); gram.hideTimer = 0; }
    gram.hoverEl = null;
    gramHideCard();
  }
  function gramEnableHover() {
    if (gram.enabled) return;
    gram.enabled = true;
    document.addEventListener('mousemove', gramHoverTick, { capture: true, passive: true });
    window.addEventListener('scroll', gramOnScroll, { capture: true, passive: true });
  }
  function gramDisableHover() {
    if (gram.enabled) {
      gram.enabled = false;
      document.removeEventListener('mousemove', gramHoverTick, { capture: true, passive: true });
      window.removeEventListener('scroll', gramOnScroll, { capture: true, passive: true });
    }
    if (gram.showTimer) { clearTimeout(gram.showTimer); gram.showTimer = 0; }
    if (gram.hideTimer) { clearTimeout(gram.hideTimer); gram.hideTimer = 0; }
    gram.hoverEl = null;
    gramHideCard();
  }

  function gramToggle() {
    if (gram.on) {
      gram.on = false;
      if (gram.btnEl) gram.btnEl.classList.remove('jp-on');
      gramOff();
      showHint('已撤销句型标注');
    } else {
      gram.on = true;
      if (gram.btnEl) gram.btnEl.classList.add('jp-on');
      gramEnableHover();
      gramRun().catch(function () {
        gram.on = false;
        if (gram.btnEl) gram.btnEl.classList.remove('jp-on');
        gramDisableHover();
      });
    }
  }

  function gramBuildToggle() {
    if (!shadow || gram.btnEl) return;
    const container = ensureFabDock() || shadow;
    const b = document.createElement('div');
    b.className = 'jp-yt-toggle jp-gram';
    b.textContent = '文';
    b.title = '句型预标注：给正文已收录的语法句型加虚线下划线，与「ふ」双向无损同开（点击开启，再点撤销）';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      gramToggle();
    });
    container.appendChild(b);
    gram.btnEl = b;
  }
  function gramUpdateVisibility() {
    try { ensureUi(); } catch (_) { return; }
    if (!shadow) return;
    gramBuildToggle();
    if (!gram.btnEl) return;
    const show = !isDedicatedVideoReadingExcluded();
    gram.btnEl.style.display = show ? '' : 'none';
    updateFabDockVisibility();
  }

  // —— v1.8.0 「対」整页双语段落对照开关（横排段下译文块 / 竖排 vertical-rl 段左竖排译文列）——
  const bilingual = {
    on: false,
    btnEl: null,
    ctrl: null,
  };
  function ensureBilingualCtrl() {
    if (bilingual.ctrl) return bilingual.ctrl;
    const nk = newsKit();
    if (!nk || typeof nk.createBilingualController !== 'function') return null;
    bilingual.ctrl = nk.createBilingualController({
      isVerticalWritingMode: isVerticalWritingMode,
    });
    return bilingual.ctrl;
  }
  async function bilingualToggle() {
    const ctrl = ensureBilingualCtrl();
    if (!ctrl) {
      showHint('当前页面不支持双语对照');
      return;
    }
    if (bilingual.on) {
      bilingual.on = false;
      if (bilingual.btnEl) bilingual.btnEl.classList.remove('jp-on');
      ctrl.stop();
      showHint('已关闭整页双语对照');
    } else {
      bilingual.on = true;
      if (bilingual.btnEl) bilingual.btnEl.classList.add('jp-on');
      showHint('正在开启段落双语对照…');
      const res = await ctrl.start(document, location.href);
      if (!res || !res.count) {
        bilingual.on = false;
        if (bilingual.btnEl) bilingual.btnEl.classList.remove('jp-on');
        showHint('未检测到可翻译的日文正文段落');
      }
    }
  }
  function bilingualBuildToggle() {
    if (!shadow || bilingual.btnEl) return;
    const container = ensureFabDock() || shadow;
    const b = document.createElement('div');
    b.className = 'jp-yt-toggle jp-bilingual';
    b.textContent = '対';
    b.title = '整页双语段落对照 (Alt+T)：首屏优先批量翻译正文/X 推文，竖排自动生成段左译文列';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      bilingualToggle().catch(function () {});
    });
    container.appendChild(b);
    bilingual.btnEl = b;
  }
  function bilingualUpdateVisibility() {
    try { ensureUi(); } catch (_) { return; }
    if (!shadow) return;
    bilingualBuildToggle();
    if (!bilingual.btnEl) return;
    const show = !isDedicatedVideoReadingExcluded();
    bilingual.btnEl.style.display = show ? '' : 'none';
    updateFabDockVisibility();
  }

  // —— v1.9.0 轻量「生词复现」(Vocab Recall Glow，可选开启)：在文章/X 中微妙标出未掌握生词并悬停快评 ——
  const RECALL_STYLE_ID = 'jpt-recall-style';
  const vocabRecall = {
    on: false,
    spans: [],
    entryByWord: new Map(),
    pillEl: null,
    hoverSpan: null,
    hideTimer: 0,
    styleEl: null,
    mo: null,
  };

  function vocabRecallEnsureStyle() {
    if (vocabRecall.styleEl && vocabRecall.styleEl.isConnected) return;
    try {
      const st = document.createElement('style');
      st.id = RECALL_STYLE_ID;
      st.textContent = 'span.jpt-recall-word { border-bottom: 1.5px dashed rgba(245, 158, 11, 0.72); background: rgba(245, 158, 11, 0.08); border-radius: 2px; cursor: pointer; }';
      (document.head || document.documentElement).appendChild(st);
      vocabRecall.styleEl = st;
    } catch (_) {}
  }

  function vocabRecallEnsurePill() {
    try { ensureUi(); } catch (_) { return null; }
    if (!shadow) return null;
    if (vocabRecall.pillEl && vocabRecall.pillEl.isConnected) return vocabRecall.pillEl;
    const p = document.createElement('div');
    p.className = 'jp-recall-pill';
    attachPlayerEventShield(p);
    p.addEventListener('click', function (e) {
      const btn = e.target && e.target.closest ? e.target.closest('[data-ract]') : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const word = btn.getAttribute('data-word') || '';
      const rating = Number(btn.getAttribute('data-rating') || 0);
      const entry = vocabRecall.entryByWord.get(word);
      if (word && (rating === 1 || rating === 3) && entry) {
        const updated = bubbleFsrsReviewFn()(entry, rating, Date.now());
        if (updated) {
          vocabRecall.entryByWord.set(word, updated);
          chrome.runtime.sendMessage({
            type: 'UPDATE_VOCAB',
            word: word,
            patch: { fsrs: { s: updated.s, d: updated.d } },
          }).catch(function () {});
          showHint(rating === 3 ? '✓ 记得 · 已推进复习间隔' : '↻ 忘了 · 已加入优先复习');
        }
      }
      p.style.display = 'none';
    });
    shadow.appendChild(p);
    vocabRecall.pillEl = p;
    return p;
  }

  function vocabRecallShowPill(span) {
    const word = span && span.getAttribute('data-recall-word');
    const entry = word && vocabRecall.entryByWord.get(word);
    if (!entry) return;
    const p = vocabRecallEnsurePill();
    if (!p) return;
    const badge = bubbleFsrsBadgeFn()(word, entry, null, Date.now());
    const pct = badge && badge.tracked ? badge.retentionPct + '%' : '新词';
    p.innerHTML =
      '<div class="jp-recall-pill-head">' +
        '<span class="jp-recall-pill-w">' + escapeHtml(word) + '</span>' +
        (entry.kana ? '<span class="jp-recall-pill-k">' + escapeHtml(entry.kana) + '</span>' : '') +
        '<span class="jp-recall-pill-r">' + escapeHtml(pct) + '</span>' +
      '</div>' +
      '<p class="jp-recall-pill-m">' + escapeHtml(String(entry.meaning || '').slice(0, 70)) + '</p>' +
      '<div class="jp-recall-pill-acts">' +
        '<button type="button" data-ract="rate" data-rating="3" data-word="' + escapeHtml(word) + '">✓ 记得</button>' +
        '<button type="button" data-ract="rate" data-rating="1" data-word="' + escapeHtml(word) + '">↻ 忘了</button>' +
      '</div>';
    try {
      const r = span.getBoundingClientRect();
      p.style.display = 'block';
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const pw = p.offsetWidth || 240;
      const ph = p.offsetHeight || 90;
      const x = Math.min(Math.max(8, Math.round(r.left)), Math.max(8, vw - pw - 8));
      let y = Math.round(r.bottom) + 6;
      if (y + ph > vh - 8) y = Math.max(8, Math.round(r.top) - ph - 6);
      p.style.left = x + 'px';
      p.style.top = y + 'px';
    } catch (_) {}
  }

  function vocabRecallOnMove(e) {
    if (!vocabRecall.on || document.hidden) return;
    const t = e.target;
    if (fromUi(t)) {
      if (vocabRecall.hideTimer) { clearTimeout(vocabRecall.hideTimer); vocabRecall.hideTimer = 0; }
      return;
    }
    const sp = t && t.closest ? t.closest('span.jpt-recall-word') : null;
    if (sp && sp === vocabRecall.hoverSpan) {
      if (vocabRecall.hideTimer) { clearTimeout(vocabRecall.hideTimer); vocabRecall.hideTimer = 0; }
      return;
    }
    if (sp) {
      if (vocabRecall.hideTimer) { clearTimeout(vocabRecall.hideTimer); vocabRecall.hideTimer = 0; }
      vocabRecall.hoverSpan = sp;
      vocabRecallShowPill(sp);
      return;
    }
    if (!vocabRecall.hideTimer && vocabRecall.hoverSpan) {
      vocabRecall.hideTimer = setTimeout(function () {
        vocabRecall.hideTimer = 0;
        vocabRecall.hoverSpan = null;
        if (vocabRecall.pillEl) vocabRecall.pillEl.style.display = 'none';
      }, 320);
    }
  }

  function vocabRecallHighlightElement(el, wordsByFirstChar) {
    if (!el || el.isConnected === false) return 0;
    const nodes = furiCollectTextNodesInPara(el);
    let hits = 0;
    withPluginSelfMutation(function () {
      for (let ni = 0; ni < nodes.length && hits < 18; ni++) {
        const node = nodes[ni];
        if (!node || !node.parentNode) continue;
        if (node.parentElement && node.parentElement.closest && node.parentElement.closest('.jpt-recall-word')) continue;
        const text = node.nodeValue || '';
        if (text.length < 2) continue;
        let i = 0;
        let changed = false;
        let plain = '';
        const frag = document.createDocumentFragment();
        while (i < text.length) {
          const list = wordsByFirstChar.get(text.charAt(i));
          let matched = null;
          if (list) {
            for (let k = 0; k < list.length; k++) {
              if (text.startsWith(list[k], i)) { matched = list[k]; break; }
            }
          }
          if (matched) {
            if (plain) { frag.appendChild(document.createTextNode(plain)); plain = ''; }
            const sp = document.createElement('span');
            sp.className = 'jpt-recall-word';
            sp.setAttribute('data-jpt-vocab', '1');
            sp.setAttribute('data-recall-word', matched);
            sp.textContent = matched;
            frag.appendChild(sp);
            vocabRecall.spans.push(sp);
            i += matched.length;
            changed = true;
            hits++;
          } else {
            plain += text.charAt(i);
            i++;
          }
        }
        if (changed) {
          if (plain) frag.appendChild(document.createTextNode(plain));
          node.parentNode.replaceChild(frag, node);
        }
      }
    });
    if (vocabRecall.spans.length > 300) {
      vocabRecall.spans = vocabRecall.spans.filter(function (s) { return s && s.isConnected !== false; });
    }
    return hits;
  }

  async function vocabRecallStart() {
    if (isDedicatedVideoReadingExcluded() || !ctxAlive()) return;
    vocabRecallStop();
    vocabRecall.on = true;
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' }).catch(function () { return null; });
      if (!vocabRecall.on) return;
      const list = (res && Array.isArray(res.list)) ? res.list : [];
      const byFirst = new Map();
      vocabRecall.entryByWord.clear();
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (!it || it.type === 'sentence' || it.mastered) continue;
        const w = String(it.word || '').trim();
        if (w.length < 2 || w.length > 16 || !looksJapanese(w)) continue;
        if (vocabRecall.entryByWord.has(w)) continue;
        vocabRecall.entryByWord.set(w, it);
        const ch = w.charAt(0);
        let arr = byFirst.get(ch);
        if (!arr) { arr = []; byFirst.set(ch, arr); }
        arr.push(w);
      }
      if (!vocabRecall.entryByWord.size) return;
      for (const arr of byFirst.values()) arr.sort(function (a, b) { return b.length - a.length; });
      vocabRecallEnsureStyle();
      const nk = newsKit();
      const items = (nk && typeof nk.extractArticleElements === 'function')
        ? nk.extractArticleElements(document, location.href, { includeHeadings: true, minLen: 4, maxCount: 200 })
        : [];
      for (let i = 0; i < items.length; i++) vocabRecallHighlightElement(items[i].el, byFirst);
      document.addEventListener('mousemove', vocabRecallOnMove, { capture: true, passive: true });
      if (nk && typeof nk.createSafeArticleObserver === 'function') {
        const rule = typeof nk.matchNewsSiteRule === 'function' ? nk.matchNewsSiteRule(location.href, document) : null;
        const root = (typeof nk.findBestContainerByDensity === 'function' && nk.findBestContainerByDensity(document, rule)) || document.body;
        if (root) {
          vocabRecall.mo = nk.createSafeArticleObserver(root, function (freshEls) {
            if (!vocabRecall.on) return;
            for (let i = 0; i < freshEls.length; i++) vocabRecallHighlightElement(freshEls[i], byFirst);
          }, { paraSelector: (rule && rule.paraSelector) || undefined });
        }
      }
    } catch (_) {}
  }

  function vocabRecallStop() {
    vocabRecall.on = false;
    document.removeEventListener('mousemove', vocabRecallOnMove, { capture: true, passive: true });
    if (vocabRecall.mo) { try { vocabRecall.mo.disconnect(); } catch (_) {} vocabRecall.mo = null; }
    if (vocabRecall.hideTimer) { clearTimeout(vocabRecall.hideTimer); vocabRecall.hideTimer = 0; }
    vocabRecall.hoverSpan = null;
    if (vocabRecall.pillEl) vocabRecall.pillEl.style.display = 'none';
    withPluginSelfMutation(function () {
      const parents = new Set();
      for (let i = 0; i < vocabRecall.spans.length; i++) {
        const sp = vocabRecall.spans[i];
        if (sp && sp.parentNode) {
          parents.add(sp.parentNode);
          replaceElementWithNodes(sp, [document.createTextNode(sp.textContent || '')]);
        }
      }
      for (const p of parents) normalizeElementTextNodes(p);
    });
    vocabRecall.spans.length = 0;
  }

  // —— 防划选破除引擎（v1.6.3）：user-select:none 站点与 selectstart/copy 事件拦截的放行 ——
  // 背景：部分日本资讯站/会员专栏/电子书阅读器设 user-select:none 或 preventDefault 拦截
  // selectstart/copy，划词气泡与 Cmd/Ctrl+C 即时查词双双失灵。三层破除：
  // ① 样式层：检测到 body/main/article user-select:none 时注入高优先级覆盖样式（!important）
  // ② 事件层：捕获阶段监听 selectstart/mousedown/copy（document 级 capture 先于页面脚本）；
  //    守卫自身绝不 preventDefault/stopPropagation（不干扰页面），只在事件被页面拦下
  //   （defaultPrevented）后宏任务接力插件自身取词链——不依赖原生选区，受限站点仍出气泡
  // ③ 复制层：copy 被拦时把选区文本自行写入剪贴板并照常触发即时查词（复制+查词都不断链）
  // 显式意图通道：按住 Alt 划词（vtAltArmUntil 1.5s 窗口）即使插件处于停用态也放行接力。
  // 纯函数与注入器经 __jptDebug.vt 暴露给 test/test-content-vertical.mjs 沙箱断言
  const UNBLOCK_CSS = 'html, body, [data-jpt-unblock] * { user-select: text !important; -webkit-user-select: text !important; }';
  const UNBLOCK_STYLE_ID = 'jpt-unblock-style';
  let unblockStyleEl = null;
  let unblockWired = false;
  let vtAltArmUntil = 0; // Alt 显式划词意图的有效窗口（mousedown 时 +1.5s）

  // 检测正文容器是否禁用选择：body / main / article 任一 user-select:none 即算命中
  function vtSelectionBlocked() {
    try {
      const els = [];
      if (document.body) els.push(document.body);
      let m = null;
      let a = null;
      try { m = document.querySelector('main'); } catch (_) {}
      try { a = document.querySelector('article'); } catch (_) {}
      if (m) els.push(m);
      if (a) els.push(a);
      for (const el of els) {
        if (!el || el.nodeType !== 1) continue;
        const cs = typeof getComputedStyle === 'function' ? getComputedStyle(el) : null;
        const us = String((cs && (cs.userSelect || cs.webkitUserSelect)) || '').toLowerCase();
        if (us === 'none' || us === '-moz-none') return true;
      }
    } catch (_) {}
    return false;
  }

  // 捕获阶段事件守卫（幂等挂载一次）：只观察，不拦截
  function vtWireUnblockGuard() {
    if (unblockWired) return;
    unblockWired = true;
    document.addEventListener('selectstart', vtGuardSelectionEvent, { capture: true, passive: false });
    document.addEventListener('mousedown', vtGuardSelectionEvent, { capture: true, passive: false });
    document.addEventListener('copy', vtGuardSelectionEvent, { capture: true, passive: false });
  }

  // 破除引擎开启：注入 user-select 覆盖样式（幂等）+ 给 html 挂 data-jpt-unblock 让选择器生效 + 挂事件守卫
  function enableTextSelectionFallback() {
    if (!unblockStyleEl || !unblockStyleEl.isConnected) {
      try {
        unblockStyleEl = document.createElement('style');
        unblockStyleEl.id = UNBLOCK_STYLE_ID;
        unblockStyleEl.setAttribute('data-jpt-unblock', '1');
        unblockStyleEl.textContent = UNBLOCK_CSS;
        (document.head || document.documentElement).appendChild(unblockStyleEl);
      } catch (_) {}
    }
    try {
      if (document.documentElement && typeof document.documentElement.setAttribute === 'function') {
        document.documentElement.setAttribute('data-jpt-unblock', '1');
      }
    } catch (_) {}
    vtWireUnblockGuard();
  }

  // 探测入口：站点未禁用时检测 user-select:none，命中即注入覆盖样式（init/ytInit 调用）
  function vtProbeUnblock() {
    try {
      if (siteDisabled()) return;
      if (vtSelectionBlocked()) enableTextSelectionFallback();
    } catch (_) {}
  }

  // 守卫体：捕获阶段最先收到事件。
  // · mousedown：仅记录 Alt 意图窗口与最近指针坐标，不做任何干预
  // · selectstart 被页面拦下（defaultPrevented）：宏任务后以 caret 几何取词接力出泡
  // · copy 被页面拦下：宏任务后把选区文本自行写入剪贴板并照常触发即时查词
  function vtGuardSelectionEvent(e) {
    try {
      if (!e) return;
      if (e.type === 'mousedown') {
        if (e.altKey) vtAltArmUntil = Date.now() + 1500; // Alt 显式划词意图窗口
        vtLastPointer.x = e.clientX || 0;
        vtLastPointer.y = e.clientY || 0;
        return;
      }
      const armed = settings.enableSelection || !!e.altKey || Date.now() < vtAltArmUntil;
      if (!armed) return;
      if (e.type === 'selectstart') {
        // 事件结束后若 defaultPrevented（页面在更深的监听里拦了原生选区启动），
        // 延一个宏任务检查并接力——捕获阶段当下还看不到页面 handler 的拦截结果
        setTimeout(function () {
          try {
            if (!e.defaultPrevented) return;
            if (inEditable(e.target)) return;
            const x = vtLastPointer.x || downX;
            const y = vtLastPointer.y || downY;
            if (!x && !y) return;
            const w = headFromDblclick(x, y);
            if (!w || !looksJapanese(w)) return;
            const sentence = sentenceAroundPoint(x, y);
            if (!gateWord(w, sentence)) return;
            if (current && current.head === w && Date.now() - justShownAt < 800) return;
            lookupAndShow(w, sentence && sentence !== w ? sentence : '', rectForPoint(x, y), 'word').catch(function () {});
          } catch (_) {}
        }, 0);
      } else if (e.type === 'copy') {
        setTimeout(function () {
          try {
            if (!e.defaultPrevented) return; // 页面没拦：原生复制与既有 copy 查词链照常，不干预
            if (selectionInEditable()) return;
            const text = exactSelection();
            if (!text) return;
            // 复制能力恢复：选区文本直接落剪贴板（页面拦的是原生 copy 默认行为）
            try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text); } catch (_) {}
            if (!looksJapanese(text)) return;
            const mode = text.length > 30 ? 'selection' : 'word';
            lookupAndShow(text, mode === 'selection' ? text : (sentenceAroundSelection() || ''), rectFromSelection(), mode).catch(function () {});
          } catch (_) {}
        }, 0);
      }
    } catch (_) {}
  }

  // —— 新闻段落朗读条（1.6.0）：非 YouTube 页 hover 日文段落，段首左侧浮现「▶」单例按钮 ——
  // 点击逐句朗读该段（复用 splitSpeechChunks 切句 / pickTtsVoice 嗓音），朗读中按钮变「■」
  // 再点停止，Esc 亦可停；不改动页面 DOM（不包 <mark>），进度仅经 showHint 显示「朗读 3/7」。
  // 设计要点：
  // · 仅页面存在日文段落时才挂 mousemove/scroll 监听（init 后 800ms 扫一遍资格，
  //   ytInit 路由重入复扫——新闻 SPA 换页后新正文也能启用）；YouTube 任意页 / 禁用站点永不出按钮
  // · 按钮是 shadow 内单例、absolute 定位（host 钉视口原点，子元素坐标即视口坐标），
  //   贴段落左上角外沿；离开段落 600ms 隐藏，页面滚动立即隐藏（朗读中滚回该段 hover 可找回「■」）
  // · mousemove 节流 250ms + passive，排除 editable / 自身 UI（closed shadow 事件重定向到 host，
  //   fromUi 一网打尽）；朗读进行中划词、注音等既有交互完全不受影响
  // · 朗读用独立代次 paraRead.gen，不动气泡朗读的状态机（ttsState/ttsGen 零改动）：
  //   开始段落朗读先 ttsStop 清队列/暂停残留；气泡「朗读」开始也会先停段落朗读
  //   （speakText 入口处），同一时刻只有一路声音。页面任意点击不误杀朗读（ttsState 未被占用，
  //   mousedown→hideBubble 不会触发 ttsStop），只有「■」按钮 / Esc / 开始新的朗读能停
  const READ_HIDE_MS = 600;      // 离开段落多少毫秒后隐藏按钮
  const READ_MOVE_MS = 250;      // mousemove 节流间隔
  const READ_TEXT_MAX = 2000;    // 段落文本上限（与 TTS 上限一致）
  const READ_SCAN_MAX = 400;     // 启用资格扫描的段落上限
  const READ_PARA_SEL = 'p, li, blockquote';
  const paraRead = {
    btnEl: null,      // shadow 内「▶/■」单例按钮
    hoverEl: null,    // 当前 hover 命中的段落
    hideTimer: 0,     // 离开段落的延迟隐藏计时器
    lastMove: 0,      // mousemove 节流时间戳
    enabled: false,   // mousemove/scroll 监听是否已挂
    reading: false,   // 朗读进行中
    readEl: null,     // 朗读中的段落元素
    total: 0, idx: 0, // 朗读句总数 / 当前句序号（showHint「朗读 3/7」用）
    gen: 0,           // 朗读代次：停止/重开 +1，旧 utterance 回调全部作废
  };

  // 「▶/■」按钮：一次构建随显隐复用；点击语义 = 未朗读→读 hover 段 / 朗读中→停止
  function readBtnEnsure() {
    try { ensureUi(); } catch (_) { return null; }
    if (!shadow) return null;
    if (paraRead.btnEl && paraRead.btnEl.isConnected) return paraRead.btnEl;
    const b = document.createElement('div');
    b.className = 'jp-read-btn';
    b.textContent = '▶';
    b.title = '朗读本段（再点停止，Esc 亦可）';
    b.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (paraRead.reading) readParagraphStop(true);
      else if (paraRead.hoverEl && paraRead.hoverEl.isConnected) readParagraphStart(paraRead.hoverEl);
    });
    shadow.appendChild(b);
    paraRead.btnEl = b;
    return b;
  }

  // 按钮贴段落左上角外沿；贴近视口左缘时收进段内（left≥2），顶部越界钳到视口内
  function readBtnPlace(el) {
    const b = paraRead.btnEl || readBtnEnsure();
    if (!b) return;
    try {
      const r = el.getBoundingClientRect();
      if (!r || (!r.width && !r.height)) { b.style.display = 'none'; return; }
      b.style.left = Math.max(2, Math.round(r.left - 26)) + 'px';
      b.style.top = Math.max(2, Math.round(r.top)) + 'px';
      b.style.display = 'flex';
    } catch (_) {
      b.style.display = 'none';
    }
  }

  function readBtnHide() {
    if (paraRead.hideTimer) { clearTimeout(paraRead.hideTimer); paraRead.hideTimer = 0; }
    paraRead.hoverEl = null;
    if (paraRead.btnEl) paraRead.btnEl.style.display = 'none';
  }

  // mousemove 节流体：找 hover 段落（p/li/blockquote，含日文 5-2000 字，排除 editable/自身 UI/
  // 竞品气泡），命中即贴按钮；离开段落 600ms 隐藏。朗读中仅服务「■」按钮的找回与隐藏
  function readHoverTick(e) {
    if (!paraRead.enabled || document.hidden) return;
    if (ytIsWatch() || siteDisabled()) { readBtnHide(); return; } // 设置热更新兜底
    const now = Date.now();
    if (now - paraRead.lastMove < READ_MOVE_MS) return;
    paraRead.lastMove = now;
    let el = null;
    try {
      const t = e.target;
      if (fromUi(t)) {
        // 悬停在自身 UI（「▶」按钮/气泡）上：不视为离开段落，冻结现有显隐状态
        if (paraRead.hideTimer) { clearTimeout(paraRead.hideTimer); paraRead.hideTimer = 0; }
        return;
      }
      if (!inEditable(t)) {
        const cand = t && t.closest ? t.closest(READ_PARA_SEL) : null;
        if (cand && !cand.closest('div[data-rv]')) { // 竞品「新闻取词」气泡内不触发
          const text = String(cand.textContent || '').replace(/\s+/g, ' ').trim();
          if (text.length >= 5 && text.length <= READ_TEXT_MAX && looksJapanese(text)) el = cand;
        }
      }
    } catch (_) { el = null; }
    if (paraRead.reading) {
      // 朗读中：按钮钉在朗读段落——hover 回该段重新显示「■」（滚走后找回停止钮），其余位置隐藏
      if (el && el === paraRead.readEl && paraRead.readEl.isConnected) readBtnPlace(el);
      else if (paraRead.btnEl) paraRead.btnEl.style.display = 'none';
      return;
    }
    if (el && el === paraRead.hoverEl) {
      if (paraRead.hideTimer) { clearTimeout(paraRead.hideTimer); paraRead.hideTimer = 0; }
      return; // 同一段落：位置没变，不必每 tick 重排
    }
    if (el) {
      if (paraRead.hideTimer) { clearTimeout(paraRead.hideTimer); paraRead.hideTimer = 0; }
      paraRead.hoverEl = el;
      readBtnPlace(el);
      return;
    }
    // 离开段落：600ms 后隐藏（期间移回段内/按钮上会取消）
    if (!paraRead.hideTimer && paraRead.hoverEl) {
      paraRead.hideTimer = setTimeout(function () {
        paraRead.hideTimer = 0;
        paraRead.hoverEl = null;
        if (paraRead.btnEl) paraRead.btnEl.style.display = 'none';
      }, READ_HIDE_MS);
    }
  }

  // 页面滚动：按钮立即隐藏（朗读不中断；滚回该段 hover 可找回「■」）
  function readOnScroll() {
    if (paraRead.btnEl) paraRead.btnEl.style.display = 'none';
    if (paraRead.hideTimer) { clearTimeout(paraRead.hideTimer); paraRead.hideTimer = 0; }
    paraRead.hoverEl = null;
  }

  // 启用资格：非 YouTube 页 + 站点未禁用 + 页面里确有日文段落（同注音收集口径：
  // 含日文 5-2000 字的可见段落，但不限 main/article——新闻页正文结构五花八门）
  function readQualifies() {
    try {
      if (/(^|\.)youtube\.com$/i.test(location.hostname)) return false; // YouTube 全站不启用（watch/首页/Shorts）
      if (siteDisabled()) return false;
      const els = document.querySelectorAll(READ_PARA_SEL);
      const n = Math.min(els.length, READ_SCAN_MAX);
      for (let i = 0; i < n; i++) {
        const el = els[i];
        const text = String(el.textContent || '');
        if (text.length < 5 || text.length > READ_TEXT_MAX) continue;
        if (!looksJapanese(text)) continue;
        if (el.checkVisibility && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: false })) continue;
        return true;
      }
    } catch (_) {}
    return false;
  }

  // 挂 mousemove/scroll（资格通过后一次，页面级监听随页面卸载消失，无常驻泄漏）。
  // ytInit 每次路由重入调用：未启用时复扫，已启用则幂等跳过（tick 里有站点黑名单兜底）
  function readSysMaybeEnable() {
    if (paraRead.enabled) return;
    if (!readQualifies()) return;
    paraRead.enabled = true;
    document.addEventListener('mousemove', readHoverTick, { capture: true, passive: true });
    window.addEventListener('scroll', readOnScroll, { capture: true, passive: true });
  }

  // 逐句串读：utterance 链式 onend 推进（句间 60ms 微停顿，听感分句）；代次不匹配即终止
  function readSpeakNext(chunks, gen) {
    if (gen !== paraRead.gen) return;
    // 段落已被站点移出 DOM（SPA 换页等）：静默停止，不读游离内容
    if (!paraRead.readEl || !paraRead.readEl.isConnected) { readParagraphStop(false); return; }
    if (!chunks.length) { readParagraphFinish(); return; }
    const chunk = chunks.shift();
    paraRead.idx++;
    try {
      if (!ttsVoice) ttsVoice = pickTtsVoice();
      let voice = ttsVoice;
      const pref = settings && settings.ttsVoiceName;
      if (pref) {
        const hit = speechSynthesis.getVoices().find(function (v) { return v.name === pref; });
        if (hit) voice = hit; // 设置页指定嗓音优先，与气泡朗读同口径
      }
      const u = new SpeechSynthesisUtterance(chunk);
      if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || 'ja-JP';
      u.rate = effectiveTtsRate();
      u.onend = u.onerror = function () {
        if (gen !== paraRead.gen) return;
        setTimeout(function () { readSpeakNext(chunks, gen); }, 60);
      };
      speechSynthesis.speak(u);
      showHint('朗读 ' + paraRead.idx + '/' + paraRead.total);
    } catch (_) {
      readParagraphFinish();
    }
  }

  // 段落朗读文本提取：TreeWalker 走纯文本节点，剔除 rt/rp（整页注音开启时 textContent 会把
  // ruby 假名拼进正文，读出来是「漢字かんじ」式的串味）与 script/style 类；异常退回 textContent
  function readParaText(el) {
    try {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
        acceptNode: function (n) {
          const p = n.parentElement;
          if (p && p.closest && p.closest('rt, rp, script, style, noscript, template, svg, textarea')) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      let out = '';
      let n = null;
      while ((n = walker.nextNode())) out += n.nodeValue || '';
      return out;
    } catch (_) {
      return String(el.textContent || '');
    }
  }

  // 开始朗读段落：切句 → 清气泡朗读队列（ttsStop）→ 占住朗读代次 → 按钮变「■」钉在该段
  function readParagraphStart(el) {
    try {
      if (typeof speechSynthesis === 'undefined') { showHint('当前浏览器不支持发音'); return; }
      if (paraRead.reading) readParagraphStop(false); // 换段朗读：先停旧段
      const text = readParaText(el).replace(/\s+/g, ' ').trim().slice(0, READ_TEXT_MAX);
      const chunks = splitSpeechChunks(text);
      if (!chunks.length) return;
      ttsStop(); // 清气泡朗读/暂停残留（utterance 队列清空，ttsGen++ 使旧回调作废）
      ttsState = 'idle'; // 气泡状态机复位：段落朗读不走 ttsState，避免残留 paused/playing 卡住气泡侧判断
      const gen = ++paraRead.gen;
      paraRead.reading = true;
      paraRead.readEl = el;
      paraRead.total = chunks.length;
      paraRead.idx = 0;
      paraRead.hoverEl = null;
      if (paraRead.hideTimer) { clearTimeout(paraRead.hideTimer); paraRead.hideTimer = 0; }
      const b = readBtnEnsure();
      if (b) {
        b.textContent = '■';
        b.title = '停止朗读';
        readBtnPlace(el);
      }
      readSpeakNext(chunks, gen);
    } catch (_) {
      readParagraphStop(false);
    }
  }

  // 手动停止（按钮/Esc/开始气泡朗读）：清 TTS 队列 + 状态复位；user=true 时提示
  function readParagraphStop(user) {
    paraRead.gen++; // 作废在途 utterance 回调
    try {
      if (typeof speechSynthesis !== 'undefined') {
        if (speechSynthesis.paused) speechSynthesis.resume();
        speechSynthesis.cancel();
      }
    } catch (_) {}
    readResetBtn();
    if (user) showHint('朗读已停止');
  }

  // 自然读完：只复位朗读态（utterance 队列已自然排空，不再动 speechSynthesis）
  function readParagraphFinish() {
    if (!paraRead.reading) return;
    readResetBtn();
  }

  function readResetBtn() {
    paraRead.reading = false;
    paraRead.readEl = null;
    paraRead.hoverEl = null;
    paraRead.total = 0;
    paraRead.idx = 0;
    const b = paraRead.btnEl;
    if (b) {
      b.textContent = '▶';
      b.title = '朗读本段（再点停止，Esc 亦可）';
      b.style.display = 'none';
    }
  }

  // 直播字幕词块 / 弹幕点查回调：直接唤起主查词气泡并携带 liveCueMeta 供 30s 环形缓冲制卡使用
  function handleLiveWordLookup(detail) {
    if (!detail || !detail.word) return;
    const word = String(detail.word).trim();
    if (!word || !looksJapanese(word)) return;
    const sent = String(detail.sentence || word).trim();
    const rect = detail.rect || { left: 200, top: 200, right: 240, bottom: 224, width: 40, height: 24 };
    lookupAndShow(word, sent !== word ? sent : '', rect, 'word').then(function () {
      if (current && detail.cue) current.liveCueMeta = detail.cue;
    }).catch(function () {});
  }

  try {
    window.addEventListener('jpt:live-lookup', function (e) {
      if (e && e.detail) handleLiveWordLookup(e.detail);
    });
  } catch (_) {}

  let xInlineCtrl = null;
  function syncXTweetInline() {
    const nk = newsKit();
    if (!nk || typeof nk.isXSite !== 'function' || typeof nk.createXTweetInlineController !== 'function') return;
    if (siteDisabled() || !nk.isXSite(location.href)) {
      if (xInlineCtrl) { try { xInlineCtrl.stop(document); } catch (_) {} }
      return;
    }
    const ctrl = ensureBilingualCtrl();
    if (!xInlineCtrl) xInlineCtrl = nk.createXTweetInlineController(ctrl);
    xInlineCtrl.start(document, location.href);
  }

  async function ytInit() {
    furiUpdateVisibility();
    gramUpdateVisibility();
    bilingualUpdateVisibility();
    vtProbeUnblock();
    ytAbCancel(false);
    readSysMaybeEnable();
    syncXTweetInline();
    if (settings.vocabRecallGlow && !isDedicatedVideoReadingExcluded()) {
      vocabRecallStart().catch(function () {});
    } else if (vocabRecall.on) {
      vocabRecallStop();
    }

    // X / SPA 路由切换时，若「対」或「ふ」处于开启状态则自动重挂新视图容器
    if (bilingual.on && bilingual.ctrl) {
      try { bilingual.ctrl.start(document, location.href); } catch (_) {}
    }
    if (furi.on) {
      try { furiRefresh(); } catch (_) {}
    }

    const lk = liveKit();
    const vk = videoKit();
    const teardownVod = function () {
      if (!vk) return;
      try {
        if (typeof vk.destroyVodSubtitles === 'function') vk.destroyVodSubtitles();
        else if (typeof vk.teardownVodSubtitles === 'function') vk.teardownVodSubtitles();
      } catch (_) {}
    };
    if (!vpIsVideoPage()) {
      if (lk && typeof lk.stop === 'function' && lk.isActive && lk.isActive()) lk.stop();
      teardownVod();
      return;
    }

    // v1.9.0：严格区分直播与 VOD（Twitch VOD /videos/* 与 /clip/* 走 VOD 交互双语字幕，不误入 Live 模式）
    const isLiveNow = vpIsLivestream();
    if (isLiveNow && lk && typeof lk.start === 'function') {
      teardownVod();
      lk.start({
        isBubbleOpen: function () { return !!(bubble && bubble.classList.contains('jp-show')); },
        onWordLookup: handleLiveWordLookup,
      });
    } else {
      if (lk && typeof lk.stop === 'function' && lk.isActive && lk.isActive()) lk.stop();
      if (vk && typeof vk.initVodSubtitles === 'function') {
        try {
          vk.initVodSubtitles({
            autoPause: settings.autoPauseVideo !== false,
            isBubbleOpen: function () { return !!(bubble && bubble.classList.contains('jp-show')); },
            onWordLookup: handleLiveWordLookup,
            onHint: showHint,
          });
        } catch (_) {}
      }
    }
  }

  async function init() {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' });
      if (res && res.settings) Object.assign(settings, res.settings);
      if (!Array.isArray(settings.disabledSites)) settings.disabledSites = [];
    } catch (_) {}
    await furiLoadPrefs();
    try { vtWireUnblockGuard(); } catch (_) {}
    setTimeout(function () { try { vtProbeUnblock(); } catch (_) {} }, 1200);
    ytInit().catch(function () {});
    if (settings.furiganaOn && !isDedicatedVideoReadingExcluded()) {
      setTimeout(function () { if (!furi.on) furiToggle(); }, 600);
    }
    setTimeout(function () { readSysMaybeEnable(); }, 800);
    let lastRouteKey = location.pathname + location.search;
    const onRouteChange = function () {
      const now = location.pathname + location.search;
      if (now === lastRouteKey) return;
      lastRouteKey = now;
      setTimeout(function () { ytInit().catch(function () {}); }, 120);
    };
    try {
      window.addEventListener('yt-navigate-finish', function () {
        lastRouteKey = location.pathname + location.search;
        ytInit().catch(function () {});
      }, true);
      window.addEventListener('popstate', onRouteChange);
      window.addEventListener('hashchange', onRouteChange);
    } catch (_) {}
    // 优先使用现代 Navigation API（零轮询开销），缺失时降级为仅在前台激活的低频 2.5s 检查
    if (typeof window !== 'undefined' && window.navigation && typeof window.navigation.addEventListener === 'function') {
      try { window.navigation.addEventListener('navigatesuccess', onRouteChange); } catch (_) {}
    } else {
      setInterval(function () {
        if (!document.hidden) onRouteChange();
      }, 2500);
    }
  }

  // 自动化验证钩子（无密钥）
  function syncDebug() {
    try {
      window.__jptState = {
        head: (current && current.head) || '',
        visible: !!(bubble && bubble.classList.contains('jp-show')),
        meaning: (current && current.result && current.result.meaning) || '',
        bubbleText: (bubble && bubble.textContent) || '',
        // 1.6.2：句型预标注 mini 卡状态（closed shadow 内，外部不可见，这里只读暴露）
        gramCard: !!(gram.cardEl && gram.cardEl.style.display === 'block'),
        gramCardText: (gram.cardEl && gram.cardEl.textContent) || '',
        // 1.6.3：mini 卡当前定位（竖排贴靠自动化验证用）
        gramCardPos: (function () {
          try {
            return gram.cardEl && gram.cardEl.style.display === 'block'
              ? { left: gram.cardEl.style.left || '', top: gram.cardEl.style.top || '' }
              : null;
          } catch (_) { return null; }
        })(),
        gramBtnRect: (function () {
          try {
            const b = gram.cardEl && gram.cardEl.querySelector('[data-gact="look"]');
            return b && gram.cardEl.style.display === 'block' ? b.getBoundingClientRect().toJSON() : null;
          } catch (_) { return null; }
        })(),
        // v1.7.4（分工C）：气泡 FSRS 直透徽章状态（closed shadow 内只读暴露，E2E/沙箱断言用）
        fsrsBadgeText: (current && current.fsrsBadge && current.fsrsBadge.statusLabel) || '',
        fsrsBadgeTone: (current && current.fsrsBadge && current.fsrsBadge.badgeTone) || '',
        fsrsPct: (current && current.fsrsBadge && current.fsrsBadge.retentionPct != null)
          ? current.fsrsBadge.retentionPct : null,
        fsrsDueDays: (current && current.fsrsBadge && current.fsrsBadge.dueDays != null)
          ? current.fsrsBadge.dueDays : null,
        // v1.8.0：注音 / 句型 / 双语开关与全屏挂载态只读快照
        furiOn: !!furi.on,
        gramOn: !!gram.on,
        bilingualOn: !!bilingual.on,
      };
    } catch (_) {}
  }
  window.__jptDebug = {
    // v1.7.4（分工C）：气泡 FSRS 直透调试钩子（E2E/沙箱：读徽章态 + 直驱 1-4 评分链路）
    fsrsBadgeNow: function () {
      try { return (current && current.fsrsBadge) || null; } catch (_) { return null; }
    },
    fsrsRate: function (rating) {
      try { applyBubbleFsrsRate(Number(rating)); return true; } catch (_) { return false; }
    },
    fsrsStateNow: function () {
      try {
        return current ? {
          head: current.head || '',
          fsrsWord: current.fsrsWord || '',
          item: current.fsrsItem || null,
          mistake: current.fsrsMistake || null,
          badge: current.fsrsBadge || null,
        } : null;
      } catch (_) { return null; }
    },
    // v1.7.4：显式关闭气泡
    hideNow: function () {
      try { hideBubble(); return true; } catch (_) { return false; }
    },
    getLastAudioCaptureMode: function () {
      try {
        const k = videoKit();
        return (k && typeof k.getLastAudioCaptureMode === 'function')
          ? String(k.getLastAudioCaptureMode() || '')
          : '';
      } catch (_) { return ''; }
    },
    getLastGrammarChunks: function () {
      return Array.isArray(lastGrammarChunks) ? lastGrammarChunks : [];
    },
    getLastClauseTree: function () {
      return lastClauseTree || null;
    },
    setCustomGrammarChunks: function (chunks) {
      try {
        const arr = Array.isArray(chunks) ? chunks : [];
        const g = typeof globalThis !== 'undefined' ? globalThis : window;
        g.__JP_CUSTOM_GRAMMAR_CHUNKS__ = arr;
        try {
          if (chrome.storage && chrome.storage.local && chrome.storage.local.set) {
            chrome.storage.local.set({ jpCustomGrammarChunks: arr });
          }
        } catch (_) {}
        return true;
      } catch (e) {
        return false;
      }
    },
    toggleSegNow: function () {
      try { toggleSeg(); return true; } catch (e) { return false; }
    },
    grammarPreview: function (text) {
      try {
        const s = String(text || '');
        const m = s.match(/[一-龯々〆ヶぁ-ゖーァ-ヴー]/g) || [];
        const merged = mergeSegTokens(m.map((w) => ({ w: w, kana: '', m: w })));
        const chunks = merged.filter((t) => t && t.isGrammarChunk);
        if (chunks.length) lastGrammarChunks = chunks;
        return { chunks: chunks, html: segRowsHtml(merged) };
      } catch (e) {
        return { chunks: [], html: '', error: String((e && e.message) || e) };
      }
    },
    peek: function (x, y) {
      try { return headFromDblclick(x, y); } catch (e) { return 'ERR:' + e.message; }
    },
    looks: function (s) { return looksJapanese(s); },
    captionPeek: function (x, y) {
      try { return captionWordAt(x, y); } catch (e) { return 'ERR:' + e.message; }
    },
    captionChain: function (x, y) {
      try {
        const cc = captionChainAt(x, y);
        return cc === undefined ? 'UNDEF' : cc === null ? 'BLANK' : cc;
      } catch (e) { return 'ERR:' + e.message; }
    },
    lookupNow: function (x, y) {
      const h = headFromDblclick(x, y);
      if (h) {
        lookupAndShow(h, '', { left: x, top: y, bottom: y + 24, right: x + 24, width: 24, height: 24 }, 'word').catch(function () {});
      }
      return h;
    },
    translateSelection: function () {
      const text = exactSelection();
      if (text) {
        const mode = text.length > 30 ? 'selection' : 'word';
        lookupAndShow(text, mode === 'selection' ? text : '', rectFromSelection(), mode).catch(function () {});
      }
      return text;
    },
    head: () => (current && current.head) || '',
    visible: () => !!(bubble && bubble.classList.contains('jp-show')),
    meaning: () => (current && current.result && current.result.meaning) || '',
    bubbleText: () => (bubble && bubble.textContent) || '',
    bubbleRect: () => {
      if (!bubble) return null;
      const r = bubble.getBoundingClientRect();
      return {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        inViewport:
          r.width > 0 &&
          r.height > 0 &&
          r.top >= -2 &&
          r.left >= -2 &&
          r.bottom <= window.innerHeight + 2 &&
          r.right <= window.innerWidth + 2,
      };
    },
    saveBtnRect: () => {
      if (!shadow || !bubble) return null;
      const b = shadow.getElementById('jp-save');
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    },
    // v1.6.3：竖排自适应与防划选破除纯函数暴露（test/test-content-vertical.mjs 沙箱断言用）
    vt: {
      isVerticalWritingMode: isVerticalWritingMode,
      detectFromRect: vtDetectFromRect,
      computeBubblePosition: computeBubblePosition,
      rectNearPoint: rectNearPoint,
      furiBuildRuby: furiBuildRuby,
      ensurePageStyle: vtEnsurePageStyle,
      gramWrap: gramWrapParagraph,
      gramShowCard: gramShowCard,
      selectionBlocked: vtSelectionBlocked,
      enableTextSelectionFallback: enableTextSelectionFallback,
      guardEvent: vtGuardSelectionEvent,
      unblockCss: UNBLOCK_CSS,
      unblockState: function () {
        return {
          styleInjected: !!(unblockStyleEl && unblockStyleEl.isConnected),
          guardWired: unblockWired,
        };
      },
      pointer: vtLastPointer,
    },
    // v1.8.0：四态智能注音 / 声调折线 / 双向无损协调器 / 全屏挂载 / 制卡 / 新闻精讲调试与单测钩子
    furi: {
      splitOkuriganaSegments: splitOkuriganaSegments,
      splitKanaMorae: splitKanaMorae,
      parsePitchAccentNumber: parsePitchAccentNumber,
      buildRuby: furiBuildRuby,
      buildTokenFragment: furiBuildTokenFragment,
      applyTokensToElement: furiApplyTokensToElement,
      unwrapElement: furiUnwrapElement,
      hideWordInDom: hideWordFuriganaInDom,
      toggle: furiToggle,
      off: furiOff,
    },
    gram: {
      textNodes: gramTextNodes,
      paraText: gramParaText,
      wrapParagraph: gramWrapParagraph,
      coordinateWrapParagraph: gramCoordinateWrapParagraph,
      screenBucket: gramScreenBucket,
      toggle: gramToggle,
      off: gramOff,
    },
    bilingual: {
      toggle: bilingualToggle,
      isActive: function () { return !!bilingual.on; },
    },
    hover: {
      extractWordAt: extractHoverWordAt,
      modifierMatches: hoverModifierMatches,
      clearHighlight: clearHoverHighlight,
    },
    shouldAutoSpeakWord: shouldAutoSpeakWord,
    autoSpeakOnSelect: function () { return settings.autoSpeakOnSelect !== false; },
    pitch: {
      morae: morae,
      pitchVisual: pitchVisual,
      pitchKernel: pitchKernel,
    },
    vocabRecall: {
      start: vocabRecallStart,
      stop: vocabRecallStop,
      isActive: function () { return !!vocabRecall.on; },
    },
    fullscreen: {
      syncMount: syncHostFullscreenMount,
      getTarget: getFullscreenMountTarget,
      attachShield: attachPlayerEventShield,
    },
    bubbleActions: {
      markKnown: markCurrentWordKnown,
      newsAiExplain: runNewsAiExplain,
      pushMiningCard: bubblePushMiningCard,
      highlightSentenceHtml: buildHighlightedSentenceHtml,
    },
    // v1.6.4：通用视频页 / 语法剖析 / 文章透视（test/test-video-adapter.mjs 沙箱断言用）
    syntax: {
      build: buildBubbleSyntaxTree,
      render: syntaxTreeHtml,
      toggle: toggleSyntaxTree,
      badges: bubbleBadgeListFromDissect,
      renderDissect: bubbleDissectHtml,
      htmlFor: syntaxTreeHtmlFor,
      hasDissect: currentDissectFn,
      clauseTree: buildClauseTreeFor,
      clauseTreeHtml: clauseTreeHtml,
      detectTaigendome: detectTaigendome,
    },
    article: {
      analyze: analyzePageArticle,
      collectParagraphs: collectArticleParagraphs,
    },
    vp: {
      platform: vpPlatform,
      isVideoPage: vpIsVideoPage,
      isLivestream: vpIsLivestream,
      hasSubtitles: vpHasSubtitles,
      captionText: vpCaptionText,
      timestamp: ytVideoTimestamp,
      attachAudio: vpAttachAudioClip,
      audioBusy: function () { return vpAudioBusy; },
      captureSave: bubbleCaptureAudioSave,
      audioSaveBusy: function () { return bubbleAudioSaveBusy; },
      audioAvailable: bubbleAudioAvailable,
    },
    ui: {
      audioSaveBtnText: function () {
        try {
          const b = shadow && shadow.getElementById('jp-audio-save');
          return b ? String(b.textContent || '') : '';
        } catch (_) { return ''; }
      },
      statusText: function () {
        try {
          const el = shadow && shadow.getElementById('jp-status');
          return el ? String(el.textContent || '') : '';
        } catch (_) { return ''; }
      },
    },
  };

  init().then(syncDebug);
  syncDebug();
})();
