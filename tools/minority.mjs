// Names that a few languages share for a place and that sound nothing like what the others call it: vandalism in the source
// (a village called "Lily Collins"), a parish, a commune since dissolved. Many are right (Nyslott, Prome): read them.
//   node tools/minority.mjs            after a build with --dump, from raw/chosen.ndjson
import { createReadStream } from 'node:fs'; import { createInterface } from 'node:readline';
import { apart } from '../tools/families.mjs'; import { scriptsFor } from '../lib/text.js';
const out = [];
for await (const line of createInterface({ input: createReadStream('raw/chosen.ndjson') })) {
  const p = JSON.parse(line); if (['CN', 'TW', 'HK', 'MO', 'JP', 'KR', 'KP'].includes(p.cc)) continue;
  const own = new Set((p.local ?? []).map((x) => x[1])), groups = new Map();
  for (const [t, v] of Object.entries(p.names)) { if (own.has(t) || scriptsFor(t)[0] !== 'Latn') continue; const g = groups.get(v[0]) ?? groups.set(v[0], []).get(v[0]); g.push(t); }
  const s = [...groups].sort((a, b) => b[1].length - a[1].length); if (s.length < 2) continue;
  const [main, langs] = s[0], locals = (p.local ?? []).map((x) => x[0]);
  for (const [n, l] of s.slice(1)) {
    if (l.length < 3 || l.length > langs.length || locals.includes(n)) continue;
    const near = Math.min(apart(n, l[0], main, langs[0]), apart(n, l[0], p.name, 'en'), ...(p.local ?? []).map(([m, t]) => apart(n, l[0], m, t)));
    if (near >= 0.8) out.push([p.pop ?? 0, `${near.toFixed(2)} ${p.id} ${p.name} ${p.cc} ${p.pop} [${locals.join('/')}] ${main}×${langs.length} | ${n}×${l.length} ${l.slice(0, 14).join(',')}`]);
  }
}
out.sort((a, b) => b[0] - a[0]); console.log(out.length); for (const o of out) console.log(o[1]);
