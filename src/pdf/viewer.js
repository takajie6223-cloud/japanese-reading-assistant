// PDF 阅读器（日语划词翻译 1.3.0）：PDF.js 渲染 + 懒加载可见页 + 文本层复用取词气泡
// 取词/收藏/朗读由 ../content/content.js 负责（日文判定门照常生效），这里只管把 PDF 画出来。
// 日文适配：带 CMap 字表（src/pdf/vendor/cmaps/，Adobe-Japan1 系 CID 解码），非嵌入字体的
// 日文 PDF 才不会显示豆腐块。与「新闻取词生词本」的阅读器完全独立、零共享文件。
// v1.6.6（Round 16 分工B）：挂载「📚 本地学习中心」统一导航壳层（深色剧院胶囊样式 +
// 幂等重写导航 + Alt+1/2/3 快速切舱）。
import * as pdfjsLib from './vendor/pdf.min.mjs';
// v1.7.3（Round23 分工C）：阅读舱错题联动内核（toggleMistakeLogEntry 纯函数，冻结协议 §2.3 Track C 契约3）
// v1.7.4（Round24 分工C）：长难句从句树 SVG 悬浮预览内核（buildSentenceClauseTree 建树 +
// computeSyntaxTreeSvgDimensions 尺寸 + exportSyntaxTreeSvgMarkup 矢量渲染，冻结协议 §2.4 Track C 契约4）
// v1.7.5（Round25 分工C）：从句树原句一键跟读打分内核（compareShadowingWaveforms 波形比对 +
// createShadowingAudioCapture 三级无感降级采集 + scoreShadowingWaveformSample 分项评分 +
// recommendFsrsRatingFromShadowScore 推荐档位，§3 跨路解耦契约与 Track B 同构）
import { toggleMistakeLogEntry, buildSentenceClauseTree, computeSyntaxTreeSvgDimensions, exportSyntaxTreeSvgMarkup,
  compareShadowingWaveforms, createShadowingAudioCapture, scoreShadowingWaveformSample, recommendFsrsRatingFromShadowScore } from '../lib/study.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL('src/pdf/vendor/pdf.worker.min.mjs');

const CMAP_URL = chrome.runtime.getURL('src/pdf/vendor/cmaps/');
const CMAP_PACKED = true;

const $ = (id) => document.getElementById(id);
const pagesEl = $('pages');
const scrollEl = $('scroll');

// —— v1.6.6 三大学习舱统一导航壳层（Universal Learning Hub）——
// player.js 先于本 module 加载（viewer.html），从 __JP_MEDIA_PLAYER__ 取渲染器与样式常量：
// 静态直出的导航在此幂等重写（与 renderUniversalHubNav('pdf') 输出保证一致）+ Alt+1/2/3
// 快速切舱（1=影音舱 / 2=PDF 舱 / 3=ePub 舱）。
// v1.6.7：深色剧院胶囊样式已收拢至 ../common/hub-nav.css（viewer.html 规范引入）；
// 仅当页面缺失该 <link> 时才回退为动态注入 HUB_NAV_CSS（hasHubNavCssLink 检测）。
// v1.6.8（Round 18 分工B）：导出三舱统一阅读器快捷键状态提示纯函数
// formatHubReaderShortcutHint 与轻量气泡 showHubShortcutToast（.hub-shortcut-toast，
// 样式由 ../common/hub-nav.css 三舱共享），字号缩放等操作即时反馈，与影音舱一致。
// v1.7.8（Round 28 分工B）：连读自然度与跟读进步趋势胶囊（pdfSandhiTrendV28 +
// renderPdfSandhiTrendPillV28：__JP_MEDIA_PLAYER__.evaluateSandhiAndPhraseIntonation /
// buildShadowAttemptProgressModel 内核 + jpMediaShadowAttemptHistory 尝试历史回读）

// —— v1.6.8 三舱统一快捷键状态提示（纯函数；与 epub/viewer.js、player.js 同名实现）——
function formatHubReaderShortcutHint(action, value) {
  const act = String(action == null ? '' : action);
  const hasVal = !(value === null || value === undefined);
  if (act === 'zoom' || act === 'zoom-in' || act === 'zoom-out') {
    return '🔍 缩放 ' + Math.round(Number(hasVal ? value : 1) * 100) + '%';
  }
  if (act === 'font-size') {
    return '🔤 字号 ' + Math.round(Number(hasVal ? value : 17)) + 'px';
  }
  if (act === 'theme') {
    return String(value) === 'dark' ? '🌗 深色主题' : '☀️ 浅色主题';
  }
  if (act === 'rate') {
    return '⏩ 倍速 ' + (hasVal ? value : '1.0') + 'x';
  }
  return '⚙️ ' + act + (hasVal ? ' ' + value : '');
}

function showHubShortcutToast(text, hostDoc) {
  try {
    const d = hostDoc || document;
    if (!d || !d.body || typeof d.createElement !== 'function') return '';
    let toast = null;
    try { toast = d.getElementById('hub-shortcut-toast'); } catch (_) { toast = null; }
    if (!toast) {
      toast = d.createElement('div');
      toast.id = 'hub-shortcut-toast';
      toast.className = 'hub-shortcut-toast';
      d.body.appendChild(toast);
    }
    toast.textContent = String(text == null ? '' : text);
    if (toast.classList && typeof toast.classList.add === 'function') toast.classList.add('show');
    setTimeout(function () {
      try { if (toast && toast.classList) toast.classList.remove('show'); } catch (_) {}
    }, 1400);
    return toast.textContent;
  } catch (_) {
    return '';
  }
}

// 挂载三舱共享命名空间（player.js / epub viewer.js 同名挂载，幂等合并）
try {
  globalThis.__JP_HUB_READER_HINT__ = Object.assign(globalThis.__JP_HUB_READER_HINT__ || {}, {
    formatHubReaderShortcutHint: formatHubReaderShortcutHint,
    showHubShortcutToast: showHubShortcutToast,
  });
} catch (_) {}

// —— v1.7.3（Round23 分工C）PDF 舱三舱快捷键配置包共享 + 错题本联动（冻结协议 §2.3/§4.3 Track C 任务2）——
// 快捷键配置：复用 player.js（__JP_MEDIA_PLAYER__，viewer.html 先于本模块加载）权威纯函数
// exportMediaShortcutsProfile / importMediaShortcutsProfile，配置方案与影音舱/ePub 舱完全互通
// （存储键 jpMediaCustomShortcuts，Schema jp-media-shortcuts-v1）；复用 src/common/hub-nav.css
// 三舱通用 .hub-shortcut-profile-bar 布局语系（header 控件组，勿再各自造轮子）。
// 错题联动：取词气泡由 content.js 承担（冻结文件零改动），本舱从 window.getSelection() 取当前
// 选中词条，toggleMistakeLogEntry 纯函数归并后回写 chrome.storage.local（jpPracticeMistakeLog），
// 查词/选词后 #pdf-mistake-status 实时回显在册状态，⚖️ 一键加入/移出。

function hubShortcutApi() {
  try {
    const MP = globalThis.__JP_MEDIA_PLAYER__;
    if (MP && typeof MP.exportMediaShortcutsProfile === 'function' &&
        typeof MP.importMediaShortcutsProfile === 'function') return MP;
  } catch (_) {}
  return null;
}

