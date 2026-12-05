// 日语划词翻译 - SW 直播实时 ASR / 台词本环形队列 / 截图裁切 / 新闻 AI 精讲模块（从 service-worker.js 解耦拆出）
// 通过 classic importScripts('sw-live-asr.js') 挂载至 Worker 全局域，复用 dictCoreOf() 与主 SW 状态/词典函数。

const ANKI_DNR_RULE_ID = 8765;
const BUBBLE_KNOWN_BUCKETS = new Map();
const LIVE_ASR_SESSIONS = new Map();
const LIVE_TRANSCRIPT_PORTS = new Set();
const LIVE_ASR_PORTS = new Set();
const LIVE_TRANSCRIPT_RING = new Map();

function hasActiveLocalMlxAsr() {
  for (const s of LIVE_ASR_SESSIONS.values()) if (s && s.active && s.activeEngine !== 'browser-soda') return true;
  return false;
}

function broadcastLiveTranscript(payload) {
  for (const p of Array.from(LIVE_TRANSCRIPT_PORTS)) {
    try { p.postMessage(payload); } catch (_) { LIVE_TRANSCRIPT_PORTS.delete(p); }
  }
}

function setupAnkiDnrCorsRule() {
  try {
    if (typeof chrome !== 'undefined' && chrome.declarativeNetRequest && typeof chrome.declarativeNetRequest.updateSessionRules === 'function') {
      const p = chrome.declarativeNetRequest.updateSessionRules({
        removeRuleIds: [ANKI_DNR_RULE_ID],
        addRules: [{
          id: ANKI_DNR_RULE_ID,
          priority: 1,
          action: { type: 'modifyHeaders', requestHeaders: [{ header: 'Origin', operation: 'set', value: 'http://localhost' }] },
          condition: { urlFilter: 'http://127.0.0.1:8765/*', resourceTypes: ['xmlhttprequest', 'other'] },
        }],
      });
      if (p && typeof p.catch === 'function') p.catch(function () {});
    }
  } catch (_) {}
}
setupAnkiDnrCorsRule();

function allowBubbleMarkKnown(sender) {
  const key = String((sender && sender.tab && sender.tab.id != null) ? sender.tab.id : 'ext');
  const now = Date.now();
  const prev = (BUBBLE_KNOWN_BUCKETS.get(key) || []).filter(function (ts) { return now - ts < 10000; });
  if (prev.length >= 10) { BUBBLE_KNOWN_BUCKETS.set(key, prev); return false; }
  prev.push(now);
  BUBBLE_KNOWN_BUCKETS.set(key, prev);
  return true;
}

async function explainNewsSentence(args, onChunk) {
  const sentence = String((args && args.sentence) || '').trim().slice(0, 1200);
  if (!sentence) return { ok: false, error: 'sentence 为空' };
  const cacheKey = 'newsAi:v1:' + dictCoreOf().hashCode(sentence + '|' + String((args && args.word) || ''));
  const cached = await dictCacheGet(cacheKey);
  if (cached && cached.text) {
    if (typeof onChunk === 'function') onChunk(cached.text);
    return { ok: true, text: cached.text, explanation: cached.text, cached: true };
  }
  const res = await dictCoreOf().runNewsAiExplainCore(args, await getSettings(), onChunk);
  if (res && res.ok && res.text) dictCacheSet(cacheKey, { text: res.text, at: Date.now() });
  return res;
}

