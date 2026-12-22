// How accurate are the names? Ours, GeoNames' own and Wikidata's own, against lists kept by people outside the Wikipedia family.
//   node tools/official.mjs [--half a|b] [--rivals] [--sheet (a blind sheet of the disagreements, for a judge)] [--show pl [--kind differ] [--list Poland] [--n 40]]
// Every place falls in half a or half b by a hash of its number. Faults may be looked for in half a only: half b is for the
// score, and --show will not open it. Reads raw/chosen.ndjson and the lists tools/lists.mjs names; 10 seconds, 40 with --rivals.
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createReadStream, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { gunzipSync } from 'node:zlib';
import { fold } from '../lib/text.js';
import { LANGUAGES } from './languages.mjs';
import { entries } from './lists.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; }, has = (k) => args.includes('--' + k);
const half = opt('half', 'a'), show = opt('show'), RAW = new URL('../raw/', import.meta.url);
if (show && half !== 'a') throw new Error('Half b is for the score alone. Its places may not be looked at.');
export const halfOf = (id) => (parseInt(createHash('sha256').update('official:' + id).digest('hex').slice(0, 8), 16) % 2 ? 'b' : 'a');
const km = (a, b, c, d) => 111.2 * Math.hypot(a - c, (((b - d + 540) % 360) - 180) * Math.cos((a * Math.PI) / 180));
const tight = (s) => fold(s).replaceAll(' ', '');

// 1. our places, found by where they are and by country and name
const places = [], cells = new Map(), named = new Map(), put = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
for await (const line of createInterface({ input: createReadStream(new URL('chosen.ndjson', RAW)) })) {
  const p = JSON.parse(line); places.push(p);
  p.here = new Set([p.name, ...p.shown, ...p.local.map((l) => l[0])].map(tight).filter(Boolean));
  p.en = new Set(p.names.en ? [p.names.en[0], ...p.names.en[2]].map(tight) : []); // left aside when it is English that is measured
  put(cells, Math.floor(p.lat) + ',' + Math.floor(p.lon), p);
  for (const n of new Set([...p.here, ...p.en])) put(named, p.cc + n, p);
}
const knows = (p, names, lang) => names.some((n) => p.here.has(n) || (lang !== 'en' && p.en.has(n)));

// 2. which of them each entry is about: never judged by the name being measured
const counts = {}, tally = (l, k) => { (counts[l] ??= {})[k] = (counts[l][k] ?? 0) + 1; };
const pairs = new Map();
for (const e of entries()) {
  const names = e.local.map(tight).filter(Boolean); let found = [];
  if (e.lat !== undefined) {
    for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) for (const p of cells.get(`${Math.floor(e.lat) + y},${Math.floor(e.lon) + x}`) ?? []) { const d = km(e.lat, e.lon, p.lat, p.lon); if (d < 25 && knows(p, names, e.lang)) found.push([Math.log10(p.pop + 10) - d / 8, p]); }
    found = found.sort((a, b) => b[0] - a[0]).map((f) => f[1]).slice(0, 1);
  } else {
    found = e.capital ? places.filter((p) => p.cc === e.cc && p.type === 'PPLC') : [...new Set(names.flatMap((n) => named.get(e.cc + n) ?? []))].filter((p) => knows(p, names, e.lang)).sort((a, b) => b.pop - a.pop);
    if (found.length > 1 && found[1].pop * 4 > found[0].pop) { tally(e.list, 'more than one place'); continue; } // which Springfield?
  }
  if (!found[0]) { tally(e.list, 'no such place here'); continue; }
  tally(e.list, 'found');
  const k = [e.list, e.lang, found[0].id].join('|'), had = pairs.get(k);
  if (!had) pairs.set(k, { ...e, place: found[0] }); else if (had.name !== e.name) had.also.push(e.name, ...e.also); // a town and its district, under one name or two
}