async function getHubCustomShortcuts() {
  try {
    const got = await chrome.storage.local.get('jpMediaCustomShortcuts');
    const v = got && got.jpMediaCustomShortcuts;
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  } catch (_) {
    return {};
  }
}

// 「⬆️ 导出配置」：当前自定义键位（缺省合并内置默认）→ jp-media-shortcuts-v1 JSON 配置包下载
//（与影音舱同名 jp-media-shortcuts-profile.json，三舱互通可互换导入）
async function exportHubShortcutsProfile() {
  const MP = hubShortcutApi();
  if (!MP) {
    showHubShortcutToast('⚠️ 快捷键配置内核未就绪（player.js 未加载）');
    return { ok: false, reason: 'no-api' };
  }
  try {
    const custom = await getHubCustomShortcuts();
    const profile = MP.exportMediaShortcutsProfile(custom);
    const blob = new Blob([profile.json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jp-media-shortcuts-profile.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (_) {} }, 800);
    showHubShortcutToast('⬆️ 快捷键配置已导出（schema ' + profile.schema + '）');
    return {
      ok: true,
      schema: profile.schema,
      version: profile.version,
      fileName: 'jp-media-shortcuts-profile.json',
      bindings: profile.bindings,
    };
  } catch (_) {
    return { ok: false, reason: 'export-failed' };
  }
}

// 配置包文本导入内核：importMediaShortcutsProfile 校验归一 → 合法包写入 jpMediaCustomShortcuts
// 持久化（影音舱/ePub 舱启动回灌同一键位）；非法包回退并保持当前键位不变
async function importHubShortcutsProfileFromText(text) {
  const MP = hubShortcutApi();
  if (!MP) {
    showHubShortcutToast('⚠️ 快捷键配置内核未就绪（player.js 未加载）');
    return { ok: false, reason: 'no-api' };
  }
  try {
    const res = MP.importMediaShortcutsProfile(text);
    if (!res.ok) {
      showHubShortcutToast('⚠️ 配置包导入失败：' + (res.error || '格式非法') + '（已保持当前键位）');
      return { ok: false, error: res.error || 'INVALID_PROFILE' };
    }
    try { await chrome.storage.local.set({ jpMediaCustomShortcuts: res.bindings }); } catch (_) {}
    showHubShortcutToast('⬇️ 配置包已导入（自定义 ' + res.customizedCount + ' 项）');
    return { ok: true, customizedCount: res.customizedCount, bindings: res.bindings };
  } catch (_) {
    return { ok: false, error: 'IMPORT_FAILED' };
  }
}

// 「⬇️ 导入配置」：动态创建隐藏 <input type="file"> 选择 JSON 配置包 → FileReader 全文导入
function pickHubShortcutsProfileFile() {
  try {
    if (typeof FileReader === 'undefined' || !FileReader.prototype.readAsText) {
      showHubShortcutToast('⚠️ 当前环境不支持文件导入');
      return false;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.display = 'none';
    input.addEventListener('change', function () {
      try {
        const file = input.files && input.files.length ? input.files[0] : null;
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function () {
          try { importHubShortcutsProfileFromText(String(reader.result == null ? '' : reader.result)); } catch (_) {}
        };
        reader.onerror = function () { try { showHubShortcutToast('⚠️ 配置包文件读取失败'); } catch (_) {} };
        reader.readAsText(file);
      } catch (_) {}
    });
    document.body.appendChild(input);
    input.click();
    setTimeout(function () { try { document.body.removeChild(input); } catch (_) {} }, 3000);
    return true;
  } catch (_) {
    return false;
  }
}

// 当前选中词条（PDF 舱取词由 content.js 气泡承担；选区即最近查词词面）
function currentSelectionWord() {
  try {
    return String(window.getSelection ? window.getSelection().toString() : '').trim();
  } catch (_) {
    return '';
  }
}

async function getMistakeLog() {
  try {
    const got = await chrome.storage.local.get('jpPracticeMistakeLog');
    const log = got && got.jpPracticeMistakeLog;
    return Array.isArray(log) ? log : [];
  } catch (_) {
    return [];
  }
}

// 错题状态实时回显：选中词条在册 → 「在册 ×N：词」/ 不在册 → 「未在册：词」/ 无选区 → 「未选中词条」
async function refreshHubMistakeStatus() {
  const stEl = $('pdf-mistake-status');
  const btn = $('pdf-mistake-toggle-btn');
  if (!stEl) return null;
  const word = currentSelectionWord();
  if (!word) {
    stEl.textContent = '未选中词条';
    if (btn) btn.disabled = true;
    return { ok: false, reason: 'no-selection' };
  }
  if (btn) btn.disabled = false;
  const log = await getMistakeLog();
  const hit = log.find(function (e) { return e && String(e.word || '').trim() === word; });
  stEl.textContent = hit ? '在册 ×' + (Math.max(1, Number(hit.wrongCount) || 1)) + '：' + word : '未在册：' + word;
  return { ok: true, word: word, inLog: !!hit, wrongCount: hit ? (Math.max(1, Number(hit.wrongCount) || 1)) : 0 };
}

// 「⚖️ 错题」一键加入/移出：toggleMistakeLogEntry 纯函数归并 → 回写 jpPracticeMistakeLog →
// 动作语义状态回显（已加入/已移出/未变化）
async function toggleHubMistakeLog() {
  const stEl = $('pdf-mistake-status');
  const word = currentSelectionWord();
  if (!word) {
    showHubShortcutToast('⚖️ 请先选中（双击）要操作的日文词条');
    return { ok: false, reason: 'no-selection' };
  }
  const log = await getMistakeLog();
  const res = toggleMistakeLogEntry(log, { word: word }, {});
  try { await chrome.storage.local.set({ jpPracticeMistakeLog: res.entries }); } catch (_) {}
  if (stEl) {
    stEl.textContent = res.action === 'added' ? '已加入错题本：' + word
      : res.action === 'removed' ? '已移出错题本：' + word
      : '错题本状态未变化：' + word;
  }
  showHubShortcutToast('⚖️ ' + (res.action === 'added' ? '已加入错题本：' : res.action === 'removed' ? '已移出错题本：' : '') + word);
  return { ok: true, action: res.action, inMistakeLog: res.inMistakeLog, word: word };
}

// 挂载 PDF 舱联动诊断命名空间（E2E/单测直调；epub viewer.js 同构挂载 __JP_EPUB_HUB_GOV__）
try {
  globalThis.__JP_PDF_HUB_GOV__ = {
    exportShortcutsProfile: exportHubShortcutsProfile,
    importShortcutsProfileFromText: importHubShortcutsProfileFromText,
    pickShortcutsProfileFile: pickHubShortcutsProfileFile,
    toggleMistake: toggleHubMistakeLog,
    refreshMistakeStatus: refreshHubMistakeStatus,
    currentSelectionWord: currentSelectionWord,
    // v1.7.4（Round24 分工C）从句树 SVG 悬浮预览钩子（冻结协议 §2.4 Track C 契约4）
    previewSyntaxFromText: renderPdfSyntaxPreviewFromText,
    openSyntaxPreview: openPdfSyntaxPreview,
    exportSyntaxPreviewSvg: exportPdfSyntaxPreviewSvg,
    closeSyntaxPreview: closePdfSyntaxPreview,
    syntaxPreviewState: function () { return lastPdfSyntaxPreviewCtx; },
    // v1.7.5（Round25 分工C）从句树原句一键跟读打分钩子（E2E / 单测直调）
    runSyntaxShadow: runPdfSyntaxShadow,
    syntaxShadowState: function () { return lastPdfSyntaxShadowResult; },
    synthShadowRefFromText: synthShadowRefFromText,
  };
} catch (_) {}

// —— v1.7.4（Round24 分工C）PDF 舱长难句从句树 SVG 悬浮预览（冻结协议 §2.4 Track C 契约4）——
// 划选长难句 → 🌳 预览按钮（#pdf-syntax-preview-btn）→ buildSentenceClauseTree 建树 →
// exportSyntaxTreeSvgMarkup 暗色矢量渲染至 #pdf-syntax-preview-svg-host（浮层
// #pdf-syntax-preview-popover）→ #pdf-syntax-export-svg-btn 一键导出 .svg 卡片。
// 无选区/空树守卫与侧栏 #syntax-export-svg-btn 同口径；按钮缺席时安全跳过（页面降级不报错）。

let lastPdfSyntaxPreviewCtx = null; // { text, tree, dim, svgMarkup, fileName, nodeCount }

// 🌳 预览入口：取当前划选文本 → 渲染从句树浮层（无选区 toast 守卫）
function openPdfSyntaxPreview() {
  const text = currentSelectionWord();
  if (!text) {
    showHubShortcutToast('🌳 请先划选要解析的日文长难句');
    return { ok: false, reason: 'no-selection' };
  }
  return renderPdfSyntaxPreviewFromText(text);
}

// 从句树渲染内核：buildSentenceClauseTree 建树（根节点恒在——≥2 从句才算成树，短句走
// no-tree 守卫，与 fixture data-preview-min-clauses="2" 及侧栏短句守卫同口径）→ 尺寸契约 →
// 暗色 SVG 注入浮层
function renderPdfSyntaxPreviewFromText(text) {
  const pop = $('pdf-syntax-preview-popover');
  const host = $('pdf-syntax-preview-svg-host');
  const statusEl = $('pdf-syntax-preview-status');
  if (!pop || !host) return { ok: false, reason: 'no-dom' };
  const clean = String(text == null ? '' : text).trim();
  let tree = null;
  try { tree = buildSentenceClauseTree(clean, []); } catch (_) { tree = null; }
  const nodeCount = (tree && Array.isArray(tree.flatClauses)) ? tree.flatClauses.length : 0;
  if (!tree || nodeCount < 2) { // 根节点恒在：单从句（短句）视为未成树，走守卫回显
    host.innerHTML = '';
    if (statusEl) statusEl.textContent = '未解析出从句树：' + (clean ? '「' + clean.slice(0, 24) + (clean.length > 24 ? '…' : '') + '」短句或无从句标志' : '空选区');
    pop.hidden = false;
    lastPdfSyntaxPreviewCtx = null;
    return { ok: false, reason: 'no-tree', nodeCount: 0 };
  }
  const dim = computeSyntaxTreeSvgDimensions(tree);
  const svg = exportSyntaxTreeSvgMarkup(tree, { darkTheme: true });
  host.innerHTML = svg.ok ? svg.svgMarkup : '';
  if (statusEl) statusEl.textContent = '从句 ' + nodeCount + ' 节点 · ' + dim.width + '×' + dim.height + ' · ' + clean.slice(0, 28) + (clean.length > 28 ? '…' : '');
  pop.hidden = false;
  lastPdfSyntaxPreviewCtx = {
    text: clean,
    tree: tree,
    dim: dim,
    svgMarkup: svg.ok ? svg.svgMarkup : '',
    fileName: svg.ok ? svg.fileName : '从句树语法卡片.svg',
    nodeCount: nodeCount,
  };
  return { ok: true, nodeCount: nodeCount, width: dim.width, height: dim.height };
}

// ⬇️ 一键导出 .svg 卡片（image/svg+xml Blob 下载，文件名 从句树语法卡片.svg）
async function exportPdfSyntaxPreviewSvg() {
  if (!lastPdfSyntaxPreviewCtx || !lastPdfSyntaxPreviewCtx.svgMarkup) {
    showHubShortcutToast('🌳 请先点击「🌳 从句树」生成预览再导出');
    return { ok: false, reason: 'no-preview' };
  }
  try {
    const blob = new Blob([lastPdfSyntaxPreviewCtx.svgMarkup], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = lastPdfSyntaxPreviewCtx.fileName || '从句树语法卡片.svg';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (_) {} }, 800);
    showHubShortcutToast('🌳 从句树 SVG 已导出：' + (lastPdfSyntaxPreviewCtx.fileName || ''));
    return { ok: true, fileName: lastPdfSyntaxPreviewCtx.fileName, nodeCount: lastPdfSyntaxPreviewCtx.nodeCount };
  } catch (_) {
    return { ok: false, reason: 'export-failed' };
  }
}

