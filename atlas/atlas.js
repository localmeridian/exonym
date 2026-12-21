import { open, distance, fold, keysOf, matchLang, scriptOf, scriptsFor } from './lib/exonym.js';
import { Globe, vec } from './globe.js';
import { WORDS } from './words.js';

const $ = (id) => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('globe'), ctx = canvas.getContext('2d');
const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

// The data was replaced while this page was open: start again with the new
addEventListener('unhandledrejection', (e) => { if (e.reason?.code === 'stale') location.reload(); });

// ── Who is reading
const params = new URLSearchParams(location.search);
const remembered = (() => { try { return localStorage.getItem('exonym.lang'); } catch { return null; } })();
const wants = [params.get('lang'), remembered, ...navigator.languages].filter(Boolean);
const x = await open({ base: 'data/', lang: wants });
let w, spoken, langName, whose = 'local';

const FACE = { ja: '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP"', 'zh-Hans': '"Songti SC","Noto Serif CJK SC",SimSun', 'zh-Hant': '"Songti TC","Noto Serif CJK TC",PMingLiU', ko: 'AppleMyungjo,"Nanum Myeongjo","Noto Serif CJK KR",Batang' };
FACE.yue = FACE['zh-Hant']; FACE.bo = FACE.dz = 'Kailasa,Kokonor,"Noto Serif Tibetan","Microsoft Himalaya"';
const face = (tag) => `${tag === 'bo' || tag === 'dz' ? '' : 'Gentium,'}${FACE[tag] ? FACE[tag] + ',' : ''}"Hiragino Mincho ProN","Songti SC","Noto Serif","Noto Naskh Arabic","Geeza Pro",serif`;

// ── The look, from the stylesheet, so light and dark come for free
let ink = {};
function readInk() { const s = getComputedStyle(document.documentElement), v = (n) => s.getPropertyValue('--' + n).trim(); ink = { page: v('page'), sea: v('sea'), land: v('land'), coast: v('coast'), ink: v('ink'), quiet: v('quiet'), line: v('line'), fam: [0, 1, 2, 3, 4, 5].map((i) => v('f' + i)), rest: v('rest') }; }
const hue = (c) => (c < 0 ? ink.ink : ink.fam[c] ?? ink.rest);
const hueVar = (c) => (c < 0 ? 'var(--ink)' : `var(--${c < 6 ? 'f' + c : 'rest'})`);

// ── The camera
const g = new Globe();
let W = 0, H = 0, dpr = 1, dirty = true, tween = null, spin = !calm.matches, zoom = 1;
const cam = { lat: 18, lon: 10, k: 1, lens: 1, R: 300, x: 0, y: 0 };
let chosen = null; // { place | land, local, entries, families, at: [lat, lon] }

const narrow = () => W <= 760;
/** Where the globe sits and how big it is: closed, or open with a card beside (or below) it. */
function seat(isOpen) {
  if (narrow()) return isOpen ? { x: W / 2, y: 100 + (H * 0.58 - 100) / 2, fit: Math.min(W / 2 - 8, (H * 0.58 - 100) / 2 - 4) } : { x: W / 2, y: H * 0.56, fit: Math.min(W * 0.47, H * 0.34) };
  if (isOpen) { const card = Math.min(400, W * 0.34), rtl = document.dir === 'rtl'; return { x: rtl ? (W - card) / 2 : card + (W - card) / 2, y: H / 2 + 14, fit: Math.min((W - card) / 2 - 30, H / 2 - 56) }; }
  return { x: W / 2, y: H * 0.51, fit: Math.min(W * 0.44, H * 0.43) };
}
function home() { const s = seat(!!chosen); return chosen ? { k: 0.5, lens: 0.8, R: s.fit / 2 * zoom, x: s.x, y: s.y } : { k: 1, lens: 1, R: s.fit * zoom, x: s.x, y: s.y }; }
function apply(c, to = g) { to.lat = c.lat; to.lon = c.lon; to.k = c.k; to.lens = c.lens; to.R = c.R; to.x = c.x; to.y = c.y; to.aim(); }
const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);
function fly(to, ms = 1500) {
  to = { ...cam, ...to };
  to.lon = cam.lon + ((((to.lon - cam.lon) % 360) + 540) % 360) - 180;
  if (calm.matches) ms = 0;
  tween = { from: { ...cam }, to, start: performance.now(), ms };
  dirty = true;
}
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  Object.assign(cam, home()); if (tween) tween = null;
  dirty = true;
}

