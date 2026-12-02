// 单词本专业化 P1 纯函数单测（node test/test-study.mjs）
// 覆盖：莫拉切分、音调核解析与高低模式、今日队列编排/穿插、streak、掌握分布、热力图、R 值
import {
  morae, pitchKernel, pitchPattern, isNewItem, isDueForReview, interleave,
  buildTodayQueue, todayKey, currentStreak, longestStreak, masteryBuckets,
  retrievability, heatmapDays, statusOf, statusLabel, STATUS_META,
} from '../src/lib/study.js';

let pass = 0;
let fail = 0;
function eq(actual, expected, label) {
  const a = JSON.stringify(actual);
  const b = JSON.stringify(expected);
  if (a === b) { pass++; }
  else { fail++; console.error('✗ ' + label + '\n  期望 ' + b + '\n  实际 ' + a); }
}
function ok(cond, label) {
  if (cond) pass++;
  else { fail++; console.error('✗ ' + label); }
}

// —— 莫拉（小假名/促音/长音并入前一莫拉，与气泡 MORA_TAIL 行为一致）——
eq(morae('でんしゃ'), ['で', 'ん', 'しゃ'], 'morae でんしゃ=3 莫拉');
eq(morae('きょう'), ['きょ', 'う'], 'morae 拗音并入');
eq(morae('がっこう'), ['がっ', 'こ', 'う'], 'morae 促音/长音并入');
eq(morae(''), [], 'morae 空');
eq(morae('アイスクリーム'), ['ア', 'イ', 'ス', 'ク', 'リー', 'ム'], 'morae 片假名长音');

// —— 音调核 ——
eq(pitchKernel('平板'), 0, 'pitchKernel 平板');
eq(pitchKernel('頭高'), 1, 'pitchKernel 頭高');
eq(pitchKernel('中高3'), 3, 'pitchKernel 中高3');
eq(pitchKernel('尾高2/中高0'), 2, 'pitchKernel 多解取首');
eq(pitchKernel('不明'), null, 'pitchKernel 解析失败');
eq(pitchPattern('でんしゃ', '平板'), [false, true, true], 'pitch 平板=低高高');
eq(pitchPattern('でんしゃ', '頭高'), [true, false, false], 'pitch 頭高=高低低');
eq(pitchPattern('きょう', '中高1'), [true, false], 'pitch 中高1=高低');
eq(pitchPattern('あ', '中高2'), null, 'pitch 核越界');

// —— 队列判定 ——
ok(isNewItem({ reviews: 0, graduated: false, type: 'word' }), 'isNew 未学词');
ok(!isNewItem({ reviews: 0, type: 'sentence' }), 'isNew 整句排除');
ok(!isNewItem({ reviews: 1, graduated: false }), 'isNew 学过不是新词');
ok(!isNewItem({ reviews: 0, graduated: true }), 'isNew 毕业不是新词');
const NOW = Date.now();
ok(isDueForReview({ reviews: 3, graduated: false, dueAt: NOW - 100 }, NOW), 'isDue 到期');
ok(!isDueForReview({ reviews: 3, graduated: false, dueAt: NOW + 100 }, NOW), 'isDue 未到期');
ok(!isDueForReview({ reviews: 3, graduated: true, dueAt: NOW - 100 }, NOW), 'isDue 毕业退出');
ok(!isDueForReview({ reviews: 0, dueAt: NOW - 100 }, NOW), 'isDue 新词不算复习到期');

// —— 穿插 ——
const due4 = [1, 2, 3, 4].map((n) => ({ id: 'd' + n }));
const nw2 = [5, 6].map((n) => ({ id: 'n' + n }));
const mixed = interleave(due4, nw2).map((x) => x.id);
ok(mixed.length === 6, 'interleave 总数不变');
ok(mixed.indexOf('n5') < mixed.indexOf('n6'), 'interleave 新词保序');
ok(mixed[0] === 'd1' && mixed[mixed.length - 1] !== mixed[0], 'interleave 复习先开场');
eq(interleave([], nw2).map((x) => x.id), ['n5', 'n6'], 'interleave 无复习');
eq(interleave(due4, []).map((x) => x.id), ['d1', 'd2', 'd3', 'd4'], 'interleave 无新词');

