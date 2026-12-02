// 1.6.5 Round15 分工C：离线靶场数据与防划选拦截脚本（offline-e2e-page.html 的外部数据文件）。
// 以扩展 origin 承载时 manifest CSP（script-src 'self'）禁止内联 <script>，
// 故数据与拦截器独立为本文件，由靶场页 <script src> 同源加载（CSP 放行）。
// 本文件不得引用任何外网资源。

// —— 防划选拦截计数（三层破除 E2E 断言用）：selectstart / copy / cut / contextmenu 全拦截 ——
(function () {
  var box = document.getElementById('anti-select-box');
  if (!box) return;
  window.__antiSelectBlocked = 0;
  ['selectstart', 'copy', 'cut', 'contextmenu'].forEach(function (evName) {
    box.addEventListener(evName, function (e) {
      window.__antiSelectBlocked += 1;
      e.preventDefault();
      e.stopPropagation();
      return false;
    });
  });
  box.onselectstart = function (e) { window.__antiSelectBlocked += 1; e.preventDefault(); return false; };
  box.oncopy = function (e) { window.__antiSelectBlocked += 1; e.preventDefault(); return false; };
})();

// —— 内嵌字幕数据（VTT + SRT 双格式，内容与 #jp-dialog 口语省略对话一致）——
window.__E2E_VTT = [
  'WEBVTT',
  '',
  '1',
  '00:00:00.000 --> 00:00:03.500',
  'これ、食べる？',
  '',
  '2',
  '00:00:03.500 --> 00:00:07.200',
  '私、明日学校行くよ',
  '',
  '3',
  '00:00:07.200 --> 00:00:11.800',
  '宿題やった？映画見ない？',
  '',
].join('\n');

window.__E2E_SRT = [
  '1',
  '00:00:00,000 --> 00:00:03,500',
  'これ、食べる？',
  '',
  '2',
  '00:00:03,500 --> 00:00:07,200',
  '<i>私、明日学校行くよ</i>',
  '',
  '3',
  '00:00:07,200 --> 00:00:11,800',
  '{\\an8}宿題やった？映画見ない？',
  '',
].join('\n');

// —— 视频适配器冒烟数据：模拟 HTML5 通用播放器元信息（无外网、无真实码流）——
window.__E2E_VIDEO_META = { id: 'e2e-video', durationSec: 11.8, platform: 'html5' };
