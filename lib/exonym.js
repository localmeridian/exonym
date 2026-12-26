/**
 * Exonym: what people call the place where they live, and what everyone else calls it.
 *
 *   import { open } from './exonym.js';
 *   const x = await open({ base: '/exonym/data/', lang: 'ja' });
 *   await x.search('ろんどん');           // [{ name: 'ロンドン', country: 'イギリス', … }]
 *   await x.at(64.25, -15.2);            // { place: { name: 'Höfn', … }, near: false, km: 0.7, … }
 *   const london = await x.byId(2643743);
 *   (await london.in('fr')).name;        // the same place, for a French reader: 'Londres'
 *
 * Static files, no server, no dependencies. Nothing is fetched until it is needed, and no request says
 * what was typed or where the visitor is beyond which piece of the map or alphabet was read.
 */
import { fallback, fold, formsOf, keysOf, matchLang, scriptOf, scriptsFor, slip } from './text.js';

export { fallback, fold, keysOf, matchLang, scriptOf, scriptsFor };

const RAD = Math.PI / 180, EARTH = 6371;
/** Distance over the ground, in km. */
export function distance(lat1, lon1, lat2, lon2) {
  const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(a)));
}

const undelta = (a) => { let v = 0; return a.map((d) => (v += d)); };
/** The last position in sorted `a` whose value is not after v (−1: before them all). */
function seat(a, v) {
  let lo = 0, hi = a.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m + 1; else hi = m; }
  return lo - 1;
}
/** How well a key answers what was typed: all of it, whole words, or the beginning of a word. */
// (な, は on the way to なば, or to ナパ: there は isn't yet the letter it will be)
const VOICE = /[\u3099\u309a]/;
const level = (k, forms) => { for (const f of forms) if (k.startsWith(f)) return k === f ? 2.2 : k[f.length] === ' ' ? 1.5 : VOICE.test(k[f.length]) ? 0.4 : 1.2; return 0; };
// How much less a key counts, all of it typed or some, if it isn't the place's own name: 0 for that, 1 another language's, 2 a former one, 3 an alias
const FAINT = [0, 0.2, 0.4, 1.5], FAINTER = [0, 0.6, 1.2, 1.2];
const put = (hits, row, score) => { if (!(hits.get(row) >= score)) hits.set(row, score); };
const lines = (s) => (s ? s.split('\n') : []);

/** How names are put together in a language: Paris, France · フランス・パリ · 法国巴黎 · باريس، فرنسا */
function compose(lang, ...parts) {
  const l = lang.split('-')[0];
  // コンゴ民主共和国(キンシャサ) needs no brackets in Japanese; and a space where a part has a dot of its own: アルゼンチン　エル・カラファテ
  if (l === 'ja') parts = parts.map((p) => p?.replace(/ ?[(（][^)）]*[)）]$/, ''));
  // 戈亚斯州阿瓜斯林达斯 is Águas Lindas de Goiás with its state in front, as Chinese writes such names: the state need not be said again.
  // Only where the region ends in the word for one: Oklahoma City, Oklahoma is right as it is
  if (l === 'zh' || l === 'yue') parts = parts.filter((p, i) => !(i && p && /[省州]$/.test(p) && parts[0]?.startsWith(p)));
  // and 臺北 in 臺北市, or 北京 in 北京市, is the city in itself: the region is the place, and is not said after it
  if (l === 'zh' || l === 'yue' || l === 'ja') parts = parts.filter((p, i) => !(i === 1 && p && parts[0] && p === parts[0] + '市'));
  parts = parts.filter((p, i) => p && p !== parts[i - 1]);
  if (l === 'ja') return parts.reverse().join(parts.some((p) => p.includes('・')) ? '\u3000' : '・');
  if (l === 'zh' || l === 'yue' || l === 'ko') return parts.reverse().join(' ');
  return parts.join(/^(ar|fa|ur|ps|sd|ug|ckb)$/.test(l) ? '، ' : ', ');
}

// Countries so large, or with so many towns of one name, that people place a town by its region
const BY_REGION = new Set(['US', 'CA', 'AU', 'BR', 'IN', 'MX']);

// Countries whose long name in Unicode's data is a title
const PLAIN = new Set(['HK', 'MO', 'PS', 'MM']);

// What people call a country when they type it, beside its name and its two letters
const ALSO = {
  US: ['usa', 'america'], GB: ['uk', 'great britain', 'britain'], AE: ['uae'], TR: ['turkey'], CZ: ['czech republic'], CI: ['ivory coast'], SZ: ['swaziland'], MM: ['burma'], TL: ['east timor'],
  CD: ['drc', 'dr congo'], CV: ['cape verde'], NL: ['holland'], MK: ['macedonia'], HK: ['china'], MO: ['china'], BA: ['bosnia'],
};

