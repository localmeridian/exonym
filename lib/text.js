// Text rules shared by the build and the browser, so an index and a query always agree.

// Letters that do not come apart into a base letter and an accent.
const LETTERS = {
  ł: 'l', ø: 'o', đ: 'd', ð: 'd', ħ: 'h', ı: 'i', ŧ: 't', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th', ŋ: 'ng', ə: 'e', ǝ: 'e', ɛ: 'e', ɔ: 'o', ɓ: 'b', ɗ: 'd', ƙ: 'k', ƴ: 'y',
  // Arabic letters that are typed interchangeably
  ى: 'ي', ی: 'ي', ې: 'ي', ک: 'ك', ة: 'ه', ۃ: 'ه', ە: 'ه', ہ: 'ه', ھ: 'ه', ۀ: 'ه', ٱ: 'ا',
  ں: 'ن',
  // and the digits of Arabic and Persian keyboards: ٦ أكتوبر
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
  ς: 'σ', // Greek, at the end of a word
  '\u0901': '\u0902', // Devanagari: the moon-dot and the dot
  // Cyrillic
  ґ: 'г', ӏ: '', ь: '', ъ: '',
};
const LETTER = new RegExp(`[${Object.keys(LETTERS).join('')}]`, 'gu');
// Accents that may be left out: Latin, Greek and Cyrillic marks, Hebrew and Arabic vowel points, the tatweel,
// the dot under an Indian consonant (ज़ typed as ज), the long mark in kana.
// Vowel signs in Indian and south-east Asian scripts, and the marks that voice kana, are letters: they stay.
const MARKS = /[\u0300-\u036f\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed\u200b-\u200f\u093c\u09bc\u0a3c\u0abc\u0b3c\u30fc]/gu;
// Apostrophes and their kin join (Xi'an, Hawaiʻi); other punctuation parts words (Saint-Étienne).
const JOIN = /['’‘ʻʼʾʿʹʺ`´·‧・.]/gu;
const PART = /[^\p{L}\p{M}\p{N}]+/gu;

/** A name folded for comparing: no case, accents or punctuation; katakana as hiragana; Hangul as its letters. */
export function fold(s) {
  s = s.toLowerCase().normalize('NFKD').replace(MARKS, '').replace(JOIN, '').replace(LETTER, (c) => LETTERS[c]).replace(PART, ' ').trim();
  if (/[\u30a1-\u30f6\u11a8-\u11c2]/.test(s)) {
    s = s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/[ゕゖ]/g, (c) => (c === 'ゕ' ? 'か' : 'け')) // 龍ヶ崎 is 龍ケ崎
      // sounds from abroad, written more ways than one: ヴェネツィア, ベネチア
      .replace(/う\u3099([ぁぃぇぉ]?)/g, (_, v) => (VU[v] ?? 'ふ') + '\u3099').replace(/つぃ|てぃ/g, 'ち').replace(/て\u3099ぃ/g, 'し\u3099')
      // a Hangul consonant closing one syllable may open the next as you type: 성 on the way to 서울
      .replace(/[\u11a8-\u11c2]/g, (c) => FINALS[c.charCodeAt(0) - 0x11a8]);
  }
  // no keyboard has the Caucasian Ӏ, so people type a Latin I or a one: ГIала and Г1ала are ГӀала
  if (/[\u0400-\u04ff][i1]|i[\u0400-\u04ff]/.test(s)) s = s.replace(/([\u0400-\u04ff])(?:i|1(?=[\u0400-\u04ff]))/g, '$1').replace(/(^| )i(?=[\u0400-\u04ff])/g, '$1');
  if (/[\u094d\u0acd\u0b4d\u0c4d\u0ccd]/.test(s)) for (const [re, dot] of NASAL) s = s.replace(re, dot);
  return s;
}
// Hindi and its neighbours write a nasal before a consonant as that letter or as a dot: बम्बई is बंबई, हिन्दी is हिंदी.
const NASAL = [0x900, 0xa80, 0xb00, 0xc00, 0xc80].map((b) => { const c = (n) => String.fromCharCode(b + n); return [new RegExp([[0x19, 0x15, 0x18], [0x1e, 0x1a, 0x1d], [0x23, 0x1f, 0x22], [0x28, 0x24, 0x27], [0x2e, 0x2a, 0x2d]].map(([n, from, to]) => `${c(n)}${c(0x4d)}(?=[${c(from)}-${c(to)}])`).join('|'), 'g'), c(2)]; });
const VU = { ぁ: 'は', ぃ: 'ひ', ぇ: 'へ', ぉ: 'ほ' };
const J = (...n) => String.fromCharCode(...n.map((i) => 0x1100 + i));
// final consonants as the initial consonants they are written with
const FINALS = [J(0), J(1), J(0, 9), J(2), J(2, 12), J(2, 18), J(3), J(5), J(5, 0), J(5, 6), J(5, 7), J(5, 9), J(5, 16), J(5, 17), J(5, 18), J(6), J(7), J(7, 9), J(9), J(10), J(11), J(12), J(14), J(15), J(16), J(17), J(18)];

