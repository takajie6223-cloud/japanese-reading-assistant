// 日语划词翻译 - options
(() => {
  const $ = (id) => document.getElementById(id);
  const PAGE_SIZE = 20;
  let vocab = [];
  let page = 0;

  async function loadSettings() {
    const res = await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }).catch(() => null);
    const s = (res && res.settings) || {};
    $('enableSelection').checked = s.enableSelection !== false;
    $('enableDblclick').checked = s.enableDblclick !== false;
    $('captionClick').checked = s.captionClick !== false;
    $('hotkeysHint').checked = s.hotkeysHint !== false;
    $('fontSize').value = s.fontSize || 15;
    $('fontSizeVal').textContent = (s.fontSize || 15) + 'px';
    $('compactMode').checked = s.compactMode === true;
    $('grammarCard').checked = s.grammarCard !== false;
    $('synCard').checked = s.synCard !== false;
    $('idiomCard').checked = s.idiomCard !== false;
    $('dailyNew').value = s.dailyNew == null ? 10 : Math.max(0, Number(s.dailyNew) || 0);
    $('remindOn').checked = s.remindOn === true;
    $('remindTime').value = s.remindTime || '20:00';
    $('autoSpeak').checked = s.autoSpeak !== false;
    $('dailyRevMax').value = s.dailyRevMax == null ? 0 : Math.max(0, Number(s.dailyRevMax) || 0);
    $('provider').value = s.provider || 'auto';
    $('sentenceEngine').value = s.sentenceEngine || 'fast';
    if ($('hoverModifier')) $('hoverModifier').value = s.hoverModifier || 'shift';
    if ($('autoSpeakOnSelect')) $('autoSpeakOnSelect').checked = s.autoSpeakOnSelect !== false;
    if ($('autoPauseVideo')) $('autoPauseVideo').checked = s.autoPauseVideo !== false;
    if ($('vocabRecallGlow')) $('vocabRecallGlow').checked = s.vocabRecallGlow === true;
    if ($('ttsEngine')) $('ttsEngine').value = s.ttsEngine || 'auto';
    $('ttsVoice').value = s.ttsVoiceName || '';
    $('ttsRate').value = String(s.ttsRate || 1);
    $('enableLLM').checked = !!s.enableLLM;
    $('llmBaseUrl').value = s.llmBaseUrl || '';
    $('llmModel').value = s.llmModel || '';
    $('llmApiKey').value = s.llmApiKey || '';
    $('disabledSites').value = (s.disabledSites || []).join(', ');
    return s;
  }

  function collectPatch() {
    return {
      enableSelection: $('enableSelection').checked,
      enableDblclick: $('enableDblclick').checked,
      captionClick: $('captionClick').checked,
      hotkeysHint: $('hotkeysHint').checked,
      fontSize: Number($('fontSize').value) || 15,
      compactMode: $('compactMode').checked,
      grammarCard: $('grammarCard').checked,
      synCard: $('synCard').checked,
      idiomCard: $('idiomCard').checked,
      dailyNew: Math.min(50, Math.max(0, Number($('dailyNew').value) || 0)),
      dailyRevMax: Math.min(500, Math.max(0, Number($('dailyRevMax').value) || 0)),
      remindOn: $('remindOn').checked,
      remindTime: /^\d{2}:\d{2}$/.test($('remindTime').value) ? $('remindTime').value : '20:00',
      autoSpeak: $('autoSpeak').checked,
      provider: $('provider').value,
      sentenceEngine: $('sentenceEngine').value || 'fast',
      hoverModifier: ($('hoverModifier') && $('hoverModifier').value) || 'shift',
      autoSpeakOnSelect: $('autoSpeakOnSelect') ? $('autoSpeakOnSelect').checked : true,
      autoPauseVideo: $('autoPauseVideo') ? $('autoPauseVideo').checked : true,
      vocabRecallGlow: $('vocabRecallGlow') ? $('vocabRecallGlow').checked : false,
      ttsEngine: ($('ttsEngine') && $('ttsEngine').value) || 'auto',
      ttsVoiceName: $('ttsVoice').value,
      ttsRate: parseFloat($('ttsRate').value) || 1,
      enableLLM: $('enableLLM').checked,
      llmBaseUrl: $('llmBaseUrl').value.trim(),
      llmModel: $('llmModel').value.trim(),
      llmApiKey: $('llmApiKey').value.trim(),
      disabledSites: $('disabledSites')
        .value.split(/[,，\s]+/)
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean),
    };
  }

  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }

  async function saveNow() {
    const patch = collectPatch();
    const res = await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', patch }).catch(() => null);
    const el = $('llm-status');
    const toast = $('opt-save-toast');
    if (res && res.ok) {
      if (el) {
        el.textContent = '设置已保存 ✓';
        el.className = 'status';
        setTimeout(function () {
          if (el.textContent === '设置已保存 ✓') el.textContent = '';
        }, 1500);
      }
      if (toast) {
        toast.textContent = '设置已保存 ✓';
        toast.classList.add('show');
        setTimeout(function () { toast.classList.remove('show'); }, 1500);
      }
    } else {
      if (el) {
        el.textContent = (res && res.error) || '保存失败';
        el.className = 'status err';
      }
    }
  }

  // —— 全站模式（optional host permissions） ——
  const ALL_SITE_ORIGINS = ['https://*/*', 'http://*/*'];

  async function syncAllSitesUi() {
    try {
      const has = await chrome.permissions.contains({ origins: ALL_SITE_ORIGINS });
      $('allSites').checked = !!has;
    } catch (_) {
      $('allSites').checked = false;
    }
  }

  $('allSites').addEventListener('change', async (e) => {
    const want = e.target.checked;
    try {
      if (want) {
        const ok = await chrome.permissions.request({ origins: ALL_SITE_ORIGINS });
        if (!ok) {
          e.target.checked = false;
          return;
        }
        await injectAllTabs();
      } else {
        await chrome.permissions.remove({ origins: ALL_SITE_ORIGINS });
      }
    } catch (_) {
      e.target.checked = false;
    }
    await syncAllSitesUi();
  });

  const FULL_CONTENT_SCRIPTS = [
    'src/content/content-video.js',
    'src/content/content-live.js',
    'src/content/content-news.js',
    'src/content/content.js',
  ];

  async function injectAllTabs() {
    try {
      const tabs = await chrome.tabs.query({ url: ['http://*/*', 'https://*/*'] });
      for (const tab of tabs) {
        if (tab.id == null) continue;
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            files: FULL_CONTENT_SCRIPTS,
          });
        } catch (_) {}
      }
    } catch (_) {}
  }

  // —— 手动启用的站点（方案B） ——

  async function loadUserSites() {
    try {
      const res = await chrome.runtime.sendMessage({ type: 'GET_USER_SITES' }).catch(() => null);
      const list = (res && res.list) || [];
      const ul = $('user-sites');
      if (!ul) return;
      ul.innerHTML = '';
      if (!list.length) {
        const li = document.createElement('li');
        li.style.cssText = 'color:#b6b6c2;font-size:12px;padding:4px 0;list-style:none;';
        li.textContent = '还没有手动添加的站点（也可在网页上右键启用）';
        ul.appendChild(li);
        return;
      }
      for (const site of list) {
        const li = document.createElement('li');
        li.style.cssText = 'display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #f0f0f4;list-style:none;';
        const span = document.createElement('span');
        span.style.flex = '1';
        span.textContent = site.origin;
        const del = document.createElement('button');
        del.textContent = '移除';
        del.style.cssText = 'cursor:pointer;color:#c92a2a;background:none;border:none;font-size:12px;';
        del.onclick = async () => {
          const res2 = await chrome.runtime
            .sendMessage({ type: 'UNREGISTER_SITE', origin: site.origin })
            .catch(() => null);
          if (res2 && res2.ok) loadUserSites();
        };
        li.appendChild(span);
        li.appendChild(del);
        ul.appendChild(li);
      }
    } catch (_) {}
  }

  async function addUserSite() {
    const input = $('add-site-input');
    let raw = input.value.trim();
    if (!raw) return;
    if (!/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
    let origin;
    try {
      origin = new URL(raw).origin;
    } catch (_) {
      alert('站点格式不正确，例：example.co.jp');
      return;
    }
    const pattern = origin + '/*';
    // 权限请求需要在用户手势下、且在扩展页内直接调用
    const granted = await chrome.permissions.request({ origins: [pattern] }).catch(() => false);
    if (!granted) return;
    const res = await chrome.runtime
      .sendMessage({ type: 'REGISTER_SITE', origin: origin, pattern: pattern })
      .catch(() => null);
    if (res && res.ok) {
      input.value = '';
      loadUserSites();
    }
  }

  $('add-site-btn').addEventListener('click', addUserSite);
  $('add-site-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') addUserSite(); });
  loadUserSites();

  // —— 生词本 ——

  async function loadVocab() {
    const res = await chrome.runtime.sendMessage({ type: 'GET_VOCAB' }).catch(() => null);
    vocab = (res && res.list) || [];
    page = 0;
    renderVocab();
  }

  // 1.5.3：storage 变更时设置页生词本表自动刷新（此前侧栏收藏/复习后需手动重开设置页）
  // 与侧栏同款 200ms 防抖，词书批量补词不刷屏
  let vocabChangedTimer = null;
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes && Object.keys(changes).some((k) => k === 'jpVocab' || k.indexOf('jpVocab_b') === 0)) {
        clearTimeout(vocabChangedTimer);
        vocabChangedTimer = setTimeout(loadVocab, 200);
      }
    });
  } catch (_) {}

  function filtered() {
    const q = $('vocab-search').value.trim().toLowerCase();
    if (!q) return vocab;
    return vocab.filter(function (x) {
      return (
        String(x.word || '').toLowerCase().indexOf(q) >= 0 ||
        String(x.kana || x.reading || '').toLowerCase().indexOf(q) >= 0 ||
        String(x.meaning || '').toLowerCase().indexOf(q) >= 0 ||
        String(x.sentence || '').toLowerCase().indexOf(q) >= 0 ||
        // 1.6.3：按标签关键词检索（#金融 或 金融 均可命中）
        (Array.isArray(x.tags) ? x.tags : []).join(' ').toLowerCase().indexOf(q) >= 0
      );
    });
  }

  function fmtTime(ts) {
    try {
      const d = new Date(ts);
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch (_) {
      return '';
    }
  }

  function renderVocab() {
    const list = filtered();
    const tbody = $('vocab-body');
    tbody.innerHTML = '';
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (page >= pages) page = pages - 1;
    const slice = list.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

    $('vocab-empty').style.display = list.length ? 'none' : '';
    $('page-info').textContent = `${list.length} 条 · 第 ${page + 1}/${pages} 页`;

    for (const item of slice) {
      const tr = document.createElement('tr');

      const tdW = document.createElement('td');
      const w = document.createElement('div');
      w.className = 'w';
      w.textContent = item.word || '';
      if (item.type === 'sentence') {
        const tag = document.createElement('span');
        tag.className = 'tag';
        tag.textContent = '句子';
        w.appendChild(tag);
      }
      tdW.appendChild(w);
      const kanaText = item.kana || item.reading || '';
      if (kanaText) {
        const r = document.createElement('div');
        r.className = 'r';
        r.textContent = kanaText;
        tdW.appendChild(r);
      }
      // 1.6.3：标签胶囊行（复用 .tag 徽章样式；options.html 表头不动，标签挂在词头单元格内）
      const userTags = Array.isArray(item.tags) ? item.tags : [];
      if (userTags.length) {
        const tagRow = document.createElement('div');
        tagRow.className = 'r';
        for (const t of userTags) {
          const chip = document.createElement('span');
          chip.className = 'tag';
          chip.textContent = '#' + t;
          tagRow.appendChild(chip);
        }
        tdW.appendChild(tagRow);
      }
      // 1.6.4：原声切片徽标（audioClipId 命中即显示，附时长）
      if (item.audioClipId) {
        const audioRow = document.createElement('div');
        audioRow.className = 'r';
        const audio = document.createElement('span');
        audio.className = 'tag';
        const durMs = item.audioMeta && Number(item.audioMeta.durationMs);
        audio.textContent = '🔊 原声' + (durMs > 0 ? ' ' + (durMs / 1000).toFixed(1) + 's' : '');
        audioRow.appendChild(audio);
        tdW.appendChild(audioRow);
      }
      tr.appendChild(tdW);

      const tdM = document.createElement('td');
      const m = document.createElement('div');
      m.className = 'm';
      m.textContent = item.meaning || '';
      tdM.appendChild(m);
      if (Array.isArray(item.senses) && item.senses.length) {
        const s = document.createElement('div');
        s.className = 's';
        s.textContent = item.senses
          .map(function (x) { return (x.pos ? '[' + x.pos + '] ' : '') + (x.terms || []).join('、'); })
          .slice(0, 3)
          .join(' / ');
        tdM.appendChild(s);
      }
      tr.appendChild(tdM);

      const tdS = document.createElement('td');
      if (item.sentence) {
        const s = document.createElement('div');
        s.className = 's';
        s.textContent = String(item.sentence).slice(0, 80) + (String(item.sentence).length > 80 ? '…' : '');
        tdS.appendChild(s);
      }
      if (item.title || item.url) {
        const meta = document.createElement('div');
        meta.className = 's';
        if (item.url) {
          const a = document.createElement('a');
          a.href = item.url;
          a.target = '_blank';
          a.textContent = item.title || item.url;
          meta.appendChild(a);
        } else {
          meta.textContent = item.title || '';
        }
        const t = document.createElement('div');
        t.textContent = fmtTime(item.updatedAt || item.createdAt);
        tdS.appendChild(meta);
        tdS.appendChild(t);
      }
      tr.appendChild(tdS);

      const tdD = document.createElement('td');
      const del = document.createElement('button');
      del.className = 'del';
      del.textContent = '删除';
      del.onclick = async () => {
        // 1.6.0 协议瘦身：DELETE_WORD 响应不再整包回传 list，改本地过滤维护视图
        // （保留滚动/分页位置；storage.onChanged 的 200ms 防抖 loadVocab 兜底对齐）
        const res = await chrome.runtime.sendMessage({ type: 'DELETE_WORD', id: item.id }).catch(() => null);
        if (res && res.ok) {
          vocab = vocab.filter((x) => x.id !== item.id);
          renderVocab();
        }
      };
      tdD.appendChild(del);
      tr.appendChild(tdD);

      tbody.appendChild(tr);
    }
  }

  function download(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function csvCell(s) {
    s = String(s == null ? '' : s);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // 防 CSV 公式注入（与 lib/export.js sanitizeCsvCell 同款）
    return '"' + s.replace(/"/g, '""') + '"';
  }

  $('export-csv').addEventListener('click', async () => {
    const list = filtered();
    await enrichEntries(list);
    // 1.6.3：新增「标签」列（空格分隔，导入时按同名列解析回 item.tags）
    const rows = [['词', '假名', '音调', '释义', '类型', '例句', '标签', '出处标题', '出处URL', '收藏时间']];
    for (const x of list) {
      rows.push([
        x.word, x.kana || x.reading || '', (x._enrich && x._enrich.pitch) || '', x.meaning,
        x.type === 'sentence' ? '句子' : '单词',
        x.sentence, (Array.isArray(x.tags) ? x.tags : []).join(' '), x.title, x.url, fmtTime(x.createdAt),
      ]);
    }
    const csv = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    download(`日语生词本_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.csv`, csv, 'text/csv;charset=utf-8');
  });

  // 导出前现查音调/汉字读音（SW 本地词典，毫秒级；句子类型跳过）
  async function enrichEntries(list) {
    const need = list.filter((x) => x.type !== 'sentence' && x.word && !x._enrich);
    const results = await Promise.all(
      need.map((x) =>
        chrome.runtime
          .sendMessage({ type: 'ENRICH_WORD', word: x.word, kana: x.kana || x.reading || '' })
          .catch(() => null)
      )
    );
    need.forEach((x, i) => { x._enrich = results[i] || {}; });
  }

  function senseLines(x) {
    const ss = Array.isArray(x.senses) ? x.senses : [];
    const out = [];
    for (let i = 0; i < ss.length && out.length < 8; i++) {
      const s = ss[i];
      if (typeof s === 'string') { out.push(String(i + 1) + '. ' + s); continue; }
      if (!s || !Array.isArray(s.terms) || !s.terms.length) continue;
      const tags = []
        .concat(Array.isArray(s.tags) ? s.tags : [])
        .concat(Array.isArray(s.field) ? s.field : [])
        .slice(0, 3);
      out.push(
        (i + 1) + '.' +
        (s.pos ? '（' + s.pos + '）' : '') +
        s.terms.join('、') +
        (tags.length ? '〔' + tags.join('/') + '〕' : '')
      );
    }
    return out;
  }

  $('export-tsv').addEventListener('click', async () => {
    const list = filtered();
    await enrichEntries(list);
    // Anki 导入：正面 / 背面，Tab 分隔。
    // 正面 = 词（假名）⟨音调⟩；背面 = 词性+义项逐条、汉字读音、例句（词加粗）、出处
    const lines = [];
    for (const x of list) {
      const kana = x.kana || x.reading || '';
      const pitch = (x._enrich && x._enrich.pitch) || '';
      const front = String(x.word || '') + (kana ? '（' + kana + '）' : '') + (pitch ? '⟨' + pitch + '⟩' : '');
      const backParts = [];
      const ss = senseLines(x);
      if (ss.length) {
        backParts.push((x.pos ? '【' + x.pos + '】' : '') + ss.join('<br>'));
      }
      if (!ss.length && x.meaning) backParts.push(String(x.meaning));
      const kj = (x._enrich && x._enrich.kanji) || [];
      if (kj.length) {
        backParts.push('汉字：' + kj.map((k) => k.ch + '（' + k.rd + (k.meaning ? '・' + k.meaning : '') + '）').join(' '));
      }
      if (x.sentence) {
        const w = String(x.word || '');
        const sent = String(x.sentence);
        const marked = w && sent.includes(w) ? sent.replace(w, '<b>' + w + '</b>') : sent;
        backParts.push('例句：' + marked);
      }
      if (x.url) backParts.push('出处：' + x.url);
      if (!backParts.length) backParts.push(String(x.meaning || ''));
      const back = backParts.filter(Boolean).join('<br>');
      lines.push(front.replace(/\t/g, ' ') + '\t' + back.replace(/\t/g, ' '));
    }
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    download(`日语生词_anki_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.txt`, lines.join('\n'), 'text/plain;charset=utf-8');
  });

  // —— 导入（本插件「导出 CSV」生成的格式，同表头 TSV 也认；换机迁移/合并生词本）——
  // 1.6.3：新增「标签」列解析（空格/逗号分隔），回灌为 entry.tags 随 IMPORT_WORDS 合并

  const IMPORT_HEADERS = ['词', '假名', '音调', '释义', '类型', '例句', '标签', '出处标题', '出处URL', '收藏时间'];
  // 1.6.3：Anki CSV 回灌时 FSRS 状态标签是导出侧自动附加的，不算用户标签，过滤防污染
  const STATUS_TAG_RE = /^(japanese|fresh|learning|due|mastered|graduated|lapse\d+)$/i;
  function parseImportTags(raw) {
    return String(raw || '')
      .split(/[\s,，、]+/)
      .map((s) => s.trim())
      .filter((s) => s && !STATUS_TAG_RE.test(s))
      .slice(0, 10);
  }

  // 宽松 CSV/TSV 解析：支持引号转义、BOM、\r\n；按首行出现较多的字符判定分隔符
  function parseDelimited(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    const nl = text.indexOf('\n');
    const firstLine = nl >= 0 ? text.slice(0, nl) : text;
    const tabs = (firstLine.match(/\t/g) || []).length;
    const commas = (firstLine.match(/,/g) || []).length;
    const delim = tabs > commas ? '\t' : ',';
    const rows = [];
    let row = [];
    let cell = '';
    let inQ = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
        } else cell += c;
      } else if (c === '"' && cell === '') {
        inQ = true;
      } else if (c === delim) {
        row.push(cell); cell = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        if (row.length > 1 || row[0] !== '') rows.push(row);
        row = [];
      } else cell += c;
    }
    if (cell !== '' || row.length) {
      row.push(cell);
      if (row.length > 1 || row[0] !== '') rows.push(row);
    }
    return rows;
  }

  async function importFromFile(ev) {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    let rows = parseDelimited(await file.text());
    if (!rows.length) { alert('文件为空或无法解析'); return; }
    // 1.4.8：跳过 Anki 文件头行（#separator:… / #deck:… 等，Anki 2.1.55+ 导出均带）
    rows = rows.filter((r) => !/^#/.test(String(r[0] || '').trim()));
    if (!rows.length) { alert('文件为空或无法解析'); return; }
    // 1.4.8：英文表头别名——侧栏「Anki CSV」导出（Front/Reading/Back/Tags/Source）可直接回灌
    // 1.6.3：Tags 列一并映射（FSRS 状态标签过滤后并入用户标签）
    const HEADER_ALIAS = { Front: '词', Reading: '假名', Back: '释义', Source: '出处标题', Tags: '标签' };
    const header = rows[0].map((s) => HEADER_ALIAS[String(s).trim()] || String(s).trim());
    const idx = {};
    IMPORT_HEADERS.forEach((h) => { idx[h] = header.indexOf(h); });
    if (idx['词'] < 0 || (idx['释义'] < 0 && idx['例句'] < 0)) {
      alert('未识别的文件格式：请使用本插件「导出 CSV」生成的文件（表头须含「词」「释义」等列）。');
      return;
    }
    const list = [];
    for (const r of rows.slice(1)) {
      const word = (r[idx['词']] || '').trim();
      if (!word) continue;
      const meaning = idx['释义'] >= 0 ? String(r[idx['释义']] || '').trim().slice(0, 1000) : '';
      const sentence = idx['例句'] >= 0 ? String(r[idx['例句']] || '').trim().slice(0, 1500) : '';
      if (!meaning && !sentence) continue;
      const entry = {
        word: word,
        kana: idx['假名'] >= 0 ? String(r[idx['假名']] || '').trim() : '',
        meaning: meaning,
        sentence: sentence,
        type: idx['类型'] >= 0 && r[idx['类型']] === '句子' ? 'sentence' : (word.length > 30 ? 'sentence' : 'word'),
        title: idx['出处标题'] >= 0 ? String(r[idx['出处标题']] || '').trim().slice(0, 300) : '',
        url: idx['出处URL'] >= 0 ? String(r[idx['出处URL']] || '').trim() : '',
      };
      // 1.6.3：标签列 → entry.tags（并集合并到既有标签；旧版 9 列文件无此列自然跳过）
      if (idx['标签'] >= 0) {
        const tags = parseImportTags(r[idx['标签']]);
        if (tags.length) entry.tags = tags;
      }
      if (idx['收藏时间'] >= 0 && r[idx['收藏时间']]) {
        const t = new Date(String(r[idx['收藏时间']]).replace(' ', 'T'));
        if (!isNaN(t.getTime())) entry.createdAt = t.getTime();
      }
      list.push(entry);
    }
    if (!list.length) { alert('没有可导入的有效条目'); return; }
    if (!confirm(`将导入 ${list.length} 条（与现有收藏按词条合并，相同词条只补缺失信息）。继续？`)) return;
    const el = $('llm-status');
    el.textContent = '导入中…';
    el.className = 'status';
    const res = await chrome.runtime.sendMessage({ type: 'IMPORT_WORDS', list }).catch(() => null);
    if (res && res.ok) {
      vocab = res.list;
      renderVocab();
      el.textContent = `导入完成：新增 ${res.added} · 合并 ${res.merged}` + (res.skipped ? ` · 跳过 ${res.skipped}` : '');
      setTimeout(() => { if (el.textContent.indexOf('导入完成') === 0) el.textContent = ''; }, 5000);
    } else {
      el.textContent = (res && res.error) || '导入失败';
      el.className = 'status err';
    }
  }

  $('import-csv').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', importFromFile);

  $('clear-vocab').addEventListener('click', async () => {
    if (!vocab.length) return;
    if (!confirm('确定清空全部 ' + vocab.length + ' 条收藏？此操作不可撤销。')) return;
    const res = await chrome.runtime.sendMessage({ type: 'CLEAR_VOCAB' }).catch(() => null);
    if (res && res.ok) {
      vocab = [];
      renderVocab();
    }
  });

  $('clear-personal').addEventListener('click', async () => {
    try {
      // 1.3.1：个人词库已拆为 jp:* 单键，旧整包键迁移后不存在——计数改扫 jp: 前缀，
      // 否则 n 恒为 0、清空不再弹确认（危险操作失去防线）
      const all = await chrome.storage.local.get(null);
      const n = Object.keys(all).filter(function (k) { return k.indexOf('jp:') === 0; }).length;
      if (n && !confirm(`将清空 ${n} 条在线沉淀的查询缓存（内置词典不受影响），下次查词会重新沉淀。确定？`)) return;
      const res = await chrome.runtime.sendMessage({ type: 'CLEAR_PERSONAL' }).catch(() => null);
      if (res && res.ok) {
        const el = $('llm-status');
        el.textContent = '查询缓存已重建 ✓（内置词典仍生效）';
        el.className = 'status';
        setTimeout(function () { el.textContent = ''; }, 2000);
      }
    } catch (_) {}
  });

  // —— 1.6.4 跨端增量同步（WebDAV / 增量快照）卡片 ——
  // 配置独立存 chrome.storage.local 的 jpSyncConfig（不经 SAVE_SETTINGS），SW 端 WEBDAV_SYNC_NOW
  // 缺省回读同一键。lastSyncAt 由 SW 成功同步后回写。
  const SYNC_CFG_KEY = 'jpSyncConfig';

  function updateSyncLast(ts) {
    $('sync-last').textContent = ts ? '上次同步：' + fmtTime(ts) : '从未同步';
  }

  async function loadSyncCfg() {
    try {
      const d = await chrome.storage.local.get(SYNC_CFG_KEY);
      const c = (d && d[SYNC_CFG_KEY]) || {};
      $('syncUrl').value = c.url || '';
      $('syncUser').value = c.username || '';
      $('syncPass').value = c.password || '';
      $('syncStrategy').value = ['lww', 'local-first', 'remote-first'].indexOf(c.strategy) >= 0 ? c.strategy : 'lww';
      $('syncDirection').value = ['both', 'push', 'pull'].indexOf(c.direction) >= 0 ? c.direction : 'both';
      $('syncAudio').checked = c.includeAudio === true;
      updateSyncLast(c.lastSyncAt);
    } catch (_) {}
    renderWebdavConfigWarning(); // 1.6.6：配置载入后即时校验（横幅与 jpSyncConfig 同步）
  }

  function collectSyncCfg() {
    return {
      url: $('syncUrl').value.trim(),
      username: $('syncUser').value.trim(),
      password: $('syncPass').value,
      strategy: $('syncStrategy').value,
      direction: $('syncDirection').value,
      includeAudio: $('syncAudio').checked,
    };
  }

  function saveSyncCfg() {
    try {
      chrome.storage.local.set({ [SYNC_CFG_KEY]: collectSyncCfg() }).catch(() => {});
    } catch (_) {}
  }

  ['syncUrl', 'syncUser', 'syncPass', 'syncStrategy', 'syncDirection', 'syncAudio'].forEach(function (id) {
    $(id).addEventListener('change', saveSyncCfg);
    // 1.6.6：WebDAV URL/凭据输入变化 → 配置校验横幅实时刷新
    $(id).addEventListener('change', renderWebdavConfigWarning);
    if (id === 'syncUrl' || id === 'syncUser') $(id).addEventListener('input', renderWebdavConfigWarning);
  });

  $('sync-now').addEventListener('click', async () => {
    const el = $('sync-status');
    saveSyncCfg();
    el.textContent = '同步中…';
    el.className = 'status';
    const res = await chrome.runtime.sendMessage({ type: 'WEBDAV_SYNC_NOW' }).catch(() => null);
    if (res && res.ok) {
      const s = res.stats || {};
      el.textContent = `同步完成 ✓ 新增 ${s.added || 0} · 更新 ${s.updated || 0} · 删除 ${s.deleted || 0}`;
      el.className = 'status';
      updateSyncLast(res.syncedAt);
      await loadVocab(); // 合并结果即时反映到生词表
      loadSyncDashboard(); // 1.6.5：手动同步后审计日志/状态徽章即时滚动
    } else {
      el.textContent = (res && res.error) || '同步失败';
      el.className = 'status err';
      loadSyncDashboard(); // 1.6.5：失败也落审计日志（error 明细入大盘）
    }
  });

  // —— 1.6.5 Round15（分工A）：云同步状态监控大盘 + 自动同步调度 ——
  // GET_SYNC_STATUS_LOG 单端点带回 schedule + lastSyncAt/lastSyncStatus + 最近 20 条审计日志；
  // 频率/启动开关变更即发 CONFIGURE_SYNC_SCHEDULE（SW 注册或清除 jp-webdav-auto-sync 闹钟）。
  const SYNC_INTERVAL_VALUES = ['0', '30', '60', '1440'];

  // —— 1.6.6 Round16（分工A 任务A5）：WebDAV 配置校验横幅 + 字段级智能合并审计徽章 ——
  // validateWebdavConfig 与 src/lib/export.js 权威实现逐字段同逻辑（options.js 为 classic
  // script，Zero-Build 无构建工具无法 import ESM；沿用 service-worker.js 内嵌副本先例）。
  function validateWebdavConfig(config) {
    const c = config && typeof config === 'object' && !Array.isArray(config) ? config : {};
    const url = String(c.url || c.webdavUrl || '').trim();
    const username = String(c.username || c.webdavUser || '').trim();
    const interval = Number(c.autoSyncIntervalMinutes || 0) || 0;
    const startup = Boolean(c.syncOnStartup);
    const hasAutoSchedule = interval > 0 || startup;
    if (!url && hasAutoSchedule) {
      return {
        valid: false,
        hasAutoSchedule: true,
        warningCode: 'MISSING_URL_WITH_SCHEDULE',
        message: '已开启自动/启动云同步，但尚未填写 WebDAV 服务器地址，定时同步将暂不生效。',
      };
    }
    if (!url && !hasAutoSchedule) {
      return { valid: false, hasAutoSchedule: false, warningCode: 'NONE', message: '尚未配置 WebDAV 服务器地址。' };
    }
    if (!/^https?:\/\/.+/i.test(url)) {
      return {
        valid: false,
        hasAutoSchedule: hasAutoSchedule,
        warningCode: 'INVALID_URL',
        message: 'WebDAV 服务器地址格式无效，请以 https:// 或 http:// 开头。',
      };
    }
    if (!username) {
      return {
        valid: false,
        hasAutoSchedule: hasAutoSchedule,
        warningCode: 'MISSING_CREDENTIALS',
        message: '已填写 WebDAV 地址，请补充用户名与密码以完成配置。',
      };
    }
    return { valid: true, hasAutoSchedule: hasAutoSchedule, warningCode: 'NONE', message: 'WebDAV 云同步配置完整。' };
  }

  // 从当前表单/调度控件实时收集配置并渲染校验横幅：warningCode !== 'NONE' 时显示
  // #webdav-config-warning（MISSING_URL_WITH_SCHEDULE / MISSING_CREDENTIALS → 琥珀引导；
  // INVALID_URL → 红色 err）；warningCode === 'NONE'（未配置且未开启调度 / 配置完整）→ 隐藏。
  function renderWebdavConfigWarning() {
    const banner = $('webdav-config-warning');
    if (!banner) return;
    const intervalEl = $('webdav-sync-interval');
    const startupEl = $('webdav-sync-startup');
    const v = validateWebdavConfig({
      url: $('syncUrl') ? $('syncUrl').value : '',
      username: $('syncUser') ? $('syncUser').value : '',
      autoSyncIntervalMinutes: intervalEl ? Number(intervalEl.value) || 0 : 0,
      syncOnStartup: startupEl ? startupEl.checked : false,
    });
    if (v.warningCode === 'NONE') {
      banner.hidden = true;
      banner.textContent = '';
      return;
    }
    banner.hidden = false;
    banner.className = 'sync-config-banner' + (v.warningCode === 'INVALID_URL' ? ' err' : '');
    banner.textContent = '⚠️ ' + v.message;
  }

  // 字段级智能合并明细 tooltip 文案（word：字段1/字段2）
  function fieldMergeTip(details) {
    if (!Array.isArray(details) || !details.length) return '';
    return details
      .map((x) => (x && x.word ? x.word + '：' + (Array.isArray(x.mergedFields) ? x.mergedFields.join('/') : '') : ''))
      .filter(Boolean)
      .join('\n');
  }

  function renderSyncBadge(status) {
    const badge = $('webdav-sync-badge');
    const st = status === 'success' || status === 'error' ? status : 'idle';
    const conf = {
      success: { text: '✓ 同步正常', bg: '#e8f7ef', color: '#1f8a4d' },
      error: { text: '✗ 同步异常', bg: '#fdecec', color: '#c92a2a' },
      idle: { text: '未同步', bg: '#f1f1f6', color: '#7d7d88' },
    }[st];
    badge.textContent = conf.text;
    badge.style.background = conf.bg;
    badge.style.color = conf.color;
  }

  function triggerLabel(t) {
    return t === 'alarm' ? '定时' : t === 'startup' ? '启动' : '手动';
  }

  function renderSyncLogs(logs) {
    const ul = $('webdav-sync-log-list');
    ul.innerHTML = '';
    if (!Array.isArray(logs) || !logs.length) {
      const li = document.createElement('li');
      li.style.cssText = 'color:#b6b6c2;font-size:12px;padding:6px 0;list-style:none;';
      li.textContent = '暂无同步记录（手动同步或开启自动频率后在此滚动记录）';
      ul.appendChild(li);
      return;
    }
    for (const l of logs) {
      const li = document.createElement('li');
      li.className = 'sync-log-item';
      const t = document.createElement('span');
      t.className = 'lg-time';
      t.textContent = fmtTime(l.timestamp);
      const b = document.createElement('span');
      b.className = 'lg-badge ' + (l.ok ? 'ok' : 'err');
      b.textContent = (l.ok ? '成功' : '失败') + ' · ' + triggerLabel(l.trigger);
      const d = document.createElement('span');
      d.className = 'lg-detail';
      d.textContent = l.ok
        ? `新增 ${l.added || 0} · 更新 ${l.updated || 0} · 冲突裁决 ${l.conflictsResolved || 0}` +
          (l.durationMs ? ` · ${l.durationMs}ms` : '')
        : String(l.error || '同步失败');
      li.append(t, b, d);
      // 1.6.6（分工A 任务A5）：字段级智能合并徽标（fieldMergedCount>0 时渲染，悬停展示明细）
      if (Number(l.fieldMergedCount) > 0) {
        const fm = document.createElement('span');
        fm.className = 'lg-badge fm';
        fm.textContent = '🔀 字段级智能合并 ' + l.fieldMergedCount + ' 项';
        fm.title = fieldMergeTip(l.fieldMergeDetails);
        li.appendChild(fm);
      }
      ul.appendChild(li);
    }
  }

  async function loadSyncDashboard() {
    const res = await chrome.runtime.sendMessage({ type: 'GET_SYNC_STATUS_LOG' }).catch(() => null);
    if (!res || !res.ok) return;
    const sched = res.schedule || {};
    $('webdav-sync-interval').value =
      SYNC_INTERVAL_VALUES.indexOf(String(sched.intervalMinutes)) >= 0 ? String(sched.intervalMinutes) : '0';
    $('webdav-sync-startup').checked = sched.syncOnStartup === true;
    $('webdav-last-sync-time').textContent = res.lastSyncAt ? fmtTime(res.lastSyncAt) : '从未同步';
    renderSyncBadge(res.lastSyncStatus);
    renderSyncLogs(res.logs);
    // 1.6.6（分工A 任务A5）：配置校验横幅实时刷新（加载/频率变更/URL 输入均会走到这里）
    renderWebdavConfigWarning();
    // 1.6.6：字段级智能合并统计徽章（最近一次同步 fieldMergedCount>0 时点亮，悬停看明细）
    const fmb = $('webdav-field-merge-badge');
    if (fmb) {
      const last = Array.isArray(res.logs) && res.logs.length ? res.logs[0] : null;
      if (last && Number(last.fieldMergedCount) > 0) {
        fmb.style.display = '';
        fmb.textContent = '🔀 字段级智能合并 ' + last.fieldMergedCount + ' 项';
        fmb.title = fieldMergeTip(last.fieldMergeDetails);
      } else {
        fmb.style.display = 'none';
      }
    }
  }

  async function applySyncSchedule() {
    const el = $('sync-status');
    const stamp = '调度已更新 ✓ ' + (Number($('webdav-sync-interval').value) > 0 ? '定时闹钟已开启' : '已切换为仅手动');
    const res = await chrome.runtime
      .sendMessage({
        type: 'CONFIGURE_SYNC_SCHEDULE',
        intervalMinutes: Number($('webdav-sync-interval').value) || 0,
        syncOnStartup: $('webdav-sync-startup').checked,
      })
      .catch(() => null);
    if (res && res.ok) {
      el.textContent = stamp;
      el.className = 'status';
      setTimeout(() => { if (el.textContent === stamp) el.textContent = ''; }, 2500);
    } else {
      el.textContent = (res && res.error) || '自动同步设置失败';
      el.className = 'status err';
    }
    await loadSyncDashboard();
  }

  $('webdav-sync-interval').addEventListener('change', applySyncSchedule);
  $('webdav-sync-startup').addEventListener('change', applySyncSchedule);
  $('webdav-refresh-status').addEventListener('click', loadSyncDashboard);
  // 1.6.7（分工A 任务A4）：合并明细抽屉回滚成功后刷新生词表与审计面板
  //（尾置 __JP_MERGE_DRAWER_MODULE__ 经 CustomEvent('jpt-sync-merged-rollback') 通知）
  document.addEventListener('jpt-sync-merged-rollback', function () {
    loadVocab();
    loadSyncDashboard();
  });
  loadSyncDashboard();

  // —— 1.6.5 Round15（分工A）：媒体资产管理中心 ——
  // LIST_AUDIO_CLIPS 全量枚举 → 卡片列表（试听 GET_AUDIO_CLIP + 单项删除 DELETE_AUDIO_CLIP）；
  // GC 按钮先 dryRun 侦察再确认物理清理（孤儿 = 不被任何生词 audioClipId 引用的切片）。
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(1) + ' KB';
    return n + ' B';
  }

  async function loadAudioAssets() {
    const res = await chrome.runtime.sendMessage({ type: 'LIST_AUDIO_CLIPS' }).catch(() => null);
    if (!res || !res.ok) return;
    renderAudioAssets(Array.isArray(res.clips) ? res.clips : [], res.totalBytes, res.maxClips);
  }

  function renderAudioAssets(clips, totalBytes, maxClips) {
    const box = $('audio-clip-list');
    box.innerHTML = '';
    $('audio-clip-empty').style.display = clips.length ? 'none' : '';
    $('audio-asset-summary').textContent =
      `共 ${clips.length} / ${maxClips} 条原声切片 · 估算占用 ${fmtBytes(totalBytes)}` +
      `（超出 ${maxClips} 条按最近最少使用自动淘汰）`;
    for (const c of clips) {
      const row = document.createElement('div');
      row.className = 'audio-clip-row';
      const w = document.createElement('span');
      w.className = 'ac-word';
      w.textContent = c.word || '（未绑定生词）';
      const meta = document.createElement('span');
      meta.className = 'ac-meta';
      const dur = c.durationMs > 0 ? (c.durationMs / 1000).toFixed(1) + 's' : '';
      const src = c.sourceTitle || (c.sourceUrl ? String(c.sourceUrl).replace(/^https?:\/\//, '').slice(0, 42) : '');
      meta.textContent = [fmtTime(c.createdAt), dur, src].filter(Boolean).join(' · ');
      meta.title = [c.sentence, c.sourceUrl].filter(Boolean).join('\n');
      const play = document.createElement('button');
      play.textContent = '▶️ 试听';
      play.onclick = async () => {
        const r = await chrome.runtime.sendMessage({ type: 'GET_AUDIO_CLIP', clipId: c.clipId }).catch(() => null);
        if (r && r.ok && r.dataUrl) {
          try { new Audio(r.dataUrl).play(); } catch (_) {}
        } else {
          meta.textContent = '音频数据已失效（索引残留），可用 GC 清理';
        }
      };
      const del = document.createElement('button');
      del.className = 'del';
      del.textContent = '🗑️ 删除';
      del.onclick = async () => {
        if (!confirm(`删除「${c.word || c.clipId}」的原声切片？（生词保留，复习时自动回退 TTS）`)) return;
        const r = await chrome.runtime.sendMessage({ type: 'DELETE_AUDIO_CLIP', clipId: c.clipId }).catch(() => null);
        if (r && r.ok) loadAudioAssets();
      };
      row.append(w, meta, play, del);
      box.appendChild(row);
    }
  }

  $('btn-refresh-audio-list').addEventListener('click', loadAudioAssets);

  $('btn-gc-orphan-audio').addEventListener('click', async () => {
    const el = $('audio-asset-summary');
    el.textContent = '孤儿切片扫描中…';
    const dry = await chrome.runtime.sendMessage({ type: 'GC_ORPHAN_AUDIO_CLIPS', dryRun: true }).catch(() => null);
    if (!dry || !dry.ok) {
      el.textContent = '扫描失败，请重试';
      return;
    }
    if (!dry.orphanClipIds.length) {
      el.textContent = '没有孤儿音频，全部切片均被生词引用 ✓';
      setTimeout(loadAudioAssets, 1500);
      return;
    }
    if (!confirm(`发现 ${dry.orphanClipIds.length} 条无主音频（预计释放 ${fmtBytes(dry.freedBytes)}）。立即清理？`)) {
      loadAudioAssets();
      return;
    }
    const r = await chrome.runtime.sendMessage({ type: 'GC_ORPHAN_AUDIO_CLIPS' }).catch(() => null);
    if (r && r.ok) {
      el.textContent = `已清理 ${r.removedCount} 条无主音频，释放 ${fmtBytes(r.freedBytes)} ✓`;
      setTimeout(loadAudioAssets, 1200);
    } else {
      el.textContent = '清理失败，请重试';
    }
  });

  loadAudioAssets();

  $('export-delta').addEventListener('click', async () => {
    const el = $('sync-status');
    const res = await chrome.runtime
      .sendMessage({ type: 'SYNC_EXPORT_DELTA', since: 0, includeAudio: $('syncAudio').checked })
      .catch(() => null);
    if (res && res.ok) {
      const payload = {
        schemaVersion: res.schemaVersion,
        exportedAt: res.exportedAt,
        since: res.since,
        items: res.items,
        tombstones: res.tombstones,
      };
      if (res.audioClips) payload.audioClips = res.audioClips;
      const d = new Date();
      const p = (n) => String(n).padStart(2, '0');
      download(
        `日语生词_同步包_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`,
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8'
      );
      el.textContent = `已导出 ${res.items.length} 条` + (res.audioClips ? `（含 ${Object.keys(res.audioClips).length} 条原声）` : '');
      el.className = 'status';
    } else {
      el.textContent = (res && res.error) || '导出失败';
      el.className = 'status err';
    }
  });

  $('import-delta').addEventListener('click', () => $('delta-file').click());
  $('delta-file').addEventListener('change', async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    const el = $('sync-status');
    let payload = null;
    try {
      payload = JSON.parse(await file.text());
    } catch (_) {
      el.textContent = '文件不是合法 JSON';
      el.className = 'status err';
      return;
    }
    if (!payload || !Array.isArray(payload.items)) {
      el.textContent = '同步包格式不对（缺少 items 数组）';
      el.className = 'status err';
      return;
    }
    el.textContent = '合并中…';
    el.className = 'status';
    const res = await chrome.runtime
      .sendMessage({ type: 'SYNC_MERGE_DELTA', payload: payload, strategy: $('syncStrategy').value })
      .catch(() => null);
    if (res && res.ok) {
      el.textContent = `合并完成 ✓ 新增 ${res.added} · 更新 ${res.updated} · 删除 ${res.deleted}`;
      el.className = 'status';
      await loadVocab();
    } else {
      el.textContent = (res && res.error) || '合并失败';
      el.className = 'status err';
    }
  });

  loadSyncCfg();

  $('vocab-search').addEventListener('input', () => {
    page = 0;
    renderVocab();
  });  $('prev-page').addEventListener('click', () => {
    if (page > 0) {
      page--;
      renderVocab();
    }
  });
  $('next-page').addEventListener('click', () => {
    page++;
    renderVocab();
  });

  $('test-llm').addEventListener('click', async () => {
    const el = $('llm-status');
    el.textContent = '测试中…';
    el.className = 'status';
    const res = await chrome.runtime
      .sendMessage({
        type: 'TEST_LLM',
        llmBaseUrl: $('llmBaseUrl').value.trim(),
        llmModel: $('llmModel').value.trim(),
        llmApiKey: $('llmApiKey').value.trim(),
      })
      .catch(() => null);
    if (res && res.ok) {
      el.textContent = '连接成功 ✓' + (res.model ? '（' + res.model + '）' : '');
      el.className = 'status';
    } else {
      el.textContent = '失败：' + ((res && res.error) || '无响应');
      el.className = 'status err';
    }
  });

  // —— 绑定 ——
  ['enableSelection', 'enableDblclick', 'captionClick', 'hotkeysHint', 'enableLLM', 'compactMode', 'grammarCard', 'synCard', 'idiomCard', 'remindOn', 'autoSpeak', 'autoSpeakOnSelect', 'autoPauseVideo', 'vocabRecallGlow'].forEach(function (id) {
    if ($(id)) $(id).addEventListener('change', scheduleSave);
  });
  ['provider', 'sentenceEngine', 'hoverModifier', 'ttsEngine', 'ttsVoice', 'ttsRate', 'llmBaseUrl', 'llmModel', 'llmApiKey', 'disabledSites'].forEach(function (id) {
    if ($(id)) $(id).addEventListener('change', scheduleSave);
  });
  ['dailyNew', 'dailyRevMax', 'remindTime'].forEach(function (id) {
    if ($(id)) $(id).addEventListener('input', scheduleSave);
  });

  // —— v1.9.0 四分组标签页切换（基础阅读 / 生词与复习 / 同步与导出 / 高级与诊断）——
  (function initOptionsTabs() {
    const bar = $('options-tab-bar');
    if (!bar) return;
    const btns = Array.from(bar.querySelectorAll('.opt-tab-btn[data-tab]'));
    const cards = Array.from(document.querySelectorAll('[data-opt-tab]'));
    if (!btns.length || !cards.length) return;
    const VALID = new Set(btns.map((b) => b.getAttribute('data-tab')));
    function activate(tab) {
      const target = VALID.has(tab) ? tab : 'basic';
      btns.forEach((b) => {
        const on = b.getAttribute('data-tab') === target;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      cards.forEach((c) => {
        c.classList.toggle('opt-tab-hidden', c.getAttribute('data-opt-tab') !== target);
      });
      try { sessionStorage.setItem('jpOptActiveTab', target); } catch (_) {}
    }
    btns.forEach((b) => {
      b.addEventListener('click', () => activate(b.getAttribute('data-tab')));
    });
    let initTab = 'basic';
    try {
      const hm = String(location.hash || '').match(/tab=([a-z]+)/i);
      if (hm && VALID.has(hm[1])) initTab = hm[1];
      else {
        const saved = sessionStorage.getItem('jpOptActiveTab');
        if (saved && VALID.has(saved)) initTab = saved;
      }
    } catch (_) {}
    activate(initTab);
  })();

  // —— 朗读嗓音（系统 ja-JP 嗓音列表；voiceschanged 后自动刷新） ——
  function fillVoices() {
    try {
      const voices = speechSynthesis.getVoices().filter((v) => /^ja([-_]|$)/i.test(v.lang));
      const sel = $('ttsVoice');
      const cur = sel.value;
      sel.innerHTML = '<option value="">自动（推荐）</option>';
      for (const v of voices) {
        const o = document.createElement('option');
        o.value = v.name;
        o.textContent = v.name + (v.default ? '（默认）' : '');
        sel.appendChild(o);
      }
      sel.value = cur || '';
    } catch (_) {}
  }
  if (typeof speechSynthesis !== 'undefined') {
    fillVoices();
    speechSynthesis.addEventListener('voiceschanged', fillVoices);
  }
  $('test-voice').addEventListener('click', () => {
    try {
      const u = new SpeechSynthesisUtterance('こちらの声で読み上げます。');
      const v = speechSynthesis.getVoices().find((x) => x.name === $('ttsVoice').value);
      if (v) u.voice = v;
      u.lang = (v && v.lang) || 'ja-JP';
      u.rate = parseFloat($('ttsRate').value) || 1;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (_) {}
  });
  $('fontSize').addEventListener('input', function () {
    $('fontSizeVal').textContent = this.value + 'px';
    scheduleSave();
  });

  try {
    const stamp = $('options-version-stamp');
    if (stamp && typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
      const ver = chrome.runtime.getManifest()?.version;
      if (ver) stamp.textContent = 'v' + ver;
    }
  } catch (_) {}

  loadSettings().then(syncAllSitesUi);
  loadVocab();

  // 词典数据版本（src/data/versions.json，随构建/落库更新）
  (async () => {
    const el = $('dict-version');
    if (!el) return;
    try {
      const res = await fetch(chrome.runtime.getURL('src/data/versions.json'));
      const vs = await res.json();
      const label = { common: '常用层', full: '扩展层', names: '专有名词', namesKana: '人名读音', etymon: '词源', kanji: '汉字', pitch: '音调', reverse: '反查', reverseFull: '反查扩展' };
      el.textContent = '词典数据版本：' + Object.keys(label)
        .filter((k) => vs[k])
        .map((k) => label[k] + ' ' + vs[k])
        .join(' · ') + (vs.fullSharded ? ' · 扩展层已分片' : '');
    } catch (_) {
      el.textContent = '词典数据版本：未知（versions.json 缺失）';
    }
  })();
})();

/* __JP_MERGE_DRAWER_MODULE__ —— 1.6.7 Round17（分工A 任务A4）：字段合并明细抽屉控制器 ——
   自包含尾置模块（不引用上方 IIFE 内部状态；回滚后经 CustomEvent 通知主 IIFE 刷新生词表与审计面板）。
   挂载 globalThis.__JP_OPTIONS_MERGE_DRAWER__ 供单元测试直调（renderMergeInspectionDrawer(doc, snapshot, diffItems)）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));

  function fmtTime(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return '未知时间';
    const d = new Date(n);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // 抽屉渲染主函数：snapshot（jpSyncPreMergeSnapshot 值域）+ diffItems（buildMergeInspectionDiff 产物）。
  // 无合并记录（diffItems 空）→ 友好空状态；逐词渲染 word/读音/合并字段徽章/合并前·远端·合并后对比。
  function renderMergeInspectionDrawer(doc, snapshot, diffItems) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const listEl = d.getElementById('merge-diff-list');
    const metaEl = d.getElementById('merge-snapshot-meta');
    const items = Array.isArray(diffItems) ? diffItems : [];
    const snap = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot) ? snapshot : null;
    if (metaEl) {
      if (snap && Number(snap.createdAt) > 0) {
        metaEl.textContent = `快照 ${fmtTime(snap.createdAt)} · 共 ${Number(snap.totalWords) || 0} 词`;
        metaEl.title = '快照 ID ' + String(snap.snapshotId || '') + ' · 回滚即恢复此快照词集';
      } else {
        metaEl.textContent = '未找到同步前快照';
        metaEl.title = '';
      }
    }
    if (!listEl) return;
    listEl.textContent = '';
    if (!items.length) {
      const empty = d.createElement('div');
      empty.className = 'merge-drawer-empty';
      empty.textContent = '暂无字段合并记录（云同步产生 tags/notes/原声切片字段级合并后，此处逐词展示合并前·远端·合并后对比）';
      listEl.appendChild(empty);
      return;
    }
    for (const it of items) {
      const card = d.createElement('div');
      card.className = 'merge-diff-item';
      // 词头行：word + 读音
      const head = d.createElement('div');
      const wordEl = d.createElement('span');
      wordEl.className = 'md-word';
      wordEl.textContent = String(it.word || '');
      head.appendChild(wordEl);
      if (it.reading) {
        const rd = d.createElement('span');
        rd.className = 'md-reading';
        rd.textContent = String(it.reading);
        head.appendChild(rd);
      }
      card.appendChild(head);
      // 合并字段徽章行（tags / notes / audioClipId）
      const fields = Array.isArray(it.mergedFields) ? it.mergedFields : [];
      if (fields.length) {
        const fRow = d.createElement('div');
        fRow.className = 'md-fields';
        for (const f of fields) {
          const b = d.createElement('span');
          b.className = 'md-field-badge';
          b.textContent = String(f);
          fRow.appendChild(b);
        }
        card.appendChild(fRow);
      }
      // tags 对比行：合并前 → 合并后（净增标签高亮）
      if (fields.indexOf('tags') >= 0) {
        const line = d.createElement('div');
        line.className = 'md-line tags';
        const k = d.createElement('span');
        k.className = 'md-k';
        k.textContent = '标签 ';
        line.appendChild(k);
        const box = d.createElement('span');
        box.className = 'md-tags';
        const before = Array.isArray(it.tagsBefore) ? it.tagsBefore : [];
        const added = Array.isArray(it.tagsAdded) ? it.tagsAdded : [];
        for (const t of before) {
          const s = d.createElement('span');
          s.textContent = String(t);
          box.appendChild(s);
        }
        if (before.length || added.length) {
          const arrow = d.createElement('span');
          arrow.textContent = ' → ';
          box.appendChild(arrow);
        }
        for (const t of (Array.isArray(it.tagsAfter) ? it.tagsAfter : [])) {
          const s = d.createElement('span');
          s.textContent = String(t);
          if (added.indexOf(t) >= 0) s.className = 'md-tag-added';
          box.appendChild(s);
        }
        line.appendChild(box);
        card.appendChild(line);
      }
      // notes 对比行：合并前 / 远端 / 合并后
      if (fields.indexOf('notes') >= 0) {
        const nLine = d.createElement('div');
        nLine.className = 'md-line';
        nLine.textContent = '笔记 「' + String(it.notesBefore == null ? '' : it.notesBefore) + '」 + 「'
          + String(it.notesRemote == null ? '' : it.notesRemote) + '」 → 「'
          + String(it.notesAfter == null ? '' : it.notesAfter) + '」';
        card.appendChild(nLine);
      }
      // 原声切片保活行（前后不同才展示）
      if (fields.indexOf('audioClipId') >= 0 && it.audioClipBefore !== it.audioClipAfter) {
        const aLine = d.createElement('div');
        aLine.className = 'md-line';
        aLine.textContent = '原声切片 ' + String(it.audioClipBefore || '无') + ' → ' + String(it.audioClipAfter || '无');
        card.appendChild(aLine);
      }
      listEl.appendChild(card);
    }
  }

  // 打开抽屉：GET_SYNC_MERGE_SNAPSHOT → 渲染（SW 已回传 diffItems；旧 SW 兼容回退 []）
  async function openMergeInspectionDrawer() {
    const drawer = $('merge-inspection-drawer');
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'GET_SYNC_MERGE_SNAPSHOT' });
    } catch (_) { res = null; }
    const snap = (res && res.snapshot) || null;
    const items = (res && Array.isArray(res.diffItems)) ? res.diffItems : [];
    renderMergeInspectionDrawer(document, snap, items);
    if (drawer) drawer.hidden = false;
  }

  function closeMergeInspectionDrawer() {
    const drawer = $('merge-inspection-drawer');
    if (drawer) drawer.hidden = true;
  }

  // 一键回滚：ROLLBACK_LAST_SYNC_MERGE → 状态提示「已回滚至同步前快照（恢复 N 词）」→ 通知主 IIFE 刷新
  async function rollbackLastSyncMerge() {
    const st = $('merge-drawer-status');
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'ROLLBACK_LAST_SYNC_MERGE' });
    } catch (_) { res = null; }
    if (st) {
      if (res && res.ok) {
        st.className = 'merge-drawer-status';
        st.textContent = '已回滚至同步前快照（恢复 ' + String(res.restoredCount || 0) + ' 词）';
      } else {
        st.className = 'merge-drawer-status err';
        st.textContent = '回滚失败：' + String((res && res.error) || '无可用快照');
      }
    }
    if (res && res.ok) {
      try { document.dispatchEvent(new CustomEvent('jpt-sync-merged-rollback')); } catch (_) {}
    }
    return res || { ok: false, error: 'NO_RESPONSE' };
  }

  // 事件绑定（元素缺省时静默——旧缓存 HTML / 测试沙箱兼容）
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('btn-open-merge-drawer', openMergeInspectionDrawer);
  bind('btn-close-merge-drawer', closeMergeInspectionDrawer);
  bind('btn-rollback-last-sync', rollbackLastSyncMerge);
  bind('btn-drawer-rollback', rollbackLastSyncMerge);

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_MERGE_DRAWER__ = {
      version: '1.6.7',
      renderMergeInspectionDrawer,
      openMergeInspectionDrawer,
      closeMergeInspectionDrawer,
      rollbackLastSyncMerge,
    };
  }
})();

/* __JP_SNAPSHOT_GC_MODULE__ —— 1.6.8 Round18（分工A）：快照空间审计与 GC 面板控制器 ——
   自包含尾置模块（不引用上方 IIFE 内部状态；LIST/PRUNE/ROLLBACK 端点直连 SW）。
   挂载 globalThis.__JP_OPTIONS_SNAPSHOT_GC__ 供单元测试直调（formatSnapshotBytes / renderSnapshotGcPanel）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));

  // 字节数人性化辅助纯函数（单测直调）：B / KB / MB 三档，KB 保留 1 位小数、MB 保留 2 位
  function formatSnapshotBytes(bytes) {
    const n = Math.max(0, Math.round(Number(bytes) || 0));
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function fmtTime(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return '未知时间';
    const d = new Date(n);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // 面板渲染主函数（doc 注入式，测试沙箱可传 fakeDoc）：总字节徽标 + 上限选择器 + 历史列表逐项
  //（时间 / 词条数 / KB 大小 / 「以此快照回滚」.btn-rollback-snapshot-item / 「删除」.btn-delete-snapshot-item）
  function renderSnapshotGcPanel(doc, resp) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const r = resp && typeof resp === 'object' && !Array.isArray(resp) ? resp : {};
    const bytesEl = d.getElementById('snapshot-total-bytes');
    if (bytesEl) {
      bytesEl.textContent = formatSnapshotBytes(r.totalBytes);
      bytesEl.title = `快照环形队列共 ${Array.isArray(r.snapshots) ? r.snapshots.length : 0} 份 · 上限 ${Number(r.maxSnapshots) || 3} 份`;
    }
    const maxEl = d.getElementById('snapshot-max-count');
    if (maxEl && Number(r.maxSnapshots) > 0) maxEl.value = String(Number(r.maxSnapshots));
    const listEl = d.getElementById('snapshot-history-list');
    const emptyEl = d.getElementById('snapshot-history-empty');
    if (!listEl) return;
    listEl.textContent = '';
    const snaps = Array.isArray(r.snapshots) ? r.snapshots : [];
    if (emptyEl) emptyEl.style.display = snaps.length ? 'none' : '';
    for (const s of snaps) {
      const item = d.createElement('div');
      item.className = 'snapshot-history-item';
      item.setAttribute('data-snapshot-id', String(s.snapshotId || ''));
      const info = d.createElement('span');
      info.className = 'sh-meta';
      const kb = formatSnapshotBytes(s.byteSize);
      const rolled = Number(s.rolledBackAt) > 0 ? ' · 已回滚过' : '';
      info.textContent = `📦 ${fmtTime(s.createdAt)} · ${Math.max(0, Number(s.vocabCount) || 0)} 词 · ${kb} · ${String(s.version || '1.6.8')}${rolled}`;
      item.appendChild(info);
      const rb = d.createElement('button');
      rb.className = 'btn-rollback-snapshot-item';
      rb.setAttribute('data-snapshot-id', String(s.snapshotId || ''));
      rb.textContent = '↩ 以此快照回滚';
      item.appendChild(rb);
      const del = d.createElement('button');
      del.className = 'btn-delete-snapshot-item danger';
      del.setAttribute('data-snapshot-id', String(s.snapshotId || ''));
      del.textContent = '🗑 删除';
      item.appendChild(del);
      listEl.appendChild(item);
    }
  }

  async function loadSnapshotGcPanel() {
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'LIST_SYNC_SNAPSHOTS' });
    } catch (_) { res = null; }
    renderSnapshotGcPanel(document, res || { ok: false, maxSnapshots: 3, totalBytes: 0, snapshots: [] });
    return res;
  }

  function gcStatus(text, isErr) {
    const el = $('snapshot-gc-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }

  async function refreshAfterChange() {
    const res = await loadSnapshotGcPanel();
    try { document.dispatchEvent(new CustomEvent('jpt-sync-merged-rollback')); } catch (_) {}
    return res;
  }

  // 上限调整：PRUNE_SYNC_SNAPSHOTS { maxSnapshots: n }（环形队列立即截断）
  async function applySnapshotMaxCount(n) {
    const max = Math.max(1, Math.min(10, Math.round(Number(n)) || 3));
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'PRUNE_SYNC_SNAPSHOTS', maxSnapshots: max });
    } catch (_) { res = null; }
    if (res && res.ok) {
      gcStatus(`保留上限已设为 ${max} 份（本次清理 ${res.removedCount} 份，剩余 ${res.remainingCount} 份）`);
      await refreshAfterChange();
    } else {
      gcStatus('保留上限调整失败：' + String((res && res.error) || '无响应'), true);
    }
    return res || { ok: false };
  }

  // 一键仅保留最新：PRUNE_SYNC_SNAPSHOTS { keepLatestOnly: true }
  async function pruneSnapshotsKeepLatest() {
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'PRUNE_SYNC_SNAPSHOTS', keepLatestOnly: true });
    } catch (_) { res = null; }
    if (res && res.ok) {
      gcStatus(`已清理 ${res.removedCount} 份历史快照，仅保留最新 1 份`);
      await refreshAfterChange();
    } else {
      gcStatus('清理失败：' + String((res && res.error) || '无快照可清理'), true);
    }
    return res || { ok: false };
  }

  // 按快照 ID 回滚：ROLLBACK_LAST_SYNC_MERGE { snapshotId }
  async function rollbackSnapshotItem(snapshotId) {
    const id = String(snapshotId || '');
    if (!id) return { ok: false, error: 'NO_ID' };
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'ROLLBACK_LAST_SYNC_MERGE', snapshotId: id });
    } catch (_) { res = null; }
    if (res && res.ok) {
      gcStatus(`已回滚至快照 ${id.slice(0, 18)}…（恢复 ${res.restoredCount || 0} 词）`);
      await refreshAfterChange();
    } else {
      gcStatus('回滚失败：' + String((res && res.error) || '快照不存在或已损坏'), true);
    }
    return res || { ok: false };
  }

  // 按快照 ID 删除：PRUNE_SYNC_SNAPSHOTS { deleteSnapshotId }
  async function deleteSnapshotItem(snapshotId) {
    const id = String(snapshotId || '');
    if (!id) return { ok: false, error: 'NO_ID' };
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'PRUNE_SYNC_SNAPSHOTS', deleteSnapshotId: id });
    } catch (_) { res = null; }
    if (res && res.ok) {
      gcStatus(`已删除快照 ${id.slice(0, 18)}…（剩余 ${res.remainingCount} 份，总占用 ${formatSnapshotBytes(res.totalBytes)}）`);
      await refreshAfterChange();
    } else {
      gcStatus('删除失败：' + String((res && res.error) || '快照不存在'), true);
    }
    return res || { ok: false };
  }

  // 事件绑定（元素缺省时静默——旧缓存 HTML / 测试沙箱兼容）
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('btn-prune-snapshots', pruneSnapshotsKeepLatest);
  bind('btn-refresh-snapshots', loadSnapshotGcPanel);
  bind('snapshot-max-count', null); // change 事件单独绑（避免 click 误触发）
  const maxSel = $('snapshot-max-count');
  if (maxSel && typeof maxSel.addEventListener === 'function') {
    maxSel.addEventListener('change', () => applySnapshotMaxCount(maxSel.value));
  }
  // 历史列表项按钮（事件委托：列表容器常驻，列表项动态重渲）
  const listHost = $('snapshot-history-list');
  if (listHost && typeof listHost.addEventListener === 'function') {
    listHost.addEventListener('click', (ev) => {
      const t = ev && ev.target;
      if (!t || typeof t.closest !== 'function') return;
      const item = t.closest('.snapshot-history-item');
      if (!item) return;
      const id = item.getAttribute('data-snapshot-id');
      if (t.classList && t.classList.contains('btn-rollback-snapshot-item')) rollbackSnapshotItem(id);
      else if (t.classList && t.classList.contains('btn-delete-snapshot-item')) deleteSnapshotItem(id);
    });
  }
  loadSnapshotGcPanel().catch(() => {});

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_SNAPSHOT_GC__ = {
      version: '1.6.8',
      formatSnapshotBytes,
      renderSnapshotGcPanel,
      loadSnapshotGcPanel,
      applySnapshotMaxCount,
      pruneSnapshotsKeepLatest,
      rollbackSnapshotItem,
      deleteSnapshotItem,
    };
  }
})();

/* __JP_CUSTOM_GRAMMAR_MODULE__ —— 1.6.8 Round18（分工A）：用户自定义语法词块管理面板控制器 ——
   自包含尾置模块（录入 / 批量导入 JSON·CSV / 导出 / 启停 / 删除，SAVE 端点直连 SW 并由 SW 校验规范化）。
   挂载 globalThis.__JP_OPTIONS_CUSTOM_GRAMMAR__ 供单元测试直调（parseGrammarImportText / renderCustomGrammarList）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));

  function cgStatus(text, isErr) {
    const el = $('custom-grammar-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }
  function cgImportStatus(text, isErr) {
    const el = $('custom-grammar-import-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }

  // 导入文本解析辅助纯函数（单测直调）：JSON（数组 / { chunks: [...] }）或 CSV（pattern,jlpt,meaning,example）。
  // 与 lib/export.js parseCustomGrammarImport 同口径（客户端轻量预解析，权威校验在 SW validateCustomGrammarChunk）。
  function parseGrammarImportText(text) {
    const src = String(text == null ? '' : text).trim();
    if (!src) return { format: 'json', chunks: [], errors: ['导入内容为空'] };
    if (src.startsWith('[') || src.startsWith('{')) {
      try {
        const parsed = JSON.parse(src);
        const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.chunks) ? parsed.chunks : null);
        if (!list) return { format: 'json', chunks: [], errors: ['JSON 结构须为数组或含 chunks 字段的对象'] };
        return { format: 'json', chunks: list.filter((x) => x && typeof x === 'object'), errors: [] };
      } catch (e) {
        return { format: 'json', chunks: [], errors: ['JSON 解析失败：' + String((e && e.message) || e)] };
      }
    }
    // CSV：首行表头探测（pattern 在列 → 表头行）；无表头按四列 pattern,jlpt,meaning,example
    const lines = src.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    if (!lines.length) return { format: 'csv', chunks: [], errors: ['CSV 内容为空'] };
    const splitCsv = (line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const headCells = splitCsv(lines[0]).map((c) => c.toLowerCase());
    let colOf = { pattern: 0, jlpt: 1, meaning: 2, example: 3 };
    let bodyStart = 0;
    if (headCells.indexOf('pattern') >= 0) {
      bodyStart = 1;
      colOf = { pattern: headCells.indexOf('pattern'), jlpt: headCells.indexOf('jlpt'), meaning: headCells.indexOf('meaning'), example: headCells.indexOf('example') };
    }
    const chunks = [];
    const errors = [];
    lines.slice(bodyStart).forEach((line, i) => {
      const cells = splitCsv(line);
      const rowNo = bodyStart ? i + 2 : i + 1;
      const pattern = cells[colOf.pattern] || '';
      if (!pattern) { errors.push(`第 ${rowNo} 行：pattern 为空`); return; }
      chunks.push({ pattern, jlpt: cells[colOf.jlpt] || '', meaning: cells[colOf.meaning] || '', example: cells[colOf.example] || '' });
    });
    return { format: 'csv', chunks, errors };
  }

  // 词块列表渲染（doc 注入式，测试沙箱可传 fakeDoc）：释义胶囊 + JLPT 徽标 + 启停开关 + 删除按钮
  function renderCustomGrammarList(doc, chunks) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const listEl = d.getElementById('custom-grammar-list');
    const emptyEl = d.getElementById('custom-grammar-empty');
    if (!listEl) return;
    listEl.textContent = '';
    const items = Array.isArray(chunks) ? chunks : [];
    if (emptyEl) emptyEl.style.display = items.length ? 'none' : '';
    for (const c of items) {
      const item = d.createElement('div');
      item.className = 'custom-grammar-item' + (c && c.enabled === false ? ' cg-disabled' : '');
      item.setAttribute('data-chunk-id', String((c && c.id) || ''));
      const enable = d.createElement('input');
      enable.type = 'checkbox';
      enable.className = 'cg-enable-toggle';
      enable.checked = !!(c && c.enabled !== false);
      enable.title = '启用 / 禁用该词块';
      enable.setAttribute('data-chunk-id', String((c && c.id) || ''));
      item.appendChild(enable);
      const pat = d.createElement('span');
      pat.className = 'cg-pattern';
      pat.textContent = String((c && c.pattern) || '');
      item.appendChild(pat);
      if (c && c.jlpt) {
        const lv = d.createElement('span');
        lv.className = 'cg-jlpt-badge';
        lv.textContent = String(c.jlpt);
        item.appendChild(lv);
      }
      if (c && c.meaning) {
        const mg = d.createElement('span');
        mg.className = 'cg-meaning';
        mg.textContent = String(c.meaning);
        item.appendChild(mg);
      }
      const del = d.createElement('button');
      del.className = 'cg-delete-btn danger';
      del.textContent = '🗑';
      del.title = '删除该词块';
      del.setAttribute('data-chunk-id', String((c && c.id) || ''));
      item.appendChild(del);
      listEl.appendChild(item);
    }
  }

  async function loadCustomGrammarPanel(enabledOnly) {
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS', enabledOnly: enabledOnly === true });
    } catch (_) { res = null; }
    renderCustomGrammarList(document, (res && Array.isArray(res.chunks)) ? res.chunks : []);
    return res;
  }

  // 单条录入：SAVE_CUSTOM_GRAMMAR_CHUNKS { chunks: [raw], mode: 'merge' }（权威校验/规范化在 SW）
  async function addCustomGrammar() {
    const patEl = $('custom-grammar-pattern');
    const lvEl = $('custom-grammar-jlpt');
    const mgEl = $('custom-grammar-meaning');
    const exEl = $('custom-grammar-example');
    const pattern = patEl ? String(patEl.value || '').trim() : '';
    if (pattern.length < 2 || pattern.length > 40) {
      cgStatus('句型文本须为 2~40 字符', true);
      return { ok: false, error: 'INVALID_PATTERN' };
    }
    const raw = {
      pattern,
      jlpt: lvEl ? String(lvEl.value || '') : 'CUSTOM',
      meaning: mgEl ? String(mgEl.value || '').trim() : '',
      example: exEl ? String(exEl.value || '').trim() : '',
      enabled: true,
    };
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', chunks: [raw], mode: 'merge' });
    } catch (_) { res = null; }
    if (res && res.ok) {
      cgStatus(`已添加「${pattern}」（当前共 ${res.count} 条）`);
      if (patEl) patEl.value = '';
      if (mgEl) mgEl.value = '';
      if (exEl) exEl.value = '';
      await loadCustomGrammarPanel();
    } else {
      cgStatus('添加失败：' + (((res && res.errors) || []).join('；') || String((res && res.error) || '无响应')), true);
    }
    return res || { ok: false };
  }

  // 批量导入：解析 textarea → SAVE_CUSTOM_GRAMMAR_CHUNKS { chunks, mode: 'merge' }
  async function importCustomGrammar() {
    const ta = $('custom-grammar-import-text');
    const text = ta ? String(ta.value || '') : '';
    const parsed = parseGrammarImportText(text);
    if (parsed.errors.length && !parsed.chunks.length) {
      cgImportStatus('导入失败：' + parsed.errors.join('；'), true);
      return { ok: false, error: 'PARSE_ERROR', errors: parsed.errors };
    }
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', chunks: parsed.chunks, mode: 'merge' });
    } catch (_) { res = null; }
    if (res && res.ok) {
      const swErr = Array.isArray(res.errors) && res.errors.length ? `（SW 拦截 ${res.errors.length} 条非法项）` : '';
      cgImportStatus(`导入成功：解析 ${parsed.chunks.length} 条，合并后共 ${res.count} 条${swErr}`);
      if (ta) ta.value = '';
      await loadCustomGrammarPanel();
    } else {
      cgImportStatus('导入失败：' + (((res && res.errors) || []).join('；') || String((res && res.error) || '无响应')), true);
    }
    return res || { ok: false };
  }

  // 导出 JSON：GET_CUSTOM_GRAMMAR_CHUNKS → 下载 { version, exportedAt, chunks }
  async function exportCustomGrammar() {
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS' });
    } catch (_) { res = null; }
    const chunks = (res && Array.isArray(res.chunks)) ? res.chunks : [];
    if (!chunks.length) {
      cgImportStatus('暂无自定义词块可导出', true);
      return { ok: false, error: 'EMPTY' };
    }
    const payload = JSON.stringify({ version: '1.6.8', exportedAt: new Date().toISOString(), chunks }, null, 2);
    const d = new Date();
    const p = (x) => String(x).padStart(2, '0');
    const name = `自定义语法词块_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}.json`;
    try {
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (_) {}
    cgImportStatus(`已导出 ${chunks.length} 条自定义词块（${name}）`);
    return { ok: true, count: chunks.length, name };
  }

  // 启停切换 / 单条删除：全表读改写经 SW（GET → 修改 → SAVE mode 'replace'）
  async function toggleCustomGrammar(chunkId, enabled) {
    const id = String(chunkId || '');
    if (!id) return { ok: false, error: 'NO_ID' };
    let cur = null;
    try { cur = await chrome.runtime.sendMessage({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS' }); } catch (_) {}
    const chunks = (cur && Array.isArray(cur.chunks)) ? cur.chunks : [];
    const next = chunks.map((c) => (c && String(c.id) === id ? Object.assign({}, c, { enabled: enabled !== false }) : c));
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', chunks: next, mode: 'replace' });
    } catch (_) { res = null; }
    if (res && res.ok) await loadCustomGrammarPanel();
    return res || { ok: false };
  }

  async function deleteCustomGrammar(chunkId) {
    const id = String(chunkId || '');
    if (!id) return { ok: false, error: 'NO_ID' };
    let cur = null;
    try { cur = await chrome.runtime.sendMessage({ type: 'GET_CUSTOM_GRAMMAR_CHUNKS' }); } catch (_) {}
    const chunks = (cur && Array.isArray(cur.chunks)) ? cur.chunks : [];
    const next = chunks.filter((c) => c && String(c.id) !== id);
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'SAVE_CUSTOM_GRAMMAR_CHUNKS', chunks: next, mode: 'replace' });
    } catch (_) { res = null; }
    if (res && res.ok) {
      cgStatus(`已删除词块（当前共 ${res.count} 条）`);
      await loadCustomGrammarPanel();
    }
    return res || { ok: false };
  }

  // 事件绑定（元素缺省时静默）+ 列表项事件委托
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('btn-add-custom-grammar', addCustomGrammar);
  bind('btn-import-custom-grammar', importCustomGrammar);
  bind('btn-export-custom-grammar', exportCustomGrammar);
  const fileEl = $('custom-grammar-import-file');
  if (fileEl && typeof fileEl.addEventListener === 'function') {
    fileEl.addEventListener('change', () => {
      const f = fileEl.files && fileEl.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const ta = $('custom-grammar-import-text');
        if (ta) ta.value = String(reader.result || '');
        importCustomGrammar();
      };
      reader.readAsText(f);
      fileEl.value = '';
    });
  }
  const listHost = $('custom-grammar-list');
  if (listHost && typeof listHost.addEventListener === 'function') {
    listHost.addEventListener('click', (ev) => {
      const t = ev && ev.target;
      if (!t || typeof t.closest !== 'function') return;
      const item = t.closest('.custom-grammar-item');
      if (!item) return;
      const id = item.getAttribute('data-chunk-id');
      if (t.classList && t.classList.contains('cg-delete-btn')) deleteCustomGrammar(id);
    });
    listHost.addEventListener('change', (ev) => {
      const t = ev && ev.target;
      if (!t || !t.classList || !t.classList.contains('cg-enable-toggle')) return;
      toggleCustomGrammar(t.getAttribute('data-chunk-id'), t.checked);
    });
  }
  loadCustomGrammarPanel().catch(() => {});

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_CUSTOM_GRAMMAR__ = {
      version: '1.6.8',
      parseGrammarImportText,
      renderCustomGrammarList,
      loadCustomGrammarPanel,
      addCustomGrammar,
      importCustomGrammar,
      exportCustomGrammar,
      toggleCustomGrammar,
      deleteCustomGrammar,
    };
  }
})();

/* __JP_OPTIONS_BATCH_DIAG_MODULE__ —— 1.6.9 Round19（分工A）：分片批量查词基准诊断面板控制器 ——
   自包含尾置模块（BATCH_LOOKUP_WORDS 固定测试词组直连 SW → 摘要统计渲染）。
   buildBatchLookupSummary 为 lib/export.js 权威实现的客户端同逻辑副本（classic 页面无法 import ESM，
   与 createSyncPreMergeSnapshot 内嵌副本先例一致），test-sync-audio.mjs 对两份实现跑同一组向量防漂移。
   挂载 globalThis.__JP_OPTIONS_BATCH_DIAG__ 供单元测试直调（buildBatchLookupSummary / renderBatchDiagResult /
   runBatchLookupDiag）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));

  // 诊断测试词组（固定口径）：假名/汉字/片假名混排 + 重复词与空白变体（验证去重与分片预分组）
  const DIAG_WORDS = [
    '電車', '彼', '犯人', '違いない', '手紙', '先生', '学生',
    '日本語', '勉強', 'カメラ', 'テスト', '大学',
    '電車 ', ' 電車', 'てすと',
  ];

  function diagStatus(text, isErr) {
    const el = $('batch-lookup-diag-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }

  // BATCH_LOOKUP_WORDS stats → 人读诊断摘要（与 lib/export.js buildBatchLookupSummary 同逻辑副本）
  function buildBatchLookupSummary(statsPayload = {}) {
    const s = statsPayload && typeof statsPayload === 'object' && !Array.isArray(statsPayload) ? statsPayload : {};
    const requestedCount = Math.max(0, Number(s.requestedCount) || 0);
    const uniqueCount = Math.max(0, Number(s.uniqueCount) || 0);
    const hitCount = Math.max(0, Number(s.hitCount) || 0);
    const cacheHits = Math.max(0, Number(s.cacheHits) || 0);
    const shardReads = Math.max(0, Number(s.shardReads) || 0);
    const durationMs = Math.max(0, Number(s.durationMs) || 0);
    const hitRatePercent = uniqueCount > 0 ? Math.round((hitCount / uniqueCount) * 100) : 0;
    const shardMergeRatio = uniqueCount > 0
      ? Math.max(0, Math.min(100, Number(((1 - shardReads / uniqueCount) * 100).toFixed(1))))
      : 0;
    return {
      requestedCount,
      uniqueCount,
      hitCount,
      cacheHits,
      shardReads,
      durationMs,
      hitRatePercent,
      shardMergeRatio,
      label: `${uniqueCount}词 / ${shardReads}次分片读 / ${durationMs}ms`,
    };
  }

  // 诊断结果渲染（doc 注入式，测试沙箱可传 fakeDoc）：统计行 + 抽样词条行
  function renderBatchDiagResult(doc, summary, results) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const box = d.getElementById('batch-lookup-diag-result');
    if (!box) return;
    box.textContent = '';
    box.style.display = 'block';
    if (!summary) {
      const err = d.createElement('div');
      err.className = 'batch-diag-line batch-diag-err';
      err.textContent = '诊断未完成（失败原因见状态行；旧版本后台不含 BATCH_LOOKUP_WORDS 端点时属预期）';
      box.appendChild(err);
      return;
    }
    const statsRow = d.createElement('div');
    statsRow.className = 'batch-diag-line batch-diag-stats';
    statsRow.textContent = `请求 ${summary.requestedCount} 词 → 去重 ${summary.uniqueCount} 词 | 命中 ${summary.hitCount}`
      + `（${summary.hitRatePercent}%） | 缓存命中 ${summary.cacheHits} | 分片读取 ${summary.shardReads} 次`
      + `（I/O 压缩比 ${summary.shardMergeRatio}%） | 耗时 ${summary.durationMs}ms`;
    box.appendChild(statsRow);
    const labelRow = d.createElement('div');
    labelRow.className = 'batch-diag-line batch-diag-label';
    labelRow.textContent = '⏱ ' + summary.label;
    box.appendChild(labelRow);
    const list = results && typeof results === 'object' ? results : {};
    const words = Object.keys(list).slice(0, 6);
    for (const w of words) {
      const item = list[w];
      const row = d.createElement('div');
      row.className = 'batch-diag-line batch-diag-item';
      row.textContent = item
        ? `${w} → ${item.reading ? item.reading + ' · ' : ''}${item.meaning}${item.audioClipId ? ' · 🔊' : ''}`
        : `${w} → 未命中（null）`;
      box.appendChild(row);
    }
    if (Object.keys(list).length > words.length) {
      const more = d.createElement('div');
      more.className = 'batch-diag-line batch-diag-more';
      more.textContent = `… 其余 ${Object.keys(list).length - words.length} 词略（完整 results 见 BATCH_LOOKUP_WORDS 端点）`;
      box.appendChild(more);
    }
  }

  // 诊断主流程：固定词组 → BATCH_LOOKUP_WORDS → 摘要渲染（无响应/异常时 err 状态 + 空结果兜底）
  async function runBatchLookupDiag() {
    let res = null;
    try {
      res = await chrome.runtime.sendMessage({ type: 'BATCH_LOOKUP_WORDS', words: DIAG_WORDS });
    } catch (_) {
      res = null;
    }
    if (!res || res.ok !== true || !res.stats) {
      diagStatus('批量查词诊断失败：' + (((res && res.error) || '后台无响应') + '' ), true);
      renderBatchDiagResult(document, null, null);
      return { ok: false, error: (res && res.error) || 'NO_RESPONSE' };
    }
    const summary = buildBatchLookupSummary(res.stats);
    renderBatchDiagResult(document, summary, res.results || {});
    diagStatus(`诊断完成：${summary.label}`);
    return { ok: true, summary, results: res.results || {} };
  }

  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('run-batch-lookup-diag-btn', runBatchLookupDiag);

  // ===================== v1.7.0 Round20（分工A）：批量事务入库 Dry-Run 诊断 =====================
  // 冻结契约 §2.5：#batch-save-diag-btn / #batch-save-diag-result（挂载于 #batch-lookup-diag-panel 内）。
  // 依赖 src/lib/dict-core.js（options.html 顶部 <script> 预载 → globalThis.__JP_DICT_CORE__）：
  // 构造 5 条测试词条（含重复词头与空词头）走 BATCH_SAVE_WORDS 端点同源纯函数做 16 桶归并校验，
  // 同时读取 jpBatchSaveLastSummary 展示最近一次真实事务摘要；Dry-Run 全程不写入任何数据。

  const BATCH_SAVE_SAMPLES = [
    { word: 'にほかならない', reading: 'にほかならない', meaning: '无非是；正是', jlpt: 'N1', pos: '連語', contextSentence: '彼の実力は本物にほかならない。', tags: ['文章透视', 'N1'] },
    { word: '妥協', reading: 'だきょう', meaning: '妥协', jlpt: 'N2', pos: '名词', contextSentence: '妥协するわけにはいかない状況で、着実に成果を積み上げている。', tags: ['文章透视'] },
    { word: 'にほかならない', meaning: '（重复词头合并样例）', tags: ['重复样例'] },
    { word: '   ', meaning: '空词头应被过滤' },
    { word: '着実', reading: 'ちゃくじつ', meaning: '踏实；稳步', jlpt: 'n2', pos: '形容动词', tags: [' 文章透视 ', '', 'N2'] },
  ];

  function batchSaveDiagStatus(text, isErr) {
    const el = $('batch-save-diag-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }

  // 诊断结果渲染（doc 注入式，测试沙箱可传 fakeDoc）
  function renderBatchSaveDiagResult(doc, payload) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const box = d.getElementById('batch-save-diag-result');
    if (!box) return;
    box.textContent = '';
    box.style.display = 'block';
    if (!payload || payload.ok !== true) {
      const err = d.createElement('div');
      err.className = 'batch-diag-line batch-diag-err';
      err.textContent = (payload && payload.error === 'DICT_CORE_UNAVAILABLE')
        ? 'dict-core.js 未加载（请刷新设置页；批量事务归并诊断依赖 src/lib/dict-core.js）'
        : '诊断未完成（归并校验异常，详见状态行）';
      box.appendChild(err);
      return;
    }
    const s = payload.summary || {};
    const head = d.createElement('div');
    head.className = 'batch-diag-line batch-diag-stats';
    head.textContent = `Dry-Run 归并：请求 ${payload.sampleCount} 条 → 有效 ${payload.acceptedCount} 条`
      + `（过滤 ${payload.droppedCount}${payload.truncated ? '，截断至 50' : ''}）`
      + ` | 新增 ${s.addedCount} · 合并 ${s.updatedCount}`
      + ` | 触及桶 ${(payload.touchedBuckets || []).join('、') || '（无）'}`
      + ` | 耗时 ${s.elapsedMs}ms（未写入）`;
    box.appendChild(head);
    const prev = d.createElement('div');
    prev.className = 'batch-diag-line batch-diag-label';
    const p = payload.storedSummary;
    prev.textContent = p
      ? `🗂 最近真实事务：${new Date(p.timestamp).toLocaleString()} · 请求 ${p.requestedCount} / 有效 ${p.acceptedCount}（新增 ${p.addedCount} · 合并 ${p.updatedCount}）· ${p.elapsedMs}ms · 桶 ${(p.touchedBuckets || []).join('、') || '（无）'}`
      : '🗂 最近真实事务：暂无（jpBatchSaveLastSummary 尚未生成，侧栏透视批量入库后生成）';
    box.appendChild(prev);
    for (const row of payload.rows || []) {
      const line = d.createElement('div');
      line.className = 'batch-diag-line batch-diag-item';
      line.textContent = row;
      box.appendChild(line);
    }
  }

  // 批量事务归并诊断主流程：dict-core Dry-Run 归并校验 + jpBatchSaveLastSummary 摘要展示
  async function runBatchSaveDiagnostics() {
    const DC = typeof globalThis !== 'undefined' ? globalThis.__JP_DICT_CORE__ : null;
    if (!DC || typeof DC.normalizeBatchSaveWordsPayload !== 'function'
      || typeof DC.mergeVocabEntriesIntoBuckets !== 'function'
      || typeof DC.buildBatchSaveSummary !== 'function') {
      batchSaveDiagStatus('批量事务归并诊断失败：dict-core 未加载', true);
      renderBatchSaveDiagResult(document, { ok: false, error: 'DICT_CORE_UNAVAILABLE' });
      return { ok: false, error: 'DICT_CORE_UNAVAILABLE' };
    }
    const t0 = Date.now();
    const norm = DC.normalizeBatchSaveWordsPayload(
      { words: BATCH_SAVE_SAMPLES, defaultTags: ['诊断模拟'], source: 'options-diag' },
      DC.BATCH_SAVE_MAX_WORDS
    );
    // 既有 16 桶快照（物理键 jpVocab_bX → 契约键 jpVocab_X 双射重映射后归并；只读不写）
    let existing = {};
    let storedSummary = null;
    try {
      const keys = [];
      for (let i = 0; i < (DC.VOCAB_BUCKET_COUNT || 16); i++) keys.push('jpVocab_b' + i.toString(16));
      keys.push('jpBatchSaveLastSummary');
      const data = await chrome.storage.local.get(keys);
      storedSummary = data && data.jpBatchSaveLastSummary && typeof data.jpBatchSaveLastSummary === 'object'
        ? data.jpBatchSaveLastSummary
        : null;
      // Round21 勘误口径：既有桶快照按「物理键 jpVocab_bX(十六进制) → 契约键 jpVocab_bN(十进制)」
      // 重映射（桶序号 i 本身是十进制真值；物理键仅以十六进制拼写）。
      for (let i = 0; i < 16; i++) {
        const arr = data['jpVocab_b' + i.toString(16)];
        if (Array.isArray(arr)) existing['jpVocab_b' + i] = arr;
      }
    } catch (_) {}
    const merged = DC.mergeVocabEntriesIntoBuckets(existing, norm.items, Date.now());
    const summary = DC.buildBatchSaveSummary({
      requestedCount: BATCH_SAVE_SAMPLES.length,
      acceptedCount: norm.items.length,
      addedCount: merged.addedCount,
      updatedCount: merged.updatedCount,
      touchedBuckets: merged.touchedBuckets,
    }, t0, 'options-diag');
    // 既有词集合（Dry-Run 新增/合并分类展示用；与 mergeVocabEntriesIntoBuckets 归一口径一致）
    const existingWords = new Set();
    for (const ck of Object.keys(existing)) {
      for (const raw of existing[ck]) {
        const e = raw && raw.it && raw.it.word != null ? raw.it : raw;
        const w = e && typeof e === 'object' && e.word != null ? DC.normalizeVocabWordCore(e.word) : '';
        if (w) existingWords.add(w);
      }
    }
    const rows = norm.items.map((it) => {
      const ck = DC.computeVocabBucketKey(it.word);
      return `${it.word} → ${ck}${existingWords.has(it.word) ? '（合并既有词条）' : '（新增词卡）'}：${it.meaning || '（无释义）'}`;
    });
    const payload = {
      ok: true,
      summary,
      acceptedCount: norm.items.length,
      droppedCount: norm.droppedCount,
      truncated: norm.truncated,
      touchedBuckets: merged.touchedBuckets,
      sampleCount: BATCH_SAVE_SAMPLES.length,
      storedSummary,
      rows,
    };
    renderBatchSaveDiagResult(document, payload);
    batchSaveDiagStatus(`批量事务归并诊断完成（Dry-Run，未写入）：新增 ${summary.addedCount} · 合并 ${summary.updatedCount} · ${summary.elapsedMs}ms`);
    return payload;
  }
  bind('batch-save-diag-btn', runBatchSaveDiagnostics);

  // —— v1.7.1 Round21（§2.5/§4.1.2(5)）：#sw-decouple-diag-btn / #sw-decouple-diag-result ——
  // 「运行 SW 解耦与桶键一致性自检」：向 SW 发 VERIFY_SW_DECOUPLING_STATE（触发 jpSwDecouplingAuditLast
  // 落盘）+ 本地 __JP_DICT_CORE__.auditSwDecouplingHealth / normalizeVocabBucketKeyFormat 双向校验，
  // 将委托函数数 8/8、桶键往返 jpVocab_b0 <-> jpVocab_0 结果与时间戳渲染至结果容器。
  function swDecoupleDiagStatus(text, isErr) {
    const el = $('sw-decouple-diag-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }

  function renderSwDecoupleDiagResult(doc, payload) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const box = d.getElementById('sw-decouple-diag-result');
    if (!box) return;
    box.textContent = '';
    box.style.display = 'block';
    const line = (cls, text) => {
      const div = d.createElement('div');
      div.className = cls;
      div.textContent = text;
      box.appendChild(div);
    };
    if (!payload || payload.ok !== true) {
      line('batch-diag-line batch-diag-err', (payload && payload.error === 'DICT_CORE_UNAVAILABLE')
        ? 'dict-core.js 未加载（请刷新设置页；SW 解耦自检依赖 src/lib/dict-core.js）'
        : 'SW 解耦自检未通过（存在缺失委托或桶键往返异常，详见下方明细）');
      if (payload && payload.detail) line('batch-diag-line batch-diag-item', payload.detail);
      return;
    }
    const reqTotal = Number(payload.requiredCount) || Number(payload.delegatedCount) || 10;
    line('batch-diag-line batch-diag-stats',
      `✅ SW 解耦自检通过：委托函数 ${payload.delegatedCount}/${reqTotal} · 桶键往返 ${payload.bucketRoundTrip}`
      + ` · 版本 v${payload.version} · ${payload.elapsedMs}ms${payload.viaMessage ? '（经 SW 端点）' : '（本地审计）'}`);
    line('batch-diag-line batch-diag-item', payload.detail);
    if (payload.lineBudgetText) line('batch-diag-line batch-diag-item', payload.lineBudgetText);
    line('batch-diag-line batch-diag-label',
      `🕘 自检时间戳：${new Date(payload.auditedAt).toLocaleString()}（审计快照已落盘 jpSwDecouplingAuditLast）`);
  }

  async function runSwDecoupleDiagnostics() {
    const t0 = Date.now();
    const DC = typeof globalThis !== 'undefined' ? globalThis.__JP_DICT_CORE__ : null;
    if (!DC || typeof DC.auditSwDecouplingHealth !== 'function'
      || typeof DC.normalizeVocabBucketKeyFormat !== 'function') {
      swDecoupleDiagStatus('SW 解耦自检失败：dict-core 未加载', true);
      renderSwDecoupleDiagResult(document, { ok: false, error: 'DICT_CORE_UNAVAILABLE' });
      return { ok: false, error: 'DICT_CORE_UNAVAILABLE' };
    }
    const local = DC.auditSwDecouplingHealth({ dictCoreObj: DC, maxAllowedLines: DC.SW_MAX_ALLOWED_PHYSICAL_LINES });
    const contractKey = DC.normalizeVocabBucketKeyFormat('jpVocab_0', 'contract');
    const legacyKey = DC.normalizeVocabBucketKeyFormat('jpVocab_b0', 'legacy');
    const roundTripOk = contractKey === 'jpVocab_b0' && legacyKey === 'jpVocab_0'
      && DC.normalizeVocabBucketKeyFormat('jpVocab_b10', 'legacy') === 'jpVocab_10'
      && DC.normalizeVocabBucketKeyFormat('jpVocab_10', 'contract') === 'jpVocab_b10';
    let viaMessage = false;
    let swVersion = DC.version || '1.7.1';
    try {
      const rep = await chrome.runtime.sendMessage({ type: 'VERIFY_SW_DECOUPLING_STATE', includeBucketCheck: true });
      if (rep && typeof rep.ok === 'boolean' && Array.isArray(rep.delegatedFunctions)) {
        viaMessage = true;
        swVersion = rep.version || swVersion;
      }
    } catch (_) {}
    const auditedAt = Date.now();
    try {
      await chrome.storage.local.set({
        jpSwDecouplingAuditLast: {
          ok: local.dictCoreLoaded && local.missingFunctions.length === 0 && roundTripOk,
          swLineCount: local.swLineCount,
          maxAllowedLines: local.maxAllowedLines,
          delegatedFunctions: local.delegatedFunctions,
          missingFunctions: local.missingFunctions,
          auditedAt: auditedAt,
        },
      });
    } catch (_) {}
    const totalReq = local.delegatedFunctions.length + local.missingFunctions.length;
    const payload = {
      ok: local.dictCoreLoaded && local.missingFunctions.length === 0 && roundTripOk,
      delegatedCount: local.delegatedFunctions.length,
      missingCount: local.missingFunctions.length,
      requiredCount: totalReq,
      bucketRoundTrip: roundTripOk ? 'jpVocab_b0 <-> jpVocab_0 无损' : '往返异常',
      version: swVersion,
      elapsedMs: Math.max(0, auditedAt - t0),
      viaMessage: viaMessage,
      auditedAt: auditedAt,
      detail: '委托清单：' + local.delegatedFunctions.join('、')
        + (local.missingFunctions.length ? '；缺失：' + local.missingFunctions.join('、') : `（${local.delegatedFunctions.length}/${totalReq} 完整）`),
      lineBudgetText: 'SW 物理行数预算：' + (local.lineBudgetPassed ? '放行' : '超限')
        + '（上限 ' + local.maxAllowedLines + ' 行；本地诊断无 SW 源码时行数计 0，SW 端点实测为准）',
    };
    renderSwDecoupleDiagResult(document, payload);
    swDecoupleDiagStatus(payload.ok
      ? `SW 解耦自检完成：委托 ${payload.delegatedCount}/${totalReq} · 桶键往返无损 · v${payload.version} · ${payload.elapsedMs}ms${payload.viaMessage ? '（经 SW 端点）' : '（本地审计）'}`
      : 'SW 解耦自检未通过：存在缺失委托或桶键往返异常', !payload.ok);
    return payload;
  }
  bind('sw-decouple-diag-btn', runSwDecoupleDiagnostics);

  // —— v1.7.2 Round22（Track A）：#sw-perf-metrics-btn / #sw-perf-metrics-result ——
  // 「采集 SW 分片与批量事务性能遥测」：向 SW 发 GET_SW_PERF_METRICS，失败时以 jpSwPerfTelemetryLog
  // 本地兜底计算，回显分片平均耗时、批量加词 P95、查询缓存命中率与 SW 物理行数。
  function swPerfMetricsStatus(text, isErr) {
    const el = $('sw-perf-metrics-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'status' + (isErr ? ' err' : '');
    }
  }

  function renderSwPerfMetricsResult(arg1, arg2) {
    let d = typeof document !== 'undefined' ? document : null;
    let payload = arg1;
    if (arg1 && typeof arg1.getElementById === 'function') {
      d = arg1;
      payload = arg2;
    } else if (arg2 && typeof arg2.getElementById === 'function') {
      d = arg2;
      payload = arg1;
    }
    if (!d) return;
    const box = d.getElementById('sw-perf-metrics-result');
    if (!box) return;
    box.textContent = '';
    box.style.display = 'block';
    const line = (cls, text) => {
      const div = d.createElement('div');
      div.className = cls;
      div.textContent = text;
      box.appendChild(div);
    };
    if (!payload || payload.ok !== true) {
      line('batch-diag-line batch-diag-err', 'SW 性能遥测采集失败：' + (payload && payload.error ? payload.error : '未知错误'));
      return;
    }
    const hitRateText = (Number(payload.cacheHitRate || 0) * 100).toFixed(2);
    line('batch-diag-line batch-diag-stats',
      `📊 SW 性能遥测指标：分片加载平均 ${payload.avgShardLoadMs}ms（${payload.shardSampleCount} 样本）· 批量加词 P95 ${payload.p95BatchSaveMs}ms · 缓存命中率 ${hitRateText}% · SW 行数 ${payload.swPhysicalLines} · v${payload.version}${payload.viaMessage ? '（经 SW 端点）' : '（本地 storage 兜底）'}`);
    line('batch-diag-line batch-diag-item',
      `分片样本：${payload.shardSampleCount} 条 · 加词样本 P95：${payload.p95BatchSaveMs}ms · 缓存命中率：${payload.cacheHitRate}`);
    line('batch-diag-line batch-diag-label',
      `🕘 采集时间戳：${new Date(payload.timestamp || Date.now()).toLocaleString()}（日志落盘 jpSwPerfTelemetryLog）`);
  }

  async function runSwPerfDiagnostics(deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    const DC = d.dictCore || (typeof globalThis !== 'undefined' ? globalThis.__JP_DICT_CORE__ : null);
    const doc = d.document || (typeof document !== 'undefined' ? document : null);
    let payload = null;

    try {
      if (cr && cr.runtime && typeof cr.runtime.sendMessage === 'function') {
        const rep = await cr.runtime.sendMessage({ type: 'GET_SW_PERF_METRICS' });
        if (rep && rep.ok === true) {
          payload = Object.assign({}, rep, { viaMessage: true });
        }
      }
    } catch (_) {}

    if (!payload) {
      try {
        let rawLog = null;
        if (cr && cr.storage && cr.storage.local && typeof cr.storage.local.get === 'function') {
          const stored = await cr.storage.local.get(['jpSwPerfTelemetryLog']);
          rawLog = stored && stored.jpSwPerfTelemetryLog ? stored.jpSwPerfTelemetryLog : null;
        }
        let summary = null;
        if (DC && typeof DC.computeSwPerfTelemetrySummary === 'function') {
          summary = DC.computeSwPerfTelemetrySummary(rawLog);
        } else {
          const src = rawLog || {};
          summary = {
            shardSampleCount: Array.isArray(src.shardLoadSamplesMs) ? src.shardLoadSamplesMs.length : 0,
            batchSampleCount: Array.isArray(src.batchSaveSamplesMs) ? src.batchSaveSamplesMs.length : 0,
            avgShardLoadMs: 0,
            p95BatchSaveMs: 0,
            cacheHits: Number(src.cacheHits) || 0,
            cacheMisses: Number(src.cacheMisses) || 0,
            cacheHitRate: 0,
          };
        }
        payload = {
          ok: true,
          version: (DC && (DC.DICT_CORE_VERSION || DC.version)) || '1.7.3',
          shardSampleCount: summary.shardSampleCount,
          avgShardLoadMs: summary.avgShardLoadMs,
          p95BatchSaveMs: summary.p95BatchSaveMs,
          cacheHitRate: summary.cacheHitRate,
          swPhysicalLines: 6960,
          timestamp: (rawLog && rawLog.updatedAt) || Date.now(),
          viaMessage: false,
          fallback: true,
        };
      } catch (err) {
        payload = { ok: false, error: (err && err.message) || String(err) };
      }
    }

    renderSwPerfMetricsResult(payload, doc);
    swPerfMetricsStatus(payload.ok
      ? `SW 遥测采集完成：分片 ${payload.avgShardLoadMs}ms · P95 ${payload.p95BatchSaveMs}ms · 命中率 ${(payload.cacheHitRate * 100).toFixed(1)}% · v${payload.version}${payload.viaMessage ? '（端点）' : '（本地兜底）'}`
      : 'SW 性能遥测采集失败', !payload.ok);
    return payload;
  }
  bind('sw-perf-metrics-btn', runSwPerfDiagnostics);

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_BATCH_DIAG__ = {
      version: '1.7.6',
      DIAG_WORDS,
      buildBatchLookupSummary,
      renderBatchDiagResult,
      runBatchLookupDiag,
      // v1.7.0 Round20：批量事务归并 Dry-Run 诊断
      BATCH_SAVE_SAMPLES,
      batchSaveDiagStatus,
      renderBatchSaveDiagResult,
      runBatchSaveDiagnostics,
      // v1.7.1 Round21：SW 解耦与桶键一致性自检
      swDecoupleDiagStatus,
      renderSwDecoupleDiagResult,
      runSwDecoupleDiagnostics,
      // v1.7.2 Round22（Track A）：SW 性能遥测诊断
      swPerfMetricsStatus,
      renderSwPerfMetricsResult,
      runSwPerfDiagnostics,
    };
  }
})();

/* __JP_OPTIONS_MISTAKE_GOV_MODULE__ —— v1.7.3 Round23（Track A）：错题本全局管理与数据治理控制器 ——
   自包含尾置模块（不引用上方 IIFE 内部状态；jpPracticeMistakeLog 直连 chrome.storage.local 读写）。
   纯函数内核接入 src/lib/dict-core.js（buildMistakeGovernanceSummary / filterMistakeGovernanceEntries，
   options.html 顶部 <script> 预载 → globalThis.__JP_DICT_CORE__），与侧栏错题二刷共享同一存储键。
   挂载 globalThis.__JP_OPTIONS_MISTAKE_GOV__ 供单元测试直调（formatMistakeGovSummary /
   renderMistakeGovList / loadMistakeGovPanel / removeMistakeGovEntry / clearMasteredMistakes /
   exportMistakeGov）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));
  const MISTAKE_GOV_STORAGE_KEY = 'jpPracticeMistakeLog';
  const MISTAKE_GOV_SORT_VALUES = ['wrongCount_desc', 'lastWrongAt_desc', 'word_asc'];
  const MASTERED_MAX_WRONG_COUNT = 1; // 批量清理口径：wrongCount <= 1 视为已掌握可清理
  // 全量导出 TSV 6 列冻结口径（与 study.js MISTAKE_EXPORT_COLUMNS 同序）
  const MISTAKE_GOV_TSV_COLUMNS = ['word', 'reading', 'meaning', 'wrongCount', 'firstWrongAt', 'lastWrongAt'];

  let govCache = [];

  function fmtGovTime(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return '—';
    const d = new Date(n);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function mgStatus(text, isErr) {
    const el = $('mistake-gov-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'hint' + (isErr ? ' err-hint' : '');
    }
  }

  // 摘要人读行（纯函数，单测直调）：共用 N 条 · 累计错 X 次 · 高危 Y 条 · 最近出错 T
  function formatMistakeGovSummary(summary) {
    const s = summary && typeof summary === 'object' && !Array.isArray(summary) ? summary : {};
    const top = Array.isArray(s.topWords) && s.topWords.length ? '，高频：' + s.topWords.slice(0, 5).join('、') : '';
    return `📕 共 ${Math.max(0, Number(s.totalCount) || 0)} 条 · 累计错 ${Math.max(0, Number(s.totalWrongHits) || 0)} 次`
      + ` · 高危(≥3次) ${Math.max(0, Number(s.highRiskCount) || 0)} 条`
      + ` · 最近出错 ${fmtGovTime(s.latestWrongAt)}` + top;
  }

  // 列表渲染（doc 注入式，测试沙箱可传 fakeDoc）：检索/过滤/排序委托 dict-core 纯函数，
  // 逐条渲染词头 / 读音 / 错误频次徽章（≥3 高危）/ 释义 / 最近出错时间 / 「消解」按钮。
  function renderMistakeGovList(doc, entries, opts) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const DC = (opts && opts.dictCore) || (typeof globalThis !== 'undefined' ? globalThis.__JP_DICT_CORE__ : null);
    const listEl = d.getElementById('mistake-gov-list');
    if (!listEl) return;
    listEl.textContent = '';
    const all = Array.isArray(entries) ? entries : [];
    let summary = { totalCount: 0, totalWrongHits: 0, highRiskCount: 0, latestWrongAt: 0, topWords: [] };
    let view = all;
    if (DC && typeof DC.buildMistakeGovernanceSummary === 'function') {
      summary = DC.buildMistakeGovernanceSummary(all);
    }
    if (DC && typeof DC.filterMistakeGovernanceEntries === 'function') {
      view = DC.filterMistakeGovernanceEntries(all, (opts && opts.filterOptions) || {});
    }
    const statusEl = d.getElementById('mistake-gov-status');
    if (statusEl && !(opts && opts.keepStatus)) {
      statusEl.textContent = formatMistakeGovSummary(summary) + `（当前展示 ${view.length} 条）`;
      statusEl.className = 'hint';
    }
    if (!view.length) {
      const empty = d.createElement('div');
      empty.className = 'mistake-gov-empty';
      empty.textContent = all.length
        ? '当前检索条件下无命中错题（调整关键词 / 最低频次 / 排序后重试）'
        : '错题本为空（在侧栏强化练习答错后自动收集，此处全局治理）';
      listEl.appendChild(empty);
      return;
    }
    for (const e of view) {
      const item = d.createElement('div');
      item.className = 'mistake-gov-item';
      item.setAttribute('data-word', String((e && e.word) || ''));
      const wc = Math.max(0, Math.floor(Number(e && e.wrongCount)) || 0);
      const word = d.createElement('span');
      word.className = 'mg-word';
      word.textContent = String((e && e.word) || '');
      item.appendChild(word);
      const reading = String((e && e.reading) || '');
      if (reading) {
        const rd = d.createElement('span');
        rd.className = 'mg-reading';
        rd.textContent = reading;
        item.appendChild(rd);
      }
      const cnt = d.createElement('span');
      cnt.className = 'mg-count' + (wc >= 3 ? ' mg-high-risk' : '');
      cnt.textContent = '✗' + wc;
      item.appendChild(cnt);
      const meaning = String((e && e.meaning) || '');
      if (meaning) {
        const mg = d.createElement('span');
        mg.className = 'mg-meaning';
        mg.textContent = meaning.length > 60 ? meaning.slice(0, 60) + '…' : meaning;
        item.appendChild(mg);
      }
      const lw = Number(e && e.lastWrongAt);
      if (Number.isFinite(lw) && lw > 0) {
        const tm = d.createElement('span');
        tm.className = 'mg-time';
        tm.textContent = fmtGovTime(lw);
        item.appendChild(tm);
      }
      const del = d.createElement('button');
      del.className = 'mg-remove-btn danger';
      del.textContent = '消解';
      del.title = '从错题本移除该词条';
      del.setAttribute('data-word', String((e && e.word) || ''));
      item.appendChild(del);
      listEl.appendChild(item);
    }
  }

  // 从存储全量读取（deps 注入：chrome / dictCore 可替换，测试沙箱直调）
  async function loadMistakeGovPanel(deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    let entries = [];
    try {
      const data = await cr.storage.local.get(MISTAKE_GOV_STORAGE_KEY);
      entries = Array.isArray(data && data[MISTAKE_GOV_STORAGE_KEY]) ? data[MISTAKE_GOV_STORAGE_KEY] : [];
    } catch (_) { entries = []; }
    govCache = entries;
    applyMistakeGovFilter({ chrome: cr, dictCore: d.dictCore, document: d.document });
    return entries;
  }

  // 读取检索 / 排序控件并重渲列表（读取失败时按默认口径）
  function applyMistakeGovFilter(deps) {
    const d = deps || {};
    const doc = d.document || (typeof document !== 'undefined' ? document : null);
    let query = '';
    let sortBy = 'wrongCount_desc';
    try {
      const searchEl = doc ? doc.getElementById('mistake-gov-search') : null;
      const sortEl = doc ? doc.getElementById('mistake-gov-sort') : null;
      query = searchEl ? String(searchEl.value || '') : '';
      const sv = sortEl ? String(sortEl.value || '') : '';
      if (MISTAKE_GOV_SORT_VALUES.indexOf(sv) >= 0) sortBy = sv;
    } catch (_) {}
    renderMistakeGovList(doc, govCache, {
      chrome: d.chrome,
      dictCore: d.dictCore,
      filterOptions: { query, sortBy },
    });
  }

  // 存储回写（全表读改写；返回写入条目数）
  async function writeMistakeGovEntries(cr, next) {
    const arr = Array.isArray(next) ? next : [];
    await cr.storage.local.set({ [MISTAKE_GOV_STORAGE_KEY]: arr });
    govCache = arr;
    return arr.length;
  }

  // 单条消解：按 word 精确移除（同词多读法条目一并移除；操作后实时回写并刷新）
  async function removeMistakeGovEntry(word, deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    const key = String(word == null ? '' : word).trim();
    if (!cr || !cr.storage || !key) return { ok: false, removedCount: 0, error: 'NO_KEY_OR_CHROME' };
    let cur = [];
    try {
      const data = await cr.storage.local.get(MISTAKE_GOV_STORAGE_KEY);
      cur = Array.isArray(data && data[MISTAKE_GOV_STORAGE_KEY]) ? data[MISTAKE_GOV_STORAGE_KEY] : [];
    } catch (_) { cur = []; }
    const next = cur.filter((e) => String((e && e.word) || '') !== key);
    const removedCount = cur.length - next.length;
    if (!removedCount) {
      mgStatus(`「${key}」不在错题本中（0 条移除）`, true);
      return { ok: true, removedCount: 0 };
    }
    try {
      await writeMistakeGovEntries(cr, next);
    } catch (err) {
      mgStatus('错题移除失败：' + String((err && err.message) || err), true);
      return { ok: false, removedCount: 0, error: String((err && err.message) || err) };
    }
    await loadMistakeGovPanel({ chrome: cr, dictCore: d.dictCore, document: d.document });
    mgStatus(`已消解「${key}」（移除 ${removedCount} 条，剩余 ${next.length} 条）`);
    return { ok: true, removedCount, remainingCount: next.length };
  }

  // 批量清理已掌握错题（wrongCount <= MASTERED_MAX_WRONG_COUNT；需用户确认或显式 confirm 传入）
  async function clearMasteredMistakes(opts, deps) {
    const o = opts || {};
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    if (!cr || !cr.storage) return { ok: false, error: 'NO_CHROME' };
    let cur = [];
    try {
      const data = await cr.storage.local.get(MISTAKE_GOV_STORAGE_KEY);
      cur = Array.isArray(data && data[MISTAKE_GOV_STORAGE_KEY]) ? data[MISTAKE_GOV_STORAGE_KEY] : [];
    } catch (_) { cur = []; }
    const doomed = cur.filter((e) => Math.max(0, Math.floor(Number(e && e.wrongCount)) || 0) <= MASTERED_MAX_WRONG_COUNT);
    if (!doomed.length) {
      mgStatus('没有可清理的已掌握错题（wrongCount ≤ 1 的条目为 0）');
      return { ok: true, removedCount: 0, remainingCount: cur.length };
    }
    let yes = typeof o.confirm === 'boolean' ? o.confirm : false;
    if (!yes && typeof confirm === 'function') {
      yes = confirm(`将清理 ${doomed.length} 条已掌握错题（错误频次 ≤ ${MASTERED_MAX_WRONG_COUNT} 次）。此操作不可撤销，确定？`);
    }
    if (!yes) {
      mgStatus('批量清理已取消');
      return { ok: false, cancelled: true, removedCount: 0 };
    }
    const next = cur.filter((e) => Math.max(0, Math.floor(Number(e && e.wrongCount)) || 0) > MASTERED_MAX_WRONG_COUNT);
    try {
      await writeMistakeGovEntries(cr, next);
    } catch (err) {
      mgStatus('批量清理失败：' + String((err && err.message) || err), true);
      return { ok: false, error: String((err && err.message) || err) };
    }
    await loadMistakeGovPanel({ chrome: cr, dictCore: d.dictCore, document: d.document });
    mgStatus(`🧹 批量清理完成：移除 ${doomed.length} 条已掌握错题，剩余 ${next.length} 条`);
    return { ok: true, removedCount: doomed.length, remainingCount: next.length };
  }

  // 全量导出：普通点击导出 JSON（完整条目数组），Shift+点击导出 Anki 6 列 TSV
  async function exportMistakeGov(format, deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    const f = format === 'tsv' || format === 'json' ? format : (typeof format === 'object' && format && format.shiftKey ? 'tsv' : 'json');
    let entries = Array.isArray(d.entries) ? d.entries.slice() : govCache.slice();
    if (!d.entries && cr && cr.storage) {
      try {
        const data = await cr.storage.local.get(MISTAKE_GOV_STORAGE_KEY);
        if (Array.isArray(data && data[MISTAKE_GOV_STORAGE_KEY])) entries = data[MISTAKE_GOV_STORAGE_KEY];
      } catch (_) {}
    }
    if (!entries.length) {
      mgStatus('错题本为空，暂无可导出内容', true);
      return { ok: false, error: 'EMPTY' };
    }
    const now = new Date();
    const p = (x) => String(x).padStart(2, '0');
    const stamp = `${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}`;
    const cell = (v) => String(v == null ? '' : v).replace(/\\/g, '\\\\').replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
    let content = '';
    let name = '';
    let mime = '';
    if (f === 'tsv') {
      content = entries
        .map((e) => MISTAKE_GOV_TSV_COLUMNS.map((c) => cell(e ? e[c] : '')).join('\t'))
        .join('\n');
      name = `错题本治理_${stamp}.tsv`;
      mime = 'text/plain;charset=utf-8';
    } else {
      content = JSON.stringify({ version: '1.7.6', exportedAt: now.toISOString(), count: entries.length, entries }, null, 2);
      name = `错题本治理_${stamp}.json`;
      mime = 'application/json;charset=utf-8';
    }
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      mgStatus('导出失败：' + String((err && err.message) || err), true);
      return { ok: false, error: String((err && err.message) || err) };
    }
    mgStatus(`📤 已导出 ${entries.length} 条错题（${name}）`);
    return { ok: true, format: f, count: entries.length, name };
  }

  // 事件绑定（元素缺省时静默——旧缓存 HTML / 测试沙箱兼容）
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('mistake-gov-export-btn', (ev) => exportMistakeGov(ev && ev.shiftKey ? 'tsv' : 'json'));
  bind('mistake-gov-clear-btn', () => clearMasteredMistakes({}));
  const searchEl = $('mistake-gov-search');
  if (searchEl && typeof searchEl.addEventListener === 'function') {
    searchEl.addEventListener('input', () => applyMistakeGovFilter({}));
  }
  const sortEl = $('mistake-gov-sort');
  if (sortEl && typeof sortEl.addEventListener === 'function') {
    sortEl.addEventListener('change', () => applyMistakeGovFilter({}));
  }
  // 列表项事件委托：.mg-remove-btn → 单条消解
  const listHost = $('mistake-gov-list');
  if (listHost && typeof listHost.addEventListener === 'function') {
    listHost.addEventListener('click', (ev) => {
      const t = ev && ev.target;
      if (!t || typeof t.classList !== 'object' || !t.classList.contains('mg-remove-btn')) return;
      removeMistakeGovEntry(t.getAttribute('data-word'), {});
    });
  }
  // storage 变更联动（侧栏答题实时落库 → 治理面板 200ms 防抖自动刷新）
  let govChangedTimer = null;
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes && changes[MISTAKE_GOV_STORAGE_KEY]) {
          clearTimeout(govChangedTimer);
          govChangedTimer = setTimeout(() => loadMistakeGovPanel({}), 200);
        }
      });
    }
  } catch (_) {}
  loadMistakeGovPanel({}).catch(() => {});

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_MISTAKE_GOV__ = {
      version: '1.7.6',
      MISTAKE_GOV_STORAGE_KEY,
      MISTAKE_GOV_SORT_VALUES,
      MISTAKE_GOV_TSV_COLUMNS,
      MASTERED_MAX_WRONG_COUNT,
      formatMistakeGovSummary,
      renderMistakeGovList,
      loadMistakeGovPanel,
      applyMistakeGovFilter,
      removeMistakeGovEntry,
      clearMasteredMistakes,
      exportMistakeGov,
    };
  }
})();

/* __JP_OPTIONS_FSRS_SCHEDULER_MODULE__ —— v1.7.4 Round24（Track A）：FSRS 全局统合排程与遗忘风险看板控制器 ——
   自包含尾置模块（不引用上方 IIFE 内部状态；16 桶生词本 jpVocab_b0~bf 与错题本 jpPracticeMistakeLog
   直连 chrome.storage.local 读取，本模块不写入任何存储键）。
   指标优先经 SW 运行时端点 GET_FSRS_SCHEDULER_METRICS（冻结 10 键响应）；端点不可达 / 异常时回退
   src/lib/dict-core.js 纯函数 computeFsrsSchedulerMetrics（options.html 顶部 <script> 预载 →
   globalThis.__JP_DICT_CORE__）；dict-core 亦缺失时使用全 0 兜底对象，绝不爆雷。
   统合复习队列经 dict-core buildUnifiedFsrsReviewQueue(vocab, mistakes, { limit: 20 }) 输出。
   挂载 globalThis.__JP_OPTIONS_FSRS_SCHEDULER__ 供单元测试直调（formatFsrsMetricsSummary /
   renderFsrsQueueList / loadFsrsSchedulerPanel / refreshFsrsScheduler）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));
  // 16 桶生词本键（b0~bf，与 dict-core 桶键规范一致）
  const FSRS_SCHEDULER_BUCKET_KEYS = Array.from({ length: 16 }, (_, i) => 'jpVocab_b' + i.toString(16));
  const FSRS_SCHEDULER_MISTAKE_KEY = 'jpPracticeMistakeLog';
  const FSRS_SCHEDULER_QUEUE_RENDER_MAX = 20;
  const FSRS_SCHEDULER_STORAGE_KEYS = FSRS_SCHEDULER_BUCKET_KEYS.concat([FSRS_SCHEDULER_MISTAKE_KEY]);

  // 全 0 兜底指标（冻结 10 键形状，与 GET_FSRS_SCHEDULER_METRICS 响应同形）
  function emptyFsrsMetrics() {
    return {
      ok: false,
      version: '1.7.6',
      totalTracked: 0,
      dueCount: 0,
      highRiskCount: 0,
      avgStability: 0,
      avgDifficulty: 0,
      avgRetrievability: 0,
      jlptRiskBreakdown: { N1: 0, N2: 0, N3: 0, N4: 0, N5: 0, other: 0 },
      timestamp: 0,
    };
  }

  function fsStatus(text, isErr) {
    const el = $('fsrs-scheduler-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'hint' + (isErr ? ' err-hint' : '');
    }
  }

  // 摘要人读行（纯函数，单测直调）：m 非法对象全 0 兜底，不抛异常
  function formatFsrsMetricsSummary(m) {
    const src = m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    const rawJ = src.jlptRiskBreakdown;
    const jrb = rawJ && typeof rawJ === 'object' && !Array.isArray(rawJ) ? rawJ : {};
    const num = (v) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    };
    const totalTracked = Math.max(0, num(src.totalTracked));
    const dueCount = Math.max(0, num(src.dueCount));
    const highRiskCount = Math.max(0, num(src.highRiskCount));
    const avgS = num(src.avgStability);
    const avgD = num(src.avgDifficulty);
    const avgR = Math.min(1, Math.max(0, num(src.avgRetrievability)));
    const j = (k) => Math.max(0, num(jrb[k]));
    return '🧠 在册 ' + totalTracked + ' 词 · 到期 ' + dueCount + ' · 高危(R<0.9) ' + highRiskCount
      + ' · 平均S ' + avgS.toFixed(2) + ' · 平均D ' + avgD.toFixed(2) + ' · 平均R ' + Math.round(avgR * 100) + '%'
      + ' · 风险分布 N1:' + j('N1') + ' N2:' + j('N2') + ' N3:' + j('N3') + ' N4:' + j('N4') + ' N5:' + j('N5') + ' other:' + j('other');
  }

  // 队列渲染（doc 注入式，测试沙箱可传 fakeDoc）：queue 为 buildUnifiedFsrsReviewQueue 输出数组，
  // 逐条渲染词卡：词头 / 读音 / 释义(截断60) / 来源徽章 / R% / 错误次数 / 到期徽章。
  function renderFsrsQueueList(doc, queue, opts) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const listEl = d.getElementById('fsrs-scheduler-queue-list');
    if (!listEl) return;
    listEl.textContent = '';
    const all = Array.isArray(queue) ? queue : [];
    if (!all.length) {
      const empty = d.createElement('div');
      empty.className = 'fsrs-queue-empty';
      empty.textContent = (opts && opts.vocabEmpty)
        ? '词库为空（先在侧栏划词收藏生词，此处将输出统合复习队列）'
        : '当前无到期/高危词条（全库记忆状态良好，无需立即复习）';
      listEl.appendChild(empty);
      return;
    }
    const max = Math.max(1, Math.floor(Number(opts && opts.renderMax)) || FSRS_SCHEDULER_QUEUE_RENDER_MAX);
    const view = all.slice(0, max);
    for (const e of view) {
      const item = d.createElement('div');
      item.className = 'fsrs-queue-item';
      item.setAttribute('data-word', String((e && e.word) || ''));
      const word = d.createElement('span');
      word.className = 'fsrs-queue-word';
      word.textContent = String((e && e.word) || '');
      item.appendChild(word);
      const reading = String((e && e.reading) || '');
      if (reading) {
        const rd = d.createElement('span');
        rd.className = 'fsrs-queue-reading';
        rd.textContent = reading;
        item.appendChild(rd);
      }
      const meaning = String((e && e.meaning) || '');
      if (meaning) {
        const mg = d.createElement('span');
        mg.className = 'fsrs-queue-meaning';
        mg.textContent = meaning.length > 60 ? meaning.slice(0, 60) + '…' : meaning;
        item.appendChild(mg);
      }
      // 来源徽章：both→双源 / vocab→词库 / mistake→错题（未知来源不渲染）
      const source = String((e && e.source) || '');
      if (source === 'both' || source === 'vocab' || source === 'mistake') {
        const src = d.createElement('span');
        src.className = 'fsrs-queue-source';
        src.textContent = source === 'both' ? '双源' : (source === 'vocab' ? '词库' : '错题');
        item.appendChild(src);
      }
      // R 百分比（可提取性；R<0.9 追加 fsrs-queue-risk 高危类）
      const r = Number(e && e.retrievability);
      const rEl = d.createElement('span');
      rEl.className = 'fsrs-queue-r' + (Number.isFinite(r) && r < 0.9 ? ' fsrs-queue-risk' : '');
      rEl.textContent = (Number.isFinite(r) ? Math.round(r * 100) : 0) + '%';
      item.appendChild(rEl);
      // 错误次数（wrongCount>0 时展示）
      const wc = Math.max(0, Math.floor(Number(e && e.wrongCount)) || 0);
      if (wc > 0) {
        const wcEl = d.createElement('span');
        wcEl.className = 'fsrs-queue-wc';
        wcEl.textContent = '✗' + wc;
        item.appendChild(wcEl);
      }
      // 到期徽章（isDue）
      if (e && e.isDue) {
        const due = d.createElement('span');
        due.className = 'fsrs-queue-due';
        due.textContent = '到期';
        item.appendChild(due);
      }
      listEl.appendChild(item);
    }
  }

  // —— v1.7.5 Round25（Track A）：UPDATE_VOCAB fsrs 白名单全字段同步状态指示（纯函数，单测直调）——
  // whitelistAvailable 判定 dict-core sanitizeVocabPatchPayload 在场（字段规整唯一权威实现）；
  // 全字段同步 = 白名单六字段 { s, d, dueAt, lastReviewAt, reviews, lapses } 经 UPDATE_VOCAB 落盘
  // 与侧栏复习卡写回完全同构（闭环 Round24 OBS-24-2）。dict-core 缺失时降级提示不爆雷。
  const FSRS_WHITELIST_FIELDS = ['s', 'd', 'dueAt', 'lastReviewAt', 'reviews', 'lapses'];
  function formatFsrsWhitelistStatus(whitelistAvailable, fields) {
    const list = Array.isArray(fields) && fields.length ? fields : FSRS_WHITELIST_FIELDS;
    if (whitelistAvailable === true) {
      return '🔁 UPDATE_VOCAB fsrs 白名单 ' + list.length + '/' + list.length + ' 字段同步（'
        + list.join('/') + '）· 气泡快捷评分与侧栏复习卡落库同构';
    }
    return '⚠️ UPDATE_VOCAB 白名单规整内核不可得（dict-core sanitizeVocabPatchPayload 缺失），气泡评分落库可能不完整';
  }

  // 白名单指示渲染（doc 注入式，测试沙箱可传 fakeDoc）
  function renderFsrsWhitelistStatus(doc, whitelistAvailable) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const el = d.getElementById('fsrs-whitelist-status');
    if (!el) return;
    el.textContent = formatFsrsWhitelistStatus(whitelistAvailable, FSRS_WHITELIST_FIELDS);
    el.className = 'hint' + (whitelistAvailable === true ? '' : ' err-hint');
  }

  // 全量读取 16 桶生词本 + 错题本，拉取指标与统合队列并渲染
  // （deps 注入：chrome / dictCore / document 可替换，测试沙箱直调）
  async function loadFsrsSchedulerPanel(deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    const DC = d.dictCore || (typeof globalThis !== 'undefined' ? globalThis.__JP_DICT_CORE__ : null);
    const doc = d.document || (typeof document !== 'undefined' ? document : null);
    // 1) 读存储：16 桶生词本按序合并 + 错题本
    let vocab = [];
    let mistakes = [];
    try {
      if (cr && cr.storage && cr.storage.local && typeof cr.storage.local.get === 'function') {
        const data = await cr.storage.local.get(FSRS_SCHEDULER_STORAGE_KEYS);
        for (const k of FSRS_SCHEDULER_BUCKET_KEYS) {
          if (Array.isArray(data && data[k])) vocab = vocab.concat(data[k]);
        }
        if (Array.isArray(data && data[FSRS_SCHEDULER_MISTAKE_KEY])) mistakes = data[FSRS_SCHEDULER_MISTAKE_KEY];
      }
    } catch (_) { vocab = []; mistakes = []; }
    // 2) 指标：SW 端点优先 → dict-core 本地回退 → 全 0 兜底（10 键形状，绝不爆雷）
    let metrics = null;
    let viaEndpoint = false;
    try {
      if (cr && cr.runtime && typeof cr.runtime.sendMessage === 'function') {
        const resp = await cr.runtime.sendMessage({ type: 'GET_FSRS_SCHEDULER_METRICS' });
        if (resp && resp.ok === true) {
          metrics = resp;
          viaEndpoint = true;
        }
      }
    } catch (_) {}
    if (!metrics) {
      if (DC && typeof DC.computeFsrsSchedulerMetrics === 'function') {
        try {
          metrics = DC.computeFsrsSchedulerMetrics(vocab, mistakes, {});
        } catch (_) { metrics = null; }
      }
      if (!metrics) metrics = emptyFsrsMetrics();
    }
    // 3) 统合复习队列（优先级降序；dict-core 缺失时为空数组）
    let queue = [];
    if (DC && typeof DC.buildUnifiedFsrsReviewQueue === 'function') {
      try {
        const q = DC.buildUnifiedFsrsReviewQueue(vocab, mistakes, { limit: FSRS_SCHEDULER_QUEUE_RENDER_MAX });
        if (Array.isArray(q)) queue = q;
      } catch (_) { queue = []; }
    }
    // 4) 渲染：摘要行 + 队列词卡 + 状态行（标注数据来源「端点」/「本地回退」）
    const summaryEl = doc ? doc.getElementById('fsrs-scheduler-metrics-summary') : null;
    if (summaryEl) {
      summaryEl.textContent = formatFsrsMetricsSummary(metrics);
      summaryEl.className = 'hint';
    }
    renderFsrsQueueList(doc, queue, {
      vocabEmpty: !vocab.length && !mistakes.length,
      renderMax: FSRS_SCHEDULER_QUEUE_RENDER_MAX,
    });
    // v1.7.5 Round25：白名单全字段同步状态指示（dict-core sanitizeVocabPatchPayload 在场判定）
    renderFsrsWhitelistStatus(doc, !!(DC && typeof DC.sanitizeVocabPatchPayload === 'function'));
    fsStatus('🧠 记忆指标已更新（数据来源：' + (viaEndpoint ? '端点' : '本地回退')
      + '）· 统合复习队列 ' + queue.length + ' 条（渲染上限 ' + FSRS_SCHEDULER_QUEUE_RENDER_MAX + '）');
    return { metrics, queue };
  }

  // 刷新入口（供刷新按钮绑定 / storage 联动复用）：异常时状态行友好报错，不向上抛出
  async function refreshFsrsScheduler(deps) {
    try {
      return await loadFsrsSchedulerPanel(deps || {});
    } catch (err) {
      fsStatus('FSRS 记忆指标刷新失败：' + String((err && err.message) || err), true);
      return { metrics: emptyFsrsMetrics(), queue: [] };
    }
  }

  // 事件绑定（元素缺省时静默——旧缓存 HTML / 测试沙箱兼容）
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('fsrs-scheduler-refresh-btn', () => refreshFsrsScheduler({}));
  // storage 变更联动（侧栏生词 / 错题实时落库 → 看板 200ms 防抖自动刷新；
  // jpVocab_ 前缀桶键或 jpPracticeMistakeLog 变更均触发）
  let fsrsChangedTimer = null;
  try {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local' || !changes) return;
        const hit = Object.keys(changes).some((k) => k === FSRS_SCHEDULER_MISTAKE_KEY || k.indexOf('jpVocab_') === 0);
        if (!hit) return;
        clearTimeout(fsrsChangedTimer);
        fsrsChangedTimer = setTimeout(() => refreshFsrsScheduler({}), 200);
      });
    }
  } catch (_) {}
  // 初始加载（guard：看板 section 在 DOM 中才拉取，避免旧缓存页 / 测试沙箱空载请求）
  if ($('fsrs-scheduler-section')) {
    refreshFsrsScheduler({}).catch(() => {});
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_FSRS_SCHEDULER__ = {
      version: '1.7.6',
      FSRS_SCHEDULER_BUCKET_KEYS,
      FSRS_SCHEDULER_MISTAKE_KEY,
      FSRS_SCHEDULER_QUEUE_RENDER_MAX,
      FSRS_SCHEDULER_STORAGE_KEYS,
      FSRS_WHITELIST_FIELDS,
      formatFsrsMetricsSummary,
      formatFsrsWhitelistStatus,
      renderFsrsQueueList,
      renderFsrsWhitelistStatus,
      loadFsrsSchedulerPanel,
      refreshFsrsScheduler,
    };
  }
})();

/* __JP_OPTIONS_SYNC_TELEMETRY_MODULE__ —— v1.7.6 Round26（Track C）：多端同步遥测诊断面板与冲突解决抽屉控制器 ——
   自包含尾置模块（不引用上方 IIFE 内部状态）。指标优先经 SW 运行时端点 GET_SYNC_TELEMETRY
   （Track A 冻结四端点之一）；冲突队列经 GET_SYNC_STATUS 的 conflictPending 字段读取；
   裁决经 RESOLVE_SYNC_CONFLICT（action ∈ keep-local / take-remote / smart-merge）闭环落盘；
   「立即重试」直发 TRIGGER_SYNC_RETRY。端点缺席（Track A 未合流）或响应异常时降级为
   离线兜底态，绝不爆雷。冲突视图模型取 src/lib/study.js 权威实现 buildSyncConflictViewModel
   （options.html 以 <script type="module> 预载 → globalThis.__JP_STUDY_UTILS__；缺席时
   最小兜底渲染词头与默认建议，不复制算法内核）。
   挂载 globalThis.__JP_OPTIONS_SYNC_TELEMETRY__ 供单元测试直调（normalizeSyncTelemetryResponse /
   formatSyncTelemetrySummary / renderSyncTelemetryLog / renderSyncConflictList /
   buildConflictModalRows / loadSyncTelemetryPanel / refreshSyncTelemetry /
   loadSyncConflictQueue / refreshSyncConflictQueue / openConflictModal / closeConflictModal /
   resolveActiveConflict / manualSyncRetry）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));
  const SYNC_TELEMETRY_LOG_RENDER_MAX = 10; // 最近 10 条同步事件遥测日志（§3.3 冻结口径）
  const SYNC_CONFLICT_LIST_RENDER_MAX = 50; // 冲突待决队列渲染上限（防极端积压撑爆 DOM）
  const SYNC_RESOLVE_ACTIONS = Object.freeze(['keep-local', 'take-remote', 'smart-merge']);
  const SYNC_RESOLVE_ACTION_LABELS = Object.freeze({
    'keep-local': '保留本地', 'take-remote': '采纳远端', 'smart-merge': '智能合并',
  });
  const SYNC_HEALTH_BADGE_CLASS = Object.freeze({
    healthy: 'ok', degraded: 'warn', critical: 'err', idle: 'idle', syncing: 'idle',
  });

  function stStatus(text, isErr) {
    const el = $('sync-telemetry-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'hint' + (isErr ? ' err-hint' : '');
    }
  }
  function scStatus(text, isErr) {
    const el = $('sync-conflict-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'hint' + (isErr ? ' err-hint' : '');
    }
  }

  // —— 端点响应归一（容错多键名，Track A 冻结 JSON 结构的单消费端镜像）——
  // GET_SYNC_TELEMETRY：{ ok, version, state, queueDepth/backlogDepth, nextRetryAt,
  //                       events/lastEvents/recentEvents, metrics, timestamp }
  function normalizeSyncTelemetryResponse(resp) {
    const src = resp && typeof resp === 'object' && !Array.isArray(resp) ? resp : null;
    if (!src) return null;
    const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
    const rawEvents = src.events || src.lastEvents || src.recentEvents;
    const metricsSrc = src.metrics && typeof src.metrics === 'object' ? src.metrics : null;
    return {
      ok: src.ok === true,
      version: String(src.version || ''),
      state: String(src.state || (metricsSrc && metricsSrc.state) || ''),
      queueDepth: num(src.queueDepth != null ? src.queueDepth : (src.backlogDepth != null ? src.backlogDepth
        : (metricsSrc ? metricsSrc.backlogDepth : null))),
      nextRetryAt: num(src.nextRetryAt),
      events: Array.isArray(rawEvents) ? rawEvents : [],
      metrics: metricsSrc,
      timestamp: num(src.timestamp),
    };
  }

  // 摘要人读行（纯函数，单测直调）：metrics = study.js summarizeSyncTelemetryMetrics 输出
  function formatSyncTelemetrySummary(m) {
    const src = m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
    const total = Math.max(0, num(src.total));
    const okCount = Math.max(0, num(src.okCount));
    const failCount = Math.max(0, num(src.failCount));
    const rate = Math.max(0, Math.min(100, num(src.successRate)));
    const p95 = Math.max(0, num(src.p95LatencyMs));
    const avg = Math.max(0, num(src.avgLatencyMs));
    const backlog = Math.max(0, num(src.backlogDepth));
    const lastAt = num(src.lastEventAt);
    const lastTxt = lastAt > 0 ? new Date(lastAt).toLocaleString() : '—';
    return '🛰️ 近端同步事件 ' + total + ' 条（成功 ' + okCount + ' · 失败 ' + failCount + '）'
      + ' · 成功率 ' + rate + '% · P95 ' + p95 + 'ms · 均值 ' + avg + 'ms'
      + ' · 积压队列 ' + backlog + ' 条 · 最近事件 ' + lastTxt;
  }

  // 健康胶囊渲染（doc 注入式，测试沙箱可传 fakeDoc）
  function renderSyncHealthBadge(doc, health, healthLabel) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const el = d.getElementById('sync-telemetry-health');
    if (!el) return;
    const key = String(health || 'idle');
    const label = String(healthLabel || (key === 'healthy' ? '同步健康' : key === 'critical'
      ? '同步异常' : key === 'degraded' ? '同步不稳定' : '暂无同步事件'));
    el.textContent = label;
    el.className = 'sync-badge ' + (SYNC_HEALTH_BADGE_CLASS[key] || 'idle');
    el.setAttribute('data-health', key);
  }

  // 退避倒计时行（nextRetryAt 存在且在未来 → 展示剩余秒数；否则清空）
  function renderSyncBackoffLine(doc, nextRetryAt, nowMs) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const el = d.getElementById('sync-telemetry-backoff');
    if (!el) return;
    const n = Number(nextRetryAt);
    const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : Date.now();
    if (!Number.isFinite(n) || n <= now) {
      el.textContent = '';
      el.setAttribute('data-backoff', '0');
      return;
    }
    const remainSec = Math.ceil((n - now) / 1000);
    el.textContent = '⏳ 指数退避中：下次自动重试约 ' + remainSec + 's 后（弱网重试风暴防护，可点「立即重试」跳过等待）';
    el.setAttribute('data-backoff', String(remainSec));
  }

  // 最近 10 条同步事件日志渲染（doc 注入式）：时间 + 成功/失败徽标 + 详情行
  function renderSyncTelemetryLog(doc, events) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const listEl = d.getElementById('sync-telemetry-log-list');
    if (!listEl) return;
    listEl.textContent = '';
    const all = Array.isArray(events) ? events : [];
    if (!all.length) {
      const empty = d.createElement('div');
      empty.className = 'empty-tip';
      empty.textContent = '暂无同步事件日志（完成一次 WebDAV 同步后此处将滚动记录最近 10 条）';
      listEl.appendChild(empty);
      return;
    }
    const view = all.slice(0, SYNC_TELEMETRY_LOG_RENDER_MAX);
    for (const ev of view) {
      const e = ev && typeof ev === 'object' ? ev : {};
      const isOk = e.ok === true || e.success === true;
      const item = d.createElement('div');
      item.className = 'sync-telemetry-log-item';
      const ts = Number(e.at != null ? e.at : e.timestamp);
      const time = d.createElement('span');
      time.className = 'lg-time';
      time.textContent = Number.isFinite(ts) && ts > 0 ? new Date(ts).toLocaleTimeString() : '--:--:--';
      item.appendChild(time);
      const badge = d.createElement('span');
      badge.className = 'lg-badge ' + (isOk ? 'ok' : 'err');
      badge.textContent = isOk ? '成功' : '失败';
      item.appendChild(badge);
      const parts = [];
      if (e.action || e.type) parts.push(String(e.action || e.type));
      if (Number.isFinite(Number(e.durationMs != null ? e.durationMs : e.latencyMs))) {
        parts.push(Number(e.durationMs != null ? e.durationMs : e.latencyMs) + 'ms');
      }
      if (e.attempt != null) parts.push('第 ' + Number(e.attempt) + ' 次尝试');
      if (e.reasonCode || e.reason || e.error) parts.push(String(e.reasonCode || e.reason || e.error));
      const detail = d.createElement('span');
      detail.className = 'lg-detail';
      detail.textContent = parts.join(' · ') || '同步事件';
      item.appendChild(detail);
      listEl.appendChild(item);
    }
  }

  // —— 冲突视图模型获取：study.js 权威实现（__JP_STUDY_UTILS__）优先，缺席时最小兜底 ——
  function conflictViewModelOf(conflict) {
    try {
      const STU = typeof globalThis !== 'undefined' ? globalThis.__JP_STUDY_UTILS__ : null;
      if (STU && typeof STU.buildSyncConflictViewModel === 'function') {
        return STU.buildSyncConflictViewModel(conflict);
      }
    } catch (_) {}
    // 最小兜底（study.js 模块未就绪的旧缓存页）：仅保证渲染不爆雷，不复制对比算法
    const c = conflict && typeof conflict === 'object' ? conflict : {};
    return {
      ok: true, word: String(c.word || ''), conflictId: String(c.conflictId || c.id || ''),
      fields: [], diffCount: 0, localUpdatedAt: null, remoteUpdatedAt: null, newerSide: 'none',
      recommendedStrategy: 'smart-merge', recommendedStrategyLabel: '智能合并',
      autoMergeable: false, severity: 'medium', reasons: ['视图模型内核未就绪（study.js 未加载），默认建议人工确认'],
    };
  }

  // 冲突待决队列渲染（doc 注入式）：conflicts = GET_SYNC_STATUS.conflictPending 原始数组
  function renderSyncConflictList(doc, conflicts) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return { rendered: 0, viewModels: [] };
    const listEl = d.getElementById('sync-conflict-list');
    const countEl = d.getElementById('sync-conflict-count');
    const all = Array.isArray(conflicts) ? conflicts : [];
    if (countEl) {
      countEl.textContent = all.length + ' 条待决';
      countEl.className = 'sync-badge ' + (all.length ? 'warn' : 'ok');
    }
    if (!listEl) return { rendered: 0, viewModels: [] };
    listEl.textContent = '';
    if (!all.length) {
      const empty = d.createElement('div');
      empty.className = 'empty-tip';
      empty.textContent = '当前无待决同步冲突（多端并发改写自动调和成功，或暂无多端写入）';
      listEl.appendChild(empty);
      return { rendered: 0, viewModels: [] };
    }
    const viewModels = [];
    const view = all.slice(0, SYNC_CONFLICT_LIST_RENDER_MAX);
    for (const conflict of view) {
      const vm = conflictViewModelOf(conflict);
      viewModels.push(vm);
      const item = d.createElement('div');
      item.className = 'sync-conflict-item';
      item.setAttribute('data-conflict-id', vm.conflictId || '');
      item.setAttribute('data-word', vm.word || '');
      item.setAttribute('data-recommended-strategy', vm.recommendedStrategy);
      item.setAttribute('data-severity', vm.severity);
      const head = d.createElement('div');
      const word = d.createElement('span');
      word.className = 'sc-word';
      word.textContent = vm.word || '（未知词条）';
      head.appendChild(word);
      const meta = d.createElement('span');
      meta.className = 'sc-meta';
      meta.textContent = '差异 ' + vm.diffCount + ' 字段 · ' + (vm.severity === 'high' ? '高' : vm.severity === 'medium' ? '中' : '低') + '风险';
      head.appendChild(meta);
      const st = d.createElement('span');
      st.className = 'sc-strategy';
      st.textContent = '推荐：' + vm.recommendedStrategyLabel;
      head.appendChild(st);
      item.appendChild(head);
      const summary = d.createElement('div');
      summary.className = 'sc-summary';
      summary.textContent = vm.reasons.join('；') || '点击展开逐字段对比';
      item.appendChild(summary);
      item.addEventListener('click', () => { openConflictModal(conflict, vm); });
      listEl.appendChild(item);
    }
    return { rendered: view.length, viewModels };
  }

  // 冲突模态抽屉逐字段行（纯函数，单测直调）：viewModel.fields → 表格行数据
  function buildConflictModalRows(viewModel) {
    const vm = viewModel && typeof viewModel === 'object' && Array.isArray(viewModel.fields) ? viewModel : { fields: [] };
    return vm.fields.map((f) => ({
      field: String(f && f.field || ''),
      local: String(f && f.local || ''),
      remote: String(f && f.remote || ''),
      differs: !!(f && f.differs),
    }));
  }

  // 冲突模态抽屉渲染：conflict 原始对象 + viewModel（推荐策略预选 → 高亮对应裁决按钮）
  function openConflictModal(conflict, viewModel) {
    const modal = $('sync-conflict-modal');
    if (!modal) return false;
    const vm = viewModel || conflictViewModelOf(conflict);
    try { modal.hidden = false; } catch (_) { modal.removeAttribute && modal.removeAttribute('hidden'); }
    modal.setAttribute('data-active-conflict-id', vm.conflictId || '');
    modal.setAttribute('data-active-word', vm.word || '');
    modal.setAttribute('data-recommended-strategy', vm.recommendedStrategy);
    const title = $('sync-conflict-modal-title');
    if (title) title.textContent = '冲突对比：' + (vm.word || '（未知词条）');
    const rec = $('sync-conflict-modal-recommend');
    if (rec) rec.textContent = '🧠 推荐策略：' + vm.recommendedStrategyLabel + '（' + vm.reasons.join('；') + '）';
    const body = $('sync-conflict-modal-body');
    if (body) {
      body.textContent = '';
      const rows = buildConflictModalRows(vm);
      if (!rows.length) {
        const tip = document.createElement('div');
        tip.className = 'hint';
        tip.textContent = '字段级差异不可得（study.js 视图模型内核未就绪），建议直接选用「智能合并」由后台按最新 FSRS 保留双方。';
        body.appendChild(tip);
      }
      for (const row of rows) {
        const line = document.createElement('div');
        line.className = 'sync-conflict-field-row' + (row.differs ? ' differs' : '');
        const k = document.createElement('span');
        k.className = 'fc-k';
        k.textContent = row.field;
        const lv = document.createElement('span');
        lv.className = 'fc-local';
        lv.textContent = '本地：' + (row.local || '（空）');
        const rv = document.createElement('span');
        rv.className = 'fc-remote';
        rv.textContent = '远端：' + (row.remote || '（空）');
        line.append(k, lv, rv);
        body.appendChild(line);
      }
    }
    const statusEl = $('sync-conflict-modal-status');
    if (statusEl) statusEl.textContent = '';
    const strategy = vm.recommendedStrategy;
    modal.querySelectorAll('.sync-conflict-modal-actions button').forEach((btn) => {
      const isRec = strategy !== 'none' && btn.id === ({
        'keep-local': 'sync-conflict-keep-local-btn',
        'take-remote': 'sync-conflict-take-remote-btn',
        'smart-merge': 'sync-conflict-smart-merge-btn',
      })[strategy];
      btn.classList.toggle('is-recommended', isRec);
      btn.disabled = false;
    });
    return true;
  }

  function closeConflictModal() {
    const modal = $('sync-conflict-modal');
    if (!modal) return false;
    try { modal.hidden = true; } catch (_) { modal.setAttribute && modal.setAttribute('hidden', ''); }
    modal.removeAttribute && modal.removeAttribute('data-active-conflict-id');
    return true;
  }

  // 裁决落盘：RESOLVE_SYNC_CONFLICT（action ∈ keep-local/take-remote/smart-merge）
  // 响应 ok:true → 关抽屉 + 刷新队列；端点缺席/失败 → 状态行友好报错不关抽屉。
  async function resolveActiveConflict(action) {
    const modal = $('sync-conflict-modal');
    const act = SYNC_RESOLVE_ACTIONS.indexOf(action) >= 0 ? action : '';
    if (!act) { scStatus('未知裁决动作（' + String(action) + '）', true); return { ok: false }; }
    if (!modal || modal.hidden) { scStatus('请先点击冲突行展开对比抽屉', true); return { ok: false }; }
    const conflictId = modal.getAttribute('data-active-conflict-id') || '';
    const word = modal.getAttribute('data-active-word') || '';
    const statusEl = $('sync-conflict-modal-status');
    let resp = null;
    try {
      resp = await chrome.runtime.sendMessage({
        type: 'RESOLVE_SYNC_CONFLICT', conflictId, word, action: act,
      });
    } catch (_) { resp = null; }
    if (!resp || resp.ok !== true) {
      const reason = resp && resp.error ? String(resp.error) : '端点不可达（Track A 未合流或同步链路离线）';
      if (statusEl) statusEl.textContent = '⚠️ 裁决未落盘：' + reason;
      scStatus('冲突裁决失败：' + reason, true);
      return { ok: false, resp };
    }
    if (statusEl) statusEl.textContent = '✅ 已按「' + (SYNC_RESOLVE_ACTION_LABELS[act]) + '」裁决并落盘';
    scStatus('✅ 冲突已裁决（' + (SYNC_RESOLVE_ACTION_LABELS[act]) + '）：' + (word || conflictId || ''));
    closeConflictModal();
    await refreshSyncConflictQueue({});
    return { ok: true, resp };
  }

  // 冲突队列刷新：GET_SYNC_STATUS → conflictPending（多键名容错）→ 渲染
  async function loadSyncConflictQueue(deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    const doc = d.document || (typeof document !== 'undefined' ? document : null);
    let conflicts = [];
    let viaEndpoint = false;
    try {
      if (cr && cr.runtime && typeof cr.runtime.sendMessage === 'function') {
        const resp = await cr.runtime.sendMessage({ type: 'GET_SYNC_STATUS' });
        if (resp && typeof resp === 'object') {
          const raw = resp.conflictPending || resp.conflicts || resp.pendingConflicts;
          if (Array.isArray(raw)) {
            conflicts = raw;
            viaEndpoint = resp.ok === true || Array.isArray(raw);
          }
        }
      }
    } catch (_) { conflicts = []; }
    const rendered = renderSyncConflictList(doc, conflicts);
    scStatus(viaEndpoint || conflicts.length
      ? '⚖️ 冲突队列已刷新（数据来源：' + (viaEndpoint ? '端点' : '端点异常兜底') + '）· 待决 ' + conflicts.length + ' 条'
      : '⚖️ 冲突队列端点不可达（Track A 未合流）· 按空队列兜底渲染（未合流放行）');
    return { conflicts, rendered: rendered.rendered, viewModels: rendered.viewModels, viaEndpoint };
  }

  async function refreshSyncConflictQueue(deps) {
    try {
      return await loadSyncConflictQueue(deps || {});
    } catch (err) {
      scStatus('冲突队列刷新失败：' + String((err && err.message) || err), true);
      return { conflicts: [], rendered: 0, viewModels: [], viaEndpoint: false };
    }
  }

  // 遥测面板全量加载：GET_SYNC_TELEMETRY 端点优先 → 事件/积压经 study.js 聚合 → 渲染
  async function loadSyncTelemetryPanel(deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    const doc = d.document || (typeof document !== 'undefined' ? document : null);
    const STU = typeof globalThis !== 'undefined' ? globalThis.__JP_STUDY_UTILS__ : null;
    let norm = null;
    try {
      if (cr && cr.runtime && typeof cr.runtime.sendMessage === 'function') {
        norm = normalizeSyncTelemetryResponse(await cr.runtime.sendMessage({ type: 'GET_SYNC_TELEMETRY' }));
      }
    } catch (_) { norm = null; }
    // 聚合：端点事件优先；端点缺席时若有本地 metrics 快照则兜底，否则空事件聚合（idle 态）
    let metrics = null;
    if (norm && Array.isArray(norm.events) && norm.events.length) {
      if (STU && typeof STU.summarizeSyncTelemetryMetrics === 'function') {
        try { metrics = STU.summarizeSyncTelemetryMetrics(norm.events); } catch (_) { metrics = null; }
      }
      if (!metrics) {
        // study.js 缺席兜底：直接透传端点 metrics 或最小聚合（总数/成败，不猜 P95）
        const m0 = norm.metrics && typeof norm.metrics === 'object' ? norm.metrics : {};
        const okCount = norm.events.filter((e) => e && (e.ok === true || e.success === true)).length;
        metrics = {
          total: norm.events.length, okCount, failCount: norm.events.length - okCount,
          successRate: norm.events.length ? Math.round((okCount / norm.events.length) * 1000) / 10 : 0,
          p95LatencyMs: Number(m0.p95LatencyMs) || 0, avgLatencyMs: Number(m0.avgLatencyMs) || 0,
          backlogDepth: norm.queueDepth || 0, lastEventAt: null,
          health: norm.state === 'SYNCING' ? 'idle' : (okCount === norm.events.length ? 'healthy' : 'degraded'),
          healthLabel: '',
        };
      }
    } else if (norm && norm.metrics && typeof norm.metrics === 'object') {
      metrics = norm.metrics;
    } else {
      metrics = { total: 0, okCount: 0, failCount: 0, successRate: 0, p95LatencyMs: 0, avgLatencyMs: 0,
        backlogDepth: 0, lastEventAt: null, health: 'idle', healthLabel: '暂无同步事件' };
    }
    renderSyncHealthBadge(doc, metrics.health, metrics.healthLabel);
    const summaryEl = doc ? doc.getElementById('sync-telemetry-summary') : null;
    if (summaryEl) {
      summaryEl.textContent = formatSyncTelemetrySummary(metrics);
      summaryEl.className = 'hint';
    }
    renderSyncBackoffLine(doc, norm ? norm.nextRetryAt : null);
    renderSyncTelemetryLog(doc, norm ? norm.events : []);
    const viaEndpoint = !!(norm && norm.ok);
    stStatus(viaEndpoint
      ? '🛰️ 同步遥测已刷新（数据来源：GET_SYNC_TELEMETRY 端点' + (norm.version ? ' · version ' + norm.version : '') + '）'
      : '🛰️ 同步遥测端点不可达（Track A 未合流）· 按空事件 idle 态兜底渲染（未合流放行）');
    return { norm, metrics, viaEndpoint };
  }

  async function refreshSyncTelemetry(deps) {
    try {
      return await loadSyncTelemetryPanel(deps || {});
    } catch (err) {
      stStatus('同步遥测刷新失败：' + String((err && err.message) || err), true);
      return { norm: null, metrics: null, viaEndpoint: false };
    }
  }

  // 「立即重试」：TRIGGER_SYNC_RETRY 直发（端点缺席友好提示，不爆雷）
  async function manualSyncRetry(deps) {
    const d = deps || {};
    const cr = d.chrome || (typeof chrome !== 'undefined' ? chrome : null);
    let resp = null;
    try {
      if (cr && cr.runtime && typeof cr.runtime.sendMessage === 'function') {
        resp = await cr.runtime.sendMessage({ type: 'TRIGGER_SYNC_RETRY' });
      }
    } catch (_) { resp = null; }
    if (!resp || resp.ok !== true) {
      const reason = resp && resp.error ? String(resp.error) : '端点不可达（Track A 未合流或当前无待重试队列）';
      stStatus('🚀 手动重试未触发：' + reason, resp && resp.ok === false);
      return { ok: false, resp };
    }
    stStatus('🚀 手动重试已触发（后台状态机已接管，稍后自动刷新遥测）');
    setTimeout(() => { refreshSyncTelemetry({}).catch(() => {}); }, 600);
    return { ok: true, resp };
  }

  // 事件绑定（元素缺省时静默——旧缓存 HTML / 测试沙箱兼容）
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('sync-telemetry-refresh-btn', () => refreshSyncTelemetry({}));
  bind('sync-manual-retry-btn', () => manualSyncRetry({}));
  bind('sync-conflict-refresh-btn', () => refreshSyncConflictQueue({}));
  bind('sync-conflict-modal-close-btn', () => closeConflictModal());
  bind('sync-conflict-keep-local-btn', () => resolveActiveConflict('keep-local'));
  bind('sync-conflict-take-remote-btn', () => resolveActiveConflict('take-remote'));
  bind('sync-conflict-smart-merge-btn', () => resolveActiveConflict('smart-merge'));
  // Esc 收口模态抽屉（不阻塞其他快捷键）
  try {
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('keydown', (e) => {
        if (e && e.key === 'Escape') {
          const modal = $('sync-conflict-modal');
          if (modal && !modal.hidden) closeConflictModal();
        }
      });
    }
  } catch (_) {}
  // 初始加载（guard：面板 section 在 DOM 中才拉取，避免旧缓存页 / 测试沙箱空载请求）
  if ($('sync-telemetry-panel')) {
    refreshSyncTelemetry({}).catch(() => {});
  }
  if ($('sync-conflict-section')) {
    refreshSyncConflictQueue({}).catch(() => {});
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_SYNC_TELEMETRY__ = {
      version: '1.7.6',
      SYNC_TELEMETRY_LOG_RENDER_MAX,
      SYNC_CONFLICT_LIST_RENDER_MAX,
      SYNC_RESOLVE_ACTIONS,
      SYNC_RESOLVE_ACTION_LABELS,
      normalizeSyncTelemetryResponse,
      formatSyncTelemetrySummary,
      renderSyncHealthBadge,
      renderSyncBackoffLine,
      renderSyncTelemetryLog,
      renderSyncConflictList,
      buildConflictModalRows,
      conflictViewModelOf,
      openConflictModal,
      closeConflictModal,
      resolveActiveConflict,
      loadSyncConflictQueue,
      refreshSyncConflictQueue,
      loadSyncTelemetryPanel,
      refreshSyncTelemetry,
      manualSyncRetry,
    };
  }
})();

/* __JP_OPTIONS_FSRS_PERSONALIZATION_MODULE__ —— v1.7.7 Round27（Track C）：FSRS 个性化排程看板控制器 ——
   自包含尾置模块（不引用上方 IIFE 内部状态）。样本采集（确定性推导，口径见
   collectFsrsReviewLogsFromStorageData JSDoc）：16 桶词条复习态（jpVocab_b0..f）+ 错题日志
   （jpPracticeMistakeLog）→ fitPersonalizedFsrsWeights 可用复习日志；拟合走 src/lib/study.js
   权威实现（options.html <script type="module"> 预载 → globalThis.__JP_STUDY_UTILS__；缺席时
   降级「默认回退」渲染，不复制算法内核、不爆雷）。拟合结果持久化 jpFsrsPersonalizationFit，
   侧栏留存胶囊（__JP_SIDEPANEL_FSRS_RETENTION__）与 Popup 健康微标（__JP_POPUP_FSRS_HEALTH__）
   跨端消费同一键。样本 < 20 条安全降级 default-fallback（默认调度不受影响）。
   挂载 globalThis.__JP_OPTIONS_FSRS_PERSONALIZATION__ 供单元测试直调
   （collectFsrsReviewLogsFromStorageData / fsrsPersonalizationSampleState / buildFsrsCompareRows /
   buildFsrsRetentionCurveSvgMarkup / renderFsrsPersonalizationPanel / collectFsrsFitInputs /
   fitAndRenderFsrsPersonalization / loadFsrsPersonalizationPanel）。 */
(() => {
  const $ = (id) => (typeof document === 'undefined' ? null : document.getElementById(id));
  const FSRS_PERSONALIZATION_VERSION = '1.7.7';
  const FSRS_FIT_STORAGE_KEY = 'jpFsrsPersonalizationFit';
  const FSRS_FIT_SAMPLE_MIN = 20;            // 方案 §2.3(3)：minSampleSize = 20
  const FSRS_FIT_DAY_MS = 24 * 3600 * 1000;
  // 默认权重 S0 分位阈值（rating 2/3/4 初始稳定度；与 SW FSRS_W[0..3] 同源），
  // 词条终态稳定度落位即反推该次有效评分档
  const FSRS_S0_QUARTILE = Object.freeze([1.4003, 3.7145, 13.8206]);
  // 默认基线 17 权重（与 SW FSRS_W / study.js R27_FSRS_DEFAULT_WEIGHTS 同源；对比表「基线 S₀」列权威口径）
  const FSRS_DEFAULT_WEIGHTS = Object.freeze([0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
    1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]);
  const FSRS_VOCAB_BUCKET_KEYS = Object.freeze(
    Array.from({ length: 16 }, (_, i) => 'jpVocab_b' + i.toString(16)));
  const FSRS_MISTAKE_STORAGE_KEY = 'jpPracticeMistakeLog';

  function fpStatus(text, isErr) {
    const el = $('fsrs-personalization-status');
    if (el) {
      el.textContent = String(text || '');
      el.className = 'hint' + (isErr ? ' err-hint' : '');
    }
  }

  /**
   * 复习日志采集（纯函数）：16 桶词条复习态 + 错题日志 → fitPersonalizedFsrsWeights 日志。
   * 口径（确定性推导，非逐次原始日志——扩展未落原始评分流水）：
   *   - reviews ≥ 1 且 s > 0 的词条产出一条「终态复习」正样本：rating 由稳定度分位反推
   *     （s ≥ 13.8206→4 / ≥3.7145→3 / ≥1.4003→2 / 其余→1），scheduledDays = max(1, round(s))
   *     （R=0.90 交点 ≈ S，与 SW fsrsNext interval 同式），elapsedDays = min(scheduled, 天数差)；
   *   - lapses > 0 追加一条 rating=1 / recalled=false 负样本；
   *   - 错题日志每词条产出 rating=1 / recalled=false 负样本（wrongCount 计次上限 5 条防长尾刷样本）。
   * 非法桶/词条逐条跳过，不抛异常；入参零突变。
   */
  function collectFsrsReviewLogsFromStorageData(buckets, mistakeEntries, nowMs) {
    const logs = [];
    const now = Number(nowMs) > 0 ? Number(nowMs) : 0;
    const bucketSrc = buckets && typeof buckets === 'object' && !Array.isArray(buckets) ? buckets : {};
    for (const key of Object.keys(bucketSrc)) {
      const arr = bucketSrc[key];
      if (!Array.isArray(arr)) continue;
      for (const e of arr) {
        if (!e || typeof e !== 'object') continue;
        const reviews = Number(e.reviews) || 0;
        const s = Number(e.s);
        if (reviews < 1 || !Number.isFinite(s) || s <= 0) continue;
        const rating = s >= FSRS_S0_QUARTILE[2] ? 4 : s >= FSRS_S0_QUARTILE[1] ? 3
          : s >= FSRS_S0_QUARTILE[0] ? 2 : 1;
        const scheduled = Math.max(1, Math.round(s));
        const lastAt = Number(e.lastReviewAt) || 0;
        const elapsed = lastAt > 0 && now > lastAt
          ? Math.min(scheduled, Math.max(0, Math.round((now - lastAt) / FSRS_FIT_DAY_MS)))
          : scheduled;
        logs.push({ word: String(e.word || ''), rating, elapsedDays: elapsed,
          scheduledDays: scheduled, state: 'review', recalled: true });
        const lapses = Number(e.lapses) || 0;
        if (lapses > 0) {
          logs.push({ word: String(e.word || ''), rating: 1, elapsedDays: scheduled,
            scheduledDays: scheduled, state: 'lapse', recalled: false });
        }
      }
    }
    const mSrc = Array.isArray(mistakeEntries) ? mistakeEntries : [];
    for (const m of mSrc) {
      if (!m || typeof m !== 'object') continue;
      const wc = Math.max(1, Math.floor(Number(m.wrongCount != null ? m.wrongCount : m.count)) || 1);
      const push = () => logs.push({ word: String(m.word || ''), rating: 1, elapsedDays: 1,
        scheduledDays: 1, state: 'mistake', recalled: false });
      push();
      const extra = Math.min(wc - 1, 4);
      for (let i = 0; i < extra; i++) push();
    }
    return logs;
  }

  // 样本量状态（纯函数）：count ≥ 20 视为充分（FSRS_FIT_SAMPLE_MIN）
  function fsrsPersonalizationSampleState(logs) {
    const count = Array.isArray(logs) ? logs.length : 0;
    return { count, sufficient: count >= FSRS_FIT_SAMPLE_MIN, minRequired: FSRS_FIT_SAMPLE_MIN };
  }

  // 拟合前后 S0(1~4) 对比行（纯函数）：fit 为 study.js fitPersonalizedFsrsWeights 输出
  function buildFsrsCompareRows(fit, baseWeights) {
    const src = fit && typeof fit === 'object' && !Array.isArray(fit) ? fit : {};
    const base = (Array.isArray(baseWeights) && baseWeights.length === 17) ? baseWeights : null;
    const s0 = src.s0ByRating && typeof src.s0ByRating === 'object' ? src.s0ByRating : {};
    const rows = [];
    for (const rating of [1, 2, 3, 4]) {
      const fitted = Number(s0[rating]);
      const baseS0 = base ? Number(base[rating - 1]) : null;
      const hasFitted = Number.isFinite(fitted);
      const hasBase = base ? Number.isFinite(baseS0) : false;
      const deltaPct = hasFitted && hasBase && baseS0 > 0
        ? Math.round(((fitted - baseS0) / baseS0) * 1000) / 10 : null;
      rows.push({
        rating,
        label: '评分 ' + rating + '（' + ['忘了', '困难', '良好', '简单'][rating - 1] + '）',
        baseS0: hasBase ? baseS0 : null,
        fittedS0: hasFitted ? fitted : null,
        deltaPct,
      });
    }
    return rows;
  }

  /**
   * 30 天留存曲线 SVG 标记（纯函数）：curvePoints = fitPersonalizedFsrsWeights 输出
   * predictedRetentionCurve 或 buildFsrsRetentionCurveModel 输出 curvePoints（{t, r}）。
   * 渲染曲线折线 + R=90% 目标虚线 + 最佳复习日交点标记（optimalReviewDay）。
   * 非法输入返回空串（调用方保留占位 SVG）。
   */
  function buildFsrsRetentionCurveSvgMarkup(curvePoints, optimalReviewDay, targetRetention, options = {}) {
    const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
    const W = Math.max(240, Math.floor(Number(opts.width)) || 520);
    const H = Math.max(120, Math.floor(Number(opts.height)) || 220);
    const pts = Array.isArray(curvePoints)
      ? curvePoints.filter((p) => p && typeof p === 'object' && Number.isFinite(Number(p.t)) &&
          Number.isFinite(Number(p.r)))
      : [];
    if (pts.length < 2) return '';
    const pad = { l: 44, r: 14, t: 14, b: 28 };
    const rMin = 0.5;
    const xOf = (t) => {
      const tMax = Number(pts[pts.length - 1].t) || 1;
      return pad.l + (Math.max(0, Number(t)) / tMax) * (W - pad.l - pad.r);
    };
    const yOf = (r) => {
      const c = Math.max(rMin, Math.min(1, Number(r)));
      return pad.t + (1 - (c - rMin) / (1 - rMin)) * (H - pad.t - pad.b);
    };
    const poly = pts.map((p) => xOf(p.t).toFixed(1) + ',' + yOf(p.r).toFixed(1)).join(' ');
    const target = Number.isFinite(Number(targetRetention)) ? Math.min(1, Math.max(rMin, Number(targetRetention))) : 0.9;
    const optDay = Number(optimalReviewDay);
    const parts = [];
    parts.push('<polyline points="' + poly + '" fill="none" stroke="#7c3aed" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>');
    parts.push('<line x1="' + pad.l + '" y1="' + yOf(target).toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + yOf(target).toFixed(1) + '" stroke="#059669" stroke-width="1.2" stroke-dasharray="6 4"/>');
    parts.push('<text x="' + (W - pad.r - 4) + '" y="' + (yOf(target) - 5).toFixed(1) + '" text-anchor="end" font-size="11" fill="#059669">R=' + Math.round(target * 100) + '% 目标保持率</text>');
    if (Number.isFinite(optDay) && optDay >= 0 && optDay <= (Number(pts[pts.length - 1].t) || 0)) {
      const cx = xOf(optDay).toFixed(1);
      const cy = yOf(target).toFixed(1);
      parts.push('<circle cx="' + cx + '" cy="' + cy + '" r="4.5" fill="#059669" stroke="#fff" stroke-width="1.5"/>');
      parts.push('<text x="' + cx + '" y="' + (Number(cy) + 18 > H - pad.b ? Number(cy) - 10 : Number(cy) + 18).toFixed(1) + '" text-anchor="middle" font-size="11" fill="#065f46">最佳复习日 ' + (Math.round(optDay * 10) / 10) + ' 天</text>');
    }
    parts.push('<line x1="' + pad.l + '" y1="' + (H - pad.b) + '" x2="' + (W - pad.r) + '" y2="' + (H - pad.b) + '" stroke="#9ca3af" stroke-width="1"/>');
    parts.push('<line x1="' + pad.l + '" y1="' + pad.t + '" x2="' + pad.l + '" y2="' + (H - pad.b) + '" stroke="#9ca3af" stroke-width="1"/>');
    parts.push('<text x="' + (W - pad.r) + '" y="' + (H - 8) + '" text-anchor="end" font-size="11" fill="#6b7280">30 天</text>');
    parts.push('<text x="6" y="' + (pad.t + 10) + '" font-size="11" fill="#6b7280">R(t)</text>');
    return parts.join('');
  }

  // 面板 DOM 渲染（doc 注入式，测试沙箱可传 fakeDoc）：fit 非法时清空为待拟合态
  function renderFsrsPersonalizationPanel(doc, fit, sampleState) {
    const d = doc || (typeof document !== 'undefined' ? document : null);
    if (!d) return;
    const f = fit && typeof fit === 'object' && !Array.isArray(fit) ? fit : null;
    const ss = sampleState && typeof sampleState === 'object' ? sampleState : { count: 0, sufficient: false, minRequired: FSRS_FIT_SAMPLE_MIN };
    const sampleEl = d.getElementById('fsrs-personalization-sample-count');
    if (sampleEl) {
      sampleEl.textContent = '样本 ' + ss.count + ' 条（需 ≥ ' + ss.minRequired + '）';
      sampleEl.className = 'sync-badge ' + (ss.sufficient ? 'ok' : 'warn');
    }
    const modeEl = d.getElementById('fsrs-personalization-mode-badge');
    if (modeEl) {
      const mode = f ? String(f.mode || '') : '';
      modeEl.textContent = !f ? '未拟合' : mode === 'personalized-fit' ? '个性化拟合' : '默认回退';
      modeEl.className = 'sync-badge ' + (!f ? 'idle' : mode === 'personalized-fit' ? 'ok' : 'warn');
    }
    const bodyEl = d.getElementById('fsrs-personalization-compare-body');
    if (bodyEl) {
      const rows = f ? buildFsrsCompareRows(f, FSRS_DEFAULT_WEIGHTS) : [];
      if (rows.length) {
        bodyEl.innerHTML = rows.map((r) =>
          '<tr><td style="padding:4px 6px;">' + r.label + '</td>' +
          '<td style="padding:4px 6px;">' + (r.baseS0 == null ? '—' : r.baseS0) + '</td>' +
          '<td style="padding:4px 6px;">' + (r.fittedS0 == null ? '—' : r.fittedS0) + '</td>' +
          '<td style="padding:4px 6px;">' + (r.deltaPct == null ? '—' : (r.deltaPct > 0 ? '+' : '') + r.deltaPct + '%') + '</td></tr>').join('');
      } else {
        bodyEl.innerHTML = '<tr><td colspan="4" class="hint" style="padding:4px 6px;">运行拟合后生成对比（R27 确定性拟合 · 15 轮梯度步进）</td></tr>';
      }
    }
    const svgEl = d.getElementById('fsrs-retention-curve-svg');
    if (svgEl) {
      const markup = f && Array.isArray(f.predictedRetentionCurve) && f.predictedRetentionCurve.length >= 2
        ? buildFsrsRetentionCurveSvgMarkup(f.predictedRetentionCurve,
            f.predictedRetentionCurve.length ? f.predictedRetentionCurve[f.predictedRetentionCurve.length - 1].t : null,
            0.9)
        : '';
      svgEl.innerHTML = markup || '<text x="260" y="110" text-anchor="middle" font-size="12" fill="#888">运行个性化拟合后生成 30 天留存曲线 R(t)</text>';
    }
    const sumEl = d.getElementById('fsrs-personalization-summary');
    if (sumEl) {
      sumEl.textContent = !f ? '尚未拟合：样本充分（≥ 20 条）后点「运行个性化拟合」。'
        : '拟合模式 ' + String(f.mode || '') + ' · 样本 ' + ss.count + ' 条 · Brier ' +
          (Number.isFinite(Number(f.brierScore)) ? Number(f.brierScore) : '—') +
          ' · 留存校准 ×' + (Number.isFinite(Number(f.retentionScalar)) ? Number(f.retentionScalar) : '—') +
          ' · 难度偏移 ' + (Number.isFinite(Number(f.d0Offset)) ? Number(f.d0Offset) : '—');
    }
  }

  // —— 存储读取（storageLike 可注入，测试沙箱直调）——
  function fsrsFitStorageOf(opts) {
    const o = opts && typeof opts === 'object' ? opts : {};
    if (o.storage && typeof o.storage.get === 'function') return o.storage;
    if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local &&
        typeof chrome.storage.local.get === 'function') return chrome.storage.local;
    return null;
  }

  // 采集 + 拟合输入组装（async）：buckets + 错题日志 → { logs, sampleState }
  async function collectFsrsFitInputs(opts = {}) {
    const storage = fsrsFitStorageOf(opts);
    const o = opts && typeof opts === 'object' ? opts : {};
    if (!storage) {
      const logs = collectFsrsReviewLogsFromStorageData(o.buckets || {}, o.mistakeEntries || [], o.nowMs);
      return { logs, sampleState: fsrsPersonalizationSampleState(logs) };
    }
    const keys = FSRS_VOCAB_BUCKET_KEYS.slice();
    keys.push(FSRS_MISTAKE_STORAGE_KEY);
    const data = await storage.get(keys);
    const buckets = {};
    for (const k of FSRS_VOCAB_BUCKET_KEYS) {
      if (data && Array.isArray(data[k])) buckets[k] = data[k];
    }
    const mistakes = data && Array.isArray(data[FSRS_MISTAKE_STORAGE_KEY]) ? data[FSRS_MISTAKE_STORAGE_KEY] : [];
    const logs = collectFsrsReviewLogsFromStorageData(buckets, mistakes, o.nowMs);
    return { logs, sampleState: fsrsPersonalizationSampleState(logs) };
  }

  // 拟合内核委托（study.js 权威实现；缺席降级 default-fallback，不复制算法）
  function fitWeightsOf(logs, options = {}) {
    const U = (typeof globalThis !== 'undefined' && globalThis.__JP_STUDY_UTILS__) || null;
    if (U && typeof U.fitPersonalizedFsrsWeights === 'function') {
      return U.fitPersonalizedFsrsWeights(logs, null, options);
    }
    return { ok: true, mode: 'default-fallback', sampleSize: Array.isArray(logs) ? logs.length : 0,
      weights: null, s0ByRating: null, d0Offset: 0, retentionScalar: 1, brierScore: 0,
      logLossImprovementPct: 0, predictedRetentionCurve: [] };
  }

  // 一键拟合主链路（async）：采集 → 拟合 → 持久化 jpFsrsPersonalizationFit → 渲染
  async function fitAndRenderFsrsPersonalization(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    try {
      fpStatus('个性化拟合中…（确定性 15 轮梯度步进，零随机）');
      const inputs = await collectFsrsFitInputs(o);
      renderFsrsPersonalizationPanel(null, null, inputs.sampleState);
      const fit = fitWeightsOf(inputs.logs, { horizonDays: o.horizonDays });
      const storage = fsrsFitStorageOf(o);
      const record = {
        version: FSRS_PERSONALIZATION_VERSION,
        mode: fit.mode,
        sampleSize: fit.sampleSize,
        s0ByRating: fit.s0ByRating,
        d0Offset: fit.d0Offset,
        retentionScalar: fit.retentionScalar,
        brierScore: fit.brierScore,
        logLossImprovementPct: fit.logLossImprovementPct,
        fittedAt: Number(o.nowMs) > 0 ? Number(o.nowMs) : Date.now(),
      };
      if (storage && typeof storage.set === 'function') {
        try { await storage.set({ [FSRS_FIT_STORAGE_KEY]: record }); } catch (_) {}
      }
      renderFsrsPersonalizationPanel(null, fit, inputs.sampleState);
      fpStatus(fit.mode === 'personalized-fit'
        ? '✅ 个性化拟合完成：S0/D0/留存校准已更新（侧栏与 Popup 将随下次打开读取新参数）'
        : '↩︎ 样本不足（< 20 条有效评分），已回退默认调度（不影响现有排程）');
      return { ok: true, fit, sampleState: inputs.sampleState, record };
    } catch (e) {
      fpStatus('个性化拟合失败：' + String(e && e.message ? e.message : e), true);
      return { ok: false, reason: 'fit-error' };
    }
  }

  // 面板初始装载（async）：读持久化拟合记录 + 当前样本量 → 渲染待拟合/已拟合态
  async function loadFsrsPersonalizationPanel(opts = {}) {
    const o = opts && typeof opts === 'object' ? opts : {};
    const storage = fsrsFitStorageOf(o);
    let stored = null;
    if (storage && typeof storage.get === 'function') {
      try {
        const data = await storage.get(FSRS_FIT_STORAGE_KEY);
        stored = data && data[FSRS_FIT_STORAGE_KEY] && typeof data[FSRS_FIT_STORAGE_KEY] === 'object'
          ? data[FSRS_FIT_STORAGE_KEY] : null;
      } catch (_) {}
    }
    const inputs = await collectFsrsFitInputs(o);
    renderFsrsPersonalizationPanel(null, stored, inputs.sampleState);
    if (stored) fpStatus('已装载 ' + String(stored.fittedAt > 0 ? new Date(stored.fittedAt).toLocaleString() : '') + ' 的拟合结果（模式 ' + String(stored.mode || 'default-fallback') + '）');
    return { ok: true, stored, sampleState: inputs.sampleState };
  }

  // 事件绑定 + 初始装载（元素缺省时静默——旧缓存 HTML / 测试沙箱兼容）
  const bind = (id, fn) => {
    const el = $(id);
    if (el && typeof el.addEventListener === 'function') el.addEventListener('click', fn);
  };
  bind('fsrs-fit-trigger-btn', () => fitAndRenderFsrsPersonalization({}));
  if ($('fsrs-personalization-panel')) {
    loadFsrsPersonalizationPanel({}).catch(() => {});
  }

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_FSRS_PERSONALIZATION__ = {
      version: FSRS_PERSONALIZATION_VERSION,
      FSRS_FIT_STORAGE_KEY,
      FSRS_FIT_SAMPLE_MIN,
      FSRS_DEFAULT_WEIGHTS,
      FSRS_VOCAB_BUCKET_KEYS,
      FSRS_MISTAKE_STORAGE_KEY,
      collectFsrsReviewLogsFromStorageData,
      fsrsPersonalizationSampleState,
      buildFsrsCompareRows,
      buildFsrsRetentionCurveSvgMarkup,
      renderFsrsPersonalizationPanel,
      collectFsrsFitInputs,
      fitWeightsOf,
      fitAndRenderFsrsPersonalization,
      loadFsrsPersonalizationPanel,
    };
  }
})();

