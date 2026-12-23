// Finding a place's Wikidata item when neither side links to the other: an inhabited place or district with the
// same English name, a few kilometres away. (GeoNames often has two entries, the town and its district;
// Wikidata knows only one of them.)
import { fold } from '../lib/text.js';
import { apart } from './families.mjs';

const plain = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(/ (District|City|County|Municipality|Town|Subdistrict|Township|Banner)$/i, '').replace(/^(City|Town|Municipality) of /, ''));

// Written together or apart, or with its rank behind it: Bayan Nur, Bayannur; Kochi, Kōchi-shi
const loose = (s) => plain(s).replace(/ (shi|si|gun|ku|gu|qu|xian|city)$/, '').replaceAll(' ', '');
const latin = /\p{Script=Latin}/u;

// Spelt otherwise but said the same (Alampālaiyam, Alampalayam; Thívai, Thiva), without the words for what kind of place it is
const KIND = /\b(district|city|county|municipality|town|village|subdistrict|township|banner|shi|si|gun|ku|gu|qu|xian|dong|ri|ni|eup|up|myeon|zhen|xiang|ban|phumi|khum|amphoe|tambon|al|el|ad|ar|as|at|az|ash|an)\b/g;
const heard = (s) => { const f = fold(s.replace(/\s*[(,].*$/, '')); return f.replace(KIND, ' ').replace(/\s+/g, ' ').trim() || f; };
const digits = (s) => (s.match(/\d+/g) ?? []).join(); // Sector 12 and Sector 21 sound alike once their numbers are gone
const letters = (s) => s.replace(/[^a-z\d]/g, '');
// where everyone spells sounds out by one rule, another letter is another place: Yamada and Yamato, Dengzhou and Tengzhou
const ROMANISED = (p) => p.cc === 'JP' || (p.cc === 'CN' && !['13', '14', '20'].includes(p.a1));
const NEAR = 3, SAME = 0.1, AHEAD = 0.1; // of 860 known places tried in Asia and Africa, this found 95%; most of the rest have two items

/**
 * places: { id, name, ascii, also, lat, lon, cc, a1 }, `also` being its other names, separated by commas
 * (for sizeable towns only: a hamlet's other names are often its neighbour's).
 * rows: [item, English label, lat, lon, how many wikis].
 * → Map(id → [item, exact]): the best known, closest and most exactly so called. `exact` is false for one found by a
 * looser spelling or another name, which should not be believed if some other place has that item already.
 */
export function nearby(places, rows) {
  const exact = new Map(), about = new Map(), found = new Map();
  const add = (m, k, r) => { const a = m.get(k); if (a) a.push(r); else m.set(k, [r]); };
  for (const r of rows) { add(exact, plain(r[1]), r); if (r[4] >= 4) { const k = loose(r[1]); if (k.length > 2) add(about, k, r); } }
  const grid = new Map(), cell = (lat, lon) => Math.floor(lat * 20) + ',' + Math.floor(lon * 20); // a twentieth of a degree, 5.5 km
  for (const r of rows) add(grid, cell(r[2], r[3]), r);
  const alike = (p, cos) => {
    const name = heard(p.name), wide = Math.ceil(NEAR / 5.5 / Math.max(0.1, cos)), by = [];
    if (name.replace(/\W/g, '').length < 4 || /[(/]/.test(p.name)) return null;
    for (let i = -1; i <= 1; i++) for (let j = -wide; j <= wide; j++) for (const r of grid.get(cell(p.lat + i / 20, p.lon + j / 20)) ?? []) {
      const km = 111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * cos), other = heard(r[1]);
      if (km <= NEAR && other && digits(name) === digits(other) && !(ROMANISED(p) && letters(name) !== letters(other))) by.push([apart(name, 'en', other, 'en'), km, r[0], r[4]]);
    }
    by.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const close = name.length < 6 ? 0.03 : SAME; // Kami is not Kama
    // the town and its district, spelt two ways (Jandairis, Jindires), are no reason to give up: the one far better known
    if (by[0]?.[0] <= close) {
      const tied = by.filter((b) => b[0] - by[0][0] < AHEAD).sort((a, b) => b[3] - a[3]);
      if (tied.length > 1 && tied.every((b) => b[0] <= close) && tied[0][3] >= 2 * tied[1][3]) return [tied[0][2], false];
    }
    const [first, second] = by;
    return first && first[0] <= close && (!second || second[0] - first[0] >= AHEAD) ? [first[2], false] : null;
  };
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
    best ??= alike(p, cos);
    if (best) found.set(p.id, best);
  }
  return found;
}
/** The rows, from the table fetch.mjs downloads: ?i ?n ?c ?l */
export const readRows = (lines) => lines.map(([i, n, c, l]) => { const m = /POINT\(([-\d.]+) ([-\d.]+)\)/i.exec(c); return m && [i.slice(i.lastIndexOf('/') + 1, -1), l.slice(1, l.lastIndexOf('"')), +m[2], +m[1], parseInt(n.replace(/\D/g, ''), 10) || 0]; }).filter(Boolean);

