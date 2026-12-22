#!/usr/bin/env node
// The atlas's map: coastlines and nothing else, from Natural Earth (public domain) by way of world-atlas.
// Borders are left out on purpose. The country shapes are read only to find where to write each name.
//
//   node tools/atlas-map.mjs   →  atlas/map/land-{110,50,10}.json, atlas/map/lands.json
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const ROOT = new URL('../', import.meta.url).pathname, OUT = ROOT + 'atlas/map/';
const topo = (f) => JSON.parse(readFileSync(`${ROOT}node_modules/world-atlas/${f}.json`));
mkdirSync(OUT, { recursive: true });

function decoder(t) {
  const { scale: [sx, sy], translate: [tx, ty] } = t.transform;
  const arcs = t.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * sx + tx, (y += dy) * sy + ty]); });
  const ring = (ids) => ids.flatMap((i, k) => { const a = i < 0 ? [...arcs[~i]].reverse() : arcs[i]; return k ? a.slice(1) : a; });
  const polygons = (g) => (g.type === 'GeometryCollection' ? g.geometries.flatMap(polygons) : g.type === 'Polygon' ? [g.arcs.map(ring)] : g.type === 'MultiPolygon' ? g.arcs.map((p) => p.map(ring)) : []);
  return polygons;
}
/** Planar area, in square degrees shrunk with latitude; its sign is the ring's direction. */
const area = (r) => { let a = 0; for (let i = 1; i < r.length; i++) a += (r[i][0] - r[i - 1][0]) * (Math.sin(r[i][1] * Math.PI / 180) + Math.sin(r[i - 1][1] * Math.PI / 180)) * 28.65; return a; };

// Rings as [lon, lat] steps in units of 1/unit degree; points closer than a step or two are dropped, and
// long straight edges (the map's seam at 180°, Antarctica's foot) are filled in so they bend with the globe.
function pack(file, unit, minArea) {
  const t = topo(file), rings = [];
  for (const poly of decoder(t)(t.objects.land)) for (const r of poly) {
    if (Math.abs(area(r)) < minArea) continue;
    const q = [], push = (x, y) => { const n = q.length; if (!n || Math.abs(q[n - 2] - x) + Math.abs(q[n - 1] - y) > 1) q.push(x, y); };
    let turn = 0; // a coast that crosses 180° carries on past it, rather than going back round the world
    r.map(([lon, lat], i) => { if (i) { const d = lon - r[i - 1][0]; if (d > 180) turn -= 360; else if (d < -180) turn += 360; } return [lon + turn, lat]; }).forEach(([lon, lat], i, r) => {
      if (i) { const [a, b] = r[i - 1], n = Math.ceil(Math.max(Math.abs(lon - a), Math.abs(lat - b)) / 3); for (let k = 1; k < n; k++) push(Math.round((a + (lon - a) * k / n) * unit), Math.round((b + (lat - b) * k / n) * unit)); }
      push(Math.round(lon * unit), Math.round(lat * unit));
    });
    if (q.length < 8) continue;
    rings.push(q.map((v, i) => (i < 2 ? v : v - q[i - 2])));
  }
  rings.sort((a, b) => b.length - a.length);
  const s = JSON.stringify({ unit, rings });
  const out = `land-${file.match(/\d+/)[0]}.json`;
  writeFileSync(OUT + out, s);
  console.log(out, rings.length, 'rings', rings.reduce((n, r) => n + r.length / 2, 0), 'points', Math.round(gzipSync(s).length / 1024), 'KB gz');
}
pack('land-110m', 20, 0);
pack('land-50m', 50, 0.004);
pack('land-10m', 200, 0);

