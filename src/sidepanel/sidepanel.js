// 日语划词翻译 - 生词本侧栏（今日学习队列 + 专业词条复习卡 + 统计 + 按来源分组列表 + 导出）
// 数据全部经 SW 消息读写（GET_VOCAB / DELETE_WORD / REVIEW_GRADE / CARD_DETAIL…），不做本地副本
import { toAnkiCsv, toAnkiTsvEnriched, toMarkdown, downloadText, stamp, ankiConnectPush, formatSourceUrlWithTime } from '../lib/export.js';
import {
  morae, pitchMorae, pitchKernel, buildTodayQueue, isNewItem, isDueForReview,
  statusOf, STATUS_META,
  todayKey, currentStreak, longestStreak, masteryBuckets, retrievability, heatmapDays,
  previewFsrsIntervals,
  collectTagStats, vocabTags,
  dissectJapaneseSentence, analyzeArticleDifficulty,
  selectRadarBatchSaveCandidates,
  formatSyntaxBadgeList,
  exportArticleVocabTable,
  compareShadowingWaveforms,
  createShadowingAudioCapture,
  computeShadowingMasteryStats,
  buildSentenceClauseTree,
  computeSyntaxTreeSvgDimensions,
  exportSyntaxTreeSvgMarkup,
  scanProtectedClauseBoundaries,
} from '../lib/study.js';
import { romajiToHira, isRomajiQuery } from '../lib/romaji.js';
// 1.4.8：TTS 共享模块（嗓音/语速接设置页；行内注释会破坏 smoke-decks-ui 的 import 剥离正则，故独立一行）
import { createJaSpeaker } from '../lib/tts.js';

let list = [];
let vocabKnown = {};     // 1.5.2 已知词表（GET_VOCAB 响应带出的 jpKnown，键=SW normalizeWord 归一词）
let filter = 'all';
let query = '';
let revList = []; // 中→日反查结果（REVERSE_LOOKUP）
let fwList = [];  // 日文正向搜索结果（FORWARD_LOOKUP，1.3.2）
let fwDispQ = ''; // 正向搜索显示用查询串（romaji 输入时显示转换后的假名，1.4.3）
let reviewQueue = [];
let reviewIndex = 0;
let flipped = false;
// 1.5.2 撤销评分栈：元素 { id, prev, grade }，prev=SW REVIEW_GRADE 响应带回的评前整条目。
// 口径（重要）：撤销只在侧栏本地回滚卡状态（list/reviewQueue 以 prev 整体替换）；SW 存储
// 里 FSRS 已按评分写入、当日 dailyStats 已落账，均不回收（避免 SW 再加撤销端点）。
// 撤销后再次评分：SW 以其当前存储为基线正常 FSRS 写入，响应 list 会重新对齐本地，数据自洽
//（reviews 等累计字段可能比撤销前多 1，属可接受口径损失）。上限 20 条，退出/开新会话清空。
let undoStack = [];
let pendingNext = false; // 答"忘了"后的停留态：空格再进入下一张
let pendingRelearnItem = null; // v2.0 Anki 式本轮内重学：答"忘了"推进时在 3-4 张后插回队列
let relearnCounts = new Map(); // 本轮每卡重学次数上限（防死循环，每词最多重插 2 次）
let lastUndoAt = 0;      // v2.0 撤销防竞态时间戳（避免 300ms 旧镜像回刷覆盖撤销态）
let revDir = 'fw';       // 卡面方向：fw=看日文想中文（默认），rev=看中文想日文，ctx=挖空原句，audio=听音回忆（v2.0）
let spTab = 'study';     // v2.0 首页三标签：study（学习）| vocab（词本）| tools（工具）
let heroQMode = 'today'; // v2.0 今日队列快捷模式：today | due | new | wrong
let remediationQueue = []; // v2.0 FSRS 强化队列（jpFsrsRemediationQueue）
let fsrsRetentionScalar = 1; // v2.0 个性化留存校准因子（jpFsrsPersonalizationFit）
let reviewStats = null;  // 本轮小结：{ total, again }
let againIds = [];       // 1.6.2 本轮会话评「忘了」的词 id：小结页「↻ 重刷本轮忘了的词（N）」重建会话用
let cursorId = null;     // 1.6.2 首页列表 j/k 键盘导航的选中行（按 data-id 记忆，跨 renderList 保留）
let activeTag = null;    // 1.6.3 标签胶囊筛选：当前生效标签（null=全部）
let tagInputId = null;   // 1.6.3 内联打标输入框当前挂着的词条 id（commitTagInput 用）
let expandedRows = new Set(); // 行内展开详情的词条 id
let collapsedGroups = new Set(); // 收起的文章分组（会话内记忆）
let dailyStats = {};     // 按日学习统计 { 'YYYY-MM-DD': { new, rev, again } }
let studyCfg = { dailyNew: 10, dailyRevMax: 0 }; // 每日目标（jpSettings 同步）
let reviewMode = 'due';  // due=全量到期复习（旧按钮）| today=今日学习队列
let cardDetailCache = new Map(); // 会话内 CARD_DETAIL 缓存（word → 详情/miss 标记）
let cardDetailSeq = 0;   // 异步详情到达时防止覆盖到下一张卡
let viewNow = 'home';    // home | review | browse | stats | picker
let histList = [];       // 最近查询（GET_HISTORY，1.4.3 首页入口）
const uiCfg = { autoSpeak: true }; // options 开关镜像（1.4.5 任务U）：refresh 时读 jpSettings.autoSpeak
let speakToken = 0;      // 自动发音令牌：showReviewCard 每次入场自增，快速翻卡/退出作废旧定时器
let onboardDismissed = false; // 冷启动引导「我先随便看看」的会话内记忆（1.4.5 任务U）
// 词书进度键与进度对象（P2-2）：初始 refresh() 同步调 loadDeckProgress，声明必须前置防 TDZ
const DECK_PROGRESS_KEY = 'jpDeckProgress';
let deckProgress = { current: null, done: {}, unitIdx: {} };
let pendingDelete = null; // 1.4.8：5 秒可撤销删除的挂起任务 { id, timer }
// 1.6.0 Alt+N 冷启动竞态：SW 不再 sleep(450) 后广播 REVIEW_MODE，改写存储意向键
// jpReviewPending = { at }；侧栏启动（refresh 数据就绪后）自查消费，8s 内有效才触发，
// 消费后必须 remove。面板常驻时由 storage.onChanged 即时消费；runtime.onMessage 的
// REVIEW_MODE 监听保留作热路径兜底（双保险，见底部监听处）。
const JP_REVIEW_PENDING_KEY = 'jpReviewPending';
const JP_REVIEW_PENDING_TTL = 8000; // 与 SW 约定：写入后 8s 内有效，过期视为误触残留

const $ = (id) => document.getElementById(id);

function hasZh(s) {
  return /[\u4e00-\u9fff]/.test(String(s || ''));
}

async function msg(message) {
  return await chrome.runtime.sendMessage(message).catch(() => null);
}

// —— toast（1.4.8）：替代打断流的原生 alert；支持操作按钮（撤销删除）——
let toastTimer = null;
function toast(html, action) {
  let el = document.getElementById('side-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'side-toast';
    document.body.appendChild(el);
  }
  el.innerHTML = `<span class="toast-msg">${html}</span>`;
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn tiny toast-act';
    b.textContent = action.label;
    b.addEventListener('click', () => {
      clearTimeout(toastTimer);
      el.classList.add('hidden');
      action.onClick();
    });
    el.appendChild(b);
  }
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), action ? 5200 : 2600);
}

async function reverseLookup(q) {
  if (!q || !hasZh(q)) {
    revList = [];
    return;
  }
  const res = await msg({ type: 'REVERSE_LOOKUP', query: q });
  revList = (res && res.list) || [];
}

async function saveReverse(idx) {
  const r = revList[idx];
  if (!r) return;
  await msg({
    type: 'SAVE_WORD',
    entry: { word: r.word, kana: r.kana || '', pos: r.pos || '', meaning: r.meaning || '', senses: [], type: 'word' },
  });
  await refresh();
}

async function getVocab() {
  const res = await msg({ type: 'GET_VOCAB' });
  // 1.5.2：响应顺带带出完整 jpKnown 已知词对象（SW 端 1.5.1 已就绪），存模块变量供列表小标/详情按钮判定
  vocabKnown = (res && res.known && typeof res.known === 'object') ? res.known : {};
  return (res && res.list) || [];
}

async function removeWord(id) {
  await msg({ type: 'DELETE_WORD', id });
}

// 状态口径（1.4.2）统一走 lib/study.js statusOf：未学/学习中/待复习/已掌握。
// 旧 stage>=3 判掌握的口径废弃（与 FSRS 毕业制脱钩，曾同时出现在待复习+已掌握两个列表）。
function isDue(x) {
  return isDueForReview(x);
}

function filterDue(l) {
  return l.filter(isDue);
}

function senseLines(x) {
  return (Array.isArray(x.senses) ? x.senses : [])
    .map((s, i) => (s && Array.isArray(s.terms) ? `${s.pos ? s.pos + ' ' : ''}${s.terms.join('、')}` : ''))
    .filter(Boolean)
    .map((t, i) => `${i + 1}. ${t}`)
    .join('\n');
}

async function refresh() {
  const jobs = [
    getVocab(),
    msg({ type: 'GET_DAILY_STATS' }),
    chrome.storage.sync.get('jpSettings'),
    msg({ type: 'GET_HISTORY' }),
    loadDeckProgress(), // 冷启动引导要判断「无当前词书」（1.4.5 任务U）
    chrome.storage.local.get(['jpFsrsRemediationQueue', 'jpFsrsPersonalizationFit']).catch(() => ({})),
  ];
  const [vocab, statsRes, sync, histRes, , localExtras] = await Promise.all(jobs);
  list = vocab;
  dailyStats = (statsRes && statsRes.stats) || {};
  histList = (histRes && histRes.list) || [];
  remediationQueue = Array.isArray(localExtras && localExtras.jpFsrsRemediationQueue) ? localExtras.jpFsrsRemediationQueue : [];
  const fitScalar = Number(localExtras && localExtras.jpFsrsPersonalizationFit && localExtras.jpFsrsPersonalizationFit.retentionScalar);
  fsrsRetentionScalar = Number.isFinite(fitScalar) && fitScalar > 0 ? Math.min(3, Math.max(0.3, fitScalar)) : 1;
  const s = (sync && sync.jpSettings) || {};
  uiCfg.autoSpeak = s.autoSpeak !== false;
  jaSpeaker.configure({ rate: s.ttsRate, voiceName: s.ttsVoiceName }); // 1.4.8：复习页语速/嗓音接设置页
  studyCfg = { dailyNew: s.dailyNew == null ? 10 : Number(s.dailyNew) || 0, dailyRevMax: s.dailyRevMax == null ? 0 : Number(s.dailyRevMax) || 0 };
  renderTagBar(); // 1.6.3：标签胶囊栏随词表刷新（新增标签即时上栏）
  renderList();
  renderStats();
  renderHero();
  renderShadowingMasteryCard(); // v1.6.8：🎙️ 发音跟读达成率卡片随词表刷新（统计视图挂载）
  updateNavTabBadges();
}

// 1.4.8：轻量数据刷新（复习视图专用）——只更新词表/统计数据与 hero 数字，
// 不重建列表 DOM（列表此刻不可见，上千词时 renderList 每次白耗 50-150ms）
async function refreshData() {
  const jobs = [
    getVocab(),
    msg({ type: 'GET_DAILY_STATS' }),
    loadDeckProgress(),
  ];
  const [vocab, statsRes] = await Promise.all(jobs);
  list = vocab;
  dailyStats = (statsRes && statsRes.stats) || {};
  renderStats();
  renderHero();
  updateNavTabBadges();
}

