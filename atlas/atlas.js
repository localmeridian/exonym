import { open, distance, fold, keysOf, matchLang, scriptOf, scriptsFor } from './lib/exonym.js';
import { Globe, STEEPEST, between, painter, vec } from './globe.js';
import { say } from './lib/say.js';
import { WORDS } from './words.js';

const $ = (id) => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const RAD = Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $('globe'), ctx = canvas.getContext('2d');
let paint = null; try { paint = painter($('ball')); } catch (e) { console.warn(e); }
const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// The data was replaced while this page was open: start again with the new
// (but once, not for ever), or the network is gone: say so
addEventListener('unhandledrejection', (e) => {
  if (e.reason?.code === 'stale') {
    let last = 0; try { last = +sessionStorage.getItem('exonym.fresh'); sessionStorage.setItem('exonym.fresh', Date.now()); } catch { return; }
    if (Date.now() - last > 60000) location.reload();
  } else if (!navigator.onLine || /fetch|load failed|network|HTTP 5/i.test(e.reason?.message)) note(w?.offline);
});
let noted = 0;
/** A word to the reader, shown for a while; or only spoken, where the page already shows it. */
function note(text, quietly = false) { const n = $('note'); n.textContent = text ?? ''; n.classList.toggle('quiet', quietly); clearTimeout(noted); if (text && !quietly) noted = setTimeout(() => note(''), 6000); }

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
  ink = { ink: v('ink'), land: v('landname'), pale: v('pale'), line: v('line'), glaze: v('glaze'), wash: v('wash'), page: v('page'), red: v('red'), text: v('text'), soft: v('soft'), redlit: v('redlit') };
  ink.gl = Object.fromEntries(['page', 'glaze', 'wash', 'pool', 'line'].map((k) => [k, rgb(v(k))]));
}

// ── The camera
const g = new Globe();
let W = 0, H = 0, dpr = 1, dirty = true, tween = null, spin = !calm.matches, zoom = 1;
let chosen = null; // { p, at, v, own, local, families, rows, page, … }
const narrow = () => W <= 900;
/** The part of the window left to the ball. */
function room() {
  if (narrow()) return { l: 0, r: W, t: 60, b: H - $('panel').offsetHeight };
  const side = Math.min(440, W * 0.36) + 24, rtl = document.dir === 'rtl';
  return { l: rtl ? 0 : side, r: rtl ? W - side : W, t: 0, b: H };
}
let place0 = null;
/** Where the ball sits and how big it is. It is the same whether or not a place is chosen: nothing jumps. */
function seat() {
  if (place0) return place0;
  const m = room(), gap = narrow() ? 12 : 28;
  return (place0 = { x: (m.l + m.r) / 2, y: (m.t + m.b) / 2, fit: Math.max(90, Math.min((m.r - m.l) / 2, (m.b - m.t) / 2) - gap) });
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
  place0 = null; const s = seat(); g.x = s.x; g.y = s.y; g.R = s.fit * zoom; g.aim(); tween = null; plans.clear(); if (chosen) spread(true); dirty = true;
}

// ── What is written on the ball
let coasts = [], spots = {}, homes = {}, han = null, lands = [], cities = [], towns = [], townsAt = null, edition = 0;
const plans = new Map(); // which names are written, for each nearness
const localsOf = (names) => (names.length > 1 && scriptOf(names[0]) !== 'Latn' ? names.slice(0, -1) : names);
const landName = (c, tag) => { for (const f of c.families) for (const [n, t] of f) if (t.includes(tag)) return n; return null; };
const plainLands = () => { // a land's name for this reader, as their browser has it
  const d = new Intl.DisplayNames([x.lang, 'en'], { type: 'region' });
  for (const c of lands) c.mine = landName(c, matchLang(x.lang, x.languages) ?? 'en') ?? d.of(c.cc);
};
const widths = new Map();
let ruler = ''; // measured once, at one size: a word twice the size is twice as wide
const rule = document.createElement('canvas').getContext('2d');
function widthOf(text, size, font) { const k = font + text; let v = widths.get(k); if (v === undefined) { if (ruler !== font) rule.font = `20px ${(ruler = font)}`; if (widths.size > 60000) widths.clear(); widths.set(k, (v = rule.measureText(text).width / 20)); } return v * size; }

/**
 * Which of these names to write at this nearness, the most important first, each with clear space about it. It is
 * decided on the ground, not on the screen, so turning the ball changes nothing: names come and go only as you come closer.
 */
