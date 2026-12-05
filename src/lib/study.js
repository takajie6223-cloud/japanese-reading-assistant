// 单词本专业化（1.4.0）学习引擎纯函数：莫拉/音调可视化、今日队列编排、
// streak/热力图/掌握分布统计、FSRS 可提取性展示。
// 被 sidepanel.js（ESM）与 node test/test-study.mjs 共用；不依赖 chrome API。

// —— 莫拉切分（与历史口径 MORA_TAIL 一致：保留兼容 test-study.mjs）——
const MORA_TAIL = /[\u3041\u3043\u3045\u3047\u3049\u3083\u3085\u3087\u308E\u3063\u30A1\u30A3\u30A5\u30A7\u30A9\u30E3\u30E5\u30E7\u30EE\u30C3\u30F5\u30F6\u30FC]/;
// 东京音调精确莫拉切分：仅拗音/小元音并入前一莫拉，促音（っ/ッ）与长音（ー）各自独立占 1 拍
const PITCH_MORA_TAIL = /[\u3041\u3043\u3045\u3047\u3049\u3083\u3085\u3087\u308E\u30A1\u30A3\u30A5\u30A7\u30A9\u30E3\u30E5\u30E7\u30EE\u30F5\u30F6]/;

export function morae(kana) {
  const out = [];
  for (const ch of String(kana || '')) {
    if (out.length && MORA_TAIL.test(ch)) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

export function pitchMorae(kana) {
  const out = [];
  for (const ch of String(kana || '')) {
    if (out.length && PITCH_MORA_TAIL.test(ch)) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

// 「平板 / 頭高 / 中高N / 尾高N」（可多解斜杠分隔）→ 核位置数字；解析不了返回 null
export function pitchKernel(label) {
  const first = String(label || '').split('/')[0].trim();
  if (first === '平板') return 0;
  if (first === '頭高') return 1;
  const m = first.match(/^(?:中高|尾高)(\d+)$/);
  return m ? Number(m[1]) : null;
}

// 音调 → 每莫拉高低标记数组；核位置越界返回 null
// 东京标准规则：平板(0)=低起高续(i>0)；頭高(1)=首拍高其余低(i===0)；中高/尾高(k≥2)=首拍低、第2..k拍高、k后降(i>0 && i<k)
export function pitchPattern(kana, label) {
  const k = pitchKernel(label);
  if (k == null || !kana) return null;
  const ms = pitchMorae(kana);
  if (!ms.length || k > ms.length) return null;
  return ms.map(function (_, i) {
    return k === 0 ? i > 0 : (k === 1 ? i === 0 : (i > 0 && i < k));
  });
}

// —— 1.6.3 多标签（Tags）：防御读取 ——
// 与 SW 冻结协议对齐：item.tags: string[]（去重、去空白、单标签≤24 字、单条≤10 个）。
// 旧数据 / 分工 A 未迁移完成时 tags 缺失或非数组 → 一律 [] 兜底，UI 层零爆雷。
export function vocabTags(x) {
  const raw = x && Array.isArray(x.tags) ? x.tags : [];
  return raw
    .map(function (t) { return String(t == null ? '' : t).trim(); })
    .filter(Boolean);
}

// 标签聚合统计：各标签的词数 / 待复习数 / 已掌握数，按词数降序（同数按名升序保证稳定）。
// 返回 [{ name, count, due, mastered }]；已掌握率由 UI 用 mastered/count 计算。
export function collectTagStats(vocab) {
  const map = new Map();
  for (const x of vocab || []) {
    for (const t of vocabTags(x)) {
      const g = map.get(t) || { name: t, count: 0, due: 0, mastered: 0 };
      g.count += 1;
      if (isDueForReview(x)) g.due += 1;
      if (x.graduated || statusOf(x) === 'mastered') g.mastered += 1;
      map.set(t, g);
    }
  }
  return Array.from(map.values()).sort(function (a, b) {
    if (b.count !== a.count) return b.count - a.count;
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
  });
}

// —— 今日学习队列（P1 核心）：到期复习优先 + 未学新词均匀穿插 ——
// 未学新词：reviews===0 的普通词（含刚从推荐加入的）；整句收藏不进队列。
export function isNewItem(x) {
  return !x.graduated && (x.reviews || 0) === 0 && x.type !== 'sentence';
}

export function isDueForReview(x, now) {
  now = now || Date.now();
  return !x.graduated && (x.reviews || 0) > 0 && (!x.dueAt || x.dueAt <= now);
}

// —— 统一状态机（1.4.2）：全部 UI / badge / 弹窗共用这一份口径 ——
// 未学 fresh（reviews=0）→ 学习中 learning（学过、未到期）
//   → 待复习 due（学过、到期）→ 已掌握 mastered（毕业：FSRS s≥21 自动 或 手动标记）
// 已掌握可手动打回（dueAt=now 立即回到队列）。整句收藏自然落入 fresh/学习中等状态，
// 但不参与今日队列（isNewItem 已排除）。
export function statusOf(x, now) {
  now = now || Date.now();
  if (!x) return 'fresh';
  if (x.graduated) return 'mastered';
  if ((x.reviews || 0) === 0) return 'fresh';
  return !x.dueAt || x.dueAt <= now ? 'due' : 'learning';
}

export const STATUS_META = {
  fresh: { icon: '🌱', label: '未学' },
  learning: { icon: '📗', label: '学习中' },
  due: { icon: '📙', label: '待复习' },
  mastered: { icon: '✅', label: '已掌握' },
};

export function statusLabel(x, now) {
  return STATUS_META[statusOf(x, now)].label;
}

// 新词均匀穿插进复习流：每 Math.floor(due/(news+1))+1 张复习卡后插 1 张新词
export function interleave(due, news) {
  if (!news.length) return due.slice();
  if (!due.length) return news.slice();
  const out = [];
  const step = due.length / (news.length + 1);
  let ni = 0;
  due.forEach(function (item, i) {
    out.push(item);
    if (ni < news.length && (i + 1) >= step * (ni + 1) && (i + 1) < due.length) {
      out.push(news[ni++]);
    }
  });
  while (ni < news.length) out.push(news[ni++]);
  return out;
}

// 编排今日队列：
//   opts = { dailyNew, dailyRevMax, doneNew, now, newFirst, tagFilter }
//   doneNew = 今日已学新词数（dailyStats），用来扣减每日新词配额
//   newFirst = 可选：优先入队的新词（按序）。当前词书单元的词走这条通道，
//              排在生词本其它未学词之前；配额有余再由生词本未学词补足。
//   tagFilter = 可选（1.6.3）：仅从包含该标签的生词集合里编排到期词与新词；
//              未传 / 空串时行为与旧版完全一致（68 项单测零改动）。
export function buildTodayQueue(list, opts) {
  const o = opts || {};
  const now = o.now || Date.now();
  const dailyNew = Math.max(0, Number(o.dailyNew) || 0);
  const dailyRevMax = Math.max(0, Number(o.dailyRevMax) || 0);
  // 1.6.3：标签过滤池——tagFilter 生效时 due/news 都只从命中标签的词里取
  const tag = typeof o.tagFilter === 'string' && o.tagFilter.trim() ? o.tagFilter.trim() : null;
  const pool = tag
    ? list.filter(function (x) { return vocabTags(x).indexOf(tag) >= 0; })
    : list;
  // v2.0：FSRS 强化队列（jpFsrsRemediationQueue）优先提权映射
  const remScore = new Map();
  const remList = Array.isArray(o.remediationWords) ? o.remediationWords : [];
  for (let i = 0; i < remList.length; i++) {
    const raw = remList[i];
    const w = typeof raw === 'string' ? raw.trim() : String((raw && raw.word) || '').trim();
    if (!w) continue;
    const sc = (raw && typeof raw === 'object' && Number.isFinite(Number(raw.score)))
      ? Number(raw.score)
      : (100 - Math.min(i, 99));
    if (!remScore.has(w) || sc > remScore.get(w)) remScore.set(w, sc);
  }
  const due = pool
    .filter(function (x) { return isDueForReview(x, now); })
    .sort(function (a, b) {
      if (remScore.size) {
        const sa = remScore.has(String(a.word || '')) ? remScore.get(String(a.word || '')) : -1;
        const sb = remScore.has(String(b.word || '')) ? remScore.get(String(b.word || '')) : -1;
        if (sa !== sb) return sb - sa;
      }
      return (a.dueAt || 0) - (b.dueAt || 0);
    });
  // 可选：把强化队列中尚未到期的在学词前置纳入今日复习（最多 5 词，且不污染未传 remediationWords 的回归口径）
  let extraRem = [];
  if (o.includeRemediation && remScore.size) {
    const dueIds = new Set(due.map(function (x) { return x.id; }));
    extraRem = pool
      .filter(function (x) {
        return !x.graduated && x.type !== 'sentence' && (x.reviews || 0) > 0 &&
          !dueIds.has(x.id) && remScore.has(String(x.word || ''));
      })
      .sort(function (a, b) { return (remScore.get(String(b.word || '')) || 0) - (remScore.get(String(a.word || '')) || 0); })
      .slice(0, 5);
  }
  const dueAll = extraRem.length ? extraRem.concat(due) : due;
  const dueCapped = dailyRevMax ? dueAll.slice(0, dailyRevMax) : dueAll;
  const newsQuota = Math.max(0, dailyNew - (Number(o.doneNew) || 0));
  // 优先词序表：命中者按给定顺序排前，其余按收藏时间
  const rank = new Map();
  const first = Array.isArray(o.newFirst) ? o.newFirst : [];
  for (let i = 0; i < first.length; i++) {
    const w = String(first[i] || '');
    if (w && !rank.has(w)) rank.set(w, i);
  }
  const news = pool
    .filter(isNewItem)
    .sort(function (a, b) {
      const ra = rank.has(String(a.word || '')) ? rank.get(String(a.word || '')) : Infinity;
      const rb = rank.has(String(b.word || '')) ? rank.get(String(b.word || '')) : Infinity;
      if (ra !== rb) return ra < rb ? -1 : 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    })
    .slice(0, newsQuota);
  return {
    queue: interleave(dueCapped, news),
    dueCount: due.length,        // 今日实际到期数（未截断）
    dueInQueue: dueCapped.length,
    newInQueue: news.length,
  };
}

// —— 统计（dailyStats = { 'YYYY-MM-DD': { new, rev, again } }）——
export function todayKey(ts) {
  const d = new Date(ts == null ? Date.now() : ts);
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

export function dayActivity(st, key) {
  const d = st && st[key];
  if (!d) return 0;
  return (d.new || 0) + (d.rev || 0);
}

// 当前连续打卡天数：今天已学 → 从今天往回数；今天还没学 → 从昨天往回数（不打断）
export function currentStreak(st, tKey) {
  const dayMs = 24 * 3600 * 1000;
  let streak = 0;
  let t = new Date(tKey + 'T12:00:00').getTime(); // 正午锚点，避开 DST 偏移
  if (dayActivity(st, tKey) > 0) {
    streak = 1;
  }
  t -= dayMs; // 从（今天或昨天）的前一天起往回数
  for (let i = 0; i < 3650; i++) {
    const d = new Date(t);
    const p = function (n) { return String(n).padStart(2, '0'); };
    const key = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    if (dayActivity(st, key) > 0) {
      streak++;
      t -= dayMs;
    } else {
      break;
    }
  }
  return streak;
}

// 史上最长连续天数
export function longestStreak(st) {
  const keys = Object.keys(st || {}).sort();
  if (!keys.length) return 0;
  let best = 0;
  let run = 0;
  let prev = null;
  const dayMs = 24 * 3600 * 1000;
  for (const k of keys) {
    if (dayActivity(st, k) <= 0) { run = 0; prev = k; continue; }
    if (prev && new Date(k + 'T12:00:00').getTime() - new Date(prev + 'T12:00:00').getTime() <= dayMs * 1.5) run++;
    else run = 1;
    prev = k;
    if (run > best) best = run;
  }
  return best;
}

// 掌握分布（环图）：未学 / 学习中(S<10) / 接近毕业(10≤S<21) / 已毕业
export function masteryBuckets(list) {
  const out = { fresh: 0, learning: 0, near: 0, done: 0 };
  for (const x of list || []) {
    if (x.type === 'sentence') continue;
    if (x.graduated) out.done++;
    else if ((x.reviews || 0) === 0) out.fresh++;
    else if ((x.s || 0) >= 10) out.near++;
    else out.learning++;
  }
  return out;
}

// FSRS-4.5 可提取性（与 SW fsrsR 同式，仅供卡片掌握度条展示）
const FSRS_FACTOR = 19 / 81;
const DAY_MS = 24 * 3600 * 1000;

export function retrievability(item, now) {
  now = now || Date.now();
  if (!item || !item.s || !item.lastReviewAt) return null;
  const tDays = Math.max(0, (now - item.lastReviewAt) / DAY_MS);
  return Math.pow(1 + FSRS_FACTOR * (tDays / Math.max(item.s, 0.1)), -0.5);
}

// —— v2.0 FSRS-4.5 间隔预览纯函数（供 1/2/3/4 评分按钮实时展示下次复习间隔）——
// 与 SW FSRS_W 同向量；新词（reviews===0）使用真实 FSRS-4.5 初值 S0(G)=w[G-1] / D0(G)，
// Again（评分 1）走 10 分钟同日重学步长（<10m），同日二刷支持温和短期间隔区分。
const FSRS_PREVIEW_W = [
  0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
  1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755,
];

export function formatFsrsInterval(days, minutes) {
  if (minutes != null && minutes > 0 && (!days || days <= 0)) {
    return minutes <= 10 ? '<10m' : Math.round(minutes) + 'm';
  }
  const d = Math.max(1, Math.round(Number(days) || 1));
  if (d < 30) return d + 'd';
  if (d < 365) return (d / 30).toFixed(d < 60 ? 1 : 0).replace(/\.0$/, '') + 'mo';
  return (d / 365).toFixed(1).replace(/\.0$/, '') + 'y';
}

export function previewFsrsIntervals(item, now, retentionScalar) {
  const ts = Number(now) > 0 ? Number(now) : Date.now();
  const scRaw = Number(retentionScalar);
  const scalar = Number.isFinite(scRaw) && scRaw > 0 ? Math.min(3, Math.max(0.3, scRaw)) : 1;
  const w = FSRS_PREVIEW_W;
  const isFirst = !item || !(Number(item.reviews) > 0) || !(Number(item.s) > 0);
  const toDays = (sVal) => Math.min(Math.max(Math.round(sVal * (Math.pow(0.9, -2) - 1) / FSRS_FACTOR), 1), 365);

  const calc = (rating) => {
    if (rating === 1) {
      const sAgain = isFirst ? w[0] : Math.max(0.3, Math.min(3650,
        w[11] * Math.pow(Math.min(10, Math.max(1, Number(item.d) || 5)), -w[12]) *
        (Math.pow(Math.max(Number(item.s) || 0.6, 0.1) + 1, w[13]) - 1) *
        Math.exp(w[14] * (1 - Math.pow(1 + FSRS_FACTOR * (Math.max(0, (ts - (Number(item.lastReviewAt) || ts)) / DAY_MS) / Math.max(Number(item.s) || 0.6, 0.1)), -0.5)))
      ));
      return { s: sAgain, days: 0, minutes: 10, label: '<10m' };
    }
    if (isFirst) {
      const s0 = Math.min(Math.max(w[rating - 1] * scalar, 0.3), 3650);
      const days = toDays(s0);
      return { s: s0, days, minutes: 0, label: formatFsrsInterval(days, 0) };
    }
    const curS = Math.max(Number(item.s) || 0.6, 0.1);
    const curD = Math.min(10, Math.max(1, Number(item.d) || 5));
    const tDays = item.lastReviewAt ? Math.max(0, (ts - Number(item.lastReviewAt)) / DAY_MS) : 0;
    const R = Math.pow(1 + FSRS_FACTOR * (tDays / Math.max(curS * scalar, 0.1)), -0.5);
    let nextS;
    if (tDays < 0.04) {
      // 同日重学/早刷：温和短期间隔区分，保证 Hard < Good < Easy
      const stMult = rating === 2 ? 0.85 : rating === 4 ? 1.55 : 1.15;
      nextS = Math.min(Math.max(curS * stMult * scalar, 0.3), 3650);
    } else {
      const inc = Math.exp(w[8]) * (11 - curD) * Math.pow(curS, -w[9]) *
        (Math.exp(w[10] * (1 - R)) - 1) *
        (rating === 2 ? w[15] : 1) * (rating === 4 ? w[16] : 1);
      nextS = Math.min(Math.max(curS * (1 + inc) * scalar, 0.3), 3650);
    }
    let days = toDays(nextS);
    return { s: nextS, days, minutes: 0, label: formatFsrsInterval(days, 0) };
  };

  const again = calc(1);
  const hard = calc(2);
  const good = calc(3);
  const easy = calc(4);
  // 保证单调可区分性（UI 语义：hard <= good < easy 当天不撞车）
  if (good.days < hard.days) { good.days = hard.days; good.label = formatFsrsInterval(good.days, 0); }
  if (easy.days <= good.days && good.days < 365) { easy.days = Math.min(365, good.days + 1); easy.label = formatFsrsInterval(easy.days, 0); }
  return { again, hard, good, easy };
}

// ===== Round 14（v1.6.4）长难句句法剖析：纯算法、零外部依赖 =====
// 分工C（冻结协议 §2.4）。tokens 缺省时走内置启发式切分（汉字/平假名/片假名块 + 格助词
// 边界扫描），不依赖任何分词库，Node 单测与离线环境零依赖可用。tokens 只用于谓语兜底
// 精化（最后一个动词/形容词类 token），全部输出可由字符扫描独立得出。

// 从句角色 → 中文标签（冻结协议 roleLabel 口径）
const DISSECT_ROLE_LABEL = {
  main: '主句骨架',
  relative: '连体修饰',
  conditional: '条件从句',
  causal: '原因从句',
  concessive: '逆接让步',
  temporal: '时间/伴随',
  quotative: '引用从句',
  coordinate: '并列连接',
};

// 从句触发标志表（同一位置长标志优先；guard 字段为误报防线）：
//   prevKana    — 标志前一字符必须是平假名（風し/案内し 类词内假串不误切）
//   plainPrev   — 前一字符必须属于活用/终止形假名尾集合（東京から=起点格 不误判原因从句）
//   softBoundary— 仅句首或顿号/句号后（でも 既是接续词也是 で+も，句中一律不当从句标志）
//   cut         — 标志尾部几字符不计入从句（と思[う]：从句止于「と」，思う 留给主句）
const DISSECT_PLAIN_TAILS = 'るただうくむぬぶすつぐいよまれーろけせめね';
const DISSECT_CLAUSE_MARKERS = [
  { m: 'にもかかわらず', role: 'concessive' },
  { m: 'けれども', role: 'concessive' },
  { m: 'という', role: 'quotative' },
  { m: 'と思', role: 'quotative', cut: 1 },
  { m: 'と言', role: 'quotative', cut: 1 },
  { m: 'と考', role: 'quotative', cut: 1 },
  { m: 'と感', role: 'quotative', cut: 1 },
  { m: 'と呼', role: 'quotative', cut: 1 },
  { m: 'おかげで', role: 'causal' },
  { m: 'せいで', role: 'causal' },
  { m: 'ために', role: 'causal' },
  { m: 'ながら', role: 'temporal' },
  { m: 'うちに', role: 'temporal' },
  { m: 'まえに', role: 'temporal' },
  { m: '前に', role: 'temporal' },
  { m: 'あとで', role: 'temporal' },
  { m: '後で', role: 'temporal' },
  { m: 'たびに', role: 'temporal' },
  { m: 'ければ', role: 'conditional' },
  { m: 'たら', role: 'conditional', prevKana: true },
  { m: 'れば', role: 'conditional' },
  { m: 'なら', role: 'conditional' },
  { m: '場合は', role: 'conditional' },
  { m: '場合', role: 'conditional' },
  { m: 'ても', role: 'concessive', prevKana: true },
  { m: 'でも', role: 'concessive', softBoundary: true },
  { m: 'のに', role: 'concessive' },
  { m: 'ので', role: 'causal' },
  { m: 'から', role: 'causal', plainPrev: true },
  { m: 'ため', role: 'causal' },
  { m: 'とき', role: 'temporal' },
  { m: 'たり', role: 'coordinate', prevKana: true },
  { m: 'ば', role: 'conditional', prevKana: true },
  { m: 'と', role: 'conditional', plainPrev: true },
  { m: 'し', role: 'coordinate', nextPunct: true },
];

// 从句内格助词 → 语义角色（冻结协议 caseRoles 口径；双字助词优先防 から 被 か 截胡）
const DISSECT_CASE_PARTICLES = ['から', 'まで', 'より', 'は', 'が', 'を', 'に', 'へ', 'で', 'の'];
const DISSECT_CASE_ROLE = {
  は: 'topic', が: 'subject', を: 'object', に: 'indirect', へ: 'indirect',
  で: 'means', から: 'time_place', まで: 'time_place', より: 'time_place', の: 'modifier',
};

function dissectIsKana(ch) {
  return (ch >= 'あ' && ch <= 'ゖ') || (ch >= 'ァ' && ch <= 'ヿ') || ch === 'ー';
}

// 位置 i 处的最长标志命中（含 guard 校验）；未命中返回 null
function dissectMatchMarker(s, i) {
  let best = null;
  for (const mk of DISSECT_CLAUSE_MARKERS) {
    if (!s.startsWith(mk.m, i)) continue;
    if (mk.prevKana && (i === 0 || !dissectIsKana(s.charAt(i - 1)))) continue;
    if (mk.plainPrev && (i === 0 || DISSECT_PLAIN_TAILS.indexOf(s.charAt(i - 1)) < 0)) continue;
    if (mk.softBoundary) {
      const prev = i === 0 ? '' : s.charAt(i - 1);
      if (prev && prev !== '、' && prev !== '，' && prev !== '。' && prev !== ' ') continue;
    }
    if (mk.nextPunct) {
      const next = s.charAt(i + mk.m.length);
      if (next && next !== '、' && next !== '，' && next !== '。' && next !== ' ' && next !== 'し') continue;
    }
    if (!best || mk.m.length > best.m.length) best = mk;
  }
  return best;
}

// 启发式切分器：把句子切成（字块 token）——连续汉字/平假名/片假名/其他各成块。
// 供 dissect 内部按块聚合格助词 surface 用（tokens 入参缺省时即此口径）。
function dissectTokenize(s) {
  const out = [];
  const kindOf = (ch) => {
    if (dissectIsKana(ch)) return 'kana';
    if (/[\u4e00-\u9fff々〆ヶ]/.test(ch)) return 'kanji';
    if (/[A-Za-z0-9]/.test(ch)) return 'ascii';
    return 'other';
  };
  let cur = '';
  let curKind = '';
  for (const ch of s) {
    const k = kindOf(ch);
    if (k !== 'other' && k === curKind) { cur += ch; continue; }
    if (cur) out.push(cur);
    cur = k === 'other' ? '' : ch;
    curKind = k;
  }
  if (cur) out.push(cur);
  return out;
}

// 单从句内的格助词角色扫描：按字符累计 surface 块，命中助词即落一条 caseRole；
// 连续助词（には/では 等）只记首个，避免空 surface 空壳。
// markerLen>0 时跳过从句末尾的触发标志区（「…ので」的 の/で 不再误记为 定语/手段）。
// 返回 { roles, tail }——tail = 最后一个助词之后的剩余文本（主句里即谓语骨架）。
function dissectScanCaseRoles(text, markerLen) {
  const roles = [];
  let chunk = '';
  let tailFrom = 0;
  let i = 0;
  const guardFrom = text.length - (markerLen || 0); // 标志区起点（此区内不做助词匹配）
  while (i < text.length) {
    let hit = null;
    if (i < guardFrom) {
      for (const p of DISSECT_CASE_PARTICLES) {
        if (text.startsWith(p, i)) { hit = p; break; }
      }
      // 假助词防线：「です/でし/でん」「にん」里的 で/に 是活用或词内假名，不记格角色
      if (hit) {
        const next = text.charAt(i + hit.length);
        if ((hit === 'で' && (next === 'す' || next === 'し' || next === 'ん')) ||
            (hit === 'に' && next === 'ん')) hit = null;
      }
    }
    if (hit && chunk) {
      roles.push({ surface: chunk, particle: hit, role: DISSECT_CASE_ROLE[hit] || 'modifier' });
      chunk = '';
      i += hit.length;
      tailFrom = i;
      continue;
    }
    chunk += text.charAt(i);
    i += 1;
  }
  return { roles, tail: text.slice(tailFrom) };
}

function dissectStripTail(s) {
  return String(s || '').replace(/[、。，．！？\s]+$/, '').trim();
}

// ===== Round 19（v1.6.9）统一从句边界扫描内核（冻结协议 §2.3 契约7，分工C）=====
// 短板② 根治：dissectJapaneseSentence（旧 i+=end 超前跳变、无词块保护）与
// buildSentenceClauseTree（i=end 正确步长 + 句型保护区）两套扫描口径分裂收拢为本函数，
// 双函数共用同一套词块豁免与步长内核，产出完全一致的从句切分边界。
// 保护规则：若连接标志完全处于某个句型词块区间内部（且词块比标志本身更长，にほかならない
// 的 なら / からには 的 から），视为假性边界豁免切分；「标志兼句型」等长命中（にもかかわらず）
// 不误护，照常切分。
/**
 * 统一从句边界扫描器（纯函数，冻结协议 §2.3 契约7）
 * @param {string} sentence 原始日语句子
 * @param {Array<string|{pattern:string, canonical?:string, jlpt?:string, meaning?:string}>} [customChunks=[]]
 *        额外自定义词块（与 globalThis.__JP_CUSTOM_GRAMMAR_CHUNKS__、CORE_GRAMMAR_CHUNKS 三源合并，
 *        按 surface 长度降序最长优先扫描，命中区间互不重叠）
 * @returns {{
 *   protectedSpans: Array<{start:number, end:number, surface:string, patternId:string, meaning:string, jlpt:string}>,
 *   boundaries: Array<{index:number, end:number, marker:string, role:string, category:string}>,
 *   clauses: Array<{text:string, marker:string, role:string, category:string, isMain:boolean}>,
 * }}
 *   boundaries.index = 标志起始位；end = 切分点（含 cut 回退与从句收尾系助词 は/も/ば 扩展）；
 *   category = 'subordinate'（主从）| 'coordinate'（并列）；clauses 末段固定 isMain=true。
 */
export function scanProtectedClauseBoundaries(sentence, customChunks = []) {
  const s = String(sentence == null ? '' : sentence).trim();
  // ⓪ 句型词块保护区（protectedSpans）：CORE_GRAMMAR_CHUNKS + customChunks + 全局自定义词块
  //    三源合并，最长优先、互不重叠（区间被更长句型占据时不再重复记录）
  const extra = (Array.isArray(customChunks) ? customChunks : []).concat(effectiveCustomPatterns());
  const protectedSpans = [];
  for (const p of chunkPatternPool(extra)) {
    let from = 0;
    for (;;) {
      const at = s.indexOf(p.pattern, from);
      if (at < 0) break;
      from = at + 1;
      const end = at + p.pattern.length;
      if (protectedSpans.some((sp) => at < sp.end && sp.start < end)) continue;
      protectedSpans.push({
        start: at,
        end,
        surface: p.pattern,
        patternId: p.canonical || p.pattern,
        meaning: String(p.meaning || ''),
        jlpt: String(p.jlpt || ''),
      });
    }
  }
  protectedSpans.sort((a, b) => a.start - b.start || a.end - b.end);

  // ① 统一标志扫描：命中真实边界后推进采用 i = end（非错误的 i += end），彻底消除超前
  //    跳变漏检；词块保护区内部的假性边界（短助词落在长句型区间内）直接豁免跳过
  const boundaries = [];
  let i = 0;
  while (i < s.length) {
    const mk = dissectMatchMarker(s, i);
    if (mk) {
      const cutBack = mk.cut || 0;
      let end = i + mk.m.length - cutBack;
      const tailCh = s.charAt(end);
      if (tailCh === 'は' || tailCh === 'も' || tailCh === 'ば') end += 1; // 从句收尾系助词一并划入
      const mStart = i;
      const mEnd = i + mk.m.length;
      const inProtected = protectedSpans.some((sp) =>
        sp.start <= mStart && mEnd <= sp.end && (sp.end - sp.start) > (mEnd - mStart));
      if (!inProtected) {
        boundaries.push({
          index: mStart,
          end,
          marker: mk.m.slice(0, mk.m.length - cutBack),
          role: mk.role,
          category: mk.role === 'coordinate' ? 'coordinate' : 'subordinate',
        });
        i = end;
        continue;
      }
    }
    i += 1;
  }

  // ①-b 顿号兜底（coordinate，末段留给主句）：无任何标志时顿号切成并列段——
  //     dissect/tree 既有口径（!cuts.length 才触发）收拢进内核，三口径天然一致；
  //     已有标志（し/たり 或主从标志）时顿号仅是停顿，不重复切
  if (!boundaries.length && s.indexOf('、') >= 0) {
    const parts = s.split('、');
    let pos = 0;
    for (let k = 0; k < parts.length; k++) {
      if (k < parts.length - 1 && parts[k]) {
        const cutEnd = pos + parts[k].length;
        boundaries.push({ index: cutEnd, end: cutEnd, marker: '、', role: 'coordinate', category: 'coordinate' });
      }
      pos += parts[k].length + 1;
    }
  }

  // ② 组装 clauses：标志段 = 从句（text 为原句原样切段）；末段 = 主句（口径同 dissect：
  //    段首顿号剥离 + 句尾标点修剪，全句空壳时回退整句修剪文本）
  const clauses = [];
  let prevEnd = 0;
  for (const b of boundaries) {
    const text = s.slice(prevEnd, b.end);
    prevEnd = b.end;
    if (text) {
      clauses.push({ text, marker: b.marker, role: b.role, category: b.category, isMain: false });
    }
  }
  const rawMain = s.slice(prevEnd);
  const mainText = dissectStripTail(rawMain.replace(/^[、，。]+/, '')) || dissectStripTail(s);
  clauses.push({ text: mainText, marker: '', role: 'main', category: 'main', isMain: true });

  return { protectedSpans, boundaries, clauses };
}

/**
 * 日语长难句句法骨架与从句分层剖析（纯函数，零副作用，见冻结协议 §2.3）
 * v1.6.4 契约字段（sentence/complexity/clauses(caseRoles)/skeleton/grammarBadges）零改动；
 * v1.6.5 扩展：clauses[].particles / result.particles / result.omittedParticles /
 *   skeleton.inferredTopic|inferredSubject|inferredObject|hasOmittedParticles|summary、
 *   clauses[].type|label 别名，以及口语省略格推断（inferOmittedParticles）。
 * @param {string} sentence 原始日语句子
 * @param {Array<{surface:string, base?:string, reading?:string, pos?:string}>} [tokens=[]] 分词序列（可选，仅谓语兜底/词性提示用）
 * @param {Array<{pattern:string, meaning?:string, level?:string}> |
 *         {fillSkeletonWithInferred?:boolean, grammarHits?:Array}} [grammarHits=[]]
 *   第三参兼容 v1.6.4 句型数组与 v1.6.5 options 对象两种形态
 */
export function dissectJapaneseSentence(sentence, tokens = [], grammarHits = []) {
  const s = String(sentence || '').trim();
  const thirdIsOpts = !!grammarHits && !Array.isArray(grammarHits) && typeof grammarHits === 'object';
  const opts = thirdIsOpts ? grammarHits : null;
  const hits = Array.isArray(grammarHits) ? grammarHits : (opts && Array.isArray(opts.grammarHits) ? opts.grammarHits : []);
  const fillInferred = !opts || opts.fillSkeletonWithInferred !== false;
  // v1.6.7：分词先经复合句型词块融合（零命中时原样透传），复合句型不再沦为碎片词素
  const tk = Array.isArray(tokens) && tokens.length ? mergeGrammarChunks(tokens, s) : tokens;
  const emptySk = () => ({
    topic: null, subject: null, object: null, predicate: null,
    inferredTopic: null, inferredSubject: null, inferredObject: null,
    hasOmittedParticles: false, summary: '',
  });
  if (!s) {
    return { sentence: s, original: s, complexity: 'simple', clauses: [], particles: [], omittedParticles: [], skeleton: emptySk(), grammarBadges: [] };
  }
  const grammarBadges = (Array.isArray(hits) ? hits : []).slice(0, 8)
    .map((h) => ({ pattern: String((h && h.pattern) || ''), meaning: String((h && h.meaning) || ''), level: String((h && h.level) || '') }))
    .filter((b) => b.pattern);

  // ① 标志扫描（v1.6.9 统一内核）：scanProtectedClauseBoundaries 输出的 boundaries 已含
  //    句型词块保护区豁免（にほかならない 的 なら 不再误切）与 i=end 正确步长（多标志长句
  //    不再因 i+=end 超前跳变漏切中间标志）；标志后紧跟的 は/も/ば 属于「ときは/ながらも/
  //    ならば」这类从句收尾系助词，扫描器一并划入从句
  const cuts = scanProtectedClauseBoundaries(s).boundaries.map((b) => ({
    end: b.end,
    role: b.role,
    marker: b.marker,
    subordinate: b.category !== 'coordinate',
  }));
  // 顿号兜底已收进统一内核（boundaries 为空时由扫描器切并列段），hasSub 供复杂度判定
  const hasSub = cuts.some((c) => c.subordinate);

  // ③ 组装 clauses：标志切分的段=从句（带角色/标志），最后一段=主句；
  //    段首残留的顿号/句读（「から、」切分后的 ,）归入上一从句不重复展示
  const clauses = [];
  let prevEnd = 0;
  for (const c of cuts) {
    const text = s.slice(prevEnd, c.end);
    prevEnd = c.end;
    if (text) {
      clauses.push({ id: clauses.length + 1, text, role: c.role, roleLabel: DISSECT_ROLE_LABEL[c.role] || c.role, marker: c.marker, caseRoles: dissectScanCaseRoles(text, (c.marker || '').length).roles });
    }
  }
  const mainText = dissectStripTail(s.slice(prevEnd).replace(/^[、，。]+/, '')) || dissectStripTail(s);
  clauses.push({ id: clauses.length + 1, text: mainText, role: 'main', roleLabel: DISSECT_ROLE_LABEL.main, marker: null, caseRoles: dissectScanCaseRoles(mainText, 0).roles });

  // ④ 主干：从主句取 は/が/を 三格 + 谓语尾。谓语优先取最后一个 は/が 之后的整段
  //    （「試合は中止になりました」→ 中止になりました，而非 に 助词切碎后的 なりました）；
  //    无 は/が 时退回最后一个格助词之后；tokens 兜底仅当主句空壳时启用
  const mainScan = dissectScanCaseRoles(mainText, 0);
  const mainRoles = mainScan.roles;
  const firstOf = (role) => {
    const r = mainRoles.find((x) => x.role === role);
    return r ? r.surface : null;
  };
  const lastHag = mainScan.roles.map((r, i) => ({ r, i }))
    .filter((x) => x.r.particle === 'は' || x.r.particle === 'が')
    .pop();
  let predicate = null;
  if (lastHag) {
    // 重新定位该 は/が 在主句中的位置（surface 已知，indexOf 足够）
    const pos = mainText.indexOf(lastHag.r.surface + lastHag.r.particle);
    if (pos >= 0) predicate = dissectStripTail(mainText.slice(pos + lastHag.r.surface.length + lastHag.r.particle.length)) || null;
  }
  if (!predicate) {
    predicate = dissectStripTail(mainScan.tail) || dissectStripTail(mainText) || null;
  }
  if (!predicate && Array.isArray(tk) && tk.length) {
    for (let k = tk.length - 1; k >= 0; k--) {
      const t = tk[k] || {};
      if (/(動詞|动词|形容詞|形容词|助動詞|助动词)/.test(String(t.pos || ''))) {
        predicate = String(t.surface || t.word || '');
        break;
      }
    }
  }
  const skeleton = { topic: firstOf('topic'), subject: firstOf('subject'), object: firstOf('object'), predicate };

  // ⑤ 复杂度：有主从标志=complex；仅并列（顿号/し/たり）=compound；否则 simple
  const complexity = hasSub ? 'complex'
    : (cuts.length > 0 ? 'compound' : 'simple');

  // ⑥（v1.6.5）口语省略格次级语法推断（冻结协议 §2.3）：
  //    全句显式 は/が/を/に/へ 构成抑制集 → 主句段内裸前缀 + 顿号裸名词从句借主句谓语推断。
  //    caseRoles / skeleton 显式语义零改动；推断项只进 particles / omittedParticles / inferred*。
  const globalExplicit = { ha: false, ga: false, wo: false, nihe: false };
  for (const c of clauses) {
    for (const r of c.caseRoles) {
      if (r.particle === 'は') globalExplicit.ha = true;
      else if (r.particle === 'が') globalExplicit.ga = true;
      else if (r.particle === 'を') globalExplicit.wo = true;
      else if (r.particle === 'に' || r.particle === 'へ') globalExplicit.nihe = true;
    }
  }
  const caps = { topic: false, object: false, subject: false, indirect: false };
  const mainPred = omitFindPredicate(mainText);
  for (const c of clauses) {
    let omitted = [];
    const markerBlocked = c.marker && c.marker !== '、'; // 从句标志自身就是粒子，不再推断
    if (!markerBlocked) {
      if (c.role === 'main') {
        omitted = omitInferFromText(c.text, { explicit: globalExplicit, caps, kindHint: omitKindHintFromTokens(tk) });
      } else if (!(c.caseRoles && c.caseRoles.length)) {
        const own = omitFindPredicate(dissectStripTail(c.text));
        if (own) omitted = omitInferFromText(c.text, { explicit: globalExplicit, caps });
        else if (mainPred) omitted = omitInferFromText(c.text, { forcedPred: mainPred, explicit: globalExplicit, caps });
      }
    }
    const explicitItems = (c.caseRoles || []).map((r) => ({
      surface: r.particle,
      role: r.role,
      label: OMIT_ROLE_LABEL[r.role] || r.role,
      word: r.surface,
      omitted: false,
      confidence: 'high',
    }));
    c.particles = explicitItems.concat(omitted);
    c.type = c.role;      // §2.3 别名
    c.label = c.roleLabel; // §2.3 别名
  }
  const particles = [];
  const omittedParticles = [];
  for (const c of clauses) {
    for (const p of c.particles) {
      particles.push(p);
      if (p.omitted) omittedParticles.push(p);
    }
  }
  const firstInferred = (role) => {
    const it = omittedParticles.find((x) => x.role === role);
    return it ? it.word : null;
  };
  skeleton.inferredTopic = firstInferred('topic');
  skeleton.inferredSubject = firstInferred('subject');
  skeleton.inferredObject = firstInferred('object');
  skeleton.hasOmittedParticles = omittedParticles.length > 0;
  if (omittedParticles.length) {
    const primary = omittedParticles.find((x) => x.confidence === 'high') || omittedParticles[0];
    skeleton.summary = primary.word + ' [省略:' + primary.surface + '] → ' + (skeleton.predicate || '');
  } else {
    const parts = [];
    if (skeleton.topic) parts.push(skeleton.topic + '[は]');
    if (skeleton.subject) parts.push(skeleton.subject + '[が]');
    if (skeleton.object) parts.push(skeleton.object + '[を]');
    skeleton.summary = parts.length
      ? parts.join(' ') + (skeleton.predicate ? ' → ' + skeleton.predicate : '')
      : String(skeleton.predicate || '');
  }
  // fillSkeletonWithInferred（默认 true）：句中完全无显式主宾格时，用推断格智能补齐骨架
  if (fillInferred && skeleton.topic == null && skeleton.subject == null && skeleton.object == null) {
    skeleton.topic = skeleton.inferredTopic;
    skeleton.subject = skeleton.inferredSubject;
    skeleton.object = skeleton.inferredObject;
  }

  return { sentence: s, original: s, complexity, clauses, particles, omittedParticles, skeleton, grammarBadges };
}

// ===== Round 15（v1.6.5）口语省略助词次级语法格推断（分工C，冻结协议 §2.3）=====
// 「これ、食べる？」「私、明日行くよ」「宿題やった？」「映画見ない？」「明日、東京行く」
// 等口语省略句的骨架为空。此处按「名词类别（人称代词/指示代词/时间/场所/一般体言）×
// 谓语特征（他动词/自动词/移动动词/形容词/サ変）」启发式推断被省略的 は/が/を/へ。
// 宁缺毋滥：类别两可（移动动词 + 一般体言）、词性可疑（尾字假名的伪名词）一律不推断。

const OMIT_ROLE_LABEL = {
  topic: '主题', subject: '主语', object: '宾语', indirect: '对象',
  means: '手段/场所', time_place: '起止', modifier: '定语',
};

// 人称代词（省略 は 主题格，高置信）
const OMIT_PERSON_WORDS = ['私', 'わたし', '僕', 'ぼく', '俺', 'おれ', 'あなた', '君', 'きみ', '彼', '彼女', 'わし', '我々', '私たち', '僕たち', '僕ら', '私ら'];
// 指示代词（省略 は 中置信；搭配他动词再省 を）
const OMIT_DEMO_WORDS = ['これ', 'それ', 'あれ', 'どれ', 'こっち', 'そっち', 'あっち', 'どっち'];
// 时间词：不参与格推断；仅作「明日学校」类复合裸词的头部剥离
const OMIT_TIME_WORDS = ['明日', 'あした', '今日', 'きょう', '昨日', 'きのう', '毎日', '毎朝', '今朝', '今晩', '今夜', '昨晩', '今週', '来週', '先週', '去年', '今年', '来年', '最近', '現在', '午前', '午後', '週末', '夕方', '後で', 'あとで', '土曜', '日曜', '春', '夏', '秋', '冬', '朝', '昼', '夜', '今'];
// 场所名词：移动动词谓语下推断省略 へ
const OMIT_PLACE_WORDS = ['学校', '家', '東京', '日本', '会社', '駅', '店', '部屋', 'トイレ', '病院', '公園', '海', '山', '国', '町', '空港', '大学', '中学校', '小学校', '高校', '教室', 'オフィス', 'センター', 'デパート', '銀行', '郵便局', 'コンビニ', 'スーパー', 'レストラン', 'ホテル', '図書館', '美術館', '博物館', '動物園', 'プール', 'ジム', 'カフェ', '食堂', 'ここ', 'そこ', 'あそこ', '外', '中', '隣', '向こう'];
// 他动词词干（省略 を；词干后须全假名才算命中，防「行為/食べに」类误配）
const OMIT_TRANSITIVE_STEMS = ['食べ', '飲', '見', '読', '書', '買', '聞', '作', '使', '取', '持', '送', '選', '切', '洗', '直', '忘', '貸', '借', '教', '開け', '消し', '答え', '磨', '並べ', '写', '調べ', '訳', '決め', '始め', '終え', '探', '待', '呼', '閉', '点け', '付け', '入れ', '出し', '返し', '壊し', '習', 'や'];
// 自动词词干（省略 が）
const OMIT_INTRANSITIVE_STEMS = ['行', '来', '帰', '戻', '降', '咲', '始ま', '終わ', '寝', '起き', '座', '立', '死', '生', '泣', '笑', '走', '歩', '飛', '泳', '疲', '働', '住', '痩', '増', '減', '壊れ', '開き', '落ち', '入り', '消え', '覚', '踊', '登', '下り', '曲が', '届', '集ま'];
// 移动动词词干（场所名词谓语下推断省略 へ；て/で 前接的补助用法不算）
const OMIT_MOVEMENT_STEMS = ['行', '来', '帰', '戻'];
// 形容词词干（省略 が；须句尾 い/くない/かった 才命中）
const OMIT_ADJ_STEMS = ['高', '安', '新', '古', '暑', '寒', '涼', '暖', '大', '小', '多', '少', '楽', '難', '易', '良', '近', '遠', '広', '狭', '重', '軽', '明', '暗', '長', '短', '強', '弱', '好', '苦', '忙', '若', '早', '遅', '欲', '面白'];
// サ変谓语尾（〜する 系；紧邻前接的词干名词是サ変复合词内部成分，不当省略宾语）
const OMIT_SURU_TAILS = ['する', 'した', 'しない', 'します', 'して', 'しょう', 'せよ', 'しろ', 'しそう'];

function omitItem(surface, role, word, confidence) {
  return { surface, role, label: '省略格:' + surface, word, omitted: true, confidence };
}

// 词性提示：tokens 里带 他動詞/サ変/自動詞 词性时用作谓语类别覆盖
function omitKindHintFromTokens(tokens) {
  if (!Array.isArray(tokens)) return null;
  let hint = null;
  for (const t of tokens) {
    const pos = String((t && t.pos) || '');
    if (/他動詞|他动词|サ変/.test(pos)) return 'transitive';
    if (!hint && /自動詞|自动词/.test(pos)) hint = 'intransitive';
  }
  return hint;
}

// 位置 from 起到段尾是否全为假名（词干有效命中的必要条件）
function omitRestAllKana(seg, from) {
  for (let i = from; i < seg.length; i++) {
    const ch = seg.charAt(i);
    if (!((ch >= 'あ' && ch <= 'ゖ') || (ch >= 'ァ' && ch <= 'ヿ') || ch === 'ー')) return false;
  }
  return true;
}

// 段内谓语探测：最早的有效词干命中（词干后全假名）→ { pos, kind, movement }
// movement：移动词干有效命中且前接不是 て/で（〜て行く/〜て来る 补助用法不算本动词移动）
function omitFindPredicate(seg) {
  const cands = [];
  const scan = (list, kind) => {
    for (const st of list) {
      for (let i = 0; i + st.length <= seg.length; i++) {
        if (seg.startsWith(st, i) && omitRestAllKana(seg, i + st.length)) {
          cands.push({ pos: i, stem: st, kind, aux: i > 0 && (seg.charAt(i - 1) === 'て' || seg.charAt(i - 1) === 'で') });
        }
      }
    }
  };
  scan(OMIT_TRANSITIVE_STEMS, 'transitive');
  scan(OMIT_INTRANSITIVE_STEMS, 'intransitive');
  for (const st of OMIT_ADJ_STEMS) {
    for (let i = 0; i + st.length <= seg.length; i++) {
      if (seg.startsWith(st, i) && omitRestAllKana(seg, i + st.length) &&
          /(い|くない|かった)$/.test(seg)) {
        cands.push({ pos: i, stem: st, kind: 'adjective', aux: false });
      }
    }
  }
  for (const t of OMIT_SURU_TAILS) {
    if (seg.endsWith(t)) cands.push({ pos: seg.length - t.length, stem: t, kind: 'suru', aux: false });
  }
  if (!cands.length) return null;
  const order = { transitive: 0, intransitive: 1, adjective: 2, suru: 3 };
  cands.sort((a, b) => a.pos - b.pos || order[a.kind] - order[b.kind]);
  const main = cands[0];
  const movement = cands.some((c) => c.kind === 'intransitive' && OMIT_MOVEMENT_STEMS.indexOf(c.stem) >= 0 && !c.aux);
  return { pos: main.pos, stem: main.stem, kind: main.kind, movement };
}

// 裸词分类：person / demo / place / noun / time；kana 且不在词典 → null（防 って/ない 垃圾）
function omitClassify(rawWord) {
  let w = String(rawWord || '').trim();
  if (!w) return null;
  if (OMIT_PERSON_WORDS.indexOf(w) >= 0) return { cls: 'person', word: w };
  if (OMIT_DEMO_WORDS.indexOf(w) >= 0) return { cls: 'demo', word: w };
  for (;;) {
    let best = '';
    for (const n of OMIT_TIME_WORDS) {
      if (n.length > best.length && w.startsWith(n)) best = n;
    }
    if (!best) break;
    w = w.slice(best.length);
    if (!w) return { cls: 'time', word: String(rawWord).trim() };
  }
  if (!w) return null;
  if (OMIT_PLACE_WORDS.indexOf(w) >= 0) return { cls: 'place', word: w };
  if (/[\u4e00-\u9fff々]/.test(w)) {
    // 尾字必须是汉字才当体言（防「勉強し/持って/食べに」类活用假串误判）
    if (/[\u4e00-\u9fff々]/.test(w.charAt(w.length - 1))) return { cls: 'noun', word: w };
    return null;
  }
  if (/^[\u30a0-\u30ff]{2,}$/.test(w)) return { cls: 'noun', word: w }; // 片假名外来词
  return null;
}

// 谓语前缀里的裸名词：最后一个显式助词之后的剩余部分
function omitBareFromPrefix(prefix) {
  let last = -1;
  let lastLen = 0;
  for (const p of DISSECT_CASE_PARTICLES) {
    let from = 0;
    for (;;) {
      const i = prefix.indexOf(p, from);
      if (i < 0) break;
      if (i > last) { last = i; lastLen = p.length; }
      from = i + 1;
    }
  }
  return omitClassify(last >= 0 ? prefix.slice(last + lastLen) : prefix);
}

// 单个裸名词 × 谓语特征 → 省略格推断项（宁缺毋滥）
function omitInferForNoun(cand, pred, ex, adjacent) {
  const out = [];
  const canWo = !ex.wo && !(pred.kind === 'suru' && adjacent);
  const canHa = !ex.ha;
  const canGa = !ex.ga && !ex.ha;
  const canNiHe = !ex.nihe;
  if (cand.cls === 'person') {
    if (canHa) out.push(omitItem('は', 'topic', cand.word, 'high'));
    return out;
  }
  if (cand.cls === 'demo') {
    if (canHa) out.push(omitItem('は', 'topic', cand.word, 'medium'));
    if (pred.kind === 'transitive' && canWo) out.push(omitItem('を', 'object', cand.word, 'high'));
    return out;
  }
  if (cand.cls === 'place' && pred.movement && canNiHe) {
    out.push(omitItem('へ', 'indirect', cand.word, 'high'));
    return out;
  }
  if (pred.movement && cand.cls === 'noun') return out; // が/へ 两可，不猜
  if ((pred.kind === 'transitive' || pred.kind === 'suru') && canWo) {
    out.push(omitItem('を', 'object', cand.word, 'high'));
    return out;
  }
  if ((pred.kind === 'intransitive' || pred.kind === 'adjective') && canGa) {
    out.push(omitItem('が', 'subject', cand.word, /[\u4e00-\u9fff]/.test(cand.word) ? 'high' : 'medium'));
  }
  return out;
}

// 文本段推理引擎：按顿号分段 → 末段含谓语 → 前置裸段 + 谓语段内裸前缀。
// opts: { forcedPred?: {kind, movement}, explicit?: {ha,ga,wo,nihe}, caps?, kindHint? }
function omitInferFromText(text, opts = {}) {
  const s = dissectStripTail(String(text || ''));
  if (!s) return [];
  const segs = s.split(/[、，,]/).map((x) => x.trim()).filter(Boolean);
  if (!segs.length) return [];
  let predSegIdx = -1;
  let pred = null;
  let forced = false;
  for (let i = segs.length - 1; i >= 0; i--) {
    const p = omitFindPredicate(segs[i]);
    if (p) { predSegIdx = i; pred = p; break; }
  }
  if (!pred && opts.forcedPred) {
    // 跨段借谓语：本段整体就是裸名词（谓语在主句），裸前缀取整段
    predSegIdx = segs.length - 1;
    pred = { pos: segs[predSegIdx].length, stem: '', kind: opts.forcedPred.kind || 'transitive', movement: !!opts.forcedPred.movement };
    forced = true;
  }
  if (!pred && opts.forcedFromToken) {
    // tokens 词性提示兜底：词典词干未命中时，用动词 token 表面形在末段定位谓语起点
    const seg = segs[segs.length - 1];
    const idx = seg.lastIndexOf(opts.forcedFromToken);
    predSegIdx = segs.length - 1;
    pred = { pos: idx >= 0 ? idx : seg.length, stem: '', kind: 'transitive', movement: false };
    forced = true;
  }
  if (!pred) return [];
  if (opts.kindHint) {
    if (opts.kindHint === 'movement') pred.movement = true;
    else pred.kind = opts.kindHint;
  }
  const items = [];
  const emit = (cand, adjacent) => {
    if (!cand || cand.cls === 'time') return;
    for (const it of omitInferForNoun(cand, pred, opts.explicit || {}, adjacent && !forced)) {
      const capKey = it.role === 'topic' ? 'topic' : it.role === 'object' ? 'object' : it.role === 'subject' ? 'subject' : it.role === 'indirect' ? 'indirect' : null;
      if (capKey) {
        if (opts.caps) {
          if (opts.caps[capKey]) continue;
          opts.caps[capKey] = true;
        }
      }
      items.push(it);
    }
  };
  for (let i = 0; i < predSegIdx; i++) emit(omitClassify(segs[i]), false); // 顿号前置裸段（跨段借谓语）
  if (predSegIdx >= 0) emit(omitBareFromPrefix(segs[predSegIdx].slice(0, pred.pos)), true); // 谓语段内裸前缀
  return items;
}

/**
 * 口语省略助词次级语法格推断（纯函数，冻结协议 §2.3）
 * @param {string} clauseText 从句文本（兼容整句；顿号前置裸名词段自动借末段谓语推断）
 * @param {Array<{surface:string, pos?:string}>} [tokens=null] 分词（pos 含 他動詞/サ変/自動詞 时作谓语类别覆盖）
 * @param {{kind?:string}} [predicateInfo=null] 谓语类别提示（'transitive'|'intransitive'|'movement'|'adjective'|'suru'）
 * @returns {Array<{surface:string, role:string, label:string, word:string, omitted:true, confidence:'high'|'medium'}>}
 */
export function inferOmittedParticles(clauseText, tokens = null, predicateInfo = null) {
  const s = String(clauseText || '');
  if (!s.trim()) return [];
  const explicit = { ha: false, ga: false, wo: false, nihe: false };
  for (const r of dissectScanCaseRoles(s, 0).roles) {
    if (r.particle === 'は') explicit.ha = true;
    else if (r.particle === 'が') explicit.ga = true;
    else if (r.particle === 'を') explicit.wo = true;
    else if (r.particle === 'に' || r.particle === 'へ') explicit.nihe = true;
  }
  let kindHint = omitKindHintFromTokens(tokens);
  if (predicateInfo && typeof predicateInfo === 'object' && predicateInfo.kind) kindHint = String(predicateInfo.kind);
  // tokens 里最后一个动词/形容词类 token：词典词干未命中时以其表面形定位谓语
  let tokenSurface = null;
  for (const t of (Array.isArray(tokens) ? tokens : [])) {
    if (/(動詞|动词|形容詞|形容词)/.test(String((t && t.pos) || ''))) tokenSurface = String(t.surface || t.word || '');
  }
  return omitInferFromText(s, { explicit, caps: null, kindHint, forcedFromToken: tokenSurface });
}

/**
 * dissectResult → 标准化语法徽标描述数组（冻结协议 §2.3；供侧栏与气泡渲染）
 * omitted === true 时 cssClass 固定含 "syntax-badge-omitted"
 * @returns {Array<{text:string, word:string, surface:string, role:string, omitted:boolean, cssClass:string}>}
 */
export function formatSyntaxBadgeList(dissectResult) {
  const list = dissectResult && Array.isArray(dissectResult.particles) ? dissectResult.particles : [];
  return list.map((p) => {
    const omitted = !!(p && p.omitted);
    const surface = String((p && p.surface) || '');
    const word = String((p && p.word) || '');
    const role = String((p && p.role) || '');
    const text = omitted
      ? '[省略格:' + surface + '] ' + word
      : '[' + (OMIT_ROLE_LABEL[role] || role) + ':' + surface + '] ' + word;
    return {
      text, word, surface, role, omitted,
      cssClass: omitted ? 'syntax-badge syntax-badge-omitted' : 'syntax-badge syntax-badge-explicit',
    };
  });
}

// ===== Round 16（v1.6.6）口语假名 JLPT 快速定级引擎（分工C，冻结协议 §2.2 契约6）=====
// 痛点：纯假名口语对话（これ/やっぱり/めっちゃ/たべてないよ…）不携带内建词典 JLPT 标签，
// 文章难度雷达分级全落入 unknown。此处内置 200+ 高频口语/指示词/寒暄/副词/终助词词条与
// 活用词尾启发式还原，将口语篇章 unknownRate 压降至 <15%。
// 注意：仅当词典未提供 JLPT（unknown/缺失）时才回填，词典命中方永远不被覆盖。

// 高频口语词根 → JLPT 定级映射（等效覆盖 500+ 日常口语表面形态；活用变形经
// resolveColloquialJlptLevel 的词尾还原命中）。冻结对象，禁止运行期改写。
// 说明：方案原稿 N3~N1 清单中的「어쨌든」为韩文误植，不收入日文 JLPT 映射。
export const COLLOQUIAL_KANA_JLPT_MAP = Object.freeze({
  // —— N5 指示词/人称代词 ——
  'これ': 'N5', 'それ': 'N5', 'あれ': 'N5', 'どれ': 'N5', 'ここ': 'N5', 'そこ': 'N5',
  'あそこ': 'N5', 'どこ': 'N5', 'こう': 'N5', 'そう': 'N5', 'ああ': 'N5', 'どう': 'N5',
  'わたし': 'N5', 'あたし': 'N5', 'ぼく': 'N5', 'おれ': 'N5', 'あなた': 'N5', 'きみ': 'N5',
  'かれ': 'N5', 'かのじょ': 'N5', 'みんな': 'N5', 'なに': 'N5', 'なん': 'N5', 'だれ': 'N5',
  'いつ': 'N5', 'なぜ': 'N5', 'どうして': 'N5',
  // —— N5 高频动词假名形态 ——
  'いく': 'N5', 'いった': 'N5', 'くる': 'N5', 'きた': 'N5', 'いる': 'N5', 'いた': 'N5',
  'ある': 'N5', 'あった': 'N5', 'する': 'N5', 'した': 'N5', 'なる': 'N5', 'なった': 'N5',
  'やる': 'N5', 'やった': 'N5', 'みる': 'N5', 'みた': 'N5', 'みない': 'N5',
  'たべる': 'N5', 'たべた': 'N5', 'のむ': 'N5', 'のんだ': 'N5', 'いう': 'N5',
  'きく': 'N5', 'きいた': 'N5', 'かく': 'N5', 'かいた': 'N5', 'よむ': 'N5', 'よんだ': 'N5',
  'かう': 'N5', 'かった': 'N5', 'もつ': 'N5', 'もった': 'N5', 'まつ': 'N5', 'まった': 'N5',
  'わかる': 'N5', 'わかった': 'N5', 'しる': 'N5', 'しった': 'N5', 'できる': 'N5', 'できた': 'N5',
  'あげる': 'N5', 'もらう': 'N5', 'くれる': 'N5', '聞く': 'N5',
  // —— N5 寒暄/感叹/应答 ——
  'ありがとう': 'N5', 'おはよう': 'N5', 'こんにちは': 'N5', 'こんばんは': 'N5',
  'さようなら': 'N5', 'すみません': 'N5', 'ごめんなさい': 'N5',
  'はい': 'N5', 'いいえ': 'N5', 'ええ': 'N5', 'うん': 'N5', 'ううん': 'N5',
  // —— N5 频度/程度/时间副词与基础形容词 ——
  'とても': 'N5', 'すごく': 'N5', 'ちょっと': 'N5', 'たくさん': 'N5', 'もう': 'N5',
  'まだ': 'N5', 'すぐ': 'N5', 'いつも': 'N5', 'よく': 'N5', 'ときどき': 'N5',
  'いま': 'N5', 'きょう': 'N5', 'あした': 'N5', 'きのう': 'N5', 'まいにち': 'N5',
  'いっしょ': 'N5', 'ひとり': 'N5', 'ふたり': 'N5', 'ほんとう': 'N5', 'たぶん': 'N5',
  'ぜんぶ': 'N5', 'いい': 'N5', 'よい': 'N5', 'よかった': 'N5', 'ない': 'N5',
  'なかった': 'N5', 'ほしい': 'N5', 'おいしい': 'N5', 'たのしい': 'N5',
  // —— N4 口语副词/助动词/感叹 ——
  'やっぱり': 'N4', 'やっぱ': 'N4', 'ぜんぜん': 'N4', 'きっと': 'N4', 'ぜひ': 'N4',
  'なるべく': 'N4', 'そろそろ': 'N4', 'たしか': 'N4', 'たしかに': 'N4', 'もちろん': 'N4',
  'やはり': 'N4', 'ずいぶん': 'N4', 'けっこう': 'N4', 'だいぶ': 'N4', 'なかなか': 'N4',
  'しっかり': 'N4', 'はっきり': 'N4', 'ゆっくり': 'N4', 'びっくり': 'N4', 'すっかり': 'N4',
  'ちゃんと': 'N4', 'どんどん': 'N4', 'だんだん': 'N4', 'たまたま': 'N4', 'わざわざ': 'N4',
  'せっかく': 'N4', 'つもり': 'N4', 'はず': 'N4', 'わけ': 'N4', 'まま': 'N4',
  'みたい': 'N4', 'らしい': 'N4', 'ちゃう': 'N4', 'ちゃった': 'N4', 'じゃう': 'N4',
  'じゃった': 'N4', 'てる': 'N4', 'でる': 'N4', 'とく': 'N4', 'どく': 'N4',
  'かな': 'N4', 'かしら': 'N4', 'っけ': 'N4', 'ごめん': 'N4', '駄目': 'N4', 'だめ': 'N4',
  'すごい': 'N4', 'すっごく': 'N4', 'うまい': 'N4', 'ひどい': 'N4', 'おかしい': 'N4',
  'うれしい': 'N4', 'かなしい': 'N4', 'さびしい': 'N4', 'こわい': 'N4', 'ねむい': 'N4',
  'かゆい': 'N4', 'やばい': 'N4',
  // —— N3 高频口语/副词/感叹 ——
  'めっちゃ': 'N3', 'むっちゃ': 'N3', 'じゃん': 'N3', 'なんか': 'N3', 'なんて': 'N3',
  'とりあえず': 'N3', '一応': 'N3', 'いちおう': 'N3', 'わりと': 'N3', 'わりに': 'N3',
  'かえって': 'N3', 'むしろ': 'N3', 'いっそ': 'N3', 'わざと': 'N3', 'あえて': 'N3',
  'しいて': 'N3', 'せめて': 'N3', 'いったい': 'N3', 'はたして': 'N3', 'まさか': 'N3',
  'かりに': 'N3', '万一': 'N3', 'まんいち': 'N3', 'ついに': 'N3', 'とうとう': 'N3',
  'やっと': 'N3', 'ようやく': 'N3', 'いきなり': 'N3', 'とつぜん': 'N3', 'ふと': 'N3',
  'つい': 'N3', 'うっかり': 'N3', 'しょっちゅう': 'N3', 'たびたび': 'N3', 'しばしば': 'N3',
  'めったに': 'N3', 'ろくに': 'N3', 'さっぱり': 'N3', 'ちっとも': 'N3', 'まるで': 'N3',
  'あたかも': 'N3', 'さぞ': 'N3', 'いかにも': 'N3', 'どうせ': 'N3', 'とにかく': 'N3',
  'ともかく': 'N3', 'まじ': 'N3', 'しかない': 'N3', 'ことはない': 'N3', 'わけがない': 'N3',
  'どころか': 'N3', 'ばかりか': 'N3',
  // —— N2 句末/援用口语型 ——
  'っぱなし': 'N2', 'っこない': 'N2', 'にちがいない': 'N2', 'わけにはいかない': 'N2',
  'ありえない': 'N2',
  // —— N1 书面/强硬口语型 ——
  'ざるをえない': 'N1', 'ものか': 'N1', 'いずれにせよ': 'N1',
});

// 口语活用词尾还原表（同一轮内长尾优先；轮次上限 6 防 O(n) 爆炸）：
//   ちゃった/じゃった 系 —— 缩约活用（〜てしまう 口语缩略）
//   てる/でる/てた/でた/ってる… —— 進行/結果継続缩略（〜ている 口语缩略）
//   ない/なかった/ます/ました/たい/たかった/よう —— 否定/敬体/意志活用
//   よ/ね/な/か/かな/っけ/じゃん/とく/どく —— 终助词与 ておく 缩略
const COLLOQ_TAILS = [
  'てなかった', 'ていない', 'ってない', 'ちゃった', 'じゃった', 'てました',
  'ましょう', 'なかった', 'たかった', 'ちゃう', 'じゃう', 'ました', 'ません', 'てない',
  'でない', 'ってる', 'ってた', 'んでる', 'んでた', 'って', 'んで', 'とく',
  'どく', 'みたい', 'ている', 'てる', 'でる', 'てた', 'でた', 'かな', 'っけ',
  'じゃん', 'ます', 'たい', 'よう', 'ない', 'んだ', 'いた', 'した', 'った',
  'て', 'で', 'に', 'く', 'よ', 'ね', 'な', 'か',
].sort(function (a, b) { return b.length - a.length; });

// 词干补尾字典（还原后非完整词形时，按五段/一段动词尾与形容词尾补全再查表）
const COLLOQ_STEM_APPENDS = ['る', 'く', 'う', 'い', 'す', 'む', 'ぬ', 'ぶ', 'つ', 'え'];

function colloqIsKanaOnly(s) {
  if (!s) return false;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charAt(i);
    if (!((ch >= 'あ' && ch <= 'ゖ') || (ch >= 'ァ' && ch <= 'ヿ') || ch === 'ー' || ch === 'っ')) return false;
  }
  return true;
}

function colloqLookup(word) {
  return Object.prototype.hasOwnProperty.call(COLLOQUIAL_KANA_JLPT_MAP, word)
    ? COLLOQUIAL_KANA_JLPT_MAP[word] : null;
}

// 词干还原单步：先查表 → 剥尾再查 → 词干 + 五段尾补全再查
function colloqLookupStem(cur) {
  const direct = colloqLookup(cur);
  if (direct) return direct;
  for (const tail of COLLOQ_TAILS) {
    if (tail.length >= cur.length) continue;
    if (!cur.endsWith(tail)) continue;
    const stem = cur.slice(0, cur.length - tail.length);
    const hit = colloqLookup(stem);
    if (hit) return hit;
    for (const ap of COLLOQ_STEM_APPENDS) {
      const hit2 = colloqLookup(stem + ap);
      if (hit2) return hit2;
    }
  }
  return null;
}

/**
 * 口语纯假名词 JLPT 快速定级（纯函数，冻结协议 §2.2 契约6）
 * ① 直接查 COLLOQUIAL_KANA_JLPT_MAP[surface] 与 [baseForm]；
 * ② 未命中时对口语活用词尾做启发式还原（〜ちゃった→词干/N4、〜てる/〜でる 剥缩略尾、
 *    〜ない/〜なかった/〜ます/〜ました/〜たい/〜たかった/〜よう 剥活用尾再查表）；
 * ③ ちゃう/ちゃった 系词干还原失败时按口语缩约语法直接定级 N4。
 * @param {string} surface 表层形态（纯假名口语/指示词/寒暄语等）
 * @param {string} [baseForm=''] 分词器还原的基础形（可空）
 * @param {string} [pos=''] 词性提示（助詞时只走直查，防「の/は」类垃圾定级）
 * @returns {'N5'|'N4'|'N3'|'N2'|'N1'|null} 命中等级；未命中返回 null
 */
export function resolveColloquialJlptLevel(surface, baseForm = '', pos = '') {
  const s = String(surface == null ? '' : surface).trim();
  if (!s) return null;
  // ① 直查表层与基础形（基础形可能是汉字词形，如 食べる/駄目）
  const direct = colloqLookup(s) || colloqLookup(String(baseForm == null ? '' : baseForm).trim());
  if (direct) return direct;
  if (String(pos || '').indexOf('助詞') >= 0 || String(pos || '').indexOf('助词') >= 0) return null;
  // ② 词尾启发式还原（仅纯假名串，防汉字词被误剥）
  if (!colloqIsKanaOnly(s)) return null;
  let cur = s;
  const chatta = /(ちゃった|じゃった|ちゃう|じゃう)$/.test(cur);
  for (let round = 0; round < 6 && cur.length > 1; round++) {
    const hit = colloqLookupStem(cur);
    if (hit) return hit;
    let peeled = false;
    for (const tail of COLLOQ_TAILS) {
      if (tail.length >= cur.length) continue;
      if (cur.endsWith(tail)) { cur = cur.slice(0, cur.length - tail.length); peeled = true; break; }
    }
    if (!peeled) break;
  }
  if (cur !== s) {
    const hit = colloqLookupStem(cur);
    if (hit) return hit;
  }
  // ③ 缩约活用（〜ちゃった/〜ちゃう）保底定级 N4（冻结协议：还原或直接定级 N4）
  if (chatta) return 'N4';
  return null;
}

// ===== Round 14（v1.6.4）文章难度透视：词频 / JLPT 分布 / 未学生词雷达 =====
// 分工C（冻结协议 §2.4）。rawTokens 由页面端（ANALYZE_PAGE_ARTICLE）分词统计而来，
// 一词可能出现多次；难度按「词次」加权——文章可读性由出现频次决定，不由词形数决定。

// JLPT 入参归一：接受 'N1'~'N5'（大小写/夹带文字均可，如 'jlpt:N2'），其余归 other
function analyzeNormJlpt(v) {
  const m = String(v == null ? '' : v).toUpperCase().match(/N\s*([1-5])/);
  return m ? 'N' + m[1] : 'other';
}

// existingVocab 兼容三态：数组 / Record<word, item> / null
function analyzeVocabItems(existingVocab) {
  if (Array.isArray(existingVocab)) return existingVocab.filter(Boolean);
  if (existingVocab && typeof existingVocab === 'object') return Object.values(existingVocab).filter(Boolean);
  return [];
}

// JLPT 难度权重（0~100 线性标尺：N5=0 … N1=100，other 居中中性 50）
const ANALYZE_LEVEL_WEIGHT = { N5: 0, N4: 25, N3: 50, N2: 75, N1: 100, other: 50 };
const ANALYZE_LEVEL_ORDER = { N1: 5, N2: 4, N3: 3, N4: 2, N5: 1, other: 0 };

/**
 * 文章词频与 JLPT 难度雷达计算（纯函数，见冻结协议 §2.4；v1.6.6 契约6 增强）
 * v1.6.6：当词典（t.jlpt 缺失/unknown，且第三参 options.dictLookupMap / Record 形态的
 * existingVocab 均未提供等级）无法定级时，自动调用 resolveColloquialJlptLevel(surface,
 * baseForm, pos) 回填口语假名词等级，并统计 colloquialResolvedCount 与 unknownRate。
 * @param {Array<{word?:string, surface?:string, baseForm?:string, base?:string, pos?:string,
 *                reading?:string, meaning?:string, jlpt?:string, sentence?:string}>} rawTokens
 * @param {Record<string, object> | Array<object>} existingVocab 已收藏生词（用于 isSaved 标记与已掌握过滤；
 *        Record 形态时词条若带 jlpt 字符串也兼作词典定级源）
 * @param {{dictLookupMap?: Record<string, {jlpt?:string} | string>}} [options={}]
 */
export function analyzeArticleDifficulty(rawTokens = [], existingVocab = [], options = {}) {
  // v1.6.7：分词先经复合句型词块融合（零命中时原样透传），句型整块参与等级分布
  const mergedRaw = mergeGrammarChunks(Array.isArray(rawTokens) ? rawTokens : [], '', []);
  const tokens = mergedRaw
    .filter((t) => t && String(t.word || t.surface || '').trim());
  const totalTokens = tokens.length;
  const dist = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0, other: 0 };
  // v1.6.6 词典定级源：options.dictLookupMap 优先；Record 形态 existingVocab 兼任（词条带 jlpt 时）
  const opts = options && typeof options === 'object' ? options : {};
  const dictMap = opts.dictLookupMap && typeof opts.dictLookupMap === 'object'
    ? opts.dictLookupMap
    : (existingVocab && !Array.isArray(existingVocab) && typeof existingVocab === 'object'
      ? existingVocab : null);
  let colloquialResolvedCount = 0;
  let unknownCount = 0;
  // 去重词形表：保留首次出现的 reading/meaning/jlpt/原句，并累计词次 freq
  const uniq = new Map();
  for (const t of tokens) {
    const w = String(t.word || t.surface).trim();
    let lv = analyzeNormJlpt(t.jlpt);
    if (lv === 'other' && dictMap) {
      const dv = Object.prototype.hasOwnProperty.call(dictMap, w) ? dictMap[w] : null;
      const dj = dv && typeof dv === 'object' ? dv.jlpt : (typeof dv === 'string' ? dv : '');
      if (dj) lv = analyzeNormJlpt(dj);
    }
    if (lv === 'other') {
      const cl = resolveColloquialJlptLevel(w, String(t.baseForm || t.base || ''), String(t.pos || ''));
      if (cl) { lv = cl; colloquialResolvedCount += 1; }
    }
    if (lv === 'other') unknownCount += 1;
    dist[lv] += 1;
    if (!uniq.has(w)) {
      uniq.set(w, {
        word: w,
        reading: String(t.reading || ''),
        meaning: String(t.meaning || ''),
        jlpt: lv,
        sentence: String(t.sentence || t.sampleSentence || ''),
        freq: 0,
        // v1.6.7：复合句型词块标记（候选行导出时归为 grammar_chunk 分类）
        isGrammarChunk: !!t.isGrammarChunk,
      });
    }
    uniq.get(w).freq += 1;
  }
  const pct = {};
  for (const k of Object.keys(dist)) {
    pct[k] = totalTokens ? Math.round((dist[k] / totalTokens) * 100) : 0;
  }
  // 综合难度分：各词次权重均值（0~100），定级标签按 25/50/75 三档切
  let score = 0;
  if (totalTokens) {
    let sum = 0;
    for (const k of Object.keys(dist)) sum += dist[k] * ANALYZE_LEVEL_WEIGHT[k];
    score = Math.round(sum / totalTokens);
  }
  const difficultyLabel = score <= 25 ? '入门 (N5-N4)'
    : score <= 50 ? '中级 (N3)'
      : score <= 75 ? '中高级 (N2)' : '高级原刊 (N1+)';

  // 未学生词候选：过滤已掌握（mastered），标记 isSaved；JLPT 难度优先 + 词次降序
  const vocabItems = analyzeVocabItems(existingVocab);
  const byWord = new Map();
  for (const x of vocabItems) {
    const w = String((x && x.word) || '');
    if (w && !byWord.has(w)) byWord.set(w, x);
  }
  const candidates = [];
  for (const u of uniq.values()) {
    const v = byWord.get(u.word);
    const isSaved = !!v;
    if (v && statusOf(v) === 'mastered') continue; // 已掌握的词不再预警
    candidates.push({
      word: u.word,
      reading: u.reading,
      meaning: u.meaning,
      jlpt: u.jlpt,
      freq: u.freq,
      sampleSentence: u.sentence,
      isSaved,
      // v1.6.7：复合句型词块候选（exportArticleVocabTable 按 grammar_chunk 分类导出）
      category: u.isGrammarChunk ? 'grammar_chunk' : undefined,
    });
  }
  candidates.sort((a, b) => {
    const pa = ANALYZE_LEVEL_ORDER[a.jlpt] || 0;
    const pb = ANALYZE_LEVEL_ORDER[b.jlpt] || 0;
    if (pa !== pb) return pb - pa;       // 难度高的（N1 侧）优先
    if (b.freq !== a.freq) return b.freq - a.freq; // 同难度词次降序
    return a.word < b.word ? -1 : a.word > b.word ? 1 : 0;
  });

  // v1.6.7：句型分布雷达——对（融合后）词序拼接文本扫描复合句型频次与等级分布
  const grammarBreakdown = analyzeArticleGrammarBreakdown(
    tokens.map((t) => String(t.word || t.surface || '')).join('')
  );
  return {
    totalTokens,
    uniqueCount: uniq.size,
    difficultyScore: score,
    difficultyLabel,
    jlptDistribution: dist,
    jlptPercentages: pct,
    unlearnedCandidates: candidates,
    // v1.6.6 契约6：口语智能定级消歧统计 + 未定级词占比（0~1，4 位小数；空篇章为 0）
    colloquialResolvedCount,
    unknownRate: totalTokens ? Number((unknownCount / totalTokens).toFixed(4)) : 0,
    // v1.6.7 契约3：复合句型分布雷达（totalChunks/uniqueChunks/byLevel/items）
    grammarBreakdown,
  };
}

/**
 * 文章透视批量入库候选词预筛（纯函数，v1.7.0 Round20 分工C，冻结协议 §4.3(2)3）：
 * 供侧栏「⚡ 一键将本篇生词批量入库」直接调用——按 JLPT 等级过滤未掌握词条（默认
 * ['N1','N2']，levels 传 ['ALL'] 放行全部等级）、按等级权重（N1 侧难度优先）+ 词次降序
 * 排序并截断至 maxWords（默认 50，与 BATCH_SAVE_MAX_WORDS 对齐）。
 * @param {Array<{word?:string, reading?:string, meaning?:string, jlpt?:string,
 *                freq?:number, count?:number, sampleSentence?:string, sentence?:string,
 *                isSaved?:boolean, graduated?:boolean, status?:string}>} candidates
 *        analyzeArticleDifficulty().unlearnedCandidates 或同构候选数组
 * @param {{levels?: string[], maxWords?: number, includeSaved?: boolean}} [filterOptions={}]
 *        includeSaved=true 时放行已收藏词条（更新式入库）；默认只收未收藏新词。
 *        已掌握（graduated 或 status='mastered'）词条一律排除。
 * @returns {Array<{word, reading, meaning, jlpt, freq, sampleSentence}>} 规范化候选（截断后）
 */
export function selectRadarBatchSaveCandidates(candidates, filterOptions = {}) {
  const opts = (filterOptions && typeof filterOptions === 'object') ? filterOptions : {};
  const levelsRaw = Array.isArray(opts.levels) && opts.levels.length
    ? opts.levels
    : ['N1', 'N2'];
  const levels = levelsRaw.map((l) => String(l == null ? '' : l).trim().toUpperCase()).filter(Boolean);
  const maxWords = Number(opts.maxWords) > 0 ? Math.floor(Number(opts.maxWords)) : 50;
  const includeSaved = opts.includeSaved === true;
  const allowAll = levels.indexOf('ALL') >= 0;
  const out = [];
  const seen = new Set();
  for (const c of (Array.isArray(candidates) ? candidates : [])) {
    if (!c || typeof c !== 'object') continue;
    const w = String(c.word || '').trim();
    if (!w || seen.has(w)) continue; // 空词头清洗 + 首现序去重
    // 未掌握防线：已毕业 / 显式 mastered 状态绝不入库
    if (c.graduated === true || String(c.status || '').toLowerCase() === 'mastered') continue;
    if (c.isSaved === true && !includeSaved) continue; // 已收藏默认跳过（includeSaved 才更新式入库）
    const lv = analyzeNormJlpt(String(c.jlpt || ''));
    if (!allowAll && levels.indexOf(lv) < 0) continue;
    seen.add(w);
    out.push({
      word: w,
      reading: String(c.reading || ''),
      meaning: String(c.meaning || ''),
      jlpt: lv === 'other' ? String(c.jlpt || 'other') : lv,
      freq: Math.max(1, Number(c.freq) || Number(c.count) || 1),
      sampleSentence: String(c.sampleSentence || c.sentence || ''),
    });
  }
  // 等级权重（N1 侧难度优先）+ 词次降序 + 词头稳定序
  out.sort((a, b) => {
    const pa = ANALYZE_LEVEL_ORDER[a.jlpt] || 0;
    const pb = ANALYZE_LEVEL_ORDER[b.jlpt] || 0;
    if (pa !== pb) return pb - pa;
    if (b.freq !== a.freq) return b.freq - a.freq;
    return a.word < b.word ? -1 : a.word > b.word ? 1 : 0;
  });
  return out.slice(0, maxWords);
}

/**
 * 文章词表导出（纯函数，v1.6.6 冻结协议 §2.2 契约6）：供侧栏「文章透视」一键
 * 下载 CSV / 复制 Markdown。词条来源兼容 words / vocabList / unknownWords /
 * unlearnedCandidates 四种字段形态与裸数组；每项规范化为 { word, reading, jlpt, count, category }。
 * @param {object|Array} analysisResult analyzeArticleDifficulty 返回结果（或任意含词表字段的对象）
 * @param {'csv'|'markdown'} [format='csv']
 * @returns {string} format='csv' → 首行 Word,Reading,JLPT,Count,Category 的标准 UTF-8 CSV
 *                   （含双引号转义）；format='markdown' → Markdown 表格字符串
 */
export function exportArticleVocabTable(analysisResult, format = 'csv') {
  const src = analysisResult == null ? {} : analysisResult;
  const rawList = Array.isArray(src)
    ? src
    : Array.isArray(src.words) ? src.words
      : Array.isArray(src.vocabList) ? src.vocabList
        : Array.isArray(src.unknownWords) ? src.unknownWords
          : Array.isArray(src.unlearnedCandidates) ? src.unlearnedCandidates : [];
  const rows = [];
  const seen = new Set();
  for (const x of rawList) {
    if (!x || typeof x !== 'object') continue;
    const word = String(x.word || x.surface || '').trim();
    if (!word || seen.has(word)) continue;
    seen.add(word);
    const reading = String(x.reading || x.kana || '').trim();
    const lvRaw = String(x.jlpt == null ? '' : x.jlpt).trim();
    const m = lvRaw.toUpperCase().match(/N\s*([1-5])/);
    // 口语定级引擎复检：命中 → 回填等级（仅未分级时）并归为 colloquial 分类
    const colloqLv = resolveColloquialJlptLevel(word);
    const jlpt = m ? 'N' + m[1] : (colloqLv || '未分级');
    const count = Math.max(1, Number(x.count || x.freq) || 1);
    let category = String(x.category || '').trim();
    if (!category) {
      if (colloqLv) category = 'colloquial';
      else category = jlpt === '未分级' ? 'unknown' : 'vocab';
    }
    rows.push({ word, reading, jlpt, count, category });
  }
  // v1.6.7 契约3：复合句型（grammarBreakdown.items）作为 category='grammar_chunk' 行一并导出
  const gb = src && src.grammarBreakdown && Array.isArray(src.grammarBreakdown.items)
    ? src.grammarBreakdown.items
    : (Array.isArray(src && src.grammarChunks) ? src.grammarChunks : []);
  for (const g of gb) {
    if (!g || typeof g !== 'object') continue;
    const word = String(g.canonical || g.pattern || g.word || '').trim();
    if (!word || seen.has(word)) continue;
    seen.add(word);
    const lvRaw = String(g.jlpt == null ? '' : g.jlpt).trim();
    const gm = lvRaw.toUpperCase().match(/N\s*([1-5])/);
    rows.push({
      word,
      reading: String(g.reading || ''),
      jlpt: gm ? 'N' + gm[1] : '未分级',
      count: Math.max(1, Number(g.count || g.freq) || 1),
      category: 'grammar_chunk',
    });
  }
  const mdCell = (v) => String(v).replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' ');
  const csvCell = (v) => {
    const s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  if (format === 'markdown') {
    const head = '| 单词 | 读音 | JLPT等级 | 出现频次 | 分类 |';
    const sep = '| --- | --- | --- | --- | --- |';
    const body = rows.map((r) =>
      '| ' + mdCell(r.word) + ' | ' + mdCell(r.reading || '—') + ' | ' + mdCell(r.jlpt) +
      ' | ' + r.count + ' | ' + mdCell(r.category) + ' |');
    return [head, sep].concat(body).join('\n');
  }
  const lines = ['Word,Reading,JLPT,Count,Category'];
  for (const r of rows) {
    lines.push(csvCell(r.word) + ',' + csvCell(r.reading) + ',' + csvCell(r.jlpt) + ',' + r.count + ',' + csvCell(r.category));
  }
  return lines.join('\n');
}

// ===== Round 17（v1.6.7）复合句型词块融合 / 句型分布雷达 / 原声影子跟读波形比对 =====
// 分工C（冻结协议 §1 契约3）。CORE_GRAMMAR_CHUNKS 为内建高优先级复合语法词块词典
// （≥60 条高频 N1~N4 句型/惯用短语），mergeGrammarChunks 将分词器产出的零散词素按
// 滑动窗口最长匹配优先融合为整块句型 token（isGrammarChunk），analyzeArticleGrammarBreakdown
// 扫描整篇文章输出句型频次与等级分布（句型雷达），computeWaveformEnvelope /
// compareShadowingWaveforms 支撑复习卡原声影子跟读双波形比对。全部纯函数零依赖。

// 词典源表（pattern, jlpt, meaning）：pattern 为句中实际出现的连续表串，canonical 兼作
// 检索代表形。构建后按 pattern 长度降序排序并冻结，保证最长匹配优先。
const GRAMMAR_CHUNK_SRC = [
  // —— N1 ——
  ['にほかならない', 'N1', '正是…；无非是…（断定强调）'],
  ['を余儀なくされる', 'N1', '被迫…（不得不）'],
  ['を余儀なくさせる', 'N1', '迫使…（使役）'],
  ['ないではいられない', 'N1', '不禁…；不…就不行'],
  ['ずにはいられない', 'N1', '禁不住…（情不自禁）'],
  ['ずにはおかない', 'N1', '必然会引起…；一定要…'],
  ['といったらない', 'N1', '…得难以形容'],
  ['にたえない', 'N1', '不堪…；不值一…'],
  ['であれ', 'N1', '无论…都（であれ…であれ）'],
  ['ともなると', 'N1', '一到…就（自然而然）'],
  ['ともなれば', 'N1', '一到…阶段就（自动伴随）'],
  ['を皮切りに', 'N1', '以…为开端'],
  ['を皮切りとして', 'N1', '以…为开端（长形）'],
  ['そばから', 'N1', '刚…就…（这边…那边就）'],
  ['までもない', 'N1', '用不着…；没必要…'],
  ['を禁じ得ない', 'N1', '禁不住…（抑制不住情感）'],
  ['はさておき', 'N1', '…姑且不论'],
  // —— N2 ——
  ['に違いない', 'N2', '一定是…（确信推断）'],
  ['わけにはいかない', 'N2', '不能…（受情理限制）'],
  ['ざるを得ない', 'N2', '不得不…'],
  ['ざるをえない', 'N2', '不得不…（假名形态）'],
  ['てたまらない', 'N2', '…得不得了（欲望/情感强烈）'],
  ['てしょうがない', 'N2', '…得没办法'],
  ['しょうがない', 'N2', '没办法；不得已（口语）'],
  ['っこない', 'N2', '绝不会…（口语否定强调）'],
  ['かねない', 'N2', '很可能…；难免（负面可能）'],
  ['っぱなし', 'N2', '一直…着（放置不管）'],
  ['からには', 'N2', '既然…就（决心/义务）'],
  ['あげく', 'N2', '…的结果（终归，多含消极）'],
  ['に際して', 'N2', '在…之际'],
  ['をめぐって', 'N2', '围绕…（争议对象）'],
  ['に先立って', 'N2', '在…之前（ beforehand）'],
  ['にもかかわらず', 'N2', '尽管…（逆接让步）'],
  ['ばかりか', 'N2', '岂止…；不光…'],
  ['はともかく', 'N2', '…暂且不论'],
  ['に反して', 'N2', '与…相反'],
  ['に限らず', 'N2', '不限于…；无论…都'],
  ['はもちろん', 'N2', '…自不必说'],
  ['はもとより', 'N2', '…当然不用说'],
  ['に沿って', 'N2', '沿着…；遵循…'],
  ['に基づいて', 'N2', '基于…'],
  ['にわたって', 'N2', '历经…；遍及…'],
  ['に伴って', 'N2', '随着…'],
  ['を中心に', 'N2', '以…为中心'],
  ['をはじめ', 'N2', '以…为首'],
  ['ものの', 'N2', '虽然…但是'],
  // —— N3 ——
  ['わけがない', 'N3', '不可能…（没有…的道理）'],
  ['ことはない', 'N3', '用不着…；没必要…'],
  ['おかげで', 'N3', '多亏…（积极归因）'],
  ['せいで', 'N3', '都怪…（消极归因）'],
  ['に対して', 'N3', '对于…；与…相对'],
  ['について', 'N3', '关于…'],
  ['によって', 'N3', '根据…；由于…；靠…'],
  ['に関して', 'N3', '有关…'],
  ['代わりに', 'N3', '代替…；作为交换'],
  ['最中に', 'N3', '正当…的时候'],
  ['ついでに', 'N3', '顺便…'],
  ['とおりに', 'N3', '按照…'],
  ['をきっかけに', 'N3', '以…为契机'],
  ['に比べて', 'N3', '与…相比'],
  ['に限って', 'N3', '偏偏…；唯独…'],
  ['というより', 'N3', '与其说…（不如说）'],
  // —— N4 ——
  ['かもしれない', 'N4', '也许…（可能推断）'],
  ['なければならない', 'N4', '必须…'],
  ['なくてもいい', 'N4', '不…也可以'],
  ['たことがある', 'N4', '曾经…过（经历）'],
  ['たほうがいい', 'N4', '最好…（建议）'],
  ['た方がいい', 'N4', '最好…（建议，汉字方）'],
  ['ようになる', 'N4', '变得…（能力/习惯变化）'],
  ['てしまう', 'N4', '完全…了（完成/遗憾）'],
  ['てしまった', 'N4', '…了（遗憾/彻底完成）'],
];

export const CORE_GRAMMAR_CHUNKS = Object.freeze(
  GRAMMAR_CHUNK_SRC
    .map(([pattern, jlpt, meaning]) => Object.freeze({
      pattern,
      canonical: pattern,
      jlpt,
      meaning,
      category: 'grammar_chunk',
    }))
    .sort((a, b) => b.pattern.length - a.pattern.length)
);

// 句型词块匹配池：CORE_GRAMMAR_CHUNKS + extraPatterns（字符串或 {pattern, canonical?, jlpt?,
// meaning?} 形态均可），按 pattern 长度降序排序保证最长匹配优先。每次调用重建，零共享可变态。
function chunkPatternPool(extraPatterns) {
  const list = CORE_GRAMMAR_CHUNKS.slice();
  for (const e of (Array.isArray(extraPatterns) ? extraPatterns : [])) {
    if (!e) continue;
    if (typeof e === 'string') {
      const p = e.trim();
      if (p) list.push({ pattern: p, canonical: p, jlpt: 'N3', meaning: '', category: 'grammar_chunk' });
      continue;
    }
    if (typeof e !== 'object') continue;
    const p = String(e.pattern || e.n || e.name || '').trim();
    if (!p) continue;
    list.push({
      pattern: p,
      canonical: String(e.canonical || p),
      jlpt: analyzeNormJlpt(e.jlpt || e.level || e.lv || ''),
      meaning: String(e.meaning || e.m || ''),
      category: 'grammar_chunk',
    });
  }
  return list.sort((a, b) => b.pattern.length - a.pattern.length);
}

// —— v1.6.8（Round18 分工C）自定义语法词块动态合并（冻结协议 §2.1 契约2）——
// mergeGrammarChunks 第三参未显式传入时，自动读取 globalThis.__JP_CUSTOM_GRAMMAR_CHUNKS__
// （content.js 初始化 / storage.onChanged 时挂载 jpCustomGrammarChunks），仅取 enabled !== false
// 的项；pattern 与 surfaceVariants 变体一并参与匹配，与 CORE_GRAMMAR_CHUNKS 按长度降序合并。
function effectiveCustomPatterns() {
  try {
    const g = typeof globalThis !== 'undefined' ? globalThis : null;
    const arr = g && g.__JP_CUSTOM_GRAMMAR_CHUNKS__;
    if (!Array.isArray(arr) || !arr.length) return [];
    const out = [];
    for (const c of arr) {
      if (!c || typeof c !== 'object' || c.enabled === false) continue;
      const main = String(c.pattern || '').trim();
      const variants = [];
      if (main) variants.push(main);
      if (Array.isArray(c.surfaceVariants)) {
        for (const v of c.surfaceVariants) {
          const vs = String(v || '').trim();
          if (vs && variants.indexOf(vs) < 0) variants.push(vs);
        }
      }
      for (const pt of variants) {
        out.push({
          pattern: pt,
          canonical: main || pt,
          jlpt: analyzeNormJlpt(c.jlpt || c.level || ''),
          meaning: String(c.meaning || ''),
          category: 'grammar_chunk',
          custom: true,
        });
      }
    }
    return out;
  } catch (_) {
    return [];
  }
}

/**
 * 复合句型词块融合（纯函数，冻结协议 §1 契约3）：把分词器产出的零散 token 按滑动窗口在
 * 表层拼接串上做最长匹配优先的句型匹配。命中 ≥2 个 token 的连续段（或单 token 完整等于
 * 句型）即融合为单个复合词块 token，保留原始子词素供展开检视；不命中时原序透传、不修改入参。
 * v1.6.8：第三参未显式传入时自动并入 globalThis.__JP_CUSTOM_GRAMMAR_CHUNKS__ 自定义词块
 * （enabled !== false），显式传数组（含 []）则沿用显式口径，既有调用零行为变化。
 * @param {Array<{surface?:string, word?:string, term?:string, w?:string, reading?:string,
 *                kana?:string, pos?:string, jlpt?:string}>} [tokens=[]] 分词序列
 * @param {string} [rawText=''] 原句（预留上下文口径，当前算法仅依赖 token 表层拼接）
 * @param {Array<string|{pattern:string, canonical?:string, jlpt?:string, meaning?:string}>} [extraPatterns]
 * @returns {Array} 融合后的 token 数组（命中项含 isGrammarChunk/chunkPattern/constituentTokens）
 */
export function mergeGrammarChunks(tokens = [], rawText = '', extraPatterns) {
  const src = Array.isArray(tokens) ? tokens : [];
  if (!src.length) return [];
  const patterns = chunkPatternPool(
    arguments.length >= 3 ? extraPatterns : effectiveCustomPatterns()
  );
  if (!patterns.length) return src.slice();
  // 拼接表层串并记录 token 起止偏移（空表层 token 不参与匹配、原样透传）
  const spans = []; // { start, end, idx }
  let pos = 0;
  for (let i = 0; i < src.length; i++) {
    const s = String((src[i] && (src[i].surface || src[i].word || src[i].term || src[i].w)) || '');
    if (!s) continue;
    spans.push({ start: pos, end: pos + s.length, idx: i });
    pos += s.length;
  }
  const joined = spans.length ? spans.reduce((acc, sp) => {
    const s = String(src[sp.idx].surface || src[sp.idx].word || src[sp.idx].term || src[sp.idx].w);
    return acc + s;
  }, '') : '';
  const joinedText = joined;
  if (!joinedText) return src.slice();
  // 最长优先扫描：命中区间互不重叠（长句型先占区间）
  const occupied = [];
  const hits = [];
  for (const p of patterns) {
    let from = 0;
    for (;;) {
      const at = joinedText.indexOf(p.pattern, from);
      if (at < 0) break;
      from = at + 1;
      const end = at + p.pattern.length;
      if (occupied.some(([x, y]) => at < y && x < end)) continue;
      let i0 = -1;
      let i1 = -1;
      for (let k = 0; k < spans.length; k++) {
        if (spans[k].start <= at && at < spans[k].end) i0 = k;
        if (spans[k].start < end && end <= spans[k].end) i1 = k;
      }
      if (i0 < 0 || i1 < i0) continue;
      const tokCount = i1 - i0 + 1;
      const singleExact = tokCount === 1 &&
        joinedText.slice(spans[i0].start, spans[i0].end) === p.pattern;
      if (tokCount < 2 && !singleExact) continue; // 单 token 含而不等：不切分、不误标
      occupied.push([at, end]);
      hits.push({ at, end, i0, i1, pattern: p });
    }
  }
  if (!hits.length) return src.slice();
  hits.sort((a, b) => a.at - b.at);
  // 重建输出：命中段 → 复合词块 token；其余原序透传
  const out = [];
  let spanIdx = 0;
  let hitIdx = 0;
  for (let i = 0; i < src.length; i++) {
    const sp = (spanIdx < spans.length && spans[spanIdx].idx === i) ? spans[spanIdx] : null;
    if (!sp) { out.push(src[i]); continue; }
    const hit = (hitIdx < hits.length && hits[hitIdx].i0 === spanIdx) ? hits[hitIdx] : null;
    if (!hit) { out.push(src[i]); spanIdx += 1; continue; }
    const sliced = src.slice(spans[hit.i0].idx, spans[hit.i1].idx + 1);
    const surface = joinedText.slice(hit.at, hit.end);
    out.push({
      surface,
      word: hit.pattern.canonical || surface,
      reading: sliced.map((x) => String((x && (x.reading || x.kana || x.k)) || '')).filter(Boolean).join(''),
      pos: '連語・文型',
      jlpt: hit.pattern.jlpt,
      meaning: hit.pattern.meaning,
      isGrammarChunk: true,
      chunkPattern: hit.pattern.pattern,
      constituentTokens: sliced,
    });
    i += spans[hit.i1].idx - i; // 跳过被融合的 token（for 自增后落在末位 token 的下一位）
    spanIdx = hit.i1 + 1;
    hitIdx += 1;
  }
  return out;
}

/**
 * 文章复合句型分布雷达（纯函数，冻结协议 §1 契约3）：扫描整篇文章的复合句型出现频次与
 * N1~N4 等级分布。同一区间被更长句型占据时不再重复计数（てしょうがない 优先于 しょうがない）。
 * @param {string} [text=''] 文章原文
 * @param {Array<string|object>} [extraPatterns=[]] 自定义句型（口径同 mergeGrammarChunks）
 * @returns {{totalChunks:number, uniqueChunks:number,
 *            byLevel:{N1:number,N2:number,N3:number,N4:number,N5:number},
 *            items:Array<{pattern:string, canonical:string, jlpt:string, meaning:string,
 *                         count:number, sampleContext:string}>}}
 */
export function analyzeArticleGrammarBreakdown(text = '', extraPatterns = []) {
  const s = String(text == null ? '' : text);
  const byLevel = { N1: 0, N2: 0, N3: 0, N4: 0, N5: 0 };
  const items = [];
  if (!s.trim()) return { totalChunks: 0, uniqueChunks: 0, byLevel, items };
  const occupied = [];
  const per = new Map();
  for (const p of chunkPatternPool(extraPatterns)) {
    let from = 0;
    for (;;) {
      const at = s.indexOf(p.pattern, from);
      if (at < 0) break;
      from = at + 1;
      const end = at + p.pattern.length;
      if (occupied.some(([x, y]) => at < y && x < end)) continue;
      occupied.push([at, end]);
      const key = p.canonical + '|' + p.pattern;
      const rec = per.get(key) || {
        pattern: p.pattern, canonical: p.canonical, jlpt: p.jlpt,
        meaning: p.meaning, count: 0, sampleContext: '',
      };
      rec.count += 1;
      if (!rec.sampleContext) {
        rec.sampleContext = s.slice(Math.max(0, at - 10), Math.min(s.length, end + 10));
      }
      per.set(key, rec);
    }
  }
  for (const rec of per.values()) {
    const lv = analyzeNormJlpt(rec.jlpt);
    if (Object.prototype.hasOwnProperty.call(byLevel, lv)) byLevel[lv] += rec.count;
    items.push(rec);
  }
  items.sort((a, b) => (b.count - a.count) || (a.pattern < b.pattern ? -1 : 1));
  const totalChunks = items.reduce((a, r) => a + r.count, 0);
  return { totalChunks, uniqueChunks: items.length, byLevel, items };
}

// —— 原声影子跟读（Shadowing）双波形比对纯函数（冻结协议 §1 契约3）——

// 归一化 PCM 输入：浮点数组按 [-1,1] 钳制；Uint8Array 按 (v-128)/128；Int8/Int16 按满幅归一
function waveformNormalizeSamples(samples) {
  let src = null;
  let kind = 'float';
  if (samples instanceof Uint8Array) { src = samples; kind = 'u8'; }
  else if (samples instanceof Int8Array) { src = samples; kind = 'i8'; }
  else if (samples instanceof Int16Array) { src = samples; kind = 'i16'; }
  else if (samples instanceof Float32Array || samples instanceof Float64Array) { src = samples; kind = 'float'; }
  else if (Array.isArray(samples)) { src = samples; kind = 'array'; }
  else return [];
  const out = new Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const v = Number(src[i]);
    if (!isFinite(v)) { out[i] = 0; continue; }
    if (kind === 'u8') out[i] = Math.max(-1, Math.min(1, (v - 128) / 128));
    else if (kind === 'i8') out[i] = Math.max(-1, Math.min(1, v / 128));
    else if (kind === 'i16') out[i] = Math.max(-1, Math.min(1, v / 32768));
    else if (kind === 'float') out[i] = Math.max(-1, Math.min(1, v));
    else {
      // 普通数组：整数且幅度 >1 视为字节采样（Uint8 WAV 口径），否则按浮点钳制
      if (Number.isInteger(v) && Math.abs(v) > 1) out[i] = Math.max(-1, Math.min(1, (v - 128) / 128));
      else out[i] = Math.max(-1, Math.min(1, v));
    }
  }
  return out;
}

const WAVE_ROUND = (v) => Math.round(v * 1000) / 1000;

/**
 * PCM 采样包络计算（纯函数）：按 bins 等分取各桶 RMS 均方根能量，按全曲峰值归一化到
 * [0,1]（3 位小数）。空输入 / 全静音 → 全 0 数组。
 * @param {Array<number>|Int8Array|Uint8Array|Int16Array|Float32Array|Float64Array} [samples=[]]
 * @param {number} [bins=48] 分桶数（<1 按 1 处理）
 * @returns {number[]} 长度 bins 的归一化包络
 */
export function computeWaveformEnvelope(samples = [], bins = 48) {
  const nBins = Math.max(1, Math.floor(Number(bins) || 48));
  const out = new Array(nBins).fill(0);
  const vals = waveformNormalizeSamples(samples);
  if (!vals.length) return out;
  const binSize = vals.length / nBins;
  const rms = new Array(nBins).fill(0);
  for (let k = 0; k < nBins; k++) {
    const a = Math.floor(k * binSize);
    const b = Math.max(a + 1, Math.floor((k + 1) * binSize));
    let sum = 0;
    let n = 0;
    for (let i = a; i < b && i < vals.length; i++) { sum += vals[i] * vals[i]; n += 1; }
    rms[k] = n ? Math.sqrt(sum / n) : 0;
  }
  const peak = rms.reduce((m, v) => Math.max(m, v), 0);
  if (peak <= 0) return out;
  for (let k = 0; k < nBins; k++) out[k] = WAVE_ROUND(rms[k] / peak);
  return out;
}

// 包络 Pearson 相关系数（两序列等长）；方差为 0 时返回 0
function envelopePearson(a, b) {
  const n = Math.min(a.length, b.length);
  if (!n) return 0;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n;
  mb /= n;
  let cov = 0;
  let va = 0;
  let vb = 0;
  for (let i = 0; i < n; i++) {
    const d1 = a[i] - ma;
    const d2 = b[i] - mb;
    cov += d1 * d2;
    va += d1 * d1;
    vb += d2 * d2;
  }
  return (va > 0 && vb > 0) ? cov / Math.sqrt(va * vb) : 0;
}

// 包络余弦相似度（等长向量；零向量返回 0）
function envelopeCosine(a, b) {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return (na > 0 && nb > 0) ? dot / Math.sqrt(na * nb) : 0;
}

// 零静音裁剪（首尾 ≤0.06 视为静音）→ 线性重采样到 n 点（动态对齐近似，替代完整 DTW）
function envelopeTrimResample(env, n) {
  let a = 0;
  let b = env.length - 1;
  while (a < env.length && env[a] <= 0.06) a++;
  while (b > a && env[b] <= 0.06) b--;
  const src = env.slice(a, b + 1);
  if (!src.length) return new Array(n).fill(0);
  if (src.length === n) return src.slice();
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i * (src.length - 1) / (n - 1);
    const i0 = Math.floor(t);
    const i1 = Math.min(src.length - 1, i0 + 1);
    const f = t - i0;
    out.push(src[i0] * (1 - f) + src[i1] * f);
  }
  return out;
}

/**
 * 原声影子跟读双波形比对（纯函数）：原声/跟读各自算包络后，按「零静音裁剪对齐 + 余弦
 * 相似度（形状 50%）+ 节奏包络 Pearson 相关系数（30%）+ 有效时长比贴近度（20%）」加权
 * 得到 0~100 整数评分与 S/A/B/C 评级，附中文节奏反馈。
 * @param {Array<number>|TypedArray} [refSamples=[]] 原声 PCM 采样
 * @param {Array<number>|TypedArray} [userSamples=[]] 用户跟读 PCM 采样
 * @param {number} [bins=48] 包络分桶数
 * @returns {{score:number, grade:'S'|'A'|'B'|'C', rhythmMatch:number, durationRatio:number,
 *            refEnvelope:number[], userEnvelope:number[], feedback:string}}
 */
export function compareShadowingWaveforms(refSamples = [], userSamples = [], bins = 48) {
  const refEnv = computeWaveformEnvelope(refSamples, bins);
  const userEnv = computeWaveformEnvelope(userSamples, bins);
  let score = 0;
  let grade = 'C';
  let rhythmMatch = 0;
  let durationRatio = 0;
  let feedback = '';
  const refSilent = refEnv.every((v) => v <= 0);
  const userSilent = userEnv.every((v) => v <= 0);
  if (refSilent) {
    feedback = '原声参考波形为空（无有效音频），无法比对跟读';
  } else if (userSilent) {
    feedback = '未检测到有效跟读发音：请离麦克风近一些，或检查录音权限后重试';
  } else {
    // 有效发音时长：按 |采样|>0.02 的样本数计（用户有效发音时长 / 原声有效时长）
    const activeSamples = (samples) => {
      const vals = waveformNormalizeSamples(samples);
      let n = 0;
      for (const v of vals) if (Math.abs(v) > 0.02) n += 1;
      return n;
    };
    const aR = activeSamples(refSamples);
    const aU = activeSamples(userSamples);
    durationRatio = aR ? Math.round((aU / aR) * 100) / 100 : 0;
    const n = Math.max(8, Math.min(refEnv.length, userEnv.length));
    const v1 = envelopeTrimResample(refEnv, n);
    const v2 = envelopeTrimResample(userEnv, n);
    const shape = Math.max(0, Math.min(1, envelopeCosine(v1, v2)));
    rhythmMatch = Math.round(Math.max(0, Math.min(1, envelopePearson(v1, v2))) * 100);
    const durScore = Math.max(0, 100 - Math.abs(durationRatio - 1) * 60);
    score = Math.round(Math.max(0, Math.min(100, shape * 50 + rhythmMatch * 0.3 + durScore * 0.2)));
    grade = score >= 85 ? 'S' : score >= 70 ? 'A' : score >= 55 ? 'B' : 'C';
    const pace = durationRatio > 1.35 ? '：整体偏慢，注意不要拖长音、句尾停顿过久'
      : durationRatio < 0.65 ? '：整体偏快，试着放慢节奏、跟住原声的停顿'
        : '：语速节奏贴近原声，保持住';
    feedback = {
      S: '节奏与原声高度吻合' + pace,
      A: '节奏还原度很好' + pace,
      B: '大体跟上原声' + pace,
      C: '节奏偏离较大，建议先分句慢速跟读再合句' + pace,
    }[grade];
  }
  return { score, grade, rhythmMatch, durationRatio, refEnvelope: refEnv, userEnvelope: userEnv, feedback };
}

// ===== Round 18（v1.6.8）分工C：AudioWorklet 跟读采样引擎、三级降级采集、
// 跟读掌握率统计与长难句主从从句嵌套树（冻结协议 §2.3 契约3~5）=====

/**
 * AudioWorkletProcessor 注册源码（纯函数）：返回可经 audioWorklet.addModule(blobUrl) 加载的
 * 自包含脚本字符串。注册名 'jpt-shadowing-processor'；process(inputs) 提取单声道 Float32
 * 采样块并计算块级 RMS 能量，经 this.port.postMessage({ samples, rms }) 推给主线程。
 * 源码不引用任何模块级变量（addModule/eval 双上下文安全；AudioWorkletProcessor 全局缺失时
 * 仅在加载执行期报错，new Function 仅编译校验语法不执行）。
 * @returns {string} AudioWorkletProcessor 注册代码字符串
 */
export function buildShadowingWorkletProcessorSource() {
  return [
    "registerProcessor('jpt-shadowing-processor', class extends AudioWorkletProcessor {",
    '  process(inputs) {',
    '    const input = inputs && inputs[0];',
    '    const channel = input && (input[0] || input[1]);',
    '    if (channel && channel.length) {',
    '      let sum = 0;',
    '      for (let i = 0; i < channel.length; i++) sum += channel[i] * channel[i];',
    '      const rms = Math.sqrt(sum / channel.length);',
    '      this.port.postMessage({ samples: channel, rms: rms });',
    '    }',
    '    return true;',
    '  }',
    '})',
  ].join('\n');
}

/**
 * 跟读音频采集工厂（冻结协议 §2.3 契约3）：三级无感降级链，任何环境绝不抛出未捕获异常。
 *   1. 'audioworklet'    — getUserMedia + AudioContext + audioWorklet.addModule(blobUrl)
 *                          + AudioWorkletNode('jpt-shadowing-processor')（音频线程采样零丢帧）
 *   2. 'scriptprocessor' — Worklet 构造器缺失 / addModule 失败 → createScriptProcessor 兜底
 *   3. 'synthetic'       — 无麦克风流 / 无 navigator.mediaDevices / options.forceSynthetic
 *                          （自动化与无麦环境）→ 基于参考波形微扰的合成采集（流式 100ms 块推送）
 * 单测/沙箱可经 options 注入媒体栈桩：mediaDevices / AudioContext / AudioWorkletNode /
 * referenceSamples / forceSynthetic / sampleRate / onChunk；真实浏览器上下文零传参即走真实链路。
 * @param {object} [options={}]
 * @returns {{start:Function, stop:Function, getMode:Function, isWorkletSupported:Function,
 *            getRecordedSamples:Function}} 采集控制器
 */
export function createShadowingAudioCapture(options = {}) {
  const o = options || {};
  const rate = Number(o.sampleRate) > 0 ? Math.floor(Number(o.sampleRate)) : 16000;
  const refSamples = (o.referenceSamples instanceof Float32Array || Array.isArray(o.referenceSamples))
    ? o.referenceSamples
    : null;
  const onChunk = typeof o.onChunk === 'function' ? o.onChunk : null;

  const st = {
    mode: '', started: false, workletSupported: false,
    stream: null, ctx: null, node: null, srcNode: null,
    chunks: [], recorded: null, timer: null, synthPos: 0,
  };

  // 媒体栈解析：options 注入桩优先（可注入 undefined 显式关闭真实全局），否则读真实环境
  function env() {
    const md = o.mediaDevices !== undefined ? o.mediaDevices
      : (typeof navigator !== 'undefined' && navigator ? navigator.mediaDevices : undefined);
    const AC = o.AudioContext !== undefined ? o.AudioContext
      : (typeof AudioContext !== 'undefined' ? AudioContext
        : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null));
    const AWN = o.AudioWorkletNode !== undefined ? o.AudioWorkletNode
      : (typeof AudioWorkletNode !== 'undefined' ? AudioWorkletNode : null);
    return { md, AC, AWN };
  }

  function isWorkletSupported() {
    const { AC, AWN } = env();
    if (o.audioWorkletApi !== undefined) {
      return !!(o.audioWorkletApi && typeof o.audioWorkletApi.addModule === 'function');
    }
    return !!(AC && typeof AC === 'function' && AWN && typeof AWN === 'function');
  }

  function syntheticChunkFrom(start, end) {
    const n = Math.max(0, end - start);
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const k = start + i;
      // 与侧栏 shadowSynthUserFromRef 同口径：±6% 慢扰动 + 微噪声 → 与原声高度相近
      out[i] = refSamples[k] * (1 + 0.06 * Math.sin(k / 260)) + 0.004 * Math.sin(k / 17);
    }
    return out;
  }

  function cleanupLive() {
    try { if (st.srcNode && st.ctx) st.srcNode.disconnect(); } catch (_) {}
    try { if (st.node && st.ctx) st.node.disconnect(); } catch (_) {}
    try { if (st.node) st.node.onaudioprocess = null; } catch (_) {}
    try { if (st.node && st.node.port) st.node.port.onmessage = null; } catch (_) {}
    try { if (st.stream) st.stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
    try { if (st.ctx) st.ctx.close(); } catch (_) {}
    st.stream = null; st.ctx = null; st.node = null; st.srcNode = null;
  }

  function pushChunk(chunk) {
    if (!chunk || !chunk.length) return;
    st.chunks.push(chunk);
    if (onChunk) { try { onChunk(chunk, 0); } catch (_) {} }
  }

  async function start() {
    if (st.started) return st.mode;
    st.started = true;
    st.chunks = [];
    st.recorded = null;
    st.mode = '';
    const { md, AC, AWN } = env();
    const forceSynthetic = o.forceSynthetic === true;
    // —— ①/② 真实采集链路（无麦克风/forceSynthetic/无 mediaDevices 时整体跳过）——
    if (!forceSynthetic && md && typeof md.getUserMedia === 'function' && AC && typeof AC === 'function') {
      let stream = null;
      try { stream = await md.getUserMedia({ audio: true }); } catch (_) { stream = null; }
      if (stream) {
        // ① AudioWorkletNode 优先：Blob URL 加载 jpt-shadowing-processor，音频线程采样
        if (AWN && typeof AWN === 'function') {
          try {
            const ctx = new AC({ sampleRate: rate });
            let moduleUrl = '';
            try {
              const blob = new Blob([buildShadowingWorkletProcessorSource()], { type: 'application/javascript' });
              moduleUrl = URL.createObjectURL(blob);
            } catch (_) { moduleUrl = ''; }
            if (!moduleUrl || !ctx.audioWorklet || typeof ctx.audioWorklet.addModule !== 'function') {
              throw new Error('worklet-unavailable');
            }
            await ctx.audioWorklet.addModule(moduleUrl);
            const node = new AWN(ctx, 'jpt-shadowing-processor');
            node.port.onmessage = (ev) => {
              const d = (ev && ev.data) || {};
              const samples = d.samples;
              if (samples && samples.length) {
                pushChunk(samples instanceof Float32Array ? samples : new Float32Array(samples));
              }
            };
            const srcNode = ctx.createMediaStreamSource(stream);
            srcNode.connect(node);
            try { node.connect(ctx.destination); } catch (_) {}
            st.ctx = ctx; st.node = node; st.srcNode = srcNode; st.stream = stream;
            st.mode = 'audioworklet';
            st.workletSupported = true;
          } catch (_) {
            cleanupLive();
            st.mode = '';
          }
        }
        // ② ScriptProcessorNode 降级（废弃接口兜底，主线程 onaudioprocess 采样）
        if (!st.mode) {
          try {
            const ctx = new AC({ sampleRate: rate });
            const node = ctx.createScriptProcessor ? ctx.createScriptProcessor(4096, 1, 1) : null;
            if (!node) throw new Error('scriptprocessor-unavailable');
            node.onaudioprocess = (ev) => {
              const ch = ev.inputBuffer && ev.inputBuffer.getChannelData(0);
              if (ch) pushChunk(new Float32Array(ch));
            };
            const srcNode = ctx.createMediaStreamSource(stream);
            srcNode.connect(node);
            try { node.connect(ctx.destination); } catch (_) {}
            st.ctx = ctx; st.node = node; st.srcNode = srcNode; st.stream = stream;
            st.mode = 'scriptprocessor';
          } catch (_) {
            cleanupLive();
            st.mode = '';
          }
        }
        if (!st.mode) {
          // 两级真实采集全部失败：停掉麦克风流，落合成（链路绝不中断）
          try { stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
        }
      }
    }
    // —— ③ 合成采集：参考波形微扰流式推送（100ms 块，循环播完回卷）——
    if (!st.mode) {
      st.mode = 'synthetic';
      if (refSamples && refSamples.length && typeof setInterval === 'function') {
        st.synthPos = 0;
        const step = Math.max(256, Math.floor(rate / 10)); // 100ms @16kHz
        st.timer = setInterval(() => {
          const end = Math.min(refSamples.length, st.synthPos + step);
          if (end > st.synthPos) {
            pushChunk(syntheticChunkFrom(st.synthPos, end));
            st.synthPos = end >= refSamples.length ? 0 : end;
          }
        }, 100);
      }
    }
    return st.mode;
  }

  function mergeRecorded() {
    if (st.recorded) return st.recorded;
    if (!st.chunks.length) return null;
    const total = st.chunks.reduce((a, c) => a + (c ? c.length : 0), 0);
    const merged = new Float32Array(total);
    let off = 0;
    for (const c of st.chunks) { if (c) { merged.set(c, off); off += c.length; } }
    return total ? merged : null;
  }

  function stop() {
    if (st.timer) { try { clearInterval(st.timer); } catch (_) {} st.timer = null; }
    cleanupLive();
    // 合成流兜底：整个采集期零推送（同步 start→stop）→ 一次性生成整段微扰波形
    if (!st.chunks.length && refSamples && refSamples.length) {
      pushChunk(syntheticChunkFrom(0, refSamples.length));
    }
    st.recorded = mergeRecorded();
    st.started = false;
    st.chunks = [];
    return st.recorded;
  }

  return {
    start,
    stop,
    getMode: () => st.mode,
    isWorkletSupported,
    getRecordedSamples: () => st.recorded || mergeRecorded(),
  };
}

/**
 * 跟读掌握率统计（纯函数，冻结协议 §2.3 契约4）：统计生词列表的跟读练习覆盖与 S/A/B/C
 * 历史最高等级分布。 practiced = bestShadowingScore > 0 或 shadowingScore > 0；
 * 等级按 bestShadowingGrade || shadowingGrade 归类（无效/缺失等级不计入四档）。
 * @param {Array<object>} [vocabList=[]] 生词条目数组
 * @returns {{totalCards:number, practicedCards:number, coverageRate:number,
 *            avgBestScore:number, gradeDistribution:{S:number,A:number,B:number,C:number,unpracticed:number}}}
 */
export function computeShadowingMasteryStats(vocabList = []) {
  const items = Array.isArray(vocabList) ? vocabList : [];
  const dist = { S: 0, A: 0, B: 0, C: 0, unpracticed: 0 };
  let practiced = 0;
  let bestSum = 0;
  for (const it of items) {
    const obj = it && typeof it === 'object' ? it : null;
    const best = Math.max(Number(obj && obj.bestShadowingScore) || 0, Number(obj && obj.shadowingScore) || 0);
    if (best > 0) {
      practiced += 1;
      bestSum += best;
      const grade = String((obj && (obj.bestShadowingGrade || obj.shadowingGrade)) || '').trim().toUpperCase();
      if (grade === 'S' || grade === 'A' || grade === 'B' || grade === 'C') dist[grade] += 1;
      else dist.unpracticed += 1; // 防御：有分无等级的脏数据按未归类落桶，不虚增四档
    } else {
      dist.unpracticed += 1;
    }
  }
  const total = items.length;
  return {
    totalCards: total,
    practicedCards: practiced,
    coverageRate: total > 0 ? Math.round((practiced / total) * 100) : 0,
    avgBestScore: practiced > 0 ? Math.round(bestSum / practiced) : 0,
    gradeDistribution: dist,
  };
}

// ===== Round 25（v1.7.5）分工C：跟读波形轻量评分兜底 + FSRS 档位推荐 =====
// 冻结协议 §3 跨路解耦约定：与 Track B computeShadowingPitchMatch 遵循同一
// { overallScore, pitchScore, rhythmScore, hitRate } 返回契约——侧栏第六题型自动判分与
// PDF/ePub 阅读舱例句跟读打分在零外部依赖（无 AudioContext / 无麦克风）环境下直调本函数
// 完成轻量化波形相似度评分兜底（输入为预计算的 [0,1] 归一化峰值/包络数组）。

/**
 * 跟读波形轻量相似度评分（纯函数，Round25 分工C 契约1）：输入原声/跟读两组预计算归一化
 * 峰值（[0,1]，如 computeWaveformEnvelope 或 Track B computeWaveformPeaks 输出），按
 * 「零静音裁剪对齐 + 余弦相似度（音高轮廓 50%）+ Pearson 相关系数（节奏 30%）+ 发声命中率
 * （20%）」加权得到冻结 4 键契约 { overallScore, pitchScore, rhythmScore, hitRate }，与
 * Track B computeShadowingPitchMatch 契约同构（缺省键按 0 兜底，双方可互换消费）。
 * 防御：非数组 / 空数组 / 全静音（峰值全 ≤0.06）一律安全返回全 0，绝不抛异常。
 * @param {Array<number>|TypedArray} [refPeaks=[]] 原声归一化峰值序列
 * @param {Array<number>|TypedArray} [userPeaks=[]] 跟读归一化峰值序列
 * @returns {{overallScore:number, pitchScore:number, rhythmScore:number, hitRate:number}}
 *          overallScore/pitchScore/rhythmScore 为 0~100 整数；hitRate 为 0~1（3 位小数）
 */
export function scoreShadowingWaveformSample(refPeaks = [], userPeaks = []) {
  const asPeakList = (v) => {
    const arr = Array.isArray(v) || (v && typeof v.length === 'number' && typeof v !== 'string')
      ? Array.from(v) : [];
    return arr.map((x) => {
      const n = Number(x);
      return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;
    });
  };
  const ref = asPeakList(refPeaks);
  const user = asPeakList(userPeaks);
  const zero = { overallScore: 0, pitchScore: 0, rhythmScore: 0, hitRate: 0 };
  if (!ref.length || !user.length) return zero;
  const n = Math.max(8, Math.min(ref.length, user.length));
  const v1 = envelopeTrimResample(ref, n);
  const v2 = envelopeTrimResample(user, n);
  const refVoiced = v1.some((x) => x > 0.06);
  const userVoiced = v2.some((x) => x > 0.06);
  if (!refVoiced || !userVoiced) return zero; // 任一侧全静音：无有效跟读可比
  const pitch = Math.max(0, Math.min(1, envelopeCosine(v1, v2)));
  const rhythm = Math.max(0, Math.min(1, envelopePearson(v1, v2)));
  // 发声命中率：原声发声桶（>0.06）中跟读同为发声的占比（跟读漏读/抢读直接拉低）
  let voicedBins = 0;
  let hitBins = 0;
  for (let i = 0; i < n; i++) {
    if (v1[i] > 0.06) {
      voicedBins += 1;
      if (v2[i] > 0.06) hitBins += 1;
    }
  }
  const hitRate = voicedBins > 0 ? Math.round((hitBins / voicedBins) * 1000) / 1000 : 0;
  const pitchScore = Math.round(pitch * 100);
  const rhythmScore = Math.round(rhythm * 100);
  const overallScore = Math.round(Math.max(0, Math.min(100,
    pitchScore * 0.5 + rhythmScore * 0.3 + hitRate * 100 * 0.2)));
  return { overallScore, pitchScore, rhythmScore, hitRate };
}

/**
 * 跟读评分 → FSRS 复习档位推荐（纯函数，Round25 分工C 契约2）：按冻结阈值映射推荐档位——
 * >= 85 推荐 4 (Easy) / 70~84 推荐 3 (Good) / 50~69 推荐 2 (Hard) / < 50 推荐 1 (Again)。
 * 非法输入（NaN/undefined/字符串数字外的任意值）按 0 分兜底 → 1 (Again)；越界分数钳制
 * [0,100]。仅产出「推荐档位」，不落库不改状态：用户手动点击覆盖权由 UI 层保留。
 * @param {number} score 跟读综合评分（0~100，容忍越界/非法输入）
 * @returns {{rating:number, label:string}} rating ∈ {1,2,3,4}；label ∈ Again/Hard/Good/Easy
 */
export function recommendFsrsRatingFromShadowScore(score) {
  const v = Number(score);
  const clamped = Number.isFinite(v) ? Math.max(0, Math.min(100, v)) : 0;
  if (clamped >= 85) return { rating: 4, label: 'Easy' };
  if (clamped >= 70) return { rating: 3, label: 'Good' };
  if (clamped >= 50) return { rating: 2, label: 'Hard' };
  return { rating: 1, label: 'Again' };
}

// —— 长难句主从从句嵌套树（冻结协议 §2.3 契约5）——
// dissectJapaneseSentence.role → 树节点 role（冻结协议 §2.3 口径：主句核心/原因/条件/
// 让步/转折/并列中顿/修饰从句）
const CLAUSE_TREE_ROLES = {
  main: '主句核心',
  conditional: '条件从句',
  causal: '原因从句',
  concessive: '让步从句',
  adversative: '转折从句',
  coordinate: '并列/中顿',
  temporal: '修饰从句',
  relative: '修饰从句',
  quotative: '修饰从句',
};
// 前置修饰系从句（前に/とき/うちに/ながら/という…）：修饰紧随其后的谓语从句 → 嵌入下家
// 从句节点形成二级嵌套（depth 2）；无下家从句时回挂主句核心（depth 1）。
const CLAUSE_TREE_NEST_ROLES = ['temporal', 'relative', 'quotative'];
// 树最大层级（冻结协议：depth 0 主句核心 / 1 一级从句 / 2 二级嵌套从句，超过钳制）
const CLAUSE_TREE_MAX_DEPTH = 2;

/**
 * 长难句三层主从从句嵌套树（纯函数）：基于 dissectJapaneseSentence 的子句切分结果建树。
 * 主句段 = 树根（depth 0「主句核心」）；其余从句按原句序挂为一级从句（depth 1）；
 * 前置修饰系从句嵌入紧随其后的从句节点构成二级嵌套（depth 2，超限钳制）。
 * @param {string} sentence 原始日语句子
 * @param {Array<{surface?:string, word?:string, pos?:string}>} [tokens=[]] 分词序列（可选）
 * @returns {{sentence:string, maxDepth:number,
 *            root:{id:string,text:string,role:string,particle:string,depth:number,children:Array},
 *            flatClauses:Array<{id:string,text:string,role:string,particle:string,depth:number}>}}
 */
export function buildSentenceClauseTree(sentence, tokens = []) {
  const s = String(sentence == null ? '' : sentence).trim();
  const root = { id: 'clause_root', text: s, role: '主句核心', particle: '', depth: 0, children: [] };
  if (!s) return { sentence: '', maxDepth: 0, root, flatClauses: [] };

  const cleanText = (t) => String(t || '')
    .replace(/^[、，。．！？\s]+/, '')
    .replace(/[、，。．！？\s]+$/, '')
    .trim();

  // ⓪① 统一扫描内核（v1.6.9 分工C，冻结协议 §2.3 契约7）：句型保护区 + i=end 正确步长
  //    收拢至 scanProtectedClauseBoundaries，与 dissectJapaneseSentence 共用同一套词块豁免
  //    与边界口径（にほかならない 的 なら / からには 的 从这里不再误切；多标志长句不漏切）
  const cuts = scanProtectedClauseBoundaries(s).boundaries.map((b) => ({
    end: b.end,
    role: b.role,
    marker: b.marker,
  }));

  // ③ 组装段：标志段 = 从句；末段 = 主句核心（树根）。顿号并列兜底已收进统一内核
  //    （boundaries 为空时扫描器直接产出 coordinate 边界），与 dissect 口径天然一致
  const segs = [];
  let prevEnd = 0;
  for (const c of cuts) {
    const text = s.slice(prevEnd, c.end);
    prevEnd = c.end;
    if (text) segs.push({ text, role: c.role, marker: c.marker });
  }
  const mainText = cleanText(s.slice(prevEnd)) || cleanText(s);
  if (mainText) segs.push({ text: mainText, role: 'main', marker: '' });

  // ④ 建树：主句段 = 树根（depth 0）；其余从句按原句序挂一级（depth 1）；前置修饰系
  //    从句（前に/とき/という…）嵌入紧随其后的从句节点构成二级嵌套（depth 2）
  let seq = 0;
  const mkNode = (seg, depth) => {
    seq += 1;
    return {
      id: 'clause_' + seq,
      text: cleanText(seg.text),
      role: CLAUSE_TREE_ROLES[seg.role] || '修饰从句',
      particle: String(seg.marker || ''),
      depth,
      children: [],
    };
  };
  let mainIdx = -1;
  for (let k = segs.length - 1; k >= 0; k--) {
    if (segs[k].role === 'main') { mainIdx = k; break; }
  }
  if (mainIdx >= 0) root.text = mainText || s;
  const nodes = segs
    .map((seg, k) => ({ seg, isMain: k === mainIdx }))
    .filter((x) => !x.isMain)
    .map((x) => ({ seg: x.seg, node: mkNode(x.seg, 1) }));
  for (let k = 0; k < nodes.length; k++) {
    const cur = nodes[k];
    if (CLAUSE_TREE_NEST_ROLES.indexOf(cur.seg.role) >= 0 && k + 1 < nodes.length) {
      cur.node.depth = 2;
      nodes[k + 1].node.children.push(cur.node);
    } else {
      root.children.push(cur.node);
    }
  }

  // ⑤ 深度归一：按实际父子关系重算并钳制到 [0, CLAUSE_TREE_MAX_DEPTH]（三级以上链提升展平）
  const normalizeDepth = (node, depth) => {
    node.depth = Math.min(depth, CLAUSE_TREE_MAX_DEPTH);
    for (const ch of node.children) normalizeDepth(ch, node.depth + 1);
  };
  normalizeDepth(root, 0);

  const flatClauses = [];
  const walk = (node) => {
    flatClauses.push({ id: node.id, text: node.text, role: node.role, particle: node.particle, depth: node.depth });
    for (const ch of node.children) walk(ch);
  };
  walk(root);
  let maxDepth = 0;
  for (const f of flatClauses) maxDepth = Math.max(maxDepth, f.depth);
  return { sentence: s, maxDepth, root, flatClauses };
}

// ===== v1.7.1（Round21 分工C）强化练习「今日错题本（Mistake Log）」纯函数内核 =====
// 冻结协议 §2.4 契约1/2 + §2.6 冻结常量：强化练习判分为 AGAIN（rating===1）或答错
// （isCorrect===false）的词条写入/累加 jpPracticeMistakeLog（wrongCount+1、lastWrongAt=now），
// GOOD/EASY（rating>=3）已在错题本中的词条消解移除（计入 resolvedCount）；按 lastWrongAt
// 降序截断至 MAX_MISTAKE_LOG_ENTRIES（200）条。二刷队列按 wrongCount 降序（同频次按
// lastWrongAt 降序）生成，逐项带 isMistakeRetry: true 标记。
export const MAX_MISTAKE_LOG_ENTRIES = 200;

// 错题键归一：词头 trim（与 SW normalizeWord 的宽松口径保持同向，库里不做 \p{L} 裁边，
// practice 端传入的 word 已经是词头条目）
function mistakeLogKey(word) {
  return String(word == null ? '' : word).trim();
}

// 错题条目规范化：只保留契约 8 字段（word/reading/meaning/jlpt/questionType/wrongCount/
// lastWrongAt/audioClipId），wrongCount 钳制 ≥1，防御非法条目
function normalizeMistakeEntry(e) {
  const word = String((e && e.word) == null ? '' : e.word).trim();
  return {
    word: word,
    reading: String((e && e.reading) == null ? '' : e.reading),
    meaning: String((e && e.meaning) == null ? '' : e.meaning),
    jlpt: String((e && e.jlpt) == null ? '' : e.jlpt),
    questionType: String((e && e.questionType) == null ? '' : e.questionType),
    wrongCount: Math.max(1, Number((e && e.wrongCount) || 1) || 1),
    lastWrongAt: Number((e && e.lastWrongAt) || 0) || 0,
    audioClipId: (e && e.audioClipId) == null ? null : String(e.audioClipId),
  };
}

/**
 * 归并一轮强化练习的作答结果进错题本（纯函数，冻结协议 §2.4 契约1）。
 * @param {Array<Object>} existingLog 现有 jpPracticeMistakeLog
 * @param {Array<{word:string, reading?:string, meaning?:string, jlpt?:string,
 *                 questionType?:string, rating?:number, isCorrect?:boolean,
 *                 audioClipId?:string|null}>} sessionResults 本轮作答结果（按作答序）
 * @param {number} [nowMs=Date.now()] 判为错题时写入的 lastWrongAt
 * @returns {{updatedLog:Array<Object>, newlyAddedCount:number,
 *            updatedExistingCount:number, resolvedCount:number}}
 */
export function collectPracticeMistakeEntries(existingLog = [], sessionResults = [], nowMs = Date.now()) {
  const now = Number(nowMs);
  const stamp = Number.isFinite(now) && now > 0 ? now : Date.now();
  const base = Array.isArray(existingLog) ? existingLog : [];
  const results = Array.isArray(sessionResults) ? sessionResults : [];
  let newlyAddedCount = 0;
  let updatedExistingCount = 0;
  let resolvedCount = 0;
  // 现有错题本按词头建索引（重复词头取首现，字段规范化）
  const byKey = new Map();
  for (const e of base) {
    if (!e || typeof e !== 'object') continue;
    const k = mistakeLogKey(e.word);
    if (!k || byKey.has(k)) continue;
    byKey.set(k, normalizeMistakeEntry(e));
  }
  // 按作答序遍历：错题（rating===1 或 isCorrect===false）写入/累加；GOOD/EASY（rating>=3）
  // 已在错题本中的词条消解移除。同词头先错后对 → 本轮末态为已消解（按作答顺序末次事件生效）
  for (const r of results) {
    if (!r || typeof r !== 'object') continue;
    const k = mistakeLogKey(r.word);
    if (!k) continue;
    const rating = Number(r.rating);
    const wrong = rating === 1 || r.isCorrect === false;
    const resolved = rating >= 3;
    const prev = byKey.get(k) || null;
    if (wrong) {
      if (prev) {
        prev.wrongCount = (Number(prev.wrongCount) || 1) + 1;
        prev.lastWrongAt = stamp;
        if (String(r.reading || '').trim()) prev.reading = String(r.reading);
        if (String(r.meaning || '').trim()) prev.meaning = String(r.meaning);
        if (String(r.jlpt || '').trim()) prev.jlpt = String(r.jlpt);
        if (String(r.questionType || '').trim()) prev.questionType = String(r.questionType);
        if (r.audioClipId != null) prev.audioClipId = String(r.audioClipId);
        updatedExistingCount += 1;
      } else {
        byKey.set(k, normalizeMistakeEntry({
          word: k,
          reading: String((r && r.reading) == null ? '' : r.reading),
          meaning: String((r && r.meaning) == null ? '' : r.meaning),
          jlpt: String((r && r.jlpt) == null ? '' : r.jlpt),
          questionType: String((r && r.questionType) == null ? '' : r.questionType),
          wrongCount: 1,
          lastWrongAt: stamp,
          audioClipId: r.audioClipId == null ? null : String(r.audioClipId),
        }));
        newlyAddedCount += 1;
      }
    } else if (resolved && prev) {
      byKey.delete(k);
      resolvedCount += 1;
    }
  }
  const updatedLog = Array.from(byKey.values())
    .sort((a, b) => (b.lastWrongAt || 0) - (a.lastWrongAt || 0))
    .slice(0, MAX_MISTAKE_LOG_ENTRIES);
  return { updatedLog, newlyAddedCount, updatedExistingCount, resolvedCount };
}

/**
 * 由错题本生成错题专属二刷队列（纯函数，v1.7.1 冻结协议 §2.4 契约2 + v1.7.2 FSRS 加权升级）。
 * 向后兼容：不传 options 或 options.useFsrsWeighting !== true 时，完全保留 v1.7.1 原有排序
 * 行为（严格按 wrongCount 降序、同频次按 lastWrongAt 降序），既有单测 100% 零回归。
 * 当 options.useFsrsWeighting === true 时，为每条错题计算 computeMistakePriorityScore，
 * 按 priorityScore 降序排程（同分按 wrongCount 降序，再同分按 lastWrongAt 降序），并在
 * 输出的每个队列项上额外挂载 priorityScore 与 forgettingRisk 数值字段（保留 isMistakeRetry: true）。
 * @param {Array<Object>} mistakeLog jpPracticeMistakeLog
 * @param {number} [limit=20] 队列长度上限
 * @param {{useFsrsWeighting?:boolean, nowMs?:number, fsrsWeight?:number}} [options={}]
 * @returns {Array<Object>} 二刷队列
 */
export function buildMistakeReviewQueue(mistakeLog = [], limit = 20, options = {}) {
  const log = (Array.isArray(mistakeLog) ? mistakeLog : [])
    .filter((e) => e && typeof e === 'object' && mistakeLogKey(e.word));
  let lim = Math.floor(Number(limit));
  if (!Number.isFinite(lim)) lim = 20;
  lim = Math.max(1, Math.min(50, lim));
  const opts = (options && typeof options === 'object') ? options : {};
  if (opts.useFsrsWeighting !== true) {
    // v1.7.1 兼容路径：wrongCount 降序（同频次 lastWrongAt 降序）
    return log
      .slice()
      .sort((a, b) => {
        const wc = (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0);
        if (wc !== 0) return wc;
        return (Number(b.lastWrongAt) || 0) - (Number(a.lastWrongAt) || 0);
      })
      .slice(0, lim)
      .map((e) => Object.assign(normalizeMistakeEntry(e), { isMistakeRetry: true }));
  }
  // v1.7.2 FSRS 遗忘率加权路径：priorityScore 降序（同分 wrongCount 降序 → lastWrongAt 降序）
  return log
    .map((e) => {
      const sc = computeMistakePriorityScore(e, opts.nowMs, opts.fsrsWeight);
      return Object.assign(normalizeMistakeEntry(e), {
        isMistakeRetry: true,
        priorityScore: sc.priorityScore,
        forgettingRisk: sc.forgettingRisk,
      });
    })
    .sort((a, b) => {
      const d = (Number(b.priorityScore) || 0) - (Number(a.priorityScore) || 0);
      if (d !== 0) return d;
      const wc = (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0);
      if (wc !== 0) return wc;
      return (Number(b.lastWrongAt) || 0) - (Number(a.lastWrongAt) || 0);
    })
    .slice(0, lim);
}

// ===== v1.7.2（Round22 分工C）错题本 FSRS 遗忘率动态加权 + Anki/CSV 导出内核 =====
// 冻结协议 §2.1/§2.4：MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT = 0.6（频次权重 0.4）；
// MISTAKE_EXPORT_COLUMNS 为错题本导出标准 6 列字段顺序（Anki TSV 直导 / RFC4180 CSV）。

// 错题二刷 FSRS 遗忘风险权重系数（频次权重为 1 - w = 0.4）
export const MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT = 0.6;

// 错题本导出标准 6 列字段顺序（逐字冻结）
export const MISTAKE_EXPORT_COLUMNS = Object.freeze([
  'word', 'reading', 'meaning', 'wrongCount', 'firstWrongAt', 'lastWrongAt',
]);

/**
 * 错题优先级综合评分（纯函数，v1.7.2 冻结协议 §2.4 契约1）。
 * 融合错题频次 wrongCount 归一分与 FSRS 4.5 瞬时遗忘风险 1-R：
 *   freqScore = min(1, max(1, wrongCount||1) / 10)；
 *   R = (1 + (19/81) * elapsedDays/S)^(-0.5)（幂律可提取性，S = max(0.1, stability||1.0)）；
 *   forgettingRisk = clamp(1 - R, 0, 1)；
 *   priorityScore = round(((1-w)*freqScore + w*forgettingRisk) * 10000) / 10000。
 * @param {{word?:string, wrongCount?:number, lastWrongAt?:number, stability?:number}} entry 错题条目
 * @param {number} [nowMs=Date.now()] 当前毫秒时间戳
 * @param {number} [fsrsWeight=MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT] FSRS 遗忘风险权重（钳位 0..1）
 * @returns {{priorityScore:number, freqScore:number, retrievability:number, forgettingRisk:number}}
 */
export function computeMistakePriorityScore(entry, nowMs = Date.now(), fsrsWeight = MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT) {
  // 权重钳位 0..1（非有限数值回退默认 0.6）
  const wRaw = Number(fsrsWeight);
  const w = Number.isFinite(wRaw) ? Math.min(1, Math.max(0, wRaw)) : MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT;
  // 频次分值归一化（冻结协议逐字实现：wrongCount 缺席/非法按 1 兜底，≥10 封顶为 1）
  const freqScore = Math.min(1, Math.max(1, Number(entry && entry.wrongCount) || 1) / 10);
  // 经过天数（lastWrongAt 缺席按 now 兜底 → elapsedDays=0 → R=1 全量记住）
  const now = Number(nowMs);
  const nowSafe = Number.isFinite(now) && now > 0 ? now : Date.now();
  const elapsedDays = Math.max(0, (nowSafe - (Number(entry && entry.lastWrongAt) || nowSafe)) / 86400000);
  // FSRS 4.5 幂律瞬时可提取性 R（稳定性 S 下限 0.1 天）
  const stability = Math.max(0.1, Number(entry && entry.stability) || 1.0);
  const retrievability = Math.pow(1 + (19 / 81) * (elapsedDays / stability), -0.5);
  const forgettingRisk = Math.min(1, Math.max(0, 1 - retrievability));
  const priorityScore = Math.round(((1 - w) * freqScore + w * forgettingRisk) * 10000) / 10000;
  return { priorityScore, freqScore, retrievability, forgettingRisk };
}

// 导出单元格清洗：CR/CR-LF 归一为 LF、制表符清洗为空格（行结构绝对防破坏）
function mistakeExportCleanCell(v) {
  return String(v == null ? '' : v)
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, ' ');
}

