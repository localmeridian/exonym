#!/usr/bin/env node
// Towns whose population in GeoNames and in Wikidata are far apart: a town with the whole district's people (Lerik), or
// with those of a namesake (San Lorenzo). For reading, not for a rule: Wikidata has its own slips (40 people in Abadeh), and in
// China, Nigeria, Indonesia and Portugal it counts the district. What is settled goes under `pop` in data/corrections.json.
//   node tools/crowds.mjs [--least=20000] [--times=4]     after a build with --dump, from raw/chosen.ndjson
// Asks QLever about every town of that size, and keeps the answer in raw/wikidata/crowds.tsv.gz: delete that for newer
// figures. The question takes a good part of what QLever allows in an hour, so do not ask it just before `npm run fetch`.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { latest } from './populations.mjs';

const ROOT = new URL('../', import.meta.url).pathname, KEPT = ROOT + 'raw/wikidata/crowds.tsv.gz';
const opt = (k, d) => +(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d), least = opt('least', 20000), times = opt('times', 4);
const settled = JSON.parse(readFileSync(ROOT + 'data/corrections.json', 'utf8')).pop;
const towns = readFileSync(ROOT + 'raw/chosen.ndjson', 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter((p) => p.pop >= least && p.q && !settled[p.id]);

if (!existsSync(KEPT)) {
  const items = [...new Set(towns.map((p) => p.q))], wait = (s) => new Promise((f) => setTimeout(f, s * 1000)); let all = '', refused = 0;
  for (let i = 0; i < items.length;) {
    const r = await fetch('https://qlever.dev/api/wikidata', {
      method: 'POST', headers: { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)', Accept: 'text/tab-separated-values' }, signal: AbortSignal.timeout(60000),
      body: new URLSearchParams({ query: `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX p: <http://www.wikidata.org/prop/> PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> PREFIX wikibase: <http://wikiba.se/ontology#>
        SELECT ?i ?n ?t WHERE { VALUES ?i { ${items.slice(i, i + 8500).map((q) => 'wd:' + q).join(' ')} } ?i p:P1082 ?s . ?s ps:P1082 ?n . ?s wikibase:rank ?r . FILTER(?r != wikibase:DeprecatedRank) OPTIONAL { ?s pq:P585 ?t } }` }),
    });
    const after = +(r.headers.get('retry-after') ?? 30);
    if (r.status === 429 && after <= 60 && ++refused <= 8) { await wait(after + 2); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status}; try again in ${after} s`);
    all += (await r.text()).split('\n').slice(1).join('\n'); i += 8500; await wait(3);
  }
  writeFileSync(KEPT, gzipSync(all));
}
const said = new Map(), plain = (s) => (s ?? '').replace(/"|\^\^.*/g, '');
for (const l of gunzipSync(readFileSync(KEPT)).toString().split('\n')) { const [i, n, t] = l.split('\t'); if (!n) continue; const q = i.slice(1, -1).split('/').pop(); (said.get(q) ?? said.set(q, []).get(q)).push([plain(t).slice(0, 10), Math.round(+plain(n))]); }
const high = [], low = []; let both = 0;
for (const p of towns) {
  const w = latest(said.get(p.q)); if (!w) continue; both++;
  const most = Math.max(...said.get(p.q).map((x) => x[1])), row = `${p.pop} ${p.name} ${p.cc} ${p.a1} ${p.id} | ${w[1]}${w[0] ? ' in ' + w[0].slice(0, 4) : ''}`;
  if (p.pop >= times * most) high.push(row); else if (p.pop * (times + 1) <= w[1] && !/^(CN|TH|PH)$/.test(p.cc)) low.push(row);
}
const list = (l) => l.sort((a, b) => parseInt(b) - parseInt(a)).join('\n');
console.log(`${both} of ${towns.length} compared\n\n${high.length} far higher in GeoNames\n${list(high)}\n\n${low.length} far lower\n${list(low)}`);
