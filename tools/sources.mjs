// Reading raw/ into memory: places, regions and countries, each with everything the sources call it.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { gunzipSync } from 'node:zlib';
import { fold } from '../lib/text.js';
import { apart } from './families.mjs';
import { addresses, article, sameAddress } from './titles.mjs';
import { besideSite, betterKnown, borrowed, isArea, isIsle, isSeat, namesakes, nearby, readRows, sameName, sharing, townsOf } from './nearby.mjs';

const RAW = new URL('../raw/', import.meta.url).pathname;
const rows = (f) => readFileSync(RAW + 'geonames/' + f, 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('\t'));
// neighbourhoods, and places that are gone or empty
const NOT_TOWNS = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW', 'PPLCH']);

function* tsv(file) {
  const text = gunzipSync(readFileSync(RAW + 'wikidata/' + file + '.tsv.gz')).toString('utf8');
  let i = text.indexOf('\n') + 1;
  while (i > 0 && i < text.length) {
    let j = text.indexOf('\n', i); if (j < 0) j = text.length;
    yield text.slice(i, j).split('\t');
    i = j + 1;
  }
}
const bare = (s) => s.slice(1, -1);
const qid = (s) => s.slice(s.lastIndexOf('/') + 1, -1);
const literal = (s) => { const i = s.lastIndexOf('"@'); return i < 0 ? [bare(s), ''] : [s.slice(1, i).replace(/\\"/g, '"'), s.slice(i + 2).toLowerCase()]; };

// One upload to GeoNames in 2026 gave some 7,000 places the same 29 languages one after another. Where Wikidata had a name it has that one,
// and where it had none a program made one up: "Hard Bargain" is صفقة صعبة, Prijedor "Прибой", Žiri "Зири". No one is known to say these
const MADE_UP = { from: 20381634, to: 20985742, langs: new Set('en ru ar kk tr uz ky id ms es fr hi bn ur am az de fa ha ja jv om pa ps pt so sw tg tt'.split(' ')) };

// Wikidata also lists what was official once, or never: Etruscan in Cerveteri, Japanese in the Gobi, seven languages on Mount Athos.
// (Lviv has five, and languagesOf() takes no notice of so many)
const STRAY = new Set(['MN ja', 'IT ett', ...'grc cu bg ka ro ru sq sr'.split(' ').map((l) => 'GR ' + l)]);

export async function load(languages, corrections, log = () => {}) {
  const codes = new Set(languages.flatMap((l) => l.from)), gnCodes = new Set(languages.flatMap((l) => l.gn));
  const national = new Set(languages.filter((l) => !l.regional).flatMap((l) => l.from)), nationalGn = new Set(languages.filter((l) => !l.regional).flatMap((l) => l.gn)); national.add('mul'); nationalGn.add('');
  codes.add('mul'); for (const c of ['wkdt', 'link', 'abbr', '']) gnCodes.add(c);

  const countries = new Map(), regions = new Map(), places = new Map(), all = new Map();
  for (const f of rows('countryInfo.txt')) if (!['CS', 'AN'].includes(f[0])) countries.set(f[0], { id: f[16], cc: f[0], iso: f[2], name: f[4], langs: (f[15] || '').split(',').filter(Boolean), area: true, pop: +f[7] });
  for (const f of rows('admin1CodesASCII.txt')) regions.set(f[0], { id: f[3], code: f[0], cc: f[0].slice(0, 2), name: f[1].replace(/ǝ/g, 'ə') /* Gəncə, not with the look-alike of another alphabet */, ascii: f[2], area: true, fix: corrections.regions?.[f[0]] });
  // Where GeoNames' regions are out of date, the division below them stands in: Taiwan's 22 cities and counties, not its four old provinces
  const finer = corrections.finer ?? {};
  for (const cc in finer) if (cc !== 'about') {
    for (const code of [...regions.keys()]) if (code.startsWith(cc + '.')) regions.delete(code);
    for (const [k, r] of Object.entries(finer[cc])) regions.set(`${cc}.${k}`, { id: r.id, code: `${cc}.${k}`, cc, name: r.name, ascii: r.name, area: true, fix: corrections.regions?.[`${cc}.${k}`] });
  }
  for (const f of rows('cities500.txt')) {
    const add = corrections.add?.[f[0]]; if (add) add.pop ??= +f[14] || 0;
    if (NOT_TOWNS.has(f[7]) || add || corrections.drop[f[0]] || /duplicate|https?:/i.test(f[1])) continue; // GeoNames' editors leave notes in names
    places.set(f[0], { id: f[0], name: f[1], ascii: f[2], also: +f[14] >= 15000 ? f[3] : '',  lat: +f[4], lon: +f[5], type: f[7] === 'PPLA2' && finer[f[8]]?.[f[11]] ? 'PPLA' /* the seat of what is the region here */ : f[7], cc: f[8], a1: finer[f[8]]?.[f[11]] ? f[11] : f[10], pop: +f[14] || 0, tz: f[17], fix: corrections.names[f[0]], was: corrections.renamed?.[f[0]] });
    const move = corrections.move?.[f[0]]; if (move) Object.assign(places.get(f[0]), { ...(move.at && { lat: move.at[0], lon: move.at[1] }), a1: move.a1, ...(move.cc && { cc: move.cc }) }); // without `at`: where it is, in another region
  }
  for (const [id, p] of Object.entries(corrections.add ?? {})) if (Array.isArray(p.at)) places.set(id, { id, name: p.name, ascii: fold(p.name), also: '', lat: p.at[0], lon: p.at[1], type: 'PPLA2', cc: p.cc, a1: p.a1, pop: p.pop ?? 0, tz: p.tz, fix: corrections.names[id] });
  for (const m of [countries, regions, places]) for (const p of m.values()) if (p.id) all.set(p.id, p);
  log(`${places.size} places, ${regions.size} regions, ${countries.size} countries`);

  // GeoNames alternate names: id, place, language, name, preferred, short, colloquial, historic
  const said = new Map(), upload = new Map();
  const alternate = (p, f) => (nationalGn.has(f[0]) ? (p.alts ??= []) : (p.regionalAlts ??= [])).push([f[0], f[1], f[2] === '1', f[3] === '1']);
  const unzip = spawn('unzip', ['-p', RAW + 'geonames/alternateNamesV2.zip', 'alternateNamesV2.txt'], { stdio: ['ignore', 'pipe', 'inherit'] });
  for await (const line of createInterface({ input: unzip.stdout })) {
    const a = line.indexOf('\t') + 1, b = line.indexOf('\t', a), id = line.slice(a, b);
    const p = all.get(id);
    if (!p) continue;
    const f = line.slice(b + 1).split('\t');
    if (!gnCodes.has(f[0])) continue;
    if (f[0] === 'wkdt') { said.set(id, f[1]); continue; }
    if (f[0] === 'link') { const [a] = addresses(f[1]); if (a) (p.pages ??= []).push(sameAddress(a)); continue; }
    if (f[0] === 'abbr') { if (p.pop >= 100000 && f[4] !== '1' && f[5] !== '1' && f[1].length > 1) (p.short ??= []).push(f[1]); continue; }
    if (f[4] === '1' || f[5] === '1') { (p.old ??= []).push([f[0], f[1]]); continue; }
    const n = +line.slice(0, a - 1); if (n >= MADE_UP.from && n <= MADE_UP.to && MADE_UP.langs.has(f[0])) { let u = upload.get(p); if (!u) upload.set(p, (u = [])); u.push(f); continue; }
    alternate(p, f);
  }
  let madeUp = 0;
  for (const [p, u] of upload) { // one or two languages are someone's own work; the country's own languages stay
    const own = new Set((countries.get(p.cc)?.langs ?? []).map((l) => l.split('-')[0])), all = new Set(u.map((f) => f[0])).size >= 5;
    for (const f of u) if (all && !own.has(f[0])) madeUp++; else alternate(p, f);
  }
  log(`GeoNames names read; ${madeUp} that a program made up left out`);

  // Wikidata items: labels, and how many wikis write about them
  const links = new Map(), items = new Map(), offered = new Map();
  for (const [, i, n] of tsv('sitelinks')) links.set(qid(i), +n);
  // labels in regional languages are kept apart: many are made by programs, and must not decide which item a place is
  const regionally = new Map();
  const label = (q, l) => { const [text, code] = literal(l); if (!codes.has(code)) return; const to = national.has(code) ? items : regionally; let m = to.get(q); if (!m) to.set(q, (m = {})); m[code] = text; };
  const files = readdirSync(RAW + 'wikidata').map((f) => f.replace('.tsv.gz', ''));
  for (const f of files.filter((f) => /^labels-/.test(f))) for (const [g, i, l] of tsv(f)) {
    if (!l) continue;
    const id = bare(g), q = qid(i);
    if (!all.has(id)) { label(q, l); continue; } // a neighbourhood's, which one of our corrections or a namesake may still want
    let o = offered.get(id); if (!o) offered.set(id, (o = new Set())); o.add(q);
    label(q, l);
  }
  const kin = new Map(); // entries of the same name beside a place: they lend names, and have no say in which item it is
  for (const f of files.filter((f) => /^kin-labels-/.test(f))) for (const [i, l] of tsv(f)) if (l) { const [text, code] = literal(l), q = qid(i); if (!national.has(code)) continue; let m = kin.get(q); if (!m) kin.set(q, (m = {})); m[code] = text; }
  const native = new Map(), nativeItem = new Map();
  const push = (m, k, v) => { const a = m.get(k); if (a) a.push(v); else m.set(k, [v]); };
  for (const f of files.filter((f) => /^linked-labels-/.test(f))) for (const [i, l] of tsv(f)) if (l) label(qid(i), l);
  for (const f of files.filter((f) => /^linked-facts-/.test(f))) for (const [i, n, l] of tsv(f)) { links.set(qid(i), parseInt(n.replace(/\D/g, ''), 10) || 0); if (l) push(nativeItem, qid(i), literal(l)); }
  for (const [g, l] of tsv('native')) if (l && all.has(bare(g))) push(native, bare(g), literal(l));
  const titles = new Map(); // item → language code → the title of its article
  for (const f of files.filter((f) => /^titles-/.test(f))) for (const [i, a] of tsv(f)) { const t = a && article(a); if (!t) continue; let m = titles.get(qid(i)); if (!m) titles.set(qid(i), (m = {})); m[t[0]] = t[1]; }
  const aliases = new Map(); // item → what else it is called, in the national languages
  for (const f of files.filter((f) => /^aliases-/.test(f))) for (const [i, l] of tsv(f)) { const [text, code] = l ? literal(l) : []; if (text && national.has(code) && text.length < 60) push(aliases, qid(i), [text, code.split('-')[0]]); }
  const before = new Map(); // a city that stood where one of these does → every name for it
  for (const f of files.filter((f) => /^former-/.test(f))) for (const [i, l] of tsv(f)) { const [text] = l ? literal(l) : []; if (text && text.length < 60) push(before, qid(i), text.replace(/ ?[(（].*$/u, '')); }
  const about = new Map(), aboutArea = new Map(); // an article's address → the item it is about. A region's article is for the region alone: the village of Utrik is not Utirik Atoll
  for (const f of files.filter((f) => /^articles-/.test(f))) for (const [i, a] of tsv(f)) if (a) (/^articles-areas-/.test(f) ? aboutArea : about).set(sameAddress(a), qid(i));
  const kana = new Map(), official = new Map();
  for (const [g, l] of tsv('kana')) if (l && all.has(bare(g))) push(kana, bare(g), bare(l.replace(/"@[a-z-]+$/, '"')));
  for (const [g, c] of tsv('official-language')) if (c && all.has(bare(g)) && !STRAY.has(`${all.get(bare(g)).cc} ${bare(c)}`)) push(official, bare(g), bare(c));
  log(`${items.size} Wikidata items read`);

  // One item per place. Either side can point at the wrong thing (Geneva's id led to an office in Geneva),
  // so an item must be called what GeoNames calls the place, or at least be widely written about.
  let linked = 0, refused = 0, repaired = 0, lending = 0;
  // where neither side links to the other, or a sizeable town leads to something hardly anyone writes about: an item of the same name close by
  const obscure = (id, pop) => { const o = [...(offered.get(id) ?? []), said.get(id)].filter((q) => items.has(q)), n = Math.max(-1, ...o.map((q) => links.get(q) ?? 0)); return n < 0 || (pop >= 15000 && n < 10) || (pop >= 1000 && n < 2); }; // Isny's leads to an entry with nothing in it; Isny im Allgäu's is beside it
  // or it leads to something never called that, in any language: Santos to its whole metropolitan area
  const namesOf = (p) => new Set([p.name, p.ascii, ...(p.alts ?? []).map((a) => a[1])].filter(Boolean).map(fold));
  const agrees = (q, called) => Object.values(items.get(q) ?? {}).some((s) => called.has(fold(s.replace(/\s*[(,].*$/, ''))));
  const strange = (p) => { if (p.pop < 15000) return false; const called = namesOf(p); return ![...(offered.get(p.id) ?? []), said.get(p.id)].some((q) => agrees(q, called)); };
  // found close by as "Songnan Town": Songnan, unless both are written in Chinese and differ
  const han = (s) => /^\p{Script=Han}+$/u.test(s), beside = (p, q) => {
    if (!close.get(p.id)?.[1] || close.get(p.id)[0] !== q || !where.has(q)) return false;
    const [lat, lon] = where.get(q); if (111 * Math.hypot(lat - p.lat, (lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) > 5) return false;
    const ours = (p.alts ?? []).map((a) => a[1]).filter(han), theirs = Object.values(items.get(q) ?? {}).filter(han);
    return !ours.length || !theirs.length || ours.some((a) => theirs.some((b) => a.slice(0, 2) === b.slice(0, 2)));
  };
  const settled = readRows(files.filter((f) => /^settlements/.test(f)).flatMap((f) => [...tsv(f)])), town = new Set(settled.map((r) => r[0]));
  // GeoNames' links to Wikipedia go astray by name: Mer to the sea, Burshtyn to amber. One must lead to somewhere near here
  const where = new Map(settled.map((r) => [r[0], [r[2], r[3]]])), asked = new Set(town), spots = new Map();
  for (const r of settled) { const at = { lat: r[2], lon: r[3] }, a = spots.get(r[0]); if (a) a.push(at); else spots.set(r[0], [at]); } // some have two
  for (const f of files.filter((f) => /^where-/.test(f))) for (const [i, c] of tsv(f)) { asked.add(qid(i)); const m = /POINT\(([-\d.]+) ([-\d.]+)\)/i.exec(c ?? ''); if (m) where.set(qid(i), [+m[2], +m[1]]); }
  const stray = (p, q) => {
    if (!asked.has(q) || !places.has(p.id) || offered.get(p.id)?.has(q)) return false;
    const w = where.get(q); if (!w) return true;
    let d = Math.abs(w[1] - p.lon); if (d > 180) d = 360 - d;
    return 111 * Math.hypot(w[0] - p.lat, d * Math.cos(p.lat * Math.PI / 180)) > 80;
  };
  let astray = 0; const vague = (p) => town.size > 0 && (p.pages ?? []).some((a) => about.has(a) && !town.has(about.get(a))); // to a county, a station or a people of that name
  const close = settled.length ? nearby([...places.values()].filter((p) => obscure(p.id, p.pop) || strange(p) || vague(p)), settled) : new Map();
  const take = (p, q, own) => {
    p.q = q; p.links = links.get(q) ?? 0; p.labels = items.get(q); p.titles = titles.get(q); p.regionalLabels = regionally.get(q); p.official = official.get(p.id); p.aliases = aliases.get(q); p.once = [...new Set([...(corrections.former?.[p.id] ?? []).flatMap((q) => before.get(q) ?? []), ...Object.values(corrections.once?.[p.id] ?? {}).flat(), ...(corrections.find?.[p.id] ?? [])])];
    p.native = own ? native.get(p.id) ?? nativeItem.get(q) : nativeItem.get(q);
    if (own) p.kana = kana.get(p.id);
  };
  for (const [id, p] of all) {
    const use = corrections.item?.[id]; // an item named in our corrections
    if (use === 'none') continue; // the item it leads to is another place's
    if (use && items.has(use)) { take(p, use, false); linked++; continue; }
    if (use) log(`WARNING: data/corrections.json joins ${id} ${p.name} to ${use}, which was not fetched`);
    const own = offered.get(id) ?? new Set(), cand = new Set(own);
    if (said.has(id) && items.has(said.get(id))) cand.add(said.get(id));
    if (close.get(id)?.[1] && items.has(close.get(id)[0])) cand.add(close.get(id)[0]);
    const pages = new Set((p.pages ?? []).map((a) => about.get(a)).filter((q) => items.has(q) && !(stray(p, q) && ++astray))); // what GeoNames' links to Wikipedia are about
    for (const q of pages) cand.add(q);
    // a region that nothing joins to an entry, or only to one never called that: the entry of the article GeoNames links it to. Never in place of
    // an entry it has, which may hold the name in the region's own language
    const ofArticle = p.area ? (p.pages ?? []).map((a) => aboutArea.get(a)).find((q) => items.has(q)) : undefined;
    if (!cand.size) { if (ofArticle) { take(p, ofArticle, false); p.byArticle = true; linked++; repaired++; } continue; }
    const called = namesOf(p);
    let best = null, score = -1, passed = null, most = -1;
    // GeoNames' links also lead to the ancient city under a town: Souk Ahras to Thagaste, İznik to Nicaea. Not where another item bears the town's own name
    const bears = (q) => items.has(q) && Object.values(items.get(q)).some((s) => { const f = fold(s.replace(/\s*[(,].*$/, '')); return f === fold(p.name) || (!!p.ascii && f === fold(p.ascii)); });
    const known = Math.max(4, ...[...cand].map((q) => 0.3 * (links.get(q) ?? 0))), proper = !/^(CN|JP)$/.test(p.cc) && [...cand].some((q) => bears(q) && (links.get(q) ?? 0) >= known);
    const other = (q) => { const n = items.get(q)?.en ?? items.get(q)?.mul; return proper && !bears(q) && !!n && apart(n, 'en', p.name, 'en') > 0.4; };
    for (const q of cand) {
      const n = links.get(q) ?? 0;
      if (!items.has(q)) continue;
      const plain = (agrees(q, called) || beside(p, q) ? 1000 : n >= 10 || pages.has(q) ? 0 : -1000) + n + (said.get(id) === q ? 0.5 : 0), linkedTo = pages.has(q) && (!town.size || town.has(q)) ? 500 : 0;
      const s = plain + (!proper || bears(q) ? linkedTo : 0) - (other(q) ? 400 : 0);
      if (s > score) { score = s; best = q; }
      if (plain + linkedTo > most) { most = plain + linkedTo; passed = q; } // the one GeoNames' link leads to
    }
    if (!best) { if (ofArticle) { take(p, ofArticle, false); p.byArticle = true; linked++; repaired++; } else refused++; continue; }
    linked++; if (!own.has(best)) repaired++;
    take(p, best, own.has(best));
    // Where the entry passed over is the municipality's, called nearly the same, it lends what the town's own hasn't got: Tapachula, for Tapachula de Córdova y Ordóñez. But not Phocaea, for Foça
    if (passed !== best) {
      const n = (items.get(passed)?.en ?? items.get(passed)?.mul)?.replace(/ (?:Municipality|District|Upazila)$/i, '');
      if (n && (apart(n, 'en', p.name, 'en') < 0.12 || (p.cc === 'MX' && fold(p.name).startsWith(fold(n) + ' ')))) {
        const labels = p.labels ?? {}, had = p.titles ?? {}, fill = (own, more) => ({ ...Object.fromEntries(Object.entries(more ?? {}).filter(([l]) => !labels[l] && !had[l])), ...own });
        p.labels = fill(labels, items.get(passed)); p.titles = fill(had, titles.get(passed)); lending++;
      }
    }
    if (p.pop >= 15000 && !agrees(best, called) && !pages.has(best)) p.odd = p.labels.en ?? Object.values(p.labels)[0]; // for the audit to look at
  }
  const title = (q) => items.get(q)?.en ?? items.get(q)?.mul;
  // whoever is left: an item close by with nearly the same name, unless another town has it already
  {
    const taken = new Set([...places.values()].filter((p) => p.q && !p.odd).map((p) => p.q)), left = [...places.values()].filter((p) => (!p.q || p.odd || (p.pop >= 1000 && p.links < 2 && !/^(CN|JP)$/.test(p.cc) && (links.get(close.get(p.id)?.[0]) ?? 0) >= 5 && sameName(p.name, title(close.get(p.id)[0])))) && !corrections.item?.[p.id]).sort((a, b) => b.pop - a.pop);
    let n = 0;
    for (const p of left) { const [q, exact] = close.get(p.id) ?? []; if (!q || exact || !items.has(q) || taken.has(q)) continue; if (!p.q) linked++; take(p, q, false); delete p.odd; taken.add(q); n++; }
    log(`${n} more by nearly the same name`);
    // Joined to the district of its name, when the town has an entry too: the town's names first, and the district's where it has none
    n = 0;
    const around = [...places.values()].filter((p) => p.q && isArea(p.labels?.en ?? p.labels?.mul) && !corrections.item?.[p.id]);
    for (const [id, q] of townsOf(around, (id) => [places.get(id).q], settled)) {
      const p = places.get(id); if (!items.has(q) || taken.has(q)) continue;
      const wide = { labels: p.labels, titles: p.titles, regionalLabels: p.regionalLabels, links: p.links, native: p.native }, seat = isSeat(p.labels?.en);
      take(p, q, false); taken.add(q); n++; if (seat) continue;
      const rest = (own, more) => ({ ...Object.fromEntries(Object.entries(more ?? {}).filter(([l]) => !p.labels[l])), ...own });
      p.titles = rest(p.titles, wide.titles); p.regionalLabels = rest(p.regionalLabels, wide.regionalLabels); p.links = Math.max(p.links, wide.links); p.native ??= wide.native; p.labels = rest(p.labels, wide.labels);
    }
    log(`${n} towns told from the district around them`);
    // Joined to its abbey, its station or the camp beside it, when the town has an entry too: the town's names, and none of the other's
    n = 0;
    for (const [id, q] of besideSite([...places.values()].filter((p) => p.q && !corrections.item?.[p.id]), (id) => [places.get(id).labels?.en], settled)) {
      const p = places.get(id); if (q === p.q || !items.has(q) || taken.has(q)) continue;
      take(p, q, false); delete p.odd; taken.add(q); n++;
    }
    log(`${n} towns told from an abbey, a station or the like`);
    // Joined to an entry few have written about, when the one everybody knows is beside it under the same name: that one's names first
    let isles = 0; n = 0;
    const less = (own, more, ok = () => true) => ({ ...Object.fromEntries(Object.entries(more ?? {}).filter(([l, s]) => !p_.labels?.[l] && !p_.titles?.[l] && ok(s))), ...own }); let p_;
    for (const [id, { town, isle }] of betterKnown([...places.values()].filter((p) => !corrections.item?.[p.id]), (id) => places.get(id).links ?? 0, settled, readRows(files.filter((f) => /^islands/.test(f)).flatMap((f) => [...tsv(f)])))) {
      const p = (p_ = places.get(id));
      if (town && items.has(town) && town !== p.q) {
        const was = { labels: p.labels, titles: p.titles, regionalLabels: p.regionalLabels, native: p.native };
        if (!p.q) linked++; take(p, town, false); delete p.odd; n++;
        p.regionalLabels = less(p.regionalLabels, was.regionalLabels); p.titles = less(p.titles, was.titles); p.native = was.native ?? p.native; p.labels = less(p.labels, was.labels);
      }
      // Ko Samui is the island, whatever its council is called; a town on Capri is not called "Capri Island"
      if (isle && items.has(isle) && isle !== p.q && (links.get(isle) ?? 0) >= 3 * (p.links ?? 0)) {
        const named = isIsle(p.name) || (native.get(p.id) ?? []).some(([s]) => isIsle(s)), ok = (s) => named || !isIsle(s);
        const labels = items.get(isle), t = titles.get(isle), r = regionally.get(isle);
        if (!p.q) { linked++; p.q = isle; }
        p.regionalLabels = less(p.regionalLabels, r, ok); const both = less(p.titles, t, ok); p.labels = less(p.labels, labels, ok); p.titles = both; p.links = Math.max(p.links ?? 0, links.get(isle) ?? 0); isles++;
      }
    }
    // The village and the commune around it, under one name: each may be known in languages the other isn't
    let shared = 0;
    for (const [id, some] of namesakes([...places.values()].filter((p) => p.labels && !corrections.item?.[p.id]), settled)) {
      const p = (p_ = places.get(id)), spoken = new Set((p.alts ?? []).map((a) => a[0])), own = Object.keys(p.labels).length, base = (l) => l.split('-')[0], has = new Set([...Object.keys(p.labels), ...Object.keys(p.titles ?? {})].map(base)); // not one kind of Chinese from here and one from there
      for (const q of some) if (q !== p.q && (items.has(q) || kin.has(q))) {
        const gap = (more) => Object.fromEntries(Object.entries(more ?? {}).filter(([l]) => l !== 'mul' && national.has(l) && !spoken.has(l) && !has.has(base(l))));
        const t = less(p.titles, gap(titles.get(q))); p.labels = less(p.labels, gap(items.get(q) ?? kin.get(q))); p.titles = t;
      }
      p.lent = new Set([...Object.keys(p.labels), ...Object.keys(p.titles ?? {})].filter((l) => !has.has(base(l))));
      if (Object.keys(p.labels).length > own) shared++;
    }
    log(`${n} places joined to the entry everybody knows, ${isles} told by the island they are on, ${shared} known in more languages by an entry of the same name around them`);
  }
  {
    for (const [id, { is }] of Object.entries(corrections.pop ?? {})) if (places.has(id)) places.get(id).pop = is; // not before: a large place is looked at harder
    const { suburbs, twice } = borrowed([...places.values()].map((p) => ({ ...p, links: p.links ?? 0 })));
    for (const id of suburbs.keys()) places.get(id).pop = 0; // the city's, not its own
    for (const [id, other] of twice) { const p = places.get(id), o = places.get(other); o.once = [...new Set([...(o.once ?? []), p.name])]; places.delete(id); }
    let filled = 0; // from Wikidata, where it counts the same thing: see tools/populations.mjs
    for (const [id, n] of Object.entries(JSON.parse(readFileSync(new URL('../data/populations.json', import.meta.url), 'utf8')).places)) { const p = places.get(id); if (p && !p.pop && !suburbs.has(id) && !corrections.pop?.[id]) { p.pop = n; filled++; } }
    log(`${filled} populations from Wikidata`);
    // Two joined to one item: the same town twice, or one of them with the other's names
    const fixed = (p) => !!(corrections.item?.[p.id] || corrections.names?.[p.id]), byHand = Object.entries(corrections.twin ?? {}).filter(([id, o]) => places.has(id) && places.has(String(o))).map(([id, o]) => [id, String(o)]);
    const { twice: again, astray: lost, copied } = sharing([...places.values()].filter((p) => !corrections.twin?.[p.id]), (q) => spots.get(q), title, fixed);
    for (const [id, other] of [...again, ...byHand]) {
      const p = places.get(id), o = places.get(other), w = spots.get(o?.q), off = (x) => Math.min(...w.map((w) => Math.hypot(x.lat - w.lat, (x.lon - w.lon) * Math.cos(w.lat * Math.PI / 180)) * 111)), called = title(o?.q); if (!p || !o) continue;
      o.pop = corrections.pop?.[other] ? o.pop : Math.max(o.pop, p.pop);
      if (w && off(o) > 3 && off(p) < off(o) - 2) { o.lat = p.lat; o.lon = p.lon; } // where the town is
      if (called && fold(o.name) !== fold(called) && fold(p.name) === fold(called)) [o.name, p.name, o.ascii] = [p.name, o.name, p.ascii]; // Hida, not Furukawa
      o.once = [...new Set([...(o.once ?? []), p.name, ...(p.once ?? [])])];
      if (/^PPLA/.test(p.type) && !/^PPL[AC]/.test(o.type)) o.type = p.type;
      places.delete(id);
    }
    for (const id of lost) {
      const p = places.get(id); if (!p) continue;
      // two Muhammadabads in one country are written alike there, though what other languages call the one says nothing of the other; in Chinese and the like, one sound has many spellings
      const namesake = !/^(CN|JP|KR|TW)$/.test(p.cc) && fold(p.name) === fold(title(p.q) ?? ''), spoken = new Set((countries.get(p.cc)?.langs ?? []).map((l) => l.split('-')[0])), there = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([l]) => spoken.has(l.split('-')[0]) && l !== 'en')), kept = namesake && { labels: there(p.labels), titles: there(p.titles), regionalLabels: there(p.regionalLabels) };
      for (const k of ['q', 'links', 'labels', 'titles', 'regionalLabels', 'aliases', 'once', 'native', 'lent', 'odd']) delete p[k];
      if (kept) Object.assign(p, kept);
      if (copied.has(id)) p.pop = 0;
    }
    log(`${again.size + byHand.length} more towns were here twice; ${lost.size} had the names of another, ${copied.size} its people too`);
    if (process.env.SHARING) writeFileSync(process.env.SHARING, JSON.stringify({ again: [...again], lost: [...lost], copied: [...copied] }));
    log(`${suburbs.size} suburbs had their city's population; ${twice.size} towns were here twice: ${[...twice].map(([id, o]) => `${id}=${o}`).join(' ')}`);
  }
  // the words that regions end with in each language (Province, provints, პროვინცია)
  const ends = {}, regionKinds = {};
  // a region joined by its article or by hand has no say in this: many are islands, and their word for island began to be cut off towns (Mozambik Adası)
  for (const g of regions.values()) if (!g.byArticle && !corrections.item?.[g.id]) for (const l in g.labels ?? {}) { const w = g.labels[l].split(' '); if (w.length > 1) (ends[l] ??= new Map()).set(w.at(-1), (ends[l].get(w.at(-1)) ?? 0) + 1); }
  for (const l in ends) regionKinds[l] = new Set([...ends[l]].filter(([w, n]) => n >= 12 && !/\p{Nd}/u.test(w)).map(([w]) => w));
  if (process.env.KINDS) writeFileSync(process.env.KINDS, Object.entries(regionKinds).map(([l, k]) => `${l}: ${[...k].join(' | ')}`).join('\n'));
  // what choosing names needs to know: is this officially a city (…市, …시)? what is its country in Arabic?
  for (const p of places.values()) {
    const L = p.labels;
    p.cityWord = p.cc === 'KR' || /市$/.test(L?.ja ?? '') || /市$/.test(L?.zh ?? '');
    p.landLabels = countries.get(p.cc)?.labels; p.regionLabels = regions.get(`${p.cc}.${p.a1}`)?.labels; p.regionKinds = regionKinds; p.langs = countries.get(p.cc)?.langs.map((l) => l.split('-')[0]);
  }
  log(`${linked} linked to Wikidata; ${repaired} through GeoNames' own link or by name and nearness; ${refused} links refused, ${astray} astray; ${lending} towns lent names by the municipality passed over`);
  return { countries, regions, places };
}
export const snapshot = () => (existsSync(RAW + 'SNAPSHOT.json') ? JSON.parse(readFileSync(RAW + 'SNAPSHOT.json')) : {});
