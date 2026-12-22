// Names that belong to some other place, or to nothing. In these languages most towns abroad were labelled in long
// lists, by machine or by the row, with no article behind them: one slip and Ulaanbaatar is called Ufa, or Colchester
// Willington; a word is translated ("The Rock", "Of"); a prank goes unnoticed. They have few old names of their own for
// towns far away, so a name that sounds like none of the place's others is dropped, unless it is the title of an
// article or is spoken there. A reader then sees the name in Latin letters, which is at least the right place.
import { apart } from './families.mjs';
import { scriptOf } from '../lib/text.js';

const LISTED = ['ta', 'te', 'kn', 'ml', 'bn', 'as', 'gu', 'mr', 'ne', 'hi', 'pa', 'or', 'ur', 'si', 'th', 'lo', 'km', 'my', 'am', 'ko', 'ja'];
const UNLIKE = 0.7, FAR = 1; // Urdu leaves out most vowels, and in a name of a few letters one more or less counts for much

/** A name, and its parts: Rosemont of Rosemont–La Petite-Patrie, Palmira of Palmira Valle del Cauca. */
const parts = (name, lang) => [[name, lang], ...(/[\s–/-]/.test(name) ? name.split(/[\s–/-]+/).filter((x) => x.length > 2).map((x) => [x, lang]) : [])];

/** p.names: Map(language → { name, src, sure }); p.local: [[name, language]]. → the languages whose name is a stranger. */
export function strangers(p) {
  const spoken = new Set(p.local.map(([, l]) => l)), out = [];
  let known;
  for (const l of LISTED) {
    const c = p.names.get(l);
    if (!c || c.sure || c.src === 'exonym' || c.src === 'cldr' || spoken.has(l) || scriptOf(c.name) === 'Hani') continue;
    known ??= [[p.name, 'en'], ...p.local, ...(p.names.has('en') ? [[p.names.get('en').name, 'en']] : [])].flatMap(([n, t]) => parts(n, t));
    const short = p.name.length <= 4, far = l === 'ur' || short ? FAR : UNLIKE;
    const mine = parts(/^(bn|as)$/.test(l) ? c.name.normalize('NFC').replace(/ও(য়|য়)(?=\p{M}|\p{L})/gu, 'ভ') : c.name, l), unlike = (list) => list.every(([n, t]) => mine.every(([m]) => apart(m, l, n, t) > far));
    if (!unlike(known)) continue;
    // a former or a second name that others use too: Nelspruit for Mbombela
    const others = [...p.names].filter(([t]) => t !== l && !LISTED.includes(t)).flatMap(([t, o]) => [o.name, ...o.others.slice(0, 6)].map((n) => [n, t]));
    if (unlike([...others, ...(p.alts ?? []).filter((a) => a[0] !== l).map((a) => [a[1], a[0] || 'en'])])) out.push(l);
  }
  return out;
}
