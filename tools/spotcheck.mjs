// A spot check against the world outside: take some places at random, find the Wikipedia article about each by where
// it is and what it is called (not by any link our sources hold), and see which languages have a name there but not here,
// and where the two names differ. In the English Wikipedia; where that has nothing, in the one of the place's own language.
//   node tools/spotcheck.mjs [how many, 60] [--country TH] [--seed 1] [--near 9.5,100 (within 100 km)] [--least 0 (people)]
//   node tools/spotcheck.mjs --kept    (every place ever looked up, again)
// Needs raw/chosen.ndjson (npm run build writes it). Ten seconds a place the first time, and one copy at a time: Wikipedia turns away whoever asks faster.
// Its answers are kept in raw/spots.json, so --kept takes seconds after a rebuild. What it prints is a lead, not a verdict.
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fold } from '../lib/text.js';
import { clean } from './choose.mjs';
import { apart } from './families.mjs';
import { LANGUAGES } from './languages.mjs';
import { isIsle } from './nearby.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args.splice(i, 2)[1]; };
const land = opt('country'), near = opt('near')?.split(',').map(Number), least = +opt('least', 0), again = args.includes('--kept') && args.splice(args.indexOf('--kept'), 1).length > 0, seed = opt('seed', '1'), N = +(args[0] ?? 60);
// every place has its number for each seed, and the lowest are taken: the same ones, though places come and go
const lot = (id) => createHash('sha256').update(seed + ':' + id).digest('hex').slice(0, 12);
const km = (a, b, c, d) => 111 * Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180));

const KEPT = new URL('../raw/spots.json', import.meta.url), kept = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : { near: {}, links: {} }, save = () => writeFileSync(KEPT, JSON.stringify(kept));
const where = (p) => `${p.lat}|${p.lon}`, all = [];
for await (const line of createInterface({ input: createReadStream(new URL('../raw/chosen.ndjson', import.meta.url)) })) {
  const p = JSON.parse(line);
  if ((land && p.cc !== land) || p.pop < least || (near && km(near[0], near[1], p.lat, p.lon) > 100)) continue;
  if (again) { if (kept.near[where(p)]) all.push(p); } else all.push(Object.assign(p, { lot: lot(p.id) }));
}
const picked = again ? all : all.sort((a, b) => (a.lot < b.lot ? -1 : 1)).slice(0, N);