// ── What is on the globe
let coasts = [], spots = {}, homes = {}, lands = [], cities = [], towns = [], townsAt = null;
const localsOf = (names) => (names.length > 1 && scriptOf(names[0]) !== 'Latn' ? names.slice(0, -1) : names);
const landName = (c, tag) => { for (const f of c.families) for (const [n, t] of f) if (t.includes(tag)) return n; return null; };
const plainLands = () => { // a land's name for this reader, as their browser has it
  const d = new Intl.DisplayNames([x.lang, 'en'], { type: 'region' });
  for (const c of lands) c.mine = landName(c, matchLang(x.lang, x.languages) ?? 'en') ?? d.of(c.cc);
};

const widths = new Map();
function widthOf(text, size, font) { const k = size + font + text; let v = widths.get(k); if (v === undefined) { ctx.font = `${size}px ${font}`; if (widths.size > 20000) widths.clear(); widths.set(k, (v = ctx.measureText(text).width)); } return v; }

class Boxes { // what is already written, to keep words off one another
  constructor() { this.cells = new Map(); }
  *near(a, b, c, d) { for (let i = a >> 6; i <= c >> 6; i++) for (let j = b >> 6; j <= d >> 6; j++) { const l = this.cells.get(i * 4096 + j); if (l) yield* l; } }
  free(a, b, c, d) { for (const r of this.near(a, b, c, d)) if (a < r[2] && c > r[0] && b < r[3] && d > r[1]) return false; return true; }
  add(a, b, c, d) { const r = [a, b, c, d]; for (let i = a >> 6; i <= c >> 6; i++) for (let j = b >> 6; j <= d >> 6; j++) { const k = i * 4096 + j; (this.cells.get(k) ?? this.cells.set(k, []).get(k)).push(r); } }
}

const shown = new Map(); // key → label on screen, fading in or out
let marks = [];          // what can be clicked: { x, y, w, h, label }
function want(key, text, at, size, o = {}) {
  let l = shown.get(key);
  if (!l || l.text !== text) shown.set(key, (l = { alpha: 0, x: o.fromX ?? at[0], y: o.fromY ?? at[1] }));
  Object.assign(l, { text, tx: at[0], ty: at[1], size, live: true, ...o });
  return l;
}

function exploreLabels() {
  const px = g.R * RAD, boxes = new Boxes(), out = [0, 0], reader = whose === 'reader', face0 = face(reader ? x.lang : null);
  const place = (key, text, v, size, o) => {
    const c = g.put(v, out), was = shown.get(key)?.side ?? -1;
    if (c > 1.32 && g.k > 0.9) return false;
    const wd = widthOf(text, size, o.font) + (o.space ?? 0) * text.length, h = size * 1.15;
    if (out[0] + wd / 2 < 0 || out[0] - wd / 2 > W || out[1] < -20 || out[1] > H + 20) return false;
    const a = out[0] - wd / 2 - 5;
    for (const side of o.dot ? [was, -was] : [0]) { // a town's word stands over its dot, or under it, and stays where it was if it can
      const dy = side * size * 0.75, b = out[1] + dy - h / 2 - (side > 0 ? size * 0.3 : 0), d = b + h + (o.dot ? size * 0.3 : 0);
      if (!boxes.free(a, b, a + wd + 10, d)) continue;
      boxes.add(a, b, a + wd + 10, d);
      want(key, text, [out[0], out[1] + dy], size, { ...o, side, w: wd, dim: c > 1.05 ? Math.max(0, 1 - (c - 1.05) / 0.27) : 1, dotX: out[0], dotY: out[1] });
      return true;
    }
    return false;
  };
  for (const c of lands) {
    if (!c.v) continue;
    const across = c.size * px, text = reader ? c.mine : c.own;
    if (across < 13 || across > 2600) continue;
    const size = Math.round(Math.max(12, Math.min(34, 8 + across * 0.085)));
    if (across * 2.1 < widthOf(text, size, face0) * 0.62) continue;
    place('c' + c.id, text, c.v, size, { font: face0, land: c, tone: across > 900 ? Math.max(0.15, 1 - (across - 900) / 1700) : 1 });
  }
  const least = 2.4e7 / px ** 1.55;
  const town = (p) => {
    const weight = p.pop * (p.rank === 2 ? 3 : 1);
    if (weight < least) return;
    const own = localsOf(p.names), text = reader ? p.name : own.length > 1 && px > 14 ? own.slice(0, 2).join(' · ') : own[0];
    place('p' + p.id, text, (p.v ??= vec(p.lat, p.lon)), Math.round(Math.min(20, 12.5 + Math.max(0, Math.log10(weight / least)) * 3.4)), { font: face0, dot: true, place: p, tone: 1 });
  };
  for (const p of cities) { if (p.pop * 3 < least) break; town(p); }
  if (px > 45) for (const p of towns) town(p);
}

