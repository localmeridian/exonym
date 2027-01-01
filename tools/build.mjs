#!/usr/bin/env node
// Build the data: raw/ + data/corrections.json → out/. See docs/FORMAT.md for the files it writes.
//
//   node --max-old-space-size=8192 tools/build.mjs [--date=2026-12-21] [--dump] [--no-all]
import { strangers } from './strangers.mjs';
import { namesakes } from './namesake.mjs';
import { createHash } from 'node:crypto';
import { createWriteStream, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { finished } from 'node:stream/promises';
import { gzipSync } from 'node:zlib';
import { fallback, fold, keysOf as spell, scriptOf, scriptsFor } from '../lib/text.js';
import { asSaid, choose, formerly, hans, dyet, hant, half, printed, typedJa, wholeOf } from './choose.mjs';
import { roman } from './families.mjs';
import { LANGUAGES } from './languages.mjs';
import { languagesOf, tidy, writtenThere } from './local.mjs';
import { itsOwn, national } from './regional.mjs';
import { pool } from './pool.mjs';
import { load, snapshot } from './sources.mjs';

const ROOT = new URL('../', import.meta.url).pathname, OUT = ROOT + 'out/';
const t0 = Date.now(), log = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  ${m}`);
const DATE = process.argv.find((a) => a.startsWith('--date='))?.slice(7) ?? new Date().toISOString().slice(0, 10);
const fixes = JSON.parse(readFileSync(ROOT + 'data/corrections.json', 'utf8'));
const { countries, regions, places } = await load(LANGUAGES, fixes, log);
const byTag = new Map(LANGUAGES.map((l) => [l.tag, l]));
const spelt = new Map(), keysOf = (s) => { let k = spelt.get(s); if (!k) spelt.set(s, (k = spell(s))); return k; }; // many languages share a spelling
// Which build this is: what it was made from, and what made it. Every file carries it, so that a page left open
// while the data is replaced notices, rather than reading new names with old row numbers.
const BUILD = createHash('sha256').update(JSON.stringify(snapshot())).update(JSON.stringify(fixes)).update(readFileSync(ROOT + 'lib/text.js')).update(readdirSync(ROOT + 'tools').sort().map((f) => readFileSync(ROOT + 'tools/' + f, 'utf8')).join('')).digest('hex').slice(0, 8);
const isLatin = (l) => scriptsFor(l)[0] === 'Latn';
const ascii = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[ʻʼ‘’`ʿʾ]/g, "'").replace(/ı/g, 'i').normalize('NFC');

// ── 1. Every name of everything
const LAND_NAMES = new Map(); // countries by the platform's own names (CLDR), as the big map services do
for (const { tag } of LANGUAGES) if (Intl.DisplayNames.supportedLocalesOf(tag).length && new Intl.Locale(tag).language === new Intl.DisplayNames(tag, { type: 'region' }).resolvedOptions().locale.split('-')[0]) LAND_NAMES.set(tag, ['long', 'short'].map((style) => new Intl.DisplayNames(tag, { type: 'region', style, fallback: 'none' })));
const PLAIN = new Set(['HK', 'MO', 'PS', 'MM']); // as in lib/exonym.js: where the long name is a title

