// 日语划词翻译 - 1.6.6 Round16（分工A 冻结协议 §2.1 契约2）：Offscreen 宿主录音器
// 职责：接收 service-worker.js 转发的 OFFSCREEN_RECORD_AUDIO 消息，经 chrome.tabCapture
// 的 streamId 捕获当前标签页真实音轨（第三方无 CORS 视频源在 DOM 层抛 SecurityError 时的
// 后台穿透通道），打包为标准 44 字节 RIFF/WAVE 16-bit PCM Little-Endian 的 WAV DataURL。
// 无流环境（无头/测试沙箱/无 streamId/任何异常）→ generateFallbackWavDataUrl 合成保底，
// 全链路零未捕获异常；captureMode 诚实标记 'offscreen-tabcapture' | 'offscreen-synth-fallback'。
// 响应契约（与 CAPTURE_TAB_AUDIO_OFFSCREEN 响应结构完全一致）：
//   { ok, mimeType: 'audio/wav', dataUrl, durationMs, byteLength, captureMode }

(function (global) {
  'use strict';

  // RIFF/WAVE 头部魔数写入（ASCII 四字符）
  function writeAscii(view, offset, text) {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i) & 0xff);
  }

  // —— 核心：Float32Array 单声道采样 → 44 字节 RIFF/WAVE Header + 16-bit PCM LE 的 Uint8Array ——
  function encodeMonoPcm16Wav(samplesFloat32, sampleRate) {
    sampleRate = Number(sampleRate) || 16000;
    const samples = samplesFloat32 instanceof Float32Array
      ? samplesFloat32
      : Float32Array.from(Array.isArray(samplesFloat32) ? samplesFloat32 : []);
    const dataLen = samples.length * 2;
    const buf = new ArrayBuffer(44 + dataLen);
    const view = new DataView(buf);
    // RIFF chunk descriptor
    writeAscii(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataLen, true); // RIFF chunk size = 36 + data
    writeAscii(view, 8, 'WAVE');
    // fmt subchunk
    writeAscii(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size（PCM 固定 16）
    view.setUint16(20, 1, true);  // AudioFormat = PCM（1）
    view.setUint16(22, 1, true);  // NumChannels = 单声道
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true); // ByteRate = sampleRate × blockAlign
    view.setUint16(32, 2, true);  // BlockAlign = 1ch × 16bit / 8
    view.setUint16(34, 16, true); // BitsPerSample
    // data subchunk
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

  // bytes → base64：btoa 可用优先（浏览器 Offscreen / Node 22），受限环境手写兜底
  function bytesToBase64(bytes) {
    try {
      if (typeof btoa === 'function') {
        let bin = '';
        const CHUNK = 0x8000; // 避免超长 String.fromCharCode 参数上限
        for (let i = 0; i < bytes.length; i += CHUNK) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
        }
        return btoa(bin);
      }
    } catch (_) {}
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

  function toWavDataUrl(bytes) {
    return 'data:audio/wav;base64,' + bytesToBase64(bytes);
  }

  // —— 合成保底：440Hz 微弱正弦波合法 16-bit PCM WAV ——
  // 无活跃媒体流或无头测试沙箱时使用。为节省内存，实际采样长度按 Math.min(durationMs, 1500)ms
  // 生成，但返回元数据 durationMs 保持请求值（契约 1/2 规定）。
  function generateFallbackWavDataUrl(durationMs, sampleRate) {
    durationMs = Number(durationMs) || 3500;
    sampleRate = Number(sampleRate) || 16000;
    const synthMs = Math.max(1, Math.min(durationMs, 1500));
    const sampleCount = Math.max(1, Math.round((synthMs / 1000) * sampleRate));
    const samples = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i++) {
      samples[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.08;
    }
    const bytes = encodeMonoPcm16Wav(samples, sampleRate);
    return {
      ok: true,
      mimeType: 'audio/wav',
      dataUrl: toWavDataUrl(bytes),
      durationMs: durationMs,
      byteLength: bytes.length,
      captureMode: 'offscreen-synth-fallback',
    };
  }

  // —— 真实 tabCapture 链路：streamId → getUserMedia(chromeMediaSource:'tab') → ScriptProcessorNode 采集 ——
  // 采集期间源直连 audioCtx.destination 恢复音频输出（防录制期间网页静音）；
  // ScriptProcessor → 0 增益静音 sink 驱动音频图。结束/异常一律关闭音轨并释放 AudioContext。
  // streamId 为空、API 缺失或任何环节抛错 → generateFallbackWavDataUrl 平滑降级（零未捕获异常）。
  async function recordTabStreamToWavDataUrl(params) {
    const p = params && typeof params === 'object' && !Array.isArray(params) ? params : {};
    const durationMs = Math.max(500, Math.min(15000, Number(p.durationMs) || 3500));
    const sampleRate = Number(p.sampleRate) || 16000;
    // v1.8.0：若当前标签页已有长驻 ASR 音轨与 30s 环形缓冲，直接从环形缓冲零冲突切出 WAV，避免二次 getUserMedia 冲突
    const asr = global && global.__JP_OFFSCREEN_ASR__;
    if (asr && typeof asr.hasActiveRingForTab === 'function' && asr.hasActiveRingForTab(p.tabId)) {
      const sliced = asr.sliceActiveRingWav({ tabId: p.tabId, durationMs: durationMs });
      if (sliced && sliced.ok) {
        return sliced;
      }
    }
    const streamId = String(p.streamId == null ? '' : p.streamId).trim();
    const md = (typeof navigator !== 'undefined' && navigator && navigator.mediaDevices) ? navigator.mediaDevices : null;
    if (streamId && md && typeof md.getUserMedia === 'function') {
      let audioCtx = null;
      let processor = null;
      let stream = null;
      try {
        stream = await md.getUserMedia({
          audio: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: streamId } },
        });
        const Ctx = global.AudioContext || (global.webkitAudioContext) || null;
        if (!Ctx) throw new Error('AudioContext unavailable');
        try { audioCtx = new Ctx({ sampleRate: sampleRate }); } catch (_) { audioCtx = new Ctx(); }
        const source = audioCtx.createMediaStreamSource(stream);
        try { if (audioCtx.destination) source.connect(audioCtx.destination); } catch (_) {} // 恢复音频输出
        const needSamples = Math.max(1, Math.round((durationMs / 1000) * (audioCtx.sampleRate || sampleRate)));
        const chunks = [];
        let got = 0;
        processor = audioCtx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = function (ev) {
          if (got >= needSamples) return;
          const ch = ev && ev.inputBuffer && ev.inputBuffer.getChannelData ? ev.inputBuffer.getChannelData(0) : null;
          if (!ch || !ch.length) return;
          const take = Math.min(ch.length, needSamples - got);
          chunks.push(ch.slice(0, take));
          got += take;
        };
        source.connect(processor);
        const sink = audioCtx.createGain();
        sink.gain.value = 0; // 静音驱动 ScriptProcessor 音频图，不影响收听
        processor.connect(sink);
        if (audioCtx.destination) sink.connect(audioCtx.destination);
        await new Promise(function (resolve) {
          const startedAt = Date.now();
          const timer = setInterval(function () {
            if (got >= needSamples || Date.now() - startedAt > durationMs + 1500) {
              clearInterval(timer);
              resolve();
            }
          }, 50);
        });
        const total = chunks.reduce(function (a, c) { return a + c.length; }, 0);
        const merged = new Float32Array(Math.max(1, total));
        let off = 0;
        for (const c of chunks) { merged.set(c, off); off += c.length; }
        const bytes = encodeMonoPcm16Wav(merged, audioCtx.sampleRate || sampleRate);
        return {
          ok: true,
          mimeType: 'audio/wav',
          dataUrl: toWavDataUrl(bytes),
          durationMs: durationMs,
          byteLength: bytes.length,
          captureMode: 'offscreen-tabcapture',
        };
      } catch (_) {
        // 任何异常 → 降级到 finally 之后的合成保底
      } finally {
        try { if (processor && processor.disconnect) processor.disconnect(); } catch (_) {}
        try { if (audioCtx && typeof audioCtx.close === 'function') audioCtx.close(); } catch (_) {}
        try {
          if (stream && typeof stream.getTracks === 'function') {
            const tracks = stream.getTracks();
            for (const t of tracks) { try { t.stop(); } catch (_) {} }
          }
        } catch (_) {}
      }
    }
    return generateFallbackWavDataUrl(durationMs, sampleRate);
  }

  // —— 契约2：OFFSCREEN_RECORD_AUDIO / OFFSCREEN_RING_SLICE_WAV 统一入口（Service Worker → Offscreen Document）——
  async function handleOffscreenMessage(msg) {
    const m = msg && typeof msg === 'object' && !Array.isArray(msg) ? msg : {};
    if (m.type === 'OFFSCREEN_RING_SLICE_WAV') {
      const asr = global && global.__JP_OFFSCREEN_ASR__;
      if (asr && typeof asr.sliceActiveRingWav === 'function') {
        return asr.sliceActiveRingWav(m);
      }
      return { ok: false, error: 'NO_ACTIVE_ASR_SESSION', captureMode: 'failed' };
    }
    if (m.type !== 'OFFSCREEN_RECORD_AUDIO') {
      return { ok: false, error: 'unknown type ' + String(m.type || ''), captureMode: 'failed' };
    }
    return await recordTabStreamToWavDataUrl({
      tabId: m.tabId,
      streamId: m.streamId,
      durationMs: m.durationMs,
      sampleRate: m.sampleRate,
    });
  }

  const recorder = {
    encodeMonoPcm16Wav: encodeMonoPcm16Wav,
    generateFallbackWavDataUrl: generateFallbackWavDataUrl,
    recordTabStreamToWavDataUrl: recordTabStreamToWavDataUrl,
    handleOffscreenMessage: handleOffscreenMessage,
    toWavDataUrl: toWavDataUrl,
  };

  // 兼容浏览器与 Node.js vm 单测环境（globalThis 挂载 + CommonJS 导出兜底）
  global.__JP_OFFSCREEN_RECORDER__ = recorder;
  if (typeof globalThis !== 'undefined' && globalThis !== global) globalThis.__JP_OFFSCREEN_RECORDER__ = recorder;
  if (typeof module !== 'undefined' && module && module.exports) {
    module.exports = recorder;
  }

  // 注册 Offscreen 侧消息监听（仅浏览器扩展环境生效；vm 沙箱无 chrome 时静默跳过）
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.runtime && chrome.runtime.onMessage) {
      chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
        if (!msg || msg.type !== 'OFFSCREEN_RECORD_AUDIO') return false;
        handleOffscreenMessage(msg)
          .then(function (res) { try { sendResponse(res); } catch (_) {} })
          .catch(function (e) {
            try { sendResponse({ ok: false, error: String((e && e.message) || e), captureMode: 'failed' }); } catch (_) {}
          });
        return true; // 异步 sendResponse
      });
    }
  } catch (_) {}
})(typeof globalThis !== 'undefined' ? globalThis : self);