// Words fly out from the place to where each language lives, and settle where there is room
function answerLabels() {
  const c = tween?.to ?? cam, a = answerLabels.g ??= new Globe();
  apply(c, a);
  const sig = [c.lat, c.lon, c.R, c.x, c.y, W, H].join();
  const mid = [0, 0]; g.put(vec(...chosen.at), mid);
  if (chosen.sig !== sig) {
    chosen.sig = sig;
    const boxes = new Boxes(), out = [0, 0], s = seat(true), small = narrow();
    a.put(vec(...chosen.at), out);
    const own = chosen.own, os = small ? 21 : 30, ow = widthOf(own, os, face(chosen.ownTag));
    boxes.add(out[0] - ow / 2 - 8, out[1] - os * 1.45, out[0] + ow / 2 + 8, out[1] + 9);
    const left = small ? 4 : document.dir === 'rtl' ? 8 : s.x - s.fit - 34, right = small ? W - 4 : document.dir === 'rtl' ? s.x + s.fit + 34 : W - 8, top = small ? 92 : 74, foot = small ? H * 0.58 - 4 : H - 66;
    for (const e of chosen.entries) {
      a.put(e.v, out);
      const size = small ? [16, 13, 12][e.tier] : [21, 16, 13][e.tier], wd = widthOf(e.text, size, e.font), h = size * 1.12;
      e.spot = null;
      const far = small ? 70 : e.tier ? 130 : 190;
      for (let r = 0, t = 0; r < far; t += r < 1 ? 1 : 0.55, r = 3.1 * t) { // a spiral out from the language's home
        const X = out[0] + Math.cos(t * 1.9) * r * 1.25, Y = out[1] + Math.sin(t * 1.9) * r * 0.85, L = X - wd / 2 - 4, T = Y - h / 2;
        if (L < left || L + wd + 8 > right || T < top || T + h > foot || !boxes.free(L, T, L + wd + 8, T + h)) continue;
        boxes.add(L, T, L + wd + 8, T + h); e.spot = [X, Y]; e.size = size; e.w = wd; break;
      }
    }
  }
  chosen.mid = mid;
  const age = performance.now() - chosen.born;
  for (const e of chosen.entries) if (e.spot && (calm.matches || age > e.wait)) want(e.key, e.text, e.spot, e.size, { font: e.font, w: e.w, entry: e, fromX: mid[0], fromY: mid[1], tone: 1, dim: 1 });
}

