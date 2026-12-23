// Russian names that only GeoNames has. Some 23,000 were typed in long lists, many of them by a program that knew
// letters and not sounds: Мечаниксвилл for Mechanicsville, Кхакуама for Chakwama. Where Wikidata has the Russian name of
// another town with the same name in the same country, that spelling is used and the old one still finds the place.
// Otherwise a name that is plainly spelt out letter by letter is dropped. We never work out a spelling of our own.
import { apart } from './families.mjs';

const OWN = /^(RU|UA|BY|KZ|KG|UZ|TJ|TM|MD|BG|RS|MK|MN|ME|BA|GE|AM|AZ)$/; // Russian names there have a history, not a transcription
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const key = (p) => p.cc + '|' + p.name.normalize('NFC').toLowerCase();
const PINYIN = /^(?:(?:[bpmfdtnlgkhjqxrzcsyw]|[zcs]h)?(?:[aeiou]{1,3})(?:ng?|r)?['’ ]?)+$/i;

/** Is this Russian name the Latin one letter by letter? Ch is never кх; Chinese has no ж but in чж and for r, and its ng is н. */
export function spelledOut(p, name) {
  const s = plain(p.name), ru = name.toLowerCase();
  if (/ch/.test(s) && /кх/.test(ru) && !/kh|kk|ck|k h/.test(s) && !/mchenry/.test(s)) return true;
  if (/^(US|CA|GB|IE|AU|NZ)$/.test(p.cc)) return (/sh/.test(s) && /сх/.test(ru) && !/s-?h[aeiou]\w*(ham|hill)/.test(s)) || (/(?<!n)gh/.test(s) && /(?<!н)гх/.test(ru)) || (/ph/.test(s) && /пх/.test(ru));
  if (p.cc === 'CN' && p.local.some(([, l]) => l === 'zh-Hans') && p.local.every(([, l]) => /^zh/.test(l)) && PINYIN.test(s) && apart(name, 'ru', p.name, 'en') < 0.6) return (/(?<!ч)ж/.test(ru) && !/r/.test(s)) || /нг|[аоуэ]и/.test(ru.replace(/нг(?=[аоуэ])/g, 'нь')) || /кси|кх/.test(ru);
  return false;
}

const READ = { sch: 'сч', sh: 'ш', ch: 'ч', ck: 'к', ts: 'ц', th: 'с', zh: 'ж', ph: 'ф', wh: 'вх', qu: 'кв', a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'и', z: 'з' };
/** A Cyrillic name down to what a letter-by-letter reader tells apart; Ukrainian, Belarusian and Serbian come out like Russian. */
const bare = (s) => s.toLowerCase().replace(/['’ʼ]/g, '').replace(/дж|ђ|џ/g, 'ж').replace(/[йыіїј]/g, 'и').replace(/[эёє]/g, 'е').replace(/[ьъ]/g, '').replace(/ґ/g, 'г').replace(/ў/g, 'в').replace(/љ/g, 'л').replace(/њ/g, 'н').replace(/тс/g, 'ц').replace(/з/g, 'с').replace(/ю/g, 'у').replace(/я/g, 'иа').replace(/(.)\1+/g, '$1');
const reads = (word, hard) => { const w = hard ? word : word.replace(/c(?=[eiy])/g, 's'); return [w, w.replace(/(?<=[^aeiouy])e$/, ''), w.replace(/(?<=[^aeiouy])es$/, 's')].map((x) => bare(x.replace(/sch|sh|ch|ck|ts|th|zh|ph|wh|qu|[a-z]/g, (y) => READ[y]))); };
// what no English word is read as it is written: Death, Shoals, Pleak, Knob, Whately, Monroe, Dubuque, Haysville, Crownpoint, the e of Lake
const UNREAD = /ea(?!n)|oa|ee|^wh|^wr|^kn|oe$|que|ow(?!a)|[ae]w(?!a)|ay(?=[^aeiou])|ey(?=[^aeiou])|a[bcdfgklmnprstvz]e(?:$|s$|land|ham|field|hill|haven|moor|wood|town|ville|side|view|water)|^[^aeiou]+i[bcdfgklmnpstvz]e$|^eu|ie(?:s|st|f|r|rs|ves)$|dge$/;
const FINE = /^(raymond|gilead|cascade|palisade|agate|marmalade|esplanade|portage|cartage|lake|seward|steward|howard)$/, FOREIGN = /^(san|santa|los|las|la|le|el|de|du|des|del|saint|st|ste|bayou|lac|rio|mesa|villa|sierra|rancho|casa)$/;
const SISTERS = ['uk', 'be', 'bg', 'sr', 'mk', 'tt', 'ce'];
const ASIS = { HI: /^(?:[hklmnpw]?[aeiou])+$/, NZ: /^(?:(?:ng|wh|[hkmnprtw])?[aeiou]+)+$/ }, STRAY_Y = /(?<=[а-яё])ий(?=[бвгдзклмнпрстфхцчшщ])/gi, BULGARIAN = /(?:^|[\s-]|[аеиоуыэюя])ъ|ъ[бвгджзклмнпрстфхцчшщ]/i; // Hawaiian and Māori are read as they are written; ий never comes before a consonant

/** An English name read by its letters: Стагекоач for Stagecoach, Пиерк for Pierce, Клийд for Clyde. Not if a sister language, from another source, says the same. */
export function misread(p, name) {
  if (!/^(US|CA|GB|IE|AU|NZ)$/.test(p.cc)) return false;
  const a = plain(p.name).replace(/['’ʻ‘.]/g, '').split(/[\s–-]+/), b = name.split(/[\s–-]+/), asIs = ASIS[p.cc === 'US' ? p.a1 : p.cc];
  if (a.length !== b.length || a.some((w) => FOREIGN.test(w))) return false;
  return a.some((w, i) => {
    const r = b[i].toLowerCase(), said = bare(r);
    if (w.length < 3 || FINE.test(w) || asIs?.test(w)) return false;
    if (/[^aeiou]y[^aeiou]/.test(w) && r.search(STRAY_Y) >= 0) return true;
    const hard = reads(w, true).includes(said), soft = reads(w, false).includes(said);
    return (hard && !soft) || ((hard || soft) && (UNREAD.test(w) || (/[ae][iy]/.test(w) && /[аеэ]и/.test(r))));
  }) && !agreed(p, name);
}
const agreed = (p, name) => { const f = (s) => bare(s.replace(/[\s–-]/g, '')).replace(/х/g, 'г'); return SISTERS.some((l) => { const c = p.names.get(l); return c && c.src !== 'geonames' && f(c.name) === f(name); }); };

/** places: { name, cc, local, names: Map(language → { name, src, others }) }. Changes them; → { taken, dropped } */
export function namesakes(places) {
  const known = new Map(), out = { taken: [], dropped: [] };
  for (const p of places) { const c = p.names.get('ru'); if (!c || OWN.test(p.cc) || !/^(wikidata|title)$/.test(c.src)) continue; const k = key(p), m = known.get(k) ?? known.set(k, new Map()).get(k); m.set(c.name, (m.get(c.name) ?? 0) + 1); }
  for (const p of places) {
    const c = p.names.get('ru');
    if (!c || c.src !== 'geonames' || OWN.test(p.cc)) continue;
    const m = known.get(key(p)), [best, n] = m ? [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] : [], all = m ? [...m.values()].reduce((a, b) => a + b, 0) : 0;
    const words = (s) => s.split(/[\s-]+/).length;
    if (best && !m.has(c.name) && n / all >= 0.75 && words(best) === words(c.name) && apart(best, 'ru', p.name, 'en') < 0.6 && apart(best, 'ru', c.name, 'ru') < 0.5) { out.taken.push([p, c.name, best]); p.names.set('ru', { ...c, name: best, others: [...new Set([c.name, ...c.others])] }); }
    // Бевърли Хилс was entered as Russian
    else if (spelledOut(p, c.name) || misread(p, c.name) || BULGARIAN.test(c.name)) { out.dropped.push([p, c.name]); p.names.delete('ru'); }
    else if (/^(US|CA|GB|IE|AU|NZ)$/.test(p.cc) && c.name.search(STRAY_Y) >= 0 && agreed(p, c.name)) p.names.set('ru', { ...c, name: c.name.replace(STRAY_Y, 'и'), others: [...new Set([c.name, ...c.others])] }); // Тийндалл, in Ukrainian Тіндалл
  }
  return out;
}
