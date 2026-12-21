import { open, distance, fold, keysOf, matchLang, scriptOf, scriptsFor } from './lib/exonym.js';
import { Globe, STEEPEST, between, painter, vec } from './globe.js';
import { WORDS } from './words.js';

const $ = (id) => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('globe'), ctx = canvas.getContext('2d');
let paint = null; try { paint = painter($('ball')); } catch (e) { console.warn(e); }
const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The data was replaced while this page was open: start again with the new
addEventListener('unhandledrejection', (e) => { if (e.reason?.code === 'stale') location.reload(); });

// ── Who is reading
const params = new URLSearchParams(location.search);
const remembered = (() => { try { return localStorage.getItem('exonym.lang'); } catch { return null; } })();
const wants = [params.get('lang'), remembered, ...navigator.languages].filter(Boolean);
const x = await open({ base: 'data/', lang: wants });
let w, spoken, langName;

const FACE = { ja: '"Hiragino Mincho ProN","Yu Mincho","Noto Serif CJK JP","Noto Serif JP"', 'zh-Hans': '"Songti SC","Noto Serif CJK SC",SimSun', 'zh-Hant': '"Songti TC","Noto Serif CJK TC",PMingLiU', ko: 'AppleMyungjo,"Nanum Myeongjo","Noto Serif CJK KR",Batang' };
FACE.yue = FACE['zh-Hant']; FACE.bo = FACE.dz = 'Kailasa,Kokonor,"Noto Serif Tibetan","Microsoft Himalaya"';
const face = (tag) => `${tag === 'bo' || tag === 'dz' ? '' : 'Gentium,'}${FACE[tag] ? FACE[tag] + ',' : ''}"Hiragino Mincho ProN","Songti SC","Noto Serif","Noto Naskh Arabic","Geeza Pro",serif`;

// ── The look, from the stylesheet
let ink = {};
function readInk() {
  const s = getComputedStyle(document.documentElement), v = (n) => s.getPropertyValue('--' + n).trim(), rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  ink = { ink: v('ink'), land: v('landname'), line: v('line'), glaze: v('glaze'), wash: v('wash'), page: v('page'), hot: v('g0'), fam: [0, 1, 2, 3, 4].map((i) => v('g' + i)) };
  ink.gl = Object.fromEntries(['page', 'glaze', 'wash', 'pool', 'line'].map((k) => [k, rgb(v(k))]));
}
const hue = (c) => (c < 0 ? ink.ink : ink.fam[Math.min(c, 4)]);

// ── The camera
const g = new Globe();
let W = 0, H = 0, dpr = 1, dirty = true, tween = null, spin = !calm.matches, zoom = 1;
let chosen = null; // { p, own, ownTag, local, families, colours, entries, at }
const narrow = () => W <= 760;
/** Where the ball sits and how big it is. It is the same whether or not a place is chosen: nothing jumps. */
function seat() {
  if (narrow()) return { x: W / 2, y: 56 + Math.min(W / 2 - 14, H * 0.27), fit: Math.min(W / 2 - 14, H * 0.27) };
  const side = Math.min(440, W * 0.36);
  return { x: document.dir === 'rtl' ? (W - side) / 2 : side + (W - side) / 2, y: H / 2, fit: Math.min((W - side) / 2 - 28, H / 2 - 30) };
}
const reach = () => Math.hypot(Math.max(g.x, W - g.x), Math.max(g.y, H - g.y)) / g.R; // how far the screen shows, in radii
function fly(to, ms) {
  const lon = g.lon + ((((to.lon ?? g.lon) - g.lon) % 360) + 540) % 360 - 180, lat = clamp(to.lat ?? g.lat, -STEEPEST, STEEPEST), R = seat().fit * (to.zoom ?? zoom);
  const far = between(vec(g.lat, g.lon), vec(lat, lon));
  tween = { from: { lat: g.lat, lon: g.lon, R: g.R }, to: { lat, lon, R }, start: performance.now(), ms: calm.matches ? 0 : ms ?? 700 + far * 520 };
  zoom = to.zoom ?? zoom; dirty = true;
}
function resize() {
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  for (const c of [canvas, $('ball')]) { c.width = W * dpr; c.height = H * dpr; }
  const s = seat(); g.x = s.x; g.y = s.y; g.R = s.fit * zoom; g.aim(); tween = null; plans.clear(); dirty = true;
}