// ── Drawing
let last = 0, focus = null, hover = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(60, now - last); last = now;
  if (tween) {
    const t = tween.ms ? Math.min(1, (now - tween.start) / tween.ms) : 1, s = smooth(t), { from: a, to: b } = tween;
    for (const k of ['lat', 'lon', 'x', 'y', 'k', 'lens']) cam[k] = a[k] + (b[k] - a[k]) * s;
    cam.R = Math.exp(Math.log(a.R) + (Math.log(b.R) - Math.log(a.R)) * s);
    if (t === 1) { Object.assign(cam, b); tween = null; moved(); }
    dirty = true;
  } else if (glide && !held.size) {
    cam.lon += glide[0] * dt; cam.lat = Math.max(-88, Math.min(88, cam.lat + glide[1] * dt));
    const f = 0.94 ** (dt / 16); glide = [glide[0] * f, glide[1] * f];
    if (Math.hypot(...glide) * cam.R < 0.3) { glide = null; moved(); }
    dirty = true;
  } else if (spin && !chosen && !held.size && document.activeElement !== $('q')) { cam.lon -= dt * 0.0016; dirty = true; }
  if (!dirty) return;
  dirty = false;
  apply(cam);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = ink.page; ctx.fillRect(0, 0, W, H);
  const disc = g.disc, view = Math.min(Math.PI, Math.hypot(W, H) / g.R * (g.k < 1 ? 1.6 : 1));
  ctx.beginPath(); ctx.arc(g.x, g.y, disc, 0, 2 * Math.PI); ctx.fillStyle = ink.sea; ctx.fill();
  const px = g.R * RAD, land = (px > 90 && coasts[2]) || (px > 7.5 && !(tween && g.k < 1 && narrow()) && coasts[1]) || coasts[0];
  if (land) { ctx.save(); ctx.clip(); ctx.beginPath(); g.trace(ctx, land, view); ctx.fillStyle = ink.land; ctx.fill('evenodd'); ctx.strokeStyle = ink.coast; ctx.lineWidth = 0.7; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
  if (px > 90 && !coasts[2]) need(2); else if (px > 6 && !coasts[1]) need(1);

  for (const l of shown.values()) l.live = false;
  if (chosen) answerLabels(); else exploreLabels();

  // threads from the place to each of its names
  let moving = false;
  const step = calm.matches ? 1 : 1 - 0.86 ** (dt / 16), out = [0, 0];
  if (chosen) {
    ctx.lineWidth = 0.8;
    for (const l of shown.values()) if (l.entry && l.live) {
      ctx.globalAlpha = l.alpha * (focus === null ? 0.34 : l.entry.fam === focus ? 0.8 : 0.05);
      ctx.strokeStyle = hue(l.entry.colour); ctx.beginPath(); ctx.moveTo(...chosen.mid); ctx.lineTo(l.x, l.y); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  marks = [];
  for (const [key, l] of shown) {
    const goal = l.live ? 1 : 0;
    l.alpha += (goal - l.alpha) * (calm.matches ? 1 : 1 - 0.8 ** (dt / 16));
    if (Math.abs(goal - l.alpha) > 0.02) moving = true; else l.alpha = goal;
    if (!l.live && l.alpha < 0.03) { shown.delete(key); continue; }
    if (l.entry) { l.x += (l.tx - l.x) * step; l.y += (l.ty - l.y) * step; if (Math.hypot(l.tx - l.x, l.ty - l.y) > 0.4) moving = true; } else if (l.live) { l.x = l.tx; l.y = l.ty; } else if (l.place || l.land) { const v = l.place ? l.place.v : l.land.v; if (g.put(v, out) > 1.4 && g.k > 0.9) l.alpha *= 0.5; l.x = out[0]; l.y = out[1] + (l.dot ? l.size * 0.75 * l.side : 0); l.dotX = out[0]; l.dotY = out[1]; }
    let a = l.alpha * (l.tone ?? 1) * (l.dim ?? 1);
    if (l.entry && focus !== null && l.entry.fam !== focus) a *= 0.16;
    ctx.globalAlpha = a; ctx.font = `${l.size}px ${l.font}`;
    ctx.strokeStyle = ink.land; ctx.lineWidth = l.entry ? 4.5 : 3; ctx.strokeText(l.text, l.x, l.y);
    ctx.fillStyle = l.entry ? hue(l.entry.colour) : hover === key ? ink.fam[0] : ink.ink; ctx.fillText(l.text, l.x, l.y);
    if (l.dot) { ctx.beginPath(); ctx.arc(l.dotX, l.dotY, l.size > 16 ? 2.4 : 1.8, 0, 7); ctx.fill(); }
    if (l.live) marks.push({ key, l, x: l.x - l.w / 2 - 5, y: l.y - l.size * (l.side > 0 ? 1.2 : 0.7), w: l.w + 10, h: l.size * (l.dot ? 1.9 : 1.4) });
  }
  ctx.globalAlpha = 1;
  if (chosen) {
    const [mx, my] = chosen.mid, size = narrow() ? 21 : 30;
    ctx.fillStyle = ink.ink; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    ctx.font = `${size}px ${face(chosen.ownTag)}`; ctx.strokeStyle = ink.land; ctx.lineWidth = 6; ctx.strokeText(chosen.own, mx, my - size * 0.8); ctx.fillText(chosen.own, mx, my - size * 0.8);
    if (performance.now() - chosen.born < 2600) moving = true;
  }
  if (moving) dirty = true;
}
const asked = {};
function need(i) { if (!asked[i]) asked[i] = json(`map/land-${[110, 50, 10][i]}.json`).then((d) => { coasts[i] = Globe.unpack(d); dirty = true; }, () => { asked[i] = null; }); }

/** The view has come to rest: at close range, fetch the towns in it. */
let settle;
function moved() {
  clearTimeout(settle);
  if (chosen || g.R * RAD < 45) return;
  settle = setTimeout(async () => {
    const km = Math.min(700, Math.hypot(W, H) / 2 / cam.R * 6371 * 1.15), at = [cam.lat, ((cam.lon + 540) % 360) - 180];
    if (townsAt && townsAt.km >= km && townsAt.km < km * 4 && distance(...townsAt.at, ...at) < townsAt.km - km * 0.8) return;
    const here = { at, km: km * 1.4 }; townsAt = here;
    const list = (await x.around(...at, here.km)).map((f) => f.place).sort((a, b) => b.pop - a.pop);
    const core = new Set(cities.map((c) => c.id));
    if (townsAt === here) { towns = list.filter((p) => !core.has(p.id)); dirty = true; }
  }, 140);
}

// ── Choosing a place
const ORDER = 'en zh-Hans hi es ar fr bn pt ru ur id de ja sw te tr ta vi ko it th gu fa pl my uk ha yo ro nl am ne si km az zu hu el cs sv he fi da ka hy mn'.split(' ');
async function choose(p, { push = true } = {}) {
  stopSpin(); glide = null;
  const isLand = !!p.iso, all = isLand ? { local: p.local, families: p.families } : await x.allNames(p);
  const at = isLand ? spots[p.iso] ?? [p.lat ?? 0, p.lon ?? 0] : [p.lat, p.lon];
  const local = all.local.length ? all.local : [[p.names?.[0] ?? p.name, null]], mine = new Set(local.map((l) => l[1]));
  // the family of the name used there is written in ink, like the name itself; only different names get a colour
  const home0 = all.families.findIndex((f) => f.some(([n]) => n === local[0][0]));
  const colours = all.families.map((_, i) => (i === home0 ? -1 : i - (home0 >= 0 && i > home0 ? 1 : 0)));
  const entries = [];
  all.families.forEach((f, fam) => { for (const [text, langs] of f) for (const tag of langs) (homes[tag] ?? []).forEach((h, i) => {
    if (i === 0 && mine.has(tag)) return; // that one is written at the middle
    const rank = ORDER.indexOf(tag);
    entries.push({ key: `n${p.id}${tag}${i}`, text, tag, tags: [tag], fam, colour: colours[fam], v: vec(...h), font: face(tag), tier: i ? 1 : rank < 0 ? 2 : rank < 14 ? 0 : 1, rank: (rank < 0 ? 60 : rank) + i * 25 });
  }); });
  entries.sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1));
  // neighbours who write it alike share one word on the map
  for (let i = 0; i < entries.length; i++) for (let j = entries.length - 1; j > i; j--) {
    const a = entries[i], b = entries[j];
    if (a.text === b.text && a.v[0] * b.v[0] + a.v[1] * b.v[1] + a.v[2] * b.v[2] > 0.9) { if (!a.tags.includes(b.tag)) a.tags.push(b.tag); entries.splice(j, 1); }
  }
  const from = vec(...at);
  for (const e of entries) e.wait = calm.matches ? 0 : 650 + Math.acos(Math.max(-1, Math.min(1, from[0] * e.v[0] + from[1] * e.v[1] + from[2] * e.v[2]))) * 430;
  chosen = { p, at, own: local[0][0], ownTag: local[0][1], local, families: all.families, colours, entries, born: performance.now() };
  focus = null; zoom = 1; tip();
  document.body.classList.add('chosen');
  card();
  fly({ lat: at[0], lon: at[1], ...home() }, 1700);
  if (push) history.pushState(null, '', '#' + p.id);
  document.title = `${chosen.own} · Exonym`;
}
function release({ push = true } = {}) {
  if (!chosen) return;
  chosen = null; focus = null; zoom = 1; tip();
  document.body.classList.remove('chosen'); $('card').hidden = true;
  fly({ ...home(), lat: Math.max(-60, Math.min(60, cam.lat)) }, 1200);
  if (push) history.pushState(null, '', location.pathname + location.search);
  document.title = 'Exonym'; canvas.focus({ preventScroll: true });
}

