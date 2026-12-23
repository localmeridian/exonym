// Names read letter by letter, or as if they were English, on their way into another script.
//
// Names of Chinese, Vietnamese, Maltese … towns in other scripts, where a program read x, q and zh letter by letter: Hindi
// क्सीणगतां "ksinagatan" for Xiangtan, Telugu జహుచెంగ్ "jahucheng" for Zhucheng. In Pinyin x is near sh, q near ch and zh near j.
//
// What counts as wrong was settled by what people write in each language's Wikipedia, not by the sound alone: Kannada does
// write ಕ್ಸಿ for Xi, and Telugu క్వింగ్, Hindi किंग and Tamil குயிங் for Qing are as common as names closer to the Chinese. Nobody
// writes क्सी in Hindi (1 article, against 49 with शी); so a rule here needs that count, for each language it is given.
const INDIC = { hi: 0x900, mr: 0x900, ne: 0x900, new: 0x900, sa: 0x900, mai: 0x900, bho: 0x900, gom: 0x900, bn: 0x980, as: 0x980, pa: 0xa00, gu: 0xa80, or: 0xb00, te: 0xc00, ml: 0xd00 };
// ks: x read as ks. k and ch, only where q is never read as k: the letters for k, and those that q could rightly be
const READ = {
  ta: { ks: /க்[ஸசஷ]/ }, el: { ks: /ξ|(?<!γ)κσ/, k: 'κ', ch: /τσ|σ/ }, th: { ks: /ก์?[ซส]|เอ็กซ/, k: '[กคข]', ch: /[ฉชจซส]/ },
  ko: { ks: /크[스시사]|엑스/, k: '[카-킿]', ch: /[차-칳]/ }, he: { ks: /קס/, k: 'ק', ch: /[צץשסז]/ },
};
for (const [tag, base] of Object.entries(INDIC)) {
  const c = (n) => String.fromCodePoint(base + n);
  READ[tag] = { ks: new RegExp(`${c(0x15)}${c(0x4d)}[\\u200c\\u200d ]*[${c(0x36)}-${c(0x38)}]`), zh: new RegExp(`[${c(0x1c)}${c(0x1d)}]${c(0x3c)}?${c(0x39)}`),
    ...(tag === 'mr' && { k: '[कख]', ch: /[च-झश-स]/ }),
    // zh is one sound, never z and h with a vowel between. A Hindi n is not said at the back of the mouth in a Chinese name, unless a letter said there comes next
    n: tag === 'hi' ? /\u0923(?!\u094d[\u091f-\u0922])/ : null };
}
const X_IS_SH = /^(CN|VN|MT|MZ)$/, X_IS_KS = /^(GR|CY|US|CA|GB|AU|NZ|IE|ZA|DE|FR|IT|LA)$/; // Xanten, Xenia; Pakxan is Pak-san
const plain = (s) => (s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// Where every letter of the Latin name is said, an e at the end is no silent one and an I at the start no "eye": Marathi डेट
// "date" for the Japanese town of Date, Telugu రైజ్ for Rize in Turkey. Not Polish -ice, which Bengali and Nepali do write -is
const ALL_SAID = /^(JP|ID|PH|MY|MZ|TR|KE|TZ|UG|SI|HR|BA|RS)$/;
const EYE = { hi: /^आ[यई](?!य)/, mr: /^आ[यई](?!य)/, ne: /^आइ/, bn: /^আই/, pa: /^ਆਈ/, gu: /^આ[ઇઈ]/, ta: /^ஐ/, te: /^ఐ/, kn: /^ಐ/, ml: /^ഐ/ };
const BASE = { ...INDIC, kn: 0xc80, ta: 0xb80 };
function asEnglish(s, tag, place) {
  const base = BASE[tag], latin = plain(place.name), en = plain(place.labels?.en ?? place.name);
  if (!base || !ALL_SAID.test(place.cc) || !/^[a-z'-]+$/.test(latin) || en !== latin || latin === 'belgrade') return false; // which is the English name, and English is Eldama Ravine
  if (/^i[^aeiou\W]/.test(latin) && EYE[tag]?.test(s)) return true;
  if (!/[^aeiouc\W]e$/.test(latin)) return false;
  const last = s.replace(/[\u200c\u200d]+$/u, '').normalize('NFD').at(-1).codePointAt(0) - base;
  return last === 0x4d || last === 0x3c || (last >= 0x15 && last <= 0x39 && last !== 0x2f); // a bare consonant, or one with its vowel struck out
}

/** Was the name read letter by letter, in a way that the place's own name never is? */
export function byLetter(s, tag, place) {
  if (asEnglish(s, tag, place)) return true;
  const r = READ[tag]; if (!r) return false;
  const n = (tag === 'ko' ? s.normalize('NFC') : s.normalize('NFD')).toLowerCase(), latin = [plain(place.labels?.en), plain(place.name)], has = (re) => latin.some((l) => re.test(l));
  // in Guangxi the k may belong to the ng before it: Greek Κουανγκ-σί
  if (X_IS_SH.test(place.cc) && has(tag === 'el' ? /x/ : /(?<!ng)x/) && r.ks.test(n)) return true;
  // elsewhere only where a word begins so: Xalapa, but not the end of São Félix do Xingu's second word
  if (!X_IS_KS.test(place.cc) && has(/(^|[\s-])x/) && new RegExp(`(^|[\\s-])(\\p{L}\\p{M}*)?(${r.ks.source})`, 'u').test(n)) return true;
  if (place.cc !== 'CN') return false;
  if (r.k && has(/q[iu]/) && new RegExp(r.k).test(n) && (!r.ch.test(n) || (latin.every((l) => /^q[iu]/.test(l)) && new RegExp('^' + r.k).test(n)))) return true;
  return !!(r.zh && has(/zh/) && r.zh.test(n)) || !!r.n?.test(n);
}
