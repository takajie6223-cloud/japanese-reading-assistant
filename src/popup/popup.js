// 日语划词翻译 - popup
// 1.6.1 收尾打磨（3 项）：
//   ① 「当前站点」行升级：主机名 + 状态点/文字 + 「在本站启用/在本站停用」按钮。
//      调研结论：SW 里右键「在本站启用」没有对应消息类型——它是 SW 内部
//      contextMenus.onClicked 直调 enableSiteFromMenu()（permissions.request →
//      registerContentScripts → jpUserSites 落账 → 现存标签页补注入）。SW 禁改，
//      故 popup 以扩展页身份复刻同一套逻辑（popup 有 scripting/storage 权限，
//      按钮点击即用户手势，permissions.request 可用）。停用侧：动态注册站点
//      走 removeSite 同款注销+回收权限；manifest 静态授权站点退回 disabledSites
//      黑名单（content.js 已消费该名单）。SW 侧 storage.sync 键 jpUserSites 不变。
//   ② 「今日进度」mini 条：GET_DAILY_STATS（jpDailyStats['YYYY-MM-DD']={new,rev,again}）
//      + jpSettings.dailyNew，显示「新词 x/N · 复习 x」+ 细进度条（0=不学新词时只出数字）。
//   ③ 深链按钮：📖 打开生词本侧栏 / ✏ 题型练习。SW OPEN_SIDEPANEL 仅支持 review:true
//      意向键（jpReviewPending），侧栏对练习只有页内 jp:practice 自定义事件桥，
//      无存储意向键 → 练习直达受限，此按钮先拉起侧栏（详见交付报告）。
(() => {
  const $ = (id) => document.getElementById(id);

  // 与 SW 约定的常量（service-worker.js 同名键；SW 禁改，这里只读齐口径）
  const USER_SITES_KEY = 'jpUserSites'; // storage.sync：用户手动启用的站点（方案B）
  // v1.9.0：动态启用站点时完整注入四脚本套件，确保用户新增的日文博客/新闻站（note.com/qiita/hatena等）同样拥有「対」双语与智能注音
  const CONTENT_JS_BUNDLE = [
    'src/content/content-video.js',
    'src/content/content-live.js',
    'src/content/content-news.js',
    'src/content/content.js',
  ];

  async function msg(message) {
    return await chrome.runtime.sendMessage(message).catch(() => null);
  }

  async function getSettings() {
    const res = await msg({ type: 'GET_SETTINGS' });
    return (res && res.settings) || {};
  }

  async function getActiveTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs && tabs[0];
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch (_) {
      return '';
    }
  }

  // 1.6.1：取 http(s) origin（启用授权的最小粒度，与 SW originFromInfo 口径一致）
  function originOf(url) {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : '';
    } catch (_) {
      return '';
    }
  }

  function isDisabledHost(settings, h) {
    return (settings.disabledSites || []).some(function (d) {
      d = String(d || '').toLowerCase().trim();
      return d && (h === d || h.endsWith('.' + d));
    });
  }

  // —— 1.6.1 jpUserSites 读写（与 SW getUserSites/saveUserSites 同键同结构） ——
  function siteIdOf(origin) {
    return 'user_' + String(origin).replace(/[^a-z0-9]/gi, '_');
  }
  async function getUserSites() {
    try {
      const d = await chrome.storage.sync.get(USER_SITES_KEY);
      return Array.isArray(d && d[USER_SITES_KEY]) ? d[USER_SITES_KEY] : [];
    } catch (_) {
      return [];
    }
  }

  // —— 1.6.1 disabledSites 黑名单增删（沿用旧开关的 SAVE_SETTINGS 链路） ——
  async function setHostDisabled(host, add) {
    const cur = await getSettings();
    const disabled = new Set(cur.disabledSites || []);
    if (add) disabled.add(host);
    else disabled.delete(host);
    await msg({ type: 'SAVE_SETTINGS', patch: { disabledSites: Array.from(disabled) } });
  }

  // —— 1.6.1 今日进度 mini 条 ——
  // 与 SW statsDayKey 同口径：本地时区 YYYY-MM-DD（jpDailyStats 按日分桶）
  function statsDayKey(ts) {
    const d = new Date(ts == null ? Date.now() : ts);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  async function renderToday(settings) {
    const lineEl = $('today-text');
    const barEl = $('today-bar');
    const fillEl = $('today-fill');
    try {
      const res = await msg({ type: 'GET_DAILY_STATS' });
      if (!res || !res.ok) {
        lineEl.textContent = '今日进度暂不可用';
        barEl.style.display = 'none';
        return;
      }
      const day = (res.stats && res.stats[statsDayKey()]) || {};
      const nw = Number(day.new) || 0;
      const rev = Number(day.rev) || 0;
      const target = Number(settings && settings.dailyNew) || 0;
      lineEl.innerHTML = '';
      // 「新词 3/10 · 复习 12」一行（0=不学新词：不显示目标分母、不出进度条）
      const b1 = document.createElement('b');
      b1.textContent = target > 0 ? `新词 ${nw}/${target}` : `新词 ${nw}`;
      const b2 = document.createElement('b');
      b2.textContent = `复习 ${rev}`;
      lineEl.append('今日：', b1, ' · ', b2);
      if (target > 0) {
        barEl.style.display = '';
        fillEl.style.width = Math.min(100, Math.round((nw / target) * 100)) + '%';
      } else {
        barEl.style.display = 'none';
      }
    } catch (_) {
      lineEl.textContent = '今日进度暂不可用';
    }
  }

  // —— 1.6.1 当前站点行：状态判定 + 启用/停用 ——
  // 启用态判定单一事实源 = chrome.permissions.contains(origin/*)（manifest 静态授权、
  // 方案B 动态注册都体现为「已授站点权限」）且不在 disabledSites 黑名单。
  async function renderSiteRow(settings, tab) {
    const row = $('siterow');
    const host = hostOf(tab && tab.url);
    const origin = originOf(tab && tab.url);
    if (!host || !origin) {
      row.style.display = 'none'; // chrome://、edge://、file:// 等无站点态可切
      return;
    }
    row.style.display = '';
    $('site-name').textContent = host;
    $('site-name').title = origin;
    const btn = $('site-toggle-btn');
    const stateEl = $('site-state');
    const dotEl = $('site-dot');

    let hasPerm = false;
    try {
      hasPerm = await chrome.permissions.contains({ origins: [origin + '/*'] });
    } catch (_) {}
    const disabled = isDisabledHost(settings, host);
    const enabled = hasPerm && !disabled;
    stateEl.textContent = enabled ? '已启用' : disabled ? '已停用' : '未启用';
    dotEl.classList.toggle('on', enabled);
    btn.textContent = enabled ? '在本站停用' : '在本站启用';
    btn.disabled = false;

    btn.onclick = async () => {
      btn.disabled = true;
      try {
        if (enabled) await disableSite(origin, host);
        else await enableSite(origin, host);
      } catch (_) {}
      // 原位刷新（不关弹窗，便于连续切换确认效果）
      renderSiteRow(await getSettings(), await getActiveTab());
    };
  }

  // 启用 = 右键菜单 enableSiteFromMenu 同款四步（popup 侧复刻）：
  // 已授权但被黑名单停用 → 只摘黑名单；未授权 → 请求权限 → 动态注册 → 落账 → 补注入
  async function enableSite(origin, host) {
    const pattern = origin + '/*';
    let hasPerm = false;
    try {
      hasPerm = await chrome.permissions.contains({ origins: [pattern] });
    } catch (_) {}
    if (hasPerm) {
      await setHostDisabled(host, false);
      return;
    }
    // popup 按钮点击即用户手势，permissions.request 直接弹授权框（拒绝则静默中止）
    let granted = false;
    try {
      granted = await chrome.permissions.request({ origins: [pattern] });
    } catch (_) {}
    if (!granted) return;
    // 动态注册完整四脚本套件（persistAcrossSessions 持久生效；重复注册视为已启用）
    const id = siteIdOf(origin);
    try {
      await chrome.scripting.registerContentScripts([{
        id: id,
        matches: [pattern],
        js: CONTENT_JS_BUNDLE,
        runAt: 'document_idle',
        persistAcrossSessions: true,
        allFrames: true,
      }]);
    } catch (e) {
      if (!/duplicate|already/i.test(String((e && e.message) || e))) throw e;
    }
    // jpUserSites 落账（storage.sync，与 SW getUserSites 同结构 {origin,pattern,id,ts}）
    const list = await getUserSites();
    if (!list.some((x) => x && x.origin === origin)) {
      list.push({ origin: origin, pattern: pattern, id: id, ts: Date.now() });
      await chrome.storage.sync.set({ [USER_SITES_KEY]: list });
    }
    // 已打开的同源标签页立即补注入完整四脚本（等效 SW injectIntoTabs，失败静默——刷新页面亦可生效）
    try {
      const tabs = await chrome.tabs.query({ url: pattern });
      for (const t of tabs) {
        if (t.id == null) continue;
        try {
          await chrome.scripting.executeScript({
            target: { tabId: t.id, allFrames: true },
            files: CONTENT_JS_BUNDLE,
          });
        } catch (_) {}
      }
    } catch (_) {}
    await setHostDisabled(host, false); // 防此前手动停用过：启用时一并摘出黑名单
  }

  // 停用：动态注册站点走 SW removeSite 同款（注销脚本 + 回收权限 + 摘出 jpUserSites）；
  // manifest 静态授权站点（youtube/x/亚马逊等）无法注销静态注册，退回 disabledSites 黑名单
  async function disableSite(origin, host) {
    const list = await getUserSites();
    const entry = list.find((x) => x && x.origin === origin);
    if (entry) {
      try {
        await chrome.scripting.unregisterContentScripts({ ids: [entry.id] });
      } catch (_) {}
      try {
        await chrome.permissions.remove({ origins: [entry.pattern] });
      } catch (_) {}
      await chrome.storage.sync.set({
        [USER_SITES_KEY]: list.filter((x) => !x || x.origin !== origin),
      });
      return;
    }
    await setHostDisabled(host, true);
  }

  async function render() {
    const stamp = $('popup-version-stamp');
    if (stamp && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
      try {
        const ver = chrome.runtime.getManifest()?.version;
        if (ver) stamp.textContent = 'v' + ver;
      } catch (_) {}
    }
    const [settings, tab] = await Promise.all([getSettings(), getActiveTab()]);


    // 三统计卡：全部 / 待复习 / 今日（与生词本侧栏口径一致）
    const stat = await msg({ type: 'GET_TODAY_COUNT' });
    $('stat-total').textContent = stat && stat.ok ? stat.total : '–';
    $('stat-due').textContent = stat && stat.ok ? (stat.due ?? 0) : '–';
    $('stat-today').textContent = stat && stat.ok ? stat.count : '–';

    // 1.6.1 今日进度 mini 条（不阻塞主渲染，异步补齐）
    renderToday(settings);

    // 最近收藏：点击任一条直接打开侧栏
    const vocabRes = await msg({ type: 'GET_VOCAB' });
    const listEl = $('recent-list');
    listEl.innerHTML = '';
    const list = (vocabRes && vocabRes.list) || [];
    if (!list.length) {
      const li = document.createElement('li');
      li.className = 'empty';
      li.textContent = '还没有收藏，划词后点 ★ 收藏';
      listEl.appendChild(li);
    } else {
      for (const item of list.slice(0, 6)) {
        const li = document.createElement('li');
        const b = document.createElement('b');
        b.textContent = item.word;
        const span = document.createElement('span');
        span.textContent = (item.meaning || '').slice(0, 40);
        li.appendChild(b);
        li.appendChild(span);
        li.title = item.meaning || item.word;
        li.addEventListener('click', async () => {
          await msg({ type: 'OPEN_SIDEPANEL' });
          window.close();
        });
        listEl.appendChild(li);
      }
    }

    // 1.6.1 当前站点行（异步补齐：permissions.contains 有存储/权限 API 往返）
    renderSiteRow(settings, tab);

    // v1.9.0 当前标签页一键快捷开关栏（Shift悬停 / ふ注音 / 対双语）+ 非视频页精简直播 ASR 卡
    renderQuickBar(tab, settings);

    // v1.7.6（Round26 分工C）轻量同步感知提醒条（异步补齐，不阻塞主渲染）
    refreshSyncAlert();
  }

  function isVideoUrl(url) {
    return /^https?:\/\/([^/]*\.)?(youtube\.com|twitch\.tv|bilibili\.com)\b/i.test(String(url || ''));
  }

  async function renderQuickBar(tab, settings) {
    const bar = $('popup-quick-bar');
    const asrCard = $('popup-live-asr-card');
    if (asrCard && tab && tab.url) {
      const activeAsr = asrCard.getAttribute('data-active') === '1';
      asrCard.classList.toggle('is-compact', !activeAsr && !isVideoUrl(tab.url));
    }
    if (!bar) return;
    const btnHover = $('qt-hover');
    const btnAutoSpeak = $('qt-autospeak');
    const btnFuri = $('qt-furi');
    const btnBi = $('qt-bilingual');

    let st = null;
    if (tab && tab.id != null && originOf(tab.url)) {
      try {
        st = await chrome.tabs.sendMessage(tab.id, { type: 'PAGE_QUICK_STATE' });
      } catch (_) {
        st = null;
      }
    }
    if (!st || !st.ok || st.isVideo) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    if (btnHover) btnHover.classList.toggle('is-on', st.hoverModifier !== 'none');
    if (btnAutoSpeak) btnAutoSpeak.classList.toggle('is-on', st.autoSpeakOnSelect != null ? !!st.autoSpeakOnSelect : (settings ? settings.autoSpeakOnSelect !== false : true));
    if (btnFuri) btnFuri.classList.toggle('is-on', !!st.furiganaOn);
    if (btnBi) btnBi.classList.toggle('is-on', !!st.bilingualOn);

    const bindQuick = (btn, feature) => {
      if (!btn) return;
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const r = await chrome.tabs.sendMessage(tab.id, { type: 'PAGE_QUICK_TOGGLE', feature });
          if (r && r.ok) {
            btn.classList.toggle('is-on', !!r.state);
            if (feature === 'autoSpeak') {
              await msg({ type: 'SAVE_SETTINGS', patch: { autoSpeakOnSelect: !!r.state } });
            } else if (feature === 'hover') {
              await msg({ type: 'SAVE_SETTINGS', patch: { hoverModifier: r.state ? 'shift' : 'none' } });
            }
          }
        } catch (_) {}
        btn.disabled = false;
      };
    };
    bindQuick(btnHover, 'hover');
    bindQuick(btnAutoSpeak, 'autoSpeak');
    bindQuick(btnFuri, 'furigana');
    bindQuick(btnBi, 'bilingual');
  }

  // ===== v1.7.6（Round26 分工C）#popup-sync-alert 轻量同步感知提醒条 =====
  // GET_SYNC_STATUS（Track A 冻结端点）消费端：冲突待决 → 红（优先级高于离线待同步）/
  // 离线待同步 → 琥珀；已同步/同步中/端点缺席（Track A 未合流）→ 隐藏。点击整条打开
  // 设置页遥测/冲突面板。响应归一多键名容错 + 全程兜底不爆雷。
  function normalizeSyncStatusForPopup(resp) {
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

  async function refreshSyncAlert() {
    const el = $('popup-sync-alert');
    const textEl = $('popup-sync-alert-text');
    if (!el || !textEl) return null;
    let norm = null;
    try {
      norm = normalizeSyncStatusForPopup(await msg({ type: 'GET_SYNC_STATUS' }));
    } catch (_) { norm = null; }
    let tone = '';
    let text = '';
    if (norm && norm.isConflict) {
      tone = 'conflict';
      text = '⚠️ 同步冲突' + (norm.conflictCount == null ? '' : ' ' + norm.conflictCount + ' 条') + '待决 · 点击去裁决';
    } else if (norm && norm.isQueued) {
      tone = 'queued';
      text = '⏳ 离线待同步 · 队列 ' + (norm.queueDepth == null ? '' : norm.queueDepth + ' 条') + '（恢复网络后自动补发）';
    }
    if (!tone) {
      el.classList.add('hidden');
      el.removeAttribute('data-visible');
      return null;
    }
    el.setAttribute('data-tone', tone);
    el.setAttribute('data-visible', '1');
    el.classList.remove('hidden');
    textEl.textContent = text;
    return { tone, text };
  }

  try {
    const alertEl = $('popup-sync-alert');
    if (alertEl) {
      alertEl.addEventListener('click', () => {
        try { chrome.runtime.openOptionsPage(); } catch (_) {}
      });
    }
  } catch (_) {}
  try {
    if (chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' && area !== 'sync') return;
        const hit = Object.keys(changes || {}).some((k) =>
          k.indexOf('jpVocab_') === 0 || k.indexOf('jpSync') === 0 || k === 'jpPracticeMistakeLog');
        if (hit) refreshSyncAlert();
      });
    }
  } catch (_) {}
  try {
    window.addEventListener('online', () => { refreshSyncAlert(); });
  } catch (_) {}

  $('open-options').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // 打开生词本侧栏（SW 侧 openSidePanel：sidePanel API 优先，失败退化为新标签页）
  $('open-panel').addEventListener('click', async () => {
    await msg({ type: 'OPEN_SIDEPANEL' });
    window.close();
  });

  // 打开侧栏并进入复习模式：SW 打开面板后落 jpReviewPending 意向键（1.6.0 存储意向方案）
  $('btn-review').addEventListener('click', async () => {
    await msg({ type: 'OPEN_SIDEPANEL', review: true });
    window.close();
  });

  // 1.6.1 深链：✏ 题型练习。SW OPEN_SIDEPANEL 无 view/practice 意向参数、侧栏对练习
  // 只有页内 jp:practice 事件桥（sidepanel.js 词书页发出，外部写不进）→ 练习直达受限：
  // 本按钮仅拉起侧栏，用户在侧栏首页点「题型练习」进入。
  $('btn-practice').addEventListener('click', async () => {
    await msg({ type: 'OPEN_SIDEPANEL' });
    window.close();
  });

  // 阅读器入口（1.3.0）：PDF / ePub，拖文件进页面即可划词翻译
  $('btn-pdf').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/pdf/viewer.html') });
    window.close();
  });
  $('btn-epub').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/epub/viewer.html') });
    window.close();
  });

  // —— 1.6.6 Round16（分工A 任务A5）：📚 本地学习中心直达钩子（升级 v1.6.5 影音舱单入口）——
  // popup.html 已内置「本地学习中心」按钮群（#btn-open-local-media 与侧栏同款 ID 100% 兼容，
  // 外加既有 #btn-pdf / #btn-epub 三舱直达）。此处绑定直达点击；旧缓存页静态按钮缺席时
  // 回退 v1.6.5 动态挂载 #btn-open-media-player 方案（零回归）。
  (function mountMediaPlayerButton() {
    const openPlayer = () => {
      try {
        chrome.tabs.create({ url: chrome.runtime.getURL('src/media/player.html') });
        window.close();
      } catch (_) {}
    };
    try {
      const staticBtn = document.getElementById('btn-open-local-media');
      if (staticBtn) {
        staticBtn.addEventListener('click', openPlayer);
        return;
      }
      if (document.getElementById('btn-open-media-player')) return; // 幂等：防重复挂载
      const row = document.querySelector('.box .row');
      if (!row) return;
      const btn = document.createElement('button');
      btn.id = 'btn-open-media-player';
      btn.title = '本地音视频 / 播客沉浸学习器：拖入 MP4/WebM/MP3/M4A 与 SRT/VTT 字幕，零 CORS 无损录制原声切片';
      btn.textContent = '🎧 本地影音学习舱';
      const anchor = document.getElementById('open-options');
      if (anchor && anchor.parentNode === row) row.insertBefore(btn, anchor);
      else row.appendChild(btn);
      btn.addEventListener('click', openPlayer);
    } catch (_) {}
  })();

  render();
})();