// ── What is written on the ball
let coasts = [], spots = {}, homes = {}, lands = [], cities = [], towns = [], townsAt = null, edition = 0;
const plans = new Map(); // which names are written, for each nearness
const localsOf = (names) => (names.length > 1 && scriptOf(names[0]) !== 'Latn' ? names.slice(0, -1) : names);
const landName = (c, tag) => { for (const f of c.families) for (const [n, t] of f) if (t.includes(tag)) return n; return null; };
const plainLands = () => { // a land's name for this reader, as their browser has it
  const d = new Intl.DisplayNames([x.lang, 'en'], { type: 'region' });
  for (const c of lands) c.mine = landName(c, matchLang(x.lang, x.languages) ?? 'en') ?? d.of(c.cc);
};
const widths = new Map();
function widthOf(text, size, font) { const k = size + font + text; let v = widths.get(k); if (v === undefined) { ctx.font = `${size}px ${font}`; if (widths.size > 20000) widths.clear(); widths.set(k, (v = ctx.measureText(text).width)); } return v; }

/**
 * Which of these names to write at this nearness, the most important first, each with clear space about it. It is
 * decided on the ground, not on the screen, so turning the ball changes nothing: names come and go only as you come closer.
 */
function plan(names, R, air) {
  const out = [], deg = 1 / (R * RAD);
  const clear = (n, lat, lon, hw, top, foot) => {
    const cos = Math.cos(lat * RAD);
    for (const o of out) {
      const y = (o.lat - lat) / deg; // how far north of it the other lies, in pixels
      if (y + o.top + air[1] < -foot || y - o.foot - air[1] > top) continue;
      let d = Math.abs(lon - o.lon) % 360; if (d > 180) d = 360 - d;
      if (d / deg * Math.max(0.2, (cos + Math.cos(o.lat * RAD)) / 2) < hw + o.hw + air[0]) return false;
    }
    return true;
  };
  for (const n of names) {
    const hw = n.w / 2, top = n.size * (n.dot ? 1.4 : 0.55), foot = n.dot ? 5 : n.size * 0.55;
    // a language has no one spot where it lives, so its word may move a little to find room
    for (const [a, b] of n.entry ? NUDGES : NUDGES.slice(0, 1)) {
      const lat = n.lat + b * n.size * deg, lon = n.lon + a * n.size * deg / Math.max(0.3, Math.cos(n.lat * RAD));
      if (Math.abs(lat) > 82 || !clear(n, lat, lon, hw, top, foot)) continue;
      out.push(Object.assign(n, { hw, top, foot }, a || b ? { lat, lon, v: vec(lat, lon) } : null)); break;
    }
  }
  return out;
}
const NUDGES = [[0, 0], [0, -0.9], [0, 0.9], [1.4, 0], [-1.4, 0], [1.4, -0.9], [-1.4, -0.9], [1.4, 0.9], [-1.4, 0.9], [0, -1.8], [0, 1.8], [2.8, 0], [-2.8, 0], [2.4, -1.6], [-2.4, -1.6], [2.4, 1.6], [-2.4, 1.6]];
const STEP = Math.log(1.18);
function planned(kind) {
  const level = Math.round(Math.log(g.R) / STEP), key = `${kind} ${level} ${edition}`;
  let p = plans.get(key);
  if (!p) { if (plans.size > 60) plans.clear(); const R = Math.exp(level * STEP); plans.set(key, (p = kind === 'names' ? worldNames(R) : answers(R))); }
  return p;
}
function worldNames(R) {
  const px = R * RAD, font = face(null), out = [], small = narrow(), near = step(1.3, 4, R / seat().fit);
  for (const c of lands) {
    const across = c.size * px; if (across > 2400) continue;
    const size = Math.round(clamp(9 + across * 0.075, small ? 14 : 15, small ? 24 : 32)), both = c.own2 && across > 2.2 * widthOf(c.own2, size, font), text = both ? c.own2 : c.own1, w = widthOf(text, size, font);
    if (across < w * (0.72 - 0.3 * near)) continue;
    out.push({ key: 'c' + c.id, text, v: c.v, lat: c.lat, lon: c.lon, size, w, font, land: c, colour: ink.land, tone: 1 - 0.75 * step(700, 2000, across), weight: c.size * 4 });
  }
  if (px > 9.5) {
    const least = 5e7 / px ** 1.6, town = (p) => {
      const weight = p.pop * (p.rank === 2 ? 3 : 1); if (weight < least) return;
      const own = localsOf(p.names), text = own.length > 1 && px > 40 ? own.slice(0, 2).join(' · ') : own[0], size = Math.round(clamp(14.5 + Math.log10(weight / least) * 3, 14, 21));
      out.push({ key: 'p' + p.id, text, v: (p.v ??= vec(p.lat, p.lon)), lat: p.lat, lon: p.lon, size, w: widthOf(text, size, font), font, place: p, dot: true, colour: ink.ink, tone: 1, weight: Math.log10(weight) * 10 });
    };
    for (const p of cities) { if (p.pop * 3 < least) break; town(p); }
    if (px > 45) for (const p of towns) town(p);
    out.sort((a, b) => b.weight - a.weight);
  }
  return plan(out, R, small ? [14, 10] : [34 - 18 * near, 22 - 12 * near]);
}
function answers(R) {
  const small = narrow(), near = step(1, 4, R / seat().fit), [lat, lon] = chosen.at;
  // the place itself is a dot: its own name is written large beside the ball
  const own = { key: 'own', text: '', v: vec(lat, lon), lat, lon, size: 14, w: 14, font: 'serif', colour: ink.hot, tone: 1, main: true };
  // from far off, only the most spoken languages and the names that differ: the rest come as you come closer
  const rest = chosen.entries.filter((e) => near > 0.15 || (e.text !== chosen.own && (e.tier === 0 || e.colour >= 0 || e.rank < 0))).map((e) => { const s = (small ? [17, 15, 14] : [21, 18, 16])[e.tier]; return { key: e.key, text: e.text, v: e.v, lat: e.lat, lon: e.lon, size: s, w: widthOf(e.text, s, e.font), font: e.font, entry: e, colour: hue(e.colour), tone: e.text === chosen.own ? 0.6 : 1 }; });
  return plan([own, ...rest], R, small ? [12, 8] : [24 - 12 * near, 15 - 8 * near]);
}

