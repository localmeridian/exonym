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
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { nearby, readRows } from './nearby.mjs';
import { worthTitles } from './titles.mjs';

const RAW = new URL('../raw/', import.meta.url).pathname;
const FRESH = process.argv.includes('--fresh');
const UA = { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)' };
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
  const t = Date.now();
  const body = await retry(file, async () => {
    const r = await fetch('https://qlever.dev/api/wikidata', {
      method: 'POST', body: new URLSearchParams({ query: PREFIX + query }),
      headers: { ...UA, Accept: 'text/tab-separated-values' }, signal: AbortSignal.timeout(180000),
    });
    // QLever allows 600 s of query time an hour; a full snapshot can use that up, and then it says how long to wait
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { wait: +r.headers.get('retry-after') || 0 });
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
const wanted = new Set([...ids, ...areas]), more = new Set();
const alt = spawn('unzip', ['-p', RAW + 'geonames/alternateNamesV2.zip', 'alternateNamesV2.txt'], { stdio: ['ignore', 'pipe', 'inherit'] });
for await (const line of createInterface({ input: alt.stdout })) {
  const f = line.split('\t', 4);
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

// Places with no item on either side: one of the same name a few kilometres away, if there is one
await wikidata('settlements', `SELECT DISTINCT ?i ?n ?c ?l WHERE { { ?i wdt:P31/wdt:P279* wd:Q486972 } UNION { ?i wdt:P31/wdt:P279* wd:Q56061 } ?i wikibase:sitelinks ?n . FILTER(?n > 1) ?i wdt:P625 ?c . ?i rdfs:label ?l . FILTER(LANG(?l) = "en") }`)();
{
  const has = new Set(batches.flatMap((_, k) => table(`labels-${String(k).padStart(2, '0')}`).map((r) => r[0].slice(1, -1))));
  const wellKnown = (f) => known.has(f[0]) || +f[14] < 15000;
  const lost = readFileSync(RAW + 'geonames/cities500.txt', 'utf8').split('\n').map((l) => l.split('\t')).filter((f) => f[0] && !(has.has(f[0]) && wellKnown(f))).map((f) => ({ id: f[0], name: f[1], ascii: f[2], lat: +f[4], lon: +f[5] }));
  const found = [...new Set(nearby(lost, readRows(table('settlements'))).values())].sort();
  say(`${lost.length} places without an item, or with a doubtful one; ${found.length} items near them with the same name`);
  for (let k = 0; k * M < found.length; k++) {
    const v = `VALUES ?i { ${found.slice(k * M, (k + 1) * M).map((q) => 'wd:' + q).join(' ')} }`;
    await wikidata(`linked-labels-near-${k}`, `SELECT ?i ?l WHERE { ${v} ?i rdfs:label ?l }`)();
    await wikidata(`linked-facts-near-${k}`, `SELECT ?i ?n ?l WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i wdt:P1705 ?l } }`)();
    extra.push(`linked-labels-near-${k}`, `linked-facts-near-${k}`);
  }
  extra.push('settlements');
}

// Items our own corrections name
const chosen = Object.values(JSON.parse(readFileSync(new URL('../data/corrections.json', import.meta.url), 'utf8')).item).filter((q) => /^Q\d+$/.test(q)).sort();
if (chosen.length) {
  const v = `VALUES ?i { ${chosen.map((q) => 'wd:' + q).join(' ')} }`, key = createHash('sha256').update(chosen.join()).digest('hex').slice(0, 6);
  extra.push(`linked-labels-ours-${key}`, `linked-facts-ours-${key}`);
  await pool(1, [
    wikidata(`linked-labels-ours-${key}`, `SELECT ?i ?l WHERE { ${v} ?i rdfs:label ?l }`),
    wikidata(`linked-facts-ours-${key}`, `SELECT ?i ?n ?l WHERE { ${v} ?i wikibase:sitelinks ?n . OPTIONAL { ?i wdt:P1705 ?l } }`),
  ]);
}

// The titles of the places' articles, which are in their addresses
{
  const pops = new Map(readFileSync(RAW + 'geonames/cities500.txt', 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t')).map((f) => [f[0], +f[14]]));
  const want = worthTitles(pops, table('sitelinks'), extra.filter((f) => /^linked-facts-/.test(f)).flatMap(table));
  say(`${want.length} items to ask for their articles' titles`);
  for (let k = 0; k * M < want.length; k++) {
    await wikidata(`titles-${k}`, `SELECT ?i ?a WHERE { VALUES ?i { ${want.slice(k * M, (k + 1) * M).map((q) => 'wd:' + q).join(' ')} } ?a schema:about ?i }`)();
    extra.push(`titles-${k}`);
  }
}

// ── What this snapshot is
const files = ['geonames/cities500.zip', 'geonames/admin1CodesASCII.txt', 'geonames/countryInfo.txt', 'geonames/alternateNamesV2.zip',
  ...['labels-areas', 'native', 'kana', 'official-language', 'sitelinks', ...extra, ...batches.map((_, k) => `labels-${String(k).padStart(2, '0')}`)].map((f) => `wikidata/${f}.tsv.gz`)];
const snapshot = {};
await Promise.all(files.map(async (f) => {
  const h = createHash('sha256');
  await pipeline(createReadStream(RAW + f), h);
  snapshot[f] = { bytes: statSync(RAW + f).size, taken: statSync(RAW + f).mtime.toISOString().slice(0, 10), sha256: h.digest('hex') };
}));
writeFileSync(RAW + 'SNAPSHOT.json', JSON.stringify(snapshot, null, 1) + '\n');
say(`done: ${files.length} files, raw/SNAPSHOT.json written`);