// —— v2.0 首页三标签切换（学习 / 词本 / 工具）——
// 使用 document.body.dataset.spTab 控制显隐，保持 body.className === 'v-home' 严格兼容单测
function setSpTab(tab) {
  if (tab !== 'study' && tab !== 'vocab' && tab !== 'tools') tab = 'study';
  spTab = tab;
  try { if (document.body && document.body.dataset) document.body.dataset.spTab = tab; } catch (_) {}
  try {
    document.querySelectorAll('.sp-nav-tab').forEach((b) => {
      const on = b.dataset && b.dataset.spTab === tab;
      b.classList.toggle('active', on);
      if (b.setAttribute) b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  } catch (_) {}
}

function updateNavTabBadges() {
  const tabVocab = $('tab-vocab');
  if (tabVocab) tabVocab.textContent = list.length ? `📚 词本 (${list.length})` : '📚 词本';
  const scopeLabel = $('export-scope-label');
  if (scopeLabel) {
    const fl = filtered();
    const isFiltered = !!(query || activeTag || filter !== 'all');
    scopeLabel.textContent = isFiltered ? `仅导出当前筛选（${fl.length} 词）` : `仅导出当前筛选（全部 ${list.length} 词）`;
  }
}

// —— 视图切换：body class 控制首页元素（hero/toolbar/list）显隐，各 section 自己 hidden ——
// P2（1.4.5）：practice/decks 为独立模块视图；practice.js 经 window 事件 'jp:view' 请求切换
function setView(v) {
  viewNow = v;
  document.body.className = 'v-' + v;
  if (v === 'home') {
    try { if (document.body && document.body.dataset) document.body.dataset.spTab = spTab; } catch (_) {}
  }
  $('review').classList.toggle('hidden', v !== 'review');
  $('browse').classList.toggle('hidden', v !== 'browse');
  $('statsview').classList.toggle('hidden', v !== 'stats');
  $('picker').classList.toggle('hidden', v !== 'picker');
  $('practice').classList.toggle('hidden', v !== 'practice');
  $('decks').classList.toggle('hidden', v !== 'decks');
  $('radar').classList.toggle('hidden', v !== 'radar'); // 1.6.4 文章透视面板
  $('transcript').classList.toggle('hidden', v !== 'transcript'); // v1.8.0 实时字幕与精听台词本
}

// P2 事件桥：独立模块（practice.js 等）不 import 本模块，经 CustomEvent 请求视图/刷新
window.addEventListener('jp:view', (e) => {
  if (e && e.detail && e.detail.view) setView(e.detail.view);
});
window.addEventListener('jp:refresh', () => refresh());

function todayStats() {
  return dailyStats[todayKey()] || { new: 0, rev: 0, again: 0 };
}

// —— 今日学习进度（hero 卡）：复习按队列口径、新词按每日目标口径 ——
function renderHero() {
  // 冷启动引导（1.4.5 任务U）：生词本为空且未选词书 → hero 换三选一引导；有词/选书后自动回正常 hero
  const onboarding = list.length === 0 && !deckProgress.current && !onboardDismissed;
  $('hero-normal').classList.toggle('hidden', onboarding);
  $('hero-guide').classList.toggle('hidden', !onboarding);
  if (onboarding) return;
  const t = todayStats();
  const due = list.filter((x) => isDueForReview(x)).length;
  const newsLeft = list.filter(isNewItem).length;
  const goalNew = studyCfg.dailyNew;
  // 复习进度：今日已复习 / (已复习 + 还剩的到期数)；新词进度：今日已学 / 目标
  const revTotal = Math.max(t.rev, t.rev + due);
  $('hero-date').textContent = todayKey().slice(5).replace('-', ' / ');
  $('num-rev').textContent = `${t.rev} / ${revTotal}`;
  $('num-new').textContent = goalNew ? `${Math.min(t.new, goalNew)} / ${goalNew}` : '—';
  $('bar-rev').style.width = revTotal ? Math.min(100, Math.round((t.rev / revTotal) * 100)) + '%' : '0%';
  $('bar-new').style.width = goalNew ? Math.min(100, Math.round((Math.min(t.new, goalNew) / goalNew) * 100)) + '%' : '0%';
  $('bar-new').parentElement.classList.toggle('bar-done', goalNew && t.new >= goalNew);
  const qNewCap = Math.min(newsLeft, Math.max(0, goalNew - t.new));
  const wrongN = list.filter((x) => statusOf(x) !== 'mastered' && (x.lapses || 0) >= 2).length;
  const qLen = due + qNewCap;
  // v2.0 同步队列快捷模式胶囊计数与高亮
  try {
    document.querySelectorAll('.hero-qpill').forEach((p) => {
      const m = p.dataset && p.dataset.qmode;
      p.classList.toggle('active', m === heroQMode);
      if (m === 'today') p.textContent = qLen ? `今日队列 ${qLen}` : '今日队列';
      else if (m === 'due') p.textContent = due ? `仅到期 ${due}` : '仅到期';
      else if (m === 'new') p.textContent = newsLeft ? `仅新词 ${newsLeft}` : '仅新词';
      else if (m === 'wrong') p.textContent = wrongN ? `错词 ${wrongN}` : '错词';
    });
  } catch (_) {}
  const btn = $('btn-study');
  if (heroQMode === 'due') {
    btn.textContent = due ? `▶ 复习到期词（${due} 张）` : '✅ 暂无到期复习词';
    btn.disabled = !due;
    $('hero-hint').textContent = due ? `按到期时间优先，共 ${due} 词待复习` : '所有复习词均未到期，可切回「今日队列」或「仅新词」';
  } else if (heroQMode === 'new') {
    btn.textContent = newsLeft ? `▶ 学习新词（${Math.min(newsLeft, Math.max(goalNew || 10, 1))} 张）` : '暂无未学新词';
    btn.disabled = !newsLeft;
    $('hero-hint').textContent = newsLeft ? `新词池共 ${newsLeft} 词 · 每次按每日目标推进` : '去「＋ 挑新词」或「工具 → 词书中心」补充新词';
  } else if (heroQMode === 'wrong') {
    btn.textContent = wrongN ? `🔥 错题特训（${Math.min(wrongN, 30)} 张）` : '✅ 暂无高频错词';
    btn.disabled = !wrongN;
    $('hero-hint').textContent = wrongN ? `忘了 ≥2 次的顽固词共 ${wrongN} 个，按遗忘次数优先` : '目前没有忘了 ≥2 次的错词，继续保持！';
  } else if (!qLen) {
    btn.textContent = '✅ 今日已全部完成';
    btn.disabled = true;
    $('hero-hint').textContent = t.new + t.rev
      ? `今日已学 ${t.new + t.rev} 张卡${newsLeft ? `；新词池还有 ${newsLeft} 个，明天继续` : '，全部学完啦'}`
      : '没有到期复习的词；点「＋ 挑新词」从查词记录选几个新词开始';
  } else {
    btn.textContent = `▶ 开始今日队列（${qLen} 张）`;
    btn.disabled = false;
    $('hero-hint').textContent = `到期复习 ${due}${qNewCap ? ' · 新词 ' + qNewCap : ''}${remediationQueue.length ? ' · 强化提权 ' + remediationQueue.length : ''}`;
  }
  // 错题特训入口（1.4.5 任务U）：lapses≥2 且未掌握，0 时隐藏
  const drill = $('btn-wrong-drill');
  drill.classList.toggle('hidden', !wrongN);
  if (wrongN) drill.textContent = `🔥 错题特训（${wrongN}）`;
}

function renderStats() {
  // header 口径（1.4.2）：待复习只计「学过且到期」；未学词单独计数，不再混入
  const due = list.filter((x) => statusOf(x) === 'due').length;
  const fresh = list.filter((x) => statusOf(x) === 'fresh' && x.type !== 'sentence').length;
  const t = todayStats();
  $('stats').textContent = `共 ${list.length} · 待复习 ${due}` +
    (fresh ? ` · 未学 ${fresh}` : '') + ` · 今日已学 ${t.new + t.rev}`;
}

function filtered() {
  let out = list.slice();
  if (activeTag) out = out.filter((x) => vocabTags(x).includes(activeTag)); // 1.6.3 标签胶囊筛选（可与状态筛选叠加）
  if (filter === 'due') out = out.filter((x) => statusOf(x) === 'due');
  if (filter === 'learning') out = out.filter((x) => statusOf(x) === 'learning');
  if (filter === 'wrong') out = out.filter((x) => statusOf(x) !== 'mastered' && (x.lapses || 0) >= 2); // 错题（1.4.5 任务U）
  if (filter === 'mastered') out = out.filter((x) => statusOf(x) === 'mastered');
  if (filter === 'fresh') out = out.filter((x) => statusOf(x) === 'fresh' && x.type !== 'sentence'); // 与 header「未学」口径对齐（1.4.8）
  if (filter === 'sentence') out = out.filter((x) => x.type === 'sentence'); // 句子筛选（1.4.8）
  if (filter === 'recent') {
    out.sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  }
  if (query) {
    const q = query.toLowerCase();
    out = out.filter(
      (x) =>
        (x.word || '').toLowerCase().includes(q) ||
        (x.kana || '').toLowerCase().includes(q) ||
        (x.meaning || '').toLowerCase().includes(q) ||
        (x.sentence || '').toLowerCase().includes(q) ||
        (x.title || '').toLowerCase().includes(q) ||
        // 1.6.2 分组头直达「只看该组」：组键 = x.title || x.url || '未记录来源'，后两类组
        // （无 title 收藏 / 完全无来源）也要能被 query 命中，点组头才不会扑空
        (x.url || '').toLowerCase().includes(q) ||
        (!(x.title || x.url) && q === '未记录来源')
    );
  }
  return out;
}

function fmtDay(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function oneLine(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

// 1.5.2 已知词命中判定：deckNorm（与 SW normalizeWord 同规则的本地归一，文件下方定义）
// 归一后查 jpKnown 表——SW markWordKnown 就是按归一键写入的，两边键空间一致
function isKnownWord(w) {
  return !!(vocabKnown && vocabKnown[deckNorm(w)]);
}

function rowMeta(x) {
  const st = statusOf(x);
  let meta = '';
  if (st === 'mastered') meta = '<span class="row-ok" title="已掌握">✓</span>';
  else if (st === 'due') meta = '<span class="row-due" title="待复习"></span>';
  else if (st === 'fresh') meta = '<span class="row-fresh" title="未学（新词池）">🌱</span>';
  else if (x.lapses > 0) meta = `<span class="row-lapse" title="学习中 · 曾忘了 ${x.lapses} 次">⟳${x.lapses}</span>`;
  // 1.5.2 已知词（用户在挑新词面板点过「已会」）：追加灰色「👁 已知」小标，弱化于学习状态
  if (isKnownWord(x.word)) meta += '<span class="row-known" title="已标记认识：不再进新词推荐">👁 已知</span>';
  // 1.6.3 行内标签小标（最多 2 个，完整标签在展开详情里管理）
  const miniTags = vocabTags(x).slice(0, 2);
  if (miniTags.length) {
    meta += miniTags.map(function (t) {
      return `<span class="row-tagmini" title="标签">#${escapeHtml(t)}</span>`;
    }).join('');
  }
  // 1.6.4 原声徽标：词条带视频原声切片，点击行内一键试听（不触发行展开）
  if (hasAudioClip(x)) {
    meta += `<span class="row-audio" title="含真人原声切片 · 点击试听" data-audio-word="${escapeAttr(x.word)}">🎙️</span>`;
  }
  // v1.6.8 历史发音最高等级徽标（跟读评分闭环）：bestShadowingScore>0 才点亮
  meta += shadowHistoryBadgeHtml(x);
  return meta;
}

// v1.6.8 历史发音最高等级徽标 HTML（复习卡正面与生词列表项共用口径）：🎙️ S · 92
function shadowHistoryBadgeHtml(x) {
  const best = Math.max(Number(x && x.bestShadowingScore) || 0, 0);
  const grade = String((x && (x.bestShadowingGrade || x.shadowingGrade)) || '').trim().toUpperCase();
  if (!(best > 0) || ['S', 'A', 'B', 'C'].indexOf(grade) < 0) return '';
  return '<span class="shadowing-history-badge shadowing-history-' + grade.toLowerCase() +
    '" title="历史跟读最高 ' + grade + ' 级 · ' + best + ' 分">🎙️ ' + escapeHtml(grade) + ' · ' + best + '</span>';
}

// v1.6.8 卡面历史徽标渲染（showReviewCard 正面 + 跟读写回后即时刷新）
function renderCardShadowingHistory(item) {
  const el = $('review-shadowing-history');
  if (!el) return;
  const html = shadowHistoryBadgeHtml(item);
  el.innerHTML = html;
  el.classList.toggle('hidden', !html);
}

function safeHttpUrl(u) {
  try {
    const parsed = new URL(String(u || ''));
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch (_) {}
  return '';
}

function studyInfoLine(x) {
  // 详情行（1.4.2）：状态 + FSRS 语义（稳定度/下次复习），替代旧五阶「第N阶」话术
  const st = statusOf(x);
  const meta = STATUS_META[st];
  const sDays = x.s ? Math.round(x.s) : 0;
  const next = x.dueAt && !x.graduated ? '，下次 ' + fmtDay(x.dueAt) : '';
  const stTxt = st === 'mastered'
    ? `${meta.icon} ${meta.label}${sDays ? '（稳定度 ' + sDays + ' 天' + (x.manualGraduated ? '，手动标记' : '') + '）' : ''}`
    : st === 'fresh'
      ? '🌱 未学（进入今日学习后开始 FSRS 调度）'
      : `${meta.icon} ${meta.label} · 稳定度 ${sDays} 天${next}`;
  return `${stTxt} · 复习 ${x.reviews || 0} 次 · 忘了 ${x.lapses || 0} 次 · 收藏 ${x.savedCount || 1} 次`;
}

function detailHtml(x) {
  const senses = senseLines(x);
  const extraSentences = (Array.isArray(x.sentences) ? x.sentences : []).filter(
    (s, i, arr) => s && s !== x.sentence && arr.indexOf(s) === i
  );
  return `
    <h3 class="rd-word">${escapeHtml(x.word)}</h3>
    <p class="kv">${x.kana ? escapeHtml('假名 ' + x.kana) + ' · ' : ''}${escapeHtml(x.pos || '')}</p>
    <p class="kv"><strong>释义</strong> ${escapeHtml(x.meaning || '—')}</p>
    ${senses ? `<p class="kv"><strong>义项</strong><br/>${escapeHtml(senses)}</p>` : ''}
    ${x.sentence ? `<p class="kv"><strong>例句</strong> ${escapeHtml(x.sentence)}</p>` : ''}
    ${x.sentence ? `<div class="rv-syntax">${syntaxBlockHtml(x.sentence)}</div>` : ''}
    ${extraSentences.length ? `<p class="kv"><strong>其他例句</strong> ${escapeHtml(extraSentences.join(' ／ '))}</p>` : ''}
    ${x.title ? `<p class="kv"><strong>来源</strong> ${escapeHtml(x.title)}</p>` : ''}
    <p class="kv"><strong>学习</strong> ${studyInfoLine(x)}</p>
    <p class="kv kv-tags"><strong>标签</strong><span class="tag-pills" data-tags-for="${escapeAttr(x.id)}">${tagsPillsHtml(x)}</span><button class="btn tiny d-tagadd" data-tagadd="${escapeAttr(x.id)}" title="为这个词添加标签（选中行按 t 亦可）">＋ 标签</button></p>
    <div class="detail-actions">
      ${safeHttpUrl(x.url) ? `<a class="btn primary" href="${escapeAttr(safeHttpUrl(x.url))}" target="_blank" rel="noreferrer">回原文</a>` : ''}
      ${x.graduated
        ? `<button class="btn d-resume" data-resume="${escapeAttr(x.id)}" title="已掌握的词重新进入复习循环">↩ 再练</button>`
        : `<button class="btn d-master" data-master="${escapeAttr(x.id)}" title="标记已掌握：退出复习队列（FSRS 参数保留，可随时打回）">✓ 已掌握</button>`}
      ${isKnownWord(x.word) ? `<button class="btn ghost d-unknow" data-unknow="${escapeAttr(x.word)}" title="取消已知标记：该词恢复进新词推荐">👁 取消已知</button>` : ''}
      <button class="btn d-del" data-id="${escapeAttr(x.id)}">删除</button>
      <button class="btn ghost d-fold" data-id="${escapeAttr(x.id)}">收起</button>
    </div>`;
}

function renderList() {
  const el = $('list');
  const rows = filtered();
  // 1.3.1：不再清空 expandedRows——storage 变更触发的重渲染保留行内展开态

  // 搜索结果置顶：日文正向词条搜索（1.3.2）/ 中文→日文反查
  const fwHtml = fwList.length
    ? `<div class="grp-head rev-head"><span class="grp-title">词条搜索「${escapeHtml(fwDispQ || query)}」</span><span class="grp-n">${fwList.length}条</span></div>` +
      fwList
        .map(
          (r, i) => `
    <div class="row rev-row" data-rev="${i}">
      <span class="row-word">${escapeHtml(r.word)}${r.kana ? `<span class="pk-kana">${escapeHtml(r.kana)}</span>` : ''}</span>
      <span class="row-meaning">${escapeHtml(oneLine((r.pos ? r.pos + ' · ' : '') + (r.meaning || '')))}</span>
      <span class="row-meta"><button class="btn tiny" data-save-fw="${i}" title="收藏进生词本">★ 收藏</button></span>
    </div>`
        )
        .join('')
    : '';
  const revHtml = revList.length
    ? `<div class="grp-head rev-head"><span class="grp-title">词典反查（中文 → 日文）</span><span class="grp-n">${revList.length}条</span></div>` +
      revList
        .map(
          (r, i) => `
    <div class="row rev-row" data-rev="${i}">
      <span class="row-word">${escapeHtml(r.word)}</span>
      <span class="row-meaning">${escapeHtml(oneLine(r.pos ? r.pos + ' · ' + r.meaning : r.meaning))}</span>
      <span class="row-meta"><button class="btn tiny" data-save-rev="${i}" title="收藏进生词本">★ 收藏</button></span>
    </div>`
        )
        .join('')
    : '';

  // 首页（全部+无搜索）顶部：最近查询（1.4.3）——点词重查、★ 快收藏
  const histHtml = (!query && filter === 'all' && histList.length)
    ? `<div class="grp-head rev-head"><span class="grp-title">🕘 最近查询</span><span class="grp-n">${Math.min(histList.length, 10)}条</span></div>` +
      histList.slice(0, 10).map(function (h, i) {
        return `<div class="row rev-row hist-row" data-hist="${escapeAttr(h.w)}" title="点击重新查询">
      <span class="row-word">${escapeHtml(h.w)}${h.k ? `<span class="pk-kana">${escapeHtml(h.k)}</span>` : ''}</span>
      <span class="row-meaning">${escapeHtml(oneLine(h.m || ''))}</span>
      <span class="row-meta"><button class="btn tiny" data-save-hist="${i}" title="收藏进生词本">★ 收藏</button></span>
    </div>`;
      }).join('')
    : '';

  if (!rows.length) {
    el.innerHTML =
      histHtml + (fwHtml || revHtml) ||
      `<div class="empty">暂无词条<br/>在日本网站划选日文词句并点 ★ 收藏</div>`;
    applyCursor(); // 1.6.2：空列表无行可高亮，走一遍以清掉残留（cursorId 记忆保留）
    return;
  }

  // 按来源文章分组；「最近」保持时间序，其余组按组内最新时间倒序
  const groups = new Map();
  for (const x of rows) {
    const k = x.title || x.url || '未记录来源';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(x);
  }
  if (filter !== 'recent') {
    const arr = [...groups.entries()].sort(
      (a, b) =>
        Math.max(...b[1].map((x) => x.updatedAt || x.createdAt || 0)) -
        Math.max(...a[1].map((x) => x.updatedAt || x.createdAt || 0))
    );
    groups.clear();
    for (const [k, v] of arr) groups.set(k, v);
  }
  for (const v of groups.values()) {
    if (filter === 'recent') continue;
    v.sort((a, b) => String(a.word).localeCompare(String(b.word), 'ja'));
  }

  const html = [...groups.entries()]
    .map(([k, items]) => {
      const collapsed = collapsedGroups.has(k);
      const newest = Math.max(...items.map((x) => x.updatedAt || x.createdAt || 0));
      const dueN = items.filter(isDue).length; // 分组头到期数（1.4.8）：直奔该文章的到期词
      const head = `
      <div class="grp-head" data-g="${escapeAttr(k)}">
        <span class="grp-arrow">${collapsed ? '▸' : '▾'}</span>
        <!-- 1.6.2：标题文字可点=只看该组（点其他区域仍是折叠/展开），悬停提示写清交互 -->
        <span class="grp-title" title="点击只看该组的词（再次点击还原全部）">${escapeHtml(k)}</span>
        <span class="grp-n">${items.length}词${dueN ? ` · 待复习 ${dueN}` : ''} · ${fmtDay(newest)}</span>
      </div>`;
      const body = collapsed
        ? ''
        : items
            .map((x) => {
              const open = expandedRows.has(x.id);
              return `
      <div class="row${open ? ' open' : ''}" data-id="${escapeAttr(x.id)}">
        <span class="row-word">${escapeHtml(x.word)}${x.kana ? `<span class="pk-kana">${escapeHtml(x.kana)}</span>` : ''}</span>
        <span class="row-meaning">${escapeHtml(oneLine(x.meaning))}</span>
        <span class="row-meta">${rowMeta(x)}</span>
      </div>${open ? `<div class="row-detail" data-for="${escapeAttr(x.id)}">${detailHtml(x)}</div>` : ''}`;
            })
            .join('');
      return head + body;
    })
    .join('');
  el.innerHTML = histHtml + fwHtml + revHtml + html;
  applyCursor(); // 1.6.2：重建后按 cursorId（data-id 记忆）回贴 j/k 选中高亮
}

function toggleRow(rowEl) {
  const id = rowEl.dataset.id;
  const item = list.find((x) => x.id === id);
  if (!item) return;
  const open = rowEl.classList.toggle('open');
  if (open) {
    expandedRows.add(id);
    rowEl.insertAdjacentHTML('afterend', `<div class="row-detail" data-for="${escapeAttr(id)}">${detailHtml(item)}</div>`);
  } else {
    expandedRows.delete(id);
    rowEl.nextElementSibling?.remove();
  }
}

function closeExpanded(id) {
  expandedRows.delete(id);
  const row = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
  row?.classList.remove('open');
  document.querySelector(`.row-detail[data-for="${CSS.escape(id)}"]`)?.remove();
}

// —— 1.6.2 首页列表键盘导航（j/k 选中、Enter 展开/收起、d 删除、m 标记已掌握）——
// 选中态按 data-id 记忆在 cursorId，renderList 重建后由 applyCursor 回贴高亮；
// 行序取 #list 内可见的 .row[data-id]：折叠组的行不渲染，j/k 不会跳进看不见的行；
// 展开详情是独立 .row-detail 节点不占行序；rev-row/hist-row 无 data-id，天然排除。
function listRowIds() {
  return Array.from($('list').querySelectorAll('.row[data-id]'))
    .map(function (el) { return el.dataset.id; });
}

// 选择器转义兜底：真实浏览器走 CSS.escape；测试 stub / 异常环境退化为手工转义，
// 避免 renderList→applyCursor 这条高频路径在无 CSS 全局时抛 ReferenceError
function cssEscapeToken(s) {
  try { return CSS.escape(String(s)); } catch (_) { return String(s).replace(/([^0-9A-Za-z_\u00A0-\uFFFF-])/g, '\\$1'); }
}

// 光标高亮：清掉旧 .row-cursor，给 cursorId 对应行贴高亮并滚动到可视区。
// 仅首页（viewNow==='home'）生效；测试 stub 无 DOM 查询能力时全部判空自然跳过
function applyCursor() {
  const listEl = $('list');
  if (!listEl || typeof listEl.querySelectorAll !== 'function') return;
  listEl.querySelectorAll('.row.row-cursor').forEach(function (el) { el.classList.remove('row-cursor'); });
  if (!cursorId || viewNow !== 'home') return;
  const row = listEl.querySelector('.row[data-id="' + cssEscapeToken(cursorId) + '"]');
  if (!row) return;
  row.classList.add('row-cursor');
  if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'nearest' });
}

// j/k 移动选中行：delta=+1 下移（j）/-1 上移（k）；未选中时 j 到首行、k 到末行
function moveCursor(delta) {
  const ids = listRowIds();
  if (!ids.length) return;
  let idx = ids.indexOf(cursorId);
  idx = idx < 0
    ? (delta > 0 ? 0 : ids.length - 1)
    : Math.min(ids.length - 1, Math.max(0, idx + delta));
  cursorId = ids[idx];
  applyCursor();
}

// Enter 展开/收起选中行：复用行点击的 toggleRow（expandedRows 记忆、详情插入同一条链路）
function toggleCursorRow() {
  const row = document.querySelector('#list .row[data-id="' + cssEscapeToken(cursorId) + '"]');
  if (row) toggleRow(row);
}

// m 标记已掌握：与详情「✓ 已掌握」按钮同一条 WORD_MASTER 消息；键盘操作无按钮态可变，
// 用 toast 给反馈（成功后 refresh 重画列表，rowMeta 换成 ✓）
function masterCursorRow() {
  const item = list.find(function (x) { return x.id === cursorId; });
  if (!item) return;
  if (statusOf(item) === 'mastered') {
    toast('「' + escapeHtml(item.word) + '」已是掌握状态');
    return;
  }
  msg({ type: 'WORD_MASTER', id: item.id }).then(function (r) {
    if (r && r.ok) {
      toast('✓ 已标记掌握「' + escapeHtml(item.word) + '」（详情里可「再练」打回）');
      refresh();
    }
  });
}

// 1.6.2 分组头标题直达「只看该组」：把组标题填进搜索框作为 query（filtered() 匹配
// x.title / x.url / 无来源组），只看该文章的词。清掉词典反查/正向搜索结果并取消在途
// 防抖查询——标题不是查询意图，不该触发 LOOKUP。清除复用搜索框原生 type=search 自带
// 的 ✕（点 ✕ 触发 input 事件 → query='' → renderList 还原全部）；再次点击同组标题也还原。
function focusGroup(title) {
  clearTimeout(revTimer);
  fwList = [];
  revList = [];
  query = title;
  $('search').value = title;
  renderList();
}

// ===== 1.6.3 多标签（Tags）交互闭环 =====
// 数据链路：标签保存在 SW（冻结协议 SET_VOCAB_TAGS {word, reading?, tags} → {ok, item, allTags}），
// 侧栏不做本地副本直写 storage（与 SW withVocabLock 并发语义保持一致）。统计走 study.js
// collectTagStats（本地词表实时聚合，不依赖后台端点）。筛选状态 activeTag 可与状态筛选叠加。

// 标签胶囊栏（首页 toolbar 与列表之间，横向滚动）：全部 + 动态标签 + 🎯/✏ 仅刷此标签。
// 无标签时整栏隐藏；标签多时取前 12（按词数降序，collectTagStats 已排好）。
function renderTagBar() {
  const bar = $('tagbar');
  if (!bar) return;
  const stats = collectTagStats(list);
  if (!stats.length) {
    bar.innerHTML = '';
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  const pills = [`<button class="chip tagchip${activeTag ? '' : ' active'}" data-tag="" title="显示全部生词">全部</button>`]
    .concat(stats.slice(0, 12).map(function (s) {
      return `<button class="chip tagchip${activeTag === s.name ? ' active' : ''}" data-tag="${escapeAttr(s.name)}" title="${escapeAttr(s.name)}：${s.count} 词 · 待复习 ${s.due}">#${escapeHtml(s.name)} <b>${s.count}</b></button>`;
    })).join('');
  const acts = activeTag
    ? `<button class="btn tiny tag-go" data-taggo="review" title="只用该标签的词编排今日队列（到期+新词配额）">🎯 复习此标签</button>` +
      `<button class="btn tiny tag-go" data-taggo="practice" title="该标签的词进入主动输出练习（助词/活用/默写）">✏ 练习此标签</button>`
    : '';
  bar.innerHTML = `<div class="tagbar-row">${pills}${acts}</div>`;
}

// 🎯 仅刷此标签（复习半边）：buildTodayQueue + tagFilter，队列只含命中标签的到期词与新词
function startTagStudy() {
  if (!activeTag) return;
  const t = todayStats();
  const r = buildTodayQueue(list, {
    dailyNew: studyCfg.dailyNew,
    dailyRevMax: studyCfg.dailyRevMax,
    doneNew: t.new,
    tagFilter: activeTag,
  });
  if (!r.queue.length) {
    toast(`标签「${escapeHtml(activeTag)}」下没有到期复习或可学的新词`);
    return;
  }
  reviewMode = 'today';
  beginReviewSession(r.queue);
}

// 详情/复习卡里的标签胶囊（点击 ✕ 或胶囊本体移除该标签）
function tagsPillsHtml(x) {
  const tags = vocabTags(x);
  if (!tags.length) return '<span class="tag-none">无</span>';
  return tags.map(function (t) {
    return `<span class="tag-pill" title="点击移除标签 ${escapeAttr(t)}">#${escapeHtml(t)}<i class="tag-x" data-tagx="${escapeAttr(t)}">✕</i></span>`;
  }).join('');
}

// 打标前归一（与 SW 冻结协议同口径的本地防御）：去空白、去空、去重、单标签 ≤24 字、最多 10 个
function normalizeTagList(tags) {
  const out = [];
  for (const t of Array.isArray(tags) ? tags : []) {
    const name = String(t == null ? '' : t).trim().slice(0, 24);
    if (name && out.indexOf(name) < 0) out.push(name);
    if (out.length >= 10) break;
  }
  return out;
}

// 内联打标输入框：挂到行详情标签区（或复习卡 rv-tags），Enter 保存、Esc 取消
function openTagInput(id, holderEl) {
  const item = list.find((x) => x.id === id);
  if (!item) return;
  tagInputId = id;
  const holder = holderEl
    || document.querySelector('.row-detail[data-for="' + cssEscapeToken(id) + '"] [data-tags-for]');
  if (!holder) return; // 行未展开且找不到挂点（stub 环境）→ 只记账，不挂 DOM
  if (document.getElementById('tag-input')) return; // 输入框已在，别重复挂
  holder.insertAdjacentHTML('beforeend',
    `<input class="tag-input" id="tag-input" maxlength="24" placeholder="输入标签，回车保存（Esc 取消）" />`);
  const input = document.getElementById('tag-input');
  if (input) {
    input.addEventListener('keydown', tagInputKeydown);
    if (typeof input.focus === 'function') input.focus();
  }
}

function closeTagInput() {
  const input = document.getElementById('tag-input');
  if (input && typeof input.remove === 'function') input.remove();
  tagInputId = null;
}

function tagInputKeydown(e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    const v = e.target && e.target.value ? e.target.value : '';
    commitTagInput(v);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    closeTagInput();
  }
}

// 回车落账：新增标签与既有标签合并归一后走 SET_VOCAB_TAGS（失败 toast，不静默）
async function commitTagInput(v) {
  const item = list.find((x) => x.id === tagInputId);
  const name = String(v == null ? '' : v).trim().slice(0, 24);
  closeTagInput();
  if (!item || !name) return;
  if (vocabTags(item).indexOf(name) >= 0) {
    toast('「' + escapeHtml(name) + '」标签已存在');
    return;
  }
  await saveItemTags(item, vocabTags(item).concat([name]));
}

// 保存词条标签：SW SET_VOCAB_TAGS → 响应 item 整体替换本地条目 → 只刷新该行/该卡 DOM
//（不 renderList 整表重绘、不丢滚动位置）。后台端点不可用（分工 A 未合并/失败）时 toast 提示。
async function saveItemTags(item, tags) {
  const next = normalizeTagList(tags);
  let r = null;
  try {
    r = await msg({ type: 'SET_VOCAB_TAGS', word: item.word, reading: item.kana || '', tags: next });
  } catch (_) { r = null; }
  if (!r || !r.ok) {
    toast('⚠️ 标签保存失败：后台暂不支持或暂不可用');
    return false;
  }
  const updated = r.item || Object.assign({}, item, { tags: next, updatedAt: Date.now() });
  const gi = list.findIndex((x) => x.id === item.id);
  if (gi >= 0) list[gi] = updated;
  refreshRowTagsDom(updated);       // 行详情 + 行 meta 局部刷新
  if (viewNow === 'review') renderReviewTags(updated); // 复习卡同步
  renderTagBar();                   // 新标签即时上栏
  return true;
}

// 单条词条的标签 DOM 局部刷新（展开详情的胶囊区 + 行 meta 小标）
function refreshRowTagsDom(item) {
  const det = document.querySelector('.row-detail[data-for="' + cssEscapeToken(item.id) + '"]');
  if (det) {
    const holder = det.querySelector('[data-tags-for]');
    if (holder) holder.innerHTML = tagsPillsHtml(item);
  }
  const row = document.querySelector('.row[data-id="' + cssEscapeToken(item.id) + '"]');
  if (row) {
    const meta = row.querySelector('.row-meta');
    if (meta) meta.innerHTML = rowMeta(item);
  }
}

// 复习卡标签区（#rv-tags 在 review-back 底部，翻面后可见）：胶囊 + ＋标签
function renderReviewTags(item) {
  const el = $('rv-tags');
  if (!el) return;
  if (!item) { el.innerHTML = ''; return; }
  el.innerHTML =
    (vocabTags(item).length ? tagsPillsHtml(item) : '<span class="rv-notag">无标签</span>') +
    `<button class="btn tiny rv-tagadd" id="rv-tagadd" title="给这张卡加标签（选中行按 t 亦可）">＋ 标签</button>`;
}

// —— 复习会话入口 ×2：今日学习队列（新词+到期，主入口）/ 全量到期复习（旧按钮语义不变）——
function beginReviewSession(queue) {
  reviewQueue = queue;
  reviewIndex = 0;
  flipped = false;
  pendingNext = false;
  pendingRelearnItem = null; // v2.0 本轮内重学挂起卡清空
  relearnCounts = new Map();
  undoStack = []; // 1.5.2：新会话撤销栈清空（撤销只对本轮评分有意义）
  againIds = [];  // 1.6.2：新会话「忘了」清单清空（小结页重刷按钮以本轮为准）
  reviewStats = { total: queue.length, again: 0 };
  setView('review');
  showReviewCard();
}

function startStudy() {
  if (heroQMode === 'due') {
    startReview();
    return;
  }
  if (heroQMode === 'wrong') {
    startWrongDrill();
    return;
  }
  const t = todayStats();
  if (heroQMode === 'new') {
    const cap = Math.max(studyCfg.dailyNew || 10, 1);
    const news = list
      .filter(isNewItem)
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
      .slice(0, cap);
    if (!news.length) {
      toast('新词池为空：先从网页收藏或「＋ 挑新词」加入几个词');
      return;
    }
    reviewMode = 'today';
    beginReviewSession(news);
    return;
  }
  // 词书优先：当前词书当前单元的词先入队（未收藏词自动 SAVE_WORD 收藏）
  prepareDeckNewWords(t).then((newFirst) => {
    const r = buildTodayQueue(list, {
      dailyNew: studyCfg.dailyNew,
      dailyRevMax: studyCfg.dailyRevMax,
      doneNew: t.new,
      newFirst: newFirst,
      remediationWords: remediationQueue,
      includeRemediation: true,
    });
    if (!r.queue.length) {
      toast('今日没有待学内容：没有到期复习词，新词目标已完成');
      return;
    }
    reviewMode = 'today';
    beginReviewSession(r.queue);
  });
}

function startReview() {
  const q = list
    .filter((x) => isDueForReview(x))
    .sort((a, b) => (a.dueAt || 0) - (b.dueAt || 0));
  if (!q.length) {
    toast('当前没有到期待复习的词');
    return;
  }
  reviewMode = 'due';
  beginReviewSession(q);
}

// —— 错题特训（1.4.5 任务U）：忘了≥2次且未掌握的词集中刷，按遗忘次数降序（封顶 30）。
// 评分复用既有 REVIEW_GRADE（只记 FSRS，不额外惩罚）；小结文案走「错题特训完成」。
function startWrongDrill() {
  const q = list
    .filter((x) => statusOf(x) !== 'mastered' && (x.lapses || 0) >= 2)
    .sort((a, b) => (b.lapses || 0) - (a.lapses || 0))
    .slice(0, 30);
  if (!q.length) return; // 按钮 0 错题时隐藏，此处仅防御
  reviewMode = 'wrong';
  beginReviewSession(q);
}

// —— 1.6.2 重刷本轮忘了的词（小结页按钮新语义）——
// 用本轮会话中评「忘了」的卡（gradeReview 收集的 againIds）过滤原队列重建会话；
// 卡状态取 list 最新 FSRS 结果（评分响应已整条替换），再评一轮走正常 REVIEW_GRADE。
// 队列异常为空时回落全量到期复习（startReview），不会开出空会话。
function startAgainDrill() {
  const seen = new Set();
  const q = [];
  for (const x of reviewQueue) {
    if (!x || !againIds.includes(x.id) || seen.has(x.id)) continue;
    seen.add(x.id);
    const latest = list.find((it) => it.id === x.id) || x;
    q.push(latest);
  }
  if (!q.length) {
    startReview();
    return;
  }
  beginReviewSession(q); // reviewMode 保持不变（today/due 子轮次；wrong 小结不走此入口）
}

// —— 音调莫拉可视化（东京标准规则 + 独立促音/长音莫拉）——
// 1.5.3 口径：label 缺失直接返回空串，review-pitch 保持 showReviewCard 重置的 hidden+空态，
// 不留空壳占位；「词非新词但缺音调数据」属词典数据缺口，不在 UI 加文字弱提示（保持干净，有意为之）
function pitchHtml(kana, label) {
  if (!label) return '';
  const k = pitchKernel(label);
  if (k == null || !kana) return `<span class="pv-fallback">⟨音调 ${escapeHtml(label)}⟩</span>`;
  const ms = pitchMorae(kana);
  if (!ms.length || k > ms.length) return '';
  let html = '<span class="pv" title="音调 ' + escapeHtml(label) + '">';
  ms.forEach(function (m, i) {
    const high = k === 0 ? i > 0 : (k === 1 ? i === 0 : (i > 0 && i < k));
    html += `<span class="pv-m${high ? ' h' : ' l'}">${escapeHtml(m)}</span>`;
    if (k >= 1 && i === k - 1) html += '<span class="pv-drop">↘</span>';
  });
  return html + '</span>';
}

// —— 背面义项区：词典全量义项 + si 挂接例句（可听）；无详情时用本地存储的义项 ——
function exHtml(ex) {
  if (!ex || !ex.j) return '';
  return `<div class="rv-ex"><button class="rv-ex-sp" data-speak="${escapeAttr(ex.j)}" title="朗读例句">🔊</button>` +
    `<div><p class="rv-ex-j">${escapeHtml(ex.j)}</p>${ex.z ? `<p class="rv-ex-z">${escapeHtml(ex.z)}</p>` : ''}</div></div>`;
}

// 词性 → 配色类别（1.4.4 任务A）：与气泡 content.js 的 posClass 规则一致
function posClass(pos) {
  const p = String(pos || '').trim().split('·')[0];
  if (/动词|サ変|カ変|サ变|カ变/.test(p)) return 'v';
  if (/名词|数词|代词/.test(p)) return 'n';
  if (/形容词/.test(p)) return 'adj';
  if (/副词/.test(p)) return 'adv';
  return 'x';
}

function senseBlockHtml(senses, examples) {
  const arr = (Array.isArray(senses) ? senses : []).filter((s) => s && Array.isArray(s.terms) && s.terms.length);
  if (!arr.length && !(examples && examples.length)) return '';
  const bySense = {};
  const general = [];
  for (const ex of Array.isArray(examples) ? examples : []) {
    const si = (ex && ex.si) | 0;
    if (si >= 1 && si <= arr.length) (bySense[si] = bySense[si] || []).push(ex);
    else general.push(ex);
  }
  let html = arr.slice(0, 8).map(function (s, i) {
    const tags = []
      .concat(Array.isArray(s.tags) ? s.tags : [])
      .concat(Array.isArray(s.field) ? s.field : [])
      .slice(0, 3)
      .map(function (t) { return `<span class="rv-tag">${escapeHtml(t)}</span>`; })
      .join('');
    const exs = (bySense[i + 1] || []).map(exHtml).join('');
    return `<div class="rv-sense"><div class="rv-sense-h"><b>${i + 1}</b>` +
      (s.pos ? ` <span class="rv-pos rv-pc-${posClass(s.pos)}">${escapeHtml(s.pos)}</span>` : '') + tags +
      `<span class="rv-terms">${escapeHtml(s.terms.join('、'))}</span></div>${exs}</div>`;
  }).join('');
  html += general.map(exHtml).join('');
  return html;
}

// —— 1.5.2 视频时间戳回跳：秒 → m:ss 展示格式 ——
function fmtTs(ts) {
  const s = Math.max(0, Math.round(Number(ts) || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// 1.5.2/v2.0：支持 YouTube (?t=Ns) / Twitch VOD (?t=XhYmZs) / Bilibili (?t=N) 时间戳回跳
function withVideoTime(url, t) {
  return formatSourceUrlWithTime(url, t);
}

// —— 背面情境区：收藏原句（主例句位）+ 来源文章 + 其他收藏原句 ——
function ctxHtml(x) {
  const extra = (Array.isArray(x.sentences) ? x.sentences : []).filter(
    (s, i, arr) => s && s !== x.sentence && arr.indexOf(s) === i
  );
  const srcUrl = safeHttpUrl(x.url || x.sourceUrl);
  const vt = x.t != null ? x.t : x.videoTime;
  const isVideo = srcUrl && vt != null && /youtube\.com|youtu\.be|twitch\.tv\/videos\/|bilibili\.com\/video\//i.test(srcUrl);
  const jumpUrl = isVideo ? withVideoTime(srcUrl, vt) : '';
  const srcTitle = String(x.title || x.sourceTitle || '');
  let html = '';
  if (srcTitle || srcUrl) {
    html += `<p class="rv-src">📌 来自《${escapeHtml(srcTitle || '未命名页面')}》` +
      (srcUrl ? ` · <a href="${escapeAttr(jumpUrl || srcUrl)}" target="_blank" rel="noreferrer">${isVideo ? '回视频 ' + fmtTs(vt) : '回原文'}</a>` : '') + `</p>`;
  }
  if (extra.length) {
    html += extra.slice(0, 2).map(function (s) {
      return `<div class="rv-ex rv-ex-mine"><span class="rv-ex-pin" title="收藏时的句子">📌</span>` +
        `<div><p class="rv-ex-j">${escapeHtml(s)}</p></div></div>`;
    }).join('');
  }
  return html;
}

// v2.0：原句目标词安全高亮（纯文本域定位后分片 escape，杜绝 XSS）
function highlightSentenceHtml(sentence, word) {
  const s = String(sentence || '');
  const w = String(word || '').trim();
  if (!s) return '';
  if (!w) return escapeHtml(s);
  const i = s.indexOf(w);
  if (i < 0) return escapeHtml(s);
  return escapeHtml(s.slice(0, i)) +
    `<mark class="rv-word-hl">${escapeHtml(s.slice(i, i + w.length))}</mark>` +
    escapeHtml(s.slice(i + w.length));
}

// v2.0：刷新 1/2/3/4 评分按钮上的实时 FSRS 间隔预览
function updateGradeIntervalHints(item) {
  if (!item) return;
  const iv = previewFsrsIntervals(item, Date.now(), fsrsRetentionScalar);
  const setIv = (id, label) => { const el = $(id); if (el) el.textContent = label; };
  setIv('iv-again', iv.again.label);
  setIv('iv-hard', iv.hard.label);
  setIv('iv-good', iv.good.label);
  setIv('iv-easy', iv.easy.label);
}

// —— 1.5.1 上下文回忆卡（第三卡面方向 ctx）：正面=目标词挖空的原句，翻面后与 fw 同款背面 ——
// 挖空统一走纯文本域：indexOf 找目标词首处 → 换成等长全角方框（只替换第一处），
// 渲染时再整体 escapeHtml，规避转义错位/XSS；无原句或原句不含目标词时返回 null（回落 fw 视图）
function ctxClozePlain(item) {
  const s = String((item && item.sentence) || '');
  const w = String((item && item.word) || '');
  if (!s || !w) return null;
  const i = s.indexOf(w);
  if (i < 0) return null;
  return s.slice(0, i) + '▢'.repeat([...w].length) + s.slice(i + w.length);
}

// 1.5.1：挖空原句的正脸渲染（整体 escape 后放进大字位，字号由 .rv-cloze 收敛）
function ctxClozeHtml(item) {
  return `<span class="rv-cloze">${escapeHtml(ctxClozePlain(item) || '')}</span>`;
}

// 1.5.1/v2.0：该方向正面是否需要藏答案（词面/假名/音调）——rev/audio 一律藏；ctx 有原句时藏；
// fw 与 ctx 回落（无原句）视图不藏
function frontSpoilsAnswer(dir, item) {
  if (dir === 'rev' || dir === 'audio') return true;
  if (dir === 'ctx') return !!ctxClozePlain(item);
  return false;
}

// —— 背面增强区：辨析卡 / 构成分解 / 参见反义 / 掌握度条 ——
function richHtml(item, detail) {
  let html = '';
  if (detail && !detail.miss) {
    if (Array.isArray(detail.syn) && detail.syn.length) {
      const c = detail.syn[0];
      html += `<div class="rv-block rv-syn"><span class="rv-lab">辨</span><div>` +
        `<p class="rv-syn-g">${c.g.map(function (w) { return `<span${w === item.word ? ' class="rv-cur"' : ''}>${escapeHtml(w)}</span>`; }).join(' ⁄ ')}</p>` +
        `<p class="rv-syn-d">${escapeHtml(c.d || '')}</p>` +
        (c.t ? `<p class="rv-syn-tip">💡 ${escapeHtml(c.t)}</p>` : '') + `</div></div>`;
    }
    if (Array.isArray(detail.kanjiList) && detail.kanjiList.length >= 2) {
      html += `<div class="rv-block"><span class="rv-lab">构成</span><p class="rv-comp">` +
        detail.kanjiList.map(function (k) { return `${escapeHtml(k.ch)}<i>·${escapeHtml(k.m || '')}</i>`; }).join('　') + `</p></div>`;
    }
    const xr = detail.xref;
    if (xr && ((xr.ant && xr.ant.length) || (xr.see && xr.see.length))) {
      html += `<div class="rv-block"><span class="rv-lab">词网</span><p>` +
        (xr.ant && xr.ant.length ? `<span class="rv-x-lab">⇔ 反义</span>${escapeHtml(xr.ant.join('・'))} ` : '') +
        (xr.see && xr.see.length ? `<span class="rv-x-lab">→ 参见</span>${escapeHtml(xr.see.join('・'))}` : '') +
        `</p></div>`;
    }
  }
  // 掌握度条：FSRS 可提取性（复习过的词才有；新词显示"新词"）
  const R = retrievability(item);
  const pct = R == null ? 0 : Math.round(R * 100);
  const cls = R == null ? 'na' : R >= 0.85 ? 'good' : R >= 0.7 ? 'mid' : R >= 0.5 ? 'low' : 'bad';
  html += `<div class="rv-block rv-mastery"><span class="rv-lab">掌握</span><div class="rv-mas-body">` +
    `<div class="rv-mas-bar"><i class="${cls}" style="width:${pct}%"></i></div>` +
    `<b class="rv-mas-n">${R == null ? '新词' : pct + '%'}</b>` +
    `<span class="rv-mas-meta">${item.s ? `稳定 ${Math.round(item.s)} 天 · ` : ''}难度 ${item.d ? Number(item.d).toFixed(1) : '—'} · 复习 ${item.reviews || 0} 次${item.lapses ? ` · 忘 ${item.lapses} 次` : ''}${item.graduated ? (item.manualGraduated ? ' · 手动标记掌握' : ' · 已毕业') : item.dueAt ? ` · 下次 ${fmtDay(item.dueAt)}` : ''}</span>` +
    `</div></div>`;
  return html;
}

// —— 词典详情（CARD_DETAIL）：会话内缓存；异步到达只填当前卡（seq 防串卡）——
async function loadCardDetail(item) {
  const seq = ++cardDetailSeq;
  const key = item.word;
  if (cardDetailCache.has(key)) {
    applyCardDetail(item, cardDetailCache.get(key), seq);
    return;
  }
  const res = await msg({ type: 'CARD_DETAIL', word: item.word, kana: item.kana || '' });
  const detail = res && res.ok ? res : { miss: true };
  cardDetailCache.set(key, detail);
  if (cardDetailCache.size > 200) {
    // 1.4.8：LRU 上限——长会话刷上千卡不再无界累积（Map 迭代序=插入序，删最旧）
    const oldest = cardDetailCache.keys().next().value;
    if (oldest !== undefined) cardDetailCache.delete(oldest);
  }
  applyCardDetail(item, detail, seq);
}

function applyCardDetail(item, detail, seq) {
  if (seq !== cardDetailSeq) return;
  const cur = reviewQueue[reviewIndex];
  if (!cur || cur.id !== item.id || viewNow !== 'review') return;
  // 正面音调（会剧透读音的方向正面不显示，翻面后才亮：rev 反向卡 / ctx 原句卡——1.5.1）
  const kana = (!detail.miss && detail.kana) || item.kana || '';
  const pitch = !detail.miss ? detail.pitch : '';
  const ph = pitchHtml(kana, pitch);
  if (ph) {
    $('review-pitch').innerHTML = ph;
    $('review-pitch').classList.toggle('hidden', frontSpoilsAnswer(revDir, item) && !flipped);
  }
  if (!detail.miss) {
    // 背面升级为词典全量义项 + si 例句
    $('rv-senses').innerHTML = senseBlockHtml(detail.senses, detail.examples);
  }
  // 1.5.3：首渲染路径补齐例句缺失占位——与 gradeReview「忘了」停留态同款（.rv-noex）。
  // 词典详情（miss 时沿用本地义项）渲染完背面仍无任何例句 → 一行弱提示，不留空白区；
  // showReviewCard 每卡重置 rv-senses.innerHTML，上一卡的占位不会残留
  if (!$('review-back').querySelector('.rv-ex')) {
    $('rv-senses').insertAdjacentHTML('afterbegin', '<p class="rv-noex">暂无例句，先用释义记一遍</p>');
  }
  $('rv-rich').innerHTML = richHtml(item, detail);
}

// —— 1.6.2 同日重复复习弱提示：卡上次评分发生在今天、且到期时间也落在今天（24h 内，
// 已到期或马上到期）——FSRS 无短期记忆成分，同日重刷 R 恒为 1、间隔不会增长。
// 典型场景：小结页「重刷本轮忘了的词」几分钟后同卡再现，提示用户别期待间隔变长。
// 检测数据来自 gradeReview 收到的评分响应（SW 写回 lastReviewAt/dueAt），展示挂在
// showReviewCard 组 tag 时判断——评分即翻页，挂在评分时刻的 tag 用户根本看不到
function sameDayRevisit(x) {
  if (!x || !x.dueAt || !x.lastReviewAt) return false;
  if (x.dueAt - Date.now() >= 86400000) return false; // 到期不在今天内
  return todayKey(x.lastReviewAt) === todayKey();
}

function showReviewCard() {
  speakToken += 1; // 新卡入场：作废上一张的自动发音定时器（1.4.5 任务U）
  // 新卡入场动效（1.4.3）：重启动画类
  const cardEl = $('review-card');
  cardEl.classList.remove('rv-enter');
  void cardEl.offsetWidth;
  cardEl.classList.add('rv-enter');
  const item = reviewQueue[reviewIndex];
  if (!item) {
    // 本轮小结：几张 / 忘了几张 / 还剩多少待复习（忘了的词仍是待复习态）
    const t = todayStats();
    const dueLeft = list.filter((x) => isDueForReview(x)).length;
    $('review-word').textContent = reviewMode === 'wrong' ? '错题特训完成 🎉' : '本轮学习完成 🎉';
    $('review-phonetic').textContent = '';
    $('review-pitch').classList.add('hidden');
    $('review-back').classList.add('hidden');
    const s = reviewStats || { total: 0, again: 0 };
    $('review-tag').textContent =
      `共 ${s.total} 张 · 忘了 ${s.again} 张` +
      (dueLeft ? ` · 还有 ${dueLeft} 个词待复习` : ' · 今日全部收工');
    $('review-meaning').textContent = `今日已学 ${t.new + t.rev} 张（新词 ${t.new} · 复习 ${t.rev}）`;
    $('rv-senses').innerHTML = '';
    $('review-sentence').textContent = '';
    $('rv-ctx').innerHTML = '';
    $('rv-rich').innerHTML = '';
    $('rv-syntax').innerHTML = ''; // 1.6.4 小结态清空语法剖析块
    $('shadowing-panel').classList.add('hidden'); // 1.6.7 小结态无卡，跟读面板一并隐藏
    renderSentenceClauseTree(''); // v1.6.8 小结态无卡，从句树面板一并隐藏
    $('btn-flip').classList.add('hidden');
    $('grade').classList.add('hidden');
    $('btn-review-speak').classList.add('hidden');
    if ($('btn-review-slow')) $('btn-review-slow').classList.add('hidden');
    if ($('btn-review-master')) $('btn-review-master').classList.add('hidden');
    if ($('review-kbd-bar')) $('review-kbd-bar').classList.add('hidden');
    $('btn-review-audio').classList.add('hidden'); // 1.6.4 小结态无卡，原声按钮一并隐藏
    const reN = reviewMode === 'wrong' ? 0 : againIds.length;
    // v2.0 修复：Again 卡已设短间隔或被记住，只要本轮有忘了的词（reN>0）或仍有到期词都显示按钮
    $('btn-review-again').classList.toggle('hidden', !(dueLeft || reN));
    $('btn-review-again').textContent = reN ? `↻ 重刷本轮忘了的词（${reN}）` : '再来一轮（全量到期）';
    renderUndoBtn(); // 1.5.2：小结态无卡可撤销，随 flipped=false 隐藏
    renderHero();
    return;
  }
  $('btn-review-again').classList.add('hidden');
  flipped = false;
  pendingNext = false;
  pendingRelearnItem = null;
  $('review-card').classList.remove('again-flash');
  const st = statusOf(item);
  // 1.5.1 ctx 方向 / v2.0 audio 听音方向
  const cloze = revDir === 'ctx' ? ctxClozePlain(item) : null;
  const dirLabel = revDir === 'rev' ? '中 → 日'
    : revDir === 'audio' ? '🎧 听音回忆'
    : revDir === 'ctx' ? (cloze ? '原句回忆 · 日 → 中' : '无原句 · 日→中')
    : '日 → 中';
  const relearnTag = item._relearn ? ' · ↻ 本轮重学' : '';
  // 1.6.2：同日重刷（今天已评分过、到期又落在今天）追加「· 今日已刷」弱提示，纯展示不改调度
  $('review-tag').textContent = `${reviewIndex + 1} / ${reviewQueue.length} · ${STATUS_META[st].icon} ${STATUS_META[st].label} · ${dirLabel}${relearnTag}` +
    (!item._relearn && sameDayRevisit(item) ? ' · 今日已刷' : '');
  // 正面大字位：audio=听音提示；rev=中文释义；ctx=挖空原句；fw=日文词
  if (revDir === 'audio') {
    $('review-word').innerHTML = `<span class="rv-audio-prompt">🎧 听音回忆<small>按 <kbd>R</kbd> 重播 · <kbd>S</kbd> 慢速 · <kbd>Space</kbd> 翻面</small></span>`;
  } else if (revDir === 'ctx' && cloze) {
    $('review-word').innerHTML = ctxClozeHtml(item);
  } else {
    $('review-word').textContent = revDir === 'rev'
      ? (item.meaning || senseLines(item).split('\n')[0] || '（此卡缺中文释义，翻面查看）')
      : item.word;
  }
  // 会剧透答案的方向（rev / audio / ctx 有原句）正面先藏假名与音调；audio 模式保留朗读与慢速按钮
  const spoils = frontSpoilsAnswer(revDir, item);
  const hideSpeak = spoils && revDir !== 'audio';
  $('review-phonetic').textContent = spoils ? '' : (item.kana || '');
  // v2.0：词条本身已存 pitch 时零延迟直接绘制音调，不再苦等 CARD_DETAIL
  const inlinePitch = item.pitch ? pitchHtml(item.kana || '', item.pitch) : '';
  $('review-pitch').innerHTML = inlinePitch;
  $('review-pitch').classList.toggle('hidden', !inlinePitch || spoils);
  $('review-back').classList.add('hidden');
  $('grade').classList.add('hidden');
  $('btn-flip').classList.remove('hidden');
  $('btn-flip').textContent = '显示答案（空格）';
  $('btn-review-speak').classList.toggle('hidden', hideSpeak);
  if ($('btn-review-slow')) $('btn-review-slow').classList.toggle('hidden', hideSpeak);
  if ($('btn-review-master')) $('btn-review-master').classList.toggle('hidden', statusOf(item) === 'mastered');
  if ($('review-kbd-bar')) $('review-kbd-bar').classList.remove('hidden');
  // 1.6.4 原声按钮：词条带 audioClipId/audioMeta 才亮，标注时长（audioMeta.durationMs）
  const clip = hasAudioClip(item);
  $('btn-review-audio').classList.toggle('hidden', !clip);
  if (clip) {
    const durMs = item.audioMeta && Number(item.audioMeta.durationMs) > 0 ? Number(item.audioMeta.durationMs) : 0;
    $('btn-review-audio').textContent = '🎙️ 原声' + (durMs ? ` (${(durMs / 1000).toFixed(1)}s)` : '');
  }
  renderCardShadowingHistory(item); // v1.6.8：正面历史发音最高等级徽标（🎙️ S · 92）
  // 背面先渲染核心回忆区（主释义 + 高亮原句 + 来源回跳），其余次级区块收进渐进披露折叠抽屉
  $('review-meaning').textContent = item.meaning || '';
  $('rv-senses').innerHTML = senseBlockHtml(item.senses, []);
  if (item.sentence) {
    $('review-sentence').innerHTML = highlightSentenceHtml(item.sentence, item.word);
    if ($('btn-review-sent-speak')) $('btn-review-sent-speak').classList.remove('hidden');
  } else {
    $('review-sentence').textContent = '';
    if ($('btn-review-sent-speak')) $('btn-review-sent-speak').classList.add('hidden');
  }
  $('rv-ctx').innerHTML = ctxHtml(item);
  // 渐进披露抽屉默认收起以保证 2 秒速刷体验；若缺主释义则自动展开辅助查看义项
  const moreDet = $('rv-more-details');
  if (moreDet) moreDet.open = !String(item.meaning || '').trim();
  // 1.6.4 原句语法剖析块（🌿 展开/收起；无原句自然为空）
  $('rv-syntax').innerHTML = syntaxBlockHtml(item.sentence);
  renderSentenceClauseTree(item.sentence); // v1.6.8：背面长难句主从从句嵌套树（≥2 子句才显示）
  $('rv-rich').innerHTML = richHtml(item, null);
  resetShadowingPanel(item); // 1.6.7：影子跟读面板随卡重置（评分/波形/录音态清空）
  renderReviewTags(item); // 1.6.3：背面底部标签胶囊 + 打标入口（翻面后可见）
  updateGradeIntervalHints(item); // v2.0：刷新 1/2/3/4 实时 FSRS 间隔预览
  loadCardDetail(item);
  // v2.0 自动发音升级：audio 模式必自动播放（150ms）；fw 模式开启 autoSpeak 时对所有卡生效（不再限于 reviews===0）
  if (revDir === 'audio' || (revDir === 'fw' && uiCfg.autoSpeak)) {
    const token = speakToken;
    const delay = revDir === 'audio' ? 150 : 280;
    setTimeout(() => {
      if (token !== speakToken || viewNow !== 'review') return;
      speakWithClip(item, item.word, { kana: item.kana });
    }, delay);
  }
  renderUndoBtn(); // 1.5.2：新卡入场未翻面，撤销按钮隐藏
}

// 翻面（1.4.3 加翻转动效）：转出 90° → 切正背面内容 → 转回；翻转中忽略连点
async function flipReview() {
  if (reviewIndex >= reviewQueue.length) return;
  if (pendingNext) {
    pendingNext = false;
    $('review-card').classList.remove('again-flash');
    // v2.0 Anki 式本轮内重学：答「忘了」推进时将词条插回 3~4 张后（单会话最多重插 2 次）
    if (pendingRelearnItem) {
      const reItem = pendingRelearnItem;
      pendingRelearnItem = null;
      const cnt = relearnCounts.get(reItem.id) || 0;
      if (cnt < 2) {
        relearnCounts.set(reItem.id, cnt + 1);
        const latest = list.find((x) => x.id === reItem.id) || reItem;
        const insertAt = Math.min(reviewQueue.length, reviewIndex + 4);
        reviewQueue.splice(insertAt, 0, Object.assign({}, latest, { _relearn: true }));
      }
    }
    reviewIndex += 1;
    showReviewCard();
    return;
  }
  const card = $('review-card');
  if (card.classList.contains('rv-flip-out')) return;
  card.classList.add('rv-flip-out');
  await new Promise((r) => setTimeout(r, 140));
  flipped = !flipped;
  const item = reviewQueue[reviewIndex];
  // 1.5.1 ctx 方向 / v2.0 audio 听音方向翻面还原
  const cloze = revDir === 'ctx' && item ? ctxClozePlain(item) : null;
  if (revDir === 'audio' && item) {
    if (flipped) {
      $('review-word').textContent = item.word;
      $('review-phonetic').textContent = item.kana || '';
    } else {
      $('review-word').innerHTML = `<span class="rv-audio-prompt">🎧 听音回忆<small>按 <kbd>R</kbd> 重播 · <kbd>S</kbd> 慢速 · <kbd>Space</kbd> 翻面</small></span>`;
      $('review-phonetic').textContent = '';
    }
  } else if (revDir === 'rev' && item) {
    // 反向卡翻面：大字换回日文词 + 假名（正面问题=中文释义，背面 review-meaning 仍可对照）
    if (flipped) {
      $('review-word').textContent = item.word;
      $('review-phonetic').textContent = item.kana || '';
    } else {
      $('review-word').textContent = item.meaning || senseLines(item).split('\n')[0] || '（此卡缺中文释义，翻面查看）';
      $('review-phonetic').textContent = '';
    }
  } else if (cloze) {
    if (flipped) {
      $('review-word').textContent = item.word;
      $('review-phonetic').textContent = item.kana || '';
    } else {
      // 翻回正面：恢复挖空原句，假名继续藏
      $('review-word').innerHTML = ctxClozeHtml(item);
      $('review-phonetic').textContent = '';
    }
  }
  $('review-back').classList.toggle('hidden', !flipped);
  $('grade').classList.toggle('hidden', !flipped);
  $('btn-flip').classList.toggle('hidden', flipped);
  // 会剧透答案的方向（rev / ctx 有原句）翻面后才露出朗读/慢速按钮与音调图
  const hideSpeakAfter = frontSpoilsAnswer(revDir, item) && revDir !== 'audio' && !flipped;
  $('btn-review-speak').classList.toggle('hidden', hideSpeakAfter);
  if ($('btn-review-slow')) $('btn-review-slow').classList.toggle('hidden', hideSpeakAfter);
  if (frontSpoilsAnswer(revDir, item) && $('review-pitch').innerHTML) {
    $('review-pitch').classList.toggle('hidden', !flipped);
  }
  card.classList.remove('rv-flip-out');
  card.classList.add('rv-flip-in');
  setTimeout(() => card.classList.remove('rv-flip-in'), 260);
  renderUndoBtn(); // 1.5.2：翻面态随 flipped 同步撤销按钮可见性（栈非空才亮）
}

async function gradeReview(grade) {
  const item = reviewQueue[reviewIndex];
  if (!item) return;
  if (reviewStats && grade === 'again') {
    reviewStats.again += 1;
    // 1.6.2：收集本轮「忘了」的词 id——小结页「↻ 重刷本轮忘了的词（N）」重建会话用
    if (!againIds.includes(item.id)) againIds.push(item.id);
  }
  const res = await msg({ type: 'REVIEW_GRADE', id: item.id, grade });
  if (!res || !res.ok) {
    toast('⚠️ 连接后台失败，本次评分未保存'); // 1.4.8：评分失败不再静默
    return;
  }
  // 1.5.2 撤销评分：把 { id, prev, grade } 压栈（上限 20，FIFO 淘汰最旧）。
  // prev = SW applyReview 前的评前快照，整体替换用；SW 未返回 prev（旧版本）时该卡不可撤销。
  if (res.prev) {
    undoStack.push({ id: item.id, prev: res.prev, grade: grade });
    if (undoStack.length > 20) undoStack.shift();
  }
  // 1.6.0 协议瘦身：REVIEW_GRADE 响应不再整包回传 list（万级词本时评分消息 MB→KB）——
  // 按 id 在本地词表找到该项用 res.item 整体替换（找不到就忽略）；全量对齐由
  // storage.onChanged 的 200ms 防抖 refresh 兜底。renderHero/renderStats 的 due 数字
  // 依赖替换后的 list 重算，保持「先替换、后 renderHero」的顺序。
  const gi = list.findIndex((x) => x.id === item.id);
  if (gi >= 0 && res.item) list[gi] = res.item;
  renderHero();
  if (grade === 'again') {
    // 场景记忆 + v2.0 本轮内重学：停在当前卡结合例句再记一遍，推进后 3-4 张后自动重现
    pendingNext = true;
    pendingRelearnItem = item;
    flipped = true;
    $('review-card').classList.add('again-flash');
    const willRelearn = (relearnCounts.get(item.id) || 0) < 2;
    $('review-tag').textContent = willRelearn
      ? `忘了 · 稍后本轮重现 · 结合卡片再记一遍「${item.word}」`
      : `忘了 · 结合卡片再记一遍「${item.word}」`;
    $('grade').classList.add('hidden');
    $('review-back').classList.remove('hidden');
    const firstEx = document.querySelector('#review-back .rv-ex');
    if (firstEx) {
      firstEx.classList.add('hl');
    } else if (!$('rv-senses').querySelector('.rv-noex')) {
      $('rv-senses').insertAdjacentHTML('afterbegin', `<p class="rv-noex">暂无例句，先用释义记一遍</p>`);
    }
    $('btn-flip').classList.remove('hidden');
    $('btn-flip').textContent = '下一个（空格 / Enter）';
    renderUndoBtn(); // 1.5.2：again 停留态 flipped=true，可撤销刚才的评分
    return;
  }
  reviewIndex += 1;
  showReviewCard(); // 内部已同步撤销按钮可见性
}

// 1.5.2 撤销按钮可见性：复习视图 + 翻面态（含 again 停留态）+ 栈非空才亮。
// 挂在 showReviewCard / flipReview / gradeReview / undoGrade 的状态变更点同步。
function renderUndoBtn() {
  const btn = $('btn-undo-grade');
  if (!btn) return;
  btn.classList.toggle('hidden', !(viewNow === 'review' && flipped && undoStack.length > 0));
  btn.disabled = undoStack.length === 0;
}

// 1.5.2/v2.0 撤销上一次评分：本地回滚 + 发送 REVIEW_UNDO 写回 SW 分桶（防止 300ms 镜像回刷覆盖）
function undoGrade() {
  if (viewNow !== 'review' || !undoStack.length) return;
  if ($('review-card').classList.contains('rv-flip-out')) return;
  const entry = undoStack.pop();
  lastUndoAt = Date.now();
  const li = list.findIndex(function (x) { return x.id === entry.id; });
  if (li >= 0) list[li] = entry.prev;
  const qi = reviewQueue.findIndex(function (x) { return x.id === entry.id; });
  if (qi >= 0) reviewQueue[qi] = entry.prev;
  if (reviewStats && entry.grade === 'again') {
    reviewStats.again = Math.max(0, reviewStats.again - 1);
    const ai = againIds.indexOf(entry.id);
    if (ai >= 0) againIds.splice(ai, 1);
  }
  pendingNext = false;
  pendingRelearnItem = null;
  // v2.0 同步回滚 SW 侧 FSRS 状态（SW 缺席时静默降级为本地回滚）
  msg({ type: 'REVIEW_UNDO', id: entry.id, prev: entry.prev }).catch(() => {});
  const cur = reviewQueue[reviewIndex];
  if (cur && cur.id === entry.id) {
    showReviewCard();
    flipReview();
  } else if (reviewIndex > 0) {
    reviewIndex -= 1;
    showReviewCard();
  } else {
    showReviewCard();
  }
}

// v2.0 复习中一键标已掌握（M 键 / ✓ 按钮）：立即毕业并跳至下一张
async function masterCurrentReviewCard() {
  if (viewNow !== 'review') return;
  const item = reviewQueue[reviewIndex];
  if (!item) return;
  const r = await msg({ type: 'WORD_MASTER', id: item.id });
  if (r && r.ok) {
    const gi = list.findIndex((x) => x.id === item.id);
    if (gi >= 0 && r.item) list[gi] = r.item;
    pendingNext = false;
    pendingRelearnItem = null;
    toast(`✓ 已标记掌握「${escapeHtml(item.word)}」`);
    reviewIndex += 1;
    showReviewCard();
  }
}

function exitReview() {
  setView('home');
  // 1.4.8：退出复习时清空会话状态（防止残留队列被 Enter/空格误评分），并重建列表
  reviewQueue = [];
  reviewIndex = 0;
  flipped = false;
  pendingNext = false;
  pendingRelearnItem = null;
  relearnCounts = new Map();
  reviewStats = null;
  undoStack = []; // 1.5.2：撤销栈随会话结束清空
  againIds = [];  // 1.6.2：「忘了」清单随会话结束清空
  refresh();
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/'/g, '&#39;');
}

// —— 1.4.8 五秒可撤销删除（1.6.2 从 .d-del 行内点击抽出，供点击与键盘 d 键共用）——
// 先收起行、toast 提示，5 秒后真正 DELETE_WORD；toast「撤销」取消本次删除。
// 键盘路径（光标正停在删除行上）顺带把光标挪到下一可见行（末行则退上一行），
// 连续 j/d 连删不中断；点击路径 cursorId 不在该行，此分支自然跳过
function beginDeferredDelete(id) {
  const item = list.find((x) => x.id === id);
  if (!item) return;
  closeExpanded(id);
  toast(`已删除「${escapeHtml(item.word)}」`, {
    label: '撤销',
    onClick: () => { pendingDelete = null; refresh(); },
  });
  pendingDelete = { id: item.id, timer: setTimeout(() => {
    const gone = pendingDelete && pendingDelete.id === item.id;
    pendingDelete = null;
    if (gone) removeWord(item.id).then(() => refresh());
  }, 5000) };
  if (cursorId === id) {
    const ids = listRowIds();
    const i = ids.indexOf(id);
    if (i >= 0) {
      cursorId = ids[i + 1] || ids[i - 1] || null;
      applyCursor();
    }
  }
}

// —— 列表交互（事件委托）：反查收藏 / 分组折叠 / 行展开 / 删除 / 收起 ——
$('list').addEventListener('click', (ev) => {
  const saveHist = ev.target.closest('[data-save-hist]');
  if (saveHist) {
    ev.stopPropagation();
    const h = histList[Number(saveHist.dataset.saveHist)];
    if (h) {
      saveHist.textContent = '已加入';
      saveHist.disabled = true;
      msg({
        type: 'SAVE_WORD',
        entry: { word: h.w, kana: h.k || '', pos: '', meaning: h.m || '', senses: [], type: 'word' },
      }).then(() => refresh());
    }
    return;
  }
  const histRow = ev.target.closest('.hist-row');
  if (histRow) {
    // 点历史词 = 填入搜索框重查（触发正向搜索）
    $('search').value = histRow.dataset.hist || '';
    $('search').dispatchEvent(new Event('input'));
    return;
  }
  const saveFw = ev.target.closest('[data-save-fw]');
  if (saveFw) {
    ev.stopPropagation();
    const r = fwList[Number(saveFw.dataset.saveFw)];
    if (r) {
      msg({
        type: 'SAVE_WORD',
        entry: { word: r.word, kana: r.kana || '', pos: r.pos || '', meaning: r.meaning || '', senses: [], type: 'word' },
      }).then(() => refresh());
    }
    return;
  }
  const saveRev = ev.target.closest('[data-save-rev]');
  if (saveRev) {
    ev.stopPropagation();
    saveReverse(Number(saveRev.dataset.saveRev));
    return;
  }
  const head = ev.target.closest('.grp-head:not(.rev-head)');
  if (head) {
    const g = head.dataset.g;
    // 1.6.2：点标题文字 = 只看该组（搜索框填入组标题作 query）；query 已是该组标题时再点
    // 即还原全部。点标题以外的头部区域（箭头/计数）仍是折叠/展开，原行为不变。
    if (ev.target.closest('.grp-title')) {
      if (query === g) {
        query = '';
        $('search').value = '';
        renderList();
      } else {
        focusGroup(g);
      }
      return;
    }
    if (collapsedGroups.has(g)) collapsedGroups.delete(g);
    else collapsedGroups.add(g);
    renderList();
    return;
  }
  const master = ev.target.closest('[data-master]');
  if (master) {
    ev.stopPropagation();
    msg({ type: 'WORD_MASTER', id: master.dataset.master }).then(function (r) {
      if (r && r.ok) {
        master.textContent = '✓ 已掌握';
        master.disabled = true;
        refresh();
      }
    });
    return;
  }
  const resume = ev.target.closest('[data-resume]');
  if (resume) {
    ev.stopPropagation();
    msg({ type: 'WORD_RESUME', id: resume.dataset.resume }).then(function (r) {
      if (r && r.ok) refresh();
    });
    return;
  }
  // 1.5.2 取消已知：从 jpKnown 移除该词（SW 按 normalizeWord 归一，传原词即可命中同一键），
  // 成功后 refresh 重拉词表+known，行内小标与详情按钮随之消失
  const unknow = ev.target.closest('[data-unknow]');
  if (unknow) {
    ev.stopPropagation();
    msg({ type: 'WORD_UNKNOWN', word: unknow.dataset.unknow }).then(function (r) {
      if (r && r.ok) refresh();
    });
    return;
  }
  // 1.6.3 打标：＋标签 / 标签胶囊 ✕ 移除（detailHtml 的标签区，事件委托）
  const tagadd = ev.target.closest('[data-tagadd]');
  if (tagadd) {
    ev.stopPropagation();
    openTagInput(tagadd.dataset.tagadd);
    return;
  }
  const tagx = ev.target.closest('[data-tagx]');
  if (tagx) {
    ev.stopPropagation();
    const holder = ev.target.closest('[data-tags-for]');
    const item = list.find((x) => x.id === (holder ? holder.dataset.tagsFor : null));
    if (item) {
      saveItemTags(item, vocabTags(item).filter((t) => t !== tagx.dataset.tagx));
    }
    return;
  }
  const del = ev.target.closest('.d-del');
  if (del) {
    // 1.4.8 五秒可撤销删除；1.6.2 抽出 beginDeferredDelete 供键盘 d 键共用
    beginDeferredDelete(del.dataset.id);
    return;
  }
  const fold = ev.target.closest('.d-fold');
  if (fold) {
    closeExpanded(fold.dataset.id);
    return;
  }
  // 1.6.4 行详情语法剖析块展开/收起（review-back 内同款按钮走 review-back 委托）
  const syntaxBtn = ev.target.closest('[data-syntax-toggle]');
  if (syntaxBtn) {
    ev.stopPropagation();
    toggleSyntaxBlock(syntaxBtn);
    return;
  }
  // 1.6.4 行内 🎙️ 原声徽标：一键试听（GET_AUDIO_CLIP 优先原声，失败回退 TTS）
  const audioBadge = ev.target.closest('[data-audio-word]');
  if (audioBadge) {
    ev.stopPropagation();
    const w = audioBadge.dataset.audioWord;
    const item = list.find((x) => x.word === w) || { word: w };
    speakWithClip(item, w);
    return;
  }
  const row = ev.target.closest('.row:not(.rev-row)');
  if (row && row.dataset.id) toggleRow(row);
});

// UI 绑定
// 反查/正向双模式防抖（1.3.1/1.3.2）：含日文字符→正向词条搜索；中文→中→日反查。
// 1.4.3：纯拉丁输入按 romaji→假名转换后正向搜索（ohayou→おはよう，中途输入也可前缀匹配）。
// 250ms 防抖，返回时序号已过期则丢弃
let revTimer = null;
let revSeq = 0;
const JA_QUERY_RE = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\u30fc]/;
$('search').addEventListener('input', (e) => {
  query = e.target.value.trim();
  renderList();
  clearTimeout(revTimer);
  revTimer = setTimeout(async () => {
    const seq = ++revSeq;
    let lookupQ = query;
    let dispQ = query;
    if (query && isRomajiQuery(query)) {
      lookupQ = romajiToHira(query);
      dispQ = lookupQ;
    }
    if (query && JA_QUERY_RE.test(lookupQ)) {
      const res = await msg({ type: 'FORWARD_LOOKUP', query: lookupQ });
      if (seq !== revSeq) return;
      fwList = (res && res.list) || [];
      fwDispQ = dispQ;
      revList = [];
    } else {
      fwList = [];
      await reverseLookup(query);
      if (seq !== revSeq) return;
    }
    renderList();
  }, 250);
});

// v2.0 修复：仅限定 .filters .chip，不再误清复习方向/语法库/统计/台词本等其他视图的 .chip.active
document.querySelectorAll('.filters .chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!btn.dataset.filter) return;
    document.querySelectorAll('.filters .chip').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    filter = btn.dataset.filter;
    renderList();
    updateNavTabBadges();
  });
});

// v2.0 三标签主导航（学习 / 词本 / 工具）与今日队列快捷模式切换
document.querySelectorAll('.sp-nav-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    setSpTab(btn.dataset.spTab || 'study');
  });
});
document.querySelectorAll('.hero-qpill').forEach((btn) => {
  btn.addEventListener('click', () => {
    heroQMode = btn.dataset.qmode || 'today';
    renderHero();
  });
});
if ($('btn-hero-practice')) {
  $('btn-hero-practice').addEventListener('click', () => {
    const pBtn = $('btn-practice');
    if (pBtn && typeof pBtn.click === 'function') pBtn.click();
  });
}
if ($('btn-tool-local-media')) {
  $('btn-tool-local-media').addEventListener('click', () => openLocalMediaPlayer());
}

