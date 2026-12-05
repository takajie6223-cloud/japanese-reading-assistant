// P2-3 题型练习模块（1.4.5 任务Z实现）：四选一 / 假名拼写 / 听音辨词 / 例句填空
// 独立 module：不 import sidepanel.js。协作协议：
//   进入练习   window.dispatchEvent(new CustomEvent('jp:view', {detail:{view:'practice'}}))
//   结束回首页 同上 view:'home'；数据变更后 dispatchEvent(new CustomEvent('jp:refresh'))
//   词书入口   监听 'jp:practice'（e.detail={deckId,unitIdx}）直接开始该单元练习
//   标签入口   监听 'jp:practice-tag'（e.detail={tag}，1.6.3）该标签生词的主动输出练习
// 数据：chrome.runtime.sendMessage({type:'PRACTICE_GEN'})；评分走现有 REVIEW_GRADE
// 视口容器 #practice（sidepanel.html 预埋）；入口按钮 #btn-practice；样式见 practice.css
// 1.6.1 收尾三件套：
//   ① 小结页「🎧 听今日队列（通勤模式）」：PRACTICE_GEN source:'queue' n=20 连续朗读
//      （词→停 400ms→再读一遍→下一词），只显示词+假名防剧透，Esc/■停止/切走页面自动暂停；
//   ② 已知词「👁 已知」角标：练习开场取一次 GET_VOCAB 的 known（jpKnown），纯展示不改判分；
//   ③ 练习朗读真正接设置页语速/嗓音（此前只有复习卡 jaSpeaker 接了，练习一直硬编码 0.95）。
// 1.6.3 第五题型「助词/活用主动输出（output）」：
//   SW 的 PRACTICE_GEN 只知词典、不知收藏上下文（sentence/meaning），故第 5 题型在侧栏
//   本地生成（prAttachOutput：每轮第 3/6/9… 题若可造则替换为 output 题），复用 romaji.js
//   支持罗马字直接键入；判分对=Good(3)、用提示答对=Hard(2)、错=Again(1) 直通 FSRS。
//   另有标签专属练习（prStartTagged）：整队 output 题，任何词条都有降级中译日默写兜底。

// v1.6.9 第六题型 shadowing_pronunciation（原声跟读）：Round19 分工C，冻结协议 §2.3 契约8
const PR_TYPES = { quiz: '四选一', kana: '假名拼写', listen: '听音辨词', cloze: '例句填空', output: '主动输出', shadowing_pronunciation: '原声跟读' };
const prRoot = () => document.getElementById('practice');
const prEl = (id) => document.getElementById(id);

function prEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function prMsg(m) {
  try { return chrome.runtime.sendMessage(m); } catch (_) { return Promise.resolve(null); }
}
function prGo(view) {
  window.dispatchEvent(new CustomEvent('jp:view', { detail: { view } }));
}
function prRefresh() {
  window.dispatchEvent(new CustomEvent('jp:refresh'));
}

// —— 片假名转平假名 + 等值比较（本模块自含，不引 sidepanel.js）——
function kataToHira(s) {
  return String(s || '').replace(/[\u30A1-\u30F6]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}
function kataToHiraEq(a, b) {
  const f = (x) => kataToHira(String(x || '')).trim().replace(/\s+/g, '').toLowerCase();
  return !!f(a) && f(a) === f(b);
}

// ===== 1.6.3 第五题型「助词/活用主动输出（output）」纯函数 =====
// 出题三模式（buildOutputQuestion 依次尝试，必有兜底、绝不返回空题以外的垃圾结构）：
//   ① particle 助词格关系：例句中目标词紧邻格助词（は/が/を/に/で/へ/と/から/まで/より）
//      → 挖空助词槽位，用户键入助词；
//   ② conj 活用还原：目标词为动词/形容词、例句出现活用形（食べました/高くない/行けば）
//      → 挖空活用形，用户键出句中形态（判分接受汉字形 + 假名形等价）；
//   ③ recall 降级默写：无例句/无助词/无活用 → 中文释义 + 词性提示的「中译日主动默写」。
// 判分（prJudgeOutputAnswer）：命中 accept 任一形态 → good / 用过提示 → hard / 否则 again，
// 直通 FSRS（SW GRADE_RATING：good=3 hard=2 again=1）。

// 目标词后允许识别的助词（双字优先，避免「から」被切成「か」）
const OUT_PARTICLES_2 = ['から', 'まで', 'より'];
const OUT_PARTICLES_1 = ['は', 'が', 'を', 'に', 'で', 'へ', 'と'];
// 活用探测：助词挖走的尾部裁剪集合（から/まで/より 两字优先）
const OUT_CUT_2 = ['から', 'まで', 'より'];
const OUT_CUT_1 = 'はがをにでへともかねよしすの';
// 活用尾（以 …结尾才算合法活用形；避开 ば/だ/ん 这类同时是结尾的假名误报）
const OUT_ENDINGS = [
  'ました', 'まして', 'ません', 'ませ', 'ます', 'いました', 'いません', 'います',
  'かった', 'くなかった', 'くない', 'くて', 'ければ', 'くれば',
  'なかった', 'なくて', 'ないで', 'ない', 'られる', 'れる', 'させる',
  'たい', 'たかった', 'たくて', 'たくない', 'そう', 'よう', 'ろ', 'ば',
  'たら', 'なら', 'たり', 'んだ', 'けれ', 'てる', 'て', 'で', 'た', 'だ',
  'ず', 'ぬ', 'ん', 'く', 'い',
];
const OUT_END_RE = new RegExp('(?:' + OUT_ENDINGS.join('|') + ')$');
// 活用 run 的首字白名单：ます(ま)/五段連用(きぎしちにびみり)/てただ促音(てただっ)/
// ない(な)/ば·命令·可能 え段(けげせねめれえ)/意志 お段(よろこごそぞのぼも)/
// 未然 わ段(かがさたばわ)/受身(ら)/する系(しさ)/ずぬん/形容く(く)/買おう(お)
const OUT_RUN_START = new Set(
  'まきぎしちにびみりてただっなかがさたばわられけげせねめえよろこごそぞのぼもんずぬくお'
);
const OUT_HIRA_RE = /[\u3041-\u309F]/;   // 活用 run 只收集平假名（片假名/汉字即停）
const OUT_KANA_RE = /[\u3041-\u309F\u30A1-\u30F6\u30FC]/; // 假名变体计算用（含片假名/长音）

// 输入归一：去空白 → 罗马字转假名（可罗马字直接键入）→ 片假名转平假名
function outNormalize(s) {
  let x = String(s || '').trim().replace(/\s+/g, '');
  if (!x) return '';
  if (isRomajiQuery(x)) x = romajiToHira(x);
  return kataToHira(x);
}
// 等价判分：任一接受形态命中即对（汉字形/假名形/罗马字键入等价）
function outEq(a, b) {
  const x = outNormalize(a);
  const y = outNormalize(b);
  return !!x && x === y;
}
function outEqAny(q, input) {
  const accepts = (q && Array.isArray(q.accept) && q.accept.length) ? q.accept : [q && q.answer];
  for (const a of accepts) { if (outEq(input, a)) return true; }
  return false;
}
// 判分入口：'good' | 'hard'（用了提示）| 'again'
function prJudgeOutputAnswer(q, input, usedHint) {
  if (!outEqAny(q, input)) return 'again';
  return usedHint ? 'hard' : 'good';
}

// 在句中找目标词紧邻的格助词（遍历所有出现位置，取第一处命中助词的）
function findParticleAfter(word, sentence) {
  const s = String(sentence || '');
  const w = String(word || '');
  if (!s || !w) return null;
  let i = s.indexOf(w);
  while (i >= 0) {
    const after = s.slice(i + w.length);
    let p = '';
    for (const p2 of OUT_PARTICLES_2) { if (after.startsWith(p2)) { p = p2; break; } }
    if (!p && OUT_PARTICLES_1.indexOf(after.charAt(0)) >= 0) p = after.charAt(0);
    if (p) return { particle: p, index: i };
    i = s.indexOf(w, i + 1);
  }
  return null;
}

// 在句中探测目标词的活用形：找词的最长前缀（词干）+ 后接假名 run（≤6），
// run 须以合法活用尾收尾（不成则逐个裁掉尾部助词再验）；原形已在句中 → 非活用场景。
// 返回 { form, index, stem } 或 null。
function findInflection(word, sentence) {
  const s = String(sentence || '');
  const w = String(word || '');
  if (!s || !w || w.length < 2) return null;
  if (s.indexOf(w) >= 0) return null; // 原形出现 → 走助词/降级模式
  for (let len = w.length - 1; len >= 1; len--) {
    const stem = w.slice(0, len);
    let i = s.indexOf(stem);
    while (i >= 0) {
      let j = i + len;
      let run = '';
      while (j < s.length && OUT_HIRA_RE.test(s.charAt(j)) && run.length < 6) {
        run += s.charAt(j);
        j++;
      }
      if (run && OUT_RUN_START.has(run.charAt(0))) {
        let form = OUT_END_RE.test(run) ? run : '';
        if (!form) {
          let cut = run;
          for (let k = 0; k < 3 && cut.length > 1; k++) {
            const c2 = OUT_CUT_2.find(function (p2) { return cut.endsWith(p2); });
            if (c2) cut = cut.slice(0, cut.length - c2.length);
            else if (OUT_CUT_1.indexOf(cut.charAt(cut.length - 1)) >= 0) cut = cut.slice(0, -1);
            else break;
          }
          if (cut && OUT_END_RE.test(cut)) form = cut;
        }
        if (form && stem + form !== w) return { form: stem + form, index: i, stem: stem };
      }
      i = s.indexOf(stem, i + 1);
    }
  }
  return null;
}

// 活用形的假名等价变体：词头假名读音（たべる）按词形前缀对齐替换词尾（る→ました → たべました）。
// 词尾余段含汉字（无法假名对齐）时返回 null。
function outKanaVariant(word, form, kana) {
  const ks = kataToHira(String(kana || ''));
  if (!ks) return null;
  let p = 0;
  const minL = Math.min(word.length, form.length);
  while (p < minL && word.charAt(p) === form.charAt(p)) p++;
  const dEnd = word.slice(p);
  if (!dEnd) return null;
  let k = 0;
  for (let i = dEnd.length - 1; i >= 0 && OUT_KANA_RE.test(dEnd.charAt(i)); i--) k++;
  if (!k || ks.length <= k) return null;
  const base = ks.slice(0, ks.length - k) + form.slice(p);
  return base && base !== word && base !== form ? base : null;
}

// —— 主出题器：任何带词头的词条都能拿到合法题目（recall 兜底），仅词条为空返回 null ——
function buildOutputQuestion(item, pool) {
  const word = String((item && item.word) || '').trim();
  if (!word) return null;
  const kana = String((item && item.kana) || '');
  const meaning = String((item && item.meaning) || '').trim();
  const pos = String((item && item.pos) || '').trim();
  // 例句池：收藏原句优先，再补词典/其他例句（去重保序）
  const sents = [];
  const pushS = function (s) {
    s = String(s == null ? '' : s).trim();
    if (s && sents.indexOf(s) < 0) sents.push(s);
  };
  pushS(item && item.sentence);
  (Array.isArray(pool) ? pool : []).forEach(pushS);
  (item && Array.isArray(item.sentences) ? item.sentences : []).forEach(pushS);
  // 模式 1：助词格关系输出
  for (const s of sents) {
    const hit = findParticleAfter(word, s);
    if (hit) {
      return {
        mode: 'particle',
        sentence: s.slice(0, hit.index + word.length) + '＿' + s.slice(hit.index + word.length + hit.particle.length),
        full: s,
        answer: hit.particle,
        accept: [hit.particle],
        z: meaning,
        tip: '在「' + word + '」后面的方框里填入正确的助词',
        word: word,
      };
    }
  }
  // 模式 2：动词/形容词活用形还原输出
  for (const s of sents) {
    const inf = findInflection(word, s);
    if (inf) {
      const accept = [inf.form];
      const kv = outKanaVariant(word, inf.form, kana);
      if (kv && accept.indexOf(kv) < 0) accept.push(kv);
      return {
        mode: 'conj',
        sentence: s.slice(0, inf.index) + '＿'.repeat([...inf.form].length) + s.slice(inf.index + inf.form.length),
        full: s,
        answer: inf.form,
        accept: accept,
        z: meaning,
        tip: '原形「' + word + '」在句中发生了活用——填出句中的活用形',
        word: word,
      };
    }
  }
  // 模式 3（降级）：中译日主动默写——词头 + 假名读音双接受
  const kanaHira = kataToHira(kana);
  const accept = [word];
  if (kanaHira && outNormalize(kanaHira) !== outNormalize(word)) accept.push(kanaHira);
  return {
    mode: 'recall',
    sentence: '',
    full: '',
    answer: word,
    accept: accept,
    z: meaning,
    pos: pos,
    tip: meaning ? '看中文释义默写出这个词' : '默写出这个词的日文写法',
    hintChar: (kanaHira || word).charAt(0),
    word: word,
  };
}

// —— 把 SW 出的普通题按位替换为 output 题：每轮第 3/6/9… 题（i%3===2）若能借收藏上下文
// 造出主动输出题则替换（SW 端不知道 sentence/meaning，只有侧栏有完整收藏上下文）；
// 造不出保持原题型，队列长度与 id 全部不变 ——
function prAttachOutput(items) {
  return (items || []).map(function (it, i) {
    if (i % 3 !== 2) return it;
    const vq = prVocabByWord(it && it.word);
    const q = buildOutputQuestion({
      word: (it && it.word) || '',
      kana: (it && it.kana) || (vq && vq.kana) || '',
      meaning: (vq && vq.meaning) || '',
      pos: (vq && vq.pos) || '',
      sentence: (vq && vq.sentence) || '',
      sentences: (vq && Array.isArray(vq.sentences)) ? vq.sentences : [],
    }, []);
    if (!q) return it;
    return { id: (it && it.id) || null, word: it.word, kana: (it && it.kana) || '', type: 'output', q: q };
  });
}

// ===== v1.6.9 第六题型「原声影子跟读口语实战（shadowing_pronunciation）」（Round19 分工C，冻结协议 §2.3 契约8）=====
// 短板⑥ 收口：Round18 的原声影子跟读此前仅挂载于复习卡背面（被动自测），本轮升级为强化
// 练习主动题型闭环：播放原声示范 → createShadowingAudioCapture 三级无感降级录音（Worklet →
// ScriptProcessor → Synthetic，Headless/无麦克风自动演示波形）→ compareShadowingWaveforms
// 波形比对评分 → evaluateShadowingPracticeAttempt 四档映射 FSRS 评级 → RECORD_SHADOWING_RESULT
// 写回历史最高分（SW 16 桶保高合并，缺席静默）→ REVIEW_GRADE 直通复习计划。

// —— Round20（v1.7.0）第六题型全键盘流（冻结协议 §2.3 / §2.4 契约）——
// 前五题型均有纯键盘答题心流（空格翻面 / 1-4 评分 / Enter 下一题），口语题此前仅支持
// 鼠标点击录音，打断键盘流。SHADOWING_SHORTCUT_MAP + handleShadowingKeyboardShortcut
// 两个冻结导出：r/R 一键开始/停止录音、p/P 重播原声切片、1-4 手动 FSRS 评分
// （1=AGAIN 2=HARD 3=GOOD 4=EASY）、Enter 评分出炉后立即下一题；焦点在输入控件或
// 带修饰键（Ctrl/Meta/Alt）一律放行不拦截，非口语题型完全不响应。
export const SHADOWING_SHORTCUT_MAP = Object.freeze({
  r: 'toggle_record', R: 'toggle_record',
  p: 'replay_audio', P: 'replay_audio',
  '1': 'rate_1', '2': 'rate_2', '3': 'rate_3', '4': 'rate_4',
  Enter: 'next_question',
});

export function handleShadowingKeyboardShortcut(keyEventLike, shadowingState) {
  const kev = keyEventLike || {};
  const st = shadowingState || {};
  const idle = { handled: false, command: 'none', ratingValue: null };
  if (st.mode !== 'shadowing_pronunciation') return idle;
  if (kev.ctrlKey || kev.metaKey || kev.altKey) return idle; // 修饰键让位浏览器/系统快捷键
  const tag = String(kev.targetTagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || kev.isContentEditable === true) return idle;
  if (kev.key === 'Enter') {
    if (st.hasEvaluatedScore !== true) return idle; // 评分未出炉前 Enter 不抢跑（防误触跳题）
    return { handled: true, command: 'next_question', ratingValue: null };
  }
  const mapped = Object.prototype.hasOwnProperty.call(SHADOWING_SHORTCUT_MAP, kev.key)
    ? SHADOWING_SHORTCUT_MAP[kev.key]
    : null;
  if (!mapped) return idle;
  if (mapped === 'toggle_record') {
    return { handled: true, command: st.isRecording ? 'stop_record' : 'start_record', ratingValue: null };
  }
  if (mapped === 'replay_audio') {
    return { handled: true, command: 'replay_audio', ratingValue: null };
  }
  // rate_1~rate_4：仅未在录音时生效（录音期间数字键让位录音流）
  if (mapped.indexOf('rate_') === 0) {
    if (st.isRecording) return idle;
    return { handled: true, command: 'submit_rating', ratingValue: Number(kev.key) };
  }
  return idle;
}

// —— 出题（纯函数）：跟读目标逐级回退 contextSentence → example → word，带词头必有目标 ——
export function buildShadowingPracticeQuestion(vocabItem = {}, options = {}) {
  const v = vocabItem || {};
  const word = String(v.word || '').trim();
  const targetText = String(v.contextSentence || v.example || v.word || '').trim();
  const threshold = Number(options && options.passThreshold) > 0 ? Number(options.passThreshold) : 70;
  return {
    type: 'shadowing_pronunciation',
    word: word,
    reading: String(v.reading || v.kana || '').trim(),
    meaning: String(v.meaning || '').trim(),
    targetText: targetText,
    audioClipId: v.audioClipId || null,
    hasNativeAudio: Boolean(v.audioClipId || v.hasNativeAudio),
    passThreshold: threshold,
    promptLabel: '请听原声示范后进行影子跟读，发音匹配度达到 ' + threshold + ' 分即可过关',
  };
}

// —— 判分（纯函数）：compareShadowingWaveforms 结果 → 四档评级映射 FSRS（score 钳制 [0,100]）——
// S(≥85)=EASY(4) / A(≥及格线)=GOOD(3) / B(≥55)=HARD(2) / C(<55)=AGAIN(1)；passed = score ≥ passThreshold
export function evaluateShadowingPracticeAttempt(comparisonResult = {}, passThreshold = 70) {
  const cr = comparisonResult || {};
  const score = Math.max(0, Math.min(100, Math.round(Number(cr.score) || 0)));
  const threshold = Number(passThreshold) > 0 ? Number(passThreshold) : 70;
  const grade = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 55 ? 'B' : 'C';
  const passed = score >= threshold;
  const goodMin = Math.max(threshold, 70); // GOOD 档下限：标准 70 或更严的及格线
  let fsrsRating = 1;
  let ratingLabel = 'AGAIN';
  let feedbackText = '';
  if (score >= 85) {
    fsrsRating = 4;
    ratingLabel = 'EASY';
    feedbackText = '跟读得分 ' + score + '（S 级）：发音节奏与原声高度吻合，太简单了！';
  } else if (score >= goodMin) {
    fsrsRating = 3;
    ratingLabel = 'GOOD';
    feedbackText = '跟读得分 ' + score + '（' + grade + ' 级）：已达及格线，保持这个语感。';
  } else if (score >= 55) {
    fsrsRating = 2;
    ratingLabel = 'HARD';
    feedbackText = '跟读得分 ' + score + '（B 级）：接近但未达及格线，建议再听一遍原声示范。';
  } else {
    fsrsRating = 1;
    ratingLabel = 'AGAIN';
    feedbackText = '跟读得分 ' + score + '（C 级）：匹配度较低，重新听原声并跟读一次。';
  }
  return { passed: passed, score: score, grade: grade, fsrsRating: fsrsRating, ratingLabel: ratingLabel, feedbackText: feedbackText };
}

// —— 跟读交互状态与降级合成（口径同侧栏复习卡 shadowSynth*：AM 调制参考 + ±6% 包络微扰）——
const PR_SHADOW_RATE = 16000;
// v1.7.5（Round25 分工C）自动评分确认窗（ms）：跟读评分出炉后先渲染 #sp-shadow-auto-score-panel
//（自动评分分值 + 音高/节奏分项条 + 推荐 FSRS 档位自动高亮），窗内用户可点击其他档位覆盖
//（保留手动覆盖权），窗满自动确认推荐档位落账 FSRS 直通。
const PR_SHADOW_CONFIRM_MS = 2600;
const prShadow = {
  recording: false, capture: null, refSamples: null, item: null, result: null,
  // v1.7.5：确认窗态——pendingRating 待确认推荐档位（1~4）/ confirmTimer 自动确认定时器 /
  // recommendation 面板数据快照（{rating,label,overallScore,pitchScore,rhythmScore,hitRate}）
  pendingRating: null, confirmTimer: null, recommendation: null,
};

const PR_SHADOW_RATE_LABELS = { 1: '1 忘 Again', 2: '2 难 Hard', 3: '3 良 Good', 4: '4 易 Easy' };

// —— v1.7.5（Round25 分工C）确认窗作废（换题/退出/小结统一收口）：清定时器 + 待确认档位
// 复位，防旧题确认定时器在会话切换后污染新题判分（污染面：退出练习 / 进入小结 / 通勤接管）。
function prShadowCancelConfirm() {
  if (prShadow.confirmTimer) { try { clearTimeout(prShadow.confirmTimer); } catch (_) {} prShadow.confirmTimer = null; }
  prShadow.pendingRating = null;
}

// —— v1.7.5（Round25 分工C）#sp-shadow-auto-score-panel 自动评分面板渲染 ——
// 分值 + 音高/节奏分项条 + FSRS 1~4 评分按钮组（推荐档位自动高亮 is-recommended，
// 点击任一档位即确认并可覆盖推荐）。面板挂在 #practice-shadowing-box 尾部，重渲即重建。
function prShadowRenderScorePanel(ev, sub, rec) {
  const box = prEl('practice-shadowing-box');
  if (!box) return null;
  try {
    const old = prEl('sp-shadow-auto-score-panel');
    if (old && old.parentElement && typeof old.parentElement.removeChild === 'function') {
      old.parentElement.removeChild(old);
    }
  } catch (_) {} // 沙箱/旧 DOM mock 缺 removeChild：静默跳过（appendChild 覆盖同名旧面板语义）
  const clampPct = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
  const overall = clampPct(sub && sub.overallScore);
  const pitch = clampPct(sub && sub.pitchScore);
  const rhythm = clampPct(sub && sub.rhythmScore);
  const hitRate = Math.max(0, Math.min(1, Number(sub && sub.hitRate) || 0));
  const rate = Math.max(1, Math.min(4, Number(rec && rec.rating) || 1));
  const label = String((rec && rec.label) || 'Again');
  const wrap = document.createElement('div');
  wrap.className = 'sp-shadow-auto-score-panel';
  wrap.id = 'sp-shadow-auto-score-panel';
  wrap.setAttribute('data-recommend-rating', String(rate));
  wrap.setAttribute('data-overall-score', String(overall));
  wrap.setAttribute('data-pitch-score', String(pitch));
  wrap.setAttribute('data-rhythm-score', String(rhythm));
  wrap.setAttribute('data-hit-rate', String(hitRate));
  wrap.innerHTML = `
    <div class="sp-shadow-score-head">
      <span class="sp-shadow-score-value" id="sp-shadow-score-value">🤖 自动评分 ${overall} 分（${prEsc(ev && ev.grade ? String(ev.grade) : 'C')} 级）</span>
      <span class="sp-shadow-rec-badge" id="sp-shadow-rec-badge" data-rec-rating="${rate}">推荐 FSRS 档位：${rate}（${prEsc(label)}）</span>
    </div>
    <div class="sp-shadow-bars" id="sp-shadow-bars">
      <div class="sp-shadow-bar-row"><span class="sp-shadow-bar-label">音高</span><span class="sp-shadow-bar-track"><span class="sp-shadow-bar-fill sp-shadow-bar-pitch" id="sp-shadow-bar-pitch" style="width:${pitch}%"></span></span><span class="sp-shadow-bar-num">${pitch}%</span></div>
      <div class="sp-shadow-bar-row"><span class="sp-shadow-bar-label">节奏</span><span class="sp-shadow-bar-track"><span class="sp-shadow-bar-fill sp-shadow-bar-rhythm" id="sp-shadow-bar-rhythm" style="width:${rhythm}%"></span></span><span class="sp-shadow-bar-num">${rhythm}%</span></div>
    </div>
    <div class="sp-shadow-rate-row" id="sp-shadow-rate-row" role="group" aria-label="FSRS 1~4 评分（推荐档位已自动高亮，可点击覆盖）">
      <button type="button" class="sp-shadow-rate-btn" data-rate="1">${PR_SHADOW_RATE_LABELS[1]}</button>
      <button type="button" class="sp-shadow-rate-btn" data-rate="2">${PR_SHADOW_RATE_LABELS[2]}</button>
      <button type="button" class="sp-shadow-rate-btn" data-rate="3">${PR_SHADOW_RATE_LABELS[3]}</button>
      <button type="button" class="sp-shadow-rate-btn" data-rate="4">${PR_SHADOW_RATE_LABELS[4]}</button>
    </div>
    <p class="sp-shadow-confirm-hint" id="sp-shadow-confirm-hint">已自动高亮推荐档位：可点击其他档位覆盖，稍后自动确认</p>`;
  box.appendChild(wrap);
  const recBtn = wrap.querySelector('.sp-shadow-rate-btn[data-rate="' + rate + '"]');
  if (recBtn) recBtn.classList.add('is-recommended'); // 推荐档位自动高亮（覆盖权保留）
  wrap.querySelectorAll('.sp-shadow-rate-btn').forEach((btn) => {
    btn.addEventListener('click', () => { prShadowSubmitRating(Number(btn.dataset.rate)); });
  });
  return wrap;
}

// —— v1.7.5（Round25 分工C）FSRS 档位确认落账（幂等）：面板点击 / 键盘 1-4 / 确认窗自动
// 触发三路汇合；确认后 answered 置位 → prGrade 直通（EASY/GOOD/HARD/AGAIN → easy/good/hard/again）。
function prShadowSubmitRating(rating) {
  if (prState.answered) return; // 已确认/已推进：幂等收口
  const n = Math.max(1, Math.min(4, Math.round(Number(rating) || 1)));
  prShadowCancelConfirm();
  prState.answered = true;
  const panel = prEl('sp-shadow-auto-score-panel');
  if (panel) {
    panel.setAttribute('data-confirmed-rating', String(n));
    panel.querySelectorAll('.sp-shadow-rate-btn').forEach((b) => {
      const isChosen = Number(b.dataset && b.dataset.rate) === n;
      b.classList.toggle('is-chosen', isChosen);
      b.disabled = true;
    });
    const hint = prEl('sp-shadow-confirm-hint');
    if (hint) hint.textContent = '已确认 FSRS 档位 ' + n + '（' + PR_SHADOW_RATE_LABELS[n].replace(/^\d\s*/, '') + '）';
  }
  prGrade(n === 4 ? 'easy' : n === 3 ? 'good' : n === 2 ? 'hard' : 'again');
}

function prShadowSynthRef() {
  const n = PR_SHADOW_RATE;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / PR_SHADOW_RATE;
    const env = 0.55 + 0.45 * Math.sin(2 * Math.PI * 1.8 * t);
    out[i] = Math.sin(2 * Math.PI * 300 * t) * 0.6 * Math.max(0.15, env);
  }
  return out;
}
function prShadowSynthUser(ref) {
  if (!ref || !ref.length) return prShadowSynthRef();
  const out = new Float32Array(ref.length);
  for (let i = 0; i < ref.length; i++) {
    out[i] = ref[i] * (1 + 0.06 * Math.sin(i / 260)) + 0.004 * Math.sin(i / 17);
  }
  return out;
}

