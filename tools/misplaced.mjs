#!/usr/bin/env node
// Names of regions that do not sound like the region: another region's, as when somebody filled in Wikidata a row out of
// step (Thai "Michigan" for Anseba, Sinhala Ouham and Ouargla the wrong way round). For reading, not for a rule: a name
// may be a translation, or simply its own. Words that a language has in many names of regions ("province") are left out.
//   node tools/misplaced.mjs [--lang=th,gu] [--far=0.5]     after a build with --dump, from raw/areas.ndjson; 10 s
// What is wrong goes under `regions` in data/corrections.json: the right name, or null.
import { readFileSync } from 'node:fs';
import { apart } from './families.mjs';
import { scriptsFor } from '../lib/text.js';

const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, far = +opt('far', 0.5), only = opt('lang')?.split(',');
const all = readFileSync(new URL('../raw/areas.ndjson', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse).filter((a) => a.code.length > 2);
const name = (a, t) => (Array.isArray(a.names[t]) ? a.names[t][0] : a.names[t]), words = (s) => s.split(/[\s‐–-]+/).filter(Boolean);
const THAI = /^(กลุ่ม)?(จังหวัด|แคว้น|รัฐ|เขต|เทศบาล|มณฑล|เทศมณฑล|ภูมิภาค|ภาค|แขวง|เมือง|สาธารณรัฐ|หมู่เกาะ|เกาะ|ดินแดน|ผู้ว่าราชการ|ผู้ว่าการ|ปกครองตนเอง|นคร)+(?=.{2})/;
const LATIN = ['name', 'en', 'fr', 'es', 'de', 'it', 'pt', 'ca', 'pl', 'nl', 'tr', 'sq', 'ro', 'hu', 'fi', 'eu'], MEANT = /\b(North|South|East|West|Cent|Nord|Sud|Est|Ouest|Capital|Upper|Lower|Red|River|Federal|Coast|Haut|Bas|New|Greater|Islands?|Maritime|Littoral|Plateau|Metropolitan|Middle|Inner|Outer)/i;
const usual = new Map(); // language → how many regions have the word
for (const a of all) for (const t in a.names) { const m = usual.get(t) ?? usual.set(t, new Map()).get(t); for (const w of new Set(words(name(a, t)))) m.set(w, (m.get(w) ?? 0) + 1); }
const out = {};
for (const a of all) {
  const known = [...new Set([...LATIN.map((t) => (t === 'name' ? a.name : a.names[t] && name(a, t))), ...(a.shown ?? [])])].filter((s) => s && /\p{Script=Latin}/u.test(s)), sounds = [...new Set(known.flatMap((s) => [s, ...words(s).filter((w) => w.length > 2)]))];
  if (MEANT.test(known.slice(0, 2).join(' ')) && !process.argv.includes('--meant')) continue;
  for (const t in a.names) {
    if (scriptsFor(t)[0] === 'Latn' ? !(only?.includes(t)) : /^(zh|yue|wuu|gan|ja|nv|chr)/.test(t) || (only && !only.includes(t))) continue;
    let s = name(a, t); if (t === 'th') s = s.replace(THAI, '').trim() || s;
    const own = words(s).filter((w) => usual.get(t).get(w) < 6), tries = [s, own.join(' '), ...own.filter((w) => w.length > 2)].filter(Boolean); let d = 9;
    for (const x of tries) for (const y of sounds) { const e = apart(x, t, y, 'en'); if (e < d) d = e; }
    if (d > far) (out[t] ??= []).push([d, `${a.code} ${a.name}: ${name(a, t)}`]);
  }
}
for (const [t, l] of Object.entries(out).sort((a, b) => b[1].length - a[1].length)) console.log(`${t} ${l.length}\n  ` + l.sort((a, b) => b[0] - a[0]).map((x) => x[1]).join('\n  '));