// 关闭浮层并清空预览上下文（重开即重新解析最新选区）
function closePdfSyntaxPreview() {
  const pop = $('pdf-syntax-preview-popover');
  if (pop) pop.hidden = true;
  const host = $('pdf-syntax-preview-svg-host');
  if (host) host.innerHTML = '';
  lastPdfSyntaxPreviewCtx = null;
  return true;
}

// —— v1.7.5（Round25 分工C）从句树原句一键跟读打分（冻结协议 §4.3 Track C 任务3）——
// 对当前从句树原句（lastPdfSyntaxPreviewCtx.text）发起跟读录音：createShadowingAudioCapture
// 三级无感降级（真实麦克风 → 合成演示波形，无麦克风/无头环境零异常）；评分链路
// compareShadowingWaveforms（0~100 综合分）+ scoreShadowingWaveformSample（音高/节奏分项）
// + recommendFsrsRatingFromShadowScore（推荐 FSRS 1~4 档位），结果写入 #pdf-syntax-shadow-result
// 胶囊与 #pdf-syntax-shadow-panel 分项条，并给出推荐练习建议。
// 确定性测试桩：无麦克风环境以 synthShadowRefFromText（文本哈希播种的确定性 AM 波形）为参考，
// 合成跟读走 ±6% 包络微扰（与侧栏演示口径一致）——同输入恒同分，E2E 可复现。

let lastPdfSyntaxShadowResult = null; // { text, overallScore, pitchScore, rhythmScore, hitRate, rating, label, advice, mode }

const PDF_SHADOW_RATE = 16000;
const PDF_SHADOW_CLIP_MS = 1500; // 真实麦克风录音窗（合成模式即刻返回同窗长度）

// 文本 → 确定性参考波形（字符码播种：f0 220~400Hz + 包络速率 1.6~2.4Hz，同句恒同波形）
function synthShadowRefFromText(text) {
  const s = String(text == null ? '' : text).trim() || '日本語のシャドーイング';
  let seed = 0;
  for (let i = 0; i < s.length; i++) seed = (seed * 31 + s.charCodeAt(i)) >>> 0;
  const n = Math.floor(PDF_SHADOW_RATE * 1.2);
  const out = new Float32Array(n);
  const f0 = 220 + (seed % 7) * 30;
  const envRate = 1.6 + (seed % 5) * 0.2;
  for (let i = 0; i < n; i++) {
    const t = i / PDF_SHADOW_RATE;
    const env = Math.max(0.15, 0.55 + 0.45 * Math.sin(2 * Math.PI * envRate * t));
    out[i] = Math.sin(2 * Math.PI * f0 * t) * 0.6 * env + 0.02 * Math.sin(2 * Math.PI * 47 * t);
  }
  return out;
}