async function captureVideoFrameFallback(args, sender) {
  try {
    if (!chrome.tabs || typeof chrome.tabs.captureVisibleTab !== 'function' || typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
      return { ok: false, error: 'CAPTURE_UNAVAILABLE' };
    }
    let winId = sender && sender.tab && sender.tab.windowId != null ? sender.tab.windowId : null;
    if (winId == null && args && args.tabId && typeof chrome.tabs.get === 'function') {
      try { const t = await chrome.tabs.get(args.tabId); if (t && t.windowId != null) winId = t.windowId; } catch (_) {}
    }
    const rawUrl = winId != null ? await chrome.tabs.captureVisibleTab(winId, { format: 'png' }) : await chrome.tabs.captureVisibleTab({ format: 'png' });
    if (!rawUrl) return { ok: false, error: 'EMPTY_SCREENSHOT' };
    const bmp = await createImageBitmap(await (await fetch(rawUrl)).blob());
    const dpr = (args && args.dpr) || 1;
    const r = args && args.rect;
    const sx = r ? Math.max(0, Math.min(bmp.width - 1, Math.round(r.x * dpr))) : 0;
    const sy = r ? Math.max(0, Math.min(bmp.height - 1, Math.round(r.y * dpr))) : 0;
    const sw = r ? Math.max(1, Math.min(bmp.width - sx, Math.round(r.width * dpr))) : bmp.width;
    const sh = r ? Math.max(1, Math.min(bmp.height - sy, Math.round(r.height * dpr))) : bmp.height;
    const outW = Math.min((args && args.maxWidth) || 640, sw);
    const outH = Math.max(1, Math.round((sh * outW) / sw));
    const canvas = new OffscreenCanvas(outW, outH);
    canvas.getContext('2d').drawImage(bmp, sx, sy, sw, sh, 0, 0, outW, outH);
    if (typeof bmp.close === 'function') bmp.close();
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality: 0.82 })).arrayBuffer());
    return { ok: true, mimeType: 'image/webp', width: outW, height: outH, dataUrl: 'data:image/webp;base64,' + bytesToBase64Manual(bytes) };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

function getLiveAsrStatusSync(tabId) {
  const dc = dictCoreOf();
  const defaultEngine = (dc && dc.JP_DEFAULT_SETTINGS_V180 && dc.JP_DEFAULT_SETTINGS_V180.jpAsrEngine) || 'auto';
  const defaultUrl = (dc && dc.JP_DEFAULT_ASR_BASE_URL) || 'http://127.0.0.1:8090';
  const tid = Number(tabId) || 0;
  const s = tid ? LIVE_ASR_SESSIONS.get(tid) : Array.from(LIVE_ASR_SESSIONS.values()).find(function (x) { return x && x.active; });
  return s ? Object.assign({ ok: true }, s) : { ok: true, active: false, tabId: tid, engine: defaultEngine, activeEngine: '', asrBaseUrl: defaultUrl, startedAt: 0, fallbackToVisibleHost: false };
}

async function resolveTargetTabId(explicitTabId, sender) {
  if (explicitTabId != null && Number.isFinite(Number(explicitTabId))) return Math.floor(Number(explicitTabId));
  if (sender && sender.tab && sender.tab.id != null) return sender.tab.id;
  try { const tabs = await chrome.tabs.query({ active: true, currentWindow: true }); if (tabs && tabs[0] && tabs[0].id != null) return tabs[0].id; } catch (_) {}
  return 0;
}

async function startLiveAsrSession(args, sender) {
  const tabId = await resolveTargetTabId(args && args.tabId, sender);
  if (!tabId) return { ok: false, error: 'NO_ACTIVE_TAB' };
  let cfg = {};
  try { cfg = await chrome.storage.local.get(['jpAsrEngine', 'jpAsrBaseUrl']); } catch (_) {}
  const dc = dictCoreOf();
  const prefs = dc && typeof dc.normalizeV180SettingsPrefsCore === 'function'
    ? dc.normalizeV180SettingsPrefsCore({ jpAsrEngine: (args && args.engine) || cfg.jpAsrEngine, jpAsrBaseUrl: (args && args.asrBaseUrl) || cfg.jpAsrBaseUrl })
    : { jpAsrEngine: (args && args.engine) || cfg.jpAsrEngine || 'auto', jpAsrBaseUrl: (args && args.asrBaseUrl) || cfg.jpAsrBaseUrl || 'http://127.0.0.1:8090' };
  const engine = prefs.jpAsrEngine;
  const asrBaseUrl = prefs.jpAsrBaseUrl;
  const streamId = await getTabCaptureStreamId(tabId);
  const ready = await ensureOffscreenDocument();
  let offRes = null;
  if (ready && typeof chrome.runtime.sendMessage === 'function') {
    try { offRes = await chrome.runtime.sendMessage({ type: 'OFFSCREEN_ASR_START', tabId: tabId, streamId: streamId, engine: engine, asrBaseUrl: asrBaseUrl }); } catch (_) {}
  }
  const sess = {
    active: !offRes || offRes.ok !== false,
    tabId: tabId,
    engine: engine,
    activeEngine: (offRes && offRes.activeEngine) || (engine === 'auto' ? 'local-mlx' : engine),
    asrBaseUrl: asrBaseUrl,
    startedAt: Date.now(),
    fallbackToVisibleHost: Boolean(offRes && offRes.fallbackToVisibleHost),
    lastError: (offRes && offRes.error) ? String(offRes.error) : '',
  };
  LIVE_ASR_SESSIONS.set(tabId, sess);
  broadcastLiveTranscript(Object.assign({ type: 'LIVE_ASR_STATUS', tabId: tabId, status: sess }, sess));
  if (chrome.tabs && chrome.tabs.sendMessage) chrome.tabs.sendMessage(tabId, { type: 'LIVE_ASR_STATE', tabId: tabId, active: sess.active, status: sess }).catch(function () {});
  return Object.assign({ ok: sess.active, streamIdCaptured: Boolean(streamId) }, sess, offRes && offRes.error ? { error: offRes.error } : {});
}