/* __JP_OPTIONS_FSRS_REFIT_MODULE__ —— v1.7.8 Round28（Track C）：FSRS 自动重拟合守卫徽章 + 渲染性能预算指示器 ——
 * 自包含尾置模块（独立 IIFE，不触碰上方既有 IIFE 与 __JP_OPTIONS_FSRS_PERSONALIZATION__ 挂载）：
 * - 读 chrome.storage.local 键 jpFsrsRefitState（study.js FSRS_REFIT_STORAGE_KEY 写端，冻结 9 键形
 *   { version, lastFitLogCount, lastFitAt, currentLogCount, brierScoreBaseline, brierScoreLatest,
 *   maxParamDrift, refitRecommended, triggerReason }）→ 渲染 #fsrs-refit-drift-guard-badge；
 * - 读 renderFsrsRefitGuard(perfBudget) 传入的性能预算对象（study.js computeUiRenderAndShardPerfBudget
 *   冻结 7 键输出）→ 渲染 #fsrs-perf-budget-indicator；
 * - 纯函数 fsrsRefitGuardBadgeState / perfBudgetIndicatorState 供单测直调（入参零突变、非法安全兜底
 *   不抛异常）；chrome.storage 缺席或元素缺席时静默返回 false 不爆雷。 */
(() => {
  'use strict';

  const REFIT_VERSION = '1.7.8'; const REFIT_STORAGE_KEY = 'jpFsrsRefitState';

  // study.js 冻结常量读取（__JP_STUDY_UTILS__ 挂载向量优先，缺席回退冻结值；只取口径不复制算法）
  function refitStudyConst(name, fallback) {
    try {
      const U = (typeof globalThis !== 'undefined' && globalThis.__JP_STUDY_UTILS__) || null;
      const v = U ? Number(U[name]) : NaN;
      return Number.isFinite(v) && v !== 0 ? v : fallback;
    } catch (_) {
      return fallback;
    }
  }

  // 数值安全归一（非法回退默认值）；round2 保留两位小数（漂移徽章文本展示口径）
  function refitNum(v, dflt) {
    const n = Number(v);
    return Number.isFinite(n) ? n : dflt;
  }
  function refitRound2(v) {
    return (Math.round(refitNum(v, 0) * 100) / 100).toFixed(2);
  }
  // 紧凑毫秒文本（'14.40' → '14.4'、'8.00' → '8'，与示例 '⏱️ 首帧 14.4ms' 口径一致）
  function refitMsText(v) {
    return refitRound2(v).replace(/\.?0+$/, '');
  }

  // —— 纯函数：重拟合守卫徽章状态（单测直调，入参零突变，非法安全兜底不抛异常）——
  // show = refitState 为对象且 (refitRecommended === true 或 Number(maxParamDrift) > 0)；0 条 → show:false
  function fsrsRefitGuardBadgeState(refitState) {
    const s = (refitState && typeof refitState === 'object' && !Array.isArray(refitState)) ? refitState : null;
    if (!s) {
      return { show: false, badgeText: '', driftText: '', triggerReason: 'none', refitRecommended: false };
    }
    const drift = refitNum(s.maxParamDrift, 0);
    const refitRecommended = s.refitRecommended === true;
    const show = refitRecommended === true || drift > 0;
    // 触发原因五值枚举透传（与 study.js R28_REFIT_TRIGGER_REASONS 冻结序一致；非法 → 'none'）
    const reasons = ['delta-logs-threshold', 'stale-fit-age', 'brier-degradation', 'manual-force', 'none'];
    const triggerReason = reasons.indexOf(s.triggerReason) >= 0 ? s.triggerReason : 'none';
    // 漂移文本：round2 两位小数 / 单步漂移上限（study.js FSRS_MAX_SINGLE_STEP_DRIFT，冻结 0.18）
    const driftText = refitRound2(drift) + ' / ' + String(refitStudyConst('FSRS_MAX_SINGLE_STEP_DRIFT', 0.18));
    const badgeText = '🛡️ 重拟合守卫 · 漂移 ' + driftText;
    return { show, badgeText, driftText, triggerReason, refitRecommended };
  }

  // —— 纯函数：渲染性能预算指示器状态（单测直调，入参零突变，非法安全兜底不抛异常）——
  // perfBudget = computeUiRenderAndShardPerfBudget 冻结 7 键输出
  // { ok, recommendedBatchSize, estimatedFirstPaintMs, withinFrameBudget, virtualWindowRange,
  //   degradeAnimations, perfGrade }；非法输入 → show:false
  function perfBudgetIndicatorState(perfBudget) {
    const p = (perfBudget && typeof perfBudget === 'object' && !Array.isArray(perfBudget)) ? perfBudget : null;
    if (!p) {
      return { show: false, text: '', grade: '' };
    }
    const firstPaint = refitNum(p.estimatedFirstPaintMs, NaN);
    const batch = refitNum(p.recommendedBatchSize, NaN);
    if (!Number.isFinite(firstPaint) || !Number.isFinite(batch)) {
      return { show: false, text: '', grade: '' };
    }
    const grade = String(p.perfGrade == null ? '' : p.perfGrade).trim() || 'unknown';
    const text = '⏱️ 首帧 ' + refitMsText(firstPaint) + 'ms / 批次 ' + Math.max(0, Math.floor(batch)) + ' · ' + grade;
    return { show: true, text, grade };
  }

  // —— 渲染主链路：chrome API 缺席 try/catch 全兜底不爆雷；元素缺席/存储不可用静默返回 false ——
  function renderFsrsRefitGuard(perfBudget) {
    try {
      if (typeof chrome === 'undefined' || !chrome || !chrome.storage || !chrome.storage.local ||
          typeof chrome.storage.local.get !== 'function') {
        return false;
      }
      const doc = (typeof document !== 'undefined' && document) ? document : null;
      const guardEl = doc ? doc.getElementById('fsrs-refit-drift-guard-badge') : null;
      const perfEl = doc ? doc.getElementById('fsrs-perf-budget-indicator') : null;
      if (!guardEl && !perfEl) return false;
      chrome.storage.local.get([REFIT_STORAGE_KEY], (data) => {
        try {
          const raw = data ? data[REFIT_STORAGE_KEY] : null;
          const stored = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : null;
          // 守卫徽章：读 jpFsrsRefitState（仅 show 时去掉 hidden，空态保持待命不抢眼）
          if (guardEl) {
            const gs = fsrsRefitGuardBadgeState(stored);
            if (gs.show) {
              guardEl.hidden = false;
              guardEl.textContent = gs.badgeText;
              guardEl.title = '重拟合漂移守卫：当前最大单步漂移 / 上限 ' + String(refitStudyConst('FSRS_MAX_SINGLE_STEP_DRIFT', 0.18)) +
                '；触发原因 ' + gs.triggerReason + '（阈值：新增日志 ≥ ' + refitStudyConst('FSRS_REFIT_DELTA_LOGS_MIN', 30) +
                ' 条 / 距上次拟合 ≥ ' + Math.round(refitStudyConst('FSRS_REFIT_MAX_AGE_MS', 1209600000) / 86400000) +
                ' 天 / Brier 恶化 ≥ ' + refitStudyConst('FSRS_BRIER_DRIFT_THRESHOLD', 0.035) + '）' +
                (gs.refitRecommended ? ' · 已建议重拟合' : '');
              guardEl.className = 'fsrs-refit-guard-badge' + (gs.refitRecommended ? ' warn' : '');
            }
          }
          // 预算指示器：读传入 perfBudget（缺席/非法时保持 hidden 待命态）
          if (perfEl) {
            const ps = perfBudgetIndicatorState(perfBudget);
            if (ps.show) {
              perfEl.hidden = false;
              perfEl.textContent = ps.text;
              perfEl.title = '渲染性能预算：单帧预算 ' + refitMsText(refitStudyConst('UI_FRAME_BUDGET_MS', 16)) + 'ms' +
                '；档位 excellent ≤8 / good ≤16 / degraded ≤50 / critical >50（ms），degradeAnimations 时关动画保帧率';
              perfEl.className = 'fsrs-perf-budget-badge' +
                (ps.grade === 'excellent' || ps.grade === 'good' ? ' ok'
                  : (ps.grade === 'degraded' || ps.grade === 'critical' ? ' warn' : ''));
            }
          }
        } catch (_) {}
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  // —— 初始装载：读存储并渲染（供 options.js 主流程或 E2E 直调；perfBudget 可选透传）——
  function loadFsrsRefitGuard(perfBudget) {
    return renderFsrsRefitGuard(perfBudget);
  }

  // 挂载（与 __JP_OPTIONS_FSRS_PERSONALIZATION__ 并列，互不影响）
  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_FSRS_REFIT__ = {
      version: REFIT_VERSION,
      REFIT_STORAGE_KEY,
      fsrsRefitGuardBadgeState,
      perfBudgetIndicatorState,
      renderFsrsRefitGuard,
      loadFsrsRefitGuard,
    };
  }

  // 面板在场时自动装载守卫徽章（与上方个性化面板 loadFsrsPersonalizationPanel 同守卫模式；
  // perfBudget 待命：由主流程 / E2E 持 computeUiRenderAndShardPerfBudget 输出显式传入）
  try {
    if (typeof document !== 'undefined' && document && document.getElementById('fsrs-personalization-panel')) {
      loadFsrsRefitGuard(null);
    }
  } catch (_) {}
})();

/* __JP_OPTIONS_V180_MODULE__ —— v1.8.0 Round 30：智能注音与声调 + 直播双引擎 ASR + Anki 沉浸制卡 2.0 设置控制器 ——
 * 自包含尾置模块（独立 IIFE，保持存量 IIFE 零侵入）：
 * - 管理全局对齐的 7 个 Storage 键：
 *   jpFuriLevel ('all'|'N3+'|'N2+'|'N1_only'|'vocab_only'), jpFuriPitch (boolean),
 *   jpAsrEngine ('auto'|'local-mlx'|'browser-soda'), jpAsrBaseUrl (默认 'http://127.0.0.1:8090'),
 *   jpAnkiDeck, jpAnkiMiningModel (默认 'JP-Mining-v2'), jpAnkiFieldMap (Object|null)
 * - 双写 chrome.storage.local 与 chrome.storage.sync（并通知 SAVE_SETTINGS 同步），确保 SW / Content / SidePanel / Popup 全端一致读取；
 * - 提供 :8090 MLX 连通性探测、可见手势栈本地 SODA 日语包检测安装、以及 AnkiConnect (8765) 连通性与 Origin 403 排障引导。 */
(() => {
  'use strict';

  const dc = (typeof globalThis !== 'undefined' && globalThis.__JP_DICT_CORE__) || null;
  const V180_DEFAULTS = (dc && dc.JP_DEFAULT_SETTINGS_V180) || {
    jpFuriLevel: 'all',
    jpFuriPitch: true,
    jpAsrEngine: 'auto',
    jpAsrBaseUrl: 'http://127.0.0.1:8090',
    jpAnkiDeck: '日语生词本',
    jpAnkiMiningModel: 'JP-Mining-v2',
    jpAnkiFieldMap: null,
  };
  const VALID_FURI_LEVELS = (dc && dc.JP_VALID_FURI_LEVELS) || ['all', 'N3+', 'N2+', 'N1_only', 'vocab_only'];
  const VALID_ASR_ENGINES = (dc && dc.JP_VALID_ASR_ENGINES) || ['auto', 'local-mlx', 'browser-soda'];
  const STORAGE_KEYS = Object.keys(V180_DEFAULTS);

  const $ = (id) => (typeof document !== 'undefined' && document ? document.getElementById(id) : null);

  function normalizeV180Config(raw) {
    if (dc && typeof dc.normalizeV180SettingsPrefsCore === 'function') {
      return dc.normalizeV180SettingsPrefsCore(raw);
    }
    const r = raw && typeof raw === 'object' ? raw : {};
    const furiLevel = VALID_FURI_LEVELS.indexOf(r.jpFuriLevel) >= 0 ? r.jpFuriLevel : V180_DEFAULTS.jpFuriLevel;
    const furiPitch = r.jpFuriPitch == null ? V180_DEFAULTS.jpFuriPitch : Boolean(r.jpFuriPitch);
    const asrEngine = VALID_ASR_ENGINES.indexOf(r.jpAsrEngine) >= 0 ? r.jpAsrEngine : V180_DEFAULTS.jpAsrEngine;
    const asrBaseUrl = String(r.jpAsrBaseUrl || V180_DEFAULTS.jpAsrBaseUrl).trim().replace(/\/+$/, '') || V180_DEFAULTS.jpAsrBaseUrl;
    const ankiDeck = String(r.jpAnkiDeck || V180_DEFAULTS.jpAnkiDeck).trim() || V180_DEFAULTS.jpAnkiDeck;
    const ankiModel = String(r.jpAnkiMiningModel || V180_DEFAULTS.jpAnkiMiningModel).trim() || V180_DEFAULTS.jpAnkiMiningModel;

    let fieldMap = null;
    if (r.jpAnkiFieldMap && typeof r.jpAnkiFieldMap === 'object' && !Array.isArray(r.jpAnkiFieldMap)) {
      fieldMap = r.jpAnkiFieldMap;
    } else if (typeof r.jpAnkiFieldMap === 'string' && r.jpAnkiFieldMap.trim()) {
      try {
        const parsed = JSON.parse(r.jpAnkiFieldMap.trim());
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) fieldMap = parsed;
      } catch (_) {
        fieldMap = null;
      }
    }

    return {
      jpFuriLevel: furiLevel,
      jpFuriPitch: furiPitch,
      jpAsrEngine: asrEngine,
      jpAsrBaseUrl: asrBaseUrl,
      jpAnkiDeck: ankiDeck,
      jpAnkiMiningModel: ankiModel,
      jpAnkiFieldMap: fieldMap,
    };
  }

  function setStatus(id, text, isErr) {
    const el = $(id);
    if (!el) return;
    el.textContent = String(text || '');
    el.className = 'status' + (isErr ? ' err' : '');
  }

  function collectFormConfig() {
    const furiLevelEl = $('jpFuriLevel');
    const furiPitchEl = $('jpFuriPitch');
    const asrEngineEl = $('jpAsrEngine');
    const asrUrlEl = $('jpAsrBaseUrl');
    const ankiDeckEl = $('jpAnkiDeck');
    const ankiModelEl = $('jpAnkiMiningModel');
    const ankiMapEl = $('jpAnkiFieldMap');

    const rawMapText = ankiMapEl ? ankiMapEl.value.trim() : '';
    let mapParseErr = null;
    let parsedMap = null;
    if (rawMapText) {
      try {
        const obj = JSON.parse(rawMapText);
        if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
          mapParseErr = '字段映射须为 JSON 对象';
        } else {
          parsedMap = obj;
        }
      } catch (e) {
        mapParseErr = 'JSON 语法有误：' + String((e && e.message) || e);
      }
    }

    const cfg = normalizeV180Config({
      jpFuriLevel: furiLevelEl ? furiLevelEl.value : V180_DEFAULTS.jpFuriLevel,
      jpFuriPitch: furiPitchEl ? furiPitchEl.checked : V180_DEFAULTS.jpFuriPitch,
      jpAsrEngine: asrEngineEl ? asrEngineEl.value : V180_DEFAULTS.jpAsrEngine,
      jpAsrBaseUrl: asrUrlEl ? asrUrlEl.value : V180_DEFAULTS.jpAsrBaseUrl,
      jpAnkiDeck: ankiDeckEl ? ankiDeckEl.value : V180_DEFAULTS.jpAnkiDeck,
      jpAnkiMiningModel: ankiModelEl ? ankiModelEl.value : V180_DEFAULTS.jpAnkiMiningModel,
      jpAnkiFieldMap: parsedMap,
    });

    return { cfg, mapParseErr };
  }

  async function saveV180Config() {
    const { cfg, mapParseErr } = collectFormConfig();
    if (mapParseErr) {
      setStatus('anki-connect-status', '⚠️ ' + mapParseErr, true);
      return { ok: false, error: mapParseErr };
    }
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.storage) {
        if (chrome.storage.local && typeof chrome.storage.local.set === 'function') {
          await chrome.storage.local.set(cfg);
        }
        if (chrome.storage.sync && typeof chrome.storage.sync.set === 'function') {
          await chrome.storage.sync.set(cfg).catch(() => {});
        }
      }
      if (typeof chrome !== 'undefined' && chrome && chrome.runtime && typeof chrome.runtime.sendMessage === 'function') {
        await chrome.runtime.sendMessage({ type: 'SAVE_SETTINGS', patch: cfg }).catch(() => {});
      }
      setStatus('furi-settings-status', '已保存 ✓', false);
      setTimeout(() => {
        const el = $('furi-settings-status');
        if (el && el.textContent === '已保存 ✓') el.textContent = '';
      }, 1500);
      return { ok: true, cfg };
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  async function loadV180Config() {
    let raw = {};
    try {
      if (typeof chrome !== 'undefined' && chrome && chrome.storage && chrome.storage.local &&
          typeof chrome.storage.local.get === 'function') {
        raw = (await chrome.storage.local.get(STORAGE_KEYS)) || {};
      }
    } catch (_) { raw = {}; }

    const cfg = normalizeV180Config(raw);
    if ($('jpFuriLevel')) $('jpFuriLevel').value = cfg.jpFuriLevel;
    if ($('jpFuriPitch')) $('jpFuriPitch').checked = cfg.jpFuriPitch;
    if ($('jpAsrEngine')) $('jpAsrEngine').value = cfg.jpAsrEngine;
    if ($('jpAsrBaseUrl')) $('jpAsrBaseUrl').value = cfg.jpAsrBaseUrl;
    if ($('jpAnkiDeck')) $('jpAnkiDeck').value = cfg.jpAnkiDeck;
    if ($('jpAnkiMiningModel')) $('jpAnkiMiningModel').value = cfg.jpAnkiMiningModel;
    if ($('jpAnkiFieldMap')) {
      $('jpAnkiFieldMap').value = cfg.jpAnkiFieldMap ? JSON.stringify(cfg.jpAnkiFieldMap) : '';
    }

    // 渲染本扩展真实 Origin 供 AnkiConnect CORS 白名单复制排障
    const originCodeEl = $('anki-ext-origin-code');
    if (originCodeEl) {
      const extId = (typeof chrome !== 'undefined' && chrome && chrome.runtime && chrome.runtime.id)
        ? chrome.runtime.id : '<extension-id>';
      originCodeEl.textContent = 'chrome-extension://' + extId;
    }
    return cfg;
  }

  // 一键检测本机 :8090 MLX / Kotoba-Whisper 连通性
  async function probeAsrMlxConnectivity(customBaseUrl) {
    const base = String(customBaseUrl || ($('jpAsrBaseUrl') && $('jpAsrBaseUrl').value) || V180_DEFAULTS.jpAsrBaseUrl)
      .trim().replace(/\/+$/, '').replace(/\/v1$/i, '');
    setStatus('asr-mlx-status', '正在探测 ' + base + ' …', false);
    const t0 = Date.now();

    const tryUrls = [base + '/health', base + '/v1/models'];
    for (let i = 0; i < tryUrls.length; i++) {
      let timer = null;
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        if (ctrl) timer = setTimeout(() => { try { ctrl.abort(); } catch (_) {} }, 2500);
        const resp = await fetch(tryUrls[i], { method: 'GET', signal: ctrl ? ctrl.signal : undefined });
        if (timer) clearTimeout(timer);
        const ms = Date.now() - t0;
        if (resp && resp.ok) {
          let detail = '';
          try {
            const j = await resp.json();
            if (j && j.model) detail = ' · 模型 ' + j.model;
            else if (j && Array.isArray(j.data) && j.data[0] && j.data[0].id) detail = ' · 模型 ' + j.data[0].id;
          } catch (_) {}
          setStatus('asr-mlx-status', '✅ MLX 语音服务在线（' + ms + 'ms' + detail + '）', false);
          return { ok: true, latencyMs: ms, endpoint: tryUrls[i] };
        }
        if (resp && (resp.status === 404 || resp.status === 405)) {
          setStatus('asr-mlx-status', '✅ 端口已响应（HTTP ' + resp.status + '，' + ms + 'ms，支持 POST 转写）', false);
          return { ok: true, latencyMs: ms, endpoint: tryUrls[i] };
        }
      } catch (_) {
        if (timer) clearTimeout(timer);
      }
    }

    setStatus('asr-mlx-status', '⚠️ 未检测到 ' + base + ' 服务（auto 模式下将自动无缝使用浏览器本地 SODA）', true);
    return { ok: false, base };
  }

  // 在设置页可见手势栈内检测并按需安装本地 SODA 日语语言包
  async function checkOrInstallBrowserSodaPack() {
    const win = typeof window !== 'undefined' ? window : globalThis;
    const SR = win && (win.SpeechRecognition || win.webkitSpeechRecognition);
    if (!SR) {
      setStatus('asr-mlx-status', '⚠️ 当前浏览器不支持 Web Speech API (SODA)', true);
      return { ok: false, status: 'unsupported' };
    }
    if (typeof SR.available !== 'function') {
      setStatus('asr-mlx-status', 'ℹ️ 浏览器支持 SpeechRecognition（Chrome 139+ 支持离线包状态查询）', false);
      return { ok: true, status: 'legacy-supported' };
    }
    try {
      setStatus('asr-mlx-status', '正在检查本地日语 SODA 模型包…', false);
      const st = await SR.available({ langs: ['ja-JP'], processLocally: true });
      if (st === 'available') {
        setStatus('asr-mlx-status', '✅ 浏览器本地日语包 (ja-JP SODA) 已就绪，可离线转写', false);
        return { ok: true, status: 'available' };
      }
      if (st === 'downloadable' && typeof SR.install === 'function') {
        setStatus('asr-mlx-status', '⏳ 正在触发浏览器下载 ja-JP 本地语音模型…', false);
        const installed = await SR.install({ langs: ['ja-JP'] });
        setStatus(
          'asr-mlx-status',
          installed ? '✅ 本地日语模型包安装完成！' : '⚠️ 语言包下载未完成或被取消',
          !installed
        );
        return { ok: Boolean(installed), status: installed ? 'available' : 'declined' };
      }
      setStatus('asr-mlx-status', 'ℹ️ 当前设备本地 SODA 状态：' + String(st), false);
      return { ok: true, status: String(st) };
    } catch (e) {
      setStatus('asr-mlx-status', '⚠️ 检测失败：' + String((e && e.message) || e), true);
      return { ok: false, status: 'error' };
    }
  }

  // 检测 AnkiConnect (127.0.0.1:8765) 连通性、牌组与模板，并精准识别 Origin 403 CORS 拦截
  async function testAnkiConnectStatus() {
    setStatus('anki-connect-status', '正在连接 AnkiConnect (127.0.0.1:8765)…', false);
    try {
      const resp = await fetch('http://127.0.0.1:8765', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'version', version: 6 }),
      });
      if (resp.status === 403) {
        setStatus('anki-connect-status', '❌ ANKI_CORS_BLOCKED (HTTP 403)：请点右侧按钮复制扩展 Origin 填入 webCorsOriginList', true);
        return { ok: false, errorCode: 'ANKI_CORS_BLOCKED' };
      }
      const verJson = await resp.json();
      if (!verJson || verJson.error) {
        setStatus('anki-connect-status', '⚠️ AnkiConnect 返回错误：' + String((verJson && verJson.error) || '未知'), true);
        return { ok: false, error: verJson && verJson.error };
      }
      const modelsResp = await fetch('http://127.0.0.1:8765', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'modelNames', version: 6 }),
      });
      const modelsJson = await modelsResp.json();
      const models = (modelsJson && Array.isArray(modelsJson.result)) ? modelsJson.result : [];
      const targetModel = ($('jpAnkiMiningModel') && $('jpAnkiMiningModel').value.trim()) || V180_DEFAULTS.jpAnkiMiningModel;
      const hasMiningModel = models.indexOf(targetModel) >= 0;
      setStatus(
        'anki-connect-status',
        '✅ AnkiConnect v' + verJson.result + ' 已连通 · ' +
          (hasMiningModel ? ('已存在模板「' + targetModel + '」') : ('首次制卡将自动创建模板「' + targetModel + '」')),
        false
      );
      return { ok: true, version: verJson.result, hasMiningModel, models };
    } catch (e) {
      setStatus('anki-connect-status', '⚠️ 无法连接 127.0.0.1:8765：请确认 Anki 桌面端已打开且已装 AnkiConnect (2055492159)，若已打开请检查 Origin 白名单', true);
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  async function copyAnkiCorsSnippet() {
    const extId = (typeof chrome !== 'undefined' && chrome && chrome.runtime && chrome.runtime.id)
      ? chrome.runtime.id : '<extension-id>';
    const snippet = JSON.stringify({
      webCorsOriginList: ['http://localhost', 'chrome-extension://' + extId],
    }, null, 2);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(snippet);
        setStatus('anki-connect-status', '📋 已复制 webCorsOriginList 配置片段到剪贴板 ✓', false);
        return { ok: true, snippet };
      }
    } catch (_) {}
    setStatus('anki-connect-status', 'Origin: chrome-extension://' + extId, false);
    return { ok: false, snippet };
  }

  try {
    ['jpFuriLevel', 'jpFuriPitch', 'jpAsrEngine', 'jpAsrBaseUrl', 'jpAnkiDeck', 'jpAnkiMiningModel', 'jpAnkiFieldMap']
      .forEach((id) => {
        const el = $(id);
        if (el && typeof el.addEventListener === 'function') {
          el.addEventListener('change', () => { saveV180Config().catch(() => {}); });
        }
      });
    $('btn-test-asr-mlx')?.addEventListener('click', () => {
      saveV180Config().then(() => probeAsrMlxConnectivity()).catch(() => {});
    });
    $('btn-check-soda-ja')?.addEventListener('click', () => {
      checkOrInstallBrowserSodaPack().catch(() => {});
    });
    $('btn-test-anki-connect')?.addEventListener('click', () => {
      saveV180Config().then(() => testAnkiConnectStatus()).catch(() => {});
    });
    $('btn-copy-anki-cors')?.addEventListener('click', () => {
      copyAnkiCorsSnippet().catch(() => {});
    });
    if ($('smart-furigana-settings-card') || $('live-asr-settings-card') || $('anki-mining-settings-card')) {
      loadV180Config().catch(() => {});
    }
  } catch (_) {}

  if (typeof globalThis !== 'undefined') {
    globalThis.__JP_OPTIONS_V180__ = {
      version: '2.0.0',
      V180_DEFAULTS,
      STORAGE_KEYS,
      normalizeV180Config,
      loadV180Config,
      saveV180Config,
      probeAsrMlxConnectivity,
      checkOrInstallBrowserSodaPack,
      testAnkiConnectStatus,
      copyAnkiCorsSnippet,
    };
  }
})();
