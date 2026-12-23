#!/usr/bin/env node
// Populations for known places that have none in GeoNames, from Wikidata (CC0), into data/populations.json.
// The two often count different things: in Thailand Wikidata has the district, three times the town. So first, for
// each country, places that have both are compared, and only where Wikidata is seldom much higher are gaps filled.
//   npm run build && node tools/populations.mjs          (reads raw/chosen.ndjson; asks QLever one question, and
//   keeps the answer in raw/wikidata/populations.tsv.gz: delete that for newer figures)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
const ROOT = new URL('../', import.meta.url).pathname, OUT = ROOT + 'data/populations.json', KEPT = ROOT + 'raw/wikidata/populations.tsv.gz';

/** The latest figure given, [year, people]; of two for one date the higher, and none for zero. */
export const latest = (figures) => figures?.filter(([, n]) => n > 0).sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : b[1] - a[1]))[0] ?? null;
/** Does Wikidata count what GeoNames counts? Given how many times higher it is, place by place. */
export function alike(ratios) {
  const r = [...ratios].sort((a, b) => a - b), at = (f) => r[Math.floor((r.length - 1) * f)];
  return r.length >= 30 && at(0.5) > 0.7 && at(0.5) < 1.3 && at(0.9) < 1.7;
}
/** Is it a part of a large city: Stari Grad, the middle of Belgrade? A city is taken to cover a circle with 3,000 people to the square kilometre. */
export const within = (p, cities) => cities.some((c) => c.id !== p.id && c.cc === p.cc && 111.2 * Math.hypot(c.lat - p.lat, (c.lon - p.lon) * Math.cos(p.lat * Math.PI / 180)) < Math.sqrt(c.pop / 3000 / Math.PI));

async function main() {
  const had = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')).places : {}, fixed = JSON.parse(readFileSync(ROOT + 'data/corrections.json', 'utf8')).pop;
  const every = readFileSync(ROOT + 'raw/chosen.ndjson', 'utf8').split('\n').filter(Boolean).map(JSON.parse), all = every.filter((p) => p.q), items = new Map(), cities = every.filter((p) => p.pop >= 200000 && !had[p.id]);
  for (const p of all) items.set(p.q, (items.get(p.q) ?? 0) + 1);
  const known = all.filter((p) => p.links >= 10 && items.get(p.q) === 1 && !fixed[p.id]), need = known.filter((p) => !p.pop || had[p.id]), lands = new Set(need.map((p) => p.cc)), n = {};
  const mixed = (p) => (p.id * 2654435761) % 4294967296, both = known.filter((p) => p.pop && !had[p.id] && lands.has(p.cc)).sort((a, b) => mixed(a) - mixed(b)).filter((p) => (n[p.cc] = (n[p.cc] ?? 0) + 1) <= 120);
  if (!existsSync(KEPT)) {
    const r = await fetch('https://qlever.dev/api/wikidata', {
    method: 'POST', headers: { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)', Accept: 'text/tab-separated-values' }, signal: AbortSignal.timeout(100000),
    body: new URLSearchParams({ query: `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX wikibase: <http://wikiba.se/ontology#>
      SELECT ?i ?n ?t WHERE { VALUES ?i { ${[...need, ...both].map((p) => 'wd:' + p.q).join(' ')} } ?i p:P1082 ?s . ?s ps:P1082 ?n . ?s wikibase:rank ?r . FILTER(?r != wikibase:DeprecatedRank) OPTIONAL { ?s pq:P585 ?t } }` }),
  });
    if (!r.ok) throw new Error(`HTTP ${r.status}; try again in ${r.headers.get('retry-after') ?? '?'} s`);
    writeFileSync(KEPT, gzipSync(await r.text()));
  }
  const said = new Map(), plain = (s) => (s ?? '').replace(/"|\^\^.*/g, '');
  for (const l of gunzipSync(readFileSync(KEPT)).toString().split('\n').slice(1)) { const [i, v, t] = l.split('\t'); if (!v) continue; const q = i.slice(1, -1).split('/').pop(); (said.get(q) ?? said.set(q, []).get(q)).push([plain(t).slice(0, 10), Math.round(+plain(v))]); }
  const ratios = {}, places = {}, skipped = {}; let parts = 0;
  for (const p of both) { const w = latest(said.get(p.q)); if (w) (ratios[p.cc] ??= []).push(w[1] / p.pop); }
  const good = new Set([...lands].filter((cc) => alike(ratios[cc] ?? [])));
  for (const p of need) { const w = latest(said.get(p.q)); if (!w) continue; if (within(p, cities)) parts++; else if (good.has(p.cc)) places[p.id] = w[1]; else skipped[p.cc] = (skipped[p.cc] ?? 0) + 1; }
  writeFileSync(OUT, JSON.stringify({ about: 'Populations of places that have none in GeoNames, from Wikidata (CC0), by GeoNames id. Made by tools/populations.mjs.', taken: new Date().toISOString().slice(0, 10), countries: [...good].sort().join(' '), places }, null, 1) + '\n');
  console.log(`${need.length} without; ${Object.keys(places).length} filled, in ${good.size} countries: ${[...good].sort().join(' ')}; ${parts} are parts of a large city`);
  console.log('left, as Wikidata counts something else there:', Object.entries(skipped).sort((a, b) => b[1] - a[1]).map(([cc, k]) => cc + ' ' + k).join(', '));
  const by = new Map(need.map((p) => [String(p.id), p])); console.log('the largest:', Object.entries(places).sort((a, b) => b[1] - a[1]).slice(0, 70).map(([id, k]) => `${by.get(id).name} ${by.get(id).cc} ${by.get(id).type} ${k}`).join('; '));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