function card() {
  focus = null; tip();
  const { local, families } = chosen, n = new Intl.NumberFormat(x.lang);
  const langs = new Set(families.flat().flatMap((e) => e[1])), spellings = families.reduce((s, f) => s + f.length, 0);
  $('there').replaceChildren(el('h2', { textContent: w.there }), ...local.map(([name, tag]) => el('p', { className: 'own' }, el('b', { textContent: name, lang: tag ?? '', dir: 'auto' }), el('small', { textContent: tag ? langName(tag) : '' }))));
  const stat = (k, v) => el('div', {}, el('dt', { textContent: k }), el('dd', { textContent: n.format(v) }));
  // a family is headed by the name used there, or the reader's own, or its most spoken
  const reader = matchLang(x.lang, x.languages), first = (e) => (e[0] === chosen.own ? 2 : e[1].includes(reader) ? 1 : 0);
  $('elsewhere').replaceChildren(
    el('dl', { className: 'count' }, stat(w.languages, langs.size), stat(w.names, families.length), stat(w.spellings, spellings)),
    el('h2', { textContent: w.elsewhere }),
    ...families.map((f, i) => {
      const forms = [...f].sort((a, b) => first(b) - first(a) || weight(b[1]) - weight(a[1])), b = el('button', { type: 'button', className: 'family' });
      b.style.setProperty('--c', hueVar(chosen.colours[i])); b.dataset.fam = i; b.ariaExpanded = 'false';
      const word = ([name, t]) => el('span', { textContent: name, lang: t[0], dir: 'auto' });
      const also = el('span', { className: 'also' }); forms.slice(1, 9).forEach((e, k) => also.append(k ? '  ' : '', word(e))); if (forms.length > 9) also.append(` +${n.format(forms.length - 9)}`);
      const lead = word(forms[0]); lead.className = 'lead';
      b.append(lead, also, el('ul', {}, ...forms.map((e) => el('li', {}, word(e), el('small', { textContent: new Intl.ListFormat(x.lang, { type: 'unit' }).format(e[1].map(langName)) })))));
      b.onclick = () => { const o = b.classList.toggle('open'); b.ariaExpanded = o; focus = o ? i : null; dirty = true; };
      b.onpointerenter = () => { if (!document.querySelector('.family.open')) { focus = i; dirty = true; } };
      b.onpointerleave = () => { if (!document.querySelector('.family.open')) { focus = null; dirty = true; } };
      return b;
    }));
  $('about').replaceChildren(w.about + ' ', el('a', { href: 'https://github.com/localmeridian/exonym', textContent: 'GitHub' }));
  $('card').hidden = false; $('card').scrollTop = 0;
}
const weight = (tags) => Math.max(...tags.map((t) => { const i = ORDER.indexOf(t); return i < 0 ? 0 : 100 - i; })) + tags.length / 100;