// —— 今日队列（c.dueAt 用远未来值；epoch 早期时间戳会全部视为到期）——
const V = [
  { id: 'a', word: '到期最早', reviews: 2, dueAt: 100, graduated: false, type: 'word' },
  { id: 'b', word: '到期晚', reviews: 2, dueAt: 900, graduated: false, type: 'word' },
  { id: 'c', word: '未到期', reviews: 2, dueAt: NOW + 1e9, graduated: false, type: 'word' },
  { id: 'd', word: '未学新词1', reviews: 0, createdAt: 50, type: 'word' },
  { id: 'e', word: '未学新词2', reviews: 0, createdAt: 10, type: 'word' },
  { id: 'f', word: '整句', reviews: 0, type: 'sentence' },
  { id: 'g', word: '毕业词', reviews: 9, graduated: true, dueAt: 1, type: 'word' },
];
const q1 = buildTodayQueue(V, { dailyNew: 10, dailyRevMax: 0, doneNew: 0, now: NOW });
ok(q1.dueCount === 2 && q1.dueInQueue === 2, 'queue 到期 2 个');
ok(q1.newInQueue === 2, 'queue 新词配额 2（createdAt 升序取）');
eq(q1.queue.filter((x) => x.id === 'e' || x.id === 'd').length, 2, 'queue 含未学词');
ok(!q1.queue.some((x) => x.id === 'c'), 'queue 排除未到期');
ok(!q1.queue.some((x) => x.id === 'f'), 'queue 排除整句');
ok(!q1.queue.some((x) => x.id === 'g'), 'queue 排除毕业词');
const firstNew = q1.queue.find((x) => x.reviews === 0);
ok(firstNew && firstNew.id === 'e', 'queue 新词按 createdAt 升序（e 先于 d）');
const q2 = buildTodayQueue(V, { dailyNew: 10, doneNew: 9, now: NOW });
ok(q2.newInQueue === 1, 'queue doneNew 扣减配额');
const q3 = buildTodayQueue(V, { dailyNew: 0, now: NOW });
ok(q3.newInQueue === 0, 'queue dailyNew=0 无新词');
const q4 = buildTodayQueue(V, { dailyNew: 0, dailyRevMax: 1, now: NOW });
ok(q4.dueInQueue === 1 && q4.dueCount === 2, 'queue 复习上限截断');

// —— 统计 ——
eq(todayKey(new Date('2026-10-26T23:30:00').getTime()), '2026-10-26', 'todayKey 本地日期');
eq(todayKey(new Date('2026-01-05T00:01:00').getTime()), '2026-01-05', 'todayKey 补零');
const ST = {
  '2026-10-26': { new: 3, rev: 7 },
  '2026-10-25': { new: 1 },
  '2026-10-23': { rev: 2 },
  '2026-10-22': {},
  '2026-10-20': { new: 2, rev: 2 },
};
eq(currentStreak(ST, '2026-10-26'), 2, 'streak 今天已学 26→25 连续（24 断）=2');
eq(currentStreak(ST, '2026-10-27'), 2, 'streak 27 日视角（26 起算）=2');
eq(longestStreak(ST), 2, 'longest=2');
const ST2 = { '2026-10-26': { new: 1 }, '2026-10-24': { new: 1 }, '2026-10-23': { new: 1 } };
eq(currentStreak(ST2, '2026-10-26'), 1, 'streak 昨天 25 缺=1');
eq(longestStreak(ST2), 2, 'longest 24-23=2');

// —— 掌握分布 ——
eq(masteryBuckets([
  { type: 'word', reviews: 0 },
  { type: 'word', reviews: 2, s: 3 },
  { type: 'word', reviews: 5, s: 15 },
  { type: 'word', graduated: true, s: 30 },
  { type: 'sentence', reviews: 0 },
]), { fresh: 1, learning: 1, near: 1, done: 1 }, 'mastery 四桶');

// —— R 值（S≈R 降到 0.9 的天数：t=S 时 R≈0.9）——
const R10 = retrievability({ s: 10, lastReviewAt: NOW - 10 * 24 * 3600 * 1000 }, NOW);
ok(R10 > 0.85 && R10 < 0.95, 'R(S=10, t=10天)≈0.9 区间，实际 ' + R10);
const R1 = retrievability({ s: 10, lastReviewAt: NOW - 24 * 3600 * 1000 }, NOW);
ok(R1 > 0.95, 'R(S=10, t=1天) 高保持，实际 ' + R1);
ok(retrievability({ s: 10 }) === null, 'R 无记录=null');
ok(retrievability(null) === null, 'R null 输入');

