// What would a changed rule for cleaning names do? Runs the last committed tools/choose.mjs and the one here
// over every label and title in raw/, and prints each name that comes out differently. About a minute; a build
// takes three, and cannot show the names that were refused before and now get in.
//
//   node --max-old-space-size=8192 tools/try.mjs [--lang=ka,fi] [--some=12]     --some: that many for each language
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LANGUAGES } from './languages.mjs';
import { load } from './sources.mjs';
import { clean } from './choose.mjs';

const opt = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const only = opt('lang')?.split(','), some = +(opt('some') ?? 0), here = fileURLToPath(new URL('.', import.meta.url));
const old = here + '.choose-before.mjs'; // beside the other tools, for its imports
let before;
try { writeFileSync(old, execFileSync('git', ['show', 'HEAD:tools/choose.mjs'], { cwd: here })); before = (await import(old)).clean; } finally { rmSync(old, { force: true }); }

const { places } = await load(LANGUAGES, JSON.parse(readFileSync(here + '../data/corrections.json', 'utf8')));
const tagOf = new Map(); for (const l of LANGUAGES) for (const c of l.from) if (!tagOf.has(c)) tagOf.set(c, l.tag);
const changed = new Map(); let n = 0;
for (const p of places.values()) for (const set of [p.labels, p.regionalLabels, p.titles]) for (const code in set ?? {}) {
  const raw = set[code], tag = tagOf.get(code); if (typeof raw !== 'string' || !tag || raw === p.name || (only && !only.includes(tag))) continue;
  n++; const a = before(raw, tag, code, p), b = clean(raw, tag, code, p);
  if (a !== b) { if (!changed.has(tag)) changed.set(tag, new Set()); changed.get(tag).add(`${p.name} ${p.cc} ${p.id}: ${raw} | ${a} → ${b}`); }
}
console.log(`${n} labels and titles, ${[...changed.values()].reduce((t, s) => t + s.size, 0)} come out differently`);
for (const [tag, set] of [...changed].sort((a, b) => b[1].size - a[1].size)) {
  const all = [...set], step = some ? Math.max(1, Math.ceil(all.length / some)) : 1;
  console.log(`\n${tag} ${all.length}\n` + all.filter((_, i) => i % step === 0).join('\n'));
}
