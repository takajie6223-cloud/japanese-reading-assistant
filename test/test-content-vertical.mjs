// v1.6.3 分工B 专项测试：content.js 竖排排版（縦書き）自适应与防划选破除引擎
// 手法：Node vm 沙箱（最小 DOM stub）载入完整 src/content/content.js，经
// window.__jptDebug.vt 暴露的纯函数逐项断言（坐标算法 / 竖排检测 / Ruby 与句型样式 /
// 破除引擎样式注入与事件接力）。用法：node test/test-content-vertical.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(path.join(ROOT, 'src/content/content.js'), 'utf8');

let ok = 0;
const bad = [];
function expect(name, cond) {
  if (cond) { ok++; console.log('  ✓', name); }
  else { bad.push(name); console.error('  ✗', name); }
}
function eq(name, actual, wanted) {
  const pass = actual === wanted;
  if (pass) { ok++; console.log('  ✓', name); }
  else {
    const msg = `${name}（got ${JSON.stringify(actual)}, want ${JSON.stringify(wanted)}）`;
    bad.push(msg); console.error('  ✗', msg);
  }
}

// —— DOM 桩 ——
function makeShadow() {
  return {
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    getElementById: () => null,
    querySelector: () => null,
  };
}
function makeEl(tag) {
  const cls = {
    _s: new Set(),
    add(...c) { c.forEach((x) => this._s.add(x)); },
    remove(...c) { c.forEach((x) => this._s.delete(x)); },
    toggle(c, f) {
      if (f === undefined) f = !this._s.has(c);
      if (f) this._s.add(c); else this._s.delete(c);
      return f;
    },
    contains(c) { return this._s.has(c); },
  };
  const el = {
    tag: tag || 'div',
    nodeType: 1,
    children: [],
    parentNode: null,
    isConnected: true,
    textContent: '',
    nodeValue: null,
    dataset: {},
    attributes: {},
    classList: cls,
    // 竖排检测/防划选探测的 computed style 覆写位
    __wm: 'horizontal-tb',
    __us: 'auto',
    __rect: null,
    // id 属性反射（content.js 用 el.id = ... 赋值，getAttribute 需可读）
    get id() { return this.getAttribute('id'); },
    set id(v) { this.setAttribute('id', v); },
    // innerHTML 镜像 textContent（syncDebug 的 gramCardText/bubbleText 依赖）
    get innerHTML() { return this._ih || ''; },
    set innerHTML(v) { this._ih = v; this.textContent = String(v).replace(/<[^>]*>/g, ''); },
    style: {
      cssText: '',
      props: {},
      setProperty(k, v) { this.props[k] = v; },
      removeProperty(k) { delete this.props[k]; },
    },
    get parentElement() {
      return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
    },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return k in this.attributes ? this.attributes[k] : null; },
    removeAttribute(k) { delete this.attributes[k]; },
    appendChild(c) { c.parentNode = this; this.children.push(c); return c; },
    remove() {
      if (this.parentNode) {
        const i = this.parentNode.children.indexOf(this);
        if (i >= 0) this.parentNode.children.splice(i, 1);
        this.parentNode = null;
      }
    },
    addEventListener() {},
    removeEventListener() {},
    attachShadow() { this.__shadow = makeShadow(); return this.__shadow; },
    getBoundingClientRect() {
      return this.__rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    },
    closest() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    checkVisibility() { return true; },
  };
  return el;
}
function makeTextNode(v, parent) {
  const n = {
    nodeType: 3,
    nodeValue: v,
    textContent: v,
    parentNode: parent || null,
    isConnected: true,
    __rect: null,
    get parentElement() { return this.parentNode; },
  };
  return n;
}

// —— 测试可控状态 ——
const state = {
  sel: null,          // window.getSelection() 返回值
  caret: undefined,   // document.caretRangeFromPoint 返回值
  rangeRect: null,    // document.createRange() 矩形
  mainEl: null,
  articleEl: null,
  rivalEl: null,
  insertParent: null, // range.insertNode 时给插入节点安排的父元素
  lastInserted: null, // 最近一次 range.insertNode 的节点（句型 span 捕获）
  clipboardText: null,
};