// —— 1.6.3 标签栏交互（事件委托）：点胶囊切换筛选；🎯/✏ 仅刷此标签（复习/练习）——
$('tagbar').addEventListener('click', (ev) => {
  const go = ev.target.closest('[data-taggo]');
  if (go) {
    ev.stopPropagation();
    if (go.dataset.taggo === 'review') startTagStudy();
    else window.dispatchEvent(new CustomEvent('jp:practice-tag', { detail: { tag: activeTag } }));
    return;
  }
  const pill = ev.target.closest('[data-tag]');
  if (!pill) return;
  const t = pill.dataset.tag || null;
  activeTag = (t && t !== activeTag) ? t : null; // 再点同标签/全部 → 取消筛选
  renderTagBar();
  renderList();
});

$('btn-review').addEventListener('click', startReview);
$('btn-wrong-drill').addEventListener('click', startWrongDrill);
$('btn-exit-review').addEventListener('click', exitReview);
$('btn-flip').addEventListener('click', flipReview);
$('review-card').addEventListener('click', (e) => {
  // 点击背面交互控件（链接/按钮/折叠详情/跟读画布/输入框）不触发卡面翻回
  if (e && e.target && typeof e.target.closest === 'function' &&
      e.target.closest('a, button, summary, input, label, canvas, .rv-more-details, .rv-tags')) return;
  flipReview();
});
$('btn-undo-grade').addEventListener('click', undoGrade); // 1.5.2：撤销上一次评分（与 Ctrl/Cmd+Z 同入口）
document.querySelectorAll('[data-grade]').forEach((btn) => {
  btn.addEventListener('click', () => gradeReview(btn.dataset.grade));
});

