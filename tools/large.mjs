// Large places with no Wikidata item, or one written about in fewer than three wikis: what is around each, in the tables
// fetch.mjs keeps. An item in [brackets] belongs to a place of ours already.
//   node tools/large.mjs [at least, 100000] [less than]
// Needs raw/chosen.ndjson (npm run build writes it).
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { readRows } from './nearby.mjs'; import { apart } from './families.mjs';
const T = (f) => readRows(gunzipSync(readFileSync('raw/wikidata/' + f + '.tsv.gz')).toString().split('\n').slice(1).filter(Boolean).map((l) => l.split('\t'))), rows = [...T('settlements'), ...T('settlements-mul')];
const P = readFileSync('raw/chosen.ndjson', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)), used = new Map(); for (const p of P) if (p.q) (used.get(p.q) ?? used.set(p.q, []).get(p.q)).push(p);
const km = (a, b, c, d) => 111 * Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180)), least = +(process.argv[2] ?? 1e5);
const big = P.filter((p) => p.pop >= least && p.pop < (+(process.argv[3] ?? 1e9)) && (!p.q || p.links < 3)).sort((a, b) => b.pop - a.pop);
for (const p of big) {
  const near = new Map(); for (const r of rows) { const d = km(p.lat, p.lon, r[2], r[3]); if (d > 12) continue; const a = apart(p.name, 'en', r[1].replace(/\s*[(,].*$/, ''), 'en'), s = Math.log2(r[4] + 1) - d / 3 + (a < 0.15 ? 8 : a < 0.35 ? 4 : 0), o = near.get(r[0]); if (!o || o[0] < s) near.set(r[0], [s, `${r[1]} ${r[0]} ${r[4]}w ${d.toFixed(1)}km${used.has(r[0]) ? ' [' + used.get(r[0]).map((x) => x.name + ' ' + x.pop).slice(0, 2).join(';') + ']' : ''}`]); }
  console.log(`${p.id} ${p.name}${p.local[0] ? ' ' + p.local[0][0] : ''} ${p.cc} ${p.pop} ${p.type} ${p.lat.toFixed(2)},${p.lon.toFixed(2)}${p.q ? ' ' + p.q + ':' + p.links : ''} ⇒ ` + [...near.values()].sort((a, b) => b[0] - a[0]).slice(0, 4).map((x) => x[1]).join(' | ')); }
console.error(big.length);
