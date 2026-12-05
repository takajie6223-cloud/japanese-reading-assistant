// 日语划词翻译 - v2.0.0（Round 30）：Offscreen 长驻内录 + 30s 环形缓冲 + 双引擎实时 ASR
// 职责：
//   1. tabCapture 拿到音轨第 1 步立即 sourceNode.connect(audioCtx.destination) 恢复扬声器原声防静音；
//   2. AudioWorkletNode（pcm-worklet.js）重采样 16kHz 单声道 PCM 写入 Float32Array(16000 * 30) 环形缓冲；
//   3. OFFSCREEN_RING_SLICE_WAV：按 [sampleStart, sampleEnd] 或回溯 durationMs 切出 16kHz 16-bit WAV Base64，
//      前后施加 150ms 线性淡入淡出防爆音（无活跃缓冲时如实返回错误，绝不合成假正弦混入 Anki 制卡）；
//   4. 主引擎 local-mlx（默认 http://127.0.0.1:8090）：优先 ws://.../v1/audio/stream 流式推送 200ms Int16 PCM，
//      自动降级 POST /v1/audio/transcriptions（RMS>=0.004 门控 + 1.8s 微批 + 0.3s 左重叠 + maxInFlight=1 单飞锁）+ 四层防幻觉；
//   5. 兜底引擎 browser-soda（:8090 未启动时 auto 无缝切换）：MediaStreamAudioDestinationNode 恒定 live 音轨
//      调用 sr.start(destTrack) + processLocally=true + onend 自动重连；800ms 内抛 not-allowed / service-not-allowed
//      则经 Port jp-live-asr 上报 fallbackToVisibleHost: true 交由可见 sidepanel.html 接管。