// 时间戳列值：有限正数原样保留，否则空字符串（错题本 8 字段契约不含 firstWrongAt，
// 旧条目导出为空列，绝不伪造时间）
function mistakeExportTs(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : '';
}

/**
 * 错题本全量导出载荷（纯函数，v1.7.2 冻结协议 §2.4 契约3）。
 * 支持 tsv（无表头 Anki 直导，可 includeHeader 显式覆盖）与 csv（默认带
 * word,reading,meaning,wrongCount,firstWrongAt,lastWrongAt 表头）双格式：
 *   - 过滤非法条目（必须含非空字符串 word），按 wrongCount 降序、lastWrongAt 降序稳定排序；
 *   - 字段清洗：CR/CRLF 归一、制表符 → 空格；tsv 模式换行符一律清洗为空格（行结构防破坏）；
 *   - csv 模式对含逗号、双引号或换行的单元格执行标准 RFC4180 双引号包裹转义（引号翻倍）。
 * @param {Array<Object>} mistakeLog jpPracticeMistakeLog
 * @param {{format?:'tsv'|'csv', includeHeader?:boolean}} [options={}]
 * @returns {{format:'tsv'|'csv', rowCount:number, mimeType:string, content:string,
 *            rows:Array<Object>}}
 */
export function exportMistakeLogPayload(mistakeLog, options = {}) {
  const opts = (options && typeof options === 'object') ? options : {};
  const format = opts.format === 'csv' ? 'csv' : 'tsv';
  let includeHeader = opts.includeHeader;
  if (typeof includeHeader !== 'boolean') includeHeader = format === 'csv';
  const rows = (Array.isArray(mistakeLog) ? mistakeLog : [])
    .filter((e) => e && typeof e === 'object' && typeof e.word === 'string' && e.word.trim())
    .slice()
    .sort((a, b) => {
      const wc = (Number(b.wrongCount) || 0) - (Number(a.wrongCount) || 0);
      if (wc !== 0) return wc;
      return (Number(b.lastWrongAt) || 0) - (Number(a.lastWrongAt) || 0);
    })
    .map((e) => ({
      word: mistakeExportCleanCell(e.word),
      reading: mistakeExportCleanCell(e.reading),
      meaning: mistakeExportCleanCell(e.meaning),
      wrongCount: Math.max(1, Number(e.wrongCount) || 1),
      firstWrongAt: mistakeExportTs(e.firstWrongAt),
      lastWrongAt: mistakeExportTs(e.lastWrongAt),
    }));
  // csv 单元格转义：含逗号/双引号/换行 → 双引号包裹 + 内部引号翻倍（RFC4180）
  const csvEscape = (v) => (
    /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v
  );
  const cellText = (row, col) => {
    const v = row[col];
    if (format === 'csv') return csvEscape(String(v));
    return String(v).replace(/\n/g, ' '); // tsv：换行符清洗为空格，零引号
  };
  const sep = format === 'csv' ? ',' : '\t';
  const lines = [];
  if (includeHeader) lines.push(MISTAKE_EXPORT_COLUMNS.join(sep));
  for (const row of rows) {
    lines.push(MISTAKE_EXPORT_COLUMNS.map((col) => cellText(row, col)).join(sep));
  }
  return {
    format: format,
    rowCount: rows.length,
    mimeType: format === 'csv' ? 'text/csv;charset=utf-8' : 'text/tab-separated-values;charset=utf-8',
    content: lines.join('\n'),
    rows: rows,
  };
}