// 参考波形：原声切片解码优先（AudioContext 可用时），失败/缺席一律回退合成参考（跟读链路绝不中断）
async function prShadowResolveRef(it) {
  try {
    const url = await prFetchClip(it && it.word);
    if (url && url.startsWith('data:audio')) {
      const AC = typeof AudioContext !== 'undefined' ? AudioContext
        : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
      if (AC) {
        const resp = await fetch(url);
        const buf = await resp.arrayBuffer();
        const ctx = new AC();
        const audio = await ctx.decodeAudioData(buf);
        const chs = [];
        for (let c = 0; c < audio.numberOfChannels; c++) chs.push(audio.getChannelData(c));
        const len = chs.length ? chs[0].length : 0;
        const mono = new Float32Array(len);
        for (let i = 0; i < len; i++) {
          let s = 0;
          for (let c = 0; c < chs.length; c++) s += chs[c][i];
          mono[i] = chs.length ? s / chs.length : 0;
        }
        try { ctx.close(); } catch (_) {}
        return mono.slice(0, Math.min(mono.length, PR_SHADOW_RATE * 12));
      }
    }
  } catch (_) {}
  return prShadowSynthRef();
}

// 录音按钮双态切换：开始（采集启动，降级自动演示）→ 结束（比对 → 评分徽标 → SW 写回 → FSRS 直通）
// v1.7.0：recording 同步置位——键盘 r 键连按/点击连点时 await 间隙内幂等（防双采集会话）；
// 评分出炉即置 answered（键盘 1-4 手动评分不再重复落账）。
async function prShadowToggle() {
  const it = prShadow.item;
  if (!it) return;
  const btn = prEl('practice-shadowing-record-btn');
  if (!prShadow.recording) {
    prShadow.recording = true; // 同步置位：r 键双按/双击在 await 采集启动间隙内只开一次
    prShadow.refSamples = await prShadowResolveRef(it);
    // v1.7.5 停止竞态守卫①：await 解析参考波形间隙内用户已停止（快速连点/键盘 r 双击），
    // 本次启动整体作废——stop 路径已用合成兜底判分，这里不得再激活采集悬挂会话/覆写评分态 UI。
    if (!prShadow.recording) return;
    const capture = createShadowingAudioCapture({
      sampleRate: PR_SHADOW_RATE,
      referenceSamples: prShadow.refSamples || undefined,
    });
    let capMode = 'synthetic';
    try { capMode = await capture.start() || 'synthetic'; } catch (_) { capMode = 'synthetic'; }
    // v1.7.5 停止竞态守卫②：capture.start() 间隙内已停止 → 立即收割本次采集（清合成定时器
    // /断开媒体流）后放弃，防悬挂 setInterval 持续推流污染后续会次。
    if (!prShadow.recording) { try { capture.stop(); } catch (_) {} return; }
    prShadow.capture = capture;
    if (btn) btn.textContent = '⏹ 结束跟读';
    const fb = prEl('prac-fb');
    if (fb) {
      fb.textContent = capMode === 'synthetic'
        ? '录音不可用（演示模式）：再次点击生成合成跟读并评分'
        : '🎙️ 正在录制跟读…再次点击结束并评分';
      fb.classList.remove('ok', 'no');
    }
    return;
  }
  // 结束跟读 → 波形比对 → 自动评分面板（Round25 分工C：分项条 + 推荐档位高亮 + 确认窗可覆盖）
  let recorded = null;
  if (prShadow.capture) {
    try { recorded = prShadow.capture.stop(); } catch (_) { recorded = null; }
    prShadow.capture = null;
  }
  prShadow.recording = false;
  if (btn) btn.textContent = '🎙️ 重新跟读';
  const ref = prShadow.refSamples || prShadowSynthRef();
  const user = (recorded && recorded.length) ? recorded : prShadowSynthUser(ref);
  const cmp = compareShadowingWaveforms(ref, user, 48);
  // v1.7.5 分工C：scoreShadowingWaveformSample 轻量分项评分（音高/节奏分项条数据源，§3 契约）
  const sub = scoreShadowingWaveformSample(cmp.refEnvelope, cmp.userEnvelope);
  const ev = evaluateShadowingPracticeAttempt(cmp, (it.q && it.q.passThreshold) || 70);
  const rec = recommendFsrsRatingFromShadowScore(ev.score);
  prShadow.result = ev;
  prShadow.recommendation = {
    rating: rec.rating, label: rec.label,
    overallScore: sub.overallScore, pitchScore: sub.pitchScore,
    rhythmScore: sub.rhythmScore, hitRate: sub.hitRate,
  };
  const badge = prEl('practice-shadowing-score-badge');
  if (badge) {
    badge.textContent = ev.grade + ' · ' + ev.score + '分';
    badge.className = 'practice-shadowing-score-badge practice-shadowing-grade-' + ev.grade.toLowerCase();
    badge.classList.remove('hidden');
  }
  const fb = prEl('prac-fb');
  if (fb) {
    fb.textContent = ev.feedbackText;
    fb.classList.add(ev.passed ? 'ok' : 'no');
  }
  // 历史最高分写回（RECORD_SHADOWING_RESULT，SW 16 桶保高合并；SW 缺席静默零异常）
  try {
    await prMsg({ type: 'RECORD_SHADOWING_RESULT', wordKey: String(it.word || '').trim(), word: it.word, score: ev.score, grade: ev.grade, timestamp: Date.now() });
  } catch (_) {}
  // v1.7.5（Round25 分工C）：自动评分面板渲染 + 确认窗——推荐档位自动高亮，窗内面板按钮 /
  // 键盘 1-4 可手动覆盖，窗满自动确认推荐档位（answered 置位 + prGrade FSRS 直通 + 推进）。
  prState.answered = false; // 确认窗内未落账：手动覆盖权保留（旧自动直通升级为可覆盖确认）
  prShadowRenderScorePanel(ev, sub, rec);
  prShadow.pendingRating = rec.rating;
  prShadow.confirmTimer = setTimeout(() => {
    // 确认窗自动落账守卫：仅当推荐档位仍待确认且题面未切换/未退出（prShadowCancelConfirm
    // 已将 pendingRating 复位的所有路径一律放行为空操作）
    if (prShadow.pendingRating != null && prState.items[prState.idx] === prShadow.item) {
      prShadowSubmitRating(prShadow.pendingRating);
    }
  }, PR_SHADOW_CONFIRM_MS);
}

