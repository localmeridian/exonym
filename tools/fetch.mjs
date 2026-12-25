#!/usr/bin/env node
// Download what the build reads into raw/ (git-ignored). Files already there are kept: delete one, or
// pass --fresh, to take a new snapshot. Neither source keeps old versions, so raw/SNAPSHOT.json records
// the date and SHA-256 of everything, and each release carries the snapshot it was built from.
//
//   node tools/fetch.mjs [--fresh]
//
// GeoNames (CC BY 4.0): places, regions, countries, alternate names.
// Wikidata (CC0), through the QLever endpoint: labels in every language, native labels, Japanese
// readings, official languages, how many wikis have an article (a measure of how well known a place is),
// and those articles' titles.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { besideSite, betterKnown, namesakes, nearby, readRows, townsOf } from './nearby.mjs';
import { addresses, sameAddress, worthTitles } from './titles.mjs';
import { fold } from '../lib/text.js';

const RAW = new URL('../raw/', import.meta.url).pathname;
const FRESH = process.argv.includes('--fresh');
const UA = { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)' };
// a fresh snapshot leaves none of the old answers behind
if (FRESH && existsSync(RAW + 'wikidata')) for (const f of readdirSync(RAW + 'wikidata')) if (/^(linked|titles|articles)-/.test(f)) rmSync(RAW + 'wikidata/' + f);
const have = (f) => !FRESH && existsSync(RAW + f) && statSync(RAW + f).size > 0;
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
for (const d of ['geonames', 'wikidata']) mkdirSync(RAW + d, { recursive: true });

async function retry(what, fn, tries = 8) {
  const until = Date.now() + 2 * 3600e3;
  for (let i = 1; ; ) {
    try { return await fn(); } catch (e) {
      if (i === tries || Date.now() > until) throw new Error(`${what}: ${e.message}`);
      const s = e.wait ? e.wait + 5 : 5 * 2 ** Math.min(i++, 6); // told how long to wait, wait that long; else a little longer each time
      say(`  ${what}: ${e.message}; again in ${s} s`);
      await new Promise((r) => setTimeout(r, s * 1000));
    }
  }
}

/** Run jobs, at most n at a time (QLever refuses more than a few at once). */
async function pool(n, jobs) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await queue.shift()(); }));
}

// ── GeoNames
const GEONAMES = 'https://download.geonames.org/export/dump/';
const geonames = ['cities500.zip', 'admin1CodesASCII.txt', 'countryInfo.txt', 'alternateNamesV2.zip'].map((f) => async () => {
  if (have('geonames/' + f)) return say(`have  geonames/${f}`);
  await retry(f, async () => {
    const r = await fetch(GEONAMES + f, { headers: UA });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    await pipeline(Readable.fromWeb(r.body), createWriteStream(RAW + 'geonames/' + f + '.part'));
    if (f.endsWith('.zip')) execFileSync('unzip', ['-tq', RAW + 'geonames/' + f + '.part'], { stdio: 'ignore' });
    renameSync(RAW + 'geonames/' + f + '.part', RAW + 'geonames/' + f);
  });
  say(`got   geonames/${f} ${(statSync(RAW + 'geonames/' + f).size / 1e6).toFixed(1)} MB`);
});

// ── Wikidata
const PREFIX = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#> PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX schema: <http://schema.org/> `;
const wikidata = (file, query) => async () => {
  file = `wikidata/${file}.tsv.gz`;
  if (have(file)) return say(`have  ${file}`);
  const t = Date.now(); let host = 'https://qlever.dev/api/wikidata';
  const body = await retry(file, async () => {
    const r = await fetch(host, {
      method: 'POST', body: new URLSearchParams({ query: PREFIX + query }),
      headers: { ...UA, Accept: 'text/tab-separated-values' }, signal: AbortSignal.timeout(180000),
    });
    // QLever allows 600 s of query time an hour; a full snapshot can use that up, and then it says how long to wait
    const wait = +r.headers.get('retry-after') || 0;
    // a question about a few items is one that Wikidata's own service can answer meanwhile
    if (!r.ok && wait > 60 && query.length < 20000 && !host.includes('wikidata.org')) { host = 'https://query.wikidata.org/sparql'; throw Object.assign(new Error(`HTTP ${r.status}, wait ${wait} s; asking Wikidata itself`), { wait: 1 }); }
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { wait });
    const b = Buffer.from(await r.arrayBuffer());
    if (b[0] !== 63) throw new Error('not a table: ' + b.subarray(0, 80)); // a result starts with its header, ?g or ?i
    return b;
  });
  writeFileSync(RAW + file, gzipSync(body));
  say(`got   ${file} ${(body.length / 1e6).toFixed(1)} MB in ${Math.round((Date.now() - t) / 1000)} s`);
};

