// A spot check against the world outside: take some places at random, find the Wikipedia article about each by where
// it is and what it is called (not by any link our sources hold), and see which languages have a name there but not here.
//   node tools/spotcheck.mjs [how many, 60] [--country TH] [--seed 1] [--near 9.5,100 (within 100 km)] [--least 0 (people)]
// Needs raw/chosen.ndjson (npm run build writes it). Ten seconds a place the first time, and one copy at a time: Wikipedia turns away whoever asks faster.
// Its answers are kept in raw/spots.json, so the same places can be checked again at once after a rebuild. What it prints is a lead, not a verdict.
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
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
    if (r.ok) return r.json();
    if (tries > 4) throw new Error('HTTP ' + r.status);
    const s = +r.headers.get('retry-after') || 10; console.error(`HTTP ${r.status}; again in ${s} s`); due = Date.now() + s * 1000;
  }
};
const KIND = / (District|Municipality|City|Town|County|Province)$/;
const plain = (s) => fold(s.replace(/\s*[(,].*$/, '').replace(KIND, '').replace(/^(Koh?|Pulau|Isla|Île|Ilha) (?=\p{Lu})/u, '').replace(/^(Al|El|Ad|An|Ar|As|Ash|At|Az)[- ](?=\p{Lu})/u, '')).replaceAll(' ', '');
const KEPT = new URL('../raw/spots.json', import.meta.url), kept = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : { near: {}, links: {} }, save = () => writeFileSync(KEPT, JSON.stringify(kept));
const where = (p) => `${p.lat}|${p.lon}`, began = Date.now(), say = (s) => console.error(`${Math.round((Date.now() - began) / 1000)} s: ${s}`);
const fresh = picked.filter((p) => !kept.near[where(p)]);
say(`${picked.length} places, ${fresh.length} to look up`);
for (const [i, p] of fresh.entries()) {
  const spots = (await wiki({ list: 'geosearch', gscoord: where(p), gsradius: 10000, gslimit: 100 })).query?.geosearch;
  if (!spots) throw new Error('no answer about ' + p.name);
  kept.near[where(p)] = spots.map((s) => [s.pageid, s.title]); save();
  if (i % 10 === 9) say(`${i + 1} of ${fresh.length} looked up`);
}
const hits = new Map(picked.map((p) => {
  const mine = new Set([p.name, p.names.en?.[0]].filter(Boolean).map(plain));
  const all = kept.near[where(p)].filter((s) => mine.has(plain(s[1]))), towns = all.filter((s) => !KIND.test(s[1].replace(/\s*[(,].*$/, ''))); // the town's article before its county's
  return [p, (towns.length ? towns : all).slice(0, 4)];
}));
const unread = [...new Set([...hits.values()].flat().map((h) => h[0]).filter((id) => !kept.links[id]))];
for (let i = 0; i < unread.length; i += 20) {
  const got = Object.fromEntries(unread.slice(i, i + 20).map((id) => [id, {}]));
  for (let more = {}; more;) {
    const a = await wiki({ prop: 'langlinks', lllimit: 500, pageids: Object.keys(got).join('|'), ...more });
    for (const g of a.query.pages) for (const l of g.langlinks ?? []) got[g.pageid][l.lang] = l.title;
    more = a.continue;
  }
  Object.assign(kept.links, got); save(); say(`${Math.min(i + 20, unread.length)} of ${unread.length} articles read`);
}

let none = 0, good = 0, lacking = 0; const tally = {};
for (const p of picked) {
  if (!hits.get(p).length) { none++; continue; }
  const size = (h) => Object.keys(kept.links[h[0]]).length, best = hits.get(p).sort((a, b) => size(b) - size(a))[0], there = kept.links[best[0]];
  const here = (l) => l === 'zh' ? p.names['zh-Hans'] ?? p.names['zh-Hant'] : p.names[l] ?? (p.local.some((x) => x[1]?.includes?.(l)) || null);
  const gaps = LANGS.filter((l) => there[l] && !here(l));
  if (gaps.length < 2) { good++; continue; }
  lacking++; for (const l of gaps) tally[l] = (tally[l] ?? 0) + 1;
  console.log(`${p.id} ${p.name}, ${p.cc} (${p.pop}; ${p.q ?? 'no item'}, ${p.links ?? 0} wikis) · “${best[1]}”${isIsle(best[1]) ? ' (island)' : ''} in ${size(best) + 1} languages · not here: ${gaps.map((l) => `${l} ${there[l]}`).join(', ')}`);
}
console.log(`\n${picked.length} places: ${good} agree, ${lacking} lack two languages or more, ${none} without an article of that name nearby`);
console.log('lacking most often:', Object.entries(tally).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