// 3. the rivals, as they come: GeoNames' preferred name; Wikidata's label, by the GeoNames number Wikidata gives, or else by GeoNames' own link
const tags = Object.fromEntries(LANGUAGES.map((l) => [l.tag, l])), wanted = new Set([...pairs.values()].map((x) => x.place.id));
const geonames = new Map(), linked = new Map(), labels = new Map(), claimed = new Map();
if (has('rivals')) {
  const gn = new Set(LANGUAGES.flatMap((l) => l.gn)), unzip = spawn('unzip', ['-p', new URL('geonames/alternateNamesV2.zip', RAW).pathname, 'alternateNamesV2.txt'], { stdio: ['ignore', 'pipe', 'inherit'] });
  for await (const line of createInterface({ input: unzip.stdout })) {
    const a = line.indexOf('\t') + 1, b = line.indexOf('\t', a), id = +line.slice(a, b); if (!wanted.has(id)) continue;
    const f = line.slice(b + 1).split('\t');
    if (f[0] === 'wkdt') linked.set(id, f[1].trim()); else if (gn.has(f[0])) put(geonames, id + f[0], { name: f[1], first: f[2] === '1', old: f[4] === '1' || f[5] === '1' });
  }
  const items = new Set([...linked.values(), ...places.filter((p) => wanted.has(p.id)).map((p) => p.q)]), codes = new Set(LANGUAGES.flatMap((l) => l.from));
  for (const f of readdirSync(new URL('wikidata/', RAW)).filter((f) => /^(?:linked-|kin-)?labels-/.test(f))) for (const line of gunzipSync(readFileSync(new URL('wikidata/' + f, RAW))).toString().split('\n')) {
    const m = /entity\/(Q\d+)>\t"(.*)"@([\w-]+)$/.exec(line); if (m && line[0] === '"') { const g = +line.slice(1, line.indexOf('"', 1)); if (!claimed.has(g)) claimed.set(g, m[1]); if (wanted.has(g)) items.add(m[1]); }
    if (m && items.has(m[1]) && codes.has(m[3])) labels.set(m[1] + m[3], m[2].replaceAll('\\"', '"'));
  }
}
const systems = { exonym: (p, l) => { const n = p.names[l]; return n && { name: n[0], also: n[2] }; } };
if (has('rivals')) {
  systems.geonames = (p, l) => { for (const c of tags[l]?.gn ?? []) { const all = (geonames.get(p.id + c) ?? []).filter((n) => !n.old); if (all.length) { const top = all.find((n) => n.first) ?? all[0]; return { name: top.name, also: all.map((n) => n.name) }; } } };
  systems.wikidata = (p, l) => { const q = claimed.get(p.id) ?? linked.get(p.id); for (const c of tags[l]?.from ?? []) if (labels.has(q + c)) return { name: labels.get(q + c), also: [] }; };
}