const col = (f, i) => readFileSync(RAW + f, 'utf8').split('\n').filter((l) => l && l[0] !== '#').map((l) => l.split('\t')[i]).filter(Boolean);
const labels = (ids) => `SELECT ?g ?i ?l WHERE { VALUES ?g { ${ids.map((i) => `"${i}"`).join(' ')} } ?i wdt:P1566 ?g . ?i rdfs:label ?l }`;

await pool(4, geonames);
if (!have('geonames/cities500.txt')) execFileSync('unzip', ['-oq', RAW + 'geonames/cities500.zip', '-d', RAW + 'geonames']);
const ids = col('geonames/cities500.txt', 0);
const areas = [...col('geonames/admin1CodesASCII.txt', 3), ...col('geonames/countryInfo.txt', 16)];
const N = 20000, batches = [];
for (let k = 0; k * N < ids.length; k++) batches.push(wikidata(`labels-${String(k).padStart(2, '0')}`, labels(ids.slice(k * N, (k + 1) * N))));
await pool(2, [
  wikidata('labels-areas', labels(areas)),
  wikidata('native', 'SELECT ?g ?l WHERE { ?i wdt:P1566 ?g . ?i wdt:P1705 ?l }'),
  wikidata('kana', 'SELECT ?g ?l WHERE { ?i wdt:P1566 ?g . ?i wdt:P1814 ?l }'),
  wikidata('official-language', 'SELECT ?g ?c WHERE { ?i wdt:P1566 ?g . ?i wdt:P37 ?l . ?l wdt:P424 ?c }'),
  wikidata('sitelinks', 'SELECT ?g ?i ?n WHERE { ?i wdt:P1566 ?g . ?i wikibase:sitelinks ?n . FILTER(?n > 3) }'),
  ...batches,
]);

// ── Places whose Wikidata link is missing or doubtful
// Wikidata's own GeoNames ids are sometimes wrong (Geneva's led to an office in Geneva). GeoNames also links
// to Wikidata, so where the two disagree, or Wikidata's side is obscure, fetch the item GeoNames names too.
const table = (f) => gunzipSync(readFileSync(RAW + 'wikidata/' + f + '.tsv.gz')).toString().split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'));
const known = new Map(); // geonames id → items well known enough to trust
for (const [g, i, n] of table('sitelinks')) if (+n >= 10) (known.get(g.slice(1, -1)) ?? known.set(g.slice(1, -1), new Set()).get(g.slice(1, -1))).add(i.slice(1, -1).split('/').pop());
const wanted = new Set([...ids, ...areas]), more = new Set(), articles = new Map(); // geonames id → its article's address
const joined = new Map(), join = (g, q) => (joined.get(g) ?? joined.set(g, new Set()).get(g)).add(q); // geonames id → every item it may be
for (const [g, i] of table('sitelinks')) join(g.slice(1, -1), i.slice(1, -1).split('/').pop());
const alt = spawn('unzip', ['-p', RAW + 'geonames/alternateNamesV2.zip', 'alternateNamesV2.txt'], { stdio: ['ignore', 'pipe', 'inherit'] });
for await (const line of createInterface({ input: alt.stdout })) {
  const f = line.split('\t', 4);
  if (f[2] === 'link' && wanted.has(f[1])) for (const u of addresses(f[3])) (articles.get(f[1]) ?? articles.set(f[1], []).get(f[1])).push(u);
  if (f[2] === 'wkdt') join(f[1], f[3]);
  if (f[2] === 'wkdt' && wanted.has(f[1]) && /^Q\d+$/.test(f[3]) && !known.get(f[1])?.has(f[3])) more.add(f[3]);
}
say(`${more.size} items named only by GeoNames`);
const items = [...more], M = 12000, extra = [];
for (let k = 0; k * M < items.length; k++) {
  const v = `VALUES ?i { ${items.slice(k * M, (k + 1) * M).map((q) => 'wd:' + q).join(' ')} }`;
  extra.push(`linked-labels-${k}`);
  await pool(1, [
    wikidata(`linked-labels-${k}`, `SELECT ?i ?l WHERE { ${v} ?i rdfs:label ?l }`),
    wikidata(`linked-facts-${k}`, `SELECT ?i ?n ?l WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i wdt:P1705 ?l } }`),
  ]);
  extra.push(`linked-facts-${k}`);
}

