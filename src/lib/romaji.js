// romaji → 平假名转换（1.4.3 → v1.9.0 全面增强）：侧栏搜索支持罗马字输入（ohayou → おはよう）。
// 纯函数无 chrome 依赖；sidepanel 与 node 测试共用。
// 规则：Hepburn + 训令式（si/ti/tu/hu/zi/sya/tya…）+ 外来语组合（she/che/je/thi/dhi/wi/we…）+ l/x 小假名；
// 最长音节贪心匹配（4→1）；双写辅音与 tch → 促音っ；nn/n' 拨音ん（不再把 nn 误拆为 んん）；
// 唇音前 m（shimbun/tempura）→ ん；末尾孤立 n 视为 ん；未识别字符原样保留。

const ROMAJI_MAP = {
  // 4-char sequences
  ltsu: 'っ', xtsu: 'っ',
  // 3-char sequences
  shi: 'し', sha: 'しゃ', shu: 'しゅ', sho: 'しょ', she: 'しぇ',
  sya: 'しゃ', syu: 'しゅ', syo: 'しょ', syi: 'しぃ', sye: 'しぇ',
  chi: 'ち', cha: 'ちゃ', chu: 'ちゅ', cho: 'ちょ', che: 'ちぇ',
  cya: 'ちゃ', cyu: 'ちゅ', cyo: 'ちょ', cyi: 'ちぃ', cye: 'ちぇ',
  tya: 'ちゃ', tyu: 'ちゅ', tyo: 'ちょ', tyi: 'ちぃ', tye: 'ちぇ',
  tsu: 'つ', tsa: 'つぁ', tsi: 'つぃ', tse: 'つぇ', tso: 'つぉ',
  thi: 'てぃ', tha: 'てゃ', thu: 'てゅ', tho: 'てょ', the: 'てぇ',
  dhi: 'でぃ', dha: 'でゃ', dhu: 'でゅ', dho: 'でょ', dhe: 'でぇ',
  dzu: 'づ', dya: 'ぢゃ', dyu: 'ぢゅ', dyo: 'ぢょ',
  jya: 'じゃ', jyu: 'じゅ', jyo: 'じょ', jyi: 'じぃ', jye: 'じぇ',
  zya: 'じゃ', zyu: 'じゅ', zyo: 'じょ', zyi: 'じぃ', zye: 'じぇ',
  kya: 'きゃ', kyu: 'きゅ', kyo: 'きょ', kyi: 'きぃ', kye: 'きぇ',
  gya: 'ぎゃ', gyu: 'ぎゅ', gyo: 'ぎょ', gyi: 'ぎぃ', gye: 'ぎぇ',
  nya: 'にゃ', nyu: 'にゅ', nyo: 'にょ', nyi: 'にぃ', nye: 'にぇ',
  hya: 'ひゃ', hyu: 'ひゅ', hyo: 'ひょ', hyi: 'ひぃ', hye: 'ひぇ',
  bya: 'びゃ', byu: 'びゅ', byo: 'びょ', byi: 'びぃ', bye: 'びぇ',
  pya: 'ぴゃ', pyu: 'ぴゅ', pyo: 'ぴょ', pyi: 'ぴぃ', pye: 'ぴぇ',
  mya: 'みゃ', myu: 'みゅ', myo: 'みょ', myi: 'みぃ', mye: 'みぇ',
  rya: 'りゃ', ryu: 'りゅ', ryo: 'りょ', ryi: 'りぃ', rye: 'りぇ',
  fya: 'ふゃ', fyu: 'ふゅ', fyo: 'ふょ',
  vya: 'ゔゃ', vyu: 'ゔゅ', vyo: 'ゔょ',
  wha: 'うぁ', whi: 'うぃ', whe: 'うぇ', who: 'うぉ',
  xtu: 'っ', xya: 'ゃ', xyu: 'ゅ', xyo: 'ょ', xwa: 'ゎ', xka: 'ヵ', xke: 'ヶ',
  ltu: 'っ', lya: 'ゃ', lyu: 'ゅ', lyo: 'ょ', lwa: 'ゎ', lka: 'ヵ', lke: 'ヶ',
  // 2-char sequences
  ka: 'か', ki: 'き', ku: 'く', ke: 'け', ko: 'こ',
  ga: 'が', gi: 'ぎ', gu: 'ぐ', ge: 'げ', go: 'ご',
  sa: 'さ', si: 'し', su: 'す', se: 'せ', so: 'そ',
  za: 'ざ', zi: 'じ', ji: 'じ', zu: 'ず', ze: 'ぜ', zo: 'ぞ',
  ja: 'じゃ', ju: 'じゅ', jo: 'じょ', je: 'じぇ',
  ta: 'た', ti: 'ち', tu: 'つ', te: 'て', to: 'と',
  da: 'だ', di: 'ぢ', du: 'づ', de: 'で', do: 'ど',
  na: 'な', ni: 'に', nu: 'ぬ', ne: 'ね', no: 'の',
  ha: 'は', hi: 'ひ', hu: 'ふ', fu: 'ふ', he: 'へ', ho: 'ほ',
  ba: 'ば', bi: 'び', bu: 'ぶ', be: 'べ', bo: 'ぼ',
  pa: 'ぱ', pi: 'ぴ', pu: 'ぷ', pe: 'ぺ', po: 'ぽ',
  fa: 'ふぁ', fi: 'ふぃ', fe: 'ふぇ', fo: 'ふぉ',
  va: 'ゔぁ', vi: 'ゔぃ', vu: 'ゔ', ve: 'ゔぇ', vo: 'ゔぉ',
  ma: 'ま', mi: 'み', mu: 'む', me: 'め', mo: 'も',
  ya: 'や', yu: 'ゆ', yo: 'よ', ye: 'いぇ',
  ra: 'ら', ri: 'り', ru: 'る', re: 'れ', ro: 'ろ',
  wa: 'わ', wi: 'うぃ', we: 'うぇ', wo: 'を',
  xa: 'ぁ', xi: 'ぃ', xu: 'ぅ', xe: 'ぇ', xo: 'ぉ',
  la: 'ぁ', li: 'ぃ', lu: 'ぅ', le: 'ぇ', lo: 'ぉ',
  // 1-char sequences
  a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お',
  '-': 'ー', '.': '。', ',': '、', '!': '！', '?': '？', '[': '「', ']': '」',
};