// ===== v1.7.1（Round21 分工C）交付文档零占位符静态门禁（冻结协议 §2.4 契约4，闭环 NS-6）=====
// 交卷前自动扫描 Markdown 交付文档是否残留草稿占位标记；零命中 ok:true。
export const DELIVERY_DOC_FORBIDDEN_PLACEHOLDERS = Object.freeze([
  '⬜ 由 Track',
  '⏳ 待回填',
  '（扩容中）',
  'TODO_FILL',
]);

/**
 * 扫描 Markdown 文本中的草稿占位符（纯函数，v1.7.1 冻结协议 §2.4 契约4 + v1.7.2 快照实写核验）。
 * 向后兼容：单参数调用时完全保持 v1.7.1 返回结构（ok/forbiddenTokensFound/lineNumbers）。
 * 当 options.requireRound22Snapshots === true 时，额外校验文本是否同时包含
 * 发布包文件名 japanese-popup-translator-v1.7.2.zip、外部备份文件名前缀
 * jp-translator-v1.7.2-round22- 以及至少一处文件大小描述（数字 + MB/KB/B/字节/bytes），
 * 并返回扩展字段 snapshotVerified: boolean（三项齐备才为 true）。
 * v1.7.3（Round23 分工C）：options.requireRound23Snapshots === true 时改核验
 * japanese-popup-translator-v1.7.3.zip + jp-translator-v1.7.3-round23- 前缀 + 体积记录
 * （与 requireRound22Snapshots 同时传入时 Round23 分支生效）。
 * v1.7.4（Round24 分工C）：options.requireRound24Snapshots === true 时再升级核验
 * japanese-popup-translator-v1.7.4.zip + jp-translator-v1.7.4-round24- 前缀 + .tar.gz +
 * 精确字节数与 MiB 双口径体积 + A/B/C/D 四节标题齐备；零占位符扫描同步扩容
 * TBD/TODO/[待填]/&lt;时间戳&gt; 四草稿标记（命中并入 forbiddenTokensFound/lineNumbers），
 * 且核验结论并入 ok（Round24 交卷门禁单点放行，§6 一键验收仅判 res.ok）。
 * v1.7.5（Round25 分工C）：options.requireRound25Snapshots === true 时终版核验
 * japanese-popup-translator-v1.7.5.zip + jp-translator-v1.7.5-round25- 前缀 + .tar.gz +
 * 精确字节数与 MiB 双口径体积 + A/B/C/D 四节标题齐备；零占位符扫描沿用 Round24 扩容集
 * （TBD/TODO/[待填]/&lt;时间戳&gt;），核验结论并入 ok。与 requireRound22/23/24Snapshots
 * 同时传入时本分支生效（后写覆盖，版本向后兼容链顶格）。
 * v1.7.7（Round27 分工C）：options.requireRound27Snapshots === true 时顶格核验
 * japanese-popup-translator-v1.7.7.zip + jp-translator-v1.7.7-round27- 前缀 + .tar.gz +
 * 精确字节数（文档内最大「N 字节/bytes」记录须 > 45,000,000，拦截残桩假快照）与 MiB 双口径
 * 体积 + A/B/C/D 四节标题齐备；零占位符扫描沿用 Round24 扩容集。与 requireRound22~26Snapshots
 * 同时传入时本分支生效（后写覆盖，版本兼容链顶格）。
 * v1.7.8（Round28 分工C）：options.requireRound28Snapshots === true 时顶格核验
 * japanese-popup-translator-v1.7.8.zip + jp-translator-v1.7.8-round28-<8位日期>-<6位时间>.tar.gz
 * 正则 + zipBytes > 45,000,000（残桩拦截）+ tarBytes ∈ (45,000,000, 120,000,000) 双侧阈值
 * （防膨胀，证明 --exclude releases/*.zip 配方生效）+ MiB 双口径 + v1.7.8 Git commit hash
 * 自报（7~40 位 hex 且非基线 2707e73 占位）+ requireRound28Snapshots 校验结果单列展示 +
 * A/B/C/D 四节标题齐备；零占位符扫描沿用 Round24 扩容集。与 requireRound22~27Snapshots
 * 同时传入时本分支生效（后写覆盖，版本兼容链顶格）。
 * @param {string} markdownText 交付文档全文
 * @param {{requireRound22Snapshots?:boolean, requireRound23Snapshots?:boolean,
 *          requireRound24Snapshots?:boolean, requireRound25Snapshots?:boolean,
 *          requireRound26Snapshots?:boolean, requireRound27Snapshots?:boolean,
 *          requireRound28Snapshots?:boolean}} [options={}]
 * @returns {{ok:boolean, forbiddenTokensFound:string[], lineNumbers:number[],
 *            snapshotVerified?:boolean}}
 *          lineNumbers 为 1-based 命中行号（升序去重）
 */
