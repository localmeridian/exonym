// Naming a point, and what a reader is shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallback, open } from '../lib/exonym.js';
import { DATA, disk } from './disk.mjs';

const x = await open({ base: DATA, lang: 'en', fetch: disk().get });
const at = async (lat, lon, lang) => { const r = await x.at(lat, lon, { lang }); return r && [r.place.label, r.near]; };

test('points', async (t) => {
  for (const [lat, lon, lang, want, near = false] of [
    [48.8566, 2.3522, 'en', 'Paris, France'], [48.8566, 2.3522, 'ja', 'フランス・パリ'], [48.8566, 2.3522, 'zh-CN', '法国 巴黎'], [48.8566, 2.3522, 'ar', 'باريس، فرنسا'], [48.8566, 2.3522, 'th', 'ปารีส, ฝรั่งเศส'],
    [40.7831, -73.9712, 'en', 'Manhattan, New York'], [35.68, 139.76, 'en', 'Tokyo, Japan'], [35.68, 139.76, 'ja', '東京'], [64.2539, -15.2082, 'en', 'Höfn, Iceland'], [64.4, -15.6, 'en', 'Höfn, Iceland', true],
    [50.85, 4.35, 'nl', 'Brussel, België'], [50.85, 4.35, 'fr', 'Bruxelles, Belgique'], [-18.1416, 178.4419, 'en', 'Suva, Fiji'],
  ]) await t.test(`${lat}, ${lon} (${lang})`, async () => assert.deepEqual(await at(lat, lon, lang), [want, near]));
});
test('nowhere is null', async () => { assert.equal(await x.at(-40, -140), null); assert.equal(await x.at(90, 0), null); assert.equal(await x.at(-90, 0), null); });
test('either side of 180°', async () => { const a = await x.around(-16.8, 179.99, 150), b = await x.around(-16.8, -179.99, 150); assert.ok(a.length > 1); assert.ok(Math.abs(a.length - b.length) <= 1); });
test('nearest first, and within reach', async () => { const r = await x.around(51.5, 0, 20); assert.ok(r.length > 20); r.forEach((f, i) => { assert.ok(f.km <= 20); assert.ok(!i || r[i - 1].km <= f.km); }); });
test('by id, in another language, and by nobody', async () => { const p = await x.byId(2643743); assert.equal(p.name, 'London'); assert.equal((await p.in('fr')).name, 'Londres'); assert.equal((await p.in('ja')).full, 'イギリス・イングランド・ロンドン'); assert.equal(p.tz, 'Europe/London'); assert.equal((await x.byId(1850147)).full, 'Tokyo, Japan'); assert.equal(await x.byId(1), null); assert.equal(await x.byId(99999999), null); assert.equal(await x.byId('nonsense'), null); });
test('a language nobody has: local names they can read, or Latin letters', async () => { const p = await x.byId(1850147, { lang: 'tlh' }); assert.equal(p.name, 'Tokyo'); assert.equal(p.nameLang, null); });

test('everything a place is called', async () => {
  const p = await x.byId(2618425), all = await x.allNames(p), names = all.families.flat().map((e) => e[0]);
  assert.equal(all.local[0][0], 'København'); for (const n of ['Copenhagen', 'Kodaň', 'コペンハーゲン', 'Kaupmannahöfn']) assert.ok(names.includes(n), n);
  const lands = await x.lands(), de = lands.find((c) => c.cc === 'DE'); assert.ok(lands.length > 240); assert.equal(de.local[0][0], 'Deutschland'); assert.ok(de.families.length > 5);
});

test('disputed places: a region, and no country', async () => {
  for (const [id, name] of [[693805, 'Simferopol'], [281184, 'Jerusalem'], [1255634, 'Srinagar']]) { const p = await x.byId(id); assert.equal(p.name, name); assert.equal(p.country, ''); assert.ok(!/Russia|Ukraine|India|Pakistan|Israel|Palestin/.test(p.full), p.full); }
  assert.equal((await x.byId(1668341)).label, 'Taipei, Taiwan'); assert.equal((await x.byId(1819729)).label, 'Hong Kong');
});