function plan(names, R, air) {
  const out = [], deg = 1 / (R * RAD), CELL = 90 * deg, grid = new Map(), across = Math.max(1, Math.floor(360 / CELL));
  const wide = (lat) => Math.max(0.2, Math.cos(lat * RAD)); // a degree east is shorter towards the poles
  const cells = (lat, lon, hw, top, foot, then) => {
    const w = hw * deg / wide(Math.min(89, Math.abs(lat) + 90 * deg)), a = Math.floor((lon - w + 540) / 360 * across), b = Math.min(a + across - 1, Math.floor((lon + w + 540) / 360 * across));
    for (let y = Math.floor((lat - foot * deg) / CELL); y <= Math.floor((lat + top * deg) / CELL); y++) for (let x = a; x <= b; x++) if (then(y * 1e5 + (x % across)) === false) return false;
    return true;
  };
  for (const n of names) {
    const hw = n.w / 2, top = n.size * (n.dot ? 1.4 : 0.55), foot = n.dot ? 5 : n.size * 0.55, cos = Math.cos(n.lat * RAD);
    const free = cells(n.lat, n.lon, hw + air[0], top + air[1], foot + air[1], (k) => {
      for (const o of grid.get(k) ?? []) {
        const y = (o.lat - n.lat) / deg; // how far north of it the other lies, in pixels
        if (y + o.top + air[1] < -foot || y - o.foot - air[1] > top) continue;
        let d = Math.abs(n.lon - o.lon) % 360; if (d > 180) d = 360 - d;
        if (d / deg * Math.max(0.2, (cos + Math.cos(o.lat * RAD)) / 2) < hw + o.hw + air[0]) return false;
      }
      return true;
    });
    if (!free) continue;
    out.push(Object.assign(n, { hw, top, foot }));
    cells(n.lat, n.lon, hw, top, foot, (k) => { const l = grid.get(k); if (l) l.push(n); else grid.set(k, [n]); });
  }
  return out;
}
const STEP = Math.log(1.18);
function planned() {
  const level = Math.round(Math.log(g.R) / STEP), key = level + ' ' + edition;
  let p = plans.get(key);
  if (!p) { if (plans.size > 60) plans.clear(); plans.set(key, (p = worldNames(Math.exp(level * STEP)))); }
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
    const least = 2.4e7 / px ** 1.6, town = (p) => {
      const weight = p.pop * (p.rank === 2 ? 3 : 1); if (weight < least) return;
      const own = localsOf(p.names), text = own.length > 1 && px > 40 ? own.slice(0, 2).join(' · ') : own[0], size = Math.round(clamp(14.5 + Math.log10(weight / least) * 3, 14, 21));
      out.push({ key: 'p' + p.id, text, v: (p.v ??= vec(p.lat, p.lon)), lat: p.lat, lon: p.lon, size, w: widthOf(text, size, font), font, place: p, dot: true, colour: ink.ink, tone: 1, weight: Math.log10(weight) * 10 });
    };
    for (const p of cities) { if (p.pop * 3 < least) break; town(p); }
    if (px > 45) for (const p of towns) town(p);
    // a country's name lies in its middle, and so may its capital: Madrid. The country's moves up or down just enough to leave both
    const seats = new Map(out.filter((n) => n.place?.rank === 2).map((n) => [n.place.cc, n]));
    for (const n of out) {
      const t = n.land && seats.get(n.land.cc); if (!t) continue;
      const y = (n.lat - t.lat) * px, x = Math.abs(n.lon - t.lon) * px * Math.cos(n.lat * RAD), gap = n.size * 0.55 + 20 - 11 * near, up = t.size * 1.4 + gap, down = -5 - gap;
      if (x > (n.w + t.w) / 2 + 30 || y > up || y < down) continue;
      n.lat += ((y > (up + down) / 2 ? up : down) - y) / px; n.v = vec(n.lat, n.lon);
    }
    out.sort((a, b) => b.weight - a.weight);
  }
  return plan(out, R, small ? [14, 10] : [30 - 18 * near, 19 - 11 * near]);
}
// ── Drawing
const shown = new Map(); // key → a name on the ball, coming or going
let marks = [], last = 0, focus = null, hover = null;
const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(60, now - last); last = now;
  if (pull) { // the wheel moves in steps, and the view glides after it
    const left = Math.log(pull.to / zoom), f = calm.matches || Math.abs(left) < 0.002 ? 1 : 1 - 0.68 ** (dt / 16), { X, Y } = pull, end = f === 1; zoomTo(zoom * Math.exp(left * f), X, Y); if (end) { pull = null; moved(); }
  }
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

  let moving = false;
  const close = paint?.ready ? step(1900, 3000, g.R * Math.min(dpr, 1.5)) : 1, view = Math.min(1, reach()), far = view < 1 ? Math.asin(view) : Math.PI / 2;
  if (paint?.ready && close < 1) paint.draw(g, dpr, ink.gl, { from: [0, 0, 1], wave: 4, waves: 0 });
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

  for (const l of shown.values()) l.live = false;
  for (const n of planned()) { const l = shown.get(n.key); if (l) Object.assign(l, n, { live: true }); else shown.set(n.key, Object.assign({ alpha: 0, dim: 1 }, n, { live: true })); }
  const mid = chosen && whereabouts();

  if (veil(now)) moving = true;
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
    const lift = l.dot ? -l.size * 0.82 : 0, hot = hover === key;
    ctx.setTransform(dpr * ex, dpr * ey, dpr * sx, dpr * sy, dpr * X, dpr * Y);
    // the map steps back for a chosen place, and leaves its middle to the answers
    const dim = !mid ? 1 : key === chosen.key || (Math.abs(X - mid.X) < chosen.fan.w + l.w / 2 && Math.abs(Y - mid.Y) < chosen.fan.h) ? 0 : 0.55;
    l.dim += (dim - l.dim) * ease; if (Math.abs(dim - l.dim) > 0.015) moving = true; else l.dim = dim;
    ctx.globalAlpha = l.alpha * l.tone * l.dim * step(0.24, 0.6, z); ctx.fillStyle = hot ? ink.red : l.colour; ctx.font = `${l.size}px ${l.font}`;
    ctx.fillText(l.text, 0, lift);
    if (l.dot) { ctx.beginPath(); ctx.arc(0, 0, 1.9, 0, 7); ctx.fill(); }
    if (l.live && z > 0.2 && l.dim > 0.3) marks.push({ key, l, X, Y, ex, ey, sx, sy, lift });
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
  if (fans(now)) moving = true;
  document.body.classList.toggle('near', g.R > seat().fit * 1.12);
  if (moving) dirty = true;
}
const asked = {};
function need(i) { return (asked[i] ??= json(`map/land-${[110, 50, 10][i]}.json`).then((d) => { coasts[i] = Globe.unpack(d); dirty = true; return coasts[i]; }, () => { asked[i] = null; })); }

/** The view has come to rest: at close range, fetch the towns in it. */
let settle = 0;
function moved() {
  if (settle || g.R * RAD < 40) return; // while the fingers still move, too: every so often, not only at the end
  settle = setTimeout(async () => {
    settle = 0;
    const km = Math.min(700, Math.hypot(W, H) / 2 / g.R * 6371 * 1.15), at = [g.lat, ((g.lon % 360) + 540) % 360 - 180];
    if (townsAt && townsAt.km >= km && townsAt.km < km * 4 && distance(...townsAt.at, ...at) < townsAt.km - km * 0.8) return;
    const here = { at, km: km * 1.4 }; townsAt = here;
    const list = (await x.around(...at, here.km)).map((f) => f.place).sort((a, b) => b.pop - a.pop), core = new Set(cities.map((c) => c.id));
    if (townsAt === here) { towns = list.filter((p) => !core.has(p.id)); edition++; dirty = true; }
  }, 160);
}

