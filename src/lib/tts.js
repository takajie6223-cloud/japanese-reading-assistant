// 日文 TTS 共享模块（1.4.8）：sidepanel.js 与 practice.js 共用同一套嗓音择优 + 播放状态机。
// 之前两处各自复制一份 pickJaVoice/speakJa，且语速硬编码 0.95、设置页的
// jpSettings.ttsVoiceName/ttsRate 只对内容气泡生效——本模块统一接入设置。
// 不依赖 chrome API（测试可直跑）。

const BAD_VOICE = /albert|bad news|good news|bahh|bells|boing|bubbles|cellos|jester|junior|kathy|organ|superstar|trinoids|whisper|wobble|zarvox|fred|ralph|rocko|sandy|shelley|flo|grandma|grandpa|eddy/i;

export function pickJaVoice(preferredName) {
  try {
    const voices = speechSynthesis.getVoices().filter((v) => /^ja([-_]|$)/i.test(v.lang));
    if (!voices.length) return null;
    const want = String(preferredName || '').toLowerCase();
    const score = (v) => {
      const n = (v.name || '').toLowerCase();
      let s = 0;
      if (want && n === want) s += 200; // 设置页指定的嗓音最优先
      else if (want && n.includes(want)) s += 150;
      if (/premium|enhanced/.test(n)) s += 100;
      if (/google/.test(n)) s += 90;
      if (/kyoko|otoya|mizuki|yuri/.test(n)) s += 60;
      if (v.default) s += 20;
      if (BAD_VOICE.test(n)) s -= 100;
      return s;
    };
    return voices.slice().sort((a, b) => score(b) - score(a))[0] || null;
  } catch (_) {
    return null;
  }
}

// 无日文嗓音可用时（精简 Chrome / Linux 无语音包），听音类题型需要降级提示
export function hasJaVoice() {
  try {
    return speechSynthesis.getVoices().some((v) => /^ja([-_]|$)/i.test(v.lang));
  } catch (_) {
    return false;
  }
}

// 工厂：每个页面模块各持一个实例（speak 状态互不串扰）
export function createJaSpeaker(opts) {
  opts = opts || {};
  let voice = null;
  let cur = null; // 正在播放的文本（再点同一文本 = 停止）
  let rate = Number(opts.rate) > 0 ? Number(opts.rate) : 0.95;
  let preferred = opts.voiceName || '';
  if (typeof speechSynthesis !== 'undefined') {
    voice = pickJaVoice(preferred); // 预热：getVoices 首次常为空，voiceschanged 后补齐
    if (speechSynthesis.addEventListener) {
      speechSynthesis.addEventListener('voiceschanged', () => {
        voice = pickJaVoice(preferred);
      });
    }
  }
  return {
    // 更新设置页配置（refresh 时调用）
    configure(next) {
      if (!next) return;
      if (Number(next.rate) > 0) rate = Number(next.rate);
      if (next.voiceName != null && next.voiceName !== preferred) {
        preferred = next.voiceName;
        voice = pickJaVoice(preferred);
      }
    },
    voice: () => voice,
    speakingText: () => cur,
    speak(text) {
      if (!text || typeof speechSynthesis === 'undefined') return;
      try {
        if (!voice) voice = pickJaVoice(preferred);
        const speaking = speechSynthesis.speaking || speechSynthesis.pending;
        if (speaking) {
          speechSynthesis.cancel();
          if (cur === text) return; // 同一段再点 = 只停止
        }
        cur = text;
        const u = new SpeechSynthesisUtterance(text);
        if (voice) u.voice = voice;
        u.lang = (voice && voice.lang) || 'ja-JP';
        u.rate = rate;
        u.onend = () => { cur = null; };
        u.onerror = () => { cur = null; };
        speechSynthesis.speak(u);
      } catch (_) {}
    },
  };
}
