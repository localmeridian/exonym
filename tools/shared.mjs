// A name two places of one country share in some language, where it sounds like the one and nothing like the other:
// Enköping called Mellerud in Chinese, because somebody's list slipped by a row. For reading, not for a rule: a third of
// them are right (an earlier name, a second one, a Latin name that three towns had).
//   node --max-old-space-size=8192 tools/shared.mjs [--min=0.55] [--lang=ko,ja]
// One line for each pair of places: the place, the one whose name it has, how far off that is, and the names. Needs raw/chosen.ndjson; 20 seconds.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { apart } from './families.mjs';
import { fold } from '../lib/text.js';

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, min = +opt('min', 0.55), only = opt('lang')?.split(',');
const places = [], held = new Map(), out = new Map();
for await (const line of createInterface({ input: createReadStream(new URL('../raw/chosen.ndjson', import.meta.url)) })) {
  const p = JSON.parse(line), i = places.length, own = [[p.name, 'en'], ...(p.local ?? []), ...(p.names.en ? [[p.names.en[0], 'en']] : [])], folded = new Set(own.map(([n]) => fold(n)));
  places.push({ id: p.id, name: p.name, at: `${p.cc}.${p.a1}`, pop: p.pop ?? 0, lat: p.lat, lon: p.lon, own, folded });
  for (const [l, n] of Object.entries(p.names)) { if (only && !only.includes(l)) continue; const k = `${p.cc}|${l}|${fold(n[0])}`; if (!held.has(k)) held.set(k, []); held.get(k).push([i, n[0], n[1]]); }
}
for (const [k, list] of held) {
  if (list.length < 2) continue;
  const lang = k.split('|')[1], off = list.map(([i, n]) => Math.min(...places[i].own.map(([o, l]) => apart(n, lang, o, l)))), best = Math.min(...off);
  if (best > 0.25) continue;
  const o = places[list[off.indexOf(best)][0]];
  list.forEach(([i, n, src], j) => {
    const p = places[i]; if (off[j] < min || p.folded.has(fold(n)) || [...o.folded].some((x) => [...p.folded].some((y) => y.includes(x)))) return; // Haag for Haag in Oberbayern is only short
    const pair = `${p.id} ${p.at} ${p.name} (${p.pop}) = ${o.id} ${o.name} (${o.pop}), ${Math.round(Math.hypot(p.lat - o.lat, (p.lon - o.lon) * Math.cos(p.lat * Math.PI / 180)) * 111)} km:`;
    if (!out.has(pair)) out.set(pair, { worst: 0, names: [] }); const e = out.get(pair); e.worst = Math.max(e.worst, off[j]); e.names.push(`${lang} ${n}${src === 'wikidata' ? '' : ' (' + src + ')'}`);
  });
}
for (const [pair, e] of [...out].sort((a, b) => b[1].worst - a[1].worst)) console.log(e.worst.toFixed(2), pair, e.names.join(', '));
console.error(`${out.size} pairs`);
