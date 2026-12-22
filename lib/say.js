// Roughly how a name sounds, in Latin letters, for a reader who can't read its script.
// Only for scripts that write their vowels: Arabic and Hebrew mostly leave them out, and a guess would be worse than nothing.
import { scriptOf } from './text.js';

const table = (from, to) => { const t = to.split(' '); return Object.fromEntries([...from].map((c, i) => [c, t[i] === '-' ? '' : t[i]])); };
const LETTER = {
  Cyrl: table('абвгдеёжзийклмнопрстуфхцчшщъыьэюяіїєґўјљњћђџѓќѕәғқңөұүһ', 'a b v g d e yo zh z i y k l m n o p r s t u f kh ts ch sh shch - y - e yu ya i yi ye g w j lj nj ć đ dž gj kj dz ä gh q ng ö u ü h'),
  Geor: table('აბგდევზთიკლმნოპჟრსტუფქღყშჩცძწჭხჯჰ', 'a b g d e v z t i k l m n o p zh r s t u p k gh q sh ch ts dz ts ch kh j h'),
  Armn: table('աբգդեզէըթժիլխծկհձղճմյնշոչպջռսվտրցւփքօֆև', 'a b g d e z e y t zh i l kh ts k h dz gh ch m y n sh o ch p j r s v t r ts w p k o f ev'),
  Grek: table('αβγδεζηθικλμνξοπρσςτυφχψω', 'a v g d e z i th i k l m n x o p r s s t y f ch ps o'),
};
// The same letter in another mouth
const OWN = { bg: { ъ: 'a', щ: 'sht' }, uk: { г: 'h', и: 'y', й: 'i', є: 'ye' }, be: { г: 'h' } };
const letters = (s, script, tag) => {
  s = s.toLowerCase();
  if (script === 'Armn') s = s.replace(/ու/g, 'u').replace(/(^|\s)ե/g, '$1ye').replace(/(^|\s)ո/g, '$1vo');
  if (script === 'Grek') s = s.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').replace(/ου/g, 'u').replace(/αι/g, 'e').replace(/ει|οι|υι/g, 'i').replace(/αυ/g, 'av').replace(/ευ/g, 'ev').replace(/γγ|γκ/g, 'ng').replace(/(^|\s)ng/g, '$1g').replace(/(^|\s)μπ/g, '$1b').replace(/μπ/g, 'mb').replace(/(^|\s)ντ/g, '$1d').replace(/ντ/g, 'nd').normalize('NFD').replace(/\u0308/g, '');
  return [...s].map((c) => OWN[tag]?.[c] ?? LETTER[script][c] ?? c).join('');
};

const JAMO = [' g kk n d tt r m b pp s ss  j jj ch k t p h'.slice(1).split(' '), 'a ae ya yae eo e yeo ye o wa wae oe yo u wo we wi yu eu ui i'.split(' '), ' k k k n n n t l k m l l l p l m p p t t ng t t k t p t'.split(' ')];
const hangul = (s) => s.replace(/[가-힣]/g, (c) => { const n = c.charCodeAt(0) - 0xac00; return JAMO[0][Math.floor(n / 588)] + JAMO[1][Math.floor(n / 28) % 21] + JAMO[2][n % 28]; }).replace(/lr/g, 'll');

const KANA = {};
for (const [row, sounds] of Object.entries({ アイウエオ: 'a i u e o', カキクケコ: 'ka ki ku ke ko', ガギグゲゴ: 'ga gi gu ge go', サシスセソ: 'sa shi su se so', ザジズゼゾ: 'za ji zu ze zo', タチツテト: 'ta chi tsu te to', ダヂヅデド: 'da ji zu de do', ナニヌネノ: 'na ni nu ne no', ハヒフヘホ: 'ha hi fu he ho', バビブベボ: 'ba bi bu be bo', パピプペポ: 'pa pi pu pe po', マミムメモ: 'ma mi mu me mo', ヤユヨ: 'ya yu yo', ラリルレロ: 'ra ri ru re ro', ワヲンヴ: 'wa o n vu' })) sounds.split(' ').forEach((v, i) => { KANA[row[i]] = v; });
const SMALL = { ァ: 'a', ィ: 'i', ゥ: 'u', ェ: 'e', ォ: 'o', ャ: 'ya', ュ: 'yu', ョ: 'yo', ヮ: 'wa' };
const kana = (s) => {
  s = s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60)); let out = '';
  for (const c of s) {
    const v = SMALL[c];
    if (!v) { out += c === 'ッ' ? '\u0001' : c === 'ー' ? '' : c === '・' ? ' ' : KANA[c] ?? c; continue; }
    if (v[0] === 'y') out = /(sh|ch|j)i$/.test(out) ? out.slice(0, -1) + v[1] : out.replace(/[aeiou]$/, '') + v; // キャ kya, シャ sha
    else out = /(^|\s)u$/.test(out) || /[aeiou]u$/.test(out) ? out.slice(0, -1) + 'w' + v : out.replace(/[aeiou]$/, '') + v; // ウィ wi, ティ ti
  }
  return out.replace(/\u0001(.)/g, (m, c) => (c === 'c' ? 'tc' : c + c)).replace(/\u0001/g, '');
};