// ── Drawing
const shown = new Map(); // key → a name on the ball, coming or going
let marks = [], last = 0, focus = null, hover = null;
let wave = { from: [0, 0, 1], start: -1e9, on: false }; // the ring that runs out from a place as it is chosen, or let go
const LAPSE = 3000;
const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(60, now - last); last = now;
  if (tween) {
    const t = tween.ms ? clamp((now - tween.start) / tween.ms, 0, 1) : 1, s = smooth(t), { from: a, to: b } = tween;
    g.lat = a.lat + (b.lat - a.lat) * s; g.lon = a.lon + (b.lon - a.lon) * s; g.R = Math.exp(Math.log(a.R) + Math.log(b.R / a.R) * s);
    if (t === 1) { tween = null; moved(); }
    dirty = true;
  } else if (glide && !held.size) {
    g.lon += glide[0] * dt; g.lat = clamp(g.lat + glide[1] * dt, -STEEPEST, STEEPEST);
    const f = 0.955 ** (dt / 16); glide = [glide[0] * f, glide[1] * f];
    if (Math.hypot(...glide) * RAD * g.R < 0.006) { glide = null; moved(); }
    dirty = true;
  } else if (spin && !chosen && !held.size && document.activeElement !== $('q')) { g.lon -= dt * 0.0022; dirty = true; }
  if (!dirty) return;
  dirty = false; g.aim();

  const gone = clamp((now - wave.start) / LAPSE, 0, 1), front = calm.matches ? 4 : Math.PI * 1.04 * (1 - (1 - gone) ** 1.7), rings = calm.matches || gone >= 1 ? 0 : 1 - gone ** 2;
  let moving = gone < 1 && !calm.matches;
  const close = paint?.ready ? step(1900, 3000, g.R * Math.min(dpr, 1.5)) : 1, view = Math.min(1, reach()), far = view < 1 ? Math.asin(view) : Math.PI / 2;
  if (paint?.ready && close < 1) paint.draw(g, dpr, ink.gl, { from: wave.from, wave: front, waves: rings });
  $('ball').style.visibility = paint?.ready && close < 1 ? '' : 'hidden';

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const px = g.R * RAD, land = (px > 90 && coasts[2]) || coasts[1] || coasts[0];
  if (land) {
    if (close > 0) { // close by, the land is drawn in pen and flat wash
      ctx.save(); ctx.beginPath(); ctx.arc(g.x, g.y, g.R, 0, 7); ctx.clip(); ctx.globalAlpha = close; ctx.fillStyle = ink.glaze; ctx.fillRect(0, 0, W, H);
      ctx.beginPath(); g.ground(ctx, land, far); ctx.fillStyle = ink.wash; ctx.fill('evenodd'); ctx.restore();
    }
    const pen = paint?.ready ? step(1.15, 1.7, g.R / seat().fit) : 1; // from far off the painter's own line is as fine
    if (pen > 0) { ctx.beginPath(); g.coast(ctx, land, far); ctx.strokeStyle = ink.line; ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.globalAlpha = (0.42 + 0.3 * close) * pen; ctx.stroke(); ctx.globalAlpha = 1; }
  }
  if (px > 90 && !coasts[2]) need(2);

  // A ring passes over the world, and each name it reaches turns into the other
  for (const l of shown.values()) l.live = false;
  const wakeOne = (n) => { const l = shown.get(n.key); if (l) Object.assign(l, n, { live: true }); else shown.set(n.key, Object.assign({ alpha: 0 }, n, { live: true })); };
  const wake = (list, inside) => { for (const n of list) { const d = between(n.v, wave.from); if (inside ? d <= front : d > front) wakeOne(n); } };
  if (chosen) { wake(planned('answers'), true); if (front < Math.PI) wake(planned('names'), false); } else { if (wave.on) wake(planned('names'), true); else for (const n of planned('names')) wakeOne(n); if (wave.on && front < Math.PI && wave.plan) wake(wave.plan, false); }

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; marks = [];
  const out = [0, 0], m = g.m, ease = calm.matches ? 1 : 1 - 0.84 ** (dt / 16);
  for (const [key, l] of shown) {
    const goal = l.live ? 1 : 0; l.alpha += (goal - l.alpha) * ease;
    if (Math.abs(goal - l.alpha) > 0.015) moving = true; else l.alpha = goal;
    if (!l.live && l.alpha < 0.02) { shown.delete(key); continue; }
    const z = g.put(l.v, out); if (z < 0.1) continue;
    const X = out[0], Y = out[1]; if (X < -300 || X > W + 300 || Y < -80 || Y > H + 80) continue;
    const c = Math.cos(l.lon * RAD), s = Math.sin(l.lon * RAD), q = Math.sin(l.lat * RAD), k = Math.cos(l.lat * RAD);
    // the ground's own east and north, as we see them: the words lie on the ball
    const ex = -m[0] * s + m[1] * c, ey = m[3] * s - m[4] * c, sx = m[0] * q * c + m[1] * q * s, sy = -(m[3] * q * c + m[4] * q * s) + m[5] * k;
    const lift = l.dot ? -l.size * 0.82 : 0, faded = l.entry && focus !== null && l.entry.fam !== focus ? 0.14 : 1, hot = hover === key && !l.main;
    ctx.setTransform(dpr * ex, dpr * ey, dpr * sx, dpr * sy, dpr * X, dpr * Y);
    ctx.globalAlpha = l.alpha * l.tone * faded * step(0.24, 0.6, z); ctx.fillStyle = hot && !l.entry ? ink.hot : l.colour; ctx.font = `${l.size}px ${l.font}`;
    if (l.text) ctx.fillText(l.text, 0, lift);
    if (l.dot) { ctx.beginPath(); ctx.arc(0, 0, 1.9, 0, 7); ctx.fill(); }
    if (l.main) { ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill(); ctx.strokeStyle = l.colour; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.stroke(); }
    if (l.live && z > 0.2) marks.push({ key, l, X, Y, ex, ey, sx, sy, lift });
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  document.body.classList.toggle('near', g.R > seat().fit * 1.12);
  if (moving) dirty = true;
}
const asked = {};
function need(i) { return (asked[i] ??= json(`map/land-${[110, 50, 10][i]}.json`).then((d) => { coasts[i] = Globe.unpack(d); dirty = true; return coasts[i]; }, () => { asked[i] = null; })); }