// 合成跟读波形：参考 ±6% 慢扰动 + 微噪声（与侧栏 prShadowSynthUser / capture synthetic 同口径）
function synthShadowUserFromRef(ref) {
  if (!ref || !ref.length) return synthShadowRefFromText('');
  const out = new Float32Array(ref.length);
  for (let i = 0; i < ref.length; i++) {
    out[i] = ref[i] * (1 + 0.06 * Math.sin(i / 260)) + 0.004 * Math.sin(i / 17);
  }
  return out;
}

// 档位 → 推荐练习建议文案
function pdfShadowAdvice(rating) {
  return {
    4: '发音很地道：建议加速跟读或挑战更长句巩固',
    3: '语感在线：保持这个节奏，再跟读一遍巩固',
    2: '接近及格线：放慢速度分句跟读后再合句',
    1: '建议先听原声示范，逐句慢速跟读再回头整句',
  }[rating] || '建议先听原声示范，逐句慢速跟读再回头整句';
}

// —— v1.7.7（Round 27 分工B）莫拉调核命中率胶囊 + 底噪档案指示器 ——
// player.js（__JP_MEDIA_PLAYER__）先于本 module 经 viewer.html <script> 加载：
// alignShadowMoraPitchContour（参考/跟读双轨逐拍高低调）→ 逐拍一致占比 = 调核命中率。
function pdfMoraKernelHitRateV27(text, refSamples, userSamples, sampleRate) {
  const P = globalThis.__JP_MEDIA_PLAYER__;
  try {
    if (!P || typeof P.alignShadowMoraPitchContour !== 'function' ||
        typeof P.extractPitchContourYin !== 'function' || !text ||
        !refSamples || !refSamples.length || !userSamples || !userSamples.length) return null;
    const refC = P.extractPitchContourYin(refSamples, sampleRate, {});
    const usrC = P.extractPitchContourYin(userSamples, sampleRate, {});
    const refAl = P.alignShadowMoraPitchContour(
      refC.pitches, text, (refSamples.length / sampleRate) * 1000, {});
    const usrAl = P.alignShadowMoraPitchContour(
      usrC.pitches, text, (userSamples.length / sampleRate) * 1000, {});
    if (!refAl.ok || !usrAl.ok) return null;
    let comparable = 0, matches = 0;
    for (let i = 0; i < refAl.moraFrames.length; i++) {
      const a = refAl.moraFrames[i];
      const b = usrAl.moraFrames[i];
      if (!a || !b || a.actualHigh == null || b.actualHigh == null) continue;
      comparable++;
      if (a.actualHigh === b.actualHigh) matches++;
    }
    if (!comparable) return null;
    return {
      hitRate: Math.round((matches / comparable) * 1000) / 1000,
      matches: matches,
      comparable: comparable,
      moraCount: refAl.moraCount,
      voicedCount: usrAl.voicedMoraCount,
    };
  } catch (_) { return null; }
}

function renderPdfMoraFeedbackPillV27(hit) {
  const pill = $('pdf-mora-feedback-pill');
  if (!pill) return null;
  try {
    if (!hit || !Number.isFinite(hit.hitRate)) {
      pill.hidden = true;
      pill.textContent = '';
      return { ok: false, reason: 'NO_MORA_HIT' };
    }
    const pct = Math.round(hit.hitRate * 100);
    pill.textContent = '🎼 莫拉调核命中 ' + pct + '%（' + hit.matches + '/' + hit.comparable + ' 拍）';
    pill.setAttribute('data-mora-hit-rate', String(hit.hitRate));
    pill.setAttribute('data-mora-count', String(hit.moraCount));
    pill.className = 'hub-mora-feedback-pill is-shown' +
      (pct >= 85 ? ' hub-mora-feedback-good' : pct >= 60 ? ' hub-mora-feedback-mid' : ' hub-mora-feedback-low');
    pill.hidden = false;
    return { ok: true, hitRate: hit.hitRate };
  } catch (_) { return null; }
}

// —— v1.7.8（Round 28 分工B）连读自然度与跟读进步趋势胶囊 ——
// 参考音频莫拉对齐结果（token + medianHz 对）→ evaluateSandhiAndPhraseIntonation 连读评测；
// 再回读 jpMediaShadowAttemptHistory 尝试历史（chrome.storage.local 优先 / localStorage 回退，
// 与底噪档案指示器同款 800ms race）→ buildShadowAttemptProgressModel 趋势模型。
function pdfSandhiTrendV28(text, refSamples, userSamples, sampleRate) {
  const P = globalThis.__JP_MEDIA_PLAYER__;
  try {
    if (!P || typeof P.evaluateSandhiAndPhraseIntonation !== 'function' ||
        typeof P.alignShadowMoraPitchContour !== 'function' || typeof P.extractPitchContourYin !== 'function' ||
        !text || !refSamples || !refSamples.length || !userSamples || !userSamples.length) return null;
    const refC = P.extractPitchContourYin(refSamples, sampleRate, {});
    const refAl = P.alignShadowMoraPitchContour(refC.pitches, text, (refSamples.length / sampleRate) * 1000, {});
    if (!refAl || !refAl.ok || !Array.isArray(refAl.moraFrames)) return null;
    const pairs = refAl.moraFrames.filter((f) => f && f.token && Number.isFinite(f.medianHz));
    if (pairs.length < 2) return null;
    const sandhi = P.evaluateSandhiAndPhraseIntonation(
      pairs.map((f) => f.token), pairs.map((f) => f.medianHz), { expectedBoundaryTone: null });
    if (!sandhi || !sandhi.ok) return null;
    return { sandhi: sandhi };
  } catch (_) { return null; }
}

// 连读趋势胶囊渲染（#pdf-sandhi-trend-pill）：'🎼 连读 <档> <分> · 跟读 ↑/→/↓+delta（n次）'，
// hub-sandhi-trend-good/mid/low 三档（≥85 / ≥60 / <60），data-* 供 E2E 断言；res 缺失 → hidden 兜底
function renderPdfSandhiTrendPillV28(res) {
  const pill = $('pdf-sandhi-trend-pill');
  if (!pill) return null;
  try {
    if (!res || !res.sandhi || !res.sandhi.ok) {
      pill.hidden = true;
      pill.textContent = '';
      return { ok: false, reason: 'NO_SANDHI' };
    }
    const s = res.sandhi;
    const m = res.model || null;
    const zh = { 'native-like': '地道', 'fluent': '流畅', 'stiff': '生硬', 'choppy': '破碎' }[s.phraseNaturalnessGrade] || '—';
    let trend = '';
    if (m && m.attemptCount > 0) {
      const arrow = m.trendDirection === 'improving' ? '↑+' : m.trendDirection === 'regressing' ? '↓' : '→';
      trend = ' · 跟读 ' + arrow + (m.trendDirection === 'steady' ? '' : Math.round(m.scoreDelta)) +
        '（' + m.attemptCount + '次）';
    }
    pill.textContent = '🎼 连读 ' + zh + ' ' + s.sandhiScore + trend;
    pill.setAttribute('data-sandhi-score', String(s.sandhiScore));
    pill.setAttribute('data-grade', s.phraseNaturalnessGrade);
    pill.className = 'hub-sandhi-trend-pill is-shown' +
      (s.sandhiScore >= 85 ? ' hub-sandhi-trend-good' : s.sandhiScore >= 60 ? ' hub-sandhi-trend-mid' : ' hub-sandhi-trend-low');
    pill.hidden = false;
    return { ok: true, sandhiScore: s.sandhiScore, grade: s.phraseNaturalnessGrade,
      trendDirection: m ? m.trendDirection : null };
  } catch (_) { return null; }
}

