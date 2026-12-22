// A fair sample of the names themselves, for a judge: every name spelt differently from the local one has the same chance.
//   node tools/sample.mjs [how many, 300] [--planted 40] [--seed 1] [--out raw/sample]
// Among them are planted wrong ones, the name of a neighbour, so that what the judge misses can be counted too.
// Writes sample.ndjson (for the judge) and sample-key.json (not for the judge). Needs raw/chosen.ndjson; 10 seconds.
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fold } from '../lib/text.js';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const planted = +opt('planted', 40), seed = opt('seed', '1'), out = opt('out', 'raw/sample') + '/', N = +(args[0] ?? 300), want = N + planted * 3;
const lot = (x) => createHash('sha256').update(seed + ':' + x).digest('latin1');
let low = [], bar = null, total = 0, own = 0; const near = new Map();
for await (const line of createInterface({ input: createReadStream('raw/chosen.ndjson') })) {
  const p = JSON.parse(line), here = new Set([p.name, ...p.shown, ...p.local.map((l) => l[0])].map(fold));
  const spot = Math.round(p.lat) + ',' + Math.round(p.lon); if (!near.has(spot)) near.set(spot, []);
  if (p.links > 5) near.get(spot).push({ id: p.id, name: p.name, names: Object.fromEntries(Object.entries(p.names).map(([l, n]) => [l, n[0]])) });
  for (const [l, n] of Object.entries(p.names)) {
    total++; if (here.has(fold(n[0]))) { own++; continue; }
    const k = lot(p.id + l); if (bar !== null && k > bar) continue;
    low.push([k, { id: p.id + '|' + l, lang: l, name: n[0], place: p.name, local: p.shown, cc: p.cc, near: [p.lat, p.lon], people: p.pop, spot, src: n[1], links: p.links }]);
    if (low.length > want * 4) { low.sort((a, b) => (a[0] < b[0] ? -1 : 1)); low.length = want; bar = low.at(-1)[0]; }
  }
}
low.sort((a, b) => (a[0] < b[0] ? -1 : 1)); const drawn = low.map((x) => x[1]), key = {}, rows = drawn.slice(0, N);
for (const r of drawn.slice(N)) { // a neighbour's name, in the same language
  if (Object.values(key).filter((k) => k.planted).length >= planted) break;
  const other = near.get(r.spot).find((q) => q.id !== +r.id.split('|')[0] && q.names[r.lang] && fold(q.names[r.lang]) !== fold(r.name) && fold(q.name) !== fold(r.place)); if (!other) continue;
  key[r.id] = { planted: true, was: r.name, of: other.name }; rows.push({ ...r, name: other.names[r.lang] });
}
for (const r of rows) key[r.id] ??= { planted: false, src: r.src, links: r.links, people: r.people };
mkdirSync(out, { recursive: true });
writeFileSync(out + 'sample.ndjson', rows.sort((a, b) => (lot('o' + a.id) < lot('o' + b.id) ? -1 : 1)).map(({ spot, src, links, ...r }) => JSON.stringify(r)).join('\n') + '\n'); writeFileSync(out + 'sample-key.json', JSON.stringify(key));
console.log(`${total} names, ${own} spelt as there; ${N} of the other ${total - own} drawn, and ${rows.length - N} planted`);