// 出题自动示范：原声切片优先播放，未命中/播放失败回退 TTS（无声环境不出假声，同听音题哲学）
function prShadowDemoPlay(it) {
  (async () => {
    try {
      if (it.q && it.q.hasNativeAudio) {
        const url = await prFetchClip(it.word);
        if (url) { await prPlayAudioUrl(url); return; }
      }
    } catch (_) {}
    if (hasJaVoice()) speakJa((it.q && it.q.targetText) || it.word || '');
  })();
}

// 题面交互绑定：录音按钮 + 示范播放（prRenderQ 分发）
function prBindShadowing(it) {
  prShadow.item = it;
  prShadow.recording = false;
  prShadow.capture = null;
  prShadow.result = null;
  // v1.7.5：换题即作废旧确认窗（定时器清空 + 推荐态复位，防旧题定时器污染新题）
  prShadow.recommendation = null;
  prShadowCancelConfirm();
  const btn = prEl('practice-shadowing-record-btn');
  if (btn) btn.addEventListener('click', () => { prShadowToggle(); });
  prShadowDemoPlay(it);
}

// —— 第六题型按位混入：i%3===1 槽位（与 output 的 i%3===2 错开）；词条带原声切片且口语开关
//    开启才替换为跟读题，否则保持原题型。队列长度与 id 全部不变。
function prShadowEnabled() {
  const t = prEl('practice-mode-shadowing-toggle');
  return !t || t.checked !== false; // 开关缺席（老 DOM/沙箱）默认开启；显式取消勾选才关闭
}
function prAttachShadowing(items) {
  if (!prShadowEnabled()) return items;
  return (items || []).map(function (it, i) {
    if (i % 3 !== 1) return it;
    if (it && it.type === 'output') return it;
    const vq = prVocabByWord(it && it.word);
    if (!vq || !vq.audioClipId) return it;
    const q = buildShadowingPracticeQuestion({
      word: (it && it.word) || '',
      kana: (it && it.kana) || (vq && vq.kana) || '',
      reading: (vq && vq.reading) || '',
      meaning: (vq && vq.meaning) || '',
      contextSentence: (vq && vq.sentence) || '',
      example: (vq && vq.example) || '',
      audioClipId: vq.audioClipId || null,
      hasNativeAudio: Boolean(vq.audioClipId),
    });
    return { id: (it && it.id) || null, word: it.word, kana: (it && it.kana) || '', type: 'shadowing_pronunciation', q: q };
  });
}
// E2E / 单测 / 跨模块直调出口（globalThis 免 import）
globalThis.__JP_PRACTICE_SHADOWING__ = {
  buildShadowingPracticeQuestion,
  evaluateShadowingPracticeAttempt,
  handleShadowingKeyboardShortcut,
  SHADOWING_SHORTCUT_MAP,
  prAttachShadowing,
  prShadowEnabled,
  prShadowToggle,
  // v1.7.5 分工C：自动评分面板确认/覆盖入口（E2E 真点覆盖与单测直调）
  prShadowSubmitRating,
  state: () => prShadow,
};

// ===== v1.7.1（Round21 分工C）强化练习「今日错题本（Mistake Log）」专属二刷闭环 =====
// 冻结协议 §2.2 存储键 jpPracticeMistakeLog + §2.4 契约1/2：
//   每题作答（prGrade）时把该题结果记入 prState.results 并经 collectPracticeMistakeEntries
//   增量落库（flush 游标防同会话重复累加）；小结（prSummary）结算时冲刷余量并刷新徽标
//   #practice-mistake-count-badge 与小结按钮 #practice-retry-mistakes-btn（↻ 仅二刷今日错题）。
//   点击按钮 → buildMistakeReviewQueue 生成二刷队列 → 主动输出题（中译日默写兜底，必有题）
//   直接开场错题专属会次；二刷答 GOOD/EASY 自动从错题本消解（答对即出本）。

// 判分档位 → FSRS rating（SW GRADE_RATING 口径：again=1 hard=2 good=3 easy=4）
const PR_GRADE_RATING = { again: 1, hard: 2, good: 3, easy: 4 };

// 错题落库串行链：prGrade 与 prSummary 都会触发 flush，串行化防并发读改写竞态
let prMistakeChain = Promise.resolve();

// 判分落账（单题）：结果压入 prState.results → 只冲刷未落库增量（mistakeFlushed 游标），
// 防同一题在「作答时落库 + 结算时再冲刷」路径下 wrongCount 双计
function prFlushMistakeLog() {
  const run = async () => {
    const st = prState;
    const pending = (st.results || []).slice(st.mistakeFlushed || 0);
    if (pending.length) {
      st.mistakeFlushed = st.results.length;
      try {
        const cur = await chrome.storage.local.get('jpPracticeMistakeLog');
        const existing = Array.isArray(cur && cur.jpPracticeMistakeLog) ? cur.jpPracticeMistakeLog : [];
        const merged = collectPracticeMistakeEntries(existing, pending, Date.now());
        await chrome.storage.local.set({ jpPracticeMistakeLog: merged.updatedLog });
      } catch (_) { /* SW/storage 缺席（沙箱/旧环境）静默，绝不阻断练习流 */ }
    }
    prRefreshMistakeBadge();
  };
  prMistakeChain = prMistakeChain.then(run, run);
  return prMistakeChain;
}

// 错题徽标：读 jpPracticeMistakeLog 条数 → #practice-mistake-count-badge（0 词自动隐藏）。
// 徽标随 innerHTML 重建（开场/每题/小结都带同 ID 元素），故每次按当前 DOM 现查现写。
async function prRefreshMistakeBadge() {
  let n = 0;
  try {
    const cur = await chrome.storage.local.get('jpPracticeMistakeLog');
    n = Array.isArray(cur && cur.jpPracticeMistakeLog) ? cur.jpPracticeMistakeLog.length : 0;
  } catch (_) { n = 0; }
  const badge = prEl('practice-mistake-count-badge');
  if (badge) {
    badge.textContent = '⚖️ 今日错题本 ' + n + ' 词';
    badge.classList.toggle('hidden', n === 0);
  }
  return n;
}

// 小结区错题联动：#practice-retry-mistakes-btn 文案带词数、0 词隐藏（徽标同刷）
async function prSyncMistakeSummary() {
  const n = await prRefreshMistakeBadge();
  const btn = prEl('practice-retry-mistakes-btn');
  if (btn) {
    btn.textContent = '↻ 仅二刷今日错题（' + n + '）';
    if (btn.setAttribute) btn.setAttribute('data-mistake-count', String(n));
    if (typeof btn.hidden === 'boolean') btn.hidden = n === 0;
    btn.classList.toggle('hidden', n === 0);
  }
  return n;
}

// ===== v1.7.6（Round26 分工C）待同步队列微标（非阻塞，练习开场/小结自动刷新） =====
// GET_SYNC_STATUS（Track A 冻结端点）消费端：离线待同步/退避等待 → 琥珀「⏳ 待同步 N 条」、
// 冲突待决 → 红「⚠️ 冲突 N 条」；已同步/同步中/端点缺席（Track A 未合流）→ 隐藏。
// 恢复时机：storage.onChanged（jpVocab_/jpSync 前缀变更）+ online 事件自动重查（自动刷新状态）。
function prNormalizeSyncStatusForPractice(resp) {
  if (!resp || typeof resp !== 'object' || Array.isArray(resp)) return null;
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null; };
  const state = String(resp.state || (resp.status && resp.status.state) || '');
  const queueDepth = num(resp.queueDepth != null ? resp.queueDepth : (resp.pendingCount != null ? resp.pendingCount
    : (resp.status && resp.status.queueDepth)));
  const rawConflicts = resp.conflictPending || resp.conflicts || resp.pendingConflicts;
  const conflictCount = Array.isArray(rawConflicts) ? rawConflicts.length : num(resp.conflictCount);
  return {
    isConflict: state === 'CONFLICT_PENDING' || (conflictCount != null && conflictCount > 0),
    isQueued: state === 'BACKOFF_WAIT' || state === 'FAILED_EXHAUSTED' || (queueDepth != null && queueDepth > 0),
    queueDepth, conflictCount,
  };
}

// 微标状态计算（纯函数，单测直调）：norm → { show, tone, label }
function prSyncQueueBadgeState(norm) {
  if (norm && norm.isConflict) {
    const n = norm.conflictCount == null ? '' : norm.conflictCount + ' 条';
    return { show: true, tone: 'conflict', label: '⚠️ 同步冲突 ' + n + '待决' };
  }
  if (norm && norm.isQueued) {
    const n = norm.queueDepth == null ? '' : norm.queueDepth + ' 条';
    return { show: true, tone: 'queued', label: '⏳ 待同步 ' + n };
  }
  return { show: false, tone: 'queued', label: '' };
}

// 微标 DOM 刷新（现查现写——开场/小结 innerHTML 重建后按当前 DOM 直调）
async function prRefreshSyncQueueBadge() {
  let norm = null;
  try { norm = prNormalizeSyncStatusForPractice(await prMsg({ type: 'GET_SYNC_STATUS' })); } catch (_) { norm = null; }
  const st = prSyncQueueBadgeState(norm);
  const badge = prEl('practice-sync-queue-badge');
  if (badge) {
    badge.textContent = st.label;
    if (badge.setAttribute) badge.setAttribute('data-tone', st.tone);
    badge.classList.toggle('hidden', !st.show);
    if (badge.setAttribute) badge.setAttribute('data-visible', st.show ? '1' : '0');
  }
  return st;
}

// 微标自动刷新接线（恢复后自动刷新状态；沙箱/旧环境缺席全兜底）
try {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' && area !== 'sync') return;
      const hit = Object.keys(changes || {}).some((k) =>
        k.indexOf('jpVocab_') === 0 || k.indexOf('jpSync') === 0 || k === 'jpPracticeMistakeLog');
      if (hit) prRefreshSyncQueueBadge();
    });
  }
} catch (_) {}
try {
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', () => { prRefreshSyncQueueBadge(); });
  }
} catch (_) {}

// 错题专属二刷会次：jpPracticeMistakeLog → buildMistakeReviewQueue（v1.7.2 起默认启用 FSRS
// 遗忘率加权排程 useFsrsWeighting: true，computeMistakePriorityScore 遗忘风险插队，≤20 词）
// → 主动输出题（recall 中译日默写兜底，任何词条必有题）→ 真实 prRenderQ/prGrade 链路开场。
// 词条在生词本中的沿用真实 id（REVIEW_GRADE 直通 FSRS）；错题二刷答对（GOOD/EASY）自动消解出本。
async function prStartMistakeRetry() {
  prGo('practice');
  const root = prRoot();
  root.innerHTML = `<div class="prac-wrap"><p class="prac-tip">整理今日错题中…</p></div>`;
  let log = [];
  try {
    const cur = await chrome.storage.local.get('jpPracticeMistakeLog');
    log = Array.isArray(cur && cur.jpPracticeMistakeLog) ? cur.jpPracticeMistakeLog : [];
  } catch (_) { log = []; }
  // v1.7.2：FSRS 遗忘率加权二刷——久疏低稳定度错题（1-R 高）优先于刚错高频词，
  // 同分回退 wrongCount → lastWrongAt；队列项额外携带 priorityScore / forgettingRisk。
  const queue = buildMistakeReviewQueue(log, 20, { useFsrsWeighting: true });
  if (!queue.length) {
    root.innerHTML = `<div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-back2">← 返回</button></div>
      <p class="prac-tip">今日错题本是空的：先做一轮练习，答错的词会自动收进错题本。</p>
    </div>`;
    const back = prEl('prac-back2');
    if (back) back.addEventListener('click', prIntro);
    prRefreshMistakeBadge();
    return;
  }
  await prLoadKnown();
  const items = [];
  for (const m of queue) {
    const vq = prVocabByWord(m.word);
    const q = buildOutputQuestion({
      word: m.word,
      kana: m.reading || (vq && vq.kana) || '',
      meaning: m.meaning || (vq && vq.meaning) || '',
      pos: (vq && vq.pos) || '',
      sentence: (vq && vq.sentence) || '',
      sentences: (vq && Array.isArray(vq.sentences)) ? vq.sentences : [],
    }, []);
    if (q) {
      items.push({
        id: (vq && vq.id) || null,
        word: m.word,
        kana: m.reading || '',
        type: 'output',
        q: q,
        isMistakeRetry: true,
      });
    }
  }
  if (!items.length) {
    root.innerHTML = `<div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-back2">← 返回</button></div>
      <p class="prac-tip">错题队列没有可出的题（词条数据异常）。</p>
    </div>`;
    const back2 = prEl('prac-back2');
    if (back2) back2.addEventListener('click', prIntro);
    return;
  }
  prState.source = 'mistakes';
  prState.deckId = null;
  prState.unitIdx = null;
  prState.tag = null;
  prState.items = items;
  prState.idx = 0;
  prState.right = 0;
  prState.wrong = 0;
  prState.answered = false;
  prState.usedHint = false;
  prState.results = [];
  prState.mistakeFlushed = 0;
  prRenderQ();
}