// ===== v1.7.7（Round27 分工C）#popup-fsrs-health-badge 今日个性化待复习与留存健康度微标 =====
// 读 16 桶词条复习态（jpVocab_b0..f）+ Options 拟合结果 jpFsrsPersonalizationFit（retentionScalar
// 全局留存校准），计算实时平均留存率（FSRS-4.5 R(t) 与 SW/侧栏同式）与留存健康带
//（excellent ≥0.9 / healthy ≥0.8 / watch ≥0.7 / critical），叠加今日待复习数（dueAt ≤ now）。
// 纯函数 spFsrsRetentionStateOf 与侧栏 __JP_SIDEPANEL_FSRS_RETENTION__.spFsrsRetentionState 同口径
// （两端各自自含实现，入参零突变）。挂载 globalThis.__JP_POPUP_FSRS_HEALTH__ 供单测/E2E 直调。
(() => {
  const BADGE_ID = 'popup-fsrs-health-badge';
  const FSRS_DAY_MS = 24 * 3600 * 1000;
  const FSRS_FACTOR = 19 / 81;
  const FSRS_VOCAB_BUCKET_KEYS = Array.from({ length: 16 }, (_, i) => 'jpVocab_b' + i.toString(16));
  const FSRS_FIT_STORAGE_KEY = 'jpFsrsPersonalizationFit';

  // 留存健康带（与 buildFsrsRetentionCurveModel.healthBand 同阈值）
  function fsrsBandOf(retention) {
    const r = Number(retention);
    if (!Number.isFinite(r)) return 'unknown';
    return r >= 0.9 ? 'excellent' : r >= 0.8 ? 'healthy' : r >= 0.7 ? 'watch' : 'critical';
  }

  /**
   * 微标状态计算（纯函数，单测直调）：vocabEntries（词条数组或 16 桶数组映射）+ fitRecord →
   * { show, band, avgRetention, avgRetentionPct, dueCount, tracked, scalar, label }
   *   - tracked：reviews ≥ 1 且 s > 0 的有效词条数；0 条 → show:false（不误报）；
   *   - avgRetention：各词条 R(t)=(1+19/81·t/(s·scalar))^(-0.5) 的均值（t=距 lastReviewAt 天数）；
   *   - dueCount：dueAt ≤ now 的到期词数（含 overdue；无 dueAt 不计）；
   *   - label：'🧠 今日待复习 N 词 · 留存 87.5%（健康）' 形态。
   */
  function popupFsrsHealthState(vocabEntries, fitRecord, nowMs) {
    const now = Number(nowMs) > 0 ? Number(nowMs) : Date.now();
    const fit = fitRecord && typeof fitRecord === 'object' && !Array.isArray(fitRecord) ? fitRecord : null;
    const scalarRaw = Number(fit && fit.retentionScalar);
    const scalar = Number.isFinite(scalarRaw) && scalarRaw > 0 ? Math.min(3, Math.max(0.3, scalarRaw)) : 1;
    const rows = Array.isArray(vocabEntries) ? vocabEntries
      : (vocabEntries && typeof vocabEntries === 'object'
        ? Object.keys(vocabEntries).reduce((acc, k) => (Array.isArray(vocabEntries[k]) ? acc.concat(vocabEntries[k]) : acc), [])
        : []);
    let tracked = 0; let retSum = 0; let dueCount = 0;
    for (const e of rows) {
      if (!e || typeof e !== 'object') continue;
      const s = Number(e.s);
      if ((Number(e.reviews) || 0) < 1 || !Number.isFinite(s) || s <= 0) continue;
      tracked++;
      const lastAt = Number(e.lastReviewAt) || 0;
      const tDays = lastAt > 0 ? Math.max(0, (now - lastAt) / FSRS_DAY_MS) : 0;
      retSum += Math.pow(1 + FSRS_FACTOR * (tDays / Math.max(s * scalar, 0.1)), -0.5);
      const due = Number(e.dueAt);
      if (Number.isFinite(due) && due > 0 && due <= now) dueCount++;
    }
    const avgRetention = tracked > 0 ? retSum / tracked : 0;
    const band = tracked > 0 ? fsrsBandOf(avgRetention) : 'unknown';
    const bandLabel = { excellent: '极佳', healthy: '健康', watch: '关注', critical: '预警' }[band] || '';
    const show = tracked > 0;
    const label = !show ? ''
      : '🧠 今日待复习 ' + dueCount + ' 词 · 留存 ' + (Math.round(avgRetention * 1000) / 10) + '%（' + bandLabel + '）';
    return {
      show, band, avgRetention: Math.round(avgRetention * 10000) / 10000,
      avgRetentionPct: Math.round(avgRetention * 1000) / 10,
      dueCount, tracked, scalar, label,
    };
  }

  // DOM 渲染（doc 注入式，测试沙箱可传 fakeDoc）：show=false 时隐藏不误报
  function renderFsrsHealthBadge(doc, state) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const badge = d.getElementById(BADGE_ID);
    if (!badge) return;
    const st = state && typeof state === 'object' ? state : { show: false, band: 'healthy', label: '' };
    const text = d.getElementById('popup-fsrs-health-text');
    if (text) text.textContent = String(st.label || '');
    if (badge.setAttribute) badge.setAttribute('data-band', String(st.band || 'healthy'));
    if (typeof badge.classList !== 'undefined' && badge.classList && badge.classList.toggle) {
      badge.classList.toggle('hidden', !st.show);
    }
  }

  // 存储读取 + 刷新主链路（async；chrome.storage 缺席时静默隐藏，绝不爆雷）
  async function refreshFsrsHealthBadge(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    let storage = o.storage || null;
    if (!storage && typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local) {
      storage = chrome.storage.local;
    }
    if (!storage || typeof storage.get !== 'function') {
      renderFsrsHealthBadge(null, { show: false, band: 'healthy', label: '' });
      return { ok: false, reason: 'no-storage', state: { show: false } };
    }
    try {
      const keys = FSRS_VOCAB_BUCKET_KEYS.concat([FSRS_FIT_STORAGE_KEY]);
      const data = await storage.get(keys);
      const rows = [];
      for (const k of FSRS_VOCAB_BUCKET_KEYS) {
        if (data && Array.isArray(data[k])) rows.push(...data[k]);
      }
      const fit = data && data[FSRS_FIT_STORAGE_KEY] && typeof data[FSRS_FIT_STORAGE_KEY] === 'object'
        ? data[FSRS_FIT_STORAGE_KEY] : null;
      const state = popupFsrsHealthState(rows, fit, o.nowMs);
      renderFsrsHealthBadge(null, state);
      return { ok: true, state };
    } catch (_) {
      renderFsrsHealthBadge(null, { show: false, band: 'healthy', label: '' });
      return { ok: false, reason: 'storage-error', state: { show: false } };
    }
  }

  // 初始刷新 + jpFsrsPersonalizationFit 变更自动重算（沙箱/旧环境缺席全兜底）
  try {
    refreshFsrsHealthBadge({}).catch(() => {});
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.onChanged &&
        typeof chrome.storage.onChanged.addListener === 'function') {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && (changes[FSRS_FIT_STORAGE_KEY] ||
            Object.keys(changes).some((k) => k.indexOf('jpVocab_') === 0))) {
          refreshFsrsHealthBadge({}).catch(() => {});
        }
      });
    }
  } catch (_) {}

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_POPUP_FSRS_HEALTH__ = {
      version: '1.7.7',
      BADGE_ID,
      FSRS_FIT_STORAGE_KEY,
      FSRS_VOCAB_BUCKET_KEYS,
      fsrsBandOf,
      popupFsrsHealthState,
      renderFsrsHealthBadge,
      refreshFsrsHealthBadge,
    };
  }
})();