/** The view has come to rest: at close range, fetch the towns in it. */
let settle;
function moved() {
  clearTimeout(settle);
  if (chosen || g.R * RAD < 45) return;
  settle = setTimeout(async () => {
    const km = Math.min(700, Math.hypot(W, H) / 2 / g.R * 6371 * 1.15), at = [g.lat, ((g.lon % 360) + 540) % 360 - 180];
    if (townsAt && townsAt.km >= km && townsAt.km < km * 4 && distance(...townsAt.at, ...at) < townsAt.km - km * 0.8) return;
    const here = { at, km: km * 1.4 }; townsAt = here;
    const list = (await x.around(...at, here.km)).map((f) => f.place).sort((a, b) => b.pop - a.pop), core = new Set(cities.map((c) => c.id));
    if (townsAt === here) { towns = list.filter((p) => !core.has(p.id)); edition++; dirty = true; }
  }, 140);
}

// ── Choosing a place, and letting it go
const ORDER = 'en zh-Hans hi es ar fr bn pt ru ur id de ja sw te tr ta vi ko it th gu fa pl my uk ha yo ro nl am ne si km az zu hu el cs sv he fi da ka hy mn'.split(' ');
async function choose(p, { push = true } = {}) {
  spin = false; glide = null;
  const isLand = !!p.iso, all = isLand ? { local: p.local, families: p.families } : await x.allNames(p);
  const at = isLand ? spots[p.iso] ?? [p.lat ?? 0, p.lon ?? 0] : [p.lat, p.lon];
  const local = all.local.length ? all.local : [[p.names?.[0] ?? p.name, null]], mine = new Set(local.map((l) => l[1]));
  // the family of the name used there is written in ink, like the name itself; only different names get a colour
  const home = all.families.findIndex((f) => f.some(([n]) => n === local[0][0]));
  const colours = all.families.map((_, i) => (i === home ? -1 : i - (home >= 0 && i > home ? 1 : 0)));
  const entries = [], reader = matchLang(x.lang, x.languages);
  all.families.forEach((f, fam) => { for (const [text, langs] of f) for (const tag of langs) (homes[tag] ?? []).forEach((h, i) => {
    if (i === 0 && mine.has(tag)) return; // that one is written at the place itself
    const rank = ORDER.indexOf(tag);
    entries.push({ key: `n${p.id}${tag}${i}`, text, tags: [tag], fam, colour: colours[fam], v: vec(...h), lat: h[0], lon: h[1], font: face(tag), tier: i ? 1 : rank < 0 ? 2 : rank < 14 ? 0 : 1, rank: (rank < 0 ? 60 : rank) + i * 25 - (colours[fam] >= 0 ? 16 : 0) + (text === local[0][0] ? 70 : 0) - (tag === reader && !i ? 99 : 0) });
  }); });
  entries.sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1));
  // neighbours who write it alike share one word on the map
  for (let i = 0; i < entries.length; i++) for (let j = entries.length - 1; j > i; j--) { const a = entries[i], b = entries[j]; if (a.text === b.text && between(a.v, b.v) < 0.45) { if (!a.tags.includes(b.tags[0])) a.tags.push(b.tags[0]); entries.splice(j, 1); } }
  const before = chosen ? chosen.before : zoom;
  chosen = { p, at: [at[0], at[1]], own: local[0][0], ownTag: local[0][1], local, families: all.families, colours, entries, before };
  focus = null; hover = null; tip(); edition++;
  document.body.classList.add('chosen'); card();
  fly({ lat: at[0], lon: at[1], zoom: clamp(zoom, 1, 1.5) });
  wave = { from: vec(...at), start: tween.start + tween.ms * 0.55, on: true }; // it sets out as the place comes round
  if (push) history.pushState(null, '', '#' + p.id);
  document.title = `${chosen.own} · Exonym`;
}
function release({ push = true } = {}) {
  if (!chosen) return;
  wave = { from: vec(...chosen.at), start: performance.now(), on: true, plan: planned('answers') };
  const back = chosen.before; chosen = null; focus = null; hover = null; tip(); edition++;
  document.body.classList.remove('chosen'); $('card').hidden = true;
  if (back > zoom * 1.3) fly({ zoom: back }); // to where you were, if you had come close
  if (push) history.pushState(null, '', location.pathname + location.search);
  document.title = 'Exonym'; dirty = true;
}