export function validateDeliveryDocZeroPlaceholders(markdownText, options = {}) {
  const text = markdownText == null ? '' : String(markdownText);
  const found = [];
  const lineNumbers = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let hit = false;
    for (const token of DELIVERY_DOC_FORBIDDEN_PLACEHOLDERS) {
      if (line.indexOf(token) >= 0) {
        if (found.indexOf(token) < 0) found.push(token);
        hit = true;
      }
    }
    if (hit && lineNumbers.indexOf(i + 1) < 0) lineNumbers.push(i + 1);
  }
  const result = { ok: found.length === 0, forbiddenTokensFound: found, lineNumbers: lineNumbers };
  if (options && typeof options === 'object' && options.requireRound22Snapshots === true) {
    const hasZip = text.indexOf('japanese-popup-translator-v1.7.2.zip') >= 0;
    const hasTar = text.indexOf('jp-translator-v1.7.2-round22-') >= 0;
    const hasSize = /\d+(?:\.\d+)?\s*(?:MB|KB|B|字节|bytes)/i.test(text);
    result.snapshotVerified = hasZip && hasTar && hasSize;
  }
  // v1.7.3（Round23 分工C）快照实写核验升级：requireRound23Snapshots === true 时强制校验
  // v1.7.3 发布包与外部备份文件名及体积记录；与 requireRound22Snapshots 同时传入时
  // Round23 分支生效（后写覆盖），未通过时 ok 保持占位符扫描结果（快照核验独立由
  // snapshotVerified 字段承载，不污染既有 3 键向后兼容结构）。
  if (options && typeof options === 'object' && options.requireRound23Snapshots === true) {
    const hasZip23 = text.indexOf('japanese-popup-translator-v1.7.3.zip') >= 0;
    const hasTar23 = text.indexOf('jp-translator-v1.7.3-round23-') >= 0;
    const hasSize23 = /\d+(?:\.\d+)?\s*(?:MB|KB|B|字节|bytes)/i.test(text);
    result.snapshotVerified = hasZip23 && hasTar23 && hasSize23;
  }
  // v1.7.4（Round24 分工C）快照实写核验再升级：requireRound24Snapshots === true 时强制校验
  // v1.7.4 发布包/外部备份文件名（zip + round24 前缀 + .tar.gz）、精确字节数与 MiB 双口径
  // 体积、A/B/C/D 四节标题齐备；零占位符扫描同步扩容 TBD/TODO/[待填]/<时间戳> 四草稿标记
  // （命中并入 forbiddenTokensFound/lineNumbers），且核验结论并入 ok —— Round24 交卷门禁
  // 单点放行（§6 一键验收仅判 res.ok）。与 requireRound22/23Snapshots 同时传入时本分支生效。
  if (options && typeof options === 'object' && options.requireRound24Snapshots === true) {
    const ROUND24_EXTRA_PLACEHOLDERS = ['TBD', 'TODO', '[待填]', '<时间戳>'];
    const hasZip24 = text.indexOf('japanese-popup-translator-v1.7.4.zip') >= 0;
    const hasTar24 = text.indexOf('jp-translator-v1.7.4-round24-') >= 0 && text.indexOf('.tar.gz') >= 0;
    const hasBytes24 = /\d[\d,]{2,}\s*(?:字节|bytes)/i.test(text);
    const hasMib24 = /\d+(?:\.\d+)?\s*MiB/.test(text);
    const sectionHit = function (letter) {
      const heading = new RegExp('(?:^|\\n)#{1,6}\\s*' + letter + '[\\s\\.、:：\\-—（(]', 'm').test(text);
      return heading || text.indexOf(letter + ' 路') >= 0 ||
        text.indexOf('Track ' + letter) >= 0 || text.indexOf(letter + ' 节') >= 0;
    };
    const hasSections24 = ['A', 'B', 'C', 'D'].every(sectionHit);
    result.snapshotVerified = hasZip24 && hasTar24 && hasBytes24 && hasMib24 && hasSections24;
    for (let i = 0; i < lines.length; i++) {
      let hitExtra = false;
      for (const token of ROUND24_EXTRA_PLACEHOLDERS) {
        if (lines[i].indexOf(token) >= 0) {
          if (found.indexOf(token) < 0) found.push(token);
          hitExtra = true;
        }
      }
      if (hitExtra && lineNumbers.indexOf(i + 1) < 0) lineNumbers.push(i + 1);
    }
    lineNumbers.sort(function (a, b) { return a - b; });
    result.forbiddenTokensFound = found;
    result.lineNumbers = lineNumbers;
    result.ok = found.length === 0 && result.snapshotVerified === true;
  }
  // v1.7.5（Round25 分工C）快照实写核验终版：requireRound25Snapshots === true 时强制校验
  // v1.7.5 发布包/外部备份文件名（zip + round25 前缀 + .tar.gz）、精确字节数与 MiB 双口径
  // 体积、A/B/C/D 四节标题齐备；零占位符扫描沿用 Round24 扩容集（TBD/TODO/[待填]/<时间戳>），
  // 核验结论并入 ok —— Round25 交卷门禁单点放行（§6 一键验收仅判 res.ok）。
  // 与 requireRound22/23/24Snapshots 同时传入时本分支生效（后写覆盖，版本兼容链顶格）。
  if (options && typeof options === 'object' && options.requireRound25Snapshots === true) {
    const ROUND25_EXTRA_PLACEHOLDERS = ['TBD', 'TODO', '[待填]', '<时间戳>'];
    const hasZip25 = text.indexOf('japanese-popup-translator-v1.7.5.zip') >= 0;
    const hasTar25 = text.indexOf('jp-translator-v1.7.5-round25-') >= 0 && text.indexOf('.tar.gz') >= 0;
    const hasBytes25 = /\d[\d,]{2,}\s*(?:字节|bytes)/i.test(text);
    const hasMib25 = /\d+(?:\.\d+)?\s*MiB/.test(text);
    const sectionHit25 = function (letter) {
      const heading = new RegExp('(?:^|\\n)#{1,6}\\s*' + letter + '[\\s\\.、:：\\-—（(]', 'm').test(text);
      return heading || text.indexOf(letter + ' 路') >= 0 ||
        text.indexOf('Track ' + letter) >= 0 || text.indexOf(letter + ' 节') >= 0;
    };
    const hasSections25 = ['A', 'B', 'C', 'D'].every(sectionHit25);
    result.snapshotVerified = hasZip25 && hasTar25 && hasBytes25 && hasMib25 && hasSections25;
    for (let i = 0; i < lines.length; i++) {
      let hitExtra25 = false;
      for (const token of ROUND25_EXTRA_PLACEHOLDERS) {
        if (lines[i].indexOf(token) >= 0) {
          if (found.indexOf(token) < 0) found.push(token);
          hitExtra25 = true;
        }
      }
      if (hitExtra25 && lineNumbers.indexOf(i + 1) < 0) lineNumbers.push(i + 1);
    }
    lineNumbers.sort(function (a, b) { return a - b; });
    result.forbiddenTokensFound = found;
    result.lineNumbers = lineNumbers;
    result.ok = found.length === 0 && result.snapshotVerified === true;
  }
  // v1.7.6（Round26 分工C）快照实写核验顶格：requireRound26Snapshots === true 时强制校验
  // v1.7.6 发布包/外部备份文件名（zip + round26 前缀 + .tar.gz）、精确字节数与 MiB 双口径
  // 体积、A/B/C/D 四节标题齐备；零占位符扫描沿用 Round24 扩容集（TBD/TODO/[待填]/<时间戳>），
  // 核验结论并入 ok —— Round26 交卷门禁单点放行（§6 一键验收仅判 res.ok）。
  // 与 requireRound22/23/24/25Snapshots 同时传入时本分支生效（后写覆盖，版本兼容链顶格）。
  if (options && typeof options === 'object' && options.requireRound26Snapshots === true) {
    const ROUND26_EXTRA_PLACEHOLDERS = ['TBD', 'TODO', '[待填]', '<时间戳>'];
    const hasZip26 = text.indexOf('japanese-popup-translator-v1.7.6.zip') >= 0;
    const hasTar26 = text.indexOf('jp-translator-v1.7.6-round26-') >= 0 && text.indexOf('.tar.gz') >= 0;
    const hasBytes26 = /\d[\d,]{2,}\s*(?:字节|bytes)/i.test(text);
    const hasMib26 = /\d+(?:\.\d+)?\s*MiB/.test(text);
    const sectionHit26 = function (letter) {
      const heading = new RegExp('(?:^|\\n)#{1,6}\\s*' + letter + '[\\s\\.、:：\\-—（(]', 'm').test(text);
      return heading || text.indexOf(letter + ' 路') >= 0 ||
        text.indexOf('Track ' + letter) >= 0 || text.indexOf(letter + ' 节') >= 0;
    };
    const hasSections26 = ['A', 'B', 'C', 'D'].every(sectionHit26);
    result.snapshotVerified = hasZip26 && hasTar26 && hasBytes26 && hasMib26 && hasSections26;
    for (let i = 0; i < lines.length; i++) {
      let hitExtra26 = false;
      for (const token of ROUND26_EXTRA_PLACEHOLDERS) {
        if (lines[i].indexOf(token) >= 0) {
          if (found.indexOf(token) < 0) found.push(token);
          hitExtra26 = true;
        }
      }
      if (hitExtra26 && lineNumbers.indexOf(i + 1) < 0) lineNumbers.push(i + 1);
    }
    lineNumbers.sort(function (a, b) { return a - b; });
    result.forbiddenTokensFound = found;
    result.lineNumbers = lineNumbers;
    result.ok = found.length === 0 && result.snapshotVerified === true;
  }
  // v1.7.7（Round27 分工C）快照实写核验顶格：requireRound27Snapshots === true 时强制校验
  // v1.7.7 发布包/外部备份文件名（zip + round27 前缀 + .tar.gz）、精确字节数（须 > 45,000,000，
  // 拦截 29 字节残桩类假快照）与 MiB 双口径体积、A/B/C/D 四节标题齐备；零占位符扫描沿用
  // Round24 扩容集（TBD/TODO/[待填]/<时间戳>），核验结论并入 ok —— Round27 交卷门禁单点放行
  // （§6 一键验收仅判 res.ok）。与 requireRound22/23/24/25/26Snapshots 同时传入时本分支生效
  // （后写覆盖，版本兼容链顶格）。
  if (options && typeof options === 'object' && options.requireRound27Snapshots === true) {
    const ROUND27_EXTRA_PLACEHOLDERS = ['TBD', 'TODO', '[待填]', '<时间戳>'];
    const hasZip27 = text.indexOf('japanese-popup-translator-v1.7.7.zip') >= 0;
    const hasTar27 = text.indexOf('jp-translator-v1.7.7-round27-') >= 0 && text.indexOf('.tar.gz') >= 0;
    // 精确字节数核验：提取全部「N 字节/bytes」记录，最大值必须 > 45,000,000
    let maxBytes27 = 0;
    const byteRe27 = /(\d[\d,]{2,})\s*(?:字节|bytes)/gi;
    let m27;
    while ((m27 = byteRe27.exec(text)) != null) {
      const n27 = Number(String(m27[1]).replace(/,/g, ''));
      if (Number.isFinite(n27) && n27 > maxBytes27) maxBytes27 = n27;
    }
    const hasBytes27 = maxBytes27 > 45000000;
    const hasMib27 = /\d+(?:\.\d+)?\s*MiB/.test(text);
    const sectionHit27 = function (letter) {
      const heading = new RegExp('(?:^|\\n)#{1,6}\\s*' + letter + '[\\s\\.、:：\\-—（(]', 'm').test(text);
      return heading || text.indexOf(letter + ' 路') >= 0 ||
        text.indexOf('Track ' + letter) >= 0 || text.indexOf(letter + ' 节') >= 0;
    };
    const hasSections27 = ['A', 'B', 'C', 'D'].every(sectionHit27);
    result.snapshotVerified = hasZip27 && hasTar27 && hasBytes27 && hasMib27 && hasSections27;
    for (let i = 0; i < lines.length; i++) {
      let hitExtra27 = false;
      for (const token of ROUND27_EXTRA_PLACEHOLDERS) {
        if (lines[i].indexOf(token) >= 0) {
          if (found.indexOf(token) < 0) found.push(token);
          hitExtra27 = true;
        }
      }
      if (hitExtra27 && lineNumbers.indexOf(i + 1) < 0) lineNumbers.push(i + 1);
    }
    lineNumbers.sort(function (a, b) { return a - b; });
    result.forbiddenTokensFound = found;
    result.lineNumbers = lineNumbers;
    result.ok = found.length === 0 && result.snapshotVerified === true;
  }
  // v1.7.8（Round28 分工C）快照实写核验顶格：requireRound28Snapshots === true 时强制校验
  // v1.7.8 发布包/外部备份文件名（zip 精确名 + round28 前缀 + 8 位日期_6 位时间 .tar.gz 正则）、
  // zipBytes > 45,000,000（残桩拦截）且 tarBytes ∈ (45,000,000, 120,000,000) 双侧阈值
  //（防残桩假包 + 防 releases/*.zip 误打入膨胀，证明 --exclude 配方生效）、MiB 双口径体积、
  // v1.7.8 Git commit hash 自报（7~40 位 hex 且非基线 2707e73 占位）、requireRound28Snapshots
  // 校验结果单列展示、A/B/C/D 四节标题齐备；零占位符扫描沿用 Round24 扩容集
  //（TBD/TODO/[待填]/<时间戳>），核验结论并入 ok —— Round28 交卷门禁单点放行（§6 一键验收
  // 仅判 res.ok）。与 requireRound22~27Snapshots 同时传入时本分支生效（后写覆盖，版本兼容链顶格）。
  if (options && typeof options === 'object' && options.requireRound28Snapshots === true) {
    const ROUND28_EXTRA_PLACEHOLDERS = ['TBD', 'TODO', '[待填]', '<时间戳>'];
    const hasZip28 = text.indexOf('japanese-popup-translator-v1.7.8.zip') >= 0;
    const hasTar28 = /jp-translator-v1\.7\.8-round28-\d{8}-\d{6}\.tar\.gz/.test(text);
    // 精确字节数核验：zip 行字节最大值 > 45,000,000；round28 tar 行字节最大值 ∈ (45M, 120M)
    const byteOfLine28 = function (lineText) {
      const m28b = /(\d[\d,]{2,})\s*(?:字节|bytes)/i.exec(lineText);
      return m28b ? Number(String(m28b[1]).replace(/,/g, '')) : 0;
    };
    let zipBytes28 = 0;
    let tarBytes28 = 0;
    for (let i = 0; i < lines.length; i++) {
      const line28 = lines[i];
      if (line28.indexOf('japanese-popup-translator-v1.7.8.zip') >= 0) {
        const n28z = byteOfLine28(line28);
        if (n28z > zipBytes28) zipBytes28 = n28z;
      }
      if (line28.indexOf('jp-translator-v1.7.8-round28-') >= 0 && line28.indexOf('.tar.gz') >= 0) {
        const n28t = byteOfLine28(line28);
        if (n28t > tarBytes28) tarBytes28 = n28t;
      }
    }
    const hasZipBytes28 = zipBytes28 > ROUND28_ZIP_MIN_BYTES;
    const tarInRange28 = tarBytes28 > ROUND28_ZIP_MIN_BYTES && tarBytes28 < ROUND28_TAR_MAX_BYTES;
    // Git commit hash 自报：commit/hash 语境行的 7~40 位 hex（至少含一位 a-f 字母，防纯十进制
    // 字节数误报）且非基线 2707e73 占位
    let commitHash28 = '';
    const commitLineRe28 = /commit|hash/i;
    const hexTokenRe28 = /[0-9a-f]{7,40}/gi;
    for (let i = 0; i < lines.length && commitHash28 === ''; i++) {
      if (!commitLineRe28.test(lines[i])) continue;
      let m28c;
      hexTokenRe28.lastIndex = 0;
      while ((m28c = hexTokenRe28.exec(lines[i])) != null) {
        const tok28 = String(m28c[0]).toLowerCase();
        if (tok28 !== '2707e73' && /[a-f]/.test(tok28) && tok28.length >= 7) {
          commitHash28 = tok28;
          break;
        }
      }
    }
    const hasCommitHash28 = commitHash28 !== '';
    const hasMib28 = /\d+(?:\.\d+)?\s*MiB/.test(text);
    const hasGateField28 = text.indexOf('requireRound28Snapshots') >= 0;
    const sectionHit28 = function (letter) {
      const heading = new RegExp('(?:^|\\n)#{1,6}\\s*' + letter + '[\\s\\.、:：\\-—（(]', 'm').test(text);
      return heading || text.indexOf(letter + ' 路') >= 0 ||
        text.indexOf('Track ' + letter) >= 0 || text.indexOf(letter + ' 节') >= 0;
    };
    const hasSections28 = ['A', 'B', 'C', 'D'].every(sectionHit28);
    result.snapshotVerified = hasZip28 && hasTar28 && hasZipBytes28 && tarInRange28 && hasMib28 &&
      hasCommitHash28 && hasGateField28 && hasSections28;
    for (let i = 0; i < lines.length; i++) {
      let hitExtra28 = false;
      for (const token of ROUND28_EXTRA_PLACEHOLDERS) {
        if (lines[i].indexOf(token) >= 0) {
          if (found.indexOf(token) < 0) found.push(token);
          hitExtra28 = true;
        }
      }
      if (hitExtra28 && lineNumbers.indexOf(i + 1) < 0) lineNumbers.push(i + 1);
    }
    lineNumbers.sort(function (a, b) { return a - b; });
    result.forbiddenTokensFound = found;
    result.lineNumbers = lineNumbers;
    result.ok = found.length === 0 && result.snapshotVerified === true;
  }
  return result;
}

