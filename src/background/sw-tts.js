// 日语划词翻译 - 100% 免费神经语音合成 + IndexedDB 音频缓存 + Offscreen CSP 安全播放（v1.9.0）
// 职责：
// 1. 100% 免费 TTS 级联：可选本机 VOICEVOX/AivisSpeech → 免费 Google Translate TTS MP3（零鉴权、全球稳定、
//    长文自动按日文标点 ≤180 字切片）→ 失败/离线优雅回落浏览器 Web Speech（{ ok: false, fallbackWebSpeech: true }）。
// 2. 独立 IndexedDB 音频缓存（jp-tts-cache-v1，300 条 LRU + 32 条 L1 内存热缓存），FSRS 复习/跟读 0ms 秒播且缓存后离线可用。
// 3. 经 Offscreen Document（OFFSCREEN_PLAY_AUDIO / OFFSCREEN_STOP_AUDIO）统一播放，彻底免疫 YouTube/Twitch/X
//    页面 CSP 拦截，支持 0.5x~2.0x 语速（含 0.75x 慢速精听）与即时打断。

(function (global) {
  'use strict';

  const TTS_DB_NAME = 'jp-tts-cache-v1';
  const TTS_STORE = 'clips';
  const TTS_L1_MAX = 32;
  const TTS_L2_MAX = 300;
  const TTS_CHUNK_MAX = 180;
  const TTS_TEXT_MAX = 1200;

  const TTS_L1 = new Map();
  let TTS_DB_PROMISE = null;
  let ttsWriteCount = 0;
  let googleTtsDownUntil = 0;

  function openTtsDb() {
    if (TTS_DB_PROMISE) return TTS_DB_PROMISE;
    TTS_DB_PROMISE = new Promise(function (resolve) {
      try {
        if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
          resolve(null);
          return;
        }
        const req = indexedDB.open(TTS_DB_NAME, 1);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(TTS_STORE)) {
            const st = db.createObjectStore(TTS_STORE, { keyPath: 'k' });
            st.createIndex('at', 'at', { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
    return TTS_DB_PROMISE;
  }

  function ttsCacheKey(text, engine, voice) {
    const s = String(engine || 'google') + '|' + String(voice || '') + '|' + String(text || '');
    if (s.length <= 160) return s;
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return s.slice(0, 120) + '|' + s.length + '|' + (h >>> 0).toString(36);
  }

  function l1Get(key) {
    const v = TTS_L1.get(key);
    if (!v) return null;
    TTS_L1.delete(key);
    TTS_L1.set(key, v);
    return v;
  }

  function l1Set(key, val) {
    if (TTS_L1.has(key)) TTS_L1.delete(key);
    else if (TTS_L1.size >= TTS_L1_MAX) TTS_L1.delete(TTS_L1.keys().next().value);
    TTS_L1.set(key, val);
  }

  async function ttsCacheGet(key) {
    const hit1 = l1Get(key);
    if (hit1) return hit1;
    const db = await openTtsDb();
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(TTS_STORE, 'readonly');
        const req = tx.objectStore(TTS_STORE).get(key);
        req.onsuccess = function () {
          const rec = req.result;
          if (!rec || !Array.isArray(rec.clips) || !rec.clips.length) { resolve(null); return; }
          const out = { clips: rec.clips, engine: rec.engine || 'cache' };
          l1Set(key, out);
          resolve(out);
        };
        req.onerror = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
  }

  async function ttsCachePrune(db) {
    try {
      const tx = db.transaction(TTS_STORE, 'readwrite');
      const st = tx.objectStore(TTS_STORE);
      const countReq = st.count();
      countReq.onsuccess = function () {
        const total = countReq.result || 0;
        if (total <= TTS_L2_MAX) return;
        let toDelete = total - Math.floor(TTS_L2_MAX * 0.85);
        const curReq = st.index('at').openCursor();
        curReq.onsuccess = function () {
          const cur = curReq.result;
          if (!cur || toDelete <= 0) return;
          cur.delete();
          toDelete--;
          cur.continue();
        };
      };
    } catch (_) {}
  }

  async function ttsCacheSet(key, clips, engine) {
    if (!Array.isArray(clips) || !clips.length) return;
    const val = { clips: clips, engine: String(engine || 'google') };
    l1Set(key, val);
    const db = await openTtsDb();
    if (!db) return;
    try {
      const tx = db.transaction(TTS_STORE, 'readwrite');
      tx.objectStore(TTS_STORE).put({ k: key, clips: clips, engine: val.engine, at: Date.now() });
      ttsWriteCount++;
      if (ttsWriteCount % 40 === 0) ttsCachePrune(db);
    } catch (_) {}
  }

  function bytesToBase64(bytes) {
    if (typeof global.bytesToBase64Manual === 'function') return global.bytesToBase64Manual(bytes);
    const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
      out += T[b0 >> 2] + T[((b0 & 3) << 4) | ((b1 == null ? 0 : b1) >> 4)];
      out += b1 == null ? '=' : T[((b1 & 15) << 2) | ((b2 == null ? 0 : b2) >> 6)];
      out += b2 == null ? '=' : T[b2 & 63];
    }
    return out;
  }

  function splitTtsChunks(text, limit) {
    const cap = limit || TTS_CHUNK_MAX;
    const clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, TTS_TEXT_MAX);
    if (!clean) return [];
    if (clean.length <= cap) return [clean];
    const parts = clean.match(/[^。！？!?]+[。！？!?]+[”』）)]*\s*|[^。！？!?]+$/g) || [clean];
    const out = [];
    for (const part of parts) {
      const s = part.trim();
      if (!s) continue;
      if (s.length <= cap) { out.push(s); continue; }
      let buf = '';
      for (const seg of s.split(/(?<=[、，,])\s*/)) {
        if ((buf + seg).length > cap && buf) {
          out.push(buf.trim());
          buf = '';
        }
        if (seg.length > cap) {
          for (let i = 0; i < seg.length; i += cap) out.push(seg.slice(i, i + cap));
        } else {
          buf += seg;
        }
      }
      if (buf.trim()) out.push(buf.trim());
    }
    return out.length ? out : [clean.slice(0, cap)];
  }

  async function fetchAudioWithTimeout(url, init, timeoutMs) {
    const tr = global.__JP_SW_TRANSLATE__;
    if (tr && typeof tr.fetchWithAbort === 'function') {
      return await tr.fetchWithAbort(url, init, timeoutMs);
    }
    return await fetch(url, init);
  }

  // —— 引擎 1：本机免费 VOICEVOX / AivisSpeech（默认 127.0.0.1:50021 / 10101，零费用，工作室级日语音质）——
  async function synthVoicevox(text, baseUrl, speakerId) {
    const base = String(baseUrl || 'http://127.0.0.1:50021').replace(/\/+$/, '');
    const spk = Number.isFinite(Number(speakerId)) ? Math.max(0, Math.floor(Number(speakerId))) : 1;
    const qRes = await fetchAudioWithTimeout(
      base + '/audio_query?text=' + encodeURIComponent(text) + '&speaker=' + spk,
      { method: 'POST' },
      2500
    );
    if (!qRes.ok) throw new Error('VOICEVOX query HTTP ' + qRes.status);
    const queryJson = await qRes.json();
    const sRes = await fetchAudioWithTimeout(
      base + '/synthesis?speaker=' + spk,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryJson),
      },
      4000
    );
    if (!sRes.ok) throw new Error('VOICEVOX synth HTTP ' + sRes.status);
    const bytes = new Uint8Array(await sRes.arrayBuffer());
    if (!bytes.length) throw new Error('VOICEVOX empty wav');
    return ['data:audio/wav;base64,' + bytesToBase64(bytes)];
  }

  // —— 引擎 2：免费 Google Translate TTS MP3（translate.googleapis.com，零鉴权，全球稳定）——
  async function synthGoogleTts(text) {
    if (Date.now() < googleTtsDownUntil) throw new Error('google-tts cooldown');
    const chunks = splitTtsChunks(text, TTS_CHUNK_MAX);
    const clips = [];
    try {
      for (const ch of chunks) {
        const url = 'https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=ja&q=' + encodeURIComponent(ch);
        const res = await fetchAudioWithTimeout(url, { method: 'GET' }, 3000);
        if (!res.ok) throw new Error('Google TTS HTTP ' + res.status);
        const bytes = new Uint8Array(await res.arrayBuffer());
        if (bytes.length < 128) throw new Error('Google TTS empty mp3');
        clips.push('data:audio/mpeg;base64,' + bytesToBase64(bytes));
      }
      return clips;
    } catch (e) {
      const msg = String((e && e.message) || e || '');
      if (!/HTTP 4\d\d/.test(msg)) googleTtsDownUntil = Date.now() + 5 * 60 * 1000;
      throw e;
    }
  }

  // —— 选择朗读文本：单词/专名优先用假名读音防同形异音字误读（如 行う/橋/人名）；长句保留原文 ——
  function resolveSpeakTarget(text, kana) {
    const raw = String(text || '').replace(/\s+/g, ' ').trim().slice(0, TTS_TEXT_MAX);
    const k = String(kana || '').trim();
    if (k && raw.length <= 20 && !/[。！？!?\n]/.test(raw) && /^[\u3040-\u30FF\u30FC\s・]+$/.test(k)) {
      return k;
    }
    return raw;
  }

  // —— SPEAK_TTS 统一入口 ——
  async function speakTts(msg, settings) {
    const m = msg && typeof msg === 'object' ? msg : {};
    const st = settings || {};
    const speakText = resolveSpeakTarget(m.text, m.kana);
    if (!speakText) return { ok: false, error: 'EMPTY_TEXT', fallbackWebSpeech: false };

    const engine = String(m.engine || st.ttsEngine || 'auto');
    if (engine === 'webspeech') return { ok: false, fallbackWebSpeech: true };

    const baseRate = Number(m.rate) > 0 ? Number(m.rate) : (Number(st.ttsRate) > 0 ? Number(st.ttsRate) : 1.0);
    const slowRate = Number(st.ttsSlowRate) > 0 ? Number(st.ttsSlowRate) : 0.75;
    const rate = m.slow ? (Number(m.rate) > 0 ? Number(m.rate) : slowRate) : baseRate;
    const effRate = Math.max(0.5, Math.min(2.5, rate));

    // 无 Offscreen API（如 Node 沙箱）直接通知调用方降级 Web Speech
    const hasOff = typeof global.hasOffscreenApi === 'function' ? global.hasOffscreenApi() : false;
    if (!hasOff) return { ok: false, fallbackWebSpeech: true };

    const voiceKey = String(m.voiceName || st.ttsVoiceName || '');
    const cacheEngine = engine === 'voicevox' || engine === 'aivis' ? engine : 'google';
    const cKey = ttsCacheKey(speakText, cacheEngine, voiceKey);

    let clips = null;
    let usedEngine = cacheEngine;
    let cached = false;

    const hit = await ttsCacheGet(cKey);
    if (hit && Array.isArray(hit.clips) && hit.clips.length) {
      clips = hit.clips;
      usedEngine = hit.engine || cacheEngine;
      cached = true;
    } else {
      // 1) 可选本机免费 VOICEVOX / AivisSpeech
      if (engine === 'voicevox' || engine === 'aivis') {
        try {
          const url = engine === 'aivis'
            ? (st.ttsAivisUrl || 'http://127.0.0.1:10101')
            : (st.ttsVoicevoxUrl || 'http://127.0.0.1:50021');
          clips = await synthVoicevox(speakText, url, st.ttsVoicevoxSpeaker);
          usedEngine = engine;
        } catch (_) { clips = null; }
      }
      // 2) 免费 Google Translate TTS MP3（联网时）
      if (!clips && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
        try {
          clips = await synthGoogleTts(speakText);
          usedEngine = 'google';
        } catch (_) { clips = null; }
      }
      if (clips && clips.length) {
        ttsCacheSet(cKey, clips, usedEngine);
      }
    }

    if (!clips || !clips.length) {
      return { ok: false, fallbackWebSpeech: true };
    }

    try {
      const ready = typeof global.ensureOffscreenDocument === 'function' ? await global.ensureOffscreenDocument() : false;
      if (!ready || typeof chrome === 'undefined' || !chrome.runtime || typeof chrome.runtime.sendMessage !== 'function') {
        return { ok: false, fallbackWebSpeech: true };
      }
      const playRes = await chrome.runtime.sendMessage({
        type: 'OFFSCREEN_PLAY_AUDIO',
        clips: clips,
        rate: effRate,
      });
      if (playRes && playRes.ok) {
        return { ok: true, engine: usedEngine, cached: cached, rate: effRate };
      }
    } catch (_) {}
    return { ok: false, fallbackWebSpeech: true };
  }

  async function stopTts() {
    try {
      const hasOff = typeof global.hasOffscreenApi === 'function' ? global.hasOffscreenApi() : false;
      if (hasOff && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
        await chrome.runtime.sendMessage({ type: 'OFFSCREEN_STOP_AUDIO' }).catch(function () {});
      }
    } catch (_) {}
    return { ok: true };
  }

  const api = {
    speakTts: speakTts,
    stopTts: stopTts,
    splitTtsChunks: splitTtsChunks,
    resolveSpeakTarget: resolveSpeakTarget,
    ttsCacheGet: ttsCacheGet,
    ttsCacheSet: ttsCacheSet,
  };

  global.__JP_SW_TTS__ = api;
  if (typeof globalThis !== 'undefined' && globalThis !== global) globalThis.__JP_SW_TTS__ = api;
  if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : self);
