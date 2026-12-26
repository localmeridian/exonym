// What a page can rely on: odd input, slow and failing networks, and nothing of ours to trip over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../lib/exonym.js';
import { DATA, disk } from './disk.mjs';

const make = (lang, get = disk().get) => open({ base: DATA, lang, fetch: get });
const x = await make('en'), first = async (q, o) => (await x.search(q, o))[0]?.full;

test('a list of languages is kept: the first there are names in', async () => {
  const y = await make(['xx', 'es', 'en']);
  assert.equal(y.lang, 'es'); assert.equal((await y.search('london'))[0].name, 'Londres'); assert.equal((await y.at(51.5, -0.12)).place.nameLang, 'es');
});
test('language tags as people write them, and what is not one', async () => {
  for (const [lang, want] of [['en_US', 'Munich'], ['*', 'Munich'], ['', 'Munich'], [123, 'Munich'], [null, 'Munich'], ['de-CH', 'München'], ['zh-HK', '慕尼黑'], ['zz', 'München'], ['uz-Cyrl', 'München']]) assert.equal((await (await make(lang)).byId(2867714)).name, want, String(lang));
});
test('Serbian in either alphabet', async () => {
  const p = await x.byId(792680);
  assert.equal((await p.in('sr')).full, 'Београд, Централна Србија, Србија'); assert.equal((await p.in('sr-Latn')).full, 'Beograd, Centralna Srbija, Srbija');
});
test('points: strings will do, nonsense is refused', async () => {
  assert.equal((await x.at('48.8566', '2.3522')).place.name, 'Paris'); assert.equal((await x.at(48.8566, 362.3522)).place.name, 'Paris');
  for (const bad of [[NaN, 0], [95, 0], [undefined, 2], [48, null], ['', '']]) await assert.rejects(x.at(...bad), RangeError);
});
test('odd queries find nothing, and break nothing', async () => {
  for (const q of ['', ' ', null, undefined, '...', '(', '[]*\\', '🙂', ',', 'x'.repeat(5000)]) assert.deepEqual(await x.search(q), [], String(q).slice(0, 9));
  assert.equal((await x.search('san', { limit: Infinity })).length, 50);
});
test('a place cannot be changed from outside, and says what it is', async () => {
  const [p] = await x.search('paris');
  assert.throws(() => p.names.push('x'), TypeError);
  assert.deepEqual(Object.keys(p), ['id', 'lat', 'lon', 'pop', 'cc', 'tz', 'names']);
  assert.equal(`${p}`, 'Paris, France'); assert.equal(JSON.parse(JSON.stringify(p)).label, 'Paris, France');
  assert.ok((await x.allNames(p.id)).families.length); assert.ok((await x.allNames(JSON.parse(JSON.stringify(p)))).families.length); assert.equal(await x.allNames(1), null);
});
test('a Chinese name that begins with its state does not have the state said twice', async () => {
  const zh = await make('zh-Hans'), [p] = await zh.search('Águas Lindas de Goiás'), [q] = await zh.search('Colorado Springs');
  assert.equal(p.label, '戈亚斯州阿瓜斯林达斯'); assert.equal(p.full, '巴西 戈亚斯州阿瓜斯林达斯'); assert.equal(p.region, '戈亚斯州');
  assert.equal(q.label, '科罗拉多州 科罗拉多斯普林斯'); // the name begins with the state's, but not with the state
});
test('Taiwan is found as its own papers write it, 臺灣, and as the browser does, 台灣', async () => {
  const zh = await make('zh-Hant'), names = async (q) => (await zh.search(q)).map((p) => p.name).join(' ');
  assert.ok((await names('臺灣')).includes('臺北')); assert.equal(await names('臺灣'), await names('台灣'));
  // and a label has one letter for both, not 台灣 臺北
  const [taipei] = await zh.search('臺北'), [cn] = await (await make('zh-Hans')).search('台北');
  assert.equal(taipei.label, '臺灣 臺北'); assert.equal(taipei.country, '臺灣'); assert.equal(cn.country, '台湾');
});