// ── Hands on the globe
const held = new Map(); let glide = null, trail = [], start = null, pinch = 0;
const stopSpin = () => { spin = false; };
const markAt = (X, Y, slack = 0) => { let best = null; for (const m of marks) if (X >= m.x - slack && X <= m.x + m.w + slack && Y >= m.y - slack && Y <= m.y + m.h + slack && (!best || m.l.size < best.l.size)) best = m; return best; };
const point = (e) => [e.clientX, e.clientY];
function zoomBy(f, X = cam.x, Y = cam.y) {
  const s = seat(!!chosen), max = chosen ? 9 : 2600 / (s.fit * RAD), was = zoom;
  zoom = Math.max(chosen ? 1 : 0.8, Math.min(max, zoom * f));
  if (zoom === was) return;
  tween = null; const before = g.under(X, Y);
  cam.R = home().R; apply(cam);
  if (before) { // keep what is under the fingers under them
    const after = g.under(X, Y);
    if (after) { cam.lat = Math.max(-88, Math.min(88, cam.lat + before[0] - after[0])); cam.lon += ((before[1] - after[1] + 540) % 360) - 180; }
  }
  dirty = true; moved();
}
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, point(e)); stopSpin(); glide = null; if (held.size === 1) { start = [...point(e), performance.now()]; trail = []; } pinch = 0; canvas.classList.add('pressed'); $('q').blur(); });
canvas.addEventListener('pointermove', (e) => {
  const p = held.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') look(e); return; }
  const q = point(e); held.set(e.pointerId, q);
  if (held.size === 2) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoomBy(d / pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pinch = d; start = null; return; }
  if (start && Math.hypot(q[0] - start[0], q[1] - start[1]) < 5) return;
  tween = null; tip();
  const f = 1 / cam.R / RAD, dx = -(q[0] - p[0]) * f / Math.max(0.25, Math.cos(cam.lat * RAD)), dy = (q[1] - p[1]) * f;
  cam.lon += dx; cam.lat = Math.max(-88, Math.min(88, cam.lat + dy));
  trail.push([performance.now(), dx, dy]); if (trail.length > 6) trail.shift();
  dirty = true;
});
const lift = (e) => {
  const was = start; held.delete(e.pointerId); pinch = 0;
  if (held.size) return;
  canvas.classList.remove('pressed');
  const now = performance.now(), recent = trail.filter((t) => now - t[0] < 90);
  if (recent.length > 1 && !calm.matches) { const span = Math.max(16, now - recent[0][0]); glide = [recent.reduce((s, t) => s + t[1], 0) / span, recent.reduce((s, t) => s + t[2], 0) / span]; }
  if (e.type === 'pointerup' && was && Math.hypot(e.clientX - was[0], e.clientY - was[1]) < 5) tap(e); else moved();
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); stopSpin(); glide = null; zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016) * (e.deltaMode ? 18 : 1)), e.clientX, e.clientY); }, { passive: false });
canvas.addEventListener('dblclick', (e) => { if (!markAt(...point(e))) zoomBy(2, ...point(e)); });
canvas.addEventListener('pointerleave', () => { hover = null; tip(); dirty = true; });

