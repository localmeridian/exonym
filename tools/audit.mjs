#!/usr/bin/env node
// The audit: find the names most likely to be wrong or missing, where the most people would see them, and
// keep a record of what was looked into so that no round starts from nothing. AUDIT.md says how to run one.
//
//   node tools/audit.mjs next [--n=40] [--kind=item,differ,alone,twin,wordy,missing,local] [--lang=ja,ko] [--cc=IN]
//   node tools/audit.mjs record answers.ndjson [--by="who or what looked"]
//   node tools/audit.mjs status
//
// `next` reads raw/chosen.ndjson, which `node tools/build.mjs --dump` writes. `record` appends each answer
// to data/audit/ledger.ndjson and puts changes into data/corrections.json, which every build obeys.
import { appendFileSync, createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fold, scriptOf, scriptsFor } from '../lib/text.js';
import { apart, roman } from './families.mjs';
import { LANGUAGES } from './languages.mjs';

const ROOT = new URL('../', import.meta.url).pathname, LEDGER = ROOT + 'data/audit/ledger.ndjson', FIXES = ROOT + 'data/corrections.json';
const [command, ...rest] = process.argv.slice(2);
const opt = (k, d) => rest.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const tags = new Set(LANGUAGES.map((l) => l.tag));
const ledger = existsSync(LEDGER) ? readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];

// Roughly how many people read each language, in tens of millions; the rest count as 0.3.
const READERS = { en: 80, 'zh-Hans': 80, es: 45, hi: 35, ar: 30, fr: 20, pt: 20, bn: 20, ru: 20, id: 18, ur: 15, de: 11, ja: 12, 'zh-Hant': 4, vi: 8, tr: 8, ko: 7.5, it: 6.5, th: 6, fa: 8, te: 7, mr: 8, ta: 7, gu: 5, pl: 4, uk: 3.5, ml: 3.5, kn: 4, pa: 4, sw: 6, my: 3.5, or: 3, nl: 2.5, ro: 2, am: 3, uz: 3, ne: 2, si: 1.6, km: 1.6, el: 1.2, hu: 1.1, cs: 1, sv: 1, he: 0.9, az: 1, kk: 1.3, ps: 3, ha: 4, yo: 2.5, tl: 4, ms: 3 };
const readers = (t) => READERS[t] ?? 0.3;
const reach = (p, t) => Math.sqrt(Math.max(1000, p.pop)) * Math.sqrt(readers(t));
/** The languages of `main` readers who would otherwise meet a script they may not read. */
const LONELY = ['hi', 'ar', 'ru', 'ja', 'zh-Hans', 'ko', 'th', 'fa', 'bn', 'ur', 'uk', 'el', 'he', 'ta', 'te', 'mr', 'my', 'km', 'am', 'zh-Hant'];

// A name that is the title of its article in that language is taken as settled.
// Each kind of doubt: what it means, and how much it is worth looking into.
const KINDS = {
  item: ['joined to a Wikidata item that never uses its name, or a big place joined to none: every name may be wrong', 1],
  differ: ['Wikidata and GeoNames give names that do not sound alike', 1],
  twin: ['two different places nearby have the same name in this language, but not at home', 1.2],
  wordy: ['has more words than the name at home or in English; perhaps a description', 0.7],
  alone: ['sounds like none of the names this place has elsewhere', 0.5],
  local: ['no name in the script people write there', 1],
  missing: ['no name yet for readers of another script', 0.35],
};