const docListeners = [];
function rangeStub() {
  return {
    setStart() {}, setEnd() {}, selectNodeContents() {},
    extractContents() { return makeEl('#frag'); },
    insertNode(n) {
      if (state.insertParent) n.parentNode = state.insertParent;
      state.lastInserted = n;
    },
    getBoundingClientRect() {
      return state.rangeRect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    },
  };
}
const documentStub = {
  nodeType: 9,
  title: 'テスト頁',
  documentElement: makeEl('html'),
  head: makeEl('head'),
  body: makeEl('body'),
  addEventListener(type, fn, opts) { docListeners.push({ type, fn, opts }); },
  removeEventListener() {},
  createElement: (tag) => makeEl(tag),
  createTextNode: (v) => makeTextNode(v),
  createDocumentFragment: () => makeEl('#frag'),
  createRange: () => rangeStub(),
  querySelector(sel) {
    if (sel === 'main') return state.mainEl;
    if (sel === 'article') return state.articleEl;
    if (sel === 'div[data-rv]') return state.rivalEl;
    return null;
  },
  querySelectorAll: () => [],
  elementFromPoint: () => null,
  hidden: false,
};
// TreeWalker 桩：深度优先收集文本节点（SHOW_TEXT=4），应用 acceptNode 过滤
documentStub.createTreeWalker = function (root, what, filter) {
  const out = [];
  (function walk(n) {
    for (const c of n.children || []) {
      if (c.nodeType === 3) {
        if (!filter || filter.acceptNode(c) === 1) out.push(c);
      } else if (c.nodeType === 1) walk(c);
    }
  })(root);
  let i = 0;
  return { nextNode: () => (i < out.length ? out[i++] : null) };
};
documentStub.caretRangeFromPoint = function () { return state.caret; };

