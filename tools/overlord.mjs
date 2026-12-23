// Towns that carry the name of the state, province or country around them: Brighton, Massachusetts as 马萨诸塞州.
//   node tools/overlord.mjs [n]
// Needs raw/chosen.ndjson and raw/areas.ndjson (npm run build writes both). Ten seconds. What it prints is a doubt, not a verdict:
// a province is often named after its town, so only names that don't sound like the place, at home or in English, are listed.
import { readFileSync } from 'node:fs';
import { apart } from './families.mjs';

const read = (f) => readFileSync(new URL('../raw/' + f, import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const areas = new Map(read('areas.ndjson').map((a) => [a.code, a])), N = +(process.argv[2] ?? 100), found = [];
for (const p of read('chosen.ndjson')) for (const area of [areas.get(`${p.cc}.${p.a1}`), areas.get(p.cc)]) {
  if (!area || String(area.id) === String(p.id)) continue;
  const own = [[p.name, 'en'], ...p.local, ...(p.names.en ? [[p.names.en[0], 'en']] : [])];
  if (own.some(([n]) => n === area.name || Object.values(area.names).includes(n))) continue;
  for (const [t, [name, src, others]] of Object.entries(p.names)) if (name === area.names[t] && own.every(([n, l]) => apart(name, t, n, l) > 0.6)) found.push({ id: p.id, place: p.name, cc: p.cc, pop: p.pop, lang: t, was: name, area: area.name, others });
}
found.sort((a, b) => b.pop - a.pop);
for (const f of found.slice(0, N)) console.log(JSON.stringify(f));
console.error(`${found.length} names`);