// ── Choosing a place, and letting it go
// Which languages come first: how many people speak it, and how many of those would not as soon read English.
// So Japanese stands above its numbers, and Dutch and Swedish below theirs.
const ORDER = 'es zh-Hans pt ja ar ru hi fr ko id de tr bn vi fa it ur th uk pl en ta te mr gu pa kn ml sw am ha yo ig zu my km lo si ne ka hy el pt-PT he uz kk az tg ky tk ug bo mn ps sd ku ckb ro hu cs sk bg sr hr be lt lv et ms jv tl zh-Hant yue ca eu gl sl mk sq bs so om ti rw ln wo xh af mg ht qu ay gn kab as or dv dz ga cy gd br is mt fo se fi da nb sv nl nn arz pnb bho su nan ary azb hak mai ceb za cdo sat ks bar nds lmo scn nap vec gsw glk mzn shn bm ak st min ban ace pam tly zza lrc new gom kaa yi pms sco li pcd wa zgh'.split(' ');
const RANK = new Map(ORDER.map((t, i) => [t, i]));
const rank = (t) => (t === chosen?.reader ? -1 : RANK.get(t) ?? 200);
const byRank = (a, b) => rank(a) - rank(b) || (a < b ? -1 : 1);
const listOf = (tags) => new Intl.ListFormat(x.lang, { type: 'unit' }).format(tags.map(langName));
const saved = (() => { try { return JSON.parse(localStorage.getItem('exonym.view')) ?? {}; } catch { return {}; } })();
const view = { mine: (saved.mine ?? []).filter((t) => x.languages.includes(t)), picking: false }; // which languages to show; none chosen: all
const keep = () => { try { localStorage.setItem('exonym.view', JSON.stringify({ mine: view.mine })); } catch { /* private window */ } };

/** How a name was made, from the data's short form: by its sound, translated (and which words), the same characters, or another name. */
function making(how = '') {
  if (how === '~') return { kind: 'other', other: true }; if (how === '#') return { kind: 'characters' }; if (how === '?') return { kind: '' };
  if (!how) return { kind: 'sound' };
  return { kind: how[0] === '+' ? 'partly' : 'meaning', other: true, pairs: how === '=' ? [] : how.replace(/^\+/, '').split(/ (?=[^ >]+>)/).map((p) => p.split('>')) };
}
async function choose(p, { push = true, centre = false } = {}) {
  spin = false; glide = null; tween = null; pull = null;
  const isLand = !!p.iso, all = isLand ? { local: p.local, families: p.families } : await x.allNames(p);
  const at = isLand ? spots[p.iso] ?? spots[p.cc] ?? [p.lat ?? 0, p.lon ?? 0] : [p.lat, p.lon];
  const local = all.local.length ? all.local : [[p.names?.[0] ?? p.name, null]], own = [...new Set(local.map((l) => l[0]))];
  // every spelling once, with the languages that use it
  const texts = all.families.flatMap((f) => f.map(([text, tags, how]) => ({ text, tags: [...tags], ...making(how), mine: own.includes(text) })));
  chosen = { p, key: (isLand ? 'c' : 'p') + p.id, at: [at[0], at[1]], v: vec(...at), own, local, texts, page: 0, word: null, reader: spokenBy(texts, matchLang(x.lang, x.languages)), chinese: /^(CN|TW|HK|MO)$/.test(p.cc), fan: { w: 0, h: 0 } };
  focus = null; hover = null; tip(); document.body.classList.add('chosen'); if (view.picking) picking(false); if (view.telling) telling(false);
  $('home').hidden = true; $('card').hidden = false;
  arrange(); card(); aim(centre); spread();
  if (push) history.pushState(null, '', '#' + p.id);
  document.title = `${own[0]} · Exonym`;
}
function release({ push = true } = {}) {
  if (!chosen) return;
  fade(); chosen = null; focus = null; hover = null; tip();
  document.body.classList.remove('chosen', 'tall', 'word'); $('card').hidden = true; $('home').hidden = false;
  if (push) history.pushState(null, '', location.pathname + location.search);
  document.title = 'Exonym'; dirty = true;
}
/** The language to look for among these names: a variety, such as pt-PT, is listed only where it differs. */
const spokenBy = (texts, tag) => (!tag?.startsWith('pt-') || texts.some((t) => t.tags.includes(tag)) ? tag : 'pt');
/** Which names to show, and in what order: the languages the reader asked for, or all, the most spoken first. */
function arrange() {
  const c = chosen, want = new Set(view.mine.map((t) => spokenBy(c.texts, t))); for (const t of c.texts) t.tags.sort(byRank);
  c.rows = (want.size ? c.texts.map((t) => ({ ...t, tags: t.tags.filter((g) => want.has(g)) })).filter((t) => t.tags.length) : c.texts.filter((t) => !t.mine)).sort((a, b) => byRank(a.tags[0], b.tags[0]));
  c.page = 0; c.word = null; focus = null;
}
/** The map slides, and only as far as the answers need. It never comes closer or goes further away. */
function aim(centre) {
  const m = room(), out = [0, 0], z = g.put(chosen.v, out), cx = (m.l + m.r) / 2, cy = (m.t + m.b) / 2, { rows, rowH } = size(), unseen = centre || z < 0.25;
  const spare = (span, need) => Math.max(0, span / 2 - need), tall = rows * rowH / 2 + 16;
  // room to spare on the screen, and on the ball itself while all of it is in view
  const dx = Math.min(spare(m.r - m.l, 330), Math.max(0, g.R - 340)), dy = Math.min(spare(m.b - m.t, tall), Math.max(0, g.R * 0.8 - tall));
  const X = unseen ? cx : clamp(out[0], cx - dx, cx + dx), Y = unseen ? cy : clamp(out[1], cy - dy, cy + dy);
  if (Math.hypot(X - out[0], Y - out[1]) < 2 && !unseen) return;
  const to = Object.assign(new Globe(), { x: g.x, y: g.y, R: g.R, lat: clamp(chosen.at[0], -STEEPEST, STEEPEST), lon: chosen.at[1] }); to.aim();
  for (let i = 0; i < 3; i++) { to.bring(chosen.at, X, Y); to.aim(); }
  fly({ lat: to.lat, lon: to.lon });
}