// A town and the district around it often share a name, and GeoNames' or Wikidata's link may lead to the wider one:
// Neuquén to its province, Savar to its upazila.
const AREA = / (Province|County|Prefecture|District|Region|Governorate|Department|Municipality|Partido|Canton|Subdistrict|Township|Division|Regency|Commune|Upazila|Tehsil|Taluka?|Raion|State|Parish)$/i;
// and the block, or the seat in a parliament, that a town lends its name to: Karibib was joined to its constituency
const OFFICE = / (Mandal|Block|(?:Vidhan Sabha |(?:Legislative )?Assembly |Lok Sabha )?Constituency)$/i, wider = (s) => AREA.test(s) || OFFICE.test(s);
/**
 * places: { id, name, lat, lon, cc, a1 }; itemsOf(id): the items it may be joined to; rows as above.
 * → Map(id → item): the town's own entry, for a place that may be joined to an area of the same name.
 */
export function townsOf(places, itemsOf, rows) {
  const label = new Map(rows.map((r) => [r[0], r[1]])), grid = new Map(), cell = (lat, lon) => Math.floor(lat * 20) + ',' + Math.floor(lon * 20), found = new Map();
  for (const r of rows) if (r[4] >= 3 && !wider(r[1])) { const k = cell(r[2], r[3]), a = grid.get(k); if (a) a.push(r); else grid.set(k, [r]); }
  for (const p of places) {
    if (wider(p.name)) continue;
    const mine = [...itemsOf(p.id) ?? []]; if (!mine.some((q) => wider(label.get(q) ?? ''))) continue;
    const cos = Math.cos(p.lat * Math.PI / 180), wide = Math.ceil(NEAR / 5.5 / Math.max(0.1, cos)); let best = null, most = 0;
    for (let i = -1; i <= 1; i++) for (let j = -wide; j <= wide; j++) for (const r of grid.get(cell(p.lat + i / 20, p.lon + j / 20)) ?? []) {
      const same = letters(heard(p.name)) === letters(heard(r[1])), weight = r[4] + (same ? 1000 : 0); // Tromsø before Troms
      if (weight <= most || (ROMANISED(p) && !same) || 111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * cos) > NEAR || /constituency|-\d+$/i.test(r[1]) || digits(p.name) !== digits(r[1])) continue;
      if (apart(heard(p.name), 'en', heard(r[1]), 'en') <= SAME) { best = r[0]; most = weight; }
    }
    if (best) found.set(p.id, best);
  }
  return found;
}
// What stands in or beside a town and is called after it. Not "beach", "bay" or "port": a town is often called that itself
const SITE = /(?<![\p{L}\p{M}])(station|stop|halt|airport|airfield|abbey|priory|monastery|convent|cathedral|castle|schloss|palace|manor|house|hall|tower|fortress|citadel|camp|prison|circuit|racecourse|stadium|power plant|mine|museum|park|river|falls|battle|massacre)(?![\p{L}\p{M}])/giu;
/** Is the entry about something in the town and not the town? Cluny Abbey, for Cluny; not Battle, for Battle. */
export const isSite = (label, name) => { const own = fold(name); return [...(label ?? '').replace(/\s*[(,].*$/, '').matchAll(SITE)].some((m) => !own.includes(fold(m[0]))); };
/**
 * A town joined to its abbey, its castle, its station or the camp beside it (Cluny, Fossoli, Orchard), when it has an entry too:
 * places: { id, name, lat, lon }; labelsOf(id): what the items it may be joined to are called in English; rows as above.
 * → Map(id → the town's own entry): of the very same name, within 3 km, the best known.
 */
export function besideSite(places, labelsOf, rows) {
  const grid = new Map(), cell = (lat, lon) => Math.floor(lat * 20) + ',' + Math.floor(lon * 20), found = new Map(), far = 3;
  const lost = places.filter((p) => (labelsOf(p.id) ?? []).some((l) => isSite(l, p.name))); if (!lost.length) return found;
  for (const r of rows) { const k = cell(r[2], r[3]), a = grid.get(k); if (a) a.push(r); else grid.set(k, [r]); }
  for (const p of lost) {
    const cos = Math.max(0.1, Math.cos(p.lat * Math.PI / 180)), wide = Math.ceil(far / 5.5 / cos); let best = null;
    for (let i = -1; i <= 1; i++) for (let j = -wide; j <= wide; j++) for (const r of grid.get(cell(p.lat + i / 20, p.lon + j / 20)) ?? [])
      if (whole(r[1]) === whole(p.name) && 111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * cos) <= far && (!best || r[4] > best[4])) best = r;
    if (best) found.set(p.id, best[0]);
  }
  return found;
}
/**
 * A village and the commune around it are two entries under one name, and the languages are shared out between them
 * (Cristești, Pillpinto). Every entry of the very same name within 8 km, the best known first: for the languages a place's own
 * entry lacks, and no others. Not where one spelling in our letters may stand for two names: Chinese, Japanese, Korean, Vietnamese.
 * → Map(id → [items]), its own among them.
 */