// ===== v1.7.2（Round22 分工C）错题本 TSV/CSV 导出闭环（冻结协议 §2.2/§2.4/§2.5）=====
// 📤 #practice-export-mistakes-btn → prExportMistakeLog(format)：读取 jpPracticeMistakeLog →
// exportMistakeLogPayload（study.js 权威实现：tsv 无表头 Anki 直导 / csv RFC4180）→ Blob 下载，
// 下载通道缺席（沙箱/旧环境）降级写剪贴板；导出摘要持久化 jpMistakeLastExportSummary
// （{ format, exportedCount, byteLength, exportedAt }，sidepanel.js 侧 hydrate 回显读端），
// 并在 #practice-mistake-export-status 回显「已导出 N 条错题（TSV/CSV）」。

// UTF-8 字节长度（自含实现，不依赖 TextEncoder：沙箱/旧环境同样可算）
function prUtf8ByteLength(s) {
  const str = String(s == null ? '' : s);
  let n = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff) { n += 4; i++; } // 代理对（U+10000+）按 4 字节计
    else n += 3;
  }
  return n;
}

// 导出文件名时间戳（自含实现，如 20261114123059）
function prExportStamp() {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return '' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}

// 下载通道：Blob + a[download] 锚点；任一环节缺席抛错由调用方降级剪贴板
function prDownloadText(fileName, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  if (a.style) a.style.display = 'none';
  try { (document.body || document.documentElement).appendChild(a); } catch (_) {}
  a.click();
  if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
}

// 错题导出状态回显：#practice-mistake-export-status（徽标随视图重建，现查现写）
function prSetMistakeExportStatus(text) {
  const el = prEl('practice-mistake-export-status');
  if (el) el.textContent = String(text == null ? '' : text);
}

/**
 * 错题本导出控制器（v1.7.2 冻结协议 §4.3(2)2）。
 * @param {'tsv'|'csv'} [format='tsv'] tsv = Anki 直导（无表头）；csv = 带表头 RFC4180
 * @returns {Promise<{ok:boolean, format?:string, rowCount?:number, byteLength?:number,
 *                     fileName?:string, via?:string, reason?:string}>}
 */
async function prExportMistakeLog(format = 'tsv') {
  const fmt = format === 'csv' ? 'csv' : 'tsv';
  let log = [];
  try {
    const cur = await chrome.storage.local.get('jpPracticeMistakeLog');
    log = Array.isArray(cur && cur.jpPracticeMistakeLog) ? cur.jpPracticeMistakeLog : [];
  } catch (_) { log = []; }
  const payload = exportMistakeLogPayload(log, { format: fmt });
  if (!payload.rowCount) {
    prSetMistakeExportStatus('错题本为空，先做一轮练习再导出');
    return { ok: false, reason: 'empty' };
  }
  const ext = fmt === 'csv' ? 'csv' : 'tsv';
  const fileName = '今日错题本_' + prExportStamp() + '.' + ext;
  const byteLength = prUtf8ByteLength(payload.content);
  let via = 'download';
  try {
    prDownloadText(fileName, payload.content, payload.mimeType);
  } catch (_) {
    // 下载通道缺席（沙箱/无 Blob 环境）→ 剪贴板兜底
    via = 'clipboard';
    try {
      await navigator.clipboard.writeText(payload.content);
    } catch (_) {
      prSetMistakeExportStatus('导出失败：下载与剪贴板通道均不可用');
      return { ok: false, reason: 'no-channel' };
    }
  }
  // 导出摘要持久化（sidepanel.js hydrateMistakeLastExportSummary 读端回显「上次导出：…」）
  try {
    await chrome.storage.local.set({
      jpMistakeLastExportSummary: {
        format: fmt,
        exportedCount: payload.rowCount,
        byteLength: byteLength,
        exportedAt: Date.now(),
      },
    });
  } catch (_) { /* 摘要落库失败不阻断导出 */ }
  prSetMistakeExportStatus('已导出 ' + payload.rowCount + ' 条错题（' + (fmt === 'csv' ? 'CSV' : 'TSV') + '）');
  return { ok: true, format: fmt, rowCount: payload.rowCount, byteLength: byteLength, fileName: fileName, via: via };
}

// 「上次导出」持久化回显（与 sidepanel.js hydrateMistakeLastExportSummary 同文案口径）
async function prHydrateMistakeExportStatus() {
  let summary = null;
  try {
    const cur = await chrome.storage.local.get('jpMistakeLastExportSummary');
    summary = (cur && cur.jpMistakeLastExportSummary) || null;
  } catch (_) { summary = null; }
  const s = (summary && typeof summary === 'object') ? summary : null;
  if (s && (s.format === 'tsv' || s.format === 'csv') && Number(s.exportedCount) > 0) {
    const kb = (Number(s.byteLength) || 0) / 1024;
    const sizeText = kb >= 1 ? kb.toFixed(1) + ' KB' : (Number(s.byteLength) || 0) + ' B';
    prSetMistakeExportStatus('上次导出：' + String(s.format).toUpperCase() + ' ' + (Number(s.exportedCount) || 0) + ' 条（' + sizeText + '）');
    return true;
  }
  prSetMistakeExportStatus('尚未导出错题本');
  return false;
}

// 导出按钮接线（点击 = TSV Anki 直导；Shift+点击 = CSV 带表头；随视图重建现查现绑）
function prBindMistakeExportControls() {
  const btn = prEl('practice-export-mistakes-btn');
  if (btn && !btn.__mistakeExportBound) {
    btn.__mistakeExportBound = true;
    btn.addEventListener('click', (ev) => {
      prExportMistakeLog(ev && ev.shiftKey ? 'csv' : 'tsv');
    });
  }
  prHydrateMistakeExportStatus();
}

// v1.7.1 E2E 专用入口（verify-browser 第 ⑳ 段真实按键链路用）：仅替代 PRACTICE_GEN 出题
// 环节——注入题单后走产品真实 prRenderQ / prGrade / document keydown / 错题落库全链路。
// specs 元素支持两类：{ type:'shadowing_pronunciation', word, kana, reading, meaning,
// sentence, audioClipId, id } 与 output 原料 { word, kana, meaning, pos, sentence, id }。
async function e2eStartSession(specs) {
  prGo('practice');
  await prLoadKnown();
  const items = [];
  for (const raw of (Array.isArray(specs) ? specs : [])) {
    const sp = raw || {};
    const vq = prVocabByWord(sp.word);
    const id = sp.id != null ? sp.id : (vq && vq.id) || null;
    if (sp.type === 'shadowing_pronunciation') {
      items.push({
        id: id,
        word: sp.word,
        kana: sp.kana || '',
        type: 'shadowing_pronunciation',
        q: buildShadowingPracticeQuestion({
          word: sp.word,
          kana: sp.kana || '',
          reading: sp.reading || '',
          meaning: sp.meaning || '',
          contextSentence: sp.sentence || '',
          audioClipId: sp.audioClipId || null,
          hasNativeAudio: !!sp.audioClipId,
        }),
      });
    } else {
      const q = buildOutputQuestion({
        word: sp.word,
        kana: sp.kana || (vq && vq.kana) || '',
        meaning: sp.meaning != null ? sp.meaning : (vq && vq.meaning) || '',
        pos: sp.pos || (vq && vq.pos) || '',
        sentence: sp.sentence || '',
        sentences: (vq && Array.isArray(vq.sentences)) ? vq.sentences : [],
      }, []);
      if (q) items.push({ id: id, word: sp.word, kana: sp.kana || '', type: 'output', q: q });
    }
  }
  if (!items.length) return 0;
  prState.source = 'e2e';
  prState.deckId = null;
  prState.unitIdx = null;
  prState.tag = null;
  prState.items = items;
  prState.idx = 0;
  prState.right = 0;
  prState.wrong = 0;
  prState.answered = false;
  prState.usedHint = false;
  prState.results = [];
  prState.mistakeFlushed = 0;
  prRenderQ();
  return items.length;
}
// 挂载出口（错题本/二刷/E2E 会次注入，globalThis 免 import 直调）
globalThis.__JP_PRACTICE_SHADOWING__.collectPracticeMistakeEntries = collectPracticeMistakeEntries;
globalThis.__JP_PRACTICE_SHADOWING__.buildMistakeReviewQueue = buildMistakeReviewQueue;
globalThis.__JP_PRACTICE_SHADOWING__.MAX_MISTAKE_LOG_ENTRIES = MAX_MISTAKE_LOG_ENTRIES;
globalThis.__JP_PRACTICE_SHADOWING__.prStartMistakeRetry = prStartMistakeRetry;
globalThis.__JP_PRACTICE_SHADOWING__.e2eStartSession = e2eStartSession;
globalThis.__JP_PRACTICE_SHADOWING__.prRefreshMistakeBadge = prRefreshMistakeBadge;
// v1.7.2 分工C：FSRS 加权评分/错题导出内核与控制器出口（冻结协议 §2.1/§2.4）
globalThis.__JP_PRACTICE_SHADOWING__.computeMistakePriorityScore = computeMistakePriorityScore;
globalThis.__JP_PRACTICE_SHADOWING__.exportMistakeLogPayload = exportMistakeLogPayload;
globalThis.__JP_PRACTICE_SHADOWING__.MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT = MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT;
globalThis.__JP_PRACTICE_SHADOWING__.MISTAKE_EXPORT_COLUMNS = MISTAKE_EXPORT_COLUMNS;
globalThis.__JP_PRACTICE_SHADOWING__.prExportMistakeLog = prExportMistakeLog;
globalThis.__JP_PRACTICE_SHADOWING__.prHydrateMistakeExportStatus = prHydrateMistakeExportStatus;
// v1.7.6 分工C：待同步队列微标（GET_SYNC_STATUS 消费端，E2E/单测直调）
globalThis.__JP_PRACTICE_SHADOWING__.prNormalizeSyncStatusForPractice = prNormalizeSyncStatusForPractice;
globalThis.__JP_PRACTICE_SHADOWING__.prSyncQueueBadgeState = prSyncQueueBadgeState;
globalThis.__JP_PRACTICE_SHADOWING__.prRefreshSyncQueueBadge = prRefreshSyncQueueBadge;
// 侧栏装载即刷新错题徽标（静态骨架 #practice-mistake-count-badge；practice 视图外也在场）
// v1.7.2：同时接线 #practice-export-mistakes-btn 导出按钮并回显「上次导出」持久化摘要
try {
  if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
    prRefreshMistakeBadge();
    prBindMistakeExportControls();
  }
} catch (_) {}

// ===== v1.7.0（Round20 分工C）第六题型键盘流接线 =====
// document 级 keydown（bubble）：仅当前题 type === 'shadowing_pronunciation' 时介入；
// 纯函数 handleShadowingKeyboardShortcut 判定后按命令分派——r/R 启停录音、p/P 重播原声、
// 1-4 手动 FSRS 评分（1=AGAIN 2=HARD 3=GOOD 4=EASY 直通 REVIEW_GRADE）、Enter 评分出炉后
// 立即下一题（prGrade 延时推进带同题守卫，不会双跳）。已判分（answered）后键盘流收口，
// 防旧题重复判分；命中命令时高亮 .shadowing-kbd-hints 对应按键（is-active 约 240ms）。
const PR_SHADOW_KBD_DELAY = 240; // 按键高亮激活态持续时长（ms）

function prShadowKbdFlash(command) {
  const box = prEl('practice-shadowing-kbd-hints');
  if (!box || !box.querySelectorAll) return;
  const kbdAttr = command === 'start_record' || command === 'stop_record' ? 'r'
    : command === 'replay_audio' ? 'p'
      : command === 'submit_rating' ? 'rate'
        : command === 'next_question' ? 'enter' : '';
  if (!kbdAttr) return;
  const items = box.querySelectorAll('[data-kbd="' + kbdAttr + '"]') || [];
  for (const el of items) {
    el.classList.add('is-active');
    setTimeout(() => { try { el.classList.remove('is-active'); } catch (_) {} }, PR_SHADOW_KBD_DELAY);
  }
}

function prShadowKeydown(e) {
  const st = prState;
  const it = st.items && st.items[st.idx];
  if (!it) return;
  // v2.0 非跟读题型的统一键盘流：选择题 1-4 直选、任意非输入焦点的 R/P 重播发音
  if (it.type !== 'shadowing_pronunciation') {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const sec = prRoot();
    if (!sec || (sec.classList && sec.classList.contains('hidden'))) return;
    const tag = String((e.target && e.target.tagName) || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'r' || e.key === 'R' || e.key === 'p' || e.key === 'P') {
      if (e.preventDefault) e.preventDefault();
      if (it.type === 'listen') prSpeakListen(it);
      else speakJa(it.word);
      return;
    }
    if (!st.answered && (it.type === 'quiz' || it.type === 'listen') && ['1', '2', '3', '4'].includes(e.key)) {
      const idx = Number(e.key) - 1;
      if (it.q && Array.isArray(it.q.options) && idx < it.q.options.length) {
        if (e.preventDefault) e.preventDefault();
        prJudgeChoice(idx);
      }
    }
    return;
  }
  const res = handleShadowingKeyboardShortcut({
    key: e.key,
    code: e.code,
    altKey: !!e.altKey,
    ctrlKey: !!e.ctrlKey,
    metaKey: !!e.metaKey,
    targetTagName: (e.target && e.target.tagName) || '',
    isContentEditable: !!(e.target && e.target.isContentEditable),
  }, {
    mode: 'shadowing_pronunciation',
    isRecording: !!prShadow.recording,
    hasEvaluatedScore: !!prShadow.result,
    hasAudioClip: !!(it.q && it.q.audioClipId),
  });
  if (!res.handled) return;
  if (e.preventDefault) e.preventDefault();
  if (res.command === 'next_question') {
    // v1.7.5：确认窗内 Enter = 先落账推荐档位（同步入账）再立即推进（prGrade 延时定时器
    // 由同题守卫作废，绝不双跳）；无确认窗（非口语会次/已收口）保持原直推语义。
    if (prShadow.pendingRating != null) prShadowSubmitRating(prShadow.pendingRating);
    if (st.items[st.idx] === it) { // 同题守卫：评分延时推进已先行时不再跳
      st.idx++;
      if (st.idx >= st.items.length) prSummary();
      else prRenderQ();
    }
    return;
  }
  if (st.answered) return; // 已判分：键盘流收口（评分/录音/重播防旧题重判）
  // v1.7.5：确认窗内仅评分可介入（r 重启录音 / p 重播在待确认态收口，防旧题录音会话叠加）
  if (prShadow.pendingRating != null && res.command !== 'submit_rating') return;
  prShadowKbdFlash(res.command);
  if (res.command === 'start_record' || res.command === 'stop_record') {
    prShadowToggle();
    return;
  }
  if (res.command === 'replay_audio') {
    prShadowDemoPlay(it);
    return;
  }
  if (res.command === 'submit_rating') {
    // v1.7.5：确认窗存活时经 prShadowSubmitRating 落账（清定时器 + 面板确认态回显）；
    // 无确认窗（面板缺席/旧环境）保持原直通路径语义不变。
    if (prShadow.pendingRating != null) { prShadowSubmitRating(res.ratingValue); return; }
    st.answered = true; // 手动评分同样落账一次（自动评分路径已在 prShadowToggle 置位）
    prGrade(res.ratingValue === 4 ? 'easy' : res.ratingValue === 3 ? 'good'
      : res.ratingValue === 2 ? 'hard' : 'again');
  }
}
try {
  document.addEventListener('keydown', prShadowKeydown);
} catch (_) {}

// —— 1.6.1 已知词联动提示（轻量）——
// 出题时若词在 jpKnown（GET_VOCAB 响应的 known 对象，键 = SW normalizeWord 规整后的
// 词头），题目标注「👁 已知」小角标。纯展示：不改判分、不改队列。练习开场取一次缓存，
// 不新增 SW 端点；normalizeWord 在本模块复刻 SW 实现，保证键口径一致。
function prNormalizeWord(w) {
  return String(w || '')
    .trim()
    .replace(/^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu, '')
    .slice(0, 80);
}
let prKnownSet = null; // null = 尚未取到/取失败（不标注）；Set = 已知词键集合
let prVocabList = [];  // 1.6.3：GET_VOCAB 全量列表缓存（output 题型取 sentence/meaning/pos 用）
async function prLoadKnown() {
  try {
    const res = await prMsg({ type: 'GET_VOCAB' });
    prKnownSet = new Set(Object.keys((res && res.known) || {}));
    prVocabList = (res && Array.isArray(res.list)) ? res.list : [];
  } catch (_) {
    prKnownSet = null;
    prVocabList = [];
  }
}
// 按词头（SW normalizeWord 口径）在缓存词表里找生词条目
function prVocabByWord(word) {
  const key = prNormalizeWord(word);
  return prVocabList.find(function (x) { return prNormalizeWord(x && x.word) === key; }) || null;
}
function prIsKnown(word) {
  return !!prKnownSet && prKnownSet.has(prNormalizeWord(word));
}

