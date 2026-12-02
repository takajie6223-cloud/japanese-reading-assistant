// romaji 转换单测（node test/test-romaji.mjs）
import { romajiToHira, isRomajiQuery } from '../src/lib/romaji.js';

let pass = 0, fail = 0;
function eq(a, b, label) {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x === y) pass++;
  else { fail++; console.error(`✗ ${label}\n  期望 ${y}\n  实际 ${x}`); }
}

eq(romajiToHira('ohayou'), 'おはよう', 'ohayou');
eq(romajiToHira('nihongo'), 'にほんご', 'nihongo（ni-ho-n-go）');
eq(romajiToHira('konnichiha'), 'こんにちは', 'konnichiha（nn=ん）');
eq(romajiToHira('nihon'), 'にほん', 'nihon（末尾 n=ん）');
eq(romajiToHira('kanji'), 'かんじ', 'kanji（n+ji=拨音）');
eq(romajiToHira('kissa'), 'きっさ', 'kissa（ss=っさ）');
eq(romajiToHira('gakkou'), 'がっこう', 'gakkou（kk）');
eq(romajiToHira('zasshi'), 'ざっし', 'zasshi（ssh 双写）');
eq(romajiToHira('shitsurei'), 'しつれい', 'shitsurei');
eq(romajiToHira('chotto'), 'ちょっと', 'chotto（tt）');
eq(romajiToHira('gyuunyuu'), 'ぎゅうにゅう', 'gyuunyuu（拗音+ん）');
eq(romajiToHira('ryokou'), 'りょこう', 'ryokou（拗音）');
eq(romajiToHira('jozu'), 'じょず', 'jozu（jo=じょ；じょうず 应输 jouzu）');
eq(romajiToHira('jouzu'), 'じょうず', 'jouzu（长音 ou）');
eq(romajiToHira('tansu'), 'たんす', 'tansu（n+su）');
eq(romajiToHira('kimi'), 'きみ', 'kimi');
eq(romajiToHira('den'), 'でん', 'den（末尾 n）');
eq(romajiToHira('de'), 'で', 'de（输入中途）');
eq(romajiToHira('wakar'), 'わかr', 'wakar（中途：孤立 r 原样）');
eq(romajiToHira('kon nichi'), 'こん にち', '空格保留');
eq(romajiToHira('paizuri'), 'ぱいずり', 'paizuri');
eq(romajiToHira('fuku'), 'ふく', 'fuku（fu=ふ）');
eq(romajiToHira('kotoba'), 'ことば', 'kotoba');
eq(romajiToHira('hanashi'), 'はなし', 'hanashi');
eq(romajiToHira('keitai'), 'けいたい', 'keitai');
eq(romajiToHira('cho'), 'ちょ', 'cho 中途');
eq(romajiToHira(''), '', '空输入');
eq(romajiToHira('123'), '123', '数字原样');

ok(isRomajiQuery('ohayou'), 'isRomaji 纯字母');
ok(isRomajiQuery('OHAYOU'), 'isRomaji 大写');
ok(!isRomajiQuery('おはよう'), 'isRomaji 假名不匹配');
ok(!isRomajiQuery('a'), 'isRomaji 单字符不转换');
ok(!isRomajiQuery(''), 'isRomaji 空');
ok(!isRomajiQuery('hello world 1'), 'isRomaji 含空格数字不匹配');

function ok(c, label) { if (c) pass++; else { fail++; console.error('✗ ' + label); } }
console.log(`\nromaji.test: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
