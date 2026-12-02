// romaji → 平假名转换（1.4.3）：侧栏搜索支持罗马字输入（ohayou → おはよう）。
// 纯函数无 chrome 依赖；sidepanel 与 node 测试共用。
// 规则：Hepburn 常用表（含拗音 kya/shu/cho…），最长音节贪心匹配；
// 双写辅音 → 促音っ（kk→っk…，nn 单独 = ん）；末尾孤立 n 视为 ん（未完成的输入）；
// 未识别字符（数字/符号）原样保留，保证输入中途状态也可前缀查询。

const ROMAJI_MAP = {
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', shi: 'し', su: 'す', se: 'せ', so: 'そ',
  sha: 'しゃ', shu: 'しゅ', sho: 'しょ',
  za: 'ざ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ',
  ta: 'た', chi: 'ち', tsu: 'つ', te: 'て', to: 'と',
  cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', fu: 'ふ', he: 'へ', ho: 'ほ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ',
  ya: 'や', yu: 'ゆ', yo: 'よ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ',
  wa: 'わ', wo: 'を', nn: 'ん',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  xtu: 'っ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ',
  '-': 'ー', '.': '。', ',': '、', '!': '！', '?': '？', '[': '「', ']': '」',
};

// 促音：双写辅音（sshi → っし）。k/s/t/h(含 f)/p/m/y/r/w/g/z/d/b/c/j 双写均可成っ
const GEMINATE_RE = /^([kstphmyrwgzdxbcjf])\1/;

export function romajiToHira(input) {
  let s = String(input || '').toLowerCase();
  let out = '';
  while (s.length) {
    // 拨音：n + 辅音/句尾（na/ni/nu/ne/no/nya… 之外的 n 开头组合，如 "kon'nichi" 已用 nn；"kanji" 的 n+ji）
    if (s[0] === 'n') {
      const rest = s.slice(1);
      if (!rest || /^[^aiueoy]/.test(rest)) {
        out += 'ん';
        s = rest;
        continue;
      }
    }
    // 促音：双写辅音
    const gem = s.match(GEMINATE_RE);
    if (gem) {
      out += 'っ';
      s = s.slice(1);
      continue;
    }
    // 最长音节贪心（3→1）
    let hit = '';
    for (let len = 3; len >= 1; len--) {
      const seg = s.slice(0, len);
      if (ROMAJI_MAP[seg]) { hit = ROMAJI_MAP[seg]; s = s.slice(len); break; }
    }
    if (hit) { out += hit; continue; }
    out += s[0]; // 未识别字符原样（数字/中途输入）
    s = s.slice(1);
  }
  return out;
}

// 输入是否是"应当做罗马字转换"的形态：纯拉丁字母（允许连字符，长度≥2，中途输入也算）
export function isRomajiQuery(q) {
  return /^[a-z-]+$/i.test(String(q || '').trim()) && String(q).trim().length >= 2;
}
