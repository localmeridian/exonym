// What the judges said of the blind sheets, put back together with whose name each was.
//   node tools/verdicts.mjs sheet judge1.ndjson [judge2.ndjson …]     (from tools/official.mjs --sheet)
//   node tools/verdicts.mjs sample judge.ndjson                       (from tools/sample.mjs)
import { readFileSync } from 'node:fs';
const [kind, ...files] = process.argv.slice(2), lines = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const range = (k, n) => { const p = k / n, z = 1.96, m = (p + (z * z) / (2 * n)) / (1 + (z * z) / n), w = (z / (1 + (z * z) / n)) * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n)); return `${(100 * p).toFixed(1)}% (${(100 * (m - w)).toFixed(1)}–${(100 * (m + w)).toFixed(1)})`; };
if (kind === 'sheet') {
  const key = JSON.parse(readFileSync('raw/official/sheet-key.json')), judges = files.map((f) => new Map(lines(f).map((x) => [x.id, x.v])));
  const norm = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k.normalize('NFC'), v]));
  for (const group of ['zh', 'rest']) {
    const ids = [...judges[0].keys()].filter((id) => judges.every((j) => j.has(id)) && id.startsWith('zh-Hant') === (group === 'zh')), out = {}; let both = 0, same = 0, worst = 0;
    for (const id of ids) { const vs = judges.map((j) => norm(j.get(id))); for (const n of Object.keys(vs[0])) { if (vs.length > 1) { both++; same += vs[0][n] === vs[1][n]; worst += (vs[0][n] === 'wrong') === (vs[1][n] === 'wrong'); } }
      const lists = new Set(); for (const [who, name] of key[id]) { const w = who.startsWith('list') ? 'the lists' : who; if (w === 'the lists' && lists.has(name)) continue; lists.add(w === 'the lists' ? name : null); const r = (out[w] ??= { names: 0 }); r.names++; vs.forEach((v, i) => { const x = v[name.normalize('NFC')] ?? '?'; r[`${x} ${i + 1}`] = (r[`${x} ${i + 1}`] ?? 0) + 1; }); if (vs.every((v) => v[name.normalize('NFC')] === 'wrong')) { r['wrong, all agree'] = (r['wrong, all agree'] ?? 0) + 1; if (w === 'exonym') console.log('  ours, wrong to all:', id, name, '| others:', key[id].filter((k) => k[1] !== name).map((k) => k[1]).join(', ')); } } }
    console.log(group, ids.length, 'places; judges give the same verdict on', both ? range(same, both) : '-', 'and agree on what is wrong on', both ? range(worst, both) : '-'); console.table(out);
  }
} else {
  const key = JSON.parse(readFileSync('raw/official/sample/sample-key.json')), said = lines(files[0]), n = { drawn: {}, planted: {} };
  for (const { id, v } of said) { const k = key[id]; if (!k) { console.log('unknown', id); continue; } const g = n[k.planted ? 'planted' : 'drawn']; g[v] = (g[v] ?? 0) + 1; }
  const d = n.drawn, all = Object.values(d).reduce((a, b) => a + b, 0), sure = all - (d.unsure ?? 0); console.log(n, '\nright', range(d.right ?? 0, sure), '\nright or a variant', range((d.right ?? 0) + (d.variant ?? 0), sure), '\nplanted ones caught', range(n.planted.wrong ?? 0, Object.values(n.planted).reduce((a, b) => a + b, 0)));
  const names = new Map(lines('raw/official/sample/sample.ndjson').map((x) => [x.id, x])); for (const { id, v, note } of said) if (key[id] && !key[id].planted && v !== 'right') { const x = names.get(id); console.log(v, id, x.place, x.cc, x.people, x.name, '|', key[id].src, key[id].links, '|', note ?? ''); }
}