async function tap(e) {
  const m = markAt(...point(e), e.pointerType === 'touch' ? 10 : 2);
  if (chosen) {
    if (m?.l.entry) { const b = document.querySelector(`.family[data-fam="${m.l.entry.fam}"]`); focus = m.l.entry.fam; tip(m); if (!narrow()) b?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else { focus = null; tip(); const at = g.under(...point(e)); if (!at) release(); }
    dirty = true; return;
  }
  if (m) return choose(m.l.land ?? m.l.place);
  const at = g.under(...point(e));
  if (!at) return;
  const near = await x.at(...at, { nearKm: Math.min(250, 34 / cam.R * 6371) }); // somewhere without a word on it: the place nearest the finger
  if (near) choose(near.place);
}
function look(e) {
  const m = markAt(...point(e)), key = m?.key ?? null;
  canvas.classList.toggle('over', !!m);
  if (key === hover) return;
  hover = key; dirty = true;
  if (chosen) { if (!document.querySelector('.family.open')) focus = m?.l.entry?.fam ?? null; tip(m); }
}
function tip(m) { const t = $('tip'); t.hidden = !m?.l.entry; if (!t.hidden) { t.textContent = new Intl.ListFormat(x.lang, { type: 'unit' }).format(m.l.entry.tags.slice(0, 6).map(langName)) + (m.l.entry.tags.length > 6 ? ' +' + (m.l.entry.tags.length - 6) : ''); const half = t.offsetWidth / 2 + 6; t.style.left = Math.max(half, Math.min(W - half, m.l.x)) + 'px'; t.style.top = m.l.y + 'px'; } }
canvas.addEventListener('keydown', (e) => {
  const d = 60 / cam.R / RAD, k = { ArrowLeft: [0, -d], ArrowRight: [0, d], ArrowUp: [d, 0], ArrowDown: [-d, 0] }[e.key];
  if (k) { e.preventDefault(); stopSpin(); fly({ lat: Math.max(-88, Math.min(88, cam.lat + k[0])), lon: cam.lon + k[1] }, 220); } else if (e.key === '+' || e.key === '=') zoomBy(1.4); else if (e.key === '-') zoomBy(1 / 1.4);
  else if (e.key === 'Enter' && !chosen) { let best = null, d0 = 1e9; for (const m of marks) { const d = Math.hypot(m.l.x - cam.x, m.l.y - cam.y); if (d < d0) { d0 = d; best = m; } } if (best) choose(best.l.land ?? best.l.place); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && chosen && !$('hits').childElementCount) release(); if (e.key === '/' && document.activeElement !== $('q')) { e.preventDefault(); $('q').focus(); } });

// ── Search
let hits = [], at = -1, ask = 0;
const q = $('q'), list = $('hits');
function showHits(found, done) {
  hits = found; at = found.length ? 0 : -1;
  list.replaceChildren(...found.map((p, i) => {
    const [name, where] = p.iso ? [p.mine, p.own === p.mine ? '' : p.own] : [p.name, p.full === p.name ? '' : [p.region !== p.name && p.region, p.country].filter(Boolean).join(' · ')];
    const li = el('li', { id: 'hit' + i, role: 'option', ariaSelected: String(i === at) }, el('span', { textContent: name, dir: 'auto' }), ...(where ? [el('small', { textContent: where, dir: 'auto' })] : []));
    li.onpointerdown = (e) => { e.preventDefault(); take(i); };
    return li;
  }));
  if (!found.length && done) list.append(el('li', { className: 'none', textContent: w.none }));
  q.setAttribute('aria-expanded', String(!!found.length)); q.setAttribute('aria-activedescendant', at < 0 ? '' : 'hit' + at);
}
const clearHits = () => { ask++; hits = []; list.replaceChildren(); q.setAttribute('aria-expanded', 'false'); };
function take(i) { const p = hits[i]; if (!p) return; clearHits(); q.value = ''; q.blur(); choose(p); }
q.addEventListener('input', async () => {
  const mine = ++ask, text = q.value.trim(), key = fold(text);
  if (!key) return clearHits();
  const countries = key.length < 2 && scriptOf(text) === 'Latn' ? [] : lands.filter((c) => c.keys.some((k) => k.startsWith(key))).sort((a, b) => b.keys.includes(key) - a.keys.includes(key) || b.pop - a.pop).slice(0, 3);
  const both = (places) => { const exact = countries.filter((c) => c.keys.includes(key)); return [...exact, ...places.slice(0, 8 - countries.length), ...countries.filter((c) => !exact.includes(c))]; };
  const found = await x.search(text, { onEarly: (p) => { if (mine === ask) showHits(both(p)); } });
  if (mine === ask) showHits(both(found), true);
});
q.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (hits.length || list.childElementCount) { e.stopPropagation(); clearHits(); } else q.blur(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (!hits.length) return; e.preventDefault();
    list.children[at]?.setAttribute('aria-selected', 'false'); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
    list.children[at].setAttribute('aria-selected', 'true'); list.children[at].scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', 'hit' + at);
  }
});
q.addEventListener('blur', () => setTimeout(clearHits, 120));
$('find').addEventListener('submit', (e) => { e.preventDefault(); take(Math.max(0, at)); });

