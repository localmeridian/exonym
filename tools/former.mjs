#!/usr/bin/env node
// Names a city is no longer called by. Give it a list of leads; it keeps those that somebody has recorded: the
// Wikipedia in that language must take the name to the city itself, or to the city that stood there before (the
// items under `former` in data/corrections.json). What passes, and the search does not find yet, goes to `once`
// in the same file. Those names find the place, and are never shown.
//
//   node tools/former.mjs leads.txt [--write]
//
// A line of the list: Saint Petersburg, Russia | ru Петроград,Ленинград | ja ペトログラード
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { open } from '../lib/exonym.js';
import { fold } from '../lib/text.js';

const ROOT = new URL('../', import.meta.url).pathname, FILE = ROOT + 'data/corrections.json', ours = JSON.parse(readFileSync(FILE, 'utf8'));
const files = new Map(), get = async (u) => { u = u.split('?')[0]; try { if (!files.has(u)) files.set(u, JSON.parse(await readFile(u, 'utf8'))); return { ok: true, json: async () => files.get(u) }; } catch { return { ok: false, status: 404 }; } };
const x = await open({ base: ROOT + 'out/', lang: 'en', fetch: get });
const items = new Map(readFileSync(ROOT + 'raw/chosen.ndjson', 'utf8').split('\n').filter(Boolean).map((l) => { const m = /^\{"id":(\d+).*?"q":"(Q\d+)"/.exec(l); return m ? [+m[1], m[2]] : [0]; }));

const leads = [];
for (const line of readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean)) {
  const [where, ...rest] = line.split(' | '), place = (await x.search(where.trim(), { limit: 1 }))[0];
  if (!place || fold(place.name) !== fold(where.split(',')[0])) console.log(`? ${where} is ${place?.label ?? 'nowhere'}`);
  if (place) for (const r of rest) { const [lang, ...n] = r.trim().split(' '); for (const name of n.join(' ').split(',')) leads.push({ place, lang, name: name.trim() }); }
}
const wiki = (lang) => ({ nb: 'no', yue: 'zh-yue', bua: 'bxr', nan: 'zh-min-nan' })[lang] ?? lang, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ask(lang, names) { // name → [item, title]
  const u = new URL(`https://${wiki(lang)}.wikipedia.org/w/api.php`);
  u.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, redirects: 1, converttitles: 1, prop: 'pageprops', ppprop: 'wikibase_item', maxlag: 5, titles: names.join('|') });
  for (let tries = 0; ; tries++) {
    const r = await fetch(u, { headers: { 'User-Agent': 'exonym-build/1 (static multilingual gazetteer)' } }).catch(() => null), j = r?.ok ? await r.json() : null;
    if (!j?.query) { if (tries > 9) throw new Error(`${lang}: ${r?.status ?? 'no answer'} ${JSON.stringify(j?.error ?? '')}`); await sleep(1000 * Math.min(60, 4 * tries + 2 + (+r?.headers.get('retry-after') || 5))); continue; }
    const to = new Map([...(j.query.normalized ?? []), ...(j.query.converted ?? []), ...(j.query.redirects ?? [])].map((m) => [m.from, m.to])), pages = new Map(j.query.pages.map((p) => [p.title, p.pageprops?.wikibase_item]));
    return new Map(names.map((n) => { let t = n; for (let i = 0; i < 5 && to.has(t); i++) t = to.get(t); return [n, [pages.get(t), t]]; }));
  }
}
const KEPT = ROOT + 'raw/former-answers.json', kept = existsSync(KEPT) ? JSON.parse(readFileSync(KEPT, 'utf8')) : {}; // so that nothing is asked twice
const langs = [...new Set(leads.map((l) => l.lang))];
let at = 0;
{
  while (at < langs.length) { // one at a time, and not too fast: these are other people's servers
    const lang = langs[at++], mine = leads.filter((l) => l.lang === lang), names = [...new Set(mine.map((l) => l.name))];
    const had = (kept[lang] ??= {}), fresh = names.filter((n) => !had[n]);
    for (let i = 0; i < fresh.length; i += 50) {
      for (const [n, a] of await ask(lang, fresh.slice(i, i + 50)).catch((e) => (console.log('! ' + e.message), new Map()))) had[n] = a;
      writeFileSync(KEPT, JSON.stringify(kept)); await sleep(8000);
    }
    for (const l of mine) if (had[l.name]) [l.item, l.title] = had[l.name];
    console.log(`${lang} ${mine.length}`);
  }
}
const count = { asked: leads.length, recorded: 0, found: 0, added: 0 }, other = new Map(), add = {};
for (const l of leads) {
  if (!l.item) continue;
  const id = l.place.id;
  if (l.item !== items.get(id) && !ours.former?.[id]?.includes(l.item)) { const k = `${l.place.label} ${l.item}`; other.set(k, [...(other.get(k) ?? []), `${l.lang}:${l.name}=${l.title}`]); continue; }
  count.recorded++;
  if ((await x.search(l.name, { lang: x.languages.includes(l.lang) ? l.lang : 'en', limit: 1 }))[0]?.id === id) { count.found++; continue; }
  const o = ((add[id] ??= {})[l.lang] ??= []); if (!o.includes(l.name)) { o.push(l.name); count.added++; }
}
console.log(count);
console.log('\nLed somewhere else. If that is the city that stood here, put its item under `former`:');
for (const [k, v] of [...other].sort((a, b) => b[1].length - a[1].length)) console.log(`  ${k}: ${v.slice(0, 6).join(', ')}`);
if (process.argv.includes('--write')) {
  for (const [id, by] of Object.entries(add)) for (const [lang, n] of Object.entries(by)) { const o = ((ours.once ??= {})[id] ??= {}); o[lang] = [...new Set([...(o[lang] ?? []), ...n])]; }
  writeFileSync(FILE, JSON.stringify(ours, null, 2) + '\n');
}