const messageHandlers = [];
const sandbox = {
  console,
  setTimeout, clearTimeout,
  setInterval: () => 0, // content.js 的 1s 路由轮询不真跑（否则进程挂住）
  clearInterval: () => {},
  chrome: {
    runtime: {
      id: 'test',
      onMessage: { addListener: (fn) => messageHandlers.push(fn) },
      sendMessage: async () => null,
    },
    storage: {
      local: { get: async () => ({}), set: async () => {}, remove: async () => {} },
      sync: { get: async () => ({}), set: async () => {} },
    },
  },
  document: documentStub,
  location: {
    hostname: 'www.asahi.com', pathname: '/article/x', search: '',
    href: 'https://www.asahi.com/article/x',
  },
  navigator: { clipboard: { writeText: async (t) => { state.clipboardText = t; } } },
  fetch: async () => { throw new Error('offline'); },
  getComputedStyle(el) {
    return {
      writingMode: el && el.__wm ? el.__wm : 'horizontal-tb',
      userSelect: el && el.__us ? el.__us : 'auto',
      webkitUserSelect: (el && el.__us) || '',
      getPropertyValue: () => '',
    };
  },
  MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
  Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
  NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
  Intl, URL, URLSearchParams, Map, Set, WeakMap, WeakSet,
  Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math, AbortController,
  speechSynthesis: {
    getVoices: () => [], addEventListener() {}, cancel() {}, pause() {}, resume() {}, speak() {},
    paused: false, pending: false, speaking: false,
  },
  SpeechSynthesisUtterance: function (t) { this.text = t; },
  getSelection: () => state.sel,
  addEventListener() {}, removeEventListener() {},
  innerWidth: 1024, innerHeight: 768,
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(SRC, sandbox, { filename: 'content.js' });
await new Promise((r) => setTimeout(r, 30)); // init()/ytInit() 异步链消化

const vt = sandbox.__jptDebug && sandbox.__jptDebug.vt;
expect('沙箱载入 content.js 且 __jptDebug.vt 暴露齐全', !!vt &&
  typeof vt.isVerticalWritingMode === 'function' &&
  typeof vt.computeBubblePosition === 'function' &&
  typeof vt.rectNearPoint === 'function' &&
  typeof vt.furiBuildRuby === 'function' &&
  typeof vt.ensurePageStyle === 'function' &&
  typeof vt.selectionBlocked === 'function' &&
  typeof vt.enableTextSelectionFallback === 'function' &&
  typeof vt.guardEvent === 'function');

// ===== A. isVerticalWritingMode 检测（6 项）=====
const bodyEl = makeEl('body');
const artEl = makeEl('article');
bodyEl.appendChild(artEl);
const pV = makeEl('p');
artEl.appendChild(pV);
pV.__wm = 'vertical-rl';
eq('A1 vertical-rl 元素直接命中', vt.isVerticalWritingMode(pV), true);

const artV = makeEl('article');
artV.__wm = 'vertical-lr';
const pChild = makeEl('p');
artV.appendChild(pChild);
eq('A2 祖先 vertical-lr 继承命中', vt.isVerticalWritingMode(pChild), true);

const pS = makeEl('p');
pS.__wm = 'sideways-rl';
eq('A3 sideways-rl 命中', vt.isVerticalWritingMode(pS), true);

eq('A4 横排链（horizontal-tb）不误报', vt.isVerticalWritingMode(artEl), false);
eq('A5 文本节点经父元素命中竖排', vt.isVerticalWritingMode(makeTextNode('文章', pV)), true);
eq('A6 null/异常安全返回 false', vt.isVerticalWritingMode(null), false);

// ===== B. computeBubblePosition 横排回归（4 项）=====
{
  // 常规：x=选区中心-12，y=选区上缘-高-10
  const r1 = vt.computeBubblePosition(
    { left: 200, top: 300, right: 300, bottom: 320, width: 100, height: 20 },
    { w: 240, h: 120 }, { w: 1024, h: 768 }, false);
  eq('B1 横排常规上锚定 x=238', r1.x, 238);
  eq('B1 横排常规上锚定 y=170', r1.y, 170);
  // 顶部放不下翻到选区下方
  const r2 = vt.computeBubblePosition(
    { left: 100, top: 20, right: 200, bottom: 40, width: 100, height: 20 },
    { w: 240, h: 120 }, { w: 1024, h: 768 }, false);
  eq('B2 横排顶部不足翻下方 y=50', r2.y, 50);
  // 选区贴近右缘：x 中心钳 [12, vw-12] 后再 -12
  const r3 = vt.computeBubblePosition(
    { left: 1000, top: 300, right: 1100, bottom: 320, width: 100, height: 20 },
    { w: 240, h: 120 }, { w: 1024, h: 768 }, false);
  eq('B3 横排右缘 x 钳制 =1000', r3.x, 1000);
}

// ===== C. computeBubblePosition 竖排四向智能锚定（8 项）=====
{
  const bw = 430, bh = 200, vw = 1024, vh = 768;
  // 左侧空间充足：贴左
  const v1 = vt.computeBubblePosition(
    { left: 500, top: 100, right: 515, bottom: 600, width: 15, height: 500 },
    { w: bw, h: bh }, { w: vw, h: vh }, true, 300);
  eq('C1 竖排左侧优先 x=left-w-12=58', v1.x, 58);
  eq('C1 竖排左侧优先 side=left', v1.side, 'left');
  eq('C2 竖排 y 锚鼠标释放点 =300', v1.y, 300);
  // 左侧不足：翻右侧
  const v2 = vt.computeBubblePosition(
    { left: 300, top: 100, right: 315, bottom: 600, width: 15, height: 500 },
    { w: bw, h: bh }, { w: vw, h: vh }, true, 300);
  eq('C3 竖排左侧不足翻右 x=right+12=327', v2.x, 327);
  eq('C3 竖排左侧不足翻右 side=right', v2.side, 'right');
  // 两侧都不足：按较大可用侧贴边钳制（此例右缘可用更大 → 钳到 vw-w-12）
  const v3 = vt.computeBubblePosition(
    { left: 490, top: 100, right: 505, bottom: 600, width: 15, height: 500 },
    { w: 500, h: 200 }, { w: 1024, h: 768 }, true, 300);
  eq('C4 竖排双不足贴边钳 x=vw-w-12=512', v3.x, 512);
  expect('C4 竖排 x 严格落在 [12, vw-w-12]', v3.x >= 12 && v3.x <= 1024 - 500 - 12);
  // y 视窗钳制
  const v4 = vt.computeBubblePosition(
    { left: 500, top: 100, right: 515, bottom: 600, width: 15, height: 500 },
    { w: bw, h: bh }, { w: vw, h: vh }, true, 5000);
  eq('C5 竖排 y 下沿钳 vh-h-12=556', v4.y, 556);
  const v5 = vt.computeBubblePosition(
    { left: 500, top: 100, right: 515, bottom: 600, width: 15, height: 500 },
    { w: bw, h: bh }, { w: vw, h: vh }, true, 0);
  eq('C6 竖排 y 上沿钳 12', v5.y, 12);
  const v6 = vt.computeBubblePosition(
    { left: 500, top: 100, right: 515, bottom: 600, width: 15, height: 500 },
    { w: bw, h: bh }, { w: vw, h: vh }, true, null);
  eq('C7 无鼠标释放点回退选区顶部 y=100', v6.y, 100);
}

// ===== D. rectNearPoint 竖排轴向容差修正（4 项）=====
{
  const rect = { left: 100, right: 112, top: 200, bottom: 400 };
  eq('D1 竖排 Y 主轴放宽 18（下沿 +15 命中）', vt.rectNearPoint(rect, 106, 415, true), true);
  eq('D1b 同一点横排不放宽（y 超界拒）', vt.rectNearPoint(rect, 106, 415), false);
  eq('D2 竖排 X 换行轴收紧 6（右沿 +8 拒）', vt.rectNearPoint(rect, 119, 300, true), false);
  eq('D2b 同一点横排 ±10 命中', vt.rectNearPoint(rect, 119, 300), true);
}

// ===== E. 竖排 Ruby 注音「ふ」样式适配（5 项）=====
{
  const rv = vt.furiBuildRuby('漢字', 'かんじ', true);
  eq('E1 竖排 ruby 显式 ruby-position=over', rv.style.props['ruby-position'], 'over');
  const rtV = rv.children[1];
  expect('E1b 竖排 rt cssText 含 writing-mode:inherit + 0.55em',
    rtV.style.cssText.indexOf('writing-mode:inherit') >= 0 &&
    rtV.style.cssText.indexOf('font-size:0.55em') >= 0);

  const rh = vt.furiBuildRuby('漢字', 'かんじ', false);
  expect('E2 横排 ruby 不设 ruby-position，rt 保持 0.45em 无 writing-mode',
    !('ruby-position' in rh.style.props) &&
    rh.children[1].style.cssText.indexOf('font-size:0.45em') >= 0 &&
    rh.children[1].style.cssText.indexOf('writing-mode') < 0);

  const before = documentStub.head.children.length;
  const styleEl = vt.ensurePageStyle();
  expect('E3 页面级竖排 ruby 样式注入（含 ruby-position: over / writing-mode: inherit）',
    !!styleEl && styleEl.textContent.indexOf('ruby-position: over') >= 0 &&
    styleEl.textContent.indexOf('writing-mode: inherit') >= 0);
  vt.ensurePageStyle();
  eq('E3b 页面样式幂等注入（不再追加）', documentStub.head.children.length, before + 1);

  const hostShadow = sandbox.__jptHost && sandbox.__jptHost.__shadow;
  const shadowCss = hostShadow && hostShadow.children[0] ? hostShadow.children[0].textContent : '';
  expect('E4 Shadow DOM 样式表含竖排 ruby 规则',
    shadowCss.indexOf('[writing-mode^="vertical"] ruby') >= 0 &&
    shadowCss.indexOf('ruby-position: over') >= 0);
}

// ===== F. 防划选破除引擎（11 项）=====
{
  // 检测（同步窗口内设位/复位，避免与 init 的 1200ms 探测宏任务交叉）
  documentStub.body.__us = 'none';
  eq('F1 body user-select:none 检测命中', vt.selectionBlocked(), true);
  documentStub.body.__us = 'auto';
  state.mainEl = makeEl('main');
  state.mainEl.__us = 'none';
  eq('F2 main user-select:none 检测命中', vt.selectionBlocked(), true);
  state.mainEl = null;
  state.articleEl = makeEl('article');
  state.articleEl.__us = 'none';
  eq('F3 article user-select:none 检测命中', vt.selectionBlocked(), true);
  state.articleEl = null;
  eq('F4 全容器 auto 不误报', vt.selectionBlocked(), false);

  // 样式注入 + 守卫挂载（幂等）
  const headBefore = documentStub.head.children.length;
  vt.enableTextSelectionFallback();
  const injected = documentStub.head.children[documentStub.head.children.length - 1];
  expect('F5 注入覆盖样式（文本=UNBLOCK_CSS、id/data-jpt-unblock 齐全）',
    !!injected && injected.textContent === vt.unblockCss &&
    injected.getAttribute('id') === 'jpt-unblock-style' &&
    injected.getAttribute('data-jpt-unblock') === '1');
  expect('F5b 守卫监听已登记（selectstart/mousedown/copy 均为 capture）',
    ['selectstart', 'mousedown', 'copy'].every((t) =>
      docListeners.some((l) => l.type === t && l.opts && l.opts.capture === true)));
  vt.enableTextSelectionFallback();
  eq('F6 样式注入幂等（二次调用不追加）', documentStub.head.children.length, headBefore + 1);
  eq('F6b 守卫挂载幂等（guardWired 稳定 true）', vt.unblockState().guardWired, true);

  // mousedown：指针记录
  const paraEl = makeEl('p');
  vt.guardEvent({ type: 'mousedown', clientX: 100, clientY: 80, altKey: false, target: paraEl });
  eq('F7 守卫记录最近指针坐标 (100,80)', vt.pointer.x === 100 && vt.pointer.y === 80, true);

  // selectstart 接力：守卫停用 + 无 Alt → 不出泡
  messageHandlers[0]({ type: 'SETTINGS_UPDATED', settings: { enableSelection: false } });
  state.caret = null;
  vt.guardEvent({ type: 'selectstart', altKey: false, target: paraEl, defaultPrevented: true });
  await new Promise((r) => setTimeout(r, 20));
  eq('F8 插件停用且无 Alt：被拦 selectstart 不接力', sandbox.__jptDebug.head(), '');

  // selectstart 接力：启用态 + 被拦 → caret 几何取词出泡
  messageHandlers[0]({ type: 'SETTINGS_UPDATED', settings: { enableSelection: true } });
  const textNode = makeTextNode('吾輩は猫である。名前はまだ無い。', paraEl);
  paraEl.appendChild(textNode);
  state.caret = { startContainer: textNode, startOffset: 3 }; // 点在「猫」
  state.rangeRect = { left: 90, top: 74, right: 110, bottom: 96, width: 20, height: 22 };
  vt.guardEvent({ type: 'selectstart', altKey: false, target: textNode, defaultPrevented: true });
  await new Promise((r) => setTimeout(r, 30));
  eq('F9 被拦 selectstart 接力取词出泡（head=吾輩は猫である）',
    sandbox.__jptDebug.head(), '吾輩は猫である');
  const shownBubble = (sandbox.__jptHost.__shadow.children || [])
    .find((c) => c.classList && c.classList.contains('jp-show'));
  const bx = shownBubble ? parseInt(shownBubble.style.left, 10) : NaN;
  const by = shownBubble ? parseInt(shownBubble.style.top, 10) : NaN;
  expect('F9b 接力气泡可见且坐标落在视窗内',
    sandbox.__jptDebug.visible() === true &&
    Number.isFinite(bx) && Number.isFinite(by) &&
    bx >= 8 && bx <= 1024 - 240 && by >= 8 && by <= 768 - 120);

  // copy 接力：页面拦 copy → 剪贴板回写 + 即时查词
  state.clipboardText = null;
  const selEl = makeEl('span');
  paraEl.appendChild(selEl);
  state.sel = {
    isCollapsed: false,
    rangeCount: 1,
    anchorNode: textNode,
    anchorOffset: 0,
    focusNode: textNode,
    focusOffset: 4,
    toString: () => '吾輩は猫である',
    getRangeAt: () => rangeStub(),
  };
  vt.guardEvent({ type: 'copy', altKey: false, target: selEl, defaultPrevented: true });
  await new Promise((r) => setTimeout(r, 30));
  eq('F10 被拦 copy 剪贴板回写选区文本', state.clipboardText, '吾輩は猫である');
  eq('F10b 被拦 copy 照常触发即时查词气泡', sandbox.__jptDebug.head(), '吾輩は猫である');
}

// ===== G. 句型标注「文」竖排傍线与 mini 卡贴靠（5 项）=====
{
  // 竖排段落包裹：span 傍线切右侧（border-right）
  const paraV = makeEl('p');
  paraV.__wm = 'vertical-rl';
  const tnV = makeTextNode('これはテストだ。', paraV);
  paraV.appendChild(tnV);
  state.insertParent = paraV;
  state.lastInserted = null;
  const wrappedV = vt.gramWrap([{ node: tnV, text: 'これはテストだ。' }],
    [{ pos: 6, f: 'だ', name: '断定助詞だ', level: 'N5', mean: '是' }]);
  eq('G1 竖排段落命中包裹 1 处', wrappedV, 1);
  expect('G1b 竖排 span 傍线为 border-right',
    !!state.lastInserted && state.lastInserted.style.cssText.indexOf('border-right:2px dotted') >= 0);

  // 横排段落：保持 border-bottom
  const paraH = makeEl('p');
  const tnH = makeTextNode('これはテストだ。', paraH);
  paraH.appendChild(tnH);
  state.insertParent = paraH;
  state.lastInserted = null;
  vt.gramWrap([{ node: tnH, text: 'これはテストだ。' }],
    [{ pos: 6, f: 'だ', name: '断定助詞だ', level: 'N5', mean: '是' }]);
  expect('G2 横排 span 傍线保持 border-bottom',
    !!state.lastInserted && state.lastInserted.style.cssText.indexOf('border-bottom:2px dotted') >= 0);

  // mini 卡竖排贴靠：出现在 span 左侧（复用 computeBubblePosition）
  state.insertParent = paraV;
  state.lastInserted = null;
  vt.gramWrap([{ node: tnV, text: 'これはテストだ。' }],
    [{ pos: 6, f: 'だ', name: '断定助詞だ', level: 'N5', mean: '是' }]);
  const spanCard = state.lastInserted;
  spanCard.__rect = { left: 400, top: 200, right: 415, bottom: 610, width: 15, height: 410 };
  vt.gramShowCard(spanCard);
  const st = sandbox.__jptState || {};
  eq('G3 竖排容器内 mini 卡显示', st.gramCard, true);
  eq('G3b mini 卡贴靠 span 左侧（left=400-300-12=88px）',
    st.gramCardPos && st.gramCardPos.left, '88px');
  expect('G3c mini 卡内容为命中句型名', (st.gramCardText || '').indexOf('断定助詞だ') >= 0);
}

// ===== H. 竖排判定锚 vtDetectFromRect（3 项）=====
{
  state.sel = { anchorNode: pV }; // pV 在 vertical-rl 容器链上（A1 建）
  eq('H1 选区锚点元素命中竖排', vt.detectFromRect({ left: 0, top: 0, right: 10, bottom: 10 }), true);
  state.sel = { anchorNode: artEl }; // 横排链
  eq('H2 选区锚点横排不误报', vt.detectFromRect({ left: 0, top: 0, right: 10, bottom: 10 }), false);
  state.sel = null;
  eq('H3 无选区且无命中元素安全返回 false',
    vt.detectFromRect({ left: 0, top: 0, right: 10, bottom: 10 }), false);
}

console.log(`\n${ok} 通过, ${bad.length} 失败${bad.length ? ': ' + bad.join(' / ') : ''}`);
process.exit(bad.length ? 1 : 0);
