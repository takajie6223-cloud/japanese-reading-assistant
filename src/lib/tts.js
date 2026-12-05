// 日文 TTS 共享模块（1.4.8 → v1.9.0 免费神经语音 + Offscreen 播放 + Web Speech 无缝降级）
// sidepanel.js 与 practice.js 共用同一套语音路由、语速控制（0.75x 慢速 / 1.0x 标准）与嗓音择优。
// 优先走 SW `SPEAK_TTS`（免费 Google/Edge/VOICEVOX 神经音频 + IndexedDB 音频缓存 + Offscreen CSP 安全播放）；
// 离线/受限/显式 webspeech 时自动平滑降级到浏览器 Web Speech API（统一语速口径，消除 0.95 漂移）。
// 不强依赖 chrome API（Node 单测可直接运行）。

const BAD_VOICE = /albert|bad news|good news|bahh|bells|boing|bubbles|cellos|jester|junior|kathy|organ|superstar|trinoids|whisper|wobble|zarvox|fred|ralph|rocko|sandy|shelley|flo|grandma|grandpa|eddy/i;

export function pickJaVoice(preferredName) {
  try {
    if (typeof speechSynthesis === 'undefined') return null;
    const voices = speechSynthesis.getVoices().filter((v) => /^ja([-_]|$)/i.test(v.lang));
    if (!voices.length) return null;
    const want = String(preferredName || '').toLowerCase();
    const score = (v) => {
      const n = (v.name || '').toLowerCase();
      let s = 0;
      if (want && n === want) s += 200; // 设置页指定的嗓音最优先
      else if (want && n.includes(want)) s += 150;
      if (/natural|neural|online/.test(n)) s += 110;
      if (/premium|enhanced/.test(n)) s += 100;
      if (/google/.test(n)) s += 90;
      if (/kyoko|otoya|nanami|keita|mizuki|yuri|haruka/.test(n)) s += 60;
      if (v.default) s += 20;
      if (BAD_VOICE.test(n)) s -= 100;
      return s;
    };
    return voices.slice().sort((a, b) => score(b) - score(a))[0] || null;
  } catch (_) {
    return null;
  }
}

// 是否有日文语音能力：联网时可走 SW 免费神经 TTS，离线时退回本地 Web Speech 嗓音探测
export function hasJaVoice() {
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
      if (typeof navigator === 'undefined' || navigator.onLine !== false) return true;
    }
    if (typeof speechSynthesis === 'undefined') return false;
    return speechSynthesis.getVoices().some((v) => /^ja([-_]|$)/i.test(v.lang));
  } catch (_) {
    return false;
  }
}

function clampRate(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0.5 && n <= 2.5 ? n : fallback;
}

function hasSwRuntime() {
  try {
    return typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function';
  } catch (_) {
    return false;
  }
}