// ── The answers: each word at the end of a line from the place, on the side its language is spoken
let blooms = []; // the lines on show, and those on their way out
const size = () => { const m = room(), small = m.r - m.l < 520, rowH = small ? 52 : 56; return { small, rowH, rows: clamp(Math.floor((m.b - m.t - 24) / rowH), 3, small ? 5 : 6) }; };
const fade = () => { const now = performance.now(); blooms = blooms.filter((b) => !b.gone); for (const b of blooms) b.gone = now; };
const whereabouts = () => { const o = [0, 0], z = chosen ? g.put(chosen.v, o) : 0; return z > 0.05 ? { X: o[0], Y: o[1], z } : null; };
function bearing([a, b], [c, d]) { const l = (d - b) * RAD; return (Math.atan2(Math.sin(l) * Math.cos(c * RAD), Math.cos(a * RAD) * Math.sin(c * RAD) - Math.sin(a * RAD) * Math.cos(c * RAD) * Math.cos(l)) / RAD + 360) % 360; }
function fit(text, font, px, least, wide) { while (px > least && widthOf(text, px, font) > wide) px--; return { px, w: Math.min(wide, widthOf(text, px, font)) }; }

function spread(still = false) {
  const c = chosen, w0 = w, { small, rowH, rows } = size(), m = room(), plain = face(null), many = rows * 2;
  c.pages = Math.max(1, Math.ceil(c.rows.length / many)); c.page = clamp(c.page, 0, c.pages - 1); c.per = many;
  const list = c.rows.slice(c.page * many, (c.page + 1) * many), R = Math.ceil(list.length / 2), L = list.length - R;
  // clockwise from the north: down the right side, up the left. Turn the ring to whichever start suits the compass best
  const seats = [...Array.from({ length: R }, (_, i) => ({ side: 1, i, n: R, b: 180 * (i + 0.5) / R })), ...Array.from({ length: L }, (_, i) => ({ side: -1, i: L - 1 - i, n: L, b: 180 + 180 * (i + 0.5) / L }))];
  const round = list.map((r, order) => ({ r, order, b: homes[r.tags[0]]?.length ? bearing(c.at, homes[r.tags[0]][0]) : 0 })).sort((a, b) => a.b - b.b);
  let best = 0, least = Infinity;
  for (let k = 0; k < list.length; k++) { const off = round.reduce((s, e, i) => { const d = Math.abs(e.b - seats[(i + k) % list.length].b); return s + Math.min(d, 360 - d) ** 2; }, 0); if (off < least) { least = off; best = k; } }

  const font = face(c.local[0][1]), name = c.own.slice(0, 2).join(' · '), half = (m.r - m.l) / 2, title = fit(name, font, small ? 21 : 26, 13, half * (small ? 0.75 : 0.8));
  const middle = title.w / 2 + 14, high = rows * rowH / 2, far = Math.min(half - 10, 330);
  const words = round.map((e, i) => {
    const s = seats[(i + best) % list.length], y = (s.i - (s.n - 1) / 2) * rowH, bow = Math.sqrt(Math.max(0, 1 - (y / (high + 14)) ** 2));
    const x = 34 + (Math.max(middle + 22, small ? 0 : middle + 40) - 34) * bow, wide = far - x, f = face(e.r.tags[0]), w = fit(e.r.text, f, small ? 19 : 23, 12, wide);
    const heard = latin() ? say(e.r.text, e.r.tags[0], c.chinese ? null : han) : null, more = e.r.tags.length;
    const extra = heard ? ` ≈ ${heard}` : e.r.pairs?.length ? ` · ${e.r.pairs.map((p) => p.join(' → ')).join(', ')}` : e.r.kind === 'other' ? ` · ${w0.other}` : '';
    const langs = [2, 1].map((n) => e.r.tags.slice(0, n).map(langName).join(', ') + (more > n ? ` +${more - n}` : '')), notes = [...new Set([...langs.map((l) => l + extra), ...langs])];
    const noteWide = Math.min(half - 8, far + 30) - x, note = notes.find((n) => widthOf(n, 13, plain) <= noteWide) ?? notes.at(-1);
    return { ...e.r, order: e.order, heard, side: s.side, x: s.side * x, y: y - 6, px: w.px, tw: w.w, font: f, note, w: Math.max(w.w, Math.min(noteWide, widthOf(note, 13, plain))) };
  });
  c.fan = { w: far + 10, h: Math.max(60, high + 6) };
  if (still) blooms = blooms.filter((b) => b.gone); else fade();
  blooms.push({ words, name, names: c.own.slice(0, 2), font, title, middle, v: c.v, w: c.fan.w, h: c.fan.h, born: performance.now() - (still || calm.matches ? 1e5 : tween ? -tween.ms * 0.6 : -80), gone: 0 });
  dirty = true; pager();
}
const latin = () => scriptOf(langName(chosen.reader)) === 'Latn' || scriptsFor(x.lang)[0] === 'Latn';
const PACE = 240, GROW = 620; // one word after another
const nowOf = (b, now) => (b.gone ? 1 - clamp((now - b.gone) / 220, 0, 1) : 1);