const weight = (tags) => Math.max(...tags.map((t) => { const i = ORDER.indexOf(t); return i < 0 ? 0 : 100 - i; })) + tags.length / 100;
const listOf = (tags) => new Intl.ListFormat(x.lang, { type: 'unit' }).format(tags.map(langName));
function card() {
  const { local, families } = chosen, n = new Intl.NumberFormat(x.lang), reader = matchLang(x.lang, x.languages);
  $('there').replaceChildren(el('h2', { textContent: w.there }), ...local.map(([name, tag]) => el('p', { className: 'own' }, el('b', { textContent: name, lang: tag ?? '', dir: 'auto' }), el('small', { textContent: tag ? langName(tag) : '' }))));
  // a family is headed by the name used there, or the reader's own, or its most spoken
  const first = (e) => (e[0] === chosen.own ? 2 : e[1].includes(reader) ? 1 : 0), word = ([name, t]) => el('span', { textContent: name, lang: t[0], dir: 'auto' });
  const rows = families.map((f, i) => {
    const forms = [...f].sort((a, b) => first(b) - first(a) || weight(b[1]) - weight(a[1])), b = el('button', { type: 'button', className: 'family' });
    b.style.setProperty('--c', chosen.colours[i] < 0 ? 'var(--text)' : `var(--f${Math.min(chosen.colours[i], 4)})`); b.dataset.fam = i; b.ariaExpanded = 'false';
    const lead = word(forms[0]), also = el('span', { className: 'also' }); lead.className = 'lead';
    forms.slice(1, 7).forEach((e, k) => also.append(k ? '   ' : '', word(e))); if (forms.length > 7) also.append(`   +${n.format(forms.length - 7)}`);
    b.append(lead, ...(forms.length > 1 ? [also] : []), el('ul', {}, ...forms.map((e) => el('li', {}, word(e), el('small', { textContent: listOf(e[1]) })))));
    b.onclick = () => { const o = !b.classList.contains('open'); for (const e of document.querySelectorAll('.family.open')) { e.classList.remove('open'); e.ariaExpanded = 'false'; } b.classList.toggle('open', o); b.ariaExpanded = String(o); focus = o ? i : null; dirty = true; };
    b.onpointerenter = (e) => { if (e.pointerType === 'mouse' && !document.querySelector('.family.open')) { focus = i; dirty = true; } };
    b.onpointerleave = (e) => { if (e.pointerType === 'mouse' && !document.querySelector('.family.open')) { focus = null; dirty = true; } };
    return b;
  });
  const few = 6, more = el('button', { type: 'button', className: 'more', textContent: `+${n.format(rows.length - few)}` });
  more.onclick = () => more.replaceWith(...rows.slice(few));
  $('elsewhere').replaceChildren(...(rows.length ? [el('h2', { textContent: w.elsewhere }), ...rows.slice(0, few), ...(rows.length > few ? [more] : [])] : []));
  $('about').textContent = w.about;
  $('card').hidden = false; $('card').scrollTop = 0;
}