async function doubts({ kinds, langs, cc }) {
  const seen = new Set(ledger.map((e) => [e.id, e.lang ?? null, e.kind === 'missing' || e.kind === 'local' ? '' : e.was].join('|')));
  const out = [], near = new Map(), places = [];
  const flag = (kind, p, lang, was, extra = {}) => {
    if (!kinds.has(kind) || (langs && !langs.has(lang)) || (cc && !cc.has(p.cc)) || seen.has([p.id, lang, was ?? ''].join('|'))) return;
    out.push({ score: reach(p, lang) * KINDS[kind][1] * (extra.weight ?? 1), kind, p, lang, was, ...extra });
  };
  for await (const line of createInterface({ input: createReadStream(ROOT + 'raw/chosen.ndjson') })) {
    const p = JSON.parse(line), en = p.names.en?.[0] ?? p.shown.at(-1), home = p.local[0]?.[0] ?? p.name;
    if (p.odd || (!p.q && p.pop >= 100000)) flag('item', p, null, p.q ?? null, { ...(p.odd ? { rival: p.odd } : {}), weight: 8 });
    if (kinds.has('local') && !p.local.length) flag('local', p, null, undefined, { weight: 6 });
    if (kinds.has('missing') && p.pop >= 50000) for (const t of LONELY) if (!p.names[t] && !p.local.some(([, l]) => l === t)) flag('missing', p, t);
    for (const [t, [name, src, , rival, sure]] of Object.entries(p.names)) {
      if (src === 'exonym') continue;
      if (kinds.has('differ') && rival && fold(rival) !== fold(name)) { const d = apart(name, t, rival, t); if (d > 0.45) flag('differ', p, t, name, { rival, weight: Math.min(1.5, d) * (Math.min(apart(name, t, en, 'en'), apart(name, t, home, p.local[0]?.[1])) > 0.5 ? 1.6 : 0.6) }); }
      if (kinds.has('wordy') && !sure && !/^(ar|ur|fa|vi|ja|zh|yue|th|km|lo|my|bo|dz)/.test(t)) { const w = (s) => s.split(/[\s-]+/).length; if (w(name) > Math.max(w(en), w(home), w(p.name))) flag('wordy', p, t, name); }
      if (kinds.has('alone') && !sure && p.pop > 100000 && scriptOf(name) !== 'Hani') {
        const all = Object.entries(p.names); let best = 9;
        for (const [n, l] of [[en, 'en'], [home, p.local[0]?.[1]], ...p.local]) best = Math.min(best, apart(name, t, n, l));
        if (best > 0.7) { for (const [l, [n]] of all) if (l !== t && n !== name && best > 0.5) best = Math.min(best, apart(name, t, n, l)); if (best > 0.6 && !all.some(([l, [n]]) => l !== t && n === name)) flag('alone', p, t, name); }
      }
      if (kinds.has('twin') && p.pop >= 2000 && t !== 'en') { const k = t + '|' + p.cc + '|' + fold(name), o = near.get(k); if (o) o.push(p); else near.set(k, [p]); }
    }
  }
  if (kinds.has('twin')) for (const [k, ps] of near) {
    if (ps.length < 2) continue;
    const t = k.split('|')[0]; ps.sort((a, b) => b.pop - a.pop);
    const [a, ...others] = ps; // the biggest is likely right; the others are in doubt
    for (const p of others) { if (p.names[t][4]) continue; const km = 111 * Math.hypot(p.lat - a.lat, (p.lon - a.lon) * Math.cos(p.lat * Math.PI / 180)); if (km < 60 && apart(a.name, 'en', p.name, 'en') > 0.6 && !(p.q === a.q)) flag('twin', p, t, p.names[t][0], { twin: `${a.name} (${a.id}), ${Math.round(km)} km away` }); }
  }
  return out.sort((a, b) => b.score - a.score);
}

const compact = ({ kind, p, lang, was, rival, twin, score }) => {
  const around = Object.fromEntries(['en', ...p.local.map((l) => l[1]), 'ru', 'ja', 'zh-Hans', 'ar', 'es', 'fr', 'de'].filter((t) => t && t !== lang && p.names[t]).slice(0, 7).map((t) => [t, p.names[t][0]]));
  return { id: p.id, lang, kind, was: was ?? null, ...(rival ? { rival } : {}), ...(twin ? { twin } : {}), others: lang ? p.names[lang]?.[2]?.slice(0, 4) : undefined, place: p.name, cc: p.cc, a1: p.a1, at: [p.lat, p.lon], pop: p.pop, wikidata: p.q, local: p.local, names: around, score: Math.round(score) };
};

