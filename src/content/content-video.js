// 日语划词翻译 - 通用视频适配与原声切片模块（v1.6.5 Round 15 分工B）
// 在不引入构建工具的前提下从 content.js 剥离的通用视频能力，经 manifest
// content_scripts 顺序注入（["content-video.js","content.js"]）后挂载到
// globalThis.__JP_VIDEO_KIT__，供 content.js 与 Node 沙箱单测共用：
//   · 平台识别：YouTube watch / Bilibili（普通视频+番剧）/ 通用 HTML5 <video>
//   · 字幕归一化：B站字幕 JSON 与 WebVTT → 统一 { from, to, text } 结构
//   · 当前句定位：findActiveCueAt（含前后邻句预取）
//   · 通用播放器适配器：createVideoAdapter（统一选区/时间/倍速/当前字幕口径）
//   · 原声切片：sliceAudioBufferToWavDataUrl（纯函数 PCM→WAV DataURL，可离线单测）
//     与 captureVideoAudioSlice（真实浏览器 MediaStream 捕获，CORS 受限优雅降级）
// v1.6.5（Round 15 分工B）新增：
//   · parseSubtitleText：SRT / WebVTT 通用字幕解析（冻结协议 §2.2，index/startTime/endTime/text）
//   · captureAndPackCurrentSubtitleAudio：第一现场一键捕获当前字幕句伴音并打包为
//     SAVE_AUDIO_CLIP 数据包（同源/blob 走 fetch+decodeAudioData 100% 无损 16-bit PCM WAV；
//     跨域走 MediaStream 捕获；全程优雅降级绝不抛出）
// v1.6.6（Round 16 分工B）新增：
//   · parseLrcText：.lrc 歌词解析（[mm:ss.xx]/[mm:ss.xxx] 单/多时间戳同行、[offset:±N]
//     毫秒偏移修正、元数据标签过滤、endTime 自动推导），parseSubtitleText 自动路由 LRC
//   · captureAndPackCurrentSubtitleAudio 四级降级管线插入第 3 级 Offscreen 穿透捕获：
//     第 1/2 级跨域失败且 offscreenFallback !== false 时，经 CAPTURE_TAB_AUDIO_OFFSCREEN
//     消息（Service Worker → offscreen 文档 tabCapture 内录）取 16-bit PCM WAV DataURL，
//     返回 { ok:true, mode:'offscreen', mimeType, dataUrl, durationMs, captureMode }；
//     仍失败回退第 4 级 tts-fallback（ok:false + fallbackTts + mode:'tts-fallback'）
//   · getLastAudioCaptureMode：最近一次录音模式读回（'wav-direct'|'mediarecorder'|
//     'offscreen'|'tts-fallback'），供气泡调试钩子 __jptDebug 与单测断言
// 兼容说明：本文件必须能在三种环境运行——
//   1) Chrome MV3 content script（挂 globalThis）
//   2) Node require()（module.exports 导出，供 test/test-video-adapter.mjs）
//   3) Node vm 沙箱（content.js 经 globalThis.__JP_VIDEO_KIT__ 引用）
(function (global) {
  'use strict';

  // —— 基础工具 ——

  function toHref(url) {
    try {
      if (typeof url === 'string') return url;
      if (url && typeof url.href === 'string') return url.href;
      return String(url || '');
    } catch (_) { return ''; }
  }

  // 清洗字幕文本：剥 HTML 标签、剥 ASS 特效花括号（{\an8}）、去音乐符号（♪♫♬♩♭与服务端 emoji）、折叠空白
  const MUSIC_SYM_RE = /[\u2669-\u266F\u{1F3A6}\u{1F3B5}\u{1F3B6}\u{1F3BC}\u{1F399}\u{1F39A}\u{1F39B}★☆]/gu;
  const ASS_BRACE_RE = /\{[^}]*\}/g;
  function cleanSubtitleText(s) {
    return String(s == null ? '' : s)
      .replace(/<[^>]*>/g, '')
      .replace(ASS_BRACE_RE, '')
      .replace(MUSIC_SYM_RE, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // —— 1. 平台识别与直播判定 ——

  function isVisibleLiveBadge(el) {
    if (!el) return false;
    try {
      if (el.disabled === true) return false;
      if (typeof el.getAttribute === 'function') {
        const dis = el.getAttribute('disabled');
        if (dis !== null && dis !== 'false') return false;
        const stAttr = String(el.getAttribute('style') || '');
        if (/display\s*:\s*none/i.test(stAttr) || /visibility\s*:\s*hidden/i.test(stAttr)) return false;
      }
      if (el.style && (el.style.display === 'none' || el.style.visibility === 'hidden')) return false;
      return true;
    } catch (_) {
      return false;
    }
  }

  const TWITCH_NON_VIDEO_PATH_RE = /^\/(?:directory|settings|downloads|jobs|p|turbo|wallet|inventory|drops|subscriptions|friends|messages|search)(?:\/|$)/i;
  const TWITCH_VOD_PATH_RE = /^\/(?:videos|clip)(?:\/|$)|\/clip\//i;
  const YT_LIVE_PATH_RE = /^\/(?:live(?:\/|$)|@[^/]+\/live(?:\/|$)|channel\/[^/]+\/live(?:\/|$)|c\/[^/]+\/live(?:\/|$))/i;

  /**
   * detectVideoPlatform(url, doc)
   * @param {string|Location} url 页面地址（location.href）
   * @param {Document} [doc] 页面文档（可选；缺省时仅按 URL 判定）
   * @returns {'youtube'|'twitch'|'bilibili'|'html5'|'none'}
   */
  function detectVideoPlatform(url, doc) {
    let host = '';
    let path = '';
    const href = toHref(url);
    if (href) {
      try {
        const u = new URL(href, 'https://example.invalid');
        host = (u.hostname || '').toLowerCase();
        path = u.pathname || '';
      } catch (_) { host = ''; path = ''; }
    }
    const isYtHost = /(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host);
    const isYtUrl = isYtHost && (/^\/watch\b/.test(path) || YT_LIVE_PATH_RE.test(path));
    const isTwitchExt = /(^|\.)ext-twitch\.tv$/.test(host);
    const isTwitchMain = /(^|\.)twitch\.tv$/.test(host) && !TWITCH_NON_VIDEO_PATH_RE.test(path);
    const isTwitchUrl = isTwitchExt || isTwitchMain;
    const isBbUrl = /(^|\.)bilibili\.com$/.test(host) &&
      (host === 'live.bilibili.com' || /^\/video\//.test(path) || /^\/bangumi\/play\//.test(path) || /^\/festival\//.test(path));
    let docHas = null;
    if (doc && typeof doc.querySelector === 'function') {
      try {
        docHas = {
          yt: !!doc.querySelector('.ytp-caption-segment') || !!doc.querySelector('ytd-watch-flexy[is-live-now]'),
          twitch: !!doc.querySelector('[data-a-target="video-player"]') ||
                  !!doc.querySelector('[data-a-target="player-captions-container"]'),
          bb: !!doc.querySelector('.bpx-player-subtitle-panel-text') ||
              !!doc.querySelector('.bilibili-player-video-subtitle'),
          video: !!doc.querySelector('video'),
        };
      } catch (_) { docHas = null; }
    }
    if (isYtUrl || (docHas && docHas.yt)) return 'youtube';
    if (isTwitchUrl || (docHas && docHas.twitch)) return 'twitch';
    if (isBbUrl || (docHas && docHas.bb)) return 'bilibili';
    if (docHas && docHas.video) return 'html5';
    return 'none';
  }

  /**
   * isLivestream(url, doc)
   * 精准判定当前页面是否为正在进行的视频直播（YouTube Live / Twitch Live / Bilibili Live）
   * @param {string|Location} url 页面地址
   * @param {Document} [doc] 页面文档（可选）
   * @returns {boolean}
   */
  function isLivestream(url, doc) {
    let host = '';
    let path = '';
    const href = toHref(url);
    if (href) {
      try {
        const u = new URL(href, 'https://example.invalid');
        host = (u.hostname || '').toLowerCase();
        path = u.pathname || '';
      } catch (_) { host = ''; path = ''; }
    }
    if (/(^|\.)ext-twitch\.tv$/.test(host)) return true;
    if (host === 'live.bilibili.com') return true;
    const isYtHost = /(^|\.)(youtube\.com|youtube-nocookie\.com)$/.test(host);
    if (isYtHost && YT_LIVE_PATH_RE.test(path)) return true;
    const isClipsTwitch = /^clips\.twitch\.tv$/.test(host);
    if (isClipsTwitch || TWITCH_VOD_PATH_RE.test(path) || TWITCH_NON_VIDEO_PATH_RE.test(path)) return false;

    const hasDoc = !!(doc && typeof doc.querySelector === 'function');
    if (hasDoc) {
      try {
        if (doc.querySelector('ytd-watch-flexy[is-live-now]')) return true;
        if (doc.querySelector('.html5-video-player.ytp-live')) return true;
        const ytBadge = doc.querySelector('.ytp-live-badge');
        if (isVisibleLiveBadge(ytBadge)) return true;

        const twLiveSels = [
          '[data-a-target="animated-channel-viewers-count"]',
          '[data-a-target="player-overlay-live-indicator"]',
          '[data-a-target="live-badge"]',
          '.tw-channel-status-text-indicator',
        ];
        for (let i = 0; i < twLiveSels.length; i++) {
          const el = doc.querySelector(twLiveSels[i]);
          if (isVisibleLiveBadge(el)) return true;
        }
        const v = doc.querySelector('video.html5-main-video') ||
                  doc.querySelector('[data-a-target="video-player"] video') ||
                  doc.querySelector('video');
        if (v && v.duration === Infinity) return true;
      } catch (_) {}
      return false;
    }

    // 仅传 URL 未传 doc 时：Twitch 频道直达页（如 twitch.tv/<channel>）按直播路由识别
    if (/(^|\.)twitch\.tv$/.test(host) && /^\/[A-Za-z0-9_]{2,30}\/?$/.test(path)) {
      return true;
    }
    return false;
  }

  // —— 2. B站字幕 JSON 归一化 ——

  /**
   * normalizeBilibiliSubtitles(rawJson)
   * 接受 { body: [{from,to,content}] } 或数组直传；输出按 from 升序的统一结构。
   * @returns {Array<{from:number,to:number,text:string}>}
   */
  function normalizeBilibiliSubtitles(rawJson) {
    let list = null;
    try {
      if (Array.isArray(rawJson)) list = rawJson;
      else if (rawJson && Array.isArray(rawJson.body)) list = rawJson.body;
      else if (rawJson && Array.isArray(rawJson.data)) list = rawJson.data;
    } catch (_) { list = null; }
    if (!list) return [];
    const out = [];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || typeof it !== 'object') continue;
      let from = Number(it.from);
      let to = Number(it.to);
      if (!isFinite(from) || !isFinite(to)) continue;
      const text = cleanSubtitleText(it.content != null ? it.content : it.text);
      if (!text) continue;
      if (to < from) { const t = from; from = to; to = t; }
      out.push({ from: from, to: to, text: text });
    }
    out.sort(function (a, b) { return a.from - b.from || a.to - b.to; });
    return out;
  }

  // —— 3. WebVTT 解析 ——

  // 时间戳：支持 MM:SS.mmm 与 HH:MM:SS.mmm（兼 WebVTT 的 . 与 SRT 的 , 毫秒分隔）
  function parseVttTime(s) {
    const m = /^\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/.exec(String(s || ''));
    if (!m) return NaN;
    const h = m[1] ? parseInt(m[1], 10) : 0;
    const mm = parseInt(m[2], 10);
    const ss = parseInt(m[3], 10);
    const ms = parseInt((m[4] + '00').slice(0, 3), 10);
    return h * 3600 + mm * 60 + ss + ms / 1000;
  }

  /**
   * parseWebVttText(vttString)
   * 解析标准 WebVTT 文本（<track> 响应体等），剥离 HTML 标签，统一结构输出。
   * @returns {Array<{from:number,to:number,text:string}>}
   */
  function parseWebVttText(vttString) {
    const raw = String(vttString == null ? '' : vttString).replace(/\r\n?/g, '\n');
    if (!raw.trim()) return [];
    const blocks = raw.split(/\n{2,}/);
    const out = [];
    for (let b = 0; b < blocks.length; b++) {
      const lines = blocks[b].split('\n').filter(function (l) { return l.trim().length; });
      if (!lines.length) continue;
      if (/^\s*(NOTE|STYLE|REGION)\b/.test(lines[0])) continue;
      let ti = -1;
      for (let i = 0; i < Math.min(lines.length, 3); i++) {
        if (lines[i].indexOf('-->') >= 0) { ti = i; break; }
      }
      if (ti < 0) continue;
      const parts = lines[ti].split('-->');
      let from = parseVttTime(parts[0]);
      let to = parseVttTime(parts.length > 1 ? parts[1] : '');
      const textLines = lines.slice(ti + 1)
        .map(function (l) { return cleanSubtitleText(l); })
        .filter(function (l) { return l.length; })
        .join('\n');
      if (!isFinite(from) || !isFinite(to) || !textLines) continue;
      if (to < from) { const t = from; from = to; to = t; }
      out.push({ from: from, to: to, text: textLines });
    }
    out.sort(function (a, b) { return a.from - b.from || a.to - b.to; });
    return out;
  }

  // —— 4. 当前句定位 ——

  /**
   * findActiveCueAt(cues, currentTimeSec)
   * 线性定位当前播放秒数命中的字幕条目（含前后邻句，供单句重播/预取）。
   * @returns {{index:number, cue:(object|null), prev:(object|null), next:(object|null)}}
   */
  function findActiveCueAt(cues, currentTimeSec) {
    const res = { index: -1, cue: null, prev: null, next: null };
    if (!Array.isArray(cues) || !cues.length) return res;
    const t = Number(currentTimeSec);
    if (!isFinite(t)) return res;
    for (let i = 0; i < cues.length; i++) {
      const c = cues[i];
      if (!c || typeof c !== 'object') continue;
      const from = Number(c.from);
      if (!isFinite(from)) continue;
      let to = Number(c.to);
      if (!isFinite(to)) to = from;
      if (to < from) to = from;
      if (t >= from && t < to) {
        res.index = i;
        res.cue = c;
        res.prev = i > 0 ? cues[i - 1] : null;
        res.next = i < cues.length - 1 ? cues[i + 1] : null;
        return res;
      }
    }
    // 未命中（句间空白/快进）：仍给出 prev/next，供「上一句/下一句」预取
    for (let i = 0; i < cues.length; i++) {
      const from = Number(cues[i] && cues[i].from);
      if (isFinite(from) && from <= t) res.prev = cues[i];
      else { res.next = cues[i]; break; }
    }
    return res;
  }

  // —— 5. 通用视频适配器 ——

  const VIDEO_SELS = {
    youtube: ['video.html5-main-video', 'video'],
    twitch: ['[data-a-target="video-player"] video', '.video-player__container video', '.persistent-player video', 'video'],
    bilibili: ['.bpx-player-video-wrap video', '.bpx-player-container video', '#bilibili-player video', 'video.bpx-player-video-element', 'video'],
    html5: ['video'],
    none: ['video'],
  };

  function q1(doc, sel) {
    try { return doc.querySelector(sel) || null; } catch (_) { return null; }
  }
  function qAll(doc, sel) {
    try {
      const l = doc.querySelectorAll(sel);
      return l && l.length ? Array.prototype.slice.call(l) : [];
    } catch (_) { return []; }
  }

  // textTracks（HTML5 <track>）→ 统一 cue 列表
  function cuesFromTextTracks(videoEl) {
    const out = [];
    try {
      const tt = videoEl && videoEl.textTracks;
      if (!tt || !tt.length) return out;
      for (let i = 0; i < tt.length; i++) {
        const tr = tt[i];
        if (!tr || !/^subtit|^capt/i.test(String(tr.kind || ''))) continue;
        const cues = tr.cues;
        if (!cues || !cues.length) continue;
        for (let k = 0; k < cues.length; k++) {
          const c = cues[k];
          if (!c) continue;
          const text = cleanSubtitleText(c.text);
          if (!text) continue;
          out.push({ from: Number(c.startTime) || 0, to: Number(c.endTime) || 0, text: text });
        }
      }
    } catch (_) {}
    out.sort(function (a, b) { return a.from - b.from || a.to - b.to; });
    return out;
  }

  // 当前激活 textTrack 的 activeCues 文本（HTML5 平台字幕不在 DOM 里，读不到就空串）
  function activeTextFromTextTracks(videoEl) {
    try {
      const tt = videoEl && videoEl.textTracks;
      if (!tt || !tt.length) return '';
      // showing/hidden 优先（showing 才有可靠 activeCues），无标注时取首个有 activeCues 的
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < tt.length; i++) {
          const tr = tt[i];
          if (!tr || !/^subtit|^capt/i.test(String(tr.kind || ''))) continue;
          if (pass === 0 && tr.mode !== 'showing' && tr.mode !== 'hidden') continue;
          const cues = tr.activeCues;
          if (!cues || !cues.length) continue;
          let t = '';
          for (let k = 0; k < cues.length; k++) t += String((cues[k] && cues[k].text) || '') + ' ';
          return cleanSubtitleText(t);
        }
      }
    } catch (_) {}
    return '';
  }

  /**
   * createVideoAdapter(doc, win)
   * 统一封装 YouTube / Bilibili / HTML5 <video> 的常用操作。
   */
  function createVideoAdapter(doc, win) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    const w = win || (typeof window !== 'undefined' ? window : null);
    let href = '';
    try { href = (w && w.location && w.location.href) || (typeof location !== 'undefined' ? location.href : ''); } catch (_) {}
    const platform = detectVideoPlatform(href, d);
    const sels = VIDEO_SELS[platform] || VIDEO_SELS.html5;

    function getVideoElement() {
      for (let i = 0; i < sels.length; i++) {
        const v = q1(d, sels[i]);
        if (v) return v;
      }
      return null;
    }

    function getCurrentTime() {
      const v = getVideoElement();
      try {
        const t = v ? Number(v.currentTime) : 0;
        return isFinite(t) && t >= 0 ? t : 0;
      } catch (_) { return 0; }
    }

    function seekTo(sec) {
      const v = getVideoElement();
      if (!v) return false;
      try {
        let s = Number(sec);
        if (!isFinite(s) || s < 0) s = 0;
        const dur = Number(v.duration);
        if (isFinite(dur) && dur > 0 && s > dur) s = dur;
        v.currentTime = s;
        return true;
      } catch (_) { return false; }
    }

    function setPlaybackRate(rate) {
      let r = Number(rate);
      if (!isFinite(r) || r <= 0) r = 1;
      if (r < 0.0625) r = 0.0625;
      if (r > 16) r = 16;
      const v = getVideoElement();
      if (!v) return r;
      try { v.playbackRate = r; } catch (_) {}
      return r;
    }

    function getActiveSubtitleText() {
      if (platform === 'youtube') {
        const segs = qAll(d, '.ytp-caption-segment');
        let t = '';
        for (let i = 0; i < segs.length; i++) t += String(segs[i].textContent || '') + ' ';
        return cleanSubtitleText(t);
      }
      if (platform === 'twitch') {
        const twSels = ['[data-a-target="player-captions-container"]', '.player-captions-container', '[aria-live="polite"]'];
        for (let i = 0; i < twSels.length; i++) {
          const els = qAll(d, twSels[i]);
          if (!els.length) continue;
          let t = '';
          for (let k = 0; k < els.length; k++) t += String(els[k].textContent || '') + ' ';
          const clean = cleanSubtitleText(t);
          if (clean) return clean;
        }
        return '';
      }
      if (platform === 'bilibili') {
        const sels2 = ['.bpx-player-subtitle-panel-text', '.bili-subtitle-x-subtitle-panel-text'];
        for (let i = 0; i < sels2.length; i++) {
          const els = qAll(d, sels2[i]);
          if (!els.length) continue;
          let t = '';
          for (let k = 0; k < els.length; k++) t += String(els[k].textContent || '') + ' ';
          const clean = cleanSubtitleText(t);
          if (clean) return clean;
        }
        return '';
      }
      // html5：浏览器渲染字幕不在 DOM，读 textTracks.activeCues
      const v = getVideoElement();
      return v ? activeTextFromTextTracks(v) : '';
    }

    function getSubtitlesList() {
      // YouTube / Twitch VOD：若已通过 initVodSubtitles 拉取全量时间轴则返回规范 cue 列表
      if ((platform === 'youtube' || platform === 'twitch') && vodState.active && Array.isArray(vodState.cues) && vodState.cues.length) {
        return vodState.cues.slice();
      }
      if (platform === 'twitch') {
        const vTw = getVideoElement();
        const ttCues = vTw ? cuesFromTextTracks(vTw) : [];
        if (ttCues.length) return ttCues;
      }
      if (platform === 'html5') {
        const v = getVideoElement();
        return v ? cuesFromTextTracks(v) : [];
      }
      return [];
    }

    function getCurrentCue() {
      const list = getSubtitlesList();
      if (list.length) return findActiveCueAt(list, getCurrentTime()).cue;
      // DOM 字幕平台：给不出时间轴，返回仅含文本的结构（null 字段=未知）
      const text = getActiveSubtitleText();
      return text ? { from: null, to: null, text: text } : null;
    }

    return {
      platform: platform,
      getPlatform: function () { return platform; },
      isLivestream: function () { return isLivestream(href, d); },
      getVideoElement: getVideoElement,
      getCurrentTime: getCurrentTime,
      getCurrentCue: getCurrentCue,
      seekTo: seekTo,
      setPlaybackRate: setPlaybackRate,
      getActiveSubtitleText: getActiveSubtitleText,
      getSubtitlesList: getSubtitlesList,
    };
  }

  // —— 6. 原声切片：纯函数 PCM → WAV DataURL ——

  // 自带 base64 编码（不依赖 btoa，Node 沙箱/Worker 环境同样可用）
  const B64T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  function bytesToBase64(u8) {
    let out = '';
    const n = u8.length;
    for (let i = 0; i < n; i += 3) {
      const b0 = u8[i];
      const b1 = i + 1 < n ? u8[i + 1] : 0;
      const b2 = i + 2 < n ? u8[i + 2] : 0;
      out += B64T[b0 >> 2] + B64T[((b0 & 3) << 4) | (b1 >> 4)];
      out += i + 1 < n ? B64T[((b1 & 15) << 2) | (b2 >> 6)] : '=';
      out += i + 2 < n ? B64T[b2 & 63] : '=';
    }
    return out;
  }

  // 44 字节标准 RIFF/WAVE 头 + 16-bit PCM 数据 → data:audio/wav;base64,...
  function pcm16ToWavDataUrl(samples16, sampleRate) {
    const n = samples16.length;
    const buf = new Uint8Array(44 + n * 2);
    const dv = new DataView(buf.buffer);
    const wstr = function (off, s) { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
    const u32 = function (off, v) { dv.setUint32(off, v, true); };
    const u16 = function (off, v) { dv.setUint16(off, v, true); };
    wstr(0, 'RIFF'); u32(4, 36 + n * 2); wstr(8, 'WAVE');
    wstr(12, 'fmt '); u32(16, 16); u16(20, 1); u16(22, 1); // PCM / 单声道
    u32(24, sampleRate); u32(28, sampleRate * 2); u16(32, 2); u16(34, 16);
    wstr(36, 'data'); u32(40, n * 2);
    for (let i = 0; i < n; i++) dv.setInt16(44 + i * 2, samples16[i], true);
    return 'data:audio/wav;base64,' + bytesToBase64(buf);
  }

  /**
   * sliceAudioBufferToWavDataUrl(samplesFloat32, sampleRate, startSec, durationSec, targetSampleRate)
   * 纯函数：单声道 Float32 采样截取 [startSec, startSec+durationSec]（最长钳 5 秒），
   * 降采样至 targetSampleRate（默认 8000Hz）、编码 16-bit PCM WAV DataURL。
   * 4 秒 @8kHz 16-bit ≈ 64KB 二进制（< 65KB），保证生词桶体积可控。
   * @returns {string} DataURL；输入非法/无可截取采样时返回 ''
   */
  function sliceAudioBufferToWavDataUrl(samplesFloat32, sampleRate, startSec, durationSec, targetSampleRate) {
    try {
      const src = samplesFloat32;
      const n = src && typeof src.length === 'number' ? src.length : 0;
      const sr = Number(sampleRate);
      if (!n || !isFinite(sr) || sr <= 0) return '';
      const dur = Number(durationSec);
      if (!isFinite(dur) || dur <= 0) return '';
      const maxDur = Math.min(dur, 5); // 原声切片最长 5 秒（方案冻结）
      const start = Math.max(0, Number(startSec) || 0);
      const avail = n / sr; // 输入可用总时长
      if (!isFinite(avail) || start >= avail) return '';
      const realDur = Math.min(maxDur, avail - start);
      if (realDur <= 0) return '';
      const tr = Number(targetSampleRate) > 0 ? Number(targetSampleRate) : 8000;
      const outLen = Math.max(1, Math.floor(realDur * tr));
      const step = sr / tr;
      const firstIdx = Math.floor(start * sr);
      const out = new Int16Array(outLen);
      for (let i = 0; i < outLen; i++) {
        const pos = firstIdx + i * step;
        const i0 = Math.floor(pos);
        const frac = pos - i0;
        const a = i0 < n ? src[i0] : 0;
        const b = i0 + 1 < n ? src[i0 + 1] : a; // 线性插值降采样
        let v = a + (b - a) * frac;
        if (!isFinite(v)) v = 0;
        if (v > 1) v = 1;
        if (v < -1) v = -1;
        out[i] = Math.round(v * 32767);
      }
      return pcm16ToWavDataUrl(out, tr);
    } catch (_) {
      return '';
    }
  }

  // —— 7. 原声切片：真实浏览器 MediaStream 捕获 ——

  function blobToDataUrl(blob) {
    return new Promise(function (resolve) {
      try {
        if (typeof FileReader === 'function') {
          const fr = new FileReader();
          fr.onload = function () { resolve(String(fr.result || '')); };
          fr.onerror = function () { resolve(''); };
          fr.readAsDataURL(blob);
          return;
        }
        if (blob && typeof blob.arrayBuffer === 'function') {
          Promise.resolve(blob.arrayBuffer()).then(function (buf) {
            resolve('data:' + (blob.type || 'application/octet-stream') + ';base64,' +
              bytesToBase64(new Uint8Array(buf)));
          }).catch(function () { resolve(''); });
          return;
        }
        resolve('');
      } catch (_) { resolve(''); }
    });
  }

  /**
   * captureVideoAudioSlice(videoEl, options)
   * 真实浏览器环境截取当前句原声：优先 videoEl.captureStream()/mozCaptureStream()
   * + MediaRecorder（audio/webm;codecs=opus, 24kbps）；MediaRecorder 不可用时退
   * AudioContext 采 PCM 编 WAV。CORS tainted / 无音轨 / 全程任何异常都不抛出——
   * 一律 resolve { ok:false, reason:'CORS_OR_UNSUPPORTED', dataUrl:null }，
   * 绝不打断收藏主流程。
   * @returns {Promise<{ok:boolean, dataUrl:(string|null), mime:string, durationMs:number, videoTime:number, reason?:string}>}
   */
  function captureVideoAudioSlice(videoEl, options) {
    const opts = options || {};
    const durationMs = Math.max(300, Math.min(Number(opts.durationMs) || 3600, 5000));
    let videoTime = 0;
    try {
      videoTime = typeof opts.videoTime === 'number' && isFinite(opts.videoTime)
        ? opts.videoTime
        : (videoEl && isFinite(Number(videoEl.currentTime)) ? Number(videoEl.currentTime) : 0);
    } catch (_) { videoTime = 0; }
    return new Promise(function (resolve) {
      const fail = function (reason) {
        resolve({ ok: false, reason: reason || 'CORS_OR_UNSUPPORTED', dataUrl: null, mime: '', durationMs: durationMs, videoTime: videoTime });
      };
      let stream = null;
      try {
        if (!videoEl || (typeof videoEl.captureStream !== 'function' && typeof videoEl.mozCaptureStream !== 'function')) {
          fail('CORS_OR_UNSUPPORTED');
          return;
        }
        stream = videoEl.captureStream
          ? videoEl.captureStream()
          : videoEl.mozCaptureStream();
        if (!stream) { fail('CORS_OR_UNSUPPORTED'); return; }
        const tracks = typeof stream.getAudioTracks === 'function' ? stream.getAudioTracks() : [];
        if (!tracks || !tracks.length) { fail('CORS_OR_UNSUPPORTED'); return; } // CORS tainted / 无音轨
      } catch (e) {
        fail('CORS_OR_UNSUPPORTED'); // SecurityError（跨域媒体）等一律降级
        return;
      }

      const stopTracks = function () {
        try {
          const all = typeof stream.getTracks === 'function' ? stream.getTracks() : [];
          for (let i = 0; i < all.length; i++) { try { if (all[i] && all[i].stop) all[i].stop(); } catch (_) {} }
        } catch (_) {}
      };

      const MR = typeof MediaRecorder !== 'undefined' ? MediaRecorder : null;
      const canWebm = !!(MR && MR.isTypeSupported && MR.isTypeSupported('audio/webm;codecs=opus'));
      if (MR && canWebm) {
        // —— MediaRecorder 路径（WebM/Opus，体积最优）——
        let rec = null;
        let guard = null;
        try {
          rec = new MR(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 24000 });
        } catch (_) { rec = null; }
        if (!rec) { stopTracks(); fail('CORS_OR_UNSUPPORTED'); return; }
        const chunks = [];
        let settled = false;
        const finish = function (ok, dataUrl, mime) {
          if (settled) return;
          settled = true;
          if (guard) { clearTimeout(guard); guard = null; }
          stopTracks();
          if (ok && dataUrl) resolve({ ok: true, dataUrl: dataUrl, mime: mime || 'audio/webm;codecs=opus', durationMs: durationMs, videoTime: videoTime });
          else fail('CAPTURE_FAILED');
        };
        guard = setTimeout(function () {
          try { if (rec && rec.state && rec.state !== 'inactive') rec.stop(); } catch (_) { finish(false); }
        }, durationMs + 800);
        rec.ondataavailable = function (e) {
          try { if (e && e.data) chunks.push(e.data); } catch (_) {}
        };
        rec.onstop = function () {
          try {
            if (!chunks.length) { finish(false); return; }
            const mime = 'audio/webm;codecs=opus';
            const blob = new Blob(chunks, { type: mime });
            blobToDataUrl(blob).then(function (dataUrl) {
              if (dataUrl && dataUrl.indexOf('data:') === 0) finish(true, dataUrl, mime);
              else finish(false);
            });
          } catch (_) { finish(false); }
        };
        try { rec.start(200); } catch (_) { finish(false); }
        return;
      }

      // —— AudioContext 路径（无 MediaRecorder 环境：采 PCM 编 WAV）——
      const AC = typeof AudioContext !== 'undefined' ? AudioContext
        : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
      if (!AC) { stopTracks(); fail('CORS_OR_UNSUPPORTED'); return; }
      let ctx = null;
      try {
        ctx = new AC();
        const srcNode = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(4096, 1, 1);
        const collected = [];
        const total = Math.ceil(durationMs / 1000 * ctx.sampleRate);
        let got = 0;
        let settled2 = false;
        const done = function (dataUrl) {
          if (settled2) return;
          settled2 = true;
          try { proc.disconnect(); } catch (_) {}
          try { srcNode.disconnect(); } catch (_) {}
          try { ctx.close(); } catch (_) {}
          stopTracks();
          if (dataUrl) resolve({ ok: true, dataUrl: dataUrl, mime: 'audio/wav', durationMs: durationMs, videoTime: videoTime });
          else fail('CAPTURE_FAILED');
        };
        proc.onaudioprocess = function (ev) {
          try {
            const inp = ev.inputBuffer && ev.inputBuffer.getChannelData(0);
            if (inp && got < total) {
              collected.push(new Float32Array(inp));
              got += inp.length;
              if (got >= total) done(sliceAudioBufferToWavDataUrl(concatFloat32(collected, got), ctx.sampleRate, 0, durationMs, 16000));
            }
          } catch (_) { done(null); }
        };
        srcNode.connect(proc);
        try { proc.connect(ctx.destination); } catch (_) {} // 部分实现要求连到输出才驱动回调（静音即可）
      } catch (_) {
        try { if (ctx && ctx.close) ctx.close(); } catch (_) {}
        stopTracks();
        fail('CORS_OR_UNSUPPORTED');
      }
    });
  }

  function concatFloat32(list, total) {
    const out = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const n = Math.min(c.length, total - off);
      for (let k = 0; k < n; k++) out[off + k] = c[k];
      off += n;
      if (off >= total) break;
    }
    return out;
  }

  // —— 8. SRT / WebVTT / LRC 通用字幕解析（v1.6.5 Round 15 / v1.6.6 Round 16 冻结协议 §2.2）——

  /**
   * detectSubtitleFormat(rawText)
   * 自动探测字幕格式：WEBVTT 头 → vtt；毫秒逗号时间码（SRT 特征）→ srt；
   * [mm:ss.xx] 时间标签特征（且无 -->）→ lrc；其余按 vtt 宽容处理。
   * @returns {'srt'|'vtt'|'lrc'}
   */
  function detectSubtitleFormat(rawText) {
    const s = String(rawText == null ? '' : rawText);
    if (/^\s*WEBVTT\b/m.test(s.slice(0, 200))) return 'vtt';
    if (/\d{1,2}:\d{2}:\d{2},\d{1,3}\s*-->/.test(s) || /\d{1,2}:\d{2},\d{1,3}\s*-->/.test(s)) return 'srt';
    if (s.indexOf('-->') < 0 && LRC_HAS_TIME_RE.test(s)) return 'lrc';
    return 'vtt';
  }

  // LRC 时间标签特征（非全局：供 auto 探测 test() 使用，无 lastIndex 状态）
  const LRC_HAS_TIME_RE = /\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/;
  // 行首连续时间标签块 + 余文
  const LRC_LINE_RE = /^\s*((?:\[\d{1,3}:\d{2}(?:\.\d{1,3})?\])+)([\s\S]*)$/;
  // LRC 元数据标签（ID 标签）：整行剔除，不产生歌词行
  const LRC_META_RE = /^\s*\[(ti|ar|al|by|re|ve|au|length|tool|encoding|offset)\s*:[^\]]*\]\s*$/i;

  // 解析单个 LRC 时间标签为秒（毫秒精度）；非法返回 NaN
  function parseLrcTimeTag(tag) {
    const m = /^\[(\d{1,3}):(\d{2})(?:\.(\d{1,3}))?\]$/.exec(String(tag || ''));
    if (!m) return NaN;
    const mm = parseInt(m[1], 10);
    const ss = parseInt(m[2], 10);
    const frac = m[3] ? parseInt(m[3], 10) / Math.pow(10, m[3].length) : 0;
    const t = mm * 60 + ss + frac;
    return isFinite(t) ? Math.round(t * 1000) / 1000 : NaN;
  }

  /**
   * parseLrcText(rawText)
   * 解析 .lrc 歌词文本为标准时间轴数组（纯函数，v1.6.6 Round 16 冻结协议 §2.2）。
   * - 支持单行单时间戳 [01:23.45]歌词、单行多时间戳 [00:12.00][00:45.50]副歌歌词
   *   （拆分为两条独立歌词行）、2 位百分秒与 3 位毫秒精度 [01:23.456]。
   * - 解析 [offset:±N] 标签（单位毫秒，正值=歌词提前显示→时间戳前移）并应用到各句，
   *   修正后 startTime 钳 >= 0；[ti:]/[ar:]/[al:]/[by:]/[re:]/[ve:] 等元数据行与空文本行剔除。
   * - 按 startTime 升序排列后重编号 index: 0,1,2...；第 i 项 endTime = 第 i+1 项 startTime
   *   （next.startTime > curr.startTime 时），最后一句/同时间戳项 endTime = startTime + 4.0。
   * @returns {Array<{index:number, startTime:number, endTime:number, text:string}>}
   */
  function parseLrcText(rawText) {
    const raw = String(rawText == null ? '' : rawText).replace(/\r\n?/g, '\n');
    if (!raw.trim()) return [];
    let offsetMs = 0;
    const offTag = /\[offset\s*:\s*([+-]?\d+)\s*\]/i.exec(raw);
    if (offTag) {
      const v = parseInt(offTag[1], 10);
      if (isFinite(v)) offsetMs = v; // 正值：歌词提前（时间戳前移）
    }
    const lines = raw.split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || !line.trim()) continue;
      if (LRC_META_RE.test(line)) continue; // [ti:] / [ar:] / [al:] / [by:] / [re:] / [ve:] / [offset:] 整行
      const lineMatch = LRC_LINE_RE.exec(line);
      if (!lineMatch) continue; // 无时间标签前缀的行（说明文字等）剔除
      const times = [];
      const tagRe = /\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/g;
      let t2;
      while ((t2 = tagRe.exec(lineMatch[1])) !== null) {
        const t = parseLrcTimeTag(t2[0]);
        if (isFinite(t)) times.push(t);
      }
      if (!times.length) continue;
      const text = cleanSubtitleText(lineMatch[2]);
      if (!text) continue; // 空文本行（纯时间标签行）剔除
      for (let k = 0; k < times.length; k++) {
        let st = times[k] - offsetMs / 1000;
        if (!isFinite(st) || st < 0) st = 0;
        st = Math.round(st * 1000) / 1000;
        out.push({ startTime: st, endTime: st, text: text });
      }
    }
    if (!out.length) return [];
    out.sort(function (a, b) { return a.startTime - b.startTime || a.text.localeCompare(b.text); });
    for (let i = 0; i < out.length; i++) {
      out[i].index = i;
      const next = out[i + 1];
      out[i].endTime = (next && next.startTime > out[i].startTime)
        ? next.startTime
        : Number((out[i].startTime + 4.0).toFixed(3));
    }
    return out;
  }

  /**
   * parseSubtitleText(rawText, formatHint = 'auto')
   * 解析本地 .srt / .vtt / .lrc 字幕文本为标准时间轴数组（纯函数，冻结协议 §2.2）。
   * - formatHint：'srt' | 'vtt' | 'lrc' | 'auto'（v1.6.6 起支持 LRC 路由）。
   * - 'lrc' 或 auto 探测命中 [mm:ss.xx] 特征（且无 --> 时间码）时自动走 parseLrcText。
   * - SRT / WebVTT：支持（00:01:02,340 --> 00:01:05,120、块头序号行、WEBVTT 头、
   *   NOTE/STYLE 块、cue settings）；剥离 HTML 标签与 ASS 特效花括号，同一 cue 多行合并。
   * - 返回按 startTime 升序：Array<{ index, startTime, endTime, text }>（单位秒，毫秒精度）。
   */
  function parseSubtitleText(rawText, formatHint) {
    const f = String(formatHint == null ? 'auto' : formatHint).toLowerCase();
    const s = String(rawText == null ? '' : rawText);
    if (f === 'lrc') return parseLrcText(s);
    // SRT 与 WebVTT 的差异仅在毫秒分隔符与块头序号——parseWebVttText 已同时兼容
    //（逗号毫秒容错实测），format 仅作识别口径记录，解析统一走同一宽容实现
    if (f !== 'srt' && f !== 'vtt') {
      // auto：LRC 特征探测（[mm:ss.xx] 时间标签且无 --> 时间码）→ 路由 parseLrcText
      if (s.indexOf('-->') < 0 && /\[\d{1,3}:\d{2}(?:\.\d{1,3})?\]/.test(s)) return parseLrcText(s);
      detectSubtitleFormat(s); // 其余按既有探测（结果只影响语义标注）
    }
    const cues = parseWebVttText(rawText);
    const out = [];
    for (let i = 0; i < cues.length; i++) {
      out.push({
        index: i,
        startTime: cues[i].from,
        endTime: cues[i].to,
        text: cues[i].text,
      });
    }
    return out;
  }

  // —— 9. 第一现场一键捕获当前字幕句伴音并打包（v1.6.5 Round 15 冻结协议 §2.2）——

  /**
   * computeCaptureWindow(fromSec, toSec, currentTimeSec, opts)
   * 纯函数：计算截取窗口 [startTime, endTime]——字幕行 ± paddingSec，总时长钳 2.0~6.0s，
   * 无字幕时间轴（DOM 字幕平台）时以当前播放位置为锚取 defaultDurationSec；
   * 终点不超过媒体时长（opts.mediaDuration）。窗口不可用（< 0.2s）返回 null。
   */
  function computeCaptureWindow(fromSec, toSec, currentTimeSec, opts) {
    try {
      const o = opts || {};
      const padding = isFinite(Number(o.paddingSec)) ? Math.max(0, Number(o.paddingSec)) : 0.4;
      const defDur = isFinite(Number(o.defaultDurationSec)) && Number(o.defaultDurationSec) > 0
        ? Number(o.defaultDurationSec) : 3.5;
      const dur = isFinite(Number(o.mediaDuration)) && Number(o.mediaDuration) > 0 ? Number(o.mediaDuration) : Infinity;
      const MIN_SPAN = 2.0;
      const MAX_SPAN = 6.0;
      const from = Number(fromSec);
      const to = Number(toSec);
      const hasCue = isFinite(from) && isFinite(to) && to > from;
      let start;
      let end;
      if (hasCue) {
        start = Math.max(0, from - padding);
        end = to + padding;
      } else {
        const now = isFinite(Number(currentTimeSec)) && Number(currentTimeSec) >= 0 ? Number(currentTimeSec) : 0;
        start = Math.max(0, now - defDur / 2);
        end = start + defDur;
      }
      let span = end - start;
      if (span < MIN_SPAN) {
        // 对称外扩到 2s（起点贴 0 时向右补足）
        const need = MIN_SPAN - span;
        const growLeft = Math.min(start, need / 2);
        start -= growLeft;
        end += need - growLeft;
        span = end - start;
      }
      if (span > MAX_SPAN) {
        end = start + MAX_SPAN;
        span = MAX_SPAN;
      }
      if (isFinite(dur)) {
        if (start > dur) start = Math.max(0, dur - MIN_SPAN);
        if (end > dur) end = dur;
        if (end - start > MAX_SPAN) start = end - MAX_SPAN;
      }
      if (!isFinite(start) || !isFinite(end) || end - start < 0.2) return null;
      return {
        startTime: Math.round(start * 1000) / 1000,
        endTime: Math.round(end * 1000) / 1000,
        durationMs: Math.round((end - start) * 1000),
      };
    } catch (_) {
      return null;
    }
  }

  // 当前媒体元素：视频优先（主播放器 → B站容器 → 任意 video），其次 audio（播客/音声）
  function findActiveMediaElement(doc, preferred) {
    try {
      if (preferred && (preferred.nodeType === 1 || typeof preferred.play === 'function')) return preferred;
      const d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d || typeof d.querySelector !== 'function') return null;
      const sels = ['video.html5-main-video', '[data-a-target="video-player"] video', '.bpx-player-video-wrap video', 'video', 'audio'];
      for (let i = 0; i < sels.length; i++) {
        const el = d.querySelector(sels[i]);
        if (el) return el;
      }
    } catch (_) {}
    return null;
  }

  // 当前字幕行解析：adapter.getCurrentCue() → textTracks cue 定位 → DOM 字幕文本（无时间轴）兜底
  function resolveCurrentCue(doc, mediaEl, adapter, kit) {
    try {
      if (adapter && typeof adapter.getCurrentCue === 'function') {
        const c = adapter.getCurrentCue();
        if (c) return c;
      }
    } catch (_) {}
    try {
      const t = mediaEl && isFinite(Number(mediaEl.currentTime)) ? Number(mediaEl.currentTime) : NaN;
      const tt = mediaEl && mediaEl.textTracks;
      if (isFinite(t) && tt && tt.length) {
        const cues = [];
        for (let i = 0; i < tt.length; i++) {
          const tr = tt[i];
          if (!tr || !/^subtit|^capt/i.test(String(tr.kind || ''))) continue;
          const list = tr.cues;
          if (!list || !list.length) continue;
          for (let k = 0; k < list.length; k++) {
            const c = list[k];
            if (!c) continue;
            const text = cleanSubtitleText(c.text);
            if (!text) continue;
            cues.push({ from: Number(c.startTime) || 0, to: Number(c.endTime) || 0, text: text });
          }
        }
        if (cues.length) {
          cues.sort(function (a, b) { return a.from - b.from || a.to - b.to; });
          const hit = (kit && typeof kit.findActiveCueAt === 'function' ? kit.findActiveCueAt : findActiveCueAt)(cues, t);
          if (hit && hit.cue) return hit.cue;
        }
      }
    } catch (_) {}
    try {
      // DOM 字幕平台（YouTube / B站）：无同步时间轴，返回 null 时间 + 当前文本
      const d = doc || (typeof document !== 'undefined' ? document : null);
      const sels = ['.ytp-caption-segment', '[data-a-target="player-captions-container"]', '.bpx-player-subtitle-panel-text', '.bili-subtitle-x-subtitle-panel-text'];
      for (let i = 0; i < sels.length; i++) {
        const els = d && typeof d.querySelectorAll === 'function' ? d.querySelectorAll(sels[i]) : [];
        if (!els || !els.length) continue;
        let t2 = '';
        for (let k = 0; k < els.length; k++) t2 += String(els[k].textContent || '') + ' ';
        const clean = cleanSubtitleText(t2);
        if (clean) return { from: null, to: null, text: clean };
      }
    } catch (_) {}
    return null;
  }

  // 路径一：同源/blob 媒体 fetch + AudioContext 解码 → sliceAudioBufferToWavDataUrl
  // 100% 无损 16-bit PCM WAV（本地影音舱 blob: URL 与 CORS 干净的同源媒体走这条）
  async function decodeSliceWavDataUrl(mediaEl, startSec, durationSec) {
    let ctx = null;
    try {
      if (!mediaEl || typeof mediaEl.src !== 'string' || !mediaEl.src) return null;
      if (typeof fetch !== 'function') return null;
      const AC = typeof AudioContext !== 'undefined' ? AudioContext
        : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
      if (!AC) return null;
      const res = await fetch(mediaEl.src);
      if (!res || !res.ok) return null;
      const buf = await res.arrayBuffer();
      ctx = new AC();
      const audio = await new Promise(function (resolve, reject) {
        let settled = false;
        try {
          const p = ctx.decodeAudioData(buf, function (a) { if (!settled) { settled = true; resolve(a); } }, function (e) { if (!settled) { settled = true; reject(e || new Error('decode failed')); } });
          if (p && typeof p.then === 'function') p.then(function (a) { if (!settled) { settled = true; resolve(a); } }, function (e) { if (!settled) { settled = true; reject(e || new Error('decode failed')); } });
        } catch (e) { if (!settled) { settled = true; reject(e); } }
      });
      const ch0 = audio.getChannelData(0);
      const dataUrl = sliceAudioBufferToWavDataUrl(ch0, audio.sampleRate, startSec, durationSec, 16000);
      return dataUrl ? { dataUrl: dataUrl, mime: 'audio/wav' } : null;
    } catch (_) {
      return null; // 跨域 fetch 污染 / 解码失败 → 静默转下一路径
    } finally {
      try { if (ctx && ctx.close) ctx.close(); } catch (_) {}
    }
  }

  // —— 9. 第一现场一键捕获当前字幕句伴音并打包（v1.6.5 Round 15 / v1.6.6 Round 16 冻结协议 §2.2）——

  // 最近一次录音模式（'wav-direct' | 'mediarecorder' | 'offscreen' | 'tts-fallback'），
  // 供 content.js __jptDebug.getLastAudioCaptureMode 与单测/CDP E2E 断言
  let lastAudioCaptureMode = '';

  function getLastAudioCaptureMode() {
    return String(lastAudioCaptureMode || '');
  }

  // 双签名识别：首参为媒体元素（v1.6.6 冻结契约形态 (videoEl, cue, options)）时返回 true
  function looksLikeMediaEl(x) {
    try {
      return !!x && typeof x === 'object' &&
        (x.nodeType === 1 || typeof x.play === 'function' || 'currentTime' in x || 'tagName' in x);
    } catch (_) { return false; }
  }

  // cue 字段归一化：兼容内部 { from, to, text } 与冻结契约 { startTime, endTime, text }
  function normalizeCueShape(c) {
    if (!c || typeof c !== 'object') return null;
    const from = Number(c.from != null ? c.from : c.startTime);
    const to = Number(c.to != null ? c.to : c.endTime);
    return {
      from: isFinite(from) ? from : null,
      to: isFinite(to) ? to : null,
      text: String(c.text || ''),
    };
  }

  // 第 3 级 Offscreen 穿透捕获：发送 CAPTURE_TAB_AUDIO_OFFSCREEN（Content Script →
  // Service Worker → Offscreen 文档 tabCapture 内录，冻结协议 §2.1 契约 1）。
  // 兼容 Promise 与回调式 sendMessage；12s 守卫防挂起；任何异常一律 resolve null。
  function requestOffscreenCapture(sendFn, payload) {
    return new Promise(function (resolve) {
      let settled = false;
      let guard = null;
      const done = function (v) {
        if (settled) return;
        settled = true;
        try { if (guard) clearTimeout(guard); } catch (_) {}
        resolve(v);
      };
      guard = setTimeout(function () { done(null); }, 12000);
      try {
        const res = sendFn(payload);
        if (res && typeof res.then === 'function') {
          res.then(function (r) { done(r && typeof r === 'object' ? r : null); }, function () { done(null); });
          return;
        }
        done(res && typeof res === 'object' ? res : null);
      } catch (_) { done(null); }
    });
  }

  /**
   * captureAndPackCurrentSubtitleAudio(options)                     —— v1.6.5 既有形态
   * captureAndPackCurrentSubtitleAudio(videoEl, cue, options = {})  —— v1.6.6 冻结契约形态
   * 第一现场一键捕获当前视频/音频字幕句伴音，封装为可直接发送给 SAVE_AUDIO_CLIP 的数据包。
   * options: { word, sentence, paddingSec, defaultDurationSec, videoElement, adapter,
   *            offscreenFallback, sendMessage }。
   * 四级降级管线（v1.6.6 起完整闭环）：
   *   第 1 级 同源/blob fetch + decodeAudioData → 100% 无损 16-bit PCM WAV（mode 'wav-direct'）
   *   第 2 级 DOM MediaStream + MediaRecorder（mode 'mediarecorder'）
   *   第 3 级 CAPTURE_TAB_AUDIO_OFFSCREEN Offscreen 后台 tabCapture 穿透（mode 'offscreen'，
   *          仅当 options.offscreenFallback !== false 且存在 sendMessage 通道）
   *   第 4 级 TTS 回退（ok:false + fallbackTts:true + mode 'tts-fallback'）
   * 成功返回 { ok:true, dataUrl, durationMs, startTime, endTime, sentence, sourceUrl,
   *            sourceTitle, mime, mimeType, mode, captureMode? }；
   * Offscreen 成功额外携带契约字段 { mode:'offscreen', mimeType:'audio/wav', captureMode }；
   * 降级返回 { ok:false, reason:'NO_VIDEO'|'CORS_OR_UNSUPPORTED'|'CAPTURE_FAILED',
   *            fallbackTts:true, mode:'tts-fallback', sentence }。
   * 全程不抛出未捕获异常。
   */
  async function captureAndPackCurrentSubtitleAudio(a, b, c) {
    let opts;
    let mediaElOverride = null;
    let cueOverride = null;
    if (looksLikeMediaEl(a)) {
      mediaElOverride = a;
      cueOverride = normalizeCueShape(b);
      opts = (c && typeof c === 'object') ? c : {};
    } else {
      opts = (a && typeof a === 'object') ? a : {};
    }
    let href = '';
    let title = '';
    try { href = (typeof location !== 'undefined' && location.href) || ''; } catch (_) {}
    try { title = (typeof document !== 'undefined' && document.title) || ''; } catch (_) {}
    const base = { sentence: String(opts.sentence || '').trim(), sourceUrl: href, sourceTitle: title };
    try {
      const doc = typeof document !== 'undefined' ? document : null;
      const mediaEl = findActiveMediaElement(doc, mediaElOverride || opts.videoElement);
      const cue = cueOverride || resolveCurrentCue(doc, mediaEl, opts.adapter, KIT);
      const resolvedSentence = base.sentence || (cue && cue.text) || '';
      base.sentence = resolvedSentence;
      if (!mediaEl) {
        lastAudioCaptureMode = 'tts-fallback';
        return Object.assign({ ok: false, reason: 'NO_VIDEO', fallbackTts: true, mode: 'tts-fallback' }, base);
      }
      let currentTime = 0;
      try { currentTime = Number(mediaEl.currentTime) || 0; } catch (_) { currentTime = 0; }
      let mediaDuration = Infinity;
      try { const d = Number(mediaEl.duration); if (isFinite(d) && d > 0) mediaDuration = d; } catch (_) {}
      const win = computeCaptureWindow(cue ? cue.from : null, cue ? cue.to : null, currentTime, {
        paddingSec: opts.paddingSec,
        defaultDurationSec: opts.defaultDurationSec,
        mediaDuration: mediaDuration,
      });
      if (!win) {
        lastAudioCaptureMode = 'tts-fallback';
        return Object.assign({ ok: false, reason: 'CAPTURE_FAILED', fallbackTts: true, mode: 'tts-fallback' }, base);
      }
      const spanSec = win.durationMs / 1000;
      // 路径一：fetch + decodeAudioData → 16-bit PCM WAV（无损首选）
      const wav = await decodeSliceWavDataUrl(mediaEl, win.startTime, Math.min(spanSec, 5));
      if (wav && wav.dataUrl) {
        lastAudioCaptureMode = 'wav-direct';
        return Object.assign({
          ok: true,
          mode: 'wav-direct',
          dataUrl: wav.dataUrl,
          mime: wav.mime,
          mimeType: wav.mime,
          durationMs: Math.round(Math.min(spanSec, 5) * 1000),
          startTime: win.startTime,
          endTime: win.endTime,
        }, base);
      }
      // 路径二：既有 MediaStream 伴音捕获（CORS 受限时内部已优雅降级）
      let cap = null;
      try {
        cap = await captureVideoAudioSlice(mediaEl, {
          durationMs: Math.max(300, Math.min(win.durationMs, 5000)),
          videoTime: win.startTime,
        });
      } catch (_) { cap = null; }
      if (cap && cap.ok && cap.dataUrl) {
        lastAudioCaptureMode = 'mediarecorder';
        return Object.assign({
          ok: true,
          mode: 'mediarecorder',
          dataUrl: cap.dataUrl,
          mime: cap.mime || 'audio/webm;codecs=opus',
          mimeType: cap.mime || 'audio/webm;codecs=opus',
          durationMs: win.durationMs,
          startTime: win.startTime,
          endTime: win.endTime,
        }, base);
      }
      // 路径三：Offscreen 后台穿透捕获（v1.6.6 Round 16：跨域 SecurityError / 空音轨兜底）
      const reason12 = (cap && (cap.reason === 'CAPTURE_FAILED' || cap.reason === 'NO_VIDEO')) ? cap.reason : 'CORS_OR_UNSUPPORTED';
      if (opts.offscreenFallback !== false) {
        const sendFn = typeof opts.sendMessage === 'function'
          ? opts.sendMessage
          : (global && global.chrome && global.chrome.runtime &&
             typeof global.chrome.runtime.sendMessage === 'function'
            ? global.chrome.runtime.sendMessage : null);
        if (sendFn) {
          // 契约 1 请求载荷：durationMs 取字幕跨度（无时间轴回退窗口/3.5s），合法区间 500~15000
          const cueSpanMs = (cue && isFinite(cue.from) && isFinite(cue.to) && cue.to > cue.from)
            ? Math.round((cue.to - cue.from) * 1000)
            : (win ? win.durationMs : 3500);
          const payload = {
            type: 'CAPTURE_TAB_AUDIO_OFFSCREEN',
            durationMs: Math.max(500, Math.min(15000, cueSpanMs || 3500)),
            cueText: (cue && cue.text) || '',
            sourceUrl: href,
            sampleRate: 16000,
          };
          const off = await requestOffscreenCapture(sendFn, payload);
          if (off && off.ok && off.dataUrl) {
            lastAudioCaptureMode = 'offscreen';
            const offMime = String(off.mimeType || off.mime || 'audio/wav');
            return Object.assign({
              ok: true,
              mode: 'offscreen',
              dataUrl: off.dataUrl,
              mime: offMime,
              mimeType: offMime,
              durationMs: Number(off.durationMs) || 3500,
              captureMode: String(off.captureMode || 'offscreen-tabcapture'),
              startTime: win.startTime,
              endTime: win.endTime,
            }, base);
          }
        }
      }
      // 路径四：TTS 回退（复习卡合成朗读保底）
      lastAudioCaptureMode = 'tts-fallback';
      return Object.assign({ ok: false, reason: reason12, fallbackTts: true, mode: 'tts-fallback' }, base);
    } catch (_) {
      lastAudioCaptureMode = 'tts-fallback';
      return Object.assign({ ok: false, reason: 'CAPTURE_FAILED', fallbackTts: true, mode: 'tts-fallback' }, base);
    }
  }

  // —— 10. 视频画面 WebP 截图捕获（v2.0.0 Sentence Mining 2.0，支持跨域 Tainted Canvas 自动回退 SW）——

  /**
   * captureVideoScreenshotWebp(videoEl, maxWidth = 640, options = {})
   * 离屏 <canvas> 导出 image/webp (0.82) dataUrl；若跨域抛 SecurityError（Tainted Canvas），
   * 自动发 CAPTURE_VIDEO_FRAME_FALLBACK ({ rect, dpr }) 请 SW 经 captureVisibleTab 裁切返回。
   * @returns {Promise<{ok:boolean, dataUrl:(string|null), mime:string, width:number, height:number, mode:string, reason?:string}>}
   */
  async function captureVideoScreenshotWebp(videoEl, maxWidth, options) {
    const opts = (options && typeof options === 'object') ? options : {};
    const maxW = Math.max(64, Math.min(Number(maxWidth) || 640, 1920));
    const doc = opts.document || (typeof document !== 'undefined' ? document : null);
    const v = videoEl || findActiveMediaElement(doc, null);
    if (!v) {
      return { ok: false, reason: 'NO_VIDEO', dataUrl: null, mime: '', width: 0, height: 0, mode: 'none' };
    }
    let r = null;
    try {
      if (typeof v.getBoundingClientRect === 'function') r = v.getBoundingClientRect();
    } catch (_) { r = null; }
    const vw = Math.max(1, Math.round(Number(v.videoWidth) || Number(v.clientWidth) || Number(r && r.width) || 640));
    const vh = Math.max(1, Math.round(Number(v.videoHeight) || Number(v.clientHeight) || Number(r && r.height) || 360));
    const scale = vw > maxW ? (maxW / vw) : 1;
    const tw = Math.max(1, Math.round(vw * scale));
    const th = Math.max(1, Math.round(vh * scale));

    let tainted = false;
    try {
      let canvas = null;
      if (doc && typeof doc.createElement === 'function') {
        canvas = doc.createElement('canvas');
      } else if (typeof OffscreenCanvas === 'function') {
        canvas = new OffscreenCanvas(tw, th);
      }
      if (canvas) {
        canvas.width = tw;
        canvas.height = th;
        const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
        if (ctx && typeof ctx.drawImage === 'function') {
          ctx.drawImage(v, 0, 0, tw, th);
          if (typeof canvas.toDataURL === 'function') {
            const dataUrl = canvas.toDataURL('image/webp', 0.82);
            if (typeof dataUrl === 'string' && dataUrl.indexOf('data:image/') === 0) {
              return { ok: true, dataUrl: dataUrl, mime: 'image/webp', width: tw, height: th, mode: 'canvas' };
            }
          } else if (typeof canvas.convertToBlob === 'function') {
            const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.82 });
            const dataUrl2 = await blobToDataUrl(blob);
            if (dataUrl2 && dataUrl2.indexOf('data:image/') === 0) {
              return { ok: true, dataUrl: dataUrl2, mime: 'image/webp', width: tw, height: th, mode: 'canvas' };
            }
          }
        }
      }
    } catch (err) {
      const msg = String((err && (err.name || err.message)) || err || '');
      tainted = /SecurityError|tainted|cross-origin|insecure/i.test(msg) || true;
    }

    // 兜底路径：跨域 Tainted Canvas 或无画布导出能力时，请求 SW captureVisibleTab + OffscreenCanvas 裁切
    if (opts.swFallback !== false) {
      const sendFn = typeof opts.sendMessage === 'function'
        ? opts.sendMessage
        : (global && global.chrome && global.chrome.runtime &&
           typeof global.chrome.runtime.sendMessage === 'function'
          ? global.chrome.runtime.sendMessage : null);
      if (sendFn) {
        const left = Math.round(Number(r && r.left) || 0);
        const top = Math.round(Number(r && r.top) || 0);
        const rw = Math.max(1, Math.round(Number(r && r.width) || vw));
        const rh = Math.max(1, Math.round(Number(r && r.height) || vh));
        let dpr = 1;
        try {
          dpr = Number(opts.dpr) || Number(typeof window !== 'undefined' && window.devicePixelRatio) || 1;
          if (!isFinite(dpr) || dpr <= 0) dpr = 1;
        } catch (_) { dpr = 1; }
        const fbPayload = {
          type: 'CAPTURE_VIDEO_FRAME_FALLBACK',
          rect: { x: left, y: top, left: left, top: top, width: rw, height: rh },
          dpr: dpr,
          maxWidth: maxW,
        };
        const fb = await requestOffscreenCapture(sendFn, fbPayload);
        if (fb && fb.dataUrl && String(fb.dataUrl).indexOf('data:image/') === 0) {
          return {
            ok: true,
            dataUrl: String(fb.dataUrl),
            mime: String(fb.mime || 'image/webp'),
            width: Number(fb.width) || tw,
            height: Number(fb.height) || th,
            mode: 'sw-fallback',
          };
        }
      }
    }

    return {
      ok: false,
      reason: tainted ? 'TAINTED_CANVAS' : 'CAPTURE_FAILED',
      dataUrl: null,
      mime: '',
      width: 0,
      height: 0,
      mode: 'failed',
    };
  }

  // —— 11. YouTube / Twitch VOD 交互式双语字幕引擎（v2.0 100% Free）——
  // 包含：
  //   · parseYouTubeJson3Subtitles / pickJapaneseCaptionTrack / extractYouTubeCaptionTracks / fetchYouTubeVodSubtitles
  //   · createVodTranslationPrefetcher（BATCH_TRANSLATE_SENTENCES 12 句微批 + 30s 前瞻预取，兼容回退 TRANSLATE_SENTENCE）
  //   · Shadow DOM 双语可点词字幕层（Trusted Types 零 innerHTML，支持拖拽/字号/±0.5s 偏移/可选注音/一键存句）
  //   · Auto-Pause on Hover/Click + Auto-Resume（仅在原本播放时暂停/恢复，绝不干扰用户手动暂停）
  //   · handleVodShortcut：Alt+Left/Right（上/下一句）、Alt+R（重播本句）、Alt+L（本句 40ms AB 循环）、Alt+T（切换双语）
  //   · 推送全量 VOD 台词至侧栏 live-transcript.js（无需开启 ASR 即可搜词/跳转/40ms AB 精听）

  const VOD_KANA_KANJI_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3006]/;
  const VOD_WORD_CHAR_RE = /[0-9A-Za-z\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u3005\u3006\u30FC\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
  const VOD_PREFS_KEY = 'jpVodOverlayPrefs';
  const VOD_SHIELD_EVENTS = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick'];

  function vodSendRuntimeMsg(payload) {
    try {
      if (global && global.chrome && global.chrome.runtime && typeof global.chrome.runtime.sendMessage === 'function') {
        const p = global.chrome.runtime.sendMessage(payload);
        if (p && typeof p.catch === 'function') return p.catch(function () { return null; });
        return Promise.resolve(p);
      }
    } catch (_) {}
    return Promise.resolve(null);
  }

  function looksJaVod(s) {
    return VOD_KANA_KANJI_RE.test(String(s || ''));
  }

  function extractYouTubeVideoId(url) {
    const href = toHref(url);
    if (!href) return '';
    try {
      const u = new URL(href, 'https://www.youtube.com');
      const v = u.searchParams.get('v');
      if (v) return v;
      const m = /^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{6,})/.exec(u.pathname || '');
      return m ? m[1] : '';
    } catch (_) {
      return '';
    }
  }

  function buildVodTimestampUrl(url, sec, platform) {
    const href = toHref(url);
    const t = Math.max(0, Math.floor(Number(sec) || 0));
    if (!href) return '';
    try {
      const u = new URL(href, 'https://example.invalid');
      if (platform === 'youtube') {
        u.searchParams.set('t', t + 's');
        return u.toString();
      }
      if (platform === 'twitch') {
        const h = Math.floor(t / 3600);
        const m = Math.floor((t % 3600) / 60);
        const s = t % 60;
        u.searchParams.set('t', h + 'h' + m + 'm' + s + 's');
        return u.toString();
      }
      return u.toString();
    } catch (_) {
      return href;
    }
  }

  /**
   * parseYouTubeJson3Subtitles(raw)
   * 解析 YouTube timedtext fmt=json3 字幕结构 → 统一有序 cue 数组（纯函数）。
   * 每个 cue 同时携带 from/to/start/end/startTime/endTime/text/zh 字段，兼容全套适配器与面板契约。
   */
  function parseYouTubeJson3Subtitles(raw) {
    let data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (_) { return []; }
    }
    if (!data || !Array.isArray(data.events)) return [];
    const items = [];
    for (let i = 0; i < data.events.length; i++) {
      const ev = data.events[i];
      if (!ev || !Array.isArray(ev.segs)) continue;
      const tStartMs = Number(ev.tStartMs);
      if (!isFinite(tStartMs) || tStartMs < 0) continue;
      let rawText = '';
      for (let k = 0; k < ev.segs.length; k++) {
        const seg = ev.segs[k];
        if (seg && typeof seg.utf8 === 'string') rawText += seg.utf8;
      }
      const text = cleanSubtitleText(rawText);
      if (!text) continue;
      const durMs = Number(ev.dDurationMs);
      const from = Math.round(tStartMs) / 1000;
      const to = (isFinite(durMs) && durMs > 0) ? (Math.round(tStartMs + durMs) / 1000) : NaN;
      items.push({ from: from, to: to, text: text });
    }
    if (!items.length) return [];
    items.sort(function (a, b) { return a.from - b.from; });
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const cur = items[i];
      const next = items[i + 1];
      let end = isFinite(cur.to) && cur.to > cur.from ? cur.to : (next && next.from > cur.from ? next.from : cur.from + 3.5);
      // 防止 ASR 滚动 cue 超长重叠导致上一句遮盖下一句
      if (next && next.from > cur.from && end > next.from + 0.15) {
        end = next.from;
      }
      if (end <= cur.from) end = Number((cur.from + 0.8).toFixed(3));
      // 合并完全重复的连续时间戳文本
      const prev = out[out.length - 1];
      if (prev && prev.text === cur.text && Math.abs(cur.from - prev.from) < 0.25) {
        if (end > prev.to) {
          prev.to = end;
          prev.end = end;
          prev.endTime = end;
        }
        continue;
      }
      const st = Number(cur.from.toFixed(3));
      const en = Number(end.toFixed(3));
      out.push({
        index: out.length,
        from: st,
        to: en,
        start: st,
        end: en,
        startTime: st,
        endTime: en,
        text: cur.text,
        zh: '',
      });
    }
    return out;
  }

  /**
   * pickJapaneseCaptionTrack(tracks)
   * 从 YouTube captionTracks 中择优选择日语轨道：人工日语 > 自动生成日语 (asr) > 其他 ja* 轨道。
   */
  function pickJapaneseCaptionTrack(tracks) {
    if (!Array.isArray(tracks) || !tracks.length) return null;
    const jaTracks = tracks.filter(function (t) {
      if (!t || typeof t !== 'object' || !t.baseUrl) return false;
      const lang = String(t.languageCode || '').toLowerCase();
      return lang === 'ja' || lang.indexOf('ja-') === 0 || lang === 'jpn';
    });
    if (!jaTracks.length) return null;
    const manual = jaTracks.find(function (t) { return String(t.kind || '').toLowerCase() !== 'asr'; });
    return manual || jaTracks[0];
  }

  function extractJsonArrayAfterKey(src, keyLiteral) {
    if (!src || !keyLiteral) return null;
    const idx = src.indexOf(keyLiteral);
    if (idx < 0) return null;
    const start = src.indexOf('[', idx + keyLiteral.length);
    if (start < 0) return null;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < src.length && i < start + 120000; i++) {
      const ch = src.charAt(i);
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '[') depth++;
      else if (ch === ']') {
        depth--;
        if (depth === 0) {
          try { return JSON.parse(src.slice(start, i + 1)); } catch (_) { return null; }
        }
      }
    }
    return null;
  }

  function extractYouTubeCaptionTracks(doc, win, expectedVideoId) {
    const w = win || (typeof window !== 'undefined' ? window : null);
    const d = doc || (typeof document !== 'undefined' ? document : null);
    try {
      const pr = w && w.ytInitialPlayerResponse;
      if (pr && pr.captions && pr.captions.playerCaptionsTracklistRenderer &&
          Array.isArray(pr.captions.playerCaptionsTracklistRenderer.captionTracks)) {
        const vid = pr.videoDetails && pr.videoDetails.videoId;
        if (!expectedVideoId || !vid || vid === expectedVideoId) {
          return pr.captions.playerCaptionsTracklistRenderer.captionTracks;
        }
      }
    } catch (_) {}
    try {
      const args = w && w.ytplayer && w.ytplayer.config && w.ytplayer.config.args;
      if (args && args.raw_player_response) {
        const pr2 = typeof args.raw_player_response === 'string'
          ? JSON.parse(args.raw_player_response)
          : args.raw_player_response;
        const tr = pr2 && pr2.captions && pr2.captions.playerCaptionsTracklistRenderer &&
          pr2.captions.playerCaptionsTracklistRenderer.captionTracks;
        if (Array.isArray(tr) && tr.length) {
          const vid2 = pr2.videoDetails && pr2.videoDetails.videoId;
          if (!expectedVideoId || !vid2 || vid2 === expectedVideoId) return tr;
        }
      }
    } catch (_) {}
    try {
      if (d && typeof d.querySelectorAll === 'function') {
        const scripts = d.querySelectorAll('script');
        for (let i = 0; i < scripts.length; i++) {
          const txt = scripts[i] && scripts[i].textContent;
          if (!txt || txt.indexOf('"captionTracks"') < 0) continue;
          if (expectedVideoId && txt.indexOf(expectedVideoId) < 0) continue;
          const arr = extractJsonArrayAfterKey(txt, '"captionTracks":');
          if (Array.isArray(arr) && arr.length) return arr;
        }
      }
    } catch (_) {}
    return [];
  }

  function buildTimedtextUrl(baseUrl, fmt) {
    try {
      const u = new URL(String(baseUrl || ''), 'https://www.youtube.com');
      u.searchParams.set('fmt', fmt || 'json3');
      return u.toString();
    } catch (_) {
      return String(baseUrl || '');
    }
  }

  async function fetchYouTubeVodSubtitles(videoId, doc, win, fetchFn) {
    const fn = typeof fetchFn === 'function' ? fetchFn : (typeof fetch === 'function' ? fetch : null);
    if (!fn) return { ok: false, cues: [], track: null };
    let tracks = extractYouTubeCaptionTracks(doc, win, videoId);
    // SPA 导航后页面 <script> 仍为上一个视频时，同源拉取当前 watch 页面提取最新 captionTracks
    if ((!tracks || !tracks.length) && videoId) {
      try {
        const rHtml = await fn('https://www.youtube.com/watch?v=' + encodeURIComponent(videoId), { credentials: 'include' });
        if (rHtml && rHtml.ok) {
          const html = await rHtml.text();
          const parsed = extractJsonArrayAfterKey(html, '"captionTracks":');
          if (Array.isArray(parsed) && parsed.length) tracks = parsed;
        }
      } catch (_) {}
    }
    const track = pickJapaneseCaptionTrack(tracks);
    if (!track || !track.baseUrl) return { ok: false, cues: [], track: null };

    // 优先 json3；失败回退 vtt
    try {
      const resJson = await fn(buildTimedtextUrl(track.baseUrl, 'json3'), { credentials: 'include' });
      if (resJson && resJson.ok) {
        const txt = await resJson.text();
        const cues = parseYouTubeJson3Subtitles(txt);
        if (cues.length) return { ok: true, cues: cues, track: track, format: 'json3' };
      }
    } catch (_) {}
    try {
      const resVtt = await fn(buildTimedtextUrl(track.baseUrl, 'vtt'), { credentials: 'include' });
      if (resVtt && resVtt.ok) {
        const vttTxt = await resVtt.text();
        const parsedVtt = parseWebVttText(vttTxt).map(function (c, idx) {
          return { index: idx, from: c.from, to: c.to, start: c.from, end: c.to, startTime: c.from, endTime: c.to, text: c.text, zh: '' };
        });
        if (parsedVtt.length) return { ok: true, cues: parsedVtt, track: track, format: 'vtt' };
      }
    } catch (_) {}
    return { ok: false, cues: [], track: track };
  }

  /**
   * createVodTranslationPrefetcher(sendFn, opts)
   * 前瞻批量翻译调度器：每次批量打包 batchSize（默认 12）条未来 lookaheadSec（默认 30s）内未翻译字幕，
   * 优先调 SW BATCH_TRANSLATE_SENTENCES，不支持时平滑退化并发受限的 TRANSLATE_SENTENCE。
   */
  function createVodTranslationPrefetcher(sendFn, opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    const batchSize = Math.max(2, Math.min(20, Number(o.batchSize) || 12));
    const lookaheadSec = Math.max(10, Number(o.lookaheadSec) || 30);
    const cache = new Map();
    const inFlight = new Set();
    let gen = 0;

    function reset() {
      gen++;
      inFlight.clear();
    }

    async function prefetchAround(cues, activeIdx, currentTimeSec, onCueTranslated) {
      if (!Array.isArray(cues) || !cues.length || typeof sendFn !== 'function') return 0;
      const myGen = gen;
      const startIdx = activeIdx >= 0 ? activeIdx : Math.max(0, cues.findIndex(function (c) { return c && c.to >= currentTimeSec; }));
      if (startIdx < 0) return 0;

      const targetTimeEnd = (Number(currentTimeSec) || 0) + lookaheadSec;
      const toTranslate = [];
      for (let i = startIdx; i < cues.length && toTranslate.length < batchSize; i++) {
        const c = cues[i];
        if (!c || !c.text || !looksJaVod(c.text)) continue;
        if (i > startIdx + 2 && c.from > targetTimeEnd) break;
        if (c.zh) continue;
        if (cache.has(c.text)) {
          c.zh = cache.get(c.text);
          if (typeof onCueTranslated === 'function') onCueTranslated(i, c.zh);
          continue;
        }
        if (inFlight.has(c.text)) continue;
        toTranslate.push({ idx: i, cue: c, text: c.text });
      }
      if (!toTranslate.length) return 0;

      const uniqueTexts = [];
      const seen = new Set();
      for (let i = 0; i < toTranslate.length; i++) {
        const t = toTranslate[i].text;
        if (!seen.has(t)) {
          seen.add(t);
          uniqueTexts.push(t);
          inFlight.add(t);
        }
      }

      let translatedCount = 0;
      try {
        const batchRes = await sendFn({ type: 'BATCH_TRANSLATE_SENTENCES', texts: uniqueTexts });
        if (myGen !== gen) return 0;
        if (batchRes && batchRes.ok && Array.isArray(batchRes.results)) {
          const byText = new Map();
          for (let i = 0; i < batchRes.results.length; i++) {
            const r = batchRes.results[i];
            if (r && r.text && r.zh) byText.set(r.text, String(r.zh));
            else if (r && typeof r === 'string' && uniqueTexts[i]) byText.set(uniqueTexts[i], r);
          }
          for (let i = 0; i < toTranslate.length; i++) {
            const item = toTranslate[i];
            const zh = byText.get(item.text) || '';
            if (zh) {
              if (cache.size >= 800) cache.delete(cache.keys().next().value);
              cache.set(item.text, zh);
              item.cue.zh = zh;
              translatedCount++;
              if (typeof onCueTranslated === 'function') onCueTranslated(item.idx, zh);
            }
          }
          return translatedCount;
        }
        // 降级：单句 TRANSLATE_SENTENCE（3 并发限流）
        for (let i = 0; i < uniqueTexts.length; i += 3) {
          if (myGen !== gen) return translatedCount;
          const slice = uniqueTexts.slice(i, i + 3);
          const ress = await Promise.all(slice.map(function (txt) {
            return Promise.resolve(sendFn({ type: 'TRANSLATE_SENTENCE', text: txt })).catch(function () { return null; });
          }));
          if (myGen !== gen) return translatedCount;
          for (let k = 0; k < slice.length; k++) {
            const txt = slice[k];
            const zh = ress[k] && ress[k].text ? String(ress[k].text) : '';
            if (!zh) continue;
            if (cache.size >= 800) cache.delete(cache.keys().next().value);
            cache.set(txt, zh);
            for (let m = 0; m < toTranslate.length; m++) {
              if (toTranslate[m].text === txt) {
                toTranslate[m].cue.zh = zh;
                translatedCount++;
                if (typeof onCueTranslated === 'function') onCueTranslated(toTranslate[m].idx, zh);
              }
            }
          }
        }
      } catch (_) {
      } finally {
        for (let i = 0; i < uniqueTexts.length; i++) inFlight.delete(uniqueTexts[i]);
      }
      return translatedCount;
    }

    return {
      prefetchAround: prefetchAround,
      reset: reset,
      cache: cache,
    };
  }

  let vodSegmenter = null;
  function tokenizeVodCueText(text) {
    const s = String(text || '');
    if (!s) return [];
    const out = [];
    try {
      if (!vodSegmenter && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
        vodSegmenter = new Intl.Segmenter('ja', { granularity: 'word' });
      }
      if (vodSegmenter) {
        const raw = [];
        for (const seg of vodSegmenter.segment(s)) {
          if (!seg.segment) continue;
          raw.push({ surface: seg.segment, isWord: !!(seg.isWordLike && looksJaVod(seg.segment)) });
        }
        // 轻量汉字+送假名粘着合并（避免 Intl.Segmenter 把「食べました」拆散）
        const OKURI_RE = /^(?:っ|ん|た|だ|て|で|ます|ました|ません|ない|なかった|てる|でる|ている|でいる|[いきぎしちにびみりうくぐすつぬぶむる])$/;
        for (let i = 0; i < raw.length; i++) {
          const cur = raw[i];
          if (/^[\u4E00-\u9FAF々]+$/.test(cur.surface)) {
            let comb = cur.surface;
            let j = i + 1;
            while (j < raw.length && OKURI_RE.test(raw[j].surface)) {
              comb += raw[j].surface;
              j++;
            }
            out.push({ surface: comb, lemma: comb, isWord: true });
            i = j - 1;
            continue;
          }
          out.push({ surface: cur.surface, lemma: cur.surface, isWord: cur.isWord });
        }
        return out;
      }
    } catch (_) {}
    let i = 0;
    while (i < s.length) {
      const st = i;
      const isW = VOD_WORD_CHAR_RE.test(s.charAt(i));
      while (i < s.length && VOD_WORD_CHAR_RE.test(s.charAt(i)) === isW) i++;
      const surf = s.slice(st, i);
      out.push({ surface: surf, lemma: surf, isWord: isW && looksJaVod(surf) });
    }
    return out;
  }

  const VOD_OVERLAY_CSS = [
    ':host { all: initial; position: absolute; inset: 0; z-index: 62; pointer-events: none; font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "PingFang SC", "Noto Sans JP", sans-serif; }',
    '.jp-vod-wrap { position: absolute; left: 50%; bottom: 10%; transform: translateX(-50%); max-width: min(88%, 900px); min-width: 240px; display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: none; }',
    '.jp-vod-wrap.jp-hidden { display: none; }',
    '.jp-vod-bar { display: flex; align-items: center; flex-wrap: wrap; justify-content: center; gap: 5px; padding: 3px 9px; border-radius: 999px; background: rgba(12, 14, 24, 0.86); border: 1px solid rgba(255, 255, 255, 0.16); color: #cbd5e1; font-size: 11px; pointer-events: auto; opacity: 0.28; transition: opacity 0.16s ease; user-select: none; }',
    '.jp-vod-wrap:hover .jp-vod-bar, .jp-vod-wrap.jp-bar-pinned .jp-vod-bar { opacity: 1; }',
    '.jp-vod-drag { cursor: grab; padding: 0 4px; color: #94a3b8; font-weight: 700; }',
    '.jp-vod-drag:active { cursor: grabbing; }',
    '.jp-vod-tag { padding: 1px 6px; border-radius: 999px; background: rgba(79, 70, 229, 0.35); color: #c7d2fe; font-size: 10.5px; font-weight: 600; }',
    '.jp-vod-btn { all: unset; cursor: pointer; padding: 1px 6px; border-radius: 999px; background: rgba(255, 255, 255, 0.1); color: #f1f5f9; font-size: 11px; line-height: 1.5; }',
    '.jp-vod-btn:hover { background: #4f46e5; color: #fff; }',
    '.jp-vod-btn.jp-on { background: #4f46e5; color: #fff; }',
    '.jp-vod-btn.jp-saved { background: #059669; color: #fff; }',
    '.jp-vod-box { background: rgba(10, 12, 20, var(--jp-vod-bg-alpha, 0.8)); backdrop-filter: blur(5px); border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 11px; padding: 7px 16px; text-align: center; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45); pointer-events: auto; cursor: default; max-width: 100%; transition: border-color 0.15s ease; }',
    '.jp-vod-wrap.jp-ab-active .jp-vod-box { border-color: rgba(56, 189, 248, 0.75); }',
    '.jp-vod-wrap.jp-paused-hover .jp-vod-box { border-color: rgba(251, 191, 36, 0.65); }',
    '.jp-vod-ja { font-size: var(--jp-vod-font, 20px); line-height: 1.55; color: #ffffff; font-weight: 500; margin: 0; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9); word-break: break-word; }',
    '.jp-vod-ja ruby rt { font-size: 0.48em; color: #fde68a; font-weight: 400; user-select: none; }',
    '.jp-vod-tok { display: inline; pointer-events: auto; cursor: pointer; border-radius: 4px; padding: 0 1px; transition: background 0.1s ease, color 0.1s ease; }',
    '.jp-vod-tok:hover { background: rgba(99, 102, 241, 0.48); color: #fef08a; }',
    '.jp-vod-plain { pointer-events: auto; }',
    '.jp-vod-zh { font-size: calc(var(--jp-vod-font, 20px) * 0.76); line-height: 1.45; color: #93c5fd; margin: 4px 0 0; min-height: 1.45em; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9); transition: opacity 0.14s ease; }',
    '.jp-vod-zh.jp-pending { opacity: 0.48; }',
    '.jp-vod-zh.jp-zh-off { display: none; }',
  ].join('\n');

  const vodState = {
    active: false,
    gen: 0,
    platform: 'none',
    videoId: '',
    cues: [],
    activeIndex: -1,
    renderedCueKey: '',
    renderedZh: '',
    bilingualOn: true,
    furiganaOn: false,
    autoPauseVideo: true,
    offsetSec: 0,
    fontSizePx: 20,
    bgOpacity: 0.8,
    posLeftPct: null,
    posBottomPct: null,
    pausedByUs: false,
    hoveringBox: false,
    bubbleOpen: false,
    abLoopActive: false,
    abStart: -1,
    abEnd: -1,
    abTimer: null,
    rafId: 0,
    videoEl: null,
    onTimeUpdate: null,
    onFullscreenChange: null,
    twitchMo: null,
    nativeHiddenEls: [],
    onWordLookup: null,
    isBubbleOpen: null,
    onHint: null,
    hostEl: null,
    shadowRoot: null,
    wrapEl: null,
    boxEl: null,
    jaEl: null,
    zhEl: null,
    biBtnEl: null,
    furiBtnEl: null,
    offsetLabelEl: null,
    abBtnEl: null,
    saveBtnEl: null,
    furiCache: new Map(),
    prefetcher: null,
    transcriptPushed: false,
  };

  function vodAttachEventShield(el) {
    if (!el || el.__jptVodShielded) return;
    el.__jptVodShielded = true;
    for (let i = 0; i < VOD_SHIELD_EVENTS.length; i++) {
      const evType = VOD_SHIELD_EVENTS[i];
      try {
        el.addEventListener(evType, function (e) {
          if (!e) return;
          if (evType === 'click' || evType === 'dblclick') {
            if (typeof e.preventDefault === 'function') e.preventDefault();
          }
          if (typeof e.stopPropagation === 'function') e.stopPropagation();
        }, false);
      } catch (_) {}
    }
  }

  function vodLoadPrefs() {
    try {
      if (global && global.chrome && global.chrome.storage && global.chrome.storage.local &&
          typeof global.chrome.storage.local.get === 'function') {
        return Promise.resolve(global.chrome.storage.local.get([VOD_PREFS_KEY, 'jpSettings'])).then(function (bag) {
          const p = bag && bag[VOD_PREFS_KEY];
          if (p && typeof p === 'object') {
            if (typeof p.bilingualOn === 'boolean') vodState.bilingualOn = p.bilingualOn;
            if (typeof p.furiganaOn === 'boolean') vodState.furiganaOn = p.furiganaOn;
            if (isFinite(Number(p.fontSizePx))) vodState.fontSizePx = Math.max(14, Math.min(34, Number(p.fontSizePx)));
            if (isFinite(Number(p.bgOpacity))) vodState.bgOpacity = Math.max(0.2, Math.min(0.95, Number(p.bgOpacity)));
            if (isFinite(Number(p.posLeftPct))) vodState.posLeftPct = Math.max(5, Math.min(95, Number(p.posLeftPct)));
            if (isFinite(Number(p.posBottomPct))) vodState.posBottomPct = Math.max(3, Math.min(88, Number(p.posBottomPct)));
          }
        }).catch(function () {});
      }
    } catch (_) {}
    return Promise.resolve();
  }

  function vodSavePrefs() {
    try {
      if (global && global.chrome && global.chrome.storage && global.chrome.storage.local &&
          typeof global.chrome.storage.local.set === 'function') {
        const bag = {};
        bag[VOD_PREFS_KEY] = {
          bilingualOn: vodState.bilingualOn,
          furiganaOn: vodState.furiganaOn,
          fontSizePx: vodState.fontSizePx,
          bgOpacity: vodState.bgOpacity,
          posLeftPct: vodState.posLeftPct,
          posBottomPct: vodState.posBottomPct,
        };
        const p = global.chrome.storage.local.set(bag);
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } catch (_) {}
  }

  function vodGetPlayerContainer(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.querySelector !== 'function') return null;
    if (d.fullscreenElement && d.fullscreenElement.nodeType === 1) return d.fullscreenElement;
    return (
      d.querySelector('.html5-video-player') ||
      d.querySelector('[data-a-target="video-player"] .video-player__container') ||
      d.querySelector('[data-a-target="video-player"]') ||
      d.querySelector('.video-player__container') ||
      (vodState.videoEl && vodState.videoEl.parentElement) ||
      null
    );
  }

  function vodDimNativeCaptions(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.querySelector !== 'function') return;
    const sels = vodState.platform === 'twitch'
      ? ['[data-a-target="player-captions-container"]', '.player-captions-container']
      : ['.ytp-caption-window-container'];
    for (let i = 0; i < sels.length; i++) {
      const el = d.querySelector(sels[i]);
      if (!el || el.__jptVodDimmed) continue;
      try {
        el.__jptVodDimmed = true;
        el.__jptVodPrevOpacity = el.style ? el.style.opacity : '';
        el.__jptVodPrevPE = el.style ? el.style.pointerEvents : '';
        if (el.style && typeof el.style.setProperty === 'function') {
          el.style.setProperty('opacity', '0.01', 'important');
          el.style.setProperty('pointer-events', 'none', 'important');
        }
        vodState.nativeHiddenEls.push(el);
      } catch (_) {}
    }
  }

  function vodRestoreNativeCaptions() {
    for (let i = 0; i < vodState.nativeHiddenEls.length; i++) {
      const el = vodState.nativeHiddenEls[i];
      if (!el) continue;
      try {
        el.__jptVodDimmed = false;
        if (el.style && typeof el.style.removeProperty === 'function') {
          el.style.removeProperty('opacity');
          el.style.removeProperty('pointer-events');
        }
        if (el.style && el.__jptVodPrevOpacity) el.style.opacity = el.__jptVodPrevOpacity;
        if (el.style && el.__jptVodPrevPE) el.style.pointerEvents = el.__jptVodPrevPE;
      } catch (_) {}
    }
    vodState.nativeHiddenEls.length = 0;
  }

  function vodApplyVisualPrefs() {
    if (!vodState.wrapEl) return;
    try {
      vodState.wrapEl.style.setProperty('--jp-vod-font', vodState.fontSizePx + 'px');
      vodState.wrapEl.style.setProperty('--jp-vod-bg-alpha', String(vodState.bgOpacity));
      if (vodState.posLeftPct != null) {
        vodState.wrapEl.style.left = vodState.posLeftPct + '%';
      }
      if (vodState.posBottomPct != null) {
        vodState.wrapEl.style.bottom = vodState.posBottomPct + '%';
      }
      if (vodState.biBtnEl) vodState.biBtnEl.classList.toggle('jp-on', vodState.bilingualOn);
      if (vodState.furiBtnEl) vodState.furiBtnEl.classList.toggle('jp-on', vodState.furiganaOn);
      if (vodState.zhEl) vodState.zhEl.classList.toggle('jp-zh-off', !vodState.bilingualOn);
      if (vodState.offsetLabelEl) {
        const s = vodState.offsetSec;
        vodState.offsetLabelEl.textContent = (s >= 0 ? '+' : '') + s.toFixed(1) + 's';
      }
    } catch (_) {}
  }

  function vodPauseForStudy() {
    if (!vodState.autoPauseVideo) return;
    const v = vodState.videoEl || findActiveMediaElement(typeof document !== 'undefined' ? document : null, null);
    if (!v) return;
    try {
      if (!v.paused) {
        v.pause();
        vodState.pausedByUs = true;
        if (vodState.wrapEl && vodState.wrapEl.classList) vodState.wrapEl.classList.add('jp-paused-hover');
      }
    } catch (_) {}
  }

  function vodMaybeResumeAfterStudy() {
    const bubbleOpen = vodState.bubbleOpen || (typeof vodState.isBubbleOpen === 'function' && vodState.isBubbleOpen());
    if (vodState.hoveringBox || bubbleOpen) return;
    if (!vodState.pausedByUs) return;
    vodState.pausedByUs = false;
    if (vodState.wrapEl && vodState.wrapEl.classList) vodState.wrapEl.classList.remove('jp-paused-hover');
    const v = vodState.videoEl || findActiveMediaElement(typeof document !== 'undefined' ? document : null, null);
    if (v && v.paused && typeof v.play === 'function') {
      try {
        const p = v.play();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      } catch (_) {}
    }
  }

  function vodStopAbLoop() {
    vodState.abLoopActive = false;
    vodState.abStart = -1;
    vodState.abEnd = -1;
    if (vodState.abTimer) {
      clearInterval(vodState.abTimer);
      vodState.abTimer = null;
    }
    if (vodState.wrapEl && vodState.wrapEl.classList) vodState.wrapEl.classList.remove('jp-ab-active');
    if (vodState.abBtnEl && vodState.abBtnEl.classList) vodState.abBtnEl.classList.remove('jp-on');
  }

  function vodToggleCueAbLoop(cue) {
    if (vodState.abLoopActive) {
      vodStopAbLoop();
      return { active: false, message: '已关闭单句 AB 循环' };
    }
    const c = cue || (vodState.activeIndex >= 0 ? vodState.cues[vodState.activeIndex] : null);
    const v = vodState.videoEl;
    if (!c || !v) return { active: false, message: '当前无可用字幕句' };
    const a = Math.max(0, c.from - vodState.offsetSec - 0.08);
    const b = Math.max(a + 0.4, c.to - vodState.offsetSec + 0.12);
    vodState.abLoopActive = true;
    vodState.abStart = a;
    vodState.abEnd = b;
    try {
      v.currentTime = a;
      if (v.paused && v.play) v.play().catch(function () {});
    } catch (_) {}
    if (vodState.wrapEl && vodState.wrapEl.classList) vodState.wrapEl.classList.add('jp-ab-active');
    if (vodState.abBtnEl && vodState.abBtnEl.classList) vodState.abBtnEl.classList.add('jp-on');
    vodState.abTimer = setInterval(function () {
      if (!vodState.abLoopActive || !vodState.videoEl) { vodStopAbLoop(); return; }
      try {
        if (!vodState.videoEl.paused && vodState.videoEl.currentTime >= vodState.abEnd) {
          vodState.videoEl.currentTime = vodState.abStart;
        }
      } catch (_) {}
    }, 40);
    return { active: true, message: '🔁 单句 AB 循环已开启' };
  }

  async function vodSaveCurrentSentenceCard(btnEl) {
    const c = vodState.activeIndex >= 0 ? vodState.cues[vodState.activeIndex] : null;
    if (!c || !c.text) return { ok: false, error: 'NO_ACTIVE_CUE' };
    const href = typeof location !== 'undefined' ? location.href : '';
    const title = typeof document !== 'undefined' ? document.title : '';
    const sec = Math.max(0, Math.floor(c.from || (vodState.videoEl ? vodState.videoEl.currentTime : 0)));
    const tsUrl = buildVodTimestampUrl(href, sec, vodState.platform);
    const tag = vodState.platform === 'twitch' ? '#Twitch' : '#YouTube';
    const zh = c.zh || (vodState.prefetcher && vodState.prefetcher.cache.get(c.text)) || '';

    // 尝试无痛捕获伴音（优先已激活的环形缓冲，其次非 CORS 伴音切片；失败则纯句卡落库）
    let audioWavBase64 = '';
    let durationMs = Math.max(1000, Math.round((c.to - c.from) * 1000) || 3500);
    try {
      const ringRes = await vodSendRuntimeMsg({ type: 'LIVE_RING_SLICE_WAV', durationMs: Math.min(6000, durationMs) });
      if (ringRes && ringRes.ok && ringRes.dataUrl && ringRes.captureMode !== 'offscreen-synth-fallback') {
        audioWavBase64 = ringRes.base64 || String(ringRes.dataUrl).replace(/^data:audio\/[^;]+;base64,/i, '');
        durationMs = Number(ringRes.durationMs) || durationMs;
      }
    } catch (_) {}

    const entry = {
      word: c.text.slice(0, 60),
      kana: '',
      meaning: zh || '视频原句卡片',
      sentence: c.text,
      translation: zh,
      title: title,
      sourceTitle: title,
      url: tsUrl || href,
      sourceUrl: tsUrl || href,
      sourceType: vodState.platform || 'youtube',
      videoTime: sec,
      t: sec,
      type: 'sentence',
      tags: [tag, '视频句卡'],
    };

    let res = null;
    if (audioWavBase64) {
      res = await vodSendRuntimeMsg({
        type: 'ADD_VOCAB_WITH_AUDIO',
        entry: entry,
        audioWavBase64: audioWavBase64,
        durationMs: durationMs,
      });
    } else {
      res = await vodSendRuntimeMsg({ type: 'SAVE_WORD', entry: entry });
    }
    if (btnEl) {
      const orig = btnEl.textContent;
      btnEl.textContent = (res && res.ok !== false) ? '✓ 已存句' : '存句失败';
      if (res && res.ok !== false) btnEl.classList.add('jp-saved');
      setTimeout(function () {
        btnEl.textContent = orig;
        btnEl.classList.remove('jp-saved');
      }, 1500);
    }
    return res || { ok: false };
  }

  function vodRenderCueJa(doc, text, furiTokens) {
    if (!vodState.jaEl || !doc) return;
    while (vodState.jaEl.firstChild) vodState.jaEl.removeChild(vodState.jaEl.firstChild);
    const furiMap = new Map();
    if (Array.isArray(furiTokens)) {
      for (let i = 0; i < furiTokens.length; i++) {
        const ft = furiTokens[i];
        const w = ft && (ft.surface || ft.w || ft.word);
        const r = ft && (ft.reading || ft.kana);
        if (w && r && r !== w && ft.state !== 'hidden') furiMap.set(w, r);
      }
    }
    const toks = tokenizeVodCueText(text);
    for (let i = 0; i < toks.length; i++) {
      const tok = toks[i];
      const sp = doc.createElement('span');
      if (tok.isWord) {
        sp.className = 'jp-vod-tok';
        sp.setAttribute('data-surface', tok.surface);
        sp.setAttribute('data-word', tok.lemma || tok.surface);
      } else {
        sp.className = 'jp-vod-plain';
      }
      const reading = vodState.furiganaOn ? furiMap.get(tok.surface) : '';
      if (reading && /[\u4E00-\u9FAF々]/.test(tok.surface)) {
        const rb = doc.createElement('ruby');
        rb.appendChild(doc.createTextNode(tok.surface));
        const rt = doc.createElement('rt');
        rt.textContent = reading;
        rb.appendChild(rt);
        sp.appendChild(rb);
      } else {
        sp.textContent = tok.surface;
      }
      vodState.jaEl.appendChild(sp);
    }
  }

  async function vodEnsureFuriganaForText(doc, text) {
    if (!vodState.furiganaOn || !text) return;
    if (vodState.furiCache.has(text)) {
      vodRenderCueJa(doc, text, vodState.furiCache.get(text));
      return;
    }
    const res = await vodSendRuntimeMsg({ type: 'FURIGANA_ANNOTATE_BATCH', texts: [text], includePitch: false });
    const arr = res && (res.paragraphs || res.results || res.items || res.annotations);
    const first = Array.isArray(arr) && arr[0] ? (Array.isArray(arr[0]) ? arr[0] : (arr[0].tokens || arr[0].items || [])) : [];
    if (first.length) {
      if (vodState.furiCache.size >= 300) vodState.furiCache.delete(vodState.furiCache.keys().next().value);
      vodState.furiCache.set(text, first);
      const activeCue = vodState.activeIndex >= 0 ? vodState.cues[vodState.activeIndex] : null;
      if (activeCue && activeCue.text === text) {
        vodRenderCueJa(doc, text, first);
      }
    }
  }

  function vodEnsureOverlayMounted(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return false;
    const player = vodGetPlayerContainer(d);
    if (!player) return false;
    if (vodState.hostEl && vodState.hostEl.parentNode === player && vodState.shadowRoot) return true;
    if (vodState.hostEl && vodState.hostEl.remove) {
      try { vodState.hostEl.remove(); } catch (_) {}
    }

    const host = d.createElement('div');
    host.setAttribute('data-jpt-vod-host', '1');
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:62;pointer-events:none;overflow:visible;';
    const shadow = host.attachShadow({ mode: 'closed' });

    const styleEl = d.createElement('style');
    styleEl.textContent = VOD_OVERLAY_CSS;
    shadow.appendChild(styleEl);

    const wrap = d.createElement('div');
    wrap.className = 'jp-vod-wrap jp-hidden';

    const bar = d.createElement('div');
    bar.className = 'jp-vod-bar';
    vodAttachEventShield(bar);

    const dragHandle = d.createElement('span');
    dragHandle.className = 'jp-vod-drag';
    dragHandle.textContent = '⋮⋮';
    dragHandle.title = '拖动字幕位置';
    bar.appendChild(dragHandle);

    const tag = d.createElement('span');
    tag.className = 'jp-vod-tag';
    tag.textContent = 'VOD 双语';
    bar.appendChild(tag);

    const biBtn = d.createElement('button');
    biBtn.type = 'button';
    biBtn.className = 'jp-vod-btn' + (vodState.bilingualOn ? ' jp-on' : '');
    biBtn.textContent = '译';
    biBtn.title = '切换中文字幕 (Alt+T)';
    biBtn.addEventListener('click', function () {
      vodState.bilingualOn = !vodState.bilingualOn;
      vodApplyVisualPrefs();
      vodSavePrefs();
      if (vodState.bilingualOn) vodSyncTick(d);
    });
    bar.appendChild(biBtn);

    const furiBtn = d.createElement('button');
    furiBtn.type = 'button';
    furiBtn.className = 'jp-vod-btn' + (vodState.furiganaOn ? ' jp-on' : '');
    furiBtn.textContent = 'ふ';
    furiBtn.title = '切换字幕假名注音';
    furiBtn.addEventListener('click', function () {
      vodState.furiganaOn = !vodState.furiganaOn;
      vodApplyVisualPrefs();
      vodSavePrefs();
      const cur = vodState.activeIndex >= 0 ? vodState.cues[vodState.activeIndex] : null;
      if (cur) {
        vodRenderCueJa(d, cur.text, vodState.furiCache.get(cur.text) || null);
        if (vodState.furiganaOn) vodEnsureFuriganaForText(d, cur.text).catch(function () {});
      }
    });
    bar.appendChild(furiBtn);

    const offMinus = d.createElement('button');
    offMinus.type = 'button';
    offMinus.className = 'jp-vod-btn';
    offMinus.textContent = '−0.5s';
    offMinus.title = '字幕提前 0.5 秒';
    offMinus.addEventListener('click', function () {
      vodState.offsetSec = Math.max(-5, Math.round((vodState.offsetSec - 0.5) * 10) / 10);
      vodApplyVisualPrefs();
      vodSyncTick(d);
    });
    bar.appendChild(offMinus);

    const offLbl = d.createElement('button');
    offLbl.type = 'button';
    offLbl.className = 'jp-vod-btn';
    offLbl.textContent = '+0.0s';
    offLbl.title = '点击归零字幕偏移';
    offLbl.addEventListener('click', function () {
      vodState.offsetSec = 0;
      vodApplyVisualPrefs();
      vodSyncTick(d);
    });
    bar.appendChild(offLbl);

    const offPlus = d.createElement('button');
    offPlus.type = 'button';
    offPlus.className = 'jp-vod-btn';
    offPlus.textContent = '+0.5s';
    offPlus.title = '字幕延后 0.5 秒';
    offPlus.addEventListener('click', function () {
      vodState.offsetSec = Math.min(5, Math.round((vodState.offsetSec + 0.5) * 10) / 10);
      vodApplyVisualPrefs();
      vodSyncTick(d);
    });
    bar.appendChild(offPlus);

    const abBtn = d.createElement('button');
    abBtn.type = 'button';
    abBtn.className = 'jp-vod-btn';
    abBtn.textContent = '🔁';
    abBtn.title = '单句 40ms AB 循环 (Alt+L)';
    abBtn.addEventListener('click', function () {
      const r = vodToggleCueAbLoop();
      if (typeof vodState.onHint === 'function' && r.message) vodState.onHint(r.message);
    });
    bar.appendChild(abBtn);

    const saveBtn = d.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'jp-vod-btn';
    saveBtn.textContent = '★ 存句';
    saveBtn.title = '一键收藏当前双语句卡（含视频时间戳与原声）';
    saveBtn.addEventListener('click', function () {
      vodSaveCurrentSentenceCard(saveBtn).catch(function () {});
    });
    bar.appendChild(saveBtn);

    const fontDown = d.createElement('button');
    fontDown.type = 'button';
    fontDown.className = 'jp-vod-btn';
    fontDown.textContent = 'A-';
    fontDown.title = '缩小字幕';
    fontDown.addEventListener('click', function () {
      vodState.fontSizePx = Math.max(14, vodState.fontSizePx - 2);
      vodApplyVisualPrefs();
      vodSavePrefs();
    });
    bar.appendChild(fontDown);

    const fontUp = d.createElement('button');
    fontUp.type = 'button';
    fontUp.className = 'jp-vod-btn';
    fontUp.textContent = 'A+';
    fontUp.title = '放大字幕';
    fontUp.addEventListener('click', function () {
      vodState.fontSizePx = Math.min(34, vodState.fontSizePx + 2);
      vodApplyVisualPrefs();
      vodSavePrefs();
    });
    bar.appendChild(fontUp);

    // 拖拽移动字幕位置
    dragHandle.addEventListener('mousedown', function (e) {
      if (!e || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const pr = player.getBoundingClientRect();
      if (!pr || !pr.width || !pr.height) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const curLeftPct = vodState.posLeftPct != null ? vodState.posLeftPct : 50;
      const curBottomPct = vodState.posBottomPct != null ? vodState.posBottomPct : 10;
      const onMove = function (ev) {
        const dx = ((ev.clientX - startX) / pr.width) * 100;
        const dy = ((startY - ev.clientY) / pr.height) * 100;
        vodState.posLeftPct = Math.max(10, Math.min(90, Math.round((curLeftPct + dx) * 10) / 10));
        vodState.posBottomPct = Math.max(3, Math.min(85, Math.round((curBottomPct + dy) * 10) / 10));
        vodApplyVisualPrefs();
      };
      const onUp = function () {
        try {
          if (typeof window !== 'undefined') {
            window.removeEventListener('mousemove', onMove, true);
            window.removeEventListener('mouseup', onUp, true);
          }
        } catch (_) {}
        vodSavePrefs();
      };
      if (typeof window !== 'undefined') {
        window.addEventListener('mousemove', onMove, true);
        window.addEventListener('mouseup', onUp, true);
      }
    });

    const box = d.createElement('div');
    box.className = 'jp-vod-box';
    vodAttachEventShield(box);

    const jaEl = d.createElement('p');
    jaEl.className = 'jp-vod-ja';
    const zhEl = d.createElement('p');
    zhEl.className = 'jp-vod-zh' + (vodState.bilingualOn ? '' : ' jp-zh-off');
    box.appendChild(jaEl);
    box.appendChild(zhEl);

    wrap.addEventListener('mouseenter', function () {
      vodState.hoveringBox = true;
      vodPauseForStudy();
    });
    wrap.addEventListener('mouseleave', function () {
      vodState.hoveringBox = false;
      vodMaybeResumeAfterStudy();
    });

    box.addEventListener('click', function (e) {
      const target = e && e.target;
      const tokEl = target && typeof target.closest === 'function' ? target.closest('.jp-vod-tok') : null;
      if (!tokEl) return;
      const word = String(tokEl.getAttribute('data-surface') || tokEl.getAttribute('data-word') || tokEl.textContent || '').trim();
      if (!word || !looksJaVod(word)) return;
      vodPauseForStudy();
      vodState.bubbleOpen = true;
      const rect = typeof tokEl.getBoundingClientRect === 'function'
        ? tokEl.getBoundingClientRect()
        : { left: 200, top: 200, right: 240, bottom: 224, width: 40, height: 24 };
      const curCue = vodState.activeIndex >= 0 ? vodState.cues[vodState.activeIndex] : null;
      const detail = {
        word: word,
        lemma: String(tokEl.getAttribute('data-word') || word),
        sentence: (curCue && curCue.text) || word,
        rect: rect,
        videoTime: curCue ? Math.floor(curCue.from) : (vodState.videoEl ? Math.floor(vodState.videoEl.currentTime) : null),
        cue: curCue,
        source: 'vod-sub',
      };
      if (typeof vodState.onWordLookup === 'function') {
        try { vodState.onWordLookup(detail); return; } catch (_) {}
      }
      try {
        if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('jpt:live-lookup', { detail: detail }));
        }
      } catch (_) {}
    });

    wrap.appendChild(bar);
    wrap.appendChild(box);
    shadow.appendChild(wrap);
    player.appendChild(host);

    vodState.hostEl = host;
    vodState.shadowRoot = shadow;
    vodState.wrapEl = wrap;
    vodState.boxEl = box;
    vodState.jaEl = jaEl;
    vodState.zhEl = zhEl;
    vodState.biBtnEl = biBtn;
    vodState.furiBtnEl = furiBtn;
    vodState.offsetLabelEl = offLbl;
    vodState.abBtnEl = abBtn;
    vodState.saveBtnEl = saveBtn;
    vodApplyVisualPrefs();
    return true;
  }

  function vodPushTranscriptToSidepanel() {
    if (!vodState.cues.length || vodState.transcriptPushed) return;
    vodState.transcriptPushed = true;
    const href = typeof location !== 'undefined' ? location.href : '';
    const title = typeof document !== 'undefined' ? document.title : '';
    const maxPush = Math.min(vodState.cues.length, 400);
    const payloadCues = [];
    for (let i = 0; i < maxPush; i++) {
      const c = vodState.cues[i];
      payloadCues.push({
        id: 'vod_' + (vodState.videoId || vodState.platform) + '_' + i,
        text: c.text,
        zh: c.zh || '',
        translation: c.zh || '',
        startSec: c.from,
        endSec: c.to,
        durationMs: Math.max(500, Math.round((c.to - c.from) * 1000)),
        isFinal: true,
        source: vodState.platform + '-vod',
        platform: vodState.platform,
        sourceUrl: buildVodTimestampUrl(href, c.from, vodState.platform),
        sourceTitle: title,
      });
    }
    vodSendRuntimeMsg({
      type: 'VOD_TRANSCRIPT_LOAD',
      platform: vodState.platform,
      videoId: vodState.videoId,
      title: title,
      url: href,
      cues: payloadCues,
    });
  }

  function vodSyncTick(doc) {
    if (!vodState.active || !vodState.cues.length) return;
    const d = doc || (typeof document !== 'undefined' ? document : null);
    const v = vodState.videoEl || findActiveMediaElement(d, null);
    if (!v) return;
    vodState.videoEl = v;
    const t = (Number(v.currentTime) || 0) + vodState.offsetSec;
    const hit = findActiveCueAt(vodState.cues, t);
    vodState.activeIndex = hit.index;

    if (!vodEnsureOverlayMounted(d) || !vodState.wrapEl) return;
    if (!hit.cue || !hit.cue.text) {
      if (!vodState.hoveringBox && !vodState.bubbleOpen) {
        vodState.wrapEl.classList.add('jp-hidden');
        vodState.renderedCueKey = '';
      }
      return;
    }

    vodDimNativeCaptions(d);
    vodState.wrapEl.classList.remove('jp-hidden');

    const key = hit.index + '|' + hit.cue.text;
    if (key !== vodState.renderedCueKey) {
      vodState.renderedCueKey = key;
      vodRenderCueJa(d, hit.cue.text, vodState.furiCache.get(hit.cue.text) || null);
      if (vodState.furiganaOn) vodEnsureFuriganaForText(d, hit.cue.text).catch(function () {});
    }

    if (vodState.bilingualOn && vodState.zhEl) {
      const zh = hit.cue.zh || (vodState.prefetcher && vodState.prefetcher.cache.get(hit.cue.text)) || '';
      if (zh) {
        vodState.renderedZh = zh;
        vodState.zhEl.textContent = zh;
        vodState.zhEl.classList.remove('jp-pending');
      } else {
        // 保留上一条译文并淡化，防止垂直高度跳动闪烁
        if (!vodState.zhEl.textContent) vodState.zhEl.textContent = vodState.renderedZh || '…';
        vodState.zhEl.classList.add('jp-pending');
      }
      if (vodState.prefetcher) {
        vodState.prefetcher.prefetchAround(vodState.cues, hit.index, t, function (translatedIdx, translatedZh) {
          if (!vodState.active) return;
          if (translatedIdx === vodState.activeIndex && vodState.zhEl) {
            vodState.renderedZh = translatedZh;
            vodState.zhEl.textContent = translatedZh;
            vodState.zhEl.classList.remove('jp-pending');
          }
        });
      }
    }
  }

  function destroyVodSubtitles() {
    vodState.gen++;
    vodState.active = false;
    vodStopAbLoop();
    if (vodState.prefetcher) vodState.prefetcher.reset();
    if (vodState.rafId && typeof cancelAnimationFrame === 'function') {
      try { cancelAnimationFrame(vodState.rafId); } catch (_) {}
    }
    vodState.rafId = 0;
    if (vodState.videoEl && vodState.onTimeUpdate) {
      try { vodState.videoEl.removeEventListener('timeupdate', vodState.onTimeUpdate); } catch (_) {}
    }
    if (vodState.onFullscreenChange && typeof document !== 'undefined') {
      try { document.removeEventListener('fullscreenchange', vodState.onFullscreenChange); } catch (_) {}
    }
    if (vodState.twitchMo) {
      try { vodState.twitchMo.disconnect(); } catch (_) {}
      vodState.twitchMo = null;
    }
    vodState.onTimeUpdate = null;
    vodState.onFullscreenChange = null;
    vodState.videoEl = null;
    vodState.cues = [];
    vodState.activeIndex = -1;
    vodState.renderedCueKey = '';
    vodState.renderedZh = '';
    vodState.pausedByUs = false;
    vodState.hoveringBox = false;
    vodState.bubbleOpen = false;
    vodState.transcriptPushed = false;
    vodRestoreNativeCaptions();
    if (vodState.hostEl && vodState.hostEl.remove) {
      try { vodState.hostEl.remove(); } catch (_) {}
    }
    vodState.hostEl = null;
    vodState.shadowRoot = null;
    vodState.wrapEl = null;
    return true;
  }

  async function initVodSubtitles(opts) {
    const o = (opts && typeof opts === 'object') ? opts : {};
    const d = o.document || (typeof document !== 'undefined' ? document : null);
    const w = o.window || (typeof window !== 'undefined' ? window : null);
    const href = o.url || (w && w.location && w.location.href) || (typeof location !== 'undefined' ? location.href : '');
    const platform = o.platform || detectVideoPlatform(href, d);

    // 仅在 YouTube VOD (/watch) 或 Twitch VOD (/videos/*, /clip/*) 启动；直播交由 content-live.js
    if (platform !== 'youtube' && platform !== 'twitch') {
      destroyVodSubtitles();
      return { ok: false, reason: 'UNSUPPORTED_PLATFORM', cueCount: 0 };
    }
    if (isLivestream(href, d)) {
      destroyVodSubtitles();
      return { ok: false, reason: 'IS_LIVESTREAM', cueCount: 0 };
    }

    const autoPauseOpt = typeof o.autoPauseVideo === 'boolean'
      ? o.autoPauseVideo
      : (typeof o.autoPause === 'boolean' ? o.autoPause : undefined);
    const vid = platform === 'youtube' ? extractYouTubeVideoId(href) : href;
    if (vodState.active && vodState.platform === platform && vodState.videoId === vid && vodState.cues.length) {
      if (typeof autoPauseOpt === 'boolean') vodState.autoPauseVideo = autoPauseOpt;
      if (typeof o.onWordLookup === 'function') vodState.onWordLookup = o.onWordLookup;
      if (typeof o.isBubbleOpen === 'function') vodState.isBubbleOpen = o.isBubbleOpen;
      return { ok: true, reused: true, cueCount: vodState.cues.length };
    }

    destroyVodSubtitles();
    const myGen = ++vodState.gen;
    vodState.active = true;
    vodState.platform = platform;
    vodState.videoId = vid;
    if (typeof o.onWordLookup === 'function') vodState.onWordLookup = o.onWordLookup;
    if (typeof o.isBubbleOpen === 'function') vodState.isBubbleOpen = o.isBubbleOpen;
    if (typeof o.onHint === 'function') vodState.onHint = o.onHint;
    if (typeof autoPauseOpt === 'boolean') vodState.autoPauseVideo = autoPauseOpt;
    if (typeof o.bilingualOn === 'boolean') vodState.bilingualOn = o.bilingualOn;

    await vodLoadPrefs();
    if (myGen !== vodState.gen) return { ok: false, reason: 'CANCELLED', cueCount: 0 };

    const sendFn = typeof o.sendMessage === 'function' ? o.sendMessage : vodSendRuntimeMsg;
    vodState.prefetcher = createVodTranslationPrefetcher(sendFn, { batchSize: 12, lookaheadSec: 30 });

    let cues = [];
    if (Array.isArray(o.cues) && o.cues.length) {
      cues = o.cues.map(function (c, i) {
        const st = Number(c.from != null ? c.from : (c.start != null ? c.start : c.startTime)) || 0;
        const en = Number(c.to != null ? c.to : (c.end != null ? c.end : c.endTime)) || (st + 3);
        return { index: i, from: st, to: en, start: st, end: en, startTime: st, endTime: en, text: cleanSubtitleText(c.text), zh: String(c.zh || '') };
      }).filter(function (c) { return c.text; });
    } else if (platform === 'youtube') {
      const fetched = await fetchYouTubeVodSubtitles(vid, d, w, o.fetchFn);
      if (myGen !== vodState.gen) return { ok: false, reason: 'CANCELLED', cueCount: 0 };
      if (fetched && fetched.ok && fetched.cues.length) cues = fetched.cues;
    } else if (platform === 'twitch') {
      const vTw = findActiveMediaElement(d, o.videoElement);
      const tt = vTw ? cuesFromTextTracks(vTw) : [];
      cues = tt.map(function (c, i) {
        return { index: i, from: c.from, to: c.to, start: c.from, end: c.to, startTime: c.from, endTime: c.to, text: c.text, zh: '' };
      });
    }

    vodState.cues = cues;
    vodState.videoEl = findActiveMediaElement(d, o.videoElement);

    // Twitch VOD 若无 <track>，挂轻量 DOM 字幕观察器将当前字幕实时入轨
    if (platform === 'twitch' && !cues.length && d && typeof MutationObserver === 'function') {
      const playerNode = vodGetPlayerContainer(d);
      if (playerNode) {
        vodState.twitchMo = new MutationObserver(function () {
          if (!vodState.active || myGen !== vodState.gen) return;
          const cap = d.querySelector('[data-a-target="player-captions-container"], .player-captions-container');
          const txt = cap ? cleanSubtitleText(cap.textContent || '') : '';
          if (!txt || !looksJaVod(txt)) return;
          const vNow = vodState.videoEl || findActiveMediaElement(d, null);
          const nowSec = vNow && isFinite(vNow.currentTime) ? Number(vNow.currentTime.toFixed(2)) : 0;
          const last = vodState.cues[vodState.cues.length - 1];
          if (last && last.text === txt) {
            if (nowSec + 2.5 > last.to) { last.to = nowSec + 2.5; last.end = last.to; last.endTime = last.to; }
          } else {
            if (last && last.to > nowSec) { last.to = Math.max(last.from + 0.5, nowSec); last.end = last.to; last.endTime = last.to; }
            vodState.cues.push({ index: vodState.cues.length, from: nowSec, to: nowSec + 3.5, start: nowSec, end: nowSec + 3.5, startTime: nowSec, endTime: nowSec + 3.5, text: txt, zh: '' });
          }
          vodSyncTick(d);
        });
        try { vodState.twitchMo.observe(playerNode, { childList: true, subtree: true, characterData: true }); } catch (_) {}
      }
    }

    if (vodState.videoEl) {
      vodState.onTimeUpdate = function () { vodSyncTick(d); };
      try { vodState.videoEl.addEventListener('timeupdate', vodState.onTimeUpdate); } catch (_) {}
    }

    if (d && typeof d.addEventListener === 'function') {
      vodState.onFullscreenChange = function () {
        if (!vodState.active) return;
        setTimeout(function () {
          vodEnsureOverlayMounted(d);
          vodSyncTick(d);
        }, 80);
      };
      try { d.addEventListener('fullscreenchange', vodState.onFullscreenChange); } catch (_) {}
    }

    if (vodState.cues.length) {
      vodEnsureOverlayMounted(d);
      vodSyncTick(d);
      // 首次预取前 12 句译文并推送至侧栏台词本
      const startSec = vodState.videoEl ? (Number(vodState.videoEl.currentTime) || 0) : 0;
      const startHit = findActiveCueAt(vodState.cues, startSec);
      vodState.prefetcher.prefetchAround(vodState.cues, Math.max(0, startHit.index), startSec, function (idx, zh) {
        if (idx === vodState.activeIndex && vodState.zhEl) {
          vodState.renderedZh = zh;
          vodState.zhEl.textContent = zh;
          vodState.zhEl.classList.remove('jp-pending');
        }
      }).then(function () {
        if (myGen === vodState.gen && vodState.active) vodPushTranscriptToSidepanel();
      }).catch(function () {
        if (myGen === vodState.gen && vodState.active) vodPushTranscriptToSidepanel();
      });
    }

    return { ok: true, cueCount: vodState.cues.length, platform: platform };
  }

  function notifyVodBubbleState(isOpen) {
    vodState.bubbleOpen = Boolean(isOpen);
    if (vodState.bubbleOpen) {
      vodPauseForStudy();
    } else {
      vodMaybeResumeAfterStudy();
    }
  }

  /**
   * handleVodShortcut(ev)
   * VOD 精听快捷键分发（严守零冲突契约，仅响应 Alt 组合且屏蔽输入框/IME/Ctrl/Meta）：
   *   · Alt+ArrowLeft  : 上一句（若已播放超过本句 1.2s 则回本句开头）
   *   · Alt+ArrowRight : 下一句
   *   · Alt+KeyR       : 重播当前句
   *   · Alt+KeyL       : 开关当前句 40ms AB 循环
   *   · Alt+KeyT       : 开关双语译文行
   */
  function handleVodShortcut(ev) {
    if (!ev || !vodState.active) return { handled: false };
    if (ev.isComposing || !ev.altKey || ev.ctrlKey || ev.metaKey) return { handled: false };
    const t = ev.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/i.test(String(t.tagName || '')))) {
      return { handled: false };
    }
    const code = String(ev.code || '');
    const key = String(ev.key || '').toLowerCase();
    const v = vodState.videoEl || findActiveMediaElement(typeof document !== 'undefined' ? document : null, null);
    const cues = vodState.cues;

    if (code === 'KeyT' || key === 't') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      vodState.bilingualOn = !vodState.bilingualOn;
      vodApplyVisualPrefs();
      vodSavePrefs();
      if (vodState.bilingualOn) vodSyncTick();
      const msg = vodState.bilingualOn ? '已开启 VOD 双语字幕' : '已隐藏 VOD 中文字幕';
      if (typeof vodState.onHint === 'function') vodState.onHint(msg);
      return { handled: true, action: 'toggle-bilingual', message: msg };
    }

    if (!v || !cues.length) return { handled: false };
    const nowT = (Number(v.currentTime) || 0) + vodState.offsetSec;
    const hit = findActiveCueAt(cues, nowT);

    if (code === 'ArrowLeft' || key === 'arrowleft') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      let targetCue = hit.prev;
      if (hit.cue && nowT > hit.cue.from + 1.2) targetCue = hit.cue;
      if (!targetCue && cues.length) targetCue = cues[0];
      if (targetCue) {
        v.currentTime = Math.max(0, targetCue.from - vodState.offsetSec);
        vodSyncTick();
        if (typeof vodState.onHint === 'function') vodState.onHint('⏮ 上一句');
        return { handled: true, action: 'prev-cue', cue: targetCue, message: '⏮ 上一句' };
      }
      return { handled: false };
    }

    if (code === 'ArrowRight' || key === 'arrowright') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const nextCue = hit.next || (hit.index >= 0 && hit.index + 1 < cues.length ? cues[hit.index + 1] : null);
      if (nextCue) {
        v.currentTime = Math.max(0, nextCue.from - vodState.offsetSec);
        vodSyncTick();
        if (typeof vodState.onHint === 'function') vodState.onHint('⏭ 下一句');
        return { handled: true, action: 'next-cue', cue: nextCue, message: '⏭ 下一句' };
      }
      return { handled: false };
    }

    if (code === 'KeyR' || key === 'r') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const curCue = hit.cue || hit.prev || cues[0];
      if (curCue) {
        v.currentTime = Math.max(0, curCue.from - vodState.offsetSec);
        if (v.paused && v.play) { try { v.play().catch(function () {}); } catch (_) {} }
        vodSyncTick();
        if (typeof vodState.onHint === 'function') vodState.onHint('↺ 重播当前句');
        return { handled: true, action: 'replay-cue', cue: curCue, message: '↺ 重播当前句' };
      }
      return { handled: false };
    }

    if (code === 'KeyL' || key === 'l') {
      if (typeof ev.preventDefault === 'function') ev.preventDefault();
      const curCue = hit.cue || hit.prev || cues[0];
      const r = vodToggleCueAbLoop(curCue);
      if (typeof vodState.onHint === 'function' && r.message) vodState.onHint(r.message);
      return { handled: true, action: 'toggle-ab', active: r.active, message: r.message };
    }

    return { handled: false };
  }

  function getVodStateSnapshot() {
    return {
      active: !!vodState.active,
      platform: vodState.platform,
      videoId: vodState.videoId,
      cueCount: vodState.cues.length,
      activeIndex: vodState.activeIndex,
      bilingualOn: vodState.bilingualOn,
      furiganaOn: vodState.furiganaOn,
      autoPauseVideo: vodState.autoPauseVideo,
      offsetSec: vodState.offsetSec,
      pausedByUs: vodState.pausedByUs,
      abLoopActive: vodState.abLoopActive,
    };
  }

  // —— 挂载 ——

  const KIT = {
    version: '1.6.6',
    detectVideoPlatform: detectVideoPlatform,
    isLivestream: isLivestream,
    normalizeBilibiliSubtitles: normalizeBilibiliSubtitles,
    parseWebVttText: parseWebVttText,
    parseSubtitleText: parseSubtitleText,
    parseLrcText: parseLrcText,
    detectSubtitleFormat: detectSubtitleFormat,
    findActiveCueAt: findActiveCueAt,
    createVideoAdapter: createVideoAdapter,
    sliceAudioBufferToWavDataUrl: sliceAudioBufferToWavDataUrl,
    captureVideoAudioSlice: captureVideoAudioSlice,
    captureAndPackCurrentSubtitleAudio: captureAndPackCurrentSubtitleAudio,
    captureVideoScreenshotWebp: captureVideoScreenshotWebp,
    computeCaptureWindow: computeCaptureWindow,
    getLastAudioCaptureMode: getLastAudioCaptureMode,
    // v2.0 YouTube & Twitch VOD 双语精听引擎
    parseYouTubeJson3Subtitles: parseYouTubeJson3Subtitles,
    pickJapaneseCaptionTrack: pickJapaneseCaptionTrack,
    extractYouTubeCaptionTracks: extractYouTubeCaptionTracks,
    fetchYouTubeVodSubtitles: fetchYouTubeVodSubtitles,
    createVodTranslationPrefetcher: createVodTranslationPrefetcher,
    tokenizeVodCueText: tokenizeVodCueText,
    buildVodTimestampUrl: buildVodTimestampUrl,
    initVodSubtitles: initVodSubtitles,
    destroyVodSubtitles: destroyVodSubtitles,
    notifyVodBubbleState: notifyVodBubbleState,
    handleVodShortcut: handleVodShortcut,
    getVodStateSnapshot: getVodStateSnapshot,
  };

  try { global.__JP_VIDEO_KIT__ = KIT; } catch (_) {}
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = KIT;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
