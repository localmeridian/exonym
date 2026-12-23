// Which names in a regional language are really its own.
//
// Most of what is recorded for these languages is the national language's name, copied by a program for tens of
// thousands of places, and saying that Sicilian calls Springfield "Springfield" tells nobody anything. So a name is
// kept if it is a spelling no national language has, for a place its speakers would speak of: one near them, or one
// known widely. At home the same spelling counts too, where there is an article by that name in the language.
import { LANGUAGES, atHome } from './languages.mjs';

const NATIONAL = LANGUAGES.filter((l) => !l.regional).flatMap((l) => l.from);
const plain = (s) => s.normalize('NFC').toLowerCase().replace(/[ʻʼ‘’`ʿʾ]/g, "'").replace(/[-‐–]/g, ' ').replace(/\s+/g, ' ').trim();
const bare = (s) => s.replace(/\s*[(（[].*$/u, '').replace(/\s*[,،、，;].*$/u, '');
const RAD = Math.PI / 180, KNOWN = 80; // so many Wikipedias write about it

function away(p, l) {
  return Math.min(...l.at.map(([lat, lon]) => { let d = Math.abs(lon - p.lon); if (d > 180) d = 360 - d; return 111 * Math.hypot(lat - p.lat, d * Math.cos((lat + p.lat) / 2 * RAD)); }));
}

const FROM = new Map(LANGUAGES.map((l) => [l.tag, l.from]));
/** Every spelling the national languages have for a place, but for those lent by an entry beside it. */
export function national(p) {
  const set = new Set([p.name, p.ascii].filter(Boolean).map(plain));
  for (const [tag, c] of p.names) { if (p.lent && FROM.get(tag)?.some((f) => p.lent.has(f))) continue; set.add(plain(c.name)); for (const o of c.others) set.add(plain(bare(o))); }
  if (p.labels) for (const c of NATIONAL) if (p.labels[c] && !p.lent?.has(c)) set.add(plain(bare(p.labels[c])));
  return set;
}

/** Is this the language's own name for the place? `c` is what choose() found, `known` what national() did. */
export function itsOwn(p, l, c, known) {
  if (c.src === 'exonym') return true;
  if (/^\p{L}+:\p{L}|^\p{Ll}{4,} | (?:County|District|Subdistrict|Township|Municipality)$/u.test(c.name)) return false; // Category:Delhi; what kind of place it is
  const s = plain(c.name), home = atHome(l, p);
  if (known.has(s)) return home && c.sure;
  if (!home && !p.area && (p.links ?? 0) < KNOWN && away(p, l) > (l.reach ?? 400)) return false;
  // a national name with a word more is that name with its kind: Kota Palembang, Comuna Mădăras
  const words = s.split(' '), long = (n) => plain(n).split(' ').length, usual = p.fix?.en && p.area ? Math.max(long(p.fix.en), long(p.name)) : long(p.names.get('en')?.name ?? p.name);
  if (words.length > usual) for (let i = 0; i < words.length; i++) for (let j = i + 1; j <= words.length; j++) if (j - i < words.length && j - i >= usual && known.has(words.slice(i, j).join(' '))) return false;
  return true;
}