// ===== v1.7.8（Round28 分工C）#popup-auto-sync-dot 周期自动同步与健康度状态点 =====
// 读 jpSyncAutoScheduleConfig（storage.local）+ GET_SYNC_STATUS（Track A 冻结端点，沿用
// R26 #popup-sync-alert 的 chrome.runtime.sendMessage 习语：type 路由键 + 全程兜底），
// 自动对账启用时在 popup 展示周期同步健康点：ok（正常）/ warn（退避/重试/失败中）/
// err（连续跳过 ≥3 次）/ idle（未启用隐藏不误报）。纯函数 popupAutoSyncDotState 单测直调
//（入参零突变、非法兜底不抛异常）；挂载 globalThis.__JP_POPUP_AUTO_SYNC_DOT__ 供单测/E2E 直调。
(() => {
  const AUTO_SYNC_VERSION = '1.7.8';
  const AUTO_SYNC_CONFIG_KEY = 'jpSyncAutoScheduleConfig';
  const DOT_ID = 'popup-auto-sync-dot';

  /**
   * 状态计算（纯函数，单测直调）：syncStatus = GET_SYNC_STATUS 响应子集 { ok, state }，
   * scheduleConfig = { enabled, intervalMinutes, lastAutoSyncAt, consecutiveSkips } →
   * { show, tone, label }：
   *   - scheduleConfig.enabled !== true → { show:false, tone:'idle', label:'' }（不误报）；
   *   - enabled 且 consecutiveSkips >= 3 → tone 'err'（优先级最高）；
   *   - enabled 且 state 含 BACKOFF/RETRY/FAILED（大小写不敏感子串）→ tone 'warn'；
   *   - 其余 enabled → tone 'ok'；
   *   - label：'🟢 自动对账 30min · 上次 12:41'（intervalMinutes 取整；lastAutoSyncAt 用
   *     new Date(...).toTimeString().slice(0,5) 形态 HH:MM，无效省略后半段；tone 非 ok 时
   *     前缀换 ⚠️ / 🔴）。
   */
  function popupAutoSyncDotState(syncStatus, scheduleConfig) {
    const cfg = scheduleConfig && typeof scheduleConfig === 'object' && !Array.isArray(scheduleConfig)
      ? scheduleConfig : null;
    if (!cfg || cfg.enabled !== true) return { show: false, tone: 'idle', label: '' };

    const skipsRaw = Number(cfg.consecutiveSkips);
    const skips = Number.isFinite(skipsRaw) && skipsRaw > 0 ? Math.floor(skipsRaw) : 0;
    const stateRaw = syncStatus && typeof syncStatus === 'object' ? String(syncStatus.state || '') : '';
    const stateUp = stateRaw.toUpperCase();
    const inBackoff = stateUp.indexOf('BACKOFF') !== -1 ||
      stateUp.indexOf('RETRY') !== -1 || stateUp.indexOf('FAILED') !== -1;

    const tone = skips >= 3 ? 'err' : inBackoff ? 'warn' : 'ok';

    const intervalRaw = Number(cfg.intervalMinutes);
    const interval = Number.isFinite(intervalRaw) && intervalRaw > 0 ? Math.round(intervalRaw) : null;
    let lastPart = '';
    const lastRaw = Number(cfg.lastAutoSyncAt);
    if (Number.isFinite(lastRaw) && lastRaw > 0) {
      try {
        const hhmm = new Date(lastRaw).toTimeString().slice(0, 5); // HH:MM（Invalid Date 抛错走兜底）
        if (/^\d{2}:\d{2}$/.test(hhmm)) lastPart = ' · 上次 ' + hhmm;
      } catch (_) { lastPart = ''; }
    }
    const icon = tone === 'err' ? '🔴' : tone === 'warn' ? '⚠️' : '🟢';
    const label = icon + ' 自动对账' + (interval == null ? '' : ' ' + interval + 'min') + lastPart;
    return { show: true, tone, label };
  }

  // DOM 渲染（元素缺席静默）：show 翻 tone class/data-tone 并写 label（本点无文本则写 title 属性）
  function renderPopupAutoSyncDot(syncStatus, scheduleConfig) {
    let dot = null;
    try {
      dot = typeof document !== 'undefined' && document && typeof document.getElementById === 'function'
        ? document.getElementById(DOT_ID) : null;
    } catch (_) { dot = null; }
    if (!dot) return null;
    const st = popupAutoSyncDotState(syncStatus, scheduleConfig);
    try {
      dot.hidden = !st.show;
      if (typeof dot.setAttribute === 'function') dot.setAttribute('data-tone', String(st.tone || 'idle'));
      if (dot.classList && typeof dot.classList.toggle === 'function') {
        dot.classList.toggle('popup-auto-sync-dot--ok', st.tone === 'ok');
        dot.classList.toggle('popup-auto-sync-dot--warn', st.tone === 'warn');
        dot.classList.toggle('popup-auto-sync-dot--err', st.tone === 'err');
        dot.classList.toggle('popup-auto-sync-dot--idle', st.tone === 'idle');
      }
      dot.title = String(st.label || '');
    } catch (_) {}
    return st;
  }

  // 存储读数 + GET_SYNC_STATUS → 渲染（两者各自 try/catch 兜底，任一缺席不爆雷）
  async function loadPopupAutoSyncDot() {
    let scheduleConfig = null;
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local &&
          typeof chrome.storage.local.get === 'function') {
        const data = await chrome.storage.local.get([AUTO_SYNC_CONFIG_KEY]);
        scheduleConfig = data && data[AUTO_SYNC_CONFIG_KEY] &&
          typeof data[AUTO_SYNC_CONFIG_KEY] === 'object' && !Array.isArray(data[AUTO_SYNC_CONFIG_KEY])
          ? data[AUTO_SYNC_CONFIG_KEY] : null;
      }
    } catch (_) { scheduleConfig = null; }
    let syncStatus = null;
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.runtime &&
          typeof chrome.runtime.sendMessage === 'function') {
        // type 为 Track A 冻结路由键（与 R26 refreshSyncAlert 习语一致）；action 为任务书
        // 字面别名冗余携带（SW handlers 按 type 分发，多键无害容错）。
        syncStatus = await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS', action: 'GET_SYNC_STATUS' });
      }
    } catch (_) { syncStatus = null; }
    return renderPopupAutoSyncDot(syncStatus, scheduleConfig);
  }

  // 初始刷新 + jpSyncAutoScheduleConfig 变更自动重渲（沙箱/旧环境缺席全兜底，仿 R27 模块习语）
  try {
    const p = loadPopupAutoSyncDot();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
  try {
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.onChanged &&
        typeof chrome.storage.onChanged.addListener === 'function') {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && changes[AUTO_SYNC_CONFIG_KEY]) {
          const p = loadPopupAutoSyncDot();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      });
    }
  } catch (_) {}

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_POPUP_AUTO_SYNC_DOT__ = {
      version: AUTO_SYNC_VERSION,
      DOT_ID,
      AUTO_SYNC_CONFIG_KEY,
      popupAutoSyncDotState,
      renderPopupAutoSyncDot,
      loadPopupAutoSyncDot,
    };
  }
})();

