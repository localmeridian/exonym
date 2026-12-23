#!/usr/bin/env node
// Regions that a language calls what a sister language calls another region of the country: Mazanderani had Kronoberg for
// Västernorrland and seventeen more of Sweden's counties a few rows out of step, each spelt just as in Persian. For reading, not for a rule.
//   node tools/sisters.mjs [file]     after a build with --dump, from raw/areas.ndjson; 3 s
// What is wrong goes under `regions` in data/corrections.json: the right name, or null.
import { readFileSync } from 'node:fs';

const SISTERS = { fa: 'mzn azb lrc glk ps ur sd', ur: 'pnb sd ks', ar: 'arz ary fa ur ckb', hi: 'mr ne mai bho new gom', bn: 'as', ru: 'uk be bg sr mk kk ky tg mn tt ba cv ce os sah udm kv mhr myv ab av', kn: 'te', he: 'yi', am: 'ti', ka: 'xmf' };
const KIND = /(?<!\p{L})(اوستان|استان|شهرستان|ولایت|ایالت|ناحیه|منطقه|صوبہ|ضلع|علاقہ|محافظة|محافظه|إقليم|ولاية|مقاطعة|प्रांत|प्रान्त|प्रदेश|जिला|जिल्हा|विभाग|область|област|вобласць|край|провинция|провінція|правінцыя|район|округ|облысы|обласць)(?!\p{L})/gu;
const plain = (s) => (s ?? '').replace(KIND, '').replace(/[\s\u200c\u0640-]+/g, '');
/** How alike two words are, 0 to 1: one less the letters to change, over the length. */
const alike = (a, b) => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; }
  return 1 - row[b.length] / Math.max(a.length, b.length);
};
const lands = new Map();
for (const a of readFileSync(process.argv[2] ?? new URL('../raw/areas.ndjson', import.meta.url), 'utf8').split('\n').filter(Boolean).map(JSON.parse)) if (a.code.length > 2) { const cc = a.code.slice(0, 2); (lands.get(cc) ?? lands.set(cc, []).get(cc)).push(a); }
let n = 0;
for (const [sister, tags] of Object.entries(SISTERS)) for (const regions of lands.values()) {
  const theirs = regions.map((r) => [r, plain(r.names[sister])]).filter(([, s]) => s.length > 2);
  for (const tag of tags.split(' ')) for (const [r, own] of theirs) {
    const s = plain(r.names[tag]); if (s.length < 3) continue;
    const fit = alike(s, own); if (fit >= 0.6) continue;
    const [best, whose] = theirs.reduce((m, [q, t]) => { const f = q === r ? 0 : alike(s, t); return f > m[0] ? [f, q] : m; }, [0]);
    if (best >= 0.75 && best - fit > 0.3) { n++; console.log(`${tag} ${r.code} ${r.name}: ${r.names[tag]} | in ${sister} that is ${whose.name}, ${whose.code}`); }
  }
}
console.log(`${n} regions called what a sister language calls another`);