// Words for a town that may be typed with its name in some languages, as it is folded: г. Москва, Thành phố Đà Nẵng, 서울시
const TOWN = [/^(г|город|м|місто|tp|thanh pho|ciudad de|cidade de|ville de|city of|stadt|kota) (?=.{3})/, /(市|\u1109\u1175)$/];
// new yrok, for New York City: the slip is in the first words of a longer name
const slipStart = (k, q) => { const i = q.length > 5 ? k.indexOf(' ', q.length - 1) : -1; return i > 0 && i < q.length + 2 && slip(k.slice(0, i), q); };
// a country's name in any language: all of it, or enough of it to be no accident
// One letter written two ways: the browser's data calls the country 台灣, and its own papers 臺灣
const tai = (s) => s.replaceAll('臺', '台');
// A region's name, and the same without the word for what it is: 金門 for 金門縣, penghu for penghu county
const plainly = (f) => { const n = HAN.test(f) ? f.replace(/(特別行政区|自治区|自治區|省|市|州|県|县|縣|府|都)$/u, '') : f.replace(/ (county|province|prefecture|region|state|oblast|governorate|department|voivodeship)$/, ''); return n !== f && n.length > 1 ? [f, n] : [f]; };
const begins = (typed) => (typed.length > 4 || HAN.test(typed) ? (s) => s.startsWith(typed) : (s) => s === typed);
const HAN = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/** Language tags as a browser would write them: en_US is en-US; what isn't one is dropped. */
const tidy = (want) => [].concat(want ?? []).flatMap((w) => { try { return typeof w === 'string' ? Intl.getCanonicalLocales(w.replaceAll('_', '-').replace(/^zh-(?=(yue|hak|nan|wuu|gan|cdo|hsn)\b)/i, '')) : []; } catch { return []; } });

// Serbian is written in both alphabets, letter for letter; the data is in Cyrillic.
const CYRILLIC = 'абвгдђежзијклљмнњопрстћуфхцчџш', LATIN = 'a b v g d đ e ž z i j k l lj m n nj o p r s t ć u f h c č dž š'.split(' ');
const latin = (s) => s.replace(/[а-џ]/gi, (c) => { const l = LATIN[CYRILLIC.indexOf(c.toLowerCase())] ?? c; return c === c.toLowerCase() ? l : l[0].toUpperCase() + l.slice(1); });
const same = (s) => s;
const cyrillic = (s) => s.toLowerCase().replace(/lj|nj|dž|\p{L}/gu, (c) => { const i = LATIN.indexOf(c); return i < 0 ? c : CYRILLIC[i]; });
const halt = (signal) => { if (signal?.aborted) throw signal.reason ?? new DOMException('This search was given up', 'AbortError'); };

/** A place, as one reader sees it. */
class Place {
  constructor(atlas, lang, d) {
    this.id = d.id; this.lat = d.lat; this.lon = d.lon; this.pop = d.pop; this.cc = d.cc; this.tz = d.tz; this.names = d.names;
    Object.defineProperties(this, { _x: { value: atlas }, _l: { value: lang }, _d: { value: d } });
  }
  /** Its name in the reader's language; or, if that has none, the local name if they can read it, else in Latin letters. */
  get name() { const l = this._l; return l.write(l.names.get(this._d.row) ?? fallback(this.names, l.data ?? l.tag)); }
  /** The language `name` is in, for a lang attribute; null when it is a local or Latin form. */
  get nameLang() { return this._l.names.has(this._d.row) ? this._l.tag : null; }
  /** What it is called there: its main local name. `names` has them all, a Latin form last. */
  get local() { return this.names[0]; }
  get region() { return this._x._regionName(this._d.r, this._l); }
  /** Its country, by the reader's browser (Unicode CLDR); '' where the country is disputed. */
  get country() { return this._x._regions.hidden[this._d.r] ? '' : this._x._country(this.cc, this._l.tag); }
  /** The region as a label has it: 長野・松本 among Japanese, not 長野県. */
  get _area() { return this.cc === 'JP' && this._l.tag === 'ja' ? this.region.replace(/(?<=..)[県府都]$/, '') : this.region; }
  /** Name and country (or region, where that says more): what to print. */
  get label() {
    const { country, _area: region } = this, tag = this._l.tag;
    // Among readers of Chinese as Taiwan writes it a place there is told by its city or county, 桃園市 中壢區, as an address there is; but 臺北 in
    // 臺北市 and 彰化 in 彰化縣 by the country. Other readers of Chinese are given the country, as for any place abroad: 台湾 中坜区
    const own = region.length - this.name.length === 1 && tai(region).startsWith(tai(this.name));
    const home = (this.cc === 'JP' && tag === 'ja') || (this.cc === 'TW' && /^zh-(hant|tw)$/i.test(tag) && !own);
    return compose(tag, this.name, !country || BY_REGION.has(this.cc) || home ? region || country : country);
  }
  /** Name, region and country, to tell apart two places of one name. */
  get full() {
    return compose(this._l.tag, this.name, this._area, this.country);
  }
  /** The same place for a reader of another language. A place keeps the language it was made in, whatever use() does later. */
  async in(lang) { const l = await this._x._lang(lang); await this._x._name([this._d], l); return new Place(this._x, l, this._d); }
  toString() { return this.label; }
  toJSON() { const { id, lat, lon, pop, cc, tz, name, nameLang, local, region, country, label, full, names } = this; return { id, lat, lon, pop, cc, tz, name, nameLang, local, region, country, label, full, names }; }
}