// ── Hands on the globe
const held = new Map(); let glide = null, trail = [], start = null, pinch = 0, grip = null;
const point = (e) => [e.clientX, e.clientY];
function markAt(PX, PY, slack = 3) { // which name is under this point, lying as it does on the ball
  let best = null;
  for (const m of marks) {
    const det = m.ex * m.sy - m.sx * m.ey; if (Math.abs(det) < 0.02) continue;
    const dx = PX - m.X, dy = PY - m.Y, u = (dx * m.sy - m.sx * dy) / det, v = (m.ex * dy - dx * m.ey) / det;
    if (Math.abs(u) > m.l.w / 2 + slack + 2 || v < m.lift - m.l.size * 0.62 - slack || v > (m.l.dot ? 6 : m.l.size * 0.62) + slack) continue;
    if (!best || m.l.size < best.l.size) best = m;
  }
  return best;
}
function zoomBy(f, X = g.x, Y = g.y) {
  const s = seat(), next = clamp(zoom * f, 0.85, chosen ? 9 : 2600 / (s.fit * RAD));
  if (next === zoom) return;
  tween = null; const under = g.under(X, Y); zoom = next; g.R = s.fit * zoom;
  if (under) g.bring(under, X, Y); // what is under the fingers stays under them
  dirty = true; moved();
}
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, point(e)); spin = false; glide = null; tween = null; pinch = 0; $('q').blur();
  if (held.size === 1) { start = [...point(e), performance.now()]; trail = []; const inner = Math.hypot(e.clientX - g.x, e.clientY - g.y) < g.R * 0.9; grip = inner ? g.under(...point(e)) : null; } else start = null;
  canvas.classList.add('pressed');
});
canvas.addEventListener('pointermove', (e) => {
  const p = held.get(e.pointerId);
  if (!p) { if (e.pointerType === 'mouse') look(e); return; }
  const q = point(e);
  if (held.size === 2) {
    held.set(e.pointerId, q); const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), X = (a[0] + b[0]) / 2, Y = (a[1] + b[1]) / 2;
    if (pinch) zoomBy(d / pinch, X, Y); pinch = d; return;
  }
  if (start && Math.hypot(q[0] - start[0], q[1] - start[1]) < 5) return;
  if (start) { start = null; if (hover) { hover = null; } tip(); }
  held.set(e.pointerId, q);
  const lat = g.lat, lon = g.lon;
  if (grip) g.bring(grip, ...q); // the spot you took hold of stays under your finger
  else { const f = 1 / g.R / RAD; g.lon -= (q[0] - p[0]) * f / Math.max(0.35, Math.cos(g.lat * RAD)); g.lat = clamp(g.lat + (q[1] - p[1]) * f, -STEEPEST, STEEPEST); g.aim(); }
  trail.push([performance.now(), ((g.lon - lon + 540) % 360) - 180, g.lat - lat]); if (trail.length > 8) trail.shift();
  dirty = true;
});
const lift = (e) => {
  const tapped = start; held.delete(e.pointerId); pinch = 0;
  if (held.size) { const [q] = held.values(); grip = g.under(...q); start = null; trail = []; return; }
  canvas.classList.remove('pressed'); start = null;
  const now = performance.now(), recent = trail.filter((t) => now - t[0] < 80);
  if (recent.length > 1 && !calm.matches) { const span = Math.max(16, now - recent[0][0]), v = [1, 2].map((i) => recent.reduce((s, t) => s + t[i], 0) / span), top = 0.35 * Math.min(1, 700 / g.R), speed = Math.hypot(...v); glide = speed > top ? v.map((a) => a * top / speed) : v; }
  if (e.type === 'pointerup' && tapped) tap(e); else moved();
};
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); spin = false; glide = null; zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016) * (e.deltaMode ? 18 : 1)), e.clientX, e.clientY); }, { passive: false });
canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; tip(); dirty = true; } });