function nameEverything(p) {
  // renamed: the old name finds it, in every language that has it, and is shown in none
  if (p.was) p.once = [...new Set([...(p.once ?? []), ...p.was, ...[p.labels, p.titles, p.regionalLabels].flatMap((o) => Object.entries(o ?? {})).concat(p.alts ?? [], p.regionalAlts ?? []).filter(([l, n]) => formerly(n, l.split('-')[0], p)).map(([, n]) => n.replace(/ ?[(（].*$/u, ''))])];
  p.names = new Map();
  for (const l of LANGUAGES) {
    if (l.of) { // a variety: only what differs
      const base = p.names.get(l.of)?.name, name = p.iso ? LAND_NAMES.get(l.tag)?.[PLAIN.has(p.cc) ? 1 : 0].of(p.cc) : null, c = name ? { name, src: 'cldr', others: [] } : p.fix?.[l.tag] ? { name: p.fix[l.tag], src: 'exonym', others: [] } : choose(p, { ...l, tag: l.of });
      if (base && c && c.name !== base && p.cc !== 'BR') p.names.set(l.tag, c); // Brazil's towns are spelt its way
      continue;
    }
    if (p.iso && fixes.regions[p.cc]?.[l.tag] === null) continue; // a wrong name, and no better one recorded
    const land = p.iso && (fixes.regions[p.cc]?.[l.tag] ?? LAND_NAMES.get(l.tag)?.[PLAIN.has(p.cc) ? 1 : 0].of(p.cc));
    if (land) { p.names.set(l.tag, { name: land, src: 'cldr', others: [] }); continue; }
    // nothing recorded in it, as for most languages here: no need to look further
    if (l.regional && !p.fix && !l.from.some((c) => p.regionalLabels?.[c] || p.titles?.[c]) && !p.regionalAlts?.some((a) => l.gn.includes(a[0]))) continue;
    const c = choose(p, l);
    if (c && l.regional && !itsOwn(p, l, c, (p.known ??= national(p)))) continue; // the national languages come first in the list
    if (c) p.names.set(l.tag, c);
  }
  delete p.known;
}

/** p.local: what people there call it, main name first, as [name, language]; p.shown: those, then a Latin form. */
function nameLocally(p) {
  const land = countries.get(p.cc), region = p.iso ? null : regions.get(p.iso || p.code ? p.code : `${p.cc}.${p.a1}`);
  const { main, all, known } = languagesOf(p, p.a1 ?? p.code?.slice(3), land?.langs ?? [], [...new Set([...(region?.official ?? []), ...(p.official ?? [])])]);
  const native = new Map();
  for (const [name, code] of p.native ?? []) { const t = tidy(code); if (known.has(t) && !native.has(t) && name.length < 60 && !formerly(name, t, p)) native.set(t, asSaid(name, t, p).replace(/་$/, '')); }
  const say = (t) => p.names.get(t)?.name ?? (p.iso && t === 'sr-Latn' ? new Intl.DisplayNames(t, { type: 'region' }).of(p.cc) : undefined) ?? (byTag.has(t) && scriptOf(native.get(t) ?? '') !== scriptsFor(t)[0] ? undefined : native.get(t));
  const local = [];
  const add = (name, tag) => { if (name) name = printed(dyet(name, tag, p.cc), tag, p.cc); if (name && !local.some(([n]) => n === name || (scriptOf(n) === scriptOf(name) && fold(n) === fold(name)))) local.push([name, tag]); };
  let latin;
  if (isLatin(main)) {
    // GeoNames' own name is the local spelling, except for famous cities, which it gives in English
    const whole = p.cc === 'RO' || p.cc === 'MD' ? p.name.replace(/[şŞţŢ]/g, (c) => ({ ş: 'ș', Ş: 'Ș', ţ: 'ț', Ţ: 'Ț' }[c])) : p.name;
    const own = say(main), others = all.filter((t) => t !== main && isLatin(t)).map(say);
    const gn = half(whole, own, others);
    const longer = own && fold(own).startsWith(fold(gn) + ' '); // Höfn, not Höfn í Hornafirði
    const known = own && !longer && fold(own) !== fold(gn) && ((p.links ?? 0) >= 20 || native.has(main) || fold(gn) === fold(p.names.get('en')?.name ?? '')) && !others.some((o) => o && fold(o) === fold(gn));
    // the same name, and one of them has lost its accents: México, not Mexico
    // (and Straßham, not Strassham, in Austria and Germany, which write the ß that GeoNames spells out; Switzerland does not)
    const fuller = own && fold(own) === fold(gn) && ((ascii(own) !== own && ascii(gn) === gn) || (/^(AT|DE)$/.test(p.cc) && main === 'de' && own.includes('ß') && own.replace(/ß/g, 'ss') === gn));
    // Lahr/Schwarzwald, Halle (Westf.): the official name with its addition, where GeoNames has the bare one
    const official = main === 'de' && own && own === wholeOf(p);
    // the same letters, and the encyclopedia in the place's own language titles its article otherwise: Marne-la-Vallée, not Marne La Vallée;
    // Straßwalchen, not Strasswalchen; 's-Gravendeel. The title itself, not a label that agrees with it. Not where only the first letter's
    // case differs (a title always begins large: eMbalenhle, el Prat de Llobregat), nor a title that has lost the accents (Kihei for Kīhei)
    const mine = p.names.get(main), article = mine?.sure ? mine.called ?? mine.name : null;
    const titled = article && article !== gn && fold(article) === fold(gn) && !(article[0] !== gn[0] && article[0].toLowerCase() === gn[0].toLowerCase()) && !(ascii(article) === article && ascii(gn) !== gn);
    if (p.fix?.[main] || known || fuller || official || (own && p.iso)) add(own, main);
    else if (titled) add(article, main);
    else { // GeoNames' name may be another local language's: Cape Town is English, Kaapstad Afrikaans
      const whose = own && fold(own) !== fold(gn) ? all.find((t) => t !== main && isLatin(t) && say(t) && fold(say(t)) === fold(gn)) : null;
      add(gn, whose ?? main); if (whose) add(own, main);
    }
    latin = local[0][0];
  } else {
    add(say(main), main);
    const en = p.names.get('en')?.name;
    latin = en && (p.area || (p.links ?? 0) >= 4 || fold(en) === fold(p.ascii)) ? en : ascii(p.ascii || p.name);
  }
  for (const t of all) if (t !== main) add(say(t), t);
  for (const [t, n] of native) if (byTag.has(t) && !all.includes(t)) add(p.names.get(t)?.name ?? n, t);
  p.local = local.slice(0, 4);
  p.shown = p.local.map(([n]) => n.replace(/[|\n]/g, ' '));
  if (!isLatin(main) || !p.shown.length) { if (p.shown.at(-1) !== latin) p.shown.push(latin); } // always last, for a reader of neither
  // in a place of several names the readable Latin one comes last, and must be there
  else if (scriptOf(p.shown[p.shown.length - 1]) !== 'Latn') p.shown.push(latin);
}

/** What a reader of this language should see that they would not see anyway; or null. */
function overlay(p, tag) {
  const c = p.names.get(tag);
  if (!c) return null;
  if (byTag.get(tag).of) return c.name;
  const else_ = fallback(p.shown, tag);
  if (c.name === else_) return null;
  // the same letters without their accents ("Lodz") are a loss, not a translation, unless the language is known to write it so
  // nor where the country itself writes its names in the language, and the language's encyclopedia has the place so: Béni Mellal in French
  if (c.src !== 'exonym' && fold(c.name) === fold(else_) && scriptOf(c.name) === 'Latn' && !p.area && !((c.src === 'wikidata' || c.src === 'title') && p.links >= 60) && !(c.sure && !c.called && writtenThere(p.cc, countries.get(p.cc)?.langs ?? [], tag))) return null;
  return c.name;
}

const everything = [...countries.values(), ...regions.values(), ...places.values()];
for (const p of everything) nameEverything(p);
log('names chosen');
for (const p of everything) nameLocally(p);
{
  let n = 0;
  for (const p of places.values()) for (const l of strangers(p)) { p.names.delete(l); n++; }
  log(`local names chosen; ${n} names dropped that sound like nothing the place is called`);
  const { taken, dropped } = namesakes([...places.values()]);
  log(`${taken.length} Russian names spelt as for a namesake, ${dropped.length} dropped that were spelt letter by letter`);
}

// ── 2. One line through all the places
// The same town entered twice: keep the bigger
{
  const grid = new Map(); let gone = 0;
  for (const p of [...places.values()].sort((a, b) => b.pop - a.pop || a.id - b.id)) {
    const k = fold(p.name) + p.cc, near = grid.get(k) ?? [];
    if (near.some((o) => Math.abs(o.lat - p.lat) < 0.03 && Math.abs(o.lon - p.lon) * Math.cos(p.lat * Math.PI / 180) < 0.03)) { places.delete(p.id); gone++; } else { near.push(p); grid.set(k, near); }
  }
  // Kofu once with its people and once, four km off, as the seat of its own city hall: one item, one local name, and nobody living in the other
  const twins = new Map();
  for (const p of [...places.values()].sort((a, b) => b.pop - a.pop || a.id - b.id)) {
    if (!p.q) continue;
    const k = `${p.cc} ${p.q} ${p.local[0]?.[0] ?? p.name}`, o = twins.get(k);
    if (!o) twins.set(k, p); else if (o.pop && !p.pop && Math.hypot(o.lat - p.lat, (o.lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) * 111 < 12) { places.delete(p.id); gone++; }
  }
  log(`${gone} doubles dropped`);
}
/** Distance along a Hilbert curve over the map: neighbours on it are neighbours on the ground. */
function hilbert(lat, lon) {
  let x = Math.min(65535, Math.floor((lon + 180) / 360 * 65536)), y = Math.min(65535, Math.floor((lat + 90) / 180 * 65536)), d = 0;
  for (let s = 32768; s; s >>= 1) {
    const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0;
    d += s * s * ((3 * rx) ^ ry);
    if (!ry) { if (rx) { x = 65535 - x; y = 65535 - y; } [x, y] = [y, x]; }
  }
  return d;
}
const P = [...places.values()].map((p) => { p.h = hilbert(p.lat, p.lon); return p; }).sort((a, b) => a.h - b.h || a.id - b.id);
P.forEach((p, i) => { p.row = i; });
const inCore = (p) => p.pop >= 100000 || p.type === 'PPLC' || p.type === 'PPLA';
const core = P.filter(inCore);

// Regions and time zones, numbered
const noCountry = new Set(fixes.noCountry.regions), noLand = fixes.noCountry.places;
const R = [], regionOf = new Map(), zones = [...new Set(P.map((p) => p.tz))].sort();
const usedRegions = new Set();
for (const p of P) {
  let code = `${p.cc}.${p.a1}`;
  if (fixes.noCountry.types[p.type] && p.cc === 'PS') code = 'PS.WE*';
  if (fixes.sameRegion[code]) code = fixes.sameRegion[code] + '*';
  else if (noLand[p.id]) code = p.cc + '*';
  else if (noCountry.has(code)) code += '*';
  else if (!regions.has(code) || fixes.noRegion.countries.includes(p.cc)) code = p.cc;
  p.regionCode = code; usedRegions.add(code);
}
for (const code of [...usedRegions].sort()) { regionOf.set(code, R.length); const plain = code.replace('*', ''); R.push({ code, cc: plain.slice(0, 2), hide: code.endsWith('*'), r: regions.get(plain) }); }

// ── 3. Writing, each layer cut along its order into pieces of even weight
rmSync(OUT, { recursive: true, force: true });
const sizes = {}, workers = pool(), writing = [], made = new Set();
function write(path, data) {
  const s = JSON.stringify({ v: BUILD, ...data }), dir = (OUT + path).replace(/[^/]*$/, '');
  if (!made.has(dir)) { mkdirSync(dir, { recursive: true }); made.add(dir); }
  const layer = path.replace(/^lang\/[^/]*\//, 'lang/*/').replace(/-?\d+\.json$/, '#').replace(/^data\//, '');
  const g = (sizes[layer] ??= { files: 0, gz: 0, max: 0 });
  writing.push(workers.run('write', { path: OUT + path, text: s }).then((z) => { g.files++; g.gz += z; g.max = Math.max(g.max, z); }));
}
/** Cut a list into runs of about `target` bytes, as weighed by `weigh`. */
function cut(list, target, weigh) {
  const total = list.reduce((n, x) => n + weigh(x), 0), n = Math.max(1, Math.round(total / target)), each = total / n, runs = [];
  let run = [], w = 0, done = 0;
  for (const x of list) { run.push(x); w += weigh(x); if (w >= each * (done + 1) && done < n - 1) { runs.push(run); run = []; done++; } }
  if (run.length) runs.push(run);
  return runs;
}
const bytes = (s) => Buffer.byteLength(s);
const deltas = (a) => a.map((v, i) => (i ? v - a[i - 1] : v));
const milli = (v) => Math.round(v * 1000);
const round3 = (n) => { const m = 10 ** Math.max(0, Math.floor(Math.log10(n || 1)) - 2); return Math.round(n / m) * m; };
const columns = (list) => ({
  id: list.map((p) => +p.id), la: deltas(list.map((p) => milli(p.lat))), lo: deltas(list.map((p) => milli(p.lon))),
  p: list.map((p) => round3(p.pop)), r: list.map((p) => regionOf.get(p.regionCode)), z: list.map((p) => zones.indexOf(p.tz)),
  n: list.map((p) => p.shown.join('|')).join('\n'),
});
const manifest = { format: 1, version: DATE, build: BUILD, places: P.length, credit: 'GeoNames (CC BY 4.0), Wikidata (CC0)' };

const tiles = cut(P, 34000, (p) => 34 + bytes(p.shown.join('|')));
manifest.tiles = { row: deltas(tiles.map((t) => t[0].row)), box: tiles.flatMap((t) => [Math.floor(Math.min(...t.map((p) => p.lat)) * 10), Math.floor(Math.min(...t.map((p) => p.lon)) * 10), Math.ceil(Math.max(...t.map((p) => p.lat)) * 10), Math.ceil(Math.max(...t.map((p) => p.lon)) * 10)]) };
tiles.forEach((t, i) => write(`tiles/${i}.json`, columns(t)));

const byId = [...P].sort((a, b) => a.id - b.id), idRuns = cut(byId, 40000, () => 9);
manifest.ids = deltas(idRuns.map((r) => +r[0].id));
idRuns.forEach((r, i) => write(`ids/${i}.json`, { i: deltas(r.map((p) => +p.id)), r: r.map((p) => p.row) }));

// Search: every key a place is found by, in order. Its heft (0–99) ranks matches before their tiles load: how many
// people live there, and how many wikis write about it, so that San Francisco comes before bigger, less looked-for places.
const heft = (p) => Math.min(99, Math.round(Math.log10(Math.max(1, p.pop)) * 7 + Math.log10(1 + (p.links ?? 0)) * 17) + (p.type === 'PPLC' ? 6 : 0));
// One index holds every language, so a name is found whatever language the page is in. Names used there, and
// English ones, are marked 0; other languages' 1; names no longer used (Saigon, Leningrad) 2, which are only ever
// for finding, never shown. A higher mark ranks a little lower.
const entries = [];
for (const p of P) {
  p.heft = heft(p);
  const ja = p.names.get('ja'), typed = ja && p.cc === 'JP' ? typedJa([ja.name, ...ja.others], p.kana, p.name, p.names.get('en')?.name) : ja ? p.kana ?? [] : []; // its own name, as it is typed
  const keys = new Set([...p.shown, ...typed, ...p.local.map((l) => l[0]), p.name, p.ascii, p.names.get('en')?.name, ...(p.short ?? [])].filter(Boolean).flatMap(keysOf).filter(Boolean)), home = keys.size;
  for (const c of p.names.values()) for (const n of [c.name, ...c.others]) if (n) for (const k of keysOf(n)) if (k) keys.add(k);
  if (p.heft >= 45) for (const n of new Set([p.name, p.ascii, p.names.get('en')?.name])) if (n) for (const k of keysOf(n)) if (/^[a-z ]+$/.test(k)) keys.add(k.replaceAll(' ', '')); // for places many people look for: words run together
  const thai = p.names.get('th')?.name.replace(/^(พระ)?นคร(ศรี)?(?=.{4})/u, ''); if (thai) keys.add(fold(thai)); // Ayutthaya, without its titles
  const now = keys.size;
  // and names GeoNames has in no particular language (Krung Thep). They count as names no longer used: nobody says whose they are, and
  // "Le Plateau" on La Plata, Maryland came before the Plateau of Abidjan, which is called so
  if (p.heft >= 45) for (const a of p.alts ?? []) if (a[0] === '') for (const k of keysOf(a[1])) if (k.length > 3) keys.add(k);
  for (const [code, n] of p.old ?? []) if (code !== '' || inCore(p)) for (const k of keysOf(n)) if (k.length > 2) keys.add(k);
  for (const n of p.once ?? []) for (const k of keysOf(n)) if (k.length > 1) keys.add(k); // what the city that stood here was called: Constantinople
  const noted = new Map(); // alias → the languages it is noted in; in more than one, it is no slip of somebody's (漢城)
  if (inCore(p)) for (const [n, t] of p.aliases ?? []) for (const s of [n, n.replace(/^(ciudad de|cidade de|ville de|city of|città di) /iu, '')]) for (const k of keysOf(s)) if (k.length > (scriptOf(s) === 'Latn' ? 3 : 1)) noted.set(k, (noted.get(k) ?? new Set()).add(t));
  for (const [k, t] of noted) if (t.size > 1) keys.add(k);
  const old = keys.size;
  for (const k of noted.keys()) keys.add(k);
  let i = 0; for (const k of keys) entries.push([k, p, i < home ? 0 : i < now ? 1 : i < old ? 2 : 3]), i++; // the last, names merely noted somewhere: Copenhagen is Höfn in Icelandic, but so is Höfn
}
entries.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : b[1].heft - a[1].heft || a[1].row - b[1].row));
{
  const runs = cut(entries, 36000, (e) => bytes(e[0]) + 14);
  runs.forEach((r, i) => write(`find/${i}.json`, { k: r.map((e) => e[0]).join('\n'), r: r.map((e) => e[1].row), h: r.map((e) => e[1].heft), g: r.map((e) => regionOf.get(e[1].regionCode)), o: r.map((e) => e[2]).join('') }));
  // the shortest beginning that tells a piece from the one before it is enough to find it by
  manifest.find = runs.map((r, i) => { const a = i ? runs[i - 1].at(-1)[0] : '', b = r[0][0]; let n = 0; while (n < b.length && a[n] === b[n]) n++; return a === b ? b : b.slice(0, n + 1); });
}
log(`${entries.length} search keys`);

// The postal letters of a state or province, for "rome, ga": GeoNames codes American states by them, and the others by number
const LETTERS = { CA: { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', 10: 'QC', 11: 'SK', 12: 'YT', 13: 'NT', 14: 'NU' }, AU: { '01': 'ACT', '02': 'NSW', '03': 'NT', '04': 'QLD', '05': 'SA', '06': 'TAS', '07': 'VIC', '08': 'WA' } };
const letters = (code) => { const [cc, a1] = code.split('.'); return cc === 'US' ? (/^[A-Z]{2}$/.test(a1) ? a1 : undefined) : LETTERS[cc]?.[a1]; };
const regionNames = R.map(({ r }) => (r ? r.shown.join('|') : ''));
// what GeoNames calls a region where nobody else does (Boucle du Mouhoun, now Bankui; Basilicate): not shown, but it still finds the region
const onceCalled = (r) => { const n = r?.name.replace(/ (Region|Province|Department|County|Governorate|District|Municipality|State|Oblast|Voivodeship)$/, ''); return n && ![...r.shown, r.names?.get('en')?.name ?? ''].some((s) => fold(s).startsWith(fold(n))) ? n : ''; };
write('core.json', { row: deltas(core.map((p) => p.row)), ...columns(core), k: core.map((p) => (p.type === 'PPLC' ? 2 : p.type === 'PPLA' ? 1 : 0)).join(''), h: core.map((p) => String(p.heft).padStart(2, '0')).join('') });
write('regions.json', { zones, regions: { c: R.map((r) => (r.hide ? r.cc.toLowerCase() : r.cc)).join(''), n: regionNames.join('\n'), s: Object.fromEntries(R.map(({ code }, i) => [i, letters(code.replace('*', ''))]).filter(([, s]) => s)), o: Object.fromEntries(R.map(({ r }, i) => [i, onceCalled(r)]).filter(([, s]) => s)) } });

manifest.langs = {};
const spoken = new Map(LANGUAGES.map((l) => [l.tag, { big: [], small: [], n: 0 }]));
for (const p of P) for (const tag of p.names.keys()) {
  const s = spoken.get(tag), name = overlay(p, tag); s.n++;
  if (name) (inCore(p) ? s.big : s.small).push([p, name.replace(/\n/g, ' ')]);
}
// What else a region is typed by in a language and is recorded as, beside the name shown: 加州 for 加利福尼亞州, 卑詩省 for 英屬哥倫比亞省.
// From what the choice of its name passed over, its labels for the language's other readers (Hong Kong's, beside Taiwan's), and Wikidata's
// aliases. Not a word that is another region's name there, or a country's, or that two regions are both recorded by: it would not say
// which. Nor the shown name with a word more or less (State of California, 廣東 for 廣東省): the search takes those off by itself
const SAME_SCRIPT = { 'zh-Hant': ['zh-tw', 'zh-hant', 'zh-hk', 'zh-mo'], 'zh-Hans': ['zh-cn', 'zh-hans', 'zh-sg', 'zh-my'] };
const alsoCalled = (l) => {
  const tag = l.tag, base = (l.of ?? tag).split('-')[0], codes = SAME_SCRIPT[l.of ?? tag] ?? l.from ?? [];
  const shown = new Map(), claims = new Map(), out = new Map(), lands = new Set([...countries.values()].map((c) => fold(c.names?.get(tag)?.name ?? '')));
  // (not what corrections say it is not called: that is another region's name)
  // each in the reader's own letters, and the short ones first: they are what is typed (德州 before 得克薩斯州), and only a few are kept
  const own = (n, cc) => ((l.of ?? tag) === 'zh-Hant' ? hant(n, 'zh', cc) : (l.of ?? tag) === 'zh-Hans' ? hans(n) : n);
  const others = (r) => (r ? [...new Set([...codes.map((c) => r.labels?.[c]), ...(r.names?.get(tag)?.others ?? []), ...(r.aliases ?? []).filter(([, t]) => t === base).map(([n]) => n)].filter((n) => n && !fixes.notCalled?.[r.code]?.includes(n)).map((n) => own(n, r.cc)))].sort((a, b) => a.length - b.length) : []);
  const key = (code) => code.replace('*', '');
  // in Arabic the kind of region comes first, and is not always typed: هونان for what is recorded as مقاطعة هونان. Kept beside it, not in its place
  const KIND = /^(محافظة|مقاطعة|ولاية|إقليم|منطقة) (?=.{3})/u, bare = (r) => (base === 'ar' ? others(r).filter((n) => KIND.test(n)).map((n) => n.replace(KIND, '')) : []);
  // what the reader is shown: the language's own name, or the one it falls back on, which at home is the same (新疆维吾尔自治区 to a reader of Chinese)
  const said = (r) => (r ? overlay(r, tag) ?? (r.names.get(tag) ? fallback(r.shown, tag) : null) : null);
  R.forEach(({ r, code }) => { const n = said(r); if (n) shown.set(fold(n), key(code)); });
  R.forEach(({ r, code }) => { for (const f of new Set([...others(r), ...bare(r)].map(fold))) (claims.get(f) ?? claims.set(f, new Set()).get(f)).add(key(code)); });
  R.forEach(({ r, code }, i) => {
    const home = !(r && overlay(r, tag)); // shown by its own name there: only the short name it begins with, not every byname its own language has (帝都, the Lone Star State)
    const own = fold(said(r) ?? ''), plain = own.replace(/(特別行政区|省|市|州|県|县|縣|府|都|邦)$/u, ''), latin = /\p{Script=Latin}/u.test(own), seen = new Set([own]), list = [];
    // the name it begins with is what people type, and comes first: 新疆 for 新疆维吾尔自治区, 内モンゴル for 内モンゴル自治区. (Without the last word alone, 广东 for 广东省, the library finds it anyway)
    const head = (f) => f !== plain && own.startsWith(f) && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(f); // where words are spaced the library drops the last one itself, and a first word alone is often just "Northern"
    for (const n of others(r).map((n) => [n, head(fold(n)) ? 0 : 1]).sort((a, b) => a[1] - b[1]).map(([n]) => n)) {
      const f = fold(n);
      // a name in Latin letters is no help beside one that has none: Xīnjiāng among the Chinese names
      if (!own || (home && !head(f)) || seen.has(f) || f.length < (/\p{Script=Han}/u.test(f) ? 2 : 4) || /[|\n,(（\d]/.test(n) || /^[A-Z]{2}-/.test(n) || f.includes(plain) || (own.includes(f) && !head(f)) || (!latin && !/[^\p{Script=Latin}\p{M}\p{P}\p{Z}]/u.test(n)) || lands.has(f) || claims.get(f).size > 1 || (shown.has(f) && shown.get(f) !== key(code))) continue;
      seen.add(f); list.push(n);
    }
    // at home in Chinese, the name in the other half's characters too: 金门县 to a reader of 金門縣, who may type it so. (Where nothing else
    // is found the library asks the other half's names; this is for when something is: 金门 is also how a town in Illinois begins)
    const kin = r && own && /^(CN|TW|HK|MO)$/.test(r.cc) ? ((l.of ?? tag) === 'zh-Hant' ? hans(said(r)) : (l.of ?? tag) === 'zh-Hans' ? hant(said(r), 'zh', r.cc) : null) : null;
    if (kin && fold(kin) !== own && !seen.has(fold(kin)) && !(shown.has(fold(kin)) && shown.get(fold(kin)) !== key(code))) list.unshift(kin);
    const kept = list.slice(0, kin ? 4 : 3), less = fold((said(r) ?? '').replace(KIND, ''));
    for (const n of bare(r)) { const f = fold(n); if (own && !home && !seen.has(f) && f.length > 3 && !/[|\n,(（\d]/.test(n) && !f.includes(less) && !less.includes(f) && !lands.has(f) && claims.get(f).size === 1 && !(shown.has(f) && shown.get(f) !== key(code)) && kept.length < 5) { seen.add(f); kept.push(n); } }
    if (kept.length) out.set(i, kept);
  });
  return out;
};
for (const l of LANGUAGES) {
  const { tag } = l, dir = `lang/${tag}/`, { n } = spoken.get(tag); let { big, small } = spoken.get(tag);
  if (l.of) [big, small] = [[...big, ...small].sort((a, b) => a[0].row - b[0].row), []];
  const list = (a) => ({ r: deltas(a.map(([p]) => p.row)), n: a.map(([, n]) => n).join('\n') });
  const runs = small.length ? cut(small, 30000, ([, n]) => bytes(n) + 5) : [];
  runs.forEach((r, i) => write(`${dir}names-${i}.json`, list(r)));
  const areas = R.map(({ r }, i) => [i, r && overlay(r, tag)]).filter((x) => x[1]);
  write(`${dir}core.json`, { ...(l.of ? { of: l.of } : {}), ...list(big), regions: { i: deltas(areas.map((a) => a[0])), n: areas.map((a) => a[1]).join('\n') }, names: deltas(runs.map((r) => r[0][0].row)) });
  write(`${dir}also.json`, Object.fromEntries([...alsoCalled(l)].map(([i, list]) => [i, list.join('|')]))); // read when something is first searched for, not to show a place
  manifest.langs[tag] = n;
}
log('languages written');

if (!process.argv.includes('--no-all')) {
// ── 4. Everything a place is called, in families of the same name, for those who want to look
const LANDS = [...countries.values()];
const everyName = (p) => {
  const by = new Map();
  for (const [tag, c] of p.names) { const e = by.get(c.name); if (e) e.langs.push(tag); else by.set(c.name, { name: c.name, langs: [tag] }); }
  if (p.kana && p.names.has('ja')) by.get(p.names.get('ja').name).say = roman(p.kana[0]);
  for (const [n, t] of p.local) if (!by.has(n)) by.set(n, { name: n, langs: [t] });
  if (p.cc === 'JP' && scriptOf(p.shown.at(-1)) === 'Latn') for (const [n] of p.local) if (scriptOf(n) === 'Hani') by.get(n).say = roman(p.shown.at(-1)); // 東京 is said Tokyo, whatever the reading of 東京都
  return { names: [...by.values()], land: !!p.iso, place: { id: p.id, iso: p.iso ? p.cc : undefined, cc: p.cc, name: p.names.get('en')?.name ?? p.name, local: p.local.map((l) => [l[0], l[1]]), han: p.names.get('zh-Hans')?.name } };
};
const sorted = (list) => Promise.all(Array.from({ length: Math.ceil(list.length / 1500) }, (_, i) => workers.run('families', { list: list.slice(i * 1500, i * 1500 + 1500).map(everyName) }))).then((parts) => parts.flat());
const lands = LANDS.filter((c) => c.cc !== 'AQ'), landsOf = sorted(lands), allOf = await sorted(P);
log('names sorted into families');
const allRuns = cut(P, 120000, (p) => bytes(allOf[p.row]) + 1);
manifest.all = deltas(allRuns.map((r) => r[0].row));
manifest.names = P.reduce((n, p) => n + p.names.size, 0); manifest.tongues = LANGUAGES.filter((l) => !l.of && manifest.langs[l.tag]).length;
allRuns.forEach((r, i) => write(`all/${i}.json`, { local: r.map((p) => p.local.map((l) => l[1]).join(' ')).join('\n'), names: r.map((p) => JSON.parse(allOf[p.row])) }));
// what each country is called, folded, by alphabet: a search reads one of these when a name is followed by a word it doesn't know (munchen allemagne)
const called = {};
for (const c of lands) for (const n of [...c.names.values()].flatMap((x) => [x.name, ...(x.others ?? [])]).concat(c.local.map((l) => l[0]), (c.old ?? []).map((o) => o[1]))) { const f = n && fold(n); if (f?.length > 1) ((called[scriptOf(n)] ??= {})[c.cc] ??= new Set()).add(f); }
manifest.lands = Object.keys(called).filter(Boolean).sort();
for (const s of manifest.lands) write(`lands/${s}.json`, { n: Object.fromEntries(Object.entries(called[s]).map(([cc, n]) => [cc, [...n].sort().join('|')])) });
const landNames = await landsOf;
write('all/lands.json', { lands: lands.map((c, i) => ({ id: +c.id, cc: c.cc, iso: c.iso, pop: c.pop, local: c.local, names: JSON.parse(landNames[i]) })) });
}

await Promise.all(writing); await workers.end();
manifest.sources = Object.fromEntries(Object.entries(snapshot()).filter(([f]) => f.startsWith('geonames')).map(([f, s]) => [f.slice(9), s.taken]));
writeFileSync(OUT + 'manifest.json', JSON.stringify(manifest));
sizes['manifest'] = { files: 1, gz: gzipSync(JSON.stringify(manifest)).length, max: gzipSync(JSON.stringify(manifest)).length };

// ── 5. A report, to see what a rebuild changed
const kb = (n) => Math.round(n / 1024);
let files = 0, gz = 0;
for (const [k, s] of Object.entries(sizes)) { files += s.files; gz += s.gz; console.log(`${k.padEnd(22)} ${String(s.files).padStart(5)} files ${String(kb(s.gz)).padStart(6)} KB gz   largest ${kb(s.max)} KB`); }
console.log(`${files} files, ${(gz / 1e6).toFixed(1)} MB gzipped; ${P.length} places, ${core.length} in the core`);
const noLocal = P.filter((p) => { const l = countries.get(p.cc); return !p.local.length; });
console.log(`${noLocal.length} places have no local-script name yet`);
writeFileSync(ROOT + 'data/report.json', JSON.stringify({ version: DATE, places: P.length, core: core.length, noLocalName: noLocal.length, noLocalByCountry: Object.fromEntries(Object.entries(Object.groupBy(noLocal, (p) => p.cc)).map(([k, v]) => [k, v.length]).sort((a, b) => b[1] - a[1])), names: manifest.langs }, null, 1) + '\n');

// For tools that look closer (the audit, the tests): the whole choice, unpacked
if (process.argv.includes('--dump')) {
  writeFileSync(ROOT + 'raw/areas.ndjson', [...countries.values(), ...regions].map((r) => (Array.isArray(r) ? { code: r[0], ...r[1] } : { code: r.cc, ...r })).map((r) => JSON.stringify({ code: r.code, id: r.id, name: r.name, shown: r.shown, names: Object.fromEntries([...(r.names ?? [])].map(([t, c]) => [t, c.name])), aliases: r.aliases?.length })).join('\n') + '\n');
  const file = createWriteStream(ROOT + 'raw/chosen.ndjson');
  for (let i = 0; i < P.length; i += 4000) file.write(P.slice(i, i + 4000).map((p) => JSON.stringify({ id: +p.id, name: p.name, cc: p.cc, a1: p.a1, lat: p.lat, lon: p.lon, pop: p.pop, type: p.type, q: p.q, odd: p.odd, links: p.links, local: p.local, shown: p.shown, names: Object.fromEntries([...p.names].map(([t, c]) => [t, [c.name, c.src, c.others, c.rival, c.sure ? 1 : 0, c.label, c.called]])) }) + '\n').join(''));
  file.end(); await finished(file);
}
log('done');
