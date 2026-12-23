// Names with a consonant that no other name of the place has: Simak for Şırnak (rn read as m), "Board" for Ordu,
// Reliance for Relizane. Somebody, or a program, misread the Latin name on the way into another script.
//   node tools/consonants.mjs [--lang=si,ta] [--min=20000] [--regions]     after a build with --dump, from raw/. Half a minute.
// [+M -N] has an m that nobody has, and lacks the n that all have. Many are right (Ruse is Rusçuk, Lviv is Lwów): read them.
import { createReadStream } from 'node:fs'; import { createInterface } from 'node:readline';
import { apart, roman, saying } from './families.mjs'; import { scriptsFor } from '../lib/text.js';
const opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3), regions = process.argv.includes('--regions');
const only = opt('lang')?.split(','), min = +(opt('min') ?? 0);
// one letter for each place in the mouth. Loosely: all that the spelling could stand for. Strictly: only what it must
const LOOSE = [[/tch|tsch|sch|sh|zh|ch|j|c|x/g, 'SKT'], [/th/g, 'TS'], [/[sz]/g, 'ST'], [/ng/g, 'NK'], [/[bpfvw]/g, 'P'], [/[uo]/g, 'p'], [/[lr]/g, 'L'], [/[td]/g, 'T'], [/[kgq]/g, 'KS'], [/h/g, 'K'], [/n/g, 'NM'], [/m/g, 'MN']];
const STRICT = [[/ng|nk/g, 'N'], [/m(?=[^aeiouybpfvm]|$)|n(?=[bpfvm])/g, ''], [/tch|tsch|sch|sh|zh|ch|j|ts|dz/g, 'S'], [/ph|bh/g, 'P'], [/th|dh/g, 'T'], [/kh|gh/g, 'K'], [/[sz]/g, 'S'], [/[cxwyhv]/g, ''], [/[bpf]/g, 'P'], [/[lr]/g, 'L'], [/[td]/g, 'T'], [/[kgq]/g, 'K'], [/n/g, 'N'], [/m/g, 'M']];
const set = (s, rules) => { for (const [re, to] of rules) s = s.replace(re, to); return new Set(s.replace(/[^A-Z]/g, '')); };
// no r at the end of a Thai syllable, no closing consonants in Chinese
const DROPS = { th: 'L', km: 'L', my: 'LTKSNMP', lo: 'L', ja: 'L', ko: '', dv: '', bo: 'LTKSNMP', dz: 'LTKSNMP', ur: '', fa: '' };
const SKIP = /^(bo|dz|my|shn|chr|iu|sa|dv|lo)$/; // finals that are tones or silent, or names made afresh
// letters that stand for another sound there than in the name's Latin form: Malayalam റ്റ is tt, Hindi ड़ an r, Moroccan ڭ a g; Japanese and
// Korean have no plain h before u, si or ti. Thai writes g with the letter for ng, and v with w or b
const READ = { ml: [[/റ്റ/g, 'ട്ട'], [/ന്റ/g, 'ണ്ട'], [/റ്റ/g, 'ട്ട']], ja: [[/フ(?![ァィェォ])/g, 'ハ'], [/[チツヂヅ]/g, 'テ'], [/[シジ]/g, 'サ']], th: [[/ง/g, 'ก'], [/ญ(?![ะ-ฺเ-ๅ])/g, 'น']], ary: [[/ڭ/g, 'ك']], he: [[/(?<=.)ב/g, 'פ']], ko: [[/치|츠|추|지|즈|주/g, '타']], hi: [[/ड़|ढ़|ड़|ढ़/g, 'र']] };
for (const t of ['ne', 'mr', 'mai', 'bho']) READ[t] = READ.hi;
READ.bn = READ.as = [[/ড়|ঢ়|ড়|ঢ়|ৰ/g, 'র'], [/ঁ/g, '']]; READ.pa = [[/ੜ/g, 'ਰ']]; READ.or = [[/ଡ଼|ଡ଼/g, 'ର']];
const heard = (n, t) => { n = n.replace(CITY, ' ').trim() || n; for (const [re, to] of READ[t] ?? []) n = n.replace(re, to); return n; }; // before the name is put into Latin letters
const CITY = /(?:^|[\s.,-]+)(?:शहर|नगर|सिटी|શહેર|નગર|સિટી|শহর|সিটি|নগর|ਸ਼ਹਿਰ|నగరం|సిటీ|ನಗರ|ಸಿಟಿ|நகரம்|மாநகரம்|சிட்டி|നഗരം|സിറ്റി|නගරය|شہر|سٹی|شهر|ښار|ខេត្ត|ទីរួមខេត្ត|เมือง)(?=$|[\s.,-])/gu;
const out = [], count = {};
for await (const line of createInterface({ input: createReadStream(regions ? 'raw/areas.ndjson' : 'raw/chosen.ndjson') })) {
  const p = JSON.parse(line); if ((p.pop ?? 0) < min) continue;
  const own = new Set((p.local ?? []).map((x) => x[1])), all = Object.entries(p.names).map(([t, v]) => [t, Array.isArray(v) ? v[0] : v]).filter(([t]) => !/^(zh|yue|wuu|hak|nan|gan)/.test(t));
  const part = (n, t, read) => { // of a region, the word that is its name, without "province"
    n = saying(read ? heard(n, t) : n, t, regions); if (!regions) return n;
    const w = n.split(/[\s-]+/); return w.length < 2 ? n : w.reduce((a, b) => (apart(b, t, p.name, 'en') < apart(a, t, p.name, 'en') ? b : a)); };
  const refs = [p.name, ...(p.local ?? []).map((x) => x[0]), ...all.filter(([t]) => /^(Latn|Cyrl|Grek)$/.test(scriptsFor(t)[0])).map((x) => x[1])].filter((n) => !/\p{Script=Han}/u.test(n));
  const loose = refs.map((n) => set(roman(n.replace(/\s*\(.*/, '')), LOOSE)), strict = refs.map((n) => set(roman(n), STRICT)), any = new Set(loose.flatMap((s) => [...s])); if (refs.length < 2) continue;
  const always = [...'PMNLTKS'].filter((c) => strict.filter((s) => s.has(c)).length >= 0.95 * strict.length);
  for (const [t, n] of all) {
    if (own.has(t) || SKIP.test(t) || scriptsFor(t)[0] === 'Latn' || (only && !only.includes(t)) || refs.includes(n) || /\p{Script=Han}/u.test(n)) continue;
    const word = part(n, t), read = part(n, t, true), other = set(roman(read), STRICT), can = set(`${roman(word)} ${roman(read)}`, LOOSE); // a letter read either way
    const mine = [...set(roman(word), STRICT)].filter((c) => other.has(c)), more = [...mine].filter((c) => !any.has(c)), less = always.filter((c) => !can.has(c) && !(DROPS[t] ?? '').includes(c));
    if (!more.length && !(less.length && regions) && less.length < 1) continue;
    (count[t] ??= 0); count[t]++; out.push([more.length ? 1 : 0, p.pop ?? 0, `${t} ${n} | ${p.name} ${p.cc ?? p.code} ${p.id} ${p.pop ?? ''} [${more.map((c) => '+' + c).join('')}${less.map((c) => '-' + c).join('')}] ${roman(word)}`, more.length + less.length]);
  }
}
out.sort((a, b) => b[0] - a[0] || b[1] - a[1]);
console.log(out.length, 'of them with one nobody has', out.filter((o) => o[0]).length, JSON.stringify(count)); for (const o of out) console.log(o[2]);
