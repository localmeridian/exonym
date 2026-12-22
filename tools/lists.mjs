// Lists of place names kept by people outside the Wikipedia family, read into one form, to measure ours against.
// They are for measuring only: no name is copied from them. Where to get each, and on what terms: docs/ACCURACY.md.
//   raw/official/{taiwan/places.csv, slovenia.tsv (tools/xls.py), poland.txt, spain.txt, france.txt (pdftotext -layout), estonia/ex_*.htm}
// An entry: { list, lang, name, also: [other names it accepts], old: [names it marks as old], local: [names there], lat, lon | cc }
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const DIR = new URL('../raw/official/', import.meta.url), read = (f) => readFileSync(new URL(f, DIR), 'utf8').replace(/^\uFEFF/, '');
const tidy = (s) => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const parts = (s, by) => s.split(by).map(tidy).filter((x) => x && !/^(?:[–—-]|ni|0)$/.test(x));
/** 52° 57′ 10″ N, and 12°25′E; S and J, V and Z are the Slovenian north and south, east and west. */
function degrees(s, sides = 'NSEW') {
  const m = /(\d+)\s*°\s*(?:(\d+)\s*[′'’]\s*)?(?:([\d.,]+)\s*[″"”]\s*)?([A-Z])/u.exec(s); if (!m) return null;
  const side = 'NSEW'[sides.indexOf(m[4])]; if (!side) return null;
  return (+m[1] + (+m[2] || 0) / 60 + (parseFloat(m[3]) || 0) / 3600) * (side === 'S' || side === 'W' ? -1 : 1);
}

/** Taiwan, National Academy for Educational Research: foreign place names in Traditional Chinese. */
function taiwan() {
  const out = [];
  for (const line of read('taiwan/places.csv').split(/\r?\n/).slice(1)) {
    const f = [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] ?? m[2]).replaceAll('""', '"'));
    const at = /^(.*?[NS])\s*(.*[EW])/.exec(f[4] ?? ''); if (!at || !f[2]) continue;
    if (/,/.test(f[1])) continue; // "Bowling Green, C.": a cape, a mountain, a province
    const local = parts(f[1].replace(/\[(.*?)\]\s*/g, ''), /[()/;]/), names = parts(f[2], /[()（）/;；、]/);
    const lat = degrees(at[1]), lon = degrees(at[2]); if (lat === null || lon === null || !names[0]) continue;
    out.push({ list: 'Taiwan', lang: 'zh-Hant', name: names[0], also: names.slice(1), old: [], local, lat, lon });
  }
  return out;
}

/** Slovenia, ZRC SAZU: Slovenian exonyms, with the names in seven other languages beside them. */
function slovenia() {
  const out = [], beside = { 26: 'en', 27: 'fr', 28: 'de', 29: 'es', 31: 'it', 32: 'hr', 33: 'hu' };
  for (const line of read('slovenia.tsv').split('\n').slice(1)) {
    const f = line.split('\t'); if (!/(?:^|\/)naselje/.test(f[9] ?? '')) continue;
    const at = { local: parts(f[5], /[/;]/), lat: degrees(f[10], 'SJVZ'), lon: degrees(f[11], 'SJVZ') }; if (at.lat === null || at.lon === null) continue;
    const own = parts(f[2], '/'); if (own[0]) out.push({ list: 'Slovenia', lang: 'sl', name: own[0], also: [...own.slice(1), ...parts(f[15] ?? '', /[/,;]/)], old: [], ...at });
    for (const [i, lang] of Object.entries(beside)) { const n = parts(f[i] ?? '', '/'); if (n[0]) out.push({ list: 'Slovenia, other languages', lang, name: n[0], also: n.slice(1), old: [], ...at }); }
  }
  return out;
}