// ===== v1.7.6（Round26 分工C）多端同步健壮性 UI 视图模型内核 =====
// 冻结协议 §3.3 Track C：buildSyncConflictViewModel（冲突展示模型，冻结 13 键契约）+
// summarizeSyncTelemetryMetrics（同步遥测聚合，冻结 10 键）。两者均为纯函数（入参零突变、
// 非法输入安全兜底不抛异常），供 Options 遥测诊断面板 / 冲突解决抽屉与侧栏·Popup 同步
// 感知联动免 ESM import 直调（__JP_STUDY_UTILS__ 挂载同向量）。
// v1.7.7（Round27 分工C · OBS-27-5 修正）：冲突展示模型实际返回键为 13 键
// （ok/word/conflictId/fields/diffCount/localUpdatedAt/remoteUpdatedAt/newerSide/
//   recommendedStrategy/recommendedStrategyLabel/autoMergeable/severity/reasons），
// 冻结键清单见 SYNC_CONFLICT_VIEW_MODEL_KEYS，契约自检见 verifySyncConflictViewModelKeyContract。

// 冲突对比字段集（与 Track A mergeVocabSyncRecords 输出的冲突描述对象字段同源对拍）：
// 释义/笔记为「内容型并发改写」高发字段，FSRS 六字段为「复习态数值字段」（可自动调和）。
const SYNC_CONFLICT_COMPARE_FIELDS = Object.freeze([
  'meaning', 'note', 'reading', 'tags', 'sentence', 'fsrs',
]);

