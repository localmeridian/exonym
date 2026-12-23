#!/usr/bin/env node
// Towns joined to a Wikidata entry that is no town: a metro station, a river, a palace, a prisoner-of-war camp. All their
// names in every language are then that thing's. For reading, not for a rule: an island or a beach is often the right entry.
// The town's own entry goes under `item` in data/corrections.json, or "none" where there isn't one.
//   node tools/notowns.mjs     after a build with --dump, from raw/chosen.ndjson (half a minute; asks Wikidata's query service)
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const ROOT = new URL('../', import.meta.url).pathname, W = ROOT + 'raw/wikidata/', AT_ONCE = 600;
// kinds of entry that are a place where people live, by their English name; what remains is worth a look
const LIVED = /settlement|village|hamlet|town|city|localit|frazione|posyolok|suburb|neighbo|ortsteil|ortschaft|douar|dorf|muban|municipal|commun|area|urban|quarter|microdistrict|stanitsa|ward|parish|populat|resid|district|workers|barrio|barangay|capital|place|cent(er|re)|colony|kibbutz|moshav|chef-lieu|gemarkung|pedan|sukhaph|council|division|administr|region|territor|human|selo|khutor|aul|seat|parroquia|nation|tribe|headquarters|desa|kampung/i;

const settled = new Set(readdirSync(W).filter((f) => /^settlements/.test(f)).flatMap((f) => gunzipSync(readFileSync(W + f)).toString().split('\n').map((l) => /Q\d+/.exec(l.slice(0, 60))?.[0])));
const towns = readFileSync(ROOT + 'raw/chosen.ndjson', 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter((p) => p.q && !settled.has(p.q));
const items = [...new Set(towns.map((p) => p.q))], kinds = new Map(), wait = (s) => new Promise((f) => setTimeout(f, s * 1000));
for (let i = 0, refused = 0; i < items.length;) {
  const r = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST', headers: { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)', Accept: 'text/tab-separated-values' }, signal: AbortSignal.timeout(60000),
    body: new URLSearchParams({ query: `SELECT ?i ?l WHERE { VALUES ?i { ${items.slice(i, i + AT_ONCE).map((q) => 'wd:' + q).join(' ')} } ?i wdt:P31 ?c . ?c rdfs:label ?l . FILTER(LANG(?l) = "en") }` }),
  });
  if (!r.ok) { if (++refused > 5) throw new Error('HTTP ' + r.status); await wait(+(r.headers.get('retry-after') ?? 10) + 1); continue; }
  for (const l of (await r.text()).split('\n').slice(1)) { const q = /Q\d+/.exec(l)?.[0]; if (q) (kinds.get(q) ?? kinds.set(q, new Set()).get(q)).add(l.split('\t')[1].replace(/^"|"@en\s*$/g, '')); }
  i += AT_ONCE; await wait(1);
}
let n = 0;
for (const p of towns) { const k = [...kinds.get(p.q) ?? []]; if (k.length && !k.some((c) => LIVED.test(c))) { n++; console.log(`${p.id}  ${p.name}, ${p.cc}  ${p.pop}  ${p.q} “${p.names.en?.[0] ?? ''}”  ${k.join('; ')}`); } }
console.log(`${n} to look at, of ${towns.length} towns whose entry is not on the list of settlements`);