// From here on the questions depend on the answers so far, so each file is named after what was asked, and
// nothing is asked twice.
const ON_DISK = readdirSync(RAW + 'wikidata').map((f) => f.replace('.tsv.gz', ''));
if (!FRESH) for (const f of ON_DISK.filter((f) => /^linked-labels-[a-z]/.test(f))) if (ON_DISK.includes(f.replace('labels', 'facts'))) extra.push(f, f.replace('labels', 'facts'));
const idOf = (s) => s.slice(s.lastIndexOf('/') + 1, -1), name = (list) => createHash('sha256').update(list.join()).digest('hex').slice(0, 8);
const chunks = (list, n = M) => Array.from({ length: Math.ceil(list.length / n) }, (_, k) => list.slice(k * n, (k + 1) * n));
/** Fetch the names and counts of items we don't have yet. */
const held = new Set();
async function details(wanted, kind = 'linked') {
  if (!FRESH && kind !== 'linked') for (const f of ON_DISK.filter((f) => f.startsWith(kind + '-labels-'))) if (ON_DISK.includes(f.replace('labels', 'facts')) && !extra.includes(f)) extra.push(f, f.replace('labels', 'facts'));
  const got = new Set(extra.filter((f) => f.startsWith('linked-facts-') || f.startsWith(kind + '-facts-')).flatMap(table).map((r) => idOf(r[0]))), x = kind === 'linked' ? 'x' : '';
  for (const some of chunks([...new Set(wanted)].filter((q) => !got.has(q) && !held.has(q)).sort())) {
    const v = `VALUES ?i { ${some.map((q) => 'wd:' + q).join(' ')} }`, key = name(some);
    await wikidata(`${kind}-labels-${x}${key}`, `SELECT ?i ?l WHERE { ${v} ?i rdfs:label ?l }`)();
    await wikidata(`${kind}-facts-${x}${key}`, `SELECT ?i ?n ?l WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i wdt:P1705 ?l } }`)();
    extra.push(`${kind}-labels-${x}${key}`, `${kind}-facts-${x}${key}`);
  }
}