test('a region is found by what else it is recorded as, and still shown by its name: 加州, 卑詩省, Bayern', async () => {
  const zh = await make('zh-Hant'), cn = await make('zh-Hans'), en = await make('en'), first = async (x, q) => (await x.search(q))[0];
  assert.equal((await first(zh, '加州 洛杉磯')).label, '加利福尼亞州 洛杉磯'); assert.equal((await first(zh, '加州')).label, '加利福尼亞州 洛杉磯');
  assert.equal((await first(zh, '卑詩省 溫哥華')).label, '英屬哥倫比亞省 溫哥華'); assert.equal((await first(zh, '安省 多倫多')).label, '安大略省 多倫多'); assert.equal((await first(zh, '德州 休士頓')).label, '德克薩斯州 休士頓');
  // 德州 is a city of five million in Shandong before it is Texas
  assert.equal((await first(cn, '德州')).label, '中国 德州'); assert.equal((await first(cn, '德州 休斯敦')).label, '得克萨斯州 休斯敦'); assert.equal((await first(cn, '山东 德州')).label, '中国 德州');
  assert.equal((await first(en, 'Munich, Bayern')).full, 'Munich, Bavaria, Germany'); assert.equal((await first(en, 'Florence, Toscana')).full, 'Florence, Tuscany, Italy');
  // at home too, where the name shown is the region's own: China's five autonomous regions by the name everybody uses
  for (const [x, list] of [[cn, ['新疆 乌鲁木齐', '西藏 拉萨', '内蒙古 呼和浩特', '广西 南宁', '宁夏 银川']], [zh, ['新疆 烏魯木齊', '西藏 拉薩', '內蒙古 呼和浩特', '廣西 南寧', '寧夏 銀川']], [await make('ja'), ['新疆 ウルムチ', 'チベット ラサ', '内モンゴル フフホト', '広西 南寧', '寧夏 銀川']]])
    for (const q of list) assert.equal((await first(x, q))?.name, q.split(' ')[1], q);
  assert.equal((await first(cn, '新疆 乌鲁木齐')).full, '中国 新疆维吾尔自治区 乌鲁木齐');
  // typed in the other Chinese letters: a reader of Traditional who types 云林, a reader of Simplified who types 雲林
  assert.equal((await first(zh, '云林')).region ?? (await first(zh, '云林')).label, (await first(zh, '雲林')).region ?? (await first(zh, '雲林')).label); assert.equal((await first(zh, '桃园 中坜')).label, '桃園市 中壢區');
  assert.equal((await first(cn, '廣西 南寧')).label, '中国 南宁'); assert.equal((await first(cn, '烏魯木齊')).label, '中国 乌鲁木齐'); assert.equal((await zh.search('qqqq云')).length, 0);
  // and where the reader's own letters do find something, a town in Illinois that begins 金門: the region still comes first
  assert.equal((await first(zh, '金门')).region, '金門縣'); assert.equal((await first(cn, '金門')).region, '金门县');
  // an older data set has no such file, and the search goes on without it
  const old = await open({ base: DATA, lang: 'zh-Hant', fetch: async (u) => (String(u).includes('also.json') ? new Response('', { status: 404 }) : disk().get(u)) });
  assert.equal((await old.search('加利福尼亞州 洛杉磯'))[0].label, '加利福尼亞州 洛杉磯'); assert.equal((await old.search('加州 洛杉磯')).length, 0);
});