/** Poland, KSNG: the official list of Polish names of the world. Only its towns ("Miejscowości"). */
function poland() {
  const out = []; let towns = false, held = '';
  const take = (s) => {
    const at = /(\d+°[^;]*?[NS]),\s*(\d+°[^;]*?[EW])/u.exec(s); if (!at) return;
    const [name, ...rest] = parts(s.slice(0, at.index), ';'); if (!name) return;
    const tag = /^(?:[\p{Ll}.\-]+\s)+(?=\p{Lu}|['’‘ʻ])/u, also = [], local = [];
    let tagged = false; const any = rest.some((r) => tag.test(r) && !/^ofic/.test(r));
    for (const r of rest) { if (tag.test(r)) tagged = true; const n = r.replace(tag, '').replace(/\s*\((?:trl|trb)\.\)/g, ''); (any && !tagged ? also : local).push(...parts(n, ',')); }
    out.push({ list: 'Poland', lang: 'pl', name: name.replace(/\s*\(.*?\)/g, ''), also, old: [...s.matchAll(/hist\.:\s*([^\];]+)/g)].flatMap((m) => parts(m[1], ',')), local, lat: degrees(at[1]), lon: degrees(at[2]) });
  };
  for (const line of read('poland.txt').split('\n')) {
    if (/∙/.test(line)) break; // the index at the end
    if (/^\s*\f?\s*(?:\d+|[IVXLC]+)?\s*$/.test(line) || /^\s{30,}/.test(line)) { const head = /^\s{20,}(\p{Lu}[\p{L} ,()]+)$/u.exec(line)?.[1]; if (head) { if (towns && held) take(held); held = ''; towns = /^(?:Miejscowości|Części miejscowości)/.test(head); } continue; }
    if (!towns) continue;
    if (/^\s/.test(line) && held) held += (/[\p{L}]-$/u.test(held) ? '' : ' ') + line.trim(); else { if (held) take(held); held = line.trim(); }
  }
  if (towns && held) take(held);
  return out;
}

/** Spain, IGN: Spanish exonyms for cities. */
function spain() {
  const out = [];
  for (const line of read('spain.txt').split('\n')) {
    const m = /^\s*([A-Z]{2})\s+[A-Z]{3}\s{2,}(\S.*?)\s{2,}(\S.*?)\s*$/.exec(line); if (!m) continue;
    const n = parts(m[2], '/'); if (n[0]) out.push({ list: 'Spain', lang: 'es', name: n[0], also: n.slice(1), old: [], local: parts(m[3], /[/,;]/), cc: m[1] });
  }
  return out;
}

/** France, CNT-CNIG: capitals and other cities, in French and as written there. Capitals are in capitals. */
function france() {
  const out = []; let cc = null, last = null;
  for (const line of read('france.txt').split('\n')) {
    const iso = /^\s{1,4}\p{Lu}.*\s{4,}\(?([A-Z]{2})\)?(?:\s{3,}|$)/u.exec(line);
    if (/^\s{2,3}\p{Lu}\p{Ll}/u.test(line)) { if (iso) { cc = iso[1]; last = null; } else if (!/^\s{2,3}\S.*\S\s{2,}/.test(line)) last = null; continue; }
    const row = /^\s{4,9}([\p{Lu}][\p{L}’' .\-]+?)(?:\s*\(.*?\))?(?:\s{2,}.*)?$/u.exec(line), there = /\s{8,}(?:[a-z]{2,3}\s{2,})?(\p{Lu}?[^\s].*?)\s*$/u.exec(line)?.[1];
    if (row && cc && row[1].length > 2) { last = { list: 'France', lang: 'fr', name: tidy(row[1]), also: [], old: [], local: [], cc, capital: !/\p{Ll}/u.test(row[1]) }; out.push(last); }
    if (last && there && there.length < 40 && /^\p{Lu}[^.,]*$/u.test(there)) last.local.push(...parts(there, /[/;]|\sou\s/)); // not the remarks beside it
  }
  return out.filter((e) => e.capital || e.local.length);
}

// The Estonian Language Institute's pages say themselves that they are unedited and uneven. Those taken from Wikipedia are left out:
// they would only show that it agrees with itself. What each rests on is in its own table (index.htm); NET_Wiki is Wikipedia.
const TAG = { no: 'nb', zh: 'zh-Hans', nav: 'nv', fj: 'fj' };
function estonia() {
  const out = [], source = {};
  for (const row of read('estonia/index.htm').split(/<tr/i)) { const c = /ex_([a-z]+)\.htm/.exec(row)?.[1]; if (c) source[c] = row; }
  for (const f of readdirSync(new URL('estonia/', DIR))) {
    const code = /^ex_([a-z]+)\.htm$/.exec(f)?.[1]; if (!code || /NET_Wiki/.test(source[code] ?? '')) continue;
    const seen = new Map(), later = [];
    for (const rec of read('estonia/' + f).split(/<br>/i)) {
      const m = /(#?)<FONT color="red">(.*?)<\/FONT>\s*([#^*¿\s]*)(?:\(<FONT color="green">(.*?)<\/FONT>\))?([^&]*)(?:&gt;\s*<FONT color="red">(.*?)<\/FONT>)?/s.exec(rec); if (!m) continue;
      const word = (h) => { const inner = /<span[^>]*>(.*?)<\/span>/s.exec(h)?.[1]; const t = tidy((inner ?? h).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')); return inner ? t : tidy(t.split(' / ').at(-1)); };
      const name = word(m[2]), town = /\bp\d+/.test(m[5]), lands = [...m[5].matchAll(/\b([A-Z]{2})\b/g)].map((x) => x[1]);
      if (!town || lands.length !== 1 || /[,،]/.test(name)) continue;
      const mark = m[1] + m[3];
      if (m[6]) { later.push([word(m[6]) + lands[0], name, /[#^]/.test(mark)]); continue; }
      const e = { list: 'Estonia', lang: TAG[code] ?? code, name, also: [], old: [], local: parts((m[4] ?? '').replace(/<[^>]+>/g, ''), /[,;]/), cc: lands[0], past: /[#^]/.test(mark), unsure: /¿/.test(mark) };
      seen.set(name + lands[0], e); out.push(e);
    }
    for (const [k, name, past] of later) seen.get(k)?.[past ? 'old' : 'also'].push(name);
  }
  return out;
}

export const LISTS = { taiwan, slovenia, poland, spain, france, estonia };
export const entries = (which = Object.keys(LISTS)) => which.flatMap((k) => (existsSync(DIR) ? LISTS[k]() : []));

if (process.argv[1]?.endsWith('lists.mjs')) for (const k of Object.keys(LISTS)) {
  const e = LISTS[k](), pick = (i) => e[Math.floor((i + 0.5) * e.length / 7)];
  console.log(`\n${k}: ${e.length}`, k === 'estonia' ? Object.entries(Object.groupBy(e, (x) => x.lang)).map(([l, x]) => l + ' ' + x.length).join(', ') : '');
  for (let i = 0; i < 7 && e.length; i++) { const x = pick(i); console.log('  ', x.lang, '|', x.name, '|', x.also.join('/'), '| old', x.old.join('/'), '| local', x.local.join('/'), '|', x.cc ?? `${x.lat?.toFixed(2)},${x.lon?.toFixed(2)}`); }
}