// ===== 1.6.4 原声切片联动（Round14 分工C）：听音题与通勤模式优先播真人原声 =====
// 数据链路与复习卡一致：GET_AUDIO_CLIP（冻结协议 §2.2）→ new Audio 播放视频原声切片；
// 未命中/播放失败无缝回退 TTS（speakJa），绝不静音卡死。会话内缓存 100 条 URL。
const prClipCache = new Map();

async function prFetchClip(word) {
  const w = String(word || '');
  if (!w) return null;
  const vq = prVocabByWord(w);
  const key = (vq && vq.audioClipId) || ('w:' + w);
  if (prClipCache.has(key)) return prClipCache.get(key);
  let url = null;
  try {
    const res = await prMsg({ type: 'GET_AUDIO_CLIP', clipId: (vq && vq.audioClipId) || undefined, word: w });
    url = res && res.ok && res.dataUrl ? res.dataUrl : null;
  } catch (_) { url = null; }
  prClipCache.set(key, url);
  if (prClipCache.size > 100) {
    const oldest = prClipCache.keys().next().value;
    if (oldest !== undefined) prClipCache.delete(oldest);
  }
  return url;
}

// DataURL 播放：播完 resolve；构造/加载/play 失败 reject（调用方回退 TTS）
function prPlayAudioUrl(url) {
  return new Promise((resolve, reject) => {
    try {
      const a = new Audio(url);
      a.onended = function () { resolve(true); };
      a.onerror = function () { reject(new Error('AUDIO_PLAY_FAIL')); };
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(reject);
    } catch (e) { reject(e); }
  });
}

// 听音辨词出题/重听：带原声切片的词优先播真人原声，失败/无切片回退 TTS
async function prSpeakListen(it) {
  const url = await prFetchClip(it && it.word);
  if (url) {
    try {
      await prPlayAudioUrl(url);
      return;
    } catch (_) { /* 落回 TTS */ }
  }
  if (hasJaVoice()) speakJa((it && it.q && it.q.say) || (it && it.word) || '');
}

// —— 朗读（1.4.8）：改用共享 TTS 模块（与侧栏同一套嗓音择优 + 设置页语速/嗓音）——
import { createJaSpeaker, hasJaVoice } from '../lib/tts.js';
// 1.6.3 第五题型「主动输出」：罗马字直接键入自动转假名 + 标签防御读取（均纯函数库）
import { romajiToHira, isRomajiQuery } from '../lib/romaji.js';
// v1.6.9 第六题型：波形比对 + 三级无感降级采集（复用复习卡跟读同一套 lib 内核，冻结协议 §2.3）
// v1.7.5 Round25 分工C：scoreShadowingWaveformSample 轻量分项评分（音高/节奏分项条）+
// recommendFsrsRatingFromShadowScore 推荐档位（§3 跨路解耦契约，与 Track B 同构）
import { vocabTags, compareShadowingWaveforms, createShadowingAudioCapture,
  scoreShadowingWaveformSample, recommendFsrsRatingFromShadowScore } from '../lib/study.js';
// v1.7.1 分工C：错题本内核（study.js 权威实现 + 本模块同向量再导出，冻结协议 §2.4/§2.6）
import {
  collectPracticeMistakeEntries,
  buildMistakeReviewQueue,
  MAX_MISTAKE_LOG_ENTRIES,
  // v1.7.2 分工C：FSRS 遗忘率加权排程 + 错题本 Anki/CSV 导出内核（冻结协议 §2.1/§2.4）
  computeMistakePriorityScore,
  exportMistakeLogPayload,
  MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT,
  MISTAKE_EXPORT_COLUMNS,
} from '../lib/study.js';
export { collectPracticeMistakeEntries, buildMistakeReviewQueue, MAX_MISTAKE_LOG_ENTRIES };
export { computeMistakePriorityScore, exportMistakeLogPayload, MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT, MISTAKE_EXPORT_COLUMNS };
const prSpeaker = createJaSpeaker();
function speakJa(text) {
  prSpeaker.speak(text);
}
// 1.6.1：练习模块的朗读真正接设置页（jpSettings.ttsRate/ttsVoiceName）。此前仅复习卡
// jaSpeaker.configure 接入（sidepanel.js），练习侧一直用模块默认语速 0.95——通勤模式
// 依赖语速节奏，这里补齐：模块加载时取一次设置 configure；变化后在下次进入练习生效。
(async () => {
  try {
    const res = await prMsg({ type: 'GET_SETTINGS' });
    const s = (res && res.settings) || {};
    prSpeaker.configure({ rate: s.ttsRate, voiceName: s.ttsVoiceName });
  } catch (_) {}
})();

// —— 会话状态 ——
const prState = {
  items: [], idx: 0, right: 0, wrong: 0,
  answered: false, usedHint: false, // 1.6.3：output 题用了提示 → 答对只计 Hard(2)
  source: 'queue', deckId: null, unitIdx: null, deckName: '', tag: null,
  // v1.7.1 错题本：本轮作答结果流水（prGrade 压入）+ 落库游标（防作答/结算双计）
  results: [], mistakeFlushed: 0,
};

// —— 开场选择 ——
async function prDeckCurrent() {
  // 1.4.8 修复：与 sidepanel.js 的 jpDeckProgress 契约对齐——
  //   { current: 'deckId', unitIdx: { deckId: 序号 } }（此前按 {current:{deckId}} 解析，
  //   c.deckId 恒 undefined，「练当前词书」按钮永不出现）。
  // 兼容旧对象结构 {current:{deckId,unitIdx}}，宽容解析。
  try {
    const l = await chrome.storage.local.get('jpDeckProgress');
    const s = await chrome.storage.sync.get('jpDeckProgress');
    const d = (l && l.jpDeckProgress) || (s && s.jpDeckProgress) || {};
    const cur = d.current;
    let deckId = null;
    let unitIdx = 0;
    if (typeof cur === 'string') {
      deckId = cur;
      const v = d.unitIdx && d.unitIdx[deckId];
      unitIdx = Number.isFinite(Number(v)) ? Number(v) : 0;
    } else if (cur && typeof cur === 'object' && cur.deckId) {
      deckId = cur.deckId; // 旧结构兜底
      unitIdx = Number(cur.unitIdx) || 0;
    }
    if (!deckId) return null;
    // 书名与单元名：GET_DECKS 现查（SW 懒加载 decks.json）
    let name = '当前词书';
    let unitName = '';
    try {
      const res = await prMsg({ type: 'GET_DECKS' });
      const deck = ((res && res.decks) || []).find((x) => x && x.id === deckId);
      if (deck) {
        name = deck.name || deckId;
        const units = Array.isArray(deck.units) ? deck.units : [];
        if (units[unitIdx]) unitName = `第 ${unitIdx + 1} 单元`;
      }
    } catch (_) {}
    return { deckId, unitIdx, name, unitName };
  } catch (_) {}
  return null;
}

async function prIntro() {
  prGo('practice');
  const cur = await prDeckCurrent();
  const root = prRoot();
  root.innerHTML = `
    <div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-back">← 返回生词本</button>
        <span class="practice-mistake-count-badge hidden" id="practice-mistake-count-badge" title="今日错题本待复习词数（答对 GOOD/EASY 自动消解出本）">⚖️ 今日错题本 0 词</span>
        <!-- v1.7.6（Round26 分工C）待同步队列微标：离线/积压时非阻塞提示（prRefreshSyncQueueBadge 刷新） -->
        <span class="practice-sync-queue-badge hidden" id="practice-sync-queue-badge" title="多端同步队列状态（离线待同步 / 冲突待决）"></span>
      </div>
      <h2 class="prac-title">题型练习</h2>
      <p class="prac-sub">四选一 · 假名拼写 · 听音辨词 · 例句填空 · 主动输出 · 原声跟读，每轮混出 10 词</p>
      <!-- v1.7.2 错题本导出：📤 TSV Anki 直导（Shift+点击 = CSV）；状态回显「已导出 N 条 / 上次导出」 -->
      <div class="practice-mistake-row">
        <button type="button" class="btn practice-export-mistakes-btn" id="practice-export-mistakes-btn" title="把今日错题本导出为 Anki 直导 TSV（Shift+点击 = CSV 带表头）；导出摘要持久化并在右侧回显">📤 导出错题（TSV）</button>
        <span class="practice-mistake-export-status" id="practice-mistake-export-status">尚未导出错题本</span>
      </div>
      <div class="prac-menu">
        <button class="btn primary" id="prac-queue">▶ 练今日队列</button>
        ${cur ? `<button class="btn" id="prac-deck">📖 练《${prEsc(cur.name)}》${cur.unitName ? prEsc(cur.unitName) : '当前单元'}</button>` : ''}
        ${prCommuteState.paused && prCommuteState.items.length ? `<button class="btn" id="prac-commute-continue">🎧 继续通勤听（暂停于第 ${Math.min(prCommuteState.idx + 1, prCommuteState.items.length)} / ${prCommuteState.items.length} 词）</button>` : ''}
      </div>
      <div id="prac-body"></div>
      <label class="practice-mode-row" title="v1.6.9 第六题型：词条带原声切片时，每轮第 2/5/8… 题替换为原声影子跟读（录音比对评分直通 FSRS）">
        <input type="checkbox" id="practice-mode-shadowing-toggle" checked />
        <span>🎙️ 原声跟读题（第六题型口语实战）</span>
      </label>
    </div>`;
  prEl('prac-back').addEventListener('click', () => prGo('home'));
  prEl('prac-queue').addEventListener('click', () => prStart('queue'));
  prRefreshMistakeBadge(); // v1.7.1：开场即刷新错题徽标（今日错题本词数）
  prRefreshSyncQueueBadge(); // v1.7.6：开场即刷新待同步队列微标（离线/积压/冲突态）
  prBindMistakeExportControls(); // v1.7.2：错题导出按钮接线 + 上次导出摘要回显
  const deckBtn = prEl('prac-deck');
  if (deckBtn && cur) {
    deckBtn.addEventListener('click', () => prStart('deck', cur.deckId, cur.unitIdx));
  }
  // 1.6.1：上次通勤播放被自动暂停（切走页面/切视图）→ 开场菜单给「继续」入口
  const contBtn = prEl('prac-commute-continue');
  if (contBtn) {
    contBtn.addEventListener('click', () => {
      prCommuteState.paused = false;
      prCommuteResume();
    });
  }
}

// —— 出题与答题流 ——
async function prStart(source, deckId, unitIdx) {
  const root = prRoot();
  prState.source = source;
  prState.deckId = deckId == null ? null : deckId;
  prState.unitIdx = unitIdx == null ? null : unitIdx;
  root.innerHTML = `<div class="prac-wrap"><p class="prac-tip">出题中…</p></div>`;
  const m = { type: 'PRACTICE_GEN', source, n: 10 };
  if (source === 'deck') { m.deckId = deckId; m.unitIdx = unitIdx; }
  let res = null;
  try { res = await prMsg(m); } catch (_) {}
  const items = (res && res.items) || [];
  if (!items.length) {
    root.innerHTML = `<div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-back2">← 返回</button></div>
      <p class="prac-tip">没有可练习的词：${source === 'deck' ? '该单元没有收录进词典的词' : '生词本里还没有到期复习或未学的新词'}。</p>
    </div>`;
    prEl('prac-back2').addEventListener('click', prIntro);
    return;
  }
  prState.items = items;
  prState.idx = 0;
  prState.right = 0;
  prState.wrong = 0;
  prState.tag = null;
  prState.results = []; // v1.7.1 错题本：新会次作答流水清零
  prState.mistakeFlushed = 0;
  await prLoadKnown(); // 1.6.1 已知词缓存 + 1.6.3 词表缓存（output 题型依赖收藏上下文）
  prState.items = prAttachOutput(items); // 1.6.3：按位混入第 5 题型（造不出保持原题型）
  prState.items = prAttachShadowing(prState.items); // v1.6.9：按位混入第 6 题型（带原声切片 + 开关开启才替换）
  prRenderQ();
}

// —— 1.6.3 标签专属练习（🎯 仅刷此标签的「练习」半边）——
// 监听 jp:practice-tag（e.detail={tag}）：取该标签的生词（打乱后 ≤15 词）整队出
// output 题（助词/活用/中译日默写三模式，recall 兜底保证有词必出题）。
async function prStartTagged(tag) {
  prGo('practice');
  tag = String(tag == null ? '' : tag).trim();
  const root = prRoot();
  root.innerHTML = `<div class="prac-wrap"><p class="prac-tip">出题中…</p></div>`;
  await prLoadKnown();
  const picked = prVocabList.filter(function (x) {
    return x && x.type !== 'sentence' && vocabTags(x).indexOf(tag) >= 0;
  });
  for (let i = picked.length - 1; i > 0; i--) { // Fisher-Yates 打乱
    const j = Math.floor(Math.random() * (i + 1));
    const t = picked[i]; picked[i] = picked[j]; picked[j] = t;
  }
  const items = [];
  for (const x of picked) {
    const q = buildOutputQuestion({
      word: x.word || '',
      kana: x.kana || '',
      meaning: x.meaning || '',
      pos: x.pos || '',
      sentence: x.sentence || '',
      sentences: Array.isArray(x.sentences) ? x.sentences : [],
    }, []);
    if (q) items.push({ id: x.id || null, word: x.word, kana: x.kana || '', type: 'output', q: q });
    if (items.length >= 15) break;
  }
  if (!items.length) {
    root.innerHTML = `<div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-back2">← 返回</button></div>
      <p class="prac-tip">标签「${prEsc(tag)}」下还没有可练的词：先在生词本给词条打上这个标签。</p>
    </div>`;
    const back = prEl('prac-back2');
    if (back) back.addEventListener('click', prIntro);
    return;
  }
  prState.source = 'tag';
  prState.deckId = null;
  prState.unitIdx = null;
  prState.tag = tag;
  prState.items = items;
  prState.idx = 0;
  prState.right = 0;
  prState.wrong = 0;
  prState.results = []; // v1.7.1 错题本：新会次作答流水清零
  prState.mistakeFlushed = 0;
  prRenderQ();
}

function prHeadHTML() {
  const st = prState;
  return `
    <div class="prac-top">
      <button class="btn ghost" id="prac-quit">← 退出</button>
      <span class="prac-prog">第 ${st.idx + 1} / ${st.items.length} 题 · ✔ ${st.right} ✘ ${st.wrong}</span>
      <!-- v1.7.1 错题本徽标：prRefreshMistakeBadge 按 jpPracticeMistakeLog 条数刷新（0 词隐藏） -->
      <span class="practice-mistake-count-badge hidden" id="practice-mistake-count-badge" title="今日错题本待复习词数（答对 GOOD/EASY 自动消解出本）">⚖️ 今日错题本 0 词</span>
    </div>`;
}