export function namesakes(places, rows) {
  const found = new Map(), step = 0.1, far = 8, cell = (lat, lon) => Math.floor(lat / step) + ',' + Math.floor(lon / step), key = (s) => whole(s.replace(/\s*[(,].*$/, '').replace(AREA, '')), grid = new Map();
  for (const r of rows) if (r[4] >= 5) { const at = cell(r[2], r[3]) + key(r[1]), a = grid.get(at); if (a) a.push(r); else grid.set(at, [r]); }
  for (const p of places) {
    if (/^(CN|TW|HK|MO|JP|KR|KP|VN)$/.test(p.cc) || /[(/]/.test(p.name)) continue;
    const cos = Math.max(0.1, Math.cos(p.lat * Math.PI / 180)), high = Math.ceil(far / 111 / step), wide = Math.ceil(far / 111 / step / cos), k = key(p.name), near = [];
    if (k.length < 2) continue;
    for (let i = -high; i <= high; i++) for (let j = -wide; j <= wide; j++) for (const r of grid.get(cell(p.lat + i * step, p.lon + j * step) + k) ?? [])
      if (111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * cos) <= far) near.push(r);
    if (near.length) found.set(p.id, near.sort((a, b) => b[4] - a[4]).slice(0, 3).map((r) => r[0]));
  }
  return found;
}
/**
 * GeoNames has given many a suburb the people of the whole city (East Chattanooga, Tempe Junction), and has some towns
 * twice, spelt two ways (Shertallai, Cherthala). Told by a little-known place with nearly the population of a well-known one
 * beside it, and nearly its name.
 * places: { id, name, lat, lon, cc, a1, pop, links } → { suburbs: Map(id → the city's id), twice: Map(id → the other's id) }
 */
export function borrowed(places) {
  const grid = new Map(), step = 0.1, cell = (lat, lon) => Math.floor(lat / step) + ',' + Math.floor(lon / step), suburbs = new Map(), twice = new Map();
  for (const p of places) if (p.pop >= 5000 && p.links >= 10) { const k = cell(p.lat, p.lon), a = grid.get(k); if (a) a.push(p); else grid.set(k, [p]); }
  for (const p of places) {
    if (p.pop < 5000 || p.links >= 5) continue;
    const cos = Math.max(0.1, Math.cos(p.lat * Math.PI / 180)), wide = Math.ceil(10 / 111 / step / cos), words = heard(p.name).split(' ');
    for (let i = -1; i <= 1; i++) for (let j = -wide; j <= wide; j++) for (const r of grid.get(cell(p.lat + i * step, p.lon + j * step)) ?? []) {
      const km = 111 * Math.hypot(r.lat - p.lat, (r.lon - p.lon) * cos); if (r === p || r.cc !== p.cc || km > 10 || Math.abs(Math.log(r.pop / p.pop)) > 0.25) continue;
      const city = heard(r.name).split(' ');
      if (city.length < words.length && city.every((w) => words.includes(w))) suburbs.set(p.id, r.id);
      else if (km <= 3.5 && r.a1 === p.a1 && digits(p.name) === digits(r.name) && !/village/i.test(p.name + r.name) && !(ROMANISED(p) && letters(heard(p.name)) !== letters(heard(r.name))) && apart(heard(p.name), 'en', heard(r.name), 'en') <= SAME) twice.set(p.id, r.id);
    }
  }
  return { suburbs, twice };
}
/**
 * Places joined to one item. Either a town is here twice (Changhua and Chang-hua; Breu Branco, and again 26 km off as a seat with
 * nobody in it), or one of them has another's names, and now and then its people: Reinach in Aargau those of Reinach by Basel.
 * `where`: the item's positions; `called`: its name; `fixed`: corrected by hand, so left alone.
 * Gives twice (id → the one to keep), astray (not the item's), copied (whose population is the other's).
 */
export function sharing(places, where, called, fixed = () => false) {
  const groups = new Map(), twice = new Map(), astray = new Set(), copied = new Set();
  for (const p of places) if (p.q) { const k = p.cc + p.q, g = groups.get(k); if (g) g.push(p); else groups.set(k, [p]); }
  const km = (a, b) => 111.2 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180)), saint = (s) => heard(s).replace(/\bst\b/g, 'saint');
  const like = (a, b, most = SAME) => digits(a) === digits(b) && apart(saint(a), 'en', saint(b), 'en') <= most;
  const within = (a, b) => { const x = heard(a).split(' '), y = heard(b).split(' '); return x.every((w) => y.includes(w)) || y.every((w) => x.includes(w)); };
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const spots = where(g[0].q) ?? [], off = (p) => Math.min(...spots.map((w) => km(p, w))), title = called(g[0].q) ?? '', kept = [];
    for (const p of g.sort((a, b) => fixed(b) - fixed(a) || b.pop - a.pop || a.id - b.id)) {
      const same = kept.find((o) => {
        const d = km(o, p), most = Math.max(o.pop, p.pop), r = most ? Math.min(o.pop, p.pop) / most : 0, sound = like(o.name, p.name), one = most && !r;
        if (fixed(o) && fixed(p)) return false;
        return (sound && (d < 1 || (d < 3 && (one || r > 0.2)) || (d < 10 && r > 0.5))) // under two spellings
          || (d < 4 && r > 0.2 && like(o.name, p.name, 0.35))
          || (d < (r > 0.94 ? 9 : 2) && r > 0.9 && o.a1 === p.a1) // or two names
          || (one && d < 12) // or as a seat with nobody in it
          || (d < 4 && p.cc === 'JP' && !fixed(p) && !fixed(o)) // the old town at the centre of the city it became
          || (one && d < 40 && o.a1 === p.a1 && heard(o.name) === heard(p.name)); // or put in the wrong spot
      });
      if (same) twice.set(p.id, same.id); else kept.push(p);
    }
    if (kept.length < 2) continue;
    const by = kept.map(off), first = kept[by.indexOf(Math.min(...by))];
    for (const p of kept) {
      const o = p === first ? kept.find((k) => k !== p) : first, d = km(p, o), sound = like(p.name, o.name);
      if (spots.length && p !== first && !fixed(p) && ((off(first) < 5 && off(p) > 10) || (sound && off(first) < 1.5 && off(p) > 3))) { astray.add(p.id); if (p.pop && Math.abs(p.pop / o.pop - 1) < 0.03) copied.add(p.id); }
      else if (d < 10 && !fixed(p) && !within(p.name, o.name) && !like(p.name, title) && !within(p.name, title) && like(o.name, title)) astray.add(p.id); // Colle Isarco isn't Brennero
    }
  }
  return { twice, astray, copied };
}
/** Is the entry called what the place is, or that and something more? Esslingen, Esslingen am Neckar; not Licheng, Zengcheng, nor a quarter and its city. */
export const sameName = (place, label) => {
  const a = heard(place), b = heard(label ?? ''); if (!a || !b || digits(a) !== digits(b)) return false;
  return b === a || b.startsWith(a + ' ') || (a.length >= 6 && apart(a, 'en', b, 'en') <= SAME);
};
export const isArea = (label) => wider(label ?? '');
/** What languages call a constituency is no name for its town. */
export const isSeat = (label) => / constituency$/i.test(label ?? '');

