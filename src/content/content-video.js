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
      // HTML5：textTracks 全量 cue；YouTube/B站 DOM 字幕无法同步枚举全片，
      // 全量列表由 content.js 的面板加载器（json3 / B站 API）拉取后直接渲染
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

  // —— 10. 视频画面 WebP 截图捕获（v1.8.0 Sentence Mining 2.0，支持跨域 Tainted Canvas 自动回退 SW）——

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
  };

  try { global.__JP_VIDEO_KIT__ = KIT; } catch (_) {}
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = KIT;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