// 促音：双写辅音（sshi → っし，不含 n/a/i/u/e/o）；以及 Hepburn 的 tch → っち（matcha → まっちゃ）
const GEMINATE_RE = /^([kstphmyrwgzdxbcjfv])\1/;

export function romajiToHira(input) {
  let s = String(input || '').toLowerCase();
  let out = '';
  while (s.length) {
    // 1. 拨音 n 规则（必须先处理 n' 与 nn，防止 nn 被拆成 んん）
    if (s[0] === 'n') {
      // 显式分隔符 n'（shin'ya → しんや、kin'en → きんえん）
      if (s[1] === "'") {
        out += 'ん';
        s = s.slice(2);
        continue;
      }
      // 双写 nn：
      // - nn 后接元音/y（konnichiha / anna / onna）：第一个 n = ん，第二个 n 留给后续音节（ni/na）
      // - nn 位于词尾或后接非元音/非y（honn / nn / nns）：整个 nn 合为单个 ん
      if (s[1] === 'n') {
        const after2 = s[2] || '';
        if (after2 && /^[aiueoy]$/.test(after2)) {
          out += 'ん';
          s = s.slice(1);
        } else {
          out += 'ん';
          s = s.slice(2);
        }
        continue;
      }
      // 单 n 位于词尾或后接非元音/非 y（kanji / nihon / tansu）→ ん
      const rest = s.slice(1);
      if (!rest || /^[^aiueoy]/.test(rest)) {
        out += 'ん';
        s = rest;
        continue;
      }
    }
    // 2. Hepburn 唇音前 m → ん（shimbun → しんぶん、tempura → てんぷら、sempai → せんぱい）
    if (s[0] === 'm' && /^[bp]/.test(s.slice(1))) {
      out += 'ん';
      s = s.slice(1);
      continue;
    }
    // 3. Hepburn tch → っ + ch（matcha → まっちゃ、ketchaku → けっちゃく）
    if (s.startsWith('tch')) {
      out += 'っ';
      s = s.slice(1);
      continue;
    }
    // 4. 促音：双写辅音（kk/ss/tt/pp/ssh…）
    const gem = s.match(GEMINATE_RE);
    if (gem) {
      out += 'っ';
      s = s.slice(1);
      continue;
    }
    // 5. 最长音节贪心（4→1）
    let hit = '';
    for (let len = 4; len >= 1; len--) {
      if (s.length < len) continue;
      const seg = s.slice(0, len);
      if (ROMAJI_MAP[seg]) { hit = ROMAJI_MAP[seg]; s = s.slice(len); break; }
    }
    if (hit) { out += hit; continue; }
    out += s[0]; // 未识别字符原样（数字/中途输入）
    s = s.slice(1);
  }
  return out;
}

// 输入是否是"应当做罗马字转换"的形态：纯拉丁字母（允许连字符与撇号 n'，长度≥2，中途输入也算）
export function isRomajiQuery(q) {
  const s = String(q || '').trim();
  return /^[a-z'-]+$/i.test(s) && s.length >= 2 && /[a-z]/i.test(s);
}