// German, the Nordic languages and others also write these letters out: München is Muenchen, Århus is Aarhus.
const SPELT = { ä: 'ae', ö: 'oe', ü: 'ue', ø: 'oe', å: 'aa' };
/** Every key a name is found by: folded plainly (munchen) and, where letters can be written out, that way too (muenchen). */
export function keysOf(name) {
  const k = fold(name), s = name.normalize('NFC').toLowerCase();
  return /[äöüøå]/.test(s) ? [k, fold(s.replace(/[äöüøå]/g, (c) => SPELT[c]))] : [k];
}

// Written short or in full: St Louis, Saint Louis.
const SHORT = [['st', 'saint'], ['ste', 'sainte'], ['mt', 'mount'], ['ft', 'fort'], ['sta', 'santa'], ['sto', 'santo']];
/** A folded query, and the ways its first word may be written instead. */
export function formsOf(q) {
  const [first, ...rest] = q.split(' ');
  if (!rest.length) return [q];
  return [q, ...SHORT.flatMap(([a, b]) => (first === a ? [b] : first === b ? [a] : [])).map((w) => [w, ...rest].join(' '))];
}

/** Whether two folded names are within a slip of each other, or two if they are long: a letter wrong, missing, added, or a pair swapped. */
export function slip(a, b) {
  const max = Math.min(a.length, b.length) > 7 ? 2 : 1;
  if (Math.abs(a.length - b.length) > max) return false;
  let before = [], row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i]; let least = i;
    for (let j = 1; j <= b.length; j++) {
      let v = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2] + 1);
      next.push(v); if (v < least) least = v;
    }
    if (least > max) return false;
    before = row; row = next;
  }
  return row[b.length] <= max;
}

const SCRIPTS = [
  ['Latn', /\p{Script=Latin}/u], ['Cyrl', /\p{Script=Cyrillic}/u], ['Arab', /\p{Script=Arabic}/u],
  ['Jpan', /[\p{Script=Hiragana}\p{Script=Katakana}]/u], ['Hani', /\p{Script=Han}/u], ['Hang', /\p{Script=Hangul}/u],
  ['Deva', /\p{Script=Devanagari}/u], ['Grek', /\p{Script=Greek}/u], ['Hebr', /\p{Script=Hebrew}/u], ['Thai', /\p{Script=Thai}/u],
  ['Beng', /\p{Script=Bengali}/u], ['Taml', /\p{Script=Tamil}/u], ['Telu', /\p{Script=Telugu}/u], ['Knda', /\p{Script=Kannada}/u],
  ['Mlym', /\p{Script=Malayalam}/u], ['Gujr', /\p{Script=Gujarati}/u], ['Guru', /\p{Script=Gurmukhi}/u], ['Orya', /\p{Script=Oriya}/u],
  ['Sinh', /\p{Script=Sinhala}/u], ['Geor', /\p{Script=Georgian}/u], ['Armn', /\p{Script=Armenian}/u], ['Ethi', /\p{Script=Ethiopic}/u],
  ['Khmr', /\p{Script=Khmer}/u], ['Laoo', /\p{Script=Lao}/u], ['Mymr', /\p{Script=Myanmar}/u], ['Tibt', /\p{Script=Tibetan}/u],
  ['Mong', /\p{Script=Mongolian}/u], ['Olck', /\p{Script=Ol_Chiki}/u], ['Cher', /\p{Script=Cherokee}/u], ['Tfng', /\p{Script=Tifinagh}/u], ['Cans', /\p{Script=Canadian_Aboriginal}/u], ['Thaa', /\p{Script=Thaana}/u],
];
/** The script a name is written in, by its first letter that has one ('' for none). Kana anywhere means Jpan. */
export function scriptOf(s) {
  if (/^[\p{Script=Latin}\p{P}\p{Z}\p{M}\p{N}]+$/u.test(s)) return /\p{L}/u.test(s) ? 'Latn' : '';
  if (SCRIPTS[3][1].test(s)) return 'Jpan';
  for (const ch of s) for (const [k, re] of SCRIPTS) if (re.test(ch)) return k;
  return '';
}

