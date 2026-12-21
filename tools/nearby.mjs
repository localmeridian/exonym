// Finding a place's Wikidata item when neither side links to the other: an inhabited place or district with the
// same English name, a few kilometres away. (GeoNames often has two entries, the town and its district;
// Wikidata knows only one of them.)
import { fold } from '../lib/text.js';

const plain = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(/ (District|City|County|Municipality|Town|Subdistrict|Township|Banner)$/i, '').replace(/^(City|Town|Municipality) of /, ''));

/** rows: [item, English label, lat, lon, how many wikis]; places: those without an item → Map(id → item) */
export function nearby(places, rows, km = 15) {
  const by = new Map(), found = new Map();
  for (const r of rows) { const k = plain(r[1]); (by.get(k) ?? by.set(k, []).get(k)).push(r); }
  for (const p of places) {
    const near = new Set([p.name, p.ascii].filter(Boolean).map(plain).flatMap((k) => (k ? by.get(k) ?? [] : [])));
    let best = null, most = -1;
    for (const r of near) if (111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * Math.cos(p.lat * Math.PI / 180)) <= km && r[4] > most) { most = r[4]; best = r[0]; }
    if (best) found.set(p.id, best);
  }
  return found;
}
/** The rows, from the table fetch.mjs downloads: ?i ?n ?c ?l */
export const readRows = (lines) => lines.map(([i, n, c, l]) => { const m = /POINT\(([-\d.]+) ([-\d.]+)\)/i.exec(c); return m && [i.slice(i.lastIndexOf('/') + 1, -1), l.slice(1, l.lastIndexOf('"')), +m[2], +m[1], parseInt(n.replace(/\D/g, ''), 10) || 0]; }).filter(Boolean);