export class Exonym {
  constructor({ base, fetch: get = (u, o) => fetch(u, { credentials: 'omit', ...o }), manifest }) {
    base = String(base);
    this._base = base.endsWith('/') ? base : base + '/';
    this._get = get;
    this._files = new Map(); this._langs = new Map(); this._countries = new Map();
    this.version = manifest?.version;
    this._m = manifest;
  }

  _file(path) {
    let p = this._files.get(path);
    if (!p) {
      const build = path === 'manifest.json' ? null : this._m.build; // in the address, so that a piece can be cached for good
      p = Promise.resolve((build ? this._get(this._base + path + '?v=' + build) : this._get(this._base + path, { cache: 'no-cache' }))).then((r) => { if (!r.ok) throw new Error(`exonym: ${path}: HTTP ${r.status}`); return r.json().catch(() => { throw new Error(`exonym: ${path} is not JSON: is base (${this._base}) where the data is?`); }); }).then((f) => {
        if (build && f.v !== build) throw Object.assign(new Error('exonym: the data was replaced while this page was open; reload the page, or open() again'), { code: 'stale' });
        return f;
      });
      this._files.set(path, p);
      p.catch(() => this._files.delete(path)); // a failure is not remembered: the next call tries again
    }
    return p;
  }
  /** Something derived from a file, once. */
  _made(path, make) {
    const key = path + '#';
    let p = this._files.get(key);
    if (!p) { p = this._file(path).then(make); this._files.set(key, p); p.catch(() => this._files.delete(key)); }
    return p;
  }

  async _open(lang) {
    const m = (this._m ??= await this._file('manifest.json'));
    if (m.format !== 1) throw new Error(`exonym: data format ${m.format}, and this library reads 1`);
    this.version = m.version;
    this.credit = m.credit;
    /** How many places there are. */
    this.count = m.places;
    /** How many names those have between them, and in how many languages (`allNames` has them all). */
    this.totals = { places: m.places, names: m.names, languages: m.tongues };
    this._tileRows = undelta(m.tiles.row);
    this._idCuts = undelta(m.ids);
    /** The languages there are names in, as BCP 47 tags. */
    this.languages = Object.keys(m.langs);
    await this.use(lang);
    return this;
  }

  /** Change the reader's language: a tag, or a list of them, best first. Unknown ones fall back sensibly (de-CH: de; zh-TW: zh-Hant). */
  async use(lang) {
    const turn = (this._turn = (this._turn ?? 0) + 1), l = await this._lang(lang);
    if (!(this._used > turn)) { this._used = turn; this._reader = l; this.lang = l.tag; } // of two choices, the last one made, not the last to load
    return this;
  }

  _lang(want) {
    if (want && want.names instanceof Map) return Promise.resolve(want);
    if (want == null && this._reader) return Promise.resolve(this._reader);
    const wants = tidy(want), asked = wants.find((w) => matchLang(w, this.languages)) ?? wants[0] ?? 'en', has = matchLang(asked, this.languages);
    // the data's alphabet is not the one asked for: only Serbian gets past matchLang so
    const write = has && scriptsFor(asked)[0] === 'Latn' && scriptsFor(has)[0] === 'Cyrl' ? latin : same;
    const key = asked + '>' + has;
    let p = this._langs.get(key);
    if (!p) {
      p = (async () => {
        const regions = this._regionTable();
        if (!has) { await regions; return { tag: asked, write, names: new Map(), regions: new Map(), cuts: [], got: new Set() }; }
        const [own] = await Promise.all([this._file(`lang/${has}/core.json`), regions]), c = own.of ? await this._file(`lang/${own.of}/core.json`) : own;
        const l = { tag: asked, write, data: own.of ?? has, own: new Set(), names: new Map(), regions: new Map(), dirs: [...new Set([own.of ?? has, has])], cuts: undelta(c.names), got: new Set() };
        for (const f of new Set([c, own])) { // a variety, such as pt-PT, is another language with some names of its own
          const n = lines(f.n), rn = lines(f.regions.n);
          undelta(f.r).forEach((row, i) => { l.names.set(row, n[i]); if (f !== c) l.own.add(row); });
          undelta(f.regions.i).forEach((r, i) => l.regions.set(r, rn[i]));
        }
        return l;
      })();
      this._langs.set(key, p); p.catch(() => this._langs.delete(key));
    }
    return p;
  }