// "Island", as part of a name: Ko Samui, 苏梅岛
const ISLE = /(?<![\p{L}\p{M}])(island|isle|isla|isola|île|ilha|illa|insula|insulo|insel|eiland|sziget|sala|saar|ostrov|otok|ostrvo|wyspa|ada|adası|adasy|pulau|nusa|kisiwa|đảo|hòn|ko|koh|enez|ynys|eilean|oileán|остров|острів|острво|остриво|востраў|астраў|арал|аралы|утрау|утравы|جزيرة|جزیره|جزیرہ|האי|אי|νήσος|νησί|կղզի|კუნძული|ደሴት|बेट)(?![\p{L}\p{M}])|(insel|sziget|saari|eiland)$|島|岛|[도섬]$|द्वीप|দ্বীপ|தீவு|ద్వీప|దీవి|ದ್ವೀಪ|ദ്വീപ്|દ્વીપ|เกาะ|កោះ|ເກາະ|ကျွန်း|දූපත/iu;
export const isIsle = (name) => ISLE.test(name ?? '');
const whole = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(/-(si|gun|shi)$/, '')).replaceAll(' ', ''); // Icheon-si is Icheon; but Kowloon City is not Kowloon, nor the City of London London
const core = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(ISLE, ' ')).replaceAll(' ', '');
/**
 * Many a place is joined to an entry hardly anyone has written about (the hamlet at its centre, its council), or to
 * none, when the one everybody writes about is beside it under the same name: the town, or the island it is on.
 * known(id): how many wikis write about the best item it may be joined to; towns, isles: rows as above.
 * → Map(id → { town, isle }), the better known items.
 */