test('a name shown is what the rule says: the reader’s, else a local one they read, else Latin', async () => {
  for (const lang of ['ru', 'hi', 'ko', 'vi', 'el', 'fa']) { const l = await x._lang(lang); for (const p of (await x.cities({ lang })).filter((_, i) => i % 7 === 0)) assert.equal(p.name, l.names.get(p._d.row) ?? fallback(p.names, lang)); }
});
test('no name is empty, padded or broken', async () => {
  for (const lang of x.languages) for (const p of (await x.cities({ lang })).filter((_, i) => i % 3 === 0)) { const n = p.name; assert.ok(n && n === n.trim() && n === n.normalize('NFC') && !/[\n|\uFFFD]|^Q\d+$|\s,/u.test(n) && (!/[(（]/u.test(n) || (/^(DE|AT|CH)$/.test(p.cc) && /^[^()]+ \(\p{L}[^()]*\)$/u.test(n)) || /^\d+\. Arrondissement \((Paris|Marseille|Lyon)\)$/.test(n)) /* Halle (Saale): an official addition, whole; and the city of an arrondissement, as the German article is titled */, `${p.id} ${lang}: ${JSON.stringify(n)}`); }
});

test('a point that came with a name takes the place of that name', async () => {
  const called = async (lat, lon, called, lang) => { const r = await x.at(lat, lon, { called, lang }); return [r.place.name, r.near, r.called]; };
  assert.deepEqual(await called(48.3, 11.7, 'Munich', 'ja'), ['ミュンヘン', false, true]); // 25 km out, by Freising
  assert.deepEqual(await called(40.7, -73.95, 'New York, New York', 'es'), ['Nueva York', false, true]);
  assert.deepEqual(await called(-23.6, -46.6, 'Sao Paulo', 'en'), ['São Paulo', false, true]);
  assert.deepEqual(await called(38.7, -90.3, 'Saint Louis', 'en'), ['St. Louis', false, true]);
  assert.deepEqual(await called(64.4, -15.6, 'Nowhere', 'en'), ['Höfn', true, false]); // no such place: as if no name were given
});

test('the islands of the Gulf of Thailand, alike', async () => {
  for (const [id, want] of Object.entries({ 1154689: { ru: 'Самуи', ja: 'サムイ島', ko: '사무이섬', fr: 'Ko Samui' }, 6698658: { ru: 'Пханган', ko: '꼬팡안', uk: 'Пханган' }, 6698659: { ru: 'Тау', ja: 'タオ島', ko: '따오섬', fr: 'Ko Tao' } })) {
    const p = await x.byId(+id); for (const [l, name] of Object.entries(want)) assert.equal((await p.in(l)).name, name, `${id} ${l}`);
    const has = new Set((await x.allNames(p)).families.flat().flatMap((e) => e[1])); for (const l of ['en', 'es', 'fr', 'de', 'it', 'sv', 'pl', 'ru', 'he', 'ar', 'vi', 'ja', 'ko', 'zh-Hans']) assert.ok(has.has(l), `${id} has no name in ${l}`);
  }
});
test('no language with letters of its own is written half in Latin ones', async () => {
  for (const id of [2643743, 1850147, 524901, 1154689]) for (const [name, ...langs] of (await x.allNames(await x.byId(id))).families.flat().map((e) => [e[0], ...[e[1]].flat()])) if (langs.includes('ru')) assert.ok(!/\p{Script=Latin}/u.test(name), name);
});
test('labels among Japanese', async () => {
  const ja = async (id) => (await (await x.byId(id)).in('ja'));
  for (const [id, want] of [[1848354, '神奈川・横浜'], [1857910, '京都'], [2128295, '北海道・札幌'], [5391811, 'カリフォルニア州・サンディエゴ'], [5490263, 'ニューメキシコ州・サンタフェ'], [3858677, 'アルゼンチン\u3000エル・カラファテ'], [2314302, 'コンゴ民主共和国・キンシャサ'], [2260535, 'コンゴ共和国・ブラザヴィル'], [1298824, 'ミャンマー・ヤンゴン'], [1668341, '台湾・台北'], [12908892, '台湾・新北']]) assert.equal((await ja(id)).label, want);
  assert.equal((await ja(1848354)).full, '日本・神奈川・横浜'); assert.equal((await ja(1848354)).region, '神奈川県'); assert.match((await ja(2314302)).country, /キンシャサ/);
  assert.equal((await (await x.byId(1848354)).in('en')).label, 'Yokohama, Japan');
});
test("Taiwan's towns are in their city or county, not GeoNames' old provinces, and a former city gives way to the one it is part of", async () => {
  assert.equal((await x.byId(12908892)).region, 'New Taipei City'); assert.equal((await x.byId(1668341)).full, 'Taipei, Taiwan'); assert.equal((await x.byId(1678008)).full, 'Jincheng, Kinmen County, Taiwan');
  assert.deepEqual((await x.at(35.112, 136.207, { lang: 'ja' })).place.id, 11611947); assert.equal(await x.byId(10346478), null); assert.ok((await x.byId(1859100)).pop > 100000);
});
test("Tokyo's 23 wards, all of them", async () => {
  const wards = '千代田 中央 港 新宿 文京 台東 墨田 江東 品川 目黒 大田 世田谷 渋谷 中野 杉並 豊島 北 荒川 板橋 練馬 足立 葛飾 江戸川'.split(' '); assert.equal(wards.length, 23);
  for (const w of wards) { const hits = await x.search(w + '区', { lang: 'ja', limit: 20 }); assert.ok(hits.some((p) => p.label === `東京・${w}区`), `${w}区: ${hits.map((p) => p.label)}`); }
  assert.equal((await x.search('新宿', { lang: 'ja' }))[0].id, 11790353); assert.equal((await x.search('世田谷', { lang: 'ja' }))[0].id, 11790342); assert.equal((await x.search('Tokyo'))[0].id, 1850147);
  assert.equal((await x.at(35.6895, 139.6917)).place.id, 1850147);
});

test('a town is not the ancient city under it, nor the place beside it', async () => {
  for (const [id, lang, name] of [[2479215, 'ar', 'سوق أهراس'], [2479215, 'fr', 'Souk Ahras'], [745026, 'tr', 'İznik'], [3190103, 'sr', 'Сремска Митровица'], [321426, 'tr', 'Bergama'], [5373492, 'en', 'Jurupa Valley']]) assert.equal((await x.byId(id, { lang })).name, name, `${id} ${lang}`);
});
test('a town is joined to the entry everybody writes about, not to an empty one beside it', async () => {
  for (const [id, lang, name] of [[3175627, 'ru', 'Езоло'], [2895638, 'ru', 'Исни'], [616435, 'en', 'Masis']]) assert.ok((await x.byId(id, { lang })).name.startsWith(name), `${id} ${lang}`);
  assert.ok((await x.allNames(await x.byId(616435))).families.flat().length > 5);
});
test('names that a program made up are left out', async () => {
  const p = await x.byId(3572233); assert.equal(p.name, 'Hard Bargain'); assert.ok(!(await x.search('صفقة صعبة', { lang: 'ar' })).some((h) => h.id === 3572233));
});
test('a town with two names has them one by one', async () => {
  const local = async (id) => (await x.allNames(await x.byId(id))).local.map((l) => l[0]);
  assert.deepEqual((await local(6535868)).slice(0, 2), ['Scena', 'Schenna']); assert.deepEqual((await local(6534786)).slice(0, 2), ['Renon', 'Ritten']); assert.deepEqual((await local(3114980)).slice(0, 2), ['Orduña', 'Urduña']);
});
test("French as France, Québec and the Maghreb write it: the encyclopedia's title settles accents, hyphens and capitals", async () => {
  const fr = await open({ base: DATA, lang: 'fr', fetch: disk().get }), name = async (id, y = fr) => (await y.byId(id)).name;
  // a country that writes its names in French too is shown them so, though the letters are those of the English spelling
  for (const [id, want] of [[2529013, 'Témara'], [2555745, 'Béni Mellal'], [2496049, 'Ghardaïa'], [2482572, 'Saïda'], [2469473, 'Médenine'], [2544001, 'Ksar El Kébir'], [2233410, 'Buéa']]) assert.equal(await name(id), want);
  // and English readers are not: nor French ones for a town in India, where a long list of languages is a census
  assert.equal(await name(2529013, x), 'Temara'); assert.equal(await name(1270583), 'Gwalior');
  // the title's spelling where the label has the same letters: no circumflexes of an older fashion, the capital, the hyphen
  for (const [id, want] of [[1176734, 'Hyderabad'], [1138336, 'Kandahar'], [258576, 'Larissa'], [1818483, 'Île Tsing Yi'], [109435, 'Al-Jubayl'], [4034821, 'Mata-Utu'], [3020216, '10e arrondissement de Paris']]) assert.equal(await name(id), want);
  // a label that begins small is a word for what the place is, and comes off as before: not "District spécial de Liuzhi"
  assert.ok(!/istrict/.test((await fr.search('Liuzhi'))[0].name)); assert.equal(await name(4989133), 'Clinton');
  // at home the article's title beats GeoNames' spelling of the same letters, for every reader
  for (const [id, want] of [[12278193, 'Marne-la-Vallée'], [2967304, 'Wœrth'], [2747375, "'s-Gravendeel"], [3103402, 'Bielsko-Biała']]) assert.equal(await name(id, x), want);
  // looked into one by one: a broken title, a label that is another city, a town linked to a covered bridge's neighbour or to its district
  for (const [id, want] of [[1580240, 'Hué'], [3692462, 'San Juan'], [2458747, 'Dioïla'], [7284887, '6e arrondissement de Marseille'], [964315, 'Mokopane'], [3073803, 'Karlovy Vary']]) assert.equal(await name(id), want);
  // an island finds its town, a merged commune the town it was; and nobody in Paris is told they are in "Gare, France"
  assert.equal((await fr.search('tahiti'))[0].name, 'Papeete'); assert.equal((await fr.search('bora-bora'))[0].name, 'Vaitape'); assert.equal((await fr.search('évry-courcouronnes'))[0].name, 'Évry');
  assert.equal(await fr.byId(12808675), null); assert.match((await fr.at(48.8275, 2.3655)).place.name, /^(13e arrondissement de Paris|Paris)$/);
});

test("a town joined to a bigger one is still a place: Abidjan's communes, Québec's towns of before 2002", async () => {
  for (const [q, id] of [['yopougon', 8356549], ['cocody', 2290623], ['attécoubé', 11205191], ['chicoutimi', 5921225], ['jonquière', 7303786], ['outremont', 12626165], ['lachine', 6545041], ['saint-lambert', 6138603],
    ['woluwe-saint-pierre', 2783474], ['mont saint michel', 6616911], ['gorée', 2251510], ['marie-galante', 3579250], ['les saintes', 3578347], ['la désirade', 3579232], ['lifou', 2137690], ['île des pins', 2137773]])
    assert.equal((await x.search(q, { lang: 'fr' }))[0]?.id, id, q);
  assert.equal((await x.byId(8356549, { lang: 'fr' })).full, 'Yopougon, Abidjan, Côte d’Ivoire'); assert.equal((await x.byId(5921225)).label, 'Chicoutimi, Quebec'); assert.ok((await x.byId(8356549)).pop > 1500000);
  assert.equal((await x.byId(7732554, { lang: 'zh-Hans' })).name, '阿贾梅'); assert.equal((await x.byId(2783474, { lang: 'nl' })).name, 'Sint-Pieters-Woluwe');
  // called so, it comes before a town somebody once noted by that name (La Plata, Maryland); Gorée by its Spanish name alone
  assert.equal((await x.search('le plateau', { lang: 'fr' }))[0].id, 2282436); assert.equal((await x.search('gorea', { lang: 'es' }))[0].id, 2251510); assert.equal((await x.search('krung thep'))[0].id, 1609350);
  // Arabic as its press writes it, where a page is cited, and not the encyclopedia's older title: Split, not Spalato; and the older name still finds it
  for (const [id, name, region, old] of [[3190261, 'سبليت', 'سبليت-دالماسيا', 'أسبالطو'], [314830, 'غازي عنتاب', 'غازي عنتاب', 'عنتاب'], [310859, 'كهرمان مرعش', 'كهرمان مرعش', 'مرعش'], [261745, 'هيراكليون', 'كريت', 'كاندية'], [1790437, 'تشوهاي', null, null], [1815577, 'تشانغشا', 'هونان', null]]) {
    const p = await x.byId(id, { lang: 'ar' }); assert.equal(p.name, name); if (region) assert.equal(p.region, region); assert.equal((await x.search(name, { lang: 'ar' }))[0]?.id, id, name); if (old) assert.ok((await x.search(old, { lang: 'ar' })).some((q) => q.id === id), old);
  }
  // Hunan by the name the Arabic press writes, recorded with its kind in front; it was recorded for Henan too, and led there
  assert.equal((await x.search('هونان', { lang: 'ar' }))[0].id, 1815577); assert.equal((await x.search('خنان', { lang: 'ar' }))[0].id, 1784658);
  // the mount, not the commune's name spelt out: what a reader calls it shows, and every way it is written finds it
  for (const [lang, name, typed] of [['zh-Hans', '圣米歇尔山', ['圣米歇尔山', '勒蒙-圣米歇尔']], ['zh-Hant', '聖米歇爾山', ['聖米歇爾山']], ['ja', 'モン・サン＝ミシェル', ['モンサンミッシェル', 'モン＝サン＝ミシェル', 'モン・サン・ミシェル']]]) { assert.equal((await x.byId(6616911, { lang })).name, name); for (const q of typed) assert.equal((await x.search(q, { lang }))[0]?.id, 6616911, q); }
  // the city is still found first by its own name, and named at its own middle
  assert.equal((await x.search('hull'))[0].id, 2645425); assert.equal((await x.search('abidjan'))[0].id, 2293538); assert.equal((await x.search('saguenay'))[0].id, 6137270);
  assert.equal((await x.at(5.35444, -4.00167)).place.id, 2293538); assert.equal((await x.at(46.8139, -71.208)).place.id, 6325494); assert.equal((await x.at(5.3347, -4.07)).place.id, 8356549);
});
test('a name is not cut short after a number, begins large in Spanish, and has the Đ of its own alphabet', async () => {
  assert.equal((await x.byId(3020216, { lang: 'zh-Hans' })).name, '巴黎第十区'); assert.equal((await x.byId(7284887, { lang: 'zh-Hant' })).name, '馬賽第六區'); assert.equal((await x.byId(7284887, { lang: 'es' })).name, 'Distrito 6 de Marsella');
  assert.equal((await x.byId(1583477, { lang: 'fr' })).name, '\u0110iện Biên Phủ'); assert.equal((await x.byId(1619276, { lang: 'es' })).name, 'Bang Rakam');
});
test('Arabic: a region by its name without its kind, the name as a map prints it, and the word that is part of it', async () => {
  const ar = async (id) => { const p = await x.byId(id, { lang: 'ar' }); return [p.name, p.full]; };
  assert.deepEqual(await ar(361291), ['الغردقة', 'الغردقة، البحر الأحمر، مصر']); assert.deepEqual(await ar(1139715), ['جلال آباد', 'جلال آباد، ننكرهار، أفغانستان']); // were half a bracket, and Persian
  assert.deepEqual(await ar(250441), ['عمّان', 'عمّان، العاصمة، الأردن']); assert.equal((await x.search('دوما', { lang: 'ar' }))[0].full, 'دوما، ريف دمشق، سوريا');
  assert.deepEqual(await ar(355449), ['إسنا', 'إسنا، الأقصر، مصر']); assert.equal((await x.byId(2542227, { lang: 'fr' })).full, 'Midelt, Drâa-Tafilalet, Maroc'); // filed under Qena, and Béni Mellal-Khénifra
  for (const [id, name] of [[290247, 'مدينة حمد'], [291580, 'مدينة زايد'], [64460, 'بلد وين'], [2544821, 'قرية با محمد'], [360923, 'الخارجة'], [2498543, 'البيض'], [364933, 'أم كدادة'], [2541805, 'مولاي إدريس زرهون'], [5316201, 'سان سيتي'], [2347283, 'مدينة بنين'], [3592519, 'Mixco']]) assert.equal((await x.byId(id, { lang: 'ar' })).name, name, String(id));
  assert.equal((await x.search('٦ أكتوبر', { lang: 'ar' }))[0].id, 353219); assert.equal((await x.search('مكسيكو', { lang: 'ar' }))[0].id, 3530597);
});
test('a town renamed lately is under its new name in every language, and its old one finds it', async () => {
  for (const [id, lang, old] of [[5880054, 'tr', 'Barrow'], [1516438, 'he', 'זיריאנובסק'], [1538311, 'nl', 'Chkalovsk'], [162158, 'it', 'Baharly']]) assert.notEqual((await x.byId(id, { lang })).name, old, `${id} ${lang}`);
  assert.equal((await x.byId(1790587, { lang: 'fr' })).name, 'Xiangyang'); assert.ok(Object.keys(await x.allNames(await x.byId(1790587))).length && (await x.allNames(await x.byId(1790587))).families.flat().length > 10);
  assert.ok((await x.search('Barrow', { limit: 20 })).some((h) => h.id === 5880054)); assert.ok((await x.search('Zyryanovsk')).some((h) => h.id === 1516438));
  const local = async (id) => (await x.allNames(await x.byId(id))).local.map((l) => l[0]);
  assert.deepEqual((await local(2658826)).slice(0, 2), ['St. Antoni', 'Saint-Antoine']); assert.equal((await local(1514027))[0], 'Amir Temur');
});
test('German: a name given under the occupation of 1939–1945 is not shown, and still finds the town', async () => {
  for (const [id, name, old] of [[7576751, 'Brzyskorzystewko', ['Erlhof']], [3088033, 'Pruszcz', ['Prüst', 'Prust']], [3086027, 'Siemianice', ['Schemmingen']]]) {
    assert.equal((await x.byId(id, { lang: 'de' })).name, name); for (const q of old) assert.ok((await x.search(q, { lang: 'de' })).some((h) => h.id === id), q);
  }
  assert.equal((await x.byId(3099434, { lang: 'de' })).name, 'Danzig'); assert.equal((await x.search('Litzmannstadt', { lang: 'de' }))[0].name, 'Łódź'); // a German name in use stays, and Łódź was never shown by that one
});
test('German: an official addition tells Halle from Halle, and a typed name still finds them', async () => {
  const de = async (id) => (await x.byId(id, { lang: 'de' })).label;
  assert.equal(await de(2911522), 'Halle (Saale), Deutschland'); assert.equal(await de(2911520), 'Halle (Westf.), Deutschland'); assert.equal(await de(2925535), 'Frankfurt (Oder), Deutschland');
  assert.equal(await de(2925533), 'Frankfurt am Main, Deutschland'); assert.equal(await de(2881885), 'Lahr/Schwarzwald, Deutschland'); assert.notEqual(await de(2857918), await de(2857919)); // the two Oelsnitz
  assert.equal((await x.byId(2925535, { lang: 'en' })).name, 'Frankfurt (Oder)'); assert.equal((await x.byId(2925533, { lang: 'en' })).name, 'Frankfurt');
  assert.equal((await x.byId(2911522)).local, 'Halle (Saale)'); assert.equal((await x.byId(2881885)).local, 'Lahr/Schwarzwald');
  assert.equal((await x.search('halle', { lang: 'de' }))[0].id, 2911522); assert.equal((await x.search('frankfurt', { lang: 'de' }))[0].id, 2925533); assert.equal((await x.search('frankfurt oder', { lang: 'de' }))[0].id, 2925535);
  for (const q of ['lahr', 'Lahr/Schwarzwald', 'lahr schwarzwald']) assert.equal((await x.search(q, { lang: 'de' }))[0].id, 2881885, q);
  assert.equal((await x.byId(2657896, { lang: 'de' })).name, 'Zürich'); assert.equal((await x.byId(2661513, { lang: 'de' })).name, 'Biel/Bienne'); // an article's own addition is not one: Baden, not Baden (Niederösterreich)
  assert.equal((await x.byId(2782067, { lang: 'de' })).name, 'Baden');
});
test('German: the city of an arrondissement, the article over a forgotten exonym, and no name a program or a vandal made', async () => {
  const de = async (id) => (await x.byId(id, { lang: 'de' })).name;
  assert.equal(await de(2970479), '15. Arrondissement (Paris)'); assert.equal(await de(7284894), '13. Arrondissement (Marseille)');
  for (const [id, name, old] of [[665010, 'Târgu Jiu', 'Tergoschwyl'], [672023, 'Ocna Sibiului', null], [2747351, '’s-Hertogenbosch', 'Herzogenbusch'], [3083440, 'Tarnowskie Góry', 'Tarnowitz'], [7284571, 'Lutherstadt Eisleben', 'Eisleben']]) { assert.equal(await de(id), name); if (old) assert.ok((await x.search(old, { lang: 'de' })).some((h) => h.id === id), old); }
  assert.equal((await x.search('Salzburg', { lang: 'de' }))[0].id, 2766824);
  for (const [id, name] of [[2752441, 'Kootwijkerbroek'], [897454, 'Sinda'], [3435963, 'Brandsen'], [2638976, 'Ruislip'], [1568212, 'Sa Đéc'], [3865436, 'Arrecifes']]) assert.equal(await de(id), name);
  assert.equal(await de(667268), 'Hermannstadt'); assert.equal(await de(3081368), 'Breslau'); assert.equal(await de(703448), 'Kiew'); // names in use stay
  assert.equal((await x.byId(2764177)).local, 'Straßham'); assert.equal((await x.byId(2658822)).local, 'St. Gallen');
});
test('a municipality of several villages is here under its own name, and an island is found by its town', async () => {
  const first = async (q, lang = 'de') => (await x.search(q, { lang }))[0]?.id;
  for (const [q, id] of [['Wedemark', 3213273], ['Weyhe', 6552468], ['Geestland', 10942661], ['Weinstadt', 2812146], ['Sylt', 7602562], ['Hallstatt', 7872012], ['Rapperswil-Jona', 7286859], ['Seiersberg-Pirka', 11592652], ['Mürren', 2659530], ['Eppan', 6535987], ['Tschernobyl', 710403]]) assert.equal(await first(q), id, q);
  assert.equal((await x.byId(3213273, { lang: 'de' })).label, 'Wedemark, Deutschland'); assert.equal((await x.byId(7872012, { lang: 'en' })).label, 'Hallstatt, Austria');
  assert.equal((await x.byId(6535987, { lang: 'it' })).name, 'Appiano sulla Strada del Vino'); assert.equal((await x.byId(6535987, { lang: 'de' })).name, 'Eppan');
  assert.equal((await x.byId(710403, { lang: 'en' })).name, 'Chernobyl'); assert.equal((await x.byId(710403)).local, 'Чорнобиль');
  assert.equal(await first('Rügen'), 2950620); assert.equal(await first('Föhr'), 2805396); assert.deepEqual((await x.search('Amrum', { lang: 'de' })).map((h) => h.id).sort(), [2807381, 2862131, 2866826]);
  assert.equal(await first('Rapperswil'), 2659099); assert.equal(await first('Karlsbad'), 3073803); // the older places keep their rank
});