/** The scripts a reader of this language can be shown, its own first. Everyone is taken to read Latin last. */
const reads = new Map([['nan', ['Latn']], ['hak', ['Latn']], ['cdo', ['Latn']], ['kaa', ['Latn']], ['lad', ['Latn']]]); // where place names are recorded in another script than CLDR's
export function scriptsFor(lang) {
  let r = reads.get(lang);
  if (!r) {
    let s = 'Latn';
    try { s = new Intl.Locale(lang).maximize().script || s; } catch { /* not a language tag: Latin */ }
    r = s === 'Jpan' ? ['Jpan', 'Hani'] : s === 'Hans' || s === 'Hant' ? ['Hani'] : s === 'Kore' ? ['Hang'] : [s];
    if (r[0] !== 'Latn') r.push('Latn');
    reads.set(lang, r);
  }
  return r;
}

/**
 * What to show a reader when their language has no name of its own for a place: the first of its local
 * names in a script they read, else its Latin form (always the last of `names`), else whatever there is.
 */
export function fallback(names, lang) {
  if (names.length === 1) return names[0];
  // after a main name in other letters, the last is the Latin form everyone knows; one before it may be a regional language's
  const known = scriptOf(names[0]) !== 'Latn' && scriptOf(names[names.length - 1]) === 'Latn';
  for (const s of scriptsFor(lang)) { if (s === 'Latn' && known) return names[names.length - 1]; for (const n of names) if (scriptOf(n) === s) return n; }
  return names[names.length - 1];
}

// (the first few: Intl turns the tag of one language into that of the group it belongs to)
/** The best of the `have` tags for a wanted one: itself, its script's (zh-TW: zh-Hant), its base language's, or null. */
const KIN = { lah: 'pnb', chm: 'mhr', bua: 'bxr', kok: 'gom', eml: 'egl', no: 'nb', iw: 'he', in: 'id', mo: 'ro', fil: 'tl', prs: 'fa', cmn: 'zh', arb: 'ar', pes: 'fa', sh: 'sr' };
export function matchLang(want, have) {
  const has = new Map([...have].map((t) => [t.toLowerCase(), t]));
  for (const w of [].concat(want)) {
    if (!w) continue;
    const direct = has.get(String(w).toLowerCase());
    if (direct) return direct;
    try {
      let l = new Intl.Locale(w);
      const kin = KIN[l.language];
      if (kin && has.has(kin)) return has.get(kin); // (Intl turns tl back into fil)
      if (kin) l = new Intl.Locale(kin, { script: l.script, region: l.region });
      if (l.language === 'pt' && l.region && l.region !== 'BR' && has.has('pt-pt')) return has.get('pt-pt'); // Angola and Mozambique write as Portugal does
      const m = l.maximize(), hit = has.get(`${m.language}-${m.script}`.toLowerCase());
      if (hit) return hit;
      // the same language in another alphabet is no use to someone who asked for this one; but Serbian is written in both
      if (has.has(m.language) && (m.language === 'sr' || new Intl.Locale(m.language).maximize().script === m.script)) return has.get(m.language);
    } catch { /* not a tag */ }
  }
  return null;
}