function prRenderQ() {
  const st = prState;
  const it = st.items[st.idx];
  if (!it) { prSummary(); return; }
  st.answered = false;
  st.usedHint = false; // 1.6.3：每题重置提示标记（output 题判 Hard/Good 用）
  const root = prRoot();
  // 1.6.1：题型标签 + 已知词角标（jpKnown 命中时展示「👁 已知」，纯展示不改判分）
  const known = prIsKnown(it.word)
    ? '<i class="prac-known" title="该词已在已知词表，仍会出现在练习里供巩固">👁 已知</i>'
    : '';
  // v1.7.1：错题二刷专属标记（prStartMistakeRetry 会次的题目带 isMistakeRetry）
  const mistakeMark = it.isMistakeRetry
    ? '<i class="prac-mistake-mark" title="来自今日错题本的专属二刷会次">⚖️ 错题二刷</i>'
    : '';
  const tag = `<p class="prac-type">${PR_TYPES[it.type] || it.type}${known}${mistakeMark}</p>`;
  let body = '';
  if (it.type === 'quiz') {
    body = `${tag}
      <div class="prac-word-row">
        <h2 class="prac-word">${prEsc(it.word)}</h2>
        <button class="icon-btn" id="prac-speak" title="朗读">🔊</button>
      </div>
      ${it.kana ? `<p class="prac-kana">${prEsc(it.kana)}</p>` : ''}
      <p class="prac-tip">选出正确的中文释义（快捷键 <kbd>1-4</kbd> · <kbd>R</kbd> 朗读）</p>
      <div class="prac-opts" id="prac-opts">${it.q.options.map((o, i) => `<button class="prac-opt" data-i="${i}"><span class="prac-opt-k">${i + 1}</span> ${prEsc(o)}</button>`).join('')}</div>`;
  } else if (it.type === 'kana') {
    body = `${tag}
      <div class="prac-word-row">
        <h2 class="prac-word">${prEsc(it.word)}</h2>
        <button class="icon-btn" id="prac-speak" title="朗读">🔊</button>
      </div>
      <p class="prac-tip">写出它的读音（平假名）：${prEsc(it.q.tip)}</p>
      <input class="prac-input" id="prac-input" autocomplete="off" spellcheck="false" placeholder="例如：は" />
      <div class="prac-actions"><button class="btn primary" id="prac-submit">提交（Enter）</button></div>
      <p class="prac-fb" id="prac-fb"></p>`;
  } else if (it.type === 'listen') {
    // 1.6.4：词条带原声切片 → 🎙️ 真人原声徽标提示（出题时优先播切片而非 TTS）
    const clipVq = prVocabByWord(it.word);
    const clipBadge = clipVq && clipVq.audioClipId
      ? '<i class="prac-clip-badge" title="本词带视频原声切片，正在优先播放真人原声">🎙️ 真人原声</i>'
      : '';
    body = `${tag}
      <div class="prac-listen-row">
        <button class="icon-btn big" id="prac-speak" title="再听一次">🔊</button>
        <span class="prac-tip">听读音，选出对应的词${clipBadge}</span>
        <button class="btn tiny" id="prac-listen-fallback" title="设备没有日文语音时，改看文字作答">听不见？显示文字</button>
      </div>
      <div class="prac-opts" id="prac-opts">${it.q.options.map((o, i) => `<button class="prac-opt" data-i="${i}"><span class="prac-opt-k">${i + 1}</span> ${prEsc(o)}</button>`).join('')}</div>`;
  } else if (it.type === 'output') {
    // 1.6.3 第五题型：助词/活用挖空 → 主动键入；降级模式 → 中译日默写
    const q = it.q || {};
    const promptHtml = q.mode === 'recall'
      ? `<div class="prac-word-row"><h2 class="prac-word">${prEsc(q.z || '（缺释义）')}</h2></div>
      ${q.pos ? `<p class="prac-out-pos">${prEsc(q.pos)}</p>` : ''}
      <p class="prac-tip">${prEsc(q.tip || '默写出这个词的日文写法')}</p>`
      : `<p class="prac-cloze">${prEsc(q.sentence || '')}</p>
      ${q.z ? `<p class="prac-z">释义：${prEsc(q.z)}</p>` : ''}
      <p class="prac-tip">${prEsc(q.tip || '')}</p>`;
    body = `${tag}${promptHtml}
      <input class="prac-input" id="prac-input" autocomplete="off" spellcheck="false" placeholder="输入答案（可直接打罗马字）" />
      <p class="prac-romaji" id="prac-romaji"></p>
      <div class="prac-actions">
        <button class="btn" id="prac-hint">提示</button>
        <button class="btn primary" id="prac-submit">提交（Enter）</button>
      </div>
      <p class="prac-fb" id="prac-fb"></p>`;
  } else if (it.type === 'shadowing_pronunciation') {
    // v1.6.9 第六题型：原声示范 → 影子跟读录音（三级无感降级）→ 波形比对评分徽标
    const q = it.q || {};
    body = `${tag}
      <div class="prac-word-row">
        <h2 class="prac-word">${prEsc(q.word || it.word)}</h2>
        <button class="icon-btn" id="prac-speak" title="再听原声示范">🔊</button>
      </div>
      ${q.reading ? `<p class="prac-kana">${prEsc(q.reading)}</p>` : ''}
      ${q.meaning ? `<p class="prac-z">释义：${prEsc(q.meaning)}</p>` : ''}
      <p class="prac-cloze">🎯 跟读目标：${prEsc(q.targetText || q.word || it.word)}</p>
      <p class="prac-tip">${prEsc(q.promptLabel || '请听原声示范后进行影子跟读')}</p>
      <div class="practice-shadowing-box" id="practice-shadowing-box">
        <div class="practice-shadowing-actions">
          <button class="btn primary practice-shadowing-record-btn" id="practice-shadowing-record-btn">🎙️ 开始跟读</button>
          <span class="practice-shadowing-score-badge hidden" id="practice-shadowing-score-badge">—</span>
        </div>
        <div class="shadowing-kbd-hints" id="practice-shadowing-kbd-hints" title="口语跟读全键盘操作（Round20）">
          <span class="shadowing-kbd-item" data-kbd="r"><kbd>R</kbd> 开始/停止录音</span>
          <span class="shadowing-kbd-sep">·</span>
          <span class="shadowing-kbd-item" data-kbd="p"><kbd>P</kbd> 重播原声</span>
          <span class="shadowing-kbd-sep">·</span>
          <span class="shadowing-kbd-item" data-kbd="rate"><kbd>1-4</kbd> 评分</span>
          <span class="shadowing-kbd-sep">·</span>
          <span class="shadowing-kbd-item" data-kbd="enter"><kbd>Enter</kbd> 下一题</span>
        </div>
        <p class="prac-fb" id="prac-fb"></p>
      </div>`;
  } else {
    body = `${tag}
      <p class="prac-cloze">${prEsc(it.q.sentence)}</p>
      ${it.q.z ? `<p class="prac-z">中译：${prEsc(it.q.z)}</p>` : ''}
      <input class="prac-input" id="prac-input" autocomplete="off" spellcheck="false" placeholder="填入挖空的原词" />
      <div class="prac-actions">
        <button class="btn" id="prac-hint">首字提示</button>
        <button class="btn primary" id="prac-submit">提交（Enter）</button>
      </div>
      <p class="prac-fb" id="prac-fb"></p>`;
  }
  root.innerHTML = `<div class="prac-wrap">${prHeadHTML()}<div class="prac-card" id="prac-card">${body}</div></div>`;

  // v1.7.5：退出练习即作废跟读确认窗（防旧题定时器在回主页后污染判分）
  prEl('prac-quit').addEventListener('click', () => { prShadowCancelConfirm(); prRefresh(); prGo('home'); });
  const speak = prEl('prac-speak');
  // 1.6.4：听音题重听走原声优先链路（prSpeakListen）；其余题型保持直接 TTS
  if (speak) {
    speak.addEventListener('click', function () {
      if (it.type === 'listen') prSpeakListen(it);
      else if (it.type === 'shadowing_pronunciation') prShadowDemoPlay(it); // v1.6.9：原声切片优先重播
      else speakJa(it.word);
    });
  }
  // 1.4.8：无日文语音的设备上听音辨词无法作答——给文字回退入口
  const fb = prEl('prac-listen-fallback');
  if (fb) {
    fb.addEventListener('click', () => {
      fb.disabled = true;
      const row = fb.parentElement;
      if (row) row.innerHTML = `<span class="prac-tip">无声环境 · 直接看词选义</span>`;
      const wr = document.createElement('div');
      wr.className = 'prac-word-row';
      wr.innerHTML = `<h2 class="prac-word">${prEsc(it.word)}</h2>`;
      row.insertAdjacentElement('afterend', wr);
    });
  }
  if (it.type === 'quiz' || it.type === 'listen') {
    root.querySelectorAll('.prac-opt').forEach((el) => {
      el.addEventListener('click', () => prJudgeChoice(Number(el.dataset.i)));
    });
  }
  const input = prEl('prac-input');
  const judgeInputFn = it.type === 'output' ? prJudgeOutput : prJudgeText; // 1.6.3：output 走三档判分
  if (input) {
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') judgeInputFn(); });
    input.focus();
  }
  const submit = prEl('prac-submit');
  if (submit) submit.addEventListener('click', judgeInputFn);
  // 1.6.3：output 题罗马字直接键入 → 实时预览转换后的假名（不改动输入框内容，判分时同样转换）
  if (it.type === 'output' && input) {
    input.addEventListener('input', () => {
      const prev = prEl('prac-romaji');
      if (!prev) return;
      const v = String(input.value || '');
      prev.textContent = isRomajiQuery(v) ? '↪ ' + romajiToHira(v) : '';
    });
  }
  const hint = prEl('prac-hint');
  if (hint) {
    hint.addEventListener('click', () => {
      hint.disabled = true;
      st.usedHint = true; // 1.6.3：output 题用提示后答对只计 Hard(2)
      const fb = prEl('prac-fb');
      if (!fb) return;
      if (it.type === 'output' && it.q.mode === 'particle') {
        fb.textContent = '提示：助词是 は / が / を / に / で / へ / と / から / まで / より 中的一个';
      } else {
        const ans = it.type === 'output' && it.q.hintChar ? it.q.hintChar : String(it.q.answer).charAt(0);
        fb.textContent = `提示：首字是「${ans}」`;
      }
    });
  }
  if (it.type === 'listen') prSpeakListen(it); // 1.6.4 自动朗读：原声切片优先，失败回退 TTS（无日文语音时不出假声，走文字回退）
  if (it.type === 'shadowing_pronunciation') prBindShadowing(it); // v1.6.9：录音按钮绑定 + 出题自动示范播放
  prRefreshMistakeBadge(); // v1.7.1：每题渲染后按错题本现状重刷徽标（innerHTML 重建后重挂新元素）
}

// —— 判分（定死协议：对 good / 错 again）——
function prJudgeChoice(i) {
  const st = prState;
  if (st.answered) return;
  st.answered = true;
  const it = st.items[st.idx];
  const good = i === it.q.answer;
  const opts = Array.from(prRoot().querySelectorAll('.prac-opt'));
  opts.forEach((el) => { el.disabled = true; });
  if (opts[i]) opts[i].classList.add(good ? 'is-right' : 'is-wrong');
  if (!good && opts[it.q.answer]) opts[it.q.answer].classList.add('is-right', 'is-reveal'); // 高亮正确项
  prGrade(good);
}

function prJudgeText() {
  const st = prState;
  if (st.answered) return;
  st.answered = true;
  const it = st.items[st.idx];
  const input = prEl('prac-input');
  const good = kataToHiraEq(input && input.value, it.q.answer);
  const fb = prEl('prac-fb');
  if (fb) {
    fb.textContent = good ? `✓ 正确：${it.q.answer}` : `✗ 正确答案：${it.q.answer}`;
    fb.classList.add(good ? 'ok' : 'no');
  }
  if (input) input.disabled = true;
  const hint = prEl('prac-hint');
  if (hint) hint.disabled = true;
  prGrade(good);
}

// 1.6.3 output 题判分：命中 accept（汉字/假名/罗马字等价）→ good 或 hard（用过提示），
// 未命中 → again。反馈带正确答案 + 完整原句（降级 recall 无原句只给答案）。
function prJudgeOutput() {
  const st = prState;
  if (st.answered) return;
  st.answered = true;
  const it = st.items[st.idx];
  const input = prEl('prac-input');
  const grade = prJudgeOutputAnswer(it.q, input ? input.value : '', st.usedHint);
  const good = grade !== 'again';
  const fb = prEl('prac-fb');
  if (fb) {
    fb.textContent = good
      ? `✓ 正确：${it.q.answer}`
      : `✗ 正确答案：${it.q.answer}${it.q.full ? '　·　原句：' + it.q.full : ''}`;
    fb.classList.add(good ? 'ok' : 'no');
  }
  if (input) input.disabled = true;
  const hint = prEl('prac-hint');
  if (hint) hint.disabled = true;
  prGrade(grade);
}

// 判分落账：result = 'good'|'hard'|'again'|'easy'（output 三档 / 口语键盘 easy 四档）
// 或 true/false（旧题型兼容，true=good false=again）。FSRS 直通：good=3 / hard=2 / again=1 /
// easy=4（SW GRADE_RATING）。v1.7.0：延时推进带同题守卫——键盘 Enter 已先行推进下一题时
// （当前题对象已不在 idx 位），旧定时器直接作废，绝不双跳漏题。
async function prGrade(result) {
  const st = prState;
  const grade = typeof result === 'string' ? result : (result ? 'good' : 'again');
  if (grade === 'again') st.wrong++; else st.right++;
  const it = st.items[st.idx];
  // v1.7.1 错题本：本题结果压入作答流水（错题/消解归并在 collectPracticeMistakeEntries），
  // rating 按 FSRS 口径映射（again=1 hard=2 good=3 easy=4）；词头缺失（异常题）不入账
  if (it && String((it && it.word) || '').trim()) {
    const vq = prVocabByWord(it.word);
    const rating = typeof result === 'string'
      ? (PR_GRADE_RATING[result] || (result === true ? 3 : 1))
      : (result ? 3 : 1);
    st.results.push({
      word: String(it.word).trim(),
      reading: String(it.kana || (it.q && (it.q.reading || it.q.kana)) || (vq && vq.kana) || ''),
      meaning: String((it.q && (it.q.z || it.q.meaning)) || (vq && vq.meaning) || ''),
      jlpt: String((vq && vq.jlpt) || ''),
      questionType: String(it.type || ''),
      rating: rating,
      isCorrect: rating >= 2,
      audioClipId: (vq && vq.audioClipId) || (it.q && it.q.audioClipId) || null,
    });
    prFlushMistakeLog(); // 增量落库（串行链 + 游标防双计，不阻塞推进）
  }
  if (it && it.id) {
    try { await prMsg({ type: 'REVIEW_GRADE', id: it.id, grade: grade }); } catch (_) {}
  }
  const card = prEl('prac-card');
  if (card) card.classList.add(grade === 'again' ? 'flash-wrong' : 'flash-right');
  setTimeout(() => {
    if (st.items[st.idx] !== it) return; // Enter/其它路径已推进：本次延时推进作废
    st.idx++;
    if (st.idx >= st.items.length) prSummary();
    else prRenderQ();
  }, grade === 'again' ? 1200 : 700); // 错题多留 0.5s 看正确项
}