// 连读趋势胶囊数据组装（异步段）：参考对齐 → 连读评测 → 尝试历史回读（800ms race）→ 趋势模型；
// 任一环节失败返回 null（渲染端 hidden 兜底，不影响评分主链路）
async function pdfSandhiTrendAsyncV28(text, refSamples, userSamples, sampleRate) {
  const P = globalThis.__JP_MEDIA_PLAYER__;
  const base = pdfSandhiTrendV28(text, refSamples, userSamples, sampleRate);
  try {
    if (!base || !base.sandhi || !base.sandhi.ok || !P ||
        typeof P.buildShadowAttemptProgressModel !== 'function') return base;
    let history = null;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local &&
        typeof chrome.storage.local.get === 'function') {
      const bag = await Promise.race([
        Promise.resolve(chrome.storage.local.get('jpMediaShadowAttemptHistory')),
        new Promise((r) => setTimeout(() => r(null), 800)),
      ]);
      history = (bag && bag.jpMediaShadowAttemptHistory) || null;
    } else if (typeof localStorage !== 'undefined') {
      history = JSON.parse(localStorage.getItem('jpMediaShadowAttemptHistory') || 'null');
    }
    const items = history && history.itemsByCueKey && Array.isArray(history.itemsByCueKey[text])
      ? history.itemsByCueKey[text] : [];
    const model = items.length ? P.buildShadowAttemptProgressModel(items, { cueKey: text }) : null;
    return { sandhi: base.sandhi, model: model };
  } catch (_) {
    return { sandhi: base.sandhi, model: null };
  }
}

// —— v1.7.9（Round 29 分工B）跨句韵律连贯微标 ——
// 会话内逐次跟读累计句级韵律指标（{ pauseRatio, pitchResetDeltaSt, mps }，环形窗口 10 句）：
// pauseRatio = 用户静音帧占比 / 参考静音帧占比（双侧同款音高轮廓 voiced 数组，任一侧零静音帧
// → 本次不入窗）；pitchResetDeltaSt = 12·log2(用户首莫拉中位Hz / 参考首莫拉中位Hz)；
// mps = 用户有效莫拉数 / 实测时长秒。窗口 ≥2 句后每次跟读经
// __JP_MEDIA_PLAYER__.evaluateCrossSentenceProsodyContinuity 评测（失败静默返回 null）。
const pdfProsodyWindowV29 = [];
function pdfProsodyContinuityV29(text, refSamples, userSamples, sampleRate) {
  const P = globalThis.__JP_MEDIA_PLAYER__;
  try {
    if (!P || typeof P.evaluateCrossSentenceProsodyContinuity !== 'function' ||
        typeof P.alignShadowMoraPitchContour !== 'function' || typeof P.extractPitchContourYin !== 'function' ||
        !text || !refSamples || !refSamples.length || !userSamples || !userSamples.length) return null;
    const sr = Number(sampleRate) || 16000;
    const refC = P.extractPitchContourYin(refSamples, sr, {});
    const userC = P.extractPitchContourYin(userSamples, sr, {});
    const refVoiced = (refC && Array.isArray(refC.voiced)) ? refC.voiced : [];
    const userVoiced = (userC && Array.isArray(userC.voiced)) ? userC.voiced : [];
    if (refVoiced.length < 2 || userVoiced.length < 2) return null;
    const silentRatio = (voiced) => voiced.reduce((a, v) => a + (v ? 0 : 1), 0) / voiced.length;
    const refSilent = silentRatio(refVoiced);
    const userSilent = silentRatio(userVoiced);
    if (!(refSilent > 0) || !(userSilent > 0)) return null;
    const refAl = P.alignShadowMoraPitchContour(refC.pitches, text, (refSamples.length / sr) * 1000, {});
    const userAl = P.alignShadowMoraPitchContour(userC.pitches, text, (userSamples.length / sr) * 1000, {});
    const refPairs = (refAl && refAl.ok && Array.isArray(refAl.moraFrames))
      ? refAl.moraFrames.filter((f) => f && f.token && Number.isFinite(f.medianHz)) : [];
    const userPairs = (userAl && userAl.ok && Array.isArray(userAl.moraFrames))
      ? userAl.moraFrames.filter((f) => f && f.token && Number.isFinite(f.medianHz)) : [];
    if (refPairs.length < 1 || userPairs.length < 1) return null;
    const resetSt = 12 * Math.log2(userPairs[0].medianHz / refPairs[0].medianHz);
    if (!Number.isFinite(resetSt)) return null;
    const mps = Math.round((userPairs.length / (userSamples.length / sr)) * 1000) / 1000;
    if (!(mps > 0)) return null;
    pdfProsodyWindowV29.push({
      pauseRatio: Math.round((userSilent / refSilent) * 1000) / 1000,
      pitchResetDeltaSt: Math.round(resetSt * 1000) / 1000,
      mps: mps,
    });
    if (pdfProsodyWindowV29.length > 10) pdfProsodyWindowV29.splice(0, pdfProsodyWindowV29.length - 10);
    return P.evaluateCrossSentenceProsodyContinuity(pdfProsodyWindowV29, {});
  } catch (_) { return null; }
}

// 跨句韵律连贯微标渲染（#pdf-prosody-continuity-badge）：'🌀 跨句 <档> <分>（n句 · 停顿 p%）'，
// hub-prosody-seamless/coherent/segmented/disjointed 四档（≥86 / ≥70 / ≥52 / <52），
// data-continuity-score/data-continuity-grade 供 E2E 断言；eval 缺失（会话 <2 句）→ hidden 兜底
function renderPdfProsodyContinuityBadgeV29(evalRes) {
  const badge = $('pdf-prosody-continuity-badge');
  if (!badge) return null;
  try {
    if (!evalRes || evalRes.ok !== true || !Number.isFinite(Number(evalRes.continuityScore))) {
      badge.hidden = true;
      badge.textContent = '';
      return { ok: false, reason: 'NO_PROSODY_EVAL' };
    }
    const score = Math.max(0, Math.min(100, Math.round(Number(evalRes.continuityScore))));
    const grade = String(evalRes.continuityGrade || 'disjointed');
    const zh = { 'seamless': '连贯', 'coherent': '顺畅', 'segmented': '断续', 'disjointed': '破碎' }[grade] || '—';
    badge.textContent = '🌀 跨句 ' + zh + ' ' + score + '（' +
      Math.max(0, Math.round(Number(evalRes.sentenceCount) || 0)) + '句 · 停顿 ' +
      Math.max(0, Math.min(100, Math.round(Number(evalRes.interSentencePauseFit) || 0))) + '%）';
    badge.setAttribute('data-continuity-score', String(score));
    badge.setAttribute('data-continuity-grade', grade);
    badge.className = 'hub-prosody-continuity-badge is-shown' +
      (grade === 'seamless' ? ' hub-prosody-seamless' : grade === 'coherent' ? ' hub-prosody-coherent'
        : grade === 'segmented' ? ' hub-prosody-segmented' : ' hub-prosody-disjointed');
    badge.hidden = false;
    return { ok: true, continuityScore: score, continuityGrade: grade };
  } catch (_) { return null; }
}