(function (global) {
  'use strict';

  const ASR_SAMPLE_RATE = 16000;
  const RING_DURATION_SEC = 30;
  const RING_CAPACITY_SAMPLES = ASR_SAMPLE_RATE * RING_DURATION_SEC; // 480,000 samples
  const DEFAULT_FADE_MS = 150;
  const DEFAULT_ASR_BASE_URL = 'http://127.0.0.1:8090';

  // 微批与语音门控常量
  const RMS_VOICE_THRESHOLD = 0.004;
  const BATCH_TARGET_SAMPLES = Math.round(ASR_SAMPLE_RATE * 1.8); // 1.8s = 28,800 samples
  const BATCH_MIN_SAMPLES = Math.round(ASR_SAMPLE_RATE * 0.6);    // 0.6s 最短有效语音
  const LEFT_OVERLAP_SAMPLES = Math.round(ASR_SAMPLE_RATE * 0.3); // 0.3s = 4,800 samples
  const MAX_IN_FLIGHT = 1;
  const MLX_HTTP_TIMEOUT_MS = 8000;
  const MLX_WS_MAX_RECONNECTS = 5;
  const SODA_FAST_FAIL_WINDOW_MS = 800;

  // 第四层防幻觉：日语 YouTube / Whisper 典型低能量短句幻觉词表与连续复读正则
  const JP_HALLUCINATION_SUBSTRINGS = [
    'ご視聴ありがとうございました',
    'ご視聴ありがとうございます',
    'チャンネル登録',
    '高評価',
    '字幕作成',
    'お疲れ様でした',
    '字幕は自動生成',
    'ご清聴ありがとうございました',
    'Amara.org',
    'Subtitles by',
    'Thank you for watching',
  ];
  const JP_REPEAT_LOOP_RE = /(..+?)\1{3,}|(.)\2{6,}/u;
  const NOISE_BRACKET_ONLY_RE = /^[\s\p{P}♪♫♬〜ー・]+$/u;
  const STANDALONE_NOISE_TAG_RE = /^\s*(?:\[(?:音楽|拍手|笑い|無音|BGM|Music)\]|\((?:音楽|拍手|笑い|無音|BGM|Music)\))\s*$/iu;

  // —— 基础 WAV 编码与线性淡入淡出（优先复用 __JP_OFFSCREEN_RECORDER__，单测独立加载时自带完整实现）——
  function writeAscii(view, offset, text) {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i) & 0xff);
  }

  function encodeMonoPcm16Wav(samplesFloat32, sampleRate) {
    const rec = global && global.__JP_OFFSCREEN_RECORDER__;
    if (rec && typeof rec.encodeMonoPcm16Wav === 'function') {
      return rec.encodeMonoPcm16Wav(samplesFloat32, sampleRate);
    }
    sampleRate = Number(sampleRate) || ASR_SAMPLE_RATE;
    const samples = samplesFloat32 instanceof Float32Array
      ? samplesFloat32
      : Float32Array.from(Array.isArray(samplesFloat32) ? samplesFloat32 : []);
    const dataLen = samples.length * 2;
    const buf = new ArrayBuffer(44 + dataLen);
    const view = new DataView(buf);
    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataLen, true);
    writeAscii(view, 8, 'WAVE');
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeAscii(view, 36, 'data');
    view.setUint32(40, dataLen, true);
    for (let i = 0; i < samples.length; i++) {
      let s = Number(samples[i]) || 0;
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return new Uint8Array(buf);
  }

  function float32ToInt16Buffer(samplesFloat32) {
    const samples = samplesFloat32 instanceof Float32Array
      ? samplesFloat32
      : Float32Array.from(Array.isArray(samplesFloat32) ? samplesFloat32 : []);
    const out = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      let s = Number(samples[i]) || 0;
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      out[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    return out;
  }

  function bytesToBase64(bytes) {
    try {
      if (typeof btoa === 'function') {
        let bin = '';
        const CHUNK = 0x8000;
        for (let i = 0; i < bytes.length; i += CHUNK) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
        }
        return btoa(bin);
      }
    } catch (_) {}
    if (typeof Buffer !== 'undefined' && typeof Buffer.from === 'function') {
      return Buffer.from(bytes).toString('base64');
    }
    const T = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const b0 = bytes[i];
      const b1 = bytes[i + 1];
      const b2 = bytes[i + 2];
      out += T[b0 >> 2] + T[((b0 & 3) << 4) | ((b1 == null ? 0 : b1) >> 4)];
      out += b1 == null ? '=' : T[((b1 & 15) << 2) | ((b2 == null ? 0 : b2) >> 6)];
      out += b2 == null ? '=' : T[b2 & 63];
    }
    return out;
  }

  // 前后各施加 150ms 线性淡入淡出防切片边缘爆音（入参零突变）
  function applyLinearFadeInOut(samplesFloat32, sampleRate, fadeMs) {
    const sr = Number(sampleRate) > 0 ? Number(sampleRate) : ASR_SAMPLE_RATE;
    const fMs = fadeMs == null ? DEFAULT_FADE_MS : Math.max(0, Number(fadeMs) || 0);
    const src = samplesFloat32 instanceof Float32Array
      ? samplesFloat32
      : Float32Array.from(Array.isArray(samplesFloat32) ? samplesFloat32 : []);
    const out = src.slice();
    const len = out.length;
    if (len < 4 || fMs <= 0) return out;
    const requestedFade = Math.round((fMs / 1000) * sr);
    const fadeLen = Math.min(requestedFade, Math.floor(len / 2));
    if (fadeLen <= 0) return out;
    for (let i = 0; i < fadeLen; i++) {
      const gain = i / fadeLen;
      out[i] *= gain;
      out[len - 1 - i] *= gain;
    }
    return out;
  }

  function computeRms(samples) {
    if (!samples || !samples.length) return 0;
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
      const v = Number(samples[i]) || 0;
      sum += v * v;
    }
    return Math.sqrt(sum / samples.length);
  }

  // —— 30s 16kHz 单声道 Float32Array 环形缓冲器 ——
  function createPcmRingBuffer(capacitySamples, sampleRate) {
    const sr = Number(sampleRate) > 0 ? Number(sampleRate) : ASR_SAMPLE_RATE;
    const cap = Number(capacitySamples) > 0 ? Math.floor(Number(capacitySamples)) : RING_CAPACITY_SAMPLES;
    const ring = new Float32Array(cap);
    let writePos = 0;
    let filled = 0;
    let totalSamplesWritten = 0;

    function write(chunk) {
      const src = chunk instanceof Float32Array
        ? chunk
        : Float32Array.from(Array.isArray(chunk) ? chunk : []);
      const n = src.length;
      if (!n) {
        return { sampleStart: totalSamplesWritten, sampleEnd: totalSamplesWritten, written: 0 };
      }
      // 若单块超过总容量，只保留末尾 cap 个样本
      const slice = n > cap ? src.subarray(n - cap) : src;
      const len = slice.length;
      const firstPart = Math.min(len, cap - writePos);
      ring.set(slice.subarray(0, firstPart), writePos);
      if (len > firstPart) {
        ring.set(slice.subarray(firstPart), 0);
      }
      writePos = (writePos + len) % cap;
      filled = Math.min(cap, filled + len);
      const start = totalSamplesWritten;
      totalSamplesWritten += n;
      return { sampleStart: start, sampleEnd: totalSamplesWritten, written: len };
    }

    function sliceSamples(opts) {
      const o = opts && typeof opts === 'object' ? opts : {};
      if (filled <= 0) {
        return {
          ok: false,
          error: 'NO_ACTIVE_RING_BUFFER',
          samples: new Float32Array(0),
          sampleStart: 0,
          sampleEnd: 0,
          durationMs: 0,
        };
      }
      const earliest = totalSamplesWritten - filled;
      const latest = totalSamplesWritten;
      let s0;
      let s1;
      const hasRange = o.sampleStart != null && o.sampleEnd != null &&
        Number.isFinite(Number(o.sampleStart)) && Number.isFinite(Number(o.sampleEnd)) &&
        Number(o.sampleEnd) > Number(o.sampleStart);

      if (hasRange) {
        s0 = Math.max(earliest, Math.floor(Number(o.sampleStart)));
        s1 = Math.min(latest, Math.ceil(Number(o.sampleEnd)));
      } else {
        const durMs = Math.max(200, Math.min(RING_DURATION_SEC * 1000, Number(o.durationMs) || 3500));
        const need = Math.min(filled, Math.max(1, Math.round((durMs / 1000) * sr)));
        s1 = latest;
        s0 = Math.max(earliest, s1 - need);
      }

      if (s1 <= s0) {
        return {
          ok: false,
          error: 'RING_RANGE_EXPIRED',
          samples: new Float32Array(0),
          sampleStart: s0,
          sampleEnd: s1,
          durationMs: 0,
        };
      }

      const outLen = s1 - s0;
      const out = new Float32Array(outLen);
      // 计算 s0 在环形数组中的物理起点：latest 对应物理位置 writePos
      const backFromHead = latest - s0;
      let readPos = (writePos - backFromHead) % cap;
      if (readPos < 0) readPos += cap;

      const firstCopy = Math.min(outLen, cap - readPos);
      out.set(ring.subarray(readPos, readPos + firstCopy), 0);
      if (outLen > firstCopy) {
        out.set(ring.subarray(0, outLen - firstCopy), firstCopy);
      }

      return {
        ok: true,
        samples: out,
        sampleStart: s0,
        sampleEnd: s1,
        durationMs: Math.round((outLen / sr) * 1000),
      };
    }

    function sliceWav(opts) {
      const o = opts && typeof opts === 'object' ? opts : {};
      const raw = sliceSamples(o);
      if (!raw.ok || !raw.samples.length) {
        return {
          ok: false,
          error: raw.error || 'NO_ACTIVE_RING_BUFFER',
          captureMode: 'failed',
        };
      }
      const fadeMs = o.fadeMs == null ? DEFAULT_FADE_MS : Math.max(0, Number(o.fadeMs) || 0);
      const faded = applyLinearFadeInOut(raw.samples, sr, fadeMs);
      const wavBytes = encodeMonoPcm16Wav(faded, sr);
      const base64 = bytesToBase64(wavBytes);
      return {
        ok: true,
        mimeType: 'audio/wav',
        base64: base64,
        dataUrl: 'data:audio/wav;base64,' + base64,
        durationMs: raw.durationMs,
        byteLength: wavBytes.length,
        sampleRate: sr,
        sampleStart: raw.sampleStart,
        sampleEnd: raw.sampleEnd,
        fadeMs: fadeMs,
        captureMode: 'offscreen-ringbuffer',
      };
    }

    function clear() {
      ring.fill(0);
      writePos = 0;
      filled = 0;
      totalSamplesWritten = 0;
    }

    return {
      capacity: cap,
      sampleRate: sr,
      get filled() { return filled; },
      get totalSamplesWritten() { return totalSamplesWritten; },
      get rawBuffer() { return ring; },
      write,
      sliceSamples,
      sliceWav,
      clear,
    };
  }

  // —— 四层日语防幻觉纯函数套件 ——
  function normalizeAsrBaseUrl(rawUrl) {
    const trimmed = String(rawUrl || '').trim() || DEFAULT_ASR_BASE_URL;
    return trimmed.replace(/\/+$/, '').replace(/\/v1$/i, '');
  }

  function toAsrWebSocketUrl(rawUrl) {
    const base = normalizeAsrBaseUrl(rawUrl);
    const wsBase = base.replace(/^http:\/\//i, 'ws://').replace(/^https:\/\//i, 'wss://');
    return wsBase + '/v1/audio/stream?lang=ja&condition_on_previous_text=false';
  }

  function buildMlxTranscriptionParams(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const speechRatio = Number(o.speechRatio);
    const rawHotwords = Array.isArray(o.hotwords) ? o.hotwords : [];
    // 第三层：initial_prompt 严禁写完整句子，仅当有效语音占比 > 35% 时注入专名/主播热词
    let initialPrompt = '';
    if (Number.isFinite(speechRatio) && speechRatio > 0.35 && rawHotwords.length > 0) {
      initialPrompt = rawHotwords
        .map((w) => String(w || '').replace(/[。！？!?\r\n]+/g, '').trim())
        .filter(Boolean)
        .slice(0, 12)
        .join('、')
        .slice(0, 120);
    }
    return {
      model: String(o.model || 'kotoba-whisper-v2.0-mlx'),
      language: 'ja',
      response_format: 'json',
      temperature: '0',
      condition_on_previous_text: 'false',
      no_speech_threshold: '0.6',
      logprob_threshold: '-1.0',
      compression_ratio_threshold: '2.2',
      initial_prompt: initialPrompt,
    };
  }

  function filterAsrHallucination(text, meta) {
    const m = meta && typeof meta === 'object' ? meta : {};
    const rms = m.rms == null ? 0.02 : Number(m.rms);
    const durationMs = m.durationMs == null ? 3000 : Number(m.durationMs);

    // 第一层：客户端静音门控
    if (m.enforceRmsGate && Number.isFinite(rms) && rms < RMS_VOICE_THRESHOLD) {
      return { accepted: false, reason: 'silent-rms-gate', cleanedText: '' };
    }

    const raw = String(text == null ? '' : text).trim();
    if (!raw || STANDALONE_NOISE_TAG_RE.test(raw) || NOISE_BRACKET_ONLY_RE.test(raw)) {
      return { accepted: false, reason: 'empty-or-noise', cleanedText: '' };
    }

    // 第四层 A：连续复读正则熔断（如「そうですねそうですねそうですねそうですね」）
    if (JP_REPEAT_LOOP_RE.test(raw)) {
      return { accepted: false, reason: 'repeat-loop', cleanedText: '' };
    }

    // 第四层 B：低能量或短时长（<2.5s 或 rms<0.012）拦截典型日语 YouTube 幻觉句
    const isShortOrLowEnergy = (Number.isFinite(durationMs) && durationMs < 2500) ||
      (Number.isFinite(rms) && rms < 0.012);
    if (isShortOrLowEnergy) {
      for (let i = 0; i < JP_HALLUCINATION_SUBSTRINGS.length; i++) {
        if (raw.indexOf(JP_HALLUCINATION_SUBSTRINGS[i]) !== -1) {
          return { accepted: false, reason: 'short-low-energy-hallucination', cleanedText: '' };
        }
      }
    }

    return { accepted: true, reason: 'ok', cleanedText: raw };
  }

  // 运行时探测浏览器本地 SODA 能力（严禁 UA 版本号硬判断）
  function detectBrowserSodaSupport(win) {
    const w = win || global;
    const SR = (w && (w.SpeechRecognition || w.webkitSpeechRecognition)) || null;
    const hasConstructor = typeof SR === 'function';
    const hasAvailableApi = Boolean(hasConstructor && typeof SR.available === 'function');
    const hasInstallApi = Boolean(hasConstructor && typeof SR.install === 'function');
    const hasProcessLocally = Boolean(hasConstructor && SR.prototype && ('processLocally' in SR.prototype));
    return {
      SR,
      supported: hasConstructor,
      canLocalTrack: Boolean(hasConstructor && hasAvailableApi && hasProcessLocally),
      hasAvailableApi,
      hasInstallApi,
      hasProcessLocally,
    };
  }

  // —— Port jp-live-asr 与 SW 消息通信管理 ——
  let livePort = null;
  let activeSession = null;
  let cueSeq = 0;

  function connectSwPort() {
    try {
      if (livePort) return livePort;
      if (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.connect === 'function') {
        const p = chrome.runtime.connect({ name: 'jp-live-asr' });
        livePort = p;
        if (p && p.onMessage && typeof p.onMessage.addListener === 'function') {
          p.onMessage.addListener(function (msg) {
            handleAsrControlMessage(msg, function (resp) {
              try {
                if (msg && msg.reqId != null) {
                  p.postMessage(Object.assign({ reqId: msg.reqId, type: 'ASR_CONTROL_ACK' }, resp));
                }
              } catch (_) {}
            });
          });
        }
        if (p && p.onDisconnect && typeof p.onDisconnect.addListener === 'function') {
          p.onDisconnect.addListener(function () {
            if (livePort === p) livePort = null;
          });
        }
        return p;
      }
    } catch (_) {
      livePort = null;
    }
    return null;
  }

  function postToSw(payload) {
    let postedViaPort = false;
    const port = connectSwPort();
    if (port && typeof port.postMessage === 'function') {
      try {
        port.postMessage(payload);
        postedViaPort = true;
      } catch (_) {}
    }
    if (!postedViaPort && typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      try {
        if (payload && payload.type === 'LIVE_CUE' && payload.cue) {
          chrome.runtime.sendMessage({
            type: 'LIVE_CUE_INGEST',
            tabId: payload.tabId,
            cue: payload.cue,
            translate: Boolean(payload.cue.isFinal),
          }).catch(function () {});
        } else if (payload && payload.fallbackToVisibleHost) {
          chrome.runtime.sendMessage({
            type: 'LIVE_ASR_STATUS_UPDATE',
            tabId: payload.tabId,
            fallbackToVisibleHost: true,
            activeEngine: payload.activeEngine || 'browser-soda-visible',
            error: payload.error || '',
          }).catch(function () {});
        }
      } catch (_) {}
    }
  }

  function emitCue(session, text, isFinal, extra) {
    if (!session || !session.active) return null;
    const ex = extra && typeof extra === 'object' ? extra : {};
    const verdict = filterAsrHallucination(text, {
      rms: ex.rms == null ? session.lastVoicedRms : ex.rms,
      durationMs: ex.durationMs == null ? 2600 : ex.durationMs,
      enforceRmsGate: Boolean(ex.enforceRmsGate),
    });
    if (!verdict.accepted) return null;

    const now = Date.now();
    const sampleEnd = ex.sampleEnd != null ? ex.sampleEnd : session.ring.totalSamplesWritten;
    const estDurMs = Math.max(400, Math.min(12000, Number(ex.durationMs) || 2800));
    const sampleStart = ex.sampleStart != null
      ? ex.sampleStart
      : Math.max(0, sampleEnd - Math.round((estDurMs / 1000) * ASR_SAMPLE_RATE));

    const cue = {
      id: ex.id || ('asr-' + session.sessionId + '-' + (++cueSeq)),
      tabId: session.tabId,
      text: verdict.cleanedText,
      isFinal: Boolean(isFinal),
      engine: session.activeEngine,
      source: 'live-asr',
      ts: now,
      sampleStart: sampleStart,
      sampleEnd: sampleEnd,
      durationMs: Math.round(((sampleEnd - sampleStart) / ASR_SAMPLE_RATE) * 1000) || estDurMs,
    };
    session.lastCueAt = now;
    postToSw({ type: 'LIVE_CUE', tabId: session.tabId, cue: cue });
    return cue;
  }

  // —— 单会话控制器：管理 tabCapture 音频图 + 30s 环形缓冲 + MLX / SODA 双引擎 ——
  async function startAsrSession(params) {
    const p = params && typeof params === 'object' ? params : {};
    const tabId = p.tabId != null ? Number(p.tabId) : null;
    const streamId = String(p.streamId == null ? '' : p.streamId).trim();
    const requestedEngine = ['auto', 'local-mlx', 'browser-soda'].indexOf(p.engine) >= 0 ? p.engine : 'auto';
    const asrBaseUrl = normalizeAsrBaseUrl(p.asrBaseUrl || DEFAULT_ASR_BASE_URL);
    const hotwords = Array.isArray(p.hotwords) ? p.hotwords : [];

    // 同 tab 幂等复用或先优雅关闭旧会话
    if (activeSession && activeSession.active) {
      if (tabId != null && activeSession.tabId === tabId && (!streamId || activeSession.streamId === streamId)) {
        return getAsrSessionStatus();
      }
      await stopAsrSession();
    }

    const session = {
      sessionId: Date.now().toString(36),
      active: true,
      tabId: tabId,
      streamId: streamId,
      requestedEngine: requestedEngine,
      activeEngine: requestedEngine === 'browser-soda' ? 'browser-soda' : 'local-mlx',
      transportMode: 'initializing',
      asrBaseUrl: asrBaseUrl,
      hotwords: hotwords,
      fallbackToVisibleHost: false,
      ring: createPcmRingBuffer(RING_CAPACITY_SAMPLES, ASR_SAMPLE_RATE),
      stream: null,
      audioCtx: null,
      sourceNode: null,
      workletNode: null,
      scriptProcessor: null,
      silentSink: null,
      destNode: null,
      destTrack: null,
      ws: null,
      wsReconnectTimer: null,
      wsReconnectAttempts: 0,
      sr: null,
      inFlightCount: 0,
      voicedChunks: [],
      voicedSamplesCount: 0,
      voicedFrameCount: 0,
      totalFrameCount: 0,
      silenceHangoverFrames: 0,
      batchStartSample: 0,
      lastVoicedRms: 0.02,
      startedAt: Date.now(),
      lastCueAt: 0,
    };
    activeSession = session;

    // 1. 建立 tabCapture 媒体流并第 1 步直连扬声器恢复原声（防静音）
    const md = (typeof navigator !== 'undefined' && navigator && navigator.mediaDevices) ? navigator.mediaDevices : null;
    if (streamId && md && typeof md.getUserMedia === 'function') {
      try {
        const stream = await md.getUserMedia({
          audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
        });
        session.stream = stream;
        const Ctx = global.AudioContext || global.webkitAudioContext || null;
        if (Ctx) {
          const audioCtx = new Ctx();
          session.audioCtx = audioCtx;
          const sourceNode = audioCtx.createMediaStreamSource(stream);
          session.sourceNode = sourceNode;
          // 【铁律第 1 步】立即直连 destination 恢复网页外放原声！
          if (audioCtx.destination) {
            sourceNode.connect(audioCtx.destination);
          }
          if (typeof audioCtx.resume === 'function') {
            try { await audioCtx.resume(); } catch (_) {}
          }

          // 恒定 live 音轨桥接（供 SODA start(destTrack) 使用，避免短暂静音 muted 断流）
          if (typeof audioCtx.createMediaStreamDestination === 'function') {
            try {
              const destNode = audioCtx.createMediaStreamDestination();
              sourceNode.connect(destNode);
              session.destNode = destNode;
              const tracks = destNode.stream && typeof destNode.stream.getAudioTracks === 'function'
                ? destNode.stream.getAudioTracks() : [];
              session.destTrack = tracks[0] || null;
            } catch (_) {}
          }

          // 0 增益静音驱动汇点
          const silentSink = audioCtx.createGain();
          silentSink.gain.value = 0;
          if (audioCtx.destination) silentSink.connect(audioCtx.destination);
          session.silentSink = silentSink;

          // 优先挂载 AudioWorkletNode (pcm-worklet.js)，不可用则降级 ScriptProcessorNode
          let workletMounted = false;
          if (audioCtx.audioWorklet && typeof audioCtx.audioWorklet.addModule === 'function' &&
              typeof AudioWorkletNode === 'function') {
            try {
              const workletUrl = (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.getURL === 'function')
                ? chrome.runtime.getURL('src/background/pcm-worklet.js')
                : 'pcm-worklet.js';
              await audioCtx.audioWorklet.addModule(workletUrl);
              const wn = new AudioWorkletNode(audioCtx, 'jp-pcm-capture-worklet');
              wn.port.onmessage = function (ev) {
                const d = ev && ev.data;
                if (d && d.type === 'PCM_CHUNK' && d.samples) {
                  onPcmChunk16k(session, d.samples, d.rms, d.voiceBandRatio);
                }
              };
              sourceNode.connect(wn);
              wn.connect(silentSink);
              session.workletNode = wn;
              workletMounted = true;
            } catch (_) {
              workletMounted = false;
            }
          }

          if (!workletMounted && typeof audioCtx.createScriptProcessor === 'function') {
            const sp = audioCtx.createScriptProcessor(4096, 1, 1);
            const rsState = { phase: 0, hasPrev: false, prevSample: 0 };
            const wkCore = global.__JP_PCM_WORKLET_CORE__;
            sp.onaudioprocess = function (ev) {
              if (!session.active) return;
              const ch = ev && ev.inputBuffer && ev.inputBuffer.getChannelData ? ev.inputBuffer.getChannelData(0) : null;
              if (!ch || !ch.length) return;
              const inRate = audioCtx.sampleRate || 48000;
              let pcm16k;
              if (wkCore && typeof wkCore.downsampleTo16kMono === 'function') {
                pcm16k = wkCore.downsampleTo16kMono(ch, inRate, rsState);
              } else {
                const ratio = inRate / ASR_SAMPLE_RATE;
                const outLen = Math.max(1, Math.floor(ch.length / ratio));
                pcm16k = new Float32Array(outLen);
                for (let i = 0; i < outLen; i++) pcm16k[i] = ch[Math.min(ch.length - 1, Math.floor(i * ratio))];
              }
              const rms = computeRms(pcm16k);
              onPcmChunk16k(session, pcm16k, rms, 0.5);
            };
            sourceNode.connect(sp);
            sp.connect(silentSink);
            session.scriptProcessor = sp;
          }
        }
      } catch (err) {
        session.captureError = String((err && err.message) || err);
      }
    }

    // 2. 启动转写引擎（local-mlx 优先，失败时 auto 自动无缝切换 browser-soda）
    if (requestedEngine === 'browser-soda') {
      await startBrowserSodaEngine(session);
    } else {
      const mlxOk = await startLocalMlxEngine(session);
      if (!mlxOk && requestedEngine === 'auto' && session.active) {
        session.activeEngine = 'browser-soda';
        postToSw({
          type: 'ASR_STATUS',
          tabId: session.tabId,
          active: true,
          activeEngine: 'browser-soda',
          fallbackReason: 'mlx-unreachable',
        });
        await startBrowserSodaEngine(session);
      }
    }

    const st = getAsrSessionStatus();
    postToSw(Object.assign({ type: 'ASR_STATUS' }, st));
    return st;
  }

  // 处理每 200ms 的 16kHz PCM 帧：写入 30s 环形缓冲 + 驱动 MLX WS 或 HTTP 微批
  function onPcmChunk16k(session, samplesRaw, rmsRaw, voiceBandRatio) {
    if (!session || !session.active) return;
    const samples = samplesRaw instanceof Float32Array ? samplesRaw : Float32Array.from(samplesRaw || []);
    if (!samples.length) return;

    const writeInfo = session.ring.write(samples);
    const rms = Number.isFinite(Number(rmsRaw)) ? Number(rmsRaw) : computeRms(samples);
    const bandOk = voiceBandRatio == null || Number(voiceBandRatio) >= 0.12;
    const isVoiced = rms >= RMS_VOICE_THRESHOLD && bandOk;

    session.totalFrameCount++;
    if (isVoiced) {
      session.voicedFrameCount++;
      session.lastVoicedRms = rms;
      session.silenceHangoverFrames = 2; // 400ms 尾音保持窗
    } else if (session.silenceHangoverFrames > 0) {
      session.silenceHangoverFrames--;
    }

    if (session.activeEngine !== 'local-mlx') return;

    // 模式 A：WebSocket 流式推送 200ms Int16 PCM 帧（静音帧门控丢弃防 BGM 幻觉）
    if (session.transportMode === 'mlx-ws' && session.ws && session.ws.readyState === 1) {
      if (isVoiced || session.silenceHangoverFrames > 0) {
        const pcm16 = float32ToInt16Buffer(samples);
        try { session.ws.send(pcm16.buffer); } catch (_) {}
      }
      return;
    }

    // 模式 B：OpenAI 兼容 HTTP POST /v1/audio/transcriptions（RMS 门控 + 1.8s 微批 + 0.3s 左重叠 + maxInFlight=1）
    if (session.transportMode === 'mlx-http') {
      if (isVoiced || (session.voicedSamplesCount > 0 && session.silenceHangoverFrames > 0)) {
        if (session.voicedSamplesCount === 0) {
          session.batchStartSample = Math.max(0, writeInfo.sampleStart - LEFT_OVERLAP_SAMPLES);
        }
        session.voicedChunks.push(samples);
        session.voicedSamplesCount += samples.length;
      }

      const pauseFlush = !isVoiced && session.silenceHangoverFrames === 0 && session.voicedSamplesCount >= BATCH_MIN_SAMPLES;
      const fullBatch = session.voicedSamplesCount >= BATCH_TARGET_SAMPLES;

      if ((fullBatch || pauseFlush) && session.inFlightCount < MAX_IN_FLIGHT) {
        flushHttpMicroBatch(session, writeInfo.sampleEnd);
      } else if (session.voicedSamplesCount > BATCH_TARGET_SAMPLES * 2) {
        // 单飞锁忙碌期间防慢帧无限堆积：仅保留最近 1.8s 语音窗
        const keepChunks = [];
        let acc = 0;
        for (let i = session.voicedChunks.length - 1; i >= 0; i--) {
          keepChunks.unshift(session.voicedChunks[i]);
          acc += session.voicedChunks[i].length;
          if (acc >= BATCH_TARGET_SAMPLES) break;
        }
        session.voicedChunks = keepChunks;
        session.voicedSamplesCount = acc;
        session.batchStartSample = Math.max(0, writeInfo.sampleEnd - acc - LEFT_OVERLAP_SAMPLES);
      }
    }
  }

  async function flushHttpMicroBatch(session, sampleEnd) {
    if (!session || !session.active || session.inFlightCount >= MAX_IN_FLIGHT) return;
    const sampleStart = session.batchStartSample;
    session.voicedChunks = [];
    session.voicedSamplesCount = 0;

    // 直接从环形缓冲切出含 0.3s 左重叠的连续 PCM 段
    const slice = session.ring.sliceSamples({ sampleStart: sampleStart, sampleEnd: sampleEnd });
    if (!slice.ok || slice.samples.length < Math.round(ASR_SAMPLE_RATE * 0.25)) return;

    const clipRms = computeRms(slice.samples);
    if (clipRms < RMS_VOICE_THRESHOLD) return; // 第一层：静音直接丢弃

    const wavBytes = encodeMonoPcm16Wav(slice.samples, ASR_SAMPLE_RATE);
    const speechRatio = session.totalFrameCount > 0 ? session.voicedFrameCount / session.totalFrameCount : 0.5;
    const mlxParams = buildMlxTranscriptionParams({ speechRatio: speechRatio, hotwords: session.hotwords });

    session.inFlightCount++;
    let httpTimer = null;
    try {
      const fd = new FormData();
      const blob = new Blob([wavBytes], { type: 'audio/wav' });
      fd.append('file', blob, 'chunk.wav');
      Object.keys(mlxParams).forEach(function (k) {
        if (mlxParams[k] !== '') fd.append(k, String(mlxParams[k]));
      });

      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      if (ctrl) {
        httpTimer = setTimeout(function () {
          try { ctrl.abort(); } catch (_) {}
        }, MLX_HTTP_TIMEOUT_MS);
      }

      const resp = await fetch(session.asrBaseUrl + '/v1/audio/transcriptions', {
        method: 'POST',
        body: fd,
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (httpTimer) { clearTimeout(httpTimer); httpTimer = null; }
      if (!resp || !resp.ok) {
        throw new Error('MLX HTTP ' + (resp ? resp.status : 'ERR'));
      }
      session.httpFailCount = 0;
      const data = await resp.json();
      const text = data && typeof data.text === 'string' ? data.text : '';
      if (text && session.active) {
        emitCue(session, text, true, {
          rms: clipRms,
          sampleStart: slice.sampleStart,
          sampleEnd: slice.sampleEnd,
          durationMs: slice.durationMs,
        });
      }
    } catch (err) {
      if (httpTimer) { clearTimeout(httpTimer); httpTimer = null; }
      session.httpFailCount = (session.httpFailCount || 0) + 1;
      // 连续网络异常且处于 auto 模式 → 无缝降级至浏览器本地 SODA
      if (session.httpFailCount >= 2 && session.requestedEngine === 'auto' && session.active) {
        session.activeEngine = 'browser-soda';
        session.fallbackReason = 'mlx-http-failed:' + String((err && err.message) || 'err');
        postToSw({
          type: 'ASR_STATUS',
          tabId: session.tabId,
          active: true,
          activeEngine: 'browser-soda',
          transportMode: 'browser-soda',
          fallbackReason: session.fallbackReason,
          error: session.fallbackReason,
        });
        startBrowserSodaEngine(session).catch(function () {});
      }
    } finally {
      if (httpTimer) { clearTimeout(httpTimer); httpTimer = null; }
      session.inFlightCount = Math.max(0, session.inFlightCount - 1);
    }
  }

  function scheduleMlxWsReconnect(session) {
    if (!session || !session.active || session.activeEngine !== 'local-mlx') return;
    if (session.wsReconnectTimer) return;
    if ((session.wsReconnectAttempts || 0) >= MLX_WS_MAX_RECONNECTS) return;
    const attempt = (session.wsReconnectAttempts || 0) + 1;
    session.wsReconnectAttempts = attempt;
    const delayMs = Math.min(24000, 3000 * Math.pow(2, attempt - 1));
    session.wsReconnectTimer = setTimeout(function () {
      session.wsReconnectTimer = null;
      if (!session.active || session.activeEngine !== 'local-mlx' || session.transportMode === 'mlx-ws') return;
      connectMlxWebSocket(session).then(function (ok) {
        if (ok && session.active) {
          session.wsReconnectAttempts = 0;
          postToSw({
            type: 'ASR_STATUS',
            tabId: session.tabId,
            active: true,
            activeEngine: 'local-mlx',
            transportMode: 'mlx-ws',
            fallbackReason: '',
          });
        } else if (session.active && session.activeEngine === 'local-mlx') {
          scheduleMlxWsReconnect(session);
        }
      }).catch(function () {});
    }, delayMs);
  }

  function connectMlxWebSocket(session) {
    if (typeof WebSocket !== 'function' || !session || !session.active) return Promise.resolve(false);
    return new Promise(function (resolve) {
      let settled = false;
      let ws = null;
      const finish = function (ok) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(ok);
      };
      const timer = setTimeout(function () {
        try { if (ws) ws.close(); } catch (_) {}
        finish(false);
      }, 1100);
      try {
        ws = new WebSocket(toAsrWebSocketUrl(session.asrBaseUrl));
        ws.binaryType = 'arraybuffer';
        ws.onopen = function () {
          session.ws = ws;
          session.transportMode = 'mlx-ws';
          session.wsReconnectAttempts = 0;
          try {
            ws.send(JSON.stringify({
              type: 'config',
              language: 'ja',
              sample_rate: ASR_SAMPLE_RATE,
              condition_on_previous_text: false,
              no_speech_threshold: 0.6,
            }));
          } catch (_) {}
          finish(true);
        };
        ws.onmessage = function (ev) {
          if (!session.active) return;
          try {
            const payload = typeof ev.data === 'string' ? JSON.parse(ev.data) : null;
            if (!payload || !payload.text) return;
            const isFinal = payload.type === 'final' || payload.is_final === true || payload.final === true;
            emitCue(session, payload.text, isFinal, {
              durationMs: Number(payload.durationMs || payload.duration_ms) || 2400,
            });
          } catch (_) {}
        };
        ws.onerror = function () { finish(false); };
        ws.onclose = function () {
          if (!settled) {
            finish(false);
            return;
          }
          if (session.active && session.ws === ws && session.activeEngine === 'local-mlx') {
            // 运行中 WS 断开 → 立即切 HTTP 微批保连续性，同时后台指数退避尝试恢复 WS 低延迟流
            session.ws = null;
            session.transportMode = 'mlx-http';
            session.fallbackReason = 'mlx-ws-closed';
            postToSw({
              type: 'ASR_STATUS',
              tabId: session.tabId,
              active: true,
              activeEngine: 'local-mlx',
              transportMode: 'mlx-http',
              fallbackReason: session.fallbackReason,
            });
            scheduleMlxWsReconnect(session);
          }
        };
      } catch (_) {
        finish(false);
      }
    });
  }

  // 主引擎启动：先探活 :8090 并尝试 WS /v1/audio/stream，不支持 WS 则退回 HTTP /v1/audio/transcriptions
  async function startLocalMlxEngine(session) {
    if (!session || !session.active) return false;
    session.activeEngine = 'local-mlx';

    // 1. 尝试 WebSocket 流式接口（1100ms 建连超时）
    if (typeof WebSocket === 'function') {
      const wsConnected = await connectMlxWebSocket(session);
      if (wsConnected) {
        postToSw({
          type: 'ASR_STATUS',
          tabId: session.tabId,
          active: true,
          activeEngine: 'local-mlx',
          transportMode: 'mlx-ws',
        });
        return true;
      }
    }

    // 2. 探测 HTTP 端点连通性（/health 或 /v1/models，900ms 超时并记录延迟 telemetry）
    if (typeof fetch === 'function') {
      const probeT0 = Date.now();
      const reachable = await probeMlxHttpEndpoint(session.asrBaseUrl, 900);
      session.probeLatencyMs = Date.now() - probeT0;
      if (reachable) {
        session.transportMode = 'mlx-http';
        postToSw({
          type: 'ASR_STATUS',
          tabId: session.tabId,
          active: true,
          activeEngine: 'local-mlx',
          transportMode: 'mlx-http',
          probeLatencyMs: session.probeLatencyMs,
        });
        return true;
      }
    }

    session.transportMode = 'mlx-unavailable';
    return false;
  }

  async function probeMlxHttpEndpoint(baseUrl, timeoutMs) {
    if (typeof fetch !== 'function') return false;
    const base = normalizeAsrBaseUrl(baseUrl);
    const urls = [base + '/health', base + '/v1/models'];
    for (let i = 0; i < urls.length; i++) {
      let timer = null;
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, timeoutMs || 900);
        const r = await fetch(urls[i], {
          method: 'GET',
          signal: ctrl ? ctrl.signal : undefined,
        });
        if (timer) clearTimeout(timer);
        if (r && (r.ok || r.status === 404 || r.status === 405)) {
          // 端口有 HTTP 服务响应（即使未实现 /health 但实现了 /v1/audio/transcriptions）
          return true;
        }
      } catch (_) {
        if (timer) clearTimeout(timer);
      }
    }
    return false;
  }

  // 兜底引擎：Chrome 本地 SODA（SpeechRecognition + MediaStreamAudioDestinationNode + 800ms 隐藏视图拒绝检测）
  async function startBrowserSodaEngine(session) {
    if (!session || !session.active) return false;
    const cap = detectBrowserSodaSupport(global);
    if (!cap.supported || !cap.SR) {
      session.fallbackToVisibleHost = true;
      session.transportMode = 'soda-visible-fallback';
      postToSw({
        type: 'ASR_FALLBACK_VISIBLE_HOST',
        tabId: session.tabId,
        fallbackToVisibleHost: true,
        activeEngine: 'browser-soda-visible',
        error: 'speech-recognition-unavailable-in-offscreen',
      });
      return false;
    }

    session.activeEngine = 'browser-soda';
    session.transportMode = 'browser-soda';

    const launchRecognition = function () {
      if (!session.active || session.fallbackToVisibleHost || session.activeEngine !== 'browser-soda') return;
      let sr = null;
      try {
        sr = new cap.SR();
      } catch (e) {
        session.fallbackToVisibleHost = true;
        postToSw({
          type: 'ASR_FALLBACK_VISIBLE_HOST',
          tabId: session.tabId,
          fallbackToVisibleHost: true,
          activeEngine: 'browser-soda-visible',
          error: String((e && e.message) || e),
        });
        return;
      }

      session.sr = sr;
      sr.lang = 'ja-JP';
      sr.continuous = true;
      sr.interimResults = true;
      if ('processLocally' in sr) {
        try { sr.processLocally = true; } catch (_) {}
      }

      const startedAt = Date.now();
      let gotAnyResult = false;

      sr.onresult = function (ev) {
        if (!session.active) return;
        gotAnyResult = true;
        session.sodaRestartCount = 0;
        const results = ev && ev.results ? ev.results : [];
        const startIdx = Number(ev && ev.resultIndex) || 0;
        for (let i = startIdx; i < results.length; i++) {
          const res = results[i];
          const alt = res && res[0];
          const transcript = alt && alt.transcript ? String(alt.transcript).trim() : '';
          if (!transcript) continue;
          emitCue(session, transcript, Boolean(res.isFinal), {
            id: res.isFinal ? undefined : ('soda-partial-' + session.sessionId + '-' + i),
          });
        }
      };

      sr.onerror = function (ev) {
        const errCode = String((ev && ev.error) || '');
        const elapsed = Date.now() - startedAt;
        // 【补丁 P1】Offscreen 隐藏视图 800ms 内触发 not-allowed / service-not-allowed → 移交可见 Side Panel 接管！
        if ((errCode === 'not-allowed' || errCode === 'service-not-allowed') &&
            (elapsed <= SODA_FAST_FAIL_WINDOW_MS || !gotAnyResult)) {
          session.fallbackToVisibleHost = true;
          session.transportMode = 'soda-visible-fallback';
          try { sr.abort(); } catch (_) {}
          postToSw({
            type: 'ASR_FALLBACK_VISIBLE_HOST',
            tabId: session.tabId,
            fallbackToVisibleHost: true,
            activeEngine: 'browser-soda-visible',
            error: errCode,
          });
        }
      };

      sr.onend = function () {
        if (!session.active || session.fallbackToVisibleHost || session.activeEngine !== 'browser-soda') return;
        // P2.6：SODA 重连退避上限（指数退避封顶 4000ms，连续无果超 20 次停止空转并上报状态）
        session.sodaRestartCount = (session.sodaRestartCount || 0) + 1;
        if (session.sodaRestartCount > 20) {
          session.fallbackReason = 'soda-restart-cap-reached';
          postToSw({
            type: 'ASR_STATUS',
            tabId: session.tabId,
            active: false,
            activeEngine: 'browser-soda',
            fallbackReason: session.fallbackReason,
            error: session.fallbackReason,
          });
          return;
        }
        const delayMs = Math.min(4000, 160 * Math.pow(2, Math.min(5, session.sodaRestartCount - 1)));
        setTimeout(function () {
          if (session.active && !session.fallbackToVisibleHost && session.activeEngine === 'browser-soda') {
            launchRecognition();
          }
        }, delayMs);
      };

      try {
        if (session.destTrack) {
          try {
            sr.start(session.destTrack);
          } catch (_) {
            sr.start();
          }
        } else {
          sr.start();
        }
      } catch (startErr) {
        session.fallbackToVisibleHost = true;
        session.transportMode = 'soda-visible-fallback';
        postToSw({
          type: 'ASR_FALLBACK_VISIBLE_HOST',
          tabId: session.tabId,
          fallbackToVisibleHost: true,
          activeEngine: 'browser-soda-visible',
          error: String((startErr && startErr.message) || startErr),
        });
      }
    };

    launchRecognition();
    return true;
  }

  async function stopAsrSession() {
    const s = activeSession;
    activeSession = null;
    if (!s) return { ok: true, active: false };
    s.active = false;
    try { if (s.wsReconnectTimer) { clearTimeout(s.wsReconnectTimer); s.wsReconnectTimer = null; } } catch (_) {}
    try { if (s.sr) { s.sr.onend = null; s.sr.abort(); } } catch (_) {}
    try { if (s.ws) s.ws.close(); } catch (_) {}
    try { if (s.workletNode && s.workletNode.port) s.workletNode.port.postMessage({ type: 'STOP' }); } catch (_) {}
    try { if (s.workletNode) s.workletNode.disconnect(); } catch (_) {}
    try { if (s.scriptProcessor) s.scriptProcessor.disconnect(); } catch (_) {}
    try { if (s.sourceNode) s.sourceNode.disconnect(); } catch (_) {}
    try { if (s.silentSink) s.silentSink.disconnect(); } catch (_) {}
    try {
      if (s.stream && typeof s.stream.getTracks === 'function') {
        s.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
      }
    } catch (_) {}
    try { if (s.audioCtx && typeof s.audioCtx.close === 'function') await s.audioCtx.close(); } catch (_) {}

    postToSw({
      type: 'ASR_STATUS',
      tabId: s.tabId,
      active: false,
      activeEngine: 'idle',
      fallbackToVisibleHost: false,
    });
    return { ok: true, active: false, tabId: s.tabId };
  }

  function getAsrSessionStatus(queryTabId) {
    if (!activeSession || !activeSession.active) {
      return {
        ok: true,
        active: false,
        tabId: queryTabId != null ? Number(queryTabId) : null,
        activeEngine: 'idle',
        transportMode: 'idle',
        fallbackToVisibleHost: false,
        ringBufferedMs: 0,
      };
    }
    if (queryTabId != null && activeSession.tabId != null && Number(queryTabId) !== activeSession.tabId) {
      return {
        ok: true,
        active: false,
        tabId: Number(queryTabId),
        activeEngine: 'idle',
        transportMode: 'idle',
        fallbackToVisibleHost: false,
        ringBufferedMs: 0,
      };
    }
    return {
      ok: true,
      active: true,
      tabId: activeSession.tabId,
      requestedEngine: activeSession.requestedEngine,
      activeEngine: activeSession.fallbackToVisibleHost ? 'browser-soda-visible' : activeSession.activeEngine,
      transportMode: activeSession.transportMode,
      asrBaseUrl: activeSession.asrBaseUrl,
      fallbackToVisibleHost: Boolean(activeSession.fallbackToVisibleHost),
      ringBufferedMs: Math.round((activeSession.ring.filled / ASR_SAMPLE_RATE) * 1000),
      totalSamplesWritten: activeSession.ring.totalSamplesWritten,
    };
  }

  function hasActiveRingForTab(tabId) {
    if (!activeSession || !activeSession.active || activeSession.ring.filled <= 0) return false;
    if (tabId == null || activeSession.tabId == null) return true;
    return Number(tabId) === activeSession.tabId;
  }

  function sliceActiveRingWav(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    if (!activeSession || !activeSession.active) {
      return { ok: false, error: 'NO_ACTIVE_ASR_SESSION', captureMode: 'failed' };
    }
    if (o.tabId != null && activeSession.tabId != null && Number(o.tabId) !== activeSession.tabId) {
      return { ok: false, error: 'TAB_MISMATCH', captureMode: 'failed' };
    }
    return activeSession.ring.sliceWav(o);
  }

  // 统一处理来自 SW runtime.sendMessage 或 Port jp-live-asr 的控制指令（兼容多命名变体）
  async function handleAsrControlMessage(msg, sendResponse) {
    const m = msg && typeof msg === 'object' ? msg : {};
    const t = String(m.type || '');
    let res = null;

    if (t === 'OFFSCREEN_ASR_START' || t === 'LIVE_ASR_OFFSCREEN_START' || t === 'LIVE_ASR_START' || t === 'START') {
      res = await startAsrSession(m);
    } else if (t === 'OFFSCREEN_ASR_STOP' || t === 'LIVE_ASR_OFFSCREEN_STOP' || t === 'LIVE_ASR_STOP' || t === 'STOP') {
      res = await stopAsrSession();
    } else if (t === 'OFFSCREEN_ASR_STATUS' || t === 'LIVE_ASR_OFFSCREEN_STATUS' || t === 'LIVE_ASR_STATUS' || t === 'STATUS') {
      res = getAsrSessionStatus(m.tabId);
    } else if (t === 'OFFSCREEN_RING_SLICE_WAV' || t === 'LIVE_RING_SLICE_WAV' || t === 'SLICE_WAV') {
      res = sliceActiveRingWav(m);
    } else {
      return false;
    }

    if (typeof sendResponse === 'function') {
      try { sendResponse(res); } catch (_) {}
    }
    return res;
  }

  const offscreenAsrApi = {
    ASR_SAMPLE_RATE,
    RING_DURATION_SEC,
    RING_CAPACITY_SAMPLES,
    DEFAULT_FADE_MS,
    DEFAULT_ASR_BASE_URL,
    RMS_VOICE_THRESHOLD,
    JP_HALLUCINATION_SUBSTRINGS,
    applyLinearFadeInOut,
    createPcmRingBuffer,
    normalizeAsrBaseUrl,
    toAsrWebSocketUrl,
    buildMlxTranscriptionParams,
    filterAsrHallucination,
    detectBrowserSodaSupport,
    probeMlxHttpEndpoint,
    startAsrSession,
    stopAsrSession,
    getAsrSessionStatus,
    hasActiveRingForTab,
    sliceActiveRingWav,
    handleAsrControlMessage,
  };

  global.__JP_OFFSCREEN_ASR__ = offscreenAsrApi;
  if (typeof globalThis !== 'undefined' && globalThis !== global) {
    globalThis.__JP_OFFSCREEN_ASR__ = offscreenAsrApi;
  }
  if (typeof module !== 'undefined' && module && module.exports) {
    module.exports = offscreenAsrApi;
  }

  // 浏览器扩展环境监听（注意不拦截 OFFSCREEN_RECORD_AUDIO，交由 offscreen.js 原生处理并内部调 hasActiveRingForTab）
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.runtime) {
      if (chrome.runtime.onMessage && typeof chrome.runtime.onMessage.addListener === 'function') {
        chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
          if (!msg || typeof msg.type !== 'string') return false;
          if (msg.type === 'OFFSCREEN_RECORD_AUDIO') return false;
          const handledTypes = [
            'OFFSCREEN_ASR_START', 'LIVE_ASR_OFFSCREEN_START',
            'OFFSCREEN_ASR_STOP', 'LIVE_ASR_OFFSCREEN_STOP',
            'OFFSCREEN_ASR_STATUS', 'LIVE_ASR_OFFSCREEN_STATUS',
            'OFFSCREEN_RING_SLICE_WAV',
          ];
          if (handledTypes.indexOf(msg.type) < 0) return false;
          handleAsrControlMessage(msg, sendResponse).catch(function (e) {
            try { sendResponse({ ok: false, error: String((e && e.message) || e), captureMode: 'failed' }); } catch (_) {}
          });
          return true;
        });
      }
      if (chrome.runtime.onConnect && typeof chrome.runtime.onConnect.addListener === 'function') {
        chrome.runtime.onConnect.addListener(function (port) {
          if (!port || port.name !== 'jp-live-asr') return;
          livePort = port;
          port.onMessage.addListener(function (msg) {
            handleAsrControlMessage(msg, function (resp) {
              try {
                if (msg && msg.reqId != null) {
                  port.postMessage(Object.assign({ reqId: msg.reqId, type: 'ASR_CONTROL_ACK' }, resp));
                }
              } catch (_) {}
            });
          });
          port.onDisconnect.addListener(function () {
            if (livePort === port) livePort = null;
          });
        });
      }
    }
  } catch (_) {}
})(typeof globalThis !== 'undefined' ? globalThis : self);
