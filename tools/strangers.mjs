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

/** An English name read letter by letter by a program that never heard it: Хатхерлеигх for Hatherleigh, போரூக்ஹ் for -borough,
 *  Кервиле for Kerrville. A g and an h that meet in the middle (Bingham) are both sounded. In Bulgarian й never follows a consonant. */
const ENGLISH = /^(GB|IE|US|CA|AU|NZ)$/, SPELT = { ta: /க்ஹ்/, gu: /ઘ/, te: /ఘ/, ur: /گھ/ }, MUTE = /[bcdfghjklmnprstvwz]e$/;
const SOUNDED = { ta: /[ேெ]$/, te: /[ేె]$/, kn: /[ೇೆ]$/, ml: /[േെ]$/, hi: /े$/, mr: /े$/, bn: /ে$/, gu: /ે$/, pa: /ੇ$/, si: /[ෙේ]$/, ur: /ے$/, ar: /(فيلي|دالي)$/ };
export function spelt(p, l, name) {
  if (l === 'bg' && /[бвгджзклмнпрстфхцчшщ]й/iu.test(name)) return true;
  if (!ENGLISH.test(p.cc)) return false;
  const s = p.name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), gh = /(?<!n|\b)gh(?!a[mn]?\b|ol|ull)|igham/;
  if (l === 'bg') return (/гх/.test(name) && gh.test(s)) || (/тх/i.test(name) && /th(?!am)/.test(s)) || (/пх/.test(name) && /ph(?!ill\b|ook)/.test(s)) || (/[бвгджзклмнпрстфхцчш]е$/.test(name) && MUTE.test(p.name)) || (UNREAD.test(s) && !MAORI.test(s) && single(name.toLowerCase()) === letters(p.name));
  // Rochda-lay. In India -ville is commonly written so (నాష్‌విల్లే), and that is a usage, not a slip
  if ((/^(ar|ur)$/.test(l) ? /(ville|dale|stone|stoke|bridge)$/ : /(dale|stone|stoke|bridge)$/).test(s) && SOUNDED[l]?.test(name)) return true;
  return !!SPELT[l]?.test(name) && gh.test(l === 'ta' ? s : s.replace(/burgh/g, ''));
}

const LETTER = { sh: 'ш', ch: 'ч', ck: 'к', ts: 'ц', zh: 'ж', a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'кс', y: 'й', z: 'з' };
const single = (s) => s.replace(/(.)\1/g, '$1');
/** The Latin name letter for letter, as that program wrote it: Лакехилс for Lakehills. */
export const letters = (s) => single(single(s.toLowerCase().normalize('NFD').replace(/\p{M}|['’.]/gu, '')).replace(/sh|ch|ck|ts|zh|[a-z]/g, (x) => LETTER[x]));
// what no English name is read as it is written: ea, oo, -ey, the e of Lake; Māori is read as it is written
const UNREAD = /[eo]a|ee|oo|ou|ow|ie(?!l?d?$)|oe|ue|ui|ey|ay|ew|aw|c[eiy]|wh|qu|sch|wr|kn|j|[aeiou][bcdfgklmnprstvz]e(?:land|ham|field|hill|haven|moor|man\b|mead|wood|town|market|s\b)/, MAORI = /^(?:(?:ng|wh|[hkmnprtw])?[aeiou]+)+$/;

/** p.names: Map(language → { name, src, sure }); p.local: [[name, language]]. → the languages whose name is a stranger. */
export function strangers(p) {
  const spoken = new Set(p.local.map(([, l]) => l)), out = [];
  let known;
  for (const l of LISTED) {
    const c = p.names.get(l);
    if (!c || c.sure || c.src === 'exonym' || c.src === 'cldr' || spoken.has(l) || scriptOf(c.name) === 'Hani') continue;
    if (spelt(p, l, c.name)) { out.push(l); continue; }
    known ??= [[p.name, 'en'], ...p.local, ...(p.names.has('en') ? [[p.names.get('en').name, 'en']] : [])].flatMap(([n, t]) => parts(n, t));
    const short = p.name.length <= 4, far = l === 'ur' || short ? FAR : UNLIKE;
    const mine = parts(/^(bn|as)$/.test(l) ? c.name.normalize('NFC').replace(/ও(য়|য়)(?=\p{M}|\p{L})/gu, 'ভ') : c.name, l), unlike = (list) => list.every(([n, t]) => mine.every(([m]) => apart(m, l, n, t) > far));
    if (!unlike(known)) continue;
    // a former or a second name that others use too: Nelspruit for Mbombela
    const others = [...p.names].filter(([t]) => t !== l && !LISTED.includes(t)).flatMap(([t, o]) => [o.name, ...o.others.slice(0, 6)].map((n) => [n, t]));
    if (unlike([...others, ...(p.alts ?? []).filter((a) => a[0] !== l).map((a) => [a[1], a[0] || 'en'])])) out.push(l);
  }
  for (const l of ['bg', 'ar']) { const c = p.names.get(l); if (c && (!c.sure || l === 'ar') && c.src === 'wikidata' && spelt(p, l, c.name)) out.push(l); } // in Arabic the one source copied the other
  return out;
}