// —— 复习卡朗读（1.4.8 / v2.0）：支持 slow 0.75x 与 kana 提示，走共享 TTS 模块（自动衔接 SW SPEAK_TTS）——
const jaSpeaker = createJaSpeaker();
function speakJa(text, opts) {
  if (!text) return;
  if (opts && (opts.slow || opts.rate || opts.kana)) {
    jaSpeaker.speak(text, opts);
  } else {
    jaSpeaker.speak(text);
  }
}

// ===== 1.6.4 多媒体原声复习卡（Round14 分工C）=====
// 数据链路：词条携带 audioClipId（SW 端 SAVE_AUDIO_CLIP 绑定，冻结协议 §2.2）→
// 侧栏 GET_AUDIO_CLIP 取 DataURL → new Audio 播放真人视频原声；未命中/播放失败
// 无缝回退 speakJa 合成语音，绝不静音卡死。DataURL 会话内缓存（LRU 100 条）。
const clipUrlCache = new Map();

// 有无原声切片（audioClipId 或旧数据 audioMeta 任一即视为有）
function hasAudioClip(x) {
  return !!(x && (x.audioClipId || x.audioMeta));
}

async function fetchClipUrl(item) {
  const key = (item && item.audioClipId) || (item && item.word) || '';
  if (!key) return null;
  if (clipUrlCache.has(key)) return clipUrlCache.get(key);
  const res = await msg({ type: 'GET_AUDIO_CLIP', clipId: item.audioClipId || undefined, word: item.word });
  const url = res && res.ok && res.dataUrl ? res.dataUrl : null;
  clipUrlCache.set(key, url);
  if (clipUrlCache.size > 100) {
    const oldest = clipUrlCache.keys().next().value;
    if (oldest !== undefined) clipUrlCache.delete(oldest);
  }
  return url;
}

// DataURL 播放：resolve=true 正常播完；支持 opts.slow（0.75x 慢速回放）；失败 reject（调用方回退 TTS）
function playAudioDataUrl(url, opts) {
  return new Promise((resolve, reject) => {
    try {
      const a = new Audio(url);
      if (opts && opts.slow) a.playbackRate = 0.75;
      else if (opts && Number(opts.rate) > 0) a.playbackRate = Number(opts.rate);
      a.onended = () => resolve(true);
      a.onerror = () => reject(new Error('AUDIO_PLAY_FAIL'));
      const p = a.play();
      if (p && typeof p.catch === 'function') p.catch(reject);
    } catch (e) {
      reject(e);
    }
  });
}

// 原声优先播放入口：有切片先试原声，失败/无切片回退 TTS（支持 slow 0.75x 与 kana 读音提示）。
// 返回 'clip' | 'tts'（测试与日志用，调用方无需处理）。
async function speakWithClip(item, fallbackText, opts) {
  if (hasAudioClip(item)) {
    const url = await fetchClipUrl(item);
    if (url) {
      try {
        await playAudioDataUrl(url, opts);
        return 'clip';
      } catch (_) { /* 落回 TTS */ }
    }
  }
  const mergedOpts = Object.assign({}, opts || {}, { kana: (opts && opts.kana) || (item && item.kana) || '' });
  speakJa(fallbackText || (item && item.word) || '', mergedOpts);
  return 'tts';
}

// ===== 1.6.4 复习卡 / 行详情「🌿 原句语法剖析」（Round14 分工C）=====
// dissectJapaneseSentence（lib/study.js 纯函数）→ 从句角色色块 + 格助词标记 + 主干一行
const CLAUSE_ROLE_META = {
  main: { lab: '主句骨架', cls: 'rv-cl-main' },
  relative: { lab: '连体修饰', cls: 'rv-cl-rel' },
  conditional: { lab: '条件从句', cls: 'rv-cl-cond' },
  causal: { lab: '原因从句', cls: 'rv-cl-cau' },
  concessive: { lab: '逆接让步', cls: 'rv-cl-conc' },
  temporal: { lab: '时间/伴随', cls: 'rv-cl-temp' },
  quotative: { lab: '引用从句', cls: 'rv-cl-quot' },
  coordinate: { lab: '并列连接', cls: 'rv-cl-coord' },
};
const CASE_ROLE_LABEL = {
  topic: '主题', subject: '主语', object: '宾语', indirect: '对象',
  means: '手段/场所', time_place: '起止', modifier: '定语',
};
const COMPLEXITY_LABEL = { simple: '简单句', compound: '并列句', complex: '主从复合句' };

function syntaxBlockHtml(sentence) {
  const s = String(sentence || '');
  if (!s) return '';
  const d = dissectJapaneseSentence(s);
  if (!d || !d.clauses || !d.clauses.length) return '';
  const clauses = d.clauses.map((c) => {
    const meta = CLAUSE_ROLE_META[c.role] || { lab: c.roleLabel || c.role, cls: 'rv-cl-main' };
    // 1.6.5：显式助词 + 省略格推断统一走 formatSyntaxBadgeList（冻结协议 §2.3）；
    // 旧数据无 particles 时回退 caseRoles 投影
    const particleItems = (c.particles && c.particles.length) ? c.particles
      : (c.caseRoles || []).map((r) => ({ surface: r.particle, role: r.role, word: r.surface, omitted: false }));
    const roles = formatSyntaxBadgeList({ particles: particleItems }).map((b) =>
      b.omitted
        ? `<i class="rv-case ${b.cssClass}" title="口语省略助词智能推断">${escapeHtml(b.text)}</i>`
        : `<i class="rv-case" title="${escapeAttr(b.role)}">${escapeHtml(b.text)}</i>`
    ).join('');
    return `<div class="rv-clause ${meta.cls}">` +
      `<span class="rv-clause-role">${escapeHtml(meta.lab)}${c.marker ? ' · ' + escapeHtml(c.marker) : ''}</span>` +
      `<span class="rv-clause-text">${escapeHtml(c.text)}</span>` +
      (roles ? `<span class="rv-clause-roles">${roles}</span>` : '') +
      `</div>`;
  }).join('');
  const sk = d.skeleton || {};
  const skLine = [
    sk.topic ? '主题 ' + sk.topic : '',
    sk.subject ? '主语 ' + sk.subject : '',
    sk.object ? '宾语 ' + sk.object : '',
    sk.predicate ? '谓语 ' + sk.predicate : '',
  ].filter(Boolean).join(' · ');
  // 1.6.5：句中含省略格推断时追加 💡 标记
  const omittedHint = sk.hasOmittedParticles ? ' · <span class="rv-syntax-omitted-hint" title="主干中含口语省略助词智能推断补全">💡 含口语助词省略推断</span>' : '';
  return `<button class="rv-syntax-btn" data-syntax-toggle="1" title="展开/收起主从句剖析">🌿 语法剖析</button>` +
    `<div class="rv-syntax-body hidden">` +
    `<p class="rv-syntax-meta">${escapeHtml(COMPLEXITY_LABEL[d.complexity] || d.complexity)}${skLine ? ' · 主干：' + escapeHtml(skLine) : ''}${omittedHint}</p>` +
    clauses + `</div>`;
}

// 语法剖析块展开/收起（按钮所在容器的 body 一起一落）
function toggleSyntaxBlock(btn) {
  const wrap = btn.parentElement;
  const body = wrap && wrap.querySelector ? wrap.querySelector('.rv-syntax-body') : null;
  if (body) body.classList.toggle('hidden');
}

// ===== 1.6.7 🎙️ 原声影子跟读（Shadowing，Round17 分工C，冻结协议 §1 契约3）=====
// 复习卡背面：原声参考波形 vs 用户跟读波形双波形比对（study.js compareShadowingWaveforms）。
// 麦克风链路：getUserMedia + AudioContext ScriptProcessor 采集 PCM；无权限/无 API/Headless
// 环境自动降级为「基于原声包络微扰的合成跟读波形」（离线 E2E 与自动化测试 100% 稳定可测）。
const SHADOW_SAMPLE_RATE = 16000;
const shadowState = {
  recording: false, mode: '', item: null,
  refSamples: null, userSamples: null, result: null,
  stream: null, audioCtx: null, processor: null, chunks: [],
  // v1.6.8：AudioWorklet 现代采集引擎（createShadowingAudioCapture 三级降级控制器）
  capture: null, engineMode: '',
};

// v1.6.8 引擎徽标文案映射：audioworklet → AudioWorklet / scriptprocessor → ScriptProcessor /
// synthetic → Synthetic（#shadowing-engine-mode，engine-* 配色类）
const SHADOW_ENGINE_LABEL = {
  audioworklet: 'AudioWorklet',
  scriptprocessor: 'ScriptProcessor',
  synthetic: 'Synthetic',
};

function renderShadowingEngineMode(mode) {
  const badge = $('shadowing-engine-mode');
  if (!badge) return;
  const key = String(mode || '').toLowerCase();
  const label = SHADOW_ENGINE_LABEL[key] || '';
  shadowState.engineMode = key;
  if (!label) {
    badge.textContent = '';
    badge.classList.add('hidden');
    badge.className = 'shadowing-engine-mode hidden';
    return;
  }
  badge.textContent = '⚙ ' + label;
  badge.className = 'shadowing-engine-mode engine-' +
    (key === 'audioworklet' ? 'worklet' : key === 'scriptprocessor' ? 'script' : 'synth');
  badge.classList.remove('hidden');
}

// 合成参考波形：AM 调制正弦（1.8Hz 包络起伏 × 300Hz 载波），确定性输出、零外部依赖
function shadowSynthRefSamples() {
  const n = SHADOW_SAMPLE_RATE; // 1s
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SHADOW_SAMPLE_RATE;
    const env = 0.55 + 0.45 * Math.sin(2 * Math.PI * 1.8 * t);
    out[i] = Math.sin(2 * Math.PI * 300 * t) * 0.6 * Math.max(0.15, env);
  }
  return out;
}

// 降级合成跟读波形：原声包络微扰（±6% 慢扰动 + 微噪声），与原声高度相近 → S 级演示
function shadowSynthUserFromRef(ref) {
  if (!ref || !ref.length) return shadowSynthRefSamples();
  const out = new Float32Array(ref.length);
  for (let i = 0; i < ref.length; i++) {
    out[i] = ref[i] * (1 + 0.06 * Math.sin(i / 260)) + 0.004 * Math.sin(i / 17);
  }
  return out;
}

// 参考波形解析：词条带 audioClipId 时取切片 PCM（decodeAudioData 单声道混缩，12s 上限），
// 失败/缺席/无 AudioContext 一律回退合成参考（跟读链路绝不中断、绝不报错）
async function shadowResolveRefSamples(item) {
  try {
    if (item && item.audioClipId) {
      const r = await msg({ type: 'GET_AUDIO_CLIP', clipId: item.audioClipId, word: item.word || '' });
      const url = r && r.dataUrl;
      if (url && typeof url === 'string' && url.startsWith('data:audio')) {
        const AC = typeof AudioContext !== 'undefined' ? AudioContext
          : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
        if (AC) {
          const res = await fetch(url);
          const buf = await res.arrayBuffer();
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
          return mono.slice(0, Math.min(mono.length, SHADOW_SAMPLE_RATE * 12));
        }
      }
    }
  } catch (_) { /* 回退合成参考 */ }
  return shadowSynthRefSamples();
}

// Float32 PCM → 16-bit 单声道 WAV DataURL（回放跟读录音用，零依赖最小编码器）
function shadowPcmToWavDataUrl(samples, rate) {
  const n = samples ? samples.length : 0;
  const bytes = 44 + n * 2;
  const buf = new ArrayBuffer(bytes);
  const dv = new DataView(buf);
  const wstr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); dv.setUint32(4, bytes - 8, true); wstr(8, 'WAVE');
  wstr(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  wstr(36, 'data'); dv.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, samples[i] || 0));
    dv.setInt16(44 + i * 2, v < 0 ? v * 32768 : v * 32767, true);
  }
  let bin = '';
  const u8 = new Uint8Array(buf);
  const CH = 8192;
  for (let i = 0; i < u8.length; i += CH) {
    bin += String.fromCharCode.apply(null, u8.subarray(i, Math.min(u8.length, i + CH)));
  }
  return 'data:audio/wav;base64,' + btoa(bin);
}

