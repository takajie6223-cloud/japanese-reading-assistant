// P3-R 每日提醒测试：chrome.alarms 调度 + notifications 文案 + 点击开侧栏 + 三处钩子。
// vm stub 手法同 test/smoke-study.mjs。用法：node test/test-reminder.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SW_SRC = readFileSync(path.join(ROOT, 'src/background/service-worker.js'), 'utf8');
// Round21（§4.1.2(3)）：沙箱统一预载 dict-core.js 源码（经 importScripts 桩真实加载）
const DICT_CORE_SRC = readFileSync(path.join(ROOT, 'src/lib/dict-core.js'), 'utf8');
const t0 = Date.now();

// —— 带状态的 storage stub（同 smoke-study）——
function makeArea() {
  const store = new Map();
  return {
    store,
    get: async (q) => {
      if (q == null) {
        const out = {};
        for (const [k, v] of store) out[k] = v;
        return out;
      }
      if (typeof q === 'string') q = [q];
      const out = {};
      for (const k of q) if (store.has(k)) out[k] = store.get(k);
      return out;
    },
    set: async (obj) => { for (const k of Object.keys(obj)) store.set(k, obj[k]); },
    remove: async (keys) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) store.delete(k);
    },
  };
}
const localArea = makeArea();
const syncArea = makeArea();

// —— alarms / notifications / sidePanel 记录桩 ——
const alarmLog = { created: [], cleared: [] };
const alarmHandlers = [];
const noteLog = { created: [] };
const noteClickHandlers = [];
let sidePanelOpens = 0;
const messageHandlers = [];
const installedHandlers = [];

const chromeStub = {
  runtime: {
    id: 'test', getURL: (p) => 'chrome-extension://test/' + p,
    onMessage: { addListener: (fn) => messageHandlers.push(fn) },
    onInstalled: { addListener: (fn) => installedHandlers.push(fn) },
    sendMessage: async () => null,
  },
  storage: { sync: syncArea, local: localArea },
  tabs: { query: async () => [{ id: 1, windowId: 7 }], sendMessage: async () => {}, create: async () => {} },
  contextMenus: { create: () => {}, removeAll: (cb) => cb && cb(), onClicked: { addListener: () => {} } },
  commands: { onCommand: { addListener: () => {} } },
  scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => {}, unregisterContentScripts: async () => {}, executeScript: async () => {} },
  sidePanel: { open: async (o) => { sidePanelOpens++; return o; } },
  action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
  alarms: {
    create: (name, info) => alarmLog.created.push({ name, info }),
    clear: (name) => alarmLog.cleared.push(name),
    onAlarm: { addListener: (fn) => alarmHandlers.push(fn) },
  },
  notifications: {
    create: (opts) => noteLog.created.push(opts),
    onClicked: { addListener: (fn) => noteClickHandlers.push(fn) },
  },
};

// 载入前预置 remindOn:true → 验证 SW 顶层预热钩子在唤醒时即建闹钟
await syncArea.set({ jpSettings: { remindOn: true, remindTime: '09:15' } });

const sandbox = {
  chrome: chromeStub,
  navigator: { onLine: false },
  console, setTimeout, clearTimeout,
  fetch: async () => ({ ok: false, json: async () => null }), // 词典数据缺失 → 各加载器静默回落空表
  URL, Map, Set, Promise, Object, Array, String, Number, Date, RegExp, Error, JSON, Math,
  // Round21（§4.1.2(3)）：importScripts 桩——SW 顶部真实加载 dict-core.js，
  // 使 globalThis.__JP_DICT_CORE__ 在沙箱内真实生效（SW 内嵌回退副本已物理剥离）。
  // __JP_DICT_CORE_SANDBOX_STUB__ 标记：SW 据此保持引擎 testMode（沙箱即时镜像语义）。
  importScripts: Object.assign(function (p) {
    if (String(p || '').indexOf('dict-core.js') >= 0) {
      vm.runInContext(DICT_CORE_SRC, sandbox, { filename: 'dict-core.js' });
      return;
    }
    if (String(p || '').indexOf('sw-live-asr.js') >= 0) {
      vm.runInContext(readFileSync(path.join(ROOT, 'src/background/sw-live-asr.js'), 'utf8'), sandbox, { filename: 'sw-live-asr.js' });
      return;
    }
    throw new Error('importScripts stub: unsupported path: ' + p);
  }, { __JP_DICT_CORE_SANDBOX_STUB__: true }),
  indexedDB: {
    open: () => {
      const req = { result: null };
      setTimeout(() => { if (req.onsuccess) req.onsuccess({ target: req }); }, 0);
      return req;
    },
  },
};
vm.createContext(sandbox);
vm.runInContext(SW_SRC, sandbox, { filename: 'service-worker.js' });

const SENDER = { tab: {}, url: 'chrome-extension://test/sidepanel.html' };
function send(msg) {
  return new Promise((r) => messageHandlers[0](msg, SENDER, r));
}
let pass = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓ ' + label); }
  else { console.error('  ✗ ' + label); process.exitCode = 1; }
}
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 20));
// 与 SW 同一套「本地时间下一次 HH:MM（已过则明天，DST 安全的 setDate）」口径
function nextWhen(hh, mm) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 1);
  return d.getTime();
}

// —— ⓪ 载入即挂监听（onAlarm / notifications.onClicked）——
ok(alarmHandlers.length === 1, '载入注册 alarms.onAlarm 监听');
ok(noteClickHandlers.length === 1, '载入注册 notifications.onClicked 监听');