/** With a place chosen, a touch on one of its names says who calls it that; a touch anywhere else lets it go. */
async function tap(e) {
  const m = markAt(...point(e), e.pointerType === 'mouse' ? 3 : 10);
  if (chosen) {
    if (m?.l.main) return;
    if (!m?.l.entry) return release();
    focus = m.l.entry.fam; tip(m); dirty = true;
    if (!narrow()) document.querySelector(`.family[data-fam="${focus}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return;
  }
  if (m) return choose(m.l.land ?? m.l.place);
  const at = g.under(...point(e));
  if (!at || g.R * RAD < 25) return; // from far off, only a name will do
  const near = await x.at(...at, { nearKm: Math.min(150, 30 / g.R * 6371) }); // closer by, the place nearest the finger
  if (near && !chosen) choose(near.place);
}
function look(e) {
  const m = markAt(...point(e)), key = m?.key ?? null;
  canvas.classList.toggle('over', !!m);
  if (key === hover) return;
  hover = key; dirty = true;
  if (chosen && !document.querySelector('.family.open')) focus = m?.l.entry?.fam ?? null;
  tip(m);
}
/** Under a name: what the reader calls it, or who says it. */
function tip(m) {
  const t = $('tip'), l = m?.l; let text = '';
  if (l?.entry) text = listOf(l.entry.tags.slice(0, 5)) + (l.entry.tags.length > 5 ? ' +' + (l.entry.tags.length - 5) : ''); else if (l?.land) text = l.land.mine; else if (l?.place) text = l.place.name;
  if (l && !l.entry && fold(text) === fold(l.text)) text = '';
  t.hidden = !text; if (!text) return;
  t.textContent = text; const half = t.offsetWidth / 2 + 8;
  t.style.left = clamp(m.X, half, W - half) + 'px'; t.style.top = Math.min(H - 40, m.Y + (l.dot ? 10 : l.size * 0.75)) + 'px';
}
canvas.addEventListener('keydown', (e) => {
  const d = 90 / g.R / RAD, k = { ArrowLeft: [0, -d], ArrowRight: [0, d], ArrowUp: [d, 0], ArrowDown: [-d, 0] }[e.key];
  if (k) { e.preventDefault(); spin = false; glide = null; const b = tween?.to ?? g; fly({ lat: b.lat + k[0], lon: b.lon + k[1] }, 260); } else if (e.key === '+' || e.key === '=') zoomBy(1.4); else if (e.key === '-') zoomBy(1 / 1.4);
  else if (e.key === 'Enter' && !chosen) { let best = null, d0 = 1e9; for (const m of marks) { const d = Math.hypot(m.X - g.x, m.Y - g.y); if (d < d0) { d0 = d; best = m; } } if (best) choose(best.l.land ?? best.l.place); }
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
$('back').onclick = () => { release(); canvas.focus({ preventScroll: true }); };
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
  $('here').textContent = w.here; $('lang').setAttribute('aria-label', w.reading); $('back').setAttribute('aria-label', w.back); $('back').title = w.back;
  cities = (await x.cities()).sort((a, b) => b.pop * (b.rank === 2 ? 3 : 1) - a.pop * (a.rank === 2 ? 3 : 1)); towns = []; townsAt = null; edition++;
  if (lands.length) plainLands();
  if (chosen) card();
  resize(); moved();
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
  const p = lands.find((c) => c.id === id) ?? await x.byId(id);
  if (p) choose(p, { push: false });
}
addEventListener('popstate', follow);
addEventListener('resize', resize);

// ── Begin: over the reader's own part of the world, guessed from their clock
readInk(); resize();
g.lon = -new Date().getTimezoneOffset() / 4; g.lat = 24;
const shaped = need(1).then((land) => { if (land && paint) { const across = seat().fit * dpr * 2 * Math.PI; paint.shape(land, across > 2600 ? 4096 : 2048); } dirty = true; document.body.classList.add('ready'); });
$('ball').addEventListener('webglcontextlost', (e) => { e.preventDefault(); paint = null; dirty = true; });
const ready = Promise.all([json('map/lands.json').then((d) => { spots = d; }), json('map/languages.json').then((d) => { homes = d; }), x.lands(), speak(params.get('lang') ?? remembered ?? navigator.languages[0] ?? 'en')]);
await shaped; requestAnimationFrame(frame);
const known = (await ready)[2]; // not drawn until each has its spot
for (const c of known) {
  const s = spots[c.iso], own = c.local.map((l) => l[0]); c.own1 = own[0] ?? c.families[0]?.[0][0]; c.own2 = own[1] && fold(own[1]) !== fold(own[0]) ? own.slice(0, 2).join(' · ') : null; c.own = c.own2 ?? c.own1;
  if (s) { [c.lat, c.lon, c.size] = s; c.v = vec(c.lat, c.lon); }
  c.keys = [...new Set(c.families.flat().flatMap((e) => keysOf(e[0])))];
}
lands = known.filter((c) => c.v).sort((a, b) => b.size - a.size);
plainLands(); languageList(); edition++; dirty = true;
document.fonts?.addEventListener('loadingdone', () => { widths.clear(); edition++; dirty = true; }); // measure again in the real typeface
if (location.hash) follow();
Object.assign(window, { exonym: x }); // for the curious, in the console