// 双波形 Canvas 绘制：上半区原声参考（翠绿 #10b981）、下半区用户跟读（靛蓝 #6366f1）
function renderShadowingComparison(canvas, refEnv, userEnv, result) {
  if (!canvas || typeof canvas.getContext !== 'function') return false;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  const W = canvas.width || 320;
  const H = canvas.height || 72;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(99, 102, 241, 0.06)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(139, 139, 150, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
  const drawEnv = (env, top, color) => {
    if (!env || !env.length) return;
    const mid = top ? H * 0.25 : H * 0.75;
    const amp = H * 0.22;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const step = W / env.length;
    for (let i = 0; i < env.length; i++) {
      const x = i * step + step / 2;
      const y = mid - env[i] * amp;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };
  drawEnv(refEnv, true, '#10b981');
  drawEnv(userEnv, false, '#6366f1');
  ctx.fillStyle = '#8b8b96';
  ctx.font = '10px sans-serif';
  ctx.fillText('原声', 4, 10);
  ctx.fillText('跟读', 4, H - 4);
  return true;
}

// 评级徽章 + 反馈文案点亮（S/A/B/C 四级配色）
function renderShadowingScore(result) {
  const badge = $('shadowing-score-badge');
  const fb = $('shadowing-feedback');
  if (!badge) return;
  badge.textContent = result.grade + ' · ' + result.score + '分';
  badge.className = 'shadowing-score-badge shadowing-grade-' + String(result.grade).toLowerCase();
  badge.classList.remove('hidden');
  if (fb) fb.textContent = result.feedback || '';
}

// 换卡重置：录音态/波形/评分/反馈全清（showReviewCard 每卡调用）
function resetShadowingPanel(item) {
  // v1.6.8：AudioWorklet 采集控制器先停（内部负责轨道/上下文/定时器清理），再清旧 mic 链路残迹
  if (shadowState.capture) {
    try { shadowState.capture.stop(); } catch (_) {}
    shadowState.capture = null;
  }
  if (shadowState.mode === 'mic') {
    try { if (shadowState.processor) shadowState.processor.onaudioprocess = null; } catch (_) {}
    try { if (shadowState.stream) shadowState.stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
    try { if (shadowState.audioCtx) shadowState.audioCtx.close(); } catch (_) {}
  }
  shadowState.recording = false;
  shadowState.mode = '';
  shadowState.item = item || null;
  shadowState.refSamples = null;
  shadowState.userSamples = null;
  shadowState.result = null;
  shadowState.chunks = [];
  shadowState.stream = null;
  shadowState.audioCtx = null;
  shadowState.processor = null;
  shadowState.engineMode = '';
  const panel = $('shadowing-panel');
  if (panel) panel.classList.remove('hidden');
  const rec = $('btn-shadowing-record');
  if (rec) rec.textContent = '🎙️ 开始跟读';
  const badge = $('shadowing-score-badge');
  if (badge) {
    badge.classList.add('hidden');
    badge.textContent = '—';
    badge.className = 'shadowing-score-badge';
  }
  renderShadowingEngineMode('');
  const fb = $('shadowing-feedback');
  if (fb) fb.textContent = '';
  const cv = $('shadowing-canvas');
  if (cv && typeof cv.getContext === 'function') {
    const ctx = cv.getContext('2d');
    if (ctx && ctx.clearRect) ctx.clearRect(0, 0, cv.width || 320, cv.height || 72);
  }
}

async function shadowStartRecording() {
  const item = reviewQueue[reviewIndex] || null;
  if (!item) { toast('先进入一张复习卡再开始跟读'); return; }
  shadowState.item = item;
  shadowState.refSamples = await shadowResolveRefSamples(item);
  shadowState.userSamples = null;
  shadowState.result = null;
  shadowState.chunks = [];
  shadowState.mode = '';
  // v1.6.8 现代采集引擎（createShadowingAudioCapture 三级无感降级）：
  //   audioworklet（音频线程零丢帧）→ scriptprocessor（废弃接口兜底）→ synthetic（合成演示）；
  // options 注入真实全局（AudioContext 等），capture 内部 try/catch 保证任何环境不抛未捕获异常
  const capture = createShadowingAudioCapture({
    sampleRate: SHADOW_SAMPLE_RATE,
    referenceSamples: shadowState.refSamples || undefined,
  });
  let capMode = 'synthetic';
  try { capMode = await capture.start() || 'synthetic'; } catch (_) { capMode = 'synthetic'; }
  shadowState.capture = capture;
  renderShadowingEngineMode(capMode);
  // 既有口径兼容：真实麦克风两级链路记 'mic'（resetShadowingPanel 清理分支），合成记 'synth'
  shadowState.mode = capMode === 'synthetic' ? 'synth' : 'mic';
  shadowState.recording = true;
  const btn = $('btn-shadowing-record');
  if (btn) btn.textContent = '⏹ 结束比对';
  toast(capMode === 'synthetic'
    ? '🎙️ 录音不可用，已进入演示模式：再次点击生成合成跟读并比对'
    : '🎙️ 正在录制跟读（' + (SHADOW_ENGINE_LABEL[capMode] || capMode) + '）…再次点击结束并比对');
}

// v1.6.8 跟读评分写回闭环（记忆 → SW 持久化 → localStorage 兜底 → 徽标/仪表盘即时刷新）：
// 1) 更新当前卡内存对象 shadowingScore/shadowingGrade/bestShadowingScore/bestShadowingGrade/
//    shadowingAttempts/shadowingTimestamp；2) RECORD_SHADOWING_RESULT 出站（SW 16 桶权威写回，
//    wordKey=词面，SW 侧保高合并）；3) localStorage jpShadowingHistoryFallback 离线兜底；
// 4) 卡面历史徽标 + 🎙️ 发音跟读达成率仪表盘即时重渲染。SW 缺席（纯离线/单测）绝不抛错。
async function shadowPersistResult(item, result) {
  if (!item || !result) return;
  const score = Math.max(0, Math.min(100, Math.round(Number(result.score) || 0)));
  const grade = String(result.grade || 'C').toUpperCase();
  const prevBest = Math.max(Number(item.bestShadowingScore) || 0, Number(item.shadowingScore) || 0);
  const best = Math.max(prevBest, score);
  item.shadowingScore = score;
  item.shadowingGrade = grade;
  item.bestShadowingScore = best;
  item.bestShadowingGrade = best === score
    ? grade
    : String(item.bestShadowingGrade || item.shadowingGrade || 'C').toUpperCase();
  item.shadowingAttempts = (Number(item.shadowingAttempts) || 0) + 1;
  item.shadowingTimestamp = Date.now();
  try {
    await msg({ type: 'RECORD_SHADOWING_RESULT', wordKey: String(item.word || '').trim(), word: item.word, score, grade, timestamp: item.shadowingTimestamp });
  } catch (_) {}
  try {
    const KEY = 'jpShadowingHistoryFallback';
    let hist = {};
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
      if (raw) hist = JSON.parse(raw) || {};
    } catch (_) { hist = {}; }
    const key = String(item.word || item.id || '');
    const prev = hist && typeof hist === 'object' ? hist[key] : null;
    hist[key] = {
      word: item.word,
      score, grade,
      bestShadowingScore: best,
      bestShadowingGrade: item.bestShadowingGrade,
      attempts: (prev && Number(prev.attempts) || 0) + 1,
      timestamp: item.shadowingTimestamp,
    };
    if (typeof localStorage !== 'undefined' && localStorage.setItem) {
      localStorage.setItem(KEY, JSON.stringify(hist));
    }
  } catch (_) {}
  renderCardShadowingHistory(item); // 卡面正面历史徽标即时点亮
  renderShadowingMasteryCard();     // 🎙️ 发音跟读达成率仪表盘即时刷新
}

async function shadowStopAndCompare() {
  const item = shadowState.item;
  const ref = shadowState.refSamples;
  if (!item || !ref || !ref.length) return;
  if (shadowState.capture) {
    // v1.6.8：采集控制器统一收尾（停轨道/关上下文/清定时器）并取回跟读 PCM
    let recorded = null;
    try { recorded = shadowState.capture.stop(); } catch (_) { recorded = null; }
    shadowState.capture = null;
    shadowState.userSamples = (recorded && recorded.length) ? recorded : shadowSynthUserFromRef(ref);
  } else if (shadowState.mode === 'mic') {
    try { if (shadowState.processor) shadowState.processor.onaudioprocess = null; } catch (_) {}
    try { if (shadowState.stream) shadowState.stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
    try { if (shadowState.audioCtx) shadowState.audioCtx.close(); } catch (_) {}
    const total = shadowState.chunks.reduce((a, c) => a + (c ? c.length : 0), 0);
    const merged = new Float32Array(total);
    let off = 0;
    for (const c of shadowState.chunks) { merged.set(c, off); off += c.length; }
    shadowState.userSamples = total ? merged : shadowSynthUserFromRef(ref);
    shadowState.stream = null; shadowState.audioCtx = null; shadowState.processor = null; shadowState.chunks = [];
  } else {
    shadowState.userSamples = shadowSynthUserFromRef(ref);
  }
  const result = compareShadowingWaveforms(ref, shadowState.userSamples, 48);
  shadowState.result = result;
  renderShadowingComparison($('shadowing-canvas'), result.refEnvelope, result.userEnvelope, result);
  renderShadowingScore(result);
  shadowState.recording = false;
  const btn = $('btn-shadowing-record');
  if (btn) btn.textContent = '🎙️ 开始跟读';
  await shadowPersistResult(item, result); // v1.6.8：评分写回闭环（SW + localStorage + 徽标/仪表盘）
}

// 全链路入口（E2E / 无麦克风降级一键直达）：解析参考（切片或合成）→ 合成跟读 → 比对 → 绘制
async function runShadowing() {
  const item = reviewQueue[reviewIndex] || null;
  if (!item) return null;
  shadowState.item = item;
  shadowState.refSamples = await shadowResolveRefSamples(item);
  shadowState.userSamples = shadowSynthUserFromRef(shadowState.refSamples);
  shadowState.result = compareShadowingWaveforms(shadowState.refSamples, shadowState.userSamples, 48);
  renderShadowingComparison($('shadowing-canvas'), shadowState.result.refEnvelope, shadowState.result.userEnvelope, shadowState.result);
  renderShadowingScore(shadowState.result);
  renderShadowingEngineMode('synthetic'); // v1.6.8：直连演示路径同样点亮引擎徽标（Synthetic）
  await shadowPersistResult(item, shadowState.result); // v1.6.8：评分写回闭环（SW + localStorage + 徽标/仪表盘）
  return shadowState.result;
}

// v1.6.8 「🎙️ 发音跟读达成率」统计卡片（#shadowing-mastery-card，学习统计视图内）：
// computeShadowingMasteryStats 契约渲染覆盖率/平均最高分/S·A·B·C·未练分布条；空词本出空态。
function renderShadowingMasteryCard() {
  const card = $('shadowing-mastery-card');
  if (!card) return;
  const stats = computeShadowingMasteryStats(Array.isArray(list) ? list : []);
  const dist = stats.gradeDistribution || {};
  if (!stats.totalCards) {
    card.innerHTML = '<p class="shadowing-mastery-empty">🎙️ 生词本还没有词条：收藏后跟读练习即可点亮达成率仪表盘</p>';
    return;
  }
  const rows = ['S', 'A', 'B', 'C'].map((g) => {
    const n = Number(dist[g]) || 0;
    const pct = stats.totalCards ? Math.round((n / stats.totalCards) * 100) : 0;
    return '<div class="shadowing-grade-row">' +
      '<span class="shadowing-grade-key">' + g + ' 级</span>' +
      '<span class="shadowing-grade-bar"><i class="shadowing-bar-' + g.toLowerCase() + '" style="width:' + pct + '%"></i></span>' +
      '<span class="shadowing-grade-n">' + n + ' 词</span></div>';
  }).join('');
  const unpracticed = Number(dist.unpracticed) || 0;
  const unpracticedRow = '<div class="shadowing-grade-row">' +
    '<span class="shadowing-grade-key">未跟读</span>' +
    '<span class="shadowing-grade-bar"><i class="shadowing-bar-c" style="width:' +
    (stats.totalCards ? Math.round((unpracticed / stats.totalCards) * 100) : 0) + '%;background:#c9c9d6"></i></span>' +
    '<span class="shadowing-grade-n">' + unpracticed + ' 词</span></div>';
  card.innerHTML =
    '<div class="shadowing-mastery-head">' +
      '<span class="shadowing-mastery-title">🎙️ 发音跟读达成率</span>' +
      '<span class="shadowing-mastery-metric">覆盖 <b>' + stats.coverageRate + '%</b>（' +
        stats.practicedCards + '/' + stats.totalCards + '）</span>' +
      '<span class="shadowing-mastery-metric">平均最高分 <b>' + stats.avgBestScore + '</b></span>' +
    '</div>' + rows + unpracticedRow;
}

// v1.6.8 侧栏长难句三层主从从句树（#sentence-clause-tree）：buildSentenceClauseTree 契约渲染
// .clause-tree-node 嵌套胶囊；单句/无原句隐藏。经 __JP_SIDEPANEL_SHADOWING__.renderClauseTree
// 暴露供 E2E 与单测直调。
// v1.7.3（Round23 分工C）：渲染成功（≥2 从句）时同步显隐 #syntax-export-svg-btn 并缓存
// 最近一次树上下文（lastClauseTreeCtx），供「🖼️ 导出矢量 SVG」一键导出当前语法卡片。
let lastClauseTreeCtx = { sentence: '', tree: null };
function renderSentenceClauseTree(sentence) {
  const el = $('sentence-clause-tree');
  const svgBtn = $('syntax-export-svg-btn'); // v1.7.3：SVG 导出按钮随树显隐
  if (!el) return null;
  const s = String(sentence || '').trim();
  if (!s) {
    el.innerHTML = '';
    el.classList.add('hidden');
    if (svgBtn) svgBtn.classList.add('hidden');
    lastClauseTreeCtx = { sentence: '', tree: null };
    return null;
  }
  let tree = null;
  try { tree = buildSentenceClauseTree(s, []); } catch (_) { tree = null; }
  if (!tree || !tree.root || !Array.isArray(tree.flatClauses) || tree.flatClauses.length < 2) {
    el.innerHTML = '';
    el.classList.add('hidden');
    if (svgBtn) svgBtn.classList.add('hidden');
    lastClauseTreeCtx = { sentence: s, tree: null };
    return tree;
  }
  lastClauseTreeCtx = { sentence: s, tree: tree };
  const parts = [];
  const walk = (node) => {
    if (!node) return;
    const depth = Math.max(0, Math.min(2, node.depth || 0));
    const isMain = node.role === '主句核心';
    const color = {
      '主句核心': '#2563eb', '原因从句': '#b45309', '条件从句': '#0f766e',
      '让步从句': '#9d174d', '转折从句': '#7c2d12', '并列/中顿': '#4d7c0f', '修饰从句': '#6d28d9',
    }[node.role] || '#6b7280';
    let h = '<div class="clause-tree-node clause-tree-depth-' + depth + (isMain ? ' clause-tree-main' : '') + '">' +
      '<span class="clause-role" style="background:' + color + '">' + escapeHtml(String(node.role || '')) + '</span>';
    if (node.particle) h += '<span class="clause-marker">' + escapeHtml(String(node.particle)) + '</span>';
    h += '<span class="clause-text">' + escapeHtml(String(node.text || '')) + '</span>';
    parts.push(h);
    for (const ch of (node.children || [])) walk(ch);
    parts.push('</div>');
  };
  walk(tree.root);
  const subN = Math.max(0, tree.flatClauses.length - 1);
  el.innerHTML = '<p class="clause-tree-head">🌳 主从从句树（' + subN + ' 从句 · 嵌套深度 ' + Number(tree.maxDepth || 0) + '）</p>' + parts.join('');
  el.classList.remove('hidden');
  if (svgBtn) svgBtn.classList.remove('hidden'); // v1.7.3：树在场 → 导出按钮随显
  return tree;
}

// v1.7.3（Round23 分工C）侧栏从句树一键导出自包含纯矢量 SVG 语法卡片（冻结协议 §2.3 Track C
// 契约2）：exportSyntaxTreeSvgMarkup 组装（XML 实体转义 &/</>/"+暗/亮双主题跟随系统外观）
// → downloadText Blob 下载「从句树语法卡片.svg」。无可导出树（空句/单句短句）时 toast 提示
// 并返回 ok:false 空态守卫；返回 { ok, fileName, nodeCount, via, theme } 供单测/E2E 断言。
async function exportClauseTreeSvg(sentence) {
  const argGiven = sentence !== undefined && sentence !== null;
  const s = String(argGiven ? sentence : (lastClauseTreeCtx.tree ? lastClauseTreeCtx.sentence : '')).trim();
  if (!s) {
    toast('还没有可导出的从句树：先复习一张带长难句原句的卡');
    return { ok: false, reason: 'no-tree' };
  }
  let tree = null;
  try { tree = buildSentenceClauseTree(s, []); } catch (_) { tree = null; }
  if (!tree || !Array.isArray(tree.flatClauses) || tree.flatClauses.length < 2) {
    toast('这句话太短，没有从句树可导出');
    return { ok: false, reason: 'too-simple' };
  }
  let darkTheme = false;
  try { darkTheme = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch (_) { darkTheme = false; }
  const res = exportSyntaxTreeSvgMarkup(tree, { title: s, darkTheme: darkTheme });
  if (!res || res.ok !== true || !res.svgMarkup) {
    toast('从句树 SVG 组装失败');
    return { ok: false, reason: 'markup-failed' };
  }
  const fileName = res.fileName || '从句树语法卡片.svg';
  downloadText(fileName, res.svgMarkup, 'image/svg+xml;charset=utf-8');
  toast('🖼️ 从句树 SVG 已导出（' + res.nodeCount + ' 节点）');
  return { ok: true, fileName: fileName, nodeCount: res.nodeCount, via: 'download', theme: darkTheme ? 'dark' : 'light' };
}
// 「🖼️ 导出矢量 SVG」点击 → 优先导出最近渲染的从句树（无参数走 lastClauseTreeCtx 缓存）
$('syntax-export-svg-btn').addEventListener('click', () => { exportClauseTreeSvg().catch(() => {}); });

$('btn-shadowing-record').addEventListener('click', async () => {
  if (shadowState.recording) await shadowStopAndCompare();
  else await shadowStartRecording();
});
$('btn-shadowing-replay').addEventListener('click', () => {
  const samples = shadowState.userSamples;
  if (!samples || !samples.length) {
    toast('还没有跟读录音：先点 🎙️ 开始跟读');
    return;
  }
  try {
    const url = shadowPcmToWavDataUrl(samples, SHADOW_SAMPLE_RATE);
    playAudioDataUrl(url).catch(() => toast('回放失败：浏览器音频通道不可用'));
  } catch (_) {
    toast('回放失败：音频编码不可用');
  }
});

// v1.6.7：影子跟读控制器导出（冻结协议 §5 任务3：renderShadowingComparison 挂载
// globalThis.__JP_SIDEPANEL_SHADOWING__ 供单测与 E2E 直调）
// v1.6.8：扩展 getEngineMode / getMasteryStats / renderClauseTree（Round18 分工C 契约）
globalThis.__JP_SIDEPANEL_SHADOWING__ = {
  renderShadowingComparison,
  runShadowing,
  synthRef: shadowSynthRefSamples,
  synthUserFromRef: shadowSynthUserFromRef,
  state: () => ({
    recording: shadowState.recording,
    mode: shadowState.mode,
    engineMode: shadowState.engineMode,
    score: shadowState.result ? shadowState.result.score : null,
    grade: shadowState.result ? shadowState.result.grade : null,
  }),
  // v1.6.8：当前音频采集引擎模式（'audioworklet' | 'scriptprocessor' | 'synthetic' | ''）
  getEngineMode: () => shadowState.engineMode || (shadowState.capture ? shadowState.capture.getMode() : ''),
  // v1.6.8：跟读掌握率统计快照（computeShadowingMasteryStats 契约直通）
  getMasteryStats: () => computeShadowingMasteryStats(Array.isArray(list) ? list : []),
  // v1.6.8：侧栏长难句从句树渲染（#sentence-clause-tree；返回树对象供断言）
  renderClauseTree: renderSentenceClauseTree,
  // v1.7.3（Round23 分工C）：从句树 SVG 导出钩子 + 最近树上下文快照（单测/E2E 直调）
  exportClauseTreeSvg,
  getClauseTreeCtx: () => ({ sentence: lastClauseTreeCtx.sentence, hasTree: !!lastClauseTreeCtx.tree, hasSvgBtn: !!$('syntax-export-svg-btn') }),
  // v1.6.8： mastery 卡手动重渲（写回/refresh 后即时刷新）
  renderMasteryCard: renderShadowingMasteryCard,
  // v1.6.8：模块词表内指定词的跟读字段快照（只读诊断口，E2E/单测用）
  getWordShadow: (w) => {
    const it = (Array.isArray(list) ? list : []).find((x) => x && String(x.word || '') === String(w || ''));
    return it ? { found: true, s: Number(it.shadowingScore) || 0, b: Number(it.bestShadowingScore) || 0,
      g: String(it.bestShadowingGrade || it.shadowingGrade || ''), a: Number(it.shadowingAttempts) || 0 }
      : { found: false };
  },
};

// ===== 1.6.5 侧栏顶栏「🎧 本地影音舱」快捷入口（Round15 分工C，冻结协议 §4.3）=====
// 分工 B 的 src/media/player.html（本地音视频/播客沉浸学习器）直达钩子；
// JS 动态插入 .top-actions（复用顶栏容器，sidepanel.html 零改动）。
function openLocalMediaPlayer() {
  try {
    const url = chrome.runtime.getURL('src/media/player.html');
    if (chrome.tabs && chrome.tabs.create) chrome.tabs.create({ url });
    else if (typeof window !== 'undefined' && window.open) window.open(url, '_blank');
  } catch (_) { /* 入口失败静默：不阻塞侧栏主流程 */ }
}

let __localMediaBtnInjected = false;
(function injectLocalMediaButton() {
  if (__localMediaBtnInjected) return;
  __localMediaBtnInjected = true;
  try {
    const host = document.querySelector('.top-actions');
    if (!host || !host.appendChild) return;
    const btn = document.createElement('button');
    btn.id = 'btn-open-local-media';
    btn.className = 'icon-btn';
    btn.type = 'button';
    btn.title = '🎧 本地影音学习舱（拖入本地音视频 + SRT/VTT 字幕，零 CORS 原声切片）';
    btn.textContent = '🎧';
    btn.addEventListener('click', openLocalMediaPlayer);
    const ref = document.getElementById('btn-settings'); // 文章透视旁（设置按钮之前）
    if (ref && ref.parentNode === host && host.insertBefore) host.insertBefore(btn, ref);
    else host.appendChild(btn);
  } catch (_) { /* 注入失败静默 */ }
})();

$('btn-review-speak').addEventListener('click', (e) => {
  e.stopPropagation(); // 别触发卡面翻面
  const item = reviewQueue[reviewIndex];
  if (!item) return;
  speakWithClip(item, item.word, { kana: item.kana }); // 1.6.4/v2.0：有原声切片优先原声，失败回退 TTS
});
if ($('btn-review-slow')) {
  $('btn-review-slow').addEventListener('click', (e) => {
    e.stopPropagation();
    const item = reviewQueue[reviewIndex];
    if (!item) return;
    speakWithClip(item, item.word, { slow: true, rate: 0.75, kana: item.kana });
  });
}
if ($('btn-review-master')) {
  $('btn-review-master').addEventListener('click', (e) => {
    e.stopPropagation();
    masterCurrentReviewCard();
  });
}
if ($('btn-review-sent-speak')) {
  $('btn-review-sent-speak').addEventListener('click', (e) => {
    e.stopPropagation();
    const item = reviewQueue[reviewIndex];
    if (item && item.sentence) speakJa(item.sentence);
  });
}

// —— 1.6.4 🎙️ 原声按钮：显式播放真人视频切片（快捷键 v / r 同入口；失败回退 TTS）——
$('btn-review-audio').addEventListener('click', (e) => {
  e.stopPropagation();
  const item = reviewQueue[reviewIndex];
  if (!item) return;
  speakWithClip(item, item.word, { kana: item.kana });
});

// 背面例句 🔊（委托：详情异步到达也能响应）
$('review-back').addEventListener('click', (e) => {
  const sp = e.target.closest('[data-speak]');
  if (sp) {
    e.stopPropagation();
    speakJa(sp.dataset.speak);
    return;
  }
  // 1.6.4 语法剖析块展开/收起（复习卡内；列表详情的同款按钮走 #list 委托）
  const st = e.target.closest('[data-syntax-toggle]');
  if (st) {
    e.stopPropagation();
    toggleSyntaxBlock(st);
  }
});

// —— 1.6.3 复习卡标签区交互（委托）：✕ 移除标签 / ＋标签 呼出内联输入框 ——
$('rv-tags').addEventListener('click', async (ev) => {
  const item = reviewQueue[reviewIndex];
  if (!item) return;
  const x = ev.target.closest('[data-tagx]');
  if (x) {
    ev.stopPropagation();
    await saveItemTags(item, vocabTags(item).filter((t) => t !== x.dataset.tagx));
    return;
  }
  if (ev.target.closest('#rv-tagadd')) {
    ev.stopPropagation();
    openTagInput(item.id, $('rv-tags'));
  }
});

// —— 卡面方向切换（会话级，不影响调度）；结束后一键再刷忘了的词 ——
document.querySelectorAll('.review-dir .chip').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    revDir = btn.dataset.dir || 'fw';
    document.querySelectorAll('.review-dir .chip').forEach((b) => b.classList.toggle('active', b === btn));
    if (reviewQueue.length && reviewIndex < reviewQueue.length) showReviewCard();
  });
});
// 1.6.2 小结按钮分流：本轮忘了的词 → startAgainDrill（只刷 againIds，新语义）；
// 无忘了的词 / 错题特训小结 / 非小结态误触 → startReview（全量到期，旧语义不变）
$('btn-review-again').addEventListener('click', () => {
  if (viewNow === 'review' && reviewIndex >= reviewQueue.length && againIds.length && reviewMode !== 'wrong') {
    startAgainDrill();
  } else {
    startReview();
  }
});

$('btn-settings').addEventListener('click', () => {
  if (chrome.runtime.openOptionsPage) {
    chrome.runtime.openOptionsPage();
  } else {
    window.open(chrome.runtime.getURL('src/options/options.html'));
  }
});

// —— 导出下拉菜单（v2.0 支持「仅导出当前筛选」与 JP-Mining-v2 AnkiConnect 富模板+原声上传）——
function exportTargetList() {
  const only = $('export-filtered-only');
  if (only && only.checked) return filtered();
  return list;
}

$('btn-export-toggle').addEventListener('click', (ev) => {
  ev.stopPropagation();
  updateNavTabBadges();
  $('export-menu').classList.toggle('hidden');
});
document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.menu-wrap')) $('export-menu')?.classList.add('hidden');
});
$('export-menu').addEventListener('click', (ev) => {
  if (ev.target.closest('.menu-item')) $('export-menu').classList.add('hidden');
});

$('btn-export-csv').addEventListener('click', () => {
  const target = exportTargetList();
  const csv = toAnkiCsv(target);
  downloadText(`日语生词本_Anki_${stamp()}.csv`, csv, 'text/csv;charset=utf-8');
});

$('btn-export-anki-plus').addEventListener('click', () => {
  const target = exportTargetList();
  const tsv = toAnkiTsvEnriched(target);
  downloadText(`日语生词本_Anki全量_${stamp()}.txt`, tsv, 'text/tab-separated-values;charset=utf-8');
});

$('btn-export-md').addEventListener('click', () => {
  const target = exportTargetList();
  const md = toMarkdown(target);
  downloadText(`日语生词本_${stamp()}.md`, md, 'text/markdown;charset=utf-8');
});

// 1.5.1/v2.0：AnkiConnect 一键同步——升级为 JP-Mining-v2 富模板 + 自动上传原声切片（storeMediaFile）
$('btn-export-anki-connect').addEventListener('click', async () => {
  const target = exportTargetList();
  if (!target.length) {
    toast('当前没有可同步的词，先收藏几个词或取消筛选再同步');
    return;
  }
  toast(`⇄ 正在推送 ${target.length} 词到 Anki（JP-Mining-v2）…`);
  const r = await ankiConnectPush(target, '日语生词本', {
    useMiningModel: true,
    resolveAudioClip: fetchClipUrl,
  });
  if (r && r.error) {
    toast(`⚠️ 同步失败：${r.error}`);
    return;
  }
  toast(`已推送 ${r.added} 新增 / ${r.skipped} 重复`);
});

// 键盘（1.4.8 全面修复）：
//  · 空格：未翻面=翻面；「忘了」停留态=下一张（此前停留态空格失效，纯键盘用户卡死）
//  · Enter：翻面后=记得(good)；停留态=下一张；小结态=退出复习回首页（1.6.2）；首页=展开/收起
//    选中行（1.6.2）；输入框聚焦时不劫持（此前在首页/挑词面板按 Enter 会对残留队列静默
//    评分，污染 FSRS 记录）
//  · 1/2/3/4：忘了/模糊/记得/太简单（Anki 肌肉记忆）
//  · v：复习视图播放当前卡真人原声切片（1.6.4；无切片回退 TTS）
//  · Ctrl/Cmd+Z：复习视图撤销上一次评分（1.5.2，undoGrade 同按钮入口）
//  · j / k / d / m / t：首页列表导航——上下选中、删除（五秒可撤销）、标记已掌握、
//    打标签（1.6.2 / 1.6.3）
//  · Esc：退出当前子视图回首页；输入框聚焦时不劫持
//  · / 或 Ctrl/Cmd+K：聚焦搜索框
const GRADE_KEYS = { 1: 'again', 2: 'hard', 3: 'good', 4: 'easy' };
function typingInField() {
  const t = document.activeElement;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
}
document.addEventListener('keydown', (e) => {
  if (e.isComposing) return; // IME 组词中不响应快捷键
  const inReview = viewNow === 'review';
  if (e.key === ' ' && inReview) {
    e.preventDefault();
    if (pendingNext || !flipped) flipReview(); // 停留态进下一张 / 未翻面则翻面
    return;
  }
  // 1.6.2：复习小结态（队列已刷完）Enter = 退出复习回首页（此前 Enter 在小结态是静默
  // no-op：gradeReview 对空队列直接 return）。必须排在翻面 Enter 分支之前——小结态
  // flipped 残留 true，会被旧分支先截获
  if (e.key === 'Enter' && inReview && reviewIndex >= reviewQueue.length && !typingInField()) {
    e.preventDefault();
    exitReview();
    return;
  }
  if (e.key === 'Enter' && inReview && flipped && !typingInField()) {
    e.preventDefault();
    if (pendingNext) flipReview();
    else gradeReview('good');
    return;
  }
  if (inReview && flipped && !pendingNext && GRADE_KEYS[e.key]) {
    e.preventDefault();
    gradeReview(GRADE_KEYS[e.key]);
    return;
  }
  // 1.5.2：Ctrl/Cmd+Z 撤销上一次评分（仅复习视图；输入框聚焦时让位原生文本撤销）
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && viewNow === 'review' && !typingInField()) {
    e.preventDefault();
    undoGrade();
    return;
  }
  // 1.6.4/v2.0 R / V：复习视图重播当前卡原声切片 / 神经网络 TTS
  if (inReview && (e.key === 'v' || e.key === 'V' || e.key === 'r' || e.key === 'R') && !typingInField() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const item = reviewQueue[reviewIndex];
    if (item) speakWithClip(item, item.word, { kana: item.kana });
    return;
  }
  // v2.0 S：复习视图慢速 0.75x 朗读
  if (inReview && (e.key === 's' || e.key === 'S') && !typingInField() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const item = reviewQueue[reviewIndex];
    if (item) speakWithClip(item, item.word, { slow: true, rate: 0.75, kana: item.kana });
    return;
  }
  // v2.0 M：复习视图一键标已掌握并跳过
  if (inReview && (e.key === 'm' || e.key === 'M') && !typingInField() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    masterCurrentReviewCard();
    return;
  }
  // v2.0 E：复习视图翻面后展开/收起渐进披露详情抽屉
  if (inReview && flipped && (e.key === 'e' || e.key === 'E') && !typingInField() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    const det = $('rv-more-details');
    if (det) det.open = !det.open;
    return;
  }
  // 1.6.2 首页生词本列表键盘导航（主列表在 home 视图；browse 是语法库不受影响）：
  //  · j / k：下移 / 上移选中行（.row-cursor 左缘高亮，选中态按 data-id 跨 renderList 保留）
  //  · Enter：展开 / 收起选中行详情
  //  · d：删除选中行（走 1.4.8 五秒可撤销链路，toast 可撤销）
  //  · m：标记已掌握（WORD_MASTER，同详情按钮）
  // 输入框聚焦时不劫持（typingInField）；带 Ctrl/Cmd/Alt 的组合键让位浏览器/系统
  if (viewNow === 'home' && !typingInField() && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (e.key === 'j' || e.key === 'k') {
      e.preventDefault();
      moveCursor(e.key === 'j' ? 1 : -1);
      return;
    }
    if (e.key === 'Enter' && cursorId) {
      e.preventDefault();
      toggleCursorRow();
      return;
    }
    if (e.key === 'd' && cursorId) {
      e.preventDefault();
      beginDeferredDelete(cursorId);
      return;
    }
    if (e.key === 'm' && cursorId) {
      e.preventDefault();
      masterCursorRow();
      return;
    }
    // 1.6.3/v2.0 修复 t：给选中行打标签（若行未展开先自动展开，再呼出内联输入框）
    if (e.key === 't' && cursorId) {
      e.preventDefault();
      const rowEl = document.querySelector('#list .row[data-id="' + cssEscapeToken(cursorId) + '"]');
      if (rowEl && !expandedRows.has(cursorId)) toggleRow(rowEl);
      openTagInput(cursorId);
      return;
    }
  }
  if (e.key === 'Escape' && !typingInField()) {
    if (inReview) exitReview();
    else if (['browse', 'stats', 'picker', 'decks', 'practice', 'radar', 'transcript'].includes(viewNow)) setView('home');
    return;
  }
  if ((e.key === '/' && viewNow === 'home' && !typingInField()) ||
      ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
    e.preventDefault();
    $('search').focus();
  }
});

chrome.runtime.onMessage.addListener((msg2) => {
  if (msg2?.type === 'REVIEW_MODE') {
    // 1.6.0：热路径广播送达即清存储意向键（防 8s 内重开面板被残留键重复触发）。
    // 监听本身保留作双保险——SW 当前已无 REVIEW_MODE 发送方，此入口兼容
    // 未来/外部广播，且送达即清键避免与存储路径重复触发。
    try { chrome.storage.local.remove(JP_REVIEW_PENDING_KEY).catch(() => {}); } catch (_) {}
    startStudy();
  }
});

// 1.6.0：消费 SW 落下的 Alt+N 复习意向键。读到即 remove（先清后判，防并发重复触发）；
// at 距今 <8s 才 startStudy()（数据已在 refresh 中就绪），过期键只清不触发。
let pendingConsumedAt = 0; // 同一次写入可能同时命中「启动自查」与「onChanged」两条路径，500ms 内去重
async function consumeReviewPending() {
  const now = Date.now();
  if (now - pendingConsumedAt < 500) return;
  pendingConsumedAt = now; // 立即占位：并发触发（启动自查撞上 onChanged）只放行第一个
  let d = null;
  try { d = await chrome.storage.local.get(JP_REVIEW_PENDING_KEY); } catch (_) { return; }
  const p = d && d[JP_REVIEW_PENDING_KEY];
  if (!p || !p.at) return;
  try { await chrome.storage.local.remove(JP_REVIEW_PENDING_KEY); } catch (_) {}
  if (now - p.at >= JP_REVIEW_PENDING_TTL) return; // 过期残留：清掉即可，不触发复习
  startStudy();
}

// 1.4.7：onChanged 刷新防抖——词书批量补词（N 次 SAVE_WORD）与连续评分不再触发
// N 次全量列表重建，200ms 内合并为一次
let onChangedTimer = null;
let onStatsTimer = null;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.jpVocab) {
    // v2.0 撤销刚落账后的 600ms 内跳过旧镜像回刷，避免覆盖正在生效的 REVIEW_UNDO
    if (viewNow === 'review' && Date.now() - lastUndoAt < 600) return;
    clearTimeout(onChangedTimer);
    onChangedTimer = setTimeout(() => {
      if (viewNow === 'review') refreshData(); // 复习中免列表重建（1.4.8）
      else refresh();
    }, 200);
  }
  if (area === 'local' && changes[JP_REVIEW_PENDING_KEY]) {
    // 1.6.0：面板常驻时的 Alt+N 热路径——SW 写意向键即触发（替代已删除的 450ms 延时广播）
    consumeReviewPending();
  }
  if (area === 'local' && changes.jpDailyStats) {
    // SW 评分后异步落账，这里轻量跟进（不重拉词表）
    clearTimeout(onStatsTimer);
    onStatsTimer = setTimeout(() => {
      chrome.storage.local.get('jpDailyStats').then((d) => {
        dailyStats = (d && d.jpDailyStats) || {};
        renderHero();
        renderStats();
        if (viewNow === 'stats') renderStatsPage();
      }).catch(() => {});
    }, 200);
  }
});

setView('home');
// v1.7.1：侧栏初始化即回显上次批量入库摘要（jpBatchSaveLastSummary → #radar-last-batch-summary，
// NS-4 闭环：sidepanel 不再只消费 BATCH_SAVE_WORDS 即时响应，持久化快照同样闭环读取）
refreshRadarLastBatchSummary().catch(() => {});
// v1.7.2：侧栏初始化即回显错题本最近一次导出摘要（jpMistakeLastExportSummary →
// #practice-mistake-export-status，practice.js 写端 / sidepanel.js 读端持久化闭环）
refreshMistakeLastExportSummary().catch(() => {});
// 1.6.0：refresh 数据就绪后自查 Alt+N 复习意向键（冷启动路径——SW 不再延时广播）
refresh().then(() => consumeReviewPending()).catch(() => {});

// —— 语法库 / 辨析库浏览（1.3.5）：被动触发的卡片在这里变成可主动学习的教材 ——
let browseTab = 'grammar';
let browseFilter = 'all';
let browseQuery = '';
let browseShown = 0;
let grammarData = null;
let synData = null;
let idiomData = null; // 惯用语/谚语/四字熟语库（1.4.1）
const BROWSE_PAGE = 100;
const SYN_TYPE = { same_kana: '同音', kanji_kana: '一字差', zh_gloss: '近义' };
const IDIOM_TYPE = { 1: '惯用句', 2: 'ことわざ', 3: '四字熟語' };

async function ensureBrowseData() {
  if (browseTab === 'grammar' && !grammarData) {
    try {
      grammarData = await (await fetch(chrome.runtime.getURL('src/data/grammar.json'))).json();
    } catch (_) { grammarData = { e: [] }; }
  }
  if (browseTab === 'syn' && !synData) {
    try {
      synData = await (await fetch(chrome.runtime.getURL('src/data/syn-cards.json'))).json();
    } catch (_) { synData = { c: {} }; }
  }
  if (browseTab === 'idiom' && !idiomData) {
    try {
      idiomData = await (await fetch(chrome.runtime.getURL('src/data/idioms.json'))).json();
    } catch (_) { idiomData = { e: [] }; }
  }
}