if (command === 'next') {
  const set = (k) => { const v = opt(k); return v ? new Set(v.split(',')) : null; };
  const kinds = set('kind') ?? new Set(Object.keys(KINDS)), n = +opt('n', 40);
  const list = await doubts({ kinds, langs: set('lang'), cc: set('cc') });
  // no more than three doubts about one place, and a fair share for each kind
  const per = new Map(), share = new Map(), pick = [];
  for (const d of list) { const a = per.get(d.p.id) ?? 0, b = share.get(d.kind) ?? 0; if (a >= 3 || b >= Math.ceil(n / kinds.size) || pick.length >= n) continue; per.set(d.p.id, a + 1); share.set(d.kind, b + 1); pick.push(d); }
  for (const d of pick) console.log(JSON.stringify(compact(d)));
  console.error(`${list.length} doubts open: ` + Object.keys(KINDS).filter((k) => kinds.has(k)).map((k) => `${k} ${list.filter((d) => d.kind === k).length}`).join(', '));
} else if (command === 'record') {
  const by = opt('by', ''), date = new Date().toISOString().slice(0, 10), fixes = JSON.parse(readFileSync(FIXES, 'utf8'));
  const answers = readFileSync(rest.find((a) => !a.startsWith('--')), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const bad = [], good = [];
  for (const a of answers) {
    const script = a.lang && scriptsFor(a.lang)[0], fits = !a.name || scriptOf(a.name) === script || (script === 'Jpan' && scriptOf(a.name) === 'Hani');
    const why = !a.id ? 'no id' : a.kind === 'item' ? (!['keep', 'change', 'unsure'].includes(a.verdict) ? 'verdict must be keep, change or unsure' : a.verdict === 'change' && !/^Q\d+$/.test(a.item) ? 'a change needs an item, like Q1234' : a.verdict !== 'unsure' && !a.evidence ? 'no evidence' : null) : !tags.has(a.lang) ? `unknown language ${a.lang}` : !['keep', 'change', 'remove', 'unsure'].includes(a.verdict) ? 'verdict must be keep, change, remove or unsure'
      : a.verdict === 'change' && !a.name ? 'a change needs a name' : !fits ? `${a.name} is not in the script of ${a.lang}` : a.verdict !== 'unsure' && !a.evidence ? 'no evidence' : a.name && a.name !== a.name.normalize('NFC').trim() ? 'name not in NFC, or has spaces round it' : null;
    if (why) bad.push(`${a.id} ${a.lang}: ${why}`); else good.push(a);
  }
  if (bad.length) { console.error(`Nothing recorded. ${bad.length} answers need fixing:\n  ` + bad.join('\n  ')); process.exit(1); }
  for (const a of good) {
    appendFileSync(LEDGER, JSON.stringify({ id: a.id, place: a.place, lang: a.lang, kind: a.kind, was: a.was ?? '', verdict: a.verdict, ...(a.name ? { name: a.name } : {}), ...(a.item ? { item: a.item } : {}), ...(a.evidence ? { evidence: a.evidence } : {}), date, ...(by ? { by } : {}) }) + '\n');
    if (a.kind === 'item') { if (a.verdict === 'change') fixes.item[a.id] = a.item; } else if (a.verdict === 'change' || a.verdict === 'remove') { const f = (fixes.names[a.id] ??= {}); f[a.lang] = a.verdict === 'remove' ? null : a.name; f.why = [...new Set([...(f.why ? [f.why] : []), `Audit ${date}.`])].join(' '); }
  }
  const names = Object.fromEntries(Object.entries(fixes.names).sort((a, b) => a[0] - b[0]).map(([id, { why, ...n }]) => [id, { ...Object.fromEntries(Object.entries(n).sort()), why }]));
  writeFileSync(FIXES, JSON.stringify({ ...fixes, names }, null, 2) + '\n');
  const count = (v) => good.filter((a) => a.verdict === v).length;
  console.log(`${good.length} recorded: ${count('keep')} kept, ${count('change')} changed, ${count('remove')} removed, ${count('unsure')} unsure. Now rebuild and test.`);
} else if (command === 'status') {
  const by = (k) => Object.entries(Object.groupBy(ledger, (e) => e[k] ?? '')).map(([v, l]) => `${v} ${l.length}`).join(', ');
  console.log(`${ledger.length} names looked into. Verdicts: ${by('verdict')}. Kinds: ${by('kind')}. Dates: ${by('date')}.`);
  if (existsSync(ROOT + 'raw/chosen.ndjson')) { const list = await doubts({ kinds: new Set(Object.keys(KINDS)) }); for (const k in KINDS) console.log(`${String(list.filter((d) => d.kind === k).length).padStart(7)} open  ${k}: ${KINDS[k][0]}`); }
} else console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).map((l) => l.slice(3)).join('\n'));