// 底噪档案指示器：jpMediaShadowNoiseProfile（chrome.storage.local 优先 / localStorage 回退）
// → manageShadowNoiseProfile 归一化活跃档案；超期未校准追加 .is-recal-needed 提示态
async function refreshPdfNoiseProfilePillV27() {
  const pill = $('pdf-noise-profile-pill');
  if (!pill) return null;
  let store = null;
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local &&
        typeof chrome.storage.local.get === 'function') {
      const bag = await Promise.race([
        Promise.resolve(chrome.storage.local.get('jpMediaShadowNoiseProfile')),
        new Promise((r) => setTimeout(() => r(null), 800)),
      ]);
      store = (bag && bag.jpMediaShadowNoiseProfile) || null;
    }
  } catch (_) { store = null; }
  try {
    if (!store && typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('jpMediaShadowNoiseProfile');
      store = raw ? JSON.parse(raw) : null;
    }
  } catch (_) { store = null; }
  const P = globalThis.__JP_MEDIA_PLAYER__;
  let active = 'normal-indoor';
  let label = '🏠 普通室内';
  let recalNeeded = false;
  try {
    if (P && typeof P.manageShadowNoiseProfile === 'function') {
      const res = P.manageShadowNoiseProfile('get', store, { nowMs: Date.now() });
      if (res && res.ok) {
        active = res.activeProfileId;
        recalNeeded = !!res.recalibrationNeeded;
        label = (P.SHADOW_NOISE_PROFILE_LABELS && P.SHADOW_NOISE_PROFILE_LABELS[active]) || active;
      }
    } else if (store && store.activeProfileId) {
      active = String(store.activeProfileId);
    }
  } catch (_) {}
  try {
    pill.textContent = '🎚️ ' + label + (recalNeeded ? ' · ⏳建议重校准' : '');
    pill.setAttribute('data-profile-id', active);
    pill.className = 'hub-noise-profile-pill is-shown' + (recalNeeded ? ' is-recal-needed' : '');
    pill.hidden = false;
  } catch (_) {}
  return { activeProfileId: active, recalibrationNeeded: recalNeeded };
}

async function runPdfSyntaxShadow() {
  const btn = $('pdf-syntax-shadow-btn');
  const resEl = $('pdf-syntax-shadow-result');
  const panelEl = $('pdf-syntax-shadow-panel');
  if (!btn || !resEl) return { ok: false, reason: 'no-dom' };
  const ctx = lastPdfSyntaxPreviewCtx;
  if (!ctx || !ctx.text) {
    showHubShortcutToast('🎙️ 请先点击「🌳 从句树」生成预览再跟读');
    return { ok: false, reason: 'no-preview' };
  }
  btn.disabled = true;
  btn.textContent = '⏹ 结束跟读';
  resEl.hidden = false;
  resEl.textContent = '🎙️ 正在录制跟读…';
  const ref = synthShadowRefFromText(ctx.text);
  let recorded = null;
  let mode = 'synthetic';
  try {
    const capture = createShadowingAudioCapture({ sampleRate: PDF_SHADOW_RATE, referenceSamples: ref });
    mode = (await capture.start()) || 'synthetic';
    await new Promise((resolve) => setTimeout(resolve, PDF_SHADOW_CLIP_MS));
    recorded = capture.stop();
  } catch (_) { recorded = null; mode = 'synthetic'; }
  const user = (recorded && recorded.length) ? recorded : synthShadowUserFromRef(ref);
  const cmp = compareShadowingWaveforms(ref, user, 48);
  const sub = scoreShadowingWaveformSample(cmp.refEnvelope, cmp.userEnvelope);
  const rec = recommendFsrsRatingFromShadowScore(sub.overallScore);
  const pitchPct = Math.max(0, Math.min(100, Number(sub.pitchScore) || 0));
  const rhythmPct = Math.max(0, Math.min(100, Number(sub.rhythmScore) || 0));
  lastPdfSyntaxShadowResult = {
    text: ctx.text,
    overallScore: sub.overallScore,
    pitchScore: pitchPct,
    rhythmScore: rhythmPct,
    hitRate: sub.hitRate,
    rating: rec.rating,
    label: rec.label,
    advice: pdfShadowAdvice(rec.rating),
    mode: mode,
  };
  resEl.textContent = '🎙️ ' + sub.overallScore + ' 分 · 推荐 ' + rec.rating + '（' + rec.label + '）· ' + lastPdfSyntaxShadowResult.advice;
  resEl.setAttribute('data-shadow-score', String(sub.overallScore));
  resEl.setAttribute('data-recommend-rating', String(rec.rating));
  resEl.className = 'syntax-shadow-result is-shown syntax-shadow-grade-' +
    (sub.overallScore >= 85 ? 's' : sub.overallScore >= 70 ? 'a' : sub.overallScore >= 50 ? 'b' : 'c');
  if (panelEl) {
    panelEl.hidden = false;
    const pitchBar = $('pdf-syntax-shadow-bar-pitch');
    const rhythmBar = $('pdf-syntax-shadow-bar-rhythm');
    if (pitchBar) pitchBar.style.width = pitchPct + '%';
    if (rhythmBar) rhythmBar.style.width = rhythmPct + '%';
  }
  // v1.7.7（Round 27 分工B）：莫拉调核命中率胶囊 + 底噪档案指示器（__JP_MEDIA_PLAYER__
  // 内核；任一失败静默跳过，不影响评分主链路）
  try {
    const moraHit = pdfMoraKernelHitRateV27(ctx.text, ref, user, PDF_SHADOW_RATE);
    renderPdfMoraFeedbackPillV27(moraHit);
  } catch (_) {}
  // v1.7.8（Round 28 分工B）：连读自然度与跟读进步趋势胶囊（失败静默跳过）
  try {
    Promise.resolve(pdfSandhiTrendAsyncV28(ctx.text, ref, user, PDF_SHADOW_RATE))
      .then((res) => renderPdfSandhiTrendPillV28(res)).catch(() => {});
  } catch (_) {}
  // v1.7.9（Round 29 分工B）：跨句韵律连贯微标（会话内 2~10 句窗口；失败静默跳过）
  try {
    renderPdfProsodyContinuityBadgeV29(pdfProsodyContinuityV29(ctx.text, ref, user, PDF_SHADOW_RATE));
  } catch (_) {}
  try { Promise.resolve(refreshPdfNoiseProfilePillV27()).catch(() => {}); } catch (_) {}
  btn.disabled = false;
  btn.textContent = '🎙️ 重新跟读';
  showHubShortcutToast('🎙️ 跟读评分：' + sub.overallScore + ' 分（推荐 ' + rec.rating + ' ' + rec.label + '）');
  return { ok: true, overallScore: sub.overallScore, pitchScore: pitchPct, rhythmScore: rhythmPct,
    rating: rec.rating, label: rec.label, mode: mode };
}