// ===== v1.8.0（Round 30）#popup-live-asr-card 直播实时字幕主控台 =====
// 核心职责：
//   1. 展示当前活动标签页的直播语音识别状态与引擎徽标（`MLX :8090` / `本地 SODA`）；
//   2. 【关键手势栈处理（补丁 P1）】：用户点击开启时，在 Popup 可见瞬态手势栈内同步执行
//      `SpeechRecognition.available?.({ langs: ['ja-JP'], processLocally: true })`，
//      若返回 `'downloadable'` 则原地同步触发 `SpeechRecognition.install({ langs: ['ja-JP'] })`，
//      随后调 `LIVE_ASR_START` 传入 `{ tabId, engine, asrBaseUrl }`；
//   3. 支持一键拉起侧栏「📺 实时字幕与精听台词本」（写入 `jpTranscriptPending` 意向键 + `OPEN_SIDEPANEL`）。
(() => {
  const DEFAULT_ASR_BASE_URL = 'http://127.0.0.1:8090';
  const TRANSCRIPT_PENDING_KEY = 'jpTranscriptPending';

  // 预缓存活动 tabId 与 ASR 配置，确保点击按钮时同步手势栈零异步前置等待即可调用 SpeechRecognition.install
  let cachedTabId = null;
  let cachedAsrCfg = {
    engine: 'auto',
    asrBaseUrl: DEFAULT_ASR_BASE_URL,
  };
  let liveAsrActive = false;

  function extractPortLabel(baseUrl) {
    try {
      const u = new URL(String(baseUrl || DEFAULT_ASR_BASE_URL));
      return u.port ? ':' + u.port : ':8090';
    } catch (_) {
      return ':8090';
    }
  }

  // 纯函数：将 LIVE_ASR_STATUS 响应与用户配置格式化为徽标展示模型（供单测直调）
  function formatLiveAsrBadgeState(statusResp, cfg) {
    const st = statusResp && typeof statusResp === 'object' ? statusResp : {};
    const c = cfg && typeof cfg === 'object' ? cfg : cachedAsrCfg;
    const portTag = extractPortLabel(st.asrBaseUrl || c.asrBaseUrl);
    const active = st.active === true;
    const activeEngine = String(st.activeEngine || st.engine || c.engine || 'auto');

    if (active) {
      if (activeEngine.indexOf('soda') >= 0 || st.fallbackToVisibleHost) {
        return {
          active: true,
          engineTone: st.fallbackToVisibleHost ? 'soda-visible' : 'soda',
          badgeText: '本地 SODA',
          subText: st.fallbackToVisibleHost ? '🟢 侧栏可见宿主转写中' : '🟢 浏览器本地识别运行中',
          btnText: '关闭',
        };
      }
      return {
        active: true,
        engineTone: 'mlx',
        badgeText: 'MLX ' + portTag,
        subText: '🟢 本机低延迟流式转写中',
        btnText: '关闭',
      };
    }

    const prefSoda = c.engine === 'browser-soda';
    return {
      active: false,
      engineTone: 'idle',
      badgeText: prefSoda ? '本地 SODA' : ('MLX ' + portTag),
      subText: prefSoda ? '浏览器离线识别待命（Alt+L）' : '双引擎待命 · 自动降级 SODA',
      btnText: '开启',
    };
  }

  function renderPopupLiveAsrCard(doc, model) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return null;
    const card = d.getElementById('popup-live-asr-card');
    if (!card) return null;
    const m = model || formatLiveAsrBadgeState(null, cachedAsrCfg);
    const badge = d.getElementById('popup-live-asr-badge');
    const sub = d.getElementById('popup-live-asr-sub');
    const btn = d.getElementById('popup-live-asr-toggle');

    card.setAttribute('data-active', m.active ? '1' : '0');
    if (badge) {
      badge.setAttribute('data-engine', m.engineTone || 'idle');
      badge.textContent = m.badgeText;
    }
    if (sub) sub.textContent = m.subText;
    if (btn) {
      btn.textContent = m.btnText;
      if (btn.classList && typeof btn.classList.toggle === 'function') {
        btn.classList.toggle('is-on', Boolean(m.active));
        btn.classList.toggle('primary', !m.active);
      }
    }
    return m;
  }

  // 在可见手势栈内同步探测并按需触发日语本地 SODA 语言包下载（补丁 P1）
  async function ensureLocalSodaLanguagePackInGesture(win, onStatusText) {
    const w = win || (typeof window !== 'undefined' ? window : globalThis);
    const SR = w && (w.SpeechRecognition || w.webkitSpeechRecognition);
    if (!SR || typeof SR.available !== 'function') {
      return { checked: false, status: 'unsupported' };
    }
    try {
      // 同步发起 available 查询，保持调用链始于用户点击瞬态手势
      const avail = await SR.available({ langs: ['ja-JP'], processLocally: true });
      if (avail === 'downloadable' && typeof SR.install === 'function') {
        if (typeof onStatusText === 'function') onStatusText('⏳ 正在下载本地日语识别包…');
        const installed = await SR.install({ langs: ['ja-JP'] });
        return { checked: true, status: installed ? 'available' : 'install-declined', triggeredInstall: true };
      }
      return { checked: true, status: String(avail || 'unknown'), triggeredInstall: false };
    } catch (e) {
      return { checked: true, status: 'error', error: String((e && e.message) || e) };
    }
  }

  async function hydrateLiveAsrState() {
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.tabs && typeof chrome.tabs.query === 'function') {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs && tabs[0] && tabs[0].id != null) cachedTabId = tabs[0].id;
      }
    } catch (_) {}

    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local &&
          typeof chrome.storage.local.get === 'function') {
        const d = await chrome.storage.local.get(['jpAsrEngine', 'jpAsrBaseUrl']);
        if (d && ['auto', 'local-mlx', 'browser-soda'].indexOf(d.jpAsrEngine) >= 0) {
          cachedAsrCfg.engine = d.jpAsrEngine;
        }
        if (d && typeof d.jpAsrBaseUrl === 'string' && d.jpAsrBaseUrl.trim()) {
          cachedAsrCfg.asrBaseUrl = d.jpAsrBaseUrl.trim();
        }
      }
    } catch (_) {}

    let statusResp = null;
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
        statusResp = await chrome.runtime.sendMessage({ type: 'LIVE_ASR_STATUS', tabId: cachedTabId });
      }
    } catch (_) {
      statusResp = null;
    }

    liveAsrActive = Boolean(statusResp && statusResp.active);
    return renderPopupLiveAsrCard(null, formatLiveAsrBadgeState(statusResp, cachedAsrCfg));
  }

  async function openSidepanelTranscript() {
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local &&
          typeof chrome.storage.local.set === 'function') {
        await chrome.storage.local.set({ [TRANSCRIPT_PENDING_KEY]: { at: Date.now(), tabId: cachedTabId } });
      }
      if (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
        await chrome.runtime.sendMessage({ type: 'OPEN_SIDEPANEL', view: 'transcript' }).catch(() => null);
      }
      if (typeof window !== 'undefined' && typeof window.close === 'function') window.close();
    } catch (_) {}
  }

  async function togglePopupLiveAsr() {
    const btn = typeof document !== 'undefined' ? document.getElementById('popup-live-asr-toggle') : null;
    const sub = typeof document !== 'undefined' ? document.getElementById('popup-live-asr-sub') : null;
    if (btn) btn.disabled = true;

    try {
      if (!liveAsrActive) {
        // 【关键手势栈】：在任何异步 tab/SW 查询之前，优先在当前点击栈内执行本地 SODA 语言包探测与安装触发
        if (cachedAsrCfg.engine !== 'local-mlx') {
          await ensureLocalSodaLanguagePackInGesture(
            typeof window !== 'undefined' ? window : globalThis,
            (txt) => { if (sub) sub.textContent = txt; }
          );
        }

        let tabId = cachedTabId;
        if (tabId == null && typeof chrome !== 'undefined' && chrome && chrome.tabs && typeof chrome.tabs.query === 'function') {
          const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
          tabId = tabs && tabs[0] ? tabs[0].id : null;
          cachedTabId = tabId;
        }

        if (sub) sub.textContent = '正在启动直播实时字幕…';
        const res = await chrome.runtime.sendMessage({
          type: 'LIVE_ASR_START',
          tabId: tabId,
          engine: cachedAsrCfg.engine,
          asrBaseUrl: cachedAsrCfg.asrBaseUrl,
        }).catch((e) => ({ ok: false, error: String((e && e.message) || e) }));

        if (res && res.ok !== false) {
          liveAsrActive = true;
          renderPopupLiveAsrCard(null, formatLiveAsrBadgeState(Object.assign({ active: true }, res), cachedAsrCfg));
          // 若 Offscreen SODA 报隐藏视图限制，自动拉起可见侧栏台词本接管识别
          if (res.fallbackToVisibleHost) {
            await openSidepanelTranscript();
          }
        } else if (sub) {
          sub.textContent = '⚠️ ' + String((res && res.error) || '无法捕获当前标签页音频');
        }
      } else {
        const res = await chrome.runtime.sendMessage({
          type: 'LIVE_ASR_STOP',
          tabId: cachedTabId,
        }).catch(() => ({ ok: true }));
        liveAsrActive = false;
        renderPopupLiveAsrCard(null, formatLiveAsrBadgeState({ active: false, ok: Boolean(res && res.ok) }, cachedAsrCfg));
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  try {
    const toggleBtn = typeof document !== 'undefined' ? document.getElementById('popup-live-asr-toggle') : null;
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => { togglePopupLiveAsr().catch(() => {}); });
    }
    const openTrBtn = typeof document !== 'undefined' ? document.getElementById('popup-open-transcript') : null;
    if (openTrBtn) {
      openTrBtn.addEventListener('click', () => { openSidepanelTranscript().catch(() => {}); });
    }
    hydrateLiveAsrState().catch(() => {});
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && (changes.jpAsrEngine || changes.jpAsrBaseUrl)) {
          hydrateLiveAsrState().catch(() => {});
        }
      });
    }
  } catch (_) {}

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_POPUP_LIVE_ASR__ = {
      version: '2.0.0',
      DEFAULT_ASR_BASE_URL,
      TRANSCRIPT_PENDING_KEY,
      formatLiveAsrBadgeState,
      renderPopupLiveAsrCard,
      ensureLocalSodaLanguagePackInGesture,
      hydrateLiveAsrState,
      togglePopupLiveAsr,
      openSidepanelTranscript,
    };
  }
})();