  async _regionTable() {
    return (this._regions ??= await this._made('regions.json', ({ zones, regions }) => {
      const cc = regions.c.match(/../g);
      return { zones, cc: cc.map((c) => c.toUpperCase()), hidden: cc.map((c) => c !== c.toUpperCase()), names: regions.n.split('\n').map((s) => (s ? s.split('|') : null)), short: regions.s ?? {}, once: regions.o ?? {} };
    }));
  }
  /** All that a region is found by beside its name: its local names, one it is no longer or not properly called, and what else the reader's language is recorded as calling it. */
  /** What else the reader's language calls the regions (加州, Bayern): fetched when something is first searched for, since only the search needs it. */
  _also(l) {
    return (l.alsoRead ??= (async () => {
      const also = new Map();
      for (const d of l.dirs ?? []) { const f = await this._file(`lang/${d}/also.json`).catch(() => ({})); for (const r in f) also.set(+r, f[r].split('|')); }
      l.also = also; l.areas = l.named = l.tails = undefined; // made again, with these
    })());
  }
  _calledRegion(r, l) { const { names, once } = this._regions; return [...(names[r] ?? []), ...(once[r]?.split('|') ?? []), ...(l?.also?.get(r) ?? [])]; }
  _regionName(r, l) { return l.write(l.regions.get(r) ?? (this._regions.names[r] ? fallback(this._regions.names[r], l.data ?? l.tag) : '')); }
  _country(cc, tag) {
    let d = this._countries.get(tag);
    if (d === undefined) {
      const names = (style, tags = [tag, 'en']) => { try { return new Intl.DisplayNames(tags, { type: 'region', style, fallback: 'none' }); } catch { return null; } };
      this._countries.set(tag, (d = { long: names('long'), short: names('short'), en: names('long', 'en') }));
    }
    // the plain name where the long one is a title: Hong Kong, not Hong Kong SAR China
    // and Taiwan with the letter its towns are written with here, 臺北 and 臺中: the browser's 台灣 beside them reads as a slip
    try { const n = d[PLAIN.has(cc) ? 'short' : 'long']?.of(cc) ?? d.en?.of(cc) ?? cc; return cc === 'TW' && /^(zh-(hant|tw|hk|mo)|yue)\b/i.test(tag) ? n.replace('台', '臺') : n; } catch { return cc; }
  }

  _unpack(t, rowAt) {
    const { zones, cc } = this._regions, n = t.n.split('\n'), la = undelta(t.la), lo = undelta(t.lo);
    return t.id.map((id, i) => ({ row: rowAt(i), id, lat: la[i] / 1000, lon: lo[i] / 1000, pop: t.p[i], cc: cc[t.r[i]], r: t.r[i], tz: zones[t.z[i]], names: Object.freeze(n[i].split('|')) }));
  }
  async _tile(i) { await this._regionTable(); return this._made(`tiles/${i}.json`, (t) => this._unpack(t, (k) => this._tileRows[i] + k)); }
  async _core() {
    await this._regionTable();
    return this._made('core.json', (t) => {
      const rows = undelta(t.row), list = this._unpack(t, (i) => rows[i]);
      this._coreByRow = new Map(list.map((d, i) => [d.row, Object.assign(d, { rank: +t.k[i], heft: +t.h.slice(i * 2, i * 2 + 2) })]));
      return list;
    });
  }

  /** Fetch the pieces of a language that hold names for these places. */
  async _name(places, l) {
    const need = new Set();
    for (const p of places) if (!l.names.has(p.row)) { const i = seat(l.cuts, p.row); if (i >= 0 && !l.got.has(i)) need.add(i); }
    await Promise.all([...need].map(async (i) => {
      const f = await this._file(`lang/${l.data}/names-${i}.json`), n = lines(f.n);
      undelta(f.r).forEach((row, k) => { if (!l.own.has(row)) l.names.set(row, n[k]); });
      l.got.add(i);
    }));
  }
  async _places(data, l) { await this._name(data, l); return data.map((d) => new Place(this, l, d)); }

  /** The big places, best known first: capitals, regional seats and every place over 100,000 people. `rank` is 2 for a capital, 1 for a seat, else 0. */
  async cities({ lang } = {}) {
    const l = await this._lang(lang), core = await this._core();
    return [...core].sort((a, b) => b.heft - a.heft).map((d) => Object.assign(new Place(this, l, d), { rank: d.rank }));
  }