export function stopJapanese() {
  if (hasSwRuntime()) {
    try {
      const p = chrome.runtime.sendMessage({ type: 'STOP_TTS' });
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {}
  }
  try {
    if (typeof speechSynthesis !== 'undefined') {
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.cancel();
    }
  } catch (_) {}
}

// 工厂：每个页面模块各持一个实例（speak 状态互不串扰）
export function createJaSpeaker(opts) {
  opts = opts || {};
  let voice = null;
  let cur = null; // 正在播放的文本（同文本再点 = 停止）
  let rate = clampRate(opts.rate, 1.0);
  let slowRate = clampRate(opts.slowRate, 0.75);
  let preferred = opts.voiceName || '';
  let engine = opts.engine || 'auto';
  let speakGen = 0;

  if (typeof speechSynthesis !== 'undefined') {
    voice = pickJaVoice(preferred);
    if (speechSynthesis.addEventListener) {
      speechSynthesis.addEventListener('voiceschanged', () => {
        voice = pickJaVoice(preferred);
      });
    }
  }

  function speakWebSpeech(text, effRate, gen) {
    if (typeof speechSynthesis === 'undefined') return false;
    try {
      if (!voice) voice = pickJaVoice(preferred);
      if (speechSynthesis.paused) speechSynthesis.resume();
      speechSynthesis.cancel();
      cur = text;
      const u = new SpeechSynthesisUtterance(text);
      if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || 'ja-JP';
      u.rate = effRate;
      u.onend = () => { if (gen === speakGen) cur = null; };
      u.onerror = () => { if (gen === speakGen) cur = null; };
      speechSynthesis.speak(u);
      return true;
    } catch (_) {
      if (gen === speakGen) cur = null;
      return false;
    }
  }

  return {
    // 更新设置页配置（refresh 时调用）
    configure(next) {
      if (!next) return;
      if (Number(next.rate) > 0) rate = clampRate(next.rate, rate);
      if (Number(next.slowRate) > 0) slowRate = clampRate(next.slowRate, slowRate);
      if (next.engine != null) engine = String(next.engine || 'auto');
      if (next.voiceName != null && next.voiceName !== preferred) {
        preferred = next.voiceName;
        voice = pickJaVoice(preferred);
      }
    },
    voice: () => voice,
    speakingText: () => cur,
    stop() {
      speakGen++;
      cur = null;
      stopJapanese();
    },
    // 支持 speak(text) 或 speak(text, { slow?: boolean, rate?: number, kana?: string, engine?: string })
    speak(text, callOpts) {
      const clean = String(text || '').trim();
      if (!clean) return;
      const co = callOpts && typeof callOpts === 'object' ? callOpts : {};
      const effEngine = String(co.engine || engine || 'auto');
      const effRate = co.rate != null
        ? clampRate(co.rate, rate)
        : (co.slow ? slowRate : rate);
      const kana = typeof co.kana === 'string' ? co.kana.trim() : '';

      // 同文本同速再点 = 停止（切换慢速/换词不视为停止）
      const key = clean + '@' + effRate.toFixed(2);
      const wsActive = typeof speechSynthesis !== 'undefined' && (speechSynthesis.speaking || speechSynthesis.pending);
      if (!co.force && cur === key && (wsActive || hasSwRuntime())) {
        speakGen++;
        cur = null;
        stopJapanese();
        return;
      }

      const gen = ++speakGen;
      cur = key;

      // 显式 webspeech 或无扩展消息通道（Node 单测）→ 直走本地 Web Speech
      if (effEngine === 'webspeech' || !hasSwRuntime()) {
        const wsText = (co.preferKana && kana) ? kana : clean;
        speakWebSpeech(wsText, effRate, gen);
        return;
      }

      // 优先经 SW 免费神经 TTS + IndexedDB 音频缓存 + Offscreen CSP 安全播放
      try {
        chrome.runtime.sendMessage({
          type: 'SPEAK_TTS',
          text: clean,
          kana: kana,
          rate: effRate,
          slow: Boolean(co.slow),
          engine: effEngine,
          voiceName: preferred,
        }).then((res) => {
          if (gen !== speakGen) return;
          // 要求明确返回 res.engine（兼容测试桩对未知消息返回 { ok: true } → 自动回落 Web Speech）
          if (res && res.ok && res.engine) {
            setTimeout(() => { if (gen === speakGen && cur === key) cur = null; }, Math.max(1200, Math.min(8000, clean.length * 140)));
            return;
          }
          const wsText = (co.preferKana && kana) ? kana : clean;
          speakWebSpeech(wsText, effRate, gen);
        }).catch(() => {
          if (gen !== speakGen) return;
          const wsText = (co.preferKana && kana) ? kana : clean;
          speakWebSpeech(wsText, effRate, gen);
        });
      } catch (_) {
        const wsText = (co.preferKana && kana) ? kana : clean;
        speakWebSpeech(wsText, effRate, gen);
      }
    },
  };
}

// 便捷函数：供无状态单次调用（如卡片快速朗读）
let _defaultSpeaker = null;
export function speakJapanese(text, opts) {
  if (!_defaultSpeaker) _defaultSpeaker = createJaSpeaker();
  _defaultSpeaker.speak(text, opts);
}