// —— 末尾小结 ——
function prSummary() {
  const st = prState;
  prShadowCancelConfirm(); // v1.7.5：会次结束作废跟读确认窗（防旧题定时器污染小结态）
  const total = st.right + st.wrong;
  const rate = total ? Math.round((st.right / total) * 100) : 0;
  prRefresh(); // 全部完成：通知宿主刷新（生词本/统计/角标）
  const root = prRoot();
  root.innerHTML = `
    <div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-back3">← 返回生词本</button></div>
      <div class="prac-card prac-summary">
        <h2 class="prac-title">本轮完成</h2>
        <div class="prac-stats">
          <div class="prac-stat ok">✔ 对 <b>${st.right}</b></div>
          <div class="prac-stat no">✘ 错 <b>${st.wrong}</b></div>
          <div class="prac-stat">正确率 <b>${rate}%</b></div>
        </div>
        <p class="prac-sub">已按对错写入复习计划（good / hard / again）；答错的词已收进今日错题本</p>
        <div class="prac-menu">
          <button class="btn primary" id="prac-again">↻ 再来一组</button>
          <!-- v1.7.1 错题本专属二刷：文案/显隐由 prSyncMistakeSummary 按错题本词数刷新；
               v1.7.2 起二刷队列由 buildMistakeReviewQueue FSRS 遗忘率加权排程（useFsrsWeighting） -->
          <button class="btn practice-retry-mistakes-btn" id="practice-retry-mistakes-btn" title="只重刷今日错题本里的词（FSRS 遗忘率加权 ≤20 词）；二刷答对 GOOD/EASY 自动消解出本">↻ 仅二刷今日错题</button>
          <button class="btn" id="prac-commute">🎧 听今日队列（通勤模式）</button>
          <button class="btn" id="prac-home">返回</button>
        </div>
        <!-- v1.7.2 错题本导出：📤 TSV Anki 直导（Shift+点击 = CSV）；状态回显「已导出 N 条 / 上次导出」 -->
        <div class="practice-mistake-row">
          <button type="button" class="btn practice-export-mistakes-btn" id="practice-export-mistakes-btn" title="把今日错题本导出为 Anki 直导 TSV（Shift+点击 = CSV 带表头）；导出摘要持久化并在右侧回显">📤 导出错题（TSV）</button>
          <span class="practice-mistake-export-status" id="practice-mistake-export-status">尚未导出错题本</span>
          <!-- v1.7.6（Round26 分工C）待同步队列微标（小结区镜像，prRefreshSyncQueueBadge 刷新） -->
          <span class="practice-sync-queue-badge hidden" id="practice-sync-queue-badge" title="多端同步队列状态（离线待同步 / 冲突待决）"></span>
        </div>
        <!-- v1.7.7（Round27 分工C）FSRS 自适应强化转卡横幅（prRefreshRemediationBanner 刷新）：
             练习高频错题 + 跟读音调核失配词联合评分（study.js buildAdaptiveFsrsRemediationCards），
             一键将高分词加入 FSRS 强化队列（jpFsrsRemediationQueue 持久化，已入队词自动去重） -->
        <div class="practice-remediation-card-banner hidden" id="practice-remediation-card-banner" data-priority-high-count="0" role="status">
          <span class="practice-remediation-text" id="practice-remediation-text"></span>
          <button type="button" class="btn practice-remediation-add-btn" id="practice-remediation-add-btn" title="一键将高频错题与跟读音调核失配词加入 FSRS 强化队列（jpFsrsRemediationQueue 持久化，已入队词自动去重）">🧠 加入 FSRS 强化队列</button>
          <span class="practice-remediation-status" id="practice-remediation-status"></span>
        </div>
      </div>
    </div>`;
  prEl('prac-back3').addEventListener('click', () => prGo('home'));
  prEl('practice-retry-mistakes-btn').addEventListener('click', () => prStartMistakeRetry());
  prSyncMistakeSummary(); // v1.7.1：结算冲刷余量后刷新徽标 + 二刷按钮词数（错题 0 词自动隐藏）
  prRefreshSyncQueueBadge(); // v1.7.6：结算后刷新待同步队列微标（本轮落账可能新增待同步）
  prBindMistakeExportControls(); // v1.7.2：错题导出按钮接线 + 上次导出摘要回显
  prBindRemediationControls(); // v1.7.7：FSRS 自适应转卡横幅接线（本轮错题 + 跟读短板联合评分）
  prEl('prac-again').addEventListener('click', () => {
    // 1.6.3：标签练习会话「再来一组」= 同标签重新出题（普通会话走原 PRACTICE_GEN 路径）
    if (st.source === 'tag') prStartTagged(st.tag);
    else if (st.source === 'mistakes') prStartMistakeRetry(); // v1.7.1：错题二刷再来一组 = 重建二刷队列
    else prStart(st.source, st.deckId, st.unitIdx);
  });
  prEl('prac-commute').addEventListener('click', prCommuteStart); // 1.6.1 通勤模式
  prEl('prac-home').addEventListener('click', () => prGo('home'));
}

// —— 1.6.1 通勤模式：今日队列连续听力（词 → 停 400ms → 再读一遍 → 下一词） ——
// 数据走现有 PRACTICE_GEN source:'queue'（n=20，只取词不改数据）；语速/嗓音用 prSpeaker
// （模块加载时已按设置页 configure）。播放中只显示词+假名，不显示中文释义（听场景防剧透）；
// 「■ 停止」/Esc 结束回小结，页面切走（visibilitychange hidden）自动暂停保留进度。
const prCommuteState = { items: [], idx: 0, running: false, paused: false, obs: null };
let prCommuteToken = 0; // 代际令牌：停止/暂停后旧循环里的所有等待自动作废
const prSleep = (ms) => new Promise((r) => setTimeout(r, ms));

function prCommuteStop(opts) {
  opts = opts || {};
  prCommuteToken++;
  prCommuteState.running = false;
  prCommuteState.paused = !!opts.paused;
  try { speechSynthesis.cancel(); } catch (_) {} // 立即掐断在播的语音
  document.removeEventListener('visibilitychange', prCommuteOnVisibility);
  document.removeEventListener('keydown', prCommuteOnKey, true);
  if (prCommuteState.obs) {
    prCommuteState.obs.disconnect();
    prCommuteState.obs = null;
  }
  if (opts.paused) prCommuteRenderPaused(); // 切走自动暂停 → 暂停页（保留进度，可继续）
  if (opts.back) prSummary(); // 手动停止/Esc → 回小结页
}

// 页面切走自动暂停：保留进度，回面板后在暂停页点「▶ 继续」接着听
function prCommuteOnVisibility() {
  if (document.hidden && prCommuteState.running) prCommuteStop({ paused: true });
}

// Esc 停止：capture:true + stopImmediatePropagation 抢在侧栏全局 Esc（bubble 阶段会把
// practice 视图切回 home）之前，只拦通勤播放期间的 Escape 键。
function prCommuteOnKey(e) {
  if (e.key !== 'Escape') return;
  e.stopImmediatePropagation();
  e.preventDefault();
  prCommuteStop({ back: true });
}

// 等一段朗读自然结束。lib/tts.js 的 speak 无结束回调（lib 禁改），故轮询
// speechSynthesis.speaking/pending + prSpeaker.speakingText()；maxMs 兜底防个别
// 嗓音 onend 不触发导致整队卡死；从未开播（无声/出错）超 1.2s 也放行。
async function prWaitSpoken(token, text) {
  const start = Date.now();
  const maxMs = Math.max(6000, 2500 + String(text || '').length * 1200);
  let started = false;
  while (token === prCommuteToken) {
    await prSleep(150);
    if (token !== prCommuteToken) return;
    let speaking = false;
    try { speaking = !!(speechSynthesis.speaking || speechSynthesis.pending); } catch (_) {}
    if (speaking) started = true;
    if (started && !speaking && !prSpeaker.speakingText()) return;
    if (!started && Date.now() - start > 1200) return;
    if (Date.now() - start > maxMs) return;
  }
}

// 1.6.4 通勤模式单次发声：词条带原声切片时优先播真人原声（9s 超时兜底防个别
// 音频 onended 不触发卡死整队）；未命中/播放失败回退 TTS + prWaitSpoken 原节奏。
async function prSpeakOnce(token, word) {
  const url = await prFetchClip(word);
  if (url) {
    try {
      await Promise.race([prPlayAudioUrl(url), prSleep(9000)]);
      return; // 原声已播完（或超时兜底），不再叠加 TTS
    } catch (_) { /* 原声失败 → 落回 TTS */ }
  }
  speakJa(word);
  await prWaitSpoken(token, word);
}

// 播放主循环：每词「读 → 停 400ms → 再读 → 下一词」；无声降级时保底每词 ≥1.6s 节奏
async function prCommuteLoop(token) {
  const st = prCommuteState;
  for (;;) {
    if (token !== prCommuteToken || !st.running) return;
    if (st.idx >= st.items.length) {
      prCommuteStop({}); // 播完：清播放态（监听也一并摘除）
      prSummary();       // 播完回小结
      return;
    }
    const it = st.items[st.idx];
    prCommuteRenderWord(it, st.idx + 1, st.items.length);
    const t0 = Date.now();
    await prSpeakOnce(token, it.word); // 第一遍（1.6.4 原声切片优先）
    if (token !== prCommuteToken) return;
    await prSleep(400); // 词间停 400ms
    if (token !== prCommuteToken) return;
    await prSpeakOnce(token, it.word); // 再读一遍（同上原声优先）
    if (token !== prCommuteToken) return;
    const minPace = 1600 - (Date.now() - t0);
    if (minPace > 0) await prSleep(minPace);
    if (token !== prCommuteToken) return;
    st.idx++;
  }
}

// 播放中画面：当前词 + 假名 + 进度（刻意不放中文释义）；1.6.4 带原声切片的词加 🎙️ 徽标
function prCommuteRenderWord(it, i, total) {
  const root = prRoot();
  const clipVq = prVocabByWord(it && it.word);
  const clipBadge = clipVq && clipVq.audioClipId
    ? '<i class="prac-clip-badge" title="本词将优先播放视频原声切片">🎙️ 真人原声</i>'
    : '';
  root.innerHTML = `
    <div class="prac-wrap">
      <div class="prac-top">
        <button class="btn ghost" id="prac-commute-stop">■ 停止</button>
        <span class="prac-prog">🎧 第 ${i} / ${total} 词</span>
      </div>
      <div class="prac-card prac-commute is-speaking">
        <p class="prac-type">通勤模式 · 只听不看${clipBadge}</p>
        <h2 class="prac-word">${prEsc(it.word)}</h2>
        ${it.kana ? `<p class="prac-kana">${prEsc(it.kana)}</p>` : ''}
        <p class="prac-tip">每词朗读两遍，不显示中文释义（防剧透）；Esc 或「■ 停止」结束</p>
      </div>
    </div>`;
  prEl('prac-commute-stop').addEventListener('click', () => prCommuteStop({ back: true }));
}

// 暂停画面（切走页面自动进入）：保留进度，可继续可结束
function prCommuteRenderPaused() {
  const st = prCommuteState;
  const it = st.items[Math.min(st.idx, st.items.length - 1)] || { word: '', kana: '' };
  const root = prRoot();
  root.innerHTML = `
    <div class="prac-wrap">
      <div class="prac-top">
        <button class="btn ghost" id="prac-commute-quit">■ 结束</button>
        <span class="prac-prog">⏸ 已暂停 · 第 ${Math.min(st.idx + 1, st.items.length)} / ${st.items.length} 词</span>
      </div>
      <div class="prac-card prac-commute">
        <p class="prac-type">通勤模式 · 已暂停</p>
        <h2 class="prac-word">${prEsc(it.word)}</h2>
        ${it.kana ? `<p class="prac-kana">${prEsc(it.kana)}</p>` : ''}
        <p class="prac-tip">切走页面时自动暂停；回来后点「▶ 继续」接着听</p>
        <div class="prac-actions"><button class="btn primary" id="prac-commute-resume">▶ 继续</button></div>
      </div>
    </div>`;
  prEl('prac-commute-quit').addEventListener('click', () => {
    prCommuteState.paused = false;
    prSummary();
  });
  prEl('prac-commute-resume').addEventListener('click', () => {
    prCommuteState.paused = false;
    prCommuteResume();
  });
}

async function prCommuteStart() {
  const st = prCommuteState;
  if (st.running) return;
  const root = prRoot();
  root.innerHTML = `<div class="prac-wrap"><p class="prac-tip">取今日队列中…</p></div>`;
  // 1.6.4：词表缓存未就绪（不经练习会话直达通勤）先拉一次——原声切片徽标/优先播靠它
  if (!prVocabList.length) {
    try { await prLoadKnown(); } catch (_) {}
  }
  let res = null;
  try { res = await prMsg({ type: 'PRACTICE_GEN', source: 'queue', n: 20 }); } catch (_) {}
  const items = (res && res.items) || [];
  if (!items.length) {
    root.innerHTML = `<div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-commute-back">← 返回</button></div>
      <p class="prac-tip">今日队列还没有可听的词：先在生词本收藏，或去「挑新词」选几个。</p>
    </div>`;
    prEl('prac-commute-back').addEventListener('click', prSummary);
    return;
  }
  // 无日文语音的设备上「听」无从谈起：直接提示（与听音辨词的文字回退同哲学，不出假声）
  if (!hasJaVoice()) {
    root.innerHTML = `<div class="prac-wrap">
      <div class="prac-top"><button class="btn ghost" id="prac-commute-back2">← 返回</button></div>
      <p class="prac-tip">本设备没有日文语音包，通勤模式不可用。请先在系统里安装日文语音（或 Chrome 在线语音）再试。</p>
    </div>`;
    prEl('prac-commute-back2').addEventListener('click', prSummary);
    return;
  }
  st.items = items;
  st.idx = 0;
  prCommuteResume();
}

// 开始/恢复播放（从 st.idx 起步；挂 capture 键盘监听 + 切走自动暂停双保险）
function prCommuteResume() {
  const st = prCommuteState;
  const sec = prRoot();
  // 队列加载期间用户已切走视图（#practice 被 sidepanel.js 置 hidden）→ 不自动开播
  if (!sec || sec.classList.contains('hidden')) {
    st.items = [];
    st.idx = 0;
    st.running = false;
    return;
  }
  st.running = true;
  st.paused = false;
  const token = ++prCommuteToken;
  document.addEventListener('visibilitychange', prCommuteOnVisibility);
  document.addEventListener('keydown', prCommuteOnKey, true);
  // 双保险 2：侧栏自身导航（点统计/词书等）直接 setView，不走 jp:view 事件——监听
  // #practice 的 hidden class 变化，视图被切走同样自动暂停（progress 保留）
  if (typeof MutationObserver !== 'undefined') {
    st.obs = new MutationObserver(() => {
      if (prCommuteState.running && prRoot().classList.contains('hidden')) {
        prCommuteStop({ paused: true });
      }
    });
    st.obs.observe(sec, { attributes: true, attributeFilter: ['class'] });
  }
  prCommuteLoop(token);
}

// —— 入口绑定 ——
try {
  prEl('btn-practice').addEventListener('click', prIntro);
} catch (_) {}
window.addEventListener('jp:practice', (e) => {
  const d = (e && e.detail) || {};
  prGo('practice');
  prStart('deck', d.deckId, d.unitIdx == null ? undefined : d.unitIdx);
});
// 1.6.3：标签专属练习入口（sidepanel 标签栏「✏ 练习此标签」派发）
window.addEventListener('jp:practice-tag', (e) => {
  const d = (e && e.detail) || {};
  prStartTagged(d.tag);
});
// 1.6.1：离开练习视图（返回生词本 / 切其他视图）时自动停播——避免看不见的队列继续发声
window.addEventListener('jp:view', (e) => {
  if (prCommuteState.running && e && e.detail && e.detail.view !== 'practice') {
    prCommuteStop({});
  }
});

// ===== v1.7.7（Round27 分工C）#practice-remediation-card-banner FSRS 自适应强化转卡横幅 =====
// 练习结算页联动（冻结协议 §2.3(3) Track C 契约3）：本轮错题（jpPracticeMistakeLog）+
// 跟读短板（localStorage jpShadowingHistoryFallback，score/100 作音调核命中率轻量代理——
// Track B 莫拉调核口径合流后由 buildMediaSyncPayload shadowScoreHistory 权威升级）联合评分
// （study.js buildAdaptiveFsrsRemediationCards 权威内核，__JP_STUDY_UTILS__ 契约直调 + 最小兜底），
// 「一键加入 FSRS 强化队列」写 jpFsrsRemediationQueue 持久化（已入队词自动去重跳过）。
// 横幅随结算 innerHTML 重建，prRefreshRemediationBanner 现查现写（与待同步微标同款恢复策略）。
const PR_REMEDIATION_QUEUE_KEY = 'jpFsrsRemediationQueue';
const PR_REMEDIATION_MAX_QUEUE = 200;