// 4. the verdicts
const TW = { 臺: '台', 裏: '裡', 裡: '里', 峯: '峰', 羣: '群' }, plain = (s) => s.normalize('NFC').toLowerCase().replace(/[’‘ʻʼ`´]/g, "'").replace(/[臺裏裡峯羣]/g, (c) => TW[c]);
function verdict(e, n) {
  if (!n) return knowsHere(e) ? 'none, same as there' : 'none';
  const same = (a, b) => tight(plain(a)) === tight(plain(b));
  if (plain(n.name) === plain(e.name)) return 'same';
  if (same(n.name, e.name)) return 'marks';
  if (e.also.some((x) => same(x, n.name))) return 'list allows';
  if (n.also.some((x) => same(x, e.name))) return 'held second';
  if (e.old.some((x) => same(x, n.name))) return 'old';
  return 'differ';
}
const knowsHere = (e) => e.place.here.has(tight(e.name));
const mix = ({ e }) => createHash('sha256').update('mix:' + e.place.id).digest('hex');
const scored = [...pairs.values()].filter((e) => tags[e.lang] && !e.past && !e.unsure && halfOf(e.place.id) === half);
if (show) {
  const kind = opt('kind', 'differ'), list = opt('list'), hit = scored.filter((e) => (show === 'all' ? e.lang !== 'zh-Hant' && e.list !== 'Estonia' : e.lang === show) && (!list || e.list.startsWith(list))).map((e) => ({ e, n: systems.exonym(e.place, e.lang) })).filter(({ e, n }) => verdict(e, n) === kind).sort(has('mixed') ? (a, b) => (mix(a) < mix(b) ? -1 : 1) : (a, b) => b.e.place.pop - a.e.place.pop); // --mixed: in no order, for a fair sample
  console.log(hit.length);
  for (const { e, n } of hit.slice(+opt('from', 0), +opt('from', 0) + +opt('n', 40))) console.log([e.lang, e.place.id, e.place.q, e.place.name, e.place.cc, e.place.pop, 'list: ' + [e.name, ...e.also].join('/'), 'ours: ' + (n ? [n.name, ...n.also].join('/') : '-'), n && e.place.names[e.lang][1]].join(' | '));
} else if (has('sheet')) {
  // Who is right where they disagree? Every name anyone gives, in no order and without saying whose it is. The key goes in a file of its own.
  // Latin and other scripts: every place where one of the three differs from a list. Chinese: a hundred places, whether they differ or not.
  const lot = (x) => createHash('sha256').update('sheet:' + x).digest('hex'), rows = [], key = {};
  const group = Object.groupBy(scored.filter((e) => e.list !== 'Estonia'), (e) => e.lang + '|' + e.place.id);
  for (const [k, es] of Object.entries(group)) {
    const e = es[0], given = Object.entries(systems).map(([s, get]) => [s, get(e.place, e.lang)?.name]).filter((x) => x[1]);
    if (e.lang !== 'zh-Hant' && !es.some((x) => Object.values(systems).some((get) => { const n = get(x.place, x.lang); return n && /differ|old/.test(verdict(x, n)); }))) continue;
    for (const x of es) given.push(['list: ' + x.list, x.name]);
    const names = [...new Set(given.map((g) => g[1].normalize('NFC')))].sort((a, b) => (lot(k + a) < lot(k + b) ? -1 : 1));
    rows.push({ lot: lot(k), sheet: e.lang === 'zh-Hant' ? 'zh' : 'rest', id: k, lang: e.lang, place: e.place.name, local: e.place.shown, cc: e.place.cc, near: [e.place.lat, e.place.lon], people: e.place.pop, names }); key[k] = given;
  }
  rows.sort((a, b) => (a.lot < b.lot ? -1 : 1));
  for (const sheet of ['zh', 'rest']) { const r = rows.filter((x) => x.sheet === sheet).slice(0, sheet === 'zh' ? 100 : Infinity); writeFileSync(new URL(`official/sheet-${sheet}.ndjson`, RAW), r.map(({ lot, sheet, ...x }) => JSON.stringify(x)).join('\n') + '\n'); console.log(sheet, r.length, 'places,', r.reduce((n, x) => n + x.names.length, 0), 'names'); }
  writeFileSync(new URL('official/sheet-key.json', RAW), JSON.stringify(key));
} else {
  console.log(`half ${half}`, counts);
  const table = (by, rows) => {
    const groups = Object.groupBy(rows, by), out = {};
    for (const [k, es] of Object.entries(groups)) for (const [s, get] of Object.entries(systems)) {
      const v = {}; for (const e of es) { const x = verdict(e, get(e.place, e.lang)); v[x] = (v[x] ?? 0) + 1; }
      const none = (v.none ?? 0) + (v['none, same as there'] ?? 0), had = es.length - none, right = had - (v.differ ?? 0) - (v.old ?? 0);
      const p = right / had, z = 1.96, mid = (p + (z * z) / (2 * had)) / (1 + (z * z) / had), wide = (z / (1 + (z * z) / had)) * Math.sqrt((p * (1 - p)) / had + (z * z) / (4 * had * had));
      out[Object.keys(systems).length > 1 ? `${k} · ${s}` : k] = { asked: es.length, 'has a name %': +(100 * had / es.length).toFixed(1), 'agrees %': +(100 * p).toFixed(1), from: +(100 * (mid - wide)).toFixed(1), to: +(100 * (mid + wide)).toFixed(1), 'first name %': +(100 * ((v.same ?? 0) + (v.marks ?? 0)) / had).toFixed(1), ...v };
    }
    return out;
  };
  const strong = scored.filter((e) => e.list !== 'Estonia'), size = (e) => { const n = e.place.pop; return n >= 1e6 ? '1 over 1,000,000' : n >= 1e5 ? '2 over 100,000' : n >= 1e4 ? '3 over 10,000' : '4 smaller'; };
  console.table(table((e) => `${e.list} ${e.lang}`, strong));
  console.table(table((e) => (e.lang === 'zh-Hant' ? 'zh-Hant ' : 'the rest ') + size(e), strong));
  if (has('rivals')) { // the same names, asked of all three: only those that all three have
    const all = strong.filter((e) => Object.values(systems).every((get) => get(e.place, e.lang))); console.log('Names all three hold:'); console.table(table((e) => (e.lang === 'zh-Hant' ? 'zh-Hant' : 'the rest'), all));
  }
  if (has('estonia')) console.table(table((e) => e.lang, scored.filter((e) => e.list === 'Estonia')));
}
