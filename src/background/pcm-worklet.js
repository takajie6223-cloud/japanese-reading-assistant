// 日语划词翻译 - v1.8.0（Round 30）：16kHz 单声道 PCM 重采样 AudioWorklet 处理器
// 职责：
//   1. 将浏览器 AudioContext 输入流（通常 48kHz / 44.1kHz 双声道）实时下混为单声道并线性插值重采样至 16,000 Hz；
//   2. 以 200ms（3,200 样本 @ 16kHz）为帧粒度计算 RMS 能量与人声频段（~300Hz–3400Hz）能量占比；
//   3. 通过 MessagePort 向 offscreen-asr.js 零拷贝（Transferable ArrayBuffer）推送 PCM_CHUNK；
//   4. 兼容 AudioWorkletGlobalScope 与 Node.js 单测环境（挂载 __JP_PCM_WORKLET_CORE__ / CommonJS）。

(function (global) {
  'use strict';

  const TARGET_SAMPLE_RATE = 16000;
  const CHUNK_SAMPLES_200MS = 3200; // 16000 * 0.2s = 3200 samples

  // 多声道输入帧下混为单声道 Float32Array
  function downmixToMono(channels) {
    if (!Array.isArray(channels) || channels.length === 0 || !channels[0]) {
      return new Float32Array(0);
    }
    const ch0 = channels[0];
    const len = ch0.length || 0;
    if (len === 0) return new Float32Array(0);
    if (channels.length === 1) {
      return ch0 instanceof Float32Array ? ch0 : Float32Array.from(ch0);
    }
    const chCount = channels.length;
    const mono = new Float32Array(len);
    const inv = 1 / chCount;
    for (let i = 0; i < len; i++) {
      let sum = 0;
      for (let c = 0; c < chCount; c++) {
        const ch = channels[c];
        sum += (ch && i < ch.length ? Number(ch[i]) || 0 : 0);
      }
      mono[i] = sum * inv;
    }
    return mono;
  }

  // 有状态/无状态通用的线性插值重采样器（inRate → 16kHz）
  function downsampleTo16kMono(monoInput, inSampleRate, state) {
    const src = monoInput instanceof Float32Array
      ? monoInput
      : Float32Array.from(Array.isArray(monoInput) ? monoInput : []);
    const srcLen = src.length;
    if (srcLen === 0) return new Float32Array(0);

    const rate = Number(inSampleRate) > 0 ? Number(inSampleRate) : TARGET_SAMPLE_RATE;
    if (Math.abs(rate - TARGET_SAMPLE_RATE) < 1) {
      return src.slice();
    }

    const st = state && typeof state === 'object' ? state : { phase: 0, hasPrev: false, prevSample: 0 };
    const step = rate / TARGET_SAMPLE_RATE;
    const estLen = Math.ceil((srcLen + 1) / step) + 2;
    const out = new Float32Array(estLen);
    let outIdx = 0;
    let pos = Number(st.phase) || 0;

    while (pos < srcLen) {
      let sample = 0;
      if (pos < 0) {
        const frac = pos + 1;
        const s0 = st.hasPrev ? st.prevSample : src[0];
        const s1 = src[0];
        sample = s0 + (s1 - s0) * frac;
      } else {
        const i0 = Math.floor(pos);
        const frac = pos - i0;
        const s0 = src[i0];
        const s1 = (i0 + 1 < srcLen) ? src[i0 + 1] : s0;
        sample = s0 + (s1 - s0) * frac;
      }
      if (sample > 1) sample = 1;
      else if (sample < -1) sample = -1;
      out[outIdx++] = sample;
      pos += step;
    }

    st.phase = pos - srcLen;
    st.prevSample = src[srcLen - 1];
    st.hasPrev = true;

    return out.subarray(0, outIdx).slice();
  }

  // 计算帧 RMS 与人声频段（一阶高通 ~300Hz + 低通 ~3400Hz @ 16kHz）能量占比
  function computeFrameMetrics(samples16k) {
    const arr = samples16k instanceof Float32Array
      ? samples16k
      : Float32Array.from(Array.isArray(samples16k) ? samples16k : []);
    const n = arr.length;
    if (!n) return { rms: 0, peak: 0, voiceBandRatio: 0 };

    // 16kHz 一阶 IIR 近似系数：HPF fc=300Hz (alpha≈0.894), LPF fc=3400Hz (beta≈0.572)
    const hpAlpha = 0.894;
    const lpBeta = 0.572;
    let prevX = arr[0] || 0;
    let hpY = 0;
    let bpY = 0;

    let sumSq = 0;
    let bandSq = 0;
    let peak = 0;

    for (let i = 0; i < n; i++) {
      const x = Number(arr[i]) || 0;
      const absX = Math.abs(x);
      if (absX > peak) peak = absX;
      sumSq += x * x;

      hpY = hpAlpha * (hpY + x - prevX);
      prevX = x;
      bpY = bpY + lpBeta * (hpY - bpY);
      bandSq += bpY * bpY;
    }

    const rms = Math.sqrt(sumSq / n);
    const voiceBandRatio = sumSq > 1e-12 ? Math.min(1, Math.max(0, bandSq / sumSq)) : 0;
    return {
      rms: Math.round(rms * 100000) / 100000,
      peak: Math.round(peak * 10000) / 10000,
      voiceBandRatio: Math.round(voiceBandRatio * 10000) / 10000,
    };
  }

  // AudioWorklet 处理器注册（仅在真实 AudioWorkletGlobalScope 中执行）
  if (typeof AudioWorkletProcessor === 'function' && typeof registerProcessor === 'function') {
    class JpPcmCaptureProcessor extends AudioWorkletProcessor {
      constructor() {
        super();
        this._stopped = false;
        this._resampleState = { phase: 0, hasPrev: false, prevSample: 0 };
        this._accBuf = new Float32Array(CHUNK_SAMPLES_200MS * 2);
        this._accLen = 0;

        this.port.onmessage = (ev) => {
          const d = ev && ev.data ? ev.data : {};
          if (d.type === 'STOP') {
            this._flushPartial();
            this._stopped = true;
          } else if (d.type === 'FLUSH') {
            this._flushPartial();
          }
        };
      }

      _emitChunk(chunk) {
        if (!chunk || !chunk.length) return;
        const metrics = computeFrameMetrics(chunk);
        try {
          this.port.postMessage(
            {
              type: 'PCM_CHUNK',
              samples: chunk,
              sampleRate: TARGET_SAMPLE_RATE,
              sampleCount: chunk.length,
              rms: metrics.rms,
              peak: metrics.peak,
              voiceBandRatio: metrics.voiceBandRatio,
            },
            [chunk.buffer]
          );
        } catch (_) {
          // 结构化克隆兜底
          try {
            this.port.postMessage({
              type: 'PCM_CHUNK',
              samples: chunk,
              sampleRate: TARGET_SAMPLE_RATE,
              sampleCount: chunk.length,
              rms: metrics.rms,
              peak: metrics.peak,
              voiceBandRatio: metrics.voiceBandRatio,
            });
          } catch (_2) {}
        }
      }

      _flushPartial() {
        if (this._accLen > 0) {
          const tail = this._accBuf.slice(0, this._accLen);
          this._accLen = 0;
          this._emitChunk(tail);
        }
      }

      process(inputs) {
        if (this._stopped) return false;
        const input = inputs && inputs[0];
        if (!input || !input.length || !input[0] || !input[0].length) {
          return true;
        }
        const inRate = typeof sampleRate === 'number' && sampleRate > 0 ? sampleRate : 48000;
        const mono = downmixToMono(input);
        const resampled = downsampleTo16kMono(mono, inRate, this._resampleState);

        let offset = 0;
        while (offset < resampled.length) {
          const space = this._accBuf.length - this._accLen;
          const toCopy = Math.min(space, resampled.length - offset);
          this._accBuf.set(resampled.subarray(offset, offset + toCopy), this._accLen);
          this._accLen += toCopy;
          offset += toCopy;

          while (this._accLen >= CHUNK_SAMPLES_200MS) {
            const frame = this._accBuf.slice(0, CHUNK_SAMPLES_200MS);
            const remain = this._accLen - CHUNK_SAMPLES_200MS;
            if (remain > 0) {
              this._accBuf.copyWithin(0, CHUNK_SAMPLES_200MS, this._accLen);
            }
            this._accLen = remain;
            this._emitChunk(frame);
          }
        }
        return true;
      }
    }

    try {
      registerProcessor('jp-pcm-capture-worklet', JpPcmCaptureProcessor);
    } catch (_) {}
  }

  const workletCore = {
    TARGET_SAMPLE_RATE,
    CHUNK_SAMPLES_200MS,
    downmixToMono,
    downsampleTo16kMono,
    computeFrameMetrics,
  };

  if (global) global.__JP_PCM_WORKLET_CORE__ = workletCore;
  if (typeof globalThis !== 'undefined') globalThis.__JP_PCM_WORKLET_CORE__ = workletCore;
  if (typeof module !== 'undefined' && module && module.exports) {
    module.exports = workletCore;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