// 查词/选词后错题状态实时回显（content.js 气泡出词后 selection 仍在，selectionchange 即刷新）
document.addEventListener('selectionchange', function () {
  try { refreshHubMistakeStatus().catch(function () {}); } catch (_) {}
});
$('pdf-shortcuts-export-btn').addEventListener('click', function () { exportHubShortcutsProfile().catch(function () {}); });
$('pdf-shortcuts-import-btn').addEventListener('click', function () { pickHubShortcutsProfileFile(); });
$('pdf-mistake-toggle-btn').addEventListener('click', function () { toggleHubMistakeLog().catch(function () {}); });
// v1.7.4（Round24 分工C）从句树 SVG 悬浮预览按钮组（冻结协议 §2.4 Track C 契约4）
$('pdf-syntax-preview-btn').addEventListener('click', function () { try { openPdfSyntaxPreview(); } catch (_) {} });
$('pdf-syntax-export-svg-btn').addEventListener('click', function () { exportPdfSyntaxPreviewSvg().catch(function () {}); });
$('pdf-syntax-preview-close-btn').addEventListener('click', function () { try { closePdfSyntaxPreview(); } catch (_) {} });
// v1.7.5（Round25 分工C）从句树原句一键跟读按钮（无麦克风/无头环境自动演示波形，零异常）
try { $('pdf-syntax-shadow-btn').addEventListener('click', function () { runPdfSyntaxShadow().catch(function () {}); }); } catch (_) {}
refreshHubMistakeStatus().catch(function () {});

// —— v1.7.6（Round 26 分工B）三舱通用同步状态胶囊（GET_SYNC_STATUS 防御式刷新）——
// 与影音舱 player.js normalizeHubSyncStatus / hubSyncBadgeText 同构副本内核：四态归一化
// （is-synced / is-syncing / is-offline-queued / is-conflict）+ 文案映射 + 无响应中性隐藏态；
// PDF 阅读舱在启动与阅读进度变更（滚动节流 3s）时实时刷新，消除多端同步「盲操作」。
const HUB_SYNC_BADGE_STATES_V26 = ['is-synced', 'is-syncing', 'is-offline-queued', 'is-conflict'];
function normalizeHubSyncStatusV26(raw) {
  try {
    if (raw == null) return '';
    const s = String(raw).trim().toLowerCase();
    if (!s) return '';
    if (HUB_SYNC_BADGE_STATES_V26.indexOf(s) >= 0) return s;
    if (s === 'synced' || s === 'ok' || s === 'done') return 'is-synced';
    if (s === 'syncing' || s === 'pending') return 'is-syncing';
    if (s === 'offline_queued' || s === 'offline-queued' || s === 'queued' || s === 'offline') return 'is-offline-queued';
    if (s === 'conflict') return 'is-conflict';
    return '';
  } catch (_) { return ''; }
}
function renderHubSyncBadgeV26(status) {
  try {
    const b = document.getElementById('hub-sync-badge');
    if (!b) return '';
    const st = normalizeHubSyncStatusV26(status);
    for (let i = 0; i < HUB_SYNC_BADGE_STATES_V26.length; i++) {
      try { b.classList.remove(HUB_SYNC_BADGE_STATES_V26[i]); } catch (_) {}
    }
    if (st) {
      b.classList.add(st);
      b.hidden = false;
      b.textContent = st === 'is-synced' ? '☁️ 已同步' : st === 'is-syncing' ? '🔄 同步中…'
        : st === 'is-offline-queued' ? '⏳ 离线待同步' : '⚠️ 同步冲突';
      b.title = st === 'is-synced' ? '本地学习数据已同步至云端（WebDAV）'
        : st === 'is-syncing' ? '增量同步进行中，请稍候…'
        : st === 'is-offline-queued' ? '当前离线：阅读进度与长难句变更已入待同步队列，恢复联网后自动重试'
        : '检测到多端并发冲突，请到扩展设置页解决';
    } else {
      b.hidden = true;
      b.textContent = '';
      b.title = '';
    }
    return st;
  } catch (_) { return ''; }
}
async function refreshHubSyncBadgeV26() {
  let res = null;
  try {
    res = await Promise.resolve(chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS' }));
  } catch (_) { res = null; }
  let raw = '';
  try {
    if (res && typeof res === 'object') raw = res.status != null ? res.status : (res.state != null ? res.state : '');
    else if (typeof res === 'string') raw = res;
  } catch (_) { raw = ''; }
  return renderHubSyncBadgeV26(raw);
}
let hubSyncLastRefreshV26 = 0;
function scheduleHubSyncBadgeRefreshV26() {
  try {
    const now = Date.now();
    if (now - hubSyncLastRefreshV26 < 3000) return;
    hubSyncLastRefreshV26 = now;
    Promise.resolve(refreshHubSyncBadgeV26()).catch(function () {});
  } catch (_) {}
}
(function mountHubShell() {
  try {
    const MP = globalThis.__JP_MEDIA_PLAYER__;
    if (MP && typeof MP.renderUniversalHubNav === 'function') {
      const linkPresent = typeof MP.hasHubNavCssLink === 'function' && MP.hasHubNavCssLink(document);
      if (!linkPresent && typeof MP.HUB_NAV_CSS === 'string' && MP.HUB_NAV_CSS &&
          !document.getElementById('jp-hub-nav-style')) {
        const st = document.createElement('style');
        st.id = 'jp-hub-nav-style';
        st.textContent = MP.HUB_NAV_CSS;
        document.head.appendChild(st);
      }
      if (typeof MP.mountUniversalHubNav === 'function') MP.mountUniversalHubNav('pdf');
    }
  } catch (_) {}
  try {
    // v1.7.6（Round 26 分工B）：启动刷新同步胶囊 + 阅读进度变更（滚动）节流刷新
    Promise.resolve(refreshHubSyncBadgeV26()).catch(function () {});
    scrollEl.addEventListener('scroll', scheduleHubSyncBadgeRefreshV26, { passive: true });
  } catch (_) {}
  try {
    const HUB_TARGETS = {
      Digit1: '../media/player.html',
      Digit2: '../pdf/viewer.html',
      Digit3: '../epub/viewer.html',
    };
    document.addEventListener('keydown', function (e) {
      if (!e || !e.altKey || e.metaKey || e.ctrlKey) return;
      const target = HUB_TARGETS[e.code];
      if (!target) return;
      e.preventDefault();
      location.href = target;
    });
  } catch (_) {}
})();

const state = {
  doc: null,
  zoom: 1,
  pageEls: [],
  rendered: new Set(),
  rendering: new Set(),
  observer: null,
  currentPage: 0,
  name: '',
};

function resetDocument() {
  if (state.observer) { state.observer.disconnect(); state.observer = null; }
  state.doc = null;
  state.pageEls = [];
  state.rendered.clear();
  state.rendering.clear();
  state.currentPage = 0;
  pagesEl.innerHTML = '';
}

function setLoadState(t) { $('load-state').textContent = t || ''; }
function setPageInfo() {
  $('page-info').textContent = state.doc ? `${state.currentPage || '-'} / ${state.doc.numPages} 页` : '';
}
function setTitle(t) { $('doc-title').textContent = t || 'PDF 阅读器'; }

function hideWelcome() {
  $('drop-hint').hidden = true;
  $('err-card').hidden = true;
}

function showError(title, detail, retryUrl) {
  const card = $('err-card');
  card.innerHTML = '';
  const h = document.createElement('h3');
  h.textContent = title;
  const p = document.createElement('div');
  p.textContent = detail;
  card.appendChild(h);
  card.appendChild(p);
  if (retryUrl) {
    const b = document.createElement('button');
    b.className = 'tbtn';
    b.textContent = '授权访问该网站并重试';
    b.addEventListener('click', async () => {
      try {
        const origin = new URL(retryUrl).origin;
        const granted = await chrome.permissions.request({ origins: [origin + '/*'] });
        if (granted) loadFromUrl(retryUrl);
        else p.textContent = '未授权，无法读取该网站的 PDF。';
      } catch (e) {
        p.textContent = '授权失败：' + e.message;
      }
    });
    card.appendChild(b);
  }
  card.hidden = false;
  $('drop-hint').hidden = true;
}

async function loadDocument(source, name) {
  resetDocument();
  hideWelcome();
  setTitle(name || 'PDF 阅读器');
  setLoadState('加载中…');
  try {
    const task = pdfjsLib.getDocument({
      ...source,
      cMapUrl: CMAP_URL, // 日文 CID 字体解码表（1.3.0）
      cMapPacked: CMAP_PACKED,
      isEvalSupported: false, // 扩展页 CSP 禁 eval，提前关掉免告警
    });
    task.onProgress = function (p) {
      if (p && p.total && p.loaded < p.total) {
        setLoadState(`下载中 ${Math.round((p.loaded / p.total) * 100)}%`);
      }
    };
    const doc = await task.promise;
    state.doc = doc;
    setLoadState('');
    setPageInfo();
    buildPlaceholders();
    wireObserver();
  } catch (e) {
    setLoadState('');
    if (source.url) {
      showError('无法读取该 PDF', String(e.message || e) + '。该网站可能未授权或需要登录，可先把 PDF 下载到本地再拖进来。', source.url);
    } else {
      showError('无法打开 PDF', String(e.message || e));
    }
  }
}

function buildPlaceholders() {
  // 先给每页一个占位高度，渲染到该页时替换为真实尺寸
  state.pageEls = [];
  for (let i = 1; i <= state.doc.numPages; i++) {
    const holder = document.createElement('div');
    holder.className = 'pdf-page';
    holder.dataset.page = String(i);
    holder.style.height = '400px';
    pagesEl.appendChild(holder);
    state.pageEls.push(holder);
  }
}

function wireObserver() {
  state.observer = new IntersectionObserver(function (entries) {
    let best = 0;
    let bestRatio = 0;
    for (const en of entries) {
      const i = Number(en.target.dataset.page);
      if (en.isIntersecting) {
        renderPage(i);
        if (en.intersectionRatio > bestRatio) { bestRatio = en.intersectionRatio; best = i; }
      }
    }
    if (best && best !== state.currentPage) { state.currentPage = best; setPageInfo(); }
  }, { root: scrollEl, rootMargin: '700px 0px', threshold: [0, 0.25, 0.5] });
  state.pageEls.forEach(function (el) { state.observer.observe(el); });
}

async function renderPage(i) {
  if (!state.doc || state.rendered.has(i) || state.rendering.has(i)) return;
  state.rendering.add(i);
  try {
    const page = await state.doc.getPage(i);
    const holder = state.pageEls[i - 1];
    if (!holder) return;
    const base = page.getViewport({ scale: 1 });
    const scale = ((scrollEl.clientWidth - 48) / base.width) * state.zoom;
    const viewport = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    holder.innerHTML = '';
    holder.style.height = viewport.height + 'px';
    holder.style.width = viewport.width + 'px';

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = Math.floor(viewport.width) + 'px';
    canvas.style.height = Math.floor(viewport.height) + 'px';
    holder.appendChild(canvas);

    await page.render({
      canvasContext: canvas.getContext('2d', { alpha: false }),
      viewport,
      transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null,
    }).promise;

    // 文本层：双击/划词取词就在这层真实文本上发生
    const textContent = await page.getTextContent();
    const layer = document.createElement('div');
    layer.className = 'textLayer';
    holder.appendChild(layer);
    holder.style.setProperty('--scale-factor', String(scale));
    let textLayer;
    if (pdfjsLib.TextLayer) {
      textLayer = new pdfjsLib.TextLayer({ textContentSource: textContent, container: layer, viewport });
    } else {
      textLayer = pdfjsLib.renderTextLayer({ textContentSource: textContent, container: layer, viewport });
    }
    await textLayer.render();
    state.rendered.add(i);
  } catch (_) {
    // 单页渲染失败不拖垮整册
  } finally {
    state.rendering.delete(i);
  }
}

function rebuildAll() {
  if (!state.doc) return;
  state.rendered.clear();
  state.rendering.clear();
  state.pageEls.forEach(function (h) { h.innerHTML = ''; h.style.height = '400px'; });
  wireObserver(); // 重新观察并渲染可见页
}

// v1.6.8：字号缩放即时反馈（.hub-shortcut-toast 三舱统一轻量气泡）
$('zoom-in').addEventListener('click', function () { state.zoom = Math.min(3, state.zoom + 0.15); $('zoom-val').textContent = Math.round(state.zoom * 100) + '%'; showHubShortcutToast(formatHubReaderShortcutHint('zoom', state.zoom)); rebuildAll(); });
$('zoom-out').addEventListener('click', function () { state.zoom = Math.max(0.5, state.zoom - 0.15); $('zoom-val').textContent = Math.round(state.zoom * 100) + '%'; showHubShortcutToast(formatHubReaderShortcutHint('zoom', state.zoom)); rebuildAll(); });

$('btn-open').addEventListener('click', function () { $('file-input').click(); });
$('file-input').addEventListener('change', function () {
  const f = this.files && this.files[0];
  if (f) openLocalFile(f);
  this.value = '';
});

async function openLocalFile(file) {
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    showError('不是 PDF 文件', '请选择 .pdf 文件（ePub 请用 ePub 阅读器）。');
    return;
  }
  const buf = await file.arrayBuffer();
  loadDocument({ data: buf }, file.name);
}