async function stopLiveAsrSession(args, sender) {
  const dc = dictCoreOf();
  const defaultUrl = (dc && dc.JP_DEFAULT_ASR_BASE_URL) || 'http://127.0.0.1:8090';
  const tabId = await resolveTargetTabId(args && args.tabId, sender);
  if (hasOffscreenApi() && typeof chrome.runtime.sendMessage === 'function') {
    try { await chrome.runtime.sendMessage({ type: 'OFFSCREEN_ASR_STOP', tabId: tabId }); } catch (_) {}
  }
  const sess = { active: false, tabId: tabId, engine: 'auto', activeEngine: '', asrBaseUrl: defaultUrl, startedAt: 0, fallbackToVisibleHost: false };
  if (tabId) LIVE_ASR_SESSIONS.set(tabId, sess);
  broadcastLiveTranscript(Object.assign({ type: 'LIVE_ASR_STATUS', tabId: tabId, status: sess }, sess));
  if (chrome.tabs && chrome.tabs.sendMessage) chrome.tabs.sendMessage(tabId, { type: 'LIVE_ASR_STATE', tabId: tabId, active: false, status: sess }).catch(function () {});
  return Object.assign({ ok: true }, sess);
}

async function sliceLiveRingWav(args, sender) {
  const dc = dictCoreOf();
  const range = dc && typeof dc.normalizeLiveCueSampleRangeCore === 'function'
    ? dc.normalizeLiveCueSampleRangeCore(args)
    : { sampleStart: args && args.sampleStart, sampleEnd: args && args.sampleEnd, durationMs: args && args.durationMs };
  const tabId = await resolveTargetTabId(args && args.tabId, sender);
  if (!hasOffscreenApi() || typeof chrome.runtime.sendMessage !== 'function') return { ok: false, error: 'RING_BUFFER_UNAVAILABLE' };
  try {
    if (!(await ensureOffscreenDocument())) return { ok: false, error: 'OFFSCREEN_UNAVAILABLE' };
    const res = await chrome.runtime.sendMessage({ type: 'OFFSCREEN_RING_SLICE_WAV', tabId: tabId, sampleStart: range.sampleStart, sampleEnd: range.sampleEnd, durationMs: range.durationMs });
    if (res && res.ok && typeof res.dataUrl === 'string' && res.dataUrl.indexOf('data:audio/wav') === 0) {
      return { ok: true, mimeType: 'audio/wav', base64: res.base64 || dc.stripDataUrlBase64(res.dataUrl), dataUrl: res.dataUrl, durationMs: Number(res.durationMs) || range.durationMs, byteLength: Number(res.byteLength) || 0, sampleStart: res.sampleStart, sampleEnd: res.sampleEnd, captureMode: 'offscreen-ring-buffer' };
    }
    return { ok: false, error: (res && res.error) || 'RING_BUFFER_EMPTY' };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

async function ingestLiveCue(rawCue, explicitTabId, wantTranslate, sender) {
  const text = String((rawCue && rawCue.text) || '').trim().slice(0, 600);
  if (!text) return { ok: false, error: 'INVALID_CUE' };
  const tabId = await resolveTargetTabId(explicitTabId, sender);
  const existingRing = LIVE_TRANSCRIPT_RING.get(tabId) || [];
  if (rawCue && rawCue.id && rawCue.isFinal !== false) {
    const dup = existingRing.find(function (x) { return x && x.id === rawCue.id; });
    if (dup) return { ok: true, cue: dup, deduplicated: true };
  }
  const [, , vocab, knownMap, settings] = await Promise.all([loadLocalDict(), loadMorphGrammar(), getVocab(), getJpKnown(), getSettings()]);
  let zh = String(rawCue.translation || rawCue.zh || '').trim();
  if (!zh && wantTranslate && rawCue.isFinal !== false) {
    try { const tr = await translateSentence(text, Object.assign({}, settings, { enableLLM: false })); zh = (tr && tr.text) || ''; } catch (_) {}
  }
  const cue = dictCoreOf().buildEnrichedLiveCueCore(rawCue, tabId, zh, { localDict: LOCAL_DICT, namesList: NAMES_LIST, morphIndex: MORPH_INDEX, vocabList: vocab, knownMap: knownMap });
  if (cue.isFinal) {
    const ring = LIVE_TRANSCRIPT_RING.get(tabId) || [];
    ring.push(cue);
    if (ring.length > 200) ring.splice(0, ring.length - 200);
    LIVE_TRANSCRIPT_RING.set(tabId, ring);
  }
  let relayedToTab = false;
  if (sender && sender.tab && sender.tab.id != null && Number(sender.frameId) > 0 && chrome.tabs && chrome.tabs.sendMessage) {
    chrome.tabs.sendMessage(sender.tab.id, { type: 'LIVE_CUE_RELAY', cue: cue, fromSubframe: true }, { frameId: 0 }).catch(function () {});
    relayedToTab = true;
  } else if (tabId && (cue.source === 'live-asr' || cue.source === 'asr' || cue.source === 'local-mlx' || cue.source === 'browser-soda' || cue.source === 'browser-soda-visible') && chrome.tabs && chrome.tabs.sendMessage) {
    chrome.tabs.sendMessage(tabId, { type: 'LIVE_ASR_CUE', cue: cue }, { frameId: 0 }).catch(function () {});
    relayedToTab = true;
  }
  broadcastLiveTranscript({ type: 'LIVE_CUE', tabId: tabId, cue: cue });
  return { ok: true, cue: cue, relayedToTab: relayedToTab };
}

async function handleVodTranscriptLoad(msg, sender) {
  const tabId = await resolveTargetTabId(msg && msg.tabId, sender);
  const rawList = Array.isArray(msg && msg.cues) ? msg.cues : [];
  if (!rawList.length) return { ok: false, error: 'EMPTY_VOD_CUES' };
  const cap = Math.min(rawList.length, 400);
  const normalized = [];
  const now = Date.now();
  for (let i = 0; i < cap; i++) {
    const c = rawList[i];
    if (!c || !c.text) continue;
    normalized.push({
      id: String(c.id || ('vod_' + tabId + '_' + i)),
      tabId: tabId,
      text: String(c.text).trim().slice(0, 600),
      zh: String(c.zh || c.translation || ''),
      translation: String(c.translation || c.zh || ''),
      startSec: Number.isFinite(Number(c.startSec)) ? Number(c.startSec) : null,
      endSec: Number.isFinite(Number(c.endSec)) ? Number(c.endSec) : null,
      durationMs: Number(c.durationMs) || 3200,
      isFinal: true,
      source: String(c.source || (msg.platform ? msg.platform + '-vod' : 'vod')),
      platform: String(c.platform || msg.platform || 'youtube'),
      sourceUrl: String(c.sourceUrl || msg.url || ''),
      sourceTitle: String(c.sourceTitle || msg.title || ''),
      ts: now + i,
      timestamp: now + i,
    });
  }
  if (tabId) {
    LIVE_TRANSCRIPT_RING.set(tabId, normalized.slice(-200));
  }
  broadcastLiveTranscript({
    type: 'VOD_TRANSCRIPT',
    tabId: tabId,
    platform: String((msg && msg.platform) || 'youtube'),
    title: String((msg && msg.title) || ''),
    url: String((msg && msg.url) || ''),
    cues: normalized,
  });
  return { ok: true, count: normalized.length, tabId: tabId };
}

function wireLiveAsrLifecycleListeners() {
  try {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.onRemoved && typeof chrome.tabs.onRemoved.addListener === 'function') {
      chrome.tabs.onRemoved.addListener(function (closedTabId) {
        const tid = Number(closedTabId) || 0;
        if (!tid) return;
        const sess = LIVE_ASR_SESSIONS.get(tid);
        if (sess && sess.active) {
          stopLiveAsrSession({ tabId: tid }, null).catch(function () {});
        }
        LIVE_ASR_SESSIONS.delete(tid);
        LIVE_TRANSCRIPT_RING.delete(tid);
        BUBBLE_KNOWN_BUCKETS.delete(String(tid));
      });
    }
  } catch (_) {}
}
wireLiveAsrLifecycleListeners();

function handleLiveAsrAndNewsPort(port) {
  if (!port) return false;
  if (port.name === 'jp-live-transcript') {
    LIVE_TRANSCRIPT_PORTS.add(port);
    port.onDisconnect.addListener(function () { LIVE_TRANSCRIPT_PORTS.delete(port); });
    port.onMessage.addListener(function (msg) {
      if (!msg) return;
      const tid = Number(msg.tabId) || 0;
      if (msg.type === 'GET_HISTORY' || msg.type === 'INIT') {
        const cues = tid ? (LIVE_TRANSCRIPT_RING.get(tid) || []) : Array.from(LIVE_TRANSCRIPT_RING.values()).flat().slice(-150);
        try { port.postMessage({ type: 'LIVE_HISTORY', tabId: tid, cues: cues, status: getLiveAsrStatusSync(tid) }); } catch (_) {}
      } else if (msg.type === 'VISIBLE_SODA_CUE' && msg.cue) {
        ingestLiveCue(msg.cue, tid || null, msg.cue.isFinal !== false, null).catch(function () {});
      }
    });
    try { port.postMessage({ type: 'LIVE_HISTORY', cues: Array.from(LIVE_TRANSCRIPT_RING.values()).flat().slice(-120), status: getLiveAsrStatusSync(0) }); } catch (_) {}
    return true;
  }
  if (port.name === 'jp-live-asr') {
    LIVE_ASR_PORTS.add(port);
    port.onDisconnect.addListener(function () { LIVE_ASR_PORTS.delete(port); });
    port.onMessage.addListener(function (msg) {
      if (!msg || typeof msg !== 'object') return;
      const tid = Number(msg.tabId) || 0;
      if (msg.type === 'ASR_STATUS' || msg.type === 'ASR_ERROR' || msg.type === 'status' || msg.fallbackToVisibleHost) {
        const prev = LIVE_ASR_SESSIONS.get(tid) || { tabId: tid, active: msg.active !== false };
        const next = Object.assign({}, prev, {
          active: msg.active != null ? Boolean(msg.active) : prev.active,
          activeEngine: msg.activeEngine || msg.engine || prev.activeEngine || 'auto',
          transportMode: msg.transportMode || prev.transportMode || '',
          fallbackReason: msg.fallbackReason || prev.fallbackReason || '',
          fallbackToVisibleHost: Boolean(msg.fallbackToVisibleHost),
          lastError: msg.error ? String(msg.error) : '',
        });
        if (tid) LIVE_ASR_SESSIONS.set(tid, next);
        broadcastLiveTranscript(Object.assign({ type: 'LIVE_ASR_STATUS', tabId: tid, status: next }, next));
        if (tid && chrome.tabs && chrome.tabs.sendMessage) chrome.tabs.sendMessage(tid, { type: 'LIVE_ASR_STATE', tabId: tid, status: next, active: next.active }).catch(function () {});
        return;
      }
      const text = String((msg.cue && msg.cue.text) || msg.text || '').trim();
      if (!text) return;
      const isFinal = msg.type === 'ASR_FINAL' || msg.type === 'final' || Boolean(msg.isFinal || (msg.cue && msg.cue.isFinal));
      const cueObj = Object.assign({}, msg.cue || {}, { text: text, isFinal: isFinal, t0: Number(msg.t0 != null ? msg.t0 : (msg.cue && msg.cue.t0)) || 0, t1: Number(msg.t1 != null ? msg.t1 : (msg.cue && msg.cue.t1)) || 0, source: msg.engine || (msg.cue && msg.cue.source) || 'asr', timestamp: Date.now() });
      ingestLiveCue(cueObj, tid, isFinal && msg.translate !== false, null).then(function (res) {
        if (tid && res && res.cue && !res.relayedToTab && chrome.tabs && chrome.tabs.sendMessage) {
          chrome.tabs.sendMessage(tid, { type: 'LIVE_ASR_CUE', cue: res.cue }, { frameId: 0 }).catch(function () {});
        }
      }).catch(function () {});
    });
    return true;
  }
  return false;
}