// Where to write a country's name: in the middle of its largest piece, or of all of them for a land of islands. Where
// that is outside it (Croatia, Vietnam) or hard by its edge, at the nearest spot with some room around it
const t = topo('countries-50m'), polygons = decoder(t), spots = {};
const inside = (x, y, rings) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const room = (x, y, rings) => { const k = Math.cos(y * Math.PI / 180); let d = Infinity; for (const r of rings) for (let i = 1; i < r.length; i++) { const ax = (r[i - 1][0] - x) * k, ay = r[i - 1][1] - y, bx = (r[i][0] - x) * k, by = r[i][1] - y, dx = bx - ax, dy = by - ay, u = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot(ax + u * dx, (ay + u * dy) * 1.6)); } return d; };
const ONE = new Set(['458']); // Malaysia's two halves have a sea between them: on the larger
/** The middle of some shapes as they lie on the globe. */
const middle = (shapes, near) => {
  const sum = [0, 0, 0], R = Math.PI / 180;
  for (const rings of shapes) {
    const xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)], N = shapes.length > 1 ? 16 : 60;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0 + (x1 - x0) * (i + 0.5) / N, y = y0 + (y1 - y0) * (j + 0.5) / N; if (!inside(x, y, rings)) continue; const w = Math.cos(y * R) * (x1 - x0) * (y1 - y0) / N / N; sum[0] += w * Math.cos(y * R) * Math.cos(x * R); sum[1] += w * Math.cos(y * R) * Math.sin(x * R); sum[2] += w * Math.sin(y * R); }
  }
  let lon = Math.atan2(sum[1], sum[0]) / R; while (lon < near - 180) lon += 360; while (lon >= near + 180) lon -= 360;
  return [lon, Math.atan2(sum[2], Math.hypot(sum[0], sum[1])) / R];
};
const pieces = new Map(); for (const g of t.objects.countries.geometries) if (g.id) pieces.set(g.id, [...pieces.get(g.id) ?? [], ...polygons(g)]); // some are in several parts: Australia, and a reef of its
for (const [id, parts] of pieces) {
  const ps = parts.sort((a, b) => Math.abs(area(b[0])) - Math.abs(area(a[0])));
  if (!ps.length) continue;
  let rings = ps[0]; const w = rings[0].map((p) => p[0]);
  if (Math.max(...w) - Math.min(...w) > 180) rings = rings.map((r) => r.map(([x, y]) => [x < 0 ? x + 360 : x, y])); // on both sides of 180°
  const xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const whole = ps.reduce((n, p) => n + Math.abs(area(p[0])), 0), isles = Math.abs(area(ps[0][0])) < whole * 0.6 && !ONE.has(id), within = [];
  for (let i = 1; i < 32; i++) for (let j = 1; j < 32; j++) { const x = x0 + (x1 - x0) * i / 32, y = y0 + (y1 - y0) * j / 32; if (inside(x, y, rings)) within.push([x, y, room(x, y, rings)]); }
  const mid = middle(isles ? ps : [rings], x0 + 180), most = Math.max(0, ...within.map((p) => p[2])), off = (p) => Math.hypot((p[0] - mid[0]) * Math.cos(mid[1] * Math.PI / 180), p[1] - mid[1]);
  const best = isles || !within.length || (inside(...mid, rings) && room(...mid, rings) >= most * 0.35) ? mid : within.filter((p) => p[2] >= most * 0.5).sort((a, b) => off(a) - off(b))[0];
  if (best[0] > 180) best[0] -= 360;
  spots[id] = [+best[1].toFixed(2), +best[0].toFixed(2), +Math.sqrt(ps.reduce((n, p) => n + Math.abs(area(p[0])), 0)).toFixed(1)];
}
// Those the map counts as part of another land, or leaves out as too small; by their two letters
Object.assign(spots, { XK: [42.58, 20.9, 1.1], GF: [3.9, -53.1, 2.6], GP: [16.2, -61.6, 0.4], MQ: [14.65, -61.02, 0.3], RE: [-21.12, 55.53, 0.5], YT: [-12.83, 45.15, 0.2], BQ: [12.2, -68.27, 0.2], GI: [36.14, -5.35, 0.1], TV: [-8.52, 179.2, 0.1], TK: [-9.17, -171.8, 0.1], SJ: [78.7, 16.5, 2], CX: [-10.49, 105.63, 0.1], CC: [-12.17, 96.83, 0.1], BV: [-54.42, 3.36, 0.1], UM: [19.28, 166.65, 0.1] });
writeFileSync(OUT + 'lands.json', JSON.stringify(spots));
console.log('lands.json', Object.keys(spots).length, 'spots;', ['276', '356', '156', '158', '275', '840', '578', '152'].map((k) => k + ':' + spots[k]).join('  '));

