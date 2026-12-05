// 日语划词翻译 - 100% 免费多引擎翻译与批量加速模块（v1.9.0，由 service-worker.js importScripts 加载）
// 职责：
// 1. 100% 免费多引擎级联：Chrome 内置端侧 Translator（特性探测）→ Google gtx（强制 sl=ja，长文 POST）
//    → Microsoft Edge 免费神经翻译（JWT 自动续期 + 原生 JSON 数组批量）→ 450ms 错峰 clients5 → MyMemory 兜底。
// 2. 真正的 AbortController 超时与竞速止损（胜者返回立即取消败者请求，零带宽/限流浪费）。
// 3. 请求单飞去重（INFLIGHT Map）：并发重复查词/查句共享同一网络请求。
// 4. 独立持久化 L2 IndexedDB 译文缓存（jp-mt-cache-v1，5000 条 LRU，14 天 TTL，与词典版本解耦），
//    消除 MV3 SW 30s 休眠后的重复机翻延迟。
// 5. BATCH_TRANSLATE_SENTENCES 原生批量翻译（Edge 数组 / Google 分隔符打包），支撑 VOD 预取与 X 时间线秒翻。

(function (global) {
  'use strict';

  const MT_DB_NAME = 'jp-mt-cache-v1';
  const MT_STORE = 'mt';
  const MT_L1_MAX = 2000;
  const MT_L2_MAX = 5000;
  const MT_L2_TTL_MS = 14 * 24 * 3600 * 1000; // 14 天
  const HEDGE_DELAY_MS = 450; // Google 450ms 未返回才发第二引擎对冲，消除无条件双倍流量
  const EDGE_DOWN_MS = 10 * 60 * 1000;
  const BATCH_CHUNK_SIZE = 12;
  const BATCH_MAX_CHARS = 2400;
  const BATCH_MAX_ITEMS = 60;

  const MT_L1 = new Map();       // key -> { text, engine, at }
  const MT_INFLIGHT = new Map(); // key -> Promise
  let MT_DB_PROMISE = null;
  let mtWriteCount = 0;

  let edgeToken = '';
  let edgeTokenExp = 0;
  let edgeTokenInflight = null;
  let edgeDownUntil = 0;

  let onDeviceTranslator = null;
  let onDeviceChecked = false;
  let onDeviceLoading = null;

  const JP_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\u3005\u3006\u30FC\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/;
  function hasJp(s) { return JP_RE.test(String(s || '')); }

  function mtKeyOf(q) {
    const s = String(q || '').trim();
    if (s.length <= 160) return 'mt|' + s;
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'mt|' + s.slice(0, 120) + '|' + s.length + '|' + (h >>> 0).toString(36);
  }

  // —— L1 + L2 IndexedDB 持久化译文缓存 ——
  function openMtDb() {
    if (MT_DB_PROMISE) return MT_DB_PROMISE;
    MT_DB_PROMISE = new Promise(function (resolve) {
      try {
        if (typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
          resolve(null);
          return;
        }
        const req = indexedDB.open(MT_DB_NAME, 1);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(MT_STORE)) {
            const st = db.createObjectStore(MT_STORE, { keyPath: 'k' });
            st.createIndex('at', 'at', { unique: false });
          }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
        req.onblocked = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
    return MT_DB_PROMISE;
  }

  function l1Get(key) {
    const v = MT_L1.get(key);
    if (!v) return null;
    MT_L1.delete(key);
    MT_L1.set(key, v);
    return v;
  }

  function l1Set(key, entry) {
    if (MT_L1.has(key)) MT_L1.delete(key);
    else if (MT_L1.size >= MT_L1_MAX) MT_L1.delete(MT_L1.keys().next().value);
    MT_L1.set(key, entry);
  }

  async function mtCacheGet(q) {
    const key = mtKeyOf(q);
    const hit1 = l1Get(key);
    if (hit1) return hit1;
    const db = await openMtDb();
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(MT_STORE, 'readonly');
        const req = tx.objectStore(MT_STORE).get(key);
        req.onsuccess = function () {
          const rec = req.result;
          if (!rec || !rec.text || (Date.now() - (rec.at || 0) > MT_L2_TTL_MS)) {
            resolve(null);
            return;
          }
          const out = { text: rec.text, engine: rec.engine || 'cache', at: rec.at || Date.now() };
          l1Set(key, out);
          resolve(out);
        };
        req.onerror = function () { resolve(null); };
      } catch (_) { resolve(null); }
    });
  }

  async function mtCachePrune(db) {
    try {
      const tx = db.transaction(MT_STORE, 'readwrite');
      const st = tx.objectStore(MT_STORE);
      const countReq = st.count();
      countReq.onsuccess = function () {
        const total = countReq.result || 0;
        if (total <= MT_L2_MAX) return;
        let toDelete = total - Math.floor(MT_L2_MAX * 0.85);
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

  async function mtCacheSet(q, text, engine) {
    if (!text) return;
    const key = mtKeyOf(q);
    const now = Date.now();
    const rec = { k: key, text: String(text), engine: String(engine || 'mt'), at: now };
    l1Set(key, { text: rec.text, engine: rec.engine, at: now });
    const db = await openMtDb();
    if (!db) return;
    try {
      const tx = db.transaction(MT_STORE, 'readwrite');
      tx.objectStore(MT_STORE).put(rec);
      mtWriteCount++;
      if (mtWriteCount % 120 === 0) mtCachePrune(db);
    } catch (_) {}
  }

  // —— 带真正 AbortController 的网络超时封装 ——
  async function fetchWithAbort(url, init, timeoutMs, externalSignal) {
    const hasAC = typeof AbortController === 'function';
    const ctl = hasAC ? new AbortController() : null;
    let timer = null;
    let onExtAbort = null;
    const opts = Object.assign({}, init || {});
    if (ctl) {
      opts.signal = ctl.signal;
      if (externalSignal) {
        if (externalSignal.aborted) {
          ctl.abort();
          throw new Error('aborted');
        }
        onExtAbort = function () { try { ctl.abort(); } catch (_) {} };
        externalSignal.addEventListener('abort', onExtAbort, { once: true });
      }
      if (timeoutMs > 0) {
        timer = setTimeout(function () { try { ctl.abort(); } catch (_) {} }, timeoutMs);
        if (timer && typeof timer.unref === 'function') timer.unref();
      }
    }
    try {
      return await fetch(url, opts);
    } finally {
      if (timer) clearTimeout(timer);
      if (externalSignal && onExtAbort) {
        try { externalSignal.removeEventListener('abort', onExtAbort); } catch (_) {}
      }
    }
  }

  // —— 1. Chrome 端侧免费离线 Translator API（Chrome 138+ 特性探测，零配置/零费用）——
  async function tryOnDeviceTranslate(q) {
    try {
      if (onDeviceTranslator && typeof onDeviceTranslator.translate === 'function') {
        const out = await onDeviceTranslator.translate(String(q || '').slice(0, 1800));
        return out ? String(out).trim() : '';
      }
      if (onDeviceChecked) return '';
      if (onDeviceLoading) return '';
      const TranslatorApi = (typeof global.Translator !== 'undefined' && global.Translator)
        || (global.self && global.self.Translator) || null;
      const legacyApi = (global.translation && typeof global.translation.createTranslator === 'function')
        ? global.translation : null;
      if (!TranslatorApi && !legacyApi) { onDeviceChecked = true; return ''; }
      onDeviceLoading = (async function () {
        try {
          if (TranslatorApi && typeof TranslatorApi.availability === 'function') {
            const avail = await TranslatorApi.availability({ sourceLanguage: 'ja', targetLanguage: 'zh' });
            if (avail === 'available') {
              onDeviceTranslator = await TranslatorApi.create({ sourceLanguage: 'ja', targetLanguage: 'zh' });
            }
          } else if (legacyApi && typeof legacyApi.canTranslate === 'function') {
            const can = await legacyApi.canTranslate({ sourceLanguage: 'ja', targetLanguage: 'zh' });
            if (can === 'readily') {
              onDeviceTranslator = await legacyApi.createTranslator({ sourceLanguage: 'ja', targetLanguage: 'zh' });
            }
          }
        } catch (_) {}
        onDeviceChecked = true;
        onDeviceLoading = null;
      })();
      // 不阻塞首查：端侧模型若已就绪下一次即命中
      return '';
    } catch (_) {
      onDeviceChecked = true;
      return '';
    }
  }

  // —— 2. Google gtx（修复汉字新闻标题 sl=auto 误判中文；>900 字切 POST；支持 AbortSignal）——
  async function googleTranslateV2(q, opts) {
    const o = opts || {};
    const text = String(q || '').slice(0, 2400);
    // 只要含日文假名或汉字，强制 sl=ja（消除「日銀利上げ見送り」被误判 zh-CN 原样回显）
    const sl = hasJp(text) ? 'ja' : 'auto';
    const baseUrl = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sl + '&tl=zh-CN&dt=t&dt=bd&dt=rm&dj=1';
    let res;
    if (text.length > 900) {
      res = await fetchWithAbort(baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: 'q=' + encodeURIComponent(text),
      }, o.timeoutMs || 2500, o.signal);
    } else {
      res = await fetchWithAbort(baseUrl + '&q=' + encodeURIComponent(text), { method: 'GET' }, o.timeoutMs || 2500, o.signal);
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const out = { text: '', reading: '', senses: [] };
    if (Array.isArray(data.sentences)) {
      for (let i = 0; i < data.sentences.length; i++) {
        const s = data.sentences[i];
        if (s && s.trans) out.text += s.trans;
        if (!out.reading && s && s.translit) out.reading = s.translit;
      }
    }
    if (Array.isArray(data.dictionary)) {
      const posZh = typeof global.googlePosZh === 'function' ? global.googlePosZh : function (p) { return p || ''; };
      for (let i = 0; i < data.dictionary.length; i++) {
        const d = data.dictionary[i];
        if (d && Array.isArray(d.terms) && d.terms.length) {
          out.senses.push({ pos: posZh(d.pos), terms: d.terms.slice(0, 6) });
        }
      }
    }
    return out;
  }

  // —— 3. Microsoft Edge 免费神经翻译（零 Key，支持原生 JSON 数组批量，国内/海外直连可用）——
  function parseJwtExpMs(token) {
    try {
      const parts = String(token || '').split('.');
      if (parts.length < 2) return 0;
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = typeof atob === 'function' ? atob(b64) : '';
      const payload = JSON.parse(json);
      return Number(payload && payload.exp) ? Number(payload.exp) * 1000 : 0;
    } catch (_) { return 0; }
  }

  async function getEdgeAuthToken(signal) {
    const now = Date.now();
    if (edgeToken && edgeTokenExp - now > 60000) return edgeToken;
    if (edgeTokenInflight) return edgeTokenInflight;
    edgeTokenInflight = (async function () {
      try {
        const res = await fetchWithAbort('https://edge.microsoft.com/translate/auth', { method: 'GET' }, 2500, signal);
        if (!res.ok) throw new Error('Edge auth HTTP ' + res.status);
        const tok = (await res.text()).trim();
        if (!tok || tok.length < 20) throw new Error('Edge auth empty');
        edgeToken = tok;
        edgeTokenExp = parseJwtExpMs(tok) || (Date.now() + 8 * 60 * 1000);
        return tok;
      } finally {
        edgeTokenInflight = null;
      }
    })();
    return edgeTokenInflight;
  }

  async function edgeTranslateBatch(texts, opts) {
    if (Date.now() < edgeDownUntil) throw new Error('edge 熔断期');
    const o = opts || {};
    const list = Array.isArray(texts) ? texts : [String(texts || '')];
    if (!list.length) return [];
    const callOnce = async function (tok) {
      const url = 'https://api-edge.cognitive.microsofttranslator.com/translate?from=ja&to=zh-Hans&api-version=3.0';
      const body = JSON.stringify(list.map(function (t) { return { Text: String(t || '').slice(0, 2000) }; }));
      return await fetchWithAbort(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + tok,
        },
        body: body,
      }, o.timeoutMs || 3500, o.signal);
    };
    try {
      let tok = await getEdgeAuthToken(o.signal);
      let res = await callOnce(tok);
      if (res.status === 401 || res.status === 403) {
        edgeToken = '';
        edgeTokenExp = 0;
        tok = await getEdgeAuthToken(o.signal);
        res = await callOnce(tok);
      }
      if (!res.ok) throw new Error('Edge HTTP ' + res.status);
      const data = await res.json();
      if (!Array.isArray(data) || data.length !== list.length) throw new Error('Edge 响应长度不匹配');
      return data.map(function (item) {
        return String((item && item.translations && item.translations[0] && item.translations[0].text) || '').trim();
      });
    } catch (e) {
      const msg = String((e && e.message) || e || '');
      if (!/aborted/i.test(msg) && !/HTTP 4\d\d/.test(msg)) {
        edgeDownUntil = Date.now() + EDGE_DOWN_MS;
      }
      throw e;
    }
  }

  // —— 4. clients5 兜底（带 AbortSignal）——
  async function clients5TranslateV2(q, opts) {
    const o = opts || {};
    const url = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=ja&tl=zh-CN&q=' +
      encodeURIComponent(String(q || '').slice(0, 1200));
    const res = await fetchWithAbort(url, { method: 'GET' }, o.timeoutMs || 3000, o.signal);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    let text = '';
    if (Array.isArray(data)) {
      for (const item of data) {
        if (typeof item === 'string') text += item;
        else if (Array.isArray(item) && typeof item[0] === 'string') text += item[0];
      }
    } else if (typeof data === 'string') {
      text = data;
    }
    if (!text) throw new Error('clients5 空响应');
    return text;
  }

  // —— 5. 口语/网络俚语预处理（仅用于提升 MT 译文准确度，保留原文显示）——
  function preprocessForMt(text) {
    const s = String(text || '').trim();
    if (!s) return { query: s, instant: null };
    const DC = typeof global.dictCoreOf === 'function' ? global.dictCoreOf() : (global.__JP_DICT_CORE__ || null);
    // 纯网络高频短语/弹幕直接秒出自然中文（避免机翻把「草」「www」「てぇてぇ」「8888」原样回显）
    if (DC && typeof DC.lookupSlangEntry === 'function' && s.length <= 16) {
      const sl = DC.lookupSlangEntry(s);
      if (sl && sl.meaning) {
        return { query: s, instant: { text: sl.meaning, engine: 'slang' } };
      }
    }
    // 口语拉长音规整（すげえええ → すごい 等）
    if (DC && typeof DC.normalizeSpokenJapanese === 'function') {
      const norm = DC.normalizeSpokenJapanese(s);
      if (norm && norm !== s) return { query: norm, instant: null };
    }
    return { query: s, instant: null };
  }

  // —— 错峰对冲竞速（Google 主源 → 450ms 未归则 Edge/clients5 对冲，胜者立即 abort 败者）——
  async function raceOnlineSourcesV2(q, opts) {
    const isWord = !!(opts && opts.isWord);
    const source = (opts && opts.source) || 'auto';
    const errors = [];
    const badWord = typeof global.isBadWordMeaning === 'function' ? global.isBadWordMeaning : function (w, m) { return !String(m || '').trim(); };
    const useless = typeof global.isUselessMeaning === 'function' ? global.isUselessMeaning : function (w, m) { return !String(m || '').trim(); };
    const gAccept = function (g) {
      if (!g) return false;
      if (isWord) return !badWord(q, g.text) || (g.senses || []).length > 0;
      return !!g.text && !useless(q, g.text);
    };
    const textAccept = function (t) {
      if (isWord) return !!t && !badWord(q, t);
      return !!t && !useless(q, t);
    };

    const canGoogle = source !== 'mymemory' && (source === 'google' || Date.now() >= (global.googleDownUntil || 0));
    const canEdge = source === 'auto' && Date.now() >= edgeDownUntil;
    const hasAC = typeof AbortController === 'function';
    const gCtl = hasAC ? new AbortController() : null;
    const hCtl = hasAC ? new AbortController() : null;
    let hedgeTimer = null;
    let settled = false;

    let g = null;
    let c5 = null;
    let edge = null;

    if (canGoogle) {
      // 主源 Google gtx；仅在 450ms 未返回或 Google 失败时才启动对冲源（Edge 优先，否则 clients5）
      let hedgePromise = null;
      const launchHedge = function () {
        if (hedgePromise || settled) return hedgePromise;
        if (canEdge) {
          hedgePromise = edgeTranslateBatch([q], { timeoutMs: 2800, signal: hCtl ? hCtl.signal : undefined })
            .then(function (arr) { return { ok: true, kind: 'edge', text: arr[0] || '' }; })
            .catch(function (e) { return { ok: false, kind: 'edge', err: e }; });
        } else if (source === 'auto' || source === 'google') {
          hedgePromise = clients5TranslateV2(q, { timeoutMs: 2800, signal: hCtl ? hCtl.signal : undefined })
            .then(function (text) { return { ok: true, kind: 'c5', text: text }; })
            .catch(function (e) { return { ok: false, kind: 'c5', err: e }; });
        }
        return hedgePromise;
      };

      const gPromise = googleTranslateV2(q, { timeoutMs: 1800, signal: gCtl ? gCtl.signal : undefined })
        .then(function (res) {
          if (typeof global.googleTimeoutStreak === 'number') global.googleTimeoutStreak = 0;
          return { ok: true, g: res };
        })
        .catch(function (e) {
          if (typeof global.markGoogleDown === 'function' && !/aborted/i.test(String((e && e.message) || e))) {
            global.markGoogleDown(e);
          }
          return { ok: false, err: e };
        });

      // 450ms 后若 Google 仍未返回，启动对冲请求
      const hedgeWaiter = new Promise(function (resolve) {
        hedgeTimer = setTimeout(function () {
          hedgeTimer = null;
          const hp = launchHedge();
          if (hp) hp.then(resolve, function (e) { resolve({ ok: false, kind: 'hedge', err: e }); });
        }, HEDGE_DELAY_MS);
        if (hedgeTimer && typeof hedgeTimer.unref === 'function') hedgeTimer.unref();
      });

      const first = await Promise.race([
        gPromise.then(function (r) { return { from: 'g', r: r }; }),
        hedgeWaiter.then(function (r) { return { from: 'h', r: r }; }),
      ]);

      if (first.from === 'g' && first.r.ok && gAccept(first.r.g)) {
        g = first.r.g;
        settled = true;
        if (hedgeTimer) { clearTimeout(hedgeTimer); hedgeTimer = null; }
        if (hCtl) { try { hCtl.abort(); } catch (_) {} }
      } else if (first.from === 'h' && first.r.ok && textAccept(first.r.text)) {
        // 对冲先赢：若非单词查义项，直接采用并中止 Google；单词则再给 Google 最多 250ms 拿富义项
        if (first.r.kind === 'edge') edge = first.r.text;
        else c5 = first.r.text;
        settled = true;
        if (gCtl) { try { gCtl.abort(); } catch (_) {} }
      } else {
        if (first.from === 'g' && !first.r.ok) errors.push('google: ' + String((first.r.err && first.r.err.message) || first.r.err || '无结果'));
        if (hedgeTimer) { clearTimeout(hedgeTimer); hedgeTimer = null; }
        // 等另一路或顺序兜底（Google -> Edge -> clients5）
        if (first.from === 'h') {
          const gr = await gPromise;
          if (gr.ok && gAccept(gr.g)) g = gr.g;
          else errors.push('google: ' + String((gr.err && gr.err.message) || gr.err || '无结果'));
        }
        if (!g && !edge && !c5) {
          const hp = launchHedge();
          if (hp) {
            const hr = await hp;
            if (hr && hr.ok && textAccept(hr.text)) {
              if (hr.kind === 'edge') edge = hr.text;
              else c5 = hr.text;
            } else if (hr && hr.err) {
              errors.push(hr.kind + ': ' + String((hr.err && hr.err.message) || hr.err));
            }
          }
        }
        // 若 Google 与 Edge 皆失败，再试 clients5
        if (!g && !edge && !c5 && canEdge && (source === 'auto' || source === 'google')) {
          try {
            const t5 = await clients5TranslateV2(q, { timeoutMs: 2500 });
            if (textAccept(t5)) c5 = t5;
          } catch (e5) {
            errors.push('clients5: ' + String((e5 && e5.message) || e5));
          }
        }
      }
    } else if (source === 'auto' || source === 'google') {
      // Google 熔断期：直接 Edge 优先 → clients5 兜底
      if (canEdge) {
        try {
          const arr = await edgeTranslateBatch([q], { timeoutMs: 3000 });
          if (arr[0] && textAccept(arr[0])) edge = arr[0];
        } catch (ee) {
          errors.push('edge: ' + String((ee && ee.message) || ee));
        }
      }
      if (!edge) {
        try {
          const t5 = await clients5TranslateV2(q, { timeoutMs: 3000 });
          if (textAccept(t5)) c5 = t5;
        } catch (e5) {
          errors.push('clients5: ' + String((e5 && e5.message) || e5));
        }
      }
    }

    return {
      g: g,
      edge: edge,
      c5: c5,
      errors: errors,
    };
  }

  // —— 单句翻译（L1/L2 缓存 + 单飞去重 + 端侧/Google/Edge/clients5/MyMemory/LLM）——
  async function translateSentenceV2(text, settings) {
    const q = String(text || '').trim();
    const out = { text: '', source: '', errors: [] };
    if (!q) return out;

    const l1Hit = typeof global.cacheGet === 'function' ? global.cacheGet('s|' + q.slice(0, 200) + '|' + q.length) : null;
    if (l1Hit && l1Hit.text) return l1Hit;

    // L2 IndexedDB 持久缓存（跨 SW 休眠命中）
    const l2Hit = await mtCacheGet(q);
    if (l2Hit && l2Hit.text) {
      const res = { text: l2Hit.text, source: l2Hit.engine || 'cache', errors: [], cached: true };
      if (typeof global.cacheSet === 'function') global.cacheSet('s|' + q.slice(0, 200) + '|' + q.length, res);
      return res;
    }

    // 口语/纯俚语零延迟直出
    const pre = preprocessForMt(q);
    if (pre.instant) {
      const res = { text: pre.instant.text, source: pre.instant.engine, errors: [] };
      if (typeof global.cacheSet === 'function') global.cacheSet('s|' + q.slice(0, 200) + '|' + q.length, res);
      return res;
    }

    // 单飞去重：同句并发请求共享同一在途 Promise
    const flightKey = 's|' + q;
    if (MT_INFLIGHT.has(flightKey)) return MT_INFLIGHT.get(flightKey);

    const job = (async function () {
      try {
        const source = (settings && settings.provider) || 'auto';
        const canLLM = typeof global.llmReady === 'function' ? global.llmReady(settings) : false;

        // 0) Chrome 端侧离线 Translator（若已就绪，~20ms 本地直出）
        if (source === 'auto') {
          const localZh = await tryOnDeviceTranslate(pre.query);
          if (localZh && !(typeof global.isUselessMeaning === 'function' && global.isUselessMeaning(q, localZh))) {
            out.text = localZh;
            out.source = 'ondevice';
          }
        }

        // 1) 在线免费级联（Google / Edge / clients5 / MyMemory）
        if (!out.text && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
          const race = await raceOnlineSourcesV2(pre.query, { isWord: false, source: source });
          for (const e of race.errors) out.errors.push(e);
          if (race.g && race.g.text) {
            out.text = race.g.text;
            out.source = 'google';
          } else if (race.edge) {
            out.text = race.edge;
            out.source = 'edge';
          } else if (race.c5) {
            out.text = race.c5;
            out.source = 'clients5';
          }
          if (!out.text && source !== 'google' && typeof global.myMemoryTranslate === 'function') {
            try {
              const m = await global.capped(global.myMemoryTranslate(pre.query), 5000);
              if (m && !(typeof global.isUselessMeaning === 'function' && global.isUselessMeaning(q, m))) {
                out.text = m;
                out.source = 'mymemory';
              }
            } catch (em) {
              out.errors.push('mymemory: ' + ((em && em.message) || em));
            }
          }
        }

        // 2) 可选本机免费 LLM 兜底
        if (!out.text && canLLM && typeof global.llmTranslateSentence === 'function') {
          try {
            const t = await global.capped(global.llmTranslateSentence(q, settings), 20000);
            if (t) { out.text = t; out.source = 'llm'; }
          } catch (el) {
            out.errors.push('llm: ' + ((el && el.message) || el));
          }
        }

        if (out.text) {
          if (typeof global.cacheSet === 'function') global.cacheSet('s|' + q.slice(0, 200) + '|' + q.length, out);
          mtCacheSet(q, out.text, out.source);
        }
        return out;
      } finally {
        MT_INFLIGHT.delete(flightKey);
      }
    })();

    MT_INFLIGHT.set(flightKey, job);
    return job;
  }

  // —— Google 打包批量翻译（使用低碰撞数字哨兵行打包，严格校验段数）——
  async function googleTranslatePackedBatch(list) {
    if (!list.length) return [];
    if (list.length === 1) {
      const r = await googleTranslateV2(list[0], { timeoutMs: 2500 });
      return [r && r.text ? r.text.trim() : ''];
    }
    const SEP = '\n[[[9071]]]\n';
    const joined = list.map(function (s) { return String(s || '').replace(/\r?\n/g, ' '); }).join(SEP);
    const r = await googleTranslateV2(joined, { timeoutMs: 3500 });
    const raw = String((r && r.text) || '');
    const parts = raw.split(/\s*\[\[\[\s*9071\s*\]\]\]\s*/);
    if (parts.length !== list.length) throw new Error('google batch split mismatch ' + parts.length + '/' + list.length);
    return parts.map(function (p) { return p.trim(); });
  }

  // —— BATCH_TRANSLATE_SENTENCES 主入口（严格对齐 #12 契约）——
  // req: { texts: string[] } -> res: { ok: true, results: Array<{ text, zh, engine, cached }> }
  async function batchTranslateSentences(rawTexts, settings) {
    const inputs = (Array.isArray(rawTexts) ? rawTexts : []).slice(0, BATCH_MAX_ITEMS).map(function (t) {
      return String(t == null ? '' : t).trim().slice(0, 1800);
    });
    if (!inputs.length) return { ok: true, results: [] };

    const resolved = new Map(); // text -> { zh, engine, cached }
    const missList = [];
    const seenMiss = new Set();

    // 1) 并行查询 L1/L2 缓存 + 纯俚语瞬译
    await Promise.all(inputs.map(async function (t) {
      if (!t) { resolved.set(t, { zh: '', engine: '', cached: true }); return; }
      const pre = preprocessForMt(t);
      if (pre.instant) {
        resolved.set(t, { zh: pre.instant.text, engine: pre.instant.engine, cached: true });
        return;
      }
      const hit = await mtCacheGet(t);
      if (hit && hit.text) {
        resolved.set(t, { zh: hit.text, engine: hit.engine || 'cache', cached: true });
        return;
      }
      if (!seenMiss.has(t)) {
        seenMiss.add(t);
        missList.push(t);
      }
    }));

    // 2) 未命中项按块打包批量翻译（每块 ≤12 条 / ≤2400 字）
    if (missList.length && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const chunks = [];
      let cur = [];
      let curChars = 0;
      for (const t of missList) {
        if (cur.length >= BATCH_CHUNK_SIZE || (cur.length && curChars + t.length > BATCH_MAX_CHARS)) {
          chunks.push(cur);
          cur = [];
          curChars = 0;
        }
        cur.push(t);
        curChars += t.length;
      }
      if (cur.length) chunks.push(cur);

      const source = (settings && settings.provider) || 'auto';
      for (const chunk of chunks) {
        const queries = chunk.map(function (t) { return preprocessForMt(t).query; });
        let translated = null;
        let engine = '';

        // 路径 A：Google 打包批量（Google 非熔断时优先，与单句风格一致且极快）
        if (source !== 'mymemory' && Date.now() >= (global.googleDownUntil || 0)) {
          try {
            translated = await googleTranslatePackedBatch(queries);
            engine = 'google';
          } catch (_) { translated = null; }
        }

        // 路径 B：Microsoft Edge 原生 JSON 数组批量（零分隔符错位风险，国内/海外直连可用）
        if (!translated && source !== 'mymemory' && Date.now() >= edgeDownUntil) {
          try {
            translated = await edgeTranslateBatch(queries, { timeoutMs: 4000 });
            engine = 'edge';
          } catch (_) { translated = null; }
        }

        if (translated && translated.length === chunk.length) {
          for (let i = 0; i < chunk.length; i++) {
            const zh = String(translated[i] || '').trim();
            if (zh) {
              resolved.set(chunk[i], { zh: zh, engine: engine, cached: false });
              mtCacheSet(chunk[i], zh, engine);
              if (typeof global.cacheSet === 'function') {
                global.cacheSet('s|' + chunk[i].slice(0, 200) + '|' + chunk[i].length, { text: zh, source: engine, errors: [] });
              }
            }
          }
        }

        // 路径 C：块内残余空译文走受控并发 4 路单句兜底
        const missing = chunk.filter(function (t) { return !resolved.has(t) || !resolved.get(t).zh; });
        for (let i = 0; i < missing.length; i += 4) {
          const slice = missing.slice(i, i + 4);
          await Promise.all(slice.map(async function (t) {
            const r = await translateSentenceV2(t, settings);
            resolved.set(t, { zh: (r && r.text) || '', engine: (r && r.source) || '', cached: Boolean(r && r.cached) });
          }));
        }
      }
    }

    return {
      ok: true,
      results: inputs.map(function (t) {
        const hit = resolved.get(t) || { zh: '', engine: '', cached: false };
        return { text: t, zh: hit.zh || '', engine: hit.engine || '', cached: Boolean(hit.cached) };
      }),
    };
  }

  const api = {
    mtCacheGet: mtCacheGet,
    mtCacheSet: mtCacheSet,
    fetchWithAbort: fetchWithAbort,
    tryOnDeviceTranslate: tryOnDeviceTranslate,
    googleTranslateV2: googleTranslateV2,
    edgeTranslateBatch: edgeTranslateBatch,
    clients5TranslateV2: clients5TranslateV2,
    raceOnlineSourcesV2: raceOnlineSourcesV2,
    translateSentenceV2: translateSentenceV2,
    batchTranslateSentences: batchTranslateSentences,
    preprocessForMt: preprocessForMt,
  };

  global.__JP_SW_TRANSLATE__ = api;
  if (typeof globalThis !== 'undefined' && globalThis !== global) globalThis.__JP_SW_TRANSLATE__ = api;
  if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : self);