async function loadFromUrl(url) {
  try {
    setLoadState('下载中…');
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const buf = await res.arrayBuffer();
    let name = '';
    try { name = decodeURIComponent(new URL(url).pathname.split('/').pop() || ''); } catch (_) {}
    await loadDocument({ data: buf }, name || url);
  } catch (e) {
    setLoadState('');
    showError('无法读取该 PDF', String(e.message || e) + '。可能未授权访问该网站，或该文件需要登录。', url);
  }
}

// —— 拖拽打开 ——
let dragDepth = 0;
document.addEventListener('dragenter', function (e) { e.preventDefault(); dragDepth++; document.body.classList.add('dragging'); });
document.addEventListener('dragleave', function () { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) document.body.classList.remove('dragging'); });
document.addEventListener('dragover', function (e) { e.preventDefault(); });
document.addEventListener('drop', function (e) {
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove('dragging');
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) openLocalFile(f);
});

// —— 滚动同步页码 ——
scrollEl.addEventListener('scroll', function () {
  if (!state.doc) return;
  const mid = scrollEl.scrollTop + scrollEl.clientHeight / 2;
  for (let i = 0; i < state.pageEls.length; i++) {
    const el = state.pageEls[i];
    const top = el.offsetTop;
    if (mid >= top && mid < top + el.offsetHeight) {
      if (state.currentPage !== i + 1) { state.currentPage = i + 1; setPageInfo(); }
      break;
    }
  }
}, { passive: true });

// —— 入口：?url=（右键菜单送来）或空态 ——
(function boot() {
  const q = new URLSearchParams(location.search);
  const url = q.get('url');
  if (url && /^https?:\/\//i.test(url)) {
    loadFromUrl(url);
  }
})();
