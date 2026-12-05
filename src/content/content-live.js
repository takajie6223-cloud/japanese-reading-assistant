// 日语划词翻译 - YouTube / Twitch 直播字幕全接管与置顶 PiP 小窗模块（v2.0.0）
// 注入顺序：content-video.js → content-live.js → content-news.js → content.js
// 挂载：globalThis.__JP_LIVE_KIT__（及 CommonJS module.exports 供 Node 单测）
// 核心能力：
//   1. YouTube 直播 Roll-up 增量定稿器（行级 LCS / 前后缀对齐，增量追加 .jp-live-tok 不重绘旧词，
//      650ms 停顿/换行翻译节流防机翻风暴，定稿句同步发 LIVE_CUE_INGEST 推送至侧栏台词本）
//   2. Twitch 全场景接管（*.ext-twitch.tv 子帧无头 MutationObserver → LIVE_CUE_INGEST → SW 回环
//      LIVE_CUE_RELAY 至主帧统一渲染；主帧同步支持原生 player-captions-container、弹幕 chat-line-message
//      排除用户名防误触资料卡、以及 Offscreen 双引擎 ASR 实时字幕同轨渲染）
//   3. 悬停冻结快照（Hover-to-Freeze：显示「⏸ 字幕已定格（直播继续）」微标，新字幕静默入队，移出追平）
//      + 冒泡阶段防误暂停/防误全屏屏障（拦截 mousedown/mouseup/pointerdown/pointerup/click/dblclick）
//   4. Document Picture-in-Picture 独立置顶可点词小窗（520×185，内置分词点查迷你卡 + 悬停冻结，
//      严禁在 PiP 内调用 requestFullscreen；全程使用 createElement + textContent 严守 Trusted Types）
(function (global) {
  'use strict';

  const KANA_OR_KANJI_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3006]/;
  const WORD_CHAR_RE = /[0-9A-Za-z\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u3005\u3006\u30FC\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
  const HALLUCINATION_BOILERPLATE_RE = /^(?:ご視聴ありがとうございました|チャンネル登録(?:よろしく)?(?:お願いします)?|高評価(?:よろしく)?(?:お願いします)?|字幕作成.*|お疲れ様でした|ありがとうございました)[。！!？?\s]*$/;
  const HALLUCINATION_REPEAT_RE = /(..+)\1{3,}/;

  const PLAYER_SHIELD_EVENTS = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick'];
  const TWITCH_CHAT_EXCLUDE_SEL = [
    '[data-a-target="chat-message-username"]',
    '.chat-author__display-name',
    '.chat-author__intl-login',
    '.chat-line__username',
    '.chat-line__username-container',
    '[data-a-target="chat-badge"]',
    '.chat-badge',
    '.chat-line__timestamp',
  ].join(', ');

  function cleanLiveLine(s) {
    return String(s == null ? '' : s)
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function looksJapaneseText(s) {
    return KANA_OR_KANJI_RE.test(String(s || ''));
  }

  // —— 1. 纯函数：四层防幻觉客户端后置过滤 ——
  function filterHallucinationText(text, meta) {
    const t = cleanLiveLine(text);
    if (!t) return { allowed: false, text: '', reason: 'EMPTY' };
    if (HALLUCINATION_REPEAT_RE.test(t)) {
      return { allowed: false, text: '', reason: 'REPETITION_LOOP' };
    }
    const m = (meta && typeof meta === 'object') ? meta : {};
    const shortOrLowEnergy = (typeof m.durationMs === 'number' && m.durationMs > 0 && m.durationMs < 2500) ||
      m.lowEnergy === true ||
      (typeof m.rms === 'number' && m.rms < 0.008);
    if (shortOrLowEnergy && HALLUCINATION_BOILERPLATE_RE.test(t)) {
      return { allowed: false, text: '', reason: 'BOILERPLATE_HALLUCINATION' };
    }
    return { allowed: true, text: t, reason: '' };
  }

  // —— 2. 纯函数：YouTube 直播 Roll-up 行级 LCS / 前后缀增量对齐器 ——
  function commonPrefixLength(a, b) {
    const s1 = String(a || '');
    const s2 = String(b || '');
    const n = Math.min(s1.length, s2.length);
    let i = 0;
    while (i < n && s1.charCodeAt(i) === s2.charCodeAt(i)) i++;
    return i;
  }

  function linesApproxContinuation(older, newer) {
    if (!older || !newer) return false;
    if (newer.indexOf(older) === 0) return true;
    const lcp = commonPrefixLength(older, newer);
    return older.length >= 2 && lcp >= Math.ceil(older.length * 0.75);
  }

  /**
   * textsSimilarPrefix(a, b)
   * 直播高速语音下防止 Google Translate RTT 期间新追加 1~3 字导致译文被丢弃：
   * 精确一致、前后缀包含，或最长公共前缀占比 >= 0.7 即视为同一活跃句。
   */
  function textsSimilarPrefix(a, b) {
    const s1 = cleanLiveLine(a);
    const s2 = cleanLiveLine(b);
    if (!s1 || !s2) return false;
    if (s1 === s2) return true;
    if (s2.indexOf(s1) === 0 || s1.indexOf(s2) === 0) return true;
    const minLen = Math.min(s1.length, s2.length);
    if (minLen < 2) return false;
    const lcp = commonPrefixLength(s1, s2);
    return (lcp / minLen) >= 0.7;
  }

  /**
   * diffRollupCaptionLines(prevLines, nextLines)
   * 对齐前后两帧滚动字幕行：
   * - 滚出顶部的已完成行归入 finalizedLines（触发定稿与 LIVE_CUE_INGEST）
   * - 当前活跃行计算最长公共前缀（commonPrefixLen）与增量追加后缀（appendedSuffix），不重绘旧词
   */
  function diffRollupCaptionLines(prevLines, nextLines) {
    const prev = (Array.isArray(prevLines) ? prevLines : (prevLines ? String(prevLines).split('\n') : []))
      .map(cleanLiveLine)
      .filter(Boolean);
    const next = (Array.isArray(nextLines) ? nextLines : (nextLines ? String(nextLines).split('\n') : []))
      .map(cleanLiveLine)
      .filter(Boolean);

    const prevJoined = prev.join('\n');
    const nextJoined = next.join('\n');
    if (prevJoined === nextJoined) {
      const lastSame = next.length ? next[next.length - 1] : '';
      return {
        finalizedLines: [],
        activeLines: next,
        activeText: lastSame,
        prevActiveText: lastSame,
        commonPrefixLen: lastSame.length,
        appendedSuffix: '',
        isIncremental: false,
        hasChange: false,
      };
    }

    if (!next.length) {
      return {
        finalizedLines: prev.slice(),
        activeLines: [],
        activeText: '',
        prevActiveText: prev.length ? prev[prev.length - 1] : '',
        commonPrefixLen: 0,
        appendedSuffix: '',
        isIncremental: false,
        hasChange: prev.length > 0,
      };
    }

    if (!prev.length) {
      const firstAct = next[next.length - 1];
      return {
        finalizedLines: next.slice(0, -1),
        activeLines: next,
        activeText: firstAct,
        prevActiveText: '',
        commonPrefixLen: 0,
        appendedSuffix: firstAct,
        isIncremental: true,
        hasChange: true,
      };
    }

    // 寻找 prev 尾部与 next 头部的最佳行级重叠锚点（兼容最后一行继续生长的 Roll-up 场景）
    let bestOverlap = 0;
    const maxK = Math.min(prev.length, next.length);
    for (let k = maxK; k >= 1; k--) {
      let match = true;
      for (let i = 0; i < k; i++) {
        const pLine = prev[prev.length - k + i];
        const nLine = next[i];
        const isLastOverlap = (i === k - 1);
        if (pLine === nLine || (isLastOverlap && linesApproxContinuation(pLine, nLine))) {
          continue;
        }
        match = false;
        break;
      }
      if (match) {
        bestOverlap = k;
        break;
      }
    }

    const finalizedLines = [];
    if (bestOverlap > 0) {
      // 滚出重叠区之前的旧行全部定稿；此外在 next 中已处于非末行且不在 prev 非末行中的新滚入行也会随后续滚动定稿
      for (let i = 0; i < prev.length - bestOverlap; i++) {
        finalizedLines.push(prev[i]);
      }
    } else {
      // 无重叠：旧行整体切换至新句，全部旧行定稿
      for (let i = 0; i < prev.length; i++) {
        finalizedLines.push(prev[i]);
      }
    }

    const activeText = next[next.length - 1];
    let prevActiveText = '';
    if (bestOverlap > 0 && bestOverlap === next.length) {
      // 同一活跃行仍在追加增长
      prevActiveText = prev[prev.length - 1];
    } else if (bestOverlap > 0 && bestOverlap < next.length) {
      // 发生了换行滚动：刚退到上一行的句子如果相比之前有所补全，以最新定型为准
      prevActiveText = '';
    }

    const lcp = prevActiveText ? commonPrefixLength(prevActiveText, activeText) : 0;
    const isInc = !prevActiveText || activeText.indexOf(prevActiveText) === 0 || lcp > 0;
    const appendedSuffix = activeText.slice(lcp);

    return {
      finalizedLines: finalizedLines,
      activeLines: next,
      activeText: activeText,
      prevActiveText: prevActiveText,
      commonPrefixLen: lcp,
      appendedSuffix: appendedSuffix,
      isIncremental: isInc,
      hasChange: true,
    };
  }

  // —— 3. 纯函数：词块级前后缀 LCS 增量差分（保证已渲染 .jp-live-tok DOM 节点零重建）——
  function tokenKeyOf(tok) {
    if (!tok) return '';
    return typeof tok === 'string' ? tok : String(tok.surface || tok.w || tok.word || tok.text || '');
  }

  function diffTokensLcs(oldTokens, newTokens) {
    const a = Array.isArray(oldTokens) ? oldTokens : [];
    const b = Array.isArray(newTokens) ? newTokens : [];
    let prefix = 0;
    const minLen = Math.min(a.length, b.length);
    while (prefix < minLen && tokenKeyOf(a[prefix]) === tokenKeyOf(b[prefix])) {
      prefix++;
    }
    let suffix = 0;
    while (
      suffix < (a.length - prefix) &&
      suffix < (b.length - prefix) &&
      tokenKeyOf(a[a.length - 1 - suffix]) === tokenKeyOf(b[b.length - 1 - suffix])
    ) {
      suffix++;
    }
    return {
      keepPrefix: prefix,
      keepSuffix: suffix,
      removeStart: prefix,
      removeCount: Math.max(0, a.length - prefix - suffix),
      insertTokens: b.slice(prefix, b.length - suffix),
    };
  }

  // —— 4. 纯函数：极速本地分词器（Intl.Segmenter 优先 + 正则兜底）——
  let sharedSegmenter = null;
  function tokenizeLiveText(text) {
    const s = String(text || '');
    if (!s) return [];
    const out = [];
    try {
      if (!sharedSegmenter && typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
        sharedSegmenter = new Intl.Segmenter('ja', { granularity: 'word' });
      }
      if (sharedSegmenter) {
        const iter = sharedSegmenter.segment(s);
        for (const seg of iter) {
          const surf = seg.segment;
          if (!surf) continue;
          const isWord = !!(seg.isWordLike && looksJapaneseText(surf));
          out.push({
            surface: surf,
            lemma: surf,
            reading: '',
            isWord: isWord,
            start: seg.index,
            end: seg.index + surf.length,
          });
        }
        return out;
      }
    } catch (_) {}

    // 无 Intl.Segmenter 环境兜底：按连续日文词字符与标点切段
    let i = 0;
    while (i < s.length) {
      const start = i;
      const isW = WORD_CHAR_RE.test(s.charAt(i));
      while (i < s.length && WORD_CHAR_RE.test(s.charAt(i)) === isW) i++;
      const surf = s.slice(start, i);
      out.push({
        surface: surf,
        lemma: surf,
        reading: '',
        isWord: isW && looksJapaneseText(surf),
        start: start,
        end: i,
      });
    }
    return out;
  }

  // —— 5. 纯函数：Twitch 弹幕文本净化提取（严格剔除用户名/徽章，防误触主播或观众资料卡）——
  function isExcludedChatSubtree(node) {
    try {
      if (!node || node.nodeType !== 1) return false;
      if (typeof node.matches === 'function' && node.matches(TWITCH_CHAT_EXCLUDE_SEL)) return true;
      const dt = typeof node.getAttribute === 'function' ? String(node.getAttribute('data-a-target') || '') : '';
      if (dt === 'chat-message-username' || dt === 'chat-badge') return true;
      const cls = String(node.className || '');
      if (/chat-author__|chat-line__username|chat-badge|chat-line__timestamp/.test(cls)) return true;
      return false;
    } catch (_) {
      return false;
    }
  }

  function extractTwitchChatText(chatLineEl) {
    if (!chatLineEl) return '';
    try {
      // 优先提取明确的文本片段节点（.text-fragment / [data-a-target="chat-message-text"]）
      if (typeof chatLineEl.querySelectorAll === 'function') {
        const frags = chatLineEl.querySelectorAll('[data-a-target="chat-message-text"], .text-fragment');
        if (frags && frags.length) {
          let buf = '';
          for (let i = 0; i < frags.length; i++) {
            buf += String(frags[i].textContent || '');
          }
          const cleaned = cleanLiveLine(buf);
          if (cleaned) return cleaned;
        }
      }
      // 递归遍历子节点并排除用户名/徽章容器
      let acc = '';
      const walk = function (n) {
        if (!n) return;
        if (n.nodeType === 3) {
          acc += String(n.nodeValue || '');
          return;
        }
        if (n.nodeType !== 1 || isExcludedChatSubtree(n)) return;
        const kids = n.childNodes || n.children || [];
        for (let i = 0; i < kids.length; i++) walk(kids[i]);
      };
      if (chatLineEl.childNodes && chatLineEl.childNodes.length) {
        walk(chatLineEl);
        return cleanLiveLine(acc);
      }
      return cleanLiveLine(chatLineEl.textContent || '');
    } catch (_) {
      return '';
    }
  }

  // —— 6. 纯函数：悬停冻结快照队列（Hover-to-Freeze）——
  const FREEZE_BADGE_TEXT = '⏸ 字幕已定格（直播继续）';
  function createHoverFreezeQueue() {
    const reasons = new Set();
    const queue = [];
    let latestSnapshot = null;

    function freeze(reason) {
      reasons.add(String(reason || 'hover'));
      return true;
    }

    function unfreeze(reason) {
      if (reason) reasons.delete(String(reason));
      else reasons.clear();
      if (reasons.size > 0) return { unfrozen: false, flushed: [], latest: null };
      const flushed = queue.splice(0, queue.length);
      const snap = latestSnapshot;
      latestSnapshot = null;
      return { unfrozen: true, flushed: flushed, latest: snap };
    }

    function isFrozen() {
      return reasons.size > 0;
    }

    function push(snapshot) {
      if (!isFrozen()) return { queued: false, count: 0 };
      queue.push(snapshot);
      if (queue.length > 120) queue.shift();
      latestSnapshot = snapshot;
      return { queued: true, count: queue.length };
    }

    function queuedCount() {
      return queue.length;
    }

    function badgeText() {
      if (!isFrozen()) return '';
      return queue.length > 0
        ? FREEZE_BADGE_TEXT + ' · 待追平 ' + queue.length
        : FREEZE_BADGE_TEXT;
    }

    return {
      freeze: freeze,
      unfreeze: unfreeze,
      isFrozen: isFrozen,
      push: push,
      queuedCount: queuedCount,
      badgeText: badgeText,
    };
  }

  // —— 7. 纯函数：650ms 停顿/换行翻译节流器（杜绝残句机翻风暴）——
  function createTranslationThrottler(delayMs, translateFn) {
    const waitMs = Math.max(100, Number(delayMs) || 650);
    let timer = null;
    let lastTranslated = '';
    let pendingText = '';
    let pendingCallback = null;
    let inFlight = false;
    const cache = new Map();

    function cancel() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      pendingText = '';
      pendingCallback = null;
    }

    async function fire(text, onResult) {
      const clean = cleanLiveLine(text);
      if (!clean || !looksJapaneseText(clean)) return '';
      if (cache.has(clean)) {
        const cached = cache.get(clean);
        if (typeof onResult === 'function') onResult(clean, cached);
        return cached;
      }
      if (clean === lastTranslated && !inFlight) return '';
      if (inFlight) {
        pendingText = clean;
        pendingCallback = onResult;
        return '';
      }
      inFlight = true;
      lastTranslated = clean;
      try {
        const zh = typeof translateFn === 'function' ? String((await translateFn(clean)) || '') : '';
        if (zh) {
          if (cache.size >= 250) cache.delete(cache.keys().next().value);
          cache.set(clean, zh);
          if (typeof onResult === 'function') onResult(clean, zh);
        }
        return zh;
      } catch (_) {
        return '';
      } finally {
        inFlight = false;
        if (pendingText && pendingText !== lastTranslated) {
          const next = pendingText;
          const nextCb = pendingCallback || onResult;
          pendingText = '';
          pendingCallback = null;
          fire(next, nextCb);
        } else {
          pendingText = '';
          pendingCallback = null;
        }
      }
    }

    function schedule(text, forceImmediate, onResult) {
      const clean = cleanLiveLine(text);
      if (!clean) {
        cancel();
        return;
      }
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (forceImmediate) {
        fire(clean, onResult);
        return;
      }
      timer = setTimeout(function () {
        timer = null;
        fire(clean, onResult);
      }, waitMs);
    }

    return {
      schedule: schedule,
      cancel: cancel,
      cache: cache,
    };
  }

  // —— 8. 子帧判定（Twitch 扩展沙箱 *.ext-twitch.tv）——
  function isTwitchExtensionSubframe(loc, win) {
    try {
      const l = loc || (typeof location !== 'undefined' ? location : null);
      const host = String((l && l.hostname) || '').toLowerCase();
      if (/(^|\.)ext-twitch\.tv$/.test(host)) return true;
      const w = win || (typeof window !== 'undefined' ? window : null);
      if (w && w.top && w !== w.top && /(^|\.)twitch\.tv$/.test(host)) return true;
    } catch (_) {
      // 跨域访问 w.top 抛异常且当前域名为 ext-twitch
      return true;
    }
    return false;
  }

  // —— 9. 防误暂停/防误全屏事件冒泡屏障 ——
  function attachLiveEventShield(el) {
    if (!el || el.__jptLiveShielded) return el;
    el.__jptLiveShielded = true;
    for (let i = 0; i < PLAYER_SHIELD_EVENTS.length; i++) {
      const evType = PLAYER_SHIELD_EVENTS[i];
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
    return el;
  }

  // —— 10. 运行时样式（Shadow DOM / Document PiP 共用，纯文本注入 <style>）——
  const LIVE_OVERLAY_PREFS_KEY = 'jpLiveOverlayPrefs';
  const LIVE_OVERLAY_CSS = [
    ':host { all: initial; position: absolute; inset: 0; z-index: 60; pointer-events: none; font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "PingFang SC", "Noto Sans JP", sans-serif; }',
    '.jp-live-wrap { position: absolute; left: 50%; bottom: 11%; transform: translateX(-50%); max-width: min(86%, 860px); min-width: 220px; display: flex; flex-direction: column; align-items: center; gap: 4px; pointer-events: none; }',
    '.jp-live-wrap.jp-hidden { display: none; }',
    '.jp-live-bar { display: flex; align-items: center; flex-wrap: wrap; justify-content: center; gap: 5px; padding: 3px 8px; border-radius: 999px; background: rgba(12, 12, 20, 0.86); border: 1px solid rgba(255, 255, 255, 0.16); color: #cbd5e1; font-size: 11.5px; pointer-events: auto; opacity: 0.35; transition: opacity 0.16s ease; user-select: none; }',
    '.jp-live-wrap:hover .jp-live-bar, .jp-live-wrap.jp-frozen .jp-live-bar { opacity: 1; }',
    '.jp-live-drag { cursor: grab; padding: 0 3px; color: #94a3b8; font-weight: 700; }',
    '.jp-live-drag:active { cursor: grabbing; }',
    '.jp-live-freeze-badge { color: #fbbf24; font-weight: 600; display: none; }',
    '.jp-live-wrap.jp-frozen .jp-live-freeze-badge { display: inline; }',
    '.jp-live-src-tag { padding: 1px 6px; border-radius: 999px; background: rgba(99, 102, 241, 0.28); color: #c7d2fe; font-size: 10.5px; font-weight: 600; }',
    '.jp-live-ctrl-btn { all: unset; cursor: pointer; padding: 1px 7px; border-radius: 999px; background: rgba(255, 255, 255, 0.1); color: #f1f5f9; font-size: 11px; line-height: 1.5; }',
    '.jp-live-ctrl-btn:hover { background: #4f46e5; color: #fff; }',
    '.jp-live-ctrl-btn.jp-on { background: #4f46e5; color: #fff; }',
    '.jp-live-ctrl-btn.jp-saved { background: #059669; color: #fff; }',
    '.jp-live-box { background: rgba(10, 10, 16, var(--jp-live-bg-alpha, 0.78)); backdrop-filter: blur(4px); border: 1px solid rgba(255, 255, 255, 0.12); border-radius: 10px; padding: 6px 14px; text-align: center; box-shadow: 0 6px 22px rgba(0, 0, 0, 0.42); pointer-events: auto; cursor: default; max-width: 100%; }',
    '.jp-live-wrap.jp-frozen .jp-live-box { border-color: rgba(251, 191, 36, 0.65); }',
    '.jp-live-prev-line { font-size: calc(var(--jp-live-font, 19px) * 0.79); line-height: 1.45; color: rgba(226, 232, 240, 0.78); margin: 0 0 2px; word-break: break-word; }',
    '.jp-live-active-line { font-size: var(--jp-live-font, 19px); line-height: 1.5; color: #ffffff; font-weight: 500; margin: 0; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85); word-break: break-word; }',
    '.jp-live-tok { display: inline; pointer-events: auto; cursor: pointer; border-radius: 4px; padding: 0 1px; transition: background 0.1s ease, color 0.1s ease; }',
    '.jp-live-tok:hover { background: rgba(99, 102, 241, 0.45); color: #fef08a; }',
    '.jp-live-tok.jp-live-vocab { color: #fde68a; text-decoration: underline wavy rgba(251, 191, 36, 0.65); text-underline-offset: 3px; }',
    '.jp-live-plain { pointer-events: auto; }',
    '.jp-live-zh { font-size: calc(var(--jp-live-font, 19px) * 0.76); line-height: 1.45; min-height: 1.45em; color: #93c5fd; margin: 4px 0 0; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.85); transition: opacity 0.14s ease; }',
    '.jp-live-zh.jp-pending { opacity: 0.48; }',
    '.jp-live-zh.jp-zh-off { display: none; }',
  ].join('\n');

  const PIP_WINDOW_CSS = [
    '* { box-sizing: border-box; }',
    'html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #0f111a; color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, "Hiragino Sans", "PingFang SC", sans-serif; overflow: hidden; }',
    '.pip-root { display: flex; flex-direction: column; height: 100%; padding: 8px 12px; gap: 5px; }',
    '.pip-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; color: #94a3b8; flex: none; }',
    '.pip-top-actions { display: inline-flex; align-items: center; gap: 4px; }',
    '.pip-freeze { color: #fbbf24; font-weight: 600; }',
    '.pip-main { flex: 1 1 auto; overflow-y: auto; display: flex; flex-direction: column; justify-content: center; gap: 3px; }',
    '.pip-prev { font-size: calc(var(--pip-font, 16.5px) * 0.79); color: #94a3b8; line-height: 1.4; }',
    '.pip-active { font-size: var(--pip-font, 16.5px); color: #ffffff; font-weight: 600; line-height: 1.45; }',
    '.jp-live-tok { cursor: pointer; border-radius: 4px; padding: 0 1px; }',
    '.jp-live-tok:hover { background: rgba(99, 102, 241, 0.45); color: #fef08a; }',
    '.pip-zh { font-size: calc(var(--pip-font, 16.5px) * 0.79); min-height: 1.4em; color: #93c5fd; line-height: 1.4; transition: opacity 0.14s ease; }',
    '.pip-zh.jp-pending { opacity: 0.48; }',
    '.pip-card { flex: none; background: #1e2235; border: 1px solid #334155; border-radius: 8px; padding: 6px 10px; font-size: 12px; display: none; }',
    '.pip-card.is-open { display: block; }',
    '.pip-card-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 3px; }',
    '.pip-card-word { font-weight: 700; color: #fef08a; font-size: 13.5px; }',
    '.pip-card-kana { color: #cbd5e1; font-size: 11.5px; margin-left: 6px; }',
    '.pip-card-btns { display: inline-flex; gap: 5px; }',
    '.pip-btn { all: unset; cursor: pointer; padding: 2px 7px; border-radius: 5px; background: #334155; color: #f8fafc; font-size: 11px; }',
    '.pip-btn:hover { background: #4f46e5; }',
    '.pip-btn.jp-saved { background: #059669; }',
    '.pip-card-mean { color: #e2e8f0; line-height: 1.4; }',
  ].join('\n');

  // —— 11. 安全发送扩展消息工具 ——
  function sendRuntimeMsg(payload) {
    try {
      if (global && global.chrome && global.chrome.runtime && typeof global.chrome.runtime.sendMessage === 'function') {
        const p = global.chrome.runtime.sendMessage(payload);
        if (p && typeof p.catch === 'function') return p.catch(function () { return null; });
        return Promise.resolve(p);
      }
    } catch (_) {}
    return Promise.resolve(null);
  }

  // —— 12. Twitch *.ext-twitch.tv 子帧轻量无头采集器 ——
  let subframeObserver = null;
  let subframePrevLines = [];
  let subframeTimer = null;

  function startTwitchSubframeCollector(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || !d.body || subframeObserver) return false;
    if (typeof MutationObserver !== 'function') return false;

    const collectSubframeLines = function () {
      const sels = ['[aria-live]', '[class*="caption" i]', '[class*="subtitle" i]', '[id*="caption" i]', '[id*="subtitle" i]'];
      const lines = [];
      for (let i = 0; i < sels.length; i++) {
        let els = [];
        try { els = d.querySelectorAll(sels[i]); } catch (_) { els = []; }
        for (let k = 0; k < els.length; k++) {
          const t = cleanLiveLine(els[k].textContent || '');
          if (t && t.length <= 240 && looksJapaneseText(t) && lines.indexOf(t) < 0) {
            lines.push(t);
          }
        }
        if (lines.length) break;
      }
      if (!lines.length && d.body) {
        const bodyText = cleanLiveLine(d.body.textContent || '');
        if (bodyText && bodyText.length <= 240 && looksJapaneseText(bodyText)) {
          lines.push(bodyText);
        }
      }
      return lines;
    };

    const flushSubframe = function () {
      subframeTimer = null;
      const lines = collectSubframeLines();
      const diff = diffRollupCaptionLines(subframePrevLines, lines);
      if (!diff.hasChange) return;
      subframePrevLines = lines;
      const now = Date.now();
      for (let i = 0; i < diff.finalizedLines.length; i++) {
        const fin = diff.finalizedLines[i];
        const chk = filterHallucinationText(fin, {});
        if (!chk.allowed) continue;
        sendRuntimeMsg({
          type: 'LIVE_CUE_INGEST',
          cue: {
            id: 'twext_' + now + '_' + i,
            text: chk.text,
            isFinal: true,
            timestamp: now,
            source: 'twitch-ext',
            platform: 'twitch',
          },
        });
      }
      if (diff.activeText) {
        const chk2 = filterHallucinationText(diff.activeText, {});
        if (chk2.allowed) {
          sendRuntimeMsg({
            type: 'LIVE_CUE_INGEST',
            cue: {
              id: 'twext_live',
              text: chk2.text,
              isFinal: false,
              timestamp: now,
              source: 'twitch-ext',
              platform: 'twitch',
            },
          });
        }
      }
    };

    subframeObserver = new MutationObserver(function () {
      if (subframeTimer) clearTimeout(subframeTimer);
      subframeTimer = setTimeout(flushSubframe, 110);
    });
    try {
      subframeObserver.observe(d.body, { childList: true, subtree: true, characterData: true });
      return true;
    } catch (_) {
      subframeObserver = null;
      return false;
    }
  }

  // —— 13. 顶层主帧直播字幕控制器（YouTube Live + Twitch 主帧 + ASR + Document PiP）——
  const liveState = {
    active: false,
    bilingualOn: true,
    fontSizePx: 19,
    bgOpacity: 0.78,
    posLeftPct: null,
    posBottomPct: null,
    prefsLoaded: false,
    zhPending: false,
    platform: 'youtube',
    onWordLookup: null,
    isBubbleOpen: null,
    hostEl: null,
    shadowRoot: null,
    wrapEl: null,
    freezeBadgeEl: null,
    srcTagEl: null,
    bilingualBtnEl: null,
    pipBtnEl: null,
    prevLineEl: null,
    activeLineEl: null,
    zhLineEl: null,
    activeTokens: [],
    prevLineText: '',
    activeLineText: '',
    zhText: '',
    sourceLabel: 'LIVE',
    lastCueMeta: null,
    rollupPrevLines: [],
    mo: null,
    moTarget: null,
    moTimer: null,
    onFullscreenChange: null,
    nativeHiddenEls: [],
    chatWiredDoc: null,
    msgListenerWired: false,
    pipWin: null,
    pipEls: null,
    freezeQueue: createHoverFreezeQueue(),
    throttler: null,
    cueSeq: 0,
  };

  function loadLiveOverlayPrefs() {
    if (liveState.prefsLoaded) return Promise.resolve();
    liveState.prefsLoaded = true;
    try {
      if (global && global.chrome && global.chrome.storage && global.chrome.storage.local &&
          typeof global.chrome.storage.local.get === 'function') {
        return Promise.resolve(global.chrome.storage.local.get(LIVE_OVERLAY_PREFS_KEY)).then(function (bag) {
          const p = bag && bag[LIVE_OVERLAY_PREFS_KEY];
          if (p && typeof p === 'object') {
            if (typeof p.bilingualOn === 'boolean') liveState.bilingualOn = p.bilingualOn;
            if (isFinite(Number(p.fontSizePx))) liveState.fontSizePx = Math.max(14, Math.min(34, Number(p.fontSizePx)));
            if (isFinite(Number(p.bgOpacity))) liveState.bgOpacity = Math.max(0.25, Math.min(0.95, Number(p.bgOpacity)));
            if (isFinite(Number(p.posLeftPct))) liveState.posLeftPct = Math.max(10, Math.min(90, Number(p.posLeftPct)));
            if (isFinite(Number(p.posBottomPct))) liveState.posBottomPct = Math.max(3, Math.min(85, Number(p.posBottomPct)));
          }
          applyLiveVisualPrefs();
        }).catch(function () {});
      }
    } catch (_) {}
    return Promise.resolve();
  }

  function saveLiveOverlayPrefs() {
    try {
      if (global && global.chrome && global.chrome.storage && global.chrome.storage.local &&
          typeof global.chrome.storage.local.set === 'function') {
        const bag = {};
        bag[LIVE_OVERLAY_PREFS_KEY] = {
          bilingualOn: liveState.bilingualOn,
          fontSizePx: liveState.fontSizePx,
          bgOpacity: liveState.bgOpacity,
          posLeftPct: liveState.posLeftPct,
          posBottomPct: liveState.posBottomPct,
        };
        const p = global.chrome.storage.local.set(bag);
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
    } catch (_) {}
  }

  function applyLiveVisualPrefs() {
    if (liveState.wrapEl) {
      try {
        liveState.wrapEl.style.setProperty('--jp-live-font', liveState.fontSizePx + 'px');
        liveState.wrapEl.style.setProperty('--jp-live-bg-alpha', String(liveState.bgOpacity));
        if (liveState.posLeftPct != null) liveState.wrapEl.style.left = liveState.posLeftPct + '%';
        if (liveState.posBottomPct != null) liveState.wrapEl.style.bottom = liveState.posBottomPct + '%';
      } catch (_) {}
    }
    if (liveState.bilingualBtnEl && liveState.bilingualBtnEl.classList) {
      liveState.bilingualBtnEl.classList.toggle('jp-on', liveState.bilingualOn);
    }
    if (liveState.zhLineEl && liveState.zhLineEl.classList) {
      liveState.zhLineEl.classList.toggle('jp-zh-off', !liveState.bilingualOn);
      liveState.zhLineEl.classList.toggle('jp-pending', !!liveState.zhPending);
    }
    if (liveState.pipWin && !liveState.pipWin.closed && liveState.pipWin.document && liveState.pipWin.document.documentElement) {
      try {
        const pipFont = Math.max(13, Math.min(26, liveState.fontSizePx - 2));
        liveState.pipWin.document.documentElement.style.setProperty('--pip-font', pipFont + 'px');
      } catch (_) {}
    }
  }

  async function saveLiveSentenceCard(btnEl) {
    const text = liveState.activeLineText || liveState.prevLineText || '';
    if (!text) return { ok: false, error: 'EMPTY_LIVE_SENTENCE' };
    const zh = liveState.zhText || liveState.throttler.cache.get(text) || '';
    const href = typeof location !== 'undefined' ? location.href : '';
    const title = typeof document !== 'undefined' ? document.title : '';
    const sec = getCurrentVideoTime();
    const plat = liveState.platform || 'youtube';
    const tag = plat === 'twitch' ? '#Twitch' : '#YouTube';

    let audioWavBase64 = '';
    let durationMs = (liveState.lastCueMeta && Number(liveState.lastCueMeta.durationMs)) || 4200;
    try {
      const cueMeta = liveState.lastCueMeta;
      const ring = await sendRuntimeMsg({
        type: 'LIVE_RING_SLICE_WAV',
        durationMs: durationMs,
        sampleStart: cueMeta ? (cueMeta.ringSampleStart != null ? cueMeta.ringSampleStart : cueMeta.sampleStart) : undefined,
        sampleEnd: cueMeta ? (cueMeta.ringSampleEnd != null ? cueMeta.ringSampleEnd : cueMeta.sampleEnd) : undefined,
      });
      if (ring && ring.ok && ring.dataUrl && ring.captureMode !== 'offscreen-synth-fallback') {
        audioWavBase64 = ring.base64 || String(ring.dataUrl).replace(/^data:audio\/[^;]+;base64,/i, '');
        durationMs = Number(ring.durationMs) || durationMs;
      }
    } catch (_) {}

    const entry = {
      word: text.slice(0, 60),
      kana: '',
      meaning: zh || '直播原句卡片',
      sentence: text,
      translation: zh,
      title: title,
      sourceTitle: title,
      url: href,
      sourceUrl: href,
      sourceType: plat + '-live',
      videoTime: sec,
      t: sec,
      type: 'sentence',
      tags: [tag, '直播句卡'],
    };

    const res = audioWavBase64
      ? await sendRuntimeMsg({ type: 'ADD_VOCAB_WITH_AUDIO', entry: entry, audioWavBase64: audioWavBase64, durationMs: durationMs })
      : await sendRuntimeMsg({ type: 'SAVE_WORD', entry: entry });

    if (btnEl) {
      const orig = btnEl.textContent;
      btnEl.textContent = (res && res.ok !== false) ? '✓ 已存句' : '存句失败';
      if (res && res.ok !== false && btnEl.classList) btnEl.classList.add('jp-saved');
      setTimeout(function () {
        btnEl.textContent = orig;
        if (btnEl.classList) btnEl.classList.remove('jp-saved');
      }, 1500);
    }
    return res || { ok: false };
  }

  liveState.throttler = createTranslationThrottler(650, async function (text) {
    if (!liveState.bilingualOn) return '';
    const res = await sendRuntimeMsg({ type: 'TRANSLATE_SENTENCE', text: text });
    return (res && res.text) ? String(res.text) : '';
  });

  function getPlayerContainer(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.querySelector !== 'function') return null;
    if (d.fullscreenElement && d.fullscreenElement.nodeType === 1) return d.fullscreenElement;
    return (
      d.querySelector('.html5-video-player') ||
      d.querySelector('[data-a-target="video-player"] .video-player__container') ||
      d.querySelector('[data-a-target="video-player"]') ||
      d.querySelector('.video-player__container') ||
      (d.querySelector('video') && d.querySelector('video').parentElement) ||
      null
    );
  }

  function hideNativeCaptionContainer(el) {
    if (!el || el.__jptNativeDimmed) return;
    try {
      el.__jptNativeDimmed = true;
      el.__jptPrevOpacity = el.style ? el.style.opacity : '';
      el.__jptPrevPE = el.style ? el.style.pointerEvents : '';
      if (el.style && typeof el.style.setProperty === 'function') {
        el.style.setProperty('opacity', '0.01', 'important');
        el.style.setProperty('pointer-events', 'none', 'important');
      } else if (el.style) {
        el.style.opacity = '0.01';
        el.style.pointerEvents = 'none';
      }
      liveState.nativeHiddenEls.push(el);
    } catch (_) {}
  }

  function restoreNativeCaptionContainers() {
    for (let i = 0; i < liveState.nativeHiddenEls.length; i++) {
      const el = liveState.nativeHiddenEls[i];
      if (!el) continue;
      try {
        el.__jptNativeDimmed = false;
        if (el.style && typeof el.style.removeProperty === 'function') {
          el.style.removeProperty('opacity');
          el.style.removeProperty('pointer-events');
        }
        if (el.style && el.__jptPrevOpacity) el.style.opacity = el.__jptPrevOpacity;
        if (el.style && el.__jptPrevPE) el.style.pointerEvents = el.__jptPrevPE;
      } catch (_) {}
    }
    liveState.nativeHiddenEls.length = 0;
  }

  // 安全 DOM 构建（零 innerHTML，完全兼容 YouTube Trusted Types）
  function buildTokenSpan(doc, tok) {
    const span = doc.createElement('span');
    const surf = tokenKeyOf(tok);
    if (tok && tok.isWord !== false && looksJapaneseText(surf)) {
      span.className = 'jp-live-tok' + (tok.isSaved ? ' jp-live-vocab' : '');
      span.setAttribute('data-word', String(tok.lemma || surf));
      span.setAttribute('data-surface', surf);
      if (tok.reading) span.setAttribute('data-reading', String(tok.reading));
    } else {
      span.className = 'jp-live-plain';
    }
    span.textContent = surf;
    return span;
  }

  // 增量更新行内词块（复用旧词块 DOM 节点，仅追加/替换尾部差异）
  function renderTokensIncremental(doc, lineEl, oldTokens, newTokens) {
    if (!lineEl || !doc) return [];
    const diff = diffTokensLcs(oldTokens, newTokens);
    const kids = lineEl.childNodes ? Array.prototype.slice.call(lineEl.childNodes) : (lineEl.children ? Array.prototype.slice.call(lineEl.children) : []);
    if (kids.length !== oldTokens.length) {
      // 首次或外部失步时安全重建子节点
      while (lineEl.firstChild) lineEl.removeChild(lineEl.firstChild);
      for (let i = 0; i < newTokens.length; i++) {
        lineEl.appendChild(buildTokenSpan(doc, newTokens[i]));
      }
      return newTokens.slice();
    }
    // 仅移除中间变动段 [removeStart, removeStart + removeCount)
    for (let r = 0; r < diff.removeCount; r++) {
      const target = lineEl.childNodes[diff.removeStart];
      if (target) lineEl.removeChild(target);
    }
    // 在 suffix 锚点前插入新增词块，保持前后已渲染节点不动
    const refNode = diff.keepSuffix > 0
      ? lineEl.childNodes[lineEl.childNodes.length - diff.keepSuffix] || null
      : null;
    for (let k = 0; k < diff.insertTokens.length; k++) {
      const sp = buildTokenSpan(doc, diff.insertTokens[k]);
      if (refNode && typeof lineEl.insertBefore === 'function') {
        lineEl.insertBefore(sp, refNode);
      } else {
        lineEl.appendChild(sp);
      }
    }
    return newTokens.slice();
  }

  function syncFreezeUi() {
    const frozen = liveState.freezeQueue.isFrozen();
    const badge = liveState.freezeQueue.badgeText();
    if (liveState.wrapEl && liveState.wrapEl.classList) {
      liveState.wrapEl.classList.toggle('jp-frozen', frozen);
    }
    if (liveState.freezeBadgeEl) {
      liveState.freezeBadgeEl.textContent = badge;
    }
    if (liveState.pipEls && liveState.pipEls.freezeEl) {
      liveState.pipEls.freezeEl.textContent = badge;
    }
  }

  function ensureOverlayMounted(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return false;
    const player = getPlayerContainer(d);
    if (!player) return false;

    if (liveState.hostEl && liveState.hostEl.parentNode === player && liveState.shadowRoot) {
      return true;
    }
    if (liveState.hostEl && liveState.hostEl.remove) {
      try { liveState.hostEl.remove(); } catch (_) {}
    }

    const host = d.createElement('div');
    host.setAttribute('data-jpt-live-host', '1');
    host.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:60;pointer-events:none;overflow:visible;';
    const shadow = host.attachShadow({ mode: 'closed' });

    const styleEl = d.createElement('style');
    styleEl.textContent = LIVE_OVERLAY_CSS;
    shadow.appendChild(styleEl);

    const wrap = d.createElement('div');
    wrap.className = 'jp-live-wrap jp-hidden';

    // 顶部控制条（拖拽柄 + 状态微标 + 译文开关 + 字号/透明度 + 一键存句 + 🗗 置顶小窗）
    const bar = d.createElement('div');
    bar.className = 'jp-live-bar';
    attachLiveEventShield(bar);

    const dragHandle = d.createElement('span');
    dragHandle.className = 'jp-live-drag';
    dragHandle.textContent = '⋮⋮';
    dragHandle.title = '拖动直播字幕位置';
    bar.appendChild(dragHandle);

    const srcTag = d.createElement('span');
    srcTag.className = 'jp-live-src-tag';
    srcTag.textContent = liveState.sourceLabel || 'LIVE';
    bar.appendChild(srcTag);

    const freezeBadge = d.createElement('span');
    freezeBadge.className = 'jp-live-freeze-badge';
    freezeBadge.textContent = '';
    bar.appendChild(freezeBadge);

    const biBtn = d.createElement('button');
    biBtn.type = 'button';
    biBtn.className = 'jp-live-ctrl-btn' + (liveState.bilingualOn ? ' jp-on' : '');
    biBtn.textContent = '译';
    biBtn.title = '切换直播中文字幕（650ms 防抖节流）';
    biBtn.addEventListener('click', function () {
      liveState.bilingualOn = !liveState.bilingualOn;
      applyLiveVisualPrefs();
      saveLiveOverlayPrefs();
      if (!liveState.bilingualOn && liveState.zhLineEl) {
        liveState.zhLineEl.textContent = '';
      } else if (liveState.bilingualOn && liveState.activeLineText) {
        liveState.throttler.schedule(liveState.activeLineText, true, onTranslationReady);
      }
      syncPipDom();
    });
    bar.appendChild(biBtn);

    const saveBtn = d.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'jp-live-ctrl-btn';
    saveBtn.textContent = '★ 存句';
    saveBtn.title = '一键收藏当前直播句卡（自动回溯 30s 环形原声）';
    saveBtn.addEventListener('click', function () {
      saveLiveSentenceCard(saveBtn).catch(function () {});
    });
    bar.appendChild(saveBtn);

    const fontDown = d.createElement('button');
    fontDown.type = 'button';
    fontDown.className = 'jp-live-ctrl-btn';
    fontDown.textContent = 'A-';
    fontDown.title = '缩小字幕';
    fontDown.addEventListener('click', function () {
      liveState.fontSizePx = Math.max(14, liveState.fontSizePx - 2);
      applyLiveVisualPrefs();
      saveLiveOverlayPrefs();
    });
    bar.appendChild(fontDown);

    const fontUp = d.createElement('button');
    fontUp.type = 'button';
    fontUp.className = 'jp-live-ctrl-btn';
    fontUp.textContent = 'A+';
    fontUp.title = '放大字幕';
    fontUp.addEventListener('click', function () {
      liveState.fontSizePx = Math.min(34, liveState.fontSizePx + 2);
      applyLiveVisualPrefs();
      saveLiveOverlayPrefs();
    });
    bar.appendChild(fontUp);

    const opacityBtn = d.createElement('button');
    opacityBtn.type = 'button';
    opacityBtn.className = 'jp-live-ctrl-btn';
    opacityBtn.textContent = '◐';
    opacityBtn.title = '切换字幕背景不透明度';
    opacityBtn.addEventListener('click', function () {
      const levels = [0.55, 0.78, 0.92];
      const idx = levels.findIndex(function (v) { return Math.abs(v - liveState.bgOpacity) < 0.08; });
      liveState.bgOpacity = levels[(idx + 1) % levels.length];
      applyLiveVisualPrefs();
      saveLiveOverlayPrefs();
    });
    bar.appendChild(opacityBtn);

    const pipBtn = d.createElement('button');
    pipBtn.type = 'button';
    pipBtn.className = 'jp-live-ctrl-btn jp-live-pip-btn';
    pipBtn.textContent = '🗗 置顶小窗';
    pipBtn.title = '打开始终置顶的独立可点词字幕小窗（Document Picture-in-Picture）';
    pipBtn.addEventListener('click', function () {
      openDocumentPipWindow().catch(function () {});
    });
    bar.appendChild(pipBtn);

    // 拖拽移动直播字幕位置并持久化
    dragHandle.addEventListener('mousedown', function (e) {
      if (!e || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const pr = player.getBoundingClientRect();
      if (!pr || !pr.width || !pr.height) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const curLeft = liveState.posLeftPct != null ? liveState.posLeftPct : 50;
      const curBottom = liveState.posBottomPct != null ? liveState.posBottomPct : 11;
      const onMove = function (ev) {
        const dx = ((ev.clientX - startX) / pr.width) * 100;
        const dy = ((startY - ev.clientY) / pr.height) * 100;
        liveState.posLeftPct = Math.max(10, Math.min(90, Math.round((curLeft + dx) * 10) / 10));
        liveState.posBottomPct = Math.max(3, Math.min(85, Math.round((curBottom + dy) * 10) / 10));
        applyLiveVisualPrefs();
      };
      const onUp = function () {
        try {
          if (typeof window !== 'undefined') {
            window.removeEventListener('mousemove', onMove, true);
            window.removeEventListener('mouseup', onUp, true);
          }
        } catch (_) {}
        saveLiveOverlayPrefs();
      };
      if (typeof window !== 'undefined') {
        window.addEventListener('mousemove', onMove, true);
        window.addEventListener('mouseup', onUp, true);
      }
    });

    // 字幕主盒（绑定悬停冻结 + 防误暂停冒泡屏障）
    const box = d.createElement('div');
    box.className = 'jp-live-box';
    attachLiveEventShield(box);

    const prevLine = d.createElement('p');
    prevLine.className = 'jp-live-prev-line';
    const activeLine = d.createElement('p');
    activeLine.className = 'jp-live-active-line';
    const zhLine = d.createElement('p');
    zhLine.className = 'jp-live-zh' + (liveState.bilingualOn ? '' : ' jp-zh-off');

    box.appendChild(prevLine);
    box.appendChild(activeLine);
    box.appendChild(zhLine);

    // 悬停冻结交互
    const onEnter = function () {
      liveState.freezeQueue.freeze('hover');
      syncFreezeUi();
    };
    const onLeave = function () {
      const bubbleOpen = typeof liveState.isBubbleOpen === 'function' && liveState.isBubbleOpen();
      if (!bubbleOpen) liveState.freezeQueue.unfreeze('bubble');
      const res = liveState.freezeQueue.unfreeze('hover');
      syncFreezeUi();
      if (res.unfrozen && res.latest) {
        applySnapshotToDom(res.latest);
      }
    };
    wrap.addEventListener('mouseenter', onEnter);
    wrap.addEventListener('mouseleave', onLeave);

    // 点击词块查词（精准区分点击在 prevLine 还是 activeLine，避免附带错误例句）
    box.addEventListener('click', function (e) {
      const t = e && e.target;
      if (!t || !t.classList || !t.classList.contains('jp-live-tok')) return;
      const word = String(t.getAttribute('data-surface') || t.getAttribute('data-word') || t.textContent || '').trim();
      if (!word || !looksJapaneseText(word)) return;
      const rect = typeof t.getBoundingClientRect === 'function'
        ? t.getBoundingClientRect()
        : { left: 200, top: 200, right: 240, bottom: 224, width: 40, height: 24 };
      liveState.freezeQueue.freeze('bubble');
      syncFreezeUi();
      const fromPrev = !!(liveState.prevLineEl && typeof liveState.prevLineEl.contains === 'function' && liveState.prevLineEl.contains(t));
      const ctxSent = fromPrev
        ? (liveState.prevLineText || liveState.activeLineText || word)
        : (liveState.activeLineText || liveState.prevLineText || word);
      triggerWordLookup({
        word: word,
        lemma: String(t.getAttribute('data-word') || word),
        sentence: ctxSent,
        rect: rect,
        cue: liveState.lastCueMeta,
      });
    });

    wrap.appendChild(bar);
    wrap.appendChild(box);
    shadow.appendChild(wrap);
    player.appendChild(host);

    liveState.hostEl = host;
    liveState.shadowRoot = shadow;
    liveState.wrapEl = wrap;
    liveState.freezeBadgeEl = freezeBadge;
    liveState.srcTagEl = srcTag;
    liveState.bilingualBtnEl = biBtn;
    liveState.pipBtnEl = pipBtn;
    liveState.prevLineEl = prevLine;
    liveState.activeLineEl = activeLine;
    liveState.zhLineEl = zhLine;
    applyLiveVisualPrefs();
    return true;
  }

  function triggerWordLookup(detail) {
    if (typeof liveState.onWordLookup === 'function') {
      try { liveState.onWordLookup(detail); return; } catch (_) {}
    }
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('jpt:live-lookup', { detail: detail }));
      }
    } catch (_) {}
  }

  function renderTokensSimple(doc, container, tokens) {
    if (!container || !doc) return;
    while (container.firstChild) container.removeChild(container.firstChild);
    for (let i = 0; i < tokens.length; i++) {
      container.appendChild(buildTokenSpan(doc, tokens[i]));
    }
  }

  function syncPipDom() {
    const p = liveState.pipEls;
    const w = liveState.pipWin;
    if (!p || !w || w.closed) return;
    const pd = w.document;
    p.prevEl.textContent = liveState.prevLineText || '';
    p.prevTokens = renderTokensIncremental(pd, p.activeEl, p.prevTokens || [], liveState.activeTokens);
    p.zhEl.textContent = liveState.bilingualOn ? (liveState.zhText || '') : '';
    if (p.zhEl.classList) p.zhEl.classList.toggle('jp-pending', !!liveState.zhPending);
  }

  function applySnapshotToDom(snap) {
    if (!snap) return;
    const d = typeof document !== 'undefined' ? document : null;
    if (!d) return;
    ensureOverlayMounted(d);
    if (!liveState.wrapEl) return;

    liveState.sourceLabel = snap.sourceLabel || liveState.sourceLabel || 'LIVE';
    if (liveState.srcTagEl) liveState.srcTagEl.textContent = liveState.sourceLabel;
    if (snap.cueMeta) liveState.lastCueMeta = snap.cueMeta;

    if (!snap.activeText && !snap.prevText) {
      liveState.wrapEl.classList.add('jp-hidden');
      return;
    }
    liveState.wrapEl.classList.remove('jp-hidden');

    if (snap.prevText !== undefined && snap.prevText !== liveState.prevLineText) {
      liveState.prevLineText = snap.prevText;
      if (liveState.prevLineEl) {
        renderTokensSimple(d, liveState.prevLineEl, tokenizeLiveText(snap.prevText));
      }
    }

    if (snap.activeText !== undefined) {
      const nextTokens = Array.isArray(snap.tokens) && snap.tokens.length
        ? snap.tokens
        : tokenizeLiveText(snap.activeText);
      liveState.activeLineText = snap.activeText;
      if (liveState.activeLineEl) {
        liveState.activeTokens = renderTokensIncremental(d, liveState.activeLineEl, liveState.activeTokens, nextTokens);
      } else {
        liveState.activeTokens = nextTokens;
      }
    }

    if (snap.zhPending !== undefined) liveState.zhPending = Boolean(snap.zhPending);
    if (snap.zhText !== undefined) {
      if (snap.zhText || !liveState.zhPending) {
        liveState.zhText = snap.zhText;
      }
      if (liveState.zhLineEl) {
        liveState.zhLineEl.textContent = liveState.bilingualOn ? liveState.zhText : '';
        if (liveState.zhLineEl.classList) {
          liveState.zhLineEl.classList.toggle('jp-pending', !!liveState.zhPending);
          liveState.zhLineEl.classList.toggle('jp-zh-off', !liveState.bilingualOn);
        }
      }
    }
    syncPipDom();
  }

  function onTranslationReady(srcText, zh) {
    if (!textsSimilarPrefix(srcText, liveState.activeLineText) &&
        !textsSimilarPrefix(srcText, liveState.prevLineText)) {
      return;
    }
    liveState.zhText = zh;
    liveState.zhPending = false;
    if (!liveState.freezeQueue.isFrozen()) {
      if (liveState.zhLineEl) {
        liveState.zhLineEl.textContent = liveState.bilingualOn ? zh : '';
        if (liveState.zhLineEl.classList) liveState.zhLineEl.classList.remove('jp-pending');
      }
      syncPipDom();
    }
  }

  function getCurrentVideoTime(doc) {
    try {
      const d = doc || (typeof document !== 'undefined' ? document : null);
      const v = d && d.querySelector ? d.querySelector('video') : null;
      return v && isFinite(Number(v.currentTime)) ? Math.floor(Number(v.currentTime)) : null;
    } catch (_) {
      return null;
    }
  }

  function emitFinalizedCue(text, source, platform, extraMeta) {
    const chk = filterHallucinationText(text, extraMeta);
    if (!chk.allowed) return;
    const id = 'cue_' + Date.now() + '_' + (++liveState.cueSeq);
    const zhCached = liveState.throttler.cache.get(chk.text) || '';
    const cue = Object.assign({
      id: id,
      text: chk.text,
      zh: zhCached,
      isFinal: true,
      timestamp: Date.now(),
      videoTime: getCurrentVideoTime(),
      source: source || 'dom-rollup',
      platform: platform || 'youtube',
    }, extraMeta || {});
    sendRuntimeMsg({ type: 'LIVE_CUE_INGEST', cue: cue });
  }

  // 处理来自播放器原生字幕（YouTube Roll-up / Twitch 原生 CC）的新帧
  function ingestDomCaptionLines(lines, sourceLabel, platform) {
    const diff = diffRollupCaptionLines(liveState.rollupPrevLines, lines);
    if (!diff.hasChange) return diff;
    liveState.rollupPrevLines = diff.activeLines.slice();

    for (let i = 0; i < diff.finalizedLines.length; i++) {
      emitFinalizedCue(diff.finalizedLines[i], 'dom-cc', platform);
    }

    const prevText = diff.activeLines.length >= 2
      ? diff.activeLines[diff.activeLines.length - 2]
      : (diff.finalizedLines.length ? diff.finalizedLines[diff.finalizedLines.length - 1] : liveState.prevLineText);

    const hasLineBreak = diff.finalizedLines.length > 0;
    const cachedZh = diff.activeText ? (liveState.throttler.cache.get(diff.activeText) || '') : '';
    if (diff.activeText && liveState.bilingualOn && !cachedZh) {
      liveState.throttler.schedule(diff.activeText, hasLineBreak, onTranslationReady);
    }

    // 无缓存译文时保留上一条译文并置 zhPending=true 轻微变淡，彻底消除换行高度跳动与闪烁
    const snap = {
      prevText: prevText || '',
      activeText: diff.activeText || '',
      sourceLabel: sourceLabel || 'LIVE CC',
      zhText: cachedZh || liveState.zhText || '',
      zhPending: Boolean(diff.activeText && !cachedZh),
    };

    if (liveState.freezeQueue.isFrozen()) {
      liveState.freezeQueue.push(snap);
      syncFreezeUi();
    } else {
      applySnapshotToDom(snap);
    }
    return diff;
  }

  // 处理来自 SW 的外部实时字幕（Twitch 扩展子帧 LIVE_CUE_RELAY / Offscreen 双引擎 ASR）
  function ingestExternalCue(cue) {
    if (!cue || typeof cue !== 'object') return false;
    const chk = filterHallucinationText(cue.text, cue);
    if (!chk.allowed) return false;
    const isFinal = cue.isFinal !== false;
    const srcLabel = cue.source === 'twitch-ext' ? 'EXT CC'
      : (cue.engine === 'local-mlx' ? 'MLX ASR' : (cue.engine === 'browser-soda' ? 'SODA ASR' : 'LIVE ASR'));
    const tokens = Array.isArray(cue.tokens) && cue.tokens.length
      ? cue.tokens.map(function (t) {
          const surf = String(t.surface || t.w || t.word || '');
          return {
            surface: surf,
            lemma: String(t.lemma || t.base || surf),
            reading: String(t.reading || t.kana || ''),
            isWord: looksJapaneseText(surf),
            isSaved: !!(t.isSaved || t.inVocab),
          };
        })
      : tokenizeLiveText(chk.text);

    const prevNext = isFinal && liveState.activeLineText && liveState.activeLineText !== chk.text
      ? liveState.activeLineText
      : liveState.prevLineText;

    const resolvedZh = String(cue.zh || cue.translation || liveState.throttler.cache.get(chk.text) || '');
    if (liveState.bilingualOn) {
      if (resolvedZh) {
        liveState.throttler.cache.set(chk.text, resolvedZh);
      } else {
        liveState.throttler.schedule(chk.text, isFinal, onTranslationReady);
      }
    }

    const snap = {
      prevText: prevNext || '',
      activeText: chk.text,
      tokens: tokens,
      sourceLabel: srcLabel,
      zhText: resolvedZh || liveState.zhText || '',
      zhPending: !resolvedZh,
      cueMeta: {
        id: cue.id || '',
        ringSampleStart: cue.ringSampleStart != null ? cue.ringSampleStart : cue.sampleStart,
        ringSampleEnd: cue.ringSampleEnd != null ? cue.ringSampleEnd : cue.sampleEnd,
        durationMs: cue.durationMs,
        source: cue.source || 'asr',
      },
    };

    if (liveState.freezeQueue.isFrozen()) {
      liveState.freezeQueue.push(snap);
      syncFreezeUi();
    } else {
      applySnapshotToDom(snap);
    }
    return true;
  }

  // —— 14. Document Picture-in-Picture 独立置顶字幕小窗（520×185）——
  async function openDocumentPipWindow(winOverride) {
    const w = winOverride || (typeof window !== 'undefined' ? window : null);
    if (!w || !w.documentPictureInPicture || typeof w.documentPictureInPicture.requestWindow !== 'function') {
      return { ok: false, reason: 'UNSUPPORTED' };
    }
    if (liveState.pipWin && !liveState.pipWin.closed) {
      try { liveState.pipWin.focus(); } catch (_) {}
      return { ok: true, reused: true, window: liveState.pipWin };
    }

    // 严格遵守规范：仅请求 520×185 置顶小窗，绝不在 PiP 内调用 requestFullscreen
    const pipWin = await w.documentPictureInPicture.requestWindow({ width: 520, height: 185 });
    const pd = pipWin.document;

    const style = pd.createElement('style');
    style.textContent = PIP_WINDOW_CSS;
    if (pd.head) pd.head.appendChild(style);

    const root = pd.createElement('div');
    root.className = 'pip-root';

    const topRow = pd.createElement('div');
    topRow.className = 'pip-top';
    const titleSpan = pd.createElement('span');
    titleSpan.textContent = '🗗 直播置顶字幕（点词即查 · 悬停定格）';
    const topRight = pd.createElement('div');
    topRight.className = 'pip-top-actions';
    const freezeSpan = pd.createElement('span');
    freezeSpan.className = 'pip-freeze';
    const pipSaveSentBtn = pd.createElement('button');
    pipSaveSentBtn.type = 'button';
    pipSaveSentBtn.className = 'pip-btn';
    pipSaveSentBtn.textContent = '★ 存句';
    pipSaveSentBtn.addEventListener('click', function () {
      saveLiveSentenceCard(pipSaveSentBtn).catch(function () {});
    });
    topRight.appendChild(freezeSpan);
    topRight.appendChild(pipSaveSentBtn);
    topRow.appendChild(titleSpan);
    topRow.appendChild(topRight);

    const mainArea = pd.createElement('div');
    mainArea.className = 'pip-main';
    const prevEl = pd.createElement('div');
    prevEl.className = 'pip-prev';
    const activeEl = pd.createElement('div');
    activeEl.className = 'pip-active';
    const zhEl = pd.createElement('div');
    zhEl.className = 'pip-zh';
    mainArea.appendChild(prevEl);
    mainArea.appendChild(activeEl);
    mainArea.appendChild(zhEl);

    // 内置迷你词典卡（在置顶小窗内直接查词、收藏、标熟词，无需切回主窗口）
    const card = pd.createElement('div');
    card.className = 'pip-card';
    const cardHead = pd.createElement('div');
    cardHead.className = 'pip-card-head';
    const wordWrap = pd.createElement('div');
    const cardWord = pd.createElement('span');
    cardWord.className = 'pip-card-word';
    const cardKana = pd.createElement('span');
    cardKana.className = 'pip-card-kana';
    wordWrap.appendChild(cardWord);
    wordWrap.appendChild(cardKana);

    const btns = pd.createElement('div');
    btns.className = 'pip-card-btns';
    const saveBtn = pd.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'pip-btn';
    saveBtn.textContent = '★ 收藏';
    const knownBtn = pd.createElement('button');
    knownBtn.type = 'button';
    knownBtn.className = 'pip-btn';
    knownBtn.textContent = '✓ 我认识';
    const closeBtn = pd.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'pip-btn';
    closeBtn.textContent = '✕';
    btns.appendChild(saveBtn);
    btns.appendChild(knownBtn);
    btns.appendChild(closeBtn);
    cardHead.appendChild(wordWrap);
    cardHead.appendChild(btns);

    const cardMean = pd.createElement('div');
    cardMean.className = 'pip-card-mean';
    card.appendChild(cardHead);
    card.appendChild(cardMean);

    let pipSelected = null;

    closeBtn.addEventListener('click', function () {
      card.classList.remove('is-open');
      pipSelected = null;
      const res = liveState.freezeQueue.unfreeze('pip-card');
      syncFreezeUi();
      if (res.unfrozen && res.latest) applySnapshotToDom(res.latest);
    });

    saveBtn.addEventListener('click', async function () {
      if (!pipSelected) return;
      const href = typeof location !== 'undefined' ? location.href : '';
      const title = typeof document !== 'undefined' ? document.title : '';
      const sec = getCurrentVideoTime();
      const plat = liveState.platform || 'youtube';
      const r = await sendRuntimeMsg({
        type: 'SAVE_WORD',
        entry: {
          word: pipSelected.word,
          kana: pipSelected.kana || '',
          pitch: pipSelected.pitch || '',
          jlpt: pipSelected.jlpt || '',
          meaning: pipSelected.meaning || '',
          sentence: pipSelected.sentence || '',
          url: href,
          sourceUrl: href,
          title: title,
          sourceTitle: title,
          sourceType: plat + '-live',
          videoTime: sec,
          t: sec,
          tags: [plat === 'twitch' ? '#Twitch' : '#YouTube', '置顶小窗'],
          type: 'word',
        },
      });
      saveBtn.textContent = (r && r.ok !== false) ? '★ 已藏' : '失败';
    });

    knownBtn.addEventListener('click', async function () {
      if (!pipSelected) return;
      const r = await sendRuntimeMsg({
        type: 'BUBBLE_MARK_KNOWN',
        word: pipSelected.lemma || pipSelected.word,
        known: true,
      });
      knownBtn.textContent = (r && r.ok) ? '✓ 已标熟词' : '✓ 已记录';
    });

    root.addEventListener('mouseenter', function () {
      liveState.freezeQueue.freeze('pip-hover');
      syncFreezeUi();
    });
    root.addEventListener('mouseleave', function () {
      if (!card.classList.contains('is-open')) liveState.freezeQueue.unfreeze('pip-card');
      const res = liveState.freezeQueue.unfreeze('pip-hover');
      syncFreezeUi();
      if (res.unfrozen && res.latest) applySnapshotToDom(res.latest);
    });

    mainArea.addEventListener('click', async function (e) {
      const t = e && e.target;
      if (!t || !t.classList || !t.classList.contains('jp-live-tok')) return;
      const wText = String(t.getAttribute('data-surface') || t.getAttribute('data-word') || t.textContent || '').trim();
      if (!wText || !looksJapaneseText(wText)) return;
      liveState.freezeQueue.freeze('pip-card');
      syncFreezeUi();
      const sent = liveState.activeLineText || liveState.prevLineText || wText;
      cardWord.textContent = wText;
      cardKana.textContent = '查询中…';
      cardMean.textContent = '';
      saveBtn.textContent = '★ 收藏';
      knownBtn.textContent = '✓ 我认识';
      card.classList.add('is-open');

      const look = await sendRuntimeMsg({ type: 'LOOKUP', word: wText, sentence: sent });
      const kana = (look && look.kana) ? String(look.kana) : '';
      const mean = (look && look.meaning) ? String(look.meaning) : '未找到释义';
      const lemma = (look && look.lemma) ? String(look.lemma) : wText;
      const pitch = (look && look.pitch) ? String(look.pitch) : '';
      const jlpt = (look && look.jlpt) ? String(look.jlpt) : '';
      pipSelected = { word: wText, lemma: lemma, kana: kana, pitch: pitch, jlpt: jlpt, meaning: mean, sentence: sent };
      cardKana.textContent = kana ? ('【' + kana + (pitch ? ' · ' + pitch : '') + '】') : '';
      cardMean.textContent = mean;
    });

    root.appendChild(topRow);
    root.appendChild(mainArea);
    root.appendChild(card);
    if (pd.body) pd.body.appendChild(root);

    const syncPipScale = function () {
      try {
        const wPx = Number(pipWin.innerWidth) || 520;
        const scaled = Math.max(13, Math.min(24, Math.round((wPx / 520) * (liveState.fontSizePx - 2) * 10) / 10));
        if (pd.documentElement) pd.documentElement.style.setProperty('--pip-font', scaled + 'px');
      } catch (_) {}
    };
    syncPipScale();
    try { pipWin.addEventListener('resize', syncPipScale); } catch (_) {}

    pipWin.addEventListener('pagehide', function () {
      liveState.pipWin = null;
      liveState.pipEls = null;
      liveState.freezeQueue.unfreeze('pip-hover');
      liveState.freezeQueue.unfreeze('pip-card');
      syncFreezeUi();
    });

    liveState.pipWin = pipWin;
    liveState.pipEls = {
      prevEl: prevEl,
      activeEl: activeEl,
      zhEl: zhEl,
      freezeEl: freezeSpan,
      prevTokens: [],
    };
    syncPipDom();
    syncFreezeUi();
    return { ok: true, reused: false, window: pipWin };
  }

  // —— 15. 主帧 DOM 监听（YouTube Roll-up + Twitch 原生字幕 + Twitch 弹幕点词）——
  function scanNativeCaptionLines(doc, platform) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.querySelectorAll !== 'function') return [];
    if (platform === 'twitch') {
      const twWin = d.querySelector('[data-a-target="player-captions-container"]');
      if (!twWin) return [];
      const lines = String(twWin.textContent || '')
        .split('\n')
        .map(cleanLiveLine)
        .filter(function (s) { return s && looksJapaneseText(s); });
      if (lines.length) hideNativeCaptionContainer(twWin);
      return lines;
    }

    // YouTube 直播字幕窗口：按 .caption-visual-line 行级提取，兼容无 visual-line 时的 .ytp-caption-segment
    const ytWin = d.querySelector('.ytp-caption-window-container');
    if (!ytWin) return [];
    const vLines = ytWin.querySelectorAll('.caption-visual-line');
    const out = [];
    if (vLines && vLines.length) {
      for (let i = 0; i < vLines.length; i++) {
        const segs = vLines[i].querySelectorAll('.ytp-caption-segment');
        let s = '';
        if (segs && segs.length) {
          for (let k = 0; k < segs.length; k++) s += String(segs[k].textContent || '') + ' ';
        } else {
          s = String(vLines[i].textContent || '');
        }
        s = cleanLiveLine(s);
        if (s && looksJapaneseText(s)) out.push(s);
      }
    } else {
      const segs2 = ytWin.querySelectorAll('.ytp-caption-segment');
      for (let j = 0; j < segs2.length; j++) {
        const s2 = cleanLiveLine(segs2[j].textContent || '');
        if (s2 && looksJapaneseText(s2)) out.push(s2);
      }
    }
    if (out.length) hideNativeCaptionContainer(ytWin);
    return out;
  }

  // 精准定位鼠标点击坐标处的日文词（修复 Twitch 弹幕点击总是取出句首第一个词的问题）
  function extractWordAtClickPoint(el, clientX, clientY, doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    let text = '';
    let offset = -1;
    try {
      if (d && isFinite(Number(clientX)) && isFinite(Number(clientY))) {
        let node = null;
        if (typeof d.caretPositionFromPoint === 'function') {
          const cp = d.caretPositionFromPoint(clientX, clientY);
          if (cp && cp.offsetNode) { node = cp.offsetNode; offset = cp.offset; }
        } else if (typeof d.caretRangeFromPoint === 'function') {
          const cr = d.caretRangeFromPoint(clientX, clientY);
          if (cr && cr.startContainer) { node = cr.startContainer; offset = cr.startOffset; }
        }
        if (node && node.nodeType === 3 && (!el || (typeof el.contains === 'function' && el.contains(node)))) {
          text = String(node.nodeValue || '');
        }
      }
    } catch (_) {}
    if (!text) text = cleanLiveLine((el && el.textContent) || '');
    if (!text) return '';
    const toks = tokenizeLiveText(text);
    if (offset >= 0 && toks.length) {
      for (let i = 0; i < toks.length; i++) {
        const tk = toks[i];
        if (tk.start <= offset && offset < tk.end && tk.isWord) return tk.surface;
      }
      if (offset > 0) {
        for (let i = 0; i < toks.length; i++) {
          const tk = toks[i];
          if (tk.start <= offset - 1 && offset - 1 < tk.end && tk.isWord) return tk.surface;
        }
      }
    }
    const firstWord = toks.find(function (x) { return x.isWord; });
    return firstWord ? firstWord.surface : text.slice(0, 18);
  }

  function wireTwitchChatDelegation(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || liveState.chatWiredDoc === d || typeof d.addEventListener !== 'function') return;
    liveState.chatWiredDoc = d;

    d.addEventListener('click', function (e) {
      if (!liveState.active) return;
      const t = e && e.target;
      if (!t || typeof t.closest !== 'function') return;
      // 严禁拦截用户名、徽章或链接点击，防误触主播/观众资料卡
      if (t.closest(TWITCH_CHAT_EXCLUDE_SEL) || t.closest('a, button')) return;
      const chatLine = t.closest('[data-a-target="chat-line-message"]');
      if (!chatLine) return;
      const fullChat = extractTwitchChatText(chatLine);
      if (!fullChat || !looksJapaneseText(fullChat)) return;

      const picked = extractWordAtClickPoint(t, e.clientX, e.clientY, d) || fullChat.slice(0, 18);
      if (!picked || !looksJapaneseText(picked)) return;

      if (typeof e.stopPropagation === 'function') e.stopPropagation();
      const r = typeof t.getBoundingClientRect === 'function'
        ? t.getBoundingClientRect()
        : { left: e.clientX || 200, top: e.clientY || 200, right: (e.clientX || 200) + 24, bottom: (e.clientY || 200) + 24, width: 24, height: 24 };
      triggerWordLookup({
        word: picked,
        lemma: picked,
        sentence: fullChat,
        rect: r,
        source: 'twitch-chat',
      });
    }, true);
  }

  function wireSwLiveMessages() {
    if (liveState.msgListenerWired) return;
    try {
      if (!global || !global.chrome || !global.chrome.runtime || !global.chrome.runtime.onMessage) return;
      liveState.msgListenerWired = true;
      global.chrome.runtime.onMessage.addListener(function (msg) {
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'LIVE_CUE_RELAY' || msg.type === 'LIVE_CUE' || msg.type === 'LIVE_ASR_CUE') {
          const cue = msg.cue || msg;
          if (!liveState.active) {
            // Offscreen ASR 或子帧扩展主动推流时，主帧自动挂载可交互字幕轨
            liveState.active = true;
            ensureOverlayMounted();
          }
          ingestExternalCue(cue);
        } else if (msg.type === 'LIVE_OPEN_PIP') {
          openDocumentPipWindow().catch(function () {});
        }
      });
    } catch (_) {}
  }

  function start(options) {
    const opts = (options && typeof options === 'object') ? options : {};
    if (typeof opts.onWordLookup === 'function') liveState.onWordLookup = opts.onWordLookup;
    if (typeof opts.isBubbleOpen === 'function') liveState.isBubbleOpen = opts.isBubbleOpen;
    if (typeof opts.bilingualOn === 'boolean') liveState.bilingualOn = opts.bilingualOn;

    const d = opts.document || (typeof document !== 'undefined' ? document : null);
    const l = opts.location || (typeof location !== 'undefined' ? location : null);
    const w = opts.window || (typeof window !== 'undefined' ? window : null);

    if (isTwitchExtensionSubframe(l, w)) {
      return { ok: startTwitchSubframeCollector(d), mode: 'subframe-collector' };
    }

    wireSwLiveMessages();
    liveState.active = true;
    loadLiveOverlayPrefs();
    ensureOverlayMounted(d);

    let platform = opts.platform || '';
    if (!platform && global.__JP_VIDEO_KIT__ && typeof global.__JP_VIDEO_KIT__.detectVideoPlatform === 'function') {
      platform = global.__JP_VIDEO_KIT__.detectVideoPlatform(l ? l.href : '', d);
    }
    liveState.platform = platform || 'youtube';
    if (platform === 'twitch') {
      wireTwitchChatDelegation(d);
    }

    if (d && typeof d.addEventListener === 'function' && !liveState.onFullscreenChange) {
      liveState.onFullscreenChange = function () {
        if (!liveState.active) return;
        setTimeout(function () {
          ensureOverlayMounted(d);
          applyLiveVisualPrefs();
        }, 80);
      };
      try { d.addEventListener('fullscreenchange', liveState.onFullscreenChange); } catch (_) {}
    }

    const player = getPlayerContainer(d);
    if (player && typeof MutationObserver === 'function') {
      if (liveState.mo && liveState.moTarget !== player) {
        try { liveState.mo.disconnect(); } catch (_) {}
        liveState.mo = null;
      }
      if (!liveState.mo) {
        liveState.moTarget = player;
        liveState.mo = new MutationObserver(function () {
          if (!liveState.active) return;
          if (liveState.moTimer) clearTimeout(liveState.moTimer);
          liveState.moTimer = setTimeout(function () {
            liveState.moTimer = null;
            const lines = scanNativeCaptionLines(d, platform);
            if (lines.length || liveState.rollupPrevLines.length) {
              ingestDomCaptionLines(lines, platform === 'twitch' ? 'TWITCH CC' : 'LIVE CC', platform || 'youtube');
            }
          }, 90);
        });
        try {
          liveState.mo.observe(player, { childList: true, subtree: true, characterData: true });
        } catch (_) {}
      }
    }

    return { ok: true, mode: 'overlay', platform: platform || 'youtube' };
  }

  function stop() {
    liveState.active = false;
    if (liveState.mo) {
      try { liveState.mo.disconnect(); } catch (_) {}
      liveState.mo = null;
    }
    liveState.moTarget = null;
    if (liveState.moTimer) {
      clearTimeout(liveState.moTimer);
      liveState.moTimer = null;
    }
    if (liveState.onFullscreenChange && typeof document !== 'undefined') {
      try { document.removeEventListener('fullscreenchange', liveState.onFullscreenChange); } catch (_) {}
      liveState.onFullscreenChange = null;
    }
    liveState.throttler.cancel();
    liveState.freezeQueue.unfreeze();
    liveState.rollupPrevLines = [];
    liveState.activeTokens = [];
    liveState.prevLineText = '';
    liveState.activeLineText = '';
    liveState.zhText = '';
    liveState.zhPending = false;
    restoreNativeCaptionContainers();
    if (liveState.wrapEl && liveState.wrapEl.classList) {
      liveState.wrapEl.classList.add('jp-hidden');
    }
    return true;
  }

  function notifyBubbleState(isOpen) {
    if (isOpen) {
      liveState.freezeQueue.freeze('bubble');
      syncFreezeUi();
    } else {
      const res = liveState.freezeQueue.unfreeze('bubble');
      syncFreezeUi();
      if (res.unfrozen && res.latest) {
        applySnapshotToDom(res.latest);
      }
    }
  }

  // 子帧在真实浏览器环境下自动启动无头监听；顶层主帧预挂 SW 实时字幕监听
  try {
    if (typeof window !== 'undefined' && typeof document !== 'undefined' && document.nodeType === 9) {
      if (isTwitchExtensionSubframe(location, window)) {
        startTwitchSubframeCollector(document);
      } else {
        wireSwLiveMessages();
      }
    }
  } catch (_) {}

  const LIVE_KIT = {
    version: '2.0.0',
    FREEZE_BADGE_TEXT: FREEZE_BADGE_TEXT,
    PLAYER_SHIELD_EVENTS: PLAYER_SHIELD_EVENTS.slice(),
    diffRollupCaptionLines: diffRollupCaptionLines,
    diffTokensLcs: diffTokensLcs,
    textsSimilarPrefix: textsSimilarPrefix,
    extractWordAtClickPoint: extractWordAtClickPoint,
    tokenizeLiveText: tokenizeLiveText,
    filterHallucinationText: filterHallucinationText,
    extractTwitchChatText: extractTwitchChatText,
    createHoverFreezeQueue: createHoverFreezeQueue,
    createTranslationThrottler: createTranslationThrottler,
    isTwitchExtensionSubframe: isTwitchExtensionSubframe,
    attachLiveEventShield: attachLiveEventShield,
    startTwitchSubframeCollector: startTwitchSubframeCollector,
    ingestDomCaptionLines: ingestDomCaptionLines,
    ingestExternalCue: ingestExternalCue,
    openDocumentPipWindow: openDocumentPipWindow,
    saveLiveSentenceCard: saveLiveSentenceCard,
    notifyBubbleState: notifyBubbleState,
    start: start,
    stop: stop,
    isActive: function () { return !!liveState.active; },
    getStateSnapshot: function () {
      return {
        active: !!liveState.active,
        bilingualOn: !!liveState.bilingualOn,
        zhPending: !!liveState.zhPending,
        fontSizePx: liveState.fontSizePx,
        bgOpacity: liveState.bgOpacity,
        frozen: liveState.freezeQueue.isFrozen(),
        queuedCount: liveState.freezeQueue.queuedCount(),
        prevLineText: liveState.prevLineText,
        activeLineText: liveState.activeLineText,
        zhText: liveState.zhText,
        pipOpen: !!(liveState.pipWin && !liveState.pipWin.closed),
      };
    },
  };

  try { global.__JP_LIVE_KIT__ = LIVE_KIT; } catch (_) {}
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LIVE_KIT;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
