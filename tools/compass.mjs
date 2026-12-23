#!/usr/bin/env node
// Names that say another point of the compass than the place does (Sinhala "North Covina" for West Covina), or leave the
// point out, or have one too many. What each language says for north, south, upper … is learnt from the data itself: a
// word nearly all of whose places have that point in their English name. For reading, not for a rule: many a name is
// simply another one (Ostrava-Jih), and a language may turn half a corner that English does not.
//   node --max-old-space-size=6144 tools/compass.mjs [--part] [--left] [--words=ta,km]     after a build with --dump; 15 s
// --part: also where one of the two is half of the other (north, north-east); --left: also points left out or added, by
// sound; --words: the words learnt. Wrong names of towns go in through tools/audit.mjs, of regions under `regions` in
// data/corrections.json.
import { readFileSync } from 'node:fs';
import { apart } from './families.mjs';

const has = (k) => process.argv.includes(`--${k}`), show = process.argv.find((a) => a.startsWith('--words='))?.slice(8).split(',') ?? [];
const rows = (f) => readFileSync(new URL(`../raw/${f}`, import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse), first = (v) => (Array.isArray(v) ? v[0] : v);
const POINTS = Object.entries({
  NE: 'north[- ]?east(ern)?|nord[- ]?est|nordeste|noreste|nordost', NW: 'north[- ]?west(ern)?|nord[- ]?ouest|noroeste|nordwest',
  SE: 'south[- ]?east(ern)?|sud[- ]?est|sudeste|sureste|südost', SW: 'south[- ]?west(ern)?|sud[- ]?ouest|sudoeste|suroeste|südwest',
  N: 'north(ern)?|nord|norte|septentrional', S: 'south(ern)?|sud|sur|sul|meridional', E: 'east(ern)?|est|este|leste|oriental',
  W: 'west(ern)?|ouest|oeste|occidental', C: 'cent(ral|re|er|ro)|middle', U: 'upper|haute?|alto|alta', L: 'lower|basse?|bajo|baja|baixo|baixa',
}).map(([k, r]) => [k, new RegExp(`\\b(${r})\\b`, 'i')]);
/** The point a name says; '' if it says none, or two that do not go together. */
const pointOf = (s) => { const h = POINTS.filter(([, r]) => r.test(s)).map(([k]) => k); return h.find((k) => k.length === 2) ?? (h.length === 1 ? h[0] : ''); };
const HAN = /^(zh|ja|yue|wuu|gan|ko)/, UNSPACED = /^(zh|ja|yue|wuu|gan|ko|th|lo|km|my|bo|dz|shn)/;
/** The parts of a name that might be a word for a point: words and how they begin, or runs of letters where words are not parted. */
function parts(s, t) {
  s = s.toLowerCase();
  if (!UNSPACED.test(t)) { const w = s.split(/[\s‐–\-'’]+/).filter(Boolean); return new Set([...w, ...w.filter((x) => x.length > 5).flatMap((x) => [4, 5, 6].map((n) => x.slice(0, n) + '~'))]); }
  const c = [...s], o = new Set(), most = HAN.test(t) ? 2 : 9;
  for (let n = 1; n <= most; n++) for (let i = 0; i + n <= c.length; i++) o.add(c.slice(i, i + n).join(''));
  return o;
}

const all = [...rows('areas.ndjson').filter((a) => a.code.length > 2).map((a) => ({ id: a.code, name: a.name, cc: a.code.slice(0, 2), names: a.names, region: true })), ...rows('chosen.ndjson').map(({ id, name, cc, names }) => ({ id, name, cc, names }))];
const seen = new Map(), words = new Map(); // language → part → how many places of each point · language → part → [point, of these, of all]
for (const p of all) p.point = pointOf(p.names.en ? first(p.names.en) : p.name);
for (const p of all) for (const t in p.names) {
  if (t === 'en') continue;
  const m = seen.get(t) ?? seen.set(t, new Map()).get(t);
  for (const k of parts(first(p.names[t]), t)) { if (!p.point && !p.region && !m.has(k)) continue; const c = m.get(k) ?? m.set(k, {}).get(k), d = p.point || '-'; c[d] = (c[d] ?? 0) + 1; }
}
for (const [t, m] of seen) for (const [k, c] of m) {
  const sum = Object.values(c).reduce((a, b) => a + b, 0), best = Object.keys(c).filter((d) => d !== '-').sort((a, b) => c[b] - c[a])[0];
  if (best && c[best] >= 4 && c[best] / sum > 0.7) (words.get(t) ?? words.set(t, new Map()).get(t)).set(k, [best, c[best], sum]);
}
seen.clear();

const other = [], left = [], added = [], corner = (x) => /^[NS][EW]$/.test(x);
const SAID = /\b(north|south|east|west|upper|lower)(ern)?\b/gi, HAN_SAID = /[東东西南北上下]|ノース|サウス|イースト|ウェスト|ウエスト|アッパー|ロウアー|诺斯|諾斯|韦斯特|韋斯特/u;
for (const p of all) {
  const en = first(p.names.en ?? p.name), bare = en.replace(SAID, '').replace(/^[\s-]+|[\s-]+$/g, '').replace(/\s+/g, ' ');
  for (const t in p.names) {
    const w = words.get(t), s = first(p.names[t]); if (t === 'en' || !w) continue;
    const hits = [...parts(s, t)].filter((k) => w.has(k)).map((k) => [k, ...w.get(k)]).sort((a, b) => b[2] - a[2]), line = `${p.id} ${en} ${p.cc} | ${t} ${s}`;
    if (p.point && hits.length && !hits.some((h) => h[1] === p.point)) { const d = hits[0][1]; if (has('part') || !((corner(p.point) && p.point.includes(d)) || (corner(d) && d.includes(p.point)))) other.push(`${p.point}/${d} ${line}  (${hits[0][0]} ${hits[0][2]}/${hits[0][3]})`); }
    if (!has('left')) continue;
    if (bare !== en && bare.length > 2) {
      if (/^(zh|yue|ja|wuu|gan)/.test(t)) { if (!HAN_SAID.test(s)) left.push(line); }
      else if (!hits.length && apart(s, t, bare, 'en') < 0.22 && apart(s, t, en, 'en') - apart(s, t, bare, 'en') > 0.12) left.push(line);
    } else if (!p.point && !UNSPACED.test(t)) {
      const ws = s.split(/[\s-]+/); if (ws.length < 2) continue;
      for (const x of ws) { const h = w.get(x.toLowerCase()); if (!h || h[0] === 'C' || h[1] < 5 || h[1] / h[2] <= 0.8) continue; const rest = apart(ws.filter((y) => y !== x).join(' '), t, en, 'en'); if (rest < 0.22 && apart(s, t, en, 'en') - rest > 0.12) added.push(`${line}  (${x} ${h[0]})`); }
    }
  }
}
console.log(`${all.filter((p) => p.point).length} places with a point, ${words.size} languages; ${other.length} names say another`); console.log(other.join('\n'));
if (has('left')) console.log(`\n${left.length} leave it out\n${left.join('\n')}\n\n${added.length} have one more\n${added.join('\n')}`);
for (const t of show) console.log(`\n${t}: ` + [...(words.get(t) ?? [])].map(([k, [d, n, m]]) => `${k} ${d} ${n}/${m}`).join(', '));