// 横幅状态计算（纯函数，单测直调）：remediation = buildAdaptiveFsrsRemediationCards 输出
// → { show, highCount, total, label }
function prRemediationBannerState(remediation) {
  const r = remediation && typeof remediation === 'object' && !Array.isArray(remediation) ? remediation : null;
  if (!r || r.ok !== true || !(Number(r.candidateCount) > 0)) {
    return { show: false, highCount: 0, total: 0, label: '' };
  }
  const total = Math.max(0, Math.floor(Number(r.candidateCount)) || 0);
  const highCount = Math.max(0, Math.floor(Number(r.highPriorityCount)) || 0);
  const label = '🧠 检出 ' + total + ' 个强化候选（高频错题 / 跟读音调核失配）'
    + (highCount > 0 ? '，其中 ' + highCount + ' 个高优先' : '');
  return { show: true, highCount, total, label };
}

// 跟读短板归一（纯函数）：localStorage jpShadowingHistoryFallback map → 转卡 shadowHistory 行
//（accentKernelMatchRate 轻量代理 = score/100；attempts ≥ 1 才参与；入参零突变）
function prRemediationShadowRowsFromHistory(histMap) {
  const src = histMap && typeof histMap === 'object' && !Array.isArray(histMap) ? histMap : {};
  return Object.keys(src).map((k) => {
    const e = src[k];
    if (!e || typeof e !== 'object') return null;
    const word = String(e.word || k || '').trim();
    if (!word) return null;
    const score = Number(e.score);
    const attempts = Number(e.attempts) || 0;
    return {
      word,
      accentKernelMatchRate: Number.isFinite(score) && score > 0 ? Math.min(1, score / 100) : null,
      attempts,
      lastAttemptAt: Number(e.timestamp) || 0,
    };
  }).filter(Boolean);
}

// 转卡输入组装（async）：错题日志 + 跟读兜底史 + 已入队词 → buildAdaptiveFsrsRemediationCards 结果
async function prCollectRemediationInputs(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  let mistakeLog = Array.isArray(o.mistakeLog) ? o.mistakeLog : null;
  if (!mistakeLog) {
    try {
      const cur = await chrome.storage.local.get('jpPracticeMistakeLog');
      mistakeLog = Array.isArray(cur && cur.jpPracticeMistakeLog) ? cur.jpPracticeMistakeLog : [];
    } catch (_) { mistakeLog = []; }
  }
  let shadowHist = o.shadowHistoryMap && typeof o.shadowHistoryMap === 'object' ? o.shadowHistoryMap : null;
  if (!shadowHist) {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('jpShadowingHistoryFallback') : null;
      shadowHist = raw ? (JSON.parse(raw) || {}) : {};
    } catch (_) { shadowHist = {}; }
  }
  let queuedIds = Array.isArray(o.queuedIds) ? o.queuedIds : null;
  if (!queuedIds) {
    try {
      const cur = await chrome.storage.local.get(PR_REMEDIATION_QUEUE_KEY);
      queuedIds = Array.isArray(cur && cur[PR_REMEDIATION_QUEUE_KEY])
        ? cur[PR_REMEDIATION_QUEUE_KEY].map((x) => String(x && x.word || x || '').trim()).filter(Boolean) : [];
    } catch (_) { queuedIds = []; }
  }
  const U = (typeof globalThis !== 'undefined' && globalThis.__JP_STUDY_UTILS__) || null;
  const nowMs = Number(o.nowMs) > 0 ? Number(o.nowMs) : Date.now();
  let remediation = null;
  if (U && typeof U.buildAdaptiveFsrsRemediationCards === 'function') {
    remediation = U.buildAdaptiveFsrsRemediationCards(mistakeLog, prRemediationShadowRowsFromHistory(shadowHist), queuedIds, { nowMs });
  } else {
    // 最小兜底（不复制算法内核）：无权威内核时按错题频次直出基础候选
    remediation = {
      ok: true, candidateCount: Math.min(mistakeLog.length, 20), highPriorityCount: 0,
      cards: mistakeLog.slice(0, 20).map((m) => ({ word: String(m && m.word || ''), sources: ['mistake'],
        score: 40, priority: 'normal', reason: '练习错题（兜底口径）', suggestedDueInDays: 2 })),
      dedupedSkippedCount: 0, strategyVersion: 'practice-fallback',
    };
  }
  return { remediation, mistakeLog, queuedIds, nowMs };
}

// 横幅 DOM 刷新（现查现写——结算 innerHTML 重建后按当前 DOM 直调）
async function prRefreshRemediationBanner(opts = {}) {
  const { remediation } = await prCollectRemediationInputs(opts);
  const st = prRemediationBannerState(remediation);
  const banner = prEl('practice-remediation-card-banner');
  if (banner) {
    const text = prEl('practice-remediation-text');
    if (text) text.textContent = st.label;
    if (banner.setAttribute) {
      banner.setAttribute('data-priority-high-count', String(st.highCount));
      banner.setAttribute('data-candidate-count', String(st.total));
      banner.setAttribute('data-visible', st.show ? '1' : '0');
    }
    banner.classList.toggle('hidden', !st.show);
  }
  return st;
}

// 「一键加入 FSRS 强化队列」：把候选词持久化进 jpFsrsRemediationQueue（已入队去重 + 上限截断）
async function prAddRemediationCards(opts = {}) {
  const { remediation, queuedIds } = await prCollectRemediationInputs(opts);
  const cards = (remediation && Array.isArray(remediation.cards)) ? remediation.cards : [];
  const have = new Set(queuedIds);
  const nowMs = Number(opts && opts.nowMs) > 0 ? Number(opts.nowMs) : Date.now();
  const queue = Array.isArray(opts && opts.existingQueue) ? opts.existingQueue.slice() : null;
  let cur = queue;
  if (!cur) {
    try {
      const g = await chrome.storage.local.get(PR_REMEDIATION_QUEUE_KEY);
      cur = Array.isArray(g && g[PR_REMEDIATION_QUEUE_KEY]) ? g[PR_REMEDIATION_QUEUE_KEY] : [];
    } catch (_) { cur = []; }
  }
  const added = [];
  for (const c of cards) {
    const w = String(c && c.word || '').trim();
    if (!w || have.has(w)) continue;
    have.add(w);
    added.push({ word: w, score: Number(c.score) || 0, priority: c.priority || 'normal',
      sources: Array.isArray(c.sources) ? c.sources : [], addedAt: nowMs });
  }
  const merged = cur.concat(added).slice(-PR_REMEDIATION_MAX_QUEUE);
  let persisted = false;
  try {
    await chrome.storage.local.set({ [PR_REMEDIATION_QUEUE_KEY]: merged });
    persisted = true;
  } catch (_) { persisted = false; }
  const status = prEl('practice-remediation-status');
  if (status) {
    status.textContent = added.length ? '✅ 已加入 ' + added.length + ' 词强化队列'
      : '↩︎ 候选词均已在强化队列中';
  }
  const banner = prEl('practice-remediation-card-banner');
  if (banner && added.length) {
    if (banner.setAttribute) banner.setAttribute('data-added-count', String(added.length));
  }
  return { ok: persisted, addedCount: added.length, queueLength: merged.length };
}

// 横幅按钮接线 + 首刷（元素缺省时静默——开场视图 / 沙箱兼容）
function prBindRemediationControls() {
  const btn = prEl('practice-remediation-add-btn');
  if (btn && typeof btn.addEventListener === 'function') {
    btn.addEventListener('click', () => { prAddRemediationCards({}).catch(() => {}); });
  }
  prRefreshRemediationBanner({}).catch(() => {});
}

// 挂载出口（单测/E2E 直调）
if (typeof globalThis !== 'undefined' && globalThis.__JP_PRACTICE_SHADOWING__) {
  Object.assign(globalThis.__JP_PRACTICE_SHADOWING__, {
    // v1.7.7 分工C：FSRS 自适应强化转卡横幅（结算页错题 × 跟读短板联动）
    PR_REMEDIATION_QUEUE_KEY,
    prRemediationBannerState,
    prRemediationShadowRowsFromHistory,
    prCollectRemediationInputs,
    prRefreshRemediationBanner,
    prAddRemediationCards,
  });
}

// ===== v1.7.8（Round28 分工C）#practice-weak-mora-boost-tag 跟读顽固弱拍联动强化标记 =====
// 读 chrome.storage.local 键 jpMediaShadowAttemptHistory（Track B player.js 写端，结构
// { version:'r28-shadow-history-v1', maxPerCue:5, itemsByCueKey: Record<cueKey, Array<{ ts,
// kernelMatchRate, moraPerSecond, rhythmScore, sandhiScore, mismatchedMoraIndices:number[] }>> }），
// 聚合各句目最近尝试的失配莫拉索引：同一 (cueKey × moraIndex) 在连续 ≥ WEAK_MORA_MIN_STREAK 次
// 尝试中均失配 → 顽固弱拍（与 Track B SHADOW_WEAK_MIN_STREAK 同阈值口径）；含顽固弱拍的句目
// 在待复习/练习队列提权入队（boostedCount = min(weakCueCount, 队列词数)）。
// 纯函数 practiceWeakMoraBoostState 单测直调（入参零突变、非法兜底不抛异常）；
// 挂载 globalThis.__JP_PRACTICE_WEAK_MORA__ 供单测/E2E 直调。
(() => {
  const TAG_ID = 'practice-weak-mora-boost-tag';
  const WEAK_MORA_HISTORY_KEY = 'jpMediaShadowAttemptHistory';
  const WEAK_MORA_MIN_STREAK = 2;

  /**
   * 弱拍提权状态计算（纯函数，单测直调）：attemptHistory = jpMediaShadowAttemptHistory 记录，
   * queueWordCount = 当前队列词数（提权上限钳制）→ { show, weakMoraCount, weakCueCount,
   * boostedCount, label }
   *   - 顽固弱拍：同一 cueKey 下某 moraIndex 出现在连续 ≥ 2 次尝试的 mismatchedMoraIndices 中
   *     （按尝试 ts 升序取最近 WEAK_MORA_STREAK_WINDOW=5 次滑窗判定）；
   *   - weakMoraCount：顽固弱拍总数（cueKey × moraIndex 去重）；weakCueCount：含顽固弱拍句数；
   *   - boostedCount：min(weakCueCount, max(0, queueWordCount))；
   *   - label：'🎯 顽固弱拍 ×4 · 提权 2 句' 形态；空/非法 → show:false（不误报）。
   */
  function practiceWeakMoraBoostState(attemptHistory, queueWordCount) {
    const src = attemptHistory && typeof attemptHistory === 'object' && !Array.isArray(attemptHistory)
      ? attemptHistory : null;
    const byCue = src && src.itemsByCueKey && typeof src.itemsByCueKey === 'object' &&
      !Array.isArray(src.itemsByCueKey) ? src.itemsByCueKey : null;
    if (!byCue) return { show: false, weakMoraCount: 0, weakCueCount: 0, boostedCount: 0, label: '' };
    let weakMoraCount = 0;
    let weakCueCount = 0;
    const keys = Object.keys(byCue);
    for (const cueKey of keys) {
      const attempts = Array.isArray(byCue[cueKey]) ? byCue[cueKey]
        .filter((a) => a && typeof a === 'object' && Array.isArray(a.mismatchedMoraIndices)) : [];
      if (!attempts.length) continue;
      // 按 ts 升序取最近 5 次滑窗（与 Track B SHADOW_HISTORY_MAX_ATTEMPTS=5 同窗）
      const sorted = attempts.slice().sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0))
        .slice(-5);
      // 逐莫拉索引统计最长连续失配 streak
      const streakByMora = new Map();
      for (const a of sorted) {
        const idxSet = new Set(a.mismatchedMoraIndices.map((i) => Math.floor(Number(i)))
          .filter((i) => Number.isFinite(i) && i >= 0));
        for (const k of Array.from(streakByMora.keys())) {
          if (!idxSet.has(k)) streakByMora.set(k, 0); // 中断归零（本窗内连续性重计）
        }
        for (const i of idxSet) {
          streakByMora.set(i, (streakByMora.get(i) || 0) + 1);
        }
      }
      let cueWeak = 0;
      for (const [, streak] of streakByMora) {
        if (streak >= WEAK_MORA_MIN_STREAK) cueWeak++;
      }
      if (cueWeak > 0) {
        weakCueCount++;
        weakMoraCount += cueWeak;
      }
    }
    if (weakMoraCount <= 0) {
      return { show: false, weakMoraCount: 0, weakCueCount: 0, boostedCount: 0, label: '' };
    }
    const boostedCount = Math.min(weakCueCount, Math.max(0, Math.floor(Number(queueWordCount) || 0)));
    const label = '🎯 顽固弱拍 ×' + weakMoraCount + ' · 提权 ' + boostedCount + ' 句';
    return { show: true, weakMoraCount, weakCueCount, boostedCount, label };
  }

  // 渲染：确保标记在场（横幅之后幂等插入），show 时写文案并去 hidden（全兜底不爆雷）
  function renderPracticeWeakMoraBoost(attemptHistory, queueWordCount) {
    if (typeof document === 'undefined' || !document) return false;
    try {
      let tag = document.getElementById(TAG_ID);
      if (!tag) {
        const banner = document.getElementById('practice-remediation-card-banner');
        if (!banner || typeof banner.insertAdjacentElement !== 'function' || !banner.parentNode) return false;
        tag = document.createElement('span');
        tag.id = TAG_ID;
        tag.className = 'practice-weak-mora-boost-tag';
        tag.setAttribute('hidden', '');
        banner.insertAdjacentElement('afterend', tag);
      }
      const st = practiceWeakMoraBoostState(attemptHistory, queueWordCount);
      if (st.show) {
        tag.removeAttribute('hidden');
        tag.textContent = st.label;
        tag.title = '跟读顽固弱拍联动强化（连续 ≥' + WEAK_MORA_MIN_STREAK + ' 次失配莫拉提权入队）';
      } else {
        tag.setAttribute('hidden', '');
      }
      return st.show;
    } catch (_) { return false; }
  }

  // 初始装载：读存储 + 队列词数 → 状态计算 + 渲染（chrome API 缺席全兜底）
  function loadPracticeWeakMoraBoost(queueWordCount) {
    try {
      if (typeof chrome === 'undefined' || !chrome || !chrome.storage || !chrome.storage.local ||
          typeof chrome.storage.local.get !== 'function') return Promise.resolve(false);
      return new Promise((resolve) => {
        try {
          chrome.storage.local.get([WEAK_MORA_HISTORY_KEY], (data) => {
            try {
              const hist = data ? data[WEAK_MORA_HISTORY_KEY] : null;
              const st = practiceWeakMoraBoostState(hist, queueWordCount);
              const tag = typeof document !== 'undefined' ? document.getElementById(TAG_ID) : null;
              if (tag) {
                if (st.show) {
                  tag.removeAttribute('hidden');
                  tag.textContent = st.label;
                  tag.title = '跟读顽固弱拍联动强化（连续 ≥' + WEAK_MORA_MIN_STREAK + ' 次失配莫拉提权入队）';
                } else {
                  tag.setAttribute('hidden', '');
                }
              }
              resolve(st.show);
            } catch (_) { resolve(false); }
          });
        } catch (_) { resolve(false); }
      });
    } catch (_) { return Promise.resolve(false); }
  }

  // 初始刷新 + 跟读历史变更自动重算（沙箱/旧环境缺席全兜底）
  try {
    loadPracticeWeakMoraBoost(0);
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.onChanged &&
        typeof chrome.storage.onChanged.addListener === 'function') {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && changes[WEAK_MORA_HISTORY_KEY]) {
          loadPracticeWeakMoraBoost(0);
        }
      });
    }
  } catch (_) {}

  // 挂载出口（单测/E2E 直调）
  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_PRACTICE_WEAK_MORA__ = {
      version: '1.7.8',
      TAG_ID,
      WEAK_MORA_HISTORY_KEY,
      WEAK_MORA_MIN_STREAK,
      practiceWeakMoraBoostState,
      renderPracticeWeakMoraBoost,
      loadPracticeWeakMoraBoost,
    };
  }
})();