// —— ① 预热钩子：SW 唤醒（顶层）即按已存设置建闹钟 ——
await tick();
ok(alarmLog.created.length === 1 && alarmLog.created[0].name === 'jp-remind', '预热钩子：载入即 create jp-remind');
ok(alarmLog.created[0].info.when === nextWhen(9, 15) && alarmLog.created[0].info.periodInMinutes === 1440,
  '预热钩子：when=本地下一次 09:15，period=1440');

// —— ② scheduleReminder：关→只 clear；开→create 今日/明日定时 ——
alarmLog.created.length = 0; alarmLog.cleared.length = 0;
await vm.runInContext('scheduleReminder({ remindOn: false })', sandbox);
ok(alarmLog.cleared.length === 1 && alarmLog.cleared[0] === 'jp-remind' && alarmLog.created.length === 0,
  'remindOn=false → clear jp-remind 且不 create');
await vm.runInContext('scheduleReminder({ remindOn: true, remindTime: "20:00" })', sandbox);
ok(alarmLog.created.length === 1 && alarmLog.created[0].info.when === nextWhen(20, 0)
  && alarmLog.created[0].info.periodInMinutes === 1440,
  'remindOn=true 20:00 → when=本地今日/明日 20:00，period=1440');
await vm.runInContext('scheduleReminder({ remindOn: true, remindTime: "00:05" })', sandbox);
ok(alarmLog.created[1].info.when === nextWhen(0, 5), '已过点的 00:05 → 回落到明天同一时刻');
await vm.runInContext('scheduleReminder({ remindOn: true, remindTime: "垃圾" })', sandbox);
ok(alarmLog.created[2].info.when === nextWhen(20, 0), '非法 remindTime → 静默回落 20:00');

// —— ③ fireReminder：空表静默；有到期/新词才通知；口径与文案 ——
noteLog.created.length = 0;
await localArea.set({ jpVocab: [] });
await vm.runInContext('fireReminder()', sandbox);
ok(noteLog.created.length === 0, '空词表 → 不发通知');
await localArea.set({
  jpVocab: [
    { id: 'd1', word: '過去', reviews: 2, graduated: false, dueAt: Date.now() - 1000 }, // 学过且到期
    { id: 'n1', word: '未来', reviews: 0, graduated: false, createdAt: Date.now() }, // 未学新词
    { id: 'g1', word: '現在', reviews: 0, graduated: true }, // 已毕业 → 两边都不计
    { id: 's1', word: '文', reviews: 0, type: 'sentence' }, // 整句收藏 → 不计新词
    { id: 'w1', word: '遠', reviews: 1, graduated: false, dueAt: Date.now() + 86400000 }, // 未到期
  ],
});
alarmHandlers[0]({ name: 'jp-remind' }); // 经 onAlarm 真实入口触发
await tick();
ok(noteLog.created.length === 1, 'onAlarm(jp-remind) → fireReminder 发 1 条通知');
ok(noteLog.created[0].type === 'basic' && noteLog.created[0].title === '日语生词本'
  && noteLog.created[0].iconUrl === 'chrome-extension://test/icons/icon128.png', '通知 basic/标题/图标齐备');
ok(noteLog.created[0].message === '今日还有 1 个待复习、1 个新词待学',
  '文案含两半句且数字正确（毕业/整句/未到期不计）');
alarmHandlers[0]({ name: 'other-alarm' });
await tick();
ok(noteLog.created.length === 1, '其他名字的 alarm 不触发通知');
await localArea.set({ jpVocab: [{ id: 'n1', word: '未来', reviews: 0, graduated: false }] });
await vm.runInContext('fireReminder()', sandbox);
ok(noteLog.created[1].message === '今日还有 1 个新词待学', '仅新词时省略待复习半句');

// —— ④ 通知点击 → openSidePanel(null) → sidePanel.open ——
sidePanelOpens = 0;
await noteClickHandlers[0]('some-notification-id');
await tick();
ok(sidePanelOpens === 1, '点击通知 → sidePanel.open 被调用');

// —— ⑤ SAVE_SETTINGS 钩子：保存成功后重排闹钟 ——
alarmLog.created.length = 0; alarmLog.cleared.length = 0;
const r = await send({ type: 'SAVE_SETTINGS', patch: { remindOn: true, remindTime: '21:30' } });
ok(r && r.ok, 'SAVE_SETTINGS 成功');
ok(alarmLog.created.length === 1 && alarmLog.created[0].info.when === nextWhen(21, 30)
  && alarmLog.created[0].info.periodInMinutes === 1440, '保存后 scheduleReminder 被调用（21:30/1440）');
alarmLog.created.length = 0;
const r2 = await send({ type: 'SAVE_SETTINGS', patch: { remindOn: false } });
ok(r2 && r2.ok && alarmLog.cleared.length === 1 && alarmLog.created.length === 0, '保存 remindOn=false → 只 clear');

// —— ⑥ onInstalled 钩子：安装/更新时按已存设置重建 ——
alarmLog.created.length = 0; alarmLog.cleared.length = 0;
await syncArea.set({ jpSettings: { remindOn: true, remindTime: '07:45' } });
installedHandlers[0]({ reason: 'update' });
await tick();
ok(alarmLog.created.length === 1 && alarmLog.created[0].info.when === nextWhen(7, 45), 'onInstalled 钩子按设置重建闹钟');

console.log(`\ntest-reminder: ${process.exitCode ? 'FAILED' : pass + ' 项全过'}（${Date.now() - t0}ms）`);