// 值摘要：内容型字段截断展示（≤48 字符），FSRS 结构化字段输出六键摘要，其余 String 化
function syncConflictBriefValue(value) {
  if (value == null) return '';
  if (typeof value === 'object') {
    if (value instanceof RegExp || typeof value === 'function') return String(value);
    try {
      const f = value;
      const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
      if (num(f.s) != null || num(f.d) != null || f.dueAt != null || f.lastReviewAt != null) {
        return 'FSRS(S=' + (num(f.s) == null ? '—' : num(f.s)) + ',D=' + (num(f.d) == null ? '—' : num(f.d))
          + ',reviews=' + (num(f.reviews) == null ? '—' : num(f.reviews)) + ')';
      }
      if (Array.isArray(value)) return value.length + ' 项';
      return Object.keys(value).length + ' 键对象';
    } catch (_) { return '[unprintable]'; }
  }
  const s = String(value);
  return s.length > 48 ? s.slice(0, 48) + '…' : s;
}

// FSRS 复习态是否可自动调和（Track A 保留较新复习态语义的单侧镜像）：
// 两端 FSRS 对象存在且任一字段可比 → 以 lastReviewAt（缺省回退 reviews/dueAt）较新者为准
function syncConflictFsrsNewerSide(localFsrs, remoteFsrs) {
  const ts = (x) => {
    const n = Number(x && (x.lastReviewAt != null ? x.lastReviewAt : (x.dueAt != null ? x.dueAt : x.reviews)));
    return Number.isFinite(n) ? n : -Infinity;
  };
  return ts(localFsrs) >= ts(remoteFsrs) ? 'local' : 'remote';
}

/**
 * 构建同步冲突展示模型（纯函数，v1.7.6 冻结协议 §3.3 Track C 契约1；v1.7.7 OBS-27-5 键数勘误）。
 * 输入 Track A mergeVocabSyncRecords 产出的结构化冲突描述对象（容错：字段缺失安全兜底），
 * 输出冻结 13 键视图模型 { ok, word, conflictId, fields, diffCount, localUpdatedAt,
 * remoteUpdatedAt, newerSide, recommendedStrategy, recommendedStrategyLabel, autoMergeable,
 * severity, reasons }：
 *   - fields：SYNC_CONFLICT_COMPARE_FIELDS 六字段逐项对比 [{ field, local, remote, differs }]；
 *   - recommendedStrategy：内容型字段仅单侧变化 → 保留较新（keep-local/take-remote）；
 *     双侧并发改写或 FSRS-only 差异 → smart-merge（保留双方/最新 FSRS）；无差异 → none；
 *   - severity：无差异 low / 单字段 medium / 多字段或含 FSRS 分叉 high；
 *   - autoMergeable：FSRS-only 或仅单侧内容变化（可按推荐策略无人值守合并）。
 * @param {{word?:string, conflictId?:string, local?:object, remote?:object,
 *          localUpdatedAt?:number, remoteUpdatedAt?:number}} conflictItem
 * @returns {{ok:boolean, reason?:string, word:string, conflictId:string, fields:Array,
 *            diffCount:number, localUpdatedAt:number|null, remoteUpdatedAt:number|null,
 *            newerSide:'local'|'remote'|'none', recommendedStrategy:string,
 *            recommendedStrategyLabel:string, autoMergeable:boolean, severity:string,
 *            reasons:string[]}}
 */
export function buildSyncConflictViewModel(conflictItem) {
  const empty = {
    ok: false, word: '', conflictId: '', fields: [], diffCount: 0,
    localUpdatedAt: null, remoteUpdatedAt: null, newerSide: 'none',
    recommendedStrategy: 'none', recommendedStrategyLabel: '无冲突',
    autoMergeable: false, severity: 'low', reasons: [],
  };
  if (!conflictItem || typeof conflictItem !== 'object' || Array.isArray(conflictItem) || Object.keys(conflictItem).length === 0) {
    return Object.assign({}, empty, { reason: 'invalid-conflict-item' });
  }
  const local = conflictItem.local && typeof conflictItem.local === 'object' && !Array.isArray(conflictItem.local)
    ? conflictItem.local : {};
  const remote = conflictItem.remote && typeof conflictItem.remote === 'object' && !Array.isArray(conflictItem.remote)
    ? conflictItem.remote : {};
  const fields = [];
  for (const key of SYNC_CONFLICT_COMPARE_FIELDS) {
    const lv = local[key];
    const rv = remote[key];
    let differs = false;
    if (key === 'fsrs') {
      const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : null; };
      const hasFsrs = (x) => x != null && typeof x === 'object' &&
        (num(x.s) != null || num(x.d) != null || x.dueAt != null || x.lastReviewAt != null);
      differs = hasFsrs(lv) && hasFsrs(rv) && JSON.stringify(lv) !== JSON.stringify(rv);
    } else if (Array.isArray(lv) || Array.isArray(rv)) {
      differs = JSON.stringify(Array.isArray(lv) ? lv : (lv == null ? [] : [lv])) !==
        JSON.stringify(Array.isArray(rv) ? rv : (rv == null ? [] : [rv]));
    } else {
      differs = String(lv == null ? '' : lv) !== String(rv == null ? '' : rv);
    }
    fields.push({
      field: key,
      local: syncConflictBriefValue(lv),
      remote: syncConflictBriefValue(rv),
      differs,
    });
  }
  const diffCount = fields.filter((f) => f.differs).length;
  const numTs = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : null; };
  const localUpdatedAt = numTs(conflictItem.localUpdatedAt);
  const remoteUpdatedAt = numTs(conflictItem.remoteUpdatedAt);
  const newerSide = localUpdatedAt == null && remoteUpdatedAt == null ? 'none'
    : (remoteUpdatedAt != null && (localUpdatedAt == null || remoteUpdatedAt > localUpdatedAt) ? 'remote' : 'local');
  const reasons = [];
  const contentDiffs = fields.filter((f) => f.differs && f.field !== 'fsrs').map((f) => f.field);
  const fsrsDiff = fields.some((f) => f.differs && f.field === 'fsrs');
  let strategy = 'none';
  let autoMergeable = true;
  let severity = 'low';
  if (diffCount === 0) {
    strategy = 'none';
    reasons.push('双端词条内容一致（无实质差异，可能为时间戳抖动）');
  } else if (contentDiffs.length === 0 && fsrsDiff) {
    strategy = 'smart-merge';
    reasons.push('仅 FSRS 复习态分叉：保留较新一端复习态，其余字段无需取舍');
    severity = 'medium';
  } else if (contentDiffs.length === 1 && !fsrsDiff) {
    strategy = newerSide === 'remote' ? 'take-remote' : 'keep-local';
    autoMergeable = false;
    severity = 'medium';
    reasons.push('内容字段「' + contentDiffs[0] + '」单侧改写：推荐保留'
      + (newerSide === 'remote' ? '远端' : '本地') + '较新版本（'
      + (newerSide === 'remote'
        ? (remoteUpdatedAt == null ? '时间戳未知' : new Date(remoteUpdatedAt).toISOString())
        : (localUpdatedAt == null ? '时间戳未知' : new Date(localUpdatedAt).toISOString())) + '）');
  } else {
    strategy = 'smart-merge';
    autoMergeable = false;
    severity = contentDiffs.length > 1 ? 'high' : 'medium';
    if (contentDiffs.length > 1) {
      reasons.push('内容字段 ' + contentDiffs.join('/') + ' 双侧并发改写（时间窗重叠）：建议人工确认逐字段取舍');
    } else {
      reasons.push('内容字段「' + contentDiffs[0] + '」单侧改写且 FSRS 复习态同步分叉：智能合并取较新内容 + 较新复习态');
    }
    if (newerSide !== 'none') {
      reasons.push((newerSide === 'remote' ? '远端' : '本地') + '时间戳较新，可作智能合并的默认基线');
    }
  }
  const STRATEGY_LABELS = { 'keep-local': '保留本地', 'take-remote': '采纳远端', 'smart-merge': '智能合并', 'none': '无冲突' };
  return {
    ok: true,
    word: String(conflictItem.word || local.word || remote.word || ''),
    conflictId: String(conflictItem.conflictId || conflictItem.id || ''),
    fields,
    diffCount,
    localUpdatedAt,
    remoteUpdatedAt,
    newerSide,
    recommendedStrategy: strategy,
    recommendedStrategyLabel: STRATEGY_LABELS[strategy],
    autoMergeable,
    severity,
    reasons,
  };
}

// v1.7.7（Round27 分工C · OBS-27-5）：冲突展示模型冻结 13 键契约清单 + 导出键列表自检断言。
// 键序即实际返回对象键序；test-syntax-audio-ui 与 E2E 第㉖段均以本清单对拍实际返回键集。
export const SYNC_CONFLICT_VIEW_MODEL_KEYS = Object.freeze([
  'ok', 'word', 'conflictId', 'fields', 'diffCount', 'localUpdatedAt', 'remoteUpdatedAt',
  'newerSide', 'recommendedStrategy', 'recommendedStrategyLabel', 'autoMergeable', 'severity', 'reasons',
]);

/**
 * buildSyncConflictViewModel 13 键契约自检（纯函数，v1.7.7 OBS-27-5 配套）。
 * 以固定样例实际调用视图模型，对拍返回键集与冻结清单（SYNC_CONFLICT_VIEW_MODEL_KEYS）
 * 完全一致（含非法入参分支的 13 键 + reason 扩展键形态）。
 * @returns {{ok:boolean, keysCount:number, missingKeys:string[], extraKeys:string[],
 *            invalidBranchKeysCount:number}}
 */
export function verifySyncConflictViewModelKeyContract() {
  const sample = buildSyncConflictViewModel({
    word: '契約自檢語', conflictId: 'r27-key-contract',
    local: { meaning: '本側釋義' }, remote: { meaning: '遠側釋義' },
    localUpdatedAt: 1000, remoteUpdatedAt: 2000,
  });
  const invalid = buildSyncConflictViewModel(null);
  const keys = Object.keys(sample);
  const missing = SYNC_CONFLICT_VIEW_MODEL_KEYS.filter((k) => keys.indexOf(k) < 0);
  const extra = keys.filter((k) => SYNC_CONFLICT_VIEW_MODEL_KEYS.indexOf(k) < 0);
  const invalidKeys = Object.keys(invalid);
  return {
    ok: missing.length === 0 && extra.length === 0 &&
      SYNC_CONFLICT_VIEW_MODEL_KEYS.length === 13 &&
      invalidKeys.length === SYNC_CONFLICT_VIEW_MODEL_KEYS.length + 1, // 非法分支 = 13 键 + reason
    keysCount: keys.length,
    missingKeys: missing,
    extraKeys: extra,
    invalidBranchKeysCount: invalidKeys.length,
  };
}

/**
 * 聚合同步遥测事件（纯函数，v1.7.6 冻结协议 §3.3 Track C 契约2）。
 * 输入同步事件数组（容错：事件字段缺失/非法逐条跳过，不抛异常），输出冻结 10 键指标
 * { total, okCount, failCount, successRate, p95LatencyMs, avgLatencyMs, backlogDepth,
 *   lastEventAt, health, healthLabel }：
 *   - successRate：百分比 0~100（一位小数；无事件 → 0）；
 *   - p95LatencyMs：durationMs 升序第 ceil(0.95·n) 项（0 基索引下取 ceil-1）；
 *   - health：无事件 idle / 成功率≥90 且积压 0 healthy / ≥70 degraded / 其余 critical
 *     （最近 5 条连续失败强制降为 critical）。
 * @param {Array<{ok?:boolean, success?:boolean, at?:number, timestamp?:number,
 *          durationMs?:number, latencyMs?:number, queueDepth?:number, backlogDepth?:number}>} events
 * @returns {{total:number, okCount:number, failCount:number, successRate:number,
 *            p95LatencyMs:number, avgLatencyMs:number, backlogDepth:number,
 *            lastEventAt:number|null, health:string, healthLabel:string}}
 */
export function summarizeSyncTelemetryMetrics(events) {
  const empty = {
    total: 0, okCount: 0, failCount: 0, successRate: 0,
    p95LatencyMs: 0, avgLatencyMs: 0, backlogDepth: 0,
    lastEventAt: null, health: 'idle', healthLabel: '暂无同步事件',
  };
  if (!Array.isArray(events)) return empty;
  let okCount = 0;
  let failCount = 0;
  let lastEventAt = null;
  let backlogDepth = 0;
  const durations = [];
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    const isOk = ev.ok === true || ev.success === true;
    const isFail = ev.ok === false || ev.success === false;
    if (isOk) okCount++;
    else if (isFail) failCount++;
    const ts = Number(ev.at != null ? ev.at : ev.timestamp);
    if (Number.isFinite(ts) && ts > 0 && (lastEventAt == null || ts > lastEventAt)) lastEventAt = ts;
    const dur = Number(ev.durationMs != null ? ev.durationMs : ev.latencyMs);
    if (Number.isFinite(dur) && dur >= 0) durations.push(dur);
    const qd = Number(ev.queueDepth != null ? ev.queueDepth : ev.backlogDepth);
    if (Number.isFinite(qd) && qd > backlogDepth) backlogDepth = Math.floor(qd);
  }
  const total = okCount + failCount;
  const decided = total > 0;
  const successRate = decided ? Math.round((okCount / total) * 1000) / 10 : 0;
  const sorted = durations.slice().sort((a, b) => a - b);
  const p95 = sorted.length
    ? sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * 0.95) - 1))]
    : 0;
  const avg = sorted.length
    ? Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length * 10) / 10
    : 0;
  // 最近 5 条（时间序末尾）连续失败 → 强制 critical（弱网重试风暴哨兵）
  const recent = events.filter((e) => e && typeof e === 'object' && (e.ok === true || e.ok === false));
  const recentFailStreak = (() => {
    let n = 0;
    for (let i = recent.length - 1; i >= 0 && recent[i].ok === false; i--) n++;
    return n;
  })();
  let health = 'idle';
  let healthLabel = '暂无同步事件';
  if (decided || sorted.length) {
    if (recentFailStreak >= 5 || (decided && successRate <= 70)) {
      health = 'critical'; healthLabel = '同步异常（请立即重试或检查网络）';
    } else if (decided && successRate < 90) {
      health = 'degraded'; healthLabel = '同步不稳定（部分事件失败）';
    } else if (backlogDepth > 0) {
      health = 'degraded'; healthLabel = '有待同步积压队列';
    } else {
      health = 'healthy'; healthLabel = '同步健康';
    }
  }
  return {
    total, okCount, failCount, successRate,
    p95LatencyMs: p95, avgLatencyMs: avg, backlogDepth,
    lastEventAt, health, healthLabel,
  };
}

// ===== v1.7.7（Round27 分工C）FSRS 个性化离线拟合 + 留存曲线 + 错题/跟读自适应转卡 =====
// 冻结协议 §2.3(3) Track C：fitPersonalizedFsrsWeights（冻结 10 键）/
// buildFsrsRetentionCurveModel（冻结 7 键）/ buildAdaptiveFsrsRemediationCards（冻结 6 键）。
// 三者均为纯函数：入参零突变、零随机（确定性正则化梯度步进）、非法输入安全兜底不抛异常；
// 供 Options FSRS 个性化看板 / 侧栏留存胶囊 / 练习结算转卡横幅免 ESM import 直调
// （__JP_STUDY_UTILS__ 挂载同向量）。

// FSRS-4.5 默认权重（与 SW FSRS_W / BUBBLE_FSRS_W 同源 17 参数；本模块自持冻结副本，
// 避免 baseWeights 缺省时跨模块取值带来的隐式耦合）
const R27_FSRS_DEFAULT_WEIGHTS = Object.freeze([0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
  1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755]);
// 个性化拟合硬钳制（方案 §5 风险4：小样本/全对全错防发散）
const R27_S0_MIN = 0.1, R27_S0_MAX = 365;
const R27_D0_MIN = 1.0, R27_D0_MAX = 10.0;
const R27_SCALAR_MIN = 0.70, R27_SCALAR_MAX = 1.30;
// 拟合超参（确定性：固定轮数/固定步长，零随机源）
const R27_FIT_MIN_SAMPLE = 20;
const R27_FIT_ROUNDS = 15;
const R27_FIT_REG = 0.02;           // L2 先验正则强度（锚定默认权重防过拟合）
const R27_FIT_STEP = { s0: 0.4, d0: 0.05, scalar: 0.008 };   // 数值差分步长
const R27_FIT_LR = { s0: 0.9, d0: 0.06, scalar: 0.01 };      // 固定学习率
const R27_FIT_PARAM_SCALE = { s0: 10, d0: 1, scalar: 0.1 };  // L2 归一尺度（平衡三参数量纲）

const round4 = (x) => Math.round(Number(x) * 10000) / 10000;
const round6 = (x) => Math.round(Number(x) * 1e6) / 1e6;
const clampNum = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const r27ValidLog = (e) => e && typeof e === 'object' && !Array.isArray(e) &&
  [1, 2, 3, 4].includes(Number(e.rating)) && Number.isFinite(Number(e.elapsedDays)) &&
  Number(e.elapsedDays) >= 0 && (e.recalled === true || e.recalled === false ||
    e.recalled === 1 || e.recalled === 0);

// 单样本预测留存率：R̂ = scalar · (1 + 19/81 · t/S0(r))^(DECAY)（DECAY=-0.5，与 retrievability 同式）
function r27PredictRecall(s0, elapsedDays, scalar) {
  const r = (Number(scalar) || 1) * Math.pow(1 + FSRS_FACTOR * Math.max(0, Number(elapsedDays) || 0) /
    Math.max(Number(s0) || 0.1, 0.1), -0.5);
  return clampNum(r, 0.01, 0.99);
}

// 拟合损失 = Brier + 0.25·排程对齐损失（d0Offset 经「难度→增长」代理项约束）+ L2 正则
function r27FitLoss(params, samples, baseP, opts) {
  const { s0, d0Offset, scalar } = params;
  let brierSum = 0; let schedSum = 0; let schedN = 0;
  const dEff = clampNum(5 + d0Offset, R27_D0_MIN, R27_D0_MAX);
  for (const s of samples) {
    const recalled = s.recalled === true || s.recalled === 1 ? 1 : 0;
    const s0r = s0[Number(s.rating)];
    const pred = r27PredictRecall(s0r, s.elapsedDays, scalar);
    brierSum += (pred - recalled) * (pred - recalled);
    // 排程代理：复习后预测稳定度 Ŝ = S0·(1 + 0.35·(11−D)/6·(recalled?1:0.25))，与 scheduledDays 对数对齐
    const predNext = s0r * (1 + 0.35 * (11 - dEff) / 6 * (recalled ? 1 : 0.25));
    const sd = Number(s.scheduledDays);
    if (Number.isFinite(sd) && sd > 0) {
      const lg = Math.log1p(Math.max(0.1, predNext)) - Math.log1p(sd);
      schedSum += lg * lg; schedN += 1;
    }
  }
  const n = Math.max(1, samples.length);
  const brier = brierSum / n;
  const schedLoss = schedN > 0 ? (schedSum / schedN) * 0.25 : 0;
  let reg = 0;
  for (const r of [1, 2, 3, 4]) {
    reg += Math.pow((s0[r] - baseP.s0[r]) / R27_FIT_PARAM_SCALE.s0, 2);
  }
  reg += Math.pow((d0Offset - baseP.d0Offset) / R27_FIT_PARAM_SCALE.d0, 2);
  reg += Math.pow((scalar - baseP.scalar) / R27_FIT_PARAM_SCALE.scalar, 2);
  return brier + schedLoss + opts.reg * reg;
}

// 参数封装：{ s0:{1..4}, d0Offset, scalar } ↔ 扁平向量 [s1,s2,s3,s4,d0,scalar]
function r27ParamsToVec(p) { return [p.s0[1], p.s0[2], p.s0[3], p.s0[4], p.d0Offset, p.scalar]; }
function r27VecToParams(v) {
  return { s0: { 1: v[0], 2: v[1], 3: v[2], 4: v[3] }, d0Offset: v[4], scalar: v[5] };
}
function r27ClampParams(p) {
  const out = { s0: {}, d0Offset: p.d0Offset, scalar: p.scalar };
  for (const r of [1, 2, 3, 4]) out.s0[r] = clampNum(p.s0[r], R27_S0_MIN, R27_S0_MAX);
  out.d0Offset = clampNum(p.d0Offset, R27_D0_MIN - 5, R27_D0_MAX - 5); // d0Offset 相对基准难度 5 的偏移
  out.scalar = clampNum(p.scalar, R27_SCALAR_MIN, R27_SCALAR_MAX);
  return out;
}

function r27BaseParams(baseWeights) {
  return r27ClampParams({
    s0: { 1: baseWeights[0], 2: baseWeights[1], 3: baseWeights[2], 4: baseWeights[3] },
    d0Offset: 0, scalar: 1,
  });
}

// 纯 Brier / 对数损失评估（报告口径）
function r27EvaluateSamples(samples, s0, scalar) {
  let brierSum = 0; let llSum = 0;
  for (const s of samples) {
    const recalled = s.recalled === true || s.recalled === 1 ? 1 : 0;
    const pred = r27PredictRecall(s0[Number(s.rating)], s.elapsedDays, scalar);
    brierSum += (pred - recalled) * (pred - recalled);
    const eps = 1e-9;
    llSum -= recalled ? Math.log(pred + eps) : Math.log(1 - pred + eps);
  }
  const n = Math.max(1, samples.length);
  return { brier: brierSum / n, logLoss: llSum / n };
}

/**
 * FSRS 个性化权重离线拟合（纯函数，v1.7.7 冻结协议 §2.3(3) Track C 契约1）。
 * 基于本地复习日志（≥ minSampleSize=20 条有效记录 { rating, elapsedDays, scheduledDays, state,
 * recalled }），采用确定性正则化梯度步进（L2 先验锚定默认权重防过拟合；数值差分梯度；
 * 固定 15 轮、固定步长/学习率，纯算术零随机）拟合：
 *   - s0ByRating：四档评分初始稳定度 S0(1~4)（钳制 [0.1, 365]）；
 *   - d0Offset：初始难度偏移（相对基准难度 5，钳制后 D0 ∈ [1.0, 10.0]）；
 *   - retentionScalar：全局留存率校准因子（钳制 [0.70, 1.30]）。
 * 样本不足或入参非法时安全降级：mode='default-fallback'，S0/D0 取默认权重、retentionScalar=1、
 * logLossImprovementPct=0（ok 仍为 true —— 降级不是失败，是回退默认调度）。
 * weights 输出 17 参数 FSRS-4.5 向量：w[0..3] 直写拟合后 S0(1~4)，w[4] 叠加 d0Offset，其余锚定基线。
 * @param {Array<{rating:number, elapsedDays:number, scheduledDays?:number, state?:*,
 *          recalled:boolean|0|1}>} reviewLogs
 * @param {number[]|null} [baseWeights=null] 17 参数基线权重（非法/缺省用内置冻结默认）
 * @param {{minSampleSize?:number, rounds?:number, reg?:number, horizonDays?:number}} [options={}]
 * @returns {{ok:boolean, mode:'personalized-fit'|'default-fallback', sampleSize:number,
 *            weights:number[], s0ByRating:Object, d0Offset:number, retentionScalar:number,
 *            brierScore:number, logLossImprovementPct:number, predictedRetentionCurve:Array}}
 */
export function fitPersonalizedFsrsWeights(reviewLogs, baseWeights = null, options = {}) {
  const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
  const minSample = clampNum(Math.floor(Number(opts.minSampleSize)) || R27_FIT_MIN_SAMPLE, 1, 10000);
  const rounds = clampNum(Math.floor(Number(opts.rounds)) || R27_FIT_ROUNDS, 1, 200);
  const reg = Number.isFinite(Number(opts.reg)) && Number(opts.reg) >= 0 ? Number(opts.reg) : R27_FIT_REG;
  const horizon = clampNum(Math.floor(Number(opts.horizonDays)) || 30, 1, 365);
  const base = (Array.isArray(baseWeights) && baseWeights.length === 17 &&
    baseWeights.every((w) => Number.isFinite(Number(w)))) ? baseWeights.map(Number) : R27_FSRS_DEFAULT_WEIGHTS.slice();
  const samples = Array.isArray(reviewLogs) ? reviewLogs.filter(r27ValidLog)
    .map((e) => ({ rating: Number(e.rating), elapsedDays: Number(e.elapsedDays),
      scheduledDays: Number(e.scheduledDays), recalled: e.recalled })) : [];
  const sampleSize = samples.length;
  const baseP = r27BaseParams(base);
  const fallback = () => {
    const baseEval = r27EvaluateSamples(samples, baseP.s0, baseP.scalar);
    const curveS = baseP.s0[3];
    const curve = [];
    for (let i = 0; i <= 30; i++) {
      const t = (i * horizon) / 30;
      curve.push({ t: round4(t), r: round4(r27PredictRecall(curveS, t, baseP.scalar)) });
    }
    return {
      ok: true, mode: 'default-fallback', sampleSize,
      weights: base.slice(),
      s0ByRating: { 1: round4(baseP.s0[1]), 2: round4(baseP.s0[2]), 3: round4(baseP.s0[3]), 4: round4(baseP.s0[4]) },
      d0Offset: 0, retentionScalar: 1,
      brierScore: round6(baseEval.brier),
      logLossImprovementPct: 0,
      predictedRetentionCurve: curve,
    };
  };
  if (sampleSize < minSample) return fallback();
  // —— 确定性梯度步进（数值中心差分 + L2 正则；固定轮数零随机）——
  let params = r27ClampParams(baseP);
  const steps = [
    { key: 's0', idx: [0, 1, 2, 3], h: R27_FIT_STEP.s0, lr: R27_FIT_LR.s0 },
    { key: 'd0Offset', idx: [4], h: R27_FIT_STEP.d0, lr: R27_FIT_LR.d0 },
    { key: 'scalar', idx: [5], h: R27_FIT_STEP.scalar, lr: R27_FIT_LR.scalar },
  ];
  for (let round = 0; round < rounds; round++) {
    const vec = r27ParamsToVec(params);
    const grad = new Array(6).fill(0);
    for (const g of steps) {
      for (const i of g.idx) {
        const plus = vec.slice(); plus[i] += g.h;
        const minus = vec.slice(); minus[i] -= g.h;
        const lp = r27FitLoss(r27ClampParams(r27VecToParams(plus)), samples, baseP, { reg });
        const lm = r27FitLoss(r27ClampParams(r27VecToParams(minus)), samples, baseP, { reg });
        grad[i] = (lp - lm) / (2 * g.h);
      }
    }
    // 分参数学习率装配（s0 四维共用 s0 学习率；d0/scalar 各自）
    const next = vec.slice();
    next[0] = vec[0] - R27_FIT_LR.s0 * grad[0];
    next[1] = vec[1] - R27_FIT_LR.s0 * grad[1];
    next[2] = vec[2] - R27_FIT_LR.s0 * grad[2];
    next[3] = vec[3] - R27_FIT_LR.s0 * grad[3];
    next[4] = vec[4] - R27_FIT_LR.d0 * grad[4];
    next[5] = vec[5] - R27_FIT_LR.scalar * grad[5];
    params = r27ClampParams(r27VecToParams(next));
  }
  const fitEval = r27EvaluateSamples(samples, params.s0, params.scalar);
  const baseEval = r27EvaluateSamples(samples, baseP.s0, baseP.scalar);
  const improvement = baseEval.logLoss > 1e-9
    ? ((baseEval.logLoss - fitEval.logLoss) / baseEval.logLoss) * 100 : 0;
  const weights = base.slice();
  weights[0] = round6(params.s0[1]); weights[1] = round6(params.s0[2]);
  weights[2] = round6(params.s0[3]); weights[3] = round6(params.s0[4]);
  weights[4] = round6(base[4] + params.d0Offset);
  const curve = [];
  for (let i = 0; i <= 30; i++) {
    const t = (i * horizon) / 30;
    curve.push({ t: round4(t), r: round4(r27PredictRecall(params.s0[3], t, params.scalar)) });
  }
  return {
    ok: true, mode: 'personalized-fit', sampleSize,
    weights, // 17 参数：w[0..3]=拟合 S0(1~4)，w[4]=基线+d0Offset，其余锚定基线（v1.7.7 向后兼容向量）
    s0ByRating: { 1: round4(params.s0[1]), 2: round4(params.s0[2]), 3: round4(params.s0[3]), 4: round4(params.s0[4]) },
    d0Offset: round4(params.d0Offset),
    retentionScalar: round4(params.scalar),
    brierScore: round6(fitEval.brier),
    logLossImprovementPct: round4(improvement),
    predictedRetentionCurve: curve,
  };
}

