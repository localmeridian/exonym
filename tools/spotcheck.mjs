// A spot check against the world outside: take some places at random, find the Wikipedia article about each by where
// it is and what it is called (not by any link our sources hold), and see which languages have a name there but not here.
//   node tools/spotcheck.mjs [how many, 60] [--country TH] [--seed 1] [--near 9.5,100 (within 100 km)] [--least 0 (people)]
// Needs raw/chosen.ndjson (npm run build writes it). Three seconds a place, and one copy at a time: Wikipedia turns away whoever asks faster. What it prints is a lead, not a verdict.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { fold } from '../lib/text.js';
import { isIsle } from './nearby.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const land = opt('country'), near = opt('near')?.split(',').map(Number), least = +opt('least', 0); let seed = +opt('seed', 1) * 2654435761 >>> 0; const N = +(args[0] ?? 60);
const chance = () => { seed = seed + 0x6d2b79f5 >>> 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 2 ** 32; };
const km = (a, b, c, d) => 111 * Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180));
const LANGS = 'es fr de it pt ru uk pl nl sv cs hu tr ar fa he hi bn th vi id ko ja zh el fi'.split(' ');

const picked = []; let seen = 0;
for await (const line of createInterface({ input: createReadStream(new URL('../raw/chosen.ndjson', import.meta.url)) })) {
  const p = JSON.parse(line);
  if ((land && p.cc !== land) || p.pop < least || (near && km(near[0], near[1], p.lat, p.lon) > 100)) continue;
  seen++; if (picked.length < N) picked.push(p); else { const i = Math.floor(chance() * seen); if (i < N) picked[i] = p; }
}
let due = 0;
const wiki = async (q) => {
  for (let tries = 0; ; tries++) {
    await new Promise((f) => setTimeout(f, due - Date.now())); due = Date.now() + 1500; // what Wikipedia puts up with
    const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ format: 'json', formatversion: 2, action: 'query', ...q }), { headers: { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)' } });
    if (r.ok) return (await r.json()).query ?? {};
    if (tries > 4) throw new Error('HTTP ' + r.status);
    const s = +r.headers.get('retry-after') || 10; console.error(`HTTP ${r.status}; again in ${s} s`); due = Date.now() + s * 1000;
  }
};
const plain = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(/ (District|Municipality|City|Town|County|Province)$/, '').replace(/^(Koh?|Pulau|Isla|Île|Ilha) (?=\p{Lu})/u, '')).replaceAll(' ', '');
let none = 0, good = 0, lacking = 0; const tally = {};
for (const p of picked) {
  const spots = (await wiki({ list: 'geosearch', gscoord: `${p.lat}|${p.lon}`, gsradius: 10000, gslimit: 100 })).geosearch ?? [];
  const mine = new Set([p.name, p.names.en?.[0]].filter(Boolean).map(plain)), hits = spots.filter((s) => mine.has(plain(s.title))).slice(0, 4);
  if (!hits.length) { none++; continue; }
  const pages = (await wiki({ prop: 'langlinks', lllimit: 500, pageids: hits.map((h) => h.pageid).join('|') })).pages ?? [];
  const best = pages.sort((a, b) => (b.langlinks?.length ?? 0) - (a.langlinks?.length ?? 0))[0], there = Object.fromEntries((best.langlinks ?? []).map((l) => [l.lang, l.title]));
  const here = (l) => l === 'zh' ? p.names['zh-Hans'] ?? p.names['zh-Hant'] : p.names[l] ?? (p.local.some((x) => x[1]?.includes?.(l)) || null);
  const gaps = LANGS.filter((l) => there[l] && !here(l));
  if (gaps.length < 2) { good++; continue; }
  lacking++; for (const l of gaps) tally[l] = (tally[l] ?? 0) + 1;
  console.log(`${p.id} ${p.name}, ${p.cc} (${p.pop}; ${p.q ?? 'no item'}, ${p.links ?? 0} wikis) · “${best.title}”${isIsle(best.title) ? ' (island)' : ''} in ${(best.langlinks?.length ?? 0) + 1} languages · not here: ${gaps.map((l) => `${l} ${there[l]}`).join(', ')}`);
}
console.log(`\n${picked.length} places: ${good} agree, ${lacking} lack two languages or more, ${none} without an article of that name nearby`);
console.log('lacking most often:', Object.entries(tally).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
