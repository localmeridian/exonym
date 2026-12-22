// How a name was made: by its sound, by its meaning, or as a name of its own.
// Нью-Йорк gives the sound of New York; Nueva York translates the New; Bécs is just another name for Wien. To tell, we
// look for the words that place names are built of (new, city, lake, north …) on both sides, in data/words.json, and
// compare the sound of what is left. Where neither is clear, we say so. Names translated whole that no such word explains are listed there too, by place.
import { readFileSync } from 'node:fs';
import { apart } from './families.mjs';
import { fold, scriptOf } from '../lib/text.js';

const { words: WORDS, whole: WHOLE } = JSON.parse(readFileSync(new URL('../data/words.json', import.meta.url), 'utf8'));
const SMALL = new Set('am im an der die das dem den de la las los el al le les du des do da dos das del della di of on upon the in by sur en et e y a o i u nad na pod v ob bei und and d l s ta tal'.split(' '));
const split = (s) => fold(s).split(/[\s\-–·'’ʼʻ,]+/u).filter(Boolean);
const HAN = /^(zh|yue|ja)/;
const RUN = /^(Hani|Jpan|Hira|Kana|Thai|Laoo|Khmr|Mymr|Tibt)$/; // written without spaces between words

const by = new Map(), ever = new Map(); // language → [[word, concept]], longest first; any word → its concepts
for (const [concept, langs] of Object.entries(WORDS)) for (const [tags, list] of Object.entries(langs)) for (const tag of tags.split(' ')) for (const raw of list.split(' ')) {
  const w = fold(raw); (by.get(tag) ?? by.set(tag, []).get(tag)).push([w, concept, raw]); (ever.get(w) ?? ever.set(w, new Set()).get(w)).add(concept);
}
for (const l of by.values()) l.sort((a, b) => b[0].length - a[0].length);

/** The words of a language found in a name, and what is left without them. */
function read(name, tag, wanted) {
  const list = by.get(tag) ?? [], script = scriptOf(name), found = [];
  if (RUN.test(script)) { let s = fold(name); for (const [w, c, raw] of list) if (wanted.has(c) && s.includes(w) && (w.length > 1 || script === 'Hani') && s.length > w.length) { found.push([c, raw]); s = s.replace(w, ''); } return { found, rest: s }; }
  let rest = [];
  for (const t of split(name)) {
    const whole = list.find(([w, c]) => w === t && wanted.has(c)); if (whole) { found.push([whole[1], whole[2]]); continue; }
    let s = t; // words run together: Kap-stadt, Oklahoma-borg
    for (let again = 2; again--;) for (const [w, c, raw] of list) if (wanted.has(c) && w.length > 2 && s.length >= w.length + (found.length ? 0 : 3) && (s.endsWith(w) || s.startsWith(w)) && !found.some((f) => f[0] === c)) { found.push([c, raw]); s = s.endsWith(w) ? s.slice(0, -w.length) : s.slice(w.length); break; }
    if (s.length > 1 || s === t) rest.push(s);
  }
  return { found, rest: rest.filter((t) => !SMALL.has(t)).join(' ') };
}
const NEAR = 0.45;
// Letters tell the sound well enough to call a name another one; other scripts, and names from Chinese, only when it is far off
const far = (name, place) => (/^(Latn|Cyrl|Grek)$/.test(scriptOf(name)) && !INKED.test(place.cc) ? 0.58 : [...name].length < 5 ? 9 : 1);
// Where names were first written in Chinese characters, neighbours keep the characters and read them their own way
const INKED = /^(CN|TW|HK|MO|JP|KR|KP|VN)$/, NOT_INKED = new Set([1835848]); // 首尔 was chosen for the sound of Seoul
function inked(place, x) {
  if (!INKED.test(place.cc) || NOT_INKED.has(place.id)) return false;
  if (x.langs.some((t) => HAN.test(t))) return scriptOf(x.name) === 'Hani';
  const han = place.han, n = han && [...han].length; if (!n || place.cc === 'VN') return false;
  return (x.langs.includes('vi') && x.name.split(' ').length === n && n > 1 && /[^\x00-\x7f]/.test(x.name));
}

/**
 * place: { id or iso, cc, name, local: [[name, tag]], han? }; groups: as families() gives them. For each name, how it was made:
 * '' by its sound (or the very same), '~' another name, '#' the same Chinese characters, '?' not clear, '=' translated whole, or the words translated, as 'New>Nueva', with
 * '+' before them where the rest of the name goes by its sound.
 */
export function made(place, groups) {
  const whole = WHOLE[place.iso ?? place.id], local = place.local.map((l) => l[0]), own = local.some((n) => scriptOf(n) === 'Latn') ? local : [...new Set([...local, place.name])]; // the Latin form helps to compare sounds
  const folded = new Set((local.length ? local : own).map(fold)), home = new Set(groups.filter((g) => g.some((x) => folded.has(fold(x.name)))));
  const parts = own.map((n) => { const raw = n.split(/[\s\-–·'’]+/u).filter(Boolean), t = raw.map(fold); return { n, raw, t, mean: t.map((w) => (t.length > 1 ? ever.get(w) : null)) }; });
  const wanted = new Set(parts.flatMap((p) => p.mean.flatMap((m) => [...(m ?? [])])));
  const less = (p, gone) => p.t.filter((w, i) => !SMALL.has(w) && !(p.mean[i] && [...p.mean[i]].some((c) => gone.has(c)))).join(' ');
  const how = groups.map((g) => g.map((x) => {
    if (folded.has(fold(x.name))) return '';
    if (inked(place, x)) return '#';
    const mine = new Set(split(x.name)); let best = null;
    for (const tag of x.langs) {
      const { found, rest } = read(x.name, tag, wanted); if (!found.length) continue;
      for (const p of parts) {
        const pairs = found.map(([c, raw]) => { const i = p.mean.findIndex((m) => m?.has(c)); return i < 0 ? null : [p.raw[i], raw, c, p.t[i]]; }).filter((f) => f && !mine.has(f[3]) && fold(f[1]) !== f[3]);
        if (pairs.length && !(best?.pairs.length >= pairs.length)) best = { pairs, rest: rest.trim() };
      }
    }
    if (best) return (best.rest && !whole?.means ? '+' : '') + best.pairs.map(([a, raw]) => { const i = x.name.toLowerCase().indexOf(raw); return a + '>' + (i < 0 ? raw : x.name.slice(i, i + raw.length)); }).join(' ');
    if (whole?.means && place.local.every(([n, t]) => apart(n, t, x.name, x.langs[0]) >= NEAR) && !x.langs.some((t) => whole.not?.split(' ').includes(t))) return whole.but && new RegExp(whole.but, 'iu').test(x.name) ? '~' : '=';
    if (home.has(g)) return '';
    // New York City is New York nearly everywhere, and León de los Aldama León: a name may be cut short, and still go by its sound
    const tag = x.langs[0], city = new Set(['city']); let d = 9;
    for (const p of parts) for (const a of new Set([p.n, less(p, city), p.t.filter((w) => !ever.get(w)?.has('city')).join(' '), ...p.t.filter((w, i) => w.length > 3 && !SMALL.has(w) && !p.mean[i])])) if (a) d = Math.min(d, apart(a, p.n === place.name ? 'en' : place.local.find((l) => l[0] === p.n)?.[1] ?? 'en', x.name, tag));
    return d < NEAR || whole?.sound?.split(' ').includes(tag) ? '' : d < far(x.name, place) ? '?' : '~';
  }));
  // what is another name in one spelling is so in all that sound like it
  return how.map((g) => (g.includes('~') && !g.includes('') ? g.map((h) => (h === '?' ? '~' : h)) : g));
}