/** The map pales behind the answers. */
function veil(now) {
  let moving = false; blooms = blooms.filter((b) => !b.gone || now - b.gone < 220);
  const o = [0, 0]; let most = 0, on = null;
  for (const b of blooms) { const a = nowOf(b, now) * step(0, 500, now - b.born) * step(0.05, 0.3, g.put(b.v, o)); if (b.gone || now - b.born < 500) moving = true; if (a > most) { most = a; on = { b, X: o[0], Y: o[1] }; } }
  if (!on) return moving;
  const r = Math.hypot(on.b.w, on.b.h) * 1.1, wash = ctx.createRadialGradient(on.X, on.Y, 0, on.X, on.Y, r), hex = (a) => ink.glaze + Math.round(a * most * 255).toString(16).padStart(2, '0');
  wash.addColorStop(0, hex(0.9)); wash.addColorStop(0.6, hex(0.8)); wash.addColorStop(1, hex(0.25));
  ctx.save(); ctx.beginPath(); ctx.arc(g.x, g.y, g.R, 0, 7); ctx.clip(); ctx.fillStyle = wash; ctx.fillRect(0, 0, W, H); ctx.restore();
  return moving;
}
function fans(now) {
  let moving = false; const o = [0, 0];
  for (const b of blooms) {
    const age = now - b.born, a = nowOf(b, now) * step(0.05, 0.3, g.put(b.v, o)); if (age < PACE * b.words.length + GROW || b.gone) moving = true;
    if (a <= 0 || age < 0) continue;
    ctx.save(); ctx.translate(o[0], o[1]);
    // on the ball in ink; past its edge, over the dark room, in light
    const ball = () => { ctx.beginPath(); ctx.arc(g.x - o[0], g.y - o[1], g.R, 0, 7); };
    ctx.save(); ball(); ctx.clip(); lines(b, age, a, ink.ink, ink.red, ink.pale, ink.line); ctx.restore();
    if (reach() > 1) { ctx.save(); ball(); ctx.rect(-o[0], -o[1], W, H); ctx.clip('evenodd'); lines(b, age, a, ink.text, ink.redlit, ink.soft, ink.soft); ctx.restore(); }
    // the place's own name, on a label as an old map would have it
    const { w, px } = b.title, h = px * 1.55, t = step(0, 260, age);
    ctx.globalAlpha = a * t; ctx.beginPath(); ctx.roundRect(-b.middle, -h / 2, b.middle * 2, h, 4); ctx.fillStyle = ink.ink; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `${px}px ${b.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.name, 0, px * 0.04, w + 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'center'; return moving;
}
function lines(b, age, a, main, other, note, rule) {
  for (const w of b.words) {
    const t = clamp((age - 200 - w.order * PACE) / GROW, 0, 1); if (t <= 0) continue;
    const s = 1 - (1 - t) ** 3, on = a * (focus && focus.text && focus.text !== w.text ? 0.2 : 1), X = w.x - w.side * 9, Y = w.y + 1, colour = w.other ? other : main;
    // out of the place toward its height, then level into the word
    const P = (u) => { const v = 1 - u, k1 = 3 * v * v * u, k2 = 3 * v * u * u, k3 = u ** 3; return [k1 * X * 0.12 + k2 * X * 0.55 + k3 * X, k1 * Y * 0.75 + k2 * Y + k3 * Y]; };
    ctx.beginPath(); ctx.moveTo(0, 0); for (let i = 1; i <= 26; i++) ctx.lineTo(...P((i / 26) * s));
    ctx.globalAlpha = on * 0.85; ctx.strokeStyle = w.other ? other : rule; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(...P(s), 2.2, 0, 7); ctx.fillStyle = w.other ? other : rule; ctx.fill();
    ctx.globalAlpha = on * step(0.45, 1, t); ctx.textAlign = w.side > 0 ? 'left' : 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = colour; ctx.font = `${w.px}px ${w.font}`; ctx.fillText(w.text, w.x, w.y, w.tw + 2);
    ctx.fillStyle = note; ctx.font = `13px ${face(null)}`; ctx.fillText(w.note, w.x, w.y + w.px * 0.45 + 12, w.w + 2);
  }
}
/** The word under this point, { own } for one of the place's own names, or null. */
function wordAt(PX, PY) {
  const c = whereabouts(), b = blooms.find((b) => !b.gone); if (!c || !b || !chosen) return null;
  const X = PX - c.X, Y = PY - c.Y;
  if (Math.abs(X) < b.middle + 4 && Math.abs(Y) < b.title.px) { // which of the place's own names?
    const first = b.names.length > 1 ? widthOf(b.names[0] + ' ·', b.title.px, b.font) / Math.max(1, widthOf(b.name, b.title.px, b.font)) * b.title.w - b.title.w / 2 : 1e9;
    return { own: b.names[X > first ? 1 : 0], X: c.X, Y: c.Y + b.title.px * 0.78 };
  }
  return b.words.find((w) => (X - w.x) * w.side > -12 && (X - w.x) * w.side < w.w + 8 && Y > w.y - 17 && Y < w.y + 33) ?? null;
}

// ── The panel
const figure = (n, [one, several]) => el('div', {}, el('dd', { textContent: new Intl.NumberFormat(x.lang).format(n) }), el('dt', { textContent: n === 1 ? one : several }));
const big = (n) => new Intl.NumberFormat(x.lang, n >= 1e6 ? { notation: 'compact', maximumFractionDigits: 1 } : {}).format(n);
const TRIES = [[3369157, 'Cape Town'], [2761369, 'Wien'], [264371, 'Αθήνα'], [170654, 'دمشق'], [1850147, '東京'], [2640729, 'Oxford']]; // much-named places to begin with
function home() {
  $('world').replaceChildren(...(x.totals.names ? [[x.totals.places, w.places], [x.totals.names, w.names], [x.totals.languages, w.languages]].map(([n, t]) => el('div', {}, el('dd', { textContent: big(n) }), el('dt', { textContent: t }))) : []));
  $('tries').replaceChildren(...TRIES.map(([id, name]) => { const b = el('button', { type: 'button', textContent: name, dir: 'auto' }); b.onclick = async () => { const p = await x.byId(id); if (p) choose(p, { centre: true }); }; return b; }));
}
const own = (n) => chosen.local.filter((l) => l[0] === n && l[1]).map((l) => l[1]);
const readingOf = (text, tag) => (latin() ? say(text, tag, scriptOf(text) === 'Hani' && !/^zh/.test(tag) ? null : han) : null);
function card() {
  const c = chosen, tongues = new Set(c.texts.flatMap((t) => t.tags));
  $('there').replaceChildren(...c.own.map((n) => { const tags = own(n), heard = readingOf(n, tags[0] ?? ''); return el('p', { className: 'own' }, el('b', { textContent: n, dir: 'auto', lang: tags[0] ?? '' }), el('small', { textContent: (heard ? `≈ ${heard} · ` : '') + listOf(tags) })); }));
  $('counts').replaceChildren(figure(c.own.length, w.endonym), figure(c.texts.filter((t) => !t.mine).length, w.exonym), figure(tongues.size, [w.languages, w.languages]));
  pager();
}
function pager() {
  const c = chosen; if (!c?.per) return; const n = new Intl.NumberFormat(x.lang), from = c.page * c.per;
  $('range').textContent = c.rows.length > c.per ? `${n.format(from + 1)}–${n.format(Math.min(c.rows.length, from + c.per))} / ${n.format(c.rows.length)}` : c.rows.length ? n.format(c.rows.length) : w.missing;
  $('order').textContent = view.mine.length ? '' : w.spoken;
  $('prev').hidden = $('next').hidden = c.pages < 2; $('prev').disabled = c.page === 0; $('next').disabled = c.page === c.pages - 1;
  $('names').replaceChildren(...c.rows.slice(from, from + c.per).map((r) => {
    const word = blooms.at(-1)?.words.find((v) => v.text === r.text), b = el('button', { type: 'button', className: r.other ? 'other' : '' }, el('b', { textContent: r.text, lang: r.tags[0], dir: 'auto' }), el('small', { textContent: (word?.heard ? `≈ ${word.heard} · ` : '') + listOf(r.tags.slice(0, 6)) + (r.tags.length > 6 ? ` +${n.format(r.tags.length - 6)}` : '') }));
    b.onpointerenter = () => light(word); b.onpointerleave = () => light(null); b.onclick = () => { open1(word); $('shut').focus({ preventScroll: true }); };
    return el('li', {}, b);
  }));
  detail();
}
/** Let one word stand out: the one pointed at, or else the one opened. */
const light = (word) => { focus = word ?? chosen?.word ?? null; dirty = true; };
/** Open a word in the panel: how it sounds, how it was made, and everyone who says it. */
function open1(word) { chosen.word = word ?? null; if (word && narrow()) tall(false); tip(); light(null); detail(); }
function detail() {
  const r = chosen?.word; document.body.classList.toggle('word', !!r); $('word').hidden = !r; $('place').hidden = !!r; if (!r) return;
  const how = r.mine ? '' : w[r.kind] ?? '', all = [...r.tags].sort(byRank);
  $('said').replaceChildren(el('b', { textContent: r.text, dir: 'auto', lang: all[0], className: r.other ? 'other' : '' }));
  $('heard').textContent = r.heard ? `≈ ${r.heard}` : ''; $('heard').hidden = !r.heard;
  $('how').replaceChildren(how, ...(r.pairs?.length ? [el('span', { dir: 'auto', textContent: r.pairs.map((p) => p.join(' → ')).join(', ') })] : [])); $('how').hidden = !how;
  $('who').textContent = listOf(all);
}
$('shut').onclick = () => { const was = chosen?.word?.text; open1(null); [...$('names').querySelectorAll('button')].find((b) => b.querySelector('b').textContent === was)?.focus({ preventScroll: true }); };

// ── Which languages to show, for every place
function filter() {
  const n = view.mine.length; $('filter').textContent = n ? (n === 1 ? langName(view.mine[0]) : `${w.languages}: ${new Intl.NumberFormat(x.lang).format(n)}`) : narrow() ? w.languages : w.pick; $('filter').classList.toggle('on', n > 0); $('clear').hidden = $('unfilter').hidden = !n;
  $('clear').textContent = w.clear; $('unfilter').title = w.clear; $('unfilter').setAttribute('aria-label', w.clear); $('done').setAttribute('aria-label', w.back);
  for (const b of $('languages').children) b.setAttribute('aria-pressed', String(view.mine.includes(b.value)));
}
function mineNow(list) { view.mine = list; keep(); filter(); if (chosen) { arrange(); spread(); } }
function picker() {
  $('languages').replaceChildren(...x.languages.map((t) => [langName(t), t]).sort((a, b) => a[0].localeCompare(b[0], x.lang)).map(([, t]) => { const b = el('button', { type: 'button', textContent: langName(t), value: t }); b.onclick = () => mineNow(view.mine.includes(t) ? view.mine.filter((v) => v !== t) : [...view.mine, t]); return b; }));
  filter();
}
function picking(on) { if (on && view.telling) telling(false); view.picking = on; document.body.classList.toggle('picking', on); $('picker').hidden = !on; $('filter').setAttribute('aria-expanded', String(on)); $('sift').value = ''; sift(); }
/** Only the languages called something like what is typed, in the reader's language or their own. */
function sift() {
  const want = fold($('sift').value), start = (s) => { s = fold(s ?? ''); return want.length > 2 || scriptOf(want) !== 'Latn' ? s.includes(want) : s.split(/[\s-]+/).some((v) => v.startsWith(want)); };
  for (const b of $('languages').children) b.hidden = !!want && b.value !== want && !start(langName(b.value)) && !start(spoken.own[spoken.tags.indexOf(b.value)]);
}
$('sift').oninput = sift; $('sift').onkeydown = (e) => { if (e.key === 'Enter') [...$('languages').children].find((b) => !b.hidden && $('sift').value)?.click(); };
$('filter').onclick = () => picking(!view.picking); $('done').onclick = () => picking(false); $('clear').onclick = $('unfilter').onclick = () => mineNow([]);

// ── About: where the names come from. Read only when somebody asks
const HOME = 'https://github.com/localmeridian/exonym', SOURCES = [['geonames', 'GeoNames', 'https://www.geonames.org/', 'CC BY 4.0'], ['wikidata', 'Wikidata', 'https://www.wikidata.org/', 'CC0'], ['cldr', 'Unicode CLDR', 'https://cldr.unicode.org/'], ['earth', 'Natural Earth', 'https://www.naturalearthdata.com/']];
async function tell() {
  const told = w, { ABOUT } = await import('./about.js'), t = ABOUT[matchLang(document.documentElement.lang, Object.keys(ABOUT)) ?? 'en'], link = (textContent, href) => el('a', { textContent, href });
  if (told !== w) return; // another language was chosen meanwhile
  $('tale').replaceChildren(el('h2', { textContent: t.from }), el('dl', {}, ...SOURCES.flatMap(([k, name, href, terms]) => [el('dt', {}, link(name, href), ...(terms ? [el('small', { textContent: terms })] : [])), el('dd', { textContent: t[k] })])),
    el('h2', { textContent: t.how }), ...[t.chosen, t.checked, t.measured, t.note].map((textContent) => el('p', { textContent })), el('p', { className: 'links' }, link(t.wrong, HOME + '/issues'), link('GitHub', HOME)));
}
function telling(on) {
  if (on && view.picking) picking(false);
  view.telling = on; document.body.classList.toggle('telling', on); $('story').hidden = !on; $('about').setAttribute('aria-expanded', String(on));
  if (on) tell().then(() => { $('tale').scrollTop = 0; $('tale').focus({ preventScroll: true }); }, () => { telling(false); note(w.offline); });
}
$('about').onclick = () => telling(true); $('told').onclick = () => { telling(false); $('about').focus({ preventScroll: true }); };
const turn = (d) => () => { chosen.page += d; chosen.word = null; focus = null; tip(); spread(); };
$('prev').onclick = turn(-1); $('next').onclick = turn(1);
function tall(on) { document.body.classList.toggle('tall', on); $('tall').setAttribute('aria-expanded', String(on)); }
$('tall').onclick = () => tall(!document.body.classList.contains('tall'));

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
const nearest = () => 2600 / (seat().fit * RAD);
let pull = null; // where the wheel is taking us
function zoomTo(next, X, Y) {
  next = clamp(next, 0.85, nearest()); if (next === zoom) return;
  tween = null; const under = g.under(X, Y); zoom = next; g.R = seat().fit * zoom;
  if (under) g.bring(under, X, Y); // what is under the fingers stays under them
  dirty = true; moved();
}
function zoomBy(f, X = g.x, Y = g.y, soft = false) {
  if (soft) pull = { to: clamp((pull?.to ?? zoom) * f, 0.85, nearest()), X, Y }; else { pull = null; zoomTo(zoom * f, X, Y); }
}
canvas.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  canvas.setPointerCapture(e.pointerId); held.set(e.pointerId, point(e)); spin = false; glide = null; tween = null; pull = null; pinch = 0; $('q').blur();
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
  if (start) { start = null; hover = null; light(null); tip(); }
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
canvas.addEventListener('wheel', (e) => { e.preventDefault(); spin = false; glide = null; light(null); tip(); zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016) * (e.deltaMode ? 18 : 1)), e.clientX, e.clientY, true); }, { passive: false });
canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; light(null); tip(); } });

/** With a place chosen, a touch on one of its words opens it, a touch on another place turns to that, and a touch anywhere else lets go. */
async function tap(e) {
  const [X, Y] = point(e), slack = e.pointerType === 'mouse' ? 3 : 10, word = wordAt(X, Y);
  if (view.telling) { telling(false); if (!word && !markAt(X, Y, slack)) return; }
  if (word) { if (word.own) { open1(null); tip(word); } else open1(chosen.word === word ? null : word); return; }
  const m = markAt(X, Y, slack);
  if (m) return choose(m.l.land ?? m.l.place);
  if (chosen?.word) return open1(null); // first the word, then the place
  if (chosen) return release();
  const at = g.under(X, Y);
  if (!at || g.R * RAD < 25) return; // from far off, only a name will do
  const near = await x.at(...at, { nearKm: Math.min(150, 30 / g.R * 6371) }); // closer by, the place nearest the finger
  if (near && !chosen) choose(near.place);
}
function look(e) {
  const word = wordAt(...point(e)), m = word ? null : markAt(...point(e)), key = word ? word.text ?? 'own ' + word.own : m?.key ?? null;
  canvas.classList.toggle('over', !!m || !!word?.text);
  if (key === hover) return;
  hover = key; light(word?.text ? word : null);
  tip(word ?? m);
}
/** Under a name on the map, what the reader calls it; under a word, everyone who uses it. */
function tip(m) {
  const t = $('tip'), l = m?.l; let text = '', X, Y;
  if (m?.own) { const tags = own(m.own), heard = readingOf(m.own, tags[0] ?? ''); text = listOf(tags) + (heard ? ` ≈ ${heard}` : ''); X = m.X; Y = m.Y; }
  else if (m?.tags) { if (m.tags.length > 1) text = listOf(m.tags.slice(0, 9)) + (m.tags.length > 9 ? ' +' + (m.tags.length - 9) : ''); const c = whereabouts(); if (c) { X = c.X + (m.x + (m.side * m.w) / 2); Y = c.Y + m.y + 24; } }
  else if (l) { text = l.land ? l.land.mine : l.place.name; if (fold(text) === fold(l.text)) text = ''; X = m.X; Y = m.Y + (l.dot ? 10 : l.size * 0.75); }
  t.hidden = !text || X === undefined; if (t.hidden) return;
  t.textContent = text; const half = t.offsetWidth / 2 + 8;
  t.style.left = clamp(X, half, W - half) + 'px'; t.style.top = Math.min(H - 40, Y) + 'px';
}
canvas.addEventListener('keydown', (e) => {
  const d = 90 / g.R / RAD, k = { ArrowLeft: [0, -d], ArrowRight: [0, d], ArrowUp: [d, 0], ArrowDown: [-d, 0] }[e.key];
  if (k) { e.preventDefault(); spin = false; glide = null; const b = tween?.to ?? g; fly({ lat: b.lat + k[0], lon: b.lon + k[1] }, 260); } else if (e.key === '+' || e.key === '=') zoomBy(1.4); else if (e.key === '-') zoomBy(1 / 1.4);
  else if (e.key === 'Enter' && !chosen) { let best = null, d0 = 1e9; for (const m of marks) { const d = Math.hypot(m.X - g.x, m.Y - g.y); if (d < d0) { d0 = d; best = m; } } if (best) choose(best.l.land ?? best.l.place); }
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('hits').childElementCount) { if (view.telling) $('told').click(); else if (view.picking) picking(false); else if (chosen?.word) open1(null); else release(); } if (e.key === '/' && !document.activeElement?.matches('input, select')) { e.preventDefault(); $('q').focus(); } });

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
  if (!found.length && done) list.append(el('li', { className: 'none', textContent: w.none })), note(w.none, true); else if (done) note('');
  q.setAttribute('aria-expanded', String(!!found.length)); q.setAttribute('aria-activedescendant', at < 0 ? '' : 'hit' + at);
}
const clearHits = () => { ask++; hits = []; list.replaceChildren(); q.setAttribute('aria-expanded', 'false'); };
function take(i) { const p = hits[i]; if (!p) return; clearHits(); q.value = ''; q.blur(); choose(p).then(() => $('there').focus({ preventScroll: true })); }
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
  $('ask').textContent = w.ask; $('sift').placeholder = w.pick; $('sift').setAttribute('aria-label', w.pick); $('shut').setAttribute('aria-label', w.back); q.placeholder = w.find; q.setAttribute('aria-label', w.find); canvas.setAttribute('aria-label', 'Exonym');
  $('here').textContent = w.here; $('about').textContent = w.about; $('told').setAttribute('aria-label', w.back); $('lang').setAttribute('aria-label', w.reading); $('back').setAttribute('aria-label', w.back); $('back').title = w.back;
  cities = (await x.cities()).sort((a, b) => b.pop * (b.rank === 2 ? 3 : 1) - a.pop * (a.rank === 2 ? 3 : 1)); towns = []; townsAt = null; edition++;
  if (lands.length) plainLands();
  home(); picker(); if (chosen) { widths.clear(); arrange(); card(); }
  resize(); moved();
}
function languageList() {
  const sort = new Intl.Collator(x.lang);
  $('lang').replaceChildren(...x.languages.map((t) => [t, spoken.own[spoken.tags.indexOf(t)] ?? langName(t)]).sort((a, b) => sort.compare(a[1], b[1])).map(([t, n]) => el('option', { value: t, textContent: n[0].toLocaleUpperCase(t) + n.slice(1), lang: t })));
  $('lang').value = matchLang(x.lang, x.languages) ?? 'en';
}
$('lang').onchange = async (e) => { const t = e.target.value; try { await speak(t); } catch (e) { $('lang').value = matchLang(x.lang, x.languages) ?? 'en'; throw e; } try { localStorage.setItem('exonym.lang', t); } catch { /* private window */ } const u = new URL(location); u.searchParams.delete('lang'); history.replaceState(null, '', u); };

async function follow() { // the address names a place
  const id = +location.hash.slice(1);
  if (!id) return release({ push: false });
  const p = lands.find((c) => c.id === id) ?? await x.byId(id);
  if (p) choose(p, { push: false }); else release({ push: false });
}
addEventListener('popstate', follow);
addEventListener('resize', resize);

// ── Begin: over the reader's own part of the world, guessed from their clock
readInk(); resize();
g.lon = -new Date().getTimezoneOffset() / 4; g.lat = 24;
const shaped = need(1).then((land) => { if (land && paint) { const across = seat().fit * dpr * 2 * Math.PI; paint.shape(land, across > 2600 ? 4096 : 2048); } dirty = true; document.body.classList.add('ready'); });
$('ball').addEventListener('webglcontextlost', (e) => { e.preventDefault(); paint = null; dirty = true; });
const ready = Promise.all([json('map/lands.json').then((d) => { spots = d; }), json('map/languages.json').then((d) => { homes = d; }), json('map/han.json').then((d) => { han = d; }), x.lands(), speak(params.get('lang') ?? remembered ?? navigator.languages[0] ?? 'en')]);
await shaped; requestAnimationFrame(frame);
const known = (await ready).find(Array.isArray); // not drawn until each has its spot
for (const c of known) {
  const s = spots[c.iso] ?? spots[c.cc], own = c.local.map((l) => l[0]); c.own1 = own[0] ?? c.families[0]?.[0][0]; c.own2 = own[1] && fold(own[1]) !== fold(own[0]) ? own.slice(0, 2).join(' · ') : null; c.own = c.own2 ?? c.own1;
  if (s) { [c.lat, c.lon, c.size] = s; c.v = vec(c.lat, c.lon); }
  c.keys = [...new Set(c.families.flat().flatMap((e) => keysOf(e[0])))];
}
lands = known.filter((c) => c.v).sort((a, b) => b.size - a.size);
plainLands(); languageList(); edition++; dirty = true;
document.fonts?.addEventListener('loadingdone', () => { widths.clear(); edition++; dirty = true; }); // measure again in the real typeface
if (location.hash) follow();
Object.assign(window, { exonym: x }); // for the curious, in the console
