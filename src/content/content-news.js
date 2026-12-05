// 日语划词翻译 - 专业日语新闻深度精读套件（v2.0.0）
// 注入顺序：content-video.js → content-live.js → content-news.js → content.js
// 挂载：globalThis.__JP_NEWS_KIT__（及 CommonJS module.exports 供 Node 单测）
// 核心能力：
//   1. 十大主流日媒精准正文与标题（h1, h2, h3）提取规则（NHK News Web / NHK Easy、Yahoo!ニュース、
//      日経、朝日、毎日、読売、産経、文春、東洋経済、ITmedia/Impress）+ 通用文本密度退避算法，
//      强制剔除点击榜/相关推荐噪音，自动识别并跳过 NHK Easy 原生 <ruby> 避免重复注音
//   2. IntersectionObserver({ rootMargin: '600px 0px' }) 首屏极速流式调度器
//   3. 正文局部三重防死循环 MutationObserver（mutatingSelf 锁 + observer.takeRecords() +
//      忽略 [data-jpt-ruby]/.jp-gram/[data-jpt-bilingual] + 300ms 空闲批处理去重）
//   4. 「対」整页双语段落对照控制器（横排渲染段下译文块，vertical-rl 竖排自动渲染段左竖排译文列，
//      且被文章透视统计自动忽略；全程 createElement + textContent 严守 Trusted Types）
(function (global) {
  'use strict';

  const JP_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u31F0-\u31FF\uFF66-\uFF9F\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\u3005\u3006]/;
  const VT_WM_RE = /(?:^|\s)(?:vertical-(?:rl|lr)|sideways-(?:rl|lr))(?=\s|$)/i;

  const NEWS_PARA_SEL = 'h1, h2, h3, p, li, dd, td, blockquote, figcaption';
  const HEADING_TAG_RE = /^H[123]$/i;

  // —— 1. 十大主流日媒精准提取与去噪规则库 ——
  const NEWS_SITE_RULES = [
    {
      id: 'nhk',
      hostRe: /(^|\.)(nhk\.or\.jp|news\.web\.nhk)$/i,
      mainSelectors: ['article.module--detail', '.content--detail-main', '#js-article-body', '.article-main', 'main article', 'article'],
      noiseSelectors: ['.module--related', '.content--ranking', '.ranking-list', '.share-list', '.easy-dic-balloon', 'aside', 'nav', 'footer'],
      detectNhkEasy: function (url, doc) {
        if (/\/news\/easy\//i.test(String(url || ''))) return true;
        try {
          return !!(doc && doc.querySelector && (doc.querySelector('.article-main__body ruby') || doc.querySelector('#js-article-body.easy')));
        } catch (_) { return false; }
      },
    },
    {
      id: 'yahoo',
      hostRe: /(^|\.)news\.yahoo\.co\.jp$/i,
      mainSelectors: ['article #uamods', 'article [data-ual-view-type="digest"]', '#uamods', 'main article', 'article'],
      noiseSelectors: ['#uamods-pickup', '#uamods-also', '[data-ual*="ranking"]', '[class*="Ranking"]', '.sc-comments', 'aside', 'nav', 'footer'],
    },
    {
      id: 'nikkei',
      hostRe: /(^|\.)nikkei\.com$/i,
      mainSelectors: ['article [data-track-article-body]', '.article-body', 'main article', 'article'],
      noiseSelectors: ['[data-track-related]', '.recommend-list', '.paywall-banner', '[class*="ranking" i]', 'aside', 'nav', 'footer'],
    },
    {
      id: 'asahi',
      hostRe: /(^|\.)asahi\.com$/i,
      mainSelectors: ['.ArticleText', '.nfyQp', '.p-article__body', 'main article', 'article'],
      noiseSelectors: ['.Ranking', '.RelatedArticles', '.c-aside', 'figure figcaption.credit', '.LoginGuide', 'aside', 'nav', 'footer'],
    },
    {
      id: 'mainichi',
      hostRe: /(^|\.)mainichi\.jp$/i,
      mainSelectors: ['#articledetail-body', '.articledetail-body', '.main-text', 'main article', 'article'],
      noiseSelectors: ['.ranking', '.related-list', '.articledetail-sub', 'aside', 'nav', 'footer'],
    },
    {
      id: 'yomiuri',
      hostRe: /(^|\.)yomiuri\.co\.jp$/i,
      mainSelectors: ['.p-main-contents', '.article-body', 'main article', 'article'],
      noiseSelectors: ['.p-ranking', '.p-related', '.c-aside', 'aside', 'nav', 'footer'],
    },
    {
      id: 'sankei',
      hostRe: /(^|\.)sankei\.com$/i,
      mainSelectors: ['.article-body', '.story-card-body', 'main article', 'article'],
      noiseSelectors: ['.ranking-list', '.related-news', 'aside', 'nav', 'footer'],
    },
    {
      id: 'bunshun',
      hostRe: /(^|\.)bunshun\.jp$/i,
      mainSelectors: ['.article-body', '#article-body', 'main article', 'article'],
      noiseSelectors: ['.ranking', '.related-articles', '.author-profile', 'aside', 'nav', 'footer'],
    },
    {
      id: 'toyokeizai',
      hostRe: /(^|\.)toyokeizai\.net$/i,
      mainSelectors: ['#article-body-inner', '.article-body', 'main article', 'article'],
      noiseSelectors: ['.ranking-box', '.related-articles', '.author-box', 'aside', 'nav', 'footer'],
    },
    {
      id: 'x',
      hostRe: /(^|\.)(x\.com|twitter\.com)$/i,
      isX: true,
      mainSelectors: ['main[role="main"]', '[data-testid="primaryColumn"]', 'main'],
      paraSelector: '[data-testid="tweetText"], [data-testid="twitterArticleRichTextView"] p, [data-testid="twitterArticleRichTextView"] h1, [data-testid="twitterArticleRichTextView"] h2, [data-testid="twitterArticleRichTextView"] blockquote',
      noiseSelectors: ['[data-testid="sidebarColumn"]', '[data-testid="trend"]', '[data-testid="UserCell"]', 'aside', 'nav', 'header', 'footer'],
    },
    {
      id: 'itmedia',
      hostRe: /(^|\.)(itmedia\.co\.jp|impress\.co\.jp|diamond\.jp)$/i,
      mainSelectors: ['#cmsBody', '.tmplArticle', '.article-body', 'main article', 'article'],
      noiseSelectors: ['#cmsRelated', '.rankingBox', '.colBoxRanking', '.related-articles', 'aside', 'nav', 'footer'],
    },
  ];

  function isXSite(url) {
    const host = parseHostname(url);
    return /(^|\.)(x\.com|twitter\.com)$/i.test(host);
  }

  // 从 X 推文元素（或其子文本节点）提取真实推文永久链接与作者 @handle（支持主推/引用推/回复）
  function extractXTweetContext(el, fallbackUrl, fallbackTitle) {
    const out = {
      url: String(fallbackUrl || ''),
      title: String(fallbackTitle || ''),
      handle: '',
      isQuote: false,
      isX: false,
    };
    try {
      if (!el || typeof el.closest !== 'function') return out;
      const article = el.closest('article[data-testid="tweet"]');
      if (!article) return out;
      out.isX = true;
      const quoteBox = el.closest('[data-testid="quoteTweet"], [role="link"]');
      const isInQuote = !!(quoteBox && article.contains(quoteBox) && quoteBox !== article && quoteBox.querySelector && quoteBox.querySelector('[data-testid="tweetText"]'));
      out.isQuote = isInQuote;
      const scope = isInQuote ? quoteBox : article;
      let statusLink = null;
      if (typeof scope.querySelector === 'function') {
        statusLink = scope.querySelector('a[href*="/status/"] time')
          ? scope.querySelector('a[href*="/status/"] time').closest('a')
          : scope.querySelector('a[href*="/status/"]');
      }
      if (!statusLink && scope !== article && typeof article.querySelector === 'function') {
        statusLink = article.querySelector('a[href*="/status/"]');
      }
      if (statusLink) {
        const href = String(statusLink.getAttribute('href') || statusLink.href || '');
        if (href) {
          try {
            const fullUrl = new URL(href, 'https://x.com').href;
            out.url = fullUrl;
            const m = fullUrl.match(/https?:\/\/(?:x|twitter)\.com\/([A-Za-z0-9_]+)\/status\/\d+/i);
            if (m && m[1]) out.handle = '@' + m[1];
          } catch (_) {}
        }
      }
      if (!out.handle && typeof scope.querySelector === 'function') {
        const userEl = scope.querySelector('[data-testid="User-Name"]');
        if (userEl) {
          const hm = String(userEl.textContent || '').match(/@[A-Za-z0-9_]+/);
          if (hm) out.handle = hm[0];
        }
      }
      if (out.handle) {
        out.title = 'X ' + out.handle + (isInQuote ? '（引用）' : '');
      }
    } catch (_) {}
    return out;
  }

  const GLOBAL_NOISE_SEL = [
    '[data-jpt-bilingual]',
    '[data-jpt-x-btn]',
    '[data-jpt]',
    'div[data-rv]',
    'aside',
    'nav',
    'footer',
    '[role="navigation"]',
    '[role="complementary"]',
    '.ranking',
    '.access-ranking',
    '[id*="ranking" i]',
    '[class*="ranking" i]',
    '[id*="related" i]',
    '[class*="related" i]',
    '[class*="recommend" i]',
    '.paywall',
    '.paywall-banner',
    '.ad-container',
    '.advertisement',
    '#comments',
    '.comment-list',
  ].join(', ');

  const NOISE_CLASS_OR_ID_RE = /(?:^|[-_ ])(ranking|access[-_]?ranking|related|recommend|pickup|sidebar|aside|paywall|comment|ad[-_]?box|share[-_]?list)(?:$|[-_ ])/i;

  function parseHostname(url) {
    try {
      const href = typeof url === 'string' ? url : (url && url.href ? String(url.href) : '');
      if (!href) return '';
      return new URL(href, 'https://example.invalid').hostname.toLowerCase();
    } catch (_) {
      return '';
    }
  }

  function matchNewsSiteRule(url, doc) {
    const host = parseHostname(url);
    if (!host) return null;
    for (let i = 0; i < NEWS_SITE_RULES.length; i++) {
      const r = NEWS_SITE_RULES[i];
      if (r.hostRe.test(host)) {
        const isEasy = typeof r.detectNhkEasy === 'function' ? r.detectNhkEasy(url, doc) : false;
        return Object.assign({}, r, { isNhkEasy: isEasy });
      }
    }
    return null;
  }

  function countJapaneseChars(s) {
    const str = String(s || '');
    let n = 0;
    for (let i = 0; i < str.length; i++) {
      if (JP_CHAR_RE.test(str.charAt(i))) n++;
    }
    return n;
  }

  function looksJapanese(s) {
    return JP_CHAR_RE.test(String(s || ''));
  }

  // 检测元素是否包含站点原生 <ruby>（如 NHK News Web Easy），排除本扩展注入的 ruby[data-jpt-ruby="1"]
  function hasNativeRuby(el) {
    if (!el || typeof el.querySelectorAll !== 'function') return false;
    try {
      const rubies = el.querySelectorAll('ruby');
      if (!rubies || !rubies.length) return false;
      for (let i = 0; i < rubies.length; i++) {
        const rb = rubies[i];
        const own = typeof rb.getAttribute === 'function' ? rb.getAttribute('data-jpt-ruby') : null;
        if (own !== '1') return true;
      }
    } catch (_) {}
    return false;
  }

  // 检测元素自身或其祖先是否处于噪音区（点击榜、相关推荐、侧栏、插件双语块等）
  function isNoiseElement(el, siteRule, stopRoot) {
    if (!el) return true;
    try {
      if (typeof el.getAttribute === 'function' && el.getAttribute('data-jpt-bilingual') === '1') return true;
      if (typeof el.closest === 'function') {
        if (el.closest(GLOBAL_NOISE_SEL)) return true;
        if (siteRule && Array.isArray(siteRule.noiseSelectors) && siteRule.noiseSelectors.length) {
          if (el.closest(siteRule.noiseSelectors.join(', '))) return true;
        }
      }
      // 兼容轻量 DOM 桩（closest 恒返回 null 的单测环境）：沿 parentElement 向上检查属性与类名
      let cur = el;
      while (cur && cur !== stopRoot) {
        if (typeof cur.getAttribute === 'function') {
          if (cur.getAttribute('data-jpt-bilingual') === '1' || cur.getAttribute('data-jpt') === '1') return true;
          const role = String(cur.getAttribute('role') || '').toLowerCase();
          if (role === 'navigation' || role === 'complementary') return true;
          const ual = String(cur.getAttribute('data-ual-view-type') || cur.getAttribute('data-ual') || '');
          if (/ranking|pickup|related/i.test(ual)) return true;
        }
        const tag = String(cur.tagName || cur.tag || '').toUpperCase();
        if (tag === 'ASIDE' || tag === 'NAV' || tag === 'FOOTER') return true;
        const idStr = typeof cur.getAttribute === 'function' ? String(cur.getAttribute('id') || '') : String(cur.id || '');
        const clsStr = typeof cur.className === 'string'
          ? cur.className
          : (cur.getAttribute ? String(cur.getAttribute('class') || '') : '');
        if ((idStr && NOISE_CLASS_OR_ID_RE.test(idStr)) || (clsStr && NOISE_CLASS_OR_ID_RE.test(clsStr))) {
          return true;
        }
        cur = cur.parentElement || cur.parentNode || null;
      }
    } catch (_) {}
    return false;
  }

  // 净化提取段落日文纯文本：剥离 <rt>/<rp>（防 NHK Easy 原生假名或本插件注音假名混入正文）与 [data-jpt-bilingual]
  function extractCleanParagraphText(el) {
    if (!el) return '';
    try {
      const hasRubyOrBi = typeof el.querySelector === 'function' &&
        (el.querySelector('rt') || el.querySelector('rp') || el.querySelector('[data-jpt-bilingual]'));
      const kids = el.childNodes || el.children;
      if (!hasRubyOrBi && (!kids || !kids.length)) {
        return String(el.textContent || '').replace(/\s+/g, ' ').trim();
      }
      if (kids && kids.length) {
        let out = '';
        const walk = function (n) {
          if (!n) return;
          if (n.nodeType === 3) {
            out += String(n.nodeValue || '');
            return;
          }
          if (n.nodeType !== 1) return;
          const tag = String(n.tagName || n.tag || '').toUpperCase();
          if (tag === 'RT' || tag === 'RP' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return;
          if (typeof n.getAttribute === 'function' && (n.getAttribute('data-jpt-bilingual') === '1' || n.getAttribute('data-jpt-x-btn') === '1')) return;
          const ch = n.childNodes || n.children || [];
          if (!ch.length && n.textContent) {
            out += String(n.textContent);
            return;
          }
          for (let i = 0; i < ch.length; i++) walk(ch[i]);
        };
        walk(el);
        return out.replace(/\s+/g, ' ').trim();
      }
      return String(el.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (_) {
      return String((el && el.textContent) || '').replace(/\s+/g, ' ').trim();
    }
  }

  // 通用文本密度退避算法：对候选容器按「日文字符数 × 非链接正文占比」评分选出最佳正文容器
  function findBestContainerByDensity(doc, siteRule) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.querySelector !== 'function') return null;

    if (siteRule && Array.isArray(siteRule.mainSelectors)) {
      for (let i = 0; i < siteRule.mainSelectors.length; i++) {
        let found = null;
        try { found = d.querySelector(siteRule.mainSelectors[i]); } catch (_) { found = null; }
        if (found) return found;
      }
    }

    if (typeof d.querySelectorAll === 'function') {
      let cands = [];
      try {
        cands = Array.prototype.slice.call(
          d.querySelectorAll('article, main, [role="main"], .article-body, .post-content, .entry-content')
        );
      } catch (_) { cands = []; }

      let bestEl = null;
      let bestScore = 0;
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        if (!c || isNoiseElement(c, siteRule, d.body)) continue;
        const totalJp = countJapaneseChars(c.textContent || '');
        if (totalJp < 20) continue;
        let linkJp = 0;
        if (typeof c.querySelectorAll === 'function') {
          try {
            const links = c.querySelectorAll('a');
            for (let k = 0; k < links.length; k++) {
              linkJp += countJapaneseChars(links[k].textContent || '');
            }
          } catch (_) {}
        }
        const linkRatio = Math.min(0.9, linkJp / Math.max(1, totalJp));
        const score = totalJp * (1 - linkRatio);
        if (score > bestScore) {
          bestScore = score;
          bestEl = c;
        }
      }
      if (bestEl) return bestEl;
    }

    try {
      return d.querySelector('main') || d.querySelector('article') || d.body || null;
    } catch (_) {
      return d.body || null;
    }
  }

  /**
   * extractArticleElements(doc, url, options)
   * 提取净化后的新闻标题（h1, h2, h3）与正文段落元素列表。
   * options: { includeHeadings = true, skipNativeRuby = false, minLen = 5, maxLen = 1500, maxCount = 800 }
   */
  function extractArticleElements(doc, url, options) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return [];
    const opts = (options && typeof options === 'object') ? options : {};
    const includeHeadings = opts.includeHeadings !== false;
    const skipNative = !!opts.skipNativeRuby;
    const minLen = typeof opts.minLen === 'number' ? opts.minLen : 5;
    const maxLen = typeof opts.maxLen === 'number' ? opts.maxLen : 1500;
    const maxCount = typeof opts.maxCount === 'number' ? opts.maxCount : 800;

    const rule = matchNewsSiteRule(url, d);
    const root = findBestContainerByDensity(d, rule);
    if (!root || typeof root.querySelectorAll !== 'function') return [];

    const out = [];
    const seen = new Set();

    const pushCandidate = function (el, rawSet) {
      if (!el || seen.has(el) || out.length >= maxCount) return;
      if (isNoiseElement(el, rule, root)) return;

      const tag = String(el.tagName || el.tag || '').toUpperCase();
      const isHeading = HEADING_TAG_RE.test(tag);
      if (isHeading && !includeHeadings) return;

      // 嵌套去重：祖先已在候选集中则跳过；非标题块内若仍嵌套 <p> 则取内层 <p>
      if (rawSet) {
        for (let anc = el.parentElement; anc && anc !== root; anc = anc.parentElement) {
          if (rawSet.has(anc)) return;
        }
      }
      if (!isHeading && typeof el.querySelector === 'function' && el.querySelector('p')) {
        return;
      }

      // 跳过隐藏节点
      try {
        if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ checkOpacity: false, checkVisibilityCSS: false })) {
          return;
        }
        if (typeof el.getBoundingClientRect === 'function') {
          const r = el.getBoundingClientRect();
          // 仅当存在真实宽高且被显式置 0 时剔除（兼容未布局但非隐藏的初始状态：width<0 或 0×0 视情况）
          if (r && (r.width < 0 || r.height < 0)) return;
          if (r && r.width === 0 && r.height === 0 && el.style && el.style.display === 'none') return;
        }
      } catch (_) {}

      const nativeRuby = hasNativeRuby(el);
      if (skipNative && (nativeRuby || (rule && rule.isNhkEasy && nativeRuby))) {
        return;
      }

      const text = extractCleanParagraphText(el);
      const effMin = isHeading ? Math.min(4, minLen) : minLen;
      if (text.length < effMin || text.length > maxLen) return;
      if (!looksJapanese(text)) return;

      // 过滤纯链接列表项（如正文底部残存的「関連記事：〇〇」单条跳转 li）
      if (tag === 'LI' && typeof el.querySelector === 'function') {
        const a = el.querySelector('a');
        if (a) {
          const aText = extractCleanParagraphText(a);
          if (aText.length >= text.length * 0.9) return;
        }
      }

      seen.add(el);
      out.push({
        el: el,
        text: text,
        isHeading: isHeading,
        hasNativeRuby: nativeRuby,
        siteId: rule ? rule.id : 'generic',
      });
    };

    // 若文章主标题 <h1> 位于 <article> 头部但不在正文子容器 root 内，先补采主标题
    if (includeHeadings && d !== root && typeof d.querySelectorAll === 'function') {
      try {
        const topH1s = d.querySelectorAll('article h1, main h1, h1');
        for (let i = 0; i < Math.min(topH1s.length, 2); i++) {
          pushCandidate(topH1s[i], null);
        }
      } catch (_) {}
    }

    let rawList = [];
    try {
      const sel = (rule && rule.paraSelector)
        ? rule.paraSelector
        : (includeHeadings ? NEWS_PARA_SEL : 'p, li, dd, td, blockquote, figcaption');
      rawList = Array.prototype.slice.call(root.querySelectorAll(sel));
    } catch (_) { rawList = []; }
    const rawSet = new Set(rawList);
    for (let i = 0; i < rawList.length && out.length < maxCount; i++) {
      pushCandidate(rawList[i], rawSet);
    }
    return out;
  }

  // 供 analyzePageArticle 直接调用：返回剔除噪音与双语块后的 { text, el, isHeading } 列表
  function collectCleanParagraphs(doc, url, options) {
    const opts = Object.assign({ minLen: 8, maxLen: 1200, maxCount: 400 }, options || {});
    const d = doc || (typeof document !== 'undefined' ? document : null);
    const items = extractArticleElements(d, url, opts);
    // 兼容单测中 getBoundingClientRect width<=0 || height<=0 隐藏段过滤
    const filtered = [];
    for (let i = 0; i < items.length; i++) {
      const el = items[i].el;
      if (el && typeof el.getBoundingClientRect === 'function') {
        const r = el.getBoundingClientRect();
        if (r && (r.width <= 0 || r.height <= 0)) continue;
      }
      filtered.push({ text: items[i].text, el: el, isHeading: items[i].isHeading });
    }
    return filtered;
  }

  // —— 2. 首屏极速流式调度器（IntersectionObserver rootMargin: '600px 0px'）——
  function createViewportStreamScheduler(processBatchFn, options) {
    const opts = (options && typeof options === 'object') ? options : {};
    const rootMargin = String(opts.rootMargin || '600px 0px');
    const batchSize = Math.max(1, Number(opts.batchSize) || 8);
    const concurrency = Math.max(1, Number(opts.concurrency) || 2);
    const IO = opts.IntersectionObserver || (typeof IntersectionObserver === 'function' ? IntersectionObserver : null);

    let stopped = false;
    let activeWorkers = 0;
    const queue = [];
    const queuedSet = new WeakSet();
    const doneSet = new WeakSet();
    let io = null;

    function pump() {
      if (stopped) return;
      while (activeWorkers < concurrency && queue.length > 0) {
        const batch = queue.splice(0, batchSize);
        activeWorkers++;
        Promise.resolve()
          .then(function () { return processBatchFn(batch); })
          .catch(function () {})
          .then(function () {
            activeWorkers--;
            pump();
          });
      }
    }

    function enqueueImmediate(els) {
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (!el || doneSet.has(el) || queuedSet.has(el)) continue;
        queuedSet.add(el);
        doneSet.add(el);
        if (io) { try { io.unobserve(el); } catch (_) {} }
        queue.push(el);
      }
      pump();
    }

    if (IO) {
      try {
        io = new IO(function (entries) {
          if (stopped) return;
          const visible = [];
          for (let i = 0; i < entries.length; i++) {
            const ent = entries[i];
            if (ent && (ent.isIntersecting || ent.intersectionRatio > 0) && ent.target) {
              visible.push(ent.target);
            }
          }
          if (visible.length) enqueueImmediate(visible);
        }, { rootMargin: rootMargin, threshold: 0 });
      } catch (_) {
        io = null;
      }
    }

    function observeAll(elements) {
      if (stopped || !Array.isArray(elements)) return;
      if (!io) {
        // 无 IntersectionObserver 环境（如 Node 沙箱）：按顺序立即分批调度
        enqueueImmediate(elements);
        return;
      }
      const vh = (typeof window !== 'undefined' && Number(window.innerHeight)) || 800;
      const firstScreen = [];
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        if (!el || doneSet.has(el)) continue;
        let nearTop = false;
        try {
          if (typeof el.getBoundingClientRect === 'function') {
            const r = el.getBoundingClientRect();
            if (r && r.bottom >= -600 && r.top <= vh + 600) nearTop = true;
          }
        } catch (_) {}
        if (nearTop || firstScreen.length < 6) {
          firstScreen.push(el);
        } else {
          try { io.observe(el); } catch (_) { firstScreen.push(el); }
        }
      }
      if (firstScreen.length) enqueueImmediate(firstScreen);
    }

    function disconnect() {
      stopped = true;
      queue.length = 0;
      if (io) {
        try { io.disconnect(); } catch (_) {}
        io = null;
      }
    }

    return {
      observeAll: observeAll,
      enqueueImmediate: enqueueImmediate,
      disconnect: disconnect,
      getRootMargin: function () { return rootMargin; },
    };
  }

  // —— 3. 三重防死循环正文局部 MutationObserver ——
  let globalMutatingSelfDepth = 0;

  function isPluginOwnedNode(node) {
    if (!node || node.nodeType !== 1) return false;
    try {
      if (typeof node.getAttribute === 'function') {
        if (
          node.getAttribute('data-jpt-ruby') === '1' ||
          node.getAttribute('data-jpt-vocab') === '1' ||
          node.getAttribute('data-jpt-bilingual') === '1' ||
          node.getAttribute('data-jpt-x-btn') === '1' ||
          node.getAttribute('data-jpt') === '1'
        ) {
          return true;
        }
        const id = String(node.getAttribute('id') || '');
        if (id === 'jpt-vt-style' || id === 'jpt-furi-style' || id === 'jpt-bilingual-style' || id === 'jpt-unblock-style') {
          return true;
        }
      }
      if (node.classList && (
        node.classList.contains('jpt-ruby') ||
        node.classList.contains('jpt-vocab-glow') ||
        node.classList.contains('jp-gram') ||
        node.classList.contains('jpt-bilingual-block') ||
        node.classList.contains('jpt-x-trans-btn')
      )) {
        return true;
      }
      if (typeof node.closest === 'function') {
        if (node.closest('[data-jpt-ruby="1"], [data-jpt-vocab="1"], .jp-gram, [data-jpt-bilingual="1"], [data-jpt-x-btn="1"], [data-jpt="1"]')) {
          return true;
        }
      }
    } catch (_) {}
    return false;
  }

  function isAllPluginNodes(nodeList) {
    if (!nodeList || !nodeList.length) return true;
    for (let i = 0; i < nodeList.length; i++) {
      const n = nodeList[i];
      if (!n) continue;
      if (n.nodeType === 3) continue; // 伴随 replaceWith 产生的纯文本节点在全插件变更事务中忽略
      if (!isPluginOwnedNode(n)) return false;
    }
    return true;
  }

  function createSafeArticleObserver(rootEl, onNewParagraphs, options) {
    const opts = (options && typeof options === 'object') ? options : {};
    const MO = opts.MutationObserver || (typeof MutationObserver === 'function' ? MutationObserver : null);
    const paraSelector = String(opts.paraSelector || NEWS_PARA_SEL);
    let localMutatingSelf = false;
    let observer = null;
    let idleTimer = null;
    const pendingRoots = new Set();

    function withSelfMutation(fn) {
      localMutatingSelf = true;
      globalMutatingSelfDepth++;
      try {
        return fn();
      } finally {
        if (observer && typeof observer.takeRecords === 'function') {
          try { observer.takeRecords(); } catch (_) {}
        }
        globalMutatingSelfDepth = Math.max(0, globalMutatingSelfDepth - 1);
        localMutatingSelf = false;
      }
    }

    function flushPending() {
      idleTimer = null;
      if (!pendingRoots.size) return;
      const roots = Array.from(pendingRoots);
      pendingRoots.clear();
      const fresh = [];
      const seen = new Set();
      for (let i = 0; i < roots.length; i++) {
        const r = roots[i];
        if (!r || isPluginOwnedNode(r)) continue;
        if (r.isConnected === false) continue;
        if (typeof r.matches === 'function') {
          try {
            if (r.matches(paraSelector) && !seen.has(r)) {
              seen.add(r);
              fresh.push(r);
            }
          } catch (_) {}
        }
        if (typeof r.querySelectorAll === 'function') {
          try {
            const sub = r.querySelectorAll(paraSelector);
            for (let k = 0; k < sub.length; k++) {
              if (!seen.has(sub[k]) && !isPluginOwnedNode(sub[k])) {
                seen.add(sub[k]);
                fresh.push(sub[k]);
              }
            }
          } catch (_) {}
        }
      }
      if (fresh.length && typeof onNewParagraphs === 'function') {
        onNewParagraphs(fresh);
      }
    }

    function scheduleFlush() {
      if (idleTimer) return;
      if (typeof requestIdleCallback === 'function') {
        idleTimer = setTimeout(function () {
          requestIdleCallback(flushPending, { timeout: 300 });
        }, 180);
      } else {
        idleTimer = setTimeout(flushPending, 300);
      }
    }

    if (MO && rootEl) {
      observer = new MO(function (mutations) {
        if (localMutatingSelf || globalMutatingSelfDepth > 0) return;
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (!m || m.type !== 'childList') continue;
          if (!m.addedNodes || !m.addedNodes.length) continue;
          if (isPluginOwnedNode(m.target)) continue;
          if (isAllPluginNodes(m.addedNodes)) continue;
          for (let k = 0; k < m.addedNodes.length; k++) {
            const an = m.addedNodes[k];
            if (an && an.nodeType === 1 && !isPluginOwnedNode(an)) {
              pendingRoots.add(an);
            }
          }
        }
        if (pendingRoots.size) scheduleFlush();
      });
      try {
        observer.observe(rootEl, { childList: true, subtree: true });
      } catch (_) {}
    }

    function disconnect() {
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      pendingRoots.clear();
      if (observer) {
        try { if (typeof observer.takeRecords === 'function') observer.takeRecords(); } catch (_) {}
        try { observer.disconnect(); } catch (_) {}
        observer = null;
      }
    }

    return {
      withSelfMutation: withSelfMutation,
      disconnect: disconnect,
      isMutatingSelf: function () { return localMutatingSelf || globalMutatingSelfDepth > 0; },
    };
  }

  function runWithGlobalSelfMutation(fn, activeObserver) {
    if (activeObserver && typeof activeObserver.withSelfMutation === 'function') {
      return activeObserver.withSelfMutation(fn);
    }
    globalMutatingSelfDepth++;
    try {
      return fn();
    } finally {
      globalMutatingSelfDepth = Math.max(0, globalMutatingSelfDepth - 1);
    }
  }

  // —— 4. 「対」整页双语段落对照控制器（横排段下块 / 竖排 vertical-rl 段左列自适应 + X 主题亮度自适应）——
  const BILINGUAL_STYLE_ID = 'jpt-bilingual-style';
  const BILINGUAL_CSS = [
    '.jpt-bilingual-block { display: block; margin: 6px 0 12px; padding: 6px 11px; border-left: 3px solid #6366f1; background: rgba(99, 102, 241, 0.06); color: #334155; font-size: 0.92em; line-height: 1.6; border-radius: 0 6px 6px 0; font-weight: 400; white-space: pre-wrap; word-break: break-word; }',
    '.jpt-bilingual-block.jpt-bilingual-vertical { writing-mode: vertical-rl; border-left: none; border-top: 3px solid #6366f1; border-radius: 0 0 6px 6px; margin: 0 10px 0 6px; padding: 8px 6px; display: inline-block; vertical-align: top; }',
    '.jpt-bilingual-block.jpt-bilingual-loading { opacity: 0.65; font-style: italic; }',
    '.jpt-bilingual-block[data-jpt-theme="dark"] { background: rgba(129, 140, 248, 0.14); color: #e2e8f0; border-color: #818cf8; }',
    '.jpt-bilingual-block[data-jpt-theme="light"] { background: rgba(99, 102, 241, 0.06); color: #334155; border-color: #6366f1; }',
    '.jpt-x-trans-btn { display: inline-flex; align-items: center; gap: 3px; margin: 4px 0 2px; padding: 1px 8px; border-radius: 999px; font-size: 11.5px; line-height: 1.6; font-weight: 500; cursor: pointer; user-select: none; border: 1px solid rgba(99, 102, 241, 0.28); background: rgba(99, 102, 241, 0.07); color: #4f46e5; transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease; }',
    '.jpt-x-trans-btn:hover { background: rgba(99, 102, 241, 0.16); border-color: #6366f1; }',
    '.jpt-x-trans-btn.is-active { background: #4f46e5; border-color: #4f46e5; color: #ffffff; }',
    '.jpt-x-trans-btn[data-jpt-theme="dark"] { border-color: rgba(129, 140, 248, 0.36); background: rgba(129, 140, 248, 0.12); color: #a5b4fc; }',
    '.jpt-x-trans-btn[data-jpt-theme="dark"]:hover { background: rgba(129, 140, 248, 0.24); border-color: #818cf8; }',
    '.jpt-x-trans-btn[data-jpt-theme="dark"].is-active { background: #6366f1; border-color: #818cf8; color: #ffffff; }',
    '@media (prefers-color-scheme: dark) {',
    '  .jpt-bilingual-block:not([data-jpt-theme="light"]) { background: rgba(99, 102, 241, 0.14); color: #cbd5e1; border-color: #818cf8; }',
    '}',
  ].join('\n');

  // 页面真实背景亮度检测（适配 X 的 Light / Dim #15202b / Lights Out #000 独立主题，不受系统暗色单一限制）
  function detectDarkPageSurface(doc) {
    try {
      const d = doc || (typeof document !== 'undefined' ? document : null);
      if (!d || typeof getComputedStyle !== 'function') return null;
      const targets = [d.body, d.documentElement].filter(Boolean);
      for (let i = 0; i < targets.length; i++) {
        const bg = String((getComputedStyle(targets[i]) || {}).backgroundColor || '');
        const m = bg.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
        if (!m) continue;
        const alpha = m[4] != null ? parseFloat(m[4]) : 1;
        if (alpha === 0) continue;
        const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
        return lum < 140;
      }
    } catch (_) {}
    return null;
  }

  function detectVerticalForElement(el, customDetector) {
    if (typeof customDetector === 'function') {
      try { return !!customDetector(el); } catch (_) {}
    }
    try {
      let cur = el;
      while (cur) {
        if (cur.nodeType === 1) {
          const cs = typeof getComputedStyle === 'function' ? getComputedStyle(cur) : null;
          const wm = String((cs && cs.writingMode) || cur.__wm || '').toLowerCase();
          if (VT_WM_RE.test(wm)) return true;
        }
        cur = cur.parentElement || cur.parentNode || null;
      }
    } catch (_) {}
    return false;
  }

  function ensureBilingualStyle(doc) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d || typeof d.createElement !== 'function') return null;
    try {
      if (typeof d.getElementById === 'function') {
        const old = d.getElementById(BILINGUAL_STYLE_ID);
        if (old) return old;
      }
      const st = d.createElement('style');
      st.id = BILINGUAL_STYLE_ID;
      st.textContent = BILINGUAL_CSS;
      const target = d.head || d.documentElement || d.body;
      if (target && typeof target.appendChild === 'function') target.appendChild(st);
      return st;
    } catch (_) {
      return null;
    }
  }

  function createBilingualBlockElement(doc, translatedText, isVertical, isLoading) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    const div = d.createElement('div');
    div.className = 'jpt-bilingual-block' +
      (isVertical ? ' jpt-bilingual-vertical' : '') +
      (isLoading ? ' jpt-bilingual-loading' : '');
    div.setAttribute('data-jpt-bilingual', '1');
    if (isVertical) div.setAttribute('data-jpt-bilingual-mode', 'vertical');
    else div.setAttribute('data-jpt-bilingual-mode', 'horizontal');
    const isDark = detectDarkPageSurface(d);
    if (isDark === true) div.setAttribute('data-jpt-theme', 'dark');
    else if (isDark === false) div.setAttribute('data-jpt-theme', 'light');
    div.textContent = String(translatedText || '');
    return div;
  }

  function insertBilingualAfterParagraph(doc, paraEl, translatedText, isVertical, isLoading) {
    const block = createBilingualBlockElement(doc, translatedText, isVertical, isLoading);
    const parent = paraEl && paraEl.parentNode;
    if (parent && typeof parent.insertBefore === 'function') {
      parent.insertBefore(block, paraEl.nextSibling || null);
    } else if (paraEl && typeof paraEl.appendChild === 'function') {
      paraEl.appendChild(block);
    }
    return block;
  }

  function createBilingualController(options) {
    const opts = (options && typeof options === 'object') ? options : {};
    const cache = new Map();
    const CACHE_MAX = 800;
    let active = false;
    let gen = 0;
    let scheduler = null;
    let articleMo = null;
    const insertedBlocks = [];
    const blockByPara = new WeakMap();

    function cachePut(src, zh) {
      if (!src || !zh) return;
      if (cache.has(src)) cache.delete(src);
      else if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
      cache.set(src, zh);
    }

    function pruneDetachedBlocks() {
      if (insertedBlocks.length < 100) return;
      let w = 0;
      for (let i = 0; i < insertedBlocks.length; i++) {
        const b = insertedBlocks[i];
        if (b && b.isConnected !== false) insertedBlocks[w++] = b;
      }
      insertedBlocks.length = w;
    }

    async function defaultTranslate(text) {
      if (typeof opts.translateText === 'function') {
        return await opts.translateText(text);
      }
      if (global && global.chrome && global.chrome.runtime && typeof global.chrome.runtime.sendMessage === 'function') {
        const res = await global.chrome.runtime.sendMessage({ type: 'TRANSLATE_SENTENCE', text: text });
        return (res && res.text) ? String(res.text) : '';
      }
      return '';
    }

    // 批量翻译：优先走 SW BATCH_TRANSLATE_SENTENCES（1 次免费批请求），缺席或失败平滑回退逐段 TRANSLATE_SENTENCE
    async function batchTranslateTexts(texts) {
      const out = new Map();
      const missing = [];
      for (let i = 0; i < texts.length; i++) {
        const t = texts[i];
        if (!t) continue;
        if (cache.has(t)) {
          out.set(t, cache.get(t));
        } else if (missing.indexOf(t) < 0) {
          missing.push(t);
        }
      }
      if (!missing.length) return out;
      if (typeof opts.translateText !== 'function' && missing.length > 1 &&
          global && global.chrome && global.chrome.runtime && typeof global.chrome.runtime.sendMessage === 'function') {
        try {
          const res = await global.chrome.runtime.sendMessage({
            type: 'BATCH_TRANSLATE_SENTENCES',
            texts: missing,
          });
          if (res && res.ok && Array.isArray(res.results)) {
            for (let i = 0; i < res.results.length; i++) {
              const r = res.results[i];
              const src = (r && r.text) ? String(r.text) : missing[i];
              const zh = (r && r.zh) ? String(r.zh).trim() : '';
              if (src && zh) {
                cachePut(src, zh);
                out.set(src, zh);
              }
            }
            if (out.size >= texts.length) return out;
          }
        } catch (_) {}
      }
      const stillMissing = missing.filter(function (t) { return !out.has(t); });
      if (stillMissing.length) {
        await Promise.all(stillMissing.map(async function (t) {
          try {
            const zh = String((await defaultTranslate(t)) || '').trim();
            if (zh) {
              cachePut(t, zh);
              out.set(t, zh);
            }
          } catch (_) {}
        }));
      }
      return out;
    }

    async function translateBatchElements(batch, curGen, doc) {
      if (!active || curGen !== gen || !Array.isArray(batch) || !batch.length) return;
      pruneDetachedBlocks();
      const jobs = [];
      for (let i = 0; i < batch.length; i++) {
        const el = batch[i];
        if (!el || el.isConnected === false) continue;
        const existing = blockByPara.get(el);
        if (existing && existing.isConnected !== false) continue;
        const text = extractCleanParagraphText(el);
        if (!text || text.length < 4 || !looksJapanese(text)) continue;
        const isV = detectVerticalForElement(el, opts.isVerticalWritingMode);
        const cachedZh = cache.get(text) || '';
        let block = null;
        runWithGlobalSelfMutation(function () {
          block = insertBilingualAfterParagraph(doc, el, cachedZh || '翻译中…', isV, !cachedZh);
          blockByPara.set(el, block);
          insertedBlocks.push(block);
        }, articleMo);
        if (!cachedZh && block) {
          jobs.push({ el: el, text: text, block: block });
        }
      }
      if (!jobs.length) return;
      const texts = jobs.map(function (j) { return j.text; });
      const zhMap = await batchTranslateTexts(texts);
      if (!active || curGen !== gen) return;
      runWithGlobalSelfMutation(function () {
        for (let i = 0; i < jobs.length; i++) {
          const j = jobs[i];
          const zh = zhMap.get(j.text) || '';
          if (!j.block) continue;
          if (zh) {
            j.block.classList.remove('jpt-bilingual-loading');
            j.block.textContent = zh;
          } else {
            if (j.block.remove) j.block.remove();
            else if (j.block.parentNode && j.block.parentNode.removeChild) j.block.parentNode.removeChild(j.block);
            blockByPara.delete(j.el);
          }
        }
      }, articleMo);
    }

    // 单段/单推文独立开关翻译（供 X 每条推文行内「訳」按钮复用共享 LRU 缓存）
    async function toggleElementTranslation(el, docOverride) {
      const d = docOverride || opts.document || (typeof document !== 'undefined' ? document : null);
      if (!d || !el) return false;
      ensureBilingualStyle(d);
      const existing = blockByPara.get(el);
      if (existing && existing.isConnected !== false) {
        runWithGlobalSelfMutation(function () {
          if (typeof existing.remove === 'function') existing.remove();
          else if (existing.parentNode && existing.parentNode.removeChild) existing.parentNode.removeChild(existing);
          blockByPara.delete(el);
        }, articleMo);
        return false;
      }
      const text = extractCleanParagraphText(el);
      if (!text || text.length < 2 || !looksJapanese(text)) return false;
      const isV = detectVerticalForElement(el, opts.isVerticalWritingMode);
      const cachedZh = cache.get(text) || '';
      let block = null;
      runWithGlobalSelfMutation(function () {
        block = insertBilingualAfterParagraph(d, el, cachedZh || '翻译中…', isV, !cachedZh);
        blockByPara.set(el, block);
        insertedBlocks.push(block);
      }, articleMo);
      pruneDetachedBlocks();
      if (cachedZh) return true;
      let zh = '';
      try {
        zh = String((await defaultTranslate(text)) || '').trim();
        if (zh) cachePut(text, zh);
      } catch (_) {
        zh = '';
      }
      runWithGlobalSelfMutation(function () {
        if (!block) return;
        if (zh) {
          block.classList.remove('jpt-bilingual-loading');
          block.textContent = zh;
        } else {
          if (typeof block.remove === 'function') block.remove();
          else if (block.parentNode && block.parentNode.removeChild) block.parentNode.removeChild(block);
          blockByPara.delete(el);
        }
      }, articleMo);
      return !!zh;
    }

    function start(docOverride, urlOverride) {
      const d = docOverride || opts.document || (typeof document !== 'undefined' ? document : null);
      const u = urlOverride || opts.url || (typeof location !== 'undefined' ? location.href : '');
      if (!d) return { ok: false, count: 0 };
      stop(d);
      active = true;
      const curGen = ++gen;
      ensureBilingualStyle(d);

      const rule = matchNewsSiteRule(u, d);
      const items = extractArticleElements(d, u, { includeHeadings: true, minLen: rule && rule.isX ? 4 : 5, maxLen: 1500 });
      const els = items.map(function (it) { return it.el; });

      scheduler = createViewportStreamScheduler(async function (batch) {
        await translateBatchElements(batch, curGen, d);
      }, { rootMargin: '600px 0px', batchSize: rule && rule.isX ? 8 : 6, concurrency: 2 });

      scheduler.observeAll(els);

      const root = findBestContainerByDensity(d, rule);
      if (root) {
        articleMo = createSafeArticleObserver(root, function (freshEls) {
          if (!active || curGen !== gen || !scheduler) return;
          const valid = freshEls.filter(function (el) {
            return el && !isNoiseElement(el, rule, root) && looksJapanese(extractCleanParagraphText(el));
          });
          if (valid.length) scheduler.observeAll(valid);
        }, { paraSelector: (rule && rule.paraSelector) || NEWS_PARA_SEL });
      }
      return { ok: true, count: els.length };
    }

    function stop(docOverride) {
      active = false;
      gen++;
      if (scheduler) {
        scheduler.disconnect();
        scheduler = null;
      }
      const d = docOverride || opts.document || (typeof document !== 'undefined' ? document : null);
      runWithGlobalSelfMutation(function () {
        for (let i = 0; i < insertedBlocks.length; i++) {
          const b = insertedBlocks[i];
          if (!b) continue;
          try {
            if (typeof b.remove === 'function') b.remove();
            else if (b.parentNode && typeof b.parentNode.removeChild === 'function') b.parentNode.removeChild(b);
          } catch (_) {}
        }
        insertedBlocks.length = 0;
        if (d && typeof d.querySelectorAll === 'function') {
          try {
            const left = d.querySelectorAll('[data-jpt-bilingual="1"]');
            for (let k = 0; k < left.length; k++) {
              if (typeof left[k].remove === 'function') left[k].remove();
            }
          } catch (_) {}
        }
      }, articleMo);
      if (articleMo) {
        articleMo.disconnect();
        articleMo = null;
      }
      return true;
    }

    function toggle(docOverride, urlOverride) {
      if (active) {
        stop(docOverride);
        return false;
      }
      start(docOverride, urlOverride);
      return true;
    }

    return {
      start: start,
      stop: stop,
      toggle: toggle,
      toggleElement: toggleElementTranslation,
      isActive: function () { return active; },
      getCacheSize: function () { return cache.size; },
    };
  }

  // —— 4b. X (x.com / twitter.com) 每条日文推文行内轻量「訳」控制器 ——
  // 为虚拟化时间线上的每条日文推文/引用推/回复注入不打扰、自适应 Light/Dim/LightsOut 主题的「訳」微按钮；
  // 点击原地展开/收起双语译文（复用 bilingualCtrl LRU 缓存，且彻底 stopPropagation 防误点跳转推文详情页）。
  function createXTweetInlineController(bilingualCtrl, options) {
    const opts = (options && typeof options === 'object') ? options : {};
    let active = false;
    let mo = null;
    const btnByTweet = new WeakMap();
    const btns = [];

    function pruneBtns() {
      if (btns.length < 100) return;
      let w = 0;
      for (let i = 0; i < btns.length; i++) {
        if (btns[i] && btns[i].isConnected !== false) btns[w++] = btns[i];
      }
      btns.length = w;
    }

    function decorateTweetEl(el, doc) {
      if (!active || !el || el.isConnected === false) return false;
      const prevBtn = btnByTweet.get(el);
      if (prevBtn && prevBtn.isConnected !== false) return false;
      const text = extractCleanParagraphText(el);
      if (!text || text.length < 4 || !looksJapanese(text)) return false;
      const isDark = detectDarkPageSurface(doc);
      let btn = null;
      runWithGlobalSelfMutation(function () {
        btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'jpt-x-trans-btn';
        btn.setAttribute('data-jpt-x-btn', '1');
        if (isDark === true) btn.setAttribute('data-jpt-theme', 'dark');
        else if (isDark === false) btn.setAttribute('data-jpt-theme', 'light');
        btn.textContent = '訳';
        btn.title = '一键展开/收起本条推文中文译文（免费）';
        const stopEvt = function (e) {
          if (e) {
            if (typeof e.preventDefault === 'function') e.preventDefault();
            if (typeof e.stopPropagation === 'function') e.stopPropagation();
          }
        };
        btn.addEventListener('mousedown', stopEvt, true);
        btn.addEventListener('pointerdown', stopEvt, true);
        btn.addEventListener('click', function (e) {
          stopEvt(e);
          if (!bilingualCtrl || typeof bilingualCtrl.toggleElement !== 'function') return;
          if (btn.dataset && btn.dataset.busy === '1') return;
          if (btn.dataset) btn.dataset.busy = '1';
          Promise.resolve(bilingualCtrl.toggleElement(el, doc))
            .then(function (shown) {
              btn.classList.toggle('is-active', !!shown);
              btn.textContent = shown ? '訳 ✓' : '訳';
            })
            .catch(function () {})
            .then(function () {
              if (btn.dataset) btn.dataset.busy = '0';
            });
        });
        const parent = el.parentNode;
        if (parent && typeof parent.insertBefore === 'function') {
          parent.insertBefore(btn, el.nextSibling || null);
        }
        btnByTweet.set(el, btn);
        btns.push(btn);
      }, mo);
      pruneBtns();
      return !!btn;
    }

    function start(docOverride, urlOverride) {
      const d = docOverride || opts.document || (typeof document !== 'undefined' ? document : null);
      const u = urlOverride || opts.url || (typeof location !== 'undefined' ? location.href : '');
      if (!d || !isXSite(u)) return { ok: false, count: 0 };
      stop(d);
      active = true;
      ensureBilingualStyle(d);
      const rule = matchNewsSiteRule(u, d);
      const items = extractArticleElements(d, u, { includeHeadings: false, minLen: 4, maxLen: 1500 });
      let count = 0;
      for (let i = 0; i < items.length; i++) {
        if (decorateTweetEl(items[i].el, d)) count++;
      }
      const root = findBestContainerByDensity(d, rule) || d.body;
      if (root) {
        mo = createSafeArticleObserver(root, function (freshEls) {
          if (!active) return;
          for (let i = 0; i < freshEls.length; i++) {
            const el = freshEls[i];
            if (el && !isNoiseElement(el, rule, root)) decorateTweetEl(el, d);
          }
        }, { paraSelector: (rule && rule.paraSelector) || '[data-testid="tweetText"]' });
      }
      return { ok: true, count: count };
    }

    function stop(docOverride) {
      active = false;
      if (mo) {
        mo.disconnect();
        mo = null;
      }
      const d = docOverride || opts.document || (typeof document !== 'undefined' ? document : null);
      runWithGlobalSelfMutation(function () {
        for (let i = 0; i < btns.length; i++) {
          const b = btns[i];
          if (b && typeof b.remove === 'function') {
            try { b.remove(); } catch (_) {}
          }
        }
        btns.length = 0;
        if (d && typeof d.querySelectorAll === 'function') {
          try {
            const left = d.querySelectorAll('[data-jpt-x-btn="1"]');
            for (let k = 0; k < left.length; k++) {
              if (typeof left[k].remove === 'function') left[k].remove();
            }
          } catch (_) {}
        }
      }, null);
      return true;
    }

    return {
      start: start,
      stop: stop,
      isActive: function () { return active; },
    };
  }

  // —— 5. 共用日语假名/送假名剥离/拍节/音调纯函数（P1.2 从 content.js 去重下沉）——
  const FURI_KANJI_SINGLE_RE = /[一-龯々〆ヶ]/;
  const FURI_KANJI_ANY_RE = /[一-龯々〆ヶ]/;
  const FURI_SMALL_YOOON_RE = /^[ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ]$/;

  function kataToHira(s) {
    return String(s || '').replace(/[\u30A1-\u30F6]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    });
  }

  function splitOkuriganaSegments(surface, reading) {
    const surf = String(surface || '');
    const readRaw = String(reading || '');
    if (!surf) return [];
    if (!readRaw || surf === readRaw || !FURI_KANJI_ANY_RE.test(surf)) return [{ text: surf }];
    const readHira = kataToHira(readRaw);
    const surfHira = kataToHira(surf);
    if (surfHira === readHira) return [{ text: surf }];

    let pLen = 0;
    while (pLen < surf.length && pLen < readHira.length && !FURI_KANJI_SINGLE_RE.test(surf.charAt(pLen)) && surfHira.charAt(pLen) === readHira.charAt(pLen)) pLen++;
    let sLen = 0;
    while (sLen < surf.length - pLen && sLen < readHira.length - pLen - 1 && !FURI_KANJI_SINGLE_RE.test(surf.charAt(surf.length - 1 - sLen)) && surfHira.charAt(surf.length - 1 - sLen) === readHira.charAt(readHira.length - 1 - sLen)) sLen++;

    const prefix = surf.slice(0, pLen);
    const suffix = sLen > 0 ? surf.slice(surf.length - sLen) : '';
    const midSurf = surf.slice(pLen, surf.length - sLen);
    const midRead = readHira.slice(pLen, readHira.length - sLen);
    if (!midSurf || !midRead || !FURI_KANJI_ANY_RE.test(midSurf)) return [{ text: surf, ruby: readHira }];

    const out = [];
    if (prefix) out.push({ text: prefix });
    const blocks = [];
    for (let bi = 0; bi < midSurf.length;) {
      const isK = FURI_KANJI_SINGLE_RE.test(midSurf.charAt(bi));
      let bj = bi + 1;
      while (bj < midSurf.length && FURI_KANJI_SINGLE_RE.test(midSurf.charAt(bj)) === isK) bj++;
      blocks.push({ isKanji: isK, text: midSurf.slice(bi, bj), hira: kataToHira(midSurf.slice(bi, bj)) });
      bi = bj;
    }
    if (blocks.length === 1 && blocks[0].isKanji) {
      out.push({ text: midSurf, ruby: midRead });
    } else {
      let rPos = 0, matched = true;
      const midSegs = [];
      for (let k = 0; k < blocks.length; k++) {
        const blk = blocks[k];
        if (!blk.isKanji) {
          if (midRead.startsWith(blk.hira, rPos)) { midSegs.push({ text: blk.text }); rPos += blk.hira.length; }
          else { matched = false; break; }
        } else if (k === blocks.length - 1) {
          const rem = midRead.slice(rPos);
          if (!rem) { matched = false; break; }
          midSegs.push({ text: blk.text, ruby: rem });
          rPos = midRead.length;
        } else {
          const anchorIdx = midRead.indexOf(blocks[k + 1].hira, rPos + 1);
          if (anchorIdx < 0) { matched = false; break; }
          midSegs.push({ text: blk.text, ruby: midRead.slice(rPos, anchorIdx) });
          rPos = anchorIdx;
        }
      }
      if (matched && rPos === midRead.length) for (let m = 0; m < midSegs.length; m++) out.push(midSegs[m]);
      else out.push({ text: midSurf, ruby: midRead });
    }
    if (suffix) out.push({ text: suffix });
    return out;
  }

  function splitKanaMorae(kana) {
    const s = String(kana || ''), morae = [];
    for (let i = 0; i < s.length; i++) {
      const ch = s.charAt(i);
      if (morae.length > 0 && FURI_SMALL_YOOON_RE.test(ch)) morae[morae.length - 1] += ch;
      else morae.push(ch);
    }
    return morae;
  }

  function parsePitchAccentNumber(pitch) {
    if (typeof pitch === 'number' && Number.isFinite(pitch) && pitch >= 0) return Math.floor(pitch);
    if (Array.isArray(pitch) && pitch.length > 0) return parsePitchAccentNumber(pitch[0]);
    if (pitch && typeof pitch === 'object' && pitch.accent != null) return parsePitchAccentNumber(pitch.accent);
    if (typeof pitch === 'string') { const m = pitch.match(/\d+/); if (m) return parseInt(m[0], 10); }
    return null;
  }

  const NEWS_KIT = {
    version: '2.0.0',
    NEWS_PARA_SEL: NEWS_PARA_SEL,
    NEWS_SITE_RULES: NEWS_SITE_RULES,
    isXSite: isXSite,
    extractXTweetContext: extractXTweetContext,
    detectDarkPageSurface: detectDarkPageSurface,
    matchNewsSiteRule: matchNewsSiteRule,
    detectNewsSite: matchNewsSiteRule,
    hasNativeRuby: hasNativeRuby,
    isNoiseElement: isNoiseElement,
    extractCleanParagraphText: extractCleanParagraphText,
    findBestContainerByDensity: findBestContainerByDensity,
    extractArticleElements: extractArticleElements,
    collectCleanParagraphs: collectCleanParagraphs,
    createViewportStreamScheduler: createViewportStreamScheduler,
    createSafeArticleObserver: createSafeArticleObserver,
    isPluginOwnedNode: isPluginOwnedNode,
    runWithGlobalSelfMutation: runWithGlobalSelfMutation,
    createBilingualBlockElement: createBilingualBlockElement,
    insertBilingualAfterParagraph: insertBilingualAfterParagraph,
    createBilingualController: createBilingualController,
    createXTweetInlineController: createXTweetInlineController,
    kataToHira: kataToHira,
    splitOkuriganaSegments: splitOkuriganaSegments,
    splitKanaMorae: splitKanaMorae,
    parsePitchAccentNumber: parsePitchAccentNumber,
  };

  try { global.__JP_NEWS_KIT__ = NEWS_KIT; } catch (_) {}
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NEWS_KIT;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this));