test("Taiwan's districts are places, told by their city or county in Traditional Chinese: Zhongli is not told Neili, and the middle of Taipei is still Taipei", async () => {
  const zh = await make('zh-Hant'), en = await make('en'), ja = await make('ja'), at = async (x, lat, lon) => (await x.at(lat, lon)).place;
  assert.equal((await at(zh, 24.957, 121.224)).label, '桃園市 中壢區'); assert.equal((await at(zh, 24.957, 121.224)).full, '臺灣 桃園市 中壢區');
  assert.equal((await at(en, 24.957, 121.224)).label, 'Zhongli, Taiwan'); assert.equal((await at(en, 24.957, 121.224)).full, 'Zhongli, Taoyuan, Taiwan'); assert.equal((await at(ja, 24.957, 121.224)).label, '台湾・中壢区');
  // the main station; the city hall, which is in Xinyi. 臺北 is 臺北市 itself, and 花蓮 the seat of 花蓮縣: told by the country
  assert.equal((await at(zh, 25.0478, 121.517)).label, '臺灣 臺北'); assert.equal((await at(zh, 25.0478, 121.517)).full, '臺灣 臺北'); assert.equal((await at(ja, 25.0478, 121.517)).full, '台湾・台北');
  assert.equal((await at(zh, 25.0375, 121.5637)).label, '臺北市 信義區'); assert.equal((await at(zh, 23.99, 121.60)).label, '臺灣 花蓮'); assert.equal((await at(zh, 23.99, 121.60)).full, '臺灣 花蓮縣 花蓮');
  // readers of Simplified Chinese, of Cantonese and in Hong Kong are given the country, as for any place abroad; the full form has the county for all
  for (const [lang, label, full] of [['zh-Hans', '台湾 金城镇', '台湾 金门县 金城镇'], ['zh-CN', '台湾 金城镇', '台湾 金门县 金城镇'], ['zh-HK', '臺灣 金城鎮', '臺灣 金門縣 金城鎮'], ['zh-TW', '金門縣 金城鎮', '臺灣 金門縣 金城鎮']]) { const p = await at(await make(lang), 24.432, 118.317); assert.equal(p.label, label, lang); assert.equal(p.full, full, lang); }
  assert.equal((await (await make('zh-Hans')).search('金门'))[0].label, '台湾 金城镇');
  const first = async (x, q) => (await x.search(q))[0]?.label, all = async (x, q) => (await x.search(q, { limit: 8 })).map((p) => p.label);
  for (const q of ['中壢', '桃園 中壢', '桃園市中壢區', '臺灣 中壢']) assert.equal(await first(zh, q), '桃園市 中壢區', q);
  // a county or an island group by itself, with or without the word for what it is
  assert.equal(await first(zh, '金門'), '金門縣 金城鎮'); assert.equal(await first(zh, '澎湖'), '澎湖縣 馬公'); assert.equal(await first(zh, '雲林縣'), '雲林縣 斗六'); assert.equal(await first(zh, '馬祖'), '連江縣 南竿鄉'); assert.equal(await first(en, 'Penghu'), 'Magong, Taiwan');
  // 東區 is four districts, and the city says which
  for (const c of ['新竹市', '臺中市', '臺南市', '嘉義市']) assert.ok((await all(zh, '東區')).includes(c + ' 東區'), c);
  assert.equal(await first(zh, '新竹 東區'), '新竹市 東區'); assert.equal((await en.search('East District, Hsinchu'))[0].full, 'East District, Hsinchu, Taiwan'); assert.deepEqual((await all(zh, '中正區')).slice(0, 2), ['臺北市 中正區', '基隆市 中正區']);
  assert.equal((await at(zh, 24.8016, 120.9717)).label, '臺灣 新竹');
});
test('near: of places with one name, the closer first, small ones too', async () => {
  assert.equal(await first('newport', { near: [41.49, -71.31] }), 'Newport, Rhode Island, United States');
  assert.equal(await first('springfield', { near: { lat: 39.8, lon: -89.6 } }), 'Springfield, Illinois, United States');
  await assert.rejects(x.search('newport', { near: 'here' }), TypeError);
});
test('region and country, however they are typed', async () => {
  for (const [q, want] of [['london uk', 'England'], ['paris france', 'France'], ['roma, italia', 'Italy'], ['tokyo, 日本', 'Japan'], ['st. louis, mo', 'Missouri'], ['rome, ga', 'Georgia'], ['portland, me', 'Maine'], ['cambridge, ma', 'Massachusetts'], ['sydney, ns', 'Nova Scotia'], ['san jose costa rica', 'Costa Rica']]) assert.match(await first(q) ?? '', new RegExp(want), q);
});
test('of two languages chosen in a hurry, the last one stays', async () => {
  const d = disk(), y = await make('en', async (u) => { if (u.includes('/ja/')) await new Promise((r) => setTimeout(r, 60)); return d.get(u); });
  await Promise.all([y.use('ja'), y.use('fr')]);
  assert.equal(y.lang, 'fr');
});
test('early answers: a mistake in the page is its own, and nothing comes after an abort', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.ok((await x.search('london', { onEarly: () => { throw new Error('the page'); } })).length);
  const stop = new AbortController(); let calls = 0;
  const going = x.search('londo', { signal: stop.signal, onEarly: () => calls++ }); stop.abort();
  await assert.rejects(going, { name: 'AbortError' }); assert.equal(calls, 0);
});
test('failures say what failed, and are not remembered', async () => {
  await assert.rejects(make('en', async () => new Response('<!doctype html>')), /manifest\.json is not JSON: is base/);
  let down = true; const d = disk(), y = await make('en', async (u) => (down && u.includes('find/') ? new Response('', { status: 503 }) : d.get(u)));
  await assert.rejects(y.search('newport'), /find\/\d+\.json: HTTP 503/); down = false; assert.ok((await y.search('newport')).length);
});
