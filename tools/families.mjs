// Sorting a place's names into families: spellings of what is, to the ear, one name.
// Deutschland, Duitsland and Tyskland are one; Germany, Germania and Γερμανία another; Niemcy, Německo; Saksa.
// It compares sounds, not etymologies: close enough to show at a glance how many names a place has.
import anyAscii from 'any-ascii';
import { Converter } from 'opencc-js';
import { fold, scriptOf } from '../lib/text.js';
import { say } from '../lib/say.js';

const simplify = Converter({ from: 't', to: 'cn' });

/** A name in plain Latin letters, near enough to its sound. */
export function roman(s) {
  return anyAscii(s).toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').trim();
}

/** The sound of a name in one language, without its article, its word for "country" or "city", or the grammar on its front. */
export function saying(name, lang, land = false) {
  let s = name.replace(/^(ประเทศ|ປະເທດ|ប្រទេស|กรุง|เมือง|นคร)/u, '').replace(/( ?မြို့တော်| ?မြို့|နိုင်ငံ|ပြည်)$/u, '').replace(/^ال(?=.{3})/u, '');
  if (lang === 'ga' || lang === 'gd') s = s.replace(/^(an t|an |a['’] |na )/i, '').replace(/^([bcdfgmpst])h/i, '$1');
  if (lang === 'cy') s = s.replace(/^(yr|y) /i, '');
  if (lang === 'zu' || lang === 'xh') s = s.replace(/^[iIeE]-?(?=\p{Lu}|[^aeiou])/u, '');
  if (lang === 'rw') s = s.replace(/^U?[Bb]u(?=.{3})/, '');
  // Greek spells sounds it has no letter for with two
  if (lang === 'el') s = s.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').toLowerCase().replace(/γχ/g, 'νχ').replace(/γκ/g, 'g').replace(/γγ/g, 'ng').replace(/μπ/g, 'b').replace(/ντ/g, 'd').replace(/τσ|τζ/g, 'ts').replace(/ου/g, 'u').replace(/[οε]ι|η|υ/g, 'i').replace(/αι/g, 'e');
  // Thai and Lao write some vowels before the consonant they follow
  s = s.replace(/([เแโใไເແໂໃໄ])(.)/gu, '$2$1');
  const abjad = /^(Arab|Hebr)$/.test(scriptOf(s));
  s = roman((lang === 'el' ? null : say(s, lang)) ?? s);
  if (abjad) s = s.replace(/(?<=.)w/g, 'o').replace(/(?<=.)y/g, 'i').replace(/v(?=q|k|s|$)/g, 'o'); // و and ي are vowels as often as consonants
  // for lands, the word for land says nothing about the name: Deutsch-land, Német-ország, Yunani-stan
  return land ? s.replace(/^(gwlad|terra) /, '').replace(/^(.{3,}?)(eteli|orszag|istan|stan|land|lant|landia|maa|guo|gug)$/, '$1') : s;
}

// Consonants by where the mouth makes them; near pairs cost less than far ones. Vowels cost little.
const CLASS = { b: 'P', p: 'P', f: 'P', v: 'P', w: 'P', t: 'T', d: 'T', s: 'S', z: 'S', c: 'S', j: 'S', k: 'K', g: 'K', q: 'K', x: 'K', h: 'H', l: 'R', r: 'R', m: 'M', n: 'N', y: 'I', i: 'I', e: 'E', a: 'A', o: 'O', u: 'U' };
const sound = (s) => s
  .replace(/tsch|tch|ch|sch|sh|zh|cz|sz|dzh|dj|dz|ts|tz|cs/g, 'j').replace(/ph/g, 'f').replace(/th/g, 't').replace(/kh|gh|ck|qu/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
  .replace(/g(?=[eiy])/g, 'j').replace(/ng/g, 'n').replace(/(.)\1+/g, '$1').replace(/ /g, '');
const vowel = (c) => 'IEAOU'.includes(c);
function sub(a, b) {
  if (a === b) return 0;
  if (vowel(a) && vowel(b)) return 0.25;
  const p = a < b ? a + b : b + a;
  if (p === 'KS' || p === 'ST' || p === 'MN' || p === 'HK') return 0.5; // Köln, Cologne; Germany said with a j or a g
  if (p === 'IS' || p === 'PU' || p === 'HS') return 0.5;
  return 1.2;
}
const gap = (c) => (vowel(c) ? 0.25 : c === 'H' ? 0.3 : 0.9);
function distance(a, b) {
  const A = [...a].map((c) => CLASS[c]).filter(Boolean), B = [...b].map((c) => CLASS[c]).filter(Boolean);
  let row = [0]; for (const c of B) row.push(row[row.length - 1] + gap(c));
  for (let i = 0; i < A.length; i++) {
    const next = [row[0] + gap(A[i])];
    for (let j = 0; j < B.length; j++) next.push(Math.min(row[j] + sub(A[i], B[j]), row[j + 1] + gap(A[i]), next[j] + gap(B[j])));
    row = next;
  }
  const weigh = (X) => X.reduce((n, c) => n + (vowel(c) ? 0.25 : 1), 0);
  // the beginning of a word carries it: a different first consonant counts extra
  const head = (X) => X.find((c) => !vowel(c)) ?? 'A';
  return (row[B.length] + (sub(head(A), head(B)) > 0.5 ? 0.5 : 0)) / Math.max(1, (weigh(A) + weigh(B)) / 2);
}

// El Cairo is Cairo, but Los Angeles is Los Angeles everywhere: a name with an article is compared both with it and without.
const ARTICLE = /^(?:(?:el|la|le|les|los|las|lo|il|o|a|os|as|u|i|the|de|den|der|die|das|ta|to) |l['’])(?=.{3})/i;
const bare = (n) => (!n.say && ARTICLE.test(n.name) ? sound(roman(n.name.replace(ARTICLE, ''))) : null);

/** How far apart two names sound: 0 the same, about 0.4 one name in two mouths, 1 and more two names. */
export const apart = (a, la, b, lb) => distance(sound(saying(a, la)), sound(saying(b, lb)));

/**
 * names: [{ name, langs, say? }] → families, each a list of the same objects, biggest first.
 * `say` is a reading in plain letters where the spelling hides it (a kanji name).
 */
export function families(names, { land = false, limit = 0.42 } = {}) {
  const N = names.map((n) => ({ n, s: sound(n.say ?? saying(n.name, n.langs[0], land)), bare: bare(n), han: scriptOf(n.name) === 'Hani' ? simplify(n.name) : null }));
  let groups = [];
  // the same characters are the same name, however each language reads them; so are equal sounds
  const seen = new Map();
  for (const x of N) {
    const g = (x.han && seen.get(x.han)) ?? seen.get(x.s), too = x.n.say ? seen.get(x.s) : null;
    if (too && too !== g) { // 東京 is 东京 by its characters and Tokyo by its sound, and so makes them one
      g.push(...too); groups = groups.filter((h) => h !== too); for (const [k, h] of seen) if (h === too) seen.set(k, g);
    }
    if (g) g.push(x); else groups.push([x]);
    const home = g ?? groups[groups.length - 1];
    if (x.han) seen.set(x.han, home);
    if (!x.han || x.n.say) seen.set(x.s, home);
  }
  const memo = new Map();
  const apart = (s, t) => { const k = s < t ? s + '|' + t : t + '|' + s; let v = memo.get(k); if (v === undefined) memo.set(k, (v = distance(s, t))); return v; };
  const d = (a, b) => Math.min(apart(a.s, b.s), a.bare ? apart(a.bare, b.s) : 9, b.bare ? apart(a.s, b.bare) : 9);
  const link = (g, h) => { let t = 0, best = 9; for (const a of g) for (const b of h) { const v = d(a, b); t += v; if (v < best) best = v; } return (t / (g.length * h.length)) * 0.6 + best * 0.4; };
  let D = groups.map((g, i) => groups.map((h, j) => (j > i ? link(g, h) : 9)));
  for (;;) {
    let bi = -1, bj = -1, b = limit;
    for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) if (D[i][j] < b) { b = D[i][j]; bi = i; bj = j; }
    if (bi < 0) break;
    groups[bi] = groups[bi].concat(groups[bj]); groups.splice(bj, 1); D.splice(bj, 1); for (const r of D) r.splice(bj, 1);
    for (let k = 0; k < groups.length; k++) if (k !== bi) { const v = link(groups[bi], groups[k]); if (k > bi) D[bi][k] = v; else D[k][bi] = v; }
  }
  const size = (g) => g.reduce((n, x) => n + x.n.langs.length, 0);
  return groups.sort((a, b) => size(b) - size(a)).map((g) => g.map((x) => x.n));
}