// —— 统一状态机（1.4.2）：未学/学习中/待复习/已掌握 ——
eq(statusOf({ reviews: 0, graduated: false }, NOW), 'fresh', 'status 未学（reviews=0，即使 dueAt 已到也不算待复习）');
eq(statusOf({ reviews: 0, dueAt: NOW - 100 }, NOW), 'fresh', 'status 未学词不因 dueAt 过期而虚报待复习');
eq(statusOf({ reviews: 3, graduated: false, dueAt: NOW - 100 }, NOW), 'due', 'status 待复习（学过且到期）');
eq(statusOf({ reviews: 3, graduated: false, dueAt: NOW + 1e9 }, NOW), 'learning', 'status 学习中（学过未到期）');
eq(statusOf({ reviews: 3, graduated: true, dueAt: NOW - 100 }, NOW), 'mastered', 'status 已掌握（毕业优先于到期）');
eq(statusOf({ graduated: true, stage: 0 }, NOW), 'mastered', 'status 毕业不看旧 stage 字段');
eq(statusOf({ reviews: 5, graduated: false, stage: 4, dueAt: NOW + 1e9 }, NOW), 'learning', 'status 旧 stage>=3 不再判已掌握');
eq(statusOf(null), 'fresh', 'status null 输入');
eq(statusLabel({ reviews: 0 }), '未学', 'statusLabel 未学');
eq(Object.keys(STATUS_META).join(','), 'fresh,learning,due,mastered', 'STATUS_META 四态齐');

// —— newFirst 词书优先新词（1.4.5 任务Y，1.4.7 补测）——
const VD = [
  { id: 'd1', word: '到期', reviews: 2, dueAt: 100, graduated: false, type: 'word' },
  { id: 'n1', word: '生词本旧词', reviews: 0, createdAt: 10, type: 'word' },
  { id: 'n2', word: '词书词A', reviews: 0, createdAt: 500, type: 'word' }, // 收藏更晚，但 newFirst 优先
  { id: 'n3', word: '词书词B', reviews: 0, createdAt: 600, type: 'word' },
];
const qn = buildTodayQueue(VD, { dailyNew: 2, doneNew: 0, now: NOW, newFirst: ['词书词A', '词书词B'] });
const newsOrder = qn.queue.filter((x) => x.reviews === 0).map((x) => x.word);
ok(qn.newInQueue === 2, 'newFirst 配额内取 2 个新词');
ok(newsOrder[0] === '词书词A' && newsOrder[1] === '词书词B', 'newFirst 词按给定序排在生词本旧词之前');
const qn2 = buildTodayQueue(VD, { dailyNew: 3, doneNew: 0, now: NOW, newFirst: ['词书词A'] });
const newsOrder2 = qn2.queue.filter((x) => x.reviews === 0).map((x) => x.word);
ok(newsOrder2[0] === '词书词A' && newsOrder2.includes('生词本旧词'), '配额有余由生词本未学词补足');
const qn3 = buildTodayQueue(VD, { dailyNew: 2, doneNew: 0, now: NOW });
const newsOrder3 = qn3.queue.filter((x) => x.reviews === 0).map((x) => x.word);
ok(newsOrder3[0] === '生词本旧词', '无 newFirst 保持收藏序（回归）');

// —— 热力图（周一为首列；本周未过完的日子以 future 占位，GitHub 同款）——
// 2026-10-26 是周一：本周只有今天 1 天，其余 6 格 future
const hm = heatmapDays({ '2026-10-26': { new: 5 } }, 4, '2026-10-26');
eq(hm.length, 28, 'heatmap 4 周=28 格');
const hmToday = hm[21]; // 本周首格 + 3 整周
ok(hmToday.key === '2026-10-26' && hmToday.count === 5, 'heatmap 今天=第 22 格且有活动');
eq(hm.filter((d) => d.future).length, 6, 'heatmap 周一日视角 future=6');
const hm2 = heatmapDays({}, 2, '2026-10-28'); // 周三：29/30/31/11-01 共 4 天未来
eq(hm2.filter((d) => d.future).length, 4, 'heatmap 未来占位 4 格');
ok(hm2[0].key.length === 10, 'heatmap key 格式');

console.log(`\nstudy.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
