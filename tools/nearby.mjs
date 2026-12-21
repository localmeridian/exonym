// Finding a place's Wikidata item when neither side links to the other: an inhabited place or district with the
// same English name, a few kilometres away. (GeoNames often has two entries, the town and its district;
// Wikidata knows only one of them.)
import { fold } from '../lib/text.js';

const plain = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(/ (District|City|County|Municipality|Town|Subdistrict|Township|Banner)$/i, '').replace(/^(City|Town|Municipality) of /, ''));

// Written together or apart, or with its rank behind it: Bayan Nur, Bayannur; Kochi, Kōchi-shi
const loose = (s) => plain(s).replace(/ (shi|si|gun|ku|gu|qu|xian|city)$/, '').replaceAll(' ', '');
const latin = /\p{Script=Latin}/u;

/**
 * places: { id, name, ascii, also, lat, lon }, `also` being its other names, separated by commas
 * (for sizeable towns only: a hamlet's other names are often its neighbour's).
 * rows: [item, English label, lat, lon, how many wikis].
 * → Map(id → [item, exact]): the best known, closest and most exactly so called. `exact` is false for one found by a
 * looser spelling or another name, which should not be believed if some other place has that item already.
 */
export function nearby(places, rows) {
  const exact = new Map(), about = new Map(), found = new Map();
  const add = (m, k, r) => { const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); };
  for (const r of rows) { add(exact, plain(r[1]), r); if (r[4] >= 4) { const k = loose(r[1]); if (k.length > 2) add(about, k, r); } }
  for (const p of places) {
    let best = null, most = 0;
    const cos = Math.cos(p.lat * Math.PI / 180), look = (list, km, weight, sure) => {
      for (const r of list ?? []) {
        const d = 111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * cos), worth = d > km ? 0 : r[4] * weight * (d < 2 ? 1 : d < 4 ? 0.5 : 0.25);
        if (worth > most) { most = worth; best = [r[0], sure]; }
      }
    };
    const own = [...new Set([p.name, p.ascii].filter((s) => s && !/[(/]/.test(s)))]; // "Zürich (Kreis 4)" is not Zürich
    for (const k of new Set(own.map(plain))) look(exact.get(k), 15, 1, true);
    for (const k of new Set(own.map(loose))) look(about.get(k), 8, 0.4, false);
    for (const k of new Set((p.also ?? '').split(',').filter((s) => latin.test(s)).map(loose))) look(about.get(k), 5, 0.2, false);
    if (best) found.set(p.id, best);
  }
  return found;
}
/** The rows, from the table fetch.mjs downloads: ?i ?n ?c ?l */
export const readRows = (lines) => lines.map(([i, n, c, l]) => { const m = /POINT\(([-\d.]+) ([-\d.]+)\)/i.exec(c); return m && [i.slice(i.lastIndexOf('/') + 1, -1), l.slice(1, l.lastIndexOf('"')), +m[2], +m[1], parseInt(n.replace(/\D/g, ''), 10) || 0]; }).filter(Boolean);