function browseRows() {
  const q = browseQuery.trim();
  if (browseTab === 'grammar') {
    const es = (grammarData && grammarData.e) || [];
    return es.filter(function (g) {
      if (browseFilter !== 'all' && g.level !== browseFilter) return false;
      if (q && !(String(g.name).includes(q) || String(g.mean).includes(q) || String(g.conn).includes(q))) return false;
      return true;
    }).map(function (g) { return { kind: 'g', g: g }; });
  }
  if (browseTab === 'idiom') {
    const es = (idiomData && idiomData.e) || [];
    return es.filter(function (d) {
      if (browseFilter !== 'all' && String(d.ty) !== browseFilter) return false;
      if (q && !(String(d.p).includes(q) || String(d.k).includes(q) || String(d.m).includes(q) || String(d.lit || '').includes(q))) return false;
      return true;
    }).map(function (d) { return { kind: 'i', d: d }; });
  }
  const cards = Object.values((synData && synData.c) || {});
  return cards.filter(function (c) {
    if (browseFilter !== 'all' && c.ty !== browseFilter) return false;
    if (q && !(c.g.some(function (w) { return w.includes(q); }) || String(c.d).includes(q) || String(c.t).includes(q))) return false;
    return true;
  }).map(function (c) { return { kind: 's', c: c }; });
}

function browseRowHtml(row) {
  if (row.kind === 'g') {
    const g = row.g;
    return `<div class="b-item"><button class="b-head">${escapeHtml(g.level)} <b>${escapeHtml(g.name)}</b> ${escapeHtml(String(g.mean).slice(0, 24))}</button>` +
      `<div class="b-body"><p class="kv"><strong>接続</strong> ${escapeHtml(g.conn)}</p>` +
      `<p class="kv"><strong>意味</strong> ${escapeHtml(g.mean)}</p>` +
      (g.ex || []).map(function (e) { return `<p class="b-ex">${escapeHtml(e.j)}<br/>${escapeHtml(e.z)}</p>`; }).join('') +
      ((g.sim && g.sim !== '无') ? `<p class="kv"><strong>近义</strong> ${escapeHtml(g.sim)}</p>` : '') +
      (g.note ? `<p class="b-note">${escapeHtml(g.note)}</p>` : '') + `</div></div>`;
  }
  if (row.kind === 'i') {
    const d = row.d;
    return `<div class="b-item"><button class="b-head"><span class="b-tag b-tag-idiom">${escapeHtml(IDIOM_TYPE[d.ty] || '')}</span><b>${escapeHtml(d.p)}</b> ${escapeHtml(d.k)} ${escapeHtml(String(d.m).slice(0, 20))}</button>` +
      `<div class="b-body">` +
      `<p class="kv"><strong>読み</strong> ${escapeHtml(d.k)}${d.lit ? `　<strong>直译</strong> ${escapeHtml(d.lit)}` : ''}</p>` +
      `<p class="kv"><strong>意味</strong> ${escapeHtml(d.m)}</p>` +
      (d.ex || []).map(function (e) { return `<p class="b-ex">${escapeHtml(e.j)}<br/>${escapeHtml(e.z)}</p>`; }).join('') +
      (d.note ? `<p class="b-note">${escapeHtml(d.note)}</p>` : '') + `</div></div>`;
  }
  const c = row.c;
  return `<div class="b-item"><button class="b-head"><span class="b-tag">${escapeHtml(SYN_TYPE[c.ty] || '')}</span>${escapeHtml(c.g.join(' ⁄ '))}</button>` +
    `<div class="b-body"><p class="kv">${escapeHtml(c.d)}</p>` +
    (c.x || []).map(function (e) { return `<p class="b-ex"><b>${escapeHtml(e.w)}</b> ${escapeHtml(e.j)}<br/>${escapeHtml(e.z)}</p>`; }).join('') +
    (c.t ? `<p class="b-note">💡 ${escapeHtml(c.t)}</p>` : '') + `</div></div>`;
}

function renderBrowse(reset) {
  const rows = browseRows();
  if (reset) browseShown = 0;
  const slice = rows.slice(browseShown, browseShown + BROWSE_PAGE);
  const html = slice.map(browseRowHtml).join('');
  if (reset) $('browse-list').innerHTML = html || '<p class="empty">无匹配内容</p>';
  else $('browse-list').insertAdjacentHTML('beforeend', html);
  browseShown += slice.length;
  $('browse-more').classList.toggle('hidden', browseShown >= rows.length);
  $('browse-list').querySelectorAll('.b-head').forEach(function (b) {
    b.onclick = function () { b.parentElement.classList.toggle('open'); };
  });
}

function renderBrowseFilters() {
  const box = $('browse-filters');
  if (browseTab === 'grammar') {
    box.innerHTML = ['all', 'N5', 'N4', 'N3', 'N2', 'N1'].map(function (f) {
      return `<button class="chip${browseFilter === f ? ' active' : ''}" data-bf="${f}">${f === 'all' ? '全部' : f}</button>`;
    }).join('');
  } else if (browseTab === 'idiom') {
    box.innerHTML = ['all', '1', '2', '3'].map(function (f) {
      return `<button class="chip${browseFilter === f ? ' active' : ''}" data-bf="${f}">${f === 'all' ? '全部' : IDIOM_TYPE[f]}</button>`;
    }).join('');
  } else {
    box.innerHTML = ['all', 'same_kana', 'kanji_kana', 'zh_gloss'].map(function (f) {
      return `<button class="chip${browseFilter === f ? ' active' : ''}" data-bf="${f}">${f === 'all' ? '全部' : SYN_TYPE[f]}</button>`;
    }).join('');
  }
  box.querySelectorAll('[data-bf]').forEach(function (b) {
    b.onclick = function () { browseFilter = b.dataset.bf; renderBrowseFilters(); renderBrowse(true); };
  });
}

$('btn-browse').addEventListener('click', async function () {
  setView('browse');
  browseFilter = 'all';
  await ensureBrowseData();
  renderBrowseFilters();
  renderBrowse(true);
});
$('btn-browse-back').addEventListener('click', function () {
  setView('home');
});
document.querySelectorAll('[data-browse]').forEach(function (b) {
  b.addEventListener('click', async function () {
    if (browseTab === b.dataset.browse) return;
    browseTab = b.dataset.browse;
    browseFilter = 'all';
    document.querySelectorAll('[data-browse]').forEach(function (x) { x.classList.toggle('active', x === b); });
    await ensureBrowseData();
    renderBrowseFilters();
    renderBrowse(true);
  });
});
$('browse-search').addEventListener('input', function () {
  browseQuery = this.value;
  renderBrowse(true);
});
$('browse-more').addEventListener('click', function () { renderBrowse(false); });

// —— 今日学习 / 挑新词 / 统计入口（1.4.0）——
$('btn-study').addEventListener('click', startStudy);
$('btn-pick').addEventListener('click', openPicker);
$('btn-picker-back').addEventListener('click', function () { setView('home'); });
$('btn-stats-view').addEventListener('click', function () {
  setView('stats');
  renderStatsPage();
});
$('btn-stats-back').addEventListener('click', function () { setView('home'); });

// —— 冷启动引导三按钮（1.4.5 任务U；openDecks 见词书中心段，函数声明已提升）——
$('btn-guide-decks').addEventListener('click', openDecks);
$('btn-guide-pick').addEventListener('click', openPicker);
$('btn-guide-skip').addEventListener('click', function () {
  onboardDismissed = true; // 会话内不再弹引导；有词后自然回到正常 hero
  renderHero();
});

// —— 学习统计页：streak / 热力图 / 掌握环图 / 汇总 ——
const HEAT_LEVELS = [0, 1, 5, 12, 25]; // 每级下限（张）
const HEAT_COLORS = ['#eef0f4', '#c9d4f6', '#94a8f0', '#6174e8', '#4f46e5'];
const HEAT_COLORS_DARK = ['#2a2a35', '#3a4166', '#5560a8', '#7c86d6', '#a5aefc']; // 侧栏暗色（1.4.3）
const DONUT_SEGS = [
  { k: 'fresh', lab: '未学', color: '#c7c9d9' },
  { k: 'learning', lab: '学习中', color: '#f5b942' },
  { k: 'near', lab: '接近毕业', color: '#6174e8' },
  { k: 'done', lab: '已毕业', color: '#2f9e44' },
];

function heatColor(n) {
  const dark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const cs = dark ? HEAT_COLORS_DARK : HEAT_COLORS;
  for (let i = HEAT_LEVELS.length - 1; i >= 0; i--) {
    if (n >= HEAT_LEVELS[i]) return cs[i];
  }
  return cs[0];
}

// —— 学习周报（1.4.5 任务U）：近 7 天汇总 + 上一 7 天对比（↑↓%）+ 最常忘 Top10 ——
function weekSum(offsetDays) {
  const dayMs = 86400000;
  const noon = new Date();
  noon.setHours(12, 0, 0, 0); // 正午起算，避开夏令时边界
  const agg = { nw: 0, rv: 0, ag: 0, days: 0 };
  for (let i = offsetDays; i < offsetDays + 7; i++) {
    const st = dailyStats[todayKey(noon.getTime() - i * dayMs)];
    if (!st) continue;
    agg.nw += st.new || 0;
    agg.rv += st.rev || 0;
    agg.ag += st.again || 0;
    if ((st.new || 0) + (st.rev || 0) > 0) agg.days += 1;
  }
  return agg;
}

function weekDelta(cur, prev) {
  if (!prev) return cur > 0 ? '<span class="wk-badge wk-up">↑ 新增</span>' : '';
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (!pct) return '<span class="wk-badge wk-flat">持平</span>';
  return pct > 0
    ? `<span class="wk-badge wk-up">↑${pct}%</span>`
    : `<span class="wk-badge wk-dn">↓${-pct}%</span>`;
}

function renderWeekReport() {
  const cur = weekSum(0);
  const prev = weekSum(7);
  if (!(cur.nw + cur.rv)) {
    $('week-range').textContent = '';
    $('week-grid').innerHTML = '<p class="wk-empty">连续 7 天无记录</p>';
  } else {
    const dayMs = 86400000;
    const noon = new Date();
    noon.setHours(12, 0, 0, 0);
    const fmt = (t) => {
      const d = new Date(t);
      return d.getMonth() + 1 + '/' + d.getDate();
    };
    $('week-range').textContent = `${fmt(noon.getTime() - 6 * dayMs)} – ${fmt(noon.getTime())}`;
    const cells = [
      { lab: '新学', v: cur.nw, d: weekDelta(cur.nw, prev.nw) },
      { lab: '复习', v: cur.rv, d: weekDelta(cur.rv, prev.rv) },
      { lab: '遗忘', v: cur.ag, d: weekDelta(cur.ag, prev.ag) },
      { lab: '打卡', v: `${cur.days}/7 天`, d: prev.days ? `<span class="wk-badge wk-flat">上周 ${prev.days} 天</span>` : '' },
    ];
    $('week-grid').innerHTML = cells.map((c) =>
      `<div class="wk-cell"><span class="wk-lab">${c.lab}</span><b class="wk-v">${c.v}</b>${c.d}</div>`
    ).join('');
  }
  // 最常忘 Top10：全库 jpVocab 按 lapses 降序（词 · lapses · 稳定度）
  const top = list
    .filter((x) => (x.lapses || 0) > 0)
    .sort((a, b) => (b.lapses || 0) - (a.lapses || 0))
    .slice(0, 10);
  $('week-top10').innerHTML = top.length
    ? `<div class="wk-top-h">最常忘 Top ${top.length}</div>` +
      top.map((x) =>
        `<div class="wk-top-row"><span class="wk-top-w">${escapeHtml(x.word)}</span>` +
        `<span class="wk-top-m">忘 ${x.lapses} 次 · 稳定 ${x.s ? Math.round(x.s) + ' 天' : '—'}</span></div>`
      ).join('')
    : '';
}

function renderStatsPage() {
  const tKey = todayKey();
  // streak / 汇总
  $('st-streak').textContent = currentStreak(dailyStats, tKey);
  $('st-best').textContent = longestStreak(dailyStats);
  const buckets = masteryBuckets(list);
  const totalWords = buckets.fresh + buckets.learning + buckets.near + buckets.done;
  $('st-learned').textContent = totalWords - buckets.fresh;
  $('st-grad').textContent = buckets.done;
  let totalRev = 0;
  let totalAgain = 0;
  for (const k of Object.keys(dailyStats)) {
    totalRev += (dailyStats[k].rev || 0) + (dailyStats[k].new || 0);
    totalAgain += dailyStats[k].again || 0;
  }
  $('st-reviews').textContent = totalRev;
  $('st-forget').textContent = totalRev ? Math.round((totalAgain / totalRev) * 100) + '%' : '—';
  // 热力图（半年，周一为每列首行；列=周）
  const weeks = 26;
  const days = heatmapDays(dailyStats, weeks, tKey);
  let grid = '<div class="heat-row">';
  for (let i = 0; i < days.length; i++) {
    if (i > 0 && i % 7 === 0) grid += '</div><div class="heat-row">';
    const d = days[i];
    const cls = d.future ? ' fut' : d.key === tKey ? ' today' : '';
    grid += `<span class="heat-c${cls}" style="background:${d.future ? 'transparent' : heatColor(d.count)}" title="${d.key}${d.count ? ' · ' + d.count + ' 张' : ''}"></span>`;
  }
  grid += '</div>';
  $('heat-grid').innerHTML = grid;
  // 月份标签：每月第一周标注
  let months = '';
  let last = '';
  for (let w = 0; w < weeks; w++) {
    const d = days[w * 7];
    const m = d.key.slice(0, 7);
    months += `<span>${m !== last ? d.key.slice(5, 7) + '月' : ''}</span>`;
    last = m;
  }
  $('heat-months').innerHTML = months;
  const active = Object.keys(dailyStats).filter((k) => (dailyStats[k].new || 0) + (dailyStats[k].rev || 0) > 0).length;
  $('heat-note').textContent = active
    ? `近半年打卡 ${active} 天`
    : '升级到 1.4.0 后开始记录每日学习（此前历史按最后复习日保守回填）';
  // 掌握分布环图（SVG stroke 分段）
  const cx = 60, cy = 60, r = 46;
  const C = 2 * Math.PI * r;
  let acc = 0;
  let arcs = '';
  const total = totalWords || 1;
  for (const seg of DONUT_SEGS) {
    const v = buckets[seg.k];
    if (!v) continue;
    const frac = v / total;
    arcs += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${seg.color}" stroke-width="14" ` +
      `stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acc * C).toFixed(1)}" ` +
      `transform="rotate(-90 ${cx} ${cy})" stroke-linecap="butt"></circle>`;
    acc += frac;
  }
  $('donut').innerHTML = arcs +
    `<text x="${cx}" y="${cy - 4}" text-anchor="middle" class="donut-n">${totalWords}</text>` +
    `<text x="${cx}" y="${cy + 12}" text-anchor="middle" class="donut-l">个词</text>`;
  $('donut-legend').innerHTML = DONUT_SEGS.map(function (seg) {
    return `<div class="dl-row"><span class="dl-dot" style="background:${seg.color}"></span>${seg.lab}<b>${buckets[seg.k]}</b></div>`;
  }).join('');
  renderWeekReport(); // 学习周报（1.4.5 任务U）
  renderSrcTop10();   // 来源 Top10（1.5.1）
}

// —— 来源 Top10（1.5.1）：list 按 x.title||x.url 分组，统计 {词数, 毕业数, 待复习数}，
// 按词数降序取前 10；标题/URL 都缺省归「未记录来源」；文章名截断 24 字（悬停看全名）——
function renderSrcTop10() {
  const groups = new Map();
  for (const x of list) {
    const key = String(x.title || x.url || '').trim() || '未记录来源';
    const g = groups.get(key) || { label: key, n: 0, grad: 0, due: 0 };
    g.n += 1;
    if (x.graduated) g.grad += 1;
    if (isDueForReview(x)) g.due += 1;
    groups.set(key, g);
  }
  const top = Array.from(groups.values())
    .sort((a, b) => b.n - a.n)
    .slice(0, 10);
  $('src-top').innerHTML = top.length
    ? top.map(function (g) {
        const shown = g.label.length > 24 ? g.label.slice(0, 24) + '…' : g.label;
        return `<div class="src-row"><span class="src-name" title="${escapeAttr(g.label)}">${escapeHtml(shown)}</span>` +
          `<span class="src-meta">${g.n} 词 · ✓${g.grad} · 待复习${g.due}</span></div>`;
      }).join('')
    : '<p class="src-empty">暂无数据 · 收藏带来源的词后，这里会按文章统计生词量</p>';
}

// —— 挑新词面板：个人沉淀词推荐（最近查询优先），点选加入生词本 → 进今日队列 ——
let pickerList = [];
let pickerTotal = 0;
let pickerOffset = 0;
let pickerQuery = '';
let pickerKnownCount = 0; // 1.5.2 本次面板会话内点「已会」的个数（面板顶部「已标记 N」计数）
const PICKER_PAGE = 30;

async function openPicker() {
  setView('picker');
  pickerOffset = 0;
  pickerQuery = '';
  pickerKnownCount = 0; // 1.5.2：每次打开面板计数清零（GET_PERSONAL_CANDIDATES 已自动过滤已知词）
  $('picker-search').value = '';
  await loadPicker();
}

async function loadPicker() {
  $('picker-list').innerHTML = '<p class="empty">加载推荐中…</p>';
  const res = await msg({ type: 'GET_PERSONAL_CANDIDATES', offset: pickerOffset, limit: PICKER_PAGE });
  pickerList = (res && res.list) || [];
  pickerTotal = (res && res.total) || 0;
  renderPicker();
}

function renderPicker() {
  const q = pickerQuery.trim().toLowerCase();
  const rows = q
    ? pickerList.filter((x) =>
        (x.word || '').toLowerCase().includes(q) ||
        (x.kana || '').toLowerCase().includes(q) ||
        (x.meaning || '').toLowerCase().includes(q))
    : pickerList;
  $('picker-list').innerHTML = rows.length
    ? rows.map(function (x, i) {
        return `<div class="row pk-row"><span class="row-word">${escapeHtml(x.word)}${x.kana ? `<span class="pk-kana">${escapeHtml(x.kana)}</span>` : ''}</span>` +
          `<span class="row-meaning">${escapeHtml(oneLine((x.pos ? x.pos + ' · ' : '') + (x.meaning || '')))}</span>` +
          `<span class="row-meta">` +
          // 1.5.2「已会」：标记进 jpKnown，GET_PERSONAL_CANDIDATES 从此不再推荐该词
          `<button class="btn tiny pk-known" data-known="${escapeAttr(x.word)}" title="我已认识：不再出现在新词推荐里">已会</button>` +
          `<button class="btn tiny" data-pick="${escapeAttr(x.word)}">＋ 加入</button></span></div>`;
      }).join('')
    : '<p class="empty">没有可推荐的词（查过的词都会沉淀到这里）</p>';
  const more = pickerOffset + PICKER_PAGE < pickerTotal;
  $('picker-more').classList.toggle('hidden', !more);
  $('picker-more').textContent = more ? `换一批（${pickerOffset + PICKER_PAGE}/${pickerTotal}）` : '';
  // 1.5.2：面板顶部计数「已标记 N」——本次会话内点过「已会」的个数（0 时不占位）
  $('picker-known').textContent = pickerKnownCount ? `· 已标记 ${pickerKnownCount}` : '';
}

$('picker-search').addEventListener('input', function () {
  pickerQuery = this.value;
  renderPicker();
});

$('picker-more').addEventListener('click', function () {
  pickerOffset += PICKER_PAGE;
  if (pickerOffset >= pickerTotal) pickerOffset = 0;
  loadPicker();
});

$('picker-list').addEventListener('click', function (ev) {
  // 1.5.2「已会」：先原地变「✓ 已会」禁用态给即时反馈，WORD_KNOWN 成功后本地同步移除该行
  //（GET_PERSONAL_CANDIDATES 已自动过滤已知词，下次拉取自然不会再出）
  const knownBtn = ev.target.closest('[data-known]');
  if (knownBtn) {
    ev.stopPropagation();
    const word = knownBtn.dataset.known;
    knownBtn.disabled = true;
    knownBtn.textContent = '✓ 已会';
    pickerKnownCount += 1;
    $('picker-known').textContent = `· 已标记 ${pickerKnownCount}`;
    msg({ type: 'WORD_KNOWN', word: word }).then(function (r) {
      if (r && r.ok) {
        pickerList = pickerList.filter(function (x) { return x.word !== word; });
        renderPicker();
      } else {
        // 标记失败（SW 不可达等）：回滚按钮态与计数，行保留可重试
        pickerKnownCount = Math.max(0, pickerKnownCount - 1);
        knownBtn.disabled = false;
        knownBtn.textContent = '已会';
        renderPicker();
        toast('⚠️ 标记失败，请重试');
      }
    });
    return;
  }
  const btn = ev.target.closest('[data-pick]');
  if (!btn) return;
  const word = btn.dataset.pick;
  const item = pickerList.find((x) => x.word === word);
  if (!item) return;
  btn.disabled = true;
  btn.textContent = '已加入';
  msg({
    type: 'SAVE_WORD',
    entry: {
      word: item.word,
      kana: item.kana || '',
      pos: item.pos || '',
      meaning: item.meaning || '',
      senses: Array.isArray(item.senses) ? item.senses : [],
      type: 'word',
    },
  }).then(function () {
    refresh();
    pickerTotal = Math.max(0, pickerTotal - 1);
    pickerList = pickerList.filter((x) => x.word !== word);
    renderPicker();
  });
});

// ===== 1.6.4 📡 文章透视面板（Article Radar，Round14 分工C）=====
// 点击工具栏 📡 → 向当前激活标签页发 ANALYZE_PAGE_ARTICLE（content 端 Round14 分工B 实现，
// 冻结协议 §2.3）→ 候选词表喂 analyzeArticleDifficulty（lib/study.js）→ 渲染难度定级
// 徽章、N5~N1 彩色比例条与本篇高频未学生词表；⚡ 一键把未收藏的 N1/N2 生词批量入本。
let radarData = null; // 最近一次 ANALYZE_PAGE_ARTICLE 响应缓存（切视图回来不再重扫）
let lastArticleAnalysis = null; // 1.6.6 最近一次 analyzeArticleDifficulty 结果（本篇词表导出数据源）

async function openRadar(force) {
  setView('radar');
  refreshRadarLastBatchSummary(); // v1.7.1：切回文章透视面板时回显 jpBatchSaveLastSummary（NS-4 闭环）
  const body = $('radar-body');
  if (radarData && !force) {
    renderRadar(radarData);
    return;
  }
  body.innerHTML = '<p class="empty">📡 正在扫描当前页面正文…</p>';
  let res = null;
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs && tabs[0];
    if (tab && tab.id != null) res = await chrome.tabs.sendMessage(tab.id, { type: 'ANALYZE_PAGE_ARTICLE' });
  } catch (_) {
    res = null; // 无 tabs 权限 / 内容脚本不在（chrome:// 页、扩展页）都归为不可分析
  }
  if (!res || !res.ok) {
    radarData = null;
    body.innerHTML = '<p class="empty">当前页无法分析：<br/>内容脚本未注入（浏览器内置页/扩展页）或页面不是日文正文。<br/>到日文新闻/文章页再点 📡 试试。</p>';
    return;
  }
  radarData = res;
  renderRadar(res);
}

// 候选词表（content 端已按词次聚合）→ analyzeArticleDifficulty 输入的 rawTokens：
// 每个候选按 count 展开成词次条目（封顶 50 次，防极端页面撑爆数组）
function radarTokens(res) {
  const out = [];
  for (const c of (Array.isArray(res.candidates) ? res.candidates : [])) {
    const n = Math.max(1, Math.min(Number(c.count) || 1, 50));
    for (let i = 0; i < n; i++) {
      out.push({
        word: c.word || '',
        reading: c.reading || '',
        meaning: c.meaning || '',
        jlpt: c.jlpt || '',
        sentence: c.sampleSentence || '',
      });
    }
  }
  return out;
}

// N5~N1 比例条配色（未分类=灰）
const RADAR_LEVEL_COLORS = {
  N5: '#2f9e44', N4: '#66a80f', N3: '#f5b942', N2: '#e8590c', N1: '#e03131', unknown: '#868e96',
};

function renderRadar(res) {
  const body = $('radar-body');
  if (!body) return;
  const counts = res.jlptCounts || {};
  const levels = ['N5', 'N4', 'N3', 'N2', 'N1', 'unknown'];
  const total = levels.reduce((a, k) => a + (Number(counts[k]) || 0), 0);
  const bars = levels.map((k) => {
    const n = Number(counts[k]) || 0;
    const pct = total ? Math.round((n / total) * 100) : 0;
    return `<div class="radar-bar-row">` +
      `<span class="radar-bar-lv" style="color:${RADAR_LEVEL_COLORS[k]}">${k === 'unknown' ? '未分级' : k}</span>` +
      `<div class="radar-bar"><i style="width:${pct}%;background:${RADAR_LEVEL_COLORS[k]}"></i></div>` +
      `<span class="radar-bar-n">${n} 次 · ${pct}%</span></div>`;
  }).join('');
  const an = analyzeArticleDifficulty(radarTokens(res), list);
  lastArticleAnalysis = an; // 1.6.6：词表导出按钮的数据源（📥/📋 点击时取用）
  const candRows = an.unlearnedCandidates.slice(0, 60).map((c) => {
    const saved = c.isSaved
      ? '<span class="radar-saved">✓ 已收藏</span>'
      : `<input type="checkbox" class="radar-pick" data-radar-pick="${escapeAttr(c.word)}" title="勾选加入生词本" />`;
    const lv = c.jlpt && c.jlpt !== 'other' ? c.jlpt : '—';
    // data-radar-word：v1.6.9 批量查词直连补齐释义时的行级锚点（enrichRadarBatchLookup 匹配用）
    return `<label class="radar-cand${c.isSaved ? ' saved' : ''}" data-radar-word="${escapeAttr(c.word)}">` +
      `<span class="radar-pick-box">${saved}</span>` +
      `<span class="radar-cand-word">${escapeHtml(c.word)}${c.reading ? `<span class="pk-kana">${escapeHtml(c.reading)}</span>` : ''}</span>` +
      `<span class="radar-cand-lv" data-lv="${escapeAttr(lv)}">${escapeHtml(lv)}</span>` +
      `<span class="radar-cand-meaning">${escapeHtml(oneLine(c.meaning))}</span>` +
      `<span class="radar-cand-freq">×${c.freq}</span>` +
      `</label>`;
  }).join('');
  // v1.7.0：批量入库候选预筛统一走 selectRadarBatchSaveCandidates（等级过滤 + 词次降序 + 50 词截断）
  const batchTargets = selectRadarBatchSaveCandidates(an.unlearnedCandidates, { levels: ['N1', 'N2'], maxWords: 50 });
  const batchN = batchTargets.length;
  // 1.6.6：口语纯假名词经内建词典智能定级的词数徽标（colloquialResolvedCount>0 才渲染）
  const colloquialBadge = an.colloquialResolvedCount > 0
    ? `<span class="radar-colloquial-badge" title="纯假名口语词经内建口语词典智能定级（词典未收录亦可分级）">🗣️ 口语智能定级 ${an.colloquialResolvedCount} 词</span>`
    : '';
  body.innerHTML =
    `<div class="radar-head">` +
    `<div class="radar-title-row"><span class="radar-badge">${escapeHtml(an.difficultyLabel)}</span>` +
    `<b class="radar-score">难度 ${an.difficultyScore}</b>` +
    colloquialBadge +
    `<span class="radar-meta">${escapeHtml(String(res.title || ''))} · 总词次 ${escapeHtml(String(res.totalTokens || an.totalTokens))} · 去重 ${escapeHtml(String(res.uniqueWords || an.uniqueCount))}</span></div>` +
    `<div class="radar-bars">${bars}</div>` +
    `<div class="radar-actions"><button class="btn primary" id="radar-batch-save-btn" ${batchN ? '' : 'disabled'} title="把本篇未收藏的 N1/N2 生词批量加入生词本（单事务 16 桶归并）">⚡ 一键将本篇 N1/N2 生词加入生词本${batchN ? `（${batchN}）` : ''}</button>` +
    `<button class="btn ghost" id="radar-rescan" title="重新扫描当前页">↻ 重扫</button></div>` +
    `</div>` +
    `<div class="radar-cands">${candRows || '<p class="empty">本篇没有可预警的生词（都已收藏或页面无正文）</p>'}</div>`;
  renderGrammarBreakdownPanel(an); // 1.6.7：📐 句型分布雷达（#article-grammar-breakdown）
  // v1.6.9：⚡ 批量查词直连补齐缺释义词（BATCH_LOOKUP_WORDS 单次往返；旧环境自动回退/免打扰）
  try { enrichRadarBatchLookup(res).catch(() => {}); } catch (_) {}
}