// ── The other controls
$('back').onclick = () => release();
$('whose').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; whose = b.dataset.whose; for (const o of $('whose').children) o.setAttribute('aria-pressed', String(o === b)); dirty = true; };
$('here').onclick = () => navigator.geolocation?.getCurrentPosition(async ({ coords }) => { const p = await x.at(coords.latitude, coords.longitude, { nearKm: 200 }); if (p) choose(p.place); }, () => { $('here').disabled = true; }, { maximumAge: 6e5, timeout: 12000 });
if (!navigator.geolocation) $('here').hidden = true;

async function speak(tag) {
  await x.use(tag);
  const mine = matchLang(tag, Object.keys(WORDS)) ?? 'en';
  w = WORDS[mine];
  const names = (() => { try { return new Intl.DisplayNames([tag], { type: 'language', fallback: 'none' }); } catch { return { of: () => {} }; } })();
  spoken ??= await json('map/spoken.json');
  langName = (t) => (tag === mine ? null : names.of(t)) ?? spoken[mine][spoken.tags.indexOf(t)] ?? t;
  document.documentElement.lang = mine; document.dir = ['Arab', 'Hebr', 'Thaa'].includes(scriptsFor(mine)[0]) ? 'rtl' : 'ltr';
  $('ask').textContent = w.ask; q.placeholder = w.find; q.setAttribute('aria-label', w.find); canvas.setAttribute('aria-label', 'Exonym');
  $('whose').children[0].textContent = w.local; $('whose').children[1].textContent = w.reader; $('here').textContent = w.here; $('reading').firstElementChild.textContent = w.reading; $('lang').setAttribute('aria-label', w.reading); $('back').textContent = w.back;
  cities = (await x.cities()).sort((a, b) => b.pop * (b.rank === 2 ? 3 : 1) - a.pop * (a.rank === 2 ? 3 : 1)); towns = []; townsAt = null;
  if (lands.length) plainLands();
  if (chosen) { card(); fly(home(), 300); }
  dirty = true; moved();
}
function languageList() {
  const sort = new Intl.Collator(x.lang);
  $('lang').replaceChildren(...x.languages.map((t) => [t, spoken.own[spoken.tags.indexOf(t)] ?? langName(t)]).sort((a, b) => sort.compare(a[1], b[1])).map(([t, n]) => el('option', { value: t, textContent: n[0].toLocaleUpperCase(t) + n.slice(1), lang: t })));
  $('lang').value = matchLang(x.lang, x.languages) ?? 'en';
}
$('lang').onchange = async (e) => { const t = e.target.value; try { localStorage.setItem('exonym.lang', t); } catch { /* private window */ } const u = new URL(location); u.searchParams.delete('lang'); history.replaceState(null, '', u); await speak(t); };

async function follow() { // the address names a place
  const id = +location.hash.slice(1);
  if (!id) return release({ push: false });
  const land = lands.find((c) => c.id === id), p = land ?? await x.byId(id);
  if (p) choose(p, { push: false });
}
addEventListener('popstate', follow);
addEventListener('resize', resize);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readInk(); dirty = true; });

// ── Begin: over the reader's own part of the world, guessed from their clock
readInk(); resize();
cam.lon = -new Date().getTimezoneOffset() / 4; cam.lat = 22;
need(0);
const ready = Promise.all([json('map/lands.json').then((d) => { spots = d; }), json('map/languages.json').then((d) => { homes = d; }), x.lands().then((l) => { lands = l; }), speak(params.get('lang') ?? remembered ?? navigator.languages[0] ?? 'en')]);
requestAnimationFrame(frame);
await ready;
for (const c of lands) {
  const s = spots[c.iso]; c.own = c.local.slice(0, 2).map((l) => l[0]).join(' · ') || c.families[0]?.[0][0]; if (s) { c.v = vec(s[0], s[1]); c.size = s[2]; }
  c.keys = [...new Set(c.families.flat().flatMap((e) => keysOf(e[0])))];
}
lands = lands.filter((c) => c.v).sort((a, b) => b.size - a.size);
plainLands(); languageList(); dirty = true;
document.fonts?.addEventListener('loadingdone', () => { widths.clear(); if (chosen) chosen.sig = null; dirty = true; }); // measure again in the real typeface
if (location.hash) follow();
Object.assign(window, { exonym: x }); // for the curious, in the console
