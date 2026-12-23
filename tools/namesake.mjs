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
    else if (spelledOut(p, c.name)) { out.dropped.push([p, c.name]); p.names.delete('ru'); }
  }
  return out;
}