// Places with no item on either side, or an item never called that: one of the same name a few kilometres away, or
// the item of the article GeoNames links to
// Since 2025 Wikidata gives a name that is the same in most languages once, for all of them ("mul"), and takes the English one away: Cainta, 28 wikis
const CALLED = { '': 'FILTER(LANG(?l) = "en")', '-mul': 'FILTER(LANG(?l) = "mul") FILTER NOT EXISTS { ?i rdfs:label ?e . FILTER(LANG(?e) = "en") }' };
for (const k in CALLED) {
  await wikidata('settlements' + k, `SELECT DISTINCT ?i ?n ?c ?l WHERE { { ?i wdt:P31/wdt:P279* wd:Q486972 } UNION { ?i wdt:P31/wdt:P279* wd:Q56061 } ?i wikibase:sitelinks ?n . FILTER(?n > 1) ?i wdt:P625 ?c . ?i rdfs:label ?l . ${CALLED[k]} }`)();
  await wikidata('islands' + k, `SELECT DISTINCT ?i ?n ?c ?l WHERE { ?i wdt:P31/wdt:P279* wd:Q23442 . ?i wikibase:sitelinks ?n . FILTER(?n > 4) ?i wdt:P625 ?c . ?i rdfs:label ?l . ${CALLED[k]} }`)();
  extra.push('settlements' + k, 'islands' + k);
}
const settlements = Object.keys(CALLED).flatMap((k) => table('settlements' + k)), islands = Object.keys(CALLED).flatMap((k) => table('islands' + k));
{
  const has = new Map(); // geonames id → what its items are called, in every language
  batches.forEach((_, k) => { for (const [g, i, l] of table(`labels-${String(k).padStart(2, '0')}`)) { const id = g.slice(1, -1); held.add(idOf(i)); (has.get(id) ?? has.set(id, new Set()).get(id)).add(fold(l.replace(/^"|"(@[\w-]+)?$/g, '').replace(/\s*[(,].*$/, ''))); } });
  const wellKnown = (f) => known.has(f[0]) || +f[14] < 1000 || (+f[14] < 15000 && heard.has(f[0])), called = (f) => +f[14] < 15000 || [f[1], f[2]].some((n) => has.get(f[0]).has(fold(n)));
  const heard = new Set(table('sitelinks').map(([g]) => g.slice(1, -1))); // a small town's entry in four wikis or more is good enough
  const towns = readFileSync(RAW + 'geonames/cities500.txt', 'utf8').split('\n').map((l) => l.split('\t')).filter((f) => f[0]);
  const lost = towns.filter((f) => !(has.has(f[0]) && wellKnown(f) && called(f))).map((f) => ({ id: f[0], name: f[1], ascii: f[2], also: +f[14] >= 15000 ? f[3] : '', lat: +f[4], lon: +f[5], cc: f[8], a1: f[10], small: has.has(f[0]) && +f[14] < 15000 })); // small: has an entry, if a poor one; only looked for close by
  const found = nearby(lost, readRows(settlements)), left = lost.filter((p) => !found.get(p.id)?.[1] && !p.small);
  say(`${lost.length} places without an item, or with a doubtful one; near them, ${found.size} items of the same name, ${[...found.values()].filter((f) => !f[1]).length} of them nearly the same`);

  const ask = [...new Set([...left.map((p) => p.id), ...towns.filter((f) => +f[14] >= 5000).map((f) => f[0])].flatMap((id) => articles.get(id) ?? []))].sort();
  say(`${ask.length} addresses of articles GeoNames links to`);
  const items = new Set([...found.values()].map((f) => f[0]));
  for (const q of townsOf(towns.map((f) => ({ id: f[0], name: f[1], lat: +f[4], lon: +f[5], cc: f[8], a1: f[10] })), (id) => joined.get(id), readRows(settlements)).values()) items.add(q);
  // the town's own entry, where its abbey or station is what GeoNames leads to
  const english = new Map(); for (const [g, , l] of batches.flatMap((_, k) => table(`labels-${String(k).padStart(2, '0')}`))) if (/"@en$/.test(l)) { const id = g.slice(1, -1); (english.get(id) ?? english.set(id, []).get(id)).push(l.slice(1, -4)); }
  for (const q of besideSite(towns.map((f) => ({ id: f[0], name: f[1], lat: +f[4], lon: +f[5] })), (id) => english.get(id), readRows(settlements)).values()) items.add(q);
  // whoever has a better known namesake beside it: the town for its centre, the island for its town
  const count = new Map([...table('sitelinks'), ...extra.filter((f) => /^linked-facts-/.test(f)).flatMap(table).map(([i, n]) => [0, i, n.replace(/^"|".*$/g, '')])].map(([, i, n]) => [idOf(i), +n]));
  const better = betterKnown(towns.map((f) => ({ id: f[0], name: f[1], ascii: f[2], lat: +f[4], lon: +f[5] })), (id) => Math.max(0, ...[...joined.get(id) ?? []].map((q) => count.get(q) ?? 0)), readRows(settlements), readRows(islands));
  for (const b of better.values()) for (const q of Object.values(b)) items.add(q);
  const kin = new Set(), same = namesakes(towns.map((f) => ({ id: f[0], name: f[1], lat: +f[4], lon: +f[5], cc: f[8] })), readRows(settlements));
  for (const [id, some] of same) for (const q of some) if (!joined.get(id)?.has(q)) kin.add(q);
  say(`${better.size} places with a better known entry of the same name beside theirs`);
  for (const some of chunks(ask)) {
    const f = `articles-${name(some)}`;
    await wikidata(f, `SELECT ?i ?a WHERE { VALUES ?a { ${some.map((a) => `<${a}>`).join(' ')} } ?a schema:about ?i }`)();
    extra.push(f); for (const [i] of table(f)) items.add(idOf(i));
  }
  // Regions that neither side joins to any entry, though GeoNames links each to its article: Vietnam's provinces as merged in 2025, Nepal's,
  // Metro Manila. Asked apart, so that the questions about towns stay as they were; and not for a region that has an entry, whose names would
  // come back newer than its neighbours'
  const entered = new Set(table('labels-areas').map(([g]) => g.slice(1, -1)));
  const ofAreas = [...new Set(areas.filter((id) => !joined.has(id) && !entered.has(id)).flatMap((id) => articles.get(id) ?? []))].sort();
  if (ofAreas.length) {
    const f = `articles-areas-${name(ofAreas)}`;
    await wikidata(f, `SELECT ?i ?a WHERE { VALUES ?a { ${ofAreas.map((a) => `<${a}>`).join(' ')} } ?a schema:about ?i }`)();
    extra.push(f); for (const [i] of table(f)) items.add(idOf(i));
    say(`${ofAreas.length} addresses of articles about regions without an entry; ${table(f).length} lead to one`);
  }
  // and the items our own corrections name
  const ours = JSON.parse(readFileSync(new URL('../data/corrections.json', import.meta.url), 'utf8'));
  for (const q of Object.values(ours.item)) if (/^Q\d+$/.test(q)) items.add(q);
  await details(items);
  await details(kin, 'kin'); // kept apart: these lend names, and have no say in which item a place is

  // GeoNames' links to Wikipedia go astray by name (Mer to the sea). Where is each of these, if it is anywhere?
  const town = new Set(settlements.map((r) => idOf(r[0]))), linked = new Set(extra.filter((f) => /^articles-(?!areas-)/.test(f)).flatMap(table).map((r) => idOf(r[0])));
  for (const some of chunks([...linked].filter((q) => !town.has(q)).sort())) {
    const f = `where-${name(some)}`;
    await wikidata(f, `SELECT ?i ?c WHERE { VALUES ?i { ${some.map((q) => 'wd:' + q).join(' ')} } OPTIONAL { ?i wdt:P625 ?c } }`)();
    extra.push(f);
  }
}

// The titles of the places' articles, which are in their addresses
{
  const pops = new Map(readFileSync(RAW + 'geonames/cities500.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')).map((f) => [f[0], +f[14]]));
  const want = worthTitles(pops, table('sitelinks'), extra.filter((f) => /^(linked|kin)-facts-/.test(f)).flatMap(table));
  const got = new Set(FRESH ? [] : ON_DISK.filter((f) => /^titles-/.test(f)).flatMap((f) => { extra.push(f); return table(f).map((r) => idOf(r[0])); }));
  const need = want.filter((q) => !got.has(q));
  say(`${need.length} items to ask for their articles' titles`);
  for (const some of chunks(need)) {
    await wikidata(`titles-${name(some)}`, `SELECT ?i ?a WHERE { VALUES ?i { ${some.map((q) => 'wd:' + q).join(' ')} } ?a schema:about ?i }`)();
    extra.push(`titles-${name(some)}`);
  }
}

// What else the big places are called, or were (キエフ, Bombay): to be found by, not to be shown
{
  const big = readFileSync(RAW + 'geonames/cities500.txt', 'utf8').split('\n').map((l) => l.split('\t')).filter((f) => f[0] && (+f[14] >= 100000 || f[7] === 'PPLC' || f[7] === 'PPLA'));
  const many = new Map(table('sitelinks').map(([, i, n]) => [idOf(i), +n]));
  for (const some of chunks([...new Set(big.flatMap((f) => [...(joined.get(f[0]) ?? [])]))].filter((q) => (many.get(q) ?? 0) >= 10).sort(), 5000)) {
    const f = `aliases-${name(some)}`;
    await wikidata(f, `PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT ?i ?l WHERE { VALUES ?i { ${some.map((q) => 'wd:' + q).join(' ')} } ?i skos:altLabel ?l }`)();
    extra.push(f);
  }
}

// What else the regions are called: the short names they are typed by (加州, 德州), to be found by and not shown
{
  const ours = JSON.parse(readFileSync(new URL('../data/corrections.json', import.meta.url), 'utf8'));
  const finer = Object.entries(ours.finer ?? {}).filter(([k]) => k !== 'about').flatMap(([, v]) => Object.values(v).map((r) => r.id));
  const qs = [...col('geonames/admin1CodesASCII.txt', 3), ...finer].flatMap((g) => (/^Q\d+$/.test(ours.item[g] ?? '') ? [ours.item[g]] : [...(joined.get(g) ?? [])]));
  for (const some of chunks([...new Set(qs)].sort(), 1500)) { // few enough at a time for Wikidata itself to answer, should QLever be out of time
    const f = `aliases-areas-${name(some)}`;
    await wikidata(f, `PREFIX skos: <http://www.w3.org/2004/02/skos/core#> SELECT ?i ?l WHERE { VALUES ?i { ${some.map((q) => 'wd:' + q).join(' ')} } ?i skos:altLabel ?l }`)();
    extra.push(f);
  }
}

// The cities that stood there before, which our corrections name (Constantinople): a few dozen, so straight from Wikidata
{
  const old = [...new Set(Object.values(JSON.parse(readFileSync(new URL('../data/corrections.json', import.meta.url), 'utf8')).former ?? {}).flat())].sort(), file = `wikidata/former-${name(old)}.tsv.gz`;
  if (have(file)) say(`have  ${file}`);
  else {
    const rows = ['?i\t?l'];
    for (const some of chunks(old, 50)) {
      const { entities } = await retry(file, async () => {
        const r = await fetch('https://www.wikidata.org/w/api.php?' + new URLSearchParams({ action: 'wbgetentities', format: 'json', props: 'labels|aliases', ids: some.join('|') }), { headers: UA, signal: AbortSignal.timeout(60000) });
        if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { wait: +r.headers.get('retry-after') || 0 });
        return r.json();
      });
      for (const [q, e] of Object.entries(entities)) for (const { language, value } of [...Object.values(e.labels ?? {}), ...Object.values(e.aliases ?? {}).flat()]) rows.push(`<http://www.wikidata.org/entity/${q}>\t"${value.replace(/[\t\n]/g, ' ').replace(/"/g, '\\"')}"@${language}`);
    }
    writeFileSync(RAW + file, gzipSync(rows.join('\n') + '\n')); say(`got   ${file} ${rows.length - 1} names`);
  }
  extra.push(file.slice(9, -7));
}

// ── What this snapshot is
const files = ['geonames/cities500.zip', 'geonames/admin1CodesASCII.txt', 'geonames/countryInfo.txt', 'geonames/alternateNamesV2.zip',
  ...['labels-areas', 'native', 'kana', 'official-language', 'sitelinks', ...new Set(extra), ...batches.map((_, k) => `labels-${String(k).padStart(2, '0')}`)].map((f) => `wikidata/${f}.tsv.gz`)];
const snapshot = {};
await Promise.all(files.map(async (f) => {
  const h = createHash('sha256');
  await pipeline(createReadStream(RAW + f), h);
  snapshot[f] = { bytes: statSync(RAW + f).size, taken: statSync(RAW + f).mtime.toISOString().slice(0, 10), sha256: h.digest('hex') };
}));
writeFileSync(RAW + 'SNAPSHOT.json', JSON.stringify(snapshot, null, 1) + '\n');
say(`done: ${files.length} files, raw/SNAPSHOT.json written`);