const began = Date.now(), say = (s) => console.error(`${Math.round((Date.now() - began) / 1000)} s: ${s}`);
let due = 0;
const wiki = async (w, q) => {
  for (let tries = 0; ; tries++) {
    await new Promise((f) => setTimeout(f, due - Date.now())); due = Date.now() + 1500; // what Wikipedia puts up with
    const r = await fetch(`https://${w}.wikipedia.org/w/api.php?` + new URLSearchParams({ format: 'json', formatversion: 2, action: 'query', ...q }), { headers: { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)' } });
    const a = r.ok ? await r.json().catch(() => null) : null, why = r.ok ? a?.error?.code ?? (a ? null : 'not JSON') : 'HTTP ' + r.status; // a refusal can come with 200, too
    if (!why) return a;
    if (tries > 4) throw new Error(`${w}: ${why}`);
    const s = +r.headers.get('retry-after') || 10; say(`${w}: ${why}; again in ${s} s`); due = Date.now() + s * 1000;
  }
};
const key = (w, k) => (w === 'en' ? '' : w + ':') + k;
async function look(w, places) {
  const fresh = places.filter((p) => !kept.near[key(w, where(p))]);
  say(`${w}: ${places.length} places, ${fresh.length} to look up`);
  for (const [i, p] of fresh.entries()) {
    const spots = (await wiki(w, { list: 'geosearch', gscoord: where(p), gsradius: 10000, gslimit: 100 })).query?.geosearch;
    if (!spots) throw new Error('no answer about ' + p.name);
    kept.near[key(w, where(p))] = spots.map((s) => [s.pageid, s.title]); save();
    if (i % 10 === 9) say(`${i + 1} of ${fresh.length} looked up`);
  }
}
async function read(w, ids) {
  const unread = [...new Set(ids)].filter((id) => !kept.links[key(w, id)]);
  for (let i = 0; i < unread.length; i += 20) {
    const got = Object.fromEntries(unread.slice(i, i + 20).map((id) => [id, {}]));
    for (let more = {}; more;) {
      const a = await wiki(w, { prop: 'langlinks', lllimit: 500, pageids: Object.keys(got).join('|'), ...more });
      for (const g of a.query.pages) for (const l of g.langlinks ?? []) got[g.pageid][l.lang] = l.title;
      more = a.continue;
    }
    for (const id in got) kept.links[key(w, id)] = got[id];
    save(); say(`${w}: ${Math.min(i + 20, unread.length)} of ${unread.length} articles read`);
  }
}

const KIND = / (District|Municipality|City|Town|County|Province)$|(?<=.{2})[市县縣区區镇鎮乡鄉村町郡]$/u;
const plain = (s) => fold(s.replace(/\s*[(（,،、].*$/, '').replace(KIND, '').replace(/^(Koh?|Pulau|Isla|Île|Ilha) (?=\p{Lu})/u, '').replace(/^(Al|El|Ad|An|Ar|As|Ash|At|Az)[- ](?=\p{Lu})/u, '')).replaceAll(' ', '');
/** The articles nearby that are called what the place is called; the town's before its county's. */
const called = (w, p) => {
  const mine = new Set([p.name, p.names[w]?.[0], w === 'zh' && p.names['zh-Hans']?.[0], w === 'zh' && p.names['zh-Hant']?.[0], ...(w === 'en' ? [] : p.local.map((x) => x[0]))].filter(Boolean).map(plain));
  const all = kept.near[key(w, where(p))].filter((s) => mine.has(plain(s[1]))), towns = all.filter((s) => !KIND.test(s[1].replace(/\s*[(（,].*$/, '')));
  return (towns.length ? towns : all).slice(0, 4);
};
const found = new Map(); // place → [which Wikipedia, article's id, its title]
const WIKI = { nb: 'no', yue: 'zh-yue', nan: 'zh-min-nan', fil: 'tl' }, home = (p) => { const l = p.local[0]?.[1]?.split('-')[0]; return l && l !== 'en' ? WIKI[l] ?? l : null; };
const search = async (w, places) => {
  await look(w, places);
  const hits = new Map(places.map((p) => [p, called(w, p)]).filter((h) => h[1].length)), size = (h) => Object.keys(kept.links[key(w, h[0])]).length;
  await read(w, [...hits.values()].flat().map((h) => h[0]));
  for (const [p, h] of hits) { const [id, title] = h.sort((a, b) => size(b) - size(a))[0]; found.set(p, [w, id, title]); }
};
await search('en', picked);
const rest = new Map(); for (const p of picked) if (!found.has(p) && home(p)) rest.set(home(p), [...(rest.get(home(p)) ?? []), p]);
for (const [w, some] of rest) await search(w, some);

const ALIAS = { 'zh-yue': 'yue', 'zh-min-nan': 'nan', no: 'nb' }, OF = new Map(); // a Wikipedia's code → our language
for (const l of LANGUAGES) for (const c of l.from) if (!OF.has(c)) OF.set(c, l);
let same = 0, good = 0, lacking = 0; const tally = {}, differ = [], abroad = [...found.values()].filter((f) => f[0] !== 'en').length;
for (const [p, [w, id, title]] of found) {
  const there = { ...kept.links[key(w, id)], [w]: title }, gaps = [];
  for (const [code, t] of Object.entries(there)) {
    const l = OF.get(ALIAS[code] ?? code), name = l && clean(t, l.tag, ALIAS[code] ?? code, p); if (!name) continue;
    const ours = p.names[l.tag];
    if (!ours) { if (!l.regional && !p.local.some((x) => x[1]?.includes?.(l.tag) || fold(x[0]) === fold(name))) gaps.push([l.tag, name]); }
    else if ([ours[0], ...ours[2]].some((n) => fold(n) === fold(name))) same++;
    else differ.push([apart(ours[0], l.tag, name, l.tag), `${p.name}, ${p.cc} · ${l.tag}: ${ours[0]} here, ${name} there`]);
  }
  if (gaps.length < 2) { good++; continue; }
  lacking++; for (const [l] of gaps) tally[l] = (tally[l] ?? 0) + 1;
  console.log(`${p.id} ${p.name}, ${p.cc} (${p.pop}; ${p.q ?? 'no item'}, ${p.links ?? 0} wikis) · ${w} “${title}”${isIsle(title) ? ' (island)' : ''} in ${Object.keys(there).length} languages · not here: ${gaps.map((g) => g.join(' ')).join(', ')}`);
}
console.log(`\n${picked.length} places: ${good} agree, ${lacking} lack two languages or more, ${picked.length - found.size} without an article of that name nearby (${abroad} were found in a Wikipedia other than the English)`);
if (lacking) console.log('lacking most often:', Object.entries(tally).sort((a, b) => b[1] - a[1]).map((x) => x.join(' ')).join(', '));
console.log(`${same} names agree, ${differ.length} differ${differ.length ? ':' : ''}`);
for (const [, s] of differ.sort((a, b) => b[0] - a[0]).slice(0, 40)) console.log('  ' + s);