/**
 * FSRS 记忆留存曲线模型（纯函数，v1.7.7 冻结协议 §2.3(3) Track C 契约2）。
 * 生成 R(t) = (1 + 19/81 · t/(S·scalar))^(-0.5) 在 t ∈ [0, horizonDays] 的 31 采样点，并给出
 * R=0.90 最佳复习阈值交点 optimalReviewDay（解析解恰为 S·scalar：0.9 阈值交点 t* = S·scalar·
 * (0.9^(-2)−1)·81/19 ≡ S·scalar，与 SW「目标保持率 0.9 的时间隔 ≈ 稳定度」口径同源）。
 * currentRetention 取 horizon 末端留存率 R(horizonDays)；healthBand 按 currentRetention 分带：
 * ≥0.9 excellent / ≥0.8 healthy / ≥0.7 watch / 其余 critical。
 * @param {number} stabilityDays 稳定度（天，>0 有效；钳制 [0.1, 3650]）
 * @param {number} [personalizedScalar=1.0] 个性化留存校准因子（钳制 [0.3, 3]）
 * @param {number} [horizonDays=30] 曲线时距（钳制 [1, 365]）
 * @returns {{ok:boolean, reason?:string, stabilityDays:number|null, targetRetention:number,
 *            optimalReviewDay:number|null, currentRetention:number|null, curvePoints:Array,
 *            healthBand:'excellent'|'healthy'|'watch'|'critical'|'unknown'}}
 */
export function buildFsrsRetentionCurveModel(stabilityDays, personalizedScalar = 1.0, horizonDays = 30) {
  const empty = {
    ok: false, stabilityDays: null, targetRetention: 0.9, optimalReviewDay: null,
    currentRetention: null, curvePoints: [], healthBand: 'unknown',
  };
  const s = Number(stabilityDays);
  if (!Number.isFinite(s) || s <= 0) return Object.assign({}, empty, { reason: 'invalid-stability-days' });
  const scalarRaw = Number(personalizedScalar);
  const scalar = Number.isFinite(scalarRaw) && scalarRaw > 0 ? clampNum(scalarRaw, 0.3, 3) : 1.0;
  const horizon = clampNum(Math.floor(Number(horizonDays)) || 30, 1, 365);
  const sEff = clampNum(s, 0.1, 3650) * scalar;
  const rAt = (t) => Math.pow(1 + FSRS_FACTOR * (t / sEff), -0.5);
  const curvePoints = [];
  for (let i = 0; i <= 30; i++) {
    const t = (i * horizon) / 30;
    curvePoints.push({ t: round4(t), r: round4(rAt(t)) });
  }
  const currentRetention = round4(rAt(horizon));
  const healthBand = currentRetention >= 0.9 ? 'excellent'
    : currentRetention >= 0.8 ? 'healthy' : currentRetention >= 0.7 ? 'watch' : 'critical';
  return {
    ok: true,
    stabilityDays: round4(clampNum(s, 0.1, 3650)),
    targetRetention: 0.9,
    optimalReviewDay: round4(sEff), // 解析精确解：R(t)=0.9 ⇔ t = S·scalar
    currentRetention,
    curvePoints,
    healthBand,
  };
}

// 自适应转卡策略版本（冻结协议 §2.3(3) 契约3 输出键，升级策略时递进）
const R27_REMEDIATION_STRATEGY_VERSION = 'r27-fsrs-remediation-v1';
const R27_REMEDIATION_HIGH_SCORE = 60;   // 高优先阈值
const R27_REMEDIATION_MAX_CARDS = 50;    // 单次建议上限

// 转卡评分：错题频次（≤60，仅在有错题记录时计入）+ 近期再错加成（≤10）+ 跟读调核失配（≤40）
// + 双源联动（+12），钳 [0,100]。wrongCount 传 null/undefined 表示无错题源（纯跟读候选），
// 此时错题分量不计——避免纯跟读候选被「默认 1 次错题」虚增 15 分。
function r27RemediationScore(wrongCount, lastWrongAt, matchRate, attempts, nowMs) {
  let score = 0;
  const wc = Number(wrongCount);
  if (Number.isFinite(wc) && wc >= 1) score += Math.min(60, 15 * Math.floor(wc));
  const lw = Number(lastWrongAt) || 0;
  if (nowMs > 0 && lw > 0) {
    const ageDays = (nowMs - lw) / DAY_MS;
    if (ageDays >= 0 && ageDays <= 7) score += 10;
    else if (ageDays > 7 && ageDays <= 30) score += 5;
  }
  const mr = Number(matchRate);
  if (Number.isFinite(mr) && (Number(attempts) || 0) >= 1) {
    score += clampNum(1 - clampNum(mr, 0, 1), 0, 1) * 40;
  }
  return clampNum(score, 0, 100);
}

/**
 * 错题 + 跟读短板自适应 FSRS 强化转卡（纯函数，v1.7.7 冻结协议 §2.3(3) Track C 契约3）。
 * 将练习高频错题（wrongCount/lastWrongAt 频次×近期加权）与跟读莫拉调核失配词句
 * （accentKernelMatchRate 失配率×40）联合评分，产出待入队 FSRS 强化卡片建议列表：
 *   - 双源命中（同一词既错题又调核失配）+12 联动加成，priority='high'（score ≥ 60）；
 *   - existingDeckIds 已在队列/卡组的词跳过并计入 dedupedSkippedCount（word 或 entryId 任一命中）；
 *   - 输出按 score 降序、同分按 word 字典序（确定性排序），上限 maxCards=50。
 * @param {Array<{word:string, wrongCount?:number, count?:number, lastWrongAt?:number,
 *          sentence?:string, reading?:string, jlpt?:string|number, entryId?:string}>} mistakeRecords
 * @param {Array<{word:string, accentKernelMatchRate?:number, matchRate?:number, attempts?:number,
 *          lastAttemptAt?:number}>|Object<string,{accentKernelMatchRate?:number,attempts?:number}>} shadowHistory
 * @param {string[]} [existingDeckIds=[]]
 * @param {{nowMs?:number, maxCards?:number}} [options={}]
 * @returns {{ok:boolean, reason?:string, candidateCount:number, highPriorityCount:number,
 *            cards:Array, dedupedSkippedCount:number, strategyVersion:string}}
 */
export function buildAdaptiveFsrsRemediationCards(mistakeRecords, shadowHistory, existingDeckIds = [], options = {}) {
  const empty = { ok: false, candidateCount: 0, highPriorityCount: 0, cards: [], dedupedSkippedCount: 0, strategyVersion: R27_REMEDIATION_STRATEGY_VERSION };
  const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
  const nowMs = Number(opts.nowMs) || 0;
  const isArr = Array.isArray(mistakeRecords);
  const shadowIsArr = Array.isArray(shadowHistory);
  const shadowIsMap = shadowHistory && typeof shadowHistory === 'object' && !shadowIsArr;
  if (!isArr && !shadowIsArr && !shadowIsMap) {
    return Object.assign({}, empty, { reason: 'invalid-inputs' });
  }
  const maxCards = clampNum(Math.floor(Number(opts.maxCards)) || R27_REMEDIATION_MAX_CARDS, 1, 500);
  const deckSet = new Set((Array.isArray(existingDeckIds) ? existingDeckIds : [])
    .map((x) => String(x == null ? '' : x).trim()).filter(Boolean));
  // 跟读史归一：word → { matchRate, attempts }
  const shadowMap = new Map();
  const shadowRows = shadowIsArr ? shadowHistory : (shadowIsMap ? Object.keys(shadowHistory).map((k) =>
    Object.assign({ word: k }, shadowHistory[k] && typeof shadowHistory[k] === 'object' ? shadowHistory[k] : {})) : []);
  for (const s of shadowRows) {
    if (!s || typeof s !== 'object') continue;
    const word = String(s.word == null ? '' : s.word).trim();
    if (!word) continue;
    const mr = Number(s.accentKernelMatchRate != null ? s.accentKernelMatchRate : s.matchRate);
    shadowMap.set(word, {
      matchRate: Number.isFinite(mr) ? clampNum(mr, 0, 1) : null,
      attempts: Number(s.attempts) || 0,
    });
  }
  // 错题行归一（word 去重取最大 wrongCount；保留 sentence/reading/jlpt 溯源）
  const mistakeMap = new Map();
  if (isArr) {
    for (const m of mistakeRecords) {
      if (!m || typeof m !== 'object') continue;
      const word = String(m.word == null ? '' : m.word).trim();
      if (!word) continue;
      const wc = Math.max(1, Math.floor(Number(m.wrongCount != null ? m.wrongCount : m.count)) || 1);
      const prev = mistakeMap.get(word);
      const lw = Number(m.lastWrongAt) || (prev ? prev.lastWrongAt : 0);
      if (!prev || wc > prev.wrongCount) {
        mistakeMap.set(word, { word, wrongCount: wc, lastWrongAt: lw,
          sentence: m.sentence != null ? String(m.sentence) : (prev ? prev.sentence : ''),
          reading: m.reading != null ? String(m.reading) : (prev ? prev.reading : ''),
          jlpt: m.jlpt != null ? String(m.jlpt) : (prev ? prev.jlpt : ''),
          entryId: m.entryId != null ? String(m.entryId) : (prev ? prev.entryId : '') });
      } else if (lw > prev.lastWrongAt) {
        prev.lastWrongAt = lw;
      }
    }
  }
  // 联合评分出卡（双源并集；skip 已在队列/卡组的词）
  const words = new Set([...mistakeMap.keys(), ...shadowMap.keys()]);
  const cards = [];
  let dedupedSkipped = 0;
  for (const word of words) {
    if (deckSet.has(word)) { dedupedSkipped++; continue; }
    const m = mistakeMap.get(word);
    if (m && m.entryId && deckSet.has(m.entryId)) { dedupedSkipped++; continue; }
    const sh = shadowMap.get(word) || { matchRate: null, attempts: 0 };
    const shEligible = sh.matchRate != null && sh.attempts >= 1; // attempts < 1 的跟读档案不参与（宁缺毋滥）
    if (!m && !shEligible) continue;
    const both = !!(m && shEligible);
    let score = clampNum(r27RemediationScore(m ? m.wrongCount : null, m ? m.lastWrongAt : 0,
      sh.matchRate, sh.attempts, nowMs) + (both ? 12 : 0), 0, 100);
    score = Math.round(score * 10) / 10;
    const sources = [];
    if (m) sources.push('mistake');
    if (shEligible) sources.push('shadow');
    const high = score >= R27_REMEDIATION_HIGH_SCORE;
    const reason = m && sources.includes('shadow')
      ? '练习高频错题 + 跟读音调核失配双源命中，优先强化'
      : m ? '练习错题频次达标，建议入强化队列'
        : '跟读莫拉音调核失配，建议听辨强化';
    cards.push({
      word,
      sources,
      score,
      priority: high ? 'high' : 'normal',
      reason,
      suggestedDueInDays: high ? 1 : (score >= 35 ? 2 : 4),
      sentence: m ? m.sentence : '',
      reading: m ? m.reading : '',
      jlpt: m ? m.jlpt : '',
      entryId: m ? m.entryId : '',
    });
  }
  cards.sort((a, b) => (b.score - a.score) || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
  const trimmed = cards.slice(0, maxCards);
  return {
    ok: true,
    candidateCount: trimmed.length,
    highPriorityCount: trimmed.filter((c) => c.priority === 'high').length,
    cards: trimmed,
    dedupedSkippedCount: dedupedSkipped,
    strategyVersion: R27_REMEDIATION_STRATEGY_VERSION,
  };
}

// ===== v1.7.8（Round28 分工C）FSRS 自动重拟合守卫 + 跨端复习日志无损合并 + UI 渲染性能预算 =====
// 冻结协议 §2.6 Track C：evaluateFsrsRefitTriggerAndDrift（冻结 9 键）/
// reconcileFsrsCardAndReviewLogs（冻结 8 键）/ computeUiRenderAndShardPerfBudget（冻结 7 键）。
// 三者均为纯函数（入参零突变、非法输入安全兜底不抛异常、同输入恒同输出），
// 供 Options 个性化看板 / Sidepanel 合并胶囊 / Practice 弱拍提权与 E2E 第 ㉗ 段真机直测
// 免 ESM import 直调（__JP_STUDY_UTILS__ 挂载同向量）。

// —— v1.7.8 冻结常量（8 个，方案 §2.6 逐字冻结）——
export const FSRS_REFIT_DELTA_LOGS_MIN = 30;              // 新增复习日志触发自动重拟合阈值
export const FSRS_REFIT_MAX_AGE_MS = 1209600000;          // 距上次拟合最大陈旧窗（14 天）
export const FSRS_MAX_SINGLE_STEP_DRIFT = 0.18;           // 单次重拟合参数最大漂移钳制
export const FSRS_BRIER_DRIFT_THRESHOLD = 0.035;          // Brier Score 恶化触发阈值
export const FSRS_REFIT_STORAGE_KEY = 'jpFsrsRefitState'; // 重拟合状态跨端存储键
export const UI_FRAME_BUDGET_MS = 16.0;                   // 单帧渲染预算（60fps）
export const ROUND28_ZIP_MIN_BYTES = 45000000;            // v1.7.8 发布包最小字节（残桩拦截）
export const ROUND28_TAR_MAX_BYTES = 120000000;           // v1.7.8 外部备份包最大字节（膨胀拦截）

// triggerReason 五值枚举（冻结；判定优先级 manual-force > delta-logs-threshold > stale-fit-age
// > brier-degradation > none）
const R28_REFIT_TRIGGER_REASONS = Object.freeze([
  'delta-logs-threshold', 'stale-fit-age', 'brier-degradation', 'manual-force', 'none',
]);

// FSRS 状态因果序（new → learning → review → relearning；用于平局时的最高因果序采纳）
const R28_FSRS_STATES = Object.freeze(['new', 'learning', 'review', 'relearning']);
const r28StateOrdinal = (s) => R28_FSRS_STATES.indexOf(s);

// 重拟合状态入参安全归一（jpFsrsRefitState 冻结 9 键形；非法字段回退默认值不抛异常）
function r28NormalizeFitState(fitState) {
  const s = (fitState && typeof fitState === 'object' && !Array.isArray(fitState)) ? fitState : {};
  const num = (v, dflt) => (Number.isFinite(Number(v)) ? Number(v) : dflt);
  return {
    version: String(s.version || 'r28-fsrs-refit-v1'),
    lastFitLogCount: num(s.lastFitLogCount, 0),
    lastFitAt: num(s.lastFitAt, 0),
    currentLogCount: num(s.currentLogCount, 0),
    brierScoreBaseline: num(s.brierScoreBaseline, 0),
    brierScoreLatest: num(s.brierScoreLatest, 0),
    maxParamDrift: num(s.maxParamDrift, 0),
    refitRecommended: s.refitRecommended === true,
    triggerReason: R28_REFIT_TRIGGER_REASONS.indexOf(s.triggerReason) >= 0 ? s.triggerReason : 'none',
  };
}

// 17 参数 FSRS 权重向量安全归一（非法/缺省回退 R27 内置冻结默认基线）
function r28NormalizeWeights(weights) {
  if (Array.isArray(weights) && weights.length === 17 &&
    weights.every((w) => Number.isFinite(Number(w)))) {
    return weights.map(Number);
  }
  return R27_FSRS_DEFAULT_WEIGHTS.slice();
}

/**
 * FSRS 自动重拟合触发评估与单步漂移守卫（纯函数，v1.7.8 冻结协议 §2.6 Track C 契约1）。
 * 触发判定（任一命中即应重拟合；manualForce 顶格直判；优先级序取首个命中的 reason）：
 *   - 新增复习日志数 >= FSRS_REFIT_DELTA_LOGS_MIN (30) → 'delta-logs-threshold'；
 *   - 距上次拟合 >= FSRS_REFIT_MAX_AGE_MS (14 天) → 'stale-fit-age'；
 *   - Brier Score 恶化 >= FSRS_BRIER_DRIFT_THRESHOLD (0.035) → 'brier-degradation'。
 * 对 candidateFit.weights 相对基线逐参数施加 FSRS_MAX_SINGLE_STEP_DRIFT (0.18) 双侧钳制，
 * 防止近期短期连错污染全局权重（排程剧烈震荡守卫）；从未拟合（lastFitAt=0）时
 * daysSinceLastFit 返回 -1 哨兵（JSON 安全，不依赖 Infinity 序列化）。
 * @param {{version?:string, lastFitLogCount?:number, lastFitAt?:number, currentLogCount?:number,
 *          brierScoreBaseline?:number, brierScoreLatest?:number, maxParamDrift?:number,
 *          refitRecommended?:boolean, triggerReason?:string, baselineWeights?:number[]}} fitState
 * @param {Array} newReviewLogs 新增复习日志（delta 计数源；非法按 0 处理）
 * @param {{weights?:number[], brierScore?:number}} [candidateFit={}] 候选拟合输出
 *        （fitPersonalizedFsrsWeights 返回子集）
 * @param {{nowMs?:number, manualForce?:boolean, baselineWeights?:number[]}} [options={}]
 * @returns {{shouldRefit:boolean, triggerReason:string, deltaLogCount:number, daysSinceLastFit:number,
 *            brierDrift:number, clampedWeights:number[], maxObservedDrift:number,
 *            isDriftClamped:boolean, nextRefitState:Object}} 冻结 9 键
 */
export function evaluateFsrsRefitTriggerAndDrift(fitState = {}, newReviewLogs = [], candidateFit = {}, options = {}) {
  const state = r28NormalizeFitState(fitState);
  const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
  const nowMs = Number.isFinite(Number(opts.nowMs)) && Number(opts.nowMs) > 0 ? Number(opts.nowMs) : Date.now();
  const logs = Array.isArray(newReviewLogs) ? newReviewLogs : [];
  // delta 日志数：优先取新增日志实长；为 0 时回退 currentLogCount - lastFitLogCount 推导
  const derivedDelta = Math.max(0, state.currentLogCount - state.lastFitLogCount);
  const deltaLogCount = Math.max(logs.length, derivedDelta);
  const daysSinceLastFit = state.lastFitAt > 0
    ? Math.max(0, (nowMs - state.lastFitAt) / 86400000)
    : -1; // -1 = 从未拟合哨兵
  // Brier 恶化：候选拟合分若在场则替代 latest；drift = latest - baseline（正值 = 恶化，下限 0）
  const candBrier = candidateFit && Number.isFinite(Number(candidateFit.brierScore))
    ? Number(candidateFit.brierScore) : null;
  const brierLatest = candBrier != null ? candBrier : state.brierScoreLatest;
  const brierDrift = round6(Math.max(0, brierLatest - state.brierScoreBaseline));
  // 触发判定（取首个命中的 reason；从未拟合不判 stale-age，由 delta/brier 分支承接）
  let shouldRefit = false;
  let triggerReason = 'none';
  if (opts.manualForce === true) {
    shouldRefit = true; triggerReason = 'manual-force';
  } else if (deltaLogCount >= FSRS_REFIT_DELTA_LOGS_MIN) {
    shouldRefit = true; triggerReason = 'delta-logs-threshold';
  } else if (state.lastFitAt > 0 && (nowMs - state.lastFitAt) >= FSRS_REFIT_MAX_AGE_MS) {
    shouldRefit = true; triggerReason = 'stale-fit-age';
  } else if (brierDrift >= FSRS_BRIER_DRIFT_THRESHOLD) {
    shouldRefit = true; triggerReason = 'brier-degradation';
  }
  // 单步漂移钳制：候选权重相对基线逐参数 ±0.18 收口（clamped = base + clamp(candidate - base)）
  const baseline = r28NormalizeWeights(opts.baselineWeights != null ? opts.baselineWeights
    : (fitState && fitState.baselineWeights));
  const candidate = r28NormalizeWeights(candidateFit && candidateFit.weights);
  const clampedWeights = candidate.map((w, i) =>
    round6(baseline[i] + clampNum(w - baseline[i], -FSRS_MAX_SINGLE_STEP_DRIFT, FSRS_MAX_SINGLE_STEP_DRIFT)));
  const maxObservedDrift = round6(candidate.reduce((mx, w, i) => Math.max(mx, Math.abs(w - baseline[i])), 0));
  const isDriftClamped = maxObservedDrift > FSRS_MAX_SINGLE_STEP_DRIFT + 1e-9;
  // 下一状态：触发即提交新拟合锚点（logCount/at/brier 基线前滚），未触发仅前滚日志计数
  const nextRefitState = {
    version: 'r28-fsrs-refit-v1',
    lastFitLogCount: shouldRefit ? state.currentLogCount + logs.length : state.lastFitLogCount,
    lastFitAt: shouldRefit ? nowMs : state.lastFitAt,
    currentLogCount: state.currentLogCount + logs.length,
    brierScoreBaseline: shouldRefit ? round6(brierLatest) : round6(state.brierScoreBaseline),
    brierScoreLatest: round6(brierLatest),
    maxParamDrift: round6(Math.max(state.maxParamDrift, maxObservedDrift)),
    refitRecommended: shouldRefit,
    triggerReason,
  };
  return {
    shouldRefit,
    triggerReason,
    deltaLogCount,
    daysSinceLastFit: daysSinceLastFit >= 0 ? round4(daysSinceLastFit) : -1,
    brierDrift,
    clampedWeights,
    maxObservedDrift,
    isDriftClamped,
    nextRefitState,
  };
}

// FSRS 六核心字段（冻结契约）与合并策略四值枚举
const R28_FSRS_SIX_FIELDS = Object.freeze(['stability', 'difficulty', 'reps', 'lapses', 'state', 'lastReview']);
const R28_RECONCILE_STRATEGIES = Object.freeze([
  'remote-dominates', 'local-dominates', 'log-replay-merged', 'identical-noop',
]);

// 复习日志幂等键：reviewId 优先，缺省回退 `${rating}@${reviewedAt}`（方案 §2.6 冻结口径）
function r28LogKey(entry) {
  if (!entry || typeof entry !== 'object') return '';
  const id = entry.reviewId != null && String(entry.reviewId).length > 0 ? String(entry.reviewId) : '';
  if (id) return 'id:' + id;
  const rating = Number.isFinite(Number(entry.rating)) ? Number(entry.rating) : 0;
  const at = Number.isFinite(Number(entry.reviewedAt)) ? Number(entry.reviewedAt) : 0;
  return 'k:' + rating + '@' + at;
}

// FSRS 六字段安全归一（非法字段回退 0 / 'new'；retentionScalar 非法记 null）
function r28NormalizeFsrs(fsrs) {
  const f = (fsrs && typeof fsrs === 'object' && !Array.isArray(fsrs)) ? fsrs : {};
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return {
    stability: num(f.stability),
    difficulty: num(f.difficulty),
    reps: Math.max(0, Math.floor(num(f.reps))),
    lapses: Math.max(0, Math.floor(num(f.lapses))),
    state: r28StateOrdinal(f.state) >= 0 ? f.state : 'new',
    lastReview: num(f.lastReview),
    retentionScalar: Number.isFinite(Number(f.retentionScalar)) ? Number(f.retentionScalar) : null,
  };
}

/**
 * 跨端 FSRS 六字段向量与复习日志无损合并器（纯函数，v1.7.8 冻结协议 §2.6 Track C 契约2）。
 * 解决多设备离线复习同一词卡后的合并：reviewLogs 按 reviewId 或 `${rating}@${reviewedAt}`
 * 幂等去重（local 全保序，remote 仅追加未见键），按 reviewedAt 升序时序重演；
 * FSRS 六核心字段（stability/difficulty/reps/lapses/state/lastReview）取因果优：
 * reps/lapses 取 max，lastReview 取最新，stability/difficulty/state/retentionScalar
 * 采纳最新 lastReview 侧（时间戳平局取状态因果序更高侧；双侧均无效时 local 兜底）。
 * 入参形态：`{ fsrs?:Object, reviewLogs?:Array }`（多余字段忽略；任一侧合法即 ok:true）。
 * @param {{fsrs?:Object, reviewLogs?:Array}} [localCard={}]
 * @param {{fsrs?:Object, reviewLogs?:Array}} [remoteCard={}]
 * @param {{nowMs?:number, concurrentWindowMs?:number}} [options={}]
 * @returns {{ok:boolean, mergedFsrs:Object, mergedReviewLogs:Array, dedupedLogCount:number,
 *            addedFromRemoteCount:number, resolutionStrategy:string, hadConcurrentReviews:boolean,
 *            reconciledAt:number}} 冻结 8 键
 */
export function reconcileFsrsCardAndReviewLogs(localCard = {}, remoteCard = {}, options = {}) {
  const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
  const nowMs = Number.isFinite(Number(opts.nowMs)) && Number(opts.nowMs) > 0 ? Number(opts.nowMs) : Date.now();
  const concurrentWindowMs = Number.isFinite(Number(opts.concurrentWindowMs)) && Number(opts.concurrentWindowMs) > 0
    ? Number(opts.concurrentWindowMs) : 30000;
  const isCard = (c) => c != null && typeof c === 'object' && !Array.isArray(c);
  const hasLocal = isCard(localCard) && (localCard.fsrs != null || Array.isArray(localCard.reviewLogs));
  const hasRemote = isCard(remoteCard) && (remoteCard.fsrs != null || Array.isArray(remoteCard.reviewLogs));
  const local = hasLocal ? localCard : {};
  const remote = hasRemote ? remoteCard : {};
  const localFsrs = r28NormalizeFsrs(local.fsrs);
  const remoteFsrs = r28NormalizeFsrs(remote.fsrs);
  const localLogs = Array.isArray(local.reviewLogs) ? local.reviewLogs.filter((e) => e && typeof e === 'object') : [];
  const remoteLogs = Array.isArray(remote.reviewLogs) ? remote.reviewLogs.filter((e) => e && typeof e === 'object') : [];

  // 幂等合并：local 全保序 + remote 仅追加未见键（重复键计入 dedupedLogCount）
  const seen = new Set(localLogs.map(r28LogKey));
  const merged = localLogs.slice();
  let addedFromRemoteCount = 0;
  let dedupedLogCount = 0;
  for (const e of remoteLogs) {
    const k = r28LogKey(e);
    if (k && seen.has(k)) { dedupedLogCount += 1; continue; }
    if (k) seen.add(k);
    merged.push(e);
    addedFromRemoteCount += 1;
  }
  // 时序重演：按 reviewedAt 升序稳定排序（同刻保持原相对序）
  const withIdx = merged.map((e, i) => ({ e, i }));
  withIdx.sort((a, b) => {
    const ta = Number(a.e.reviewedAt) || 0;
    const tb = Number(b.e.reviewedAt) || 0;
    return ta !== tb ? ta - tb : a.i - b.i;
  });
  const mergedReviewLogs = withIdx.map((x) => x.e);

  // 六字段因果重演：双侧最新 lastReview 侧为主（时间戳平局取状态因果序更高侧）
  const remoteWins = remoteFsrs.lastReview > localFsrs.lastReview ||
    (remoteFsrs.lastReview === localFsrs.lastReview &&
      r28StateOrdinal(remoteFsrs.state) > r28StateOrdinal(localFsrs.state));
  const dominant = remoteWins ? remoteFsrs : localFsrs;
  const mergedFsrs = {
    stability: dominant.stability,
    difficulty: dominant.difficulty,
    reps: Math.max(localFsrs.reps, remoteFsrs.reps),
    lapses: Math.max(localFsrs.lapses, remoteFsrs.lapses),
    state: dominant.state,
    lastReview: Math.max(localFsrs.lastReview, remoteFsrs.lastReview),
    retentionScalar: dominant.retentionScalar != null ? dominant.retentionScalar
      : (remoteWins ? localFsrs.retentionScalar : remoteFsrs.retentionScalar),
  };

  // 并发复习判定：双侧均有日志且两侧最新 reviewedAt 间隔 <= concurrentWindowMs（默认 30s 同 R27 冲突窗）
  const localLast = localLogs.length ? Math.max.apply(null, localLogs.map((e) => Number(e.reviewedAt) || 0)) : null;
  const remoteLast = remoteLogs.length ? Math.max.apply(null, remoteLogs.map((e) => Number(e.reviewedAt) || 0)) : null;
  const hadConcurrentReviews = localLast != null && remoteLast != null &&
    Math.abs(localLast - remoteLast) <= concurrentWindowMs;

  // 策略判定（与侧向无关的对称口径）：双侧同源全等 → identical-noop；双侧日志并集相对双侧
  // 均有实质增长 → log-replay-merged；否则按 lastReview 时间优势 → remote-dominates /
  // local-dominates（缺侧回退在场侧，平局 local）
  const fsrsEqual = R28_FSRS_SIX_FIELDS.every((k) => localFsrs[k] === remoteFsrs[k]) &&
    localFsrs.retentionScalar === remoteFsrs.retentionScalar;
  const identicalSets = addedFromRemoteCount === 0 && localLogs.length === remoteLogs.length;
  const unionGrew = merged.length > Math.max(localLogs.length, remoteLogs.length);
  let resolutionStrategy;
  if (!hasLocal && !hasRemote) {
    resolutionStrategy = 'identical-noop';
  } else if (hasLocal && hasRemote && fsrsEqual && identicalSets) {
    resolutionStrategy = 'identical-noop';
  } else if (localLogs.length > 0 && remoteLogs.length > 0 && unionGrew) {
    resolutionStrategy = 'log-replay-merged';
  } else if (!hasRemote) {
    resolutionStrategy = 'local-dominates';
  } else if (!hasLocal) {
    resolutionStrategy = 'remote-dominates';
  } else {
    resolutionStrategy = remoteWins ? 'remote-dominates' : 'local-dominates';
  }
  return {
    ok: hasLocal || hasRemote,
    mergedFsrs,
    mergedReviewLogs,
    dedupedLogCount,
    addedFromRemoteCount,
    resolutionStrategy,
    hadConcurrentReviews,
    reconciledAt: nowMs,
  };
}

// UI 渲染性能经验常数（内部）：单行 DOM 追加估时 / 单分片前缀检索估时 / 长任务阈值
const R28_ROW_RENDER_ESTIMATE_MS = 0.12;
const R28_SHARD_LOOKUP_ESTIMATE_MS = 2.5;
const R28_LONG_TASK_MS = 50;
// perfGrade 四档枚举（冻结）：excellent ≤8ms | good ≤16ms | degraded ≤50ms | critical >50ms
const R28_PERF_GRADES = Object.freeze(['excellent', 'good', 'degraded', 'critical']);

/**
 * UI 渲染批次与分片检索性能预算计算器（纯函数，v1.7.8 冻结协议 §2.6 Track C 契约3）。
 * 为 Options 个性化看板、Sidepanel 待复习队列与 Practice 队列计算确定性分帧渲染切片：
 *   - 每行估时 avgItemRenderMs（非法/缺省回退 R28_ROW_RENDER_ESTIMATE_MS=0.12）；
 *   - 分片开销 shardCount × R28_SHARD_LOOKUP_ESTIMATE_MS=2.5 计入首帧；
 *   - 批次大小 = floor((预算 - 分片开销)/每行估时)，钳制 [10, maxBatchSize(默认 120)]；
 *   - 长任务（> 50ms）告警降级：firstPaint > 50ms 或 longTaskCount >= 3 或 itemCount >= 800
 *     → degradeAnimations:true（关动画保帧率）。
 * @param {{itemCount?:number, shardCount?:number, longTaskCount?:number, avgItemRenderMs?:number,
 *          deviceMemoryMb?:number}} [viewMetrics={}]
 * @param {{frameBudgetMs?:number, maxBatchSize?:number, shardCount?:number}} [options={}]
 * @returns {{ok:boolean, recommendedBatchSize:number, estimatedFirstPaintMs:number,
 *            withinFrameBudget:boolean, virtualWindowRange:{start:number,end:number,total:number},
 *            degradeAnimations:boolean, perfGrade:string}} 冻结 7 键
 */
export function computeUiRenderAndShardPerfBudget(viewMetrics = {}, options = {}) {
  const vm = (viewMetrics && typeof viewMetrics === 'object' && !Array.isArray(viewMetrics)) ? viewMetrics : {};
  const opts = (options && typeof options === 'object' && !Array.isArray(options)) ? options : {};
  const num = (v, dflt) => (Number.isFinite(Number(v)) ? Number(v) : dflt);
  const itemCount = Math.max(0, Math.floor(num(vm.itemCount, 0)));
  const shardCount = Math.max(0, Math.floor(num(vm.shardCount, num(opts.shardCount, 0))));
  const longTaskCount = Math.max(0, Math.floor(num(vm.longTaskCount, 0)));
  const avgItemRenderMs = num(vm.avgItemRenderMs, 0);
  const perItemMs = avgItemRenderMs > 0 ? avgItemRenderMs : R28_ROW_RENDER_ESTIMATE_MS;
  const budgetMs = num(opts.frameBudgetMs, UI_FRAME_BUDGET_MS);
  const shardOverheadMs = round4(shardCount * R28_SHARD_LOOKUP_ESTIMATE_MS);
  const rawBatch = budgetMs > shardOverheadMs ? (budgetMs - shardOverheadMs) / perItemMs : 0;
  const maxBatch = Math.max(1, Math.floor(num(opts.maxBatchSize, 120)));
  const recommendedBatchSize = Math.max(10, Math.min(maxBatch, Math.floor(rawBatch)));
  // 首帧按「本帧实际渲染行数」计（≤ min(itemCount, 批次容量)）：轻载小样本不虚报耗时
  const firstPaintRows = Math.min(itemCount, recommendedBatchSize);
  const estimatedFirstPaintMs = round4(shardOverheadMs + firstPaintRows * perItemMs);
  const withinFrameBudget = estimatedFirstPaintMs <= budgetMs + 1e-9;
  const virtualWindowRange = { start: 0, end: Math.min(itemCount, recommendedBatchSize), total: itemCount };
  const degradeAnimations = estimatedFirstPaintMs > R28_LONG_TASK_MS || longTaskCount >= 3 || itemCount >= 800;
  const perfGrade = estimatedFirstPaintMs <= 8 ? 'excellent'
    : (estimatedFirstPaintMs <= budgetMs ? 'good'
      : (estimatedFirstPaintMs <= R28_LONG_TASK_MS ? 'degraded' : 'critical'));
  void R28_PERF_GRADES; // 枚举常量在场守卫（档位判定与冻结序一致）
  return {
    ok: true,
    recommendedBatchSize,
    estimatedFirstPaintMs,
    withinFrameBudget,
    virtualWindowRange,
    degradeAnimations,
    perfGrade,
  };
}

// ===== v1.7.3（Round23 分工C）从句树矢量 SVG 导出 + PDF/ePub 阅读舱错题联动内核 =====
// 冻结协议 §2.3 Track C：computeSyntaxTreeSvgDimensions（冻结 3 键）/
// exportSyntaxTreeSvgMarkup（冻结 4 键，XML 实体转义 + 暗/亮双主题）/
// toggleMistakeLogEntry（冻结 3 键，纯函数不修改入参 entries）。

// SVG 卡片布局常量：节点盒宽/高、按深度缩进（与侧栏 .clause-tree-depth-N 视觉口径对齐）
const SYNTAX_SVG_NODE_W = 220;
const SYNTAX_SVG_NODE_H = 52;
const SYNTAX_SVG_ROLE_COLOR_LIGHT = {
  '主句核心': '#2563eb', '原因从句': '#b45309', '条件从句': '#0f766e',
  '让步从句': '#9d174d', '转折从句': '#7c2d12', '并列/中顿': '#4d7c0f', '修饰从句': '#6d28d9',
};
const SYNTAX_SVG_ROLE_COLOR_DARK = {
  '主句核心': '#60a5fa', '原因从句': '#fbbf24', '条件从句': '#34d399',
  '让步从句': '#f472b6', '转折从句': '#fb923c', '并列/中顿': '#a3e635', '修饰从句': '#c084fc',
};

// XML 实体转义（冻结契约：&, <, >, " 四实体；& 必须最先替换防二次转义）
function syntaxSvgEscapeText(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 从句树输入归一：支持 buildSentenceClauseTree 返回结构（{root}）、裸树节点（含 children）
// 与节点数组三种形态，产出扁平渲染列表 [{ text, role, particle, depth }]；非法输入安全兜底
//（无文本且无子节点的空壳伪节点一律跳过，{root:null} / {} / 空数组 → 0 节点）
function syntaxSvgCollectNodes(treeData) {
  const flat = [];
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object') return;
    const kids = Array.isArray(node.children) ? node.children.filter((k) => k && typeof k === 'object') : [];
    const text = String(node.text == null ? '' : node.text);
    if (!text && !kids.length) return; // 空壳伪节点（{}/空文本无子）不计入
    const d = Math.max(0, Math.min(2, Number(node.depth) || depth || 0));
    flat.push({
      text: text,
      role: String(node.role == null ? '' : node.role),
      particle: String(node.particle == null ? '' : node.particle),
      depth: d,
    });
    for (const k of kids) walk(k, d + 1);
  };
  if (Array.isArray(treeData)) {
    for (const item of treeData) {
      if (item && typeof item === 'object') walk(item, 0);
      else if (item != null && String(item).trim()) flat.push({ text: String(item), role: '', particle: '', depth: 0 });
    }
  } else if (treeData && typeof treeData === 'object') {
    if ('root' in treeData) {
      // {root} 包装形态（buildSentenceClauseTree 输出契约）：root 非对象时按空树兜底
      const root = treeData.root;
      if (root && typeof root === 'object') walk(root, 0);
    } else {
      walk(treeData, 0);
    }
  }
  return flat;
}

// 逐层节点计数（与 SVG 导出共用同一计数口径，保证 nodeCount 双函数一致）
function syntaxSvgCountRows(flatNodes) {
  const perDepth = [];
  for (const n of flatNodes) {
    if (!Array.isArray(perDepth[n.depth])) perDepth[n.depth] = 0;
    perDepth[n.depth] += 1;
  }
  const levels = perDepth.filter((c) => c > 0).length;
  const widest = perDepth.reduce((a, b) => Math.max(a, b || 0), 0);
  return { perDepth, levels, widest };
}

/**
 * 长难句从句树 SVG 卡片尺寸计算（纯函数，v1.7.3 冻结协议 §2.3 Track C 契约1）。
 * @param {object|Array} treeData 从句树（buildSentenceClauseTree 输出 / 裸树节点 / 节点数组）
 * @param {{padding?:number, rowHeight?:number, minWidth?:number}} [options={}]
 * @returns {{width:number, height:number, nodeCount:number}}（width>=320 / height>=120 钳制）
 */
export function computeSyntaxTreeSvgDimensions(treeData, options = {}) {
  const opts = (options && typeof options === 'object') ? options : {};
  const padRaw = Number(opts.padding);
  const pad = Number.isFinite(padRaw) && padRaw >= 0 ? Math.floor(padRaw) : 32;
  const rowRaw = Number(opts.rowHeight);
  const rowH = Number.isFinite(rowRaw) && rowRaw > 0 ? Math.floor(rowRaw) : 64;
  const minRaw = Number(opts.minWidth);
  const minWidth = Number.isFinite(minRaw) && minRaw > 0 ? Math.floor(minRaw) : 320;
  const flat = syntaxSvgCollectNodes(treeData);
  const nodeCount = flat.length;
  if (nodeCount === 0) {
    return { width: Math.max(320, minWidth), height: Math.max(120, pad * 2 + rowH), nodeCount: 0 };
  }
  const { levels, widest } = syntaxSvgCountRows(flat);
  // 宽度：左右 padding + 最宽层逐节点盒宽（220px 盒 + 30px 列距），下限 320 / minWidth
  const width = Math.max(320, minWidth, pad * 2 + widest * (SYNTAX_SVG_NODE_W + 30));
  // 高度：上下 padding + 层数 × 行高（title 行由导出函数内部额外加高，尺寸口径不依赖 title）
  const height = Math.max(120, pad * 2 + levels * rowH + SYNTAX_SVG_NODE_H);
  return { width, height, nodeCount };
}

/**
 * 长难句从句树自包含纯矢量 SVG 导出（纯函数，v1.7.3 冻结协议 §2.3 Track C 契约2）。
 * svgMarkup 以 `<svg ` 开头、`</svg>` 结尾，含 xmlns 与显式 viewBox；全部文本经
 * syntaxSvgEscapeText XML 实体转义（&, <, >, "）；darkTheme 切换暗/亮双主题配色。
 * @param {object|Array} treeData 从句树结构或节点数组
 * @param {{title?:string, darkTheme?:boolean}} [options={}]
 * @returns {{ok:boolean, fileName:string, nodeCount:number, svgMarkup:string}}
 */
export function exportSyntaxTreeSvgMarkup(treeData, options = {}) {
  const opts = (options && typeof options === 'object') ? options : {};
  const dark = opts.darkTheme === true;
  const flat = syntaxSvgCollectNodes(treeData);
  const nodeCount = flat.length;
  const fileName = '从句树语法卡片.svg';
  if (nodeCount === 0) {
    return { ok: false, fileName: '', nodeCount: 0, svgMarkup: '' };
  }
  const dim = computeSyntaxTreeSvgDimensions(treeData, {});
  const pad = 32;
  const rowH = 64;
  // title 行：提供 title 时顶部预留 34px 标题带
  const title = String(opts.title == null ? '' : opts.title).trim();
  const titleBand = title ? 34 : 0;
  const bg = dark ? '#0f172a' : '#f8fafc';
  const fg = dark ? '#e2e8f0' : '#1e293b';
  const subFg = dark ? '#94a3b8' : '#64748b';
  const boxFill = dark ? '#1e293b' : '#ffffff';
  const boxStroke = dark ? '#334155' : '#cbd5e1';
  const palette = dark ? SYNTAX_SVG_ROLE_COLOR_DARK : SYNTAX_SVG_ROLE_COLOR_LIGHT;
  const parts = [];
  parts.push(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dim.width + ' ' + (dim.height + titleBand) +
    '" width="' + dim.width + '" height="' + (dim.height + titleBand) + '" role="img" aria-label="从句树语法卡片">'
  );
  parts.push('<rect x="0" y="0" width="' + dim.width + '" height="' + (dim.height + titleBand) +
    '" fill="' + bg + '" rx="12"/>');
  if (title) {
    parts.push('<text x="' + pad + '" y="' + (pad + 8) + '" font-family="sans-serif" font-size="15" font-weight="700" fill="' + fg + '">' +
      syntaxSvgEscapeText(title.length > 40 ? title.slice(0, 39) + '…' : title) + '</text>');
  }
  // 逐节点绘制：按 depth 行布局（同一层多节点横向并排），盒内三行（role 徽标 / 粒子 + 文本）
  const perRowCount = [];
  for (const n of flat) {
    const rowIdx = perRowCount[n.depth] || 0;
    perRowCount[n.depth] = rowIdx + 1;
    const x = pad + n.depth * 24 + rowIdx * (SYNTAX_SVG_NODE_W + 30);
    const y = pad + titleBand + n.depth * rowH;
    const roleColor = palette[n.role] || (dark ? '#818cf8' : '#6b7280');
    parts.push('<rect x="' + x + '" y="' + y + '" width="' + SYNTAX_SVG_NODE_W + '" height="' + SYNTAX_SVG_NODE_H +
      '" rx="10" fill="' + boxFill + '" stroke="' + boxStroke + '"/>');
    parts.push('<rect x="' + (x + 8) + '" y="' + (y + 7) + '" width="' + Math.max(24, 12 * Math.max(1, (n.role || '从句').length)) +
      '" height="16" rx="8" fill="' + roleColor + '"/>');
    parts.push('<text x="' + (x + 14) + '" y="' + (y + 19) + '" font-family="sans-serif" font-size="11" font-weight="700" fill="#ffffff">' +
      syntaxSvgEscapeText(n.role || '从句') + '</text>');
    const shown = n.text.length > 14 ? n.text.slice(0, 13) + '…' : n.text;
    const meta = n.particle ? syntaxSvgEscapeText(n.particle) + ' · ' : '';
    parts.push('<text x="' + (x + 10) + '" y="' + (y + 40) + '" font-family="sans-serif" font-size="12" fill="' + fg + '">' +
      meta + syntaxSvgEscapeText(shown) + '</text>');
    if (n.text.length > 14) {
      parts.push('<title>' + syntaxSvgEscapeText(n.text) + '</title>');
    }
  }
  // 尾注：节点规模说明（sub 色）
  parts.push('<text x="' + pad + '" y="' + (pad + titleBand + flat.reduce((mx, n) => Math.max(mx, n.depth), 0) * rowH + SYNTAX_SVG_NODE_H + 16) +
    '" font-family="sans-serif" font-size="10" fill="' + subFg + '">日语划词翻译 v1.7.3 · 从句树 ' + nodeCount + ' 节点 · 自包含矢量语法卡片</text>');
  parts.push('</svg>');
  const svgMarkup = parts.join('');
  return { ok: true, fileName: fileName, nodeCount: nodeCount, svgMarkup: svgMarkup };
}

/**
 * 阅读舱错题一键加入/移出（纯函数，v1.7.3 冻结协议 §2.3 Track C 契约3）。
 * 默认语义（无 forceAction）：词已在本 → 移出（removed）；不在本 → 加入（added）。
 * forceAction === 'add' 时已在本 → noop；forceAction === 'remove' 时不在本 → noop。
 * 纯函数：不修改入参 entries；新增条目走 normalizeMistakeEntry 8 字段契约（wrongCount=1、
 * lastWrongAt=options.now）；输出 entries 按 lastWrongAt 降序重排并钳制
 * MAX_MISTAKE_LOG_ENTRIES 上限（与 collectPracticeMistakeEntries 存储口径一致）。
 * @param {Array<object>} entries 现有 jpPracticeMistakeLog
 * @param {{word:string, reading?:string, meaning?:string}} targetWordEntry 目标词条
 * @param {{now?:number, forceAction?:'add'|'remove'}} [options={}]
 * @returns {{action:'added'|'removed'|'noop', inMistakeLog:boolean, entries:Array<object>}}
 */
export function toggleMistakeLogEntry(entries, targetWordEntry, options = {}) {
  const opts = (options && typeof options === 'object') ? options : {};
  const base = Array.isArray(entries) ? entries : [];
  const tgt = (targetWordEntry && typeof targetWordEntry === 'object') ? targetWordEntry : null;
  const key = mistakeLogKey(tgt && tgt.word);
  const nowRaw = Number(opts.now);
  const now = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
  const next = base.slice(); // 纯函数：浅克隆防入参污染
  if (!key) {
    return { action: 'noop', inMistakeLog: false, entries: next };
  }
  const idx = next.findIndex((e) => e && typeof e === 'object' && mistakeLogKey(e.word) === key);
  const present = idx >= 0;
  const force = opts.forceAction === 'add' ? 'add' : opts.forceAction === 'remove' ? 'remove' : '';
  const want = force || (present ? 'remove' : 'add');
  let action = 'noop';
  if (want === 'add' && !present) {
    next.push(normalizeMistakeEntry({
      word: key,
      reading: tgt.reading,
      meaning: tgt.meaning,
      wrongCount: 1,
      lastWrongAt: now,
    }));
    action = 'added';
  } else if (want === 'remove' && present) {
    next.splice(idx, 1);
    action = 'removed';
  }
  const inLog = next.some((e) => e && typeof e === 'object' && mistakeLogKey(e.word) === key);
  const sorted = next
    .slice()
    .sort((a, b) => (Number(b && b.lastWrongAt) || 0) - (Number(a && a.lastWrongAt) || 0))
    .slice(0, MAX_MISTAKE_LOG_ENTRIES);
  return { action: action, inMistakeLog: inLog, entries: sorted };
}

// ===== v1.7.4（Round24 分工C）划词气泡 FSRS 直透徽章 + 1-4 快速复习内核 =====
// 冻结协议 §2.4 Track C 契约1/2：查词气泡顶部直透 FSRS 4.5 瞬时可提取性 R 与到期状态徽章，
// 气泡内 1~4 评分（Again/Hard/Good/Easy）完成快速复习。纯函数零突变、零 chrome API 依赖，
// 与 SW fsrsNext（src/background/service-worker.js FSRS_W 权重表）同向量对拍：
//   R = (1 + (19/81) * elapsedDays / S) ^ -0.5（目标保持率 0.9 → interval ≈ S 天）。

// FSRS-4.5 权重表（v1.3.5 冻结 17 维，与 SW FSRS_W 逐项一致，双端同向量防漂移）
const BUBBLE_FSRS_W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031,
  1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];