// ===== 1.6.7 📐 句型分布雷达（Grammar Breakdown，Round17 分工C，冻结协议 §1 契约3）=====
// analyzeArticleDifficulty.grammarBreakdown → 📐 复合句型 M 处（K 种）徽标 + N1~N4 句型明细
// 胶囊列表（句型 / JLPT 等级 / 中文释义 / 频次）；零命中渲染友好空态。
function renderGrammarBreakdownPanel(an) {
  const el = $('article-grammar-breakdown');
  if (!el) return;
  const gb = (an && an.grammarBreakdown) || null;
  const items = gb && Array.isArray(gb.items) ? gb.items : [];
  if (!gb || !gb.totalChunks || !items.length) {
    el.innerHTML = '<p class="gram-breakdown-empty">📐 复合句型：本篇未命中 N1~N4 复合句型词块</p>';
    return;
  }
  const pills = items.slice(0, 14).map((g) =>
    '<span class="gram-chunk-pill" data-lv="' + escapeHtml(String(g.jlpt || '')) + '" title="' +
    escapeHtml(String((g.meaning || '') + '（出现 ' + g.count + ' 次）')) + '">' +
    escapeHtml(String(g.pattern || g.canonical || '')) +
    '<i class="gram-chunk-lv">' + escapeHtml(String(g.jlpt || '')) + '</i>' +
    '<em class="gram-chunk-mean">' + escapeHtml(oneLine(g.meaning || '')) + '</em>' +
    '<b class="gram-chunk-n">×' + Number(g.count || 0) + '</b></span>'
  ).join('');
  const bl = gb.byLevel || {};
  el.innerHTML =
    '<div class="gram-breakdown-head">' +
    '<span class="gram-breakdown-badge">📐 复合句型 ' + Number(gb.totalChunks) + ' 处</span>' +
    '<span class="gram-breakdown-sub">' + Number(gb.uniqueChunks) + ' 种 · ' +
    'N1×' + Number(bl.N1 || 0) + ' N2×' + Number(bl.N2 || 0) +
    ' N3×' + Number(bl.N3 || 0) + ' N4×' + Number(bl.N4 || 0) + '</span></div>' +
    '<div class="gram-chunk-pills">' + pills + '</div>';
}

// v1.6.7：句型雷达渲染器导出（E2E / 单测直调）
globalThis.__JP_SIDEPANEL_RADAR__ = { renderGrammarBreakdownPanel };

// ===== v1.6.9 ⚡ 文章透视批量查词直连（Round19 分工C，冻结协议 §2.2 契约2）=====
// 短板③ 收口：侧栏候选词不再逐词 LOOKUP 串行往返，一次 BATCH_LOOKUP_WORDS 由 SW 按分片桶
// 预分组合并读取（80 词冷启动 20s+ → <2s）。SW 缺席（旧端点/测试桩返回空或 ok!==true）时
// 无缝回退逐词 LOOKUP（{ type:'LOOKUP', text: word } 契约口径），Mock 环境与既有单测 100% 兼容。
// @param {string[]} candidateWords 候选词数组（去重清洗，截断上限 100 词）
// @param {Function} [sendMessageFn] 出站函数（默认 chrome.runtime.sendMessage，测试可注入桩）
// @returns {{ok:boolean, results:Object, stats:Object, mode:'batch'|'fallback'|'empty'}}
//          results[word] = 词典条目对象或 null；stats 契约字段
//          { requestedCount, uniqueCount, hitCount, cacheHits, shardReads, durationMs }
async function lookupArticleCandidatesBatch(candidateWords, sendMessageFn) {
  const send = typeof sendMessageFn === 'function'
    ? sendMessageFn
    : (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage
        ? chrome.runtime.sendMessage.bind(chrome.runtime)
        : null);
  const words = [];
  const seen = new Set();
  for (const raw of (Array.isArray(candidateWords) ? candidateWords : [])) {
    const w = String(raw == null ? '' : raw).trim();
    if (!w || seen.has(w)) continue; // 非空清洗 + 首次出现序去重
    seen.add(w);
    words.push(w);
    if (words.length >= 100) break; // 冻结协议 §2.2 截断上限 100 词
  }
  const t0 = Date.now();
  const baseStats = (mode, hitCount) => ({
    requestedCount: Array.isArray(candidateWords) ? candidateWords.length : words.length,
    uniqueCount: words.length,
    hitCount: hitCount || 0,
    cacheHits: 0,
    shardReads: mode === 'fallback' ? words.length : 0,
    durationMs: Math.max(1, Date.now() - t0),
  });
  if (!words.length || !send) {
    return { ok: false, results: {}, stats: baseStats('none'), mode: 'empty' };
  }
  let res = null;
  try { res = await send({ type: 'BATCH_LOOKUP_WORDS', words: words, includeExamples: false }); } catch (_) { res = null; }
  if (res && res.ok && res.results && typeof res.results === 'object') {
    const results = {};
    let hitCount = 0;
    for (const w of words) {
      const entry = res.results[w];
      results[w] = (entry && typeof entry === 'object') ? entry : null;
      if (results[w]) hitCount++;
    }
    const stats = Object.assign(baseStats('batch', hitCount), (res.stats && typeof res.stats === 'object') ? res.stats : {});
    return { ok: true, results: results, stats: stats, mode: 'batch' };
  }
  // 优雅降级兜底：逐词 LOOKUP（旧 SW / 测试桩），聚合出契约 stats（每词一次独立分片读）
  const results = {};
  let hitCount = 0;
  for (const w of words) {
    let r = null;
    try { r = await send({ type: 'LOOKUP', text: w }); } catch (_) { r = null; }
    results[w] = (r && r.ok && r.entry && typeof r.entry === 'object')
      ? r.entry
      : (r && r.ok && (r.meaning != null || r.kana != null || r.jlpt != null)
          ? { word: w, reading: String(r.kana || ''), meaning: String(r.meaning || ''), jlpt: r.jlpt }
          : null);
    if (results[w]) hitCount++;
  }
  return { ok: true, results: results, stats: baseStats('fallback', hitCount), mode: 'fallback' };
}

// ⚡ 雷达批量直连渲染增强（renderRadar 末尾 fire-and-forget，绝不阻塞主渲染）：
// 1) 候选中词典缺释义的词（≤40）走 lookupArticleCandidatesBatch 补齐 meaning/reading；
// 2) #radar-body 落 data-batch-lookup-ms（耗时）/ data-batch-lookup-mode（batch|fallback）；
// 3) 雷达头部追加 ⚡ 分片合并读取徽标（N词/N次分片读/Nms）。沙箱 querySelectorAll 空实现自动免更新。
async function enrichRadarBatchLookup(res) {
  const body = $('radar-body');
  if (!body || !res || !Array.isArray(res.candidates)) return;
  const missing = res.candidates
    .filter((c) => c && c.word && !String(c.meaning || '').trim())
    .map((c) => c.word)
    .slice(0, 40); // 缺释义词补齐上限：批量 1 次往返；旧环境单查回退也保持轻量
  const out = await lookupArticleCandidatesBatch(missing);
  try {
    body.dataset.batchLookupMs = String((out.stats && out.stats.durationMs) || 0);
    body.dataset.batchLookupMode = out.mode;
    const enriched = out.results || {};
    const rows = typeof body.querySelectorAll === 'function' ? body.querySelectorAll('.radar-cand') : [];
    for (const row of rows) {
      const word = row && row.getAttribute ? row.getAttribute('data-radar-word') : null;
      const hit = word && enriched[word];
      if (!hit || typeof hit !== 'object') continue;
      const meanEl = row.querySelector ? row.querySelector('.radar-cand-meaning') : null;
      if (meanEl && !meanEl.textContent.trim() && String(hit.meaning || '').trim()) {
        meanEl.textContent = oneLine(hit.meaning);
      }
      const wordEl = row.querySelector ? row.querySelector('.pk-kana') : null;
      if (wordEl && !wordEl.textContent.trim() && String(hit.reading || '').trim()) {
        wordEl.textContent = hit.reading;
      }
    }
    const head = body.querySelector ? body.querySelector('.radar-head') : null;
    if (head && out.stats && out.stats.uniqueCount > 0) {
      const chip = document.createElement('span');
      chip.className = 'radar-batch-badge';
      chip.title = '⚡ 批量查词直连（BATCH_LOOKUP_WORDS 分片合并，' +
        (out.mode === 'batch' ? '批量通道' : '单查回退') + '）';
      chip.textContent = '⚡ ' + out.stats.uniqueCount + '词 / ' + out.stats.shardReads + '次分片读 / ' +
        out.stats.durationMs + 'ms';
      head.appendChild(chip);
    }
  } catch (_) { /* 渲染增强失败不影响主雷达 */ }
}
globalThis.__JP_SIDEPANEL_RADAR__.lookupArticleCandidatesBatch = lookupArticleCandidatesBatch;

// ===== v1.7.0 ⚡ 文章透视秒级批量入库（Round20 分工C，冻结协议 §2.4 契约2）=====
// 短板⑤ 收口：透视底部「一键批量入库」不再循环逐词 SAVE_WORD（30~50 词触发数十次存储锁
// 竞争），改走 SW 新端点 BATCH_SAVE_WORDS 单事务 16 桶归并落盘。SW 缺席（旧端点/通道异常/
// 响应非 ok）时无缝降级为逐词 SAVE_WORD 循环，100% 向下兼容。
// @param {Array<object>} candidates 候选词（word/reading/meaning/jlpt/sampleSentence/freq…）
// @param {Function} [sendMessageFn] 出站函数（默认 chrome.runtime.sendMessage，测试可注入桩）
// @param {{defaultTags?: string[], sourceTitle?: string, sourceUrl?: string}} [options={}]
// @returns {Promise<{ok:boolean, mode:'batch'|'fallback-single', addedCount:number,
//                     updatedCount:number, totalProcessed:number, elapsedMs:number}>}
export async function batchSaveRadarWords(candidates, sendMessageFn, options = {}) {
  const opts = (options && typeof options === 'object') ? options : {};
  const send = typeof sendMessageFn === 'function'
    ? sendMessageFn
    : (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage
        ? chrome.runtime.sendMessage.bind(chrome.runtime)
        : null);
  const defaultTags = Array.isArray(opts.defaultTags) && opts.defaultTags.length
    ? opts.defaultTags : ['文章透视'];
  const sourceTitle = String(opts.sourceTitle || '').slice(0, 200);
  const sourceUrl = String(opts.sourceUrl || '').slice(0, 500);
  const t0 = Date.now();
  const idle = (ok, mode, added, updated) => ({
    ok: ok, mode: mode, addedCount: added, updatedCount: updated,
    totalProcessed: added + updated, elapsedMs: Math.max(0, Date.now() - t0),
  });
  // 词条规范化 → BATCH_SAVE_WORDS words 契约（word/reading/romaji/meaning/jlpt/pos/
  // contextSentence/sourceTitle/sourceUrl/tags），空词头清洗 + 首现序去重
  const words = [];
  const seen = new Set();
  for (const c of (Array.isArray(candidates) ? candidates : [])) {
    const w = String((c && c.word) || '').trim().slice(0, 80);
    if (!w || seen.has(w)) continue;
    seen.add(w);
    const rawTags = Array.isArray(c && c.tags) ? c.tags : [];
    words.push({
      word: w,
      reading: String((c && c.reading) || '').trim().slice(0, 80),
      romaji: String((c && c.romaji) || '').trim(),
      meaning: String((c && c.meaning) || '').trim(),
      jlpt: String((c && c.jlpt) || '').trim(),
      pos: String((c && c.pos) || '').trim(),
      contextSentence: String((c && (c.sampleSentence || c.contextSentence || c.sentence)) || '').slice(0, 500),
      sourceTitle: sourceTitle,
      sourceUrl: sourceUrl,
      tags: rawTags.map((t) => String(t == null ? '' : t).trim()).filter(Boolean).slice(0, 12),
    });
  }
  if (!words.length || !send) return idle(true, 'batch', 0, 0); // 空列表短路：零出站
  // 批量通道：单次 BATCH_SAVE_WORDS 往返（SW 单 withVocabLock 事务 16 桶归并）
  let res = null;
  try { res = await send({ type: 'BATCH_SAVE_WORDS', words: words, defaultTags: defaultTags, source: 'sidepanel-radar' }); } catch (_) { res = null; }
  if (res && res.ok === true) {
    const addedCount = Number(res.addedCount) || 0;
    const updatedCount = Number(res.updatedCount) || 0;
    return {
      ok: true, mode: 'batch', addedCount: addedCount, updatedCount: updatedCount,
      totalProcessed: addedCount + updatedCount,
      elapsedMs: Number(res.elapsedMs) || Math.max(0, Date.now() - t0),
    };
  }
  // 降级兜底：逐词 SAVE_WORD（旧 SW / 通道异常）；未收藏候选按新增计
  let added = 0;
  for (const wd of words) {
    let r = null;
    try {
      r = await send({
        type: 'SAVE_WORD',
        entry: {
          word: wd.word, kana: wd.reading, pos: wd.pos, meaning: wd.meaning,
          senses: [], type: 'word', sentence: wd.contextSentence,
        },
      });
    } catch (_) { r = null; }
    if (r && r.ok) added += 1;
  }
  return idle(added > 0, 'fallback-single', added, 0);
}
globalThis.__JP_SIDEPANEL_RADAR__.batchSaveRadarWords = batchSaveRadarWords;
// v1.6.9：统一从句扫描内核挂载（E2E / 单测直调；dissect 与从句树共用同一套词块豁免步长内核）
globalThis.__JP_SIDEPANEL_RADAR__.scanProtectedClauseBoundaries = scanProtectedClauseBoundaries;

// ===== v1.7.1（Round21 分工C）文章透视批量入库摘要持久化回显（冻结协议 §2.4 契约3，闭环 NS-4）=====
// SW 执行 BATCH_SAVE_WORDS 后会把 8 字段摘要落盘 chrome.storage.local 的 jpBatchSaveLastSummary；
// 侧栏初始化、切换至文章透视面板（openRadar）、批量入库完成后读取该键并渲染至
// #radar-last-batch-summary（「上次批量入库：新增 X 词 / 更新 Y 词（耗时 Zms）」）。
// @param {Object|null} summaryObj jpBatchSaveLastSummary 快照（8 字段契约或 null）
// @returns {{hasSummary:boolean, text:string, addedCount:number, updatedCount:number, elapsedMs:number}}
export function hydrateRadarLastBatchSummary(summaryObj) {
  const s = (summaryObj && typeof summaryObj === 'object') ? summaryObj : null;
  if (s && s.ok === true) {
    const addedCount = Number(s.addedCount) || 0;
    const updatedCount = Number(s.updatedCount) || 0;
    const elapsedMs = Number(s.elapsedMs) || 0;
    return {
      hasSummary: true,
      text: '上次批量入库：新增 ' + addedCount + ' 词 / 更新 ' + updatedCount + ' 词（耗时 ' + elapsedMs + 'ms）',
      addedCount: addedCount,
      updatedCount: updatedCount,
      elapsedMs: elapsedMs,
    };
  }
  return { hasSummary: false, text: '上次批量入库：暂无记录', addedCount: 0, updatedCount: 0, elapsedMs: 0 };
}
globalThis.__JP_SIDEPANEL_RADAR__.hydrateRadarLastBatchSummary = hydrateRadarLastBatchSummary;

// DOM 回显：storage.local 读取（缺席/异常一律按无记录兜底）→ #radar-last-batch-summary 文案 +
// data-has-summary 标记。三处触发：模块初始化 / openRadar（切回文章透视面板）/ 批量入库完成后。
async function refreshRadarLastBatchSummary() {
  let summary = null;
  try {
    const cur = await chrome.storage.local.get('jpBatchSaveLastSummary');
    summary = (cur && cur.jpBatchSaveLastSummary) || null;
  } catch (_) { summary = null; }
  const out = hydrateRadarLastBatchSummary(summary);
  const el = $('radar-last-batch-summary');
  if (el) {
    el.textContent = out.text;
    el.dataset.hasSummary = out.hasSummary ? '1' : '0';
  }
  return out;
}
globalThis.__JP_SIDEPANEL_RADAR__.refreshRadarLastBatchSummary = refreshRadarLastBatchSummary;

// ===== v1.7.2（Round22 分工C）错题本最近一次导出摘要持久化回显（冻结协议 §2.2）=====
// practice.js 的 prExportMistakeLog 导出成功后把 { format, exportedCount, byteLength,
// exportedAt } 落盘 jpMistakeLastExportSummary（practice.js 写端）；侧栏初始化时读取并在
// #practice-mistake-export-status 回显「上次导出：TSV N 条（X.X KB）」，与 practice.js 渲染
// 视图的现查现写口径一致（同一节点，双端同文案）。
// @param {Object|null} summaryObj jpMistakeLastExportSummary 快照（4 字段契约或 null）
// @returns {{hasSummary:boolean, text:string, format:string, exportedCount:number,
//            byteLength:number}}
export function hydrateMistakeLastExportSummary(summaryObj) {
  const s = (summaryObj && typeof summaryObj === 'object') ? summaryObj : null;
  if (s && (s.format === 'tsv' || s.format === 'csv') && Number(s.exportedCount) > 0) {
    const n = Number(s.exportedCount) || 0;
    const bytes = Number(s.byteLength) || 0;
    const kb = bytes / 1024;
    const sizeText = kb >= 1 ? kb.toFixed(1) + ' KB' : bytes + ' B';
    return {
      hasSummary: true,
      text: '上次导出：' + String(s.format).toUpperCase() + ' ' + n + ' 条（' + sizeText + '）',
      format: String(s.format),
      exportedCount: n,
      byteLength: bytes,
    };
  }
  return { hasSummary: false, text: '尚未导出错题本', format: '', exportedCount: 0, byteLength: 0 };
}
globalThis.__JP_SIDEPANEL_RADAR__.hydrateMistakeLastExportSummary = hydrateMistakeLastExportSummary;

// DOM 回显：storage.local 读取（缺席/异常一律按无记录兜底）→ #practice-mistake-export-status
async function refreshMistakeLastExportSummary() {
  let summary = null;
  try {
    const cur = await chrome.storage.local.get('jpMistakeLastExportSummary');
    summary = (cur && cur.jpMistakeLastExportSummary) || null;
  } catch (_) { summary = null; }
  const out = hydrateMistakeLastExportSummary(summary);
  const el = $('practice-mistake-export-status');
  if (el) el.textContent = out.text;
  return out;
}
globalThis.__JP_SIDEPANEL_RADAR__.refreshMistakeLastExportSummary = refreshMistakeLastExportSummary;

// 面板交互：⚡ 批量加词（v1.7.0 走 BATCH_SAVE_WORDS 单事务入库，SW 缺席自动降级逐词
// SAVE_WORD 100% 向下兼容）+ ↻ 重扫；完成后 #radar-batch-save-status 徽标反馈 + refresh 重渲染。
// 勾选仅作展示口径——批量统一收未收藏 N1/N2（selectRadarBatchSaveCandidates 预筛，上限 50 词）
$('radar-body').addEventListener('click', async (ev) => {
  if (ev.target.closest('#radar-rescan')) {
    ev.stopPropagation();
    openRadar(true);
    return;
  }
  // #radar-batch-save-btn：Round20 冻结契约 ID；#radar-batch 为旧 ID 兼容选择器
  const batch = ev.target.closest('#radar-batch-save-btn, #radar-batch');
  if (!batch || batch.disabled) return;
  ev.stopPropagation();
  const scan = radarData;
  if (!scan) return;
  const an = analyzeArticleDifficulty(radarTokens(scan), list);
  const targets = selectRadarBatchSaveCandidates(an.unlearnedCandidates, { levels: ['N1', 'N2'], maxWords: 50 });
  if (!targets.length) {
    toast('本篇没有可加入的 N1/N2 新词');
    return;
  }
  batch.disabled = true;
  const saveRes = await batchSaveRadarWords(targets, null, {
    defaultTags: ['文章透视'],
    sourceTitle: String(scan.title || ''),
    sourceUrl: String(scan.url || ''),
  });
  const n = saveRes.totalProcessed;
  if (n > 0) {
    toast(saveRes.mode === 'batch'
      ? `⚡ 已把本篇 ${n} 个 N1/N2 生词批量入库（新增 ${saveRes.addedCount} · 更新 ${saveRes.updatedCount}，单事务 ${saveRes.elapsedMs}ms）`
      : `⚡ 已把本篇 ${n} 个 N1/N2 生词加入生词本（逐词兼容模式，进今日学习队列）`);
  } else {
    toast('批量入库未命中：SW 通道不可用且逐词回退全部失败');
  }
  const status = $('radar-batch-save-status');
  if (status) {
    status.textContent = saveRes.mode === 'batch'
      ? `⚡ 批量入库完成：新增 ${saveRes.addedCount} 词 · 更新 ${saveRes.updatedCount} 词（${saveRes.elapsedMs}ms）`
      : `⚡ 批量入库完成（逐词兼容模式）：入库 ${n} 词`;
    status.classList.remove('hidden');
  }
  refreshRadarLastBatchSummary(); // v1.7.1：批量入库完成后回显 SW 落盘的最新事务摘要（NS-4 闭环）
  radarData = null; // 词表已变，重扫以刷新 isSaved 标记
  await refresh();
  openRadar(true);
});

$('btn-radar').addEventListener('click', () => openRadar(true));
$('btn-radar-back').addEventListener('click', () => setView('home'));

// 1.6.6 本篇词表一键导出（冻结协议 §2.2 契约6）：
//   📥 CSV → exportArticleVocabTable(lastArticleAnalysis,'csv') → downloadText 落盘；
//   📋 Markdown → 剪贴板写入，clipboard 不可用时降级为 Markdown 文件下载（零爆雷）。
// 未扫描当前页（lastArticleAnalysis 为空）时点击给出引导提示，不产出空文件。
$('btn-export-article-csv').addEventListener('click', () => {
  if (!lastArticleAnalysis) {
    toast('请先点击 📡 扫描当前页，生成本篇词表后再导出');
    return;
  }
  const csv = exportArticleVocabTable(lastArticleAnalysis, 'csv');
  downloadText(`本篇生词表_${stamp()}.csv`, csv, 'text/csv;charset=utf-8');
  toast('📥 已导出本篇 CSV 词表');
});
$('btn-export-article-md').addEventListener('click', async () => {
  if (!lastArticleAnalysis) {
    toast('请先点击 📡 扫描当前页，生成本篇词表后再导出');
    return;
  }
  const md = exportArticleVocabTable(lastArticleAnalysis, 'markdown');
  try {
    await navigator.clipboard.writeText(md);
    toast('📋 已复制本篇 Markdown 词表');
  } catch (_) {
    downloadText(`本篇生词表_${stamp()}.md`, md, 'text/markdown;charset=utf-8');
    toast('剪贴板不可用，已改为下载 Markdown 文件');
  }
});

// ===== P2-2 词书中心（任务Y）=====
// 数据：GET_DECKS（SW 懒加载 src/data/decks.json，失败回落 fixtures）
// 进度：chrome.storage.local['jpDeckProgress']
//   { current: 'n3', done: { 'n3-u01': 1 }, unitIdx: { 'n3': 2 } }
//   —— current = 当前词书 id（空 = 走生词本）；done = 已完成单元（键 {deckId}-u{两位单元号}，单元号 1 起）
//   —— unitIdx = 每本书进行到的单元序号（0 起）
// 题型模块（practice.js）读同一份进度，做「✏ 练本单元」的数据来源。
// DECK_PROGRESS_KEY / deckProgress 声明在文件头部模块变量区（refresh 冷启动引导需要，防 TDZ）
let deckData = null; // [{id,name,level,desc,units:[[词,...],...]}]
let deckView = { mode: 'shelf', deckId: null }; // shelf=书架 / units=单元列表

function unitKey(deckId, idx) {
  return deckId + '-u' + String(idx + 1).padStart(2, '0');
}

async function loadDeckProgress() {
  try {
    const d = await chrome.storage.local.get(DECK_PROGRESS_KEY);
    const p = (d && d[DECK_PROGRESS_KEY]) || null;
    deckProgress = {
      current: (p && p.current) || null,
      done: (p && p.done) || {},
      unitIdx: (p && p.unitIdx) || {},
    };
  } catch (_) {}
  return deckProgress;
}

async function saveDeckProgress(next) {
  deckProgress = {
    current: (next && next.current) || null,
    done: (next && next.done) || {},
    unitIdx: (next && next.unitIdx) || {},
  };
  try {
    await chrome.storage.local.set({ [DECK_PROGRESS_KEY]: deckProgress });
  } catch (_) {}
  return deckProgress;
}

async function ensureDeckData() {
  if (deckData) return deckData;
  const res = await msg({ type: 'GET_DECKS' });
  deckData = (res && Array.isArray(res.decks)) ? res.decks : [];
  return deckData;
}

function deckById(id) {
  return (deckData || []).find((d) => d.id === id) || null;
}

function deckUnitCount(deck) {
  return (deck && Array.isArray(deck.units)) ? deck.units.length : 0;
}

function deckUnitWords(deck, idx) {
  const u = deck && deck.units ? deck.units[idx] : null;
  return Array.isArray(u) ? u : [];
}

// 生词本词 → 条目（用于「已收藏且复习过」判定）
function vocabWordMap() {
  const m = new Map();
  for (const x of list) m.set(deckNorm(x.word), x);
  return m;
}

// 词形归一：与 SW normalizeWord 对齐（去首尾非字母数字/长音符），避免同词重复入库
function deckNorm(w) {
  return String(w || '')
    .trim()
    .replace(/^[^\p{L}\p{N}ー々〆]+|[^\p{L}\p{N}ー々〆]+$/gu, '')
    .slice(0, 80);
}

// 单元完成判定：该单元全部词已收藏且 reviews>0 → 视为完成
function unitLearned(deck, idx, vmap) {
  const words = deckUnitWords(deck, idx);
  if (!words.length) return false;
  const m = vmap || vocabWordMap();
  return words.every((w) => {
    const it = m.get(deckNorm(w));
    return !!(it && (it.reviews || 0) > 0);
  });
}

function deckCurIdx(deck) {
  const v = deckProgress.unitIdx[deck.id];
  return Number.isFinite(Number(v)) ? Number(v) : 0;
}

// 单元状态：done / cur / next / locked（顺序解锁：只允许点 已完成+当前+下一个）
function unitState(deck, idx, vmap) {
  if (deckProgress.done[unitKey(deck.id, idx)] || unitLearned(deck, idx, vmap)) return 'done';
  const cur = deckCurIdx(deck);
  if (idx === cur) return 'cur';
  if (idx === cur + 1) return 'next';
  return 'locked';
}

function deckLevelBadge(level) {
  const lv = Number(level);
  return lv >= 1 && lv <= 5 ? 'N' + lv : '📰';
}

function deckWordsTotal(deck) {
  let n = 0;
  for (const u of deck.units || []) n += (Array.isArray(u) ? u.length : 0);
  return n;
}

// —— 书架页 ——
function renderDeckShelf() {
  const books = deckData || [];
  const vmap = vocabWordMap();
  const cards = books.map((b) => {
    const total = deckUnitCount(b);
    let done = 0;
    for (let i = 0; i < total; i++) {
      if (deckProgress.done[unitKey(b.id, i)] || unitLearned(b, i, vmap)) done++;
    }
    const isCur = deckProgress.current === b.id;
    return `
      <div class="deck-card" data-deck="${escapeAttr(b.id)}">
        <div class="dk-top">
          <span class="dk-lv">${escapeHtml(deckLevelBadge(b.level))}</span>
          <span class="dk-name">${escapeHtml(b.name || b.id)}</span>
          ${isCur ? '<span class="dk-tag cur">当前词书</span>' : ''}
        </div>
        <div class="dk-desc">${escapeHtml(b.desc || '')}</div>
        <div class="dk-prog">单元 ${done}/${total} · ${deckWordsTotal(b)} 词</div>
      </div>`;
  }).join('');
  return `<div class="deck-list">${cards || '<div class="empty">暂无词书数据</div>'}</div>`;
}