const GEEZ = 'h l h m s r s sh q q q q b v t ch h h n ny - k k kh kh w - z zh y d d j g g g t ch p ts ts f p'.split(' ');
const geez = (s) => s.replace(/[ሀ-ፗ]/g, (c) => { const n = c.charCodeAt(0) - 0x1200, k = GEEZ[n >> 3]; return (k === '-' ? '' : k) + (k === '-' && n % 8 === 0 ? 'a' : ['e', 'u', 'i', 'a', 'e', n % 8 === 5 && k === '-' ? 'i' : '', 'o', 'wa'][n % 8]); });

// The scripts of India share one plan: the same sounds in the same seats
const VOWEL = { 5: 'a', 6: 'a', 7: 'i', 8: 'i', 9: 'u', 10: 'u', 11: 'ri', 13: 'e', 14: 'e', 15: 'e', 16: 'ai', 17: 'o', 18: 'o', 19: 'o', 20: 'au' };
const SIGN = { 62: 'a', 63: 'i', 64: 'i', 65: 'u', 66: 'u', 67: 'ri', 69: 'e', 70: 'e', 71: 'e', 72: 'ai', 73: 'o', 74: 'o', 75: 'o', 76: 'au', 77: '' };
const SEAT = 'k kh g gh ng ch chh j jh ny t th d dh n t th d dh n n p ph b bh m y r r l l l v sh sh s h'.split(' '), DOTTED = 'k kh g z r rh f y'.split(' ');
const indic = (s) => {
  let out = '', open = false; const north = /[\u0900-\u097f\u0a00-\u0aff]/.test(s), quiet = /[\u0900-\u0aff]/.test(s);
  for (const c of s.normalize('NFC')) {
    const u = c.charCodeAt(0), n = u - 0x900 & 0x7f; let k;
    if (u < 0x900 || u > 0xd7f) { if (open) out += quiet ? '' : 'a'; open = false; if (!/[\u200b-\u200d]/.test(c)) out += c; continue; }
    if (n === 60) { out = out.replace(/ph$/, 'f').replace(/j$/, 'z'); continue; }
    if (n in SIGN) { out += SIGN[n]; open = false; continue; }
    if (n >= 21 && n <= 57) k = SEAT[n - 21]; else if (n >= 88 && n <= 95 && u < 0xb80) k = DOTTED[n - 88]; else if (u === 0x9ce) k = 't\u0000'; else if (u >= 0xd7a) k = ['n', 'n', 'r', 'l', 'l', 'k'][u - 0xd7a] + '\u0000';
    if (open) out += 'ə'; open = false; // the vowel nobody writes
    if (k) { out += k.replace('\u0000', ''); open = !k.endsWith('\u0000'); } else if (n in VOWEL) out += VOWEL[n]; else if (n === 1 || n === 2 || u === 0xa70) out += 'n';
  }
  if (open && !quiet) out += 'a';
  if (north) out = out.replace(/([aeiouə][a-z]{1,2})ə(?=[a-z]{1,2}[aeiou])/g, '$1'); // and in the north, does not always say
  return out.replace(/ə/g, 'a').replace(/n(?=[pbm])/g, 'm');
};

/** `han` maps each Chinese character to its reading. Null if the script says nothing certain, or needs no help. */
export function say(name, tag, han) {
  const script = scriptOf(name); let s = null;
  if (LETTER[script]) s = letters(name, script, tag);
  else if (script === 'Hang' || script === 'Kore') s = hangul(name);
  else if (/^[\u3041-\u30ff・ー\s]+$/.test(name)) s = kana(name);
  else if (/^zh/.test(tag) && han) s = [...name].map((c) => han[c] ?? c).join('');
  else if (script === 'Ethi') s = geez(name);
  else if (/[\u0900-\u0d7f]/.test(name)) s = indic(name);
  if (!s || !/^[\p{Script=Latin}\p{N}\s\-–'’().,/]+$/u.test(s)) return null;
  return s.replace(/(^|[\s\-–(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}