// Where each language lives (tools/languages.mjs), for the atlas alone
const { LANGUAGES } = await import('./languages.mjs');
// What each language is called, in each language the atlas speaks: browsers leave out the smaller ones
const { WORDS } = await import('../atlas/words.js');
const CALLED = { nah: 'Nahuatl', lld: 'Ladin', olo: 'Livvi-Karelian', azb: 'South Azerbaijani', cdo: 'Eastern Min', mhr: 'Meadow Mari', nan: 'Southern Min', bxr: 'Buryat', pnb: 'Western Punjabi', gom: 'Goan Konkani' }; // where even English has only the tag
const called = (ui) => { const d = new Intl.DisplayNames([ui], { type: 'language', fallback: 'none' }), en = new Intl.DisplayNames(['en'], { type: 'language' }); return LANGUAGES.map((l) => (ui === 'en' && CALLED[l.tag]) || d.of(l.tag) || CALLED[l.tag] || en.of(l.tag)); };
const OWN = { ast: 'asturianu', an: 'aragonés', ext: 'estremeñu', mwl: 'mirandés', scn: 'sicilianu', nap: 'napulitano', vec: 'vèneto', lmo: 'lombard', pms: 'piemontèis', lij: 'lìgure', fur: 'furlan', lld: 'ladin', egl: 'emigliàn', frp: 'arpetan', wa: 'walon', pcd: 'picard', nds: 'Plattdüütsch', gsw: 'Schwiizertüütsch', bar: 'Boarisch', li: 'Limburgs', vls: 'West-Vlams', zea: 'Zeêuws', frr: 'Nordfriisk', hsb: 'hornjoserbšćina', dsb: 'dolnoserbšćina', szl: 'ślōnski', csb: 'kaszëbsczi', sco: 'Scots', kw: 'kernewek', gv: 'Gaelg', sgs: 'žemaitėška', ltg: 'latgalīšu', vro: 'võro', olo: 'livvinkarjala', vep: 'vepsän kel’', sma: 'åarjelsaemien', smn: 'anarâškielâ', rue: 'русиньскый', yi: 'ייִדיש', lad: 'Djudeo-espanyol', gag: 'gagauzça', mdf: 'мокшень', myv: 'эрзянь', mhr: 'олык марий', mrj: 'кырык мары', udm: 'удмурт', kv: 'коми', xal: 'хальмг', bxr: 'буряад', tyv: 'тыва дыл', av: 'авар', lez: 'лезги', krc: 'къарачай-малкъар', kbd: 'адыгэбзэ', ady: 'адыгабзэ', inh: 'гӀалгӀай', xmf: 'მარგალური', arz: 'مصرى', ary: 'الدارجة', zgh: 'ⵜⴰⵎⴰⵣⵉⵖⵜ', azb: 'تۆرکجه', glk: 'گیلکی', mzn: 'مازرونی', lrc: 'لۊری شومالی', zza: 'Zazaki', tly: 'tolışi', kaa: 'qaraqalpaqsha', pnb: 'پنجابی', bho: 'भोजपुरी', mai: 'मैथिली', ks: 'کٲشُر', sat: 'ᱥᱟᱱᱛᱟᱲᱤ', new: 'नेपाल भाषा', gom: 'कोंकणी', sa: 'संस्कृतम्', nan: 'Bân-lâm-gú', cdo: 'Mìng-dĕ̤ng-ngṳ̄', hak: 'Hak-kâ-ngî', za: 'Vahcuengh', shn: 'လိၵ်ႈတႆး', su: 'Basa Sunda', min: 'Minangkabau', ban: 'Basa Bali', ace: 'Acèh', ceb: 'Cebuano', pam: 'Kapampangan', st: 'Sesotho', ak: 'Akan', bm: 'bamanankan', chr: 'ᏣᎳᎩ', chy: 'Tsêhesenêstsestôtse', iu: 'ᐃᓄᒃᑎᑐᑦ', jam: 'Patwa', tpi: 'Tok Pisin', fj: 'Vosa Vakaviti', to: 'lea faka-Tonga', ty: 'reo Tahiti', ch: 'Chamoru', co: 'corsu', crh: 'qırımtatarca', la: 'Latina', ab: 'аԥсшәа', dv: 'ދިވެހިބަސް', nv: 'Diné bizaad', nah: 'nāhuatl', ht: 'kreyòl ayisyen', ay: 'aymar aru', gn: 'avañe’ẽ', sm: 'gagana Sāmoa' };
const own = LANGUAGES.map((l) => (l.tag === 'nds' ? OWN.nds : null) ?? (Intl.DisplayNames.supportedLocalesOf(l.tag).length ? new Intl.DisplayNames([l.tag], { type: 'language', fallback: 'none' }).of(l.tag) : null) ?? OWN[l.tag] ?? null);
console.log('no name of their own yet:', LANGUAGES.filter((l, i) => !own[i]).map((l) => l.tag).join(' '));
writeFileSync(OUT + 'spoken.json', JSON.stringify({ tags: LANGUAGES.map((l) => l.tag), own, ...Object.fromEntries(Object.keys(WORDS).map((ui) => [ui, called(ui)])) }));
writeFileSync(OUT + 'languages.json', JSON.stringify(Object.fromEntries(LANGUAGES.map((l) => [l.tag, l.at]))));

// How each Chinese character in the names is read, so that the atlas can sound a name out
const { default: anyAscii } = await import('any-ascii');
const { readdirSync, readFileSync: read } = await import('node:fs');
const all = new URL('../out/all/', import.meta.url), chars = {};
for (const f of readdirSync(all)) for (const place of (JSON.parse(read(new URL(f, all))).names ?? [])) for (const family of place) for (const [name, tags] of family) if (/zh/.test(tags)) for (const c of name) if (/\p{Script=Han}/u.test(c)) chars[c] ??= anyAscii(c).toLowerCase();
writeFileSync(OUT + 'han.json', JSON.stringify(chars));
console.log('han.json', Object.keys(chars).length, 'characters');