// —— 单元列表页 ——
function renderDeckUnits(deck) {
  const vmap = vocabWordMap();
  const total = deckUnitCount(deck);
  const rows = [];
  for (let i = 0; i < total; i++) {
    const st = unitState(deck, i, vmap);
    const nw = deckUnitWords(deck, i).length;
    const stHtml =
      st === 'done' ? '<span class="u-st st-done">✓ 完成</span>' :
      st === 'cur' ? '<span class="u-st st-cur">进行中</span>' :
      st === 'next' ? '<span class="u-st st-next">下一个</span>' :
      '<span class="u-st st-lock">🔒 未开锁</span>';
    const acts = st === 'locked' ? '' :
      `<span class="u-acts">
        <button class="btn tiny" data-act="learn" data-deck="${escapeAttr(deck.id)}" data-idx="${i}">▶ 学本单元</button>
        <button class="btn tiny" data-act="practice" data-deck="${escapeAttr(deck.id)}" data-idx="${i}">✏ 练本单元</button>
      </span>`;
    rows.push(
      `<div class="unit-row${st === 'locked' ? ' locked' : ''}" data-deck="${escapeAttr(deck.id)}" data-idx="${i}">
        <div class="u-main">
          <span class="u-no">第 ${i + 1} 单元</span>
          <span class="u-n">${nw} 词</span>
          ${stHtml}
        </div>
        ${acts}
      </div>`
    );
  }
  return `<div class="unit-list">${rows.join('')}</div>`;
}

function renderDecks() {
  const el = $('decks');
  if (!el) return;
  const books = deckData || [];
  const curBook = deckProgress.current ? deckById(deckProgress.current) : null;
  const srcLabel = curBook
    ? `${curBook.name || curBook.id} · 第 ${deckCurIdx(curBook) + 1} 单元`
    : '生词本';  const backBtn = deckView.mode === 'units'
    ? '<button class="btn ghost" id="decks-back">← 返回书架</button>'
    : '';
  const head = `
    <div class="decks-head">
      ${backBtn}
      <div class="decks-head-main">
        <div class="decks-title">📖 词书中心</div>
        <div class="decks-src">今日新词来源：<b>${escapeHtml(srcLabel)}</b></div>
      </div>
      <button class="btn" id="decks-clear" ${deckProgress.current ? '' : 'disabled'}>未选词书（用生词本）</button>
    </div>`;
  const body = deckView.mode === 'units' && deckView.deckId
    ? (deckById(deckView.deckId) ? renderDeckUnits(deckById(deckView.deckId)) : renderDeckShelf())
    : renderDeckShelf();
  el.innerHTML = head + body;
  if (deckView.mode === 'units') {
    const b = $('decks-back');
    if (b) b.addEventListener('click', function () {
      deckView = { mode: 'shelf', deckId: null };
      renderDecks();
    });
  }
  const cl = $('decks-clear');
  if (cl) {
    cl.addEventListener('click', async function () {
      await saveDeckProgress({ current: null, done: deckProgress.done, unitIdx: deckProgress.unitIdx });
      renderDecks();
      renderHero();
    });
  }
}

// 设当前单元（1.4.8：跳单元不再把未学的上一单元标 done——只有全部词学过才算完成）
async function setCurrentUnit(deckId, idx) {
  const p = await loadDeckProgress();
  const unitIdx = Object.assign({}, p.unitIdx);
  const done = Object.assign({}, p.done);
  const prev = Number.isFinite(Number(unitIdx[deckId])) ? Number(unitIdx[deckId]) : 0;
  if (idx > prev) {
    const deck = deckById(deckId);
    if (deck && unitLearned(deck, prev)) done[unitKey(deckId, prev)] = 1;
  }
  unitIdx[deckId] = idx;
  await saveDeckProgress({ current: deckId, done, unitIdx });
  return deckProgress;
}

// 单元全完成（该单元全部词已收藏且 reviews>0）→ 自动记 done 并推进到下一单元
async function syncUnitCompletion(deckId) {
  const deck = deckById(deckId);
  if (!deck) return;
  const p = await loadDeckProgress();
  const idx = deckCurIdx(deck);
  if (!unitLearned(deck, idx)) return;
  const done = Object.assign({}, p.done);
  const unitIdx = Object.assign({}, p.unitIdx);
  const key = unitKey(deckId, idx);
  if (done[key]) return;
  done[key] = 1;
  const total = deckUnitCount(deck);
  if (idx + 1 < total) unitIdx[deckId] = idx + 1; // 还有下一单元 → 推进
  await saveDeckProgress({ current: p.current || deckId, done, unitIdx });
}

// 词书中心入口（首页按钮 / 冷启动引导按钮共用，1.4.5 任务U）
async function openDecks() {
  setView('decks');
  await loadDeckProgress();
  await ensureDeckData();
  renderDecks();
}
$('btn-decks').addEventListener('click', openDecks);

$('decks').addEventListener('click', async function (ev) {
  const card = ev.target.closest('[data-deck]');
  const act = ev.target.closest('[data-act]');
  if (act) {
    ev.stopPropagation();
    const deckId = act.dataset.deck;
    const idx = Number(act.dataset.idx);
    await setCurrentUnit(deckId, idx);
    renderDecks();
    renderHero();
    if (act.dataset.act === 'learn') {
      setView('home');
    } else {
      // 题型模块监听：jp:practice（你只发事件，不碰题型逻辑）
      window.dispatchEvent(new CustomEvent('jp:practice', { detail: { deckId, unitIdx: idx } }));
    }
    return;
  }
  if (card && !ev.target.closest('button')) {
    deckView = { mode: 'units', deckId: card.dataset.deck };
    renderDecks();
  }
});

// —— 今日队列打通：当前词书单元的新词优先入队 ——
// 规则（定死）：
//   若 jpDeckProgress.current 存在 → startStudy 先把当前单元中「未收藏的词」按序
//   SAVE_WORD（至多当日新词配额）→ await refresh() → buildTodayQueue（新收藏词即未学词，
//   自动入队）；配额有余再由生词本未学词补足。
//   防死循环：SAVE_WORD→refresh 只做一次，不递归。
async function prepareDeckNewWords(t) {
  if (!deckProgress.current) return [];
  // ① 单元全完成（全部词已收藏且 reviews>0）→ 记 done 并推进到下一单元
  await syncUnitCompletion(deckProgress.current);
  const deck = deckById(deckProgress.current);
  if (!deck) return [];
  const idx = deckCurIdx(deck);
  const words = deckUnitWords(deck, idx);
  if (!words.length) return [];
  const quota = Math.max(0, (studyCfg.dailyNew || 0) - ((t && t.new) || 0));
  if (quota > 0) {
    const have = vocabWordMap();
    const toSave = [];
    for (const w of words) {
      if (toSave.length >= quota) break;
      const k = deckNorm(w);
      if (!k || have.has(k)) continue;
      toSave.push(k);
    }
    for (const w of toSave) {
      await msg({
        type: 'SAVE_WORD',
        entry: { word: w, kana: '', pos: '', meaning: '', senses: [], type: 'word' },
      });
    }
    if (toSave.length) await refresh(); // 只做一次，不递归
  }
  return words.map(deckNorm).filter(Boolean);
}

// ===== v1.7.6（Round26 分工C）#sp-sync-alert-banner 轻量同步感知提醒条 =====
// GET_SYNC_STATUS（Track A 冻结端点）消费端：is-offline-queued → 琥珀「离线待同步 · 队列 N 条」
// / is-conflict → 红「同步冲突 N 条待决」+「前往冲突面板」一键跳转 Options；已同步/同步中/
// 端点缺席（Track A 未合流）→ 隐藏。「知道了」就地收起（会话内记忆，不消除待同步状态）。
// 刷新时机：侧栏 init + storage.onChanged（jpVocab_ 前缀 / jpSyncQueue 等同步键变更）+
// navigator.onLine 恢复（online 事件）+ visibilitychange 回前台。端点异常全程兜底不爆雷。

// 会话内「知道了」收起记忆（按 tone 记忆，冲突与待同步分开收起）
const spSyncAlertDismissed = { queued: false, conflict: false };

// GET_SYNC_STATUS 响应归一（多键名容错的单消费端镜像；非法响应 → null）
export function normalizeSyncStatusForBanner(resp) {
  if (!resp || typeof resp !== 'object' || Array.isArray(resp)) return null;
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null; };
  const state = String(resp.state || (resp.status && resp.status.state) || '');
  const queueDepth = num(resp.queueDepth != null ? resp.queueDepth : (resp.pendingCount != null ? resp.pendingCount
    : (resp.status && resp.status.queueDepth)));
  const rawConflicts = resp.conflictPending || resp.conflicts || resp.pendingConflicts;
  const conflictCount = Array.isArray(rawConflicts) ? rawConflicts.length : num(resp.conflictCount);
  const isConflict = state === 'CONFLICT_PENDING' || (conflictCount != null && conflictCount > 0);
  const isQueued = state === 'BACKOFF_WAIT' || state === 'FAILED_EXHAUSTED' || (queueDepth != null && queueDepth > 0);
  return { state, queueDepth, conflictCount, isConflict, isQueued };
}

// 提醒条状态计算（纯函数，单测直调）：norm → { show, tone, text }
export function spSyncAlertState(norm, dismissed) {
  const dis = dismissed || spSyncAlertDismissed;
  const n = norm && (norm.isConflict != null || norm.isQueued != null)
    ? norm
    : normalizeSyncStatusForBanner(norm);
  if (n && n.isConflict) {
    const count = n.conflictCount == null ? '' : ' ' + n.conflictCount + ' 条';
    const text = '⚠️ 同步冲突' + count + '待决：请到设置页逐条裁决（保留本地 / 采纳远端 / 智能合并）';
    return { show: !dis.conflict, tone: 'conflict', text, jump: true };
  }
  if (n && n.isQueued) {
    const depth = n.queueDepth == null ? '' : n.queueDepth + ' 条';
    const text = '⏳ 当前离线 / 弱网：' + depth + ' 词条变更待同步（网络恢复后后台自动补发，无需手动操作）';
    return { show: !dis.queued, tone: 'queued', text, jump: false };
  }
  return { show: false, tone: 'queued', text: '', jump: false };
}

// DOM 刷新（doc 注入式，测试沙箱可传 fakeDoc）
export function renderSyncAlertBanner(doc, alertState) {
  const d = doc || document;
  const st = alertState && typeof alertState === 'object' ? alertState : { show: false, tone: 'queued', text: '' };
  const banner = d.getElementById('sp-sync-alert-banner');
  if (!banner) return st;
  const textEl = d.getElementById('sp-sync-alert-text');
  const actionEl = d.getElementById('sp-sync-alert-action');
  if (textEl) textEl.textContent = st.text || '';
  if (actionEl) {
    actionEl.classList.toggle('hidden', !st.jump);
    actionEl.textContent = st.jump ? '前往冲突面板' : '';
  }
  banner.setAttribute('data-tone', st.tone || 'queued');
  banner.classList.toggle('hidden', !st.show);
  banner.setAttribute('data-visible', st.show ? '1' : '0');
  return st;
}

// 全链路刷新：GET_SYNC_STATUS → 归一 → 状态计算 → 渲染（端点缺席/异常 → 隐藏，绝不爆雷）
export async function refreshSyncAlertBanner() {
  let norm = null;
  try {
    const resp = await msg({ type: 'GET_SYNC_STATUS' });
    norm = normalizeSyncStatusForBanner(resp);
  } catch (_) { norm = null; }
  return renderSyncAlertBanner(document, spSyncAlertState(norm, spSyncAlertDismissed));
}

try {
  const alertActionBtn = $('sp-sync-alert-action');
  if (alertActionBtn) {
    alertActionBtn.addEventListener('click', async () => {
      try { await chrome.runtime.openOptionsPage(); } catch (_) {
        try { chrome.tabs.create({ url: chrome.runtime.getURL('src/options/options.html') }); } catch (_) {}
      }
    });
  }
  const alertDismissBtn = $('sp-sync-alert-dismiss');
  if (alertDismissBtn) {
    alertDismissBtn.addEventListener('click', () => {
      const banner = $('sp-sync-alert-banner');
      const tone = banner ? String(banner.getAttribute('data-tone') || 'queued') : 'queued';
      spSyncAlertDismissed[tone] = true;
      if (banner) banner.classList.add('hidden');
    });
  }
  // 刷新时机三保险：init + storage 变更 + 网络恢复/回前台
  refreshSyncAlertBanner().catch(() => {});
  try {
    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' && area !== 'sync') return;
        const hit = Object.keys(changes || {}).some((k) =>
          k.indexOf('jpVocab_') === 0 || k.indexOf('jpSync') === 0 || k === 'jpPracticeMistakeLog');
        if (hit) refreshSyncAlertBanner().catch(() => {});
      });
    }
  } catch (_) {}
  try {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      // 离线起步：立即渲染一次（GET_SYNC_STATUS 可能静默失败 → 走存储回退态）
      refreshSyncAlertBanner().catch(() => {});
    }
  } catch (_) {}
  try {
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('online', () => { refreshSyncAlertBanner().catch(() => {}); });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') refreshSyncAlertBanner().catch(() => {});
      });
    }
  } catch (_) {}
} catch (_) {}

// 挂载出口（单测/E2E 直调）
if (typeof globalThis !== 'undefined') {
  globalThis.__JP_SIDEPANEL_SYNC_ALERT__ = {
    version: '1.7.6',
    BANNER_ID: 'sp-sync-alert-banner',
    normalizeSyncStatusForBanner,
    spSyncAlertState,
    renderSyncAlertBanner,
    refreshSyncAlertBanner,
    dismissed: spSyncAlertDismissed,
  };
}

// ===== v1.7.7（Round27 分工C）#sp-fsrs-retention-pill FSRS 实时记忆留存胶囊 =====
// 读 16 桶词条复习态（jpVocab_b0..f）+ Options 拟合结果 jpFsrsPersonalizationFit（Options
// __JP_OPTIONS_FSRS_PERSONALIZATION__ 写端，retentionScalar 全局留存校准因子跨端消费），计算：
//   - 实时平均留存率：各有效词条 R(t)=(1+19/81·t/(s·scalar))^(-0.5) 均值（与 SW/Popup 同式）；
//   - 最佳复习窗口：R=0.90 交点 ≈ 稳定度中位数（向上取整天数）；
//   - 今日待复习数：dueAt ≤ now；
//   - 留存健康带：excellent ≥0.9 / healthy ≥0.8 / watch ≥0.7 / critical（与
//     study.js buildFsrsRetentionCurveModel.healthBand 同阈值）。
// 纯函数 spFsrsRetentionState 与 Popup __JP_POPUP_FSRS_HEALTH__.popupFsrsHealthState 同口径
// （两端各自自含实现，入参零突变）。挂载 globalThis.__JP_SIDEPANEL_FSRS_RETENTION__ 供单测/E2E 直调。
(() => {
  const PILL_ID = 'sp-fsrs-retention-pill';
  const FSRS_DAY_MS = 24 * 3600 * 1000;
  const FSRS_FACTOR = 19 / 81;
  const FSRS_VOCAB_BUCKET_KEYS = Array.from({ length: 16 }, (_, i) => 'jpVocab_b' + i.toString(16));
  const FSRS_FIT_STORAGE_KEY = 'jpFsrsPersonalizationFit';

  function fsrsBandOf(retention) {
    const r = Number(retention);
    if (!Number.isFinite(r)) return 'unknown';
    return r >= 0.9 ? 'excellent' : r >= 0.8 ? 'healthy' : r >= 0.7 ? 'watch' : 'critical';
  }

  // 稳定度中位数（有效词条 s 升序取中位；偶数取均值）
  function fsrsMedianS(entries) {
    const arr = entries.map((e) => Number(e && e.s)).filter((x) => Number.isFinite(x) && x > 0).sort((a, b) => a - b);
    if (!arr.length) return 0;
    const mid = Math.floor(arr.length / 2);
    return arr.length % 2 ? arr[mid] : (arr[mid - 1] + arr[mid]) / 2;
  }

  /**
   * 胶囊状态计算（纯函数，单测直调）：vocabEntries（词条数组或 16 桶数组映射）+ fitRecord →
   * { show, band, avgRetention, avgRetentionPct, bestWindowDays, dueCount, tracked, scalar, label }
   *   - tracked：reviews ≥ 1 且 s > 0；0 条 → show:false（不误报）；
   *   - bestWindowDays：max(1, ceil(median s × scalar))（R=0.90 交点 ≈ S·scalar，SW interval 同式）；
   *   - label：'🧠 留存 87.5%（健康） · 最佳复习窗 ≤3 天 · 今日待复习 5 词' 形态。
   */
  function spFsrsRetentionState(vocabEntries, fitRecord, nowMs) {
    const now = Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    const fit = fitRecord && typeof fitRecord === 'object' && !Array.isArray(fitRecord) ? fitRecord : null;
    const scalarRaw = Number(fit && fit.retentionScalar);
    const scalar = Number.isFinite(scalarRaw) && scalarRaw > 0 ? Math.min(3, Math.max(0.3, scalarRaw)) : 1;
    const rawRows = Array.isArray(vocabEntries) ? vocabEntries
      : (vocabEntries && typeof vocabEntries === 'object'
        ? Object.keys(vocabEntries).reduce((acc, k) => (Array.isArray(vocabEntries[k]) ? acc.concat(vocabEntries[k]) : acc), [])
        : []);
    // v2.0 修复：16 桶物理存储行形态为 { s: seq, it: vocabItem }，读取前统一解包 .it
    const rows = rawRows.map((r) => (r && typeof r === 'object' && r.it && typeof r.it === 'object' && !Array.isArray(r.it) ? r.it : r));
    const valid = rows.filter((e) => e && typeof e === 'object' &&
      (Number(e.reviews) || 0) >= 1 && Number.isFinite(Number(e.s)) && Number(e.s) > 0);
    const tracked = valid.length;
    let retSum = 0; let dueCount = 0;
    for (const e of valid) {
      const lastAt = Number(e.lastReviewAt) || 0;
      const tDays = lastAt > 0 ? Math.max(0, (now - lastAt) / FSRS_DAY_MS) : 0;
      retSum += Math.pow(1 + FSRS_FACTOR * (tDays / Math.max(Number(e.s) * scalar, 0.1)), -0.5);
      const due = Number(e.dueAt);
      if (Number.isFinite(due) && due > 0 && due <= now) dueCount++;
    }
    const avgRetention = tracked > 0 ? retSum / tracked : 0;
    const band = tracked > 0 ? fsrsBandOf(avgRetention) : 'unknown';
    const bandLabel = { excellent: '极佳', healthy: '健康', watch: '关注', critical: '预警' }[band] || '';
    const bestWindowDays = tracked > 0 ? Math.max(1, Math.ceil(fsrsMedianS(valid) * scalar)) : 0;
    const show = tracked > 0;
    const label = !show ? ''
      : '🧠 留存 ' + (Math.round(avgRetention * 1000) / 10) + '%（' + bandLabel + '） · 最佳复习窗 ≤' +
        bestWindowDays + ' 天 · 今日待复习 ' + dueCount + ' 词';
    return {
      show, band, avgRetention: Math.round(avgRetention * 10000) / 10000,
      avgRetentionPct: Math.round(avgRetention * 1000) / 10,
      bestWindowDays, dueCount, tracked, scalar, label,
    };
  }

  // DOM 渲染（doc 注入式，测试沙箱可传 fakeDoc）：show=false 时隐藏不误报
  function renderFsrsRetentionPill(doc, state) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const pill = d.getElementById(PILL_ID);
    if (!pill) return;
    const st = state && typeof state === 'object' ? state : { show: false, band: 'healthy', label: '' };
    const text = d.getElementById('sp-fsrs-retention-text');
    if (text) text.textContent = String(st.label || '');
    if (pill.setAttribute) pill.setAttribute('data-band', String(st.band || 'healthy'));
    if (typeof pill.classList !== 'undefined' && pill.classList && pill.classList.toggle) {
      pill.classList.toggle('hidden', !st.show);
    }
  }

  // 存储读取 + 刷新主链路（async；chrome.storage 缺席时静默隐藏，绝不爆雷）
  async function refreshFsrsRetentionPill(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    let storage = o.storage || null;
    if (!storage && typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local) {
      storage = chrome.storage.local;
    }
    if (!storage || typeof storage.get !== 'function') {
      renderFsrsRetentionPill(null, { show: false, band: 'healthy', label: '' });
      return { ok: false, reason: 'no-storage', state: { show: false } };
    }
    try {
      const keys = FSRS_VOCAB_BUCKET_KEYS.concat([FSRS_FIT_STORAGE_KEY]);
      const data = await storage.get(keys);
      const rows = [];
      for (const k of FSRS_VOCAB_BUCKET_KEYS) {
        if (data && Array.isArray(data[k])) {
          for (const row of data[k]) {
            rows.push(row && typeof row === 'object' && row.it && typeof row.it === 'object' && !Array.isArray(row.it) ? row.it : row);
          }
        }
      }
      const fit = data && data[FSRS_FIT_STORAGE_KEY] && typeof data[FSRS_FIT_STORAGE_KEY] === 'object'
        ? data[FSRS_FIT_STORAGE_KEY] : null;
      const state = spFsrsRetentionState(rows, fit, o.nowMs);
      renderFsrsRetentionPill(null, state);
      return { ok: true, state };
    } catch (_) {
      renderFsrsRetentionPill(null, { show: false, band: 'healthy', label: '' });
      return { ok: false, reason: 'storage-error', state: { show: false } };
    }
  }

  // 初始刷新 + 拟合结果/词条变更自动重算（沙箱/旧环境缺席全兜底）
  try {
    refreshFsrsRetentionPill({}).catch(() => {});
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.onChanged &&
        typeof chrome.storage.onChanged.addListener === 'function') {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && (changes[FSRS_FIT_STORAGE_KEY] ||
            Object.keys(changes).some((k) => k.indexOf('jpVocab_') === 0))) {
          refreshFsrsRetentionPill({}).catch(() => {});
        }
      });
    }
  } catch (_) {}

  // 挂载出口（单测/E2E 直调）
  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_SIDEPANEL_FSRS_RETENTION__ = {
      version: '1.7.7',
      PILL_ID,
      FSRS_FIT_STORAGE_KEY,
      FSRS_VOCAB_BUCKET_KEYS,
      fsrsBandOf,
      spFsrsRetentionState,
      renderFsrsRetentionPill,
      refreshFsrsRetentionPill,
    };
  }
})();

// ===== v1.7.8（Round28 分工C）#sp-fsrs-sync-reconcile-pill 跨端复习日志合并状态微胶囊 =====
// 读 chrome.storage.local 键 jpFsrsSyncReconcileLast（跨端同步链路对 reconcileFsrsCardAndReviewLogs
// 8 键合并结果的缓存写端），展示新增/去重计数与合并策略；data-tone 三态：
//   - ok：常态合并（无并发复习检出）；
//   - warn：hadConcurrentReviews===true（多设备近似同时复习，提示以时序重演调和）；
//   - err：ok===false（合并失败或非法结果，建议人工确认）。
// 纯函数 spFsrsSyncReconcileState 单测直调（入参零突变、非法兜底不抛异常）；
// 挂载 globalThis.__JP_SIDEPANEL_FSRS_RECONCILE__ 供单测/E2E 直调。
(() => {
  const PILL_ID = 'sp-fsrs-sync-reconcile-pill';
  const TEXT_ID = 'sp-fsrs-sync-reconcile-text';
  const RECONCILE_STORAGE_KEY = 'jpFsrsSyncReconcileLast';

  /**
   * 胶囊状态计算（纯函数，单测直调）：reconcileResult = reconcileFsrsCardAndReviewLogs 8 键
   * 输出子集 { ok, dedupedLogCount, addedFromRemoteCount, resolutionStrategy, hadConcurrentReviews }
   * → { show, tone, label }
   *   - show：对象入参且（ok===false 或有实质合并动作 addedFromRemote/deduped > 0）；空态不误报；
   *   - tone：'err'（ok:false）> 'warn'（并发复习检出）> 'ok'（常态）；
   *   - label：'🔄 跨端合并 · 新增 3 / 去重 5 · log-replay-merged' 形态。
   */
  function spFsrsSyncReconcileState(reconcileResult) {
    const r = reconcileResult && typeof reconcileResult === 'object' && !Array.isArray(reconcileResult)
      ? reconcileResult : null;
    if (!r) return { show: false, tone: 'ok', label: '' };
    const added = Math.max(0, Math.floor(Number(r.addedFromRemoteCount) || 0));
    const deduped = Math.max(0, Math.floor(Number(r.dedupedLogCount) || 0));
    const ok = r.ok !== false;
    const concurrent = r.hadConcurrentReviews === true;
    const show = !ok || added > 0 || deduped > 0;
    if (!show) return { show: false, tone: 'ok', label: '' };
    const tone = !ok ? 'err' : (concurrent ? 'warn' : 'ok');
    const strategy = typeof r.resolutionStrategy === 'string' && r.resolutionStrategy
      ? r.resolutionStrategy : 'unknown';
    const label = !ok
      ? '🔄 跨端合并未完成 · 建议人工确认'
      : '🔄 跨端合并 · 新增 ' + added + ' / 去重 ' + deduped + ' · ' + strategy + (concurrent ? ' · ⚠ 并发复习' : '');
    return { show, tone, label };
  }

  // 渲染：元素缺席 / 不 show → 保持 hidden；否则翻 data-tone 并写文案（全兜底不爆雷）
  function renderSpFsrsSyncReconcile(reconcileResult) {
    const pill = typeof document !== 'undefined' ? document.getElementById(PILL_ID) : null;
    const text = typeof document !== 'undefined' ? document.getElementById(TEXT_ID) : null;
    if (!pill) return false;
    const st = spFsrsSyncReconcileState(reconcileResult);
    if (!st.show) { pill.classList.add('hidden'); return false; }
    pill.classList.remove('hidden');
    pill.setAttribute('data-tone', st.tone);
    if (text) text.textContent = st.label;
    return true;
  }

  // 初始装载：读存储并渲染（合流后由同步链路写缓存键；沙箱/旧环境缺席全兜底）
  function loadSpFsrsSyncReconcile() {
    try {
      if (typeof chrome === 'undefined' || !chrome || !chrome.storage || !chrome.storage.local ||
          typeof chrome.storage.local.get !== 'function') return Promise.resolve(false);
      return new Promise((resolve) => {
        try {
          chrome.storage.local.get([RECONCILE_STORAGE_KEY], (data) => {
            try {
              const raw = data ? data[RECONCILE_STORAGE_KEY] : null;
              resolve(renderSpFsrsSyncReconcile(raw));
            } catch (_) { resolve(false); }
          });
        } catch (_) { resolve(false); }
      });
    } catch (_) { return Promise.resolve(false); }
  }

  // 初始刷新 + 合并结果变更自动重渲染（沙箱/旧环境缺席全兜底）
  try {
    loadSpFsrsSyncReconcile();
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.onChanged &&
        typeof chrome.storage.onChanged.addListener === 'function') {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && changes[RECONCILE_STORAGE_KEY]) {
          loadSpFsrsSyncReconcile();
        }
      });
    }
  } catch (_) {}

  // 挂载出口（单测/E2E 直调）
  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_SIDEPANEL_FSRS_RECONCILE__ = {
      version: '1.7.8',
      PILL_ID,
      RECONCILE_STORAGE_KEY,
      spFsrsSyncReconcileState,
      renderSpFsrsSyncReconcile,
      loadSpFsrsSyncReconcile,
    };
  }
})();

// ===== v1.8.0（Round 30）📺 实时字幕与精听台词本视图入口桥接（最小化耦合）=====
(() => {
  const TRANSCRIPT_PENDING_KEY = 'jpTranscriptPending';
  function openTranscriptView() {
    setView('transcript');
    try { window.dispatchEvent(new CustomEvent('jp:transcript-open')); } catch (_) {}
  }
  try {
    const btnTr = $('btn-transcript');
    if (btnTr && typeof btnTr.addEventListener === 'function') {
      btnTr.addEventListener('click', openTranscriptView);
    }
    const btnTrBack = $('btn-transcript-back');
    if (btnTrBack && typeof btnTrBack.addEventListener === 'function') {
      btnTrBack.addEventListener('click', () => setView('home'));
    }
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local) {
      const consumeTranscriptIntent = async () => {
        try {
          const d = await chrome.storage.local.get(TRANSCRIPT_PENDING_KEY);
          const item = d && d[TRANSCRIPT_PENDING_KEY];
          if (item && Number(item.at) > 0 && Date.now() - Number(item.at) < 10000) {
            await chrome.storage.local.remove(TRANSCRIPT_PENDING_KEY);
            openTranscriptView();
          }
        } catch (_) {}
      };
      consumeTranscriptIntent();
      if (chrome.storage.onChanged && typeof chrome.storage.onChanged.addListener === 'function') {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area === 'local' && changes && changes[TRANSCRIPT_PENDING_KEY] && changes[TRANSCRIPT_PENDING_KEY].newValue) {
            consumeTranscriptIntent();
          }
        });
      }
    }
  } catch (_) {}
})();