// 词条 FSRS 字段多形态读取（优先级与 Track A export.js 权威实现同向）：fsrs 子对象契约键 →
// 同名直读（契约名 stability/difficulty/reps/nextReviewAt）→ SW 实际存储名（s/d/reviews/dueAt）兜底，
// 三形态数据源统一进同一公式。
function bubbleFsrsFieldOf(entry, contractKey, legacyKey) {
  if (!entry || typeof entry !== 'object') return undefined;
  const f = (entry.fsrs && typeof entry.fsrs === 'object') ? entry.fsrs[contractKey] : undefined;
  if (f != null) return f;
  if (entry[contractKey] != null) return entry[contractKey];
  return legacyKey ? entry[legacyKey] : undefined;
}

/**
 * 划词气泡 FSRS 状态徽章（纯函数，v1.7.4 冻结协议 §2.4 Track C 契约1）。
 * 未入库且无错题 → tracked:false + badgeTone:'none'；在库时按 FSRS 4.5 计算瞬时可提取性
 * R（缺失 lastReviewAt 视作新/到期条目 R=0，与 Track A buildUnifiedFsrsReviewQueue 同口径），
 * retentionPct = Math.round(R * 100)；badgeTone 优先级：到期 'due' > 衰减 'risk'（R<0.9）
 * > 正常 'fresh'。vocabEntry 优先，缺席时回退错题条目（lastWrongAt 视作末次复习时点）。
 * @param {string} word 词头（traceability 保留入参，徽章状态由条目数据决定）
 * @param {Object|null} vocabEntry 生词本词条（s/d/dueAt/lastReviewAt 或契约名/ fsrs 子对象）
 * @param {Object|null} mistakeEntry 错题本条目（8 字段契约，可选 stability/lastWrongAt）
 * @param {number} [nowMs=Date.now()] 当前时点毫秒
 * @returns {{tracked:boolean, retrievability:number, retentionPct:number, dueDays:number,
 *            statusLabel:string, badgeTone:'fresh'|'due'|'risk'|'none'}}
 *          冻结 6 键；dueDays = ceil((到期时点 - now) / 天)，到期/过期 ≤ 0，未设到期为 0。
 */
export function computeBubbleFsrsBadge(word, vocabEntry, mistakeEntry, nowMs) {
  const nowRaw = Number(nowMs);
  const now = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
  const hasVocab = !!(vocabEntry && typeof vocabEntry === 'object' && !Array.isArray(vocabEntry));
  const hasMistake = !!(mistakeEntry && typeof mistakeEntry === 'object' && !Array.isArray(mistakeEntry));
  if (!hasVocab && !hasMistake) {
    return { tracked: false, retrievability: 0, retentionPct: 0, dueDays: 0, statusLabel: '', badgeTone: 'none' };
  }
  const src = hasVocab ? vocabEntry : mistakeEntry;
  const lastReviewRaw = bubbleFsrsFieldOf(src, 'lastReviewAt', null);
  const lastReviewMs = (!hasVocab && (lastReviewRaw == null || !(Number(lastReviewRaw) > 0)) &&
    mistakeEntry && typeof mistakeEntry === 'object') ? mistakeEntry.lastWrongAt : lastReviewRaw;
  const lrNum = Number(lastReviewMs);
  const sNum = Number(bubbleFsrsFieldOf(src, 'stability', 's'));
  let R = 0; // 缺失复习时点 → 新/到期条目（与 Track A 口径一致：R = 0）
  if (Number.isFinite(lrNum) && lrNum > 0) {
    const S = Math.max(0.1, Number.isFinite(sNum) && sNum > 0 ? sNum : 1);
    const tDays = Math.max(0, (now - lrNum) / DAY_MS);
    R = Math.pow(1 + FSRS_FACTOR * (tDays / S), -0.5);
  }
  const dueMsRaw = Number(bubbleFsrsFieldOf(src, 'nextReviewAt', 'dueAt'));
  const dueMs = Number.isFinite(dueMsRaw) && dueMsRaw > 0 ? dueMsRaw : null;
  const dueDays = dueMs == null ? 0 : Math.ceil((dueMs - now) / DAY_MS);
  const isDue = dueMs == null || dueMs <= now;
  const retentionPct = Math.round(R * 100);
  const badgeTone = isDue ? 'due' : (R < 0.9 ? 'risk' : 'fresh');
  const statusLabel = badgeTone === 'due'
    ? '熟练度 ' + retentionPct + '% · 待复习'
    : '熟练度 ' + retentionPct + '% · ' + dueDays + '天后复习' + (badgeTone === 'risk' ? '（衰减）' : '');
  return { tracked: true, retrievability: R, retentionPct: retentionPct, dueDays: dueDays, statusLabel: statusLabel, badgeTone: badgeTone };
}

/**
 * 气泡内 1-4 快速复习 FSRS 调度（纯函数，v1.7.4 冻结协议 §2.4 Track C 契约2）。
 * rating 严格校验 1|2|3|4（Again/Hard/Good/Easy，非法/浮点/字符串一律原样浅拷贝返回）；
 * 当前状态多形态别名兜底（契约名 → s/d）→ 缺失时按旧五阶 legacy 估初值（与 SW
 * fsrsInitFromLegacy 同向量）；按 FSRS-4.5 更新 stability/difficulty/reps/lapses/
 * lastReviewAt/nextReviewAt，并同向量镜像 SW 存储字段 s/d/dueAt/reviews（内容层经
 * UPDATE_VOCAB patch.fsrs 直通分桶）。纯函数：不修改入参 entry。
 * @param {Object|null} entry 现有词条（生词本或错题条目形态均可）
 * @param {number} rating 1=Again 2=Hard 3=Good 4=Easy
 * @param {number} [nowMs=Date.now()] 本次复习时点毫秒
 * @returns {Object} 更新后的新条目副本（零突变）
 */
export function applyBubbleFsrsQuickReview(entry, rating, nowMs) {
  const nowRaw = Number(nowMs);
  const now = Number.isFinite(nowRaw) && nowRaw > 0 ? nowRaw : Date.now();
  const base = (entry && typeof entry === 'object' && !Array.isArray(entry)) ? entry : {};
  if (!(typeof rating === 'number' && Number.isInteger(rating) && rating >= 1 && rating <= 4)) {
    return Object.assign({}, base); // 非法评分：原样浅拷贝，不崩溃零突变
  }
  let s = Number(bubbleFsrsFieldOf(base, 'stability', 's'));
  let d = Number(bubbleFsrsFieldOf(base, 'difficulty', 'd'));
  if (!Number.isFinite(s) || s <= 0 || !Number.isFinite(d) || d <= 0) {
    // 旧数据迁移：按旧五阶(1/2/4/7/15天)估初始稳定度，遗忘次数抬高难度（与 SW 同向量）
    const stage = Math.min(Math.max(Math.floor(Number(base.stage) || 0), 0), 5);
    const legacyBase = [0.6, 1, 2, 4, 8, 15][stage];
    s = legacyBase * (stage > 4 ? Math.pow(1.5, stage - 4) : 1);
    d = Math.min(10, Math.max(1, 5 + (Number(base.lapses) || 0) * 0.6));
  }
  const lr = Number(bubbleFsrsFieldOf(base, 'lastReviewAt', null));
  const tDays = (Number.isFinite(lr) && lr > 0) ? Math.max(0, (now - lr) / DAY_MS) : 0;
  const R = Math.pow(1 + FSRS_FACTOR * (tDays / Math.max(s, 0.1)), -0.5);
  const w = BUBBLE_FSRS_W;
  let s1;
  if (rating === 1) { // 忘了：稳定度塌缩（与 SW fsrsNext 同式）
    s1 = w[11] * Math.pow(d, -w[12]) * (Math.pow(s + 1, w[13]) - 1) * Math.exp(w[14] * (1 - R));
  } else {
    const inc = Math.exp(w[8]) * (11 - d) * Math.pow(s, -w[9]) *
      (Math.exp(w[10] * (1 - R)) - 1) *
      (rating === 2 ? w[15] : 1) * (rating === 4 ? w[16] : 1);
    s1 = s * (1 + inc);
  }
  const d0 = w[4] - Math.exp(w[5] * (rating - 1)) + 1;
  let d1 = w[6] * d0 + (1 - w[6]) * (d - w[7] * (rating - 3));
  s1 = Math.min(Math.max(s1, 0.3), 3650);
  d1 = Math.min(Math.max(d1, 1), 10);
  // 目标保持率 0.9 的时间隔 ≈ 稳定度（天）（与 SW fsrsNext 同式）
  const intervalDays = Math.min(Math.max(Math.round(s1 * (Math.pow(0.9, 1 / -0.5) - 1) / FSRS_FACTOR), 1), 365);
  const reps = (Number(bubbleFsrsFieldOf(base, 'reps', 'reviews')) || 0) + 1;
  const lapses = (Number(bubbleFsrsFieldOf(base, 'lapses', 'lapses')) || 0) + (rating === 1 ? 1 : 0);
  const nextMs = now + intervalDays * DAY_MS;
  const patch = {
    stability: s1, difficulty: d1, reps: reps, lapses: lapses,
    lastReviewAt: now, nextReviewAt: nextMs,
    // SW 实际存储字段同向量镜像（UPDATE_VOCAB patch.fsrs.{s,d} 与分桶直读双兼容）
    s: s1, d: d1, dueAt: nextMs, reviews: reps,
  };
  const out = Object.assign({}, base, patch);
  if (base.fsrs && typeof base.fsrs === 'object' && !Array.isArray(base.fsrs)) {
    out.fsrs = Object.assign({}, base.fsrs, patch); // fsrs 子对象形态数据源同步推进
  }
  return out;
}

// —— globalThis / CJS 双兼容挂载（Zero-Build 冻结协议：浏览器 globalThis + Node ESM/CJS）——
// 契约3 四函数全量挂载；dissect/analyze 两大既有纯函数一并挂载（消费端免 ESM import 直调）
const __JP_STUDY_UTILS__ = {
  CORE_GRAMMAR_CHUNKS,
  mergeGrammarChunks,
  analyzeArticleGrammarBreakdown,
  computeWaveformEnvelope,
  compareShadowingWaveforms,
  dissectJapaneseSentence,
  analyzeArticleDifficulty,
  // v1.7.0 分工C：文章透视批量入库候选词预筛（冻结协议 §4.3(2)3，供侧栏一键批量入库直调）
  selectRadarBatchSaveCandidates,
  // v1.6.8 分工C：AudioWorklet 采样源码/采集工厂/掌握率统计/长难句从句树（冻结协议 §2.3）
  buildShadowingWorkletProcessorSource,
  createShadowingAudioCapture,
  computeShadowingMasteryStats,
  buildSentenceClauseTree,
  // v1.6.9 分工C：统一从句边界扫描内核（冻结协议 §2.3 契约7，dissect/从句树共用）
  scanProtectedClauseBoundaries,
  // v1.7.1 分工C：错题本内核 + 交付文档零占位符门禁（冻结协议 §2.4/§2.6，practice 端同向量对拍）
  MAX_MISTAKE_LOG_ENTRIES,
  collectPracticeMistakeEntries,
  buildMistakeReviewQueue,
  DELIVERY_DOC_FORBIDDEN_PLACEHOLDERS,
  validateDeliveryDocZeroPlaceholders,
  // v1.7.2 分工C：错题本 FSRS 遗忘率加权排程 + Anki/CSV 导出内核（冻结协议 §2.1/§2.4）
  MISTAKE_FSRS_DEFAULT_RETENTION_WEIGHT,
  MISTAKE_EXPORT_COLUMNS,
  computeMistakePriorityScore,
  exportMistakeLogPayload,
  // v1.7.3 分工C：从句树矢量 SVG 导出 + 阅读舱错题联动 + 交付文档 Round23 快照核验
  //（冻结协议 §2.3 Track C：三纯函数同向量挂载，供 PDF/ePub viewer 与侧栏免 ESM import 直调）
  computeSyntaxTreeSvgDimensions,
  exportSyntaxTreeSvgMarkup,
  toggleMistakeLogEntry,
  // v1.7.4 分工C：划词气泡 FSRS 直透徽章 + 1-4 快速复习内核（冻结协议 §2.4 Track C）
  //（content.js 走 __JP_STUDY_UTILS__ 契约直调 + 本地兜底；viewer/测试免 ESM import 直调）
  computeBubbleFsrsBadge,
  applyBubbleFsrsQuickReview,
  // v1.7.5 分工C：跟读波形轻量评分兜底 + FSRS 档位推荐（冻结协议 §3 跨路解耦契约——与
  // Track B computeShadowingPitchMatch 同 { overallScore, pitchScore, rhythmScore, hitRate }
  // 契约；侧栏第六题型与 PDF/ePub 阅读舱免 ESM import 直调）
  scoreShadowingWaveformSample,
  recommendFsrsRatingFromShadowScore,
  // v1.7.6 分工C：同步冲突展示模型 + 同步遥测聚合（冻结协议 §3.3 Track C 契约1/2——
  // Options 遥测诊断面板 / 冲突解决抽屉与侧栏·Popup 同步感知联动免 ESM import 直调）
  buildSyncConflictViewModel,
  summarizeSyncTelemetryMetrics,
  // v1.7.7 分工C：冲突模型 13 键冻结清单 + 契约自检（OBS-27-5：12→13 键勘误防复发）
  SYNC_CONFLICT_VIEW_MODEL_KEYS,
  verifySyncConflictViewModelKeyContract,
  // v1.7.7 分工C：FSRS 个性化离线拟合 + 留存曲线模型 + 错题/跟读自适应转卡
  //（冻结协议 §2.3(3) Track C 契约1/2/3——Options 个性化看板 / 侧栏留存胶囊 /
  //  练习结算转卡横幅免 ESM import 直调）
  fitPersonalizedFsrsWeights,
  buildFsrsRetentionCurveModel,
  buildAdaptiveFsrsRemediationCards,
  // v1.7.8 分工C：FSRS 自动重拟合触发与漂移守卫 + 跨端六字段/复习日志无损合并 +
  // UI 渲染性能预算（冻结协议 §2.6 Track C 契约1/2/3 + 8 冻结常量——Options 重拟合徽章 /
  // 侧栏合并胶囊 / 练习弱拍提权 / Popup 同步点与 E2E 第 ㉗ 段真机直测免 ESM import 直调）
  FSRS_REFIT_DELTA_LOGS_MIN,
  FSRS_REFIT_MAX_AGE_MS,
  FSRS_MAX_SINGLE_STEP_DRIFT,
  FSRS_BRIER_DRIFT_THRESHOLD,
  FSRS_REFIT_STORAGE_KEY,
  UI_FRAME_BUDGET_MS,
  ROUND28_ZIP_MIN_BYTES,
  ROUND28_TAR_MAX_BYTES,
  evaluateFsrsRefitTriggerAndDrift,
  reconcileFsrsCardAndReviewLogs,
  computeUiRenderAndShardPerfBudget,
};
if (typeof globalThis !== 'undefined') {
  globalThis.__JP_STUDY_UTILS__ = __JP_STUDY_UTILS__;
}
if (typeof module !== 'undefined' && module && module.exports) {
  Object.assign(module.exports, __JP_STUDY_UTILS__);
}

// 热力图周数据：最近 weeks 周（含本周），每周 7 格（周一为首行由 UI 决定，这里按周分组）
// 返回 [{ key, count, future }]，future=今天之后的日期占位
export function heatmapDays(stats, weeks, tKey) {
  const dayMs = 24 * 3600 * 1000;
  const today = new Date(tKey + 'T12:00:00').getTime();
  const out = [];
  const total = weeks * 7;
  // 回退到本周周一，再回退 (weeks-1) 周
  const wd = new Date(today).getDay(); // 0=周日
  const mondayOffset = (wd + 6) % 7;
  const start = today - mondayOffset * dayMs - (weeks - 1) * 7 * dayMs;
  for (let i = 0; i < total; i++) {
    const t = start + i * dayMs;
    const d = new Date(t);
    const p = function (n) { return String(n).padStart(2, '0'); };
    const key = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    out.push({ key: key, count: dayActivity(stats, key), future: t > today });
  }
  return out;
}