  /** A place by its GeoNames id, or null. */
  async byId(id, { lang } = {}) {
    const l = await this._lang(lang), k = seat(this._idCuts, +id);
    if (k < 0) return null;
    const { ids, rows } = await this._made(`ids/${k}.json`, (f) => ({ ids: undelta(f.i), rows: f.r }));
    const at = seat(ids, +id);
    if (ids[at] !== +id) return null;
    return (await this._rows([rows[at]], l))[0];
  }
  async _rows(rows, l) {
    const data = await Promise.all(rows.map(async (row) => this._coreByRow?.get(row) ?? (await this._tile(seat(this._tileRows, row)))[row - this._tileRows[seat(this._tileRows, row)]]));
    return this._places(data, l);
  }

  /** Every place within `km` of a point, nearest first, as [{ place, km }]. */
  async around(lat, lon, km = 60, { lang } = {}) {
    const l = await this._lang(lang), found = await this._around(lat, lon, km);
    const places = await this._places(found.map((f) => f.d), l);
    return places.map((place, i) => ({ place, km: found[i].km }));
  }
  async _around(lat, lon, km) {
    lat = parseFloat(lat); lon = parseFloat(lon);
    if (!(Math.abs(lat) <= 90) || !Number.isFinite(lon)) throw new RangeError(`exonym: not a point: ${lat}, ${lon}`);
    lon = ((((lon + 180) % 360) + 360) % 360) - 180;
    const dLat = km / 111.2, dLon = Math.abs(lat) + dLat >= 90 ? 180 : Math.min(180, km / (111.2 * Math.cos((Math.abs(lat) + dLat) * RAD)));
    const B = this._m.tiles.box, hits = [];
    for (let i = 0; i < B.length; i += 4) {
      if (B[i] / 10 > lat + dLat || B[i + 2] / 10 < lat - dLat) continue;
      const w = B[i + 1] / 10, e = B[i + 3] / 10;
      // the map's edge is not the world's: look a turn either way as well
      if ([0, 360, -360].some((t) => w <= lon + t + dLon && e >= lon + t - dLon)) hits.push(i / 4);
    }
    const out = [];
    for (const t of await Promise.all(hits.map((i) => this._tile(i)))) for (const d of t) {
      if (Math.abs(d.lat - lat) > dLat) continue;
      const k = distance(lat, lon, d.lat, d.lon);
      if (k <= km) out.push({ d, km: k });
    }
    return out.sort((a, b) => a.km - b.km);
  }

  /**
   * What to call a point: { place, near, km, called }, or null with nothing within `nearKm`.
   * Within `withinKm` you are there; beyond it, `near` is true. A big place reaches further than a small one.
   * `called`: a name you were given with the point, by a network lookup say; the place of that name is taken if there
   * is one, and `called` in the answer says whether there was.
   */
  async at(lat, lon, { withinKm = 15, nearKm = 60, called, lang } = {}) {
    const l = await this._lang(lang), here = called ? [] : await this._around(lat, lon, withinKm);
    const found = here.length ? here : await this._around(lat, lon, nearKm); // look further only for want of anything here
    const pick = (list, pull) => {
      let best = null, least = Infinity;
      for (const f of list) {
        const score = (f.km + 0.3) / Math.max(f.d.pop, 500) ** pull;
        if (score < least) { least = score; best = f; }
      }
      return best;
    };
    const named = called && pick(await this._called(found, called, l), 0.3);
    if (named) return { place: (await this._places([named.d], l))[0], near: false, km: named.km, called: true };
    const inner = found.filter((f) => f.km <= withinKm), best = inner.length ? pick(inner, 0.3) : pick(found, 0.12);
    if (!best) return null;
    return { place: (await this._places([best.d], l))[0], near: best.km > withinKm, km: best.km, called: false };
  }
  /** Those of the places found that have this name: there, in the reader's language or in English. */
  async _called(found, name, l) {
    const forms = formsOf(fold(String(name).split(/[,，、،]/)[0])), is = (s) => s && keysOf(s).some((k) => forms.includes(k) || forms.includes(k.replace(/ city$/, '')));
    let hits = found.filter((f) => f.d.names.some(is));
    for (const want of [l, 'en']) if (!hits.length) {
      const lang = await this._lang(want);
      await this._name(found.map((f) => f.d), lang);
      hits = found.filter((f) => is(lang.names.get(f.d.row)));
    }
    return hits;
  }