export function betterKnown(places, known, towns, isles) {
  const found = new Map(), step = 0.1, cell = (lat, lon) => Math.floor(lat / step) + ',' + Math.floor(lon / step);
  const index = (rows, least, key) => { const g = new Map(); for (const r of rows) if (r[4] >= least) { const k = key(r[1]); if (k.length < 2) continue; const at = cell(r[2], r[3]) + k, a = g.get(at); if (a) a.push(r); else g.set(at, [r]); } return g; };
  const kinds = [['town', index(towns.filter((r) => !isArea(r[1])), 5, whole), whole, 8], ['isle', index(isles, 5, core), core, 15]];
  for (const p of places) {
    const n = Math.max(0, known(p.id)), cos = Math.max(0.1, Math.cos(p.lat * Math.PI / 180));
    if (/[(/]/.test(p.name)) continue;
    for (const [kind, grid, key, far] of kinds) {
      const high = Math.ceil(far / 111 / step), wide = Math.ceil(far / 111 / step / cos); let best = null;
      for (const k of new Set([p.name, p.ascii].filter(Boolean).map(key))) for (let i = -high; i <= high; i++) for (let j = -wide; j <= wide; j++) for (const r of grid.get(cell(p.lat + i * step, p.lon + j * step) + k) ?? [])
        if (r[4] >= 3 * n && (!best || r[4] > best[4]) && 111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * cos) <= far) best = r;
      if (best) { const f = found.get(p.id) ?? {}; f[kind] = best[0]; found.set(p.id, f); }
    }
  }
  return found;
}