  /**
   * Find places by name, in any language and any spelling: accents, case and punctuation don't matter, and a name
   * need not be in the reader's language or script. "paris, texas", "rome, ga" and "tokyo japan" narrow by region or
   * country. Words may run together (saopaulo), and if nothing is called that, a slip of the finger in the name of
   * a big place is forgiven. An empty list when nothing is found.
   *
   *   limit     how many, at most 50
   *   near      { lat, lon } or [lat, lon]: of places with one name, the closer come first
   *   onEarly   is given the big places at once; the promise has everything
   *   signal    an AbortSignal: when the next letter is typed, abort this search, and it rejects and calls nothing
   */
  async search(query, options = {}) {
    const found = await this._search(query, options);
    // Chinese typed in the other letters, 云林 by a reader of 雲林: when nothing is called that, what the other half of its readers call so
    if (found.length || !HAN.test(String(query ?? ''))) return found;
    const tag = (await this._lang(options.lang)).tag, kin = /^(zh-(hant|tw|hk|mo)|yue)\b/i.test(tag) ? 'zh-Hans' : /^zh\b/i.test(tag) ? 'zh-Hant' : null;
    if (!kin || !matchLang(kin, this.languages)) return found;
    const theirs = await this._search(query, { ...options, lang: kin, onEarly: undefined });
    return (await Promise.all(theirs.map((p) => this.byId(p.id, { lang: options.lang })))).filter(Boolean);
  }
  async _search(query, { limit = 8, lang, near, onEarly, signal } = {}) {
    const l = await this._lang(lang), [head, ...rest] = String(query ?? '').split(/[,，、،]/), q = fold(head), tail = rest.map(fold).filter(Boolean);
    await this._also(l);
    limit = Math.max(1, Math.min(50, Math.floor(limit) || 8));
    if (near) {
      near = (Array.isArray(near) ? near : [near.lat, near.lon]).map(parseFloat);
      if (near.length !== 2 || !near.every(Number.isFinite)) throw new TypeError('exonym: near is { lat, lon } or [lat, lon]');
    }
    if (!q) return [];
    await this._core();
    halt(signal);
    const answer = (hits) => this._ranked(hits, l, limit, near);

    const hits = this._big(q, tail, l), look = async (name, tail, as = l) => { this._big(name, tail, as, hits); await this._small(name, tail, as, hits); };
    if (onEarly && hits.size) {
      const early = await answer(hits);
      halt(signal);
      try { onEarly(early); } catch (e) { console.error(e); } // the page's own mistake: say so, and go on
    }
    await this._small(q, tail, l, hits);
    if (l.write !== same) await look(fold(cyrillic(head)), tail);
    // a city's own name in full, 京都市, before another that was once called so (Beijing)
    const bare = q.replace(/(?<=\p{Script=Han})[市区區町村]$/u, '');
    if (bare !== q) for (const d of await this._core()) if (this._coreKeys(d, l).includes(bare)) { const fit = this._fit(d.r, tail, l); if (fit) put(hits, d.row, 2.8 + fit + d.heft / 30); }
    const words = q.split(' ');
    // "san jose ca": the letters of a state after a name, though something longer begins the same way
    if (hits.size && !tail.length && words.length > 1 && this._isLetters(words[words.length - 1])) await look(words.slice(0, -1).join(' '), [words[words.length - 1]]);
    // nothing: the words may run together or apart, or the last of them be a region or country, or the first (法国巴黎)
    if (!hits.size && words.length > 1) await this._small(words.join(''), tail, l, hits);
    // or it says that it is a town: г. Москва, 서울시
    if (!hits.size) for (const re of TOWN) if (re.test(q) && q.replace(re, '').length > 1) await look(q.replace(re, ''), tail);
    // a state, a prefecture or a country by itself: the best known of its towns, before any that only begin so
    const inside = tail.length ? null : this._named(q, l);
    if (inside) for (const d of await this._core()) if (inside.has(d.r)) put(hits, d.row, 2.25 + d.heft / 30);
    const narrow = async (l) => {
      const first = hits.size ? [] : this._leading(q, l), leading = async () => { for (const [name, area] of first) if (!hits.size) await look(name, [...tail, ...area], l); };
      if (HAN.test(q)) await leading(); // where the country comes first
      for (let k = 1; !hits.size && !tail.length && k < words.length && k < (l.lands ? 12 : 4); k++) {
        const area = words.slice(-k).join(' ');
        if (!l.lands || (l.known ??= [...l.lands.values()].flat()).some(begins(tai(area)))) await look(words.slice(0, -k).join(' '), [area], l);
      }
      await leading();
    };
    await narrow(l);
    // still nothing: the country may be named in a language that is neither the reader's nor its own (munchen allemagne)
    const wide = hits.size ? null : await this._wide(l, [q, ...tail]);
    if (wide && tail.length) await look(q, tail, wide);
    if (wide) await narrow(wide);
    // or a finger slipped: a big place of nearly that name. After those that do have it, if few do
    if (hits.size < limit && q.length > 3) for (const d of await this._core()) if (!hits.has(d.row)) { const fit = this._fit(d.r, tail, wide ?? l); if (fit && this._coreKeys(d, l).some((k) => slip(k, q) || slipStart(k, q))) put(hits, d.row, fit - 3 + d.heft / 30); }
    halt(signal);
    const out = await answer(hits);
    halt(signal);
    return out;
  }
  /** The same reader, who also knows what every language calls the countries, in the alphabets of what was typed. Null if that can't help. */
  async _wide(l, parts) {
    const words = parts.flatMap((s) => s.split(' ')), have = this._m.lands ?? [];
    if (words.length < 2 && !(HAN.test(words[0]) && words[0].length > 2)) return null;
    const scripts = [...new Set(words.map(scriptOf))].filter((s) => have.includes(s)).sort(), key = scripts.join();
    if (!key) return null;
    let w = (l.wide ??= new Map()).get(key);
    if (!w) {
      const lands = new Map();
      for (const { n } of await Promise.all(scripts.map((s) => this._file(`lands/${s}.json`)))) for (const cc in n) lands.set(cc, (lands.get(cc) ?? []).concat(n[cc].split('|')));
      l.wide.set(key, (w = Object.assign(Object.create(l), { lands, tails: new Map(), areas: null })));
    }
    return w;
  }
  /** Ways to take what was typed as a country or region and then a name: [name, [country, region]]. */
  _leading(q, l) {
    const { names, cc } = this._regions, areas = (l.areas ??= new Set(names.flatMap((n, r) => [this._regionName(r, l), this._country(cc[r], l.tag), ...this._calledRegion(r, l)]).concat(...(l.lands?.values() ?? [])).filter(Boolean).flatMap((n) => [n, n.replace(/ ?[(（].*$/, '')]).flatMap((n) => { const f = tai(fold(n)); return HAN.test(f) ? [f, f.replace(/(特別行政区|自治区|自治區|省|市|州|県|县|縣|府|都)$/u, '')] : [f]; }).filter((f) => f.length > 1)));
    const cut = (s) => { const out = []; for (let i = s.length - 1; i > 1; i--) if ((s[i] === ' ' || HAN.test(s)) && areas.has(tai(s.slice(0, i)))) out.push([s.slice(i).trim(), tai(s.slice(0, i))]); return out; };
    const once = cut(q).filter(([rest]) => rest);
    return [...once.map(([rest, a]) => [rest, [a]]), ...once.flatMap(([rest, a]) => cut(rest).filter(([r]) => r).map(([r, b]) => [r, [a, b]]))];
  }
  /** The regions of this name, or of the country of this name; undefined if there are none. */
  _named(q, l) {
    if (!l.named) {
      const { names, cc } = this._regions; l.named = new Map();
      names.forEach((n, r) => { for (const s of new Set([this._regionName(r, l), ...this._calledRegion(r, l), this._country(cc[r], l.tag), this._country(cc[r], 'en'), ...(l.lands?.get(cc[r]) ?? [])].filter(Boolean).map((n) => tai(fold(n))).flatMap(plainly))) { const a = l.named.get(s); if (a) a.add(r); else l.named.set(s, new Set([r])); } });
    }
    return l.named.get(tai(q));
  }
  /** Whether this is what a state goes by in the post: ca, nsw. */
  _isLetters(s) { return (this._letters ??= new Set(Object.values(this._regions.short).map((x) => x.toLowerCase()))).has(s); }
  /** The best of the hits, as places. */
  async _ranked(hits, l, limit, near) {
    const list = [...hits].map(([row, score]) => ({ row, score }));
    if (near) for (const h of list) { const [lat, lon] = this._where(h.row); h.score += Math.max(0, 1 - 0.4 * Math.log10(1 + distance(near[0], near[1], lat, lon) / 25)); }
    list.sort((a, b) => b.score - a.score || a.row - b.row);
    // one town can be listed under two ids a stone's throw apart; then read on for another
    const out = [];
    for (let i = 0; out.length < limit && i < list.length && i < limit * 3; i += limit) for (const p of await this._rows(list.slice(i, i + limit).map((h) => h.row), l)) if (!out.some((o) => o.name === p.name && o.cc === p.cc && distance(o.lat, o.lon, p.lat, p.lon) < 12)) out.push(p);
    return out.slice(0, limit);
  }
  /** Where a row is: exactly for a big place, and for any other the middle of its piece of the map. */
  _where(row) {
    const d = this._coreByRow.get(row), i = seat(this._tileRows, row) * 4, B = this._m.tiles.box;
    return d ? [d.lat, d.lon] : [(B[i] + B[i + 2]) / 20, (B[i + 1] + B[i + 3]) / 20];
  }
  /** Hits among the big places, which are in memory: row → score. */
  _big(q, tail, l, hits = new Map()) {
    const forms = formsOf(q), joined = q.replaceAll(' ', '');
    for (const d of this._coreByRow.values()) {
      const fit = this._fit(d.r, tail, l);
      if (!fit) continue;
      let best = 0;
      for (const k of this._coreKeys(d, l)) {
        const v = level(k, forms) || (q.length < 3 ? 0 : k.includes(' ' + q) ? 0.5 : (joined !== q || k.includes(' ')) && k.replaceAll(' ', '').startsWith(joined) ? 1 : 0);
        if (v > best) best = v;
      }
      if (best) put(hits, d.row, best + fit + d.heft / 30);
    }
    return hits;
  }
  /** Add the hits among all places, from the index. */
  async _small(q, tail, l, hits) {
    const forms = formsOf(q);
    await Promise.all(forms.map((f) => this._find(f, forms, (row, score, r) => { const fit = this._fit(r, tail, l); if (fit) put(hits, row, score + fit); })));
  }
  /** Whether all that was typed after the name is this region or its country: 0 for no, 1 for yes, more for its very letters (MO, UK). */
  _fit(r, tail, l) { let least = Infinity, most = 1; for (const t of tail) { const f = this._fitOne(r, t, l); if (f < least) least = f; if (f > most) most = f; } return least && most; }
  _fitOne(r, tail, l) {
    const cache = (l.tails ??= new Map());
    let t = cache.get(r);
    if (!t) {
      const { cc: ccs, names, short } = this._regions, cc = ccs[r];
      let home = 'en'; try { home = new Intl.Locale('und-' + cc).maximize().language; } catch { /* no such country */ }
      cache.set(r, (t = {
        letters: [cc, short[r], ...(ALSO[cc] ?? [])].filter(Boolean).map((s) => s.toLowerCase()),
        names: [...new Set([this._regionName(r, l), ...this._calledRegion(r, l), this._country(cc, l.tag), this._country(cc, 'en'), this._country(cc, home)].filter(Boolean).map((n) => tai(fold(n))))],
      }));
    }
    tail = tai(tail);
    return t.letters.includes(tail) ? 1.6 : t.names.some((s) => s.startsWith(tail) || s.includes(' ' + tail)) || l.lands?.get(this._regions.cc[r])?.some(begins(tail)) ? 1 : 0;
  }
  _coreKeys(d, l) {
    const k = (d.keys ??= [...new Set(d.names.flatMap(keysOf))]), n = l.names.get(d.row);
    return n ? k.concat(keysOf(n)) : k;
  }
  /** Read the pieces of a sorted index that can hold q. Too short a query spans too many: then the first (exact matches) only. */
  async _find(q, forms, hit) {
    const cuts = this._m.find, first = Math.max(0, seat(cuts, q) - (cuts[seat(cuts, q)] === q ? 1 : 0)), last = Math.max(first, seat(cuts, q + '\uffff'));
    const span = last - first >= 5 ? [first, first + 1] : Array.from({ length: last - first + 1 }, (_, i) => first + i);
    await Promise.all(span.map(async (i) => {
      const f = await this._made(`find/${i}.json`, (f) => ({ ...f, k: f.k.split('\n') }));
      let at = seat(f.k, q); while (at > 0 && f.k[at - 1] >= q) at--;
      for (at = Math.max(0, at); at < f.k.length; at++) {
        const v = level(f.k[at], forms);
        if (v) hit(f.r[at], v - (v > 2 ? FAINT : FAINTER)[f.o[at]] + f.h[at] / 30, f.g[at]); else if (f.k[at] > q) break;
      }
    }));
  }

  /**
   * Everything a place is called: { local: [[name, language]], families: [[[name, [languages]], …], …] }.
   * A family is one name in its many spellings, the most widely used first. Takes a place or an id; null if there is none.
   */
  async allNames(place) {
    if (!place?._d) { place = await this.byId(place?.id ?? place); if (!place) return null; }
    const { row } = place._d, cuts = (this._allCuts ??= undelta(this._m.all)), i = seat(cuts, row), f = await this._file(`all/${i}.json`), k = row - cuts[i];
    const langs = (this._made(`all/${i}.json`, (f) => f.local.split('\n')));
    const tags = (await langs)[k].split(' ');
    return { local: place.names.slice(0, tags.filter(Boolean).length).map((n, j) => [n, tags[j]]), families: f.names[k].map((g) => g.map(([n, t, how = '']) => [n, t.split(' '), how])) };
  }
  /** Countries and territories, each with what everyone calls it, in the same form. */
  lands() { return this._made('all/lands.json', ({ lands }) => lands.map((c) => ({ ...c, families: c.names.map((g) => g.map(([n, t, how = '']) => [n, t.split(' '), how])) }))); }
}

/** Open a data folder. `lang` is the reader's language (default: the page's, then the browser's). */
export async function open({ base, lang, fetch, manifest } = {}) {
  lang ??= [globalThis.document?.documentElement.lang, ...(globalThis.navigator?.languages ?? [])].filter(Boolean);
  return new Exonym({ base: base ?? './', fetch, manifest })._open(lang);
}
